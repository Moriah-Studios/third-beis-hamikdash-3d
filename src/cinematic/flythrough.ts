/**
 * Camera rig: the 90-second documentary film and the free explore mode.
 *
 * In cinematic mode the camera pose, lens, light preset, interior exposure and
 * transition dips are all pure functions of film time. Nothing is integrated
 * between frames, so `seek(t)` gives the same picture in any order.
 * Explore mode is interactive and integrates `dt`. It either flies freely round
 * a target or walks: feet on the ground, eyes 1.65 m above it.
 *
 * Each of the five earlier eras has its own shorter film, from `ERA_FILMS` in src/data/eras.ts,
 * and its own ground plan for the walker.
 *
 * Data in src/data/dimensions.ts is in amos; this file converts to metres once.
 */
import * as THREE from 'three';
import { chizkiyahuTunnelInfo, clampChannelCamera, earlyBasinHeight, hasChizkiyahuTunnel, leavesAtSpring, shiloachLanding, springhouseBlocks, TUNNEL_WALK_RADIUS, type ChannelSection } from '../data/chizkiyahuTunnel';
export { chizkiyahuTunnelInfo } from '../data/chizkiyahuTunnel';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FIRST_TEMPLE_GIVATI_CHANNEL } from '../data/firstTempleChannel';
import { compileToSolids, solidTop } from '../builders/specCompiler';
import { huldahCeiling, huldahColumn, huldahLayout, huldahSill } from '../builders/huldahInteriors';
import { getExistingPlatformWalkLayout } from '../builders/existingPlatform';
import { southernSteps } from '../builders/southernFlights';
import {
  AMAH, ARON, AZARAH, BEIS_HAMITBACHAYIM, BINYAN_ACHORAI, CAMERA_KEYS, CHEL, DUCHAN, EVEN_HASHTIYAH_WEST_DX, FLYTHROUGH_CHAPTERS, FLYTHROUGH_SECONDS, GATES, GATE_FOUNDATIONS, HEICHAL, KEVESH, KIYOR, KODESH_HAKODASHIM, LEVELS, LISHKOS_HAKODESH,
  MENORAH, MIZBEACH_HAOLAH, MIZBEACH_HAZAHAV, NORTH_GATE_SERVICE, OUTER_FOUNDATIONS, PARTITION, POI_LIST, SANCTUARY, SHULCHAN, ULAM, ULAM_PORTAL_CHEEKS, ULAM_TABLES,
  CORNER_KITCHENS, INNER_GATES, OUTER_CHAMBERS, OUTER_GATES, OUTER_WALLS, WALL_COLLIDERS, chelStrips, meters, rampY,
} from '../data/dimensions';
import type { Bounds, FlythroughChapter, Item, SoregKind, Span, Vec3 } from '../data/dimensions';
import { EARLY_RAMP, ERA_FILMS, ERA_LAYOUT, SECOND_ARON, SHILOH_ELI_SEAT, classifyEraZone, secondTempleUlamTreads, walkSpotForEraZone } from '../data/eras';
import type { EraFilmChapter, TempleEraId } from '../data/eras';
import {
  GREAT_STREET,
  HERODIAN_AMOS,
  HERODIAN_SURVEY,
  HERODIAN_WALLS_AMOS,
  HERODIAN_WORLD_METERS,
  TODAY_MOUNT,
  courtStairTop,
  lowerStreetRuns,
  offsetToAmos,
  photoAmos,
  pointDist,
  pointInPolygon,
  prayerCourtLevel,
  segmentBearing,
  todayPaving,
  upperStreetRuns,
  westernGateStair,
  MOUNT_DECK, type Point2, type StreetRun,
} from '../data/herodianMount';
import { RISHON_VEIL_X } from '../data/eraLayout';
import { DEFAULT_SHITTAH, coupledShittah } from '../data/shittahDefaults';
import type { ShittahOptions } from '../data/shittahDefaults';
import { GIVON_POOL, GIVON_TUNNEL, givonPoolBlocked, givonGround, givonTunnelFloor, givonTunnelHalf, givonVaultY, insideGivonHouse } from '../data/givonGround';
import { AMAH_STANDARDS, BASE_AMAH_METERS, SCALE_PIVOT_AMOS } from '../data/units';
import type { AmahStandardId } from '../data/units';
import { drawerCoversScene } from '../ui/drawerDock';
import { yatziaGround } from './chamberGround/rishon';
import {
  chelRampartGround, chelWrapGround, courtPlan, ezraMokedGround, ezraStoreRoomGround, inMokedFootprint, inTadiStairwell, mokedUndergroundSolids, sheniAzarahChambers, sheniMokedTunnelInfo, tadiX,
} from './chamberGround/sheniCourt';
import { ezraHouseSides, herodianHouse } from './chamberGround/sheniUpper';
import { cornerKitchenGround, gateRoomGround, twoRowLishkosGround } from './chamberGround/shlishi';
import { CEDAR_ALTAR, HAKHEL_PLATFORM, SHITTAH_SPECS, STEP_WINGS, vesselTurns, wingSpans, type StepWings } from '../specs/shittos';
import { RAMCHAL_334_SPEC, RAMCHAL_MASTER_DIMS } from '../specs/ramchalMasterPlan';
import { ophelGateSolids, ophelWay, ophelWayFloor, PROMENADE_PATH } from '../engine/ophelGate';
import { pilgrimageFloor } from '../engine/steppedRoad';
import { GIVON_PAROCHES_HALF } from '../engine/portalCells';
import { MOUNT_APPROACHES, drawnTerrainHeightAt, gradedTerrainHeightAt, polarGridMinHeightAt, terrainHeightAt } from '../engine/scene';
import type { MountApproachSpec, TempleEngine, TimeOfDay } from '../engine/scene';
import { normalizeSolarHour, timeOfDayForHour } from '../data/avodahSchedule';

export { sheniMokedTunnelInfo } from './chamberGround/sheniCourt';

export type CameraMode = 'cinematic' | 'explore';
export type WalkPerspective = 'first_person' | 'overhead';
export type LightingChoice = TimeOfDay | 'auto';
/** A room under the courts, in amos of the Temple, in which the free camera may stay. See `setUndergroundVaultMode`. */
export interface UndergroundBounds { readonly x: Span; readonly y: Span; readonly z: Span }
export interface WalkerState {
  readonly feetAmos: Vec3;
  readonly yaw: number;
  readonly pitch: number;
  readonly speed: number;
  readonly stridePhase: number;
  readonly walking: boolean;
  readonly autoWalking: boolean;
  readonly perspective: WalkPerspective;
  readonly overheadDistance?: number;
}
type WalkerBuffer = { -readonly [K in keyof WalkerState]: WalkerState[K] };
/** A chapter of the film of one era. Those of the earlier eras hold their own words in both languages. */
/**
 * The double Parochos of Bayis Sheni (Yoma 5:1), in amos: the line of each curtain, and where the free edge of its cloth hangs.
 * The cloth, the screens that hide the rooms behind it (templeEras.ts) and the walker's ground below all read it from here.
 * src/specs/eras.ts declares the same bounds.
 */
export const AMAH_TRAKSIN = {
  outerX: -113.05, innerX: -113.95,
  /** The free edge at the floor, as a distance from the middle. A walker passes between it and the side wall. */
  clearEdge: 6.2,
  /** How far the clasp draws the edge in beyond that. The opening is widest there. */
  gather: 0.27,
} as const;

/** The free edge of either curtain `rise` amos above the floor. It is drawn in to the clasp, and above that it widens to the side wall. */
export function parochesEdgeAt(rise: number, clasp: number, height: number, half: number): number {
  const { clearEdge, gather } = AMAH_TRAKSIN;
  const { lerp, smoothstep } = THREE.MathUtils;
  return rise < clasp
    ? lerp(clearEdge, clearEdge - gather, smoothstep(rise, 0, clasp))
    : lerp(clearEdge - gather, half, smoothstep(rise, clasp, height) ** 1.3);
}

export type FilmChapter = FlythroughChapter | EraFilmChapter;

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

/** Length of the film of an era, in seconds. */
export const filmDuration = (era: TempleEraId = 'bayis_shlishi'): number =>
  (era === 'bayis_shlishi' ? FLYTHROUGH_SECONDS : ERA_FILMS[era].duration);

const clampTime = (t: number, era: TempleEraId = 'bayis_shlishi'): number =>
  Number.isFinite(t) ? THREE.MathUtils.clamp(t, 0, filmDuration(era)) : 0;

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

/** 0 by day, 1 at night, smooth through dawn (05:00–06:30) and dusk (15:30–18:15), as the sky keyframes blend. */
export function nightAmountAt(hour: number): number {
  const h = normalizeSolarHour(hour);
  const step = (a: number, b: number, x: number): number => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  if (h < 5) return 1;
  if (h < 6.5) return 1 - step(5, 6.5, h);
  if (h < 15.5) return 0;
  if (h < 18.25) return step(15.5, 18.25, h);
  return 1;
}

export function lightingAt(seconds: number, era: TempleEraId = 'bayis_shlishi'): TimeOfDay {
  const t = clampTime(seconds, era);
  if (era !== 'bayis_shlishi') {
    const { keys } = ERA_FILMS[era];
    return keys[keyIndex(era, t)]!.lighting ?? 'tamid_morning';
  }
  let preset: TimeOfDay = 'tamid_morning';
  for (const cue of LIGHT_CUES) if (t >= cue.at) preset = cue.preset;
  return preset;
}

/** Exposure multiplier that hides the step between two light presets, and in the earlier eras also a cut. */
function dipAt(t: number, era: TempleEraId): number {
  let factor = 1;
  if (era !== 'bayis_shlishi') {
    const { keys } = ERA_FILMS[era];
    for (let i = 1; i < keys.length; i++) {
      const key = keys[i]!;
      const away = Math.abs(t - key.t);
      if (key.cut) factor *= 1 - 0.75 * (1 - smooth(0, 0.35, away));
      else if (key.lighting !== keys[i - 1]!.lighting) factor *= 1 - 0.4 * (1 - smooth(0, 0.9, away));
    }
    return factor;
  }
  for (const cue of LIGHT_CUES) {
    if (cue.dip > 0) factor *= 1 - cue.dip * (1 - smooth(0, 0.9, Math.abs(t - cue.at)));
  }
  return factor;
}

type Triple = [number, number, number];
interface PoseBuffer { position: Triple; target: Triple; fov: number }
const poseBuffer = (): PoseBuffer => ({ position: [0, 0, 0], target: [0, 0, 0], fov: 0 });

// The monotone Hermite tangents used by sampleFlythrough depend only on the keys.
// Compute them once instead of constructing five interpolators per frame.
function tangents(field: 'position' | 'lookAt'): Triple[] {
  return CAMERA_KEYS.map((_, j) => {
    const out: Triple = [0, 0, 0];
    for (let axis = 0; axis < 3; axis++) {
      const slope = (n: number) => {
        const a = CAMERA_KEYS[n]!, b = CAMERA_KEYS[n + 1]!;
        return (b[field][axis]! - a[field][axis]!) / (b.time - a.time);
      };
      if (j === 0 || j === CAMERA_KEYS.length - 1) out[axis] = slope(j === 0 ? 0 : j - 1);
      else {
        const l = slope(j - 1), r = slope(j);
        out[axis] = l * r <= 0 ? 0 : (2 * l * r) / (l + r);
      }
    }
    return out;
  });
}
const POSITION_SLOPES = tangents('position');
const TARGET_SLOPES = tangents('lookAt');

function accumulate(out: Triple, a: Vec3, b: Vec3, ease: number, weight: number,
  slopes?: Triple[], i = 0, dt = 0, u = 0): void {
  for (let k = 0; k < 3; k++) {
    let value = a[k]! + ease * (b[k]! - a[k]!);
    if (slopes) value += dt * u * (1 - u) * ((1 - u) * slopes[i]![k]! - u * slopes[i + 1]![k]!);
    out[k]! += value * weight * AMAH;
  }
}

// Earlier films switch on the cut itself. The continuous camera keeps the
// preceding Hermite segment at equality, including the final endpoint.
class FilmCursor {
  private index = 0;
  constructor(private readonly times: number[], private readonly continuous = false) {}

  private reached(i: number, t: number): boolean {
    return this.continuous ? this.times[i]! < t : this.times[i]! <= t;
  }

  at(t: number): number {
    const last = this.times.length - (this.continuous ? 2 : 1);
    let i = this.index;
    if (!i || this.reached(i, t)) {
      if (i === last || !this.reached(i + 1, t)) return i;
      i++;
      if (i === last || !this.reached(i + 1, t)) return this.index = i;
    }
    let lo = 0, hi = last;
    while (lo < hi) {
      const mid = (lo + hi + 1) >>> 1;
      if (this.reached(mid, t)) lo = mid;
      else hi = mid - 1;
    }
    return this.index = lo;
  }
}

const cameraCursor = new FilmCursor(CAMERA_KEYS.map(key => key.time), true);
const filmCursors: Partial<Record<EarlierEra, FilmCursor>> = {};
function keyIndex(era: EarlierEra, t: number): number {
  return (filmCursors[era] ??= new FilmCursor(ERA_FILMS[era].keys.map(key => key.t))).at(t);
}

/** Public samples are independent. The rig reuses its own buffer. */
export function filmPose(seconds: number, float = true, era: TempleEraId = 'bayis_shlishi'): CameraPose {
  return samplePose(poseBuffer(), seconds, float, era);
}

function samplePose(out: PoseBuffer, seconds: number, float: boolean, era: TempleEraId): PoseBuffer {
  const t = clampTime(seconds, era);
  const { position, target } = out;
  position.fill(0);
  target.fill(0);
  let fov = 0;
  let from = 0, to = filmDuration(era);
  if (era !== 'bayis_shlishi') {
    for (const key of ERA_FILMS[era].keys) {
      if (!key.cut) continue;
      if (key.t > t) { to = key.t; break; }
      from = key.t;
    }
  }
  // Narrow the sample window at both ends of a shot. Never look across a cut.
  const taper = Math.min(1, t - from, to - t);
  for (const [offset, weight] of DAMPING) {
    const at = t + offset * taper;
    if (era === 'bayis_shlishi') {
      const i = cameraCursor.at(at);
      const a = CAMERA_KEYS[i]!, b = CAMERA_KEYS[i + 1]!;
      const dt = b.time - a.time, u = (at - a.time) / dt;
      const ease = u * u * (3 - 2 * u);
      accumulate(position, a.position, b.position, ease, weight, POSITION_SLOPES, i, dt, u);
      accumulate(target, a.lookAt, b.lookAt, ease, weight, TARGET_SLOPES, i, dt, u);
    } else {
      const { keys } = ERA_FILMS[era];
      const i = keyIndex(era, at);
      const a = keys[i]!, b = keys[i + 1] ?? a;
      const ease = b === a || b.cut ? 0 : smooth(a.t, b.t, at);
      accumulate(position, a.pos, b.pos, ease, weight);
      accumulate(target, a.target, b.target, ease, weight);
      const lens = a.fov ?? 55;
      fov += (lens + ((b.fov ?? 55) - lens) * ease) * weight;
    }
  }
  for (const retake of era === 'bayis_shlishi' ? RETAKES : ERA_RETAKES[era]) {
    const weight = 1 - smooth(0, retake.half, Math.abs(t - retake.at));
    for (let axis = 0; axis < 3; axis++) position[axis]! += retake.offset[axis]! * weight * AMAH;
  }
  out.fov = (era === 'bayis_shlishi' ? lensAt(t) : fov) + (float ? handheld(t, position) : 0);
  return out;
}

/** Moves a camera position in metres a little, as if it were held by hand. Returns the change of the lens. */
function handheld(t: number, position: number[]): number {
  position[0]! += 0.014 * Math.sin(t * 1.7) + 0.008 * Math.sin(t * 0.63 + 2.1);
  position[1]! += 0.012 * Math.sin(t * 1.21 + 0.7) + 0.006 * Math.sin(t * 2.3);
  position[2]! += 0.014 * Math.sin(t * 0.91 + 4.0) + 0.008 * Math.sin(t * 1.93 + 1.2);
  return 0.12 * Math.sin(t * 0.83);
}

type EarlierEra = Exclude<TempleEraId, 'bayis_shlishi'>;

/** As `RETAKES`: pass beside the Kohen Gadol at the golden altar and clear of the incense, not through them. */
const ERA_RETAKES: Readonly<Record<EarlierEra, typeof RETAKES>> = {
  mishkan: [{ at: 37.6, half: 1.3, offset: [0, 0.8, -1.3] }],
  givon: [],
  shiloh: [],
  bayis_rishon: [{ at: 42.4, half: 0.9, offset: [0, 0.4, 1.7] }],
  bayis_sheni_ezra: [{ at: 40.2, half: 1.8, offset: [0, 0.6, 2.2] }],
  bayis_sheni: [{ at: 51.4, half: 1.5, offset: [0, 0.4, 1.8] }],
};


/** The chapters of the film of an era, in order. */
export const filmChapters = (era: TempleEraId = 'bayis_shlishi'): readonly FilmChapter[] =>
  (era === 'bayis_shlishi' ? FLYTHROUGH_CHAPTERS : ERA_FILMS[era].chapters);

export function chapterAt(seconds: number, era: TempleEraId = 'bayis_shlishi'): FilmChapter {
  const t = clampTime(seconds, era);
  const chapters = filmChapters(era);
  let found = chapters[0]!;
  for (const chapter of chapters) if (t >= chapter.start) found = chapter;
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
  curtain: [[-101, 14.5, 2], [-113, 14, 0]],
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
const { house: early } = ERA_LAYOUT.bayis_sheni_ezra;
const upper = ERA_LAYOUT.bayis_sheni.levels.ulam;
const INTERIORS: Readonly<Record<TempleEraId, Interior>> = {
  mishkan: { west: [tent.x0 - 1, tent.x0], east: [tent.x1 + 5, tent.x1 - 5], side: [tent.halfWidth + 1, tent.halfWidth], floor: [-1, 0], roof: [tent.height + 1, tent.height] },
  givon: { west: [tent.x0 - 1, tent.x0], east: [tent.x1 + 5, tent.x1 - 5], side: [tent.halfWidth + 1, tent.halfWidth], floor: [-1, 0], roof: [tent.height + 1, tent.height] },
  // Stone walls two amos thick, with cloth over them.
  shiloh: { west: [tent.x0 - 2, tent.x0], east: [tent.x1 + 5, tent.x1 - 5], side: [tent.halfWidth + 2, tent.halfWidth], floor: [-1, 0], roof: [tent.height + 1, tent.height - 0.5] },
  bayis_rishon: { west: [-142, -136], east: [house.x1 + 8, house.x1 - 6], side: [13, 10], floor: [-1, 0], roof: [house.height + 2, house.height - 1] },
  bayis_sheni_ezra: { west: [early.x0, -134], east: [early.x1 + 1, -68], side: [13, 10], floor: [upper - 2, upper], roof: [upper + 33, upper + 29] },
  bayis_sheni: { west: [-142, -136], east: [-50, -68], side: [13, 10], floor: [upper - 2, upper], roof: [upper + 42, upper + 38] },
  bayis_shlishi: { west: [-142, -136], east: [-50, -68], side: [13, 10], floor: [8, 10], roof: [52, 48] },
};

function within([outside, inside]: Span, at: number): number {
  return outside < inside ? smooth(outside, inside, at) : 1 - smooth(inside, outside, at);
}

/** 0 under open sky, 1 deep inside the House of that era. */
export function interiorAmount(position: THREE.Vector3Like, era: TempleEraId = 'bayis_shlishi'): number {
  const x = position.x / AMAH;
  const y = position.y / AMAH;
  const z = Math.abs(position.z / AMAH);
  const { west, east, side, floor, roof } = INTERIORS[era];
  return within(west, x) * within(east, x) * within(side, z) * within(floor, y) * within(roof, y);
}

// ---------------------------------------------------------------------------
// Ground for walking, in amos
// ---------------------------------------------------------------------------

/** Anything that stops a walker. `top` may slope. Vessels and fires are no floor: nobody stands on them. */
export interface Solid {
  x: Span; z: Span; base: number; top(x: number, z: number): number; noFloor?: boolean;
  /** A floor above the one that people stand on below it: walkers use it, but the ground at that spot is the one beneath. */
  overhead?: boolean;
  /** Treads and landings as the builders lay them. The feet rest on the stone under the middle of the walker, not on the next riser. */
  tread?: boolean;
  /** Higher than people are put down in that era (`HIGHEST`). Only an eye that is up there already lands on it. */
  aloft?: boolean;
}

/** Eyes of a man of medium height above his feet: 1.65 m. */
const EYE_HEIGHT_METERS = 1.65;
/** Headroom that a walker needs. */
const BODY_HEIGHT_METERS = 3.8 * BASE_AMAH_METERS;
/** Half the width that a walker needs. Narrow enough to walk the 1-amah side ramps, Sovev and Yesod ledges. */
const GIRTH_METERS = 0.38 * BASE_AMAH_METERS;
/** A thing in the streets of Bayis Sheni: the way from the world into its own level frame, and half its length and depth, in metres. */
export interface StreetSolid { readonly toProp: THREE.Matrix4; readonly long: number; readonly deep: number }
/**
 * What stands in the way of a walker in those streets: his place, his feet and half his width, in metres. What is drawn there comes
 * and goes with the quality, so its builder adds and removes these (../builders/jerusalemPilgrims.ts).
 */
export const streetSolids = new Set<(x: number, z: number, feet: number, girth: number) => StreetSolid | null>();
/** The highest rise that counts as a step. The Yesod, at five tefachim, is higher. */
const STEP = 0.7;
/** The deepest drop that he takes. Deeper edges hold him back like a rail. */
const DROP = 1.1;
/** Nobody walks on a roof: the top of the altar is the highest floor of every era. */
const HIGHEST: Readonly<Record<TempleEraId, number>> = {
  mishkan: 3.15, shiloh: 3.15, bayis_rishon: 9.15,
  givon: 3.15,
  bayis_sheni_ezra: ERA_LAYOUT.bayis_sheni_ezra.altarTopY + 0.1, bayis_sheni: ERA_LAYOUT.bayis_sheni.altarTopY + 0.1, bayis_shlishi: MIZBEACH_HAOLAH.topY + 0.1,
};
/** Upper floors that a walker may already stand on: the Aliyah of the Herodian House, reached by the Mesibah, and the boards on its floor. */
const UPPER_FLOOR: Partial<Record<TempleEraId, number>> = { bayis_sheni: ERA_LAYOUT.bayis_sheni.mesibah.aliyahY + 0.2 };
/** Half the width of the approach terrace, up to its parapet (134 m). */
const TERRACE = 134 / AMAH;
/** Outer walking limit on the surrounding Jerusalem hills and bridges (~576 m north/east/west; ~936 m south for the 600 m Pilgrimage Road & Shiloach Pool). */
const OUTER_WALK = 1200;
const OUTER_WALK_SOUTH = 1950;

/** Ground elevation in amos beneath any point: terrace inside ±TERRACE, Jerusalem hills beyond. */
const baseGround = (x: number, z: number): number =>
  Math.abs(x) <= TERRACE && Math.abs(z) <= TERRACE ? LEVELS.approach : terrainHeightAt(x * AMAH, z * AMAH) / AMAH;

/** The treads of a staircase on the hill, in metres, as `buildApproach` in `engine/scene.ts` lays them. Each reaches 0.06 over the next. */
function hillStair({ from, to, yFrom, yTo }: MountApproachSpec): { steps: number; tread: number; rise: number; top(along: number): number } {
  const drop = yFrom - yTo;
  const steps = Math.max(24, Math.round(drop / 0.72));
  const [tread, rise] = [Math.abs(to - from) / steps, drop / steps];
  return { steps, tread, rise, top: (along) => yFrom - rise * THREE.MathUtils.clamp(Math.ceil((Math.abs(along - from) - 0.06) / tread) - 1, 0, steps) };
}
const SOUTH_STAIR = MOUNT_APPROACHES.find(({ id }) => id === 'south')!;
const SOUTH_TREADS = hillStair(SOUTH_STAIR);

/** Walkable solids for the terrace parapets (with clean approach openings) and the four Mount bridges/staircases. `treads` gives the south stairs their steps. */
function mountApproaches(includeWestViaduct: boolean, treads = false): Solid[] {
  const solids: Solid[] = [
    // Solid retaining wall of the Mount platform, so walkers in the valleys stay outside the cliff.
    { x: [-TERRACE, TERRACE], z: [-TERRACE, TERRACE], base: -220, top: () => LEVELS.approach },
  ];
  // Terrace parapets around the four edges, split cleanly where each approach connects.
  const parapetH = LEVELS.approach + 2.4;
  const pThick = 1.6;
  const wallEdge = TERRACE - 0.8;
  const openingOf = (along: 'x' | 'z', side: -1 | 1): readonly [number, number] | null => {
    const a = MOUNT_APPROACHES.find((item) => item.axis !== along && Math.sign(item.from) === side);
    return a ? [(a.cross - a.halfWidth) / AMAH, (a.cross + a.halfWidth) / AMAH] : null;
  };
  for (const s of [-1, 1] as const) {
    for (const along of ['x', 'z'] as const) {
      const gap = openingOf(along, s);
      const segs: readonly [number, number][] = gap ? [[-TERRACE, gap[0]], [gap[1], TERRACE]] : [[-TERRACE, TERRACE]];
      for (const [a0, a1] of segs) {
        if (a1 - a0 <= 0.2) continue;
        const c0 = s * wallEdge - pThick / 2;
        const c1 = s * wallEdge + pThick / 2;
        solids.push(
          along === 'x'
            ? { x: [a0, a1], z: [c0, c1], base: LEVELS.approach, top: () => parapetH, noFloor: true }
            : { x: [c0, c1], z: [a0, a1], base: LEVELS.approach, top: () => parapetH, noFloor: true },
        );
      }
    }
  }
  const addApproach = (spec: MountApproachSpec) => {
    const aFrom = spec.from / AMAH;
    const aTo = spec.to / AMAH;
    const dir = Math.sign(aTo - aFrom);
    const cross = spec.cross / AMAH;
    const half = spec.halfWidth / AMAH;
    const yFrom = spec.yFrom / AMAH;
    const yTo = spec.yTo / AMAH;
    const lo = Math.min(aFrom - dir * 1.2, aTo + dir * 4);
    const hi = Math.max(aFrom - dir * 1.2, aTo + dir * 4);
    const stair = treads && spec === SOUTH_STAIR ? SOUTH_TREADS : null;
    const surfaceAt = (u: number): number => {
      if (stair) return Math.sign(u - aFrom) === dir ? stair.top(u * AMAH) / AMAH : yFrom;
      const t = THREE.MathUtils.clamp((u - aFrom) / (aTo - aFrom), 0, 1);
      return THREE.MathUtils.lerp(yFrom, yTo, t);
    };
    const deckBase = spec.kind === 'viaduct' ? Math.min(yFrom, yTo) - 3 : -220;
    // Walkable bridge deck or staircase ramp.
    solids.push(
      spec.axis === 'x'
        ? { x: [lo, hi], z: [cross - half, cross + half], base: deckBase, top: (x) => surfaceAt(x) }
        : { x: [cross - half, cross + half], z: [lo, hi], base: deckBase, top: (_x, z) => surfaceAt(z), tread: !!stair },
    );
    // Flanking parapets keeping walkers safely on the bridge or stairs. Beside a tread they are higher than a step from the tread above it.
    const guard = stair ? 3.4 : 2.4;
    const pLo = Math.min(aFrom, aTo);
    const pHi = Math.max(aFrom, aTo);
    for (const s of [-1, 1] as const) {
      const c0 = cross + s * (half + 0.7) - 0.7;
      const c1 = cross + s * (half + 0.7) + 0.7;
      solids.push(
        spec.axis === 'x'
          ? { x: [pLo, pHi], z: [c0, c1], base: deckBase, top: (x) => surfaceAt(x) + guard, noFloor: true }
          : { x: [c0, c1], z: [pLo, pHi], base: deckBase, top: (_x, z) => surfaceAt(z) + guard, noFloor: true },
      );
    }
  };
  for (const spec of MOUNT_APPROACHES) {
    if (spec.id === 'west' && !includeWestViaduct) continue;
    addApproach(spec);
  }
  return solids;
}
const SHARED_APPROACHES = mountApproaches(true);
/** In Bayis Rishon one goes up the south stairs to the gate, so there the walker treads on their steps. The Ophel gate stands below them, on the same hill. */
let rishonFixed: Solid[] | undefined;
const rishonApproaches = (): Solid[] => rishonFixed ??= [...mountApproaches(true, true), ...ophelGateSolids(), ...rishonOphelTerraces().map(({ x: [x0, x1], z: [z0, z1], y: [base, top] }): Solid =>
  ({ x: [x0 / AMAH, x1 / AMAH], z: [z0 / AMAH, z1 / AMAH], base: base / AMAH, top: () => top / AMAH }))];

export const flat = ({ x, y, z }: Bounds): Solid => ({ x, z, base: y[0], top: () => y[1] });
const wallBlock = ({ x, y, z }: Bounds): Solid => ({ x, z, base: y[0], top: () => y[1], noFloor: true });
const around = ({ position: [x, y, z], size: [w, h, d] }: Item): Solid =>
  ({ x: [x - w / 2, x + w / 2], z: [z - d / 2, z + d / 2], base: y, top: () => y + h, noFloor: true });

/** A flight of steps as one even slope along the upper tread nosings, so that feet and camera never sink into stone risers. */
function flight(steps: readonly Bounds[]): Solid {
  const [first, last] = [steps[0]!, steps[steps.length - 1]!];
  const axis = first.x[0] === last.x[0] ? 'z' : 'x';
  const up = last[axis][0] > first[axis][0];
  const foot = first[axis][up ? 0 : 1];
  const head = last[axis][up ? 1 : 0];
  const [low, high] = [first.y[0], last.y[1]];
  const stepRise = Math.max(0, first.y[1] - first.y[0]);
  const span: Span = up ? [foot, head] : [head, foot];
  return {
    x: axis === 'x' ? span : first.x,
    z: axis === 'z' ? span : first.z,
    base: low,
    top: (x, z) => {
      const frac = THREE.MathUtils.clamp(((axis === 'x' ? x : z) - foot) / (head - foot), 0, 1);
      // Match the upper nosing envelope of rectangular treads so shoes ride on top of every step rather than 0.45 amos inside them.
      return Math.min(high, low + stepRise * 0.85 + (high - low) * frac);
    },
  };
}

/**
 * An angled auxiliary masonry side ramp (Kevesh Katan) branching off the main Kevesh.
 * Runs primarily along `axis` ('z' for the southern Kevesh, 'x' for the eastern Kevesh) while
 * shearing laterally from `foot` to `head`. Includes a small seamless apron into the main Kevesh edge.
 */
function sideRampSolid(
  foot: Vec3,
  head: Vec3,
  width: number,
  base: number,
  axis: 'z' | 'x' = 'z',
  junctionPad = 0.35,
): Solid {
  const half = width / 2 + 0.3;
  if (axis === 'z') {
    const zMin = Math.min(foot[2], head[2]) - 0.14;
    const zMax = Math.max(foot[2], head[2]) + 1.35;
    const xMin = Math.min(foot[0], head[0]) - half - junctionPad;
    const xMax = Math.max(foot[0], head[0]) + half + junctionPad;
    const sideSign = Math.sign(head[0] - foot[0]);
    const run = foot[2] - head[2];
    return {
      x: [xMin, xMax],
      z: [zMin, zMax],
      base,
      top(x, z) {
        if (z <= foot[2]) {
          const t = THREE.MathUtils.clamp((foot[2] - z) / run, 0, 1);
          const cx = foot[0] + (head[0] - foot[0]) * t;
          if (Math.abs(x - cx) > half + (t < 0.12 ? junctionPad : 0)) return -Infinity;
          return foot[1] + (head[1] - foot[1]) * t;
        }
        // Seamless tapered junction landing connecting smoothly into the main Kevesh.
        const f = THREE.MathUtils.clamp((z - foot[2]) / 1.35, 0, 1);
        const cx = foot[0] - sideSign * (width * 0.35 * f);
        if (Math.abs(x - cx) > half + junctionPad) return -Infinity;
        return foot[1] - ((foot[1] - base) * (z - foot[2])) / Math.max(1, KEVESH.foot[2] - foot[2]);
      },
    };
  }
  // East-facing Kevesh: ramp runs along X from foot[0] toward head[0], shearing in Z.
  const xMin = Math.min(foot[0], head[0]) - 0.14;
  const xMax = Math.max(foot[0], head[0]) + 1.35;
  const zMin = Math.min(foot[2], head[2]) - half - junctionPad;
  const zMax = Math.max(foot[2], head[2]) + half + junctionPad;
  const run = foot[0] - head[0];
  return {
    x: [xMin, xMax],
    z: [zMin, zMax],
    base,
    top(x, z) {
      if (x <= foot[0]) {
        const t = THREE.MathUtils.clamp((foot[0] - x) / run, 0, 1);
        const cz = foot[2] + (head[2] - foot[2]) * t;
        if (Math.abs(z - cz) > half + (t < 0.12 ? junctionPad : 0)) return -Infinity;
        return foot[1] + (head[1] - foot[1]) * t;
      }
      const f = THREE.MathUtils.clamp((x - foot[0]) / 1.35, 0, 1);
      const cz = foot[2] + width * 0.35 * f;
      if (Math.abs(z - cz) > half + junctionPad) return -Infinity;
      return foot[1] - ((foot[1] - base) * (x - foot[0])) / Math.max(1, KEVESH.foot[2] - foot[0]);
    },
  };
}

/** The Kevesh and its auxiliary side ramps (Yesod and Sovev). Can also rise from the east per Yechezkel 43:17. */
function kevesh(from: ShittahOptions['keveshDirection']): readonly Solid[] {
  // Overlap head/foot slightly so there is no hairline chasm at the Altar rim or Azarah floor.
  const along: Span = [KEVESH.head[2] - 0.12, KEVESH.foot[2] + 0.12];
  const clampRamp = (u: number): number => THREE.MathUtils.clamp(rampY(u), LEVELS.inner, MIZBEACH_HAOLAH.topY);
  if (from === 'south') {
    return [
      { x: [-KEVESH.width / 2 - 0.15, KEVESH.width / 2 + 0.15], z: along, base: LEVELS.inner, top: (_x, z) => clampRamp(z) },
      ...KEVESH.sideRamps.map((r) => sideRampSolid(r.foot, r.head, r.width, LEVELS.inner, 'z', 0.45)),
    ];
  }
  // East Kevesh (width 11.6): rotateY(+PI/2) maps local (x, y, z) -> world (z, y, -x).
  return [
    { x: along, z: [-5.95, 5.95], base: LEVELS.inner, top: (x) => clampRamp(x) },
    sideRampSolid([30, rampY(30), -6.25], [15.04, 4 + 35 / 6, -9.2], 0.9, LEVELS.inner, 'x', 0.45),
  ];
}

const STEPS = new Set<Bounds>([...GATES.flatMap(g => g.steps), ...ULAM.stairs]);
/** Walkable floor/plinth entries inside WALL_COLLIDERS; all other WALL_COLLIDERS are vertical walls/roofs (`noFloor: true`). */
const FLOOR_COLLIDERS = new Set<Bounds>([
  ...GATE_FOUNDATIONS,
  ...OUTER_FOUNDATIONS,
  AZARAH.floor,
  SANCTUARY.bodyPlinth, ...SANCTUARY.ulamPlinth,
  BINYAN_ACHORAI.plinth,
  ...GATES.flatMap((g) => (g.plinth ? [g.plinth] : [])),
]);
/** Colliders that some reading takes away. See `thirdGround`. Rooms that a walker can enter have walls of their own: see `HOLLOW_THIRD`. */
const TWO_ROW_LISHKOS: readonly Bounds[] = LISHKOS_HAKODESH.flatMap(l => [l.plot, l.kitchen]);
const NORTH_KITCHEN = LISHKOS_HAKODESH.find(l => l.side === 'north')!.kitchen;
const DISPUTED = new Set<Bounds>([...TWO_ROW_LISHKOS, BINYAN_ACHORAI.bounds, BINYAN_ACHORAI.plinth, ...PARTITION.paroches, ...HEICHAL.doors, ...ULAM_PORTAL_CHEEKS]);
/** The closed outlines of rooms that a walker can enter. `chamberGround/shlishi.ts` has the walls that take their place. */
const HOLLOW_THIRD = new Set<Bounds>([...CORNER_KITCHENS, ...GATES.flatMap(g => g.cheeks)]);
// replacePerimeter in shittahVisuals keeps the Har HaBayis paving and the inner gate storeys.
const DEFAULT_PERIMETER = new Set<Bounds>([
  ...OUTER_WALLS, ...OUTER_FOUNDATIONS, ...GATE_FOUNDATIONS, ...OUTER_CHAMBERS, ...CORNER_KITCHENS,
  ...OUTER_GATES.flatMap(g => [g.roof, ...g.cheeks]),
]);
const FIXED_TEMPLE: readonly Solid[] = [
  // The sacred 500×500 amah platform itself, above the approach terrace.
  flat({ x: [-250, 250], y: [LEVELS.approach, LEVELS.outer], z: [-250, 250] }),
  ...WALL_COLLIDERS.flatMap(b => b === SANCTUARY.plinth ? [SANCTUARY.bodyPlinth, ...SANCTUARY.ulamPlinth] : [b])
    .filter((b) => !STEPS.has(b) && !DISPUTED.has(b) && !DEFAULT_PERIMETER.has(b) && !HOLLOW_THIRD.has(b)).map((b) => (FLOOR_COLLIDERS.has(b) ? flat(b) : wallBlock(b))),
  ...KODESH_HAKODASHIM.trimColliders.map(wallBlock),
  ...INNER_GATES.map(g => flight(g.steps)), ...ULAM.stairs.map(flat),
  ...[...MIZBEACH_HAOLAH.yesod, MIZBEACH_HAOLAH.sovev, MIZBEACH_HAOLAH.top, ...DUCHAN.wings].map(flat),
  // The fires and the mound of ash, so that nobody walks into them.
  ...MIZBEACH_HAOLAH.maarachos.map(({ position: [x, y, z], radius: r }): Solid =>
    ({ x: [x - r, x + r], z: [z - r, z + r], base: y, top: () => y + 3, noFloor: true })),
  ...[
    ...MIZBEACH_HAOLAH.karnos, MIZBEACH_HAOLAH.tapuach, ...KEVESH.tables, ...BEIS_HAMITBACHAYIM.tables, ...BEIS_HAMITBACHAYIM.nanasim,
    ...NORTH_GATE_SERVICE.tables, KIYOR, KIYOR.kano, KIYOR.muchni, ...ULAM_TABLES,
  ].map((item) => around(item as Item)),
];

// --- Oriented wall/tunnel helpers (aligned 1-to-1 with Herodian retaining walls) ------------

/** Oriented wall/floor box in frame `(origin, yaw)` where `+u` runs along wall and `+d` runs outward (+Z of Face). */
function orientedBox(
  origin: Point2,
  yaw: number,
  u0: number,
  u1: number,
  d0: number,
  d1: number,
  y0: number,
  y1: number,
  noFloor = true,
): Solid {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const ox = origin[0], oz = origin[1];
  const x00 = ox + u0 * cos + d0 * sin, z00 = oz - u0 * sin + d0 * cos;
  const x10 = ox + u1 * cos + d0 * sin, z10 = oz - u1 * sin + d0 * cos;
  const x11 = ox + u1 * cos + d1 * sin, z11 = oz - u1 * sin + d1 * cos;
  const x01 = ox + u0 * cos + d1 * sin, z01 = oz - u0 * sin + d1 * cos;
  return {
    x: [Math.min(x00, x10, x11, x01), Math.max(x00, x10, x11, x01)],
    z: [Math.min(z00, z10, z11, z01), Math.max(z00, z10, z11, z01)],
    base: y0,
    noFloor,
    top(x, z) {
      const dx = x - ox, dz = z - oz;
      const u = dx * cos - dz * sin;
      if (u < u0 || u > u1) return -Infinity;
      const d = dx * sin + dz * cos;
      if (d < d0 || d > d1) return -Infinity;
      return y1;
    },
  };
}

/** Oriented sloped floor in frame `(origin, yaw)`, sloping linearly along `u` or `d` from `(a, ya)` to `(b, yb)`. */
function orientedSlope(
  origin: Point2,
  yaw: number,
  u0: number,
  u1: number,
  d0: number,
  d1: number,
  axis: 'u' | 'd',
  a: number,
  b: number,
  ya: number,
  yb: number,
  base: number,
  noFloor = false,
): Solid {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const ox = origin[0], oz = origin[1];
  const x00 = ox + u0 * cos + d0 * sin, z00 = oz - u0 * sin + d0 * cos;
  const x10 = ox + u1 * cos + d0 * sin, z10 = oz - u1 * sin + d0 * cos;
  const x11 = ox + u1 * cos + d1 * sin, z11 = oz - u1 * sin + d1 * cos;
  const x01 = ox + u0 * cos + d1 * sin, z01 = oz - u0 * sin + d1 * cos;
  const lo = Math.min(ya, yb);
  const hi = Math.max(ya, yb);
  const span = b - a || 1;
  return {
    x: [Math.min(x00, x10, x11, x01), Math.max(x00, x10, x11, x01)],
    z: [Math.min(z00, z10, z11, z01), Math.max(z00, z10, z11, z01)],
    base,
    noFloor,
    top(x, z) {
      const dx = x - ox, dz = z - oz;
      const u = dx * cos - dz * sin;
      if (u < u0 || u > u1) return -Infinity;
      const d = dx * sin + dz * cos;
      if (d < d0 || d > d1) return -Infinity;
      const coord = axis === 'u' ? u : d;
      return THREE.MathUtils.clamp(ya + ((yb - ya) * (coord - a)) / span, lo, hi);
    },
  };
}

function projectOnEdge(a: Point2, b: Point2, p: Point2): number {
  const yaw = segmentBearing(a, b);
  return (p[0] - a[0]) * Math.cos(yaw) - (p[1] - a[1]) * Math.sin(yaw);
}

/** Build segmented oriented walls along CW perimeter edge `a -> b` (`+d` points INWARD). */
function edgeWallSolids(
  a: Point2,
  b: Point2,
  d0: number,
  d1: number,
  y0: number,
  y1: number,
  gaps: readonly (readonly [number, number])[] = [],
): Solid[] {
  const len = pointDist(a, b);
  const yaw = segmentBearing(a, b);
  const sorted = [...gaps].sort((p, q) => p[0] - q[0]);
  const out: Solid[] = [];
  let cur = 0;
  for (const [g0, g1] of sorted) {
    const s0 = Math.max(0, g0), s1 = Math.min(len, g1);
    if (s0 > cur + 0.1) out.push(orientedBox(a, yaw, cur, s0, d0, d1, y0, y1, true));
    cur = Math.max(cur, s1);
  }
  if (len > cur + 0.1) out.push(orientedBox(a, yaw, cur, len, d0, d1, y0, y1, true));
  return out;
}

// Shared Huldah tunnel parameters (exact match to `templeEras.ts` and `existingPlatform.ts`).
const SHENI_BAY_PITCH = 5.4 / AMAH;
const SHENI_ARCH_R = 2.2 / AMAH;
const SHENI_PORTAL_H = (5.2 + 2.2) / AMAH + 0.12;
const SHENI_HULDAH_SPECS = [
  {
    gate: HERODIAN_AMOS.doubleGate,
    arches: 2 as const,
    clearHalf: 0.5 * SHENI_BAY_PITCH + SHENI_ARCH_R,
  },
  {
    gate: HERODIAN_AMOS.tripleGate,
    arches: 3 as const,
    clearHalf: SHENI_BAY_PITCH + SHENI_ARCH_R,
  },
].map((spec) => ({ ...spec, interior: huldahLayout(false, spec.arches), steps: southernSteps('sheni', spec.arches, terrainHeightAt) }));
const SHENI_SILL_Y = huldahSill('sheni') / AMAH;

const SHENI_SHAFT_D = SHENI_HULDAH_SPECS[0]!.interior.shaft / AMAH;
const SHENI_EXIT_D = SHENI_HULDAH_SPECS[0]!.interior.exit / AMAH;
/** The hood of the exit covers the first 18.4 amos of the open well (`templeEras.ts`). */
const SHENI_HOOD_D = SHENI_SHAFT_D - 18.4;

const EXISTING_ESPLANADE_Y = LEVELS.approach; // -3.5 amos = -1.68 m
const EXISTING_ESPLANADE_BASE = (MOUNT_DECK.existing - 1.2) / AMAH; // -6.0 amos = -2.88 m
const EXISTING_WALL_THICK = 3.2 / AMAH;
const EXISTING_GATE_BOT_Y = huldahSill('existing') / AMAH;
const EXISTING_GATE_TOP_Y = EXISTING_GATE_BOT_Y + 8 / AMAH;
const { shaft: EXISTING_SHAFT, exit: EXISTING_EXIT } = huldahLayout(true, 2);
const EXISTING_SHAFT_D = EXISTING_SHAFT / AMAH;
const EXISTING_EXIT_D = EXISTING_EXIT / AMAH;
/** The hood of the exit covers the first 9.2 m of the open well (`existingPlatform.ts`). */
const EXISTING_HOOD_D = (EXISTING_SHAFT - 9.2) / AMAH;
const EXISTING_HULDAH_SPECS = [
  {
    gate: HERODIAN_AMOS.doubleGate,
    bays: 2 as const,
    clearHalf: (2.2 + 1.55) / AMAH,
  },
  {
    gate: HERODIAN_AMOS.tripleGate,
    bays: 3 as const,
    clearHalf: (4.4 + 1.55) / AMAH,
  },
].map((spec) => ({ ...spec, interior: huldahLayout(true, spec.bays), steps: southernSteps('existing', spec.bays, terrainHeightAt) }));

/** How far the net of the drawn hill replaces its smooth curve in front of a flight of the Southern Steps, and over how many metres it fades out. */
const DRAWN_HILL = { reach: 4, fade: 12 };
/**
 * The hillside in metres at a point of the world, for a walker. The hill is drawn as a net of large flat triangles, up to 2 m
 * off its smooth curve before the Southern Steps. Round the flights, where he steps from the stones on to the hill, he stands
 * on the net that is drawn at the present quality. `away` is the distance to the flight or to the paving before it, in metres.
 */
function hillBySteps(x: number, z: number, away: number): number {
  const smooth = terrainHeightAt(x, z);
  if (away >= DRAWN_HILL.reach + DRAWN_HILL.fade) return smooth;
  return THREE.MathUtils.lerp(drawnTerrainHeightAt(x, z), smooth, THREE.MathUtils.clamp((away - DRAWN_HILL.reach) / DRAWN_HILL.fade, 0, 1));
}

/**
 * The pilasters of the hood over the exit stairs of a Huldah Gate, in amos on the face of the gate: half their width, how far they stand out, and the
 * same for the plinth under each. The base course runs along the walls between them. `builders/templeEras.ts` draws the stonework from this.
 */
export const HULDAH_HOOD = {
  base: { out: 0.3, high: 1.1 },
  post: { half: 0.62, out: 0.42, wider: 0.16, plinthOut: 0.6, plinthHigh: 1.15 },
  portal: { half: 0.62, out: 0.46, wider: 0.18, plinthOut: 0.64, plinthHigh: 1.14 },
  /** The post at the end of each balustrade, and the plinth under it. */
  end: { long: 1.8, inner: 0.2, outer: 0.2, high: 4.02, plinth: { long: 1.92, inner: 0.24, outer: 0.32, high: 0.7 } },
} as const;
/** The middle of each pilaster, along the long sides, along the south gable, and beside the portal (on both sides of the axis). */
export function huldahHoodPosts(clear: number, outer: number, north: number, south: number): { sides: number[]; gable: number[]; portal: number } {
  const four = (from: number, to: number): number[] => Array.from({ length: 4 }, (_, i) => THREE.MathUtils.lerp(from + 0.75, to - 0.75, i / 3));
  return { sides: four(north, south), gable: four(-outer, outer), portal: (clear + 0.3 + outer) / 2 };
}
/** Those stones as blocks for the ground. `u` runs along the face of the gate and `d` out from it, and `high` is above the court. */
function huldahHoodStones(clear: number, outer: number, north: number, south: number, stairhead: number): { u: Span; d: Span; high: number }[] {
  const { base, post, portal, end } = HULDAH_HOOD;
  const { sides, gable, portal: beside } = huldahHoodPosts(clear, outer, north, south);
  const tall = 12;
  const stones: { u: Span; d: Span; high: number }[] = [{ u: [-outer - base.out, outer + base.out], d: [south, south + base.out], high: base.high }];
  const pilaster = (c: number, { half, out, wider, plinthOut, plinthHigh }: typeof post | typeof portal, at: (along: Span, out: number) => { u: Span; d: Span }): void => {
    stones.push({ ...at([c - half, c + half], out), high: tall }, { ...at([c - half - wider, c + half + wider], plinthOut), high: plinthHigh });
  };
  for (const u of gable) pilaster(u, post, (along, out) => ({ u: along, d: [south, south + out] }));
  for (const s of [-1, 1]) {
    const span = (from: number, to: number): Span => s < 0 ? [-to, -from] : [from, to];
    stones.push({ u: span(outer, outer + base.out), d: [north, south], high: base.high });
    for (const d of sides) pilaster(d, post, (along, out) => ({ u: span(outer, outer + out), d: along }));
    pilaster(s * beside, portal, (along, out) => ({ u: along, d: [north - out, north] }));
    for (const { long, inner, outer: past, high } of [end, end.plinth]) stones.push({ u: span(clear - inner, outer + past), d: [stairhead - long, stairhead], high });
  }
  return stones;
}

/** The distance in metres to the nearer flight of the Southern Steps, from a point in amos in the frame of the flights. */
function southernStepsAway(x: number, z: number, specs: typeof SHENI_HULDAH_SPECS | typeof EXISTING_HULDAH_SPECS): number {
  const cos = Math.cos(HERODIAN_WALLS_AMOS.southYaw), sin = Math.sin(HERODIAN_WALLS_AMOS.southYaw);
  return Math.min(...specs.map(({ gate, steps }) => {
    const dx = (x - gate[0]) * AMAH, dz = (z - gate[1]) * AMAH;
    const u = dx * cos - dz * sin, d = dx * sin + dz * cos;
    return Math.hypot(Math.max(0, Math.abs(u) - steps.width / 2 - (steps.cheek?.wide ?? 0)), Math.max(0, -d, d - steps.last));
  }));
}

/** The free camera stays this far under the vault of a Chuldah tunnel, in metres: clear of the ribs and of the near plane. */
const VAULT_CLEARANCE = 0.55;

/**
 * Query whether `(xAmos, zAmos)` lies inside a navigable Huldah tunnel (and whether it's in the open exit stairwell).
 * `ceilingAmos` is the underside of the vault there, and is infinite before the gate and in the open stairwell.
 */
function huldahTunnelInfo(
  xAmos: number,
  zAmos: number,
  era: TempleEraId,
  existingPlatformOn: boolean,
): { floorAmos: number; ceilingAmos: number; openShaft: boolean } | null {
  const yaw = HERODIAN_WALLS_AMOS.southYaw;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const specs = era === 'bayis_sheni' ? SHENI_HULDAH_SPECS
    : era === 'bayis_shlishi' && existingPlatformOn ? EXISTING_HULDAH_SPECS : [];
  const portalLimit = era === 'bayis_sheni' ? 2.2 * AMAH : 3.5;
  for (const { gate, interior } of specs) {
    const dx = xAmos - gate[0], dz = zAmos - gate[1];
    const u = (dx * cos - dz * sin) * AMAH;
    const d = (dx * sin + dz * cos) * AMAH;
    if (Math.abs(u) > interior.half + 0.24 || d < interior.exit - 0.24 || d > portalLimit) continue;
    const ceiling = huldahCeiling(interior, THREE.MathUtils.clamp(u, -interior.half, interior.half), d);
    return { floorAmos: interior.floor(d) / AMAH, ceilingAmos: ceiling / AMAH, openShaft: d <= interior.shaft + 0.08 };
  }
  return null;
}

/** The landing before a Chuldah gate, the treads of the Southern Steps and their parapets, exactly as the builders lay them. */
function southernStepSolids(gate: Point2, yaw: number, steps: ReturnType<typeof southernSteps>, from = 0.1): Solid[] {
  const half = steps.width / AMAH / 2;
  const base = Math.min(steps.base(steps.start), steps.base(steps.end), steps.base(steps.last)) / AMAH;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const strip = (u0: number, u1: number, end: number, rise: number): Solid => {
    const solid = orientedBox(gate, yaw, u0, u1, from, end / AMAH, base, steps.landing / AMAH + rise, rise > 0);
    solid.tread = rise === 0;
    const inside = solid.top;
    solid.top = (x, z) => inside(x, z) === -Infinity ? -Infinity
      : steps.floor(((x - gate[0]) * sin + (z - gate[1]) * cos) * AMAH) / AMAH + rise;
    return solid;
  };
  const { cheek } = steps;
  return [strip(-half, half, steps.last, 0), ...(cheek ? [-1, 1].map((s) => {
    const outer = s * (half + cheek.wide / AMAH);
    return strip(Math.min(s * half, outer), Math.max(s * half, outer), steps.end, cheek.rise / AMAH);
  }) : [])];
}

/**
 * The Great Street under the Western Wall of Herod's Mount, with the stairs to Barclay's and Warren's Gates, exactly as the
 * builders lay them. Each stretch is one solid: the carriageway lies a little lower than the sidewalks on both sides.
 */
function westernStreetSolids(): Solid[] {
  const { robinson, bend } = HERODIAN_AMOS;
  const [low, up] = [HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI, HERODIAN_WALLS_AMOS.westUpperYaw + Math.PI];
  const { east, west, sidewalk, carriageway, curb, curbWidth, wilson, wilsonNorth, north } = GREAT_STREET;
  const along = (origin: Point2, yaw: number, from: number, { u0, u1, y, end }: Pick<StreetRun, 'u0' | 'u1' | 'y' | 'end'>): Solid => {
    const solid = orientedBox(origin, yaw, u0, u1, from, end, y - 12, y, false);
    solid.tread = true;
    const inside = solid.top;
    solid.top = (x, z) => {
      if (inside(x, z) === -Infinity) return -Infinity;
      const d = (x - origin[0]) * Math.sin(yaw) + (z - origin[1]) * Math.cos(yaw);
      if (d >= east && d <= west) return y + carriageway;
      return y + (d >= east - curbWidth && d <= west + curbWidth ? curb : sidewalk);
    };
    return solid;
  };
  const runs = lowerStreetRuns(terrainHeightAt).reduce<StreetRun[]>((merged, run) => {
    const prev = merged.at(-1);
    if (prev && prev.y === run.y && prev.end === run.end) prev.u1 = run.u1;
    else merged.push({ ...run });
    return merged;
  }, []);
  const stairs = (['barclay', 'warren'] as const).flatMap((gate) => {
    const { at, yaw, half, landing, foot, treads, wall, inner, outer, parapet } = westernGateStair(gate, terrainHeightAt);
    const end = treads.at(-1)!.u0;
    const box = (u0: number, u1: number, d0: number, d1: number, rise: number): Solid => {
      const solid = orientedBox(at, yaw, u0, u1, d0, d1, foot - 4, landing + rise, rise > 0);
      solid.tread = rise === 0;
      const inside = solid.top;
      solid.top = (x, z) => {
        if (inside(x, z) === -Infinity) return -Infinity;
        const u = (x - at[0]) * Math.cos(yaw) - (z - at[1]) * Math.sin(yaw);
        const step = u >= -half ? -1 : Math.min(treads.length - 1, Math.floor((-half - u) / (treads[0]!.u1 - treads[0]!.u0)));
        return (step < 0 ? landing : treads[step]!.y) + rise;
      };
      return solid;
    };
    return [box(end, half, wall, inner, 0), box(end, half, inner, outer, parapet), box(half, half + 1.1, wall, outer, parapet)];
  });
  return [
    ...runs.map((run) => along(robinson, low, 0.2, run)),
    along(robinson, low, 0.2, { u0: wilsonNorth, u1: north, y: wilson, end: 29.6 }),
    ...upperStreetRuns(terrainHeightAt).map((run) => along(bend, up, 0.25, run)),
    ...stairs,
  ];
}

/** Shared surveyed tunnel volumes. Rendering and movement use the same treads and pier bounds. */
function huldahInteriorSolids(
  gate: Point2, yaw: number, layout: ReturnType<typeof huldahLayout>,
): Solid[] {
  const { half, start, shaft, exit, hallY, deckBase } = layout;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const depth = (x: number, z: number): number => ((x - gate[0]) * sin + (z - gate[1]) * cos) * AMAH;
  const floor = orientedBox(gate, yaw, -half / AMAH, half / AMAH, exit / AMAH, start / AMAH + 0.1, (hallY - 0.75) / AMAH, hallY / AMAH, false);
  const column = huldahColumn(layout);
  const solids = [floor, ...[...layout.pillars, ...(column ? [column] : [])].map(({ u0, u1, d0, d1, y0, y1 }) =>
    orientedBox(gate, yaw, u0 / AMAH, u1 / AMAH, d0 / AMAH, d1 / AMAH, y0 / AMAH, y1 / AMAH, true))];
  const hasFloor = floor.top;
  floor.tread = true;
  floor.top = (x, z) => hasFloor(x, z) === -Infinity ? -Infinity : layout.floor(depth(x, z)) / AMAH;
  // Split the shallow overhead solid into longitudinal slices with a conservative lower
  // bound. Shorter slices on the ascent preserve headroom as the floor rises.
  const ys = new Set([start, layout.middle, layout.hallEnd, layout.climb, shaft]);
  for (let i = 0; i <= layout.flightBays; i++) ys.add(layout.bayEdge(i));
  const borders = [...ys].sort((a, b) => a - b);
  for (let i = 1; i < borders.length; i++) {
    const d0 = borders[i - 1]!, d1 = borders[i]!;
    const hall = d0 >= layout.hallEnd;
    const divisions = hall ? (layout.bays === 2 ? 5 : 1)
      : Math.max(1, Math.ceil((layout.profile(d0) - layout.profile(d1)) / 0.63));
    // Approximate the arch in narrow lateral strips so the camera can see into the crowns.
    const edges = hall ? layout.hallEdges : layout.lanes;
    for (let lane = 1; lane < edges.length; lane++) {
      const left = edges[lane - 1]!, right = edges[lane]!;
      const strips = 6;
      for (let j = 0; j < strips; j++) {
        const u0 = THREE.MathUtils.lerp(left, right, j / strips);
        const u1 = THREE.MathUtils.lerp(left, right, (j + 1) / strips);
        for (let k = 0; k < divisions; k++) {
          const z0 = THREE.MathUtils.lerp(d0, d1, k / divisions);
          const z1 = THREE.MathUtils.lerp(d0, d1, (k + 1) / divisions);
          const height = Math.min(
            huldahCeiling(layout, u0, z0 + 0.0001), huldahCeiling(layout, u1, z0 + 0.0001),
            huldahCeiling(layout, u0, z1 - 0.0001), huldahCeiling(layout, u1, z1 - 0.0001),
          );
          const bottom = (height - 0.18) / AMAH;
          solids.push(orientedBox(gate, yaw, u0 / AMAH, u1 / AMAH, z0 / AMAH, z1 / AMAH, bottom, Math.max(deckBase / AMAH, bottom + 0.5), true));
        }
      }
    }
  }
  return solids;
}

/**
 * Walkable ground, retaining walls, Kotel Plaza, Wilson's Bridge, Robinson's Arch, and continuous
 * navigable Double & Triple Huldah Tunnels for Bayis Shlishi's Existing Herodian Platform (`existingPlatform.ts`).
 */
function buildExistingPlatformGround(): readonly Solid[] {
  const { nw, ne, se, sw, bend, perimeter, wilson, robinson } = HERODIAN_AMOS;
  const southYaw = HERODIAN_WALLS_AMOS.southYaw;
  const cosS = Math.cos(southYaw), sinS = Math.sin(southYaw);
  const foundation = HERODIAN_SURVEY.foundationAmos;
  const solids: Solid[] = [];

  // 1. Herodian Esplanade Deck at y = -3.5 amos (-1.68 m) with base = -6.0 amos (-2.88 m) and open Huldah exit cutouts!
  const inExitHole = (x: number, z: number): boolean => {
    for (const spec of EXISTING_HULDAH_SPECS) {
      const dx = x - spec.gate[0], dz = z - spec.gate[1];
      const u = dx * cosS - dz * sinS;
      if (Math.abs(u) > spec.clearHalf) continue;
      const d = dx * sinS + dz * cosS;
      if (d >= EXISTING_EXIT_D - 0.08 && d <= EXISTING_SHAFT_D + 0.08) return true;
    }
    return false;
  };
  solids.push({
    x: [-364, 290],
    z: [-502, 520],
    base: EXISTING_ESPLANADE_BASE,
    top: (x, z) => (pointInPolygon(x, z, perimeter) && !inExitHole(x, z) ? EXISTING_ESPLANADE_Y : -Infinity),
  });

  // 2. Perimeter Parapet along all 5 Herodian walls (with openings at Wilson's Arch on BOTH sw->bend & bend->nw, Robinson's Arch, East Gate & East Stream)
  const uWilson = projectOnEdge(sw, bend, wilson);
  const uWilsonUp = projectOnEdge(bend, nw, wilson);
  const uRobinson = projectOnEdge(sw, bend, robinson);
  const uEastGate = projectOnEdge(ne, se, HERODIAN_AMOS.shushan);
  const uStream = projectOnEdge(ne, se, [HERODIAN_AMOS.shushan[0] - 0.19 / AMAH, 10.26]);
  const parapetTop = EXISTING_ESPLANADE_Y + 1.62 / AMAH;
  const parapetThick = (3.2 * 0.48) / AMAH;
  const uBarclayParapet = 82.0 / AMAH;
  solids.push(
    ...edgeWallSolids(nw, ne, -0.1, parapetThick, EXISTING_ESPLANADE_Y, parapetTop),
    ...edgeWallSolids(ne, se, -0.1, parapetThick, EXISTING_ESPLANADE_Y, parapetTop, [
      [uEastGate - 3.1 / AMAH, uEastGate + 3.1 / AMAH],
      [uStream - 1.25 / AMAH, uStream + 1.25 / AMAH],
    ]),
    ...edgeWallSolids(se, sw, -0.1, parapetThick, EXISTING_ESPLANADE_Y, parapetTop),
    ...edgeWallSolids(sw, bend, -0.1, parapetThick, EXISTING_ESPLANADE_Y, parapetTop, [
      [uRobinson - 6.5 / AMAH, uRobinson + 6.5 / AMAH],
      [uBarclayParapet - 2.4 / AMAH, uBarclayParapet + 2.4 / AMAH],
      [uWilson - 7.5 / AMAH, uWilson + 7.5 / AMAH],
    ]),
    ...edgeWallSolids(bend, nw, -0.1, parapetThick, EXISTING_ESPLANADE_Y, parapetTop, [
      [0, uWilsonUp + 7.5 / AMAH],
    ]),
  );

  // 3. Solid Subterranean Retaining-Wall Skirts below ESPLANADE_Y with clean open portals at Double & Triple Gates
  solids.push(
    ...edgeWallSolids(nw, ne, 0, EXISTING_WALL_THICK, foundation, EXISTING_ESPLANADE_Y),
    ...edgeWallSolids(ne, se, 0, EXISTING_WALL_THICK, foundation, EXISTING_ESPLANADE_Y),
    ...edgeWallSolids(sw, bend, 0, EXISTING_WALL_THICK, foundation, EXISTING_ESPLANADE_Y),
    ...edgeWallSolids(bend, nw, 0, EXISTING_WALL_THICK, foundation, EXISTING_ESPLANADE_Y),
  );
  // Southern retaining wall (`sw -> se`, inward = `-d ∈ [-WALL_THICK, 0]`) split around Double & Triple Gate mouths
  const southGaps = EXISTING_HULDAH_SPECS.map((sp) => {
    const u = projectOnEdge(sw, se, sp.gate);
    return [u - sp.clearHalf, u + sp.clearHalf] as const;
  });
  solids.push(...edgeWallSolids(sw, se, -EXISTING_WALL_THICK, 0, foundation, EXISTING_ESPLANADE_Y, southGaps));
  // Retaining wall lintels ABOVE Double & Triple Gate mouths (`gateTopY..esplanadeY`) + sill below `gateBotY`
  for (const [g0, g1] of southGaps) {
    solids.push(
      orientedBox(sw, southYaw, g0, g1, -EXISTING_WALL_THICK, 0, EXISTING_GATE_TOP_Y, EXISTING_ESPLANADE_Y, true),
      orientedBox(sw, southYaw, g0, g1, -EXISTING_WALL_THICK, 0, foundation, EXISTING_GATE_BOT_Y - 0.1, true),
    );
  }

  // 4. Excavated Two-Tier Kotel Prayer Plaza (-18.8 m Lower Prayer Plaza + -16.4 m Upper Western Terrace),
  //    discrete terrace steps, Jewish Quarter stairways, Mughrabi Ascent Bridge (with solid piers & parapets),
  //    Kotel-to-Wilson 54 discrete steps, and Wilson's Arch underpass — derived 1-to-1 from `getExistingPlatformWalkLayout()`.
  const wl = getExistingPlatformWalkLayout();
  const westLowYaw = segmentBearing(sw, bend);
  const kotelY = wl.kotelPlazaY / AMAH;
  const kotelUpperY = wl.kotelUpperY / AMAH;
  const uBarclay = wl.uBarclay / AMAH;
  solids.push(
    // Lower Prayer Plaza (-18.8 m) + Wilson's Arch underpass floor (-18.8 m)
    orientedBox(sw, westLowYaw, uRobinson + 14 / AMAH, uWilson - 10 / AMAH, -30.5 / AMAH, -0.1, kotelY - 1.5, kotelY, false),
    orientedBox(sw, westLowYaw, uWilson - 10.2 / AMAH, uWilson + 6.9 / AMAH, -20.5 / AMAH, -0.1, kotelY - 1.5, kotelY, false),
    // Upper Western Plaza Terrace (-16.4 m)
    { ...orientedBox(sw, westLowYaw, uRobinson + 14 / AMAH, uWilson - 10 / AMAH, -46.2 / AMAH, -33.5 / AMAH, kotelY - 1.5, kotelUpperY, false), tread: true },
  );
  // Broad 8-step ceremonial terrace (exact discrete treads matching existingPlatform.ts)
  for (const st of wl.terraceSteps) {
    solids.push({ ...orientedBox(sw, westLowYaw, st.u0 / AMAH, st.u1 / AMAH, st.c0 / AMAH, st.c1 / AMAH, kotelY - 1.5, st.topY / AMAH, false), tread: true });
  }
  // West parapet split cleanly around both Jewish Quarter entrance stairways & exact discrete treads
  const jqStairBays = wl.jqBays;
  let jqCursor = uRobinson + 14 / AMAH;
  for (const bay of jqStairBays) {
    const s0 = bay.s0 / AMAH;
    const s1 = bay.s1 / AMAH;
    const jqTopY = bay.jqTopY / AMAH;
    const jqWestC = bay.jqWestC / AMAH;
    const jqEastC = bay.jqEastC / AMAH;
    const landingC0 = bay.landingC0 / AMAH;
    if (s0 - 0.85 / AMAH > jqCursor + 0.2 / AMAH) {
      solids.push(orientedBox(sw, westLowYaw, jqCursor, s0 - 0.85 / AMAH, -47.4 / AMAH, -46.2 / AMAH, foundation, kotelUpperY + 1.15 / AMAH, true));
    }
    // Solid structural soffit core strictly 0.45 m below the exact discrete treads + sloped cheek parapets (noFloor: true)
    solids.push(
      orientedSlope(sw, westLowYaw, s0, s1, jqWestC, jqEastC + 0.1 / AMAH, 'd', jqWestC, jqEastC, jqTopY - 0.45 / AMAH, kotelUpperY - 0.45 / AMAH, kotelY - 1.5, true),
      orientedSlope(sw, westLowYaw, s0 - 0.85 / AMAH, s0, jqWestC, jqEastC, 'd', jqWestC, jqEastC, jqTopY + 1.15 / AMAH, kotelUpperY + 1.15 / AMAH, kotelY - 1.5, true),
      orientedSlope(sw, westLowYaw, s1, s1 + 0.85 / AMAH, jqWestC, jqEastC, 'd', jqWestC, jqEastC, jqTopY + 1.15 / AMAH, kotelUpperY + 1.15 / AMAH, kotelY - 1.5, true),
    );
    for (const st of bay.steps) {
      solids.push(
        { ...orientedBox(sw, westLowYaw, s0, s1, st.c0 / AMAH, st.c1 / AMAH, kotelY - 1.5, st.topY / AMAH, false), tread: true },
        orientedBox(sw, westLowYaw, s0 - 0.85 / AMAH, s0, st.c0 / AMAH, st.c1 / AMAH, kotelY - 1.5, (st.topY + 1.15) / AMAH, true),
        orientedBox(sw, westLowYaw, s1, s1 + 0.85 / AMAH, st.c0 / AMAH, st.c1 / AMAH, kotelY - 1.5, (st.topY + 1.15) / AMAH, true),
      );
    }
    solids.push(
      { ...orientedBox(sw, westLowYaw, s0 - 0.85 / AMAH, s1 + 0.85 / AMAH, landingC0, jqWestC, kotelY - 1.5, jqTopY, false), tread: true },
    );
    jqCursor = s1 + 0.85 / AMAH;
  }
  if (uWilson - 10 / AMAH > jqCursor + 0.2 / AMAH) {
    solids.push(orientedBox(sw, westLowYaw, jqCursor, uWilson - 10 / AMAH, -47.4 / AMAH, -46.2 / AMAH, foundation, kotelUpperY + 1.15 / AMAH, true));
  }
  // Mughrabi Ascent Bridge: walkable balcony, Leg 1, mid-landing, Leg 2, entry apron + ALL solid piers & parapets
  const mg = wl.mughrabi;
  const mgMidY = mg.mgMidY / AMAH;
  const mgU0 = mg.mgU0 / AMAH;
  const mgU1 = mg.mgU1 / AMAH;
  const mgLeg1C0 = mg.mgLeg1C0 / AMAH;
  const mgLeg1C1 = mg.mgLeg1C1 / AMAH;
  const mgLandC0 = mg.mgLandC0 / AMAH;
  const mgLandC1 = mg.mgLandC1 / AMAH;
  const mgLandU0 = mg.mgLandU0 / AMAH;
  const mgLandU1 = mg.mgLandU1 / AMAH;
  const mgLeg2U0 = mg.mgLeg2U0 / AMAH;
  const mgLeg2U1 = mg.mgLeg2U1 / AMAH;
  const mgRampOff = mg.rampOffsetY / AMAH;
  solids.push(
    // Mughrabi Gate arch jambs & open-pinned dark-cedar double door leaves (exact match with existingPlatform.ts)
    orientedBox(sw, westLowYaw, uBarclay - 3.55 / AMAH, uBarclay - mg.mgHW / AMAH, -0.48 / AMAH, 1.95 / AMAH, EXISTING_ESPLANADE_Y, EXISTING_ESPLANADE_Y + 3.85 / AMAH, true),
    orientedBox(sw, westLowYaw, uBarclay + mg.mgHW / AMAH, uBarclay + 3.55 / AMAH, -0.48 / AMAH, 1.95 / AMAH, EXISTING_ESPLANADE_Y, EXISTING_ESPLANADE_Y + 3.85 / AMAH, true),
    orientedBox(sw, westLowYaw, uBarclay - (mg.mgHW - 0.11 + 0.11) / AMAH, uBarclay - (mg.mgHW - 0.11 - 0.11) / AMAH, 0.20 / AMAH, 1.85 / AMAH, EXISTING_ESPLANADE_Y, EXISTING_ESPLANADE_Y + 2.60 / AMAH, true),
    orientedBox(sw, westLowYaw, uBarclay + (mg.mgHW - 0.11 - 0.11) / AMAH, uBarclay + (mg.mgHW - 0.11 + 0.11) / AMAH, 0.20 / AMAH, 1.85 / AMAH, EXISTING_ESPLANADE_Y, EXISTING_ESPLANADE_Y + 2.60 / AMAH, true),
    // Balcony deck + flanking parapets
    orientedBox(sw, westLowYaw, uBarclay - 2.4 / AMAH, uBarclay + 2.4 / AMAH, mgLeg1C0, 0.2 / AMAH, (wl.esplanadeY - 0.95) / AMAH, mg.balconyTopY / AMAH, false),
    orientedBox(sw, westLowYaw, uBarclay - 2.65 / AMAH, uBarclay - 2.15 / AMAH, mgLeg1C0, -0.4 / AMAH, EXISTING_ESPLANADE_Y, EXISTING_ESPLANADE_Y + 1.05 / AMAH, true),
    orientedBox(sw, westLowYaw, uBarclay + 2.15 / AMAH, uBarclay + 2.65 / AMAH, mgLeg1C0, -0.4 / AMAH, EXISTING_ESPLANADE_Y, EXISTING_ESPLANADE_Y + 1.05 / AMAH, true),
    // Leg 1 sloped deck + flanking parapets (base stays elevated above plaza so walkers pass freely between piers)
    orientedSlope(sw, westLowYaw, mgU0, mgU1, mgLeg1C1, mgLeg1C0, 'd', mgLeg1C1, mgLeg1C0, mgMidY + mgRampOff, EXISTING_ESPLANADE_Y + mgRampOff, mgMidY - 0.78 / AMAH),
    orientedSlope(sw, westLowYaw, mgU0 - 0.48 / AMAH, mgU0, mgLeg1C1, mgLeg1C0, 'd', mgLeg1C1, mgLeg1C0, mgMidY + 1.21 / AMAH, EXISTING_ESPLANADE_Y + 1.21 / AMAH, mgMidY - 0.04 / AMAH, true),
    orientedSlope(sw, westLowYaw, mgU1, mgU1 + 0.48 / AMAH, mgLeg1C1, mgLeg1C0, 'd', mgLeg1C1, mgLeg1C0, mgMidY + 1.21 / AMAH, EXISTING_ESPLANADE_Y + 1.21 / AMAH, mgMidY - 0.04 / AMAH, true),
    // Mid-landing solid masonry tower + west & north parapets
    orientedBox(sw, westLowYaw, mgLandU0, mgLandU1, mgLandC0, mgLandC1, kotelY - 1.5, mgMidY + mgRampOff, false),
    orientedBox(sw, westLowYaw, mgLandU0, mgLandU1, mgLandC0, mgLandC0 + 0.48 / AMAH, mgMidY, mgMidY + 1.21 / AMAH, true),
    orientedBox(sw, westLowYaw, mgLandU1 - 0.48 / AMAH, mgLandU1, mgLandC0 + 0.48 / AMAH, mgLandC1, mgMidY, mgMidY + 1.21 / AMAH, true),
    // Leg 2 sloped deck + flanking parapets + intermediate pier + flush entry apron & wing-walls
    orientedSlope(sw, westLowYaw, mgLeg2U0, mgLeg2U1, mgLandC0 + 0.48 / AMAH, mgLandC1 - 0.48 / AMAH, 'u', mgLeg2U0, mgLeg2U1, kotelY + mgRampOff, mgMidY + mgRampOff, kotelY - 1.5),
    orientedSlope(sw, westLowYaw, mgLeg2U0, mgLeg2U1, mgLandC0, mgLandC0 + 0.48 / AMAH, 'u', mgLeg2U0, mgLeg2U1, kotelY + 1.21 / AMAH, mgMidY + 1.21 / AMAH, kotelY - 0.05 / AMAH, true),
    orientedSlope(sw, westLowYaw, mgLeg2U0, mgLeg2U1, mgLandC1 - 0.48 / AMAH, mgLandC1, 'u', mgLeg2U0, mgLeg2U1, kotelY + 1.21 / AMAH, mgMidY + 1.21 / AMAH, kotelY - 0.05 / AMAH, true),
    orientedBox(sw, westLowYaw, (mg.leg2MidU - 0.95) / AMAH, (mg.leg2MidU + 0.95) / AMAH, mgLandC0 - 0.12 / AMAH, mgLandC1 + 0.12 / AMAH, kotelY - 1.5, (mg.leg2MidY - 0.62) / AMAH, true),
    orientedBox(sw, westLowYaw, (mg.mgLeg2U0 - 4.2) / AMAH, (mg.mgLeg2U0 + 0.25) / AMAH, mgLandC0 - 0.6 / AMAH, mgLandC1 + 0.6 / AMAH, kotelY - 1.5, mg.apronTopY / AMAH, false),
    orientedBox(sw, westLowYaw, (mg.mgLeg2U0 - 0.45) / AMAH, (mg.mgLeg2U0 + 0.25) / AMAH, mgLandC0 - 0.15 / AMAH, mgLandC0 + 0.55 / AMAH, kotelY, kotelY + 1.05 / AMAH, true),
    orientedBox(sw, westLowYaw, (mg.mgLeg2U0 - 0.45) / AMAH, (mg.mgLeg2U0 + 0.25) / AMAH, mgLandC1 - 0.55 / AMAH, mgLandC1 + 0.15 / AMAH, kotelY, kotelY + 1.05 / AMAH, true),
  );
  // Both grounded Leg-1 masonry support piers (solid obstacles at plaza level!)
  for (const pier of mg.leg1Piers) {
    solids.push(
      orientedBox(sw, westLowYaw, (mg.mgU0 - 0.62) / AMAH, (mg.mgU1 + 0.62) / AMAH, (pier.c - 0.92) / AMAH, (pier.c + 0.92) / AMAH, kotelY - 1.5, (pier.deckY - 0.62) / AMAH, true),
    );
  }
  // South parapet split around Dung Gate opening (c = -29.8..-21.0 m), flanking piers & southern approach apron
  solids.push(
    orientedBox(sw, westLowYaw, uRobinson + 14 / AMAH, uRobinson + 15.2 / AMAH, -47.4 / AMAH, -30.8 / AMAH, foundation, kotelUpperY + 1.15 / AMAH, true),
    orientedBox(sw, westLowYaw, uRobinson + 14 / AMAH, uRobinson + 15.2 / AMAH, -20.0 / AMAH, -0.1, foundation, kotelY + 1.15 / AMAH, true),
    orientedBox(sw, westLowYaw, uRobinson + 13.7 / AMAH, uRobinson + 15.5 / AMAH, -30.8 / AMAH, -29.8 / AMAH, kotelY, kotelY + 2.75 / AMAH, true),
    orientedBox(sw, westLowYaw, uRobinson + 13.7 / AMAH, uRobinson + 15.5 / AMAH, -21.0 / AMAH, -20.0 / AMAH, kotelY, kotelY + 2.75 / AMAH, true),
    orientedBox(sw, westLowYaw, uRobinson + 5.0 / AMAH, uRobinson + 14.0 / AMAH, -30.2 / AMAH, -20.6 / AMAH, kotelY - 1.5, kotelY, false),
  );
  // Kotel-to-Wilson 54 discrete steps & west cheek parapet (exact 1-to-1 match with existingPlatform.ts)
  const kw = wl.kotelToWilson;
  for (const st of kw.steps) {
    solids.push(
      { ...orientedBox(sw, westLowYaw, st.su0 / AMAH, st.su1 / AMAH, kw.c0 / AMAH, kw.c1 / AMAH, st.soffit / AMAH, st.topY / AMAH, false), tread: true },
      orientedBox(sw, westLowYaw, st.su0 / AMAH, st.su1 / AMAH, kw.cheekC0 / AMAH, kw.cheekC1 / AMAH, st.soffit / AMAH, (st.topY + 1.15) / AMAH, true),
    );
  }
  // Landing joining stair head to Wilson's Bridge south deck edge (`deckSouth = bridgeZ + bridgeHalfW + 0.8`, leaving bridge roadway unobstructed & underpass open underneath!)
  const landNorthU = wl.uWilson - (wl.wilson.bridgeHalfW + 0.8);
  solids.push(
    { ...orientedBox(sw, westLowYaw, kw.topU / AMAH, (landNorthU + 1.0) / AMAH, kw.c0 / AMAH, 0.2 / AMAH, (wl.esplanadeY - 1.3) / AMAH, EXISTING_ESPLANADE_Y, false), tread: true },
    orientedBox(sw, westLowYaw, kw.topU / AMAH, landNorthU / AMAH, kw.cheekC0 / AMAH, kw.cheekC1 / AMAH, (wl.esplanadeY - 1.3) / AMAH, EXISTING_ESPLANADE_Y + 1.15 / AMAH, true),
  );

  // 5. Wilson's Arch solid east & west piers, main bridge deck & parapets, and exact Street of the Chain descending viaduct
  const wSpec = wl.wilson;
  const bridgeEndX = wSpec.bridgeEndX / AMAH;
  const bridgeStartX = wSpec.bridgeStartX / AMAH;
  const bridgeHalfW = wSpec.bridgeHalfW / AMAH;
  const bridgeZ = wSpec.bridgeZ / AMAH;
  const deckBase = (wSpec.bridgeDeckY - 1.3) / AMAH;
  const archHalfZ = wSpec.archWidthHalf / AMAH;
  solids.push(
    // Solid east & west Wilson's Arch piers (leaving open 13 m arch bay x ∈ [westPierX1, eastPierX0] walkable!)
    body(wSpec.eastPierX0 / AMAH, wSpec.eastPierX1 / AMAH, bridgeZ - archHalfZ, bridgeZ + archHalfZ, kotelY - 1.5, deckBase),
    body(wSpec.westPierX0 / AMAH, wSpec.westPierX1 / AMAH, bridgeZ - archHalfZ, bridgeZ + archHalfZ, kotelY - 1.5, deckBase),
    // Chain Gate arch jambs & open-pinned dark-cedar double door leaves (exact match with existingPlatform.ts)
    body(wilson[0] - 0.5 / AMAH, wilson[0] + 1.7 / AMAH, bridgeZ - 6.8 / AMAH, bridgeZ - 5.2 / AMAH, EXISTING_ESPLANADE_Y, EXISTING_ESPLANADE_Y + 4.5 / AMAH),
    body(wilson[0] - 0.5 / AMAH, wilson[0] + 1.7 / AMAH, bridgeZ + 5.2 / AMAH, bridgeZ + 6.8 / AMAH, EXISTING_ESPLANADE_Y, EXISTING_ESPLANADE_Y + 4.5 / AMAH),
    body(wilson[0] - 0.25 / AMAH, wilson[0] + 1.45 / AMAH, bridgeZ - 5.24 / AMAH, bridgeZ - 4.96 / AMAH, EXISTING_ESPLANADE_Y, EXISTING_ESPLANADE_Y + 3.85 / AMAH),
    body(wilson[0] - 0.25 / AMAH, wilson[0] + 1.45 / AMAH, bridgeZ + 4.96 / AMAH, bridgeZ + 5.24 / AMAH, EXISTING_ESPLANADE_Y, EXISTING_ESPLANADE_Y + 3.85 / AMAH),
    // Main Wilson's Bridge deck + parapets (south parapet opens where Kotel stairs landing joins!)
    { x: [bridgeEndX, bridgeStartX + 3.2 / AMAH], z: [bridgeZ - bridgeHalfW, bridgeZ + bridgeHalfW], base: deckBase, top: () => EXISTING_ESPLANADE_Y },
    body(bridgeEndX, wilson[0] - 14.0 / AMAH, bridgeZ + bridgeHalfW, bridgeZ + bridgeHalfW + 0.8 / AMAH, EXISTING_ESPLANADE_Y - 1, EXISTING_ESPLANADE_Y + 1.25 / AMAH),
    body(wilson[0] - 1.2 / AMAH, bridgeStartX, bridgeZ + bridgeHalfW, bridgeZ + bridgeHalfW + 0.8 / AMAH, EXISTING_ESPLANADE_Y - 1, EXISTING_ESPLANADE_Y + 1.25 / AMAH),
    body(bridgeEndX, bridgeStartX, bridgeZ - bridgeHalfW - 0.8 / AMAH, bridgeZ - bridgeHalfW, EXISTING_ESPLANADE_Y - 1, EXISTING_ESPLANADE_Y + 1.25 / AMAH),
    // Street of the Chain level western landing + parapets
    { x: [wSpec.wLandEndX / AMAH, bridgeEndX], z: [bridgeZ - bridgeHalfW - 0.05 / AMAH, bridgeZ + bridgeHalfW + 0.05 / AMAH], base: deckBase, top: () => wSpec.wLandingTopY / AMAH, tread: true },
    body(wSpec.wLandEndX / AMAH, bridgeEndX, bridgeZ + bridgeHalfW, bridgeZ + bridgeHalfW + 0.8 / AMAH, deckBase, EXISTING_ESPLANADE_Y + 1.25 / AMAH),
    body(wSpec.wLandEndX / AMAH, bridgeEndX, bridgeZ - bridgeHalfW - 0.8 / AMAH, bridgeZ - bridgeHalfW, deckBase, EXISTING_ESPLANADE_Y + 1.25 / AMAH),
  );
  // Street of the Chain discrete descending viaduct treads & stepped cheek parapets (exact 1-to-1 with existingPlatform.ts)
  for (const st of wSpec.chainSteps) {
    const x0 = st.x0 / AMAH;
    const x1 = st.x1 / AMAH;
    const bY = st.soffit / AMAH;
    const topY = st.topY / AMAH;
    const cheekTopY = (st.sy + 1.30) / AMAH;
    solids.push(
      { x: [x0, x1], z: [bridgeZ - bridgeHalfW - 0.05 / AMAH, bridgeZ + bridgeHalfW + 0.05 / AMAH], base: bY, top: () => topY, tread: true },
      body(x0, x1, bridgeZ + bridgeHalfW, bridgeZ + bridgeHalfW + 0.8 / AMAH, bY, cheekTopY),
      body(x0, x1, bridgeZ - bridgeHalfW - 0.8 / AMAH, bridgeZ - bridgeHalfW, bY, cheekTopY),
    );
  }
  // Street of the Chain grounded western apron meeting the hillside grade cleanly
  solids.push({
    x: [(wSpec.wFinalX - 3.65) / AMAH, wSpec.wFinalX / AMAH],
    z: [bridgeZ - bridgeHalfW - 0.7 / AMAH, bridgeZ + bridgeHalfW + 0.7 / AMAH],
    base: (wSpec.wApronG - 3.2) / AMAH,
    top: () => wSpec.wApronTopY / AMAH,
  });

  // 6. Robinson's Arch vaulted landing & descending southern staircase from the western pier
  const robLandY = (MOUNT_DECK.existing - 0.08) / AMAH;
  const robBotY = Math.min(-24, terrainHeightAt(HERODIAN_WORLD_METERS.robinson[0] - 16, HERODIAN_WORLD_METERS.robinson[1] + 34) - 2) / AMAH;
  solids.push(
    orientedBox(sw, westLowYaw, uRobinson - 7 / AMAH, uRobinson + 7 / AMAH, -17 / AMAH, 0.8, robBotY - 6, robLandY, false),
    orientedSlope(
      sw, westLowYaw,
      uRobinson - 39 / AMAH, uRobinson - 6.8 / AMAH,
      -16.4 / AMAH, -11.1 / AMAH,
      'u', uRobinson - 7 / AMAH, uRobinson - 39 / AMAH, robLandY, robBotY, robBotY - 6,
    ),
  );

  // 7. Double & Triple Huldah Southern Steps + Continuous Navigable Subterranean Tunnels + Exit Hoods
  const wallT = 1.15 / AMAH;
  for (const spec of EXISTING_HULDAH_SPECS) {
    const { gate, bays, clearHalf, steps } = spec;
    const outerHalf = clearHalf + wallT;
    const baySpan = 4.4 / AMAH;
    const gateW = bays * baySpan;

    // Portal dividing piers between bays (cannot walk through stone piers!)
    for (let b = 0; b < bays - 1; b++) {
      const pierCenter = -gateW * 0.5 + (b + 1) * baySpan;
      const pierHalf = 0.65 / AMAH;
      solids.push(orientedBox(gate, southYaw, pierCenter - pierHalf, pierCenter + pierHalf, -EXISTING_WALL_THICK, 0.72 / AMAH, EXISTING_GATE_BOT_Y, EXISTING_GATE_TOP_Y + 0.5, true));
    }

    // Flush threshold & Southern Steps landing + descending steps + cheek parapets
    solids.push(
      orientedBox(gate, southYaw, -clearHalf - 0.3, clearHalf + 0.3, -EXISTING_WALL_THICK - 0.15, 0.35, EXISTING_GATE_BOT_Y - 2.5, steps.landing / AMAH, false),
      ...southernStepSolids(gate, southYaw, steps, 0.1 / AMAH),
    );

    solids.push(...huldahInteriorSolids(gate, southYaw, spec.interior));
    const shaftY = spec.interior.profile(spec.interior.shaft) / AMAH;

    // Solid tunnel ashlar side walls + exit hood flanks + low open-stair balustrades (no sideways clipping!)
    for (const s of [-1, 1] as const) {
      const u0 = s < 0 ? -outerHalf : clearHalf;
      const u1 = s < 0 ? -clearHalf : outerHalf;
      // Subterranean walls all the way from southern portal to exit shaft
      solids.push(orientedBox(gate, southYaw, u0, u1, EXISTING_SHAFT_D, 0.2, EXISTING_GATE_BOT_Y - 3, EXISTING_ESPLANADE_Y, true));
      // Hood flanks rising above the esplanade, then the balustrades beside the open stairs
      solids.push(
        orientedBox(gate, southYaw, u0, u1, EXISTING_HOOD_D, EXISTING_SHAFT_D + 0.1, shaftY - 3, EXISTING_ESPLANADE_Y + 3.55 / AMAH, true),
        orientedBox(gate, southYaw, u0, u1, EXISTING_EXIT_D - 0.4, EXISTING_HOOD_D, shaftY - 3, EXISTING_ESPLANADE_Y + 1.05 / AMAH, true),
      );
    }

    // Exit hood south back wall strictly ABOVE esplanade slab underside (open below for tunnel ascent!)
    solids.push(
      orientedBox(gate, southYaw, -outerHalf, outerHalf, EXISTING_SHAFT_D - 0.3, EXISTING_SHAFT_D + 2.3, EXISTING_ESPLANADE_BASE, EXISTING_ESPLANADE_Y + 3.55 / AMAH, true),
      // Exit hood roof above the south half of the stairwell
      orientedBox(gate, southYaw, -outerHalf, outerHalf, EXISTING_HOOD_D - 0.2, EXISTING_SHAFT_D + 0.4, EXISTING_ESPLANADE_Y + 1.84 / AMAH, EXISTING_ESPLANADE_Y + 3.55 / AMAH, true),
    );
  }

  return solids;
}

let existingPlatformGroundCache: readonly Solid[] | null = null;
const existingPlatformGround = (): readonly Solid[] =>
  (existingPlatformGroundCache ??= buildExistingPlatformGround());

// --- The earlier eras. The numbers are those of `builders/templeEras.ts` --------------------

/** An opening in a wall, along its axis. With `to`, the wall goes on above that height. */
export interface Opening { a: number; b: number; to?: number }

export const slab = (x0: number, x1: number, z0: number, z1: number, y: number): Solid => ({ x: [x0, x1], z: [z0, z1], base: -10, top: () => y });
/** A body that nobody stands on. */
export const body = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number): Solid =>
  ({ x: [x0, x1], z: [z0, z1], base: y0, top: () => y1, noFloor: true });
/** A round body. Beside the circle it takes no room. */
export const drum = (cx: number, cz: number, r: number, y0: number, y1: number): Solid =>
  ({ x: [cx - r, cx + r], z: [cz - r, cz + r], base: y0, top: (x, z) => (Math.hypot(x - cx, z - cz) < r ? y1 : -Infinity), noFloor: true });
/** An even slope along an axis, from height `ya` at `a` to `yb` at `b`. */
export const slope = (axis: 'x' | 'z', a: number, b: number, ya: number, yb: number, c0: number, c1: number): Solid => {
  const along: Span = [Math.min(a, b) - 0.1, Math.max(a, b) + 0.1];
  const lo = Math.min(ya, yb);
  const hi = Math.max(ya, yb);
  return {
    x: axis === 'x' ? along : [c0, c1], z: axis === 'z' ? along : [c0, c1], base: lo - 1,
    top: (x, z) => THREE.MathUtils.clamp(ya + ((yb - ya) * ((axis === 'x' ? x : z) - a)) / (b - a), lo, hi),
  };
};
export function wall(axis: 'x' | 'z', a0: number, a1: number, c0: number, c1: number, y0: number, y1: number, openings: readonly Opening[] = []): Solid[] {
  const part = (a: number, b: number, low: number): Solid => (axis === 'x' ? body(a, b, c0, c1, low, y1) : body(c0, c1, a, b, low, y1));
  const parts: Solid[] = [];
  let at = a0;
  for (const { a, b, to } of openings) {
    if (a > at) parts.push(part(at, a, y0));
    if (to !== undefined && to < y1) parts.push(part(a, b, to));
    at = b;
  }
  if (at < a1) parts.push(part(at, a1, y0));
  return parts;
}
/** Walls round a rectangle, as `Kit.ring` builds them: the thickness grows outwards. */
export const enclosure = (
  x0: number, x1: number, z0: number, z1: number, t: number, y0: number, y1: number,
  { n, s, e, w }: { n?: Opening[]; s?: Opening[]; e?: Opening[]; w?: Opening[] } = {},
): Solid[] => [
  ...wall('x', x0 - t, x1 + t, z0 - t, z0, y0, y1, n), ...wall('x', x0 - t, x1 + t, z1, z1 + t, y0, y1, s),
  ...wall('z', z0, z1, x0 - t, x0, y0, y1, w), ...wall('z', z0, z1, x1, x1 + t, y0, y1, e),
];
/** The platform of the mount, above the approach terrace. */
const mount = (y: number): Solid => ({ x: [-250, 250], z: [-250, 250], base: LEVELS.approach, top: () => y });

/** Which vessels have turned a quarter in their place (Menachos 98b–99a). */
type VesselTurns = ReturnType<typeof vesselTurns>;
/** A body round the middle of a vessel, by half its length along x and along z. A quarter turn exchanges them. */
const vesselBody = (x: number, z: number, hx: number, hz: number, y0: number, y1: number, turned: boolean): Solid => {
  const [a, b] = turned ? [hz, hx] : [hx, hz];
  return body(x - a, x + a, z - b, z + b, y0, y1);
};
/** The Menorah (1.2 × 2.1 amos, 3.4 high), the Shulchan (2.1 × 1.16, 2.5 high) and the golden altar (1.1 square, 2.2 high), by their centres. */
const menorahBody = (x: number, z: number, y: number, turned = false): Solid => vesselBody(x, z, 0.6, 1.05, y, y + 3.4, turned);
const shulchanBody = (x: number, z: number, y: number, turned = false): Solid => vesselBody(x, z, 1.05, 0.58, y, y + 2.5, turned);
const censerBody = (x: number, y: number): Solid => body(x - 0.55, x + 0.55, -0.55, 0.55, y, y + 2.2);
const tentCurtainFront = ERA_LAYOUT.mishkan.parochesX + 0.6;
/** The Paroches, the vessels, the altar and the Kiyor. They stand in the same places in the Mishkan and at Shiloh. */
function vesselsOfMoshe(floor: number, turns: VesselTurns, tallAltar = false, givon = false): Solid[] {
  const { parochesX, aron, altar: [ax], kiyor, vesselsX, menorahZ, shulchanZ, incenseX } = ERA_LAYOUT.mishkan;
  const ramp = EARLY_RAMP[tallAltar ? 'tall' : 'short'];
  // The altar is walked on level with its rim and the stones or earth heaped in it, 0.05 over the head of the ramp.
  const hearth = ramp.top + 0.05;
  return [
    ...wall('z', -5, 5, parochesX - 0.4, tentCurtainFront, floor, 9,
      givon ? [{ a: -GIVON_PAROCHES_HALF, b: GIVON_PAROCHES_HALF }] : []),
    // The Menorah in the south and the Shulchan in the north stand at `vesselsX`, the golden altar at `incenseX` (`buildMishkan`).
    // When the Shulchan turns north–south, slide it 0.75 amos north (matching `shittahVisuals.ts`) so the aisle past the golden altar stays 1.15 amos wide.
    menorahBody(vesselsX, menorahZ, floor, turns.menorah), shulchanBody(vesselsX, shulchanZ - (turns.shulchan ? 0.75 : 0), floor, turns.shulchan), censerBody(incenseX, floor),
    ...(givon ? [] : [body(aron[0] - 0.9, aron[0] + 0.9, -1.4, 1.4, floor, 3)]),
    slab(ax - 2.6, ax + 2.6, -2.6, 2.6, hearth), drum(ax, 0, 1.4, hearth, ramp.top + 2),
    slope('z', EARLY_RAMP.wall + ramp.run, EARLY_RAMP.wall, EARLY_RAMP.foot, ramp.top, ax - ramp.half, ax + ramp.half),
    drum(kiyor[0], kiyor[2], 1.95, floor, 2.4), drum(ax + 4.9, -1.6, 1.1, floor, 0.9),
  ];
}

/**
 * The vessels in the Heichal of the Second House: the Menorah with its stone, the Shulchan and the golden altar. `stone` is the
 * reach of the stone along x from the middle of the Menorah. When the Menorah turns, the stone goes with it to the side of the
 * room and away from the wall, as `quarterTurn` in builders/shittahVisuals.ts has it.
 */
function heichalVessels(floor: number, stone: Span, turns: VesselTurns): Solid[] {
  const x = -100;
  const { menorahZ: mz, shulchanZ: sz } = ERA_LAYOUT.bayis_sheni;
  const [near, far] = stone.map(Math.abs).sort((a, b) => a - b) as [number, number];
  return [
    vesselBody(x, mz, 0.6, 1.05, floor, 26, turns.menorah),
    turns.menorah ? body(x - 1.0, x + 1.0, mz - far, mz - near, floor, 23) : body(x + stone[0], x + stone[1], mz - 1.0, mz + 1.0, floor, 23),
    vesselBody(x, sz, 1.05, 0.58, floor, 25, turns.shulchan),
    body(-95.55, -94.45, -0.55, 0.55, floor, 24.3),
  ];
}

// Surveyed solids in 48 cm amos, transformed with the hill by refreshSolids.
// The two side cuts widen at the drawing ledge. Stop at the edge of deep water.
const GIVON_SPRING_WALLS: Solid[] = (() => {
  const { x, width, rim, waterDepth } = GIVON_POOL;
  const { startZ, endZ, lipZ, chamberHalf } = GIVON_TUNNEL;
  const low = rim - waterDepth - 2;
  const walls = [body(x - chamberHalf, x + chamberHalf, lipZ, lipZ + 0.6, low, givonVaultY(lipZ))];
  for (const sign of [-1, 1]) {
    const edge = x + sign * width / 2;
    const far = x + sign * (chamberHalf + 0.6);
    const near = edge + sign * 0.6;
    walls.push({
      x: [Math.min(edge, near), Math.max(edge, near)], z: [startZ, endZ], base: low, noFloor: true,
      top: (_, z) => givonVaultY(z),
    });
    walls.push({
      x: [Math.min(edge, far), Math.max(edge, far)], z: [endZ, lipZ], base: low, noFloor: true,
      top: (px, z) => Math.abs(px - x) >= givonTunnelHalf(z) ? givonVaultY(z) : -Infinity,
    });
  }
  return walls;
})();

/** The second Aron on its stand, under its cloth, and its poles, which reach out past the stand at their own height. */
const secondAronGround = (): Solid[] => {
  const { at: [x, floor, z], bier, chest, poles } = SECOND_ARON;
  const height = floor + bier[2] + poles[2];
  return [
    body(x - bier[0], x + bier[0], z - bier[1], z + bier[1], floor, floor + bier[2] + chest[2] + 0.13),
    ...[-1, 1].map((s) => body(x - poles[0], x + poles[0], z + s * poles[1] - poles[3], z + s * poles[1] + poles[3], height - poles[3], height + poles[3])),
  ];
};

function mishkanGround(turns: VesselTurns, reading: ShittahOptions, givon = false): Solid[] {
  const { courtyard: c } = ERA_LAYOUT.mishkan;
  const floor = 0.04;
  const inline = reading.mishkanCourtyardMasach === 'inline_rolled';
  const gateSolids: Solid[] = inline
    ? [
      ...[-3.33, 3.33].map((z) => drum(c.x1, z, 0.35, floor, 5)),
      // Overhead rolled Masach bundle & valance (y = 3.88..5.0) stays strictly above walking headroom.
      ...wall('z', -10, 10, c.x1 - 0.32, c.x1 + 0.32, 3.88, 5),
    ]
    : [
      // Baraisa d'Meleches HaMishkan ch. 5: 20-amah Masach stands 10 amos east of the courtyard line.
      ...[-10, -10 / 3, 10 / 3, 10].map((z) => drum(c.x1 + 10, z, 0.35, floor, 5)),
      ...wall('z', -10.2, 10.2, c.x1 + 9.75, c.x1 + 10.25, floor, 4.9),
    ];
  return [
    ...(givon ? GIVON_SPRING_WALLS : [...SHARED_APPROACHES, mount(floor)]),
    ...wall('x', c.x0, c.x1, c.z0 - 0.2, c.z0 + 0.2, floor, 4.8), ...wall('x', c.x0, c.x1, c.z1 - 0.2, c.z1 + 0.2, floor, 4.8),
    ...wall('z', c.z0, c.z1, c.x0 - 0.2, c.x0 + 0.2, floor, 4.8),
    ...wall('z', c.z0, c.z1, c.x1 - 0.2, c.x1 + 0.2, floor, 4.8, [{ a: -10, b: 10 }]),
    ...gateSolids,
    // The boards, with the coverings that hang down outside them.
    body(tent.x0 - 1.8, tent.x1, 5, 6.3, floor, 10), body(tent.x0 - 1.8, tent.x1, -6.7, -5, floor, 10), body(tent.x0 - 1.8, tent.x0, -5, 5, floor, 10),
    // The five posts of the entrance stand two amos apart. A narrow outline lets the walker pass between them.
    ...[-4, -2, 0, 2, 4].map((z) => drum(tent.x1 + 0.5, z, 0.06, floor, 9)),
    ...[-1, 1].map((s) => body(tent.x1, tent.x1 + 1, Math.min(s * 2.6, s * 5), Math.max(s * 2.6, s * 5), floor, 9)),
    ...vesselsOfMoshe(floor, turns, reading.mishkanAltarHeight === 'r_yose_10', givon),
    ...(!givon && reading.mishkanTwoAronos === 'two_aronos' ? secondAronGround() : []),
  ];
}

function shilohGround(turns: VesselTurns, reading: ShittahOptions): Solid[] {
  const { courtyard: c, doorpostX: door } = ERA_LAYOUT.shiloh;
  const floor = 0.04;
  return [
    ...SHARED_APPROACHES,
    mount(floor),
    // The floor inside the House and through its doorway, a little above the court (`inside` in `buildShiloh`).
    slab(tent.x0, door + 2, -tent.halfWidth, tent.halfWidth, floor + 0.02),
    // The wall of the court, with the piers of its gate.
    ...enclosure(c.x0, c.x1, c.z0, c.z1, 1.5, floor, 5.35, { e: [{ a: -5, b: 5 }] }),
    ...[-6.5, 6.5].map((z) => body(c.x1 - 0.8, c.x1 + 2.3, z - 1.7, z + 1.7, floor, 8.3)),
    ...[-7.5, 7.5].map((z) => body(c.x1 - 0.9, c.x1 - 0.6, z - 2.5, z + 2.5, floor, 6.3)),
    // Tables and benches along the north.
    ...[-92, -80, -68].flatMap((x) => [body(x - 2.4, x + 2.4, -21.2, -19.6, floor, 1.75), body(x - 2.4, x + 2.4, -23.1, -22.1, floor, 0.95), body(x - 2.4, x + 2.4, -18.7, -17.7, floor, 0.95)]),
    // The House, with its leaves against the walls and the Masach. The seat of Eli is outside the court, by its gate.
    ...enclosure(tent.x0, door, -tent.halfWidth, tent.halfWidth, 2, floor, 10, { e: [{ a: -2.7, b: 2.7, to: 7.5 }] }),
    ...[-1, 1].flatMap((s) => [
      body(door + 0.2, door + 0.9, Math.min(s * 1.75, s * 2.7), Math.max(s * 1.75, s * 2.7), floor, 7.5),
      body(door - 2.7, door, Math.min(s * 2.4, s * 2.8), Math.max(s * 2.4, s * 2.8), floor, 7.5),
      body(door + 2, door + 2.8, Math.min(s * 2.7, s * 4.1), Math.max(s * 2.7, s * 4.1), floor, 8),
    ]),
    body(SHILOH_ELI_SEAT.x - 1.1, SHILOH_ELI_SEAT.x + 1.5, SHILOH_ELI_SEAT.z - 1.15, SHILOH_ELI_SEAT.z + 1.15, floor, 3.6),
    ...vesselsOfMoshe(floor, turns, reading.mishkanAltarHeight === 'r_yose_10'),
  ];
}

/** Western offset of Even HaShtiyah & Aron when Rambam BHB 4:1 toggle is active (0 or -5 amos). */
const evenHashtiyahDx = (reading: ShittahOptions): number =>
  reading.evenHashtiyah === 'rambam_west' ? EVEN_HASHTIYAH_WEST_DX : 0;

/** The gates in the south of Bayis Rishon, one over the stairs of the mount and one in the wall of the great court, on the axis x = 0. Both are drawn from this. */
export const RISHON_SOUTH_GATE = { half: 8, high: 10, pier: 3.4 } as const;

/**
 * A gate in a wall along X or Z, as `courtGate` in `builders/templeEras.ts` draws it: two piers with the beams over them, and two leaves that stand
 * open into the court. `inner` and `outer` are the faces of the wall. A leaf is 0.3 thick, with panels 0.16 proud.
 */
function rishonGate(along: 'x' | 'z', inner: number, outer: number, half: number, high: number): Solid[] {
  const { pier } = RISHON_SOUTH_GATE;
  const block = (a: Span, c: Span, top: number): Solid => along === 'x' ? body(...a, ...c, 0, top) : body(...c, ...a, 0, top);
  return [
    ...wall(along, -half - pier, half + pier, inner - 0.5, outer + 0.5, 0, high + 2, [{ a: -half, b: half, to: high }]),
    ...[-1, 1].flatMap((s) => {
      const beside = (from: number, to: number): Span => s < 0 ? [-to, -from] : [from, to];
      return [block(beside(half, half + pier + 0.3), [inner - 0.8, outer + 0.8], 0.9), block(beside(half - 0.46, half), [inner - half, inner], high - 0.3)];
    }),
  ];
}

/**
 * The way from the south stairs of the hill up to the gate of Bayis Rishon over them. The stairs belong to the hill and keep their place on the axis
 * of the world. The gate belongs to the model of the Temple. With a longer amah it moves to the east of them, and out past the edge of the terrace.
 * So a landing leads from the gate to the west, on masonry that rises from the hillside, and a flight as wide as the stairs comes down on to one of
 * their treads. Each step is half an amah deep, and half an amah high within a hundredth, so that the last ends on that tread. The sources do not
 * describe it. All measures are in amos of the model.
 */
export interface RishonSouthWay {
  /** The outer edges of the stairs with their parapets, and the clear width between. */
  readonly stairs: Span;
  readonly clear: Span;
  /** The east end of the landing, and the thickness of its own parapets. */
  readonly east: number;
  readonly thick: number;
  /** From the edge of the terrace, under the gate, to the outer face of its wall, the edge of the landing, and the foot of the flight. */
  readonly z: readonly [terrace: number, gate: number, edge: number, foot: number];
  /** The number of its treads, how far each reaches over the next, and the height of one step. Below the last tread there is one step more, to the old stairs. */
  readonly steps: number;
  readonly nosing: number;
  readonly rise: number;
  readonly rail: number;
  /** The foot of the masonry, within the hillside. */
  readonly base: number;
}
export function rishonSouthWay(amahMeters: number): RishonSouthWay | null {
  if (amahMeters === BASE_AMAH_METERS) return null;
  const { from, cross, halfWidth } = SOUTH_STAIR;
  const shift = SCALE_PIVOT_AMOS[0] * (BASE_AMAH_METERS - amahMeters);
  const spread = (half: number): Span => [(cross - half - shift) / amahMeters, (cross + half - shift) / amahMeters];
  const [gate, edge] = [249.5, 254.5];
  // The first tread of the old stairs that the flight reaches from above, with 0.4 m left on it before the next one down.
  const old = SOUTH_TREADS;
  let [steps, rise] = [0, 0];
  for (let i = 1; !steps && i < old.steps; i++) {
    const drop = -old.top(from + (i + 0.5) * old.tread) / amahMeters, risers = Math.round(drop * 2);
    const end = ((edge + (risers - 1) / 2) * amahMeters - from) / old.tread;
    if (end >= i && end <= i + 1 - 0.4 / old.tread) [steps, rise] = [risers - 1, drop / risers];
  }
  // The new parapets take in the old ones, which are 0.7 m thick with a coping 0.1 m wider.
  const [stairs, clear] = [spread(halfWidth + 0.96), spread(halfWidth - 0.18)];
  const east = RISHON_SOUTH_GATE.half + RISHON_SOUTH_GATE.pier + 1.2;
  const foot = edge + steps / 2;
  let low = Infinity;
  for (const x of [stairs[0], stairs[1], east]) for (const z of [from / amahMeters, gate, edge, foot]) low = Math.min(low, terrainHeightAt(x * amahMeters + shift, z * amahMeters));
  return { stairs, clear, east, thick: 0.8, z: [from / amahMeters - 0.1, gate, edge, foot], steps, nosing: 0.06, rise, rail: 1.5, base: (low - 4) / amahMeters };
}
function rishonSouthWayGround(way: RishonSouthWay): Solid[] {
  const { stairs, clear, east, thick, z: [terrace, gate, edge, foot], steps, nosing, rise, rail, base } = way;
  const tread = (z: number): number => -rise * THREE.MathUtils.clamp(Math.ceil((z - edge - nosing) * 2), 1, steps);
  return [
    // Before the gate the landing has its paving, 0.03 high. It counts as a tread, so nobody on the first step below still stands on its edge.
    { x: [stairs[0], east], z: [terrace, edge], base, top: (_, z) => (z < gate ? 0 : 0.03), tread: true },
    { x: clear, z: [edge, foot + nosing], base, top: (_, z) => tread(z), tread: true },
    ...([[stairs[0], clear[0]], [clear[1], stairs[1]]] as const).map((x): Solid => ({ x, z: [edge, foot], base, noFloor: true, top: (_, z) => tread(z) + rail })),
    body(stairs[0], clear[0], gate, edge, 0, rail), body(clear[1], east, edge - thick, edge, 0, rail), body(east - thick, east, gate, edge, 0, rail),
  ];
}

/** One length of a retaining terrace on the hill, in world metres: its foot in the rock and its level top. The wall is on its south side. */
export interface HillTerrace { readonly x: Span; readonly z: Span; readonly y: Span }
/** The foundations of the four royal storehouses of `ir-david-rishon-ophel` in builders/jerusalemCity.ts, in world metres: west, east, north and south side. */
export const RISHON_STOREHOUSES = [[-46, -13, 254, 277], [-46, -13, 285, 308], [12, 50, 275, 290], [12, 50, 294, 309]] as const;
let ophelTerraces: HillTerrace[] | undefined;
/**
 * The terraces on both sides of the stairs from the Ophel gate of Bayis Rishon to the bridge over the moat. From the storehouses down to the moat the
 * hill falls by more than twenty metres, as steep as the stairs. Terrace walls hold the slopes of Ir David from its first days, but none is known at
 * this place, so these are a reconstruction. They belong to the hill, like the road and the houses, and do not take the size of the amah.
 *
 * The hill is divided between the road and the city wall on each side. Each terrace lies over the highest ground under it, on both grids of the hill,
 * and its foot is below the lowest. Beside a storehouse they end at its foundation.
 */
export function rishonOphelTerraces(): readonly HillTerrace[] {
  if (ophelTerraces) return ophelTerraces;
  const ground = (x: number, z: number): number => gradedTerrainHeightAt(x, z, false);
  const [from, , to] = PROMENADE_PATH, aside = ophelWay().north[0]!.half + 1.03;
  const road = (z: number): number => from![0] + (to![0] - from![0]) * (z - from![1]) / (to![1] - from![1]);
  // The inner face of the city wall in the west, and in the east the line where the hill turns to the Kidron.
  const west = (z: number): number => -54 - 4.5 * (z - 222) / 101.5 + 1.3, east = 60;
  // No wall may be higher than a man, and none is longer than this.
  const [high, long, over] = [1.75, 16, 0.1];
  const terraces: HillTerrace[] = [];
  // The houses begin and end on the line of a wall. The last line is just above the brow of the moat, where the terraces go into the towers of the bridge.
  for (const [side, lines] of [[-1, [285, 308, 323.2]], [1, [285, 290, 294, 309, 323.2]]] as const) for (let i = 1; i < lines.length; i++) {
    const [north, south] = [lines[i - 1]!, lines[i]!], at = road(north) + side * 9;
    const walls = Math.max(1, Math.round((ground(at, north) - ground(at, south)) / high));
    for (let j = 0; j < walls; j++) {
      const z: Span = [north + (south - north) * j / walls, north + (south - north) * (j + 1) / walls];
      const free: Span[] = side < 0 ? [[Math.min(west(z[0]), west(z[1])), Math.min(road(z[0]), road(z[1])) - aside]] : [[Math.max(road(z[0]), road(z[1])) + aside, east]];
      for (const [h0, h1, h2, h3] of RISHON_STOREHOUSES) if (z[0] < h3 - 0.01 && z[1] > h2 + 0.01) {
        const k = free.findIndex(([a, b]) => a < h0 && b > h1);
        if (k >= 0) free.splice(k, 1, [free[k]![0], h0], [h1, free[k]![1]]);
      }
      const rows = [0, 0.25, 0.5, 0.75, 1].map((t) => z[0] + (z[1] - z[0]) * t);
      for (const [a, b] of free) {
        const n = Math.ceil((b - a) / long);
        for (let p = 0; p < n; p++) {
          const x: Span = [a + (b - a) * p / n, a + (b - a) * (p + 1) / n], columns = Math.ceil((x[1] - x[0]) / 0.5);
          let [low, top] = [Infinity, -Infinity];
          for (let c = 0; c <= columns; c++) for (const row of rows) {
            const px = x[0] + (x[1] - x[0]) * c / columns;
            [low, top] = [Math.min(low, polarGridMinHeightAt(px, row, false)), Math.max(top, ground(px, row))];
          }
          terraces.push({ x, z, y: [low - 0.8, top + over] });
        }
      }
    }
  }
  return ophelTerraces = terraces;
}

function rishonGround(_turns: VesselTurns, reading: ShittahOptions, rishonBroadWall = true, amahMeters: number = BASE_AMAH_METERS): Solid[] {
  const southWay = rishonSouthWay(amahMeters);
  const dx = evenHashtiyahDx(reading);
  const { dais, shade, goldWork, innerCourt: ic, outerCourt: oc, house: h, altar: [ax], sea, pillarX, rowsX, rowsZ, shulchanRowsZ, vesselsX, menorahZ, shulchanZ, incenseX } = ERA_LAYOUT.bayis_rishon;
  const [court, floor] = [0.06, 0.08];
  const south = RISHON_SOUTH_GATE;
  return [
    ...rishonApproaches(),
    mount(0),
    // Outer gate steps descending from the 500×500 Har HaBayis plateau (y = 0) down to the Square approach terrace (y = -3.5)
    slab(249.5, 253.0, -8.5, 8.5, 0), slope('x', 260.8, 253.0, -3.5, 0, -8.5, 8.5),
    ...(southWay ? rishonSouthWayGround(southWay) : [slab(-8.5, 8.5, 249.5, 253.0, 0), slope('z', 260.8, 253.0, -3.5, 0, -8.5, 8.5)]),
    slab(14.5, 25.5, -253.0, -249.5, 0), slope('z', -260.8, -253.0, -3.5, 0, 14.5, 25.5),
    slab(-253.0, -249.5, -5.5, 5.5, 0), slope('x', -260.8, -253.0, -3.5, 0, -5.5, 5.5),
    slab(oc.x0 - 4, oc.x1 + 4, oc.z0 - 4, oc.z1 + 4, 0.03), slab(ic.x0 - 3, ic.x1 + 3, ic.z0 - 3, ic.z1 + 3, court),
    ...enclosure(oc.x0, oc.x1, oc.z0, oc.z1, 4, 0, 8.4, { e: [{ a: -8, b: 8 }], s: [{ a: -south.half, b: south.half }] }),
    // The two gates of the great court, and that over the south stairs of the mount. The gate of the inner court has no piers and leaves here, only its
    // opening and the beams over it, since the people of several stories stand against them.
    ...rishonGate('z', oc.x1, oc.x1 + 4, 8, 10), ...rishonGate('x', oc.z1, oc.z1 + 4, south.half, south.high),
    ...rishonGate('x', 246.5, 249.5, south.half, south.high), body(ic.x1 - 0.5, ic.x1 + 3.5, -5, 5, 8, 10),
    ...enclosure(ic.x0, ic.x1, ic.z0, ic.z1, 3, 0, 6.9, { e: [{ a: -5, b: 5 }] }),
    slab(dais.x - dais.half, dais.x + dais.half, dais.z - dais.half, dais.z + dais.half, court + dais.height),
    ...Array.from({ length: 5 }, (_, i) => slab(dais.x + dais.half + 0.6 * i, dais.x + dais.half + 0.6 * (i + 1), dais.z - 1.3, dais.z + 1.3, court + (5 - i) * 0.5)),
    ...[-6, 0, 6].flatMap(dx => [-3, 3].map(dz => drum(shade.x + dx, shade.z + dz, 0.35, court, court + 6.45))),
    body(shade.x - 7.2, shade.x + 7.2, shade.z - 4.2, shade.z + 4.2, court + 6.45, court + 7.16),
    ...[-goldWork.z, goldWork.z].map(z => body(goldWork.x - 2.4, goldWork.x + 2.4, z - 0.62, z + 0.62, floor, floor + 8)),
    // The House with the Yatzi'a round it, then its rooms from the east.
    ...yatziaGround(h.x0, h.x1, reading.rishonYatziaStairs),
    ...wall('z', -10, 10, -74, h.x1, 0, 30, [{ a: -5, b: 5, to: 20 }]),
    ...wall('z', -10, 10, -114, -113, 0, 30, [{ a: -3, b: 3, to: 10 }]),
    body(RISHON_VEIL_X - 0.15, RISHON_VEIL_X + 0.17, -4.6, 4.6, floor, 10.2),
    slab(h.x1, -57, -10, 10, 0.12), slab(-134, h.x1, -10, 10, floor),
    ...[-7.6, 7.6].map((z) => drum(pillarX, z, 2.6, 0, 23)),
    // Ten Menoros in the south and ten Shulchanos in the north, with those of Moshe between them, and the golden altar. Menachos 98b–99a.
    ...rowsZ.flatMap((z) => rowsX.map((x) => menorahBody(x, z, floor))),
    ...shulchanRowsZ.flatMap((z) => rowsX.map((x) => shulchanBody(x, z, floor))),
    menorahBody(vesselsX, menorahZ, floor), shulchanBody(vesselsX, shulchanZ, floor), censerBody(incenseX, floor),
    body(-124.9 + dx, -123.1 + dx, -1.4, 1.4, floor, 3), ...[-5, 5].map((z) => drum(-126 + dx, z, 1.2, floor, 10)),
    // The altar of Shlomo after Rabbi Yose (Middos 3:1): partial Yesod (full N & W + 1-amah E/S corner returns), Sovev 26, horns 24, pyre 20.
    slab(ax - 14, ax + 14, -14, -13, 1), slab(ax + 13, ax + 14, -13, -12, 1),
    slab(ax - 14, ax - 13, -13, 14, 1), slab(ax - 13, ax - 12, 13, 14, 1),
    slab(ax - 13, ax + 13, -13, 13, 6), slab(ax - 12, ax + 12, -12, 12, 9), slab(ax - 10, ax + 10, -10, 10, 9.05),
    slope('z', 44, 14, 0, 9, ax - 5, ax + 5), slab(ax - 5, ax + 5, 12, 14, 9),
    drum(ax, 2.2, 5, 9.05, 12), drum(ax, -6.6, 1.7, 9.05, 11),
    ...[-11.5, 11.5].flatMap((x) => [-11.5, 11.5].map((z) => body(ax + x - 0.5, ax + x + 0.5, z - 0.5, z + 0.5, 9, 10))),
    drum(sea[0], sea[2], 6.1, 0, 8.4),
    ...[-28, 28].flatMap((z) => [-100, -85, -70, -55, -40].map((x) => body(x - 2.4, x + 2.4, z - 2.5, z + 2.5, 0, 4))),
    ...[[-20.5, -7.5], [7.5, 20.5]].flatMap(([a, b]) => [slope('x', 16.3, 18.1, 0, 1.53, a!, b!), slab(18.1, 21.8, a!, b!, 1.53)]),
    ...(rishonBroadWall ? (() => {
      const { xCenterM, zStartM, zEndM, cutStartM, cutEndM, houseBoundsM, southDoorXM, innerHalfWidthM, wallThickM } = FIRST_TEMPLE_GIVATI_CHANNEL;
      const wallBoxM = (x0: number, x1: number, z0: number, z1: number, padUp = 5.5): Solid => {
        const yMin = Math.min(
          terrainHeightAt(x0, z0), terrainHeightAt(x1, z0),
          terrainHeightAt(x0, z1), terrainHeightAt(x1, z1),
        ) - 4;
        const yMax = Math.max(
          terrainHeightAt(x0, z0), terrainHeightAt(x1, z0),
          terrainHeightAt(x0, z1), terrainHeightAt(x1, z1),
        ) + padUp;
        return { x: [x0 / AMAH, x1 / AMAH], z: [z0 / AMAH, z1 / AMAH], base: yMin / AMAH, top: () => yMax / AMAH, noFloor: true };
      };
      const outW = xCenterM - innerHalfWidthM - wallThickM;
      const inW = xCenterM - innerHalfWidthM;
      const inE = xCenterM + innerHalfWidthM;
      const outE = xCenterM + innerHalfWidthM + wallThickM;
      const [hx0, hx1, hz0, hz1] = houseBoundsM;
      const [sd0, sd1] = southDoorXM;
      return [
        // Channel 4473 covered north & south spans + cutaway side walls (noFloor keeps camera off tops).
        wallBoxM(outW, outE, zStartM, cutStartM, 3.0),
        wallBoxM(outW, outE, cutEndM, zEndM, 3.0),
        wallBoxM(outW, inW, cutStartM, cutEndM, 2.5),
        wallBoxM(inE, outE, cutStartM, cutEndM, 2.5),
        // Elite courtyard house (west residential wing + perimeter walls with open south doorway).
        wallBoxM(hx0, -88.2, hz0, hz1, 5.5),
        wallBoxM(-88.2, hx1, hz0, hz0 + 0.45, 3.0),
        wallBoxM(hx1 - 0.45, hx1, hz0 + 0.45, hz1 - 0.45, 3.0),
        wallBoxM(-88.2, sd0, hz1 - 0.45, hz1, 3.0),
        wallBoxM(sd1, hx1, hz1 - 0.45, hz1, 3.0),
      ];
    })() : []),
  ];
}

/**
 * The ways through the Soreg, each ten amos wide like the gate that it stands before (Middos 2:3). The sources give the height
 * of the Soreg and its thirteen repaired breaches, but not its entrances, so these are illustrative: on the axis of each gate
 * that can be reached from the Chel. The east is given as z, and the north and the south as x.
 * One plan serves `builders/templeEras.ts`, `specs/eras.ts` and the ground below.
 */
export const SOREG_PORTAL_HALF = 5;
export type SoregPortals = Readonly<Record<'n' | 's' | 'e', readonly number[]>>;
const nashimGateX = ({ x0, x1 }: { readonly x0: number; readonly x1: number }): number => (x0 + x1) / 2;
export const SOREG_PORTALS: Readonly<Record<'bayis_sheni' | 'bayis_sheni_ezra', SoregPortals>> = {
  bayis_sheni: {
    n: [-50, -20, nashimGateX(ERA_LAYOUT.bayis_sheni.nashim)],
    s: [-80, -50, -20, nashimGateX(ERA_LAYOUT.bayis_sheni.nashim)],
    e: [0],
  },
  // The gates of Ezra's Azarah in the north and the south stay closed, so only the axis of the court of the women is open there.
  bayis_sheni_ezra: { n: [nashimGateX(ERA_LAYOUT.bayis_sheni_ezra.nashim)], s: [nashimGateX(ERA_LAYOUT.bayis_sheni_ezra.nashim)], e: [0] },
};
const soregOpenings = (middles: readonly number[]): Opening[] => middles.map((c) => ({ a: c - SOREG_PORTAL_HALF, b: c + SOREG_PORTAL_HALF }));

/** The entrances are deliberate. Repaired breaches have no gaps. */
function soregSides(x0: number, x1: number, z: number, post: number, { n, s, e }: SoregPortals): Solid[] {
  const d = post / 2;
  return enclosure(x0 + d, x1 - d, -z + d, z - d, post, 0, 10 / 6, { n: soregOpenings(n), s: soregOpenings(s), e: soregOpenings(e) });
}

/**
 * The open gates in the north and the south walls of the Azarah of Bayis Sheni (Middos 1:4, 2:3), 10 wide and 20 high, and the
 * stairs outside them. The floor of the Azarah is 10 amos above the top of the Chel, so a flight comes down along the wall on
 * each side of the landing, half an amah down and half an amah on for each step. The sources do not describe these stairs.
 * Each flight ends in its own way, given for the west and the east of each gate:
 * - `steps`: it goes on down over the steps of the Chel, so that one can walk on to it from below,
 * - `terrace`: there is no room for that, so its last step is a short floor at the top of the Chel,
 * - `joint`: it meets the flight of the next gate on a landing half way down. From there a second flight turns back outside the
 *   first and comes down toward the gate, beside the entrance through the Soreg before it,
 * - `gazis`: it ends on the terrace of Lishkas HaGazis, from which a flight goes down (`gazisWay`),
 * - `closed`: a chamber stands there, so the landing ends at its wall.
 * Beis HaMoked, the third gate in the north, is a building of its own. The ends below are those in the order of the Mishnah.
 * `azarahGates` gives them for every plan of the chambers.
 */
export const AZARAH_GATES = {
  half: 5, high: 20,
  /** What an open leaf leaves clear from the middle of the gate, how thick it is, and how far it reaches inwards past the wall. */
  clear: 4.6, leaf: 0.32, inwards: 2,
  /** Half the width of the landing, the depth of landing and flights from the wall, and where their parapet begins and how high it is. */
  landing: 5.4, deep: 4.4, parapet: 3.95, rail: 1.5,
  /** Length of the floor past the last step of a flight that does not go on down. */
  past: { steps: 0, terrace: 1, joint: 1.6, gazis: 0, closed: 1.65 },
  /**
   * The flight that turns back at a joint: the height of its landing above the ground, the number of its steps, how far it stands out
   * from the wall, and where its parapet begins. It ends 1.4 amos to the side of the entrance, and stays within the rampart of the Rambam.
   */
  turn: { height: 7.5, steps: 14, deep: 6.95, parapet: 6.5 },
  gates: [
    { x: -50, side: -1, ends: ['terrace', 'joint'] },
    { x: -20, side: -1, ends: ['joint', 'steps'] },
    { x: -80, side: 1, ends: ['steps', 'joint'] },
    { x: -50, side: 1, ends: ['joint', 'joint'] },
    { x: -20, side: 1, ends: ['joint', 'terrace'] },
  ],
} as const;

export type AzarahGateEnd = keyof typeof AZARAH_GATES.past;
export interface AzarahGate { readonly x: number; readonly side: 1 | -1; readonly ends: readonly [west: AzarahGateEnd, east: AzarahGateEnd] }

/** The steps of one flight: `main` as far as its parapet goes, half an amah above where it ends, and `all` with those over the Chel. `foot` is the top of the Chel. */
export function azarahGateSteps(end: AzarahGateEnd, floor: number, foot: number): { main: number; all: number } {
  if (end === 'closed') return { main: 0, all: 0 };
  const main = Math.round((floor - (end === 'joint' ? AZARAH_GATES.turn.height : foot)) * 2) - 1;
  // At its outer edge the Chel lies `deep` below its top, so there the last step is level with a step of the Chel.
  return { main, all: end === 'steps' ? main + 1 + Math.floor(AZARAH_GATES.deep) * 2 : main };
}

/** Landings, flights, parapets and open leaves of those gates. `line` is the outer face of the wall and `inner` its inner face. */
export function azarahGateGround(inner: number, line: number, floor: number, foot: number, gates: readonly AzarahGate[]): Solid[] {
  const { half, high, clear, inwards, landing, deep, parapet, rail, past, turn } = AZARAH_GATES;
  return gates.flatMap(({ x, side, ends }): Solid[] => {
    const span = (near: number, far: number): Span => side > 0 ? [near, far] : [-far, -near];
    const out = (e: number, near: number, far: number): Span => e > 0 ? [x + near, x + far] : [x - far, x - near];
    return [
      slab(x - landing, x + landing, ...span(line, line + deep), floor),
      body(x - landing, x + landing, ...span(line + parapet, line + deep), foot, floor + rail),
      ...ends.flatMap((end, i): Solid[] => {
        const e = i ? 1 : -1;
        const { main, all } = azarahGateSteps(end, floor, foot);
        const tread = (px: number): number => floor - 0.5 * THREE.MathUtils.clamp(Math.ceil((Math.abs(px - x) - landing) * 2), 1, all);
        // The landing at a joint, `head` from the axis of the gate, and the flight that turns back from it outside the first.
        const turnedFlight = (head: number): Solid[] => {
          const flight = out(e, head - turn.steps / 2, head), edge = span(line + turn.parapet, line + turn.deep);
          const step = (px: number): number => turn.height - 0.5 * THREE.MathUtils.clamp(Math.ceil((head - Math.abs(px - x)) * 2), 1, turn.steps);
          return [
            slab(...out(e, head, head + past.joint), ...span(line, line + turn.deep), turn.height),
            body(...out(e, head, head + past.joint), ...edge, 0, turn.height + rail),
            { x: flight, z: span(line + deep, line + turn.deep), base: -1, top: step },
            { x: flight, z: edge, base: -1, noFloor: true, top: (px) => step(px) + rail },
          ];
        };
        return [
          ...(end === 'closed' ? [
            slab(...out(e, landing, landing + past.closed), ...span(line, line + deep), floor),
            body(...out(e, landing, landing + past.closed), ...span(line + parapet, line + deep), foot, floor + rail),
          ] : [
            { x: out(e, landing, landing + all / 2), z: span(line, line + deep), base: -1, top: tread },
            { x: out(e, landing, landing + main / 2), z: span(line + parapet, line + deep), base: -1, noFloor: true, top: (px: number) => tread(px) + rail },
          ]),
          ...(end === 'terrace' ? [slab(...out(e, landing + all / 2, landing + all / 2 + past[end]), ...span(line, line + deep), foot)] : []),
          ...(end === 'joint' ? turnedFlight(landing + all / 2) : []),
          body(...out(e, clear, half), ...span(inner - inwards, line), floor, floor + high),
          // The flat pier of the wall that stands on this flight.
          body(...out(e, 8.5, 11.5), ...span(line, line + 0.7), foot, floor + high),
        ];
      }),
    ];
  });
}

/**
 * The women's gallery of Bayis Sheni (Middos 2:5, Sukkah 51b), round three sides of Ezras Nashim, with the stairs outside the wall
 * by which the women went up without crossing the court of the men (Tiferes Yisrael, Middos 2:5). One plan serves the model in
 * `builders/templeEras.ts` and the ground below, so that the doors, stairs, rails and columns are the same in both.
 * The four corner chambers stay open to the sky. Their walls end 1.6 amos below the gallery, which passes over them.
 */
export const GALLERY = {
  /** Width of the gallery, the corner chambers, and the half-width of the gate that it leaves clear (with a half amah beside it). */
  deep: 7, corner: 40, gateHalf: 5.5,
  /** The floor lies 12 amos above Ezras Nashim, on boards 0.45 thick. */
  lift: 12, board: 0.45,
  /** Upper doors in the north and south walls, each side of the gate; the seats are cut away 0.6 beyond each doorpost. */
  doorOffset: 19, doorHalf: 1.8, doorHigh: 6.4, aisle: 0.6,
  /** How far the return rail of a free end stands from it. */
  endRail: 0.1,
  /** The stone stairs outside: 24 risers up from the Chel, 0.7 deep, 2 more treads at the foot, beside a wall that is 3 thick. */
  stairWidth: 3.4, tread: 0.7, risers: 24, footTreads: 2, wall: 3,
} as const;

/** A straight run of the gallery. `u` goes along it and `d` out from its back, which is a wall or a chamber. */
export interface GalleryRun {
  readonly id: string;
  readonly length: number;
  /** Yaw of the joists, that lie across it. */
  readonly yaw: number;
  /** Its back is the wall of a chamber, not the wall of the court. */
  readonly chamber: boolean;
  readonly at: (u: number, d: number) => readonly [x: number, z: number];
  /** The handrail along its open edge. */
  readonly rail: Span;
  /** Whether each end is a free end, with a return rail: beside a gate, and above the open top of a corner chamber. The other ends meet a neighbour. */
  readonly free: readonly [low: boolean, high: boolean];
  /** Where the seats are cut away, for a door or for the turn at a corner. */
  readonly aisles: readonly Span[];
  /** The stretches of the open edge that the columns stand along. */
  readonly posts: readonly Span[];
  readonly postSpacing?: number;
  /** A rail along the back, above the seats, where it is the open top of a chamber. */
  readonly back: Span | null;
}

export interface GalleryStair {
  readonly side: -1 | 1;
  /** The way down, west -1 or east +1. */
  readonly dir: -1 | 1;
  readonly door: number;
  readonly landing: Span;
  readonly z: Span;
  /** Rises to the landing, and the wall of the gallery above the Chel. */
  readonly treads: readonly { readonly x: Span; readonly top: number }[];
  /** The far end of the landing, where there is no wall: it needs a rail. */
  readonly open: number;
}

export interface GalleryPlan {
  readonly runs: readonly GalleryRun[];
  readonly columns: readonly (readonly [x: number, z: number])[];
  readonly doors: readonly { readonly x: number; readonly side: -1 | 1 }[];
  readonly stairs: readonly GalleryStair[];
  /** Top of the boards, where the doors, the landings and the walker meet. */
  readonly top: number;
}

export function ezrasNashimGallery(x0: number, x1: number, half: number, floor: number, fourSides = false): GalleryPlan {
  const { deep, corner, gateHalf, lift, board, doorOffset, doorHalf, stairWidth, tread, risers, footTreads, wall, aisle } = GALLERY;
  const gx = (x0 + x1) / 2;
  const [west, east] = [x0 + corner, x1 - corner];
  const north = half - corner;
  const inset = deep - 0.15;
  const top = floor + lift + board;
  const join = 0.25;
  const [doorWest, doorEast] = [gx - doorOffset, gx + doorOffset];
  const cut = (door: number, from: number): Span => [door - doorHalf - aisle - from, door + doorHalf + aisle - from];
  const runs: GalleryRun[] = [];
  const doors: { x: number; side: -1 | 1 }[] = [];
  const stairs: GalleryStair[] = [];
  const columns: [number, number][] = [];
  const seen = new Set<string>();
  for (const s of [-1, 1] as const) {
    const lane = half - deep;
    const wing = lane - north;
    const [edge, gap] = [gx - gateHalf - west, east - (gx + gateHalf)];
    const southEnd = x1 - (east - deep);
    runs.push(
      // North (south) wall, west of the gate, with the corner cell of the west chamber.
      { id: `west-wall-${s}`, length: edge, yaw: 0, chamber: false, at: (u, d) => [west + u, s * (half - d)], rail: [inset - join, edge], free: [true, true], aisles: [cut(doorWest, west)], posts: [[inset, edge - 1]], back: null },
      // At the west chamber, return the rail only if the gallery ends here.
      { id: `west-chamber-${s}`, length: wing, yaw: Math.PI / 2, chamber: true, at: (u, d) => [west + d, s * (lane - u)], rail: [-0.15 - join, fourSides ? wing + deep : wing], free: [false, !fourSides], aisles: [], posts: [[-0.15, wing - 1]], back: [0, wing] },
      // The same wall east of the gate, round the corner, and down the west face of the east chamber.
      { id: `east-wall-${s}`, length: gap, yaw: 0, chamber: false, at: (u, d) => [gx + gateHalf + u, s * (half - d)], rail: [0, east - inset - (gx + gateHalf) + join], free: [true, true], aisles: [cut(doorEast, gx + gateHalf)], posts: [[1, east - inset - (gx + gateHalf)]], back: null },
      { id: `east-chamber-${s}`, length: wing, yaw: Math.PI / 2, chamber: true, at: (u, d) => [east - d, s * (lane - u)], rail: [-0.15 - join, lane - (north - inset) + join], free: [false, false], aisles: [], posts: [[-0.15, lane - north + inset + 0.25]], back: [0, wing] },
      // Under the south face of the east chamber, whose door below is kept clear of columns, and up the east wall to the gate.
      { id: `east-south-${s}`, length: southEnd, yaw: 0, chamber: true, at: (u, d) => [east - deep + u, s * (north - d)], rail: [deep - inset - join, x1 - inset - (east - deep) + join], free: [false, false], aisles: [[0, deep]], posts: [[deep + 0.6, (east + x1) / 2 - 4 - (east - deep)], [(east + x1) / 2 + 4 - (east - deep), x1 - inset - (east - deep)]], back: [deep, southEnd] },
      { id: `east-wall-end-${s}`, length: north - deep - gateHalf, yaw: Math.PI / 2, chamber: false, at: (u, d) => [x1 - d, s * (north - deep - u)], rail: [-0.15 - join, north - deep - gateHalf], free: [false, true], aisles: [], posts: [[-0.15, north - deep - gateHalf - 1]], back: null },
    );
    if (fourSides) {
      // sheni-nashim-west-gallery turns around each Lishkah, leaving the door below and Nikanor steps clear.
      const length = west + deep - x0;
      const door = length - corner / 2;
      const end = north - deep - 14.5;
      runs.push(
        { id: `west-turn-${s}`, length, yaw: 0, chamber: true, at: (u, d) => [west + deep - u, s * (north - d)],
          rail: [0, length - inset], free: [false, false], aisles: [[0, deep]], back: [deep, length],
          posts: [[deep + 0.8, door - 4.2], [door + 4.2, length - inset]], postSpacing: 8.5 },
        { id: `west-end-${s}`, length: end, yaw: Math.PI / 2, chamber: false, at: (u, d) => [x0 + d, s * (north - deep - u)],
          rail: [0, end], free: [false, true], aisles: [], back: null, posts: [[0.5, end - 1]], postSpacing: 8.5 },
      );
    }
    for (const door of [doorWest, doorEast]) doors.push({ x: door, side: s });
    for (const dir of [-1, 1] as const) {
      const door = dir < 0 ? doorWest : doorEast;
      const landing: Span = [door - doorHalf, door + doorHalf];
      const edgeX = dir < 0 ? landing[0] : landing[1];
      const zWall = half + wall;
      const z: Span = s < 0 ? [-zWall - stairWidth, -zWall] : [zWall, zWall + stairWidth];
      // The last riser ends on the paving of the court (0.04 over the Chel, which is level with it against the wall). The two treads at the
      // foot go down into the Chel, so that one can step on from the Chel steps beside the wall; they stay clear of the level of any step.
      const rise = (top - (floor + 0.04)) / risers;
      const treads = Array.from({ length: risers + footTreads }, (_, i) => {
        const [a, b] = [edgeX + dir * tread * i, edgeX + dir * tread * (i + 1)];
        return { x: [Math.min(a, b), Math.max(a, b)] as Span, top: i < risers ? top - rise * (i + 1) : floor - 0.6 - 0.5 * (i - risers) };
      });
      stairs.push({ side: s, dir, door, landing, z, treads, open: dir < 0 ? landing[1] : landing[0] });
    }
  }
  for (const run of runs) for (const [a, b] of run.posts) {
    const n = Math.max(1, Math.round((b - a) / (run.postSpacing ?? 7)));
    for (let i = 0; i <= n; i++) {
      const [x, z] = run.at(a + (i * (b - a)) / n, inset);
      const key = `${x.toFixed(2)},${z.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      columns.push([x, z]);
    }
  }
  // A post under each corner cell, beside the chamber that it joins: at the foot of the west wall run and under the south-east turn.
  for (const s of [-1, 1] as const) columns.push([west + 1, s * (half - inset)], [x1 - inset, s * (north - 1)]);
  return { runs, columns, doors, stairs, top };
}

/** Walkable floor, rails, seats, columns, doors and stairs of that plan, for `sheniGround`. */
function galleryGround(x0: number, x1: number, half: number, floor: number, fourSides: boolean): Solid[] {
  const { deep, doorHalf } = GALLERY;
  const plan = ezrasNashimGallery(x0, x1, half, floor, fourSides);
  const deck = plan.top;
  const solids: Solid[] = [];
  const span = (a: number, b: number): Span => (a < b ? [a, b] : [b, a]);
  for (const run of plan.runs) {
    const part = (u0: number, u1: number, d0: number, d1: number, y0: number, y1: number, extra: Partial<Solid> = {}): Solid => {
      const [a, b] = [run.at(u0, d0), run.at(u1, d1)];
      return { x: span(a[0], b[0]), z: span(a[1], b[1]), base: y0, top: () => y1, ...extra };
    };
    // The boards are thin, so that nobody under them is held by them, and are no ground for what stands below.
    solids.push(part(0, run.length, 0, deep, deck - 0.8, deck, { overhead: true }));
    // Handrail along the open edge, stepped returns at free ends, and the 10-tefach rail along the open top of a chamber.
    solids.push(part(run.rail[0], run.rail[1], deep - 0.05, deep + 0.17, deck - 0.2, deck + 1.7, { noFloor: true }));
    run.free.forEach((free, end) => {
      const u = end ? run.length - GALLERY.endRail : GALLERY.endRail;
      if (free) solids.push(part(u - 0.1, u + 0.1, 0, deep + 0.17, deck - 0.2, deck + 3.5, { noFloor: true }));
    });
    if (run.back) solids.push(part(run.back[0], run.back[1], -0.1, 0.15, deck - 0.2, deck + 3.5, { noFloor: true }));
    // Three rising seats against the back, 4.2 deep (the lowest is a step of 0.6, but nobody sits on it as he walks); a door comes through an aisle.
    let at = 0;
    for (const [a, b] of [...run.aisles, [run.length, run.length] as Span]) {
      if (a > at) solids.push(part(at, a, 0, 4.2, deck, deck + 1.4, { noFloor: true }));
      at = b;
    }
  }
  for (const [x, z] of plan.columns) solids.push(drum(x, z, 0.5, floor, floor + 11.25));
  for (const stair of plan.stairs) {
    const [z0, z1] = stair.z;
    solids.push(slab(stair.landing[0], stair.landing[1], z0, z1, deck));
    for (const { x, top } of stair.treads) solids.push(slab(x[0], x[1], z0, z1, top));
    // Halachic 10-tefach cheek wall on the outer side following the treads, and a parapet on the open end of the landing.
    const [c0, c1] = z0 < 0 ? [z0 - 0.4, z0] : [z1, z1 + 0.4];
    for (const { x, top } of stair.treads) solids.push(body(x[0], x[1], c0, c1, 0.5, top + 1.75));
    const [o0, o1] = span(stair.open, stair.open + stair.dir * -0.4);
    solids.push(body(o0, o1, Math.min(z0, c0), Math.max(z1, c1), 0.5, deck + 1.75));
    solids.push(body(stair.landing[0], stair.landing[1], c0, c1, 0.5, deck + 1.75));
  }
  // The sill of each door in the wall of 3: level with the boards, above the lower wall.
  for (const { x, side } of plan.doors) {
    const [a, b] = side < 0 ? [-half - GALLERY.wall, -half] : [half, half + GALLERY.wall];
    solids.push({ x: [x - doorHalf, x + doorHalf], z: [a, b], base: deck - 0.8, top: () => deck, overhead: true });
  }
  return solids;
}

/** Half-amah rises with a six-amah top landing, as in fifteenSteps(). */
function nikanorSteps(east: number, floor: number): Solid {
  return { x: [east, east + 13.05], z: [-13.05, 13.05], base: 0, top: (x, z) => {
    const r = Math.hypot(x - east, z);
    return floor + 0.5 * THREE.MathUtils.clamp(1 + Math.floor((13.05 - r) * 2), 0, 15);
  } };
}

/**
 * The same steps along the wall on both sides of the half round, for the reading that has them across the whole width of the
 * court (Tiferes Yisrael on Middos 2:3, 2:5). See `STEP_WINGS`. Over the doors of the store rooms only the top landing goes on.
 */
function stepWingGround(plan: StepWings): Solid[] {
  const { gateX, faceX, foot, steps, doors, doorHeight } = plan;
  const [first, second, last] = [steps[0]!, steps[1]!, steps.at(-1)!];
  const run = second.front - first.front;
  const top = (x: number): number =>
    steps[THREE.MathUtils.clamp(Math.ceil((x - first.front) / run - 1e-6), 0, steps.length - 1)]!.top;
  const from = Math.sqrt(first.radius ** 2 - (first.front - gateX) ** 2);
  const across = (s: number, [a, b]: readonly [number, number]): Span => (s < 0 ? [-b, -a] : [a, b]);
  return [-1, 1].flatMap((s) => [
    ...wingSpans(plan, from).map((span): Solid => ({ x: [faceX, last.front], z: across(s, span), base: 0, top })),
    ...doors.map((door): Solid => ({ x: [faceX, first.front], z: across(s, door), base: foot + doorHeight + 0.5, top: () => first.top, overhead: true })),
  ]);
}

function ulamFlights(front: number, base: number, reading: ShittahOptions): Solid[] {
  let west = front;
  return secondTempleUlamTreads(reading.ulamRovadin).map((depth, i) => {
    const east = west + depth;
    const tread = slab(west, east, -12, 12, base + (12 - i) / 2);
    west = east;
    return tread;
  });
}

/**
 * The altar of 32 × 32 with its Yesod, its Sovev and its Kevesh, and the tables and posts in the north. Both phases of
 * Bayis Sheni have them. `heaps` are the fires and the ash on the top, as [x, z, radius] from its middle.
 */
function secondTempleAltar([ax, ay]: Vec3, topY: number, heaps: readonly Vec3[]): Solid[] {
  // These parts stand as in the Third model, scaled to the hearth of Bayis Sheni (`ERA_LAYOUT.*.altarTopY`: 53 tefachim above the Kohanim's floor).
  const rise = topY - ay;
  const scaleY = rise / (MIZBEACH_HAOLAH.topY - LEVELS.inner);
  const toY = (y: number) => ay + (y - LEVELS.inner) * scaleY;
  const sHalf = MIZBEACH_HAOLAH.sovev.x[1];
  const tHalf = MIZBEACH_HAOLAH.top.x[1];
  const kHalf = tHalf - 0.5;
  const moved = (item: Item): Solid => around({ ...item, position: [item.position[0] + ax, item.position[1] + ay - LEVELS.inner, item.position[2]] });
  const mainSouth = kevesh('south')[0]!;
  return [
    slab(ax - 16, ax + 16, -16, 16, ay + 0.85), slab(ax - sHalf, ax + sHalf, -sHalf, sHalf, ay + 5.94), slab(ax - tHalf, ax + tHalf, -tHalf, tHalf, topY),
    { ...mainSouth, x: [ax - KEVESH.width / 2 - 0.15, ax + KEVESH.width / 2 + 0.15], base: ay, top: (_x, z) => THREE.MathUtils.clamp(toY(rampY(z)), ay, topY) },
    ...KEVESH.sideRamps.map((r) =>
      sideRampSolid(
        [r.foot[0] + ax, toY(r.foot[1]), r.foot[2]],
        [r.head[0] + ax, toY(r.head[1]), r.head[2]],
        r.width,
        ay,
        'z',
        0.45,
      ),
    ),
    ...heaps.map(([x, z, r]) => drum(ax + x, z, r, topY, topY + 3)),
    ...[-kHalf, kHalf].flatMap((x) => [-kHalf, kHalf].map((z) => body(ax + x - 0.5, ax + x + 0.5, z - 0.5, z + 0.5, topY, topY + 1.2))),
    ...[...KEVESH.tables, ...BEIS_HAMITBACHAYIM.tables, ...BEIS_HAMITBACHAYIM.nanasim].map((item) => moved(item as Item)),
  ];
}
/** A chamber with a door in one of its long walls. */
export const room = (x0: number, x1: number, z0: number, z1: number, y: number, h: number, door: 'n' | 's'): Solid[] => {
  const opening = [{ a: (x0 + x1) / 2 - 2, b: (x0 + x1) / 2 + 2, to: y + 9 }];
  return enclosure(x0 + 0.8, x1 - 0.8, z0 + 0.8, z1 - 0.8, 0.8, y, y + h, door === 'n' ? { n: opening } : { s: opening });
};

// The two earlier Houses copy the Third's doors and bread tables one amah west.
function secondTempleEntrance(reading: ShittahOptions, floor: number): Solid[] {
  const doors = reading.heichalDoors === 'rabbi_yehudah' ? HEICHAL.doorsArtzmita : HEICHAL.doors;
  return [
    ...doors.map(({ x, z }) => body(x[0] - 1, x[1] - 1, ...z, floor, floor + 20)),
    ...ULAM_TABLES.map(({ position: [x, , z], size: [w, h, d] }) => vesselBody(x - 1, z, w / 2, d / 2, floor, floor + h, false)),
  ];
}

// BHB 6:3. Smooth the first one-amah rise for the walker's 0.7-amah step limit. It ends 0.2 under the next tread, so that
// slow, short steps do not catch on that tread a body's width away.
function duchanGround(yisrael: number, court: number, half: number, tannaKamma = false): Solid[] {
  if (!tannaKamma) {
    return [
      slope('x', 14, 13, yisrael, 14.8, -half, half),
      slab(12.5, 13, -half, half, 15), slab(12, 12.5, -half, half, 15.5),
      slab(11.5, 12, -half, half, 16), slab(10, 11.5, -half, half, court),
    ];
  }
  return [
    slab(10, 11.5, -half, half, court),
    slab(11.5, 14, -half, half, yisrael),
    slope('x', 14, 11.5, yisrael, court, -6, 6),
    ...([-1, 1] as const).flatMap((s) => {
      const za = s < 0 ? -half + 2 : 6;
      const zb = s < 0 ? -6 : half - 2;
      return [
        body(13.55, 13.95, za, zb, yisrael, yisrael + 1.25),
        slab(10.6, 13.3, za, zb, court + 1.5),
        slope('x', 9.6, 10.6, court, court + 1.5, za + 1, zb - 1),
      ];
    }),
  ];
}

function ezraGround(turns: VesselTurns, reading: ShittahOptions): Solid[] {
  const { azarah: az, nashim: nz, levels: lv, house: h, altar, altarTopY, kiyor: [kx, ky, kz] } = ERA_LAYOUT.bayis_sheni_ezra;
  const half = az.halfWidth;
  const out = half + 3;
  const [w0, w1] = [az.x0 - 3, nz.x1 + 3];
  const [nashim, yisrael, court, hall, floor] = [lv.nashim + 0.04, lv.yisrael + 0.04, lv.kohanim + 0.04, lv.ulam + 0.05, lv.ulam + 0.08];
  const [portico0, portico1] = [nz.x0 + 14, nz.x1 - 6];
  return [
    ...SHARED_APPROACHES,
    mount(0.04),
    ...soregSides(w0 - 9, w1 + 14, out + 9, 0.28, SOREG_PORTALS.bayis_sheni_ezra),
    // Outer gate steps descending from Ezra's 500×500 Mount gates (y = 0) down to the Square approach terrace (y = -3.5)
    slab(249, 253.5, -8, 8, 0), slope('x', 261.3, 253.5, -3.5, 0, -8, 8),
    slab(-28, -12, 249, 255, 0), slope('z', 262.8, 255, -3.5, 0, -28, -12),
    slab(12, 28, 249, 255, 0), slope('z', 262.8, 255, -3.5, 0, 12, 28),
    slab(-7.6, 7.6, -253.5, -249, 0), slope('z', -261.3, -253.5, -3.5, 0, -7.6, 7.6),
    slab(-255, -249, -8, 8, 0), slope('x', -262.8, -255, -3.5, 0, -8, 8),
    slope('x', w1 + 6, w1, 0, nashim, -12, 12),
    // Ezras Nashim with its gate, and the shelters along the north and the south.
    slab(nz.x0, w1, -out, out, nashim),
    ...[-1, 1].flatMap((s) => [
      ...wall('x', nz.x0, w1, Math.min(s * half, s * out), Math.max(s * half, s * out), 0, 20),
      ...Array.from({ length: 15 }, (_, i) => drum(portico0 + ((portico1 - portico0) * i) / 14, s * (half - 8), 0.65, nashim, 14.5)),
      body(portico0, portico1, Math.min(s * (half - 1.1), s * half), Math.max(s * (half - 1.1), s * half), nashim, 7),
      body(w1 - 5.4, w1 - 0.4, s * 4.8 - 0.2, s * 4.8 + 0.2, nashim, 18), body(nz.x0 - 5.4, nz.x0 - 0.4, s * 4.8 - 0.2, s * 4.8 + 0.2, yisrael, 25.5),
    ]),
    ...wall('z', -half, half, nz.x1, w1, 0, 20, [{ a: -5, b: 5, to: 18 }]),
    nikanorSteps(nz.x0, lv.nashim),
    ...(reading.nikanorStepsCurve === 'tiferes_full_width' ? stepWingGround(STEP_WINGS.bayis_sheni_ezra) : []),
    ...wall('z', -out, out, az.x1, nz.x0, 0, 29.5, [{ a: -5, b: 5, to: 25.5 }]),
    slab(14, nz.x0, -out, out, yisrael), ...duchanGround(yisrael, court, half, reading.duchanSteps === 'tanna_kamma'), slab(w0, 10, -out, out, court),
    ...wall('z', -half, half, w0, az.x0, 0, 30), ...wall('x', w0, az.x1, -out, -half, 0, 30, [{ a: -90, b: -70, to: court + 11.8 }]),
    ...wall('x', w0, az.x1, half, out, 0, 30),
    ...ezraMokedGround(court, out),
    // Closed cedar leaves and projecting jambs in front of the solid side walls.
    ...[-1, 1].flatMap((s) => [-64, -39, -14].map((x) =>
      body(x - 4.8, x + 4.8, s * (half - 0.225) - 0.225, s * (half - 0.225) + 0.225, court, court + 9.5))),
    ...ezraStoreRoomGround(half, lv.kohanim),
    ...secondTempleAltar(altar, altarTopY, [[2, 4.9, 4], [-1, -3.4, 2.2]]), drum(kx, kz, 2.2, ky, 18.8),
    // Cedar and stone for the builders.
    body(-74, -58, 51, 57.5, court, 19.5), body(-92.4, -81.6, 51.7, 56.3, court, 20.3),
    // Twelve steps to the Ulam, and the rooms of the House.
    ...ulamFlights(h.x1, lv.kohanim, reading), ...secondTempleEntrance(reading, hall),
    slab(-73, h.x1, -h.halfWidth, h.halfWidth, hall), slab(h.x0, -73, -h.halfWidth, h.halfWidth, floor),
    ...wall('z', -30.6, 30.6, -56, h.x1, lv.kohanim, 76, [{ a: -7, b: 7, to: 46.6 }]),
    ...ezraHouseSides(h.x0, lv.kohanim),
    ...wall('z', -22, 22, -73, -67, lv.ulam, 76, [{ a: -5, b: 5, to: 42 }]), body(h.x0 - 0.6, -133.8, -10, 10, lv.kohanim, 76),
    // Paroches separating Heichal and Devir (Yoma 5:1):
    // Default: opposite-folded Double Parochos (Amah Traksin — outer open SOUTH +Z, inner open NORTH -Z beyond `AMAH_TRAKSIN.clearEdge`).
    // R' Yose (Yoma 51b): the north fold is widest at the hem. blocked() adds shoulder clearance.
    ...(reading.sheniParochesCount === 'r_yose_single'
      ? [body(-113.65, -113.35, -AMAH_TRAKSIN.clearEdge, 10, lv.ulam, 52)]
      : [
        body(AMAH_TRAKSIN.outerX, -112.88, -10, AMAH_TRAKSIN.clearEdge, lv.ulam, 52),
        body(-114.12, AMAH_TRAKSIN.innerX, -AMAH_TRAKSIN.clearEdge, 10, lv.ulam, 52),
      ]),
    ...heichalVessels(floor, [-3, -1.5], turns),
  ];
}

// In the taper reading the exterior widens from 94 amos in the west to 100 in the east.
// Keep the existing passages and enclose the additional depth outside the Ta'im.
function lionFlanks(reading: ShittahOptions, floor: number): Solid[] {
  if (reading.lionFootprint === 'stepped') return [];
  return [-1, 1].map((s): Solid => ({
    x: [-151, -73], z: s > 0 ? [35, 50] : [-50, -35], base: floor, noFloor: true,
    top: (x, z) => Math.abs(z) <= 47 + ((x + 151) * 3) / 78 ? 112 : -Infinity,
  }));
}

// The exterior stairs are in the gate's rotated frame, unlike the tunnel below.
const tadiYaw = HERODIAN_WALLS_AMOS.northYaw + Math.PI;
const tadiCos = Math.cos(tadiYaw), tadiSin = Math.sin(tadiYaw);
const tadiWidth = 9.5;
let tadiProfile: { drop: number; count: number; foot: number; rise: number } | undefined;
function tadiStairs() {
  if (!tadiProfile) {
    const [x, z] = HERODIAN_WORLD_METERS.tadi;
    const drop = Math.max(8, Math.round((-terrainHeightAt(x, z - 18) + 1) / AMAH));
    const count = THREE.MathUtils.clamp(Math.round(drop * 0.85), 10, 22);
    tadiProfile = { drop, count, foot: 6 + 2 * count + 0.06, rise: drop / count };
  }
  return tadiProfile;
}
function tadiDistance(x: number, z: number): number {
  const dx = x - tadiX, dz = z - HERODIAN_AMOS.tadi[1];
  if (dz > 1 || Math.abs(dx * tadiCos - dz * tadiSin) > tadiWidth) return -Infinity;
  return dx * tadiSin + dz * tadiCos;
}
function tadiGateSolids(): Solid[] {
  const { drop, count, rise } = tadiStairs();
  const box = (u0: number, u1: number, d0: number, d1: number, y0: number, y1: number, noFloor = true) =>
    orientedBox(HERODIAN_AMOS.tadi, tadiYaw, u0, u1, d0, d1, y0, y1, noFloor);
  const solids = [box(-tadiWidth, tadiWidth, 0, 6, -drop - 6, 0, false)];
  for (const u of [-5.75, 5.75]) {
    solids.push(box(u - 0.75, u + 0.75, -6.7, 0.85, 0, 9.4),
      box(u - 0.95, u + 0.95, -6.85, 1.05, 0, 0.9));
  }
  for (let i = 0; i < count; i++) {
    const y = -(i + 1) * rise;
    const d = 6 + i * 2;
    solids.push(box(-tadiWidth, tadiWidth, d, d + 2.06, -drop - 6, y, false),
      box(-tadiWidth - 1.2, -tadiWidth, d, d + 2.06, y, y + 1.8),
      box(tadiWidth, tadiWidth + 1.2, d, d + 2.06, y, y + 1.8));
  }
  return solids;
}

// --- The way up to Beis HaTevilah over Sha'ar HaMayim ---------------------------------------
/** A straight flight of the way. It goes from `from` along `axis`, up from `low`, between the two edges of `lane`. Its outer Ma'akeh is `guard`. `inner` stands on the other side, as far as the wall that begins at `to`. */
export interface TevilahFlight { axis: 'x' | 'z'; dir: 1 | -1; from: number; low: number; high: number; risers: number; lane: Span; guard: Span; foot: number; inner?: { across: Span; to: number } }
/** A level box: a landing that one stands on, or a Ma'akeh. */
export interface TevilahBox { x: Span; z: Span; y: Span }
/** Half an amah on for each step. Middos 2:3. */
export const TEVILAH_TREAD = 0.5;

/**
 * The stair from the Azarah up to the arched door of Beis HaTevilah, in amos. On Yom Kippur the Kohen Gadol goes up there for his first
 * immersion, over the Water Gate (Yoma 3:3, Middos 1:4). The Mishnah tells of a way from Lishkas HaMedichin to the roof of HaParvah (Middos 5:3),
 * and of this way it tells only that he went up, so its line is a reconstruction: along the chamber in the south-west, over its roof,
 * which is level with that of HaParvah, and along the wall of the Azarah. Half an amah on for each step, and about half an amah up (Middos 2:3).
 * The builder (`tevilahStairs` in ../builders/chambers/sheniUpper.ts) and the walker (`tevilahWayGround`) read this one plan.
 */
export const TEVILAH_WAY = (() => {
  const { levels: { kohanim }, azarah: { halfWidth: wall } } = ERA_LAYOUT.bayis_sheni;
  const [court, roof, door] = [kohanim + 0.04, kohanim + 12.8, kohanim + 30.9];
  /** Ten tefachim, the height of a Ma'akeh (Devarim 22:8, Bava Basra 61a), and over it the coping, which juts out on both sides. */
  const [rail, cope, jut] = [10 / 6, 0.22, 0.07];
  const half = roof + (door - roof) / 2;
  const flights: readonly TevilahFlight[] = [
    { axis: 'z', dir: 1, from: wall - 16.75, low: court, high: roof, risers: 26, lane: [-43.95, -41.96], guard: [-44.3, -43.95], foot: court - 0.3, inner: { across: [-41.96, -41.61], to: wall - 11.9 } },
    { axis: 'x', dir: -1, from: -28.4, low: roof, high: half, risers: 18, lane: [wall - 6.7, wall - 3.6], guard: [wall - 7.1, wall - 6.7], foot: roof - 0.06 },
    { axis: 'x', dir: 1, from: -36.9, low: half, high: door, risers: 18, lane: [wall - 3.2, wall + 0.02], guard: [wall - 3.6, wall - 3.2], foot: roof - 0.06 },
  ];
  /** A slab over the water of the Azarah before the first tread, and the landings: at the roof, where the way turns, and before the door. The last one goes on over the top of the wall. */
  const decks: readonly TevilahBox[] = [
    { x: [-44.2, -41.7], z: [wall - 18.3, wall - 16.8], y: [court + 0.02, court + 0.15] },
    { x: [-44.3, -42.1], z: [wall - 4.25, wall - 2.3], y: [court - 0.3, roof] },
    { x: [-39.5, -36.9], z: [wall - 7.1, wall + 0.02], y: [roof - 0.06, half] },
    { x: [-28.4, -25.66], z: [wall - 3.6, wall + 0.02], y: [roof - 0.06, door - 1.1] },
    { x: [-28.4, -25.42], z: [wall - 3.6, wall - 0.3], y: [door - 1.1, door] },
  ];
  /** Every open edge has its Ma'akeh: round the first landing, round the roof, where the way turns, and before the door. */
  const guards: readonly TevilahBox[] = [
    { x: [-44.3, -43.95], z: [wall - 4.25, wall - 2.3], y: [roof, roof + rail] },
    { x: [-43.95, -42], z: [wall - 2.65, wall - 2.3], y: [roof, roof + rail] },
    { x: [-42, -41.6], z: [wall - 11.6, wall - 4.25], y: [roof, roof + rail] },
    { x: [-42, -41.6], z: [wall - 2.65, wall], y: [roof, roof + rail] },
    { x: [-42, -26], z: [wall - 12, wall - 11.6], y: [roof, roof + rail] },
    { x: [-26.4, -26], z: [wall - 11.6, wall - 3.6], y: [roof, roof + rail] },
    { x: [-39.5, -39.1], z: [wall - 6.7, wall], y: [half, half + rail] },
    { x: [-39.5, -36.9], z: [wall - 7.1, wall - 6.7], y: [half, half + rail] },
    { x: [-28.4, -25.42], z: [wall - 3.6, wall - 3.2], y: [door, door + rail] },
    { x: [-28.8, -28.4], z: [wall - 0.28, wall + 2.88], y: [door, door + rail] },
    { x: [-28.4, -25.42], z: [wall + 2.53, wall + 2.88], y: [door, door + rail] },
  ];
  /** At the foot of each Ma'akeh of a flight a post, and its cap. Those of the first flight are on the stair itself, for the water of the Azarah runs before it. */
  const posts = flights.flatMap((flight) => [flight.guard, ...(flight.inner ? [flight.inner.across] : [])].flatMap(([a, b]): TevilahBox[] => {
    const { axis, dir, from, low, foot } = flight, first = axis === 'z', at = from + dir * (first ? 0.28 : -0.3);
    const head = first ? tevilahFlightTop(flight, from + dir * 0.6, true) + rail + cope + 0.06 : low + rail + 0.62;
    const box = (half: number, deep: number, y: Span): TevilahBox => {
      const along: Span = [at - half, at + half], across: Span = [(a + b) / 2 - deep, (a + b) / 2 + deep];
      return first ? { x: across, z: along, y } : { x: along, z: across, y };
    };
    return [box(0.3, 0.27, [foot, head]), box(0.38, 0.35, [head, head + cope])];
  }));
  return { court, roof, door, rail, cope, jut, flights, decks, guards, posts } as const;
})();
/** The height of a flight at a place on its axis: that of its tread, or with `raking` of the line over the edges of the treads. */
export function tevilahFlightTop({ dir, from, low, high, risers }: TevilahFlight, at: number, raking = false): number {
  const along = (at - from) * dir / TEVILAH_TREAD;
  return low + (high - low) * THREE.MathUtils.clamp((raking ? along : Math.floor(along + 1e-6)) + 1, 1, risers) / risers;
}
/** Where the last tread of a flight ends, and its landing begins. */
export const tevilahFlightEnd = ({ dir, from, risers }: TevilahFlight): number => from + dir * TEVILAH_TREAD * (risers - 1);

/** The same plan for the walker, with the roof of the chamber, the top of the wall and the room behind the door. */
function tevilahWayGround(): Solid[] {
  const { flights, decks, guards, posts, rail, cope, jut, roof, door: y } = TEVILAH_WAY;
  const wallAt = ERA_LAYOUT.bayis_sheni.azarah.halfWidth;
  const [x0, x1, z0, z1] = [-25.4, -14.6, wallAt - 3.3, wallAt + 6.3];
  const floor = (x: Span, z: Span, base: number, top: number): Solid => ({ x, z, base, top: () => top, aloft: true });
  return [
    ...flights.flatMap((flight): Solid[] => {
      const { axis, from, lane, guard, foot, inner } = flight;
      const at = ([a, b]: Span, to: number, jut = 0): { x: Span; z: Span } => {
        const across: Span = [a - jut, b + jut];
        const along: Span = [Math.min(from, to), Math.max(from, to)];
        return axis === 'x' ? { x: along, z: across } : { x: across, z: along };
      };
      const end = tevilahFlightEnd(flight);
      const top = (raking: boolean, up: number) => (x: number, z: number): number => tevilahFlightTop(flight, axis === 'x' ? x : z, raking) + up;
      return [
        { ...at(lane, end), base: foot, top: top(false, 0), tread: true, aloft: true },
        { ...at(guard, end, jut), base: foot, top: top(true, rail + cope), noFloor: true },
        ...(inner ? [{ ...at(inner.across, inner.to, jut), base: foot, top: top(true, rail + cope), noFloor: true }] : []),
      ];
    }),
    ...decks.map(({ x, z, y: [base, top] }) => floor(x, z, base, top)),
    ...guards.map(({ x, z, y: [low, high] }) => body(x[0] - jut, x[1] + jut, z[0] - jut, z[1] + jut, low, high + cope)),
    ...posts.map(({ x, z, y }) => body(...x, ...z, ...y)),
    floor([-42.1, -25.9], [wallAt - 12.1, wallAt + 0.1], roof - 0.8, roof),
    floor([-28.8, x0], [wallAt - 0.3, wallAt + 3.3], y - 1, y),
    // The coping juts out over the last steps.
    body(-36.9, -28.4, wallAt - 0.3, wallAt, y - 1, y + rail),
    // The room, its bath with the three steps, the spout of the aqueduct and the sheet of linen.
    floor([x0, x1], [z0, z1], y - 1, y),
    ...enclosure(x0 + 0.7, x1 - 0.7, z0 + 0.7, z1 - 0.7, 0.7, y, y + 8.3, { w: [{ a: wallAt, b: wallAt + 3, to: y + 5.6 }] }),
    body(x0 + 3.45, x1 - 0.35, z0 + 1.65, z1 - 1.65, y, y + 3),
    ...[0.4, 0.8].map((up, i) => floor([x0 + 2.6 + i * 0.4, x0 + 3.45], [wallAt - 1.1, wallAt + 0.5], y, y + up)),
    body(x0 - 0.15, x0 + 4.35, wallAt + 3.15, wallAt + 4.05, y + 1.1, y + 2),
    body(x0 + 2.76, x0 + 2.84, wallAt + 1.9, wallAt + 5.1, y + 0.9, y + 4.6),
  ];
}

function sheniGround(turns: VesselTurns, reading: ShittahOptions): Solid[] {
  const { soreg, azarah: az, nashim: nz, levels: lv, heichalEast: east, altar, altarTopY, kiyor: [kx, ky, kz] } = ERA_LAYOUT.bayis_sheni;
  const half = az.halfWidth;
  const out = half + 3;
  const [w0, w1] = [az.x0 - 3, nz.x1 + 3];
  const [nashim, yisrael, court, hall, floor] = [lv.nashim + 0.04, lv.yisrael + 0.04, lv.kohanim + 0.04, lv.ulam + 0.05, lv.ulam + 0.08];
  const gx = (nz.x0 + nz.x1) / 2;
  // Stairs outside the walls of Ezras Nashim lead to doors at the floor of the gallery, 12 amos above the court.
  const sill = lv.nashim + GALLERY.lift;
  const upperDoors = [-1, 1].map((e) => ({ a: gx + e * GALLERY.doorOffset - GALLERY.doorHalf, b: gx + e * GALLERY.doorOffset + GALLERY.doorHalf, to: sill + GALLERY.doorHigh }));
  const { nw, ne, se, sw, bend, perimeter, wilson, robinson, shushan, tadi } = HERODIAN_AMOS;
  const southYaw = HERODIAN_WALLS_AMOS.southYaw;
  const cosS = Math.cos(southYaw), sinS = Math.sin(southYaw);
  const foundation = HERODIAN_SURVEY.foundationAmos;

  // Walkable Herodian trapezoidal esplanade (y = 0.035) with base = -2.0 so walkers can traverse
  // subterranean Huldah tunnels underneath, plus open cutouts over the northern exit stairwells!
  const inSheniExitHole = (x: number, z: number): boolean => {
    for (const spec of SHENI_HULDAH_SPECS) {
      const dx = x - spec.gate[0], dz = z - spec.gate[1];
      const u = dx * cosS - dz * sinS;
      if (Math.abs(u) > spec.clearHalf) continue;
      const d = dx * sinS + dz * cosS;
      if (d >= SHENI_EXIT_D - 0.06 && d <= SHENI_SHAFT_D + 0.06) return true;
    }
    return false;
  };
  const herodianEsplanade: Solid = {
    x: [-364, 290],
    z: [-502, 520],
    base: -2.0,
    top: (x, z) => (pointInPolygon(x, z, perimeter) && !inSheniExitHole(x, z) && !inMokedFootprint(x, z) ? 0.035 : -Infinity),
  };

  // Upper perimeter enclosure walls (y = 0..12, East wall 6.4) with openings ONLY at Shushan, Tadi, Wilson & Robinson.
  // (Southern wall at y = 0 is solid across the Royal Stoa; Double & Triple Huldah Gates enter underground below!)
  const uTadi = projectOnEdge(nw, ne, tadi);
  const uShushan = projectOnEdge(ne, se, shushan);
  const westLowLen = pointDist(sw, bend);
  const uRob = projectOnEdge(sw, bend, robinson);
  const uWilLow = projectOnEdge(sw, bend, wilson);
  const uWilUp = projectOnEdge(bend, nw, wilson);
  const herodianUpperWalls: Solid[] = [
    ...edgeWallSolids(nw, ne, 0.1, 6.22, 0, 12.9, [[uTadi - 5, uTadi + 5]]),
    ...edgeWallSolids(ne, se, 0.1, 6.22, 0, 7.2, [[uShushan - 9.9, uShushan + 9.9]]),
    ...edgeWallSolids(se, sw, 0.1, 6.22, 0, 12.9),
    ...edgeWallSolids(sw, bend, 0.1, 6.22, 0, 12.9, [
      [uRob - 7.5, uRob + 7.5],
      [uWilLow - 10.4, westLowLen + 1],
    ]),
    ...edgeWallSolids(bend, nw, 0.1, 6.22, 0, 12.9, [[0, uWilUp + 10.4]]),
  ];

  // Solid subterranean retaining-wall skirts below y = 0 around all 5 edges, with clean open portals at Double & Triple Huldah Gates!
  const southPortalGaps = SHENI_HULDAH_SPECS.map((sp) => {
    const u = projectOnEdge(sw, se, sp.gate);
    return [u - sp.clearHalf, u + sp.clearHalf] as const;
  });
  const herodianRetainingSkirts: Solid[] = [
    ...edgeWallSolids(nw, ne, 0, 3.0, foundation, 0.035, [[uTadi - 2, uTadi + 2]]),
    ...edgeWallSolids(ne, se, 0, 3.0, foundation, 0.035),
    ...edgeWallSolids(sw, bend, 0, 3.0, foundation, 0.035),
    ...edgeWallSolids(bend, nw, 0, 3.0, foundation, 0.035),
    ...edgeWallSolids(sw, se, -2.2, 0.2, foundation, 0.035, southPortalGaps),
    ...SHENI_HULDAH_SPECS.flatMap((sp) => {
      const u = projectOnEdge(sw, se, sp.gate);
      return [
        orientedBox(sw, southYaw, u - sp.clearHalf, u + sp.clearHalf, -2.2, 0.2, SHENI_SILL_Y + SHENI_PORTAL_H, 0.035, true),
        orientedBox(sw, southYaw, u - sp.clearHalf, u + sp.clearHalf, -2.2, 0.2, foundation, SHENI_SILL_Y - 0.15, true),
      ];
    }),
  ];

  // Walkable Wilson's Arch / Kiponus Bridge spanning west at y = 0 from the Western Wall to the Upper City.
  const wilsonBridge: Solid[] = [
    { x: [wilson[0] - 548, wilson[0] + 6], z: [wilson[1] - 13, wilson[1] + 13], base: -66, top: () => 0 },
    body(wilson[0] - 546, wilson[0] - 2, wilson[1] + 13, wilson[1] + 14.5, -2, 2.6),
    body(wilson[0] - 546, wilson[0] - 2, wilson[1] - 14.5, wilson[1] - 13, -2, 2.6),
    // Sha'ar Kiponus inner Ein Eitam water intake chamber (noFloor keeps camera from climbing roof).
    orientedBox(wilson, HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI, -15.8, -11.4, -11.2, -5.6, 0, 5.0, true),
    // SW Azarah Wall hydraulic siphon riser tower (noFloor keeps explore camera from snapping to y = 50 amos).
    { ...body(-165.0, -161.8, 70.5, 72.5, 0, 50.0), noFloor: true },
  ];

  // Walkable Robinson's Arch bridge deck + descending southern staircase at the SW corner.
  const robinsonSteps: Solid[] = [
    { x: [robinson[0] - 48, robinson[0] + 6], z: [robinson[1] - 14.5, robinson[1] + 14.5], base: -84, top: () => 0 },
    slope('z', robinson[1] + 15.8, robinson[1] + 110, 0, -70, robinson[0] - 47, robinson[0] - 32.5),
  ];

  // Navigable Double & Triple Huldah Southern Steps + continuous vaulted subterranean tunnels + exit hoods (aligned to southYaw!).
  const chuldahTunnels: Solid[] = [];
  for (const spec of SHENI_HULDAH_SPECS) {
    const { gate, arches, clearHalf, steps } = spec;
    const landingY = SHENI_SILL_Y;
    const outerHalf = clearHalf + 2.0;

    // Facade dividing piers between portal arches (cannot walk through solid piers!)
    for (let i = 0; i < arches - 1; i++) {
      const pierC = (i - (arches - 2) / 2) * SHENI_BAY_PITCH;
      const pierHalf = SHENI_BAY_PITCH * 0.5 - SHENI_ARCH_R;
      chuldahTunnels.push(orientedBox(gate, southYaw, pierC - pierHalf, pierC + pierHalf, -1.8, 1.75, landingY, landingY + SHENI_PORTAL_H, true));
    }

    // Flush portal threshold + broad Southern Steps landing + descending Ma'alos Har HaBayis steps + cheek parapets
    chuldahTunnels.push(
      orientedBox(gate, southYaw, -clearHalf - 0.3, clearHalf + 0.3, -1.95, 0.15, landingY - 3, steps.landing / AMAH, false),
      ...southernStepSolids(gate, southYaw, steps),
    );

    chuldahTunnels.push(...huldahInteriorSolids(gate, southYaw, spec.interior));

    // Solid tunnel ashlar side walls + exit hood flanks + esplanade exit balustrades (no sideways clipping!)
    for (const s of [-1, 1] as const) {
      const u0 = s < 0 ? -outerHalf : clearHalf;
      const u1 = s < 0 ? -clearHalf : outerHalf;
      chuldahTunnels.push(
        orientedBox(gate, southYaw, u0, u1, SHENI_SHAFT_D, 0.2, landingY - 3, 0.04, true),
        orientedBox(gate, southYaw, u0, u1, SHENI_HOOD_D, SHENI_SHAFT_D + 0.05, landingY - 3, 14.5, true),
        orientedBox(gate, southYaw, u0, u1, SHENI_EXIT_D - 2.8, SHENI_HOOD_D, landingY - 3, 4.3, true),
      );
    }

    // Exit hood south gable wall strictly ABOVE esplanade slab underside (-1.55) — open below for tunnel ascent!
    chuldahTunnels.push(
      orientedBox(gate, southYaw, -outerHalf, outerHalf, SHENI_SHAFT_D - 0.2, SHENI_SHAFT_D + 1.35, -1.55, 14.5, true),
      // Vaulted roof of the exit hood
      orientedBox(gate, southYaw, -outerHalf, outerHalf, SHENI_HOOD_D, SHENI_SHAFT_D + 0.05, 11.2, 14.5, true),
      // What stands out from its walls: pilasters, their plinths and the base course.
      ...huldahHoodStones(clearHalf, outerHalf, SHENI_HOOD_D, SHENI_SHAFT_D + 1.35, SHENI_EXIT_D - 1)
        .map(({ u, d, high }) => orientedBox(gate, southYaw, ...u, ...d, -0.1, high, true)),
    );
  }

  // Walkable eastern Shushan landing (extended north to meet Kidron stairs cleanly) & northern Tadi stairs.
  const shushanFootY = terrainHeightAt((shushan[0] + 117.6) * AMAH, -16 * AMAH) / AMAH;
  const shushanDrop = Math.max(84, Math.ceil(-shushanFootY + 1.5));
  const outerStairs: Solid[] = [
    slab(shushan[0] - 2, shushan[0] + 12, -22, 10, 0),
    slope('x', shushan[0] + 12, shushan[0] + 117.6, 0, -shushanDrop, -22, -10),
    ...tadiGateSolids(),
  ];

  return [
    ...wilsonBridge,
    ...robinsonSteps,
    ...westernStreetSolids(),
    ...chuldahTunnels,
    ...outerStairs,
    herodianEsplanade,
    ...herodianUpperWalls,
    ...herodianRetainingSkirts,
    { x: [-175, 176], z: [-80.5, 80.5], base: -1, top: (x, z) => (inMokedFootprint(x, z) ? -Infinity : 0.05) },
    ...soregSides(soreg.x0, soreg.x1, soreg.halfWidth, 0.46, SOREG_PORTALS.bayis_sheni),
    // The twelve steps of the Chel run round the walls on all sides (excluding Beis HaMoked footprint).
    {
      x: [w0 - 6, w1 + 6], z: [-out - 6, out + 6], base: -1,
      top: (x, z) => (inMokedFootprint(x, z) ? -Infinity : 6 - THREE.MathUtils.clamp(Math.max(w0 - x, x - w1, Math.abs(z) - out), 0, 6)),
    },
    ...(reading.chelStepsWrap === 'three_side_wrap' ? chelWrapGround(reading.chelGeometry === 'rambam_rampart') : []),
    ...(reading.chelGeometry === 'rambam_rampart' ? chelRampartGround(courtPlan(reading)) : []),
    // Ezras Nashim with its four gates, its chambers and the columns of the gallery.
    slab(nz.x0, w1, -out, out, nashim),
    // The north and south walls: whole below the gallery floor except at the gate, and above it pierced by the four doors of the stairs outside.
    ...[[-out, -half], [half, out]].flatMap(([c0, c1]) => [
      ...wall('x', nz.x0, w1, c0!, c1!, 0, sill, [{ a: gx - 5, b: gx + 5 }]),
      ...wall('x', nz.x0, w1, c0!, c1!, sill, 31, [upperDoors[0]!, { a: gx - 5, b: gx + 5, to: 26 }, upperDoors[1]!]),
    ]),
    ...wall('z', -half, half, nz.x1, w1, 0, 31, [{ a: -5, b: 5, to: 26 }]),
    ...[nz.x1 - 40, nz.x0].flatMap((x) => [...room(x, x + 40, -half, -half + 40, lv.nashim, 10.4, 's'), ...room(x, x + 40, half - 40, half, lv.nashim, 10.4, 'n')]),
    body(nz.x1 - 34, nz.x1 - 8, -half + 12, -half + 16.5, nashim, 9),
    ...galleryGround(nz.x0, nz.x1, half, lv.nashim, reading.ezrasNashimGallery === 'four_sides'),
    // Half a round threshing floor of fifteen steps.
    nikanorSteps(nz.x0, lv.nashim),
    ...(reading.nikanorStepsCurve === 'tiferes_full_width' ? stepWingGround(STEP_WINGS.bayis_sheni) : []),
    // The gate of Nikanor, split into two height bands so all 4 Levi'im vault arches (Middos 2:6) stay open!
    ...wall('z', -out, out, az.x1, nz.x0, 0, 12, [
      { a: -25.4, b: -21.6 }, { a: -19.4, b: -15.6 }, { a: -5, b: 5 }, { a: 15.6, b: 19.4 }, { a: 21.6, b: 25.4 },
    ]),
    ...wall('z', -out, out, az.x1, nz.x0, 12, 35, [{ a: -5, b: 5, to: 33 }]),
    // The open leaves. Their line goes on through the wall, so that nobody catches on the end of a leaf or on the jamb.
    body(19.6, nz.x0, 4.6, 5, yisrael, 33), body(19.6, nz.x0, -5, -4.6, yisrael, 33),
    // Ezras Yisrael floor split cleanly around the walkable Levi'im instrument vaults (x ∈ [16, 25], |z| ∈ [15, 26]).
    slab(14, 16, -out, out, yisrael),
    slab(16, nz.x0, -15, 15, yisrael),
    slab(16, nz.x0, -out, -26, yisrael),
    slab(16, nz.x0, 26, out, yisrael),
    ...[-1, 1].flatMap((s) => {
      const [z0, z1] = s < 0 ? [-26, -15] : [15, 26];
      return [
        // Thin Ezras Yisrael roof deck (base 12.8 > camY inside vault so cameraFloor never snaps up!).
        { x: [16, 25] as Span, z: [z0, z1] as Span, base: 12.8, top: () => yisrael },
        // Walkable vault floor flush with Ezras Nashim (y = 6.04).
        { x: [16, nz.x0] as Span, z: [z0, z1] as Span, base: 5.0, top: () => nashim },
        // Instrument shelf collider against the west wall (noFloor).
        body(16.0, 17.2, z0, z1, nashim, nashim + 5.5),
      ];
    }),
    ...duchanGround(yisrael, court, half, reading.duchanSteps === 'tanna_kamma'),
    { x: [w0, 10], z: [-out, out], base: -1, top: (x, z) => (inMokedFootprint(x, z) ? -Infinity : court) },
    ...mokedUndergroundSolids(lv.kohanim, reading.beisHaMokedLambsCorner),
    ...wall('z', -half, half, w0, az.x0, 0, 46),
    ...sheniAzarahChambers(reading), ...tevilahWayGround(),
    // The chambers of Pinchas HaMalbish and Osei Chavitin open towards the central passage.
    ...room(az.x1 - 8, az.x1, -25, -13, lv.yisrael, 11, 's'),
    ...room(az.x1 - 8, az.x1, 13, 25, lv.yisrael, 11, 'n'),
    ...secondTempleAltar(altar, altarTopY, [[2, 6.6, 4], [-8, 8, 2], [-7, -7.4, 1.6], [-1, -1.5, 2.2]]),
    drum(kx, kz, 2.3, ky, 19), body(kx - 3.4, kx - 2.6, kz - 1.8, kz + 1.8, ky, 19.5),
    // Twelve steps to the Ulam, and the rooms of the House.
    ...ulamFlights(east, lv.kohanim, reading), ...secondTempleEntrance(reading, hall),
    slab(-73, east, -50, 50, hall), slab(-151, -73, -35, 35, floor),
    ...wall('z', -50, 50, -56, east, lv.ulam, 112, [{ a: -10, b: 10, to: 62 }]),
    body(-73, -56, 45, 50, lv.ulam, 112), body(-73, -56, -50, -45, lv.ulam, 112),
    // Beis HaChalifos partitions, four-amah passages and recessed knife storage.
    ...[-1, 1].flatMap((s) => [
      ...wall('x', -67, -56, s * 35 - 0.25, s * 35 + 0.25, hall, lv.ulam + 8, [{ a: -63.5, b: -59.5, to: hall + 7 }]),
      body(-64.7, -58.3, s * 44.7 - 0.3, s * 44.7 + 0.3, hall, hall + 3.9),
    ]),
    // The thirty-eight Ta'im round the Heichal, the Mesibah and the Aliyah (with the wall of the Ulam, whose wicket opens into the north-east room).
    ...herodianHouse(reading.taimPlan, reading.lionFootprint, reading.sheniAliyahProfile), ...lionFlanks(reading, lv.kohanim),
    // Paroches separating Heichal and Devir (Yoma 5:1):
    // Default: opposite-folded Double Parochos (Amah Traksin — outer open SOUTH +Z, inner open NORTH -Z beyond `AMAH_TRAKSIN.clearEdge`).
    // R' Yose (Yoma 51b): the north fold is widest at the hem. blocked() adds shoulder clearance.
    ...(reading.sheniParochesCount === 'r_yose_single'
      ? [body(-113.65, -113.35, -AMAH_TRAKSIN.clearEdge, 10, lv.ulam, 62)]
      : [
        body(AMAH_TRAKSIN.outerX, -112.88, -10, AMAH_TRAKSIN.clearEdge, lv.ulam, 62),
        body(-114.12, AMAH_TRAKSIN.innerX, -AMAH_TRAKSIN.clearEdge, 10, lv.ulam, 62),
      ]),
    ...heichalVessels(floor, [1.5, 3], turns),
  ];
}

const ERA_GROUNDS: Readonly<Record<EarlierEra, (turns: VesselTurns, reading: ShittahOptions, rishonBroadWall?: boolean, amahMeters?: number) => Solid[]>> = {
  mishkan: (turns, reading) => mishkanGround(turns, reading), shiloh: shilohGround,
  givon: (turns, reading) => mishkanGround(turns, reading, true), bayis_rishon: rishonGround, bayis_sheni_ezra: ezraGround, bayis_sheni: sheniGround,
};
/** Cache only the readings that move solids in this era. */
const eraGrounds = new Map<string, readonly Solid[]>();

function compiledGround(spec: Parameters<typeof compileToSolids>[0]): Solid[] {
  return compileToSolids(spec).map((solid): Solid => ({
    x: [solid.x0, solid.x1], z: [solid.z0, solid.z1], base: solid.y0,
    top: (x, z) => solidTop(solid, x, z),
    ...(solid.noFloor ? { noFloor: true } : {}),
  }));
}

// Compile each once, when it is first asked for. Shittah changes only select which canonical solids to use.
const shittahGrounds = new Map<keyof typeof SHITTAH_SPECS, readonly Solid[]>();
function shittahGround(id: keyof typeof SHITTAH_SPECS): readonly Solid[] {
  let solids = shittahGrounds.get(id);
  if (!solids) shittahGrounds.set(id, solids = compiledGround(SHITTAH_SPECS[id]));
  return solids;
}

const perimeters = new Map<ShittahOptions['masterLayout'], readonly Solid[]>();
function perimeterGround(layout: ShittahOptions['masterLayout']): readonly Solid[] {
  let solids = perimeters.get(layout);
  if (!solids) {
    solids = layout === 'ramchal_334x329' ? compiledGround({
      ...RAMCHAL_334_SPEC,
      // The continuous rails close each Soreg bay, leaving its specified gate clear.
      primitives: RAMCHAL_334_SPEC.primitives.map(p => p.collider === 'none' && (p.kind === 'wall' || p.id.includes('-soreg-'))
        ? { ...p, collider: 'noFloor' } : p),
    }) : [
      ...[...DEFAULT_PERIMETER].filter(b => !HOLLOW_THIRD.has(b)).map(b => FLOOR_COLLIDERS.has(b) ? flat(b) : wallBlock(b)),
      ...OUTER_GATES.map(g => flight(g.steps)), ...OUTER_GATES.flatMap(gateRoomGround), ...cornerKitchenGround(),
    ];
    perimeters.set(layout, solids);
  }
  return solids;
}

function compactKitchen(): Solid {
  const { x, y, z } = NORTH_KITCHEN;
  const [dx, , dz] = RAMCHAL_MASTER_DIMS.kitchenOffset;
  return body(x[0] + dx, x[1] + dx, z[0] + dz, z[1] + dz, ...y);
}

const SOREG_SPECS = { ring: 'soreg_chel', nashim: 'soreg_chel_nashim', rear: 'soreg_chel_rear' } as const satisfies Record<SoregKind, keyof typeof SHITTAH_SPECS>;
/** The Soreg with the level promenade of the Chel inside it (Middos 2:3), by reading. The fence comes from its spec, with its openings clear. The promenade is compiled once, from the same `chelStrips` and CHEL.height as the picture. */
const CHEL_GROUND = new Map<SoregKind, readonly Solid[]>();
function chelGround(kind: SoregKind): readonly Solid[] {
  let solids = CHEL_GROUND.get(kind);
  if (!solids) {
    CHEL_GROUND.set(kind, solids = [...shittahGround(SOREG_SPECS[kind]).filter(({ noFloor }) => noFloor), ...chelStrips(kind).map(({ axis, a, b, inner, out }): Solid => {
      const along: Span = [Math.min(a, b), Math.max(a, b)];
      const across: Span = [Math.min(inner, inner + out * CHEL.width), Math.max(inner, inner + out * CHEL.width)];
      return {
        x: axis === 'x' ? along : across, z: axis === 'x' ? across : along, base: 0,
        top: () => CHEL.height,
      };
    })]);
  }
  return solids;
}
/** Which lengths of the Soreg and the Chel stand with this reading: round the Inner Court, wider to the east for Ezras Nashim, and behind the House with no building there. */
const chelOf = ({ outerCourt, ezrasNashim, westernBuilding }: ShittahOptions): readonly Solid[] => outerCourt !== 'soreg_chel' ? [] : [
  ...chelGround(ezrasNashim === 'included' ? 'nashim' : 'ring'),
  ...(westernBuilding === 'open_yard' ? chelGround('rear') : []),
];

/** An upright vessel of the Third House that has turned a quarter about its own middle. */
const turnedItem = ({ size: [w, h, d], ...rest }: Item): Item => ({ ...rest, size: [d, h, w] });
/**
 * A step of the stone before the Menorah after the quarter turn. It stands east of the Menorah and goes round to the north,
 * to the side of the room: (x, z) from the middle comes to (z, -x). See `quarterTurn` in builders/shittahVisuals.ts.
 */
const turnedStep = ({ x, y, z }: Bounds): Bounds => {
  const [px, , pz] = MENORAH.position;
  return { x: [px + z[0] - pz, px + z[1] - pz], y, z: [pz - x[1] + px, pz - x[0] + px] };
};
/** The figures of the great Cheruvim reach 1.24 amos from their middle below the wings. */
const KERUV_RADIUS = 1.2;

/** The vessels of the Third House that a reading turns, enlarges or takes away. */
function thirdVessels(reading: ShittahOptions): Solid[] {
  const { vesselOrientation, incenseAltar, thirdTempleCheruvim } = reading;
  const dx = evenHashtiyahDx(reading);
  const turns = vesselTurns(vesselOrientation);
  const altar: Item = incenseAltar === 'yechezkel_2x2x3'
    ? { ...MIZBEACH_HAZAHAV, size: [CEDAR_ALTAR.size, CEDAR_ALTAR.height, CEDAR_ALTAR.size] }
    : MIZBEACH_HAZAHAV;
  const aron: Item = { ...ARON, position: [ARON.position[0] + dx, ARON.position[1], ARON.position[2]] };
  const cheruvim = ARON.solomonCheruvim.map(({ position: [x, y, z], size: [, h] }) => drum(x + dx, z, KERUV_RADIUS, y, y + h));
  return [
    ...MENORAH.evenHamaalos.map((step) => flat(turns.menorah ? turnedStep(step) : step)),
    around(turns.menorah ? turnedItem(MENORAH) : MENORAH),
    around(turns.shulchan ? turnedItem(SHULCHAN) : SHULCHAN),
    around(altar),
    around(aron),
    ...(thirdTempleCheruvim === 'included' ? cheruvim : []),
  ];
}

function outerCourtGround(reading: ShittahOptions): readonly Solid[] {
  const ramchal = reading.masterLayout === 'ramchal_334x329';
  const perimeter = perimeterGround(reading.masterLayout);
  const chambers = reading.lishkosHakodesh === 'ramchal_pillars'
    ? [...shittahGround('lishkos_ramchal'), ramchal ? compactKitchen() : wallBlock(NORTH_KITCHEN)]
    : reading.lishkosHakodesh === 'two_rows'
      ? [...twoRowLishkosGround(), ...(ramchal ? [] : LISHKOS_HAKODESH.map(l => wallBlock(l.kitchen)))]
      : TWO_ROW_LISHKOS.map(wallBlock);
  if (ramchal) return [...perimeter, ...chambers];
  return [
    ...perimeter, ...chambers, ...chelOf(reading),
    ...(reading.westernBuilding === 'binyan' ? [wallBlock(BINYAN_ACHORAI.bounds), flat(BINYAN_ACHORAI.plinth)] : []),
    ...(reading.ritzpah === 'on_columns' ? shittahGround('ritzpah_on_columns') : []),
    ...(reading.gateEilim === 'sixty_amos' ? shittahGround('gate_eilim_60') : []),
  ];
}

let innerGateSolids: readonly Solid[] | undefined;
const innerGateRooms = (): readonly Solid[] => (innerGateSolids ??= INNER_GATES.flatMap(gateRoomGround));

const thirdGround = (
  reading: ShittahOptions,
  existingPlatformOn = true,
): readonly Solid[] => [
  ...outerCourtGround(reading),
  ...(existingPlatformOn ? existingPlatformGround() : SHARED_APPROACHES),
  ...FIXED_TEMPLE, ...innerGateRooms(),
  ...(reading.duchanSteps === 'tanna_kamma'
    ? ([-1, 1] as const).flatMap((s) => {
      const z0 = s < 0 ? -20 : 6;
      const z1 = s < 0 ? -6 : 20;
      return [
        body(38.2, 38.6, z0, z1, 4.0, 5.2),
        slope('x', 29, 32, 4.0, 5.5, z0, z1),
      ];
    })
    : DUCHAN.steps.map(flat)),
  ...(reading.heichalDoors === 'rabbi_yehudah' ? HEICHAL.doorsArtzmita : HEICHAL.doors).map(wallBlock),
  ...thirdVessels(reading),
  ...kevesh(reading.keveshDirection),
  ...(reading.altarYesod === 'all_round' ? shittahGround('yesod_all_round') : []),
  ...(reading.paroches === 'offset' ? shittahGround('paroches_offset') : PARTITION.paroches.map(wallBlock)),
  ...(reading.shlishiUlamPortalWidth === 'radak_14_amos' ? ULAM_PORTAL_CHEEKS.map(wallBlock) : []),
  ...(reading.ezrasNashim === 'included' ? shittahGround('ezras_nashim_third') : []),
  ...(reading.ezrasNashim === 'included' && reading.nikanorStepsCurve === 'tiferes_full_width' ? stepWingGround(STEP_WINGS.bayis_shlishi) : []),
  ...(reading.shlishiCourtElevations === 'malbim_step_eilim' ? shittahGround('malbim_step_eilim') : []),
  ...(reading.shlishiCourtElevations === 'malbim_step_eilim' && reading.ezrasNashim !== 'included' ? shittahGround('malbim_step_eilim_inner_east') : []),
];

/** The wooden Hakhel Bimah stands only during the Hakhel assembly — never on ordinary days. */
let hakhelPlatformActive = false;
export function setHakhelPlatformActive(active: boolean): void {
  hakhelPlatformActive = active;
}
/** Compatibility hook retained for storyStage.ts; ordinary days never erect the Hakhel platform. */
export function putHakhelPlatformAway(_by: 'festival' | 'story', _away: boolean): void {}
/** The platform of the king in the Second Houses during Hakhel, up to its rail. See `HAKHEL_PLATFORM`. */
function hakhelPlatformGround(era: 'bayis_sheni' | 'bayis_sheni_ezra', where: ShittahOptions['hakhelBimahLocation']): Solid[] {
  const { half, plinth, deck, rail, steps, tread, stairHalf, places } = HAKHEL_PLATFORM;
  const [cx, cz] = places[where];
  const { levels } = ERA_LAYOUT[era];
  const floor = where === 'ezras_nashim' ? levels.nashim : where === 'azarah_court' ? levels.yisrael : 0;
  const solid = (x0: number, x1: number, reach: number, height: number): Solid => ({
    x: [x0, x1], z: [cz - reach, cz + reach], base: floor, noFloor: true,
    top: () => (hakhelPlatformActive ? floor + height : -Infinity),
  });
  return [solid(cx - half - plinth, cx + half + plinth, half + plinth, deck + rail), solid(cx - half - steps * tread, cx - half, stairHalf, deck)];
}

/** Everything that carries or stops a walker in an era. */
function groundOf(
  era: TempleEraId,
  reading: ShittahOptions = DEFAULT_SHITTAH,
  existingPlatformOn = true,
  rishonBroadWall = true,
  amahMeters: number = BASE_AMAH_METERS,
): readonly Solid[] {
  if (era === 'bayis_shlishi') return thirdGround(reading, existingPlatformOn);
  // The close rows of vessels in Bayis Rishon have no room to turn, and stay as they are (see `applyToEra` in builders/shittahVisuals.ts).
  const orientation = era === 'bayis_rishon' ? DEFAULT_SHITTAH.vesselOrientation : reading.vesselOrientation;
  const entrance = era === 'bayis_sheni' || era === 'bayis_sheni_ezra'
    ? `:${reading.heichalDoors}:${reading.ulamRovadin}:${reading.duchanSteps}:${reading.sheniParochesCount}:${reading.nikanorStepsCurve}:${reading.hakhelBimahLocation}`
    : '';
  const plan = era === 'bayis_sheni' ? `:${reading.lionFootprint}:${reading.sheniChambersOrder}:${reading.taimPlan}:${reading.sheniAliyahProfile}:${reading.ezrasNashimGallery}:${reading.lishkasHaEtzLayout}:${reading.beisHaMokedLambsCorner}:${reading.chelGeometry}:${reading.chelStepsWrap}` : '';
  const stone = era === 'bayis_rishon' || era === 'bayis_sheni_ezra' || era === 'bayis_sheni' ? `:${reading.evenHashtiyah}` : '';
  const mishkanExtra = era === 'mishkan' || era === 'givon' ? `:${reading.mishkanCourtyardMasach}:${reading.mishkanAltarHeight}:${era === 'mishkan' && reading.mishkanTwoAronos}` : era === 'shiloh' ? `:${reading.mishkanAltarHeight}` : '';
  const rishonExtra = era === 'bayis_rishon' ? `:${rishonBroadWall ? 'bw1' : 'bw0'}:${reading.rishonYatziaStairs}:${amahMeters}` : '';
  const key = `${era}:${orientation}${entrance}${plan}${stone}${mishkanExtra}${rishonExtra}`;
  let solids = eraGrounds.get(key);
  if (!solids) {
    solids = ERA_GROUNDS[era](vesselTurns(orientation), reading, rishonBroadWall, amahMeters);
    if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') solids = [...solids, ...hakhelPlatformGround(era, reading.hakhelBimahLocation)];
    eraGrounds.set(key, solids);
  }
  return solids;
}

/** The highest place on today's Mount where people walk: the raised court. In amos, with some room above it. */
const TODAY_HIGHEST = TODAY_MOUNT.court / AMAH + 1;
let todaySolids: readonly Solid[] | undefined;
/**
 * What carries or stops a walker while today's Mount stands alone, in amos: the esplanade with its walls, the raised court with
 * its stairs, the prayer court, the Southern Steps before the closed Chuldah Gates, and the large buildings.
 */
function todayGround(): readonly Solid[] {
  if (todaySolids) return todaySolids;
  const { esplanade, court, plaza, parapet, raisedCourt, prayerCourt, courtStairs, courtSteps } = TODAY_MOUNT;
  const { nw, ne, se, sw, bend, perimeter, goldenGate, doubleGate, tripleGate } = HERODIAN_AMOS;
  const [floor, terrace] = [esplanade / AMAH, court / AMAH];
  const deck = (outline: readonly Point2[], base: number, top: (x: number) => number, noFloor = false): Solid => {
    const [xs, zs] = [outline.map(([x]) => x), outline.map(([, z]) => z)];
    return {
      x: [Math.min(...xs), Math.max(...xs)], z: [Math.min(...zs), Math.max(...zs)], base, noFloor,
      top: (x, z) => (pointInPolygon(x, z, outline) ? top(x) : -Infinity),
    };
  };
  const southYaw = HERODIAN_WALLS_AMOS.southYaw, eastYaw = HERODIAN_WALLS_AMOS.eastYaw;
  // The octagon with its four porches, the southern hall with its wings, and the gatehouse of Sha'ar HaRachamim.
  const octagon = Array.from({ length: 8 }, (_, i): Point2 => {
    const a = (i + 0.5) * Math.PI / 4;
    return [HERODIAN_SURVEY.stoneX + 27.6 * Math.sin(a) / AMAH, 27.6 * Math.cos(a) / AMAH];
  });
  const hall = ([[873, 1063, 1645.7, 1949], [1063, 1080, 1645.7, 1688], [616, 873, 1880, 1951], [641, 692, 1679, 1880], [1063, 1272, 1880, 1941]] as const)
    .map(([u0, u1, v0, v1]) => {
      const [[x0, z0], [x1, z1]] = [photoAmos(u0, v0), photoAmos(u1, v1)];
      return { ...body(x0, x1, z0, z1, floor - 1, floor + 14), noFloor: true };
    });
  const gates = ([[doubleGate, 2], [tripleGate, 3]] as const).flatMap(([gate, bays]) => {
    const steps = southernSteps('presentDay', bays, terrainHeightAt);
    const jambs = Array.from({ length: bays * 2 }, (_, i) => ((i >> 1) - (bays - 1) / 2) * 5.4 + (i % 2 ? 2.45 : -2.45));
    return [
      ...southernStepSolids(gate, southYaw, steps, 0),
      ...jambs.map((u) => orientedBox(gate, southYaw, (u - 0.25) / AMAH, (u + 0.25) / AMAH, 0, 0.65 / AMAH, steps.landing / AMAH, steps.landing / AMAH + 16)),
    ];
  });
  const stairs = courtStairs.flatMap(({ at, yaw, bays, run }) => {
    const origin = offsetToAmos(at), half = (bays * 3.5 + 1) / 2 / AMAH, tread = run / courtSteps;
    const flight = orientedBox(origin, yaw, -half, half, 0, run / AMAH, floor - 1, terrace, false);
    flight.tread = true;
    const inside = flight.top;
    flight.top = (x, z) => {
      if (inside(x, z) === -Infinity) return -Infinity;
      const d = ((x - origin[0]) * Math.sin(yaw) + (z - origin[1]) * Math.cos(yaw)) * AMAH;
      return courtStairTop(THREE.MathUtils.clamp(Math.ceil(d / tread) - 1, 0, courtSteps - 1)) / AMAH;
    };
    const piers = Array.from({ length: bays + 1 }, (_, i) => {
      const [u, wide] = [(i - bays / 2) * 3.5, i === 0 || i === bays ? 0.55 : 0.4];
      return orientedBox(origin, yaw, (u - wide) / AMAH, (u + wide) / AMAH, (-0.8 - wide) / AMAH, (-0.8 + wide) / AMAH, terrace, terrace + 14);
    });
    return [flight, ...piers];
  });
  const uGolden = projectOnEdge(ne, se, goldenGate);
  return (todaySolids = [
    deck(perimeter, HERODIAN_SURVEY.foundationAmos, () => floor),
    ...([[nw, ne], [ne, se], [se, sw], [sw, bend], [bend, nw]] as const).flatMap(([a, b]) =>
      edgeWallSolids(a, b, 0, parapet.depth / AMAH, floor - 1, floor + parapet.height / AMAH)),
    deck(raisedCourt.map(offsetToAmos), floor - 1, () => terrace),
    deck(prayerCourt.map(offsetToAmos), plaza / AMAH - 40, (x) => prayerCourtLevel((x - HERODIAN_SURVEY.stoneX) * AMAH) / AMAH),
    ...gates,
    ...stairs,
    deck(octagon, terrace - 1, () => terrace + 24, true),
    ...[0, 1, 2, 3].map((i) => orientedBox([HERODIAN_SURVEY.stoneX, 0], i * Math.PI / 2, -4.5 / AMAH, 4.5 / AMAH, 24.7 / AMAH, 27.3 / AMAH, terrace, terrace + 12)),
    ...hall,
    orientedBox(ne, eastYaw, uGolden - 9.3 / AMAH, uGolden + 9.3 / AMAH, -4.5 / AMAH, 20.5 / AMAH, floor - 25, floor + 12.5),
  ]);
}

/**
 * Height of the ground in an era, in amos: the courts, the steps as even slopes, the ramp and the top of
 * the altar, and the floors of the House. Walls and vessels do not count as ground. `reading` is the one in view.
 */
export function groundElevationAt(
  x: number, z: number, era: TempleEraId = 'bayis_shlishi', existingPlatformOn = true, reading: ShittahOptions = DEFAULT_SHITTAH,
): number {
  let best: number = era === 'givon' ? givonGround(x, z) : LEVELS.approach;
  for (const solid of groundOf(era, reading, existingPlatformOn)) {
    if (solid.noFloor || solid.overhead || x < solid.x[0] || x > solid.x[1] || z < solid.z[0] || z > solid.z[1]) continue;
    const top = solid.top(x, z);
    if (top <= HIGHEST[era] && top > best) best = top;
  }
  return best;
}


function isTallWallHit(solid: Solid, x: number, y: number, z: number, pad: number): boolean {
  if (!solid.noFloor) return false;
  if (x < solid.x[0] - pad || x > solid.x[1] + pad || z < solid.z[0] - pad || z > solid.z[1] + pad) return false;
  if (y < solid.base - 0.3) return false;
  const top = solid.top(x, z);
  return top - solid.base >= 6 && y <= top + 0.3;
}

function solidContainsPoint(solid: Solid, x: number, y: number, z: number): boolean {
  if (x < solid.x[0] || x > solid.x[1] || z < solid.z[0] || z > solid.z[1] || y < solid.base) return false;
  return y <= solid.top(x, z);
}

// e is eased progress. Sampling it uniformly covers the fast middle of the flight too.
function flightPoint(out: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, rise: number, e: number): THREE.Vector3 {
  out.lerpVectors(from, to, e);
  out.y += Math.sin(Math.PI * e) * rise;
  return out;
}

const FOOT_PROBES = [[0, 0], [0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]] as const;
/** Headings to try, as cosine and sine of a turn, when a walker brushes the corner of a jamb or the side of a column. */
const GLANCING_TURNS: readonly (readonly [number, number])[] = [30, -30, 60, -60]
  .map((deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)] as const);
const BODY_PROBE_DIRS: readonly (readonly [number, number])[] = Array.from(
  { length: 8 },
  (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)] as const,
);
const CELL = 12;
/**
 * Pushes one short step out of walls: from `at` by `(dx, dz)`, with a body of `radius`, between walls packed as
 * `[x0, z0, x1, z1, yMin, yMax]` in amos. A wall counts while `yMin <= y < yMax`. The array of walls is the same
 * object until the ground changes. Returns the new place, or null to leave the step to `WalkGround`.
 */
export type ExternalWallStepper = (
  at: ArrayLike<number>, dx: number, dz: number, radius: number, walls: Float64Array,
) => ArrayLike<number> | null;

export class WalkGround {
  private readonly next: Triple = [0, 0, 0];
  private externalStepper: ExternalWallStepper | null = null;
  private packedWalls: Float64Array | null = null;
  private readonly externalAt: Triple = [0, 0, 0];
  private era: TempleEraId = 'bayis_shlishi';
  private reading: ShittahOptions = DEFAULT_SHITTAH;
  private existingPlatform = true;
  private rishonBroadWall = true;
  private presentOnly = false;
  private solids: readonly Solid[] = [];
  private readonly grid = new Map<number, Map<number, number[]>>();
  private readonly largeSolids: number[] = [];
  private readonly flightSample = new THREE.Vector3();
  private stamps = new Int32Array(0);
  private candidates = new Int32Array(0);
  private queryStamp = 0;

  constructor() { this.refreshSolids(); }

  private indexSolids(solids: readonly Solid[]): void {
    if (this.solids === solids) return;
    this.solids = solids;
    this.packedWalls = null;
    this.grid.clear();
    this.largeSolids.length = 0;
    this.stamps = new Int32Array(solids.length);
    this.candidates = new Int32Array(solids.length);
    for (let i = 0; i < solids.length; i++) {
      const { x, z } = solids[i]!;
      if (x[1] - x[0] > 48 || z[1] - z[0] > 48 || x[1] < x[0] || z[1] < z[0]) {
        this.largeSolids.push(i);
        continue;
      }
      for (let u = Math.floor(x[0] / CELL); u <= Math.floor(x[1] / CELL); u++) {
        let column = this.grid.get(u);
        if (!column) this.grid.set(u, column = new Map());
        for (let v = Math.floor(z[0] / CELL); v <= Math.floor(z[1] / CELL); v++) {
          let cell: number[] | undefined = column.get(v);
          if (!cell) column.set(v, cell = []);
          cell.push(i);
        }
      }
    }
  }

  // Scratch belongs to one scan. Include a rounding margin for padded faces
  // exactly on cell boundaries. Very long flights are cheaper to scan directly.
  private query(x: number, z: number, pad: number, endX = x, endZ = z): number {
    const margin = Math.max(0, pad) + 1e-8;
    const left = Math.floor((Math.min(x, endX) - margin) / CELL);
    const right = Math.floor((Math.max(x, endX) + margin) / CELL);
    const low = Math.floor((Math.min(z, endZ) - margin) / CELL);
    const high = Math.floor((Math.max(z, endZ) + margin) / CELL);
    const { candidates, stamps, largeSolids } = this;
    if (!((right - left + 1) * (high - low + 1) <= this.solids.length)
      || !Number.isSafeInteger(right) || !Number.isSafeInteger(high)) {
      for (let i = 0; i < this.solids.length; i++) candidates[i] = i;
      return this.solids.length;
    }
    if (++this.queryStamp > 0x7fffffff) {
      stamps.fill(0);
      this.queryStamp = 1;
    }
    candidates.set(largeSolids);
    let count = largeSolids.length;
    for (let u = left; u <= right; u++) {
      const column = this.grid.get(u);
      if (!column) continue;
      for (let v = low; v <= high; v++) {
        const cell: number[] | undefined = column.get(v);
        if (!cell) continue;
        for (let j = 0; j < cell.length; j++) {
          const i = cell[j]!;
          if (stamps[i] === this.queryStamp) continue;
          stamps[i] = this.queryStamp;
          candidates[count++] = i;
        }
      }
    }
    return count;
  }

  private amahMeters = BASE_AMAH_METERS;
  /** Where the free treads of the south stairs of the hill begin in Bayis Rishon, in metres. */
  private hillTreads = Infinity;

  /** The reading and the platform that this ground shows, for `groundElevationAt`. */
  get activeReading(): ShittahOptions { return this.reading; }
  get existingPlatformOn(): boolean { return this.existingPlatform; }
  get rishonBroadWallOn(): boolean { return this.rishonBroadWall; }
  /** The highest floor of this ground, in amos. */
  get highest(): number { return this.presentOnly ? TODAY_HIGHEST : HIGHEST[this.era]; }
  get activeAmahMeters(): number { return this.amahMeters; }
  get eyeHeightAmos(): number { return EYE_HEIGHT_METERS / this.amahMeters; }
  get walkSpeedAmosPerSec(): number { return WALK_SPEED_METERS_PER_SEC / this.amahMeters; }
  get girthAmos(): number { return GIRTH_METERS / this.amahMeters; }

  setAmahStandard(id: AmahStandardId): void {
    this.setAmahMeters(AMAH_STANDARDS[id].meters);
  }

  setAmahMeters(amahMeters: number): void {
    if (!Number.isFinite(amahMeters) || amahMeters <= 0) throw new RangeError('Invalid amah length');
    if (this.amahMeters === amahMeters) return;
    this.amahMeters = amahMeters;
    this.packedWalls = null;
    this.refreshSolids();
  }

  private get xOffset(): number { return SCALE_PIVOT_AMOS[0] * (BASE_AMAH_METERS - this.amahMeters); }
  worldX(x: number): number { return this.amahMeters === BASE_AMAH_METERS ? x * AMAH : x * this.amahMeters + this.xOffset; }
  amosX(x: number): number { return this.amahMeters === BASE_AMAH_METERS ? x / AMAH : (x - this.xOffset) / this.amahMeters; }

  private refreshSolids(): void {
    const solids = this.presentOnly ? todayGround() : groundOf(this.era, this.reading, this.existingPlatform, this.rishonBroadWall, this.amahMeters);
    if (this.era === 'bayis_rishon') this.hillTreads = (rishonSouthWay(this.amahMeters)?.z[3] ?? 0) * this.amahMeters || SOUTH_STAIR.from + SOUTH_TREADS.tread;
    if (this.amahMeters === BASE_AMAH_METERS) {
      this.indexSolids(solids);
      return;
    }
    // The surveyed platform and common approaches are siblings of the scaled Temple root.
    // Read their fixed world coordinates through the current canonical frame.
    const fixed = new Set(this.presentOnly ? solids : this.era === 'givon' ? GIVON_SPRING_WALLS : this.era === 'bayis_shlishi' && this.existingPlatform ? existingPlatformGround() : this.era === 'bayis_rishon' ? rishonApproaches() : SHARED_APPROACHES);
    const scale = this.amahMeters / BASE_AMAH_METERS;
    const fromBaseX = (x: number) => this.amosX(x * AMAH);
    this.indexSolids(solids.map((solid) => fixed.has(solid) ? {
      x: [fromBaseX(solid.x[0]), fromBaseX(solid.x[1])],
      z: [solid.z[0] / scale, solid.z[1] / scale],
      base: solid.base / scale,
      top: (x, z) => solid.top(this.worldX(x) / AMAH, z * scale) / scale,
      noFloor: solid.noFloor,
      tread: solid.tread,
    } : solid));
  }

  /** The paving of the city at a point, in metres. A road that is more than a step above `feet` is passed by, and does not lift him. */
  cityFloor(x: number, z: number, feet = Infinity): number | null {
    if (this.presentOnly || !hasChizkiyahuTunnel(this.era)) return null;
    if (this.era === 'bayis_rishon') {
      const road = ophelWayFloor(x, z);
      if (road !== null && road <= feet + STEP * this.amahMeters) return road;
    }
    const landing = (this.era === 'bayis_sheni' ? pilgrimageFloor(x, z) : null) ?? shiloachLanding(x, z, this.era);
    if (landing !== null || this.era === 'bayis_shlishi' || this.era === 'bayis_sheni') return landing;
    const shelf = earlyBasinHeight(x, z);
    return Number.isFinite(shelf) ? Math.max(shelf, terrainHeightAt(x, z)) : null;
  }

  private baseFloor(x: number, z: number, height = Infinity): number {
    const scale = this.amahMeters / BASE_AMAH_METERS;
    const [wx, wz] = [this.worldX(x), z * this.amahMeters];
    if (this.presentOnly) {
      // Beyond the edge of an excavation he comes down from its paving to the hill within 3 m.
      const { away, height: paving } = todayPaving(wx - HERODIAN_SURVEY.originX, wz, (px, pz) => terrainHeightAt(px + HERODIAN_SURVEY.originX, pz));
      const hill = hillBySteps(wx, wz, away);
      return THREE.MathUtils.lerp(Math.max(hill, paving), hill, Math.min(1, away / 3)) / this.amahMeters;
    }
    if (this.era === 'givon') return givonGround(wx / AMAH, z * scale, height * scale) / scale;
    // The flights of Herod's Mount take the size of the amah, and those before the platform under the Third House do not.
    const steps = this.era === 'bayis_sheni' ? southernStepsAway(x, z, SHENI_HULDAH_SPECS)
      : this.era === 'bayis_shlishi' && this.existingPlatform ? southernStepsAway(wx / AMAH, wz / AMAH, EXISTING_HULDAH_SPECS) : Infinity;
    const ground = steps < DRAWN_HILL.reach + DRAWN_HILL.fade && (Math.abs(wx / AMAH) > TERRACE || Math.abs(wz / AMAH) > TERRACE)
      ? hillBySteps(wx, wz, steps) / this.amahMeters
      : scale === 1 ? baseGround(x, z) : baseGround(wx / AMAH, wz / AMAH) / scale;
    // The Temple scales about the Even HaShtiyah, the surveyed hillside does not.
    // Keep it below the treads and grade back to it beyond the last riser.
    if (this.era === 'bayis_sheni' && z < HERODIAN_AMOS.tadi[1]) {
      const d = tadiDistance(x, z);
      const { foot, drop } = tadiStairs();
      if (d >= 5 && d < foot + 12) return THREE.MathUtils.lerp(-drop, ground, THREE.MathUtils.clamp((d - foot) / 12, 0, 1));
    }
    const landing = this.cityFloor(wx, wz, height * this.amahMeters);
    return landing === null ? ground : landing / this.amahMeters;
  }

  setShittah(options: Partial<ShittahOptions>): void {
    const next = { ...this.reading, ...options };
    if (options.sheniParochesCount === 'double_traksin' && options.yomKippurHeichalRoute === undefined) {
      next.yomKippurHeichalRoute = 'south_altar_menorah';
    }
    this.reading = coupledShittah(next);
    this.refreshSolids();
  }

  setEra(era: TempleEraId): void {
    this.era = era;
    this.refreshSolids();
  }

  setExistingPlatform(on: boolean): void {
    if (this.existingPlatform === on) return;
    this.existingPlatform = on;
    if (this.era === 'bayis_shlishi') {
      this.refreshSolids();
    }
  }

  /** Whether today's Mount stands alone on its hill. Then nothing of the model carries or stops the walker. */
  get presentDayOnly(): boolean { return this.presentOnly; }
  setPresentDayOnly(active: boolean): void {
    if (this.presentOnly === active) return;
    this.presentOnly = active;
    this.refreshSolids();
  }

  setRishonBroadWall(on: boolean): void {
    if (this.rishonBroadWall === on) return;
    this.rishonBroadWall = on;
    if (this.era === 'bayis_rishon') {
      this.refreshSolids();
    }
  }

  channel(x: number, z: number, height: number): ChannelSection | null {
    return this.presentOnly ? null : chizkiyahuTunnelInfo(this.worldX(x), z * this.amahMeters, this.era, height * this.amahMeters);
  }

  /** Only the two-amah exterior Tadi treads, and those of the south stairs of the hill in Bayis Rishon (0.72 m), need a rise/drop greater than an ordinary step. */
  private stepHeight(x: number, z: number): number {
    if (!this.presentOnly && this.era === 'bayis_sheni' && z < HERODIAN_AMOS.tadi[1]) {
      const d = tadiDistance(x, z);
      if (d >= 5.5 && d <= tadiStairs().foot + 0.5) return tadiStairs().rise + 1e-6;
    }
    const south = z * this.amahMeters;
    // The last step, on to the apron at the foot of the stairs, is at the end of the last tread. One stride before the first riser he
    // already lifts his foot over it.
    if (!this.presentOnly && this.era === 'bayis_rishon' && south > this.hillTreads - 0.3 * this.amahMeters && south < SOUTH_STAIR.to + 1 && Math.abs(this.worldX(x) - SOUTH_STAIR.cross) < SOUTH_STAIR.halfWidth) {
      return SOUTH_TREADS.rise / this.amahMeters + 1e-6;
    }
    return STEP;
  }

  /** The street prop that a walker would stand in there. */
  private streetSolidAt(x: number, z: number, feet: number): StreetSolid | null {
    if (this.presentOnly || this.era !== 'bayis_sheni') return null;
    for (const find of streetSolids) {
      const solid = find(this.worldX(x), z * this.amahMeters, feet * this.amahMeters, GIRTH_METERS);
      if (solid) return solid;
    }
    return null;
  }

  /**
   * A street prop can come to the place where a walker stands. Then he goes straight out of it, by the nearest of its four sides that
   * is open: no wall in the way, the ground never more than one step from his feet, and on paving never off it or against its kerb.
   * Nothing else moves him, so without a prop he stays where he is. Null when no side is open.
   */
  besideStreetSolid(at: Vec3): Vec3 | null {
    const [x, feet, z] = at;
    const solid = this.channel(x, z, feet) ? null : this.streetSolidAt(x, z, feet);
    if (!solid) return at;
    const { toProp: { elements: e }, long, deep } = solid;
    const wx = this.worldX(x), wz = z * this.amahMeters;
    const along = e[0]! * wx + e[8]! * wz + e[12]!, across = e[2]! * wx + e[10]! * wz + e[14]!;
    const ways: Vec3[] = [[e[0]!, e[8]!, long - along], [-e[0]!, -e[8]!, long + along], [e[2]!, e[10]!, deep - across], [-e[2]!, -e[10]!, deep + across]];
    const paved = this.cityFloor(wx, wz) !== null;
    for (const [dx, dz, left] of ways.sort((a, b) => a[2] - b[2])) {
      let to = feet;
      // A little farther where another prop stands close by, but not all along that one.
      for (let far = 0.05; far < left + 0.7; far += 0.05) {
        const px = wx + dx * far, pz = wz + dz * far, ax = this.amosX(px), az = pz / this.amahMeters;
        to = this.floor(ax, az, to);
        if (Math.abs(to - feet) > STEP || this.blocked(ax, az, to, false) || (paved && this.cityFloor(px, pz) === null)) break;
        if (this.streetSolidAt(ax, az, to)) continue;
        if (!paved || BODY_PROBE_DIRS.every(([u, v]) => this.cityFloor(px + u * GIRTH_METERS, pz + v * GIRTH_METERS) !== null)) return [ax, to, az];
      }
    }
    return null;
  }

  /** True when a walker whose feet are at that height has no room there. `props`: whether the street props count. */
  blocked(x: number, z: number, feet: number, props = true): boolean {
    if (Math.abs(x) > OUTER_WALK || z < -OUTER_WALK || z > OUTER_WALK_SOUTH) return true;
    const channel = this.channel(x, z, feet);
    if (channel) return channel.offset > TUNNEL_WALK_RADIUS + 1e-6;
    const wz = z * this.amahMeters;
    if (!this.presentOnly && springhouseBlocks(this.worldX(x), wz, feet * this.amahMeters, this.era)) return true;
    if (props && this.streetSolidAt(x, z, feet)) return true;
    if (!this.presentOnly && this.era === 'givon') {
      const scale = this.amahMeters / AMAH;
      const [hillX, hillZ] = [this.worldX(x) / AMAH, z * scale];
      if (givonPoolBlocked(hillX, hillZ, feet * scale) || insideGivonHouse(hillX, hillZ, 0.5)) return true;
    }
    // The exit rises into the north gate below the esplanade. Keep deck traffic
    // on the upper level and test the lower route against its own side walls.
    const underTadi = !this.presentOnly && this.era === 'bayis_sheni' && feet < -1.8 && inTadiStairwell(x, z);
    const ceilY = underTadi ? -2 : feet + BODY_HEIGHT_METERS / this.amahMeters;
    const stepY = feet + this.stepHeight(x, z);
    // Gently slim shoulder clearance inside the 1-amah Amah Traksin corridor (Yoma 5:1)
    // so walkers get ±0.17 amos of steering margin while all curtain faces stay 100% blocked.
    const inTraksin = (this.era === 'bayis_sheni' || this.era === 'bayis_sheni_ezra')
      && x >= -114.4 && x <= -112.6 && Math.abs(z) <= 10.2
      && ((feet >= ERA_LAYOUT[this.era].levels.ulam - 0.5 && feet <= ERA_LAYOUT[this.era].levels.ulam + 2.0)
        // The two upper Parochos of the Aliyah stand as close together.
        || (this.era === 'bayis_sheni' && Math.abs(feet - ERA_LAYOUT.bayis_sheni.mesibah.aliyahY) <= 2));
    const girth = inTraksin ? Math.min(this.girthAmos, 0.28) : this.girthAmos;
    const g2 = girth * girth;
    for (let s = 0, n = this.query(x, z, girth); s < n; s++) {
      const solid = this.solids[this.candidates[s]!]!;
      if (solid.base >= ceilY) continue;
      const x0 = solid.x[0], x1 = solid.x[1], z0 = solid.z[0], z1 = solid.z[1];
      if (x + girth <= x0 || x - girth >= x1 || z + girth <= z0 || z - girth >= z1) continue;
      // Closest point on the solid's AABB prevents tunneling or wedging through razor-thin walls (Soreg, Paroches, curtains).
      const cx = x < x0 ? x0 : x > x1 ? x1 : x;
      const cz = z < z0 ? z0 : z > z1 ? z1 : z;
      if ((cx - x) * (cx - x) + (cz - z) * (cz - z) >= g2) continue;
      if (solid.top(cx, cz) > stepY) return true;
      if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && solid.top(x, z) > stepY) return true;
      // Dual-ring probes catch curved drums, rotated oriented walls, and polygon boundaries cleanly.
      for (let i = 0; i < 8; i++) {
        const [dx, dz] = BODY_PROBE_DIRS[i]!;
        const mx = x + dx * (girth * 0.5);
        const mz = z + dz * (girth * 0.5);
        if (mx > x0 && mx < x1 && mz > z0 && mz < z1 && solid.top(mx, mz) > stepY) return true;
        const ox = x + dx * girth;
        const oz = z + dz * girth;
        if (ox > x0 && ox < x1 && oz > z0 && oz < z1 && solid.top(ox, oz) > stepY) return true;
      }
    }
    return false;
  }

  /** Whether a walker can stay where he is, now that the ground may have changed. From a street prop he goes by himself. */
  holds([x, feet, z]: Vec3): boolean {
    return !this.blocked(x, z, feet, false) && Math.abs(this.floor(x, z, feet) - feet) < 0.1;
  }

  /** The floor under a walker: the highest surface that he can step on from that height. */
  floor(x: number, z: number, feet: number, overhead = true): number {
    const channel = this.channel(x, z, feet);
    if (channel) return channel.floor / this.amahMeters;
    const inMokedSub = !this.presentOnly && this.era === 'bayis_sheni' && sheniMokedTunnelInfo(x, z, feet) !== null;
    const base = this.baseFloor(x, z, feet);
    const stepY = feet + this.stepHeight(x, z);
    let best = !inMokedSub && base <= stepY ? base : -Infinity;
    // A few points, so that the hairline gap between the Kevesh and the altar is not a chasm. The first is the middle of the
    // walker. Where that lies on a drawn tread, or on other ground within a step, the rest do not feel for the treads beside it.
    let firm = false;
    const count = this.query(x, z, 0.1);
    for (const [dx, dz] of FOOT_PROBES) {
      const middle = !dx && !dz;
      for (let s = 0; s < count; s++) {
        const solid = this.solids[this.candidates[s]!]!;
        if (solid.noFloor || (firm && solid.tread && !middle) || (!overhead && solid.overhead) || x + dx < solid.x[0] || x + dx > solid.x[1] || z + dz < solid.z[0] || z + dz > solid.z[1]) continue;
        const top = solid.top(x + dx, z + dz);
        if (middle && solid.tread && top > -Infinity && top <= stepY) firm = true;
        if (top <= stepY && top > best) best = top;
      }
      if (middle && best >= feet - STEP) firm = true;
    }
    return best > -Infinity ? best : base;
  }

  /**
   * Highest solid floor, ramp, staircase, or altar surface that would bury a free-explore
   * camera at `(x, z, camY)` (all in amos). Iterates to resolve stacked solids (e.g. Azarah +
   * Kevesh ramp + Mizbeach) in a single frame while ignoring ceilings/roofs (`base > probeY + 0.2`)
   * so interior views inside the Heichal, Devir, and Huldah Tunnels remain unobstructed.
   */
  cameraFloor(x: number, z: number, camY: number, clearanceAmos = 1.4): number | null {
    if (!this.presentOnly && this.era === 'bayis_sheni') {
      const tunnel = sheniMokedTunnelInfo(x, z, camY);
      if (tunnel) return tunnel.floorAmos;
    }
    const channel = this.channel(x, z, camY);
    if (channel && channel.offset <= TUNNEL_WALK_RADIUS + 1e-6) return channel.floor / this.amahMeters;
    const maxWalkTop = this.highest + 0.5;
    let probeY = camY;
    let best: number | null = this.presentOnly || this.era === 'givon' ? this.baseFloor(x, z, camY) : null;
    const count = this.query(x, z, 0.35);
    // Each raise changes eligibility later in the same pass. Merge back
    // into original solid order without allocating a sorted slice.
    for (let i = 1; i < count; i++) {
      const id = this.candidates[i]!;
      let j = i;
      while (j && this.candidates[j - 1]! > id) {
        this.candidates[j] = this.candidates[j - 1]!;
        j--;
      }
      this.candidates[j] = id;
    }
    for (let pass = 0; pass < 4; pass++) {
      let raised = false;
      for (let s = 0; s < count; s++) {
        const solid = this.solids[this.candidates[s]!]!;
        if (solid.noFloor) continue;
        if (x < solid.x[0] - 0.35 || x > solid.x[1] + 0.35 || z < solid.z[0] - 0.35 || z > solid.z[1] + 0.35) continue;
        const cx = Math.max(solid.x[0], Math.min(solid.x[1], x));
        const cz = Math.max(solid.z[0], Math.min(solid.z[1], z));
        const top = solid.top(cx, cz);
        if (!Number.isFinite(top) || top > maxWalkTop) continue;
        if (solid.base <= probeY + 0.2 && top + clearanceAmos > probeY) {
          if (best === null || top > best) {
            best = top;
            probeY = top + clearanceAmos;
            raised = true;
          }
        }
      }
      if (!raised) break;
    }
    return best;
  }

  /** Let another kernel push the walker out of walls. Null, the default, keeps everything in this class. */
  setExternalWallStepper(stepper: ExternalWallStepper | null): void {
    this.externalStepper = stepper;
    if (!stepper) this.packedWalls = null;
  }

  /** The solids with a level top, as walls for the external stepper. Slopes, drums and turned walls stay with `blocked`. */
  private wallsForStepper(): Float64Array {
    if (this.packedWalls) return this.packedWalls;
    const body = BODY_HEIGHT_METERS / this.amahMeters;
    const packed: number[] = [];
    for (const { x, z, base, top } of this.solids) {
      if (!(x[1] >= x[0] && z[1] >= z[0]) || !Number.isFinite(base)) continue;
      const height = top(x[0], z[0]);
      let level = Number.isFinite(height);
      for (let i = 0; level && i <= 4; i++) {
        for (let j = 0; level && j <= 4; j++) level = top(x[0] + ((x[1] - x[0]) * i) / 4, z[0] + ((z[1] - z[0]) * j) / 4) === height;
      }
      // `blocked` in the same terms: the head reaches the underside, and the top is more than a step above the feet.
      if (level) packed.push(x[0], z[0], x[1], z[1], base - body, height - STEP);
    }
    return (this.packedWalls = Float64Array.from(packed));
  }

  /**
   * One increment through the external stepper, into `externalAt`. The floor and `blocked` have the last word, so stairs,
   * tunnels and what is no level box hold as before. False leaves the increment to the turns of `step`.
   */
  private externalSlide(x: number, y: number, z: number, dx: number, dz: number): boolean {
    const at = this.externalAt;
    const ahead = this.floor(x + dx, z + dz, y);
    at[0] = x;
    const rise = this.stepHeight(x + dx, z + dz);
    at[1] = ahead <= y + rise && ahead >= y - Math.max(rise, DROP) ? ahead : y;
    at[2] = z;
    const to = this.externalStepper!(at, dx, dz, this.girthAmos, this.wallsForStepper());
    if (!to) return false;
    const nx = to[0]!, nz = to[2]!;
    const reach = Math.hypot(nx - x, nz - z);
    if (!(reach > 1e-9 && reach <= Math.hypot(dx, dz) + 1e-6)) return false;
    const feet = this.floor(nx, nz, y);
    const limit = this.stepHeight(nx, nz);
    if (!(feet <= y + limit && feet >= y - Math.max(limit, DROP)) || this.blocked(nx, nz, feet)) return false;
    at[0] = nx;
    at[1] = feet;
    at[2] = nz;
    return true;
  }

  /**
   * Sub-stepped continuous movement (<= 0.25 amos per increment), sliding cleanly along walls. Where neither axis is free, as at
   * the corner of a jamb or on the round side of a column, he turns aside by up to 60 degrees and loses speed in proportion.
   */
  step(at: Vec3, dx: number, dz: number): Vec3 {
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-7) return at;
    const steps = Math.max(1, Math.ceil(dist / 0.25));
    const sdx = dx / steps;
    const sdz = dz / steps;
    let cx = at[0], cy = at[1], cz = at[2];
    let moved = false;
    for (let s = 0; s < steps; s++) {
      // Project the proposed step onto the swept channel. Axis-only sliding
      // wedges in oblique bends. The normal component alone is discarded.
      const channel = this.channel(cx + sdx, cz + sdz, cy);
      if (channel && channel.offset > TUNNEL_WALK_RADIUS) {
        const from = this.channel(cx, cz, cy);
        if (from && from.offset <= TUNNEL_WALK_RADIUS + 1e-6) {
          const f = TUNNEL_WALK_RADIUS / channel.offset;
          cx = THREE.MathUtils.lerp(this.amosX(channel.x), cx + sdx, f);
          cz = THREE.MathUtils.lerp(channel.z / this.amahMeters, cz + sdz, f);
          cy = channel.floor / this.amahMeters;
          moved = true;
          continue;
        }
      }
      if (this.externalStepper && this.externalSlide(cx, cy, cz, sdx, sdz)) {
        [cx, cy, cz] = this.externalAt;
        moved = true;
        continue;
      }
      let stepped = false;
      for (let i = 0; i < 3 + GLANCING_TURNS.length; i++) {
        let mx = i === 2 ? 0 : sdx;
        let mz = i === 1 ? 0 : sdz;
        if (!mx && !mz) continue;
        if (i >= 3) {
          const [cos, sin] = GLANCING_TURNS[i - 3]!;
          mx = (sdx * cos - sdz * sin) * cos;
          mz = (sdx * sin + sdz * cos) * cos;
        }
        const nx = cx + mx, nz = cz + mz;
        const to = this.floor(nx, nz, cy);
        const rise = this.stepHeight(nx, nz);
        if (to <= cy + rise && to >= cy - Math.max(rise, DROP) && !this.blocked(nx, nz, to)) {
          cx = nx;
          cy = to;
          cz = nz;
          moved = true;
          stepped = true;
          break;
        }
      }
      if (!stepped) break;
    }
    if (!moved) return at;
    this.next[0] = cx;
    this.next[1] = cy;
    this.next[2] = cz;
    return this.next;
  }

  /**
   * Spring-arm wall & tunnel ceiling occlusion check in amos: probes along `(x0,y0,z0) -> (x1,y1,z1)` and returns
   * the largest clear fraction `0..1.0` so the overhead camera pulls smoothly inside walls and tunnel vaults.
   */
  rayClearFraction(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number {
    const rayLen = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const samples = Math.max(16, Math.min(48, Math.ceil(rayLen / 0.35)));
    const pad = 0.75;
    const scale = this.amahMeters / AMAH;
    const spring = this.era === 'givon' && !this.presentOnly
      && givonTunnelFloor(this.worldX(x0) / AMAH, z0 * scale, y0 * scale) !== null;
    for (let k = 1; k <= samples; k++) {
      const f = k / samples;
      const px = x0 + (x1 - x0) * f;
      const py = y0 + (y1 - y0) * f;
      const pz = z0 + (z1 - z0) * f;
      if (spring && pz * scale >= GIVON_TUNNEL.startZ) {
        const floor = givonTunnelFloor(this.worldX(px) / AMAH, pz * scale, py * scale);
        if (
          floor === null ||
          Math.abs(this.worldX(px) / AMAH - GIVON_POOL.x) > givonTunnelHalf(pz * scale - 0.6) - 0.5 ||
          py * scale < floor + pad ||
          py * scale > givonVaultY(pz * scale) - VAULT_CLEARANCE / AMAH
        ) {
          return (k - 1) / samples;
        }
      }
      for (let s = 0, n = this.query(px, pz, pad); s < n; s++) {
        const solid = this.solids[this.candidates[s]!]!;
        if (px < solid.x[0] - pad || px > solid.x[1] + pad || pz < solid.z[0] - pad || pz > solid.z[1] + pad) continue;
        if (py < solid.base - 0.45) continue;
        const top = solid.top(px, pz);
        if (top > y0 + 0.4 && py <= top + 0.85) {
          return Math.max(0, (k - 1) / samples);
        }
      }
    }
    return 1;
  }

  /**
   * Tall structural wall occlusion check in amos for Explore mode orbiting: ignores floors and low interior
   * vessels (`top - base < 6`) and skips any solid that already contains the target origin `(x0, y0, z0)`.
   */
  rayWallClearFraction(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, pad = 0.75): number {
    const rayLen = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    if (rayLen < 1e-6) return 1;
    const samples = Math.max(16, Math.min(80, Math.ceil(rayLen / 0.30)));
    for (let k = 1; k <= samples; k++) {
      const f = k / samples;
      const px = x0 + (x1 - x0) * f;
      const py = y0 + (y1 - y0) * f;
      const pz = z0 + (z1 - z0) * f;
      for (let s = 0, n = this.query(px, pz, pad); s < n; s++) {
        const solid = this.solids[this.candidates[s]!]!;
        if (!isTallWallHit(solid, px, py, pz, pad)) continue;
        if (solidContainsPoint(solid, x0, y0, z0)) continue;
        return (k - 1) / samples;
      }
    }
    return 1;
  }

  /** Clip the horizontal line to each footprint first, including even a grazing curtain crossing. */
  flightBlocked(from: THREE.Vector3, to: THREE.Vector3, rise: number): boolean {
    const x = this.amosX(from.x), z = from.z / this.amahMeters;
    const dx = this.amosX(to.x) - x, dz = to.z / this.amahMeters - z;
    const speedBound = (from.distanceTo(to) + Math.PI * rise) / this.amahMeters;
    const point = this.flightSample;
    const count = this.query(x, z, 0, x + dx, z + dz);
    for (let s = 0; s < count; s++) {
      const solid = this.solids[this.candidates[s]!]!;
      let enter = 0, leave = 1;
      if (dx === 0) {
        if (x < solid.x[0] || x > solid.x[1]) continue;
      } else {
        enter = Math.max(enter, (solid.x[dx > 0 ? 0 : 1] - x) / dx);
        leave = Math.min(leave, (solid.x[dx > 0 ? 1 : 0] - x) / dx);
      }
      if (dz === 0) {
        if (z < solid.z[0] || z > solid.z[1]) continue;
      } else {
        enter = Math.max(enter, (solid.z[dz > 0 ? 0 : 1] - z) / dz);
        leave = Math.min(leave, (solid.z[dz > 0 ? 1 : 0] - z) / dz);
      }
      if (leave < enter) continue;
      // Include the midpoint even if the clipped segment is shorter than one sample.
      const steps = 2 * Math.max(1, Math.ceil((leave - enter) * speedBound / 0.2));
      for (let i = 0; i <= steps; i++) {
        flightPoint(point, from, to, rise, enter + (leave - enter) * i / steps);
        if (solidContainsPoint(solid, this.amosX(point.x), point.y / this.amahMeters, point.z / this.amahMeters)) return true;
      }
    }
    return false;
  }

  /** True when `(x, y, z)` in amos lies within `pad` amos of any tall (`>= 6` amos) `noFloor` wall solid. */
  hitsTallWall(x: number, y: number, z: number, pad = 0.75): boolean {
    for (let s = 0, n = this.query(x, z, pad); s < n; s++) {
      if (isTallWallHit(this.solids[this.candidates[s]!]!, x, y, z, pad)) return true;
    }
    return false;
  }

  /** The nearest place to stand, as feet. Zero-allocation hot loop: a floor just below `eye` comes before the highest walkable surface. */
  stand(x: number, z: number, eye = -Infinity): Vec3 | null {
    const channel = this.channel(x, z, eye);
    if (channel && channel.offset <= TUNNEL_WALK_RADIUS + 1e-6) return [x, channel.floor / this.amahMeters, z];
    const maxTop = this.highest;
    const hasEye = Number.isFinite(eye);
    // The Yom Kippur return walk starts at the preceding station, inside the
    // closed Devir. Place ordinary arrivals on the accessible face of the cloth.
    // An explicit eye height still permits inspection from inside the Devir.
    if (!hasEye && !this.presentOnly && (this.era === 'mishkan' || this.era === 'shiloh')
        && x >= tent.x0 && x <= tentCurtainFront && Math.abs(z) < tent.halfWidth) {
      x = tentCurtainFront + this.girthAmos + 0.05;
    } else if (!hasEye && this.era === 'bayis_rishon'
        && x >= -134 && x <= RISHON_VEIL_X + 0.17 && Math.abs(z) < 10) {
      x = RISHON_VEIL_X + 0.17 + this.girthAmos + 0.05;
    }
    // Over the bath of Beis HaTevilah, or a Ma'akeh of its stair, he goes to the floor beside it and not to the court far below.
    let upThere = false;
    for (let ring = 0; ring <= 60; ring++) {
      const points = ring ? Math.min(48, ring * 8) : 1;
      for (let i = 0; i < points; i++) {
        const angle = (i / points) * Math.PI * 2;
        const px = ring ? x + ring * Math.cos(angle) : x;
        const pz = ring ? z + ring * Math.sin(angle) : z;
        let bestNear = -Infinity;
        let bestAny = -Infinity;
        const consider = (top: number, aloft = false): void => {
          const near = hasEye && top < eye && top > eye - 8;
          if (!Number.isFinite(top) || (top > maxTop && !(aloft && near))) return;
          if (near) {
            if (aloft && !ring) upThere = true;
            if (top > bestNear && !this.blocked(px, pz, top, ring > 0)) bestNear = top;
          }
          if (top > bestAny && !this.blocked(px, pz, top, ring > 0)) bestAny = top;
        };
        // Switching from Explore to Walk below Givon must pick the tread
        // under the eye. An arrival from the map still lands on the hillside.
        consider(this.baseFloor(px, pz, hasEye ? eye : Infinity));
        for (let s = 0; s < this.solids.length; s++) {
          const solid = this.solids[s]!;
          if (solid.noFloor || px <= solid.x[0] || px >= solid.x[1] || pz <= solid.z[0] || pz >= solid.z[1]) continue;
          const top = solid.top(px, pz);
          // Nobody is put on a gallery above the court, unless the eye is already up there.
          if (solid.overhead && !(hasEye && top < eye && top > eye - 8)) continue;
          consider(top, solid.aloft);
        }
        const feet = bestNear > -Infinity || upThere ? bestNear : bestAny;
        // Where a street prop has the very place, he stands beside it, and not one ring away behind the kerb.
        const spot = feet > -Infinity ? this.besideStreetSolid([px, feet, pz]) : null;
        if (spot) return spot;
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
  readonly rise: number;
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

/** Visual outer Sanctuary envelope in amos, used to release Explore wall clamping when zooming out. */
const SANCTUARY_OUTER: Readonly<Record<TempleEraId, { x: Span; y: Span; z: Span }>> = {
  bayis_shlishi: { x: [-150, -50], y: [8, 52], z: [-26, 26] },
  bayis_sheni: { x: [-151, -50], y: [21, 65], z: [-36, 36] },
  bayis_sheni_ezra: { x: [-142, -50], y: [21, 55], z: [-24, 24] },
  bayis_rishon: { x: [-142, -58], y: [-1, 33], z: [-18, 18] },
  mishkan: { x: [-131, -97], y: [-1, 12], z: [-7, 7] },
  givon: { x: [-131, -97], y: [-1, 12], z: [-7, 7] },
  shiloh: { x: [-131, -96], y: [-1, 12], z: [-8, 8] },
};

function inSanctuaryOuter(position: THREE.Vector3Like, era: TempleEraId): boolean {
  const b = SANCTUARY_OUTER[era];
  const x = position.x / AMAH;
  const y = position.y / AMAH;
  const z = position.z / AMAH;
  return x >= b.x[0] && x <= b.x[1] && y >= b.y[0] && y <= b.y[1] && z >= b.z[0] && z <= b.z[1];
}

/** Minimum camera-to-target distance in metres before zooming so OrbitControls zoom/pan never collapses into a crawl. */
export function computeExploreMinTargetDist(altitudeMeters: number, insideSanctuary: boolean): number {
  if (insideSanctuary) return 1.6;
  return THREE.MathUtils.clamp(Math.max(0, altitudeMeters) * 0.35, 2.5, 20.0);
}

/** Normalize wheel deltaY for line/page modes and apply trackpad pinch 10× boost only when physical Ctrl is not held. */
export function normalizeWheelDeltaForPinch(
  deltaY: number,
  deltaMode: number,
  ctrlKey: boolean,
  physicalCtrlDown: boolean,
): number {
  let normalized = deltaY;
  if (deltaMode === 1) normalized *= 16;
  else if (deltaMode === 2) normalized *= 100;
  if (ctrlKey && !physicalCtrlDown) normalized *= 10;
  return normalized;
}

/** On deliberate zoom-out while clamped inside a Sanctuary wall, jump directly past the outer wall envelope. */
export function resolveSanctuaryWallZoomExit(
  mTgt: THREE.Vector3Like,
  mCam: THREE.Vector3Like,
  liveDist: number,
  era: TempleEraId,
  clampedDist: number,
  nextUnclamped: number,
  zoomFactor: number,
): number {
  if (zoomFactor <= 1.001 || nextUnclamped < Math.max(clampedDist * 1.45, 5.0) || liveDist <= 1e-6) {
    return nextUnclamped;
  }
  const b = SANCTUARY_OUTER[era];
  let tExit = Infinity;
  for (const k of ['x', 'y', 'z'] as const) {
    const d = (mCam[k] - mTgt[k]) / liveDist;
    if (Math.abs(d) <= 1e-6) continue;
    const min = b[k][0] * AMAH;
    const max = b[k][1] * AMAH;
    const tAxis = ((d > 0 ? max : min) - mTgt[k]) / d;
    if (tAxis < tExit) tExit = tAxis;
  }
  return Number.isFinite(tExit) && tExit > 0 && tExit > nextUnclamped ? tExit + 2.0 : nextUnclamped;
}

interface OrbitControlsInternals {
  _controlActive?: boolean;
  _interceptControlUp?: EventListener;
  _pointers?: number[];
  _pointerPositions?: Record<number, THREE.Vector2>;
  _onPointerMove?: EventListener;
  _onPointerUp?: EventListener;
  state?: number;
  domElement?: HTMLElement | null;
}

/** Clear stuck Ctrl-key and orphaned pointer state inside Three.js OrbitControls after blur or swallowed keyup. */
export function resetStuckOrbitControls(controls: OrbitControls, clearPointers = false): void {
  const raw = controls as unknown as OrbitControlsInternals;
  const doc = raw.domElement?.ownerDocument;
  if (raw._controlActive) {
    raw._controlActive = false;
    if (doc && raw._interceptControlUp) {
      doc.removeEventListener('keyup', raw._interceptControlUp, { capture: true });
    }
  }
  if (clearPointers && raw._pointers && raw._pointers.length > 0) {
    raw._pointers.length = 0;
    raw._pointerPositions = {};
    raw.state = -1;
    if (doc && raw._onPointerMove) doc.removeEventListener('pointermove', raw._onPointerMove);
    if (doc && raw._onPointerUp) doc.removeEventListener('pointerup', raw._onPointerUp);
  }
}

/** Walls between the rooms of the House, in world metres along x. */
const PARTITION_X: Readonly<Record<TempleEraId, readonly number[]>> = {
  mishkan: [tent.x1 * AMAH, ERA_LAYOUT.mishkan.parochesX * AMAH],
  givon: [tent.x1 * AMAH, ERA_LAYOUT.givon.parochesX * AMAH],
  shiloh: [(ERA_LAYOUT.shiloh.doorpostX + 1) * AMAH, ERA_LAYOUT.shiloh.parochesX * AMAH],
  bayis_rishon: [-71 * AMAH, -113.5 * AMAH, RISHON_VEIL_X * AMAH],
  bayis_sheni_ezra: [-70 * AMAH, -113.5 * AMAH],
  bayis_sheni: [-70 * AMAH, -113.5 * AMAH],
  bayis_shlishi: [HEICHAL.doorway, PARTITION.bounds].map(({ x }) => ((x[0] + x[1]) / 2) * AMAH),
};
/** Centre and reach of the close shadow map for the rooms of the House, in amos. */
const INDOOR_SHADOW: Readonly<Record<TempleEraId, readonly [centre: Vec3, reach: number]>> = {
  mishkan: [[-113, 5, 0], 24],
  givon: [[-113, 5, 0], 24],
  shiloh: [[-113, 5, 0], 24],
  bayis_rishon: [[-98, 14, 0], 48],
  bayis_sheni_ezra: [[-97, 33, 0], 48],
  bayis_sheni: [[-97, 33, 0], 52],
  bayis_shlishi: [[-96, 21, 0], 52],
};
/** Below this distance, in metres, two views in one room are joined by a flight and not a cut. */
const ROOM_FLIGHT = 8;

/** Ignore dialogs retained inside a hidden or inert overlay. Native modal dialogs sit above the HUD. */
export function topDialog(): Element | undefined {
  return document.querySelector('dialog:modal') ?? [...document.querySelectorAll('[aria-modal="true"]:not([hidden])')]
    .filter(el => !el.closest('[hidden], [inert]') && el.getClientRects().length > 0).at(-1);
}

/**
 * True when `target` is in a control that takes the keys, and that control is on the page. A menu that closed or a drawer that
 * slid away can keep the focus, and must not keep the keys.
 */
function holdsKeys(target: Element, controls: string): boolean {
  const control = target.closest(controls);
  if (!control || control.closest('[hidden], [inert]')) return false;
  if (control.closest('.hud-drawer') && !control.closest('.hud.has-drawer')) return false;
  return typeof control.checkVisibility !== 'function' || control.checkVisibility({ opacityProperty: true, visibilityProperty: true });
}

/** In the air, Up and Down still scroll a card or a drawer that has the focus. */
function inScrollPanel(target: Element): boolean {
  if (target.closest('[hidden], [inert]')) return false;
  for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true;
  }
  return false;
}

export function sceneKeysBlocked(event?: KeyboardEvent): boolean {
  const target = event?.target ?? document.activeElement;
  return !!(event?.defaultPrevented || (target instanceof Element && holdsKeys(target, 'input, textarea, select, [contenteditable]'))
    || document.querySelector('.hud.has-drawer, .hud.has-more') || topDialog());
}

/**
 * True when camera/walker movement keys (WASD, Q/E, walking Arrows) must yield to UI.
 * Unlike `sceneKeysBlocked()`, a drawer beside the scene (desktop, tablet) does NOT freeze walking
 * unless focus is inside an editable control (or a tablist/radio for Arrow keys).
 */
export function cameraMoveKeysBlocked(event?: KeyboardEvent): boolean {
  if (event?.defaultPrevented) return true;
  const target = event?.target ?? document.activeElement;
  if (target instanceof Element) {
    if (holdsKeys(target, 'input, textarea, select, [contenteditable], [role="slider"], [role="combobox"], [role="listbox"]')) return true;
    if (event?.code?.startsWith('Arrow') && holdsKeys(target, '[role="tablist"], [role="tab"], [role="radiogroup"], [role="radio"], [role="menu"], [role="menuitemradio"]')) return true;
  }
  if (document.body.classList.contains('has-search') || document.querySelector('.hud.has-more') || topDialog()) return true;
  return !!document.querySelector('.hud.has-drawer') && drawerCoversScene();
}

/** `event.code` names the place of a key, so a Hebrew or Yiddish keyboard has the same keys as an English one. */
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown']);
/** On foot the side arrows turn, in every language: the scene has no direction of writing. Else they belong to the HUD, which goes through the film or the stages. */
const WALK_KEYS = new Set([...MOVE_KEYS, 'ArrowLeft', 'ArrowRight']);
/** Metres per second on foot, and with Shift. */
const WALK_SPEED_METERS_PER_SEC = 3.4;
const RUN_SPEED_METERS_PER_SEC = 9;
/** Where a walk begins when the camera is far from the Mount: before the way in from the east. */
const EAST_GATE: Readonly<Record<TempleEraId, Vec3>> = {
  mishkan: [-22, 0.04, 0],
  givon: [-22, 0.04, 0],
  shiloh: [-22, 0.04, 0],
  bayis_rishon: [100, 0, 0],
  bayis_sheni_ezra: [200, 0.04, 0],
  // Facing the east entrance through the Soreg.
  bayis_sheni: [212, 0, 0],
  // Inside the open Outer East Gate threshold looking west toward the Sanctuary.
  bayis_shlishi: [248, 0, 0],
};
const UP = new THREE.Vector3(0, 1, 0);

export class CinematicFlythrough {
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
  /** A free hour of the solar clock chosen by the viewer. Null when the light is a preset or follows the film. */
  private manualHour: number | null = null;
  /** The hour that `useHour` applied last, so scrubbing in place costs nothing. */
  private litHour: number | null = null;
  private flight: Flight | null = null;
  private glide: {
    readonly waypoints: readonly { t: number; pos: THREE.Vector3; target: THREE.Vector3; fov: number }[];
    readonly posCurve: THREE.CatmullRomCurve3 | null;
    readonly targetCurve: THREE.CatmullRomCurve3 | null;
    readonly totalDuration: number;
    elapsed: number;
  } | null = null;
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
  private readonly pose = poseBuffer();
  private readonly position = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly tunnelProbe = new THREE.Vector3();
  private readonly rotation = new THREE.Euler(0, 0, 0, 'YXZ');
  private isWalking = false;
  private perspective: WalkPerspective = 'first_person';
  /** Feet of the walker, in amos. */
  private feet: Vec3 = EAST_GATE.bayis_shlishi;
  /** Height of his eyes, in amos. It follows the floor with a short delay. */
  private eyeHeight = 0;
  /** Where he looks, in radians. Zero is north, as for a three.js camera. */
  private yaw = 0;
  private pitch = 0;
  /** Independent viewing orbit angle in overhead mode so users can freely inspect from any side. */
  private overheadYaw = 0;
  private overheadPitch = 0.72;
  private overheadDist = 10.5;
  private overheadSpringDist = 10.5;
  private walkSpeed = 0;
  private stridePhase = 0;
  private autoWalk: {
    readonly waypoints: readonly (readonly [number, number])[];
    index: number;
    readonly stopRadius: number;
    readonly onArrive?: () => void;
    stuckTimer: number;
    lastX: number;
    lastZ: number;
    avoidSign?: 1 | -1;
    bestDist?: number;
  } | null = null;
  private look: { id: number; x: number; y: number } | null = null;
  private stick: Stick = { side: 0, ahead: 0 };
  private serial = 0;
  private cutawayOn = false;
  /** The room under the courts that stands open now, in amos. Null when none does. */
  private vaultBounds: UndergroundBounds | null = null;
  /** True while the view in explore mode is one inside `vaultBounds`. Any view elsewhere keeps the ground clamp. */
  private inVault = false;
  private exploreOrbitDist: number | null = null;
  private exploreClampedDist: number | null = null;
  private exploreZooming = false;
  private physicalCtrlDown = false;
  private hasExplorePrevCam = false;
  private readonly exploreDir = new THREE.Vector3();
  private readonly explorePrevCam = new THREE.Vector3();
  private readonly overheadProbe = new THREE.Vector3();
  private readonly modelPoint = new THREE.Vector3();
  private readonly vaultMin = new THREE.Vector3();
  private readonly vaultMax = new THREE.Vector3();

  private get amahMeters(): number { return this.ground.activeAmahMeters; }

  /** Map a surveyed world point back into the original model's metre frame. */
  private modelMeters(position: THREE.Vector3Like): THREE.Vector3Like {
    if (this.amahMeters === BASE_AMAH_METERS) return position;
    const scale = BASE_AMAH_METERS / this.amahMeters;
    return this.modelPoint.set(this.ground.amosX(position.x) * AMAH, position.y * scale, position.z * scale);
  }

  private modelToWorld(point: THREE.Vector3): THREE.Vector3 {
    if (this.amahMeters === BASE_AMAH_METERS) return point;
    const scale = this.amahMeters / BASE_AMAH_METERS;
    return point.set(this.ground.worldX(point.x / AMAH), point.y * scale, point.z * scale);
  }

  private tunnelInfo(worldX: number, worldZ: number): ReturnType<typeof huldahTunnelInfo> {
    if (this.ground.presentDayOnly) return null;
    const unit = this.era === 'bayis_sheni' ? this.amahMeters : AMAH;
    const x = this.era === 'bayis_sheni' ? this.ground.amosX(worldX) : worldX / AMAH;
    return huldahTunnelInfo(x, worldZ / unit, this.era, this.existingPlatformOn);
  }

  private readonly ORBIT_DAMPING_60HZ = 0.08;

  constructor(engine: TempleEngine, options: FlythroughOptions = {}) {
    this.engine = engine;
    this.deterministic = options.deterministic ?? false;
    this.manualLighting = options.lighting ?? null;

    const { signal } = this.listeners;
    const canvas = engine.renderer.domElement;
    const activeTouches = new Map<number, { x: number; y: number }>();
    let lastPinchDist = 0;
    const pinchDist = (): number => {
      const pts = [...activeTouches.values()];
      return pts.length >= 2 ? Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y) : 0;
    };

    // Capture-phase pre-zoom hooks MUST register before OrbitControls connects so target distance is refreshed first.
    canvas.addEventListener('pointerdown', (e) => {
      if (!e.ctrlKey && this.controls) {
        this.physicalCtrlDown = false;
        resetStuckOrbitControls(this.controls, false);
      }
      if (e.pointerType === 'touch') {
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (
        this.controls
        && this.currentMode === 'explore'
        && !this.isWalking
        && this.controls.enabled
        && ((e.pointerType === 'touch' && activeTouches.size >= 2) || e.button === 1)
      ) {
        this.exploreZooming = true;
        this.ensureExploreZoomTargetDist();
      }
    }, { signal, capture: true });
    canvas.addEventListener('wheel', (e) => {
      if (!e.ctrlKey) this.physicalCtrlDown = false;
      if (this.controls && !this.physicalCtrlDown) {
        resetStuckOrbitControls(this.controls, false);
      }
      if (this.controls && this.currentMode === 'explore' && !this.isWalking && this.controls.enabled) {
        this.exploreZooming = true;
        this.ensureExploreZoomTargetDist();
      }
    }, { signal, capture: true, passive: true });

    this.controls = new OrbitControls(engine.camera, canvas);
    this.controls.enabled = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = this.ORBIT_DAMPING_60HZ;
    this.controls.rotateSpeed = 0.6;
    this.controls.minDistance = 0.5;
    this.controls.maxDistance = 3200;
    this.controls.zoomToCursor = true;
    this.controls.addEventListener('change', () => {
      if (this.exploreZooming) this.ensureExploreZoomTargetDist();
    });
    this.controls.addEventListener('end', () => {
      this.exploreZooming = false;
    });

    const resetInputState = (): void => {
      this.keys.clear();
      this.physicalCtrlDown = false;
      this.exploreZooming = false;
      activeTouches.clear();
      lastPinchDist = 0;
      this.look = null;
      resetStuckOrbitControls(this.controls, true);
    };
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Control') this.physicalCtrlDown = true;
      this.onKey(e);
    }, { signal });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'Control') this.physicalCtrlDown = false;
      this.keys.delete(e.code);
    }, { signal, capture: true });
    window.addEventListener('blur', resetInputState, { signal });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) resetInputState();
    }, { signal });
    document.addEventListener('focusin', () => {
      if (this.keys.size && cameraMoveKeysBlocked()) this.keys.clear();
    }, { signal });
    canvas.addEventListener('pointerdown', (e) => {
      this.cancelGlide();
      const activeEl = document.activeElement;
      if (activeEl instanceof HTMLElement && activeEl.closest('.hud-drawer')) activeEl.blur();
      if (e.pointerType === 'touch') {
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeTouches.size === 2 && this.isWalking && this.perspective === 'overhead') {
          this.look = null;
          lastPinchDist = pinchDist();
          return;
        }
      }
      if (!this.isWalking || this.flight || this.look || (e.button !== 0 && e.button !== 2)) return;
      this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    }, { signal });
    canvas.addEventListener('contextmenu', (e) => {
      if (this.isWalking) e.preventDefault();
    }, { signal });
    canvas.addEventListener('wheel', (e) => {
      this.exploreZooming = false;
      this.cancelGlide();
      if (this.isWalking && this.perspective === 'overhead') {
        e.preventDefault();
        const normY = normalizeWheelDeltaForPinch(e.deltaY, e.deltaMode, e.ctrlKey, this.physicalCtrlDown);
        const [minD, maxD] = this.overheadDistBounds();
        this.overheadDist = THREE.MathUtils.clamp(Math.min(this.overheadDist, maxD) + normY * 0.012, minD, maxD);
      }
    }, { signal, passive: false });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' && activeTouches.has(e.pointerId)) {
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeTouches.size === 2 && this.isWalking && this.perspective === 'overhead') {
          const d = pinchDist();
          if (lastPinchDist > 0 && d > 0) {
            const [minD, maxD] = this.overheadDistBounds();
            this.overheadDist = THREE.MathUtils.clamp(Math.min(this.overheadDist, maxD) - (d - lastPinchDist) * 0.045, minD, maxD);
          }
          lastPinchDist = d;
          return;
        }
      }
      this.onLook(e);
    }, { signal });
    const releasePointer = (e: PointerEvent): void => {
      activeTouches.delete(e.pointerId);
      if (activeTouches.size < 2) {
        lastPinchDist = 0;
        this.exploreZooming = false;
      }
      if (e.pointerId === this.look?.id) this.look = null;
    };
    for (const type of ['pointerup', 'pointercancel'] as const) {
      window.addEventListener(type, releasePointer, { signal });
    }
    canvas.addEventListener('lostpointercapture', releasePointer, { signal });

    this.applyFilm();
  }

  /** Length and chapters of the film of the present era. */
  get duration(): number { return filmDuration(this.era); }
  get chapters(): readonly FilmChapter[] { return filmChapters(this.era); }
  get time(): number { return this.currentTime; }
  get playing(): boolean { return this.isPlaying; }
  get mode(): CameraMode { return this.currentMode; }
  /** True while the camera is on its way to a view. */
  get flying(): boolean { return this.flight !== null || this.glide !== null; }
  /** The point of interest last flown to, in explore mode. */
  get activePoi(): string | null { return this.poiId; }
  /** True while explore mode goes on foot. */
  get walking(): boolean { return this.isWalking; }
  /** Active walking camera perspective: eye-level first-person or elevated third-person overhead follow. */
  get walkPerspective(): WalkPerspective { return this.perspective; }
  /** True while the walker is smoothly auto-walking along a path. */
  get autoWalking(): boolean { return this.autoWalk !== null; }
  /** Every era has a ground plan for the walker. */
  get canWalk(): boolean { return true; }
  /** A snapshot by default. The live playthrough reuses its own frame buffer. */
  getWalkerState(out = {} as WalkerBuffer): WalkerState {
    out.feetAmos = this.feet;
    out.yaw = this.yaw;
    out.pitch = this.pitch;
    out.speed = this.walkSpeed;
    out.stridePhase = this.stridePhase;
    out.walking = this.isWalking;
    out.autoWalking = this.autoWalk !== null;
    out.perspective = this.perspective;
    out.overheadDistance = this.overheadSpringDist;
    return out;
  }
  /** Enter the surveyed channel in its own metre frame, including the pivot correction. */
  enterChannel(pos: Vec3, target: Vec3): void {
    this.placeWalker(this.ground.amosX(pos[0]), pos[2] / this.amahMeters,
      [this.ground.amosX(target[0]), target[1] / this.amahMeters, target[2] / this.amahMeters],
      { preferredEyeAmos: pos[1] / this.amahMeters, perspective: 'first_person', instant: true });
  }

  /** True while the camera is inside a subterranean tunnel vault. */
  isCameraInTunnel(worldPos?: THREE.Vector3Like): boolean {
    const cam = worldPos ?? (this.engine.renderer.xr.isPresenting
      ? this.engine.camera.getWorldPosition(this.tunnelProbe)
      : this.engine.camera.position);
    if (this.ground.presentDayOnly) return false;
    if (this.era === 'givon') return givonTunnelFloor(cam.x / AMAH, cam.z / AMAH, cam.y / AMAH) !== null;
    const esplanadeY = this.era === 'bayis_sheni' ? 0 : -1.68;
    if (this.era === 'bayis_sheni' && sheniMokedTunnelInfo(this.ground.amosX(cam.x), cam.z / this.amahMeters, cam.y / this.amahMeters)) return true;
    const channel = chizkiyahuTunnelInfo(cam.x, cam.z, this.era, cam.y);
    if (channel && channel.offset < 0.55 && Number.isFinite(channel.ceiling)) return true;
    const info = this.tunnelInfo(cam.x, cam.z);
    return info !== null && (info.openShaft || cam.y < esplanadeY);
  }
  /** Sync Sanctuary interior lighting/exposure and indoor shadow focus for a world-space VR head pose. */
  syncVrSurroundings(worldPos: THREE.Vector3Like): void {
    this.applySurroundings(1, worldPos);
  }
  /** True while the walker's feet are inside a navigable tunnel vault. */
  isWalkerInTunnel(): boolean {
    if (!this.isWalking || this.ground.presentDayOnly) return false;
    if (this.era === 'givon') {
      const scale = this.amahMeters / AMAH;
      return givonTunnelFloor(this.ground.worldX(this.feet[0]) / AMAH, this.feet[2] * scale, this.feet[1] * scale) !== null;
    }
    if (this.era === 'bayis_sheni' && this.feet[1] < 0 && sheniMokedTunnelInfo(this.feet[0], this.feet[2], this.feet[1])) return true;
    const channel = this.ground.channel(this.feet[0], this.feet[2], this.feet[1]);
    if (channel && Number.isFinite(channel.ceiling)) return true;
    const info = this.tunnelInfo(this.ground.worldX(this.feet[0]), this.feet[2] * this.amahMeters);
    return info !== null && !info.openShaft;
  }
  /** Find a valid walkable floor coordinate `[x, y, z]` in amos near `(xAmos, zAmos)`. */
  standPoint(xAmos: number, zAmos: number, preferredEyeAmos?: number): Vec3 {
    return this.ground.stand(xAmos, zAmos, preferredEyeAmos) ?? [xAmos, groundElevationAt(xAmos, zAmos, this.era, this.ground.existingPlatformOn, this.ground.activeReading), zAmos];
  }
  /** Query the active walker's floor in world metres without moving the camera. */
  getFloorHeight(x: number, z: number, y: number): number | null {
    const px = this.ground.amosX(x), pz = z / this.amahMeters;
    if (Math.abs(px) > OUTER_WALK || pz < -OUTER_WALK || pz > OUTER_WALK_SOUTH) {
      return this.engine.terrain?.heightAt(x, z) ?? null;
    }
    // An aerial starting camera must not make rooftops into walkable floors.
    // A walker who has climbed the Mesibah stands on the Aliyah, above the usual limit.
    const limit = this.isWalking && this.feet[1] > this.ground.highest ? UPPER_FLOOR[this.era] ?? this.ground.highest : this.ground.highest;
    const feet = this.ground.floor(px, pz, Math.min(y / this.amahMeters, limit - STEP));
    return this.ground.blocked(px, pz, feet) ? null : feet * this.amahMeters;
  }
  /** Query the highest unblocked walkable floor at `(x, z)` in world metres, ignoring stale low Y. */
  getTopWalkableFloor(x: number, z: number): number | null {
    const px = this.ground.amosX(x), pz = z / this.amahMeters;
    if (Math.abs(px) > OUTER_WALK || pz < -OUTER_WALK || pz > OUTER_WALK_SOUTH) {
      return this.engine.terrain?.heightAt(x, z) ?? null;
    }
    // The ground, not a gallery above it: a spot under the gallery of Ezras Nashim is on the court.
    const feet = this.ground.floor(px, pz, this.ground.highest - STEP, false);
    return this.ground.blocked(px, pz, feet) ? null : feet * this.amahMeters;
  }
  /** Return the closest unblocked walkable floor in world metres at or near `(x, z)`. */
  findNearestWalkableFloor(x: number, z: number, maxRadiusMeters = 8): { x: number; y: number; z: number } | null {
    const direct = this.getTopWalkableFloor(x, z);
    if (direct !== null) return { x, y: direct, z };
    const radii = [0.75, 1.5, 2.5, 4.0, 6.0, 8.0];
    const angleCount = 12;
    for (const r of radii) {
      if (r > maxRadiusMeters) break;
      for (let i = 0; i < angleCount; i++) {
        const a = (i / angleCount) * Math.PI * 2;
        const nx = x + Math.cos(a) * r;
        const nz = z + Math.sin(a) * r;
        const ny = this.getTopWalkableFloor(nx, nz);
        if (ny !== null) return { x: nx, y: ny, z: nz };
      }
    }
    return null;
  }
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
  /** The hour of the solar clock that the sky shows now, `[0, 24)`, whether chosen or following a preset or the film. */
  get solarHour(): number { return this.engine.getSolarHour(); }
  /** The hour the viewer chose with the slider, or null. */
  get manualSolarHour(): number | null { return this.manualHour; }
  getSolarHour(): number { return this.engine.getSolarHour(); }
  /** True while a film plays or waits in cinematic mode: every Avodah may be shown then, whatever the hour. */
  isTourActive(): boolean { return this.currentMode === 'cinematic'; }
  /** Time to give to `engine.update`, so flames and water follow the film. */
  get elapsed(): number { return this.currentTime + this.idle; }

  getCurrentChapter(): FilmChapter { return chapterAt(this.currentTime, this.era); }

  /** Jump to a film time. Returns to cinematic mode. */
  seek(seconds: number): void {
    this.enterCinematic();
    this.currentTime = clampTime(seconds, this.era);
    this.idle = 0;
    this.applyFilm();
  }

  play(): void {
    if (this.currentMode !== 'cinematic') this.setMode('cinematic');
    if (this.currentTime >= this.duration) this.seek(0);
    this.isPlaying = true;
  }

  pause(): void { this.isPlaying = false; }

  toggle(): void {
    if (this.isPlaying) this.pause();
    else this.play();
  }

  setMode(mode: CameraMode): void {
    if (mode === this.currentMode) return;
    this.clearExploreWallClamp();
    this.hasExplorePrevCam = false;
    if (mode === 'cinematic') {
      this.enterCinematic();
      this.applyFilm();
      return;
    }
    this.currentMode = 'explore';
    this.isPlaying = false;
    this.poiId = null;
    this.serial++;
    const pose = samplePose(this.pose, this.currentTime, false, this.era);
    this.modelToWorld(this.controls.target.set(...pose.target));
    this.controls.enabled = true;
    this.controls.dampingFactor = this.ORBIT_DAMPING_60HZ;
    this.controls.update();
    this.applyExplore(1);
  }

  /** Set the sky for any hour of the solar clock. Moves sun, light and shadows only; no geometry is rebuilt. */
  setSolarHour(hour: number): void {
    const h = normalizeSolarHour(hour);
    this.manualHour = h;
    // The nearest preset keeps every check of manual versus film light working.
    const nearest = timeOfDayForHour(h);
    this.manualLighting = nearest;
    if (this.currentMode === 'cinematic') {
      this.applyFilm();
    } else {
      this.applyBaseLight(nearest);
      this.applyExplore(1);
    }
  }

  setLighting(choice: LightingChoice): void {
    this.manualHour = null;
    this.manualLighting = choice === 'auto' ? null : choice;
    if (this.currentMode === 'cinematic') {
      this.applyFilm();
    } else {
      this.applyBaseLight(lightingAt(this.currentTime, this.era));
      this.applyExplore(1);
    }
  }

  private crimsonInspectionSerial = -1;
  private crimsonReading = DEFAULT_SHITTAH.yomKippurUlamCrimsonStrip;

  /** A drawer selection can arrive before the Second House finishes loading. */
  private setCrimsonInspection(active: boolean): void {
    this.crimsonInspectionSerial = active ? this.serial : -1;
    if (active && (this.era === 'bayis_sheni' || this.era === 'bayis_sheni_ezra')) {
      this.engine.scene.userData.crimsonStripPlacement = true;
    } else {
      delete this.engine.scene.userData.crimsonStripPlacement;
    }
  }

  /** Fly to a point of interest. Returns false for an unknown id. */
  flyToPoi(poiId: string): boolean {
    const view = poiView(poiId);
    if (!view || !POI_LIST.some((p) => p.id === poiId)) return false;
    const position = this.modelToWorld(new THREE.Vector3(...view.position));
    const target = this.modelToWorld(new THREE.Vector3(...view.target));
    this.flyTo(position.toArray(), target.toArray());
    this.poiId = poiId;
    return true;
  }

  /** Fly to a view in world metres. Without `fov` the lens follows the place. Pauses the film and enters explore mode. */
  flyTo(position: Vec3, target: Vec3, fov?: number): void {
    this.clearExploreWallClamp();
    this.hasExplorePrevCam = false;
    this.glide = null;
    this.setMode('explore');
    this.isWalking = false;
    this.startFlight(position, target, fov);
    // Sources can focus the Ulam without changing a reading, including during an era load.
    this.setCrimsonInspection(Math.abs(this.ground.amosX(target[0]) + 51) < 0.01
      && Math.abs(target[1] / this.amahMeters - 34) < 0.01 && Math.abs(target[2]) < 0.01 && fov === 56);
  }

  /** Play a multi-waypoint eye-level glide (e.g. Pilgrim's Ascent) in world metres. Any pointer/key input cancels it. */
  playGlide(waypoints: readonly { readonly t: number; readonly pos: Vec3; readonly target: Vec3; readonly fov: number }[]): void {
    if (!waypoints.length) return;
    this.clearExploreWallClamp();
    this.hasExplorePrevCam = false;
    this.setMode('explore');
    this.isWalking = false;
    this.flight = null;
    this.poiId = null;
    this.serial++;
    const parsed = waypoints.map((w) => ({
      t: w.t,
      pos: new THREE.Vector3(...w.pos),
      target: new THREE.Vector3(...w.target),
      fov: w.fov,
    }));
    const first = parsed[0]!;
    const last = parsed[parsed.length - 1]!;
    this.inVault = false;
    const reduced = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const pose = reduced ? last : first;
    this.fixedFov = pose.fov;
    this.place(pose.pos, pose.target);
    this.controls.enabled = false;
    const useCurve = parsed.length >= 3;
    this.glide = parsed.length > 1 && !this.deterministic && !reduced
      ? {
        waypoints: parsed,
        posCurve: useCurve ? new THREE.CatmullRomCurve3(parsed.map((p) => p.pos), false, 'centripetal') : null,
        targetCurve: useCurve ? new THREE.CatmullRomCurve3(parsed.map((p) => p.target), false, 'centripetal') : null,
        totalDuration: Math.max(1e-4, last.t),
        elapsed: 0,
      }
      : null;
    if (!this.glide) this.controls.enabled = true;
    this.applyExplore(1);
  }

  private cancelGlide(): void {
    if (!this.glide) return;
    this.clearExploreWallClamp();
    this.glide = null;
    if (!this.isWalking && this.currentMode === 'explore') {
      this.controls.enabled = true;
    }
  }

  /**
   * The era that the scene shows. It decides which film plays, where a walker can stand, and where a
   * camera counts as indoors. The film of the new era starts from its beginning.
   */
  setEra(era: TempleEraId): void {
    if (era === this.era) return;
    this.clearExploreWallClamp();
    this.hasExplorePrevCam = false;
    this.setUndergroundVaultMode(false);
    const prevEra = this.era;
    const prevHour = this.manualHour ?? this.litHour;
    const prevPreset = this.manualLighting ?? this.litPreset;
    const prevFeet: Vec3 = [this.feet[0], this.feet[1], this.feet[2]];
    const prevLook: Vec3 = [
      this.feet[0] - Math.sin(this.yaw) * 10,
      this.eyeHeight + Math.sin(this.pitch) * 10,
      this.feet[2] - Math.cos(this.yaw) * 10,
    ];
    this.era = era;
    this.ground.setEra(era);
    if (this.crimsonInspectionSerial !== -1) {
      this.setCrimsonInspection(this.crimsonInspectionSerial === this.serial && (era === 'bayis_sheni' || era === 'bayis_sheni_ezra'));
    }
    this.engine.visibility.setEra(era);
    this.currentTime = 0;
    // The shadow map follows the rooms of the new era.
    this.shadowFocused = false;
    this.engine.focusShadow();
    if (this.currentMode === 'cinematic') {
      this.applyFilm();
      return;
    }
    if (this.manualHour !== null) this.useHour(this.manualHour);
    else if (prevHour !== null) this.useHour(prevHour);
    else if (prevPreset !== null) this.useLighting(prevPreset);
    else this.applyBaseLight(lightingAt(0, era));
    if (this.isWalking) {
      if (this.ground.channel(prevFeet[0], prevFeet[2], prevFeet[1])) {
        this.placeWalker(prevFeet[0], prevFeet[2], prevLook, { instant: true, preferredEyeAmos: prevFeet[1] + this.ground.eyeHeightAmos });
        return;
      }
      // Preserve the walker's current sanctuary room (Heichal, Devir, Ulam, Kiyor, Azarah) across eras!
      const zone = classifyEraZone(prevEra, [prevFeet[0], prevFeet[1] + this.ground.eyeHeightAmos, prevFeet[2]], prevLook);
      const mapped = walkSpotForEraZone(era, zone);
      if (mapped) {
        this.placeWalker(mapped.pos[0], mapped.pos[1], mapped.look, { instant: true, perspective: this.perspective });
        return;
      }
      // If standing in an open courtyard that exists in the new era, keep the same (x, z) snapped onto its floor.
      const snapped = this.ground.stand(prevFeet[0], prevFeet[2], prevFeet[1]);
      if (snapped) {
        this.placeWalker(snapped[0], snapped[2], prevLook, { instant: true, perspective: this.perspective });
        return;
      }
      this.walkTo(EAST_GATE[era], new THREE.Vector3(-1, 0, 0));
      return;
    }
    if (!this.flight) this.applyExplore(1);
  }

  private existingPlatformOn = true;
  private readonly lastClampCam = new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN);
  private readonly lastClampTarget = new THREE.Vector3(Number.NaN, Number.NaN, Number.NaN);
  private lastClampEra: TempleEraId | null = null;
  private lastClampPlatform = true;

  /** Inform Explore clamping when Sanctuary Cutaway removes the roofs/walls visually. */
  setCutaway(on: boolean): void {
    this.cutawayOn = on;
    if (on) {
      this.clearExploreWallClamp();
      this.hasExplorePrevCam = false;
    }
  }

  /** True while the view, or the flight on its way, is inside the open underground vault. */
  get inUndergroundVault(): boolean { return this.inVault; }

  /**
   * Open or close an underground room for the free camera. While it is open, a view that was placed inside `bounds`
   * (amos) stays in that box and the ground clamp leaves it alone. Every other view keeps the normal collision.
   * Closing it brings a camera that is still below back above the ground at once.
   */
  setUndergroundVaultMode(active: boolean, bounds?: UndergroundBounds): void {
    if (active && bounds) {
      this.vaultBounds = bounds;
      const { position } = this.view;
      this.inVault = this.currentMode === 'explore' && !this.isWalking && !this.glide && this.withinVault(position);
      return;
    }
    const wasInside = this.inVault;
    this.vaultBounds = null;
    this.inVault = false;
    if (!wasInside) return;
    this.flight = null;
    this.fixedFov = null;
    this.clearExploreWallClamp();
    this.hasExplorePrevCam = false;
    this.controls.enabled = true;
    this.lastClampEra = null;
    this.clampCameraAboveGround();
    this.applyExplore(1);
  }

  private withinVault(position: THREE.Vector3Like): boolean {
    const b = this.vaultBounds;
    if (!b) return false;
    const x = this.ground.amosX(position.x), y = position.y / this.amahMeters, z = position.z / this.amahMeters;
    return x >= b.x[0] && x <= b.x[1] && y >= b.y[0] && y <= b.y[1] && z >= b.z[0] && z <= b.z[1];
  }

  /**
   * Keep the orbit inside the open vault. The target stays a little away from the walls and takes the camera with it.
   * The camera then comes nearer along its own line of sight, so turning against a wall neither tilts nor jumps.
   */
  private clampToVault(): void {
    const b = this.vaultBounds!;
    const unit = this.amahMeters;
    const cam = this.engine.camera.position;
    const tgt = this.controls.target;
    const min = this.vaultMin.set(this.ground.worldX(b.x[0]), b.y[0] * unit, b.z[0] * unit);
    const max = this.vaultMax.set(this.ground.worldX(b.x[1]), b.y[1] * unit, b.z[1] * unit);
    const inset = 1.5 * unit;
    this.exploreDir.copy(tgt);
    for (const k of ['x', 'y', 'z'] as const) tgt[k] = THREE.MathUtils.clamp(tgt[k], min[k] + inset, max[k] - inset);
    cam.add(this.exploreDir.subVectors(tgt, this.exploreDir));
    this.exploreDir.subVectors(cam, tgt);
    let clear = 1;
    for (const k of ['x', 'y', 'z'] as const) {
      const way = this.exploreDir[k];
      if (way > 0) clear = Math.min(clear, (max[k] - tgt[k]) / way);
      else if (way < 0) clear = Math.min(clear, (min[k] - tgt[k]) / way);
    }
    this.clearExploreWallClamp();
    if (clear >= 1) return;
    // update() gives the orbit its full length back as soon as there is room again.
    this.exploreOrbitDist = this.exploreDir.length();
    this.exploreClampedDist = this.exploreOrbitDist * clear;
    cam.copy(tgt).addScaledVector(this.exploreDir, clear);
  }

  /** Inform explore ground-clamping and walk colliders whether Bayis Shlishi is seated on today's existing Herodian platform. */
  setExistingPlatform(on: boolean): void {
    this.existingPlatformOn = on;
    this.ground.setExistingPlatform(on);
    if (this.isWalking && this.era === 'bayis_shlishi' && !this.ground.holds(this.feet)) {
      this.setWalking(true);
    }
  }

  /** Inform the walker and the camera clamp that today's Mount stands alone, without the Temple or the platforms of the model. */
  setPresentDayOnly(active: boolean): void {
    if (this.ground.presentDayOnly === active) return;
    this.ground.setPresentDayOnly(active);
    this.lastClampEra = null;
    if (this.isWalking && !this.ground.holds(this.feet)) this.setWalking(true);
  }

  /** Let the experimental Blood kernel push the walker out of walls (../engine/bloodWasm.ts). Null keeps the standard path. */
  setExternalWallStepper(stepper: ExternalWallStepper | null): void {
    this.ground.setExternalWallStepper(stepper);
  }

  /** Inform walk colliders whether Bayis Rishon's Broad Wall context structures (incl. Givati Channel 4473) are shown. */
  setRishonBroadWall(on: boolean): void {
    this.ground.setRishonBroadWall(on);
    if (this.isWalking && this.era === 'bayis_rishon' && !this.ground.holds(this.feet)) {
      this.setWalking(true);
    }
  }

  /** Keep free-explore camera cleanly above terrain & retaining platforms while allowing flight through Huldah tunnels. */
  private clampCameraAboveGround(): void {
    const cam = this.engine.camera.position;
    const tgt = this.controls.target;
    if (
      this.lastClampEra === this.era
      && !(this.era === 'givon' && this.isCameraInTunnel(cam)) // lens or aspect may have changed in place
      && this.lastClampPlatform === this.existingPlatformOn
      && cam.distanceToSquared(this.lastClampCam) < 1e-8
      && tgt.distanceToSquared(this.lastClampTarget) < 1e-8
    ) return;
    this.lastClampEra = this.era;
    this.lastClampPlatform = this.existingPlatformOn;
    if (this.ground.presentDayOnly) {
      const clearanceM = 1.55;
      const floor = this.ground.cameraFloor(this.ground.amosX(cam.x), cam.z / this.amahMeters, cam.y / this.amahMeters, clearanceM / this.amahMeters + 0.05)!;
      const lift = floor * this.amahMeters + clearanceM - cam.y;
      if (lift > 0) {
        cam.y += lift;
        tgt.y += lift;
        this.engine.camera.lookAt(tgt);
      }
      this.lastClampCam.copy(cam);
      this.lastClampTarget.copy(tgt);
      return;
    }
    const prev = this.explorePrevCam;
    if (this.era === 'givon') {
      const inside = this.hasExplorePrevCam && givonTunnelFloor(prev.x / AMAH, prev.z / AMAH, prev.y / AMAH) !== null;
      // A single orbit event may overshoot the roof or the side cut. Follow the
      // underground level until the eye returns through the open shaft.
      if (cam.z >= GIVON_TUNNEL.startZ * AMAH && (inside || this.isCameraInTunnel(cam))) {
        // The near plane is 0.35 m from the eye. Allow for its corners as
        // the eye turns, including the narrower cut behind the splayed jamb.
        const { near, fov, aspect } = this.engine.camera;
        const halfHeight = Math.tan(THREE.MathUtils.degToRad(fov / 2));
        const margin = THREE.MathUtils.clamp(near * Math.hypot(1, halfHeight, halfHeight * aspect), 0.40, 0.68);
        cam.z = Math.min(cam.z, GIVON_TUNNEL.lipZ * AMAH - margin);
        const r = givonTunnelHalf((cam.z - margin) / AMAH) * AMAH - margin;
        cam.x = THREE.MathUtils.clamp(cam.x, GIVON_POOL.x * AMAH - r, GIVON_POOL.x * AMAH + r);
        const z = cam.z / AMAH;
        const floor = givonTunnelFloor(cam.x / AMAH, z, -Infinity)!;
        // Project the near-plane radius onto the sloping roof normal. The
        // crown drops by up to 0.11 × 2.6 of the half-span at the walls.
        const grade = (GIVON_POOL.waterDepth - GIVON_POOL.depth) / (GIVON_TUNNEL.endZ - GIVON_TUNNEL.startZ);
        const headroom = margin * Math.hypot(1, grade) + 0.30 * givonTunnelHalf(z) * AMAH;
        cam.y = THREE.MathUtils.clamp(cam.y, floor * AMAH + 1.45, givonVaultY(z) * AMAH - headroom);
        this.engine.camera.lookAt(tgt);
        this.lastClampCam.copy(cam);
        this.lastClampTarget.copy(tgt);
        return;
      }
    }
    const prior = this.hasExplorePrevCam && chizkiyahuTunnelInfo(prev.x, prev.z, this.era, prev.y);
    let channel = chizkiyahuTunnelInfo(cam.x, cam.z, this.era, cam.y);
    if (prior && prior.offset <= TUNNEL_WALK_RADIUS + 1e-6 && Number.isFinite(prior.ceiling)) {
      // An orbit can cross a whole wall in a single event. Stay in the
      // last valid section even if the proposed eye is beyond the rock.
      // Only the open pool of the spring lets it out.
      channel = chizkiyahuTunnelInfo(cam.x, cam.z, this.era);
      if (!channel && !leavesAtSpring(cam, prior)) {
        cam.copy(prev);
        channel = prior;
      }
    }
    if (channel && Number.isFinite(channel.ceiling)) {
      clampChannelCamera(cam, channel);
      this.engine.camera.lookAt(tgt);
      this.lastClampCam.copy(cam);
      this.lastClampTarget.copy(tgt);
      return;
    }
    const xAmos = this.ground.amosX(cam.x);
    const zAmos = cam.z / this.amahMeters;
    let camYAmos = cam.y / this.amahMeters;
    if (this.era === 'mishkan' || this.era === 'shiloh' || this.era === 'givon') {
      const clearanceM = 1.45;
      const solidTop = this.ground.cameraFloor(xAmos, zAmos, camYAmos, clearanceM / this.amahMeters + 0.05);
      const minY = this.era === 'givon' ? (solidTop ?? 0) * this.amahMeters + clearanceM
        : Math.max(clearanceM, solidTop !== null ? solidTop * this.amahMeters + clearanceM : clearanceM);
      if (cam.y < minY) {
        const lift = minY - cam.y;
        cam.y = minY;
        tgt.y += lift;
        this.engine.camera.lookAt(tgt);
      }
      if (this.era !== 'givon' && tgt.y < 0.2) tgt.y = 0.2;
      this.lastClampCam.copy(cam);
      this.lastClampTarget.copy(tgt);
      return;
    }
    const surveyX = this.era === 'bayis_sheni' ? xAmos : cam.x / AMAH;
    const surveyZ = this.era === 'bayis_sheni' ? zAmos : cam.z / AMAH;
    const surveyUnit = this.era === 'bayis_sheni' ? this.amahMeters : AMAH;
    let floorY = channel && channel.offset <= TUNNEL_WALK_RADIUS
      ? channel.floor : this.ground.cityFloor(cam.x, cam.z) ?? terrainHeightAt(cam.x, cam.z);
    let inTunnel = false;
    // Check navigable Beis HaMoked / Beis HaTevilah underground tunnel BEFORE the |modelCam| <= 120.5 sacred-square clamp!
    const mokedTunnel = this.era === 'bayis_sheni' ? sheniMokedTunnelInfo(xAmos, zAmos, camYAmos) : null;
    // Inside the 500×500 amah sacred square (240×240 m) the floor is at y = 0 (or higher on raised Azarah courts, Kevesh ramp & Mizbeach).
    const modelCam = this.modelMeters(cam);
    if (mokedTunnel) {
      floorY = mokedTunnel.floorAmos * this.amahMeters;
      inTunnel = true;
    } else if (Math.abs(modelCam.x) <= 120.5 && Math.abs(modelCam.z) <= 120.5) {
      floorY = Math.max(floorY, 0);
    } else if (
      (this.era === 'bayis_sheni' || (this.era === 'bayis_shlishi' && this.existingPlatformOn))
      && pointInPolygon(surveyX, surveyZ, HERODIAN_AMOS.perimeter)
    ) {
      const esplanadeY = this.era === 'bayis_sheni' ? 0 : -1.68;
      const tunnel = this.tunnelInfo(cam.x, cam.z);
      // A view that was over the court stays there: a fast zoom does not carry it through the paving into the tunnel.
      const before = this.hasExplorePrevCam && prev.y >= esplanadeY ? this.tunnelInfo(prev.x, prev.z) : null;
      const overCourt = before !== null && !before.openShaft;
      if (tunnel && (tunnel.openShaft || (cam.y < esplanadeY && !overCourt))) {
        // Inside the navigable Double or Triple Huldah tunnel (or open northern exit stairwell): follow tunnel steps!
        floorY = Math.max(floorY, tunnel.floorAmos * surveyUnit);
        inTunnel = true;
        // Under the vault the eye also stays below the stone.
        const maxY = tunnel.openShaft ? Infinity : tunnel.ceilingAmos * surveyUnit - VAULT_CLEARANCE;
        if (cam.y > maxY) {
          cam.y = maxY;
          camYAmos = maxY / this.amahMeters;
          this.engine.camera.lookAt(tgt);
        }
      } else {
        // Outside tunnels or above the Herodian esplanade deck: stay above the esplanade.
        floorY = Math.max(floorY, esplanadeY);
      }
    } else if (Math.abs(cam.x) <= 134.5 && Math.abs(cam.z) <= 134.5) {
      floorY = Math.max(floorY, -1.68);
    }
    // Never let the orbit/explore camera dip to ground level or clip inside raised courtyards, stairs, the Kevesh ramp, or the Mizbeach!
    const clearanceM = inTunnel ? 1.15 : 1.55;
    const solidTop = this.ground.cameraFloor(xAmos, zAmos, camYAmos, clearanceM / this.amahMeters + 0.05);
    if (solidTop !== null) {
      floorY = Math.max(floorY, solidTop * this.amahMeters);
    }
    const minY = floorY + clearanceM;
    if (cam.y < minY) {
      const lift = minY - cam.y;
      cam.y = minY;
      tgt.y += lift;
      this.engine.camera.lookAt(tgt);
    }
    const tGround = terrainHeightAt(tgt.x, tgt.z);
    if (tgt.y < tGround - 2) {
      tgt.y = tGround - 2;
    }
    this.lastClampCam.copy(cam);
    this.lastClampTarget.copy(tgt);
  }

  setAmahStandard(id: AmahStandardId): void {
    this.setAmahMeters(AMAH_STANDARDS[id].meters);
  }

  setAmahMeters(amahMeters: number): void {
    const previous = this.amahMeters;
    if (previous === amahMeters) return;
    const wasInTunnel = this.isWalkerInTunnel();
    const [x, y, z] = this.feet;
    const worldX = this.ground.worldX(x);
    // The vault takes the new scale with the Temple, so a view inside of it goes along.
    const inside = this.inVault
      ? [this.engine.camera.position, this.controls.target, ...(this.flight ? [this.flight.toPosition, this.flight.toTarget] : [])]
        .map((point) => ({ point, x: this.ground.amosX(point.x) }))
      : [];
    this.ground.setAmahMeters(amahMeters);
    for (const { point, x: at } of inside) {
      point.set(this.ground.worldX(at), point.y * amahMeters / previous, point.z * amahMeters / previous);
    }
    this.lastClampEra = null;
    this.hasExplorePrevCam = false;
    this.clearExploreWallClamp();
    if (this.currentMode === 'cinematic') {
      this.applyFilm();
      return;
    }
    if (!this.isWalking) return;
    // The open shaft and lower passage are both fixed in surveyed metres.
    const atPool = this.era === 'givon' && !this.ground.presentDayOnly && (wasInTunnel
      || Math.hypot(worldX / AMAH - GIVON_POOL.x, z * previous / AMAH - GIVON_POOL.z) <= GIVON_POOL.radius + 1.55);
    if (atPool || (wasInTunnel && this.era === 'bayis_shlishi') || chizkiyahuTunnelInfo(worldX, z * previous, this.era, y * previous)) {
      this.feet = [this.ground.amosX(worldX), y * previous / amahMeters, z * previous / amahMeters];
    }
    if (!this.ground.holds(this.feet)) this.feet = this.ground.stand(this.feet[0], this.feet[2], this.feet[1]) ?? this.feet;
    this.eyeHeight = this.feet[1] + this.ground.eyeHeightAmos;
    this.flight = null;
    this.walkView();
    this.place(this.position, this.target);
    this.serial++;
  }

  /** Walk on the ground that the scene shows. Options that are left out stay as they are. */
  setShittah(options: Partial<ShittahOptions>): void {
    this.ground.setShittah(options);
    // The drawer also sends full snapshots for unrelated edits and on ordinary startup.
    const reading = options.yomKippurUlamCrimsonStrip;
    const inspecting = reading !== undefined && (reading !== this.crimsonReading || Object.keys(options).length === 1);
    if (reading !== undefined) this.crimsonReading = reading;
    if (inspecting || this.crimsonInspectionSerial !== -1) this.setCrimsonInspection(inspecting);
    this.lastClampEra = null;
    // Something new stands in his place, or the floor under him is gone.
    if (this.isWalking && !this.ground.holds(this.feet)) this.setWalking(true);
  }

  /** The same for the side of the Kevesh alone. */
  setKevesh(from: ShittahOptions['keveshDirection']): void {
    this.setShittah({ keveshDirection: from });
  }

  /** Switch between first-person eye-level and overhead third-person follow camera while walking. */
  setWalkPerspective(perspective: WalkPerspective): void {
    if (this.perspective === perspective) return;
    this.perspective = perspective;
    if (perspective === 'overhead') {
      this.overheadYaw = this.bestOverheadYaw(this.yaw);
      this.overheadSpringDist = this.overheadDist;
    }
    if (this.isWalking) {
      this.serial++;
      this.walkView();
      this.place(this.position, this.target);
      this.applyExplore(1);
    }
  }

  /** Jump to a comfortable viewing angle preset in overhead mode (or rotate/tilt the current walking view). */
  setOverheadAngle(preset: 'shoulder' | 'angled' | 'topdown'): void {
    if (preset === 'shoulder') {
      this.overheadPitch = 0.34;
      this.overheadDist = 6.2;
    } else if (preset === 'topdown') {
      this.overheadPitch = 1.38;
      this.overheadDist = 17.5;
    } else {
      this.overheadPitch = 0.72;
      this.overheadDist = 10.5;
    }
    if (this.isWalking && this.perspective === 'overhead') {
      this.overheadYaw = this.bestOverheadYaw(this.overheadYaw);
    }
    this.overheadSpringDist = this.overheadDist;
    if (this.isWalking) {
      this.serial++;
      this.walkView();
      this.place(this.position, this.target);
      this.applyExplore(1);
    }
  }

  /**
   * Choose the nearest unobstructed overhead azimuth when a wall or chamber sits immediately behind
   * the player (e.g. Pinchas HaMalbish beside Sha'ar Nikanor at Yom Kippur Step 0).
   */
  private bestOverheadYaw(baseYaw: number, dist = this.overheadDist, pitch = this.overheadPitch): number {
    const wx = this.ground.worldX(this.feet[0]);
    const wy = this.feet[1] * this.amahMeters;
    const wz = this.feet[2] * this.amahMeters;
    const horiz = Math.cos(pitch) * dist;
    const vert = Math.sin(pitch) * dist;
    const test = (yaw: number): number => {
      const gx = wx + Math.sin(yaw) * horiz;
      const gy = wy + 1.15 + vert;
      const gz = wz + Math.cos(yaw) * horiz;
      return this.ground.rayClearFraction(
        this.feet[0], this.feet[1] + 2.8, this.feet[2],
        this.ground.amosX(gx), gy / this.amahMeters, gz / this.amahMeters,
      );
    };
    const baseClear = test(baseYaw);
    if (baseClear >= 0.85) return baseYaw;
    let bestYaw = baseYaw;
    let bestFrac = baseClear;
    for (let deg = 30; deg <= 180; deg += 30) {
      for (const s of [-1, 1] as const) {
        if (deg === 180 && s === 1) continue;
        const cand = baseYaw + (s * deg * Math.PI) / 180;
        const frac = test(cand);
        if (frac >= 0.999) return cand;
        if (frac > bestFrac + 0.05) {
          bestFrac = frac;
          bestYaw = cand;
        }
      }
    }
    return bestYaw;
  }

  /** Rotate or tilt the active walking camera angle by `(dYaw, dPitch)` radians (works in both 1st-Person & Overhead). */
  nudgeWalkAngle(dYaw: number, dPitch = 0): void {
    if (!this.isWalking) return;
    if (this.perspective === 'overhead') {
      this.overheadYaw += dYaw;
      this.overheadPitch = THREE.MathUtils.clamp(this.overheadPitch + dPitch, 0.22, 1.48);
    } else {
      this.yaw += dYaw;
      this.pitch = THREE.MathUtils.clamp(this.pitch + dPitch, -1.35, 1.35);
    }
    this.serial++;
    this.walkView();
    this.place(this.position, this.target);
    this.applyExplore(1);
  }

  /** Place the walker on valid ground at `(xAmos, zAmos)` facing `lookAtAmos`, in first-person or overhead mode. */
  placeWalker(
    xAmos: number,
    zAmos: number,
    lookAtAmos?: readonly [number, number] | readonly [number, number, number],
    opts: { instant?: boolean; perspective?: WalkPerspective; preferredEyeAmos?: number } = {},
  ): Vec3 {
    this.autoWalk = null;
    this.glide = null;
    this.setMode('explore');
    if (opts.perspective) this.perspective = opts.perspective;
    const spot = this.standPoint(xAmos, zAmos, opts.preferredEyeAmos);
    const forward = new THREE.Vector3(-1, 0, 0);
    if (lookAtAmos) {
      const lx = lookAtAmos[0]!;
      const lz = lookAtAmos.length === 3 ? lookAtAmos[2]! : lookAtAmos[1]!;
      const ly = lookAtAmos.length === 3 ? lookAtAmos[1]! : spot[1] + this.ground.eyeHeightAmos;
      const dx = lx - spot[0];
      const dz = lz - spot[2];
      const horiz = Math.hypot(dx, dz);
      if (horiz > 1e-3) {
        forward.set(dx, (ly - (spot[1] + this.ground.eyeHeightAmos)) * 0.45, dz).normalize();
      }
    }
    this.isWalking = true;
    this.inVault = false;
    this.feet = spot;
    this.eyeHeight = spot[1] + this.ground.eyeHeightAmos;
    this.yaw = Math.atan2(-forward.x, -forward.z);
    this.overheadYaw = this.perspective === 'overhead' ? this.bestOverheadYaw(this.yaw) : this.yaw;
    this.overheadSpringDist = this.overheadDist;
    this.pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(forward.y, -1, 1)), -0.28, 0.28);
    this.walkSpeed = 0;
    this.walkView();
    if (opts.instant || this.deterministic) {
      this.flight = null;
      this.poiId = null;
      this.serial++;
      this.controls.enabled = false;
      this.fixedFov = null;
      this.place(this.position, this.target);
      this.applyExplore(1);
    } else {
      this.startFlight(this.position.toArray(), this.target.toArray());
    }
    return spot;
  }

  /** Smoothly walk the player along ground waypoints (in amos). Any manual key/stick cancels auto-walk. */
  autoWalkTo(
    waypointsAmos: readonly (readonly [number, number])[],
    stopRadiusAmos = 4.5,
    onArrive?: () => void,
  ): void {
    if (!waypointsAmos.length) {
      onArrive?.();
      return;
    }
    if (!this.isWalking) this.setWalking(true);
    this.flight = null;
    this.glide = null;
    this.controls.enabled = false;
    this.autoWalk = {
      waypoints: waypointsAmos,
      index: 0,
      stopRadius: Math.max(1.2, stopRadiusAmos),
      onArrive,
      stuckTimer: 0,
      lastX: this.feet[0],
      lastZ: this.feet[2],
    };
  }

  cancelAutoWalk(): void {
    this.autoWalk = null;
  }

  /** Go on foot, or fly freely again. Enters explore mode when walking begins. False where nobody can walk. */
  setWalking(on: boolean): boolean {
    this.clearExploreWallClamp();
    this.hasExplorePrevCam = false;
    this.autoWalk = null;
    if (!on) {
      if (!this.isWalking) return true;
      this.isWalking = false;
      this.walkSpeed = 0;
      this.look = null;
      this.flight = null;
      if (this.engine.camera.near !== 0.35 && !this.engine.renderer.xr.isPresenting) {
        this.engine.camera.near = 0.35;
        this.engine.camera.updateProjectionMatrix();
      }
      this.controls.enabled = this.currentMode === 'explore';
      this.controls.dampingFactor = this.ORBIT_DAMPING_60HZ;
      this.controls.update();
      this.applyExplore(1);
      return true;
    }
    if (!this.canWalk) return false;
    const wasFilm = this.currentMode !== 'explore';
    this.setMode('explore');
    const { x, y, z } = this.engine.camera.position;
    const px = this.ground.amosX(x), py = y / this.amahMeters, pz = z / this.amahMeters;
    const outOfBounds = this.amahMeters === BASE_AMAH_METERS
      ? Math.abs(x) / AMAH > OUTER_WALK - 40 || z / AMAH < -(OUTER_WALK - 40) || z / AMAH > OUTER_WALK_SOUTH - 40
      : Math.abs(px) > OUTER_WALK - 40 || pz < -(OUTER_WALK - 40) || pz > OUTER_WALK_SOUTH - 40;
    const outsideMountFromFilm = this.era === 'bayis_shlishi' && (Math.abs(px) > 250 || Math.abs(pz) > 250) && (wasFilm || py > 35);
    const away = outOfBounds || outsideMountFromFilm;
    const from: Vec3 = away ? EAST_GATE[this.era] : [px, 0, pz];
    const forward = this.engine.camera.getWorldDirection(new THREE.Vector3());
    if (away || Math.hypot(forward.x, forward.z) < 0.05) forward.set(-1, 0, 0);
    this.walkTo(this.ground.stand(from[0], from[2], away ? undefined : y / this.amahMeters) ?? EAST_GATE[this.era], forward);
    return true;
  }

  /** Travel to a place on the map, in amos, and keep the direction of view. On foot, stay on foot. */
  travelTo(xAmos: number, zAmos: number): void {
    this.setMode('explore');
    const camera = this.engine.camera;
    const forward = camera.getWorldDirection(new THREE.Vector3());
    const edge = OUTER_WALK - 4;
    const southEdge = OUTER_WALK_SOUTH - 4;
    const spot = this.ground.stand(THREE.MathUtils.clamp(xAmos, -edge, edge), THREE.MathUtils.clamp(zAmos, -edge, southEdge));
    if (this.isWalking && spot) {
      this.walkTo(spot, forward);
      return;
    }
    // In the air, keep the height, but stay clear of the ground and come down to eye level for the rooms of the House.
    const eye = new THREE.Vector3(this.ground.worldX(xAmos), 0, zAmos * this.amahMeters);
    const { floor, roof } = INTERIORS[this.era];
    const indoors = interiorAmount({ x: xAmos * AMAH, y: ((floor[1] + roof[1]) / 2) * AMAH, z: zAmos * AMAH }, this.era) > 0.5;
    const ground = spot?.[1] ?? LEVELS.outer;
    const level = indoors ? floor[1] + this.ground.eyeHeightAmos : Math.max(ground + 5, camera.position.y / this.amahMeters);
    eye.y = level * this.amahMeters;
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
    this.eyeHeight = feet[1] + this.ground.eyeHeightAmos;
    if (this.engine.camera.near !== 0.15 && !this.engine.renderer.xr.isPresenting) {
      this.engine.camera.near = 0.15;
      this.engine.camera.updateProjectionMatrix();
    }
    this.yaw = Math.atan2(-forward.x, -forward.z);
    this.pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(forward.y, -1, 1)), -0.35, 0.35);
    this.walkView();
    if (this.engine.camera.position.distanceTo(this.position) > 120) {
      // Snap straight to eye level from far overview so entering Walk Mode never swoops through the Kidron Valley road plane over Yad Avshalom.
      this.clearExploreWallClamp();
      this.hasExplorePrevCam = false;
      this.poiId = null;
      this.serial++;
      this.look = null;
      this.flight = null;
      this.inVault = false;
      this.fixedFov = null;
      this.place(this.position, this.target);
      this.applyExplore(1);
      return;
    }
    this.startFlight(this.position.toArray(), this.target.toArray());
  }

  private overheadDistBounds(): readonly [number, number] {
    const wx = this.ground.worldX(this.feet[0]);
    const wy = this.feet[1] * this.amahMeters;
    const wz = this.feet[2] * this.amahMeters;
    this.overheadProbe.set(wx, wy + 1.05, wz);
    const surveyUnit = this.era === 'bayis_sheni' ? this.amahMeters : AMAH;
    const esplanadeAmos = this.era === 'bayis_sheni' ? 0 : EXISTING_ESPLANADE_Y;
    const inTunnel = this.era === 'givon' ? this.isWalkerInTunnel() : wy / surveyUnit < esplanadeAmos - 0.5 && this.tunnelInfo(wx, wz) !== null;
    const indoors = inTunnel ? 1 : interiorAmount(this.modelMeters(this.overheadProbe), this.era);
    return [THREE.MathUtils.lerp(4.5, 2.8, indoors), THREE.MathUtils.lerp(32, 5.2, indoors)];
  }

  private ensureExploreZoomTargetDist(): void {
    if (
      this.currentMode !== 'explore'
      || this.isWalking
      || !this.controls.enabled
      || this.flight
      || this.glide
      || this.inVault
      || this.deterministic
      || this.exploreClampedDist !== null
    ) return;
    const cam = this.engine.camera.position;
    const tgt = this.controls.target;
    this.exploreDir.subVectors(tgt, cam);
    const curDist = this.exploreDir.length();
    if (!Number.isFinite(curDist)) return;
    const modelCam = this.modelMeters(cam);
    const mcX = modelCam.x;
    const mcZ = modelCam.z;
    const inside = interiorAmount(modelCam, this.era) > 0.5;
    let altitude = 0;
    if (!inside) {
      const solidTop = this.ground.cameraFloor(
        this.ground.amosX(cam.x),
        cam.z / this.amahMeters,
        cam.y / this.amahMeters,
        2.0 / this.amahMeters,
      );
      const surfaceY = Math.max(
        terrainHeightAt(cam.x, cam.z),
        Math.abs(mcX) <= 120.5 && Math.abs(mcZ) <= 120.5 ? 0 : -Infinity,
        solidTop !== null ? solidTop * this.amahMeters : -Infinity,
      );
      altitude = Math.max(0, cam.y - surfaceY);
    }
    const desiredMin = computeExploreMinTargetDist(altitude, inside);
    if (curDist >= desiredMin) return;
    if (curDist > 1e-5) {
      this.exploreDir.multiplyScalar(1 / curDist);
    } else {
      this.engine.camera.getWorldDirection(this.exploreDir).normalize();
    }
    let nextDist = desiredMin;
    if (!this.cutawayOn) {
      const endX = cam.x + this.exploreDir.x * desiredMin;
      const endY = cam.y + this.exploreDir.y * desiredMin;
      const endZ = cam.z + this.exploreDir.z * desiredMin;
      const wallFrac = this.ground.rayWallClearFraction(
        this.ground.amosX(cam.x),
        cam.y / this.amahMeters,
        cam.z / this.amahMeters,
        this.ground.amosX(endX),
        endY / this.amahMeters,
        endZ / this.amahMeters,
        0.45,
      );
      if (wallFrac < 1) {
        nextDist = inside
          ? Math.max(curDist, desiredMin * wallFrac)
          : Math.max(curDist, Math.min(desiredMin, Math.max(1.5, desiredMin * wallFrac)));
      }
    }
    if (nextDist <= curDist + 1e-4) return;
    tgt.copy(cam).addScaledVector(this.exploreDir, nextDist);
  }

  private walkView(dt = 0): void {
    const channel = this.ground.channel(this.feet[0], this.feet[2], this.feet[1]);
    // The full chase arm cannot fit in a metre-wide passage. Pull it to
    // eye level until the walker steps out, keeping the chosen heading.
    if (channel) {
      this.position.set(this.ground.worldX(this.feet[0]), this.eyeHeight * this.amahMeters, this.feet[2] * this.amahMeters);
      clampChannelCamera(this.position, channel);
      const overhead = this.perspective === 'overhead';
      this.target.set(0, 0, -3).applyEuler(this.rotation.set(overhead ? -0.12 : this.pitch, overhead ? this.overheadYaw : this.yaw, 0, 'YXZ')).add(this.position);
      return;
    }
    const bob = !this.deterministic && this.perspective === 'first_person' && this.walkSpeed > 0.2
      ? Math.sin(this.stridePhase * 2) * 0.032 * Math.min(1, this.walkSpeed / WALK_SPEED_METERS_PER_SEC)
      : 0;
    if (this.perspective === 'overhead') {
      const wx = this.ground.worldX(this.feet[0]);
      const wy = this.feet[1] * this.amahMeters;
      const wz = this.feet[2] * this.amahMeters;
      this.target.set(wx, wy + 1.05, wz);
      const surveyUnit = this.era === 'bayis_sheni' ? this.amahMeters : AMAH;
      const esplanadeAmos = this.era === 'bayis_sheni' ? 0 : EXISTING_ESPLANADE_Y;
      const inTunnel = this.era === 'givon' ? this.isWalkerInTunnel() : wy / surveyUnit < esplanadeAmos - 0.5 && this.tunnelInfo(wx, wz) !== null;
      const indoors = inTunnel ? 1 : interiorAmount(this.modelMeters(this.target), this.era);
      const desiredDist = THREE.MathUtils.lerp(this.overheadDist, Math.min(this.overheadDist, 5.2), indoors);
      const elev = THREE.MathUtils.lerp(this.overheadPitch, Math.min(this.overheadPitch, 0.36), indoors);
      const horiz = Math.cos(elev) * desiredDist;
      const vert = Math.sin(elev) * desiredDist;
      const goalX = wx + Math.sin(this.overheadYaw) * horiz;
      const goalY = wy + 1.15 + vert;
      const goalZ = wz + Math.cos(this.overheadYaw) * horiz;
      // Spring-arm wall occlusion check: pull camera smoothly in front of any stone wall/gatehouse!
      const clearFrac = this.ground.rayClearFraction(
        this.feet[0], this.feet[1] + 2.8, this.feet[2],
        this.ground.amosX(goalX), goalY / this.amahMeters, goalZ / this.amahMeters,
      );
      const safeDist = clearFrac < 1 ? Math.max(0, desiredDist * clearFrac) : Math.max(2.3, desiredDist);
      this.overheadSpringDist = dt > 0 && !this.deterministic && safeDist > this.overheadSpringDist
        ? THREE.MathUtils.damp(this.overheadSpringDist, safeDist, 6, dt)
        : safeDist;
      const sHoriz = Math.cos(elev) * this.overheadSpringDist;
      const sVert = Math.sin(elev) * this.overheadSpringDist;
      const anchorY = THREE.MathUtils.lerp(wy + this.ground.eyeHeightAmos * this.amahMeters, wy + 1.15, THREE.MathUtils.clamp(this.overheadSpringDist, 0, 1));
      this.position.set(
        wx + Math.sin(this.overheadYaw) * sHoriz,
        anchorY + sVert,
        wz + Math.cos(this.overheadYaw) * sHoriz,
      );
      const groundHere = this.era === 'givon' ? -Infinity : terrainHeightAt(this.position.x, this.position.z);
      const solidHere = this.ground.cameraFloor(this.ground.amosX(this.position.x), this.position.z / this.amahMeters, this.position.y / this.amahMeters, 0.65 / this.amahMeters + 0.05);
      const minOverY = Math.max(groundHere + 1.0, solidHere !== null ? solidHere * this.amahMeters + 0.65 : -Infinity);
      if (this.position.y < minOverY) this.position.y = minOverY;
      // When tightly backed into a wall and pulled onto the player eye spot, look forward instead of down at feet.
      if (this.overheadSpringDist < 0.75) {
        this.target.set(0, 0, -3).applyEuler(this.rotation.set(this.pitch, this.yaw, 0, 'YXZ')).add(this.position);
      }
      return;
    }
    this.position.set(this.ground.worldX(this.feet[0]), this.eyeHeight * this.amahMeters, this.feet[2] * this.amahMeters);
    this.position.y += bob;
    // During a fast descent the damped eye can trail the feet by several risers.
    if (this.era === 'givon' && this.isWalkerInTunnel()) {
      this.position.y = Math.min(this.position.y, givonVaultY(this.position.z / AMAH) * AMAH - VAULT_CLEARANCE);
    }
    this.target.set(0, 0, -3).applyEuler(this.rotation.set(this.pitch, this.yaw, 0, 'YXZ')).add(this.position);
  }

  private startFlight(position: Vec3, target: Vec3, fov?: number): void {
    this.clearExploreWallClamp();
    this.hasExplorePrevCam = false;
    this.poiId = null;
    this.serial++;
    this.look = null;
    const camera = this.engine.camera;
    const toPosition = new THREE.Vector3(...position);
    const toTarget = new THREE.Vector3(...target);
    this.inVault = !this.isWalking && this.withinVault(toPosition);
    const lens = this.fixedFov ?? this.roomFov();
    const reduced = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (this.deterministic || reduced) {
      this.flight = null;
      this.fixedFov = fov ?? null;
      this.place(toPosition, toTarget);
      this.controls.enabled = !this.isWalking;
      this.applyExplore(1);
      return;
    }
    const distance = camera.position.distanceTo(toPosition);
    const fromModel = this.modelMeters(camera.position);
    const fromX = fromModel.x;
    const from = interiorAmount(fromModel, this.era);
    const toModel = this.modelMeters(toPosition);
    const to = interiorAmount(toModel, this.era);
    const sameRoom = from > 0.98 && to > 0.98 && distance < ROOM_FLIGHT
      && !PARTITION_X[this.era].some((x) => x >= Math.min(fromX, toModel.x) - 1e-8
        && x <= Math.max(fromX, toModel.x) + 1e-8);
    const rise = Math.min(24, distance * 0.22);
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
      rise,
      cut: (!sameRoom && (from > 0.02 || to > 0.02))
        || this.ground.flightBlocked(camera.position, toPosition, rise),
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
    this.clearExploreWallClamp();
    this.setMode('explore');
    this.isWalking = false;
    this.flight = null;
    this.poiId = null;
    this.serial++;
    this.fixedFov = fov ?? null;
    this.place(new THREE.Vector3(...position), new THREE.Vector3(...target));
    this.inVault = this.withinVault(this.engine.camera.position);
    this.controls.enabled = true;
    this.glide = null;
    this.applyExplore(1);
  }

  /** Re-apply the current view, for example after the window changed shape. */
  refresh(): void {
    if (this.currentMode === 'cinematic') this.applyFilm();
    else this.applyExplore(1);
  }

  /** Advance the interactive loop. Frame capture uses `seek` instead. */
  update(dt: number, glideTime?: number): void {
    if (this.crimsonInspectionSerial !== -1 && this.crimsonInspectionSerial !== this.serial) {
      this.setCrimsonInspection(false);
    }
    if (this.keys.size && cameraMoveKeysBlocked()) this.keys.clear();
    if (this.currentMode === 'cinematic') {
      if (this.isPlaying && !this.deterministic) {
        this.currentTime = clampTime(this.currentTime + dt, this.era);
        if (this.currentTime >= this.duration) this.isPlaying = false;
        this.applyFilm();
      } else if (!this.deterministic) {
        this.idle += dt;
      }
      return;
    }
    if (!this.deterministic) this.idle += dt;
    if (this.glide) {
      this.advanceGlide(dt, glideTime);
      this.applyExplore(1);
      return;
    }
    if (this.flight) {
      this.applyExplore(this.advanceFlight(this.flight, dt));
      return;
    }
    if (this.isWalking) {
      this.walk(dt);
    } else {
      const moving = this.hasMoveInput();
      const cam = this.engine.camera.position;
      const tgt = this.controls.target;
      if (!this.hasExplorePrevCam) {
        this.explorePrevCam.copy(cam);
        this.hasExplorePrevCam = true;
      }
      if (!moving && this.exploreOrbitDist !== null && this.exploreClampedDist !== null && !this.cutawayOn && !this.deterministic) {
        this.exploreDir.subVectors(cam, tgt);
        const liveDist = this.exploreDir.length();
        if (liveDist > 1e-6) {
          if (liveDist < this.exploreClampedDist - 1e-3) {
            // OrbitControls already zoomed IN synchronously on wheel/pinch: accept the closer distance immediately.
            this.clearExploreWallClamp();
          } else {
            // Preserve pure orbit radius, or accumulate synchronous wheel/pinch zoom-out factor.
            const zoomFactor = liveDist > this.exploreClampedDist + 1e-3
              ? liveDist / this.exploreClampedDist
              : 1;
            let nextUnclamped = this.exploreOrbitDist * zoomFactor;
            if (this.inVault && this.vaultBounds) {
              nextUnclamped = Math.min(nextUnclamped, Math.max(2, this.vaultMin.distanceTo(this.vaultMax)));
            } else if (zoomFactor > 1.001) {
              const mTgtRaw = this.modelMeters(tgt);
              const mTgt = { x: mTgtRaw.x, y: mTgtRaw.y, z: mTgtRaw.z };
              const mCamRaw = this.modelMeters(cam);
              const mCam = { x: mCamRaw.x, y: mCamRaw.y, z: mCamRaw.z };
              nextUnclamped = resolveSanctuaryWallZoomExit(
                mTgt,
                mCam,
                liveDist,
                this.era,
                this.exploreClampedDist,
                nextUnclamped,
                zoomFactor,
              );
            }
            cam.copy(tgt).addScaledVector(this.exploreDir, nextUnclamped / liveDist);
          }
        } else {
          this.clearExploreWallClamp();
        }
      }
      this.moveByKeys(dt);
      this.controls.dampingFactor = dt > 0 ? 1 - Math.pow(1 - this.ORBIT_DAMPING_60HZ, dt * 60) : this.ORBIT_DAMPING_60HZ;
      this.controls.update(dt);
      if (this.inVault) {
        this.clampToVault();
      } else {
        this.clampExploreWalls(this.explorePrevCam);
        this.clampCameraAboveGround();
      }
      this.explorePrevCam.copy(cam);
      this.hasExplorePrevCam = true;
    }
    this.engine.camera.updateMatrixWorld();
    this.applyExplore(1);
  }

  private advanceGlide(dt: number, glideTime?: number): void {
    const g = this.glide;
    if (!g) return;
    // Story glides follow the cast's clock, including pauses and slow frames.
    g.elapsed = glideTime ?? (g.elapsed + Math.min(dt, 0.08));
    const pts = g.waypoints;
    const last = pts[pts.length - 1]!;
    if (g.elapsed >= g.totalDuration) {
      this.fixedFov = last.fov;
      this.place(last.pos, last.target);
      this.glide = null;
      this.controls.enabled = true;
      return;
    }
    // Smooth global ease-in at launch & ease-out at arrival without stalling at interior waypoints.
    const rawFrac = g.elapsed / g.totalDuration;
    const smoothFrac = rawFrac < 0.08
      ? 0.08 * (rawFrac / 0.08) * (rawFrac / 0.08) * (3 - 2 * (rawFrac / 0.08))
      : rawFrac > 0.90
        ? 0.90 + 0.10 * (1 - Math.pow(1 - (rawFrac - 0.90) / 0.10, 2))
        : rawFrac;
    const sampleT = smoothFrac * g.totalDuration;
    let idx = 0;
    while (idx + 1 < pts.length - 1 && pts[idx + 1]!.t <= sampleT) idx++;
    const a = pts[idx]!, b = pts[idx + 1]!;
    const u = Math.max(0, Math.min(1, (sampleT - a.t) / Math.max(1e-4, b.t - a.t)));
    if (g.posCurve && g.targetCurve) {
      const curveU = (idx + u) / (pts.length - 1);
      g.posCurve.getPoint(curveU, this.position);
      g.targetCurve.getPoint(curveU, this.target);
      this.fixedFov = THREE.MathUtils.lerp(a.fov, b.fov, u);
    } else {
      const s = u * u * (3 - 2 * u);
      this.position.lerpVectors(a.pos, b.pos, s);
      this.target.lerpVectors(a.target, b.target, s);
      this.fixedFov = THREE.MathUtils.lerp(a.fov, b.fov, s);
    }
    this.place(this.position, this.target);
  }

  dispose(): void {
    this.listeners.abort();
    this.controls.dispose();
  }

  private enterCinematic(): void {
    this.clearExploreWallClamp();
    this.hasExplorePrevCam = false;
    if (this.currentMode !== 'cinematic') this.serial++;
    this.currentMode = 'cinematic';
    this.inVault = false;
    this.isWalking = false;
    this.autoWalk = null;
    this.walkSpeed = 0;
    this.look = null;
    if (this.engine.camera.near !== 0.35 && !this.engine.renderer.xr.isPresenting) {
      this.engine.camera.near = 0.35;
      this.engine.camera.updateProjectionMatrix();
    }
    this.controls.enabled = false;
    this.flight = null;
    this.glide = null;
    this.poiId = null;
    this.fixedFov = null;
    this.keys.clear();
  }

  private place(position: THREE.Vector3, target: THREE.Vector3): void {
    this.clearExploreWallClamp();
    this.engine.camera.position.copy(position);
    this.controls.target.copy(target);
    this.engine.camera.lookAt(target);
    this.engine.camera.updateMatrixWorld();
    this.explorePrevCam.copy(position);
    this.hasExplorePrevCam = true;
  }

  private applyFilm(): void {
    const pose = samplePose(this.pose, this.currentTime, true, this.era);
    const camera = this.engine.camera;
    this.modelToWorld(camera.position.set(...pose.position));
    camera.lookAt(this.modelToWorld(this.target.set(...pose.target)));
    camera.updateMatrixWorld();
    this.setFov(pose.fov);
    const dusk = this.manualLighting || this.era !== 'bayis_shlishi' ? 0 : duskAt(this.currentTime);
    if (dusk > 0 && dusk < 1) this.useDusk(dusk);
    else this.applyBaseLight(lightingAt(this.currentTime, this.era));
    this.applySurroundings(this.manualLighting ? 1 : dipAt(this.currentTime, this.era));
  }

  private applyExplore(exposureFactor: number): void {
    this.setFov(this.fixedFov ?? this.roomFov());
    this.applySurroundings(exposureFactor);
  }

  /** The automatic lens: wider inside the House. */
  private roomFov(position = this.engine.camera.position): number {
    // On foot the lens is wide in first-person, and slightly tighter in overhead follow view.
    if (this.isWalking) return this.perspective === 'overhead' ? 48 : 60;
    return THREE.MathUtils.lerp(46, 56, interiorAmount(this.modelMeters(position), this.era));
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

  /** The viewer's hour if there is one, else their preset, else `fallback` from the film. */
  private applyBaseLight(fallback: TimeOfDay): void {
    if (this.manualHour !== null) this.useHour(this.manualHour);
    else this.useLighting(this.manualLighting ?? fallback);
  }

  /** The sky at a free hour. Colours, sun and shadow glide between the presets, as at dusk. */
  private useHour(hour: number): void {
    if (this.litHour === hour && this.litPreset === null && this.engine.getSolarHour() === hour) return;
    this.engine.setSolarHour(hour);
    this.litPreset = null;
    this.litHour = hour;
    this.night = nightAmountAt(hour);
    this.bloomBase.strength = this.engine.bloom.strength;
    this.bloomBase.threshold = this.engine.bloom.threshold;
  }

  private useLighting(preset: TimeOfDay): void {
    if (preset === this.litPreset && preset === this.engine.timeOfDay) return;
    this.litHour = null;
    this.engine.setTimeOfDay(preset);
    this.litPreset = preset;
    this.night = preset === 'twilight' ? 1 : 0;
    this.bloomBase.strength = this.engine.bloom.strength;
    this.bloomBase.threshold = this.engine.bloom.threshold;
  }

  private useDusk(amount: number): void {
    this.engine.blendTimeOfDay(DUSK.from, DUSK.to, amount);
    this.litPreset = null;
    this.litHour = null;
    this.night = amount;
    this.bloomBase.strength = this.engine.bloom.strength;
    this.bloomBase.threshold = this.engine.bloom.threshold;
  }

  private applySurroundings(exposureFactor: number, worldPos: THREE.Vector3Like = this.engine.camera.position): void {
    const interior = interiorAmount(this.modelMeters(worldPos), this.era);
    // `setInterior` rewrites the exposure, so the dip is applied after it.
    this.engine.setInterior(interior);
    // The grade. White marble clips in daylight, and the lamps and gold of the
    // House add to the engine's indoor lift, so both are pulled back.
    const { night } = this;
    const { lerp } = THREE.MathUtils;
    // Exposure tuning now lives directly in engine PRESETS (no double-pullback grade).
    this.engine.renderer.toneMappingExposure *= exposureFactor;
    const bloom = this.engine.bloom;
    bloom.strength = this.bloomBase.strength * lerp(lerp(0.9, 0.7, interior), 1, night);
    bloom.threshold = this.bloomBase.threshold + (1 - night) * lerp(0.15, 0.45, interior);
    const focus = interior > 0.5;
    if (focus !== this.shadowFocused) {
      this.shadowFocused = focus;
      const [centre, reach] = INDOOR_SHADOW[this.era];
      if (focus) this.engine.focusShadow(this.position.set(this.ground.worldX(centre[0]), centre[1] * this.amahMeters, centre[2] * this.amahMeters), reach * this.amahMeters);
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
      const position = flightPoint(this.position, flight.fromPosition, flight.toPosition, flight.rise, e);
      this.place(position, this.target.lerpVectors(flight.fromTarget, flight.toTarget, e));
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
    if (cameraMoveKeysBlocked(event) || (event.repeat && !this.keys.has(event.code))) return;
    // In the film, S belongs to the HUD, which opens the sources. In explore mode it walks back.
    if (event.code === 'KeyS' && this.currentMode === 'cinematic') return;
    const shift = event.code === 'ShiftLeft' || event.code === 'ShiftRight';
    if (!shift && !(this.isWalking ? WALK_KEYS : MOVE_KEYS).has(event.code)) return;
    if (!this.isWalking && event.code.startsWith('Arrow') && event.target instanceof Element && inScrollPanel(event.target)) return;
    if (event.code.startsWith('Arrow')) event.preventDefault();
    this.keys.add(event.code);
    if (!shift) this.cancelGlide();
    if (!shift && !this.deterministic && this.currentMode === 'cinematic') this.setMode('explore');
  }

  private axis(positive: string, negative: string): number {
    return (this.keys.has(positive) ? 1 : 0) - (this.keys.has(negative) ? 1 : 0);
  }

  /** Forward and back, from the keys and the thumb pad. */
  private get ahead(): number {
    return THREE.MathUtils.clamp(this.axis('KeyW', 'KeyS') + this.axis('ArrowUp', 'ArrowDown') + this.stick.ahead, -1, 1);
  }

  /** Right and left, from the keys and the thumb pad. */
  private get aside(): number {
    return THREE.MathUtils.clamp(this.axis('KeyD', 'KeyA') + this.stick.side, -1, 1);
  }

  private get hurried(): boolean { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }

  private onLook(event: PointerEvent): void {
    const { look } = this;
    if (!look || event.pointerId !== look.id || !this.isWalking) return;
    // The scene follows the finger, as if the viewer had hold of it.
    const perPixel = (1.3 * THREE.MathUtils.degToRad(this.engine.camera.fov)) / this.engine.renderer.domElement.clientHeight;
    if (this.perspective === 'overhead') {
      this.overheadYaw -= (event.clientX - look.x) * perPixel * 1.15;
      this.overheadPitch = THREE.MathUtils.clamp(this.overheadPitch + (event.clientY - look.y) * perPixel * 0.9, 0.22, 1.48);
    } else {
      this.yaw += (event.clientX - look.x) * perPixel;
      this.pitch = THREE.MathUtils.clamp(this.pitch + (event.clientY - look.y) * perPixel, -1.35, 1.35);
    }
    look.x = event.clientX;
    look.y = event.clientY;
  }

  private walk(dt: number): void {
    const { ahead: manualAhead, aside: manualSide } = this;
    const manualTurn = this.axis('ArrowLeft', 'ArrowRight');
    const manualEffort = Math.min(1, Math.hypot(manualAhead, manualSide));
    if (manualEffort > 0.05 || manualTurn !== 0) {
      this.autoWalk = null;
    }

    if (this.autoWalk || manualEffort > 0) this.feet = this.ground.besideStreetSolid(this.feet) ?? this.feet;
    let movedDist = 0;
    if (this.autoWalk) {
      const aw = this.autoWalk;
      const targetPt = aw.waypoints[aw.index]!;
      const isLast = aw.index === aw.waypoints.length - 1;
      const dxGoal = targetPt[0] - this.feet[0];
      const dzGoal = targetPt[1] - this.feet[2];
      const distGoal = Math.hypot(dxGoal, dzGoal);
      const arriveR = isLast ? aw.stopRadius : 3.2;
      if (distGoal <= arriveR) {
        if (isLast) {
          // Face the goal cleanly on arrival
          if (distGoal > 0.25) {
            this.yaw = Math.atan2(-dxGoal, -dzGoal);
          }
          const cb = aw.onArrive;
          this.autoWalk = null;
          this.walkSpeed = 0;
          cb?.();
        } else {
          aw.index++;
          aw.stuckTimer = 0;
          aw.bestDist = undefined;
          aw.avoidSign = undefined;
        }
      } else {
        const desiredYaw = Math.atan2(-dxGoal, -dzGoal);
        const diff = THREE.MathUtils.euclideanModulo(desiredYaw - this.yaw + Math.PI, Math.PI * 2) - Math.PI;
        this.yaw += diff * (1 - Math.exp(-6.5 * dt));
        // Slightly brisk stride during auto-walk so crossing the 500-amah Mount feels lively and smooth.
        const autoSpeed = distGoal > 35 ? 11.5 : 6.4;
        const way = Math.min(distGoal, (autoSpeed * dt) / this.ground.activeAmahMeters);
        const steps = Math.max(1, Math.ceil(way / 0.25));
        const ux = (dxGoal / distGoal) * (way / steps);
        const uz = (dzGoal / distGoal) * (way / steps);
        const beforeX = this.feet[0];
        const beforeZ = this.feet[2];
        for (let i = 0; i < steps; i++) this.feet = this.ground.step(this.feet, ux, uz);
        const directMove = Math.hypot(this.feet[0] - beforeX, this.feet[2] - beforeZ);
        if (directMove < way * 0.55) {
          // Collision-safe obstacle sidestep strictly via WalkGround.step() — never teleport through walls, Soreg, curtains, or props.
          const gx = dxGoal / distGoal;
          const gz = dzGoal / distGoal;
          if (!aw.avoidSign) {
            // L-shaped lookahead on both sides: sidestep around the obstacle, then test forward progress toward the goal.
            let bestScore = -Infinity;
            let bestSign: 1 | -1 = 1;
            for (const s of [1, -1] as const) {
              const px = -gz * s * 0.25;
              const pz = gx * s * 0.25;
              const fx = gx * 0.25;
              const fz = gz * 0.25;
              let probe: readonly [number, number, number] = [beforeX, this.feet[1], beforeZ];
              for (let k = 0; k < 10; k++) probe = this.ground.step(probe, px, pz);
              const sideClear = Math.hypot(probe[0] - beforeX, probe[2] - beforeZ);
              for (let k = 0; k < 10; k++) probe = this.ground.step(probe, fx, fz);
              const fwdGain = distGoal - Math.hypot(targetPt[0] - probe[0], targetPt[1] - probe[2]);
              const score = fwdGain * 2 + sideClear * 0.5;
              if (score > bestScore) { bestScore = score; bestSign = s; }
            }
            aw.avoidSign = bestSign;
          }
          const signs: readonly (1 | -1)[] = [aw.avoidSign, (aw.avoidSign === 1 ? -1 : 1)];
          let bestFeet = this.feet;
          let bestGain = directMove;
          let chosenSign: 1 | -1 = aw.avoidSign;
          for (const s of signs) {
            for (const [ca, sa] of [[0.707, 0.707], [0.259, 0.966], [0, 1], [-0.259, 0.966]] as const) {
              const sx = (gx * ca - gz * (s * sa)) * (way / steps);
              const sz = (gx * (s * sa) + gz * ca) * (way / steps);
              let probe: readonly [number, number, number] = [beforeX, this.feet[1], beforeZ];
              for (let i = 0; i < steps; i++) probe = this.ground.step(probe, sx, sz);
              const gain = Math.hypot(probe[0] - beforeX, probe[2] - beforeZ);
              if (gain > bestGain + 0.01) {
                bestGain = gain;
                bestFeet = probe;
                chosenSign = s;
              }
            }
            if (bestGain > way * 0.55) break;
          }
          this.feet = bestFeet;
          aw.avoidSign = chosenSign;
        } else if (directMove >= way * 0.85) {
          aw.avoidSign = undefined;
        }
        movedDist = Math.hypot(this.feet[0] - beforeX, this.feet[2] - beforeZ) * this.ground.activeAmahMeters;
        const newDistGoal = Math.hypot(targetPt[0] - this.feet[0], targetPt[1] - this.feet[2]);
        if (newDistGoal < (aw.bestDist ?? Infinity) - 0.05) {
          aw.bestDist = newDistGoal;
          aw.stuckTimer = 0;
          aw.lastX = this.feet[0];
          aw.lastZ = this.feet[2];
        } else {
          aw.stuckTimer += dt;
          if (aw.stuckTimer > 2.2) {
            // Stop cleanly at an impassable barrier instead of teleporting past it.
            this.autoWalk = null;
            this.walkSpeed = 0;
            aw.stuckTimer = 0;
          }
        }
        this.poiId = null;
        this.serial++;
      }
    } else {
      if (this.perspective === 'overhead') {
        this.overheadYaw += manualTurn * 1.65 * dt;
      } else {
        this.yaw += manualTurn * 1.5 * dt;
      }
      if (manualEffort > 0) {
        this.poiId = null;
        this.serial++;
        const turn = Math.atan2(manualSide, manualAhead);
        const moveBasisYaw = this.perspective === 'overhead' ? this.overheadYaw : this.yaw;
        const moveYaw = moveBasisYaw - turn;
        if (this.perspective === 'overhead') {
          const diff = THREE.MathUtils.euclideanModulo(moveYaw - this.yaw + Math.PI, Math.PI * 2) - Math.PI;
          this.yaw += diff * (1 - Math.exp(-10 * dt));
        }
        const way = ((this.hurried ? RUN_SPEED_METERS_PER_SEC : WALK_SPEED_METERS_PER_SEC) * manualEffort * dt) / this.ground.activeAmahMeters;
        // Small steps, so that a slow frame cannot carry him through a wall.
        const steps = Math.max(1, Math.ceil(way / 0.25));
        const dx = (-Math.sin(moveYaw) * way) / steps;
        const dz = (-Math.cos(moveYaw) * way) / steps;
        const beforeX = this.feet[0];
        const beforeZ = this.feet[2];
        for (let i = 0; i < steps; i++) this.feet = this.ground.step(this.feet, dx, dz);
        movedDist = Math.hypot(this.feet[0] - beforeX, this.feet[2] - beforeZ) * this.ground.activeAmahMeters;
      }
    }

    const instSpeed = dt > 1e-4 ? movedDist / dt : 0;
    this.walkSpeed = THREE.MathUtils.damp(this.walkSpeed, instSpeed, 10, dt);
    if (this.walkSpeed > 0.15) {
      const cadenceScale = this.walkSpeed > WALK_SPEED_METERS_PER_SEC
        ? Math.pow(WALK_SPEED_METERS_PER_SEC / this.walkSpeed, 0.38)
        : 1;
      this.stridePhase += this.walkSpeed * cadenceScale * dt * 1.85;
    }
    const desiredEye = this.feet[1] + this.ground.eyeHeightAmos;
    const rising = desiredEye > this.eyeHeight;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, desiredEye, rising ? 24 : 14, dt);
    // Never let upward stair climbs lag the camera below true eye height into stone steps.
    if (this.eyeHeight < desiredEye - 0.12) this.eyeHeight = desiredEye - 0.12;
    this.walkView(dt);
    this.place(this.position, this.target);
  }

  private clearExploreWallClamp(): void {
    this.exploreOrbitDist = null;
    this.exploreClampedDist = null;
  }

  private hasMoveInput(): boolean {
    return this.ahead !== 0 || this.aside !== 0 || this.axis('KeyE', 'KeyQ') !== 0;
  }

  private pullTargetInsideWalls(cam: THREE.Vector3, tgt: THREE.Vector3): void {
    const tgtFrac = this.ground.rayWallClearFraction(
      this.ground.amosX(cam.x), cam.y / this.amahMeters, cam.z / this.amahMeters,
      this.ground.amosX(tgt.x), tgt.y / this.amahMeters, tgt.z / this.amahMeters,
      0.45,
    );
    if (tgtFrac < 1) {
      const tDist = cam.distanceTo(tgt);
      const nextDist = Math.max(1.2, tDist * tgtFrac);
      if (nextDist < tDist && tDist > 1e-6) {
        this.exploreDir.subVectors(tgt, cam).multiplyScalar(nextDist / tDist);
        tgt.copy(cam).add(this.exploreDir);
      }
    }
  }

  private clampExploreWalls(prevCam: THREE.Vector3): void {
    if (this.cutawayOn || this.deterministic) {
      this.clearExploreWallClamp();
      return;
    }
    const cam = this.engine.camera.position;
    const tgt = this.controls.target;
    if (interiorAmount(this.modelMeters(tgt), this.era) > 0.5 && inSanctuaryOuter(this.modelMeters(cam), this.era)) {
      const clearFrac = this.ground.rayWallClearFraction(
        this.ground.amosX(tgt.x), tgt.y / this.amahMeters, tgt.z / this.amahMeters,
        this.ground.amosX(cam.x), cam.y / this.amahMeters, cam.z / this.amahMeters,
        0.75,
      );
      if (clearFrac < 1) {
        this.exploreDir.subVectors(cam, tgt);
        const unclampedDist = this.exploreDir.length();
        if (unclampedDist > 1e-6) {
          const clampedDist = Math.max(0.5, unclampedDist * clearFrac);
          this.exploreOrbitDist = unclampedDist;
          this.exploreClampedDist = clampedDist;
          cam.copy(tgt).addScaledVector(this.exploreDir, clampedDist / unclampedDist);
          this.engine.camera.lookAt(tgt);
          return;
        }
      }
    } else if (
      interiorAmount(this.modelMeters(prevCam), this.era) > 0.5
      && !this.ground.hitsTallWall(this.ground.amosX(prevCam.x), prevCam.y / this.amahMeters, prevCam.z / this.amahMeters, 0.75)
      && inSanctuaryOuter(this.modelMeters(cam), this.era)
    ) {
      const segFrac = this.ground.rayWallClearFraction(
        this.ground.amosX(prevCam.x), prevCam.y / this.amahMeters, prevCam.z / this.amahMeters,
        this.ground.amosX(cam.x), cam.y / this.amahMeters, cam.z / this.amahMeters,
        0.75,
      );
      if (segFrac < 1 || this.ground.hitsTallWall(this.ground.amosX(cam.x), cam.y / this.amahMeters, cam.z / this.amahMeters, 0.75)) {
        const unclampedDist = cam.distanceTo(tgt);
        cam.lerpVectors(prevCam, cam, segFrac < 1 ? segFrac : 0);
        this.pullTargetInsideWalls(cam, tgt);
        this.exploreOrbitDist = unclampedDist;
        this.exploreClampedDist = cam.distanceTo(tgt);
        this.engine.camera.lookAt(tgt);
        return;
      }
    }
    this.clearExploreWallClamp();
  }

  private moveByKeys(dt: number): void {
    const { ahead, aside: side } = this;
    const rise = this.axis('KeyE', 'KeyQ');
    if (!ahead && !side && !rise) return;
    this.clearExploreWallClamp();
    this.poiId = null;
    this.serial++;
    if (!this.inVault) this.fixedFov = null;
    const camera = this.engine.camera;
    const forward = camera.getWorldDirection(this.position).setY(0).normalize();
    const right = this.target.crossVectors(forward, UP);
    const move = forward.multiplyScalar(ahead).addScaledVector(right, side).addScaledVector(UP, rise).clampLength(0, 1);
    const distance = camera.position.distanceTo(this.controls.target);
    const inside = interiorAmount(this.modelMeters(camera.position), this.era) > 0.5;
    const base = inside || this.inVault ? 4 : THREE.MathUtils.clamp(distance * 0.9, 5, 60);
    move.multiplyScalar(base * (this.hurried ? 3 : 1) * dt);
    if (!this.cutawayOn) {
      const cx = this.ground.amosX(camera.position.x);
      const cy = camera.position.y / this.amahMeters;
      const cz = camera.position.z / this.amahMeters;
      const pad = inside ? 0.75 : 0.65;
      if (!this.ground.hitsTallWall(cx, cy, cz, pad)) {
        const dx = move.x / this.amahMeters;
        const dz = move.z / this.amahMeters;
        if (this.ground.hitsTallWall(cx + dx, cy, cz + dz, pad)) {
          if (!this.ground.hitsTallWall(cx + dx, cy, cz, pad)) move.z = 0;
          else if (!this.ground.hitsTallWall(cx, cy, cz + dz, pad)) move.x = 0;
          else { move.x = 0; move.z = 0; }
        }
      }
    }
    camera.position.add(move);
    this.controls.target.add(move);
    if (interiorAmount(this.modelMeters(camera.position), this.era) > 0.5 && !this.cutawayOn) {
      this.pullTargetInsideWalls(camera.position, this.controls.target);
    }
  }
}
