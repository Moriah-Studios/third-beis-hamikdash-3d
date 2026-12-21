/**
 * Lazy-loaded CC0 1.0 micro-Foley sample bank (`public/audio/*.mp3`).
 *
 * Zero network requests occur on construction or while audio is muted. Once the user enables
 * audio (`AudioEngine.setEnabled(true)`), clips are fetched and decoded in the background.
 * Callers always receive `null` while loading or offline so procedural synthesis remains a
 * seamless fallback.
 */

export type FoleySampleId =
  | 'footstep_stone'
  | 'footstep_marble'
  | 'footstep_sand'
  | 'footstep_grass'
  | 'footstep_water'
  | 'foley_gold'
  | 'foley_bronze'
  | 'foley_stone'
  | 'foley_wood_click'
  | 'fire_crackle'
  | 'fire_loop'
  | 'water_pour'
  | 'water_splash'
  | 'paamonim_bell'
  | 'gate_thud';

export const FOLEY_SAMPLE_PATHS: Readonly<Record<FoleySampleId, string>> = {
  footstep_stone: '/audio/footstep-stone.mp3',
  footstep_marble: '/audio/footstep-marble.mp3',
  footstep_sand: '/audio/footstep-sand.mp3',
  footstep_grass: '/audio/footstep-grass.mp3',
  footstep_water: '/audio/footstep-water.mp3',
  foley_gold: '/audio/foley-gold.mp3',
  foley_bronze: '/audio/foley-bronze.mp3',
  foley_stone: '/audio/foley-stone.mp3',
  foley_wood_click: '/audio/foley-wood-click.mp3',
  fire_crackle: '/audio/fire-crackle.mp3',
  fire_loop: '/audio/fire-loop.mp3',
  water_pour: '/audio/water-pour.mp3',
  water_splash: '/audio/water-splash.mp3',
  paamonim_bell: '/audio/paamonim-bell.mp3',
  gate_thud: '/audio/gate-thud.mp3',
};

const ALL_SAMPLE_IDS = Object.keys(FOLEY_SAMPLE_PATHS) as FoleySampleId[];

export class FoleySampleBank {
  private readonly ctx: AudioContext;
  private readonly buffers = new Map<FoleySampleId, AudioBuffer>();
  private readonly inflight = new Map<FoleySampleId, Promise<void>>();
  private readonly failed = new Set<FoleySampleId>();
  private readonly callbacks = new Map<FoleySampleId, Set<(buf: AudioBuffer) => void>>();
  private readonly ac = new AbortController();
  private preloadStarted = false;
  private disposed = false;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
  }

  /** Return a decoded AudioBuffer if ready, else null (never blocks). */
  get(id: FoleySampleId): AudioBuffer | null {
    if (this.disposed) return null;
    const buf = this.buffers.get(id);
    if (buf) return buf;
    if (this.preloadStarted && !this.inflight.has(id) && !this.failed.has(id)) {
      this.fetchOne(id);
    }
    return null;
  }

  /** Idempotently fetch and decode clips in the background (safe offline). */
  preload(ids: readonly FoleySampleId[] = ALL_SAMPLE_IDS): void {
    if (this.disposed) return;
    this.preloadStarted = true;
    for (const id of ids) {
      if (!this.buffers.has(id) && !this.inflight.has(id) && !this.failed.has(id)) {
        this.fetchOne(id);
      }
    }
  }

  /** Invoke `cb` immediately if decoded, otherwise once upon decode completion. */
  onReady(id: FoleySampleId, cb: (buf: AudioBuffer) => void): () => void {
    if (this.disposed) return () => {};
    const existing = this.buffers.get(id);
    if (existing) {
      cb(existing);
      return () => {};
    }
    let set = this.callbacks.get(id);
    if (!set) {
      set = new Set();
      this.callbacks.set(id, set);
    }
    set.add(cb);
    if (this.preloadStarted && !this.inflight.has(id) && !this.failed.has(id)) {
      this.fetchOne(id);
    }
    return () => {
      const listeners = this.callbacks.get(id);
      if (!listeners) return;
      listeners.delete(cb);
      if (listeners.size === 0) this.callbacks.delete(id);
    };
  }

  private fetchOne(id: FoleySampleId): void {
    if (this.disposed || typeof fetch !== 'function') return;
    const url = FOLEY_SAMPLE_PATHS[id];
    const task = (async () => {
      try {
        const res = await fetch(url, { signal: this.ac.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const arrayBuf = await res.arrayBuffer();
        if (this.disposed || this.ctx.state === 'closed') return;
        const decoded = await this.ctx.decodeAudioData(arrayBuf.slice(0));
        if (this.disposed) return;
        this.buffers.set(id, decoded);
        const listeners = this.callbacks.get(id);
        if (listeners) {
          this.callbacks.delete(id);
          for (const cb of listeners) cb(decoded);
        }
      } catch {
        if (!this.disposed) this.failed.add(id);
      } finally {
        this.inflight.delete(id);
      }
    })();
    this.inflight.set(id, task);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.ac.abort();
    this.callbacks.clear();
    this.inflight.clear();
    this.buffers.clear();
  }
}
