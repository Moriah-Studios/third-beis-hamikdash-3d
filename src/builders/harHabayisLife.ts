/**
 * Everyday life on Har HaBayis: the ten stations of `data/harHabayisLife.ts`, with all of their people.
 *
 * - By day the pilgrims go round, the courts sit, and people give, learn and bring their offerings. At twilight all of
 *   that is gone. The twenty-four posts of the watch hold torches, and the Ish Har HaBayis goes from post to post.
 * - Every person is made of a few shared parts, and each part is one `InstancedMesh` for the whole mount. So the number
 *   of draw calls does not grow with the number of people. Furniture is at most three merged meshes.
 * - Each era has a plan (`PLANS`) with places that were measured on its own model. Where a model already has the thing
 *   itself, such as the benches of Lishkas HaGazis in Bayis Sheni, only the people are added.
 * - A movement is a function of the time alone. Camera culling only changes which matrices are submitted.
 *   Pose scratch space and GPU upload ranges are reused across frames.
 * - Nobody has shoes on, and only the Ish Har HaBayis has a staff. Berachos 9:5, Middos 1:2, Beis HaBechirah 7:2.
 * - Nothing here casts a shadow, because the engine draws the shadow map only when something changes. A soft patch on
 *   the floor takes its place. No lights are added either: flames and embers only glow.
 *
 * Everything is in amos, in a group that has the scale of an amah. A person looks along +Z, so the right hand is at -X.
 */
import * as THREE from 'three';
import { SHENI_WATCH } from '../data/events';
import { AMAH } from '../data/dimensions';
import type { TempleEraId } from '../data/eras';
import { HERODIAN_WALLS_AMOS } from '../data/herodianMount';
import { HAR_HABAYIS_STATIONS, sheniWatchPost } from '../data/harHabayisLife';
import type { HarHabayisStationId } from '../data/harHabayisLife';
import type { ShittahOptions } from '../data/shittos';
import { SOURCE_MAP } from '../data/sources';
import { EZRAS_NASHIM_THIRD, NASHIM_STEPS } from '../specs/shittos';
import type { QualityPreset, TimeOfDay } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { lendFarShadowShape } from '../engine/visibility';
import {
  CROWD_FLOATS_PER_INSTANCE,
  CROWD_TINT_FLOATS_PER_INSTANCE,
  applyGpuCrowdTransformPatch,
  createCrowdTintTexture,
  createCrowdTransformTexture,
  markCrowdTextureRows,
  packCrowdInstanceTransforms,
} from '../engine/gpuCrowdVat';
import { drain, type Steps } from '../engine/steps';
import type { CrowdTintBuffer, CrowdTransformBuffer, GpuCrowdPatchHandle } from '../engine/gpuCrowdVat';
import { applyBoxUV } from '../materials/textures';
import type { MaterialLibrary, MaterialName } from '../materials/textures';
import { createNearHeroPool } from './sculptedHumanLoader';

export interface RawWorldCallout {
  readonly personKey: string;
  readonly personaId: string;
  readonly stationId: HarHabayisStationId;
  readonly x: number;
  readonly y: number;
  readonly opacity: number;
  readonly isReply: boolean;
}

export interface PersonWorldState {
  readonly personKey: string;
  readonly personaId: string;
  readonly stationId: HarHabayisStationId;
  readonly phaseKey: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** Whom Settings shows: the Kohanim and Levi'im at their service, and everyone else. */
export interface PeopleShown { kohanim: boolean; others: boolean }

export interface HarHabayisLifeController {
  readonly group: THREE.Group;
  setEra(era: TempleEraId): void;
  /** Twilight shows the watch of the night. Every other hour shows the day. */
  setTimeOfDay(preset: TimeOfDay): void;
  /**
   * Shabbos and Yom Tov: hide only the stations marked `weekdayOnly` (courts, donations, wood-worm inspection,
   * and the offerings of the Nazir, the Metzora and the Sotah). Pilgrims, Torah study, the Sanhedrin at the Cheil
   * and the 24-post watch stay.
   */
  setHolyDay(holyDay: boolean): void;
  /** Lift crowds at the Inner East Gate cleanly onto the 15 semicircular steps when Ezras Nashim is shown. */
  setEzrasNashim(included: boolean): void;
  /** The place of Lishkas HaGazis in Herod's Azarah: in the south by the Mishnah, or in the north by the Rambam (Middos 5:4, Beis HaBechirah 5:17). */
  setSheniChambersOrder(order: ShittahOptions['sheniChambersOrder']): void;
  /** Layout of Azarah Lishkas HaEtz (Middos 5:4: inline row vs. Abba Shaul rear extension under shared roof). */
  setLishkasHaEtzLayout?(layout: ShittahOptions['lishkasHaEtzLayout']): void;
  /** Temporarily suppress/restore an individual station (e.g. `har_sanhedrin_71` during `gazis_*` stories). */
  setStationHidden(id: HarHabayisStationId | string, hidden: boolean): void;
  /** Optional listener fired once per weekday-night patrol cycle when the Ish Har HaBayis strikes the sleeping Levite (Middos 1:2). */
  setStrikeListener(cb: ((worldPos: { x: number; y: number; z: number }) => void) | null): void;
  /** Trigger a short physical reaction (turn toward viewer, lift head, nod) for an interactive character card. */
  interactWithPerson(personKey: string): boolean;
  /** World-space position & live arc phase of one person (in metres), for Follow Camera & Character Cards. */
  getPersonWorldState(personKey: string, elapsed?: number, viewerWorldPos?: THREE.Vector3): PersonWorldState | null;
  /** Projected screen positions of nearby overheard voices (zero GC scratch vectors, max 2 callouts). */
  getVisibleCallouts(camera: THREE.Camera, width: number, height: number, viewerWorldPos?: THREE.Vector3): RawWorldCallout[];
  setVisible(visible: boolean): void;
  /**
   * Hide or show the Kohanim and Levi'im (the 24 posts, the patrol, the service at the gate of Nikanor and the inspectors of the
   * wood), and everyone else. What they hold goes with them. The benches, the tables, the chests and the pots stay.
   * Whoever is hidden has no world state, no callout and nothing for the pointer.
   */
  setPeopleShown(kohanim: boolean, others: boolean): void;
  setQuality(quality: QualityPreset): void;
  /**
   * Allow the far crowd to be placed on the GPU: its merged vertices stay in the space of each part, and one small
   * float texture of 3×4 transforms is sent in each frame. Give `true` only for a WebGL2 renderer with vertex textures.
   * It is used only in frames that are given a viewer. Exact capture, export, WebGPU and Node keep the CPU path.
   */
  setGpuCrowd(enabled: boolean): void;
  /**
   * Set everyone for one moment, in seconds. The same time always gives the same picture.
   * `viewerWorldPos`, when given, is the viewer's eye in world metres. Guards who stand idle by day then turn their heads a little
   * towards a viewer who is 1.8–7.5 m in front of them. Without it, nobody ever looks at the viewer.
   */
  update(elapsed: number, viewerWorldPos?: THREE.Vector3): void;
  updateForView(elapsed: number, frustum: THREE.Frustum, camera: THREE.PerspectiveCamera, height: number, viewerWorldPos?: THREE.Vector3): void;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

type RGB = readonly [number, number, number];
type P2 = readonly [number, number];
type P3 = readonly [number, number, number];

const { clamp, lerp, smoothstep, euclideanModulo } = THREE.MathUtils;
const { PI, abs, atan2, cos, floor, hypot, max, min, sin, sqrt } = Math;
const TAU = PI * 2;
const SOUTH = 0;
const EAST = PI / 2;
const NORTH = PI;
const WEST = -PI / 2;
const signs = [-1, 1] as const;

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const linear = (hex: number): RGB => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
/** A number from 0 to 1 that always belongs to `n`. */
const chance = (n: number): number => {
  const x = sin(n * 127.1 + 311.7) * 43758.5453;
  return x - floor(x);
};
const turnTo = (a: number, b: number, k: number): number => a + (euclideanModulo(b - a + PI, TAU) - PI) * k;
/** 0 outside of the span, 1 inside of it, with soft ends of `soft` seconds. */
const during = (t: number, from: number, to: number, soft: number): number => smoothstep(t, from, from + soft) * (1 - smoothstep(t, to - soft, to));

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------

const WHITE: RGB = [1, 1, 1];
const SKIN = linear(0xc99672);
const DARK_HAIR = linear(0x46311f);
const WHITE_HAIR = linear(0xe9e5dc);
const TURBAN = linear(0xe9e1cf);
const LINEN = linear(0xf1ece0);
const LEVI = linear(0xd8d3c4);
const SHIRT_WHITE = linear(0xf3f1ea);
const HAT_DARK = linear(0x16171d);
const HAT_BAND = linear(0x0b0c10);
const SHTREIMEL_FUR = linear(0x3a2315);
const SHTREIMEL_TOP = linear(0x16161c);
const SPODIK_FUR = linear(0x231914);
const KIPPAH_DARK = linear(0x181c26);
const SERUGAH_BLUE = linear(0x284e8a);
const SERUGAH_GOLD = linear(0xc7a24b);
const TROUSER_NAVY = linear(0x1e283b);
const BELT_DARK = linear(0x271d16);
const GARTEL = linear(0x101116);
const MOURNING = [0x514b46, 0x5d5249, 0x47433f, 0x5a5450].map(linear);
const MOURNING_MODERN = [0x2c2b2c, 0x353333, 0x252527, 0x302f32].map(linear);
const MANTLES = [0xe6dfce, 0xd9d0bb, 0xeae5d8, 0xc9c2b2, 0xdad6cc, 0xbfb6a2].map(linear);
const MANTLES_MODERN = [0x17181f, 0x1c2230, 0x22242c, 0x28211e, 0x1a1d26, 0x262932].map(linear);
/** Modern Bayis Shlishi Yom Tov suit palette: charcoal black, midnight navy, deep slate, dark espresso, oxford grey. */
const DYES_MODERN = [0x17181e, 0x1b263d, 0x27303e, 0x2e2420, 0x3a404b, 0x1c1f29, 0x222c42, 0x2c343f, 0x14151a, 0x332b29, 0x242933].map(linear);
/** Modern Chassidish / Brisker / Chazon Ish kapote & long frock palette: jet charcoal, silk black, midnight obsidian. */
const DYES_CHASSIDISH = [0x14151a, 0x1a1b22, 0x161923, 0x1d1e25].map(linear);
/** Modern Old Yishuv / Yerushalmi Shabbat & Yom Tov striped golden-ochre silk kaftan palette. */
const DYES_YERUSHALMI = [0xd4aa52, 0xc79a3e, 0xdcb460, 0xb88b34].map(linear);
/** Modern Dati Leumi / shirtsleeve Shabbat shirts: crisp white, soft ivory, pale sky-blue. */
const DYES_SHIRTS = [0xf4f2ec, 0xd8e6f4, 0xf0ece0, 0xe8eff7].map(linear);
/** Second Temple Judean palette: unbleached linen, warm ivory, muted indigo/slate, deep wine/argaman, olive, sandstone. */
const DYES_SHENI = [0xe4dcc8, 0x4d627d, 0x6e3645, 0xd9ceb5, 0x6d7754, 0xc4a87e, 0x7a4854, 0x536e7a, 0xdfd2b4, 0x8a5b46, 0x5b7391].map(linear);
/** Biblical wool/linen earth palette: natural fleece cream, ochre, terracotta, cedar brown, desert sage, techeiles trim. */
const DYES_BIBLICAL = [0xa8553a, 0x3c5f8a, 0xc29346, 0x7b563c, 0xe2d5ba, 0x75825b, 0x945238, 0x664935, 0xd2be94, 0xb27e48, 0x4b6a88].map(linear);
/** Modern Bayis Shlishi modest Yom Tov women's dress palette: deep navy, burgundy/wine, forest emerald, plum/aubergine, warm cream/champagne, slate blue, charcoal-plum, olive-teal. */
const DYES_WOMEN_MODERN = [0x1c2b48, 0x6b2234, 0x1f4b3c, 0x4b2848, 0xd8cdb8, 0x3b5370, 0x382b3b, 0x2a5452, 0xf0ebe0, 0xe6dfd0].map(linear);
/** Second Temple Judean women's natural wool/linen dyes: terracotta rose, indigo, ochre-gold, sage, madder crimson, warm ivory, dusty plum. */
const DYES_WOMEN_SHENI = [0xb36454, 0x38527a, 0xc49545, 0x6e8262, 0x8d3540, 0xe4dac4, 0x6e4a60].map(linear);
/** Biblical women's woven wool/linen dyes: warm cream, indigo, crimson, ochre, olive, russet. */
const DYES_WOMEN_BIBLICAL = [0xe3d6bc, 0x3b5984, 0x93393e, 0xc39242, 0x6b7850, 0x995338].map(linear);
const SHEITEL_HAIR = linear(0x3b2618);
const HEADBAND_DARK = linear(0x1b1d26);
const TICHEL_NAVY = linear(0x2c4764);
const TICHEL_GOLD = linear(0xd6bf8a);
const WOMAN_HAT_PLUM = linear(0x2d2236);
const WOMAN_HAT_BAND = linear(0x6e3a4b);
const DYES = DYES_BIBLICAL;
/** Independent skin-tone multipliers across Klal Yisrael heritage (11 tones: fair Ashkenazi through Ethiopian deep bronze-brown). */
const SKIN_RANGE: readonly RGB[] = [
  [1.14, 1.07, 1.02], // 0: fair Ashkenazi rosy-olive
  [1.08, 1.02, 0.96], // 1: fair warm peach-olive
  [1.04, 0.99, 0.92], // 2: light olive
  [1.01, 0.96, 0.88], // 3: light golden olive
  [0.94, 0.86, 0.76], // 4: sun-warmed Mediterranean tan
  [0.99, 0.91, 0.74], // 5: golden ochre
  [0.86, 0.75, 0.62], // 6: warm olive-tan (Sefardi / Mizrachi)
  [0.80, 0.67, 0.54], // 7: warm bronze (Teimani / Mizrachi)
  [0.72, 0.58, 0.46], // 8: deep warm bronze-olive (Teimani)
  [0.54, 0.40, 0.31], // 9: rich warm brown (Ethiopian Beta Israel)
  [0.46, 0.34, 0.26], // 10: deep warm mahogany-brown (Ethiopian Beta Israel)
];
/** Independent hair/beard/peyos tones (9 tones — decoupled from skin tint via aHairMask & aAltColor). */
const HAIR_RANGE: readonly RGB[] = [
  linear(0x161210), // 0: jet black
  linear(0x281b13), // 1: deep espresso
  linear(0x472f1d), // 2: warm dark brown
  linear(0x634025), // 3: chestnut
  linear(0x7c4324), // 4: warm auburn
  linear(0x8c6d46), // 5: light sandy-brown (Ashkenazi)
  linear(0x9c4622), // 6: red-auburn / gingi (Ashkenazi)
  linear(0x746d66), // 7: salt-and-pepper
  linear(0xd8d3c9), // 8: silver-white
];
/** Independent garment trim / sash / shawl accent palettes per era. */
const TRIM_ANCIENT: readonly RGB[] = [
  linear(0x1f497d), // techeiles indigo
  linear(0x6b2248), // argaman wine
  linear(0x9a3228), // madder crimson
  linear(0x3a6450), // olive-sage
  linear(0xaa7b36), // ochre-gold
  linear(0x523724), // cedar-brown
];
const TRIM_MODERN: readonly RGB[] = [
  linear(0x10131b), // black silk
  linear(0x1b2d52), // midnight navy
  linear(0x5b1824), // burgundy tie/accent
  linear(0x263240), // slate charcoal
  linear(0x333b4a), // pewter grey
  linear(0xcfa442), // Sefardi rabbinic gold brocade
  linear(0x9e2a2b), // Ethiopian tibeb crimson-gold
  linear(0x264b8a), // Bukharian royal blue-gold
  linear(0x3a2a1e), // dark espresso silk
];

export type Heritage = 'ashkenazi' | 'sefardi' | 'mizrachi' | 'teimani' | 'ethiopian' | 'levantine';
const trimsForEra = (era: TempleEraId): readonly RGB[] =>
  era === 'bayis_shlishi' ? TRIM_MODERN : TRIM_ANCIENT;

function dyesForEra(era: TempleEraId): readonly RGB[] {
  if (era === 'bayis_shlishi') return DYES_MODERN;
  if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') return DYES_SHENI;
  return DYES_BIBLICAL;
}
function womanDyesForEra(era: TempleEraId): readonly RGB[] {
  if (era === 'bayis_shlishi') return DYES_WOMEN_MODERN;
  if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') return DYES_WOMEN_SHENI;
  return DYES_WOMEN_BIBLICAL;
}
function mantlesForEra(era: TempleEraId): readonly RGB[] {
  return era === 'bayis_shlishi' ? MANTLES_MODERN : MANTLES;
}
function mourningForEra(era: TempleEraId): readonly RGB[] {
  return era === 'bayis_shlishi' ? MOURNING_MODERN : MOURNING;
}
const CEDAR = linear(0x8a5535);
const FIG = linear(0xa99272);
const NUT = linear(0x5f4632);
/** The oil tree of Tamid 2:3. It is not the olive, whose wood does not go on the altar. */
const OIL_TREE = linear(0xb98f4e);
const TABLE = linear(0x74492c);
const CLAY = linear(0xb4714a);
const PARCHMENT = linear(0xe4d3ab);
const WICKER = linear(0xbf9a5e);
const BREAD = linear(0xc98d45);
const SILVER = linear(0xcfd3d6);
const DARK: RGB = [0.012, 0.009, 0.007];

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

/** One ring of a body round the Y axis, at height `y`, with half width, half depth and the place of its middle. */
interface Ring { readonly y: number; readonly w: number; readonly d?: number; readonly z?: number; readonly c?: RGB }
interface LoftOptions {
  /** Height at which the last ring closes to a point. */
  readonly top?: number;
  readonly topAt?: number;
  readonly color?: RGB;
  /** Colour of one corner, by the number of its ring and of its side. Side 0 is in front. */
  readonly paint?: (ring: number, side: number, color: RGB) => RGB;
  /** Per-vertex dye mask (1 = tinted by instanceColor, 0 = fixed vertex color such as white shirt/tzitzis). */
  readonly dye?: number | ((ring: number, side: number) => number);
  /** Per-vertex hair/beard/peyos mask (1 = tinted by aAltColor on head meshes). */
  readonly hairMask?: number | ((ring: number, side: number) => number);
  /** Per-vertex trim/sash/border mask (1 = tinted by aAltColor on cloth meshes). */
  readonly trimMask?: number | ((ring: number, side: number) => number);
  /** Radial multiplier by ring index and azimuth angle (0 = front +Z). */
  readonly ripple?: (ring: number, angle: number) => number;
  readonly at?: THREE.Matrix4;
  /** The lower end is closed as well. */
  readonly base?: boolean;
}

const corner = new THREE.Vector3();
const edge = new THREE.Vector3();
const other = new THREE.Vector3();

/** Collects triangles, with a normal and a colour at each corner. */
class Shape {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly dyes: number[] = [];
  private readonly hairMasks: number[] = [];
  private readonly trimMasks: number[] = [];
  private readonly index: number[] = [];

  get empty(): boolean { return this.index.length === 0; }

  /** Add corners and triangles. The normals follow from the triangles that share a corner. */
  private patch(
    points: readonly P3[],
    triangles: readonly number[],
    color: (i: number) => RGB,
    at?: THREE.Matrix4,
    dye: (i: number) => number = () => 1,
    hairMask: (i: number) => number = () => 0,
    trimMask: (i: number) => number = () => 0,
  ): void {
    const first = this.positions.length / 3;
    const placed = points.map((p) => {
      corner.set(...p);
      if (at) corner.applyMatrix4(at);
      return [corner.x, corner.y, corner.z] as const;
    });
    const sums = placed.map((): [number, number, number] => [0, 0, 0]);
    for (let i = 0; i < triangles.length; i += 3) {
      const [a, b, c] = [placed[triangles[i]!]!, placed[triangles[i + 1]!]!, placed[triangles[i + 2]!]!];
      edge.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      other.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
      edge.cross(other);
      for (let k = 0; k < 3; k++) {
        const sum = sums[triangles[i + k]!]!;
        sum[0] += edge.x; sum[1] += edge.y; sum[2] += edge.z;
        this.index.push(first + triangles[i + k]!);
      }
    }
    placed.forEach((p, i) => {
      this.positions.push(...p);
      const [x, y, z] = sums[i]!;
      const l = hypot(x, y, z);
      this.normals.push(...(l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0]));
      this.colors.push(...color(i));
      this.dyes.push(dye(i));
      this.hairMasks.push(hairMask(i));
      this.trimMasks.push(trimMask(i));
    });
  }

  /** A skin over rings, from the lowest to the highest. */
  loft(rings: readonly Ring[], sides: number, { top, topAt = 0, color = WHITE, paint, dye, hairMask, trimMask, ripple, at, base = false }: LoftOptions = {}): this {
    const points: P3[] = [];
    const triangles: number[] = [];
    rings.forEach(({ y, w, d = w, z = 0 }, j) => {
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * TAU;
        const m = ripple ? ripple(j, a) : 1;
        points.push([w * m * sin(a), y, z + d * m * cos(a)]);
      }
    });
    const ring = (j: number, k: number): number => j * sides + (k % sides);
    for (let j = 0; j + 1 < rings.length; j++) {
      for (let k = 0; k < sides; k++) triangles.push(ring(j, k), ring(j, k + 1), ring(j + 1, k + 1), ring(j, k), ring(j + 1, k + 1), ring(j + 1, k));
    }
    if (top !== undefined) {
      const last = rings.length - 1;
      points.push([0, top, topAt]);
      for (let k = 0; k < sides; k++) triangles.push(ring(last, k), ring(last, k + 1), points.length - 1);
    }
    if (base) for (let k = 1; k + 1 < sides; k++) triangles.push(ring(0, 0), ring(0, k + 1), ring(0, k));
    this.patch(
      points,
      triangles,
      (i) => {
        // The point at the top comes after the last ring.
        const j = floor(i / sides);
        const own = rings[j]?.c ?? color;
        return paint ? paint(j, i % sides, own) : own;
      },
      at,
      dye === undefined
        ? undefined
        : typeof dye === 'function'
          ? (i) => dye(floor(i / sides), i % sides)
          : () => dye,
      hairMask === undefined
        ? undefined
        : typeof hairMask === 'function'
          ? (i) => hairMask(floor(i / sides), i % sides)
          : () => hairMask,
      trimMask === undefined
        ? undefined
        : typeof trimMask === 'function'
          ? (i) => trimMask(floor(i / sides), i % sides)
          : () => trimMask,
    );
    return this;
  }

  /** Flat triangles, three corners each, that share nothing. */
  facets(corners: readonly P3[], color: RGB, at?: THREE.Matrix4, dye = 1, hairMask = 0): this {
    this.patch(corners, range(corners.length), () => color, at, () => dye, () => hairMask);
    return this;
  }

  /** A cloth over rows of points, from the left to the right of the one who wears it, and from the top down. */
  sheet(
    rows: readonly (readonly P3[])[],
    color: (row: number, i: number) => RGB,
    dye: number | ((row: number, i: number) => number) = 1,
    hairMask: number | ((row: number, i: number) => number) = 0,
    trimMask: number | ((row: number, i: number) => number) = 0,
  ): this {
    const n = rows[0]!.length;
    const triangles = range(rows.length - 1).flatMap((j) => range(n - 1).flatMap((i) => {
      const a = j * n + i;
      return [a, a + n, a + n + 1, a, a + n + 1, a + 1];
    }));
    this.patch(
      rows.flat(),
      triangles,
      (i) => color(floor(i / n), i % n),
      undefined,
      typeof dye === 'function' ? (i) => dye(floor(i / n), i % n) : () => dye,
      typeof hairMask === 'function' ? (i) => hairMask(floor(i / n), i % n) : () => hairMask,
      typeof trimMask === 'function' ? (i) => trimMask(floor(i / n), i % n) : () => trimMask,
    );
    return this;
  }

  quad(a: P3, b: P3, c: P3, d: P3, color: RGB = WHITE, at?: THREE.Matrix4, dye = 1): this {
    this.patch([a, b, c, d], [0, 1, 2, 0, 2, 3], () => color, at, () => dye);
    return this;
  }

  /** A block that stands on `y0`. Nobody sees the side that it stands on, unless it is asked for. */
  block(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: RGB = WHITE, at?: THREE.Matrix4, under = false): this {
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], color, at);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], color, at);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], color, at);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], color, at);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], color, at);
    if (under) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], color, at);
    return this;
  }

  /** Half a ring, open towards -Z. `profile` runs over it from the inner foot to the outer one, as [radius, height]. */
  halfRing(profile: readonly P2[], parts: number, at?: THREE.Matrix4): this {
    const on = ([r, y]: P2, i: number): P3 => [r * cos((i / parts) * PI), y, r * sin((i / parts) * PI)];
    for (let j = 0; j + 1 < profile.length; j++) {
      const [p, q] = [profile[j]!, profile[j + 1]!];
      const points = range(parts + 1).flatMap((i) => [on(p, i), on(q, i)]);
      this.patch(points, range(parts).flatMap((i) => [i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 1]), () => WHITE, at);
      if (p[1] !== q[1] || p[1] <= 0) continue;
      this.quad([q[0], 0, 0], [p[0], 0, 0], [p[0], p[1], 0], [q[0], q[1], 0], WHITE, at);
      this.quad([-p[0], 0, 0], [-q[0], 0, 0], [-q[0], q[1], 0], [-p[0], p[1], 0], WHITE, at);
    }
    return this;
  }

  /** A round piece of wood between two points. */
  /** A round pole from `a` to `b`. `to` brings both into place, if they are given in the frame of a group. */
  log(a: P3, b: P3, r: number, color: RGB, sides = 5, to?: THREE.Matrix4): this {
    const way = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const at = new THREE.Matrix4().compose(new THREE.Vector3(...a), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()), new THREE.Vector3(1, 1, 1));
    if (to) at.premultiply(to);
    const l = way.length();
    this.loft([{ y: 0, w: r }, { y: l, w: r * 0.94 }], sides, { color, at });
    const ends = (y: number, up: boolean): void => {
      const p = range(sides).map((k): P3 => [r * 0.97 * sin((k / sides) * TAU), y, r * 0.97 * cos((k / sides) * TAU)]);
      const fan = range(sides - 2).flatMap((k) => (up ? [0, k + 1, k + 2] : [0, k + 2, k + 1]));
      this.patch(p, fan, () => shade(color, 1.55), at);
    };
    ends(0, false);
    ends(l, true);
    return this;
  }

  /** `alpha` gives the opacity of each corner, for soft edges. */
  build(alpha?: (i: number) => number): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const n = this.positions.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    const colors = alpha ? range(n).flatMap((i) => [...this.colors.slice(i * 3, i * 3 + 3), alpha(i)]) : this.colors;
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, alpha ? 4 : 3));
    if (!alpha) {
      g.setAttribute('aDye', new THREE.Float32BufferAttribute(this.dyes, 1));
      g.setAttribute('aHairMask', new THREE.Float32BufferAttribute(this.hairMasks, 1));
      g.setAttribute('aTrimMask', new THREE.Float32BufferAttribute(this.trimMasks, 1));
      const uvs = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        const px = this.positions[i * 3]!;
        const py = this.positions[i * 3 + 1]!;
        const pz = this.positions[i * 3 + 2]!;
        uvs[i * 2] = (atan2(px, pz) / TAU + 0.5) * 3;
        uvs[i * 2 + 1] = py * 1.4;
      }
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    }
    g.setIndex(this.index);
    return g;
  }
}

/** A place, turned about Y. */
const spot = (x: number, y: number, z: number, yaw = 0, pitch = 0): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));

// ---------------------------------------------------------------------------
// The parts of a person
// ---------------------------------------------------------------------------

/** Folds: every second side of a cloth lies a little in the shade. */
const folds = (deep: number) => (_: number, side: number, c: RGB): RGB => shade(c, side % 2 ? 1 - deep : 1);

type MeshDetail = 'far' | 'near' | 'hi';
const detailSides = (d: MeshDetail, far: number, near: number, hi: number): number =>
  (d === 'far' ? far : d === 'hi' ? hi : near);

/** Half the width and depth of the hem of each long garment, for a person of size 1. `longestStep` keeps the feet below it. */
const ROBE_HEM = { w: 0.53, d: 0.5 } as const;
const DRESS_HEM = { w: 0.6, d: 0.55 } as const;
const KAPOTE_HEM = { w: 0.465, d: 0.42 } as const;

/** A robe with a knotted sash, neckline collar hem & crisp Techeiles/indigo Tallis border stripes, from hem to neck. */
function robeShape(detail: MeshDetail): THREE.BufferGeometry {
  const sides = detailSides(detail, 8, 14, 22);
  const skirtRipple = (ring: number, a: number): number => 1 + (0.042 * max(0, 1 - ring / 7.2)) * cos(7 * a + ring * 0.25);
  const chestRipple = (ring: number, a: number): number => 1 + (ring === 1 || ring === 2 ? 0.024 * cos(5 * a) : 0);
  const shape = new Shape()
    .loft([
      { y: 0.03, ...ROBE_HEM, c: shade(WHITE, 0.72) },
      { y: 0.16, w: 0.512, d: 0.482, c: shade(WHITE, 0.88) },
      { y: 0.26, w: 0.497, d: 0.466, c: WHITE },
      { y: 0.35, w: 0.484, d: 0.451, c: shade(WHITE, 0.82) },
      { y: 0.41, w: 0.475, d: 0.442, c: shade(WHITE, 0.94) },
      { y: 0.56, w: 0.454, d: 0.418, c: shade(WHITE, 0.84) },
      { y: 1.08, w: 0.392, d: 0.344, c: shade(WHITE, 0.91) },
      { y: 1.54, w: 0.355, d: 0.29, c: shade(WHITE, 0.89) },
      { y: 1.9, w: 0.335, d: 0.26, c: shade(WHITE, 0.86) },
    ], sides, {
      paint: folds(0.14),
      dye: (ring) => (ring === 1 || ring === 2 || ring === 4 ? 0 : 1),
      trimMask: (ring) => (ring === 1 || ring === 2 || ring === 4 ? 0.92 : 0),
      ripple: skirtRipple,
    })
    .loft([
      { y: 1.88, w: 0.35, d: 0.275, c: shade(WHITE, 0.94) },
      { y: 1.98, w: 0.356, d: 0.282, c: WHITE },
      { y: 2.08, w: 0.35, d: 0.275, c: shade(WHITE, 0.94) },
    ], sides, { color: WHITE, dye: 0, trimMask: 0.95 })
    .loft([
      { y: 2.06, w: 0.335, d: 0.265, c: shade(WHITE, 0.92) },
      { y: 2.42, w: 0.395, d: 0.275, c: shade(WHITE, 0.96) },
      { y: 2.68, w: 0.42, d: 0.258 },
      { y: 2.88, w: 0.255, d: 0.185, c: shade(WHITE, 0.95) },
    ], sides, { paint: folds(0.07), ripple: chestRipple, top: 3.06 })
    // Clean woven neckline collar hem
    .loft([
      { y: 2.84, w: 0.262, d: 0.194, c: shade(WHITE, 0.84) },
      { y: 2.91, w: 0.236, d: 0.178, c: WHITE },
    ], detailSides(detail, 6, 10, 16), { color: WHITE, dye: 0, trimMask: 0.85 });
  if (detail !== 'far') {
    // Waist-sash knot & asymmetric hanging woven sash ends on the front-left hip
    const kSides = detail === 'hi' ? 8 : 6;
    shape.loft([
      { y: 1.91, w: 0.056, d: 0.046, c: shade(WHITE, 0.84) },
      { y: 1.98, w: 0.070, d: 0.056, c: shade(WHITE, 1.06) },
      { y: 2.05, w: 0.054, d: 0.044, c: shade(WHITE, 0.90) },
    ], kSides, { color: WHITE, dye: 0, trimMask: 0.95, base: true, top: 2.07, at: spot(0.11, 0, 0.278) });
    for (const [dx, yEnd, dz, k] of [[-0.028, 1.32, 0.014, 0.92], [0.032, 1.20, 0.008, 1.04]] as const) {
      shape.loft([
        { y: yEnd, w: 0.036, d: 0.020, c: shade(WHITE, k * 0.86) },
        { y: lerp(yEnd, 1.95, 0.5), w: 0.032, d: 0.018, c: shade(WHITE, k) },
        { y: 1.96, w: 0.028, d: 0.018, c: shade(WHITE, k * 0.94) },
      ], 6, { color: WHITE, dye: 0, trimMask: 0.95, base: true, at: spot(0.11 + dx, 0, 0.286 + dz) });
    }
    addTzitzis(shape, 1.88, 1.46, 0.36, detail);
  }
  return shape.build();
}

/** An elder on a bench, wrapped in his Tallis mantle with crisp indigo border stripes & neckline collar hem. The bench is an amah high, and the origin is on the floor below him. */
function seatedShape(detail: MeshDetail): THREE.BufferGeometry {
  const hem: RGB = TECHEILES_RGB;
  const hemPin: RGB = TECHEILES_LIGHT;
  // Sculpted draped lap & shin wrap from left outer side -> thigh valley -> right outer side
  const rows: readonly P3[] = [
    [0.46, 1.12, 0.08],
    [0.46, 1.24, 0.30],
    [0.45, 1.21, 0.52],
    [0.43, 1.02, 0.70],
    [0.44, 0.58, 0.72],
    [0.45, 0.34, 0.735],
    [0.45, 0.24, 0.742],
  ];
  const cols = detail === 'hi' ? 14 : 8;
  const line = ([w, y, z]: P3, r: number): P3[] =>
    range(cols + 1).map((i) => {
      const s = (i / cols) * 2 - 1; // -1..+1
      const knee = r > 0 && r < 5 ? Math.exp(-(((Math.abs(s) - 0.52) / 0.34) ** 2)) * 0.025 : 0;
      const dip = Math.exp(-((s / 0.24) ** 2)) * (r < 4 ? 0.055 : 0.032);
      const wrapBack = s * s * s * s * (r < 3 ? 0.12 : 0.06);
      return [s * w, y + knee - dip, z - wrapBack - dip * 0.45];
    });
  const [hip, , knee, shin, , , band] = [rows[0]!, rows[1]!, rows[2]!, rows[3]!, rows[4]!, rows[5]!, rows[6]!];
  const foot: P3 = [0.47, 0.04, 0.79];
  const at = (s: number, [w, y, z]: P3): P3 => [s * w, y, z];
  const shape = new Shape()
    .loft([
      { y: 0.96, w: 0.5, d: 0.36, z: -0.04, c: shade(WHITE, 0.8) },
      { y: 1.44, w: 0.485, d: 0.33, z: -0.06, c: shade(WHITE, 0.9) },
      { y: 1.95, w: 0.47, d: 0.3, z: -0.08 },
      { y: 2.34, w: 0.41, d: 0.25, z: -0.07 },
      { y: 2.52, w: 0.26, d: 0.18, z: -0.06, c: shade(WHITE, 0.94) },
    ], detailSides(detail, 8, 12, 20), { paint: folds(0.08), ripple: (r, a) => 1 + (r < 3 ? 0.025 * cos(6 * a) : 0), top: 2.62, topAt: -0.06 })
    // Clean neckline collar hem on seated mantle
    .loft([
      { y: 2.46, w: 0.268, d: 0.188, z: -0.056, c: shade(hem, 0.86) },
      { y: 2.54, w: 0.242, d: 0.172, z: -0.058, c: hem },
    ], detailSides(detail, 6, 10, 16), { color: hem, dye: 0.32 })
    .sheet(rows.map((p, r) => line(p, r)), (r, i) => {
      const s = (i / cols) * 2 - 1;
      const valley = Math.exp(-((s / 0.24) ** 2)) * 0.20;
      const edge = s * s * 0.14;
      const shadeK = 0.99 - valley - edge - (r >= 4 ? 0.06 : 0);
      if (r === 5) return shade(hemPin, shadeK);
      return shade(WHITE, shadeK);
    }, (r) => (r === 5 ? 0.24 : 1))
    .quad(at(-1, foot), at(1, foot), at(1, band), at(-1, band), hem, undefined, 0.24);
  for (const s of signs) {
    const side: P3[] = [[s * 0.46, 0.04, 0.08], at(s, foot), at(s, shin), at(s, hip)];
    const [a, b, c, d] = (s < 0 ? side : [side[1], side[0], side[3], side[2]]) as [P3, P3, P3, P3];
    shape.quad(a, b, c, d, shade(WHITE, 0.72)).facets(s < 0 ? [at(s, hip), at(s, shin), at(s, knee)] : [at(s, shin), at(s, hip), at(s, knee)], shade(WHITE, 0.8));
  }
  if (detail !== 'far') addTzitzis(shape, 1.24, 0.88, 0.47, detail);
  return shape.build();
}

/** One who sits on the ground with his legs crossed below the robe, sculpted shoulders, folded arms, and knee contour. */
function groundedShape(detail: MeshDetail): THREE.BufferGeometry {
  const sides = detailSides(detail, 10, 14, 22);
  const gShape = new Shape()
    .loft([
      { y: 0.02, w: 0.68, d: 0.56, z: 0.16, c: shade(WHITE, 0.72) },
      { y: 0.18, w: 0.70, d: 0.58, z: 0.22, c: shade(WHITE, 0.94) },
      { y: 0.34, w: 0.64, d: 0.52, z: 0.18, c: shade(WHITE, 0.98) },
      { y: 0.48, w: 0.48, d: 0.38, z: 0.05, c: shade(WHITE, 0.80) },
      { y: 0.78, w: 0.43, d: 0.30, z: -0.02, c: shade(WHITE, 0.90) },
      { y: 1.16, w: 0.46, d: 0.29, z: -0.04, c: shade(WHITE, 0.96) },
      { y: 1.44, w: 0.44, d: 0.25, z: -0.04, c: WHITE },
      { y: 1.56, w: 0.25, d: 0.18, z: -0.03, c: shade(WHITE, 0.92) },
    ], sides, {
      paint: folds(0.06),
      dye: (ring) => (ring === 1 ? 0.18 : 1),
      trimMask: (ring) => (ring === 1 ? 0.76 : 0),
      ripple: (ring, a) => (ring <= 2 ? 1 + 0.08 * cos(2 * a) + 0.04 * cos(4 * a) : 1 + 0.025 * cos(6 * a)),
      top: 1.66,
      topAt: -0.03,
    })
    // Draped crossed knee lobes in front so silhouette reads unmistakably human instead of a bell.
    .loft([
      { y: 0.06, w: 0.26, d: 0.24, c: shade(WHITE, 0.82) },
      { y: 0.22, w: 0.28, d: 0.24, c: WHITE },
      { y: 0.34, w: 0.18, d: 0.16, c: shade(WHITE, 0.92) },
    ], 8, { color: WHITE, dye: 1, base: true, top: 0.36, at: spot(-0.34, 0, 0.28) })
    .loft([
      { y: 0.06, w: 0.26, d: 0.24, c: shade(WHITE, 0.82) },
      { y: 0.22, w: 0.28, d: 0.24, c: WHITE },
      { y: 0.34, w: 0.18, d: 0.16, c: shade(WHITE, 0.92) },
    ], 8, { color: WHITE, dye: 1, base: true, top: 0.36, at: spot(0.34, 0, 0.28) })
    .loft([
      { y: 1.48, w: 0.24, d: 0.18, z: -0.03, c: shade(WHITE, 0.88) },
      { y: 1.56, w: 0.21, d: 0.16, z: -0.03, c: WHITE },
    ], detailSides(detail, 6, 10, 16), { color: WHITE, dye: 0.25, trimMask: 0.72 });

  if (detail !== 'far') addTzitzis(gShape, 0.44, 0.12, 0.56, detail);
  return gShape.build();
}

const NECK: Ring = { y: -0.08, w: 0.135, d: 0.15, z: 0.01 };
/** Only a face without a beard shows it. */
const JAW: Ring = { y: 0.08, w: 0.165, d: 0.19, z: 0.03 };
const CHEEK: Ring = { y: 0.21, w: 0.184, d: 0.198, z: 0.025 };
const BROW: Ring = { y: 0.34, w: 0.195, d: 0.205, z: 0.02 };
const LIP_TONE = linear(0xb0755c);

/** High/Ultra sculpted facial features: brows, eyes, sculpted ears, optional lips & peyos. */
function addFaceSculpt(
  shape: Shape,
  _hair: RGB,
  { woman = false, hasBeard = false, peyos = false }: { woman?: boolean; hasBeard?: boolean; peyos?: boolean },
): void {
  const earX = woman ? 0.162 : 0.178;
  const eyeX = woman ? 0.058 : 0.065;
  const eyeY = woman ? 0.262 : 0.272;
  const eyeZ = woman ? 0.186 : 0.202;
  const browY = woman ? 0.302 : 0.312;
  const flush = (k: number): RGB => [SKIN[0] * k * 1.07, SKIN[1] * k * 0.95, SKIN[2] * k * 0.93];
  for (const s of signs) {
    // Sculpted ear shell on each side of the head
    // Blood shows through the thin skin of the ear: a little redder than the cheek beside it.
    shape.loft([
      { y: 0.175, w: 0.026, d: 0.032, c: flush(0.88) },
      { y: 0.235, w: 0.036, d: 0.044, c: flush(0.96) },
      { y: 0.285, w: 0.028, d: 0.036, c: flush(0.90) },
    ], 6, { color: flush(0.92), top: 0.305, base: true, at: spot(s * earX, 0, 0.008) });
    // Subtle shaded eye recess & natural brow ridge (avoid stark protruding black cylinders on mid-distance crowds)
    const eyeTone = shade(SKIN, 0.34);
    shape.loft([
      { y: eyeY - 0.009, w: 0.021, d: 0.007, c: eyeTone },
      { y: eyeY + 0.009, w: 0.021, d: 0.007, c: eyeTone },
    ], 6, { color: eyeTone, dye: 0.25, hairMask: 0, top: eyeY + 0.011, base: true, at: spot(s * eyeX, 0, eyeZ - 0.006) });
    shape.loft([
      { y: browY - 0.006, w: 0.036, d: 0.008, c: WHITE },
      { y: browY + 0.006, w: 0.034, d: 0.007, c: WHITE },
    ], 6, { color: WHITE, dye: 0, hairMask: 1, top: browY + 0.008, base: true, at: spot(s * (eyeX + 0.003), 0, eyeZ - 0.001) });
    // Sculpted Chassidish peyos framing the cheeks when wearing shtreimel/spodik
    if (peyos) {
      shape.loft([
        { y: 0.02, w: 0.022, d: 0.022, z: 0.01, c: shade(WHITE, 0.86) },
        { y: 0.14, w: 0.028, d: 0.028, z: 0.006, c: WHITE },
        { y: 0.28, w: 0.032, d: 0.030, z: 0.002, c: shade(WHITE, 0.95) },
      ], 6, { color: WHITE, dye: 0, hairMask: 1, base: true, at: spot(s * 0.168, 0, 0.055) });
    }
  }
  if (!hasBeard) {
    // Subtle sculpted lip line
    shape.loft([
      { y: 0.104, w: woman ? 0.044 : 0.048, d: 0.012, c: LIP_TONE },
      { y: 0.120, w: woman ? 0.042 : 0.046, d: 0.013, c: shade(LIP_TONE, 1.06) },
    ], 6, { color: LIP_TONE, top: 0.124, base: true, at: spot(0, 0, woman ? 0.184 : 0.200) });
  }
}

/** High/Ultra 3D raised suit lapels, collar fold, and optional tie/buttons on +Z chest. */
function addSuitLapels(shape: Shape, topY: number, waistY: number, chestZ: number, tie: boolean): void {
  const midY = lerp(waistY, topY, 0.58);
  const lapelCol = shade(WHITE, 0.68);
  for (const s of signs) {
    const grid: P3[][] = [
      [[s * 0.045, waistY + 0.14, chestZ + 0.014], [s * 0.135, waistY + 0.16, chestZ + 0.008]],
      [[s * 0.095, midY, chestZ + 0.024], [s * 0.215, midY + 0.03, chestZ + 0.004]],
      [[s * 0.125, topY - 0.10, chestZ - 0.010], [s * 0.225, topY - 0.08, chestZ - 0.028]],
    ];
    shape.sheet(s > 0 ? grid : grid.map((r) => [r[1]!, r[0]!]), () => lapelCol, 1);
  }
  if (tie) {
    shape.loft([
      { y: waistY + 0.14, w: 0.036, d: 0.016, c: shade(HAT_DARK, 1.15) },
      { y: midY, w: 0.032, d: 0.016, c: HAT_DARK },
      { y: topY - 0.14, w: 0.038, d: 0.018, c: shade(HAT_DARK, 1.1) },
    ], 6, { color: HAT_DARK, dye: 0, base: true, top: topY - 0.11, at: spot(0, 0, chestZ + 0.012) });
  }
}

/** Volumetric cheek-to-chin layered beard with sculpted arched mustache & feathered serrated lock tips. */
function addRealisticBeard(shape: Shape, detail: MeshDetail, beard: number): void {
  if (beard <= 0) return;
  const hi = detail === 'hi';
  // 1. Darkened inner depth core beneath the jaw so side profiles show genuine beard fullness.
  const bCols = detailSides(detail, 6, 10, 14);
  const bRows = detailSides(detail, 3, 5, 7);
  if (detail !== 'far') {
    const coreCols = max(4, Math.floor(bCols * 0.7));
    const coreRows = max(2, bRows - 1);
    const coreGrid: P3[][] = range(coreRows + 1).map((r) => {
      const f = r / coreRows;
      return range(coreCols + 1).map((j) => {
        const u = (j / coreCols) * 2 - 1;
        const a = u * 1.24;
        const hang = (1 - u * u * 0.74) * beard * 0.90;
        const y = lerp(0.168 - u * u * 0.036, 0.056 - hang, f);
        const radW = lerp(0.168, 0.104, f * 0.82);
        const radD = lerp(0.194, 0.214, f * 0.72);
        return [sin(a) * radW, y, 0.020 + cos(a) * radD];
      });
    });
    shape.sheet(coreGrid, (r) => shade(WHITE, 0.62 - 0.10 * (r / coreRows)), 0, 1);
  }
  // 2. Sculpted outer cheek-to-chin locks with clustered vertical ridges & feathered serrated lower tips.
  const beardGrid: P3[][] = range(bRows + 1).map((r) => {
    const f = r / bRows;
    return range(bCols + 1).map((j) => {
      const u = (j / bCols) * 2 - 1;
      const a = u * 1.34;
      const tipFeather = (0.12 * sin(u * 18.0 + 0.4) + 0.07 * sin(u * 29.0 - 0.8)) * smoothstep(f, 0.55, 1);
      const hang = (1 - u * u * 0.70) * beard * (1 + tipFeather);
      const y = lerp(0.184 - u * u * 0.042, 0.050 - hang, f);
      const lockWave = (0.010 * sin(u * 16.0 + f * 2.1) + 0.006 * sin(u * 27.0 - f * 1.4)) * smoothstep(f, 0.1, 0.75);
      const radW = lerp(0.180, 0.114, f * 0.78) + lockWave;
      const radD = lerp(0.208, 0.244, f * 0.74) * (1 - 0.10 * f * f) + lockWave * 0.85;
      return [sin(a) * radW, y, 0.024 + cos(a) * radD];
    });
  });
  shape.sheet(beardGrid, (r, j) => {
    const u = (j / bCols) * 2 - 1;
    const f = r / bRows;
    const crest = 0.5 + 0.5 * sin(u * 22.0 + sin(f * 5.0) * 0.7);
    const fine = hi ? 0.5 + 0.5 * sin(u * 40.0 - f * 6.0) : 0.5;
    const tone = lerp(0.76, 1.12, crest * 0.72 + fine * 0.28) * (0.94 + 0.08 * (1 - abs(u)) - 0.08 * f);
    return shade(WHITE, tone);
  }, 0, 1);
  // 3. Arched upper-lip mustache curving down to mouth corners while leaving the lower lip clear.
  if (beard >= 0.08) {
    const mCols = detailSides(detail, 4, 6, 8);
    const mGrid: P3[][] = [0, 1].map((r) =>
      range(mCols + 1).map((j) => {
        const u = (j / mCols) * 2 - 1;
        const archY = 0.146 - 0.024 * abs(u) ** 1.45 - r * (0.024 + 0.012 * (1 - abs(u)));
        const zOff = 0.228 + 0.018 * (1 - u * u * 0.85) + (r === 0 ? 0.004 : 0.008);
        return [u * 0.095, archY, zOff - abs(u) * 0.024];
      }),
    );
    shape.sheet(mGrid, (_r, j) => {
      const u = (j / mCols) * 2 - 1;
      return shade(WHITE, 0.84 + 0.24 * (0.5 + 0.5 * sin(u * 20.0)));
    }, 0, 1);
  }
}

/** A head on its neck. The origin is the pit of the neck. */
function headShape(detail: MeshDetail, hair: RGB, { beard, turban }: { beard: number; turban: boolean }): THREE.BufferGeometry {
  const shape = new Shape();
  const sides = detailSides(detail, 8, 12, 20);
  // The back of the head is hair, and the brow is in the shade of the cloth above it.
  const back = (side: number): boolean => cos((side / sides) * TAU) < -0.15;
  const hi = detail === 'hi';
  const chinRing: Ring = { y: 0.02, w: 0.146, d: 0.172, z: 0.024 };
  const faceRings = hi ? [NECK, chinRing, JAW, CHEEK, BROW] : [NECK, JAW, CHEEK, BROW];
  if (turban) {
    shape.loft(faceRings, sides, {
      paint: (ring, side) => {
        const r = hi && ring >= 1 ? ring - 1 : ring;
        if (r >= 2 && back(side)) return WHITE;
        const browShade = r === 3 ? 0.72 : r === 2 ? 0.95 : r === 1 ? 0.9 : 0.82;
        return shade(SKIN, browShade);
      },
      dye: (ring, side) => {
        const r = hi && ring >= 1 ? ring - 1 : ring;
        return r >= 2 && back(side) ? 0 : 1;
      },
      hairMask: (ring, side) => {
        const r = hi && ring >= 1 ? ring - 1 : ring;
        return r >= 2 && back(side) ? 1 : 0;
      },
    })
      .loft([
        { y: 0.27, w: 0.186, d: 0.204, z: 0.008, c: shade(TURBAN, 0.8) },
        { y: 0.35, w: 0.224, d: 0.238, z: 0.004, c: shade(TURBAN, 0.96) },
        { y: 0.44, w: 0.214, d: 0.226, z: -0.004, c: TURBAN },
        { y: 0.51, w: 0.162, d: 0.172, z: -0.012, c: shade(TURBAN, 0.92) },
      ], sides, {
        color: TURBAN,
        paint: folds(0.07),
        ripple: (r, a) => 1 + 0.03 * sin(a * 3 + r * 1.4),
        top: 0.56,
        topAt: -0.02,
        // Linen takes no skin tone.
        dye: 0,
      });
  } else {
    const crown: Ring = { y: 0.49, w: 0.15, d: 0.165, z: -0.01 };
    shape.loft([...faceRings, crown], sides, {
      paint: (ring, side) => {
        const r = hi && ring >= 1 ? ring - 1 : ring;
        return shade(SKIN, r === 0 ? 0.82 : back(side) ? 0.9 : r === 3 ? 0.94 : 0.98);
      },
      top: 0.56,
      topAt: -0.02,
    });
  }
  // Sculpted nasal bridge & tip on +Z
  shape.facets([
    [-0.038, 0.15, 0.202], [0, 0.148, 0.270], [0, 0.295, 0.218],
    [0, 0.148, 0.270], [0.038, 0.15, 0.202], [0, 0.295, 0.218],
    [-0.038, 0.15, 0.202], [0, 0.125, 0.216], [0, 0.148, 0.270],
    [0, 0.148, 0.270], [0, 0.125, 0.216], [0.038, 0.15, 0.202],
  ], shade(SKIN, 1.04));
  if (hi) addFaceSculpt(shape, hair, { hasBeard: beard > 0 });
  addRealisticBeard(shape, detail, beard);
  return shape.build();
}

/** Youthful beardless child head: clean face with optional modest kippah / ancient headcloth. */
function childHeadShape(detail: MeshDetail, modern: boolean): THREE.BufferGeometry {
  const shape = new Shape();
  const sides = detailSides(detail, 8, 12, 18);
  const back = (side: number): boolean => cos((side / sides) * TAU) < -0.10;
  shape.loft([
    { y: -0.06, w: 0.125, d: 0.135, z: 0.01 },
    { y: 0.08, w: 0.165, d: 0.185, z: 0.025 },
    { y: 0.22, w: 0.186, d: 0.198, z: 0.022 },
    { y: 0.35, w: 0.195, d: 0.205, z: 0.016 },
    { y: 0.49, w: 0.155, d: 0.168, z: -0.008 },
  ], sides, {
    paint: (ring, side) => {
      if (ring >= 4 || (ring >= 2 && back(side))) return WHITE;
      return shade(SKIN, ring === 3 ? 0.88 : ring === 2 ? 0.99 : ring === 1 ? 0.94 : 0.85);
    },
    dye: (ring, side) => (ring >= 4 || (ring >= 2 && back(side)) ? 0 : 1),
    hairMask: (ring, side) => (ring >= 4 || (ring >= 2 && back(side)) ? 1 : 0),
    top: 0.56,
    topAt: -0.015,
  });
  shape.facets([
    [-0.028, 0.16, 0.196], [0, 0.156, 0.244], [0, 0.275, 0.208],
    [0, 0.156, 0.244], [0.028, 0.16, 0.196], [0, 0.275, 0.208],
    [-0.028, 0.16, 0.196], [0, 0.138, 0.205], [0, 0.156, 0.244],
    [0, 0.156, 0.244], [0, 0.138, 0.205], [0.028, 0.16, 0.196],
  ], shade(SKIN, 1.03));
  if (detail === 'hi') addFaceSculpt(shape, DARK_HAIR, { woman: true, hasBeard: false });
  if (modern) {
    shape.loft([
      { y: 0.425, w: 0.158, d: 0.172, z: -0.026, c: KIPPAH_DARK },
      { y: 0.495, w: 0.136, d: 0.148, z: -0.028, c: KIPPAH_DARK },
      { y: 0.548, w: 0.078, d: 0.088, z: -0.026, c: shade(KIPPAH_DARK, 1.15) },
    ], sides, { color: KIPPAH_DARK, dye: 0, hairMask: 0, top: 0.578, topAt: -0.024 });
  } else {
    shape.loft([
      { y: 0.36, w: 0.204, d: 0.214, z: 0.002, c: shade(TURBAN, 0.88) },
      { y: 0.46, w: 0.198, d: 0.208, z: -0.008, c: TURBAN },
      { y: 0.54, w: 0.142, d: 0.150, z: -0.014, c: shade(TURBAN, 0.96) },
    ], sides, { color: TURBAN, dye: 0, hairMask: 0, top: 0.59, topAt: -0.016 });
  }
  return shape.build();
}

/** From the shoulder at y = 0 to the elbow at y = 1. */
const upperArmShape = (detail: MeshDetail = 'near'): THREE.BufferGeometry =>
  new Shape()
    .loft([
      { y: -0.03, w: 0.13, d: 0.138, c: shade(WHITE, 0.98) },
      { y: 0.26, w: 0.142, d: 0.146, c: shade(WHITE, 0.96) },
      { y: 0.66, w: 0.136, d: 0.138, c: shade(WHITE, 0.94) },
      { y: 1.02, w: 0.132, d: 0.132, c: shade(WHITE, 0.92) },
    ], detailSides(detail, 6, 8, 14), { paint: folds(0.06) })
    .build();
/** From the elbow to the wrist, in a wide sleeve. */
const sleeveShape = (detail: MeshDetail): THREE.BufferGeometry =>
  new Shape()
    .loft([
      { y: -0.05, w: 0.13, d: 0.132, c: shade(WHITE, 0.95) },
      { y: 0.28, w: 0.148, d: 0.15, c: shade(WHITE, 0.93) },
      { y: 0.62, w: 0.165, d: 0.168, c: shade(WHITE, 0.88) },
      { y: 0.87, w: 0.175, d: 0.178, c: shade(WHITE, 0.81) },
    ], detailSides(detail, 8, 10, 16), { paint: folds(0.07), ripple: (r, a) => 1 + (r > 1 ? 0.035 * sin(5 * a) : 0) })
    .build();
const handShape = (detail: MeshDetail = 'near'): THREE.BufferGeometry => {
  const s = new Shape()
    .loft([
      { y: 0.78, w: 0.056, d: 0.044, c: shade(SKIN, 0.92) },
      { y: 0.93, w: 0.084, d: 0.046, c: SKIN },
      { y: 1.07, w: 0.088, d: 0.036, c: shade(SKIN, 1.03) },
    ], detail === 'hi' ? 12 : 8, { color: SKIN, top: 1.11 });
  if (detail === 'hi' || detail === 'near') {
    const fSides = detail === 'hi' ? 6 : 5;
    // 4 distinct tapered fingers (index, middle, ring, pinky) + opposing angled thumb
    const fingers: readonly (readonly [number, number, number])[] = [
      [-0.062, 0.20, 0.017],
      [-0.021, 0.225, 0.018],
      [0.022, 0.208, 0.017],
      [0.061, 0.165, 0.015],
    ];
    for (const [fx, fLen, fR] of fingers) {
      s.loft([
        { y: 1.06, w: fR * 1.05, d: fR * 0.95, c: shade(SKIN, 0.97) },
        { y: 1.06 + fLen * 0.55, w: fR * 0.92, d: fR * 0.85, z: 0.006, c: SKIN },
        { y: 1.06 + fLen, w: fR * 0.68, d: fR * 0.60, z: 0.014, c: shade(SKIN, 1.05) },
      ], fSides, { color: shade(SKIN, 1.03), top: 1.07 + fLen, topAt: 0.014, at: spot(fx, 0, 0) });
    }
    s.loft([
      { y: 0.91, w: 0.026, d: 0.024, c: shade(SKIN, 0.94) },
      { y: 1.04, w: 0.022, d: 0.020, z: 0.010, c: SKIN },
      { y: 1.14, w: 0.016, d: 0.015, z: 0.018, c: shade(SKIN, 1.04) },
    ], fSides, { color: SKIN, top: 1.16, topAt: 0.018, at: spot(0.088, 0, 0.018) });
  }
  return s.build();
};

/** How far the heel is behind the origin of a foot, and the toes in front of it. */
const FOOT = { heel: 0.13, toes: 0.36 } as const;
/** A bare foot and its ankle, because nobody comes up to Har HaBayis in his shoes. Berachos 9:5, Beis HaBechirah 7:2. */
function footShape(detail: MeshDetail): THREE.BufferGeometry {
  // A loft that lies on its back: it runs from the heel to the toes, and what is -z for a ring is up for the foot.
  const ring = (y: number, w: number, high: number, c: RGB): Ring => ({ y, w, d: high / 2, z: -high / 2, c });
  const s = new Shape()
    .loft([
      ring(-0.1, 0.065, 0.12, shade(SKIN, 0.88)),
      ring(0.04, 0.082, 0.148, SKIN),
      ring(0.14, 0.092, 0.118, SKIN),
      ring(0.24, 0.106, 0.082, SKIN),
    ], detailSides(detail, 8, 10, 16), {
      color: shade(SKIN, 1.04), base: true, top: 0.27, topAt: -0.032, at: spot(0, 0, 0, 0, PI / 2),
    })
    .loft([
      { y: 0.07, w: 0.078, d: 0.086, z: -0.03 },
      { y: 0.19, w: 0.082, d: 0.078, z: -0.038 }, // subtle ankle malleoli bulge
      { y: 0.36, w: 0.070, d: 0.070, z: -0.05 },
    ], detailSides(detail, 6, 8, 14), { color: shade(SKIN, 0.9) });
  if (detail === 'hi' || detail === 'near') {
    const tSides = detail === 'hi' ? 6 : 5;
    // 5 distinct graduated bare toes extending cleanly forward along +Z, resting flush on y = 0
    const toes: readonly (readonly [number, number, number])[] = [
      [-0.064, 0.115, 0.029],
      [-0.020, 0.106, 0.021],
      [0.019, 0.092, 0.019],
      [0.054, 0.076, 0.017],
      [0.085, 0.060, 0.015],
    ];
    for (const [tx, tLen, tR] of toes) {
      s.loft([
        ring(0.23, tR * 1.04, tR * 1.9, SKIN),
        ring(0.23 + tLen * 0.65, tR * 0.92, tR * 1.7, shade(SKIN, 1.03)),
        ring(0.23 + tLen, tR * 0.72, tR * 1.35, shade(SKIN, 1.06)),
      ], tSides, {
        color: shade(SKIN, 1.05), base: true, top: 0.24 + tLen, topAt: -tR * 0.65, at: spot(tx, 0, 0, 0, PI / 2),
      });
    }
  }
  return s.build();
}

const frontAngle = (side: number, sides: number): number => {
  const a = (side / sides) * TAU;
  return min(a, TAU - a);
};

/** The hip of a man in trousers, and the length of his leg from there to the ankle. The slack bends his knee a little where he stands. */
const HIP = 1.62;
const LEG = 1.495;
/** The ankle in the space of a foot: the height where the cuff ends, and how far that is behind the origin. */
const ANKLE = { up: 0.14, back: 0.035 } as const;
/**
 * One length of a full-cut trouser leg, from its lower end at y = 0 to its upper end at y = 1. The thigh and the shin are both copies of it,
 * so the cloth can bend at the knee and end at the ankle in each phase of a step.
 */
function trouserShape(detail: MeshDetail): THREE.BufferGeometry {
  const sides = detailSides(detail, 6, 8, 14);
  return new Shape().loft([
    { y: 0, w: 0.85, d: 0.92, c: shade(WHITE, 0.83) },
    { y: 1, w: 1, d: 1.06, c: shade(WHITE, 0.89) },
  ], sides, {
    // A pressed crease in front.
    paint: (_r, side, c) => shade(c, 0.94 + 0.10 * Math.max(0, cos((side / sides) * TAU)) ** 6),
  }).build();
}

const TECHEILES_RGB: RGB = linear(0x142a5c);
const TECHEILES_LIGHT: RGB = linear(0x1b3773);

/** Dangling white braided tzitzis with canonical Techeiles (#234CA4) ptil cord & gedil knot band on both hips. */
function addTzitzis(shape: Shape, topY: number, bottomY: number, xOff: number, detail: MeshDetail): void {
  const offsets = detail === 'far' ? [0.0, 0.032] : detail === 'hi' ? [-0.055, 0.0, 0.055] : [-0.04, 0.045];
  const sides = detail === 'hi' ? 6 : 4;
  const knotBot = topY - Math.min(0.11, (topY - bottomY) * 0.28);
  for (const s of signs) {
    // Wrapped upper gedil knot coil band (Techeiles)
    shape.loft([
      { y: knotBot, w: 0.022, d: 0.022, c: TECHEILES_RGB },
      { y: topY, w: 0.020, d: 0.020, c: TECHEILES_LIGHT },
    ], sides, { color: TECHEILES_RGB, dye: 0, at: spot(s * xOff, 0, offsets[0]!) });
    for (let k = 0; k < offsets.length; k++) {
      const dz = offsets[k]!;
      const col = k === 0 ? TECHEILES_RGB : SHIRT_WHITE;
      shape.loft([
        { y: bottomY, w: 0.024, d: 0.018, c: shade(col, 0.92) },
        { y: topY, w: 0.016, d: 0.014, c: col },
      ], sides, { color: col, dye: 0, at: spot(s * xOff, 0, dz) });
    }
  }
}

/** Modern Bayis Shlishi tailored suit jacket (Chabad / Sefardi / ModOx) with crisp white shirt V-neck, lapels, tzitzis & separated trousers. */
function modernSuitShape(detail: MeshDetail): THREE.BufferGeometry {
  const sides = detailSides(detail, 8, 14, 22);
  const isShirtV = (ring: number, side: number): boolean => {
    const f = frontAngle(side, sides);
    return (ring === 4 && f < 0.34) || (ring === 3 && f < 0.14);
  };
  const isLapel = (ring: number, side: number): boolean => {
    const f = frontAngle(side, sides);
    return (ring === 3 && f >= 0.28 && f < 0.72) || (ring === 2 && f < 0.46);
  };
  const shape = new Shape();
  shape.loft([
    { y: 1.46, w: 0.405, d: 0.305, c: shade(WHITE, 0.84) },
    { y: 1.92, w: 0.358, d: 0.268, c: shade(WHITE, 0.92) },
    { y: 2.38, w: 0.408, d: 0.278, c: shade(WHITE, 0.96) },
    { y: 2.68, w: 0.432, d: 0.262 },
    { y: 2.86, w: 0.292, d: 0.205, c: shade(WHITE, 0.95) },
    { y: 2.94, w: 0.215, d: 0.172, c: shade(WHITE, 0.93) },
  ], sides, {
    paint: (ring, side, c) => {
      if (isShirtV(ring, side)) return SHIRT_WHITE;
      if (isLapel(ring, side)) return shade(c, 0.68);
      return shade(c, side % 2 ? 0.94 : 1);
    },
    dye: (ring, side) => (isShirtV(ring, side) ? 0 : 1),
    ripple: (ring, a) => (ring === 0 ? 1 + 0.025 * cos(6 * a) : 1),
    top: 3.04,
  });
  shape.loft([
    { y: 2.86, w: 0.195, d: 0.175, z: 0.015, c: shade(SHIRT_WHITE, 0.94) },
    { y: 3.02, w: 0.158, d: 0.155, z: 0.015, c: SHIRT_WHITE },
  ], detailSides(detail, 6, 10, 16), { color: SHIRT_WHITE, dye: 0, top: 3.06, topAt: 0.015 });
  if (detail === 'hi') addSuitLapels(shape, 2.88, 1.92, 0.268, true);
  addTzitzis(shape, 1.52, 1.15, 0.35, detail);
  return shape.build();
}

/** Modern Chassidish / Yerushalmi / Brisker long kapote or frock coat reaching below the knees with waist gartel, crisp white shirt, subtle silk stripe & dangling tzitzis. */
function modernKapoteShape(detail: MeshDetail): THREE.BufferGeometry {
  const sides = detailSides(detail, 8, 14, 22);
  const isShirtV = (ring: number, side: number): boolean => {
    const f = frontAngle(side, sides);
    return (ring === 3 && f < 0.30) || (ring === 2 && f < 0.12);
  };
  const isLapel = (ring: number, side: number): boolean => {
    const f = frontAngle(side, sides);
    return (ring === 2 && f >= 0.25 && f < 0.68) || (ring === 1 && f < 0.42);
  };
  const shape = new Shape();
  shape.loft([
    { y: 0.84, ...KAPOTE_HEM, c: shade(WHITE, 0.78) },
    { y: 1.38, w: 0.392, d: 0.33, c: shade(WHITE, 0.88) },
    { y: 1.88, w: 0.345, d: 0.265, c: shade(WHITE, 0.9) },
  ], sides, { paint: (_ring, side, c) => shade(c, side % 2 ? 0.82 : 1.08) });
  shape.loft([
    { y: 1.86, w: 0.36, d: 0.28, c: shade(GARTEL, 0.92) },
    { y: 1.96, w: 0.368, d: 0.288, c: GARTEL },
    { y: 2.06, w: 0.36, d: 0.28, c: shade(GARTEL, 0.92) },
  ], sides, { color: GARTEL, dye: 0 });
  if (detail !== 'far') {
    // Silk gartel side knot & hanging fringe tails on the left-front waist
    shape.loft([
      { y: 1.90, w: 0.048, d: 0.040, c: GARTEL },
      { y: 1.96, w: 0.058, d: 0.048, c: shade(GARTEL, 1.15) },
      { y: 2.02, w: 0.046, d: 0.038, c: GARTEL },
    ], 6, { color: GARTEL, dye: 0, base: true, top: 2.04, at: spot(0.13, 0, 0.284) });
    for (const [dx, yEnd] of [[-0.022, 1.44], [0.026, 1.34]] as const) {
      shape.loft([
        { y: yEnd, w: 0.026, d: 0.016, c: shade(GARTEL, 0.92) },
        { y: 1.94, w: 0.022, d: 0.015, c: GARTEL },
      ], 6, { color: GARTEL, dye: 0, base: true, at: spot(0.13 + dx, 0, 0.292) });
    }
  }
  shape.loft([
    { y: 2.04, w: 0.352, d: 0.272, c: shade(WHITE, 0.93) },
    { y: 2.40, w: 0.412, d: 0.282, c: shade(WHITE, 0.96) },
    { y: 2.68, w: 0.436, d: 0.264 },
    { y: 2.86, w: 0.292, d: 0.205, c: shade(WHITE, 0.95) },
    { y: 2.94, w: 0.215, d: 0.172, c: shade(WHITE, 0.93) },
  ], sides, {
    paint: (ring, side, c) => {
      if (isShirtV(ring, side)) return SHIRT_WHITE;
      if (isLapel(ring, side)) return shade(c, 0.7);
      return shade(c, side % 2 ? 0.84 : 1.06);
    },
    dye: (ring, side) => (isShirtV(ring, side) ? 0 : 1),
    top: 3.04,
  });
  shape.loft([
    { y: 2.86, w: 0.195, d: 0.175, z: 0.015, c: shade(SHIRT_WHITE, 0.94) },
    { y: 3.02, w: 0.158, d: 0.155, z: 0.015, c: SHIRT_WHITE },
  ], detailSides(detail, 6, 10, 16), { color: SHIRT_WHITE, dye: 0, top: 3.06, topAt: 0.015 });
  if (detail === 'hi') addSuitLapels(shape, 2.88, 2.04, 0.272, false);
  addTzitzis(shape, 0.94, 0.56, 0.37, detail);
  return shape.build();
}

/** Modern Dati Leumi / shirtsleeve ModOx attire: crisp button-down Shabbat shirt (takes light shirt dye), dark belt, navy slacks & dangling white tzitzis. */
function modernShirtTrousersShape(detail: MeshDetail): THREE.BufferGeometry {
  const sides = detailSides(detail, 8, 14, 22);
  const shape = new Shape();
  shape.loft([
    { y: 1.46, w: 0.335, d: 0.225, c: shade(TROUSER_NAVY, 0.88) },
    { y: 1.56, w: 0.355, d: 0.255, c: shade(TROUSER_NAVY, 0.92) },
    { y: 1.86, w: 0.34, d: 0.248, c: TROUSER_NAVY },
  ], sides, { color: TROUSER_NAVY, dye: 0 });
  shape.loft([
    { y: 1.85, w: 0.35, d: 0.258, c: BELT_DARK },
    { y: 1.95, w: 0.35, d: 0.258, c: shade(BELT_DARK, 1.12) },
  ], sides, { color: BELT_DARK, dye: 0 });
  shape.loft([
    { y: 1.94, w: 0.342, d: 0.252, c: shade(WHITE, 0.94) },
    { y: 2.38, w: 0.385, d: 0.264, c: shade(WHITE, 0.98) },
    { y: 2.68, w: 0.408, d: 0.252 },
    { y: 2.89, w: 0.24, d: 0.18, c: shade(WHITE, 0.96) },
  ], sides, { paint: folds(0.04), dye: 1, top: 3.06 });
  if (detail === 'hi') {
    // Crisp folded shirt collar on High/Ultra
    shape.loft([
      { y: 2.86, w: 0.21, d: 0.18, z: 0.012, c: shade(WHITE, 0.92) },
      { y: 2.98, w: 0.18, d: 0.16, z: 0.014, c: WHITE },
    ], 14, { color: WHITE, dye: 1 });
  }
  addTzitzis(shape, 1.86, 1.40, 0.34, detail);
  return shape.build();
}

/** Modern Bayis Shlishi seated suit: tailored jacket + crisp white shirt V-neck & collar + dark trousers over knees & shins. */
function modernSeatedSuitShape(detail: MeshDetail): THREE.BufferGeometry {
  const sides = detailSides(detail, 8, 12, 20);
  const isShirtV = (ring: number, side: number): boolean => {
    const f = frontAngle(side, sides);
    return (ring === 4 && f < 0.34) || (ring === 3 && f < 0.14);
  };
  const isLapel = (ring: number, side: number): boolean => {
    const f = frontAngle(side, sides);
    return (ring === 3 && f >= 0.28 && f < 0.7) || (ring === 2 && f < 0.45);
  };
  const rows: readonly P3[] = [
    [0.44, 1.12, 0.08],
    [0.44, 1.24, 0.30],
    [0.43, 1.21, 0.52],
    [0.41, 1.02, 0.70],
    [0.41, 0.58, 0.72],
    [0.40, 0.14, 0.75],
  ];
  const cols = detail === 'hi' ? 14 : 8;
  const line = ([w, y, z]: P3, r: number): P3[] =>
    range(cols + 1).map((i) => {
      const s = (i / cols) * 2 - 1;
      const knee = r > 0 && r < 5 ? Math.exp(-(((abs(s) - 0.52) / 0.32) ** 2)) * 0.03 : 0;
      const dip = Math.exp(-((s / 0.20) ** 2)) * (r < 4 ? 0.085 : 0.075);
      const wrapBack = s * s * s * s * (r < 3 ? 0.12 : 0.06);
      return [s * w, y + knee - dip, z - wrapBack - dip * 0.5];
    });
  const [hip, , knee, shin, , foot] = [rows[0]!, rows[1]!, rows[2]!, rows[3]!, rows[4]!, rows[5]!];
  const at = (s: number, [w, y, z]: P3): P3 => [s * w, y, z];
  const shape = new Shape()
    .loft([
      { y: 0.96, w: 0.48, d: 0.35, z: -0.04, c: shade(WHITE, 0.82) },
      { y: 1.44, w: 0.47, d: 0.32, z: -0.06, c: shade(WHITE, 0.9) },
      { y: 1.95, w: 0.455, d: 0.295, z: -0.08 },
      { y: 2.34, w: 0.41, d: 0.25, z: -0.07 },
      { y: 2.52, w: 0.255, d: 0.18, z: -0.06, c: shade(WHITE, 0.94) },
    ], sides, {
      paint: (ring, side, c) => {
        if (isShirtV(ring, side)) return SHIRT_WHITE;
        if (isLapel(ring, side)) return shade(c, 0.7);
        return shade(c, side % 2 ? 0.94 : 1);
      },
      dye: (ring, side) => (isShirtV(ring, side) ? 0 : 1),
      top: 2.62,
      topAt: -0.06,
    })
    .loft([
      { y: 2.46, w: 0.19, d: 0.17, z: -0.045, c: shade(SHIRT_WHITE, 0.94) },
      { y: 2.60, w: 0.155, d: 0.15, z: -0.045, c: SHIRT_WHITE },
    ], detailSides(detail, 6, 10, 16), { color: SHIRT_WHITE, dye: 0, top: 2.64, topAt: -0.045 })
    .sheet(rows.map((p, r) => line(p, r)), (r, i) => {
      const s = (i / cols) * 2 - 1;
      const valley = Math.exp(-((s / 0.18) ** 2)) * 0.32;
      const edgeShade = s * s * 0.14;
      const lower = r >= 4 ? 0.10 : 0;
      return shade(WHITE, 0.92 - valley - edgeShade - lower);
    });
  if (detail === 'hi') addSuitLapels(shape, 2.52, 1.56, 0.205, false);
  for (const s of signs) {
    const side: P3[] = [[s * 0.43, 0.14, 0.08], at(s, foot), at(s, shin), at(s, hip)];
    const [a, b, c, d] = (s < 0 ? side : [side[1], side[0], side[3], side[2]]) as [P3, P3, P3, P3];
    shape.quad(a, b, c, d, shade(WHITE, 0.7)).facets(s < 0 ? [at(s, hip), at(s, shin), at(s, knee)] : [at(s, shin), at(s, hip), at(s, knee)], shade(WHITE, 0.78));
  }
  if (detail !== 'far') addTzitzis(shape, 1.24, 0.88, 0.45, detail);
  return shape.build();
}

/** Modern Bayis Shlishi cross-legged suit on the pavement: dark trousers below + jacket & white shirt V-neck above. */
function modernGroundedSuitShape(detail: MeshDetail): THREE.BufferGeometry {
  const sides = detailSides(detail, 8, 12, 20);
  const isShirtV = (ring: number, side: number): boolean => {
    const f = frontAngle(side, sides);
    return (ring === 5 && f < 0.56) || (ring === 4 && f < 0.28);
  };

  const mgShape = new Shape()
    .loft([
      { y: 0.03, w: 0.70, d: 0.58, z: 0.14, c: shade(WHITE, 0.66) },
      { y: 0.20, w: 0.66, d: 0.54, z: 0.13, c: shade(WHITE, 0.76) },
      { y: 0.38, w: 0.58, d: 0.46, z: 0.09, c: shade(WHITE, 0.84) },
      { y: 0.58, w: 0.44, d: 0.34, z: 0.02, c: shade(WHITE, 0.88) },
      { y: 1.04, w: 0.44, d: 0.29, z: -0.04, c: shade(WHITE, 0.94) },
      { y: 1.40, w: 0.39, d: 0.24, z: -0.035 },
    ], sides, {
      paint: (ring, side, c) => (isShirtV(ring, side) ? SHIRT_WHITE : shade(c, side % 2 ? 0.94 : 1)),
      dye: (ring, side) => (isShirtV(ring, side) ? 0 : 1),
      top: 1.72,
      topAt: -0.03,
    })
    .loft([
      { y: 1.54, w: 0.185, d: 0.165, z: -0.015, c: shade(SHIRT_WHITE, 0.94) },
      { y: 1.69, w: 0.15, d: 0.145, z: -0.015, c: SHIRT_WHITE },
    ], detailSides(detail, 6, 10, 16), { color: SHIRT_WHITE, dye: 0, top: 1.74, topAt: -0.015 });
  if (detail !== 'far') addTzitzis(mgShape, 0.46, 0.14, 0.56, detail);
  return mgShape.build();
}

/** Modern Bayis Shlishi head with pinched Borsalino fedora, Homburg/Brisker flat hat, fur shtreimel, tall fur spodik, velvet kippah, or knitted kippah serugah. */
function modernHeadShape(
  detail: MeshDetail,
  hair: RGB,
  { beard, hat }: { beard: number; hat: 'fedora' | 'flatHat' | 'shtreimel' | 'spodik' | 'kippah' | 'serugah' },
): THREE.BufferGeometry {
  const shape = new Shape();
  const sides = detailSides(detail, 8, 12, 20);
  const hi = detail === 'hi';
  const back = (side: number): boolean => cos((side / sides) * TAU) < -0.05;
  const crown: Ring = { y: 0.49, w: 0.15, d: 0.165, z: -0.01 };
  const chinRing: Ring = { y: 0.02, w: 0.146, d: 0.172, z: 0.024 };
  const headRings = hi ? [NECK, chinRing, JAW, CHEEK, BROW, crown] : [NECK, JAW, CHEEK, BROW, crown];
  shape.loft(headRings, sides, {
    paint: (ring, side) => {
      const r = hi && ring >= 1 ? ring - 1 : ring;
      if (r >= 4 || (r >= 2 && back(side))) return WHITE;
      const browShade = r === 3 ? 0.84 : r === 2 ? 0.96 : r === 1 ? 0.9 : 0.82;
      return shade(SKIN, browShade);
    },
    dye: (ring, side) => {
      const r = hi && ring >= 1 ? ring - 1 : ring;
      return r >= 4 || (r >= 2 && back(side)) ? 0 : 1;
    },
    hairMask: (ring, side) => {
      const r = hi && ring >= 1 ? ring - 1 : ring;
      return r >= 4 || (r >= 2 && back(side)) ? 1 : 0;
    },
    top: 0.56,
    topAt: -0.02,
  });
  shape.facets([
    [-0.038, 0.15, 0.202], [0, 0.148, 0.270], [0, 0.295, 0.218],
    [0, 0.148, 0.270], [0.038, 0.15, 0.202], [0, 0.295, 0.218],
    [-0.038, 0.15, 0.202], [0, 0.125, 0.216], [0, 0.148, 0.270],
    [0, 0.148, 0.270], [0, 0.125, 0.216], [0.038, 0.15, 0.202],
  ], shade(SKIN, 1.04));
  if (hi) addFaceSculpt(shape, hair, { hasBeard: beard > 0, peyos: hat === 'shtreimel' || hat === 'spodik' });
  addRealisticBeard(shape, detail, beard);
  const hatSides = detailSides(detail, 8, 12, 22);
  if (hat === 'fedora') {
    shape.loft([
      { y: 0.312, w: 0.266, d: 0.304, z: 0.012, c: shade(HAT_DARK, 0.86) },
      { y: 0.330, w: 0.268, d: 0.306, z: 0.012, c: shade(HAT_DARK, 1.08) },
      { y: 0.336, w: 0.194, d: 0.226, z: 0.004, c: HAT_BAND },
      { y: 0.378, w: 0.190, d: 0.222, z: 0.003, c: HAT_BAND },
      { y: 0.502, w: 0.168, d: 0.200, z: -0.004, c: HAT_DARK },
      { y: 0.536, w: 0.130, d: 0.168, z: -0.006, c: shade(HAT_DARK, 0.92) },
    ], hatSides, {
      color: HAT_DARK,
      dye: 0,
      base: true,
      ripple: (r, a) => (r >= 4 ? 1 - 0.085 * abs(sin(a)) * smoothstep(cos(a), 0.1, 0.9) : 1),
      top: 0.532,
      topAt: -0.006,
    });
  } else if (hat === 'flatHat') {
    // Yeshivish / Litvish Homburg / Brisker flat hat: stiff curled-edge flat brim & crisp flatter cylindrical crown (no front pinch).
    shape.loft([
      { y: 0.338, w: 0.278, d: 0.306, z: 0.006, c: shade(HAT_DARK, 0.92) },
      { y: 0.320, w: 0.258, d: 0.286, z: 0.006, c: shade(HAT_DARK, 1.04) },
      { y: 0.328, w: 0.198, d: 0.224, z: 0.003, c: HAT_BAND },
      { y: 0.372, w: 0.196, d: 0.222, z: 0.003, c: HAT_BAND },
      { y: 0.498, w: 0.192, d: 0.214, z: 0.002, c: HAT_DARK },
      { y: 0.516, w: 0.168, d: 0.188, z: 0.002, c: shade(HAT_DARK, 0.94) },
    ], hatSides, {
      color: HAT_DARK,
      dye: 0,
      base: true,
      top: 0.514,
      topAt: 0.002,
    });
  } else if (hat === 'spodik') {
    // Tall cylindrical Polish/Gerer Chassidish dark fur spodik: taller & narrower silhouette than a wide shtreimel.
    shape.loft([
      { y: 0.295, w: 0.228, d: 0.238, z: -0.002, c: shade(SPODIK_FUR, 0.85) },
      { y: 0.385, w: 0.246, d: 0.256, z: -0.004, c: SPODIK_FUR },
      { y: 0.525, w: 0.248, d: 0.258, z: -0.006, c: shade(SPODIK_FUR, 1.15) },
      { y: 0.625, w: 0.234, d: 0.244, z: -0.008, c: shade(SPODIK_FUR, 0.94) },
      { y: 0.646, w: 0.165, d: 0.174, z: -0.008, c: SHTREIMEL_TOP },
    ], hatSides, {
      color: SHTREIMEL_TOP,
      dye: 0,
      base: true,
      paint: (r, s, c) => (r < 4 ? shade(c, s % 2 ? 0.86 : 1.12) : c),
      ripple: (r, a) => (r > 0 && r < 4 ? 1 + 0.028 * sin(a * 9 + r * 1.5) : 1),
      top: 0.654,
      topAt: -0.008,
    });
  } else if (hat === 'shtreimel') {
    shape.loft([
      { y: 0.295, w: 0.285, d: 0.298, z: 0.0, c: shade(SHTREIMEL_FUR, 0.8) },
      { y: 0.365, w: 0.312, d: 0.322, z: -0.005, c: SHTREIMEL_FUR },
      { y: 0.465, w: 0.308, d: 0.318, z: -0.008, c: shade(SHTREIMEL_FUR, 1.12) },
      { y: 0.530, w: 0.275, d: 0.285, z: -0.01, c: shade(SHTREIMEL_FUR, 0.92) },
      { y: 0.548, w: 0.185, d: 0.195, z: -0.01, c: SHTREIMEL_TOP },
    ], hatSides, {
      color: SHTREIMEL_TOP,
      dye: 0,
      base: true,
      paint: (r, s, c) => (r < 4 ? shade(c, s % 2 ? 0.86 : 1.08) : c),
      ripple: (r, a) => (r > 0 && r < 4 ? 1 + 0.032 * sin(a * 9 + r * 1.7) : 1),
      top: 0.558,
      topAt: -0.01,
    });
  } else if (hat === 'kippah') {
    shape.loft([
      { y: 0.425, w: 0.156, d: 0.168, z: -0.032, c: shade(KIPPAH_DARK, 0.9) },
      { y: 0.495, w: 0.132, d: 0.145, z: -0.035, c: KIPPAH_DARK },
      { y: 0.548, w: 0.075, d: 0.085, z: -0.032, c: shade(KIPPAH_DARK, 1.15) },
    ], hatSides, { color: KIPPAH_DARK, dye: 0, top: 0.576, topAt: -0.028 });
  } else {
    shape.loft([
      { y: 0.395, w: 0.175, d: 0.188, z: -0.02, c: SERUGAH_BLUE },
      { y: 0.445, w: 0.168, d: 0.180, z: -0.022, c: SERUGAH_BLUE },
      { y: 0.515, w: 0.135, d: 0.148, z: -0.022, c: shade(SERUGAH_BLUE, 1.08) },
      { y: 0.562, w: 0.075, d: 0.084, z: -0.02, c: shade(SERUGAH_BLUE, 1.16) },
    ], hatSides, {
      color: SERUGAH_BLUE,
      dye: 0,
      paint: (r, s, c) => (r === 0 ? (s % 2 === 0 ? SHIRT_WHITE : SERUGAH_GOLD) : r === 1 && s % 3 === 0 ? shade(SHIRT_WHITE, 0.92) : c),
      top: 0.585,
      topAt: -0.018,
    });
  }
  return shape.build();
}

/** Tailored modern jacket / shirt sleeve tapering cleanly to the wrist with a crisp white shirt-cuff peek. */
const modernSleeveShape = (detail: MeshDetail): THREE.BufferGeometry =>
  new Shape()
    .loft([
      { y: -0.05, w: 0.126, d: 0.128, c: shade(WHITE, 0.96) },
      { y: 0.34, w: 0.118, d: 0.12, c: shade(WHITE, 0.94) },
      { y: 0.78, w: 0.104, d: 0.106, c: shade(WHITE, 0.90) },
      { y: 0.84, w: 0.098, d: 0.10, c: SHIRT_WHITE },
      { y: 0.90, w: 0.094, d: 0.096, c: SHIRT_WHITE },
    ], detailSides(detail, 6, 8, 14), {
      paint: (r, s, c) => (r >= 3 ? SHIRT_WHITE : shade(c, s % 2 ? 0.94 : 1)),
      dye: (r) => (r >= 3 ? 0 : 1),
    })
    .build();

/** Modern Bayis Shlishi modest floor-length Yom Tov dress/coat: loose straight/A-line drape covering the form and ankles (zero pinched hourglass waist or exposed form, no tzitzis). */
function modernWomanDressShape(detail: MeshDetail): THREE.BufferGeometry {
  const sides = detailSides(detail, 8, 14, 22);
  const skirtRipple = (ring: number, a: number): number => 1 + (0.040 * (1 - ring / 4.2)) * cos(8 * a + ring * 0.24);
  const shape = new Shape()
    .loft([
      { y: 0.04, ...DRESS_HEM, c: shade(WHITE, 0.78) },
      { y: 0.56, w: 0.522, d: 0.47, c: shade(WHITE, 0.86) },
      { y: 1.08, w: 0.458, d: 0.402, c: shade(WHITE, 0.91) },
      { y: 1.54, w: 0.405, d: 0.345, c: shade(WHITE, 0.93) },
      { y: 1.92, w: 0.368, d: 0.308, c: shade(WHITE, 0.91) },
    ], sides, { paint: folds(0.11), ripple: skirtRipple })
    // Gentle loose fabric seam (un-cinched, preserving modest straight/A-line silhouette)
    .loft([
      { y: 1.90, w: 0.372, d: 0.312, c: shade(WHITE, 0.76) },
      { y: 1.96, w: 0.374, d: 0.314, c: shade(WHITE, 0.72) },
      { y: 2.02, w: 0.372, d: 0.312, c: shade(WHITE, 0.76) },
    ], sides, { color: shade(WHITE, 0.74) })
    // Loose modest upper coat/dress drape with high jewel neckline (zero chest/form contour)
    .loft([
      { y: 2.00, w: 0.368, d: 0.306, c: shade(WHITE, 0.93) },
      { y: 2.38, w: 0.372, d: 0.284, z: 0.002, c: shade(WHITE, 0.97) },
      { y: 2.66, w: 0.378, d: 0.254, z: 0.002 },
      { y: 2.86, w: 0.224, d: 0.176, z: 0.006, c: shade(WHITE, 0.95) },
    ], sides, { paint: folds(0.05), top: 3.03, topAt: 0.006 })
    // High modest jewel/round neckline collar trim
    .loft([
      { y: 2.84, w: 0.236, d: 0.186, z: 0.008, c: shade(SHIRT_WHITE, 0.92) },
      { y: 2.91, w: 0.212, d: 0.170, z: 0.008, c: shade(SHIRT_WHITE, 0.97) },
    ], detailSides(detail, 6, 10, 16), { color: SHIRT_WHITE, dye: 0, top: 2.93, topAt: 0.008 });
  return shape.build();
}

/** Biblical & Second Temple women's attire: loose floor-length pleated robe, relaxed woven girdle, high neckline & full outer shawl/mantle (radid) preserving tzni'us. */
function ancientWomanDressShape(detail: MeshDetail): THREE.BufferGeometry {
  const sides = detailSides(detail, 8, 14, 22);
  const skirtRipple = (ring: number, a: number): number => 1 + (0.044 * (1 - ring / 4.2)) * cos(9 * a + ring * 0.28);
  const shape = new Shape()
    .loft([
      { y: 0.04, ...DRESS_HEM, c: shade(WHITE, 0.74) },
      { y: 0.56, w: 0.518, d: 0.466, c: shade(WHITE, 0.85) },
      { y: 1.08, w: 0.455, d: 0.4, c: shade(WHITE, 0.90) },
      { y: 1.54, w: 0.405, d: 0.345, c: shade(WHITE, 0.91) },
      { y: 1.94, w: 0.372, d: 0.312, c: shade(WHITE, 0.89) },
    ], sides, { paint: folds(0.13), ripple: skirtRipple })
    // Relaxed woven waist band (loose, un-cinched)
    .loft([
      { y: 1.90, w: 0.378, d: 0.318, c: shade(TURBAN, 0.86) },
      { y: 1.98, w: 0.382, d: 0.322, c: TURBAN },
      { y: 2.06, w: 0.378, d: 0.318, c: shade(TURBAN, 0.86) },
    ], sides, { color: TURBAN, dye: 0.32 })
    // Loose upper pleated robe (zero form-fitting contour)
    .loft([
      { y: 2.04, w: 0.372, d: 0.310, c: shade(WHITE, 0.92) },
      { y: 2.40, w: 0.376, d: 0.288, z: 0.002, c: shade(WHITE, 0.96) },
      { y: 2.66, w: 0.382, d: 0.258, z: 0.002 },
      { y: 2.86, w: 0.228, d: 0.180, z: 0.006, c: shade(WHITE, 0.94) },
    ], sides, { paint: folds(0.06), top: 3.03, topAt: 0.006 })
    // Clean woven neckline collar hem
    .loft([
      { y: 2.84, w: 0.236, d: 0.188, z: 0.008, c: shade(TURBAN, 0.90) },
      { y: 2.91, w: 0.208, d: 0.170, z: 0.008, c: TURBAN },
    ], detailSides(detail, 6, 10, 16), { color: TURBAN, dye: 0.28 });

  if (detail !== 'far') {
    // Sculpted waist-girdle knot & hanging woven ends
    shape.loft([
      { y: 1.92, w: 0.044, d: 0.036, c: shade(TURBAN, 0.90) },
      { y: 1.98, w: 0.056, d: 0.044, c: TURBAN },
      { y: 2.04, w: 0.042, d: 0.034, c: shade(TURBAN, 0.92) },
    ], 6, { color: TURBAN, dye: 0.30, base: true, top: 2.06, at: spot(0.11, 0, 0.318) });
    for (const [dx, yEnd] of [[-0.020, 1.46], [0.022, 1.36]] as const) {
      shape.loft([
        { y: yEnd, w: 0.026, d: 0.016, c: shade(TURBAN, 0.88) },
        { y: 1.95, w: 0.022, d: 0.014, c: TURBAN },
      ], 6, { color: TURBAN, dye: 0.30, base: true, at: spot(0.11 + dx, 0, 0.324) });
    }
  }

  // Softly draped outer shawl / radid wrapping around shoulders and upper back, with crisp indigo woven border stripe
  const cols = detailSides(detail, 6, 10, 16);
  const shawlRings: readonly (readonly [number, number, number, number])[] = [
    [2.84, 0.255, 0.195, 0.005],
    [2.64, 0.415, 0.275, -0.005],
    [2.26, 0.425, 0.305, -0.02],
    [1.82, 0.41, 0.325, -0.035],
    [1.46, 0.422, 0.342, -0.043],
    [1.36, 0.426, 0.346, -0.046],
  ];
  const shawlGrid: P3[][] = shawlRings.map(([y, w, d, zOff], r) =>
    range(cols + 1).map((j) => {
      const u = j / cols;
      // Sweep around the back from front-left (+0.68) through PI (-Z) to front-right (TAU - 0.68)
      const a = lerp(0.68, TAU - 0.68, u);
      const wave = 1 + (r > 0 ? 0.025 * cos(6 * a + r * 0.4) : 0);
      const asymDrop = r >= shawlRings.length - 2 ? 0.10 * sin(u * PI) : 0;
      return [w * wave * sin(a), y - asymDrop, zOff + d * wave * cos(a)];
    }),
  );
  shape.sheet(shawlGrid, (r, j) => {
    const shadeK = 0.98 - r * 0.04 - (j % 2 ? 0.05 : 0);
    return r >= shawlRings.length - 2 ? shade(WHITE, shadeK) : shade(TURBAN, shadeK);
  }, (r) => (r >= shawlRings.length - 2 ? 0 : 0.22), 0, (r) => (r >= shawlRings.length - 2 ? 0.92 : 0));
  return shape.build();
}

const W_NECK: Ring = { y: -0.08, w: 0.118, d: 0.132, z: 0.01 };
const W_JAW: Ring = { y: 0.08, w: 0.146, d: 0.172, z: 0.028 };
const W_CHEEK: Ring = { y: 0.21, w: 0.168, d: 0.184, z: 0.024 };
const W_BROW: Ring = { y: 0.34, w: 0.176, d: 0.188, z: 0.018 };

function addWomanFace(shape: Shape, detail: MeshDetail, sides: number, crownHair?: RGB): void {
  const back = (side: number): boolean => cos((side / sides) * TAU) < -0.10;
  const rings: Ring[] = crownHair
    ? [W_NECK, W_JAW, W_CHEEK, W_BROW, { y: 0.48, w: 0.142, d: 0.156, z: -0.008 }]
    : [W_NECK, W_JAW, W_CHEEK, W_BROW];
  shape.loft(rings, sides, {
    paint: (ring, side) => {
      if (crownHair && (ring >= 4 || (ring >= 2 && back(side)))) return WHITE;
      const browShade = ring === 3 ? 0.86 : ring === 2 ? 0.97 : ring === 1 ? 0.93 : 0.85;
      return shade(SKIN, browShade);
    },
    dye: (ring, side) => (crownHair && (ring >= 4 || (ring >= 2 && back(side))) ? 0 : 1),
    hairMask: (ring, side) => (crownHair && (ring >= 4 || (ring >= 2 && back(side))) ? 1 : 0),
    ...(crownHair ? { top: 0.545, topAt: -0.015 } : {}),
  });
  // Softer, delicate sculpted nasal bridge on +Z (zero beard)
  shape.facets([
    [-0.030, 0.155, 0.186], [0, 0.152, 0.242], [0, 0.285, 0.200],
    [0, 0.152, 0.242], [0.030, 0.155, 0.186], [0, 0.285, 0.200],
    [-0.030, 0.155, 0.186], [0, 0.132, 0.198], [0, 0.152, 0.242],
    [0, 0.152, 0.242], [0, 0.132, 0.198], [0.030, 0.155, 0.186],
  ], shade(SKIN, 1.03));
  if (detail === 'hi') addFaceSculpt(shape, crownHair ?? SHEITEL_HAIR, { woman: true, hasBeard: false });
}

/** Modest draped woven head-veil / mitpachat (ancient) or wrapped Yom Tov tichel (Bayis Shlishi). */
function womanVeilShape(detail: MeshDetail, modern: boolean): THREE.BufferGeometry {
  const shape = new Shape();
  const sides = detailSides(detail, 8, 12, 20);
  addWomanFace(shape, detail, sides);
  if (modern) {
    // Wrapped modern tichel with folded front band & sculpted back volume
    shape.loft([
      { y: 0.315, w: 0.198, d: 0.212, z: 0.008, c: TICHEL_GOLD },
      { y: 0.375, w: 0.212, d: 0.228, z: -0.002, c: TICHEL_GOLD },
      { y: 0.455, w: 0.210, d: 0.248, z: -0.025, c: TICHEL_NAVY },
      { y: 0.535, w: 0.168, d: 0.215, z: -0.042, c: shade(TICHEL_NAVY, 1.08) },
    ], sides, {
      color: TICHEL_NAVY,
      dye: 0,
      hairMask: 0,
      paint: (r, s, c) => (r <= 1 ? shade(TICHEL_GOLD, s % 2 ? 0.9 : 1.04) : shade(c, s % 2 ? 0.92 : 1.04)),
      ripple: (r, a) => 1 + (r >= 1 ? 0.028 * sin(a * 4 + r * 1.1) : 0),
      top: 0.578,
      topAt: -0.045,
    });
    // Neat draped tichel scarf back covering nape
    const cols = detailSides(detail, 5, 8, 14);
    const rows: readonly (readonly [number, number, number, number])[] = [
      [0.44, 0.195, 0.225, -0.02],
      [0.24, 0.190, 0.220, -0.03],
      [0.02, 0.175, 0.205, -0.04],
    ];
    const grid: P3[][] = rows.map(([y, w, d, zOff]) =>
      range(cols + 1).map((j) => {
        const a = lerp(1.05, TAU - 1.05, j / cols);
        return [w * sin(a), y, zOff + d * cos(a)];
      }),
    );
    shape.sheet(grid, (r, j) => shade(TICHEL_NAVY, 0.96 - r * 0.07 - (j % 2 ? 0.05 : 0)), 0, 0);
  } else {
    // Ancient / Biblical woven head-veil (mitpachat) framing the face and falling softly to the shoulders
    shape.loft([
      { y: 0.31, w: 0.205, d: 0.218, z: 0.008, c: shade(TURBAN, 0.88) },
      { y: 0.40, w: 0.224, d: 0.236, z: -0.004, c: TURBAN },
      { y: 0.50, w: 0.202, d: 0.214, z: -0.015, c: shade(TURBAN, 1.03) },
      { y: 0.565, w: 0.145, d: 0.155, z: -0.02, c: shade(TURBAN, 0.95) },
    ], sides, {
      color: TURBAN,
      paint: folds(0.06),
      ripple: (r, a) => 1 + 0.024 * sin(a * 3 + r * 1.2),
      top: 0.605,
      topAt: -0.022,
    });
    const cols = detailSides(detail, 6, 10, 16);
    const rows: readonly (readonly [number, number, number, number])[] = [
      [0.43, 0.210, 0.220, -0.005],
      [0.24, 0.218, 0.224, -0.015],
      [0.04, 0.242, 0.238, -0.025],
      [-0.17, 0.275, 0.258, -0.032],
    ];
    const grid: P3[][] = rows.map(([y, w, d, zOff], r) =>
      range(cols + 1).map((j) => {
        const a = lerp(0.76, TAU - 0.76, j / cols);
        const wave = 1 + (r > 0 ? 0.028 * cos(5 * a + r * 0.5) : 0);
        return [w * wave * sin(a), y, zOff + d * wave * cos(a)];
      }),
    );
    shape.sheet(grid, (r, j) => shade(TURBAN, 0.98 - r * 0.055 - (j % 2 ? 0.05 : 0)), 0);
  }
  return shape.build();
}

/** Modern modest shoulder-length sculpted hair/sheitel with subtle dark headband & parting (Bayis Shlishi). */
function womanSheitelShape(detail: MeshDetail): THREE.BufferGeometry {
  const shape = new Shape();
  const sides = detailSides(detail, 8, 12, 20);
  addWomanFace(shape, detail, sides, SHEITEL_HAIR);
  // Subtle dark velvet headband across the crown
  shape.loft([
    { y: 0.345, w: 0.184, d: 0.198, z: 0.010, c: HEADBAND_DARK },
    { y: 0.405, w: 0.182, d: 0.196, z: 0.005, c: shade(HEADBAND_DARK, 1.15) },
  ], sides, { color: HEADBAND_DARK, dye: 0, hairMask: 0 });
  // Sculpted shoulder-length hair curtain framing the cheeks and falling softly to the shoulders
  const cols = detailSides(detail, 6, 10, 16);
  const rows: readonly (readonly [number, number, number, number])[] = [
    [0.44, 0.192, 0.205, -0.005],
    [0.26, 0.204, 0.212, -0.012],
    [0.06, 0.212, 0.210, -0.018],
    [-0.13, 0.218, 0.198, -0.022],
  ];
  const grid: P3[][] = rows.map(([y, w, d, zOff], r) =>
    range(cols + 1).map((j) => {
      const a = lerp(0.90, TAU - 0.90, j / cols);
      const wave = 1 + (r > 0 ? 0.022 * sin(7 * a + r * 0.6) : 0);
      return [w * wave * sin(a), y, zOff + d * wave * cos(a)];
    }),
  );
  shape.sheet(grid, (r, j) => shade(WHITE, 1.06 - r * 0.06 - (j % 2 ? 0.07 : 0)), 0, 1);
  return shape.build();
}

/** Modern modest Yom Tov beret / pillbox hat worn over sculpted modest hair (Bayis Shlishi). */
function womanHatShape(detail: MeshDetail): THREE.BufferGeometry {
  const shape = new Shape();
  const sides = detailSides(detail, 8, 12, 20);
  addWomanFace(shape, detail, sides, SHEITEL_HAIR);
  // Neat modest hair framing cheeks & nape beneath the hat
  const cols = detailSides(detail, 5, 8, 14);
  const hairRows: readonly (readonly [number, number, number, number])[] = [
    [0.36, 0.188, 0.198, -0.006],
    [0.16, 0.196, 0.202, -0.012],
    [-0.06, 0.194, 0.190, -0.018],
  ];
  const hairGrid: P3[][] = hairRows.map(([y, w, d, zOff]) =>
    range(cols + 1).map((j) => {
      const a = lerp(0.96, TAU - 0.96, j / cols);
      return [w * sin(a), y, zOff + d * cos(a)];
    }),
  );
  shape.sheet(hairGrid, (r, j) => shade(WHITE, 1.02 - r * 0.06 - (j % 2 ? 0.06 : 0)), 0, 1);
  // Modest Yom Tov beret / pillbox hat with satin ribbon trim
  shape.loft([
    { y: 0.345, w: 0.204, d: 0.214, z: 0.002, c: WOMAN_HAT_BAND },
    { y: 0.395, w: 0.212, d: 0.222, z: -0.004, c: WOMAN_HAT_BAND },
    { y: 0.465, w: 0.244, d: 0.252, z: -0.014, c: WOMAN_HAT_PLUM },
    { y: 0.535, w: 0.216, d: 0.224, z: -0.018, c: shade(WOMAN_HAT_PLUM, 1.12) },
    { y: 0.562, w: 0.145, d: 0.152, z: -0.018, c: shade(WOMAN_HAT_PLUM, 1.05) },
  ], sides, {
    color: WOMAN_HAT_PLUM,
    dye: 0,
    hairMask: 0,
    base: true,
    paint: (r, s, c) => (r <= 1 ? WOMAN_HAT_BAND : shade(c, s % 2 ? 0.93 : 1.04)),
    top: 0.575,
    topAt: -0.018,
  });
  return shape.build();
}

// ---------------------------------------------------------------------------
// Layers: one instanced mesh for each part
// ---------------------------------------------------------------------------

const FIGURE_PARTS = [
  'robe', 'seated', 'grounded', 'kapote', 'shirt', 'sacredRobe', 'sacredSeated', 'womanDress',
  'man', 'elder', 'flatHat', 'spodik', 'kippah', 'serugah', 'sacredHead', 'shorn', 'bare', 'childHead',
  'womanVeil', 'womanSheitel', 'womanHat', 'arm', 'sleeve', 'leg', 'foot',
] as const;
type FigurePart = (typeof FIGURE_PARTS)[number];
const SWAPPABLE_PARTS = ['robe', 'seated', 'grounded', 'womanDress', 'man', 'elder', 'childHead', 'womanVeil', 'sleeve'] as const;
const LAYERS = [
  ...FIGURE_PARTS, 'hand', 'patch',
  'rod', 'torchHead', 'cage', 'basket', 'scroll', 'satchel', 'coin', 'flame', 'glow', 'steam',
] as const;
type LayerName = (typeof LAYERS)[number];
/** These follow another layer, instance by instance, and read the same matrices. */
const FOLLOWS: Partial<Record<LayerName, LayerName>> = { patch: 'robe', hand: 'sleeve' };

/** The matrices of one layer, as the numbers that the GPU gets. */
type Matrices = Float32Array;

/** A woven cage with two doves, whose heads look out at the top. The hands hold it at its middle. */
function cageShape(): THREE.BufferGeometry {
  const shape = new Shape().loft([{ y: -0.36, w: 0.34 }, { y: -0.3, w: 0.42 }, { y: 0.12, w: 0.43 }, { y: 0.34, w: 0.26 }], 8, {
    color: WICKER, base: true, paint: (ring, side, c) => shade(c, (side + ring) % 2 ? 0.42 : 1),
  });
  for (const s of signs) shape.loft([{ y: 0.2, w: 0.12, d: 0.15, z: 0.02 }, { y: 0.44, w: 0.075, d: 0.09, z: 0.06 }], 5, { color: linear(0xe9e6e0), top: 0.56, topAt: 0.07, at: spot(s * 0.12, 0, 0, s * 0.5) });
  return shape.build();
}

function loavesShape(): THREE.BufferGeometry {
  const shape = new Shape().loft([{ y: -0.2, w: 0.34 }, { y: 0.12, w: 0.48 }], 8, { color: WICKER, base: true, paint: (ring, side, c) => shade(c, (side + ring) % 2 ? 0.55 : 1) });
  const spots: readonly P3[] = [[0, 0.16, 0], [0.24, 0.08, 0.1], [-0.2, 0.08, 0.18], [0.06, 0.08, -0.25], [-0.24, 0.08, -0.12]];
  spots.forEach(([x, y, z], i) => shape.loft([{ y: -0.06, w: 0.17, c: shade(BREAD, 0.7) }, { y: 0.05, w: 0.18 }], 5, { color: shade(BREAD, 0.9 + 0.06 * i), top: 0.13, at: spot(x, y, z, i) }));
  return shape.build();
}

/** A rolled Torah scroll / sefer on wooden atzei chaim rollers. */
function scrollShape(): THREE.BufferGeometry {
  const s = new Shape();
  s.loft([{ y: -0.32, w: 0.065, c: shade(PARCHMENT, 0.92) }, { y: 0.32, w: 0.065, c: PARCHMENT }], 8, { color: PARCHMENT, base: true, top: 0.34, dye: 0 });
  for (const x of [-0.075, 0.075]) {
    s.log([x, -0.38, 0], [x, 0.38, 0], 0.022, CEDAR, 6);
  }
  s.loft([{ y: -0.05, w: 0.078, c: linear(0x284e8a) }, { y: 0.05, w: 0.078, c: linear(0x284e8a) }], 8, { color: linear(0x284e8a), dye: 0 });
  return s.build();
}

/** A modest woven pilgrim satchel carried over the side hip (zero staff inside Har HaBayis). */
function satchelShape(): THREE.BufferGeometry {
  return new Shape()
    .loft([
      { y: -0.22, w: 0.16, d: 0.09, c: shade(WICKER, 0.78) },
      { y: 0.02, w: 0.21, d: 0.11, c: WICKER },
      { y: 0.22, w: 0.18, d: 0.09, c: shade(WICKER, 0.92) },
    ], 8, { color: WICKER, dye: 0, base: true, top: 0.25 })
    .loft([
      { y: 0.16, w: 0.19, d: 0.098, c: shade(CEDAR, 0.9) },
      { y: 0.24, w: 0.185, d: 0.096, c: CEDAR },
    ], 8, { color: CEDAR, dye: 0 })
    .build();
}

/** A round of triangles that is strong in the middle and gone at the rim. */
function softDisc(r: number, parts: number, color: RGB, rim: RGB = color): Shape {
  return new Shape().loft([{ y: 0, w: r, c: rim }], parts, { top: 0, color, paint: (_ring, _side, c) => c });
}

function layerShape(name: LayerName, detail: MeshDetail = 'near', modern = false): THREE.BufferGeometry {
  switch (name) {
    case 'robe': return modern ? modernSuitShape(detail) : robeShape(detail);
    case 'seated': return modern ? modernSeatedSuitShape(detail) : seatedShape(detail);
    case 'grounded': return modern ? modernGroundedSuitShape(detail) : groundedShape(detail);
    case 'kapote': return modernKapoteShape(detail);
    case 'shirt': return modernShirtTrousersShape(detail);
    case 'sacredRobe': return robeShape(detail);
    case 'sacredSeated': return seatedShape(detail);
    case 'womanDress': return modern ? modernWomanDressShape(detail) : ancientWomanDressShape(detail);
    case 'man': return modern ? modernHeadShape(detail, DARK_HAIR, { beard: 0.28, hat: 'fedora' }) : headShape(detail, DARK_HAIR, { beard: 0.2, turban: true });
    case 'elder': return modern ? modernHeadShape(detail, WHITE_HAIR, { beard: 0.44, hat: 'shtreimel' }) : headShape(detail, WHITE_HAIR, { beard: 0.44, turban: true });
    case 'flatHat': return modernHeadShape(detail, DARK_HAIR, { beard: 0.38, hat: 'flatHat' });
    case 'spodik': return modernHeadShape(detail, DARK_HAIR, { beard: 0.42, hat: 'spodik' });
    case 'kippah': return modernHeadShape(detail, DARK_HAIR, { beard: 0.14, hat: 'kippah' });
    case 'serugah': return modernHeadShape(detail, DARK_HAIR, { beard: 0.12, hat: 'serugah' });
    case 'sacredHead': return headShape(detail, DARK_HAIR, { beard: 0.24, turban: true });
    case 'shorn': return headShape(detail, DARK_HAIR, { beard: 0.2, turban: false });
    case 'bare': return headShape(detail, SKIN, { beard: 0, turban: false });
    case 'childHead': return childHeadShape(detail, modern);
    case 'womanVeil': return womanVeilShape(detail, modern);
    case 'womanSheitel': return womanSheitelShape(detail);
    case 'womanHat': return womanHatShape(detail);
    case 'arm': return upperArmShape(detail);
    case 'sleeve': return modern ? modernSleeveShape(detail) : sleeveShape(detail);
    case 'hand': return handShape(detail);
    case 'leg': return trouserShape(detail);
    case 'foot': return footShape(detail);
    // The middle of a disc is its last corner.
    case 'patch': return softDisc(0.82, 8, [0, 0, 0]).build((i) => (i < 8 ? 0 : 0.5)).translate(0, 0.06, 0);
    case 'rod': return new Shape().log([0, 0, 0], [0, 1, 0], 1, shade(WHITE, 0.62), 6).build();
    // Flared dark-bronze torch sconce cup + charred oil-soaked rag crown with glowing ember rim.
    case 'torchHead': return new Shape()
      .loft([
        { y: -0.10, w: 0.036, c: [0.16, 0.10, 0.05] },
        { y: -0.02, w: 0.068, c: [0.24, 0.16, 0.07] },
        { y: 0.05, w: 0.095, c: [0.28, 0.18, 0.08] },
        { y: 0.065, w: 0.082, c: [0.09, 0.06, 0.035] },
        { y: 0.12, w: 0.090, c: [0.07, 0.045, 0.028] },
        { y: 0.18, w: 0.074, c: [0.36, 0.11, 0.02] },
        { y: 0.22, w: 0.044, c: [0.95, 0.34, 0.04] },
      ], 10, { top: 0.235, color: [1.15, 0.42, 0.06] })
      .build();
    case 'cage': return cageShape();
    case 'basket': return loavesShape();
    case 'scroll': return scrollShape();
    case 'satchel': return satchelShape();
    case 'coin': return new Shape().loft([{ y: -0.5, w: 0.62 }, { y: 0, w: 1 }, { y: 0.5, w: 0.8 }], 6, { top: 0.42, base: true }).build();
    // Layered organic multi-tongue additive flame (smooth core + 3 curved licking tongues + soft outer aura fading to 0 at silhouette — zero hard polygon edges).
    case 'flame': {
      const s = new Shape();
      // 1. Hot luminous inner teardrop core
      s.loft([
        { y: 0.00, w: 0.045, c: [1.35, 0.48, 0.06] },
        { y: 0.06, w: 0.082, c: [2.25, 1.18, 0.28] },
        { y: 0.15, w: 0.064, c: [1.85, 0.78, 0.12] },
        { y: 0.25, w: 0.030, c: [0.85, 0.24, 0.02] },
      ], 10, { top: 0.33, color: [0.0, 0.0, 0.0], ripple: (j, a) => 1 + 0.08 * sin(a * 3 + j * 1.1) });
      // 2. Three asymmetrical curved outer tongues fading smoothly to black (transparent in AdditiveBlending)
      for (const [k, [h, lean, w0, rot]] of ([
        [0.52, 0.042, 0.085, 0.0],
        [0.44, -0.036, 0.074, 2.1],
        [0.39, 0.032, 0.068, 4.25],
      ] as const).entries()) {
        s.loft([
          { y: 0.01, w: w0 * 0.65, z: 0, c: [0.75, 0.22, 0.02] },
          { y: h * 0.26, w: w0, z: lean * 0.45, c: [1.05, 0.36, 0.04] },
          { y: h * 0.58, w: w0 * 0.62, z: lean, c: [0.62, 0.15, 0.01] },
          { y: h * 0.84, w: w0 * 0.24, z: lean * 0.55, c: [0.18, 0.03, 0.0] },
        ], 8, {
          top: h,
          topAt: lean * 0.2,
          color: [0.0, 0.0, 0.0],
          at: spot(0, 0, 0, rot + k * 0.15),
          ripple: (j, a) => 1 + 0.14 * sin(a * 2 + j * 1.4 + k),
        });
      }
      // 3. Soft wide outer amber glow envelope (zero hard rim in AdditiveBlending)
      s.loft([
        { y: -0.04, w: 0.08, c: [0.0, 0.0, 0.0] },
        { y: 0.08, w: 0.17, c: [0.22, 0.075, 0.01] },
        { y: 0.24, w: 0.15, c: [0.14, 0.042, 0.005] },
        { y: 0.42, w: 0.08, c: [0.03, 0.008, 0.0] },
      ], 10, { top: 0.56, color: [0.0, 0.0, 0.0] });
      return s.build(() => 1);
    }
    // Soft feathered Gaussian torch pool (zero hard orange rim, gentler peak, smooth falloff to 0 before outer edge).
    case 'glow': return new Shape().loft([
      { y: 0, w: 1.0, c: [0, 0, 0] },
      { y: 0, w: 0.90, c: [0.004, 0.0017, 0.0005] },
      { y: 0, w: 0.72, c: [0.024, 0.010, 0.003] },
      { y: 0, w: 0.54, c: [0.068, 0.029, 0.008] },
      { y: 0, w: 0.36, c: [0.132, 0.057, 0.017] },
      { y: 0, w: 0.18, c: [0.192, 0.083, 0.024] },
    ], 20, { top: 0, color: [0.22, 0.095, 0.028], paint: (_ring, _side, c) => c }).build(() => 1);
    case 'steam': {
      // Three upright discs through one axis. Those that one sees from the edge become a thin wisp.
      const puff = new Shape();
      for (const turn of [0, 1, 2]) puff.loft([{ y: 0, w: 1 }], 7, { top: 0, at: spot(0, 0, 0, (turn * PI) / 3, PI / 2) });
      return puff.build((i) => (i % 8 < 7 ? 0 : 0.11));
    }
  }
}

/** What lies on the ground or shines: light without depth. */
const glowing = (name: string, blending: THREE.Blending, more: THREE.MeshBasicMaterialParameters = {}): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ name, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending, ...more });

/** Stock materials only, so that no shader is compiled which the engine does not have already. */
function makeMaterials(uNightBounce: { value: THREE.Vector3 }): Record<'cloth' | 'head' | 'matte' | 'metal' | 'patch' | 'fire' | 'steam', THREE.Material> {
  // Two sides in one pass. A second pass for each would double its draw calls.
  const flat = { side: THREE.DoubleSide, forceSinglePass: true } as const;
  const cloth = new THREE.MeshStandardMaterial({
    name: 'har-habayis-cloth',
    vertexColors: true,
    roughness: 0.9,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  cloth.defines = { ...cloth.defines, TB_NO_POINT_LIGHTS: '' };
  cloth.onBeforeCompile = (shader) => {
    shader.uniforms.uNightBounce = uNightBounce;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aDye;\nattribute float aTrimMask;\nattribute vec3 aAltColor;')
      .replace(
        '#include <color_vertex>',
        THREE.ShaderChunk.color_vertex.replace(
          'vColor.rgb *= instanceColor.rgb;',
          'vColor.rgb *= mix(mix(vec3(1.0), instanceColor.rgb, aDye), aAltColor, aTrimMask);',
        ),
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uNightBounce;')
      .replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
        {
          float tbNdotV = saturate( dot( normal, normalize( vViewPosition ) ) );
          float tbRim = pow( 1.0 - tbNdotV, 2.9 );
          float tbLum = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
          float tbFold = mix( 0.88, 1.0, smoothstep( 0.08, 0.50, tbLum ) );
          float tbSheenStr = mix( 0.32, 0.20, smoothstep( 0.08, 0.45, tbLum ) );
          vec3 tbTint = mix( vec3( 0.84, 0.86, 0.94 ), vec3( 0.96, 0.92, 0.84 ), smoothstep( 0.08, 0.45, tbLum ) );
          reflectedLight.directDiffuse *= tbFold;
          reflectedLight.indirectSpecular += tbTint * ( tbRim * tbSheenStr * 0.40 ) * mix( vec3( 0.48 ), max( diffuseColor.rgb, vec3( 0.22 ) ), 0.42 );
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uNightBounce;');
  };
  cloth.customProgramCacheKey = () => 'har-habayis-cloth-dye';
  cloth.userData.tsl = { uNightBounce };
  const head = new THREE.MeshStandardMaterial({ name: 'har-habayis-head', vertexColors: true, roughness: 0.78, metalness: 0 });
  head.defines = { ...head.defines, TB_NO_POINT_LIGHTS: '' };
  head.onBeforeCompile = (shader) => {
    shader.uniforms.uNightBounce = uNightBounce;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aDye;\nattribute float aHairMask;\nattribute vec3 aAltColor;\nvarying float vHairMask;\nvarying vec3 vHeadPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHairMask = aHairMask;\nvHeadPos = position;')
      .replace(
        '#include <color_vertex>',
        THREE.ShaderChunk.color_vertex.replace(
          'vColor.rgb *= instanceColor.rgb;',
          'vColor.rgb *= mix(mix(vec3(1.0), instanceColor.rgb, aDye), aAltColor, aHairMask);',
        ),
      );
    const physChunk = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
      /* glsl */ `reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
      {
        vec3 tbDc = material.diffuseColor;
        float tbIsSkin = step( tbDc.g * 1.06, tbDc.r ) * step( tbDc.b * 1.05, tbDc.g ) * smoothstep( 0.08, 0.24, tbDc.r ) * ( 1.0 - vHairMask );
        if ( tbIsSkin > 0.5 ) {
          float tbRawNL = dot( geometryNormal, directLight.direction );
          float tbWrap = max( 0.0, ( tbRawNL + 0.36 ) / 1.36 );
          float tbBand = smoothstep( -0.26, 0.05, tbRawNL ) * ( 1.0 - smoothstep( 0.05, 0.36, tbRawNL ) );
          float tbExtra = max( 0.0, tbWrap - dotNL );
          reflectedLight.directDiffuse += directLight.color * material.diffuseContribution * ( vec3( 0.92, 0.36, 0.20 ) * ( tbBand * 0.20 + tbExtra * 0.26 ) ) * ( 1.0 - F ) * RECIPROCAL_PI;
        }
      }`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uNightBounce;\nvarying float vHairMask;\nvarying vec3 vHeadPos;')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        if ( vHairMask > 0.5 ) {
          float tbHAng = atan( vHeadPos.x, vHeadPos.z );
          float tbStrand = 0.5 + 0.5 * ( sin( tbHAng * 95.0 + sin( vHeadPos.y * 18.0 ) * 1.1 ) * 0.72 + sin( tbHAng * 190.0 - vHeadPos.y * 9.0 ) * 0.28 );
          diffuseColor.rgb *= 0.86 + 0.24 * tbStrand;
        }`)
      .replace('#include <lights_physical_pars_fragment>', physChunk)
      .replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
        if ( vHairMask > 0.5 ) {
          float tbHNdotV = saturate( dot( normal, normalize( vViewPosition ) ) );
          float tbHRim = pow( 1.0 - tbHNdotV, 2.6 );
          reflectedLight.indirectSpecular += vec3( 0.88, 0.78, 0.66 ) * tbHRim * 0.14;
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uNightBounce;');
  };
  head.customProgramCacheKey = () => 'har-habayis-head-dual';
  head.userData.tsl = { uNightBounce };
  const matte = new THREE.MeshStandardMaterial({ name: 'har-habayis-props', vertexColors: true, roughness: 0.82, metalness: 0 });
  matte.defines = { ...matte.defines, TB_NO_POINT_LIGHTS: '' };
  matte.onBeforeCompile = (shader) => {
    shader.uniforms.uNightBounce = uNightBounce;
    const physChunk = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
      /* glsl */ `reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
      {
        vec3 tbDc = material.diffuseColor;
        float tbIsSkin = step( tbDc.g * 1.06, tbDc.r ) * step( tbDc.b * 1.05, tbDc.g ) * smoothstep( 0.08, 0.24, tbDc.r );
        if ( tbIsSkin > 0.5 ) {
          float tbRawNL = dot( geometryNormal, directLight.direction );
          float tbWrap = max( 0.0, ( tbRawNL + 0.36 ) / 1.36 );
          float tbBand = smoothstep( -0.26, 0.05, tbRawNL ) * ( 1.0 - smoothstep( 0.05, 0.36, tbRawNL ) );
          float tbExtra = max( 0.0, tbWrap - dotNL );
          reflectedLight.directDiffuse += directLight.color * material.diffuseContribution * ( vec3( 0.92, 0.36, 0.20 ) * ( tbBand * 0.20 + tbExtra * 0.26 ) ) * ( 1.0 - F ) * RECIPROCAL_PI;
        }
      }`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uNightBounce;')
      .replace('#include <lights_physical_pars_fragment>', physChunk)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uNightBounce;');
  };
  matte.customProgramCacheKey = () => 'har-habayis-props-night';
  matte.userData.tsl = { uNightBounce };
  const metal = new THREE.MeshStandardMaterial({ name: 'har-habayis-metal', vertexColors: true, roughness: 0.3, metalness: 1 });
  metal.defines = { ...metal.defines, TB_NO_POINT_LIGHTS: '' };
  return {
    cloth,
    head,
    matte,
    metal,
    patch: glowing('har-habayis-patch', THREE.NormalBlending, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    fire: glowing('har-habayis-fire', THREE.AdditiveBlending, { ...flat, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    steam: glowing('har-habayis-steam', THREE.NormalBlending, flat),
  };
}

const MATERIAL_OF: Record<LayerName, keyof ReturnType<typeof makeMaterials>> = {
  robe: 'cloth', seated: 'cloth', grounded: 'cloth', kapote: 'cloth', shirt: 'cloth', sacredRobe: 'cloth', sacredSeated: 'cloth', womanDress: 'cloth',
  man: 'head', elder: 'head', flatHat: 'head', spodik: 'head', kippah: 'head', serugah: 'head', sacredHead: 'head', shorn: 'head', bare: 'head', childHead: 'head',
  womanVeil: 'head', womanSheitel: 'head', womanHat: 'head', arm: 'cloth', sleeve: 'cloth', leg: 'cloth',
  hand: 'matte', foot: 'matte', patch: 'patch', rod: 'matte', torchHead: 'matte', cage: 'matte', basket: 'matte', scroll: 'matte', satchel: 'matte', coin: 'metal', flame: 'fire', glow: 'fire', steam: 'steam',
};

// ---------------------------------------------------------------------------
// The pose of one person. One record is enough, because they are set one after another.
// ---------------------------------------------------------------------------

type Body = 'robe' | 'seated' | 'grounded' | 'kapote' | 'shirt' | 'sacredRobe' | 'sacredSeated' | 'womanDress';
type Head = 'man' | 'elder' | 'flatHat' | 'spodik' | 'kippah' | 'serugah' | 'sacredHead' | 'shorn' | 'bare' | 'childHead' | 'womanVeil' | 'womanSheitel' | 'womanHat';

const pose = {
  x: 0, y: 0, z: 0, yaw: 0,
  /** How far the body leans forward and to the left, in amos for each amah of its height. The feet stay. */
  lean: 0, side: 0,
  /** How far he has gone down to the ground: 0 when he stands, and about 0.5 when he sits on his heels. */
  low: 0,
  /** Turn, nod and tilt of the head. */
  twist: 0, nod: 0, tilt: 0,
  /** Places of the right and the left hand, in the space of the person. */
  rx: 0, ry: 0, rz: 0, lx: 0, ly: 0, lz: 0,
  torchGrip: null as THREE.Vector3 | null,
  /** Share of the full pace, number of double steps, and how far a foot goes ahead. */
  go: 0, steps: 0, reach: 0.56,
  /** How far the feet of one who stands are ahead of the middle of his body. */
  stance: 0.14,
  /** How high the right and the left foot stand above `y`, for one who is on stairs, plus stair blend (0–1). */
  rightUp: 0, leftUp: 0, stairs: 0,
  /** Subtle deterministic breathing lift in amos (~0.014 m / AMAH). */
  breath: 0,
  /** 0 to 1: how far he may turn his head to a viewer. Only an idle, standing person with nothing to do sets it. */
  watch: 0,
  /** True when the person carries an instanced prop (`p.then`) so promoted heroes keep it visible. */
  hasProp: false,
  /** Un-normalized stride cycle count from `stride()` so post-act normalization can resync arm swing & sway. */
  rawSteps: 0,
  /** Bitmask of hands explicitly placed by `right()` (1) / `left()` (2) during `p.act()`. */
  customHands: 0,
  /** Optional world-meter gaze target (e.g. speaking sage in a Torah circle) for promoted hero look-at. */
  lookTarget: null as (readonly [number, number, number]) | null,
};
/** How far a foot goes ahead on stairs. A stair of half an amah has room for no more. */
const STAIR_REACH = 0.12;

/** How far a foot is ahead of the body now. Foot 0 is the right one. It stands for 0.6 of a double step, and then it swings. */
function footAhead(foot: number, a = euclideanModulo(pose.steps + foot * 0.5, 1)): number {
  return lerp(pose.stance, pose.reach * (a < 0.6 ? 1 - a / 0.3 : -1 + 2 * smoothstep((a - 0.6) / 0.4, 0, 1)), pose.go);
}

/** Ground that a walker covers with a step of each foot, for a reach of 0.56 amah. A foot is on the ground for 0.6 of that. */
const PAIR = (2 * 0.56) / 0.6;

/** Joints of each kind of body: half the breadth of the shoulders, their height and depth, and the pit of the neck. */
const STANDING_JOINTS = { wide: 0.35, shoulder: 2.66, back: 0, neck: 2.96, neckAt: 0.02, tall: 3.65 } as const;
const SEATED_JOINTS = { wide: 0.37, shoulder: 2.1, back: -0.07, neck: 2.5, neckAt: -0.04, tall: 3.2 } as const;
const JOINTS: Record<Body, { readonly wide: number; readonly shoulder: number; readonly back: number; readonly neck: number; readonly neckAt: number; readonly tall: number }> = {
  robe: STANDING_JOINTS,
  kapote: STANDING_JOINTS,
  shirt: STANDING_JOINTS,
  sacredRobe: STANDING_JOINTS,
  womanDress: STANDING_JOINTS,
  seated: SEATED_JOINTS,
  sacredSeated: SEATED_JOINTS,
  grounded: { wide: 0.35, shoulder: 1.26, back: -0.03, neck: 1.62, neckAt: 0, tall: 2.3 },
};
const UPPER = 0.68;
const FORE = 0.72;

/** The frame of the person who is being set: the three axes, the origin and the size. The Y axis leans with the body. */
const frame = { xx: 1, xz: 0, yx: 0, yy: 1, yz: 0, zx: 0, zz: 1, x: 0, y: 0, z: 0, size: 1 };
/** A place. It is an array of numbers, because a number in the field of an object is a new object each time it is written. */
type Spot = Float64Array;
/** Places that are written anew for each part: any one, and the joints of an arm. */
const out: Spot = new Float64Array(3);
const shoulder: Spot = new Float64Array(3);
const elbow: Spot = new Float64Array(3);
const wrist: Spot = new Float64Array(3);

/** Take a place from the space of the person to the space of the mount. */
function lift(p: Spot): void {
  const f = frame;
  const x = p[0]!;
  const y = p[1]!;
  const z = p[2]!;
  p[0] = f.x + (f.xx * x + f.yx * y + f.zx * z) * f.size;
  p[1] = f.y + f.yy * y * f.size;
  p[2] = f.z + (f.xz * x + f.yz * y + f.zz * z) * f.size;
}
function toMount(x: number, y: number, z: number, to = out): void {
  to[0] = x; to[1] = y; to[2] = z;
  lift(to);
}

const long = (x: number, y: number, z: number): number => sqrt(x * x + y * y + z * z);

/** One axis of a matrix, or its place. The last number of each is 0, and that of the place is 1. */
function column(m: Matrices, o: number, x: number, y: number, z: number): void {
  m[o] = x; m[o + 1] = y; m[o + 2] = z;
}

/** A thing that stands upright at a place of the mount, turned about Y. */
function upright(m: Matrices, slot: number, p: Spot, yaw: number, wide: number, high = wide): void {
  const c = cos(yaw) * wide;
  const s = sin(yaw) * wide;
  const o = slot * 16;
  column(m, o, c, 0, -s);
  column(m, o + 4, 0, high, 0);
  column(m, o + 8, s, 0, c);
  column(m, o + 12, p[0]!, p[1]!, p[2]!);
}
/** Collapse and sink an instanced prop slot when a promoted near-hero renders its own sculpted prop. */
function hideSlot(m: Matrices, slot: number): void {
  upright(m, slot, spotAt(0, -999, 0), 0, 0);
}
/** The place, as an array. */
function spotAt(x: number, y: number, z: number): Spot {
  out[0] = x; out[1] = y; out[2] = z;
  return out;
}

/** A part whose Y axis runs from one point of the mount to another. `wide` is its size across, for a person of size 1. */
function span(m: Matrices, slot: number, a: Spot, b: Spot, wide: number): void {
  const thick = wide * frame.size;
  const yx = b[0]! - a[0]!;
  const yy = b[1]! - a[1]!;
  const yz = b[2]! - a[2]!;
  const l = max(1e-5, long(yx, yy, yz));
  // The axis across is level, or along the shoulders where the part stands upright.
  let cx = yz;
  let cz = -yx;
  let cl = long(cx, 0, cz);
  if (cl < l * 0.02) { cx = frame.xx; cz = frame.xz; cl = 1; }
  cx = (cx / cl) * thick;
  cz = (cz / cl) * thick;
  // x × y / |y|
  const o = slot * 16;
  column(m, o, cx, 0, cz);
  column(m, o + 4, yx, yy, yz);
  column(m, o + 8, (-cz * yy) / l, (cz * yx - cx * yz) / l, (cx * yy) / l);
  column(m, o + 12, a[0]!, a[1]!, a[2]!);
}

/** The joints of a leg in trousers, in the space of the mount. */
const hip: Spot = new Float64Array(3);
const knee: Spot = new Float64Array(3);
const ankle: Spot = new Float64Array(3);
/** Half the width of a trouser leg at the top of the thigh and at the top of the shin, and how far one runs past the other at a straight knee. */
const [THIGH, SHIN, KNEE_LAP] = [0.184, 0.162, 0.02];
/** How far the front of a trouser leg is from its middle at the knee, for the lower end of the thigh and the upper end of the shin, whichever is more. */
const KNEECAP = 0.175;
/** A length of trouser leg from `a` up to `b`, and past them by `under` and `over`. Its crease stays in front, because it does not turn about its own length. */
function limb(m: Matrices, slot: number, a: Spot, b: Spot, wide: number, under: number, over: number): void {
  const f = frame;
  let yx = b[0]! - a[0]!;
  let yy = b[1]! - a[1]!;
  let yz = b[2]! - a[2]!;
  const l = max(1e-5, long(yx, yy, yz));
  yx /= l; yy /= l; yz /= l;
  // The axis across is the right hand side of the person, less what of it runs along the leg.
  const k = f.xx * yx + f.xz * yz;
  let cx = f.xx - k * yx;
  let cy = -k * yy;
  let cz = f.xz - k * yz;
  const w = (wide * f.size) / max(1e-5, long(cx, cy, cz));
  cx *= w; cy *= w; cz *= w;
  const high = l + (under + over) * f.size;
  const down = under * f.size;
  const o = slot * 16;
  column(m, o, cx, cy, cz);
  column(m, o + 4, yx * high, yy * high, yz * high);
  column(m, o + 8, cy * yz - cz * yy, cz * yx - cx * yz, cx * yy - cy * yx);
  column(m, o + 12, a[0]! - yx * down, a[1]! - yy * down, a[2]! - yz * down);
}

// ---------------------------------------------------------------------------
// Ways
// ---------------------------------------------------------------------------

/** A point of a way. `steps` is the number of stairs between the point before and this one. */
interface Point { readonly x: number; readonly z: number; readonly y: number; readonly steps?: number }

/** Where a walker is. One is enough for all. */
const trip = {
  x: 0, y: 0, z: 0, yaw: 0, go: 0, steps: 0,
  /** The stop where he is, or -1, with the seconds since he came and the seconds that he stays. */
  halt: -1, since: 0, stay: 1,
  /** The stop where he was last. */
  last: 0,
  /** The way that he is on and the place on it, and how much he is on stairs: 1 on them, and 0 from an amah away. */
  way: null as Course | null, s: 0, stairs: 0,
};
const look = { x: 0, y: 0, z: 0 };

/**
 * Share of a flight that one has climbed after a share `f` of its length. One comes up just before the edge of a stair,
 * and goes down just after it. `soft` is the share of each stair for which this lasts.
 */
function climbed(f: number, stairs: number, up: boolean, soft = 0.5): number {
  const stair = floor(f * stairs + 1e-6);
  const past = f * stairs + 1e-6 - stair;
  return min(1, (stair + (up ? smoothstep(past, 1 - soft, 1) : smoothstep(past, 0, soft))) / stairs);
}

/** A line over the ground with round corners, as a table of points that lie equally far apart. */
class Course {
  readonly length: number;
  /** The stairs on the way: where they begin and end, how many there are, and the heights below and above. */
  private readonly flights: { readonly from: number; readonly to: number; readonly stairs: number; readonly y0: number; readonly y1: number }[] = [];
  private readonly gap: number;
  private readonly count: number;
  private readonly table: Float32Array;

  constructor(points: readonly Point[], private readonly closed: boolean, radius: number) {
    const line: [number, number, number, number][] = [];
    const add = (x: number, y: number, z: number): void => {
      const last = line.at(-1);
      const l = last ? hypot(x - last[0], z - last[2]) : 0;
      if (!last || l > 1e-6) line.push([x, y, z, (last?.[3] ?? 0) + l]);
    };
    const n = points.length;
    const legs = closed ? n : n - 1;
    const point = (i: number): Point => points[euclideanModulo(i, n)]!;
    const legLength = (i: number): number => hypot(point(i + 1).x - point(i).x, point(i + 1).z - point(i).z);
    const cut = (i: number): number => {
      if (!closed && (i <= 0 || i >= n - 1)) return 0;
      const [a, b, c] = [point(i - 1), point(i), point(i + 1)];
      // At the head and the foot of stairs the corner stays where it is, so that no stair is cut short.
      if (b.steps || c.steps) return 0;
      const bend = abs(turnTo(0, atan2(c.x - b.x, c.z - b.z) - atan2(b.x - a.x, b.z - a.z), 1));
      return bend < 0.02 ? 0 : min(radius, legLength(i - 1) / 2, legLength(i) / 2);
    };
    for (let i = 0; i < legs; i++) {
      const [a, b] = [point(i), point(i + 1)];
      const l = legLength(i);
      const [from, to] = [cut(i) / l, 1 - cut(i + 1) / l];
      const pieces = b.steps || a.y !== b.y ? max(1, Math.ceil(l / 0.06)) : 1;
      for (let j = 0; j <= pieces; j++) {
        const f = lerp(from, to, j / pieces);
        // Each part of the way ends at the edge of a stair.
        add(lerp(a.x, b.x, f), lerp(a.y, b.y, b.steps ? climbed(f, b.steps, b.y > a.y) : f), lerp(a.z, b.z, f));
      }
      if (b.steps) this.flights.push({ from: line.at(-1)![3] - l, to: line.at(-1)![3], stairs: b.steps, y0: a.y, y1: b.y });
      const r = cut(i + 1);
      if (!r) continue;
      const c = point(i + 2);
      const next = legLength(i + 1);
      for (let j = 1; j < 10; j++) {
        const u = j / 10;
        const [p, q] = [((1 - u) ** 2 * r) / l, (u * u * r) / next];
        add(b.x + (a.x - b.x) * p + (c.x - b.x) * q, b.y, b.z + (a.z - b.z) * p + (c.z - b.z) * q);
      }
    }
    if (closed) add(line[0]![0], line[0]![1], line[0]![2]);
    this.length = line.at(-1)![3];
    this.count = max(2, Math.ceil(this.length / (points.some((p) => p.steps) ? 0.12 : 0.4)));
    this.gap = this.length / this.count;
    this.table = new Float32Array((this.count + 1) * 3);
    for (let i = 0, j = 0; i <= this.count; i++) {
      const s = min(this.length, i * this.gap);
      while (j + 2 < line.length && line[j + 1]![3] < s) j++;
      const [a, b] = [line[j]!, line[j + 1]!];
      const u = clamp((s - a[3]) / (b[3] - a[3]), 0, 1);
      for (let k = 0; k < 3; k++) this.table[i * 3 + k] = lerp(a[k]!, b[k]!, u);
    }
  }

  private place(s: number, to: { x: number; y: number; z: number }): void {
    const at = (this.closed ? euclideanModulo(s, this.length) : clamp(s, 0, this.length)) / this.gap;
    const i = min(this.count - 1, floor(at));
    const u = at - i;
    const { table } = this;
    to.x = lerp(table[i * 3]!, table[i * 3 + 3]!, u);
    to.y = lerp(table[i * 3 + 1]!, table[i * 3 + 4]!, u);
    to.z = lerp(table[i * 3 + 2]!, table[i * 3 + 5]!, u);
  }

  /** Write the place after `s` amos into `trip`, with the way that one looks there. */
  at(s: number): void {
    this.place(s - 0.45, look);
    const { x, z } = look;
    this.place(s + 0.45, look);
    trip.yaw = atan2(look.x - x, look.z - z);
    this.place(s, trip);
    trip.way = this;
    trip.s = this.closed ? euclideanModulo(s, this.length) : clamp(s, 0, this.length);
    trip.stairs = 0;
    for (let i = 0; i < this.flights.length; i++) {
      const { from, to } = this.flights[i]!;
      trip.stairs = max(trip.stairs, 1 - smoothstep(max(from - trip.s, trip.s - to), 0, 1));
    }
  }

  /** The height of the way near stairs, to the edge of each stair. It is never below the stair that is there. */
  private height(s: number, soft: number): number {
    for (let i = 0; i < this.flights.length; i++) {
      const { from, to, stairs, y0, y1 } = this.flights[i]!;
      // The table runs a little way from the stairs into the ground on both sides, so it is read farther off only.
      if (s > from - this.gap && s < to + this.gap) return lerp(y0, y1, climbed(clamp((s - from) / (to - from), 0, 1), stairs, y1 > y0, soft));
    }
    this.place(s, look);
    return look.y;
  }

  /** The height at which a whole foot, from the heel to the toes, is clear of every stair. `way` is -1 for one who goes back along the course. */
  foothold(s: number, way: number, soft: number): number {
    return max(this.height(s + way * (FOOT.toes + 0.02), soft), this.height(s - way * (FOOT.heel + 0.02), soft));
  }
}

/** Ground that one covers in `t` seconds of a walk that takes `whole` seconds, with a soft start and end. */
function paced(t: number, whole: number, speed: number): number {
  const soft = min(0.7, whole / 2);
  if (t <= 0) return 0;
  if (t >= whole) return speed * (whole - soft);
  if (t < soft) return (speed * t * t) / (2 * soft);
  if (t > whole - soft) return speed * (whole - soft) - (speed * (whole - t) ** 2) / (2 * soft);
  return speed * (t - soft / 2);
}
const paceAt = (t: number, whole: number): number => clamp(min(t, whole - t) / min(0.7, whole / 2), 0, 1);

/** A point where one may stop for `stay` seconds and turn to `face`. */
interface Stop extends Point { readonly stay?: number; readonly face?: number }

/** A round with stops. It begins at the first stop and comes back to it. */
class Errand {
  readonly period: number;
  private readonly halts: { readonly from: number; readonly stay: number; readonly x: number; readonly y: number; readonly z: number; readonly come: number; readonly face: number; readonly leave: number }[] = [];
  private readonly legs: { readonly from: number; readonly whole: number; readonly course: Course; readonly ground: number }[] = [];

  constructor(stops: readonly Stop[], private readonly speed: number) {
    let time = 0;
    let ground = 0;
    const n = stops.length;
    const heads: { leave: number; come: number }[] = [];
    const where = stops.map((s, i) => (s.stay === undefined ? -1 : i)).filter((i) => i >= 0);
    where.forEach((i, k) => {
      const to = where[k + 1] ?? n;
      const course = new Course(range(to - i + 1).map((j) => stops[(i + j) % n]!), false, 1.6);
      const { stay = 0, x, y, z } = stops[i]!;
      course.at(0);
      const leave = trip.yaw;
      course.at(course.length);
      heads.push({ leave, come: trip.yaw });
      this.halts.push({ from: time, stay, x, y, z, come: 0, face: stops[i]!.face ?? leave, leave });
      time += stay;
      const whole = course.length / speed + 0.7;
      this.legs.push({ from: time, whole, course, ground });
      time += whole;
      ground += course.length;
    });
    this.halts = this.halts.map((h, k) => ({ ...h, come: heads[(k + heads.length - 1) % heads.length]!.come }));
    this.period = time;
  }

  /** Seconds from the start of the round until one comes to stop `i`. */
  arrival(i: number): number { return this.halts[i]!.from; }

  at(t: number): void {
    const time = euclideanModulo(t, this.period);
    for (let i = 0; i < this.halts.length; i++) {
      const h = this.halts[i]!;
      const leg = this.legs[i]!;
      trip.last = i;
      if (time < leg.from) {
        trip.x = h.x; trip.y = h.y; trip.z = h.z;
        trip.halt = i; trip.since = time - h.from; trip.stay = h.stay;
        trip.go = 0; trip.steps = leg.ground / PAIR; trip.stairs = 0;
        const turn = min(1.3, h.stay / 2);
        trip.yaw = turnTo(turnTo(h.come, h.face, smoothstep(trip.since, 0, turn)), h.leave, smoothstep(trip.since, h.stay - turn, h.stay));
        return;
      }
      if (time < leg.from + leg.whole || i === this.halts.length - 1) {
        const since = time - leg.from;
        const s = paced(since, leg.whole, this.speed);
        leg.course.at(s);
        trip.halt = -1; trip.since = since; trip.stay = leg.whole;
        trip.go = paceAt(since, leg.whole); trip.steps = (leg.ground + s) / PAIR;
        return;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Where everything stands in each era
// ---------------------------------------------------------------------------

/** A place on the mount, and the way that its own +Z looks. */
interface Place { readonly x: number; readonly y: number; readonly z: number; readonly turn: number }
/** A post: its place, where the guard looks, and the number of Kohanim at the end of a list. */
type Post = readonly [x: number, y: number, z: number, yaw: number];
/** Where a court of twenty-three sits, in half a ring before its own +Z. `shade`: it sits in the open, below a canopy. */
type Court = Place & { readonly shade?: boolean };

interface Plan {
  /** The circuit of the pilgrims, from west to east and from north to south. They go round it to the right. */
  readonly circuit?: { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number; readonly y: number };
  /** Slabs over the stream, [west, east]. The stream runs along z = 3. */
  readonly bridges?: readonly P2[];
  /**
   * `built`: the model has the chamber with its benches. There the seats are closer, and nobody sits in the half that belongs to
   * the Azarah. The border is the wall of the Azarah (`wall`), or the middle of the room (`across`). See `gazis` in templeEras.ts.
   */
  readonly sanhedrin?: Place & { readonly built?: 'wall' | 'across' };
  readonly courts?: readonly Court[];
  /** A row of chests that faces the tables. `built`: the places of the chests that the model has, along the row. */
  readonly chests?: Place & { readonly built?: readonly number[] };
  readonly wood?: Place & { readonly built?: boolean; readonly way: readonly Stop[] };
  /** `built`: the places of the pots that the model has. */
  readonly nazir?: Place & { readonly built?: readonly P2[] };
  /** Where the Metzora stands at the gate. The Kohen stands opposite him, inside. */
  readonly threshold: Place & { readonly inside: number };
  /** The table of the Sotah, with the Kohen before it. */
  readonly sotah: Place;
  /** The way of those who bring birds and loaves. The second stop is at the gate, where the Kohen takes them. */
  readonly offerings: { readonly way: readonly Stop[]; readonly kohen: Place };
  readonly circles: readonly Place[];
  /** Twenty-one posts of the Levi'im and then three of the Kohanim. Middos 1:1. */
  readonly posts: readonly Post[];
  /** The round of the Ish Har HaBayis. */
  readonly round: readonly Point[];
}

const anchorOf = (id: HarHabayisStationId, turn: number): Place => {
  const [x, y, z] = HAR_HABAYIS_STATIONS.find((s) => s.id === id)!.anchorAmos;
  return { x, y, z, turn };
};
const level = (y: number) => (x: number, z: number, more: Partial<Stop> = {}): Stop => ({ x, y, z, ...more });
const loopOf = (x0: number, x1: number, z: number, y: number): Point[] => [{ x: x1, y, z }, { x: x1, y, z: -z }, { x: x0, y, z: -z }, { x: x0, y, z }];

const thirdCourt = level(0);
const thirdAzarah = level(4);

const THIRD: Plan = {
  circuit: { x0: 122, x1: 190, z0: -56, z1: 24, y: 0 },
  bridges: [[112.6, 127.4], [184.6, 197]],
  sanhedrin: anchorOf('har_sanhedrin_71', SOUTH),
  // West of the twelve steps of the Chel (x = 111 to 121, Middos 2:3), so that it holds under the Soreg and Chel Shittah.
  courts: [anchorOf('har_courts_23', EAST), { x: 108, y: 0, z: -31, turn: WEST, shade: true }],
  chests: anchorOf('har_thirteen_shofaros', SOUTH),
  wood: {
    ...anchorOf('har_wood_chamber', SOUTH),
    // Out to the northern gate of the inner court, up its eight stairs, and back.
    way: [
      thirdCourt(71.2, -71, { stay: 5, face: NORTH }), thirdCourt(71, -67), thirdCourt(66, -67), thirdCourt(62, -82), thirdCourt(30, -113), thirdCourt(0, -113), thirdCourt(0, -109),
      thirdAzarah(0, -101, { steps: 8 }), thirdAzarah(0, -96, { stay: 4, face: SOUTH }), thirdAzarah(0, -101), thirdCourt(0, -109, { steps: 8 }),
      thirdCourt(0, -117), thirdCourt(34, -117), thirdCourt(64, -86), thirdCourt(66.5, -66), thirdCourt(71.2, -66),
    ],
  },
  nazir: anchorOf('har_nazir_chamber', SOUTH),
  threshold: { ...anchorOf('har_metzora_nikanor', WEST), inside: 2.15 },
  sotah: anchorOf('har_sotah_kinnim', NORTH),
  offerings: {
    way: [
      thirdCourt(110.4, -1.4, { stay: 3, face: WEST }), thirdCourt(109, -1.4), thirdAzarah(101, -1.4, { steps: 8 }), thirdAzarah(60, -1.2), thirdAzarah(51.7, -0.4, { stay: 6, face: WEST }),
      thirdAzarah(54, 1.1), thirdAzarah(62, 1.1), thirdAzarah(101, 0), thirdCourt(109, 0, { steps: 8 }), thirdCourt(110.4, -0.1),
    ],
    kohen: { x: 49.3, y: 4, z: -0.4, turn: EAST },
  },
  // Place the Torah circle centered in the open colonnade promenade (x=214.3, z=-107.1) clear of both the ritzpah column rows (x<=210.55, z=-104.09/-110.11) and outer chambers (x>=218).
  circles: [{ x: 214.3, y: 0.1, z: -107.1, turn: WEST }, { x: 211, y: 0.1, z: -128, turn: WEST }],
  posts: [
    // Five at the gates of Har HaBayis. The Third has three gates, so the wider approaches have two.
    [198.2, 0, -8.8, WEST], [198.2, 0, 8.8, WEST], [8.8, 0, -198.2, SOUTH], [-8.8, 0, 198.2, NORTH], [8.8, 0, 198.2, NORTH],
    // Four at its corners, within.
    [208, 0.1, -196.5, -0.8], [208, 0.1, 196.5, -2.35], [-208, 0, -196.5, 0.8], [-208, 0, 196.5, 2.35],
    // Five at the gates of the inner court, and four at its corners, outside.
    [110.6, 0, -8.8, EAST], [110.6, 0, 8.8, EAST], [8.8, 0, -110.6, NORTH], [-8.8, 0, 110.6, SOUTH], [8.8, 0, 110.6, SOUTH],
    [57.6, 0, -57.6, 2.35], [57.6, 0, 57.6, 0.8], [-46.4, 0, -57.6, NORTH], [-46.4, 0, 57.6, SOUTH],
    // One at the chamber of the offerings, one at the chamber of the curtain, and one behind the Kapores.
    [-46.4, 0, -75, EAST], [-46.4, 0, 75, EAST], [-153, 0.1, 0, WEST],
    // The Kohanim: Beis HaMoked and Beis HaNitzotz on the north side, and Beis Avtinas on the south. Middos 1:1, 1:5, Yoma 19a.
    [-8.8, 4, -44.8, SOUTH], [8.8, 4, -44.8, SOUTH], [8.8, 4, 44.8, NORTH],
  ],
  // Past the eastern gate, the two eastern corners of the inner court, and its gate.
  round: [
    ...[[195, 62], [195, 7.2]], ...[[195, -1.2], [195, -62], [62, -62], [62, -17], [109, -17], [109, -1.2]], ...[[109, 7.2], [109, 17], [62, 17], [62, 62]],
  ].map(([x, z]) => thirdCourt(x!, z!)),
};

/**
 * One way over the fifteen steps before the inner east gate, along a line of constant z: from the pavement at `foot` to the
 * landing at `head`. The lowest step is itself a rise above the pavement, so there are sixteen, and each falls on the edge of a step.
 */
const NASHIM_RISES = NASHIM_STEPS.treads.length;
const nashimFlight = (z: number): { foot: number; head: number } => {
  const [foot, landing] = [NASHIM_STEPS.treads.at(-1)!, NASHIM_STEPS.treads[0]!].map(({ radius }) => EZRAS_NASHIM_THIRD.x[0] + sqrt(radius * radius - z * z)) as [number, number];
  return { foot, head: landing - (foot - landing) / (NASHIM_RISES - 1) };
};
const nashimCourt = level(EZRAS_NASHIM_THIRD.floor);
const nashimLanding = level(NASHIM_STEPS.treads[0]!.top);
const NASHIM_UP = nashimFlight(-1.4);
const NASHIM_DOWN = nashimFlight(-0.1);

const THIRD_EZRAS_NASHIM: Plan = {
  ...THIRD,
  // Stay strictly inside the open central plaza of Ezras Nashim (x ∈ [102.5, 183.5], clearing the 15 steps r=20.5,
  // the 4 corner Lishkos |z|>=43, and the East-bay 13 Shofaros & money-changer tables at x>=162.45).
  circuit: { x0: 128, x1: 156, z0: -38, z1: 38, y: 0.07 },
  bridges: [[124, 132], [152, 160]],
  // The court at the entrance of the Azarah sits in the open bay before the northern gallery, midway between the two corner
  // chambers and with its back to the wall. The fifteen steps, the doors of the chambers, the posts of the gallery (z = -61.3)
  // and the way round the court (z = -38) all stay clear.
  courts: [anchorOf('har_courts_23', EAST), { x: 143, y: 0.07, z: -49.6, turn: NORTH, shade: true }],
  // Along the open eastern bay facing west (chests x∈[176.06,177.54], z∈[-42.34,-7.26], tables x=163.8),
  // clear of the court of twenty-three in the northern bay, NE Lishkah (z<=-43), east gate (|z|<=6), east balcony/posts (x>=179.5), and circuit (x=156).
  chests: { x: 176.8, y: 0.07, z: -24.8, turn: WEST },
  // Seat the two inner-gate Levi watch posts east of the 15 semicircular steps (r > 20.5) on flat Ezras Nashim pavement.
  // They bring their offerings up the fifteen steps to Nikanor, not up the eight straight ones that the steps replace.
  offerings: {
    way: [
      nashimCourt(NASHIM_UP.foot + 2.4, -1.4, { stay: 3, face: WEST }), nashimCourt(NASHIM_UP.foot, -1.4), nashimLanding(NASHIM_UP.head, -1.4, { steps: NASHIM_RISES }),
      nashimLanding(101, -1.4), ...THIRD.offerings.way.slice(3, 7), nashimLanding(101, -0.1), nashimLanding(NASHIM_DOWN.head, -0.1),
      nashimCourt(NASHIM_DOWN.foot, -0.1, { steps: NASHIM_RISES }), nashimCourt(NASHIM_DOWN.foot + 2.4, -0.1),
    ],
    kohen: THIRD.offerings.kohen,
  },
  posts: THIRD.posts.map((p) => (p[0] === 110.6 && Math.abs(p[2]) === 8.8 ? [121.5, 0.07, p[2], p[3]] as const : p)),
  // Patrol outside the Ezras Nashim perimeter walls (z=±67.5) without clipping any wall.
  round: [
    [195, 74], [195, 7.2], [195, -1.2], [195, -74], [62, -74], [62, -17], [96, -17],
    [62, -17], [62, 17], [96, 17], [62, 17], [62, 74],
  ].map(([x, z]) => thirdCourt(x!, z!)),
};

const SHENI_NASHIM = level(6.04);

const nikanorWay = (foot: number, landing: number): readonly Stop[] => {
  const top = level(landing);
  const [low, high] = [foot + 0.5, foot - 7];
  return [
    SHENI_NASHIM(112, -0.2, { stay: 3, face: WEST }), SHENI_NASHIM(low, -0.2), level(13.5)(high, -0.2, { steps: 15 }), top(26.2, -0.2, { stay: 6, face: WEST }),
    top(27.2, 1.3), level(13.5)(high, 1.3), SHENI_NASHIM(low, 1.3, { steps: 15 }), SHENI_NASHIM(112, 1.5),
  ];
};

const SHENI_ROUND_OUTER = [
  // Stay inside the two rows of pillars (14 and 24 amos from the retaining wall).
  // Approach the Shushan, Tadi and Kiponus posts through gaps in the colonnades.
  [182, 0], [253, 0], [241, 0], [250, -437], [0, -454], [0, -468], [0, -454],
  [-322, -462], [-306, 216], [-318, 216], [-306, 216], [-298, 448], [-145, 448],
  [-145, 352], [-99, 352], [55, 352], [100, 352], [100, 444], [217, 444], [240, 0],
].map(([x, z]) => level(0.035)(x, z));
const SHENI_NIKANOR_APPROACH = [
  level(0.035)(182, 0), level(0.05)(172, 0), SHENI_NASHIM(166, 0, { steps: 12 }),
  SHENI_NASHIM(41.05, 0), level(13.5)(33.55, 0, { steps: 15 }),
];

// Outside the Soreg for the side watches, through its eastern opening to greet Nikanor.
// The southern leg passes north of the two Chuldah tunnel hoods.
export const SHENI_WATCH_ROUND: readonly Point[] = [
  ...SHENI_ROUND_OUTER,
  ...SHENI_NIKANOR_APPROACH,
  SHENI_NASHIM(41.05, 0, { steps: 15 }), SHENI_NASHIM(166, 0),
  level(0.05)(172, 0, { steps: 12 }), level(0.035)(182, 0),
  ...[[182, -81.9], [-177, -81.9], [-177, 81.9], [182, 81.9]].map(([x, z]) => level(0.035)(x, z)),
];

const SHENI_POSTS: readonly Post[] = [...SHENI_WATCH.leviim, ...SHENI_WATCH.kohanim];

const SHENI: Plan = {
  circuit: { x0: 183, x1: 204, z0: -66, z1: 66, y: 0.035 },
  sanhedrin: { x: 13, y: 16.05, z: 67.5, turn: SOUTH, built: 'wall' },
  courts: [{ x: 211.6, y: 0.035, z: -22, turn: EAST }, { x: 58, y: 6.04, z: 16, turn: WEST }],
  chests: { x: 95.5, y: 6.04, z: -58.1, turn: SOUTH, built: [-20, -15.5, -11, 11, 15.5, 20] },
  wood: {
    x: 141, y: 6.06, z: -47.65, turn: NORTH, built: true,
    // Clean-log pickup stack sits in open west alcove (127.6, -48.55, clear of Table 1 x >= 130.3 & west wall x = 123.8);
    // carrier routes straight through west dual-bay arch (x = 133.0, z = -44.5) clear of Dir HaEtzim flagstone (143, -37.5).
    way: [
      level(6.06)(127.6, -47.2, { stay: 5, face: NORTH }), level(6.06)(133.0, -46.2), level(6.06)(133.0, -37.5), level(6.06)(142.2, -29.5),
      SHENI_NASHIM(142.2, -24), SHENI_NASHIM(118, -6), SHENI_NASHIM(60, -4.4), SHENI_NASHIM(43.4, -4.4, { stay: 4, face: WEST }),
      SHENI_NASHIM(60, -8), SHENI_NASHIM(120, -11), SHENI_NASHIM(144, -24), level(6.06)(142.2, -29.5), level(6.06)(133.0, -37.5), level(6.06)(133.0, -46.2),
    ],
  },
  nazir: { x: 143, y: 6.06, z: 47.5, turn: SOUTH, built: [[-9, -6], [-1, -9], [7, -5]] },
  threshold: { x: 26.4, y: 13.52, z: -2.9, turn: WEST, inside: 2.3 },
  sotah: { x: 30.6, y: 13.5, z: -2.6, turn: NORTH },
  offerings: { way: nikanorWay(41, 13.52), kohen: { x: 23.8, y: 13.54, z: -0.2, turn: EAST } },
  circles: [{ x: 229.4, y: 0.035, z: -40, turn: EAST }, { x: 229.4, y: 0.035, z: -56, turn: EAST }],
  posts: SHENI_POSTS.map((post) => sheniWatchPost(post)),
  round: SHENI_WATCH_ROUND,
};

/** By the Rambam HaGazis is in the north, and its western half is not holy. The Sanhedrin sits there and looks to the east. */
const SHENI_RAMBAM: Plan = {
  ...SHENI,
  sanhedrin: { x: 13, y: 16.05, z: -67.5, turn: WEST, built: 'across' },
  posts: SHENI_POSTS.map((post) => sheniWatchPost(post, false)),
};

const EZRA: Plan = {
  circuit: { x0: 184.6, x1: 200.4, z0: -62, z1: 62, y: 0.05 },
  sanhedrin: { x: 74, y: 6.04, z: 38, turn: SOUTH },
  courts: [{ x: 220, y: 0.04, z: -22, turn: EAST }, { x: 76, y: 6.04, z: -28, turn: WEST }],
  chests: { x: 92, y: 6.04, z: -57.3, turn: SOUTH },
  wood: {
    x: 144, y: 6.04, z: -48, turn: SOUTH,
    way: [
      SHENI_NASHIM(137.2, -45, { stay: 5, face: NORTH }), SHENI_NASHIM(126, -20), SHENI_NASHIM(112, -6), SHENI_NASHIM(60, -4.4), SHENI_NASHIM(43.4, -4.4, { stay: 4, face: WEST }),
      SHENI_NASHIM(60, -8), SHENI_NASHIM(116, -11), SHENI_NASHIM(131, -24),
    ],
  },
  nazir: { x: 144, y: 6.04, z: 48, turn: SOUTH },
  threshold: { x: 26.4, y: 13.54, z: -2.9, turn: WEST, inside: 2.3 },
  sotah: { x: 41, y: 6.04, z: -11, turn: WEST },
  offerings: { way: nikanorWay(41, 13.54), kohen: { x: 23.8, y: 13.54, z: -0.2, turn: EAST } },
  circles: [{ x: 140, y: 6.04, z: 18, turn: WEST }, { x: 140, y: 6.04, z: -20, turn: WEST }],
  posts: [
    // 5 gate posts on the paved gate ways inside oldMount's perimeter walls (±246).
    [240.2, 0.05, 5.2, WEST], [-240.2, 0.05, 4.2, EAST], [4.2, 0.05, -240.2, SOUTH], [-22, 0.05, 240.2, NORTH], [22, 0.05, 240.2, NORTH],
    // 4 outer terrace corner posts grounded on the flat paved court apron (x ∈ [-177, 192], z ∈ [-82.5, 82.5]).
    [177, 0.05, -76.5, -0.8], [177, 0.05, 76.5, -2.35], [-171, 0.05, -76.5, 0.8], [-171, 0.05, 76.5, 2.35],
    // 12 Chel corridor posts between the Azarah/Nashim walls (±70.5) and the wooden Soreg (±79.5).
    [-20, 0.05, -75.0, NORTH], [-50, 0.05, -75.0, NORTH], [-90, 0.05, -75.0, NORTH], [-130, 0.05, -75.0, NORTH],
    [-20, 0.05, 75.0, SOUTH], [-50, 0.05, 75.0, SOUTH], [-80, 0.05, 75.0, SOUTH], [-120, 0.05, 75.0, SOUTH],
    [60, 0.05, -75.0, NORTH], [120, 0.05, -75.0, NORTH], [60, 0.05, 75.0, SOUTH], [-169.5, 0.05, 0, WEST],
    // 3 Kohanim posts on the Azarah floor clear of the inner walls (±67.5), corner chambers, and Heichal.
    [-64, 16.04, -56, SOUTH], [-35, 16.04, -56, SOUTH], [-35, 16.04, 56, NORTH],
  ],
  round: loopOf(-176, 184, 81.5, 0.05),
};

const rishonCourt = level(0.05);

const RISHON: Plan = {
  circuit: { x0: 50, x1: 74, z0: -48, z1: 48, y: 0.05 },
  sanhedrin: { x: -20, y: 0.05, z: -90.5, turn: NORTH },
  courts: [{ x: 58.4, y: 0.05, z: -22, turn: EAST }, { x: 38.8, y: 0.05, z: 25, turn: WEST }],
  chests: { x: -30, y: 0.05, z: 100.5, turn: NORTH },
  wood: {
    x: 56, y: 0.05, z: -80, turn: SOUTH,
    way: [
      rishonCourt(49.2, -77, { stay: 5, face: NORTH }), rishonCourt(48.8, -72.6), rishonCourt(42, -60), rishonCourt(38, -16), rishonCourt(33.6, -6.4, { stay: 4, face: WEST }),
      rishonCourt(41, -16), rishonCourt(45.4, -60),
    ],
  },
  nazir: { x: 56, y: 0.05, z: 78, turn: SOUTH },
  threshold: { x: 26.3, y: 0.05, z: -2.4, turn: WEST, inside: 2.3 },
  sotah: { x: 35.4, y: 0.05, z: 8.4, turn: SOUTH },
  offerings: {
    way: [rishonCourt(46.4, -0.2, { stay: 4, face: WEST }), rishonCourt(26, -0.2, { stay: 6, face: WEST }), rishonCourt(27, 1.3), rishonCourt(46.4, 1.3)],
    kohen: { x: 23.6, y: 0.05, z: -0.2, turn: EAST },
  },
  circles: [{ x: -100, y: 0.05, z: 86, turn: NORTH }, { x: -116, y: 0.05, z: 86, turn: NORTH }],
  posts: [
    [240.2, 0.05, 11.5, WEST], [-240.2, 0.05, 11, EAST], [30, 0.05, -241, SOUTH], [-50, 0.05, 241, NORTH], [240.2, 0.05, -14, WEST],
    [80.4, 0.05, -100, -0.8], [80.4, 0.05, 100, -2.35], [-199, 0.05, -99, 0.8], [-199, 0.05, 99, 2.35],
    [78.8, 0.05, -13, WEST], [78.8, 0.05, 13, WEST], [31, 0.05, -12.4, EAST], [31, 0.05, 12.4, EAST], [91, 0.05, 12, EAST],
    [31, 0.05, -73, 2.35], [31, 0.05, 73, 0.8], [-168, 0.05, -73, -2.35], [-168, 0.05, 73, -0.8],
    [-60, 0.05, -73, NORTH], [-100, 0.05, -73, NORTH], [-168, 0.05, 0, WEST],
    [12, 0.05, -56, SOUTH], [-20, 0.05, -60, SOUTH], [12, 0.05, 56, NORTH],
  ],
  round: loopOf(-184, 55, 87, 0.05),
};

const campGround = level(0.04);

const jitter = (seed: number, lo: number, hi: number): number => lerp(lo, hi, chance(seed));

/** The court of the Mishkan, in the wilderness and at Shiloh. Its gate looks east, at x = -39. */
const campPlan = (circles: readonly Place[], sotah: Place, far: number, seed: number): Plan => ({
  threshold: { x: -38.2, y: 0.04, z: -1.9, turn: WEST, inside: 2.3 },
  sotah,
  offerings: {
    way: [campGround(far, 0.3, { stay: 4, face: WEST }), campGround(-37.6, 0.3, { stay: 6, face: WEST }), campGround(-36.6, 1.9), campGround(far, 1.9)],
    kohen: { x: -40.2, y: 0.04, z: 0.3, turn: EAST },
  },
  circles,
  posts: [
    ...signs.flatMap((s) => range(6).map((i): Post => {
      // Soften south watch-post rhythm with gentle X spacing and wider Z stagger,
      // staying safely clear of courtyard walls (±25), guy-rope pegs (±27.9), Shiloh SW bushes (x <= -143), and outer tents (z >= 71).
      const southDx = s > 0 ? [0, 3.4, -2.8, 2.2, -3.2, 1.4][i]! : 0;
      const southDz = s > 0 ? [0, 3.8, -1.6, 5.2, 0.8, 4.1][i]! : 0;
      return [
        clamp(
          -139 + i * 20 + southDx + jitter(seed + s * 100 + i * 7 + 1, s > 0 ? -4.8 : -3.5, s > 0 ? 4.8 : 3.5),
          -142.5,
          -35.5,
        ),
        0.04,
        s * (s > 0
          ? 33.5 + southDz + jitter(seed + s * 100 + i * 7 + 2, -1.4, 3.8)
          : 34 + jitter(seed + s * 100 + i * 7 + 2, 0, 3.2)),
        (s < 0 ? NORTH : SOUTH) + jitter(seed + s * 100 + i * 7 + 3, -0.55, 0.55),
      ];
    })),
    ...[-24, -12, 0, 12, 24].map((z, i): Post => [
      -148 - jitter(seed + 300 + i * 11 + 1, 0, 2.8),
      0.04,
      min(25.0, z + jitter(seed + 300 + i * 11 + 2, -2.2, 2.2)),
      WEST + jitter(seed + 300 + i * 11 + 3, -0.55, 0.55),
    ]),
    ...[-27, -14, 14, 27].map((z, i): Post => [
      -29 + jitter(seed + 500 + i * 13 + 1, 0, 2.8),
      0.04,
      z + jitter(seed + 500 + i * 13 + 2, -2.0, 2.0),
      EAST + jitter(seed + 500 + i * 13 + 3, -0.55, 0.55),
    ]),
    // Moshe, Aharon and his sons keep the watch in the east, before the gate. Bamidbar 3:38.
    [-33.4, 0.04, 9.4, EAST + jitter(seed + 701, -0.18, 0.18)],
    [-33.4, 0.04, -9.4, EAST + jitter(seed + 702, -0.18, 0.18)],
    [-45, 0.04, -14, EAST + jitter(seed + 703, -0.18, 0.18)],
  ],
  // Past the bushes of Shiloh, which stand at the south-western corner.
  round: [[-23, 39.8], [-23, -37.2], [-150.2, -37.2], [-150.2, 27], [-143, 39.8]].map(([x, z]) => campGround(x!, z!)),
});

// Keep the watch clear of both the guy ropes and the steps, including at the largest amah.
const givonCamp = campPlan([{ x: -8, y: 0.04, z: 19, turn: WEST }, { x: -8, y: 0.04, z: -19, turn: WEST }],
  { x: -29, y: 0.04, z: -6.4, turn: NORTH }, -4, 300);
const PLANS: Record<TempleEraId, Plan> = {
  mishkan: campPlan([{ x: -8, y: 0.04, z: 19, turn: WEST }, { x: -8, y: 0.04, z: -19, turn: WEST }], { x: -29, y: 0.04, z: -6.4, turn: NORTH }, -4, 100),
  givon: {
    ...givonCamp,
    posts: givonCamp.posts.map(([x, y, z, yaw]) => [x, y, clamp(z, -28.5, 28.5), yaw]),
    round: [[-23, 30], [-23, -30], [-153, -30], [-153, 30]].map(([x, z]) => campGround(x!, z!)),
  },
  shiloh: campPlan([{ x: -17, y: 0.04, z: 22, turn: WEST }, { x: -21, y: 0.04, z: -20, turn: WEST }], { x: -29, y: 0.04, z: -6.4, turn: NORTH }, -8, 200),
  bayis_rishon: RISHON,
  bayis_sheni_ezra: EZRA,
  bayis_sheni: SHENI,
  bayis_shlishi: THIRD,
};

// ---------------------------------------------------------------------------
// The stage: who is there in one era, by day or by night
// ---------------------------------------------------------------------------

type Act = (t: number) => void;

/** The bodies that show trousers below the coat or the shirt. In all other eras `robe` is a robe to the ground. */
const inTrousers = (era: TempleEraId, kind: Body): boolean => era === 'bayis_shlishi' && (kind === 'robe' || kind === 'kapote' || kind === 'shirt');
/** How far the toes may come out in front of a hem that reaches the ground: 4 cm for women, and 5 cm for men. */
const peekOf = (kind: Body): number => (kind === 'womanDress' ? 0.08 : 0.1);
/** How deep the skirt of a robe or a dress is in front of the middle of the body, for a person of size 1. It is 0 for one in trousers. */
const skirtOf = (era: TempleEraId, kind: Body, widthScale: number): number =>
  (inTrousers(era, kind) ? 0 : (kind === 'womanDress' ? DRESS_HEM.d : ROBE_HEM.d) * widthScale);
/**
 * How far a foot may go ahead of the body, for a person of size 1. A longer step would take the whole foot out of a robe or a dress, so only
 * the toes come out. A kapote hangs over the knees, and its hem has to stay in front of them.
 */
function longestStep(era: TempleEraId, kind: Body, widthScale: number): number {
  if (kind === 'kapote') return (KAPOTE_HEM.d * widthScale - SHIN) / ((HIP - 0.84) / (HIP - ANKLE.up));
  const skirt = skirtOf(era, kind, widthScale);
  return skirt ? skirt + peekOf(kind) - FOOT.toes : Infinity;
}

class Person {
  x = 0; y = 0; z = 0; yaw = 0;
  /** How far his head has turned to the viewer (yaw, pitch, share), and the moment it was set. See `glance`. */
  lookYaw = 0; lookPitch = 0; lookWeight = 0; lookT = -1e9;
  /** Damped lateral viewer-avoidance state (strictly zeroed when `viewer.on === false`). */
  avoidOff = 0; avoidSide: -1 | 1 = 1; avoidT = -1e9;
  /** Smooth click-to-talk halt & lag catch-up state for walkers (strictly zeroed when `viewer.on === false`). */
  talkBlend = 0; timeLag = 0; talkT = -1e9;
  readonly body: number;
  readonly head: number;
  readonly arms: number;
  /** The feet of one who walks, or -1. */
  readonly feet: number;
  /** The feet of one in trousers who stands still, or -1. */
  readonly soles: number;
  /** The trouser legs: right thigh, right shin, left thigh, left shin. Or -1, for one in a robe or a dress. */
  readonly legs: number;
  /** How far his foot may go ahead of him, and how deep the skirt before his feet is, in amos. The skirt is 0 where there is none to stay below. */
  readonly stride: number;
  readonly skirt: number;
  readonly boundR: number;
  /** Independent horizontal build factor (0.88–1.12) & subtle age stoop lean. */
  readonly widthScale: number;
  readonly stoop: number;
  readonly ageGroup: 'child' | 'youth' | 'adult' | 'elder';
  readonly personKey: string;
  readonly personaId: string;
  phaseKey = 'default';
  reactUntil = -1e9;
  readonly altColor: RGB;
  readonly headAltColor: RGB;
  /** Optional hero promotion override: skips instanced slots on this frame when rendered by a sculpted near-camera rig. */
  promoted = false;
  readonly dye: RGB;
  readonly skin: RGB;
  readonly hairRgb: RGB;
  readonly groupStyle: number;
  readonly heritage: Heritage;
  readonly isWoman: boolean;
  readonly isSacred: boolean;
  /** A Kohen or a Levi at his service. */
  readonly serves: boolean;
  /** The torch light that falls on him, on a weekday night. */
  readonly fire: Fire | null;

  constructor(stage: Stage, readonly station: HarHabayisStationId, readonly home: Place, readonly kind: Body, readonly face: Head,
    readonly size: number, dye: RGB, altColor: RGB, armed: boolean, walks: boolean, readonly act: Act, readonly then: Act | null,
    meta: { widthScale: number; stoop: number; ageGroup: 'child' | 'youth' | 'adult' | 'elder'; personaId: string; personKey: string; groupStyle: number; heritage: Heritage; isWoman: boolean; isSacred: boolean; serves: boolean; hairRgb: RGB; fire: Fire | null }) {
    this.x = home.x;
    this.y = home.y;
    this.z = home.z;
    this.yaw = home.turn;
    this.widthScale = meta.widthScale;
    this.stoop = meta.stoop;
    this.ageGroup = meta.ageGroup;
    this.personKey = meta.personKey;
    this.personaId = meta.personaId;
    this.altColor = altColor;
    this.headAltColor = meta.hairRgb;
    this.dye = dye;
    this.hairRgb = meta.hairRgb;
    this.groupStyle = meta.groupStyle;
    this.heritage = meta.heritage;
    this.isWoman = meta.isWoman;
    this.isSacred = meta.isSacred;
    this.serves = meta.serves;
    this.fire = meta.fire;
    this.boundR = (then ? 4.2 : 3.2) * size * AMAH;
    const n = stage.people.length;
    const tone = 0.94 + 0.12 * chance(n * 3 + 1);
    this.body = stage.slot(kind, dye, altColor);
    const range = skinRangeForHeritage(meta.heritage, n);
    const skin: RGB = [clamp(tone * range[0], 0.36, 1.20), clamp(tone * range[1] * (0.985 + 0.03 * chance(n)), 0.28, 1.15), clamp(tone * range[2], 0.22, 1.12)];
    this.skin = skin;
    this.head = stage.slot(face, skin, meta.hairRgb);
    this.arms = armed ? stage.slot('arm', dye, altColor) : -1;
    if (armed) {
      stage.slot('arm', dye, altColor);
      stage.slot('sleeve', dye, altColor);
      stage.slot('sleeve', dye, altColor);
    }
    // Women wear opaque dark non-leather stockings/socks on Har HaBayis (halachically permitted cloth, tzni'us feet coverage).
    const footColor: RGB = meta.isWoman
      ? (stage.era === 'bayis_shlishi' ? linear(0x231f20) : linear(0x3a322a))
      : skin;
    const trousers = inTrousers(stage.era, kind);
    const soles = walks || trousers ? stage.slot('foot', footColor, footColor) : -1;
    if (soles >= 0) stage.slot('foot', footColor, footColor);
    this.feet = walks ? soles : -1;
    this.soles = walks ? -1 : soles;
    const legColor = kind === 'shirt' ? TROUSER_NAVY : dye;
    this.legs = trousers ? stage.slot('leg', legColor, altColor) : -1;
    if (trousers) for (let i = 0; i < 3; i++) stage.slot('leg', legColor, altColor);
    // The Metzora puts his right foot over the threshold on purpose. Negaim 14:8.
    const free = station === 'har_metzora_nikanor';
    this.stride = free ? Infinity : longestStep(stage.era, kind, meta.widthScale) * size;
    this.skirt = free ? 0 : skirtOf(stage.era, kind, meta.widthScale) * size;
  }
}

interface PersonOptions {
  readonly kind?: Body;
  readonly face?: Head;
  readonly size?: number;
  readonly widthScale?: number;
  readonly stoop?: number;
  readonly ageGroup?: 'child' | 'youth' | 'adult' | 'elder';
  readonly groupStyle?: number;
  readonly personaId?: string;
  readonly personKey?: string;
  readonly child?: boolean;
  readonly dye?: RGB;
  readonly altColor?: RGB;
  readonly hairColor?: RGB;
  /** Sacred Halachic garments (Kohanim, Levi'im, Metzora) that remain unchanged across every era. */
  readonly sacred?: boolean;
  /** Dressed in `sacred` garments, but not a Kohen or a Levi at his service: the Metzora. */
  readonly lay?: boolean;
  /** Mourner garment palette. */
  readonly mourner?: boolean;
  /** Dignified rabbinic / elder mantle palette. */
  readonly elderMantle?: boolean;
  /** Halachically modest period-accurate woman figure. */
  readonly woman?: boolean;
  /** With arms that move. The others keep theirs below the mantle. */
  readonly arms?: boolean;
  /** With feet that one can see. The robes of the others reach the ground. */
  readonly walks?: boolean;
  readonly act?: Act;
  /** Runs after the person has been set. It puts in place what he holds. */
  readonly then?: Act;
  /** The torch light that falls on him. */
  readonly fire?: Fire | null;
}

/** A block round something that does not move, for the pointer: middle of its foot, size and turn. */
interface Target { readonly x: number; readonly y: number; readonly z: number; readonly w: number; readonly h: number; readonly d: number; readonly yaw: number; /** It stands where a Kohen stands, and goes with him. */ readonly serves: boolean }

/** The furniture, by what it is made of. */
interface Solids { readonly stone: Shape; readonly bronze: Shape; readonly wares: Shape }

class Stage {
  readonly people: Person[] = [];
  /** Fires, steam and things that nobody holds. */
  readonly acts: Act[] = [];
  readonly colors = new Map<LayerName, RGB[]>();
  readonly altColors = new Map<LayerName, RGB[]>();
  readonly targets = new Map<HarHabayisStationId, Target[]>();
  readonly draws: ((solids: Solids) => void)[] = [];
  /** Everyone stands and walks within this box. Outside of it nobody is drawn, and the pointer finds nobody. */
  readonly reach = REACH.clone();
  private geometries: (THREE.BufferGeometry | null)[] | null = null;

  constructor(readonly era: TempleEraId, readonly shown: Readonly<PeopleShown>) {}

  /** Whether Settings shows this person, or what stands for him. */
  shows({ serves }: { readonly serves: boolean }): boolean { return serves ? this.shown.kohanim : this.shown.others; }

  /** Take the next copy of a part, in a primary & independent secondary colour. */
  slot(layer: LayerName, color: RGB, alt: RGB = WHITE): number {
    let list = this.colors.get(layer);
    if (!list) this.colors.set(layer, (list = []));
    let alts = this.altColors.get(layer);
    if (!alts) this.altColors.set(layer, (alts = []));
    alts.push(alt);
    return list.push(color) - 1;
  }

  countOf(layer: LayerName): number { return this.colors.get(FOLLOWS[layer] ?? layer)?.length ?? 0; }

  person(station: HarHabayisStationId, home: Place, options: PersonOptions = {}): Person {
    const idx = this.people.length;
    const {
      woman = false,
      child = false,
      arms = true,
      walks = false,
      act = () => undefined,
      then = null,
      sacred = false,
      mourner = false,
      elderMantle = false,
    } = options;
    let kind: Body = options.kind ?? 'robe';
    let face: Head = options.face ?? (child ? 'childHead' : 'man');
    const isElder = face === 'elder' || options.ageGroup === 'elder';
    const ageGroup: 'child' | 'youth' | 'adult' | 'elder' = options.ageGroup ?? (child ? 'child' : isElder ? 'elder' : chance(idx * 17 + 3) < 0.2 ? 'youth' : 'adult');
    const size = options.size ?? (child
      ? 0.58 + 0.12 * chance(idx * 5 + 0.7)
      : woman
        ? 0.90 + 0.09 * chance(idx + 0.5)
        : 0.93 + 0.14 * chance(idx + 0.5));
    const widthScale = options.widthScale ?? (child ? 0.94 : 0.89 + 0.22 * chance(idx * 19 + 4.1));
    const stoop = options.stoop ?? (ageGroup === 'elder' && !child && kind !== 'grounded' ? 0.04 + 0.04 * chance(idx * 23 + 1.9) : 0);
    const groupStyle = options.groupStyle ?? (idx % 12);
    const heritage: Heritage = heritageForStyle(this.era, groupStyle, idx, sacred);
    const eraDyes = dyesForEra(this.era);
    const eraMantles = mantlesForEra(this.era);
    const eraMourning = mourningForEra(this.era);
    const eraTrims = trimsForEra(this.era);
    let dye: RGB = options.dye ?? (mourner
      ? eraMourning[idx % eraMourning.length]!
      : elderMantle
        ? eraMantles[idx % eraMantles.length]!
        : eraDyes[idx % eraDyes.length]!);
    let altColor: RGB = options.altColor ?? (sacred ? linear(0x1f497d) : eraTrims[(idx * 3 + groupStyle) % eraTrims.length]!);
    const hairRgb: RGB = options.hairColor ?? hairRangeForHeritage(heritage, ageGroup, idx);

    if (child) {
      // A girl wears the long dress of a woman in every era. A `robe` has a knotted sash and tzitzis, and today it is a suit with trousers.
      face = !woman ? 'childHead' : this.era === 'bayis_shlishi' ? 'womanSheitel' : 'womanVeil';
      kind = woman ? 'womanDress' : this.era === 'bayis_shlishi' && groupStyle % 2 === 0 ? 'shirt' : 'robe';
      if (this.era === 'bayis_shlishi') {
        dye = woman ? DYES_WOMEN_MODERN[idx % DYES_WOMEN_MODERN.length]! : (kind === 'shirt' ? DYES_SHIRTS[idx % DYES_SHIRTS.length]! : DYES_MODERN[idx % DYES_MODERN.length]!);
      } else {
        dye = woman ? womanDyesForEra(this.era)[idx % womanDyesForEra(this.era).length]! : eraDyes[(groupStyle + idx) % eraDyes.length]!;
      }
    } else if (woman) {
      kind = 'womanDress';
      const eraWomanDyes = womanDyesForEra(this.era);
      dye = mourner
        ? eraMourning[idx % eraMourning.length]!
        : eraWomanDyes[(groupStyle + idx) % eraWomanDyes.length]!;
      face = this.era === 'bayis_shlishi'
        ? (['womanVeil', 'womanSheitel', 'womanHat'] as const)[(groupStyle + idx) % 3]!
        : 'womanVeil';
    } else if (this.era === 'bayis_shlishi') {
      if (sacred) {
        // Kohanim & Levi'im preserve their Halachic Bigdei Kehunah / Leviyah in Bayis Shlishi!
        if (kind === 'robe') kind = 'sacredRobe';
        else if (kind === 'seated') kind = 'sacredSeated';
        if (face === 'man' || face === 'elder') face = 'sacredHead';
      } else {
        // Coherent community styles across Klal Yisrael: Chassidish, Yerushalmi, Chabad, Brisk, Litvish Flat Hat, Chazon Ish, Sefardi, ModOx, Dati Leumi.
        const keepSpecialHead = face === 'shorn' || face === 'bare';
        if (mourner) {
          kind = 'robe';
          if (!keepSpecialHead) face = idx % 2 === 0 ? 'man' : 'kippah';
          dye = MOURNING_MODERN[idx % MOURNING_MODERN.length]!;
        } else if (kind === 'seated') {
          if (!keepSpecialHead) face = (['elder', 'flatHat', 'spodik', 'man', 'kippah'] as const)[groupStyle % 5]!;
          dye = groupStyle === 6 ? DYES_YERUSHALMI[idx % DYES_YERUSHALMI.length]! : MANTLES_MODERN[idx % MANTLES_MODERN.length]!;
        } else if (kind === 'grounded') {
          if (!keepSpecialHead) {
            face = face === 'elder' ? 'elder' : (['flatHat', 'kippah', 'serugah', 'man', 'kippah', 'spodik'] as const)[(groupStyle + idx) % 6]!;
          }
          dye = (groupStyle === 1 || idx % 6 === 2) ? DYES_SHIRTS[idx % DYES_SHIRTS.length]! : DYES_MODERN[idx % DYES_MODERN.length]!;
        } else {
          // 12 coherent Klal Yisrael styles: Litvish, Dati Leumi, Chassidish, Chabad, Brisk/Flat Hat, Chazon Ish,
          // Yerushalmi/Old Yishuv, Sefardi Classic, Sefardi Chacham (Glima), Bukharian, Teimani, Ethiopian & ModOx.
          const styleIdx = groupStyle % 12;
          if (styleIdx === 0) {
            kind = 'robe';
            if (!keepSpecialHead) face = 'man';
            dye = DYES_MODERN[(idx * 3) % DYES_MODERN.length]!;
          } else if (styleIdx === 1) {
            kind = 'shirt';
            if (!keepSpecialHead) face = 'serugah';
            dye = DYES_SHIRTS[idx % DYES_SHIRTS.length]!;
          } else if (styleIdx === 2) {
            kind = 'kapote';
            if (!keepSpecialHead) face = idx % 2 === 0 ? 'elder' : 'spodik';
            dye = DYES_CHASSIDISH[idx % DYES_CHASSIDISH.length]!;
          } else if (styleIdx === 3) {
            kind = 'robe';
            if (!keepSpecialHead) face = 'man';
            dye = DYES_CHASSIDISH[(idx + 2) % DYES_CHASSIDISH.length]!;
          } else if (styleIdx === 4) {
            kind = idx % 2 === 0 ? 'kapote' : 'robe';
            if (!keepSpecialHead) face = 'flatHat';
            dye = DYES_CHASSIDISH[idx % DYES_CHASSIDISH.length]!;
          } else if (styleIdx === 5) {
            kind = idx % 2 === 0 ? 'kapote' : 'robe';
            if (!keepSpecialHead) face = 'kippah';
            dye = DYES_CHASSIDISH[(idx + 1) % DYES_CHASSIDISH.length]!;
          } else if (styleIdx === 6) {
            kind = 'kapote';
            if (!keepSpecialHead) face = 'elder';
            dye = DYES_YERUSHALMI[idx % DYES_YERUSHALMI.length]!;
          } else if (styleIdx === 7) {
            // Sefardi Classic (Moroccan / Syrian / Iraqi / Persian)
            kind = 'robe';
            if (!keepSpecialHead) face = face === 'elder' ? 'elder' : 'kippah';
            dye = DYES_MODERN[(idx * 5 + 1) % DYES_MODERN.length]!;
            if (options.altColor === undefined) altColor = linear(0x5b1824);
          } else if (styleIdx === 8) {
            // Sefardi Chacham / Rabbinic Glima with gold brocade trim
            kind = 'kapote';
            if (!keepSpecialHead) face = idx % 2 === 0 ? 'kippah' : 'man';
            dye = idx % 2 === 0 ? linear(0x182236) : DYES_CHASSIDISH[0]!;
            if (options.altColor === undefined) altColor = linear(0xcfa442);
          } else if (styleIdx === 9) {
            // Bukharian / Central Asian Sefardi
            kind = 'robe';
            if (!keepSpecialHead) face = 'serugah';
            dye = DYES_MODERN[(idx * 2 + 6) % DYES_MODERN.length]!;
            if (options.altColor === undefined) altColor = linear(0x264b8a);
          } else if (styleIdx === 10) {
            // Teimani (Yemenite)
            kind = idx % 2 === 0 ? 'shirt' : 'robe';
            if (!keepSpecialHead) face = idx % 2 === 0 ? 'kippah' : 'serugah';
            dye = idx % 2 === 0 ? DYES_SHIRTS[(idx + 2) % DYES_SHIRTS.length]! : linear(0x1c2840);
            if (options.altColor === undefined) altColor = linear(0xcfa442);
          } else {
            // Ethiopian (Beta Israel) white netela + tibeb crimson-gold border & Global ModOx
            if (idx % 2 === 0) {
              kind = 'shirt';
              if (!keepSpecialHead) face = 'serugah';
              dye = DYES_SHIRTS[0]!;
              if (options.altColor === undefined) altColor = linear(0x9e2a2b);
            } else {
              kind = 'robe';
              if (!keepSpecialHead) face = idx % 4 === 1 ? 'kippah' : 'serugah';
              dye = DYES_MODERN[(idx * 7 + 2) % DYES_MODERN.length]!;
            }
          }
        }
      }
    } else if (!sacred && options.dye === undefined) {
      dye = mourner
        ? eraMourning[idx % eraMourning.length]!
        : elderMantle
          ? eraMantles[idx % eraMantles.length]!
          : eraDyes[(groupStyle + idx) % eraDyes.length]!;
    }
    const personKey = options.personKey ?? `${station}:${idx}`;
    const personaId = options.personaId ?? defaultPersonaForStation(station, { mourner, sacred, woman, child, elder: isElder, era: this.era, groupStyle, idx });
    const person = new Person(this, station, home, kind, face, size, dye, altColor, arms, walks, act, then, {
      widthScale, stoop, ageGroup, personaId, personKey, groupStyle, heritage, isWoman: woman, isSacred: sacred, serves: sacred && !options.lay, hairRgb, fire: options.fire ?? null,
    });
    this.people.push(person);
    return person;
  }

  target(station: HarHabayisStationId, at: Place, x: number, z: number, w: number, h: number, d: number, serves = false): void {
    let list = this.targets.get(station);
    if (!list) this.targets.set(station, (list = []));
    list.push({ ...within(at, x, z), w, h, d, yaw: at.turn, serves });
  }

  /** Stone, bronze and other wares. Made when the stage is first shown. */
  solids(library: MaterialLibrary): readonly (THREE.BufferGeometry | null)[] {
    if (this.geometries) return this.geometries;
    const parts: Solids = { stone: new Shape(), bronze: new Shape(), wares: new Shape() };
    for (const draw of this.draws) draw(parts);
    const dressed = (shape: Shape, name: MaterialName): THREE.BufferGeometry | null => {
      if (shape.empty) return null;
      const g = shape.build();
      g.deleteAttribute('color');
      g.deleteAttribute('aDye');
      g.deleteAttribute('aHairMask');
      g.deleteAttribute('aTrimMask');
      const [u, v] = library[name].userData.tileMeters as readonly [number, number];
      return applyBoxUV(g, [u / AMAH, v / AMAH]);
    };
    return (this.geometries = [dressed(parts.stone, STONE), dressed(parts.bronze, BRONZE), parts.wares.empty ? null : parts.wares.build()]);
  }

  dispose(): void {
    for (const g of this.geometries ?? []) g?.dispose();
    this.geometries = null;
  }
}

function heritageForStyle(era: TempleEraId, groupStyle: number, idx: number, sacred: boolean): Heritage {
  if (era !== 'bayis_shlishi') {
    if (sacred) return idx % 5 === 0 ? 'ashkenazi' : idx % 3 === 0 ? 'sefardi' : 'levantine';
    const roll = chance(idx * 29 + 11.3);
    if (roll < 0.22) return 'ashkenazi';
    if (roll < 0.56) return 'levantine';
    if (roll < 0.80) return 'sefardi';
    if (roll < 0.92) return 'teimani';
    return 'ethiopian';
  }
  switch (groupStyle % 12) {
    case 0: case 2: case 3: case 4: case 5: case 6: return 'ashkenazi';
    case 1: return idx % 3 === 0 ? 'sefardi' : 'ashkenazi';
    case 7: case 8: return 'sefardi';
    case 9: return 'mizrachi';
    case 10: return 'teimani';
    case 11: return idx % 2 === 0 ? 'ethiopian' : (idx % 4 === 1 ? 'ashkenazi' : 'sefardi');
    default: return 'levantine';
  }
}

function skinRangeForHeritage(heritage: Heritage, n: number): RGB {
  const pick = (indices: readonly number[]): RGB => SKIN_RANGE[indices[Math.floor(chance(n * 7 + 3.1) * indices.length)]!]!;
  switch (heritage) {
    case 'ashkenazi': return pick([0, 1, 2, 3]);
    case 'sefardi': return pick([2, 3, 4, 5, 6]);
    case 'mizrachi': return pick([3, 4, 5, 6, 7]);
    case 'teimani': return pick([6, 7, 8]);
    case 'ethiopian': return pick([8, 9, 10]);
    default: return pick([1, 2, 3, 4, 5, 6, 7]);
  }
}

function hairRangeForHeritage(heritage: Heritage, ageGroup: 'child' | 'youth' | 'adult' | 'elder', idx: number): RGB {
  if (ageGroup === 'elder') return chance(idx * 13 + 2) < 0.65 ? HAIR_RANGE[8]! : HAIR_RANGE[7]!;
  const pick = (indices: readonly number[]): RGB => HAIR_RANGE[indices[Math.floor(chance(idx * 11 + 7.3) * indices.length)]!]!;
  switch (heritage) {
    case 'ashkenazi': return pick([1, 2, 3, 4, 5, 6]);
    case 'ethiopian': case 'teimani': return pick([0, 1]);
    default: return pick([0, 1, 2, 3]);
  }
}

/** Deterministic fallback persona ID mapped from station + role + Bayis Shlishi community heritage. */
function defaultPersonaForStation(
  station: HarHabayisStationId,
  flags: { mourner: boolean; sacred: boolean; woman: boolean; child: boolean; elder: boolean; era: TempleEraId; groupStyle: number; idx: number },
): string {
  if (flags.era === 'bayis_shlishi' && !flags.sacred && !flags.mourner && !flags.child) {
    const s = flags.groupStyle % 12;
    if (station === 'har_hakafah_pilgrims') {
      if (s === 2 || s === 6) return 'klal_chassidish_pilgrim';
      if (s === 7) return 'klal_moroccan_family';
      if (s === 11 && flags.idx % 2 === 0) return 'klal_ethiopian_kes';
      if (s === 1) return 'klal_dati_leumi_youth';
    } else if (station === 'har_torah_porticoes') {
      if (s === 0 || s === 4 || s === 5) return 'klal_ashkenazi_litvish';
      if (s === 8 || s === 7) return 'klal_sefardi_chacham';
      if (s === 10) return 'klal_teimani_sofer';
    } else if (station === 'har_thirteen_shofaros' && s === 9) {
      return 'klal_bukharian_donor';
    }
  }
  switch (station) {
    case 'har_hakafah_pilgrims':
      return flags.mourner ? 'hakafah_mourner' : flags.child ? 'hakafah_child' : 'hakafah_pilgrim';
    case 'har_sanhedrin_71':
      return flags.elder ? 'sanhedrin_elder' : 'sanhedrin_scribe';
    case 'har_courts_23':
      return flags.elder ? 'court_judge_23' : 'court_petitioner';
    case 'har_thirteen_shofaros':
      return flags.elder || flags.sacred ? 'chosamos_treasurer' : 'shofar_donor';
    case 'har_wood_chamber':
      return 'wood_inspector_kohen';
    case 'har_nazir_chamber':
      return 'nazir_completing';
    case 'har_metzora_nikanor':
      return flags.sacred ? 'metzora_kohen' : 'healed_metzora';
    case 'har_sotah_kinnim':
      return flags.sacred ? 'sotah_kohen' : flags.woman ? 'kinnim_pilgrim' : 'todah_pilgrim';
    case 'har_torah_porticoes':
      return flags.elder ? 'portico_sage' : 'portico_disciple';
    case 'har_watch_24_posts':
      return 'watch_levi';
  }
}

const STONE = 'jerusalemLimestone';
const BRONZE = 'corinthianBronze';

/** A place in the space of another one. */
const within = (at: Place, x: number, z: number, yaw = 0, y = 0): Place => ({
  x: at.x + x * cos(at.turn) + z * sin(at.turn), y: at.y + y, z: at.z - x * sin(at.turn) + z * cos(at.turn), turn: at.turn + yaw,
});
const matrixOf = ({ x, y, z, turn }: Place): THREE.Matrix4 => spot(x, y, z, turn);

// ---------------------------------------------------------------------------
// Movements that many share
// ---------------------------------------------------------------------------

const hands = (rx: number, ry: number, rz: number, lx: number, ly: number, lz: number): void => {
  pose.rx = rx; pose.ry = ry; pose.rz = rz; pose.lx = lx; pose.ly = ly; pose.lz = lz;
};
/** Move the right hand a share `k` of the way to a place. */
const right = (x: number, y: number, z: number, k = 1): void => { pose.customHands |= 1; pose.rx = lerp(pose.rx, x, k); pose.ry = lerp(pose.ry, y, k); pose.rz = lerp(pose.rz, z, k); };
const left = (x: number, y: number, z: number, k = 1): void => { pose.customHands |= 2; pose.lx = lerp(pose.lx, x, k); pose.ly = lerp(pose.ly, y, k); pose.lz = lerp(pose.lz, z, k); };

/** The weight goes from one foot to the other, breathing rises subtly (0.24-0.30 Hz), and gaze makes organic micro-turns (±5°-9°). */
function idle(t: number, seed: number): void {
  const breathHz = 0.24 + 0.06 * (0.5 + 0.5 * sin(seed * 4.73));
  pose.breath = 0.029 * sin(t * breathHz * TAU + seed * 6.283);
  pose.side += 0.014 * sin(t * 0.43 + seed * 5.1);
  pose.lean += 0.008 * sin(t * 0.61 + seed * 3.7);
  pose.twist += 0.14 * sin(t * 0.29 + seed * 7.3) * (0.65 + 0.35 * sin(t * 0.17 + seed));
  pose.nod += 0.045 * sin(t * 0.47 + seed * 2.9);
}

/** Take over the place and the pace of `trip`. The arms swing against the feet. `way` is -1 for one who goes back along the course. */
function walk(way: 1 | -1 = 1): void {
  pose.x = trip.x; pose.y = trip.y; pose.z = trip.z; pose.yaw = trip.yaw;
  pose.stairs = trip.stairs;
  stride(trip.go, trip.steps);
  if (trip.stairs <= 0) return;
  // On stairs he takes short steps, and each foot stands on a stair of its own. The feet go up quickly, and the body slowly.
  pose.reach = lerp(pose.reach, STAIR_REACH, trip.stairs);
  const { s } = trip;
  const course = trip.way!;
  pose.y = course.foothold(s, way, 0.6);
  pose.rightUp = course.foothold(s + way * footAhead(0), way, 0.4) - pose.y;
  pose.leftUp = course.foothold(s + way * footAhead(1), way, 0.4) - pose.y;
}
function stride(go: number, steps: number): void {
  pose.go = go; pose.steps = steps; pose.rawSteps = steps;
  const a = steps * TAU;
  pose.lean += 0.02 * go;
  pose.side += 0.018 * go * sin(a);
  pose.twist += 0.05 * go * sin(a);
  pose.rz -= 0.3 * go * cos(a);
  pose.lz += 0.3 * go * cos(a);
}

/** He speaks: one hand opens and falls again, the other helps now and then. `k` is how much. */
function speak(t: number, seed: number, k: number, y: number): void {
  const a = t * 2.1 + seed;
  right(-0.36 - 0.1 * sin(a * 0.7), y + 0.2 * sin(a), 0.72 + 0.13 * sin(a * 1.3 + 1), k);
  left(0.38 + 0.08 * sin(a * 0.6), y - 0.12 + 0.14 * sin(a * 0.8 + 2), 0.6 + 0.1 * cos(a), k * (0.55 + 0.45 * sin(t * 0.37 + seed)));
  pose.lean += 0.035 * k * (1 + sin(a * 0.5));
  pose.nod += 0.08 * k * sin(a * 1.1);
}

/** Seconds for which one speaker has the word. */
const WORD = 7;

/** Who speaks now, who spoke before, and how far the eyes have gone from one to the other. */
const word = { now: 0, before: 0, turn: 1, since: 0 };
function hearing(t: number, speakers: number): void {
  const n = floor(t / WORD);
  word.now = euclideanModulo(n, speakers);
  word.before = euclideanModulo(n - 1, speakers);
  word.since = t - n * WORD;
  word.turn = smoothstep(word.since, 0.2, 1.4);
}
/** The turn of the head from one's own place to each speaker. */
const looksAt = (home: Place, speakers: readonly Place[]): Float32Array => Float32Array.from(speakers, (s) => {
  const far = hypot(s.x - home.x, s.z - home.z);
  return far < 0.2 ? 0 : clamp(turnTo(0, atan2(s.x - home.x, s.z - home.z) - home.turn, 1), -1.15, 1.15);
});
function listen(t: number, seed: number, looks: Float32Array, speakers: number): void {
  hearing(t - seed * 0.5, speakers);
  pose.twist += lerp(looks[word.before]!, looks[word.now]!, word.turn) * 0.85;
  pose.nod += 0.07 * max(0, sin(t * 1.3 + seed * 20)) * max(0, sin(t * 0.21 + seed * 9));
  pose.lean += 0.012 * sin(t * 0.5 + seed * 11);
  pose.side += 0.01 * sin(t * 0.37 + seed * 8);
}

// ---------------------------------------------------------------------------
// The ten stations
// ---------------------------------------------------------------------------

type Matrix = (layer: LayerName) => Matrices;

/** The two ends of a thing of wood, such as a log, a torch or a staff, in the space of the person who was just set. */
function ends(ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
  elbow[0] = ax; elbow[1] = ay; elbow[2] = az;
  wrist[0] = bx; wrist[1] = by; wrist[2] = bz;
}
function rod(m: Matrices, slot: number, r: number): void {
  lift(elbow);
  lift(wrist);
  span(m, slot, elbow, wrist, r);
}

/** 1. The pilgrims go round to the right, and the mourners meet them from the other side. Middos 2:2. */
function hakafah(stage: Stage, { circuit, bridges = [] }: Plan, m: Matrix): void {
  if (!circuit) return;
  const id = 'har_hakafah_pilgrims';
  const { x0, x1, z0, z1, y } = circuit;
  const ground = level(y);
  /** North along one side, or south along the other, over the slab where the stream is. */
  const side = (x: number, from: number, to: number): Point[] => {
    const s = Math.sign(to - from);
    if (!bridges.some(([a, b]) => x > a && x < b)) return [];
    const top = y + SLAB.top;
    return [ground(x, 3 - s * SLAB.foot), { x, y: top, z: 3 - s * SLAB.deck, steps: 2 }, { x, y: top, z: 3 + s * SLAB.deck }, { x, y, z: 3 + s * SLAB.foot, steps: 2 }];
  };
  // From above this is against the clock: north in the east, west in the north, south in the west, east in the south.
  const course = new Course([ground(x1, z1), ...side(x1, z1, z0), ground(x1, z0), ground(x0, z0), ...side(x0, z0, z1), ground(x0, z1)], true, 7);

  // Twelve pairs go one way and four mourners the other way. Every `beat` seconds each mourner meets a pair, and both
  // stand still. A pair meets a mourner at every third beat. `beat` follows from the length of the circuit.
  const [PAIRS, MOURNERS, PACE, SLOW, STAY] = [12, 4, 1.85, 1.05, 6];
  const turns = PAIRS / MOURNERS;
  const soft = 0.7;
  const between = course.length / PAIRS;
  const beat = (turns * between + PACE * (STAY + soft) + turns * SLOW * (STAY + soft)) / (turns * (PACE + SLOW));
  const round = turns * beat;
  const pairLeg = paced(round, round - STAY, PACE);
  const slowLeg = paced(beat, beat - STAY, SLOW);
  const INNER = 3.3;
  /** Move from the middle of the lane to the left of the walker, towards the inside of the circuit. */
  const aside = (off: number): void => { pose.x += cos(trip.yaw) * off; pose.z -= sin(trip.yaw) * off; };

  for (let n = 0; n < PAIRS * 2; n++) {
    const pair = n >> 1;
    const kind = pair % turns;
    const start = ((pair - kind) / turns) * turns * between - kind * slowLeg;
    const outer = n % 2 === 1;
    const [off, ahead] = outer ? [-0.75, -0.5 - 0.2 * chance(n)] : [0.6, 0.5 + 0.2 * chance(n + 9)];
    const seed = chance(n * 7 + 3);
    const pairSeed = chance(pair * 13 + 5);
    const pairShift = (pairSeed - 0.5) * 0.7;
    const elder = n % 9 === 4;
    const isWoman = n % 5 === 1 || n % 5 === 3;
    const pairStyle = pair % 9;
    const hasSatchel = !isWoman && pair % 3 === 1 && outer;
    const satchelSlot = hasSatchel ? stage.slot('satchel', WHITE) : -1;
    stage.person(id, { x: 0, y, z: 0, turn: 0 }, {
      walks: true,
      face: elder ? 'elder' : 'man',
      woman: isWoman,
      groupStyle: pairStyle,
      personaId: elder ? 'hakafah_elder' : 'hakafah_pilgrim',
      act: (t) => {
        const own = t - kind * beat + pairShift;
        const laps = floor((own + STAY / 2) / round);
        const since = own - laps * round;
        const walking = since - STAY / 2;
        const s = start + laps * pairLeg + paced(walking, round - STAY, PACE) + ahead;
        course.at(s);
        trip.go = walking < 0 ? 0 : paceAt(walking, round - STAY);
        trip.steps = s / PAIR + seed;
        walk();
        const meet = during(since < round - STAY / 2 ? since : since - round, -STAY / 2 + 0.2, STAY / 2 - 0.2, 1);
        const wander = 0.24 * sin(s * 0.045 + pairSeed * TAU) * (1 - trip.stairs) * (1 - meet);
        aside(off + wander);
        if (meet <= 0) {
          const partnerLook = (outer ? -0.22 : 0.22) * max(0, sin(t * 0.34 + pairSeed * 11.3));
          pose.twist += partnerLook + 0.2 * sin(t * 0.4 + seed * 9) * sin(t * 0.13 + n);
          return;
        }
        // The mourner stands on the inner lane, to the left. The pair turns and blesses him.
        pose.yaw += meet * (atan2(INNER - off, -ahead) * 0.82);
        pose.lean += 0.05 * meet;
        pose.nod += 0.14 * meet * (0.6 + 0.4 * sin(t * 2.2 + n));
        if (outer) right(-0.12, 2.3, 0.3, meet); else right(-0.3, 2.42 + 0.14 * sin(t * 2.4), 0.86, meet);
      },
      then: hasSatchel ? () => {
        toMount(-0.42, 1.56, -0.04);
        upright(m('satchel'), satchelSlot, out, pose.yaw + 0.2, 0.92);
      } : undefined,
    });
    // ~40% of Hakafah families walk with a child right alongside them (same community style).
    if (!outer && pair % 5 < 2) {
      const childOff = 0.04;
      const childAhead = -0.35;
      stage.person(id, { x: 0, y, z: 0, turn: 0 }, {
        walks: true,
        child: true,
        woman: pair % 2 === 1,
        groupStyle: pairStyle,
        personaId: 'hakafah_child',
        act: (t) => {
          const own = t - kind * beat + pairShift;
          const laps = floor((own + STAY / 2) / round);
          const since = own - laps * round;
          const walking = since - STAY / 2;
          const s = start + laps * pairLeg + paced(walking, round - STAY, PACE) + childAhead;
          course.at(s);
          trip.go = walking < 0 ? 0 : paceAt(walking, round - STAY);
          trip.steps = s / PAIR + seed;
          walk();
          const meet = during(since < round - STAY / 2 ? since : since - round, -STAY / 2 + 0.2, STAY / 2 - 0.2, 1);
          const wander = 0.24 * sin(s * 0.045 + pairSeed * TAU) * (1 - trip.stairs) * (1 - meet);
          aside(childOff + wander);
          if (meet > 0) pose.nod += 0.16 * meet;
          else pose.twist += 0.35 * sin(t * 0.7 + seed * 11);
        },
      });
    }
  }
  for (let n = 0; n < MOURNERS; n++) {
    const start = n * turns * between;
    const isMenudeh = n % 2 === 1;
    stage.person(id, { x: 0, y, z: 0, turn: 0 }, {
      walks: true,
      mourner: true,
      woman: n % 3 === 1,
      personaId: isMenudeh ? 'hakafah_menudeh' : 'hakafah_mourner',
      dye: mourningForEra(stage.era)[n % 4]!,
      act: (t) => {
        const laps = floor((t + STAY / 2) / beat);
        const since = t - laps * beat;
        const walking = since - STAY / 2;
        const s = start - laps * slowLeg - paced(walking, beat - STAY, SLOW);
        course.at(s);
        trip.go = walking < 0 ? 0 : paceAt(walking, beat - STAY) * 0.8;
        trip.steps = -s / PAIR;
        walk(-1);
        aside(INNER);
        pose.yaw += PI;
        const meet = during(since < beat - STAY / 2 ? since : since - beat, -STAY / 2 + 0.1, STAY / 2 - 0.1, 1);
        // He looks down as he goes. When they stop for him he turns to them and lifts his head.
        pose.nod += lerp(0.34, 0.12 + 0.12 * sin(t * 1.6), meet);
        pose.lean += lerp(0.05, 0.03, meet);
        pose.yaw += meet * 1.35;
        right(-0.1, 1.98, 0.4, 0.8);
        left(0.1, 1.9, 0.42, 0.8);
      },
    });
  }
  if (bridges.length) {
    stage.draws.push(({ stone }) => bridges.forEach(([a, b]) => slab(stone, a, b, y)));
    for (const [a, b] of bridges) stage.target(id, { x: (a + b) / 2, y, z: 3, turn: 0 }, 0, 0, b - a, 0.6, SLAB.edge * 2);
  }
}

/** The slab over the stream, from its middle at z = 3: half of the deck, the edge of the stair on each side, and where one steps up. */
const SLAB = { top: 0.44, stair: 0.22, deck: 2.4, edge: 3.2, foot: 4 } as const;
function slab(stone: Shape, x0: number, x1: number, y: number): void {
  stone.block(x0, x1, y + 0.21, y + SLAB.top, 3 - SLAB.deck, 3 + SLAB.deck, WHITE, undefined, true);
  for (const s of signs) stone.block(x0, x1, y, y + SLAB.stair, min(3 + s * SLAB.deck, 3 + s * SLAB.edge), max(3 + s * SLAB.deck, 3 + s * SLAB.edge));
}

const seatAt = (at: Place, r: number, angle: number, y = 0): Place => ({ ...within(at, r * cos(angle), r * sin(angle), atan2(-cos(angle), -sin(angle))), y: at.y + y });

/** The elders of a court. They all look at the one who has the word. */
function bench(stage: Stage, id: HarHabayisStationId, seats: readonly Place[], speakers: readonly Place[], first: number, size: number): void {
  seats.forEach((seat, i) => {
    const speaks = speakers.indexOf(seat);
    const looks = looksAt(seat, speakers);
    const seed = chance(i * 5 + first);
    stage.person(id, seat, {
      kind: 'seated', face: 'elder', size: size * (0.97 + 0.05 * seed), elderMantle: true, dye: mantlesForEra(stage.era)[floor(chance(i * 3 + first) * MANTLES.length)]!, arms: speaks >= 0,
      act: (t) => {
        listen(t, seed, looks, speakers.length);
        if (speaks < 0) return;
        hearing(t, speakers.length);
        if (word.now === speaks) speak(t, speaks * 2, during(word.since, 0, WORD, 0.8), 1.85);
      },
    });
  });
}

/**
 * The seats of the elders beside the Nasi, as [radius, angle, height]. The benches of the model are cut by a way of 4 amos to the
 * outer door, and nobody sits there but the Nasi, who has a chair in its middle.
 *
 * By the Mishnah the way goes through the middle, and 35 elders sit on each side of it. By the Rambam it goes along the benches,
 * 3 to 7 amos from the middle of the room, so 34 of the court are in their seats. They need not all sit there at one time, so
 * long as twenty-three remain (Rambam, Sanhedrin 3:2).
 */
function builtSeats(across: boolean): readonly (readonly [r: number, angle: number, y: number])[] {
  /** From the edge of the way to the middle of an elder. */
  const room = 0.42;
  const rows = [[5.55, 9, 0.09, 0.01], [7, 12, 0.07, 1.02], [8.05, 14, 0.06, 1.76]] as const;
  const arc = (r: number, y: number, n: number, from: number, to: number) => range(n).map((i) => [r, lerp(from, to, i / (n - 1)), y] as const);
  const wings = rows.flatMap(([r, n, from, y]) => signs.flatMap((s) =>
    arc(r, y, across ? 4 : n, from, across ? Math.asin((3 - room) / r) : Math.acos((2 + room) / r))
      .map(([, angle]) => [r, s < 0 ? PI - angle : angle, y] as const)));
  if (!across) return wings;
  // Only the third bench goes on beyond the way.
  const [r, , , y] = rows[2];
  const beyond = Math.asin((7 + room) / r);
  return [...wings, ...arc(r, y, 9, beyond, PI - beyond)];
}

/** 2. The Great Sanhedrin, like half of a round threshing floor, with two scribes and three rows of disciples. Sanhedrin 4:3–4. */
function sanhedrin(stage: Stage, { sanhedrin: at }: Plan): void {
  if (!at) return;
  const id = 'har_sanhedrin_71';
  const scribes = signs.map((s) => within(at, s * (at.built ? 2.6 : 3.2), -2.05));
  const size = at.built ? 0.8 : 0.98;
  // The Nasi sits in the middle of the first row. In Bayis Sheni the model has his chair, and the three steps of the bench.
  const nasi = at.built ? seatAt(at, 5.25, PI / 2, 0.27) : seatAt(at, 7.4, PI / 2);
  const wings = [[7.4, 9, 0.084, 1.406, 0], [9.3, 12, 0.067, 1.503, 0.6], [11.2, 14, 0.055, 1.515, 1.2]] as const;
  const seats = [nasi, ...(at.built ? builtSeats(at.built === 'across').map(([r, angle, y]) => seatAt(at, r, angle, y)) : wings.flatMap(([r, n, from, to, y]) => signs.flatMap((s) => range(n).map((i) => {
    const angle = lerp(from, to, i / (n - 1));
    return seatAt(at, r, s < 0 ? PI - angle : angle, y);
  }))))];
  // He has the word, then an elder of each wing, and then one of the scribes, who reads out what he wrote.
  const speakers = [nasi, seats[4]!, seats[at.built === 'across' ? 22 : 34]!, scribes[0]!];
  bench(stage, id, seats, speakers, 11, size);
  scribes.forEach((home, i) => {
    const looks = looksAt(home, speakers);
    stage.person(id, home, {
      face: 'man', elderMantle: true, dye: mantlesForEra(stage.era)[i + 1]!,
      act: (t) => {
        hearing(t, speakers.length);
        const reads = i === 0 && word.now === 3 ? during(word.since, 0, WORD, 0.8) : 0;
        // The pen goes along the line and back.
        const line = (t * 0.45 + i * 0.37) % 1;
        hands(0.16 - 0.34 * line, 2.04 + 0.02 * sin(t * 11), 0.74, 0.28, 2.02, 0.66);
        pose.nod += 0.42 * (1 - reads);
        pose.lean += 0.05;
        pose.twist += 0.3 * lerp(looks[word.before]!, looks[word.now]!, word.turn) * max(0, sin(t * 0.5 + i));
        if (reads) { right(-0.2, 2.35, 0.7, reads); left(0.22, 2.3, 0.7, reads); }
      },
    });
  });
  // Three rows, each with the number of a small court. In Bayis Sheni this is the half of the chamber that belongs to
  // the Azarah, where nobody sits but a king of the house of David, so there they stand. Yoma 25a.
  // Clear the 4-amah inner Azarah doorway so entering visitors have an unobstructed entrance axis.
  const [apart, deep] = at.built ? [at.built === 'across' ? 0.56 : 0.78, 1.55] : [1.17, 1.65];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 23; i++) {
      const seed = chance(row * 31 + i * 7);
      let across: number;
      if (at.built === 'wall') {
        const westCount = 11;
        const eastCount = 23 - westCount;
        const gapHalf = 2.35;
        const wallEdge = 8.75;
        across = i < westCount
          ? lerp(-wallEdge, -gapHalf, i / (westCount - 1))
          : lerp(gapHalf, wallEdge, (i - westCount) / (eastCount - 1));
      } else if (at.built === 'across') {
        // In Rambam's plan `turn` is WEST so `across` runs along Z; keep clear of the south inner doorway at z = -58.5.
        across = lerp(-7.6, 4.7, i / 22);
      } else {
        across = (i - 11) * apart;
      }
      const home = within(at, across, -4.3 - row * deep - 0.12 * seed);
      const looks = looksAt(home, speakers);
      stage.person(id, home, {
        kind: at.built ? 'robe' : 'grounded', size: at.built ? 0.85 : 0.97, arms: false, act: (t) => listen(t, seed + 0.3 * row, looks, speakers.length),
      });
    }
  }
  const [wide, inner, outer] = at.built ? [8.8, 8.2, 4] : [13.2, 8.8, 12.6];
  stage.target(id, at, 0, at.built ? 4.4 : 6.2, wide * 2, 1.2, at.built ? 8.8 : 12.4);
  if (at.built) {
    stage.draws.push(({ wares }) => wares.block(-0.5, 0.5, -0.05, 0.28, 4.08, 4.64, TABLE, matrixOf(at)));
    return;
  }
  stage.draws.push(({ stone, wares }) => {
    const to = matrixOf(at);
    const step = (r: number, y: number): P2[] => [[r - 0.35, y], [r - 0.35, y + 0.98], [r + 0.55, y + 0.98]];
    stone.halfRing([[7.05, 0], ...step(7.4, 0).slice(1), [7.95, 0.6], ...step(9.3, 0.6), [9.85, 1.2], ...step(11.2, 1.2), [11.75, 0]], 14, to);
    // The chamber is cut open at the height of a hand, so that one sees the court. Its northern side is towards the Azarah.
    stone.block(-wide, wide, 0, 1.7, outer, outer + 0.8, WHITE, to);
    for (const s of signs) {
      const [a, b] = s < 0 ? [-wide - 0.8, -wide] : [wide, wide + 0.8];
      stone.block(a, b, 0, 1.7, -inner, -1.6, WHITE, to);
      stone.block(a, b, 0, 1.7, 2.2, outer + 0.8, WHITE, to);
    }
    for (const s of signs) desk(wares, at, s * 3.2, -1.15, 1.5, 0.8, 1.94, true);
  });
}

/** A table on two boards, with a sheet of parchment if somebody writes on it. */
function desk(wares: Shape, at: Place, x: number, z: number, w: number, d: number, h: number, written = false): void {
  const to = matrixOf(within(at, x, z));
  wares.block(-w / 2, w / 2, h - 0.12, h, -d / 2, d / 2, TABLE, to, true);
  for (const s of signs) wares.block(s * w * 0.4 - 0.06, s * w * 0.4 + 0.06, 0, h - 0.12, -d * 0.42, d * 0.42, shade(TABLE, 0.8), to);
  if (written) wares.quad([-w * 0.3, h + 0.012, d * 0.36], [w * 0.3, h + 0.012, d * 0.36], [w * 0.3, h + 0.012, -d * 0.36], [-w * 0.3, h + 0.012, -d * 0.36], PARCHMENT, to);
}

/** 3. The two courts of twenty-three, with those who come to ask. Sanhedrin 11:2. */
function courts(stage: Stage, { courts: places = [] }: Plan): void {
  const id = 'har_courts_23';
  places.forEach((at, n) => {
    const seats = range(23).map((i) => seatAt(at, 8, lerp(0.07, PI - 0.07, i / 22)));
    const asks = within(at, 0, 1.2);
    const speakers = [seats[11]!, asks, seats[4]!, asks, seats[17]!];
    bench(stage, id, seats, speakers, 40 + n * 17, 0.98);
    for (const [i, [x, z]] of ([[0, 1.2], [1.35, 0.3], [-1.3, 0.1]] as const).entries()) {
      const home = within(at, x, z);
      const looks = looksAt(home, speakers);
      const seed = chance(i + n * 9);
      stage.person(id, home, {
        dye: dyesForEra(stage.era)[(n * 4 + i * 3 + 1) % DYES.length]!,
        act: (t) => {
          idle(t, seed + i);
          hearing(t, speakers.length);
          // The one in front asks. The others listen, and the second one has his own matter with him, in a scroll.
          if (i === 0 && speakers[word.now] === asks) speak(t, seed, during(word.since, 0, WORD, 0.8), 2.2);
          else pose.twist += 0.6 * lerp(looks[word.before]!, looks[word.now]!, word.turn);
          if (i > 0) { right(-0.14, 2.0, 0.42); left(0.16, 1.92, 0.42); }
        },
      });
    }
    stage.target(id, at, 0, 4.4, 17.4, 1, 8.8);
    stage.draws.push(({ stone, bronze, wares }) => {
      if (!at.shade) {
        stone.halfRing([[7.65, 0], [7.65, 0.98], [8.55, 0.98], [8.55, 0]], 13, matrixOf(at));
        return;
      }
      // A dressed bench with a back, where the court has no wall behind it.
      stone.halfRing([[7.65, 0], [7.65, 0.98], [8.56, 0.98], [8.56, 2.05], [8.88, 2.05], [8.88, 0]], 13, matrixOf(at));
      courtShade(stone, bronze, wares, at);
    });
  });
}

/** Shade over the bench of a court that sits in the open: linen on bronze rods, between slim posts of stone. */
function courtShade(stone: Shape, bronze: Shape, wares: Shape, at: Place): void {
  const to = matrixOf(at);
  const bays = 6;
  const rows = [{ r: 6.7, y: 5 }, { r: 9.2, y: 5.5 }] as const;
  const [front, back] = rows;
  const on = (r: number, y: number, i: number): P3 => [r * cos((i / bays) * PI), y, r * sin((i / bays) * PI)];
  for (let i = 0; i <= bays; i++) {
    for (const { r, y } of rows) {
      const [x, , z] = on(r, y, i);
      stone.block(x - 0.2, x + 0.2, 0, 0.3, z - 0.2, z + 0.2, WHITE, to);
      stone.block(x - 0.12, x + 0.12, 0.3, y - 0.1, z - 0.12, z + 0.12, WHITE, to);
      // The rods are let a hair into the caps that carry them.
      stone.block(x - 0.17, x + 0.17, y - 0.22, y - 0.04, z - 0.17, z + 0.17, WHITE, to, true);
      if (i < bays) bronze.log(on(r, y, i), on(r, y, i + 1), 0.055, WHITE, 5, to);
    }
    bronze.log(on(front.r, front.y, i), on(back.r, back.y, i), 0.055, WHITE, 5, to);
    if (i === bays) continue;
    // The linen hangs a little between the rods and falls over the front one as a hem.
    const strips = 4;
    const cloth = (k: number, r: number, y: number): P3 => on(r, y - 0.2 * sin((k / strips) * PI), i + k / strips);
    // Between two posts the rods run straight, so the cloth keeps to the chord and not to the arc.
    const chord = (k: number): number => cos(PI / bays / 2) / cos(((k / strips - 0.5) * PI) / bays);
    const color = i % 2 ? shade(LINEN, 0.9) : LINEN;
    for (let k = 0; k < strips; k++) {
      const [c0, c1] = [chord(k), chord(k + 1)];
      const sheet = (lift: number): readonly [P3, P3, P3, P3] => [
        cloth(k, front.r * c0, front.y + lift), cloth(k + 1, front.r * c1, front.y + lift),
        cloth(k + 1, back.r * c1, back.y + lift), cloth(k, back.r * c0, back.y + lift)];
      const [a, b, c, d] = sheet(0.09);
      const [e, f, g, h] = sheet(0.07);
      wares.quad(d, c, b, a, color, to).quad(e, f, g, h, shade(color, 0.86), to);
      const hem = (r: number, y: number, j: number): P3 => on(r, y, i + j / strips);
      const [p, q] = [hem(front.r * c0, front.y - 0.42, k), hem(front.r * c1, front.y - 0.42, k + 1)];
      wares.quad(a, b, q, p, color, to).quad(p, q, b, a, shade(color, 0.86), to);
    }
  }
}

const CHEST_GAP = 2.8;
/** Where a coin goes in. */
const CHEST_MOUTH = 2.5;

/** 4. The thirteen chests, the money changers and the tokens for wine, flour and oil. Shekalim 5:3–4, 6:5. */
function donations(stage: Stage, { chests: at }: Plan, m: Matrix): void {
  if (!at) return;
  const id = 'har_thirteen_shofaros';
  const places = at.built ?? range(13).map((i) => (i - 6) * CHEST_GAP);
  const picked = at.built ? [0, 2, 1, 3, 5, 4] : [1, 5, 3, 7, 11, 9];
  const tables = at.built ? [-15.5, 15.5] : [-8.4, 8.4];
  const TABLE_Z = 13;
  // In Bayis Sheni the chests stand on bases.
  const mouth = at.built ? 3.28 : CHEST_MOUTH;
  for (const [k, x] of tables.entries()) {
    const home = within(at, x, TABLE_Z + 1.35, PI);
    stage.person(id, home, {
      face: k ? 'man' : 'elder', elderMantle: true, dye: mantlesForEra(stage.era)[k + 2]!,
      act: (t) => {
        idle(t, k * 3);
        // He counts coins from one heap to the other.
        const c = t * 1.5 + k;
        hands(-0.26 + 0.2 * sin(c), 1.98 + 0.12 * max(0, cos(c)), 0.72, 0.3, 1.96, 0.66);
        pose.nod += 0.3 + 0.1 * sin(t * 0.7 + k);
        pose.lean += 0.06;
      },
    });
  }
  const errandTo = (n: number, stay: number): Errand => {
    const chest = places[picked[n]!]!;
    const start = tables[n < 3 ? 0 : 1]!;
    const to = (x: number, z: number, more: Partial<Stop> = {}): Stop => ({ ...within(at, x, z), ...more });
    return new Errand([
      to(start, TABLE_Z - 1.25, { stay: 5, face: at.turn }), to(start - 1.8, TABLE_Z - 3.4), to(chest - 0.6, 4.6), to(chest, 1.35, { stay, face: at.turn + PI }),
      to(chest + 1.6, 4.2), to(start + 2, TABLE_Z - 3.4),
    ], 1.3);
  };
  // Some chests are farther away. Whoever goes to a near one stays there longer, so that nobody meets another at the table.
  const times = range(6).map((n) => errandTo(n, 5).period);
  for (let n = 0; n < 6; n++) {
    const k = n < 3 ? 0 : 1;
    const turn = n % 3;
    const chest = places[picked[n]!]!;
    const errand = errandTo(n, 5 + max(...times) - times[n]!);
    const coin = stage.slot('coin', SILVER);
    const phase = (errand.period * turn) / 3 + k * 4.7;
    const well = within(at, chest, 0);
    let drop = -1;
    stage.person(id, { x: 0, y: at.y, z: 0, turn: 0 }, {
      walks: true, woman: n % 2 === 1, dye: dyesForEra(stage.era)[(n * 5 + 2) % DYES.length]!,
      act: (t) => {
        errand.at(t + phase);
        walk();
        drop = -1;
        if (trip.halt === 0) {
          // The changer hands him his half shekel.
          const k = during(trip.since, 0.8, 4, 0.8);
          right(-0.12, 2.0, 0.98, k);
          pose.nod += 0.28 * k;
        } else if (trip.halt === 1) {
          const k = during(trip.since, 0.7, 4.3, 0.9);
          right(-0.04, mouth + 0.22, 0.92, k);
          pose.nod += 0.2 * k;
          pose.lean += 0.03 * k;
          drop = trip.since - 2.3;
        } else {
          right(-0.24, 1.94, 0.4, 0.7);
        }
      },
      then: () => {
        const coins = m('coin');
        toMount(pose.rx + 0.02, pose.ry - 0.06, pose.rz + 0.05);
        // It comes to his hand at the table. On the way back from the chest the hand is empty.
        let there = trip.halt === 0 ? trip.since > 1.8 : trip.halt === 1 || trip.last === 0;
        if (drop > 0) {
          // From the hand to the middle of the mouth, and down.
          const k = smoothstep(drop, 0, 0.25);
          const y = out[1]! - 4.4 * drop * drop;
          there = y > at.y + mouth - 0.8;
          spotAt(lerp(out[0]!, well.x, k), max(at.y + mouth - 0.8, y), lerp(out[2]!, well.z, k));
        }
        upright(coins, coin, out, 0, there ? 0.075 : 1e-3, there ? 0.02 : 1e-3);
      },
    });
  }
  stage.target(id, at, 0, 0, places.at(-1)! - places[0]! + 2, 2.8, 1.6);
  for (const x of tables) stage.target(id, at, x, TABLE_Z, 4, 2.4, 1.2);
  stage.draws.push(({ bronze, wares }) => {
    if (!at.built) {
      for (const x of places) {
        const to = matrixOf(within(at, x, 0));
        bronze.loft([{ y: 0, w: 0.72 }, { y: 0.16, w: 0.74 }, { y: 0.95, w: 0.42 }, { y: 1.8, w: 0.19 }, { y: 2.3, w: 0.15 }, { y: CHEST_MOUTH, w: 0.27 }], 6, { at: to });
        wares.loft([{ y: CHEST_MOUTH - 0.06, w: 0.22 }], 6, { top: CHEST_MOUTH - 0.14, color: DARK, at: to });
      }
    }
    for (const [k, x] of tables.entries()) {
      desk(wares, at, x, TABLE_Z, 3.4, 1.1, 1.8);
      const top = within(at, x, TABLE_Z, 0, 1.8);
      const heap = (dx: number, dz: number, high: number, color: RGB): void => {
        wares.loft([{ y: 0, w: 0.085 }, { y: high, w: 0.08 }], 5, { top: high, color, at: matrixOf(within(top, dx, dz)) });
      };
      // Coins on one side, the jars with the tokens on the other.
      for (let i = 0; i < 6; i++) heap(-1.3 + i * 0.27, 0.12 + 0.22 * (i % 2), 0.06 + 0.045 * ((i * 3 + k) % 4), shade(SILVER, 0.75 + 0.1 * (i % 3)));
      for (let i = 0; i < 3; i++) {
        wares.loft([{ y: 0, w: 0.12 }, { y: 0.2, w: 0.2 }, { y: 0.42, w: 0.13 }], 6, { top: 0.36, color: shade(CLAY, 0.85 + 0.12 * i), at: matrixOf(within(top, 0.62 + i * 0.42, 0.1 - 0.08 * i)) });
      }
    }
  });
}

/** 5. Standing Kohanim who may not serve inspect every ma'arachah log for worms (tola'as). Middos 2:5; Tamid 2:3 (fig, nut, oil-tree). */
function woodChamber(stage: Stage, { wood: at }: Plan, m: Matrix): void {
  if (!at) return;
  const id = 'har_wood_chamber';
  const places = at.built ? [-8, -1.5, 1.5, 8] : [-5.1, -1.7, 1.7, 5.1];
  const woods = [OIL_TREE, FIG, NUT, OIL_TREE].map((c) => shade(c, 1.7));
  const addInspector = (where: Place, idx: number): void => {
    const log = stage.slot('rod', woods[idx % woods.length]!);
    const seed = idx * 2.3;
    let [high, roll, tip] = [0, 0, 0];
    // Strictly standing Kohanim inspecting firewood at the table (never sitting in Azarah / sacred courts).
    stage.person(id, where, {
      face: idx % 3 === 1 ? 'elder' : 'man', dye: LINEN, sacred: true,
      act: (t) => {
        idle(t, seed);
        // He lifts a firewood log from the inspection table, holds it toward his eyes and turns it carefully for worms, then sets it back down.
        const c = euclideanModulo(t + seed * 2.1, 11);
        const up = during(c, 1, 9.4, 1.3);
        high = lerp(2.02, 2.52 + 0.05 * sin(t * 1.7 + seed), up);
        roll = t * 1.1 * up;
        tip = 0.16 * sin(t * 0.8 + seed) * up;
        const grip = 0.34 + 0.07 * sin(roll * 2);
        hands(-grip, high - 0.08 - tip * 0.4, 0.56, 0.34, high - 0.08 + tip * 0.4, 0.56);
        pose.nod += lerp(0.36, 0.16 + 0.08 * sin(t * 0.9 + seed), up);
        pose.twist += 0.28 * sin(t * 0.45 + seed) * up;
        pose.lean += lerp(0.11, 0.05, up);
      },
      then: () => {
        ends(-0.72, high - tip * 0.8, 0.66, 0.72, high + tip * 0.8, 0.66);
        rod(m('rod'), log, 0.125);
      },
    });
  };
  places.forEach((x, i) => addInspector(within(at, x, 0), i));

  // In Bayis Sheni, stage a fifth standing senior Kohen inspector beside an east-side firewood sorting table & clean ma'arachah log rack
  // (x = 155.4, z = -48.8, strictly inside NE Lishkas HaEtzim x ∈ [123.8, 162.2], north of dual-bay divider z = -44.5 & clear of built tables).
  const eastBench: Place | null = at.built ? { x: 155.4, y: at.y, z: -48.8, turn: EAST } : null;
  if (eastBench) addInspector(eastBench, 4);

  // One carries a bundle that was found clean to the Azarah and comes back without it.
  const errand = new Errand(at.way, 1.3);
  const bundle = range(5).map((i) => stage.slot('rod', woods[i % 4]!));
  const away = errand.arrival(1);
  stage.person(id, { x: 0, y: at.y, z: 0, turn: 0 }, {
    walks: true, dye: LINEN, sacred: true,
    act: (t) => {
      errand.at(t + 6);
      walk();
      const time = euclideanModulo(t + 6, errand.period);
      // In his arms from the third second of the first stop until the third second of the other one.
      load = smoothstep(time, 1.6, 2.6) * (1 - smoothstep(time, away + 1.8, away + 2.6));
      const bend = trip.halt === 0 ? during(trip.since, 0.8, 3, 0.9) : trip.halt === 1 ? during(trip.since, 1, 3.2, 0.9) : 0;
      right(-0.34, lerp(1.86, 1.15, bend), lerp(0.62, 0.8, bend), max(load, bend));
      left(0.34, lerp(1.86, 1.15, bend), lerp(0.62, 0.8, bend), max(load, bend));
      pose.lean += 0.2 * bend - 0.03 * load;
      pose.nod += 0.3 * bend;
    },
    then: () => {
      const rods = m('rod');
      for (let i = 0; i < bundle.length; i++) {
        const row = i > 2 ? 1 : 0;
        const y = (pose.ry + pose.ly) / 2 + 0.12 + row * 0.2;
        const z = 0.52 + (row ? (i - 3) * 0.23 + 0.11 : i * 0.22);
        // Too small to see, not gone, so that the matrix stays whole.
        const size = max(0.001, load);
        ends(-0.85 * size, y, z, 0.85 * size, y, z);
        rod(rods, bundle[i]!, 0.115 * size);
      }
    },
  });
  let load = 0;
  for (const x of places) stage.target(id, at, x, 0.1, 1.2, 2.6, 1.4, true);
  const clean = within({ ...at.way[0]!, turn: at.way[0]!.face! }, 0, 1.35);
  stage.target(id, clean, 0, 0, 1.6, 0.8, 0.8);
  if (!at.built) stage.target(id, at, 0, -4.4, 13, 2.2, 3.4);
  stage.draws.push(({ stone, wares }) => {
    const to = matrixOf(at);
    // Low cedar bearers & stacked clean-inspected ma'arachah logs ready for the Azarah carrier.
    for (const bx of [-0.62, 0.62]) {
      const a = within(clean, bx, -0.42);
      const b = within(clean, bx, 0.42);
      wares.log([a.x, at.y + 0.08, a.z], [b.x, at.y + 0.08, b.z], 0.08, shade(TABLE, 0.72));
    }
    for (let i = 0; i < 6; i++) {
      const [off, y] = i < 3 ? [(i - 1) * 0.27, 0.24] : i < 5 ? [(i - 3.5) * 0.27, 0.47] : [0, 0.69];
      const [a, b] = [within(clean, -0.82, off), within(clean, 0.82, off)];
      wares.log([a.x, at.y + y, a.z], [b.x, at.y + y, b.z], 0.13, shade([FIG, NUT, OIL_TREE][i % 3]!, 1.1));
    }
    if (eastBench) {
      // Dedicated east inspection table & neatly stacked clean firewood crib in front of the 5th standing inspector.
      desk(wares, eastBench, 0, 1.85, 3.6, 1.75, 1.82);
      const eTo = matrixOf(within(eastBench, 0, 1.85));
      for (let i = 0; i < 4; i++) {
        const tz = -0.52 + i * 0.34;
        wares.log([-1.25, 1.96, tz], [1.25, 1.96, tz], 0.13, shade([OIL_TREE, FIG, NUT, OIL_TREE][i]!, 1.15), 6, eTo);
      }
      // Cleanly stacked log crib on low cedar bearers beside the east inspection table (x = 157.4, z = -53.2, inside x <= 162.2).
      const cribTo = matrixOf({ x: 157.4, y: at.y, z: -53.2, turn: NORTH });
      for (let i = 0; i < 9; i++) {
        const row = i < 4 ? 0 : i < 7 ? 1 : 2;
        const along = (i - [0, 4, 7][row]!) * 0.56 + row * 0.28 - 0.84;
        const y = 0.27 + row * 0.48;
        wares.log([along, y, -1.35], [along, y, 1.35], 0.26, shade([FIG, NUT, OIL_TREE][row % 3]!, 0.95 + 0.2 * chance(i * 7)), 6, cribTo);
      }
      return;
    }
    // Non-Sheni eras without built tables: cedar wood-inspection table directly in front of standing Kohanim + 3 distinct firewood stacks.
    desk(wares, at, 0, 1.45, 12.2, 1.72, 1.78);
    const tTo = matrixOf(within(at, 0, 1.45));
    for (const tx of [-4.2, -1.4, 1.4, 4.2]) {
      wares.log([tx - 0.85, 1.90, -0.25], [tx + 0.85, 1.90, -0.18], 0.13, shade(FIG, 1.15), 6, tTo);
      wares.log([tx - 0.80, 1.90, 0.28], [tx + 0.80, 1.90, 0.24], 0.125, shade(NUT, 1.15), 6, tTo);
    }
    // Fig, nut and oil tree, each in its own stack.
    for (let pile = 0; pile < 3; pile++) {
      const color = [FIG, NUT, OIL_TREE][pile]!;
      for (let i = 0; i < 9; i++) {
        const row = i < 4 ? 0 : i < 7 ? 1 : 2;
        const along = (i - [0, 4, 7][row]!) * 0.66 + row * 0.33 + (pile - 1) * 4.6 - 1;
        const y = 0.31 + row * 0.55;
        const far = within(at, along, -6 - 0.2 * chance(i + pile * 9));
        const near = within(at, along + 0.04, -2.9 + 0.3 * chance(i * 3 + pile));
        wares.log([far.x, at.y + y, far.z], [near.x, at.y + y, near.z], 0.31, shade(color, 0.85 + 0.3 * chance(i * 5 + pile * 3)));
      }
    }
    chamberWalls(stone, to, 8.6, -7.6, 4.6);
  });
}

/**
 * Royal Stoa Shulchanim (Mishnah Shekalim 1:3): half-shekel moneychanger tables seated along the
 * central opus sectile nave of Herod's Royal Stoa (strictly outside the Soreg & Azarah — Level 2,
 * where sitting & weekday coin exchange are permitted), with brass balance scales (moznayim),
 * stacked Tyrian silver half-shekels, seated moneychangers, and standing pilgrims (barefoot on Har
 * HaBayis per Berachos 9:5; modest floor-length drapes + dark non-leather stockings on women).
 */
function royalStoaShulchanim(stage: Stage): void {
  const { southMid, southYaw } = HERODIAN_WALLS_AMOS;
  const yaw = southYaw + PI;
  const wallIn = 6.2;
  const inX = -sin(southYaw);
  const inZ = -cos(southYaw);
  const originX = southMid[0] + inX * wallIn;
  const originZ = southMid[1] + inZ * wallIn;
  const naveY = 0.4; // Royal Stoa opus sectile nave paving height (amos)
  const SILVER = linear(0xdce2e8);
  const CHEST = shade(TABLE, 0.68);
  // Six bustling weekday tables flanking the central nave promenade (d = 13.8 facing north, d = 21.2 facing south),
  // centered mid-bay between Corinthian columns (min column clearance > 7.4 amos; central aisle d ∈ [15.5, 19.5] stays open).
  const booths: readonly (readonly [u: number, d: number, faceNorth: boolean])[] = [
    [-117, 13.8, true],
    [-91, 21.2, false],
    [-65, 13.8, true],
    [-39, 21.2, false],
    [-13, 13.8, true],
    [13, 21.2, false],
  ];
  const stoaPlace = (u: number, d: number, faceNorth: boolean): Place => ({
    x: originX + u * cos(yaw) + d * sin(yaw),
    y: naveY,
    z: originZ - u * sin(yaw) + d * cos(yaw),
    turn: faceNorth ? yaw : yaw + PI,
  });

  booths.forEach(([u, d, faceNorth], idx) => {
    const tableAt = stoaPlace(u, d, faceNorth);
    const seed = 17.3 + idx * 4.1;
    // Seated moneychanger behind his Shulchan table (strictly outside Azarah — permitted!).
    const changerAt = within(tableAt, 0, -1.55, 0);
    stage.person('har_thirteen_shofaros', changerAt, {
      kind: 'seated',
      face: idx % 2 === 0 ? 'elder' : 'man',
      dye: DYES_SHENI[idx % DYES_SHENI.length]!,
      personaId: 'shulchani',
      act: (t) => {
        const cycle = euclideanModulo(t + seed, 9.5);
        const weigh = during(cycle, 1.0, 5.2, 0.8);
        const pass = during(cycle, 5.4, 8.6, 0.7);
        hands(
          lerp(-0.28, -0.36 + 0.08 * sin(t * 2.4 + seed), weigh) + 0.14 * pass,
          lerp(1.58, 1.88, weigh) + 0.16 * pass,
          lerp(0.62, 0.92, max(weigh, pass)),
          lerp(0.32, 0.22, weigh) - 0.06 * pass,
          lerp(1.56, 1.78, weigh),
          lerp(0.60, 0.84, max(weigh, pass)),
        );
        pose.nod += 0.22 * weigh + 0.12 * sin(t * 1.1 + seed);
        pose.twist += 0.14 * sin(t * 0.65 + seed);
      },
    });
    // Standing pilgrims exchanging coins for the Temple Tyrian silver half-shekel (barefoot on Har HaBayis).
    const pilgrimOffsets: readonly (readonly [lx: number, lz: number, isWoman: boolean])[] = [
      [-0.55, 1.72, idx % 3 === 1],
      [0.82, 1.88, idx % 2 === 1],
      ...(idx % 2 === 0 ? [[0.10, 3.15, false] as const] : []),
    ];
    pilgrimOffsets.forEach(([lx, lz, isWoman], pi) => {
      const pSeed = seed + (pi + 1) * 3.3;
      const pAt = within(tableAt, lx, lz, PI + (pi === 0 ? -0.18 : 0.16));
      stage.person('har_hakafah_pilgrims', pAt, {
        woman: isWoman,
        face: pi === 1 && !isWoman ? 'elder' : 'man',
        dye: isWoman
          ? DYES_WOMEN_SHENI[(idx + pi) % DYES_WOMEN_SHENI.length]!
          : DYES_SHENI[(idx * 3 + pi + 2) % DYES_SHENI.length]!,
        act: (t) => {
          idle(t, pSeed);
          if (pi === 0) {
            const give = during(euclideanModulo(t + seed, 9.5), 0.5, 4.4, 0.7);
            const take = during(euclideanModulo(t + seed, 9.5), 5.6, 8.8, 0.7);
            right(-0.24, lerp(1.72, 2.02, max(give, take)), lerp(0.54, 0.88, max(give, take)), max(give, take));
            left(0.28, lerp(1.66, 1.88, take), lerp(0.50, 0.76, take), take);
          } else {
            pose.nod += 0.08 * sin(t * 0.9 + pSeed);
          }
        },
      });
    });

    stage.target('har_thirteen_shofaros', tableAt, 0, 0, 3.8, 2.8, 2.6);
    stage.draws.push(({ stone, bronze, wares }) => {
      const to = matrixOf(tableAt);
      // Carved stone table legs + cedar moneychanger counter slab (indexed, FrontSide).
      for (const sx of [-1.25, 1.25]) stone.block(sx - 0.24, sx + 0.24, 0, 1.48, -0.62, 0.62, WHITE, to);
      wares.block(-1.72, 1.72, 1.48, 1.68, -0.74, 0.74, TABLE, to, true);
      // Moneychanger stool behind the table & lockable cedar strongbox beside him.
      wares.block(-0.46, 0.46, 0, 0.88, -1.96, -1.16, shade(TABLE, 0.82), to);
      wares.block(1.05, 1.92, 0, 0.76, -1.58, -0.84, CHEST, to);
      bronze.block(1.04, 1.93, 0.54, 0.62, -1.59, -0.83, WHITE, to);
      // Brass balance scale (moznayim): upright column, crossbeam, hanging twin weighing pans.
      bronze.log([-0.55, 1.68, 0.05], [-0.55, 2.84, 0.05], 0.055, WHITE, 6, to);
      bronze.log([-1.18, 2.74, 0.05], [0.08, 2.74, 0.05], 0.04, WHITE, 6, to);
      for (const px of [-1.14, 0.04]) {
        bronze.log([px, 2.74, 0.05], [px, 2.16, 0.05], 0.018, WHITE, 4, to);
        bronze.loft([{ y: 2.08, w: 0.22 }, { y: 2.16, w: 0.26 }], 8, { color: WHITE, top: 2.16, base: true, at: spot(px, 0, 0.05).premultiply(to) });
      }
      // Stacked Tyrian silver half-shekels (Machatzis HaShekel) on a brass coin tray.
      bronze.block(0.32, 1.32, 1.68, 1.74, -0.26, 0.32, WHITE, to);
      for (let s = 0; s < 5; s++) {
        const cx = 0.46 + s * 0.18;
        const cz = s % 2 === 0 ? 0.08 : -0.08;
        const h = 0.08 + ((s + idx) % 3) * 0.05;
        wares.loft([{ y: 1.74, w: 0.072 }, { y: 1.74 + h, w: 0.072 }], 8, {
          color: s % 2 === 0 ? SILVER : shade(SILVER, 0.88),
          top: 1.74 + h,
          at: spot(cx, 0, cz).premultiply(to),
        });
      }
    });
  });
}

/** Three sides of a chamber that is cut open at the height of a hand. Its door is to the south, or wherever +Z is. */
function chamberWalls(stone: Shape, to: THREE.Matrix4, half: number, back: number, front: number): void {
  stone.block(-half, half, 0, 1.7, back - 0.8, back, WHITE, to);
  for (const [a, b] of [[-half - 0.8, -half], [half, half + 0.8]] as const) stone.block(a, b, 0, 1.7, back - 0.8, front, WHITE, to);
}

/** Seconds from one time that a Nazir bends down to the fire until the next one. */
const CAST = 9;

/** 6. The Nezirim boil their peace offering and cast their hair below the pot. Middos 2:5, Nazir 6:8. */
function nazirChamber(stage: Stage, { nazir: at }: Plan, m: Matrix): void {
  if (!at) return;
  const id = 'har_nazir_chamber';
  const pots = (at.built ?? [[0, 0]]).map(([x, z]) => within(at, x, z));
  // Who stands at which pot, from which side, and what he does: he casts his hair, stirs, or waits.
  const men = at.built
    ? [[0, 0.5, 'cast'], [0, 2.6, 'stir'], [1, -0.4, 'cast'], [2, 3.4, 'wait']] as const
    : [[0, 0.75, 'cast'], [0, -0.85, 'cast'], [0, 2.3, 'stir'], [0, -2.2, 'wait']] as const;
  men.forEach(([pot, angle, what], i) => {
    // The pots of Bayis Sheni are wider.
    const away = what === 'wait' ? 2.9 : at.built && what === 'cast' ? 2.8 : 2.35;
    const centre = pots[pot]!;
    const home: Place = { x: centre.x + away * sin(angle), y: at.y, z: centre.z + away * cos(angle), turn: angle + PI };
    const held = what === 'wait' ? -1 : stage.slot('rod', what === 'stir' ? shade(CEDAR, 1.6) : shade(DARK_HAIR, 1.6));
    const then: Act | undefined = what === 'stir'
      ? () => {
        ends(pose.rx - 0.03, pose.ry + 0.42, pose.rz - 0.3, pose.rx + 0.1, 1.95, 1.62);
        rod(m('rod'), held, 0.045);
      }
      : what === 'cast' ? (t) => {
        // The lock of his hair goes from his hand into the fire.
        const c = euclideanModulo(t + i * 4.5, CAST);
        const fall = clamp(c - 4.2, 0, 0.58);
        const y = pose.ry - 2.2 * fall * fall;
        const size = fall === 0.58 ? 0.001 : max(0.001, smoothstep(c, 0, 0.8));
        ends(pose.rx, y + 0.04, pose.rz + 0.1 + fall * 0.9, pose.rx + 0.03, y + 0.04 - 0.55 * size * (1 - fall), pose.rz + 0.12 + fall * 0.9);
        rod(m('rod'), held, 0.055 * size);
      } : undefined;
    stage.person(id, home, {
      face: 'shorn', dye: dyesForEra(stage.era)[(i * 3 + 4) % DYES.length]!,
      act: (t) => {
        if (what === 'cast') {
          const c = euclideanModulo(t + i * 4.5, CAST);
          const bend = during(c, 1.5, 6.2, 1.5);
          hands(-0.3, 2.1, 0.5, 0.36, 1.85, 0.4);
          right(-0.16, 1.02, 1.12, bend);
          left(0.3, 1.42, 0.5, bend);
          pose.lean += 0.26 * bend;
          pose.nod += 0.15 + 0.35 * bend;
        } else if (what === 'stir') {
          const a = t * 1.15;
          hands(-0.2 + 0.2 * cos(a), 2.4, 0.86 + 0.16 * sin(a), 0.06 + 0.12 * cos(a), 2.15, 0.7 + 0.1 * sin(a));
          pose.lean += 0.08;
          pose.nod += 0.35;
          pose.side += 0.02 * cos(a);
        } else {
          idle(t, 4);
          hands(-0.12, 2.0, 0.42, 0.12, 1.94, 0.42);
          pose.nod += 0.16;
        }
      },
      then,
    });
  });

  pots.forEach((pot, n) => {
    stage.target(id, pot, 0, 0, 2.8, 2.8, 2.8);
    // Flames and embers below the pot.
    const fires = range(5).map(() => stage.slot('flame', WHITE));
    stage.acts.push((t) => {
      const flames = m('flame');
      // The first one is the bed of embers: wide, low and slow.
      upright(flames, fires[0]!, spotAt(pot.x, pot.y + 0.1, pot.z), 0, 5.4 + 0.25 * sin(t * 1.3 + n), 0.3 + 0.05 * sin(t * 2.1));
      for (let i = 1; i < fires.length; i++) {
        const a = i * 1.57 + n;
        flicker(flames, fires[i]!, spotAt(pot.x + 0.42 * cos(a), pot.y + 0.16, pot.z + 0.42 * sin(a)), t, i * 3.1 + n, 0.95);
      }
    });
    const puffs = range(at.built ? 3 : 7).map(() => stage.slot('steam', WHITE));
    stage.acts.push((t) => {
      const steam = m('steam');
      for (let i = 0; i < puffs.length; i++) {
        const u = euclideanModulo(t * 0.16 + i / puffs.length + n * 0.13, 1);
        const size = 0.95 * sin(PI * min(1, u * 1.02 + 0.02)) ** 0.7 * (0.55 + u * 0.8);
        upright(steam, puffs[i]!, spotAt(pot.x + 0.34 * sin(u * 5 + i * 2) * (0.4 + u), pot.y + 2.75 + u * 2.9, pot.z + 0.3 * cos(u * 4 + i * 3) * (0.4 + u)), t * 0.2 + i, max(0.02, size), max(0.02, size * 1.5));
      }
    });
  });
  if (at.built) return;
  stage.draws.push(({ stone, bronze, wares }) => {
    const to = matrixOf(at);
    // A low ring of stones, the pot on its chain, and the beam that carries it.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.3;
      stone.block(-0.42, 0.42, 0, 0.42 + 0.08 * (i % 3), -0.24, 0.24, WHITE, spot(at.x + 1.42 * sin(a + at.turn), at.y, at.z + 1.42 * cos(a + at.turn), a + at.turn));
    }
    bronze.loft([{ y: 0.98, w: 0.42 }, { y: 1.2, w: 0.88 }, { y: 1.75, w: 1.02 }, { y: 2.25, w: 0.82 }, { y: 2.4, w: 0.94 }], 9, { at: to, base: true });
    wares.loft([{ y: 2.24, w: 0.82 }], 9, { top: 2.24, color: linear(0x6d4a2c), at: to });
    for (const s of signs) {
      const post = within(at, s * 2.15, 0);
      wares.log([post.x, at.y, post.z], [post.x, at.y + 4.3, post.z], 0.11, shade(CEDAR, 0.8));
      const ear = within(at, s * 0.92, 0);
      const beam = within(at, s * 0.2, 0);
      wares.log([ear.x, at.y + 2.36, ear.z], [beam.x, at.y + 4.2, beam.z], 0.035, linear(0x6b4423), 3);
    }
    const [a, b] = [within(at, -2.4, 0), within(at, 2.4, 0)];
    wares.log([a.x, at.y + 4.3, a.z], [b.x, at.y + 4.3, b.z], 0.12, shade(CEDAR, 0.85));
    chamberWalls(stone, to, 6.2, -5.4, 3.6);
  });
}

/** A flame that leans and stretches. */
function flicker(m: Matrices, slot: number, p: Spot, t: number, seed: number, size: number): void {
  const high = size * (1 + 0.2 * sin(t * 9.1 + seed) + 0.12 * sin(t * 14.7 + seed * 2.3));
  const wide = size * (1 + 0.1 * sin(t * 11.3 + seed * 1.7));
  const o = slot * 16;
  column(m, o, wide, 0, 0);
  column(m, o + 4, high * 0.16 * sin(t * 5.3 + seed), high, high * 0.14 * cos(t * 4.6 + seed * 1.4));
  column(m, o + 8, 0, 0, wide);
  column(m, o + 12, p[0]!, p[1]!, p[2]!);
}

/** The rite of the Metzora, in seconds: when the Kohen is at the ear, at the thumb and at the great toe, and the whole round. */
const onEar = (t: number): number => during(euclideanModulo(t, 19), 2, 5.4, 1);
const onThumb = (t: number): number => during(euclideanModulo(t, 19), 7, 10.4, 1);
const onToe = (t: number): number => during(euclideanModulo(t, 19), 11.6, 17, 1.5);
/** How far the Metzora puts his right foot over the threshold. */
const OVER = 0.66;

/**
 * 7. The Metzora stands in the gate and puts his head, his right hand and his right foot inside. The Kohen gives of the
 * blood, and then of the oil that lies in his own left palm, on the ear, the thumb and the great toe.
 * Vayikra 14:14–18, Negaim 14:8–10.
 */
function metzora(stage: Stage, { threshold: at }: Plan): void {
  const id = 'har_metzora_nikanor';
  stage.person(id, { ...at }, {
    face: 'bare', dye: LINEN, sacred: true, lay: true, personaId: 'healed_metzora', size: 1, walks: true,
    act: (t) => {
      // While the Kohen is down at his foot, he draws back his head and his hand. Without a Kohen he only waits at the threshold.
      const back = stage.shown.kohanim ? onToe(t) : 0;
      const k = 0.8 + (stage.shown.kohanim ? 0.2 * max(onEar(t), onThumb(t)) : 0) - 0.55 * back;
      pose.lean += 0.17 * k;
      pose.nod += 0.16 * k + 0.3 * back;
      // His right ear is towards the Kohen.
      pose.twist += 0.5 * k * (1 - back);
      hands(-0.36, 1.95, 0.5, 0.2, 1.95, 0.4);
      right(-0.4, 2.0, 0.86, k * (1 - back));
      // A pace that stands still, with the right foot ahead.
      pose.go = 1; pose.reach = OVER;
    },
  });
  // He stands a little to the side, so that the ear is within his reach.
  // In Herod's court the inner paving is 0.02 above the gate threshold.
  const kohen = within(at, -0.35, at.inside, PI, stage.era === 'bayis_sheni' ? 0.02 : 0);
  stage.person(id, kohen, {
    dye: LINEN, sacred: true, size: 1,
    act: (t) => {
      // Without the Metzora he stands ready, with the oil in his palm.
      const [ear, thumb, toe] = stage.shown.others ? [onEar(t), onThumb(t), onToe(t)] : [0, 0, 0];
      // His left hand is open before him with the oil in it, and the fingers of the right one go down to it each time.
      hands(0.05, 1.98 + 0.04 * sin(t * 3.1), 0.54, 0.2, 1.96, 0.66);
      right(-0.22, 3.0, at.inside - 1.24, ear);
      right(-0.06, 2.0, at.inside - 1.7, thumb);
      // For the toe he goes down on his heels, and the palm stays level.
      right(-0.22, 0.1, at.inside - OVER - 0.46, toe);
      left(0.26, 0.82, 0.74, toe);
      pose.low = 0.54 * toe;
      pose.lean += 0.05 + 0.08 * (ear + thumb) + 0.37 * toe;
      pose.nod += 0.2 - 0.14 * ear + 0.3 * toe;
    },
  });
}

/** 8. Birds, loaves of thanksgiving, and the vessel of the Sotah at the gate. Kinnim 1:1, Sotah 1:5, 2:2. */
function offerings(stage: Stage, { offerings: { way, kohen }, sotah: at }: Plan, m: Matrix): void {
  const id = 'har_sotah_kinnim';
  // The Kohen at his table rubs the writing off into the water.
  const scroll = stage.slot('rod', shade(PARCHMENT, 1.5));
  stage.person(id, at, {
    dye: LINEN, sacred: true, size: 1,
    act: (t) => {
      const a = t * 1.5;
      hands(-0.2 + 0.1 * sin(a), 2.12 + 0.04 * cos(a * 2), 0.86, 0.22, 2.14 + 0.03 * sin(a), 0.84);
      pose.nod += 0.42 + 0.05 * sin(t * 0.6);
      pose.lean += 0.07;
    },
    then: () => {
      ends(pose.rx - 0.12, pose.ry + 0.04, pose.rz + 0.06, pose.lx + 0.12, pose.ly + 0.04, pose.lz + 0.06);
      rod(m('rod'), scroll, 0.07);
    },
  });
  stage.target(id, at, 0, 1.15, 2, 2.4, 1);
  stage.draws.push(({ wares }) => {
    desk(wares, at, 0, 1.2, 1.9, 0.95, 1.74, true);
    const top = within(at, 0, 1.12, 0, 1.75);
    wares.loft([{ y: 0, w: 0.13 }, { y: 0.16, w: 0.27 }, { y: 0.26, w: 0.28 }], 8, { top: 0.17, color: CLAY, at: matrixOf(top) });
    wares.loft([{ y: 0, w: 0.16 }, { y: 0.3, w: 0.24 }, { y: 0.56, w: 0.1 }, { y: 0.66, w: 0.14 }], 7, { color: shade(CLAY, 0.8), at: matrixOf(within(top, 0.68, 0.1)) });
  });

  // Four come one after another. The Kohen at the gate takes what they hold, turns, and has it brought in.
  const errand = new Errand(way, 1.3);
  const VISITORS = 4;
  const apart = errand.period / VISITORS;
  const gate = errand.arrival(1);
  const HANDOVER = 3;
  const takes = within(kohen, 0, 0);
  stage.person(id, kohen, {
    dye: LINEN, sacred: true,
    act: (t) => {
      // Seconds since the last one came to the gate.
      const since = euclideanModulo(t - gate, apart);
      const k = stage.shown.others ? during(since, 1.4, 6.8, 0.8) : 0;
      hands(-0.2, 1.96, 0.44, 0.2, 1.96, 0.44);
      right(-0.36, 1.9, 0.82, k);
      left(0.36, 1.9, 0.82, k);
      pose.nod += 0.12 + 0.14 * k;
      idle(t, 2);
    },
  });
  for (let n = 0; n < VISITORS; n++) {
    const loaves = n % 2 === 1;
    const layer = loaves ? 'basket' : 'cage';
    const slot = stage.slot(layer, WHITE);
    const shift = n * apart;
    let time = 0;
    stage.person(id, { x: 0, y: kohen.y, z: 0, turn: 0 }, {
      walks: true, woman: !loaves, dye: dyesForEra(stage.era)[(n * 4 + 3) % DYES.length]!, face: n === 2 ? 'elder' : 'man',
      act: (t) => {
        time = euclideanModulo(t + shift, errand.period);
        errand.at(time);
        walk();
        // Without a Kohen at the gate nobody takes it from him, and he keeps it in his hands.
        const since = stage.shown.kohanim ? time - gate : -1e3;
        const gives = during(since, 1.4, 4.2, 0.9);
        const holds = since < HANDOVER || time > errand.period - 1 ? 1 : 0;
        const arms = holds ? 1 : 1 - smoothstep(since, HANDOVER, HANDOVER + 0.9);
        right(-0.36, 1.86, lerp(0.56, 0.86, gives), arms);
        left(0.36, 1.86, lerp(0.56, 0.86, gives), arms);
        pose.nod += 0.2 * gives;
      },
      then: () => {
        const since = stage.shown.kohanim ? time - gate : -1e3;
        // With him from the start of his round, then with the Kohen, then inside.
        toMount(0, 1.96, (pose.rz + pose.lz) / 2 + 0.06);
        const k = smoothstep(since, HANDOVER - 0.9, HANDOVER + 0.3);
        const x = takes.x + sin(takes.turn) * 0.78;
        const z = takes.z + cos(takes.turn) * 0.78;
        const size = max(0.004, (stage.shown.kohanim ? smoothstep(time, 0.4, 1.4) : 1) * (1 - smoothstep(since, HANDOVER + 2.4, HANDOVER + 3.2)));
        upright(m(layer), slot, spotAt(lerp(out[0]!, x, k), lerp(out[1]!, takes.y + 1.96, k), lerp(out[2]!, z, k)), pose.yaw, size);
      },
    });
  }
}

/** 9. A sage expounds, and his disciples sit round him. Pesachim 26a. */
function torahCircles(stage: Stage, { circles }: Plan, m: Matrix): void {
  const id = 'har_torah_porticoes';
  const DISCIPLES = 9;
  circles.forEach((at, n) => {
    const seed = n * 4.3;
    const circleStyle = (n * 2) % 9;
    const pauseOf = (t: number): number => during(euclideanModulo(t + seed * 3, 23), 15, 21.5, 1.2);
    const sageScroll = stage.slot('scroll', WHITE);
    stage.person(id, at, {
      kind: 'seated', face: 'elder', elderMantle: true, groupStyle: circleStyle,
      personaId: n === 1 ? 'portico_scribe' : 'portico_sage',
      dye: mantlesForEra(stage.era)[n * 2]!, size: 1.02,
      act: (t) => {
        const asked = pauseOf(t);
        pose.twist += lerp(0.8 * sin(t * 0.33 + seed), 0.62, asked);
        speak(t, seed, 1 - asked, 1.95);
        left(0.2, 2.2, 0.34, asked);
        pose.nod += 0.12 * asked;
      },
      then: () => {
        if (!pose.hasProp) { hideSlot(m('scroll'), sageScroll); return; }
        toMount(0.22, 1.15, 0.56);
        upright(m('scroll'), sageScroll, out, pose.yaw + 1.2, 0.82);
      },
    });
    for (let i = 0; i < DISCIPLES; i++) {
      const angle = lerp(-1.75, 1.75, i / (DISCIPLES - 1));
      const home = within(at, 3.3 * sin(angle), 3.3 * cos(angle), angle + PI);
      const own = chance(i + n * 13);
      const asks = i === 6;
      const learns = own > 0.62;
      const hasScroll = i === 1 || i === 5;
      const dScroll = hasScroll ? stage.slot('scroll', WHITE) : -1;
      stage.person(id, home, {
        kind: 'grounded',
        arms: asks || hasScroll,
        face: i === 2 ? 'elder' : 'man',
        groupStyle: i < 5 ? circleStyle : (circleStyle + 3) % 9,
        personaId: asks ? 'portico_questioner' : 'portico_disciple',
        dye: dyesForEra(stage.era)[(i * 3 + n * 5) % DYES.length]!,
        act: (t) => {
          pose.lookTarget = [at.x * AMAH, (at.y + 2.35) * AMAH, at.z * AMAH];
          pose.lean += learns ? 0.085 * sin(t * 2.3 + own * 9) : 0.02 * sin(t * 0.6 + own * 7);
          pose.nod += 0.1 + 0.16 * max(0, sin(t * 1.5 + own * 30)) * max(0, sin(t * 0.27 + own * 12));
          pose.twist += 0.16 * sin(t * 0.4 + own * 15);
          pose.watch = asks ? 0 : 0.45;
          if (!asks) return;
          hands(-0.24, 0.72, 0.5, 0.24, 0.7, 0.5);
          const k = pauseOf(t);
          right(-0.42, 1.85 + 0.12 * sin(t * 2.2), 0.62, k);
          pose.lean += 0.08 * k;
        },
        then: hasScroll ? () => {
          toMount(-0.18, 0.92, 0.52);
          upright(m('scroll'), dScroll, out, pose.yaw + 0.4, 0.68);
        } : undefined,
      });
    }
    stage.draws.push(({ wares }) => wares.block(-0.5, 0.5, 0, 0.98, -0.46, 0.36, TABLE, matrixOf(at)));
  });
}

/** Where the Ish Har HaBayis is, for the guards who greet him. Set once for each frame. */
const captain = { x: 1e6, z: 1e6 };
/** Primary weekday-night sleeping Levite post index (Middos 1:2). East Gate pier [198.2, 0, -8.8] is 3.2 amos from the eastern patrol. */
const SLEEPY_POST = 0;
const SLEEPY_REACH = 4.4;
const SLEEPY_COOLDOWN_SEC = 25;

/** Pick SLEEPY_POST if the patrol passes within SLEEPY_REACH of it, else the closest Levite guard post (i < 21) to the round. */
function chooseSleepyPost(posts: readonly Post[], round: readonly Point[]): number {
  const distToRound = (px: number, pz: number): number => {
    let best = Infinity;
    for (let j = 0; j < round.length; j++) {
      const a = round[j]!;
      const b = round[(j + 1) % round.length]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const l2 = dx * dx + dz * dz;
      const u = l2 > 0 ? clamp(((px - a.x) * dx + (pz - a.z) * dz) / l2, 0, 1) : 0;
      const d = hypot(px - (a.x + u * dx), pz - (a.z + u * dz));
      if (d < best) best = d;
    }
    return best;
  };
  const first = posts[SLEEPY_POST];
  if (first && distToRound(first[0], first[2]) <= SLEEPY_REACH) return SLEEPY_POST;
  let chosen = SLEEPY_POST;
  let bestDist = Infinity;
  const limit = min(21, posts.length);
  for (let idx = 0; idx < limit; idx++) {
    const p = posts[idx]!;
    const d = distToRound(p[0], p[2]);
    if (d < bestDist) {
      bestDist = d;
      chosen = idx;
    }
  }
  return chosen;
}

const TORCH_GRIP = [-0.62, 2.15, 0.72] as const;

/** 10. The watch of twenty-four posts, and the round of the Ish Har HaBayis at night. Middos 1:1–2. */
function watch(
  stage: Stage,
  { posts, round, bridges = [] }: Plan,
  night: boolean,
  holyDay: boolean,
  m: Matrix,
  onStrike?: (worldPos: { x: number; y: number; z: number }) => void,
): void {
  const id = 'har_watch_24_posts';
  // In Bayis Sheni some posts are at the outer walls. The room round them is for the men themselves and for the two beside the captain.
  const at = new THREE.Vector3();
  const beat = new THREE.Box3();
  for (const [x, y, z] of posts) beat.expandByPoint(at.set(x, y, z));
  for (const { x, y, z } of round) beat.expandByPoint(at.set(x, y, z));
  stage.reach.union(beat.expandByScalar(8));
  const torches = night && !holyDay;
  // Track the sleeping Levite incident strictly on weekday nights (never on Shabbos/Yom Tov).
  const sleepyIdx = torches && posts.length > 0 ? chooseSleepyPost(posts, round) : -1;
  const sleepyPost = sleepyIdx >= 0 ? posts[sleepyIdx]! : null;
  const sleepyPostPos = sleepyPost ? { x: sleepyPost[0], y: sleepyPost[1], z: sleepyPost[2] } : { x: 1e6, y: 0, z: 1e6 };
  let lastStrikeT = -1e9;
  let strikePhase = 0;
  let sinceStrike = Infinity;
  if (night) {
    const points = round.flatMap((p, i): Point[] => {
      // The slab over the stream, where the round crosses it.
      const q = round[(i + 1) % round.length]!;
      if (p.x !== q.x || !bridges.some(([a, b]) => p.x > a && p.x < b) || (p.z - 3) * (q.z - 3) > 0) return [p];
      const s = Math.sign(q.z - p.z);
      const top = p.y + SLAB.top;
      return [p, { x: p.x, y: p.y, z: 3 - s * SLAB.foot }, { x: p.x, y: top, z: 3 - s * SLAB.deck, steps: 2 }, { x: p.x, y: top, z: 3 + s * SLAB.deck }, { x: p.x, y: p.y, z: 3 + s * SLAB.foot, steps: 2 }];
    });
    const course = new Course(points, true, 4);
    const PACE = 1.75;
    stage.acts.push((t) => {
      course.at(t * PACE);
      captain.x = trip.x;
      captain.z = trip.z;
      if (torches && sleepyPost) {
        // Reset cleanly if elapsed time jumps backward (e.g. loop/seek).
        if (t < lastStrikeT - 0.5) lastStrikeT = -1e9;
        const farToSleepy = hypot(captain.x - sleepyPostPos.x, captain.z - sleepyPostPos.z);
        if (farToSleepy <= SLEEPY_REACH && t - lastStrikeT >= SLEEPY_COOLDOWN_SEC) {
          lastStrikeT = t;
          onStrike?.({ x: sleepyPostPos.x * AMAH, y: sleepyPostPos.y * AMAH, z: sleepyPostPos.z * AMAH });
        }
        sinceStrike = lastStrikeT > -1e6 ? t - lastStrikeT : Infinity;
        strikePhase = sinceStrike >= 0 && sinceStrike < 8.0 ? clamp(sinceStrike / 1.8, 0, 1) : 0;
      } else {
        sinceStrike = Infinity;
        strikePhase = 0;
      }
    });
    // Two go before him with torches on weekdays only, and he follows with the staff with which he strikes a guard who sleeps. Middos 1:2.
    const PATROL = [[0, 0], [2.3, 0.8], [2.3, -0.8]] as const;
    // The two flames before him light the face and the front of the Ish Har HaBayis.
    const led: Fire | null = torches ? { own: false, seed: 5, power: 2.4, flames: new Float64Array(6) } : null;
    for (const [i, [ahead, off]] of PATROL.entries()) {
      const hasTorch = Boolean(i) && torches;
      const pole = !i || hasTorch ? stage.slot('rod', i ? shade(NUT, 0.78) : shade(NUT, 1.2)) : -1;
      const light = hasTorch ? torch(stage, m) : null;
      stage.person(id, { x: 0, y: 0, z: 0, turn: 0 }, {
        walks: true, face: i ? 'man' : 'elder', dye: i ? LEVI : linear(0x39507a), sacred: true, size: i ? 0.98 : 1.05,
        personaId: i === 0 ? 'ish_har_habayis' : 'watch_levi',
        fire: hasTorch ? ownFire(i * 5) : i ? null : led,
        act: (t) => {
          if (!i && led) {
            for (let k = 1; k < 3; k++) {
              course.at(t * PACE + PATROL[k]![0]);
              const c = cos(trip.yaw), n = sin(trip.yaw);
              const x = PATROL[k]![1] + (TORCH_GRIP[0] + FLAME_AT[0]) * 0.98;
              const z = (TORCH_GRIP[2] + FLAME_AT[2]) * 0.98;
              led.flames[k * 3 - 3] = trip.x + c * x + n * z;
              led.flames[k * 3 - 2] = trip.y + (TORCH_GRIP[1] + FLAME_AT[1]) * 0.98;
              led.flames[k * 3 - 1] = trip.z - n * x + c * z;
            }
          }
          const s = t * PACE + ahead;
          course.at(s);
          trip.go = 1; trip.steps = s / (PAIR * (0.5 / 0.56));
          pose.reach = 0.5;
          walk();
          pose.x += cos(trip.yaw) * off; pose.z -= sin(trip.yaw) * off;
          // He looks from post to post.
          if (!i) {
            pose.twist += 0.55 * sin(t * 0.6);
            if (torches && sleepyPost) {
              const farToSleepy = hypot(pose.x - sleepyPostPos.x, pose.z - sleepyPostPos.z);
              const hitActive = sinceStrike >= 0 && sinceStrike < 1.4;
              const kTurn = max(1 - smoothstep(farToSleepy, 3.6, SLEEPY_REACH), hitActive ? 1 - smoothstep(sinceStrike, 0.9, 1.4) : 0);
              if (kTurn > 0) {
                pose.yaw = turnTo(pose.yaw, atan2(sleepyPostPos.x - pose.x, sleepyPostPos.z - pose.z), kTurn * 0.92);
                pose.lean += 0.14 * kTurn;
              }
              if (hitActive) {
                // Crisp staff windup -> downward strike onto the sleeping guard's shoulder/cloak.
                const swing = sinceStrike < 0.28
                  ? lerp(0, -1, sinceStrike / 0.28)
                  : sinceStrike < 0.52
                    ? lerp(-1, 1, (sinceStrike - 0.28) / 0.24)
                    : lerp(1, 0, smoothstep(sinceStrike, 0.52, 1.4));
                if (swing < 0) {
                  const w = -swing;
                  right(lerp(-0.52, -0.56, w), lerp(2.0, 2.75, w), lerp(0.42, 0.35, w));
                } else {
                  right(lerp(-0.52, -0.34, swing), lerp(2.0, 1.66, swing), lerp(0.42, 0.86, swing));
                }
              } else {
                right(-0.52, 2.0, 0.42 + 0.12 * sin(trip.steps * TAU));
              }
            } else {
              right(-0.52, 2.0, 0.42 + 0.12 * sin(trip.steps * TAU));
            }
          } else if (hasTorch) {
            right(...TORCH_GRIP);
          }
        },
        then: !i || hasTorch ? (t) => {
          if (!i && !pose.hasProp) { hideSlot(m('rod'), pole); return; }
          if (light) holdTorch(m, pole, light, t, i * 5);
          else {
            const strikeDown = torches && sinceStrike >= 0 && sinceStrike < 1.4
              ? (sinceStrike < 0.28 ? 0 : sinceStrike < 0.52 ? (sinceStrike - 0.28) / 0.24 : 1 - smoothstep(sinceStrike, 0.52, 1.4))
              : 0;
            ends(
              pose.rx - 0.04,
              lerp(0.04, 1.12, strikeDown),
              pose.rz + lerp(0.12, 0.72, strikeDown),
              pose.rx,
              lerp(3.1, 2.62, strikeDown),
              pose.rz + lerp(0.02, 1.65, strikeDown),
            );
            rod(m('rod'), pole, 0.05);
          }
        } : undefined,
      });
    }
    if (bridges.length) stage.draws.push(({ stone }) => bridges.forEach(([a, b]) => slab(stone, a, b, 0)));
  }
  posts.forEach(([x, y, z, turn], i) => {
    const kohen = i >= 21;
    const isSleepy = torches && i === sleepyIdx;
    const seed = chance(i * 11 + 5) * 10;
    const pole = torches ? stage.slot('rod', shade(NUT, 0.78)) : -1;
    const light = torches ? torch(stage, m) : null;
    // Pooled garment-singe FX allocated ONLY for the sleeping Levite on weekday nights (zero extra draw calls / PointLights).
    const singeFlame = isSleepy ? stage.slot('flame', WHITE) : -1;
    const singeGlow = isSleepy ? stage.slot('glow', WHITE) : -1;
    const singeSmoke = isSleepy ? stage.slot('steam', shade(linear(0x887d72), 0.78)) : -1;
    stage.person(id, { x, y, z, turn }, {
      dye: kohen ? LINEN : shade(LEVI, 0.94 + 0.1 * chance(i)), sacred: true, face: (kohen ? i === 21 : i % 8 === 3) ? 'elder' : 'man',
      fire: torches ? ownFire(seed) : null,
      stoop: isSleepy ? 0 : undefined,
      act: (t) => {
        idle(t, seed);
        pose.side += 0.02 * sin(t * 0.23 + seed);
        if (night) {
          const far = long(captain.x - x, 0, captain.z - z);
          if (isSleepy) {
            const startled = sinceStrike >= 0 && sinceStrike < 1.8;
            const singeActive = sinceStrike >= 0 && sinceStrike < 8.0;
            const awakeAfter = !startled && (singeActive || (lastStrikeT > -1e6 && far < 16));
            if (startled) {
              // Jolted startled awake as the Ish Har HaBayis strikes him (Middos 1:2).
              const snap = clamp(sinceStrike / 0.18, 0, 1);
              const recover = smoothstep(sinceStrike, 1.15, 1.8);
              pose.yaw = turnTo(turn, atan2(captain.x - x, captain.z - z), snap * 0.92);
              pose.nod = lerp(lerp(0.68, -0.18, snap), 0.04, recover);
              pose.lean = lerp(lerp(0.075, -0.10, snap), 0, recover);
              hands(-0.88, 2.38 + 0.16 * sin(t * 16), 0.56, 0.88, 2.34 + 0.16 * cos(t * 16), 0.54);
            } else if (awakeAfter) {
              // Stands stiffly alert with both hands up until the officer completes his circuit.
              const kFace = 1 - smoothstep(far, 10, 16);
              pose.yaw = turnTo(turn, atan2(captain.x - x, captain.z - z), 0.85 * kFace);
              pose.nod = 0.04;
              pose.lean = 0;
              hands(-0.62, 2.48 + 0.06 * sin(t * 3.5), 0.72, 0.5, 2.48 + 0.06 * sin(t * 3.5), 0.56);
            } else {
              // Lean shears the whole instanced robe from its hem. Let the chin and shoulders droop instead.
              const drowse = sin(t * 1.1 + seed);
              pose.nod = 0.68 + 0.05 * drowse;
              pose.tilt = -0.08;
              pose.lean = 0.075 + 0.012 * drowse;
              pose.low = 0.025 + 0.005 * drowse;
              hands(-0.70, 1.34, 0.34, 0.38, 1.3, 0.26);
            }
            return;
          }
          if (torches) hands(...TORCH_GRIP, 0.3, 1.9, 0.36);
          else hands(-0.34, 1.96, 0.34, 0.12, 1.98, 0.4);
          // "Ish Har HaBayis, peace be upon you." A guard who did not say this was taken to be asleep.
          const k = 1 - smoothstep(far, 9, 15);
          if (k > 0) {
            pose.yaw = turnTo(turn, atan2(captain.x - x, captain.z - z), k * 0.9);
            left(0.42, 2.55 + 0.1 * sin(t * 4), 0.66, k);
            pose.nod += 0.16 * k;
          }
          return;
        }
        hands(-0.34, 1.96, 0.34, 0.12, 1.98, 0.4);
        // By day he shows people the way.
        const c = euclideanModulo(t + seed * 4, 19);
        const k = during(c, 2, 6, 1);
        left(1.02, 2.3 + 0.08 * sin(t * 1.8), 0.6, k);
        pose.twist += 0.6 * k;
        // Idle by day, and not pointing the way: he greets a visitor with his eyes. Never the sleeping Levite, who is a weekday night.
        pose.watch = isSleepy ? 0 : 1 - k;
      },
      then: light ? (t) => {
        holdTorch(m, pole, light, t, seed);
        if (!isSleepy) return;
        const singeAge = sinceStrike - 0.15;
        if (singeAge >= 0 && sinceStrike < 8.0 && strikePhase > 0) {
          // Brief singeing ember glow + small flame lick + rising smoke puff at lower hem of outer cloak (y ≈ 0.55..1.6+ amos).
          const flameLife = singeAge < 2.6 ? smoothstep(singeAge, 0, 0.12) * (1 - smoothstep(singeAge, 1.4, 2.6)) : 0;
          const glowLife = singeAge < 3.8 ? smoothstep(singeAge, 0, 0.18) * (1 - smoothstep(singeAge, 1.8, 3.8)) : 0;
          const smokeLife = singeAge < 6.2 ? smoothstep(singeAge, 0, 0.35) * (1 - smoothstep(singeAge, 3.4, 6.2)) : 0;
          const smokeDrift = clamp(singeAge / 6.2, 0, 1);
          toMount(0.22, 0.68 + 0.18 * sin(t * 8), 0.34);
          flicker(m('flame'), singeFlame, out, t, seed + 17.3, 0.72 * flameLife);
          toMount(0.18, 0.72, 0.32);
          upright(m('glow'), singeGlow, out, seed + t * 0.5, 2.8 * glowLife, 2.2 * glowLife);
          toMount(0.2 + 0.38 * sin(smokeDrift * 3.1 + seed), 0.78 + smokeDrift * 2.45, 0.32 + 0.25 * smokeDrift);
          const smokeSize = (0.55 + smokeDrift * 1.45) * smokeLife;
          upright(m('steam'), singeSmoke, out, pose.yaw + smokeDrift * 2.1, smokeSize, smokeSize * 1.25);
        } else {
          toMount(0, 0, 0);
          flicker(m('flame'), singeFlame, out, t, seed, 0);
          upright(m('glow'), singeGlow, out, 0, 0, 0);
          upright(m('steam'), singeSmoke, out, 0, 0, 0);
        }
      } : undefined,
    });
  });
}

interface Torch { readonly head: number; readonly flame: number; readonly glow: number; readonly cloak: number }
const torch = (stage: Stage, _m: Matrix): Torch => ({
  head: stage.slot('torchHead', WHITE),
  flame: stage.slot('flame', WHITE),
  glow: stage.slot('glow', WHITE),
  // Subtle warm lower-cloak bounce using existing soft NormalBlending steam puffs (zero extra PointLights/draw calls).
  cloak: stage.slot('steam', shade(linear(0xe89a48), 0.72)),
});

/** A torch in the right hand, its bronze sconce & charred rag head, organic multi-tongue flame, soft ground light pool, and subtle lower-cloak bounce. */
function holdTorch(m: Matrix, pole: number, { head, flame, glow, cloak }: Torch, t: number, seed: number): void {
  const { rx, ry, rz } = pose;
  ends(rx + 0.04, ry - 0.56, rz - 0.08, rx - 0.05, ry + 0.82, rz + 0.14);
  rod(m('rod'), pole, 0.036);
  toMount(rx - 0.05, ry + 0.78, rz + 0.13);
  upright(m('torchHead'), head, out, seed, 1, 1);
  toMount(rx - 0.05, ry + 0.96, rz + 0.13);
  flicker(m('flame'), flame, out, t, seed, 0.92);
  toMount(rx * 0.6, 0, rz);
  const jitter = 0.88 + 0.24 * (Math.abs(seed * 1.37) % 1);
  const size = 5.8 * jitter * (1 + 0.04 * sin(t * 7.1 + seed) + 0.03 * sin(t * 11.3 + seed * 2));
  // Clear the 0.12-amah Ritzpah trim across the entire feathered disc. The fire material also biases depth.
  out[1] = pose.y + 0.135;
  upright(m('glow'), glow, out, seed, size, 1);
  toMount(rx * 0.25, 1.15, rz * 0.25);
  const bounce = 1.24 * (1 + 0.05 * sin(t * 6.4 + seed));
  upright(m('steam'), cloak, out, pose.yaw + seed, bounce, bounce * 1.12);
}

// ---------------------------------------------------------------------------
// Firelight: what a torch gives to the one who carries it, and to the one who follows it
// ---------------------------------------------------------------------------

/** The flames that light one person. */
interface Fire {
  /** True for one who holds the torch in his own hand. */
  readonly own: boolean;
  readonly seed: number;
  readonly power: number;
  /** Where each flame is, in the space of the mount: x, y and z. */
  readonly flames: Spot;
}
/** The heart of the flame, from the hand that holds the torch. See `holdTorch`. */
const FLAME_AT = [-0.05, 1.14, 0.13] as const;
/** Colour of the light of burning oil and rags. */
const FIRE_COLOR = new THREE.Color(1, 0.47, 0.15);
/** Strength on a sculpted figure, and on one of instanced parts. The second has the warm `uNightBounce` already. */
const FIRE_ON_HERO = 3.6;
const FIRE_ON_PARTS = 0.4;
const ownFire = (seed: number): Fire => ({ own: true, seed, power: 1, flames: new Float64Array(3) });
/** The light grows and falls with the height of the flame, which `flicker` stretches at the same two rates. */
const flare = (t: number, seed: number): number => 1 + 0.09 * sin(t * 9.1 + seed) + 0.055 * sin(t * 14.7 + seed * 2.3);

/** How much light a small piece of cloth or skin gets: more when it faces the flame, and less with the distance. */
function firelightOn(flames: Spot, x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
  let light = 0;
  for (let i = 0; i < flames.length; i += 3) {
    const dx = flames[i]! - x;
    const dy = flames[i + 1]! - y;
    const dz = flames[i + 2]! - z;
    const far = dx * dx + dy * dy + dz * dz;
    // The flame is broad, so the light goes a little round the edge.
    const facing = ((nx * dx + ny * dy + nz * dz) / sqrt(far || 1) + 0.3) / 1.3;
    if (facing > 0) light += facing / (far + 0.6);
  }
  return light;
}

/**
 * Lays the light of the torches over the people who carry them. There is no lamp in it and no shader of its own: the
 * same shapes are drawn once more with a stock material that only adds light, and the light stands in the colours of
 * their vertices. WebGL2 and WebGPU therefore draw it alike, and by day it costs nothing.
 */
export function createFirelight(group: THREE.Group) {
  const over = { vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 } as const;
  /** An exported model has no light that is only added. This mark leaves these shapes out of it. */
  const overlay = (more: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial => {
    const material = new THREE.MeshBasicMaterial({ ...over, ...more });
    material.userData.tslFromShader = true;
    return material;
  };

  // --- People made of instanced parts: one mesh for all of them, written anew in each frame of the night ---
  const matt = overlay({ name: 'har-habayis-firelight' });
  let pos = new THREE.BufferAttribute(new Float32Array(0), 3);
  let col = new THREE.BufferAttribute(new Float32Array(0), 3);
  let idx = new THREE.BufferAttribute(new Uint32Array(0), 1);
  const shape = new THREE.BufferGeometry();
  const wear = (): void => {
    shape.setAttribute('position', pos);
    shape.setAttribute('color', col);
    shape.setIndex(idx);
  };
  // From the start: the WebGPU bridge meets this shape before the first night, and takes one without colours for white.
  wear();
  shape.setDrawRange(0, 0);
  shape.boundingBox = REACH.clone();
  shape.boundingSphere = REACH.getBoundingSphere(new THREE.Sphere());
  const mesh = new THREE.Mesh(shape, matt);
  mesh.name = 'har-habayis-firelight';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 1;
  mesh.raycast = () => undefined;
  group.add(mesh);
  let corners = 0;
  let indices = 0;
  const posRange = { start: 0, count: 0 };
  const colRange = { start: 0, count: 0 };
  const idxRange = { start: 0, count: 0 };
  const grown = (old: THREE.BufferAttribute, used: number, need: number): THREE.BufferAttribute => {
    const Numbers = old.array.constructor as Float32ArrayConstructor | Uint32ArrayConstructor;
    // Whole corners only: a length that `itemSize` does not divide would leave half a corner at the end.
    const array = new Numbers(Math.ceil((need * 1.5) / old.itemSize) * old.itemSize);
    array.set(old.array.slice(0, used));
    return new THREE.BufferAttribute(array, old.itemSize).setUsage(THREE.DynamicDrawUsage);
  };
  const makeRoom = (moreCorners: number, moreIndices: number): void => {
    if ((corners + moreCorners) * 3 > pos.array.length || indices + moreIndices > idx.array.length) {
      // Give the old buffers back before the geometry forgets them.
      shape.dispose();
      pos = grown(pos, corners * 3, (corners + moreCorners) * 3);
      col = grown(col, corners * 3, (corners + moreCorners) * 3);
      idx = grown(idx, indices, indices + moreIndices);
      wear();
    }
  };

  // --- Sculpted people: a second skin over each mesh of the rig. The light is worked out once for each shape and pose ---
  type Pose = 'high' | 'low' | 'led';
  interface Skin { readonly source: THREE.Mesh; readonly mesh: THREE.Mesh; readonly material: THREE.MeshBasicMaterial }
  const heroes = group.getObjectByName('har-habayis-near-heroes');
  const skins = new Map<THREE.Object3D, Map<THREE.Mesh, Skin>>();
  const litShapes = new Map<THREE.BufferGeometry, Partial<Record<Pose, THREE.BufferGeometry>>>();
  const inMount = new THREE.Matrix4();
  const bones: THREE.Matrix4[] = [];
  const own = new THREE.Matrix4();

  const litShape = (source: THREE.Mesh, flames: Spot): THREE.BufferGeometry => {
    const { geometry } = source;
    const { position, normal, color, skinIndex, skinWeight } = geometry.attributes as Record<string, THREE.BufferAttribute | undefined>;
    const rig = (source as THREE.SkinnedMesh).isSkinnedMesh ? source as THREE.SkinnedMesh : null;
    const n = position!.count;
    const light = new Float32Array(n * 3);
    const tinted = color && (source.material as THREE.MeshStandardMaterial).vertexColors;
    inMount.copy(group.matrixWorld).invert();
    if (rig) {
      rig.skeleton.bones.forEach((bone, i) => (bones[i] ??= new THREE.Matrix4())
        .multiplyMatrices(inMount, bone.matrixWorld).multiply(rig.skeleton.boneInverses[i]!).multiply(rig.bindMatrix));
    } else own.multiplyMatrices(inMount, source.matrixWorld);
    for (let v = 0; v < n; v++) {
      const px = position!.getX(v), py = position!.getY(v), pz = position!.getZ(v);
      const qx = normal!.getX(v), qy = normal!.getY(v), qz = normal!.getZ(v);
      let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0;
      for (let k = 0; k < (rig ? 4 : 1); k++) {
        const share = rig ? skinWeight!.getComponent(v, k) : 1;
        if (!share) continue;
        const m = (rig ? bones[skinIndex!.getComponent(v, k)]! : own).elements;
        x += share * (m[0]! * px + m[4]! * py + m[8]! * pz + m[12]!);
        y += share * (m[1]! * px + m[5]! * py + m[9]! * pz + m[13]!);
        z += share * (m[2]! * px + m[6]! * py + m[10]! * pz + m[14]!);
        nx += share * (m[0]! * qx + m[4]! * qy + m[8]! * qz);
        ny += share * (m[1]! * qx + m[5]! * qy + m[9]! * qz);
        nz += share * (m[2]! * qx + m[6]! * qy + m[10]! * qz);
      }
      const l = 1 / (long(nx, ny, nz) || 1);
      const lit = firelightOn(flames, x, y, z, nx * l, ny * l, nz * l);
      light[v * 3] = lit * (tinted ? color.getX(v) : 1);
      light[v * 3 + 1] = lit * (tinted ? color.getY(v) : 1);
      light[v * 3 + 2] = lit * (tinted ? color.getZ(v) : 1);
    }
    // It reads the corners, the bones and the faces of the shape that it covers. Only the light is its own.
    const g = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes)) if (/^(position|uv\d?|skinIndex|skinWeight)$/.test(name)) g.setAttribute(name, attribute);
    g.setAttribute('color', new THREE.BufferAttribute(light, 3));
    g.setIndex(geometry.index);
    if (geometry.morphAttributes.position) g.morphAttributes.position = geometry.morphAttributes.position;
    g.morphTargetsRelative = geometry.morphTargetsRelative;
    return g;
  };

  const skinOver = (source: THREE.Mesh, g: THREE.BufferGeometry): Skin => {
    const { side, alphaTest, alphaMap, map } = source.material as THREE.MeshStandardMaterial;
    const material = overlay({ name: 'har-habayis-firelight: near', side, alphaTest, alphaMap, map });
    const rig = source as THREE.SkinnedMesh;
    const twin = rig.isSkinnedMesh ? new THREE.SkinnedMesh(g, material) : new THREE.Mesh(g, material);
    if (twin instanceof THREE.SkinnedMesh) twin.bind(rig.skeleton, rig.bindMatrix);
    twin.morphTargetInfluences = source.morphTargetInfluences;
    twin.name = 'har-habayis-firelight: near';
    twin.frustumCulled = false;
    twin.renderOrder = 1;
    twin.raycast = () => undefined;
    twin.userData.firelight = true;
    source.add(twin);
    return { source, mesh: twin, material };
  };

  // What `cover` reads, so that a frame makes no closure.
  let root: THREE.Object3D;
  let flames: Spot;
  let stance: Pose = 'high';
  let strength = 0;
  let placed = false;
  const cover = (node: THREE.Object3D): void => {
    const source = node as THREE.Mesh;
    if (!source.isMesh || source.userData.firelight) return;
    const under = source.material as THREE.MeshStandardMaterial;
    if (!under.isMeshStandardMaterial || !source.geometry.attributes.normal) return;
    let kept = litShapes.get(source.geometry);
    if (!kept) litShapes.set(source.geometry, (kept = {}));
    if (!kept[stance] && !placed) {
      root.parent!.updateWorldMatrix(true, false);
      root.updateMatrixWorld(true);
      placed = true;
    }
    const g = (kept[stance] ??= litShape(source, flames));
    let worn = skins.get(root);
    if (!worn) skins.set(root, (worn = new Map()));
    let skin = worn.get(source);
    if (!skin) worn.set(source, (skin = skinOver(source, g)));
    skin.mesh.geometry = g;
    skin.mesh.visible = true;
    if (skin.material.map !== under.map) {
      skin.material.map = under.map;
      skin.material.needsUpdate = true;
    }
    skin.material.color.copy(under.color).multiply(FIRE_COLOR).multiplyScalar(strength);
  };

  const drop = (skin: Skin): void => {
    skin.mesh.removeFromParent();
    skin.material.dispose();
  };
  const takeOff = (worn: Map<THREE.Mesh, Skin>): void => {
    for (const skin of worn.values()) drop(skin);
  };
  const isPartOf = (node: THREE.Object3D, whole: THREE.Object3D): boolean => {
    for (let o: THREE.Object3D | null = node; o; o = o.parent) if (o === whole) return true;
    return false;
  };
  /** Take every second skin off, and forget the light of every shape. For another quality, whose people have other shapes. */
  const reset = (): void => {
    for (const worn of skins.values()) takeOff(worn);
    skins.clear();
    for (const kept of litShapes.values()) {
      for (const g of Object.values(kept)) {
        // The buffers of the shape below are not ours to free.
        for (const name of Object.keys(g.attributes)) if (name !== 'color') g.deleteAttribute(name);
        g.setIndex(null);
        g.morphAttributes = {};
        g.dispose();
      }
    }
    litShapes.clear();
  };

  let time = 0;
  return {
    reset,
    begin(t: number): void {
      time = t;
      corners = indices = 0;
      for (const [one, worn] of skins) {
        if (one.parent) {
          for (const [source, skin] of worn) {
            skin.mesh.visible = false;
            // A figure gets another hat, beard or staff with each new person. What it no longer wears gives its light back.
            if (!isPartOf(source, one)) {
              drop(skin);
              worn.delete(source);
            }
          }
        } else {
          takeOff(worn);
          skins.delete(one);
        }
      }
    },
    /** Light the sculpted figure that stands for this person now. */
    hero(personKey: string, fire: Fire, high: boolean): void {
      for (const one of heroes?.children ?? []) {
        if (!one.visible || one.userData.personKey !== personKey) continue;
        root = one;
        flames = fire.flames;
        stance = fire.own ? (high ? 'high' : 'low') : 'led';
        strength = FIRE_ON_HERO * fire.power * flare(time, fire.seed);
        placed = false;
        one.traverse(cover);
      }
    },
    /** Light one instanced part, just after its matrix has been set. */
    part(geometry: THREE.BufferGeometry, matrices: Matrices, slot: number, tint: THREE.InstancedBufferAttribute | null, fire: Fire): void {
      const { position, normal, color, aDye, aTrimMask, aHairMask, aAltColor } = geometry.attributes as Record<string, THREE.BufferAttribute | undefined>;
      const { index } = geometry;
      if (!position || !normal || !color || !index) return;
      const n = position.count;
      makeRoom(n, index.count);
      const at = pos.array, light = col.array, faces = idx.array;
      const p = position.array, q = normal.array, c = color.array;
      const o = slot * 16;
      const ax = matrices[o]!, ay = matrices[o + 1]!, az = matrices[o + 2]!;
      const bx = matrices[o + 4]!, by = matrices[o + 5]!, bz = matrices[o + 6]!;
      const cx = matrices[o + 8]!, cy = matrices[o + 9]!, cz = matrices[o + 10]!;
      const tx = matrices[o + 12]!, ty = matrices[o + 13]!, tz = matrices[o + 14]!;
      const sa = 1 / (ax * ax + ay * ay + az * az || 1), sb = 1 / (bx * bx + by * by + bz * bz || 1), sc = 1 / (cx * cx + cy * cy + cz * cz || 1);
      const strong = FIRE_ON_PARTS * fire.power * flare(time, fire.seed);
      const first = corners;
      for (let v = 0; v < n; v++) {
        const k = v * 3;
        const w = (first + v) * 3;
        const x = ax * p[k]! + bx * p[k + 1]! + cx * p[k + 2]! + tx;
        const y = ay * p[k]! + by * p[k + 1]! + cy * p[k + 2]! + ty;
        const z = az * p[k]! + bz * p[k + 1]! + cz * p[k + 2]! + tz;
        at[w] = x; at[w + 1] = y; at[w + 2] = z;
        const u = q[k]! * sa, r = q[k + 1]! * sb, s = q[k + 2]! * sc;
        const nx = ax * u + bx * r + cx * s, ny = ay * u + by * r + cy * s, nz = az * u + bz * r + cz * s;
        const l = 1 / (long(nx, ny, nz) || 1);
        const lit = strong * firelightOn(fire.flames, x, y, z, nx * l, ny * l, nz * l);
        const dyed = tint && aDye ? aDye.array[v]! : 0;
        // Every shape has both masks. Clothes use the one for the trim, and heads the one for the hair and the beard.
        const trim = aAltColor ? max(aTrimMask ? aTrimMask.array[v]! : 0, aHairMask ? aHairMask.array[v]! : 0) : 0;
        for (let i = 0; i < 3; i++) {
          const cloth = 1 + ((dyed ? tint!.array[slot * 3 + i]! : 1) - 1) * dyed;
          const dye = trim ? cloth + (aAltColor!.array[slot * 3 + i]! - cloth) * trim : cloth;
          light[w + i] = lit * c[v * color.itemSize + i]! * dye * (i === 0 ? FIRE_COLOR.r : i === 1 ? FIRE_COLOR.g : FIRE_COLOR.b);
        }
      }
      corners += n;
      // Faces that no light reaches are left out.
      for (let i = 0; i < index.count; i += 3) {
        const a = first + index.array[i]!, b = first + index.array[i + 1]!, d = first + index.array[i + 2]!;
        if (light[a * 3]! + light[b * 3]! + light[d * 3]! < 0.004) continue;
        faces[indices++] = a; faces[indices++] = b; faces[indices++] = d;
      }
    },
    end(): void {
      mesh.visible = indices > 0;
      if (!indices) return;
      shape.setDrawRange(0, indices);
      posRange.count = colRange.count = corners * 3;
      idxRange.count = indices;
      for (const [attribute, range] of [[pos, posRange], [col, colRange], [idx, idxRange]] as const) {
        attribute.clearUpdateRanges();
        attribute.updateRanges.push(range);
        attribute.needsUpdate = true;
      }
    },
    dispose(): void {
      reset();
      shape.dispose();
      matt.dispose();
    },
  };
}

/** Three live multi-stage traversing stories across Har HaBayis (Sanhedrin 11:2, Shekalim 6:5/Kinnim 1:1, Middos 5:4). */
function addDailyStoryArcs(
  stage: Stage,
  plan: Plan,
  era: TempleEraId,
  night: boolean,
  holyDay: boolean,
  ezrasNashim: boolean,
  m: Matrix,
): void {
  if (night) return;
  const isThird = era === 'bayis_shlishi';
  const isSheni = era === 'bayis_sheni' || era === 'bayis_sheni_ezra';
  if (!isThird && !isSheni) return;

  // 1. arc_halachic_ascent (Sanhedrin 11:2): town judge walks from outer gate court -> Azarah court -> Lishkas HaGazis.
  if (!holyDay && plan.courts && plan.courts.length >= 2 && plan.sanhedrin) {
    const ascentWay: readonly Stop[] = isThird && ezrasNashim
      ? [
        thirdCourt(196, -28, { stay: 6, face: EAST }),
        // In through the east gate to the court of the Azarah in the northern bay, and out again.
        thirdCourt(196, -3), nashimCourt(180, -3), nashimCourt(160, -3), nashimCourt(148, -20),
        nashimCourt(143, -46.4, { stay: 6, face: NORTH }),
        nashimCourt(148, -20), nashimCourt(160, -3), nashimCourt(180, -3), thirdCourt(196, -3),
        thirdCourt(196, -74),
        thirdCourt(62, -74),
        thirdCourt(62, 66),
        thirdCourt(48, 66, { stay: 7, face: WEST }),
        thirdCourt(62, 66),
        thirdCourt(62, -74),
        thirdCourt(196, -74),
      ]
      : isThird
        ? [
          thirdCourt(197, -28, { stay: 6, face: EAST }),
          thirdCourt(160, -31),
          thirdCourt(114, -31, { stay: 6, face: WEST }),
          thirdCourt(108, 62),
          thirdCourt(52, 66, { stay: 7, face: WEST }),
          thirdCourt(108, 62),
          thirdCourt(108, -31),
          thirdCourt(160, -31),
        ]
        : era === 'bayis_sheni'
          ? [
            level(0.035)(204, -22, { stay: 6, face: EAST }),
            level(0.035)(182, -22),
            level(0.05)(172, 0),
            SHENI_NASHIM(166, 0, { steps: 12 }),
            SHENI_NASHIM(66, 16, { stay: 6, face: WEST }),
            SHENI_NASHIM(66, 56, { stay: 7, face: WEST }),
            SHENI_NASHIM(166, 0),
            level(0.05)(172, 0, { steps: 12 }),
            level(0.035)(182, -22),
          ]
          : [
            level(0.04)(212, -22, { stay: 6, face: EAST }),
            level(0.05)(190, -22),
            SHENI_NASHIM(140, -20),
            SHENI_NASHIM(84, -28, { stay: 6, face: WEST }),
            SHENI_NASHIM(76, 30, { stay: 7, face: SOUTH }),
            SHENI_NASHIM(140, -20),
            level(0.05)(190, -22),
          ];
    const judgeErrand = new Errand(ascentWay, 1.25);
    const judgeScroll = stage.slot('scroll', WHITE);
    let jPerson: Person | null = null;
    jPerson = stage.person('har_courts_23', { x: ascentWay[0]!.x, y: ascentWay[0]!.y, z: ascentWay[0]!.z, turn: EAST }, {
      walks: true,
      face: 'elder',
      elderMantle: true,
      groupStyle: 4,
      personKey: 'persona:arc_ascending_judge:0',
      personaId: 'arc_ascending_judge',
      act: (t) => {
        const tm = euclideanModulo(t, judgeErrand.period);
        judgeErrand.at(tm);
        walk();
        if (jPerson) {
          const t1 = judgeOrStopTime(judgeErrand, 1);
          const t2 = judgeOrStopTime(judgeErrand, 2);
          jPerson.phaseKey = tm < 6.5 ? 'court_gate'
            : tm < t1 ? 'walking_azarah'
              : tm < t1 + 6.5 ? 'court_azarah'
                : tm < t2 ? 'walking_gazis'
                  : tm < t2 + 7.5 ? 'presenting_sanhedrin'
                    : 'walking_azarah';
        }
        right(-0.22, 1.96, 0.44);
        left(0.18, 2.04, 0.48);
      },
      then: () => {
        toMount(0.18, 2.06, 0.56);
        upright(m('scroll'), judgeScroll, out, pose.yaw + 0.5, 0.85);
      },
    });
  }

  // 2. arc_pilgrim_errand (Shekalim 6:5, Kinnim 1:1, Pesachim 26a): Shofaros -> Azarah approach -> Torah circle.
  if (!holyDay && plan.chests && plan.circles.length > 0) {
    const errandWay: readonly Stop[] = isThird && ezrasNashim
      ? [
        nashimCourt(160, -24, { stay: 6, face: EAST }),
        nashimCourt(150, -24),
        nashimCourt(124, -10, { stay: 5, face: WEST }),
        // Round the tables of the money changers and out through the middle of the northern half of the east gate.
        nashimCourt(148, -10),
        nashimCourt(160, -3),
        nashimCourt(180, -3),
        level(0.1)(204, -3),
        level(0.1)(204, -100, { stay: 8, face: EAST }),
        level(0.1)(204, -3),
        nashimCourt(180, -3),
        nashimCourt(160, -3),
      ]
      : isThird
        ? [
          thirdCourt(156, -34, { stay: 6, face: NORTH }),
          thirdCourt(118, -14, { stay: 5, face: WEST }),
          thirdCourt(196, -14),
          thirdCourt(206, -98, { stay: 8, face: EAST }),
          thirdCourt(196, -14),
        ]
        : [
          SHENI_NASHIM(96, -46, { stay: 6, face: NORTH }),
          SHENI_NASHIM(104, -8, { stay: 5, face: WEST }),
          SHENI_NASHIM(140, -10),
          SHENI_NASHIM(138, 12, { stay: 8, face: SOUTH }),
          SHENI_NASHIM(138, -32),
        ];
    const pErrand = new Errand(errandWay, 1.3);
    const pBasket = stage.slot('basket', WHITE);
    let ePerson: Person | null = null;
    ePerson = stage.person('har_thirteen_shofaros', { x: errandWay[0]!.x, y: errandWay[0]!.y, z: errandWay[0]!.z, turn: NORTH }, {
      walks: true,
      groupStyle: 1,
      personKey: 'persona:arc_pilgrim_errand:0',
      personaId: 'arc_pilgrim_errand',
      act: (t) => {
        const tm = euclideanModulo(t, pErrand.period);
        pErrand.at(tm);
        walk();
        if (ePerson) {
          const azT = judgeOrStopTime(pErrand, 1);
          const torT = judgeOrStopTime(pErrand, 2);
          ePerson.phaseKey = tm < 6.5 ? 'at_shofaros'
            : tm < azT ? 'carrying_offering'
              : tm < azT + 5.5 ? 'at_azarah_steps'
                : tm >= torT && tm < torT + 8.5 ? 'studying_portico'
                  : 'carrying_offering';
        }
        right(-0.34, 1.88, 0.62);
        left(0.34, 1.88, 0.62);
      },
      then: () => {
        toMount(0, 1.94, 0.68);
        upright(m('basket'), pBasket, out, pose.yaw, 0.9);
      },
    });
  }

  // 3. arc_lineage_joy (Middos 5:4): Newly confirmed Kohen in white linen + two rejoicing brothers.
  if (plan.sanhedrin) {
    const joyWay: readonly Stop[] = isThird && ezrasNashim
      ? [
        thirdCourt(48, 72, { stay: 5, face: SOUTH }),
        thirdCourt(62, 72, { stay: 6, face: EAST }),
        thirdCourt(86, 20),
        thirdCourt(96, 12, { stay: 5, face: WEST }),
        thirdCourt(86, 20),
        thirdCourt(62, 72),
      ]
      : isThird
        ? [
          thirdCourt(48, 66, { stay: 5, face: SOUTH }),
          thirdCourt(68, 66, { stay: 6, face: EAST }),
          thirdCourt(94, 18),
          thirdCourt(96, 8, { stay: 5, face: WEST }),
          thirdCourt(94, 18),
          thirdCourt(68, 66),
        ]
        : [
          SHENI_NASHIM(62, 34, { stay: 5, face: SOUTH }),
          SHENI_NASHIM(76, 30, { stay: 6, face: EAST }),
          SHENI_NASHIM(52, 8, { stay: 5, face: WEST }),
          SHENI_NASHIM(76, 30),
        ];
    const jErrand = new Errand(joyWay, 1.2);
    for (let k = 0; k < 3; k++) {
      const isCenter = k === 0;
      const sideOff = k === 0 ? 0 : k === 1 ? 1.15 : -1.15;
      let kPerson: Person | null = null;
      kPerson = stage.person('har_sanhedrin_71', { x: joyWay[0]!.x, y: joyWay[0]!.y, z: joyWay[0]!.z, turn: EAST }, {
        walks: true,
        sacred: true,
        dye: LINEN,
        personKey: isCenter ? 'persona:arc_lineage_kohen:0' : `persona:arc_lineage_friend:${k}`,
        personaId: isCenter ? 'arc_lineage_kohen' : 'arc_lineage_friend',
        act: (t) => {
          const tm = euclideanModulo(t, jErrand.period);
          jErrand.at(tm);
          walk();
          pose.x += cos(trip.yaw) * sideOff;
          pose.z -= sin(trip.yaw) * sideOff;
          const phase = tm < 5.5 ? 'exiting_gazis' : tm < 18 ? 'rejoicing' : 'entering_service';
          if (kPerson) kPerson.phaseKey = phase;
          if (phase === 'rejoicing') {
            pose.nod += 0.1 * sin(t * 2.6 + k);
            if (isCenter) {
              right(-0.32, 2.38 + 0.14 * sin(t * 3.1), 0.72);
              left(0.32, 2.38 + 0.14 * cos(t * 3.1), 0.72);
            } else {
              right(-0.28, 2.26 + 0.12 * sin(t * 2.8 + k), 0.65);
            }
          }
        },
      });
    }
  }
}

const judgeOrStopTime = (errand: Errand, idx: number): number => {
  try { return errand.arrival(idx); } catch { return 0; }
};

function makeStage(
  era: TempleEraId,
  night: boolean,
  holyDay: boolean,
  ezrasNashim: boolean,
  gazisInNorth: boolean,
  m: Matrix,
  hiddenStations: ReadonlySet<string>,
  shown: Readonly<PeopleShown>,
  onStrike?: (worldPos: { x: number; y: number; z: number }) => void,
): Stage {
  const stage = new Stage(era, shown);
  const plan = era === 'bayis_shlishi' && ezrasNashim ? THIRD_EZRAS_NASHIM : era === 'bayis_sheni' && gazisInNorth ? SHENI_RAMBAM : PLANS[era];
  const here = (id: HarHabayisStationId): boolean => {
    if (hiddenStations.has(id)) return false;
    const { eras, schedule, weekdayOnly } = HAR_HABAYIS_STATIONS.find((s) => s.id === id)!;
    return eras.includes(era) && (!night || schedule === 'always') && !(holyDay && weekdayOnly);
  };
  if (here('har_hakafah_pilgrims')) hakafah(stage, plan, m);
  if (here('har_sanhedrin_71')) sanhedrin(stage, plan);
  if (here('har_courts_23')) courts(stage, plan);
  if (here('har_thirteen_shofaros')) donations(stage, plan, m);
  if (here('har_wood_chamber')) woodChamber(stage, plan, m);
  if (here('har_nazir_chamber')) nazirChamber(stage, plan, m);
  if (here('har_metzora_nikanor')) metzora(stage, plan);
  if (here('har_sotah_kinnim')) offerings(stage, plan, m);
  if (here('har_torah_porticoes')) torahCircles(stage, plan, m);
  if (here('har_watch_24_posts')) watch(stage, plan, night, holyDay, m, onStrike);
  if (era === 'bayis_sheni' && !night && !holyDay) {
    // As far as the tables of the Royal Stoa.
    stage.reach.max.z = max(stage.reach.max.z, 500);
    if (!hiddenStations.has('har_thirteen_shofaros')) royalStoaShulchanim(stage);
  }
  addDailyStoryArcs(stage, plan, era, night, holyDay, ezrasNashim, m);
  return stage;
}

// ---------------------------------------------------------------------------
// The controller
// ---------------------------------------------------------------------------

/** The whole mount and the ground round it. Everything that moves stays within it. A stage that goes farther makes its own `reach` larger. */
const REACH = new THREE.Box3(new THREE.Vector3(-260, -6, -260), new THREE.Vector3(260, 40, 260));

function makeIdentityMatrices(count: number): THREE.InstancedBufferAttribute {
  const arr = new Float32Array(count * 16);
  for (let i = 0; i < count; i++) {
    const o = i * 16;
    arr[o] = 1;
    arr[o + 5] = 1;
    arr[o + 10] = 1;
    arr[o + 15] = 1;
  }
  const attr = new THREE.InstancedBufferAttribute(arr, 16);
  attr.setUsage(THREE.DynamicDrawUsage);
  return attr;
}

const GPU_FAR_ATTRIBUTES = ['position', 'normal', 'color', 'aPersonIndex', 'aPersonTint'] as const;

/** What the GPU path of a `FarBatch` holds. See `FarBatch.updateGpu`. */
interface FarBatchGpu {
  geo: THREE.BufferGeometry;
  /** A copy of the shared material with the transform patch of `gpuCrowdVat`. */
  material: THREE.MeshStandardMaterial;
  handle: GpuCrowdPatchHandle;
  xform: CrowdTransformBuffer;
  tint: CrowdTintBuffer;
  pos: Float32Array;
  nrm: Float32Array;
  col: Float32Array;
  /** `aPersonIndex`: for each vertex the slot of its instance in both textures. */
  id: Float32Array;
  /** `aPersonTint`: for each vertex its share of the instance colour (dye) and of the alternate colour (mask). */
  mix: Float32Array;
  idx: Uint32Array;
  vCap: number;
  iCap: number;
  /** For each source: the slots kept for it, how many were in use in the last frame, and its first slot. */
  reserved: Int32Array;
  used: Int32Array;
  first: Int32Array;
  /** For each source: for how many frames in a row it has used less than a third of its slots. */
  idle: Int32Array;
  /** For each source: a sphere around its geometry (x, y, z, radius). */
  sphere: Float32Array;
  layoutNow: unknown[];
  layoutPrev: unknown[];
  layoutLen: number;
  slots: number;
  indexCount: number;
  /** The box of the static geometry (min, then max) while `hasStatic`. */
  staticBox: Float32Array;
  hasStatic: boolean;
}

export function buildHarHabayisLife(materials: MaterialLibrary): HarHabayisLifeController {
  return drain(buildHarHabayisLifeSteps(materials));
}

/** The same crowd, built one part at a time. */
export function* buildHarHabayisLifeSteps(materials: MaterialLibrary): Steps<HarHabayisLifeController> {
  const group = new THREE.Group();
  group.name = 'har-habayis-life';
  group.scale.setScalar(AMAH);

  const layers = new Map<LayerName, THREE.InstancedMesh>();
  const matrices = new Map<LayerName, Matrices>();
  const capacities = new Map<LayerName, number>();
  const m: Matrix = (name) => matrices.get(name)!;
  let gazisInNorth = false;
  const hiddenStations = new Set<string>();
  /** Every stage reads this one, so that the same people come back with the same looks. */
  const shown: PeopleShown = { kohanim: true, others: true };
  let strikeListener: ((worldPos: { x: number; y: number; z: number }) => void) | null = null;
  let lastStrikeEmitMs = -Infinity;
  const emitStrike = (worldPos: { x: number; y: number; z: number }): void => {
    if (!strikeListener || !shown.kohanim) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - lastStrikeEmitMs < SLEEPY_COOLDOWN_SEC * 1000) return;
    lastStrikeEmitMs = nowMs;
    strikeListener(worldPos);
  };
  // Build stages lazily per (era, night, holyDay, reading of the plan, hiddenStations) instead of eagerly constructing all upfront.
  const stageKey = (id: TempleEraId, dark: boolean, holy: boolean, nashim: boolean): string =>
    `${id}:${dark}:${holy}:${(id === 'bayis_shlishi' && nashim) || (id === 'bayis_sheni' && gazisInNorth)}:${hiddenStations.size ? [...hiddenStations].sort().join(',') : ''}`;
  const stages = new Map<string, Stage>();
  const getStage = (id: TempleEraId, dark: boolean, holy: boolean, nashim: boolean): { key: string; stage: Stage } => {
    const key = stageKey(id, dark, holy, nashim);
    let built = stages.get(key);
    if (built) {
      // Refresh LRU recency.
      stages.delete(key);
      stages.set(key, built);
    } else {
      built = makeStage(id, dark, holy, nashim, gazisInNorth, m, hiddenStations, shown, emitStrike);
      stages.set(key, built);
    }
    return { key, stage: built };
  };
  const MAX_SAME_ERA_STAGES = 4;
  const evictInactiveStages = (activeKey: string): void => {
    for (const [k, s] of stages) {
      if (k === activeKey || s === stage) continue;
      if (s.era !== era) {
        s.dispose();
        stages.delete(k);
      }
    }
    while (stages.size > MAX_SAME_ERA_STAGES) {
      let oldest: string | null = null;
      for (const [k, s] of stages) {
        if (k !== activeKey && s !== stage) {
          oldest = k;
          break;
        }
      }
      if (!oldest) break;
      stages.get(oldest)!.dispose();
      stages.delete(oldest);
    }
  };

  let era: TempleEraId = 'bayis_shlishi';
  let currentModern = era === 'bayis_shlishi';
  const nearHeroPool = createNearHeroPool(group);
  yield;
  const firelight = createFirelight(group);
  let night = false;
  let holyDay = false;
  let ezrasNashim = false;
  let quality: QualityPreset = 'medium';
  /** False until `setQuality` has told the hero pool its tier. */
  let heroTierGiven = false;
  let nearPx = 24;
  let time = 0;
  let disposed = false;
  /** Set by `setGpuCrowd`. Off in Node, in exact capture and under WebGPU, where nobody sets it. */
  let gpuCrowdAllowed = false;
  let stage = getStage(era, night, holyDay, ezrasNashim).stage;

  const NEAR_PX_BY_QUALITY: Record<QualityPreset, number> = {
    ultra_low: 40,
    low: 30,
    medium: 24,
    high: 12,
    ultra: 4,
  };
  const BODY_HEAD_SHADOW_LAYERS: ReadonlySet<LayerName> = new Set<LayerName>([
    'robe', 'kapote', 'shirt', 'seated', 'grounded', 'sacredRobe', 'sacredSeated', 'womanDress', 'leg',
    'man', 'elder', 'flatHat', 'spodik', 'kippah', 'serugah', 'sacredHead', 'childHead',
    'womanVeil', 'womanSheitel', 'womanHat',
  ]);
  const ULTRA_EXTRA_SHADOW_LAYERS: ReadonlySet<LayerName> = new Set<LayerName>([
    'arm', 'sleeve',
  ]);

  // Lazily cache figure geometries across (part, detail='far'|'near'|'hi', modern vs ancient).
  // The sculpted 'hi' tier (20-22 sides, eyes/brows/ears/lapels/peyos) is built ONLY when High/Ultra is selected.
  const swappableSet = new Set<LayerName>(SWAPPABLE_PARTS);
  const figurePartSet = new Set<LayerName>([...FIGURE_PARTS, 'hand']);
  const partGeomCache = new Map<string, THREE.BufferGeometry>();
  const getPartGeom = (name: FigurePart | 'hand', detail: MeshDetail, modern: boolean): THREE.BufferGeometry => {
    const eraKey = swappableSet.has(name) ? (modern ? 'm' : 'a') : 'x';
    const key = `${name}:${detail}:${eraKey}`;
    let g = partGeomCache.get(key);
    if (!g) {
      g = layerShape(name, detail, swappableSet.has(name) ? modern : false);
      partGeomCache.set(key, g);
    }
    return g;
  };
  let currentHi = false;
  const takeBackShadowShapes: (() => void)[] = [];

  // --- The shared parts -------------------------------------------------------------------------
  const uNightBounce = { value: new THREE.Vector3(0, 0, 0) };
  const syncNightBounce = (): void => {
    if (!night) uNightBounce.value.set(0, 0, 0);
    else if (!holyDay) uNightBounce.value.set(0.52, 0.33, 0.15);
    else uNightBounce.value.set(0.20, 0.24, 0.32);
  };
  syncNightBounce();
  const own = makeMaterials(uNightBounce);
  yield;
  // Batched distant pedestrian cloth material: bakes `mix(1, instanceColor, aDye)` directly into vertex RGB
  // so WebGL2 and WebGPU both draw every distant cloth part in ONE native call with zero custom attributes.
  const farClothMat = new THREE.MeshStandardMaterial({
    name: 'har-habayis-far-cloth',
    vertexColors: true,
    roughness: 0.9,
    metalness: 0,
    side: THREE.FrontSide,
  });
  farClothMat.defines = { ...farClothMat.defines, TB_NO_POINT_LIGHTS: '' };
  farClothMat.onBeforeCompile = (shader) => {
    shader.uniforms.uNightBounce = uNightBounce;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uNightBounce;')
      .replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
        {
          float tbNdotV = saturate( dot( normal, normalize( vViewPosition ) ) );
          float tbRim = pow( 1.0 - tbNdotV, 2.9 );
          float tbLum = dot( diffuseColor.rgb, vec3( 0.299, 0.587, 0.114 ) );
          float tbFold = mix( 0.88, 1.0, smoothstep( 0.08, 0.50, tbLum ) );
          float tbSheenStr = mix( 0.30, 0.18, smoothstep( 0.08, 0.45, tbLum ) );
          vec3 tbTint = mix( vec3( 0.84, 0.86, 0.94 ), vec3( 0.96, 0.92, 0.84 ), smoothstep( 0.08, 0.45, tbLum ) );
          reflectedLight.directDiffuse *= tbFold;
          reflectedLight.indirectSpecular += tbTint * ( tbRim * tbSheenStr * 0.38 ) * mix( vec3( 0.48 ), max( diffuseColor.rgb, vec3( 0.22 ) ), 0.42 );
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uNightBounce;');
  };
  farClothMat.customProgramCacheKey = () => 'har-habayis-far-cloth';
  farClothMat.userData.tsl = { uNightBounce };
  const ball = REACH.getBoundingSphere(new THREE.Sphere());
  const configureLayerMesh = (mesh: THREE.InstancedMesh, name: LayerName, addToGroup = true): void => {
    mesh.boundingBox = REACH.clone();
    mesh.boundingSphere = ball.clone();
    mesh.castShadow = false;
    mesh.receiveShadow = MATERIAL_OF[name] !== 'patch' && MATERIAL_OF[name] !== 'fire' && MATERIAL_OF[name] !== 'steam';
    mesh.renderOrder = name === 'patch' || name === 'glow' ? 1 : name === 'flame' || name === 'steam' ? 6 : 0;
    // The pointer finds people by the blocks below. One mesh holds the people of all stations.
    mesh.raycast = () => undefined;
    if (addToGroup) group.add(mesh);
  };

  const MERGED_PROP_LAYERS: ReadonlySet<LayerName> = new Set<LayerName>(['rod', 'cage', 'basket', 'scroll', 'satchel']);

  const wrappedGeoms: THREE.BufferGeometry[] = [];
  const wrapWithAltColor = (base: THREE.BufferGeometry, attr: THREE.InstancedBufferAttribute): THREE.BufferGeometry => {
    const g = new THREE.BufferGeometry();
    for (const [k, v] of Object.entries(base.attributes)) g.setAttribute(k, v);
    if (base.index) g.setIndex(base.index);
    g.setAttribute('aAltColor', attr);
    if (base.boundingBox) g.boundingBox = base.boundingBox.clone();
    if (base.boundingSphere) g.boundingSphere = base.boundingSphere.clone();
    wrappedGeoms.push(g);
    return g;
  };
  const syncWrappedBase = (target: THREE.BufferGeometry, base: THREE.BufferGeometry): void => {
    const alt = target.getAttribute('aAltColor');
    for (const k of Object.keys(target.attributes)) {
      if (k !== 'aAltColor') target.deleteAttribute(k);
    }
    for (const [k, v] of Object.entries(base.attributes)) target.setAttribute(k, v);
    if (alt) target.setAttribute('aAltColor', alt);
    if (base.index) target.setIndex(base.index);
    else target.setIndex(null);
    target.boundingBox = base.boundingBox ? base.boundingBox.clone() : null;
    target.boundingSphere = base.boundingSphere ? base.boundingSphere.clone() : null;
  };
  const altAttrs = new Map<LayerName, THREE.InstancedBufferAttribute>();
  const farAltAttrs = new Map<LayerName, THREE.InstancedBufferAttribute>();
  const tinyAltAttrs = new Map<FigurePart, THREE.InstancedBufferAttribute>();

  for (const name of LAYERS) {
    const room = max(1, stage.countOf(name));
    capacities.set(name, room);
    const baseGeom = figurePartSet.has(name)
      ? getPartGeom(name as FigurePart | 'hand', currentHi ? 'hi' : 'near', currentModern)
      : layerShape(name, 'near', false);
    const leader = FOLLOWS[name];
    const usesAlt = MATERIAL_OF[name] === 'cloth' || MATERIAL_OF[name] === 'head';
    let altAttr: THREE.InstancedBufferAttribute | null = null;
    if (usesAlt) {
      altAttr = name === 'sleeve'
        ? altAttrs.get('arm')!
        : new THREE.InstancedBufferAttribute(new Float32Array(room * 3).fill(1), 3);
      altAttrs.set(name, altAttr);
    }
    const geom = altAttr ? wrapWithAltColor(baseGeom, altAttr) : baseGeom;
    const mesh = new THREE.InstancedMesh(geom, own[MATERIAL_OF[name]], room);
    mesh.name = `har-habayis: ${name}`;
    // These people walk. `StaticShadowCache` then draws them over the kept shadow of the walls, where before each step
    // counted as a change of the walls and the whole map was drawn again.
    mesh.userData.poseSource = 'har-habayis';
    if (leader) mesh.instanceMatrix = layers.get(leader)!.instanceMatrix;
    else {
      // The constructor makes unit matrices, and `column` leaves their fourth numbers as they are.
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      matrices.set(name, mesh.instanceMatrix.array as Matrices);
      // There from the start, because a colour that comes later would compile the material again.
      mesh.instanceColor = name === 'sleeve' ? layers.get('arm')!.instanceColor
        : new THREE.InstancedBufferAttribute(new Float32Array(room * 3).fill(1), 3);
    }
    configureLayerMesh(mesh, name, !MERGED_PROP_LAYERS.has(name));
    layers.set(name, mesh);
    // From the air 200 sculpted people were 380,000 of the 450,000 triangles in the sun map.
    if (BODY_HEAD_SHADOW_LAYERS.has(name)) {
      takeBackShadowShapes.push(lendFarShadowShape(mesh, () => getPartGeom(name as FigurePart, 'far', currentModern)));
    }
  }

  // Per-person two-tier LOD buckets: near uses 'near' (Low/Med) or sculpted 'hi' (High/Ultra),
  // far uses simplified geometry so close viewers near 1 person don't force 250 distant people to high detail.
  interface PartBucket {
    readonly name: FigurePart;
    readonly mesh: THREE.InstancedMesh;
    matrices: Matrices;
    sources: Int32Array;
    dirty: boolean;
    count: number;
    readonly range: { start: number; count: number };
  }
  interface PartPair {
    readonly name: FigurePart;
    readonly near: PartBucket;
    readonly far: PartBucket;
    readonly farGeomOwned: boolean;
  }

  yield;
  const farMeshes = new Map<LayerName, THREE.InstancedMesh>();
  const parts: PartPair[] = FIGURE_PARTS.map((name) => {
    const nearMesh = layers.get(name)!;
    const room = capacities.get(name)!;
    const farGeomOwned = name !== 'arm';
    const farBaseGeom = farGeomOwned ? getPartGeom(name, 'far', currentModern) : getPartGeom('arm', 'near', false);
    const usesAlt = MATERIAL_OF[name] === 'cloth' || MATERIAL_OF[name] === 'head';
    let farAlt: THREE.InstancedBufferAttribute | null = null;
    if (usesAlt) {
      farAlt = name === 'sleeve'
        ? farAltAttrs.get('arm')!
        : new THREE.InstancedBufferAttribute(new Float32Array(room * 3).fill(1), 3);
      farAltAttrs.set(name, farAlt);
    }
    const farGeom = farAlt ? wrapWithAltColor(farBaseGeom, farAlt) : farBaseGeom;
    const farMesh = new THREE.InstancedMesh(farGeom, own[MATERIAL_OF[name]], room);
    farMesh.name = `har-habayis-far: ${name}`;
    farMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    farMesh.instanceColor = name === 'sleeve'
      ? farMeshes.get('arm')!.instanceColor
      : new THREE.InstancedBufferAttribute(new Float32Array(room * 3).fill(1), 3);
    farMesh.count = 0;
    farMesh.visible = false;
    // Cloth, head & matte far parts are coalesced into `farClothBatch` / `farMatteBatch` (2 draws total instead of ~26).
    configureLayerMesh(farMesh, name, MATERIAL_OF[name] !== 'cloth' && MATERIAL_OF[name] !== 'head' && MATERIAL_OF[name] !== 'matte');
    farMeshes.set(name, farMesh);
    return {
      name,
      farGeomOwned,
      near: {
        name,
        mesh: nearMesh,
        matrices: nearMesh.instanceMatrix.array as Matrices,
        sources: new Int32Array(room).fill(-1),
        dirty: false,
        count: 0,
        range: { start: 0, count: 0 },
      },
      far: {
        name,
        mesh: farMesh,
        matrices: farMesh.instanceMatrix.array as Matrices,
        sources: new Int32Array(room).fill(-1),
        dirty: false,
        count: 0,
        range: { start: 0, count: 0 },
      },
    };
  });
  const partByName = Object.fromEntries(parts.map((part) => [part.name, part])) as Record<FigurePart, PartPair>;

  // Single batched radial foot contact AO disc InstancedMesh covering EVERY standing, seated & walking figure (0 extra draw calls per body kind).
  const aoSize = 64;
  const aoPx = new Uint8Array(aoSize * aoSize * 4);
  for (let y = 0; y < aoSize; y++) {
    const ny = (y + 0.5) / aoSize * 2 - 1;
    for (let x = 0; x < aoSize; x++) {
      const nx = (x + 0.5) / aoSize * 2 - 1;
      const d = min(1, hypot(nx, ny));
      const f = 1 - d * d;
      const o = (y * aoSize + x) * 4;
      aoPx[o] = 16; aoPx[o + 1] = 12; aoPx[o + 2] = 8;
      aoPx[o + 3] = Math.round(max(0, f * f) * 255);
    }
  }
  const contactShadowTex = typeof document !== 'undefined'
    ? (() => {
      const c = document.createElement('canvas');
      c.width = c.height = aoSize;
      c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(aoPx), aoSize, aoSize), 0, 0);
      return new THREE.CanvasTexture(c);
    })()
    : new THREE.DataTexture(aoPx, aoSize, aoSize, THREE.RGBAFormat);
  contactShadowTex.wrapS = contactShadowTex.wrapT = THREE.ClampToEdgeWrapping;
  contactShadowTex.needsUpdate = true;
  const contactShadowGeo = new THREE.PlaneGeometry(1.75, 1.75).rotateX(-PI / 2);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    name: 'har-habayis-contact-shadow',
    map: contactShadowTex,
    transparent: true,
    opacity: 0.30,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.FrontSide,
  });
  let contactShadowCap = max(1, stage.people.length);
  const contactShadows = new THREE.InstancedMesh(contactShadowGeo, contactShadowMat, contactShadowCap);
  contactShadows.name = 'har-habayis-contact-shadows';
  contactShadows.castShadow = false;
  contactShadows.receiveShadow = false;
  contactShadows.boundingBox = REACH.clone();
  contactShadows.boundingSphere = ball.clone();
  contactShadows.renderOrder = 1;
  contactShadows.raycast = () => undefined;
  contactShadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let aoMatrices = contactShadows.instanceMatrix.array as Matrices;
  let aoCount = 0;
  const aoRange = { start: 0, count: 0 };
  group.add(contactShadows);

  const followers: { name: LayerName; leaderName: LayerName; mesh: THREE.InstancedMesh; leader: THREE.InstancedMesh; isFar: boolean }[] = [];
  for (const name of ['hand', 'patch'] as const) {
    const leaderName = FOLLOWS[name]!;
    const nearMesh = layers.get(name)!;
    followers.push({ name, leaderName, mesh: nearMesh, leader: layers.get(leaderName)!, isFar: false });
    const farLeader = farMeshes.get(leaderName)!;
    const farFollower = new THREE.InstancedMesh(nearMesh.geometry, own[MATERIAL_OF[name]], capacities.get(name)!);
    farFollower.name = `har-habayis-far: ${name}`;
    farFollower.instanceMatrix = farLeader.instanceMatrix;
    farFollower.count = 0;
    farFollower.visible = false;
    configureLayerMesh(farFollower, name, MATERIAL_OF[name] !== 'cloth' && MATERIAL_OF[name] !== 'matte');
    farMeshes.set(name, farFollower);
    followers.push({ name, leaderName, mesh: farFollower, leader: farLeader, isFar: true });
  }

  /** How many times the numbers of an attribute have been changed. */
  const dataVersion = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): number =>
    (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute
      ? (a as THREE.InterleavedBufferAttribute).data.version
      : (a as THREE.BufferAttribute).version;

  // Zero-GC growable geometry batcher merging all far cloth layers (1 draw) and all far matte layers (1 draw).
  class FarBatch {
    readonly mesh: THREE.Mesh;
    private pos = new Float32Array(0);
    private nrm = new Float32Array(0);
    private col = new Float32Array(0);
    private idx = new Uint32Array(0);
    private posAttr = new THREE.BufferAttribute(this.pos, 3);
    private nrmAttr = new THREE.BufferAttribute(this.nrm, 3);
    private colAttr = new THREE.BufferAttribute(this.col, 3);
    private idxAttr = new THREE.BufferAttribute(this.idx, 1);
    private vCap = 0;
    private iCap = 0;
    private readonly posRange = { start: 0, count: 0 };
    private readonly colRange = { start: 0, count: 0 };
    private readonly idxRange = { start: 0, count: 0 };
    // What the last `update` merged: for each source its instance count and the arrays that it read. While this
    // matches, the index buffer already holds exactly what would be written, so it is neither rewritten nor uploaded.
    private layoutNow: unknown[] = [];
    private layoutPrev: unknown[] = [];
    private layoutLen = -1;
    // The instance colours and alternate colours that the vertex colours in `col` were made from. While the layout and
    // these match, the vertex colours are the same too, and they are neither rewritten nor uploaded.
    private tintSeen = new Float32Array(0);
    /** The geometry of the CPU path. `mesh.geometry` is this one, except while the GPU path draws. */
    private cpuGeo: THREE.BufferGeometry;
    /** The GPU path: made in the first live frame that may use it, and never made in Node, exact capture or WebGPU. */
    private gpu: FarBatchGpu | null = null;
    private gpuOn = false;

    constructor(name: string, private readonly material: THREE.Material, private readonly useDye: boolean) {
      this.posAttr.setUsage(THREE.DynamicDrawUsage);
      this.nrmAttr.setUsage(THREE.DynamicDrawUsage);
      this.colAttr.setUsage(THREE.DynamicDrawUsage);
      this.idxAttr.setUsage(THREE.DynamicDrawUsage);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', this.posAttr);
      geo.setAttribute('normal', this.nrmAttr);
      geo.setAttribute('color', this.colAttr);
      geo.setIndex(this.idxAttr);
      geo.setDrawRange(0, 0);
      this.cpuGeo = geo;
      this.mesh = new THREE.Mesh(geo, material);
      this.mesh.name = name;
      this.mesh.castShadow = false;
      this.mesh.receiveShadow = true;
      this.mesh.frustumCulled = false;
      this.mesh.raycast = () => undefined;
      this.mesh.visible = false;
      group.add(this.mesh);
    }

    /** True when new, empty buffers were made, so that everything must be written again. */
    private ensure(needV: number, needI: number): boolean {
      let rebuilt = false;
      if (needV > this.vCap || (needV * 3 < this.vCap && this.vCap > 4096)) {
        this.vCap = needV > this.vCap
          ? max(needV, Math.ceil(this.vCap * 1.5), 1024)
          : max(Math.ceil(needV * 1.25), 1024);
        this.pos = new Float32Array(this.vCap * 3);
        this.nrm = new Float32Array(this.vCap * 3);
        this.col = new Float32Array(this.vCap * 3);
        this.posAttr = new THREE.BufferAttribute(this.pos, 3);
        this.nrmAttr = new THREE.BufferAttribute(this.nrm, 3);
        this.colAttr = new THREE.BufferAttribute(this.col, 3);
        this.posAttr.setUsage(THREE.DynamicDrawUsage);
        this.nrmAttr.setUsage(THREE.DynamicDrawUsage);
        this.colAttr.setUsage(THREE.DynamicDrawUsage);
        rebuilt = true;
      }
      if (needI > this.iCap || (needI * 3 < this.iCap && this.iCap > 6144)) {
        this.iCap = needI > this.iCap
          ? max(needI, Math.ceil(this.iCap * 1.5), 2048)
          : max(Math.ceil(needI * 1.25), 2048);
        this.idx = new Uint32Array(this.iCap);
        this.idxAttr = new THREE.BufferAttribute(this.idx, 1);
        this.idxAttr.setUsage(THREE.DynamicDrawUsage);
        rebuilt = true;
      }
      if (rebuilt) {
        const nextGeo = new THREE.BufferGeometry();
        nextGeo.setAttribute('position', this.posAttr);
        nextGeo.setAttribute('normal', this.nrmAttr);
        nextGeo.setAttribute('color', this.colAttr);
        nextGeo.setIndex(this.idxAttr);
        nextGeo.setDrawRange(0, 0);
        this.mesh.geometry.dispose();
        this.mesh.geometry = nextGeo;
        this.cpuGeo = nextGeo;
      }
      return rebuilt;
    }

    /**
     * `gpu`: place the instances in the vertex shader (`updateGpu`). Without it every vertex is placed here, with the
     * same numbers in every run, which is what exact capture, export, WebGPU and Node get.
     */
    update(sources: readonly THREE.InstancedMesh[], staticGeo?: THREE.BufferGeometry | null, gpu = false): void {
      if (gpu) {
        this.updateGpu(sources, staticGeo);
        return;
      }
      if (this.gpuOn) {
        // Back to the CPU path: its own geometry and the shared material.
        this.gpuOn = false;
        this.mesh.geometry = this.cpuGeo;
        this.mesh.material = this.material;
      }
      let needV = 0;
      let needI = 0;
      let tints = 0;
      const layout = this.layoutNow;
      let n = 0;
      for (let s = 0; s < sources.length; s++) {
        const inst = sources[s]!;
        const count = inst.count;
        layout[n++] = count;
        if (!count) continue;
        const g = inst.geometry;
        const pv = g.getAttribute('position');
        layout[n++] = pv ? pv.array : null;
        if (!pv) continue;
        const nv = g.getAttribute('normal');
        const cv = g.getAttribute('color');
        const ix = g.index;
        const dye = g.getAttribute('aDye');
        const mask = g.getAttribute(this.useDye ? 'aTrimMask' : 'aHairMask');
        const alt = g.getAttribute('aAltColor');
        layout[n++] = pv.count;
        layout[n++] = nv ? nv.array : null;
        layout[n++] = cv ? cv.array : null;
        layout[n++] = cv ? cv.itemSize : 0;
        layout[n++] = cv ? dataVersion(cv) : 0;
        layout[n++] = ix ? ix.array : null;
        layout[n++] = ix ? ix.count : 0;
        layout[n++] = ix ? ix.version : 0;
        layout[n++] = dye ? dye.array : null;
        layout[n++] = dye ? dataVersion(dye) : 0;
        layout[n++] = mask ? mask.array : null;
        layout[n++] = mask ? dataVersion(mask) : 0;
        layout[n++] = inst.instanceColor ? inst.instanceColor.array : null;
        layout[n++] = alt ? alt.array : null;
        needV += pv.count * count;
        needI += (ix ? ix.count : pv.count) * count;
        tints += count;
      }
      const sPos = staticGeo?.getAttribute('position');
      const sNrm = staticGeo?.getAttribute('normal');
      const withStatic = Boolean(staticGeo && sPos && sNrm && sPos.count);
      layout[n++] = withStatic ? staticGeo : null;
      if (staticGeo && sPos && sNrm && sPos.count) {
        const sCol = staticGeo.getAttribute('color');
        const sIdx = staticGeo.index;
        layout[n++] = sPos.array;
        layout[n++] = sPos.count;
        layout[n++] = dataVersion(sPos);
        layout[n++] = sNrm.array;
        layout[n++] = dataVersion(sNrm);
        layout[n++] = sCol ? sCol.array : null;
        layout[n++] = sCol ? sCol.itemSize : 0;
        layout[n++] = sCol ? dataVersion(sCol) : 0;
        layout[n++] = sIdx ? sIdx.array : null;
        layout[n++] = sIdx ? sIdx.count : 0;
        layout[n++] = sIdx ? sIdx.version : 0;
        needV += sPos.count;
        needI += sIdx ? sIdx.count : sPos.count;
      }
      if (!needV || !needI) {
        this.mesh.visible = false;
        this.mesh.geometry.setDrawRange(0, 0);
        this.layoutLen = -1;
        return;
      }
      // New buffers are empty: nothing in them can be kept.
      let sameLayout = !this.ensure(needV, needI) && n === this.layoutLen;
      if (sameLayout) {
        const before = this.layoutPrev;
        for (let i = 0; i < n; i++) {
          if (before[i] !== layout[i]) {
            sameLayout = false;
            break;
          }
        }
      }
      this.layoutNow = this.layoutPrev;
      this.layoutPrev = layout;
      this.layoutLen = n;
      // Compare the tints of every instance with those of the last frame, and keep them for the next one.
      let sameTints = sameLayout;
      if (this.tintSeen.length < tints * 6) {
        this.tintSeen = new Float32Array(max(tints * 6, Math.ceil(this.tintSeen.length * 1.5), 768));
        sameTints = false;
      }
      const seen = this.tintSeen;
      let so = 0;
      for (let s = 0; s < sources.length; s++) {
        const inst = sources[s]!;
        const count3 = inst.count * 3;
        if (!count3) continue;
        const g = inst.geometry;
        if (!g.getAttribute('position')) continue;
        const ic = inst.instanceColor ? (inst.instanceColor.array as Float32Array) : null;
        const altAttr = g.getAttribute('aAltColor');
        const aArr = altAttr ? (altAttr.array as Float32Array) : null;
        for (let j = 0; j < count3; j++) {
          const v = ic ? ic[j]! : 1;
          if (seen[so + j] !== v) {
            seen[so + j] = v;
            sameTints = false;
          }
        }
        so += count3;
        for (let j = 0; j < count3; j++) {
          const v = aArr ? aArr[j]! : 1;
          if (seen[so + j] !== v) {
            seen[so + j] = v;
            sameTints = false;
          }
        }
        so += count3;
      }
      const writeIndex = !sameLayout;
      const writeColor = !sameTints;
      const outP = this.pos;
      const outN = this.nrm;
      const outC = this.col;
      const outI = this.idx;
      let vOff = 0;
      let iOff = 0;
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (let s = 0; s < sources.length; s++) {
        const inst = sources[s]!;
        const count = inst.count;
        if (!count) continue;
        const g = inst.geometry;
        const pAttr = g.getAttribute('position');
        const nAttr = g.getAttribute('normal');
        const cAttr = g.getAttribute('color');
        const dyeAttr = this.useDye ? g.getAttribute('aDye') : undefined;
        const trimAttr = this.useDye ? g.getAttribute('aTrimMask') : undefined;
        const hairAttr = !this.useDye ? g.getAttribute('aHairMask') : undefined;
        const altAttr = g.getAttribute('aAltColor');
        const gIdx = g.index;
        if (!pAttr || !nAttr) continue;
        const gV = pAttr.count;
        const gI = gIdx ? gIdx.count : gV;
        const pArr = pAttr.array as Float32Array;
        const nArr = nAttr.array as Float32Array;
        const cArr = cAttr ? (cAttr.array as Float32Array) : null;
        const cItemSize = cAttr ? cAttr.itemSize : 0;
        const dArr = dyeAttr ? (dyeAttr.array as Float32Array) : null;
        const tArr = trimAttr ? (trimAttr.array as Float32Array) : null;
        const hArr = hairAttr ? (hairAttr.array as Float32Array) : null;
        const aArr = altAttr ? (altAttr.array as Float32Array) : null;
        // The dye of a hair-masked part, read once for the source and not once for every vertex.
        const hairDyeAttr = hArr && aArr ? g.getAttribute('aDye') : undefined;
        const hdArr = hairDyeAttr ? (hairDyeAttr.array as Float32Array) : null;
        const idxArr = gIdx ? gIdx.array : null;
        const mats = inst.instanceMatrix.array as Float32Array;
        const ic = inst.instanceColor ? (inst.instanceColor.array as Float32Array) : null;
        for (let k = 0; k < count; k++) {
          const mo = k * 16;
          const m0 = mats[mo]!, m1 = mats[mo + 1]!, m2 = mats[mo + 2]!;
          const m4 = mats[mo + 4]!, m5 = mats[mo + 5]!, m6 = mats[mo + 6]!;
          const m8 = mats[mo + 8]!, m9 = mats[mo + 9]!, m10 = mats[mo + 10]!;
          const m12 = mats[mo + 12]!, m13 = mats[mo + 13]!, m14 = mats[mo + 14]!;
          const vo = vOff * 3;
          if (!writeColor) {
            // Places and normals only: the colours in the buffer are already those of this frame.
            for (let j = 0; j < gV; j++) {
              const j3 = j * 3;
              const px = pArr[j3]!, py = pArr[j3 + 1]!, pz = pArr[j3 + 2]!;
              const o3 = vo + j3;
              const wx = m0 * px + m4 * py + m8 * pz + m12;
              const wy = m1 * px + m5 * py + m9 * pz + m13;
              const wz = m2 * px + m6 * py + m10 * pz + m14;
              outP[o3] = wx;
              outP[o3 + 1] = wy;
              outP[o3 + 2] = wz;
              if (wx < minX) minX = wx;
              if (wy < minY) minY = wy;
              if (wz < minZ) minZ = wz;
              if (wx > maxX) maxX = wx;
              if (wy > maxY) maxY = wy;
              if (wz > maxZ) maxZ = wz;
              const nx = nArr[j3]!, ny = nArr[j3 + 1]!, nz = nArr[j3 + 2]!;
              const tnx = m0 * nx + m4 * ny + m8 * nz;
              const tny = m1 * nx + m5 * ny + m9 * nz;
              const tnz = m2 * nx + m6 * ny + m10 * nz;
              const inv = 1 / (sqrt(tnx * tnx + tny * tny + tnz * tnz) || 1);
              outN[o3] = tnx * inv;
              outN[o3 + 1] = tny * inv;
              outN[o3 + 2] = tnz * inv;
            }
          } else {
            const ir = ic ? ic[k * 3]! : 1;
            const ig = ic ? ic[k * 3 + 1]! : 1;
            const ib = ic ? ic[k * 3 + 2]! : 1;
            const ar = aArr ? aArr[k * 3]! : 1;
            const ag = aArr ? aArr[k * 3 + 1]! : 1;
            const ab = aArr ? aArr[k * 3 + 2]! : 1;
            for (let j = 0; j < gV; j++) {
              const j3 = j * 3;
              const px = pArr[j3]!, py = pArr[j3 + 1]!, pz = pArr[j3 + 2]!;
              const o3 = vo + j3;
              const wx = m0 * px + m4 * py + m8 * pz + m12;
              const wy = m1 * px + m5 * py + m9 * pz + m13;
              const wz = m2 * px + m6 * py + m10 * pz + m14;
              outP[o3] = wx;
              outP[o3 + 1] = wy;
              outP[o3 + 2] = wz;
              if (wx < minX) minX = wx;
              if (wy < minY) minY = wy;
              if (wz < minZ) minZ = wz;
              if (wx > maxX) maxX = wx;
              if (wy > maxY) maxY = wy;
              if (wz > maxZ) maxZ = wz;
              const nx = nArr[j3]!, ny = nArr[j3 + 1]!, nz = nArr[j3 + 2]!;
              const tnx = m0 * nx + m4 * ny + m8 * nz;
              const tny = m1 * nx + m5 * ny + m9 * nz;
              const tnz = m2 * nx + m6 * ny + m10 * nz;
              const inv = 1 / (sqrt(tnx * tnx + tny * tny + tnz * tnz) || 1);
              outN[o3] = tnx * inv;
              outN[o3 + 1] = tny * inv;
              outN[o3 + 2] = tnz * inv;
              let br = 1, bg = 1, bb = 1;
              if (cArr) {
                const cj = j * cItemSize;
                br = cArr[cj]!;
                bg = cArr[cj + 1]!;
                bb = cArr[cj + 2]!;
              }
              if (dArr) {
                const d = dArr[j]!;
                const tm = tArr ? tArr[j]! : 0;
                const tr = (1 + (ir - 1) * d) * (1 - tm) + ar * tm;
                const tg = (1 + (ig - 1) * d) * (1 - tm) + ag * tm;
                const tb = (1 + (ib - 1) * d) * (1 - tm) + ab * tm;
                outC[o3] = br * tr;
                outC[o3 + 1] = bg * tg;
                outC[o3 + 2] = bb * tb;
              } else if (hArr && aArr) {
                const d = hdArr ? hdArr[j]! : 1;
                const hm = hArr[j]!;
                const tr = (1 + (ir - 1) * d) * (1 - hm) + ar * hm;
                const tg = (1 + (ig - 1) * d) * (1 - hm) + ag * hm;
                const tb = (1 + (ib - 1) * d) * (1 - hm) + ab * hm;
                outC[o3] = br * tr;
                outC[o3 + 1] = bg * tg;
                outC[o3 + 2] = bb * tb;
              } else {
                outC[o3] = br * ir;
                outC[o3 + 1] = bg * ig;
                outC[o3 + 2] = bb * ib;
              }
            }
          }
          if (writeIndex) {
            if (idxArr) {
              for (let j = 0; j < gI; j++) outI[iOff + j] = (idxArr[j] as number) + vOff;
            } else {
              for (let j = 0; j < gI; j++) outI[iOff + j] = vOff + j;
            }
          }
          vOff += gV;
          iOff += gI;
        }
      }
      if (staticGeo && sPos && sNrm && sPos.count) {
        const gV = sPos.count;
        const gIdx = staticGeo.index;
        const gI = gIdx ? gIdx.count : gV;
        const pArr = sPos.array as Float32Array;
        const nArr = sNrm.array as Float32Array;
        const cAttr = staticGeo.getAttribute('color');
        const cArr = cAttr ? (cAttr.array as Float32Array) : null;
        const cItemSize = cAttr ? cAttr.itemSize : 0;
        for (let j = 0; j < gV; j++) {
          const j3 = j * 3;
          const o3 = vOff * 3 + j3;
          const wx = pArr[j3]!, wy = pArr[j3 + 1]!, wz = pArr[j3 + 2]!;
          outP[o3] = wx;
          outP[o3 + 1] = wy;
          outP[o3 + 2] = wz;
          if (wx < minX) minX = wx;
          if (wy < minY) minY = wy;
          if (wz < minZ) minZ = wz;
          if (wx > maxX) maxX = wx;
          if (wy > maxY) maxY = wy;
          if (wz > maxZ) maxZ = wz;
          outN[o3] = nArr[j3]!;
          outN[o3 + 1] = nArr[j3 + 1]!;
          outN[o3 + 2] = nArr[j3 + 2]!;
          if (!writeColor) continue;
          if (cArr) {
            const cj = j * cItemSize;
            outC[o3] = cArr[cj]!;
            outC[o3 + 1] = cArr[cj + 1]!;
            outC[o3 + 2] = cArr[cj + 2]!;
          } else {
            outC[o3] = 1; outC[o3 + 1] = 1; outC[o3 + 2] = 1;
          }
        }
        if (writeIndex) {
          if (gIdx) {
            const idxArr = gIdx.array;
            for (let j = 0; j < gI; j++) outI[iOff + j] = (idxArr[j] as number) + vOff;
          } else {
            for (let j = 0; j < gI; j++) outI[iOff + j] = vOff + j;
          }
        }
        vOff += gV;
        iOff += gI;
      }
      this.posAttr.clearUpdateRanges();
      this.nrmAttr.clearUpdateRanges();
      this.posRange.count = vOff * 3;
      this.posAttr.updateRanges.push(this.posRange);
      this.nrmAttr.updateRanges.push(this.posRange);
      this.posAttr.needsUpdate = true;
      this.nrmAttr.needsUpdate = true;
      if (writeColor) {
        this.colAttr.clearUpdateRanges();
        this.colRange.count = vOff * 3;
        this.colAttr.updateRanges.push(this.colRange);
        this.colAttr.needsUpdate = true;
      }
      if (writeIndex) {
        this.idxAttr.clearUpdateRanges();
        this.idxRange.count = iOff;
        this.idxAttr.updateRanges.push(this.idxRange);
        this.idxAttr.needsUpdate = true;
      }
      this.mesh.geometry.setDrawRange(0, iOff);
      if (iOff > 0 && minX <= maxX) {
        const geo = this.mesh.geometry;
        if (!geo.boundingBox) geo.boundingBox = new THREE.Box3();
        geo.boundingBox.min.set(minX, minY, minZ);
        geo.boundingBox.max.set(maxX, maxY, maxZ);
        if (!geo.boundingSphere) geo.boundingSphere = new THREE.Sphere();
        geo.boundingBox.getBoundingSphere(geo.boundingSphere);
      }
      this.mesh.visible = iOff > 0;
    }

    /** Free the buffers of the CPU path while the GPU path draws. `ensure` makes them again when they are needed. */
    private releaseCpu(): void {
      if (!this.vCap && !this.iCap) return;
      this.cpuGeo.dispose();
      this.pos = new Float32Array(0);
      this.nrm = new Float32Array(0);
      this.col = new Float32Array(0);
      this.idx = new Uint32Array(0);
      this.posAttr = new THREE.BufferAttribute(this.pos, 3);
      this.nrmAttr = new THREE.BufferAttribute(this.nrm, 3);
      this.colAttr = new THREE.BufferAttribute(this.col, 3);
      this.idxAttr = new THREE.BufferAttribute(this.idx, 1);
      this.posAttr.setUsage(THREE.DynamicDrawUsage);
      this.nrmAttr.setUsage(THREE.DynamicDrawUsage);
      this.colAttr.setUsage(THREE.DynamicDrawUsage);
      this.idxAttr.setUsage(THREE.DynamicDrawUsage);
      this.vCap = 0;
      this.iCap = 0;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', this.posAttr);
      geo.setAttribute('normal', this.nrmAttr);
      geo.setAttribute('color', this.colAttr);
      geo.setIndex(this.idxAttr);
      geo.setDrawRange(0, 0);
      this.cpuGeo = geo;
      this.layoutNow.length = 0;
      this.layoutPrev.length = 0;
      this.layoutLen = -1;
    }

    private makeGpu(sourceCount: number): FarBatchGpu {
      const base = this.material as THREE.MeshStandardMaterial;
      // A material of its own: the shared one also draws meshes that have no instance index.
      const material = base.clone();
      // `MeshStandardMaterial.copy` starts the defines again. Keep `TB_NO_POINT_LIGHTS` and whatever else was set.
      material.defines = { ...base.defines };
      material.onBeforeCompile = base.onBeforeCompile;
      material.customProgramCacheKey = base.customProgramCacheKey;
      const xform = createCrowdTransformTexture(64);
      const tint = createCrowdTintTexture(64);
      const handle = applyGpuCrowdTransformPatch(material, xform.texture, xform.texWidth, {
        attributeName: 'aPersonIndex',
        normalMode: 'linear',
        tint: { texture: tint.texture, texWidth: tint.texWidth, attributeName: 'aPersonTint' },
      });
      const geo = new THREE.BufferGeometry();
      geo.setDrawRange(0, 0);
      return {
        geo, material, handle, xform, tint,
        pos: new Float32Array(0), nrm: new Float32Array(0), col: new Float32Array(0),
        id: new Float32Array(0), mix: new Float32Array(0), idx: new Uint32Array(0),
        vCap: 0, iCap: 0,
        reserved: new Int32Array(sourceCount), used: new Int32Array(sourceCount), first: new Int32Array(sourceCount),
        idle: new Int32Array(sourceCount), sphere: new Float32Array(sourceCount * 4),
        layoutNow: [], layoutPrev: [], layoutLen: -1,
        slots: 1, indexCount: 0, staticBox: new Float32Array(6), hasStatic: false,
      };
    }

    /**
     * Write the merged geometry of the GPU path again: every vertex in the space of its own part, with the slot of its
     * instance (`aPersonIndex`) and its share of the instance colours (`aPersonTint`). Runs only when the layout changes.
     */
    private rebuildGpu(gpu: FarBatchGpu, sources: readonly THREE.InstancedMesh[], staticGeo: THREE.BufferGeometry | null | undefined): void {
      let needV = 0;
      let needI = 0;
      for (let s = 0; s < sources.length; s++) {
        const room = gpu.reserved[s]!;
        if (!room) continue;
        const g = sources[s]!.geometry;
        const pv = g.getAttribute('position');
        needV += pv.count * room;
        needI += (g.index ? g.index.count : pv.count) * room;
      }
      const sPos = staticGeo?.getAttribute('position');
      const sNrm = staticGeo?.getAttribute('normal');
      const withStatic = Boolean(staticGeo && sPos && sNrm && sPos.count);
      if (staticGeo && sPos && withStatic) {
        needV += sPos.count;
        needI += staticGeo.index ? staticGeo.index.count : sPos.count;
      }
      // The same rule as `ensure`: grow by half, and give back buffers that are more than three times too large.
      let fresh = false;
      if (needV > gpu.vCap || (needV * 3 < gpu.vCap && gpu.vCap > 4096)) {
        gpu.vCap = needV > gpu.vCap
          ? max(needV, Math.ceil(gpu.vCap * 1.5), 1024)
          : max(Math.ceil(needV * 1.25), 1024);
        gpu.pos = new Float32Array(gpu.vCap * 3);
        gpu.nrm = new Float32Array(gpu.vCap * 3);
        gpu.col = new Float32Array(gpu.vCap * 3);
        gpu.id = new Float32Array(gpu.vCap);
        gpu.mix = new Float32Array(gpu.vCap * 2);
        fresh = true;
      }
      if (needI > gpu.iCap || (needI * 3 < gpu.iCap && gpu.iCap > 6144)) {
        gpu.iCap = needI > gpu.iCap
          ? max(needI, Math.ceil(gpu.iCap * 1.5), 2048)
          : max(Math.ceil(needI * 1.25), 2048);
        gpu.idx = new Uint32Array(gpu.iCap);
        fresh = true;
      }
      if (fresh) {
        const nextGeo = new THREE.BufferGeometry();
        nextGeo.setAttribute('position', new THREE.BufferAttribute(gpu.pos, 3));
        nextGeo.setAttribute('normal', new THREE.BufferAttribute(gpu.nrm, 3));
        nextGeo.setAttribute('color', new THREE.BufferAttribute(gpu.col, 3));
        nextGeo.setAttribute('aPersonIndex', new THREE.BufferAttribute(gpu.id, 1));
        nextGeo.setAttribute('aPersonTint', new THREE.BufferAttribute(gpu.mix, 2));
        nextGeo.setIndex(new THREE.BufferAttribute(gpu.idx, 1));
        gpu.geo.dispose();
        gpu.geo = nextGeo;
        if (this.gpuOn) this.mesh.geometry = nextGeo;
      } else if (gpu.geo.index) {
        // The same buffers, with new numbers in them.
        for (const name of GPU_FAR_ATTRIBUTES) {
          const attr = gpu.geo.getAttribute(name) as THREE.BufferAttribute;
          attr.clearUpdateRanges();
          attr.needsUpdate = true;
        }
        gpu.geo.index.clearUpdateRanges();
        gpu.geo.index.needsUpdate = true;
      }
      const outP = gpu.pos;
      const outN = gpu.nrm;
      const outC = gpu.col;
      const outId = gpu.id;
      const outM = gpu.mix;
      const outI = gpu.idx;
      let vOff = 0;
      let iOff = 0;
      // Slot 0 stays the identity, in white. The wares, which never move, are drawn with it.
      let slot = 1;
      for (let s = 0; s < sources.length; s++) {
        gpu.first[s] = slot;
        const room = gpu.reserved[s]!;
        if (!room) continue;
        const g = sources[s]!.geometry;
        const pAttr = g.getAttribute('position');
        const nAttr = g.getAttribute('normal');
        const cAttr = g.getAttribute('color');
        const dyeAttr = this.useDye ? g.getAttribute('aDye') : undefined;
        const trimAttr = this.useDye ? g.getAttribute('aTrimMask') : undefined;
        const hairAttr = !this.useDye ? g.getAttribute('aHairMask') : undefined;
        const altAttr = g.getAttribute('aAltColor');
        const gIdx = g.index;
        const gV = pAttr.count;
        const gI = gIdx ? gIdx.count : gV;
        const pArr = pAttr.array as Float32Array;
        const nArr = nAttr.array as Float32Array;
        const cArr = cAttr ? (cAttr.array as Float32Array) : null;
        const cItemSize = cAttr ? cAttr.itemSize : 0;
        const dArr = dyeAttr ? (dyeAttr.array as Float32Array) : null;
        const tArr = trimAttr ? (trimAttr.array as Float32Array) : null;
        const hArr = hairAttr ? (hairAttr.array as Float32Array) : null;
        const hairDyeAttr = hArr && altAttr ? g.getAttribute('aDye') : undefined;
        const hdArr = hairDyeAttr ? (hairDyeAttr.array as Float32Array) : null;
        const idxArr = gIdx ? gIdx.array : null;
        // A sphere around the part, to bound the batch from the transforms alone in every frame.
        let lx = Infinity, ly = Infinity, lz = Infinity;
        let hx = -Infinity, hy = -Infinity, hz = -Infinity;
        for (let j = 0; j < gV; j++) {
          const j3 = j * 3;
          const px = pArr[j3]!, py = pArr[j3 + 1]!, pz = pArr[j3 + 2]!;
          if (px < lx) lx = px;
          if (py < ly) ly = py;
          if (pz < lz) lz = pz;
          if (px > hx) hx = px;
          if (py > hy) hy = py;
          if (pz > hz) hz = pz;
        }
        const s4 = s * 4;
        gpu.sphere[s4] = (lx + hx) / 2;
        gpu.sphere[s4 + 1] = (ly + hy) / 2;
        gpu.sphere[s4 + 2] = (lz + hz) / 2;
        gpu.sphere[s4 + 3] = hypot(hx - lx, hy - ly, hz - lz) / 2;
        for (let k = 0; k < room; k++) {
          const vo = vOff * 3;
          for (let j = 0; j < gV; j++) {
            const j3 = j * 3;
            const o3 = vo + j3;
            outP[o3] = pArr[j3]!;
            outP[o3 + 1] = pArr[j3 + 1]!;
            outP[o3 + 2] = pArr[j3 + 2]!;
            outN[o3] = nArr[j3]!;
            outN[o3 + 1] = nArr[j3 + 1]!;
            outN[o3 + 2] = nArr[j3 + 2]!;
            if (cArr) {
              const cj = j * cItemSize;
              outC[o3] = cArr[cj]!;
              outC[o3 + 1] = cArr[cj + 1]!;
              outC[o3 + 2] = cArr[cj + 2]!;
            } else {
              outC[o3] = 1; outC[o3 + 1] = 1; outC[o3 + 2] = 1;
            }
            // The three ways in which `update` tints a vertex, as one rule: (dye, mask).
            let dye = 1;
            let mask = 0;
            if (dArr) {
              dye = dArr[j]!;
              mask = tArr ? tArr[j]! : 0;
            } else if (hArr && altAttr) {
              dye = hdArr ? hdArr[j]! : 1;
              mask = hArr[j]!;
            }
            const vj = vOff + j;
            outId[vj] = slot + k;
            outM[vj * 2] = dye;
            outM[vj * 2 + 1] = mask;
          }
          if (idxArr) {
            for (let j = 0; j < gI; j++) outI[iOff + j] = (idxArr[j] as number) + vOff;
          } else {
            for (let j = 0; j < gI; j++) outI[iOff + j] = vOff + j;
          }
          vOff += gV;
          iOff += gI;
        }
        slot += room;
      }
      gpu.hasStatic = false;
      if (staticGeo && sPos && sNrm && withStatic) {
        const gV = sPos.count;
        const gIdx = staticGeo.index;
        const gI = gIdx ? gIdx.count : gV;
        const pArr = sPos.array as Float32Array;
        const nArr = sNrm.array as Float32Array;
        const cAttr = staticGeo.getAttribute('color');
        const cArr = cAttr ? (cAttr.array as Float32Array) : null;
        const cItemSize = cAttr ? cAttr.itemSize : 0;
        let lx = Infinity, ly = Infinity, lz = Infinity;
        let hx = -Infinity, hy = -Infinity, hz = -Infinity;
        for (let j = 0; j < gV; j++) {
          const j3 = j * 3;
          const o3 = vOff * 3 + j3;
          const wx = pArr[j3]!, wy = pArr[j3 + 1]!, wz = pArr[j3 + 2]!;
          outP[o3] = wx;
          outP[o3 + 1] = wy;
          outP[o3 + 2] = wz;
          if (wx < lx) lx = wx;
          if (wy < ly) ly = wy;
          if (wz < lz) lz = wz;
          if (wx > hx) hx = wx;
          if (wy > hy) hy = wy;
          if (wz > hz) hz = wz;
          outN[o3] = nArr[j3]!;
          outN[o3 + 1] = nArr[j3 + 1]!;
          outN[o3 + 2] = nArr[j3 + 2]!;
          if (cArr) {
            const cj = j * cItemSize;
            outC[o3] = cArr[cj]!;
            outC[o3 + 1] = cArr[cj + 1]!;
            outC[o3 + 2] = cArr[cj + 2]!;
          } else {
            outC[o3] = 1; outC[o3 + 1] = 1; outC[o3 + 2] = 1;
          }
          const vj = vOff + j;
          outId[vj] = 0;
          outM[vj * 2] = 0;
          outM[vj * 2 + 1] = 0;
        }
        if (gIdx) {
          const idxArr = gIdx.array;
          for (let j = 0; j < gI; j++) outI[iOff + j] = (idxArr[j] as number) + vOff;
        } else {
          for (let j = 0; j < gI; j++) outI[iOff + j] = vOff + j;
        }
        vOff += gV;
        iOff += gI;
        gpu.hasStatic = true;
        gpu.staticBox[0] = lx; gpu.staticBox[1] = ly; gpu.staticBox[2] = lz;
        gpu.staticBox[3] = hx; gpu.staticBox[4] = hy; gpu.staticBox[5] = hz;
      }
      gpu.slots = slot;
      gpu.indexCount = iOff;
      gpu.geo.setDrawRange(0, iOff);
      // Room for every slot in both textures. A texture that is more than three times too large is given back.
      const have = gpu.xform.maxInstances;
      if (slot > have || (slot * 3 < have && have > 192)) {
        const cap = slot > have ? max(slot, Math.ceil(have * 1.5), 64) : max(Math.ceil(slot * 1.25), 64);
        gpu.xform.dispose();
        gpu.tint.dispose();
        gpu.xform = createCrowdTransformTexture(cap);
        gpu.tint = createCrowdTintTexture(cap);
        gpu.handle.setTexture(gpu.xform.texture, gpu.xform.texWidth);
        gpu.handle.setTintTexture(gpu.tint.texture, gpu.tint.texWidth);
      }
      // Every slot starts with no size, so a slot that nobody fills draws nothing. Slot 0 is the identity.
      const xd = gpu.xform.data;
      xd.fill(0);
      xd[0] = 1;
      xd[5] = 1;
      xd[10] = 1;
      gpu.tint.data.fill(1);
      gpu.used.fill(0);
      markCrowdTextureRows(gpu.tint, slot);
    }

    /**
     * The live path of a WebGL2 renderer. The merged vertices stay as they are from frame to frame. Only the 3×4
     * transform of each instance in use is written (48 bytes), and the tints of those whose colours changed.
     */
    private updateGpu(sources: readonly THREE.InstancedMesh[], staticGeo?: THREE.BufferGeometry | null): void {
      let gpu = this.gpu;
      if (!gpu || gpu.reserved.length !== sources.length) {
        if (gpu) this.disposeGpu(gpu);
        gpu = this.gpu = this.makeGpu(sources.length);
        if (this.gpuOn) {
          this.mesh.geometry = gpu.geo;
          this.mesh.material = gpu.material;
        }
      }
      // Slots are kept in reserve for each source, so that people who come and go do not move the vertices of others.
      const layout = gpu.layoutNow;
      let n = 0;
      let active = 0;
      for (let s = 0; s < sources.length; s++) {
        const inst = sources[s]!;
        const g = inst.geometry;
        const pv = g.getAttribute('position');
        const nv = g.getAttribute('normal');
        // A source with no vertices to place takes no slots, as in `update`.
        const count = pv && nv ? inst.count : 0;
        let room = pv && nv ? gpu.reserved[s]! : 0;
        if (count > room) {
          room = max(count, Math.ceil(room * 1.5), 8);
          gpu.idle[s] = 0;
        } else if (count * 3 < room && room > 48) {
          // Much more room than is used, for four seconds or so: give it back.
          if (++gpu.idle[s]! > 240) {
            room = max(Math.ceil(count * 1.25), 8);
            gpu.idle[s] = 0;
          }
        } else gpu.idle[s] = 0;
        gpu.reserved[s] = room;
        active += count;
        layout[n++] = room;
        if (!room || !pv || !nv) continue;
        const cv = g.getAttribute('color');
        const ix = g.index;
        const dye = g.getAttribute('aDye');
        const mask = g.getAttribute(this.useDye ? 'aTrimMask' : 'aHairMask');
        layout[n++] = pv.array;
        layout[n++] = pv.count;
        layout[n++] = dataVersion(pv);
        layout[n++] = nv.array;
        layout[n++] = dataVersion(nv);
        layout[n++] = cv ? cv.array : null;
        layout[n++] = cv ? cv.itemSize : 0;
        layout[n++] = cv ? dataVersion(cv) : 0;
        layout[n++] = ix ? ix.array : null;
        layout[n++] = ix ? ix.count : 0;
        layout[n++] = ix ? ix.version : 0;
        layout[n++] = dye ? dye.array : null;
        layout[n++] = dye ? dataVersion(dye) : 0;
        layout[n++] = mask ? mask.array : null;
        layout[n++] = mask ? dataVersion(mask) : 0;
        layout[n++] = Boolean(g.getAttribute('aAltColor'));
      }
      const sPos = staticGeo?.getAttribute('position');
      const sNrm = staticGeo?.getAttribute('normal');
      const withStatic = Boolean(staticGeo && sPos && sNrm && sPos.count);
      layout[n++] = withStatic ? staticGeo : null;
      if (staticGeo && sPos && sNrm && withStatic) {
        const sCol = staticGeo.getAttribute('color');
        const sIdx = staticGeo.index;
        layout[n++] = sPos.array;
        layout[n++] = sPos.count;
        layout[n++] = dataVersion(sPos);
        layout[n++] = sNrm.array;
        layout[n++] = dataVersion(sNrm);
        layout[n++] = sCol ? sCol.array : null;
        layout[n++] = sCol ? sCol.itemSize : 0;
        layout[n++] = sCol ? dataVersion(sCol) : 0;
        layout[n++] = sIdx ? sIdx.array : null;
        layout[n++] = sIdx ? sIdx.count : 0;
        layout[n++] = sIdx ? sIdx.version : 0;
      }
      let sameLayout = n === gpu.layoutLen;
      if (sameLayout) {
        const before = gpu.layoutPrev;
        for (let i = 0; i < n; i++) {
          if (before[i] !== layout[i]) {
            sameLayout = false;
            break;
          }
        }
      }
      gpu.layoutNow = gpu.layoutPrev;
      gpu.layoutPrev = layout;
      gpu.layoutLen = n;
      if (!sameLayout) this.rebuildGpu(gpu, sources, staticGeo);
      if (!this.gpuOn) {
        this.gpuOn = true;
        this.releaseCpu();
        this.mesh.geometry = gpu.geo;
        this.mesh.material = gpu.material;
      }
      // What `applyQuality` sets on the shared material holds for this one too.
      const base = this.material as THREE.MeshStandardMaterial;
      const mat = gpu.material;
      mat.roughness = base.roughness;
      mat.metalness = base.metalness;
      mat.envMapIntensity = base.envMapIntensity;
      const xd = gpu.xform.data;
      const td = gpu.tint.data;
      let tintsChanged = false;
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      if (gpu.hasStatic) {
        const b = gpu.staticBox;
        minX = b[0]!; minY = b[1]!; minZ = b[2]!;
        maxX = b[3]!; maxY = b[4]!; maxZ = b[5]!;
      }
      for (let s = 0; s < sources.length; s++) {
        const inst = sources[s]!;
        const first = gpu.first[s]!;
        const count = gpu.reserved[s] ? inst.count : 0;
        const before = gpu.used[s]!;
        // A slot that was in use and is free now gets no size again.
        if (before > count) xd.fill(0, (first + count) * CROWD_FLOATS_PER_INSTANCE, (first + before) * CROWD_FLOATS_PER_INSTANCE);
        gpu.used[s] = count;
        if (!count) continue;
        packCrowdInstanceTransforms(inst.instanceMatrix.array, count, xd, first);
        const s4 = s * 4;
        const cx = gpu.sphere[s4]!, cy = gpu.sphere[s4 + 1]!, cz = gpu.sphere[s4 + 2]!;
        const cr = gpu.sphere[s4 + 3]!;
        const ic = inst.instanceColor ? (inst.instanceColor.array as Float32Array) : null;
        const altAttr = inst.geometry.getAttribute('aAltColor');
        const aArr = altAttr ? (altAttr.array as Float32Array) : null;
        for (let k = 0; k < count; k++) {
          const o = (first + k) * CROWD_FLOATS_PER_INSTANCE;
          const r00 = xd[o]!, r01 = xd[o + 1]!, r02 = xd[o + 2]!;
          const r10 = xd[o + 4]!, r11 = xd[o + 5]!, r12 = xd[o + 6]!;
          const r20 = xd[o + 8]!, r21 = xd[o + 9]!, r22 = xd[o + 10]!;
          const wx = r00 * cx + r01 * cy + r02 * cz + xd[o + 3]!;
          const wy = r10 * cx + r11 * cy + r12 * cz + xd[o + 7]!;
          const wz = r20 * cx + r21 * cy + r22 * cz + xd[o + 11]!;
          // No vector grows by more than this under the transform.
          const reach = cr * sqrt(r00 * r00 + r01 * r01 + r02 * r02 + r10 * r10 + r11 * r11 + r12 * r12 + r20 * r20 + r21 * r21 + r22 * r22);
          if (wx - reach < minX) minX = wx - reach;
          if (wy - reach < minY) minY = wy - reach;
          if (wz - reach < minZ) minZ = wz - reach;
          if (wx + reach > maxX) maxX = wx + reach;
          if (wy + reach > maxY) maxY = wy + reach;
          if (wz + reach > maxZ) maxZ = wz + reach;
          const t = (first + k) * CROWD_TINT_FLOATS_PER_INSTANCE;
          const k3 = k * 3;
          for (let c = 0; c < 3; c++) {
            const tintV = ic ? ic[k3 + c]! : 1;
            if (td[t + c] !== tintV) {
              td[t + c] = tintV;
              tintsChanged = true;
            }
            const altV = aArr ? aArr[k3 + c]! : 1;
            if (td[t + 4 + c] !== altV) {
              td[t + 4 + c] = altV;
              tintsChanged = true;
            }
          }
        }
      }
      markCrowdTextureRows(gpu.xform, gpu.slots);
      if (tintsChanged) markCrowdTextureRows(gpu.tint, gpu.slots);
      const geo = gpu.geo;
      const shown = gpu.indexCount > 0 && (active > 0 || gpu.hasStatic) && minX <= maxX;
      if (shown) {
        if (!geo.boundingBox) geo.boundingBox = new THREE.Box3();
        geo.boundingBox.min.set(minX, minY, minZ);
        geo.boundingBox.max.set(maxX, maxY, maxZ);
        if (!geo.boundingSphere) geo.boundingSphere = new THREE.Sphere();
        geo.boundingBox.getBoundingSphere(geo.boundingSphere);
      }
      this.mesh.visible = shown;
    }

    private disposeGpu(gpu: FarBatchGpu): void {
      gpu.geo.dispose();
      gpu.material.dispose();
      gpu.xform.dispose();
      gpu.tint.dispose();
      gpu.layoutNow.length = 0;
      gpu.layoutPrev.length = 0;
    }

    dispose(): void {
      this.mesh.geometry.dispose();
      this.cpuGeo.dispose();
      if (this.gpu) {
        this.disposeGpu(this.gpu);
        this.gpu = null;
      }
      // Let go of the geometry arrays that the layout record still names.
      this.layoutNow.length = 0;
      this.layoutPrev.length = 0;
      this.layoutLen = -1;
    }
  }

  const BODY_PARTS = new Set<FigurePart>(['robe', 'seated', 'grounded', 'kapote', 'shirt', 'sacredRobe', 'sacredSeated', 'womanDress']);
  const tinyBodyShape = (kind: FigurePart, modern: boolean): THREE.BufferGeometry => {
    const s = new Shape();
    const skinHead = shade(SKIN, 0.94);
    if (kind === 'grounded') {
      s.loft([{ y: 0.1, w: 0.42, d: 0.56, c: shade(WHITE, 0.85) }, { y: 1.15, w: 0.34, d: 0.44 }], 5, { color: WHITE, dye: 1, top: 1.32, base: true });
    } else if (kind === 'seated' || kind === 'sacredSeated') {
      s.loft([{ y: 0.18, w: 0.38, d: 0.42, c: shade(WHITE, 0.84) }, { y: 1.9, w: 0.36, d: 0.28 }], 5, { color: WHITE, dye: kind === 'sacredSeated' ? 0 : 1, top: 2.02 });
      s.loft([{ y: 2.02, w: 0.18, d: 0.18 }], 4, { color: skinHead, dye: 0, top: 2.48 });
    } else if (kind === 'shirt' && modern) {
      s.loft([{ y: 0.14, w: 0.28, d: 0.22, c: shade(WHITE, 0.8) }, { y: 1.66, w: 0.34, d: 0.25 }], 5, { color: WHITE, dye: 1 });
      s.loft([{ y: 1.66, w: 0.36, d: 0.25 }, { y: 2.84, w: 0.34, d: 0.22 }], 5, { color: SHIRT_WHITE, dye: 0, top: 2.88 });
      s.loft([{ y: 2.88, w: 0.18, d: 0.18 }], 4, { color: skinHead, dye: 0, top: 3.42 });
    } else {
      const dyeVal = kind === 'sacredRobe' ? 0 : 1;
      const topW = kind === 'womanDress' ? 0.31 : 0.37;
      s.loft([{ y: 0.14, w: 0.38, d: 0.28, c: shade(WHITE, 0.82) }, { y: 2.84, w: topW, d: 0.24 }], 5, { color: WHITE, dye: dyeVal, top: 2.88 });
      s.loft([{ y: 2.88, w: 0.18, d: 0.18 }], 4, { color: skinHead, dye: 0, top: 3.42 });
    }
    return s.build();
  };
  yield;
  const tinyMeshes = new Map<FigurePart, THREE.InstancedMesh>();
  const tinyBuckets = new Map<FigurePart, PartBucket>();
  const tinyGeomCache = new Map<string, THREE.BufferGeometry>();
  const getTinyGeom = (kind: FigurePart, modern: boolean): THREE.BufferGeometry => {
    const key = `${kind}:${modern ? 1 : 0}`;
    let g = tinyGeomCache.get(key);
    if (!g) { g = tinyBodyShape(kind, modern); tinyGeomCache.set(key, g); }
    return g;
  };
  for (const name of BODY_PARTS) {
    const room = capacities.get(name)!;
    const tAlt = new THREE.InstancedBufferAttribute(new Float32Array(room * 3).fill(1), 3);
    tinyAltAttrs.set(name, tAlt);
    const mesh = new THREE.InstancedMesh(wrapWithAltColor(getTinyGeom(name, currentModern), tAlt), farClothMat, room);
    mesh.name = `har-habayis-tiny: ${name}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(room * 3).fill(1), 3);
    mesh.count = 0;
    mesh.visible = false;
    tinyMeshes.set(name, mesh);
    tinyBuckets.set(name, {
      name, mesh,
      matrices: mesh.instanceMatrix.array as Matrices,
      sources: new Int32Array(room).fill(-1),
      dirty: false,
      count: 0,
      range: { start: 0, count: 0 },
    });
  }

  yield;
  const farClothSources: THREE.InstancedMesh[] = [];
  const farMatteSources: THREE.InstancedMesh[] = [];
  for (const [name, farMesh] of farMeshes) {
    if (MATERIAL_OF[name] === 'cloth') farClothSources.push(farMesh);
    else if (MATERIAL_OF[name] === 'matte' || MATERIAL_OF[name] === 'head') farMatteSources.push(farMesh);
  }
  for (const tinyMesh of tinyMeshes.values()) farClothSources.push(tinyMesh);
  for (const propName of MERGED_PROP_LAYERS) farMatteSources.push(layers.get(propName)!);
  const farClothBatch = new FarBatch('har-habayis-far: cloth', farClothMat, true);
  const farMatteBatch = new FarBatch('har-habayis-far: props', own.matte, false);
  let waresGeo: THREE.BufferGeometry | null = null;

  yield;
  const furniture = [materials[STONE], materials[BRONZE], own.matte].map((material, i) => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.name = `har-habayis: ${['stone', 'bronze', 'wares'][i]}`;
    mesh.receiveShadow = true;
    mesh.raycast = () => undefined;
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  });
  const nothing = furniture.map((mesh) => mesh.geometry);

  // --- What the pointer finds -------------------------------------------------------------------
  // One block for each person and thing. The material is never drawn, so this costs no draw call, and the blocks are
  // put in place only when somebody points. `visible: false` keeps it out of the render lists, and `raycast` ignores that
  // flag. `tslFromShader` makes `isUnexportable` in `main.ts` leave these blocks out of an exported model, as before.
  const unseen = new THREE.MeshBasicMaterial({ name: 'har-habayis-target', visible: false, side: THREE.DoubleSide });
  unseen.userData.tslFromShader = true;
  const cube = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const targetsIn = (s: Stage, id: HarHabayisStationId): number => s.people.filter((p) => p.station === id).length + (s.targets.get(id)?.length ?? 0);
  const pickRay = new THREE.Ray();
  const pickInverse = new THREE.Matrix4();
  const center = new THREE.Vector3();
  const calloutVec = new THREE.Vector3();
  type MutableCallout = { -readonly [K in keyof RawWorldCallout]: RawWorldCallout[K] };
  const calloutOut: RawWorldCallout[] = [];
  const calloutSeen = new Set<string>();
  const blankCallout = (): MutableCallout => ({ personKey: '', personaId: '', stationId: HAR_HABAYIS_STATIONS[0]!.id, x: 0, y: 0, opacity: 0, isReply: false });
  const calloutSlots: [MutableCallout, MutableCallout] = [blankCallout(), blankCallout()];
  const camWorldTmp = new THREE.Vector3();
  const targets = HAR_HABAYIS_STATIONS.map(({ id }) => {
    const initCap = max(1, targetsIn(stage, id));
    const mesh = new THREE.InstancedMesh(cube, unseen, initCap);
    mesh.name = `har-habayis target: ${id}`;
    mesh.boundingBox = REACH.clone();
    mesh.boundingSphere = ball.clone();
    const state = {
      id, mesh, people: [] as Person[], hitPeople: [] as Person[], hitPeopleCount: 0, capacity: initCap, blocks: mesh.instanceMatrix.array as Matrices,
    };
    mesh.userData.resolvePerson = (instanceId: number): string | null =>
      instanceId >= 0 && instanceId < state.hitPeopleCount ? state.hitPeople[instanceId]?.personKey ?? null : null;
    mesh.raycast = (raycaster, hits) => {
      // Conservative sphere first. The original oriented boxes decide every hit.
      pickRay.copy(raycaster.ray).applyMatrix4(pickInverse.copy(mesh.matrixWorld).invert());
      const blocks = state.blocks;
      let n = 0;
      for (const p of state.people) {
        const w = 1.15 * p.size * p.widthScale;
        const h = JOINTS[p.kind].tall * p.size;
        if (pickRay.distanceSqToPoint(center.set(p.x, p.y + h * 0.5, p.z)) > (2 * w * w + h * h) * 0.25) continue;
        state.hitPeople[n] = p;
        upright(blocks, n++, spotAt(p.x, p.y, p.z), p.yaw, w, h);
      }
      state.hitPeopleCount = n;
      const fixed = stage.targets.get(id);
      if (fixed) for (const t of fixed) {
        if (t.serves && !shown.kohanim) continue;
        if (pickRay.distanceSqToPoint(center.set(t.x, t.y + t.h * 0.5, t.z)) > (t.w * t.w + t.h * t.h + t.d * t.d) * 0.25) continue;
        const c = cos(t.yaw), s = sin(t.yaw);
        const o = n++ * 16;
        column(blocks, o, c * t.w, 0, -s * t.w);
        column(blocks, o + 4, 0, t.h, 0);
        column(blocks, o + 8, s * t.d, 0, c * t.d);
        column(blocks, o + 12, t.x, t.y, t.z);
      }
      mesh.count = n;
      if (n) THREE.InstancedMesh.prototype.raycast.call(mesh, raycaster, hits);
    };
    // `tagSource` refuses an id that `sources.ts` does not have. Until the entries are listed there, only the mark is set.
    if (Object.hasOwn(SOURCE_MAP, id)) tagSource(mesh, id);
    else mesh.userData.sourceId = id;
    group.add(mesh);
    return state;
  });

  // Grow instance buffers in place when switching to a larger lazy-built stage, keeping geometries identical.
  const ensureCapacity = (next: Stage): void => {
    for (const name of LAYERS) {
      const needed = max(1, next.countOf(name));
      if (needed <= capacities.get(name)!) continue;
      capacities.set(name, needed);
      const mesh = layers.get(name)!;
      const leader = FOLLOWS[name];
      if (!leader) {
        const nextMat = makeIdentityMatrices(needed);
        mesh.instanceMatrix = nextMat;
        matrices.set(name, nextMat.array as Matrices);
        if (name === 'sleeve') {
          mesh.instanceColor = layers.get('arm')!.instanceColor;
          if (altAttrs.has('arm')) {
            mesh.geometry.setAttribute('aAltColor', altAttrs.get('arm')!);
            altAttrs.set(name, altAttrs.get('arm')!);
          }
        } else {
          mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(needed * 3).fill(1), 3);
          if (altAttrs.has(name)) {
            const nextAlt = new THREE.InstancedBufferAttribute(new Float32Array(needed * 3).fill(1), 3);
            altAttrs.set(name, nextAlt);
            mesh.geometry.setAttribute('aAltColor', nextAlt);
          }
        }
        const pair = partByName[name as FigurePart];
        if (pair) {
          pair.near.matrices = nextMat.array as Matrices;
          pair.near.sources = new Int32Array(needed).fill(-1);
          const nextFarMat = makeIdentityMatrices(needed);
          pair.far.mesh.instanceMatrix = nextFarMat;
          pair.far.matrices = nextFarMat.array as Matrices;
          pair.far.sources = new Int32Array(needed).fill(-1);
          if (name === 'sleeve') {
            pair.far.mesh.instanceColor = partByName.arm.far.mesh.instanceColor;
            if (farAltAttrs.has('arm')) {
              pair.far.mesh.geometry.setAttribute('aAltColor', farAltAttrs.get('arm')!);
              farAltAttrs.set(name, farAltAttrs.get('arm')!);
            }
          } else {
            pair.far.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(needed * 3).fill(1), 3);
            if (farAltAttrs.has(name)) {
              const nextFarAlt = new THREE.InstancedBufferAttribute(new Float32Array(needed * 3).fill(1), 3);
              farAltAttrs.set(name, nextFarAlt);
              pair.far.mesh.geometry.setAttribute('aAltColor', nextFarAlt);
            }
          }
          const tiny = tinyBuckets.get(name as FigurePart);
          if (tiny) {
            const nextTinyMat = makeIdentityMatrices(needed);
            tiny.mesh.instanceMatrix = nextTinyMat;
            tiny.matrices = nextTinyMat.array as Matrices;
            tiny.sources = new Int32Array(needed).fill(-1);
            tiny.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(needed * 3).fill(1), 3);
            const nextTinyAlt = new THREE.InstancedBufferAttribute(new Float32Array(needed * 3).fill(1), 3);
            tinyAltAttrs.set(name as FigurePart, nextTinyAlt);
            tiny.mesh.geometry.setAttribute('aAltColor', nextTinyAlt);
          }
        }
      }
    }
    // Re-sync follower instanceMatrix references after any leader grew.
    for (const f of followers) {
      f.mesh.instanceMatrix = f.leader.instanceMatrix;
    }
    if (next.people.length > contactShadowCap) {
      contactShadowCap = max(next.people.length, contactShadowCap * 2);
      const nextAoMat = makeIdentityMatrices(contactShadowCap);
      contactShadows.instanceMatrix = nextAoMat;
      aoMatrices = nextAoMat.array as Matrices;
    }
    for (const t of targets) {
      const needed = max(1, targetsIn(next, t.id));
      if (needed <= t.capacity) continue;
      t.capacity = needed;
      const nextMat = makeIdentityMatrices(needed);
      t.mesh.instanceMatrix = nextMat;
      t.blocks = nextMat.array as Matrices;
    }
  };

  // --- State ------------------------------------------------------------------------------------
  const movingProps: { mesh: THREE.InstancedMesh; range: { start: number; count: number } }[] = [];

  const syncFigureGeometries = (modern: boolean, hi: boolean): void => {
    const nearDetail: MeshDetail = hi ? 'hi' : 'near';
    for (const pair of parts) {
      const nextNear = getPartGeom(pair.name, nearDetail, modern);
      if (altAttrs.has(pair.name)) syncWrappedBase(pair.near.mesh.geometry, nextNear);
      else pair.near.mesh.geometry = nextNear;
      if (pair.farGeomOwned && swappableSet.has(pair.name)) {
        const nextFar = getPartGeom(pair.name, 'far', modern);
        if (farAltAttrs.has(pair.name)) syncWrappedBase(pair.far.mesh.geometry, nextFar);
        else pair.far.mesh.geometry = nextFar;
      } else if (!pair.farGeomOwned) {
        const nextFar = getPartGeom(pair.name, 'near', modern);
        if (farAltAttrs.has(pair.name)) syncWrappedBase(pair.far.mesh.geometry, nextFar);
        else pair.far.mesh.geometry = nextFar;
      }
      const tiny = tinyBuckets.get(pair.name);
      if (tiny) syncWrappedBase(tiny.mesh.geometry, getTinyGeom(pair.name, modern));
    }
    layers.get('hand')!.geometry = getPartGeom('hand', nearDetail, modern);
  };

  const show = (): void => {
    syncNightBounce();
    const wantModern = era === 'bayis_shlishi';
    nearHeroPool.setModern(wantModern);
    if (wantModern !== currentModern) {
      currentModern = wantModern;
      syncFigureGeometries(currentModern, currentHi);
    }
    const nextStage = getStage(era, night, holyDay, ezrasNashim);
    stage = nextStage.stage;
    ensureCapacity(stage);
    movingProps.length = 0;
    for (const [name, mesh] of layers) {
      const count = stage.countOf(name);
      mesh.count = count;
      mesh.visible = count > 0;
      if (FOLLOWS[name] || !count) continue;
      if (name in partByName) {
        const pair = partByName[name as FigurePart];
        pair.near.sources.fill(-1);
        pair.far.sources.fill(-1);
        pair.far.mesh.count = 0;
        pair.far.mesh.visible = false;
        const tiny = tinyBuckets.get(name as FigurePart);
        if (tiny) {
          tiny.sources.fill(-1);
          tiny.mesh.count = 0;
          tiny.mesh.visible = false;
        }
        continue;
      }
      if (!MERGED_PROP_LAYERS.has(name)) {
        movingProps.push({ mesh, range: { start: 0, count: 0 } });
      }
      // Whoever is in view sets what he holds in every frame. What belongs to the others would stay where it was last.
      for (let i = 0; i < count; i++) hideSlot(m(name), i);
      const colors = mesh.instanceColor!;
      stage.colors.get(name)!.forEach(([r, g, b], i) => colors.setXYZ(i, r, g, b));
      colors.needsUpdate = true;
    }
    stage.solids(materials).forEach((geometry, i) => {
      if (i === 2) {
        waresGeo = geometry;
        furniture[2]!.geometry = nothing[2]!;
        furniture[2]!.visible = false;
      } else {
        furniture[i]!.geometry = geometry ?? nothing[i]!;
        furniture[i]!.visible = geometry !== null;
      }
    });
    const activeReach = stage.reach;
    const activeBall = activeReach.getBoundingSphere(new THREE.Sphere());
    for (const [, mesh] of layers) {
      mesh.boundingBox = activeReach.clone();
      mesh.boundingSphere = activeBall.clone();
    }
    for (const [, mesh] of farMeshes) {
      mesh.boundingBox = activeReach.clone();
      mesh.boundingSphere = activeBall.clone();
    }
    for (const tiny of tinyBuckets.values()) {
      tiny.mesh.boundingBox = activeReach.clone();
      tiny.mesh.boundingSphere = activeBall.clone();
    }
    contactShadows.boundingBox = activeReach.clone();
    contactShadows.boundingSphere = activeBall.clone();
    for (const target of targets) {
      target.people.length = 0;
      for (const p of stage.people) if (p.station === target.id && stage.shows(p)) target.people.push(p);
      const fixedTargets = stage.targets.get(target.id);
      target.mesh.visible = target.people.length > 0 || !!fixedTargets?.length;
      target.mesh.boundingBox = activeReach.clone();
      target.mesh.boundingSphere = activeBall.clone();
      // `SourcePicker` keeps the box of a mesh until its matrices have a new version.
      target.mesh.instanceMatrix.needsUpdate = true;
    }
    // Evict stale non-active-era stages (and cap same-era variants) AFTER furniture/targets swap.
    evictInactiveStages(nextStage.key);
    if (!night) captain.x = captain.z = 1e6;
    if (group.visible) draw(time);
  };

  const slot = (bucket: PartBucket, source: number, count = 1): number => {
    const i = bucket.count;
    bucket.count += count;
    // The arms, feet or legs of a person are contiguous and have the same colour.
    if (bucket.sources[i] !== source) {
      bucket.sources[i] = source;
      const color = stage.colors.get(bucket.name)![source]!;
      const attr = bucket.mesh.instanceColor!;
      attr.setXYZ(i, color[0], color[1], color[2]);
      for (let k = 1; k < count; k++) attr.setXYZ(i + k, color[0], color[1], color[2]);
      const altAttr = bucket.mesh.geometry.getAttribute('aAltColor') as THREE.InstancedBufferAttribute | undefined;
      if (altAttr) {
        const alt = stage.altColors.get(bucket.name)?.[source] ?? WHITE;
        altAttr.setXYZ(i, alt[0], alt[1], alt[2]);
        for (let k = 1; k < count; k++) altAttr.setXYZ(i + k, alt[0], alt[1], alt[2]);
      }
      bucket.dirty = true;
    }
    return i;
  };
  const bounds = new THREE.Sphere();
  /** The eye of the viewer in amos, and whether `update` was given one. Nobody looks at a viewer who is not given. */
  const viewer = { on: false, x: 0, y: 0, z: 0 };
  /**
   * Turn the head of a person who stands idle a little towards a viewer who is 1.8–7.5 m away and in front of him: at most 15° to the
   * side and 6° up or down. His own turn gives way as his head follows the viewer. The turn is damped by the time between two
   * frames (at most 0.1 s), so it never jumps, and a person who nobody sets as `pose.watch` only eases back to nothing.
   */
  const glance = (p: Person, t: number): void => {
    const dt = clamp(t - p.lookT, 0, 0.1);
    p.lookT = t;
    let yaw = 0;
    let pitch = 0;
    let weight = 0;
    if (viewer.on && pose.watch > 0) {
      const dx = viewer.x - pose.x;
      const dz = viewer.z - pose.z;
      const dy = viewer.y - (pose.y + (JOINTS[p.kind].neck + 0.3) * p.size);
      const across = hypot(dx, dz);
      const metres = hypot(across, dy) * AMAH;
      // The body faces (sin yaw, cos yaw). `ahead` is the cosine of the angle between that and the viewer.
      const ahead = across > 1e-6 ? (dx * sin(pose.yaw) + dz * cos(pose.yaw)) / hypot(across, dy) : 0;
      weight = pose.watch * smoothstep(metres, 1.5, 1.8) * (1 - smoothstep(metres, 7, 7.5)) * smoothstep(ahead, 0.25, 0.45);
      let turn = atan2(dx, dz) - pose.yaw;
      turn -= TAU * Math.round(turn / TAU);
      yaw = clamp(turn, -0.26, 0.26) * weight;
      pitch = clamp(atan2(-dy, across), -0.1, 0.1) * weight;
    }
    const k = 1 - Math.exp(-4.5 * dt);
    p.lookYaw += (yaw - p.lookYaw) * k;
    p.lookPitch += (pitch - p.lookPitch) * k;
    p.lookWeight += (weight - p.lookWeight) * k;
    // Once it has eased back, it is exactly nothing again, and the person is left alone.
    if (weight === 0 && abs(p.lookYaw) < 1e-5 && abs(p.lookPitch) < 1e-5 && p.lookWeight < 1e-4) p.lookYaw = p.lookPitch = p.lookWeight = 0;
    pose.twist = pose.twist * (1 - 0.85 * p.lookWeight) + p.lookYaw;
    pose.nod += p.lookPitch;
  };
  const setViewer = (at: THREE.Vector3 | undefined): void => {
    viewer.on = at !== undefined;
    if (at) {
      viewer.x = at.x / AMAH;
      viewer.y = at.y / AMAH;
      viewer.z = at.z / AMAH;
    }
  };
  /** Evaluate one person's base pose at time `t`. Set `mutateState = false` for read-only mid-frame queries. */
  const evaluatePersonPose = (p: Person, t: number, mutateState = true): number => {
    const { home } = p;
    pose.x = home.x; pose.y = home.y; pose.z = home.z; pose.yaw = home.turn;
    pose.lean = pose.side = pose.low = pose.twist = pose.nod = pose.tilt = pose.go = pose.steps = pose.rightUp = pose.leftUp = pose.stairs = pose.breath = 0;
    pose.reach = 0.56;
    pose.stance = p.legs >= 0 ? 0.04 : 0.14;
    pose.watch = 0;
    pose.hasProp = p.then !== null;
    pose.rawSteps = 0;
    pose.customHands = 0;
    pose.lookTarget = null;
    if (p.kind === 'robe' || p.kind === 'kapote' || p.kind === 'shirt' || p.kind === 'sacredRobe' || p.kind === 'womanDress') hands(-0.45, 1.42, 0.16, 0.45, 1.42, 0.16);
    else if (p.kind === 'seated' || p.kind === 'sacredSeated') hands(-0.24, 1.36, 0.48, 0.24, 1.34, 0.46);
    else hands(-0.24, 0.72, 0.5, 0.24, 0.7, 0.5);
    const canSteer = p.feet >= 0 && p.station !== 'har_metzora_nikanor';
    const canTalkHalt = canSteer && p.station !== 'har_watch_24_posts';
    let talkBlend = viewer.on ? (t < p.talkT ? 0 : p.talkBlend) : 0;
    let timeLag = viewer.on ? (t < p.talkT ? 0 : p.timeLag) : 0;
    let actT = t;
    if (viewer.on && canTalkHalt) {
      const dtTalk = p.talkT < -1e6 ? 0 : clamp(t - p.talkT, 0, 0.1);
      const wantTalk = p.reactUntil > t ? 1 : 0;
      talkBlend += (wantTalk - talkBlend) * (1 - Math.exp(-5.5 * dtTalk));
      if (talkBlend < 1e-3 && wantTalk === 0) talkBlend = 0;
      if (talkBlend > 1e-3) timeLag = min(12, timeLag + dtTalk * talkBlend);
      else if (timeLag > 0) timeLag = max(0, timeLag - dtTalk * 0.16);
      actT = t - timeLag;
      if (mutateState) {
        p.talkT = t;
        p.talkBlend = talkBlend;
        p.timeLag = timeLag;
      }
    }
    p.act(actT);
    // Size- and age-normalized stride steps kept continuous across flat ground and stairs (zero phase jump).
    if (p.feet >= 0 && pose.go > 0.02 && p.station !== 'har_metzora_nikanor') {
      const cadence = p.ageGroup === 'elder' ? 0.90 : p.ageGroup === 'youth' ? 1.04 : 1.0;
      pose.reach *= lerp(cadence, 1, pose.stairs);
      pose.steps /= max(0.55, p.size) * cadence;
      const oldA = pose.rawSteps * TAU;
      const newA = pose.steps * TAU;
      if (abs(newA - oldA) > 1e-5) {
        pose.side += 0.018 * pose.go * (sin(newA) - sin(oldA));
        pose.twist += 0.05 * pose.go * (sin(newA) - sin(oldA));
        if ((pose.customHands & 1) === 0) pose.rz += 0.3 * pose.go * (cos(oldA) - cos(newA));
        if ((pose.customHands & 2) === 0) pose.lz -= 0.3 * pose.go * (cos(oldA) - cos(newA));
      }
    }
    if (p.stoop) {
      pose.lean += p.stoop;
      pose.nod -= p.stoop * 0.45;
    }
    // Player-responsive social awareness (strictly gated on viewer.on so deterministic renders are 100% pure).
    if (viewer.on) {
      if (canSteer) {
        const walkYaw = pose.yaw;
        // Smooth pause/turn during Character Card reaction (skip watch patrol so captain stays synced with watch posts).
        if (canTalkHalt && talkBlend > 1e-3) {
          pose.go *= 1 - talkBlend;
          const toViewer = atan2(viewer.x - pose.x, viewer.z - pose.z);
          pose.yaw = turnTo(pose.yaw, toViewer, talkBlend * 0.88);
          if (p.personaId === 'hakafah_mourner' || p.personaId === 'hakafah_menudeh') {
            pose.nod = lerp(pose.nod, 0.06 + 0.1 * sin(t * 2.4), talkBlend);
            pose.lean = lerp(pose.lean, 0.01, talkBlend);
          } else {
            pose.nod += 0.12 * talkBlend * (0.5 + 0.5 * sin(t * 2.6));
          }
          pose.watch = 1;
        } else if (!canTalkHalt && p.reactUntil > t) {
          const kReact = during(p.reactUntil - t, 0, 6.5, 0.75);
          pose.nod += 0.12 * kReact * (0.5 + 0.5 * sin(t * 2.6));
          pose.watch = 1;
        }
        // Damped lateral personal-space steering across all moving stations (zero teleport/flip-flop, bridge-clamped).
        let avoidOff = t < p.avoidT ? 0 : p.avoidOff;
        let avoidSide = p.avoidSide;
        const dtAvoid = p.avoidT < -1e6 ? 0 : clamp(t - p.avoidT, 0, 0.1);
        let desired = 0;
        if (pose.go > 0.15) {
          const vdx = viewer.x - pose.x;
          const vdz = viewer.z - pose.z;
          const fwd = vdx * sin(walkYaw) + vdz * cos(walkYaw);
          const lat = vdx * cos(walkYaw) - vdz * sin(walkYaw);
          if (abs(avoidOff) < 0.08) avoidSide = lat >= 0 ? -1 : 1;
          const aheadEnv = smoothstep(fwd, -1.6, 0.4) * (1 - smoothstep(fwd, 3.8, 6.2));
          const latEnv = 1 - smoothstep(abs(lat), 0.9, 2.5);
          const maxClear = p.station === 'har_hakafah_pilgrims' ? 0.95 : 0.55;
          desired = aheadEnv * latEnv * maxClear * (1 - pose.stairs) * avoidSide;
        }
        const prevOff = avoidOff;
        const dampRate = pose.stairs > 0.05 ? 12.0 : 5.0;
        avoidOff += (desired - avoidOff) * (1 - Math.exp(-dampRate * dtAvoid));
        if (desired === 0 && abs(avoidOff) < 1e-4) avoidOff = 0;
        if (mutateState) {
          p.avoidT = t;
          p.avoidOff = avoidOff;
          p.avoidSide = avoidSide;
        }
        if (avoidOff !== 0) {
          const latVel = dtAvoid > 1e-4 ? (avoidOff - prevOff) / dtAvoid : 0;
          pose.x += cos(walkYaw) * avoidOff;
          pose.z -= sin(walkYaw) * avoidOff;
          const moveEnv = smoothstep(pose.go, 0.05, 0.25);
          pose.yaw += clamp(atan2(latVel, max(0.9, 1.8 * pose.go)), -0.34, 0.34) * moveEnv;
        }
      } else if (p.reactUntil > t) {
        // Active Character Card reaction for stationary figures: turn gently toward viewer, lift head, nod.
        const kReact = during(p.reactUntil - t, 0, 6.5, 0.75);
        const toViewer = atan2(viewer.x - pose.x, viewer.z - pose.z);
        pose.yaw = turnTo(pose.yaw, toViewer, kReact * 0.85);
        if (p.personaId === 'hakafah_mourner' || p.personaId === 'hakafah_menudeh') {
          pose.nod = lerp(pose.nod, 0.06 + 0.1 * sin(t * 2.4), kReact);
          pose.lean = lerp(pose.lean, 0.01, kReact);
        } else {
          pose.nod += 0.12 * kReact * (0.5 + 0.5 * sin(t * 2.6));
        }
        pose.watch = 1;
      }
    }
    // Only lift figures standing on the 15 semicircular steps (outside the straight gate-stair notch |z| >= NASHIM_STEPS.notch).
    if (ezrasNashim && era === 'bayis_shlishi' && pose.x >= 100 && pose.x <= 121.2 && abs(pose.z) >= NASHIM_STEPS.notch && abs(pose.z) <= 21.2 && pose.y < 4.02) {
      const r = hypot(pose.x - 100, pose.z);
      if (r <= 11.2) pose.y = max(pose.y, 4.02);
      else if (r <= 20.5) {
        const stepIdx = Math.ceil((r - 11.2) / 0.62);
        pose.y = max(pose.y, 4.02 - (stepIdx * (4.02 - 0.30)) / 15);
      }
    }
    return actT;
  };
  const torchGrip = new THREE.Vector3();
  /** Set the parts of one person from `pose`. */
  const place = (p: Person, frustum: THREE.Frustum | undefined, detailDepth: number, alreadyTestedVisible: boolean): void => {
    const f = frame;
    const { size, widthScale } = p;
    const joints = JOINTS[p.kind];
    const c = cos(pose.yaw);
    const s = sin(pose.yaw);
    // With each step the body rises a little over the foot that stands; stationary figures breathe subtly (~0.014 m).
    const rise = (pose.go ? pose.go * 0.035 * (1 - cos(pose.steps * TAU * 2)) * 0.5 : 0) + pose.breath;
    f.xx = c; f.xz = -s; f.zx = s; f.zz = c;
    f.yx = s * pose.lean + c * pose.side; f.yz = c * pose.lean - s * pose.side; f.yy = 1 - 0.4 * pose.lean * pose.lean;
    f.x = pose.x; f.y = pose.y; f.z = pose.z; f.size = size;
    p.x = pose.x; p.y = pose.y; p.z = pose.z; p.yaw = pose.yaw;
    // Per-person frustum cull and distance-tier selection (far vs near).
    let useFar = false;
    let viewDist = 0;
    if (frustum) {
      bounds.center.set(f.x * AMAH, (f.y + 1.8 * size) * AMAH, f.z * AMAH);
      bounds.radius = 3.2 * size * AMAH;
      if (!alreadyTestedVisible && !frustum.intersectsSphere(bounds)) return;
      viewDist = frustum.planes[5]!.distanceToPoint(bounds.center);
      useFar = viewDist >= detailDepth + bounds.radius;
    }
    // Grounded contact AO disc 0.015 m above active ground elevation for EVERY standing, seated, walking, and promoted figure.
    if (aoCount < contactShadowCap) {
      const ao = aoCount++ * 16;
      const aoW = (p.kind === 'seated' || p.kind === 'grounded' || p.kind === 'sacredSeated' ? 1.18 : 0.92) * size * widthScale;
      const aoD = (p.kind === 'seated' || p.kind === 'grounded' || p.kind === 'sacredSeated' ? 1.18 : 0.78) * size * widthScale;
      column(aoMatrices, ao, c * aoW, 0, -s * aoW);
      column(aoMatrices, ao + 4, 0, 1, 0);
      column(aoMatrices, ao + 8, s * aoD, 0, c * aoD);
      column(aoMatrices, ao + 12, f.x, f.y + 0.015 / AMAH, f.z);
    }
    const { fire } = p;
    if (fire) {
      const raised = pose.ry > 1.6;
      if (p.promoted && pose.torchGrip) {
        // The sculpted hand already includes the body lean. Use its rigid frame for both shaft and firelight.
        f.yx = f.yz = 0;
        f.yy = 1;
        pose.rx = torchGrip.x; pose.ry = torchGrip.y; pose.rz = torchGrip.z;
      }
      if (fire.own) toMount(pose.rx + FLAME_AT[0], pose.ry + FLAME_AT[1], pose.rz + FLAME_AT[2], fire.flames);
      if (p.promoted) firelight.hero(p.personKey, fire, raised);
    }
    if (p.promoted) return;
    // From afar the warm `uNightBounce` is enough.
    const nearFire = useFar ? null : fire;
    const skipFarLimbs = useFar && viewDist > 160;
    const skipFarProps = useFar && viewDist > 160;
    const tinyBucket = skipFarLimbs ? tinyBuckets.get(p.kind) : undefined;
    const bodyBucket = tinyBucket ?? (useFar ? partByName[p.kind].far : partByName[p.kind].near);
    const body = bodyBucket.matrices;
    let o = slot(bodyBucket, p.body) * 16;
    // One who goes down to the ground is shorter, and his robe spreads a little. Width scales independently of height.
    const tall = 1 - pose.low;
    const wide = (1 + 0.25 * pose.low) * size * widthScale;
    column(body, o, c * wide, 0, -s * wide);
    // On stairs the lower foot stands below the body. A robe or a dress then hangs down to that stair, and its neck stays where it is.
    const drop = p.feet >= 0 && p.legs < 0 ? min(0, pose.rightUp, pose.leftUp) : 0;
    const hang = tall * (1 - drop / (joints.neck * tall * size)) * size;
    column(body, o + 4, f.yx * hang, f.yy * (1 + rise * 0.3) * hang, f.yz * hang);
    column(body, o + 8, s * wide, 0, c * wide);
    // Stationary figures have no separate feet. Rest the actual hem on the
    // pavement, retaining the clearance above the soles of walking figures.
    let hem = 0;
    if (p.feet < 0 && (era === 'bayis_sheni' || era === 'bayis_sheni_ezra')) {
      const geometry = bodyBucket.mesh.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      hem = geometry.boundingBox!.min.y * body[o + 5]!;
    }
    column(body, o + 12, f.x, f.y - hem + drop, f.z);
    if (nearFire) firelight.part(bodyBucket.mesh.geometry, body, o / 16, bodyBucket.mesh.instanceColor, nearFire);

    out[0] = 0; out[1] = joints.neck * tall + rise; out[2] = joints.neckAt;
    lift(out);
    const yaw = pose.yaw + pose.twist;
    const cy = cos(yaw);
    const sy = sin(yaw);
    const cp = cos(pose.nod);
    const sp = sin(pose.nod);
    const cr = cos(pose.tilt);
    const sr = sin(pose.tilt);
    // Turn about Y, then about X, then about Z. Beyond 160 m skip sub-pixel far head props so far-props batch stays lean.
    if (!skipFarProps) {
      const headBucket = useFar ? partByName[p.face].far : partByName[p.face].near;
      const head = headBucket.matrices;
      o = slot(headBucket, p.head) * 16;
      column(head, o, (cy * cr + sy * sp * sr) * size, cp * sr * size, (-sy * cr + cy * sp * sr) * size);
      column(head, o + 4, (-cy * sr + sy * sp * cr) * size, cp * cr * size, (sy * sr + cy * sp * cr) * size);
      column(head, o + 8, sy * cp * size, -sp * size, cy * cp * size);
      column(head, o + 12, out[0]!, out[1]!, out[2]!);
      if (nearFire) firelight.part(headBucket.mesh.geometry, head, o / 16, headBucket.mesh.instanceColor, nearFire);
    }

    if (p.arms >= 0 && !skipFarLimbs) {
      const armBucket = useFar ? partByName.arm.far : partByName.arm.near;
      const sleeveBucket = useFar ? partByName.sleeve.far : partByName.sleeve.near;
      shoulder[1] = joints.shoulder * tall + rise;
      const first = slot(armBucket, p.arms, 2);
      arm(armBucket.matrices, sleeveBucket.matrices, first, -1, joints);
      shoulder[1] = joints.shoulder * tall + rise;
      arm(armBucket.matrices, sleeveBucket.matrices, first + 1, 1, joints);
      if (nearFire) for (let i = first; i < first + 2; i++) {
        firelight.part(armBucket.mesh.geometry, armBucket.matrices, i, armBucket.mesh.instanceColor, nearFire);
        firelight.part(sleeveBucket.mesh.geometry, sleeveBucket.matrices, i, sleeveBucket.mesh.instanceColor, nearFire);
        firelight.part(layers.get('hand')!.geometry, sleeveBucket.matrices, i, null, nearFire);
      }
    }
    if (p.feet >= 0 && !skipFarLimbs) setFeet(p, p.feet, useFar, nearFire);
    else if (p.soles >= 0 && !skipFarLimbs) setFeet(p, p.soles, useFar, nearFire);
  };

  /** Set both feet, and the trouser legs of one who wears them. A leg runs from the hip to the ankle of its own foot, so the two cannot come apart. */
  const setFeet = (p: Person, source: number, useFar: boolean, nearFire: Fire | null): void => {
    const f = frame;
    const { size } = p;
    const [c, s] = [f.xx, f.zx];
    const footBucket = useFar ? partByName.foot.far : partByName.foot.near;
    const feet = footBucket.matrices;
    const first = slot(footBucket, source, 2);
    const legBucket = p.legs < 0 ? null : useFar ? partByName.leg.far : partByName.leg.near;
    const firstLeg = legBucket ? slot(legBucket, p.legs, 4) : 0;
    // The body goes on at its own pace. Under a long hem nobody sees that the step is shorter.
    pose.reach = min(pose.reach, p.stride / size);
    const low = min(0, pose.rightUp, pose.leftUp);
    for (let i = 0; i < 2; i++) {
      const a = euclideanModulo(pose.steps + i * 0.5, 1);
      const swing = a < 0.6 ? 0 : (a - 0.6) / 0.4;
      // The heel comes up first, and the toes do not go into the ground. A foot that takes a short step tilts less.
      const pitch = swing ? 0.55 * min(1, pose.reach / 0.56) * sin(TAU * swing) * pose.go : 0;
      const high = max(0.15 * sin(PI * swing) * pose.go, FOOT.toes * sin(pitch)) * size + (i ? pose.leftUp : pose.rightUp);
      let z = footAhead(i, a) * size;
      if (p.skirt) {
        // Only a foot on the ground may show its toes. One that is lifted, or stands on a higher stair, stays inside the skirt, which is narrower up there.
        const up = high - low + FOOT.toes * max(0, -sin(pitch)) * size;
        const inside = p.skirt * 0.93 * (1 - 0.29 * up / size) - (FOOT.toes + 0.03) * size;
        z = min(z, lerp(p.stride, min(p.stride, inside), smoothstep(up / size, 0, 0.08)));
      }
      const x = (i ? 0.17 : -0.17) * size;
      const ct = cos(pitch) * size;
      const st = sin(pitch) * size;
      // The shin goes up to the knee below the robe: backwards from the foot in front, and forwards from the one behind.
      let up = st - 1.1 * z;
      if (legBucket) {
        // Side, height and way ahead, from the middle of the ground below him. The hip leans and sways with the body.
        const tall = (1 - pose.low) * HIP * size;
        const hx = (i ? 0.162 : -0.162) * p.widthScale * size + pose.side * tall;
        const hy = f.yy * tall;
        const hz = pose.lean * tall;
        const ay = high + ANKLE.up * ct + ANKLE.back * st;
        let az = z + ANKLE.up * st - ANKLE.back * ct;
        const dy = hy - ay;
        const dz = hz - az;
        const reach = max(1e-4, long(hx - x, dy, dz));
        // Two halves of equal length, which bend ahead at the knee. Below a kapote nobody sees the knee, and it would come through the cloth.
        const half = LEG * 0.5 * size;
        const bend = min(p.kind === 'kapote' ? 0.03 * size : 0.4 * size, sqrt(max(0, half * half - reach * reach * 0.25)));
        const flat = max(1e-4, hypot(dy, dz));
        const kx = (hx + x) * 0.5;
        const ky = ay + dy * 0.5 - (dz / flat) * bend;
        const kz = az + dz * 0.5 + (dy / flat) * bend;
        // The ankle leans with the shin, inside the cuff.
        up = clamp((kz - az) / max(0.2 * size, ky - ay), -0.8, 0.8) * ct;
        az = z + ANKLE.up * up - ANKLE.back * ct;
        hip[0] = f.x + c * hx + s * hz; hip[1] = f.y + hy; hip[2] = f.z - s * hx + c * hz;
        knee[0] = f.x + c * kx + s * kz; knee[1] = f.y + ky; knee[2] = f.z - s * kx + c * kz;
        ankle[0] = f.x + c * x + s * az; ankle[1] = f.y + ay; ankle[2] = f.z - s * x + c * az;
        const j = firstLeg + i * 2;
        // Both lengths run on past the knee until their front edges meet, as in a mitre. The more the knee bends, the longer that way is.
        const lap = KNEE_LAP + KNEECAP * bend / max(0.5 * reach, 0.5 * half);
        limb(legBucket.matrices, j, knee, hip, THIGH, lap, KNEE_LAP);
        limb(legBucket.matrices, j + 1, ankle, knee, SHIN, 0, lap);
        if (nearFire) for (let n = j; n < j + 2; n++) firelight.part(legBucket.mesh.geometry, legBucket.matrices, n, legBucket.mesh.instanceColor, nearFire);
      }
      // The feet do not lean with the body.
      const o = (first + i) * 16;
      column(feet, o, c * size, 0, -s * size);
      column(feet, o + 4, s * up, ct, c * up);
      column(feet, o + 8, s * ct, -st, c * ct);
      column(feet, o + 12, f.x + c * x + s * z, f.y + high, f.z - s * x + c * z);
    }
  };

  /** Bend one arm so that the hand comes to a place. The elbow goes down, outwards and a little back. `shoulder` has its height already. */
  const arm = (armMats: Matrices, sleeveMats: Matrices, slotIdx: number, side: -1 | 1, joints: (typeof JOINTS)[Body]): void => {
    const sx = side * joints.wide;
    const sy = shoulder[1]!;
    const sz = joints.back;
    let dx = (side < 0 ? pose.rx : pose.lx) - sx;
    let dy = (side < 0 ? pose.ry : pose.ly) - sy;
    let dz = (side < 0 ? pose.rz : pose.lz) - sz;
    const full = long(dx, dy, dz);
    const d = min(UPPER + FORE - 0.01, max(0.3, full));
    dx /= full || 1; dy /= full || 1; dz /= full || 1;
    const along = (UPPER * UPPER - FORE * FORE + d * d) / (2 * d);
    const bend = sqrt(max(0, UPPER * UPPER - along * along));
    let ex = side * 0.26;
    let ey = -1;
    let ez = -0.4;
    const dot = ex * dx + ey * dy + ez * dz;
    ex -= dot * dx; ey -= dot * dy; ez -= dot * dz;
    const l = max(1e-4, long(ex, ey, ez));
    shoulder[0] = sx; shoulder[2] = sz;
    elbow[0] = sx + dx * along + (ex / l) * bend; elbow[1] = sy + dy * along + (ey / l) * bend; elbow[2] = sz + dz * along + (ez / l) * bend;
    wrist[0] = sx + dx * d; wrist[1] = sy + dy * d; wrist[2] = sz + dz * d;
    lift(shoulder); lift(elbow); lift(wrist);
    span(armMats, slotIdx, shoulder, elbow, 1);
    span(sleeveMats, slotIdx, elbow, wrist, 1);
  };

  const commitBucket = (bucket: PartBucket): void => {
    bucket.mesh.count = bucket.count;
    bucket.mesh.visible = bucket.count > 0;
    if (bucket.dirty) {
      bucket.mesh.instanceColor!.needsUpdate = true;
      const altAttr = bucket.mesh.geometry.getAttribute('aAltColor') as THREE.InstancedBufferAttribute | undefined;
      if (altAttr) altAttr.needsUpdate = true;
      bucket.dirty = false;
    }
    if (bucket.count > 0) {
      const attribute = bucket.mesh.instanceMatrix;
      attribute.clearUpdateRanges();
      bucket.range.count = bucket.count * 16;
      attribute.updateRanges.push(bucket.range);
      attribute.needsUpdate = true;
    }
  };

  // Where the camera of this `draw` stands against the outer walls. `wallOccludes` reads it, so that one function
  // serves every frame and `draw` makes no closure.
  const wallView = { east: false, west: false, north: false, south: false, x: 0, y: 999, z: 0 };
  const wallOccludes = (px: number, py: number, pz: number): boolean => {
    if (wallView.east && px < 245) {
      const u = (250 - px) / (wallView.x - px);
      const yAtWall = py + (wallView.y - py) * u;
      const zAtWall = pz + (wallView.z - pz) * u;
      const az = Math.abs(zAtWall);
      // Open passage through the East Gate (|z| <= 5.5, y < 20).
      if (az <= 5.5 && yAtWall < 20) return false;
      const crest = az <= 12.5 ? 25 : (az >= 26 && az <= 196 ? 14 : 6);
      if (yAtWall < crest) return true;
    }
    if (wallView.west && px > -245) {
      const u = (-250 - px) / (wallView.x - px);
      const yAtWall = py + (wallView.y - py) * u;
      const zAtWall = pz + (wallView.z - pz) * u;
      const az = Math.abs(zAtWall);
      const crest = az >= 26 && az <= 196 ? 14 : 6;
      if (yAtWall < crest) return true;
    }
    if (wallView.north && pz > -245) {
      const u = (-250 - pz) / (wallView.z - pz);
      const yAtWall = py + (wallView.y - py) * u;
      const xAtWall = px + (wallView.x - px) * u;
      const ax = Math.abs(xAtWall);
      if (ax <= 5.5 && yAtWall < 20) return false;
      const crest = ax <= 12.5 ? 25 : (ax >= 26 && ax <= 196 ? 14 : 6);
      if (yAtWall < crest) return true;
    }
    if (wallView.south && pz < 245) {
      const u = (250 - pz) / (wallView.z - pz);
      const yAtWall = py + (wallView.y - py) * u;
      const xAtWall = px + (wallView.x - px) * u;
      const ax = Math.abs(xAtWall);
      if (ax <= 5.5 && yAtWall < 20) return false;
      const crest = ax <= 12.5 ? 25 : (ax >= 26 && ax <= 196 ? 14 : 6);
      if (yAtWall < crest) return true;
    }
    return false;
  };
  const heroViewerWorld = new THREE.Vector3();
  const draw = (t: number, frustum?: THREE.Frustum, detailDepth = 0, camXAmos = 0, camYAmos = 999, camZAmos = 0): void => {
    const { acts, people } = stage;
    // Perf Round 9: when viewing from strictly outside a solid Har HaBayis outer wall/gate/chamber belt
    // (e.g. akiva_spring at x=372, y=16), cull people and low interior market stalls occluded behind the wall.
    const checkOuterEastWall = era === 'bayis_shlishi' && camXAmos > 252 && camYAmos < 28;
    const checkOuterWestWall = era === 'bayis_shlishi' && camXAmos < -252 && camYAmos < 28;
    const checkOuterNorthWall = era === 'bayis_shlishi' && camZAmos < -252 && camYAmos < 28;
    const checkOuterSouthWall = era === 'bayis_shlishi' && camZAmos > 252 && camYAmos < 28;
    wallView.east = checkOuterEastWall;
    wallView.west = checkOuterWestWall;
    wallView.north = checkOuterNorthWall;
    wallView.south = checkOuterSouthWall;
    wallView.x = camXAmos;
    wallView.y = camYAmos;
    wallView.z = camZAmos;
    const courtStallsOccluded =
      (checkOuterEastWall && camYAmos < 24 && Math.abs(camZAmos) > 10)
      || (checkOuterWestWall && camYAmos < 24)
      || (checkOuterNorthWall && camYAmos < 24 && Math.abs(camXAmos) > 10)
      || (checkOuterSouthWall && camYAmos < 24 && Math.abs(camXAmos) > 10);
    for (const pair of parts) {
      pair.near.count = 0;
      pair.far.count = 0;
    }
    for (const tiny of tinyBuckets.values()) tiny.count = 0;
    aoCount = 0;
    firelight.begin(t);
    nearHeroPool.beginFrame(
      t,
      currentModern,
      viewer.on ? heroViewerWorld.set(viewer.x * AMAH, 1.65, viewer.z * AMAH) : undefined,
    );
    for (let i = 0; i < acts.length; i++) acts[i]!(t);
    for (let i = 0; i < people.length; i++) {
      const p = people[i]!;
      if (!stage.shows(p)) {
        p.promoted = false;
        continue;
      }
      if ((checkOuterEastWall || checkOuterWestWall || checkOuterNorthWall || checkOuterSouthWall)
        && wallOccludes(p.x, p.y + 3.6 * p.size, p.z)) continue;
      // Pre-cull stationary people (~200+ seated judges, disciples, guards) BEFORE running pose math `p.act(t)`.
      let testedVisible = false;
      if (frustum && p.feet < 0) {
        bounds.center.set(p.x * AMAH, (p.y + 1.8 * p.size) * AMAH, p.z * AMAH);
        bounds.radius = p.boundR;
        if (!frustum.intersectsSphere(bounds)) continue;
        testedVisible = true;
      }
      // Smooth click-to-talk halt & lag catch-up for walking people (strictly gated on viewer.on).
      if (!viewer.on) {
        p.avoidOff = 0;
        p.avoidSide = 1;
        p.avoidT = -1e9;
        p.talkBlend = 0;
        p.timeLag = 0;
        p.talkT = -1e9;
        p.lookYaw = 0;
        p.lookPitch = 0;
        p.lookWeight = 0;
        p.lookT = -1e9;
      }
      const actT = evaluatePersonPose(p, t, true);
      // Only a person who has been set to watch, or whose head has not yet come back, is touched. Everyone else is as he always was.
      if (pose.watch > 0 || p.lookWeight > 1e-4 || p.lookYaw !== 0 || p.lookPitch !== 0) glance(p, t);
      const refX = frustum ? camXAmos : viewer.x;
      const refY = frustum ? camYAmos : 3;
      const refZ = frustum ? camZAmos : viewer.z;
      const viewDistM = frustum || viewer.on
        ? Math.hypot(pose.x - refX, pose.y + 1.8 * p.size - refY, pose.z - refZ) * AMAH
        : 999;
      let heroVis = testedVisible;
      if (!heroVis && frustum) {
        bounds.center.set(pose.x * AMAH, (pose.y + 1.8 * p.size) * AMAH, pose.z * AMAH);
        bounds.radius = 3.2 * p.size * AMAH;
        heroVis = frustum.intersectsSphere(bounds);
      } else if (!frustum) {
        heroVis = viewer.on;
      }
      pose.torchGrip = p.fire?.own ? torchGrip.set(pose.rx, pose.ry, pose.rz) : null;
      p.promoted = nearHeroPool.updateCandidate(p, pose, viewDistM, heroVis);
      place(p, frustum, detailDepth, testedVisible);
      const heroOwnsProp = p.promoted && (p.personaId === 'ish_har_habayis' || (!p.isWoman && (p.kind === 'seated' || p.kind === 'sacredSeated')));
      pose.hasProp = p.then !== null && !heroOwnsProp;
      if (p.then) p.then(actT);
    }
    nearHeroPool.endFrame();
    firelight.end();
    // Sleeves use the same dye and the same order as upper arms.
    partByName.sleeve.near.count = partByName.arm.near.count;
    partByName.sleeve.far.count = partByName.arm.far.count;
    for (const pair of parts) {
      commitBucket(pair.near);
      commitBucket(pair.far);
    }
    for (const tiny of tinyBuckets.values()) commitBucket(tiny);
    for (const { mesh, leader, isFar, name } of followers) {
      mesh.count = leader.count;
      mesh.visible = name !== 'patch' && mesh.count > 0 && !(isFar && (MATERIAL_OF[name] === 'cloth' || MATERIAL_OF[name] === 'matte'));
    }
    contactShadows.count = aoCount;
    contactShadows.visible = aoCount > 0;
    if (aoCount > 0) {
      const aoAttr = contactShadows.instanceMatrix;
      aoAttr.clearUpdateRanges();
      aoRange.count = aoCount * 16;
      aoAttr.updateRanges.push(aoRange);
      aoAttr.needsUpdate = true;
    }
    // Only a live frame (one that was given a viewer) may use the GPU path. Exact capture and export never do.
    const gpuCrowd = gpuCrowdAllowed && viewer.on;
    farClothBatch.update(farClothSources, null, gpuCrowd);
    farMatteBatch.update(farMatteSources, courtStallsOccluded ? null : waresGeo, gpuCrowd);
    // Upload prop matrices that are in use.
    for (let i = 0; i < movingProps.length; i++) {
      const { mesh, range } = movingProps[i]!;
      if (!mesh.count) continue;
      const attribute = mesh.instanceMatrix;
      attribute.clearUpdateRanges();
      range.count = mesh.count * 16;
      attribute.updateRanges.push(range);
      attribute.needsUpdate = true;
    }
  };

  yield;
  show();
  yield;

  const personOf = (personKey: string): Person | undefined => stage.people.find((one) => one.personKey === personKey && stage.shows(one));

  const applyQuality = (next: QualityPreset): void => {
    quality = next;
    heroTierGiven = true;
    nearHeroPool.setQuality(next);
    firelight.reset();
    nearPx = NEAR_PX_BY_QUALITY[next];
    const castBodyHead = next === 'high' || next === 'ultra';
    const castUltraArms = next === 'ultra';
    if (castBodyHead !== currentHi) {
      currentHi = castBodyHead;
      syncFigureGeometries(currentModern, currentHi);
    }
    for (const [name, mesh] of layers) {
      if (BODY_HEAD_SHADOW_LAYERS.has(name)) {
        mesh.castShadow = castBodyHead;
        mesh.receiveShadow = true;
      } else if (ULTRA_EXTRA_SHADOW_LAYERS.has(name)) {
        mesh.castShadow = castUltraArms;
        mesh.receiveShadow = true;
      } else {
        mesh.castShadow = false;
      }
    }
    const clothMat = own.cloth as THREE.MeshStandardMaterial;
    const matteMat = own.matte as THREE.MeshStandardMaterial;
    const lib = materials as ({ linen?: THREE.MeshStandardMaterial } & Partial<MaterialLibrary>) | undefined;
    const clothBump = (next === 'ultra' || next === 'high') ? (lib?.linen?.bumpMap ?? lib?.tashbetzLinen?.map ?? null) : null;
    if (clothMat.bumpMap !== clothBump) {
      clothMat.bumpMap = clothBump;
      clothMat.needsUpdate = true;
    }
    clothMat.bumpScale = clothBump ? (next === 'ultra' ? 0.008 : 0.006) : 0;
    clothMat.roughness = next === 'ultra' ? 0.86 : next === 'high' ? 0.88 : 0.90;
    farClothMat.roughness = clothMat.roughness;
    matteMat.roughness = next === 'ultra' ? 0.74 : next === 'high' ? 0.78 : 0.84;
    (own.patch as THREE.MeshBasicMaterial).opacity = castBodyHead ? 0.78 : 1.0;
    contactShadowMat.opacity = castBodyHead ? 0.22 : 0.30;
    if (group.visible) draw(time);
  };

  return {
    group,
    setEra(next) {
      if (next === era || disposed) return;
      era = next;
      show();
    },
    setTimeOfDay(preset) {
      const dark = preset === 'twilight';
      if (dark === night || disposed) return;
      night = dark;
      show();
    },
    setHolyDay(next) {
      if (next === holyDay || disposed) return;
      holyDay = next;
      show();
    },
    setEzrasNashim(included) {
      if (included === ezrasNashim || disposed) return;
      ezrasNashim = included;
      if (era === 'bayis_shlishi') show();
      else if (group.visible) draw(time);
    },
    setSheniChambersOrder(order) {
      if ((order === 'rambam') === gazisInNorth || disposed) return;
      gazisInNorth = order === 'rambam';
      if (era === 'bayis_sheni') show();
    },
    setLishkasHaEtzLayout(_layout) {
      // All Bayis Sheni stations (NE Lishkas HaEtzim inspectors, Sanhedrin, and watch rounds) stay strictly clear of
      // both inline_south_row and Abba Shaul's shared_roof_rear extension (x ∈ [-13, 3], z ∈ [67.5, 76.5]).
    },
    setStationHidden(id, hidden) {
      if (disposed) return;
      const has = hiddenStations.has(id);
      if (hidden === has) return;
      if (hidden) hiddenStations.add(id);
      else hiddenStations.delete(id);
      show();
    },
    setStrikeListener(cb) {
      strikeListener = cb;
    },
    interactWithPerson(personKey) {
      const p = personOf(personKey);
      if (!p || disposed) return false;
      p.reactUntil = time + 6.5;
      if (p.personaId === 'hakafah_mourner' || p.personaId === 'hakafah_menudeh') p.phaseKey = 'comforted';
      return true;
    },
    getPersonWorldState(personKey, elapsed, viewerWorldPos) {
      const p = personOf(personKey);
      if (!p || disposed) return null;
      if (elapsed !== undefined && group.visible) {
        const prevOn = viewer.on;
        const prevX = viewer.x;
        const prevY = viewer.y;
        const prevZ = viewer.z;
        try {
          if (viewerWorldPos !== undefined) setViewer(viewerWorldPos);
          evaluatePersonPose(p, elapsed, false);
          const phaseKey = p.reactUntil > elapsed && (p.personaId === 'hakafah_mourner' || p.personaId === 'hakafah_menudeh') ? 'comforted' : p.phaseKey;
          return {
            personKey: p.personKey,
            personaId: p.personaId,
            stationId: p.station,
            phaseKey,
            x: pose.x * AMAH,
            y: pose.y * AMAH,
            z: pose.z * AMAH,
            yaw: pose.yaw,
          };
        } finally {
          viewer.on = prevOn;
          viewer.x = prevX;
          viewer.y = prevY;
          viewer.z = prevZ;
        }
      }
      return {
        personKey: p.personKey,
        personaId: p.personaId,
        stationId: p.station,
        phaseKey: p.reactUntil > time && (p.personaId === 'hakafah_mourner' || p.personaId === 'hakafah_menudeh') ? 'comforted' : p.phaseKey,
        x: p.x * AMAH,
        y: p.y * AMAH,
        z: p.z * AMAH,
        yaw: p.yaw,
      };
    },
    getVisibleCallouts(camera, width, height, viewerWorldPos) {
      // The list and its two entries are reused: the caller reads them at once and keeps nothing (`main.ts`).
      const outList = calloutOut;
      outList.length = 0;
      if (!group.visible || disposed || width <= 0 || height <= 0) return outList;
      const vx = viewerWorldPos ? viewerWorldPos.x : camera.position.x;
      const vy = viewerWorldPos ? viewerWorldPos.y : camera.position.y;
      const vz = viewerWorldPos ? viewerWorldPos.z : camera.position.z;
      const seenPersonas = calloutSeen;
      seenPersonas.clear();
      // The two nearest, in the order of a stable sort by distance: a reply counts as −1, and of two equal ones the
      // person who comes first in the stage stays first.
      let kept = 0;
      let firstDist = 0;
      let secondDist = 0;
      let first = calloutSlots[0];
      let second = calloutSlots[1];
      for (let i = 0; i < stage.people.length; i++) {
        const p = stage.people[i]!;
        if (!stage.shows(p)) continue;
        const isReply = p.reactUntil > time;
        const wx = p.x * AMAH;
        const wy = (p.y + (JOINTS[p.kind].tall + 0.55) * p.size) * AMAH;
        const wz = p.z * AMAH;
        const dist = hypot(wx - vx, wy - vy, wz - vz);
        if (!isReply && (dist < 1.8 || dist > 10.5)) continue;
        if (!isReply && seenPersonas.has(p.personaId)) continue;
        calloutVec.set(wx, wy, wz).project(camera);
        if (calloutVec.z < -1 || calloutVec.z > 1) continue;
        const sx = (calloutVec.x * 0.5 + 0.5) * width;
        const sy = (-calloutVec.y * 0.5 + 0.5) * height;
        if (sx < 40 || sx > width - 40 || sy < 48 || sy > height - 96) continue;
        const opacity = isReply
          ? clamp((p.reactUntil - time) / 1.2, 0, 1)
          : (1 - smoothstep(dist, 7.5, 10.5)) * smoothstep(dist, 1.8, 2.8);
        if (opacity < 0.05) continue;
        if (!isReply) seenPersonas.add(p.personaId);
        const rank = isReply ? -1 : dist;
        let slot: MutableCallout;
        if (kept === 0) {
          slot = first;
          firstDist = rank;
          kept = 1;
        } else if (rank < firstDist) {
          // He goes before the first: the first becomes the second, and the old second gives its entry.
          slot = second;
          second = first;
          first = slot;
          secondDist = firstDist;
          firstDist = rank;
          kept = 2;
        } else if (kept === 1 || rank < secondDist) {
          slot = second;
          secondDist = rank;
          kept = 2;
        } else continue;
        slot.personKey = p.personKey;
        slot.personaId = p.personaId;
        slot.stationId = p.station;
        slot.x = sx;
        slot.y = sy;
        slot.opacity = opacity;
        slot.isReply = isReply;
      }
      if (kept > 0) outList.push(first);
      if (kept > 1) outList.push(second);
      return outList;
    },
    setVisible(visible) {
      if (visible === group.visible || disposed) return;
      group.visible = visible;
      if (visible) draw(time);
    },
    setPeopleShown(kohanim, others) {
      if (disposed || (kohanim === shown.kohanim && others === shown.others)) return;
      Object.assign(shown, { kohanim, others });
      show();
    },
    setQuality(next) {
      if (disposed) return;
      if (next === quality) {
        // `quality` starts at 'medium', and the hero pool starts with no tier. The first call with 'medium' changed
        // nothing here, so the pool never got its tier and no near hero was ever shown. Give it the tier once.
        if (!heroTierGiven) {
          heroTierGiven = true;
          nearHeroPool.setQuality(next);
        }
        return;
      }
      applyQuality(next);
    },
    setGpuCrowd(enabled) {
      if (disposed || enabled === gpuCrowdAllowed) return;
      gpuCrowdAllowed = enabled;
      if (group.visible) draw(time);
    },
    update(elapsed, viewerWorldPos) {
      // The time is kept, so that everyone is in his place when the group is shown again.
      time = elapsed;
      if (!group.visible || disposed) return;
      setViewer(viewerWorldPos);
      draw(elapsed);
    },
    updateForView(elapsed, frustum, camera, height, viewerWorldPos) {
      time = elapsed;
      if (!group.visible || disposed) return;
      setViewer(viewerWorldPos);
      const camWorld = viewerWorldPos
        ?? (camera.parent ? camera.getWorldPosition(camWorldTmp) : camWorldTmp.copy(camera.position));
      // Use the full 8–14 sided figures for people who reach `nearPx` pixels; distant people stay on low-poly `far`.
      draw(
        elapsed,
        frustum,
        height * camera.projectionMatrix.elements[5]! * (4 * AMAH) / (2 * nearPx),
        camWorld.x / AMAH,
        camWorld.y / AMAH,
        camWorld.z / AMAH,
      );
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      strikeListener = null;
      group.removeFromParent();
      for (const takeBack of takeBackShadowShapes) takeBack();
      const geomsToDispose = new Set<THREE.BufferGeometry>(partGeomCache.values());
      for (const pair of parts) {
        if (pair.farGeomOwned) geomsToDispose.add(pair.far.mesh.geometry);
        pair.far.mesh.dispose();
      }
      for (const f of followers) {
        if (f.isFar) f.mesh.dispose();
      }
      for (const mesh of layers.values()) {
        geomsToDispose.add(mesh.geometry);
        mesh.dispose();
      }
      for (const g of tinyGeomCache.values()) geomsToDispose.add(g);
      for (const g of wrappedGeoms) g.dispose();
      for (const tiny of tinyBuckets.values()) tiny.mesh.dispose();
      for (const g of geomsToDispose) g.dispose();
      for (const { mesh } of targets) mesh.dispose();
      for (const g of nothing) g.dispose();
      for (const one of stages.values()) one.dispose();
      stages.clear();
      farClothBatch.dispose();
      farMatteBatch.dispose();
      firelight.dispose();
      nearHeroPool.dispose();
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
      contactShadowTex.dispose();
      contactShadows.dispose();
      for (const material of [...Object.values(own), farClothMat, unseen]) material.dispose();
      cube.dispose();
      group.clear();
    },
  };
}
