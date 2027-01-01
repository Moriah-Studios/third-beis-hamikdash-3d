/**
 * The quarters of Yerushalayim in four eras, as an addition to the walls, streets and excavated places that
 * `jerusalemCity.ts` draws:
 *
 *  - Bayis Rishon: the royal courts, terraced houses on Ir David, and the Mishneh and Makhtesh on the Western Hill.
 *  - Ezra and Nechemyah: the named gates, few houses, and the open and broken city round them (Nechemyah 7:4).
 *  - Bayis Sheni: mansions and houses of the Upper City, the Lower City and the northern quarter, with the Second Wall.
 *    `jerusalemCity.ts` draws the First and the Third Wall (Josephus, Wars 5.4.2).
 *  - Bayis Shlishi: only fruit trees on the banks of the river of Yechezkel, and only while no aerial photograph of
 *    today's city is shown. The controller never asks for this part when the photograph is active.
 *
 * No roof, lintel or ledge stands out a tefach or more over a street: "no ledges and balconies are made there", because of
 * tumah that spreads under a cover (Bava Kamma 82b; Rambam, Beis HaBechirah 7:14). No tree stands inside the walls.
 *
 * Houses stand in rows on lanes that follow the slope. No house covers a landmark, a street, a tree or another house:
 * `Plot` keeps the ground plan. All lengths are world metres. The hills and the city keep their surveyed size when the
 * visitor chooses another amah.
 */
import * as THREE from 'three';
import { AMAH, WATER_PATH } from '../data/dimensions';
import type { TempleEraId } from '../data/eras';
import { HERODIAN_WORLD_METERS } from '../data/herodianMount';
import { reservedIntraMuralGezeirosSites } from '../data/tenGezeiros';
import { SCALE_PIVOT_METERS } from '../data/units';
import {
  MOUNT_APPROACHES, drawnTerrainHeightAt, gradedTerrainHeightAt, modernPerimeter, polarGridMinHeightAt, terrainHeightAt,
} from '../engine/scene';
import type { Steps } from '../engine/steps';
import { seededRandom } from '../materials/shaders';
import {
  CellSolids, FOUR_ROOM, Solids, TINT, cityOf, distanceToLine, drapedWay, inside, lineFinder, lotOn, seatOn, wallAlong,
  type CityExpansion, type CityMaterials, type Ground, type Lot, type Rgb,
} from './cityErasKit';
import { BROAD_WALL, EZRA_CROSS_WALL, EZRA_NORTH_WALL, EZRA_WALL, FIRST_WALL, RISHON_WALLS, SECOND_WALL, THIRD_WALL } from './jerusalemWalls';
import { buildTenGezeirosCityFeatures, type CityLife } from './tenGezeiros';

type Pt = readonly [number, number];
type Rect = readonly [x0: number, x1: number, z0: number, z1: number];

const { cos, sin, atan2, hypot, floor, ceil, max, min, PI } = Math;

/** What the controller in `jerusalemCity.ts` knows about the ground plan. */
export interface CitySite {
  /** False on the mount, its approaches, the streets and the excavated places of Bayis Sheni. */
  clear(x: number, z: number, pad: number): boolean;
  /** Trees that already stand on the hills. No house is built over one. */
  trees: readonly Pt[];
  /** Scale that the chosen amah gives the Temple. The river of Yechezkel follows it. */
  scale: number;
  /** Half of the side of Har HaBayis in amos: 250, or 1,500 when the visitor chose the reading of 3,000 amos. */
  mountHalf: number;
}

/** Deep foundation skirt depth (m) extending cleanly beneath both fine and coarse terrain triangles on steep slopes. */
const DEEP_FOOT = 9.2;

const minRenderedGroundAt = (x: number, z: number): number => min(
  polarGridMinHeightAt(x, z),
  terrainHeightAt(x, z),
  drawnTerrainHeightAt(x, z, false),
  drawnTerrainHeightAt(x, z, true),
);

/** Conservative coarse-grid depression envelope around the Bayis Rishon Givati Moat carve (`z ∈ [318, 366]`, bleeding on stride-2 triangles to `z ≈ 392`). */
const rishonMoatCoarseMargin = (x: number, z: number): number => {
  if (x <= -94 || x >= 94 || z <= 302 || z >= 394) return 0;
  const dx = max(0, -68 - x, x - 68);
  const dz = max(0, 322 - z, z - 362);
  const dist = hypot(dx, dz);
  if (dist >= 32) return 0;
  const t = dist / 32;
  const w = 1 - t * t * (3 - 2 * t);
  return 16.5 * w;
};

const ground: Ground = { top: gradedTerrainHeightAt, low: minRenderedGroundAt };
const rishonGround: Ground = {
  top: gradedTerrainHeightAt,
  low: (x, z) => minRenderedGroundAt(x, z) - rishonMoatCoarseMargin(x, z),
};

// ---------------------------------------------------------------------------------------------------
// Ground plan
// ---------------------------------------------------------------------------------------------------

/** The ground plan of one era in cells of one metre. */
class Plot {
  private readonly used = new Set<number>();

  constructor(private readonly open: (x: number, z: number) => boolean, trees: readonly Pt[] = []) {
    for (const [x, z] of trees) this.take(x, z, 3.2, 3.2, 0);
  }

  /** Visits a turned rectangle in steps of at most `step` metres. It stops when `visit` returns false. */
  private static sweep(x: number, z: number, w: number, d: number, yaw: number, step: number, visit: (x: number, z: number) => boolean): boolean {
    const [c, s, nx, nz] = [cos(yaw), sin(yaw), ceil(w / step), ceil(d / step)];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const [u, v] = [(i / nx - 0.5) * w, (j / nz - 0.5) * d];
      if (!visit(x + u * c + v * s, z - u * s + v * c)) return false;
    }
    return true;
  }

  private static key(x: number, z: number): number { return (floor(x) + 8192) * 16384 + floor(z) + 8192; }

  isOpen(x: number, z: number): boolean { return this.open(x, z); }

  free(x: number, z: number, w: number, d: number, yaw: number): boolean {
    return this.freeWith(this.open, x, z, w, d, yaw);
  }

  /** Checks both a custom openness predicate and this plot's shared occupied cells across the full rotated footprint. */
  freeWith(open: (x: number, z: number) => boolean, x: number, z: number, w: number, d: number, yaw: number): boolean {
    return Plot.sweep(x, z, w, d, yaw, 2.0, open)
      && Plot.sweep(x, z, w - 0.2, d - 0.2, yaw, 0.85, (px, pz) => !this.used.has(Plot.key(px, pz)));
  }

  take(x: number, z: number, w: number, d: number, yaw: number): void {
    Plot.sweep(x, z, w, d, yaw, 0.85, (px, pz) => { this.used.add(Plot.key(px, pz)); return true; });
  }

  /** `take`, when the place is free. */
  claim(x: number, z: number, w: number, d: number, yaw: number): boolean {
    if (!this.free(x, z, w, d, yaw)) return false;
    this.take(x, z, w, d, yaw);
    return true;
  }
}

const inRect = ([x0, x1, z0, z1]: Rect, x: number, z: number): boolean => x > x0 && x < x1 && z > z0 && z < z1;

/** Rows of houses, back to back, with a lane before every door. */
interface Quarter {
  area: readonly Pt[];
  /** Direction of the lanes: 0 runs along x, PI / 2 along z. It follows the slope, so a house stands on level ground. */
  yaw: number;
  lane: number;
  unit: { readonly w: number; readonly d: number };
  /** Least and greatest size of a house. */
  size: Pt;
  /** Greatest fall of the ground under one house, in metres. */
  fall: number;
  /** Where one row of doors stands, measured across the lanes. */
  front?: number;
  /** An open passage between two houses of a row, after this many houses. */
  alley?: number;
  lift?: number;
  /** How far the rows swing to each side, in metres. Old lanes are not straight. */
  bend?: number;
}

const PALE: readonly Rgb[] = [[1.0, 0.975, 0.925], [0.95, 0.91, 0.835], [0.9, 0.855, 0.77], [1.0, 0.985, 0.95], [0.87, 0.815, 0.725]];

function stoneTone(rand: () => number, weight = 1): Rgb {
  const [r, g, b] = PALE[floor(rand() * PALE.length)]!;
  const k = (0.9 + rand() * 0.16) * weight;
  return [r * k, g * k, b * k];
}

/** Places the houses of a quarter. `use` receives every lot, and may refuse it. The result is the lanes that have doors. */
function* houseRows(
  plot: Plot,
  rand: () => number,
  q: Quarter,
  use: (lot: Lot, w: number, d: number) => boolean,
  g: Ground = ground,
  customOpen?: (x: number, z: number) => boolean,
): Steps<Pt[][]> {
  const [c, s] = [cos(q.yaw), sin(q.yaw)];
  const across = q.area.map(([x, z]) => x * s + z * c);
  const along = q.area.map(([x, z]) => x * c - z * s);
  const [v0, v1, u0, u1] = [min(...across), max(...across), min(...along), max(...along)];
  const depth = q.unit.d * q.size[1];
  const pitch = q.lane + 2 * depth + 0.5;
  const front = q.front ?? v0 + q.lane;
  const first = front - ceil((front - v0) / pitch) * pitch - q.lane / 2;
  const [swing, p0, p1] = [q.bend ?? 0, rand() * 7, rand() * 7];
  const bend = (u: number): number => swing * (sin(u / 58 + p0) + 0.36 * sin(u / 19 + p1));
  const turn = (u: number): number => atan2(swing * (cos(u / 58 + p0) / 58 + (0.36 * cos(u / 19 + p1)) / 19), 1);
  const at = (u: number, v: number): Pt => [u * c + (v + bend(u)) * s, (v + bend(u)) * c - u * s];
  const lanes: Pt[][] = [];
  for (let lane = first; lane < v1 + q.lane; lane += pitch) {
    const doors: Pt[] = [];
    for (const side of [1, -1] as const) {
      let since = 0;
      for (let u = u0 + rand() * 5; u < u1;) {
        yield;
        const k = q.size[0] + rand() * (q.size[1] - q.size[0]);
        const [w, d] = [q.unit.w * k, q.unit.d * (q.size[0] + rand() * (q.size[1] - q.size[0]))];
        const [x, z] = at(u + w / 2, lane + side * (q.lane / 2 + d / 2));
        if (rand() < 0.045) { u += 4.5; continue; }
        const along = q.yaw - turn(u + w / 2);
        const isFree = customOpen ? plot.freeWith(customOpen, x, z, w, d, along) : plot.free(x, z, w, d, along);
        if (inside(q.area, x, z) && isFree) {
          // The door looks to the lane.
          const yaw = side > 0 ? along + PI : along;
          const lot = lotOn(g, x, z, w, d, yaw, stoneTone(rand), { fall: q.fall, lift: q.lift ?? 0.12 });
          if (lot && use({ ...lot, scale: [w / q.unit.w, 0.94 + rand() * 0.16, d / q.unit.d] }, w, d)) {
            plot.take(x, z, w, d, yaw);
            doors.push([u, u + w]);
            since++;
            u += w + (q.alley && since % q.alley === 0 ? 1.8 + rand() * 1.8 : 0.08);
            continue;
          }
        }
        u += 1.8;
      }
    }
    // One lane for every run of doors that has no long gap.
    doors.sort((a, b) => a[0] - b[0]);
    let run: [number, number] | undefined;
    const close = (): void => {
      if (!run || run[1] - run[0] < 14) return;
      const n = ceil((run[1] - run[0]) / 7);
      const [from, step] = [run[0] - 1, (run[1] - run[0] + 2) / n];
      lanes.push(Array.from({ length: n + 1 }, (_, i) => at(from + i * step, lane)));
    };
    for (const [a, b] of doors) {
      if (run && a < run[1] + 11) run[1] = max(run[1], b);
      else { close(); run = [a, b]; }
    }
    close();
  }
  return lanes;
}

/** Paves lanes, and leaves them out where a street, a landmark or a house already lies. */
function paveLanes(out: CellSolids, plot: Plot, lanes: readonly Pt[][], width: number, tint: Rgb, edge = 2.4): void {
  for (const lane of lanes) {
    let run: Pt[] = [];
    for (const point of [...lane, null]) {
      if (point && plot.free(...point, 1.2, 1.2, 0)) { run.push(point); continue; }
      if (run.length > 1) drapedWay(out, ground, run, width, tint, { step: 5, lift: 0.13, edge });
      run = [];
    }
  }
}

/**
 * Iron Age four-room house with deep stone foundation skirt (`-DEEP_FOOT`) so steep Ir David
 * and Western Hill slopes never expose floating corners on either fine or coarse terrain grids.
 */
function deepFourRoomHouse(upper: boolean, wall: Rgb = TINT.fieldstone): THREE.BufferGeometry {
  const s = new Solids([2.6, 2.1]);
  const [w, d] = [FOUR_ROOM.w / 2, FOUR_ROOM.d / 2];
  const back = -d + 3.5;
  s.box(-w, w, -DEEP_FOOT, 0.05, -d, d, [0.88, 0.82, 0.72], 'd', TINT.packedEarth);
  if (upper) {
    // Two-story west block + exposed one-story east lower deck, both enclosed by continuous 4-sided 0.90 m ma'akeh parapets (>= 0.80 m scaled)
    s.room(-w, w - 2.6, 0.05, 5.4, -d, back, wall, TINT.earthRoof, 0.90);
    s.room(w - 2.6, w, 0.05, 2.75, -d, back, wall, TINT.earthRoof, 0.90);
    s.opening('s', back, -1.3, 0.05, 1.1, 1.95);
    s.opening('s', back, -0.9, 2.85, 1, 1.9);
    for (const x of [-3.6, 1.4]) s.opening('n', -d, x, 3.8, 0.55, 0.8);
  } else {
    s.room(-w, w, 0.05, 2.75, -d, back, wall, TINT.earthRoof, 0.90);
    s.opening('s', back, 0, 0.05, 1.1, 1.95);
    for (const x of [-2.6, 2.4]) s.opening('n', -d, x, 1.6, 0.5, 0.6);
  }
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [-w, -w + 0.55] : [w - 0.55, w];
    const [ra, rb] = side < 0 ? [-w, -w + 2.8] : [w - 2.8, w];
    s.box(a, b, 0.05, 2.35, back, d, wall, 'dnu');
    // Side-wing flat roof with continuous 4-sided 0.90 m halachic parapet (ma'akeh) + timber underside soffit
    s.room(ra, rb, 2.35, 2.62, back, d - 0.55, wall, TINT.earthRoof, 0.90, 0.30);
    s.face(TINT.timber, [ra, 2.35, back], [rb, 2.35, back], [rb, 2.35, d - 0.55], [ra, 2.35, d - 0.55]);
    for (let i = 0; i < 3; i++) {
      const z = back + 1.5 + i * 2.1;
      const x = side * (w - 2.62);
      s.box(x - 0.22, x + 0.22, 0.05, 2.35, z - 0.24, z + 0.24, TINT.ashlar, 'du');
    }
  }
  s.box(-w, -0.7, 0.05, 2.3, d - 0.55, d, wall).box(0.7, w, 0.05, 2.3, d - 0.55, d, wall).box(-0.72, 0.72, 2.0, 2.32, d - 0.5, d - 0.05, TINT.timber, '');
  return s.build();
}

/**
 * Foreground First Temple Ophel / Makhtesh street-facing townhouse with true 3D recessed upper windows,
 * projecting dressed-stone lintels/sills/cornices (<= 0.050 m < 1 tefach), shaded cedar roof-beam ends,
 * stepped parapet coping (ma'akeh), and a deeply recessed street-side workshop/merchant entryway.
 */
function foregroundRishonHouse(wall: Rgb = TINT.fieldstone): THREE.BufferGeometry {
  const s = new Solids([2.6, 2.1]);
  const [w, d] = [FOUR_ROOM.w / 2, FOUR_ROOM.d / 2];
  const back = -d + 3.6;
  // Deep foundation plinth
  s.box(-w, w, -DEEP_FOOT, 0.05, -d, d, [0.88, 0.82, 0.72], 'd', TINT.packedEarth);
  // Rear upper mass & continuous 4-sided 0.90 m halachic parapet (ma'akeh >= 0.80 m scaled at 0.94x)
  s.box(-w, w, 0.05, 2.85, -d, back, wall, 'du');
  s.room(-w + 0.06, w - 0.06, 2.85, 2.95, -d + 0.06, back - 0.06, wall, TINT.earthRoof, 0.90, 0.32);
  // Street-facing front wing (z ∈ [d - 3.2, d]) with recessed merchant/workshop entry bay (x ∈ [-1.5, 1.5], depth 0.85 m)
  s.box(-w, w, 0.05, 5.45, d - 3.2, d - 0.85, wall, 'du');
  s.box(-w, -1.5, 0.05, 2.70, d - 0.85, d, wall, 'dnu');
  s.box(1.5, w, 0.05, 2.70, d - 0.85, d, wall, 'dnu');
  s.box(-1.5, 1.5, 2.25, 2.70, d - 0.85, d, TINT.ashlar, 'newu');
  // Recessed warm oil-lamp-lit interior alcove & counter inside ground-floor bay (offset from d - 0.85)
  s.face([0.24, 0.17, 0.11], [-1.46, 0.82, d - 0.82], [1.46, 0.82, d - 0.82], [1.46, 2.23, d - 0.82], [-1.46, 2.23, d - 0.82]);
  s.face([0.84, 0.56, 0.28], [-0.90, 1.02, d - 0.77], [0.90, 1.02, d - 0.77], [0.90, 2.02, d - 0.77], [-0.90, 2.02, d - 0.77]);
  s.box(-1.35, 1.35, 0.05, 0.82, d - 0.56, d - 0.14, TINT.rubble, 'd');
  // Dressed string cornice (0.048 m projection, strictly < 1 tefach)
  s.box(-w, w, 2.70, 2.88, d - 0.85, d + 0.048, TINT.ashlar, 'n');
  // Upper front facade with two true 0.38 m recessed linteled windows (x = ±2.45, y = 3.55..4.68)
  s.box(-w, w, 2.88, 3.55, d - 0.85, d, wall, 'dnu');
  s.box(-w, w, 4.68, 5.45, d - 0.85, d, wall, 'dnu');
  s.box(-w, w, 3.55, 4.68, d - 0.85, d - 0.38, wall, 'dnu');
  s.box(-w, -3.05, 3.55, 4.68, d - 0.38, d, wall, 'dnu');
  s.box(-1.85, 1.85, 3.55, 4.68, d - 0.38, d, wall, 'dnu');
  s.box(3.05, w, 3.55, 4.68, d - 0.38, d, wall, 'dnu');
  for (const wx of [-2.45, 2.45]) {
    // Closed horizontal bottom sill (+Y) & top soffit (-Y) reveal quads inside the 0.38 m recessed window pocket
    s.face(TINT.ashlar, [wx - 0.60, 3.55, d], [wx + 0.60, 3.55, d], [wx + 0.60, 3.55, d - 0.38], [wx - 0.60, 3.55, d - 0.38]);
    s.face([0.66, 0.62, 0.56], [wx - 0.60, 4.68, d - 0.38], [wx + 0.60, 4.68, d - 0.38], [wx + 0.60, 4.68, d], [wx - 0.60, 4.68, d]);
    s.face(TINT.opening, [wx - 0.57, 3.57, d - 0.35], [wx + 0.57, 3.57, d - 0.35], [wx + 0.57, 4.66, d - 0.35], [wx - 0.57, 4.66, d - 0.35]);
    s.box(wx - 0.72, wx + 0.72, 3.43, 3.55, d, d + 0.048, TINT.ashlar, 'n');
    s.box(wx - 0.76, wx + 0.76, 4.68, 4.82, d, d + 0.048, TINT.ashlar, 'n');
  }
  // Shaded cedar roof-beam ends tucked under upper cornice & continuous 4-sided 0.90 m parapet coping (ma'akeh)
  for (const bx of [-3.6, -1.8, 0, 1.8, 3.6]) {
    s.box(bx - 0.11, bx + 0.11, 5.26, 5.42, d, d + 0.048, TINT.cedar, 'nu');
  }
  s.box(-w, w, 5.45, 5.62, d - 3.2, d + 0.048, TINT.ashlar, 'd');
  s.face([0.74, 0.70, 0.64], [-w, 5.45, d], [w, 5.45, d], [w, 5.45, d + 0.048], [-w, 5.45, d + 0.048]);
  s.room(-w + 0.04, w - 0.04, 5.62, 5.64, d - 3.16, d - 0.04, wall, TINT.earthRoof, 0.90, 0.32);
  // Courtyard side walls connecting front and rear wings
  for (const side of [-1, 1] as const) {
    const [a, b] = side < 0 ? [-w, -w + 0.5] : [w - 0.5, w];
    s.box(a, b, 0.05, 2.35, back, d - 3.2, wall, 'dns');
  }
  return s.build();
}

// ---------------------------------------------------------------------------------------------------
// Houses
// ---------------------------------------------------------------------------------------------------

/** Footprint of `housePair` in metres. A `courtHouse` alone measures half of it. */
const HOUSE_PAIR = { w: 24, d: 11 } as const;

/**
 * A house with a small court, as excavated on the slopes of Yerushalayim. `row` has rooms on two sides and an upper room
 * on part of the roof. Without it, the house has two floors beside its court.
 */
function courtHouse(row: boolean, s: Solids): Solids {
  s.box(-6, 6, -DEEP_FOOT, 0.05, -5.5, 5.5, TINT.rubble, 'd', TINT.paving);
  if (row) {
    s.room(-6, 6, 0.05, 3.05, -5.5, -1.2, TINT.plaster, TINT.earthRoof, 0.90);
    s.room(-6, -1.8, 0.05, 2.75, -1.2, 5.5, TINT.plaster, TINT.earthRoof, 0.90);
    s.room(-5.9, 0.4, 3.1, 5.8, -5.4, -1.3, TINT.plaster, TINT.earthRoof, 0.90);
    s.opening('s', -1.3, -4.6, 3.15, 0.95, 1.9).opening('s', -1.3, -1.6, 4.2, 0.6, 0.8);
    s.opening('n', -5.4, -4, 4.2, 0.6, 0.8).opening('n', -5.5, 3.2, 1.7, 0.5, 0.6);
    s.opening('s', -1.2, 0.2, 0.05, 1, 1.9).opening('e', -1.8, 2.4, 0.05, 0.95, 1.85);
    // The outer stair to the roof, against the back wall of the court.
    s.face(TINT.fieldstone, [1.8, 0.05, -0.2], [5.6, 3.05, -0.2], [5.6, 3.05, -1.2], [1.8, 0.05, -1.2]);
    s.face(TINT.fieldstone, [1.8, 0.05, -0.2], [5.6, 0.05, -0.2], [5.6, 3.05, -0.2]);
  } else {
    s.room(-6, 0.4, 0.05, 5.5, -5.5, 5.5, TINT.plaster, TINT.earthRoof, 0.90);
    s.room(0.4, 6, 0.05, 2.9, -5.5, -0.4, TINT.plaster, TINT.earthRoof, 0.90);
    s.opening('e', 0.4, 2.6, 0.05, 1, 1.9).opening('e', 0.4, 2.6, 3.6, 0.65, 0.85).opening('e', 0.4, -3, 3.05, 0.95, 1.9);
    s.opening('s', -0.4, 3.4, 0.05, 1, 1.9);
    for (const x of [-4.4, -1.4]) s.opening('n', -5.5, x, 3.7, 0.6, 0.85).opening('s', 5.5, x, 3.7, 0.6, 0.85);
  }
  // The wall of the court, with a door to the lane.
  const x0 = row ? -1.8 : 0.4;
  s.box(x0, 2.5, 0.05, 2.25, 5.1, 5.5, TINT.plaster, 'dw').box(3.7, 6, 0.05, 2.25, 5.1, 5.5, TINT.plaster).box(5.6, 6, 0.05, 2.25, row ? -1.2 : -0.4, 5.1, TINT.plaster, 'dns');
  return s.box(2.5, 3.7, 0.05, 2.0, 5.22, 5.34, TINT.timber, 'dew');
}

/** A house of two floors under a roof of clay tiles, behind a front court. */
function tiledHouse(s: Solids): Solids {
  s.box(-6, 6, -DEEP_FOOT, 0.05, -5.5, 5.5, TINT.fieldstone, 'd', TINT.paving);
  s.box(-6, 6, 0.05, 5.7, -5.5, 2.4, TINT.ashlar, 'du').hipRoof(-6 - EAVE, 6 + EAVE, 5.7, -5.5 - EAVE, 2.75, 1.5, TINT.tile);
  s.box(-6, -1, 0.05, 2.2, 5.15, 5.5, TINT.ashlar).box(0.4, 6, 0.05, 2.2, 5.15, 5.5, TINT.ashlar);
  s.box(-6, -5.65, 0.05, 2.2, 2.4, 5.15, TINT.ashlar, 'dns').box(5.65, 6, 0.05, 2.2, 2.4, 5.15, TINT.ashlar, 'dns');
  s.opening('s', 2.4, -0.3, 0.05, 1.2, 2.1, TINT.timber);
  for (const x of [-4.2, -1.6, 1.4, 4.2]) s.opening('s', 2.4, x, 3.7, 0.7, 1);
  for (const x of [-3.6, 0, 3.6]) s.opening('n', -5.5, x, 3.7, 0.7, 1);
  for (const z of [-3.4, 0.4]) s.opening('w', -6, z, 3.7, 0.7, 1).opening('e', 6, z, 3.7, 0.7, 1);
  return s;
}

/** Two different houses that share a wall. One geometry for both keeps the number of draw calls down. */
function housePair(kind: 'court' | 'mixed' | 'tiled'): THREE.BufferGeometry {
  const s = new Solids([2.6, 2.1]);
  if (kind === 'tiled') tiledHouse(s.at(-6, 0, 0));
  else courtHouse(kind === 'court', s.at(-6, 0, 0));
  return courtHouse(kind === 'mixed', s.at(6, 0, 0)).build();
}

/**
 * Lean background house pair for outer Northern Quarter & outer Lower City (> 165 m from foreground
 * street canyons): preserves the exact 24 × 11 m footprint, -DEEP_FOOT foundation, two-story stepped
 * skyline, and continuous 4-sided 0.90 m halachic roof parapets (ma'akeh >= 0.80 m scaled, Devarim 22:8).
 */
function backgroundHousePair(variant: 'mixed' | 'court'): THREE.BufferGeometry {
  const s = new Solids([2.6, 2.1]);
  s.box(-12, 12, -DEEP_FOOT, 0.05, -5.5, 5.5, TINT.rubble, 'd', TINT.paving);
  // Left unit (-12..-0.02): stepped residential block behind walled front courtyard, with continuous 4-sided 0.90 m ma'akeh parapet
  const leftHi = variant === 'court' ? 5.55 : 3.35;
  s.room(-12, -0.02, 0.05, leftHi, -5.5, 1.1, TINT.plaster, TINT.earthRoof, 0.90, 0.34);
  s.box(-12, -0.02, 0.05, 2.20, 5.08, 5.45, TINT.plaster, 'd');
  s.box(-12, -11.62, 0.05, 2.20, 1.1, 5.08, TINT.plaster, 'dns');
  s.opening('s', 1.1, -6.2, 0.05, 1.0, 1.9).opening('s', 5.45, -6.0, 0.05, 1.1, 1.9, TINT.timber);
  if (leftHi > 4.5) s.opening('s', 1.1, -9.0, 3.8, 0.65, 0.85).opening('n', -5.5, -9.0, 3.8, 0.65, 0.85);
  // Right unit (0.02..+12): two-story street-facing block with continuous 4-sided 0.90 m ma'akeh parapet
  const rightHi = variant === 'court' ? 5.75 : 5.40;
  s.room(0.02, 12, 0.05, rightHi, -5.5, 5.45, TINT.plaster, TINT.earthRoof, 0.90, 0.34);
  for (const x of [3.2, 8.6]) s.opening('s', 5.45, x, 3.7, 0.65, 0.85).opening('n', -5.5, x, 3.7, 0.65, 0.85);
  return s.build();
}

/**
 * High-detail foreground street-facing Bayis Sheni townhouse pair (24 × 11 m footprint, street front +Z = +5.5):
 *  - Left unit: 2-story merchant townhouse with shaded 1.1 m recessed ground-floor merchant archway,
 *    chamfered arch haunches, counter ledge, two true 0.42 m 3D recessed upper windows with closed
 *    horizontal sill/soffit reveals & projecting dressed-stone sills/lintels (<= 0.052 m < 1 tefach),
 *    dressed-stone cornices, shaded cedar beam ends, and continuous 4-sided 0.90 m ma'akeh parapet (Devarim 22:8).
 *  - Right unit: stepped merchant/courtyard townhouse with recessed ground-floor archway, courtyard
 *    doorway, recessed upper-story window with closed horizontal reveals & continuous 4-sided 0.90 m parapets
 *    on both roof decks.
 */
function foregroundTownhousePair(): THREE.BufferGeometry {
  const s = new Solids([2.6, 2.1]);
  // Shared deep foundation plinth (exact 24 × 11 m footprint, -DEEP_FOOT skirt for 0 floating corners)
  s.box(-12, 12, -DEEP_FOOT, 0.05, -5.5, 5.5, TINT.rubble, 'd', TINT.paving);

  // --- Left unit (x ∈ [-12, -0.02], +Z = 5.5 faces the foreground street) ---
  {
    const a = s.at(-6, 0, 0);
    // Main solid structural core behind the front street-facade recesses (z ∈ [-5.5, 4.40])
    a.box(-6, 5.98, 0.05, 5.65, -5.5, 4.40, TINT.plaster, 'du');
    // Ground-floor recessed merchant archway (x ∈ [-2.55, 2.55], y ∈ [0.05, 2.52], depth 1.10 m)
    a.box(-6, -2.55, 0.05, 3.05, 4.40, 5.50, TINT.ashlar, 'dnu');
    a.box(2.55, 5.98, 0.05, 3.05, 4.40, 5.50, TINT.ashlar, 'dnu');
    a.box(-2.55, 2.55, 2.52, 3.05, 4.40, 5.50, TINT.ashlar, 'newu');
    // Stepped arch haunch corbels inside the shaded archway head (strictly inset: 0 coplanar)
    a.box(-2.55, -1.95, 2.16, 2.52, 4.56, 5.42, TINT.ashlar, 'wu');
    a.box(1.95, 2.55, 2.16, 2.52, 4.56, 5.42, TINT.ashlar, 'eu');
    // Recessed counter & warm oil-lamp-lit interior alcove inside the deep shaded merchant archway (offset 0.03 m from z=4.40)
    a.box(-2.25, 2.25, 0.05, 0.88, 4.86, 5.36, TINT.fieldstone, 'd');
    a.face([0.24, 0.17, 0.11], [-2.50, 0.88, 4.43], [2.50, 0.88, 4.43], [2.50, 2.50, 4.43], [-2.50, 2.50, 4.43]);
    a.face([0.88, 0.58, 0.28], [-1.65, 1.08, 4.48], [1.65, 1.08, 4.48], [1.65, 2.26, 4.48], [-1.65, 2.26, 4.48]);
    // Dressed-stone mid-story string cornice (0.050 m projection <= EAVE)
    a.box(-6, 5.98, 3.05, 3.24, 4.40, 5.55, TINT.ashlar, 'n');
    // Upper street facade pierced by TWO true 0.42 m 3D recessed windows (x = ±2.85, y = 3.88..5.02)
    a.box(-6, 5.98, 3.24, 3.88, 4.40, 5.50, TINT.plaster, 'dnu');
    a.box(-6, 5.98, 5.02, 5.65, 4.40, 5.50, TINT.plaster, 'dnu');
    a.box(-6, 5.98, 3.88, 5.02, 4.40, 5.08, TINT.plaster, 'dnu');
    a.box(-6, -3.50, 3.88, 5.02, 5.08, 5.50, TINT.plaster, 'dnu');
    a.box(-2.20, 2.20, 3.88, 5.02, 5.08, 5.50, TINT.plaster, 'dnu');
    a.box(3.50, 5.98, 3.88, 5.02, 5.08, 5.50, TINT.plaster, 'dnu');
    for (const wx of [-2.85, 2.85]) {
      // Closed horizontal bottom sill (+Y) & top soffit (-Y) reveal quads inside the 0.42 m recessed window pocket
      a.face(TINT.ashlar, [wx - 0.65, 3.88, 5.50], [wx + 0.65, 3.88, 5.50], [wx + 0.65, 3.88, 5.08], [wx - 0.65, 3.88, 5.08]);
      a.face([0.66, 0.62, 0.56], [wx - 0.65, 5.02, 5.08], [wx + 0.65, 5.02, 5.08], [wx + 0.65, 5.02, 5.50], [wx - 0.65, 5.02, 5.50]);
      a.face(TINT.opening, [wx - 0.62, 3.90, 5.11], [wx + 0.62, 3.90, 5.11], [wx + 0.62, 5.00, 5.11], [wx - 0.62, 5.00, 5.11]);
      // Projecting dressed-stone sill & stepped lintel (0.052 m proud -> scaled <= 56 mm < 70 mm)
      a.box(wx - 0.78, wx + 0.78, 3.76, 3.88, 5.50, 5.55, TINT.ashlar, 'n');
      a.box(wx - 0.82, wx + 0.82, 5.02, 5.18, 5.50, 5.552, TINT.ashlar, 'n');
    }
    // Shaded cedar roof-beam overhangs tucked right under the upper cornice (0.050 m projection)
    for (const bx of [-4.2, -1.4, 1.4, 4.2]) {
      a.box(bx - 0.11, bx + 0.11, 5.48, 5.65, 5.50, 5.55, TINT.cedar, 'nu');
    }
    // Projecting upper cornice & continuous 4-sided 0.90 m halachic ma'akeh parapet (Devarim 22:8)
    a.box(-6, 5.98, 5.65, 5.84, -5.5, 5.552, TINT.ashlar, 'd', TINT.earthRoof);
    a.face([0.74, 0.70, 0.64], [-6, 5.65, 5.50], [5.98, 5.65, 5.50], [5.98, 5.65, 5.552], [-6, 5.65, 5.552]);
    a.room(-6, 5.98, 5.84, 5.86, -5.5, 5.50, TINT.ashlar, TINT.earthRoof, 0.90, 0.34);
    // Rear upper windows
    for (const wx of [-3.2, 2.8]) a.opening('n', -5.5, wx, 4.0, 0.7, 0.95);
  }

  // --- Right unit (x ∈ [0.02, 12], stepped merchant-arch + courtyard townhouse) ---
  {
    const b = s.at(6, 0, 0);
    // Left half (x ∈ [-5.98, 1.2]) rises two full stories; right half (x ∈ [1.2, 6]) is a 1-story wing + front yard
    b.box(-5.98, 1.2, 0.05, 5.95, -5.5, 4.58, TINT.plaster, 'du');
    // Ground-floor recessed merchant archway (x ∈ [-4.7, -0.7], depth 0.92 m)
    b.box(-5.98, -4.7, 0.05, 3.00, 4.58, 5.50, TINT.ashlar, 'dnu');
    b.box(-0.7, 1.2, 0.05, 3.00, 4.58, 5.50, TINT.ashlar, 'dnu');
    b.box(-4.7, -0.7, 2.42, 3.00, 4.58, 5.50, TINT.ashlar, 'newu');
    b.box(-4.7, -4.18, 2.10, 2.42, 4.72, 5.42, TINT.ashlar, 'wu');
    b.box(-1.22, -0.7, 2.10, 2.42, 4.72, 5.42, TINT.ashlar, 'eu');
    b.face([0.24, 0.17, 0.11], [-4.65, 0.10, 4.61], [-0.75, 0.10, 4.61], [-0.75, 2.40, 4.61], [-4.65, 2.40, 4.61]);
    b.face([0.84, 0.56, 0.27], [-4.05, 0.62, 4.66], [-1.35, 0.62, 4.66], [-1.35, 2.10, 4.66], [-4.05, 2.10, 4.66]);
    // Mid-story cornice + true 3D recessed upper window (x = -2.7, y = 3.85..5.05, depth 0.40 m)
    b.box(-5.98, 1.2, 3.00, 3.18, 4.58, 5.55, TINT.ashlar, 'n');
    b.box(-5.98, 1.2, 3.18, 3.85, 4.58, 5.50, TINT.plaster, 'dnu');
    b.box(-5.98, 1.2, 5.05, 5.95, 4.58, 5.50, TINT.plaster, 'dnu');
    b.box(-5.98, 1.2, 3.85, 5.05, 4.58, 5.10, TINT.plaster, 'dnu');
    b.box(-5.98, -3.40, 3.85, 5.05, 5.10, 5.50, TINT.plaster, 'dnu');
    b.box(-2.00, 1.2, 3.85, 5.05, 5.10, 5.50, TINT.plaster, 'dnu');
    // Closed horizontal bottom sill (+Y) & top soffit (-Y) reveal quads inside the 0.40 m recessed window pocket
    b.face(TINT.ashlar, [-3.40, 3.85, 5.50], [-2.00, 3.85, 5.50], [-2.00, 3.85, 5.10], [-3.40, 3.85, 5.10]);
    b.face([0.66, 0.62, 0.56], [-3.40, 5.05, 5.10], [-2.00, 5.05, 5.10], [-2.00, 5.05, 5.50], [-3.40, 5.05, 5.50]);
    b.face(TINT.opening, [-3.37, 3.87, 5.13], [-2.03, 3.87, 5.13], [-2.03, 5.03, 5.13], [-3.37, 5.03, 5.13]);
    b.box(-3.54, -1.86, 3.73, 3.85, 5.50, 5.55, TINT.ashlar, 'n');
    b.box(-3.58, -1.82, 5.05, 5.20, 5.50, 5.552, TINT.ashlar, 'n');
    for (const bx of [-4.6, -2.4, -0.2]) b.box(bx - 0.11, bx + 0.11, 5.76, 5.95, 5.50, 5.55, TINT.cedar, 'nu');
    // Projecting upper cornice & continuous 4-sided 0.90 m halachic ma'akeh parapet on the 2-story roof
    b.box(-5.98, 1.2, 5.95, 6.12, -5.5, 5.552, TINT.ashlar, 'd', TINT.earthRoof);
    b.face([0.74, 0.70, 0.64], [-5.98, 5.95, 5.50], [1.2, 5.95, 5.50], [1.2, 5.95, 5.552], [-5.98, 5.95, 5.552]);
    b.room(-5.98, 1.2, 6.12, 6.14, -5.5, 5.50, TINT.ashlar, TINT.earthRoof, 0.90, 0.34);
    // Right courtyard wing: 1-story rear room with continuous 4-sided 0.90 m parapet + dressed street wall
    b.room(1.2, 6, 0.05, 3.05, -5.5, -0.2, TINT.plaster, TINT.earthRoof, 0.90, 0.34);
    b.box(1.2, 2.7, 0.05, 2.28, 5.08, 5.50, TINT.ashlar, 'dw');
    b.box(4.1, 6, 0.05, 2.28, 5.08, 5.50, TINT.ashlar, 'd');
    b.box(2.7, 4.1, 2.02, 2.34, 5.08, 5.54, TINT.ashlar, 'ew');
    b.box(2.74, 4.06, 0.05, 2.00, 5.20, 5.34, TINT.timber, 'dew');
    b.box(5.64, 6, 0.05, 2.28, -0.2, 5.08, TINT.ashlar, 'dns');
  }

  return s.build();
}

/** Footprint of `mansion` in metres, and how far its base goes below its floor. */
const MANSION = { w: 25, d: 22, foot: 11.2 } as const;

/** How far an eave, a lintel or an awning stands out over a street, in metres. Scaled instances (<= 1.08×) stay strictly <= 0.070 m (< 1 tefach). */
export const EAVE = 0.062;

/**
 * A mansion of the Upper City: two floors round a paved court with columns, and a mikveh with steps in the court. The
 * court floor is a base above the highest ground, so the pool can lie in it.
 */
function mansion(tiled: boolean): THREE.BufferGeometry {
  const s = new Solids([3.4, 2.8]);
  const [w, d, high, a, b] = [MANSION.w / 2, MANSION.d / 2, 6.3, 6.2, 4.9];
  const pool = [1.2, 4.6, -1.5, 1.5] as const;
  s.box(-w, w, -MANSION.foot, 0, -d, d, TINT.ashlar, 'du');
  // The floor leaves an opening for the pool.
  const slab = (x0: number, x1: number, z0: number, z1: number, y = 0, tint: Rgb = TINT.paving): void => {
    s.face(tint, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);
  };
  slab(-w, w, -d, pool[2]);
  slab(-w, w, pool[3], d);
  slab(-w, pool[0], pool[2], pool[3]);
  slab(pool[1], w, pool[2], pool[3]);
  s.face(TINT.plaster, [pool[0], -1.15, pool[2]], [pool[1], -1.15, pool[2]], [pool[1], 0, pool[2]], [pool[0], 0, pool[2]]);
  s.face(TINT.plaster, [pool[1], -1.15, pool[3]], [pool[0], -1.15, pool[3]], [pool[0], 0, pool[3]], [pool[1], 0, pool[3]]);
  s.face(TINT.plaster, [pool[1], -1.15, pool[2]], [pool[1], -1.15, pool[3]], [pool[1], 0, pool[3]], [pool[1], 0, pool[2]]);
  for (let i = 0; i < 3; i++) s.box(pool[0] + i * 0.45, pool[0] + (i + 1) * 0.45, -1.15, -0.28 * (i + 1), pool[2], pool[3], TINT.ashlar, 'dwns');
  slab(pool[0] + 0.9, pool[1], pool[2], pool[3], -0.62, TINT.water);

  // Outer walls, and the walls round the court: an upper floor on columns, with a walk behind them.
  s.box(-w, w, 0, high, -d, d, TINT.ashlar, 'du');
  const ring = (x: number, z: number, y0: number, y1: number, tint: Rgb): void => {
    s.face(tint, [-x, y0, -z], [x, y0, -z], [x, y1, -z], [-x, y1, -z]).face(tint, [x, y0, z], [-x, y0, z], [-x, y1, z], [x, y1, z]);
    s.face(tint, [x, y0, -z], [x, y0, z], [x, y1, z], [x, y1, -z]).face(tint, [-x, y0, z], [-x, y0, -z], [-x, y1, -z], [-x, y1, z]);
  };
  ring(a, b, 3.1, high, TINT.plaster);
  ring(a + 1.7, b + 1.7, 0, 3.1, TINT.plaster);
  for (const x of [-a, 0, a]) for (const z of [-b, b]) s.box(x - 0.27, x + 0.27, 0, 3.1, z - 0.27, z + 0.27, TINT.ashlar, 'du');
  for (const x of [-a, a]) for (const z of [-b / 3, b / 3]) s.box(x - 0.27, x + 0.27, 0, 3.1, z - 0.27, z + 0.27, TINT.ashlar, 'du');
  for (const x of [-3.2, 3.2]) s.opening('s', -b, x, 4.2, 0.8, 1.15).opening('n', b, x, 4.2, 0.8, 1.15);
  for (const z of [-1.8, 1.8]) s.opening('e', -a, z, 4.2, 0.8, 1.15).opening('w', a, z, 4.2, 0.8, 1.15);

  // The roof: tiles in two slopes round the court, or a flat roof with a parapet on both sides.
  const slope = (x0: number, z0: number, y0: number, x1: number, z1: number, y1: number, tint: Rgb): void => {
    s.face(tint, [-x0, y0, z0], [x0, y0, z0], [x1, y1, z1], [-x1, y1, z1]).face(tint, [x0, y0, -z0], [-x0, y0, -z0], [-x1, y1, -z1], [x1, y1, -z1]);
    s.face(tint, [x0, y0, z0], [x0, y0, -z0], [x1, y1, -z1], [x1, y1, z1]).face(tint, [-x0, y0, -z0], [-x0, y0, z0], [-x1, y1, z1], [-x1, y1, -z1]);
  };
  if (tiled) {
    const [mx, mz] = [(w + a) / 2, (d + b) / 2];
    slope(w + EAVE, d + EAVE, high, mx, mz, high + 1.75, TINT.tile);
    slope(mx, mz, high + 1.75, a - 0.3, b - 0.3, high, TINT.tile);
  } else {
    slope(w, d, high, w, d, high + 0.95, TINT.ashlar);
    slope(w, d, high + 0.95, w - 0.35, d - 0.35, high + 0.95, TINT.ashlar);
    slope(w - 0.35, d - 0.35, high + 0.95, w - 0.35, d - 0.35, high, TINT.ashlar);
    slope(w - 0.35, d - 0.35, high, a + 0.35, b + 0.35, high, TINT.earthRoof);
    slope(a + 0.35, b + 0.35, high, a + 0.35, b + 0.35, high + 0.95, TINT.plaster);
    slope(a + 0.35, b + 0.35, high + 0.95, a, b, high + 0.95, TINT.plaster);
    ring(a, b, high, high + 0.95, TINT.plaster);
  }

  for (const x of [-9.6, -5.8, 5.8, 9.6]) s.opening('s', d, x, 4.1, 0.75, 1.1);
  for (const x of [-9, -4.5, 0, 4.5, 9]) s.opening('n', -d, x, 4.1, 0.75, 1.1);
  for (const z of [-7, -2.4, 2.4, 7]) s.opening('e', w, z, 4.1, 0.75, 1.1).opening('w', -w, z, 4.1, 0.75, 1.1);
  // The door in its frame of dressed stone, with steps down to the lane.
  s.opening('s', d, 0, 0, 1.7, 2.7, TINT.timber);
  s.box(-1.35, -0.85, 0, 2.7, d, d + 0.05, TINT.ashlar, 'dn').box(0.85, 1.35, 0, 2.7, d, d + 0.05, TINT.ashlar, 'dn').box(-1.5, 1.5, 2.7, 3.2, d, d + EAVE, TINT.ashlar, 'n');
  for (let i = 0; i < 4; i++) s.box(-1.6 - i * 0.15, 1.6 + i * 0.15, -MANSION.foot * 0.6, -0.32 * i - 0.02, d + i * 0.4, d + (i + 1) * 0.4, TINT.ashlar, 'dn');
  return s.build();
}

/** Footprint of `returneesHouse` in metres. */
const SMALL_HOUSE = { w: 8.4, d: 8 } as const;

/** A small house of the returned exiles: two low rooms of field stones beside a yard. */
function returneesHouse(): THREE.BufferGeometry {
  const s = new Solids([2.2, 1.8]);
  s.box(-4.2, 4.2, -DEEP_FOOT, 0.05, -4, 4, TINT.rubble, 'd', TINT.packedEarth);
  s.room(-4.2, 4.2, 0.05, 2.55, -4, -0.4, TINT.fieldstone, TINT.earthRoof, 0.90);
  s.room(-4.2, -0.9, 0.05, 2.3, -0.4, 4, TINT.fieldstone, TINT.earthRoof, 0.90);
  s.opening('s', -0.4, 1.4, 0.05, 0.95, 1.8).opening('e', -0.9, 1.6, 0.05, 0.9, 1.75).opening('n', -4, 1.8, 1.5, 0.5, 0.55);
  s.box(-0.9, 1.1, 0.05, 1.5, 3.55, 4, TINT.rubble, 'dw').box(2.3, 4.2, 0.05, 1.5, 3.55, 4, TINT.rubble).box(3.75, 4.2, 0.05, 1.5, -0.4, 3.55, TINT.rubble, 'dns');
  return s.build();
}

/** A house of the destroyed city: broken walls without a roof, and stones that fell from them. */
function ruinedHouse(): THREE.BufferGeometry {
  const s = new Solids([2.2, 1.8]);
  s.box(-5, 5, -DEEP_FOOT, 0.03, -5.2, 5.2, TINT.rubble, 'd', TINT.packedEarth);
  const wall = (x0: number, x1: number, z0: number, z1: number, high: number): void => {
    s.box(x0, x1, 0, high, z0, z1, TINT.rubble);
  };
  wall(-5, -1.5, -5.2, -4.6, 1.9);
  wall(-1.5, 1.6, -5.2, -4.6, 1.1);
  wall(3, 5, -5.2, -4.6, 0.7);
  wall(-5, -4.4, -4.6, -1, 1.4);
  wall(-5, -4.4, -0.2, 3.4, 0.6);
  wall(4.4, 5, -4.6, 0.4, 1.6);
  wall(-4.4, -0.8, -1.6, -1, 0.9);
  wall(1.2, 4.4, -1.6, -1, 0.5);
  for (const [x, z, k] of [[-2.6, 1.4, 0.8], [0.4, 2.6, 0.55], [2.4, 0.6, 0.9], [-0.6, -3.2, 0.6]] as const) {
    s.box(x - k, x + k, -0.3, 0.3 + 0.35 * k, z - 0.7 * k, z + 0.8 * k, TINT.fieldstone);
  }
  return s.build();
}

/** Footprint of `stall` in metres. */
const STALL = { w: 4, d: 2.8 } as const;

/** A stall of the market: a counter of stone, jars and baskets on it, and a cloth on four posts. */
function stall(): THREE.BufferGeometry {
  const s = new Solids();
  const [post, cloth]: [Rgb, Rgb] = [TINT.timber, [0.56, 0.47, 0.34]];
  s.box(-2, 2, -DEEP_FOOT, 0.06, -1.4, 1.4, TINT.rubble, 'd', TINT.packedEarth);
  for (const x of [-1.85, 1.85]) for (const [z, y] of [[-1.25, 2.75], [1.2, 2.3]] as const) s.box(x - 0.06, x + 0.06, 0, y, z - 0.06, z + 0.06, post, 'du');
  s.face(cloth, [-2, 2.22, 1.4], [2, 2.22, 1.4], [2, 2.76, -1.4], [-2, 2.76, -1.4]).face(cloth, [-2, 2.7, -1.4], [2, 2.7, -1.4], [2, 2.16, 1.4], [-2, 2.16, 1.4]);
  s.face([0.4, 0.2, 0.13], [-2, 1.92, 1.42], [2, 1.92, 1.42], [2, 2.22, 1.4], [-2, 2.22, 1.4]);
  s.box(-1.7, 1.7, 0.06, 0.9, 0.55, 1.15, [0.5, 0.44, 0.35]);
  for (const [x, tint] of [[-1.2, [0.42, 0.24, 0.15]], [-0.3, [0.5, 0.37, 0.17]], [0.6, [0.3, 0.1, 0.07]], [1.3, [0.42, 0.24, 0.15]]] as const) s.box(x - 0.24, x + 0.24, 0.9, 1.2, 0.62, 1.05, tint);
  for (const x of [-1.2, 0.1, 1.2]) s.drum(x, -0.7, 0.06, 0.85, 0.24, 0.2, 6, [0.45, 0.27, 0.17]);
  return s.build();
}

/** A public mikveh: a walled court with a stepped pool. A low wall parts those who go down from those who come up. */
function publicMikveh(s: Solids, foot: number): void {
  const [w, d] = [5, 6.5];
  s.box(-w, w, -foot, -1.75, -d, d, TINT.ashlar, 'd');
  s.box(-w, -w + 1.6, -1.75, 0, -d, d, TINT.ashlar, 'dw', TINT.paving).box(w - 1.6, w, -1.75, 0, -d, d, TINT.ashlar, 'de', TINT.paving);
  s.box(-w, w, -foot, 0, -d - 0.02, -d + 0.02, TINT.ashlar, 'd').box(-w - 0.02, -w + 0.02, -foot, 0, -d, d, TINT.ashlar, 'd').box(w - 0.02, w + 0.02, -foot, 0, -d, d, TINT.ashlar, 'd');
  for (let i = 0; i < 6; i++) s.box(-w + 1.6, w - 1.6, -1.75, -0.02 - i * 0.29, d - 1.1 - (i + 1) * 0.95, d - 1.1 - i * 0.95, TINT.paving, 'dewn');
  s.box(-w + 1.6, w - 1.6, -foot, 0, d - 1.1, d, TINT.ashlar, 'dew', TINT.paving);
  s.face(TINT.water, [-w + 1.6, -0.95, d - 4.6], [w - 1.6, -0.95, d - 4.6], [w - 1.6, -0.95, -d + 0.6], [-w + 1.6, -0.95, -d + 0.6]);
  s.box(-0.14, 0.14, -1.75, 0.25, -1.4, d - 1.1, TINT.plaster);
  s.box(-w, w, 0, 2.1, -d, -d + 0.6, TINT.ashlar).box(-w, -w + 0.5, 0, 2.1, -d + 0.6, d, TINT.ashlar, 'dn').box(w - 0.5, w, 0, 2.1, -d + 0.6, d, TINT.ashlar, 'dn');
}

// ---------------------------------------------------------------------------------------------------
// Walls and gates
// ---------------------------------------------------------------------------------------------------

/** A gate in a wall that runs along x. Its towers stand out at +z, and its doors of timber are closed. */
function gateHouse(s: Solids, foot: number, { passage = 4.2, tower = 4, deep = 7, high = 10.5, tint = TINT.fieldstone as Rgb } = {}): void {
  const p = passage / 2;
  for (const side of [-1, 1] as const) {
    const [x0, x1] = side < 0 ? [-p - tower, -p] : [p, p + tower];
    s.box(x0, x1, -foot, high, -deep / 2, deep / 2 + 1.2, tint, 'd', TINT.paving);
    for (const k of [0.17, 0.5, 0.83]) {
      const x = x0 + tower * k;
      s.box(x - 0.42, x + 0.42, high, high + 0.9, deep / 2 + 0.7, deep / 2 + 1.2, tint).box(x - 0.42, x + 0.42, high, high + 0.9, -deep / 2, -deep / 2 + 0.5, tint);
    }
    s.opening('s', deep / 2 + 1.2, (x0 + x1) / 2, high - 3.2, 0.5, 1.1);
  }
  s.box(-p, p, -foot, 0.06, -deep / 2, deep / 2, tint, 'dew', TINT.paving);
  s.box(-p, p, 4.3, high - 1.6, -deep / 2 + 0.5, deep / 2 - 0.4, tint, 'ew', TINT.paving);
  s.box(-p, -0.03, 0.06, 4.3, -0.16, 0.16, TINT.timber, 'duew').box(0.03, p, 0.06, 4.3, -0.16, 0.16, TINT.timber, 'duew');
  // Its bars (Nechemyah 3:3).
  for (const y of [1.4, 2.9]) s.box(-p, p, y, y + 0.26, -0.34, -0.16, [0.34, 0.22, 0.13], 'ewn').box(-p, p, y, y + 0.26, 0.16, 0.2, [0.3, 0.26, 0.22], 'ewn');
}

/** A square tower with merlons. */
function squareTower(s: Solids, foot: number, half: number, high: number, tint: Rgb): void {
  s.box(-half, half, -foot, high, -half, half, tint, 'd', TINT.paving);
  for (const k of [-0.72, -0.24, 0.24, 0.72]) {
    const u = k * half;
    s.box(u - 0.5, u + 0.5, high, high + 0.9, half - 0.5, half, tint).box(u - 0.5, u + 0.5, high, high + 0.9, -half, -half + 0.5, tint);
    s.box(half - 0.5, half, high, high + 0.9, u - 0.5, u + 0.5, tint).box(-half, -half + 0.5, high, high + 0.9, u - 0.5, u + 0.5, tint);
  }
  for (const side of ['n', 's', 'e', 'w'] as const) s.opening(side, side === 'n' || side === 'w' ? -half : half, 0, high - 3.4, 0.5, 1.2);
}

/** Puts a figure of `w` × `d` metres on the ground. It returns the solids at its floor and the depth of its base. */
function stand(out: CellSolids, x: number, z: number, w: number, d: number, yaw: number, lift = 0.1): [Solids, number] {
  const seat = seatOn(ground, x, z, w, d, yaw, lift);
  return [out.at(x, seat.floor, z, yaw), seat.fall + 1.4];
}

/** Stalls on both sides of a street, and the street between them. */
function market(plot: Plot, rand: () => number, stalls: Lot[], street: CellSolids, path: readonly Pt[], width: number, tint: Rgb, share = 0.8): void {
  drapedWay(street, ground, path, width, tint, { step: 5, lift: 0.14, edge: 2.2 });
  for (let i = 1; i < path.length; i++) {
    const [[ax, az], [bx, bz]] = [path[i - 1]!, path[i]!];
    const run = hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / run, (bz - az) / run];
    for (const side of [-1, 1] as const) {
      for (let u = 3; u < run - 2; u += STALL.w + 0.5) {
        const off = side * (width / 2 + STALL.d / 2 + 0.15);
        const [x, z] = [ax + dx * u - dz * off, az + dz * u + dx * off];
        // The front of a stall is at +z, and it looks to the street.
        const yaw = atan2(dz * side, -dx * side);
        if (rand() > share || !plot.claim(x, z, STALL.w, STALL.d, yaw)) continue;
        const lot = lotOn(ground, x, z, STALL.w, STALL.d, yaw, [1, 1, 1], { fall: 3.4, lift: 0.1 });
        if (!lot) continue;
        const tone = 0.88 + rand() * 0.2;
        stalls.push({ ...lot, tint: [tone, tone * (0.94 + rand() * 0.08), tone * (0.86 + rand() * 0.14)] });
      }
    }
    // The street itself stays open.
    for (let u = 0; u <= run; u += 2) plot.take(ax + dx * u, az + dz * u, width, width, 0);
  }
}

// ---------------------------------------------------------------------------------------------------
// Bayis Rishon
// ---------------------------------------------------------------------------------------------------

/** The six blocks of houses that already stand in the Mishneh: x, z and bearing. */
const MISHNEH_BLOCKS = [
  [-451, 272, 0.15], [-370, 266, -0.08], [-289, 263, -0.18], [-462, 354, -0.13], [-377, 355, 0.19], [-291, 349, -0.08],
] as const;

function* buildRishon(city: CityExpansion, { stone, plain }: CityMaterials, site: CitySite): Steps<CityExpansion> {
  const rand = seededRandom(480170);
  const rects: readonly Rect[] = [
    [52, 130, 266, 350], [-7, 37, 454, 502], [28, 68, 538, 578], [-34, 9, 603, 649], [-50, -9, 250, 312], [8, 54, 271, 313],
    [18, 86, 174, 272], [64, 92, 208, 236], [-24, 24, 209, 249], [-72, 72, 314, 369], [-324, -304, 210, 230],
  ];
  const onLine = lineFinder([
    [[[0, 244], [-2.5, 308], [-3.6, 360], [-5.5, 382], [-10, 420], [-10, 564], [-13, 608.6]], 6.6],
    ...RISHON_WALLS.map((line) => [line, 5] as const),
    [[[44, 560], [40, 640], [30, 712]], 7], [BROAD_WALL, 5],
  ]);
  const open = (x: number, z: number): boolean => z > 144 && !rects.some((r) => inRect(r, x, z))
    && !onLine(x, z)
    && !MISHNEH_BLOCKS.some(([bx, bz, turn]) => {
      const [dx, dz] = [x - bx, z - bz];
      return Math.abs(dx * cos(turn) - dz * sin(turn)) < 32.5 && Math.abs(dx * sin(turn) + dz * cos(turn)) < 33;
    });
  const plot = new Plot(open, site.trees);
  // Reserve intra-mural Ten Gezeiros sites (Ginas Veradim, Kivrei Beis David, Kever Chuldah) + exterior entry stair approaches.
  for (const s of reservedIntraMuralGezeirosSites('bayis_rishon')) {
    plot.take(s.x, s.z, s.w + 2.4, s.d + 2.4, s.yaw);
    const stepOff = s.d / 2 + 1.8;
    plot.take(s.x + stepOff * sin(s.yaw), s.z + stepOff * cos(s.yaw), 4.6, 3.6, s.yaw);
  }
  const infill = { source: 'city_estimated_infill', layer: 'estimated' } as const;
  const mishneh = { source: 'rishon_mishneh_makhtesh', layer: 'estimated', gate: 'broad-wall' } as const;
  yield;

  // --- The market lane of the Makhtesh, in the valley between the two hills ------------------------------
  const stalls: Lot[] = [];
  const [ways, lanes] = [new CellSolids(), new CellSolids()];
  market(plot, rand, stalls, ways, [[-147, 236], [-151, 268], [-144, 328], [-137, 370], [-132, 418], [-127, 466]], 5.4, TINT.packedEarth);
  city.scatter('rishon-makhtesh-stalls', stall(), plain, stalls, { ...mishneh, tier: 2 });
  yield;

  // --- Four-room houses: Ir David goes down to the Kidron and to the valley, and the Mishneh fills the hill ----
  const isRishonForeground = (lot: Lot): boolean =>
    lot.z >= 365 && lot.z <= 565 && lot.x >= -172 && lot.x <= 40;
  const house = function* (name: string, info: typeof infill | typeof mishneh, out: CellSolids, share: number, quarters: readonly Quarter[]): Steps<void> {
    const [low, upper, fg]: [Lot[], Lot[], Lot[]] = [[], [], []];
    for (const q of quarters) {
      paveLanes(out, plot, yield* houseRows(plot, rand, q, (lot) => {
        if (isRishonForeground(lot)) fg.push(lot);
        else (rand() < share ? upper : low).push(lot);
        return true;
      }, rishonGround), q.lane - 0.9, TINT.packedEarth, 2.8);
    }
    for (const [lots, high] of [[low, false], [upper, true]] as const) {
      city.scatter(`${name}-${high ? 'upper' : 'low'}`, deepFourRoomHouse(high), stone, lots, { ...info, tier: 1 });
    }
    if (fg.length) {
      city.scatter(`${name}-fg`, foregroundRishonHouse(), stone, fg, { ...info, tier: 1 });
    }
  };
  const iron = { unit: FOUR_ROOM, size: [0.78, 0.92], fall: 2.5, alley: 5, bend: 2.6 } as const;
  const eastSlopeIron = { unit: FOUR_ROOM, size: [0.78, 0.92], fall: 1.95, alley: 5, bend: 1.8 } as const;
  yield* house('rishon-ir-david-houses', infill, lanes, 0.38, [
    { ...iron, area: [[-54, 378], [-15, 378], [-15, 604], [-35, 650], [-43, 673], [-59, 480]], yaw: PI / 2, lane: 3.6, front: -12.3 },
    { ...eastSlopeIron, area: [[-1, 378], [94, 378], [72, 404], [36, 438], [26, 476], [24, 512], [24, 600], [22, 646], [10, 658], [10, 602], [-1, 602]], yaw: PI / 2, lane: 3.6, front: 0.4 },
  ]);
  yield* house('rishon-mishneh-houses', mishneh, ways, 0.3, [
    { ...iron, area: [[-252, 224], [-158, 232], [-158, 268], [-151, 328], [-144, 370], [-139, 418], [-134, 472], [-160, 474], [-252, 460]], yaw: 1.72, lane: 3.6, front: -197.1 + 3.6 },
    { ...iron, area: [[-138, 230], [-62, 230], [-66, 323], [-70, 473], [-119, 473], [-125, 418], [-130, 370], [-137, 328], [-143, 268]], yaw: 1.72, lane: 3.6, front: -184.6 },
    { ...iron, area: [[-484, 392], [-254, 386], [-254, 460], [-278, 459], [-400, 445], [-474, 418]], yaw: -0.08, lane: 3.6 },
    { ...iron, area: [[-524, 320], [-512, 262], [-487, 240], [-487, 420], [-512, 380]], yaw: PI / 2, lane: 3.6 },
  ]);
  lanes.emit(city, 'rishon-ir-david-lanes', plain, { ...infill, tier: 3 });
  ways.emit(city, 'rishon-mishneh-lanes', plain, { ...mishneh, tier: 2 });
  yield;

  // --- The royal courts south of Har HaBayis (Melachim I 7:6–12) -----------------------------------------
  const royal = { source: 'rishon_beis_yaar_halevanon', layer: 'estimated' } as const;
  const [court, cedar] = [new Solids(), new Solids()];
  {
    // The hall of pillars: fifty amos by thirty, open on every side.
    const [w, d] = [25 * AMAH, 15 * AMAH];
    const [x, z] = [-31, 157.5];
    const seat = seatOn(ground, x, z, 2 * w + 1.6, 2 * d + 1.6, 0, 0.35);
    court.at(x, seat.floor, z).box(-w - 0.8, w + 0.8, -seat.fall - 1.4, 0, -d - 0.8, d + 0.8, TINT.ashlar, 'd', TINT.paving);
    cedar.at(x, seat.floor, z);
    for (let i = 0; i < 6; i++) for (const row of [-1, 0, 1]) {
      const [px, pz] = [-w + 0.9 + (i * (2 * w - 1.8)) / 5, row * (d - 0.9)];
      cedar.box(px - 0.42, px + 0.42, 0, 5.6, pz - 0.42, pz + 0.42, TINT.cedar, 'du');
      court.box(px - 0.66, px + 0.66, 0, 0.42, pz - 0.66, pz + 0.66, TINT.ashlar);
    }
    cedar.box(-w - 0.3, w + 0.3, 5.6, 6.5, -d - 0.3, d + 0.3, TINT.cedar, 'u');
    court.room(-w - 0.35, w + 0.35, 6.45, 6.6, -d - 0.35, d + 0.35, TINT.plaster, TINT.earthRoof, 1);
  }
  {
    // The hall of the throne, where he judged. It opens to the court, and six steps go up to the seat (Melachim I 10:19).
    const [w, d, high] = [10.2, 7.6, 8.4];
    const [x, z] = [-31, 203];
    const seat = seatOn(ground, x, z, 2 * w, 2 * d, 0, 0.35);
    court.at(x, seat.floor, z).box(-w, w, -seat.fall - 1.4, 0, -d, d, TINT.ashlar, 'd', TINT.paving);
    court.box(-w, w, 0, high, d - 1.1, d, TINT.ashlar, 'd').box(-w, -w + 1.1, 0, high, -d, d - 1.1, TINT.ashlar, 'ds').box(w - 1.1, w, 0, high, -d, d - 1.1, TINT.ashlar, 'ds');
    for (const side of [-1, 1] as const) {
      const [x0, x1] = side < 0 ? [-w + 1.1, -4.4] : [4.4, w - 1.1];
      court.box(x0, x1, 0, high, -d, -d + 1.1, TINT.ashlar, 'd');
      for (const u of [-5.6, 0, 5.6]) court.opening(side < 0 ? 'w' : 'e', side * w, u, 5.4, 0.9, 1.5);
      cedar.at(x, seat.floor, z).box(side * 1.7 - 0.45, side * 1.7 + 0.45, 0, 6.6, -d + 0.1, -d + 1, TINT.cedar, 'du');
      court.at(x, seat.floor, z);
    }
    court.box(-4.4, 4.4, 6.6, high, -d, -d + 1.1, TINT.ashlar, 'ewu');
    // Cedar from floor to floor on the inner walls (Melachim I 7:7).
    cedar.at(x, seat.floor, z).box(-w + 1.1, w - 1.1, 0.02, 7.6, d - 1.24, d - 1.1, TINT.cedar, 'dsewu').box(-w + 1.1, -w + 1.24, 0.02, 7.6, -d + 1.1, d - 1.24, TINT.cedar, 'dwnsu').box(w - 1.24, w - 1.1, 0.02, 7.6, -d + 1.1, d - 1.24, TINT.cedar, 'densu');
    cedar.box(-w - 0.4, w + 0.4, high, high + 0.8, -d - 0.4, d + 0.4, TINT.cedar, 'u');
    court.room(-w - 0.45, w + 0.45, high + 0.75, high + 0.9, -d - 0.45, d + 0.45, TINT.plaster, TINT.earthRoof, 1);
    for (let i = 0; i < 6; i++) court.box(-2.6 + i * 0.22, 2.6 - i * 0.22, i * 0.24, (i + 1) * 0.24, 1.2 + i * 0.52, d - 1.24, [1.06, 1.02, 0.94], 'ds');
    cedar.box(-0.75, 0.75, 1.44, 3.5, 5.4, 5.66, [1.0, 0.82, 0.42]).box(-0.75, 0.75, 1.44, 1.95, 4.7, 5.4, [1.0, 0.82, 0.42], 's');
  }
  // The other court between them: three courses of dressed stone and one of cedar beams (Melachim I 7:12).
  const courtWall = new CellSolids();
  const yard = [[-48.6, 168], [-48.6, 193]] as const;
  const style = { thickness: 1.1, step: 5, foot: 1.2 } as const;
  const ring: readonly Pt[][] = [[yard[0], yard[1]], [[-13.4, 168], [-13.4, 193]], [yard[0], [-44.6, 168]], [[-17.4, 168], [-13.4, 168]], [yard[1], [-42.6, 193]], [[-19.4, 193], [-13.4, 193]]];
  for (const line of ring) wallAlong(courtWall, ground, line, { ...style, height: 1.8, tint: TINT.ashlar });
  city.solid('rishon-royal-courts', court, stone, { ...royal, tier: 1, receiveShadow: true });
  city.solid('rishon-royal-cedar', cedar, plain, { ...royal, tier: 1, receiveShadow: true });
  courtWall.emit(city, 'rishon-royal-court-wall', stone, { ...royal, tier: 1 });
  const beams = new CellSolids();
  const raised: Ground = { top: (x, z) => ground.top(x, z) + 1.8, low: (x, z) => ground.top(x, z) + 1.8 };
  for (const line of ring) wallAlong(beams, raised, line, { ...style, thickness: 1.2, height: 0.42, tint: TINT.cedar, foot: 0 });
  beams.emit(city, 'rishon-royal-court-beams', plain, { ...royal, tier: 2 });
  yield;

  // --- The Water Gate in the eastern wall, above the Gihon ------------------------------------------------
  // Nechemyah 3:26 and 12:37 name Sha'ar HaMayim in the east, beside the Ophel. That Bayis Rishon had a gate in the same place
  // is an estimate.
  const gates = new CellSolids();
  gateHouse(...stand(gates, 48.5, 458, 12.6, 9.4, 1.07), { tint: TINT.ashlar });
  gates.emit(city, 'rishon-water-gate', stone, { source: 'ir_david', layer: 'estimated', tier: 1 });
  yield;

  // --- Terraces on the slope to the Kidron, below the wall ------------------------------------------------
  const terraces = new CellSolids();
  for (let i = 0; i < 4; i++) {
    const out = 22 + i * 14;
    wallAlong(terraces, ground, [[62 + out * 0.72, 474], [52 + out * 0.72, 520], [64 + out * 0.45, 575], [52 + out * 0.45, 640], [40 + out * 0.45, 686]], { thickness: 0.85, height: 0.65, tint: TINT.rubble, step: 4.5, foot: 2.8 });
  }
  terraces.emit(city, 'rishon-kidron-terraces', stone, { ...infill, tier: 2 });
  yield;

  // --- Ten Gezeiros of Jerusalem (Ginas Veradim, Kivrei Beis David, Kever Chuldah, extra-mural kilns/tombs/refuse) ---
  buildTenGezeirosCityFeatures('bayis_rishon', city, rishonGround, { stone, cloth: plain, plain });
  return city;
}

// ---------------------------------------------------------------------------------------------------
// Ezra and Nechemyah
// ---------------------------------------------------------------------------------------------------

/**
 * Twelve gates and towers in the order of Nechemyah 3, against the clock from the north-east. `yaw` turns the outer side of
 * the gate: 0 looks south and PI looks north. The names and the order are written, and every place is an estimate.
 *
 * From Sha'ar HaGai to Sha'ar HaAshpos the builders repaired a thousand amos of the wall (Nechemyah 3:13). Along
 * `EZRA_WALL` these two gates stand 480 m apart, which is a thousand amos of 48 cm.
 *
 * Nechemyah names more points, which are not drawn: Sha'ar Ephraim (8:16, 12:39), HaMigdal HaYotzei (3:25-27) and
 * Sha'ar HaMizrach (3:29).
 */
export const NECHEMYAH_GATES = [
  { id: 'hatzon', he: 'שער הצאן', verse: '3:1', at: [72, -180.6], yaw: PI + 0.12, tower: false },
  { id: 'hameah', he: 'מגדל המאה', verse: '3:1', at: [31, -186], yaw: PI, tower: true },
  { id: 'chananel', he: 'מגדל חננאל', verse: '3:1', at: [-31, -186], yaw: PI, tower: true },
  { id: 'hadagim', he: 'שער הדגים', verse: '3:3', at: [-82, -180.2], yaw: PI - 0.11, tower: false },
  { id: 'hayeshanah', he: 'שער הישנה', verse: '3:6', at: [-129, -151.5], yaw: -PI / 2 - 0.28, tower: false },
  { id: 'hatanurim', he: 'מגדל התנורים', verse: '3:11', at: [-44, 156], yaw: -PI / 2, tower: true },
  { id: 'hagai', he: 'שער הגיא', verse: '3:13', at: [-44, 194.2], yaw: -PI / 2, tower: false },
  { id: 'haashpos', he: 'שער האשפות', verse: '3:14', at: [-22, 656], yaw: 0, tower: false },
  { id: 'haayin', he: 'שער העין', verse: '3:15', at: [7.6, 654], yaw: 0.51, tower: false },
  { id: 'hamayim', he: 'שער המים', verse: '3:26', at: [84, 381], yaw: 0.88, tower: false },
  { id: 'hasusim', he: 'שער הסוסים', verse: '3:28', at: [84.2, 188], yaw: PI / 2 - 0.05, tower: false },
  { id: 'hamifkad', he: 'שער המפקד', verse: '3:31', at: [124.5, -150], yaw: PI / 2 + 0.44, tower: false },
] as const satisfies readonly { id: string; he: string; verse: string; at: Pt; yaw: number; tower: boolean }[];

/** The stretch of the Broad Wall that Nachman Avigad dug up, 65 m long: from the fourth to the fifth point of its line. */
const BROAD_WALL_DUG = BROAD_WALL.slice(3, 5);

function* buildEzra(city: CityExpansion, { stone, plain }: CityMaterials, site: CitySite): Steps<CityExpansion> {
  const rand = seededRandom(52000);
  const rects: readonly Rect[] = [
    [52, 130, 266, 350], [28, 68, 538, 578], [-34, 9, 603, 649], [-161, -111, 345, 395], [-8, 34, 432, 476], [-712, -660, 208, 262],
  ];
  const onLine = lineFinder([
    [[[0, 218], [0, 310], [-10, 420], [-13, 608.6]], 4.8], [EZRA_WALL, 4], [EZRA_CROSS_WALL, 4], [BROAD_WALL, 3.4], [BROAD_WALL_DUG, 5.2],
  ]);
  const open = (x: number, z: number): boolean => z > 146 && !rects.some((r) => inRect(r, x, z)) && !onLine(x, z)
    && !NECHEMYAH_GATES.some(({ at }) => hypot(x - at[0], z - at[1]) < 9);
  const plot = new Plot(open, site.trees);
  for (const s of reservedIntraMuralGezeirosSites('bayis_sheni_ezra')) {
    plot.take(s.x, s.z, s.w + 2.4, s.d + 2.4, s.yaw);
    const stepOff = s.d / 2 + 1.8;
    plot.take(s.x + stepOff * sin(s.yaw), s.z + stepOff * cos(s.yaw), 4.6, 3.6, s.yaw);
  }
  yield;

  // --- The wall north of Har HaBayis, open where the viaduct crosses it, and the gates and towers ---------------
  // The verses give the names and the order. No excavation fixes the place of a gate, so the layer is an estimate.
  const gates = { source: 'ezra_nechemyah_gates', layer: 'estimated' } as const;
  const [north, towers] = [new CellSolids(), new CellSolids()];
  const style = { thickness: 2.5, height: 6.4, tint: TINT.estimate, step: 7, foot: 2 } as const;
  for (const line of EZRA_NORTH_WALL) wallAlong(north, ground, line, style);
  north.emit(city, 'ezra-north-wall', stone, { source: 'ezra_nechemyah_gates', layer: 'estimated', tier: 1 });
  for (const { at: [x, z], yaw, tower } of NECHEMYAH_GATES) {
    if (tower) {
      const [s, foot] = stand(towers, x, z, 9, 9, yaw);
      squareTower(s, foot, 4.4, 13, TINT.fieldstone);
    } else gateHouse(...stand(towers, x, z, 10.8, 8, yaw), { passage: 3.4, tower: 3.4, deep: 6.4, high: 9.4 });
  }
  towers.emit(city, 'ezra-gates-of-nechemyah', stone, { ...gates, tier: 1 });
  yield;

  // --- Few houses, close together at the north end of Ir David and on the Ophel. Beside them, houses in ruins ------
  const few = { source: 'ezra_city_wide_few_people', layer: 'estimated' } as const;
  const [homes, ruins]: [Lot[], Lot[]] = [[], []];
  const row = { size: [0.86, 1.06], fall: 3.7, lane: 4.4, yaw: PI / 2, unit: SMALL_HOUSE } as const;
  const lanes = new CellSolids();
  const lived: readonly Quarter[] = [
    { ...row, area: [[4.4, 228], [48, 228], [48, 344], [4.4, 344]], front: 5 },
    { ...row, area: [[-40, 228], [-4.4, 228], [-4.4, 344], [-41, 344]], front: -5 + row.lane },
    { ...row, area: [[-2, 352], [44, 352], [40, 398], [-6, 398]], front: 0.4 },
  ];
  for (const q of lived) {
    paveLanes(lanes, plot, yield* houseRows(plot, rand, q, (lot, w, d) => {
      const roll = rand();
      if (roll < 0.42) homes.push(lot);
      else if (roll < 0.6) ruins.push({ ...lot, scale: [w / 10, 0.8 + rand() * 0.5, d / 10.4] });
      return roll < 0.6;
    }), 2.4, TINT.packedEarth);
  }
  // Towards the south and on the Western Hill the ground lies open, with broken walls here and there.
  const broken = function* (area: readonly Pt[], yaw: number, share: number): Steps<void> {
    yield* houseRows(plot, rand, { area, yaw, lane: 9, unit: { w: 10, d: 10.4 }, size: [0.8, 1.1], fall: 3.5 }, (lot) => {
      if (rand() > share) return false;
      const k = 0.78 + rand() * 0.2;
      ruins.push({ ...lot, yaw: lot.yaw + (rand() - 0.5) * 0.4, scale: [lot.scale[0], 0.5 + rand() * 0.9, lot.scale[2]], tint: [lot.tint[0] * k, lot.tint[1] * k, lot.tint[2] * k] });
      return true;
    });
  };
  yield* broken([[-42, 402], [60, 402], [12, 440], [8, 552], [18, 606], [18, 640], [-34, 648]], PI / 2, 0.035);
  yield* broken([[-500, 262], [-420, 232], [-268, 222], [-60, 230], [-66, 470], [-280, 456], [-470, 416]], 0.7, 0.012);
  city.scatter('ezra-houses-of-the-returned', returneesHouse(), stone, homes, { ...few, tier: 1 });
  city.scatter('ezra-houses-not-built', ruinedHouse(), stone, ruins, { ...few, tier: 1 });
  lanes.emit(city, 'ezra-lanes', plain, { ...few, tier: 3 });
  yield;

  // --- The broken wall of the city before the exile (Nechemyah 1:3, 2:13) ------------------------------------------
  // The builders "left Yerushalayim as far as the Broad Wall", and the procession passed it (Nechemyah 3:8, 12:38). So part
  // of it still stood as a landmark.
  // The 65 m that were dug up are 7 m wide, as in Bayis Rishon. The line on both sides of them is an estimate.
  const breach = new CellSolids();
  const line = BROAD_WALL.slice(1, -1).filter(([x]) => x > -480);
  const dug = line.indexOf(BROAD_WALL_DUG[0]!);
  for (const [stretch, thickness] of [[line.slice(0, dug + 1), 3.4], [BROAD_WALL_DUG, 7], [line.slice(dug + 1), 3.4]] as const) {
    wallAlong(breach, ground, stretch, { thickness, height: 3.2, tint: TINT.rubble, step: 6, ruin: 0.9, foot: 1.4 }, rand);
  }
  breach.emit(city, 'ezra-broken-outer-wall', stone, { ...few, tier: 2 });
  buildTenGezeirosCityFeatures('bayis_sheni_ezra', city, ground, { stone, cloth: plain, plain });
  return city;
}

// ---------------------------------------------------------------------------------------------------
// Bayis Sheni
// ---------------------------------------------------------------------------------------------------

/** Every part begins at medium quality. Below that the older, simpler houses of `jerusalemCity.ts` stay in their places. */
function* buildSheni(city: CityExpansion, { stone, plain }: CityMaterials, site: CitySite): Steps<LivingCity> {
  const rand = seededRandom(394480);
  const onLine = lineFinder([
    [FIRST_WALL.west, 6], [FIRST_WALL.south, 6], [FIRST_WALL.east, 6], [[FIRST_WALL.north[0][0], FIRST_WALL.north[1][1]], 5], [THIRD_WALL, 6],
    [[[-245, -455], [-40, -490], [155, -445]], 7.5], ...SECOND_WALL.map((line) => [line, 5] as const),
  ]);
  const palace: Rect = [-692, -604, 131, 200];
  const rects: readonly Rect[] = [
    [-392, -350, 127, 171], [-321, -281, 134, 174], [-377, -333, 195, 239], [-303, -261, 201, 253], [-748, -722, 153, 179], [-482, -414, -34, 114], palace,
    [-568, -502, 84, 168],
  ];
  // The street on the ridge of Ir David. The pool of the First Temple beside it was no longer in use.
  const ridge: readonly Pt[] = [[-6, 384], [-10, 420], [-10, 564], [-14, 640], [-22, 720], [-34, 790]];
  const open = (x: number, z: number): boolean => (site.clear(x, z, 1.2) || (inRect([-40, 16, 392, 648], x, z) && distanceToLine(ridge, x, z) > 5)) && !rects.some((r) => inRect(r, x, z)) && !onLine(x, z);
  const plot = new Plot(open, site.trees);
  // Reserve intra-mural Ten Gezeiros sites (Ginas Veradim, Kivrei Beis David, Kever Chuldah, Pilgrim Hospitality Courts) + entry steps.
  for (const s of reservedIntraMuralGezeirosSites('bayis_sheni')) {
    plot.take(s.x, s.z, s.w + 2.6, s.d + 2.6, s.yaw);
    const stepOff = s.d / 2 + 1.9;
    plot.take(s.x + stepOff * sin(s.yaw), s.z + stepOff * cos(s.yaw), 5.2, 3.6, s.yaw);
  }
  const life = { source: 'sheni_yerushalayim_houses', layer: 'estimated' } as const;
  const infill = { source: 'city_estimated_infill', layer: 'estimated' } as const;
  const walls = { source: 'jerusalem_city_walls_circuit', layer: 'estimated' } as const;
  yield;

  // --- Streets with stalls: Upper Market, Tyropoeon Lower Market, and East-West Market Thoroughfare -----------------
  const stalls: Lot[] = [];
  const streets = new CellSolids();
  // Reserve the North-South Tyropoeon Valley lane BEFORE placing market stalls so stalls never obstruct the 5.2 m street.
  for (let z = -192; z <= 78; z += 2) plot.take(-238, z, 6.8, 6.8, 0);
  market(plot, rand, stalls, streets, [[-470, 372], [-402, 303], [-330, 262]], 6, TINT.paving);
  market(plot, rand, stalls, streets, [[-262, 372], [-214, 402], [-160, 412]], 5, TINT.paving, 0.6);
  // East-West Tyropoeon Market Street running from the Second Wall opening (x = -398, z = 0) toward the Western Wall.
  market(plot, rand, stalls, streets, [[-408, 0], [-318, 0], [-216, 0]], 5.8, TINT.paving, 0.72);
  // North-South Tyropoeon Valley lane split flush at the East-West Market edges (z = ±2.90, 0 gap & 0 coplanar overlap).
  drapedWay(streets, ground, [[-238, 78], [-238, 2.90]], 5.2, TINT.paving, { step: 5, lift: 0.14, edge: 2.2 });
  drapedWay(streets, ground, [[-238, -2.90], [-238, -192]], 5.2, TINT.paving, { step: 5, lift: 0.14, edge: 2.2 });

  drapedWay(streets, ground, ridge, 6.4, TINT.paving, { step: 5, lift: 0.14, edge: 2.2 });
  for (let i = 1; i < ridge.length; i++) {
    const [[ax, az], [bx, bz]] = [ridge[i - 1]!, ridge[i]!];
    for (let k = 0; k <= 40; k++) plot.take(ax + ((bx - ax) * k) / 40, az + ((bz - az) * k) / 40, 7.6, 7.6, 0);
  }
  yield;

  // --- Public mikvaos on the way up to the southern gates -------------------------------------------------------------
  const pools = new CellSolids();
  for (const [x, z, yaw] of [[-88, 404, 0.1], [-30, 392, 0], [22, 402, -0.1], [-90, 560, 0], [-70, 700, 0.15], [0, 520, 0]] as const) {
    if (plot.claim(x, z, 11.4, 14.4, yaw)) publicMikveh(...stand(pools, x, z, 10, 13, yaw, 1.9));
  }
  pools.emit(city, 'sheni-public-mikvaos', stone, { ...life, tier: 2 });
  yield;

  // --- Mansions of the Upper City round their courts -------------------------------------------------------------------
  const upper: readonly Pt[] = [[-716, 126], [-728, 166], [-702, 204], [-486, 431], [-216, 510], [-204, 440], [-196, 330], [-252, 296], [-252, 190], [-200, 128]];
  const mansions: [Lot[], Lot[]] = [[], []];
  const rich: Quarter = { area: [[-560, 180], [-478, 126], [-256, 126], [-256, 296], [-420, 372], [-545, 300]], yaw: 0.72, lane: 5.4, unit: MANSION, size: [0.84, 1.04], fall: 6.9, alley: 1, lift: 1.25 };
  const mansionLanes = yield* houseRows(plot, rand, rich, (lot) => {
    if (rand() < 0.3) return false;
    mansions[rand() < 0.62 ? 0 : 1].push({ ...lot, scale: [lot.scale[0], 1, lot.scale[2]] });
    return true;
  });
  paveLanes(streets, plot, mansionLanes, 4, TINT.paving);
  mansions.forEach((lots, i) => city.scatter(`sheni-upper-city-mansions-${i ? 'flat' : 'tiled'}`, mansion(i === 0), stone, lots, { source: 'upper_city_houses', layer: 'estimated', tier: 1 }));
  yield;

  // --- Houses of every quarter ----------------------------------------------------------------------------------------
  const sheniFgGeo = city.own(foregroundTownhousePair());
  const isSheniForeground = (lot: Lot): boolean =>
    // Tyropoeon Lower Market, East-West Market Street & Western Valley directly north of Wilson's Arch
    lot.x >= -340 && lot.x <= -180 && lot.z >= -115 && lot.z <= 92;
  const houses = function* (
    name: string,
    info: typeof life | typeof infill,
    pair: THREE.BufferGeometry,
    quarters: readonly (Quarter & { share?: number })[],
    paving?: number,
    splitForeground = false,
  ): Steps<void> {
    const lots: Lot[] = [];
    const fgLots: Lot[] = [];
    city.own(pair);
    for (const q of quarters) {
      const lanes = yield* houseRows(plot, rand, q, (lot) => {
        if (rand() > (q.share ?? 1)) return false;
        if (splitForeground && isSheniForeground(lot)) fgLots.push(lot);
        else lots.push(lot);
        return true;
      });
      if (paving) paveLanes(streets, plot, lanes, q.lane - paving, TINT.paving);
    }
    city.scatter(name, pair, stone, lots, { ...info, tier: 1 });
    if (fgLots.length) {
      city.scatter(`${name}-fg`, sheniFgGeo.clone(), stone, fgLots, { ...info, tier: 1 });
    }
  };
  const terraced = { unit: HOUSE_PAIR, size: [0.84, 1.08], fall: 3.8, alley: 2, lane: 3.7, bend: 3.6 } as const;
  yield* houses('sheni-upper-city-houses', life, housePair('tiled'), [{ ...terraced, bend: 4, area: upper, yaw: 0.72, lane: 4 }], 0.7);
  yield* houses('sheni-lower-city-houses', life, sheniFgGeo.clone(), [
    { ...terraced, area: [[-142, 330], [-15.6, 330], [-15.6, 600], [-20, 640], [-28, 720], [-30, 796], [-50, 868], [-56, 800], [-100, 780], [-118, 600], [-134, 420]], yaw: PI / 2, front: -15.4 + 3.7 },
    { ...terraced, area: [[0, 330], [62, 330], [122, 334], [90, 376], [36, 420], [8, 466], [8, 540], [12, 590], [18, 640], [8, 684], [-8, 728], [-16, 720], [-8, 640], [-4, 600], [-4, 420]], yaw: PI / 2, front: -4.2 },
    { ...terraced, area: [[-204, 440], [-196, 330], [-160, 330], [-150, 420], [-136, 520], [-130, 640], [-118, 760], [-116, 800], [-118, 884], [-150, 850], [-196, 690], [-204, 520]], yaw: 1.66 },
  ], 0.8);
  // The new quarter in the north stays strictly inside the Third Wall (no houses crossing or extending outside the wall),
  // and fills the Western Valley / Tyropoeon Street gap north of Wilson's Arch across all 3 amah standards (0.48, 0.54, 0.576 m).
  const tyropoeon = { unit: HOUSE_PAIR, size: [0.80, 1.00], fall: 4.5, alley: 2, lane: 3.4, bend: 2.2 } as const;
  yield* houses('sheni-northern-quarter-houses', infill, backgroundHousePair('mixed'), [
    { ...terraced, area: [[24, -474], [108, -484], [136, -366], [122, -346], [24, -346]], yaw: -0.1 },
    { ...terraced, area: [[-24, -474], [-24, -298], [-190, -298], [-264, -330], [-334, -424]], yaw: -0.13 },
    { ...terraced, area: [[-390, -26], [-208, -26], [-208, -210], [-278, -254], [-350, -200], [-388, -116]], yaw: 1.4 },
    // Tyropoeon Central / Lower Market Quarter directly north of Wilson's Arch (x ∈ [-392, -206], z ∈ [-26, +84]).
    { ...tyropoeon, area: [[-392, -26], [-206, -26], [-206, 84], [-392, 84]], yaw: 1.52, share: 1.0 },
    // Western Valley Quarter west of Second Wall & north of Xystus / First Wall, strictly inside Third Wall (open suburban plots per Josephus War 5.4.2).
    { ...tyropoeon, area: [[-608, -180], [-404, -180], [-404, -38], [-488, -38], [-488, 108], [-682, 108], [-652, -45]], yaw: 0.12, lane: 4.8, share: 0.24 },
  ], undefined, true);

  // Western Wall Colonnade Frontage Strip (x ∈ [-208, -182], z ∈ [-200, +78]): populates the Tyropoeon strip immediately
  // west of the 0.48 m Herodian Great Street while hiding synchronously at 0.54 m / 0.576 m via gate `'amah-48-strip'`.
  {
    const { bend, nw, wilson } = HERODIAN_WORLD_METERS;
    const dx = nw[0] - bend[0];
    const dz = nw[1] - bend[1];
    const len = hypot(dx, dz) || 1;
    const ux = dx / len;
    const uz = dz / len;
    const nx = -uz;
    const nz = ux;
    const uWil = (wilson[0] - bend[0]) * ux + (wilson[1] - bend[1]) * uz;
    const gateLanes = [48, 86, 138, 196, 258].map((off): readonly [Pt, Pt] => {
      const u = uWil + off;
      const gx = bend[0] + ux * u;
      const gz = bend[1] + uz * u;
      const dir = nx < 0 ? 1 : -1;
      return [[gx, gz], [gx + dir * nx * 24, gz + dir * nz * 24]];
    });
    const wallX48 = (z: number): number => bend[0] + ((nw[0] - bend[0]) * (bend[1] - z)) / (bend[1] - nw[1]);
    const frontageOpen = (x: number, z: number): boolean => (
      z >= -205 && z <= 78
      && x >= -214 && x <= wallX48(z) - 18.8
      && !rects.some((r) => inRect(r, x, z))
      && !onLine(x, z)
      && !gateLanes.some((seg) => distanceToLine(seg, x, z) < 6.8)
    );
    const frontageLots: Lot[] = [];
    const frontageQ: Quarter = {
      unit: HOUSE_PAIR,
      size: [0.80, 0.94],
      fall: 4.5,
      alley: 2,
      lane: 3.8,
      bend: 0.6,
      area: [[-212, -200], [-182, -200], [-182, 76], [-212, 76]],
      yaw: PI / 2,
    };
    // Share `plot` so frontage lots validate against already-placed Northern Quarter & Tyropoeon footprints (0 overlaps).
    yield* houseRows(plot, rand, frontageQ, (lot) => {
      frontageLots.push(lot);
      return true;
    }, ground, frontageOpen);
    city.scatter('sheni-western-wall-frontage-houses', sheniFgGeo, stone, frontageLots, {
      ...life,
      tier: 1,
      gate: 'amah-48-strip',
    });
  }

  city.scatter('sheni-market-stalls', stall(), plain, stalls, { ...life, tier: 2 });
  streets.emit(city, 'sheni-streets', stone, { ...life, tier: 3 });
  yield;

  // --- The Second Wall and gates in the walls ---------------------------------------------------------------------------
  const [second, towers] = [new CellSolids(), new CellSolids()];
  for (const line of SECOND_WALL) wallAlong(second, ground, line, { thickness: 2.8, height: 7.6, tint: TINT.estimate, step: 7, foot: 2 });
  second.emit(city, 'sheni-second-wall', stone, { ...walls, tier: 1 });
  for (const [x, z] of [[-398, 27], [-398, -27], [-394, -118], [-352, -208], [-276, -262]] as const) {
    const [s, foot] = stand(towers, x, z, 8.6, 8.6, 0);
    squareTower(s, foot, 4.3, 12.5, TINT.estimate);
  }
  // Gates: in the north of the Third Wall, in the First Wall towards the Hinnom valley, and in the Second Wall.
  for (const [x, z, yaw] of [[-228, -444.7, PI - 0.13], [-600, 325, -0.807], [-373, -163, -PI / 2 - 0.43]] as const) {
    gateHouse(...stand(towers, x, z, 14, 10, yaw), { passage: 4.4, tower: 4.6, deep: 7.4, high: 12, tint: TINT.estimate });
  }
  towers.emit(city, 'sheni-wall-towers-and-gates', stone, { ...walls, tier: 1 });
  yield;

  // --- The king's house beside the three towers: two halls and a paved court with columns --------------------------------
  const royal = new Solids();
  const [px, pz] = [-648, 166];
  const [hw, hd] = [41, 31];
  const seat = seatOn(ground, px, pz, 2 * hw, 2 * hd, 0, 0.3);
  royal.at(px, seat.floor, pz).box(-hw, hw, -seat.fall - 1.6, 0, -hd, hd, TINT.ashlar, 'd', TINT.paving);
  for (const side of [-1, 1] as const) {
    const [x0, x1] = side < 0 ? [-hw + 1, -hw + 25] : [hw - 25, hw - 1];
    royal.box(x0, x1, 0, 12.4, -hd + 1, hd - 1, TINT.ashlar, 'du').hipRoof(x0 - 0.7, x1 + 0.7, 12.4, -hd + 0.3, hd - 0.3, 5.2, TINT.tile);
    const [outer, inner] = side < 0 ? [x0, x1] : [x1, x0];
    for (let i = 0; i < 9; i++) {
      const z = -24 + i * 6;
      royal.opening(side < 0 ? 'w' : 'e', outer, z, 8.2, 1.3, 2.2).opening(side < 0 ? 'e' : 'w', inner, z, 8.2, 1.3, 2.2);
    }
    for (const x of [-9, -4.5, 0, 4.5, 9]) royal.opening('s', hd - 1, (x0 + x1) / 2 + x, 8.2, 1.3, 2.2).opening('n', -hd + 1, (x0 + x1) / 2 + x, 8.2, 1.3, 2.2);
    royal.opening(side < 0 ? 'e' : 'w', inner, 0, 0, 3.2, 5, TINT.cedar);
    // A walk with columns before each hall.
    const front = inner - side * 4.2;
    for (let i = 0; i < 9; i++) royal.drum(front, -26 + i * 6.5, 0, 5.4, 0.48, 0.42, 6, [1.04, 1, 0.93], false);
    royal.box(min(front, inner) - 0.4, max(front, inner) + 0.4, 5.4, 6.2, -26.8, 26.8, TINT.ashlar, '', TINT.earthRoof);
  }
  // Steps from the court to the city in the south, and a parapet beside them.
  for (let i = 0; i < 10; i++) royal.box(-4, 4, -seat.fall - 1.6, -0.36 * i - 0.02, hd + i * 0.5, hd + (i + 1) * 0.5, TINT.paving, 'dn');
  royal.box(-15, -4, 0, 1.1, hd - 0.6, hd, TINT.ashlar).box(4, 15, 0, 1.1, hd - 0.6, hd, TINT.ashlar).box(-15, 15, 0, 1.1, -hd, -hd + 0.6, TINT.ashlar);
  city.solid('sheni-western-palace', royal, stone, { source: 'jerusalem_citadel_reservoirs', layer: 'estimated', tier: 2, receiveShadow: true });
  yield;

  // --- Ten Gezeiros of Jerusalem (Ginas Veradim, Kivrei Beis David, Kever Chuldah, Pilgrim Courts, outer kilns/tombs/refuse/poultry) ---
  const poultry = buildTenGezeirosCityFeatures('bayis_sheni', city, ground, { stone, cloth: plain, plain });
  return Object.assign(city, { life: poultry });
}

// ---------------------------------------------------------------------------------------------------
// Bayis Shlishi
// ---------------------------------------------------------------------------------------------------

/** The middle of the river in amos, from the foot of Har HaBayis to the Kidron valley, as `templeArchitecture.ts` lays it. */
export const RIVER_BELOW_THE_MOUNT: readonly Pt[] = [
  ...WATER_PATH.filter((p) => p[0] > 280).map((p) => [p[0], p[2]] as const), [468, 42], [495, 84], [502, 160], [502, 280], [492, 396],
];
/**
 * No tree stands on Har HaBayis (Devarim 16:21; Sifrei Devarim 145; Rambam, Avodas Kochavim 6:9), so the rows begin past its
 * eastern slope, in amos. On the mount of 3,000 amos no tree is planted at all, because the drawn river ends inside it.
 */
export const FIRST_TREE_X = 292;

/** A fruit tree: a trunk, two boughs and a crown of leaves in three masses, with fruit on its outer side. */
function fruitTree(fruit: Rgb): THREE.BufferGeometry {
  const s = new Solids();
  const bark: Rgb = [0.4, 0.3, 0.21];
  s.drum(0, 0, -1.2, 2.1, 0.3, 0.19, 6, bark, false);
  for (const [x, z] of [[0.75, 0.35], [-0.7, -0.4]] as const) {
    s.face(bark, [0.12, 1.7, 0.1], [x + 0.08, 2.9, z], [x - 0.08, 2.9, z], [-0.1, 1.75, -0.05]).face(bark, [-0.1, 1.75, -0.05], [x - 0.08, 2.9, z], [x + 0.08, 2.9, z], [0.12, 1.7, 0.1]);
  }
  const crown = (x: number, y: number, z: number, r: number, tone: number): void => {
    const [dark, mid, light] = [0.72, 1, 1.24].map((k): Rgb => [0.11 * tone * k, 0.205 * tone * k, 0.07 * tone * k]);
    s.drum(x, z, y - r * 0.72, y - r * 0.1, r * 0.52, r, 5, dark!, false).drum(x, z, y - r * 0.1, y + r * 0.42, r, r * 0.78, 5, mid!, false).drum(x, z, y + r * 0.42, y + r * 0.86, r * 0.78, r * 0.2, 5, light!);
    // The underside closes the crown.
    s.box(x - r * 0.36, x + r * 0.36, y - r * 0.76, y - r * 0.68, z - r * 0.36, z + r * 0.36, dark!, 'nsew');
    for (let i = 0; i < 3; i++) {
      const a = i * 2.2 + tone * 3;
      const low = y - (0.3 - (i % 2) * 0.22) * r;
      s.drum(x + sin(a) * r * 0.99, z + cos(a) * r * 0.99, low, low + 0.2, 0.12, 0.12, 4, fruit);
    }
  };
  crown(0, 3.7, 0, 1.55, 1);
  crown(1.05, 3.1, 0.6, 1.05, 0.9);
  crown(-1.0, 3.0, -0.65, 1.1, 1.1);
  return s.build();
}

/** The trees on both banks of the river (Yechezkel 47:7, 12), outside Har HaBayis at the size that the visitor chose. */
function* buildShlishi(city: CityExpansion, { plain }: CityMaterials, site: CitySite): Steps<CityExpansion> {
  const rand = seededRandom(47012);
  // The road of today passes at the foot of the hill. Its verge stays open, and so does the stair to the East Gate.
  const road = modernPerimeter(false);
  const stair = MOUNT_APPROACHES.find((spec) => spec.id === 'east')!;
  const plot = new Plot((x, z) => !road.nearest(x, z, 8.6) && (x > stair.to + 10 || Math.abs(z - stair.cross) > stair.halfWidth + 3.2), site.trees);
  const curve = new THREE.CatmullRomCurve3(RIVER_BELOW_THE_MOUNT.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const length = curve.getLength();
  const world = (x: number, z: number): Pt => [
    SCALE_PIVOT_METERS[0] + site.scale * (x * AMAH - SCALE_PIVOT_METERS[0]), SCALE_PIVOT_METERS[2] + site.scale * (z * AMAH - SCALE_PIVOT_METERS[2]),
  ];
  const groves: Lot[][] = [[], [], []];
  for (let along = 0; along < length; along += 9.5) {
    const [p, d] = [curve.getPointAt(along / length), curve.getTangentAt(along / length)];
    for (const bank of [-1, 1] as const) for (const row of [0, 1]) {
      const off = bank * (19 + row * 10 + rand() * 3.5);
      const [ax, az] = [p.x - d.z * off + d.x * (row * 4.6 + rand() * 2), p.z + d.x * off + d.z * (row * 4.6 + rand() * 2)];
      if (ax < FIRST_TREE_X || max(Math.abs(ax), Math.abs(az)) < site.mountHalf + 12 || distanceToLine(RIVER_BELOW_THE_MOUNT, ax, az) < 15) continue;
      const [x, z] = world(ax, az);
      if (!plot.claim(x, z, 3.4, 3.4, 0)) continue;
      // The trunk reaches 1.2 m below its foot, so it is rooted in the coarse ground of a distant view as well.
      const k = 0.85 + rand() * 0.45;
      const tone = 0.86 + rand() * 0.3;
      groves[floor(rand() * 3)]!.push({ x, z, y: min(ground.top(x, z), ground.low(x, z) + 0.9 * k), yaw: rand() * 7, scale: [k, k * (0.92 + rand() * 0.2), k], tint: [tone, tone, tone * 0.92] });
    }
  }
  const fruits: readonly Rgb[] = [[0.62, 0.12, 0.1], [0.78, 0.5, 0.12], [0.36, 0.14, 0.26]];
  groves.forEach((lots, i) => city.scatter(`shlishi-river-fruit-trees-${i}`, fruitTree(fruits[i]!), plain, lots, { source: 'prophetic_spring', layer: 'estimated', tier: 1 }));
  return city;
}

/** An expansion, with what moves in it. Whoever shows the city drives its `life` before each frame. */
export type LivingCity = CityExpansion & { readonly life?: CityLife | null };

/** The expansion of one era of Yerushalayim. */
export function buildJerusalemEraSteps(era: TempleEraId, mats: CityMaterials, site: CitySite): Steps<LivingCity> {
  const [name, build] = era === 'bayis_rishon' ? ['city-rishon', buildRishon] as const
    : era === 'bayis_sheni_ezra' ? ['city-ezra', buildEzra] as const
      : era === 'bayis_sheni' ? ['city-sheni', buildSheni] as const : ['city-shlishi-river-trees', buildShlishi] as const;
  return cityOf<LivingCity>(name, (city) => build(city, mats, site));
}
