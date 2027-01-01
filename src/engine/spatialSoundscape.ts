/**
 * Living soundscape and 3D eavesdropping for Har HaBayis, on top of the one shared `AudioEngine`.
 *
 *  - An extra ambient bed (murmur of the crowd in three speech bands, air in the colonnades, a torch and crickets at
 *    night, a far harp or horn by day). The fire, the water and the main wind stay with `TempleAudio`.
 *  - One spoken scene at a time, placed at its people with a `PannerNode`. Near it, sound fades in by distance. With
 *    "Listen In" the scene is heard clearly from anywhere, and the ambience drops by 6 dB.
 *  - Studio clips if the manifest lists them. If not, the voice of the device, or captions that keep their timing.
 *
 * Nothing here opens an AudioContext, and nothing is fetched until the user turns sound on.
 */
import {
  AUDIO_SCRIPTS_BY_ID, AUDIO_SCRIPTS_EN, VOICE_PROFILES, isScriptStaged, lineTextKey, resolveAudioPlace, toSpokenEnglish,
  type AudioPlace, type AudioPlaceReading, type AudioScript, type AudioScriptLine, type AudioSpace,
} from '../data/audioScriptsEn';
import type { TempleEraId } from '../data/eras';
import { templeAmosToWorldMeters, worldMetersToTempleAmos } from '../data/units';
import type { AudioEngine } from './audioEngine';

export const VOICE_MANIFEST_URL = '/audio/voices/en/manifest.json';
const CLIP_BASE = '/audio/voices/en/';
/** Half the amplitude is 6 dB less. */
export const FOCUS_DUCK = 0.5;
const MAX_CLIPS_IN_MEMORY = 6;
const TICK_MS = 120;
const PREFS_KEY = 'beis-hamikdash:listen-in:v1';
/** On a slow connection the caption does not wait longer than this for its clip. */
const CLIP_WAIT_SEC = 4;
/** A passing listener hears the next scene of a place after this rest. */
const REST_BETWEEN_SCENES_SEC = 14;

export interface VoiceClip {
  readonly file: string;
  /** `lineTextKey` of the words that were recorded. A clip of older words is not played under new captions. */
  readonly textKey: string;
}
export interface VoiceManifest { readonly clips: Readonly<Record<string, VoiceClip>> }

export type VoiceSource = 'studio' | 'device' | 'captions';

export interface NearbyScene {
  readonly scriptId: string;
  readonly distanceAmos: number;
  /** 0 at the edge of hearing, 4 beside the speakers. */
  readonly strength: number;
}

export interface ListenSnapshot {
  readonly scriptId: string | null;
  readonly lineIndex: number;
  readonly playing: boolean;
  readonly finished: boolean;
  /** Opened with "Listen In", and not overheard in passing. */
  readonly focused: boolean;
  readonly source: VoiceSource;
  readonly near: NearbyScene | null;
}

export interface SoundscapeFrame {
  /** The camera or the head, in world metres. */
  listener: { readonly x: number; readonly y: number; readonly z: number };
  era: TempleEraId;
  night: boolean;
  holyDay: boolean;
  /** `temples.scale.x`: the length of the amah on screen divided by 48 cm. */
  scale: number;
  reading: AudioPlaceReading;
  interior: boolean;
  tunnel: boolean;
  /** A story, a journey, a guided service or the Keilim studio has the sound: everything here is silent. */
  blocked: boolean;
  /** The film plays or a person is speaking to the user: nothing is overheard, but Listen In goes on. */
  quiet: boolean;
  /** `false` while Settings hides them. Nobody overhears people who are hidden. */
  kohanim?: boolean;
  others?: boolean;
}

/** Where Kohanim and Levi'im speak among themselves, and where they speak with visitors. Everywhere else the visitors speak. */
const AMONG_KOHANIM: ReadonlySet<AudioScript['stationId']> = new Set(['duchan', 'har_watch_24_posts', 'har_wood_chamber']);
const WITH_KOHANIM: ReadonlySet<AudioScript['stationId']> = new Set(['har_metzora_nikanor', 'har_sotah_kinnim']);
/** Whether the people of the scene are there now, and in view. */
export const isHeard = (script: AudioScript, frame: Pick<SoundscapeFrame, 'era' | 'night' | 'holyDay' | 'kohanim' | 'others'>): boolean => {
  const alone = AMONG_KOHANIM.has(script.stationId);
  return isScriptStaged(script, frame.era, frame.night, frame.holyDay)
    && (alone || frame.others !== false)
    && (!(alone || WITH_KOHANIM.has(script.stationId)) || frame.kohanim !== false);
};

export interface EavesdropMix { readonly gain: number; readonly lowpassHz: number; readonly reverb: number }

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/**
 * How a scene sounds at a distance. In passing it is muffled at the edge of its radius, silent beyond it, and clear
 * beside the speakers. With Listen In it stays clear at any distance and only gets a little more air around it.
 */
export function eavesdropMix(distanceAmos: number, radiusAmos: number, focused: boolean): EavesdropMix {
  const near = Math.min(6, radiusAmos * 0.22);
  const t = clamp01((distanceAmos - near) / Math.max(1e-3, radiusAmos - near));
  if (focused) {
    const far = clamp01(distanceAmos / (radiusAmos * 4));
    return { gain: 1 - 0.22 * far, lowpassHz: 14000 - 6500 * far, reverb: 0.1 + 0.12 * far };
  }
  const fade = 1 - t * t * (3 - 2 * t);
  return { gain: fade / (1 + 1.4 * t), lowpassHz: 700 * Math.pow(12000 / 700, 1 - t), reverb: 0.08 + 0.24 * t };
}

export const nearStrength = (distanceAmos: number, radiusAmos: number): number =>
  distanceAmos >= radiusAmos ? 0 : Math.max(1, Math.min(4, Math.ceil((1 - distanceAmos / radiusAmos) * 4 + 0.35)));

export interface SoundscapeLayers {
  readonly crowd: number;
  readonly air: number;
  readonly airHz: number;
  readonly torch: number;
  /** Chirps and far notes for each minute. */
  readonly cricketsPerMin: number;
  readonly notesPerMin: number;
}

const CROWD: Readonly<Record<TempleEraId, number>> = {
  bayis_shlishi: 1, bayis_sheni: 1, bayis_rishon: 0.8, bayis_sheni_ezra: 0.42, shiloh: 0.3, givon: 0.34, mishkan: 0.26,
};
/** Desert wind at the Mishkan, a breeze on the hill of Shiloh, and air between pillars at the Houses. */
const AIR: Readonly<Record<TempleEraId, readonly [gain: number, hz: number]>> = {
  mishkan: [0.034, 190], shiloh: [0.026, 300], givon: [0.03, 280], bayis_rishon: [0.016, 420], bayis_sheni_ezra: [0.017, 400],
  bayis_sheni: [0.016, 430], bayis_shlishi: [0.016, 440],
};

/** The targets of the extra ambient bed. `heightAmos` and `rangeAmos` say how far the listener is from the courts. */
export function soundscapeLayers(input: {
  era: TempleEraId; night: boolean; holyDay?: boolean; interior: boolean; tunnel: boolean; heightAmos: number; rangeAmos: number;
}): SoundscapeLayers {
  const open = input.tunnel ? 0.05 : input.interior ? 0.14 : 1;
  const reach = Math.max(0.1, 1 - clamp01((input.heightAmos - 12) / 110)) * Math.max(0.08, 1 - clamp01((input.rangeAmos - 220) / 320));
  const [air, airHz] = AIR[input.era];
  const house = input.era !== 'mishkan' && input.era !== 'shiloh' && input.era !== 'givon';
  return {
    crowd: 0.034 * CROWD[input.era] * (input.night ? 0.05 : 1) * reach * open,
    air: air * (input.night ? 0.8 : 1) * open,
    airHz: input.night ? airHz * 0.8 : airHz,
    torch: input.night && !input.holyDay ? 0.011 * reach * (input.tunnel ? 1 : open) : 0,
    cricketsPerMin: input.night && open === 1 ? (house ? 16 : 26) : 0,
    notesPerMin: !input.night && house && open === 1 && reach > 0.3 ? 1.1 : 0,
  };
}

interface Bed {
  readonly engine: AudioEngine;
  readonly nodes: AudioNode[];
  readonly sources: AudioScheduledSourceNode[];
  readonly bands: readonly GainNode[];
  readonly crowd: GainNode;
  readonly air: GainNode;
  readonly airFilter: BiquadFilterNode;
  readonly torch: GainNode;
}

/** The chain of the scene that is heard now: input, low-pass, panner, and a send to the reverb of its space. */
interface SceneRig {
  readonly engine: AudioEngine;
  readonly space: AudioSpace;
  readonly input: GainNode;
  readonly lowpass: BiquadFilterNode;
  readonly panner: PannerNode;
  readonly wet: GainNode;
  readonly murmur: GainNode;
  readonly murmurBands: readonly BiquadFilterNode[];
  readonly murmurSource: AudioBufferSourceNode;
}

interface Player {
  readonly script: AudioScript;
  focused: boolean;
  playing: boolean;
  finished: boolean;
  line: number;
  phase: 'loading' | 'line' | 'pause';
  /** Seconds into the phase. */
  elapsed: number;
  lineSec: number;
  source: VoiceSource;
  clip: { readonly node: AudioBufferSourceNode; readonly gain: GainNode; readonly startedAt: number; readonly offset: number } | null;
  /** Where a paused studio clip goes on. */
  resumeAt: number;
  serial: number;
}

export interface SoundscapeOptions {
  /** The shared engine, once it exists. This class never makes one. */
  readonly getEngine: () => AudioEngine | null | undefined;
  readonly fetchImpl?: typeof fetch;
  /** The speech engine of the device. Null turns it off. */
  readonly speech?: SpeechSynthesis | null;
}

const isManifest = (value: unknown): value is VoiceManifest =>
  typeof value === 'object' && value !== null && typeof (value as { clips?: unknown }).clips === 'object' && (value as { clips?: unknown }).clips !== null;

const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|eloquence)\b/i;
const FEMALE = /\b(female|samantha|karen|moira|tessa|victoria|zira|jenny|aria|susan|hazel|libby|sonia|ava|allison|fiona|serena|kate|emma|michelle|ana)\b/i;
const MALE = /\b(male|daniel|alex|david|mark|guy|ryan|george|oliver|arthur|aaron|tom|rishi|gordon|james|thomas|christopher|eric|brian|roger)\b/i;

export class SpatialSoundscape {
  private readonly getEngine: () => AudioEngine | null | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly speech: SpeechSynthesis | null;
  private readonly listeners = new Set<(snapshot: ListenSnapshot) => void>();
  private readonly aborter = new AbortController();
  private readonly clips = new Map<string, AudioBuffer | null>();
  private readonly loading = new Map<string, Promise<AudioBuffer | null>>();
  private readonly heard = new Set<string>();

  private manifest: VoiceManifest | null = null;
  private manifestTask: Promise<VoiceManifest> | null = null;
  private bed: Bed | null = null;
  private rig: SceneRig | null = null;
  private player: Player | null = null;
  private near: NearbyScene | null = null;
  private frame: SoundscapeFrame | null = null;
  private lastSnapshot: ListenSnapshot | null = null;
  private timer: number | undefined;
  private lastTick = 0;
  private ducked = false;
  private deviceVoice = true;
  private overhear = true;
  private speechCancelledAt = -Infinity;
  private rest = 0;
  private sinceScan = Infinity;
  private nextChirp = 1.5;
  private nextNote = 20;
  private syllableIn = 0;
  private readonly sent = new Map<AudioParam, number>();
  private disposed = false;

  constructor(options: SoundscapeOptions) {
    this.getEngine = options.getEngine;
    this.fetchImpl = options.fetchImpl ?? ((...args) => fetch(...args));
    this.speech = options.speech !== undefined
      ? options.speech
      : (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);
    try {
      const saved = JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? '{}') as { deviceVoice?: unknown; overhear?: unknown };
      if (saved.deviceVoice === false) this.deviceVoice = false;
      if (saved.overhear === false) this.overhear = false;
    } catch { /* No storage here. The defaults stand. */ }
  }

  private savePrefs(): void {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify({ deviceVoice: this.deviceVoice, overhear: this.overhear }));
    } catch { /* The choice lasts for this visit only. */ }
  }

  // ── State for the panel ───────────────────────────────────────────────────

  get snapshot(): ListenSnapshot {
    const p = this.player;
    return {
      scriptId: p?.script.id ?? null, lineIndex: p?.line ?? 0, playing: p?.playing ?? false, finished: p?.finished ?? false,
      focused: p?.focused ?? false, source: p?.source ?? 'captions', near: this.near,
    };
  }

  onChange(fn: (snapshot: ListenSnapshot) => void): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  private emit(): void {
    const next = this.snapshot;
    const last = this.lastSnapshot;
    if (
      last && last.scriptId === next.scriptId && last.lineIndex === next.lineIndex && last.playing === next.playing
      && last.finished === next.finished && last.focused === next.focused && last.source === next.source
      && last.near?.scriptId === next.near?.scriptId && last.near?.strength === next.near?.strength
    ) return;
    this.lastSnapshot = next;
    for (const fn of this.listeners) fn(next);
  }

  /** How far the listener is from a scene in the era on screen, in amos, or null if it does not take place there. */
  distanceTo(script: AudioScript, frame: Pick<SoundscapeFrame, 'listener' | 'era' | 'scale' | 'reading'>): number | null {
    const at = resolveAudioPlace(script, frame.era, frame.reading);
    if (!at) return null;
    const [x, y, z] = worldMetersToTempleAmos(frame.listener.x, frame.listener.y, frame.listener.z, frame.scale);
    return Math.hypot(x - at.anchorAmos[0], y - at.anchorAmos[1], z - at.anchorAmos[2]);
  }

  // ── Commands of the panel ─────────────────────────────────────────────────

  /** "Listen In": hear this scene clearly from anywhere. An overheard scene goes on from the line it has reached. */
  listen(scriptId: string, fromLine?: number): boolean {
    const script = AUDIO_SCRIPTS_BY_ID.get(scriptId);
    if (this.disposed || !script) return false;
    const current = this.player;
    const line = Math.max(0, Math.min(script.lines.length - 1,
      fromLine ?? (current?.script === script && !current.finished ? current.line : 0)));
    this.stopLine();
    this.player = this.newPlayer(script, true, line);
    this.setDucked(true);
    this.startLine();
    this.emit();
    return true;
  }

  play(): void {
    const p = this.player;
    if (!p || p.playing) return;
    if (p.finished) { this.listen(p.script.id, 0); return; }
    p.playing = true;
    if (p.focused) this.setDucked(true);
    if (p.phase === 'pause') this.arm();
    else this.startLine(p.resumeAt);
    this.emit();
  }

  pause(): void {
    const p = this.player;
    if (!p?.playing) return;
    if (p.clip) p.resumeAt = this.clipElapsed(p);
    this.silenceLine();
    p.playing = false;
    if (p.focused) this.setDucked(false);
    this.emit();
  }

  /** Go to a line and say it. */
  seek(line: number): void {
    const p = this.player;
    if (!p || line < 0 || line >= p.script.lines.length) return;
    this.listen(p.script.id, line);
  }

  /** Give the ambience back. The scene may then be overheard again by someone who stands beside it. */
  stop(): void {
    this.stopLine();
    this.player = null;
    this.setDucked(false);
    this.closeRig();
    this.rest = 4;
    this.emit();
  }

  setDeviceVoice(on: boolean): void {
    if (this.deviceVoice === on) return;
    this.deviceVoice = on;
    this.savePrefs();
    const p = this.player;
    if (p?.playing && p.source !== 'studio' && p.phase !== 'pause') this.startLine();
    this.emit();
  }

  /** Whether talk is heard in passing, without Listen In. */
  setOverhear(on: boolean): void {
    if (this.overhear === on) return;
    this.overhear = on;
    this.savePrefs();
    if (!on) {
      this.near = null;
      if (this.player && !this.player.focused) this.stop();
    }
    this.emit();
  }

  get overhearOn(): boolean { return this.overhear; }
  get deviceVoiceOn(): boolean { return this.deviceVoice; }
  /** Whether this device has an English voice at all. */
  get deviceVoiceAvailable(): boolean { return this.voices().length > 0; }

  /** The user turned sound on or off. Captions keep going either way. */
  syncSound(on: boolean): void {
    if (this.disposed) return;
    if (!on) {
      this.near = null;
      if (this.player && !this.player.focused) this.stop();
    } else if (this.player?.focused && this.player.playing) {
      this.setDucked(true);
    }
    const p = this.player;
    if (p?.playing && p.phase !== 'pause') this.startLine();
    else this.emit();
  }

  // ── The frame ─────────────────────────────────────────────────────────────

  /** A story, a journey or the Keilim studio has the sound now. */
  hold(): void {
    if (this.player) this.stop();
    this.near = null;
    if (this.bed) {
      this.aim(this.bed.crowd.gain, 0, 0.4);
      this.aim(this.bed.air.gain, 0, 0.4);
      this.aim(this.bed.torch.gain, 0, 0.4);
    }
    this.emit();
  }

  /** Once for each drawn frame while sound is on. */
  update(dt: number, frame: SoundscapeFrame): void {
    if (this.disposed) return;
    this.frame = frame;
    const engine = this.liveEngine();
    if (!engine) return;
    if (frame.blocked) { this.hold(); return; }
    void this.loadManifest();
    this.updateBed(engine, dt, frame);

    this.rest = Math.max(0, this.rest - dt);
    this.sinceScan += dt;
    if (this.sinceScan > 0.2) {
      this.sinceScan = 0;
      this.scan(frame);
    }
    this.aimRig(frame);
  }

  private liveEngine(): AudioEngine | null {
    const engine = this.getEngine();
    return engine && engine.enabled && engine.ctx.state === 'running' ? engine : null;
  }

  /** Find the nearest scene that is really taking place, and start or stop the overheard one. */
  private scan(frame: SoundscapeFrame): void {
    let best: { script: AudioScript; distance: number } | null = null;
    let fresh: { script: AudioScript; distance: number } | null = null;
    const quiet = frame.quiet || !this.overhear;
    for (const script of quiet ? [] : AUDIO_SCRIPTS_EN) {
      if (!isHeard(script, frame)) continue;
      const distance = this.distanceTo(script, frame);
      if (distance === null || distance >= script.listenRadiusAmos) continue;
      if (!best || distance < best.distance) best = { script, distance };
      if (!this.heard.has(script.id) && (!fresh || distance < fresh.distance)) fresh = { script, distance };
    }
    // Everything here has been heard once, so it may be heard again.
    if (best && !fresh) this.heard.clear();
    const p = this.player;
    const kept = p && !p.focused && !quiet ? this.distanceTo(p.script, frame) : null;
    const staysNear = p && !p.focused && kept !== null && kept < p.script.listenRadiusAmos * 1.12
      && isHeard(p.script, frame);
    const chosen = staysNear ? { script: p.script, distance: kept } : (fresh ?? best);
    this.near = chosen
      ? { scriptId: chosen.script.id, distanceAmos: chosen.distance, strength: nearStrength(chosen.distance, chosen.script.listenRadiusAmos) || 1 }
      : null;

    if (p?.focused) { this.emit(); return; }
    if (p && (!staysNear || p.finished)) {
      if (p.finished) {
        this.heard.add(p.script.id);
        this.stop();
        this.rest = REST_BETWEEN_SCENES_SEC;
      } else this.stop();
    }
    if (!this.player && chosen && this.rest <= 0) {
      this.player = this.newPlayer(chosen.script, false, 0);
      this.startLine();
    }
    this.emit();
  }

  // ── Lines ─────────────────────────────────────────────────────────────────

  private newPlayer(script: AudioScript, focused: boolean, line: number): Player {
    return {
      script, focused, playing: true, finished: false, line, phase: 'loading', elapsed: 0, lineSec: 0,
      source: 'captions', clip: null, resumeAt: 0, serial: 0,
    };
  }

  private startLine(offset = 0): void {
    const p = this.player;
    if (!p) return;
    this.silenceLine();
    const line = p.script.lines[p.line]!;
    const serial = ++p.serial;
    p.elapsed = 0;
    p.resumeAt = 0;
    p.lineSec = line.estDurationSec;
    p.playing = true;
    p.finished = false;
    this.arm();
    const engine = this.liveEngine();
    const listed = this.clipOf(line);
    if (engine && (listed || !this.manifest)) {
      p.phase = 'loading';
      p.source = listed ? 'studio' : p.source;
      const ready = listed ? this.clips.get(listed.file) : undefined;
      if (ready) { this.sayStudio(p, line, ready, offset); return; }
      void this.loadLine(line).then((buffer) => {
        if (this.disposed || this.player !== p || p.serial !== serial || !p.playing) return;
        if (buffer) this.sayStudio(p, line, buffer, offset);
        else this.sayWithoutClip(p, line);
        this.emit();
      });
      return;
    }
    this.sayWithoutClip(p, line);
  }

  private sayStudio(p: Player, line: AudioScriptLine, buffer: AudioBuffer, offset: number): void {
    const engine = this.liveEngine();
    const rig = engine && this.openRig(engine, p.script);
    if (!engine || !rig) { this.sayWithoutClip(p, line); return; }
    const { ctx } = engine;
    const at = Math.min(Math.max(0, offset), Math.max(0, buffer.duration - 0.05));
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.02);
    node.connect(gain);
    gain.connect(rig.input);
    if (!engine.trackTransient(node, [node, gain])) {
      node.disconnect();
      gain.disconnect();
      this.sayWithoutClip(p, line);
      return;
    }
    node.start(ctx.currentTime, at);
    p.clip = { node, gain, startedAt: ctx.currentTime, offset: at };
    p.source = 'studio';
    p.phase = 'line';
    p.lineSec = buffer.duration;
    const next = p.script.lines[p.line + 1];
    if (next) void this.loadLine(next);
  }

  /** No studio clip: the voice of the device if the user listens in, and in any case captions in time. */
  private sayWithoutClip(p: Player, line: AudioScriptLine): void {
    p.phase = 'line';
    p.elapsed = 0;
    p.lineSec = line.estDurationSec;
    p.source = 'captions';
    const engine = this.liveEngine();
    if (engine && p.focused && this.deviceVoice && this.sayDevice(p, line)) {
      p.source = 'device';
      return;
    }
    // A wordless murmur in the pitch of the speaker, so that a passer-by knows that people are talking there.
    if (engine) this.murmur(this.openRig(engine, p.script), line);
  }

  private voices(): SpeechSynthesisVoice[] {
    if (!this.speech) return [];
    let all: SpeechSynthesisVoice[] = [];
    try { all = this.speech.getVoices(); } catch { return []; }
    return all.filter((v) => /^en([-_]|$)/i.test(v.lang) && !NOVELTY.test(v.name)
      && (v.localService || typeof navigator === 'undefined' || navigator.onLine !== false));
  }

  private sayDevice(p: Player, line: AudioScriptLine): boolean {
    const { speech } = this;
    const voices = this.voices();
    if (!speech || !voices.length || typeof SpeechSynthesisUtterance === 'undefined') return false;
    const profile = VOICE_PROFILES[line.voiceProfile];
    const wanted = profile.browser.gender === 'female' ? FEMALE : MALE;
    const fitting = voices.filter((v) => wanted.test(v.name));
    const pool = fitting.length ? fitting : voices;
    // Each profile keeps its own voice in the pool, so that two speakers of a scene differ where the device allows it.
    const voice = pool[Object.keys(VOICE_PROFILES).indexOf(profile.id) % pool.length]!;
    const said = new SpeechSynthesisUtterance(toSpokenEnglish(line.textEn));
    said.voice = voice;
    said.lang = voice.lang.replace('_', '-');
    said.pitch = profile.browser.pitch;
    said.rate = profile.browser.rate;
    const engineState = this.getEngine()?.state;
    said.volume = engineState ? clamp01(engineState.master * engineState.sfx * 1.25) : 1;
    const serial = p.serial;
    // The clock may not pass the voice. It waits for the end, up to a limit in case the device never reports one.
    p.lineSec = line.estDurationSec * 2 + 4;
    let started = false;
    const fallBackToCaptions = (): void => {
      if (this.player !== p || p.serial !== serial || p.phase !== 'line') return;
      p.source = 'captions';
      p.lineSec = Math.max(line.estDurationSec, p.elapsed);
      this.emit();
    };
    const over = (): void => {
      if (this.player !== p || p.serial !== serial || p.phase !== 'line') return;
      p.lineSec = p.elapsed;
    };
    said.onstart = () => { started = true; };
    said.onend = over;
    said.onerror = fallBackToCaptions;
    // Chrome drops words that come right after `cancel()`.
    window.setTimeout(() => {
      if (this.disposed || this.player !== p || p.serial !== serial || !p.playing) return;
      try {
        if (speech.paused) speech.resume();
        speech.speak(said);
        // If the browser silently refuses speech (autoplay/gesture gate), drop straight back to timed captions.
        window.setTimeout(() => {
          if (!started && !speech.speaking && !this.disposed) fallBackToCaptions();
        }, 1800);
      } catch {
        fallBackToCaptions();
      }
    }, Math.max(0, 140 - (performance.now() - this.speechCancelledAt)));
    return true;
  }

  private clipElapsed(p: Player): number {
    const engine = this.getEngine();
    return p.clip && engine ? p.clip.offset + (engine.ctx.currentTime - p.clip.startedAt) : p.elapsed;
  }

  /** Stop the sound of the present line at once, without a click. */
  private silenceLine(): void {
    const p = this.player;
    if (p) p.serial++;
    if (p?.clip) {
      const { node, gain } = p.clip;
      const engine = this.getEngine();
      const now = engine?.ctx.currentTime ?? 0;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0, now, 0.015);
        node.stop(now + 0.08);
      } catch { /* It has ended already. */ }
      p.clip = null;
    }
    if (p?.source === 'device') {
      try { this.speech?.cancel(); } catch { /* The device has no speech now. */ }
      this.speechCancelledAt = performance.now();
    }
    if (this.rig) this.aim(this.rig.murmur.gain, 0, 0.12);
  }

  private stopLine(): void {
    this.silenceLine();
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.timer = undefined;
  }

  /** The clock of the captions. It is apart from the render loop, which slows down on a still view. */
  private arm(): void {
    if (this.timer !== undefined || typeof window === 'undefined') return;
    this.lastTick = performance.now();
    this.timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.5, (now - this.lastTick) / 1000);
      this.lastTick = now;
      if (!document.hidden) this.advance(dt);
    }, TICK_MS);
  }

  /** Move the present scene on by `dt` seconds. */
  advance(dt: number): void {
    const p = this.player;
    if (!p?.playing || this.disposed) {
      this.stopLine();
      return;
    }
    if (p.phase === 'loading') {
      p.elapsed += dt;
      if (p.elapsed < CLIP_WAIT_SEC) return;
      p.serial++;
      this.sayWithoutClip(p, p.script.lines[p.line]!);
      this.emit();
      return;
    }
    p.elapsed = p.phase === 'line' && p.clip ? this.clipElapsed(p) : p.elapsed + dt;
    if (p.phase === 'line') {
      if (this.rig && p.source === 'captions') this.syllable(dt);
      if (p.elapsed < p.lineSec) return;
      p.clip = null;
      if (this.rig) this.aim(this.rig.murmur.gain, 0, 0.1);
      p.phase = 'pause';
      p.elapsed = 0;
      return;
    }
    if (p.elapsed < p.script.lines[p.line]!.pauseAfterSec) return;
    if (p.line + 1 < p.script.lines.length) {
      p.line += 1;
      this.startLine();
    } else {
      this.stopLine();
      p.playing = false;
      p.finished = true;
      if (p.focused) this.setDucked(false);
    }
    this.emit();
  }

  private setDucked(on: boolean): void {
    const engine = this.getEngine();
    if (!engine) {
      if (!on) this.ducked = false;
      return;
    }
    if (this.ducked === on) return;
    this.ducked = on;
    engine.setDuck('ambient', on ? FOCUS_DUCK : 1, 0.35);
    engine.setDuck('music', on ? FOCUS_DUCK : 1, 0.35);
  }

  // ── Studio clips ──────────────────────────────────────────────────────────

  private clipOf(line: AudioScriptLine): VoiceClip | null {
    const clip = this.manifest?.clips[line.id];
    return clip && typeof clip.file === 'string' && clip.textKey === lineTextKey(line.textEn) ? clip : null;
  }

  /** Once, and only with sound on. A missing, broken or offline manifest means that no clips are listed. */
  private loadManifest(): Promise<VoiceManifest> {
    if (this.manifest) return Promise.resolve(this.manifest);
    return (this.manifestTask ??= (async () => {
      let found: VoiceManifest = { clips: {} };
      try {
        const res = await this.fetchImpl(VOICE_MANIFEST_URL, { signal: this.aborter.signal });
        if (res.ok) {
          const data: unknown = await res.json();
          if (isManifest(data)) found = data;
        }
      } catch { /* Offline, or not JSON. The captions do not need it. */ }
      this.manifest = found;
      return found;
    })());
  }

  private async loadLine(line: AudioScriptLine): Promise<AudioBuffer | null> {
    await this.loadManifest();
    const clip = this.clipOf(line);
    const engine = this.liveEngine();
    if (!clip || !engine) return null;
    const cached = this.clips.get(clip.file);
    if (cached !== undefined) return cached;
    let task = this.loading.get(clip.file);
    if (!task) {
      task = (async () => {
        let buffer: AudioBuffer | null = null;
        try {
          const res = await this.fetchImpl(CLIP_BASE + encodeURIComponent(clip.file), { signal: this.aborter.signal });
          if (res.ok) buffer = await engine.ctx.decodeAudioData(await res.arrayBuffer());
        } catch { /* The caption still shows. */ }
        this.loading.delete(clip.file);
        if (this.disposed) return null;
        this.clips.set(clip.file, buffer);
        // Decoded speech is large. Keep the last few lines only.
        for (const key of this.clips.keys()) {
          if (this.clips.size <= MAX_CLIPS_IN_MEMORY) break;
          this.clips.delete(key);
        }
        return buffer;
      })();
      this.loading.set(clip.file, task);
    }
    return task;
  }

  // ── Nodes ─────────────────────────────────────────────────────────────────

  /** Send a new target only if it differs enough to hear, so that a still view schedules nothing. */
  private aim(param: AudioParam, value: number, tc: number): void {
    const last = this.sent.get(param);
    if (last !== undefined && Math.abs(last - value) <= Math.max(1e-5, Math.abs(last) * 0.03) && (value !== 0 || last === 0)) return;
    this.sent.set(param, value);
    const ctx = (this.rig?.engine ?? this.bed?.engine ?? this.getEngine())?.ctx;
    if (ctx) param.setTargetAtTime(value, ctx.currentTime, tc);
  }

  private placeNow(script: AudioScript): AudioPlace {
    const { frame } = this;
    return (frame && resolveAudioPlace(script, frame.era, frame.reading)) ?? script.places[script.eras[0]!]!;
  }

  private openRig(engine: AudioEngine, script: AudioScript): SceneRig {
    const { space } = this.placeNow(script);
    if (this.rig && this.rig.engine === engine && this.rig.space === space) return this.rig;
    this.closeRig();
    const { ctx } = engine;
    const input = ctx.createGain();
    input.gain.value = 0;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 900;
    // `eavesdropMix` sets the loudness, so the panner gives only the direction.
    const panner = engine.createPanner({ refDistance: 1, rolloffFactor: 0 });
    const wet = ctx.createGain();
    wet.gain.value = 0;
    const murmur = ctx.createGain();
    murmur.gain.value = 0;
    const murmurSource = ctx.createBufferSource();
    murmurSource.buffer = engine.pinkNoise;
    murmurSource.loop = true;
    const murmurBands = [430, 1150].map((hz) => {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = hz;
      band.Q.value = 5;
      murmurSource.connect(band);
      band.connect(murmur);
      return band;
    });
    murmur.connect(input);
    input.connect(lowpass);
    lowpass.connect(panner);
    lowpass.connect(wet);
    panner.connect(engine.buses.sfx);
    wet.connect(engine.reverbs[space]);
    murmurSource.start();
    this.rig = { engine, space, input, lowpass, panner, wet, murmur, murmurBands, murmurSource };
    if (this.frame) this.aimRig(this.frame);
    return this.rig;
  }

  private aimRig(frame: SoundscapeFrame): void {
    const { rig, player } = this;
    if (!rig || !player) return;
    const at = this.placeNow(player.script);
    const [x, y, z] = templeAmosToWorldMeters(at.anchorAmos[0], at.anchorAmos[1], at.anchorAmos[2], frame.scale);
    const p = rig.panner;
    if (!p.positionX || this.sent.get(p.positionX) !== x || this.sent.get(p.positionY) !== y || this.sent.get(p.positionZ) !== z) {
      if (p.positionX) {
        this.sent.set(p.positionX, x);
        this.sent.set(p.positionY, y);
        this.sent.set(p.positionZ, z);
      }
      rig.engine.setPannerPosition(p, x, y, z, 0.03);
    }
    const distance = this.distanceTo(player.script, frame) ?? 0;
    const mix = eavesdropMix(distance, player.script.listenRadiusAmos, player.focused);
    this.aim(rig.input.gain, mix.gain * 1.35, 0.18);
    this.aim(rig.lowpass.frequency, mix.lowpassHz, 0.18);
    this.aim(rig.wet.gain, mix.reverb, 0.25);
  }

  private closeRig(): void {
    const { rig } = this;
    if (!rig) return;
    this.rig = null;
    const now = rig.engine.ctx.currentTime;
    const nodes: AudioNode[] = [rig.input, rig.lowpass, rig.panner, rig.wet, rig.murmur, ...rig.murmurBands, rig.murmurSource];
    for (const param of [rig.input.gain, rig.lowpass.frequency, rig.wet.gain, rig.murmur.gain, rig.panner.positionX, rig.panner.positionY, rig.panner.positionZ]) {
      this.sent.delete(param);
    }
    for (const band of rig.murmurBands) this.sent.delete(band.frequency);
    rig.input.gain.setTargetAtTime(0, now, 0.05);
    rig.murmurSource.onended = () => {
      for (const node of nodes) { try { node.disconnect(); } catch { /* It is off already. */ } }
    };
    try { rig.murmurSource.stop(now + 0.3); } catch { /* It has ended already. */ }
  }

  private murmur(rig: SceneRig, line: AudioScriptLine): void {
    const { pitch } = VOICE_PROFILES[line.voiceProfile].browser;
    rig.murmurBands.forEach((band, i) => this.aim(band.frequency, (i ? 1150 : 430) * (0.7 + pitch * 0.35), 0.08));
    this.syllableIn = 0;
  }

  /** About four syllables a second, with short breaks. */
  private syllable(dt: number): void {
    const { rig } = this;
    this.syllableIn -= dt;
    if (!rig || this.syllableIn > 0) return;
    this.syllableIn = 0.16 + Math.random() * 0.2;
    this.aim(rig.murmur.gain, Math.random() < 0.16 ? 0.002 : 0.05 + Math.random() * 0.09, 0.05);
  }

  private updateBed(engine: AudioEngine, dt: number, frame: SoundscapeFrame): void {
    const bed = this.openBed(engine);
    const [x, y, z] = worldMetersToTempleAmos(frame.listener.x, frame.listener.y, frame.listener.z, frame.scale);
    const layers = soundscapeLayers({
      era: frame.era, night: frame.night, holyDay: frame.holyDay, interior: frame.interior, tunnel: frame.tunnel,
      heightAmos: y, rangeAmos: Math.hypot(x - 60, z),
    });
    this.aim(bed.crowd.gain, layers.crowd, 0.9);
    this.aim(bed.air.gain, layers.air, 1.2);
    this.aim(bed.airFilter.frequency, layers.airHz, 1.2);
    this.aim(bed.torch.gain, layers.torch, 0.8);
    // The three speech bands rise and fall apart from one another, as many talkers do.
    if (layers.crowd > 0.001 && Math.random() < dt * 5) {
      this.aim(bed.bands[Math.floor(Math.random() * bed.bands.length)]!.gain, 0.45 + Math.random() * 0.8, 0.16);
    }
    this.nextChirp -= dt;
    if (layers.cricketsPerMin > 0 && this.nextChirp <= 0) {
      this.nextChirp = (60 / layers.cricketsPerMin) * (0.5 + Math.random());
      this.chirp(engine);
    }
    this.nextNote -= dt;
    if (layers.notesPerMin > 0 && this.nextNote <= 0) {
      this.nextNote = (60 / layers.notesPerMin) * (0.6 + Math.random() * 0.8);
      this.farNote(engine);
    }
  }

  private openBed(engine: AudioEngine): Bed {
    if (this.bed?.engine === engine) return this.bed;
    this.closeBed();
    const { ctx } = engine;
    const nodes: AudioNode[] = [];
    const sources: AudioBufferSourceNode[] = [];
    const keep = <T extends AudioNode>(node: T): T => { nodes.push(node); return node; };
    const gain = (value: number, to: AudioNode): GainNode => {
      const node = keep(ctx.createGain());
      node.gain.value = value;
      node.connect(to);
      return node;
    };
    const filter = (type: BiquadFilterType, hz: number, q: number, to: AudioNode): BiquadFilterNode => {
      const node = keep(ctx.createBiquadFilter());
      node.type = type;
      node.frequency.value = hz;
      node.Q.value = q;
      node.connect(to);
      return node;
    };
    const noise = (rate: number): AudioBufferSourceNode => {
      const node = keep(ctx.createBufferSource());
      node.buffer = engine.pinkNoise;
      node.loop = true;
      node.playbackRate.value = rate;
      sources.push(node);
      return node;
    };
    const out = engine.buses.ambient;
    const crowd = gain(0, out);
    crowd.connect(gain(0.2, engine.reverbs.courtyard));
    const talk = noise(0.93);
    // The first formants of the open vowels, a middle band for speech, and a little breath above.
    const bands = ([[310, 2.4], [820, 2.8], [1720, 3.2]] as const).map(([hz, q]) => {
      const level = gain(0.8, crowd);
      talk.connect(filter('bandpass', hz, q, level));
      return level;
    });
    const air = gain(0, out);
    const airFilter = filter('bandpass', 420, 0.6, air);
    noise(0.7).connect(airFilter);
    const torch = gain(0, out);
    noise(1.35).connect(filter('bandpass', 760, 0.9, torch));
    sources.forEach((source, i) => source.start(0, i * 1.7));
    this.bed = { engine, nodes, sources, bands, crowd, air, airFilter, torch };
    return this.bed;
  }

  private closeBed(): void {
    const { bed } = this;
    if (!bed) return;
    this.bed = null;
    for (const param of [bed.crowd.gain, bed.air.gain, bed.airFilter.frequency, bed.torch.gain, ...bed.bands.map((b) => b.gain)]) this.sent.delete(param);
    for (const source of bed.sources) { try { source.stop(); } catch { /* It never started. */ } }
    for (const node of bed.nodes) { try { node.disconnect(); } catch { /* It is off already. */ } }
  }

  private tone(engine: AudioEngine, make: (ctx: AudioContext, out: GainNode, now: number) => OscillatorNode, space: 'courtyard' | null): void {
    const { ctx } = engine;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);
    const pan = ctx.createStereoPanner?.();
    const nodes: AudioNode[] = [out];
    if (pan) {
      pan.pan.value = Math.random() * 1.6 - 0.8;
      out.connect(pan);
      pan.connect(engine.buses.ambient);
      nodes.push(pan);
    } else out.connect(engine.buses.ambient);
    if (space) out.connect(engine.reverbs[space]);
    const osc = make(ctx, out, now);
    nodes.push(osc);
    if (engine.trackTransient(osc, nodes)) return;
    for (const node of nodes) { try { node.disconnect(); } catch { /* It is off already. */ } }
  }

  private chirp(engine: AudioEngine): void {
    this.tone(engine, (ctx, out, now) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 4150 + Math.random() * 500;
      osc.connect(out);
      const beats = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < beats; i++) {
        const at = now + i * 0.062;
        out.gain.setValueAtTime(0.0001, at);
        out.gain.linearRampToValueAtTime(0.0055, at + 0.012);
        out.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
      }
      osc.start(now);
      osc.stop(now + beats * 0.062 + 0.03);
      return osc;
    }, null);
  }

  /** One soft harp string, or a long note like a horn from inside. No fewer than 21 blasts are heard there every day (Sukkah 5:5). */
  private farNote(engine: AudioEngine): void {
    const horn = Math.random() < 0.3;
    this.tone(engine, (ctx, out, now) => {
      const osc = ctx.createOscillator();
      osc.type = horn ? 'sawtooth' : 'triangle';
      osc.frequency.value = horn ? 233 : [196, 220, 261.6, 293.7, 329.6][Math.floor(Math.random() * 5)]!;
      if (horn) {
        const soft = ctx.createBiquadFilter();
        soft.type = 'lowpass';
        soft.frequency.value = 620;
        osc.connect(soft);
        soft.connect(out);
        out.gain.linearRampToValueAtTime(0.007, now + 0.35);
        out.gain.setValueAtTime(0.007, now + 1.9);
        out.gain.exponentialRampToValueAtTime(0.0001, now + 2.7);
        osc.addEventListener?.('ended', () => { try { soft.disconnect(); } catch { /* It is off already. */ } });
      } else {
        osc.connect(out);
        out.gain.linearRampToValueAtTime(0.012, now + 0.012);
        out.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      }
      osc.start(now);
      osc.stop(now + (horn ? 2.75 : 2.25));
      return osc;
    }, 'courtyard');
  }

  dispose(): void {
    if (this.disposed) return;
    this.stop();
    this.disposed = true;
    this.aborter.abort();
    this.closeBed();
    this.clips.clear();
    this.loading.clear();
    this.listeners.clear();
    this.sent.clear();
    this.frame = null;
  }
}
