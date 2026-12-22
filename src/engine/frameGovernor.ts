/**
 * Adaptive resolution: how large to draw, from how long frames take.
 *
 * Two parts, both without DOM or three.js, so that `scripts/test.mjs` can drive them frame by frame:
 *
 *  - `GpuFrameTimer` measures the GPU time of a frame with `EXT_disjoint_timer_query_webgl2`. The result of a query
 *    comes some frames later, so it only polls and never waits. Without the extension (Safari, Firefox, WebGPU, many
 *    phones) it reports nothing.
 *  - `FrameGovernor` decides. A slow frame alone does not say why it was slow. When the GPU time is known, a frame
 *    counts as GPU-bound only if the GPU worked through most of it. A smaller picture helps then. When the script or
 *    the browser held the frame up, a smaller picture only costs sharpness, so the governor keeps the resolution.
 *    Without a GPU time it goes by the frame time alone.
 *
 * Captures (`?deterministic=1`), a fixed `pixelRatio`, software renderers and headsets never reach either part: see
 * `governorEligible` in `scene.ts`.
 */

/** Frame time above which the picture gets smaller, and above which that happens sooner and in larger steps. */
export const GOVERNOR_SLOW_MS = 28;
export const GOVERNOR_SEVERE_MS = 45;
/**
 * Average frame time below which the governor may raise the resolution again. A 60 Hz display delivers frames every
 * 16.7 ms at best, so 16 ms could never be reached there; 18.5 ms still sits well below the 28 ms step-down limit.
 */
export const GOVERNOR_FAST_MS = 18.5;
/** A known GPU-bound frame misses 60 Hz from here on. HiDPI detail then gives way, but only down to one pixel per CSS pixel. */
export const GOVERNOR_GPU_SLOW_MS = 21;
/** Average frame time at the lowest resolution above which the next lower quality tier takes over. */
export const GOVERNOR_TIER_MS = 55;
/** The GPU time that a frame should fit in at 60 Hz, with some room for the browser's own compositor. */
export const GPU_BUDGET_MS = 14;

/** Above this share of the frame time the GPU is what the frame waited for, below the other one it is not. */
const GPU_BOUND_SHARE = 0.7;
const CPU_BOUND_SHARE = 0.5;
/** GPU samples needed before they count. Before that the frame time decides, as without a timer. */
const GPU_MIN_SAMPLES = 6;
/** A frame that the GPU did not hold up may stay this slow for so long before a leaner tier (fewer draws) takes over. */
const CPU_TIER_AFTER_MS = 8000;

export type FrameBound = 'gpu' | 'cpu' | 'unknown';

/** What holds the frames up. In between the two shares both matter, and then a smaller picture still helps. */
export function classifyFrame(frameMs: number, gpuMs: number | null): FrameBound {
  if (gpuMs === null || !(frameMs > 0)) return 'unknown';
  const share = gpuMs / frameMs;
  return share >= GPU_BOUND_SHARE ? 'gpu' : share < CPU_BOUND_SHARE ? 'cpu' : 'unknown';
}

export interface GovernorLimits {
  /** Pixel ratio of the quality preset on this display: the most the governor may use. */
  base: number;
  /** The least it may use. */
  floor: number;
  /** True while a leaner tier exists and the viewer has not chosen the tier. */
  canStepTier: boolean;
}

export type GovernorAction =
  | { kind: 'none' }
  /** Draw at this pixel ratio. Null: the preset's own ratio, without a limit. */
  | { kind: 'ratio'; ratio: number | null }
  | { kind: 'tier' };

const NONE: GovernorAction = { kind: 'none' };
const TIER: GovernorAction = { kind: 'tier' };
const round = (ratio: number): number => Math.round(ratio * 100) / 100;

export class FrameGovernor {
  /** The limit in force, or null while the preset's own ratio is used. */
  ratio: number | null = null;
  private last = 0;
  private ema = 0;
  private samples = 0;
  private gpuEma = 0;
  private gpuSamples = 0;
  private fastSince = 0;
  private cpuSlowSince = 0;
  private changedAt = 0;
  private raisedAt = -Infinity;
  private noRaiseUntil = 0;
  private holdMs = 15_000;

  /** Average time between moving frames, in milliseconds, or null before there is one. */
  get frameMs(): number | null { return this.samples > 0 ? this.ema : null; }

  /** Average GPU time of a frame, or null while the browser does not tell. */
  get gpuMs(): number | null { return this.gpuSamples >= GPU_MIN_SAMPLES ? this.gpuEma : null; }

  get bound(): FrameBound { return this.samples > 0 ? classifyFrame(this.ema, this.gpuMs) : 'unknown'; }

  /** Forget everything, for example after the viewer chose another quality. */
  reset(): void {
    this.ratio = null;
    this.last = 0;
    this.ema = 0;
    this.fastSince = 0;
    this.raisedAt = -Infinity;
    this.noRaiseUntil = 0;
    this.holdMs = 15_000;
    this.restart();
  }

  /** The averages describe the old size. Collect fresh frames before the next decision. */
  private restart(): void {
    this.samples = 0;
    this.gpuSamples = 0;
    this.cpuSlowSince = 0;
    this.last = 0;
  }

  /** GPU time of one frame. It arrives a few frames late, so the caller drops those of a size no longer in use. */
  noteGpu(ms: number): void {
    if (!(ms > 0) || ms > 1500) return;
    // About 15 samples: only every second frame is measured.
    this.gpuEma = this.gpuSamples === 0 ? ms : this.gpuEma + (Math.min(ms, 250) - this.gpuEma) * 0.125;
    this.gpuSamples++;
  }

  /**
   * One frame is about to be drawn. Frames of a static view are paced on purpose and say nothing about speed, so
   * they are skipped. Returns what to change, and has already taken a new ratio over into `ratio`.
   */
  noteFrame(now: number, moving: boolean, { base, floor, canStepTier }: GovernorLimits): GovernorAction {
    const { last } = this;
    this.last = moving ? now : 0;
    // A gap, a first frame or a static frame in between does not measure the speed of drawing.
    if (!moving || last === 0) return NONE;
    const dt = now - last;
    // Ignore true background/tab-switch gaps (> 1.5 s), but clamp severe slow frames (250..1500 ms) so slideshow GPUs still step down.
    if (dt <= 0 || dt > 1500) return NONE;
    const sampleDt = Math.min(dt, 250);
    // About 45 frames: alpha = 2 / (45 + 1).
    this.ema = this.samples === 0 ? sampleDt : this.ema + (sampleDt - this.ema) * 0.0435;
    this.samples++;
    const { ema, gpuMs } = this;
    const severe = ema > GOVERNOR_SEVERE_MS;
    if (this.samples < (severe ? 20 : 45)) return NONE;
    const current = Math.min(this.ratio ?? base, base);
    const bound = classifyFrame(ema, gpuMs);
    const settled = now - this.changedAt >= 2500;

    if (ema > GOVERNOR_SLOW_MS && bound === 'cpu') {
      // The script or the browser is late, not the GPU. Fewer pixels would only blur the picture.
      this.fastSince = 0;
      if (ema <= GOVERNOR_TIER_MS) { this.cpuSlowSince = 0; return NONE; }
      if (this.cpuSlowSince === 0) this.cpuSlowSince = now;
      return canStepTier && settled && now - this.cpuSlowSince >= CPU_TIER_AFTER_MS ? this.stepTier(now) : NONE;
    }
    this.cpuSlowSince = 0;

    const gpuLate = bound === 'gpu' && ema > GOVERNOR_GPU_SLOW_MS;
    if (ema > GOVERNOR_SLOW_MS || gpuLate) {
      this.fastSince = 0;
      if (!settled) return NONE;
      const least = ema > GOVERNOR_SLOW_MS ? floor : Math.max(floor, Math.min(1, base));
      if (current <= least + 1e-6) {
        // The smallest picture is still far too slow: step down one quality tier.
        return severe && canStepTier && ema > GOVERNOR_TIER_MS ? this.stepTier(now) : NONE;
      }
      // A step down soon after a step up means the higher ratio is too heavy: wait longer before trying again.
      if (now - this.raisedAt < 20_000) {
        this.noRaiseUntil = now + this.holdMs;
        this.holdMs = Math.min(this.holdMs * 2, 120_000);
      }
      return this.step(Math.max(least, round(current - this.stepDown(current, severe, bound, gpuMs))), now);
    }

    if (ema < GOVERNOR_FAST_MS && this.ratio !== null) {
      if (this.fastSince === 0) this.fastSince = now;
      if (now - this.fastSince < 4000 || now < this.noRaiseUntil || !settled) return NONE;
      const next = Math.min(round(current + 0.1), base);
      // The GPU time grows with the pixels. Do not try a size that the measured time already rules out. A GPU that has
      // clocked down while idle looks slower than it is, so a long fast stretch gets its try all the same.
      if (gpuMs !== null && now - this.fastSince < 20_000 && gpuMs * (next / current) ** 2 > GPU_BUDGET_MS) return NONE;
      this.raisedAt = now;
      return this.step(next >= base - 1e-6 ? null : next, now);
    }
    this.fastSince = 0;
    return NONE;
  }

  /** How much to take off. With a GPU time, aim at the size that fits the budget, in steps that nobody notices. */
  private stepDown(current: number, severe: boolean, bound: FrameBound, gpuMs: number | null): number {
    if (bound === 'gpu' && gpuMs !== null) {
      return Math.min(severe ? 0.25 : 0.15, Math.max(0.05, current * (1 - Math.sqrt(GPU_BUDGET_MS / gpuMs))));
    }
    return severe ? 0.15 : 0.1;
  }

  private step(ratio: number | null, now: number): GovernorAction {
    this.ratio = ratio;
    this.changedAt = now;
    this.fastSince = 0;
    this.restart();
    return { kind: 'ratio', ratio };
  }

  private stepTier(now: number): GovernorAction {
    this.changedAt = now;
    this.fastSince = 0;
    this.restart();
    return TIER;
  }
}

// ---------------------------------------------------------------------------
// GPU time
// ---------------------------------------------------------------------------

/** The part of WebGL2 and of `EXT_disjoint_timer_query_webgl2` that the timer uses. */
export interface TimerQueryContext {
  readonly QUERY_RESULT: number;
  readonly QUERY_RESULT_AVAILABLE: number;
  readonly CURRENT_QUERY: number;
  getExtension(name: string): unknown;
  createQuery(): object | null;
  deleteQuery(query: object | null): void;
  beginQuery(target: number, query: object): void;
  endQuery(target: number): void;
  getQuery(target: number, pname: number): unknown;
  getQueryParameter(query: object, pname: number): unknown;
  getParameter(pname: number): unknown;
}

interface TimerExtension { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }
interface Pending { query: object; tag: number }

/** Queries in flight at most. A result rarely takes more than four frames. */
const MAX_PENDING = 4;

export class GpuFrameTimer {
  private readonly ext: TimerExtension | null;
  private readonly pending: Pending[] = [];
  private readonly free: object[] = [];
  private active: Pending | null = null;
  private frame = 0;
  /** Goes up when the picture changes size, so that times of the old size are dropped. */
  private tag = 0;

  constructor(private readonly gl: TimerQueryContext) {
    let ext: TimerExtension | null = null;
    try {
      ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExtension | null;
    } catch {
      // Some privacy modes throw instead of answering null.
    }
    this.ext = ext;
  }

  get supported(): boolean { return this.ext !== null; }

  /** The times still on their way belong to another size or quality. */
  invalidate(): void { this.tag++; }

  /** Before the first draw of a frame. Every second frame is measured: a query is cheap, but not free. */
  begin(): void {
    const { ext, gl } = this;
    if (!ext || this.active || ++this.frame % 2 !== 0 || this.pending.length >= MAX_PENDING) return;
    // Only one such query may run at a time. Someone else, such as a profiler, may already have one open.
    if (gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return;
    const query = this.free.pop() ?? gl.createQuery();
    if (!query) return;
    gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
    this.active = { query, tag: this.tag };
  }

  /** After the last draw of the frame. Safe to call without a query open. */
  end(): void {
    if (!this.ext || !this.active) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.pending.push(this.active);
    this.active = null;
  }

  /** Hand over each time that has arrived, in milliseconds. Never waits for the GPU. */
  poll(take: (ms: number) => void): void {
    const { ext, gl, pending } = this;
    if (!ext || pending.length === 0) return;
    let done = 0;
    while (done < pending.length && gl.getQueryParameter(pending[done]!.query, gl.QUERY_RESULT_AVAILABLE)) done++;
    if (done === 0) return;
    // The GPU changed its clock or was taken away in between, so no time since the last look can be trusted.
    const disjoint = Boolean(gl.getParameter(ext.GPU_DISJOINT_EXT));
    for (let i = 0; i < done; i++) {
      const { query, tag } = pending[i]!;
      if (!disjoint && tag === this.tag) take(Number(gl.getQueryParameter(query, gl.QUERY_RESULT)) / 1e6);
      this.free.push(query);
    }
    pending.splice(0, done);
  }

  dispose(): void {
    this.end();
    for (const { query } of this.pending) this.gl.deleteQuery(query);
    for (const query of this.free) this.gl.deleteQuery(query);
    this.pending.length = 0;
    this.free.length = 0;
  }
}

// ---------------------------------------------------------------------------
// Size of the picture
// ---------------------------------------------------------------------------

/**
 * MSAA samples of the scene target for a picture of so many pixels. Beyond 1440p (only 'ultra' on a HiDPI or 4K display
 * draws that much) the pixels are smaller than the eye resolves and FXAA runs after the scene, so two samples do. At
 * 3840 × 2160 that saves 190 MB of the 380 MB that the multisampled colour and depth take, and half of the resolve.
 */
export const MSAA_FULL_PIXELS = 4_200_000;
export function sceneSamples(pixels: number, requested = 4): number {
  return pixels > MSAA_FULL_PIXELS ? Math.min(requested, 2) : requested;
}
