/**
 * Procedural WebAudio Foley & Interactive Sound Effects for Playthroughs.
 *
 * Lazy-loaded strictly on demand with the playthrough modules (0 bytes at initial startup).
 * Zero external audio downloads — synthesizes crisp barefoot stone footsteps, water splashes,
 * silver half-shekel clinks, Levitical harp chords, incense shimmer, and silver trumpet blasts.
 */

export type SfxKind =
  | 'interact'
  | 'success'
  | 'try_again'
  | 'water'
  | 'coin'
  | 'trumpet'
  | 'incense'
  | 'greet'
  | 'bow';

export interface PlaythroughSfx {
  readonly enabled: boolean;
  setEnabled(on: boolean): void;
  playFootstep(onStone?: boolean): void;
  play(kind: SfxKind): void;
  dispose(): void;
}

export function createPlaythroughSfx(initialEnabled = true): PlaythroughSfx {
  let enabled = initialEnabled;
  let ctx: AudioContext | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let stepToggle = false;

  const ensureCtx = (): AudioContext | null => {
    if (!enabled || typeof AudioContext === 'undefined') return null;
    if (!ctx) {
      try {
        ctx = new AudioContext();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (!noiseBuffer && ctx) {
      const len = Math.floor(ctx.sampleRate * 0.5);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return ctx;
  };

  const pluck = (ac: AudioContext, freq: number, delay: number, dur: number, gainPeak: number, type: OscillatorType = 'triangle'): void => {
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  };

  const filteredNoise = (ac: AudioContext, delay: number, dur: number, freq: number, q: number, gainPeak: number): void => {
    if (!noiseBuffer) return;
    const t0 = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.setValueAtTime(q, t0);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  };

  const playFootstep = (onStone = true): void => {
    const ac = ensureCtx();
    if (!ac) return;
    stepToggle = !stepToggle;
    const base = onStone ? (stepToggle ? 540 : 620) : (stepToggle ? 310 : 360);
    filteredNoise(ac, 0, 0.055, base, onStone ? 2.4 : 1.4, onStone ? 0.045 : 0.035);
    pluck(ac, onStone ? (stepToggle ? 115 : 128) : 85, 0, 0.045, 0.025, 'sine');
  };

  const play = (kind: SfxKind): void => {
    const ac = ensureCtx();
    if (!ac) return;
    switch (kind) {
      case 'interact':
        pluck(ac, 440, 0, 0.16, 0.055, 'triangle');
        pluck(ac, 554.37, 0.05, 0.2, 0.045, 'triangle');
        break;
      case 'success':
        // Warm Levitical harp ascending triad (D4 - F#4 - A4 - D5)
        pluck(ac, 293.66, 0.0, 0.45, 0.07, 'triangle');
        pluck(ac, 369.99, 0.08, 0.48, 0.07, 'triangle');
        pluck(ac, 440.0, 0.16, 0.52, 0.075, 'triangle');
        pluck(ac, 587.33, 0.24, 0.65, 0.08, 'sine');
        break;
      case 'try_again':
        pluck(ac, 240, 0, 0.12, 0.055, 'sine');
        pluck(ac, 210, 0.1, 0.15, 0.05, 'sine');
        break;
      case 'water':
        filteredNoise(ac, 0, 0.28, 1250, 1.8, 0.08);
        filteredNoise(ac, 0.1, 0.32, 1850, 2.5, 0.06);
        pluck(ac, 780, 0.05, 0.14, 0.03, 'sine');
        pluck(ac, 960, 0.16, 0.14, 0.025, 'sine');
        break;
      case 'coin':
        // Crisp silver half-shekel ring into the Shofar chest
        pluck(ac, 2349.3, 0, 0.22, 0.055, 'sine');
        pluck(ac, 3135.9, 0.04, 0.26, 0.045, 'sine');
        pluck(ac, 2637.0, 0.11, 0.3, 0.035, 'sine');
        break;
      case 'trumpet':
        // Resonant silver Chatzotzrah fanfare (Tekiah - brief Teruah - Tekiah)
        pluck(ac, 523.25, 0.0, 0.38, 0.07, 'sawtooth');
        pluck(ac, 523.25, 0.42, 0.1, 0.06, 'sawtooth');
        pluck(ac, 523.25, 0.55, 0.1, 0.06, 'sawtooth');
        pluck(ac, 659.25, 0.7, 0.5, 0.075, 'triangle');
        break;
      case 'incense':
        filteredNoise(ac, 0, 0.45, 2400, 1.1, 0.035);
        pluck(ac, 523.25, 0.0, 0.7, 0.04, 'sine');
        pluck(ac, 783.99, 0.12, 0.8, 0.04, 'sine');
        break;
      case 'greet':
        pluck(ac, 392.0, 0, 0.22, 0.05, 'triangle');
        pluck(ac, 493.88, 0.07, 0.28, 0.05, 'triangle');
        break;
      case 'bow':
        pluck(ac, 261.63, 0, 0.42, 0.045, 'sine');
        pluck(ac, 329.63, 0.09, 0.46, 0.04, 'sine');
        break;
    }
  };

  return {
    get enabled() { return enabled; },
    setEnabled(on: boolean) { enabled = on; },
    playFootstep,
    play,
    dispose() {
      if (ctx) {
        void ctx.close().catch(() => {});
        ctx = null;
      }
      noiseBuffer = null;
    },
  };
}
