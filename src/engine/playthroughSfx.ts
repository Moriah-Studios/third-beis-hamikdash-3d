/**
 * Unified Web Audio Foley, Live 3D Story Soundscapes & Awe Moment Swells.
 *
 * Runs strictly on top of the shared `AudioEngine` (zero extra AudioContext):
 *  - All Playthrough Foley & footsteps route into `engine.buses.sfx`.
 *  - All Story soundscapes & Awe Moment swells route into `engine.buses.music`.
 *  - Smoothly ducks `ambient` while Stories play and ducks `ambient` + `music` while
 *    Playthrough dialogues are open, always restoring ducking on stop/dispose.
 *  - Zero `window.setInterval` audio drift: uses Web Audio clock lookahead + `requestAnimationFrame`
 *    and tracks every transient oscillator/buffer through `engine.trackTransient(...)`.
 */
import type { AweMomentId } from '../data/grandeur';
import {
  ensureAudioEngine,
  type AudioEngine,
  type FootstepSurface,
} from './audioEngine';

export type { FootstepSurface };

export type SfxKind =
  | 'interact'
  | 'success'
  | 'try_again'
  | 'water'
  | 'coin'
  | 'trumpet'
  | 'incense'
  | 'greet'
  | 'bow'
  | 'dialogue'
  | 'seal'
  | 'mikveh'
  | 'lamb'
  | 'dove'
  | 'ox_bell';

export type StoryAudioCue =
  | 'shiloh_whisper'
  | 'shofar_fanfare'
  | 'levitical_choir'
  | 'celestial_fire'
  | 'ketores_hush'
  | 'bikkurim_flute'
  | 'ruin_wind'
  | 'geulah_chorus';

export interface PlaythroughSfx {
  readonly enabled: boolean;
  isEnabled(): boolean;
  setEnabled(on: boolean): void;
  setDialogueDuck(open: boolean): void;
  playFootstep(onStoneOrSurface?: boolean | FootstepSurface, opts?: { stair?: boolean; speed?: number }): void;
  play(kind: SfxKind): void;
  playStoryCue(cue: StoryAudioCue): void;
  startStoryScene(sceneId: string, cue: StoryAudioCue): void;
  updateStoryScene(sceneId: string, sceneElapsed: number): void;
  update(sceneElapsed?: number): void;
  stopStoryAmbience(): void;
  playAweSwell(id: AweMomentId): void;
  dispose(): void;
}

interface FadingBatch {
  master: GainNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  timerId: number;
}

interface SpringModNodes {
  sparkleFilter: BiquadFilterNode;
  sparkleGain: GainNode;
  rushFilter: BiquadFilterNode;
  rushGain: GainNode;
}

interface FireBedModNodes {
  bedGain: GainNode;
}

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

const CUE_REPEAT_SEC: Partial<Record<StoryAudioCue, number>> = {
  shiloh_whisper: 4.4,
  levitical_choir: 4.2,
  celestial_fire: 0.48,
  ketores_hush: 4.6,
  bikkurim_flute: 4.8,
  ruin_wind: 5.2,
  geulah_chorus: 4.4,
};

// The cast and the Foley share one scene clock. Each pair is a single release and flight in seconds.
// The long throw at 2.44 meets the horn at 4.8. Short throws land on the paving beside the ramp.
export const ESROG_VOLLEY = [
  [0.68, 1.86], [0.94, 2.08], [1.06, 1.93], [1.59, 1.77], [1.83, 2.12],
  [2.09, 1.87], [2.44, 2.36], [2.56, 1.73], [3.19, 2.09], [3.32, 1.83],
  [3.78, 1.56], [4.05, 2.12], [4.25, 1.98], [4.94, 2.16], [5.16, 1.64],
  [5.61, 1.91], [5.75, 1.84], [6.02, 2.21], [6.54, 1.72], [6.93, 2.02],
  [7.19, 1.94], [7.73, 2.08], [8.38, 1.78], [9.36, 1.93],
] as const;
export const ESROG_HORN_THROW = 6;
export const ESROG_CRACK = 4.8;
export const ESROG_DROP = 5.6;

function isAudioEngineLike(value: unknown): value is AudioEngine {
  return typeof value === 'object' && value !== null && 'ctx' in value && 'buses' in value;
}

export function createPlaythroughSfx(engineOrEnabled?: AudioEngine | boolean): PlaythroughSfx {
  let boundEngine: AudioEngine | null = isAudioEngineLike(engineOrEnabled) ? engineOrEnabled : null;
  let unsubscribeEngine: (() => void) | null = null;
  let unsubscribeStateChange: (() => void) | null = null;
  let disposed = false;

  let storyDuckActive = false;
  let dialogueDuckActive = false;

  let activeStoryGain: GainNode | null = null;
  const activeStorySources = new Set<AudioScheduledSourceNode>();
  const activeStoryNodes = new Set<AudioNode>();
  const fadingBatches = new Set<FadingBatch>();

  let activeCue: StoryAudioCue | null = null;
  let activeSceneId: string | null = null;
  let pendingScene: { sceneId: string | null; cue: StoryAudioCue } | null = null;
  let sceneStartAudioTime = 0;
  let lastSceneElapsed = -1;
  let externalElapsedDriven = false;
  let nextRepeatAt = Infinity;
  let rafId: number | null = null;

  const firedBeats = new Set<string>();
  let springMod: SpringModNodes | null = null;
  let fireBedMod: FireBedModNodes | null = null;

  const syncDucks = (tcAmbient = 0.2, tcMusic = 0.15): void => {
    const eng = getEngine();
    if (!eng) return;
    const ambientFactor = storyDuckActive ? 0.25 : dialogueDuckActive ? 0.45 : 1;
    const musicFactor = dialogueDuckActive ? 0.45 : 1;
    eng.setDuck('ambient', ambientFactor, tcAmbient);
    eng.setDuck('music', musicFactor, tcMusic);
  };

  const launchPendingSceneIfReady = (): void => {
    if (disposed || !boundEngine || !boundEngine.enabled || boundEngine.ctx.state !== 'running') return;
    if (!pendingScene || activeStoryGain) return;
    const { sceneId, cue } = pendingScene;
    if (sceneId) startStoryScene(sceneId, cue);
    else playStoryCue(cue);
  };

  const getEngine = (): AudioEngine | null => {
    if (disposed) return null;
    if (!boundEngine) {
      boundEngine = ensureAudioEngine();
    }
    if (boundEngine && !unsubscribeEngine) {
      unsubscribeEngine = boundEngine.onChange((state) => {
        if (disposed) return;
        if (state.enabled) launchPendingSceneIfReady();
      });
    }
    if (boundEngine && !unsubscribeStateChange) {
      const ctx = boundEngine.ctx;
      const onStateChange = (): void => {
        if (ctx.state === 'running') launchPendingSceneIfReady();
      };
      ctx.addEventListener('statechange', onStateChange);
      unsubscribeStateChange = () => ctx.removeEventListener('statechange', onStateChange);
    }
    return boundEngine;
  };

  const getReadyEngine = (): AudioEngine | null => {
    const eng = getEngine();
    if (!eng || !eng.enabled) return null;
    if (eng.ctx.state === 'suspended') {
      void eng.ctx.resume().catch(() => {});
    }
    return eng.ctx.state === 'running' ? eng : null;
  };

  // --- Tracked transient synthesis primitives (always respect 24-voice cap & disconnect on end) ---

  const playTone = (
    eng: AudioEngine,
    dest: AudioNode,
    opts: {
      freq: number;
      endFreq?: number;
      delay?: number;
      dur: number;
      gain: number;
      type?: OscillatorType;
      attack?: number;
      cutoff?: number;
      endCutoff?: number;
      q?: number;
      filterType?: BiquadFilterType;
    },
  ): boolean => {
    const ac = eng.ctx;
    const t0 = ac.currentTime + (opts.delay ?? 0);
    const dur = Math.max(0.025, opts.dur);
    const attack = Math.min(opts.attack ?? Math.min(0.02, dur * 0.25), dur * 0.6);

    const osc = ac.createOscillator();
    osc.type = opts.type ?? 'triangle';
    osc.frequency.setValueAtTime(Math.max(20, opts.freq), t0);
    if (opts.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), t0 + dur);
    }

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, opts.gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    const nodes: AudioNode[] = [osc, g];
    if (opts.cutoff !== undefined) {
      const f = ac.createBiquadFilter();
      f.type = opts.filterType ?? 'lowpass';
      f.frequency.setValueAtTime(Math.max(40, opts.cutoff), t0);
      if (opts.endCutoff !== undefined) {
        f.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endCutoff), t0 + dur);
      }
      if (opts.q !== undefined) f.Q.setValueAtTime(opts.q, t0);
      osc.connect(f);
      f.connect(g);
      nodes.push(f);
    } else {
      osc.connect(g);
    }
    g.connect(dest);

    if (!eng.trackTransient(osc, nodes)) {
      for (const n of nodes) {
        try { n.disconnect(); } catch { /* ignore */ }
      }
      return false;
    }
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
    return true;
  };

  const playNoise = (
    eng: AudioEngine,
    dest: AudioNode,
    opts: {
      color?: 'pink' | 'white';
      delay?: number;
      dur: number;
      freq: number;
      endFreq?: number;
      q?: number;
      filterType?: BiquadFilterType;
      gain: number;
      attack?: number;
    },
  ): boolean => {
    const ac = eng.ctx;
    const t0 = ac.currentTime + (opts.delay ?? 0);
    const dur = Math.max(0.02, opts.dur);
    const attack = Math.min(opts.attack ?? Math.min(0.014, dur * 0.2), dur * 0.65);

    const buf = opts.color === 'white' ? eng.whiteNoise : eng.pinkNoise;
    const src = ac.createBufferSource();
    src.buffer = buf;

    const filter = ac.createBiquadFilter();
    filter.type = opts.filterType ?? 'bandpass';
    filter.frequency.setValueAtTime(Math.max(40, opts.freq), t0);
    if (opts.endFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), t0 + dur);
    }
    filter.Q.setValueAtTime(opts.q ?? 1.4, t0);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, opts.gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    const nodes: AudioNode[] = [src, filter, g];
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);

    if (!eng.trackTransient(src, nodes)) {
      for (const n of nodes) {
        try { n.disconnect(); } catch { /* ignore */ }
      }
      return false;
    }
    const maxOffset = Math.max(0.05, buf.duration - dur - 0.15);
    const offset = 0.12 + Math.random() * Math.max(0, maxOffset - 0.12);
    src.start(t0, Math.min(offset, Math.max(0, buf.duration - 0.05)), dur + 0.03);
    return true;
  };

  // --- Playthrough Footsteps & Foley (routed into `engine.buses.sfx`) ---

  const playFootstep = (
    onStoneOrSurface: boolean | FootstepSurface = true,
    opts?: { stair?: boolean; speed?: number },
  ): void => {
    const eng = getReadyEngine();
    if (!eng) return;
    const surface: FootstepSurface = typeof onStoneOrSurface === 'boolean'
      ? (onStoneOrSurface ? 'ashlar_stone' : 'earth_grass')
      : onStoneOrSurface;
    eng.playFootstep(surface, opts);
  };

  const play = (kind: SfxKind): void => {
    const eng = getReadyEngine();
    if (!eng) return;
    const sfx = eng.buses.sfx;

    switch (kind) {
      case 'interact':
        playTone(eng, sfx, { freq: 440, dur: 0.16, gain: 0.058, type: 'triangle', cutoff: 2600 });
        playTone(eng, sfx, { freq: 554.37, delay: 0.05, dur: 0.2, gain: 0.048, type: 'triangle', cutoff: 2800 });
        break;

      case 'success':
        // Warm Levitical harp ascending triad (D4 - F#4 - A4 - D5)
        playTone(eng, sfx, { freq: 293.66, delay: 0.0, dur: 0.45, gain: 0.072, type: 'triangle', cutoff: 2200 });
        playTone(eng, sfx, { freq: 369.99, delay: 0.08, dur: 0.48, gain: 0.072, type: 'triangle', cutoff: 2400 });
        playTone(eng, sfx, { freq: 440.0, delay: 0.16, dur: 0.52, gain: 0.076, type: 'triangle', cutoff: 2600 });
        playTone(eng, sfx, { freq: 587.33, delay: 0.24, dur: 0.68, gain: 0.082, type: 'sine', cutoff: 3200 });
        break;

      case 'try_again':
        playTone(eng, sfx, { freq: 245, endFreq: 230, delay: 0, dur: 0.13, gain: 0.055, type: 'sine' });
        playTone(eng, sfx, { freq: 205, endFreq: 192, delay: 0.1, dur: 0.17, gain: 0.05, type: 'sine' });
        break;

      case 'water':
        // Crisp Kiyor copper-basin hand/foot wash
        playNoise(eng, sfx, { color: 'white', delay: 0, dur: 0.26, freq: 1350, endFreq: 1950, q: 1.7, gain: 0.078 });
        playNoise(eng, sfx, { color: 'white', delay: 0.09, dur: 0.30, freq: 2100, endFreq: 1450, q: 2.3, gain: 0.058 });
        playTone(eng, sfx, { freq: 680, endFreq: 960, delay: 0.05, dur: 0.12, gain: 0.028, type: 'sine' });
        playTone(eng, sfx, { freq: 880, endFreq: 1220, delay: 0.15, dur: 0.13, gain: 0.024, type: 'sine' });
        break;

      case 'coin':
        // Resonant hollow brass Shofar-chest coin drop (metallic ping + hollow horn cavity ring + bounce)
        playTone(eng, sfx, { freq: 2349.3, delay: 0, dur: 0.28, gain: 0.062, type: 'sine', attack: 0.004 });
        playTone(eng, sfx, { freq: 3729.3, delay: 0.004, dur: 0.20, gain: 0.036, type: 'sine', attack: 0.003 });
        // Hollow curved brass cavity resonance
        playTone(eng, sfx, { freq: 640, endFreq: 618, delay: 0.015, dur: 0.38, gain: 0.048, type: 'triangle', cutoff: 1400, attack: 0.008 });
        playNoise(eng, sfx, { color: 'white', delay: 0.008, dur: 0.14, freq: 1220, endFreq: 980, q: 4.5, gain: 0.038, attack: 0.004 });
        // Secondary bounce & settle inside the Shofar chest
        playTone(eng, sfx, { freq: 2793.8, delay: 0.095, dur: 0.18, gain: 0.038, type: 'sine', attack: 0.004 });
        playTone(eng, sfx, { freq: 2489.0, delay: 0.165, dur: 0.22, gain: 0.026, type: 'sine', attack: 0.004 });
        break;

      case 'trumpet':
        // Resonant silver Chatzotzrah fanfare (Tekiah - brief Teruah - Tekiah)
        playTone(eng, sfx, { freq: 523.25, delay: 0.0, dur: 0.38, gain: 0.068, type: 'sawtooth', cutoff: 1650, endCutoff: 1200 });
        playTone(eng, sfx, { freq: 523.25, delay: 0.42, dur: 0.10, gain: 0.058, type: 'sawtooth', cutoff: 1850 });
        playTone(eng, sfx, { freq: 523.25, delay: 0.55, dur: 0.10, gain: 0.058, type: 'sawtooth', cutoff: 1850 });
        playTone(eng, sfx, { freq: 659.25, delay: 0.70, dur: 0.54, gain: 0.074, type: 'sawtooth', cutoff: 1900, endCutoff: 1150 });
        playTone(eng, sfx, { freq: 1046.5, delay: 0.72, dur: 0.50, gain: 0.028, type: 'triangle', cutoff: 2600 });
        break;

      case 'incense':
        playNoise(eng, sfx, { color: 'pink', delay: 0, dur: 0.52, freq: 1850, endFreq: 3100, q: 1.2, gain: 0.038, attack: 0.08 });
        playTone(eng, sfx, { freq: 523.25, delay: 0.0, dur: 0.75, gain: 0.04, type: 'sine', attack: 0.06 });
        playTone(eng, sfx, { freq: 783.99, delay: 0.12, dur: 0.82, gain: 0.04, type: 'sine', attack: 0.06 });
        playTone(eng, sfx, { freq: 1046.5, delay: 0.24, dur: 0.85, gain: 0.024, type: 'sine', attack: 0.08 });
        break;

      case 'greet':
        playTone(eng, sfx, { freq: 392.0, delay: 0, dur: 0.22, gain: 0.052, type: 'triangle', cutoff: 2200 });
        playTone(eng, sfx, { freq: 493.88, delay: 0.07, dur: 0.28, gain: 0.052, type: 'triangle', cutoff: 2400 });
        break;

      case 'bow':
        playTone(eng, sfx, { freq: 196.0, delay: 0, dur: 0.46, gain: 0.046, type: 'sine', attack: 0.05 });
        playTone(eng, sfx, { freq: 293.66, delay: 0.09, dur: 0.50, gain: 0.042, type: 'sine', attack: 0.06 });
        break;

      case 'dialogue':
        // Warm crisp parchment/card pop when opening NPC dialogue
        playNoise(eng, sfx, { color: 'pink', delay: 0, dur: 0.075, freq: 980, endFreq: 1650, q: 1.4, gain: 0.048, attack: 0.005 });
        playTone(eng, sfx, { freq: 340, endFreq: 520, delay: 0.012, dur: 0.095, gain: 0.048, type: 'triangle', cutoff: 1900, attack: 0.006 });
        break;

      case 'seal':
        // Crisp clay/wax Nesachim seal stamp thud + subtle affirmative chime
        playTone(eng, sfx, { freq: 168, endFreq: 56, delay: 0, dur: 0.09, gain: 0.085, type: 'sine', attack: 0.004 });
        playNoise(eng, sfx, { color: 'pink', delay: 0, dur: 0.055, freq: 760, endFreq: 420, q: 2.0, gain: 0.065, attack: 0.004 });
        playTone(eng, sfx, { freq: 880.0, delay: 0.058, dur: 0.28, gain: 0.036, type: 'sine', attack: 0.006 });
        playTone(eng, sfx, { freq: 1318.5, delay: 0.092, dur: 0.32, gain: 0.028, type: 'sine', attack: 0.008 });
        break;

      case 'mikveh':
        // Deep immersive Mikveh water plunge (low bandpass splash + displacement thump + bubbly tail)
        playTone(eng, sfx, { freq: 118, endFreq: 48, delay: 0, dur: 0.22, gain: 0.078, type: 'sine', attack: 0.012 });
        playNoise(eng, sfx, { color: 'pink', delay: 0, dur: 0.46, freq: 440, endFreq: 175, q: 1.1, filterType: 'lowpass', gain: 0.115, attack: 0.025 });
        playNoise(eng, sfx, { color: 'white', delay: 0.03, dur: 0.36, freq: 720, endFreq: 340, q: 1.5, gain: 0.065, attack: 0.02 });
        // Rising bubbly tail
        playTone(eng, sfx, { freq: 270, endFreq: 610, delay: 0.17, dur: 0.11, gain: 0.028, type: 'sine', attack: 0.008 });
        playTone(eng, sfx, { freq: 350, endFreq: 780, delay: 0.27, dur: 0.10, gain: 0.024, type: 'sine', attack: 0.008 });
        playTone(eng, sfx, { freq: 430, endFreq: 920, delay: 0.37, dur: 0.09, gain: 0.020, type: 'sine', attack: 0.008 });
        break;

      case 'lamb': {
        // Subtle living Ophel Pesach market lamb bleat (nasal vocal formant + fast gentle vibrato)
        const ac = eng.ctx;
        const t0 = ac.currentTime;
        const dur = 0.36;
        const osc = ac.createOscillator();
        const lfo = ac.createOscillator();
        const lfoGain = ac.createGain();
        const formant = ac.createBiquadFilter();
        const g = ac.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(365, t0);
        osc.frequency.exponentialRampToValueAtTime(325, t0 + dur);
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(11.5, t0);
        lfoGain.gain.setValueAtTime(15, t0);
        formant.type = 'bandpass';
        formant.frequency.setValueAtTime(1120, t0);
        formant.frequency.exponentialRampToValueAtTime(880, t0 + dur);
        formant.Q.setValueAtTime(3.4, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.044, t0 + 0.04);
        g.gain.setValueAtTime(0.04, t0 + dur * 0.65);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        osc.connect(formant);
        formant.connect(g);
        g.connect(sfx);
        const nodes: AudioNode[] = [osc, lfo, lfoGain, formant, g];
        if (eng.trackTransient(osc, nodes)) {
          osc.start(t0);
          lfo.start(t0);
          osc.stop(t0 + dur + 0.02);
          lfo.stop(t0 + dur + 0.02);
        } else {
          for (const n of nodes) { try { n.disconnect(); } catch { /* ignore */ } }
        }
        break;
      }

      case 'dove':
        // Soft Kinnim dove coo + whisper of wing flutter
        playTone(eng, sfx, { freq: 480, endFreq: 540, delay: 0, dur: 0.16, gain: 0.036, type: 'sine', attack: 0.035 });
        playTone(eng, sfx, { freq: 530, endFreq: 455, delay: 0.14, dur: 0.22, gain: 0.032, type: 'sine', attack: 0.03 });
        playTone(eng, sfx, { freq: 495, endFreq: 440, delay: 0.38, dur: 0.24, gain: 0.026, type: 'sine', attack: 0.04 });
        playNoise(eng, sfx, { color: 'pink', delay: 0.04, dur: 0.16, freq: 1450, endFreq: 980, q: 1.8, gain: 0.022, attack: 0.02 });
        break;

      case 'ox_bell':
        // Warm bronze Bikkurim gilded-ox neck bell
        playTone(eng, sfx, { freq: 415.3, delay: 0, dur: 0.56, gain: 0.056, type: 'triangle', cutoff: 1800, attack: 0.005 });
        playTone(eng, sfx, { freq: 622.25, delay: 0, dur: 0.44, gain: 0.038, type: 'sine', attack: 0.004 });
        playTone(eng, sfx, { freq: 1088.0, delay: 0, dur: 0.26, gain: 0.024, type: 'sine', attack: 0.003 });
        // Gentle secondary stride sway
        playTone(eng, sfx, { freq: 418.0, delay: 0.24, dur: 0.36, gain: 0.026, type: 'triangle', cutoff: 1500, attack: 0.006 });
        break;
    }
  };

  // --- Story Ambience Teardown & Lookahead Scheduler (zero setInterval) ---

  const teardownNodes = (
    sources: Iterable<AudioScheduledSourceNode>,
    nodes: Iterable<AudioNode>,
    master: GainNode | null,
  ): void => {
    for (const src of sources) {
      try { src.stop(); } catch { /* already stopped */ }
    }
    for (const node of nodes) {
      try { node.disconnect(); } catch { /* already disconnected */ }
    }
    if (master) {
      try { master.disconnect(); } catch { /* already disconnected */ }
    }
  };

  const stopScheduler = (): void => {
    if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(rafId);
    }
    rafId = null;
  };

  const stopStoryAmbience = (): void => {
    stopScheduler();
    pendingScene = null;
    activeCue = null;
    activeSceneId = null;
    lastSceneElapsed = -1;
    externalElapsedDriven = false;
    nextRepeatAt = Infinity;
    firedBeats.clear();
    springMod = null;
    fireBedMod = null;

    if (storyDuckActive) {
      storyDuckActive = false;
      syncDucks(0.25, 0.15);
    }

    const master = activeStoryGain;
    const sources = [...activeStorySources];
    const nodes = [...activeStoryNodes];
    activeStoryGain = null;
    activeStorySources.clear();
    activeStoryNodes.clear();

    if (!master && sources.length === 0 && nodes.length === 0) return;

    const eng = boundEngine;
    if (master && eng && eng.ctx.state !== 'closed') {
      const now = eng.ctx.currentTime;
      try {
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      } catch {
        // Ignore scheduling errors on closing contexts
      }
      for (const src of sources) {
        try { src.stop(now + 0.16); } catch { /* ignore */ }
      }
      const batch: FadingBatch = { master, sources, nodes, timerId: 0 };
      batch.timerId = window.setTimeout(() => {
        fadingBatches.delete(batch);
        teardownNodes(batch.sources, batch.nodes, batch.master);
      }, 185);
      fadingBatches.add(batch);
    } else {
      teardownNodes(sources, nodes, master);
    }
  };

  // --- Story One-Shot Musical Motifs & Scene-Synced Foley Beats ---

  const triggerCueRepeat = (eng: AudioEngine, dest: AudioNode, cue: StoryAudioCue, offsetSec: number): void => {
    switch (cue) {
      case 'shiloh_whisper':
        playTone(eng, dest, { freq: 440.0, delay: offsetSec, dur: 1.2, gain: 0.024, type: 'triangle', cutoff: 1500 });
        playTone(eng, dest, { freq: 659.25, delay: offsetSec + 0.3, dur: 1.3, gain: 0.022, type: 'sine', cutoff: 1600 });
        break;
      case 'levitical_choir':
        playTone(eng, dest, { freq: 392.0, delay: offsetSec, dur: 1.1, gain: 0.028, type: 'triangle', cutoff: 1800 });
        playTone(eng, dest, { freq: 523.25, delay: offsetSec + 0.18, dur: 1.15, gain: 0.028, type: 'triangle', cutoff: 1900 });
        playTone(eng, dest, { freq: 659.25, delay: offsetSec + 0.36, dur: 1.25, gain: 0.026, type: 'sine', cutoff: 2000 });
        break;
      case 'celestial_fire':
        playNoise(eng, dest, {
          color: 'white',
          delay: offsetSec,
          dur: 0.055 + Math.random() * 0.045,
          freq: 1900 + Math.random() * 1400,
          q: 2.8,
          gain: 0.015 + Math.random() * 0.014,
          attack: 0.006,
        });
        break;
      case 'ketores_hush':
        playTone(eng, dest, { freq: 1567.98, delay: offsetSec, dur: 1.9, gain: 0.018, type: 'sine', cutoff: 3400, attack: 0.06 });
        playTone(eng, dest, { freq: 2093.0, delay: offsetSec + 0.45, dur: 1.8, gain: 0.012, type: 'sine', cutoff: 3600, attack: 0.08 });
        break;
      case 'bikkurim_flute':
        playTone(eng, dest, { freq: 587.33, delay: offsetSec, dur: 0.45, gain: 0.024, type: 'sine', cutoff: 1500 });
        playTone(eng, dest, { freq: 739.99, delay: offsetSec + 0.32, dur: 0.55, gain: 0.022, type: 'sine', cutoff: 1500 });
        playTone(eng, dest, { freq: 587.33, delay: offsetSec + 0.74, dur: 0.75, gain: 0.022, type: 'sine', cutoff: 1450 });
        break;
      case 'ruin_wind':
        playTone(eng, dest, { freq: 293.66, delay: offsetSec, dur: 1.1, gain: 0.017, type: 'sine', cutoff: 800, attack: 0.1 });
        playTone(eng, dest, { freq: 261.63, delay: offsetSec + 0.55, dur: 1.2, gain: 0.015, type: 'sine', cutoff: 780, attack: 0.1 });
        break;
      case 'geulah_chorus':
        playTone(eng, dest, { freq: 392.0, delay: offsetSec, dur: 1.1, gain: 0.026, type: 'triangle', cutoff: 2000 });
        playTone(eng, dest, { freq: 493.88, delay: offsetSec + 0.16, dur: 1.15, gain: 0.026, type: 'triangle', cutoff: 2100 });
        playTone(eng, dest, { freq: 587.33, delay: offsetSec + 0.32, dur: 1.25, gain: 0.024, type: 'sine', cutoff: 2200 });
        break;
      case 'shofar_fanfare':
        break;
    }
  };

  /** Shimmering lulav palm-frond triple na'anuim rustle. */
  const fxLulavRustle = (eng: AudioEngine, dest: AudioNode, gain = 0.042): void => {
    for (let i = 0; i < 3; i++) {
      const f0 = 2850 + i * 240 + Math.random() * 260;
      playNoise(eng, dest, {
        color: 'white',
        delay: i * 0.105,
        dur: 0.075,
        freq: f0,
        endFreq: f0 * 1.32,
        q: 2.3,
        gain: gain * (i === 1 ? 1.15 : 0.85),
        attack: 0.01,
      });
    }
  };

  /** Crowd vocal-formant cheer/murmur/roar wave. */
  const fxCrowdWave = (
    eng: AudioEngine,
    dest: AudioNode,
    opts: { dur: number; lowHz: number; highHz: number; gain: number; attack?: number },
  ): void => {
    playNoise(eng, dest, {
      color: 'pink',
      dur: opts.dur,
      freq: opts.lowHz,
      endFreq: opts.highHz,
      q: 2.2,
      gain: opts.gain,
      attack: opts.attack ?? opts.dur * 0.28,
    });
    playNoise(eng, dest, {
      color: 'pink',
      delay: 0.04,
      dur: opts.dur * 0.9,
      freq: opts.lowHz * 1.85,
      endFreq: opts.highHz * 1.7,
      q: 2.8,
      gain: opts.gain * 0.55,
      attack: opts.attack ?? opts.dur * 0.25,
    });
  };

  /** Single pelting esrog: aerodynamic whoosh + organic citron thud/deflection. */
  const fxEsrogPelt = (eng: AudioEngine, dest: AudioNode, idx: number): void => {
    const jitter = 0.88 + ((idx * 37) % 19) * 0.014;
    // 1. Incoming aerodynamic whoosh
    playNoise(eng, dest, {
      color: 'pink',
      delay: 0,
      dur: 0.145,
      freq: 980 * jitter,
      endFreq: 360 * jitter,
      q: 1.9,
      gain: 0.056,
      attack: 0.025,
    });
    // 2. Crisp organic citron thud on contact
    const impactDelay = 0.1;
    playTone(eng, dest, {
      freq: 155 * jitter,
      endFreq: 56,
      delay: impactDelay,
      dur: 0.105,
      gain: 0.072,
      type: 'sine',
      attack: 0.004,
    });
    // 3. Occasional pithy stone/vestment slap on alternating impacts
    if (idx % 2 === 0) {
      playNoise(eng, dest, {
        color: 'white',
        delay: impactDelay,
        dur: 0.072,
        freq: 740 * jitter,
        endFreq: 410,
        q: 1.8,
        gain: 0.046,
        attack: 0.004,
      });
    }
  };

  /** Sharp fractured limestone crack as the SW altar horn chips (`esrog_pelted` t ≈ 4.8s). */
  const fxLimestoneCrack = (eng: AudioEngine, dest: AudioNode): void => {
    // Razor-sharp fracture snap
    playNoise(eng, dest, { color: 'white', delay: 0, dur: 0.15, freq: 2750, endFreq: 1350, q: 2.6, gain: 0.115, attack: 0.002 });
    // Solid limestone mass break thud
    playNoise(eng, dest, { color: 'pink', delay: 0, dur: 0.22, freq: 420, endFreq: 150, q: 1.3, filterType: 'lowpass', gain: 0.11, attack: 0.003 });
    playTone(eng, dest, { freq: 140, endFreq: 44, delay: 0, dur: 0.16, gain: 0.09, type: 'sine', attack: 0.003 });
    // Chipped stone fragments skittering across the whitewashed altar top
    playNoise(eng, dest, { color: 'white', delay: 0.085, dur: 0.055, freq: 3300, q: 3.5, gain: 0.052, attack: 0.002 });
    playNoise(eng, dest, { color: 'white', delay: 0.165, dur: 0.045, freq: 2850, q: 3.8, gain: 0.038, attack: 0.002 });
  };

  /** Ringing golden metallic clatter of the dropped 3-log libation flask (`esrog_pelted` t ≈ 5.6s). */
  const fxGoldenFlaskDrop = (eng: AudioEngine, dest: AudioNode): void => {
    // A scrape as it slips, the ringing impact half a second later, then one smaller bounce.
    playNoise(eng, dest, { color: 'white', dur: 0.13, freq: 1740, q: 1.4, gain: 0.031 });
    playTone(eng, dest, { freq: 1680, delay: 0.52, dur: 0.68, gain: 0.068, type: 'triangle', cutoff: 3400, attack: 0.003 });
    playTone(eng, dest, { freq: 2540, delay: 0.525, dur: 0.52, gain: 0.046, type: 'sine', attack: 0.003 });
    playTone(eng, dest, { freq: 1820, delay: 0.81, dur: 0.28, gain: 0.046, type: 'triangle', cutoff: 3200, attack: 0.003 });
  };

  /** Gravel paw-scurry for the fox emerging from the ruined Kodesh HaKodashim (`akiva_twilight`). */
  const fxFoxScurry = (eng: AudioEngine, dest: AudioNode, steps = 5, gain = 0.042): void => {
    for (let i = 0; i < steps; i++) {
      playNoise(eng, dest, {
        color: 'white',
        delay: i * 0.085 + (i % 2) * 0.015,
        dur: 0.045,
        freq: 1750 + (i % 3) * 320,
        endFreq: 1150,
        q: 2.2,
        gain: gain * (0.75 + (i % 2) * 0.3),
        attack: 0.005,
      });
    }
  };

  const runSceneBeats = (eng: AudioEngine, dest: AudioNode, sceneId: string, elapsed: number, allowTrigger: boolean): void => {
    const fireAt = (beatKey: string, triggerSec: number, fn: () => void): void => {
      if (elapsed < triggerSec || firedBeats.has(beatKey)) return;
      firedBeats.add(beatKey);
      // Skip firing stale beats if user scrubbed far past them in a single jump
      if (!allowTrigger && elapsed - triggerSec > 0.45) return;
      fn();
    };

    // Continuous scene modulation for Ezekiel 47 living spring (`akiva_spring`)
    if (sceneId === 'akiva_spring' && springMod) {
      const now = eng.ctx.currentTime;
      const u = clamp01((elapsed - 1.0) / 7.0); // smooth swell from t=1.0s to t=8.0s
      const eased = u * u * (3 - 2 * u);
      springMod.sparkleGain.gain.setTargetAtTime(0.008 + eased * 0.032, now, 0.18);
      springMod.sparkleFilter.frequency.setTargetAtTime(2450 - eased * 750, now, 0.18);
      springMod.rushGain.gain.setTargetAtTime(0.002 + eased * 0.072, now, 0.22);
      springMod.rushFilter.frequency.setTargetAtTime(440 + eased * 310, now, 0.22);
    }

    if (springMod && (sceneId === 'esrog_feet_pour' || sceneId === 'esrog_hagbah_yadecha')) {
      const at = sceneId === 'esrog_feet_pour' ? 4.5 : 3;
      const flow = clamp01((elapsed - at) * 4) * clamp01((13 - elapsed) * 4);
      springMod.sparkleGain.gain.setTargetAtTime(0.034 * flow, eng.ctx.currentTime, 0.06);
      springMod.rushGain.gain.setTargetAtTime(0.031 * flow, eng.ctx.currentTime, 0.06);
    }

    switch (sceneId) {
      // ================== ESROG NISUCH (HIGHEST PRIORITY) ==================
      case 'esrog_water_gate':
        for (const [idx, t] of ([0.9, 2.5, 4.2, 5.9, 7.6, 9.2] as const).entries()) {
          fireAt(`ewg_lulav_${idx}`, t, () => fxLulavRustle(eng, dest, 0.040));
        }
        for (const [idx, t] of ([1.7, 5.2, 8.5] as const).entries()) {
          fireAt(`ewg_cheer_${idx}`, t, () => fxCrowdWave(eng, dest, { dur: 1.15, lowHz: 520, highHz: 1120, gain: 0.036 }));
        }
        // Two silver trumpets in unison. One sustained note, nine broken notes, then a sustained note.
        for (const [i, at] of [0.95, 2.32, 3.88].entries()) {
          fireAt(`ewg_trumpet_${i}`, at, () => {
            for (const freq of [523.25, 525]) {
              for (let j = 0; j < (i === 1 ? 9 : 1); j++) {
                playTone(eng, dest, { freq, delay: j * 0.14, dur: i === 1 ? 0.11 : 1.12,
                  gain: 0.033, type: 'sawtooth', cutoff: 1980, attack: 0.016 });
              }
            }
          });
        }
        break;

      case 'esrog_kevesh_ascent':
        for (let i = 0; i < 30; i++) {
          fireAt(`eka_step_${i}`, 0.43 + i * 0.38, () => {
            playNoise(eng, dest, { color: 'pink', dur: 0.16, freq: 370, endFreq: 135, q: 1, gain: 0.037 });
            playNoise(eng, dest, { color: 'white', delay: 0.12, dur: 0.12, freq: 870, q: 1, gain: 0.014 });
          });
        }
        fireAt('eka_turn', 8.9, () => playNoise(eng, dest, { color: 'pink', dur: 0.56, freq: 1180, endFreq: 680, q: 1, gain: 0.035 }));
        break;

      case 'esrog_feet_pour':
        fireAt('efp_splash', 4.5, () => {
          // Loud splashing Shiloach water poured deliberately onto the stone floor
          playNoise(eng, dest, { color: 'white', dur: 0.72, freq: 1950, endFreq: 920, q: 1.3, gain: 0.095, attack: 0.015 });
          playNoise(eng, dest, { color: 'pink', dur: 0.55, freq: 480, endFreq: 260, q: 1.2, filterType: 'lowpass', gain: 0.082, attack: 0.01 });
          playTone(eng, dest, { freq: 640, endFreq: 420, delay: 0.12, dur: 0.14, gain: 0.028, type: 'sine' });
          playNoise(eng, dest, { color: 'white', delay: 0.34, dur: 0.38, freq: 2400, endFreq: 1300, q: 2.1, gain: 0.054, attack: 0.02 });
        });
        fireAt('efp_gasp', 4.88, () => {
          // Sudden shocked collective crowd gasp!
          playNoise(eng, dest, { color: 'pink', dur: 0.32, freq: 1250, endFreq: 2150, q: 2.1, gain: 0.072, attack: 0.03 });
          playNoise(eng, dest, { color: 'white', delay: 0.02, dur: 0.24, freq: 2200, endFreq: 3100, q: 2.6, gain: 0.036, attack: 0.025 });
        });
        fireAt('efp_murmur_1', 5.4, () => {
          fxCrowdWave(eng, dest, { dur: 1.5, lowHz: 390, highHz: 680, gain: 0.038 });
        });
        fireAt('efp_murmur_2', 6.8, () => {
          fxCrowdWave(eng, dest, { dur: 1.7, lowHz: 460, highHz: 840, gain: 0.052 });
        });
        fireAt('efp_murmur_3', 8.3, () => {
          fxCrowdWave(eng, dest, { dur: 1.8, lowHz: 520, highHz: 980, gain: 0.066 });
          playTone(eng, dest, { freq: 146.83, dur: 1.4, gain: 0.032, type: 'sawtooth', cutoff: 520, attack: 0.25 });
        });
        fireAt('efp_murmur_4', 10.3, () => {
          fxCrowdWave(eng, dest, { dur: 2.0, lowHz: 580, highHz: 1150, gain: 0.078 });
        });
        break;

      case 'esrog_pelted':
        fireAt('ep_roar_open', 0.12, () => {
          fxCrowdWave(eng, dest, { dur: 1.9, lowHz: 480, highHz: 1180, gain: 0.088, attack: 0.14 });
        });
        for (const [idx, [release, flight]] of ESROG_VOLLEY.entries()) {
          fireAt(`ep_cast_${idx}`, release, () => fxLulavRustle(eng, dest, 0.021));
          if (idx === ESROG_HORN_THROW) continue;
          fireAt(`ep_pelt_${idx}`, release + flight - 0.1, () => fxEsrogPelt(eng, dest, idx));
        }
        for (const [idx, t] of ([1.9, 3.7, 5.9, 8.1] as const).entries()) {
          fireAt(`ep_roar_${idx}`, t, () => {
            fxCrowdWave(eng, dest, { dur: 1.55, lowHz: 460 + idx * 45, highHz: 1120 + idx * 60, gain: 0.078 });
          });
        }
        fireAt('ep_horn_crack', ESROG_CRACK, () => fxLimestoneCrack(eng, dest));
        fireAt('ep_flask_drop', ESROG_DROP, () => fxGoldenFlaskDrop(eng, dest));
        break;

      case 'esrog_salt_horn':
        fireAt('esh_salt_press', 2.5, () => {
          // Gritty Sodom salt block pressed firmly into the chipped limestone horn
          playNoise(eng, dest, { color: 'white', dur: 0.42, freq: 2750, endFreq: 1550, q: 2.1, gain: 0.068, attack: 0.025 });
          playNoise(eng, dest, { color: 'pink', delay: 0.06, dur: 0.36, freq: 680, endFreq: 320, q: 1.6, gain: 0.064, attack: 0.02 });
          playTone(eng, dest, { freq: 115, endFreq: 52, delay: 0.24, dur: 0.14, gain: 0.068, type: 'sine', attack: 0.005 });
        });
        break;

      case 'esrog_hagbah_yadecha':
        fireAt('ehy_call', 0.22, () => fxCrowdWave(eng, dest, { dur: 2.1, lowHz: 450, highHz: 1040, gain: 0.058 }));
        for (const [i, t] of [3.5, 5.3, 8.4, 10.7].entries()) {
          fireAt(`ehy_rustle_${i}`, t, () => fxLulavRustle(eng, dest, 0.038));
          fireAt(`ehy_joy_${i}`, t + 0.26, () => fxCrowdWave(eng, dest, { dur: 1.7, lowHz: 490, highHz: 1160, gain: 0.042 }));
        }
        break;

      // ================== RABBI AKIVA'S PROMISE ==================
      case 'akiva_twilight':
        fireAt('ak_gust_1', 1.0, () => {
          playNoise(eng, dest, { color: 'pink', dur: 2.1, freq: 380, endFreq: 690, q: 2.8, gain: 0.042, attack: 0.55 });
        });
        fireAt('ak_fox_1', 2.2, () => fxFoxScurry(eng, dest, 5, 0.046));
        fireAt('ak_fox_2', 4.5, () => fxFoxScurry(eng, dest, 4, 0.040));
        fireAt('ak_gust_2', 6.4, () => {
          playNoise(eng, dest, { color: 'pink', dur: 2.2, freq: 560, endFreq: 320, q: 2.5, gain: 0.036, attack: 0.6 });
        });
        fireAt('ak_fox_3', 7.8, () => fxFoxScurry(eng, dest, 3, 0.028));
        break;

      case 'akiva_faith':
        fireAt('akf_hope_1', 4.2, () => {
          playTone(eng, dest, { freq: 293.66, dur: 2.4, gain: 0.024, type: 'sine', attack: 0.45 });
          playTone(eng, dest, { freq: 440.0, delay: 0.25, dur: 2.3, gain: 0.022, type: 'sine', attack: 0.45 });
        });
        fireAt('akf_hope_2', 7.6, () => {
          playTone(eng, dest, { freq: 369.99, dur: 2.6, gain: 0.024, type: 'triangle', cutoff: 1400, attack: 0.5 });
          playTone(eng, dest, { freq: 587.33, delay: 0.22, dur: 2.5, gain: 0.022, type: 'sine', attack: 0.5 });
        });
        break;

      case 'akiva_spring':
        fireAt('aks_trickle', 1.2, () => {
          playTone(eng, dest, { freq: 1174.66, endFreq: 1479.98, dur: 0.18, gain: 0.022, type: 'sine' });
          playTone(eng, dest, { freq: 1318.51, endFreq: 1760.0, delay: 0.22, dur: 0.18, gain: 0.020, type: 'sine' });
        });
        fireAt('aks_swell_1', 3.2, () => {
          [392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
            playTone(eng, dest, { freq: f, delay: i * 0.14, dur: 1.8, gain: 0.024, type: 'sine', attack: 0.15 });
          });
        });
        fireAt('aks_swell_2', 5.8, () => {
          [493.88, 587.33, 783.99, 987.77, 1174.66].forEach((f, i) => {
            playTone(eng, dest, { freq: f, delay: i * 0.13, dur: 2.2, gain: 0.024, type: 'triangle', cutoff: 2600, attack: 0.18 });
          });
        });
        break;

      // ================== SHLOMO'S DEDICATION ==================
      case 'shlomo_aron':
        for (const [idx, t] of ([0.8, 2.2, 3.6, 5.0] as const).entries()) {
          fireAt(`sa_step_${idx}`, t, () => {
            // Solemn processional weight bearing the Aron HaBris
            playTone(eng, dest, { freq: 76, endFreq: 52, dur: 0.28, gain: 0.058, type: 'sine', attack: 0.02 });
            playNoise(eng, dest, { color: 'pink', dur: 0.16, freq: 240, endFreq: 140, q: 1.2, filterType: 'lowpass', gain: 0.036, attack: 0.015 });
          });
        }
        fireAt('sa_cloud_1', 3.8, () => {
          // Shimmering Cloud of Glory harmonic swell
          playNoise(eng, dest, { color: 'white', dur: 2.8, freq: 1350, endFreq: 2800, q: 1.5, gain: 0.028, attack: 0.85 });
          [293.66, 440.0, 587.33, 880.0].forEach((f, i) => {
            playTone(eng, dest, { freq: f, delay: i * 0.14, dur: 3.1, gain: 0.024, type: 'sine', attack: 0.7 });
          });
        });
        fireAt('sa_cloud_2', 7.2, () => {
          playNoise(eng, dest, { color: 'white', dur: 3.0, freq: 1800, endFreq: 3400, q: 1.6, gain: 0.032, attack: 0.9 });
          [440.0, 659.25, 880.0, 1174.66].forEach((f, i) => {
            playTone(eng, dest, { freq: f, delay: i * 0.12, dur: 3.2, gain: 0.022, type: 'sine', attack: 0.75 });
          });
        });
        break;

      case 'shlomo_fire':
        fireAt('sf_descend', 2.0, () => {
          // Thunderous descending celestial fire whoosh
          playNoise(eng, dest, { color: 'pink', dur: 1.45, freq: 2400, endFreq: 165, q: 1.1, gain: 0.135, attack: 0.14 });
          playTone(eng, dest, { freq: 112, endFreq: 38, delay: 0.08, dur: 1.35, gain: 0.095, type: 'sine', attack: 0.08 });
          playNoise(eng, dest, { color: 'white', delay: 0.45, dur: 0.95, freq: 1850, endFreq: 640, q: 1.4, gain: 0.068, attack: 0.06 });
        });
        for (const [idx, t] of ([3.3, 3.9, 4.5, 5.1, 5.8, 6.4] as const).entries()) {
          fireAt(`sf_blaze_${idx}`, t, () => {
            playNoise(eng, dest, {
              color: 'white',
              dur: 0.09 + (idx % 2) * 0.04,
              freq: 2100 + (idx % 3) * 520,
              q: 2.4,
              gain: 0.042,
              attack: 0.005,
            });
            if (idx % 2 === 0) {
              playNoise(eng, dest, { color: 'pink', dur: 0.42, freq: 420, endFreq: 260, q: 1.0, filterType: 'lowpass', gain: 0.046, attack: 0.05 });
            }
          });
        }
        fireAt('sf_hush', 7.2, () => {
          // Breathless awe hush as all Israel bows upon the pavement
          if (fireBedMod) {
            fireBedMod.bedGain.gain.setTargetAtTime(0.011, eng.ctx.currentTime, 0.45);
          }
          [293.66, 440.0, 587.33, 1174.66].forEach((f, i) => {
            playTone(eng, dest, { freq: f, delay: i * 0.12, dur: 3.2, gain: 0.020, type: 'sine', attack: 0.75 });
          });
        });
        break;

      // ================== SHIMON HATZADDIK ==================
      case 'shimon_goral':
        fireAt('sg_kalpi', 1.2, () => {
          // Wooden Kalpi urn shake
          for (let i = 0; i < 4; i++) {
            playNoise(eng, dest, {
              color: 'pink',
              delay: i * 0.12,
              dur: 0.065,
              freq: 540 + (i % 2) * 240,
              endFreq: 420,
              q: 3.0,
              gain: 0.058,
              attack: 0.004,
            });
          }
          playTone(eng, dest, { freq: 1960, delay: 0.16, dur: 0.11, gain: 0.022, type: 'sine', attack: 0.004 });
          playTone(eng, dest, { freq: 2349, delay: 0.34, dur: 0.12, gain: 0.024, type: 'sine', attack: 0.004 });
        });
        fireAt('sg_lot_chime', 2.4, () => {
          // Bright golden lot "LaHashem" chime in his right hand!
          [1046.5, 1567.98, 2093.0, 2637.02].forEach((f, i) => {
            playTone(eng, dest, {
              freq: f,
              delay: i * 0.045,
              dur: 1.85 - i * 0.22,
              gain: 0.046 / (1 + i * 0.35),
              type: 'sine',
              attack: 0.006,
            });
          });
        });
        break;

      case 'shimon_wool':
        fireAt('sw_turn_white', 3.0, () => {
          // Shimmering ascending chord as the crimson strip turns pure snow-white
          const ladder = [523.25, 587.33, 659.25, 783.99, 987.77, 1046.5, 1318.51];
          ladder.forEach((f, i) => {
            playTone(eng, dest, {
              freq: f,
              delay: i * 0.13,
              dur: 2.4,
              gain: 0.032 - i * 0.002,
              type: i % 2 === 0 ? 'sine' : 'triangle',
              cutoff: 3200,
              attack: 0.08,
            });
          });
          playNoise(eng, dest, { color: 'white', delay: 0.15, dur: 2.2, freq: 2400, endFreq: 4200, q: 2.0, gain: 0.022, attack: 0.55 });
        });
        break;

      case 'shimon_menorah':
        for (const [idx, t] of ([1.2, 4.4, 7.6] as const).entries()) {
          fireAt(`sm_oil_${idx}`, t, () => {
            // Warm glowing olive-oil shimmer + gentle evening stillness
            playNoise(eng, dest, { color: 'white', dur: 0.45, freq: 2600, endFreq: 3400, q: 2.4, gain: 0.016, attack: 0.12 });
            playTone(eng, dest, { freq: 293.66, delay: 0.08, dur: 2.1, gain: 0.020, type: 'sine', attack: 0.45 });
            playTone(eng, dest, { freq: 440.0, delay: 0.24, dur: 2.2, gain: 0.016, type: 'sine', attack: 0.5 });
          });
        }
        break;

      case 'shimon_fire':
        for (const [idx, t] of ([2.0, 5.0, 8.0] as const).entries()) {
          fireAt(`shf_crackle_${idx}`, t, () => {
            playNoise(eng, dest, { color: 'white', dur: 0.09, freq: 2450, q: 2.6, gain: 0.030, attack: 0.005 });
            playTone(eng, dest, { freq: 293.66, delay: 0.1, dur: 1.8, gain: 0.020, type: 'sine', attack: 0.35 });
          });
        }
        break;

      // ================== BONUS POLISH FOR OTHER STORIES ==================
      case 'agrippas_steps':
        fireAt('ag_ox_1', 2.0, () => {
          playTone(eng, dest, { freq: 415.3, dur: 0.52, gain: 0.034, type: 'triangle', cutoff: 1700, attack: 0.005 });
          playTone(eng, dest, { freq: 622.25, dur: 0.38, gain: 0.022, type: 'sine', attack: 0.004 });
        });
        fireAt('ag_ox_2', 6.2, () => {
          playTone(eng, dest, { freq: 415.3, dur: 0.52, gain: 0.030, type: 'triangle', cutoff: 1700, attack: 0.005 });
          playTone(eng, dest, { freq: 622.25, dur: 0.38, gain: 0.020, type: 'sine', attack: 0.004 });
        });
        break;

      case 'chanah_doorpost':
        fireAt('ch_still', 3.4, () => {
          playTone(eng, dest, { freq: 587.33, dur: 2.2, gain: 0.018, type: 'sine', attack: 0.5 });
          playTone(eng, dest, { freq: 880.0, delay: 0.35, dur: 2.1, gain: 0.014, type: 'sine', attack: 0.5 });
        });
        break;
    }
  };

  const pumpScheduler = (explicitElapsed?: number): void => {
    const eng = getReadyEngine();
    const master = activeStoryGain;
    const cue = activeCue;
    if (!eng || !master || !cue) return;

    const now = eng.ctx.currentTime;

    // 1. Web Audio clock lookahead for repeating musical motifs (zero setInterval drift)
    const repeatSec = CUE_REPEAT_SEC[cue];
    if (repeatSec !== undefined && !activeSceneId?.startsWith('esrog_')) {
      if (now + 0.09 >= nextRepeatAt) {
        // Clamp forward if tab was suspended so we never burst catch-up motifs
        if (now - nextRepeatAt > repeatSec) {
          nextRepeatAt = now;
        }
        const offset = Math.max(0, nextRepeatAt - now);
        triggerCueRepeat(eng, master, cue, offset);
        nextRepeatAt += repeatSec;
      }
    }

    // 2. Scene timeline beats (either driven by external sceneElapsed or fallback clock)
    if (activeSceneId) {
      let elapsed: number | null = null;
      if (explicitElapsed !== undefined && Number.isFinite(explicitElapsed)) {
        elapsed = explicitElapsed;
      } else if (!externalElapsedDriven) {
        elapsed = Math.max(0, now - sceneStartAudioTime);
      }

      if (elapsed !== null) {
        if (lastSceneElapsed >= 0 && elapsed < lastSceneElapsed - 0.35) {
          firedBeats.clear();
        }
        const jumped = lastSceneElapsed >= 0 && elapsed - lastSceneElapsed > 2.2;
        runSceneBeats(eng, master, activeSceneId, elapsed, !jumped);
        lastSceneElapsed = elapsed;
      }
    }
  };

  const startRafLoop = (): void => {
    stopScheduler();
    if (externalElapsedDriven || typeof requestAnimationFrame === 'undefined') return;
    const tick = (): void => {
      rafId = null;
      if (disposed || !activeStoryGain || externalElapsedDriven) return;
      pumpScheduler();
      if (activeStoryGain && !disposed && !externalElapsedDriven) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
  };

  const launchStoryBed = (sceneId: string | null, cue: StoryAudioCue): void => {
    stopStoryAmbience();
    pendingScene = { sceneId, cue };

    const eng = getEngine();
    if (!eng || !eng.enabled) return;
    if (eng.ctx.state !== 'running') {
      if (eng.ctx.state === 'suspended') {
        void eng.ctx.resume().catch(() => {});
      }
      // Defer oscillator/bed allocation and RAF spinning until the context is actually running.
      return;
    }

    const ac = eng.ctx;
    const now = ac.currentTime;
    const master = ac.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(1.0, now + 0.20);
    master.connect(eng.buses.music);

    activeStoryGain = master;
    activeCue = cue;
    activeSceneId = sceneId;
    sceneStartAudioTime = now;
    lastSceneElapsed = -1;
    externalElapsedDriven = false;
    firedBeats.clear();

    storyDuckActive = true;
    syncDucks(0.2, 0.15);

    const repeatSec = CUE_REPEAT_SEC[cue];
    nextRepeatAt = repeatSec !== undefined ? now + repeatSec : Infinity;

    const trackNode = <T extends AudioNode>(node: T): T => {
      activeStoryNodes.add(node);
      return node;
    };
    const trackBedSource = <T extends AudioScheduledSourceNode>(src: T): T => {
      activeStorySources.add(src);
      activeStoryNodes.add(src);
      return src;
    };

    const storyPad = (
      freqs: readonly number[],
      gainPerVoice: number,
      type: OscillatorType = 'sine',
      cutoff = 850,
      attack = 0.85,
    ): void => {
      const filter = trackNode(ac.createBiquadFilter());
      const g = trackNode(ac.createGain());
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainPerVoice, now + attack);
      filter.connect(g).connect(master);
      for (const f of freqs) {
        const osc = trackBedSource(ac.createOscillator());
        osc.type = type;
        osc.frequency.setValueAtTime(f, now);
        osc.connect(filter);
        osc.start(now);
      }
    };

    const storyNoiseBed = (
      color: 'pink' | 'white',
      filterType: BiquadFilterType,
      baseFreq: number,
      q: number,
      gainPeak: number,
      lfoRateHz = 0,
      lfoDepthHz = 0,
    ): { filter: BiquadFilterNode; gain: GainNode } => {
      const buf = color === 'white' ? eng.whiteNoise : eng.pinkNoise;
      const src = trackBedSource(ac.createBufferSource());
      src.buffer = buf;
      src.loop = true;
      src.loopStart = 0.15;
      src.loopEnd = Math.max(1.2, buf.duration - 0.15);
      const filter = trackNode(ac.createBiquadFilter());
      filter.type = filterType;
      filter.frequency.setValueAtTime(baseFreq, now);
      filter.Q.setValueAtTime(q, now);
      const g = trackNode(ac.createGain());
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainPeak, now + 0.45);
      src.connect(filter).connect(g).connect(master);
      src.start(now, 0.15);

      if (lfoRateHz > 0 && lfoDepthHz > 0) {
        const lfo = trackBedSource(ac.createOscillator());
        const lfoGain = trackNode(ac.createGain());
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(lfoRateHz, now);
        lfoGain.gain.setValueAtTime(lfoDepthHz, now);
        lfo.connect(lfoGain).connect(filter.frequency);
        lfo.start(now);
      }
      return { filter, gain: g };
    };

    // Custom dramatic bed for `esrog_pelted` so the outraged crowd roar & pelting barrage dominate!
    if (sceneId === 'esrog_pelted') {
      storyNoiseBed('pink', 'bandpass', 420, 1.8, 0.055, 0.35, 110);
      storyNoiseBed('pink', 'bandpass', 940, 2.1, 0.042, 0.48, 220);
      storyPad([73.42, 110.0, 130.81], 0.018, 'triangle', 460, 0.55);
      startRafLoop();
      return;
    }

    // Avoid an extra shofar under the trumpet sequence and music during the pause in the Avodah.
    if (sceneId === 'esrog_water_gate' || sceneId === 'esrog_salt_horn') {
      storyNoiseBed('pink', 'bandpass', 560, 1.4, 0.015, 0.24, 100);
      startRafLoop();
      return;
    }

    // Standard musical cue beds + opening motifs
    switch (cue) {
      case 'shiloh_whisper': {
        storyNoiseBed('pink', 'bandpass', 920, 1.15, 0.020, 0.16, 220);
        storyPad([146.83, 220.0], 0.016, 'sine', 620, 0.9);
        [293.66, 440.0, 659.25, 739.99].forEach((f, i) => {
          playTone(eng, master, { freq: f, delay: i * 0.28, dur: 1.35, gain: 0.036, type: 'triangle', cutoff: 1750 });
        });
        break;
      }
      case 'shofar_fanfare': {
        storyNoiseBed('pink', 'lowpass', 620, 0.7, 0.014);
        storyPad([110.0, 164.81], 0.018, 'sine', 520, 0.6);
        playTone(eng, master, { freq: 220.0, delay: 0.0, dur: 1.1, gain: 0.042, type: 'sawtooth', cutoff: 980 });
        playTone(eng, master, { freq: 329.63, delay: 0.05, dur: 1.05, gain: 0.032, type: 'triangle', cutoff: 1200 });
        playTone(eng, master, { freq: 329.63, delay: 1.25, dur: 0.14, gain: 0.036, type: 'sawtooth', cutoff: 1250 });
        playTone(eng, master, { freq: 329.63, delay: 1.44, dur: 0.14, gain: 0.036, type: 'sawtooth', cutoff: 1250 });
        playTone(eng, master, { freq: 329.63, delay: 1.63, dur: 0.14, gain: 0.036, type: 'sawtooth', cutoff: 1250 });
        playTone(eng, master, { freq: 220.0, delay: 1.9, dur: 1.45, gain: 0.044, type: 'sawtooth', cutoff: 1100 });
        playTone(eng, master, { freq: 440.0, delay: 1.94, dur: 1.5, gain: 0.030, type: 'triangle', cutoff: 1450 });
        break;
      }
      case 'levitical_choir': {
        storyPad([130.81, 196.0, 261.63, 329.63], 0.018, 'triangle', 680, 1.0);
        [261.63, 392.0, 523.25, 587.33, 659.25, 783.99].forEach((f, i) => {
          playTone(eng, master, { freq: f, delay: i * 0.17, dur: 1.35, gain: 0.042, type: 'triangle', cutoff: 2200 });
        });
        break;
      }
      case 'celestial_fire': {
        const bed = storyNoiseBed('pink', 'lowpass', 260, 0.9, 0.036, 0.25, 65);
        fireBedMod = { bedGain: bed.gain };
        storyPad([98.0, 146.83, 293.66], 0.022, 'triangle', 760, 1.1);
        playTone(eng, master, { freq: 293.66, delay: 0.15, dur: 2.2, gain: 0.032, type: 'sine', cutoff: 1600 });
        playTone(eng, master, { freq: 440.0, delay: 0.45, dur: 2.4, gain: 0.028, type: 'sine', cutoff: 1800 });
        break;
      }
      case 'ketores_hush': {
        storyNoiseBed('pink', 'bandpass', 1850, 0.85, 0.015, 0.12, 320);
        storyPad([261.63, 392.0], 0.011, 'sine', 580, 1.0);
        playTone(eng, master, { freq: 1046.5, delay: 0.05, dur: 2.1, gain: 0.025, type: 'sine', cutoff: 3400 });
        playTone(eng, master, { freq: 1567.98, delay: 0.52, dur: 2.2, gain: 0.020, type: 'sine', cutoff: 3600 });
        playTone(eng, master, { freq: 1318.51, delay: 1.15, dur: 2.3, gain: 0.018, type: 'sine', cutoff: 3600 });
        break;
      }
      case 'bikkurim_flute': {
        storyNoiseBed('pink', 'bandpass', 1100, 1.2, 0.013, 0.2, 180);
        storyPad([146.83, 220.0], 0.016, 'triangle', 520, 0.7);
        const melody: readonly [number, number, number][] = [
          [587.33, 0.05, 0.45],
          [659.25, 0.35, 0.38],
          [739.99, 0.65, 0.42],
          [880.0, 0.98, 0.65],
          [739.99, 1.5, 0.40],
          [659.25, 1.82, 0.42],
          [587.33, 2.16, 0.85],
        ];
        for (const [f, d, dur] of melody) {
          playTone(eng, master, { freq: f, delay: d, dur, gain: 0.034, type: 'sine', cutoff: 1650 });
          playTone(eng, master, { freq: f, delay: d, dur: dur * 0.9, gain: 0.012, type: 'triangle', cutoff: 1200 });
        }
        break;
      }
      case 'ruin_wind': {
        storyNoiseBed('pink', 'bandpass', 460, 2.5, 0.042, 0.11, 230);
        storyNoiseBed('pink', 'lowpass', 210, 0.8, 0.024);
        storyPad([146.83, 174.61], 0.012, 'sine', 420, 1.2);
        [349.23, 329.63, 293.66, 261.63, 220.0].forEach((f, i) => {
          playTone(eng, master, { freq: f, delay: 0.2 + i * 0.48, dur: 1.1, gain: 0.022, type: 'sine', cutoff: 950 });
        });
        break;
      }
      case 'geulah_chorus': {
        storyPad([196.0, 293.66, 392.0, 493.88], 0.018, 'triangle', 920, 0.9);
        [196.0, 246.94, 293.66, 392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
          playTone(eng, master, { freq: f, delay: i * 0.13, dur: 1.35, gain: 0.040, type: 'triangle', cutoff: 2400 });
        });
        playTone(eng, master, { freq: 392.0, delay: 1.08, dur: 0.45, gain: 0.030, type: 'sawtooth', cutoff: 1450 });
        playTone(eng, master, { freq: 587.33, delay: 1.42, dur: 0.50, gain: 0.030, type: 'sawtooth', cutoff: 1550 });
        playTone(eng, master, { freq: 783.99, delay: 1.80, dur: 1.30, gain: 0.032, type: 'triangle', cutoff: 1900 });
        break;
      }
    }

    // Dedicated scene-specific continuous layers
    // The white noise sample lasts two seconds. Loop it under a scene-clock envelope for longer pours.
    if (sceneId === 'esrog_feet_pour' || sceneId === 'esrog_hagbah_yadecha') {
      const sparkle = storyNoiseBed('white', 'bandpass', 2140, 1.9, 0, 0.61, 320);
      const rush = storyNoiseBed('pink', 'bandpass', sceneId === 'esrog_feet_pour' ? 590 : 820, 1.6, 0, 0.45, 98);
      springMod = { sparkleFilter: sparkle.filter, sparkleGain: sparkle.gain, rushFilter: rush.filter, rushGain: rush.gain };
    } else if (sceneId === 'akiva_spring') {
      const sparkle = storyNoiseBed('white', 'bandpass', 2450, 2.2, 0.008, 0.28, 340);
      const rush = storyNoiseBed('pink', 'bandpass', 440, 0.85, 0.002, 0.18, 95);
      springMod = {
        sparkleFilter: sparkle.filter,
        sparkleGain: sparkle.gain,
        rushFilter: rush.filter,
        rushGain: rush.gain,
      };
    }

    startRafLoop();
  };

  const playStoryCue = (cue: StoryAudioCue): void => {
    launchStoryBed(null, cue);
  };

  const startStoryScene = (sceneId: string, cue: StoryAudioCue): void => {
    launchStoryBed(sceneId, cue);
  };

  const updateStoryScene = (sceneId: string, sceneElapsed: number): void => {
    if (disposed || !activeStoryGain) return;
    if (activeSceneId !== sceneId) {
      activeSceneId = sceneId;
      firedBeats.clear();
      lastSceneElapsed = -1;
    }
    externalElapsedDriven = true;
    stopScheduler();
    pumpScheduler(sceneElapsed);
  };

  const update = (sceneElapsed?: number): void => {
    if (disposed || !activeStoryGain) return;
    if (sceneElapsed !== undefined) {
      externalElapsedDriven = true;
      stopScheduler();
    }
    pumpScheduler(sceneElapsed);
  };

  // --- Curated Awe Moment Launch Swells (3-4 s tasteful entrance into `engine.buses.music`) ---

  const playAweSwell = (id: AweMomentId): void => {
    const eng = getReadyEngine();
    if (!eng) return;
    const music = eng.buses.music;

    switch (id) {
      case 'pilgrims_ascent':
        // Ascending Jerusalem pilgrim fifths + airy ascent breeze (3.6 s)
        playNoise(eng, music, { color: 'pink', dur: 3.4, freq: 420, endFreq: 1150, q: 1.4, gain: 0.022, attack: 0.9 });
        [146.83, 220.0, 293.66, 440.0, 587.33].forEach((f, i) => {
          playTone(eng, music, {
            freq: f,
            delay: i * 0.24,
            dur: 3.2 - i * 0.2,
            gain: i < 2 ? 0.026 : 0.022,
            type: i < 3 ? 'triangle' : 'sine',
            cutoff: 1850,
            attack: 0.55,
          });
        });
        break;

      case 'third_on_existing_platform':
        // Prophetic architectural radiance grounded on today's stones (3.8 s)
        playTone(eng, music, { freq: 73.42, dur: 3.8, gain: 0.036, type: 'sine', attack: 0.7 });
        playTone(eng, music, { freq: 146.83, delay: 0.12, dur: 3.6, gain: 0.030, type: 'triangle', cutoff: 900, attack: 0.65 });
        [293.66, 369.99, 440.0, 659.25].forEach((f, i) => {
          playTone(eng, music, {
            freq: f,
            delay: 0.28 + i * 0.22,
            dur: 3.2 - i * 0.22,
            gain: 0.024,
            type: 'sine',
            attack: 0.6,
          });
        });
        break;

      case 'kotel_to_sanctuary':
        // Emotional lift from Kotel prayer-plaza up to the gleaming Sanctuary (3.8 s)
        playNoise(eng, music, { color: 'pink', dur: 3.5, freq: 340, endFreq: 1280, q: 1.6, gain: 0.020, attack: 1.0 });
        [146.83, 220.0, 369.99, 440.0, 587.33].forEach((f, i) => {
          playTone(eng, music, {
            freq: f,
            delay: i * 0.28,
            dur: 3.4 - i * 0.25,
            gain: 0.026,
            type: i < 2 ? 'triangle' : 'sine',
            cutoff: 1950,
            attack: 0.65,
          });
        });
        break;

      case 'southern_wall_scale':
        // Monumental 45 m Herodian stone gravitas (3.4 s)
        playTone(eng, music, { freq: 98.0, dur: 3.4, gain: 0.038, type: 'triangle', cutoff: 520, attack: 0.6 });
        playTone(eng, music, { freq: 146.83, delay: 0.18, dur: 3.2, gain: 0.032, type: 'triangle', cutoff: 760, attack: 0.6 });
        playTone(eng, music, { freq: 293.66, delay: 0.45, dur: 2.9, gain: 0.024, type: 'sine', attack: 0.65 });
        playNoise(eng, music, { color: 'pink', delay: 0.1, dur: 3.0, freq: 620, endFreq: 340, q: 1.2, gain: 0.018, attack: 0.7 });
        break;

      case 'ulam_doorway_awe':
        // Towering 100-amah marble-and-gold majesty (3.6 s)
        [130.81, 196.0, 261.63, 392.0, 659.25].forEach((f, i) => {
          playTone(eng, music, {
            freq: f,
            delay: i * 0.18,
            dur: 3.4 - i * 0.18,
            gain: i < 2 ? 0.030 : 0.022,
            type: i < 3 ? 'triangle' : 'sine',
            cutoff: 2100,
            attack: 0.65,
          });
        });
        break;

      case 'sunrise_shushan':
        // Golden dawn axis slicing through the eastern gates (3.6 s)
        playNoise(eng, music, { color: 'white', dur: 3.2, freq: 1400, endFreq: 3200, q: 1.8, gain: 0.015, attack: 0.9 });
        [329.63, 415.30, 493.88, 554.37, 659.25].forEach((f, i) => {
          playTone(eng, music, {
            freq: f,
            delay: i * 0.22,
            dur: 3.1 - i * 0.18,
            gain: 0.022,
            type: 'sine',
            attack: 0.55,
          });
        });
        break;

      case 'yom_kippur_prostration':
        // Deep reverent Yom Kippur hush & pure high harmonic stillness (3.6 s)
        playTone(eng, music, { freq: 110.0, dur: 3.6, gain: 0.032, type: 'sine', attack: 0.8 });
        playTone(eng, music, { freq: 164.81, delay: 0.2, dur: 3.4, gain: 0.024, type: 'sine', attack: 0.85 });
        playTone(eng, music, { freq: 659.25, delay: 0.55, dur: 3.0, gain: 0.016, type: 'sine', attack: 0.9 });
        playTone(eng, music, { freq: 1318.51, delay: 0.9, dur: 2.6, gain: 0.011, type: 'sine', attack: 0.95 });
        break;

      case 'simchas_torchlight':
        // Warm nocturnal torchlight harp flourish + ember glow (3.5 s)
        playNoise(eng, music, { color: 'pink', dur: 3.1, freq: 520, endFreq: 860, q: 1.5, gain: 0.020, attack: 0.5 });
        [293.66, 369.99, 440.0, 587.33, 739.99].forEach((f, i) => {
          playTone(eng, music, {
            freq: f,
            delay: i * 0.16,
            dur: 2.6 - i * 0.12,
            gain: 0.028,
            type: 'triangle',
            cutoff: 2300,
            attack: 0.12,
          });
        });
        break;
    }
  };

  return {
    get enabled(): boolean {
      return Boolean(getEngine()?.enabled);
    },
    isEnabled(): boolean {
      return Boolean(getEngine()?.enabled);
    },
    setEnabled(on: boolean): void {
      const eng = getEngine();
      if (!on) {
        const resumeScene = pendingScene;
        stopStoryAmbience();
        pendingScene = resumeScene;
      }
      if (eng) void eng.setEnabled(on);
    },
    setDialogueDuck(open: boolean): void {
      if (disposed || dialogueDuckActive === open) return;
      dialogueDuckActive = open;
      syncDucks(0.15, 0.15);
    },
    playFootstep,
    play,
    playStoryCue,
    startStoryScene,
    updateStoryScene,
    update,
    stopStoryAmbience,
    playAweSwell,
    dispose(): void {
      if (disposed) return;
      stopScheduler();
      pendingScene = null;
      activeCue = null;
      activeSceneId = null;
      firedBeats.clear();
      springMod = null;
      fireBedMod = null;

      teardownNodes(activeStorySources, activeStoryNodes, activeStoryGain);
      activeStorySources.clear();
      activeStoryNodes.clear();
      activeStoryGain = null;

      for (const batch of fadingBatches) {
        window.clearTimeout(batch.timerId);
        teardownNodes(batch.sources, batch.nodes, batch.master);
      }
      fadingBatches.clear();

      if (boundEngine) {
        storyDuckActive = false;
        dialogueDuckActive = false;
        boundEngine.setDuck('ambient', 1, 0.25);
        boundEngine.setDuck('music', 1, 0.15);
      }
      if (unsubscribeStateChange) {
        unsubscribeStateChange();
        unsubscribeStateChange = null;
      }
      if (unsubscribeEngine) {
        unsubscribeEngine();
        unsubscribeEngine = null;
      }
      // Never dispose or close the shared AudioEngine!
      boundEngine = null;
      disposed = true;
    },
  };
}
