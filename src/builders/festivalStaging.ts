/**
 * Set pieces for the festivals and national gatherings in `data/events.ts`.
 *
 * Nothing is built at the start. When an event is shown in an era, its set pieces are built, and its stages
 * only switch them on and off. One event in one era is kept at a time: the next one, or leaving the event, frees
 * it. `FESTIVAL_SITES` gives every place, so the cameras of the stages always point at what stands here.
 *
 * Everything is modelled in amos, inside one group that has the scale of an amah. A man is 3.5 amos tall
 * and faces +Z, so his right hand is at -X.
 *
 * - The nearest figures share a small merged mesh. Crowds and repeated props use instances.
 * - One material paints cloth, skin, wood and metal. Each vertex says which of these it is.
 * - Every movement is a function of the absolute time, so a captured frame can be drawn again.
 * - What moves casts no shadow, because the engine draws the shadow map only when something changes.
 *   A soft patch on the floor takes its place.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH, INNER_GATES, KIYOR, MENORAH, ulamTopAt } from '../data/dimensions';
import type { Vec3 } from '../data/dimensions';
import { MOKED_BEDDING } from '../data/chamberCatalog';
import { ERA_LAYOUT, SECOND_TEMPLE_GALLERY, secondTempleUlamTopAt } from '../data/eras';
import type { TempleEraId } from '../data/eras';
import { COPING_INSIDE, COURT_SLABS, earlyBasinHeight, INLET_HALF, INLET_WALK, POOLSIDE, poolCourse, SHILOACH_FOOT, SHILOACH_INLET, SHILOACH_POOL, SHILOACH_STEPS, shiloachLanding } from '../data/chizkiyahuTunnel';
import { inspectionOnShabbos } from '../data/sequences';
import { isFestivalStagedInEra } from '../data/sequencesMeta';
import { SACRED_POINT_X } from '../data/units';
import { FESTIVAL_SITES, getEventForEra, SHENI_WATCH } from '../data/events';
import { givonGround } from '../data/givonGround';
import { kedushahZoneAt } from '../data/kedushahZones';
import { sheniWatchPost } from '../data/harHabayisLife';
import type { EventStagingKey, FestivalEventId, FestivalSite } from '../data/events';
import { WalkGround, setHakhelPlatformActive } from '../cinematic/flythrough';
import { EZRAS_NASHIM_THIRD, HAKHEL_PLATFORM, NASHIM_STEPS } from '../specs/shittos';
import { drawnTerrainHeightAt, isGroundCoarse, terrainHeightAt } from '../engine/scene';
import type { QualityPreset } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { PILGRIMAGE_PATH, pilgrimageFloor, pilgrimageTreads, ROAD_FOOT_Z } from '../engine/steppedRoad';
import { GLSL_BILLBOARD, GLSL_NOISE, createAltarFireSystem, createPropheticWaterMaterial } from '../materials/shaders';
import type { AnimatedEffect, AtmosphereState } from '../materials/shaders';
import { applyBoxUV } from '../materials/textures';
import type { MaterialLibrary, MaterialName } from '../materials/textures';
import type { ChoshenUrimModeOption } from './kohanim';
import { Sculpt, curve, randomFrom, setKohenGadolTefillinVisible, treadAt } from './kohanim';
import { PASS_SECONDS, buildFestivalActors } from './livingAvodah';
import type { LivingActorSpec, LivingCast } from './livingAvodah';
import type { ArbaMinimSculpt, FOUR_KINDS_HELD, HeroHumanAsset, HeroHumanManager, HeroHumanPose } from './sculptedHumanLoader';
import type { HillOfShiloh } from './templeEras';

export interface FestivalStagingController {
  readonly group: THREE.Group;
  /**
   * Show the set pieces of one stage. With no stage, or a name that the event does not have, the whole
   * event is shown. With no event, everything is hidden.
   */
  setStage(eventId: FestivalEventId | null, stageId: string | null, era: TempleEraId): void;
  /** Evaluate every movement at an absolute time in seconds. What happens once starts with the first frame of a stage. */
  update(elapsed: number): void;
  setUrimMode(mode: ChoshenUrimModeOption): void;
  setQuality(quality: QualityPreset): void;
  setAtmosphere(state: AtmosphereState): void;
  /** Align Bayis Shlishi's Parah Adumah bridgehead to either Herodian East Wall (269.6) or Square Terrace (278.5). */
  setExistingPlatform?(on: boolean): void;
  /**
   * Tell the crowds which Shittos stand in Bayis Shlishi: the Soreg and the twelve-step Chel, and the walled Ezras Nashim. They keep
   * clear of what stands there. Both are off until this is called. An open set is built again if it changes.
   */
  setShittah?: (shittos: {
    soregChel?: boolean;
    ezrasNashim?: boolean;
    mikdashShofar?: 'mishnah_ibex' | 'rambam_ram';
    sukkosAravahCircuit?: 'rambam_lulav' | 'rashi_aravah';
    hakhelBimahLocation?: 'ezras_nashim' | 'azarah_court' | 'har_habayis_plaza';
  }) => void;
  dispose(): void;
}

const FESTIVAL_LOD_SCALE: Record<QualityPreset, number> = {
  ultra_low: 0.55,
  low: 0.72,
  medium: 1.0,
  high: 1.85,
  ultra: 3.4,
};
const FESTIVAL_SKIP_SHADOW = /\b(contact|patch|flames?|glow|smoke|cloud|water|sound)\b/i;
/** A single prop whose world bounding radius is below this (small flasks, cups, cruses, ribbons) casts no shadow. */
const TINY_PROP_RADIUS = 0.35;
const tinyPropScale = new THREE.Vector3();
const isTinyProp = (mesh: THREE.Mesh): boolean => {
  if ((mesh as THREE.InstancedMesh).isInstancedMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return false;
  const geo = mesh.geometry;
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  const sphere = geo.boundingSphere;
  if (!sphere) return false;
  mesh.getWorldScale(tinyPropScale);
  return sphere.radius * Math.max(tinyPropScale.x, tinyPropScale.y, tinyPropScale.z) < TINY_PROP_RADIUS;
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

type V3 = THREE.Vector3;
type RGB = readonly [number, number, number];

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;
const WHITE: RGB = [1, 1, 1];
const UP = new THREE.Vector3(0, 1, 0);

const v3 = (x: number, y: number, z: number): V3 => new THREE.Vector3(x, y, z);
const linear = (hex: number): RGB => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
const blend = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const bell = (x: number, centre: number, width: number): number => Math.exp(-(((x - centre) / width) ** 2));
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
/** The angle about Y that turns a figure to face the direction (x, z). */
const heading = (x: number, z: number): number => Math.atan2(x, z);
const EAST = Math.PI / 2;
const WEST = -Math.PI / 2;
const SOUTH = 0;
const NORTH = Math.PI;

const _framePos = new THREE.Vector3();
const _frameScale = new THREE.Vector3();
const _frameEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _frameQuat = new THREE.Quaternion();
const _frameMatA = new THREE.Matrix4();
const _frameMatB = new THREE.Matrix4();
const _frameVecA = new THREE.Vector3();

/** A place, turned about Y, then X, then Z. */
const frame = (x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0, scale = 1): THREE.Matrix4 =>
  new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), v3(scale, scale, scale));

/** Fill `out` with a place turned about Y, then X, then Z — zero heap allocations for per-frame loops. */
const frameInto = (out: THREE.Matrix4, x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0, scale = 1): THREE.Matrix4 =>
  out.compose(_framePos.set(x, y, z), _frameQuat.setFromEuler(_frameEuler.set(pitch, yaw, roll, 'YXZ')), _frameScale.set(scale, scale, scale));

const WALK_FOOT_REACH_AMAH = 0.44;
const WALK_PAIR_AMAH = (2 * WALK_FOOT_REACH_AMAH) / 0.6;
const _walkFootMat = new THREE.Matrix4();

/** Shared bare-foot + lower-ankle mesh (amos, sole at y = 0, facing +Z) reused by marching festival processions. */
function walkingFootShape(kit: Kit): THREE.BufferGeometry {
  return kit.shape('walking-foot', () => model((m) => {
    m.alive = 0;
    m.take(SKIN);
    m.loft([
      { y: 0.0, z: 0.06, w: 0.088, d: 0.21, color: shade(SKIN, 0.90) },
      { y: 0.06, z: 0.04, w: 0.084, d: 0.19, color: SKIN },
      { y: 0.12, z: -0.02, w: 0.068, d: 0.11, color: SKIN },
      { y: 0.24, z: -0.03, w: 0.062, d: 0.072, color: shade(SKIN, 0.96) },
    ], 8);
  }));
}

/** Update left & right instanced feet (`idx * 2`, `idx * 2 + 1`) using `treadAt()` 60%-stance grounded stride. */
function writeWalkFeet(
  feet: THREE.InstancedMesh,
  idx: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  steps: number,
  gait: number,
  size = 1,
): void {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  for (let side = 0; side < 2; side++) {
    const tr = treadAt(steps + side * 0.5);
    const lx = (side === 0 ? 0.16 : -0.16) * size;
    const fwd = tr.forward * WALK_FOOT_REACH_AMAH * gait * size;
    const fy = y + (0.14 * tr.up + Math.max(0, 0.24 * Math.sin(tr.pitch))) * gait * size;
    const fx = x + c * lx + s * fwd;
    const fz = z - s * lx + c * fwd;
    feet.setMatrixAt(idx * 2 + side, frameInto(_walkFootMat, fx, fy, fz, yaw, tr.pitch * gait, 0, size));
  }
}

/** Shortest-angle interpolation between two yaws (radians). */
const lerpYaw = (a: number, b: number, k: number): number =>
  a + ((((b - a) + Math.PI) % TAU + TAU) % TAU - Math.PI) * k;

/** A frame whose Y axis points along `dir`. */
const along = (origin: V3, dir: V3): THREE.Matrix4 =>
  new THREE.Matrix4().compose(origin, new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()), v3(1, 1, 1));

const toV3 = (p: readonly number[]): V3 => v3(p[0]!, p[1]!, p[2]!);

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------

const LINEN = linear(0xeae4d6);
const WOOL = linear(0xd9cdb4);
const BLUE = linear(0x2f5fa6);
const PURPLE = linear(0x6b2b5c);
const CRIMSON = linear(0x9b2129);
/** The sash of a Kohen is woven from linen and three dyed wools. */
const AVNET: readonly RGB[] = [CRIMSON, linear(0x34508f), linear(0x7a3563), linear(0xcfc3ad)];
const SKIN = linear(0xcb9a76);
const DARK_HAIR = linear(0x4d3726);
const BROWN_HAIR = linear(0x6b4a30);
const GREY_HAIR = linear(0xa8a39b);
const WOOD = linear(0x7d5434);
const DARK_WOOD = linear(0x4c3220);
const LEATHER = linear(0x6a4329);
const LEAF = linear(0x5f7a36);
const GOLD: RGB = [0.94, 0.62, 0.2];
const SILVER: RGB = [0.82, 0.81, 0.78];
const BRONZE: RGB = [0.74, 0.43, 0.18];

const SHIRT_WHITE = linear(0xf3f1ea);
const SHIRT_SKY = linear(0xd6e5f4);
const HAT_DARK = linear(0x16171d);
const HAT_BAND = linear(0x0b0c10);
const SHTREIMEL_FUR = linear(0x3a2315);
const SHTREIMEL_TOP = linear(0x16161c);
const SPODIK_FUR = linear(0x231914);
const YERUSHALMI_GOLD = linear(0xc89a40);
const YERUSHALMI_CREAM = linear(0xe8d9b0);
const TIE_DARK = linear(0x151c30);
const KIPPAH_DARK = linear(0x181c26);
const SERUGAH_BLUE = linear(0x284e8a);
const SERUGAH_GOLD = linear(0xc7a24b);
const GARTEL = linear(0x101116);
const BELT_DARK = linear(0x271d16);
const TROUSER_NAVY = linear(0x1e283b);
const BERET_NAVY = linear(0x242e44);
const TICHEL_PLUM = linear(0x522a48);
const TICHEL_CREAM = linear(0xded2bc);
const SHEITEL_BROWN = linear(0x4a3121);

/** Modern Bayis Shlishi Yom Tov suit/trouser palette: lifted charcoal, midnight navy, slate blue, warm espresso, oxford grey, steel. */
const DYES_MODERN: readonly RGB[] = [
  0x2e323c, 0x263554, 0x3a4961, 0x43352f, 0x4c5360, 0x2c3447, 0x353944, 0x2f3e5c, 0x404d5c, 0x4a3f3a, 0x384152, 0x2b3a4f,
].map(linear);
/** Modern Bayis Shlishi modest Yom Tov dress palette for women: deep navy, burgundy, forest green, plum, warm cream, slate blue, olive. */
const DYES_WOMAN_MODERN: readonly RGB[] = [
  0x1e2c4a, 0x5e2234, 0x22463a, 0x4b2b54, 0xdfd3bc, 0x364c64, 0x515c3b, 0x6b3244, 0x254852, 0x533b5c, 0x3b4d3f, 0x29354d,
].map(linear);
/** Second Temple Judean palette: unbleached linen, warm ivory, muted indigo/slate blue, deep wine/argaman, olive, sandstone. */
const DYES_SHENI: readonly RGB[] = [
  0xe4dcc8, 0x4d627d, 0x6e3645, 0xd9ceb5, 0x6d7754, 0xc4a87e, 0x7a4854, 0x536e7a, 0xdfd2b4, 0x8a5b46, 0x5b7391, 0xb79658,
].map(linear);
/** Biblical wool/linen earth palette: natural fleece cream, ochre, terracotta, cedar brown, desert sage, techeiles trim. */
const DYES_BIBLICAL: readonly RGB[] = [
  0xa8553a, 0x3c5f8a, 0xc29346, 0x7b563c, 0xe2d5ba, 0x75825b, 0x945238, 0x664935, 0xd2be94, 0xb27e48, 0x4b6a88, 0xc4a367,
].map(linear);
let activeEra: TempleEraId = 'bayis_shlishi';
const dyesForEra = (era: TempleEraId): readonly RGB[] =>
  era === 'bayis_shlishi' ? DYES_MODERN : era === 'bayis_sheni' || era === 'bayis_sheni_ezra' ? DYES_SHENI : DYES_BIBLICAL;

// ---------------------------------------------------------------------------
// Models
// ---------------------------------------------------------------------------

/** What `Sculpt.grid` asks for at each vertex. */
type Corner = Parameters<Parameters<Sculpt['grid']>[2]>[2];
/** A fixed colour, or the colour of the instance. */
type Tint = RGB | 'dye';

/** One ring of a body: an ellipse round a centre on the plane x = 0. */
interface Ring {
  y: number;
  z?: number;
  /** Half width and half depth. */
  w: number;
  d?: number;
  /** Turn about X. The front of the ring rises by this angle. */
  pitch?: number;
  /** Depth of the folds, as a share of the radius. */
  fold?: number;
  color?: RGB;
}

interface TurnedOptions {
  color?: RGB | ((i: number, angle: number) => RGB);
  /** Changes the radius round the turn, for flutes and spouts. */
  ripple?: (i: number, angle: number) => number;
}

/**
 * One shape for one draw call. The `uv` of a vertex tells what it is made of: u = 1 takes the colour of
 * the instance, and v = 1 is polished metal. `aSway` lets living figures move a little.
 */
class Model {
  private readonly sculpt = new Sculpt();
  private readonly swayAt: number[] = [];
  private placing = new THREE.Matrix4();
  dye = 0;
  metal = 0;
  /** 1 while a living figure is drawn. */
  alive = 0;

  /** Draw inside a frame of its own. */
  within(matrix: THREE.Matrix4, draw: () => void): this {
    const outer = this.placing;
    this.placing = outer.clone().multiply(matrix);
    draw();
    this.placing = outer;
    return this;
  }

  /** Draw in polished metal. */
  inMetal(draw: () => void): this {
    const { dye, metal } = this;
    this.dye = 0;
    this.metal = 1;
    draw();
    this.dye = dye;
    this.metal = metal;
    return this;
  }

  /** Take this colour for the cloth that follows. */
  take(tint: Tint): RGB {
    this.metal = 0;
    this.dye = tint === 'dye' ? 1 : 0;
    return tint === 'dye' ? WHITE : tint;
  }

  grid(rows: number, cols: number, at: (i: number, j: number, out: Corner) => void, options: { closed?: boolean; outward?: V3 } = {}): this {
    const p = new THREE.Vector3();
    const outward = options.outward?.clone().transformDirection(this.placing);
    this.sculpt.grid(rows, cols, (i, j, o) => {
      o.u = this.dye;
      o.v = this.metal;
      at(i, j, o);
      p.set(o.x, o.y, o.z).applyMatrix4(this.placing);
      o.x = p.x;
      o.y = p.y;
      o.z = p.z;
      this.swayAt.push(0, p.y * this.alive);
    }, { closed: options.closed, outward });
    return this;
  }

  /** A body through rings. The angle runs round from the front, which is column 0. */
  loft(rings: readonly Ring[], cols: number, paint?: (i: number, angle: number, out: Corner) => void): this {
    return this.grid(rings.length - 1, cols, (i, j, o) => {
      const r = rings[i]!;
      const a = (j / cols) * TAU;
      const fold = r.fold ?? 0;
      const wave = j % 2 ? -1 : 0.55 + 0.45 * Math.sin((j % cols) * 2.4);
      const k = 1 + fold * wave;
      const depth = Math.cos(a) * (r.d ?? r.w) * k;
      const pitch = r.pitch ?? 0;
      o.x = Math.sin(a) * r.w * k;
      o.y = r.y + depth * Math.sin(pitch);
      o.z = (r.z ?? 0) + depth * Math.cos(pitch);
      const dark = 1 + fold * 1.9 * Math.min(0, wave);
      const c = r.color ?? WHITE;
      o.r = c[0] * dark;
      o.g = c[1] * dark;
      o.b = c[2] * dark;
      paint?.(i, a, o);
    }, { closed: true });
  }

  /** A round bar through some points. `cap` closes its far end. */
  limb(points: readonly V3[], radius: readonly number[], sides: number, color: RGB | ((i: number) => RGB), cap = false): this {
    const n = points.length;
    const axis = new THREE.Vector3();
    const t = new THREE.Vector3();
    for (let i = 1; i < n - 1 && axis.lengthSq() < 1e-5; i++) {
      axis.subVectors(points[i]!, points[0]!).cross(t.subVectors(points[n - 1]!, points[i]!));
    }
    if (axis.lengthSq() < 1e-5) {
      t.subVectors(points[n - 1]!, points[0]!).normalize();
      axis.set(Math.abs(t.x) < 0.8 ? 1 : 0, 0, Math.abs(t.x) < 0.8 ? 0 : 1);
    }
    const frames = points.map((_, i) => {
      const along = points[Math.min(n - 1, i + 1)]!.clone().sub(points[Math.max(0, i - 1)]!).normalize();
      const u = axis.clone().addScaledVector(along, -axis.dot(along)).normalize();
      return { u, v: along.cross(u) };
    });
    return this.grid(n - 1 + (cap ? 1 : 0), sides, (i, j, o) => {
      const k = Math.min(i, n - 1);
      const r = i > k ? 0 : radius[Math.min(k, radius.length - 1)]!;
      const a = (j / sides) * TAU;
      const { u, v } = frames[k]!;
      const p = points[k]!;
      const c = Math.cos(a) * r;
      const s = Math.sin(a) * r;
      o.x = p.x + u.x * c + v.x * s;
      o.y = p.y + u.y * c + v.y * s;
      o.z = p.z + u.z * c + v.z * s;
      const col = typeof color === 'function' ? color(k) : color;
      [o.r, o.g, o.b] = col;
    }, { closed: true });
  }

  /** A surface turned round Y. A point that comes twice in the profile makes a sharp edge. */
  turned(profile: readonly (readonly [radius: number, y: number])[], sides: number, { color = WHITE, ripple }: TurnedOptions = {}): this {
    return this.grid(profile.length - 1, sides, (i, j, o) => {
      const a = ((j % sides) / sides) * TAU;
      const r = profile[i]![0] * (ripple?.(i, a) ?? 1);
      o.x = Math.sin(a) * r;
      o.y = profile[i]![1];
      o.z = Math.cos(a) * r;
      [o.r, o.g, o.b] = typeof color === 'function' ? color(i, a) : color;
    }, { closed: true });
  }

  /** An ellipsoid. The smallest one, 4 by 2, has eight triangles. */
  ball(centre: V3, radius: V3 | number, color: RGB, cols = 4, rows = 2): this {
    const r = typeof radius === 'number' ? v3(radius, radius, radius) : radius;
    return this.grid(rows, cols, (i, j, o) => {
      const t = (i / rows) * Math.PI;
      const a = ((j % cols) / cols) * TAU;
      const s = i === 0 || i === rows ? 0 : Math.sin(t);
      o.x = centre.x + Math.sin(a) * s * r.x;
      o.y = centre.y + Math.cos(t) * r.y;
      o.z = centre.z + Math.cos(a) * s * r.z;
      [o.r, o.g, o.b] = color;
    }, { closed: true });
  }

  /** A flat sheet with four corners. It faces `outward`. */
  sheet(a: V3, b: V3, c: V3, d: V3, outward: V3, color: RGB): this {
    const corners = [a, b, d, c];
    return this.grid(1, 1, (i, j, o) => {
      const p = corners[i * 2 + j]!;
      o.x = p.x;
      o.y = p.y;
      o.z = p.z;
      [o.r, o.g, o.b] = color;
    }, { outward });
  }

  /** A box round a centre. `skip` names the faces that nobody sees: any of x X y Y z Z, a capital for the + side. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: RGB, skip = ''): this {
    const half = [w / 2, h / 2, d / 2];
    const centre = [x, y, z];
    'xXyYzZ'.split('').forEach((name, k) => {
      if (skip.includes(name)) return;
      const axis = k >> 1;
      const side = k % 2 ? 1 : -1;
      const [p, q] = [(axis + 1) % 3, (axis + 2) % 3];
      const corner = (s: number, t: number): V3 => {
        const at = [0, 0, 0];
        at[axis] = centre[axis]! + side * half[axis]!;
        at[p] = centre[p]! + s * half[p]!;
        at[q] = centre[q]! + t * half[q]!;
        return toV3(at);
      };
      const out = [0, 0, 0];
      out[axis] = side;
      // Light from above is baked in a little, so that a box reads as a solid in the shade too.
      const k2 = axis === 1 ? (side > 0 ? 1.06 : 0.62) : axis === 0 ? 0.9 : 0.97;
      this.sheet(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), toV3(out), shade(color, k2));
    });
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = this.sculpt.build();
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.swayAt, 2));
    return g;
  }
}

/** Draw a model and give its geometry. */
function model(draw: (m: Model) => void): THREE.BufferGeometry {
  const m = new Model();
  draw(m);
  return m.build();
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------

/** Values that several materials share, so that one write moves them all. */
interface Clock {
  readonly uTime: { value: number };
  /** Strength of the glow round a flame: small by day, full at night. */
  readonly uGlow: { value: number };
  /** Warm golden Simchas Beis HaShoevah fill (0 normally, >0 when sukkos_lampstands is active). */
  readonly uSimchah: { value: number };
}

/** A part of a three.js shader chunk is replaced. If a new version has changed it, say so at once. */
function swap(source: string, from: string, to: string): string {
  if (!source.includes(from)) throw new Error(`festivalStaging: shader text not found: ${from}`);
  return source.replace(from, to);
}

const SWAY_VERTEX = /* glsl */ `
  #include <begin_vertex>
  float tbPhase = aSway.x;
  #ifdef USE_INSTANCING
    tbPhase += dot(instanceMatrix[3].xyz, vec3(1.7, 0.9, 2.3));
  #endif
  transformed.x += sin(uTime * 0.83 + tbPhase) * 0.011 * aSway.y;
  transformed.z += sin(uTime * 0.67 + tbPhase * 1.31) * 0.009 * aSway.y;
`;

/** Cloth, skin, wood and metal in one material. See `Model`. */
function createPaint({ uTime, uSimchah }: Clock): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ name: 'festival-paint', vertexColors: true, roughness: 0.86, metalness: 0 });
  // No real light shines on the set (Constitution VI.2). Lamps glow with `LampGlow`, which is not a light.
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uSimchah = uSimchah;
    shader.vertexShader = swap(swap(swap(shader.vertexShader,
      '#include <common>', '#include <common>\nattribute vec2 aSway;\nuniform float uTime;\nvarying float vTbMetal;\nvarying vec3 vTbPlace;'),
      '#include <color_vertex>', swap(THREE.ShaderChunk.color_vertex, 'instanceColor.rgb', 'mix(vec3(1.0), instanceColor.rgb, uv.x)')),
      '#include <begin_vertex>', `${SWAY_VERTEX}\nvTbMetal = uv.y;\nvTbPlace = position;`);
    shader.fragmentShader = swap(swap(swap(swap(shader.fragmentShader,
      '#include <common>', `#include <common>\nuniform float uSimchah;\nvarying float vTbMetal;\nvarying vec3 vTbPlace;\n${GLSL_NOISE}`),
      '#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
        // Fine unevenness of thread, grain and hammer marks.
        float tbGrain = tbNoise3(vTbPlace * vec3(13.0, 9.0, 13.0)) - 0.5;
        diffuseColor.rgb *= 1.0 + tbGrain * mix(0.20, 0.10, vTbMetal);
        roughnessFactor = mix(roughnessFactor, 0.27 + tbGrain * 0.16, vTbMetal);`),
      '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = max(metalnessFactor, vTbMetal);'),
      '#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        if (uSimchah > 0.001) {
          vec3 tbN = normalize(vNormal);
          float tbRim = pow(1.0 - clamp(abs(dot(tbN, normalize(vViewPosition))), 0.0, 1.0), 1.8);
          float tbUp = clamp(tbN.y * 0.5 + 0.5, 0.0, 1.0);
          totalEmissiveRadiance += vec3(1.0, 0.62, 0.20) * uSimchah * (0.28 + 0.42 * tbUp + 0.55 * tbRim);
        }`);
  };
  material.customProgramCacheKey = () => 'festival-paint';
  material.userData.tsl = { uTime, uSimchah };
  return material;
}

/** Light and cover in one output, as the engine expects of flames. */
const PREMULTIPLIED: THREE.ShaderMaterialParameters = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};

const LIGHT_OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Half the width of a flame card, its foot and its top, in heights of the flame. The glow needs the room. */
const FLAME_CARD = { half: 2.1, foot: -1.6, top: 2.5 };

/**
 * Flames and rising embers on cards that turn to the eye. The place and height come from each instance.
 * `aFlame.z >= 0`: flame (`[seed, breadth, glow]`); `aFlame.z < 0`: rising spark (`[seed, radialAmos, -riseAmos]`).
 */
function createFlameMaterial({ uTime, uGlow }: Clock): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    name: 'festival-flame',
    side: THREE.DoubleSide,
    uniforms: { uTime, uGlow },
    vertexShader: /* glsl */ `
      attribute vec3 aFlame;
      uniform float uTime;
      varying vec2 vPlace;
      varying vec3 vFlame;
      ${GLSL_BILLBOARD}
      void main() {
        mat4 toWorld = modelMatrix * instanceMatrix;
        vec3 base = toWorld[3].xyz;
        float size = length(toWorld[1].xyz);
        if (aFlame.z < 0.0) {
          float speed = 0.13 + 0.11 * fract(aFlame.x * 7.31);
          float life = fract(uTime * speed + aFlame.x);
          float spin = aFlame.x * 6.2831853 + life * (3.2 + 4.4 * fract(aFlame.x * 13.7));
          float radial = aFlame.y * size * (0.28 + 1.18 * pow(life, 0.72));
          vec3 centre = base + vec3(cos(spin) * radial, life * (-aFlame.z) * size, sin(spin) * radial);
          vec3 toEye, right;
          tbBillboard(cameraPosition - centre, toEye, right);
          vec3 up = normalize(cross(toEye, right));
          float sz = (0.22 + 0.24 * fract(aFlame.x * 13.7)) * size * (1.0 - 0.52 * life);
          vec3 p = centre + (right * position.x + up * position.y) * sz;
          vPlace = position.xy;
          vFlame = vec3(life, fract(aFlame.x * 19.3), -1.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          return;
        }
        vec3 toEye, right;
        tbBillboard(cameraPosition - base, toEye, right);
        // Lean a little towards an eye that looks from above, so that the glow stays round.
        vec3 up = normalize(vec3(0.0, 1.0, 0.0) - toEye * toEye.y * 0.7);
        vPlace = position.xy;
        vFlame = aFlame;
        vec3 p = base + (right * position.x + up * position.y) * size;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uGlow;
      varying vec2 vPlace;
      varying vec3 vFlame;
      ${GLSL_NOISE}
      void main() {
        if (vFlame.z < -0.5) {
          float d = 1.0 - smoothstep(0.0, 0.5, length(vPlace));
          float core = d * d * d;
          float life = vFlame.x;
          float env = smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.42, 1.0, life));
          float twinkle = 0.58 + 0.42 * sin(uTime * (6.5 + vFlame.y * 11.5) + vFlame.y * 47.0);
          vec3 col = mix(vec3(1.0, 0.86, 0.42), vec3(1.0, 0.30, 0.04), smoothstep(0.08, 0.78, life));
          vec3 outCol = col * core * env * twinkle * uGlow * 2.35;
          gl_FragColor = vec4(outCol, 0.0);
          ${LIGHT_OUTPUT}
          return;
        }
        float seed = vFlame.x * 37.7;
        float t = uTime * 1.7 + seed;
        float y = max(vPlace.y, 0.0);
        float x = vPlace.x;
        // The draught bends the whole flame, and small eddies run up its edges.
        x += (tbNoise2(vec2(t * 0.6, seed)) - 0.5) * 0.5 * y * y;
        x += (tbNoise2(vec2(x * 2.1 + seed, y * 2.3 - t * 1.35)) - 0.5) * 0.46 * smoothstep(0.05, 0.85, y);
        x += (tbNoise2(vec2(x * 5.3 - seed, y * 5.1 - t * 2.6)) - 0.5) * 0.13 * smoothstep(0.15, 0.9, y);
        float tall = 0.78 + 0.34 * tbNoise2(vec2(seed + 9.0, t * 1.1));
        float v = y / tall;
        float wide = vFlame.y * 0.25 * sin(3.1416 * pow(clamp(v, 0.0, 1.0), 0.50)) * (1.0 - 0.35 * v) + 1e-4;
        float inside = 1.0 - abs(x) / wide;
        float body = smoothstep(0.0, 0.5, inside) * step(v, 1.0) * smoothstep(-0.01, 0.05, vPlace.y);
        float heat = clamp(inside * 1.15, 0.0, 1.0) * (1.0 - 0.6 * v);
        vec3 light = mix(vec3(1.0, 0.10, 0.005), vec3(1.0, 0.25, 0.02), smoothstep(0.02, 0.45, heat));
        light = mix(light, vec3(1.0, 0.50, 0.11), smoothstep(0.40, 0.95, heat));
        light *= body * mix(0.85, 1.9, heat);

        vec2 q = vec2(vPlace.x, vPlace.y - 0.45);
        float r = length(q);
        float beat = 0.88 + 0.24 * tbNoise2(vec2(t * 1.9, seed + 3.0));
        float halo = (exp(-3.1 * r * r) * 0.30 + exp(-2.6 * r) * 0.16) * (1.0 - smoothstep(1.1, 2.0, r));
        light += vec3(1.0, 0.50, 0.15) * halo * beat * uGlow * vFlame.z;
        gl_FragColor = vec4(light, body * 0.82);
        ${LIGHT_OUTPUT}
      }`,
  });
}

/** Additive warm golden floor-light pools beneath the 4 towering Simchas Beis HaShoevah lampstands. Zero dynamic PointLights. */
function createPoolMaterial({ uTime, uGlow }: Clock): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    name: 'festival-pool',
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: { uTime, uGlow },
    vertexShader: /* glsl */ `
      attribute vec3 aPool;
      varying vec2 vPlace;
      varying vec3 vPool;
      void main() {
        vPlace = uv * 2.0 - 1.0;
        vPool = aPool;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uGlow;
      varying vec2 vPlace;
      varying vec3 vPool;
      ${GLSL_NOISE}
      void main() {
        float fall = 1.0 - smoothstep(0.0, 1.0, length(vPlace));
        float core = pow(fall, 2.0);
        float inner = pow(fall, 3.0);
        float beat = 0.90 + 0.10 * tbNoise2(vec2(uTime * 1.45 + vPool.x * 11.7, vPool.y * 7.3 + 2.1));
        vec3 poolCol = mix(vec3(0.92, 0.36, 0.06), vec3(1.0, 0.62, 0.20), inner)
                       * core * beat * uGlow * vPool.z;
        // Soft-clamp peak below 0.42 so overlapping lampstand pools stay warm amber instead of clipping white.
        poolCol = min(poolCol / (1.0 + poolCol * 1.4), vec3(0.42, 0.26, 0.10));
        gl_FragColor = vec4(poolCol, 0.0);
        ${LIGHT_OUTPUT}
      }`,
  });
}

/** A soft dark patch under what moves. */
function createContactMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    name: 'festival-contact',
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    vertexShader: /* glsl */ `
      varying vec2 vPlace;
      void main() {
        vPlace = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vPlace;
      void main() {
        float r = length(vPlace);
        gl_FragColor = vec4(0.0, 0.0, 0.0, 0.46 * (1.0 - smoothstep(0.15, 1.0, r)));
      }`,
  });
}

/** Where each picture lies in the atlas of cards: u0, v0, u1, v1. */
const ATLAS = {
  willow: [0, 0, 0.25, 1],
  writing: [0.27, 0.5, 1, 1],
  barley: [0.27, 0, 1, 0.5],
} as const;

/**
 * Willow sprays, a clump of barley and three columns of a scroll, drawn on one canvas.
 * The writing is strokes without letters, because no one should tread on or wipe away a holy text.
 */
function paintAtlas(): THREE.CanvasTexture {
  const n = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const g = canvas.getContext('2d')!;
  const rand = randomFrom(4711);

  /** One narrow leaf with a pale rib. */
  const leaf = (x: number, y: number, angle: number, length: number, width: number, tone: number): void => {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    const fill = g.createLinearGradient(0, -width, 0, width);
    fill.addColorStop(0, `hsl(${tone}, 38%, 31%)`);
    fill.addColorStop(1, `hsl(${tone + 6}, 34%, 46%)`);
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(length * 0.35, -width, length, 0);
    g.quadraticCurveTo(length * 0.35, width, 0, 0);
    g.fill();
    g.strokeStyle = `hsla(${tone + 4}, 30%, 66%, 0.7)`;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(length * 0.92, 0);
    g.stroke();
    g.restore();
  };

  // Willow. The strip repeats along its length, so each leaf is drawn again one strip higher and lower.
  g.save();
  g.beginPath();
  g.rect(0, 0, 252, n);
  g.clip();
  const stem = (y: number): number => 126 + Math.sin((y / n) * TAU) * 13 + Math.sin((y / n) * TAU * 2) * 5;
  const leaves = range(74).map((i) => ({
    y: (i / 74) * n, side: i % 2 ? 1 : -1, length: 92 + rand() * 46, width: 9.5 + rand() * 5, spread: 0.36 + rand() * 0.5, tone: 78 + rand() * 18,
  }));
  g.strokeStyle = '#6f4a33';
  g.lineWidth = 11;
  g.beginPath();
  for (let y = 0; y <= n; y += 8) g.lineTo(stem(y), y);
  g.stroke();
  for (const { y, side, length, width, spread, tone } of leaves) {
    for (const shift of [-n, 0, n]) leaf(stem(y), y + shift, -Math.PI / 2 + side * spread, length, width, tone);
  }
  g.restore();

  // Barley. Each stalk bends under its ear, and long bristles stand out from the grains.
  for (const i of range(30)) {
    const x = 322 + (i * 0.618 % 1) * 650;
    const tall = 330 + rand() * 120;
    const bend = (rand() - 0.5) * 70;
    const [tone, light] = [43 + rand() * 12, 42 + rand() * 16];
    const tip = [x + bend, n - tall] as const;
    g.strokeStyle = `hsl(${tone}, 44%, ${light}%)`;
    g.lineCap = 'round';
    g.lineWidth = 5.5;
    g.beginPath();
    g.moveTo(x, n);
    g.quadraticCurveTo(x, n - tall * 0.6, ...tip);
    g.stroke();
    if (i % 2) leaf(x, n - 90 - rand() * 120, -Math.PI / 2 + (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.4), 150, 8, 56 + rand() * 14);
    g.save();
    g.translate(...tip);
    g.rotate(bend * 0.011 + (rand() - 0.5) * 0.3);
    for (const k of range(11)) {
      const y = -k * 8;
      for (const s of [-1, 1]) {
        g.strokeStyle = `hsla(${tone + 2}, 50%, ${light + 14}%, 0.9)`;
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(s * 4, y);
        g.lineTo(s * (14 + k * 0.7), y - 62);
        g.stroke();
        g.fillStyle = `hsl(${tone - 3}, 52%, ${light + (s < 0 ? 4 : 12)}%)`;
        g.beginPath();
        g.ellipse(s * 5.5, y - 3, 4.6, 8, s * 0.4, 0, TAU);
        g.fill();
      }
    }
    g.restore();
  }

  // Columns of writing.
  const [left, right, high] = [270, n, 512];
  g.fillStyle = '#e0cb9f';
  g.fillRect(left, 0, right - left, high);
  for (const _ of range(420)) {
    g.fillStyle = `hsla(${32 + rand() * 8}, 42%, ${55 + rand() * 25}%, 0.16)`;
    g.beginPath();
    g.arc(left + 30 + rand() * (right - left - 60), rand() * (high - 30), 6 + rand() * 24, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#2a2018';
  const column = (right - left) / 3;
  for (const c of range(3)) {
    for (const line of range(30)) {
      let x = left + 20 + c * column;
      const end = x + column - 40 - (rand() < 0.12 ? rand() * 90 : 0);
      const y = 34 + line * 14.8;
      while (x < end) {
        const word = Math.min(end - x, 14 + rand() * 30);
        for (let k = 0; k < word; k += 6.6) {
          g.fillRect(x + k, y, 5, 2.6);
          if (rand() < 0.72) g.fillRect(x + k + (rand() < 0.5 ? 0 : 3.2), y, 2, 6.5 + rand() * 2.5);
          if (rand() < 0.3) g.fillRect(x + k, y + 6.4, 5, 2);
        }
        x += word + 7;
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** Leaves and parchment, cut out of the atlas. The wind moves what has an `aSway`. */
function createCardMaterial({ uTime }: Clock): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    name: 'festival-card', map: paintAtlas(), vertexColors: true, alphaTest: 0.42, alphaToCoverage: true,
    side: THREE.DoubleSide, roughness: 0.82, metalness: 0,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = swap(swap(shader.vertexShader,
      '#include <common>', '#include <common>\nattribute vec2 aSway;\nuniform float uTime;'),
      '#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        float tbPhase = aSway.x;
        #ifdef USE_INSTANCING
          tbPhase += dot(instanceMatrix[3].xyz, vec3(0.37, 0.0, 0.53));
        #endif
        transformed.x += (sin(uTime * 1.1 + tbPhase) + 0.4 * sin(uTime * 2.7 + tbPhase * 2.1)) * aSway.y;
        transformed.z += sin(uTime * 0.9 + tbPhase * 1.7) * 0.7 * aSway.y;`);
  };
  material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
  material.customProgramCacheKey = () => 'festival-card';
  material.userData.tsl = { uTime };
  return material;
}

// ---------------------------------------------------------------------------
// Figures
// ---------------------------------------------------------------------------

/** `tiny` is only seen across a whole court, `far` stands in a crowd, `mid` is nearer, `close` a few steps away, and `near` fills the picture. */
type Tier = 'tiny' | 'far' | 'mid' | 'close' | 'near';
const isFar = (tier: Tier): boolean => tier === 'far' || tier === 'tiny';
type Hat = 'migbaas' | 'mitznefes' | 'turban' | 'scarf' | 'veil' | 'crown' | 'wreath' | 'bare' | 'fedora' | 'homburg' | 'uphat' | 'shtreimel' | 'spodik' | 'kippah' | 'serugah' | 'beret' | 'sheitel';
/**
 * Where a woman stands. It decides what she wears on her feet. In the Mikdash, on Har HaBayis and in the courts of the Mishkan she has opaque dark
 * stockings of cloth and no shoes (Berachos 9:5; Beis HaBechirah 7:2). In the streets, by the pools and in the fields she has closed shoes over them.
 */
type WomanPlace = 'holy' | 'street';
type ModernStyle = 'chassidish' | 'chabad' | 'brisk' | 'flat_hat' | 'chazon_ish' | 'yerushalmi' | 'sefardi' | 'modox' | 'dati_leumi' | 'woman' | 'child';

/** How finely a figure is cut: columns round the robe, the head and an arm, and the heights of the rows. */
const DETAIL: Record<Tier, { robe: number; rows: readonly number[]; head: number; skull: readonly number[]; arm: number }> = {
  tiny: { robe: 5, rows: [0, 1.98, 2.64, 2.87, 3], head: 4, skull: [-0.1, 0.12, 0.33], arm: 3 },
  far: { robe: 6, rows: [0, 0.95, 1.98, 2.64, 2.87, 3], head: 5, skull: [-0.1, 0.06, 0.18, 0.33], arm: 3 },
  mid: { robe: 8, rows: [0, 0.75, 1.98, 2.4, 2.68, 2.87, 3], head: 8, skull: [-0.14, -0.02, 0.08, 0.18, 0.33], arm: 5 },
  close: { robe: 12, rows: [0, 0.8, 1.5, 1.98, 2.36, 2.64, 2.8, 2.9, 3], head: 10, skull: [-0.14, -0.04, 0.04, 0.1, 0.165, 0.245, 0.34], arm: 6 },
  near: {
    robe: 16, rows: [0, 0.35, 0.8, 1.3, 1.75, 2.02, 2.36, 2.62, 2.78, 2.89, 2.96, 3.01],
    head: 14, skull: [-0.15, -0.05, 0.02, 0.07, 0.108, 0.135, 0.172, 0.21, 0.25, 0.29, 0.34], arm: 7,
  },
};

// The robe by height: half width, half depth and the depth of its folds.
const ROBE_W = curve([[0, 0.5], [0.95, 0.425], [1.6, 0.375], [1.98, 0.345], [2.36, 0.395], [2.64, 0.425], [2.8, 0.375], [2.87, 0.31], [2.94, 0.19], [3.01, 0.135]]);
const ROBE_D = curve([[0, 0.43], [0.95, 0.345], [1.6, 0.295], [1.98, 0.26], [2.36, 0.285], [2.64, 0.275], [2.8, 0.215], [2.87, 0.18], [2.94, 0.15], [3.01, 0.13]]);
// The gown of a woman hangs loose from the shoulders to the ground. It never draws in at the waist.
const GOWN_W = curve([[0, 0.5], [0.95, 0.47], [1.6, 0.45], [1.98, 0.44], [2.36, 0.43], [2.64, 0.425], [2.8, 0.375], [2.87, 0.31], [2.94, 0.19], [3.01, 0.135]]);
const GOWN_D = curve([[0, 0.43], [0.95, 0.395], [1.6, 0.372], [1.98, 0.355], [2.36, 0.325], [2.64, 0.285], [2.8, 0.22], [2.87, 0.18], [2.94, 0.15], [3.01, 0.13]]);
const ROBE_FOLD = curve([[0, 0.1], [1, 0.07], [1.9, 0.022], [2.4, 0.014], [2.8, 0], [3.1, 0]]);
// The skull by height above the joint of the neck: half width, half depth and the place of its centre.
const SKULL_W = curve([[-0.16, 0.12], [-0.06, 0.108], [0, 0.115], [0.06, 0.137], [0.14, 0.156], [0.25, 0.166], [0.34, 0.163], [0.43, 0.125], [0.5, 0]]);
const SKULL_D = curve([[-0.16, 0.12], [-0.06, 0.115], [0, 0.14], [0.06, 0.172], [0.14, 0.192], [0.25, 0.206], [0.34, 0.2], [0.43, 0.15], [0.5, 0]]);
const SKULL_Z = curve([[-0.16, -0.03], [-0.06, -0.005], [0, 0.028], [0.06, 0.034], [0.14, 0.022], [0.25, 0.004], [0.34, -0.004], [0.5, -0.01]]);

const HIP_Y = 1.72;
const NECK: Vec3 = [0, 2.98, 0.02];
const SHOULDER: Vec3 = [0.335, 2.7, 0];
const UPPER_ARM = 0.64;
const FOREARM = 0.6;

interface Look {
  skin?: RGB;
  hair?: RGB;
  /** Length of the beard in amos. 0 for none. */
  beard?: number;
  hat: Hat;
  hatTint?: Tint;
}

interface Garb extends Look {
  robe: Tint;
  /** A coloured band above the hem, and the same on the sleeves. */
  band?: RGB;
  sash?: RGB | readonly RGB[];
  /** A cloak that is open in front. */
  mantle?: Tint;
  /** For a figure in a crowd: the robe is a closed cloak, and this colour of the robe below shows in front. */
  open?: RGB;
  /** Half width of a sleeve at the wrist. */
  sleeve?: number;
  /** Kohanim and all visitors on Har HaBayis stand barefoot (Berachos 9:5, Beis HaBechirah 7:2). */
  feet?: boolean;
  /** Set for every woman, and only for women: where she stands. */
  woman?: WomanPlace;
  /** Modern Bayis Shlishi Klal Yisrael civilian dress style. */
  modern?: ModernStyle;
  /** Dress shirt colour for modern civilian attire. */
  shirt?: RGB;
  /** Trouser colour override for modern civilian attire. */
  trousers?: RGB;
}

/** The stockings of a woman, and what shows of her feet: her shoes in the street, and the same stockings on holy ground. */
const womanFeet = (place: WomanPlace, modern: boolean): readonly [stocking: RGB, foot: RGB] => {
  const stocking = linear(modern ? 0x231f20 : 0x3b3129);
  return [stocking, place === 'holy' ? stocking : linear(modern ? 0x1d1713 : 0x4a3525)];
};

interface Pose {
  /** Where the wrists are, in the space of the figure. Without them the arms stay under the cloak. */
  right?: Vec3;
  left?: Vec3;
  /** Which way the elbows point. */
  elbows?: { right?: Vec3; left?: Vec3 };
  /** Which way the palms face, and how far the fingers are closed (0..1). Only `near` hands show it. */
  palms?: { right?: Vec3; left?: Vec3 };
  curl?: number;
  /** The trunk leans forward by this angle. */
  lean?: number;
  /** The head turns towards the left hand, and nods. */
  turn?: number;
  nod?: number;
  /** Height of the seat. The figure sits. */
  seat?: number;
}

/** What a prop needs to know about the one who holds it. */
interface Grip {
  right: V3;
  left: V3;
  mouth: V3;
  head: THREE.Matrix4;
  trunk: THREE.Matrix4;
}

/** The elbow between a shoulder and a wrist. Brings the wrist into reach when it is too far. */
function bendArm(shoulder: V3, wrist: V3, hint: V3): V3 {
  const d = wrist.clone().sub(shoulder);
  const reach = (UPPER_ARM + FOREARM) * 0.992;
  if (d.length() > reach) wrist.copy(shoulder).add(d.setLength(reach));
  const length = d.length();
  const dir = d.normalize();
  const on = (UPPER_ARM ** 2 - FOREARM ** 2 + length ** 2) / (2 * length);
  const off = Math.sqrt(Math.max(0, UPPER_ARM ** 2 - on ** 2));
  const side = hint.clone().addScaledVector(dir, -hint.dot(dir)).normalize();
  return shoulder.clone().addScaledVector(dir, on).addScaledVector(side, off);
}

/** A hand with a thumb and four fingers. `palm` is the way the palm faces. */
function sculptHand(m: Model, wrist: V3, dir: V3, palm: V3, curl: number, thumbSide: number, skin: RGB): void {
  const n = palm.clone().addScaledVector(dir, -palm.dot(dir)).normalize();
  const s = new THREE.Vector3().crossVectors(dir, n).normalize();
  const at = (along: number, across: number, up: number): V3 =>
    wrist.clone().addScaledVector(dir, along).addScaledVector(s, across).addScaledVector(n, up);
  const rings: readonly (readonly [number, number, number])[] = [[-0.02, 0.048, 0.042], [0.06, 0.072, 0.04], [0.15, 0.08, 0.034], [0.19, 0.074, 0.026]];
  m.grid(rings.length - 1, 6, (i, j, o) => {
    const [x, w, h] = rings[i]!;
    const a = (j / 6) * TAU;
    const p = at(x, Math.cos(a) * w, Math.sin(a) * h);
    o.x = p.x; o.y = p.y; o.z = p.z;
    [o.r, o.g, o.b] = skin;
  }, { closed: true });
  for (const k of range(4)) {
    const across = -0.057 + k * 0.038;
    const length = [0.085, 0.1, 0.095, 0.075][k]!;
    const points = [at(0.17, across, 0)];
    for (const bend of [0.5, 1.5]) {
      const a = curl * bend;
      points.push(points.at(-1)!.clone().addScaledVector(dir, Math.cos(a) * length).addScaledVector(n, Math.sin(a) * length));
    }
    m.limb(points, [0.021, 0.02, 0.015], 4, (i) => shade(skin, 0.94 + i * 0.04), true);
  }
  const side = thumbSide;
  m.limb([at(0.02, side * 0.05, 0.01), at(0.09, side * 0.105, 0.035), at(0.165, side * 0.105 * (1 - curl * 0.5), 0.05 + curl * 0.04)], [0.027, 0.024, 0.015], 4, skin, true);
}

function sculptHead(m: Model, tier: Tier, look: Look, at: THREE.Matrix4): void {
  const { head: cols, skull } = DETAIL[tier];
  const { skin = SKIN, hair = DARK_HAIR, beard = 0.1, hat, hatTint = LINEN } = look;
  const near = tier === 'near' || tier === 'close';
  const bare = hat === 'bare' || hat === 'wreath' || hat === 'crown';
  const modernHat = hat === 'fedora' || hat === 'homburg' || hat === 'uphat' || hat === 'shtreimel' || hat === 'spodik' || hat === 'kippah' || hat === 'serugah' || hat === 'beret' || hat === 'sheitel';
  const cloth = hat === 'scarf' || hat === 'veil';
  const rows = bare || modernHat ? [...skull, 0.44, 0.5] : skull;
  const lips = linear(0x8c4a3c);
  m.within(at, () => {
    m.take(WHITE);
    const tint = m.take(hatTint);
    const clothDye = m.dye;
    m.dye = 0;
    m.grid(rows.length - 1, cols, (i, j, o) => {
      const y = rows[i]!;
      const part = j / cols;
      const turn = part <= 0.5 ? part * 2 : (part - 1) * 2;
      // The columns of a near head stand closer together round the nose.
      const a = near ? Math.sign(turn) * Math.PI * Math.abs(turn) ** 1.3 : turn * Math.PI;
      const f = Math.abs(a);
      let depth = Math.cos(a) * SKULL_D(y) + SKULL_Z(y);
      let height = y;
      if (!isFar(tier)) depth += (near ? 0.055 : 0.04) * bell(f, 0, near ? 0.2 : 0.4) * bell(y, near ? 0.172 : 0.18, 0.05);
      if (near) {
        depth -= 0.02 * bell(f, 0.5, 0.2) * bell(y, 0.245, 0.03);
        depth += 0.01 * bell(f, 0.35, 0.3) * bell(y, 0.29, 0.022);
        depth += 0.008 * bell(f, 0, 0.3) * bell(y, 0.105, 0.016);
        depth += 0.006 * bell(f, 0.75, 0.25) * bell(y, 0.17, 0.04);
      }
      const jaw = beard > 0 && y < 0.115 && f < 1.75;
      if (jaw && !near) {
        // The front of the two lowest rows is the beard itself.
        depth += 0.045 * Math.max(0, Math.cos(a));
        height -= beard * Math.max(0, Math.cos(a)) * smoothstep(0.1 - y, 0, 0.12);
      }
      o.x = Math.sin(a) * SKULL_W(y);
      o.y = height;
      o.z = depth;
      const side = f > 1.3;
      let c: RGB = skin;
      // A moustache leaves the cheeks and the lips free.
      if (modernHat && y > 0.31) c = hair;
      else if (jaw) c = near ? blend(skin, hair, 0.8) : y > 0.07 && f < 0.6 ? blend(skin, hair, 0.35) : hair;
      else if (side && y > 0.03) {
        c = cloth && isFar(tier) ? tint : hair;
        if (cloth && isFar(tier)) o.u = clothDye;
      } else if (near) {
        c = blend(c, [0.62, 0.27, 0.18], 0.3 * bell(f, 0.75, 0.3) * bell(y, 0.16, 0.05));
        c = blend(c, lips, 0.8 * bell(f, 0, 0.3) * bell(y, 0.105, 0.017));
        c = shade(c, 1 - 0.32 * bell(f, 0.5, 0.2) * bell(y, 0.245, 0.022));
        c = blend(c, hair, 0.85 * bell(f, 0.45, 0.26) * bell(y, 0.292, 0.012));
        if (beard > 0) c = blend(c, hair, 0.85 * bell(f, 0.2, 0.32) * bell(y, 0.128, 0.012));
      }
      [o.r, o.g, o.b] = c;
    }, { closed: true });

    if (near) {
      for (const side of [-1, 1]) {
        m.ball(v3(side * 0.077, 0.247, 0.163), v3(0.024, 0.014, 0.014), linear(0xd9d0c4), 6, tier === 'near' ? 3 : 2);
        m.ball(v3(side * 0.077, 0.247, 0.173), v3(0.011, 0.012, 0.007), linear(0x1c120c), 5, 2);
      }
      if (beard > 0) {
        // A shell round the jaw, which rises to the temples at the sides.
        const steps = tier === 'near' ? [1, 0.7, 0.36, 0] : [1, 0.5, 0];
        const strands = tier === 'near' ? 12 : 8;
        m.grid(steps.length, strands, (i, j, o) => {
          const a = (j / strands) * TAU;
          const f = Math.min(a, TAU - a);
          const k = i < steps.length ? steps[i]! : 0;
          const top = lerp(0.088, 0.25, smoothstep(f, 0.5, 1.35));
          const tip = -0.03 - beard * Math.max(0.15, Math.cos(f * 0.8));
          const y = lerp(tip, top, k);
          const wide = i === steps.length ? 0 : lerp(0.35, 1, smoothstep(k, -0.12, 0.6));
          const lock = 1 + 0.06 * Math.sin(j * 2.6 + i * 1.7) * (1 - k);
          o.x = Math.sin(a) * (SKULL_W(Math.max(0.03, y)) + 0.016) * wide * lock;
          o.y = y;
          o.z = (f > 1.9 ? -0.4 : Math.cos(a)) * (SKULL_D(Math.max(0.05, y)) + 0.012) * wide * lock + lerp(0.075, 0.024, k);
          [o.r, o.g, o.b] = shade(hair, (j % 2 ? 1.16 : 0.86) * lerp(1.12, 0.9, k));
        }, { closed: true });
      }
    }

    m.dye = clothDye;
    const n = tier === 'near' ? 12 : cols;
    const wrap = (rings: readonly Ring[], twist = 0): void => {
      m.loft(rings, n, (i, a, o) => {
        const c = twist && !bare ? shade(tint, 1 - twist * (0.5 + 0.5 * Math.sin(a * 2 + i * 2.1))) : tint;
        [o.r, o.g, o.b] = c;
      });
    };
    if (cloth) {
      const long = hat === 'veil';
      if (!isFar(tier)) {
        const drop: readonly (readonly [number, number, number, number])[] = [
          [long ? -0.42 : -0.3, long ? 0.36 : 0.27, long ? 0.3 : 0.23, -0.07], [-0.08, 0.2, 0.215, -0.045], [0.14, 0.2, 0.24, -0.02],
          [0.315, 0.19, 0.228, 0], [0.43, 0.15, 0.18, -0.005], [0.512, 0, 0, -0.01],
        ].filter((_, i) => near || i !== 2) as [number, number, number, number][];
        m.grid(drop.length - 1, n, (i, j, o) => {
          const [y, w, d, z] = drop[i]!;
          const a = (j / n) * TAU;
          const f = Math.min(a, TAU - a);
          // In front the cloth goes behind the face.
          const open = y < 0.3 ? smoothstep(f, 0.8, 1.35) : 1;
          const fold = y < 0 ? 1 + 0.05 * Math.sin(j * 2.3) : 1;
          o.x = Math.sin(a) * lerp(0.1, w, open) * fold;
          o.y = y;
          o.z = Math.cos(a) * lerp(0.08, d, open) * fold + z;
          [o.r, o.g, o.b] = shade(tint, y > 0.3 && y < 0.4 ? 0.82 : j % 2 && y < 0 ? 0.86 : 1);
        }, { closed: true });
      } else {
        wrap([{ y: 0.25, w: 0.195, d: 0.232, z: -0.015 }, { y: 0.43, w: 0.155, d: 0.195, z: -0.035 }, { y: 0.51, w: 0, z: -0.025 }], 0.12);
        if (long) m.ball(v3(0, 0.28, -0.18), v3(0.115, 0.11, 0.10), shade(tint, 0.9), 5, 3);
      }
    } else if (hat === 'migbaas') {
      // Wound linen that rises to a blunt point. Rambam, Klei HaMikdash 8:2.
      const full: Ring[] = [
        { y: 0.285, w: 0.19, d: 0.225 }, { y: 0.35, w: 0.212, d: 0.246 }, { y: 0.47, w: 0.196, d: 0.224 }, { y: 0.6, w: 0.14, d: 0.16 },
        { y: 0.7, w: 0.07, d: 0.08 }, { y: 0.735, w: 0 },
      ];
      wrap(isFar(tier) ? [full[0]!, { ...full[2]!, y: 0.44, w: 0.205, d: 0.235 }, full[4]!, full[5]!] : near ? full : full.filter((_, i) => i !== 1 && i !== 3), 0.16);
    } else if (hat === 'mitznefes') {
      const full: Ring[] = [{ y: 0.275, w: 0.19, d: 0.23 }, { y: 0.33, w: 0.265, d: 0.3 }, { y: 0.45, w: 0.29, d: 0.315 }, { y: 0.565, w: 0.22, d: 0.24 }, { y: 0.62, w: 0 }];
      wrap(full, 0.2);
    } else if (hat === 'turban') {
      const full: Ring[] = [{ y: 0.28, w: 0.185, d: 0.22 }, { y: 0.335, w: 0.235, d: 0.265 }, { y: 0.43, w: 0.225, d: 0.25 }, { y: 0.51, w: 0.13, d: 0.15 }, { y: 0.535, w: 0 }];
      wrap(isFar(tier) ? [full[0]!, { ...full[2]!, y: 0.4, w: 0.235, d: 0.262 }, full[4]!] : full, 0.18);
    } else if (hat === 'wreath') {
      m.dye = 0;
      const leaves = isFar(tier) ? 7 : near ? 14 : 10;
      for (const k of range(leaves)) {
        const a = (k / leaves) * TAU;
        m.ball(v3(Math.sin(a) * 0.18, 0.33 + 0.02 * Math.sin(k * 2.7), Math.cos(a) * 0.215), v3(0.05, 0.035, 0.05), shade(LEAF, 0.8 + 0.5 * ((k * 0.37) % 1)));
      }
    } else if (hat === 'fedora') {
      // Pinched black Borsalino fedora: curved brim, grosgrain band & pinched crown.
      m.dye = 0;
      const col = hatTint === LINEN ? HAT_DARK : tint;
      const brim: Ring[] = isFar(tier)
        ? [{ y: 0.31, w: 0.275, d: 0.315, z: 0.01 }, { y: 0.335, w: 0.195, d: 0.228 }, { y: 0.515, w: 0.162, d: 0.195 }, { y: 0.545, w: 0 }]
        : [
          { y: 0.305, w: 0.185, d: 0.215 }, { y: 0.312, w: 0.282, d: 0.326, z: 0.012 }, { y: 0.328, w: 0.28, d: 0.322, z: 0.012 },
          { y: 0.334, w: 0.192, d: 0.226 }, { y: 0.38, w: 0.188, d: 0.222 }, { y: 0.51, w: 0.162, d: 0.198 }, { y: 0.55, w: 0.118, d: 0.155 }, { y: 0.54, w: 0 },
        ];
      m.loft(brim, n, (i, a, o) => {
        const isBrim = !isFar(tier) && (i === 1 || i === 2);
        if (isBrim) o.y -= 0.02 * Math.cos(a);
        const isBand = !isFar(tier) && (i === 3 || i === 4);
        [o.r, o.g, o.b] = isBand ? HAT_BAND : shade(col, isBrim ? 0.92 : 1);
      });
    } else if (hat === 'homburg') {
      // Yeshivish / Litvish Flat Hat (Homburg): stiff flat curled-edge brim, ribbon band & flatter cylindrical crown (no front pinch).
      m.dye = 0;
      const col = hatTint === LINEN ? HAT_DARK : tint;
      const rings: Ring[] = isFar(tier)
        ? [{ y: 0.326, w: 0.285, d: 0.315 }, { y: 0.334, w: 0.198, d: 0.226 }, { y: 0.514, w: 0.192, d: 0.218 }, { y: 0.526, w: 0 }]
        : [
          { y: 0.308, w: 0.184, d: 0.214 }, { y: 0.320, w: 0.278, d: 0.312 }, { y: 0.342, w: 0.292, d: 0.326 },
          { y: 0.332, w: 0.195, d: 0.224 }, { y: 0.382, w: 0.193, d: 0.222 }, { y: 0.514, w: 0.188, d: 0.216 },
          { y: 0.528, w: 0.160, d: 0.184 }, { y: 0.524, w: 0 },
        ];
      m.loft(rings, n, (i, _, o) => {
        const isBand = !isFar(tier) && (i === 2 || i === 3 || i === 4);
        [o.r, o.g, o.b] = isBand ? HAT_BAND : shade(col, i === 1 ? 0.92 : 1);
      });
    } else if (hat === 'uphat') {
      // Classic Brisker / Litvish upturned wide-brim black scholarly hat (full rounded crown, wide upward-curving brim).
      m.dye = 0;
      const col = hatTint === LINEN ? HAT_DARK : tint;
      const rings: Ring[] = isFar(tier)
        ? [{ y: 0.358, w: 0.305, d: 0.338 }, { y: 0.332, w: 0.196, d: 0.226 }, { y: 0.530, w: 0.182, d: 0.212 }, { y: 0.558, w: 0 }]
        : [
          { y: 0.306, w: 0.184, d: 0.215 }, { y: 0.324, w: 0.268, d: 0.305 }, { y: 0.366, w: 0.316, d: 0.350 },
          { y: 0.334, w: 0.196, d: 0.226 }, { y: 0.386, w: 0.193, d: 0.224 }, { y: 0.525, w: 0.182, d: 0.214 },
          { y: 0.562, w: 0.134, d: 0.164 }, { y: 0.556, w: 0 },
        ];
      m.loft(rings, n, (i, _, o) => {
        const isBand = !isFar(tier) && (i === 3 || i === 4);
        [o.r, o.g, o.b] = isBand ? HAT_BAND : shade(col, i === 1 ? 0.9 : 1);
      });
    } else if (hat === 'spodik') {
      // Tall cylindrical Polish/Gerer Chassidish dark fur spodik: taller & narrower than a wide shtreimel.
      m.dye = 0;
      const fur: Ring[] = isFar(tier)
        ? [{ y: 0.30, w: 0.232, d: 0.244 }, { y: 0.48, w: 0.246, d: 0.258 }, { y: 0.635, w: 0.230, d: 0.242 }, { y: 0.655, w: 0 }]
        : [
          { y: 0.295, w: 0.185, d: 0.20 }, { y: 0.312, w: 0.234, d: 0.246 }, { y: 0.43, w: 0.248, d: 0.260 },
          { y: 0.55, w: 0.246, d: 0.258 }, { y: 0.635, w: 0.230, d: 0.242 }, { y: 0.650, w: 0.162, d: 0.172 }, { y: 0.660, w: 0 },
        ];
      m.loft(fur, n, (i, a, o) => {
        const cap = i >= fur.length - 2;
        [o.r, o.g, o.b] = cap ? SHTREIMEL_TOP : shade(SPODIK_FUR, 0.85 + 0.24 * Math.abs(Math.sin(a * 7 + i)));
      });
    } else if (hat === 'shtreimel') {
      // Plush Chassidish sable-brown fur shtreimel around dark velvet inner crown.
      m.dye = 0;
      const fur: Ring[] = isFar(tier)
        ? [{ y: 0.30, w: 0.285, d: 0.298 }, { y: 0.43, w: 0.305, d: 0.315 }, { y: 0.535, w: 0.265, d: 0.275 }, { y: 0.555, w: 0 }]
        : [
          { y: 0.295, w: 0.19, d: 0.21 }, { y: 0.31, w: 0.288, d: 0.3 }, { y: 0.385, w: 0.312, d: 0.322 },
          { y: 0.475, w: 0.306, d: 0.316 }, { y: 0.535, w: 0.27, d: 0.28 }, { y: 0.548, w: 0.18, d: 0.19 }, { y: 0.558, w: 0 },
        ];
      m.loft(fur, n, (i, a, o) => {
        const cap = i >= fur.length - 2;
        [o.r, o.g, o.b] = cap ? SHTREIMEL_TOP : shade(SHTREIMEL_FUR, 0.85 + 0.22 * Math.abs(Math.sin(a * 7 + i)));
      });
    } else if (hat === 'kippah' || hat === 'serugah') {
      // Velvet/suede kippah (Sefardi / ModOx) or blue/white/gold knitted kippah serugah (Dati Leumi).
      m.dye = 0;
      const knitted = hat === 'serugah';
      const col = knitted ? SERUGAH_BLUE : (hatTint === LINEN ? KIPPAH_DARK : tint);
      const dome: Ring[] = knitted
        ? [{ y: 0.385, w: 0.168, d: 0.184, z: -0.022 }, { y: 0.44, w: 0.16, d: 0.174, z: -0.024 }, { y: 0.50, w: 0.118, d: 0.132, z: -0.024 }, { y: 0.542, w: 0, z: -0.022 }]
        : [{ y: 0.415, w: 0.146, d: 0.158, z: -0.026 }, { y: 0.48, w: 0.12, d: 0.132, z: -0.028 }, { y: 0.535, w: 0, z: -0.025 }];
      m.loft(dome, n, (i, a, o) => {
        [o.r, o.g, o.b] = knitted && i === 0 ? (Math.sin(a * 6) >= 0 ? SHIRT_WHITE : SERUGAH_GOLD) : shade(col, 0.94 + 0.1 * (i / dome.length));
      });
    } else if (hat === 'beret') {
      // Modest contemporary woman's pillbox/beret hat over sculpted hair.
      m.dye = 0;
      const col = hatTint === LINEN ? BERET_NAVY : tint;
      m.grid(2, n, (i, j, o) => {
        const a = (j / n) * TAU;
        const f = Math.min(a, TAU - a);
        const open = smoothstep(f, 0.85, 1.35);
        const y = [-0.14, 0.08, 0.28][i]!;
        const w = [0.21, 0.195, 0.182][i]!;
        const d = [0.21, 0.215, 0.205][i]!;
        o.x = Math.sin(a) * lerp(0.08, w, open);
        o.y = y;
        o.z = Math.cos(a) * lerp(0.06, d, open) - 0.035;
        [o.r, o.g, o.b] = shade(hair, 0.84 + 0.14 * (i / 2));
      }, { closed: true });
      m.loft([
        { y: 0.28, w: 0.192, d: 0.222, z: -0.025 }, { y: 0.37, w: 0.222, d: 0.248, z: -0.025 },
        { y: 0.48, w: 0.188, d: 0.212, z: -0.02 }, { y: 0.545, w: 0, z: -0.015 },
      ], n, (i, _, o) => { [o.r, o.g, o.b] = shade(col, 0.86 + i * 0.055); });
    } else if (hat === 'sheitel') {
      // Sculpted modest shoulder-length hair / sheitel framing cheeks & shoulders.
      m.dye = 0;
      const col = hatTint === LINEN ? SHEITEL_BROWN : tint;
      const drop: readonly (readonly [number, number, number, number])[] = [
        [-0.24, 0.255, 0.225, -0.045], [-0.04, 0.215, 0.22, -0.03], [0.18, 0.195, 0.22, -0.015],
        [0.34, 0.185, 0.215, -0.008], [0.46, 0.14, 0.165, -0.008], [0.515, 0, 0, -0.01],
      ];
      m.grid(drop.length - 1, n, (i, j, o) => {
        const [y, w, d, z] = drop[i]!;
        const a = (j / n) * TAU;
        const f = Math.min(a, TAU - a);
        const open = y < 0.34 ? smoothstep(f, 0.78, 1.32) : 1;
        const wave = y < 0.05 ? 1 + 0.045 * Math.sin(j * 2.5) : 1;
        o.x = Math.sin(a) * lerp(0.09, w, open) * wave;
        o.y = y;
        o.z = Math.cos(a) * lerp(0.07, d, open) * wave + z;
        [o.r, o.g, o.b] = shade(col, 0.82 + 0.18 * (i / (drop.length - 1)) * (j % 2 ? 0.92 : 1.04));
      }, { closed: true });
    } else if (hat === 'crown') {
      m.inMetal(() => {
        m.grid(2, 20, (i, j, o) => {
          const a = (j / 20) * TAU;
          const point = i === 2 ? (j % 2 ? 0.075 : 0) : 0;
          o.x = Math.sin(a) * (0.185 + i * 0.008);
          o.y = 0.31 + [0, 0.06, 0.085][i]! + point;
          o.z = Math.cos(a) * (0.222 + i * 0.008);
          [o.r, o.g, o.b] = GOLD;
        }, { closed: true });
        for (const k of range(10)) {
          const a = ((k * 2 + 1) / 20) * TAU;
          m.ball(v3(Math.sin(a) * 0.203, 0.47, Math.cos(a) * 0.24), 0.017, GOLD);
        }
      });
      m.take(CRIMSON);
      m.loft([{ y: 0.33, w: 0.176, d: 0.212 }, { y: 0.43, w: 0.15, d: 0.18 }, { y: 0.49, w: 0 }], 12, (_, __, o) => { [o.r, o.g, o.b] = CRIMSON; });
    }
  });
  m.take(WHITE);
}

/**
 * A man or a woman in a robe. `hold` draws what the hands carry, and is told where they are.
 * Feet stand at y = 0 and the figure faces +Z.
 */
function sculptFigure(m: Model, tier: Tier, garb: Garb, pose: Pose = {}, hold?: (grip: Grip) => void): void {
  const detail = DETAIL[tier];
  const { robe, band, sash, mantle, open, sleeve = 0.1, feet = false, skin = SKIN, woman } = garb;
  const [bodyW, bodyD] = woman ? [GOWN_W, GOWN_D] : [ROBE_W, ROBE_D];
  // The hem of a gown clears the ground by a finger, so that the feet carry her. From afar no feet are drawn, and the hem lies on the ground.
  const hem = woman && !isFar(tier) ? 0.05 : 0;
  const { lean = 0, seat } = pose;
  const near = tier === 'near' || tier === 'close';
  const alive = m.alive;
  m.alive = 1;

  // The trunk turns about the hips. A seated trunk stands lower and further back.
  const sit = seat !== undefined;
  const hip = v3(0, sit ? seat + 0.2 : HIP_Y, sit ? -0.1 : 0);
  const trunkAt = (k: number): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(hip.x, hip.y, hip.z)
    .multiply(new THREE.Matrix4().makeRotationX(lean * k)).multiply(new THREE.Matrix4().makeTranslation(0, -HIP_Y, 0));
  const trunk = trunkAt(1);

  const base = m.take(robe);
  const modern = garb.modern;
  const place = new THREE.Vector3();
  if (modern) {
    const shirtColor = garb.shirt ?? SHIRT_WHITE;
    const isYerushalmi = modern === 'yerushalmi';
    const isKapote = modern === 'chassidish' || isYerushalmi;
    const isFrock = modern === 'brisk' || modern === 'chazon_ish';
    const isLongCoat = isKapote || isFrock;
    const isNoTie = modern === 'brisk' || modern === 'chazon_ish';
    const hasTie = modern === 'flat_hat' || modern === 'sefardi' || modern === 'modox';
    const isShirtOnly = modern === 'dati_leumi' || modern === 'child';
    const trouserTint: Tint = isYerushalmi ? linear(0x15161c) : isShirtOnly ? (garb.trousers ?? robe) : robe;
    const trouserColor = m.take(trouserTint);
    const trouserDye = m.dye;
    if (sit) {
      // Seated modern trousers / modest skirt over knees & shins + jacket, kaftan or Shabbat shirt torso
      const knee = seat + 0.2;
      const rings: Ring[] = [
        { y: woman ? 0.02 : 0.05, z: 0.78, w: woman ? 0.46 : 0.42, d: woman ? 0.27 : 0.24, fold: 0.04 },
        { y: knee * 0.62, z: 0.82, w: woman ? 0.45 : 0.41, d: woman ? 0.25 : 0.23, fold: 0.03 },
        { y: knee - 0.02, z: 0.75, w: 0.41, d: 0.22, pitch: Math.PI / 4, fold: 0.02 },
        { y: seat + 0.17, z: 0.3, w: 0.42, d: 0.2, pitch: Math.PI / 2 },
        { y: seat + 0.22, z: -0.06, w: 0.44, d: 0.29, pitch: Math.PI / 4 },
      ];
      for (const y of detail.rows) {
        if (y < 1.9) continue;
        place.set(0, y, 0).applyMatrix4(trunk);
        rings.push({ y: place.y, z: place.z, w: bodyW(y), d: bodyD(y), pitch: -lean, fold: ROBE_FOLD(y) * 0.5 });
      }
      const totalRows = rings.length;
      m.loft(rings, detail.robe, (i, a, o) => {
        const front = Math.min(a, TAU - a);
        const upper = i >= 5;
        if (isShirtOnly && upper) {
          o.u = 0;
          [o.r, o.g, o.b] = shade(shirtColor, 0.96);
          return;
        }
        if (!woman && upper && i >= totalRows - 3 && front < (isNoTie ? 0.34 : 0.45) * ((i - (totalRows - 4)) / 3)) {
          o.u = 0;
          [o.r, o.g, o.b] = hasTie && front < 0.09 && i < totalRows - 1 ? TIE_DARK : shirtColor;
          return;
        }
        if (isYerushalmi && upper) {
          o.u = 0;
          const stripe = Math.sin(a * 12);
          [o.r, o.g, o.b] = stripe > 0.1 ? YERUSHALMI_GOLD : stripe < -0.55 ? shade(YERUSHALMI_GOLD, 0.72) : YERUSHALMI_CREAM;
          return;
        }
        const k = i === 0 ? 0.78 : i < 5 ? 0.88 : 1;
        o.u = trouserDye;
        o.r *= trouserColor[0] * k;
        o.g *= trouserColor[1] * k;
        o.b *= trouserColor[2] * k;
      });
    } else if (woman) {
      // Modest contemporary Yom Tov dress: one loose line from the shoulders to the ground.
      const rings: Ring[] = [];
      for (const y of detail.rows) {
        const k = smoothstep(y, 1.1, 2.1);
        place.set(0, Math.max(hem, y), 0).applyMatrix4(trunkAt(k));
        rings.push({ y: place.y, z: place.z, w: bodyW(y), d: bodyD(y), pitch: -lean * k, fold: ROBE_FOLD(y) * 0.65 });
      }
      m.loft(rings, detail.robe, (i, a, o) => {
        const k = i === 0 ? 0.8 : i === 2 ? 0.86 : 1 - 0.12 * Math.abs(Math.sin(a)) ** 4;
        o.r *= base[0] * k;
        o.g *= base[1] * k;
        o.b *= base[2] * k;
      });
    } else {
      // Standing modern male attire: separated trouser legs + tailored jacket / long frock / kapote / Yerushalmi kaftan / Shabbat shirt
      const legTop = isShirtOnly ? 1.88 : isLongCoat ? 1.02 : 1.66;
      const legSides = isFar(tier) ? 4 : near ? 8 : 6;
      for (const s of [-1, 1]) {
        m.limb(
          [v3(s * 0.165, 0.08, 0.02), v3(s * 0.168, lerp(0.08, legTop, 0.5), 0.01), v3(s * 0.17, legTop, 0)],
          [0.11, 0.132, 0.16],
          legSides,
          (i) => shade(trouserColor, 0.8 + i * 0.08),
        );
      }
      if (isShirtOnly) {
        // Trouser waist + dark belt + crisp white/sky-blue Shabbat button-down shirt
        m.loft([{ y: 1.56, w: 0.35, d: 0.255 }, { y: 1.88, w: 0.34, d: 0.248 }], detail.robe, (_, __, o) => {
          [o.r, o.g, o.b] = shade(trouserColor, 0.9);
        });
        m.take(BELT_DARK);
        m.loft([{ y: 1.85, w: 0.352, d: 0.26 }, { y: 1.95, w: 0.352, d: 0.26 }], detail.robe);
        m.take(shirtColor);
        const shirtRows = [1.94, 2.38, 2.66, 2.86, 3.0];
        const rings: Ring[] = shirtRows.map((y) => {
          const k = smoothstep(y, 1.1, 2.1);
          place.set(0, y, 0).applyMatrix4(trunkAt(k));
          return { y: place.y, z: place.z, w: ROBE_W(y) * 0.97, d: ROBE_D(y) * 0.97, pitch: -lean * k, fold: 0.01 };
        });
        m.loft(rings, detail.robe, (i, a, o) => {
          const k = i > 1 && i < 4 ? 1 - 0.12 * Math.abs(Math.sin(a)) ** 4 : 1;
          [o.r, o.g, o.b] = shade(shirtColor, k);
        });
      } else {
        // Suit jacket (Chabad / Flat Hat / Sefardi / ModOx), long frock (Brisk / Chazon Ish), or kapote/Yerushalmi kaftan
        const jacketBase = m.take(robe);
        const jacketDye = m.dye;
        const hemY = isKapote ? 0.84 : modern === 'brisk' ? 0.94 : isFrock ? 1.04 : 1.48;
        const jacketYs = isLongCoat ? [hemY, 1.38, 1.88, 2.08, 2.42, 2.68, 2.87, 3.0] : [1.48, 1.94, 2.38, 2.66, 2.86, 3.0];
        const rings: Ring[] = jacketYs.map((y) => {
          const k = smoothstep(y, 1.1, 2.1);
          place.set(0, y, 0).applyMatrix4(trunkAt(k));
          return { y: place.y, z: place.z, w: ROBE_W(y) * (y < 1.9 ? 1.01 : 1), d: ROBE_D(y) * (y < 1.9 ? 1.02 : 1), pitch: -lean * k, fold: ROBE_FOLD(y) * 0.72 };
        });
        const vStart = isNoTie ? 2.46 : 2.32;
        const vMax = isNoTie ? 0.34 : 0.45;
        m.loft(rings, detail.robe, (i, a, o) => {
          const y = jacketYs[i]!;
          const front = Math.min(a, TAU - a);
          const vSpan = vMax * clamp((y - vStart) / (2.92 - vStart), 0, 1);
          if (y > vStart && front < vSpan) {
            o.u = 0;
            [o.r, o.g, o.b] = hasTie && front < 0.085 && y < 2.90 ? TIE_DARK : shirtColor;
            return;
          }
          if (!isYerushalmi && y > vStart - 0.08 && front >= vSpan && front < vSpan + 0.24) {
            o.u = jacketDye;
            [o.r, o.g, o.b] = shade(jacketBase, 0.7);
            return;
          }
          if (isYerushalmi) {
            o.u = 0;
            const stripe = Math.sin(a * 12);
            const k = i === 0 ? 0.84 : 1 - 0.1 * Math.abs(Math.sin(a)) ** 4 * (y > 2.2 ? 1 : 0);
            const col = stripe > 0.1 ? YERUSHALMI_GOLD : stripe < -0.55 ? shade(YERUSHALMI_GOLD, 0.72) : YERUSHALMI_CREAM;
            [o.r, o.g, o.b] = shade(col, k);
            return;
          }
          const k = i === 0 ? 0.82 : 1 - 0.22 * Math.abs(Math.sin(a)) ** 3 * (y > 1.6 ? 1 : 0.6);
          o.u = jacketDye;
          o.r *= jacketBase[0] * k;
          o.g *= jacketBase[1] * k;
          o.b *= jacketBase[2] * k;
        });
        // Crisp white dress-shirt collar around neck
        m.take(shirtColor);
        place.set(0, 2.94, 0.015).applyMatrix4(trunk);
        m.loft([
          { y: place.y - 0.06, z: place.z, w: 0.185, d: 0.165 },
          { y: place.y + 0.08, z: place.z, w: 0.148, d: 0.142 },
        ], Math.min(8, detail.robe));
        if (isKapote) {
          // Black silk gartel tied around the waist
          m.take(GARTEL);
          place.set(0, 1.96, 0).applyMatrix4(trunk);
          m.loft([
            { y: place.y - 0.09, z: place.z, w: ROBE_W(1.88) + 0.022, d: ROBE_D(1.88) + 0.022, pitch: -lean },
            { y: place.y + 0.09, z: place.z, w: ROBE_W(2.04) + 0.022, d: ROBE_D(2.04) + 0.022, pitch: -lean },
          ], detail.robe);
        }
      }
      // Dangling wool tzitzis with canonical Techeiles (#234CA4) ptil cord on all modern male styles
      if (tier !== 'tiny') {
        const TECHEILES = linear(0x142a5c);
        const extraLong = isFrock;
        const tzTop = isShirtOnly ? 1.85 : isFrock ? (modern === 'brisk' ? 1.02 : 1.12) : isYerushalmi ? 0.90 : isKapote ? 1.02 : 1.52;
        const tzBot = tzTop - (extraLong ? 0.52 : 0.36);
        const dzs = extraLong && !isFar(tier) ? [-0.03, 0.01, 0.05] : [0.0, 0.038];
        for (const s of [-1, 1]) {
          for (let k = 0; k < dzs.length; k++) {
            const dz = dzs[k]!;
            const col = k === 0 ? TECHEILES : SHIRT_WHITE;
            m.take(col);
            m.limb([v3(s * (extraLong ? 0.37 : 0.34), tzTop, dz), v3(s * (extraLong ? 0.39 : 0.36), tzBot, dz + 0.02)], [0.015, 0.019], 3, col, true);
          }
        }
      }
    }
  } else {
    const rings: Ring[] = [];
    if (sit) {
      const knee = seat + 0.2;
      rings.push(
        { y: 0.03, z: 0.78, w: 0.44, d: 0.27, fold: 0.07 },
        { y: knee * 0.62, z: 0.83, w: 0.43, d: 0.25, fold: 0.05 },
        { y: knee - 0.02, z: 0.76, w: 0.43, d: 0.23, pitch: Math.PI / 4, fold: 0.02 },
        { y: seat + 0.17, z: 0.3, w: 0.44, d: 0.2, pitch: Math.PI / 2, fold: 0.02 },
        { y: seat + 0.22, z: -0.06, w: 0.45, d: 0.3, pitch: Math.PI / 4 },
      );
    }
    for (const y of detail.rows) {
      if ((sit && y < 1.9) || (open && y === 1.98)) continue;
      const k = smoothstep(y, 1.1, 2.1);
      place.set(0, Math.max(hem, y), 0).applyMatrix4(sit ? trunk : trunkAt(k));
      rings.push({ y: place.y, z: place.z, w: bodyW(y), d: bodyD(y), pitch: -lean * (sit ? 1 : k), fold: ROBE_FOLD(y) });
    }
    const robeRows = rings.length;
    m.loft(rings, detail.robe, (i, a, o) => {
      // Shade under the arms and between the folds, and a darker hem.
      const k = i === 0 ? 0.8 : i > robeRows - 4 && i < robeRows - 1 ? 1 - 0.16 * Math.abs(Math.sin(a)) ** 4 : 1;
      const c = open && Math.min(a, TAU - a) < 0.1 && i < robeRows - 1 ? open : base;
      if (c === open) o.u = 0;
      o.r *= c[0] * k;
      o.g *= c[1] * k;
      o.b *= c[2] * k;
    });
  }

  if (band && !sit) {
    m.take(band);
    const low = isFar(tier) ? 0.1 : 0.16;
    m.loft([low, low + 0.17].map((y) => ({ y, w: bodyW(y) + 0.012, d: bodyD(y) + 0.012, fold: ROBE_FOLD(y), color: band })), detail.robe);
  }

  if (mantle !== undefined) {
    const cloak = m.take(mantle);
    const rows = isFar(tier) ? [0.5, 1.9, 2.72, 2.93] : near ? [0.42, 0.6, 0.72, 1.3, 1.98, 2.5, 2.74, 2.88, 2.96] : [0.45, 0.66, 1.4, 2.2, 2.72, 2.92];
    const cols = near ? 16 : detail.robe;
    const gap = 0.62;
    m.grid(rows.length - 1, cols, (i, j, o) => {
      const y = rows[i]!;
      const a = lerp(gap * (y > 2.6 ? 0.8 : 1), TAU - gap * (y > 2.6 ? 0.8 : 1), j / cols);
      const wave = j % 2 ? -1 : 0.8;
      const k = 1 + ROBE_FOLD(y) * wave;
      place.set(Math.sin(a) * (bodyW(y) + 0.06) * k, sit ? Math.max(y, 1.5) : y, Math.cos(a) * (bodyD(y) + 0.055) * k)
        .applyMatrix4(sit ? trunk : trunkAt(smoothstep(y, 1.1, 2.1)));
      o.x = place.x; o.y = place.y; o.z = place.z;
      const stripe = near ? i === 1 || i === 2 : i === 1;
      [o.r, o.g, o.b] = shade(cloak, (j % 2 ? 0.8 : 1) * (stripe ? 0.62 : 1));
    }, { outward: undefined });
  }

  if (sash) {
    const colors = typeof sash[0] === 'number' ? [sash as RGB] : sash as readonly RGB[];
    m.take(WHITE);
    const rows = tier === 'near' ? [1.84, 1.87, 2.09, 2.12] : [1.86, 2.1];
    m.loft(rows.map((y, i) => {
      place.set(0, y, 0).applyMatrix4(trunk);
      const out = rows.length > 2 && (i === 0 || i === 3) ? 0.004 : 0.024;
      return { y: place.y, z: place.z, w: bodyW(y) + out, d: bodyD(y) + out, pitch: -lean };
    }), detail.robe, (_, a, o) => {
      const c = colors[Math.round((a / TAU) * detail.robe) % colors.length]!;
      [o.r, o.g, o.b] = c;
    });
    if (!sit && !isFar(tier)) {
      // The ends of the sash hang gently against the pleated robe front with natural cloth wave.
      for (const [k, x] of [-0.075, 0.065].entries()) {
        const c = colors[k % colors.length]!;
        const low = 0.46 + k * 0.12;
        const flare = k ? 0.022 : -0.028;
        const way = [
          v3(x * 0.6, 1.94, bodyD(1.94) + 0.026),
          v3(x * 0.95 + flare * 0.35, 1.56, bodyD(1.56) + 0.038),
          v3(x * 1.15 + flare * 0.75, 1.10, bodyD(1.10) + 0.044),
          v3(x * 1.32 + flare, low, bodyD(low) + 0.046),
        ];
        const wide = [0.034, 0.042, 0.048, 0.054];
        if (near) m.limb(way, [0.03, 0.036, 0.042, 0.046], 3, c);
        else {
          // From afar only the front of the ribbon shows.
          m.grid(way.length - 1, 1, (i, j, o) => {
            const p = way[i]!;
            o.x = p.x + (j ? 1 : -1) * wide[i]!; o.y = p.y; o.z = p.z;
            [o.r, o.g, o.b] = c;
          }, { outward: v3(0, 0, 1) });
        }
      }
    }
  }

  if ((feet || woman) && !sit && !isFar(tier)) {
    const [ankle, foot] = woman ? womanFeet(woman, modern !== undefined) : [shade(skin, 0.90), skin];
    const wide = woman === 'street' ? 1.08 : 1;
    m.take(foot);
    for (const side of [-1, 1]) {
      // Connect ankles cleanly beneath trouser/robe legs (no floating forward foot gap).
      m.limb(
        [v3(side * 0.165, 0.14, 0.02), v3(side * 0.168, 0.055, 0.05)],
        [0.068, 0.062],
        near ? 6 : 4,
        ankle,
        true,
      );
      m.ball(v3(side * 0.17, 0.052, 0.16), v3(0.082 * wide, 0.056, 0.175 * wide), foot, near ? 6 : 4, tier === 'near' ? 3 : 2);
    }
  }

  const neck = toV3(NECK).applyMatrix4(trunk);
  const head = new THREE.Matrix4().makeTranslation(neck.x, neck.y, neck.z)
    .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((pose.nod ?? 0) + lean * 0.35, pose.turn ?? 0, 0, 'YXZ')));
  sculptHead(m, tier, garb, head);

  const grip: Grip = { right: v3(-0.4, 1.6, 0.2), left: v3(0.4, 1.6, 0.2), mouth: v3(0, 0.105, 0.24).applyMatrix4(head), head, trunk };
  for (const side of [-1, 1] as const) {
    const key = side < 0 ? 'right' : 'left';
    const target = pose[key];
    if (!target) continue;
    const shoulder = v3(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]).applyMatrix4(trunk);
    const wrist = toV3(target);
    const hint = pose.elbows?.[key];
    const elbow = bendArm(shoulder, wrist, hint ? toV3(hint) : v3(side * 0.75, -0.75, -0.35));
    const dir = wrist.clone().sub(elbow).normalize();
    const sleeveTint: Tint = modern === 'dati_leumi' || modern === 'child' ? (garb.shirt ?? SHIRT_WHITE) : modern === 'yerushalmi' ? YERUSHALMI_GOLD : robe;
    const color = m.take(sleeveTint);
    const cuff = wrist.clone().addScaledVector(dir, -0.07);
    const sleeveW = modern ? Math.min(sleeve, 0.095) : sleeve;
    const wide = (k: number): number => lerp(modern ? 0.135 : 0.15, sleeveW, k);
    if (near) {
      const points = [
        shoulder, shoulder.clone().lerp(elbow, 0.5), elbow.clone().lerp(shoulder, 0.12), elbow.clone().lerp(cuff, 0.14), elbow.clone().lerp(cuff, 0.55), cuff,
        cuff.clone().addScaledVector(dir, -0.03),
      ];
      m.limb(points, [modern ? 0.165 : 0.185, modern ? 0.148 : 0.165, modern ? 0.13 : 0.145, modern ? 0.12 : 0.135, wide(0.7), sleeveW, sleeveW * 0.6], detail.arm,
        (i) => shade(color, [0.92, 1, 0.94, 0.94, 1, 1, 0.35][i]!));
    } else {
      m.limb(isFar(tier) ? [shoulder, elbow, cuff] : [shoulder, elbow, elbow.clone().lerp(cuff, 0.6), cuff], isFar(tier) ? [modern ? 0.16 : 0.18, modern ? 0.135 : 0.15, sleeveW] : [modern ? 0.16 : 0.18, modern ? 0.13 : 0.145, wide(0.7), sleeveW],
        detail.arm, (i) => shade(color, i === 1 ? 0.9 : 1));
    }
    if (modern && modern !== 'dati_leumi' && modern !== 'child' && modern !== 'woman' && !isFar(tier)) {
      const cuffShirt = garb.shirt ?? SHIRT_WHITE;
      m.take(cuffShirt);
      m.limb([cuff.clone().addScaledVector(dir, -0.05), cuff.clone().addScaledVector(dir, 0.02)], [sleeveW * 0.94, sleeveW * 0.9], detail.arm, cuffShirt);
    }
    if (band && !isFar(tier)) {
      m.take(band);
      m.limb([cuff.clone().addScaledVector(dir, -0.11), cuff], [sleeve * 0.96 + 0.012, sleeve + 0.012], detail.arm, band);
    }
    m.take(skin);
    const palm = wrist.clone().addScaledVector(dir, 0.13);
    if (tier === 'near') {
      m.limb([cuff.clone().addScaledVector(dir, -0.16), wrist], [0.06, 0.048], 6, skin);
      const faces = pose.palms?.[key];
      sculptHand(m, wrist, dir, faces ? toV3(faces) : v3(-side, 0, 0), pose.curl ?? 0.9, side, skin);
    } else if (!isFar(tier)) {
      if (near) m.limb([cuff.clone().addScaledVector(dir, -0.05), wrist, palm, palm.clone().addScaledVector(dir, 0.13)], [0.055, 0.06, 0.078, 0.04], 6, skin, true);
      else m.limb([cuff, palm, palm.clone().addScaledVector(dir, 0.12)], [0.06, 0.078, 0.045], 4, skin, true);
    } else m.limb([cuff, palm.clone().addScaledVector(dir, 0.1)], [0.075, 0.05], 3, skin, true);
    grip[key].copy(palm);
  }
  m.take(WHITE);
  hold?.(grip);
  m.alive = alive;
}

/** One who lies with the face to the ground, arms and legs stretched out, as in the bowing of the Azarah. */
function sculptBowing(m: Model, garb: Garb): void {
  const alive = m.alive;
  m.alive = 0;
  const base = m.take(garb.mantle ?? garb.robe);
  const flat = Math.PI / 2;
  m.loft([
    { y: 0.1, z: -1.55, w: 0.3, d: 0.1, pitch: flat }, { y: 0.16, z: -0.85, w: 0.36, d: 0.15, pitch: flat }, { y: 0.27, z: -0.05, w: 0.38, d: 0.25, pitch: flat },
    { y: 0.23, z: 0.62, w: 0.43, d: 0.22, pitch: flat }, { y: 0.17, z: 0.95, w: 0.15, d: 0.14, pitch: flat },
  ], 6, (i, a, o) => { [o.r, o.g, o.b] = shade(base, (i === 0 ? 0.75 : 1) * (Math.cos(a) < -0.4 ? 0.5 : 1)); });
  if (garb.sash) {
    const colors = typeof garb.sash[0] === 'number' ? [garb.sash as RGB] : garb.sash as readonly RGB[];
    m.take(WHITE);
    m.loft([{ y: 0.275, z: -0.2, w: 0.395, d: 0.262, pitch: flat }, { y: 0.28, z: 0.1, w: 0.405, d: 0.262, pitch: flat }], 8, (_, a, o) => {
      [o.r, o.g, o.b] = colors[Math.round((a / TAU) * 8) % colors.length]!;
    });
  }
  for (const side of [-1, 1]) {
    const arm = m.take(garb.robe);
    m.limb([v3(side * 0.34, 0.18, 0.66), v3(side * 0.46, 0.12, 1.2), v3(side * 0.3, 0.09, 1.72)], [0.13, 0.11, 0.1], 3, arm);
    m.take(SKIN);
    m.limb([v3(side * 0.3, 0.09, 1.7), v3(side * 0.26, 0.05, 1.98)], [0.07, 0.05], 3, SKIN, true);
  }
  const hat = m.take(garb.hatTint ?? LINEN);
  m.ball(v3(0, 0.22, 1.2), v3(0.18, 0.19, 0.24), hat, 6, 3);
  m.take(WHITE);
  m.alive = alive;
}

// ---------------------------------------------------------------------------
// Garments
// ---------------------------------------------------------------------------

const KOHEN: Garb = { robe: LINEN, sash: AVNET, hat: 'migbaas', sleeve: 0.1, feet: true };
const LEVI: Garb = { robe: linear(0xe3d9c2), band: BLUE, sash: BLUE, hat: 'turban', sleeve: 0.15 };
const MAN: Garb = { robe: WOOL, mantle: 'dye', sash: LEATHER, hat: 'scarf', sleeve: 0.14 };
const KING: Garb = {
  robe: linear(0xe6dcc6), band: linear(0xc99b3c), mantle: linear(0x84202f), sash: linear(0xc99b3c), hat: 'crown', beard: 0.2, hair: DARK_HAIR, sleeve: 0.15,
};

/** Sacred Halachic & royal garments (Kohanim, Kohen Gadol, Levi'im, King, Temple officers) stay unchanged across every era. */
function isSacredGarb(garb: Garb): boolean {
  return garb.hat === 'migbaas' || garb.hat === 'mitznefes' || garb.hat === 'crown' || garb.band !== undefined;
}

function hashKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Dress regular civilians authentically for the era in view (leaving Kohanim, Levi'im, King & special garments unchanged). */
function civilianGarbForEra(era: TempleEraId, key: string, garb: Garb): Garb {
  if (isSacredGarb(garb) || garb.modern !== undefined) return garb;
  if (era === 'bayis_shlishi') {
    const h = hashKey(key);
    // Modest contemporary Yom Tov dress for women
    if (garb.woman) {
      return { ...garb, modern: 'woman', hat: 'beret', hatTint: BERET_NAVY, robe: 'dye', mantle: undefined, sash: undefined, open: undefined };
    }
    // Crisp white Shabbat shirt + dark slacks + kippah for children
    if (garb.hat === 'bare' && garb.beard === 0) {
      return {
        ...garb,
        modern: 'child',
        hat: h % 2 === 0 ? 'kippah' : 'serugah',
        hatTint: KIPPAH_DARK,
        robe: 'dye',
        shirt: SHIRT_WHITE,
        mantle: undefined,
        sash: undefined,
        open: undefined,
        feet: true,
      };
    }
    const isElder = garb.hair === GREY_HAIR || (garb.beard ?? 0) >= 0.22;
    const style: ModernStyle = isElder
      ? (['chassidish', 'yerushalmi', 'brisk', 'flat_hat', 'chazon_ish', 'chabad', 'sefardi'] as const)[h % 7]!
      : (['chabad', 'brisk', 'flat_hat', 'dati_leumi', 'chassidish', 'chazon_ish', 'yerushalmi', 'sefardi', 'modox'] as const)[h % 9]!;
    const usesDye = garb.robe === 'dye' || garb.mantle === 'dye' || garb.hatTint === 'dye';
    // Preserve halachic Yovel wreath when worn by freed servants; otherwise period-authentic modern headwear.
    const hat: Hat = garb.hat === 'wreath'
      ? 'wreath'
      : style === 'chassidish'
        ? (h % 2 === 0 ? 'shtreimel' : 'spodik')
        : style === 'yerushalmi'
          ? 'shtreimel'
          : style === 'brisk'
            ? 'uphat'
            : style === 'flat_hat'
              ? 'homburg'
              : style === 'chabad'
                ? 'fedora'
                : style === 'dati_leumi'
                  ? 'serugah'
                  : 'kippah';
    const fixedSuit = style === 'yerushalmi'
      ? YERUSHALMI_GOLD
      : style === 'chassidish' || style === 'brisk'
        ? linear(0x15161c)
        : style === 'chazon_ish'
          ? linear(0x1b1c22)
          : style === 'chabad' || style === 'flat_hat'
            ? linear(0x17181f)
            : style === 'sefardi'
              ? linear(0x1b2842)
              : style === 'modox'
                ? linear(0x283446)
                : TROUSER_NAVY;
    const shirt = style === 'dati_leumi' ? (h % 3 === 0 ? SHIRT_SKY : SHIRT_WHITE) : style === 'modox' && h % 2 === 1 ? SHIRT_SKY : SHIRT_WHITE;
    const beard = style === 'chassidish' || style === 'yerushalmi' || style === 'brisk' || style === 'chazon_ish'
      ? Math.max(garb.beard ?? 0.28, 0.3)
      : style === 'chabad' || style === 'flat_hat'
        ? Math.max(garb.beard ?? 0.22, 0.22)
        : style === 'sefardi'
          ? (garb.beard ?? 0.16)
          : (garb.beard ?? 0.1);
    return {
      ...garb,
      modern: style,
      robe: usesDye && style !== 'yerushalmi' ? 'dye' : fixedSuit,
      shirt,
      trousers: style === 'dati_leumi' ? (usesDye ? undefined : TROUSER_NAVY) : undefined,
      mantle: undefined,
      sash: undefined,
      open: undefined,
      hat,
      hatTint: hat === 'fedora' || hat === 'homburg' || hat === 'uphat'
        ? HAT_DARK
        : hat === 'kippah'
          ? (style === 'chazon_ish' ? linear(0x111216) : KIPPAH_DARK)
          : hat === 'serugah'
            ? SERUGAH_BLUE
            : garb.hatTint,
      beard,
      sleeve: 0.095,
      feet: true,
    };
  }
  if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') {
    // Second Temple Judean tunics & draped tallit mantles in Judean tones
    return { ...garb, feet: true };
  }
  // Biblical (Mishkan / Shiloh / Bayis Rishon): wool/linen tunics & woven sashes
  return { ...garb, feet: true };
}

// ---------------------------------------------------------------------------
// Things that people carry
// ---------------------------------------------------------------------------

/** A torch. Its flame starts at the point that this returns. */
function drawTorch(m: Model, hand: V3, dir: V3, tier: Tier, metal: RGB = BRONZE): V3 {
  const n = isFar(tier) ? 4 : 5;
  const d = dir.clone().normalize();
  const at = (k: number): V3 => hand.clone().addScaledVector(d, k);
  m.take(WOOD);
  m.limb([at(-0.45), at(0.62)], [0.036, 0.046], n, WOOD);
  // A bundle of splints, held together by a collar.
  m.limb([at(0.5), at(0.72), at(1.02)], [0.06, 0.11, 0.125], n, (i) => (i === 2 ? linear(0x1d120b) : DARK_WOOD), true);
  m.inMetal(() => { m.limb([at(0.6), at(0.68)], [0.1, 0.115], n, metal); });
  return at(0.96);
}

/** A straight silver trumpet, held at the mouth. */
function drawTrumpet(m: Model, mouth: V3, dir: V3, tier: Tier, length = 1.2): void {
  const n = tier === 'near' || tier === 'close' ? 10 : 6;
  m.inMetal(() => m.within(along(mouth, dir), () => {
    m.turned([
      [0.034, 0], [0.034, 0.02], [0.018, 0.05], [0.022, length * 0.62], [0.034, length * 0.8], [0.07, length * 0.92], [0.15, length], [0.145, length * 0.998],
      [0.02, length * 0.86],
    ]
      .map(([r, y]) => [r!, y!] as const).filter((_, i) => tier === 'near' || (isFar(tier) ? i % 2 === 0 || i === 5 : i !== 1 && i !== 7)), n, { color: SILVER });
  }));
}

/** A lyre: a sound box, two horns and a bar with strings. Its foot is at the origin and it faces +Z. */
function drawLyre(m: Model, tier: Tier): void {
  const n = tier === 'far' ? 3 : 5;
  m.take(WOOD);
  m.box(0, 0.16, 0, 0.5, 0.32, 0.12, linear(0x8a5a33));
  for (const s of [-1, 1]) m.limb([v3(s * 0.2, 0.3, 0), v3(s * 0.33, 0.62, 0), v3(s * 0.27, 0.95, 0)], [0.04, 0.034, 0.026], n, DARK_WOOD);
  m.limb([v3(-0.36, 0.92, 0.01), v3(0.36, 0.92, 0.01)], [0.028], n, DARK_WOOD);
  m.take(linear(0xe8d9b0));
  for (const k of range(tier === 'far' ? 4 : 7)) {
    const x = (k / (tier === 'far' ? 3 : 6) - 0.5) * 0.36;
    m.sheet(v3(x - 0.007, 0.2, 0.07), v3(x + 0.007, 0.2, 0.07), v3(x * 1.1 + 0.007, 0.92, 0.05), v3(x * 1.1 - 0.007, 0.92, 0.05), v3(0, 0, 1), linear(0xe8d9b0));
  }
}

/** A harp: a bent neck on a sound box, with the strings between them. Its foot is at the origin. */
function drawHarp(m: Model, tier: Tier): void {
  const n = tier === 'far' ? 3 : 5;
  m.take(WOOD);
  const body = [v3(0, 0, 0.2), v3(0, 0.5, 0.02), v3(0, 1.1, -0.06), v3(0, 1.6, 0.04)];
  const neck = [v3(0, 1.58, 0.02), v3(0, 1.72, 0.3), v3(0, 1.6, 0.62)];
  m.limb(body, [0.11, 0.13, 0.1, 0.05], n, linear(0x8a5a33), true);
  m.limb(neck, [0.05, 0.04, 0.03], n, DARK_WOOD, true);
  m.limb([v3(0, 0.02, 0.2), v3(0, 0.75, 0.56), v3(0, 1.6, 0.62)], [0.035, 0.03, 0.03], n, DARK_WOOD);
  const strings = tier === 'far' ? 4 : 8;
  for (const k of range(strings)) {
    const t = (k + 0.7) / strings;
    const low = v3(0, lerp(0.1, 1.35, t), lerp(0.2, 0.06, t));
    const high = v3(0, lerp(0.35, 1.68, t), lerp(0.42, 0.3, t) + 0.12 * Math.sin(t * Math.PI));
    m.sheet(low, low.clone().add(v3(0, 0.014, 0)), high.clone().add(v3(0, 0.014, 0)), high, v3(1, 0, 0), linear(0xe8d9b0));
    m.sheet(low, low.clone().add(v3(0, 0.014, 0)), high.clone().add(v3(0, 0.014, 0)), high, v3(-1, 0, 0), linear(0xe8d9b0));
  }
}

/** A jug with a handle. Its foot is at the origin. */
function drawJug(m: Model, tier: Tier, color: RGB, size = 1): void {
  const far = isFar(tier);
  const s = size;
  const profile = tier === 'tiny' ? [[0.1, 0], [0.23, 0.22], [0.08, 0.5], [0.12, 0.66]]
    : far ? [[0.1, 0], [0.23, 0.2], [0.16, 0.42], [0.075, 0.52], [0.12, 0.66]]
      : [[0.1, 0], [0.2, 0.12], [0.23, 0.27], [0.16, 0.42], [0.075, 0.5], [0.075, 0.6], [0.12, 0.66], [0.07, 0.63]];
  m.turned(profile.map(([r, y]) => [r! * s, y! * s] as const), far ? 5 : 12, { color });
  if (tier !== 'tiny') m.limb([v3(0.07 * s, 0.6 * s, 0), v3(0.25 * s, 0.56 * s, 0), v3(0.2 * s, 0.32 * s, 0)], [0.026 * s], 3, color);
}

/** Beside the Lulav: how far to the side and to the front each branch leans, its height, in amos, and its thickness. He looks to +Z, so his right is at -X. */
const HADASSIM = [[-0.1, 0.05, 0.95, 1], [-0.115, -0.045, 0.88, 1], [-0.04, 0.1, 0.92, 1]] as const;
const ARAVOS = [[0.1, 0.045, 0.84, 0.7], [0.085, -0.055, 0.8, 0.7]] as const;
/** The Lulav with three Hadassim on its right and two Aravos on its left (Vayikra 23:40, Sukkah 34b). It stands upright on the origin. */
function drawLulav(m: Model): void {
  m.take(LEAF);
  const green = linear(0x6f8a3e);
  m.limb([v3(0, -0.15, 0), v3(0, 0.3, 0), v3(0.01, 1.1, 0.02), v3(0.02, 1.75, 0.05)], [0.035, 0.05, 0.04, 0.006], 3, (i) => shade(green, 0.8 + i * 0.16));
  for (const [branches, leaf] of [[HADASSIM, linear(0x3d6a2b)], [ARAVOS, linear(0x84a057)]] as const) for (const [x, z, h, thick] of branches) {
    m.limb([v3(x * 0.3, 0, z * 0.3), v3(x, h * 0.6, z), v3(x * 1.8, h, z * 1.6)], [0.02, 0.055 * thick, 0.008], 3, (i) => shade(leaf, 0.7 + i * 0.22));
  }
}

/** Tall willow branches (Aravos) for the Sukkos altar circuit per R’ Chanina and Rav Nachman (Sukkah 43b). */
function drawAravahBundle(m: Model): void {
  const stem = linear(0x6c4c2e);
  const willow = linear(0x6b8f42);
  for (const [dx, dz, h, lean] of [
    [0, 0, 2.35, 0.14],
    [-0.1, 0.04, 2.15, 0.2],
    [0.11, 0.03, 2.2, 0.18],
    [-0.04, -0.09, 2.0, 0.22],
  ] as const) {
    m.limb(
      [v3(dx * 0.4, -0.15, dz * 0.4), v3(dx, h * 0.45, dz), v3(dx * 1.4, h * 0.82, dz + lean * 0.5), v3(dx * 1.5, h, dz + lean)],
      [0.026, 0.022, 0.016, 0.008],
      4,
      (i) => (i < 1 ? stem : shade(willow, 0.75 + i * 0.14)),
    );
    for (let k = 1; k <= 4; k++) {
      const y = h * (0.28 + k * 0.15);
      const sx = k % 2 ? 1 : -1;
      m.limb([v3(dx, y, dz + k * 0.015), v3(dx + sx * 0.16, y + 0.12, dz + 0.11)], [0.012, 0.03, 0.005], 3, willow);
    }
  }
}

// ---------------------------------------------------------------------------
// The kit: what all the events share
// ---------------------------------------------------------------------------

type Amos = readonly [number, number, number];

/** A man of ./livingAvodah.ts. His place, and the points of his way, are in amos here. All that is in his hands is in metres. */
interface Living extends Omit<LivingActorSpec, 'position' | 'path'> {
  readonly at?: Amos;
  /** Each point can have the seconds that he stops there, and the way that he faces then. */
  readonly way?: readonly { readonly at: Amos; readonly pause?: number; readonly face?: number }[];
}

/** Where one copy of a shape stands. */
interface Spot {
  at: readonly [number, number, number];
  /** The figure faces (sin turn, cos turn). */
  turn?: number;
  size?: number;
  color?: RGB;
  /** The whole placing, for what does not stand upright. It replaces the other values. */
  matrix?: THREE.Matrix4;
}

/** One figure or prop of a merged piece. */
interface Part extends Spot {
  shape: THREE.BufferGeometry;
}

/** A lamp that glows. The glows of the kit go to the first of the lamps of the pieces in view. It lights nothing round it. */
interface Lamp {
  at: V3;
  color: number;
  /** Strength at full glow. The size and the brightness of the halo grow with it. */
  power: number;
  seed: number;
}

/** An object of the Temple itself, by its name and the place in amos that it stands at. */
interface Standing {
  name: string;
  near: Vec3;
}

/** A palm: its place in metres before the feet of the man, and the way that it looks. */
type Palm = readonly [x: number, y: number, z: number, palm: NonNullable<HeroHumanPose['rightPalm']>];

/** One person of a `Cast`. */
interface CastMember {
  /** His feet, in amos. He faces +Z in it. Nothing is seen of it before the sculpt is here. */
  readonly root: THREE.Group;
  readonly asset: HeroHumanAsset;
  readonly cloth?: number;
  readonly mantle?: number;
  readonly sash?: number;
  readonly scarf?: number;
  /** Closed shoes, outside the Mount. On it all are barefoot (Berachos 9:5), and a woman has dark stockings. */
  readonly shoes?: number;
  readonly right?: Palm;
  readonly left?: Palm;
}

/** People for whom sculpts stand in on `high` and `ultra`. All change at one moment, so nobody is seen twice. */
interface Cast {
  readonly members: readonly CastMember[];
  /** The simple people, who are seen until then. */
  readonly simple: readonly THREE.Object3D[];
  /** What is seen only with the sculpts, because the simple people have it in their own mesh. */
  readonly apart?: readonly THREE.Object3D[];
  /** Everyone holds the four kinds, somewhere in this box. */
  readonly fourKinds?: THREE.Box3;
}

/** One set piece, or a few that always come together. */
interface Piece {
  readonly keys: readonly EventStagingKey[];
  readonly group: THREE.Group;
  readonly casts?: readonly Cast[];
  readonly lamps?: readonly Lamp[];
  /** Keys of pieces that show the same person at another moment. When the whole event is shown, this piece gives way to them. */
  readonly unless?: readonly EventStagingKey[];
  /** What stands in the Temple and gives way to this piece, such as the loaves that it exchanges. */
  readonly hides?: readonly Standing[];
  /** It stands on ground that was surveyed in metres, and keeps its place and size at every length of the amah. */
  readonly surveyed?: boolean;
  /** `since` is the time since the stage began, for what happens once and then stays as it is. */
  update?(elapsed: number, since: number): void;
}

/**
 * The camera of the app flies to a new stage in at most 3.2 seconds. What happens only once, and must be seen
 * from its beginning, starts after that.
 */
const ARRIVED = 3.5;

/** A gentle flicker round 1, made of sines that never fall into step. */
const flicker = (t: number, seed: number): number =>
  1 + 0.07 * Math.sin(t * 9.1 + seed * 5.3) + 0.05 * Math.sin(t * 14.7 + seed * 2.9) + 0.06 * Math.sin(t * 3.3 + seed * 7.7);

const scratch = { matrix: new THREE.Matrix4(), turn: new THREE.Quaternion(), at: new THREE.Vector3(), size: new THREE.Vector3(), color: new THREE.Color() };

function spotMatrix({ at, turn = 0, size = 1, matrix }: Spot, out = new THREE.Matrix4()): THREE.Matrix4 {
  if (matrix) return out.copy(matrix);
  return out.compose(scratch.at.set(...at), scratch.turn.setFromAxisAngle(UP, turn), scratch.size.setScalar(size));
}

/** Where a flame stands. `broad` stretches it to the sides, and `glow` is the strength of its halo. */
interface FlameSpot {
  at: V3;
  size: number;
  broad?: number;
  glow?: number;
}

/** The flames of one piece. */
class Flames {
  readonly mesh: THREE.InstancedMesh;

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, spots: readonly FlameSpot[], seed: number, reach?: THREE.Box3) {
    const own = geometry.clone();
    const data = new Float32Array(spots.length * 3);
    this.mesh = new THREE.InstancedMesh(own, material, spots.length);
    spots.forEach(({ at, size, broad = 1, glow = 1 }, i) => {
      data.set([(seed * 0.37 + i * 0.618) % 1, broad, glow], i * 3);
      this.move(i, at, size);
    });
    own.setAttribute('aFlame', new THREE.InstancedBufferAttribute(data, 3));
    this.mesh.name = 'flames';
    this.mesh.renderOrder = 22;
    if (reach) {
      this.mesh.boundingBox = reach.clone().expandByScalar(4);
      this.mesh.boundingSphere = this.mesh.boundingBox.getBoundingSphere(new THREE.Sphere());
      this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    } else {
      this.mesh.computeBoundingSphere();
    }
  }

  move(i: number, at: V3, size: number): void {
    this.mesh.setMatrixAt(i, scratch.matrix.makeScale(size, size, size).setPosition(at));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** What one event in one era has built, and the names of the shapes that it uses. */
interface Holding {
  readonly owned: Set<{ dispose(): void }>;
  readonly shapes: Set<string>;
}

/** Materials, shared shapes and the ways to put them in a scene. */
class Kit {
  readonly clock: Clock = { uTime: { value: 0 }, uGlow: { value: 1 }, uSimchah: { value: 0 } };
  /** The light of the hour, for what does not use the lights of the scene. */
  readonly sky = {
    uSunDirection: { value: new THREE.Vector3(1, 0.3, 0).normalize() },
    uSunRadiance: { value: new THREE.Color(3, 2.6, 2) },
    uAmbient: { value: new THREE.Color(0.5, 0.55, 0.65) },
  };
  /** The tell of Shiloh, for the event that is being built there. Null in the other eras, and until the hills are there. */
  hill: HillOfShiloh | null = null;
  readonly paint = createPaint(this.clock);
  readonly card = createCardMaterial(this.clock);
  readonly pool = createPoolMaterial(this.clock);
  readonly sukkosLampGold: THREE.MeshStandardMaterial;
  readonly flame = createFlameMaterial(this.clock);
  private readonly contact = createContactMaterial();
  private readonly shapes = new Map<string, { readonly geometry: THREE.BufferGeometry; users: number }>();
  private readonly waters = new Set<ReturnType<typeof createPropheticWaterMaterial>>();
  private readonly fires = new Set<AnimatedEffect>();
  private air: AtmosphereState | null = null;
  private simchah = false;
  /** Takes in what is built now. Null while nothing is being built. */
  private holding: Holding | null = null;

  constructor(readonly library: MaterialLibrary) {
    this.sukkosLampGold = library.pureGold.clone();
    this.sukkosLampGold.name = 'sukkos-lamp-gold';
    this.sukkosLampGold.emissive.setHex(0xffa030);
    this.sukkosLampGold.emissiveIntensity = 0;
    this.sukkosLampGold.defines = { ...this.sukkosLampGold.defines, TB_NO_POINT_LIGHTS: '' };
    library.linkClone('pureGold', this.sukkosLampGold);
  }

  // Keep the lens and the low part of the sightline clear, even when several stages share one crowd.
  shots: readonly { pos: Vec3; target: Vec3 }[] = [];
  /** Camera shots indexed by stage prop key so stage-local crowds spend their detailed-figure budget in front of their own lens. */
  shotsByProp = new Map<string, { pos: Vec3; target: Vec3 }[]>();
  /** Era currently being built, used to select period-appropriate civilian garments and palettes. */
  urimMode: ChoshenUrimModeOption = 'rambam_yah_bulging';
  era: TempleEraId = 'bayis_shlishi';

  shotsForProps(props: readonly string[]): readonly { pos: Vec3; target: Vec3 }[] | undefined {
    const out: { pos: Vec3; target: Vec3 }[] = [];
    for (const prop of props) {
      const list = this.shotsByProp.get(prop);
      if (list) for (const shot of list) if (!out.includes(shot)) out.push(shot);
    }
    return out.length ? out : undefined;
  }

  viewDistance([x, y, z]: Vec3, focusShots: readonly { pos: Vec3; target: Vec3 }[] = this.shots): number {
    let nearest = Infinity;
    for (const { pos, target } of this.shots) {
      const dx = x - pos[0], dz = z - pos[2];
      const r2 = dx * dx + dz * dz;
      if (r2 < 4.3 ** 2) return 0;
      const vx = target[0] - pos[0], vz = target[2] - pos[2];
      const along = (dx * vx + dz * vz) / (vx * vx + vz * vz || 1);
      if (along <= 0 || along > 1) continue;
      const height = lerp(pos[1], target[1], along) - y;
      if (height > -1 && height < 4.8 && (dx - vx * along) ** 2 + (dz - vz * along) ** 2 < 2.2 ** 2) return 0;
    }
    for (const { pos, target } of focusShots) {
      const dx = x - pos[0], dz = z - pos[2];
      const vx = target[0] - pos[0], vz = target[2] - pos[2];
      const dist2 = dx * dx + dz * dz + (pos[1] - y - 2) ** 2;
      const dot = dx * vx + dz * vz;
      const denom = Math.hypot(dx, dz) * Math.hypot(vx, vz);
      const inFront = dot > 0;
      const inCone = inFront && denom > 0 && dot / denom >= 0.64;
      nearest = Math.min(nearest, inCone ? dist2 : inFront ? dist2 + 2500 : dist2 + 10000);
    }
    return nearest;
  }

  /** Build the pieces of one event in one era. `release` frees all that `build` has made. */
  hold<T>(build: () => T): { readonly made: T; readonly holding: Holding } {
    const holding: Holding = { owned: new Set(), shapes: new Set() };
    const prevEra = activeEra;
    activeEra = this.era;
    this.holding = holding;
    try {
      return { made: build(), holding };
    } catch (error) {
      this.release(holding);
      throw error;
    } finally {
      this.holding = null;
      activeEra = prevEra;
    }
  }

  /** Free what an event has built. A shape stays as long as another event that is built uses it. */
  release({ owned, shapes }: Holding): void {
    for (const thing of owned) {
      thing.dispose();
      for (const moving of [this.waters, this.fires] as Set<unknown>[]) moving.delete(thing);
    }
    owned.clear();
    for (const key of shapes) {
      const shape = this.shapes.get(key)!;
      if (--shape.users > 0) continue;
      shape.geometry.dispose();
      this.shapes.delete(key);
    }
    shapes.clear();
  }

  private get open(): Holding {
    if (!this.holding) throw new Error('festivalStaging: shapes are built only inside `Kit.hold`');
    return this.holding;
  }

  /** A shape that is used more than once. It is built once, also when the next event uses it too. */
  shape(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
    const { shapes } = this.open;
    let shape = this.shapes.get(key);
    if (!shape) this.shapes.set(key, (shape = { geometry: make(), users: 0 }));
    if (!shapes.has(key)) {
      shapes.add(key);
      shape.users++;
    }
    return shape.geometry;
  }

  /** Remember to free this together with the event that is being built. */
  own<T extends { dispose(): void }>(thing: T): T {
    this.open.owned.add(thing);
    return thing;
  }

  /** A figure. `hold` draws what it carries. The points that it returns, such as the head of a torch, are kept for `tips`. */
  figure(key: string, tier: Tier, garb: Garb, pose?: Pose, hold?: (m: Model, grip: Grip) => V3[] | void): THREE.BufferGeometry {
    const dressed = civilianGarbForEra(this.era, key, garb);
    const eraTag = isSacredGarb(garb)
      ? ''
      : `:${this.era === 'bayis_shlishi' ? 'modern' : this.era === 'bayis_sheni' || this.era === 'bayis_sheni_ezra' ? 'sheni' : 'biblical'}`;
    const { woman, hat, modern } = garb;
    if (!woman && (hat === 'veil' || hat === 'sheitel' || modern === 'woman')) throw new Error(`festivalStaging: the figure “${key}” is a woman, so its garb must say where she stands`);
    return this.shape(`figure:${key}:${tier}${eraTag}${woman ? `:woman-${woman}` : ''}`, () => {
      let tips: V3[] = [];
      const g = model((m) => sculptFigure(m, tier, dressed, pose, (grip) => { tips = hold?.(m, grip) ?? []; }));
      g.userData.tips = tips;
      if (woman) g.userData.woman = { place: woman, key, tier, seated: pose?.seat !== undefined };
      return g;
    });
  }

  /** One mesh of figures and props that stand still. Each has its own place, size and colour of cloth. */
  still(name: string, source: string, parts: readonly Part[], shadow = true): THREE.Mesh {
    const color = new THREE.Color();
    // Which corners of the joined mesh belong to women, where each stands and how large she is. The tests of their dress read it.
    const women: object[] = [];
    let start = 0;
    const copies = parts.map((part, n) => {
      const count = part.shape.getAttribute('position').count;
      if (part.shape.userData.woman) women.push({ ...part.shape.userData.woman, start, count, at: part.at, size: part.size ?? 1 });
      start += count;
      const g = part.shape.clone().applyMatrix4(spotMatrix(part, scratch.matrix));
      const surface = g.getAttribute('uv');
      const paint = g.getAttribute('color');
      const sway = g.getAttribute('aSway');
      const dye = part.color ?? WHITE;
      for (let i = 0; i < paint.count; i++) {
        if (surface.getX(i) > 0.5) {
          color.fromBufferAttribute(paint, i);
          paint.setXYZ(i, color.r * dye[0], color.g * dye[1], color.b * dye[2]);
          surface.setX(i, 0);
        }
        sway.setXY(i, n * 2.39, sway.getY(i));
      }
      return g;
    });
    const mesh = new THREE.Mesh(this.own(mergeGeometries(copies)), this.paint);
    for (const g of copies) g.dispose();
    if (women.length) mesh.userData.women = women;
    return this.finish(mesh, name, source, shadow);
  }

  /** Copies of one shape in one draw call. `reach` holds every place that a moving copy can come to. */
  many(name: string, source: string, shape: THREE.BufferGeometry, spots: readonly Spot[], options: {
    shadow?: boolean; reach?: THREE.Box3; material?: THREE.Material;
  } = {}): THREE.InstancedMesh {
    const { shadow = true, reach, material = this.paint } = options;
    const mesh = this.own(new THREE.InstancedMesh(shape, material, spots.length));
    spots.forEach((spot, i) => {
      mesh.setMatrixAt(i, spotMatrix(spot, scratch.matrix));
      if (material === this.paint) mesh.setColorAt(i, scratch.color.setRGB(...(spot.color ?? WHITE)));
    });
    if (reach) {
      mesh.boundingBox = reach.clone();
      mesh.boundingSphere = reach.getBoundingSphere(new THREE.Sphere());
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    } else {
      mesh.computeBoundingBox();
      mesh.computeBoundingSphere();
    }
    return this.finish(mesh, name, source, shadow && !reach);
  }

  /** Large solid pieces in a material of the Temple itself, with its texture at true size. */
  solid(name: string, source: string, material: MaterialName, shapes: readonly THREE.BufferGeometry[], shadow = true): THREE.Mesh {
    return this.finish(new THREE.Mesh(this.own(this.dress(material, shapes)), this.library[material]), name, source, shadow);
  }

  /** Join shapes and lay the texture of a library material over them. */
  dress(material: MaterialName, shapes: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
    const [u, v] = this.library[material].userData.tileMeters as readonly [number, number];
    const bare = shapes.map((shape) => {
      const g = shape.index ? shape.toNonIndexed() : shape.clone();
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      return g;
    });
    const joined = mergeGeometries(bare);
    for (const g of bare) g.dispose();
    return applyBoxUV(joined, [u / AMAH, v / AMAH]);
  }

  flames(spots: readonly FlameSpot[], seed: number, reach?: THREE.Box3): Flames {
    const card = this.shape('flame-card', () => {
      const { half, foot, top } = FLAME_CARD;
      const g = new THREE.PlaneGeometry(half * 2, top - foot).translate(0, (top + foot) / 2, 0);
      // The card turns in the shader, so its bounds must hold for every turn.
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.45, 0), 3);
      return g;
    });
    const flames = new Flames(card, this.flame, spots, seed, reach);
    this.own(flames.mesh);
    this.own(flames.mesh.geometry);
    return flames;
  }

  /** Men who live and move. They are made in metres, and this group is in amos. */
  living(men: readonly Living[]): LivingCast {
    const metres = ([x, y, z]: Amos): [number, number, number] => [x * AMAH, y * AMAH, z * AMAH];
    const cast = this.own(buildFestivalActors(men.map(({ at, way, ...man }) => ({
      ...man, era: this.era, position: at && metres(at),
      path: way?.map(({ at: point, pause, face }) => { const [x, y, z] = metres(point); return { x, y, z, pause, face }; }),
    })), this.library));
    cast.group.scale.setScalar(1 / AMAH);
    return cast;
  }

  /** Soft patches on the floor. They share the matrices of the figures that they belong to. */
  patches(figures: THREE.InstancedMesh, radius = 0.75): THREE.InstancedMesh {
    const disc = this.shape(`patch:${radius}`, () => new THREE.CircleGeometry(radius, 10).rotateX(-Math.PI / 2).translate(0, 0.03, 0));
    const mesh = this.own(new THREE.InstancedMesh(disc, this.contact, figures.count));
    mesh.name = 'contact';
    mesh.boundingSphere = figures.boundingSphere;
    mesh.boundingBox = figures.boundingBox;
    mesh.instanceMatrix = figures.instanceMatrix;
    mesh.renderOrder = 1;
    return mesh;
  }

  /** The same for figures that turn without leaving their place. */
  patchesAt(places: readonly V3[], radius = 0.75): THREE.InstancedMesh {
    const spots = this.own(new THREE.InstancedMesh(this.own(new THREE.BufferGeometry()), this.contact, places.length));
    places.forEach((at, i) => { spots.setMatrixAt(i, scratch.matrix.makeTranslation(at.x, at.y, at.z)); });
    const box = new THREE.Box3().setFromPoints([...places]).expandByScalar(radius);
    spots.boundingBox = box;
    spots.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    return this.patches(spots, radius);
  }

  /** Running water or wine. Its waves follow the UVs of the mesh. */
  liquid(options: Parameters<typeof createPropheticWaterMaterial>[0]): THREE.MeshPhysicalMaterial {
    const material = this.own(createPropheticWaterMaterial(options));
    this.waters.add(material);
    return material;
  }

  /** A thin sheet of liquid over a floor. The alpha of its vertex colours fades its edges. */
  film(options?: Partial<Parameters<typeof createPropheticWaterMaterial>[0]>): THREE.MeshPhysicalMaterial {
    const material = this.liquid({
      mapping: 'world', scale: [1.1, 1.1], flow: [0.1, 0.22], ripple: 0.22, foam: 0.07, deepColor: '#7fa9b2', shallowColor: '#d6ecf0', clarity: 0.36,
      ...options,
    });
    material.vertexColors = true;
    const waves = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      waves.call(material, shader, renderer);
      shader.fragmentShader = swap(shader.fragmentShader, '#include <opaque_fragment>', 'diffuseColor.a *= vColor.a * opacity;\n#include <opaque_fragment>');
    };
    material.customProgramCacheKey = () => 'festival-film';
    return material;
  }

  /** A great fire, as on the altar of the app. It is made in metres, and this group is in amos. */
  bonfire(at: V3, radius: number, options: Parameters<typeof createAltarFireSystem>[1]): AnimatedEffect {
    const fire = this.own(createAltarFireSystem(radius * AMAH, { ...options, light: false }));
    fire.object.position.copy(at);
    fire.object.scale.setScalar(1 / AMAH);
    if (this.air) fire.setAtmosphere(this.air);
    this.fires.add(fire);
    return fire;
  }

  private syncSimchah(): void {
    const g = this.simchah ? this.clock.uGlow.value : 0;
    this.clock.uSimchah.value = 0.32 * g;
    this.sukkosLampGold.emissiveIntensity = 0.48 * g;
  }

  /** Toggle warm golden Simchas Beis HaShoevah shaft emissive & crowd rim glow. */
  setSimchah(active: boolean): void {
    this.simchah = active;
    this.syncSimchah();
  }

  /** Flames glow little by day and fully at night, and smoke takes the light of the sun. */
  setAtmosphere(state: AtmosphereState): void {
    this.air = state;
    this.clock.uGlow.value = 0.2 + 0.8 * state.lampGlow;
    this.syncSimchah();
    this.sky.uSunDirection.value.copy(state.sunDirection);
    this.sky.uSunRadiance.value.copy(state.sunRadiance);
    this.sky.uAmbient.value.copy(state.ambientRadiance);
    for (const fire of this.fires) fire.setAtmosphere(state);
  }

  private finish<T extends THREE.Mesh>(mesh: T, name: string, source: string, shadow: boolean): T {
    mesh.name = name;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    return tagSource(mesh, source);
  }

  update(elapsed: number): void {
    this.clock.uTime.value = elapsed;
    for (const water of this.waters) water.update(elapsed);
  }

  /**
   * While no event is open, the picture of leaves and parchment leaves the GPU. three.js sends it again when it is
   * needed. The programs of the materials stay, because to compile them again would hold up the next event.
   */
  rest(): void {
    this.card.map!.dispose();
  }

  dispose(): void {
    this.rest();
    for (const material of [this.paint, this.card, this.pool, this.sukkosLampGold, this.flame, this.contact]) material.dispose();
  }
}

/** The cast of a mesh of simple people. */
const castOf = new WeakMap<THREE.Object3D, Cast>();

/** A piece from its meshes. */
function piece(keys: readonly EventStagingKey[], meshes: readonly THREE.Object3D[], more: Pick<Piece, 'lamps' | 'unless' | 'hides' | 'surveyed' | 'update'> = {}): Piece {
  const group = new THREE.Group();
  group.name = keys.join('+');
  group.add(...meshes);
  const casts = meshes.flatMap((mesh) => castOf.get(mesh) ?? []);
  for (const { members, apart = [] } of casts) group.add(...members.map(({ root }) => root), ...apart);
  return { keys, group, ...(casts.length ? { casts } : {}), ...more };
}

/** The place of one person of a cast. It stays out of sight until the sculpt is here. */
function castRoot(name: string, source: string, { at, turn = 0, size = 1 }: Pick<Spot, 'at' | 'turn' | 'size'>): THREE.Group {
  const root = tagSource(new THREE.Group(), source);
  root.name = name;
  root.position.set(...at);
  root.rotation.y = turn;
  root.scale.setScalar(size);
  root.visible = false;
  return root;
}

/**
 * Where the hands are that hold the four kinds, in metres before the feet of the man: the Lulav is in his right hand and the Esrog in his left one
 * (Sukkah 37b). He looks to +Z, so his right hand is at -X.
 */
const FOUR_KINDS = { right: [-0.17, 1.02, 0.36, 'in'], left: [0.14, 1.02, 0.36, 'in'] } as const satisfies { right: Palm; left: Palm };

/**
 * Brings the sculpts for the casts in view. The modules and the models are asked for only when `high` or `ultra` first shows a cast. Below
 * that, until all of a cast is here, and when a file does not come, the simple people stay.
 */
function createCasting() {
  interface Entry { leave: readonly (() => void)[]; four: readonly THREE.InstancedMesh[]; on: boolean }
  let tools: { people: HeroHumanManager; heroHumanPose: () => HeroHumanPose; loadArbaMinim: (quality: QualityPreset) => Promise<ArbaMinimSculpt | null>; held: typeof FOUR_KINDS_HELD } | null = null;
  let asked = false;
  let disposed = false;
  let quality: QualityPreset = 'medium';
  let wanted: readonly Cast[] = [];
  const live = new Map<Cast, Entry>();
  let minim: ArbaMinimSculpt | null = null;
  /** The quality for which the four kinds were asked. An answer for another one comes too late. */
  let minimFor: QualityPreset | null = null;
  const [place, toPiece] = [new THREE.Matrix4(), new THREE.Matrix4()];
  const rich = (): boolean => quality === 'high' || quality === 'ultra';

  const show = (cast: Cast, entry: Entry, on: boolean): void => {
    entry.on = on;
    for (const object of cast.simple) object.visible = !on;
    for (const object of [...cast.apart ?? [], ...entry.four]) object.visible = on;
    for (const { root } of cast.members) root.visible = on;
  };
  const putDown = (entry: Entry): void => {
    for (const mesh of entry.four) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    entry.four = [];
  };
  const dropMinim = (): void => {
    for (const [cast, entry] of live) {
      if (!entry.four.length) continue;
      show(cast, entry, false);
      putDown(entry);
    }
    minim?.dispose();
    minim = minimFor = null;
  };
  const part = (cast: Cast, entry: Entry): void => {
    live.delete(cast);
    show(cast, entry, false);
    for (const leave of entry.leave) leave();
    putDown(entry);
  };
  const join = (cast: Cast, { people, heroHumanPose }: NonNullable<typeof tools>): void => {
    const leave = cast.members.map(({ root, asset, cloth, mantle, sash, scarf, shoes, right, left }) => {
      const pose = heroHumanPose();
      for (const [hand, palm] of [['right', right], ['left', left]] as const) {
        if (!palm) continue;
        pose[hand].set(palm[0], palm[1], palm[2]).divideScalar(AMAH);
        pose[`${hand}Palm`] = palm[3];
      }
      return people.register({
        root, asset, scale: 1 / AMAH, pose, ...(cloth === undefined ? {} : { cloth }), ...(mantle === undefined ? {} : { mantle }), ...(sash === undefined ? {} : { sash }), ...(scarf === undefined ? {} : { scarf }), ...(shoes === undefined ? {} : { shoes }), holdsFourKinds: !!cast.fourKinds,
      });
    });
    live.set(cast, { leave, four: [], on: false });
  };
  const handOut = (cast: Cast, entry: Entry): void => {
    if (!cast.fourKinds || !minim || entry.four.length) return;
    const box = cast.fourKinds;
    entry.four = ([['lulav', minim.lulav], ['esrog', minim.esrog]] as const).map(([name, shape]) => {
      const mesh = new THREE.InstancedMesh(shape, minim!.material, cast.members.length);
      mesh.name = `sculpted ${name}`;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.boundingBox = box.clone();
      mesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.visible = false;
      // It moves, so the engine draws its shadow with those of the people.
      mesh.userData.worldBounds = new THREE.Box3();
      cast.members[0]!.root.parent?.add(tagSource(mesh, 'mizbeach_haolah'));
      return mesh;
    });
  };
  const sync = (): void => {
    if (disposed) return;
    for (const [cast, entry] of live) if (!rich() || !wanted.includes(cast)) part(cast, entry);
    // The four kinds go as soon as nobody in view holds them, so not only when the last event is closed. So do the people.
    const wantsMinim = rich() && wanted.some(({ fourKinds }) => fourKinds);
    if (minimFor !== null && (minimFor !== quality || !wantsMinim)) dropMinim();
    if (!rich() || !wanted.length) {
      tools?.people.setQuality('medium');
      return;
    }
    if (!tools) {
      if (asked) return;
      asked = true;
      void Promise.all([import('./sculptedHumanLoader'), import('./humanFigures')]).then(([sculpts, { applySafeClothTint }]) => {
        if (disposed) return;
        tools = {
          people: sculpts.createSculptedHeroHumanManager({
            tintCloth: applySafeClothTint,
            // `applyQuality` would lay the weave of the simple cloth over the maps of the sculpt.
            onSwap: (_, sculpt) => sculpt?.traverse((mesh) => { mesh.userData.sculpted = true; }),
          }),
          heroHumanPose: sculpts.heroHumanPose, loadArbaMinim: sculpts.loadArbaMinim, held: sculpts.FOUR_KINDS_HELD,
        };
        sync();
      }).catch(() => { asked = false; });
      return;
    }
    tools.people.setQuality(quality);
    for (const cast of wanted) if (!live.has(cast)) join(cast, tools);
    if (minimFor === null && wantsMinim) {
      const own = minimFor = quality;
      void tools.loadArbaMinim(own).then((sculpt) => {
        if (disposed || minimFor !== own || minim) sculpt?.dispose();
        else minim = sculpt;
      });
    }
  };

  return {
    show(casts: readonly Cast[]): void {
      wanted = casts;
      sync();
    },
    setQuality(next: QualityPreset): void {
      if (next === quality) return;
      quality = next;
      sync();
    },
    update(elapsed: number): void {
      if (!tools || !live.size) return;
      const { people, held } = tools;
      for (const [cast, entry] of live) {
        handOut(cast, entry);
        const on = cast.members.every(({ root }) => people.isRigged(root)) && (!cast.fourKinds || entry.four.length > 0);
        if (on !== entry.on) show(cast, entry, on);
      }
      people.update(elapsed);
      for (const [{ members, fourKinds }, { on, four: [lulavim, esrogim] }] of live) {
        if (!on || !fourKinds || !lulavim || !esrogim) continue;
        // They are part of the hands: whatever the arms do, no finger goes into them and none lets go.
        lulavim.updateWorldMatrix(true, false);
        toPiece.copy(lulavim.matrixWorld).invert();
        members.forEach(({ root }, i) => {
          for (const [mesh, name, seat] of [[lulavim, 'handR', held.lulav], [esrogim, 'handL', held.esrog]] as const) {
            const hand = root.getObjectByName(name)!;
            hand.updateWorldMatrix(true, false);
            mesh.setMatrixAt(i, place.multiplyMatrices(toPiece, hand.matrixWorld).multiply(seat));
          }
        });
        for (const mesh of [lulavim, esrogim]) {
          mesh.instanceMatrix.needsUpdate = true;
          mesh.updateWorldMatrix(true, false);
          (mesh.userData.worldBounds as THREE.Box3).copy(fourKinds).applyMatrix4(mesh.matrixWorld);
        }
      }
    },
    /** Leave the graphics card while no event is open. */
    rest(): void {
      wanted = [];
      sync();
    },
    dispose(): void {
      this.rest();
      disposed = true;
      tools?.people.dispose();
      tools = null;
    },
  };
}

const tipsOf = (shape: THREE.BufferGeometry): readonly V3[] => shape.userData.tips as V3[];

/** Cloth colours in a fixed, mixed order for the active era. */
const dyeOf = (i: number): RGB => {
  const palette = dyesForEra(activeEra);
  return palette[(i * 7 + Math.floor(i / palette.length) * 5) % palette.length]!;
};
const womanDyeOf = (i: number, modern = activeEra === 'bayis_shlishi'): RGB => {
  const palette = modern ? DYES_WOMAN_MODERN : dyesForEra(activeEra);
  return palette[(i * 5 + Math.floor(i / palette.length) * 3) % palette.length]!;
};

// ---------------------------------------------------------------------------
// Sukkos
// ---------------------------------------------------------------------------

/** A tent court, where every set piece is smaller and fewer people find room. */
const isTent = (era: TempleEraId): boolean => era === 'mishkan' || era === 'shiloh' || era === 'givon';

/** The height of the earth ramp of the tent courts, `dz` amos south of the middle of the altar. `templeEras.ts` builds it. */
const tentRampAt = (dz: number): number => 3 * (1 - (dz - 2.5) / 9);

/** The lampstand at its full height of fifty amos. It is scaled for lower ones. */
const LAMPSTAND = { height: 50, armReach: 5.2, bowl: 2.15, ladderFoot: 15.5 };

function lampstandShape(): THREE.BufferGeometry {
  const { armReach, bowl } = LAMPSTAND;
  return model((m) => {
    const base: (readonly [number, number])[] = [
      [4.5, 0], [4.5, 0.7], [4.5, 0.7], [3.9, 0.9], [3.6, 1.9], [3.6, 1.9], [2.7, 2.2], [2.2, 3.3], [1.55, 4.4], [1.95, 5.2], [1.2, 6],
    ];
    const shaft: (readonly [number, number])[] = [
      [1.12, 14.4], [1.6, 15], [1.6, 15.7], [1.04, 16.3], [0.94, 23.6], [1.42, 24.2], [1.42, 24.9], [0.9, 25.5], [0.82, 32.6],
      [1.3, 33.2], [1.3, 33.9], [0.78, 34.5], [0.74, 40.6], [1.5, 41.9], [1.95, 43.6], [1.15, 44.6], [0.35, 46.4], [0, 46.6],
    ];
    const flutes = new Set([...base, ...shaft].map(([, y], i) => (y > 5.9 && y < 41 ? i : -1)));
    m.turned([...base, ...shaft], 10, { ripple: (i, a) => (flutes.has(i) ? 1 + 0.09 * Math.cos(a * 5) : 1) });
    for (const k of range(4)) {
      m.within(frame(0, 0, 0, k * EAST), () => {
        m.limb([v3(0, 41.6, 0.8), v3(0, 41.9, 2.6), v3(0, 43.2, 4.4), v3(0, 45.2, armReach), v3(0, 47.2, armReach)], [0.5, 0.42, 0.36, 0.36, 0.5], 4, WHITE);
        m.within(frame(0, 47, armReach), () => {
          m.turned([[0.5, 0], [1.25, 0.35], [1.95, 1.5], [bowl, 2.85], [bowl + 0.18, 3], [0, 2.35]], 8);
        });
      });
    }
  });
}

/** A ladder along +Y with its climbing side towards +Z. */
const ladderShape = (length: number): THREE.BufferGeometry => model((m) => {
  for (const s of [-1, 1]) m.box(s * 0.5, length / 2, 0, 0.13, length, 0.2, WOOD, 'yY');
  for (let y = 1; y < length - 0.4; y += 2.6) m.box(0, y, 0, 0.9, 0.11, 0.14, shade(WOOD, 1.15), 'xXyY');
});

/** A point on the closed way through some corners, at a distance from its start. */
class Circuit {
  private readonly points: V3[] = [];
  private readonly distance: number[] = [0];
  readonly length: number;

  constructor(corners: readonly V3[], round = 2) {
    // Cut each corner with a short curve.
    corners.forEach((corner, i) => {
      const before = corners[(i + corners.length - 1) % corners.length]!;
      const after = corners[(i + 1) % corners.length]!;
      const inward = before.clone().sub(corner);
      const onward = after.clone().sub(corner);
      const a = corner.clone().addScaledVector(inward, Math.min(0.5, round / inward.length()));
      const b = corner.clone().addScaledVector(onward, Math.min(0.5, round / onward.length()));
      for (const k of range(6)) {
        const t = k / 5;
        this.points.push(a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(corner, 2 * t * (1 - t)).addScaledVector(b, t * t));
      }
    });
    this.points.push(this.points[0]!.clone());
    for (let i = 1; i < this.points.length; i++) this.distance.push(this.distance[i - 1]! + this.points[i]!.distanceTo(this.points[i - 1]!));
    this.length = this.distance.at(-1)!;
  }

  /** The place goes to `out`. Returns the angle in which the way runs there. */
  at(distance: number, out: V3): number {
    const d = THREE.MathUtils.euclideanModulo(distance, this.length);
    let low = 0;
    let high = this.distance.length - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (this.distance[mid]! <= d) low = mid; else high = mid;
    }
    const a = this.points[low]!;
    const b = this.points[high]!;
    out.lerpVectors(a, b, (d - this.distance[low]!) / Math.max(1e-6, this.distance[high]! - this.distance[low]!));
    return heading(b.x - a.x, b.z - a.z);
  }

  bounds(height: number): THREE.Box3 {
    const box = new THREE.Box3().setFromPoints(this.points).expandByVector(v3(2, 0, 2));
    box.max.y += height;
    return box;
  }
}

/** One willow branch. It stands at the origin, leans on the altar towards -Z and bends over its top. */
function willowShape(way: readonly (readonly [y: number, z: number])[], length: number): THREE.BufferGeometry {
  // The branch is straight below and bends above, so most of the points are near its top.
  const steps = [0, 0.4, 0.66, 0.78, 0.86, 0.93, 1];
  const curve = new THREE.CatmullRomCurve3(way.map(([y, z]) => v3(0, y, z)), false, 'centripetal');
  const path = steps.map((u) => curve.getPointAt(u));
  const [u0, , u1] = ATLAS.willow;
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const sway: number[] = [];
  const index: number[] = [];
  const across = [v3(1, 0, 0), v3(0.3, 0, 1)];
  across.forEach((flat, card) => {
    path.forEach((p, i) => {
      const t = steps[i]!;
      const ahead = path[Math.min(path.length - 1, i + 1)]!.clone().sub(path[Math.max(0, i - 1)]!).normalize();
      const side = flat.clone().addScaledVector(ahead, -flat.dot(ahead)).normalize();
      const wide = 0.8 * (0.7 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.15))) * Math.min(1, length / 7);
      for (const s of [-1, 1]) {
        position.push(p.x + side.x * wide * s, p.y + side.y * wide * s, p.z + side.z * wide * s);
        // Leaves catch the light of the sky, so their normals lean up and outwards.
        const n = v3(side.x * s * 0.35, 0.62, 0.72).normalize();
        normal.push(n.x, n.y, n.z);
        uv.push(s < 0 ? u0 + 0.004 : u1 - 0.012, t * (length / 3.2) + card * 0.37);
        const light = lerp(0.72, 1.15, t);
        color.push(light, light, light);
        sway.push(card * 0.4, 0.17 * t * t * Math.min(1, length / 7));
      }
      if (i === 0) return;
      const a = card * path.length * 2 + (i - 1) * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 2));
  g.setIndex(index);
  return g;
}

/** A falling stream along a parabola from `from`, with its first direction, to the height `floor`. */
function streamShape(from: V3, push: V3, floor: number, thick: number): THREE.BufferGeometry {
  // y = y0 + vy t - 5 t²: solve for the time at which it lands.
  const fall = (push.y + Math.sqrt(push.y ** 2 + 20 * Math.max(0, from.y - floor))) / 10;
  const points = range(11).map((i) => {
    const t = (i / 10) * fall;
    return v3(from.x + push.x * t, from.y + push.y * t - 5 * t * t, from.z + push.z * t);
  });
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 10, thick, 6, false);
  // Running water grows thinner as it gains speed.
  const p = g.getAttribute('position');
  const line = points[0]!.clone();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 7) / 10;
    new THREE.CatmullRomCurve3(points).getPointAt(t, line);
    const k = lerp(1, 0.62, t) * (1 + 0.1 * Math.sin(t * 23));
    p.setXYZ(i, lerp(line.x, p.getX(i), k), lerp(line.y, p.getY(i), k), lerp(line.z, p.getZ(i), k));
  }
  // The length comes second in the UVs, and the water runs along it.
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
  g.computeVertexNormals();
  return g;
}

const SEFEL = { radius: 0.74, height: 1.02, surface: 0.86 };

/** A silver bowl for the libation, with a spout at its foot towards +Z. Sukkah 4:9. */
function drawSefel(m: Model, spout: number): void {
  const { radius: r, height: h } = SEFEL;
  m.inMetal(() => {
    m.turned([
      [0.42, 0], [0.42, 0.07], [0.42, 0.07], [0.2, 0.14], [0.2, 0.22], [0.52, 0.34], [0.72, 0.6], [r - 0.02, 0.84], [r + 0.04, h], [r + 0.02, h + 0.03],
      [r - 0.05, h], [r - 0.09, 0.8], [0.4, 0.42], [0, 0.4],
    ], 14, {
      color: (i, a) => shade(SILVER, i > 9 ? 0.86 : 0.96 + 0.06 * Math.sin(a * 8 + i)),
      ripple: (i, a) => (i > 5 && i < 8 ? 1 + 0.012 * Math.cos(a * 8) : 1),
    });
    m.limb([v3(0, 0.46, 0.5), v3(0, 0.44, 0.78), v3(0, 0.36, 0.98)], [spout + 0.05, spout + 0.02, spout], 8, SILVER);
  });
}

/** The golden flask of three log. Its mouth is along +Y from the origin. */
function drawFlask(m: Model): void {
  m.inMetal(() => m.turned([
    [0, -0.46], [0.14, -0.44], [0.25, -0.3], [0.27, -0.16], [0.2, 0], [0.075, 0.12], [0.06, 0.3], [0.1, 0.36], [0.085, 0.36], [0.04, 0.3],
  ], 12, { color: GOLD }));
}

/** The golden barrel of Shabbos, about 1.8 amos high, standing on its base. Its mouth is open, and the water stands in it. Sukkah 4:10. */
function drawBarrel(m: Model): void {
  m.inMetal(() => m.turned([
    [0, 0], [0.5, 0], [0.54, 0.07], [0.63, 0.32], [0.7, 0.68], [0.72, 1], [0.68, 1.34], [0.6, 1.62], [0.56, 1.74], [0.63, 1.78], [0.63, 1.84],
    // Inside, down to the water.
    [0.5, 1.84], [0.5, 1.56], [0, 1.56],
  ], 16, { color: (i) => (i >= 12 ? linear(0x7fb4bd) : GOLD) }));
  // Two bands of gold round it.
  for (const h of [0.5, 1.2]) {
    m.inMetal(() => m.turned([[0.665, h], [0.7, h + 0.02], [0.7, h + 0.1], [0.665, h + 0.12]], 16, { color: shade(GOLD, 1.12) }));
  }
}

/** A golden ladle with the bowl at the foot. The frame has its +Y along the handle, and the hand holds it at the origin. */
function drawLadle(m: Model): void {
  m.inMetal(() => {
    m.limb([v3(0, 0.1, 0), v3(0, -0.6, 0.01), v3(0, -0.96, 0.04)], [0.03, 0.026, 0.024], 6, GOLD);
    m.turned([[0, -1.1], [0.07, -1.1], [0.14, -1.05], [0.17, -0.97], [0.15, -0.92], [0.13, -0.95], [0.1, -1.02], [0, -1.04]], 10, { color: GOLD });
  });
}

/**
 * "He filled a golden flask of three log from the Shiloach" (Sukkah 4:9). The people stand on the stone that the city and the
 * tunnel draw there, in world metres, so the piece does not grow with the amah. Bayis Rishon and Ezra have the pool behind the
 * dam, and he draws from the channel that feeds it. Bayis Sheni has the great pool. The city does not build that one again in
 * Bayis Shlishi, so its steps, its court, its water and the foot of the Stepped Road come from here.
 */
function drawFromShiloach(kit: Kit, era: TempleEraId, site: FestivalSite): Piece {
  const great = era === 'bayis_sheni' || era === 'bayis_shlishi';
  const { x0, x1, z0, z1, rim, water: level, floor: bed, coping } = SHILOACH_POOL;
  /** The stone under a place, or else the ground as it is drawn, in its fine or its coarse form. */
  const floor = (x: number, z: number, coarse = false): number =>
    (great ? pilgrimageFloor(x, z) : null) ?? shiloachLanding(x, z, great ? 'bayis_sheni' : era)
    ?? Math.max(great ? -Infinity : earlyBasinHeight(x, z), drawnTerrainHeightAt(x, z, coarse));
  const amos = (x: number, z: number): Vec3 => [x / AMAH, floor(x, z) / AMAH, z / AMAH];
  const [kx, kz] = [site.shiloach[0] * AMAH, site.shiloach[2] * AMAH];
  /** How far the middle of a water step lies from the edge of the pool, and how wide the step is. */
  const treads = SHILOACH_STEPS.map(({ run }, i) => ({
    run, middle: SHILOACH_STEPS.slice(0, i).reduce((sum, step) => sum + step.run, COPING_INSIDE) + run / 2,
  }));
  const west = (step: number): number => x0 + treads[step]!.middle;

  const { man, woman, child, praying, hooded } = people(kit, townPlace(era));
  const elder = elderWithStaff(kit);
  const near: readonly (readonly [shape: THREE.BufferGeometry, x: number, z: number, size?: number])[] = great
    ? [[man, west(12), kz - 1.7], [elder, west(9) - 0.4, kz + 1.9], [praying, west(9) + 0.3, kz - 3.3], [woman, west(9) + 0.3, kz + 3.9, 0.94], [child, west(12), kz + 2.8, 0.62]]
    : [[man, kx + 0.4, kz - 2.6], [elder, kx - 2.7, kz - 1.3], [praying, kx - 4.6, kz - 2.9], [woman, kx - 5.4, kz - 0.7, 0.94], [child, kx - 4.3, kz + 0.1, 0.62]];
  const guests = kit.still('people at the pool', 'har_habayis',
    near.map(([shape, x, z, size = 1], i): Part => ({ shape, at: amos(x, z), turn: heading(kx - x, kz - z), size, color: dyeOf(i + 1) })));

  // "And the people go up with him." The six nearest go round on level stone, or on the even slope to the dam: up on the left
  // side of the way, and down on its right side.
  const loop: readonly (readonly [x: number, z: number])[] = great
    ? [[x0 - 1.7, kz - 1.6], [x0 - 1.7, 818.4], [x0 - 8.3, 818.4], [x0 - 8.3, 816.6], [x0 - 0.1, 816.6], [x0 - 0.1, kz - 1.6]]
    : [[SHILOACH_INLET.x + 3.2, 839], [SHILOACH_INLET.x + 3.2, 812], [SHILOACH_INLET.x + 4.8, 812], [SHILOACH_INLET.x + 4.8, 839]];
  const way = loop.map(([x, z]) => ({ at: amos(x, z) }));
  const men = kit.living([
    // Priestly garments are not worn outside the Mikdash (Yoma 69a).
    { role: 'israelite', action: 'draw_water', at: site.shiloach, yaw: great ? EAST + 0.12 : WEST - 0.12, seed: 21, name: 'the Kohen with the golden flask', source: 'har_habayis' },
    ...range(6).map((i): Living => ({
      role: i === 1 ? 'levi' : 'israelite', action: 'stand', way, closed: true, speed: 0.8, phase: 9, behind: i * 1.45, seed: 31 + i, detail: 0.025, name: `one who goes up ${i + 1}`, source: 'har_habayis',
    })),
  ]);

  /** Not in the channel, in the way of those who go up, or on top of someone who stands there already. */
  const taken = (x: number, z: number): boolean => Math.abs(x - SHILOACH_INLET.x) < INLET_HALF + INLET_WALK + 0.6
    || Math.hypot(x - kx, z - kz) < 1.6 || near.some(([, px, pz]) => Math.hypot(x - px, z - pz) < 0.85)
    || (great ? x < x0 + 0.7 && z < kz - 0.8 : Math.abs(x - SHILOACH_INLET.x - 4) < 1.7)
    || (era === 'bayis_sheni' && POOLSIDE.some(([px, pz]) => Math.hypot(x - px, z - pz) < 0.9));
  const places: Vec3[] = [];
  const box = great ? [x0 - 2.5, x0 + 36, z0 - 2.5, z0 + 42] as const : [-115.5, -66, 816, 841.2] as const;
  for (let [x, z] of scatter(19, 600, box, 0.74, taken)) {
    if (great) {
      // Each one on the middle of a narrow step or clear of the edge of a wide one, and nobody below the last dry step or in the
      // corner where two flights meet.
      const [a, b] = [x - x0, z - z0];
      const into = Math.min(a, b);
      const step = treads.find(({ run, middle }) => Math.abs(into - middle) <= run / 2);
      if (step ? step === treads.at(-1) || Math.abs(a - b) < 0.6 : into > COPING_INSIDE - 0.25) continue;
      if (step) {
        const free = Math.max(0, step.run / 2 - 0.25);
        const move = THREE.MathUtils.clamp(into, step.middle - free, step.middle + free) - into;
        if (a < b) x += move;
        else z += move;
      }
    }
    places.push(amos(x, z));
    if (places.length === 152) break;
  }
  const pilgrims = multitude(kit, 'har_habayis', places, site.shiloach, 'families', 14, 'pilgrims by the pool', undefined, undefined, townPlace(era));

  // Those who went before them are already on the way to the Mount: on the Stepped Road, or up the slope beside the tunnel.
  const points = great ? [[x0 - 7, 817.4], ...PILGRIMAGE_PATH.slice(1, 4), [-145, 762]] as const : [[-92, 815], [-85, 811], [-81, 806], [-80.5, 800], [-78, 791], [-75.5, 780], [-75.4, 770], [-75.2, 762]] as const;
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const length = curve.getLength();
  // On the road the height comes from its courses. On the ground it comes from here, so there the points lie close together.
  const parts = Math.round(length * (great ? 2 : 10));
  const trail = curve.getSpacedPoints(parts);
  /** The four files keep to the right half of the road. Each holds the height of the ground at the points of the trail. */
  const filesOn = (coarse: boolean) => [-1.2, -0.4, 0.4, 1.2].map((side) => {
    const line = trail.map((point, i) => {
      const along = trail[Math.min(parts, i + 1)]!.clone().sub(trail[Math.max(0, i - 1)]!).normalize();
      return point.clone().addScaledVector(v3(-along.z, 0, along.x), side + (great ? 1.5 : 0));
    });
    for (const point of line) point.y = floor(point.x, point.z, coarse);
    return line;
  });
  const fine = filesOn(false);
  const rough = great ? fine : filesOn(true);
  const crowd = kit.many('people who go up', 'har_habayis', hooded, range(88).map((i) => ({ at: amos(trail[0]!.x, trail[0]!.z), color: dyeOf(i + 4) })), {
    reach: new THREE.Box3().setFromPoints(fine.flat()).applyMatrix4(new THREE.Matrix4().makeScale(1 / AMAH, 1 / AMAH, 1 / AMAH)).expandByScalar(5),
  });
  const climber = { at: [0, 0, 0] as [number, number, number], turn: 0, size: 1 };

  const restored: THREE.Object3D[] = [];
  if (era === 'bayis_shlishi') {
    const block = (left: number, right: number, foot: number, top: number, north: number, south: number): THREE.BufferGeometry =>
      new THREE.BoxGeometry((right - left) / AMAH, (top - foot) / AMAH, (south - north) / AMAH)
        .translate((left + right) / 2 / AMAH, (foot + top) / 2 / AMAH, (north + south) / 2 / AMAH);
    // The channel of this era goes down through the northern steps, with a walk on each side of it.
    const course = (inset: number, run: number, y: number): THREE.BufferGeometry[] =>
      poolCourse(inset, run, INLET_HALF + INLET_WALK).map(([a, b, c, d]) => block(a, b, bed, y, c, d));
    const runnel = [-1, 1].map((side) => SHILOACH_INLET.x + side * (INLET_HALF + INLET_WALK));
    const last = treads.at(-1)!;
    const inside = last.middle + last.run / 2;
    // The courses of the road, mitred at its bends as in the city of Bayis Sheni, up to where the people go out of sight.
    const road = pilgrimageTreads().filter(({ mz }) => mz > ROAD_FOOT_Z).map(({ mx, mz, yaw, len, y, half, start, end }) => {
      const course = new THREE.BoxGeometry(len, 12, 2 * half);
      const at = course.getAttribute('position');
      for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) + at.getZ(i) * (at.getX(i) < 0 ? start : end));
      course.computeVertexNormals();
      return course.rotateY(yaw).translate(mx, y - 6, mz).scale(1 / AMAH, 1 / AMAH, 1 / AMAH);
    });
    restored.push(kit.solid('pool of the Shiloach', 'shiloach_pilgrimage', 'jerusalemLimestone', [
      ...road,
      // Under the channel the foundation starts 1 cm farther in, so that it does not lie in the plane of its first step.
      ...[[x0 - coping, runnel[0], 0], [runnel[0], runnel[1], 0.01], [runnel[1], x1 + coping, 0]].map(([a, b, back]) => block(a!, b!, SHILOACH_FOOT, bed, z0 - coping + back!, z1 + coping)),
      ...course(-coping, coping + COPING_INSIDE, rim),
      ...SHILOACH_STEPS.flatMap(({ y, run }, i) => course(treads[i]!.middle - run / 2, run, y)),
      ...COURT_SLABS.map(([a, b, c, d]) => block(a, b, SHILOACH_FOOT, rim, c, d)),
    ]));
    const clear = kit.liquid({ mapping: 'world', scale: [0.55, 0.55], flow: [0.12, 0.05], ripple: 0.32, foam: 0.03, deepColor: '#0d4f5a', shallowColor: '#5fb0b4', clarity: 0.84 });
    const surface = new THREE.Mesh(kit.own(new THREE.PlaneGeometry((x1 - x0 - 2 * inside) / AMAH, (z1 - z0 - 2 * inside) / AMAH)
      .rotateX(-Math.PI / 2).translate((x0 + x1) / 2 / AMAH, level / AMAH, (z0 + z1) / 2 / AMAH)), clear);
    surface.name = 'water of the Shiloach';
    surface.renderOrder = 4;
    restored.push(surface);
  }

  return piece(['sukkos_shiloach'], [...restored, guests, ...pilgrims, men.group, crowd], {
    surveyed: true,
    update: (t) => {
      men.update(t);
      const files = isGroundCoarse() ? rough : fine;
      for (let i = 0; i < crowd.count; i++) {
        const share = (Math.floor(i / 4) / 22 + (i % 4) * 0.013 + t / 52) % 1;
        const file = files[i % 4]!;
        const at = Math.min(share * parts, parts - 1e-3);
        const [a, b] = [file[Math.floor(at)]!, file[Math.floor(at) + 1]!];
        const [x, z] = [lerp(a.x, b.x, at % 1), lerp(a.z, b.z, at % 1)];
        // The courses of the road are level, so the height on them comes from the course that he is on.
        const y = (great ? floor(x, z) : lerp(a.y, b.y, at % 1)) + 0.03 * Math.abs(Math.sin(t * 2.9 + i * 1.7));
        [climber.at[0], climber.at[1], climber.at[2]] = [x / AMAH, y / AMAH, z / AMAH];
        climber.turn = heading(b.x - a.x, b.z - a.z);
        // They come into view behind the last of the men, and go out of it farther up.
        climber.size = (0.95 + (i % 3) * 0.04) * smoothstep(share, 0, 0.03) * (1 - smoothstep(share, 0.97, 1)) + 1e-3;
        crowd.setMatrixAt(i, spotMatrix(climber, scratch.matrix));
      }
      crowd.instanceMatrix.needsUpdate = true;
    },
  });
}

function buildSukkos(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  if (!isFestivalStagedInEra('sukkos', era)) return [];
  const { lampstands, gathering, altar, eastGate } = site;
  const tent = isTent(era);
  const pieces: Piece[] = [];
  const scale = lampstands.height / LAMPSTAND.height;

  // --- The lampstands -------------------------------------------------------
  {
    const shape = kit.shape('lampstand', () => kit.dress('pureGold', [lampstandShape()]));
    const stands = kit.many('lampstands', 'sheni_ezras_nashim', shape, lampstands.at.map((at) => ({ at, size: scale })), { material: kit.sukkosLampGold });

    const foot = LAMPSTAND.ladderFoot * scale;
    const head = (LAMPSTAND.armReach + LAMPSTAND.bowl + 0.2) * scale;
    const rise = (LAMPSTAND.height + 0.3) * scale;
    const length = Math.hypot(foot - head, rise);
    const ladders: Spot[] = [];
    const boys: Spot[] = [];
    const fires: { at: V3; size: number; broad: number; glow: number }[] = [];
    const boySize = tent ? 0.8 : 0.9;
    for (const [n, stand] of lampstands.at.entries()) {
      for (const k of range(4)) {
        const turn = k * EAST;
        const out = v3(Math.sin(turn), 0, Math.cos(turn));
        const low = toV3(stand).addScaledVector(out, foot);
        const high = toV3(stand).addScaledVector(out, head).add(v3(0, rise, 0));
        const up = high.clone().sub(low).normalize();
        const side = new THREE.Vector3().crossVectors(UP, out).normalize();
        const front = new THREE.Vector3().crossVectors(side, up);
        const wide = new THREE.Matrix4().makeScale(tent ? 0.7 : 1, 1, tent ? 0.7 : 1);
        ladders.push({ at: [0, 0, 0], matrix: new THREE.Matrix4().makeBasis(side, up, front).setPosition(low).multiply(wide) });
        // The boys do not all stand on the same rung.
        const step = low.clone().addScaledVector(up, length - 3.05 * boySize - ((n * 3 + k * 5) % 4) * 0.12).addScaledVector(front, 0.34);
        boys.push({ at: step.toArray(), turn: turn + Math.PI, size: boySize });
        const bowl = toV3(stand).addScaledVector(out, LAMPSTAND.armReach * scale);
        for (const j of range(3)) {
          const a = j * (TAU / 3) + turn;
          const size = Math.max(0.75, 4.4 * scale) * [1, 0.82, 0.7][j]!;
          fires.push({ at: bowl.clone().add(v3(Math.sin(a) * 0.85 * scale, 49.4 * scale, Math.cos(a) * 0.85 * scale)), size, broad: 1.5, glow: j ? 0 : 1 });
        }
      }
    }
    const ladder = kit.shape(`ladder:${length.toFixed(1)}`, () => ladderShape(length));
    const cut = tent ? 'far' : 'tiny';
    const boy = kit.figure('oil', cut, { ...KOHEN, beard: 0 }, { right: [-0.3, 3.5, 0.72], left: [0.5, 3.05, 0.5], lean: 0.1, nod: 0.1 }, (m, { right }) => {
      m.within(frame(right.x, right.y + 0.1, right.z + 0.05, 0, 1.15), () => drawJug(m, cut, linear(0x9a5a38), 0.8));
    });
    const glow = kit.flames(fires, 3);
    // Single-draw-call GPU-animated rising sparks & embers from all 16 oil bowls (0 CPU per-frame cost).
    const embersPerBowl = 16;
    const bowlCenters: V3[] = [];
    for (const stand of lampstands.at) {
      for (const k of range(4)) {
        const turn = k * EAST;
        const out = v3(Math.sin(turn), 0, Math.cos(turn));
        bowlCenters.push(toV3(stand).addScaledVector(out, LAMPSTAND.armReach * scale).add(v3(0, 50.2 * scale, 0)));
      }
    }
    const emberCount = bowlCenters.length * embersPerBowl;
    const emberData = new Float32Array(emberCount * 3);
    const emberGeo = kit.own(new THREE.PlaneGeometry(1, 1));
    emberGeo.setAttribute('aFlame', new THREE.InstancedBufferAttribute(emberData, 3));
    const embers = kit.own(new THREE.InstancedMesh(emberGeo, kit.flame, emberCount));
    embers.name = 'festival-lampstand-embers';
    embers.castShadow = false;
    embers.receiveShadow = false;
    embers.renderOrder = 23;
    embers.frustumCulled = false;
    const emberMat = new THREE.Matrix4();
    let eIdx = 0;
    for (let b = 0; b < bowlCenters.length; b++) {
      const c = bowlCenters[b]!;
      for (let j = 0; j < embersPerBowl; j++) {
        const h1 = ((b * 37 + j * 17 + 11) * 0.6180339887) % 1;
        const h2 = ((b * 53 + j * 29 + 7) * 0.7548776662) % 1;
        const h3 = ((b * 71 + j * 43 + 3) * 0.5698402909) % 1;
        emberData.set([
          h1,
          0.75 + h2 * 1.95,
          -(8.5 + h3 * 12.5),
        ], eIdx * 3);
        emberMat.makeScale(scale, scale, scale).setPosition(c.x, c.y, c.z);
        embers.setMatrixAt(eIdx, emberMat);
        eIdx++;
      }
    }
    embers.instanceMatrix.needsUpdate = true;
    tagSource(embers, 'sheni_ezras_nashim');

    // 1-call InstancedMesh (warm golden radial floor-light pools beneath the 4 lampstands, central dance floor & Nikanor approach).
    const poolSpecs: readonly { at: Vec3; radius: number; strength: number; seed: number }[] = [
      ...lampstands.at.map((at, i) => ({
        at: [at[0], at[1] + 0.06, at[2]] as const,
        radius: 42 * scale,
        strength: 0.28,
        seed: i + 1,
      })),
      { at: [gathering[0], gathering[1] + 0.05, gathering[2]] as const, radius: 54 * scale, strength: 0.19, seed: 7 },
      ...((era === 'bayis_sheni' || era === 'bayis_sheni_ezra')
        ? [{ at: [42, gathering[1] + 0.07, 0] as const, radius: 34 * scale, strength: 0.20, seed: 11 }]
        : []),
    ];
    const poolGeo = kit.own(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
    poolGeo.setAttribute('aPool', new THREE.InstancedBufferAttribute(
      new Float32Array(poolSpecs.flatMap(({ seed, strength }) => [seed * 0.17, seed * 0.29, strength])),
      3,
    ));
    const pools = kit.own(new THREE.InstancedMesh(poolGeo, kit.pool, poolSpecs.length));
    pools.name = 'festival-lampstand-pools';
    pools.castShadow = false;
    pools.receiveShadow = false;
    pools.renderOrder = 3;
    pools.frustumCulled = false;
    const poolMat = new THREE.Matrix4();
    for (let i = 0; i < poolSpecs.length; i++) {
      const { at, radius } = poolSpecs[i]!;
      poolMat.makeScale(radius, 1, radius).setPosition(at[0], at[1], at[2]);
      pools.setMatrixAt(i, poolMat);
    }
    pools.instanceMatrix.needsUpdate = true;
    tagSource(pools, 'sheni_ezras_nashim');
    pieces.push(piece(['sukkos_lampstands'], [
      stands, kit.many('ladders', 'sheni_ezras_nashim', ladder, ladders), kit.many('young Kohanim', 'sheni_ezras_nashim', boy, boys, { shadow: false }), glow.mesh, embers, pools,
    ], {
      lamps: lampstands.at.map((at, i) => ({ at: v3(at[0], at[1] + 51 * scale, at[2]), color: 0xffa14a, power: 46 * scale ** 1.25, seed: i + 1 })),
    }));
  }

  // --- The dancers ----------------------------------------------------------
  {
    // In the House of the future the stream runs through this court, so they dance beside it.
    // In the Mishkan they keep clear of the Kohen at the ash heap, on the west.
    const [dx, dz] = era === 'bayis_shlishi' ? [-2, -4.2] : [tent ? 0.8 : 0, 0];
    const [x, y, z] = [gathering[0] + dx, gathering[1], gathering[2] + dz];
    const ring = tent ? 3.1 : era === 'bayis_shlishi' ? 5.8 : 6.4;
    const spectators = fill(outerCourt(era), 7, tent ? 158 : era === 'bayis_shlishi' ? 2170 : 1770, 1.46, (px, pz) => {
      if ((px - x) ** 2 + (pz - z) ** 2 < (ring + 3.5) ** 2) return true;
      if (Math.abs(px - eastGate[0]) < 5 && Math.abs(pz - eastGate[2]) < 4) return true;
      // Four ladders run out from each lampstand along the compass axes.
      return lampstands.at.some(([sx, , sz]) => {
        const dx = Math.abs(px - sx), dz = Math.abs(pz - sz);
        return Math.min(dx, dz) < 2 && Math.max(dx, dz) < LAMPSTAND.ladderFoot * scale + 2;
      });
    });
    const focus: Vec3 = [x, y, z];
    pieces.push(piece(['sukkos_lampstands'], [
      ...multitude(kit, courtSource(era), spectators, focus, 'men', 24, 'celebrants'),
      ...galleries(kit, era, focus),
    ]));
    pieces.push(piece(['sukkos_altar'], congregation(kit, era, altar.center, 980, 9), { unless: ['sukkos_lampstands'] }));
    const count = 5;
    const speed = 0.55;
    const lap = (TAU * ring * AMAH) / speed;
    const round = range(24).map((i) => ({ at: [x + Math.sin((i / 24) * TAU) * ring, y, z + Math.cos((i / 24) * TAU) * ring] as const }));
    const dancers = kit.living([
      // Eight torches in the air, "and one did not touch another". Sukkah 53a.
      { role: 'israelite', action: 'juggle_torches', count: 8, at: [x, y, z], yaw: EAST, seed: 6, detail: 0.03, name: 'the one with eight torches', source: 'sheni_ezras_nashim' },
      // "Pious men and men of good deeds dance before them with the torches in their hands." Sukkah 5:4.
      ...range(count).map((i): Living => ({
        role: 'israelite', action: 'juggle_torches', count: 4, way: round, closed: true, speed, phase: (i * lap) / count, seed: 11 + i * 3, detail: 0.04, name: `dancer ${i + 1}`, source: 'sheni_ezras_nashim',
      })),
    ]);
    // Subtle diffuse-modulated warm firelight bounce on torch-dancer garments (zero extra PointLights; avoids flat emissive washout).
    const warmDancerMats = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
    dancers.group.traverse((obj) => {
      if (!(obj instanceof THREE.SkinnedMesh) || obj.name !== 'body') return;
      if (!(obj.material instanceof THREE.MeshStandardMaterial)) return;
      let lifted = warmDancerMats.get(obj.material);
      if (!lifted) {
        lifted = kit.own(obj.material.clone());
        const baseCompile = obj.material.onBeforeCompile;
        lifted.color.multiplyScalar(1.18);
        lifted.onBeforeCompile = (shader, renderer) => {
          baseCompile.call(lifted!, shader, renderer);
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            /* glsl */ `#include <emissivemap_fragment>
              {
                vec3 tbDN = normalize(vNormal);
                float tbDRim = pow(1.0 - clamp(abs(dot(tbDN, normalize(vViewPosition))), 0.0, 1.0), 2.0);
                float tbDUp = clamp(tbDN.y * 0.5 + 0.5, 0.0, 1.0);
                totalEmissiveRadiance += diffuseColor.rgb * vec3(0.95, 0.56, 0.22) * (0.12 + 0.34 * tbDUp + 0.42 * tbDRim);
              }`,
          );
        };
        lifted.customProgramCacheKey = () => 'sukkos-warm-cloth';
        lifted.userData.tsl = { kind: 'sukkos-warm-cloth' };
        warmDancerMats.set(obj.material, lifted);
      }
      obj.material = lifted;
    });
    pieces.push(piece(['sukkos_dancers'], [dancers.group], { update: (t) => dancers.update(t) }));
  }

  // --- The Levi'im ----------------------------------------------------------
  {
    const holdLyre = (m: Model, tier: Tier): void => { m.within(frame(0.16, 1.72, 0.55, 0.25, -0.12), () => drawLyre(m, tier)); };
    const holdHarp = (m: Model, tier: Tier): void => { m.within(frame(0.12, 1.12, 0.34, 0, 0.06), () => drawHarp(m, tier)); };
    const players: readonly THREE.BufferGeometry[] = [
      kit.figure('lyre', 'far', LEVI, { left: [0.42, 2.0, 0.5], right: [-0.12, 2.25, 0.72], nod: 0.15 }, (m) => holdLyre(m, 'far')),
      kit.figure('harp', 'far', LEVI, { left: [0.34, 2.3, 0.72], right: [-0.28, 2.1, 0.75], turn: 0.2 }, (m) => holdHarp(m, 'far')),
      kit.figure('cymbals', 'far', LEVI, { left: [0.36, 2.3, 0.72], right: [-0.36, 2.3, 0.72] }, (m, { right, left }) => {
        for (const [hand, s] of [[right, 1], [left, -1]] as const) {
          m.inMetal(() => m.within(along(hand.clone().add(v3(s * 0.08, 0.05, 0.05)), v3(s, 0, 0.1)), () => m.turned([[0.32, 0], [0.12, 0.02], [0, 0.1]], 8, { color: BRONZE })));
        }
      }),
      kit.figure('flute', 'far', LEVI, { left: [0.1, 2.45, 0.75], right: [-0.1, 2.3, 0.85] }, (m, { mouth }) => {
        m.take(LEATHER);
        for (const s of [-1, 1]) m.limb([mouth, mouth.clone().add(v3(s * 0.14, -0.72, 0.62))], [0.03, 0.045], 3, linear(0x9a6a3a));
      }),
    ];
    const spots: (readonly [number, number, number, number])[] = [];
    if (tent) {
      for (const k of range(8)) {
        const z = (k - 3.5) * 1.9;
        spots.push([gathering[0] + 6.4 - Math.abs(z) * 0.12, gathering[1], z, WEST + z * 0.03]);
      }
    } else if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') {
      // Both Second Temples have the fifteen round steps of Nikanor (Middos 2:5). Levi'im already stand on the flanks of the round steps. These fill the middle and the floor before them.
      const step = (i: number, a: number): void => {
        const r = 6 + 0.5 * (15 - i) - 0.27;
        spots.push([28 + Math.cos(a) * r, 6 + 0.5 * i + 0.04, Math.sin(a) * r, EAST - a]);
      };
      for (const a of [-0.27, 0.27]) step(3, a);
      for (const a of [-0.15, 0.15]) step(7, a);
      for (const a of [-0.36, 0.36]) step(10, a);
      for (const a of [-0.9, -0.55, 0.55, 0.9]) step(0, a);
    } else if (era === 'bayis_rishon') {
      for (const k of range(10)) {
        const side = k % 2 ? 1 : -1;
        const z = side * (5.6 + (k >> 1) * 1.9);
        spots.push([32.4 + Math.abs(z) * 0.12 + ((k >> 1) % 2) * 1.5, 0.03, z, EAST - z * 0.025]);
      }
    } else {
      const gate = INNER_GATES.find((gate) => gate.side === 'east')!;
      for (const [i, zs] of [[2, [-3.9, -1.4, 1]], [5, [-4, -1.5, 1]]] as const) {
        const step = gate.steps[i - 1]!;
        for (const z of zs) spots.push([(step.x[0] + step.x[1]) / 2, step.y[1], z, EAST]);
      }
      if (shittos.ezrasNashim) {
        // The curved treads are only 0.62 wide. Keep both feet and the instruments
        // on the broad upper landing, between the straight flight and the first riser.
        const landing = NASHIM_STEPS.treads[0]!;
        const x = EZRAS_NASHIM_THIRD.x[0] + 4.5;
        for (const z of [-9, -6.6, 6.6, 9]) spots.push([x, landing.top, z, EAST - z * 0.03]);
      } else {
        for (const z of [-11.6, -9, 9, 11.6]) spots.push([110.6, 0, z, EAST - z * 0.03]);
      }
    }
    // No trumpet in this row. "The sons of Aharon, the Kohanim, shall blow the trumpets" (Bamidbar 10:8). The printed Mishnah (Sukkah 5:4) lists trumpets here, and the Rambam's version (Lulav 8:13) does not. The two Kohanim at the eastern gate below blow them.
    const order = [0, 1, 2, 0, 3, 0, 1, 0, 1, 2, 3, 0];
    const source = tent ? 'musical_instruments' : 'sheni_nikanor_fifteen_steps';
    const leviim = spots.map(([x, y, z, turn], i) => ({ part: order[i % order.length]!, at: [x, y, z] as const, turn }));
    // Those with a lyre or a harp who stand nearest to the lens become sculpts. Their instruments stay, in a mesh of their own.
    const nearest = leviim.filter(({ part }) => part < 2).sort((a, b) => kit.viewDistance([...a.at]) - kit.viewDistance([...b.at])).slice(0, SCULPTED_OF_CROWD);
    const simple = kit.still('Leviim at night, nearest', source, nearest.map(({ part, at, turn }) => ({ shape: players[part]!, at, turn })));
    const alone = [kit.shape('lyre alone', () => model((m) => holdLyre(m, 'near'))), kit.shape('harp alone', () => model((m) => holdHarp(m, 'near')))] as const;
    const instruments = kit.still('instruments of the sculpted Leviim', source, nearest.map(({ part, at, turn }) => ({ shape: alone[part]!, at, turn })));
    instruments.visible = false;
    castOf.set(simple, {
      simple: [simple], apart: [instruments],
      members: nearest.map(({ part, at, turn }, i) => ({
        root: castRoot(`Levi ${i + 1} with a ${part ? 'harp' : 'lyre'}`, source, { at, turn }), asset: 'hero_levi_sculpt',
        ...(part ? { right: [-0.04, 1.02, 0.4, 'in'], left: [0.16, 1.1, 0.36, 'in'] } : { right: [-0.035, 1.04, 0.35, 'in'], left: [0.2, 0.97, 0.27, 'in'] }) as { right: Palm; left: Palm },
      })),
    });
    pieces.push(piece(['sukkos_musicians'], [
      kit.still('Leviim at night', source, leviim.filter((one) => !nearest.includes(one)).map(({ part, at, turn }) => ({ shape: players[part]!, at, turn }))), simple,
    ]));
  }

  // --- The two trumpets at the eastern gate ----------------------------------
  {
    const blower = kit.figure('chatzotzros', 'close', KOHEN, { right: [-0.1, 2.98, 0.95], left: [0.12, 2.9, 0.66], nod: -0.08 }, (m, { mouth }) => {
      drawTrumpet(m, mouth, v3(0, 0.13, 1), 'close', 1.5);
    });
    const [x, y, z] = eastGate;
    pieces.push(piece(['sukkos_trumpeters'], [
      kit.still('two Kohanim with trumpets', 'avodah_chatzotzros', [-1, 1].map((s) => ({ shape: blower, at: [x, y, z + s * 1.35] as const, turn: WEST + s * 0.06 }))),
    ]));
  }

  // --- The pool of the Shiloach -----------------------------------------------
  if (!tent) pieces.push(drawFromShiloach(kit, era, site));
  else {
    const [x, w, z] = site.shiloach;
    const [hx, hz, rim] = [4.2, 2.7, 1.8];
    const top = w + 0.35;
    const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
      new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate(x + (x0 + x1) / 2, w + (y0 + y1) / 2, z + (z0 + z1) / 2);
    const foot = -1.2;
    /** A step all round the water, between two distances from its edge. */
    const ring = (a: number, b: number, y: number): THREE.BufferGeometry[] => [
      slab(-hx - b, hx + b, foot, y, -hz - b, -hz - a), slab(-hx - b, hx + b, foot, y, hz + a, hz + b),
      slab(-hx - b, -hx - a, foot, y, -hz - a, hz + a), slab(hx + a, hx + b, foot, y, -hz - a, hz + a),
    ];
    const west = -hx - rim;
    const stones = kit.solid('pool of the Shiloach', 'jerusalem_limestone', 'jerusalemLimestone', [
      ...ring(0, rim, 0.35), ...ring(rim, rim + 0.8, -0.05), ...ring(rim + 0.8, rim + 1.6, -0.42),
      // Two steps go down into the water on the east.
      slab(hx - 1, hx, foot, 0.06, -hz, hz), slab(hx - 2, hx - 1, foot, -0.22, -hz, hz),
      // A stone at the height of the water, on the north. The one who draws stands on it.
      slab(-1.2, 0.8, foot, 0.02, -hz, -hz + 1),
      // The mouth of the channel that brings the water, in the west.
      slab(west, west + 1.2, 0.35, 4.2, -2.6, -0.8), slab(west, west + 1.2, 0.35, 4.2, 0.8, 2.6), slab(west, west + 1.2, 2.6, 4.2, -0.8, 0.8), slab(west, west + 0.3, 0.35, 2.6, -0.8, 0.8),
      slab(west + 1.2, -hx + 0.1, 0.35, 0.7, -0.75, -0.45), slab(west + 1.2, -hx + 0.1, 0.35, 0.7, 0.45, 0.75),
    ]);

    const clear = kit.liquid({ mapping: 'world', scale: [0.55, 0.55], flow: [0.12, 0.05], ripple: 0.32, foam: 0.03, deepColor: '#0d4f5a', shallowColor: '#5fb0b4', clarity: 0.84 });
    const water = new THREE.Mesh(kit.own(mergeGeometries([
      new THREE.PlaneGeometry(hx * 2, hz * 2).rotateX(-Math.PI / 2).translate(x, w, z).toNonIndexed(),
      new THREE.PlaneGeometry(rim - 1.1, 0.9).rotateX(-Math.PI / 2).translate(x - hx - (rim - 1.1) / 2, top + 0.2, z).toNonIndexed(),
      streamShape(v3(x - hx, top + 0.16, z), v3(0.7, 0, 0), w, 0.22).toNonIndexed(),
    ])), clear);
    water.name = 'water of the Shiloach';
    water.renderOrder = 4;

    const { man, child } = people(kit, townPlace(era));
    const round: readonly (readonly [shape: THREE.BufferGeometry, dx: number, dz: number, size?: number])[] =
      [[man, -2.4, -hz - 0.8], [elderWithStaff(kit), 2, -hz - 1], [child, 3.1, -hz - 0.7, 0.62]];
    const guests = kit.still('people at the pool', 'har_habayis',
      round.map(([shape, dx, dz, size = 1], i): Part => ({ shape, at: [x + dx, top, z + dz], turn: heading(-dx * 0.7, 2 - dz), size, color: dyeOf(i + 1) })));
    // "And the people go up with him", towards the Azarah.
    const floor = gathering[1];
    /** A point of the way, `t` of it up from the pool, and `side` amos beside its middle. */
    // In the Mishkan they turn back a little before the two trumpets at the gate.
    const up = (t: number, side: number): [number, number, number] => [x - 2 - t * 13.4 - side * 0.2, floor, z - 7.9 - t * 2.4 + side];
    // They go up on the left side of the way, and come down on its right side for the next ones.
    const way = [...range(6).map((i) => ({ at: up(i / 5, -1) })), ...range(6).map((i) => ({ at: up(1 - i / 5, 1) }))];
    const men = kit.living([
      // "He filled a golden flask of three log from the Shiloach." Sukkah 4:9. Priestly garments are not worn outside the Mikdash (Yoma 69a).
      { role: 'israelite', action: 'draw_water', at: [x - 0.2, w + 0.02, z - hz + 0.5], yaw: SOUTH + 0.12, seed: 21, name: 'the Kohen with the golden flask', source: 'har_habayis' },
      ...range(4).map((i): Living => ({
        role: i === 1 ? 'levi' : 'israelite', action: 'stand', way, closed: true, speed: 0.8, phase: 9, behind: i * 1.3, seed: 31 + i, detail: 0.025, name: `one who goes up ${i + 1}`, source: 'har_habayis',
      })),
    ]);
    const poolside = scatter(19, 100, [-13, 14, -12, 11], 1.5, (dx, dz) =>
      (Math.abs(dx) < hx + rim + 2.6 && Math.abs(dz) < hz + rim + 2.6) || (dx < 1 && dz < -4))
      .map(([dx, dz]): Vec3 => [x + dx, floor, z + dz]);
    const pilgrims = multitude(kit, 'har_habayis', poolside, site.shiloach, 'families', 14, 'pilgrims by the pool', undefined, undefined, townPlace(era));
    pieces.push(piece(['sukkos_shiloach'], [stones, water, guests, ...pilgrims, men.group], { update: (t) => men.update(t) }));
  }
  {
    const blower = kit.figure('chatzotzros', 'tiny', KOHEN, { right: [-0.1, 2.98, 0.9], left: [0.12, 2.9, 0.62], nod: -0.1 }, (m, { mouth }) => { drawTrumpet(m, mouth, v3(0, 0.14, 1), 'far', 1.4); });
    const [gx, gy, gz] = site.waterGate;
    const east = tent || era === 'bayis_rishon';
    pieces.push(piece(['sukkos_water_gate'], [
      kit.still('two trumpets at the Water Gate', 'avodah_chatzotzros', [-1, 1].map((s): Part => ({
        shape: blower, at: east ? [gx, gy, gz + s * 1.6] : [gx + s * 1.6, gy, gz], turn: (east ? EAST : SOUTH) + s * 0.08,
      }))),
    ]));
  }

  // --- The altar: the silver bowls and the willows ---------------------------
  const { center, half, top, foot } = altar;
  const [ax, floor, az] = center;
  /** The two bowls beside the south-west horn: the western one for water, the eastern one for wine. */
  const bowlSize = tent ? 0.5 : 1;
  const water = v3(ax - half + (tent ? 0.75 : 2), top, az + half - (tent ? 0.55 : 1.75));
  const wine = water.clone().add(v3(tent ? 0.95 : 2.2, 0, 0));
  {
    const sefel = (spout: number): THREE.BufferGeometry => kit.shape(`sefel:${spout}`, () => model((m) => drawSefel(m, spout)));
    const bowls = kit.still('silver bowls for the libation', 'silver', [
      { shape: sefel(0.045), at: water.toArray(), size: bowlSize }, { shape: sefel(0.08), at: wine.toArray(), size: bowlSize },
    ]);

    // The willows stand round the foot of the altar and bend over its edge by one amah.
    const stand = foot - half > 1 ? foot - half - 0.5 : 0.55;
    const shift = tent ? stand : 0;
    const low = foot - half > 1 ? 0.83 : 0;
    const high = top - floor;
    const over = tent ? 0.55 : 1.15;
    const way = [
      [low, stand - shift], [lerp(low, high, 0.55), stand * 0.82 + 0.1 - shift], [high + 0.35, 0.42 - shift], [high + (tent ? 0.75 : 1.15), -over * 0.45 - shift],
      [high + (tent ? 0.5 : 0.75), -over - 0.35 - shift],
    ] as const;
    const shape = kit.shape(`willow:${low}:${stand}:${shift}:${high.toFixed(2)}`, () => willowShape(way, altar.willow));
    const spots: Spot[] = [];
    const rand = randomFrom(57);
    const gap = tent ? 0.62 : 1.75;
    const perSide = Math.floor((half * 2 - 0.6) / gap);
    for (const side of range(4)) {
      const turn = side * EAST;
      const out = v3(Math.sin(turn), 0, Math.cos(turn));
      const on = v3(Math.cos(turn), 0, -Math.sin(turn));
      for (const i of range(perSide)) {
        const s = (i - (perSide - 1) / 2) * gap + (rand() - 0.5) * gap * 0.5;
        // The ramp joins the altar in the middle of the south side.
        if (side === 0 && Math.abs(s) < altar.rampHalf + 0.5) continue;
        const at = v3(ax, floor, az).addScaledVector(out, half + shift).addScaledVector(on, s);
        const size = 0.94 + rand() * 0.1;
        spots.push({ at: at.toArray(), matrix: frame(at.x, at.y, at.z, turn + (rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.05).scale(v3(size, size, 1)) });
      }
    }
    // The bowls also stand alone, for Shabbos, when the willows are not shown.
    pieces.push(piece(['sukkos_altar', 'sukkos_sefalim'], [bowls]));
    pieces.push(piece(['sukkos_altar'], [kit.many('willows', 'mizbeach_haolah', shape, spots, { material: kit.card })]));
  }

  // --- The libation ---------------------------------------------------------
  {
    const middle = (water.x + wine.x) / 2;
    // In the tents one Kohen stands on the ramp (the small altar top is filled by the fire).
    // In the stone temples two Kohanim pour right-handedly into the western (water) and eastern (wine) Sefalim (Zevachim 2:1, Sukkah 48b).
    const waterAt: Vec3 = tent ? [ax - 1.1, 2.62, az + 3.75] : [water.x - 0.55, top, water.z - 1.85];
    const wineAt: Vec3 = [wine.x + 0.65, top, wine.z - 1.85];
    const waterTurn = tent ? heading(water.x - waterAt[0], water.z - waterAt[2]) : heading(water.x - waterAt[0], water.z - waterAt[2]);
    const wineTurn = heading(wine.x - wineAt[0], wine.z - wineAt[2]);
    const size = tent ? 0.95 : 1;
    const toLocal = (origin: Vec3, turn: number, p: V3): V3 => p.clone().applyMatrix4(spotMatrix({ at: origin, turn, size }).invert());
    const overWater = toLocal(waterAt, waterTurn, water.clone().add(v3(0, SEFEL.height * bowlSize, 0)));
    const overWine = toLocal(wineAt, wineTurn, wine.clone().add(v3(0, SEFEL.height * bowlSize, 0)));
    const rightWater: Vec3 = tent ? [overWater.x - 0.1, 3.25, Math.min(1.05, overWater.z - 0.6)] : [-0.46, 3.38, 0.98];
    const rightWine: Vec3 = [-0.42, 3.34, 0.96];
    const leftRest: Vec3 = tent ? [0.5, 1.9, 0.4] : [0.48, 2.0, 0.42];
    const tilt = { water: v3(0, -0.36, 1), wine: v3(0, -0.36, 1) };
    const kohenWater = kit.figure(tent ? 'libation in a tent' : 'libation water', 'near', KOHEN, {
      right: rightWater, left: leftRest, nod: 0.42, turn: -0.22, lean: 0.06, curl: 1.1, elbows: { right: [-1, -0.3, 0], left: [1, -0.5, -0.2] },
      palms: { right: [1, 0.2, 0], left: [-1, 0.1, 0] },
    }, (m, grip) => {
      const hand = grip.right.clone().add(v3(0.1, 0.02, 0));
      m.within(along(hand, tilt.water), () => drawFlask(m));
      return [hand.clone().addScaledVector(tilt.water.clone().normalize(), 0.36)];
    });
    const kohenWine = tent ? null : kit.figure('libation wine', 'near', KOHEN, {
      right: rightWine, left: leftRest, nod: 0.42, turn: -0.18, lean: 0.06, curl: 1.1, elbows: { right: [-1, -0.3, 0], left: [1, -0.5, -0.2] },
      palms: { right: [1, 0.2, 0], left: [-1, 0.1, 0] },
    }, (m, grip) => {
      const hand = grip.right.clone().add(v3(0.1, 0.02, 0));
      m.within(along(hand, tilt.wine), () => m.inMetal(() => m.turned([
        [0, -0.3], [0.17, -0.26], [0.23, -0.06], [0.15, 0.08], [0.11, 0.2], [0.16, 0.3], [0.13, 0.28],
      ], 12, { color: SILVER })));
      return [hand.clone().addScaledVector(tilt.wine.clone().normalize(), 0.36)];
    });
    const places: Part[] = [{ shape: kohenWater, at: waterAt, turn: waterTurn, size }];
    if (kohenWine) places.push({ shape: kohenWine, at: wineAt, turn: wineTurn, size });
    const [waterTip] = tipsOf(kohenWater);
    const wineTip = kohenWine ? tipsOf(kohenWine)[0] : undefined;
    /** A stream from a vessel into a bowl, in the place of the Kohen. */
    const pour = (origin: Vec3, turn: number, from: V3, to: V3, thick: number): THREE.BufferGeometry => {
      const drop = to.clone();
      drop.y -= (SEFEL.height - SEFEL.surface) * bowlSize;
      const fall = Math.sqrt(Math.max(0.01, from.y - drop.y) / 5);
      return streamShape(from, v3((drop.x - from.x) / fall, 0, (drop.z - from.z) / fall), drop.y, thick).applyMatrix4(spotMatrix({ at: origin, turn, size }));
    };
    /** What runs out through the spout at the foot of the bowl, and the surface inside it. */
    const bowlOf = (c: V3, thick: number): THREE.BufferGeometry[] => [
      new THREE.CircleGeometry((SEFEL.radius - 0.08) * bowlSize, 18).rotateX(-Math.PI / 2).translate(c.x, c.y + SEFEL.surface * bowlSize, c.z),
      streamShape(v3(c.x, c.y + 0.36 * bowlSize, c.z + 0.98 * bowlSize), v3(0, 0, 0.55), c.y + 0.02, thick * bowlSize),
    ];
    const clear = kit.liquid({ scale: [2, 3], flow: [0, 1.4], ripple: 0.4, foam: 0.3, deepColor: '#7fb4bd', shallowColor: '#e6f7f8', clarity: 0.5 });
    const red = kit.liquid({ scale: [2, 3], flow: [0, 1.2], ripple: 0.25, foam: 0.02, deepColor: '#3d0611', shallowColor: '#8c1f2c', clarity: 0.9 });
    const join = (shapes: THREE.BufferGeometry[], material: THREE.Material, name: string): THREE.Mesh => {
      const flat = shapes.map((g) => (g.index ? g.toNonIndexed() : g));
      const mesh = new THREE.Mesh(kit.own(mergeGeometries(flat)), material);
      mesh.name = name;
      mesh.renderOrder = 4;
      return tagSource(mesh, 'mizbeach_haolah');
    };
    void middle;
    pieces.push(piece(['sukkos_libation'], [
      kit.still('the Kohanim who pour', 'mizbeach_haolah', places),
      join([pour(waterAt, waterTurn, waterTip!, overWater, 0.055), ...bowlOf(water, 0.04)], clear, 'water'),
      join([...(wineTip ? [pour(wineAt, wineTurn, wineTip, overWine, 0.055)] : []), ...bowlOf(wine, 0.065)], red, 'wine'),
    ]));
  }

  // --- The golden barrel of Shabbos -----------------------------------------
  {
    const [bx, bf, bz] = site.barrel;
    const size = tent ? 0.8 : 1;
    const stand = 1.1 * size;
    const stone = kit.solid('stone stand of the golden barrel', 'jerusalem_limestone', 'jerusalemLimestone', [
      new THREE.BoxGeometry(1.7 * size, stand - 0.14 * size, 1.7 * size).translate(bx, bf + (stand - 0.14 * size) / 2, bz),
      new THREE.BoxGeometry(2.1 * size, 0.14 * size, 2.1 * size).translate(bx, bf + stand - 0.07 * size, bz),
    ]);
    const barrel = kit.still('golden barrel that is not sanctified', 'pure_gold_relief', [{ shape: kit.shape('golden barrel', () => model(drawBarrel)), at: [bx, bf + stand, bz], size }]);
    // He stands north of the barrel, between it and the altar, and looks south into it. The flask is in his left hand, and the ladle in his right.
    const at: Vec3 = [bx, bf, bz - 1.55 * size];
    const kohen = kit.figure(tent ? 'ladle in a tent' : 'ladle', 'near', KOHEN, {
      right: [-0.22, 3.02, 1.22], left: [0.34, 2.3, 0.72], nod: 0.5, turn: 0, lean: 0.08, curl: 1,
      elbows: { right: [-1, -0.3, 0], left: [1, -0.5, -0.2] }, palms: { right: [1, 0.2, 0], left: [-1, 0.1, 0] },
    }, (m, grip) => {
      m.within(along(grip.right.clone().add(v3(0.04, 0.03, 0)), v3(0.12, 1, -0.2)), () => drawLadle(m));
      m.within(along(grip.left.clone().add(v3(0, 0.02, 0.08)), v3(0, 1, 0)), () => drawFlask(m));
    });
    pieces.push(piece(['sukkos_barrel'], [stone, barrel, kit.still('the Kohen who fills the flask', 'mizbeach_haolah', [{ shape: kohen, at, turn: SOUTH, size }])]));
  }

  // --- The circuit ----------------------------------------------------------
  {
    const lanes: Record<TempleEraId, readonly (readonly [number, number])[]> = (() => {
      const tentWay = [[-63.6, -4.2], [-54.4, -4.2], [-54.4, 4], [-56.2, 6], [-56.2, 13.2], [-61.8, 13.2], [-61.8, 6], [-63.6, 4]] as const;
      const second = [[-30.4, -18.4], [8, -18.4], [8, 17.6], [-2.6, 20], [-2.6, 48.4], [-23.4, 48.4], [-23.4, 20], [-30.4, 16]] as const;
      return {
        mishkan: tentWay, shiloh: tentWay, bayis_sheni: second, bayis_sheni_ezra: second,
        givon: tentWay,
        bayis_rishon: [[-25.6, -12.8], [2.4, -12.8], [2.4, 12.6], [-6.4, 14.6], [-6.4, 43.8], [-20, 43.8], [-20, 14.6], [-25.6, 12.6]],
        bayis_shlishi: [[-18.6, -18.8], [18.8, -18.8], [18.8, 17], [10.8, 22], [10.8, 48.6], [-10.8, 48.6], [-10.8, 22], [-18.6, 17]],
      };
    })();
    // Counterclockwise ("all turnings are to the right", Zevachim 62b).
    const way = new Circuit(lanes[era].slice().reverse().map(([x, z]) => v3(x, floor, z)), tent ? 1.2 : 3);
    const count = tent ? 4 : 8;
    const useAravah = shittos.sukkosAravahCircuit === 'rashi_aravah';
    const walker = kit.figure(useAravah ? 'aravah' : 'lulav', 'far', KOHEN, { right: [-0.16, 2.25, 0.72], left: [0.3, 2.15, 0.62] }, (m, { right, left }) => {
      if (useAravah) {
        m.within(frame(right.x, right.y, right.z + 0.06, 0, 0.12), () => drawAravahBundle(m));
      } else {
        m.within(frame(right.x, right.y, right.z + 0.06, 0, 0.08), () => drawLulav(m));
        m.take(WHITE);
        m.ball(left.clone().add(v3(0, 0.1, 0.06)), v3(0.08, 0.11, 0.08), linear(0xd9c23a), 4, 2);
      }
    });
    const reach = way.bounds(6);
    const walkers = kit.many('Kohanim with lulavim', 'mizbeach_haolah', walker, range(count).map(() => ({ at: center })), { reach });
    const walkerFeet = kit.many('Kohanim circuit feet', 'mizbeach_haolah', walkingFootShape(kit), range(count * 2).map(() => ({ at: center })), { reach, shadow: false });
    // The willow of Rashi stays as it is: the sculpted bundle is the Lulav with its kinds.
    const sculpted = useAravah ? [] : range(count).map((i) => castRoot(`Kohen ${i + 1} with the four kinds`, 'mizbeach_haolah', { at: center }));
    if (sculpted.length) {
      castOf.set(walkers, {
        members: sculpted.map((root) => ({ root, asset: 'hero_kohen_lavan_sculpt', right: FOUR_KINDS.right, left: FOUR_KINDS.left })),
        simple: [walkers, walkerFeet], fourKinds: reach,
      });
    }
    const at = new THREE.Vector3();
    const gap = tent ? way.length / count : 4.6;
    pieces.push(piece(['sukkos_circuit'], [walkers, kit.patches(walkers), walkerFeet], {
      update: (t) => {
        for (let i = 0; i < count; i++) {
          // Two walk side by side.
          const d = t * 1.5 + (way.length * 0.64) - (tent ? i : i >> 1) * gap * (tent ? 1 : 1.5);
          const turn = way.at(d, at);
          const side = tent ? 0 : (i % 2 ? 0.72 : -0.72);
          const steps = d / WALK_PAIR_AMAH + i * 0.37;
          const phase = steps * TAU;
          const px = at.x + Math.cos(turn) * side;
          const pz = at.z - Math.sin(turn) * side;
          walkers.setMatrixAt(i, frameInto(_frameMatA, px, at.y + 0.032 * Math.abs(Math.sin(phase)), pz, turn, 0.025, 0.02 * Math.sin(phase)));
          writeWalkFeet(walkerFeet, i, px, at.y, pz, turn, steps, 1, 1);
          const root = sculpted[i];
          if (!root) continue;
          root.position.set(px, at.y, pz);
          root.rotation.y = turn;
        }
        walkers.instanceMatrix.needsUpdate = true;
        walkerFeet.instanceMatrix.needsUpdate = true;
      },
    }));
  }
  return pieces;
}

// ---------------------------------------------------------------------------
// Animals
// ---------------------------------------------------------------------------

const FLEECE = linear(0xe4d9c3);

/**
 * A lamb in its first year, about 1.3 amos high at the shoulder. It stands on the ground and looks to +Z.
 * With another coat and horns the same shape is a ram or a goat.
 */
function drawLamb(m: Model, tier: Tier, coat: RGB = FLEECE, horns?: 'ram' | 'goat'): void {
  const far = tier === 'far' || tier === 'mid';
  const cols = far ? 6 : 12;
  const up = Math.PI / 2;
  const alive = m.alive;
  m.take(coat);
  const wool = (i: number, a: number, o: Corner): void => {
    // The hair of a goat lies flat.
    const curl = far || horns === 'goat' ? 1 : 1 + 0.06 * Math.sin(a * 6 + i * 2.6);
    const k = lerp(0.7, 1.04, 0.5 + 0.5 * Math.cos(a)) * (far ? 1 : 0.93 + 0.14 * Math.sin(a * 6 + i * 2.6));
    o.x *= curl;
    o.y += (curl - 1) * 0.3;
    [o.r, o.g, o.b] = shade(coat, k);
  };
  const rings: Ring[] = [
    { y: 0.86, z: -0.68, w: 0.1, d: 0.12, pitch: up }, { y: 0.86, z: -0.58, w: 0.25, d: 0.28, pitch: up }, { y: 0.86, z: -0.3, w: 0.32, d: 0.35, pitch: up },
    { y: 0.85, z: 0.08, w: 0.33, d: 0.37, pitch: up }, { y: 0.9, z: 0.38, w: 0.29, d: 0.34, pitch: up }, { y: 1.03, z: 0.56, w: 0.21, d: 0.24, pitch: up * 0.62 },
    { y: 1.22, z: 0.66, w: 0.165, d: 0.175, pitch: up * 0.4 }, { y: 1.39, z: 0.72, w: 0.14, d: 0.14, pitch: up * 0.4 }, { y: 1.5, z: 0.72, w: 0, pitch: up * 0.4 },
  ];
  m.loft(far ? rings.filter((_, i) => i !== 0 && i !== 2 && i !== 6 && i !== 8) : rings, cols, wool);
  // The head hangs forward from the neck.
  m.alive = 0.6;
  const face = coat === FLEECE ? linear(0xd8c6aa) : shade(coat, 0.8);
  m.within(frame(0, 1.43, 0.72, 0, 0.52), () => {
    m.take(face);
    m.loft([
      { y: 0.02, z: -0.06, w: 0.06, d: 0.06, pitch: up }, { y: 0.03, z: 0.04, w: 0.105, d: 0.115, pitch: up }, { y: 0, z: 0.22, w: 0.085, d: 0.09, pitch: up },
      { y: -0.03, z: 0.37, w: 0.052, d: 0.05, pitch: up }, { y: -0.03, z: 0.4, w: 0, d: 0, pitch: up },
    ], far ? 5 : 10,
      (i, _, o) => { [o.r, o.g, o.b] = shade(face, i > 2 ? 0.66 : 1); });
    for (const s of [-1, 1]) {
      m.sheet(v3(s * 0.08, 0.08, 0.04), v3(s * 0.1, 0, 0.08), v3(s * 0.28, -0.06, 0.07), v3(s * 0.26, 0.02, 0.04), v3(0, 0.6, 1), shade(face, 0.9));
      m.sheet(v3(s * 0.08, 0.08, 0.04), v3(s * 0.1, 0, 0.08), v3(s * 0.28, -0.06, 0.07), v3(s * 0.26, 0.02, 0.04), v3(0, -0.6, -1), shade(face, 0.6));
      if (!far) m.ball(v3(s * 0.088, 0.04, 0.15), 0.018, linear(0x1a120c), 5, 2);
      const horn = linear(0x9c8663);
      if (horns && far) {
        // From afar the horns are a short stroke: round the ear for a ram, and up for a goat.
        m.limb(horns === 'ram' ? [v3(s * 0.06, 0.12, 0), v3(s * 0.26, 0.12, -0.2), v3(s * 0.34, -0.12, 0.04)] : [v3(s * 0.05, 0.1, 0.02), v3(s * 0.2, 0.56, -0.24)],
          [0.075, 0.07, 0.02], 3, horns === 'ram' ? horn : shade(horn, 0.6));
      } else if (horns === 'ram') {
        m.limb([
          v3(s * 0.06, 0.1, 0.02), v3(s * 0.15, 0.2, -0.1), v3(s * 0.25, 0.1, -0.24), v3(s * 0.31, -0.08, -0.2), v3(s * 0.32, -0.16, -0.03), v3(s * 0.34, -0.06, 0.1), v3(s * 0.38, 0.03, 0.08),
        ], [0.06, 0.068, 0.064, 0.054, 0.042, 0.026, 0.004], 6, (i) => shade(horn, i % 2 ? 0.8 : 1.05));
      } else if (horns === 'goat') {
        m.limb([v3(s * 0.05, 0.1, 0.02), v3(s * 0.08, 0.3, 0), v3(s * 0.13, 0.46, -0.1), v3(s * 0.2, 0.56, -0.24)], [0.042, 0.036, 0.024, 0.004], 5, (i) => shade(horn, 0.7 - i * 0.08));
      }
    }
    if (horns === 'goat' && !far) m.limb([v3(0, -0.06, 0.3), v3(0, -0.2, 0.31), v3(0, -0.34, 0.25)], [0.05, 0.035, 0.004], 5, shade(coat, 0.6));
  });
  m.alive = alive;
  for (const [x, z, lean] of [[-0.15, 0.38, 0.03], [0.15, 0.42, -0.03], [-0.15, -0.42, -0.05], [0.15, -0.38, 0.04]] as const) {
    m.limb(far ? [v3(x, 0.66, z), v3(x, 0, z + lean)] : [
      v3(x, 0.72, z), v3(x, 0.4, z - lean), v3(x, 0.08, z + lean), v3(x, 0, z + lean + 0.02),
    ], far ? [0.085, 0.045] : [0.11, 0.055, 0.042, 0.055], far ? 3 : 6,
      (i) => (i === (far ? 1 : 3) ? linear(0x4a3a2c) : shade(coat, 0.82)));
  }
  // The tail of a goat is short and stands up.
  m.limb(horns === 'goat' ? [v3(0, 1.02, -0.62), v3(0, 1.24, -0.74)] : [v3(0, 0.95, -0.6), v3(0, 0.5, -0.74)], [0.07, 0.035], far ? 3 : 5, shade(coat, 0.9), true);
  m.take(WHITE);
}

/** A lamb draped naturally across the shoulders, sculpted with woolly fleece silhouette, raised head, floppy ears, and 4 slender legs. */
function drawCarriedLamb(m: Model): void {
  const wool = shade(FLEECE, 0.82);
  const darkWool = shade(FLEECE, 0.64);
  const hoof = linear(0x3a2c20);
  const nose = linear(0x3b2a22);
  m.take(wool);

  // Pinched-waist torso raised slightly up (+Y) & back (-Z) clear of shoulders and headwraps, with subtle wool-fleece ripples.
  const spine = [
    v3(-0.48, 2.80, 0.06),
    v3(-0.35, 3.02, -0.19),
    v3(-0.14, 3.11, -0.36),
    v3(0.14, 3.11, -0.35),
    v3(0.34, 2.97, -0.17),
    v3(0.45, 2.74, 0.02),
  ];
  const baseRadii = [0.10, 0.19, 0.15, 0.18, 0.15, 0.08];
  const sides = 10;
  const n = spine.length;
  const axis = v3(0, 1, 0);
  const frames = spine.map((_, i) => {
    const along = spine[Math.min(n - 1, i + 1)]!.clone().sub(spine[Math.max(0, i - 1)]!).normalize();
    const u = axis.clone().addScaledVector(along, -axis.dot(along)).normalize();
    return { u, v: along.cross(u) };
  });
  m.grid(n, sides, (i, j, o) => {
    const k = Math.min(i, n - 1);
    const a = (j / sides) * TAU;
    const ripple = i >= n ? 0 : 0.02 * Math.sin(k * 2.3 + j * 2.1) * (k === 0 || k === n - 1 ? 0.35 : 1);
    const r = i >= n ? 0 : baseRadii[k]! + ripple;
    const { u, v } = frames[k]!;
    const p = spine[k]!;
    const cu = Math.cos(a) * r;
    const sv = Math.sin(a) * r;
    o.x = p.x + u.x * cu + v.x * sv;
    o.y = p.y + u.y * cu + v.y * sv;
    o.z = p.z + u.z * cu + v.z * sv;
    // u points roughly upward (+Y): belly (cos < 0) warm-ochre 0.72 -> dorsal curls (cos > 0) cream 0.94.
    const lift = lerp(0.72, 0.94, 0.5 + 0.5 * Math.cos(a));
    const tuftShade = 0.96 + 0.06 * Math.sin(k * 3.1 + j * 1.9);
    const base = lerp(0.86, 1.0, 0.5 + 0.5 * Math.cos(a));
    [o.r, o.g, o.b] = shade(blend(darkWool, wool, base), lift * tuftShade);
  }, { closed: true });

  // Raised curved neck & head held clear up and slightly outward over the left shoulder for crisp rear & 3/4 silhouette.
  m.limb(
    [v3(-0.44, 2.88, 0.00), v3(-0.50, 3.00, 0.05), v3(-0.52, 2.98, 0.08)],
    [0.105, 0.092, 0.088],
    7,
    (i) => shade(wool, i === 0 ? 0.88 : 0.94),
    true,
  );
  // Cranium + tapered muzzle pointing slightly forward-outward.
  m.limb(
    [v3(-0.52, 2.99, 0.05), v3(-0.53, 2.97, 0.20), v3(-0.51, 2.88, 0.35)],
    [0.092, 0.082, 0.044],
    7,
    (i) => (i === 2 ? blend(shade(wool, 0.78), nose, 0.45) : shade(wool, 0.90)),
    true,
  );
  // Darker nose tip & small side eyes.
  m.ball(v3(-0.51, 2.87, 0.375), v3(0.026, 0.021, 0.024), nose, 5, 3);
  for (const s of [-1, 1]) {
    m.ball(v3(-0.53 + s * 0.068, 2.985, 0.18), 0.016, linear(0x16100c), 4, 2);
    // Wider outward-flared floppy ears (0.048 -> 0.022) unmistakable from rear and 3/4 views.
    m.limb(
      [
        v3(-0.52 + s * 0.075, 3.015, 0.06),
        v3(-0.52 + s * 0.175, 2.955, 0.04),
        v3(-0.52 + s * 0.235, 2.855, 0.02),
      ],
      [0.048, 0.036, 0.022],
      5,
      darkWool,
      true,
    );
  }

  // Short curled wool tail on the right rump.
  m.limb([v3(0.43, 2.78, -0.04), v3(0.49, 2.66, -0.02), v3(0.47, 2.57, 0.04)], [0.058, 0.044, 0.028], 5, darkWool, true);

  // 4 distinct slender legs draping forward from the lifted shoulders/rump into the bearer's raised hands.
  for (const [side, xOff, zOff] of [
    [-1, -0.43, 0.00],
    [-1, -0.31, 0.05],
    [1, 0.30, 0.03],
    [1, 0.41, -0.02],
  ] as const) {
    const handX = side * 0.24 + (Math.abs(xOff) > 0.36 ? side * 0.05 : -side * 0.03);
    const handZ = zOff + 0.28;
    m.limb(
      [v3(xOff, 2.78, zOff), v3((xOff + handX) * 0.5, 2.48, zOff + 0.14), v3(handX, 2.18, handZ + 0.09)],
      [0.052, 0.034, 0.028],
      5,
      (i) => (i === 2 ? hoof : i === 1 ? shade(hoof, 1.35) : shade(darkWool, 0.90)),
      true,
    );
  }
}

/**
 * Compact carried-lamb silhouette for armless far-crowd torsos (`makeFlock`).
 * Tucks all four folded legs snugly behind/against the upper shoulder yoke (`z <= 0.14`, `y >= 2.52`)
 * with warmer darker underside wool so distant Pesach crowds read as huddled lambs rather than
 * projecting pale diagonal sticks against dark coats.
 */
function drawCarriedLambFar(m: Model): void {
  const wool = shade(FLEECE, 0.78);
  const darkWool = shade(FLEECE, 0.56);
  const tuckedLeg = blend(darkWool, linear(0x3a2c20), 0.45);
  const nose = linear(0x3b2a22);
  m.take(wool);

  const spine = [
    v3(-0.44, 2.82, 0.02),
    v3(-0.30, 3.00, -0.18),
    v3(-0.10, 3.08, -0.32),
    v3(0.14, 3.07, -0.31),
    v3(0.32, 2.95, -0.16),
    v3(0.42, 2.76, -0.02),
  ];
  const baseRadii = [0.095, 0.18, 0.155, 0.175, 0.145, 0.08];
  const sides = 7;
  const n = spine.length;
  const axis = v3(0, 1, 0);
  const frames = spine.map((_, i) => {
    const along = spine[Math.min(n - 1, i + 1)]!.clone().sub(spine[Math.max(0, i - 1)]!).normalize();
    const u = axis.clone().addScaledVector(along, -axis.dot(along)).normalize();
    return { u, v: along.cross(u) };
  });
  m.grid(n, sides, (i, j, o) => {
    const k = Math.min(i, n - 1);
    const a = (j / sides) * TAU;
    const r = i >= n ? 0 : baseRadii[k]!;
    const { u, v } = frames[k]!;
    const p = spine[k]!;
    const cu = Math.cos(a) * r;
    const sv = Math.sin(a) * r;
    o.x = p.x + u.x * cu + v.x * sv;
    o.y = p.y + u.y * cu + v.y * sv;
    o.z = p.z + u.z * cu + v.z * sv;
    const lift = lerp(0.62, 0.90, 0.5 + 0.5 * Math.cos(a));
    const base = lerp(0.75, 1.0, 0.5 + 0.5 * Math.cos(a));
    [o.r, o.g, o.b] = shade(blend(tuckedLeg, wool, base), lift);
  }, { closed: true });

  // Compact head & tucked ears held close over the left shoulder.
  m.limb(
    [v3(-0.40, 2.88, -0.02), v3(-0.47, 2.97, 0.04), v3(-0.47, 2.91, 0.14)],
    [0.095, 0.082, 0.046],
    6,
    (i) => (i === 2 ? blend(darkWool, nose, 0.45) : shade(wool, 0.88)),
    true,
  );
  for (const s of [-1, 1]) {
    m.limb(
      [v3(-0.46 + s * 0.06, 2.98, 0.02), v3(-0.46 + s * 0.16, 2.89, 0.01)],
      [0.04, 0.022],
      4,
      darkWool,
      true,
    );
  }
  // Short curled wool tail on the right rump.
  m.limb([v3(0.40, 2.78, -0.04), v3(0.45, 2.66, -0.02)], [0.052, 0.03], 4, darkWool, true);

  // Tucked legs folded tightly against the upper shoulder yoke (`z <= 0.14`, `y >= 2.52`).
  for (const [side, xOff, zOff] of [
    [-1, -0.40, -0.02],
    [-1, -0.29, 0.02],
    [1, 0.28, 0.01],
    [1, 0.38, -0.03],
  ] as const) {
    const tuckX = side * (Math.abs(xOff) > 0.34 ? 0.31 : 0.24);
    m.limb(
      [v3(xOff, 2.78, zOff), v3((xOff + tuckX) * 0.5, 2.63, Math.min(0.11, zOff + 0.08)), v3(tuckX, 2.53, Math.min(0.14, zOff + 0.12))],
      [0.05, 0.036, 0.028],
      4,
      (i) => (i === 2 ? tuckedLeg : blend(darkWool, tuckedLeg, 0.55)),
      true,
    );
  }
}

// ---------------------------------------------------------------------------
// People in number
// ---------------------------------------------------------------------------

/** Places for a crowd in a rectangle, never closer together than `gap`. */
function scatter(
  seed: number, count: number, [x0, x1, z0, z1]: readonly [number, number, number, number], gap: number, taken?: (x: number, z: number) => boolean,
): (readonly [x: number, z: number])[] {
  const rand = randomFrom(seed);
  const places: (readonly [number, number])[] = [];
  // Index plus one, so zero denotes an empty cell. A one-cell border removes edge cases.
  // A cell can hold two points diagonally, so keep a short linked list for each.
  const stride = Math.ceil((x1 - x0) / gap) + 3;
  const cells = new Int32Array(stride * (Math.ceil((z1 - z0) / gap) + 3));
  const next = new Int32Array(count);
  attempt: for (let tries = 0; places.length < count && tries < count * 90; tries++) {
    const x = lerp(x0, x1, rand());
    const z = lerp(z0, z1, rand());
    const cell = (1 + Math.floor((z - z0) / gap)) * stride + 1 + Math.floor((x - x0) / gap);
    for (let row = cell - stride; row <= cell + stride; row += stride) {
      for (let col = row - 1; col <= row + 1; col++) {
        for (let i = cells[col]!; i; i = next[i - 1]!) {
          const [a, b] = places[i - 1]!;
          if ((a - x) ** 2 + (b - z) ** 2 < gap * gap) continue attempt;
        }
      }
    }
    // Check the more expensive architectural exclusions only after spacing succeeds.
    if (taken?.(x, z)) continue;
    next[places.length] = cells[cell]!;
    cells[cell] = places.length + 1;
    places.push([x, z]);
  }
  return places;
}

/** Men, women and children of the crowd. Their garments take the period style and dye of the copy. */
function people(kit: Kit, place: WomanPlace): Record<
  'man' | 'elder' | 'praying' | 'woman' | 'womanTichel' | 'womanSheitel' | 'womanHat' | 'child' | 'distant' | 'hooded' | 'veiled' | 'veiledTichel' | 'veiledSheitel' | 'faint'
  | 'chabad' | 'brisk' | 'flatHat' | 'chazonIsh' | 'yerushalmi' | 'chassidish' | 'spodik' | 'datiLeumi' | 'sefardi' | 'modox'
  | 'chassidishFar' | 'yerushalmiFar' | 'flatHatFar',
  THREE.BufferGeometry
> {
  const modern = kit.era === 'bayis_shlishi';
  const eraTag = modern ? ':modern' : '';
  /** One of the many behind the first rows: ~45 triangles. */
  const distant = (hood: boolean, veil = false, variant: 'default' | 'chassid' | 'yerushalmi' | 'flatHat' | 'tichel' | 'sheitel' = 'default'): THREE.BufferGeometry => {
    const shape = kit.shape(`distant:${hood}:${veil}:${variant}${eraTag}${veil ? `:woman-${place}` : ''}`, () => model((m) => {
    m.alive = 1;
    if (modern) {
      if (veil) {
        // Modern modest Yom Tov woman's dress + contemporary beret/hat, wrapped tichel, or sculpted sheitel
        const dress = m.take('dye');
        m.loft([{ y: 0, w: 0.49, d: 0.42 }, { y: 1.95, w: 0.44, d: 0.35 }, { y: 2.64, w: 0.43, d: 0.29 }, { y: 2.95, w: 0.16, d: 0.15 }], 5, (i, _, o) => {
          [o.r, o.g, o.b] = shade(dress, i === 0 ? 0.76 : i === 1 ? 0.9 : 1);
        });
        const headCol = variant === 'tichel' ? TICHEL_CREAM : variant === 'sheitel' ? SHEITEL_BROWN : BERET_NAVY;
        m.take(headCol);
        if (variant === 'sheitel') {
          m.loft([{ y: 2.74, z: -0.02, w: 0.22, d: 0.2 }, { y: 3.06, z: 0, w: 0.195, d: 0.205 }, { y: 3.34, z: 0, w: 0.185, d: 0.195 }, { y: 3.47, w: 0 }], 5, (i, a, o) => {
            const face = i === 1 && Math.cos(a) > 0.7;
            [o.r, o.g, o.b] = face ? shade(SKIN, 0.92) : shade(headCol, 0.85 + i * 0.06);
          });
        } else if (variant === 'tichel') {
          m.loft([{ y: 2.9, z: 0.01, w: 0.19, d: 0.18 }, { y: 3.24, z: -0.02, w: 0.21, d: 0.24 }, { y: 3.46, z: -0.03, w: 0 }], 5, (i, a, o) => {
            const face = i < 2 && Math.cos(a) > 0.82;
            [o.r, o.g, o.b] = face ? shade(SKIN, i ? 1 : 0.74) : shade(headCol, i ? 0.96 : 0.82);
          });
        } else {
          m.loft([{ y: 2.9, z: 0.01, w: 0.19, d: 0.18 }, { y: 3.24, z: 0.01, w: 0.21, d: 0.23 }, { y: 3.46, w: 0 }], 5, (i, a, o) => {
            const face = i < 2 && Math.cos(a) > 0.85;
            [o.r, o.g, o.b] = face ? shade(SKIN, i ? 1 : 0.72) : shade(headCol, i ? 1 : 0.84);
          });
        }
      } else if (hood) {
        // Dati Leumi distant figure: dark navy/charcoal slacks + crisp white Shabbat shirt + blue knitted kippah serugah!
        const pants = m.take('dye');
        m.loft([{ y: 0.06, w: 0.36, d: 0.28 }, { y: 1.88, w: 0.34, d: 0.26 }], 5, (i, _, o) => { [o.r, o.g, o.b] = shade(pants, i ? 0.94 : 0.78); });
        m.take(SHIRT_WHITE);
        m.loft([{ y: 1.88, w: 0.35, d: 0.26 }, { y: 2.66, w: 0.43, d: 0.28 }, { y: 2.96, w: 0.16, d: 0.15 }], 5, (i, _, o) => { [o.r, o.g, o.b] = shade(SHIRT_WHITE, i === 0 ? 0.92 : 1); });
        m.take(SERUGAH_BLUE);
        m.loft([{ y: 2.9, z: 0.01, w: 0.18, d: 0.18 }, { y: 3.26, z: 0.01, w: 0.185, d: 0.195 }, { y: 3.46, w: 0 }], 5, (i, a, o) => {
          const face = i < 2 && Math.cos(a) > 0.4;
          [o.r, o.g, o.b] = face ? shade(SKIN, i ? 1 : 0.7) : i >= 1 ? SERUGAH_BLUE : DARK_HAIR;
        });
      } else if (variant === 'yerushalmi') {
        // Old Yishuv / Yerushalmi distant figure: golden-ochre & cream striped silk kaftan + fur shtreimel!
        m.take(YERUSHALMI_GOLD);
        m.loft([{ y: 0.06, w: 0.41, d: 0.34 }, { y: 1.92, w: 0.36, d: 0.27 }, { y: 2.64, w: 0.44, d: 0.29 }, { y: 2.96, w: 0.16, d: 0.15 }], 6, (i, a, o) => {
          const shirtV = i >= 2 && Math.cos(a) > 0.9;
          if (shirtV) { [o.r, o.g, o.b] = SHIRT_WHITE; return; }
          const stripe = Math.sin(a * 6) >= 0 ? YERUSHALMI_GOLD : YERUSHALMI_CREAM;
          [o.r, o.g, o.b] = shade(stripe, i === 0 ? 0.78 : i === 1 ? 0.92 : 1);
        });
        m.take(SHTREIMEL_FUR);
        m.loft([{ y: 2.9, z: 0.01, w: 0.18, d: 0.18 }, { y: 3.22, z: 0, w: 0.29, d: 0.3 }, { y: 3.45, w: 0.26, d: 0.27 }, { y: 3.5, w: 0 }], 6, (i, a, o) => {
          const face = i === 0 && Math.cos(a) > 0.4;
          [o.r, o.g, o.b] = face ? shade(SKIN, 0.8) : i === 3 ? SHTREIMEL_TOP : shade(SHTREIMEL_FUR, i === 1 ? 0.92 : 1.06);
        });
      } else if (variant === 'chassid') {
        // Chassidish distant figure: long dark kapote + tall dark fur spodik / sable shtreimel!
        const coat = m.take('dye');
        m.loft([{ y: 0.06, w: 0.41, d: 0.34 }, { y: 1.92, w: 0.36, d: 0.27 }, { y: 2.64, w: 0.44, d: 0.29 }, { y: 2.96, w: 0.16, d: 0.15 }], 5, (i, a, o) => {
          const shirtV = i >= 2 && Math.cos(a) > 0.9;
          if (shirtV) { o.u = 0; [o.r, o.g, o.b] = SHIRT_WHITE; return; }
          [o.r, o.g, o.b] = shade(coat, i === 0 ? 0.72 : i === 1 ? 0.88 : 1);
        });
        m.take(SPODIK_FUR);
        m.loft([{ y: 2.9, z: 0.01, w: 0.18, d: 0.18 }, { y: 3.22, z: 0, w: 0.245, d: 0.255 }, { y: 3.58, w: 0.23, d: 0.24 }, { y: 3.63, w: 0 }], 6, (i, a, o) => {
          const face = i === 0 && Math.cos(a) > 0.4;
          [o.r, o.g, o.b] = face ? shade(SKIN, 0.8) : i === 3 ? SHTREIMEL_TOP : shade(SPODIK_FUR, i === 1 ? 0.92 : 1.08);
        });
      } else if (variant === 'flatHat') {
        // Brisker / Litvish Flat Hat distant figure: long dark frock/suit + crisp white shirt + stiff flat-brim Homburg / up-hat!
        const suit = m.take('dye');
        m.loft([{ y: 0.06, w: 0.39, d: 0.32 }, { y: 1.85, w: 0.36, d: 0.27 }, { y: 2.64, w: 0.44, d: 0.29 }, { y: 2.96, w: 0.16, d: 0.15 }], 5, (i, a, o) => {
          const shirtV = i >= 2 && Math.cos(a) > 0.92;
          if (shirtV) { o.u = 0; [o.r, o.g, o.b] = SHIRT_WHITE; return; }
          [o.r, o.g, o.b] = shade(suit, i === 0 ? 0.74 : i === 1 ? 0.88 : 1);
        });
        m.take(HAT_DARK);
        m.loft([{ y: 2.9, z: 0.01, w: 0.18, d: 0.18 }, { y: 3.26, z: 0.01, w: 0.295, d: 0.32 }, { y: 3.46, w: 0.195, d: 0.22 }, { y: 3.49, w: 0 }], 5, (i, a, o) => {
          const face = i === 0 && Math.cos(a) > 0.5;
          [o.r, o.g, o.b] = face ? shade(SKIN, 0.85) : shade(HAT_DARK, i === 1 ? 0.92 : 1);
        });
      } else {
        // Chabad / Sefardi / ModOx / Chazon Ish distant figure: dark suit jacket + crisp white shirt V + dark fedora!
        const suit = m.take('dye');
        m.loft([{ y: 0.06, w: 0.36, d: 0.28 }, { y: 1.65, w: 0.36, d: 0.27 }, { y: 2.64, w: 0.44, d: 0.29 }, { y: 2.96, w: 0.16, d: 0.15 }], 5, (i, a, o) => {
          const shirtV = i >= 2 && Math.cos(a) > 0.72;
          if (shirtV) { o.u = 0; [o.r, o.g, o.b] = SHIRT_WHITE; return; }
          [o.r, o.g, o.b] = shade(suit, i === 0 ? 0.84 : i === 1 ? 0.94 : 1.08);
        });
        m.take(HAT_DARK);
        m.loft([{ y: 2.9, z: 0.01, w: 0.18, d: 0.18 }, { y: 3.24, z: 0.01, w: 0.27, d: 0.3 }, { y: 3.48, w: 0.16, d: 0.19 }, { y: 3.52, w: 0 }], 5, (i, a, o) => {
          const face = i === 0 && Math.cos(a) > 0.5;
          [o.r, o.g, o.b] = face ? shade(SKIN, 0.85) : shade(HAT_DARK, i === 1 ? 0.9 : 1);
        });
      }
      m.take(WHITE);
      return;
    }
    const cloak = m.take(hood ? WOOL : 'dye');
    m.loft([{ y: 0, w: veil ? 0.49 : 0.47, d: veil ? 0.42 : 0.41 }, { y: 1.95, w: veil ? 0.45 : 0.37, d: veil ? 0.35 : 0.29 }, { y: 2.64, w: veil ? 0.44 : 0.46, d: 0.3 }, { y: 2.95, w: 0.17, d: 0.16 }], 5, (i, a, o) => {
      [o.r, o.g, o.b] = shade(cloak, (i === 0 ? 0.72 : i === 1 ? 0.88 : 1) * (Math.cos(a) > 0.9 ? 0.82 : 1));
    });
    const cloth = m.take(hood ? 'dye' : LINEN);
    const tint = m.dye;
    m.loft([{ y: 2.9, z: 0.01, w: 0.19, d: 0.18 }, { y: 3.24, z: 0.02, w: 0.2, d: 0.22 }, { y: 3.45, w: 0 }], 5, (i, a, o) => {
      const face = i < 2 && Math.cos(a) > 0.9;
      o.u = face ? 0 : tint;
      [o.r, o.g, o.b] = face ? shade(SKIN, i ? 1 : 0.6) : shade(cloth, i ? 1 : 0.8);
    });
    if (veil) {
      m.take(LINEN);
      m.grid(2, 6, (i, j, o) => {
        const a = lerp(0.7, TAU - 0.7, j / 6);
        o.x = Math.sin(a) * [0.49, 0.25, 0][i]!;
        o.y = [2.38, 3.3, 3.48][i]!;
        o.z = Math.cos(a) * [0.39, 0.26, 0][i]! - (i ? 0 : 0.09);
        [o.r, o.g, o.b] = shade(LINEN, 0.9 + 0.1 * Math.cos(a));
      });
    }
    m.take(WHITE);
    }));
    if (veil) shape.userData.woman = { place, key: `distant ${variant}`, tier: 'tiny', seated: false };
    return shape;
  };
  const man = kit.figure('man', 'far', {
    ...MAN, robe: 'dye', open: WOOL, mantle: undefined, sash: undefined, hatTint: LINEN, hair: BROWN_HAIR,
  }, { right: [-0.12, 2.02, 0.5], left: [0.14, 2.1, 0.52] });
  const chabad = modern
    ? kit.figure('man chabad', 'far', { robe: 'dye', modern: 'chabad', shirt: SHIRT_WHITE, hat: 'fedora', hatTint: HAT_DARK, hair: DARK_HAIR, beard: 0.26, sleeve: 0.095, feet: true }, { right: [-0.12, 2.02, 0.5], left: [0.14, 2.1, 0.52] })
    : man;
  const brisk = modern
    ? kit.figure('man brisk', 'far', { robe: 'dye', modern: 'brisk', shirt: SHIRT_WHITE, hat: 'uphat', hatTint: HAT_DARK, hair: DARK_HAIR, beard: 0.32, sleeve: 0.095, feet: true }, { right: [-0.12, 2.02, 0.5], left: [0.14, 2.1, 0.52] })
    : man;
  const flatHat = modern
    ? kit.figure('man flat hat', 'far', { robe: 'dye', modern: 'flat_hat', shirt: SHIRT_WHITE, hat: 'homburg', hatTint: HAT_DARK, hair: DARK_HAIR, beard: 0.22, sleeve: 0.095, feet: true }, { right: [-0.12, 2.02, 0.5], left: [0.14, 2.1, 0.52] })
    : man;
  const chazonIsh = modern
    ? kit.figure('man chazon ish', 'far', { robe: 'dye', modern: 'chazon_ish', shirt: SHIRT_WHITE, hat: 'kippah', hatTint: linear(0x111216), hair: DARK_HAIR, beard: 0.30, sleeve: 0.095, feet: true }, { right: [-0.12, 2.02, 0.5], left: [0.14, 2.1, 0.52] })
    : man;
  const yerushalmi = modern
    ? kit.figure('man yerushalmi', 'far', { robe: YERUSHALMI_GOLD, modern: 'yerushalmi', shirt: SHIRT_WHITE, hat: 'shtreimel', hair: DARK_HAIR, beard: 0.34, sleeve: 0.095, feet: true }, {
      right: [-0.24, 1.78, 0.42], left: [0.24, 1.82, 0.44], elbows: { right: [-0.55, -1.0, 0.05], left: [0.55, -1.0, 0.05] },
    })
    : man;
  const chassidish = modern
    ? kit.figure('man chassidish', 'far', { robe: 'dye', modern: 'chassidish', shirt: SHIRT_WHITE, hat: 'shtreimel', hair: DARK_HAIR, beard: 0.34, sleeve: 0.095, feet: true }, { right: [-0.12, 2.02, 0.5], left: [0.14, 2.1, 0.52] })
    : man;
  const spodik = modern
    ? kit.figure('man spodik', 'far', { robe: 'dye', modern: 'chassidish', shirt: SHIRT_WHITE, hat: 'spodik', hair: DARK_HAIR, beard: 0.34, sleeve: 0.095, feet: true }, { right: [-0.12, 2.02, 0.5], left: [0.14, 2.1, 0.52] })
    : man;
  const datiLeumi = modern
    ? kit.figure('man dati leumi', 'far', { robe: 'dye', modern: 'dati_leumi', shirt: SHIRT_WHITE, hat: 'serugah', hair: BROWN_HAIR, beard: 0.1, sleeve: 0.095, feet: true }, { right: [-0.12, 2.02, 0.5], left: [0.14, 2.1, 0.52] })
    : man;
  const sefardi = modern
    ? kit.figure('man sefardi', 'far', { robe: 'dye', modern: 'sefardi', shirt: SHIRT_WHITE, hat: 'kippah', hatTint: KIPPAH_DARK, hair: DARK_HAIR, beard: 0.16, sleeve: 0.095, feet: true }, { right: [-0.12, 2.02, 0.5], left: [0.14, 2.1, 0.52] })
    : man;
  const modox = modern
    ? kit.figure('man modox', 'far', { robe: 'dye', modern: 'modox', shirt: SHIRT_SKY, hat: 'kippah', hatTint: KIPPAH_DARK, hair: BROWN_HAIR, beard: 0.09, sleeve: 0.095, feet: true }, { right: [-0.12, 2.02, 0.5], left: [0.14, 2.1, 0.52] })
    : man;
  const distantBase = distant(false);
  const veiledBase = distant(false, true);
  const woman = kit.figure('woman', 'far', { woman: place, robe: 'dye', hat: 'veil', hatTint: linear(0xe6dcc8), beard: 0 }, { right: [-0.12, 2, 0.5], left: [0.12, 2.05, 0.52] });
  const womanTichel = modern
    ? kit.figure('woman tichel', 'far', { woman: place, robe: 'dye', modern: 'woman', hat: 'veil', hatTint: TICHEL_PLUM, hair: DARK_HAIR, beard: 0, sleeve: 0.095 }, { right: [-0.12, 2, 0.5], left: [0.12, 2.05, 0.52] })
    : woman;
  const womanSheitel = modern
    ? kit.figure('woman sheitel', 'far', { woman: place, robe: 'dye', modern: 'woman', hat: 'sheitel', hatTint: SHEITEL_BROWN, hair: SHEITEL_BROWN, beard: 0, sleeve: 0.095 }, { right: [-0.12, 2, 0.5], left: [0.12, 2.05, 0.52] })
    : woman;
  const womanHat = modern
    ? kit.figure('woman hat', 'far', { woman: place, robe: 'dye', modern: 'woman', hat: 'beret', hatTint: BERET_NAVY, hair: DARK_HAIR, beard: 0, sleeve: 0.095 }, { right: [-0.12, 2, 0.5], left: [0.12, 2.05, 0.52] })
    : woman;
  return {
    veiled: veiledBase,
    veiledTichel: modern ? distant(false, true, 'tichel') : veiledBase,
    veiledSheitel: modern ? distant(false, true, 'sheitel') : veiledBase,
    distant: distantBase,
    hooded: distant(true),
    chassidishFar: modern ? distant(false, false, 'chassid') : distantBase,
    yerushalmiFar: modern ? distant(false, false, 'yerushalmi') : distantBase,
    flatHatFar: modern ? distant(false, false, 'flatHat') : distantBase,
    // The last rows of a great crowd: hardly more than a silhouette and a head.
    faint: kit.shape(`faint${eraTag}`, () => model((m) => {
      m.alive = 1;
      const cloak = m.take('dye');
      m.loft([{ y: 0, w: modern ? 0.38 : 0.46, d: modern ? 0.32 : 0.4 }, { y: 2.6, w: 0.45, d: 0.31 }, { y: 2.95, w: 0.15 }], 4, (i, _, o) => { [o.r, o.g, o.b] = shade(cloak, i ? 1 : 0.74); });
      const headCol = modern ? HAT_DARK : LINEN;
      m.take(headCol);
      m.loft([{ y: 2.9, w: 0.19 }, { y: 3.28, w: modern ? 0.24 : 0.2 }, { y: 3.48, w: 0 }], 4, (i, _, o) => { [o.r, o.g, o.b] = shade(headCol, i ? 1 : 0.7); });
      m.take(WHITE);
    })),
    man,
    chabad,
    brisk,
    flatHat,
    chazonIsh,
    yerushalmi,
    chassidish,
    spodik,
    datiLeumi,
    sefardi,
    modox,
    elder: kit.figure('elder', 'far', { ...MAN, robe: linear(0xd9ccb2), open: LINEN, mantle: undefined, sash: undefined, hatTint: 'dye', hair: GREY_HAIR, beard: 0.2 }),
    praying: kit.figure('praying', 'far', { ...MAN, robe: 'dye', mantle: undefined, sash: LEATHER, hatTint: WOOL }, { right: [-0.5, 3, 0.75], left: [0.5, 3, 0.75], nod: -0.15 }),
    woman,
    womanTichel,
    womanSheitel,
    womanHat,
    child: kit.figure('child', 'far', { robe: 'dye', hat: 'bare', beard: 0 }),
  };
}

/** An elder of the people, or a prince of a tribe. */
const elderWithStaff = (kit: Kit): THREE.BufferGeometry => kit.figure('elder with a staff', 'far', {
  robe: linear(0xe0d5bf), mantle: 'dye', hat: 'turban', hatTint: LINEN, hair: GREY_HAIR, beard: 0.26, sleeve: 0.15,
}, { right: [-0.46, 2.25, 0.74] }, (m, { right }) => {
  m.limb([v3(right.x, 0, right.z + 0.1), right.clone().add(v3(0, 0.6, 0.02))], [0.04, 0.034], 4, DARK_WOOD, true);
});

/** One who sits on the bench of a laid table and eats. */
const guestAtTable = (kit: Kit): THREE.BufferGeometry => kit.figure('guest at the table', 'far', {
  ...MAN, robe: 'dye', mantle: undefined, sash: LEATHER, hatTint: WOOL,
}, { seat: 0.95, right: [-0.2, 1.98, 0.8], left: [0.34, 1.75, 0.82], nod: 0.1 }, (m, { right }) => {
  m.ball(right.clone().add(v3(0, 0.06, 0.08)), v3(0.1, 0.07, 0.1), linear(0xb9803f), 4, 2);
});

type Plot = readonly [x0: number, x1: number, z0: number, z1: number];
type Exclusion = (x: number, z: number) => boolean;
interface Field {
  box: Plot;
  floor: number;
  blocked?: Exclusion;
}

// Inset from the walls, away from the altar, the ramp and its circuits. The flanks of
// Ezras Yisrael also leave the Nikanor chambers, the Duchan and the gate guards clear.
function innerCourt(era: TempleEraId): Field {
  if (isTent(era)) return {
    // The pegs reach 2.9 amos into the Mishkan. At Shiloh benches flank
    // the three stone tables along the northern wall.
    box: [-87, -43, -21, 21], floor: era === 'shiloh' ? 0.05 : 0.04,
    blocked: (x, z) => Math.abs(z) < 8 || (x > -66 && x < -52 && z < 16 && z > 0)
      || (era === 'shiloh' && z < -16.8 && (Math.abs(x + 80) < 3.5 || Math.abs(x + 68) < 3.5)),
  };
  if (era === 'bayis_rishon') return {
    box: [6, 22, -63, 63], floor: 0.06, blocked: (x, z) => Math.abs(z) < 23 && (x > 15 || x < 9 || Math.abs(z) < 10),
  };
  if (era === 'bayis_shlishi') return {
    box: [24, 46, -47, 47], floor: 4, blocked: (x, z) =>
      (z > 18 && x > 39) || (Math.abs(z) < 22 && (x > 28 || Math.abs(z) < 8)),
  };
  const zMax = era === 'bayis_sheni' ? 54.8 : 64;
  return {
    box: [15.2, 23.5, -zMax, zMax], floor: 13.54,
    blocked: (x, z) => Math.abs(z) < 3 || (Math.abs(z) >= 11 && Math.abs(z) < 27)
      || (x - 18.4) ** 2 + (Math.abs(z) - 7.2) ** 2 < 2.2 ** 2,
  };
}

const camp: Field = { box: [-33, -3, -23, 23], floor: 0.04 };

/** The Shittos that change crowds or festival rite props. See `setShittah`. */
const shittos = {
  soregChel: false,
  ezrasNashim: false,
  mikdashShofar: 'mishnah_ibex' as 'mishnah_ibex' | 'rambam_ram',
  sukkosAravahCircuit: 'rambam_lulav' as 'rambam_lulav' | 'rashi_aravah',
  hakhelBimahLocation: 'ezras_nashim' as 'ezras_nashim' | 'azarah_court' | 'har_habayis_plaza',
};

/** Festival figures and Temple solids share the same scaled parent. Probe in canonical
 * amos so changing the amah scales the body and the clearance together. */
function festivalGround(era: TempleEraId) {
  const ground = new WalkGround();
  ground.setEra(era);
  ground.setShittah({
    ezrasNashim: shittos.ezrasNashim ? 'included' : 'omitted',
    outerCourt: shittos.soregChel ? 'soreg_chel' : 'yechezkel_open',
  });
  const enclosed = era === 'bayis_shlishi' && shittos.ezrasNashim;
  const court = EZRAS_NASHIM_THIRD;
  const floor = (x: number, z: number, y: number): number =>
    enclosed && x > court.x[0] && x < court.x[1] - court.wall && Math.abs(z) < court.half - court.wall ? court.floor : y;

  // Walkers can climb a low riser. A stationary figure needs level ground even
  // on the first tread. Overlap the walker's probes from head to foot when prone.
  function clear(x: number, y: number, z: number, radius: number, prone = false): boolean {
    const west = prone ? x - 2.1 : x - radius;
    const east = prone ? x + 1.7 : x + radius;
    if (prone && (era === 'bayis_sheni' || era === 'bayis_sheni_ezra')
      && west <= -32 && east >= -51 && Math.abs(z) <= 12 + radius) return false;
    const inset = Math.max(0, radius - ground.girthAmos);
    const n = prone ? 6 : 1;
    for (let i = 0; i <= n; i++) {
      const px = lerp(west + ground.girthAmos, east - ground.girthAmos, i / n);
      if (ground.cameraFloor(px, z, y + 0.09, 0) !== null) return false;
      if (ground.blocked(px, z - inset, y) || ground.blocked(px, z + inset, y)) return false;
    }
    return true;
  }
  return { floor, clear };
}

/** Public floor at each site. Only the later Second Temple has four walled corners and a gallery. */
function outerCourt(era: TempleEraId): Field {
  if (isTent(era)) return innerCourt(era);
  if (era === 'bayis_rishon') return { box: [37, 81, -96, 96], floor: 0.03, blocked: (x, z) => x > 76 && Math.abs(z) < 9 };
  if (era === 'bayis_shlishi') {
    const stream = (z: number): boolean => Math.abs(z - 3) < 2.2;
    // The walled court (x = 100 to 186, |z| ≤ 67.5, paved at 0.07). The fifteen round steps reach x = 120.5, and the corner Lishkos fill
    // x ≤ 124.5 and x ≥ 161.5 beyond |z| = 43. The gallery stands on posts at |z| = 61.3 and at x ≥ 179.5.
    if (shittos.ezrasNashim) return {
      box: [126, 178, -58, 58], floor: 0.07, blocked: (x, z) => stream(z) || (Math.abs(z) > 41 && x > 159.5),
    };
    // The Soreg is at x = 121, and the twelve steps of the Chel rise to 4 amos in the ten amos inside it (x = 111 to 121).
    if (shittos.soregChel) return { box: [123, 197, -75, 75], floor: 0, blocked: (_, z) => stream(z) };
    // Beyond the eight steps, before the raised pavement. The stream runs east at z = 3.
    return { box: [113, 197, -75, 75], floor: 0, blocked: (_, z) => stream(z) };
  }
  // The round steps of Nikanor (radius 16 about x = 28) rise from the court of the women, in the Second Temple of Ezra as in Herod's.
  if (era === 'bayis_sheni_ezra') {
    const bases: readonly (readonly [number, number])[] = [[50, 9.5], [145, 9.5], [52, 47.5], [95.5, 47.5], [139, 47.5]];
    return {
      box: [38, 157, -56, 56], floor: 6.04,
      blocked: (x, z) => (x - 28) ** 2 + z * z < 16 ** 2
        || bases.some(([bx, bz]) => (x - bx) ** 2 + (Math.abs(z) - bz) ** 2 < 1.2 ** 2),
    };
  }
  return {
    box: [31, 154, -56.6, 56.6], floor: 6.04, blocked: (x, z) =>
      (Math.abs(z) > 26 && (x < 70 || x > 121)) || (x - 28) ** 2 + z * z < 16 ** 2,
  };
}

function fill(field: Field, seed: number, count: number, gap: number, avoid?: Exclusion): Vec3[] {
  return scatter(seed, count, field.box, gap, (x, z) => !!(field.blocked?.(x, z) || avoid?.(x, z)))
    .map(([x, z]) => [x, field.floor, z]);
}

const courtSource = (era: TempleEraId): string => isTent(era) ? 'mishkan_courtyard_pillars'
  : era === 'bayis_shlishi' || era === 'bayis_rishon' ? 'outer_court_ritzpah' : 'sheni_ezras_nashim';

type CrowdStyle = 'men' | 'families' | 'women' | 'lambs';

/** So many of a crowd become sculpts, and only those within so many amos before the lens. Each sculpt has about a hundred times the triangles. */
const SCULPTED_OF_CROWD = 4;
const SCULPTED_WITHIN = 45;
/** Leather of shoes, light and dark. */
const SHOE_DYES = [0x4a2f1c, 0x3a2618, 0x5a3b22] as const;
/** The black shoes of a man and the dark flat ones of a woman, in the streets of the third Yerushalayim. */
const MODERN_SHOE_DYES = { man: 0x17171b, woman: 0x25222a } as const;
/** The tichel of a woman of our time. */
const SCARF_DYES = [0x77859a, 0x6d4461, 0xded2bc] as const;
/**
 * What goes with the dyed tunic of a man and with the dyed simlah of a woman, from the Mishkan to the First House: his woven sash and his
 * head cloth, her gown and her veil. The sources do not give the colours. They are those of plants and of undyed wool.
 * A veil is blue, grey-blue or green: in the shade beside her face a brown or a cream one looks like hair.
 */
const BIBLICAL_DYES = {
  sash: [0x3f5674, 0x6b3a2a, 0x8a6a3a],
  headcloth: [0xc9ae7c, 0xe2d5ba, 0x8d9474],
  gown: [0x7a4a38, 0x5d6b4c, 0x4a5a74],
  veil: [0x46607a, 0x8fa0ae, 0x5f7f68],
} as const;
const hexOf = ([r, g, b]: RGB): number => new THREE.Color(r, g, b).getHex();

/** Only the closest faces enter the shadow map. The rest share shapes, with phase and dye per instance. */
function multitude(
  kit: Kit, source: string, places: readonly Vec3[], focus: Vec3,
  style: CrowdStyle = 'men', full = 20, name = 'worshipers', sortFrom?: Vec3,
  focusProps?: readonly string[], ground: WomanPlace = 'holy',
): THREE.Mesh[] {
  if (!places.length) return [];
  const modern = kit.era === 'bayis_shlishi';
  const { man, chabad, brisk, flatHat, chazonIsh, yerushalmi, chassidish, spodik, datiLeumi, sefardi, modox, elder, praying, woman, womanTichel, womanSheitel, womanHat, child, distant, hooded, chassidishFar, yerushalmiFar, flatHatFar, veiled, veiledTichel, veiledSheitel, faint } = people(kit, ground);
  const modernMen = [chabad, brisk, flatHat, datiLeumi, chassidish, chazonIsh, yerushalmi, spodik, sefardi, modox] as const;
  const modernWomen = [womanTichel, womanSheitel, womanHat] as const;
  const modernWomenFar = [veiledTichel, veiledSheitel, veiled] as const;
  const lambArms = [
    { right: [-0.26, 2.14, 0.36] as Vec3, left: [0.22, 2.22, 0.42] as Vec3, elbows: { right: [-0.95, -0.78, -0.14] as Vec3, left: [0.92, -0.74, -0.10] as Vec3 } },
    { right: [-0.22, 2.04, 0.34] as Vec3, left: [0.27, 2.12, 0.40] as Vec3, elbows: { right: [-0.92, -0.82, -0.10] as Vec3, left: [0.96, -0.76, -0.14] as Vec3 } },
    { right: [-0.28, 2.20, 0.41] as Vec3, left: [0.20, 2.10, 0.35] as Vec3, elbows: { right: [-0.96, -0.72, -0.12] as Vec3, left: [0.90, -0.80, -0.12] as Vec3 } },
    { right: [-0.23, 2.08, 0.35] as Vec3, left: [0.25, 2.18, 0.44] as Vec3, elbows: { right: [-0.90, -0.80, -0.14] as Vec3, left: [0.95, -0.75, -0.10] as Vec3 } },
  ] as const;
  const bearers = style === 'lambs'
    ? modern
      ? [
          kit.figure('lamb bearer chabad', 'mid', { robe: linear(0x1f222a), modern: 'chabad', shirt: SHIRT_WHITE, hat: 'fedora', hatTint: HAT_DARK, hair: DARK_HAIR, beard: 0.26, sleeve: 0.075, feet: true }, lambArms[0], drawCarriedLamb),
          kit.figure('lamb bearer dati', 'mid', { robe: 'dye', modern: 'dati_leumi', shirt: SHIRT_WHITE, hat: 'kippah', hatTint: SERUGAH_BLUE, hair: BROWN_HAIR, beard: 0.16, sleeve: 0.075, feet: true }, lambArms[1], drawCarriedLamb),
          kit.figure('lamb bearer chassid', 'mid', { robe: linear(0x1b1c22), modern: 'chassidish', shirt: SHIRT_WHITE, hat: 'shtreimel', hair: DARK_HAIR, beard: 0.32, sleeve: 0.075, feet: true }, lambArms[2], drawCarriedLamb),
          kit.figure('lamb bearer sefardi', 'mid', { robe: linear(0x253042), modern: 'sefardi', shirt: SHIRT_WHITE, hat: 'kippah', hatTint: KIPPAH_DARK, hair: DARK_HAIR, beard: 0.2, sleeve: 0.075, feet: true }, lambArms[3], drawCarriedLamb),
        ]
      : [kit.figure('lamb bearer', 'mid', { ...MAN, robe: 'dye', mantle: undefined, sash: LEATHER, hatTint: LINEN }, lambArms[0], drawCarriedLamb)]
    : null;
  const farLambOnly = style === 'lambs' ? kit.shape('carried lamb far mesh', () => model((m) => {
    m.alive = 1;
    drawCarriedLambFar(m);
  })) : null;
  const makeFlock = (base: THREE.BufferGeometry, tag: string): THREE.BufferGeometry => kit.shape(`distant lamb bearer:${tag}${modern ? ':modern' : ''}`, () => {
    const merged = mergeGeometries([base, farLambOnly!]);
    return merged;
  });
  const flocks = farLambOnly
    ? modern
      ? [makeFlock(distant, 'suit'), makeFlock(hooded, 'dati'), makeFlock(flatHatFar, 'flat'), makeFlock(yerushalmiFar, 'yeru')]
      : [makeFlock(distant, 'anc'), makeFlock(hooded, 'ancHood')]
    : null;
  const front: Part[] = [];
  /** Those who become sculpts, each in the dress of the era: of our time in the third House, of the Second Temple, or of the Mishkan and the First House. */
  const nearest: Part[] = [];
  const members: CastMember[] = [];
  const ofSheni = kit.era === 'bayis_sheni' || kit.era === 'bayis_sheni_ezra';
  const groups = new Map<THREE.BufferGeometry, Spot[]>();
  const focusShots = focusProps ? kit.shotsForProps(focusProps) : undefined;
  const rank = (at: Vec3): number => {
    if (sortFrom) return (at[0] - sortFrom[0]) ** 2 + (at[1] - sortFrom[1]) ** 2 + (at[2] - sortFrom[2]) ** 2;
    return kit.viewDistance(at, focusShots);
  };
  const ordered = places.map((at) => ({ at, distance: rank(at) }))
    .filter(({ distance }) => distance > 0).sort((a, b) => a.distance - b.distance);
  ordered.forEach(({ at, distance }, i) => {
    const small = style === 'families' && i % 7 === 3;
    const mother = style === 'women' || (style === 'families' && i % 3 === 1);
    const lowDetail = i >= full;
    // Subtle deterministic jitter on low-detail crowd rows so formations read organically instead of rigid grids.
    const jx = lowDetail ? Math.sin(i * 12.9898 + 1.3) * 0.24 : 0;
    const jz = lowDetail ? Math.sin(i * 78.233 + 2.7) * 0.24 : 0;
    const jy = lowDetail ? Math.sin(i * 4.17 + 0.9) * 0.12 : Math.sin(i * 2.7) * 0.13;
    const spot: Spot = {
      at: lowDetail ? [at[0] + jx, at[1], at[2] + jz] : at,
      color: mother ? womanDyeOf(i, modern) : dyeOf(i),
      turn: heading(focus[0] - at[0], focus[2] - at[2]) + jy,
      size: small ? 0.56 + (i * 0.31) % 0.18 : (mother ? 0.9 : 0.95) + (i * 0.37) % 0.1,
    };
    if (i < full) {
      const shape = bearers ? bearers[i % bearers.length]! : (small
        ? child
        : mother
          ? (modern ? modernWomen[i % modernWomen.length]! : woman)
          : i % 6 === 2
            ? elder
            : i % (modern ? 12 : 6) === 0
              ? praying
              : modern
                ? modernMen[i % modernMen.length]!
                : man);
      const zone = ofSheni ? 0 : kedushahZoneAt(kit.era, at[0], at[2]).level;
      const asset = ofSheni ? (shape === woman ? 'hero_pilgrim_woman_sculpt' : shape === man ? 'hero_pilgrim_man_sculpt' : null)
        // A Yisrael goes into Ezras Kohanim, and into the court of the Mishkan, only for his own offering (Keilim 1:8), so nobody of a crowd is shown close by there.
        : zone >= 7 ? null
          : modern ? (modernWomen.includes(shape) ? 'hero_shlishi_woman_sculpt' : modernMen.includes(shape) ? 'hero_shlishi_man_sculpt' : null)
            : shape === woman ? 'hero_biblical_woman_sculpt' : shape === man ? 'hero_biblical_man_sculpt' : null;
      if (asset && distance < SCULPTED_WITHIN ** 2 && members.length < SCULPTED_OF_CROWD) {
        nearest.push({ ...spot, shape });
        // The sculpt of a woman is already smaller than that of a man.
        const root = castRoot(`${name}, sculpted ${members.length + 1}`, source, { ...spot, size: spot.size! + (mother ? 0.08 : 0) });
        const dye = hexOf(spot.color!);
        const shoes = modern ? MODERN_SHOE_DYES[mother ? 'woman' : 'man'] : SHOE_DYES[i % SHOE_DYES.length]!;
        const { sash, headcloth, gown, veil } = BIBLICAL_DYES;
        members.push({
          root, asset,
          ...(modern ? { cloth: dye, ...(mother ? { scarf: SCARF_DYES[i % SCARF_DYES.length]! } : {}) }
            : ofSheni ? (mother ? { mantle: dye } : { cloth: hexOf(WOOL), mantle: dye })
              : mother ? { cloth: gown[members.length % 3]!, mantle: dye, scarf: veil[members.length % 3]! }
                : { mantle: dye, sash: sash[members.length % 3]!, scarf: headcloth[(i + members.length) % 3]! }),
          // In the first and the third House the place itself decides, for crowds also stand on the way to the Parah, outside Har HaBayis (Berachos 9:5).
          // Around the Mishkan all are barefoot, like the simple people beside them (`townPlace`).
          ...((ofSheni ? ground === 'street' : zone < 3 && !isTent(kit.era)) ? { shoes } : {}),
        });
      } else front.push({ ...spot, shape });
    } else {
      const shape = flocks ? flocks[i % flocks.length]! : (small
        ? (modern ? hooded : distant)
        : mother
          ? (modern ? modernWomenFar[i % modernWomenFar.length]! : veiled)
          : distance > 45 ** 2
            ? faint
            : modern
              ? (i % 7 === 1 ? hooded : i % 7 === 2 ? chassidishFar : i % 7 === 3 ? yerushalmiFar : i % 7 === 4 ? flatHatFar : distant)
              : (i % 3 ? distant : hooded));
      let group = groups.get(shape);
      if (!group) groups.set(shape, group = []);
      group.push(spot);
    }
  });
  const meshes: THREE.Mesh[] = front.length ? [kit.still(name + ' in front', source, front)] : [];
  if (nearest.length) {
    const simple = kit.still(name + ' nearest', source, nearest);
    castOf.set(simple, { members, simple: [simple] });
    meshes.push(simple);
  }
  for (const [shape, spots] of groups) meshes.push(kit.many(name, source, shape, spots, { shadow: false }));
  return meshes;
}

/** The pools, the fields and the market of Yerushalayim lie outside the Mount. In the eras of the Mishkan the same scenes are at the gate of the court. */
const townPlace = (era: TempleEraId): WomanPlace => isTent(era) ? 'holy' : 'street';

/** Two rows on each of the three galleries, on the boards and on the second riser. */
function galleries(kit: Kit, era: TempleEraId, focus: Vec3): THREE.Mesh[] {
  if (era !== 'bayis_sheni') return [];
  const { levels, nashim: { x0, x1, halfWidth } } = ERA_LAYOUT.bayis_sheni;
  const places: Vec3[] = [];
  // The four 40-amah corner chambers are unroofed (Middos 2:5), so the gallery runs only between them. Nobody stands over them.
  const { corner } = SECOND_TEMPLE_GALLERY;
  const rail = halfWidth - corner;
  for (const [row, depth] of [5.6, 2.25].entries()) {
    const y = levels.nashim + SECOND_TEMPLE_GALLERY.rise + 0.45 + row * 1.2;
    for (const sign of [-1, 1]) {
      for (let x = x0 + corner + 1 + row; x < x1 - corner - 1; x += 1.85) {
        if (Math.abs(x - 95.5) > 6) places.push([x, y, sign * (halfWidth - depth)]);
      }
    }
    for (let z = -rail + 1 + row; z < rail - 1; z += 1.85) {
      if (Math.abs(z) > 6) places.push([x1 - depth, y, z]);
    }
  }
  return multitude(kit, courtSource(era), places, focus, 'women', 0, 'women in the galleries');
}

/** A small part of the congregation fits beside the Duchan. The rest face west from the outer court. */
function congregation(kit: Kit, era: TempleEraId, focus: Vec3, total: number, seed: number, avoid?: Exclusion): THREE.Mesh[] {
  const tent = isTent(era);
  const inside = tent ? Math.round(total / 10) : Math.min(150, Math.round(total * 0.23));
  const inner = fill(innerCourt(era), seed, inside, 1.45, avoid);
  const outer = tent ? [] : fill(outerCourt(era), seed + 1, total - inside, 1.52, avoid);
  return [
    ...multitude(kit, tent ? courtSource(era) : 'azarah', inner, focus, 'men', 18),
    ...multitude(kit, courtSource(era), outer, focus, 'families', 10),
  ];
}

/** A prostrate figure needs four amos lengthwise but much less room shoulder to shoulder.
 * Stagger the ranks, then sample without replacement so small gatherings cover both flanks. */
function bowingMultitude(kit: Kit, era: TempleEraId, dedication: boolean): THREE.Mesh[] {
  const rand = randomFrom(dedication ? 71 : 41);
  const ground = festivalGround(era);
  const rows = (field: Field, count: number): Spot[] => {
    const [x0, x1, z0, z1] = field.box;
    const spots: Spot[] = [];
    for (let z = z0 + 0.5; z < z1; z += 1.38) {
      for (let x = x0 + 2 + rand() * 0.3; x < x1 - 1.5; x += 4.1) {
        if (field.blocked?.(x - 2, z) || field.blocked?.(x, z) || field.blocked?.(x + 1.6, z)) continue;
        const at: Vec3 = [x, field.floor, z];
        if (!kit.viewDistance(at) || !ground.clear(x, field.floor, z, 0.6, true)) continue;
        spots.push({ at, turn: WEST, color: dyeOf(spots.length), size: 0.94 + rand() * 0.07 });
      }
    }
    for (let i = spots.length - 1; i > 0; --i) {
      const j = Math.floor(rand() * (i + 1));
      [spots[i], spots[j]] = [spots[j]!, spots[i]!];
    }
    return spots.slice(0, count);
  };
  const tent = isTent(era);
  const target = tent ? (dedication ? 170 : 108) : dedication ? 2050 : 720;
  const spots = rows(innerCourt(era), tent ? target : 110);
  if (!tent) spots.push(...rows(outerCourt(era), target - spots.length));
  if (spots.length < target) {
    // Overflow beyond the Soreg, or around the north and south sides of the First Temple.
    const extra: Field = tent ? camp : era === 'bayis_rishon'
      ? { box: [-150, 30, -101, 101], floor: 0.03, blocked: (_, z) => Math.abs(z) < 74 }
      : { box: [era === 'bayis_shlishi' ? 198 : 180, 223, -98, 98], floor: 0.04, blocked: (_, z) => Math.abs(z) < 7 };
    spots.push(...rows(extra, target - spots.length));
  }
  // At this distance four sides of a folded cloak, the headcloth and two extended
  // sleeves are enough. Keep the detailed prostration beside the steps of the Ulam.
  const modernBowing = era === 'bayis_shlishi';
  // Lift prostrating Bayis Shlishi suit tones slightly into dignified readable charcoal/navy/slate so rows never read as charred black planks on pale marble.
  const bowingModernPalette: readonly RGB[] = [
    0x414858, 0x354b72, 0x4f5f7a, 0x564840, 0x5b6472, 0x3c4860, 0x485060, 0x3f5476,
  ].map(linear);
  const bowingSpots = modernBowing
    ? spots.map((s, i) => ({ ...s, color: bowingModernPalette[(i * 5 + Math.floor(i / bowingModernPalette.length) * 3) % bowingModernPalette.length]! }))
    : spots;
  const bowing = kit.shape(`bowing in the distance${modernBowing ? ':modern' : ''}`, () => model((m) => {
    const suit = m.take('dye');
    m.loft([
      { y: 0.1, z: -1.55, w: 0.28, d: 0.1, pitch: EAST }, { y: 0.16, z: -0.82, w: 0.35, d: 0.16, pitch: EAST },
      { y: 0.27, z: -0.05, w: 0.40, d: 0.26, pitch: EAST }, { y: 0.24, z: 0.64, w: 0.44, d: 0.22, pitch: EAST },
      { y: 0.18, z: 0.90, w: 0.18, d: 0.14, pitch: EAST },
    ], 5, (i, a, o) => {
      [o.r, o.g, o.b] = shade(suit, (i === 0 ? 0.78 : i === 3 ? 1.12 : 1.0) * (Math.cos(a) < -0.45 ? 0.72 : 1.0));
    });
    if (modernBowing) {
      // Subtle crisp white shirt collar/shoulder strip separating coat from head/hat.
      m.take(SHIRT_WHITE);
      m.loft([
        { y: 0.23, z: 0.72, w: 0.28, d: 0.17, pitch: EAST },
        { y: 0.21, z: 0.90, w: 0.22, d: 0.15, pitch: EAST },
      ], 5, (_, __, o) => { [o.r, o.g, o.b] = shade(SHIRT_WHITE, 0.92); });
    }
    for (const side of [-1, 1]) {
      const armCol = m.take(modernBowing ? 'dye' : WHITE);
      m.limb([v3(side * 0.35, 0.17, 0.64), v3(side * 0.43, 0.11, 1.24), v3(side * 0.30, 0.08, 1.68)], [0.125, 0.105, 0.09], 3, armCol);
      m.take(SKIN);
      m.limb([v3(side * 0.30, 0.08, 1.66), v3(side * 0.26, 0.05, 1.98)], [0.068, 0.048], 3, SKIN, true);
    }
    if (modernBowing) {
      m.take(SKIN);
      m.ball(v3(0, 0.17, 1.06), v3(0.18, 0.16, 0.19), shade(SKIN, 0.9), 4, 2);
      const hatCol = linear(0x282d38);
      m.take(hatCol);
      m.ball(v3(0, 0.24, 1.15), v3(0.21, 0.17, 0.24), hatCol, 5, 2);
    } else {
      m.take(LINEN);
      m.ball(v3(0, 0.21, 1.12), v3(0.2, 0.2, 0.26), LINEN, 4, 2);
    }
    m.take(WHITE);
  }));
  const meshes = [kit.many('people who bow', tent ? courtSource(era) : 'azarah', bowing, bowingSpots, { shadow: false })];
  if (!tent) {
    const box: Plot = era === 'bayis_rishon' ? [-46, -26, -23, -10]
      : era === 'bayis_shlishi' ? [-38, -21, -37, -14] : [-44, -31, -36, -14];
    const priests = rows({ box, floor: FESTIVAL_SITES[era].altar.center[1] }, 20);
    const priest = kit.shape('bowing Kohen', () => model((m) => sculptBowing(m, KOHEN)));
    meshes.push(kit.many('Kohanim who bow', 'kohen_hedyot', priest, priests, { shadow: false }));
  }
  return meshes;
}

// ---------------------------------------------------------------------------
// Pesach
// ---------------------------------------------------------------------------

/** A bowl for the blood. Its bottom is pointed, so that no one can set it down. Pesachim 5:5. */
function mizrakShape(): THREE.BufferGeometry {
  return model((m) => {
    m.dye = 1;
    m.metal = 1;
    m.turned([[0, -0.36], [0.11, -0.22], [0.25, -0.02], [0.335, 0.12], [0.285, 0.08], [0.14, -0.08], [0, -0.12]], 8, { color: (i) => shade(WHITE, i > 3 ? 0.8 : 1) });
  });
}

/** Levi'im who sing on their platform. Each has a place, and the whole choir faces the altar. */
function choirPlaces(era: TempleEraId, site: FestivalSite): (readonly [number, number, number])[] {
  const [x, y] = site.duchan;
  if (isTent(era)) return range(6).map((i) => [x + 2.4, y, (i - 2.5) * 1.7] as const);
  // In the first Temple the platforms leave the way to the gate open.
  if (era === 'bayis_rishon') return range(10).map((i) => [x - 0.8, y, (i % 2 ? 1 : -1) * (8 + (i >> 1) * 2.6)] as const);
  if (era === 'bayis_shlishi') return range(10).map((i) => [x - 0.8, y, (i % 2 ? 1 : -1) * (7.2 + (i >> 1) * 2.5)] as const);
  return range(12).map((i) => [x - 0.1, y + 0.04, (i - 5.5) * 2.5] as const);
}

function choir(kit: Kit): Record<'singer' | 'distant' | 'flute' | 'trumpet' | 'lyre' | 'harp', THREE.BufferGeometry> {
  return {
    distant: kit.figure('singer', 'far', LEVI, { right: [-0.34, 2.2, 0.62], left: [0.36, 2.25, 0.6], nod: -0.16 }),
    singer: kit.figure('singer', 'mid', LEVI, { right: [-0.34, 2.2, 0.62], left: [0.36, 2.25, 0.6], nod: -0.16 }),
    flute: kit.figure('flute', 'mid', LEVI, { left: [0.1, 2.45, 0.75], right: [-0.1, 2.3, 0.85] }, (m, { mouth }) => {
      for (const s of [-1, 1]) m.limb([mouth, mouth.clone().add(v3(s * 0.12, -0.72, 0.66))], [0.028, 0.045], 5, linear(0x9a6a3a));
    }),
    trumpet: kit.figure('chatzotzros', 'mid', KOHEN, {
      right: [-0.1, 2.98, 0.9], left: [0.12, 2.9, 0.62], nod: -0.1,
    }, (m, { mouth }) => { drawTrumpet(m, mouth, v3(0, 0.14, 1), 'mid', 1.4); }),
    lyre: kit.figure('lyre', 'mid', LEVI, { left: [0.42, 2.0, 0.5], right: [-0.12, 2.25, 0.72], nod: 0.15 }, (m) => {
      m.within(frame(0.16, 1.72, 0.55, 0.25, -0.12), () => drawLyre(m, 'mid'));
    }),
    harp: kit.figure('harp', 'mid', LEVI, { left: [0.34, 2.3, 0.72], right: [-0.28, 2.1, 0.75], turn: 0.2 }, (m) => {
      m.within(frame(0.12, 1.12, 0.34, 0, 0.06), () => drawHarp(m, 'mid'));
    }),
  };
}

/** Static silver-±1 trumpet Kohanim at the Duchan / east Azarah edge in each era. */
function staticTrumpeters(era: TempleEraId, y: number): Standing[] {
  if (era === 'bayis_shlishi') return [-1, 1].map((s) => ({ name: `silver-${s}`, near: [31.5, 4, s * 10] as const }));
  if (era === 'bayis_sheni') return [-1, 1].map((s) => ({ name: `silver-${s}`, near: [6, y, s * 10] as const }));
  if (era === 'bayis_sheni_ezra') return [-1, 1].map((s) => ({ name: `silver-${s}`, near: [6, y, s * 5] as const }));
  if (era === 'bayis_rishon') return [-1, 1].map((s) => ({ name: `silver-${s}`, near: [13, y, s * 7] as const }));
  return [];
}

/** The whole choir with its harps, lyres and trumpets, each in his place. */
function choirParts(kit: Kit, era: TempleEraId, site: FestivalSite): Part[] {
  const { singer, distant, lyre, harp, trumpet } = choir(kit);
  const order = isTent(era) ? [trumpet, singer, harp, distant, singer, trumpet] : [trumpet, singer, harp, distant, lyre, distant, distant, lyre, distant, singer, distant, trumpet];
  return choirPlaces(era, site).map((at, i) => ({ shape: order[i % order.length]!, at, turn: WEST + Math.sin(i * 1.9) * 0.12 }));
}

/** A bronze cup with its lip near this point. */
function drawCup(m: Model, at: V3): void {
  m.inMetal(() => m.within(frame(at.x, at.y, at.z), () => m.turned([[0.05, -0.1], [0.04, -0.02], [0.09, 0.06], [0.1, 0.16], [0.06, 0.08]], 6, { color: BRONZE })));
}

/** A table six amos long with a cloth, bread, fruit and wine, and a bench on each of its long sides. */
function laidTable(kit: Kit, tier: 'close' | 'far'): THREE.BufferGeometry {
  const near = tier === 'close';
  return kit.shape(`laid table:${tier}`, () => model((m) => {
    const oak = linear(0x8b5d38);
    const cloth = linear(0xe9e2d0);
    const folds = near ? 24 : 10;
    m.box(0, 1.52, 0, 6, 0.1, 1.6, oak, 'Y');
    for (const s of [-1, 1]) for (const d of [-1, 1]) m.box(s * 2.7, 0.74, d * 0.6, 0.16, 1.48, 0.16, oak, 'yY');
    m.box(0, 1.585, 0, 6.06, 0.03, 1.66, cloth, 'y');
    for (const d of [-1, 1]) {
      m.grid(1, folds, (i, j, o) => {
        o.x = (j / folds - 0.5) * 6.06;
        o.y = 1.59 - i * (0.42 + 0.05 * Math.sin(j * 1.9));
        o.z = d * (0.83 + i * 0.03 * Math.cos(j * Math.PI));
        [o.r, o.g, o.b] = shade(cloth, i && j % 2 ? 0.78 : 1);
      }, { outward: v3(0, 0, d) });
      m.box(0, 0.86, d * 1.75, 5.6, 0.12, 0.62, oak);
      for (const s of [-1, 1]) m.box(s * 2.4, 0.4, d * 1.75, 0.14, 0.8, 0.5, oak, 'yY');
    }
    for (const [px, pz, kind] of [[-1.7, 0.1, 'wicker'], [1.5, -0.1, 'silver']] as const) m.within(frame(px, 1.6, pz, px), () => drawBasket(m, kind, tier, 5));
    m.within(frame(0.15, 1.6, 0.18), () => drawJug(m, near ? 'mid' : 'far', linear(0xa5603c), 1.25));
    for (const [i, px] of [-2.6, -0.85, 0.75, 2.5].entries()) {
      m.ball(v3(px, 1.66, (i % 2 ? 1 : -1) * 0.42), v3(0.24, 0.09, 0.2), linear(0xb9803f), near ? 7 : 5, near ? 3 : 2);
      if (near) drawCup(m, v3(px + 0.5, 1.7, (i % 2 ? -1 : 1) * 0.4));
    }
    m.take(WHITE);
  }));
}

function buildPesach(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const { bowlRow, staves, altar } = site;
  const tent = isTent(era);
  const pieces: Piece[] = [];
  const [ax, floor] = altar.center;
  const from = toV3(bowlRow.from);
  const to = toV3(bowlRow.to);
  // Keep Bayis Shlishi Kohanim mizrak rows >= 1.5 amos clear east of the rightmost Beis HaMitbachayim flaying pillar (x = 15.95).
  if (era === 'bayis_shlishi') {
    from.x += 1.8;
    to.x += 1.8;
  }

  // --- The crowd ------------------------------------------------------------
  {
    // The active kat stands on the flanks, clear of the whole service lane from the
    // staves to the altar, the Kohanim mizrak-passing chain, and the backs of the Levi'im choir.
    const active = fill(innerCourt(era), 11, tent ? 82 : era === 'bayis_shlishi' ? 370 : era === 'bayis_rishon' ? 250 : 195, 1.4,
      (x, z) => (tent && z < 0 && x > -72 && x < -56)
        || (!tent && Math.abs(x - from.x) < 4.5 && z > from.z - 2 && z < to.z + 2)
        || (era === 'bayis_sheni' && x < 16.4 && Math.abs(z) < 16.5));
    if (!tent) {
      const flanks: readonly Plot[] = era === 'bayis_shlishi'
        ? [[-38, -20, -39, -14], [13, 22, 25, 46]]
        : era === 'bayis_rishon'
          ? [[-32, 4, -64, -50], [-32, 4, 47, 63]]
          : era === 'bayis_sheni'
            ? [[-37, 8, -54.8, -52], [-37, 8, 49, 54.8], [-2, 8, 23, 47]]
            : [[-37, 8, -64, -52], [-37, 8, 49, 63], [-2, 8, 23, 47]];
      const flankAvoid: Exclusion | undefined = era === 'bayis_rishon'
        ? (x, z) => (x + 32.2) ** 2 + (z - 51.8) ** 2 < 1.6 ** 2 || (x + 38) ** 2 + (z - 46) ** 2 < 6.8 ** 2
        : era === 'bayis_shlishi'
          ? (x, z) => x >= -36.3 && x <= -28.7 && z >= -15.5 && z <= -12.9
          : undefined;
      for (const [i, box] of flanks.entries()) {
        const count = era === 'bayis_shlishi' ? [151, 67][i]! : i === 2 ? 66 : 170;
        active.push(...fill({ box, floor, blocked: flankAvoid }, 18 + i, count, 1.4));
      }
    }
    const waiting = fill(tent ? camp : outerCourt(era), 29, tent ? 116 : era === 'bayis_shlishi' ? 1850 : 1520, 1.52,
      (_, z) => Math.abs(z) < (tent ? 3 : 5.5));
    const pesachCam: Vec3 = tent
      ? [altar.center[0] - 3, altar.center[1] + 8, altar.center[2] - 20]
      : era === 'bayis_shlishi'
        ? [altar.center[0] + 47, altar.center[1] + 7, altar.center[2] - 20]
        : era === 'bayis_rishon'
          ? [altar.center[0] + 31, altar.center[1] + 8, altar.center[2] - 22.5]
          : [altar.center[0] + 36, altar.center[1] + 7.5, altar.center[2] - 27.5];
    pieces.push(piece(['pesach_crowd', 'pesach_maklos'], [
      ...multitude(kit, tent ? courtSource(era) : 'azarah', active, altar.center, 'lambs', 24, 'the people with their lambs', pesachCam),
      ...multitude(kit, courtSource(era), waiting, site.music, 'men', 24, 'the two waiting groups'),
    ]));
  }

  // --- The rows of bowls ----------------------------------------------------
  {
    const { places, rows, gap } = bowlRow;
    const on = to.clone().sub(from).normalize();
    const across = new THREE.Vector3().crossVectors(UP, on).normalize();
    const face = heading(-Math.abs(across.x), 0);
    /** Place `k` of a row, also between two men. */
    const spot = (k: number, row: number): V3 => from.clone().lerp(to, k / (places - 1)).addScaledVector(across, (row - (rows - 1) / 2) * gap);
    // Near the eye, four men who live take the places of these two of the first row. They stand near enough to reach one another.
    const [first, last] = [3, 4];
    const pace = 0.8;
    const chainOf = (count: number, at: (i: number) => V3, between: number, man: Pick<Living, 'detail' | 'metal' | 'source'>, number = (i: number): number => i): Living[] => range(count).map((i) => ({
      role: 'kohen', action: 'pass_bowl', at: at(i).toArray(), yaw: face, gap: between * AMAH, index: number(i), count: count + 2, seed: 41 + i, name: `one who hands on the bowl ${i + 1}`, ...man,
    }));
    // "The Kohen nearest the altar dashes it once, towards the Yesod." Pesachim 5:6.
    const dashing = (at: Vec3, man: Pick<Living, 'detail' | 'metal' | 'source'>): Living => ({ role: 'kohen', action: 'slaughter_dash', at, yaw: SOUTH, seed: 47, name: 'the one nearest the altar', ...man });

    if (tent) {
      // The vessels of the altar are of bronze. Shmos 27:3. Aharon has no other Kohanim than his sons.
      const bronze = { metal: 'corinthianBronze', source: 'mishkan_bronze_altar' } as const;
      const z = altar.center[2] - altar.foot;
      const men = kit.living([...chainOf(2, (i) => v3(ax + 0.2, floor, z - 6.2 + i * 2.1), 2.1, bronze), dashing([ax, floor, z - 2], bronze)]);
      pieces.push(piece(['pesach_mizrakim'], [men.group], { update: (t) => men.update(t * pace) }));
    } else {
      const man = { detail: 0.04, source: 'avodah_mizrak' } as const;
      const near = spot(places - 1, 0);
      const men = kit.living([
        ...chainOf(4, (i) => spot(lerp(first - 1, last + 1, (i + 1) / 5), 0), spot(first - 1, 0).distanceTo(spot(last + 1, 0)) / 5, man, (i) => i + 1),
        dashing([near.x - 2.4, floor, altar.center[2] - altar.foot - 2.4], man),
      ]);
      // With the song of Hallel the view is another one, and the rows are far away.
      const chain = piece(['pesach_mizrakim'], [men.group], { unless: ['pesach_levites'] });

      const instead = (k: number, row: number): boolean => row === 0 && ((k >= first && k <= last) || k === places - 1);
      const all = range(places * rows).map((i) => ({ k: i % places, row: Math.floor(i / places) }));
      // Those whose places the chain takes come last, so that they can be left out.
      const bearers = [...all.filter(({ k, row }) => !instead(k, row)), ...all.filter(({ k, row }) => instead(k, row))].map(({ k, row }) => ({ k, row, at: spot(k, row) }));
      const few = all.filter(({ k, row }) => !instead(k, row)).length;
      const hold = { y: 2.34, z: 0.98 };
      const shape = kit.figure('bowl bearer', 'mid', KOHEN, {
        right: [-0.3, hold.y, hold.z - 0.2], left: [0.3, hold.y, hold.z - 0.2], elbows: { right: [-1, -0.8, 0], left: [1, -0.8, 0] }, nod: 0.18,
      });
      const reach = new THREE.Box3().setFromPoints([from, to]).expandByVector(v3(gap, 0, gap));
      reach.max.y += 4;
      const kohanim = kit.many('rows of Kohanim', 'avodah_mizrak', shape, bearers.map(({ at }) => ({ at: at.toArray() })), { reach });
      // "One row was all silver and one row was all gold."
      const bowls = kit.many('bowls', 'avodah_mizrak', kit.shape('mizrak', mizrakShape), bearers.map(({ at, row }) => ({ at: at.toArray(), color: [GOLD, SILVER][row % 2] })), { reach });
      const blood = kit.many('blood', 'avodah_mizrak', kit.shape('blood', () => model((m) => {
        m.grid(1, 9, (i, j, o) => {
          const a = (j / 9) * TAU;
          o.x = Math.sin(a) * 0.235 * i;
          o.y = 0.02;
          o.z = Math.cos(a) * 0.235 * i;
          [o.r, o.g, o.b] = linear(0x4a0a0c);
        }, { outward: UP });
      })), bearers.map(({ at }) => ({ at: at.toArray() })), { reach });
      const patches = kit.patches(kohanim);

      // Those who live hand on a bowl to each side in this time, and the others go with them.
      const round = PASS_SECONDS / 2 / pace;
      const place = new THREE.Vector3();
      const other = new THREE.Vector3();
      const m4 = new THREE.Matrix4();
      /** Towards the next man (1) or the one before (-1) in this round. */
      const side = (k: number, n: number): number => ((k + n) % 2 === 0 ? 1 : -1);
      const stepLen = from.distanceTo(to) / (places - 1);
      const turnOf = (k: number, row: number, t: number): number => {
        const u = t / round + row * 0.5;
        const n = Math.floor(u);
        const f = smoothstep(u - n, 0, 0.42);
        return face + lerp(side(k, n - 1), side(k, n), f) * 0.95;
      };
      const hands = (p: V3, turn: number, out: THREE.Vector3): THREE.Vector3 =>
        out.set(p.x + Math.sin(turn) * hold.z, p.y + hold.y, p.z + Math.cos(turn) * hold.z);
      pieces.push(chain, piece(['pesach_mizrakim'], [kohanim, patches, bowls, blood], {
        update: (t) => {
          const living = chain.group.visible;
          const count = living ? few : bearers.length;
          for (let i = 0; i < count; i++) {
            const { k, row, at: p } = bearers[i]!;
            const u = t / round + row * 0.5;
            const n = Math.floor(u);
            const pass = smoothstep(u - n, 0.46, 0.8);
            const turn = turnOf(k, row, t);
            kohanim.setMatrixAt(i, m4.makeRotationY(turn).setPosition(p));
            // Each man gives what he holds to his partner of this round: the full bowl goes on, the empty one comes back.
            const partner = k + side(k, n);
            const full = side(k, n) > 0;
            hands(p, turn, place);
            let amount = full ? 1 : 0;
            if (partner >= 0 && partner < places && !(living && instead(partner, row))) {
              hands(other.copy(p).addScaledVector(on, (partner - k) * stepLen), turnOf(partner, row, t), other);
              place.lerp(other, pass);
              place.y += Math.sin(Math.PI * pass) * (full ? 0.16 : -0.14);
            } else {
              // At the ends the bowl is filled, or the blood is dashed on the foot of the altar.
              place.y += Math.sin(Math.PI * pass) * (full ? 0.3 : -0.25);
              amount = full ? 1 - pass : pass;
            }
            bowls.setMatrixAt(i, m4.makeTranslation(place.x, place.y, place.z));
            blood.setMatrixAt(i, m4.makeScale(Math.max(1e-3, amount), 1, Math.max(1e-3, amount)).setPosition(place));
          }
          for (const mesh of [kohanim, patches, bowls, blood]) mesh.count = count;
          for (const mesh of [kohanim, bowls, blood]) mesh.instanceMatrix.needsUpdate = true;
          // A man of the chain gives the full bowl at the moment when the next one of the row takes it.
          if (living) men.update(t * pace + 0.37 * (PASS_SECONDS / 2));
        },
      }));
    }
  }

  // --- Hallel ---------------------------------------------------------------
  {
    const { singer, distant, flute, trumpet, lyre, harp } = choir(kit);
    const order = tent ? [trumpet, singer, singer, singer, singer, trumpet] : [trumpet, distant, distant, singer, lyre, flute, singer, harp, singer, distant, distant, trumpet];
    const spots = choirPlaces(era, site);
    pieces.push(piece(['pesach_levites'], [
      kit.still('Leviim who sing Hallel', tent ? 'musical_instruments' : 'leviim_choir', spots.map((at, i) => ({
        shape: order[i % order.length]!, at, turn: WEST + Math.sin(i * 2.3) * 0.12,
      }))),
    ], {
      hides: staticTrumpeters(era, site.altar.center[1]),
    }));
  }

  // --- Staves on two shoulders -----------------------------------------------
  {
    const [x, y, z] = staves;
    const bearer = (key: string, s: number): THREE.BufferGeometry => kit.figure(`staff ${key}`, 'far', { ...MAN, robe: 'dye', mantle: undefined, sash: LEATHER, hatTint: LINEN }, {
      // Align raised shoulder-side hand directly onto the pole axis (y = 3.00, z = 0 in load space).
      right: s > 0 ? [-0.21, 3.00, 0.38] : [-0.3, 1.9, 0.95], left: s > 0 ? [0.3, 1.9, 0.95] : [0.21, 3.00, 0.38], nod: 0.2,
    });
    const right = bearer('right', 1);
    const left = bearer('left', -1);
    // The staff lies on the shoulders of the two, and the lamb hangs from its middle.
    const load = kit.shape('staff and lamb', () => model((m) => {
      m.limb([v3(-2, 2.99, 0), v3(2, 3.01, 0)], [0.05, 0.045], 5, linear(0xa87a4a), true);
      for (const s of [-1, 1]) m.limb([v3(s * 0.2, 3.02, 0), v3(s * 0.13, 2.55, 0.02)], [0.04, 0.06], 3, shade(FLEECE, 0.8));
      m.limb([
        v3(0, 2.62, 0.01), v3(0, 2.3, 0.02), v3(0, 1.75, 0.03), v3(0, 1.3, 0.02), v3(0, 1.05, 0),
      ], [0.1, 0.2, 0.23, 0.17, 0.07], 7, (i) => shade(linear(0xe0cdb6), 1 - i * 0.04), true);
      for (const s of [-1, 1]) m.limb([v3(s * 0.12, 1.42, 0.02), v3(s * 0.2, 0.95, 0.05)], [0.06, 0.03], 3, shade(FLEECE, 0.8), true);
      m.ball(v3(0, 0.9, 0.04), v3(0.08, 0.17, 0.09), shade(FLEECE, 0.9), 5, 3);
    }));
    const pairs = tent ? 2 : 5;
    const parts: Part[] = [];
    for (const i of range(pairs)) {
      const px = x + (i - (pairs - 1) / 2) * (tent ? 5.4 : 6.2);
      const pz = z + Math.sin(i * 2.1) * 0.9;
      const turn = Math.sin(i * 1.7) * 0.35;
      const at = (s: number): readonly [number, number, number] => [px + Math.cos(turn) * s * 1.62, y, pz - Math.sin(turn) * s * 1.62];
      // The two men face one another, half turned to the lamb between them.
      parts.push(
        { shape: load, at: [px, y, pz], turn }, { shape: right, at: at(1), turn: turn + WEST + 0.5, color: dyeOf(i * 2) },
        { shape: left, at: at(-1), turn: turn + EAST - 0.5, color: dyeOf(i * 2 + 5) },
      );
    }
    // More of the thin smooth staves lean together, ready for use.
    const spare = kit.shape('spare staves', () => model((m) => {
      for (const k of range(7)) {
        const a = (k / 7) * TAU;
        m.limb([
          v3(Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62), v3(-Math.sin(a) * 0.12, 3.9, -Math.cos(a) * 0.12),
        ], [0.045, 0.04], 4, shade(linear(0xa87a4a), 0.85 + (k % 3) * 0.12), true);
      }
    }));
    parts.push({ shape: spare, at: [x + (tent ? 5.6 : 17.5), y, z + 1] });
    pieces.push(piece(['pesach_maklos'], [kit.still('staves on two shoulders', tent ? 'mishkan_courtyard_pillars' : 'beis_hamitbachayim', parts)]));
  }

  // --- Blood-covered Azarah floor & elevated stepping plinths (Pesachim 65b) ---
  if (!tent) {
    const [, , z] = staves;
    const featheredSheet = (width: number, depth: number, cx: number, cy: number, cz: number, segs = 8): THREE.BufferGeometry => {
      const g = new THREE.PlaneGeometry(width, depth, segs, segs).rotateX(-Math.PI / 2).translate(cx, cy, cz);
      const count = g.getAttribute('position').count;
      const stride = segs + 1;
      const cover = new Float32Array(count * 4).fill(1);
      for (let i = 0; i < count; i++) {
        const col = i % stride;
        const row = Math.floor(i / stride);
        const edgeDist = Math.min(col, segs - col, row, segs - row);
        cover[i * 4 + 3] = edgeDist === 0 ? 0 : edgeDist === 1 ? 0.72 : 1;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cover, 4));
      return kit.own(g);
    };
    const southZ = altar.center[2] - altar.foot + 0.6;
    const northZ = z - (era === 'bayis_rishon' ? 6 : era === 'bayis_shlishi' ? 5.5 : 8);
    const minX = ax - (era === 'bayis_rishon' ? 14 : 18);
    const maxX = from.x + (era === 'bayis_shlishi' ? 4.5 : 4.8);
    // Rich wet crimson blood pool on the Azarah pavement (Pesachim 65b), keeping envMapIntensity restrained
    // so bright afternoon sky reflections do not wash out the crimson tone over sunlit white marble.
    const bloodPoolMat = kit.own(new THREE.MeshStandardMaterial({
      name: 'pesach-blood-pool',
      color: '#7a0610',
      roughness: 0.14,
      metalness: 0.02,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      vertexColors: true,
      envMapIntensity: 0.20,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }));
    bloodPoolMat.defines = { ...kit.paint.defines };
    const bloodPool = new THREE.Mesh(
      featheredSheet(maxX - minX, southZ - northZ, (minX + maxX) * 0.5, floor + 0.055, (northZ + southZ) * 0.5, 10),
      bloodPoolMat,
    );
    bloodPool.name = 'pesach blood pool on the Azarah floor';
    bloodPool.receiveShadow = true;
    bloodPool.renderOrder = 1;

    // Dressed-stone stepping plinths / Nanasin bases (height 0.48 amos) keeping Kohanim above the blood floor.
    const plinthH = 0.48;
    const plinthStone = kit.shape('pesach stepping plinth', () => model((m) => {
      const base = linear(0xb5a68e);
      const top = linear(0xc7b9a2);
      m.box(0, plinthH * 0.42, 0, 1.56, plinthH * 0.84, 1.56, base, 'y');
      m.box(0, plinthH * 0.92, 0, 1.36, plinthH * 0.16, 1.36, top, 'y');
    }));
    const perchKohen = kit.figure('plinth Kohen', 'mid', KOHEN, {
      right: [-0.28, 2.34, 0.78], left: [0.28, 2.34, 0.78], elbows: { right: [-1, -0.8, 0], left: [1, -0.8, 0] }, nod: 0.14,
    });
    const mizrak = kit.shape('mizrak', mizrakShape);
    const eastX = from.x + (era === 'bayis_shlishi' ? 3.8 : 4.2);
    const westX = ax - (era === 'bayis_rishon' ? 12.2 : 17.2);
    const plinthSpots: readonly (readonly [number, number, number])[] = [
      [westX, z + 17.5, EAST + 0.2],
      [westX, z + 4.5, EAST - 0.15],
      [eastX, z + 18, WEST - 0.18],
      [eastX, z + 6.5, WEST + 0.15],
    ];
    const plinthParts: Part[] = [];
    for (const [i, [px, pz, turn]] of plinthSpots.entries()) {
      plinthParts.push(
        { shape: plinthStone, at: [px, floor, pz], turn: turn * 0.25 },
        { shape: perchKohen, at: [px, floor + plinthH, pz], turn },
        { shape: mizrak, at: [px + Math.sin(turn) * 0.96, floor + plinthH + 2.34, pz + Math.cos(turn) * 0.96], color: i % 2 ? SILVER : GOLD },
      );
    }
    pieces.push(piece(['pesach_mizrakim', 'pesach_maklos'], [
      tagSource(bloodPool, 'azarah'),
      kit.still('Kohanim stepped onto stone plinths', 'beis_hamitbachayim', plinthParts),
    ]));
  }

  // --- Water on the floor (crimson-to-clear Azarah flush, Pesachim 5:8) --------
  if (!tent) {
    const sweeper = kit.figure('sweeper', 'mid', KOHEN, { right: [-0.1, 2.35, 0.72], left: [0.22, 1.75, 0.86], lean: 0.2, nod: 0.25 }, (m, { right, left }) => {
      const d = left.clone().sub(right).normalize();
      const low = right.clone().addScaledVector(d, (0.14 - right.y) / d.y);
      m.limb([right.clone().addScaledVector(d, -0.4), low], [0.035, 0.04], 5, linear(0xa87a4a));
      m.limb([low.clone().add(v3(0, 0.1, 0)), low.clone().add(v3(0.05, -0.12, 0.2))], [0.09, 0.24], 6, linear(0xb59a5e), true);
    });
    const [x, , z] = staves;
    const half = { x: era === 'bayis_rishon' ? 19 : 21, z: 13 };
    const centerZ = z + (era === 'bayis_shlishi' ? 4 : 7);
    const makeSheet = (cx: number, cy: number, cz: number, sx: number, sz: number): THREE.BufferGeometry => {
      const g = new THREE.PlaneGeometry(sx * 2, sz * 2, 6, 6).rotateX(-Math.PI / 2).translate(cx, cy, cz);
      const count = g.getAttribute('position').count;
      const cover = new Float32Array(count * 4).fill(1);
      for (let i = 0; i < count; i++) {
        const col = i % 7;
        const row = Math.floor(i / 7);
        // The sheet of water thins out to nothing at its border.
        cover[i * 4 + 3] = col === 0 || col === 6 || row === 0 || row === 6 ? 0 : 1;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cover, 4));
      return kit.own(g);
    };
    const crimsonFlushMat = kit.film({
      scale: [1.0, 1.0], flow: [0.22, -0.34], ripple: 0.24, foam: 0.08,
      deepColor: '#48040a', shallowColor: '#9c1a24', floorColor: '#36060a', clarity: 0.88,
    });
    crimsonFlushMat.opacity = 0.72;
    crimsonFlushMat.roughness = 0.12;
    crimsonFlushMat.envMapIntensity = 0.42;
    const crimsonFlush = new THREE.Mesh(makeSheet(x + 2, floor + 0.068, centerZ + 1.5, half.x * 0.92, half.z * 0.88), crimsonFlushMat);
    crimsonFlush.name = 'crimson flush receding toward the Amah drain';
    crimsonFlush.receiveShadow = true;
    crimsonFlush.renderOrder = 1;

    const water = new THREE.Mesh(makeSheet(x, floor + 0.075, centerZ, half.x, half.z), kit.film());
    water.name = 'water on the floor';
    water.receiveShadow = true;
    water.renderOrder = 2;
    pieces.push(piece(['pesach_washing'], [
      tagSource(crimsonFlush, 'azarah'),
      tagSource(water, 'azarah'),
      kit.still('Kohanim who wash the floor', 'azarah', [[-9, 5.5, 0.6], [2, 7.5, -0.5], [11, 4.6, 2.4]].map(([dx, dz, turn]) => ({
        shape: sweeper, at: [x + dx!, floor, z + dz!] as const, turn,
      }))),
    ], {
      update: (t) => {
        // Gentle looping flush drifting from the Mizbeach side toward the Amah drainage channel.
        const cycle = (t * 0.12) % 1;
        const fade = Math.max(0, 0.72 * (1 - cycle));
        crimsonFlush.position.x = cycle * 7.5;
        crimsonFlush.position.z = -cycle * 2.2;
        crimsonFlushMat.opacity = fade;
      },
    }));
  }
  return pieces;
}

// ---------------------------------------------------------------------------
// Shavuos
// ---------------------------------------------------------------------------

/** One leg of an ox, under the hip at the origin. `step` is how far the hoof is ahead. */
function drawOxLeg(m: Model, hide: RGB, hind: boolean, step: number): void {
  const points = hind
    ? [v3(0.02, 1.95, -0.02), v3(0.03, 1.3, 0.14), v3(0, 0.86, -0.16 + step), v3(0, 0.26, 0.02 + step), v3(0, 0.12, 0.06 + step), v3(0, 0, 0.1 + step)]
    : [v3(-0.02, 1.8, 0), v3(0, 1.3, 0.02), v3(0, 0.84, 0.05 + step), v3(0, 0.26, step), v3(0, 0.12, 0.04 + step), v3(0, 0, 0.08 + step)];
  m.limb(points, hind ? [0.4, 0.27, 0.135, 0.1, 0.13, 0.15] : [0.32, 0.22, 0.14, 0.1, 0.13, 0.15], 7, (i) => (i > 3 ? linear(0x2a1d14) : shade(hide, [0.86, 0.84, 0.78, 0.72][i]!)));
}

/**
 * An ox on its way, about 2.9 amos high at the shoulder. It looks to +Z. For the Bikkurim its horns are
 * covered with gold and it wears a crown of olive. Bikkurim 3:3. The same shape in red is the Parah Adumah.
 */
function drawOx(m: Model, hide: RGB, dressed: boolean, stance: 'walking' | 'lying' | 'no legs' = 'walking'): void {
  const up = Math.PI / 2;
  const alive = m.alive;
  m.alive = 0;
  m.take(hide);
  const rings: Ring[] = [
    { y: 2.2, z: -2.12, w: 0.1, d: 0.2, pitch: up }, { y: 2.12, z: -1.96, w: 0.44, d: 0.56, pitch: up }, { y: 1.98, z: -1.45, w: 0.6, d: 0.78, pitch: up },
    { y: 1.9, z: -0.7, w: 0.64, d: 0.8, pitch: up }, { y: 1.88, z: 0.1, w: 0.66, d: 0.82, pitch: up }, { y: 1.96, z: 0.8, w: 0.6, d: 0.87, pitch: up },
    { y: 2.04, z: 1.22, w: 0.46, d: 0.84, pitch: up * 0.97 }, { y: 2.16, z: 1.6, w: 0.31, d: 0.63, pitch: up * 0.86 },
    { y: 2.4, z: 1.98, w: 0.24, d: 0.45, pitch: up * 0.76 }, { y: 2.56, z: 2.24, w: 0.2, d: 0.33, pitch: up * 0.76 },
  ];
  m.loft(rings, 18, (i, a, o) => {
    // Flanks fall in behind the ribs, and the belly lies in shade.
    const side = Math.abs(Math.sin(a));
    if (i === 2 || i === 3) o.x *= 1 - 0.05 * side * (1 - Math.abs(Math.cos(a)));
    const light = lerp(0.52, 1.05, 0.5 + 0.5 * Math.cos(a)) * (0.94 + 0.08 * Math.sin(i * 3.1 + a * 3));
    [o.r, o.g, o.b] = shade(hide, light);
  });
  if (stance !== 'no legs') {
    for (const s of [-1, 1]) {
      for (const hind of [false, true]) {
        if (stance === 'walking') m.within(frame(s * 0.36, 0, hind ? -1.62 : 1.02), () => drawOxLeg(m, hide, hind, hind ? -s * 0.2 : s * 0.16));
        else {
          const fold = hind
            ? [v3(s * 0.42, 1.95, -1.6), v3(s * 0.66, 1.55, -0.85), v3(s * 0.62, 1.22, -1.7), v3(s * 0.56, 1.2, -0.75)]
            : [v3(s * 0.34, 1.85, 1.02), v3(s * 0.46, 1.36, 1.56), v3(s * 0.4, 1.2, 0.95), v3(s * 0.4, 1.2, 0.45)];
          m.limb(fold, hind ? [0.42, 0.3, 0.14, 0.12] : [0.32, 0.2, 0.13, 0.13], 7, (i) => (i === 3 ? linear(0x2a1d14) : shade(hide, 0.86 - i * 0.05)), true);
        }
      }
    }
  }
  // The tail swings a little with a brush at its end.
  m.alive = 0.8;
  m.limb([v3(0, 2.45, -2.06), v3(0, 2.2, -2.3), v3(0.02, 1.5, -2.36), v3(0.04, 1.05, -2.34)], [0.08, 0.06, 0.045, 0.04], 5, shade(hide, 0.85));
  m.limb([v3(0.04, 1.1, -2.34), v3(0.05, 0.9, -2.35), v3(0.06, 0.6, -2.33)], [0.045, 0.1, 0.03], 5, linear(0x33231a), true);

  // Subtle hanging dewlap fold beneath the throat/brisket for an unmistakable ox profile.
  m.alive = 0.2;
  m.limb(
    [v3(0, 2.40, 1.98), v3(0, 2.02, 1.78), v3(0, 1.66, 1.46), v3(0, 1.44, 1.04)],
    [0.10, 0.12, 0.095, 0.06],
    7,
    (i) => shade(hide, 0.68 + i * 0.04),
    true,
  );
  m.alive = 0.35;
  m.within(frame(0, 2.74, 2.28, stance === 'lying' ? -0.8 : 0, 0.62), () => {
    const face = shade(hide, 1.03);
    const muzzle = linear(0x2d2019);
    m.take(face);
    m.loft([
      { y: 0.03, z: -0.17, w: 0.13, d: 0.16, pitch: up },
      { y: 0.03, z: -0.04, w: 0.245, d: 0.255, pitch: up },
      { y: 0.015, z: 0.20, w: 0.245, d: 0.27, pitch: up },
      { y: -0.035, z: 0.46, w: 0.18, d: 0.215, pitch: up },
      { y: -0.065, z: 0.72, w: 0.158, d: 0.168, pitch: up },
      { y: -0.075, z: 0.89, w: 0.178, d: 0.158, pitch: up },
      { y: -0.075, z: 0.985, w: 0.11, d: 0.105, pitch: up },
      { y: -0.075, z: 1.01, w: 0, pitch: up },
    ], 14, (i, a, o) => {
      // Sculpt subtle brow swell around the eyes and gentle bridge taper down the nasal bone.
      if (i === 2) {
        const brow = Math.max(0, Math.cos(a)) * 0.02;
        const cheek = Math.abs(Math.sin(a)) * 0.014;
        o.y += brow;
        o.x *= 1 + cheek * 2;
      } else if (i === 5) {
        // Broadened nostril wing flare on the dampened muzzle pad.
        o.x *= 1 + 0.06 * Math.abs(Math.sin(a));
      }
      const c = i > 4 ? muzzle : i === 4 ? blend(face, linear(0xd9c3a5), 0.5) : face;
      [o.r, o.g, o.b] = shade(c, lerp(0.64, 1.06, 0.5 + 0.5 * Math.cos(a)));
    });
    // Subtle dark lower-lip crease under muzzle pad.
    m.ball(v3(0, -0.155, 0.87), v3(0.115, 0.042, 0.085), shade(muzzle, 0.72), 6, 3);
    for (const s of [-1, 1]) {
      // Recessed dark nostrils on either side of the muzzle tip.
      m.ball(v3(s * 0.082, -0.062, 0.945), v3(0.032, 0.024, 0.036), linear(0x140d0a), 5, 3);
      // Brow ridge + shaded eyelid rim framing each dark eye cleanly.
      m.limb(
        [v3(s * 0.145, 0.175, 0.12), v3(s * 0.228, 0.138, 0.20), v3(s * 0.208, 0.105, 0.30)],
        [0.026, 0.034, 0.02],
        5,
        shade(hide, 0.72),
        true,
      );
      m.ball(v3(s * 0.214, 0.086, 0.205), v3(0.038, 0.044, 0.052), shade(hide, 0.56), 6, 3);
      m.ball(v3(s * 0.224, 0.086, 0.21), v3(0.030, 0.036, 0.042), linear(0x120b08), 6, 3);
      // Ears hang out to the sides below the horns.
      m.limb([v3(s * 0.2, 0.06, -0.04), v3(s * 0.4, 0.02, -0.06), v3(s * 0.58, -0.07, -0.02)], [0.05, 0.095, 0.015], 5, shade(hide, 0.8), true);
      const horn = [v3(s * 0.15, 0.17, -0.06), v3(s * 0.36, 0.28, -0.07), v3(s * 0.54, 0.46, 0.02), v3(s * 0.56, 0.72, 0.12), v3(s * 0.47, 0.94, 0.18)];
      const thick = [0.085, 0.078, 0.06, 0.038, 0.008];
      if (dressed) m.inMetal(() => m.limb(horn, thick, 7, GOLD, true));
      else m.limb(horn.slice(0, 4), [0.08, 0.07, 0.05, 0.012], 6, (i) => shade(linear(0xcabb9a), 1 - i * 0.12), true);
    }
    if (dressed) {
      // Twigs with leaves and olives, wound round the brow behind the horns.
      const rand = randomFrom(77);
      for (const k of range(22)) {
        const a = (k / 22) * TAU;
        const p = v3(Math.sin(a) * 0.27, 0.07 + Math.cos(a) * 0.29, -0.04 + 0.04 * Math.sin(k * 2.2));
        const d = v3(Math.cos(a) * 0.8, -Math.sin(a) * 0.8, rand() - 0.3).normalize();
        const out = v3(Math.sin(a), Math.cos(a), 0.2).normalize();
        const side = new THREE.Vector3().crossVectors(d, out).multiplyScalar(0.034);
        const tip = p.clone().addScaledVector(d, 0.17).addScaledVector(out, 0.06 + rand() * 0.05);
        const mid = p.clone().lerp(tip, 0.45).addScaledVector(out, 0.03);
        const green = shade(linear(0x77875a), 0.75 + rand() * 0.6);
        m.sheet(p, mid.clone().add(side), tip, mid.clone().sub(side), out, green);
        m.sheet(p, mid.clone().add(side), tip, mid.clone().sub(side), out.clone().negate(), shade(green, 0.75));
        if (k % 3 === 0) m.ball(p.clone().addScaledVector(out, 0.07), v3(0.03, 0.04, 0.03), linear(0x3d3f22), 4, 2);
      }
    }
  });
  m.take(WHITE);
  m.alive = alive;
}

type BasketKind = 'wicker' | 'silver' | 'gold';

/** A basket with the seven kinds. The poor bring peeled willow, the rich silver and gold. Bikkurim 3:8. */
function drawBasket(m: Model, kind: BasketKind, tier: Tier, seed = 1): void {
  const near = tier === 'near' || tier === 'close';
  const fine = tier === 'near';
  const n = fine ? 16 : near ? 12 : 8;
  const rand = randomFrom(seed * 131 + 7);
  const wicker = linear(0xc39a5c);
  const draw = (): void => {
    const metal = kind === 'gold' ? GOLD : SILVER;
    const weave = (i: number, a: number): RGB => {
      if (kind !== 'wicker') return shade(metal, 0.86 + 0.16 * Math.abs(Math.sin(a * n * 0.25 + i)));
      return shade(wicker, (Math.round((a / TAU) * n) + i) % 2 ? 0.62 : 1.06);
    };
    const profile = near
      ? [
        [0.3, 0], [0.36, 0.05], [0.405, 0.12], [0.44, 0.19], [0.47, 0.26], [0.49, 0.33], [0.53, 0.37], [0.5, 0.4], [0.45, 0.34],
      ].filter((_, i) => fine || (i !== 1 && i !== 3 && i !== 7))
      : [[0.3, 0], [0.4, 0.13], [0.48, 0.28], [0.53, 0.37], [0.45, 0.34]];
    m.turned(profile.map(([r, y]) => [r!, y!] as const), n, {
      color: weave, ripple: (i, a) => (kind === 'wicker' ? 1 + 0.022 * Math.cos((a / TAU) * n * Math.PI + i * Math.PI) : 1),
    });
    if (near) {
      m.limb(range(fine ? 8 : 6).map((i) => {
        const a = (i / (fine ? 7 : 5)) * Math.PI;
        return v3(Math.cos(a) * 0.5, 0.36 + Math.sin(a) * 0.62, 0);
      }), [0.032], fine ? 5 : 3, (i) => (kind === 'wicker' ? shade(wicker, i % 2 ? 0.75 : 1.05) : metal));
    }
  };
  if (kind === 'wicker') {
    m.take(WHITE);
    draw();
  } else m.inMetal(draw);
  m.take(WHITE);
  const fruit = (p: V3, r: V3 | number, c: RGB): void => { m.ball(p, r, c, fine ? 7 : near ? 5 : 4, fine ? 4 : near ? 3 : 2); };
  const purple = linear(0x4b2a52);
  const red = linear(0xa3282a);
  const fig = linear(0x5a3c4d);
  const date = linear(0x8a4a22);
  if (near) {
    // Grapes hang over the rim.
    for (const k of range(fine ? 17 : 10)) {
      const row = Math.floor(k / 5);
      const grape = v3(0.34 + 0.1 * row + rand() * 0.05, 0.47 - row * 0.1 - rand() * 0.03, 0.2 + ((k % 5) - 2) * 0.075 * (1 - row * 0.2));
      m.ball(grape, fine ? 0.052 : 0.066, shade(purple, 0.8 + rand() * 0.7), fine ? 5 : 4, fine ? 3 : 2);
    }
    for (const [x, z] of [[-0.12, 0.28], [-0.32, 0.1], [0.04, -0.02]] as const) {
      fruit(v3(x, 0.46, z), 0.125, shade(red, 0.85 + rand() * 0.4));
      m.turned([[0.03, 0], [0.04, 0.03], [0.055, 0.06]].map(([r, y]) => [r!, y! + 0.57] as const), 5, { color: shade(red, 0.8), ripple: () => 1 });
    }
    for (const [x, z] of [[0.18, -0.26], [-0.06, -0.31], [-0.28, -0.2]] as const) fruit(v3(x, 0.45, z), v3(0.085, 0.11, 0.085), shade(fig, 0.8 + rand() * 0.6));
    for (const k of range(6)) fruit(v3(0.3 - (k % 3) * 0.07, 0.43 + (k > 2 ? 0.05 : 0), -0.12 - (k % 2) * 0.06), v3(0.035, 0.06, 0.035), date);
  } else {
    for (const k of range(5)) {
      const a = k * 2.4 + seed;
      const c = [purple, red, fig, linear(0x7f8a3c), date][(k + seed) % 5]!;
      fruit(v3(Math.sin(a) * 0.23, 0.42, Math.cos(a) * 0.23), 0.15, c);
    }
  }
  // Ears of wheat and barley stand up at the back.
  const straw = linear(0xd8b35a);
  for (const k of range(fine ? 14 : near ? 7 : 4)) {
    const a = rand() * TAU;
    const base = v3(-0.14 + Math.sin(a) * 0.1, 0.34, -0.12 + Math.cos(a) * 0.1);
    const top = v3(-0.2 + Math.sin(a) * 0.26, 0.95 + rand() * 0.18, -0.2 + Math.cos(a) * 0.24);
    const low = base.clone().lerp(top, 0.7);
    if (near) m.limb([base, low], [fine ? 0.008 : 0.014], 3, shade(straw, 0.9));
    m.limb(near ? [low, low.clone().lerp(top, 0.45), top] : [base, low, top], near ? [0.016, 0.034, 0.004] : [0.015, 0.06, 0.01], 3, shade(straw, 0.85 + (k % 3) * 0.12));
  }
}

/** A white dove that sits on a rim. It looks to +Z. */
function drawDove(m: Model, near: boolean): void {
  const white = linear(0xf2eee6);
  m.take(WHITE);
  const n = near ? 7 : 4;
  m.loft([
    { y: 0.08, z: -0.36, w: 0.06, d: 0.012, pitch: 1.4 }, { y: 0.1, z: -0.16, w: 0.07, d: 0.05, pitch: 1.35 }, { y: 0.13, z: 0.02, w: 0.1, d: 0.1, pitch: 1.1 },
    { y: 0.23, z: 0.12, w: 0.07, d: 0.075, pitch: 0.7 }, { y: 0.31, z: 0.14, w: 0.05, d: 0.06, pitch: 0.6 }, { y: 0.37, z: 0.15, w: 0, pitch: 0.6 },
  ], n, (_, a, o) => { [o.r, o.g, o.b] = shade(white, lerp(0.72, 1.02, 0.5 + 0.5 * Math.cos(a))); });
  m.limb([v3(0, 0.31, 0.19), v3(0, 0.295, 0.25)], [0.018, 0.004], 3, linear(0xb06a4a));
}

/** One loaf: 7 tefachim by 4, 4 etzba'os high, with horns of 4 etzba'os at its corners. Menachos 11:4. */
function drawLoaf(m: Model): void {
  const [length, width, height] = [7 / 6, 4 / 6, 4 / 24];
  const crust = linear(0xa9662a);
  const pale = linear(0xdcae68);
  m.take(WHITE);
  // Rings from the tray to the middle of the top. The outline is a rectangle with round corners.
  const rings = [[0.93, 0, 0.5], [1, 0.3, 0.75], [1, 0.72, 1], [0.93, 0.98, 1], [0.72, 1.1, 0.35], [0.36, 1.16, 0.15], [0, 1.17, 0]] as const;
  const round = (c: number): number => Math.sign(c) * Math.abs(c) ** 0.46;
  m.grid(rings.length - 1, 24, (i, j, o) => {
    const a = ((j % 24) / 24) * TAU;
    const [k, y, brown] = rings[i]!;
    o.x = round(Math.sin(a)) * (length / 2) * k;
    o.y = y * height;
    o.z = round(Math.cos(a)) * (width / 2) * k;
    const baked = clamp(brown + 0.13 * Math.sin(a * 5 + i * 2) + 0.1 * Math.sin(a * 11), 0, 1);
    [o.r, o.g, o.b] = shade(blend(pale, crust, baked), i === 0 ? 0.55 : 1);
  }, { closed: true });
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const at = (k: number, y: number): V3 => v3(x * (length / 2) * k, y * height, z * (width / 2) * k);
      m.limb([at(0.74, 0.55), at(0.88, 1.1), at(0.93, 1.65), at(0.84, 2.05)], [0.105, 0.088, 0.055, 0.016], 7, (i) => blend(pale, crust, [0.8, 0.75, 1, 1][i]!), true);
    }
  }
}

// The approach is on Har HaBayis outside the Soreg in both Second Temple models.
// Stop the spectators short of the two colonnades and the procession short of the gate.
function approach(era: TempleEraId): Plot {
  if (isTent(era)) return [-33, -3, -21, 21];
  if (era === 'bayis_rishon') return [37, 81, -46, 46];
  if (era === 'bayis_shlishi') return [shittos.ezrasNashim || shittos.soregChel ? 123 : 115, 197, -40, 40];
  return [179, 222, -46, 46];
}

function roadside(kit: Kit, era: TempleEraId, site: FestivalSite, wood: boolean): THREE.Mesh[] {
  const tent = isTent(era);
  const [x, y, z] = site.ox;
  const ground = festivalGround(era);
  const box = approach(era);
  const places = scatter(wood ? 37 : 17, tent ? 105 : wood ? 770 : 940, box, 1.42, (px, pz) => {
    if (Math.abs(pz) < (tent ? 6 : 15)) return true;
    if (era === 'bayis_shlishi' && shittos.ezrasNashim && px > 178) return true;
    if (!ground.clear(px, ground.floor(px, pz, y), pz, 0.65)) return true;
    // Keep the family and the stacks outside the wood chamber visible too.
    return wood && Math.abs(px - site.woodStore[0]) < 12 && Math.abs(pz - site.woodStore[2]) < 12;
  }).map(([px, pz]): Vec3 => [px, ground.floor(px, pz, y), pz]);
  return multitude(kit, 'har_habayis', places, [x + 8, y, z], 'families', 32, 'families beside the procession', undefined, wood ? undefined : ['shavuos_bikkurim']);
}

function buildShavuos(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const { ox, basket, loaves } = site;
  const tent = isTent(era);
  const pieces: Piece[] = [];
  const kinds: readonly BasketKind[] = ['gold', 'wicker', 'silver', 'wicker', 'wicker'];
  const source = tent ? 'mishkan_courtyard_pillars' : era === 'bayis_shlishi' ? 'outer_gates' : 'har_habayis';

  // --- The procession ---------------------------------------------------------
  {
    const [x, , z] = ox;
    const ground = festivalGround(era);
    const y = ground.floor(x, z, ox[1]);
    const bearer = (kind: BasketKind, seed: number): THREE.BufferGeometry => kit.figure(`pilgrim ${kind} ${seed}`, 'mid', {
      ...MAN, robe: WOOL, mantle: 'dye', hatTint: seed % 2 ? LINEN : WOOL, hair: seed % 2 ? BROWN_HAIR : DARK_HAIR,
    }, {
      right: [-0.62, 3.2, 0.2], left: seed % 2 ? [0.42, 1.9, 0.5] : [0.02, 3.12, 0.62], elbows: { right: [-1, -0.2, 0.2] }, turn: 0.15,
    }, (m) => {
      // The basket rides on the right shoulder.
      m.within(frame(-0.48, 2.95, 0.02, seed, 0, 0.06), () => {
        drawBasket(m, kind, 'mid', seed);
        m.within(frame(0.42, 0.36, 0.1, 1.1), () => drawDove(m, false));
      });
    });
    const flute = kit.figure('flute before them', 'close', { ...MAN, robe: linear(0xb98d45), mantle: linear(0x5b7391), sash: CRIMSON }, {
      left: [0.08, 2.86, 0.48], right: [-0.08, 2.74, 0.62], nod: 0.08, lean: 0.04,
      elbows: { left: [0.75, -0.55, 0.1], right: [-0.75, -0.55, 0.1] },
    }, (m, { mouth }) => {
      // Compact double chalil reed pipes held squarely to the lips with hands gripping the shafts.
      for (const s of [-1, 1]) m.limb([mouth, mouth.clone().add(v3(s * 0.095, -0.34, 0.56))], [0.022, 0.036], 6, linear(0xa87842));
    });
    const { woman, child } = people(kit, 'holy');
    const beast = kit.shape('ox', () => model((m) => drawOx(m, linear(0x8a5a3a), true)));
    const parts: Part[] = [
      { shape: beast, at: [x, y, z], turn: WEST },
      { shape: flute, at: [x - 5.6, y, z + 1.9], turn: WEST - 0.1 },
    ];
    // They walk in twos and threes behind the ox and beside it.
    const crowd = tent ? 6 : 12;
    for (const i of range(crowd)) {
      const row = Math.floor(i / 3);
      const px = x + 3.6 + row * 3.1 + Math.sin(i * 1.9) * 0.5;
      const pz = z + ((i % 3) - 1) * 2.15 + Math.sin(i * 3.7) * 0.35;
      const kind = kinds[i % kinds.length]!;
      parts.push({ shape: bearer(kind, (i % 4) + 1), at: [px, y, pz], turn: WEST + Math.sin(i * 2.3) * 0.14, color: dyeOf(i), size: 0.95 + ((i * 0.29) % 1) * 0.08 });
    }
    parts.push(
      { shape: woman, at: [x + 1.2, y, z - 4.65], turn: WEST + 0.15, color: dyeOf(3), size: 0.94 },
      { shape: child, at: [x + 0.65, y, z - 4.95], turn: WEST, color: dyeOf(8), size: 0.62 },
      { shape: woman, at: [x + 5.4, y, z + 4], turn: WEST - 0.1, color: dyeOf(6), size: 0.93 },
      { shape: child, at: [x + 4.6, y, z + 4.4], turn: WEST, color: dyeOf(1), size: 0.55 },
    );
    // Woven baskets crowned with leaves and fruit. A single small shape serves the long tail.
    const pilgrim = kit.figure('pilgrim with a garlanded basket', 'tiny', { ...MAN, robe: 'dye', mantle: undefined }, {
      right: [-0.64, 3.18, 0.24], left: [0.1, 2.12, 0.47],
    }, (m) => {
      m.within(frame(-0.48, 2.95, 0.02), () => {
        m.take(WHITE);
        m.turned([[0.26, 0], [0.47, 0.34], [0.45, 0.4]], 6, { color: linear(0xbd8a4e) });
        m.turned([[0.47, 0.36], [0.5, 0.46], [0.3, 0.49]], 7, { color: LEAF });
        for (const k of [-1, 0, 1]) m.ball(v3(0.22 * k, 0.5, 0.08), 0.16, k ? CRIMSON : GOLD, 4, 2);
      });
    });
    const trail: Spot[] = [];
    const third = era === 'bayis_shlishi';
    const end = tent ? -4 : era === 'bayis_rishon' ? 81 : third ? 197 : 239;
    for (let px = x + (tent ? 9 : 15.2); px < end; px += 1.72) {
      const width = third && shittos.ezrasNashim ? clamp(5 + (181 - px) * 0.7, 5, 13.5)
        : tent ? 4 : px > 223 ? 5.5 : 13.5;
      for (let pz = -width; pz < (third ? -0.4 : width); pz += 1.62) {
        const i = trail.length;
        const tx = px + Math.sin(i * 1.72) * 0.16, tz = pz + Math.sin(i * 2.32) * 0.09;
        const at: Vec3 = [tx, ground.floor(tx, tz, ox[1]), tz];
        if (!ground.clear(...at, 0.7)) continue;
        if (kit.viewDistance(at)) trail.push({ at, turn: WEST + Math.sin(i * 1.07) * 0.07, color: dyeOf(i), size: 0.94 + (i % 6) * 0.02 });
      }
    }
    pieces.push(piece(['shavuos_bikkurim'], [
      kit.still('the procession of Bikkurim', source, parts),
      kit.many('pilgrims with baskets', source, pilgrim, trail, { shadow: false }),
      ...roadside(kit, era, site, false),
    ]));
    pieces.push(piece(['shavuos_waving', 'shavuos_loaves', 'shavuos_lambs'], congregation(kit, era, basket, 940, 17), { unless: ['shavuos_bikkurim'] }));
  }

  // --- Waving at the altar ------------------------------------------------------
  {
    const [x, y, z] = basket;
    const lift = 2.28;
    // The pilgrim holds the rim, and the hands of the Kohen are under the basket. Bikkurim 3:6.
    const pilgrim = kit.figure('pilgrim with basket', 'near', { ...MAN, robe: LINEN, mantle: linear(0x5b7391), hatTint: LINEN, beard: 0.18, hair: BROWN_HAIR }, {
      right: [-0.5, lift + 0.36, 0.76], left: [0.5, lift + 0.36, 0.76], nod: 0.2, curl: 1.2, palms: { right: [1, -0.4, 0], left: [-1, -0.4, 0] },
    });
    const kohen = kit.figure('Kohen with basket', 'near', KOHEN, {
      right: [-0.2, lift - 0.02, 0.78], left: [0.2, lift - 0.02, 0.78], nod: 0.24, curl: 0.35, palms: { right: [0, 1, 0], left: [0, 1, 0] },
      elbows: { right: [-1, -0.9, -0.2], left: [1, -0.9, -0.2] },
    });
    const gift = kit.shape('basket in the hands', () => model((m) => drawBasket(m, 'wicker', 'near', 3)));
    // In Bayis Shlishi the silver table sits at (-18, 28); place the waving pair at (-19.25, 26.9) & (-16.55, 28.65) clear of it.
    const [wx, wz] = era === 'bayis_shlishi' ? [-17.9, 27.775] : [x, z];
    const gap = era === 'bayis_shlishi' ? Math.hypot(2.7, 1.75) / 2 : 1.16;
    // The pilgrim looks towards the doorway of the sanctuary.
    const turn = era === 'bayis_shlishi' ? heading(-2.7, -1.75) : heading(-0.82, -0.57);
    const reach = new THREE.Box3().setFromCenterAndSize(v3(wx, y + 2, wz), v3(6, 5, 6));
    const pair = [
      kit.many('pilgrim', 'mizbeach_haolah', pilgrim, [{ at: [wx, y, wz] }], { reach }), kit.many('Kohen', 'kohen_hedyot', kohen, [{ at: [wx, y, wz] }], { reach }),
      kit.many('basket', 'mizbeach_haolah', gift, [{ at: [wx, y, wz] }], { reach }),
    ];
    // Baskets that were already set down beside the altar, and the Levi'im who sing.
    const set = (kind: BasketKind, seed: number): THREE.BufferGeometry => kit.shape(`basket:${kind}:${seed}`, () => model((m) => {
      drawBasket(m, kind, 'close', seed);
      m.within(frame(0.1, 0.4, 0.46, 0.8), () => drawDove(m, true));
    }));
    const side = v3(Math.sin(turn), 0, Math.cos(turn));
    const others: Part[] = [];
    for (const i of range(tent ? 2 : 3)) {
      const d = 2.5 + i * 1.25;
      // Place golden Bikkurim baskets south/west clear of the left marble table's 4-leg footprint.
      others.push({
        shape: set(kinds[i]!, i + 1),
        at: tent
          ? [x + 1.5 - i * 0.18, y, z - 0.8 - d + 1.2]
          : [x - 2.6 - i * 0.45, y, z + 2.1 + i * 1.15],
        turn: i * 1.7,
      });
    }
    const next = (tier: Tier, kind: BasketKind): THREE.BufferGeometry => kit.figure(`next pilgrim ${kind}`, tier, {
      ...MAN, robe: WOOL, mantle: 'dye', hatTint: LINEN, hair: GREY_HAIR, beard: 0.2,
    }, { right: [-0.36, 2.1, 0.74], left: [0.36, 2.1, 0.74], nod: 0.1 }, (m) => {
      m.within(frame(0, 1.92, 0.94, 0.6), () => drawBasket(m, kind, tier, 4));
    });
    for (const i of range(tent ? 1 : 3)) {
      const [dx, dz] = tent ? [1.4, 4.6] : ([[2.6, 4.4], [-1.4, 7.8], [-3.4, 10.6]] as const)[i]!;
      others.push({ shape: i ? next('mid', 'wicker') : next('close', 'silver'), at: [x + dx, y, z + dz], turn: NORTH + 0.5 - i * 0.12, color: dyeOf(i * 3 + 1) });
    }
    const m4 = new THREE.Matrix4();
    pieces.push(piece(['shavuos_waving'], [...pair, kit.patches(pair[0]!), kit.patches(pair[1]!), kit.still('baskets and pilgrims', 'mizbeach_haolah', others)], {
      update: (t) => {
        // "He moves it out and brings it back, raises it and lowers it." Menachos 5:6.
        const beat = t * 0.95;
        const out = Math.sin(beat);
        const high = Math.sin(beat * 2 - 0.6);
        const lean = out * 0.085;
        _frameVecA.copy(side).multiplyScalar(out * 0.2);
        m4.makeTranslation(wx, y, wz).multiply(_frameMatA.makeRotationY(turn));
        pair[0]!.setMatrixAt(0, _frameMatB.copy(m4).multiply(frameInto(_frameMatA, 0, 0, -gap, 0, lean)));
        pair[1]!.setMatrixAt(0, _frameMatB.copy(m4).multiply(frameInto(_frameMatA, 0, 0, gap, Math.PI, -lean)));
        pair[2]!.setMatrixAt(0, frameInto(_frameMatA, wx + _frameVecA.x, y + lift + 0.03 + high * 0.07, wz + _frameVecA.z, turn + EAST, 0, 0));
        for (let i = 0; i < pair.length; i++) pair[i]!.instanceMatrix.needsUpdate = true;
      },
    }));
  }

  // --- Two loaves -------------------------------------------------------------
  if (era !== 'mishkan') {
    const [x, y, z] = loaves;
    const table = kit.shape('table of the loaves', () => model((m) => {
      const marble = linear(0xe9e3d8);
      m.take(WHITE);
      m.box(0, 1.62, 0, 2.5, 0.16, 1.9, marble);
      m.box(0, 1.5, 0, 2.2, 0.12, 1.6, shade(marble, 0.9), 'Y');
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        m.within(frame(sx * 0.95, 0, sz * 0.68), () => m.turned([[0.17, 0], [0.17, 0.12], [0.1, 0.22], [0.09, 1.2], [0.15, 1.36], [0.15, 1.46]], 8, { color: marble }));
      }
      m.inMetal(() => {
        // The tray, with a raised rim and two handles.
        m.within(frame(0, 1.71, 0), () => {
          m.grid(3, 20, (i, j, o) => {
            const a = (j / 20) * TAU;
            const r = [0, 1.02, 1.12, 1.16][i]!;
            o.x = Math.sin(a) * r;
            o.y = [0.03, 0.03, 0.1, 0.1][i]!;
            o.z = Math.cos(a) * r * 0.76;
            [o.r, o.g, o.b] = shade(GOLD, i === 2 ? 1.1 : 0.96);
          }, { closed: true });
          for (const s of [-1, 1]) m.limb([v3(s * 1.08, 0.08, -0.2), v3(s * 1.28, 0.16, -0.12), v3(s * 1.28, 0.16, 0.12), v3(s * 1.08, 0.08, 0.2)], [0.035], 6, GOLD);
        });
      });
      for (const s of [-1, 1]) m.within(frame(0.03 * s, 1.745, s * 0.37, s * 0.03), () => drawLoaf(m));
    }));
    const watcher = kit.figure('Kohen at the loaves', 'close', KOHEN, { right: [-0.42, 2.0, 0.78], left: [0.42, 2.0, 0.78], nod: 0.4, lean: 0.08 });
    pieces.push(piece(['shavuos_loaves'], [
      kit.still('two loaves of new wheat', 'service_vessels_93', [{ shape: table, at: [x, y, z], turn: EAST }, { shape: watcher, at: [x - 1.75, y, z - 0.3], turn: EAST + 0.1 }]),
    ], {
      // Hide the static court Kohen behind the right festival Kohen's shoulder in Bayis Shlishi.
      hides: era === 'bayis_shlishi' ? [{ name: 'court--1', near: [21, 4, -10] }] : [],
    }));
  }

  // --- Two lambs ----------------------------------------------------------------
  {
    const [x, y, z] = loaves;
    const lamb = kit.shape('lamb:near', () => model((m) => drawLamb(m, 'near')));
    const keeper = kit.figure('Kohen with a lamb', 'close', KOHEN, { right: [-0.3, 1.72, 0.66], left: [0.34, 2.0, 0.6], nod: 0.35, lean: 0.12 });
    const apart = era === 'mishkan' ? 1.5 : 2.5;
    pieces.push(piece(['shavuos_lambs'], [kit.still('two lambs of peace offering', 'mizbeach_haolah', [
      { shape: lamb, at: [x + 0.5, y, z - apart], turn: EAST + 0.35 }, { shape: lamb, at: [x + 1.25, y, z + apart + 0.45], turn: EAST - 0.5 },
      { shape: keeper, at: [x - 0.35, y, z - apart - 0.75], turn: EAST - 0.35 }, { shape: keeper, at: [x - 0.25, y, z + apart + 1.72], turn: EAST + 0.8 },
    ])]));
  }
  return pieces;
}

// ---------------------------------------------------------------------------
// Hakhel
// ---------------------------------------------------------------------------

/** One amah of a turned post, from 0 to 1. The railing stretches it to its own height. */
const BALUSTER: readonly (readonly [number, number])[] = [[0.1, 0], [0.1, 0.1], [0.055, 0.17], [0.125, 0.38], [0.05, 0.72], [0.1, 0.95]];

const VELVET = linear(0x8d1f2b);

/** The scroll on its two silver rollers. Its foot is at the origin. `open` lays it out for reading, with the text towards +Y. */
function drawRoller(m: Model, height: number, thick: number, near: boolean): void {
  const n = near ? 14 : 8;
  const parchment = linear(0xe2cfa6);
  m.take(parchment);
  m.turned([[0, 0.2], [thick, 0.2], [thick, 0.2], [thick, height - 0.2], [thick, height - 0.2], [0, height - 0.2]], n, {
    color: (i, a) => shade(parchment, i === 0 || i === 5 ? 0.6 : 0.86 + 0.12 * Math.cos(a * 3)),
  });
  m.take(WHITE);
  m.inMetal(() => {
    for (const s of [0, 1]) {
      const y = (t: number): number => (s ? height - t : t);
      const profile = [
        [0, -0.2], [0.05, -0.17], [0.035, -0.08], [0.05, 0], [0.05, 0.12], [thick + 0.07, 0.15], [thick + 0.07, 0.19], [0, 0.2],
      ].map(([r, t]) => [r!, y(t!)] as const);
      m.turned(s ? [...profile].reverse() : profile, near ? 10 : 6, { color: SILVER });
    }
  });
}

/** The scroll in its mantle of velvet, with a golden crown on the two rollers. It stands upright, and its middle is at the origin. */
function drawDressedScroll(m: Model): void {
  m.take(VELVET);
  const gold = linear(0xd6a548);
  m.loft([
    { y: -0.72, w: 0.31, d: 0.2 }, { y: -0.68, w: 0.31, d: 0.2 }, { y: -0.6, w: 0.3, d: 0.195 }, { y: -0.1, w: 0.275, d: 0.18 }, { y: 0.5, w: 0.27, d: 0.175 },
    { y: 0.56, w: 0.25, d: 0.15 }, { y: 0.58, w: 0, d: 0 },
  ], 16, (i, a, o) => {
    // A border of gold thread at the hem, and folds that fall from the shoulders.
    const c = i < 2 ? gold : shade(VELVET, (i > 4 ? 0.8 : 1) * (0.82 + 0.2 * Math.cos(a * 8)));
    [o.r, o.g, o.b] = c;
    if (i > 0 && i < 4) { o.x *= 1 + 0.03 * Math.cos(a * 8); o.z *= 1 + 0.03 * Math.cos(a * 8); }
  });
  m.take(WHITE);
  m.inMetal(() => {
    // A shield hangs in front.
    m.within(frame(0, 0.14, 0.175), () => {
      m.loft([
        { y: -0.15, w: 0.02, d: 0.012 }, { y: -0.08, w: 0.11, d: 0.016 }, { y: 0.1, w: 0.12, d: 0.016 }, { y: 0.16, w: 0.05, d: 0.012 },
      ], 8, (_, __, o) => { [o.r, o.g, o.b] = GOLD; });
    });
    for (const s of [-1, 1]) {
      m.turned([[0.03, -0.92], [0.05, -0.88], [0.03, -0.8], [0.03, -0.7]], 6, { color: SILVER });
      m.within(frame(s * 0.13, 0, 0), () => m.turned([[0.035, -0.94], [0.055, -0.88], [0.035, -0.8], [0.035, -0.7]], 6, { color: SILVER }));
    }
    const points = 16;
    m.grid(3, points, (i, j, o) => {
      const a = (j / points) * TAU;
      const r = [0.17, 0.18, 0.15, 0.235][i]!;
      o.x = Math.sin(a) * (r + 0.05);
      o.y = 0.56 + [0, 0.06, 0.12, 0.26][i]! + (i === 3 && j % 2 ? -0.1 : 0);
      o.z = Math.cos(a) * r;
      [o.r, o.g, o.b] = shade(GOLD, i === 1 ? 1.1 : 0.96);
    }, { closed: true });
    for (const k of range(4)) {
      const a = (k + 0.5) * EAST;
      m.limb([v3(Math.sin(a) * 0.2, 0.66, Math.cos(a) * 0.16), v3(Math.sin(a) * 0.17, 0.9, Math.cos(a) * 0.14), v3(0, 0.98, 0)], [0.016], 4, GOLD);
    }
    m.ball(v3(0, 1.03, 0), 0.05, GOLD, 8, 4);
  });
}

/** The breastplate with its twelve stones, and the golden plate on the forehead. */
const CHOSHEN_COLORS = [0x8e1b1f, 0x2f8f5b, 0x2a9c8f, 0x1f5f57, 0x2c4fa3, 0xc9d3d8, 0xc07a1f, 0x7b6f88, 0x6b3fa0, 0x3f7f7a, 0x25231f, 0x9fb36a].map(linear);

function drawGoldenGarments(m: Model, { trunk, head }: Grip): void {
  m.within(trunk, () => {
    const z = ROBE_D(2.42) + 0.035;
    m.inMetal(() => m.box(0, 2.42, z, 0.4, 0.4, 0.03, GOLD, 'z'));
    CHOSHEN_COLORS.forEach((c, i) => {
      const x = 0.115 - (i % 3) * 0.115;
      const y = 2.55 - Math.floor(i / 3) * 0.088;
      m.take(c);
      m.box(x, y, z + 0.025, 0.075, 0.056, 0.02, shade(c, 1.15), 'zxXyY');
    });
    m.inMetal(() => { for (const s of [-1, 1]) m.limb([v3(s * 0.19, 2.6, z), v3(s * 0.27, 2.84, 0.1)], [0.016], 3, GOLD); });
  });
  m.within(head, () => m.inMetal(() => {
    // The Tzitz goes from ear to ear.
    m.grid(1, 8, (i, j, o) => {
      const a = lerp(-1.5, 1.5, j / 8);
      o.x = Math.sin(a) * 0.196;
      o.y = 0.225 + i * 0.06;
      o.z = Math.cos(a) * 0.232;
      [o.r, o.g, o.b] = GOLD;
    }, { outward: v3(0, 0, 1) });
  }));
  m.take(WHITE);
}

const KOHEN_GADOL: Garb = {
  robe: BLUE, band: linear(0xc99b3c), sash: [linear(0xc99b3c), PURPLE, CRIMSON, BLUE], hat: 'mitznefes', sleeve: 0.11, feet: true, beard: 0.22, hair: GREY_HAIR,
};

/** A platform of cedar: a step all round, panelled sides, a railing, and stairs on the north and the south. */
function platformShapes(width: number, height: number): THREE.BufferGeometry[] {
  const half = width / 2;
  const stair = Math.min(3.2, width * 0.36);
  const rail = 1.4;
  return [model((m) => {
    const oak = WHITE;
    m.box(0, 0.16, 0, width + 1.5, 0.32, width + 1.5, oak, 'y');
    m.box(0, height / 2, 0, width - 0.3, height, width - 0.3, oak, 'yY');
    m.box(0, height - 0.14, 0, width + 0.35, 0.28, width + 0.35, oak);
    m.box(0, 0.46, 0, width + 0.1, 0.3, width + 0.1, oak, 'y');
    const rosette = (): void => {
      m.grid(2, 12, (i, j, o) => {
        const a = (j / 12) * TAU;
        const r = [0, 0.26, 0.5][i]! * (i === 2 && j % 2 ? 0.66 : 1) * Math.min(1, height / 3);
        o.x = Math.sin(a) * r;
        o.y = Math.cos(a) * r;
        o.z = [0.13, 0.07, 0.02][i]!;
      }, { closed: true, outward: v3(0, 0, 1) });
    };
    const panels = width > 8 ? 6 : 4;
    for (const side of range(4)) {
      m.within(frame(0, 0, 0, side * EAST), () => {
        for (const i of range(panels + 1)) {
          const x = -half + 0.2 + (i * (width - 0.4)) / panels;
          m.box(x, height / 2 + 0.16, half - 0.06, 0.28, height - 0.8, 0.22, oak, 'zyY');
        }
        for (const i of range(panels)) {
          const x = -half + 0.2 + ((i + 0.5) * (width - 0.4)) / panels;
          if (side % 2 === 0 && Math.abs(x) < stair / 2 + 0.2) continue;
          m.within(frame(x, height / 2 + 0.16, half - 0.14), rosette);
        }
        // The railing. The stairs come up through a gap on the north and on the south.
        const gap = side % 2 === 0 ? stair / 2 : 0;
        const runs: readonly (readonly [number, number])[] = gap ? [[-half, -gap], [gap, half]] : [[-half, half]];
        for (const [a, b] of runs) {
          m.box((a + b) / 2, height + rail, half - 0.16, b - a, 0.16, 0.3, oak);
          m.box((a + b) / 2, height + 0.09, half - 0.16, b - a, 0.18, 0.26, oak, 'yzxX');
        }
        for (const x of gap ? [-half + 0.16, -gap, gap] : [-half + 0.16]) {
          m.box(x, height + 0.85, half - 0.16, 0.34, 1.7, 0.34, oak, 'y');
          m.ball(v3(x, height + 1.88, half - 0.16), 0.2, oak, 8, 4);
        }
      });
    }
    const steps = Math.round(height / 0.5);
    for (const side of [0, 1]) {
      m.within(frame(0, 0, 0, side * Math.PI), () => {
        for (const i of range(steps - 1)) {
          const top = height - (i + 1) * 0.5;
          m.box(0, top / 2, half + 0.25 + i * 0.52, stair, top, 0.54, oak, 'yz');
        }
        for (const s of [-1, 1]) {
          const run = (steps - 1) * 0.52;
          const x = s * (stair / 2 + 0.08);
          m.box(x, 0.85, half + run + 0.1, 0.32, 1.7, 0.32, oak, 'y');
          m.ball(v3(x, 1.88, half + run + 0.1), 0.19, oak, 8, 4);
          m.limb([v3(x, height + rail, half), v3(x, 1.45, half + run)], [0.11], 4, oak);
          m.limb([v3(x, height - 0.1, half), v3(x, 0.1, half + run)], [0.2], 4, oak);
        }
      });
    }
  })];
}

/** Where the turned posts of the railing stand, and how high each of them is. */
function balusterSpots(width: number, height: number): THREE.Matrix4[] {
  const half = width / 2;
  const stair = Math.min(3.2, width * 0.36);
  const out: THREE.Matrix4[] = [];
  const add = (p: V3, h: number): void => { out.push(new THREE.Matrix4().makeScale(1, h, 1).setPosition(p)); };
  const run = (Math.round(height / 0.5) - 1) * 0.52;
  for (const side of range(4)) {
    const m4 = frame(0, 0, 0, side * EAST);
    const gap = side % 2 === 0 ? stair / 2 : 0;
    const n = Math.round(width / 0.8);
    for (const i of range(n)) {
      const x = -half + (i + 0.5) * (width / n);
      if (gap && Math.abs(x) < gap + 0.25) continue;
      add(v3(x, height + 0.16, half - 0.16).applyMatrix4(m4), 1.2);
    }
    if (!gap) continue;
    for (const s of [-1, 1]) {
      for (const i of range(Math.max(2, Math.round(run / 0.75)))) {
        const t = (i + 0.6) / Math.max(2, Math.round(run / 0.75));
        add(v3(s * (stair / 2 + 0.08), lerp(height, 0.2, t), half + run * t).applyMatrix4(m4), 1.2);
      }
    }
  }
  return out;
}

function buildHakhel(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const { center, width, height } = site.bimah;
  const [cx, cy, cz] = center;
  const tent = isTent(era);
  const pieces: Piece[] = [];
  const top = cy + height;
  const half = width / 2;
  const desk = v3(cx + half * 0.36, top, cz);
  const reader = v3(desk.x - 1.12, top, cz);

  // --- The platform -----------------------------------------------------------
  {
    const place = new THREE.Matrix4().makeTranslation(cx, cy, cz);
    const wood = kit.solid('platform of cedar', 'lebanon_cedar', 'lebanonCedar', platformShapes(width, height).map((g) => g.applyMatrix4(place)));
    const post = kit.shape('baluster', () => kit.dress('lebanonCedar', [model((m) => { m.turned(BALUSTER, 5); })]));
    const railing = kit.many('turned posts', 'lebanon_cedar', post, balusterSpots(width, height).map((matrix) => ({
      at: center, matrix: place.clone().multiply(matrix),
    })), { material: kit.library.lebanonCedar });

    // The desk with its velvet cloth, and the chair behind the reader.
    const velvet = kit.shape(`velvet:${tent}`, () => model((m) => {
      const gold = linear(0xd6a548);
      m.take(VELVET);
      // The cloth lies over a desk that slopes towards the reader, and hangs down on three sides.
      const [w, low, high, deep] = [1.15, 1.92, 2.3, 0.52];
      const cols = 16;
      // A row that comes twice parts the velvet from its golden hem.
      m.grid(5, cols, (i, j, o) => {
        // Round the front and the two sides, from the edge of the desk down to the hem.
        const t = j / cols;
        const x = t < 0.22 ? lerp(-deep, deep, t / 0.22) : t > 0.78 ? lerp(deep, -deep, (t - 0.78) / 0.22) : deep;
        const z = t < 0.22 ? -w : t > 0.78 ? w : lerp(-w, w, (t - 0.22) / 0.56);
        const y = lerp(low, high, (x + deep) / (2 * deep));
        const fold = Math.min(i, 3) * 0.02 * Math.cos(j * Math.PI);
        o.x = x * (1 + i * 0.02) + (t >= 0.22 && t <= 0.78 ? fold * 1.6 : 0);
        o.y = [y, y - 0.12, y - 0.8, 0.72, 0.72, 0.5][i]!;
        o.z = z * (1 + i * 0.012) + (t < 0.22 ? -fold : t > 0.78 ? fold : 0);
        [o.r, o.g, o.b] = shade(i > 3 ? gold : VELVET, j % 2 ? 0.78 : 1.06);
      }, { outward: v3(1, 0.15, 0) });
      m.sheet(v3(-deep, low, -w), v3(deep, high, -w), v3(deep, high, w), v3(-deep, low, w), UP, VELVET);
      m.take(WHITE);
      for (const z of [-0.8, 0.8]) m.box(0, 0.95, z, 0.7, 1.9, 0.16, linear(0x6b3f22), 'y');
      m.box(0, 0.1, 0, 0.95, 0.2, 2, linear(0x6b3f22), 'y');
    }));
    const chair = kit.shape('chair', () => model((m) => {
      const oak = linear(0x6b3f22);
      m.box(0, 0.5, 0, 1.15, 1, 1.5, oak, 'yY');
      m.box(-0.52, 1.9, 0, 0.16, 2.6, 1.5, oak, 'y');
      for (const z of [-0.72, 0.72]) {
        m.box(0.02, 1.5, z, 1.1, 0.14, 0.16, oak);
        m.box(0.5, 1.25, z, 0.14, 0.5, 0.14, oak, 'yY');
        m.inMetal(() => { m.ball(v3(-0.52, 3.35, z), 0.12, GOLD, 8, 4); });
      }
      m.take(VELVET);
      m.box(0.03, 1.07, 0, 1.06, 0.2, 1.28, VELVET, 'y');
      m.box(-0.42, 2.2, 0, 0.07, 1.7, 1.16, VELVET, 'x');
      m.take(WHITE);
      // The back ends in a round arch with a golden edge.
      const arc = (t: number): V3 => v3(-0.52, 3.16 + 0.5 * Math.sin(t * Math.PI), -0.74 * Math.cos(t * Math.PI));
      for (const s of [-1, 1]) {
        m.grid(1, 8, (i, j, o) => {
          const p = arc(j / 8);
          o.x = p.x + s * 0.07;
          o.y = i ? p.y : 3.16;
          o.z = p.z;
          [o.r, o.g, o.b] = oak;
        }, { outward: v3(s, 0, 0) });
      }
      m.inMetal(() => m.limb(range(9).map((k) => arc(k / 8)), [0.075], 5, GOLD));
    }));
    const size = tent ? 0.86 : 1;
    const cloth = kit.still('desk and chair', 'lebanon_cedar', [
      { shape: velvet, at: desk.toArray(), size }, ...(tent ? [] : [{ shape: chair, at: [reader.x - 1.5, top, cz] as const }]),
    ]);
    pieces.push(piece(['hakhel_bimah'], [wood, railing, cloth]));
  }

  // --- The people ---------------------------------------------------------------
  {
    const parts: Part[] = [];
    const stairs = half + height * 1.05 + 1.2;
    const places = fill(outerCourt(era), 23, tent ? 184 : era === 'bayis_shlishi' ? 2510 : 2040, 1.42, (x, z) => {
      const dx = Math.abs(x - cx), dz = Math.abs(z - cz);
      return (dx < half + 3.6 && dz < half + 3.7) || (dx < 4.0 && dz < stairs);
    });
    // Two Kohanim with trumpets call the people together.
    const blower = kit.figure('gathering trumpet', 'mid', KOHEN, { right: [-0.1, 3, 0.9], left: [0.12, 2.94, 0.62], nod: -0.2 }, (m, { mouth }) => {
      const n = 7;
      m.inMetal(() => m.within(along(mouth, v3(0, 0.3, 1)), () => {
        m.turned([[0.034, 0], [0.018, 0.05], [0.024, 0.9], [0.07, 1.3], [0.15, 1.42], [0.02, 1.25]], n, { color: GOLD });
      }));
    });
    for (const s of [-1, 1]) parts.push({ shape: blower, at: [cx + half + 0.1, cy, cz + s * (half + 1.5)], turn: EAST - s * 0.5, size: tent ? 0.95 : 1 });
    const court = courtSource(era);
    pieces.push(piece(['hakhel_people'], [
      kit.still('the Kohanim calling the people', court, parts),
      ...multitude(kit, court, places, reader.toArray(), 'families', 70, 'the people who gather'),
      ...galleries(kit, era, reader.toArray()),
    ]));
  }

  // --- The king ---------------------------------------------------------------------
  // At Shiloh and in the wilderness there was no king, so a leader without a crown reads.
  const king: Garb = tent
    ? { robe: LINEN, band: PURPLE, mantle: linear(0x6e4a35), sash: PURPLE, hat: 'turban', beard: 0.3, hair: GREY_HAIR, sleeve: 0.15 }
    : KING;
  {
    const reading = kit.figure(`reader ${tent}`, 'near', king, {
      right: [-0.36, 2.32, 0.74], left: [0.46, 2.2, 0.7], nod: 0.36, lean: 0.05, curl: 0.25, palms: { right: [0, -1, 0.2], left: [0, -1, 0.2] },
    }, (m, { right }) => {
      // He follows the lines with a silver pointer.
      m.inMetal(() => { m.limb([right.clone().add(v3(0, 0.02, -0.06)), right.clone().add(v3(0.06, -0.03, 0.34))], [0.022, 0.008], 5, SILVER, true); });
    });
    const scroll = kit.shape('rollers', () => model((m) => {
      for (const s of [-1, 1]) {
        // The rollers lie on the slope of the desk, with their heads to the reader's left and right.
        m.within(frame(-0.02, 2.18, s * 0.78).multiply(new THREE.Matrix4().makeRotationZ(0.35 + EAST)), () => {
          m.within(frame(0, -0.62, 0), () => drawRoller(m, 1.24, 0.13, true));
        });
      }
    }));
    const size = tent ? 0.86 : 1;
    const sheet = kit.shape('open parchment', () => parchmentShape());
    const still = { at: desk.toArray(), size } as const;
    const page = new THREE.Mesh(kit.own(sheet.clone().applyMatrix4(spotMatrix(still))), kit.card);
    page.name = 'open scroll';
    page.receiveShadow = true;
    pieces.push(piece(['hakhel_king'], [
      kit.still('the reader', 'lebanon_cedar', [{ shape: reading, at: reader.toArray(), turn: EAST }, { shape: scroll, ...still }]), tagSource(page, 'lebanon_cedar'),
    ], { unless: ['hakhel_scroll'] }));
  }

  // --- The scroll goes from hand to hand ------------------------------------------------
  {
    // They stand in a bow on the platform, each an arm's length from the next.
    const bow = tent ? [[-2.45, -0.3], [-2.5, 1.25], [-1.35, 2.3], [0, 1.5]] : [[-3.9, 2.85], [-2.25, 3.5], [-0.55, 3], [0.75, 1.78]];
    const places = [...bow.map(([x, z]) => v3(cx + x!, top, cz + z!)), reader];
    const holding: Pose = { right: [-0.3, 2.12, 0.72], left: [0.3, 2.28, 0.74], nod: 0.12, curl: 0.6, palms: { right: [0.6, 0.2, 0.7], left: [-0.6, 0.2, 0.7] } };
    const garbs: readonly (readonly [string, Garb])[] = [
      ['chazzan', { ...MAN, mantle: linear(0x73805a), robe: WOOL, hatTint: LINEN }],
      ['head of the synagogue', { ...MAN, mantle: linear(0x34508f), robe: LINEN, hatTint: WOOL, hair: GREY_HAIR, beard: 0.26 }],
      ['Segan', { ...KOHEN, beard: 0.18, hair: BROWN_HAIR }],
      ['Kohen Gadol', KOHEN_GADOL],
    ];
    const shapes = garbs.map(([key, garb]) => kit.figure(key, 'close', garb, holding, (m, grip) => { if (garb === KOHEN_GADOL) drawGoldenGarments(m, grip); }));
    shapes.push(kit.figure(`king receives ${tent}`, 'close', king, holding));
    const reach = new THREE.Box3().setFromPoints(places).expandByVector(v3(1.6, 0, 1.6));
    reach.max.y += 5;
    const sources = ['lebanon_cedar', 'lebanon_cedar', 'kohen_hedyot', 'kohen_gadol', 'lebanon_cedar'];
    const men = shapes.map((shape, i) => kit.many(garbs[i]?.[0] ?? 'king', sources[i]!, shape, [{ at: places[i]!.toArray() }], { reach }));
    const scroll = kit.many('Sefer Torah', 'lebanon_cedar', kit.shape('dressed scroll', () => model(drawDressedScroll)), [{ at: places[0]!.toArray() }], { reach });
    /** The middle of the first handing over, and the time from each to the next. */
    const first = ARRIVED + 0.6;
    const every = 2.5;
    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    const back = heading(places[0]!.x - places[1]!.x, places[0]!.z - places[1]!.z);
    const towards = (i: number, k: number): number => (places[k] ? heading(places[k]!.x - places[i]!.x, places[k]!.z - places[i]!.z) : i === 0 ? back : EAST);
    /** The way in which each man faces. He takes the scroll from one side and turns to the other. */
    const turnOf = (i: number, t: number): number => {
      const taken = first + every * (i - 1);
      const a = i === 0 ? towards(0, 1) : towards(i, i - 1);
      let b = i === 4 ? EAST : towards(i, i + 1);
      // The shorter way round.
      while (b - a > Math.PI) b -= TAU;
      while (a - b > Math.PI) b += TAU;
      return i === 0 ? a : lerp(a, b, smoothstep(t, taken + 0.75, taken + 1.9));
    };
    const hands = (i: number, t: number, out: V3): V3 => {
      const turn = turnOf(i, t);
      const p = places[i]!;
      return out.set(p.x + Math.sin(turn) * 0.86, p.y + 2.42, p.z + Math.cos(turn) * 0.86);
    };
    pieces.push(piece(['hakhel_scroll'], [...men, kit.patchesAt(places), scroll], {
      update: (_, t) => {
        for (let i = 0; i < men.length; i++) {
          const mesh = men[i]!;
          const p = places[i]!;
          const near = Math.abs(t - (first + every * (i - 1))) < 0.9 || Math.abs(t - (first + every * i)) < 0.9;
          mesh.setMatrixAt(0, frameInto(_frameMatA, p.x, p.y, p.z, turnOf(i, t), near ? 0.04 : 0));
          mesh.instanceMatrix.needsUpdate = true;
        }
        const step = clamp(Math.floor((t - first + 0.45) / every), -1, 3);
        const at = first + every * step;
        const giver = Math.max(0, step);
        const f = step < 0 ? 0 : smoothstep(t, at - 0.45, at + 0.5);
        hands(giver, t, from);
        hands(Math.min(4, giver + 1), t, to);
        from.lerp(to, f);
        from.y += 0.12 * Math.sin(Math.PI * f);
        const turn = lerp(turnOf(giver, t), turnOf(Math.min(4, giver + 1), t) + Math.PI, f);
        scroll.setMatrixAt(0, frameInto(_frameMatA, from.x, from.y, from.z, turn));
        scroll.instanceMatrix.needsUpdate = true;
      },
    }));
  }
  return pieces;
}

/** Three columns of the open scroll, between the two rollers on the desk. */
function parchmentShape(): THREE.BufferGeometry {
  const [u0, v0, u1, v1] = ATLAS.writing;
  const g = new THREE.PlaneGeometry(1.42, 0.86, 8, 1);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const n = p.count;
  const color = new Float32Array(n * 3).fill(1);
  for (let i = 0; i < n; i++) {
    const s = p.getX(i) / 0.71;
    // It lies flat in the middle and rises to the rollers at both ends.
    p.setZ(i, 0.1 * Math.abs(s) ** 3);
    uv.setXY(i, lerp(u0 + 0.004, u1 - 0.004, uv.getX(i)), lerp(v0 + 0.004, v1 - 0.004, uv.getY(i)));
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('aSway', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  // The top of a column points away from the reader, who stands on the -X side.
  g.rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).rotateZ(0.35).translate(-0.02, 2.16, 0);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

// ---------------------------------------------------------------------------
// Yovel
// ---------------------------------------------------------------------------

/** The three tiers of seats: the radius at which the elders sit, the height of the seat, and how many find room. */
const TIERS = [{ r: 5.9, seat: 1.1, count: 19 }, { r: 7.1, seat: 1.85, count: 24 }, { r: 8.3, seat: 2.6, count: 28 }] as const;

/** Seats "like half of a round threshing floor", so that all see one another. The open side is the north. Sanhedrin 4:3. */
function tierShape(): THREE.BufferGeometry {
  return model((m) => {
    const n = 22;
    const ring = (r0: number, r1: number, y0: number, y1: number): void => {
      const line = [[r0, y0], [r0, y1], [r0, y1], [r1, y1], [r1, y1], [r1, y0]] as const;
      m.grid(5, n, (i, j, o) => {
        const a = (j / n) * Math.PI;
        const [r, y] = line[i]!;
        o.x = Math.cos(a) * r;
        o.y = y;
        o.z = Math.sin(a) * r;
      });
      for (const s of [-1, 1]) m.sheet(v3(s * r0, y0, 0), v3(s * r1, y0, 0), v3(s * r1, y1, 0), v3(s * r0, y1, 0), v3(0, 0, -1), WHITE);
    };
    TIERS.forEach(({ r, seat }) => {
      ring(r - 0.8, r + 0.4, 0, seat - 0.2);
      ring(r - 0.38, r + 0.4, seat - 0.2, seat);
    });
  });
}

/** A desk with an open scroll. It stands on the ground, and the reader is on its -Z side. */
function drawLectern(m: Model, height: number, wide: number): void {
  const oak = linear(0x6f4426);
  m.box(0, 0.08, 0, wide * 0.6, 0.16, 0.6, oak, 'y');
  m.box(0, height / 2, 0, 0.2, height, 0.2, oak, 'yY');
  m.within(frame(0, height, 0, 0, -0.34), () => {
    m.box(0, 0, 0, wide, 0.09, 0.72, oak);
    const page = linear(0xe0cb9f);
    m.sheet(v3(-wide * 0.4, 0.06, -0.28), v3(wide * 0.4, 0.06, -0.28), v3(wide * 0.4, 0.06, 0.28), v3(-wide * 0.4, 0.06, 0.28), UP, page);
    for (const c of [-1, 0, 1]) for (const l of range(3)) {
      const [x, z] = [c * wide * 0.26, 0.17 - l * 0.16];
      m.sheet(v3(x - wide * 0.1, 0.066, z), v3(x + wide * 0.1, 0.066, z), v3(x + wide * 0.1, 0.066, z - 0.06), v3(x - wide * 0.1, 0.066, z - 0.06), UP, shade(page, 0.42));
    }
    for (const s of [-1, 1]) m.limb([v3(s * wide * 0.43, 0.1, -0.4), v3(s * wide * 0.43, 0.1, 0.4)], [0.065], 5, shade(page, 0.85), true);
  });
}

/** Where the horn goes, from the lips to its wide end, in the space of the man who blows it. */
const HORN = new THREE.CatmullRomCurve3([
  v3(0, 3.07, 0.27), v3(-0.03, 3.03, 0.48), v3(-0.1, 3.02, 0.78), v3(-0.2, 3.14, 1.08), v3(-0.31, 3.42, 1.3), v3(-0.41, 3.78, 1.44),
], false, 'centripetal');

/**
 * The horn of a ram, bent, with the rings of its growth. The golden band lies away from the lips, because
 * gold at the place of the mouth makes a shofar invalid. Rosh Hashanah 27b, Rambam Shofar 1:1.
 */
function drawShofar(m: Model): void {
  const rows = 30;
  const cols = 10;
  const point = new THREE.Vector3();
  const along = new THREE.Vector3();
  const side = new THREE.Vector3();
  const out = new THREE.Vector3();
  const radius = curve([[0, 0.034], [0.04, 0.026], [0.2, 0.042], [0.45, 0.066], [0.7, 0.092], [0.9, 0.118], [1, 0.14]]);
  const pale = linear(0xd9b67a);
  const dark = linear(0x4a2f1c);
  const ring = (t: number, a: number, k: number, o: Corner): void => {
    HORN.getPointAt(t, point);
    HORN.getTangentAt(t, along);
    side.set(1, 0, 0).addScaledVector(along, -along.x).normalize();
    out.crossVectors(along, side);
    const r = radius(t) * k;
    // The horn is a little flat.
    const c = Math.cos(a) * r * 0.82;
    const s = Math.sin(a) * r * 1.08;
    o.x = point.x + side.x * c + out.x * s;
    o.y = point.y + side.y * c + out.y * s;
    o.z = point.z + side.z * c + out.z * s;
  };
  m.take(WHITE);
  m.grid(rows + 2, cols, (i, j, o) => {
    const inside = i > rows;
    const t = inside ? (i === rows + 1 ? 1 : 0.86) : i / rows;
    const a = ((j % cols) / cols) * TAU;
    const ridge = t > 0.3 && !inside ? 1 + 0.045 * (i % 2) : 1;
    ring(t, a, inside ? (i === rows + 1 ? 0.86 : 0.5) : ridge, o);
    const tone = clamp(smoothstep(t, 0.12, 0.8) * 0.72 + 0.16 * Math.sin(a * 2 + t * 9) + (i % 2 ? 0.07 : 0), 0, 1);
    [o.r, o.g, o.b] = inside ? shade(dark, 0.5) : blend(pale, dark, tone);
  }, { closed: true });
  m.inMetal(() => {
    for (const [t0, t1] of [[0.24, 0.29], [0.93, 0.985]] as const) {
      m.grid(3, cols, (i, j, o) => {
        const t = [t0, t0, t1, t1][i]!;
        ring(t, ((j % cols) / cols) * TAU, i === 0 || i === 3 ? 1.02 : 1.12, o);
        [o.r, o.g, o.b] = GOLD;
      }, { closed: true });
    }
  });
}

/** The sound of one horn. */
interface Sound {
  /** The middle of its open end, and the way the sound goes. */
  from: V3;
  to: V3;
  /** When each ring is born, as a share of the round. */
  births: readonly number[];
  color: RGB;
  size?: number;
}

/** Rings of light that leave a horn, grow and fade. They stand for the sound. */
function createSoundMaterial({ uTime }: Clock, round: number, life: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    name: 'festival-sound',
    side: THREE.DoubleSide,
    uniforms: { uTime, uRound: { value: new THREE.Vector2(round, life) } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uRound;
      // When in the round the ring is born, and its size.
      attribute vec2 aRing;
      varying vec2 vPlace;
      varying vec3 vTint;
      varying float vAge;
      void main() {
        float age = fract(uTime / uRound.x - aRing.x) * uRound.x / uRound.y;
        vAge = min(age, 1.0);
        vPlace = position.xy;
        vTint = instanceColor;
        // A ring whose life is over shrinks to a point until the next round.
        vec3 p = vec3(position.xy * (0.16 + 2.1 * pow(vAge, 0.8)), 0.12 + 7.5 * vAge) * aRing.y * step(age, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vPlace;
      varying vec3 vTint;
      varying float vAge;
      ${GLSL_NOISE}
      void main() {
        float r = length(vPlace);
        float wide = mix(0.09, 0.035, vAge);
        float g1 = (r - 0.86) / wide;
        float g2 = (r - 0.80) / (wide * 4.0);
        float line = exp(-g1 * g1) + 0.34 * exp(-g2 * g2) * step(r, 0.9);
        float a = r > 0.0 ? atan(vPlace.y, vPlace.x) : 0.0;
        float shimmer = 0.62 + 0.76 * tbNoise2(vec2(a * 3.0 + vAge * 5.0, uTime * 1.3));
        float life = smoothstep(0.0, 0.08, vAge) * pow(max(1.0 - vAge, 0.0), 1.25);
        float k = line * shimmer * life;
        gl_FragColor = vec4(vTint * k * 1.25, clamp(k * 0.5, 0.0, 1.0));
        ${LIGHT_OUTPUT}
      }`,
  });
}

/** The sound of a shofar, and of a silver trumpet. */
const SHOFAR_SOUND: RGB = [1, 0.66, 0.22];
const TRUMPET_SOUND: RGB = [0.72, 0.84, 1];

/** Rings of sound in one draw call. All of it repeats after `round` seconds, and a ring lives for `life` seconds. */
function soundRings(kit: Kit, sounds: readonly Sound[], round: number, life = round): THREE.InstancedMesh {
  const rings = sounds.flatMap((sound) => sound.births.map((birth) => ({ ...sound, birth })));
  const card = kit.own(new THREE.PlaneGeometry(2, 2));
  card.setAttribute('aRing', new THREE.InstancedBufferAttribute(new Float32Array(rings.flatMap(({ birth, size = 1 }) => [birth, size])), 2));
  const mesh = kit.own(new THREE.InstancedMesh(card, kit.own(createSoundMaterial(kit.clock, round, life)), rings.length));
  // The shader moves the rings, so their bounds are set by hand.
  const reach = new THREE.Box3();
  rings.forEach(({ from, to, color, size = 1 }, i) => {
    const m4 = new THREE.Matrix4().makeRotationFromQuaternion(scratch.turn.setFromUnitVectors(v3(0, 0, 1), to.clone().normalize())).setPosition(from);
    mesh.setMatrixAt(i, m4);
    mesh.setColorAt(i, scratch.color.setRGB(...color));
    reach.union(new THREE.Box3(v3(-2.4, -2.4, 0).multiplyScalar(size), v3(2.4, 2.4, 7.8).multiplyScalar(size)).applyMatrix4(m4));
  });
  mesh.name = 'rings of sound';
  mesh.renderOrder = 21;
  mesh.boundingBox = reach;
  mesh.boundingSphere = reach.getBoundingSphere(new THREE.Sphere());
  return mesh;
}

/** How many towns answer the sound. */
const TOWNS = 7;

/** Rings that run out over the land from the Temple Mount, and the answer from the towns on the hills. */
function createEchoMaterial({ uTime }: Clock, centre: V3, towns: readonly THREE.Vector2[]): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    name: 'festival-echo',
    side: THREE.DoubleSide,
    uniforms: { uTime, uCentre: { value: new THREE.Vector2(centre.x, centre.z) }, uTowns: { value: [...towns] } },
    vertexShader: /* glsl */ `
      varying vec2 vGround;
      void main() {
        vGround = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uCentre;
      uniform vec2 uTowns[${TOWNS}];
      varying vec2 vGround;
      ${GLSL_NOISE}
      // Amos between two rings, and amos in a second.
      const float GAP = 330.0;
      const float PACE = 82.0;
      float ring(float d, float front, float wide) {
        float behind = front - d;
        float x = behind / wide;
        float tail = exp(-max(behind, 0.0) / (wide * 7.0));
        return exp(-x * x) + 0.3 * step(0.0, behind) * tail;
      }
      void main() {
        float d = distance(vGround, uCentre);
        float front = mod(uTime * PACE, GAP);
        float light = 0.0;
        for (int i = 0; i < 5; i++) {
          float f = front + float(i) * GAP;
          light += ring(d, f, 5.0 + f * 0.008);
        }
        light *= smoothstep(16.0, 60.0, d) * (1.0 - smoothstep(420.0, 1350.0, d));
        // Each town sounds its own shofar when the ring arrives.
        for (int i = 0; i < ${TOWNS}; i++) {
          float away = distance(uTowns[i], uCentre);
          float since = mod(uTime * PACE - away, GAP) / PACE;
          float here = distance(vGround, uTowns[i]);
          float reach = since * 34.0;
          float h7 = here / 7.0;
          light += 1.15 * ring(here, reach, 2.6 + since) * exp(-since * 0.75);
          light += 1.5 * exp(-h7 * h7) * exp(-since * 1.1);
        }
        light *= 0.8 + 0.4 * tbNoise2(vGround * 0.045 + uTime * 0.25);
        gl_FragColor = vec4(vec3(1.0, 0.68, 0.26) * light * 0.95, clamp(light * 0.38, 0.0, 0.8));
        ${LIGHT_OUTPUT}
      }`,
  });
}

/** The height of the ground in amos. The Temple Mount itself is level. */
function groundAt(x: number, z: number): number {
  const natural = terrainHeightAt(x * AMAH, z * AMAH) / AMAH;
  return Math.abs(x) < 252 && Math.abs(z) < 252 ? Math.max(0, natural) : natural;
}

function sanhedrinCourt(kit: Kit, era: TempleEraId, site: FestivalSite): THREE.Object3D[] {
  const tent = isTent(era);
  const bench = tent ? 'lebanonCedar' : 'jerusalemLimestone';
  const source = era === 'bayis_sheni' ? 'sheni_azarah_six_chambers' : tent ? 'mishkan_courtyard_pillars' : era === 'bayis_sheni_ezra' ? 'sheni_ezras_nashim' : 'outer_court_ritzpah';

  // --- Seventy-one elders -------------------------------------------------------
  {
    const [x, y, z] = site.sanhedrin;
    const cloak: Garb = { robe: 'dye', hat: 'turban', hatTint: LINEN, hair: GREY_HAIR, beard: 0.26, sleeve: 0.16 };
    const listening = kit.figure('elder at rest', 'far', { ...cloak, robe: linear(0xe0d5bf), hatTint: 'dye' }, { seat: 1.1 });
    const sitting = kit.figure('elder in a cloak', 'far', cloak, { seat: 1.1, nod: 0.06 });
    const speaking = kit.figure('elder who speaks', 'far', cloak, { seat: 1.1, right: [-0.5, 2.1, 0.78], left: [0.22, 1.5, 0.62], lean: 0.08 });
    // Front semicircular tier sits ~6 m from the camera — sculpt faces, eyes, and beards at 'mid' detail.
    const listeningNear = kit.figure('elder at rest near', 'mid', { ...cloak, robe: linear(0xe0d5bf), hatTint: 'dye' }, { seat: 1.1 });
    const sittingNear = kit.figure('elder in a cloak near', 'mid', cloak, { seat: 1.1, nod: 0.06 });
    const speakingNear = kit.figure('elder who speaks near', 'mid', cloak, { seat: 1.1, right: [-0.5, 2.1, 0.78], left: [0.22, 1.5, 0.62], lean: 0.08 });
    const parts: Part[] = [];
    const judges = new Map<THREE.BufferGeometry, Spot[]>();
    // The benches of Lishkas HaGazis leave a way of 4 amos to the outer door. Only the Nasi, who has a chair there, sits in it.
    const aisle = era === 'bayis_sheni';
    const full = aisle ? 0.8 : 1;
    TIERS.forEach(({ r, seat, count }, row) => {
      const wing = Math.floor(count / 2);
      for (const i of range(count)) {
        // The Nasi sits in the middle of the first row.
        const nasi = row === 0 && i === 9;
        const k = Math.min(i, count - 1 - i);
        const near = THREE.MathUtils.lerp(0.08, Math.acos(2.42 / r), k / (wing - 1));
        const a = !aisle ? ((i + 0.5) / count) * Math.PI : nasi ? Math.PI / 2 : i < wing ? near : Math.PI - near;
        const at = nasi ? r - 0.45 : r;
        const n = row * 31 + i;
        const shape = !row
          ? (nasi || n % 6 === 2 ? speakingNear : n % 3 === 1 ? listeningNear : sittingNear)
          : (nasi || n % 6 === 2 ? speaking : n % 3 === 1 ? listening : sitting);
        const size = full * (0.97 + ((n * 0.37) % 1) * 0.06);
        const seatSpot: Spot = {
          at: [x + Math.cos(a) * at, y + seat - 1.1 * full + (nasi ? 0.15 : 0), z + Math.sin(a) * at],
          turn: heading(-Math.cos(a), -Math.sin(a)) + 0.16 * Math.sin(n * 2.7), color: nasi ? (era === 'bayis_shlishi' ? linear(0x16171e) : LINEN) : dyeOf(n), size,
        };
        if (!row) parts.push({ shape, ...seatSpot });
        else {
          if (!judges.has(shape)) judges.set(shape, []);
          judges.get(shape)!.push(seatSpot);
        }
      }
    });
    // Carved dark-cedar backrest panel behind the Nasi's white marble chair for clean contrast against the doorway jamb.
    const nasiRow = TIERS[0]!;
    const nasiZ = z + nasiRow.r - (aisle ? 0.45 : 0) + (aisle ? 0.66 : 0.54 * full);
    const nasiBacking = kit.shape('nasi chair backing', () => model((m) => {
      m.box(0, 1.38, 0, 1.5, 2.3, 0.16, DARK_WOOD);
      m.box(0, 2.58, -0.02, 1.66, 0.14, 0.22, shade(DARK_WOOD, 0.82));
      for (const sx of [-0.72, 0.72]) m.box(sx, 1.35, -0.03, 0.14, 2.48, 0.2, linear(0x7e5f34));
    }));
    parts.push({ shape: nasiBacking, at: [x, y + nasiRow.seat - 1.1 * full + 0.15, nasiZ], turn: SOUTH, size: full });
    // "Two scribes of the judges stand before them, one on the right and one on the left."
    const scribe = kit.figure('scribe', 'near', { ...MAN, robe: LINEN, mantle: linear(0x6d7f8c), hatTint: WOOL, sleeve: 0.14 }, {
      right: [-0.2, 2.02, 0.76], left: [0.36, 1.98, 0.7], nod: 0.4, lean: 0.12,
    }, (m, { right }) => {
      m.limb([right.clone().add(v3(0, -0.1, 0.06)), right.clone().add(v3(-0.1, 0.34, -0.04))], [0.014, 0.022], 5, linear(0x8a6a3c), true);
    });
    const desk = kit.shape('scroll on a desk', () => model((m) => drawLectern(m, 1.7, 1.1)));
    const page = kit.shape('page for a desk', () => model((m) => {
      m.sheet(v3(-0.5, 0.02, -0.3), v3(0.5, 0.02, -0.3), v3(0.5, 0.02, 0.3), v3(-0.5, 0.02, 0.3), UP, linear(0xe0cb9f));
      for (const l of range(4)) {
        const z = 0.2 - l * 0.12;
        m.sheet(v3(-0.4, 0.028, z), v3(0.4, 0.028, z), v3(0.4, 0.028, z - 0.05), v3(-0.4, 0.028, z - 0.05), UP, linear(0x5a4630));
      }
      m.turned([[0.07, 0], [0.09, 0.08], [0.05, 0.14], [0.06, 0.16]], 6, { color: DARK_WOOD });
    }));
    const own = era !== 'bayis_sheni';
    for (const s of [-1, 1]) {
      parts.push({ shape: scribe, at: [x + s * 2.6, y, z - 1.95], turn: SOUTH + s * 0.12, color: dyeOf(s + 4) });
      // Lishkas HaGazis has its own desks for the scribes.
      parts.push(own ? { shape: desk, at: [x + s * 2.6, y, z - 1] } : { shape: page, at: [x + s * 2.6, y + 1.82, z - 0.95] });
      parts.push({ shape: desk, at: [x + s * 2.5, y, z + 3], turn: heading(-s, -1.2), size: 0.86 });
    }
    const meshes: THREE.Object3D[] = [kit.still('the Sanhedrin', source, parts)];
    for (const [shape, spots] of judges) meshes.push(kit.many('elders of the Sanhedrin', source, shape, spots, { shadow: false }));
    if (own) {
      const tiers = kit.shape('tiers', tierShape).clone().translate(x, y, z);
      meshes.push(kit.solid('seats in half a circle', source, bench, [tiers]));
      tiers.dispose();
    }
    return meshes;
  }
}

function buildYovel(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const tent = isTent(era);
  const pieces: Piece[] = [];
  // Lishkas HaGazis holds the judges alone. The nation assembles outside.
  const gathering = fill(tent ? camp : outerCourt(era), 31, tent ? 120 : era === 'bayis_shlishi' ? 1440 : 1200, 1.52,
    (x, z) => (Math.abs(x - site.sanhedrin[0]) < 11 && Math.abs(z - site.sanhedrin[2]) < 11)
      || (Math.abs(x - site.freedom[0]) < 10 && Math.abs(z - site.freedom[2]) < 7));
  pieces.push(piece(['yovel_sanhedrin', 'yovel_echo'], multitude(kit, courtSource(era), gathering, site.shofar, 'families', 34, 'Israel at the proclamation', undefined, ['yovel_sanhedrin', 'yovel_echo'])));
  pieces.push(piece(['yovel_freedom'], multitude(kit, courtSource(era), gathering, site.freedom, 'families', 34, 'families of the freed servants', undefined, ['yovel_freedom']), { unless: ['yovel_sanhedrin'] }));

  pieces.push(piece(['yovel_sanhedrin'], sanhedrinCourt(kit, era, site)));

  // --- The shofar ------------------------------------------------------------------
  {
    const blower = kit.figure('shofar', 'near', { ...MAN, robe: LINEN, mantle: linear(0xe9e2d2), sash: BLUE, hatTint: LINEN, hair: GREY_HAIR, beard: 0.24 }, {
      right: [-0.3, 2.86, 0.88], left: [0.16, 2.78, 0.44], nod: -0.1, curl: 1.25, palms: { right: [0.7, 0.7, 0], left: [-0.8, 0.5, 0] },
      elbows: { right: [-1, -0.5, 0], left: [0.9, -0.9, 0] },
    }, (m) => drawShofar(m));
    const turn = NORTH;
    const place = { at: site.shofar, turn };
    const axis = HORN.getTangentAt(1).applyAxisAngle(UP, turn).normalize();
    // Flatten the steep horn-tip tangent so rings radiate outward across the court rather than skyward.
    axis.y = Math.min(axis.y, 0.22);
    axis.normalize();
    const mouth = HORN.getPointAt(1).applyMatrix4(spotMatrix(place)).addScaledVector(axis, -0.05);
    const rings = soundRings(kit, [{ from: mouth, to: axis, births: range(5).map((i) => i / 5), color: SHOFAR_SOUND, size: 0.78 }], 4.2);
    pieces.push(piece(['yovel_shofar'], [kit.still('the shofar of Yovel', 'musical_instruments', [{ shape: blower, ...place }]), rings]));
  }

  // --- Servants who go free -----------------------------------------------------------
  {
    const [x, y, z] = site.freedom;
    const garb: Garb = { robe: 'dye', sash: LEATHER, hat: 'wreath', hair: DARK_HAIR, sleeve: 0.14, beard: 0.08 };
    const toast = kit.figure('free man with a cup', 'mid', garb, {
      right: [-0.34, 3.2, 0.72], left: [0.4, 1.7, 0.5], nod: -0.1,
    }, (m, { right }) => drawCup(m, right.clone().add(v3(0, 0.06, 0.05))));
    const eating = kit.figure('free man at the table', 'mid', { ...garb, hair: BROWN_HAIR }, {
      seat: 0.95, right: [-0.2, 1.98, 0.8], left: [0.34, 1.75, 0.82], nod: 0.1, turn: 0.35,
    }, (m, { right }) => {
      m.ball(right.clone().add(v3(0, 0.06, 0.08)), v3(0.1, 0.07, 0.1), linear(0xb9803f), 5, 3);
    });
    const joyful = kit.figure('free man who rejoices', 'mid', garb, {
      right: [-0.82, 3.55, 0.3], left: [0.82, 3.6, 0.32], elbows: { right: [-1, 0, 0], left: [1, 0, 0] }, nod: -0.22,
    });
    const traveller = kit.figure('free man on his way', 'mid', { ...garb, mantle: undefined }, { right: [-0.52, 2.35, 0.74], left: [0.42, 2.5, 0.2] }, (m, { right, left }) => {
      m.limb([v3(right.x, 0, right.z + 0.1), right.clone().add(v3(0, 1, 0.02))], [0.04, 0.034], 5, WOOD);
      // His bundle, on a strap over the shoulder.
      m.take(linear(0xa88a5c));
      m.ball(v3(0.2, 2.2, -0.5), v3(0.42, 0.36, 0.3), linear(0xa88a5c), 7, 4);
      m.limb([v3(0.2, 2.45, -0.42), v3(0.3, 2.86, 0), left], [0.035], 3, LEATHER);
    });
    const { woman, child } = people(kit, 'holy');
    const table = laidTable(kit, 'close');
    const s = tent ? 0.95 : 1;
    const parts: Part[] = [{ shape: table, at: [x, y, z], turn: EAST, size: s }];
    for (const [k, dz] of [-1.9, 0.1, 2].entries()) {
      parts.push({ shape: eating, at: [x - 1.72, y, z + dz], turn: EAST + (k - 1) * 0.1, color: dyeOf(k * 3 + 2), size: s });
      if (k !== 1) parts.push({ shape: eating, at: [x + 1.72, y, z + dz * 0.95], turn: WEST - (k - 1) * 0.1, color: dyeOf(k * 2 + 7), size: s });
    }
    parts.push(
      { shape: toast, at: [x - 0.9, y, z + 4.3], turn: 2.4, color: dyeOf(1) }, { shape: toast, at: [x - 3.6, y, z - 2.8], turn: EAST, color: dyeOf(9) },
      { shape: joyful, at: [x - 3.9, y, z + 0.6], turn: EAST - 0.2, color: dyeOf(5) },
      { shape: joyful, at: [x + 0.4, y, z - 4.7], turn: 0.4, color: dyeOf(11) }, { shape: traveller, at: [x + 3.6, y, z - 3.6], turn: EAST + 0.2, color: dyeOf(4) },
      { shape: traveller, at: [x + 5.9, y, z - 5.1], turn: EAST, color: dyeOf(8) },
      { shape: woman, at: [x + 8.6, y, z - 4.1], turn: WEST - 0.2, color: dyeOf(6), size: 0.93 }, { shape: child, at: [x + 8, y, z - 5.6], turn: WEST, color: dyeOf(2), size: 0.6 },
    );
    pieces.push(piece(['yovel_freedom'], [kit.still('servants who go free', tent ? 'mishkan_courtyard_pillars' : 'outer_court_ritzpah', parts)]));
  }

  // --- The sound over the land ------------------------------------------------------------
  {
    const centre = v3(site.shofar[0], 0, site.shofar[2]);
    const rows = 30;
    const cols = 44;
    const position: number[] = [];
    const index: number[] = [];
    for (const i of range(rows + 1)) {
      const r = 14 + 1320 * (i / rows) ** 1.7;
      for (const j of range(cols)) {
        const a = (j / cols) * TAU;
        const x = centre.x + Math.sin(a) * r;
        const z = centre.z + Math.cos(a) * r;
        // The sheet lies higher where its squares are large, so that the hills do not cut through it.
        position.push(x, groundAt(x, z) + 2.4 + r * 0.011, z);
        if (i === rows) continue;
        const [p, q] = [i * cols + j, i * cols + ((j + 1) % cols)];
        index.push(p, p + cols, q, q, p + cols, q + cols);
      }
    }
    const sheet = kit.own(new THREE.BufferGeometry());
    sheet.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    sheet.setIndex(index);
    // The towns lie on the hilltops nearest to these places.
    const towns = range(TOWNS).map((i) => {
      const a = 0.5 + i * ((TAU * 3) / 7);
      const at = new THREE.Vector2(centre.x + Math.sin(a) * (430 + i * 62), centre.z + Math.cos(a) * (430 + i * 62));
      for (let step = 40; step > 4; step *= 0.86) {
        const best = range(8).map((k) => new THREE.Vector2(at.x + Math.sin(k * 0.785) * step, at.y + Math.cos(k * 0.785) * step))
          .sort((p, q) => groundAt(q.x, q.y) - groundAt(p.x, p.y))[0]!;
        if (groundAt(best.x, best.y) > groundAt(at.x, at.y)) at.copy(best);
      }
      return at;
    });
    const echo = new THREE.Mesh(sheet, kit.own(createEchoMaterial(kit.clock, centre, towns)));
    echo.name = 'the sound over the land';
    echo.renderOrder = 20;
    pieces.push(piece(['yovel_echo'], [echo]));
  }
  return pieces;
}

// ---------------------------------------------------------------------------
// Rosh Chodesh, the night watch and the blessing of the Kohanim
// ---------------------------------------------------------------------------

type Post = readonly [x: number, y: number, z: number];

/**
 * The posts of the watch. In the Second Temple they follow Middos 1:1, three for Kohanim and twenty-one for
 * Levi'im: at the gates and the corners of Har HaBayis, at the gates and the corners of the Azarah, at two
 * chambers and behind the Kapores. In the First Temple they follow Divrei HaYamim I 26:17-18. The first
 * posts of each list are those of the Kohanim.
 */
const WATCH: Record<TempleEraId, { kohanim: number; posts: readonly Post[] }> = (() => {
  const each = (y: number, places: readonly (readonly [number, number])[]): Post[] => places.map(([x, z]) => [x, y, z]);
  // The families of Levi camped on three sides, and Moshe, Aharon and his sons before the gate. Bamidbar 3:23-38.
  const camp = { kohanim: 2, posts: each(0.04, [
    [-33.5, -11.5], [-33.5, 11.5], [-35, -29], [-35, 29], [-143, -29], [-143, 29], [-100, -30], [-100, 30], [-65, 30], [-65, -30], [-144, 0],
  ]) };
  return {
    mishkan: camp,
    givon: camp,
    shiloh: camp,
    bayis_rishon: {
      kohanim: 0,
      posts: each(0.03, [
        [82, -10.5], [82, 10.5], [82, -24], [82, 24], [82, -60], [82, 60], [-150, -102], [-75, -102], [0, -102], [60, -102], [-150, 102], [-75, 102], [10.5, 102], [60, 102],
        [30.5, -8], [30.5, 8], [30.5, -45], [30.5, 45], [-84, -50.5], [-202, -54], [-202, -18], [-202, 18], [-202, 54], [-202, 90],
      ]),
    },
    bayis_sheni_ezra: {
      kohanim: 3,
      posts: [
        ...each(16.04, [[-84.6, -55.2], [-21, -64.5], [-21, 64.5]]),
        ...each(0.04, [[240, 7], [-240, -7], [7, -240], [-27, 240], [27, 240], [240, 240], [240, -240], [-240, 240], [-240, -240]]),
        [38, 6.04, -15], ...each(0.04, [[-71, -73], [-71, 73], [-21, 73], [174, 15], [-168, 73.5], [-168, -73.5], [169, 73.5], [169, -73.5], [-130, -73], [-110, -73], [-168, 0]]),
      ],
    },
    bayis_sheni: {
      kohanim: SHENI_WATCH.kohanim.length,
      posts: [...SHENI_WATCH.kohanim, ...SHENI_WATCH.leviim].map((post): Post => { const [x, y, z] = sheniWatchPost(post); return [x, y, z]; }),
    },
    bayis_shlishi: {
      kohanim: 3,
      posts: [
        ...each(4, [[-24.6, -29.7], [38.5, 30], [-38, 16]]),
        ...each(0, [[199, -15], [199, 15], [-15, -197], [15, -197], [-15, 197], [15, 197]]), ...each(0.1, [[211, 201], [211, -201], [-211, 201], [-211, -201]]),
        ...each(0.05, [[124, -8], [124, 8], [-8, -112], [8, -112], [-8, 112], [8, 112]]), ...each(0, [[57.5, 57.5], [57.5, -57.5], [-130, -124], [-130, 124], [-57.5, -124]]),
      ],
    },
  };
})();

/** A stand of bronze with a basket of fire. Its foot is at the origin. Returns where the flame starts. */
function drawFireStand(m: Model): V3 {
  m.inMetal(() => {
    for (const k of range(3)) {
      const a = (k / 3) * TAU;
      m.limb([v3(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5), v3(Math.sin(a) * 0.12, 0.5, Math.cos(a) * 0.12)], [0.05, 0.045], 3, BRONZE);
    }
  });
  m.take(WOOD);
  m.limb([v3(0, 0.4, 0), v3(0, 3.5, 0)], [0.075, 0.06], 4, WOOD);
  m.inMetal(() => m.turned([
    [0.06, 3.35], [0.16, 3.5], [0.3, 3.75], [0.34, 3.95], [0.28, 3.8],
  ].filter((_, i) => i !== 2) as [number, number][], 6, { color: (i) => shade(BRONZE, i === 3 ? 0.4 : 1) }));
  m.take(WHITE);
  m.ball(v3(0, 3.85, 0), v3(0.25, 0.12, 0.25), linear(0x3a1c0e), 5, 2);
  return v3(0, 3.86, 0);
}

/**
 * One who sleeps on the ground under his cloak, with his head towards +Z. A Kohen of the watch has no bed. He sleeps on the floor in clothes of his own,
 * and his garments of service lie folded by his head (`folded`). Tamid 1:1, Beis HaBechirah 8:6.
 */
function drawSleeper(m: Model, cover: Tint, folded = false): void {
  const cloth = m.take(cover);
  const flat = Math.PI / 2;
  m.loft([
    { y: 0.14, z: -1.5, w: 0.2, d: 0.14, pitch: flat }, { y: 0.2, z: -0.7, w: 0.33, d: 0.2, pitch: flat }, { y: 0.27, z: 0.2, w: 0.42, d: 0.27, pitch: flat },
    { y: 0.24, z: 0.9, w: 0.36, d: 0.24, pitch: flat }, { y: 0.2, z: 1.05, w: 0, pitch: flat },
  ], 6,
    (i, a, o) => { [o.r, o.g, o.b] = shade(cloth, (0.8 + 0.25 * Math.cos(a)) * (i % 2 ? 0.9 : 1)); });
  m.take(WHITE);
  m.box(0, 0.07, 1.22, 0.9, 0.14, 0.5, linear(0x8a7a5c), 'y');
  if (folded) for (const [y, w] of [[0.05, 0.72], [0.14, 0.6]] as const) m.box(0, y, 1.75, w, 0.1, 0.4, LINEN, 'y');
  m.ball(v3(0, 0.3, 1.2), v3(0.16, 0.17, 0.22), SKIN, 5, 3);
  m.ball(v3(0, 0.34, 1.32), v3(0.175, 0.17, 0.16), DARK_HAIR, 5, 2);
}

function buildRoshChodesh(kit: Kit, era: TempleEraId, site: FestivalSite, shabbos: boolean): Piece[] {
  const tent = isTent(era);
  const pieces: Piece[] = [];
  const [ax, floor, az] = site.altar.center;
  const torchOf = (key: string, tier: Tier, garb: Garb): THREE.BufferGeometry => kit.figure(key, tier, garb, {
    right: [-0.52, 2.5, 0.72], left: [0.4, 1.75, 0.42],
  }, (m, { right }) => [drawTorch(m, right, v3(-0.06, 1, 0.16), tier)]);
  const fireLight = (at: V3, power: number, seed: number): Lamp => ({ at, color: 0xff9a45, power, seed });

  // --- The officer on his round ---------------------------------------------------
  if (!tent) {
    const [x, y, z] = site.officer;
    const bearer = shabbos ? null : torchOf('torch bearer', 'mid', { ...LEVI, hatTint: WOOL });
    const officer = kit.figure('officer of Har HaBayis', 'mid', {
      robe: linear(0xd8cbb0), band: CRIMSON, sash: CRIMSON, mantle: linear(0x3d4a63), hat: 'turban', hatTint: LINEN, hair: GREY_HAIR, beard: 0.2, sleeve: 0.14,
    }, { right: [-0.5, 2.3, 0.72], left: [0.36, 2, 0.5], nod: 0.05 }, (m, { right }) => {
      m.limb([v3(right.x, 0, right.z + 0.12), right.clone().add(v3(0, 1.5, 0))], [0.05, 0.045], 4, DARK_WOOD);
      m.inMetal(() => { m.ball(right.clone().add(v3(0, 1.55, 0)), 0.09, BRONZE, 6, 3); });
    });
    // Torches go before him and behind him. At the end of the way he stands before the guard.
    const marks = [[-1.5, -1.25], [-1.5, 1.25], [-5.4, -1.2], [-5.4, 1.2]] as const;
    const reach = new THREE.Box3(v3(x - 19, y, z - 2.5), v3(x + 1, y + 6, z + 2.5));
    const bearers = bearer && kit.many('torch bearers', 'avodah_guards', bearer, marks.map(() => ({ at: site.officer, color: LINEN })), { reach });
    const man = kit.many('officer of Har HaBayis', 'avodah_guards', officer, [{ at: site.officer }], { reach });
    const officerFeet = kit.many('officer walking feet', 'avodah_guards', walkingFootShape(kit), range(2).map(() => ({ at: site.officer })), { reach, shadow: false });
    const bearerFeet = bearer ? kit.many('torch bearer feet', 'avodah_guards', walkingFootShape(kit), range(marks.length * 2).map(() => ({ at: site.officer })), { reach, shadow: false }) : null;
    const tip = bearer && tipsOf(bearer)[0]!;
    const fire = bearer && kit.flames(marks.map(() => ({ at: toV3(site.officer), size: 1.05 })), 11, reach);
    const glow = v3(x - 1.5, y + 4.6, z);
    const m4 = new THREE.Matrix4();
    const at = new THREE.Vector3();
    // On Shabbos the fixed lamps at the watch posts illuminate his route (Beis HaBechirah 8:10–12).
    pieces.push(piece(['night_officer'], [man, kit.patches(man), officerFeet, ...(bearers && bearerFeet && fire ? [bearers, kit.patches(bearers), bearerFeet, fire.mesh] : [])], {
      lamps: shabbos ? [] : [fireLight(glow, 10, 3)],
      update: (_, since) => {
        const left = 11 * (1 - smoothstep(since, -1.5, 8.5));
        const walked = 11 - left;
        const gait = clamp(Math.min(left, walked) * 1.1, 0, 1);
        const oSteps = walked / WALK_PAIR_AMAH;
        const oPhase = oSteps * TAU;
        const ox = x - 3.4 - left;
        man.setMatrixAt(0, frameInto(m4, ox, y + gait * 0.032 * Math.abs(Math.sin(oPhase)), z, EAST, 0.025 * gait, gait * 0.018 * Math.sin(oPhase)));
        writeWalkFeet(officerFeet, 0, ox, y, z, EAST, oSteps, gait, 1);
        man.instanceMatrix.needsUpdate = true;
        officerFeet.instanceMatrix.needsUpdate = true;
        if (!bearers || !bearerFeet || !fire || !tip) return;
        for (let i = 0; i < marks.length; i++) {
          const [dx, dz] = marks[i]!;
          const bSteps = walked / WALK_PAIR_AMAH + i * 0.27;
          const bPhase = bSteps * TAU;
          const bx = x + dx - left;
          const bz = z + dz;
          frameInto(m4, bx, y + gait * 0.032 * Math.abs(Math.sin(bPhase)), bz, EAST, 0.025 * gait, gait * 0.018 * Math.sin(bPhase));
          bearers.setMatrixAt(i, m4);
          writeWalkFeet(bearerFeet, i, bx, y, bz, EAST, bSteps, gait, 1);
          fire.move(i, at.copy(tip).applyMatrix4(m4), 1.05);
        }
        bearers.instanceMatrix.needsUpdate = true;
        bearerFeet.instanceMatrix.needsUpdate = true;
        glow.x = x - 1.5 - left;
      },
    }));
  }

  const stand = kit.shape('fire stand', () => {
    let flame: V3;
    const shape = model((m) => { flame = drawFireStand(m); });
    shape.userData.tips = [flame!];
    return shape;
  });

  // --- The round before dawn ---------------------------------------------------------
  {
    const [x, y, z] = site.meeting;
    const size = tent ? 0.95 : 1;
    const count = tent ? 3 : 4;
    const gap = 1.75;
    const byChavitin = era === 'bayis_sheni';
    const way = byChavitin ? 8 : tent ? 11 : 15;
    const follower = kit.figure('Kohen on the round', 'mid', KOHEN, { right: [-0.3, 2, 0.6], left: [0.3, 1.95, 0.62] });
    const leader = shabbos ? follower : torchOf('leader of the round', 'mid', KOHEN);
    const reach = new THREE.Box3(v3(x - 6, y, z - way - 14), v3(x + 4, y + 6, z + way + 14));
    const leaders = kit.many(shabbos ? 'leaders by lamplight' : 'leaders with torches', 'avodah_guards', leader, [{ at: site.meeting }, { at: site.meeting }], { reach });
    const others = kit.many('Kohanim on the round', 'avodah_guards', follower, range((count - 1) * 2).map(() => ({ at: site.meeting })), { reach });
    const roundFeet = kit.many('inspection Kohanim feet', 'avodah_guards', walkingFootShape(kit), range(count * 4).map(() => ({ at: site.meeting })), { reach, shadow: false });
    // Tamid 1:3, Beis HaBechirah 8:10. The two lamps lit before Shabbos stay on their stands.
    const tip = shabbos ? null : tipsOf(leader)[0]!;
    const fixed: Part[] = [];
    const glow = [-1, 1].map((s) => {
      if (!shabbos) return v3(x - 0.5, y + 4.6, z + s * 3);
      const foot = v3(x + 2.6, y, z + s * 2.8);
      fixed.push({ shape: stand, at: foot.toArray() });
      return foot.clone().add(tipsOf(stand)[0]!);
    });
    const fire = kit.flames(glow.map((p) => ({ at: p.clone(), size: 1.25, broad: 1.2 })), 17, reach);
    const m4 = new THREE.Matrix4();
    const at = new THREE.Vector3();
    pieces.push(piece(['night_inspection'], [leaders, others, kit.patches(leaders), kit.patches(others), roundFeet, fire.mesh,
      ...(fixed.length ? [kit.still('pre-lit inspection lamps', 'avodah_guards', fixed)] : [])], {
      lamps: glow.map((p, i) => fireLight(p, tent ? 7 : 11, 5 + i)),
      update: (_, since) => {
        const left = way * (1 - smoothstep(since, -2, 10));
        const walked = way - left;
        const gait = clamp(Math.min(left, walked) * 1.1, 0, 1);
        for (let g = 0; g < 2; g++) {
          const s = g ? 1 : -1;
          for (let k = 0; k < count; k++) {
            const steps = walked / (WALK_PAIR_AMAH * size) + k * 0.31 + g * 0.5;
            const phase = steps * TAU;
            const walk = gait * Math.sin(phase);
            const distance = 1.55 + k * gap + left;
            // Final approach to the north door. Pass west of the room at x=15.5, then turn east.
            const bend = byChavitin && s > 0;
            // The northern file skirts the open Nikanor leaves at x >= 19.6, |z| = 4.6.
            const dx = bend ? -Math.min(distance, 4.5)
              : byChavitin ? -1.8 * smoothstep(distance, 1.55, 3.5) : (k % 2 ? 0.28 : -0.12) * s;
            const dz = bend ? Math.max(0, distance - 4.5) : s * distance;
            const baseTurn = s < 0 ? SOUTH : NORTH;
            const turn = bend ? lerpYaw(EAST, baseTurn, smoothstep(distance, 3.6, 5.4)) : baseTurn;
            const px = x + dx;
            const pz = z + dz;
            frameInto(m4, px, y + 0.03 * Math.abs(walk), pz, turn, 0.022 * gait, 0.018 * walk, size);
            writeWalkFeet(roundFeet, g * count + k, px, y, pz, turn, steps, gait, size);
            if (k) others.setMatrixAt(g * (count - 1) + k - 1, m4);
            else {
              leaders.setMatrixAt(g, m4);
              if (tip) {
                fire.move(g, at.copy(tip).applyMatrix4(m4), 1.25);
                glow[g]!.set(at.x - 0.4, at.y + 0.5, at.z);
              }
            }
          }
        }
        leaders.instanceMatrix.needsUpdate = others.instanceMatrix.needsUpdate = roundFeet.instanceMatrix.needsUpdate = true;
      },
    }));
  }

  // --- The fire that warms the Kohanim --------------------------------------------------
  {
    const [x, y, z] = site.hearth;
    // Beis HaMoked stands in both models of the Second Temple, and in that of Herod with a hearth of its own. All here is in its outer half, which was Chol.
    const moked = era === 'bayis_sheni';
    const ezra = era === 'bayis_sheni_ezra';
    const hearth = kit.shape('hearth', () => model((m) => {
      const stone = linear(0xb9ab92);
      m.turned([[1.55, 0], [1.55, 0.5], [1.55, 0.5], [1.15, 0.56], [1.1, 0.2], [0, 0.16]], 12, {
        color: (i, a) => (i > 3 ? linear(0x1e1510) : shade(stone, 0.8 + 0.2 * Math.abs(Math.sin(a * 3)))),
      });
      for (const k of range(5)) {
        const a = (k / 5) * TAU + 0.4;
        m.limb([
          v3(Math.sin(a) * 0.95, 0.35, Math.cos(a) * 0.95), v3(-Math.sin(a) * 0.12, 0.85, -Math.cos(a) * 0.12),
        ], [0.12, 0.09], 5, (i) => (i ? linear(0x5a2410) : linear(0x2c1a10)), true);
      }
    }));
    const size = tent || ezra ? 0.7 : 1;
    const elder = kit.figure('elder with the keys', 'far', {
      ...MAN, robe: LINEN, mantle: undefined, sash: undefined, hatTint: WOOL, hair: GREY_HAIR, beard: 0.24,
    }, { seat: 1, right: [-0.3, 1.85, 0.72], left: [0.3, 1.7, 0.7], nod: 0.2 }, (m, { right }) => {
      m.inMetal(() => { for (const s of [-1, 1]) m.limb([right.clone().add(v3(0, 0, 0.1)), right.clone().add(v3(s * 0.14, -0.5, 0.16))], [0.02, 0.035], 3, BRONZE); });
    });
    const warming = kit.figure('Kohen who warms himself', 'far', { ...MAN, robe: 'dye', mantle: undefined, sash: undefined, hatTint: LINEN }, {
      right: [-0.36, 2.15, 0.85], left: [0.36, 2.15, 0.85], nod: 0.15,
    });
    // In Herod's Beis HaMoked the bedding and the folded garments belong to the room.
    const sleeper = kit.shape(`sleeper:${ezra}`, () => model((m) => drawSleeper(m, 'dye', ezra)));
    const at = (dx: number, dz: number, up = 0): readonly [number, number, number] => [x + dx, y + up, z + dz];
    const parts: Part[] = moked ? [] : [{ shape: hearth, at: site.hearth, size }];
    if (moked) {
      // The elders sit on the ledges of stone, and the young Kohanim sleep on the floor. Tamid 1:1.
      parts.push(
        { shape: elder, at: at(-8.7, -0.25, -0.2), turn: EAST }, { shape: elder, at: at(-0.8, -7.75, -0.2), turn: 0.1 }, { shape: elder, at: at(2.7, -7.75, -0.2), turn: -0.15 },
        { shape: warming, at: at(-3.5, -0.9), turn: 1.32, color: dyeOf(4) }, { shape: warming, at: at(2.3, -3), turn: -0.65, color: dyeOf(7) },
        ...MOKED_BEDDING.floor.map(([bx, bz, turn], i): Part => ({ shape: sleeper, at: [bx, y + MOKED_BEDDING.mat.thick, bz], turn, color: dyeOf([2, 9, 5, 0][i]!) })),
      );
    } else if (ezra) {
      // Two elders sit on a bench at the north wall. The two who sleep lie beside the hearth, north and south, as one does not lie down there between east
      // and west (Beis HaBechirah 7:9). They keep 1.1 amos north of the stones that mark the holy half, at z = -67.5, and leave the ways to the four rooms free.
      const bench = kit.shape('bench of the watch', () => model((m) => m.box(0, 0.5, 0, 4.2, 1, 1.1, linear(0xb9ab92), 'y')));
      parts.push(
        { shape: bench, at: at(0, -2.55) },
        { shape: elder, at: at(-1.05, -2.45), turn: 0.2 }, { shape: elder, at: at(1.05, -2.45), turn: -0.2, size: 0.98 },
        { shape: warming, at: at(-1, 1.75), turn: 2.62, color: dyeOf(4) }, { shape: warming, at: at(1, 1.75), turn: -2.62, color: dyeOf(7) },
        { shape: sleeper, at: at(-2.4, 0.9), turn: 0, color: dyeOf(2) }, { shape: sleeper, at: at(2.4, 0.9), turn: 0, color: dyeOf(9) },
      );
    } else if (tent) {
      // The camp of Moshe, Aharon and his sons, outside the court. Logs lie round the fire.
      const log = kit.shape('log by the fire', () => model((m) => m.limb([v3(-1.5, 0.42, 0), v3(1.5, 0.42, 0)], [0.42], 8, WOOD)));
      const r = 2.5;
      for (const a of [-2.35, -0.8, 2.35]) parts.push({ shape: log, at: at(Math.sin(a) * r, Math.cos(a) * r), turn: a });
      for (const [i, a] of [-2.15, -2.6, -0.75].entries()) parts.push({
        shape: elder, at: at(Math.sin(a) * r, Math.cos(a) * r, -0.2), turn: a + Math.PI, size: 0.97 + i * 0.02,
      });
      for (const [i, a] of [0.85, 2.3].entries()) parts.push({
        shape: warming, at: at(Math.sin(a) * (r - 0.9), Math.cos(a) * (r - 0.9)), turn: a + Math.PI, color: dyeOf(i * 3 + 4),
      });
      // They too lie north and south. Beis HaBechirah 7:9 forbids it between east and west in every place.
      for (const [i, a] of [1.35, 0.3].entries()) parts.push({ shape: sleeper, at: at(Math.sin(a) * (r + 1.3), Math.cos(a) * (r + 1.3)), turn: i ? 0.12 : Math.PI - 0.1, color: dyeOf(i * 7 + 2) });
    } else {
      // The First and the Third House: Levi'im who keep the watch outside the holy court stand by the fire. The sources tell of the posts and not of a fire.
      const levi = kit.figure('Levi who warms himself', 'far', { ...MAN, robe: 'dye', mantle: undefined, sash: undefined, hat: 'turban', hatTint: LINEN }, {
        right: [-0.36, 2.15, 0.85], left: [0.36, 2.15, 0.85], nod: 0.15,
      });
      for (const [i, a] of [-2.4, 0.95, 2.6].entries()) parts.push({ shape: levi, at: at(Math.sin(a) * 2.7, Math.cos(a) * 2.7), turn: a + Math.PI, color: dyeOf(i * 3 + 4) });
    }
    const fires = range(6).map((k) => {
      const a = k * 2.4;
      const r = k ? (moked ? 0.95 : 0.48) * size : 0;
      return { at: v3(x + Math.sin(a) * r, y + (moked ? 1 : 0.5) * size, z + Math.cos(a) * r), size: size * (k ? 1.15 + (k % 3) * 0.25 : 2), broad: 1.4, glow: k ? 0 : 1.2 };
    });
    const meshes: THREE.Object3D[] = [kit.still('the watch by the fire', 'avodah_guards', parts), kit.flames(fires, 23).mesh];
    pieces.push(piece(['night_hearth'], meshes, { lamps: [fireLight(v3(x, y + (moked ? 3.6 : 2.6 * size), z), tent || ezra ? 11 : 17, 9)] }));
  }

  // --- The posts ------------------------------------------------------------------------
  {
    const { kohanim, posts } = WATCH[era];
    const guard = (key: string, garb: Garb, tier: Tier): THREE.BufferGeometry => kit.figure(key, tier, garb, { right: [-0.46, 2.2, 0.7] }, (m, { right }) => {
      m.limb([v3(right.x, 0, right.z + 0.1), right.clone().add(v3(0, 1.9, 0.02))], [0.035, 0.03], 3, WOOD);
    });
    const levi = (tier: Tier): THREE.BufferGeometry => guard('Levi on watch', { ...MAN, robe: 'dye', mantle: undefined, sash: undefined, hat: 'turban', hatTint: LINEN }, tier);
    const kohen = (tier: Tier, elder: boolean): THREE.BufferGeometry => guard(elder ? 'elder on watch' : 'Kohen on watch', {
      ...KOHEN, sash: undefined, robe: linear(0xd9d0bd), ...(elder ? { hair: GREY_HAIR, beard: 0.24 } : {}),
    }, tier);
    const parts: Part[] = [];
    const fires: { at: V3; size: number; broad: number }[] = [];
    posts.forEach(([x, y, z], i) => {
      // The Levi'im look away from the sanctuary. The Kohanim watch within, and look into the court. The stand is at the left hand.
      const turn = (!tent && i < kohanim ? heading(ax - x, az - z) : heading(x - ax + 14, z - az)) + Math.sin(i * 2.1) * 0.3;
      const side = turn + EAST;
      // The outer posts of Herod's court are on the stairs of the Chel. There the stand is beside the man on the same step, along the wall.
      const onStairs = era === 'bayis_sheni' && y > 3 && y < 5;
      // The terrace of Lishkas HaGazis is two amos wide and runs along Z, so there the stand is south of the man.
      const onTerrace = era === 'bayis_sheni' && y === 6;
      const at = onTerrace ? [x, y, z + 1.35] as const : !onStairs ? [x + Math.sin(side) * 1.35, y, z + Math.cos(side) * 1.35] as const
        : Math.abs(z) > 70 ? [x + (x > ax ? -1.35 : 1.35), y, z] as const : [x, y, z + 1.35] as const;
      // Most posts are far from the places where the night is shown.
      const tier = tent || [site.officer, site.meeting, site.hearth].some((p) => Math.hypot(p[0] - x, p[2] - z) < 32) ? 'far' : 'tiny';
      parts.push({ shape: i < kohanim ? kohen(tier, era === 'bayis_sheni' && i === 0) : levi(tier), at: [x, y, z], turn, color: dyeOf(i + 5) }, { shape: stand, at, turn: i, size: tent ? 0.9 : 1 });
      fires.push({ at: v3(...at).addScaledVector(tipsOf(stand)[0]!, tent ? 0.9 : 1), size: 1.25, broad: 1.25 });
    });
    // Two of the posts give real light: the one nearest to the officer and the one nearest to the meeting.
    const nearest = (p: Vec3): V3 => [...fires].sort((a, b) => a.at.distanceTo(toV3(p)) - b.at.distanceTo(toV3(p)))[0]!.at;
    pieces.push(piece(['night_torches'], [kit.still('posts of the watch', 'avodah_guards', parts), kit.flames(fires, 29).mesh], {
      lamps: [site.officer, site.meeting].map((p, i) => fireLight(nearest(p).clone().add(v3(0, 0.8, 0)), 8, 13 + i)),
    }));
  }

  // --- The trumpets over the Musaf ----------------------------------------------------------
  {
    const blower = kit.figure('trumpet at the altar', 'close', KOHEN, {
      right: [-0.1, 2.98, 0.95], left: [0.12, 2.9, 0.66], nod: -0.12,
    }, (m, { mouth }) => drawTrumpet(m, mouth, v3(0, 0.2, 1), 'close', 1.5));
    const limbs = kit.figure('Kohen with the offering', 'far', KOHEN, { right: [-0.26, 2.3, 0.72], left: [0.3, 2.15, 0.74], nod: 0.1 }, (m) => {
      const meat = linear(0x9c4a3a);
      m.limb([
        v3(-0.62, 2.5, 0.78), v3(-0.2, 2.42, 0.86), v3(0.35, 2.34, 0.84), v3(0.72, 2.3, 0.74),
      ], [0.07, 0.17, 0.2, 0.06], 5, (i) => (i === 0 || i === 3 ? linear(0xd9c9b4) : shade(meat, i === 1 ? 0.9 : 1.1)), true);
    });
    const bowl = kit.figure('Kohen with flour and wine', 'far', KOHEN, { right: [-0.24, 2.25, 0.78], left: [0.24, 2.25, 0.78], nod: 0.14 }, (m) => {
      m.within(frame(0, 2.38, 0.95), () => {
        m.inMetal(() => m.turned([[0.12, -0.1], [0.28, 0.04], [0.36, 0.2], [0.3, 0.16]], 8, { color: SILVER }));
        m.ball(v3(0, 0.14, 0), v3(0.28, 0.12, 0.28), linear(0xeadfc4), 6, 2);
      });
    });
    // Two Kohanim stand at the table of the fats, west of the ramp. Tamid 7:3.
    const west: Record<TempleEraId, readonly (readonly [number, number])[]> = {
      mishkan: [[-63.6, 5.2], [-63.8, 7.8]], shiloh: [[-63.6, 5.2], [-63.8, 7.8]], bayis_rishon: [[-24.5, 18], [-24.5, 22.5]],
      givon: [[-63.6, 5.2], [-63.8, 7.8]],
      // In Bayis Shlishi, step trumpeters south of the stream (z ≈ 22.5) and clear of the Kiyor wash stations.
      bayis_sheni_ezra: [[-34.2, 23], [-34.2, 28.6]], bayis_sheni: [[-34.2, 23], [-34.2, 28.6]], bayis_shlishi: [[-24.6, 24.4], [-24.6, 30.8]],
    };
    const parts: Part[] = west[era].map(([x, z], i) => ({ shape: blower, at: [x, floor, z], turn: heading(ax - x, az - z) + (i ? 0.08 : 0.2), size: tent ? 0.95 : 1 }));
    // Others bring the parts of the offering to the foot of the ramp.
    const { rampEnd, rampHalf } = site.altar;
    for (const i of range(tent ? 3 : 6)) {
      const x = ax - rampHalf + 1.5 - i * (tent ? 1.6 : 2.3);
      const z = az + rampEnd + (tent ? 1.5 : 2.6) + Math.sin(i * 1.9) * 0.3;
      parts.push({ shape: i % 3 === 2 ? bowl : limbs, at: [x, floor, z], turn: EAST + (i === 0 ? 0.9 : 0), size: tent ? 0.95 : 1 });
    }
    const { distant, flute, lyre, harp } = choir(kit);
    const order = [distant, lyre, distant, flute, distant, harp];
    choirPlaces(era, site).slice(0, 7).forEach((at, i) => parts.push({ shape: order[i % order.length]!, at, turn: WEST + Math.sin(i * 2.3) * 0.12 }));
    pieces.push(piece(['rosh_chodesh_trumpets'], [kit.still('Kohanim and Leviim at the Musaf', 'avodah_chatzotzros', parts)], {
      hides: [
        ...staticTrumpeters(era, floor),
        ...(era === 'bayis_shlishi'
          ? ([
              { name: 'wash-south', near: [-24, 4, 19.1] },
              { name: 'wash-east', near: [-24, 4, 12.9] },
              { name: 'vessels--1', near: [-20, 4, 24] },
              { name: 'vessels-1', near: [-20, 4, 28] },
            ] as const)
          : []),
      ],
    }));
  }

  // --- The blessing ---------------------------------------------------------------------------
  {
    const [x, y, z] = site.blessing;
    /** Hands above the head, with the palms to the people. */
    const raised: Pose = { right: [-0.4, 3.9, 0.36], left: [0.4, 3.9, 0.36], elbows: { right: [-1, 0, 0.4], left: [1, 0, 0.4] }, nod: 0.08 };
    const front = kit.figure('Kohen who blesses', 'mid', KOHEN, raised);
    const back = kit.figure('Kohen who blesses', 'far', KOHEN, raised);
    // The Kohen Gadol does not raise his hands above the Tzitz. Tamid 7:2.
    const gadol = kit.figure('Kohen Gadol who blesses', 'close', KOHEN_GADOL, {
      right: [-0.52, 3.12, 0.62], left: [0.52, 3.12, 0.62], elbows: { right: [-1, -0.4, 0], left: [1, -0.4, 0] }, nod: 0.06,
    }, (m, grip) => drawGoldenGarments(m, grip));
    const parts: Part[] = [{ shape: gadol, at: [x + (tent ? 0.6 : 0.5), y, z], turn: EAST, size: tent ? 0.97 : 1 }];
    if (tent) {
      // Aharon and his four sons.
      for (const k of [-2, -1, 1, 2]) parts.push({ shape: front, at: [x - 0.5, y, z + k * 1.75], turn: EAST, size: 0.95 });
    } else {
      // The first row stands on the top landing of the Ulam stair and the second three amos lower, east of it. Each Kohen takes
      // his height from the real tread under him (`ulamTopAt`, `secondTempleUlamTopAt`). The First Temple has no such steps.
      const onStairs = era !== 'bayis_rishon';
      const stairAt = (px: number, pz: number): number | null => era === 'bayis_shlishi' ? ulamTopAt(px, pz) : secondTempleUlamTopAt(px);
      const rows = [{ n: 8, half: 9.6, gadol: true }, { n: 8, half: 9.2, gadol: false }];
      rows.forEach(({ n, half, gadol: middle }, r) => {
        for (const i of range(n)) {
          const s = i < n / 2 ? -1 : 1;
          const k = s < 0 ? i : i - n / 2;
          const dz = middle ? s * (2.3 + k * ((half - 2.3) / (n / 2 - 1))) : -half + (i * 2 * half) / (n - 1);
          // Center row 2 squarely on the broad middle Ulam landing (`[-43,-40]` in bayis_shlishi, `[-44,-41]` in bayis_sheni) so hems never clip a riser.
          const px = onStairs
            ? (r === 0 ? x : (era === 'bayis_shlishi' ? -41.5 : -42.5))
            : x + r * 2.4;
          const py = onStairs ? (stairAt(px, z + dz) ?? y) + 0.02 : y;
          parts.push({ shape: r || s > 0 ? back : front, at: [px, py, z + dz], turn: EAST });
        }
      });
    }
    pieces.push(piece(['birkas_kohanim'], [kit.still('Kohanim who bless the people', 'avodah_birchas_kohanim', parts)]));
  }

  // --- The people who bow ------------------------------------------------------------------------
  {
    pieces.push(piece(['bowing_people'], bowingMultitude(kit, era, false)));
    pieces.push(piece(['rosh_chodesh_trumpets'], congregation(kit, era, site.altar.center, 850, 41), { unless: ['bowing_people'] }));
  }
  return pieces;
}

// ---------------------------------------------------------------------------
// Parah Adumah
// ---------------------------------------------------------------------------

const RED_HIDE = linear(0x8d4526);
/** White garments: the sash is white too. Parah 4:1. */
const WHITE_KOHEN: Garb = { ...KOHEN, robe: linear(0xe6e0d2), sash: linear(0xc2bba9), hatTint: linear(0xe6e0d2) };

/** One bay of the causeway in amos. Each tier is a row of round arches of this radius. */
const BAY = { length: 24.8, width: 12, radius: 8.6, upper: 20 };

/**
 * "Arches upon arches, and an arch over each solid pier." Parah 3:6. So the upper tier stands half a bay
 * further than the lower one, and its piers rest on the crowns of the arches below. The floor of the
 * valley decides how far down each pier goes.
 */
function causewayShape({ x0, y0, x1, y1, z }: NonNullable<FestivalSite['causeway']>): THREE.BufferGeometry {
  const bays = Math.round((x1 - x0) / BAY.length);
  const length = (x1 - x0) / bays;
  const slope = (y1 - y0) / (x1 - x0);
  const half = BAY.width / 2;
  /** The ground below the deck. The model is level here and tilts at the end. */
  const ground = (x: number): number => Math.min(...[-half, 0, half].map((dz) => groundAt(x, z + dz))) - y0 - (x - x0) * slope;
  const steps = 8;
  return model((m) => {
    const tier = (centres: readonly number[], top: number, crown: number): void => {
      const spring = top - crown - BAY.radius;
      for (const x of centres) {
        if (top < ground(x) - 1) continue;
        const arch = (j: number, r: number): [number, number] => {
          const a = Math.PI * (1 - j / steps);
          return [x + Math.cos(a) * r, spring + Math.sin(a) * r];
        };
        for (const side of [-1, 1]) {
          const out = v3(0, 0, side);
          // The wall over the arch, with half a pier on each side.
          m.grid(1, steps + 2, (i, j, o) => {
            const [ax, ay] = j === 0 ? [x - length / 2, spring] : j === steps + 2 ? [x + length / 2, spring] : arch(j - 1, BAY.radius);
            o.x = ax;
            o.y = i ? top : ay;
            o.z = side * half;
          }, { outward: out });
          // The ring of voussoirs stands out from the wall.
          m.grid(1, steps, (i, j, o) => {
            [o.x, o.y] = arch(j, BAY.radius + i * 1.35);
            o.z = side * (half + 0.28);
          }, { outward: out });
        }
        m.grid(1, steps, (i, j, o) => {
          [o.x, o.y] = arch(j, BAY.radius);
          o.z = (i ? 1 : -1) * (half + 0.28);
        }, { outward: v3(0, -1, 0) });
      }
    };
    const wide = length - BAY.radius * 2;
    const pier = (x: number, from: number, to: number, grow = 0): void => {
      if (to < from) m.box(x, (from + to) / 2, 0, wide + grow, from - to, BAY.width + grow * 1.3, WHITE, grow ? 'y' : 'yY');
    };
    const openings = range(bays).map((k) => x0 + (k + 0.5) * length);
    const joints = range(bays + 1).map((k) => x0 + k * length);

    tier(openings, 0, 1.7);
    const high = -1.7 - BAY.radius;
    for (const x of joints) pier(x, high, -BAY.upper);
    tier(joints, -BAY.upper, 2);
    const low = -BAY.upper - 2 - BAY.radius;
    for (const x of openings) {
      const foot = ground(x) - 3;
      // High piers are broader below, with a ledge at each step.
      pier(x, low, Math.max(foot, low - 30));
      pier(x, low - 30, Math.max(foot, low - 62), 1.5);
      pier(x, low - 62, foot, 3);
    }
    // The courses that run along: the deck, its two parapets, and the ledge between the tiers.
    const middle = (x0 + x1) / 2;
    const whole = x1 - x0;
    m.box(middle, -0.45, 0, whole, 0.9, BAY.width + 1.3, WHITE, 'xX');
    for (const side of [-1, 1]) m.box(middle, 0.8, side * (half - 0.2), whole, 1.6, 0.8, WHITE, 'xXy');
    m.box(middle, -BAY.upper, 0, whole, 1, BAY.width + 1.2, WHITE, 'xX');
  }).applyMatrix4(new THREE.Matrix4().makeShear(slope, 0, 0, 0, 0, 0)).applyMatrix4(new THREE.Matrix4().makeTranslation(0, y0 - x0 * slope, z));
}

/** The terrace of the pyre, with a low kerb round it on the open sides. */
function terraceShape([x, y, z]: Vec3, causeway: NonNullable<FestivalSite['causeway']>): THREE.BufferGeometry {
  const west = causeway.x1;
  const east = x + 13;
  const north = Math.min(z - 14, causeway.z - BAY.width / 2 - 1);
  const south = z + 16;
  return model((m) => {
    m.box((west + east) / 2, y - 8, (north + south) / 2, east - west, 16, south - north, WHITE, 'yX');
    const kerb = (x0: number, x1: number, z0: number, z1: number): void => {
      if (x1 > x0 && z1 > z0) m.box((x0 + x1) / 2, y + 0.45, (z0 + z1) / 2, x1 - x0, 0.9, z1 - z0, WHITE, 'y');
    };
    const gap = BAY.width / 2;
    kerb(west, west + 1.1, north, causeway.z - gap + 0.2);
    kerb(west, west + 1.1, causeway.z + gap - 0.2, south);
    kerb(west, east, north, north + 1.1);
    kerb(west, east, south - 1.1, south);
    pit(m, x, y, z);
  });
}

/** The terraces under the pyre at Shiloh, in amos: how far each goes down and steps out, and how far the first one reaches from the pyre. */
const SHILOH_TERRACE = { drop: 3.2, step: 2.4, east: 13.5, side: 15 } as const;

/**
 * The pyre at Shiloh stands outside the ring wall of the tell, since the heifer is taken "outside the camp" (Bamidbar 19:3), and the Kohen sees the
 * doorway over the wall. The hill falls there by 10 amos under those who stand round the fire, so they stand on a level terrace of dry stone, and
 * lower terraces carry it down to the ground. Such terraces are common on the hills of Efrayim. This one is an illustration.
 */
function shilohTerraces({ slopeAt, groundAt, onWall }: HillOfShiloh, [x, y, z]: Vec3) {
  const { drop, step, east, side } = SHILOH_TERRACE;
  // It begins inside the ring wall, where the ground starts to fall, kept east of the inner face.
  let west = x;
  while (west > 0 && slopeAt(west, z) < y - 0.25) west -= 0.5;
  west += 1;
  const round = x - 3;
  const reach = x + east - round;
  /** 1 on the edge of the terrace that lies `out` amos beyond the first one. */
  const edge = (px: number, pz: number, out = 0): number =>
    (Math.max(0, (px - round) / (reach + out)) ** 3 + Math.abs((pz - z) / (side + out)) ** 3) ** (1 / 3);

  /** The edge from the north-west, round the east, to the south-west, with a point at every `gap` amos or so. */
  const outline = (out: number, gap: number): { at: V3; normal: V3 }[] => {
    const fine: V3[] = [v3(west, 0, z - side - out)];
    for (const k of range(97)) {
      const a = (k / 96 - 0.5) * Math.PI;
      fine.push(v3(round + (reach + out) * Math.abs(Math.cos(a)) ** (2 / 3), 0, z + (side + out) * Math.sign(a) * Math.abs(Math.sin(a)) ** (2 / 3)));
    }
    fine.push(v3(west, 0, z + side + out));
    const lengths = fine.map((p, i) => (i ? p.distanceTo(fine[i - 1]!) : 0));
    const count = Math.round(lengths.reduce((sum, l) => sum + l, 0) / gap);
    const whole = lengths.reduce((sum, l) => sum + l, 0);
    let i = 1;
    let past = 0;
    return range(count + 1).map((n) => {
      const far = (n / count) * whole;
      while (i < fine.length - 1 && past + lengths[i]! < far) past += lengths[i++]!;
      const [a, b] = [fine[i - 1]!, fine[i]!];
      const along = b.clone().sub(a).normalize();
      return { at: a.clone().lerp(b, Math.min(1, (far - past) / lengths[i]!)), normal: v3(along.z, 0, -along.x) };
    });
  };

  const draw = (m: Model): void => {
    const rand = randomFrom(319);
    m.take(WHITE);
    const earth = linear(0xb39a70);
    const grass = linear(0x8d8a52);
    const joint = linear(0x4d4335);
    const lime = [0xc9bda4, 0xb5a78c, 0xa89a82, 0xbfae8e].map(linear);
    const spots = range(61).map(() => rand());
    const tone = (i: number, j: number): number => 0.86 + 0.24 * spots[(i * 17 + j * 23) % 61]!;

    // The floor on which they stand.
    const rim = outline(0, 1.4);
    const rows = 7;
    m.grid(rows, rim.length - 1, (i, j, o) => {
      const { at } = rim[j]!;
      const middle = Math.min(at.x, round);
      o.x = lerp(middle, at.x, i / rows);
      o.y = y;
      o.z = lerp(z, at.z, i / rows);
      [o.r, o.g, o.b] = shade(earth, tone(i, j));
    }, { outward: UP });

    const courses = 4;
    const high = drop / courses;
    for (let tier = 0; tier < 9; tier++) {
      const top = y - tier * drop;
      const out = tier * step;
      let seen = 0;
      for (const c of range(courses)) {
        const line = outline(out + c * 0.09, 0.4);
        // The stones of a course are 1 to 2 amos long. Each joint lies over a stone of the course below.
        for (let from = c % 2 ? 0 : 2; from < line.length - 1;) {
          const to = Math.min(line.length - 1, from + 3 + Math.floor(rand() * 3));
          const [a, b, { normal }] = [line[from]!, line[to]!, line[(from + to) >> 1]!];
          from = to;
          const upper = top - c * high + (c ? 0 : 0.12 + rand() * 0.22);
          const lower = top - (c + 1) * high;
          const place = a.at.clone().add(b.at).multiplyScalar(0.5).addScaledVector(normal, rand() * 0.12 - 0.5);
          if (slopeAt(place.x + normal.x * 0.6, place.z + normal.z * 0.6) > upper) continue;
          seen++;
          m.within(frame(place.x, 0, place.z, heading(normal.x, normal.z) + (rand() - 0.5) * 0.07), () => {
            m.box(0, (upper + lower) / 2 + 0.02, 0, a.at.distanceTo(b.at) - 0.05, upper - lower - 0.05, 1, shade(lime[Math.floor(rand() * 4)]!, 0.74 + rand() * 0.3), 'yz');
          });
        }
      }
      if (!seen) break;
      // Earth behind the stones, which shows in the joints, and the bed of the next terrace at their foot.
      const back = outline(out - 0.2, 1.4);
      m.grid(1, back.length - 1, (i, j, o) => {
        const { at } = back[j]!;
        [o.x, o.y, o.z] = [at.x, i ? top + 0.02 : top - drop - 0.3, at.z];
        [o.r, o.g, o.b] = joint;
      }, { outward: v3(1, 0, 0) });
      const next = outline(out + step - 0.2, 1.4);
      const inner = outline(out - 0.3, 1.4);
      m.grid(1, next.length - 1, (i, j, o) => {
        const { at } = i ? next[j]! : inner[Math.round((j / (next.length - 1)) * (inner.length - 1))]!;
        [o.x, o.y, o.z] = [at.x, top - drop, at.z];
        [o.r, o.g, o.b] = shade(blend(grass, earth, spots[(j * 7 + tier) % 61]!), tone(i, j + tier));
      }, { outward: UP });
    }
  };

  return {
    draw,
    /** Where a man can stand here: on the terrace or on the hill, but not on a wall, nor so far down that he cannot see the fire. */
    footing: (px: number, pz: number): number | null => {
      if (onWall(px, pz)) return null;
      const ground = groundAt(px, pz);
      if (px < west || ground > y - 0.1) return ground;
      if (edge(px, pz) < 0.93) return y;
      return edge(px, pz, step * 4) < 1 || ground < y - 9 ? null : ground;
    },
  };
}

/** The edge of the hollow in which the wood is laid: the Kohen stands outside it when he throws in the bundle. Parah 3:10. */
function pit(m: Model, x: number, y: number, z: number): void {
  for (const s of [-1, 1]) {
    m.box(x + s * 6.2, y + 0.22, z, 0.8, 0.44, 13.2, WHITE, 'y');
    m.box(x, y + 0.22, z + s * 6.2, 11.6, 0.44, 0.8, WHITE, 'y');
  }
}

/** Height of the stacked wood. */
const PYRE_TOP = 3.3;

/** Wood stacked like a tower, with openings, of four kinds. Parah 3:8. A ladder leads up on the east. */
function drawPyre(m: Model): void {
  const rand = randomFrom(88);
  // Cedar, pine, cypress and smooth fig.
  const kinds = [0x8f5535, 0xa67c50, 0x71523a, 0xb09a78].map(linear);
  const log = (a: V3, b: V3, r: number, kind: number): void => {
    const bark = shade(kinds[kind % 4]!, 0.8 + rand() * 0.4);
    const d = b.clone().sub(a).normalize().multiplyScalar(0.03);
    m.limb([a.clone().sub(d), a, b], [0, r, r * (0.84 + rand() * 0.12)], 6, (i) => (i ? bark : linear(0xd9b98a)), true);
  };
  m.take(WHITE);
  const layers = 5;
  const r = PYRE_TOP / layers / 2 + 0.02;
  for (const l of range(layers)) {
    const alongZ = l % 2 === 1;
    const y = (l + 0.5) * (PYRE_TOP / layers);
    const [long, across] = alongZ ? [4.4 - l * 0.08, 3.1] : [3.8 - l * 0.08, 3.7];
    const places = l === layers - 1 ? range(7).map((k) => k / 3 - 1) : [-1, -0.36, 0.36, 1];
    places.forEach((p, k) => {
      const s = p * across + (rand() - 0.5) * 0.1;
      const [e, f] = [long + rand() * 0.3, long + rand() * 0.3];
      const end = (t: number): V3 => (alongZ ? v3(s, y, t) : v3(t, y, s));
      log(end(-e), end(f), r * (0.92 + rand() * 0.12), k + l);
    });
  }
  // Cut wood between the beams, and a bed on top.
  for (const k of range(12)) {
    const a = k * 2.4;
    const at = v3(Math.sin(a) * (0.6 + (k % 4) * 0.6), 0.35 + (k % 3) * 0.85, Math.cos(a) * (0.6 + (k % 5) * 0.6));
    const d = v3(Math.cos(a * 1.7), 0.3 * (rand() - 0.5), Math.sin(a * 1.7)).multiplyScalar(0.9);
    log(at.clone().sub(d), at.clone().add(d), 0.14, k);
  }
  for (const s of [-1, 1]) log(v3(5.3, 0, s * 0.55 + 1.6), v3(3.6, PYRE_TOP + 0.5, s * 0.5 + 1.6), 0.1, 1);
  for (const k of range(5)) {
    const t = (k + 0.6) / 5.2;
    m.limb([v3(lerp(5.3, 3.75, t), t * PYRE_TOP, 1), v3(lerp(5.3, 3.75, t), t * PYRE_TOP, 2.2)], [0.07], 4, kinds[0]!);
  }
}

/** The heifer lies on the wood, tied with a rope of bulrush, with its head to the south and its face to the west. Parah 3:9. */
function drawBoundHeifer(m: Model): void {
  m.within(frame(0, -1.08, 0), () => drawOx(m, RED_HIDE, false, 'lying'));
  m.take(WHITE);
  const rope = linear(0xa08a58);
  for (const z of [-1.3, -1.16, 0.5, 0.64]) m.loft([-0.045, 0, 0.045].map((d) => ({
    y: 0.82, z: z + d, w: d ? 0.7 : 0.75, d: d ? 0.83 : 0.88, pitch: EAST,
  })), 10, (_, a, o) => { [o.r, o.g, o.b] = shade(rope, 0.8 + 0.2 * Math.sin(a * 9)); });
}

/** Cedar wood and hyssop, with crimson wool wound round them. Parah 3:10-11. The middle of the bundle is at the origin. */
function drawBundle(m: Model): void {
  m.take(WHITE);
  m.limb([v3(0, -0.62, 0), v3(0, 0.62, 0)], [0.075, 0.07], 5, linear(0x9a5a38), true);
  for (const k of range(5)) {
    const a = k * 1.26;
    const tip = v3(Math.sin(a) * 0.26, 0.82 - (k % 2) * 0.14, Math.cos(a) * 0.26);
    m.limb([
      v3(Math.sin(a) * 0.07, -0.4, Math.cos(a) * 0.07), v3(Math.sin(a) * 0.1, 0.2, Math.cos(a) * 0.1), tip,
    ], [0.02, 0.06, 0.02], 3, (i) => shade(linear(0x7a8a4e), 0.75 + i * 0.22), true);
  }
  m.turned([[0.1, -0.16], [0.15, -0.1], [0.15, 0.1], [0.1, 0.16]], 7, { color: (i) => shade(CRIMSON, i % 2 ? 1.15 : 0.95) });
  m.limb([v3(0.13, 0.02, 0.05), v3(0.3, -0.2, 0.1), v3(0.26, -0.55, 0.16)], [0.035, 0.04, 0.02], 3, CRIMSON, true);
}

/** A covered jar of stone for the ashes. Stone does not become impure. */
function drawAshJar(m: Model): void {
  const stone = linear(0xcfc6b2);
  m.take(WHITE);
  m.turned([[0.3, 0], [0.4, 0.06], [0.46, 0.5], [0.42, 0.92], [0.34, 1.02], [0.4, 1.08], [0.4, 1.16], [0.12, 1.24], [0.1, 1.34], [0, 1.38]], 10, {
    color: (i, a) => shade(stone, (i === 4 ? 0.7 : 1) * (0.92 + 0.08 * Math.sin(a * 5))),
  });
}

/**
 * The line of sight, as a thin band of light from the eyes of the Kohen to the doorway. It is never
 * thinner than a few pixels, because it is seen over more than a thousand amos.
 */
function createSightMaterial({ uTime }: Clock, from: V3, to: V3): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    name: 'festival-sightline',
    side: THREE.DoubleSide,
    uniforms: { uTime, uFrom: { value: from }, uTo: { value: to } },
    vertexShader: /* glsl */ `
      uniform vec3 uFrom, uTo;
      varying vec2 vPlace;
      varying float vAlong;
      varying float vStar;
      void main() {
        // x = how far along, y = side, z = 1 for the star at the doorway.
        vPlace = position.xy;
        vStar = position.z;
        vec3 a = (modelMatrix * vec4(uFrom, 1.0)).xyz;
        vec3 b = (modelMatrix * vec4(uTo, 1.0)).xyz;
        float amah = length(modelMatrix[0].xyz);
        vec3 p = vStar > 0.5 ? b : mix(a, b, position.x);
        vAlong = distance(uFrom, uTo) * position.x;
        vec3 toEye = cameraPosition - p;
        float away = length(toEye);
        toEye = away > 1e-4 ? toEye / away : vec3(0.0, 0.0, 1.0);
        if (vStar > 0.5) {
          vec3 upRef = abs(toEye.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
          vec3 right = normalize(cross(upRef, toEye));
          p += (right * position.x + cross(toEye, right) * position.y) * max(1.5 * amah, away * 0.013);
        } else {
          vec3 seg = b - a;
          vec3 segDir = length(seg) > 1e-4 ? normalize(seg) : vec3(1.0, 0.0, 0.0);
          vec3 side = cross(segDir, toEye);
          float sideLen = length(side);
          side = sideLen > 1e-4 ? side / sideLen : normalize(cross(segDir, abs(segDir.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
          p += side * position.y * max(0.11 * amah, away * 0.0016);
        }
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vPlace;
      varying float vAlong;
      varying float vStar;
      void main() {
        vec3 gold = vec3(1.0, 0.62, 0.18);
        float light;
        if (vStar > 0.5) {
          float r = length(vPlace);
          light = (exp(-r * r * 22.0) * 1.3 + exp(-r * 4.5) * 0.5) * (1.0 - smoothstep(0.6, 1.0, r)) * (0.85 + 0.15 * sin(uTime * 2.1));
        } else {
          float edge = 1.0 - abs(vPlace.y);
          // Soft waves of light run from the eye to the doorway.
          float wave = pow(0.5 + 0.5 * cos(vAlong * 0.052 - uTime * 4.2), 6.0);
          light = smoothstep(0.0, 0.8, edge) * (0.42 + 0.75 * wave) * smoothstep(0.6, 7.0, vAlong);
        }
        gl_FragColor = vec4(gold * light * 1.1, clamp(light * 0.5, 0.0, 0.75));
        ${LIGHT_OUTPUT}
      }`,
  });
}

function sightShape(): THREE.BufferGeometry {
  const rows = 40;
  const position: number[] = [];
  const index: number[] = [];
  for (const i of range(rows + 1)) {
    // Short steps near the eye, where the band is seen end on.
    const t = (Math.exp((i / rows) * 6) - 1) / (Math.exp(6) - 1);
    position.push(t, -1, 0, t, 1, 0);
    if (i < rows) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const n = position.length / 3;
  position.push(-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1);
  index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  return g;
}

function buildParah(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const tent = isTent(era);
  const { causeway } = site;
  const [x, y, z] = site.pyre;
  const size = tent ? 0.95 : 1;
  const pieces: Piece[] = [];
  const at = (dx: number, dz: number, up = 0): readonly [number, number, number] => [x + dx, y + up, z + dz];
  const near = (parts: readonly Part[]): V3[] => parts.map(({ at: p }) => toV3(p));

  const helper: Garb = { ...MAN, robe: 'dye', mantle: undefined, hatTint: LINEN };
  const elder = elderWithStaff(kit);

  // The central lane is reserved for the heifer. The axis of the Heichal doorway
  // remains open all the way to the terrace, even where the bridge runs north of it.
  const escort: Vec3[] = [];
  if (causeway) {
    const { x0, x1, y0, y1, z: centre } = causeway;
    for (const side of [-1, 1]) {
      for (let px = x0 + 70; px < x1 - 14; px += 4.2) {
        if ((px - x0) % 68 > 51) continue;
        escort.push([px, lerp(y0, y1, (px - x0) / (x1 - x0)), centre + side * 4.35]);
      }
    }
  } else {
    for (const side of [-1, 1]) for (let px = x - 62; px < x - 15; px += 2.4) escort.push([px, y, z + side * 5]);
  }
  const terraces = kit.hill && shilohTerraces(kit.hill, site.pyre);
  const slopes = scatter(43, tent ? 72 : 163, [x - 31, x + 26, z - 33, z + 33], 1.85,
    (_, pz) => Math.abs(pz - z) < (tent ? 10 : 18))
    .map(([px, pz]): Vec3 => [px, era === 'givon' ? givonGround(px, pz) : tent ? y : groundAt(px, pz), pz]);
  if (terraces) {
    // At Shiloh none of them stands in the ring wall or above the slope.
    const stand = (places: Vec3[]): void => {
      const kept = places.flatMap(([px, , pz]): Vec3[] => { const ground = terraces.footing(px, pz); return ground === null ? [] : [[px, ground, pz]]; });
      places.splice(0, places.length, ...kept);
    };
    stand(escort);
    stand(slopes);
    pieces.push(piece(['parah_procession', 'parah_pyre', 'parah_ashes'], [
      kit.still('the terraces under the pyre', 'shiloh_town_estimated', [{ shape: kit.shape('terraces of Shiloh', () => model(terraces.draw)), at: [0, 0, 0] }]),
    ]));
  }
  pieces.push(piece(['parah_procession', 'parah_pyre', 'parah_ashes'],
    multitude(kit, 'har_habayis', [...escort, ...slopes], site.pyre, 'men', 28, 'those watching the Parah', undefined, ['parah_procession', 'parah_pyre', 'parah_ashes'])));

  // --- The causeway and the terrace -----------------------------------------------
  if (causeway) {
    const road = kit.solid('the causeway', 'har_habayis', 'jerusalemLimestone', [
      kit.shape(`causeway:${causeway.x0}`, () => causewayShape(causeway)), kit.shape(`terrace:${causeway.x0}`, () => terraceShape(site.pyre, causeway)),
    ], false);
    pieces.push(piece(['parah_causeway'], [road]));
  } else {
    pieces.push(piece(['parah_pyre', 'parah_ashes'], [kit.still('the hollow of the pyre', era === 'shiloh' ? 'shiloh_town_estimated' : 'mishkan_courtyard_pillars', [{ shape: kit.shape('ring of stones', () => model((m) => {
      const rand = randomFrom(5);
      for (const k of range(22)) {
        const a = (k / 22) * TAU;
        m.ball(v3(Math.sin(a) * 6.3, 0.12, Math.cos(a) * 6.3), v3(0.55 + rand() * 0.3, 0.32 + rand() * 0.2, 0.5 + rand() * 0.3), shade(linear(0xb59c74), 0.8 + rand() * 0.4), 5, 3);
      }
    })), at: site.pyre }])]));
  }

  // --- The way out ------------------------------------------------------------------
  {
    const [startX, startY, startZ, slope] = causeway ? [causeway.x0 + 92, causeway.y0, causeway.z, (causeway.y1 - causeway.y0) / (causeway.x1 - causeway.x0)] : [x - 58, y, 0, 0];
    const kohen = kit.figure('Kohen of the Parah Adumah', 'close', WHITE_KOHEN, { right: [-0.3, 2.05, 0.62], left: [0.3, 2, 0.64] });
    const leader = kit.figure('one who leads the heifer', 'mid', helper, { right: [-0.42, 2.1, 0.45], left: [0.4, 1.9, -0.1], turn: 0.25 }, (m, { left }) => {
      m.limb([left, v3(-0.1, 1.75, -0.9), v3(-0.75, 2.25, -1.75)], [0.03], 3, linear(0xc2ab72));
    });
    const bearer = kit.figure('one with wood for the fire', 'mid', helper, { left: [0.52, 2.95, 0.42], right: [-0.44, 1.8, 0.4] }, (m) => {
      for (const [i, [px, py]] of ([[0.4, 3.02], [0.62, 3.04], [0.5, 3.2]] as const).entries()) m.limb([
        v3(px, py - 0.06, -1.5), v3(px, py + 0.05, 1.6),
      ], [0.11, 0.1], 5, shade([linear(0x9a5a38), linear(0xa67c50), linear(0x71523a)][i]!, 1), true);
    });
    const cup = kit.figure('one with a cup of stone', 'far', helper, { right: [-0.2, 2.15, 0.74], left: [0.22, 2.1, 0.74] }, (m) => {
      m.take(WHITE);
      m.turned([[0.12, 2.05], [0.24, 2.3], [0.24, 2.48], [0.16, 2.4]].map(([r, h]) => [r!, h!] as const), 7, { color: linear(0xd9d0bd) });
    });
    // The group looks to +Z and is turned to the east.
    const parts: Part[] = [
      { shape: kohen, at: [-2.5, 0, 5.4], size }, { shape: leader, at: [0.75, 0, 5], color: dyeOf(3), size },
      { shape: bearer, at: [-2, 0, -4.4], color: dyeOf(8), size }, { shape: bearer, at: [1.6, 0, -5.6], color: dyeOf(5), size: size * 0.97 },
      { shape: cup, at: [-0.5, 0, -7.6], color: dyeOf(10), size }, { shape: cup, at: [2.2, 0, -8.8], color: dyeOf(1), size: size * 0.96 },
    ];
    // "The elders of Israel went ahead on foot." Parah 3:7.
    if (!tent) for (const [i, [px, pz]] of ([[-1.9, 15], [1.4, 16.6], [-0.4, 19.4], [2.3, 21], [-2.2, 22.8], [0.6, 24.6]] as const).entries()) parts.push({
      shape: elder, at: [px, 0, pz], turn: Math.sin(i * 2.3) * 0.1, color: dyeOf(i + 2), size: 0.96 + (i % 3) * 0.03,
    });
    const heifer = kit.shape('red heifer on its way', () => model((m) => drawOx(m, RED_HIDE, false, 'no legs')));
    const people = kit.still('the heifer and all who help', 'kohen_hedyot', [...parts, { shape: heifer, at: [0, 0, 0], size: 0.94 }], !causeway);
    // The boxes reach from one end of the way to the other, because the engine measures them only once.
    const way = 22;
    const legs = [false, true].map((hind) => {
      const leg = kit.shape(`leg of the heifer:${hind}`, () => model((m) => drawOxLeg(m, RED_HIDE, hind, 0)));
      return kit.many(hind ? 'hind legs' : 'front legs', 'kohen_hedyot', leg, [{ at: [0, 0, 0] }, { at: [0, 0, 0] }], {
        reach: new THREE.Box3(v3(-1, 0, -3 - way), v3(1, 2.5, 3 + way)),
      });
    });
    const patches = kit.patchesAt([...near(parts), ...[-1.6, -0.5, 0.6, 1.6].map((pz) => v3(0, 0, pz))]);
    const march = new THREE.Group();
    march.name = 'the way out';
    march.rotation.y = EAST;
    march.add(people, ...legs, patches);
    const { geometry } = people;
    geometry.computeBoundingBox();
    geometry.boundingBox!.expandByVector(v3(0, 0, way));
    geometry.boundingSphere = geometry.boundingBox!.getBoundingSphere(new THREE.Sphere());
    // In the wilderness they cast shadows. The engine draws the shadows again and again for what carries this mark:
    // a box, in metres of the world, that holds it wherever it goes.
    if (!causeway) march.userData.worldBounds = new THREE.Box3(
      v3(startX - 11, startY - 1, startZ - 5).multiplyScalar(AMAH), v3(startX + way + 8, startY + 6, startZ + 5).multiplyScalar(AMAH),
    );
    const hip = 1.75 * 0.94;
    const swing = new THREE.Matrix4();
    pieces.push(piece(['parah_procession'], [march], {
      unless: ['parah_pyre', 'parah_ashes'],
      update: (_, since) => {
        const gone = way * (1 - Math.exp(-since / 17));
        const pace = 1 / (1 + since / 14);
        march.position.set(startX + gone, startY + (startX + gone - (causeway?.x0 ?? 0)) * slope + 0.02 * Math.abs(Math.sin(gone * 3)), startZ);
        for (let h = 0; h < legs.length; h++) {
          const leg = legs[h]!;
          for (let i = 0; i < 2; i++) {
            const s = i ? 1 : -1;
            const a = 0.3 * Math.min(1, pace * 2.5) * Math.sin(gone * 2.9 + (s > 0 ? Math.PI : 0) + h * 1.3);
            swing.makeTranslation(s * 0.34, hip, (h ? -1.62 : 1.02) * 0.94)
              .multiply(scratch.matrix.makeRotationX(a)).multiply(scratch.matrix.makeScale(0.94, 0.94, 0.94)).multiply(scratch.matrix.makeTranslation(0, -1.75, 0));
            leg.setMatrixAt(i, swing);
          }
          leg.instanceMatrix.needsUpdate = true;
        }
      },
    }));
  }

  // --- The wood, the heifer on it and those who watch ------------------------------------
  {
    const wood = kit.shape('pyre', () => model(drawPyre));
    const bound = kit.shape('bound heifer', () => model(drawBoundHeifer));
    const witness = kit.figure('one who helps at the pyre', 'far', helper, { right: [-0.24, 2.05, 0.7], left: [0.26, 1.95, 0.68] });
    const people: Part[] = [
      { shape: elder, at: at(-3.4, -9.6), turn: 0.2, color: dyeOf(2) }, { shape: elder, at: at(-0.9, -10.4), turn: 0.05, color: dyeOf(9), size: 0.97 },
      { shape: elder, at: at(1.5, -9.8), turn: -0.1, color: dyeOf(6) }, { shape: elder, at: at(4, -10.3), turn: -0.3, color: dyeOf(4), size: 1.02 },
      { shape: witness, at: at(-9.3, -7.6), turn: 0.9, color: dyeOf(8) }, { shape: witness, at: at(-10.6, -5.4), turn: 1.15, color: dyeOf(1), size: 0.97 },
    ].map((part) => ({ ...part, size: (part.size ?? 1) * size }));
    const meshes: THREE.Object3D[] = [kit.still('the pyre of the Parah Adumah', 'lebanon_cedar', [
      { shape: wood, at: site.pyre }, { shape: bound, at: at(-1.7, 0.2, PYRE_TOP - 0.05), size: 0.92 }, ...people,
    ], tent)];
    if (!tent) meshes.push(kit.patchesAt([...near(people)]));
    pieces.push(piece(['parah_pyre'], meshes));
  }

  // --- The seven sprinklings ----------------------------------------------------------------
  const stand = v3(x + 1.75, y + PYRE_TOP, z - 0.35);
  {
    let finger = v3(0, 0, 0);
    const kohen = kit.shape('Kohen who sprinkles', () => {
      const g = model((m) => sculptFigure(m, 'near', { ...WHITE_KOHEN, beard: 0.2 }, {
        right: [-0.2, 2.72, 1.08], left: [0.34, 2.02, 0.66], palms: { right: [0.2, -1, 0], left: [0, 1, 0.2] }, curl: 0.35, nod: 0.02,
      }, ({ right }) => { finger = right.clone().add(v3(0, 0.02, 0.2)); }));
      g.userData.tips = [finger];
      return g;
    });
    const man = kit.still('the Kohen who sprinkles', 'kohen_hedyot', [{ shape: kohen, at: [0, 0, 0], size }], tent);
    const body = new THREE.Group();
    body.name = 'the Kohen on the wood';
    body.position.copy(stand);
    body.rotation.order = 'YXZ';
    body.rotation.y = WEST;
    body.add(man);
    const drop = kit.shape('drop', () => model((m) => { m.take(WHITE); m.ball(v3(0, 0, 0), v3(0.075, 0.032, 0.032), linear(0x7a0f12), 5, 3); }));
    const each = 4;
    const reach = new THREE.Box3(stand.clone().add(v3(-9, -2, -2)), stand.clone().add(v3(0, 4.5, 2)));
    const drops = kit.many('drops', 'kohen_hedyot', drop, range(each).map(() => ({ at: site.pyre })), { reach });
    const origin = tipsOf(kohen)[0]!.clone().multiplyScalar(size).applyAxisAngle(UP, WEST).add(stand);
    const m4 = new THREE.Matrix4();
    pieces.push(piece(['parah_kohen'], [body, drops], {
      unless: ['parah_fire'],
      update: (_, since) => {
        // Seven times, and each time a few drops fly towards the House.
        const t = since - ARRIVED;
        const turn = Math.floor(t / 1.75);
        const now = t - turn * 1.75;
        const busy = turn >= 0 && turn < 7;
        body.rotation.x = busy ? 0.05 * Math.sin(Math.min(1, now / 0.7) * Math.PI) : 0;
        for (let i = 0; i < each; i++) {
          const fly = now - 0.22 - i * 0.03;
          const on = busy && fly > 0 && fly < 0.95;
          const speed = 5.6 + i * 0.7;
          m4.makeScale(on ? 1 : 0, on ? 1 : 0, on ? 1 : 0);
          m4.setPosition(origin.x - speed * fly, origin.y + 1.3 * fly - 4.2 * fly * fly, origin.z + (i - 1.5) * 0.16 * fly);
          drops.setMatrixAt(i, m4);
        }
        drops.instanceMatrix.needsUpdate = true;
      },
    }));
  }

  // --- The line of sight -------------------------------------------------------------------------
  {
    const eye = stand.clone().add(v3(-0.4 * size, 3.22 * size, 0)).setZ(0);
    const door = toV3(site.doorway);
    const line = new THREE.Mesh(kit.own(sightShape()), kit.own(createSightMaterial(kit.clock, eye, door)));
    line.name = 'the line of sight';
    line.renderOrder = 23;
    const box = new THREE.Box3().setFromPoints([eye, door]).expandByScalar(16);
    line.geometry.boundingBox = box;
    line.geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    pieces.push(piece(['parah_sightline'], [line]));
  }

  // --- The fire, and the bundle that is thrown into it ---------------------------------------------
  {
    const fire = kit.bonfire(v3(x + 0.4, y + PYRE_TOP - 1.9, z), 3.2, { smokeHeight: 62, logs: false, seed: 3 });
    const rand = randomFrom(61);
    const spots = range(14).map((k) => {
      const a = (k / 14) * TAU + rand() * 0.3;
      const low = k % 4 !== 3;
      return {
        at: v3(x + Math.sin(a) * (low ? 3.4 : 3), y + (low ? 0.3 + rand() * 1.5 : PYRE_TOP - 0.4), z + Math.cos(a) * (low ? 3.8 : 3.4)),
        size: (low ? 1.3 : 1.9) + rand() * 1.2, broad: 1.2, glow: 0.3,
      };
    });
    const garb: Garb = { ...WHITE_KOHEN, beard: 0.2 };
    let hand = v3(0, 0, 0);
    const thrower = kit.shape('Kohen who throws', () => {
      const g = model((m) => sculptFigure(m, 'near', garb, {
        right: [-0.5, 3.5, 0.62], left: [0.5, 2.4, 0.72], elbows: { right: [-1, -0.2, -0.3] }, palms: { right: [0.2, 0.4, 1], left: [0, 1, 0.2] }, curl: 0.7,
        nod: -0.12,
      }, ({ right }) => { hand = right.clone().add(v3(0.02, 0.12, 0.06)); }));
      g.userData.tips = [hand];
      return g;
    });
    const answer = kit.figure('one who answers', 'mid', helper, { right: [-0.3, 2.5, 0.85], left: [0.34, 1.9, 0.6], nod: -0.04 });
    const place = { at: at(-8, 3.6), turn: heading(1, -0.35), size };
    const people: Part[] = [
      { shape: thrower, ...place }, { shape: answer, at: at(-9.6, 0.2), turn: 0.55, color: dyeOf(7), size },
      { shape: answer, at: at(-8.2, -1.6), turn: 0.1, color: dyeOf(11), size: size * 0.97 },
    ];
    const group = kit.still('the Kohen who throws the bundle', 'kohen_hedyot', people, tent);
    const from = tipsOf(thrower)[0]!.clone().applyMatrix4(spotMatrix(place));
    const to = v3(x - 1, y + PYRE_TOP + 1.6, z + 0.3);
    const bundle = kit.many('cedar, hyssop and crimson wool', 'lebanon_cedar', kit.shape('bundle', () => model(drawBundle)), [{ at: site.pyre }], {
      reach: new THREE.Box3().setFromPoints([from, to]).expandByScalar(3),
    });
    const m4 = new THREE.Matrix4();
    const meshes: THREE.Object3D[] = [fire.object, kit.flames(spots, 47).mesh, group, bundle];
    if (!tent) meshes.push(kit.patchesAt(near(people)));
    pieces.push(piece(['parah_fire'], meshes, {
      update: (elapsed, since) => {
        fire.update(elapsed);
        // He holds it up and asks, and then it flies.
        const k = clamp((since - 8.5) / 1.1, 0, 1);
        const gone = since > 9.6 ? 0 : 1;
        const ask = k > 0 ? 0 : 0.14 * Math.sin(since * 2.2);
        const p = _frameVecA.copy(from).lerp(to, k);
        frameInto(m4, p.x, p.y + 4.6 * k * (1 - k) + ask * 0.5, p.z, 0.4, k * 5, 0.25 + ask, gone);
        bundle.setMatrixAt(0, m4);
        bundle.instanceMatrix.needsUpdate = true;
      },
    }));
  }

  // --- The ashes ---------------------------------------------------------------------------------------
  {
    const heap = kit.shape('ashes', () => model((m) => {
      const rand = randomFrom(19);
      const bumps = range(90).map(() => rand());
      const rings = 8;
      const around = 24;
      m.take(WHITE);
      m.grid(rings, around, (i, j, o) => {
        const r = (i / rings) * 4.7;
        const n = bumps[(i * 17 + (j % around) * 5) % 90]!;
        const a = (j / around) * TAU;
        o.x = Math.sin(a) * r * (1 + (n - 0.5) * 0.2);
        o.z = Math.cos(a) * r * (1 + (n - 0.5) * 0.2);
        o.y = i === rings ? 0.01 : 0.78 * (1 - (i / rings) ** 1.5) * (0.82 + n * 0.4) + 0.03;
        [o.r, o.g, o.b] = blend(linear(0xd2cdc3), linear(0x5a524b), clamp(n ** 3 * 0.75 + (i / rings) ** 5 * 0.75, 0, 1));
      }, { closed: true, outward: UP });
      const coal = linear(0x1c1613);
      for (const k of range(11)) {
        const a = k * 2.4;
        const r = 1.1 + (k % 5) * 0.75;
        const p = v3(Math.sin(a) * r, 0.28 + 0.4 * (1 - r / 4.7), Math.cos(a) * r);
        const d = v3(Math.cos(a * 2.1), (rand() - 0.4) * 0.5, Math.sin(a * 2.1)).multiplyScalar(0.5 + rand() * 0.6);
        m.limb([p.clone().sub(d), p.clone().add(d)], [0.16, 0.1], 5, (i) => (i ? linear(0x8a857c) : coal), true);
      }
    }));
    const beater = kit.figure('one who beats with a staff', 'mid', helper, { right: [-0.16, 2.75, 0.86], left: [0.16, 2.35, 0.9], lean: 0.2, nod: 0.25 }, (m, { right, left }) => {
      const d = right.clone().sub(left).normalize();
      m.limb([left.clone().addScaledVector(d, -0.35), right.clone().addScaledVector(d, 2.3)], [0.05, 0.065], 5, WOOD, true);
    });
    const sifter = kit.figure('one who sifts', 'mid', helper, { right: [-0.42, 2.25, 0.8], left: [0.42, 2.25, 0.8], nod: 0.3 }, (m) => {
      m.within(frame(0, 2.25, 1.15), () => {
        const rim = linear(0x8a5f38);
        m.turned([[0.5, -0.1], [0.56, -0.1], [0.56, 0.1], [0.5, 0.1], [0.49, -0.06]], 12, { color: rim });
        m.turned([[0.49, -0.05], [0, -0.07]], 12, { color: linear(0x9a8a6a) });
        m.ball(v3(0.05, 0, 0), v3(0.36, 0.13, 0.34), linear(0x9c978e), 8, 3);
        // Fine ash falls into the bowl below.
        m.turned([[0.2, -0.08], [0.26, -1], [0.34, -1.85]], 7, { color: (i) => shade(linear(0xc9c4ba), 1 - i * 0.08), ripple: (i, a) => 0.5 + 0.14 * Math.sin(a * 5 + i) });
      });
    });
    const gatherer = kit.figure('one who gathers', 'mid', { ...helper, robe: linear(0xeae4d6) }, {
      right: [-0.3, 1.5, 0.95], left: [0.28, 1.72, 0.9], lean: 0.62, nod: 0.2,
    }, (m, { right, left }) => {
      m.limb([left.clone().add(v3(0.06, 0.5, -0.3)), right.clone().add(v3(-0.05, -0.4, 0.25)), v3(-0.45, 0.4, 1.75)], [0.035], 4, WOOD);
      m.inMetal(() => m.box(-0.5, 0.34, 1.95, 0.5, 0.05, 0.55, BRONZE));
    });
    const jar = kit.shape('jar of ashes', () => model(drawAshJar));
    const carrier = kit.figure('one who carries a jar', 'mid', { ...helper, robe: linear(0xeae4d6) }, {
      right: [-0.36, 1.95, 0.72], left: [0.36, 1.95, 0.72],
    }, (m) => { m.within(frame(0, 1.75, 0.78, 0, 0, 0, 0.8), () => drawAshJar(m)); });
    const bowl = kit.shape('bowl under the sieve', () => model((m) => {
      m.turned([[0.3, 0], [0.75, 0.42], [0.8, 0.5], [0.66, 0.42], [0, 0.3]], 12, { color: (i) => (i > 2 ? linear(0xa5a097) : linear(0xcfc6b2)) });
    }));
    const bench = kit.shape('bench of stone', () => model((m) => { m.box(0, 0.42, 0, 4.6, 0.84, 1.3, linear(0xc2b597), 'y'); }));
    const parts: Part[] = [
      { shape: sifter, at: at(-3.9, 3.9), turn: 0.5, color: dyeOf(4), size }, { shape: bowl, at: at(-3.35, 4.95) },
      { shape: gatherer, at: at(-4.7, -1.6), turn: EAST, size }, { shape: bench, at: at(3.4, 8.2), turn: 0.35 },
      ...[-1.5, 0, 1.5].map((dx) => ({ shape: jar, at: at(3.4 + dx * Math.cos(0.35), 8.2 - dx * Math.sin(0.35), 0.84) })),
      { shape: carrier, at: at(-9.2, 1.4), turn: WEST - 0.15, size },
    ];
    const standing = [{ at: at(2.2, -4.9), turn: -0.35, color: dyeOf(9) }, { at: at(5, 0.6), turn: WEST + 0.1, color: dyeOf(2) }];
    const beaters = kit.many('those who beat the ashes', 'har_habayis', beater, standing, { reach: new THREE.Box3(v3(x - 1, y, z - 8), v3(x + 8, y + 6, z + 4)) });
    const meshes: THREE.Object3D[] = [kit.still('the ashes in three parts', 'har_habayis', [{ shape: heap, at: site.pyre }, ...parts], tent), beaters, kit.patches(beaters)];
    if (!tent) meshes.push(kit.patchesAt(near(parts.filter(({ shape }) => shape !== jar && shape !== bowl))));
    const m4 = new THREE.Matrix4();
    pieces.push(piece(['parah_ashes'], meshes, {
      update: (elapsed) => {
        for (let i = 0; i < standing.length; i++) {
          const { at: p, turn } = standing[i]!;
          const beat = Math.sin(elapsed * 2.3 + i * 2.4);
          beaters.setMatrixAt(i, frameInto(m4, p[0], p[1], p[2], turn, 0.16 * Math.max(-0.4, beat) ** 3 * 1.6, 0, size));
        }
        beaters.instanceMatrix.needsUpdate = true;
      },
    }));
  }
  return pieces;
}
// ---------------------------------------------------------------------------
// Shabbos
// ---------------------------------------------------------------------------

/** How high one loaf lies above the one below it, when the golden rods are out. */
const LOAF_RISE = 0.345;
const CRUST = linear(0xd49b54);
const TOAST = linear(0x9a551c);
const CRUMB = linear(0xe2b675);

/** One loaf of the Lechem HaPanim "like an open chest", with both ends folded up. Menachos 94b. It is open to the sides. */
function drawShowbread(m: Model, wide = 0.84, tone = 1): void {
  const high = 1 / 3;
  // The outline of the folded dough: down one wall, under the loaf, up the other wall and back through the inside.
  const outline: readonly (readonly [z: number, y: number, color: RGB])[] = [
    [0.49, high - 0.02, TOAST], [0.5, 0.17, CRUST], [0.47, 0.04, TOAST], [0.36, 0, shade(TOAST, 0.7)], [-0.36, 0, shade(TOAST, 0.7)], [-0.47, 0.04, TOAST],
    [-0.5, 0.17, CRUST], [-0.49, high - 0.02, TOAST], [-0.45, high, TOAST], [-0.415, 0.15, CRUMB], [-0.34, 0.075, CRUMB], [0.34, 0.075, CRUMB], [0.415, 0.15, CRUMB], [0.45, high, TOAST],
  ];
  const n = outline.length;
  m.take(WHITE);
  m.grid(1, n, (i, j, o) => {
    const [z, y, color] = outline[j % n]!;
    o.x = (i - 0.5) * wide;
    o.y = y;
    o.z = z;
    [o.r, o.g, o.b] = shade(color, tone);
  }, { closed: true });
  for (const s of [-1, 1]) {
    const x = s * wide / 2;
    const out = v3(s, 0, 0);
    const dough = shade(CRUMB, 0.9 * tone);
    m.sheet(v3(x, 0, -0.4), v3(x, 0, 0.4), v3(x, 0.075, 0.36), v3(x, 0.075, -0.36), out, dough);
    for (const d of [-1, 1]) m.sheet(v3(x, 0.02, d * 0.4), v3(x, 0.1, d * 0.5), v3(x, high, d * 0.48), v3(x, 0.12, d * 0.4), out, shade(CRUST, 1.05 * tone));
  }
}

/** A bazich: a golden bowl with a handful of frankincense. Its foot is at the origin. */
function drawBazich(m: Model, size = 1): void {
  m.within(frame(0, 0, 0, 0, 0, 0, size), () => {
    m.inMetal(() => m.turned([[0.12, 0], [0.12, 0.03], [0.05, 0.07], [0.07, 0.12], [0.18, 0.22], [0.2, 0.34], [0.17, 0.3]], 9, { color: GOLD }));
    m.take(WHITE);
    m.ball(v3(0, 0.3, 0), v3(0.17, 0.12, 0.17), linear(0xf3ead4), 7, 2);
  });
}

function buildShabbos(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const tent = isTent(era);
  const pieces: Piece[] = [];
  const { altar, basket, loaves, table } = site;
  const [ax, , az] = altar.center;

  // --- The two watches --------------------------------------------------------
  {
    const [x, y, z] = loaves;
    const blessing = kit.figure('one who blesses the new watch', 'close', { ...KOHEN, hair: GREY_HAIR, beard: 0.24 }, {
      right: [-0.46, 2.86, 0.86], left: [0.46, 2.86, 0.86], elbows: { right: [-1, -0.4, 0], left: [1, -0.4, 0] }, nod: 0.04,
    });
    const answering = kit.figure('one who receives the blessing', 'close', { ...KOHEN, hair: BROWN_HAIR, beard: 0.16 }, {
      right: [-0.1, 2.28, 0.46], left: [0.34, 1.72, 0.5], nod: 0.22,
    });
    const listening = kit.figure('Kohen at rest', 'mid', KOHEN, { right: [-0.1, 1.95, 0.5], left: [0.12, 2.02, 0.52], nod: 0.12 });
    const behind = kit.figure('Kohen at rest', 'far', KOHEN, { right: [-0.1, 1.95, 0.5], left: [0.12, 2.02, 0.52], nod: 0.12 });
    const parts: Part[] = [];
    // Those who come in stand on the north, and those who leave on the south, as they also share the loaves.
    for (const side of [-1, 1]) {
      const face = side < 0 ? SOUTH : NORTH;
      parts.push({ shape: side < 0 ? answering : blessing, at: [x + (tent ? 0.5 : 1), y, z + side * (tent ? 1.3 : 1.55)], turn: face - side * 0.1 });
      const rows = tent ? [[2.2, -0.8], [1.2, -0.6]]
        : era === 'bayis_sheni' || era === 'bayis_sheni_ezra' ? [[2.8, 0, -2.1], [3.1, 0.6, -1.9]]
        : [[4.3, -1.4, -3.5], [4.6, 2.2, 0, -2.4, -4.8]];
      rows.forEach((places, row) => places.forEach((dx, i) => {
        if (era === 'bayis_sheni_ezra' && row && Math.abs(x + dx - 6) < 1.5) return;
        parts.push({
          shape: row || i > 1 ? behind : listening, at: [x + dx, y, z + side * ((tent ? 2.5 : 2.9) + row * 1.7 + 0.12 * Math.sin(i * 2.7 + side))],
          turn: face + 0.18 * Math.sin(i * 2.1 + row + side) - side * dx * 0.05, size: 0.96 + ((i * 0.37 + row * 0.21) % 1) * 0.07,
        });
      }));
    }
    const ranks: Spot[] = [];
    if (!tent) {
      // East of the altar, west of the Duchan. Leave room for the trumpeters,
      // the vessels of Shlomo and the bend of the stream beside the ramp.
      const third = era === 'bayis_shlishi';
      const first = era === 'bayis_rishon';
      const columns = third ? [18, 19.7, 23, 24.7, 26.4, 28.1] : first ? [1, 3, 5, 7, 9, 11] : [4.4, 6, 7.6, 9.2];
      for (const side of [-1, 1]) {
        for (let d = 7; d < (first ? 36 : third ? 39 : 44); d += 1.75) {
          for (const px of columns) {
            const pz = side * d;
            if (third && side < 0 && d < 10.5) continue;
            if (third && Math.abs(px - 21) < 1.5 && Math.abs(d - 10) < 1.6) continue;
            if (third && side > 0 && (d < 8 || (px < 26 && d < 23))) continue;
            if (first && side > 0 && px < 8 && d > 12 && d < 23) continue;
            if (!third && !first && (Math.abs(px - 6) < 1.5 && Math.abs(d - 10) < 1.6)) continue;
            const at: Vec3 = [px, y, pz];
            if (kit.viewDistance(at)) ranks.push({ at, turn: side < 0 ? SOUTH : NORTH, size: 0.96 + 0.02 * (ranks.length % 5) });
          }
        }
      }
    }
    pieces.push(piece(['shabbos_watches'], [
      kit.still('two watches of Kohanim', 'kohen_hedyot', parts),
      ...(ranks.length ? [kit.many('ranks of the two watches', 'kohen_hedyot', behind, ranks, { shadow: false })] : []),
    ]));
    pieces.push(piece(['shabbos_watches', 'lechem_exchange', 'lechem_bazichim', 'shabbos_choir'],
      congregation(kit, era, altar.center, 940, 49, (px, pz) => tent
        ? (px < -61 && px > -75 && Math.abs(pz) < 13)
        : era === 'bayis_rishon' ? px < 13 && Math.abs(pz) < 38 : era === 'bayis_shlishi' && px < 30 && Math.abs(pz) < 41)));

  }

  // --- The table ------------------------------------------------------------------
  {
    const [x, yBase, z] = table;
    // The gilded Heichal floor in bayis_shlishi sits at U + 0.08 (10.08), matching SHULCHAN in dimensions.ts.
    const y = yBase + (era === 'bayis_shlishi' ? 0.08 : 0);
    /** How far from the middle of the table each of the two rows lies. */
    const lane = 0.56;
    /** How far from it the men stand (pulled slightly back so front fingers clear the lowest golden loaf; north side inset clear of Heichal/tent wall). */
    const stand = 0.68 / AMAH;
    const northStand = tent ? 0.60 : era === 'bayis_rishon' ? stand : 0.70;
    const kohen = { role: 'kohen', source: 'lechem_hapanim' } as const;
    const men = kit.living([
      // Those who come in stand on the north, and those who leave on the south. The first two bring, and the other two take away. Menachos 11:7.
      ...[-1, 1, -1, 1].map((s, i): Living => ({
        ...kohen, action: 'swap_lechem', prop: 'lechem_row', index: i, count: 4, gap: 1 * AMAH, table: 1.5 * AMAH, at: [x + s * lane, y, z + (i < 2 ? -northStand : stand)], yaw: i < 2 ? SOUTH : NORTH,
        seed: 61 + i, detail: 0.016, name: `the Kohen who ${i < 2 ? 'brings' : 'takes'} the loaves ${(i % 2) + 1}`,
      })),
      // One with a bazich stands beside each of them, along the wall (eastmost north Kohen nudged west clear of Minimap edge).
      ...([[1.45, -1.35, SOUTH - 0.1], [-2.1, -1.5, SOUTH + 0.3], [-1.8, 2.75, NORTH - 0.35], [-3.1, 2.4, NORTH - 0.3]] as const).map(([dx, dz, yaw], i): Living => ({
        ...kohen, action: 'stand', prop: 'bazich', at: [x + dx, y, z + dz], yaw, seed: 65 + i, detail: 0.03, name: `the Kohen with the bazich ${i + 1}`,
      })),
    ]);
    // Warm the Lechem HaPanim loaves from pale cream-beige toward rich golden-baked wheat bread without mutating shared livingAvodah materials.
    const bakedBreadMat = kit.own(new THREE.MeshStandardMaterial({
      name: 'lechem-hapanim-baked',
      color: 0xffd794,
      vertexColors: true,
      roughness: 0.8,
      metalness: 0,
    }));
    bakedBreadMat.defines = { ...bakedBreadMat.defines, TB_NO_POINT_LIGHTS: '' };
    men.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj.name === 'lechem_row: stuff') {
        (obj as THREE.Mesh).material = bakedBreadMat;
      }
    });

    const post = kit.shape('posts of the table', () => model((m) => {
      m.inMetal(() => {
        // The four uprights stand at the corners here, so that the rows can pass between them.
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          m.within(frame(sx * 1.03, 0, sz * 0.42), () => {
            m.turned([[0.09, 0], [0.09, 0.06], [0.04, 0.12], [0.045, 1.4], [0.07, 1.46], [0.04, 1.52], [0.038, 3.6], [0.06, 3.7], [0.03, 3.8], [0, 3.86]], 6, { color: GOLD });
            for (const k of range(5)) m.limb([v3(0, 1.72 + k * 0.4, -0.13), v3(0, 1.64 + k * 0.4, 0), v3(0, 1.72 + k * 0.4, 0.13)], [0.016], 3, GOLD);
          });
        }
        // The 28 removed gold rods rest on a lit golden side cradle along the Shulchan frame shelf (Menachos 11:6), never buried in floor shadow.
        const rackY = 1.02;
        for (const sx of [-0.62, 0.62]) {
          m.limb([v3(sx, 0, -0.44), v3(sx, rackY + 0.08, -0.44)], [0.028, 0.026], 6, shade(GOLD, 1.05));
          m.limb([v3(sx, rackY - 0.04, -0.46), v3(sx, rackY - 0.04, 0.46)], [0.024, 0.024], 6, GOLD);
          m.limb([v3(sx, 0, 0.44), v3(sx, rackY + 0.08, 0.44)], [0.028, 0.026], 6, shade(GOLD, 1.05));
        }
        for (const i of range(28)) {
          const row = i % 14;
          const tier = i > 13 ? 0.075 : 0;
          m.limb([v3(-0.68, rackY + tier, (row - 6.5) * 0.064), v3(0.68, rackY + tier, (row - 6.5) * 0.064)], [0.032], 5, shade(GOLD, 0.96 + (row % 3) * 0.07));
        }
      });
    }));
    // Advance swap_lechem phase by 4.8s so frame 0 shows both 6-loaf stacks seated flush on the Shulchan mid-exchange (zero floating/overhanging stack).
    pieces.push(piece(['lechem_exchange'], [men.group, kit.still('posts of the Shulchan', 'shulchan', [{ shape: post, at: [x, y, z] }], !tent)], {
      hides: [
        ...['bread', 'Lechem HaPanim', 'Bazichei Levonah', 'Kanim', 'Senifim'].map((name) => ({ name, near: table })),
        ...(era === 'bayis_rishon'
          ? ([
              { name: 'bread', near: [-111, 0.08, -2.15] },
              { name: 'bread', near: [-99, 0.08, -2.15] },
            ] as const)
          : []),
      ],
      update: (t) => men.update(t + 4.8),
    }));
  }

  // --- The frankincense on the altar, and the shares ---------------------------------
  {
    // Beside the second pyre, at the south-west corner. In the tents the Kohanim stand on the ramp.
    const giving = kit.figure('Kohen who burns the bazich', 'mid', KOHEN, {
      right: [-0.24, 2.2, 0.95], left: [0.16, 2.42, 0.9], elbows: { right: [-1, -0.6, 0], left: [1, -0.4, 0] }, lean: 0.12, nod: 0.25,
    }, (m, { right }) => { m.within(frame(right.x + 0.16, right.y + 0.1, right.z + 0.12, 0, 0.85), () => drawBazich(m, 1.05)); });
    const fire = tent ? v3(ax - 0.9, altar.top, az + 1.2) : v3(ax - altar.half + 3.6, altar.top, az + altar.half - 4.6);
    const men: Part[] = tent
      ? [{ shape: giving, at: [ax - 0.55, tentRampAt(3.75), az + 3.75], turn: heading(-0.35, -2.5), size: 0.95 }, { shape: giving, at: [ax + 0.6, tentRampAt(5), az + 5], turn: NORTH, size: 0.95 }]
      : [
        { shape: giving, at: [fire.x - 2, altar.top, fire.z + 0.9], turn: heading(2, -0.9) }, { shape: giving, at: [fire.x + 0.9, altar.top, fire.z + 2], turn: heading(-0.9, -2) },
      ];
    const flames = kit.flames(range(4).map((i) => ({
      at: fire.clone().add(v3(Math.sin(i * 2.4) * (tent ? 0.3 : 0.7), 0.05, Math.cos(i * 2.4) * (tent ? 0.3 : 0.6))), size: (tent ? 0.9 : 1.7) * [1, 0.8, 0.7, 0.6][i]!, broad: 1.3, glow: i ? 0 : 1,
    })), 4);
    const logs = kit.shape('small pyre', () => model((m) => {
      for (const row of range(2)) for (const k of range(4)) {
        m.within(frame(0, 0.16 + row * 0.26, 0, row * EAST), () => m.limb([v3(-1.1, 0, (k - 1.5) * 0.55), v3(1.1, 0.02, (k - 1.5) * 0.55)], [0.14, 0.12], 5, (i) => shade(linear(0x6b4628), i ? 0.7 : 0.9), true));
      }
    }));
    if (!tent) men.push({ shape: logs, at: fire.toArray(), turn: 0.2 });
    pieces.push(piece(['lechem_bazichim'], [kit.still('two Kohanim with the frankincense', 'mizbeach_haolah', men), flames.mesh]));

    // Those who leave share in the south, and those who come in share in the north.
    // Keep both boards and their outermost recipients off the steps and wash stations.
    const [bx, by, bz] = era === 'bayis_sheni' || era === 'bayis_sheni_ezra' ? [-36, 16.04, 28] as const
      : era === 'bayis_shlishi' ? [-24, 4, 29] as const : basket;
    const north = ({
      mishkan: [-68.5, 0.04, -8], shiloh: [-68.5, 0.04, -8], bayis_rishon: [-29, 0.06, -15], bayis_sheni_ezra: [-37, 16.04, -19], bayis_sheni: [-37, 16.04, -19],
      givon: [-68.5, 0.04, -8],
      bayis_shlishi: [-25, 4, -14],
    } as const)[era];
    const board = kit.shape('board with six loaves', () => model((m) => {
      const oak = linear(0x8b5d38);
      m.take(WHITE);
      m.box(0, 1.2, 0, 2.6, 0.1, 1.5, oak);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 1.1, 0.58, sz * 0.58, 0.14, 1.16, 0.14, oak, 'yY');
      for (const i of range(6)) m.within(frame(-0.72 + (i % 2) * 1.44 + (i > 3 ? 0.02 : 0), 1.25 + (i >> 1) * LOAF_RISE, 0, 0.05 * (i % 3) - 0.04), () => drawShowbread(m));
    }));
    const sharing = (tier: Tier): THREE.BufferGeometry => kit.figure('Kohen with his share', tier, KOHEN, {
      right: [-0.34, 2.02, 0.8], left: [0.34, 2.02, 0.8], nod: 0.2,
    }, (m) => { m.within(frame(0, 1.96, 0.96, EAST, 0, 0, 0.72), () => drawShowbread(m)); });
    const waiting = kit.figure('Kohen at rest', 'far', KOHEN, { right: [-0.1, 1.95, 0.5], left: [0.12, 2.02, 0.52], nod: 0.12 });
    const gadol = kit.figure('Kohen Gadol with his share', 'mid', KOHEN_GADOL, { right: [-0.34, 2.02, 0.8], left: [0.34, 2.02, 0.8], nod: 0.16 }, (m, grip) => {
      drawGoldenGarments(m, grip);
      m.within(frame(0, 1.96, 0.96, EAST, 0, 0, 0.72), () => drawShowbread(m));
    });
    const size = tent ? 0.95 : 1;
    const parts: Part[] = [];
    for (const [cx, cy, cz, turn, own] of [[bx, by, bz, -0.5, true], [...north, -0.3, false]] as const) {
      const place = (dx: number, dz: number): Vec3 => [cx + dx * Math.cos(turn) + dz * Math.sin(turn), cy, cz - dx * Math.sin(turn) + dz * Math.cos(turn)];
      parts.push({ shape: board, at: [cx, cy, cz], turn, size });
      parts.push(
        { shape: own ? gadol : waiting, at: place(-2, 0.1), turn: turn + EAST, size }, { shape: sharing(own ? 'mid' : 'far'), at: place(0.1, -1.75), turn: turn + 0.1, size },
        { shape: sharing(own ? 'mid' : 'far'), at: place(2.05, 0.5), turn: turn + WEST, size }, { shape: waiting, at: place(1.7, -2.2), turn: turn - 0.5, size },
        { shape: waiting, at: place(-1.6, -2), turn: turn + 0.6, size },
      );
      if (!tent) parts.push({ shape: waiting, at: place(3.2, -1.2), turn: turn - 1 }, { shape: waiting, at: place(-3.3, -1.4), turn: turn + 1 });
    }
    pieces.push(piece(['lechem_shares'], [kit.still('the loaves are shared', 'lechem_hapanim', parts)]));
  }

  // --- The song ------------------------------------------------------------------------
  pieces.push(piece(['shabbos_choir'], [kit.still('Leviim who sing for Shabbos', tent ? 'musical_instruments' : 'leviim_choir', choirParts(kit, era, site))], {
    hides: [
      ...staticTrumpeters(era, site.altar.center[1]),
      ...(era === 'bayis_shlishi'
        ? ([
            { name: 'Shofar', near: [36.3, 5.5, -18.8] },
            { name: 'Shofar', near: [36.3, 5.5, 0] },
          ] as const)
        : []),
    ],
  }));
  return pieces;
}

// ---------------------------------------------------------------------------
// Kiddush HaChodesh
// ---------------------------------------------------------------------------

/** The pole of a beacon, measured from the hands that hold it: its foot, where the bundle begins, and its top. */
const BEACON = { foot: -2.35, neck: 5.4, top: 7.7 };

/** "Long poles of cedar, and reeds and oil-wood and tow of flax, and he ties them with a cord." Rosh Hashanah 2:3. */
function drawBeacon(m: Model): void {
  const { foot, neck, top } = BEACON;
  const cedar = linear(0x9a5f3a);
  const reed = linear(0xb79a5c);
  const burnt = linear(0x1d120b);
  m.take(WOOD);
  m.limb([v3(0, foot, 0), v3(0.02, 1.6, 0), v3(0, neck + 0.5, 0)], [0.1, 0.085, 0.07], 6, (i) => shade(cedar, 1.05 - i * 0.1), true);
  for (const k of range(11)) {
    const a = (k / 11) * TAU;
    const wide = 0.2 + 0.09 * ((k * 0.618) % 1);
    const tip = top - 0.5 * ((k * 0.382) % 1);
    m.limb([
      v3(Math.sin(a) * 0.1, neck - 0.15, Math.cos(a) * 0.1), v3(Math.sin(a) * wide, neck + 0.9, Math.cos(a) * wide), v3(Math.sin(a) * wide * 1.15, tip, Math.cos(a) * wide * 1.15),
    ], [0.05, 0.085, 0.04], 4, (i) => (i === 2 ? burnt : shade(k % 3 ? reed : cedar, 0.8 + (k % 4) * 0.1)), true);
  }
  m.ball(v3(0, neck + 1.1, 0), v3(0.24, 1, 0.24), linear(0xcbb994), 6, 4);
  for (const y of [0.12, 0.62, 1.12]) m.turned([[0.2, neck + y - 0.06], [0.33, neck + y], [0.2, neck + y + 0.06]], 8, { color: linear(0xd9c69a) });
  m.take(WHITE);
}

/** A tablet with shapes of the moon over the horizon, as Rabban Gamliel had. It stands on the ground and looks to +Z. Rosh Hashanah 2:8. */
function drawMoonTablet(m: Model): void {
  const night = linear(0x2c3f5e);
  const pale = linear(0xf4ecd2);
  const [wide, low, high] = [5.2, 1.45, 4.15];
  m.take(WOOD);
  m.box(0, (low + high) / 2, 0, wide, high - low, 0.12, night);
  for (const y of [low, high]) m.box(0, y, 0.02, wide + 0.3, 0.16, 0.22, WOOD);
  for (const s of [-1, 1]) {
    m.box(s * (wide / 2 + 0.07), (low + high) / 2, 0.02, 0.16, high - low, 0.22, WOOD, 'yY');
    m.limb([v3(s * 2.1, 0, 0.55), v3(s * 2.1, low + 0.1, 0)], [0.08], 4, DARK_WOOD);
    m.limb([v3(s * 2.1, 0, -0.75), v3(s * 2.1, low + 0.9, -0.1)], [0.07], 4, DARK_WOOD);
  }
  m.take(WHITE);
  const front = { outward: v3(0, 0, 1) };
  // Each picture answers the questions: how wide, how high, which way it leaned, and on which side of the sun.
  const shapes = [[0.3, 0.5, 0.42, 1], [0.22, -0.55, 0.6, -1], [0.4, 1.45, 0.5, 1], [0.16, 0.9, 0.66, 1], [0.55, -0.2, 0.36, -1], [0.3, -1.3, 0.56, -1]] as const;
  shapes.forEach(([thick, tilt, up, side], k) => {
    const cx = ((k % 3) - 1) * 1.66;
    const cy = k < 3 ? 2.98 : 1.68;
    const r = 0.36;
    m.sheet(v3(cx - 0.7, cy, 0.07), v3(cx + 0.7, cy, 0.07), v3(cx + 0.7, cy + 0.025, 0.07), v3(cx - 0.7, cy + 0.025, 0.07), front.outward, shade(pale, 0.55));
    m.grid(1, 12, (i, j, o) => {
      const a = (j / 12 - 0.5) * Math.PI;
      const x = Math.cos(a) * r * (i ? 1 - thick * 1.3 : 1);
      const y = Math.sin(a) * r;
      o.x = cx - side * 0.12 + x * Math.cos(tilt) - y * Math.sin(tilt);
      o.y = cy + up + x * Math.sin(tilt) + y * Math.cos(tilt);
      o.z = 0.075;
      [o.r, o.g, o.b] = pale;
    }, front);
    // The sun has just gone down at the side.
    m.grid(1, 6, (i, j, o) => {
      const a = (j / 6) * Math.PI;
      o.x = cx + side * 0.46 + Math.cos(a) * 0.17 * i;
      o.y = cy + 0.025 + Math.sin(a) * 0.17 * i;
      o.z = 0.072;
      [o.r, o.g, o.b] = linear(0xd98a3a);
    }, front);
  });
}

/**
 * Where the fires burn on the mountains, with the height of each place in amos, and the size of the flame. Each stands on a height of
 * the measured ground that can be seen from the camera of "From mountain to mountain".
 */
export const BEACON_HILLS: Record<'mishkan' | 'shiloh' | 'givon' | 'land', readonly (readonly [x: number, y: number, z: number, size: number])[]> = {
  mishkan: [[4619, 878, -198, 98], [5142, 559, -1346, 108], [2843, 565, -2946, 88], [2269, 660, -3491, 92]],
  givon: [[1972, 13, 101, 46], [2451, -38, -127, 54], [782, -53, -1906, 48], [2417, -100, -1037, 56]],
  shiloh: [[1572, 187, 106, 38], [809, 173, -1713, 45], [2921, 153, -1952, 76], [2657, 139, -2875, 84]],
  // Sartava, Grofina, Chavran and Beis Biltin. They stand on hills of the model, not at their true places.
  land: [[2716, 148, -2001, 43], [3227, 75, -1725, 46], [6451, -222, -2805, 98], [9119, -361, -3176, 134]],
};

function buildKiddushHachodesh(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const tent = isTent(era);
  const pieces: Piece[] = [];
  const source = tent ? 'mishkan_courtyard_pillars' : era === 'bayis_sheni' || era === 'bayis_sheni_ezra' ? 'sheni_ezras_nashim' : 'outer_court_ritzpah';
  const [x, y, z] = site.beisDin;
  const cloak: Garb = { robe: LINEN, mantle: 'dye', hat: 'turban', hatTint: LINEN, hair: GREY_HAIR, beard: 0.26, sleeve: 0.16 };
  const telling = kit.figure('witness who tells what he saw', 'close', { ...MAN, hair: BROWN_HAIR, beard: 0.18 }, {
    left: [0.62, 3.72, 0.62], right: [-0.2, 2.2, 0.6], elbows: { left: [1, -0.2, 0], right: [-1, -0.6, 0] }, nod: -0.12, turn: 0.12,
  });
  /** The witnesses may take staves in their hands, even on Shabbos. Rosh Hashanah 1:9. */
  const waiting = kit.figure('witness with a staff', 'mid', MAN, { right: [-0.5, 2.3, 0.72], left: [0.3, 2.05, 0.6] }, (m, { right }) => {
    m.limb([v3(right.x, 0, right.z + 0.1), right.clone().add(v3(0, 1.1, 0))], [0.042, 0.036], 5, WOOD);
  });

  // --- The witnesses before Beis Din --------------------------------------------------
  {
    const sitting = kit.figure('judge who listens', 'close', cloak, { seat: 1.1, right: [-0.2, 1.72, 0.74], left: [0.24, 1.7, 0.72], nod: 0.06, turn: -0.1 });
    const asking = kit.figure('judge who asks', 'close', { ...cloak, beard: 0.32 }, {
      seat: 1.1, left: [0.95, 2.62, 0.66], right: [-0.34, 1.8, 0.74], elbows: { left: [1, -0.6, 0] }, lean: 0.06, turn: 0.08,
    });
    const guest = guestAtTable(kit);
    const bench = kit.shape('bench of Beis Din', () => model((m) => {
      const oak = linear(0x7a4c2c);
      m.box(0, 0.98, -0.05, 6.2, 0.16, 0.95, oak);
      m.box(0, 1.08, -0.05, 6, 0.05, 0.85, CRIMSON, 'y');
      for (const s of [-1, 0, 1]) m.box(s * 2.8, 0.45, -0.05, 0.22, 0.9, 0.8, oak, 'yY');
      m.box(0, 1.95, -0.52, 6.2, 0.5, 0.1, oak);
      for (const s of [-1, 1]) m.box(s * 2.9, 1.5, -0.5, 0.16, 1.5, 0.16, oak, 'yY');
      // A rug lies before them.
      m.take(WHITE);
      for (const [k, c] of [CRIMSON, linear(0xd5c6a5), BLUE].entries()) m.box(0, 0.03 + k * 0.012, 1.25, 6.6 - k * 0.5, 0.02, 1.9 - k * 0.5, c, 'y');
    }));
    const tablet = kit.shape('tablet with shapes of the moon', () => model(drawMoonTablet));
    // The three judges sit on the west and look to the witness and a little to the south.
    const face = heading(1, 0.42);
    const [jx, jz] = [x - 4.7, z - 0.1];
    const beside = (d: number, out: number): Vec3 => [jx + Math.cos(face) * d + Math.sin(face) * out, y, jz - Math.sin(face) * d + Math.cos(face) * out];
    const parts: Part[] = [
      { shape: bench, at: [jx, y, jz], turn: face }, { shape: asking, at: beside(0, 0), turn: face, color: era === 'bayis_shlishi' ? linear(0x17181f) : linear(0x3d5673) },
      { shape: sitting, at: beside(-1.95, 0), turn: face - 0.1, color: era === 'bayis_shlishi' ? linear(0x1c263d) : linear(0x7a4038) }, { shape: sitting, at: beside(1.95, 0), turn: face + 0.1, color: era === 'bayis_shlishi' ? linear(0x282422) : linear(0x6d7050) },
      { shape: tablet, at: [x - 0.7, y, z - 4], turn: SOUTH + 0.06 },
      // The older one of the pair is asked first. The other waits where he cannot hear.
      { shape: telling, at: [x + 0.9, y, z + 0.9], turn: heading(-1, -0.12), color: dyeOf(0) },
    ];
    // Pair after pair waits. "The pair that came first is examined first."
    const queue = [[4.9, 2.4, 0.3], [6.6, -0.6, 0], [8.4, -0.2, 0.1], [7.4, 2.8, -0.2], [9.3, 2.5, -0.1], [10.6, 0.1, 0.2], [12.3, 0.7, 0]] as const;
    queue.slice(0, tent ? 5 : 7).forEach(([dx, dz, off], i) => parts.push({
      shape: waiting, at: [x + dx, y, z + dz], turn: WEST + off, color: dyeOf(i * 5 + 3), size: 0.96 + ((i * 0.37) % 1) * 0.07,
    }));
    const [tx, tz] = tent ? [x + 6.6, z - 6.2] : [x + 7.4, z - 6.6];
    parts.push({ shape: laidTable(kit, 'far'), at: [tx, y, tz], turn: 0.12 });
    for (const [i, [dx, side]] of ([[-1.9, -1], [0.2, -1], [2, -1], [-0.9, 1], [1.4, 1]] as const).entries()) parts.push({
      shape: guest, at: [tx + dx, y, tz + side * 1.72], turn: (side < 0 ? SOUTH : NORTH) + (i - 2) * 0.1, color: dyeOf(i * 4 + 1),
    });
    pieces.push(piece(['moon_witnesses'], [kit.still('the witnesses before Beis Din', source, parts)]));
  }

  // --- "Mekudash" ------------------------------------------------------------------------
  {
    const head = kit.figure('head of Beis Din', 'close', { ...cloak, mantle: linear(0x2f4a75), beard: 0.34 }, {
      right: [-0.62, 3.85, 0.5], left: [0.3, 2.15, 0.62], elbows: { right: [-1, 0, 0], left: [1, -0.7, 0] }, nod: -0.12,
    });
    const judge = kit.figure('judge beside him', 'mid', cloak, { right: [-0.12, 2.02, 0.56], left: [0.14, 2.1, 0.58], nod: 0.04 });
    const answering = kit.figure('one who answers', 'mid', { ...MAN, hair: BROWN_HAIR }, {
      right: [-0.66, 3.5, 0.62], left: [0.62, 3.42, 0.66], elbows: { right: [-1, -0.2, 0], left: [1, -0.2, 0] }, nod: -0.2,
    });
    const step = kit.shape('step of Beis Din', () => model((m) => {
      const stone = linear(0xcdbf9f);
      m.box(0, 0.22, 0, 3.4, 0.44, 8.6, stone, 'y');
      m.box(0.2, 0.56, 0, 2.6, 0.24, 7.4, shade(stone, 1.08), 'y');
    }));
    const parts: Part[] = [
      { shape: step, at: [x - 4.6, y, z - 0.6] }, { shape: head, at: [x - 4.1, y + 0.68, z - 0.2], turn: EAST, color: era === 'bayis_shlishi' ? linear(0x16171e) : LINEN },
      { shape: judge, at: [x - 5.1, y + 0.68, z - 2.7], turn: EAST + 0.12, color: era === 'bayis_shlishi' ? linear(0x1c263d) : linear(0x7a4038) }, { shape: judge, at: [x - 5.9, y + 0.44, z + 1.5], turn: EAST - 0.12, color: era === 'bayis_shlishi' ? linear(0x282422) : linear(0x6d7050) },
      // The two witnesses stand at the side.
      { shape: waiting, at: [x - 1.3, y, z - 4.4], turn: WEST + 0.5, color: dyeOf(0) }, { shape: waiting, at: [x - 0.4, y, z - 5.5], turn: WEST + 0.4, color: dyeOf(7) },
    ];
    for (const [i, [dx, dz]] of ([[0.6, -2.5], [1.2, -0.6], [0.7, 1.3], [2.6, 0.5], [2.9, -1.8], [2.5, 2.7]] as const).entries()) parts.push({
      shape: answering, at: [x + dx, y, z + dz], turn: heading(-4.1 - dx, -0.2 - dz), color: dyeOf(i * 5 + 2), size: 0.97 + ((i * 0.37) % 1) * 0.06,
    });
    const court = tent ? camp : outerCourt(era);
    const [a, b, c, d] = court.box;
    const field: Field = {
      ...court,
      box: [Math.max(a, x - 11), Math.min(b, x + 32), Math.max(c, z - 27), Math.min(d, z + 24)],
    };
    const places = fill(field, 61, tent ? 110 : 485, 1.45, (px, pz) =>
      (px - x + 2) ** 2 + (pz - z) ** 2 < 8 ** 2 || (px > x && px < x + 14 && pz > z - 11 && pz < z + 5));
    pieces.push(piece(['moon_mekudash'], [kit.still('the month is sanctified', source, parts)], { unless: ['moon_witnesses'] }));
    pieces.push(piece(['moon_mekudash', 'moon_witnesses'], multitude(kit, source, places, [x - 4.1, y, z], 'men', 18, 'those who answer Mekudash')));
  }

  // --- The man on the mountain --------------------------------------------------------------
  {
    const [bx, by, bz] = site.beacon;
    const level = (px: number, pz: number): number => (tent ? by : groundAt(px, pz));
    const foot = v3(bx, level(bx, bz), bz);
    const hands = v3(0.01, 2.5, 0.86);
    const man = kit.figure('man with the beacon', 'near', { ...MAN, mantle: undefined, robe: linear(0xb9a57e), sash: CRIMSON, hair: DARK_HAIR }, {
      right: [-0.17, 2.18, 0.74], left: [0.19, 2.78, 0.76], elbows: { right: [-1, -0.8, 0], left: [1, -0.8, 0] }, curl: 1.3,
      palms: { right: [0.9, 0, 0.3], left: [-0.9, 0, 0.3] }, nod: -0.22,
    });
    const pole = kit.shape('pole of the beacon', () => model(drawBeacon));
    // He looks to the next mountain, and the fire moves to his right and to his left.
    const [nx, , nz] = BEACON_HILLS[tent ? era as 'mishkan' | 'shiloh' | 'givon' : 'land'][tent ? 2 : 0]!;
    const turn = heading(nx - bx, nz - bz);
    const reach = new THREE.Box3(foot.clone().add(v3(-7, 0, -7)), foot.clone().add(v3(7, 13, 7)));
    const men = kit.many('the man with the beacon', source, man, [{ at: foot.toArray(), turn }], { reach });
    const poles = kit.many('the beacon', source, pole, [{ at: foot.toArray(), turn }], { reach });
    const { neck, top } = BEACON;
    const tongues = range(9).map((i) => ({ up: lerp(top + 0.1, neck + 0.5, i / 8), size: lerp(2.7, 1.5, i / 8), a: i * 2.4 }));
    const fire = kit.flames(tongues.map(({ size }, i) => ({ at: foot, size, broad: 1.25, glow: i ? 0.1 : 1.3 })), 31, reach);
    const helper = kit.figure('man with the spare poles', 'mid', { ...MAN, mantle: undefined, robe: 'dye', sash: LEATHER }, { right: [-0.5, 2.5, 0.72], left: [0.34, 1.9, 0.62], nod: -0.2 }, (m, { right }) => {
      m.within(along(right.clone().add(v3(0, 0, 0.08)), v3(-0.07, 1, 0.1)).multiply(frame(0, 0, 0, 0, 0, 0, 0.82)), () => drawBeacon(m));
    });
    const spare = kit.shape('beacons on the ground', () => model((m) => {
      for (const k of range(3)) m.within(frame((k - 1) * 0.62, 0.36 + (k === 1 ? 0.1 : 0), -1.5 + k * 0.3, 0.08 * (k - 1), EAST + 0.02, 0, 0.86), () => drawBeacon(m));
    }));
    const beside = (right: number, ahead: number): Vec3 => {
      const px = bx - Math.cos(turn) * right + Math.sin(turn) * ahead;
      const pz = bz + Math.sin(turn) * right + Math.cos(turn) * ahead;
      return [px, level(px, pz), pz];
    };
    const others = kit.still('the man who helps him', source, [
      { shape: helper, at: beside(-4.6, 2.2), turn: turn - 0.5, color: dyeOf(6) }, { shape: spare, at: beside(4.4, 1.4), turn: turn + 0.9 },
    ], !tent);
    const glow = foot.clone().add(v3(0, 10.4, 0));
    const m4 = new THREE.Matrix4();
    const tip = new THREE.Vector3();
    // Diffuse-modulated warm torchlight bounce on the foreground masu'ah beacon holders (zero extra PointLights; preserves garment/skin contrast).
    const beaconPaint = kit.own(kit.paint.clone());
    // Material.clone() deep-clones userData, detaching live clock/simchah uniform refs needed by WebGPU TSL.
    if (kit.paint.userData.tsl) beaconPaint.userData.tsl = kit.paint.userData.tsl;
    const baseBeaconCompile = kit.paint.onBeforeCompile;
    beaconPaint.onBeforeCompile = (shader, renderer) => {
      baseBeaconCompile.call(beaconPaint, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
          {
            vec3 tbBN = normalize(vNormal);
            float tbBRim = pow(1.0 - clamp(abs(dot(tbBN, normalize(vViewPosition))), 0.0, 1.0), 2.0);
            float tbBUp = clamp(tbBN.y * 0.5 + 0.5, 0.0, 1.0);
            totalEmissiveRadiance += diffuseColor.rgb * vec3(1.05, 0.62, 0.24) * (0.20 + 0.48 * tbBUp + 0.55 * tbBRim);
          }`,
      );
    };
    beaconPaint.customProgramCacheKey = () => 'festival-paint-beacon';
    men.material = beaconPaint;
    others.material = beaconPaint;
    pieces.push(piece(['beacon_man'], [men, kit.patches(men), poles, fire.mesh, others], {
      lamps: [{ at: glow, color: 0xff9a45, power: 46, seed: 4 }],
      update: (t) => {
        // "He brings it to and fro, up and down": first the one, and then the other.
        const which = 0.5 + 0.5 * Math.sin(t * 0.42 + 0.9);
        const sideways = smoothstep(which, 0.25, 0.6);
        const angle = 0.34 * Math.sin(t * 1.7 + 0.8) * lerp(0.2, 1, sideways);
        const lift = 0.75 * Math.sin(t * 2.1 + 0.4) * (1 - 0.85 * sideways);
        frameInto(m4, foot.x, foot.y, foot.z, turn, 0, angle * 0.16);
        men.setMatrixAt(0, m4);
        m4.multiply(frameInto(_frameMatA, hands.x, hands.y, hands.z, 0, 0.1, angle)).multiply(scratch.matrix.makeTranslation(0, lift, 0));
        poles.setMatrixAt(0, m4);
        men.instanceMatrix.needsUpdate = poles.instanceMatrix.needsUpdate = true;
        for (let i = 0; i < tongues.length; i++) {
          const { up, size, a } = tongues[i]!;
          fire.move(i, tip.set(Math.sin(a) * 0.22, up, Math.cos(a) * 0.22).applyMatrix4(m4), size);
          if (i === 2) glow.copy(tip);
        }
      },
    }));
  }

  // --- The fires on the other mountains ---------------------------------------------------------
  {
    const hills = BEACON_HILLS[tent ? era as 'mishkan' | 'shiloh' | 'givon' : 'land'];
    const [bx, , bz] = site.beacon;
    const fires: (FlameSpot & { at: V3 })[] = hills.flatMap(([hx, hy, hz, size]) => [0, 1, 2].map((k) => ({
      at: v3(hx, hy + size * (1.5 + k * 0.5), hz), size: size * [1, 0.72, 0.5][k]!, broad: 1.3, glow: k ? 0.1 : 0.9,
    })));
    const moving = fires.length;
    // "He sees the whole exile before him like one great fire": a torch on every roof.
    if (!tent) scatter(77, 84, [7500, 8700, -3900, -2300], 46).forEach(([px, pz], i) => {
      const size = 20 + ((i * 0.618) % 1) * 16;
      fires.push({ at: v3(px, groundAt(px, pz) + 12 + size, pz), size, broad: 1.5, glow: 0.3 });
    });
    const reach = new THREE.Box3().setFromPoints(fires.map(({ at }) => at)).expandByScalar(240);
    const flames = kit.flames(fires, 37, reach);
    const place = new THREE.Vector3();
    pieces.push(piece(['beacon_chain'], [flames.mesh], {
      update: (t) => {
        for (let i = 0; i < moving; i++) {
          const hill = Math.floor(i / 3);
          const { at, size } = fires[i]!;
          const big = hills[hill]![3];
          // Each man answers the one before him, so the fires do not move in step.
          const beat = t * 1.7 + 0.8 - hill * 0.9;
          const away = Math.hypot(at.x - bx, at.z - bz);
          const across = Math.sin(beat) * big * 0.95;
          place.set(at.x - ((at.z - bz) / away) * across, at.y + Math.sin(beat * 1.23 + 0.7) * big * 0.4, at.z + ((at.x - bx) / away) * across);
          flames.move(i, place, size * (1 + 0.12 * Math.sin(beat * 0.8)));
        }
      },
    }));
  }
  return pieces;
}

// ---------------------------------------------------------------------------
// Korban HaOmer
// ---------------------------------------------------------------------------

const STRAW = linear(0xcfb06a);
const GRAIN = linear(0xc99a4a);
const FLOUR = linear(0xf1e8d4);
const IRON: RGB = [0.5, 0.5, 0.52];

/** A clump of barley on two crossed cards, about two amos high. */
function barleyShape(): THREE.BufferGeometry {
  const [u0, v0, u1, v1] = ATLAS.barley;
  const [wide, high] = [1.5, 2.15];
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const sway: number[] = [];
  const index: number[] = [];
  for (const card of [0, 1]) {
    const [cx, cz] = card ? [0.26, 0.97] : [0.97, -0.26];
    for (const up of [0, 1]) for (const s of [-1, 1]) {
      position.push(s * cx * wide, up * high, s * cz * wide);
      // The light of the sky falls on the ears from above.
      normal.push(0, 0.96, 0.28);
      uv.push(s < 0 ? u0 + 0.02 : u1 - 0.005, up ? v1 - 0.015 : v0 + 0.001);
      const light = up ? 1.1 : 0.5;
      color.push(light, light, light);
      sway.push(card * 0.6, up * 0.1);
    }
    const a = card * 4;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 2));
  g.setIndex(index);
  return g;
}

/** Barley in rows over a rectangle. `free` is the ground that is already reaped, or that people stand on. */
function sow(
  seed: number, [x0, x1, z0, z1]: readonly [number, number, number, number], gap: number, level: (x: number, z: number) => number, free: (x: number, z: number) => boolean,
): Spot[] {
  const rand = randomFrom(seed);
  const spots: Spot[] = [];
  for (let z = z0; z < z1; z += gap) {
    for (let x = x0; x < x1; x += gap) {
      const px = x + (rand() - 0.5) * gap * 0.7;
      const pz = z + (rand() - 0.5) * gap * 0.5;
      const [turn, size] = [rand() * Math.PI, 0.86 + rand() * 0.28];
      if (!free(px, pz)) spots.push({ at: [px, level(px, pz) - 0.05, pz], turn, size });
    }
  }
  return spots;
}

/** Ears of barley in a bunch, with their bristles. They point up from a circle. */
function drawEars(m: Model, count: number, radius: number, low: number, high: number, spread: number): void {
  for (const k of range(count)) {
    const a = k * 2.4;
    const r = radius * Math.sqrt((k + 0.5) / count);
    const tip = high * (0.86 + 0.14 * ((k * 0.618) % 1));
    const out = 1 + spread;
    m.limb([v3(Math.sin(a) * r, low, Math.cos(a) * r), v3(Math.sin(a) * r * out, lerp(low, tip, 0.6), Math.cos(a) * r * out), v3(Math.sin(a) * r * (out + 0.25), tip, Math.cos(a) * r * (out + 0.25))],
      [0.02, 0.05, 0], 3, (i) => (i === 1 ? shade(GRAIN, 0.9 + (k % 3) * 0.12) : STRAW));
  }
}

/** Barley that is tied together while it still stands in the ground, "so that it is easy to reap". Menachos 10:3. */
function drawStandingBunch(m: Model): void {
  m.take(STRAW);
  m.turned([[0.3, 0], [0.17, 0.95], [0.42, 1.85], [0, 1.8]], 7, { color: (i, a) => shade(STRAW, [0.5, 0.85, 1.05, 0.7][i]! * (0.82 + 0.2 * Math.sin(a * 4 + i))) });
  m.turned([[0.17, 0.86], [0.24, 0.95], [0.18, 1.04]], 6, { color: linear(0x9c6d35) });
  drawEars(m, 9, 0.38, 1.7, 2.35, 0.3);
}

/** A large basket that holds a se'ah, full of cut barley. */
function drawBarleyBasket(m: Model, full = true): void {
  const wicker = linear(0xb98d50);
  m.turned([[0.46, 0], [0.56, 0.3], [0.64, 0.66], [0.7, 0.72], [0.6, 0.7]], 10, {
    color: (i, a) => shade(wicker, (Math.round((a / TAU) * 10) + i) % 2 ? 0.6 : 1.05),
  });
  m.turned([[0.6, 0.66], [0.3, 0.82], [0, 0.86]], 8, { color: shade(full ? STRAW : GRAIN, 0.85) });
  if (full) drawEars(m, 16, 0.62, 0.7, 1.3, 0.35);
}

/** A sickle. The fist is at `hand`, the handle goes along `dir`, and the blade bends back to the side of `edge`. */
function drawSickle(m: Model, hand: V3, dir: V3, edge: V3, cols: number): void {
  const y = dir.clone().normalize();
  const x = edge.clone().addScaledVector(y, -edge.dot(y)).normalize();
  const basis = new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)).setPosition(hand);
  m.within(basis, () => {
    m.take(WOOD);
    m.limb([v3(0, -0.2, 0), v3(0, 0.3, 0)], [0.05, 0.042], 5, DARK_WOOD, true);
    // The blade is a crescent: broad in the middle, and pointed at its end.
    const steel: RGB = [0.8, 0.81, 0.84];
    m.grid(cols, 4, (i, j, o) => {
      const t = i / cols;
      const a = lerp(Math.PI * 1.02, -0.75, t);
      const wide = i === cols ? 0 : 0.05 + 0.19 * Math.sin(Math.PI * t) ** 0.8;
      const r = 0.5 - (j % 4 === 0 ? 0 : j === 2 ? wide : 0.05);
      o.x = 0.5 + Math.cos(a) * r;
      o.y = 0.42 + Math.sin(a) * r * 1.1;
      o.z = j === 1 ? 0.022 : j === 3 ? -0.022 : 0;
      [o.r, o.g, o.b] = shade(steel, j === 2 ? 1.2 : 0.62);
    }, { closed: true });
    m.take(WHITE);
  });
}

/** The pipe for the grain, full of holes, "so that the fire reaches all of it". It lies along X round the origin. Menachos 10:4. */
function drawAvuv(m: Model): void {
  const [half, r] = [1.75, 0.42];
  m.inMetal(() => {
    m.within(new THREE.Matrix4().makeRotationZ(Math.PI / 2), () => {
      m.turned([[r * 0.8, -half + 0.05], [r, -half], [r + 0.05, -half + 0.03], [r + 0.05, -half + 0.16], [r, -half + 0.18], [r, half - 0.18], [r + 0.05, half - 0.16], [r + 0.05, half - 0.03], [r, half], [r * 0.8, half - 0.05]],
        12, { color: (i) => shade(BRONZE, i === 0 || i === 9 ? 0.4 : 1) });
    });
    for (const s of [-1, 1]) m.limb([v3(s * half, 0, 0), v3(s * (half + 0.5), 0, 0)], [0.05], 6, IRON, true);
  });
  m.take(WHITE);
  const hole = linear(0x1c0a04);
  for (const i of range(9)) for (const k of range(10)) {
    const a = ((k + (i % 2) * 0.5) / 10) * TAU;
    const x = (i / 8 - 0.5) * 2.7;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (dx: number, t: number): V3 => v3(x + dx, c * (r + 0.006) - s * t, s * (r + 0.006) + c * t);
    m.sheet(at(-0.065, 0), at(0, -0.05), at(0.065, 0), at(0, 0.05), v3(0, c, s), hole);
  }
  // The handle, and some grain in the mouth of the pipe.
  m.limb([v3(-half - 0.45, 0, 0), v3(-half - 0.45, 0.42, 0), v3(-half - 1.1, 0.42, 0)], [0.05], 5, WOOD, true);
  m.within(new THREE.Matrix4().makeRotationZ(Math.PI / 2), () => m.turned([[r * 0.8, -half + 0.06], [0, -half + 0.02]], 10, { color: GRAIN }));
}

/** One round sieve, flat on the plane of X and Y, with its mesh towards -Z. `fine` goes from the first sieve to the last. */
function drawSieve(m: Model, radius: number, fine: number, sides: number): void {
  const rim = blend(linear(0x7b4d2a), linear(0xb88a55), fine);
  m.within(frame(0, 0, 0, 0, -Math.PI / 2), () => {
    m.turned([[radius, 0.1], [radius + 0.05, 0.1], [radius + 0.05, -0.1], [radius, -0.1]], sides, { color: rim });
    m.turned([[radius, 0.02], [0, 0.03]], sides, { color: blend(linear(0x8a7248), linear(0xe9dec4), fine) });
  });
}

/** An open sack. Its mouth is rolled back over a heap of flour or of grain. */
function drawSack(m: Model, fill: RGB): void {
  const jute = linear(0xa98d5f);
  m.turned([[0.42, 0], [0.56, 0.2], [0.54, 0.75], [0.46, 1.02], [0.54, 1.08], [0.52, 0.98]], 10, { color: (i, a) => shade(jute, (i === 0 ? 0.6 : 0.95) * (0.88 + 0.14 * Math.sin(a * 3 + i))), ripple: (i, a) => 1 + 0.06 * Math.sin(a * 3 + i * 1.3) });
  m.turned([[0.48, 1], [0.26, 1.16], [0, 1.22]], 10, { color: fill });
}

/** A seller's table with bowls of parched grain, flour and flat matzos. It is five amos long. */
function marketTable(kit: Kit): THREE.BufferGeometry {
  return kit.shape('table of new grain', () => model((m) => {
    const oak = linear(0x8b5d38);
    m.box(0, 1.5, 0, 5, 0.12, 1.5, oak, 'Y');
    for (const s of [-1, 1]) for (const d of [-1, 1]) m.box(s * 2.2, 0.5, d * 0.55, 0.16, 2, 0.16, oak, 'yY');
    m.box(0, 1.57, 0, 5.06, 0.03, 1.56, linear(0xb5552f), 'y');
    for (const [k, x] of [-1.8, -0.62].entries()) {
      m.within(frame(x, 1.58, 0.1), () => {
        m.turned([[0.26, 0], [0.48, 0.2], [0.52, 0.28], [0.44, 0.24]], 10, { color: linear(k ? 0x9b5a37 : 0xc7b48c) });
        m.turned([[0.46, 0.24], [0.24, 0.42], [0, 0.5]], 10, { color: k ? FLOUR : GRAIN });
      });
    }
    for (const k of range(5)) m.within(frame(1.3 + (k % 2) * 0.07, 1.6 + k * 0.055, 0.05 * (k % 3), k), () => m.turned([[0, 0.05], [0.42, 0.045], [0.45, 0.02], [0.4, 0]], 10, {
      color: (i, a) => shade(linear(0xe2bd7c), 0.86 + 0.16 * Math.sin(a * 3 + k * 2 + i)),
    }));
    m.turned([[0.14, 1.58], [0.17, 1.74], [0.15, 1.9], [0.12, 1.8]], 8, { color: WOOD });
  }));
}

function buildOmer(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const tent = isTent(era);
  const pieces: Piece[] = [];
  const land = tent ? 'mishkan_courtyard_pillars' : 'har_habayis';
  const court = tent ? 'mishkan_courtyard_pillars' : 'azarah';
  const level = (x: number, z: number): number => (tent ? site.field[1] : groundAt(x, z));
  const [fx, , fz] = site.field;
  const [mx, , mz] = site.market;

  // --- The barley ------------------------------------------------------------------------
  {
    // The reapers have cut a bay into the field from the west. The people stand behind the next strip.
    const reaped = (x: number, z: number): boolean => {
      const [dx, dz] = [x - fx, z - fz];
      return tent ? dx < 2 && Math.abs(dz - 0.5) < 5 || dx > 4.2
        : (dx < 2.2 && dz > -6.5 - dx * 0.2 && dz < 8.5 + dx * 0.2) || (dx > 4.4 && dx < 31 && dz > -22 && dz < 23);
    };
    const sown = sow(51, tent ? [fx - 7, fx + 6, fz - 8, fz + 9] : [fx - 15, fx + 34, fz - 25, fz + 25], tent ? 1.25 : 1.75, level, reaped);
    // By day the market stands beside another field.
    const trodden = (x: number, z: number): boolean => Math.abs(z - mz) < 8.5 && x > mx - 7.5;
    if (!tent) sown.push(...sow(53, [mx - 20, mx + 6, mz - 19, mz + 18], 2.1, level, trodden));
    pieces.push(piece(['omer_field'], [kit.many('barley', land, kit.shape('barley', barleyShape), sown, { material: kit.card, shadow: false })]));
  }

  // --- The reapers ---------------------------------------------------------------------------
  {
    const worker: Garb = { robe: linear(0xbfa87c), sash: CRIMSON, hat: 'turban', hatTint: LINEN, hair: DARK_HAIR, sleeve: 0.13, feet: true };
    const asking = kit.figure('reaper who asks', 'close', worker, {
      right: [-0.72, 3.74, 0.42], left: [0.72, 2.5, 0.82], elbows: { right: [-1, 0, -0.2], left: [1, -0.8, 0] }, palms: { right: [0.6, 0, 0.8], left: [0, 1, 0.2] }, curl: 1.15, nod: -0.16, turn: 0.15,
    }, (m, { right }) => { drawSickle(m, right, v3(-0.22, 1, 0.1), v3(1, 0, 0.35), 12); });
    const cutting = kit.figure('reaper who cuts', 'close', { ...worker, robe: linear(0x8d7a5e), sash: LEATHER }, {
      right: [-0.28, 1.32, 1.22], left: [0.22, 1.72, 1.36], lean: 0.72, nod: 0.12,
    }, (m, { right }) => { drawSickle(m, right, v3(0.7, 0.1, 0.72), v3(-0.35, 0, 1), 9); });
    const carrying = kit.figure('reaper with the basket', 'close', { ...worker, robe: linear(0xa98f86), sash: BLUE }, {
      right: [-0.56, 1.86, 0.62], left: [0.56, 1.86, 0.62], elbows: { right: [-1, -0.6, -0.4], left: [1, -0.6, -0.4] }, nod: -0.08,
    }, (m) => {
      m.within(frame(0, 1.42, 1.02, 0, 0.08, 0, 0.86), () => drawBarleyBasket(m));
      drawSickle(m, v3(-0.47, 1.9, 0.12), v3(0, -1, 0.1), v3(0, 0, 1), 7);
    });
    const bunch = kit.shape('standing bunch of barley', () => model(drawStandingBunch));
    const basket = kit.shape('basket of barley', () => model((m) => drawBarleyBasket(m)));
    const stubble = kit.shape(`stubble:${tent}`, () => model((m) => {
      scatter(57, tent ? 60 : 100, tent ? [-7, 1.8, -4.6, 5.4] : [-11, 2, -6.4, 8.4], 0.6).forEach(([x, z], i) => {
        for (const k of range(3)) {
          const a = i * 1.3 + k * 2.1;
          m.limb([v3(x + Math.sin(a) * 0.13, 0, z + Math.cos(a) * 0.13), v3(x + Math.sin(a) * 0.2, 0.34 + 0.16 * ((i * 0.618 + k * 0.4) % 1), z + Math.cos(a) * 0.2)], [0.055, 0], 3, (n) => shade(STRAW, n ? 1 : 0.5));
        }
      });
    }));
    const at = (dx: number, dz: number, up = 0): Vec3 => [fx + dx, level(fx + dx, fz + dz) + up, fz + dz];
    const answering = kit.figure('one who answers', 'mid', { ...MAN, hair: BROWN_HAIR }, {
      right: [-0.66, 3.5, 0.62], left: [0.62, 3.42, 0.66], elbows: { right: [-1, -0.2, 0], left: [1, -0.2, 0] }, nod: -0.2,
    });
    const bearer = (tier: Tier): THREE.BufferGeometry => kit.figure('man with a torch', tier, MAN, { right: [-0.52, 3.14, 0.62], left: [0.28, 2.02, 0.6], nod: -0.08 }, (m, { right }) => [drawTorch(m, right, v3(-0.1, 1, 0.1), tier)]);
    const parts: Part[] = [
      { shape: asking, at: at(-1.9, -0.9), turn: heading(-0.82, 0.57) }, { shape: carrying, at: at(-0.4, 2.1), turn: heading(-0.95, -0.2) },
      { shape: stubble, at: at(0, 0, 0.02) }, { shape: basket, at: at(-3.1, 0.6), turn: 0.4 }, { shape: basket, at: at(-0.6, 4.4), turn: 1.6 },
      ...([[2.6, -5], [2.9, -3.1], [2.7, -1.2], [3.1, 0.7], [2.8, 2.6], [1.6, 5.9], [3, 4.6], [2.5, 7.6]] as const).map(([dx, dz], i) => ({ shape: bunch, at: at(dx, dz), turn: i * 1.9, size: 0.92 + (i % 3) * 0.07 })),
    ];
    const torches: { at: V3; from: Spot }[] = [];
    const stand = (shape: THREE.BufferGeometry, dx: number, dz: number, i: number): void => {
      const spot: Part = { shape, at: at(dx, dz), turn: heading(-1.6 - dx, 0.6 - dz) + Math.sin(i * 2.7) * 0.2, color: dyeOf(i), size: 0.94 + ((i * 0.618) % 1) * 0.09 };
      parts.push(spot);
      for (const tip of tipsOf(shape) ?? []) torches.push({ at: tip.clone().applyMatrix4(spotMatrix(spot)), from: spot });
    };
    // The people of the towns. Some hold torches, and some stand near the camera at the sides.
    const bearers = tent ? [[4.9, -4.2], [5.2, 2.6], [-3.4, 6.4]] : [[5.3, -5.8], [5.6, 0.4], [5.2, 6.6], [-2.6, 7.8], [-3.6, -6.4]];
    bearers.forEach(([dx, dz], i) => stand(bearer(dx! < 4 ? 'mid' : 'far'), dx!, dz!, i * 5 + 2));
    const loud = tent ? [[-1.6, 6], [5, -0.9]] : [[-0.7, 7.3], [5.1, 3.3], [5.4, -2.7]];
    loud.forEach(([dx, dz], i) => stand(answering, dx!, dz!, i * 4 + 1));
    const front = [...bearers, ...loud];
    const places: Vec3[] = [];
    const fireLine: Spot[] = [];
    const torch = bearer('tiny');
    scatter(59, tent ? 92 : 380, tent ? [7.7, 23, -12, 12] : [6, 29, -20, 21], 1.3,
      (dx, dz) => front.some(([a, b]) => (a! - dx) ** 2 + (b! - dz) ** 2 < 1.6 ** 2)).forEach(([dx, dz], i) => {
      const point = at(dx, dz);
      if (i % 19 || !kit.viewDistance(point)) places.push(point);
      else {
        const spot = { at: point, turn: heading(-dx, -dz), color: dyeOf(i) };
        fireLine.push(spot);
        torches.push({ at: tipsOf(torch)[0]!.clone().applyMatrix4(spotMatrix(spot)), from: spot });
      }
    });
    const cutter = { at: at(0.9, 4.4), turn: heading(0.55, 0.84) };
    const reach = new THREE.Box3().setFromCenterAndSize(v3(...cutter.at).add(v3(0, 2, 0)), v3(6, 5, 6));
    const reaper = kit.many('the reaper who cuts', land, cutting, [cutter], { reach });
    const fire = kit.flames(torches.map(({ at: p }) => ({ at: p, size: 0.62 })), 53);
    const m4 = new THREE.Matrix4();
    pieces.push(piece(['omer_reapers'], [
      kit.still('the reapers and the people', land, parts), reaper, kit.patches(reaper), fire.mesh,
      kit.many('townspeople with torches', land, torch, fireLine, { shadow: false }),
      ...multitude(kit, land, places, site.field, 'families', 14, 'townspeople', undefined, undefined, townPlace(era)),
    ], {
      lamps: torches.slice(0, 4).map(({ at: p }, i) => ({ at: p.clone().add(v3(0, 0.5, 0)), color: 0xffa050, power: i === 3 ? 22 : 18, seed: i + 2 })),
      update: (t) => {
        // He draws the sickle towards him and bends down again.
        const pull = Math.max(0, Math.sin(t * 1.5 + 0.5)) ** 2;
        reaper.setMatrixAt(0, frameInto(m4, cutter.at[0], cutter.at[1], cutter.at[2], cutter.turn + pull * 0.16, -pull * 0.13));
        reaper.instanceMatrix.needsUpdate = true;
      },
    }));
  }

  // --- Fire, wind and sieves --------------------------------------------------------------------
  {
    const [x, y, z] = site.staves;
    const helper: Garb = { robe: LINEN, sash: BLUE, hat: 'turban', hatTint: LINEN, sleeve: 0.13, feet: true };
    const size = tent ? 0.8 : 1;
    const at = (dx: number, dz: number, up = 0): Vec3 => [x + dx * size, y + up, z + dz * size];
    const turning = kit.figure('one who turns the pipe', 'mid', helper, { right: [-0.2, 1.86, 0.86], left: [0.2, 1.9, 0.86], lean: 0.2, nod: 0.12 });
    const grinding = kit.figure('one who grinds', 'mid', { ...helper, sash: CRIMSON, hair: GREY_HAIR, beard: 0.2 }, { right: [-0.16, 2.42, 0.96], left: [0.4, 2.08, 0.9], lean: 0.16, nod: 0.25 });
    const spreading = kit.figure('one who spreads the grain', 'mid', { ...helper, sash: LEATHER }, { right: [-0.2, 1.72, 0.98], left: [0.2, 2.2, 0.7], lean: 0.34, nod: 0.2 }, (m, { right, left }) => {
      // A wooden rake.
      const d = right.clone().sub(left).normalize();
      const head = right.clone().addScaledVector(d, (right.y - 0.12) / -d.y);
      m.limb([left.clone().addScaledVector(d, -0.5), head], [0.04], 4, WOOD);
      m.box(head.x, 0.12, head.z, 0.9, 0.1, 0.1, WOOD);
    });
    const sifting = kit.figure('one who sifts flour', 'mid', helper, { right: [-0.5, 2.3, 0.82], left: [0.5, 2.3, 0.82], nod: 0.3 }, (m) => {
      m.within(frame(0, 2.28, 1.16, 0, Math.PI / 2), () => drawSieve(m, 0.5, 1, 12));
      m.ball(v3(0.05, 2.28, 1.16), v3(0.34, 0.12, 0.32), FLOUR, 8, 3);
      m.turned([[0.2, 0], [0.22, -0.9], [0.3, -1.75]], 7, { color: FLOUR, ripple: (i, a) => 0.45 + 0.12 * Math.sin(a * 5 + i) });
    });
    const fireplace = kit.shape('fire under the pipe', () => model((m) => {
      for (const k of range(9)) {
        const a = (k / 9) * TAU;
        m.ball(v3(Math.sin(a) * 1.75, 0.12, Math.cos(a) * 0.68), v3(0.3, 0.2, 0.26), shade(linear(0x8d8578), 0.8 + (k % 3) * 0.14), 5, 2);
      }
      for (const k of range(5)) m.limb([v3(-1.2 + k * 0.5, 0.16, -0.42), v3(-0.9 + k * 0.42, 0.34, 0.44)], [0.1], 5, linear(k % 2 ? 0x2a1710 : 0x4a2c1a), true);
      m.inMetal(() => {
        for (const s of [-1, 1]) {
          for (const d of [-1, 1]) m.limb([v3(s * 2, 0, d * 0.5), v3(s * 2, 1.42, d * 0.04)], [0.06, 0.05], 5, IRON);
          m.limb([v3(s * 2, 1.36, -0.14), v3(s * 2, 1.3, 0), v3(s * 2, 1.36, 0.14)], [0.05], 4, IRON);
        }
      });
    }));
    const drying = kit.shape('grain in the wind', () => model((m) => {
      m.grid(3, 12, (i, j, o) => {
        const edge = i === 0 || i === 3 || j === 0 || j === 12;
        o.x = (j / 12 - 0.5) * 4.4;
        o.z = (i / 3 - 0.5) * 2.6;
        o.y = edge ? 0.04 + 0.03 * Math.abs(Math.sin(j * 1.7 + i)) : 0.05;
        [o.r, o.g, o.b] = shade(LINEN, edge ? 0.92 : 1);
      }, { outward: UP });
      const toastedGrain = blend(GRAIN, linear(0xe0b25a), 0.55);
      m.grid(4, 12, (i, j, o) => {
        const a = (j / 12) * TAU;
        const r = i / 4;
        o.x = Math.sin(a) * r * 1.85;
        o.z = Math.cos(a) * r * 0.95;
        o.y = 0.06 + 0.15 * (1 - r ** 2) * (1 + 0.5 * Math.sin(a * 3 + i * 1.7));
        [o.r, o.g, o.b] = shade(toastedGrain, 0.96 + 0.18 * Math.abs(Math.sin(i * 2.3 + j * 1.9)));
      }, { closed: true, outward: UP });
    }));
    const mill = kit.shape('mill for grits', () => model((m) => {
      const stone = linear(0x8f8678);
      m.box(0, 0.72, 0, 1.5, 1.44, 1.3, linear(0xc9bb9c), 'y');
      m.turned([[0.66, 1.44], [0.66, 1.62], [0.58, 1.62]], 14, { color: stone });
      m.turned([[0.56, 1.62], [0.56, 1.86], [0.16, 1.9], [0.1, 1.8], [0, 1.8]], 14, { color: (i) => shade(stone, i > 2 ? 0.4 : 1.12) });
      m.limb([v3(0.34, 1.84, 0.22), v3(0.34, 2.36, 0.22)], [0.045], 5, WOOD, true);
      m.turned([[0.74, 1.45], [0.66, 1.5]], 14, { color: FLOUR });
    }));
    // Twelve sieves hang in three rows, from coarse to fine. The thirteenth is in use.
    const rack = kit.shape('rack of sieves', () => model((m) => {
      for (const s of [-1, 1]) {
        m.limb([v3(s * 1.95, 0, 0), v3(s * 1.95, 4.75, 0)], [0.09, 0.075], 4, WOOD, true);
        m.limb([v3(s * 1.95, 0.05, -0.55), v3(s * 1.95, 0.05, 0.55)], [0.08], 4, WOOD, true);
      }
      for (const [row, h] of [4.6, 3.5, 2.4].entries()) {
        m.limb([v3(-2.1, h, 0), v3(2.1, h, 0)], [0.06], 3, WOOD, true);
        for (const k of range(4)) m.within(frame((1.5 - k) * 0.94, h - 0.54, -0.12), () => drawSieve(m, 0.38, (row * 4 + k) / 12, 8));
      }
    }));
    const bowl = kit.shape('bowl of sifted flour', () => model((m) => {
      m.turned([[0.3, 0], [0.75, 0.42], [0.8, 0.5], [0.66, 0.42]], 12, { color: linear(0xb97d4d) });
      m.turned([[0.7, 0.42], [0.3, 0.6], [0, 0.66]], 10, { color: FLOUR });
    }));
    const fireStand = kit.shape('fire stand', () => {
      let tip = v3(0, 0, 0);
      const g = model((m) => { tip = drawFireStand(m); });
      g.userData.tips = [tip];
      return g;
    });
    const pipe = at(-0.2, 1.6, 1.36);
    const parts: Part[] = [
      { shape: fireplace, at: at(-0.2, 1.6) }, { shape: turning, at: at(-3.75, 1.6), turn: EAST, size: 0.98 },
      { shape: mill, at: at(2.8, -1.5), turn: -0.3 }, { shape: grinding, at: at(3.05, 0.1), turn: NORTH - 0.25 },
      { shape: rack, at: at(1.15, 4.4), turn: 0.04 }, { shape: sifting, at: at(-5.4, 1.9), turn: NORTH + 0.2 }, { shape: bowl, at: at(-5.62, 0.78) },
      { shape: drying, at: at(-3.9, -2.7), turn: -0.08 }, { shape: spreading, at: at(-6.5, -1.7), turn: heading(0.93, -0.36) },
      { shape: kit.shape('basket of barley', () => model((m) => drawBarleyBasket(m))), at: at(0.7, -2.1) },
      { shape: fireStand, at: at(-7.3, 4.8) },
    ];
    const drum = kit.many('the pipe with holes', court, kit.shape('pipe with holes', () => model(drawAvuv)), [{ at: pipe }], {
      reach: new THREE.Box3().setFromCenterAndSize(v3(...pipe), v3(7, 2, 2)),
    });
    const bowlAoMat = kit.own(new THREE.MeshBasicMaterial({
      color: 0x16110d, transparent: true, opacity: 0.36, depthWrite: false, side: THREE.FrontSide,
    }));
    const bowlAoGeo = kit.own(new THREE.CircleGeometry(0.62, 18).rotateX(-Math.PI / 2));
    const bowlAo = new THREE.Mesh(bowlAoGeo, bowlAoMat);
    bowlAo.name = 'flour bowl grounding shadow';
    bowlAo.position.set(...at(-5.62, 0.78, 0.025));
    bowlAo.castShadow = false;
    bowlAo.receiveShadow = false;
    const blaze = (
      [
        [-1.48, 0.18, 0.62, 1.05, 0.32],
        [-1.08, -0.26, 1.18, 1.42, 0.85],
        [-0.56, 0.14, 0.74, 0.96, 0.28],
        [-0.12, -0.18, 1.38, 1.56, 0.95],
        [0.44, 0.28, 0.68, 1.12, 0.35],
        [0.88, -0.12, 1.12, 1.34, 0.78],
        [1.36, 0.16, 0.58, 0.92, 0.24],
      ] as const
    ).map(([dx, dz, h, broad, glow]) => ({ at: v3(...at(dx, 1.6 + dz, 0.28)), size: h * 0.86, broad, glow }));
    const lampTip = v3(...at(-7.3, 4.8)).add(tipsOf(fireStand)[0]!);
    const fires = kit.flames([...blaze, { at: lampTip, size: 0.85 }], 61);
    pieces.push(piece(['omer_parching'], [kit.still('parching, grinding and sifting', court, parts), bowlAo, drum, fires.mesh], {
      // Two Kohanim of the model stand where the barley is parched, and ambient Ulam-step Kohanim stay off the pre-dawn stage.
      hides: era === 'bayis_sheni' ? [
        ...[-1, 1].map((k) => ({ name: `north-${k}`, near: [x + 2 * k, y, z - 3.5] as const })),
        ...[-3.4, -6.5, -9.6].map((bz) => ({ name: 'blessing--1', near: [-50.5, 22, bz] as const })),
        ...[3.4, 6.5, 9.6].map((bz) => ({ name: 'blessing-1', near: [-50.5, 22, bz] as const })),
      ] : undefined,
      lamps: [
        { at: v3(...at(-0.2, 1.1, 1.5)), color: 0xff9242, power: 24, seed: 3 }, { at: lampTip.clone().add(v3(0, 0.6, 0)), color: 0xffa050, power: 20, seed: 6 },
        { at: v3(...at(-1.2, -5.4, 4.8)), color: 0xffb070, power: 13, seed: 8 },
      ],
      update: (t) => {
        // He rocks the pipe, so that the grain rolls in it.
        drum.setMatrixAt(0, frameInto(_frameMatA, pipe[0], pipe[1], pipe[2], 0, 0.5 * Math.sin(t * 1.9)));
        drum.instanceMatrix.needsUpdate = true;
      },
    }));
  }

  // --- The waving -------------------------------------------------------------------------------------
  {
    const [x, y, z] = site.loaves;
    const lamb = kit.shape('lamb:far', () => model((m) => drawLamb(m, 'far')));
    // He stands on the east of the altar and looks to the House, a little to the south.
    const turn = heading(-0.88, 0.47);
    const kohen = { role: 'kohen', source: 'mizbeach_haolah' } as const;
    const men = kit.living([
      // "He moves it out and brings it back, raises it and lowers it." Menachos 5:6, 10:4 (sifted flour with oil & frankincense in vessel).
      { ...kohen, action: 'wave_tenufah', prop: 'omer_vessel', at: [x, y, z], yaw: turn, seed: 51, name: 'the Kohen who waves the Omer', source: 'service_vessels_93' },
      { ...kohen, action: 'stand', prop: 'kuz', at: [x + 2.5, y, z - 0.6], yaw: WEST + 0.35, seed: 52, detail: 0.012, name: 'the Kohen with the oil' },
      { ...kohen, action: 'stand', prop: 'bazich', at: [x + 1.5, y, z - 2.4], yaw: WEST + 0.75, seed: 53, detail: 0.012, name: 'the Kohen with the frankincense' },
      // In the Second Temple the floor steps down to the Duchan 4.4 amos east of the one who waves.
      { ...kohen, action: 'stand', at: [x + 4, y, z + 0.9], yaw: WEST + 0.2, seed: 54, detail: 0.012, name: 'the Kohen with the lamb' },
    ]);
    pieces.push(piece(['omer_waving'], [men.group, kit.still('what is offered with the Omer', 'mizbeach_haolah', [
      { shape: lamb, at: [x + 2.9, y, z + 1.4], turn: WEST + 0.3 },
    ])], {
      // Hide static Duchan trumpeters overlapping the waving scene and choir.
      hides: staticTrumpeters(era, y),
      update: (t) => men.update(t),
    }));
  }

  pieces.push(piece(['omer_waving', 'omer_new_grain', 'omer_parching'],
    congregation(kit, era, site.loaves, tent ? 990 : 580, 55,
      (x, z) => tent && Math.abs(x - site.staves[0]) < 11 && z < -6)));

  // --- The new grain --------------------------------------------------------------------------------------
  {
    const at = (dx: number, dz: number, up = 0): Vec3 => [mx + dx, level(mx + dx, mz + dz) + up, mz + dz];
    const table = marketTable(kit);
    const seller = kit.figure('seller of grain', 'far', { ...MAN, mantle: undefined, robe: 'dye', sash: LEATHER, hatTint: WOOL }, { right: [-0.34, 2.25, 0.84], left: [0.3, 2, 0.8], nod: 0.12, lean: 0.08 }, (m, { right }) => {
      m.ball(right.clone().add(v3(0, 0.1, 0.06)), v3(0.14, 0.07, 0.14), GRAIN, 6, 2);
    });
    const buyer = kit.figure('buyer with a bowl', 'mid', { ...MAN, hair: BROWN_HAIR }, { right: [-0.24, 2.2, 0.8], left: [0.26, 2.2, 0.8], nod: 0.16 }, (m) => {
      m.within(frame(0, 2.1, 0.94), () => {
        m.turned([[0.14, 0], [0.3, 0.16], [0.33, 0.22], [0.27, 0.18]], 9, { color: linear(0x9b5a37) });
        m.turned([[0.28, 0.18], [0, 0.3]], 9, { color: GRAIN });
      });
    });
    const tasting = kit.figure('one who eats new grain', 'mid', { ...MAN, robe: linear(0xd8c9a6), hair: GREY_HAIR, beard: 0.24 }, { right: [-0.13, 2.86, 0.42], left: [0.34, 2.05, 0.66], elbows: { right: [-1, -0.5, 0] }, nod: -0.05 }, (m, { left }) => {
      m.within(frame(left.x, left.y + 0.06, left.z + 0.1, 0, 0.2), () => m.turned([[0, 0.05], [0.4, 0.04], [0.42, 0], [0, 0]], 9, { color: linear(0xe2bd7c) }));
    });
    const sack = kit.shape('sack of flour', () => model((m) => drawSack(m, FLOUR)));
    const grain = kit.shape('sack of grain', () => model((m) => drawSack(m, GRAIN)));
    const bunch = kit.shape('standing bunch of barley', () => model(drawStandingBunch));
    const { man, woman, child, elder } = people(kit, townPlace(era));
    const parts: Part[] = tent ? [
      { shape: table, at: at(-1.2, -0.4), turn: EAST + 0.2 }, { shape: seller, at: at(-2.8, 0), turn: EAST + 0.2, color: dyeOf(3) }, { shape: sack, at: at(0.4, 2.6) }, { shape: grain, at: at(-0.6, 3.3) },
      { shape: buyer, at: at(0.2, -3.9), turn: heading(-0.5, 0.86), color: dyeOf(5) }, { shape: tasting, at: at(-2.6, -4.6), turn: heading(0.7, 0.7), color: dyeOf(1) },
      { shape: woman, at: at(-1.6, 4.6), turn: heading(0.35, -0.93), color: dyeOf(8) }, { shape: child, at: at(-2.5, 3.7), turn: heading(0.5, -0.86), color: dyeOf(2), size: 0.62 },
      ...[[1.6, 4.7], [2.5, 4]].map(([dx, dz], i) => ({ shape: bunch, at: at(dx!, dz!), turn: i * 1.9 })),
    ] : [
      { shape: table, at: at(-0.4, -3), turn: EAST - 0.16 }, { shape: seller, at: at(-2, -2.6), turn: EAST - 0.1, color: dyeOf(3) },
      { shape: table, at: at(-1, 4.2), turn: EAST + 0.22 }, { shape: seller, at: at(-2.6, 3.8), turn: EAST + 0.3, color: dyeOf(7) },
      { shape: sack, at: at(0.3, 0.9) }, { shape: grain, at: at(-0.9, 1.3) }, { shape: sack, at: at(-1.9, 0.5), size: 0.92 },
      // Those who buy stand at the sides, so that the tables stay in view.
      { shape: buyer, at: at(0.8, -6.1), turn: heading(-0.5, 0.86), color: dyeOf(5) }, { shape: tasting, at: at(0.9, 7.2), turn: heading(0.1, -1), color: dyeOf(1) },
      { shape: woman, at: at(1.5, 5.6), turn: WEST - 0.5, color: dyeOf(8) }, { shape: child, at: at(2.1, 4.7), turn: WEST - 0.7, color: dyeOf(2), size: 0.62 },
      { shape: man, at: at(-4.6, -5.6), turn: EAST + 0.6, color: dyeOf(6) }, { shape: woman, at: at(-5.4, -4.6), turn: EAST + 0.4, color: dyeOf(9) },
      { shape: elder, at: at(-6.2, 1.4), turn: EAST, color: dyeOf(11) },
      ...([[-4.4, -8], [-3.2, -8.3], [-3.7, 8.4]] as const).map(([dx, dz], i) => ({ shape: bunch, at: at(dx, dz), turn: i * 1.9 })),
    ];
    pieces.push(piece(['omer_new_grain'], [kit.still('the market of new grain', land, parts)]));
  }
  return pieces;
}

// ---------------------------------------------------------------------------
// Rosh Hashanah
// ---------------------------------------------------------------------------

/** How long the straight horn is, and the way it points from the mouth. */
const STRAIGHT_HORN = { length: 1.78, dir: v3(0, 0.2, 1) };

/**
 * The horn of a wild goat, straight, with the thick ridges of its growth. Gold covers its mouth, but not where
 * the lips touch it. Rosh Hashanah 3:3 and 27a. Returns the middle of its open end.
 */
function drawStraightShofar(m: Model, mouth: V3): V3 {
  const { length, dir } = STRAIGHT_HORN;
  const rows = 34;
  const cols = 10;
  const radius = curve([[0, 0.036], [0.03, 0.026], [0.2, 0.04], [0.5, 0.066], [0.8, 0.096], [1, 0.116]]);
  const pale = linear(0xdec08a);
  const dark = linear(0x7c5b38);
  m.take(WHITE);
  m.within(along(mouth, dir), () => {
    m.grid(rows + 2, cols, (i, j, o) => {
      const inside = i > rows;
      const t = inside ? (i === rows + 1 ? 1 : 0.84) : i / rows;
      const a = ((j % cols) / cols) * TAU;
      // The ridges stand out on the upper side of the horn.
      const ridge = inside || t < 0.3 ? 0 : 0.17 * (i % 2) * (0.55 - 0.45 * Math.cos(a));
      const r = radius(t) * (inside ? (i === rows + 1 ? 0.84 : 0.5) : 1 + ridge);
      o.x = Math.sin(a) * r * 0.84;
      o.y = t * length;
      o.z = Math.cos(a) * r * 1.08;
      [o.r, o.g, o.b] = inside ? shade(dark, 0.45) : shade(blend(pale, dark, smoothstep(t, 0.1, 0.75) * 0.8), i % 2 ? 1.2 : 0.78);
    }, { closed: true });
    m.inMetal(() => {
      m.turned([[0.036, 0.09], [0.054, 0.1], [0.049, 0.13], [0.057, 0.36], [0.067, 0.38], [0.063, 0.41], [0.044, 0.42]], cols, { color: GOLD });
    });
  });
  return mouth.clone().addScaledVector(dir.clone().normalize(), length);
}

function buildRoshHashanah(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const tent = isTent(era);
  const pieces: Piece[] = [];
  const [gx, gy, gz] = site.gateSteps;
  const gate = ({
    mishkan: 'mishkan_courtyard_pillars', shiloh: 'shiloh_stone_walls_curtains', bayis_rishon: 'azarah', bayis_sheni_ezra: 'sheni_ezras_nashim', bayis_sheni: 'sheni_nikanor_fifteen_steps',
    givon: 'mishkan_courtyard_pillars',
    bayis_shlishi: 'inner_gates',
  } as const)[era];

  // --- The shofar between two trumpets ------------------------------------------
  {
    const ramHorn = shittos.mikdashShofar === 'rambam_ram';
    const blower = kit.figure(ramHorn ? 'ram shofar' : 'straight shofar', 'near', { ...KOHEN, hair: GREY_HAIR, beard: 0.22 }, {
      right: [-0.17, 3.07, 0.94], left: [0.15, 3.0, 0.62], nod: -0.1, curl: 1.3, palms: { right: [0.75, 0.65, 0], left: [-0.75, 0.65, 0] },
      elbows: { right: [-1, -0.7, 0], left: [0.9, -0.9, 0] },
    }, (m, { mouth }) => {
      if (ramHorn) {
        drawShofar(m);
        return [HORN.getPointAt(1)];
      }
      return [drawStraightShofar(m, mouth)];
    });
    // They hold the trumpets slightly raised and well spaced so all three silhouettes read cleanly.
    const raised = v3(0, 0.36, 1);
    const trumpeter = kit.figure('Kohen with a raised trumpet', 'close', KOHEN, {
      right: [-0.09, 3.24, 0.82], left: [0.11, 3.12, 0.54], nod: -0.24,
      elbows: { right: [-0.85, -0.55, -0.1], left: [0.85, -0.65, -0.15] },
    }, (m, { mouth }) => {
      drawTrumpet(m, mouth, raised, 'close', 1.5);
      return [mouth.clone().addScaledVector(raised.clone().normalize(), 1.5)];
    });
    const men: Part[] = [{ shape: blower, at: [gx + 0.55, gy, gz], turn: EAST }];
    for (const s of [-1, 1]) men.push({ shape: trumpeter, at: [gx - 0.35, gy, gz + s * 3.45], turn: EAST + s * 0.06 });
    // The round is nine seconds. All three begin together, the trumpets end after three seconds, and the shofar goes on
    // for three seconds more. The round starts near its end, so that the first picture shows what the Mishnah tells.
    const births = (count: number): number[] => range(count).map((i) => ((9 - 5.2 + i * 0.55) / 9) % 1);
    const trumpetDir = v3(0, 0.22, 1);
    const sound = (i: number, dir: V3, size: number): Pick<Sound, 'from' | 'to'> => {
      const to = dir.clone().normalize().applyAxisAngle(UP, men[i]!.turn!);
      return {
        from: tipsOf(men[i]!.shape)[0]!.clone().applyMatrix4(spotMatrix(men[i]!)).addScaledVector(to, -0.08 * size),
        to,
      };
    };
    const shofarDir = ramHorn ? v3(-0.35, 0.8, 0.45) : STRAIGHT_HORN.dir;
    const rings = soundRings(kit, [
      { ...sound(0, shofarDir, 0.9), births: births(12), color: SHOFAR_SOUND, size: 0.9 },
      ...[1, 2].map((i) => ({ ...sound(i, trumpetDir, 0.68), births: births(6), color: TRUMPET_SOUND, size: 0.68 })),
    ], 9, 4.5);
    pieces.push(piece(['rh_blowers'], [kit.still('the shofar and two trumpets', 'avodah_chatzotzros', men), rings], {
      hides: era === 'shiloh' ? [-1, 1].map((s) => ({ name: `usher-${s}`, near: [gx, gy, s * 3.6] as const })) : [],
    }));
  }

  // --- The Musaf ------------------------------------------------------------------
  {
    const { altar, loaves } = site;
    const [, y] = loaves;
    const east = altar.center[0] + altar.half;
    const platform = choirPlaces(era, site)[0]![0];
    // The animals stand between the altar and the platform of the Levi'im, and look to the altar.
    const x = (east + platform) / 2;
    const z = loaves[2];
    const k = tent ? 0.8 : era === 'bayis_rishon' || era === 'bayis_shlishi' ? 1 : 0.85;
    const bull = kit.shape('bull', () => model((m) => drawOx(m, linear(0x6b4229), false)));
    const ram = kit.shape('ram', () => model((m) => drawLamb(m, 'near', linear(0xcdbb9b), 'ram')));
    const goat = kit.shape('goat', () => model((m) => drawLamb(m, 'near', linear(0x5a4433), 'goat')));
    const lamb = kit.shape('lamb:far', () => model((m) => drawLamb(m, 'far')));
    const keeper = kit.figure('Kohen with a lamb', 'mid', KOHEN, { right: [-0.3, 1.72, 0.66], left: [0.34, 2.0, 0.6], nod: 0.35, lean: 0.12 });
    const waiting = kit.figure('Kohen at rest', 'mid', KOHEN, { right: [-0.1, 1.95, 0.5], left: [0.12, 2.02, 0.52], nod: 0.12 });
    const leading = kit.figure('Kohen who leads the bull', 'mid', KOHEN, { right: [-0.52, 1.95, -0.1], left: [0.36, 1.9, 0.5], turn: -0.3 }, (m, { right }) => {
      const rope = linear(0xb39a63);
      m.limb([right, right.clone().add(v3(-0.3, 0.06, -0.4)), right.clone().add(v3(-0.72, 0.3, -0.84))], [0.022], 3, rope);
      m.limb([right, right.clone().add(v3(0.02, -0.5, 0.04)), right.clone().add(v3(0.06, -0.8, -0.02))], [0.022], 3, rope);
    });
    const at = (dx: number, dz: number): Vec3 => [x + dx * k, y, z + dz];
    const parts: Part[] = [
      ...choirParts(kit, era, site),
      { shape: bull, at: at(0.2, -4.6), turn: WEST }, { shape: leading, at: [x + 0.2 * k - 4.2, y, z - 3.6], turn: WEST + 0.1 },
      { shape: ram, at: at(3.2, -1.5), turn: WEST + 0.12, size: 1.36 }, { shape: goat, at: at(-2.4, -1.4), turn: WEST - 0.1, size: 1.24 },
      { shape: waiting, at: at(0.7, -2.3), turn: WEST + 0.5 }, { shape: waiting, at: at(5, -2.4), turn: WEST },
    ];
    for (const [i, [dx, dz]] of ([[-2.9, 1], [-1.2, 0.5], [0.5, 0.9], [2.2, 0.6], [-2.1, 2.7], [-0.3, 2.5], [1.5, 2.6]] as const).entries()) {
      parts.push({ shape: lamb, at: at(dx, dz), turn: WEST + Math.sin(i * 2.1) * 0.3, size: 0.94 + (i % 3) * 0.05 });
    }
    parts.push({ shape: keeper, at: at(-4.4, 2.2), turn: EAST - 0.1 }, { shape: keeper, at: at(3.9, 1.9), turn: WEST - 0.1 });
    // Static trumpeters stand where the animals go in built eras; in Mishkan/Shiloh embers & ramp-0 stand beside the altar.
    pieces.push(piece(['rh_musaf'], [kit.still('the Musaf of Rosh Hashanah', 'mizbeach_haolah', parts)], {
      hides: [
        ...staticTrumpeters(era, y),
        ...(tent ? [
          { name: 'embers', near: [altar.center[0] + 6.9, y, altar.center[2] - 1.6] as const },
          { name: 'ramp-0', near: [altar.center[0] - 0.15, 2, altar.center[2] + 6.4] as const },
        ] : []),
      ],
    }));
  }

  // --- The people ------------------------------------------------------------------
  {
    const places = fill(tent ? camp : outerCourt(era), 83, tent ? 164 : era === 'bayis_shlishi' ? 1780 : 1480, 1.52,
      (x, z) => Math.abs(x - gx) < 9 && Math.abs(z - gz) < 6);
    if (!tent) places.push(...fill(innerCourt(era), 84, 145, 1.5));
    pieces.push(piece(['rh_people', 'rh_blowers', 'rh_musaf'], multitude(kit, gate, places, site.gateSteps, 'men', 64)));
  }
  return pieces;
}

// ---------------------------------------------------------------------------
// Chanukas HaBayis
// ---------------------------------------------------------------------------

/** A light ox for teams and herds, on the measures of `drawOx`. Its coat takes the colour of the copy. It looks to +Z. */
function drawFarOx(m: Model): void {
  const up = EAST;
  const hide = m.take('dye');
  const coat = (k: number) => (_: number, a: number, o: Corner): void => { [o.r, o.g, o.b] = shade(hide, k * lerp(0.56, 1.06, 0.5 + 0.5 * Math.cos(a))); };
  m.loft([
    { y: 2.16, z: -2.1, w: 0.2, d: 0.34, pitch: up }, { y: 1.97, z: -1.5, w: 0.6, d: 0.77, pitch: up }, { y: 1.88, z: 0.1, w: 0.66, d: 0.82, pitch: up },
    { y: 2.02, z: 1.2, w: 0.47, d: 0.84, pitch: up }, { y: 2.56, z: 2.24, w: 0.2, d: 0.32, pitch: up * 0.76 },
  ], 7, coat(1));
  for (const s of [-1, 1]) for (const hind of [false, true]) {
    const z = (hind ? -1.62 : 1.02) + (hind ? -s : s) * 0.14;
    m.limb([v3(s * 0.36, 1.7, hind ? -1.6 : 1.02), v3(s * 0.36, 0.84, z), v3(s * 0.36, 0, z + 0.08)], [0.3, 0.135, 0.13], 4, (i) => (i === 2 ? linear(0x2a1d14) : shade(hide, 0.8)));
  }
  m.limb([v3(0, 2.4, -2.1), v3(0, 1.6, -2.36), v3(0.04, 0.7, -2.33)], [0.07, 0.05, 0.08], 3, (i) => (i === 2 ? linear(0x33231a) : shade(hide, 0.85)));
  m.within(frame(0, 2.74, 2.28, 0, 0.62), () => {
    m.loft([
      { y: 0.02, z: -0.12, w: 0.2, d: 0.22, pitch: up }, { y: 0, z: 0.2, w: 0.235, d: 0.26, pitch: up }, { y: -0.07, z: 0.74, w: 0.16, d: 0.165, pitch: up },
      { y: -0.08, z: 0.98, w: 0.09, d: 0.1, pitch: up }, { y: -0.08, z: 0.99, w: 0, pitch: up },
    ], 6, (i, a, o) => { coat(i > 2 ? 0.45 : 1)(i, a, o); });
    m.take(WHITE);
    for (const s of [-1, 1]) m.limb([v3(s * 0.15, 0.17, -0.06), v3(s * 0.5, 0.36, -0.02), v3(s * 0.54, 0.74, 0.12)], [0.085, 0.06, 0.012], 3, (i) => shade(linear(0xcabb9a), 1 - i * 0.12));
  });
}

/** Where the two oxen of a wagon go, in its own space. */
const TEAM = [-1.08, 1.08].map((x) => v3(x, 0, 6.4));

/** "Covered wagons", and two oxen for each. Bamidbar 7:3. The wagon goes to +Z, and its yoke lies on the necks of its team. */
function drawWagon(m: Model): void {
  const oak = linear(0x8f6a42);
  const dark = linear(0x5b3d25);
  m.take(WHITE);
  m.box(0, 1.5, 0, 2.9, 0.26, 5, oak, 'Y');
  for (const s of [-1, 1]) {
    m.box(s * 1.42, 1.98, 0, 0.1, 0.72, 5.1, shade(oak, 0.92), 'y');
    for (const z of [-1.5, 1.5]) m.within(frame(s * 1.78, 0.98, z).multiply(new THREE.Matrix4().makeRotationZ(EAST)), () => {
      // A wheel of planks, with a rim and the end of the axle.
      m.turned([[0, -0.2], [0.17, -0.2], [0.17, -0.07], [0.98, -0.07], [0.98, 0.07], [0.17, 0.07], [0.17, 0.2], [0, 0.2]], 10, {
        color: (i, a) => shade(i > 2 && i < 5 ? dark : oak, 0.82 + 0.16 * Math.sin(a * 5 + i)),
      });
    });
  }
  for (const z of [-1.5, 1.5]) m.limb([v3(-1.7, 0.98, z), v3(1.7, 0.98, z)], [0.1], 4, dark);
  m.limb([v3(0, 1.4, 2.4), v3(0, 2.72, 7.9)], [0.1, 0.075], 4, dark);
  m.limb([v3(-1.7, 2.86, 7.95), v3(1.7, 2.86, 7.95)], [0.095], 5, dark, true);
  // The cover lies on hoops and sinks a little between them. It hangs down at both ends.
  const cloth = m.take('dye');
  const arch = (j: number, k: number): readonly [number, number] => [-Math.cos((j / 10) * Math.PI) * 1.56 * k, 2.26 + Math.sin((j / 10) * Math.PI) * 1.86 * k];
  m.grid(8, 10, (i, j, o) => {
    const hoop = i % 2 ? 0.955 : 1;
    [o.x, o.y] = arch(j, hoop);
    o.z = lerp(-2.66, 2.66, i / 8);
    [o.r, o.g, o.b] = shade(cloth, i % 2 ? 0.86 : 1.06);
  }, { outward: UP });
  for (const s of [-1, 1]) m.grid(1, 10, (i, j, o) => {
    [o.x, o.y] = arch(j, 0.985);
    if (!i) o.y = 2.0;
    o.z = s * (2.62 - (j % 2) * 0.07);
    [o.r, o.g, o.b] = shade(cloth, (j % 2 ? 0.66 : 0.92));
  }, { outward: v3(0, 0, s) });
  m.take(WHITE);
}

/** The poles of the Aron lie on the shoulders at this height, this far from its middle. */
const POLES = { y: 2.93, x: 1.36, half: 3.7 };

/**
 * The Aron under its cover of pure blue, on its two poles. Bamidbar 4:5-6. The poles go along its breadth, which is
 * one amah and a half, so that two men have room between them. Menachos 98b. It goes to +Z.
 */
function drawCoveredAron(m: Model): void {
  m.inMetal(() => {
    for (const s of [-1, 1]) m.limb([v3(s * POLES.x, POLES.y, -POLES.half), v3(s * POLES.x, POLES.y, POLES.half)], [0.085], 7, GOLD, true);
  });
  const blue = m.take(linear(0x2450a0));
  // Half breadth, half depth and height of each row of the cloth. It lies over the two Cheruvim and falls to a hem.
  const rows: readonly (readonly [y: number, w: number, d: number])[] = [
    [-1.12, 1.47, 1.02], [-1.0, 1.46, 1.01], [-0.98, 1.46, 1.01], [-0.3, 1.39, 0.92], [0.42, 1.33, 0.85], [0.6, 1.22, 0.74], [0.86, 1.04, 0.5], [1.38, 0.94, 0.38], [1.6, 0.76, 0.22], [1.66, 0, 0],
  ];
  const cols = 32;
  m.grid(rows.length - 1, cols, (i, j, o) => {
    const [y, w, d] = rows[i]!;
    const a = ((j % cols) / cols) * TAU;
    // A rectangle with round corners.
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const k = (Math.abs(s) ** 5 + Math.abs(c) ** 5) ** (-1 / 5);
    const low = clamp((0.42 - y) / 1.5, 0, 1);
    const fold = 1 + low * 0.055 * Math.cos(j * 2.36 + Math.sin(j * 1.3));
    o.x = s * k * w * fold;
    o.y = POLES.y + y + low * 0.04 * Math.sin(j * 1.9) - (y > 1.2 ? 0.16 * (1 - Math.abs(s) ** 0.7) : 0);
    o.z = c * k * d * fold;
    [o.r, o.g, o.b] = shade(i < 2 ? GOLD : blue, (i < 2 ? 0.8 : 1) * (1 + low * 0.42 * Math.cos(j * 2.36 + Math.sin(j * 1.3))));
  }, { closed: true });
  m.take(WHITE);
}

/**
 * The Aron with the four who carry it. "They carry it face to face, with their backs to the outside and their faces to
 * the inside." Rambam, Klei HaMikdash 2:13. So the two in front walk backwards.
 */
function aronParts(kit: Kit, garb: Garb, who: string): Part[] {
  const bearer = (s: number): THREE.BufferGeometry => kit.figure(`bearer of the Aron ${who} ${s}`, 'close', { ...garb, beard: s > 0 ? 0.22 : 0.16, hair: s > 0 ? GREY_HAIR : BROWN_HAIR }, s > 0
    ? { left: [0.36, 2.98, 0.62], right: [-0.2, 2.02, 0.6], nod: 0.14, turn: -0.12, elbows: { left: [1, -0.5, -0.1] } }
    : { right: [-0.36, 2.98, 0.62], left: [0.2, 2.02, 0.6], nod: 0.14, turn: 0.12, elbows: { right: [-1, -0.5, -0.1] } });
  const x = POLES.x - 0.31;
  return [
    { shape: kit.shape('Aron under its cloth', () => model(drawCoveredAron)), at: [0, 0, 0] },
    ...[-1, 1].flatMap((s): Part[] => [{ shape: bearer(s), at: [s * x, 0, -2.72] }, { shape: bearer(-s), at: [s * x, 0, 2.72], turn: Math.PI }]),
  ];
}

// --- The cloud ----------------------------------------------------------------

/** One soft puff of a cloud. It goes along `drift` while it grows and fades, and then it begins again. */
interface Puff {
  at: V3;
  /** Half its breadth, when half of its way is done. */
  size: number;
  drift: V3;
  /** Golden light from within. */
  glow: number;
}

/** A cloud in one draw call. Each puff is a card that turns to the eye, with the light of a round body. `pace` is 1 / the life of a puff. */
function createCloudMaterial({ uTime }: Clock, sky: Kit['sky'], pace: number, albedo: RGB, thick: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    name: 'festival-cloud',
    side: THREE.DoubleSide,
    uniforms: { uTime, ...sky, uLook: { value: new THREE.Vector2(pace, thick) }, uAlbedo: { value: new THREE.Color(...albedo) } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uLook;
      // The way of the puff and its place in the round; its size and its glow.
      attribute vec4 aDrift;
      attribute vec2 aPuff;
      varying vec2 vPlace;
      varying vec3 vPuff, vRight, vUp, vEye;
      ${GLSL_BILLBOARD}
      void main() {
        float age = fract(uTime * uLook.x + aDrift.w);
        float scale = length(modelMatrix[1].xyz);
        vec3 centre = (modelMatrix * vec4(instanceMatrix[3].xyz + aDrift.xyz * age, 1.0)).xyz;
        float size = aPuff.x * scale * (0.74 + 0.52 * age);
        tbBillboard(cameraPosition - centre, vEye, vRight);
        vUp = cross(vEye, vRight);
        vPlace = position.xy;
        vPuff = vec3(age, aDrift.w, aPuff.y);
        vec3 p = centre + (vRight * position.x + vUp * position.y) * size;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        // The depth is that of the near side of the body, so that a wall behind its middle does not cut a straight line in it.
        vec4 front = projectionMatrix * viewMatrix * vec4(p + vEye * size * 0.4, 1.0);
        if (front.w > 0.1) gl_Position.z = front.z / front.w * gl_Position.w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uLook;
      uniform vec3 uSunDirection, uSunRadiance, uAmbient, uAlbedo;
      varying vec2 vPlace;
      varying vec3 vPuff, vRight, vUp, vEye;
      ${GLSL_NOISE}
      void main() {
        float r = length(vPlace);
        if (r > 1.0) discard;
        float seed = vPuff.y * 91.7;
        vec2 q = vPlace * 1.55 + seed;
        float slow = uTime * 0.045;
        float n = tbFbm2(q + vec2(slow, -slow * 1.6)) - 0.5;
        float fine = tbFbm2(q * 2.7 - vec2(slow * 2.0, slow) + n) - 0.5;
        float body = 1.0 - r * r;
        float cover = smoothstep(0.16, 0.86, body + n * 1.25 + fine * 0.5 * (1.2 - body));
        float life = smoothstep(0.0, 0.24, vPuff.x) * (1.0 - smoothstep(0.58, 1.0, vPuff.x));
        float alpha = cover * life * uLook.y * (1.0 - smoothstep(0.86, 1.0, r));
        // A round body with lumps: the same noise bends its normal.
        vec2 bend = vPlace * 0.95 + vec2(n, fine) * 1.3;
        vec3 normal = normalize(vRight * bend.x + vUp * bend.y + vEye * (0.35 + 0.65 * body));
        float wrap = clamp(dot(normal, uSunDirection) * 0.6 + 0.4, 0.0, 1.0);
        vec3 light = uAmbient * (0.72 + 0.28 * normal.y) + uSunRadiance * 0.30 * wrap;
        vec3 color = uAlbedo * light * (0.86 + fine * 0.5);
        color += vec3(1.0, 0.69, 0.30) * vPuff.z * (0.35 + 1.2 * max(n + 0.35, 0.0)) * body;
        gl_FragColor = vec4(color * alpha, alpha);
        ${LIGHT_OUTPUT}
      }`,
  });
}

function cloud(kit: Kit, name: string, source: string, puffs: readonly Puff[], { pace, albedo = WHITE, thick = 0.8 }: { pace: number; albedo?: RGB; thick?: number }): THREE.InstancedMesh {
  const card = kit.own(new THREE.PlaneGeometry(2, 2));
  const drift = new Float32Array(puffs.length * 4);
  const look = new Float32Array(puffs.length * 2);
  const mesh = kit.own(new THREE.InstancedMesh(card, kit.own(createCloudMaterial(kit.clock, kit.sky, pace, albedo, thick)), puffs.length));
  const reach = new THREE.Box3();
  puffs.forEach((puff, i) => {
    // Golden ratio steps spread the puffs evenly over the round.
    drift.set([...puff.drift.toArray(), (i * 0.618034) % 1], i * 4);
    look.set([puff.size, puff.glow], i * 2);
    mesh.setMatrixAt(i, scratch.matrix.makeTranslation(puff.at.x, puff.at.y, puff.at.z));
    const room = v3(1.3, 1.3, 1.3).multiplyScalar(puff.size);
    for (const p of [puff.at, puff.at.clone().add(puff.drift)]) reach.union(new THREE.Box3(p.clone().sub(room), p.clone().add(room)));
  });
  card.setAttribute('aDrift', new THREE.InstancedBufferAttribute(drift, 4));
  card.setAttribute('aPuff', new THREE.InstancedBufferAttribute(look, 2));
  mesh.name = name;
  mesh.renderOrder = 20;
  // The shader moves and turns the cards, so their bounds are set by hand.
  mesh.boundingBox = reach;
  mesh.boundingSphere = reach.getBoundingSphere(new THREE.Sphere());
  return tagSource(mesh, source);
}

// --- Fire from heaven -----------------------------------------------------------

/** A stream of fire along a curve. It goes from the first point to the last. */
interface FireStream {
  way: readonly V3[];
  /** Half its breadth at each share of the way. */
  wide: (t: number) => number;
  /** The share of the way over which it comes into being. */
  rise: number;
  seed: number;
}

/** How much broader the strip is than the fire, so that the glow has room. */
const FIRE_ROOM = 3;

function createFireStreamMaterial({ uTime, uGlow }: Clock): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    name: 'festival-fire-stream',
    side: THREE.DoubleSide,
    uniforms: { uTime, uGlow },
    vertexShader: /* glsl */ `
      // The way the fire goes here; the side of the strip, its half breadth, the length so far and the strength.
      attribute vec3 aWay;
      attribute vec4 aFire;
      attribute float aSeed;
      varying vec4 vFire;
      varying float vSeed;
      void main() {
        vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
        vec3 wDir = mat3(modelMatrix) * aWay;
        wDir = length(wDir) > 1e-4 ? normalize(wDir) : vec3(0.0, 1.0, 0.0);
        vec3 eyeDir = cameraPosition - p;
        eyeDir = length(eyeDir) > 1e-4 ? normalize(eyeDir) : vec3(0.0, 0.0, 1.0);
        vec3 sideRaw = cross(wDir, eyeDir);
        vec3 side = length(sideRaw) > 1e-4 ? normalize(sideRaw) : normalize(cross(wDir, abs(wDir.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
        p += side * aFire.x * aFire.y * ${FIRE_ROOM.toFixed(1)} * length(modelMatrix[1].xyz);
        vFire = aFire;
        vSeed = aSeed;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uGlow;
      varying vec4 vFire;
      varying float vSeed;
      ${GLSL_NOISE}
      void main() {
        float side = vFire.x * ${FIRE_ROOM.toFixed(1)};
        // Places along the stream are measured in its own breadth, and they run with the fire.
        float s = vFire.z - uTime * 1.5;
        float x = side;
        x += (tbNoise2(vec2(s * 0.33, vSeed)) - 0.5) * 0.9;
        x += (tbNoise2(vec2(side * 1.1 + vSeed, s * 0.9)) - 0.5) * 0.85;
        x += (tbNoise2(vec2(side * 2.9 - vSeed, s * 2.1)) - 0.5) * 0.4;
        float inside = 1.0 - abs(x);
        float tongues = tbNoise2(vec2(side * 1.6 + vSeed * 2.0, s * 0.55));
        float body = smoothstep(0.0, 0.55, inside) * smoothstep(0.0, 0.35, vFire.w - 0.32 * tongues);
        float heat = clamp(inside * 1.05 + 0.25 * (tongues - 0.5), 0.0, 1.0) * vFire.w;
        vec3 light = mix(vec3(1.0, 0.12, 0.006), vec3(1.0, 0.29, 0.03), smoothstep(0.02, 0.42, heat));
        light = mix(light, vec3(1.0, 0.60, 0.20), smoothstep(0.36, 0.9, heat));
        light *= body * mix(0.9, 2.5, heat);
        float halo = (exp(-1.5 * side * side) * 0.26 + exp(-1.35 * abs(side)) * 0.12) * (1.0 - smoothstep(1.6, ${FIRE_ROOM.toFixed(1)}, abs(side))) * vFire.w;
        light += vec3(1.0, 0.50, 0.15) * halo * (0.35 + 0.65 * uGlow);
        gl_FragColor = vec4(light, body * 0.78);
        ${LIGHT_OUTPUT}
      }`,
  });
}

/** Streams of fire in one draw call. */
function fireStreams(kit: Kit, name: string, source: string, streams: readonly FireStream[], rows = 40): THREE.Mesh {
  const position: number[] = [];
  const way: number[] = [];
  const fire: number[] = [];
  const seeds: number[] = [];
  const index: number[] = [];
  const reach = new THREE.Box3();
  for (const { way: points, wide, rise, seed } of streams) {
    const line = new THREE.CatmullRomCurve3([...points], false, 'centripetal');
    const length = line.getLength();
    let run = 0;
    for (const i of range(rows + 1)) {
      const t = i / rows;
      const p = line.getPointAt(t);
      const d = line.getTangentAt(t);
      const w = wide(t);
      if (i) run += length / rows / w;
      const base = position.length / 3;
      for (const s of [-1, 1]) {
        position.push(...p.toArray());
        way.push(...d.toArray());
        fire.push(s, w, run, smoothstep(t, 0, rise));
        seeds.push(seed);
      }
      if (i) index.push(base - 2, base - 1, base, base - 1, base + 1, base);
      reach.union(new THREE.Box3().setFromCenterAndSize(p, v3(2, 2, 2).multiplyScalar(w * FIRE_ROOM)));
    }
  }
  const g = kit.own(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('aWay', new THREE.Float32BufferAttribute(way, 3));
  g.setAttribute('aFire', new THREE.Float32BufferAttribute(fire, 4));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  g.setIndex(index);
  g.boundingBox = reach;
  g.boundingSphere = reach.getBoundingSphere(new THREE.Sphere());
  const mesh = new THREE.Mesh(g, kit.own(createFireStreamMaterial(kit.clock)));
  mesh.name = name;
  mesh.renderOrder = 21;
  return tagSource(mesh, source);
}

// --- The herds ------------------------------------------------------------------

const HIDES = [0x6b4229, 0x8a5a35, 0x3f2c20, 0xb08a5e, 0x9c7a55, 0x7a4a2c].map(linear);

/** Light animals for herds. The coat of an ox is the colour of the copy. */
const herd = (kit: Kit): Record<'ox' | 'ram' | 'goat' | 'lamb', THREE.BufferGeometry> => ({
  ox: kit.shape('ox:far', () => model(drawFarOx)),
  ram: kit.shape('ram:far', () => model((m) => drawLamb(m, 'far', linear(0xcdbb9b), 'ram'))),
  goat: kit.shape('goat:far', () => model((m) => drawLamb(m, 'far', linear(0x5a4433), 'goat'))),
  lamb: kit.shape('lamb:far', () => model((m) => drawLamb(m, 'far'))),
});

function buildChanukasHabayis(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const tent = isTent(era);
  const { elder, woman, child, praying } = people(kit, 'holy');
  const { ox, ram, goat, lamb } = herd(kit);
  const staffElder = elderWithStaff(kit);
  const trumpet = choir(kit).trumpet;
  const court = courtSource(era);
  const pieces: Piece[] = [];

  // --- What they bring ---------------------------------------------------------------
  {
    const [x, y, z] = site.dedication;
    const at = (dx: number, dz: number): Vec3 => [x + dx, y, z + dz];
    const driver = kit.figure('man who leads an ox', 'far', { ...MAN, robe: 'dye', mantle: undefined, sash: LEATHER, hatTint: LINEN }, {
      right: [-0.52, 2.2, 0.3], left: [0.34, 1.95, 0.56], turn: -0.25,
    });
    const vessel = (gold: boolean): THREE.BufferGeometry => kit.figure(`Kohen with a vessel of ${gold ? 'gold' : 'silver'}`, 'mid', KOHEN, {
      right: [-0.34, 2.12, 0.7], left: [0.34, 2.12, 0.7], nod: 0.08,
    }, (m) => {
      m.inMetal(() => m.within(frame(0, 2.02, 0.92), () => {
        if (gold) m.turned([[0.16, 0], [0.2, 0.03], [0.1, 0.1], [0.3, 0.22], [0.46, 0.5], [0.4, 0.46], [0, 0.24]], 12, { color: GOLD });
        else drawJug(m, 'mid', SILVER, 1.35);
      }));
    });

    /** The Aron and those who go with it. They go to the west, slowly. Everything is given in the space of the march, which looks to +Z. */
    const march = (garb: Garb, who: string, others: readonly Part[]): void => {
      const way = 5;
      const parts = [...aronParts(kit, garb, who), ...others];
      const mesh = kit.still('the Aron on its way', 'aron_habris', parts, false);
      mesh.geometry.computeBoundingBox();
      mesh.geometry.boundingBox!.expandByVector(v3(0, 0, way));
      mesh.geometry.boundingSphere = mesh.geometry.boundingBox!.getBoundingSphere(new THREE.Sphere());
      const all = new THREE.Group();
      all.name = 'the march';
      all.rotation.y = WEST;
      all.add(mesh, kit.patchesAt(parts.map(({ at: p }) => toV3(p))), kit.patchesAt([v3(0, 0, 0)], 1.9));
      pieces.push(piece(['dedication_procession'], [all], {
        update: (_, since) => {
          const gone = way * (1 - Math.exp(-since / 14));
          all.position.set(x - gone, y + 0.03 * Math.abs(Math.sin(gone * 2.7)), z);
        },
      }));
    };
    // A single assembly watches the march and the cloud. Keep the animals, the
    // travelling Aron, and the King's route free across the full width of the court.
    const places = fill(tent ? camp : outerCourt(era), 61, tent ? 155 : era === 'bayis_shlishi' ? 2630 : 2010,
      1.4, (_, pz) => Math.abs(pz) < 10);
    pieces.push(piece(['dedication_procession', 'dedication_cloud', 'dedication_singers'],
      multitude(kit, court, places, site.dedication, 'families', 38, 'Israel at the dedication', undefined, ['dedication_procession', 'dedication_cloud', 'dedication_singers'])));

    if (era === 'mishkan') {
      const wagon = kit.shape('covered wagon', () => model(drawWagon));
      const covers = [0x3d5f96, 0x73385a, 0xa2403a, 0xcbb88f, 0x3d5f96, 0xa2403a].map(linear);
      const wagons = range(6).map((i): Spot => ({ at: at(8.5 + (i >> 1) * 12.5, i % 2 ? 4.7 : -4.7), turn: WEST, color: covers[i]! }));
      const oxen = wagons.flatMap((spot, i) => TEAM.map((place, k): Spot => ({
        at: place.clone().applyMatrix4(spotMatrix(spot)).toArray(), turn: WEST + Math.sin(i * 2.3 + k) * 0.03, color: HIDES[(i * 2 + k) % 6]!, size: 0.98 + ((i * 2 + k) % 3) * 0.02,
      })));
      const levi = kit.figure('Levi at rest', 'mid', LEVI, { right: [-0.1, 1.95, 0.5], left: [0.12, 2.02, 0.52], nod: 0.06 });
      const leader = kit.figure('leader who gives out the wagons', 'mid', { robe: LINEN, band: PURPLE, mantle: linear(0x6e4a35), sash: PURPLE, hat: 'turban', beard: 0.3, hair: GREY_HAIR, sleeve: 0.15 }, {
        right: [-0.72, 2.6, 0.72], left: [0.2, 2.02, 0.56], elbows: { right: [-1, -0.4, 0] },
      });
      const parts: Part[] = [{ shape: leader, at: at(-4.6, 0.4), turn: EAST }];
      for (const [i, dz] of [-6.4, -4.2, 3.6, 5.8].entries()) parts.push({ shape: levi, at: at(-5.6 - (i % 2) * 0.7, dz), turn: EAST - dz * 0.03 });
      // "A wagon for two princes, and an ox for each." Each prince walks beside his own ox.
      wagons.forEach((spot, i) => TEAM.forEach((place, k) => parts.push({
        shape: staffElder, at: place.clone().add(v3(k ? 1.75 : -1.75, 0, 1.5)).applyMatrix4(spotMatrix(spot)).toArray(), turn: WEST + Math.sin(i * 3.7 + k * 2) * 0.1, color: dyeOf(i * 2 + k),
      })));
      pieces.push(piece(['dedication_procession'], [
        kit.many('six covered wagons', 'mishkan_kerashim_coverings', wagon, wagons), kit.many('twelve oxen', 'mishkan_courtyard_pillars', ox, oxen),
        kit.still('the twelve princes', 'mishkan_courtyard_pillars', parts),
      ]));
    } else if (era === 'shiloh') {
      march(LEVI, 'Levi', [{ shape: trumpet, at: [-1.4, 0, 7.6] }, { shape: trumpet, at: [1.4, 0, 7.9] }]);
    } else if (era === 'givon') {
      // II Divrei HaYamim 1:3–6. Shlomo comes to the altar. David's tent remains in Jerusalem.
      const king = kit.figure('Shlomo at Givon', 'mid', KING, { right: [-0.5, 2.35, 0.8], left: [0.5, 2.35, 0.8], nod: 0.12 });
      pieces.push(piece(['dedication_procession'], [kit.still('Shlomo and the elders at Givon', 'givon_bamah_gedolah', [
        { shape: king, at: at(6, 0), turn: WEST },
        ...[-1, 1].map((side): Part => ({ shape: staffElder, at: at(9, side * 2.6), turn: WEST })),
      ])]));
    } else if (era === 'bayis_rishon') {
      const king = kit.figure('king before the Aron', 'mid', KING, { right: [-0.5, 2.35, 0.8], left: [0.5, 2.35, 0.8], lean: 0.1, nod: 0.12 });
      march(KOHEN, 'Kohen', [{ shape: trumpet, at: [-1.4, 0, 8.4] }, { shape: trumpet, at: [1.4, 0, 8.8] }]);
      const parts: Part[] = [{ shape: king, at: at(-4.2, -5.2), turn: heading(4, 5) }];
      for (const [i, [dx, dz]] of ([[-7.4, -5.8], [-6, -7.6], [-2.6, -7.4], [-9.4, -4.6]] as const).entries()) parts.push({ shape: staffElder, at: at(dx, dz), turn: heading(1 - dx, -dz), color: dyeOf(i * 2 + 1) });
      // "They offered sheep and cattle that could not be counted."
      for (const [i, [dx, dz]] of ([[-19.6, -2.4], [-18.4, 1.4], [-23.6, -0.6]] as const).entries()) parts.push({ shape: ox, at: at(dx, dz), turn: WEST + Math.sin(i * 2) * 0.1, color: HIDES[i]! });
      for (const [i, [dx, dz]] of ([[-14.6, -3.4], [-15.2, 2.9], [-13.6, 4.2], [-16.4, 4.4], [-14.4, -5]] as const).entries()) parts.push({ shape: lamb, at: at(dx, dz), turn: WEST + Math.sin(i * 2.9) * 0.25 });
      parts.push({ shape: driver, at: at(-16.6, -0.6), turn: WEST, color: dyeOf(4) }, { shape: driver, at: at(-21.6, 2.6), turn: WEST, color: dyeOf(7) });
      pieces.push(piece(['dedication_procession'], [kit.still('the king, the elders, sheep and cattle', court, parts)]));
    } else if (era === 'bayis_sheni_ezra') {
      const parts: Part[] = [];
      for (const [i, [dx, dz]] of ([[-2, 1.5], [-2.6, -1.5], [2.4, 1.6], [1.9, -1.5]] as const).entries()) parts.push({ shape: vessel(i % 3 === 0), at: at(dx, dz), turn: WEST });
      for (const [i, [dx, dz]] of ([[6, 0.2], [-8, -4.8], [-13, -4.4], [-11, -7.8]] as const).entries()) parts.push({ shape: ox, at: at(dx, dz), turn: WEST + Math.sin(i * 2.2) * 0.1, color: HIDES[i + 1]! });
      for (const [i, [dx, dz]] of ([[-7, 2], [-9.2, 3.4], [-8.4, 0.2]] as const).entries()) parts.push({ shape: ram, at: at(dx, dz), turn: WEST + Math.sin(i * 1.7) * 0.2, size: 1.36 });
      for (const [i, [dx, dz]] of ([[-12.4, 3.2], [-14, 1.6], [-13, 0], [-15.4, 3.6], [-11.4, 1.6]] as const).entries()) parts.push({ shape: lamb, at: at(dx, dz), turn: WEST + Math.sin(i * 2.4) * 0.3 });
      // "Twelve goats for all Israel, as the number of the tribes of Israel."
      for (const i of range(12)) parts.push({ shape: goat, at: at(-1.6 + (i % 6) * 1.7 + (i > 5 ? 0.6 : 0), i > 5 ? -6.2 : -4.5), turn: WEST + Math.sin(i * 3.1) * 0.22, size: 1.2 });
      for (const [i, [dx, dz]] of ([[3.6, -2], [-10, -2.9], [-10.8, 4.6], [9.6, -5.4]] as const).entries()) parts.push({ shape: driver, at: at(dx, dz), turn: WEST, color: dyeOf(i * 3) });
      pieces.push(piece(['dedication_procession'], [kit.still('vessels and offerings', 'ezra_foundation_tears_joy', parts)]));
    } else if (era === 'bayis_sheni') {
      const carrying = kit.figure('lamb bearer', 'far', { ...MAN, robe: 'dye', mantle: undefined, sash: LEATHER, hatTint: LINEN }, { right: [-0.24, 2.32, 0.42], left: [0.24, 2.32, 0.42] }, (m) => { drawCarriedLamb(m); });
      const parts: Part[] = [];
      range(10).forEach((i) => {
        const [dx, dz] = [-(i >> 1) * 6.2 + (i % 2) * 0.5, i % 2 ? 1.6 : -1.5];
        parts.push({ shape: ox, at: at(dx, dz), turn: WEST + Math.sin(i * 2.6) * 0.05, color: HIDES[(i * 5 + 2) % 6]! });
        if (i % 2) parts.push({ shape: driver, at: at(dx - 2.4, dz + 1.7), turn: WEST, color: dyeOf(i) });
      });
      for (const [i, [dx, dz]] of ([[4.6, 4.4], [2, 5.4], [6.6, 1.8], [-3.6, 6.4]] as const).entries()) parts.push({ shape: carrying, at: at(dx, dz), turn: WEST + 0.1, color: dyeOf(i * 3 + 2) });
      pieces.push(piece(['dedication_procession'], [kit.still('oxen for the House', 'herod_vs_ezra_renovation', parts)]));
    } else {
      const bull = kit.shape('bull', () => model((m) => drawOx(m, linear(0x6b4229), false)));
      const nearRam = kit.shape('ram', () => model((m) => drawLamb(m, 'near', linear(0xcdbb9b), 'ram')));
      const nearGoat = kit.shape('goat:procession', () => model((m) => drawLamb(m, 'near', linear(0x7c6550), 'goat')));
      const waiting = kit.figure('Kohen at rest', 'mid', KOHEN, { right: [-0.1, 1.95, 0.5], left: [0.12, 2.02, 0.52], nod: 0.12 });
      const keeper = kit.figure('Kohen with a lamb', 'mid', KOHEN, { right: [-0.3, 1.72, 0.66], left: [0.34, 2.0, 0.6], nod: 0.35, lean: 0.12 });
      const bowl = kit.figure('Kohen with a golden bowl', 'mid', KOHEN, { right: [-0.16, 2.25, 0.76], left: [0.4, 1.9, 0.4], nod: 0.12 }, (m, { right }) => {
        m.within(frame(right.x, right.y + 0.1, right.z + 0.08), () => m.inMetal(() => m.turned([[0, -0.36], [0.11, -0.22], [0.25, -0.02], [0.335, 0.12], [0.285, 0.08], [0, -0.1]], 9, { color: GOLD })));
      });
      pieces.push(piece(['dedication_procession'], [kit.still('the offerings of the seven days', 'mizbeach_haolah', [
        { shape: bull, at: at(1.4, -2), turn: WEST + 0.08 }, { shape: waiting, at: at(-2.6, -3.1), turn: EAST + 0.25 }, { shape: bowl, at: at(-3.4, -0.6), turn: EAST - 0.3 },
        { shape: nearGoat, at: at(0.8, 1.9), turn: WEST + 0.2, size: 1.24 }, { shape: keeper, at: at(2.3, 1.7), turn: WEST - 0.1 },
        { shape: nearRam, at: at(4.2, 2.2), turn: WEST - 0.12, size: 1.36 }, { shape: keeper, at: at(5.8, 2), turn: WEST },
        { shape: waiting, at: at(2.4, -4.4), turn: SOUTH + 0.2 }, { shape: waiting, at: at(5.2, -3.4), turn: WEST },
      ])]));
    }
  }

  // --- The cloud -----------------------------------------------------------------------
  if (era === 'bayis_sheni') {
    const rand = randomFrom(29);
    pieces.push(piece(['dedication_cloud'], [cloud(kit, 'clouds of rain', 'sheni_lion_sanctuary', range(38).map(() => ({
      at: v3(lerp(-420, 10, rand()), lerp(150, 250, rand()), lerp(-260, 260, rand())), size: lerp(34, 62, rand()), drift: v3(lerp(50, 80, rand()), lerp(0, 14, rand()), lerp(-14, 14, rand())), glow: 0,
    })), { pace: 1 / 40, albedo: [0.62, 0.65, 0.72], thick: 0.7 })]));
  } else if (era !== 'bayis_sheni_ezra' && era !== 'givon') {
    const rand = randomFrom(17);
    const between = (a: number, b: number): number => lerp(a, b, rand());
    const puffs: Puff[] = [];
    if (tent) {
      const [x1] = site.doorway;
      for (const i of range(26)) puffs.push({
        at: v3(x1 + 1 - i * 1.2 + between(-1, 1), between(8, 12), between(-4.6, 4.6)), size: between(4.4, 6.6), drift: v3(between(-2, 2), between(2.4, 4.4), between(-2, 2)), glow: between(0.12, 0.3),
      });
      for (const i of range(16)) puffs.push({
        at: v3(x1 + between(-0.4, 1.4), between(1, 7.6), between(-3.6, 3.6)), size: between(2.4, 4), drift: v3(between(3, 6), between(0.4, 2), between(-2, 2)), glow: i % 2 ? 0.75 : 0.3,
      });
    } else {
      const x1 = site.blessing[0] - 8;
      const floor = era === 'bayis_rishon' ? 3 : 9;
      for (const i of range(16)) puffs.push({
        at: v3(x1 + between(-3, 3), floor + between(1, 18), between(-5, 5)), size: between(5, 7.5), drift: v3(between(5, 9), between(0.5, 3), between(-2.5, 2.5)), glow: i % 2 ? 0.95 : 0.6,
      });
      for (const _ of range(16)) puffs.push({
        at: v3(x1 + between(5, 11), floor + between(-3, 6), between(-10, 10)), size: between(4.6, 7.6), drift: v3(between(5, 10), between(-1.5, 1.5), between(-6, 6)), glow: between(0.1, 0.35),
      });
      for (const _ of range(12)) puffs.push({
        at: v3(x1 + between(4, 8), floor + between(12, 22), between(-7, 7)), size: between(5.4, 8.4), drift: v3(between(2, 6), between(6, 12), between(-4, 4)), glow: between(0.12, 0.35),
      });
    }
    pieces.push(piece(['dedication_cloud'], [cloud(kit, 'the cloud', tent ? 'mishkan_kerashim_coverings' : 'ulam', puffs, { pace: 1 / 13 })]));
  }

  // --- Those who sing and blow trumpets, and those who weep ----------------------------------
  if (era === 'bayis_rishon') {
    const simple = kit.shape('one of a hundred and twenty', () => model((m) => {
      m.alive = 1;
      const robe = m.take(LINEN);
      m.loft([{ y: 0, w: 0.46, d: 0.4 }, { y: 1.95, w: 0.36, d: 0.28 }, { y: 2.62, w: 0.45, d: 0.3 }, { y: 2.95, w: 0.16 }], 4, (i, _, o) => { [o.r, o.g, o.b] = shade(robe, i ? 1 : 0.72); });
      m.loft([{ y: 2.9, w: 0.17 }, { y: 3.16, w: 0.19 }, { y: 3.62, w: 0 }], 4, (i, a, o) => { [o.r, o.g, o.b] = i < 2 && Math.cos(a) > 0.3 ? shade(SKIN, 0.9) : shade(robe, i ? 1.05 : 0.5); });
      m.inMetal(() => { m.limb([v3(0, 3.08, 0.2), v3(0, 3.26, 1.6)], [0.03, 0.15], 3, SILVER); });
      m.take(WHITE);
    }));
    // "With them were a hundred and twenty Kohanim who blew trumpets", east of the altar. Divrei HaYamim II 5:12.
    const eye = [26, -34] as const;
    const places = [-1, 1].flatMap((s) => range(60).map((i): Vec3 => {
      const row = Math.floor(i / 5);
      // In the south, leave the altar vessels and the table of bowls clear.
      const z = 9 + row * 2.35 + (s > 0 && row >= 2 ? 10 : 0);
      return [2.6 + (i % 5) * 2.6, site.loaves[1], s * z];
    }))
      .sort((a, b) => Math.hypot(a[0] - eye[0], a[2] - eye[1]) - Math.hypot(b[0] - eye[0], b[2] - eye[1]));
    /** So many of them stand near enough to show their hands. */
    const near = 2;
    const blower = kit.figure('chatzotzros', 'far', KOHEN, { right: [-0.1, 2.98, 0.9], left: [0.12, 2.9, 0.62], nod: -0.1 }, (m, { mouth }) => { drawTrumpet(m, mouth, v3(0, 0.14, 1), 'far', 1.4); });
    const { singer, distant: voice, harp } = choir(kit);
    const levites = choirPlaces(era, site).map((place, i): Part => ({ shape: i < 2 ? [harp, singer][i]! : voice, at: place, turn: WEST + Math.sin(i * 1.9) * 0.12 }));
    pieces.push(piece(['dedication_singers'], [
      kit.still('Levi’im and Kohanim before the House', 'leviim_choir', [...levites, ...places.slice(0, near).map((place, i): Part => ({ shape: blower, at: place, turn: WEST + Math.sin(i * 2.3) * 0.06 }))]),
      kit.many('a hundred and twenty trumpets', 'avodah_chatzotzros', simple, places.slice(near).map((place, i) => ({ at: place, turn: WEST + Math.sin(i * 2.3) * 0.06 })), { shadow: false }),
    ], { hides: [-1, 1].map((s) => ({ name: `silver-${s}`, near: [13, 0.1, s * 7] as const })) }));
  } else if (era === 'bayis_sheni_ezra') {
    // "Many of the old men, who had seen the first House, wept aloud, and many shouted for joy." Ezra 3:12.
    const weeping = kit.figure('old man who weeps', 'far', { robe: linear(0xcfc3ab), mantle: 'dye', hat: 'scarf', hatTint: LINEN, hair: linear(0xd2cdc4), beard: 0.26, sleeve: 0.14 }, {
      right: [-0.1, 3.0, 0.36], left: [0.12, 2.96, 0.38], nod: 0.5, lean: 0.14,
    });
    const places = scatter(37, 26, [14.6, 23.4, -27, -9.6], 1.5);
    const parts = places.map(([px, pz], i): Part => ({
      shape: i % 5 < 2 ? weeping : i % 5 === 4 ? elder : praying, at: [px, 13.54, pz], turn: i % 5 < 2 ? heading(0.4, -1) + Math.sin(i * 1.7) * 0.5 : WEST + Math.sin(i * 2.1) * 0.35, color: dyeOf(i), size: 0.95 + ((i * 0.37) % 1) * 0.08,
    }));
    pieces.push(piece(['dedication_singers'], [kit.still('those who weep and those who rejoice', 'ezra_foundation_tears_joy', [...choirParts(kit, era, site), ...parts])], {
      hides: staticTrumpeters(era, 16),
    }));
  }

  // --- The fire ------------------------------------------------------------------------------
  {
    const { altar } = site;
    const [ax, , az] = altar.center;
    const top = altar.top + (era === 'bayis_shlishi' ? 0 : 0);
    // The pile of wood of the model.
    const [px, pz, r] = ({
      mishkan: [ax, az, 1.2], shiloh: [ax, az, 1.2], bayis_rishon: [ax, 2.2, 4.4], bayis_sheni_ezra: [ax + 2, 4.9, 3.6], bayis_sheni: [ax + 2, 6.6, 3.6], bayis_shlishi: [7, 0, 4],
      givon: [ax, az, 1.2],
    } as const)[era];
    const high = tent ? 0.9 : 3.2;
    const flames = kit.flames(range(tent ? 6 : 9).map((i) => {
      const a = i * 2.4;
      const d = r * Math.sqrt((i + 0.3) / (tent ? 6 : 9));
      return { at: v3(px + Math.cos(a) * d, top + high * (1 - 0.6 * (d / r) ** 2), pz + Math.sin(a) * d), size: (tent ? 1.5 : 4.2) * (1.25 - 0.4 * (d / r)), broad: 1.3, glow: 0.5 };
    }), 9);
    const meshes: THREE.Object3D[] = [flames.mesh];
    const lamps: Lamp[] = [{ at: v3(px, top + (tent ? 3 : 8), pz), color: 0xff9a45, power: tent ? 14 : 46, seed: 3 }];
    if (era === 'mishkan') {
      const door = site.doorway[0];
      // "Fire came out from before Hashem, and consumed the burnt offering on the altar." Vayikra 9:24.
      meshes.push(fireStreams(kit, 'fire from before Hashem', 'mishkan_bronze_altar', [0, 1, 2].map((k) => ({
        way: [[door - 0.6, 4.4, 0], [door + 6, 6 + k * 0.5, (k - 1) * 0.8], [door + 17, 7.4 - k * 0.3, (1 - k) * 1.1], [px - 11, 6.6 + k * 0.3, (k - 1) * 0.7], [px - 3, 4.8, (1 - k) * 0.3], [px, top + 0.8, 0]].map(toV3),
        wide: (t: number) => (k ? 0.42 : 0.8) * (0.7 + 0.5 * Math.sin(t * Math.PI)), rise: 0.06, seed: 3 + k * 5,
      }))));
    } else if (era === 'bayis_rishon' || era === 'bayis_shlishi') {
      // "The fire came down from heaven." Divrei HaYamim II 7:1.
      meshes.push(fireStreams(kit, 'fire from heaven', 'mizbeach_haolah', [0, 1, 2].map((k) => ({
        way: range(7).map((i) => v3(px + (6 - i) * 0.55 + Math.sin(i * 1.4 + k * 2.1) * (k ? 1.5 : 0.5), top + 2 + (6 - i) ** 1.35 * 9.4, pz + Math.cos(i * 1.2 + k * 2.1) * (k ? 1.5 : 0.5))),
        wide: (t: number) => (k ? 0.85 : 1.9) * lerp(1.15, 1, t) * (1 + 0.5 * bell(t, 1, 0.12)), rise: 0.35, seed: 2 + k * 7,
      })), 56));
    }
    if (era === 'shiloh' || era === 'givon' || era === 'bayis_sheni_ezra' || era === 'bayis_sheni') {
      const feeding = kit.figure('Kohen with wood for the altar', tent ? 'far' : 'mid', KOHEN, { right: [-0.3, 2.1, 0.72], left: [0.32, 2.16, 0.74], nod: 0.14 }, (m) => {
        for (const [i, [dy, dz]] of ([[2.2, 0.86], [2.22, 1.08], [2.4, 0.97]] as const).entries()) m.limb([v3(-0.95, dy, dz), v3(0.95, dy + 0.04, dz)], [0.11, 0.1], 5, shade(WOOD, 0.85 + i * 0.16), true);
      });
      const ring = tent ? [] : [[r + 3.4, -1.2], [1.2, -r - 3.6], [-r - 3.2, -2.4]] as const;
      const parts = tent
        ? [{ shape: feeding, at: [ax + 4.4, 0.04, 3.4] as const, turn: heading(-4.4, -3.4) }, { shape: feeding, at: [ax + 5.4, 0.04, -1.6] as const, turn: WEST + 0.1 }]
        : ring.map(([dx, dz]): Part => ({ shape: feeding, at: [px + dx, top, pz + dz], turn: heading(-dx, -dz) }));
      meshes.push(kit.still('Kohanim who bring wood', 'avodah_mizbeach', parts));
    }
    pieces.push(piece(['dedication_fire'], meshes, { lamps }));
  }

  // --- The people who bow ------------------------------------------------------------------------
  {
    pieces.push(piece(['dedication_people'], bowingMultitude(kit, era, true), { unless: ['dedication_singers'] }));
  }

  // --- The feast --------------------------------------------------------------------------------------
  {
    const [x, y, z] = site.freedom;
    const at = (dx: number, dz: number): Vec3 => [x + dx, y, z + dz];
    const guest = guestAtTable(kit);
    const cheer = kit.figure('guest with a cup', 'far', { ...MAN, robe: 'dye', mantle: undefined, sash: LEATHER, hatTint: LINEN }, { right: [-0.36, 3.2, 0.7], left: [0.4, 1.75, 0.5], nod: -0.08 }, (m, { right }) => drawCup(m, right.clone().add(v3(0, 0.06, 0.05))));
    if (era === 'mishkan') {
      const gifts = kit.shape('gifts of the twelve princes', () => model((m) => {
        const oak = linear(0x86603a);
        const cloth = linear(0xe3d9c2);
        m.take(WHITE);
        // Two long boards with a cloth, one behind the other.
        for (const [k, dz] of [-1.3, 1.3].entries()) {
          m.box(0, 0.72 + k * -0.22, dz, 13.4, 0.1, 1.9, cloth, 'y');
          for (const d of [-1, 1]) m.box(0, 0.5 - k * 0.1, dz + d * 0.94, 13.4, 0.5 - k * 0.16, 0.04, shade(cloth, 0.86), d < 0 ? 'Z' : 'z');
          for (const s of [-1, 1]) m.box(s * 6.2, 0.34 - k * 0.1, dz, 0.2, 0.68 - k * 0.2, 1.5, oak, 'yY');
        }
        const flour = linear(0xefe6d0);
        for (const i of range(12)) {
          const [gx, gz, gy] = [((i % 6) - 2.5) * 2.2, i < 6 ? -1.3 : 1.3, i < 6 ? 0.77 : 0.55];
          m.within(frame(gx, gy, gz), () => {
            // A dish of 130 shekel and a basin of 70, full of flour with oil, and a golden spoon full of incense.
            m.inMetal(() => {
              m.within(frame(-0.45, 0, -0.1), () => m.turned([[0.24, 0], [0.3, 0.06], [0.52, 0.17], [0.46, 0.13]], 10, { color: SILVER }));
              m.within(frame(0.42, 0, -0.28), () => m.turned([[0.15, 0], [0.28, 0.12], [0.33, 0.32], [0.28, 0.27]], 9, { color: SILVER }));
              m.within(frame(0.36, 0.06, 0.5, EAST), () => {
                m.turned([[0.05, -0.04], [0.13, 0.04], [0.1, 0.03]], 7, { color: GOLD });
                m.limb([v3(0, 0.02, 0.1), v3(0, 0.05, 0.62)], [0.03, 0.022], 4, GOLD, true);
              });
            });
            m.take(flour);
            m.ball(v3(-0.45, 0.1, -0.1), v3(0.42, 0.14, 0.42), flour, 8, 2);
            m.ball(v3(0.42, 0.22, -0.28), v3(0.26, 0.12, 0.26), flour, 7, 2);
            m.take(WHITE);
          });
        }
      }));
      const parts: Part[] = [{ shape: gifts, at: at(0, 0), turn: EAST }];
      for (const i of range(12)) parts.push({ shape: staffElder, at: at(-3.4 - (i % 2) * 1.5, (i - 5.5) * 1.15), turn: EAST + (5.5 - i) * 0.02, color: dyeOf(i) });
      for (const [i, [shape, dx, dz, size]] of ([[ox, -3, -10, 1], [ram, -0.2, -8.6, 1.3], [lamb, 0.6, -7.2, 1], [goat, 1.8, -8.8, 1.2]] as const).entries()) parts.push({ shape, at: at(dx, dz), turn: EAST + 0.3 + i * 0.1, size, color: HIDES[0]! });
      pieces.push(piece(['dedication_feast'], [kit.still('the gifts of the princes', 'mishkan_bronze_altar', parts)]));
    } else {
      const table = laidTable(kit, 'far');
      // Where a choir and a hundred and twenty trumpets stand as well, the feast is smaller, so that the whole event stays light.
      const small = era === 'bayis_rishon' || era === 'bayis_sheni_ezra';
      const tables: readonly (readonly [number, number])[] = tent ? [[-1, -3.6], [-1, 3.8]] : small ? [[-1, 0], [-2.4, -8]] : [[-1, 0], [-2.4, -8], [-2.4, 8]];
      const parts: Part[] = [];
      tables.forEach(([dx, dz], k) => {
        parts.push({ shape: table, at: at(dx, dz), turn: EAST });
        for (const [i, d] of [-2, 0, 2].entries()) if (k || i !== 1 || era !== 'bayis_rishon') parts.push({ shape: guest, at: at(dx - 1.75, dz + d), turn: EAST + (1 - i) * 0.1, color: dyeOf(k * 5 + i * 2) });
        parts.push({ shape: guest, at: at(dx + 1.75, dz + (k % 2 ? 1.4 : -1.5)), turn: WEST, color: dyeOf(k * 3 + 8) });
      });
      if (era === 'bayis_rishon') parts.push({ shape: kit.figure('king with a cup', 'mid', KING, { right: [-0.36, 3.2, 0.7], left: [0.4, 1.9, 0.56], nod: -0.06 }, (m, { right }) => drawCup(m, right.clone().add(v3(0, 0.06, 0.05)))), at: at(-2.9, 0), turn: EAST });
      for (const [i, [dx, dz, turn]] of ([[-4.4, 3.2, EAST], [-5, -3.4, EAST + 0.2], [1.6, 5.2, -2.2], [-4.6, 6, EAST - 0.2]] as const).entries()) parts.push({ shape: i % 2 ? praying : cheer, at: at(dx, dz), turn, color: dyeOf(i * 2 + 3) });
      parts.push({ shape: woman, at: at(0.8, -4.2), turn: WEST - 0.5, color: dyeOf(6), size: 0.93 }, { shape: child, at: at(2, -4.6), turn: WEST - 0.4, color: dyeOf(2), size: 0.6 });
      pieces.push(piece(['dedication_feast'], [kit.still('the feast of the dedication', court, parts)]));
    }
    const guests = fill(tent ? camp : outerCourt(era), 53, tent ? 142 : era === 'bayis_shlishi' ? 2520 : 2040, 1.45,
      (px, pz) => Math.abs(px - x) < 8 && Math.abs(pz - z) < 13);
    pieces.push(piece(['dedication_feast'], multitude(kit, court, guests, site.freedom, 'families', 42, 'guests at the dedication', undefined, ['dedication_feast']),
      { unless: ['dedication_procession'] }));
  }
  return pieces;
}

// ---------------------------------------------------------------------------
// Tu B'Av: the wood offering
// ---------------------------------------------------------------------------

/** Fig, walnut and oil tree: the wood that they usually bring. Tamid 2:3. */
const BARKS = [0x8b6a48, 0x6f5238, 0xa08a66, 0x7d5c3c].map(linear);
const CUT_WOOD = linear(0xdcbd8c);

/** One cut log along Z, with textured bark shading and concentric growth-ring heartwood ends. */
function drawLog(m: Model, x: number, y: number, z: number, half: number, r: number, kind: number, sides = 6): void {
  const bark = BARKS[((kind % 4) + 4) % 4]!;
  const heart = shade(CUT_WOOD, 0.72);
  const rim = shade(bark, 0.78);
  m.limb(
    [
      v3(x, y, z - half - 0.015), v3(x, y, z - half - 0.012), v3(x, y, z - half - 0.006), v3(x, y, z - half),
      v3(x, y, z + half),
      v3(x, y, z + half + 0.006), v3(x, y, z + half + 0.012), v3(x, y, z + half + 0.015),
    ],
    [0, r * 0.42, r * 0.78, r, r * 0.92, r * 0.72, r * 0.39, 0],
    sides,
    (i) => (i === 0 || i === 1 || i === 6 || i === 7 ? heart : i === 2 || i === 5 ? CUT_WOOD : i === 3 || i === 4 ? bark : rim),
  );
}

/** Logs or branches along Z, tied together with two ropes. The middle is at the origin. */
function drawWoodBundle(m: Model, half: number, r: number, count: number, seed: number, sides = 5): void {
  const rand = randomFrom(seed);
  m.take(WHITE);
  for (const i of range(count)) {
    const a = i * 2.4;
    const d = i ? r * (0.45 + 0.5 * Math.sqrt(i / count)) : 0;
    drawLog(m, Math.cos(a) * d, Math.sin(a) * d * 0.85, (rand() - 0.5) * 0.3, half * (0.86 + rand() * 0.2), r * (0.36 + rand() * 0.12), i + seed, sides);
  }
  for (const z of [-half * 0.5, half * 0.5]) {
    m.loft([-0.04, 0.04].map((d) => ({ y: 0, z: z + d, w: r * 1.2, d: r * 1.06, pitch: EAST })), 7, (_, a, o) => { [o.r, o.g, o.b] = shade(linear(0xb59a63), 0.82 + 0.18 * Math.sin(a * 5)); });
  }
}

/** A stack of logs that lie along X, `wide` in each row. Its foot is at the origin. */
function drawWoodStack(m: Model, wide: number, rows: number, half: number, r: number, seed: number, sides = 6): void {
  const rand = randomFrom(seed);
  m.take(WHITE);
  m.within(frame(0, 0, 0, EAST), () => {
    for (const row of range(rows)) for (const i of range(wide - row)) {
      drawLog(m, (i - (wide - row - 1) / 2) * r * 2.05, r + row * r * 1.78, (rand() - 0.5) * 0.24, half * (0.92 + rand() * 0.12), r * (0.88 + rand() * 0.14), i + row * 3 + seed, sides);
    }
  });
}

/** An open wagon with a load of wood. It goes to +Z, on the measures of `TEAM`. */
function drawWoodWagon(m: Model): void {
  const oak = linear(0x8f6a42);
  const dark = linear(0x5b3d25);
  m.take(WHITE);
  m.box(0, 1.5, 0, 2.7, 0.22, 5, oak);
  for (const s of [-1, 1]) for (const z of [-1.5, 1.5]) {
    m.within(frame(s * 1.62, 0.98, z).multiply(new THREE.Matrix4().makeRotationZ(EAST)), () => {
      m.turned([[0, -0.2], [0.17, -0.2], [0.17, -0.07], [0.98, -0.07], [0.98, 0.07], [0.17, 0.07], [0.17, 0.2], [0, 0.2]], 10, {
        color: (i, a) => shade(i > 2 && i < 5 ? dark : oak, 0.82 + 0.16 * Math.sin(a * 5 + i)),
      });
    });
    m.limb([v3(s * 1.3, 1.5, z), v3(s * 1.42, 3.1, z)], [0.09, 0.07], 4, dark, true);
  }
  for (const z of [-1.5, 1.5]) m.limb([v3(-1.6, 0.98, z), v3(1.6, 0.98, z)], [0.1], 4, dark);
  m.limb([v3(0, 1.4, 2.4), v3(0, 2.72, 7.9)], [0.1, 0.075], 4, dark);
  m.limb([v3(-1.7, 2.86, 7.95), v3(1.7, 2.86, 7.95)], [0.095], 5, dark, true);
  for (const row of range(3)) for (const i of range(5 - row)) drawLog(m, (i - (4 - row) / 2) * 0.5, 1.86 + row * 0.44, Math.sin(i * 3 + row) * 0.15, 2.5, 0.24, i + row, 6);
}

/** Where the fire burns on each altar: the middle of the pile that the model of the era has, how high it is, and how wide. */
const FIRE_PLACE: Record<TempleEraId, readonly [dx: number, dz: number, r: number, high: number]> = {
  mishkan: [0, 0, 1.2, 0.9], shiloh: [0, 0, 1.2, 0.9], bayis_rishon: [0, 2.2, 4.4, 3.2], bayis_sheni_ezra: [2, 4.9, 3.6, 3.2], bayis_sheni: [2, 6.6, 3.6, 3.2], bayis_shlishi: [7, 0, 4, 3.2],
  givon: [0, 0, 1.2, 0.9],
};

function buildTuBav(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const tent = isTent(era);
  const pieces: Piece[] = [];
  const { woman, child } = people(kit, 'holy');

  // --- The procession -----------------------------------------------------------
  {
    const [x, , z] = site.ox;
    const ground = festivalGround(era);
    const y = ground.floor(x, z, site.ox[1]);
    const at = (dx: number, dz: number): Vec3 => [x + dx, y, z + dz];
    /** A bundle on the right shoulder, and the right hand on it. */
    const bearer = (seed: number): THREE.BufferGeometry => kit.figure(`man with wood ${seed}`, 'mid', {
      ...MAN, hatTint: seed % 2 ? LINEN : WOOL, hair: [GREY_HAIR, BROWN_HAIR, DARK_HAIR][seed % 3]!, beard: 0.12 + (seed % 3) * 0.05,
    }, {
      right: [-0.6, 3.22, 0.42], left: seed % 2 ? [0.42, 1.9, 0.5] : [0.2, 2.2, 0.6], elbows: { right: [-1, -0.3, 0.1] }, turn: 0.18, lean: 0.05,
    }, (m) => { m.within(frame(-0.52, 3.2, 0.06, 0.05, -0.07), () => drawWoodBundle(m, 1.45, 0.34, 6, seed + 3)); });
    /** One end of a long beam lies on his shoulder. */
    const beamMan = kit.figure('man under a beam', 'mid', { ...MAN, mantle: undefined, robe: 'dye', sash: LEATHER, hatTint: LINEN }, {
      right: [-0.56, 3.1, 0.4], left: [0.4, 1.86, 0.46], elbows: { right: [-1, -0.3, 0.1] }, turn: 0.16,
    });
    const beam = kit.shape('beam on two shoulders', () => model((m) => {
      m.take(WHITE);
      for (const [dx, dy, k] of [[-0.12, 0, 0], [0.13, 0.02, 1], [0, 0.22, 2]] as const) drawLog(m, dx, dy, k * 0.12, 3.3, 0.14, k, 6);
      for (const pz of [-1.2, 1.2]) m.loft([-0.05, 0.05].map((d) => ({ y: 0.07, z: pz + d, w: 0.32, d: 0.28, pitch: EAST })), 7, (_, a, o) => { [o.r, o.g, o.b] = shade(linear(0xb59a63), 0.85 + 0.15 * Math.sin(a * 5)); });
    }));
    const boy = kit.figure('child with sticks', 'far', { robe: 'dye', hat: 'bare', beard: 0 }, { right: [-0.3, 2.1, 0.62], left: [0.3, 2.1, 0.62] }, (m) => {
      m.within(frame(0, 2.22, 0.72, EAST), () => drawWoodBundle(m, 0.9, 0.2, 4, 8, 4));
    });
    // Where those who come in lay down their wood. The others of their families wait beside the way, on its north.
    const heap = at(-5.2, -1.5);
    const parts: Part[] = [
      { shape: kit.shape('wood that is brought', () => model((m) => drawWoodStack(m, 5, 3, 1.5, 0.17, 9))), at: heap },
      { shape: elderWithStaff(kit), at: at(-2.1, -2.7), turn: SOUTH - 0.5, color: dyeOf(5) },
      { shape: woman, at: at(0.4, -2.9), turn: SOUTH + 0.3, color: dyeOf(6), size: 0.94 }, { shape: boy, at: at(1.6, -2.6), turn: SOUTH - 0.2, color: dyeOf(3), size: 0.6 },
      { shape: boy, at: at(-0.6, -2.5), turn: SOUTH + 0.1, color: dyeOf(9), size: 0.66 },
      { shape: beam, at: at(6.4, -3.6), matrix: frame(x + 6.4, y + 3.02, z - 3.8, WEST) },
      { shape: beamMan, at: at(4.3, -3.4), turn: WEST, color: dyeOf(1) }, { shape: beamMan, at: at(8.5, -3.4), turn: WEST, color: dyeOf(10) },
    ];
    if (!tent) {
      // The wagon with the rest of the wood stands behind them.
      const wagon = { at: at(17.5, -6.4), turn: WEST };
      parts.push({ shape: kit.shape('wagon with wood', () => model(drawWoodWagon)), ...wagon });
      TEAM.forEach((place, k) => parts.push({ shape: herd(kit).ox, at: place.clone().applyMatrix4(spotMatrix(wagon)).toArray(), turn: WEST, color: HIDES[k * 3 + 1]! }));
      parts.push(
        { shape: bearer(4), at: at(11, -3.3), turn: WEST + 0.15, color: dyeOf(8) }, { shape: bearer(6), at: at(13.6, -2.9), turn: WEST - 0.1, color: dyeOf(0) },
        { shape: woman, at: at(16.2, -2.8), turn: SOUTH - 0.6, color: dyeOf(4), size: 0.93 }, { shape: child, at: at(15.2, -2.6), turn: SOUTH - 0.4, color: dyeOf(2), size: 0.58 },
      );
    }

    // They come in through the gate in the east with wood on their shoulders, lay it down, and go out for more.
    // In the wilderness they come from the camp, to the gate of the court.
    const gate = ({ mishkan: x + 17, shiloh: x + 17, givon: x + 17, bayis_rishon: 84, bayis_sheni_ezra: 246, bayis_sheni: 264, bayis_shlishi: 197 } as const)[era];
    // Wide enough apart for the wood on their shoulders. In the House of the future the stream leaves less room.
    const [come, go] = [z + (era === 'bayis_shlishi' ? 1.7 : 2.6), z];
    const gateY = ground.floor(gate, go, site.ox[1]);
    const way = [
      { at: [heap[0], y, heap[2] + 1.7] as const, pause: 3.4, face: NORTH }, { at: [heap[0] + 2.4, y, go] as const }, { at: [gate, gateY, go] as const },
      { at: [gate + 1.6, gateY, (come + go) / 2] as const, pause: 2.8, face: EAST }, { at: [gate, gateY, come] as const }, { at: [heap[0] + 1.2, y, come] as const },
    ];
    const speed = 0.95;
    const count = tent ? 5 : 7;
    const roles = ['israelite', 'kohen', 'israelite', 'levi', 'israelite', 'israelite', 'israelite'] as const;
    const lap = (2 * (gate - heap[0]) * AMAH) / speed + 7;
    const men = kit.living(range(count).map((i): Living => ({
      // "The sons of Zattu, and with them Kohanim and Levi'im and everyone who did not know his tribe." Taanis 4:5.
      role: roles[i]!, action: 'carry_ramp', prop: 'wood_bundle', way, closed: true, speed, phase: (lap * (i + 0.35)) / count, seed: 71 + i, detail: 0.025, name: `one who brings wood ${i + 1}`, source: tent ? 'mishkan_courtyard_pillars' : 'har_habayis',
    })));
    if (!tent) {
      const carriers: Spot[] = [];
      const wood = kit.figure('distant wood carrier', 'tiny', MAN, { right: [-0.58, 3.1, 0.3] }, (m) => {
        m.within(frame(-0.5, 3.14, 0.08), () => drawWoodBundle(m, 1.28, 0.28, 4, 5, 4));
      });
      for (let px = x + 2; px < approach(era)[1]; px += 3.4) {
        // The moving bearers use the middle of the opening. Flank them clear of the minimap in Bayis Shlishi.
        const lanes = era === 'bayis_shlishi'
          ? (shittos.ezrasNashim && px > 178 ? [-5, -3.4] : [-13, -11.3, 5.4, 7.0])
          : [-13, -11.3, 7.5, 9.2, 10.9];
        for (const pz of lanes) {
          // Keep the cedar log beam silhouetted cleanly against open pavement in Bayis Shlishi.
          if (era === 'bayis_shlishi' && pz < -5 && px < x + 22) continue;
          const at: Vec3 = [px, ground.floor(px, pz, site.ox[1]), pz];
          if (!ground.clear(...at, 0.7)) continue;
          if (kit.viewDistance(at)) carriers.push({ at, turn: WEST, color: dyeOf(carriers.length) });
        }
      }
      pieces.push(piece(['wood_procession'], [kit.many('wood bearers', 'har_habayis', wood, carriers, { shadow: false })]));
    }
    pieces.push(piece(['wood_procession'], [
      men.group, kit.still('the families with their wood', tent ? 'mishkan_courtyard_pillars' : 'har_habayis', parts),
      ...roadside(kit, era, site, true),
    ], { update: (t) => men.update(t) }));
    pieces.push(piece(['wood_altar'], congregation(kit, era, site.altar.center, 810, 79), { unless: ['wood_procession'] }));
  }

  // --- The chamber of the wood -----------------------------------------------------
  {
    const [x, y, z] = site.woodStore;
    const at = (dx: number, dz: number, dy = 0): Vec3 => [x + dx, y + dy, z + dz];
    const stained = (hair: RGB, beard: number): Garb => ({ ...KOHEN, hair, beard });
    /** He holds a log before his eyes and turns it. */
    const looking = kit.figure('Kohen who looks for worms', 'close', stained(GREY_HAIR, 0.24), {
      right: [-0.42, 2.5, 1.08], left: [0.42, 2.62, 1.08], elbows: { right: [-1, -0.6, 0], left: [1, -0.6, 0] }, nod: 0.24, lean: 0.06,
    }, (m) => { m.take(WHITE); m.within(frame(0, 2.64, 1.19, EAST, 0.1), () => drawLog(m, 0, 0, 0, 0.95, 0.13, 2, 9)); });
    const bending = kit.figure('Kohen over the table', 'close', stained(BROWN_HAIR, 0.16), {
      right: [-0.24, 2.16, 0.96], left: [0.42, 2.12, 0.98], elbows: { right: [-1, -0.4, 0], left: [1, -0.4, 0] }, nod: 0.46, lean: 0.24,
    }, (m, { right }) => {
      // A thin iron pick for the holes in the bark.
      m.inMetal(() => { m.limb([right.clone().add(v3(0.03, 0.12, -0.02)), right.clone().add(v3(0.1, -0.16, 0.2))], [0.022, 0.006], 4, IRON); });
    });
    const carrying = kit.figure('Kohen with wood for the altar', 'mid', KOHEN, { right: [-0.3, 2.1, 0.72], left: [0.32, 2.16, 0.74], nod: 0.14 }, (m) => {
      for (const [i, [dy, dz]] of ([[2.2, 0.86], [2.22, 1.08], [2.4, 0.97]] as const).entries()) m.limb([v3(-0.95, dy, dz), v3(0.95, dy + 0.04, dz)], [0.11, 0.1], 5, shade(WOOD, 0.85 + i * 0.16), true);
    });
    const table = kit.shape('table for the wood', () => model((m) => {
      const oak = linear(0x8b5d38);
      m.take(WHITE);
      m.box(0, 1.8, 0, 5.4, 0.2, 2, oak);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 2.3, 0.85, sz * 0.75, 0.24, 1.7, 0.24, oak, 'yY');
      m.within(frame(0, 0, 0, EAST), () => { for (const [i, d] of [-0.6, -0.1, 0.45].entries()) drawLog(m, d, 2.1, 0.3 - i * 0.4, 1.7, 0.2, i, 7); });
    }));
    const good = kit.shape('stack of good wood', () => model((m) => drawWoodStack(m, 6, 4, 1.8, 0.24, 21)));
    /** Short pieces thrown on a heap. A worm was found in them. */
    const refused = kit.shape('wood that was refused', () => model((m) => {
      const rand = randomFrom(5);
      m.take(WHITE);
      for (const i of range(9)) m.within(frame(Math.sin(i * 2.4) * 0.5, 0.16 + (i % 3) * 0.2, Math.cos(i * 2.4) * 0.5, rand() * 6, (rand() - 0.5) * 0.5), () => drawLog(m, 0, 0, 0, 0.62, 0.12, i, 5));
    }));
    const parts: Part[] = [
      { shape: looking, at: at(1.2, -1), turn: SOUTH + 0.25 },
      { shape: bending, at: at(-2.6, -5.15), turn: SOUTH + 0.1 }, { shape: bending, at: at(-0.2, -5.2), turn: SOUTH - 0.14 },
      { shape: looking, at: at(5.6, -5.2), turn: SOUTH - 0.3 }, { shape: carrying, at: at(-5.6, -1.2), turn: heading(-1, 1.4) },
      { shape: refused, at: at(2.9, 0.4) }, { shape: good, at: at(-1.9, -1.2), turn: 0.06 },
    ];
    // In the House of Herod the tables and the stacks belong to the chamber itself.
    if (era !== 'bayis_sheni') parts.push(
      { shape: table, at: at(-2, -3.5), turn: 0.04 }, { shape: table, at: at(5.8, -3.5), turn: -0.05 },
      ...(tent ? [-1.4] : [-5.6, 0, 5.6]).map((dx): Part => ({ shape: good, at: at(dx, -7.6), turn: 0.02 * dx })),
    );
    // Soft grounding AO contact disc underneath the rejected wood pile (`FrontSide`, disposed cleanly via kit).
    const refusedAoMat = kit.own(new THREE.MeshBasicMaterial({
      color: 0x16110d, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.FrontSide,
    }));
    const refusedAoGeo = kit.own(new THREE.CircleGeometry(1.15, 20).rotateX(-Math.PI / 2));
    const refusedAo = new THREE.Mesh(refusedAoGeo, refusedAoMat);
    refusedAo.name = 'refused wood grounding shadow';
    refusedAo.position.set(x + 2.9, y + 0.025, z + 0.4);
    refusedAo.castShadow = false;
    refusedAo.receiveShadow = false;
    pieces.push(piece(['wood_chamber'], [kit.still('Kohanim who check the wood', era === 'bayis_sheni' ? 'sheni_ezras_nashim' : 'lebanon_cedar', parts), refusedAo]));
  }

  // --- The wood on the altar -----------------------------------------------------------
  {
    const { altar } = site;
    const [dx, dz, r, high] = FIRE_PLACE[era];
    const [px, top, pz] = [altar.center[0] + dx, altar.top, altar.center[2] + dz];
    const count = tent ? 6 : 9;
    const flames = kit.flames(range(count).map((i) => {
      const a = i * 2.4;
      const d = r * Math.sqrt((i + 0.3) / count);
      return { at: v3(px + Math.cos(a) * d, top + high * (1 - 0.6 * (d / r) ** 2), pz + Math.sin(a) * d), size: (tent ? 1.3 : 3.6) * (1.25 - 0.4 * (d / r)), broad: 1.3, glow: 0.5 };
    }), 7);
    const laying = kit.figure('Kohen who lays a log', tent ? 'mid' : 'close', KOHEN, {
      right: [-0.46, 1.98, 0.96], left: [0.46, 1.98, 0.96], elbows: { right: [-1, -0.5, 0], left: [1, -0.5, 0] }, lean: 0.24, nod: 0.36,
    }, (m) => { m.take(WHITE); m.within(frame(0, 2.02, 1.12, EAST, 0.03), () => drawLog(m, 0, 0, 0, 1.15, 0.15, 1, 8)); });
    const carrying = kit.figure('Kohen with wood for the altar', tent ? 'far' : 'mid', KOHEN, { right: [-0.3, 2.1, 0.72], left: [0.32, 2.16, 0.74], nod: 0.14 }, (m) => {
      for (const [i, [dy, d]] of ([[2.2, 0.86], [2.22, 1.08], [2.4, 0.97]] as const).entries()) m.limb([v3(-0.95, dy, d), v3(0.95, dy + 0.04, d)], [0.11, 0.1], 5, shade(WOOD, 0.85 + i * 0.16), true);
    });
    /** Rows of logs that cross each other, with room between them for small wood. Tamid 2:4. */
    const order = kit.shape('logs laid in order', () => model((m) => {
      m.take(WHITE);
      for (const row of range(4)) m.within(frame(0, 0.2 + row * 0.36, 0, row % 2 ? EAST : 0), () => { for (const i of range(4)) drawLog(m, (i - 1.5) * 0.72, 0, Math.sin(i * 5 + row) * 0.1, 1.5 - row * 0.06, 0.19, i + row, 7); });
      for (const i of range(5)) m.limb([v3(-1 + i * 0.5, 0.1, 0.5 * Math.sin(i * 3)), v3(-0.8 + i * 0.5, 1.2, 0.6 * Math.cos(i * 2))], [0.05, 0.03], 4, CUT_WOOD);
    }));
    /** Where a man stands on the south side of the top. The fire of Shlomo's altar is large, so there he stands on the head of the ramp. */
    const southSide = (z: number): number => (era === 'bayis_rishon' ? Math.min(top, (9.05 * (44 - z)) / 30) : top);
    const parts: Part[] = tent
      ? [
        // The ramp is on the south. The fire fills the top of this small altar.
        { shape: laying, at: [px - 0.5, tentRampAt(3.95), pz + 3.95], turn: NORTH, size: 0.95 }, { shape: carrying, at: [px + 0.6, tentRampAt(6.4), pz + 6.4], turn: NORTH, size: 0.95 },
        { shape: carrying, at: [px + 5, 0.04, pz - 1.4], turn: heading(-1, 3) }, { shape: kit.shape('stack of good wood', () => model((m) => drawWoodStack(m, 6, 4, 1.8, 0.24, 21))), at: [px + 6.2, 0.04, pz + 2.2], turn: 0.5, size: 0.8 },
      ]
      : [
        { shape: order, at: [px + 3.4, top, pz + r + 1.5], turn: 0.12 }, { shape: laying, at: [px + 3.2, southSide(pz + r + 4.1), pz + r + 4.1], turn: NORTH + 0.1 },
        { shape: laying, at: [px + 0.6, top, pz + r + 1.7], turn: EAST + 0.12 }, { shape: carrying, at: [Math.min(px + r + 3.4, altar.center[0] + altar.half - 2), top, pz - 1.2], turn: heading(-r - 3, 1.2) },
        { shape: carrying, at: [px - 2.4, southSide(pz + r + 4), pz + r + 4], turn: heading(2, -1.4) },
      ];
    pieces.push(piece(['wood_altar'], [flames.mesh, kit.still('Kohanim who lay the wood in order', 'avodah_mizbeach', parts)], {
      lamps: [{ at: v3(px, top + (tent ? 3 : 7), pz), color: 0xff9a45, power: tent ? 12 : 40, seed: 5 }],
      hides: tent ? [
        { name: 'embers', near: [altar.center[0] + 6.9, altar.center[1], altar.center[2] - 1.6] as const },
        { name: 'ramp-0', near: [altar.center[0] - 0.15, 2, altar.center[2] + 6.4] as const },
      ] : [],
    }));
  }
  return pieces;
}

// ---------------------------------------------------------------------------
// Chanukah
// ---------------------------------------------------------------------------

const TIN: RGB = [0.66, 0.68, 0.7];
const CLAY = linear(0xa5603c);

/**
 * The Menorah of the Chashmonaim: iron spits covered with tin. Menachos 28b. It has no goblets, knops or flowers,
 * because only a Menorah of gold needs them. Menachos 28a. Its lamps stand where those of the golden one stand, so the
 * flames of the model burn on them. The floor under it is at the origin.
 */
function drawTinMenorah(m: Model): void {
  const [ox, oy, oz] = MENORAH.position;
  const local = (p: readonly number[]): V3 => v3(p[0]! - ox, p[1]! - oy, p[2]! - oz);
  const spit = (a: V3, b: V3, r: number): void => {
    const d = b.clone().sub(a);
    const at = (t: number): V3 => a.clone().addScaledVector(d, t);
    m.limb([at(0), at(0.06), at(0.94), at(1)], [r * 0.7, r, r, r * 0.9], 8, (i) => (i === 0 ? IRON : TIN), true);
  };
  m.inMetal(() => {
    spit(v3(0, 0.3, 0), v3(0, MENORAH.height - 0.04, 0), 0.048);
    // Three legs, and a ring that holds them.
    for (const k of range(3)) m.limb([v3(0, 0.62, 0), v3(Math.sin(k * 2.094) * 0.3, 0.2, Math.cos(k * 2.094) * 0.3), v3(Math.sin(k * 2.094) * 0.42, 0.02, Math.cos(k * 2.094) * 0.42)], [0.042, 0.042, 0.05], 7, TIN, true);
    m.turned([[0.06, 0.56], [0.085, 0.6], [0.085, 0.68], [0.06, 0.72]], 10, { color: shade(TIN, 0.9) });
    for (const { start, end } of MENORAH.branches) {
      const [a, b] = [local(start), local(end)];
      spit(a, b.clone().add(v3(0, -0.03, 0)), 0.034);
      // The spit is fixed to the shaft with wire.
      m.ball(a, v3(0.075, 0.06, 0.075), shade(IRON, 0.7), 7, 3);
    }
    const s = MENORAH.lampScale;
    for (const lamp of MENORAH.lamps) {
      const p = local(lamp);
      m.within(frame(p.x, p.y, p.z), () => m.turned([[0.03 * s, -0.05 * s], [0.1 * s, 0.0], [0.152 * s, 0.09 * s], [0.156 * s, 0.125 * s], [0.138 * s, 0.11 * s], [0.06 * s, 0.04 * s], [0, 0.03 * s]], 14, { color: (i) => shade(TIN, i > 3 ? 0.62 : 1) }));
    }
  });
  m.take(WHITE);
}

/** A small sealed cruse of clay. Its foot is at the origin. */
function drawCruse(m: Model, miracle = false): void {
  m.take(WHITE);
  const body = miracle ? linear(0xd6894b) : CLAY;
  m.turned([[0.08, 0], [0.16, 0.05], [0.215, 0.18], [0.2, 0.31], [0.1, 0.43], [0.062, 0.5], [0.062, 0.58], [0.1, 0.63], [0.1, 0.66], [0, 0.66]], 14, { color: (i) => shade(body, i > 5 ? 0.88 : 1) });
  m.limb([v3(0.07, 0.58, 0), v3(0.2, 0.52, 0), v3(0.19, 0.34, 0)], [0.028], 6, shade(body, 0.92));
  // A cloth over the mouth, a cord round the neck, and the seal of the Kohen Gadol on it.
  m.turned([[0.135, 0.56], [0.125, 0.64], [0.085, 0.7], [0, 0.71]], 12, { color: (i, a) => shade(LINEN, 0.85 + 0.15 * Math.sin(a * 6 + i)) });
  m.turned([[0.085, 0.54], [0.1, 0.56], [0.085, 0.585]], 10, { color: miracle ? GOLD : linear(0x6e5a38) });
  m.within(frame(0, 0.47, 0.11, 0, EAST - 0.25), () => m.turned([[0.075, -0.015], [0.085, 0.02], [0.06, 0.035], [0.055, 0.02], [0, 0.028]], 12, { color: miracle ? GOLD : CRIMSON }));
}

/** A stone of the altar, round and whole, as it comes out of the ground. */
const altarStone = (kit: Kit, seed: number, color: number): THREE.BufferGeometry => kit.shape(`altar stone ${seed}:${color}`, () => model((m) => {
  const tint = linear(color);
  m.take(WHITE);
  m.grid(6, 10, (i, j, o) => {
    const t = (i / 6) * Math.PI;
    const a = ((j % 10) / 10) * TAU;
    const bump = 1 + 0.09 * Math.sin(a * 3 + seed) * Math.sin(t * 2 + seed) + 0.06 * Math.cos(a * 2 - seed * 1.7 + t * 3);
    const s = Math.sin(t) ** 0.75;
    o.x = Math.sin(a) * s * 0.72 * bump;
    o.y = 0.46 + Math.cos(t) * 0.46 * bump;
    o.z = Math.cos(a) * s * 0.56 * bump;
    [o.r, o.g, o.b] = shade(tint, (0.62 + 0.38 * (0.5 + 0.5 * Math.cos(t))) * (0.93 + 0.07 * Math.sin(a * 7 + i * 3 + seed)));
  }, { closed: true });
}));

function buildChanukah(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const tent = isTent(era);
  const pieces: Piece[] = [];
  const { altar } = site;
  const room = tent ? 'mishkan_kerashim_coverings' : era === 'bayis_sheni_ezra' ? 'ezra_sixty_sanctuary' : 'heichal';

  // --- The stones --------------------------------------------------------------
  {
    const [x, y, z] = site.oldStones;
    /** They go north-west, to Beis HaMoked. */
    const way = heading(-1, -0.9);
    const along2 = (forth: number, side: number, dy = 0): V3 => v3(x + Math.sin(way) * forth + Math.cos(way) * side, y + dy, z + Math.cos(way) * forth - Math.sin(way) * side);
    const put = (shape: THREE.BufferGeometry, forth: number, side: number, turn = way, size = 1, dy = 0): Part => ({ shape, at: along2(forth, side, dy).toArray(), turn, size });
    const old = [0, 1, 2].map((i) => altarStone(kit, i + 1, 0x9a8f80));
    const fresh = [0, 1, 2].map((i) => altarStone(kit, i + 5, 0xd9d0bd));
    const atPoles = (seed: number): THREE.BufferGeometry => kit.figure(`Kohen at the poles ${seed}`, 'mid', { ...KOHEN, hair: seed ? BROWN_HAIR : DARK_HAIR, beard: 0.12 + seed * 0.07 }, {
      right: [-0.5, 1.72, 0.16], left: [0.5, 1.72, 0.16], elbows: { right: [-1, -0.2, -0.4], left: [1, -0.2, -0.4] }, lean: 0.07, nod: 0.08,
    });
    const litter = kit.shape('litter for a stone', () => model((m) => {
      m.take(WHITE);
      for (const s of [-1, 1]) m.limb([v3(s * 0.5, 1.72, -2.5), v3(s * 0.5, 1.72, 2.5)], [0.065], 6, linear(0x86603a), true);
      for (const k of range(5)) m.box(0, 1.8, (k - 2) * 0.36, 1.3, 0.07, 0.3, shade(linear(0x9a7446), 0.9 + (k % 2) * 0.14));
    }));
    const hugging = kit.figure('Kohen with a stone', 'mid', { ...KOHEN, hair: GREY_HAIR, beard: 0.2 }, {
      right: [-0.36, 1.92, 0.72], left: [0.36, 1.92, 0.72], elbows: { right: [-1, -0.6, -0.1], left: [1, -0.6, -0.1] }, lean: 0.02, nod: 0.06,
    }, (m) => { m.within(frame(0, 1.84, 0.72, 0.4, 0, 0, 0.62), () => m.ball(v3(0, 0.42, 0), v3(0.62, 0.44, 0.5), linear(0x9a8f80), 9, 5)); });
    const parts: Part[] = [];
    for (const [k, forth, side] of [[0, 1.2, 0], [1, 8, -1.2]] as const) {
      parts.push(put(litter, forth, side), put(atPoles(0), forth + 2.1, side), put(atPoles(1), forth - 2.2, side), put(old[k]!, forth, side, way + 0.3, 1.02, 1.82));
    }
    parts.push(put(hugging, -4.4, 1.8), put(hugging, 4.2, 2.6, way + 0.1));
    // The last of the old stones wait on the floor, with care, and none of them is broken.
    for (const [i, [forth, side]] of ([[-5.6, -1.4], [-6.8, -0.6], [-6.4, -2.4]] as const).entries()) parts.push(put(old[i]!, forth, side, i * 1.9, 1.05));

    // Beside the altar lie whole stones from the valley, and two Kohanim cover the new altar with plaster.
    const [ax, , az] = altar.center;
    const face = az - altar.foot;
    const plaster = linear(0xf3efe6);
    const washing = kit.figure('Kohen who plasters the altar', 'mid', KOHEN, {
      right: [-0.3, 3.3, 0.82], left: [0.34, 2.2, 0.5], elbows: { right: [-1, -0.2, 0] }, nod: -0.16,
    }, (m, { right }) => {
      // With a cloth and not with a trowel of iron. Middos 3:4.
      m.ball(right.clone().add(v3(0, 0.1, 0.14)), v3(0.22, 0.14, 0.1), plaster, 6, 3);
    });
    const tub = kit.shape('tub of plaster', () => model((m) => {
      m.take(WHITE);
      m.turned([[0.5, 0], [0.62, 0.7], [0.66, 0.72], [0.58, 0.7], [0.56, 0.6], [0, 0.6]], 11, { color: (i) => (i > 3 ? plaster : linear(0x86603a)) });
    }));
    const east = ax - altar.half * 0.45;
    parts.push(
      { shape: washing, at: [east, y, face - 1.1], turn: SOUTH }, { shape: tub, at: [east + 1.5, y, face - 1.5] },
      { shape: washing, at: [east + (tent ? 2.6 : 5), y, face - 1.1], turn: SOUTH + 0.1 },
    );
    const heap = [[0, 0, 0], [1.3, 0.2, 0], [0.6, 1.1, 0], [-0.6, 1, 0], [0.5, 0.5, 0.78], [-1.2, 0.1, 0]] as const;
    heap.forEach(([hx, hz, hy], i) => parts.push({ shape: fresh[i % 3]!, at: [east - (tent ? 3 : 5) + hx, y + hy, face - 3.4 + hz], turn: i * 1.3, size: 0.95 }));
    pieces.push(piece(['chanukah_stones'], [kit.still('the stones of the altar', era === 'bayis_shlishi' ? 'altar_whitewash_sid' : 'avodah_mizbeach', parts)]));
  }

  // --- The cruse -----------------------------------------------------------------------
  {
    const [x, y, z] = site.menorah;
    // In the Heichal, between the Menorah and the door, and away from the lamps, which do not burn yet.
    const at = (dx: number, dz: number, dy = 0): Vec3 => (tent ? [x + 3.6 + dx * 0.62, y + dy, z - 1.8 + dz * 0.62] : [x + 12.6 + dx, y + dy, z - 7.4 + dz]);
    const finder = kit.figure('Kohen who found the cruse', 'near', { ...KOHEN, hair: GREY_HAIR, beard: 0.22 }, {
      right: [-0.22, 2.42, 0.90], left: [0.22, 2.38, 0.90], elbows: { right: [-1, -0.6, 0], left: [1, -0.6, 0] }, palms: { right: [1, 0.2, 0], left: [-1, 0.2, 0] }, nod: 0.2, curl: 0.8,
    }, (m) => { m.within(frame(0, 2.28, 0.98, 0.1), () => drawCruse(m, true)); });
    const joy = kit.figure('Kohen who gives thanks', 'close', { ...KOHEN, hair: BROWN_HAIR }, { right: [-0.62, 2.72, 0.78], left: [0.62, 2.72, 0.78], nod: -0.08 });
    const searching = kit.figure('Kohen who searches', 'close', KOHEN, { right: [-0.22, 1.5, 0.92], left: [0.36, 1.62, 0.9], lean: 0.36, nod: 0.4 });
    const warmClay = linear(0xc97d4f);
    const jar = kit.shape('jar in the Heichal', () => model((m) => drawJug(m, 'mid', warmClay, 1.9)));
    /** A jar that was broken open: the lower half with solid 3D terracotta shards around it (never single-sided dark sheets). */
    const broken = kit.shape('broken jar', () => model((m) => {
      m.take(WHITE);
      m.turned([[0.19, 0], [0.38, 0.23], [0.44, 0.5], [0.4, 0.62], [0.36, 0.6], [0.38, 0.48], [0, 0.1]], 11, { color: (i) => shade(warmClay, i > 3 ? 0.76 : 1.0), ripple: (i, a) => (i === 3 || i === 4 ? 1 - 0.16 * Math.abs(Math.sin(a * 2.5)) : 1) });
      for (const k of range(5)) {
        const a = k * 1.3 + 0.4;
        const dist = 0.78 + (k % 2) * 0.28;
        const cx = Math.sin(a) * dist;
        const cz = Math.cos(a) * dist;
        const w = 0.22 + (k % 3) * 0.04;
        const d = 0.18 + ((k + 1) % 2) * 0.05;
        m.within(frame(cx, 0.025, cz, a + 0.5, (k % 2 ? 0.08 : -0.06), 0.05 * (k - 2)), () => {
          m.box(0, 0, 0, w, 0.042, d, shade(warmClay, 0.88 + (k % 3) * 0.09));
        });
      }
    }));
    const kohanimParts: Part[] = [
      { shape: finder, at: at(0, 0), turn: heading(-1, 0.55) },
      { shape: joy, at: at(1.9, 1.6), turn: heading(-1, -0.5) },
      { shape: searching, at: at(1.2, -2.6), turn: heading(1, -0.5) },
    ];
    const jarParts: Part[] = [
      { shape: jar, at: at(3.1, -3.2) }, { shape: jar, at: at(3.9, -2.2), turn: 2 }, { shape: broken, at: at(2.2, -3.6), turn: 0.6 }, { shape: broken, at: at(-1.7, -1.9), turn: 2.2 },
      { shape: jar, at: at(-0.9, -3.1), matrix: frame(...at(-0.9, -3.1, 0.42), 0.9, 0, EAST - 0.12) },
    ];
    const size = tent ? 0.95 : 1;
    const kohanimMesh = kit.still('the cruse is found', room, kohanimParts.map((part) => ({ ...part, size })));
    const jarsMesh = kit.still('jars in the Heichal', room, jarParts.map((part) => (part.matrix ? part : { ...part, size })));
    // Reuse the existing WebGPU-ported 'sukkos-warm-cloth' diffuse-modulated bounce so candlelight warms the 3 Kohanim
    // and the golden-sealed oil cruse without flat emissive washout or adding extra point-light-skip defines.
    if (kohanimMesh.material instanceof THREE.MeshStandardMaterial) {
      const lifted = kit.own(kohanimMesh.material.clone());
      const baseCompile = kohanimMesh.material.onBeforeCompile;
      lifted.color.multiplyScalar(1.18);
      lifted.onBeforeCompile = (shader, renderer) => {
        baseCompile.call(lifted, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          /* glsl */ `#include <emissivemap_fragment>
            {
              vec3 tbDN = normalize(vNormal);
              float tbDRim = pow(1.0 - clamp(abs(dot(tbDN, normalize(vViewPosition))), 0.0, 1.0), 2.0);
              float tbDUp = clamp(tbDN.y * 0.5 + 0.5, 0.0, 1.0);
              totalEmissiveRadiance += diffuseColor.rgb * vec3(0.95, 0.56, 0.22) * (0.12 + 0.34 * tbDUp + 0.42 * tbDRim);
            }`,
        );
      };
      lifted.customProgramCacheKey = () => 'sukkos-warm-cloth';
      lifted.userData.tsl = { kind: 'sukkos-warm-cloth' };
      kohanimMesh.material = lifted;
    }
    pieces.push(piece(['chanukah_cruse'], [kohanimMesh, jarsMesh], {
      hides: era === 'bayis_sheni' ? [
        ...[-3.4, -6.5, -9.6].map((bz) => ({ name: 'blessing--1', near: [-50.5, 22, bz] as const })),
        ...[3.4, 6.5, 9.6].map((bz) => ({ name: 'blessing-1', near: [-50.5, 22, bz] as const })),
      ] : undefined,
      lamps: [{ at: toV3(at(-3.6, 2.4, 6)), color: 0xffd9a0, power: tent ? 5 : 9, seed: 2 }],
    }));
  }

  // --- The lamps ---------------------------------------------------------------------------
  {
    const [x, y, z] = site.menorah;
    // Where the source places it, and in the House of the future, the Menorah of tin takes the place of the golden one.
    const own = era === 'bayis_sheni_ezra' || era === 'bayis_shlishi';
    const standMat = kit.own(new THREE.MeshStandardMaterial({
      name: 'chanukah-cedar-stand',
      color: 0xc9965c,
      emissive: 0x643c1a,
      emissiveIntensity: 0.62,
      roughness: 0.72,
      metalness: 0.05,
      side: THREE.FrontSide,
    }));
    standMat.defines = { ...standMat.defines, TB_NO_POINT_LIGHTS: '' };
    const cruseMat = kit.own(new THREE.MeshStandardMaterial({
      name: 'chanukah-miracle-cruse',
      vertexColors: true,
      emissive: 0x704218,
      emissiveIntensity: 0.56,
      roughness: 0.42,
      metalness: 0.12,
      side: THREE.FrontSide,
    }));
    cruseMat.defines = { ...cruseMat.defines, TB_NO_POINT_LIGHTS: '' };
    const standGeo = kit.shape('small cedar stand', () => model((m) => {
      m.take(WHITE);
      m.box(0, 1.36, 0, 0.9, 0.08, 0.9, WHITE);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * 0.36, 0.66, sz * 0.36, 0.08, 1.32, 0.08, WHITE, 'yY');
    }));
    const cruseGeo = kit.shape('miracle oil cruse', () => model((m) => {
      m.within(frame(0, 1.4, 0, 0.5, 0, 0, 1.15), () => drawCruse(m, true));
    }));
    const k = tent ? 0.72 : 1;
    const standGroup = new THREE.Group();
    standGroup.name = 'small stand with the cruse';
    standGroup.position.set(x + 1.5 * k, y, z - 2.7 * k);
    standGroup.rotation.y = 0.2;
    const standMesh = tagSource(new THREE.Mesh(standGeo, standMat), 'menorah');
    standMesh.castShadow = true;
    standMesh.receiveShadow = true;
    const cruseMesh = tagSource(new THREE.Mesh(cruseGeo, cruseMat), 'menorah');
    // The cruse is a tiny prop (radius well under 0.35 m): its shadow is not worth a shadow-map draw.
    cruseMesh.castShadow = false;
    cruseMesh.receiveShadow = true;
    standGroup.add(standMesh, cruseMesh);
    const parts: Part[] = [];
    const source = own && era === 'bayis_sheni_ezra' ? 'ezra_hasmonean_menorah' : 'menorah';
    const lampY = era === 'bayis_shlishi' ? y + (MENORAH.evenHamaalos[0]!.y[1] - MENORAH.position[1])
      : era === 'bayis_sheni' ? y + 0.9 : y;
    const lampZ = z;
    const men = kit.living([
      // He trims the seven lamps and lights them, one after the other, in the place of the one who does so every day.
      { role: 'kohen', action: 'tend_menorah', at: [x + 0.95, lampY, lampZ], yaw: WEST, gap: Math.abs(MENORAH.lamps[1]![2] - MENORAH.lamps[0]![2]) * AMAH, table: (y + MENORAH.height - lampY) * AMAH, seed: 81, name: 'the Kohen who lights the lamps', source },
      // Step the second Kohen cleanly west onto open Heichal floor (>= 4.2 amos clear of lampStep and >= 5.3 amos clear of tend_menorah in Bayis Shlishi).
      { role: 'kohen', action: 'stand', at: [x - 3.6 * k, y, z - 2.8 * k], yaw: heading(3.6, 2.8), seed: 82, detail: 0.012, name: 'a Kohen who sees the wonder', source },
    ]);
    if (own) parts.push({ shape: kit.shape('Menorah of iron and tin', () => model(drawTinMenorah)), at: [x, y, z] });
    // The flames of the golden Menorah go out of sight with it, so this one has its own.
    const burning = MENORAH.lamps.map((lamp) => toV3([x, y + 0.11, z]).add(toV3(lamp)).sub(toV3(MENORAH.position)));
    pieces.push(piece(['chanukah_lamps'], [
      men.group, standGroup,
      ...(parts.length ? [kit.still('the Menorah of the Chashmonaim', source, parts)] : []),
      ...(own ? [kit.flames(burning.map((at) => ({ at, size: 0.3, broad: 0.8 })), 4).mesh] : []),
    ], {
      lamps: own ? [{ at: toV3([x, y + MENORAH.height + 0.5, z - 0.4]), color: 0xffb562, power: 9, seed: 6 }] : [],
      hides: [
        ...['lights', ...(own ? ['menorah_straight', 'menorah_curved', 'era_menorah_straight', 'era_menorah_curved'] : [])].map((name) => ({ name, near: site.menorah })),
        ...(era === 'bayis_rishon' ? [{ name: 'lights', near: [-110, 0.08, ERA_LAYOUT.bayis_rishon.rowsZ[1]] as const }] : []),
      ],
      update: (t) => men.update(t),
    }));
  }

  // --- Hallel ----------------------------------------------------------------------------------
  {
    pieces.push(piece(['chanukah_hallel', 'chanukah_stones'],
      congregation(kit, era, site.duchan, 1050, 83, (x, z) => tent && x > -78 && x < -58 && z < 0)));
    pieces.push(piece(['chanukah_hallel'], [
      kit.still('Leviim who sing Hallel', tent ? 'musical_instruments' : 'leviim_choir', choirParts(kit, era, site)),
    ], {
      hides: [
        ...staticTrumpeters(era, site.altar.center[1]),
        ...(era === 'bayis_shlishi'
          ? ([
              { name: 'Shofar', near: [36.3, 5.5, -18.8] },
              { name: 'Shofar', near: [36.3, 5.5, 0] },
            ] as const)
          : []),
      ],
    }));
  }
  return pieces;
}

// ---------------------------------------------------------------------------
// Pilgrimage, Iyar, the eighth day and the weekly delegation.
const besideSite = ([x, y, z]: Vec3, dx: number, dz: number, dy = 0): Vec3 => [x + dx, y + dy, z + dz];

// The optional eastern court has its own paving. Stay in the central square, north of the stream.
function easternSquare(era: TempleEraId, site: FestivalSite): Vec3 {
  const [x, y, z] = site.ox;
  return [x, era === 'bayis_shlishi' && shittos.ezrasNashim ? EZRAS_NASHIM_THIRD.floor : y, z];
}

function viewingLines(kit: Kit, at: Vec3, count: number, mood: 'joy' | 'quiet' | 'rain'): Part[] {
  return range(count).map((i) => {
    const raised = mood === 'joy' && i % 3 === 0;
    const shape = kit.figure(`regel ${mood} ${i % 9}`, 'mid', { ...MAN, feet: true }, {
      nod: mood === 'rain' ? -0.42 : raised ? -0.17 : 0.05, turn: Math.sin(i % 9) * 0.13,
      right: raised ? [-0.62, 3.35, 0.47] : [-0.35, 2.03, 0.54], left: [0.39, 2.18, 0.52],
    });
    return { shape, color: dyeOf(i), turn: WEST, at: besideSite(at, i % 2 ? 0.96 : -0.96, (i - (count - 1) / 2) * 0.87) };
  });
}

// The open working lane between the rings and the flaying posts.
function northOfferings(kit: Kit, site: FestivalSite, bull: boolean): THREE.Mesh {
  const at = besideSite(site.staves, -1.3, kit.era === 'shiloh' ? 1 : 0);
  const main = bull ? kit.shape('bull', () => model((m) => drawOx(m, linear(0x6b4229), false)))
    : kit.shape('regel lamb', () => model((m) => drawLamb(m, 'near')));
  const ram = kit.shape('ram', () => model((m) => drawLamb(m, 'near', linear(0xcdbb9b), 'ram')));
  const guide = kit.figure('regel guide', 'mid', KOHEN, { nod: 0.22, right: [-0.44, 1.72, 0.59], left: [0.36, 1.95, 0.48] });
  return kit.still(bull ? 'one bull and one ram' : 'Olas Re’iyah and Shalmei Chagigah', 'mizbeach_haolah', [
    { shape: main, at, turn: SOUTH }, { shape: ram, at: besideSite(at, 2.65, 0), turn: SOUTH, size: 1.18 },
    { shape: guide, at: besideSite(at, 1.18, 3.25), turn: NORTH },
    { shape: guide, at: besideSite(at, 3.55, 2.25), turn: NORTH + 0.4 },
  ]);
}

// Soft glints of warm vapour or falling rain. One shared, unlit draw per piece.
function festivalMist(kit: Kit, at: Vec3, rain: boolean) {
  const material = kit.own(new THREE.MeshBasicMaterial({
    color: rain ? 0xbde5ff : 0xffce76, transparent: true, depthWrite: false, opacity: rain ? 0.36 : 0.16,
    blending: THREE.AdditiveBlending,
  }));
  const shape = kit.own(new THREE.SphereGeometry(1, 6, 4));
  shape.scale(rain ? 0.035 : 0.13, rain ? 0.26 : 0.21, rain ? 0.035 : 0.13);
  const mesh = kit.many(rain ? 'blessing of rain' : 'warmth of the bread', 'azarah', shape,
    range(rain ? 56 : 24).map(() => ({ at })), { material, reach: new THREE.Box3().setFromCenterAndSize(toV3(at), v3(16, 24, 36)) });
  return { mesh, update(t: number) {
    for (let i = 0; i < mesh.count; i++) {
      const phase = (i * 0.618 + t * (rain ? 0.27 : 0.39)) % 1;
      const x = Math.sin(i * 4.7) * (rain ? 5 : 0.86) + Math.sin(t + i) * 0.18;
      const z = Math.cos(i * 2.1) * (rain ? 14 : 0.38);
      mesh.setMatrixAt(i, frameInto(_frameMatA, at[0] + x, at[1] + (rain ? 10 - phase * 6 : phase * 1.6),
        at[2] + z, 0, 0, 0, Math.sin(Math.PI * phase)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  } };
}

function buildShaloshRegalim(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  // West of the divided platforms in Rishon and the two Nikanor chambers in Sheni.
  const line = era === 'bayis_rishon' ? besideSite(site.meeting, -2.5, 0)
    : era === 'bayis_sheni' ? besideSite(site.meeting, -3.5, -9) : site.meeting;
  const pilgrims = viewingLines(kit, line, isTent(era) ? 20 : era === 'bayis_sheni' ? 26 : 32, 'joy');
  const display = site.blessing;
  const bearer = kit.figure('Shulchan bearer', 'close', KOHEN, {
    right: [-0.27, 3.18, 0.77], left: [0.27, 3.18, 0.77], nod: -0.17,
  });
  const bearers: Part[] = [];
  const table = kit.shape('pilgrimage Shulchan', () => model((m) => {
    m.inMetal(() => {
      m.box(0, 1.44, 0, 2, 0.12, 1, GOLD);
      for (const s of [-1, 1]) {
        m.box(0, 1.53, s * 0.49, 2, 0.07, 0.04, GOLD);
        m.box(s * 0.98, 1.53, 0, 0.04, 0.07, 1, GOLD);
        m.limb([v3(-1.48, 1.29, s * 0.58), v3(1.48, 1.29, s * 0.58)], [0.054], 10, GOLD, true);
        for (const d of [-1, 1]) {
          m.box(s * 0.88, 0.7, d * 0.41, 0.12, 1.4, 0.12, GOLD);
          m.box(s * 0.88, 1.29, d * 0.51, 0.15, 0.14, 0.24, GOLD);
        }
      }
    });
    for (const s of [-1, 1]) for (const i of range(6)) {
      m.within(frame(s * 0.48, 1.51 + i * LOAF_RISE, 0), () => drawShowbread(m, 0.86, 1.18));
    }
  }));
  for (const s of [-1, 1]) for (const d of [-1, 1]) {
    bearers.push({ shape: bearer, at: besideSite(display, s * 0.79, d * 1.35), turn: d > 0 ? NORTH : SOUTH });
  }
  const lifted = kit.still('twelve loaves on the golden Shulchan', 'shulchan', [{ shape: table, at: besideSite(display, 0, 0, 1.89) }], false);
  const steam = festivalMist(kit, besideSite(display, 0, 0, 5.44), false);

  // Keep the basin west of the Kiyor stations and the ramp cheek.
  const wash = besideSite(site.basket, era === 'bayis_shlishi' ? -3.5 : -1.6, 0);
  const marble = linear(0xe5dfd1);
  const basin = kit.shape('stone bath and marble draining board', () => model((m) => {
    m.turned([[0, 0], [1.22, 0], [1.34, 1.13], [1.38, 1.22], [1.14, 1.22], [1, 0.14], [0, 0.14]], 32, { color: marble });
    m.box(0, 1.32, 3, 1.6, 0.15, 2.6, marble);
    for (const d of [-1, 1]) m.box(0, 0.63, 3 + d, 1.32, 1.26, 0.19, marble);
    for (const d of [-1, 1]) m.within(frame(0, 1.4, 3 + d * 0.56), () => m.inMetal(() => {
      m.turned([[0, 0], [0.19, 0], [0.38, 0.32], [0.32, 0.32], [0.16, 0.05], [0, 0.05]], 14, { color: d > 0 ? GOLD : SILVER });
      if (d > 0) m.limb([v3(0.28, 0.24, 0), v3(1.03, 0.24, 0)], [0.055], 8, GOLD, true);
    }));
  }));
  const attendant = kit.figure('washing vessels', 'mid', KOHEN, { lean: 0.49, nod: 0.47, right: [-0.18, 1.41, 1.19], left: [0.23, 1.41, 1.19] });
  const water = kit.still('water of immersion', 'azarah', [{ at: wash, shape: kit.shape('bath water', () => model((m) => {
    m.turned([[1.13, 1.02], [0.85, 1.04], [0.68, 1.02], [0.59, 1.04], [0, 1.02]], 32, { color: linear(0x69bfd0) });
  })) }], false);
  const bowl = kit.still('immersing the mizrak', 'avodah_mizrak', [
    { shape: kit.shape('mizrak', mizrakShape), color: SILVER, at: besideSite(wash, 0.52, 0, 1.18) },
  ], false);
  return [
    piece(['regalim_pilgrims'], [kit.still('Olei Regel', 'azarah', pilgrims)]),
    piece(['regalim_reiyah_offerings'], [northOfferings(kit, site, false)]),
    piece(['regalim_shulchan_display'], [kit.still('four bearers', 'shulchan', bearers), lifted, steam.mesh], {
      update(t) {
        lifted.position.y = 0.068 * Math.sin(t * 0.95) + 0.012 * Math.sin(t * 2.1);
        steam.mesh.position.y = lifted.position.y;
        steam.update(t);
      },
    }),
    piece(['regalim_keilim_immersion'], [kit.still('Tevilas Keilim', 'azarah', [
      { shape: basin, at: wash }, { shape: attendant, at: besideSite(wash, 1.76, 0), turn: WEST },
      { shape: attendant, at: besideSite(wash, -1.45, 3), turn: EAST },
    ]), water, bowl], {
      hides: staticTrumpeters(era, wash[1]),
      update(t) {
        bowl.position.y = 0.37 * Math.cos(t * 1.45);
        water.position.y = 0.022 * Math.sin(t * 3.2);
      },
    }),
  ];
}

function buildPesachSheni(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const pilgrims = viewingLines(kit, site.loaves, 6, 'quiet');
  const lamb = kit.shape('regel lamb', () => model((m) => drawLamb(m, 'near')));
  for (const d of [-1, 1]) pilgrims.push({ shape: lamb, at: besideSite(site.loaves, -2.5, d * 2), turn: NORTH });

  // Pesachim 9:3 requires Hallel during both offerings. This close view isolates the handoff.
  const end = besideSite(site.bowlRow.to, era === 'bayis_shlishi' ? 1.8 : 0, 0);
  const count = isTent(era) ? 3 : 6;
  const chain: Living[] = [];
  for (const row of range(isTent(era) ? 1 : 2)) for (const i of range(count)) {
    chain.push({
      role: 'kohen', action: 'pass_bowl', at: besideSite(end, row * 2.2, (i + 1 - count) * 1.82),
      index: i, count, gap: 1.82 * AMAH, yaw: WEST, metal: row ? undefined : 'silverVessel',
      seed: 113 + row * count + i, source: 'avodah_mizrak', detail: 0.04,
    });
  }
  const passing = kit.living(chain);

  const square = easternSquare(era, site);
  const hearth = kit.shape('Iyar hearth and baskets', () => model((m) => {
    const roast = linear(0x974321);
    for (const i of range(16)) {
      const a = i * TAU / 16;
      m.ball(v3(Math.sin(a) * 1.42, 0.17, Math.cos(a) * 0.72), v3(0.32, 0.17, 0.25), TIN, 7, 3);
      m.ball(v3(Math.sin(i) * 0.89, 0.12, Math.cos(i * 3) * 0.34), v3(0.24, 0.12, 0.18), linear(i % 2 ? 0xe85416 : 0x722109));
    }
    for (const d of [-1, 1]) {
      m.box(d * 1.62, 0.64, 0, 0.1, 1.28, 0.12, DARK_WOOD);
      m.ball(v3(d * 0.62, 1.19, 0), v3(0.38, 0.38, 0.31), roast, 10, 5);
      for (const s of [-1, 1]) m.limb([v3(d * 0.64, 1.14, s * 0.22), v3(d * 0.82, 0.83, s * 0.29),
        v3(d * 0.39, 0.82, s * 0.25)], [0.13, 0.1, 0.065], 7, roast, true);
      m.within(frame(d * 0.78, 0, 1.76), () => {
        m.turned([[0.37, 0], [0.43, 0.16], [0.49, 0.29], [0.51, 0.39], [0.46, 0.41]], 16, {
          color: (i, a) => shade(STRAW, (Math.round(a * 16 / TAU) + i) % 2 ? 0.6 : 1),
        });
        if (d < 0) for (const i of range(6)) m.ball(v3(0, 0.29 + i * 0.055, 0), v3(0.44, 0.036, 0.43), CRUMB, 14, 3);
        else for (const i of range(12)) m.within(frame(0, 0.26, 0, i * 2.4, 0.48 + i * 0.05),
          () => m.ball(v3(0, 0.29, 0), v3(0.135, 0.35, 0.08), linear(i % 2 ? 0x709641 : 0x426735), 6, 3));
      });
    }
    m.limb([v3(-2, 1.24, 0), v3(2, 1.24, 0)], [0.055], 8, DARK_WOOD, true);
    m.ball(v3(0, 1.24, 0), v3(0.87, 0.33, 0.32), roast, 14, 6);
    m.ball(v3(1.16, 1.25, 0), v3(0.29, 0.24, 0.21), roast, 9, 4);
    for (const d of [-1, 1]) {
      m.box(0, 0.89, d * 3.2, 4.4, 0.12, 0.65, DARK_WOOD);
      for (const s of [-1, 1]) m.box(s * 1.87, 0.42, d * 3.2, 0.18, 0.84, 0.53, DARK_WOOD);
    }
  }));
  const family: Part[] = [{ shape: hearth, at: square }];
  const mother = kit.figure('Iyar guest', 'mid', { woman: 'holy', robe: 'dye', hat: 'veil', hatTint: LINEN, beard: 0 }, { seat: 0.95, right: [-0.25, 1.48, 0.66], left: [0.29, 1.45, 0.63], nod: 0.16 });
  for (const d of [-1, 1]) for (const s of [-1, 1]) family.push({
    shape: d === s ? mother : guestAtTable(kit), color: d === s ? womanDyeOf(d + 3) : dyeOf(s + 3),
    at: besideSite(square, s * 0.89, d * 3.2), turn: d > 0 ? NORTH : SOUTH,
  });
  const flames = kit.flames(range(7).map((i) => ({ at: toV3(besideSite(square, (i - 3) * 0.29, 0, 0.19)), size: 0.46 })), 113);
  return [
    piece(['psheni_pilgrims'], [kit.still('Iyar pilgrims', 'azarah', pilgrims)]),
    piece(['psheni_slaughter'], [passing.group], {
      update(t) { passing.update(t * 0.82); },
    }),
    piece(['psheni_hearth'], [kit.still('one night in Iyar', 'azarah', family), flames.mesh]),
  ];
}

function buildSheminiAtzeres(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const representative = kit.figure('Payis', 'mid', KOHEN, { right: [-0.46, 3.53, 0.49], left: [0.3, 2.01, 0.51], nod: -0.1 },
    (m, { right }) => { m.inMetal(() => m.ball(right.clone().add(v3(0, 0.12, 0)), 0.105, SILVER, 9, 4)); });
  // A broad half-ellipse on the narrow strip between the altar and the Duchan.
  const tent = isTent(era);
  const centre = tent ? besideSite(site.altar.center, 4.5, 0) : besideSite(site.altar.center, site.altar.foot + 1.6, 0);
  const watches = range(24).map((i) => {
    const u = i / 23 - 0.5;
    const a = Math.PI * u - 0.23 * Math.sin(TAU * u);
    const dx = (tent ? 6 : era === 'bayis_sheni' || era === 'bayis_sheni_ezra' ? 5 : 7) * Math.cos(a);
    const dz = (tent ? 12 : 15) * Math.sin(a);
    return { at: besideSite(centre, dx, dz), turn: heading(-dx, -dz) };
  });
  const kohen = kit.figure('Geshem', 'mid', KOHEN, { nod: -0.29, right: [-0.46, 2.7, 0.57], left: [0.46, 2.7, 0.57] });
  const assembly = viewingLines(kit, site.meeting, 8, 'rain');
  for (const i of range(tent ? 4 : 8)) assembly.push({
    shape: kohen, turn: EAST, at: besideSite(site.blessing, 0, (i - (tent ? 1.5 : 3.5)) * 1.82),
  });
  const rain = [site.meeting, site.blessing].map((at) => festivalMist(kit, at, true));
  return [
    piece(['shatzeres_twentyfour_watches'], [kit.many('twenty-four watches', 'azarah', representative, watches)], {
      hides: staticTrumpeters(era, centre[1]),
    }),
    piece(['shatzeres_single_bull'], [northOfferings(kit, site, true)]),
    piece(['shatzeres_geshem_assembly'], [kit.still('Tefillas Geshem', 'azarah', assembly), ...rain.map(({ mesh }) => mesh)], {
      update(t) { for (const veil of rain) veil.update(t); },
    }),
  ];
}

function buildMaamadTaanis(kit: Kit, era: TempleEraId, site: FestivalSite): Piece[] {
  const listeners = viewingLines(kit, besideSite(site.meeting, 0.72, 0), 8, 'quiet');
  const desk = kit.shape('Maaseh Bereishis', () => model((m) => drawLectern(m, 1.97, 1.65)));
  const reader = kit.figure('Maamad reader', 'close', MAN, { nod: 0.43, right: [-0.44, 2.15, 0.73], left: [0.48, 2.15, 0.74] });
  listeners.push({ shape: desk, at: besideSite(site.meeting, -2.66, 0), turn: WEST },
    { shape: reader, at: besideSite(site.meeting, -1.75, 0), turn: WEST, color: dyeOf(4) });

  // In the first and third Temples the centre aisle has no platform. Use the southern wing.
  const places = choirPlaces(era, site);
  const middle = era === 'bayis_rishon' || era === 'bayis_shlishi'
    ? places[3]! : besideSite(places[0]!, 0, -places[0]![2]);
  const horn = kit.figure('fast day shofar', 'close', { ...MAN, hair: GREY_HAIR }, {
    right: [-0.3, 2.86, 0.88], left: [0.16, 2.78, 0.44], nod: -0.1, curl: 1.25,
  }, (m) => { drawShofar(m); return [HORN.getPointAt(1)]; });
  const dir = v3(0, 0.28, 1).normalize();
  const trumpet = kit.figure('fast day trumpet', 'close', KOHEN, {
    right: [-0.09, 3.24, 0.82], left: [0.11, 3.12, 0.54], nod: -0.2,
  }, (m, { mouth }) => {
    drawTrumpet(m, mouth, dir, 'close', 1.94);
    return [mouth.clone().addScaledVector(dir, 1.94)];
  });
  // Mishnah Rosh Hashanah 3:4: on public fasts, two long silver trumpets stand in the middle flanked by curved rams' horns (shofaros).
  const blowers = [-1.5, -0.5, 0.5, 1.5].map((s, i) => ({
    shape: i === 1 || i === 2 ? trumpet : horn,
    at: besideSite(middle, 0, s * 1.9),
    turn: EAST,
  }));
  const rings = soundRings(kit, blowers.map((man, i) => {
    const isTrumpet = i === 1 || i === 2;
    return {
      from: tipsOf(man.shape)[0]!.clone().applyMatrix4(spotMatrix(man)),
      to: dir.clone().applyAxisAngle(UP, EAST),
      births: range(isTrumpet ? 11 : 4).map((n) => n * 0.06),
      color: isTrumpet ? TRUMPET_SOUND : SHOFAR_SOUND,
      size: isTrumpet ? 0.87 : 0.52,
    };
  }), 9, 3);

  const square = easternSquare(era, site);
  const ark = kit.shape('cedar Teivah', () => model((m) => {
    const cedar = linear(0x935331);
    for (const d of [-1, 1]) for (const s of [-1, 1]) m.box(d * 0.97, 0.2, s * 0.42, 0.19, 0.4, 0.19, DARK_WOOD);
    m.box(0, 1.39, 0, 2.2, 2.13, 1, cedar);
    for (const h of [0.39, 2.48]) m.box(0, h, 0, 2.37, 0.15, 1.15, DARK_WOOD);
    for (const d of [-1, 1]) m.limb([v3(-1.94, 0.72, d * 0.55), v3(1.94, 0.72, d * 0.55)], [0.07], 8, cedar, true);
    for (const i of range(15)) {
      const x = (i - 7) * 0.125;
      m.box(x, 1.46, 0.54 + Math.cos(i * 2) * 0.035, 0.128, 1.86, 0.09, shade(LINEN, i % 2 ? 0.86 : 1));
    }
    for (const i of range(20)) m.ball(v3(0.78 * Math.sin(i), 2.56, 0.29 * Math.cos(i * 4)),
      v3(0.24, 0.041, 0.16), shade(TIN, 0.8 + (i % 4) * 0.09), 7, 3);
  }));
  const congregation = viewingLines(kit, besideSite(square, 4, 0), 18, 'quiet');
  congregation.push({ shape: ark, at: square, turn: EAST });
  for (const d of [-1, 1]) congregation.push({ shape: elderWithStaff(kit), color: dyeOf(d + 4), at: besideSite(square, 0.6, d * 2.65), turn: WEST });
  return [
    piece(['maamad_delegates'], [kit.still('Maaseh Bereishis', 'lebanon_cedar', listeners)]),
    piece(['maamad_fast_horn'], [kit.still('the trumpets prolong their note', 'avodah_chatzotzros', blowers), rings], {
      hides: staticTrumpeters(era, site.altar.center[1]),
    }),
    piece(['maamad_prayer_ark'], [kit.still('Teivah in the square', 'lebanon_cedar', congregation)]),
  ];
}

// Personal offerings. The gate passage and the paving inside it are at different
// levels in the Second Temple. Keep the two sides separate even for close shots.
function riteGate(era: TempleEraId, s: FestivalSite): { inside: Vec3; outside: Vec3 } {
  if (isTent(era)) return { inside: [-40, s.meeting[1], 0], outside: [-38, s.ox[1], 0] };
  if (era === 'bayis_rishon') return { inside: [24, s.meeting[1], 0], outside: [28.8, s.ox[1], 0] };
  if (era === 'bayis_shlishi') return { inside: [49, s.meeting[1], -2], outside: [51, s.meeting[1], -2] };
  return { inside: [24, s.meeting[1], 0], outside: [25.7, s.meeting[1] - (era === 'bayis_sheni' ? 0.02 : 0), 0] };
}

/** A woman who comes to the gate or the court. She keeps her long veil in the time to come too. */
const veiledGuest = (era: TempleEraId): Garb => ({ woman: 'holy', robe: 'dye', hat: 'veil', hatTint: LINEN, beard: 0, modern: era === 'bayis_shlishi' ? 'woman' : undefined });
const visitor: Garb = { ...MAN, feet: true };

function riteCast(kit: Kit, source: string) {
  const priest = kit.figure('court attendant', 'near', KOHEN, { right: [-0.37, 2.2, 0.6], left: [0.38, 2, 0.55] });
  const guest = kit.figure('court visitor', 'near', visitor, { nod: 0.1, right: [-0.34, 2, 0.51], left: [0.3, 2, 0.5] });
  const elder = kit.figure('welcoming elder', 'close', { ...visitor, beard: 0.35, hair: GREY_HAIR },
    { right: [-0.61, 2.88, 0.72], left: [0.55, 2.36, 0.6] });
  const welcome = (at: Vec3, shape = guest) => kit.still('welcomed in the court', source, [
    { at, shape, turn: WEST, color: dyeOf(4) },
    { at: besideSite(at, -2, 0), shape: priest, turn: EAST },
    ...[-1, 1].map((d, i) => ({ at: besideSite(at, -1, d * 1.75), shape: elder, turn: d > 0 ? NORTH : SOUTH, color: dyeOf(i) })),
  ]);
  return { priest, guest, welcome };
}

function logShemen(m: Model, hand: V3): void {
  m.inMetal(() => m.within(frame(hand.x, hand.y, hand.z), () => {
    m.turned([[0, -0.2], [0.14, -0.2], [0.2, -0.04], [0.17, 0.13], [0.08, 0.22], [0.09, 0.36],
      [0.12, 0.39], [0.065, 0.39], [0.06, 0.31], [0, 0.3]], 16, { color: GOLD });
    m.ball(v3(0, 0.32, 0), v3(0.062, 0.01, 0.062), CRUST);
  }));
}

function palmBasket(m: Model): void {
  m.turned([[0, 0], [0.42, 0], ...range(9).map((i): [number, number] => [0.43 + i * 0.02, 0.05 + i * 0.052]),
    [0.55, 0.47], [0.49, 0.31], [0, 0.31]], 32, {
    color: (i, a) => shade(STRAW, (i + Math.round(a * 32 / TAU)) % 2 ? 0.64 : 1),
  });
}

function nazirBread(m: Model, x: number, y: number, flat: boolean): void {
  m.ball(v3(x, y, 0), v3(0.245, flat ? 0.021 : 0.054, 0.31), flat ? CRUMB : CRUST, 16, 5);
  for (const d of [-1, 0, 1]) m.ball(v3(x + d * 0.09, y + (flat ? 0.019 : 0.05), 0), v3(0.014, 0.006, 0.11), TOAST);
}

function barleyPan(m: Model): void {
  m.inMetal(() => m.turned([[0, 0], [0.24, 0], [0.46, 0.17], [0.48, 0.23], [0.41, 0.21], [0, 0.1]], 18, { color: GOLD }));
  m.ball(v3(0, 0.18, 0), v3(0.42, 0.11, 0.42), GRAIN);
}

// Deform only the forward sleeves and hands of the merged pair. The offering
// follows the same displacement while the feet remain on the paving.
function jointWave(kit: Kit, at: Vec3, kind: 'asham' | 'zeroa' | 'barley') {
  const source = kind === 'zeroa' ? 'tiglachas_hanazir_rite' : kind === 'asham' ? 'taharas_hametzora_rite' : 'seder_hasotah_rite';
  const pair = [visitor, KOHEN].map((garb, i): Part => {
    const y = 2.26 - i * 0.15;
    const shape = kit.figure('waving ' + kind + i, 'near', !i && kind === 'barley' ? veiledGuest(kit.era) : garb, {
      lean: 0.08, nod: 0.22, right: [-0.24, y, 0.89], left: [0.24, y, 0.89],
      palms: { right: [0, 1, 0], left: [0, 1, 0] },
    });
    const adjacent = kind === 'zeroa';
    const z = adjacent ? (i ? -0.57 : 0.57) : 0;
    const x = adjacent ? 0.8 : i ? -1 : 1;
    return { shape, at: besideSite(at, x, z), turn: heading(-x, -z), color: i ? WHITE : dyeOf(2) };
  });
  const hands = kit.still('hands beneath hands', source, pair);
  const prop = kit.shape('waved ' + kind, () => model((m) => {
    if (kind === 'asham') {
      m.within(frame(0, -0.31, 0, 0, 0, 0, 0.73), () => drawLamb(m, 'near'));
      logShemen(m, v3(0.05, 0.19, -0.61));
    } else if (kind === 'zeroa') {
      nazirBread(m, -0.18, 0.08, false);
      nazirBread(m, 0.18, 0.08, true);
      m.limb([v3(-0.31, 0.2, 0), v3(0, 0.26, 0), v3(0.32, 0.2, 0.04)], [0.05, 0.15, 0.09], 10, linear(0x995430), true);
      m.ball(v3(-0.32, 0.2, 0), v3(0.07, 0.065, 0.065), LINEN);
    } else {
      barleyPan(m);
    }
  }));
  const load = kit.still('Tenufah ' + kind, source, [{ shape: prop, at: besideSite(at, 0, 0, 2.33) }]);
  const p = hands.geometry.getAttribute('position') as THREE.BufferAttribute;
  p.setUsage(THREE.DynamicDrawUsage);
  const moving: { i: number; weight: number; x: number; y: number; z: number }[] = [];
  for (let i = 0; i < p.count; i++) {
    const weight = THREE.MathUtils.smoothstep(0.62 - Math.hypot(p.getX(i) - at[0], p.getZ(i) - at[2]), 0, 0.37);
    if (weight && Math.abs(p.getY(i) - at[1] - 2.25) < 0.68) moving.push({ i, weight, x: p.getX(i), y: p.getY(i), z: p.getZ(i) });
  }
  return { hands, load, update(t: number) {
    const step = (t * 0.78) % 6;
    const pulse = Math.sin(Math.PI * step);
    const d = pulse * Math.abs(pulse) * 0.15;
    load.position.set(step < 2 ? d : 0, step >= 4 ? d : 0, step >= 2 && step < 4 ? -d : 0);
    for (const { i, weight, x, y, z } of moving) p.setXYZ(i, x + weight * load.position.x, y + weight * load.position.y, z + weight * load.position.z);
    p.needsUpdate = true;
  } };
}

function buildTaharasHaMetzora(kit: Kit, era: TempleEraId, s: FestivalSite): Piece[] {
  const source = 'taharas_hametzora_rite';
  const { welcome } = riteCast(kit, source);
  const field = s.field;
  const basin = kit.shape('spring water', () => model((m) => {
    m.turned([[0, 0], [0.42, 0], [0.68, 0.38], [0.75, 0.61], [0.67, 0.62], [0.56, 0.34], [0, 0.19]], 22, { color: CLAY });
    m.ball(v3(0, 0.51, 0), v3(0.63, 0.03, 0.63), linear(0x73b9c7), 20, 4);
    m.within(frame(0.98, 0, 0), () => drawDove(m, true));
  }));
  const bundle = kit.figure('cedar hyssop and scarlet', 'near', KOHEN, { lean: 0.34, nod: 0.4, right: [-0.18, 1.72, 0.92] },
    (m, { right }) => { m.within(frame(right.x, right.y, right.z, 0, -0.4), () => drawBundle(m)); });
  const flying = kit.shape('bird over the field', () => model((m) => {
    drawDove(m, true);
    for (const d of [-1, 1]) for (const i of range(6)) m.limb([v3(0, 0.16, 0), v3(d * 0.31, 0.29, 0.1 - i * 0.04),
      v3(d * (0.69 - 0.04 * i), 0.42, 0.04 - i * 0.06)], [0.05, 0.063, 0.009], 6, shade(LINEN, 1 - i * 0.04), true);
  }));
  const bird = kit.still('released bird', source, [{ shape: flying, at: [0, 0, 0], turn: EAST }]);
  const glint = kit.still('spring reflection', source, [{ at: besideSite(field, 0, 0, 0.545),
    shape: kit.shape('spring glint', () => model((m) => m.ball(v3(0, 0, 0), v3(0.24, 0.009, 0.033), WHITE))) }]);
  const chambers = era === 'bayis_sheni' || era === 'bayis_sheni_ezra';
  // lishkos(): b = west + 7, first upper step b + 0.9 .. b + 1.7.
  const rim: Vec3 = chambers ? [ERA_LAYOUT.bayis_sheni.nashim.x0 + 28.3, s.gathering[1] + (era === 'bayis_sheni' ? 1.22 : 1.2), -47.5] : besideSite(easternSquare(era, s), 2, -6);
  const towel = kit.figure('linen towel', 'near', visitor, { left: [0.31, 2.12, 0.55], right: [-0.31, 2.12, 0.55] }, (m) => {
    for (const i of range(10)) m.box((i - 4.5) * 0.073, 1.66, 0.61 + 0.022 * Math.sin(i * 2), 0.078, 0.98, 0.05, shade(LINEN, i % 2 ? 1 : 0.89));
  });
  const bath: Part[] = [{ shape: towel, at: rim, turn: WEST, color: dyeOf(2) }];
  // Ezra has plain paving here, and a lamp at (52, -47.5). Keep the
  // temporary bath east of that lamp, with the same upper tread as Herod.
  if (era === 'bayis_sheni_ezra') bath.push({
    at: besideSite(rim, 0, 0, -1.2), shape: kit.shape('Ezra immersion steps', () => model((m) => {
      for (const i of range(3)) {
        const h = 1.2 - i * 0.4;
        m.box(i * 0.8, h / 2, 0, 0.8, h, 3.2, LINEN);
      }
      for (const d of [-1, 1]) {
        m.box(-1.8, 0.6, d * 1.43, 2.8, 1.2, 0.34, LINEN);
        m.box(-1.8 + d * 1.23, 0.6, 0, 0.34, 1.2, 2.52, LINEN);
      }
      m.box(-1.8, 0.48, 0, 2.12, 0.96, 2.52, linear(0x76afbb));
    })),
  });
  if (!chambers) bath.push({ at: besideSite(rim, -2, 0), shape: kit.shape('stone wash basin', () => model((m) => {
    m.turned([[0, 0], [0.68, 0], [0.91, 0.9], [0.78, 0.91], [0.61, 0.24], [0, 0.24]], 20, { color: LINEN });
    m.ball(v3(0, 0.74, 0), v3(0.74, 0.025, 0.74), BLUE);
  })) });
  const wave = jointWave(kit, s.loaves, 'asham');
  const gate = riteGate(era, s);
  const waiting = kit.figure('outside the threshold', 'near', visitor, { lean: 0.19, right: [-0.24, 2.18, 0.98] });
  const oil = kit.figure('Log Shemen', 'near', KOHEN, { left: [0.32, 2.32, 0.81] }, (m, { left }) => logShemen(m, left));
  const bowl = kit.figure('Behonos', 'near', KOHEN, { left: [0.26, 2.24, 0.67], right: [-0.34, 2.44, 0.87] });
  const sprinkling = kit.figure('seven sprinklings', 'near', KOHEN, { left: [0.33, 2.25, 0.64], right: [-0.33, 2.59, 0.99] },
    (m, { left, right }) => { logShemen(m, left); return [right]; });
  const finger = kit.still('right forefinger', source, [{ at: [0, 0, 0], shape: kit.shape('forefinger', () => model((m) =>
    m.limb([v3(0, 0, 0), v3(-0.22, 0, 0)], [0.031, 0.022], 7, linear(0xb47d58), true))) }]);
  finger.position.copy(tipsOf(sprinkling)[0]!).applyAxisAngle(UP, WEST).add(toV3(s.loaves));
  const drops = kit.still('oil droplets', source, [{ at: [0, 0, 0], shape: kit.shape('oil beads', () => model((m) => {
    for (const i of range(4)) m.ball(v3(i * 0.063, i * 0.025, 0.03 * Math.sin(i)), v3(0.045, 0.03, 0.03), GOLD);
  })) }]);
  return [
    piece(['metzora_birds_basin'], [kit.still('spring water and cedar', source, [
      { at: field, shape: basin }, { at: besideSite(field, 0, -1.24), shape: bundle },
    ]), bird, glint], { update(_, t) {
      const u = t % 9 / 9;
      bird.position.set(field[0] + 14 * u, field[1] + 1 + 8 * u + 0.13 * Math.sin(t * 5), field[2] - 4 * u * u);
      bird.rotation.x = Math.sin(t * 4) * 0.24;
      bird.scale.setScalar(Math.min(1, u * 24, (1 - u) * 15));
      glint.position.z = 0.31 * Math.sin(t * 2);
    } }),
    piece(['metzora_mikveh_chamber'], [kit.still('preparation for immersion', source, bath)]),
    piece(['metzora_asham_wave'], [wave.hands, wave.load], wave),
    piece(['metzora_nikanor_threshold'], [kit.still('at the boundary', source, [
      { at: gate.outside, shape: waiting, turn: WEST, color: dyeOf(4) },
      { at: besideSite(gate.inside, 0, -0.7), shape: bowl, turn: EAST },
      { at: besideSite(gate.inside, 0.72, -0.96, 2.38), shape: kit.shape('Behonos mizrak', mizrakShape), color: GOLD },
      { at: besideSite(gate.inside, 0, 0.75), shape: oil, turn: EAST },
    ])]),
    piece(['metzora_oil_sprinkle'], [kit.still('toward the Sanctuary', source, [{ shape: sprinkling, at: s.loaves, turn: WEST }]), finger, drops], {
      unless: ['metzora_asham_wave'],
      update(_, t) {
        const phase = t % 8;
        const u = phase % 1;
        finger.rotation.z = phase < 7 ? -0.68 * Math.sin(TAU * u) : 0;
        drops.visible = phase < 7;
        drops.position.copy(finger.position).addScaledVector(UP, u * (1.2 - 1.75 * u));
        drops.position.x -= 0.22 + 1.6 * u;
        drops.scale.setScalar(Math.sin(Math.PI * u));
      },
    }),
    piece(['metzora_restored_crowd'], [welcome(chambers ? [20, s.meeting[1], 0] : s.meeting)]),
  ];
}

function buildTiglachasHaNazir(kit: Kit, era: TempleEraId, s: FestivalSite): Piece[] {
  const source = 'tiglachas_hanazir_rite';
  const { priest, welcome } = riteCast(kit, source);
  const north = besideSite(s.staves, 0, era === 'shiloh' ? 1 : 0);
  const offerings: Part[] = range(3).map((i) => ({
    at: besideSite(north, (i - 1) * 1.8, 0), size: [1.08, 0.94, 1.22][i]!,
    shape: kit.shape('Nazir offering ' + i, () => model((m) => drawLamb(m, 'near', [WOOL, FLEECE, linear(0xbb996e)][i]!, i === 2 ? 'ram' : undefined))),
  }));
  for (const d of [-1, 1]) offerings.push({ shape: priest, at: besideSite(north, d * 1.45, 2.55), turn: NORTH });
  offerings.push({ at: besideSite(north, 0, 2.24), shape: kit.shape('ten Challos and ten Rekikin', () => model((m) => {
    palmBasket(m);
    for (const i of range(10)) {
      nazirBread(m, -0.245, 0.37 + 0.096 * i, false);
      nazirBread(m, 0.245, 0.345 + 0.043 * i, true);
    }
  })) });
  const chambers = era === 'bayis_sheni' || era === 'bayis_sheni_ezra';
  // First of the five pots in lishkos(): east - 9, south - 6. Its lip is 2.7 above the flagstone.
  const pot: Vec3 = chambers ? [ERA_LAYOUT.bayis_sheni.nashim.x1 - 29, s.gathering[1] + (era === 'bayis_sheni' ? 0.02 : 0), 41.5] : easternSquare(era, s);
  const hearth: Part[] = [{ at: besideSite(pot, -2.4, -0.75), shape: priest, turn: EAST }];
  if (era !== 'bayis_sheni') hearth.push({ at: pot, shape: kit.shape('bronze pot and hearth', () => model((m) => {
    for (const i of range(9)) {
      const a = i * TAU / 9;
      m.within(frame(Math.sin(a), 0, Math.cos(a), a), () => m.box(0, 0.43, 0, 0.54, 0.86, 0.47, TIN));
    }
    m.inMetal(() => m.turned([[0, 0.8], [0.99, 0.86], [1.25, 1.56], [1.06, 2.53], [1.19, 2.66], [1.01, 2.7],
      [0.94, 2.32], [0, 2.27]], 24, { color: BRONZE }));
    m.ball(v3(0, 2.35, 0), v3(0.96, 0.03, 0.96), TOAST);
  })) });
  const steam = festivalMist(kit, besideSite(pot, 0, 0, 2.69), false);
  (steam.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xeeeef5);
  const ember = kit.own(new THREE.MeshBasicMaterial({ color: 0xff6611 }));
  const coals = kit.many('glowing embers', source, kit.own(new THREE.SphereGeometry(0.115, 7, 4)),
    range(18).map((i) => ({ at: besideSite(pot, 0.56 * Math.sin(i * 2.4), 0.55 * Math.cos(i * 2.4), 0.34 + 0.06 * Math.sin(i)) })),
    { material: ember });
  const fire = kit.still('cooking Shelamim', source, hearth);
  const shears = kit.figure('bronze shears', 'near', KOHEN, { right: [-0.32, 2.52, 0.8] }, (m, { right }) => {
    m.inMetal(() => m.within(frame(right.x, right.y, right.z), () => {
      for (const d of [-1, 1]) {
        const loop = range(13).map((i) => v3(d * 0.074 + 0.068 * Math.cos(i * TAU / 12), 0.091 * Math.sin(i * TAU / 12), 0));
        m.limb(loop, loop.map(() => 0.016), 5, BRONZE);
        m.limb([v3(d * 0.07, 0.09, 0), v3(0, 0.21, 0), v3(-d * 0.12, 0.55, 0)], [0.016, 0.04, 0.006], 6, BRONZE, true);
      }
    }));
  });
  const nazir = kit.figure('casting the lock', 'near', visitor, { right: [-0.32, 2.08, 0.95], lean: 0.19, nod: 0.35 }, (_, { right }) => [right]);
  const release = tipsOf(nazir)[0]!.clone().add(toV3(besideSite(pot, 0.32, -3.1)));
  const lock = kit.still('lock of hair', source, [{ at: [0, 0, 0], shape: kit.shape('curl', () => model((m) => {
    for (const i of range(5)) m.limb([v3(0, 0.16, 0), v3(0.05, 0, i * 0.02), v3(-0.09, -0.13, 0), v3(-0.1, -0.18, 0.07)],
      [0.028, 0.03, 0.02, 0.008], 5, shade(DARK_HAIR, 1 + i * 0.3), true);
  })) }]);
  const wave = jointWave(kit, s.loaves, 'zeroa');
  const cup = kit.figure('silver wine cup', 'near', visitor, { right: [-0.32, 2.54, 0.8] }, (m, { right }) => {
    m.inMetal(() => m.within(frame(right.x, right.y, right.z), () => {
      m.turned([[0, -0.15], [0.13, -0.15], [0.033, -0.1], [0.033, 0.07], [0.15, 0.16], [0.18, 0.36], [0.16, 0.36], [0, 0.14]], 16, { color: SILVER });
      m.ball(v3(0, 0.31, 0), v3(0.14, 0.012, 0.14), VELVET);
    }));
  });
  return [
    piece(['nazir_animals_basket'], [kit.still('three offerings and twenty loaves', 'mizbeach_haolah', offerings)]),
    piece(['nazir_cauldron_hearth', 'nazir_shearing'], [fire, coals, steam.mesh], { update(t) {
      steam.update(t);
      ember.color.setRGB(1.4, 0.17 + 0.09 * Math.sin(9 * t), 0.015);
    } }),
    piece(['nazir_shearing'], [kit.still('beside the pot', source, [
      { at: besideSite(pot, 0.32, -3.1), shape: nazir, color: dyeOf(4) },
      { at: besideSite(pot, 1.98, -2.56), shape: shears, turn: WEST },
    ]), lock], { update(_, t) {
      // Enter through the north gap between supports, below the belly of the pot.
      const u = Math.min(1, t % 4 / 1.8);
      lock.position.set(lerp(release.x, pot[0], u), lerp(release.y, pot[1] + 0.4, Math.min(1, u * 1.52) ** 2),
        lerp(release.z, pot[2] - 0.47, u ** 3));
      lock.rotation.x = u * 5;
      lock.scale.setScalar(Math.min(1, (1 - u) * 6));
    } }),
    piece(['nazir_tenufah_hands'], [wave.hands, wave.load], wave),
    piece(['nazir_restored_joy'], [welcome(chambers ? [20, s.meeting[1], 0] : s.meeting, cup)]),
  ];
}

function buildSederHaSotah(kit: Kit, era: TempleEraId, s: FestivalSite): Piece[] {
  const source = 'seder_hasotah_rite';
  const { guest, priest } = riteCast(kit, source);
  const woman = kit.figure('veiled visitor', 'near', veiledGuest(era),
    { right: [-0.27, 2.04, 0.49], left: [0.27, 2.04, 0.49], nod: 0.09 });
  const gate = riteGate(era, s);
  const tablet = kit.shape('gold tablet on cedar', () => model((m) => {
    m.box(0, 0.11, 0, 1.48, 0.22, 0.88, LINEN);
    for (const d of [-1, 1]) m.box(0.49 * d, 1.58, 0, 0.14, 2.75, 0.14, DARK_WOOD);
    m.inMetal(() => {
      m.box(0, 2.35, 0.12, 1.42, 1.73, 0.09, GOLD);
      for (const d of [-1, 1]) {
        m.box(d * 0.66, 2.35, 0.18, 0.06, 1.68, 0.04, CRUMB);
        m.box(0, 2.35 + d * 0.8, 0.18, 1.31, 0.055, 0.04, CRUMB);
      }
      // Recessed lines suggest writing without reproducing sacred text.
      for (const i of range(12)) for (const j of range(4)) m.box(0.44 - 0.29 * j, 2.98 - i * 0.115, 0.168,
        0.19 + 0.05 * Math.sin(i + j * 2), 0.032, 0.012, TOAST);
    });
  }));
  const paili = (m: Model) => {
    m.turned([[0, 0], [0.13, 0], [0.22, 0.23], [0.23, 0.37], [0.2, 0.38], [0.17, 0.22], [0, 0.06]], 18, { color: CLAY });
    m.ball(v3(0, 0.31, 0), v3(0.19, 0.014, 0.19), linear(0x7ca9b1), 14, 4);
  };
  const tent = isTent(era);
  const first = era === 'bayis_rishon';
  const third = era === 'bayis_shlishi';
  const laver = third ? KIYOR.position : first ? ERA_LAYOUT.bayis_rishon.sea : ERA_LAYOUT[era].kiyor;
  const draw: Vec3 = [laver[0] + (first ? 6.4 : tent ? 2.1 : 3.1), s.altar.center[1], laver[2]];
  // Sotah 2:2. A square amah on the right upon entering the Sanctuary.
  const floor = s.heichalTile;
  const drawing = kit.figure('drawing water', 'near', KOHEN, { right: [-0.16, 1.49, 0.89], left: [0.17, 1.49, 0.89], lean: 0.56, nod: 0.26 },
    (m, { right }) => {
      m.within(frame(0, right.y - 0.13, right.z), () => paili(m));
      return [v3(0, right.y + 0.18, right.z)];
    });
  const water = kit.still('water in the Paili', source, [{
    at: [0, 0, 0], shape: kit.shape('water ripple', () => model((m) => m.ball(v3(0, 0, 0), v3(0.17, 0.021, 0.17), SILVER))),
  }]);
  water.position.copy(tipsOf(drawing)[0]!).applyAxisAngle(UP, WEST).add(toV3(draw));
  const slab = new THREE.BoxGeometry(1, 0.13, 1).translate(0, 0.065, 0);
  const tile = kit.solid('lifted square of marble', source, 'avneiShish', [slab]);
  slab.dispose();
  const ring = kit.still('bronze lift ring', source, [{ at: [0, 0, 0], shape: kit.shape('lift ring', () => model((m) => {
    const points = range(21).map((i) => v3(0.14 * Math.cos(i * TAU / 20), 0.26 + 0.14 * Math.sin(i * TAU / 20), 0));
    m.inMetal(() => m.limb(points, points.map(() => 0.028), 7, BRONZE));
  })) }]);
  const cover = new THREE.Group();
  cover.add(tile, ring);
  const earth = kit.shape('earth beneath the stone', () => model((m) => {
    m.box(0, 0.012, 0, 1, 0.024, 1, linear(0x865535));
    for (const i of range(40)) m.ball(v3(0.44 * Math.sin(i * 5), 0.026, 0.44 * Math.cos(i * 3)), v3(0.055, 0.026, 0.044), shade(CLAY, 0.65 + i % 4 * 0.13));
  }));
  const desk = gate.inside;
  const writing = kit.figure('parchment and reed', 'near', KOHEN, { left: [0.53, 2.12, 0.69], right: [-0.25, 2.23, 0.78], lean: 0.13, nod: 0.39 },
    (m, { right }) => {
      m.limb([v3(-0.17, 2, 0.89), right, right.clone().add(v3(-0.19, 0.37, -0.08))], [0.008, 0.022, 0.018], 6, STRAW, true);
      m.box(0, 1.96, 0.92, 1.16, 0.034, 0.68, LINEN);
      for (const d of [-1, 1]) m.limb([v3(d * 0.58, 2.02, 0.56), v3(d * 0.58, 2.02, 1.28)], [0.078, 0.078], 12, CRUMB, true);
      for (const i of range(6)) m.box(0.03, 1.98, 0.69 + 0.088 * i, 0.84 - 0.04 * (i % 3), 0.006, 0.02, DARK_WOOD);
    });
  const lectern = kit.shape('marble lectern and Paili', () => model((m) => {
    m.box(0, 0.1, 0, 1.62, 0.2, 0.91, LINEN);
    m.box(0, 1, 0, 0.65, 1.6, 0.58, LINEN);
    m.box(0, 1.865, 0, 2.32, 0.15, 1, LINEN);
    m.within(frame(0.87, 1.94, 0), () => paili(m));
  }));
  const light = kit.many('light on the water', source, kit.own(new THREE.SphereGeometry(0.037, 6, 4)), range(15).map(() => ({ at: desk })),
    { material: kit.own(new THREE.MeshBasicMaterial({ color: 0xffcc60, transparent: true, opacity: 0.74, depthWrite: false, blending: THREE.AdditiveBlending })),
      reach: new THREE.Box3().setFromCenterAndSize(toV3(desk), v3(6, 8, 6)) });
  const wave = jointWave(kit, s.loaves, 'barley');
  const corner = besideSite(s.altar.center, -s.altar.foot, s.altar.foot);
  const approach = besideSite(corner, -1.21, 1.21);
  const pan = kit.figure('Hagashah at the southwest corner', 'near', KOHEN, { right: [-0.24, 2.19, 0.98], left: [0.24, 2.19, 0.98] },
    (m) => {
      m.within(frame(0, 2.25, 1.12), () => barleyPan(m));
    });
  const basket = kit.shape('Egyptian palm basket', () => model((m) => {
    palmBasket(m);
    m.ball(v3(0, 0.39, 0), v3(0.53, 0.13, 0.53), GRAIN);
    for (const i of range(48)) m.ball(v3(0.43 * Math.sin(i) * Math.cos(i * 3), 0.5, 0.38 * Math.sin(i * 3)),
      v3(0.036, 0.024, 0.028), shade(STRAW, i % 2 ? 1 : 0.78));
  }));
  // An attendant tips the coarse meal from the palm basket into the pan
  // before the waving. His hands stay at the pivot under the basket's base.
  const attendant = kit.figure('meal from the basket', 'near', KOHEN, {
    right: [-0.29, 2.93, 0.89], left: [0.29, 2.93, 0.89], nod: -0.08,
  });
  const pour = kit.still('transfer of barley', source, [
    { at: besideSite(s.loaves, 0, 1.68), shape: attendant, turn: NORTH },
    { at: besideSite(s.loaves, 0, 0.78, 2.96), shape: basket, matrix: frame(s.loaves[0], s.loaves[1] + 2.96, s.loaves[2] + 0.78, 0, -1.28, 0, 0.84) },
  ]);
  const grains = kit.many('falling barley meal', source, kit.shape('coarse grains', () => model((m) =>
    m.ball(v3(0, 0, 0), v3(0.033, 0.027, 0.035), GRAIN, 5, 3))), range(28).map(() => ({ at: s.loaves })),
    { reach: new THREE.Box3().setFromCenterAndSize(toV3(s.loaves), v3(4, 8, 4)) });
  const peace = easternSquare(era, s);
  const blessing = kit.figure('blessing of peace', 'near', KOHEN, { right: [-0.51, 3.02, 0.76], left: [0.51, 3.02, 0.76] });
  const sun = festivalMist(kit, besideSite(peace, 0, 0, 2.75), false);
  return [
    piece(['sotah_gazis_court'], sanhedrinCourt(kit, era, s)),
    piece(['sotah_nikanor_place'], [kit.still('at the eastern gate', source, [
      { at: gate.outside, shape: woman, turn: WEST, color: womanDyeOf(3) },
      { at: besideSite(gate.outside, 0, 1.63), shape: guest, turn: WEST, color: dyeOf(1) },
      { at: gate.inside, shape: priest, turn: EAST },
      { at: besideSite(gate.inside, 0, -2.1), shape: tablet, turn: EAST },
    ])]),
    piece(['sotah_water_earth'], [kit.still('water and Sanctuary earth', source, [
      { at: draw, turn: WEST, shape: drawing }, { at: floor, shape: earth },
    ]), cover, water], { update(t) {
      const lift = 0.64 + 0.22 * Math.sin(t * 1.7);
      water.scale.setScalar(lift);
      cover.position.set(floor[0] - lift, floor[1] + lift, floor[2]);
      cover.rotation.z = -0.49;
    } }),
    piece(['sotah_scroll_vessel'], [kit.still('parchment and vessel', source, [
      { at: besideSite(desk, 0, -0.92), shape: writing }, { at: desk, shape: lectern },
    ]), light], { unless: ['sotah_nikanor_place'], update(t) {
      for (let i = 0; i < light.count; i++) {
        const u = (i / light.count + t * 0.42) % 1;
        light.setMatrixAt(i, frameInto(_frameMatA, desk[0] + 0.87 * u, desk[1] + 2 + u * 0.25 + Math.sin(u * Math.PI) * 0.84,
          desk[2] + Math.sin(i) * 0.12, 0, 0, 0, Math.sin(u * Math.PI)));
      }
      light.instanceMatrix.needsUpdate = true;
    } }),
    piece(['sotah_barley_offering'], [wave.hands, wave.load, pour, grains,
      kit.still('Hagashah', source, [{ at: approach, shape: pan, turn: 0.75 * Math.PI }])], { update(_, t) {
      const phase = t % 10;
      pour.visible = grains.visible = phase < 2.3;
      wave.update(Math.max(0, phase - 2.3));
      if (!grains.visible) return;
      for (let i = 0; i < grains.count; i++) {
        const u = (i * 0.618 + phase * 2.2) % 1;
        grains.setMatrixAt(i, frameInto(_frameMatA, s.loaves[0] + 0.12 * Math.sin(i), s.loaves[1] + 3.02 - 0.46 * u * u,
          s.loaves[2] + 0.22 - 0.24 * u, 0, 0, 0, 1));
      }
      grains.instanceMatrix.needsUpdate = true;
    } }),
    piece(['sotah_blessing_peace'], [kit.still('peace in the home', source, [
      { at: besideSite(peace, 0, -0.87), shape: guest, color: dyeOf(1), turn: -0.46 },
      { at: besideSite(peace, 0, 0.87), shape: woman, color: womanDyeOf(3), turn: NORTH + 0.46 },
      { at: besideSite(peace, -2.15, 0), shape: blessing, turn: EAST },
    ]), sun.mesh], { update: sun.update }),
  ];
}

// ---------------------------------------------------------------------------
// Treasury, workshops, investiture and the court
// ---------------------------------------------------------------------------

// Workshop and treasury pieces use local coordinates in amos. Only moving tools
// and effects need their own draw calls.
const marble = linear(0xd9cbb5);
const secondHouse = (era: TempleEraId) => era === 'bayis_sheni' || era === 'bayis_sheni_ezra';
const place = (shape: THREE.BufferGeometry, x: number, z: number, turn = SOUTH, color = WHITE): Part =>
  ({ shape, at: [x, 0, z], turn, color });

function tableau(kit: Kit, key: EventStagingKey, source: string, at: Vec3, cast: Part[], draw?: (m: Model) => void,
  extras: THREE.Object3D[] = [], update?: Piece['update']): Piece {
  if (draw) cast.push(place(kit.own(model(draw)), 0, 0));
  const scene = kit.still(key, source, cast);
  scene.position.set(...at);
  return piece([key], [scene, ...extras], { update });
}

function worktop(m: Model, width: number, surface: RGB): void {
  m.box(0, 1.62, 0, width, 0.16, 1.55, surface);
  for (const x of [-1, 1]) for (const z of [-1, 1])
    m.box(x * (width / 2 - 0.2), 0.77, z * 0.56, 0.21, 1.54, 0.21, surface);
}

function balance(m: Model): void {
  m.inMetal(() => {
    m.turned([[0.23, 0], [0.2, 0.07], [0.04, 0.16], [0.04, 1], [0, 1.1]], 12, { color: BRONZE });
    m.box(0, 0.96, 0, 1.16, 0.05, 0.05, GOLD);
    for (const x of [-0.53, 0.53]) m.within(frame(x, 0.27, 0), () => {
      m.turned([[0, 0], [0.16, 0.03], [0.24, 0.12], [0, 0.04]], 14, { color: BRONZE });
      for (const a of range(3).map(i => i * TAU / 3))
        m.limb([v3(0.23 * Math.sin(a), 0.12, 0.23 * Math.cos(a)), v3(0, 0.69, 0)], [0.009], 4, GOLD);
    });
  });
}

function shekel(m: Model, x: number, y: number, z: number): void {
  m.inMetal(() => m.within(frame(x, y, z), () =>
    m.turned([[0, 0], [0.065, 0], [0.065, 0.024], [0.052, 0.029], [0, 0.024]], 10, { color: SILVER })));
}

function kufah(m: Model, index: number): void {
  m.turned([[0.36, 0], [0.52, 0.78], [0.46, 0.78]], 32,
    { color: STRAW, ripple: (_, a) => 1 + 0.025 * Math.cos(16 * a) });
  for (const i of range(7)) {
    const r = 0.39 + i * 0.023;
    m.within(frame(0, 0.11 + i * 0.11, 0), () => m.turned([[r, 0], [r, 0.034]], 24, { color: i === 6 ? GOLD : GRAIN }));
  }
  m.ball(v3(0, 0.76, 0), v3(0.48, 0.15, 0.48), IRON, 16, 6);
  for (const i of range(36)) {
    const r = Math.sqrt(i) * 0.073;
    shekel(m, r * Math.cos(i * 2.4), 0.905 - r * r * 0.4, r * Math.sin(i * 2.4));
  }
  m.box(0, 0.46, 0.495, 0.43, 0.42, 0.055, GOLD);
  // Raised strokes of א ב ג, read from right to left on the southern face.
  const glyphs = [
    [[-1, 1, 1, -1], [-0.8, -1, -0.6, 0.5], [0.2, -0.2, 0.85, 1]],
    [[-1, 1, 0.7, 1], [0.7, 1, 0.7, -1], [-1, -1, 1, -1]],
    [[-0.3, 1, 0.45, 1], [0.45, 1, 0.8, -1], [-0.8, -1, 0.58, -0.24]],
  ] as const;
  for (const [a, b, c, d] of glyphs[index]!)
    m.limb([v3(a * 0.12, 0.46 + b * 0.14, 0.53), v3(c * 0.12, 0.46 + d * 0.14, 0.53)], [0.026], 6, DARK_WOOD, true);
}

function buildShekalimLishkah(kit: Kit, era: TempleEraId, s: FestivalSite): Piece[] {
  const source = 'shekalim_terumas_halishkah';
  const guest = kit.figure('listening to the Adar herald', 'close', visitor, { nod: 0.07 });
  const priest = kit.figure('attendant at the chests', 'near', KOHEN, { right: [-0.4, 2.18, 0.72] });
  const herald = kit.figure('Adar herald', 'near', KOHEN, { right: [-0.1, 3.12, 0.65], left: [0.48, 2.45, 0.6] },
    (m, g) => {
      drawTrumpet(m, g.mouth, v3(-0.15, 0, 1), 'near');
      m.box(0.79, 2.43, 0.65, 0.62, 0.76, 0.03, FLOUR);
      for (const x of [0.48, 1.1]) m.limb([v3(x, 2, 0.65), v3(x, 2.86, 0.65)], [0.055], 8, WOOL, true);
      for (const i of range(6)) m.box(0.79, 2.68 - i * 0.09, 0.67, 0.43, 0.022, 0.01, DARK_WOOD);
    });
  const donor = kit.figure('half-shekel donor', 'near', visitor, { right: [-0.22, 2, 0.87], nod: 0.2 },
    (m, { right }) => shekel(m, right.x, right.y + 0.07, right.z + 0.09));
  const clerk = kit.figure('money changer', 'near', visitor, { lean: 0.2, nod: 0.42, right: [-0.32, 1.88, 0.84] },
    (m, { right }) => { m.limb([right.clone().add(v3(0, -0.16, 0.1)), right.clone().add(v3(-0.14, 0.29, 0))], [0.018], 5, WOOD); });
  const guard = kit.figure('gizbar with lamp', 'near', KOHEN, { right: [-0.36, 2.58, 0.55] }, m => {
    for (const y of [1.93, 2.39]) m.box(-0.36, y, 0.55, 0.34, 0.06, 0.34, BRONZE);
    for (const x of [-0.49, -0.23]) for (const z of [0.42, 0.68])
      m.limb([v3(x, 1.93, z), v3(x, 2.39, z), v3(-0.36, 2.6, 0.55)], [0.018], 4, BRONZE);
    m.ball(v3(-0.36, 2.14, 0.55), v3(0.1, 0.19, 0.1), [2, 1.2, 0.26], 8, 5);
  });
  const collector = kit.figure('scooping the terumah', 'near', WHITE_KOHEN,
    { seat: 0.38, lean: 0.32, nod: 0.32, right: [-0.28, 1.05, 0.94], left: [0.21, 1.07, 0.97] },
    m => { for (const i of range(5)) shekel(m, -0.25 + i * 0.12, 1.12, 1.06); });
  const existing = era === 'bayis_sheni';
  const bored = era === 'bayis_rishon';
  return [
    tableau(kit, 'shekalim_adar_proclaim', source, s.ox, [place(herald, 0, 0), ...range(6).map(i => {
      const x = (i - 2.5) * 1.25;
      return place(guest, x, 3.6 - Math.abs(x) * 0.47, heading(-x, -3), dyeOf(i));
    })]),
    tableau(kit, 'shekalim_tables_open', source, s.gathering, [-2, 2].flatMap(x => [
      place(clerk, x + 0.72, -1.24, SOUTH, dyeOf(x + 4)), place(donor, x, 1.34, NORTH, dyeOf(x + 5)),
      ...range(3).map(i => place(guest, x + 0.12 * i, 2.65 + i * 1.35, NORTH, dyeOf(i))),
    ]), m => {
      for (const x of [-2, 2]) m.within(frame(x, 0, 0), () => {
        worktop(m, 3.6, WOOD);
        m.within(frame(-0.84, 1.7, 0), () => balance(m));
        m.box(0.6, 1.71, -0.31, 0.84, 0.02, 0.59, FLOUR);
        m.within(frame(1.3, 1.7, -0.4), () => m.turned([[0.12, 0], [0.14, 0.14], [0.07, 0.23], [0, 0.2]], 10, { color: HAT_DARK }));
        for (const i of range(7)) for (const j of range(4 + i % 4)) shekel(m, 0.05 + i * 0.21, 1.7 + j * 0.028, 0.39);
      });
    }),
    tableau(kit, 'shekalim_vault_entry', source, s.meeting, [
      place(kit.figure('plain pocketless linen', 'near', WHITE_KOHEN, { right: [-0.91, 2, 0], left: [0.91, 2, 0] }), 0, 0),
      place(guard, -1.7, 0.45, EAST), place(guard, 1.7, 0.45, WEST),
    ], m => {
      for (const x of [-1.45, 1.45]) for (const i of range(6)) m.box(x, i * 0.7 + 0.35, -1.15, 0.58, 0.69, 0.7, marble);
      m.box(0, 4.52, -1.15, 3.8, 0.64, 0.78, marble);
    }),
    tableau(kit, 'shekalim_three_baskets', source, s.meeting, [place(collector, 0, -1.24)], m => {
      for (const i of range(3)) m.within(frame(1.25 - i * 1.25, 0, 0), () => kufah(m, i));
      for (const x of [-1.48, 1.48]) {
        m.ball(v3(x, 0, -1.52), v3(0.92, 0.77, 0.88), SILVER, 18, 10);
        m.grid(8, 10, (i, j, o) => {
          const a = (i - 4) * 0.29, b = (j - 5) * 0.14;
          o.x = x + Math.sin(b); o.z = -1.52 + 0.96 * Math.sin(a) * Math.cos(b);
          o.y = 0.85 * Math.cos(a) * Math.cos(b) + 0.025 * Math.sin(j * 2);
          [o.r, o.g, o.b] = DARK_WOOD;
        }, { outward: UP });
      }
    }),
    tableau(kit, 'shekalim_thirteen_shofaros', source, s.shofaros, [
      place(priest, -1.45, 0, EAST), place(donor, 0, 0, SOUTH, dyeOf(2)), place(donor, 2, 0, SOUTH, dyeOf(4)),
    ], m => {
      if (!existing) for (const i of range(bored ? 1 : 13)) m.within(frame(bored ? 0 : (i - 6) * 1.42, 0, 1.36), () => {
        m.box(0, 0.56, 0, 1.25, 1.12, 1, WOOD, bored ? 'Y' : '');
        for (const y of [0.12, 1.06]) m.box(0, y, 0, 1.28, 0.1, 1.03, BRONZE);
        if (bored) {
          for (const d of [-1, 1]) {
            m.box(0, 1.16, d * 0.275, 1.25, 0.08, 0.45, WOOD);
            m.box(d * 0.4, 1.16, 0, 0.45, 0.08, 0.1, WOOD);
          }
          m.box(0, 1, 0, 1.2, 0.02, 0.94, DARK_WOOD);
        } else m.inMetal(() => m.turned([[0.5, 1.12], [0.4, 1.25], [0.13, 1.73], [0.13, 1.96], [0.09, 1.96], [0.1, 1.55]], 16, { color: BRONZE }));
      });
      m.within(frame(-3, 0, 0), () => {
        worktop(m, 1.8, WOOD);
        for (const x of [-0.44, 0.44]) m.within(frame(x, 1.7, 0), () => {
          m.turned([[0, 0], [0.38, 0.04], [0.41, 0.12], [0, 0.06]], 16, { color: SILVER });
          m.within(frame(0, 0.12, 0, 0, 0, 0, 0.65), () => drawDove(m, true));
          for (const i of range(12)) m.within(frame(0, 0, 0, i * TAU / 12), () =>
            m.limb([v3(0, 0.1, 0.36), v3(0, 0.6, 0.36), v3(0, 0.87, 0)], [0.014], 4, WOOD));
        });
      });
    }),
  ];
}

function foldedLinen(m: Model, y: number, z: number): void {
  for (const i of range(3)) {
    m.box(0, y + i * 0.085, z, 0.78 - i * 0.035, 0.082, 0.45, shade(WHITE, 0.84 + i * 0.07));
    m.limb([v3(-0.35, y + i * 0.085, z + 0.22), v3(0.35, y + i * 0.085, z + 0.22)], [0.04], 7, LINEN, true);
  }
}

// Both visits use the same open aisle, south of the locked chest in Bayis Sheni (chamber centred on x = 21).
function garmentAisle(era: TempleEraId, site: FestivalSite): Vec3 {
  return era === 'bayis_sheni' ? [21.2, site.pinchas[1], -16.2] : site.pinchas;
}

function garmentRack(m: Model): void {
  for (const x of [-1.65, 1.65]) m.box(x, 1.65, -1.7, 0.15, 3.3, 0.8, WOOD);
  for (const y of [1.4, 2.1, 2.8]) {
    m.box(0, y, -1.7, 3.25, 0.1, 0.8, WOOD);
    for (const x of [-1, 0, 1]) m.within(frame(x, y, -1.7), () => foldedLinen(m, 0.1, 0));
  }
  m.box(0, 0.52, -1.44, 2, 1.04, 1, DARK_WOOD);
  m.box(0, 1.11, -1.44, 2.1, 0.14, 1.06, WOOD);
  m.inMetal(() => m.box(0, 0.98, -0.88, 0.27, 0.34, 0.08, GOLD));
}

function linenBearer(kit: Kit): THREE.BufferGeometry {
  return kit.figure('folding the tunics', 'near', { ...KOHEN, hair: GREY_HAIR }, {
    nod: 0.26, right: [-0.38, 2.12, 0.66], left: [0.38, 2.12, 0.66],
  }, m => foldedLinen(m, 2.16, 0.7));
}

function cakes(m: Model): void {
  for (const i of range(12)) {
    const x = (i % 4 - 1.5) * 0.39, z = (Math.floor(i / 4) - 1) * 0.39;
    m.ball(v3(x, 0.065, z), v3(0.185, 0.072, 0.185), shade(CRUST, 0.84 + i % 3 * 0.08), 10, 5);
    for (const d of [-0.06, 0.06]) m.box(x + d, 0.129, z, 0.017, 0.009, 0.14, TOAST);
  }
}

function buildSacredCraftsmen(kit: Kit, era: TempleEraId, s: FestivalSite): Piece[] {
  const source = 'sacred_craftsmen_avtinas_garmu';
  const existing = era === 'bayis_sheni';
  const worker = kit.figure('measuring at the slab', 'near', KOHEN,
    { lean: 0.18, nod: 0.36, right: [-0.32, 1.92, 0.84], left: [0.27, 1.94, 0.77] });
  const pounder = kit.figure('Hadek heitev', 'near', KOHEN, { right: [-0.06, 2.54, 0.85], left: [0.08, 2.24, 0.86], nod: 0.28 });
  const pestle = new THREE.Mesh(kit.own(model(m => m.inMetal(() =>
    m.turned([[0, 0], [0.18, 0.07], [0.19, 0.24], [0.06, 0.47], [0.06, 1.44], [0.1, 1.49], [0, 1.54]], 14, { color: BRONZE })))), kit.paint);
  pestle.position.set(...s.waterGate);
  const dust = festivalMist(kit, besideSite(s.waterGate, 0, 0, 1.79), false);
  dust.mesh.geometry.scale(0.18, 0.15, 0.18);
  const pan: Vec3 = existing ? [21, s.chavitin[1] + 2.22, 23.3] : besideSite(s.chavitin, 0, 1.65, 2.22);
  const heat = festivalMist(kit, pan, false);
  heat.mesh.geometry.scale(0.34, 1.3, 0.34);
  const cook = kit.figure('turning the cakes', 'near', KOHEN, { right: [-0.27, 2.32, 0.75], left: [-0.17, 2.27, 0.95] });
  const length = existing ? 2.46 : 1.52;
  const paddle = new THREE.Mesh(kit.own(model(m => {
    m.limb([v3(0, 0, -0.25), v3(0, 0, length)], [0.045], 8, WOOD, true);
    m.box(0, 0, length, 0.45, 0.05, 0.56, BRONZE);
  })), kit.paint);
  paddle.position.set(pan[0], pan[1] + 0.12, pan[2] - length);
  const linen = linenBearer(kit);
  return [
    tableau(kit, 'crafts_pitum_spices', source, s.waterGate, [place(worker, -1, -1.35), place(worker, 1, -1.35)], m => {
      worktop(m, 5, marble);
      m.within(frame(-1.52, 1.7, -0.06), () => balance(m));
      // Balm through cinnamon, then the two taller jars of salt and Jordan amber.
      const spices = [0xe7ae54, 0x784932, 0x79814b, 0xffedd3, 0xb45427, 0x955130, 0x805775,
        0xf25613, 0xd7b075, 0x855a42, 0xc17649, 0xfffbec, 0xc28c37];
      spices.forEach((color, i) => m.within(frame(-0.53 + i % 7 * 0.46, 1.7, i < 7 ? 0.36 : -0.32), () => {
        const h = i < 11 ? 0.21 : 0.49;
        m.turned([[0.11, 0], [0.21, h * 0.64], [0.19, h], [0.16, h], [0.15, h - 0.06]], 12, { color: i < 11 ? CLAY : BRONZE });
        m.ball(v3(0, h - 0.02, 0), v3(0.17, 0.09, 0.17), linear(color), 10, 4);
      }));
    }),
    tableau(kit, 'crafts_mortar_hadek', source, s.waterGate, [place(pounder, 0, -0.96)], m => {
      m.box(0, 0.48, 0, 1.48, 0.96, 1.48, marble);
      m.inMetal(() => m.turned([[0.47, 0.96], [0.52, 1.04], [0.36, 1.19], [0.57, 1.6], [0.63, 1.78],
        [0.61, 1.86], [0.5, 1.86], [0.32, 1.4], [0, 1.36]], 24, { color: BRONZE }));
      m.within(frame(1.12, 0, 0), () => {
        m.turned([[0.18, 0], [0.37, 0.34], [0, 0.21]], 12, { color: CLAY });
        for (const i of range(9)) m.within(frame(0, 0.29, 0, i * 2.4, 0.35 + i * 0.08), () =>
          m.ball(v3(0, 0.21, 0), v3(0.07, 0.28, 0.035), LEAF, 6, 4));
      });
    }, [pestle, dust.mesh], t => {
      pestle.position.y = s.waterGate[1] + 1.39 + 0.48 * Math.abs(Math.sin(t * 4.7));
      dust.update(t);
    }),
    tableau(kit, 'crafts_garmu_molds', source, s.woodStore, [place(worker, -1, -1.34), place(worker, 1, -1.34)], m => {
      worktop(m, 3.8, marble);
      for (const i of range(3)) m.within(frame((i - 1) * 1.16, 1.7, 0, EAST), () => {
        const metal = i === 2 ? GOLD : shade(IRON, i ? 0.45 : 1);
        m.inMetal(() => {
          m.box(0, 0.045, 0, 1, 0.09, 0.94, metal);
          for (const side of [-1, 1]) m.within(frame(0, 0.2, side * 0.48, side * 0.21), () =>
            m.box(0, 0, 0, 1, 0.34, 0.06, metal));
        });
        m.within(frame(0, 0.09, 0), () => drawShowbread(m, 0.91, 0.86 + 0.1 * i));
      });
      for (const i of range(6)) for (const j of range(4)) {
        if (i > 0 && i < 4 && (j === 1 || j === 2)) continue;
        m.box(2.37 + j * 0.61, i * 0.43 + 0.215, 0, 0.6, 0.42, 1.95, shade(marble, 0.61 + 0.04 * ((i + j) % 4)));
      }
      m.box(3.29, 1, -0.86, 1.28, 1.4, 0.18, DARK_WOOD);
      for (const i of range(14)) m.ball(v3(2.81 + i % 5 * 0.23, 0.52, 0.21 + Math.floor(i / 5) * 0.24), 0.13, [2, 0.25, 0.03], 7, 4);
    }),
    tableau(kit, 'crafts_chavitin_griddle', source, s.chavitin, existing ? [
      place(cook, 21.25 - s.chavitin[0], 20 - s.chavitin[2]), place(worker, 21.35 - s.chavitin[0], 17.53 - s.chavitin[2], WEST),
    ] : [place(cook, 0.25, -0.73), place(worker, -1.75, 0.18)], existing ? undefined : m => {
      m.box(0, 1, 1.65, 2.45, 2, 2.2, marble);
      m.within(frame(0, 2, 1.65), () => {
        m.inMetal(() => m.turned([[0.96, 0], [1.1, 0.24], [1.03, 0.24], [0.95, 0.08], [0, 0.08]], 24, { color: BRONZE }));
        m.within(frame(0, 0.08, 0), () => cakes(m));
      });
      m.within(frame(-1.93, 0, 1.56), () => {
        worktop(m, 1.24, marble);
        for (const x of [-0.28, 0.28]) m.within(frame(x, 1.7, 0), () =>
          m.turned([[0.14, 0], [0.23, 0.27], [0.09, 0.45], [0.09, 0.61], [0, 0.58]], 12, { color: x < 0 ? FLOUR : GOLD }));
      });
    }, [paddle, heat.mesh], t => {
      paddle.rotation.set(0.026 * Math.sin(3 * t), 0.14 * Math.sin(t * 2), 0.85 * Math.sin(t * 3));
      heat.update(t);
    }),
    tableau(kit, 'crafts_pinchas_garments', source, garmentAisle(era, s), [
      place(worker, 0, -0.76), place(linen, -1.18, 0.68, EAST), place(linen, 1.18, 0.68, WEST),
    ], existing ? undefined : garmentRack),
  ];
}

function highPriest(kit: Kit): THREE.BufferGeometry {
  return kit.figure('eight garments of investiture', 'near', KOHEN_GADOL,
    { right: [-0.46, 1.78, 0.29], left: [0.46, 1.78, 0.29] }, drawGoldenGarments);
}

function buildKohenGadolInvestiture(kit: Kit, era: TempleEraId, s: FestivalSite): Piece[] {
  const source = 'kohen_gadol_investiture_rite';
  const gadol = highPriest(kit);
  const adjust = (height: number) => kit.figure(`adjusting vestments at ${height}`, 'near', KOHEN,
    { right: [-0.16, height, 0.94], left: [0.16, height, 0.94], nod: 0.2 });
  const vestments = tableau(kit, 'kg_vestments_pinchas', source, garmentAisle(era, s), [
    place(gadol, 0, -0.34), place(adjust(2), -1.17, 0.08, EAST), place(adjust(2.44), 1.17, 0.08, WEST),
  ], era === 'bayis_sheni' ? undefined : garmentRack);

  // In both periods of the Second House the garments alone confer the office.
  const induction = [place(gadol, 0, 0)];
  const effects: THREE.Object3D[] = [];
  let trace: Piece['update'];
  if (secondHouse(era)) {
    const elder = kit.figure('seven days of investiture', 'near', { ...KOHEN, beard: 0.34, hair: GREY_HAIR },
      { right: [-0.36, 2.35, 0.62], left: [0.36, 2.35, 0.62] }, m => {
        m.inMetal(() => m.box(0, 2.4, 0.66, 0.82, 0.52, 0.05, SILVER));
        for (const i of range(7)) m.box((i - 3) * 0.1, 2.43, 0.69, 0.035, 0.32, 0.015, DARK_WOOD);
      });
    induction.push(place(elder, -1.65, 0, 0.52), place(linenBearer(kit), 1.65, 0, -0.52));
  } else {
    const elder = kit.figure('pouring the anointing oil', 'near', { ...KOHEN, beard: 0.34, hair: GREY_HAIR },
      { right: [-0.19, 3.62, 0.72], left: [0.24, 3.35, 0.94] }, m => {
        m.inMetal(() => m.limb([v3(-0.22, 3.52, 0.57), v3(-0.19, 3.74, 0.76), v3(-0.1, 3.91, 1),
          v3(0, 3.94, 1.26), v3(0, 3.88, 1.34)], [0.04, 0.13, 0.17, 0.08, 0.055], 14, GOLD, true));
        m.limb([v3(0, 3.88, 1.34), v3(0, 3.54, 1.34)], [0.019], 6, [1.7, 0.94, 0.21]);
      });
    induction.push(place(elder, -1.34, 0, EAST));
    const glint = new THREE.Mesh(kit.own(new THREE.SphereGeometry(0.043, 10, 6)),
      kit.own(new THREE.MeshBasicMaterial({ color: 0xffdc71 })));
    glint.name = 'Shemen HaMishchah';
    effects.push(glint);
    trace = t => {
      const u = (t % 2) - 1;
      glint.position.set(s.loaves[0] + 0.15 * u, s.loaves[1] + 3.61 - 0.05 * u * u,
        s.loaves[2] + (Math.floor(t / 2) % 2 ? -1 : 1) * 0.14 * u);
    };
  }
  const bearer = kit.figure('Minchas Chinuch', 'near', { ...KOHEN, beard: 0.06 },
    { right: [-0.65, 1.98, 0.71], left: [0.65, 1.98, 0.71] }, m => {
      m.inMetal(() => {
        m.box(0, 2.05, 0.98, 1.92, 0.08, 1.32, SILVER);
        for (const z of [0.34, 1.62]) m.box(0, 2.12, z, 1.92, 0.1, 0.04, GOLD);
      });
      m.within(frame(-0.14, 2.09, 0.98), () => cakes(m));
      m.within(frame(0.76, 2.09, 1), () => drawBazich(m, 0.48));
    });
  const smoke = festivalMist(kit, besideSite(s.basket, -0.76, -1, 2.27), false);
  smoke.mesh.geometry.scale(0.42, 1.32, 0.42);
  (smoke.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xf2e6d4);
  const raise: Pose = { right: [-0.45, 3.23, 0.74], left: [0.45, 3.23, 0.74], curl: 0 };
  const senior = kit.figure('senior blessing', 'near', { ...KOHEN, hair: GREY_HAIR }, raise);
  const trumpet = kit.figure('investiture trumpet', 'near', KOHEN,
    { right: [-0.08, 3.1, 0.54], left: [0.07, 3.1, 0.9] }, (m, g) => drawTrumpet(m, g.mouth, v3(0, 0, 1), 'near'));
  return [
    vestments,
    tableau(kit, 'kg_anointing_or_merubeh', source, s.loaves, induction, undefined, effects, trace),
    tableau(kit, 'kg_minchas_chinuch', source, s.basket, [place(bearer, 0, 0, NORTH), place(gadol, -1.76, 0, NORTH)],
      undefined, [smoke.mesh], smoke.update),
    tableau(kit, 'kg_par_miluim_blessing', source, s.blessing, [
      place(kit.figure('blessing in gold', 'near', KOHEN_GADOL, raise, drawGoldenGarments), 0, 0, EAST),
      ...[-1, 1].flatMap(d => [place(senior, 0, d * 1.52, EAST), place(trumpet, 0, d * 3, EAST)]),
    ], undefined, [kit.still('white bull north of the altar', 'mizbeach_haolah', [
      { at: s.staves, shape: kit.shape('white bull', () => model(m => drawOx(m, LINEN, false))) },
    ])]),
  ];
}

function buildSanhedrinUrim(kit: Kit, era: TempleEraId, s: FestivalSite): Piece[] {
  const candidate = kit.figure('before the judges', 'near', { ...WHITE_KOHEN, robe: WHITE }, { nod: 0.18 });
  const host = kit.figure('welcoming a Kohen', 'near', KOHEN, { right: [-0.45, 2.69, 0.94], left: [0.5, 2.3, 0.63] });
  const departing = kit.figure('leaving the court', 'near', { ...visitor, robe: HAT_DARK, mantle: HAT_BAND }, { nod: 0.25 });
  const king = kit.figure('question of the king', 'near', { ...KING, feet: true }, { nod: 0.14 });
  const gadol = highPriest(kit);
  const source = 'sanhedrin_lineage_urim_rite';
  const exit = kit.still('departing in charcoal', source, [
    { shape: departing, at: [0, 0, 0], color: HAT_DARK, turn: EAST },
  ], false);
  // Local +Z is the face of the enlarged breastplate. Rotate the entire
  // display east so displacement always follows the normal of the settings.
  const display = new THREE.Group();
  display.position.set(...besideSite(s.blessing, 0, 1.94, 2.55));
  display.rotation.y = EAST;
  const sockets = CHOSHEN_COLORS.map((color, i) => ({
    x: (1 - i % 3) * 0.59, y: (1.5 - Math.floor(i / 3)) * 0.5, color,
    answer: i === 0 || i === 4 || i === 8 || i === 10,
  }));
  const mounting = kit.own(model(m => {
    m.box(0, 0, 0, 1.94, 2.18, 0.12, BLUE);
    m.inMetal(() => {
      for (const d of [-1, 1]) {
        m.box(d * 0.94, 0, 0.08, 0.06, 2.2, 0.09, GOLD);
        m.box(0, d * 1.07, 0.08, 1.94, 0.06, 0.09, GOLD);
      }
      for (const { x, y } of sockets) {
        m.box(x, y, 0.09, 0.54, 0.45, 0.1, GOLD);
        for (const i of range(16)) m.ball(v3(x + 0.235 * Math.cos(i * TAU / 16), y + 0.19 * Math.sin(i * TAU / 16), 0.15), 0.034, GOLD, 6, 4);
      }
    });
  }));
  display.add(kit.still('gold filigree', source, [place(mounting, 0, 0)]));
  const gem = kit.own(new THREE.IcosahedronGeometry(1, 1).scale(0.212, 0.17, 0.113));
  const stones = (answer: boolean) => {
    const material = kit.own(kit.paint.clone());
    material.vertexColors = false;
    material.roughness = 0.24;
    material.emissive.setHex(0xffb851);
    material.emissiveIntensity = 0;
    const chosen = sockets.filter(s => s.answer === answer);
    const mesh = kit.many(answer ? 'Urim answer stones' : 'Choshen stones', source, gem,
      chosen.map(({ x, y }) => ({ at: [x, y, 0.16] })), { material, shadow: false });
    chosen.forEach(({ color }, i) => mesh.setColorAt(i, new THREE.Color(...color)));
    display.add(mesh);
    return { mesh, material };
  };
  stones(false);
  const { mesh, material } = stones(true);
  const silent = secondHouse(era);
  return [
    tableau(kit, 'sanhedrin_lineage_court', source, s.sanhedrin,
      [place(candidate, 0, 0)], undefined, sanhedrinCourt(kit, era, s)),
    tableau(kit, 'sanhedrin_white_feast', source, s.meeting, [
      place(candidate, 0, -1.42), place(host, -1.25, -1.3, EAST), place(host, 1.25, -1.3, WEST),
    ], m => {
      worktop(m, 3.8, WOOD);
      for (const x of [-1.4, 0, 1.4]) m.within(frame(x, 1.7, 0), () => {
        m.inMetal(() => m.turned([[0.14, 0], [0.04, 0.07], [0.04, 0.21], [0.16, 0.32], [0.16, 0.47], [0.12, 0.47], [0, 0.29]], 12, { color: SILVER }));
        m.ball(v3(0, 0.13, 0.43), v3(0.4, 0.15, 0.22), CRUST, 12, 6);
        for (const i of range(12)) m.ball(v3((i % 4 - 1.5) * 0.12, 0.08 + 0.08 * (i % 2), -0.28 - Math.floor(i / 4) * 0.13), 0.085, PURPLE, 7, 4);
      });
    }, [exit], (_, since) => {
      const progress = clamp(since - ARRIVED, 0, 3);
      exit.position.set(s.meeting[0] + 2.9 + progress * 0.65,
        s.meeting[1] + 0.035 * Math.abs(Math.sin(progress * Math.PI * 2)), s.meeting[2]);
    }),
    // Yoma 73a; Rambam Klei HaMikdash 10:11 — the Kohen faces the Aron/Heichal, and the asker stands behind him.
    tableau(kit, 'urim_king_question', source, s.blessing, [place(gadol, 0, 0, WEST), place(king, 2, 0, WEST)]),
    tableau(kit, 'urim_choshen_letters', source, s.blessing, [place(gadol, 0, 0, EAST)], undefined, [display], t => {
      const raised = !silent && kit.urimMode === 'rambam_yah_bulging';
      mesh.position.z = raised ? 0.135 : 0;
      material.roughness = raised ? 0.09 : 0.24;
      material.color.setRGB(1, raised ? 0.91 : 1, raised ? 0.73 : 1);
      material.emissiveIntensity = silent || raised ? 0 : 1.18 + 0.58 * Math.sin(3.4 * t);
    }),
  ];
}

function buildMechusreiKapparah(kit: Kit, era: TempleEraId, s: FestivalSite): Piece[] {
  const source = 'mechusrei_kapparah_rite';
  const gate = riteGate(era, s);
  const modern = era === 'bayis_shlishi';
  const kohen = kit.figure('receiving offering at gate', 'near', KOHEN,
    { right: [-0.36, 2.02, 0.72], left: [0.36, 2.02, 0.72], nod: 0.14 });
  const mother = kit.figure('yoledes at Sha\'ar Nikanor', 'near', veiledGuest(era),
    { right: [-0.28, 2.08, 0.65], left: [0.28, 2.08, 0.65], nod: 0.18 });
  const zav = kit.figure('zav bringing two birds', 'near', visitor,
    { right: [-0.34, 2.04, 0.68], left: [0.34, 2.04, 0.68], nod: 0.14 });
  const zavah = kit.figure('zavah bringing two birds', 'near', veiledGuest(era),
    { right: [-0.32, 2.02, 0.64], left: [0.32, 2.02, 0.64], nod: 0.16 });
  const donor = kit.figure('bringing Oleh VeYored', 'near', visitor,
    { right: [-0.26, 1.98, 0.76], nod: 0.16 });
  const doveDish = (m: Model, x: number, y: number, z: number, count: number): void => {
    m.within(frame(x, y, z), () => {
      m.inMetal(() => m.turned([[0, 0], [0.42, 0.04], [0.45, 0.12], [0, 0.06]], 16, { color: SILVER }));
      for (const i of range(count)) {
        const dx = count === 1 ? 0 : (i === 0 ? -0.17 : 0.17);
        m.within(frame(dx, 0.11, 0, i * 0.5, 0, 0, 0.78), () => drawDove(m, true));
      }
      for (const i of range(10)) m.within(frame(0, 0, 0, i * TAU / 10), () =>
        m.limb([v3(0, 0.1, 0.4), v3(0, 0.58, 0.4), v3(0, 0.84, 0)], [0.013], 4, WOOD));
    });
  };
  const birdChest = (m: Model, x: number, label: number): void => {
    m.within(frame(x, 0, 1.25), () => {
      m.box(0, 0.56, 0, 1.24, 1.12, 1.0, WOOD);
      for (const y of [0.12, 1.06]) m.box(0, y, 0, 1.27, 0.1, 1.03, BRONZE);
      m.inMetal(() => m.turned([[0.48, 1.12], [0.38, 1.25], [0.14, 1.74], [0.14, 1.98], [0.09, 1.98], [0.1, 1.56]], 16, { color: BRONZE }));
      m.box(0, 0.58, 0.52, 0.44, 0.36, 0.05, GOLD);
      // Simple raised vertical bars marking III (Kinnim) vs IV (Gozelei Olah).
      for (const i of range(label)) m.box((i - (label - 1) / 2) * 0.085, 0.58, 0.555, 0.032, 0.22, 0.018, DARK_WOOD);
    });
  };
  const dx = gate.inside[0] - gate.outside[0];
  return [
    tableau(kit, 'mk_yoledes_gate', source, gate.outside, [
      place(mother, 0, 0.15, dx < 0 ? WEST : EAST, womanDyeOf(2, modern)),
      place(kohen, dx * 0.9, 0.15, dx < 0 ? EAST : WEST),
    ], m => {
      const lambX = dx * 0.45;
      m.within(frame(lambX, 0, -0.95, dx < 0 ? WEST : EAST), () => drawLamb(m, 'near', FLEECE));
      m.within(frame(lambX, 0, 1.08), () => {
        worktop(m, 1.35, marble);
        doveDish(m, 0, 1.7, 0, 1);
      });
    }),
    tableau(kit, 'mk_zav_doves', source, gate.outside, [
      place(zav, 0, -1.15, dx < 0 ? WEST : EAST, dyeOf(1)),
      place(zavah, 0, 1.15, dx < 0 ? WEST : EAST, womanDyeOf(4, modern)),
      place(kohen, dx * 0.95, 0, dx < 0 ? EAST : WEST),
    ], m => {
      const midX = dx * 0.48;
      m.within(frame(midX, 0, -1.15), () => { worktop(m, 1.4, marble); doveDish(m, 0, 1.7, 0, 2); });
      m.within(frame(midX, 0, 1.15), () => { worktop(m, 1.4, marble); doveDish(m, 0, 1.7, 0, 2); });
    }),
    tableau(kit, 'mk_oleh_veyored_tiers', source, s.loaves, [
      place(donor, -2.5, -1.45, SOUTH, dyeOf(0)),
      place(donor, 0, -1.45, SOUTH, dyeOf(3)),
      place(donor, 2.5, -1.45, SOUTH, dyeOf(5)),
      place(kohen, -4.35, 0.45, EAST),
    ], m => {
      // Three distinct tiers: (1) female lamb/goat, (2) two doves, (3) plain flour without oil or frankincense.
      for (const x of [-2.5, 0, 2.5]) {
        m.box(x, 0.22, 0, 1.85, 0.44, 1.65, marble);
      }
      m.within(frame(-2.5, 0.44, 0, EAST), () => drawLamb(m, 'near', FLEECE));
      doveDish(m, 0, 0.44, 0, 2);
      m.within(frame(2.5, 0.44, 0), () => {
        m.turned([[0.22, 0], [0.46, 0.36], [0.48, 0.46], [0.42, 0.46], [0.36, 0.26], [0, 0.22]], 18, { color: CLAY });
        m.ball(v3(0, 0.35, 0), v3(0.39, 0.14, 0.39), FLOUR, 14, 6);
      });
    }),
    tableau(kit, 'mk_kinnim_shofaros', source, s.shofaros, [
      place(kohen, -2.5, 0.15, EAST),
      place(donor, 0.3, -0.3, SOUTH, dyeOf(2)),
      place(donor, 2.2, -0.3, SOUTH, dyeOf(4)),
    ], m => {
      birdChest(m, -0.85, 3);
      birdChest(m, 0.95, 4);
      m.within(frame(-3.0, 0, 0.6), () => {
        worktop(m, 1.85, WOOD);
        doveDish(m, -0.46, 1.7, 0, 2);
        doveDish(m, 0.46, 1.7, 0, 2);
      });
    }),
  ];
}

function buildNesachimChosamos(kit: Kit, era: TempleEraId, s: FestivalSite): Piece[] {
  const source = 'nesachim_chosamos_rite';
  const clerk = kit.figure('Yochanan issuing Chosamos', 'near', KOHEN,
    { lean: 0.14, nod: 0.28, right: [-0.32, 1.92, 0.78], left: [0.28, 1.92, 0.74] });
  const achiya = kit.figure('Achiya measuring Nesachim', 'near', { ...KOHEN, hair: GREY_HAIR },
    { lean: 0.14, nod: 0.26, right: [-0.28, 1.96, 0.8], left: [0.26, 1.96, 0.76] });
  const pilgrim = kit.figure('pilgrim redeeming seal', 'near', visitor,
    { right: [-0.24, 1.98, 0.82], nod: 0.18 });
  const pourer = kit.figure('Kohen pouring wine libation', 'near', KOHEN,
    { right: [-0.26, 2.52, 0.78], left: [0.24, 2.1, 0.64], nod: 0.22 }, (m, { right }) => {
      m.within(frame(right.x, right.y + 0.08, right.z + 0.12, 0, 1.12), () => drawJug(m, 'near', GOLD, 1.05));
      m.limb([right.clone().add(v3(0, -0.02, 0.46)), right.clone().add(v3(0, -0.95, 0.52))], [0.028, 0.018], 6, CRIMSON);
    });
  const wornKohen = kit.figure('carrying Tapuach ash', 'near', { ...WHITE_KOHEN, robe: shade(WOOL, 0.82) },
    { right: [-0.46, 2.02, 0.68], left: [0.46, 2.02, 0.68], lean: 0.16, nod: 0.22 });
  const whitewasher = kit.figure('whitewashing altar with linen cloth', 'near', WHITE_KOHEN,
    { right: [-0.34, 2.28, 0.78], left: [0.28, 1.98, 0.62], nod: 0.18 }, (m, { right }) => {
      m.box(right.x, right.y, right.z + 0.18, 0.46, 0.22, 0.12, WHITE);
    });
  const [ax, ay, az] = s.altar.center;
  const swCorner: Vec3 = [ax - s.altar.half + 1.45, ay + s.altar.top, az + s.altar.half - 1.45];
  const ashHeat = festivalMist(kit, besideSite(s.altar.center, 0, 0, s.altar.top + 1.1), false);
  ashHeat.mesh.geometry.scale(0.65, 1.05, 0.65);
  return [
    tableau(kit, 'nc_seal_table', source, s.gathering, [
      place(clerk, 0, -1.28, SOUTH),
      place(pilgrim, -1.15, 1.25, NORTH, dyeOf(1)),
      place(pilgrim, 1.15, 1.25, NORTH, dyeOf(4)),
    ], m => {
      worktop(m, 4.4, marble);
      m.within(frame(-1.35, 1.7, -0.08), () => balance(m));
      const seals: readonly RGB[] = [CRIMSON, BLUE, GOLD, linear(0x7c8c58), shade(linear(0x7c8c58), 1.22)];
      seals.forEach((col, i) => {
        const sx = -0.3 + i * 0.42;
        m.box(sx, 1.755, 0.18, 0.28, 0.11, 0.28, col);
        m.box(sx, 1.82, 0.18, 0.16, 0.03, 0.16, GOLD);
      });
      for (const i of range(5)) shekel(m, 0.8 + i * 0.18, 1.71, -0.32);
    }),
    (() => {
      const hasBuiltTable = era === 'bayis_sheni';
      return tableau(kit, 'nc_measures_chamber', source, s.oilStore, [
        place(achiya, -0.4, hasBuiltTable ? 2.05 : 1.32, NORTH),
        place(pilgrim, hasBuiltTable ? 2.9 : 2.3, hasBuiltTable ? -2.1 : -1.55, SOUTH - 0.35, dyeOf(3)),
      ], m => {
        // Bull (3 issaron, ½ hin), Ram (2, ⅓), Lamb (1, ¼).
        const specs = [
          { x: hasBuiltTable ? -2.6 : -1.45, dryH: 0.72, dryR: 0.34, liqH: 0.56, liqR: 0.2 },
          { x: 0.0, dryH: 0.54, dryR: 0.28, liqH: 0.44, liqR: 0.17 },
          { x: hasBuiltTable ? 2.6 : 1.45, dryH: 0.38, dryR: 0.23, liqH: 0.34, liqR: 0.14 },
        ] as const;
        if (hasBuiltTable) {
          for (const sp of specs) {
            m.within(frame(sp.x, 2.2, -0.55), () => {
              m.inMetal(() => m.turned([[0, 0], [sp.dryR, 0], [sp.dryR * 1.06, sp.dryH], [sp.dryR * 0.94, sp.dryH], [0, sp.dryH * 0.82]], 14, { color: BRONZE }));
              m.ball(v3(0, sp.dryH * 0.9, 0), v3(sp.dryR * 0.92, 0.12, sp.dryR * 0.92), FLOUR, 10, 4);
            });
          }
        } else {
          worktop(m, 4.6, marble);
          for (const sp of specs) {
            m.within(frame(sp.x - 0.28, 1.7, 0.1), () => {
              m.inMetal(() => m.turned([[0, 0], [sp.dryR, 0], [sp.dryR * 1.06, sp.dryH], [sp.dryR * 0.94, sp.dryH], [0, sp.dryH * 0.82]], 14, { color: BRONZE }));
              m.ball(v3(0, sp.dryH * 0.9, 0), v3(sp.dryR * 0.92, 0.12, sp.dryR * 0.92), FLOUR, 10, 4);
            });
            m.within(frame(sp.x + 0.28, 1.7, -0.18), () => {
              m.inMetal(() => m.turned([[0, 0], [sp.liqR * 0.85, 0], [sp.liqR, sp.liqH * 0.65], [sp.liqR * 0.55, sp.liqH], [sp.liqR * 0.68, sp.liqH + 0.06], [0, sp.liqH]], 12, { color: SILVER }));
            });
          }
          // Reserve oil & wine jars beside desk.
          m.within(frame(-2.9, 0, 0.2), () => {
            m.turned([[0.32, 0], [0.46, 0.55], [0.3, 1.0], [0.18, 1.2], [0.22, 1.28], [0, 1.18]], 14, { color: CLAY });
          });
        }
      });
    })(),
    tableau(kit, 'nc_libation_pouring', source, swCorner, [
      place(pourer, -0.45, -1.15, SOUTH),
    ], m => {
      // Eastern silver Sefel (wine) and western silver Sefel (water).
      m.within(frame(0.55, 0, 0), () => drawSefel(m, 0.06));
      m.within(frame(-0.55, 0, 0), () => drawSefel(m, 0.045));
      m.within(frame(1.45, 0, -0.7), () => {
        m.inMetal(() => m.turned([[0.4, 0], [0.46, 0.12], [0, 0.06]], 14, { color: SILVER }));
        m.ball(v3(0, 0.18, 0), v3(0.36, 0.14, 0.36), FLOUR, 10, 5);
      });
    }),
    tableau(kit, 'nc_tapuach_whitewash', source, [ax, ay, az], [
      place(wornKohen, 0.85, 2.2, SOUTH),
      place(whitewasher, s.altar.half - 1.2, s.altar.half + 1.4, NORTH),
      place(whitewasher, -s.altar.half + 1.8, s.altar.half + 1.4, NORTH),
    ], m => {
      // Tapuach central ash mound resting on top of the altar deck.
      m.ball(v3(0, s.altar.top + 0.05, 0), v3(isTent(era) ? 1.15 : 2.9, isTent(era) ? 0.65 : 1.45, isTent(era) ? 1.15 : 2.9), shade(GREY_HAIR, 0.84), 16, 8);
      // Whitewash lime buckets below the southern/eastern edge — no iron tools.
      for (const bx of [-2.4, 2.4]) m.within(frame(bx, 0, s.altar.half + 2.3), () => {
        m.turned([[0.28, 0], [0.36, 0.55], [0.32, 0.55], [0, 0.44]], 14, { color: WOOD });
        m.ball(v3(0, 0.48, 0), v3(0.32, 0.06, 0.32), WHITE, 12, 4);
      });
    }, [ashHeat.mesh], ashHeat.update),
  ];
}

function buildArachinBedekHaBayis(kit: Kit, era: TempleEraId, s: FestivalSite): Piece[] {
  const source = 'arachin_bedek_habayis_rite';
  const kohen = kit.figure('assessing Arachin vow', 'near', KOHEN,
    { lean: 0.14, nod: 0.24, right: [-0.32, 1.94, 0.78], left: [0.3, 1.94, 0.72] });
  const vower = kit.figure('vower receiving Heseig Yad', 'near', visitor,
    { right: [-0.26, 2.02, 0.72], nod: 0.18 });
  const donor = kit.figure('secret charity donor', 'near', visitor,
    { right: [-0.26, 2.02, 0.82], nod: 0.14 });
  const gizbar = kit.figure('gizbar inspecting vessels', 'near', { ...KOHEN, hair: GREY_HAIR },
    { right: [-0.32, 2.04, 0.72], left: [0.32, 2.04, 0.72], nod: 0.2 });
  const mason = kit.figure('Kohen craftsman inside repair Teivah', 'near', KOHEN,
    { right: [-0.24, 2.38, 0.72], left: [0.24, 2.24, 0.68], nod: 0.08 });
  // Ten-judge appraisal court (distinct from 71-member Sanhedrin).
  const judge = kit.figure('Hekdesh appraisal judge', 'near', { ...visitor, beard: 0.28, hair: GREY_HAIR },
    { seat: 0.44, nod: 0.14 });
  const judgeKohen = kit.figure('Kohen judge among ten', 'near', KOHEN,
    { seat: 0.44, nod: 0.14 });
  const tenParts: Part[] = range(10).map((i) => {
    const a = lerp(-1.05, 1.05, i / 9);
    return {
      shape: i === 4 ? judgeKohen : judge,
      at: [Math.sin(a) * 4.4, 0, Math.cos(a) * 3.1],
      turn: heading(-Math.sin(a), -Math.cos(a)),
      color: i === 4 ? WHITE : dyeOf(i),
    };
  });
  return [
    tableau(kit, 'ab_valuation_desk', source, s.meeting, [
      place(kohen, 0, -1.25, SOUTH),
      place(vower, 0, 1.25, NORTH, dyeOf(3)),
    ], m => {
      worktop(m, 3.8, marble);
      m.within(frame(-0.95, 1.7, 0), () => balance(m));
      // Scroll ledger and four age-band bronze valuation plaques.
      m.box(0.5, 1.72, -0.15, 0.92, 0.04, 0.62, FLOUR);
      for (const i of range(4)) m.box(-0.2 + i * 0.48, 1.75, 0.36, 0.36, 0.08, 0.26, i % 2 ? GOLD : BRONZE);
      for (const i of range(4)) shekel(m, 1.25, 1.7 + i * 0.028, -0.25);
    }),
    tableau(kit, 'ab_ten_judges', source, s.sanhedrin, [
      ...tenParts,
      place(vower, 0, -0.35, SOUTH, dyeOf(2)),
    ], m => {
      m.within(frame(0, 0, 1.25), () => {
        worktop(m, 2.8, WOOD);
        m.box(-0.45, 1.72, 0, 0.92, 0.05, 0.66, FLOUR);
        // Added fifth (Chomesh) silver stack.
        for (const i of range(5)) shekel(m, 0.72 + (i < 4 ? i * 0.14 : 0.78), 1.7, 0.1);
      });
    }),
    tableau(kit, 'ab_secret_chambers', source, s.gathering, [
      place(donor, -2.5, 1.35, NORTH, dyeOf(0)),
      place(gizbar, 2.5, -1.25, SOUTH),
    ], m => {
      // Lishkas Chasha'im: enclosed limestone wall with discreet coin slot (left).
      m.within(frame(-2.5, 0, -0.55), () => {
        m.box(0, 1.65, 0, 2.9, 3.3, 1.6, marble);
        m.box(0, 2.0, 0.82, 0.56, 0.14, 0.08, DARK_WOOD);
        m.inMetal(() => m.box(0, 2.0, 0.84, 0.42, 0.04, 0.05, GOLD));
      });
      // Lishkas HaKeilim: sorting table with silver/gold vessels reviewed every 30 days (right).
      m.within(frame(2.5, 0, 0), () => {
        worktop(m, 3.4, marble);
        for (const x of [-1.0, 0, 1.0]) m.within(frame(x, 1.7, 0), () => {
          m.inMetal(() => m.turned([[0.16, 0], [0.06, 0.1], [0.06, 0.3], [0.22, 0.44], [0.24, 0.62], [0.18, 0.62], [0, 0.38]], 14, { color: x === 0 ? GOLD : SILVER }));
        });
      });
    }),
    tableau(kit, 'ab_devir_boxes', source, s.blessing, [
      place(gizbar, -2.5, 1.1, EAST),
      { shape: mason, at: [0, 2.05 + 0.16, -0.05], turn: NORTH, color: WHITE },
      { shape: mason, at: [2.3, 1.25 + 0.16, -0.05], turn: NORTH, color: WHITE },
    ], m => {
      // Overhead timber crossbeam supporting two suspended 3-sided wooden Teivos (open toward wall).
      const beamY = 6.4;
      for (const bx of [-2.4, 3.2]) m.box(bx, beamY / 2, 0, 0.28, beamY, 0.28, DARK_WOOD);
      m.box(0.4, beamY, 0, 6.2, 0.32, 0.36, DARK_WOOD);
      for (const [tx, ty] of [[0, 2.05], [2.3, 1.25]] as const) {
        m.within(frame(tx, ty, 0), () => {
          // Floor, back, left, right — open front facing the Sanctuary wall (-Z).
          m.box(0, 0.08, 0, 1.52, 0.16, 1.22, WOOD);
          m.box(0, 1.25, 0.56, 1.52, 2.35, 0.12, WOOD);
          for (const sx of [-0.70, 0.70]) m.box(sx, 1.25, 0, 0.12, 2.35, 1.22, WOOD);
          // Suspension ropes from top corners to overhead beam.
          for (const sx of [-0.64, 0.64]) m.limb([v3(sx, 2.42, 0), v3(sx, beamY - ty, 0)], [0.032], 6, STRAW);
        });
      }
      // Low stone panel representing the Devir repair zone (never iron hitting stone).
      m.box(1.15, 2.4, -2.1, 5.4, 4.8, 0.38, shade(marble, secondHouse(era) ? 0.96 : 1.0));
    }),
  ];
}

// ---------------------------------------------------------------------------
// The controller
// ---------------------------------------------------------------------------

type Builder = (kit: Kit, era: TempleEraId, site: FestivalSite, shabbos: boolean) => Piece[];

const BUILDERS: Record<FestivalEventId, Builder> = {
  sukkos: buildSukkos,
  pesach: buildPesach,
  shavuos: buildShavuos,
  hakhel: buildHakhel,
  yovel: buildYovel,
  rosh_chodesh: buildRoshChodesh,
  parah_adumah: buildParah,
  shabbos_lechem: buildShabbos,
  kiddush_hachodesh: buildKiddushHachodesh,
  korban_haomer: buildOmer,
  rosh_hashanah: buildRoshHashanah,
  chanukas_habayis: buildChanukasHabayis,
  tu_bav_eitzim: buildTuBav,
  chanukah_kislev: buildChanukah,
  shalosh_regalim: buildShaloshRegalim,
  pesach_sheni: buildPesachSheni,
  shemini_atzeres: buildSheminiAtzeres,
  maamad_taanis: buildMaamadTaanis,
  taharas_hametzora: buildTaharasHaMetzora,
  tiglachas_hanazir: buildTiglachasHaNazir,
  seder_hasotah: buildSederHaSotah,
  shekalim_lishkah: buildShekalimLishkah,
  sacred_craftsmen: buildSacredCraftsmen,
  kohen_gadol_investiture: buildKohenGadolInvestiture,
  sanhedrin_urim: buildSanhedrinUrim,
  mechusrei_kapparah: buildMechusreiKapparah,
  nesachim_chosamos: buildNesachimChosamos,
  arachin_bedek_habayis: buildArachinBedekHaBayis,
};

interface EventSet {
  /** The event and the era. */
  readonly key: string;
  readonly group: THREE.Group;
  readonly pieces: readonly Piece[];
  readonly holding: Holding;
}

/** How many glowing halos a stage may have. They are additive sprites, not lights, so they cost no shader variant. */
const LAMPS = 8;

/** Soft round halo, white at the middle and clear at the edge. The colour of the lamp tints it. */
function haloTexture(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.18, 'rgba(255,255,255,0.62)');
  gradient.addColorStop(0.5, 'rgba(255,255,255,0.16)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = 'festival-halo';
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * The platform of the king in the Second Houses on other days (`HAKHEL_VARIANTS` in templeEras.ts). Hakhel has its own, and the
 * crowds of the other festivals need the place. All three opinions go, for the reading can change while a festival is in view.
 */
const HAKHEL_PLATFORMS = ['sheni-hakhel-nashim', 'sheni-hakhel-azarah', 'sheni-hakhel-har'];

/** Where an object stands, in amos. Figures stand at their own origin, and the vessels are modelled at their place. */
function placeOf(object: THREE.Object3D, out: V3): V3 {
  let vessel: THREE.Mesh | undefined;
  object.traverse((o) => { if (!vessel && (o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh) vessel = o as THREE.Mesh; });
  if (!vessel) return object.getWorldPosition(out).divideScalar(AMAH);
  if (!vessel.geometry.boundingSphere) vessel.geometry.computeBoundingSphere();
  vessel.updateWorldMatrix(true, false);
  return vessel.localToWorld(out.copy(vessel.geometry.boundingSphere!.center)).divideScalar(AMAH);
}

/** `temples` holds the Temple in view. Some set pieces take the place of what stands in it. */
export function buildFestivalStaging(materials: MaterialLibrary, temples?: THREE.Object3D): FestivalStagingController {
  const group = new THREE.Group();
  group.name = 'festival-staging';
  group.scale.setScalar(AMAH);

  let kit: Kit | null = null;
  /** The one set that is built. It outlives `active` only until the event is left for good. */
  let built: EventSet | null = null;
  let active: EventSet | null = null;
  let urimMode: ChoshenUrimModeOption = 'rambam_yah_bulging';
  /** The pieces of the active set that the stage shows. */
  let shown: readonly Piece[] = [];
  let lit: readonly Lamp[] = [];
  let elapsedNow = 0;
  /** The stage in view. */
  let scene = '';
  /** The time of the first frame that showed this stage. Null until then. */
  let began: number | null = null;
  let air: AtmosphereState | null = null;
  let quality: QualityPreset = 'medium';
  let existingPlatformOn = true;
  let lastEventId: FestivalEventId | null = null;
  let lastStageId: string | null = null;
  let lastEra: TempleEraId = 'bayis_shlishi';
  /** The pooled halos of the lamps. */
  const halos: THREE.Sprite[] = [];
  let haloMap: THREE.Texture | null = null;
  const casting = createCasting();
  /** What the pieces in view have put out of sight. */
  const away: THREE.Object3D[] = [];

  const clothBumpFor = (q: QualityPreset): THREE.Texture | null => {
    if (q !== 'high' && q !== 'ultra') return null;
    const lib = materials as ({ linen?: THREE.MeshStandardMaterial } & Partial<MaterialLibrary>) | undefined;
    return lib?.linen?.bumpMap ?? lib?.tashbetzLinen?.map ?? null;
  };

  const applyQuality = (root: THREE.Object3D): void => {
    const lodScale = FESTIVAL_LOD_SCALE[quality];
    const isHigh = quality === 'high';
    const isUltra = quality === 'ultra';
    const rich = isHigh || isUltra;
    const clothBump = clothBumpFor(quality);
    const bumpScale = isUltra ? 0.012 : 0.008;

    if (kit) {
      kit.paint.roughness = isUltra ? 0.80 : isHigh ? 0.83 : 0.86;
    }

    root.traverse((obj) => {
      if ((obj as THREE.LOD).isLOD) {
        const lod = obj as THREE.LOD;
        let base = lod.userData.baseLodDistances as number[] | undefined;
        if (!base || base.length !== lod.levels.length) {
          base = lod.levels.map((lvl) => lvl.distance);
          lod.userData.baseLodDistances = base;
        }
        for (let i = 0; i < lod.levels.length; i++) {
          lod.levels[i]!.distance = base[i]! * lodScale;
        }
      }
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      if (mesh.userData.shadowOnly || mesh.userData.sculpted) return;
      if (FESTIVAL_SKIP_SHADOW.test(mesh.name)) return;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (!mat || mat.transparent || (mat as THREE.ShaderMaterial).isShaderMaterial) return;
      if (mesh.userData.baseCastShadow === undefined) {
        mesh.userData.baseCastShadow = mesh.castShadow;
      }
      const isLivingActor = (mesh as THREE.SkinnedMesh).isSkinnedMesh
        || mat.name === 'people'
        || mat.name === 'people by the fire';
      const isPaintMesh = kit !== null && mat === kit.paint;
      if (isLivingActor) {
        mesh.castShadow = rich ? true : Boolean(mesh.userData.baseCastShadow);
        if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const std = mat as THREE.MeshStandardMaterial;
          if (std.bumpMap !== clothBump) {
            std.bumpMap = clothBump;
            std.needsUpdate = true;
          }
          std.bumpScale = clothBump ? bumpScale : 0;
        }
      } else if (isPaintMesh && isTinyProp(mesh)) {
        mesh.castShadow = false;
      } else if (isPaintMesh) {
        const isCrowd = (mesh as THREE.InstancedMesh).isInstancedMesh && (mesh as THREE.InstancedMesh).count > 40;
        if (isUltra) mesh.castShadow = true;
        else if (isHigh) mesh.castShadow = isCrowd ? Boolean(mesh.userData.baseCastShadow) : true;
        else mesh.castShadow = Boolean(mesh.userData.baseCastShadow);
      }
    });
  };

  const free = (set: EventSet): void => {
    group.remove(set.group);
    kit?.release(set.holding);
    if (built === set) built = null;
  };

  const setFor = (event: FestivalEventId, era: TempleEraId): EventSet => {
    const modeTag = (event === 'parah_adumah' && era === 'bayis_shlishi' ? (existingPlatformOn ? ':herod' : ':sq') : '')
      + (era === 'bayis_shlishi' ? `${shittos.soregChel ? ':chel' : ''}${shittos.ezrasNashim ? ':nashim' : ''}` : '')
      + (event === 'rosh_hashanah' ? `:sh-${shittos.mikdashShofar}` : '')
      + (event === 'sukkos' ? `:sk-${shittos.sukkosAravahCircuit}` : '')
      + (event === 'hakhel' && (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') ? `:hk-${shittos.hakhelBimahLocation}` : '');
    const shabbos = event === 'rosh_chodesh' && inspectionOnShabbos();
    // The hills come with the era. When they are not there yet, `main.ts` sets the stage again as soon as they are.
    const hill = event === 'parah_adumah' && era === 'shiloh'
      ? temples?.getObjectByName('hills of Efrayim')?.userData.hill as HillOfShiloh | undefined ?? null : null;
    const key = `${event}:${era}${modeTag}${shabbos ? ':shabbos' : ''}${hill ? ':hill' : ''}`;
    if (built?.key === key) return built;
    if (!kit) {
      kit = new Kit(materials);
      if (air) kit.setAtmosphere(air);
    }
    const using = kit;
    using.era = era;
    using.urimMode = urimMode;
    using.hill = hill;
    const stages = getEventForEra(event, era).stages;
    using.shots = stages.map(({ cameraAmos }) => cameraAmos);
    using.shotsByProp.clear();
    for (const { stagingProps, cameraAmos } of stages) {
      for (const prop of stagingProps) {
        let list = using.shotsByProp.get(prop);
        if (!list) using.shotsByProp.set(prop, list = []);
        list.push(cameraAmos);
      }
    }
    const baseSite = FESTIVAL_SITES[era];
    let site: FestivalSite = event === 'parah_adumah' && era === 'bayis_shlishi' && !existingPlatformOn && baseSite.causeway
      ? { ...baseSite, causeway: { ...baseSite.causeway, x0: 278.5 } }
      : baseSite;
    if (event === 'hakhel' && (era === 'bayis_sheni' || era === 'bayis_sheni_ezra')) {
      const [hx, hz] = HAKHEL_PLATFORM.places[shittos.hakhelBimahLocation];
      const lv = ERA_LAYOUT[era].levels;
      const hy = shittos.hakhelBimahLocation === 'ezras_nashim'
        ? lv.nashim
        : shittos.hakhelBimahLocation === 'azarah_court'
          ? lv.yisrael
          : 0;
      site = { ...site, bimah: { ...site.bimah, center: [hx, hy, hz] } };
    }
    const { made: pieces, holding } = using.hold(() => BUILDERS[event](using, era, site, shabbos));
    const root = new THREE.Group();
    root.name = key;
    for (const { group: part } of pieces) root.add(part);
    // The old set goes only now, so that the shapes which both use are not built again.
    if (built) free(built);
    applyQuality(root);
    group.add(root);
    return (built = { key, group: root, pieces, holding });
  };

  /**
   * `main.ts` clears the stage and sets it again at once when the Temple round it changes. So an event that is cleared is
   * freed a moment later, and only if nothing has opened one by then.
   */
  const leave = (): void => queueMicrotask(() => {
    if (active || !built) return;
    free(built);
    kit?.rest();
    casting.rest();
  });

  /**
   * Lamps shine as warm additive halos, not as lights (Constitution VI.2: no extra dynamic light). The pool is allocated
   * once, the first time a stage has a lamp, and a halo that has no lamp is hidden.
   */
  const light = (): void => {
    lit = shown.flatMap(({ lamps = [] }) => lamps).slice(0, LAMPS);
    if (lit.length && !halos.length) {
      haloMap = haloTexture();
      for (let i = 0; i < LAMPS; i++) {
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          name: 'festival-halo', map: haloMap, color: 0xffa14a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
          depthWrite: false, fog: false,
        }));
        halo.name = `festival-halo-${i + 1}`;
        halo.visible = false;
        halo.renderOrder = 5;
        halos.push(halo);
        group.add(halo);
      }
    }
    for (const halo of halos) halo.visible = false;
  };

  const giveBack = (): void => {
    for (const object of away) {
      delete object.userData.festivalHidden;
      object.visible = object.userData.avodahActive !== false && !object.userData.storyHidden;
    }
    away.length = 0;
  };

  /** Put out of sight what the pieces in view replace. When an era is still loading, nothing is found, and `main.ts` asks again. */
  const takeOver = (): void => {
    giveBack();
    setHakhelPlatformActive(lastEventId === 'hakhel' && shown.length > 0);
    const wanted = shown.flatMap(({ hides = [] }) => hides);
    const secondHouse = lastEra === 'bayis_sheni' || lastEra === 'bayis_sheni_ezra';
    if (!temples || !shown.length || (!wanted.length && !secondHouse)) return;
    const at = new THREE.Vector3();
    const hide = (object: THREE.Object3D): void => {
      object.userData.festivalHidden = true;
      object.visible = false;
      away.push(object);
    };
    const look = (object: THREE.Object3D): void => {
      if (secondHouse && HAKHEL_PLATFORMS.includes(object.name)) hide(object);
      if (!object.visible || object === group) return;
      const here = wanted.filter(({ name }) => name === object.name);
      if (here.length && here.some(({ near: [x, y, z] }) => Math.hypot(placeOf(object, at).x - x, at.z - z) < 3 && Math.abs(at.y - y) < 5)) {
        hide(object);
      } else {
        for (const child of object.children) look(child);
      }
    };
    look(temples);
  };

  /** Take the scale of the Temple away from the pieces on surveyed ground. The inverse of `templeAmosToWorldMeters`. */
  const seatSurveyed = (): void => {
    const scale = temples?.scale.x ?? 1;
    for (let i = 0; i < shown.length; i++) {
      const { surveyed, group: part } = shown[i]!;
      if (!surveyed) continue;
      part.scale.setScalar(1 / scale);
      part.position.x = SACRED_POINT_X * (scale - 1) / scale;
    }
  };

  /** Put all that moves in its place for the time now. */
  const pose = (): void => {
    if (!active || !kit || !group.visible) return;
    seatSurveyed();
    const glow = air?.lampGlow ?? 1;
    const since = began === null ? 0 : elapsedNow - began;
    kit.update(elapsedNow);
    for (let i = 0; i < shown.length; i++) {
      // Called unbound, as before.
      const move = shown[i]!.update;
      move?.(elapsedNow, since);
    }
    casting.update(elapsedNow);
    // A plain loop: `forEach` with a destructuring callback made a closure on every frame.
    for (let i = 0; i < lit.length; i++) {
      const lamp = lit[i]!;
      const halo = halos[i]!;
      const strength = glow * flicker(elapsedNow, lamp.seed);
      // About 15 amos wide round the great lampstands (power 46) and 7 round a small fire. Day has no lamp glow.
      const opacity = Math.min(0.7, 0.2 * strength * Math.sqrt(lamp.power / 20));
      halo.visible = opacity > 0.012;
      if (!halo.visible) continue;
      halo.position.copy(lamp.at);
      halo.scale.setScalar(2.2 * Math.sqrt(lamp.power) * (0.9 + 0.1 * strength));
      const haloMaterial = halo.material as THREE.SpriteMaterial;
      haloMaterial.color.set(lamp.color);
      haloMaterial.opacity = opacity;
    }
  };

  return {
    group,
    setStage(eventId, stageId, era) {
      const stagedEventId = eventId && isFestivalStagedInEra(eventId, era) ? eventId : null;
      const holyDay = stagedEventId === 'shabbos_lechem' || stagedEventId === 'rosh_hashanah' || stagedEventId === 'shavuos'
        || stagedEventId === 'shalosh_regalim' || stagedEventId === 'shemini_atzeres'
        || stagedEventId === 'pesach' || stagedEventId === 'sukkos' || stagedEventId === 'yovel'
        || (stagedEventId === 'rosh_chodesh' && inspectionOnShabbos());
      if (temples) setKohenGadolTefillinVisible(temples, !holyDay, 'festival');
      lastEventId = stagedEventId;
      lastStageId = stagedEventId ? stageId : null;
      lastEra = era;
      const set = stagedEventId ? setFor(stagedEventId, era) : null;
      if (active && !set) {
        active.group.visible = false;
        leave();
      }
      active = set;
      shown = [];
      if (set && stagedEventId) {
        set.group.visible = true;
        const stage = getEventForEra(stagedEventId, era).stages.find(({ id }) => id === stageId);
        const has = (key: EventStagingKey): boolean => !stage || stage.stagingProps.includes(key);
        for (const part of set.pieces) part.group.visible = part.keys.some(has) && !part.unless?.some(has);
        shown = set.pieces.filter((part) => part.group.visible);
      }
      const next = `${stagedEventId}:${lastStageId}:${era}`;
      if (next !== scene) {
        scene = next;
        began = null;
      }
      takeOver();
      casting.show(shown.flatMap(({ casts = [] }) => casts));
      kit?.setSimchah(shown.some((part) => part.keys.includes('sukkos_lampstands')));
      light();
      pose();
    },
    update(elapsed) {
      elapsedNow = elapsed;
      // A stage begins with its first frame, because `setStage` can come before anything has given the time.
      // If the time jumps back, the stage begins again.
      if (active && (began === null || elapsed < began)) began = elapsed;
      pose();
    },
    setUrimMode(mode) {
      if (mode === urimMode) return;
      urimMode = mode;
      if (kit) kit.urimMode = mode;
      if (lastEventId === 'sanhedrin_urim') pose();
    },
    setQuality(next) {
      quality = next;
      casting.setQuality(next);
      applyQuality(group);
    },
    setAtmosphere(state) {
      air = state;
      kit?.setAtmosphere(state);
    },
    setShittah(next) {
      const soregChel = next.soregChel ?? shittos.soregChel;
      const ezrasNashim = next.ezrasNashim ?? shittos.ezrasNashim;
      const mikdashShofar = next.mikdashShofar ?? shittos.mikdashShofar;
      const sukkosAravahCircuit = next.sukkosAravahCircuit ?? shittos.sukkosAravahCircuit;
      const hakhelBimahLocation = next.hakhelBimahLocation ?? shittos.hakhelBimahLocation;
      const crowdChanged = shittos.soregChel !== soregChel || shittos.ezrasNashim !== ezrasNashim;
      const propChanged = shittos.mikdashShofar !== mikdashShofar || shittos.sukkosAravahCircuit !== sukkosAravahCircuit
        || shittos.hakhelBimahLocation !== hakhelBimahLocation;
      if (!crowdChanged && !propChanged) return;
      shittos.soregChel = soregChel;
      shittos.ezrasNashim = ezrasNashim;
      shittos.mikdashShofar = mikdashShofar;
      shittos.sukkosAravahCircuit = sukkosAravahCircuit;
      shittos.hakhelBimahLocation = hakhelBimahLocation;
      if (lastEventId && (propChanged || lastEra === 'bayis_shlishi')) this.setStage(lastEventId, lastStageId, lastEra);
    },
    setExistingPlatform(on) {
      if (existingPlatformOn === on) return;
      existingPlatformOn = on;
      if (lastEventId === 'parah_adumah' && lastEra === 'bayis_shlishi') {
        this.setStage(lastEventId, lastStageId, lastEra);
      }
    },
    dispose() {
      if (temples) setKohenGadolTefillinVisible(temples, true, 'festival');
      giveBack();
      setHakhelPlatformActive(false);
      casting.dispose();
      if (built) free(built);
      kit?.dispose();
      for (const halo of halos) halo.material.dispose();
      haloMap?.dispose();
      haloMap = null;
      active = kit = null;
      shown = [];
      lit = [];
      halos.length = 0;
      shittos.soregChel = shittos.ezrasNashim = false;
      shittos.mikdashShofar = 'mishnah_ibex';
      shittos.sukkosAravahCircuit = 'rambam_lulav';
      shittos.hakhelBimahLocation = 'ezras_nashim';
      group.clear();
      group.removeFromParent();
    },
  };
}
