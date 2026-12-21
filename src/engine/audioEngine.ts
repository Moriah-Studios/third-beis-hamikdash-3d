/**
 * Unified Web Audio engine shared by ambient Temple acoustics, Avodah/Festival synthesis,
 * Playthrough Foley, Live 3D Story soundscapes, Keilim 3D Studio, and VR UI feedback.
 *
 * Design guardrails:
 *  - Single lazy-unlocked AudioContext kept alive for the session (mute ramps gain & suspends,
 *    never destroys/rebuilds convolution IRs on every toggle).
 *  - 5-bus graph (`ambient`, `music`, `sfx`, `ui` -> `master` -> soft limiter -> destination)
 *    with dedicated ducking gains separate from user volume sliders.
 *  - 3 pre-generated stereo convolution IRs (`courtyard` 1.1s, `heichal` 2.2s, `tunnel` 2.8s).
 *  - True 3D AudioListener + PannerNode spatialization (`equalpower` desktop, `HRTF` VR/headphones).
 *  - Automatic `visibilitychange` / `pagehide` suspend & resume so background tabs stay silent.
 *  - Fixed transient voice cap (<= 24) + mandatory `onended` sub-chain disconnection.
 */
import * as THREE from 'three';
import { FoleySampleBank, type FoleySampleId } from './audioSamples';

export type { FoleySampleId } from './audioSamples';

export interface PlaySampleOptions {
  bus?: AudioBusName;
  destination?: AudioNode;
  gain?: number;
  playbackRate?: number;
  offset?: number;
  duration?: number;
  fadeIn?: number;
  fadeOut?: number;
  startAt?: number;
  reverb?: ReverbPreset | null;
  reverbGain?: number;
  filter?: { type: BiquadFilterType; frequency: number; Q?: number };
}

export type AudioBusName = 'ambient' | 'music' | 'sfx' | 'ui';
export type ReverbPreset = 'courtyard' | 'heichal' | 'tunnel';

export type FootstepSurface =
  | 'ashlar_stone'
  | 'tunnel_stone'
  | 'marble_sanctuary'
  | 'desert_sand'
  | 'earth_grass'
  | 'water_shallow';

export type StudioFoleyKind =
  | 'gold'
  | 'bronze'
  | 'stone'
  | 'slide'
  | 'tick'
  | 'xray'
  | 'part_tap'
  | 'cutaway_open'
  | 'cutaway_close';

export type VrFoleyKind = 'hover' | 'select' | 'teleport';

export interface AudioMixerState {
  readonly enabled: boolean;
  readonly master: number;
  readonly ambient: number;
  readonly music: number;
  readonly sfx: number;
  readonly ui: number;
  readonly hrtf: boolean;
}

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
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        master: Math.round(state.master * 100) / 100,
        ambient: Math.round(state.ambient * 100) / 100,
        music: Math.round(state.music * 100) / 100,
        sfx: Math.round(state.sfx * 100) / 100,
        ui: Math.round(state.ui * 100) / 100,
        hrtf: state.hrtf,
      }),
    );
  } catch {
    // Private browsing or blocked storage: keep session state only.
  }
}

function makePinkNoise(ctx: AudioContext, seconds: number): AudioBuffer {
  const count = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, count, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let b0 = 0; let b1 = 0; let b2 = 0; let b3 = 0; let b4 = 0; let b5 = 0; let b6 = 0;
  for (let i = 0; i < count; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
    b6 = white * 0.115926;
  }
  return buf;
}

function makeWhiteNoise(ctx: AudioContext, seconds: number): AudioBuffer {
  const count = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, count, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < count; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

/** Synthesize a tailored stereo room impulse response (<5 ms CPU per IR). */
function makeImpulse(
  ctx: AudioContext,
  seconds: number,
  decay: number,
  damping: number,
  earlyTaps: readonly (readonly [number, number])[],
): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      const raw = (Math.random() * 2 - 1) * env;
      // Progressive high-frequency air absorption toward the tail
      const alpha = Math.max(0.06, 1 - damping * (i / length));
      lp = lp + alpha * (raw - lp);
      out[i] = lp * 0.32;
    }
    for (const [ms, amp] of earlyTaps) {
      const idx = Math.floor(((ms + ch * 1.9) / 1000) * ctx.sampleRate);
      if (idx > 0 && idx < length) {
        out[idx] = (out[idx] ?? 0) + amp * (ch === 0 ? 1 : -0.92);
      }
    }
  }
  return buf;
}

export class AudioEngine {
  readonly ctx: AudioContext;
  readonly master: GainNode;
  readonly limiter: DynamicsCompressorNode;
  readonly buses: Record<AudioBusName, GainNode>;
  readonly reverbs: Record<ReverbPreset, ConvolverNode>;
  readonly pinkNoise: AudioBuffer;
  readonly whiteNoise: AudioBuffer;
  readonly samples: FoleySampleBank;

  private readonly userGains: Record<AudioBusName, GainNode>;
  private readonly duckGains: Record<AudioBusName, GainNode>;
  private readonly panners = new Set<WeakRef<PannerNode>>();
  private readonly listeners = new Set<(state: AudioMixerState) => void>();
  private readonly ac = new AbortController();

  private _state: AudioMixerState;
  private activeVoices = 0;
  private suspendTimer: number | null = null;
  private vrProtected = false;
  private disposed = false;
  private lastTickAt = 0;
  private lastSlideAt = 0;
  private lastHoverAt = 0;

  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpFwd = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  /** The listener pose last sent to the context: position, forward, up. NaN until the first write. */
  private readonly listenerSent = new Float64Array(9).fill(NaN);

  constructor(existingContext?: AudioContext) {
    const Ctor = window.AudioContext
      ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!existingContext && !Ctor) {
      throw new Error('Web Audio API is unavailable in this browser.');
    }
    this.ctx = existingContext ?? new Ctor();
    const stored = loadStoredMixer();
    // `enabled` (mute) is intentionally NOT persisted across reloads; mixer sliders & `hrtf` persist in localStorage.
    this._state = { ...DEFAULT_MIXER, ...stored, enabled: false };

    this.limiter = this.ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -8;
    this.limiter.knee.value = 12;
    this.limiter.ratio.value = 6;
    this.limiter.attack.value = 0.004;
    this.limiter.release.value = 0.14;
    this.limiter.connect(this.ctx.destination);

    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.limiter);

    const makeBus = (name: AudioBusName): { input: GainNode; duck: GainNode; user: GainNode } => {
      const input = this.ctx.createGain();
      const duck = this.ctx.createGain();
      const user = this.ctx.createGain();
      input.gain.value = 1;
      duck.gain.value = 1;
      user.gain.value = this._state[name];
      input.connect(duck);
      duck.connect(user);
      user.connect(this.master);
      return { input, duck, user };
    };

    const amb = makeBus('ambient');
    const mus = makeBus('music');
    const sfx = makeBus('sfx');
    const ui = makeBus('ui');

    this.buses = { ambient: amb.input, music: mus.input, sfx: sfx.input, ui: ui.input };
    this.duckGains = { ambient: amb.duck, music: mus.duck, sfx: sfx.duck, ui: ui.duck };
    this.userGains = { ambient: amb.user, music: mus.user, sfx: sfx.user, ui: ui.user };

    this.pinkNoise = makePinkNoise(this.ctx, 6);
    this.whiteNoise = makeWhiteNoise(this.ctx, 2);
    this.samples = new FoleySampleBank(this.ctx);

    // Three tailored architectural reverb sends connected into the ambient/sfx domain
    const makeReverb = (
      seconds: number,
      decay: number,
      damping: number,
      taps: readonly (readonly [number, number])[],
      targetBus: AudioBusName,
      wetGain: number,
    ): ConvolverNode => {
      const conv = this.ctx.createConvolver();
      conv.buffer = makeImpulse(this.ctx, seconds, decay, damping, taps);
      const gain = this.ctx.createGain();
      gain.gain.value = wetGain;
      conv.connect(gain);
      gain.connect(this.buses[targetBus]);
      return conv;
    };

    this.reverbs = {
      courtyard: makeReverb(1.1, 2.8, 0.35, [[18, 0.28], [41, 0.18], [76, 0.11]], 'ambient', 0.42),
      heichal: makeReverb(2.2, 2.4, 0.52, [[14, 0.34], [33, 0.24], [62, 0.16], [108, 0.09]], 'ambient', 0.56),
      tunnel: makeReverb(2.8, 2.1, 0.78, [[9, 0.44], [21, 0.32], [44, 0.24], [83, 0.16]], 'sfx', 0.62),
    };

    // Automatic background tab / mobile pagehide suspend so audio never leaks when hidden
    const onVisibility = (): void => {
      if (this.disposed) return;
      if (document.hidden && !this.vrProtected) {
        this.suspendSilently();
      } else if (!document.hidden && this._state.enabled) {
        this.resumeSilently();
      }
    };
    this.ctx.addEventListener('statechange', () => {
      // Safari also reports 'interrupted' after a call or app switch.
      if (String(this.ctx.state) === 'interrupted' && this._state.enabled && !document.hidden) {
        void this.resumeSilently();
      }
    }, { signal: this.ac.signal });
    document.addEventListener('visibilitychange', onVisibility, { signal: this.ac.signal });
    window.addEventListener('pagehide', () => {
      if (!this.disposed) this.suspendSilently();
    }, { signal: this.ac.signal });
  }

  get state(): AudioMixerState {
    return this._state;
  }

  get enabled(): boolean {
    return this._state.enabled;
  }

  get hrtf(): boolean {
    return this._state.hrtf;
  }

  onChange(fn: (state: AudioMixerState) => void): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  private emit(): void {
    for (const fn of this.listeners) fn(this._state);
  }

  private clearSuspendTimer(): void {
    if (this.suspendTimer !== null) {
      window.clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }
  }

  private suspendSilently(): void {
    this.clearSuspendTimer();
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(0, now, 0.035);
    this.suspendTimer = window.setTimeout(() => {
      this.suspendTimer = null;
      if (this.disposed) return;
      if ((!this._state.enabled || (document.hidden && !this.vrProtected)) && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    }, 140);
  }

  private readonly unlock = (): void => {
    window.removeEventListener('pointerdown', this.unlock);
    window.removeEventListener('touchend', this.unlock);
    window.removeEventListener('click', this.unlock);
    window.removeEventListener('keydown', this.unlock);
    if (this._state.enabled && !document.hidden) void this.resumeSilently();
  };

  private armUnlockListeners(): void {
    // Register before awaiting ctx.resume() so iOS Safari's pending (non-rejecting) resume promise cannot trap unlock.
    const options = { once: true, signal: this.ac.signal };
    window.addEventListener('pointerdown', this.unlock, options);
    window.addEventListener('touchend', this.unlock, options);
    window.addEventListener('click', this.unlock, options);
    window.addEventListener('keydown', this.unlock, options);
  }

  private _autoplayBlocked = false;
  get autoplayBlocked(): boolean { return this._autoplayBlocked; }

  private async resumeSilently(): Promise<void> {
    this.clearSuspendTimer();
    if (this.ctx.state === 'closed') return;
    if (this.ctx.state !== 'running') {
      this.armUnlockListeners();
      try {
        await Promise.race([
          this.ctx.resume(),
          new Promise<void>((resolve) => { window.setTimeout(resolve, 350); }),
        ]);
      } catch {
        // Fallback listeners are already armed above.
      }
    }
    if (this.disposed) return;
    if (!this._state.enabled || (document.hidden && !this.vrProtected)) {
      if (this.ctx.state === 'running') {
        this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
        void this.ctx.suspend().catch(() => {});
      }
      return;
    }
    if (this.ctx.state === 'running') {
      this._autoplayBlocked = false;
      window.removeEventListener('pointerdown', this.unlock);
      window.removeEventListener('touchend', this.unlock);
      window.removeEventListener('click', this.unlock);
      window.removeEventListener('keydown', this.unlock);
      const now = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(this._state.master * 0.48, now, 0.06);
    } else {
      this._autoplayBlocked = true;
    }
  }

  /** Keep audio running while a WebXR headset is presenting even if the host window blurs. */
  setBackgroundProtected(active: boolean): void {
    this.vrProtected = active;
    if (active && this._state.enabled) this.resumeSilently();
  }

  /** Enable or mute all audio smoothly without tearing down the AudioContext or convolution IRs. */
  async setEnabled(on: boolean): Promise<void> {
    if (this.disposed) return;
    const prev = this._state.enabled;
    this._state = { ...this._state, enabled: on };
    if (on) {
      this.samples.preload();
      await this.resumeSilently();
      if (this.ctx.state !== 'running') {
        this._state = { ...this._state, enabled: false };
        this._autoplayBlocked = true;
      } else {
        this._autoplayBlocked = false;
      }
    } else {
      this._autoplayBlocked = false;
      this.suspendSilently();
    }
    if (prev !== this._state.enabled) this.emit();
  }

  setVolume(target: 'master' | AudioBusName, value: number): void {
    if (this.disposed) return;
    const v = clamp01(value);
    this._state = { ...this._state, [target]: v };
    const now = this.ctx.currentTime;
    if (target === 'master') {
      if (this._state.enabled && (!document.hidden || this.vrProtected)) {
        this.master.gain.setTargetAtTime(v * 0.48, now, 0.04);
      }
    } else {
      this.userGains[target].gain.setTargetAtTime(v, now, 0.04);
    }
    saveStoredMixer(this._state);
    this.emit();
  }

  setHrtf(on: boolean): void {
    if (this.disposed || this._state.hrtf === on) return;
    this._state = { ...this._state, hrtf: on };
    const model: PanningModelType = on ? 'HRTF' : 'equalpower';
    for (const ref of this.panners) {
      const p = ref.deref();
      if (!p) {
        this.panners.delete(ref);
      } else {
        try { p.panningModel = model; } catch { /* ignore */ }
      }
    }
    saveStoredMixer(this._state);
    this.emit();
  }

  /** Smoothly duck a bus (`0..1`) without altering the user's mixer slider setting. */
  setDuck(bus: AudioBusName, factor: number, tc = 0.14): void {
    if (this.disposed) return;
    this.duckGains[bus].gain.setTargetAtTime(clamp01(factor), this.ctx.currentTime, tc);
  }

  /** Sync Web Audio 3D AudioListener pose with the active Three.js camera (desktop & WebXR). */
  syncListener(camera: THREE.Camera): void {
    if (this.disposed || !this._state.enabled || this.ctx.state !== 'running') return;
    camera.getWorldPosition(this.tmpPos);
    camera.getWorldQuaternion(this.tmpQuat);
    this.tmpFwd.set(0, 0, -1).applyQuaternion(this.tmpQuat).normalize();
    this.tmpUp.set(0, 1, 0).applyQuaternion(this.tmpQuat).normalize();
    if (!Number.isFinite(this.tmpPos.x) || !Number.isFinite(this.tmpFwd.x)) return;

    const l = this.ctx.listener;
    const now = this.ctx.currentTime;
    // Only this method writes the listener pose. A target equal to the last one sent continues the same exponential
    // approach, so sending it again changes nothing: skip it. A still camera then schedules no automation events at
    // all, where it scheduled nine per frame.
    const sent = this.listenerSent;
    const pos = this.tmpPos;
    const fwd = this.tmpFwd;
    const up = this.tmpUp;
    if (l.positionX) {
      if (sent[0] !== pos.x) { sent[0] = pos.x; l.positionX.setTargetAtTime(pos.x, now, 0.02); }
      if (sent[1] !== pos.y) { sent[1] = pos.y; l.positionY.setTargetAtTime(pos.y, now, 0.02); }
      if (sent[2] !== pos.z) { sent[2] = pos.z; l.positionZ.setTargetAtTime(pos.z, now, 0.02); }
      if (sent[3] !== fwd.x) { sent[3] = fwd.x; l.forwardX.setTargetAtTime(fwd.x, now, 0.02); }
      if (sent[4] !== fwd.y) { sent[4] = fwd.y; l.forwardY.setTargetAtTime(fwd.y, now, 0.02); }
      if (sent[5] !== fwd.z) { sent[5] = fwd.z; l.forwardZ.setTargetAtTime(fwd.z, now, 0.02); }
      if (sent[6] !== up.x) { sent[6] = up.x; l.upX.setTargetAtTime(up.x, now, 0.02); }
      if (sent[7] !== up.y) { sent[7] = up.y; l.upY.setTargetAtTime(up.y, now, 0.02); }
      if (sent[8] !== up.z) { sent[8] = up.z; l.upZ.setTargetAtTime(up.z, now, 0.02); }
    } else {
      // Legacy Safari/Firefox fallback
      const legacy = l as unknown as {
        setPosition?: (x: number, y: number, z: number) => void;
        setOrientation?: (fx: number, fy: number, fz: number, ux: number, uy: number, uz: number) => void;
      };
      if (sent[0] !== pos.x || sent[1] !== pos.y || sent[2] !== pos.z) {
        sent[0] = pos.x; sent[1] = pos.y; sent[2] = pos.z;
        legacy.setPosition?.(pos.x, pos.y, pos.z);
      }
      if (sent[3] !== fwd.x || sent[4] !== fwd.y || sent[5] !== fwd.z || sent[6] !== up.x || sent[7] !== up.y || sent[8] !== up.z) {
        sent[3] = fwd.x; sent[4] = fwd.y; sent[5] = fwd.z; sent[6] = up.x; sent[7] = up.y; sent[8] = up.z;
        legacy.setOrientation?.(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
      }
    }
  }

  /** Create a managed 3D PannerNode that follows desktop `equalpower` vs VR/headphone `HRTF`. */
  createPanner(opts: {
    refDistance?: number;
    rolloffFactor?: number;
    forceHrtf?: boolean;
  } = {}): PannerNode {
    const panner = this.ctx.createPanner();
    panner.panningModel = opts.forceHrtf || this._state.hrtf || this.vrProtected ? 'HRTF' : 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = opts.refDistance ?? 3.5;
    panner.rolloffFactor = opts.rolloffFactor ?? 1.15;
    if (typeof WeakRef !== 'undefined') {
      if (this.panners.size > 64) {
        for (const ref of this.panners) {
          if (!ref.deref()) this.panners.delete(ref);
        }
      }
      this.panners.add(new WeakRef(panner));
    }
    return panner;
  }

  /** Position a PannerNode smoothly at world-meter coordinates `(x, y, z)`. */
  setPannerPosition(panner: PannerNode, x: number, y: number, z: number, tc = 0.04): void {
    const now = this.ctx.currentTime;
    if (panner.positionX) {
      panner.positionX.setTargetAtTime(x, now, tc);
      panner.positionY.setTargetAtTime(y, now, tc);
      panner.positionZ.setTargetAtTime(z, now, tc);
    } else {
      (panner as unknown as { setPosition?: (a: number, b: number, c: number) => void }).setPosition?.(x, y, z);
    }
  }

  /** Reserve a slot in the fixed transient voice budget and auto-disconnect nodes on end. */
  trackTransient(source: AudioScheduledSourceNode, nodesToDisconnect: readonly AudioNode[]): boolean {
    if (this.disposed || !this._state.enabled || this.ctx.state !== 'running') return false;
    if (this.activeVoices >= MAX_TRANSIENT_VOICES) return false;
    this.activeVoices += 1;
    let cleaned = false;
    source.onended = () => {
      if (cleaned) return;
      cleaned = true;
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      for (const n of nodesToDisconnect) {
        try { n.disconnect(); } catch { /* already disconnected */ }
      }
    };
    return true;
  }

  /**
   * Play a lazy-loaded CC0 micro-Foley sample routed into the shared mixer graph.
   * Returns `false` when muted, unloaded, offline, or at the transient voice cap so callers
   * can fall back seamlessly to procedural Web Audio synthesis.
   */
  playSample(id: FoleySampleId, opts: PlaySampleOptions = {}): boolean {
    if (this.disposed || !this._state.enabled || this.ctx.state !== 'running') return false;
    const buf = this.samples.get(id);
    if (!buf) return false;

    const ac = this.ctx;
    const rate = Math.max(0.25, Math.min(4, opts.playbackRate ?? 1));
    const offset = Math.max(0, Math.min(buf.duration - 0.01, opts.offset ?? 0));
    const available = Math.max(0.01, buf.duration - offset);
    const clipSec = opts.duration !== undefined ? Math.max(0.01, Math.min(available, opts.duration)) : available;
    const playDur = clipSec / rate;
    const startAt = opts.startAt !== undefined ? Math.max(ac.currentTime, opts.startAt) : ac.currentTime;
    const peak = Math.max(0.0002, opts.gain ?? 0.5);
    const fadeIn = Math.min(opts.fadeIn ?? 0.005, playDur * 0.25);
    const fadeOut = Math.min(opts.fadeOut ?? 0.012, playDur * 0.35);

    const src = ac.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(peak, startAt + fadeIn);
    if (playDur > fadeIn + fadeOut) {
      gain.gain.setValueAtTime(peak, startAt + playDur - fadeOut);
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + playDur);

    const nodes: AudioNode[] = [src, gain];
    if (opts.filter) {
      const flt = ac.createBiquadFilter();
      flt.type = opts.filter.type;
      flt.frequency.value = opts.filter.frequency;
      if (opts.filter.Q !== undefined) flt.Q.value = opts.filter.Q;
      src.connect(flt);
      flt.connect(gain);
      nodes.push(flt);
    } else {
      src.connect(gain);
    }

    const dest = opts.destination ?? this.buses[opts.bus ?? 'sfx'];
    gain.connect(dest);

    if (opts.reverb && (opts.reverbGain ?? 0) > 0) {
      const wet = ac.createGain();
      wet.gain.value = opts.reverbGain!;
      gain.connect(wet);
      wet.connect(this.reverbs[opts.reverb]);
      nodes.push(wet);
    }

    if (!this.trackTransient(src, nodes)) {
      for (const n of nodes) { try { n.disconnect(); } catch { /* ignore */ } }
      return false;
    }
    src.start(startAt, offset, clipSec);
    return true;
  }

  /** Universal 6-surface barefoot/pilgrim footstep synthesizer for Walk, Playthroughs & VR. */
  playFootstep(
    surface: FootstepSurface,
    opts: { stair?: boolean; speed?: number } = {},
  ): void {
    if (this.disposed || !this._state.enabled || this.ctx.state !== 'running') return;
    const ac = this.ctx;
    const now = ac.currentTime;
    const speedGain = Math.max(0.65, Math.min(1.25, (opts.speed ?? 2.4) / 2.6));
    const jitter = 0.88 + Math.random() * 0.24;
    const rateJitter = 0.91 + Math.random() * 0.18;
    const stairBoost = opts.stair ? 1.18 : 1.0;

    let sampleId: FoleySampleId = 'footstep_stone';
    let sampleGain = 0.16 * speedGain * stairBoost;
    let sampleFilter: PlaySampleOptions['filter'] | undefined;
    let sampleReverb: ReverbPreset | null = null;
    let sampleWet = 0;

    switch (surface) {
      case 'ashlar_stone':
        sampleId = 'footstep_stone';
        sampleGain = 0.17 * speedGain * stairBoost;
        sampleFilter = { type: 'lowpass', frequency: opts.stair ? 3400 : 2900, Q: 0.7 };
        sampleReverb = 'courtyard';
        sampleWet = 0.22;
        break;
      case 'tunnel_stone':
        sampleId = 'footstep_stone';
        sampleGain = 0.20 * speedGain * stairBoost;
        sampleFilter = { type: 'bandpass', frequency: 920 * jitter, Q: 1.1 };
        sampleReverb = 'tunnel';
        sampleWet = 0.72;
        break;
      case 'marble_sanctuary':
        sampleId = 'footstep_marble';
        sampleGain = 0.12 * speedGain;
        sampleReverb = 'heichal';
        sampleWet = 0.45;
        break;
      case 'desert_sand':
        sampleId = 'footstep_sand';
        sampleGain = 0.18 * speedGain;
        break;
      case 'earth_grass':
        sampleId = 'footstep_grass';
        sampleGain = 0.16 * speedGain;
        break;
      case 'water_shallow':
        sampleId = 'footstep_water';
        sampleGain = 0.20 * speedGain;
        sampleReverb = 'courtyard';
        sampleWet = 0.25;
        break;
    }

    const playedSample = this.playSample(sampleId, {
      bus: 'sfx',
      gain: sampleGain,
      playbackRate: rateJitter * (surface === 'tunnel_stone' ? 0.9 : opts.stair ? 1.06 : 1),
      filter: sampleFilter,
      reverb: sampleReverb,
      reverbGain: sampleWet,
      fadeIn: 0.004,
      fadeOut: 0.018,
    });

    if (!playedSample) {
      // 1. Procedural fallback surface impact texture (filtered noise burst)
      const src = ac.createBufferSource();
      src.buffer = surface === 'desert_sand' || surface === 'earth_grass' ? this.pinkNoise : this.whiteNoise;
      const filter = ac.createBiquadFilter();
      const gain = ac.createGain();
      let dur = 0.075;
      let peak = 0.08 * speedGain * stairBoost;
      let reverbSend: ReverbPreset | null = null;
      let sendGain = 0;

      switch (surface) {
        case 'ashlar_stone':
          filter.type = 'bandpass';
          filter.frequency.value = 1150 * jitter * (opts.stair ? 1.14 : 1);
          filter.Q.value = 2.1;
          dur = 0.068;
          peak = 0.085 * speedGain * stairBoost;
          reverbSend = 'courtyard';
          sendGain = 0.22;
          break;
        case 'tunnel_stone':
          filter.type = 'bandpass';
          filter.frequency.value = 840 * jitter;
          filter.Q.value = 2.6;
          dur = 0.085;
          peak = 0.105 * speedGain * stairBoost;
          reverbSend = 'tunnel';
          sendGain = 0.72;
          break;
        case 'marble_sanctuary':
          filter.type = 'bandpass';
          filter.frequency.value = 1480 * jitter;
          filter.Q.value = 2.8;
          dur = 0.055;
          peak = 0.055 * speedGain;
          reverbSend = 'heichal';
          sendGain = 0.45;
          break;
        case 'desert_sand':
          filter.type = 'bandpass';
          filter.frequency.value = 1650 * jitter;
          filter.Q.value = 0.9;
          dur = 0.115;
          peak = 0.095 * speedGain;
          break;
        case 'earth_grass':
          filter.type = 'lowpass';
          filter.frequency.value = 620 * jitter;
          dur = 0.095;
          peak = 0.09 * speedGain;
          break;
        case 'water_shallow':
          filter.type = 'bandpass';
          filter.frequency.value = 2100 * jitter;
          filter.Q.value = 1.2;
          dur = 0.145;
          peak = 0.11 * speedGain;
          reverbSend = 'courtyard';
          sendGain = 0.25;
          break;
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const nodes: AudioNode[] = [src, filter, gain];
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.buses.sfx);

      if (reverbSend && sendGain > 0) {
        const wet = ac.createGain();
        wet.gain.value = sendGain;
        gain.connect(wet);
        wet.connect(this.reverbs[reverbSend]);
        nodes.push(wet);
      }

      if (this.trackTransient(src, nodes)) {
        src.start(now, Math.random() * 0.8, dur + 0.02);
      } else {
        for (const n of nodes) { try { n.disconnect(); } catch { /* ignore */ } }
      }
    }

    // 2. Soft low-end heel thump on solid stone / marble surfaces (reduced blend when sampled)
    if (surface === 'ashlar_stone' || surface === 'tunnel_stone' || surface === 'marble_sanctuary') {
      const osc = ac.createOscillator();
      const thump = ac.createGain();
      osc.type = 'sine';
      const baseHz = surface === 'tunnel_stone' ? 92 : surface === 'marble_sanctuary' ? 132 : 112;
      osc.frequency.setValueAtTime(baseHz * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.055);
      const blend = playedSample ? 0.45 : 1;
      thump.gain.setValueAtTime(0.0001, now);
      thump.gain.linearRampToValueAtTime((surface === 'marble_sanctuary' ? 0.032 : 0.052) * speedGain * blend, now + 0.006);
      thump.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(thump);
      thump.connect(this.buses.sfx);
      if (this.trackTransient(osc, [osc, thump])) {
        osc.start(now);
        osc.stop(now + 0.065);
      } else {
        try { osc.disconnect(); thump.disconnect(); } catch { /* ignore */ }
      }
    }
  }

  /** Material-matched whisper-quiet tactile cues for Keilim 3D Studio & Cutaway overlays. */
  playStudioFoley(kind: StudioFoleyKind, intensity = 1): void {
    if (this.disposed || !this._state.enabled || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (kind === 'tick') {
      if (nowMs - this.lastTickAt < 64) return;
      this.lastTickAt = nowMs;
    } else if (kind === 'slide') {
      if (nowMs - this.lastSlideAt < 75) return;
      this.lastSlideAt = nowMs;
    }

    const ac = this.ctx;
    const now = ac.currentTime;
    const vol = Math.max(0.25, Math.min(1.2, intensity));

    if (kind === 'gold' || kind === 'bronze' || kind === 'part_tap') {
      const sampleId: FoleySampleId = kind === 'bronze' ? 'foley_bronze' : 'foley_gold';
      const played = this.playSample(sampleId, {
        bus: 'ui',
        gain: (kind === 'part_tap' ? 0.085 : 0.11) * vol,
        playbackRate: (kind === 'part_tap' ? 1.24 : 1.0) * (0.97 + Math.random() * 0.06),
        duration: kind === 'part_tap' ? 0.24 : undefined,
        reverb: kind === 'bronze' ? 'courtyard' : 'heichal',
        reverbGain: 0.18,
      });
      if (played) return;
      const freqs = kind === 'gold'
        ? [880, 1760, 2637]
        : kind === 'bronze'
          ? [392, 622, 987]
          : [1046, 1568];
      const dur = kind === 'part_tap' ? 0.16 : 0.42;
      freqs.forEach((f, idx) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'sine';
        osc.frequency.value = f * (0.99 + Math.random() * 0.02);
        const peak = (kind === 'part_tap' ? 0.042 : 0.052) * vol / (idx + 1);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur / (1 + idx * 0.45));
        osc.connect(g);
        g.connect(this.buses.ui);
        if (this.trackTransient(osc, [osc, g])) {
          osc.start(now);
          osc.stop(now + dur + 0.02);
        } else {
          try { osc.disconnect(); g.disconnect(); } catch { /* ignore */ }
        }
      });
      return;
    }

    if (kind === 'stone' || kind === 'cutaway_open' || kind === 'cutaway_close') {
      const played = this.playSample('foley_stone', {
        bus: 'ui',
        gain: (kind === 'stone' ? 0.14 : 0.12) * vol,
        playbackRate: kind === 'cutaway_open' ? 1.12 : kind === 'cutaway_close' ? 0.84 : 0.96 + Math.random() * 0.08,
        reverb: 'courtyard',
        reverbGain: 0.16,
      });
      if (played) return;
      const src = ac.createBufferSource();
      src.buffer = this.pinkNoise;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      const f0 = kind === 'cutaway_open' ? 280 : kind === 'cutaway_close' ? 520 : 210;
      const f1 = kind === 'cutaway_open' ? 620 : kind === 'cutaway_close' ? 220 : 140;
      bp.frequency.setValueAtTime(f0, now);
      bp.frequency.exponentialRampToValueAtTime(f1, now + 0.24);
      bp.Q.value = 2.2;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.095 * vol, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.buses.ui);
      if (this.trackTransient(src, [src, bp, g])) {
        src.start(now, Math.random() * 2, 0.32);
      } else {
        try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch { /* ignore */ }
      }
      return;
    }

    if (kind === 'xray') {
      const src = ac.createBufferSource();
      src.buffer = this.whiteNoise;
      const hp = ac.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2200, now);
      hp.frequency.exponentialRampToValueAtTime(4800, now + 0.22);
      hp.Q.value = 3.5;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.045 * vol, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.buses.ui);
      if (this.trackTransient(src, [src, hp, g])) {
        src.start(now, Math.random() * 0.5, 0.28);
      } else {
        try { src.disconnect(); hp.disconnect(); g.disconnect(); } catch { /* ignore */ }
      }
      return;
    }

    // 'tick' or 'slide' precision caliper detent
    if (this.playSample('foley_wood_click', {
      bus: 'ui',
      gain: (kind === 'slide' ? 0.055 : 0.08) * vol,
      playbackRate: kind === 'slide' ? 0.86 + vol * 0.36 : 1.1 + Math.random() * 0.08,
      fadeOut: 0.015,
    })) {
      return;
    }
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'triangle';
    const hz = kind === 'slide' ? 520 + vol * 280 : 1280;
    osc.frequency.setValueAtTime(hz, now);
    osc.frequency.exponentialRampToValueAtTime(hz * 0.72, now + 0.032);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime((kind === 'slide' ? 0.022 : 0.032), now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
    osc.connect(g);
    g.connect(this.buses.ui);
    if (this.trackTransient(osc, [osc, g])) {
      osc.start(now);
      osc.stop(now + 0.04);
    } else {
      try { osc.disconnect(); g.disconnect(); } catch { /* ignore */ }
    }
  }

  /** Whisper-quiet VR UI laser hover tick, trigger select click, and teleport whoosh. */
  playVrFoley(kind: VrFoleyKind): void {
    if (this.disposed || !this._state.enabled || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (kind === 'hover') {
      if (nowMs - this.lastHoverAt < 70) return;
      this.lastHoverAt = nowMs;
    }
    const ac = this.ctx;
    const now = ac.currentTime;
    if (kind === 'teleport') {
      const src = ac.createBufferSource();
      src.buffer = this.pinkNoise;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(360, now);
      bp.frequency.exponentialRampToValueAtTime(1400, now + 0.14);
      bp.frequency.exponentialRampToValueAtTime(480, now + 0.28);
      bp.Q.value = 2.0;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.buses.ui);
      if (this.trackTransient(src, [src, bp, g])) src.start(now, Math.random() * 2, 0.32);
      else { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch { /* ignore */ } }
      return;
    }
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(kind === 'hover' ? 980 : 660, now);
    if (kind === 'select') osc.frequency.exponentialRampToValueAtTime(990, now + 0.055);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(kind === 'hover' ? 0.018 : 0.045, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'hover' ? 0.028 : 0.075));
    osc.connect(g);
    g.connect(this.buses.ui);
    if (this.trackTransient(osc, [osc, g])) {
      osc.start(now);
      osc.stop(now + 0.085);
    } else {
      try { osc.disconnect(); g.disconnect(); } catch { /* ignore */ }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearSuspendTimer();
    this.ac.abort();
    this.samples.dispose();
    this.listeners.clear();
    this.panners.clear();
    void this.ctx.close().catch(() => {});
  }
}

let sharedEngine: AudioEngine | null = null;

export function getSharedAudioEngine(): AudioEngine | null {
  return sharedEngine;
}

export function ensureAudioEngine(existingContext?: AudioContext): AudioEngine | null {
  if (sharedEngine) {
    if (existingContext && existingContext !== sharedEngine.ctx) {
      void existingContext.close().catch(() => {});
    }
    return sharedEngine;
  }
  try {
    sharedEngine = new AudioEngine(existingContext);
    return sharedEngine;
  } catch {
    void existingContext?.close().catch(() => {});
    return null;
  }
}

export function disposeSharedAudioEngine(): void {
  if (!sharedEngine) return;
  sharedEngine.dispose();
  sharedEngine = null;
}
