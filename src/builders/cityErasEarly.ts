/**
 * The settlements round the Mishkan before Yerushalayim, as an addition to the country that `templeEras.ts` draws:
 *
 *  - Mishkan: Machaneh Leviyah and Machaneh Yisrael. The place of every camp is from the Torah (Bamidbar 2:1–34, 3:23–38).
 *    The number of tents and how they stand within a camp are an estimate.
 *  - Shiloh: the town on the tell. The gate and the way beside it are in Shmuel I 4:13–18, the walls, store rooms and
 *    silos were excavated, and the houses between them are an estimate.
 *
 * All lengths are world metres at an amah of 0.48 m. The controller in `jerusalemCity.ts` gives the whole group the scale
 * of the Mishkan when the visitor chooses another amah.
 */
import * as THREE from 'three';
import { AMAH } from '../data/dimensions';
import type { Steps } from '../engine/steps';
import { seededRandom } from '../materials/shaders';
import {
  CellSolids, FOUR_ROOM, LotIndex, Solids, TINT, cityOf, drapedWay, fourRoomHouse, lotOn, seatOn, wallAlong,
  type CityExpansion, type CityMaterials, type Ground, type Lot, type Rgb, type Vec,
} from './cityErasKit';
import { TRIBAL_DEGALIM_SPECS, type TribalDegelSpec } from './mishkanDegalimAtlas';
import { SHILOH_LAND, SHILOH_TERRACE_STEP, WILDERNESS_LAND, drawnGround, shilohElevationAt } from './templeEras';

const { cos, sin, atan2, hypot, PI } = Math;

/** Men of twenty years and more in each tribe (Bamidbar 2:4–31). Together they are 603,550 (Bamidbar 2:32). */
export const CENSUS: Readonly<Record<Exclude<TribalDegelSpec['id'], 'levi'>, number>> = {
  yehudah: 74600, yissachar: 54400, zevulun: 57400,
  reuven: 46500, shimon: 59300, gad: 45650,
  ephraim: 40500, menasheh: 32200, binyamin: 35400,
  dan: 62700, asher: 41500, naftali: 53400,
};
/** One family court of three tents stands for this many men. */
export const MEN_PER_COURT = 3000;
/** The Levi'im from a month old in the three families (Bamidbar 3:22, 28, 34). */
export const LEVI_CENSUS = { gershon: 7500, kehas: 8600, merari: 6200 } as const;
/** One added tent of the clans stands for this many Levi'im: 31 tents for Gershon, 36 for Kehas and 26 for Merari. */
export const LEVIIM_PER_TENT = 240;
/** The estimated courts stand behind the tents that `templeEras.ts` draws, at this distance from the Mishkan in amos. */
export const REAR_FIELD = { from: 2690, to: 2950 } as const;

/** Tints of dark goat hair (Shir HaShirim 1:5, "like the tents of Kedar"). */
const GOAT_HAIR: readonly Rgb[] = [[0.32, 0.215, 0.14], [0.42, 0.285, 0.185], [0.25, 0.175, 0.125], [0.5, 0.35, 0.225]];

/** A face that looks towards `dir`, whichever way its corners run. */
function facing(s: Solids, tint: Rgb, dir: Vec, ...p: Vec[]): void {
  const [a, b, c] = p as [Vec, Vec, Vec];
  const [e, f] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]] as [Vec, Vec];
  const turn = (e[1] * f[2] - e[2] * f[1]) * dir[0] + (e[2] * f[0] - e[0] * f[2]) * dir[1] + (e[0] * f[1] - e[1] * f[0]) * dir[2];
  s.face(tint, ...(turn < 0 ? [...p].reverse() : p));
}

/** Footprint of `goatHairTent` in metres. */
export const TENT = { w: 10.6, d: 6.6 } as const;

/** A long tent of goat hair on three poles, open in the middle of its long side at +z. Its hems are below the sand. */
function goatHairTent(): THREE.BufferGeometry {
  const s = new Solids([1.9, 1.9]);
  const [cloth, dark]: [Rgb, Rgb] = [[1, 1, 1], [0.16, 0.14, 0.13]];
  const xs = [-4.4, -2.2, 0, 2.2, 4.4];
  const sag = [1, 0.87, 1, 0.87, 1];
  const line = [[3.0, 2.15], [0.35, 3.75], [-1.7, 2.45], [-3.3, -0.7]] as const;
  const at = (row: number, col: number): Vec => {
    const [z, y] = line[row]!;
    return [xs[col]!, y > 0 ? y * sag[col]! : y, z];
  };
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 3; row++) facing(s, cloth, [0, 1, row ? -0.4 : 0.4], at(row, col), at(row, col + 1), at(row + 1, col + 1), at(row + 1, col));
    const [a, b] = [at(0, col), at(0, col + 1)];
    const open = col === 1 || col === 2;
    facing(s, open ? dark : cloth, [0, 0, 1], [a[0], a[1], a[2] - 0.3], [b[0], b[1], b[2] - 0.3], [b[0], -0.7, b[2] - 0.2], [a[0], -0.7, a[2] - 0.2]);
  }
  for (const side of [-1, 1] as const) {
    const col = side < 0 ? 0 : 4;
    const [eave, ridge, back] = [at(0, col), at(1, col), at(2, col)];
    const out = side * 5.2;
    const dir: Vec = [side, 0.3, 0];
    facing(s, cloth, dir, eave, ridge, [out, -0.7, 0.4], [out - side * 0.3, -0.7, 2.75]);
    facing(s, cloth, dir, ridge, back, [out - side * 0.4, -0.7, -2.6], [out, -0.7, 0.4]);
  }
  // The heads of the poles stand out above the cloth.
  for (const x of [-4.3, 0, 4.3]) s.box(x - 0.06, x + 0.06, 3.5, 4.15, 0.29, 0.41, TINT.timber, 'd');
  return s.build();
}

/** What lies on the slope, with its footprint in metres. `hem` is how far its lowest edge goes below its floor. */
const CLOTH = { ...TENT, hem: 0.62 } as const;
const HEARTH = { w: 5, d: 1.2, hem: 0.15 } as const;
const SHEEP = { w: 1.3, d: 0.5, hem: 0.2 } as const;

/** Lays a tent, a hearth or an animal on a slope. It follows the slope, and none of its edges hangs above the ground. */
function lieOn(ground: Ground, x: number, z: number, yaw: number, scale: Lot['scale'], tint: Rgb, { w: wide, d: deep, hem } = CLOTH as { w: number; d: number; hem: number }): Lot {
  const [c, s, w, d] = [cos(yaw), sin(yaw), (wide / 2) * scale[0], (deep / 2) * scale[2]];
  const at = (u: number, v: number): number => ground.top(x + u * c + v * s, z - u * s + v * c);
  const lean: [number, number] = [(at(w, 0) - at(-w, 0)) / (2 * w), (at(0, d) - at(0, -d)) / (2 * d)];
  // Where the ground curves away, the whole lot stands a little lower.
  let y = at(0, 0);
  for (const u of [-w, -w / 2, 0, w / 2, w]) for (const v of [-d, 0, d]) y = Math.min(y, at(u, v) - u * lean[0] - v * lean[1] + hem * scale[1]);
  return { x, z, y, yaw, scale, tint, lean };
}

/** A hearth of field stones, a water skin that hangs on two posts, and two jars. */
function hearth(): THREE.BufferGeometry {
  const s = new Solids();
  const ash: Rgb = [0.12, 0.11, 0.105];
  s.drum(0, 0, -0.35, 0.2, 0.62, 0.52, 6, [0.5, 0.45, 0.38], false);
  s.drum(0, 0, 0.1, 0.12, 0.5, 0.5, 6, ash);
  for (const x of [1.25, 2.55]) s.box(x - 0.04, x + 0.04, -0.4, 1.5, -0.04, 0.04, TINT.timber, 'd');
  s.box(1.15, 2.65, 1.46, 1.54, -0.035, 0.035, TINT.timber, '');
  s.drum(1.9, 0, 0.62, 1.12, 0.12, 0.27, 5, [0.36, 0.24, 0.15], false).drum(1.9, 0, 1.12, 1.45, 0.27, 0.05, 5, [0.36, 0.24, 0.15], false);
  for (const [x, z, k] of [[-1.2, 0.5, 1], [-1.45, -0.15, 0.85]] as const) {
    s.drum(x, z, -0.2, 0.42 * k, 0.12 * k, 0.24 * k, 6, [0.66, 0.42, 0.28], false).drum(x, z, 0.42 * k, 0.72 * k, 0.24 * k, 0.1 * k, 6, [0.66, 0.42, 0.28]);
  }
  return s.build();
}

/** A sheep. Its feet reach a little below the ground. */
function sheep(): THREE.BufferGeometry {
  return new Solids().box(-0.55, 0.45, 0.38, 0.88, -0.24, 0.24, [1, 1, 1], '')
    .box(0.42, 0.78, 0.62, 0.98, -0.13, 0.13, [0.62, 0.55, 0.48], 'w')
    .box(-0.45, 0.35, -0.25, 0.4, -0.17, 0.17, [0.3, 0.26, 0.23], 'ud')
    .build();
}

/** One of the covered wagons of the Nesi'im, for two oxen (Bamidbar 7:3). The pole lies at +x. */
function coveredWagon(cloth: Solids, frame: Solids): void {
  frame.box(-1.55, 1.55, 0.72, 0.86, -0.78, 0.78, TINT.timber, '');
  for (const z of [-0.78, 0.72]) frame.box(-1.55, 1.55, 0.86, 1.3, z, z + 0.06, TINT.timber, 'd');
  frame.box(1.5, 4.1, 0.6, 0.72, -0.06, 0.06, TINT.timber, 'w').box(3.75, 3.87, 0.62, 0.76, -0.75, 0.75, TINT.timber, '');
  // The wagons stand without their oxen, so a stick holds up the pole.
  frame.box(3.4, 3.48, -0.4, 0.6, -0.04, 0.04, TINT.timber, 'd');
  for (const x of [-0.95, 0.95]) for (const side of [-1, 1] as const) {
    const z = side * 0.95;
    const rim = Array.from({ length: 10 }, (_, i): Vec => [x + sin((i / 10) * 2 * PI) * 0.58, 0.58 + cos((i / 10) * 2 * PI) * 0.58, z]);
    facing(frame, [0.34, 0.23, 0.15], [0, 0, side], ...rim);
    facing(frame, [0.34, 0.23, 0.15], [0, 0, -side], ...rim.map(([a, b, c]): Vec => [a, b, c - side * 0.1]));
    frame.box(x - 0.09, x + 0.09, 0.49, 0.67, side < 0 ? -1.02 : 0.7, side < 0 ? -0.7 : 1.02, [0.24, 0.16, 0.1], '');
  }
  const arch = Array.from({ length: 7 }, (_, i): Vec => [0, 1.25 + sin((i / 6) * PI) * 1.05, -cos((i / 6) * PI) * 0.82]);
  const tint: Rgb = [0.78, 0.71, 0.58];
  for (let i = 1; i < arch.length; i++) {
    const [a, b] = [arch[i - 1]!, arch[i]!];
    facing(cloth, tint, [0, a[1] + b[1] - 2.5, a[2] + b[2]], [-1.62, a[1], a[2]], [1.62, a[1], a[2]], [1.62, b[1], b[2]], [-1.62, b[1], b[2]]);
  }
  for (const x of [-1.6, 1.6]) facing(cloth, [0.55, 0.49, 0.4], [x, 0, 0], ...arch.map(([, y, z]): Vec => [x, y, z]));
}

/** The sector of a tribe: `along` goes away from the Mishkan, and `across` runs beside the camp. */
interface Sector { point(along: number, across: number): [number, number]; yaw: number; from: number; to: number; middle: number }

function sectorOf({ campBounds, facing: yaw }: TribalDegelSpec): Sector | null {
  if (!campBounds) return null;
  const { x0, x1, z0, z1 } = campBounds;
  const centre = -89;
  const onX = x1 - x0 > z1 - z0;
  const sign = Math.sign(onX ? x0 + x1 - 2 * centre : z0 + z1);
  return {
    yaw, from: onX ? z0 : x0, to: onX ? z1 : x1, middle: onX ? 0 : centre,
    point: (along, across) => (onX ? [(centre + sign * along) * AMAH, across * AMAH] : [across * AMAH, sign * along * AMAH]),
  };
}

/** Machaneh Leviyah and Machaneh Yisrael. */
export const buildMachanehYisraelSteps = (mats: CityMaterials): Steps<CityExpansion> =>
  cityOf('city-mishkan-camps', (city) => machanehYisrael(city, mats));
function* machanehYisrael(city: CityExpansion, { cloth, plain }: CityMaterials): Steps<CityExpansion> {
  const drawn = drawnGround(WILDERNESS_LAND);
  const ground: Ground = { top: drawn, low: drawn };
  const rand = seededRandom(613248);
  const shade = (spread = 0.3): Rgb => {
    const [r, g, b] = GOAT_HAIR[Math.floor(rand() * GOAT_HAIR.length)]!;
    const k = 1 - spread / 2 + rand() * spread;
    return [r * k, g * k, b * k];
  };
  yield;

  // --- Machaneh Yisrael: family courts behind each tribe, in proportion to its census -------------
  // The two thousand amos (Yehoshua 3:4; Rashi, Bamidbar 2:2) are measured from the middle of the court, at x = -89 amos.
  // The Aron stands about 35 amos west of that point, so the nearest tents are about 1,965 to 2,035 amos from the Aron,
  // and about 1,950 (east and west) or 1,975 (north and south) from the edge of the court. The card states this.
  const [tents, hearths, flocks]: [Lot[], Lot[], Lot[]] = [[], [], []];
  const tribeOf = new Map<Lot, string>();
  const ways = new CellSolids();
  for (const spec of TRIBAL_DEGALIM_SPECS) {
    const sector = sectorOf(spec);
    if (!sector || spec.id === 'levi') continue;
    yield;
    const courts = Math.round(CENSUS[spec.id] / MEN_PER_COURT);
    const rows = 4;
    const width = sector.to - sector.from;
    for (let n = 0; n < courts; n++) {
      const row = n % rows;
      const inRow = Math.ceil((courts - row) / rows);
      const slot = Math.floor(n / rows);
      const pitch = (width - 24) / inRow;
      const along = REAR_FIELD.from + (row + 0.35) * ((REAR_FIELD.to - REAR_FIELD.from) / rows) + (rand() - 0.5) * 5;
      const across = sector.from + 12 + pitch * (slot + 0.5) + (rand() - 0.5) * Math.max(0, pitch - 44);
      // All openings of a court look to the Mishkan from afar (Bamidbar 2:2), so no tent looks into the opening of another
      // (Bamidbar 24:2; Bava Basra 60a).
      for (const [back, side, size] of [[0, 0, 1], [23, -13, 0.72], [25, 12, 0.66]] as const) {
        const [x, z] = sector.point(along + back + (rand() - 0.5) * 3, across + side + (rand() - 0.5) * 3);
        const yaw = sector.yaw + (rand() - 0.5) * 0.22;
        const k = size * (0.92 + rand() * 0.16);
        const lot = lieOn(ground, x, z, yaw, [k, k * (0.94 + rand() * 0.12), k], shade());
        tents.push(lot);
        tribeOf.set(lot, `${spec.id}-${across < (sector.from + sector.to) / 2 ? 'a' : 'b'}`);
      }
      const [hx, hz] = sector.point(along - 16, across + (rand() - 0.5) * 8);
      const fire = lieOn(ground, hx, hz, sector.yaw + rand(), [1.25, 1.25, 1.25], [1, 1, 1], HEARTH);
      hearths.push(fire);
      tribeOf.set(fire, `${spec.id}-${across < (sector.from + sector.to) / 2 ? 'a' : 'b'}`);
    }
    // The avenue on one side of the camp, in the open strip between two tribes of a Degel.
    if (!spec.lead) {
      const lane = sector.middle + (sector.from > sector.middle ? 210 : -210);
      drapedWay(ways, ground, [sector.point(2004, lane), sector.point(REAR_FIELD.to, lane)], 5.2, [0.49, 0.36, 0.225], { step: 9, lift: 0.2 });
    }
    // Reuven and Gad had very much livestock (Bamidbar 32:1).
    if (spec.id === 'reuven' || spec.id === 'gad') {
      for (const k of [0.2, 0.5, 0.8]) {
        const mid = sector.from + width * k;
        const corners = ([[2972, -26], [2972, 26], [3022, 26], [3022, -26], [2972, -26]] as const).map(([a, c]) => sector.point(a, mid + c));
        wallAlong(ways, ground, corners, { thickness: 0.7, height: 1.05, tint: [0.42, 0.31, 0.2], step: 5, foot: 0.9 }, rand);
        for (let i = 0; i < 26; i++) {
          const [x, z] = sector.point(2977 + rand() * 40, mid - 21 + rand() * 42);
          const wool = 0.55 + rand() * 0.45;
          const lot = lieOn(ground, x, z, rand() * 7, [1, 1, 1], rand() < 0.25 ? [0.3, 0.22, 0.17] : [wool, wool * 0.95, wool * 0.86], SHEEP);
          flocks.push(lot);
          tribeOf.set(lot, spec.id);
        }
      }
    }
  }
  const camps = { source: 'machaneh_yisrael_degalim', layer: 'estimated' } as const;
  const byTribe = (lot: Lot): string => tribeOf.get(lot)!;
  city.scatter('camp-family-tents', goatHairTent(), cloth, tents, { ...camps, tier: 1 }, byTribe);
  city.scatter('camp-family-hearths', hearth(), plain, hearths, { ...camps, tier: 3 }, byTribe);
  city.scatter('camp-flocks', sheep(), plain, flocks, { ...camps, tier: 3 }, byTribe);
  ways.emit(city, 'camp-avenues', plain, { ...camps, tier: 2 });
  yield;

  // --- Machaneh Leviyah: the clans behind the tents that already stand round the court -------------
  const clans = { source: 'machaneh_leviyah_clans', layer: 'estimated' } as const;
  const [levi, fires]: [Lot[], Lot[]] = [[], []];
  const wool: readonly Rgb[] = [[0.62, 0.47, 0.32], [0.5, 0.365, 0.245], [0.41, 0.29, 0.195]];
  /** Tents of one family, in proportion to its census. Each clan fills rows of `xs` from the first of `zs` outwards. */
  const family = (men: number, plots: readonly (readonly [xs: readonly number[], zs: readonly number[]])[]): void => {
    const tents = Math.round(men / LEVIIM_PER_TENT);
    plots.forEach(([xs, zs], c) => Array.from({ length: Math.ceil((tents - c) / plots.length) }, (_, n) => {
      const [i, j] = [n % xs.length, Math.floor(n / xs.length)];
      const [ax, az] = [xs[i]!, zs[j]!];
      const [x, z] = [(ax + (rand() - 0.5) * 5) * AMAH, (az + (rand() - 0.5) * 5) * AMAH];
      const yaw = atan2(Math.min(-60, Math.max(-125, ax)) - ax, Math.min(10, Math.max(-10, az)) - az) + (rand() - 0.5) * 0.3;
      const [r, g, b] = wool[Math.floor(rand() * wool.length)]!;
      const k = 0.9 + rand() * 0.25;
      const size = 0.44 + rand() * 0.07;
      levi.push(lieOn(ground, x, z, yaw, [size, size, size], [r * k, g * k, b * k]));
      if ((i + j) % 2 === 0) {
        const [hx, hz] = [ax * AMAH + sin(yaw) * 4.1, az * AMAH + cos(yaw) * 4.1];
        fires.push(lieOn(ground, hx, hz, rand() * 7, [0.8, 0.8, 0.8], [1, 1, 1], HEARTH));
      }
    }));
  };
  const steps = (from: number, step: number, count: number): number[] => Array.from({ length: count }, (_, i) => from + i * step);
  // Kehas in the south: Amram, Yitzhar, Chevron and Uziel (Bamidbar 3:27–29).
  family(LEVI_CENSUS.kehas, [-178, -128, -78, -28].map((x) => [steps(x, 17, 3), steps(186, 21, 3)]));
  // Merari in the north: Machli and Mushi (Bamidbar 3:33–35).
  family(LEVI_CENSUS.merari, [-178, -84].map((x) => [steps(x, 17, 5), steps(-180, -21, 3)]));
  // Gershon in the west: Livni and Shim'i (Bamidbar 3:21–23).
  family(LEVI_CENSUS.gershon, ([[-34, -17.5], [20, 17.5]] as const).map(([z, step]) => [steps(-292, -21, 3), steps(z, step, 6)]));
  city.scatter('levite-clan-tents', goatHairTent(), cloth, levi, { ...clans, tier: 1 });
  city.scatter('levite-hearths', hearth(), plain, fires, { ...clans, tier: 2 });

  // Lanes between the rows of the clans, on the level sand.
  const lanes = new CellSolids();
  const lane = (ax: number, az: number, bx: number, bz: number, wide = 1.2): void =>
    drapedWay(lanes, ground, [[ax * AMAH, az * AMAH], [bx * AMAH, bz * AMAH]], wide, [0.48, 0.355, 0.225], { step: 18, lift: 0.045, edge: 0.2 });
  for (const z of [88.5, 109.5, 130.5, 151.5]) lane(-184, z, 14, z);
  for (const z of [-146.5, -127.5, -108.5, -89.5, -70.5]) lane(-184, z, 14, z);
  for (const x of [-257.5, -236.5, -215.5, -194.5]) lane(x, -112, x, 112);
  lane(-186, 173, 14, 173, 2.4);
  lane(-186, -168, 14, -168, 2.4);
  lane(-280, -112, -280, 112, 2.4);
  lanes.emit(city, 'levite-lanes', plain, { ...clans, tier: 1 });
  yield;

  // --- The six covered wagons of the Nesi'im: two for Gershon and four for Merari (Bamidbar 7:3–8) --
  const [covers, frames] = [new CellSolids([1.9, 1.9]), new CellSolids()];
  for (const [ax, az, yaw] of [
    [24, -104, 0.1], [24, -118, -0.08], [24, -132, 0.05], [24, -146, 0.12], [-302, 118, 1.5], [-318, 120, 1.62],
  ] as const) {
    const [x, z] = [ax * AMAH, az * AMAH];
    const y = ground.top(x, z);
    coveredWagon(covers.at(x, y, z, yaw), frames.at(x, y, z, yaw));
  }
  const wagons = { source: 'mishkan_nesiim_wagons', layer: 'attested', tier: 1 } as const;
  covers.emit(city, 'levite-wagon-covers', cloth, wagons);
  frames.emit(city, 'levite-wagon-frames', plain, wagons);
  return city;
}

/** The ground of Tel Shiloh with the beds of its terraces, in metres. */
function shilohGround(): Ground {
  const drawn = drawnGround(SHILOH_LAND);
  const base = 0.04 * AMAH;
  return {
    low: drawn,
    top: (x, z) => {
      const y = drawn(x, z);
      const rise = shilohElevationAt(x, z);
      if (rise > -0.5) return y;
      // Behind a terrace wall the bed is level up to 2.4 m above the foot of the wall.
      const foot = (Math.floor(rise / SHILOH_TERRACE_STEP - 0.5) + 0.5) * SHILOH_TERRACE_STEP;
      return rise - foot < 2.4 ? Math.max(y, base + foot + 2.4) : y;
    },
  };
}

/** The town of Shiloh in the days of Eli and Shmuel. */
export const buildShilohTownSteps = (mats: CityMaterials): Steps<CityExpansion> => cityOf('city-shiloh-town', (city) => shilohTown(city, mats));
function* shilohTown(city: CityExpansion, { stone, cloth, plain }: CityMaterials): Steps<CityExpansion> {
  const ground = shilohGround();
  const rand = seededRandom(369118);
  const taken = new LotIndex();
  const estimated = { source: 'shiloh_town_estimated', layer: 'estimated' } as const;
  const dug = { source: 'shiloh_tel_archaeology', layer: 'attested' } as const;
  yield;

  // --- The gate, where Eli sat beside the road and fell backwards (Shmuel I 4:13, 18) -------------
  const gate = new Solids([2.6, 2.1]);
  const y = ground.top(-22, 47);
  for (const side of [-1, 1] as const) {
    // Two chambers on each side of the road, open towards it, behind the piers in the wall.
    const [near, far] = [-22 + side * 5.4, -22 + side * 10.4];
    const [x0, x1] = [Math.min(near, far), Math.max(near, far)];
    gate.at(0, y, 0);
    const outer = side < 0 ? [x0, x0 + 0.9] as const : [x1 - 0.9, x1] as const;
    gate.box(outer[0], outer[1], -1.2, 2.7, 41, 52, TINT.fieldstone);
    for (const z of [41, 46.05, 51.1]) gate.box(side < 0 ? x0 + 0.9 : x0, side < 0 ? x1 : x1 - 0.9, -1.2, 2.7, z, z + 0.9, TINT.fieldstone, side < 0 ? 'dw' : 'de');
    // Benches of the elders along the back of each chamber.
    for (const z of [42.4, 47.45]) gate.box(side < 0 ? x0 + 0.9 : x1 - 1.6, side < 0 ? x0 + 1.6 : x1 - 0.9, 0, 0.48, z, z + 3.2, TINT.ashlar, side < 0 ? 'dw' : 'de');
  }
  // The seat stands at the side of the road and has no back.
  gate.at(-22 + 4.1, y, 39).box(-0.75, 0.75, 0, 0.16, -0.7, 0.7, TINT.ashlar).box(-0.42, 0.42, 0.16, 0.62, -0.36, 0.36, TINT.timber);
  // The verses attest the gate and the seat. No excavation fixes their place or their plan, so the layer is an estimate.
  city.solid('shiloh-gate-of-eli', gate, stone, { source: 'shiloh_gate_eli_yad', layer: 'estimated', tier: 0 });
  yield;

  // --- Store rooms against the inner face of the western wall, with rows of large jars -------------
  const stores = new Solids([2.6, 2.1]);
  const jars: Lot[] = [];
  const [w0, w1] = [-107.3, -101.2];
  for (const [z0, z1] of [[-24, -18.4], [-18.4, -12.8], [-12.8, -7.2], [-7.2, -1.6], [15.2, 20.6]] as const) {
    const base = seatOn(ground, (w0 + w1) / 2, (z0 + z1) / 2, w1 - w0, z1 - z0, 0, 0.05);
    stores.at(0, base.floor, 0);
    const low = base.low - base.floor - 0.8;
    stores.box(w0, w1, low, 0.02, z0, z1, TINT.rubble, 'd', TINT.packedEarth);
    stores.box(w0, w1, 0, 2.2, z0, z0 + 0.6, TINT.fieldstone).box(w0, w1, 0, 2.2, z1 - 0.6, z1, TINT.fieldstone);
    stores.box(w0, w0 + 0.6, 0, 2.2, z0 + 0.6, z1 - 0.6, TINT.fieldstone, 'dns');
    stores.box(w1 - 0.6, w1, 0, 2.2, z0 + 0.6, z0 + 1.7, TINT.fieldstone, 'dn').box(w1 - 0.6, w1, 0, 2.2, z0 + 2.9, z1 - 0.6, TINT.fieldstone, 'ds');
    // The roof covers the back half, so the jars in front can be seen.
    stores.box(w0, w0 + 2.6, 2.2, 2.45, z0 + 0.05, z1 - 0.05, TINT.timber, '', TINT.earthRoof);
    for (let i = 0; i < 6; i++) jars.push({ x: w0 + 1.3 + (i % 3) * 1.3, z: i < 3 ? z0 + 1.15 : z1 - 1.15, y: base.floor + 0.02, yaw: i, scale: [1, 0.9 + rand() * 0.2, 1], tint: [1, 0.94 + rand() * 0.1, 0.9] });
  }
  city.solid('shiloh-wall-store-rooms', stores, stone, { ...dug, tier: 1 });
  yield;

  // --- Silos lined with stone on the western slope ----------------------------------------------
  const silos: Lot[] = [];
  for (const [x, z] of [[-122, 48], [-128, 50], [-134, 47], [-125, 55], [-131, 57], [-139, 53]] as const) {
    const lot = lotOn(ground, x, z, 3, 3, 0, [1, 1, 1], { fall: 2.6 });
    if (!lot) continue;
    silos.push(lot);
    taken.take(x, z, 2.6);
  }
  const silo = new Solids([1.6, 1.3]);
  silo.drum(0, 0, -2.9, 0.42, 1.5, 1.5, 10, TINT.fieldstone, false);
  silo.drum(0, 0, 0.38, 0.42, 1.52, 1.5, 10, TINT.fieldstone);
  silo.drum(0, 0, 0.4, 0.46, 1.12, 1.12, 10, TINT.straw);
  city.scatter('shiloh-stone-silos', silo.build(), stone, silos, { ...estimated, tier: 2 });
  yield;

  // --- Four-room houses on the slopes, one row above another ---------------------------------------
  const houses: [Lot[], Lot[]] = [[], []];
  const roads = [
    [[-22, 58], [-22, 142], [-6, 215]], [[-108, 10], [-134, 16], [-185, 28], [-255, 36], [-330, 44]], [[18, 4], [58, 12], [115, 28]], [[-28, -62], [-28, -145], [-24, -220]],
  ] as const;
  const nearRoad = (x: number, z: number): boolean => roads.some((way) => way.some((_, i) => i > 0 && (() => {
    const [[ax, az], [bx, bz]] = [way[i - 1]!, way[i]!];
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    return hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)) < 10.5;
  })()));
  const field = (x0: number, x1: number, z0: number, z1: number, want: number): void => {
    for (let tries = 0, placed = 0; tries < want * 60 && placed < want; tries++) {
      const [x, z] = [x0 + rand() * (x1 - x0), z0 + rand() * (z1 - z0)];
      const rise = shilohElevationAt(x, z);
      const above = rise - (Math.floor(rise / SHILOH_TERRACE_STEP - 0.5) + 0.5) * SHILOH_TERRACE_STEP;
      if (rise > -1.2 || above < 2.3 || above > 6.1 || nearRoad(x, z)) continue;
      const k = 0.74 + rand() * 0.14;
      if (!taken.free(x, z, 7.2 * k)) continue;
      // The door looks down the slope.
      const yaw = atan2(ground.low(x - 3, z) - ground.low(x + 3, z), ground.low(x, z - 3) - ground.low(x, z + 3)) + (rand() - 0.5) * 0.14;
      const tone = 0.86 + rand() * 0.24;
      const lot = lotOn(ground, x, z, FOUR_ROOM.w, FOUR_ROOM.d, yaw, [tone, tone * (0.96 + rand() * 0.05), tone * (0.9 + rand() * 0.1)], { scale: [k, 0.92 + rand() * 0.12, k], fall: 3.7 });
      if (!lot) continue;
      houses[rand() < 0.34 ? 1 : 0].push(lot);
      taken.take(x, z, 7.2 * k);
      placed++;
    }
  };
  field(-146, -62, 62, 110, 22);
  field(-150, -62, -112, -66, 18);
  field(-332, -274, -62, 112, 18);
  houses.forEach((lots, i) => city.scatter(`shiloh-four-room-houses-${i ? 'upper' : 'low'}`, fourRoomHouse(i === 1), stone, lots, { ...estimated, tier: 1 }));
  yield;

  // --- Presses for olives, with a beam that weights pull down ---------------------------------------
  const press = new Solids([2.6, 2.1]);
  for (const [x, z, yaw] of [[-70, 62, 0.4], [-88, 60, -0.3], [38, 34, 1.3], [-118, -40, 2.2]] as const) {
    const seat = seatOn(ground, x, z, 5.6, 3, yaw);
    press.at(x, seat.floor, z, yaw).box(-2.8, 2.8, seat.low - seat.floor - 0.8, 0.02, -1.5, 1.5, TINT.rubble, 'd', TINT.paving);
    press.drum(-1.1, 0, 0, 0.62, 0.95, 0.95, 10, TINT.ashlar).drum(-1.1, 0, 0.62, 0.64, 0.6, 0.6, 8, TINT.opening);
    press.box(-2.7, -2.3, 0, 2.1, -0.45, 0.45, TINT.fieldstone).box(-2.6, 2.7, 1.15, 1.42, -0.14, 0.14, TINT.timber, '');
    press.box(1.6, 2.1, 0.12, 0.62, -0.62, -0.12, TINT.ashlar, '').box(1.6, 2.1, 0.12, 0.62, 0.12, 0.62, TINT.ashlar, '').box(1.78, 1.92, 0.6, 1.2, -0.3, 0.3, TINT.straw, '');
    taken.take(x, z, 4);
  }
  city.solid('shiloh-olive-presses', press, stone, { ...estimated, tier: 2 });
  yield;

  // --- Tents of those who come up from year to year, beside the northern road (Shmuel I 1:3) --------
  const pilgrims: Lot[] = [];
  const open: Ground = { top: ground.low, low: ground.low };
  for (const [x, z] of [[-52, -78], [-58, -92], [-50, -108], [-57, -124], [-3, -76], [4, -90], [-4, -106], [3, -122]] as const) {
    // No tent stands across the wall of a terrace.
    const flat = [-4, 0, 4].every((i) => [-4, 0, 4].every((j) => ground.top(x + i, z + j) - ground.low(x + i, z + j) < 0.2));
    if (!flat || !taken.free(x, z, 4.5)) continue;
    const k = 0.62 + rand() * 0.14;
    const [r, g, b] = GOAT_HAIR[Math.floor(rand() * GOAT_HAIR.length)]!;
    pilgrims.push(lieOn(open, x, z, x < -28 ? PI / 2 : -PI / 2, [k, k, k], [r, g, b]));
    taken.take(x, z, 4.5);
  }
  city.scatter('shiloh-pilgrim-tents', goatHairTent(), cloth, pilgrims, { source: 'shiloh_town_estimated', layer: 'estimated', tier: 2 });

  const jar = new Solids();
  const clay: Rgb = [0.68, 0.45, 0.3];
  jar.drum(0, 0, 0, 0.5, 0.12, 0.36, 8, clay, false).drum(0, 0, 0.5, 0.95, 0.36, 0.32, 8, clay, false).drum(0, 0, 0.95, 1.2, 0.32, 0.15, 8, clay, false).drum(0, 0, 1.2, 1.32, 0.19, 0.17, 8, clay);
  city.scatter('shiloh-store-jars', jar.build(), plain, jars, { ...dug, tier: 2 });
  return city;
}
