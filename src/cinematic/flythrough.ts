/**
 * Camera rig: the 90-second documentary film and the free explore mode.
 *
 * In cinematic mode the camera pose, lens, light preset, interior exposure and
 * transition dips are all pure functions of film time. Nothing is integrated
 * between frames, so `seek(t)` gives the same picture in any order.
 * Explore mode is interactive and integrates `dt`.
 *
 * Data in src/data/dimensions.ts is in amos; this file converts to metres once.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  AMAH, FLYTHROUGH_CHAPTERS, FLYTHROUGH_SECONDS, HEICHAL, PARTITION, POI_LIST, meters, sampleFlythrough,
} from '../data/dimensions';
import type { FlythroughChapter, Vec3 } from '../data/dimensions';
import type { TempleEngine, TimeOfDay } from '../engine/scene';

export type CameraMode = 'cinematic' | 'explore';
export type LightingChoice = TimeOfDay | 'auto';

export interface CameraPose {
  /** World metres. */
  position: Vec3;
  target: Vec3;
  /** Vertical field of view in degrees, for a 16:9 frame. */
  fov: number;
}

// ---------------------------------------------------------------------------
// Film: pure functions of time
// ---------------------------------------------------------------------------

/** Steadycam: a narrow zero-phase average of the spline. Offsets in seconds. */
const DAMPING: readonly (readonly [offset: number, weight: number])[] = [
  [-0.4, 0.08], [-0.2, 0.24], [0, 0.36], [0.2, 0.24], [0.4, 0.08],
];

/**
 * Lens track. 42° compresses the grand exteriors and the close views of the
 * Kohen Gadol, Menorah and Aron; 52° opens the rooms of the House.
 */
const LENS: readonly (readonly [time: number, fov: number])[] = [
  [0, 42], [8, 42], [12, 45], [20, 47], [25, 50], [28.6, 54], [31, 54], [33.4, 44], [37, 48], [40, 52], [46, 52],
  [48.5, 42], [54.4, 42], [56.2, 46], [57.6, 43], [59.6, 31], [60.4, 30], [61.8, 44], [63.6, 50], [65, 50], [67, 44], [68.4, 44],
  [70.2, 52], [74, 52], [78, 46], [85, 46], [87.5, 42], [90, 42],
];

interface LightCue {
  at: number;
  preset: TimeOfDay;
  /** Depth of the exposure dip that covers the change, 0..1. */
  dip: number;
}

/**
 * The film is one day in the Mikdash: morning, midday, afternoon, dusk. The
 * changes at 21.5 s and 42 s happen inside a gate and on the way into the Ulam.
 */
const LIGHT_CUES: readonly LightCue[] = [
  { at: 0, preset: 'tamid_morning', dip: 0 },
  { at: 21.5, preset: 'midday', dip: 0.35 },
  { at: 42, preset: 'tamid_afternoon', dip: 0.45 },
  { at: 87, preset: 'twilight', dip: 0 },
];

/** Over the precinct there is nothing to hide a change behind, so dusk falls in view. */
const DUSK = { from: 'tamid_afternoon', to: 'twilight', start: 85.7, end: 88.3 } as const;

/** How far dusk has fallen, 0..1. */
const duskAt = (t: number): number => smooth(DUSK.start, DUSK.end, t);

/**
 * Small changes to the shared camera keys, in amos, fading in and out around a
 * film time: clear the column of incense on the way out.
 */
const RETAKES: readonly { at: number; half: number; offset: Vec3 }[] = [
  { at: 72.3, half: 2.6, offset: [0, 0, 3.6] },
];

const clampTime = (t: number): number =>
  Number.isFinite(t) ? THREE.MathUtils.clamp(t, 0, FLYTHROUGH_SECONDS) : 0;

const smooth = (edge0: number, edge1: number, x: number): number => THREE.MathUtils.smoothstep(x, edge0, edge1);

function lensAt(t: number): number {
  for (let i = 1; i < LENS.length; i++) {
    const [t1, f1] = LENS[i]!;
    if (t <= t1) {
      const [t0, f0] = LENS[i - 1]!;
      return THREE.MathUtils.lerp(f0, f1, smooth(t0, t1, t));
    }
  }
  return LENS[LENS.length - 1]![1];
}

export function lightingAt(seconds: number): TimeOfDay {
  const t = clampTime(seconds);
  let preset: TimeOfDay = 'tamid_morning';
  for (const cue of LIGHT_CUES) if (t >= cue.at) preset = cue.preset;
  return preset;
}

/** Exposure multiplier that hides the step between two light presets. */
function dipAt(t: number): number {
  let factor = 1;
  for (const cue of LIGHT_CUES) {
    if (cue.dip > 0) factor *= 1 - cue.dip * (1 - smooth(0, 0.9, Math.abs(t - cue.at)));
  }
  return factor;
}

/**
 * The film camera at `seconds`. `float` adds a gentle handheld micro-motion of
 * up to 0.04 m and a little lens breathing, both driven by film time.
 */
export function filmPose(seconds: number, float = true): CameraPose {
  const t = clampTime(seconds);
  // Narrow the window at both ends, so the first and last frames match their keys.
  const taper = Math.min(1, t, FLYTHROUGH_SECONDS - t);
  const position = [0, 0, 0];
  const target = [0, 0, 0];
  for (const [offset, weight] of DAMPING) {
    const sample = sampleFlythrough(t + offset * taper);
    for (let axis = 0; axis < 3; axis++) {
      position[axis]! += sample.position[axis]! * weight * AMAH;
      target[axis]! += sample.lookAt[axis]! * weight * AMAH;
    }
  }
  for (const retake of RETAKES) {
    const weight = 1 - smooth(0, retake.half, Math.abs(t - retake.at));
    for (let axis = 0; axis < 3; axis++) position[axis]! += retake.offset[axis]! * weight * AMAH;
  }
  let fov = lensAt(t);
  if (float) {
    position[0]! += 0.014 * Math.sin(t * 1.7) + 0.008 * Math.sin(t * 0.63 + 2.1);
    position[1]! += 0.012 * Math.sin(t * 1.21 + 0.7) + 0.006 * Math.sin(t * 2.3);
    position[2]! += 0.014 * Math.sin(t * 0.91 + 4.0) + 0.008 * Math.sin(t * 1.93 + 1.2);
    fov += 0.12 * Math.sin(t * 0.83);
  }
  return { position: position as unknown as Vec3, target: target as unknown as Vec3, fov };
}

export function chapterAt(seconds: number): FlythroughChapter {
  const t = clampTime(seconds);
  let found = FLYTHROUGH_CHAPTERS[0]!;
  for (const chapter of FLYTHROUGH_CHAPTERS) if (t >= chapter.start) found = chapter;
  return found;
}

// ---------------------------------------------------------------------------
// Explore: where to stand for each point of interest
// ---------------------------------------------------------------------------

/** A film time reuses a checked pose; a pair is [camera, target] in amos. */
type PoiView = number | readonly [Vec3, Vec3];

const POI_VIEWS: Record<string, PoiView> = {
  mount: 8,
  outer: [[318, 40, 46], [236, 8, 0]],
  court: [[228, 50, 0], [120, 4, 0]],
  inner: [[92, 48, 56], [10, 6, 0]],
  altar: [[36, 30, 40], [0, 9, 0]],
  ramp: [[26, 22, 52], [0, 8, 28]],
  basin: 33,
  rings: [[20, 20, -12], [-4, 5, -30]],
  ulam: 40,
  heichal: 46,
  menorah: 53,
  table: 62.2,
  incense: 60,
  curtain: [[-101, 13.5, 2], [-113, 13, 0]],
  ark: 67.6,
  water: [[46, 10, -8], [26, 3, 3]],
  west: [[-118, 88, 120], [-205, 22, 0]],
  chambers: [[-28, 66, -156], [-100, 14, -72]],
};

export function poiView(id: string): { position: Vec3; target: Vec3 } | null {
  const view = POI_VIEWS[id];
  if (view === undefined) return null;
  if (typeof view === 'number') {
    const pose = filmPose(view, false);
    return { position: pose.position, target: pose.target };
  }
  return { position: meters(view[0]), target: meters(view[1]) };
}

// ---------------------------------------------------------------------------
// Interior exposure, from the camera position alone
// ---------------------------------------------------------------------------

/** 0 under open sky, 1 deep inside the House. */
export function interiorAmount(position: THREE.Vector3Like): number {
  const x = position.x / AMAH;
  const y = position.y / AMAH;
  const z = Math.abs(position.z / AMAH);
  return (1 - smooth(-68, -50, x)) * smooth(-142, -136, x)
    * (1 - smooth(10, 13, z)) * smooth(7, 9, y) * (1 - smooth(47, 51, y));
}

// ---------------------------------------------------------------------------
// The rig
// ---------------------------------------------------------------------------

export interface FlythroughOptions {
  /** Frame-capture mode: time never advances by itself and flights jump. */
  deterministic?: boolean;
  /** Start with this preset and leave automatic lighting off. */
  lighting?: TimeOfDay | null;
}

interface Flight {
  fromPosition: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toPosition: THREE.Vector3;
  toTarget: THREE.Vector3;
  fromFov: number;
  toFov: number;
  /** Hand the lens back to the automatic setting on arrival. */
  autoFov: boolean;
  progress: number;
  duration: number;
  /** Fade through dark instead of flying, when a straight path would cross walls. */
  cut: boolean;
}

/** Walls between the rooms of the House, in world metres along x. */
const PARTITION_X = [HEICHAL.doorway, PARTITION.bounds].map(({ x }) => ((x[0] + x[1]) / 2) * AMAH);
/** Below this distance, in metres, two views in one room are joined by a flight and not a cut. */
const ROOM_FLIGHT = 8;

const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE']);
const UP = new THREE.Vector3(0, 1, 0);

export class CinematicFlythrough {
  readonly duration = FLYTHROUGH_SECONDS;
  private readonly engine: TempleEngine;
  private readonly controls: OrbitControls;
  private readonly deterministic: boolean;
  private readonly keys = new Set<string>();
  private readonly listeners = new AbortController();
  private currentTime = 0;
  /** Animation time that passes while the film stands still. */
  private idle = 0;
  private isPlaying = false;
  private currentMode: CameraMode = 'cinematic';
  private manualLighting: TimeOfDay | null;
  private flight: Flight | null = null;
  private poiId: string | null = null;
  /** Lens set by `setCamera`, kept until the next flight or mode change. */
  private fixedFov: number | null = null;
  private shadowFocused = false;
  /** The preset whose bloom settings are held in `bloomBase`. */
  private litPreset: TimeOfDay | null = null;
  /** 0 by day, 1 at night, between the two at dusk. */
  private night = 0;
  private readonly bloomBase = { strength: 0, threshold: 0 };

  constructor(engine: TempleEngine, options: FlythroughOptions = {}) {
    this.engine = engine;
    this.deterministic = options.deterministic ?? false;
    this.manualLighting = options.lighting ?? null;

    this.controls = new OrbitControls(engine.camera, engine.renderer.domElement);
    this.controls.enabled = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.6;
    this.controls.minDistance = 0.05;
    this.controls.maxDistance = 1200;
    this.controls.zoomToCursor = true;

    const { signal } = this.listeners;
    window.addEventListener('keydown', (e) => this.onKey(e), { signal });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), { signal });
    window.addEventListener('blur', () => this.keys.clear(), { signal });

    this.applyFilm();
  }

  get time(): number { return this.currentTime; }
  get playing(): boolean { return this.isPlaying; }
  get mode(): CameraMode { return this.currentMode; }
  /** True while the camera is on its way to a view. */
  get flying(): boolean { return this.flight !== null; }
  /** The point of interest last flown to, in explore mode. */
  get activePoi(): string | null { return this.poiId; }
  get lighting(): LightingChoice { return this.manualLighting ?? 'auto'; }
  /** Time to give to `engine.update`, so flames and water follow the film. */
  get elapsed(): number { return this.currentTime + this.idle; }

  getCurrentChapter(): FlythroughChapter { return chapterAt(this.currentTime); }

  /** Jump to a film time. Returns to cinematic mode. */
  seek(seconds: number): void {
    this.enterCinematic();
    this.currentTime = clampTime(seconds);
    this.idle = 0;
    this.applyFilm();
  }

  play(): void {
    if (this.currentMode !== 'cinematic') this.setMode('cinematic');
    if (this.currentTime >= FLYTHROUGH_SECONDS) this.seek(0);
    this.isPlaying = true;
  }

  pause(): void { this.isPlaying = false; }

  toggle(): void {
    if (this.isPlaying) this.pause();
    else this.play();
  }

  setMode(mode: CameraMode): void {
    if (mode === this.currentMode) return;
    if (mode === 'cinematic') {
      this.enterCinematic();
      this.applyFilm();
      return;
    }
    this.currentMode = 'explore';
    this.isPlaying = false;
    this.poiId = null;
    const pose = filmPose(this.currentTime, false);
    this.controls.target.set(...pose.target);
    this.controls.enabled = true;
    this.controls.update();
    this.applyExplore(1);
  }

  setLighting(choice: LightingChoice): void {
    this.manualLighting = choice === 'auto' ? null : choice;
    if (this.currentMode === 'cinematic') {
      this.applyFilm();
    } else {
      this.useLighting(this.manualLighting ?? lightingAt(this.currentTime));
      this.applyExplore(1);
    }
  }

  /** Fly to a point of interest. Returns false for an unknown id. */
  flyToPoi(poiId: string): boolean {
    const view = poiView(poiId);
    if (!view || !POI_LIST.some((p) => p.id === poiId)) return false;
    this.flyTo(view.position, view.target);
    this.poiId = poiId;
    return true;
  }

  /** Fly to a view in world metres. Without `fov` the lens follows the place. Pauses the film and enters explore mode. */
  flyTo(position: Vec3, target: Vec3, fov?: number): void {
    this.setMode('explore');
    this.poiId = null;
    const camera = this.engine.camera;
    const toPosition = new THREE.Vector3(...position);
    const toTarget = new THREE.Vector3(...target);
    const lens = this.fixedFov ?? this.roomFov();
    if (this.deterministic) {
      this.flight = null;
      this.fixedFov = fov ?? null;
      this.place(toPosition, toTarget);
      this.applyExplore(1);
      return;
    }
    const distance = camera.position.distanceTo(toPosition);
    const [from, to] = [interiorAmount(camera.position), interiorAmount(toPosition)];
    const sameRoom = from > 0.98 && to > 0.98 && distance < ROOM_FLIGHT && !PARTITION_X.some((x) => (camera.position.x - x) * (toPosition.x - x) < 0);
    this.controls.enabled = false;
    this.flight = {
      fromPosition: camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      toPosition,
      toTarget,
      fromFov: lens,
      toFov: fov ?? this.roomFov(toPosition),
      autoFov: fov === undefined,
      progress: 0,
      duration: THREE.MathUtils.clamp(distance / 45, 1.4, 3.2),
      cut: !sameRoom && (from > 0.02 || to > 0.02),
    };
  }

  /** Hold an exact camera, in world metres. Pauses the film and enters explore mode. */
  setCamera(position: readonly [number, number, number], target: readonly [number, number, number], fov?: number): void {
    this.setMode('explore');
    this.flight = null;
    this.poiId = null;
    this.fixedFov = fov ?? null;
    this.place(new THREE.Vector3(...position), new THREE.Vector3(...target));
    this.controls.enabled = true;
    this.applyExplore(1);
  }

  /** Re-apply the current view, for example after the window changed shape. */
  refresh(): void {
    if (this.currentMode === 'cinematic') this.applyFilm();
    else this.applyExplore(1);
  }

  /** Advance the interactive loop. Frame capture uses `seek` instead. */
  update(dt: number): void {
    if (this.currentMode === 'cinematic') {
      if (this.isPlaying && !this.deterministic) {
        this.currentTime = clampTime(this.currentTime + dt);
        if (this.currentTime >= FLYTHROUGH_SECONDS) this.isPlaying = false;
        this.applyFilm();
      } else if (!this.deterministic) {
        this.idle += dt;
      }
      return;
    }
    if (!this.deterministic) this.idle += dt;
    if (this.flight) {
      this.applyExplore(this.advanceFlight(this.flight, dt));
      return;
    }
    this.moveByKeys(dt);
    this.controls.update();
    this.applyExplore(1);
  }

  dispose(): void {
    this.listeners.abort();
    this.controls.dispose();
  }

  private enterCinematic(): void {
    this.currentMode = 'cinematic';
    this.controls.enabled = false;
    this.flight = null;
    this.poiId = null;
    this.fixedFov = null;
    this.keys.clear();
  }

  private place(position: THREE.Vector3, target: THREE.Vector3): void {
    this.engine.camera.position.copy(position);
    this.controls.target.copy(target);
    this.engine.camera.lookAt(target);
  }

  private applyFilm(): void {
    const pose = filmPose(this.currentTime);
    const camera = this.engine.camera;
    camera.position.set(...pose.position);
    camera.lookAt(...pose.target);
    this.setFov(pose.fov);
    const dusk = this.manualLighting ? 0 : duskAt(this.currentTime);
    if (dusk > 0 && dusk < 1) this.useDusk(dusk);
    else this.useLighting(this.manualLighting ?? lightingAt(this.currentTime));
    this.applySurroundings(this.manualLighting ? 1 : dipAt(this.currentTime));
  }

  private applyExplore(exposureFactor: number): void {
    this.setFov(this.fixedFov ?? this.roomFov());
    this.applySurroundings(exposureFactor);
  }

  /** The automatic lens: wider inside the House. */
  private roomFov(position = this.engine.camera.position): number {
    return THREE.MathUtils.lerp(46, 56, interiorAmount(position));
  }

  private setFov(fov: number): void {
    const camera = this.engine.camera;
    // On tall screens, widen the lens so the sides of the view are not lost.
    const narrow = THREE.MathUtils.clamp(1.3 / camera.aspect, 1, 1.7);
    const fitted = narrow === 1
      ? fov
      : THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * narrow));
    if (Math.abs(camera.fov - fitted) > 1e-4) {
      camera.fov = fitted;
      camera.updateProjectionMatrix();
    }
  }

  private useLighting(preset: TimeOfDay): void {
    if (preset === this.litPreset && preset === this.engine.timeOfDay) return;
    this.engine.setTimeOfDay(preset);
    this.litPreset = preset;
    this.night = preset === 'twilight' ? 1 : 0;
    this.bloomBase.strength = this.engine.bloom.strength;
    this.bloomBase.threshold = this.engine.bloom.threshold;
  }

  private useDusk(amount: number): void {
    this.engine.blendTimeOfDay(DUSK.from, DUSK.to, amount);
    this.litPreset = null;
    this.night = amount;
    this.bloomBase.strength = this.engine.bloom.strength;
    this.bloomBase.threshold = this.engine.bloom.threshold;
  }

  private applySurroundings(exposureFactor: number): void {
    const interior = interiorAmount(this.engine.camera.position);
    // `setInterior` rewrites the exposure, so the dip is applied after it.
    this.engine.setInterior(interior);
    // The grade. White marble clips in daylight, and the lamps and gold of the
    // House add to the engine's indoor lift, so both are pulled back.
    const { night } = this;
    const { lerp } = THREE.MathUtils;
    const grade = lerp(lerp(0.8, 1, night), lerp(0.56, 0.75, night), interior);
    this.engine.renderer.toneMappingExposure *= grade * exposureFactor;
    const bloom = this.engine.bloom;
    bloom.strength = this.bloomBase.strength * lerp(lerp(0.7, 0.4, interior), 1, night);
    bloom.threshold = this.bloomBase.threshold + (1 - night) * lerp(0.4, 1.0, interior);
    const focus = interior > 0.5;
    if (focus !== this.shadowFocused) {
      this.shadowFocused = focus;
      if (focus) this.engine.focusShadow(new THREE.Vector3(-96 * AMAH, 20 * AMAH, 0), 52 * AMAH);
      else this.engine.focusShadow();
    }
  }

  /** Returns the exposure factor for this step of the flight. */
  private advanceFlight(flight: Flight, dt: number): number {
    const duration = flight.cut ? 0.9 : flight.duration;
    flight.progress = Math.min(1, flight.progress + dt / duration);
    const p = flight.progress;
    let factor = 1;
    if (flight.cut) {
      factor = Math.max(0.02, Math.abs(1 - 2 * p));
      if (p >= 0.5) {
        this.place(flight.toPosition, flight.toTarget);
        this.fixedFov = flight.toFov;
      }
    } else {
      const e = p * p * p * (p * (p * 6 - 15) + 10);
      const position = flight.fromPosition.clone().lerp(flight.toPosition, e);
      // Rise over walls and roofs on long flights.
      position.y += Math.sin(Math.PI * e) * Math.min(24, flight.fromPosition.distanceTo(flight.toPosition) * 0.22);
      this.place(position, flight.fromTarget.clone().lerp(flight.toTarget, e));
      this.fixedFov = THREE.MathUtils.lerp(flight.fromFov, flight.toFov, e);
    }
    if (p >= 1) {
      this.flight = null;
      if (flight.autoFov) this.fixedFov = null;
      this.controls.enabled = true;
    }
    return factor;
  }

  private onKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('input, select, textarea')) return;
    // In the film, S belongs to the HUD, which opens the sources. In explore mode it walks back.
    if (event.code === 'KeyS' && this.currentMode === 'cinematic') return;
    const shift = event.code === 'ShiftLeft' || event.code === 'ShiftRight';
    if (!shift && !MOVE_KEYS.has(event.code)) return;
    this.keys.add(event.code);
    if (!shift && !this.deterministic && this.currentMode === 'cinematic') this.setMode('explore');
  }

  private moveByKeys(dt: number): void {
    const axis = (positive: string, negative: string) =>
      (this.keys.has(positive) ? 1 : 0) - (this.keys.has(negative) ? 1 : 0);
    const ahead = axis('KeyW', 'KeyS');
    const side = axis('KeyD', 'KeyA');
    const rise = axis('KeyE', 'KeyQ');
    if (!ahead && !side && !rise) return;
    this.poiId = null;
    this.fixedFov = null;
    const camera = this.engine.camera;
    const forward = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(forward, UP);
    const move = forward.multiplyScalar(ahead).addScaledVector(right, side).addScaledVector(UP, rise).normalize();
    const distance = camera.position.distanceTo(this.controls.target);
    const base = interiorAmount(camera.position) > 0.5 ? 4 : THREE.MathUtils.clamp(distance * 0.9, 5, 60);
    const fast = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 3 : 1;
    move.multiplyScalar(base * fast * dt);
    camera.position.add(move);
    this.controls.target.add(move);
  }
}
