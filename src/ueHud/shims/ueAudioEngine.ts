/**
 * Zero-Three.js Web Audio engine for the UE5 HUD bundle.
 *
 * Implements the exact bus/reverb/panner surface consumed by `SpatialSoundscape`,
 * `ListenInPanel`, and the HUD audio mixer without importing Three.js.
 */
import type { AudioBusName, AudioEngine, AudioMixerState, ReverbPreset } from '../../engine/audioEngine';

const STORAGE_KEY = 'beis-hamikdash:audio-mixer:v1';
const MAX_TRANSIENT_VOICES = 24;

const DEFAULT_MIXER: AudioMixerState = {
  enabled: false,
  master: 0.78,
  ambient: 0.85,
  music: 0.82,
  sfx: 0.9,
  ui: 0.65,
  hrtf: false,
};

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

function loadStoredMixer(): Partial<AudioMixerState> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of ['master', 'ambient', 'music', 'sfx', 'ui'] as const) {
      if (typeof parsed[k] === 'number' && Number.isFinite(parsed[k])) out[k] = clamp01(parsed[k]);
    }
    if (typeof parsed.hrtf === 'boolean') out.hrtf = parsed.hrtf;
    return out as Partial<AudioMixerState>;
  } catch {
    return {};
  }
}

function saveStoredMixer(state: AudioMixerState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
      master: Math.round(state.master * 100) / 100,
      ambient: Math.round(state.ambient * 100) / 100,
      music: Math.round(state.music * 100) / 100,
      sfx: Math.round(state.sfx * 100) / 100,
      ui: Math.round(state.ui * 100) / 100,
      hrtf: state.hrtf,
    }));
  } catch {
    // Ignore restricted storage.
  }
}

function makePinkNoise(ctx: AudioContext, seconds: number): AudioBuffer {
  const count = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, count, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < count; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.04;
    b6 = w * 0.115926;
  }
  return buf;
}

function makeImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buf = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      data[i] = (Math.random() * 2 - 1) * env * 0.28;
    }
  }
  return buf;
}

export class UeAudioEngine {
  readonly ctx: AudioContext;
  readonly buses: Readonly<Record<AudioBusName, GainNode>>;
  readonly reverbs: Readonly<Record<ReverbPreset, GainNode>>;
  readonly pinkNoise: AudioBuffer;
  private readonly masterGain: GainNode;
  private readonly duckGains: Record<AudioBusName, GainNode>;
  private readonly panners = new Set<PannerNode>();
  private transientCount = 0;
  private _enabled = false;
  private _autoplayBlocked = false;
  private _state: AudioMixerState;

  constructor(initial?: Partial<AudioMixerState>) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) throw new Error('Web Audio API unavailable');
    this.ctx = new Ctor();
    this._state = { ...DEFAULT_MIXER, ...loadStoredMixer(), ...initial, enabled: false };

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0;
    this.masterGain.connect(this.ctx.destination);

    const makeBus = (name: AudioBusName): { input: GainNode; duck: GainNode } => {
      const input = this.ctx.createGain();
      const duck = this.ctx.createGain();
      input.gain.value = this._state[name];
      duck.gain.value = 1;
      input.connect(duck);
      duck.connect(this.masterGain);
      return { input, duck };
    };

    const amb = makeBus('ambient');
    const mus = makeBus('music');
    const sfx = makeBus('sfx');
    const ui = makeBus('ui');
    this.buses = { ambient: amb.input, music: mus.input, sfx: sfx.input, ui: ui.input };
    this.duckGains = { ambient: amb.duck, music: mus.duck, sfx: sfx.duck, ui: ui.duck };

    const makeRev = (sec: number, decay: number): GainNode => {
      const send = this.ctx.createGain();
      const conv = this.ctx.createConvolver();
      conv.buffer = makeImpulse(this.ctx, sec, decay);
      const wet = this.ctx.createGain();
      wet.gain.value = 0.45;
      send.connect(conv);
      conv.connect(wet);
      wet.connect(this.masterGain);
      return send;
    };
    this.reverbs = {
      courtyard: makeRev(1.0, 2.8),
      heichal: makeRev(1.9, 2.2),
      tunnel: makeRev(2.4, 1.9),
    };
    this.pinkNoise = makePinkNoise(this.ctx, 2.5);
  }

  get enabled(): boolean { return this._enabled; }
  get autoplayBlocked(): boolean { return this._autoplayBlocked; }
  get state(): AudioMixerState { return this._state; }

  async setEnabled(on: boolean): Promise<boolean> {
    if (on) {
      try {
        if (this.ctx.state === 'suspended') await this.ctx.resume();
        this._autoplayBlocked = this.ctx.state !== 'running';
        this._enabled = this.ctx.state === 'running';
      } catch {
        this._autoplayBlocked = true;
        this._enabled = false;
      }
      if (this._enabled) {
        this.masterGain.gain.setTargetAtTime(this._state.master, this.ctx.currentTime, 0.05);
      }
    } else {
      this._enabled = false;
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      void this.ctx.suspend().catch(() => {});
    }
    this._state = { ...this._state, enabled: this._enabled };
    return this._enabled;
  }

  setVolume(target: 'master' | AudioBusName, value: number): void {
    const v = clamp01(value);
    this._state = { ...this._state, [target]: v };
    saveStoredMixer(this._state);
    if (target === 'master') {
      if (this._enabled) this.masterGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.04);
    } else {
      this.buses[target].gain.setTargetAtTime(v, this.ctx.currentTime, 0.04);
    }
  }

  setHrtf(on: boolean): void {
    this._state = { ...this._state, hrtf: Boolean(on) };
    saveStoredMixer(this._state);
    const model: PanningModelType = this._state.hrtf ? 'HRTF' : 'equalpower';
    for (const p of this.panners) p.panningModel = model;
  }

  setDuck(bus: AudioBusName, level: number, tc = 0.25): void {
    this.duckGains[bus].gain.setTargetAtTime(clamp01(level), this.ctx.currentTime, Math.max(0.01, tc));
  }

  createPanner(opts?: { refDistance?: number; maxDistance?: number; rolloffFactor?: number }): PannerNode {
    const panner = this.ctx.createPanner();
    panner.panningModel = this._state.hrtf ? 'HRTF' : 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = opts?.refDistance ?? 2;
    panner.maxDistance = opts?.maxDistance ?? 120;
    panner.rolloffFactor = opts?.rolloffFactor ?? 1;
    this.panners.add(panner);
    return panner;
  }

  setPannerPosition(panner: PannerNode, x: number, y: number, z: number, tc = 0.03): void {
    const now = this.ctx.currentTime;
    if (panner.positionX) {
      panner.positionX.setTargetAtTime(x, now, tc);
      panner.positionY.setTargetAtTime(y, now, tc);
      panner.positionZ.setTargetAtTime(z, now, tc);
    } else {
      panner.setPosition(x, y, z);
    }
  }

  syncListenerPose(pos: { readonly x: number; readonly y: number; readonly z: number }, yawRad: number): void {
    const listener = this.ctx.listener;
    const now = this.ctx.currentTime;
    const fx = -Math.sin(yawRad);
    const fz = -Math.cos(yawRad);
    if (listener.positionX) {
      listener.positionX.setTargetAtTime(pos.x, now, 0.04);
      listener.positionY.setTargetAtTime(pos.y, now, 0.04);
      listener.positionZ.setTargetAtTime(pos.z, now, 0.04);
      listener.forwardX.setTargetAtTime(fx, now, 0.04);
      listener.forwardY.setTargetAtTime(0, now, 0.04);
      listener.forwardZ.setTargetAtTime(fz, now, 0.04);
      listener.upX.setTargetAtTime(0, now, 0.04);
      listener.upY.setTargetAtTime(1, now, 0.04);
      listener.upZ.setTargetAtTime(0, now, 0.04);
    } else {
      listener.setPosition(pos.x, pos.y, pos.z);
      listener.setOrientation(fx, 0, fz, 0, 1, 0);
    }
  }

  trackTransient(source: AudioScheduledSourceNode, nodes: readonly AudioNode[]): boolean {
    if (this.transientCount >= MAX_TRANSIENT_VOICES) {
      for (const n of nodes) {
        try { n.disconnect(); } catch { /* already disconnected */ }
      }
      return false;
    }
    this.transientCount++;
    source.addEventListener('ended', () => {
      this.transientCount = Math.max(0, this.transientCount - 1);
      for (const n of nodes) {
        try { n.disconnect(); } catch { /* already disconnected */ }
        if (n instanceof PannerNode) this.panners.delete(n);
      }
    }, { once: true });
    return true;
  }

  /** Expose as the `AudioEngine` type expected by `SpatialSoundscape` & `ListenInPanel`. */
  asAudioEngine(): AudioEngine {
    return this as unknown as AudioEngine;
  }

  dispose(): void {
    this.panners.clear();
    void this.ctx.close().catch(() => {});
  }
}
