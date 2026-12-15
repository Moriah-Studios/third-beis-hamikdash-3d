/**
 * Camera rig: the 90-second documentary film and the free explore mode.
 *
 * In cinematic mode the camera pose, lens, light preset, interior exposure and
 * transition dips are all pure functions of film time. Nothing is integrated
 * between frames, so `seek(t)` gives the same picture in any order.
 * Explore mode is interactive and integrates `dt`. It either flies freely round
 * a target or walks: feet on the ground, eyes 1.65 m above it.
 *
 * Data in src/data/dimensions.ts is in amos; this file converts to metres once.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  AMAH, ARON, BEIS_HAMITBACHAYIM, DUCHAN, FLYTHROUGH_CHAPTERS, FLYTHROUGH_SECONDS, GATES, HEICHAL, KEVESH, KIYOR, LEVELS,
  MENORAH, MIZBEACH_HAOLAH, MIZBEACH_HAZAHAV, NORTH_GATE_SERVICE, PARTITION, POI_LIST, SHULCHAN, ULAM, ULAM_TABLES,
  WALL_COLLIDERS, meters, rampY, sampleFlythrough,
} from '../data/dimensions';
import type { Bounds, FlythroughChapter, Item, Span, Vec3 } from '../data/dimensions';
import { ERA_LAYOUT } from '../data/eras';
import type { TempleEraId } from '../data/eras';
import type { ShittahOptions } from '../data/shittos';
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

interface Interior {
  /** Edges in amos, each as [fully outside, fully inside]. */
  west: Span; east: Span; side: Span; floor: Span; roof: Span;
}

const { tent } = ERA_LAYOUT.mishkan;
const { house } = ERA_LAYOUT.bayis_rishon;
const upper = ERA_LAYOUT.bayis_sheni.levels.ulam;
const INTERIORS: Readonly<Record<TempleEraId, Interior>> = {
  mishkan: { west: [tent.x0 - 1, tent.x0], east: [tent.x1 + 5, tent.x1 - 5], side: [tent.halfWidth + 1, tent.halfWidth], floor: [-1, 0], roof: [tent.height + 1, tent.height] },
  bayis_rishon: { west: [-142, -136], east: [house.x1 + 8, house.x1 - 6], side: [13, 10], floor: [-1, 0], roof: [house.height + 2, house.height - 1] },
  bayis_sheni: { west: [-142, -136], east: [-50, -68], side: [13, 10], floor: [upper - 2, upper], roof: [upper + 42, upper + 38] },
  bayis_shlishi: { west: [-142, -136], east: [-50, -68], side: [13, 10], floor: [7, 9], roof: [51, 47] },
};

/** 0 under open sky, 1 deep inside the House of that era. */
export function interiorAmount(position: THREE.Vector3Like, era: TempleEraId = 'bayis_shlishi'): number {
  const x = position.x / AMAH;
  const y = position.y / AMAH;
  const z = Math.abs(position.z / AMAH);
  const { west, east, side, floor, roof } = INTERIORS[era];
  const within = ([outside, inside]: Span, at: number): number =>
    (outside < inside ? smooth(outside, inside, at) : 1 - smooth(inside, outside, at));
  return within(west, x) * within(east, x) * within(side, z) * within(floor, y) * within(roof, y);
}

// ---------------------------------------------------------------------------
// Ground for walking, in amos
// ---------------------------------------------------------------------------

/** Anything that stops a walker. `top` may slope. Vessels and fires are no floor: nobody stands on them. */
interface Solid { x: Span; z: Span; base: number; top(x: number, z: number): number; noFloor?: boolean }

/** Eyes of a man of medium height above his feet: 1.65 m. */
const EYE = 1.65 / AMAH;
/** Headroom that a walker needs. */
const BODY = 3.8;
/** Half the width that a walker needs. */
const GIRTH = 0.55;
/** The highest rise that counts as a step. The Yesod, at five tefachim, is higher. */
const STEP = 0.7;
/** The deepest drop that he takes. Deeper edges hold him back like a rail. */
const DROP = 1.1;
/** Nobody walks on a roof: the top of the altar is the highest floor. */
const HIGHEST = MIZBEACH_HAOLAH.topY + 0.1;
/** Half the width of the approach terrace, up to its parapet. */
const TERRACE = 274;

const flat = ({ x, y, z }: Bounds): Solid => ({ x, z, base: y[0], top: () => y[1] });
const around = ({ position: [x, y, z], size: [w, h, d] }: Item): Solid =>
  ({ x: [x - w / 2, x + w / 2], z: [z - d / 2, z + d / 2], base: y, top: () => y + h, noFloor: true });

/** A flight of steps as one even slope, so that the eye rises smoothly. The steps run from the foot to the head. */
function flight(steps: readonly Bounds[]): Solid {
  const [first, last] = [steps[0]!, steps[steps.length - 1]!];
  const axis = first.x[0] === last.x[0] ? 'z' : 'x';
  const up = last[axis][0] > first[axis][0];
  const foot = first[axis][up ? 0 : 1];
  const head = last[axis][up ? 1 : 0];
  const [low, high] = [first.y[0], last.y[1]];
  const span: Span = up ? [foot, head] : [head, foot];
  return {
    x: axis === 'x' ? span : first.x,
    z: axis === 'z' ? span : first.z,
    base: low,
    top: (x, z) => low + ((high - low) * ((axis === 'x' ? x : z) - foot)) / (head - foot),
  };
}

/** The Kevesh. It can also rise from the east, for the reading in src/data/shittos.ts. */
function kevesh(from: ShittahOptions['keveshDirection']): Solid {
  const along: Span = [KEVESH.head[2], KEVESH.foot[2]];
  return from === 'south'
    ? { x: [-KEVESH.width / 2, KEVESH.width / 2], z: along, base: LEVELS.inner, top: (_x, z) => rampY(z) }
    : { x: along, z: [-5.8, 5.8], base: LEVELS.inner, top: (x) => rampY(x) };
}

const FLIGHTS: readonly (readonly Bounds[])[] = [...GATES.map((g) => g.steps), ULAM.stairs];
const STEPS = new Set<Bounds>(FLIGHTS.flat());
const FIXED: readonly Solid[] = [
  // The platform itself, above the approach terrace.
  flat({ x: [-250, 250], y: [LEVELS.approach, LEVELS.outer], z: [-250, 250] }),
  ...WALL_COLLIDERS.filter((b) => !STEPS.has(b)).map(flat),
  ...FLIGHTS.map(flight),
  ...[...MIZBEACH_HAOLAH.yesod, MIZBEACH_HAOLAH.sovev, MIZBEACH_HAOLAH.top, ...DUCHAN.wings, ...DUCHAN.steps, ...MENORAH.evenHamaalos].map(flat),
  // The fires and the mound of ash, so that nobody walks into them.
  ...MIZBEACH_HAOLAH.maarachos.map(({ position: [x, y, z], radius: r }): Solid =>
    ({ x: [x - r, x + r], z: [z - r, z + r], base: y, top: () => y + 3, noFloor: true })),
  ...[
    ...MIZBEACH_HAOLAH.karnos, MIZBEACH_HAOLAH.tapuach, ...KEVESH.tables, ...BEIS_HAMITBACHAYIM.tables, ...BEIS_HAMITBACHAYIM.nanasim,
    ...NORTH_GATE_SERVICE.tables, KIYOR, KIYOR.kano, KIYOR.muchni, ...ULAM_TABLES, MENORAH, SHULCHAN, MIZBEACH_HAZAHAV, ARON,
  ].map((item) => around(item as Item)),
];

class WalkGround {
  private solids: readonly Solid[] = [...FIXED, kevesh('south')];

  setKevesh(from: ShittahOptions['keveshDirection']): void {
    this.solids = [...FIXED, kevesh(from)];
  }

  /** True when a walker whose feet are at that height has no room there. */
  blocked(x: number, z: number, feet: number): boolean {
    if (Math.abs(x) > TERRACE || Math.abs(z) > TERRACE) return true;
    for (let i = 0; i < 9; i++) {
      const reach = i === 8 ? 0 : GIRTH;
      const px = x + reach * Math.cos((i * Math.PI) / 4);
      const pz = z + reach * Math.sin((i * Math.PI) / 4);
      for (const solid of this.solids) {
        if (px <= solid.x[0] || px >= solid.x[1] || pz <= solid.z[0] || pz >= solid.z[1]) continue;
        if (solid.top(px, pz) > feet + STEP && solid.base < feet + BODY) return true;
      }
    }
    return false;
  }

  /** The floor under a walker: the highest surface that he can step on from that height. */
  floor(x: number, z: number, feet: number): number {
    let best: number = LEVELS.approach;
    // A few points, so that the hairline gap between the Kevesh and the altar is not a chasm.
    for (const [dx, dz] of [[0, 0], [0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]] as const) {
      for (const solid of this.solids) {
        if (solid.noFloor || x + dx < solid.x[0] || x + dx > solid.x[1] || z + dz < solid.z[0] || z + dz > solid.z[1]) continue;
        const top = solid.top(x + dx, z + dz);
        if (top <= feet + STEP && top > best) best = top;
      }
    }
    return best;
  }

  /** One small step, sliding along walls. Returns where the walker ends up. */
  step([x, feet, z]: Vec3, dx: number, dz: number): Vec3 {
    for (const [mx, mz] of [[dx, dz], [dx, 0], [0, dz]] as const) {
      if (!mx && !mz) continue;
      const to = this.floor(x + mx, z + mz, feet);
      if (to >= feet - DROP && !this.blocked(x + mx, z + mz, to)) return [x + mx, to, z + mz];
    }
    return [x, feet, z];
  }

  /** The nearest place to stand, as feet. A floor just below `eye` comes before the ground level. */
  stand(x: number, z: number, eye = -Infinity): Vec3 | null {
    for (let ring = 0; ring <= 60; ring++) {
      const points = ring ? Math.min(48, ring * 8) : 1;
      for (let i = 0; i < points; i++) {
        const angle = (i / points) * Math.PI * 2;
        const [px, pz] = [x + ring * Math.cos(angle), z + ring * Math.sin(angle)];
        const tops = [LEVELS.approach, ...this.solids
          .filter((s) => !s.noFloor && px > s.x[0] && px < s.x[1] && pz > s.z[0] && pz < s.z[1]).map((s) => s.top(px, pz))]
          .filter((top) => top <= HIGHEST && !this.blocked(px, pz, top)).sort((a, b) => a - b);
        const near = tops.filter((top) => top < eye && top > eye - 8).pop();
        const feet = near ?? tops[0];
        if (feet !== undefined) return [px, feet, pz];
      }
    }
    return null;
  }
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

/** Analogue input of the touch pad, each from -1 to 1. */
interface Stick { side: number; ahead: number }

/** Walls between the rooms of the House, in world metres along x. */
const PARTITION_X = [HEICHAL.doorway, PARTITION.bounds].map(({ x }) => ((x[0] + x[1]) / 2) * AMAH);
/** Below this distance, in metres, two views in one room are joined by a flight and not a cut. */
const ROOM_FLIGHT = 8;

const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE']);
/** While walking, the arrows move and turn. */
const WALK_KEYS = new Set([...MOVE_KEYS, 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
/** Metres per second on foot, and with Shift. */
const WALK_SPEED = 3.4;
const RUN_SPEED = 9;
/** Where a walk begins when the camera is far from the Mount: before the steps of the eastern gate. */
const EAST_GATE: Vec3 = [264, LEVELS.approach, 0];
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
  private era: TempleEraId = 'bayis_shlishi';
  private readonly ground = new WalkGround();
  private isWalking = false;
  /** Feet of the walker, in amos. */
  private feet: Vec3 = EAST_GATE;
  /** Height of his eyes, in amos. It follows the floor with a short delay. */
  private eyeHeight = 0;
  /** Where he looks, in radians. Zero is north, as for a three.js camera. */
  private yaw = 0;
  private pitch = 0;
  private look: { id: number; x: number; y: number } | null = null;
  private stick: Stick = { side: 0, ahead: 0 };
  private serial = 0;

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
    const canvas = engine.renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.isWalking || this.flight || this.look || e.button !== 0) return;
      this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    }, { signal });
    canvas.addEventListener('pointermove', (e) => this.onLook(e), { signal });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      canvas.addEventListener(type, (e) => { if (e.pointerId === this.look?.id) this.look = null; }, { signal });
    }

    this.applyFilm();
  }

  get time(): number { return this.currentTime; }
  get playing(): boolean { return this.isPlaying; }
  get mode(): CameraMode { return this.currentMode; }
  /** True while the camera is on its way to a view. */
  get flying(): boolean { return this.flight !== null; }
  /** The point of interest last flown to, in explore mode. */
  get activePoi(): string | null { return this.poiId; }
  /** True while explore mode goes on foot. */
  get walking(): boolean { return this.isWalking; }
  /** False in the earlier eras, whose courts have no ground plan for a walker. */
  get canWalk(): boolean { return this.era === 'bayis_shlishi'; }
  /** Changes with every new view that was asked for, and when the viewer moves by key or pad. */
  get viewSerial(): number { return this.serial; }
  /** The view of explore mode in world metres. On the way to a view, the one that it goes to. */
  get view(): { position: THREE.Vector3; target: THREE.Vector3 } {
    return this.flight
      ? { position: this.flight.toPosition, target: this.flight.toTarget }
      : { position: this.engine.camera.position, target: this.controls.target };
  }
  /** The lens that a view asked for, or null when it follows the place. */
  get heldFov(): number | null { return this.flight ? (this.flight.autoFov ? null : this.flight.toFov) : this.fixedFov; }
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
    this.serial++;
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
    this.isWalking = false;
    this.startFlight(position, target, fov);
  }

  /** The era that the scene shows. It decides where a camera counts as indoors. */
  setEra(era: TempleEraId): void {
    this.era = era;
    if (!this.canWalk) this.setWalking(false);
  }

  /** Follow the side of the Kevesh that the scene shows. */
  setKevesh(from: ShittahOptions['keveshDirection']): void {
    this.ground.setKevesh(from);
    if (this.isWalking) this.setWalking(true);
  }

  /** Go on foot, or fly freely again. Enters explore mode when walking begins. False where nobody can walk. */
  setWalking(on: boolean): boolean {
    if (!on) {
      if (!this.isWalking) return true;
      this.isWalking = false;
      this.look = null;
      this.flight = null;
      this.controls.enabled = this.currentMode === 'explore';
      this.controls.update();
      this.applyExplore(1);
      return true;
    }
    if (!this.canWalk) return false;
    this.setMode('explore');
    const { x, y, z } = this.engine.camera.position;
    const away = Math.max(Math.abs(x), Math.abs(z)) / AMAH > TERRACE + 20;
    const from: Vec3 = away ? EAST_GATE : [x / AMAH, 0, z / AMAH];
    const forward = this.engine.camera.getWorldDirection(new THREE.Vector3());
    if (away || Math.hypot(forward.x, forward.z) < 0.05) forward.set(-1, 0, 0);
    this.walkTo(this.ground.stand(from[0], from[2], away ? undefined : y / AMAH) ?? EAST_GATE, forward);
    return true;
  }

  /** Travel to a place on the map, in amos, and keep the direction of view. On foot, stay on foot. */
  travelTo(xAmos: number, zAmos: number): void {
    this.setMode('explore');
    const camera = this.engine.camera;
    const forward = camera.getWorldDirection(new THREE.Vector3());
    const edge = TERRACE - 2;
    const spot = this.canWalk ? this.ground.stand(THREE.MathUtils.clamp(xAmos, -edge, edge), THREE.MathUtils.clamp(zAmos, -edge, edge)) : null;
    if (this.isWalking && spot) {
      this.walkTo(spot, forward);
      return;
    }
    // In the air, keep the height, but stay clear of the ground and come down to eye level for the rooms of the House.
    const eye = new THREE.Vector3(xAmos * AMAH, 0, zAmos * AMAH);
    const { floor, roof } = INTERIORS[this.era];
    const indoors = interiorAmount({ ...eye, y: ((floor[1] + roof[1]) / 2) * AMAH }, this.era) > 0.5;
    const ground = spot?.[1] ?? (this.era === 'bayis_sheni' ? ERA_LAYOUT.bayis_sheni.levels.kohanim : LEVELS.outer);
    const level = indoors ? floor[1] + EYE : Math.max(ground + 5, camera.position.y / AMAH);
    eye.y = level * AMAH;
    if (indoors) forward.setY(THREE.MathUtils.clamp(forward.y, -0.2, 0.2)).normalize();
    const target = eye.clone().addScaledVector(forward, THREE.MathUtils.clamp(camera.position.distanceTo(this.controls.target), 4, 60));
    this.startFlight(eye.toArray(), target.toArray());
  }

  /** Input of the touch pad, each from -1 to 1. Zero for both when the thumb lets go. */
  setStick(side: number, ahead: number): void {
    this.stick = { side, ahead };
  }

  private walkTo(feet: Vec3, forward: THREE.Vector3): void {
    this.isWalking = true;
    this.feet = feet;
    this.eyeHeight = feet[1] + EYE;
    this.yaw = Math.atan2(-forward.x, -forward.z);
    this.pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(forward.y, -1, 1)), -0.35, 0.35);
    const { position, target } = this.walkView();
    this.startFlight(position, target);
  }

  private walkView(): { position: Vec3; target: Vec3 } {
    const position = new THREE.Vector3(this.feet[0], this.eyeHeight, this.feet[2]).multiplyScalar(AMAH);
    const target = new THREE.Vector3(0, 0, -3).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')).add(position);
    return { position: position.toArray(), target: target.toArray() };
  }

  private startFlight(position: Vec3, target: Vec3, fov?: number): void {
    this.poiId = null;
    this.serial++;
    this.look = null;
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
    const [from, to] = [interiorAmount(camera.position, this.era), interiorAmount(toPosition, this.era)];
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

  /** End a flight at once, at its goal. */
  land(): void {
    if (!this.flight) return;
    const { toPosition, toTarget, toFov, autoFov } = this.flight;
    this.flight = null;
    this.place(toPosition, toTarget);
    this.fixedFov = autoFov ? null : toFov;
    this.controls.enabled = !this.isWalking;
    this.applyExplore(1);
  }

  /** Hold an exact camera, in world metres. Pauses the film and enters explore mode. */
  setCamera(position: readonly [number, number, number], target: readonly [number, number, number], fov?: number): void {
    this.setMode('explore');
    this.isWalking = false;
    this.flight = null;
    this.poiId = null;
    this.serial++;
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
    if (this.isWalking) {
      this.walk(dt);
    } else {
      this.moveByKeys(dt);
      this.controls.update();
    }
    this.applyExplore(1);
  }

  dispose(): void {
    this.listeners.abort();
    this.controls.dispose();
  }

  private enterCinematic(): void {
    if (this.currentMode !== 'cinematic') this.serial++;
    this.currentMode = 'cinematic';
    this.isWalking = false;
    this.look = null;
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
    // On foot the lens is wide, as the eye takes in more than a film frame does.
    return this.isWalking ? 60 : THREE.MathUtils.lerp(46, 56, interiorAmount(position, this.era));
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
    const interior = interiorAmount(this.engine.camera.position, this.era);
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
      this.controls.enabled = !this.isWalking;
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
    if (!shift && !(this.isWalking ? WALK_KEYS : MOVE_KEYS).has(event.code)) return;
    if (event.code.startsWith('Arrow')) event.preventDefault();
    this.keys.add(event.code);
    if (!shift && !this.deterministic && this.currentMode === 'cinematic') this.setMode('explore');
  }

  private axis(positive: string, negative: string): number {
    return (this.keys.has(positive) ? 1 : 0) - (this.keys.has(negative) ? 1 : 0);
  }

  private get hurried(): boolean { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }

  private onLook(event: PointerEvent): void {
    const { look } = this;
    if (!look || event.pointerId !== look.id || !this.isWalking) return;
    // The scene follows the finger, as if the viewer had hold of it.
    const perPixel = (1.3 * THREE.MathUtils.degToRad(this.engine.camera.fov)) / this.engine.renderer.domElement.clientHeight;
    this.yaw += (event.clientX - look.x) * perPixel;
    this.pitch = THREE.MathUtils.clamp(this.pitch + (event.clientY - look.y) * perPixel, -1.35, 1.35);
    look.x = event.clientX;
    look.y = event.clientY;
  }

  private walk(dt: number): void {
    const ahead = THREE.MathUtils.clamp(this.axis('KeyW', 'KeyS') + this.axis('ArrowUp', 'ArrowDown') + this.stick.ahead, -1, 1);
    const side = THREE.MathUtils.clamp(this.axis('KeyD', 'KeyA') + this.stick.side, -1, 1);
    this.yaw += this.axis('ArrowLeft', 'ArrowRight') * 1.5 * dt;
    const effort = Math.min(1, Math.hypot(ahead, side));
    if (effort > 0) {
      this.poiId = null;
      this.serial++;
      const turn = Math.atan2(side, ahead);
      const way = ((this.hurried ? RUN_SPEED : WALK_SPEED) * effort * dt) / AMAH;
      // Small steps, so that a slow frame cannot carry him through a wall.
      const steps = Math.max(1, Math.ceil(way / 0.25));
      const dx = (-Math.sin(this.yaw - turn) * way) / steps;
      const dz = (-Math.cos(this.yaw - turn) * way) / steps;
      for (let i = 0; i < steps; i++) this.feet = this.ground.step(this.feet, dx, dz);
    }
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, this.feet[1] + EYE, 12, dt);
    const { position, target } = this.walkView();
    this.place(new THREE.Vector3(...position), new THREE.Vector3(...target));
  }

  private moveByKeys(dt: number): void {
    const ahead = this.axis('KeyW', 'KeyS') + this.stick.ahead;
    const side = this.axis('KeyD', 'KeyA') + this.stick.side;
    const rise = this.axis('KeyE', 'KeyQ');
    if (!ahead && !side && !rise) return;
    this.poiId = null;
    this.serial++;
    this.fixedFov = null;
    const camera = this.engine.camera;
    const forward = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(forward, UP);
    const move = forward.multiplyScalar(ahead).addScaledVector(right, side).addScaledVector(UP, rise).clampLength(0, 1);
    const distance = camera.position.distanceTo(this.controls.target);
    const base = interiorAmount(camera.position, this.era) > 0.5 ? 4 : THREE.MathUtils.clamp(distance * 0.9, 5, 60);
    move.multiplyScalar(base * (this.hurried ? 3 : 1) * dt);
    camera.position.add(move);
    this.controls.target.add(move);
  }
}
