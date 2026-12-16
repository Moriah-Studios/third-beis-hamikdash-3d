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
  setEnabled(on: boolean): void;
  playFootstep(onStone?: boolean): void;
  play(kind: SfxKind): void;
  playStoryCue(cue: StoryAudioCue): void;
  stopStoryAmbience(): void;
  dispose(): void;
}

interface StoryBatch {
  master: GainNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  timerId: number;
}

export function createPlaythroughSfx(initialEnabled = true): PlaythroughSfx {
  let enabled = initialEnabled;
  let ctx: AudioContext | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let stepToggle = false;

  let activeStoryGain: GainNode | null = null;
  const activeStorySources = new Set<AudioScheduledSourceNode>();
  const activeStoryNodes = new Set<AudioNode>();
  const activeStoryTimers = new Set<number>();
  const fadingBatches = new Set<StoryBatch>();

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
      const len = Math.floor(ctx.sampleRate * 1.5);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      // Seamless wrap crossfade so looping ambient noise beds never click at the seam
      const fade = Math.min(256, Math.floor(len / 8));
      for (let i = 0; i < fade; i++) {
        const w = 0.5 - 0.5 * Math.cos((Math.PI * i) / fade);
        const tailIdx = len - fade + i;
        const blended = data[tailIdx]! * (1 - w) + data[i]! * w;
        data[i] = blended;
      }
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

  const clearStoryTimers = (): void => {
    for (const id of activeStoryTimers) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    activeStoryTimers.clear();
  };

  const stopStoryAmbience = (): void => {
    clearStoryTimers();

    const master = activeStoryGain;
    const sources = [...activeStorySources];
    const nodes = [...activeStoryNodes];
    activeStoryGain = null;
    activeStorySources.clear();
    activeStoryNodes.clear();

    if (!master && sources.length === 0 && nodes.length === 0) return;

    const ac = ctx;
    if (master && ac && ac.state !== 'closed') {
      const now = ac.currentTime;
      try {
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      } catch {
        // Ignore scheduling errors on closing contexts
      }
      const batch: StoryBatch = {
        master,
        sources,
        nodes,
        timerId: 0,
      };
      batch.timerId = window.setTimeout(() => {
        fadingBatches.delete(batch);
        teardownNodes(batch.sources, batch.nodes, batch.master);
      }, 170);
      fadingBatches.add(batch);
    } else {
      teardownNodes(sources, nodes, master);
    }
  };

  const playStoryCue = (cue: StoryAudioCue): void => {
    stopStoryAmbience();
    const ac = ensureCtx();
    if (!ac) return;

    const master = ac.createGain();
    const now = ac.currentTime;
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(1.0, now + 0.18);
    master.connect(ac.destination);
    activeStoryGain = master;

    const trackNode = <T extends AudioNode>(node: T): T => {
      activeStoryNodes.add(node);
      return node;
    };
    const trackSource = <T extends AudioScheduledSourceNode>(src: T, extraNodes: AudioNode[] = []): T => {
      activeStorySources.add(src);
      activeStoryNodes.add(src);
      src.onended = () => {
        activeStorySources.delete(src);
        activeStoryNodes.delete(src);
        try { src.disconnect(); } catch { /* ignore */ }
        for (const n of extraNodes) {
          activeStoryNodes.delete(n);
          try { n.disconnect(); } catch { /* ignore */ }
        }
      };
      return src;
    };

    const storyTone = (
      freq: number,
      delay: number,
      dur: number,
      gainPeak: number,
      type: OscillatorType = 'triangle',
      cutoff = 2400,
    ): void => {
      const t0 = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const filter = trackNode(ac.createBiquadFilter());
      const g = trackNode(ac.createGain());
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.05, dur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(filter).connect(g).connect(master);
      trackSource(osc, [filter, g]);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    };

    const storyPad = (
      freqs: readonly number[],
      gainPerVoice: number,
      type: OscillatorType = 'sine',
      cutoff = 850,
      attack = 0.8,
    ): void => {
      const filter = trackNode(ac.createBiquadFilter());
      const g = trackNode(ac.createGain());
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainPerVoice, now + attack);
      filter.connect(g).connect(master);
      for (const f of freqs) {
        const osc = trackSource(ac.createOscillator());
        osc.type = type;
        osc.frequency.setValueAtTime(f, now);
        osc.connect(filter);
        osc.start(now);
      }
    };

    const storyNoiseBed = (
      filterType: BiquadFilterType,
      baseFreq: number,
      q: number,
      gainPeak: number,
      lfoRateHz = 0,
      lfoDepthHz = 0,
    ): void => {
      if (!noiseBuffer) return;
      const src = trackSource(ac.createBufferSource());
      src.buffer = noiseBuffer;
      src.loop = true;
      const filter = trackNode(ac.createBiquadFilter());
      filter.type = filterType;
      filter.frequency.setValueAtTime(baseFreq, now);
      filter.Q.setValueAtTime(q, now);
      const g = trackNode(ac.createGain());
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainPeak, now + 0.45);
      src.connect(filter).connect(g).connect(master);
      src.start(now);

      if (lfoRateHz > 0 && lfoDepthHz > 0) {
        const lfo = trackSource(ac.createOscillator());
        const lfoGain = trackNode(ac.createGain());
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(lfoRateHz, now);
        lfoGain.gain.setValueAtTime(lfoDepthHz, now);
        lfo.connect(lfoGain).connect(filter.frequency);
        lfo.start(now);
      }
    };

    const storyBurstNoise = (delay: number, dur: number, freq: number, q: number, gainPeak: number): void => {
      if (!noiseBuffer) return;
      const t0 = ac.currentTime + delay;
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = trackNode(ac.createBiquadFilter());
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq, t0);
      filter.Q.setValueAtTime(q, t0);
      const g = trackNode(ac.createGain());
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter).connect(g).connect(master);
      trackSource(src, [filter, g]);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    };

    const scheduleRepeat = (ms: number, fn: () => void): void => {
      const id = window.setInterval(() => {
        if (activeStoryGain !== master || !enabled) return;
        fn();
      }, ms);
      activeStoryTimers.add(id);
    };

    switch (cue) {
      case 'shiloh_whisper': {
        // Quiet warm harp ninth + soft airy rustle
        storyNoiseBed('bandpass', 920, 1.15, 0.018, 0.16, 220);
        storyPad([146.83, 220.0], 0.016, 'sine', 620, 0.9);
        const harp = [293.66, 440.0, 659.25, 739.99];
        harp.forEach((f, i) => storyTone(f, i * 0.28, 1.35, 0.036, 'triangle', 1750));
        scheduleRepeat(4400, () => {
          storyTone(440.0, 0, 1.2, 0.024, 'triangle', 1500);
          storyTone(659.25, 0.3, 1.3, 0.022, 'sine', 1600);
        });
        break;
      }
      case 'shofar_fanfare': {
        // Warm golden horn fifth & Tekiah-Teruah swell
        storyNoiseBed('lowpass', 620, 0.7, 0.012);
        storyPad([110.0, 164.81], 0.018, 'sine', 520, 0.6);
        storyTone(220.0, 0.0, 1.1, 0.042, 'sawtooth', 980);
        storyTone(329.63, 0.05, 1.05, 0.032, 'triangle', 1200);
        storyTone(329.63, 1.25, 0.14, 0.036, 'sawtooth', 1250);
        storyTone(329.63, 1.44, 0.14, 0.036, 'sawtooth', 1250);
        storyTone(329.63, 1.63, 0.14, 0.036, 'sawtooth', 1250);
        storyTone(220.0, 1.9, 1.45, 0.044, 'sawtooth', 1100);
        storyTone(440.0, 1.94, 1.5, 0.03, 'triangle', 1450);
        break;
      }
      case 'levitical_choir': {
        // Rich Levitical harp arpeggio + gentle sustained chord
        storyPad([130.81, 196.0, 261.63, 329.63], 0.018, 'triangle', 680, 1.0);
        const notes = [261.63, 392.0, 523.25, 587.33, 659.25, 783.99];
        notes.forEach((f, i) => storyTone(f, i * 0.17, 1.35, 0.042, 'triangle', 2200));
        scheduleRepeat(4200, () => {
          storyTone(392.0, 0.0, 1.1, 0.028, 'triangle', 1800);
          storyTone(523.25, 0.18, 1.15, 0.028, 'triangle', 1900);
          storyTone(659.25, 0.36, 1.25, 0.026, 'sine', 2000);
        });
        break;
      }
      case 'celestial_fire': {
        // Crackling filtered flame bed + awe-inspiring fifth swell
        storyNoiseBed('lowpass', 260, 0.9, 0.032, 0.25, 65);
        storyPad([98.0, 146.83, 293.66], 0.022, 'triangle', 760, 1.1);
        storyTone(293.66, 0.15, 2.2, 0.032, 'sine', 1600);
        storyTone(440.0, 0.45, 2.4, 0.028, 'sine', 1800);
        scheduleRepeat(460, () => {
          const f = 1900 + Math.random() * 1400;
          storyBurstNoise(0, 0.06 + Math.random() * 0.05, f, 2.8, 0.014 + Math.random() * 0.014);
        });
        break;
      }
      case 'ketores_hush': {
        // Delicate high crystalline chime + hush noise
        storyNoiseBed('bandpass', 1850, 0.85, 0.013, 0.12, 320);
        storyPad([261.63, 392.0], 0.011, 'sine', 580, 1.0);
        storyTone(1046.5, 0.05, 2.1, 0.025, 'sine', 3400);
        storyTone(1567.98, 0.52, 2.2, 0.02, 'sine', 3600);
        storyTone(1318.51, 1.15, 2.3, 0.018, 'sine', 3600);
        scheduleRepeat(4600, () => {
          storyTone(1567.98, 0, 1.9, 0.018, 'sine', 3400);
          storyTone(2093.0, 0.45, 1.8, 0.012, 'sine', 3600);
        });
        break;
      }
      case 'bikkurim_flute': {
        // Warm pastoral Chalil melody + gentle drone
        storyNoiseBed('bandpass', 1100, 1.2, 0.011, 0.2, 180);
        storyPad([146.83, 220.0], 0.016, 'triangle', 520, 0.7);
        const melody: readonly [number, number, number][] = [
          [587.33, 0.05, 0.45],
          [659.25, 0.35, 0.38],
          [739.99, 0.65, 0.42],
          [880.0, 0.98, 0.65],
          [739.99, 1.5, 0.4],
          [659.25, 1.82, 0.42],
          [587.33, 2.16, 0.85],
        ];
        for (const [f, d, dur] of melody) {
          storyTone(f, d, dur, 0.034, 'sine', 1650);
          storyTone(f, d, dur * 0.9, 0.012, 'triangle', 1200);
        }
        scheduleRepeat(4800, () => {
          storyTone(587.33, 0, 0.45, 0.024, 'sine', 1500);
          storyTone(739.99, 0.32, 0.55, 0.022, 'sine', 1500);
          storyTone(587.33, 0.74, 0.75, 0.022, 'sine', 1450);
        });
        break;
      }
      case 'ruin_wind': {
        // Desolate sweeping desert wind + subtle minor sigh
        storyNoiseBed('bandpass', 460, 2.5, 0.034, 0.11, 230);
        storyNoiseBed('lowpass', 210, 0.8, 0.02);
        storyPad([146.83, 174.61], 0.012, 'sine', 420, 1.2);
        const sigh = [349.23, 329.63, 293.66, 261.63, 220.0];
        sigh.forEach((f, i) => storyTone(f, 0.2 + i * 0.48, 1.1, 0.022, 'sine', 950));
        scheduleRepeat(5200, () => {
          storyTone(293.66, 0, 1.1, 0.017, 'sine', 800);
          storyTone(261.63, 0.55, 1.2, 0.015, 'sine', 780);
        });
        break;
      }
      case 'geulah_chorus': {
        // Uplifting major harp + silver horn cadence
        storyPad([196.0, 293.66, 392.0, 493.88], 0.018, 'triangle', 920, 0.9);
        const sweep = [196.0, 246.94, 293.66, 392.0, 493.88, 587.33, 783.99];
        sweep.forEach((f, i) => storyTone(f, i * 0.13, 1.35, 0.04, 'triangle', 2400));
        storyTone(392.0, 1.08, 0.45, 0.03, 'sawtooth', 1450);
        storyTone(587.33, 1.42, 0.5, 0.03, 'sawtooth', 1550);
        storyTone(783.99, 1.8, 1.3, 0.032, 'triangle', 1900);
        scheduleRepeat(4400, () => {
          storyTone(392.0, 0, 1.1, 0.026, 'triangle', 2000);
          storyTone(493.88, 0.16, 1.15, 0.026, 'triangle', 2100);
          storyTone(587.33, 0.32, 1.25, 0.024, 'sine', 2200);
        });
        break;
      }
    }
  };

  return {
    get enabled() { return enabled; },
    setEnabled(on: boolean) {
      enabled = on;
      if (!on) stopStoryAmbience();
    },
    playFootstep,
    play,
    playStoryCue,
    stopStoryAmbience,
    dispose() {
      clearStoryTimers();
      teardownNodes(activeStorySources, activeStoryNodes, activeStoryGain);
      activeStorySources.clear();
      activeStoryNodes.clear();
      activeStoryGain = null;
      for (const batch of fadingBatches) {
        window.clearTimeout(batch.timerId);
        teardownNodes(batch.sources, batch.nodes, batch.master);
      }
      fadingBatches.clear();
      if (ctx) {
        void ctx.close().catch(() => {});
        ctx = null;
      }
      noiseBuffer = null;
    },
  };
}
