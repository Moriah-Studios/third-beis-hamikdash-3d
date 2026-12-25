import { MathUtils } from 'three';
import { AMAH } from '../data/dimensions';
import { SHILOACH } from '../data/chizkiyahuTunnel';
import { HERODIAN_WORLD_METERS } from '../data/herodianMount';
import { gradedTerrainHeightAt as ground } from './scene';

// The lower Tyropoeon terrace occupies local u=74..126 and d=0.2..50 amos.
const [robinsonX, robinsonZ] = HERODIAN_WORLD_METERS.robinson;
export const westStreetYaw = Math.atan2(
  HERODIAN_WORLD_METERS.bend[1] - HERODIAN_WORLD_METERS.sw[1],
  HERODIAN_WORLD_METERS.sw[0] - HERODIAN_WORLD_METERS.bend[0],
);
const tyropoeonLanding: [number, number] = [
  robinsonX + 60.48 * Math.cos(westStreetYaw) + 8.5 * Math.sin(westStreetYaw),
  robinsonZ - 60.48 * Math.sin(westStreetYaw) + 8.5 * Math.cos(westStreetYaw),
];

// True 1-to-1 georeferenced Stepped Pilgrimage Road (~530 m stepped climb from the court of the Shiloach
// to the Tyropoeon landing below Robinson's Arch; ~600 m from the middle of the Shiloach Pool to the SW corner). South of the
// Lower Plaza it keeps west of the mouth of Chizkiyahu's tunnel. The street that was dug runs up to 25 m farther west there.
export const PILGRIMAGE_PATH: readonly [number, number][] = [
  [-122, 816.5], // 0: on the paved court beside the Shiloach Pool
  [-132.5, 816], // 1: over the foot of the slope
  [-143, 808.5], // 2: up past the mouth of Chizkiyahu's tunnel, which opens east of the road, as in the ground
  [-147.2, 782], // 3
  [-137, 690], // 4: lower Tyropoeon stepped climb (drainage channel directly beneath)
  [-119.5, 622.0], // 5: Lower Plaza south edge (14 × 26 m terrace, z=596..622)
  [-120.5, 596.0], // 6: Lower Plaza north edge (~215 m N of pool, ~360 m S of SW)
  [-121.0, 588.0], // 7: Stepped Pink-Limestone Podium (IAA 25046, on eastern street edge)
  [-123.0, 535.0], // 8: Conical Stone Measuring Table & central market square (south end)
  [-125.0, 505.0], // 9: north end of measuring-table straight
  [-126.5, 475.0], // 10
  [-131.5, 418.0], // 11
  [-136.0, 370.0], // 12: Givati / Acra western flank
  [-143.0, 328.0], // 13
  [-155.0, 303.0], // 14: approach bend toward Robinson's Arch
  tyropoeonLanding, // 15: connects flush to Robinson's Arch street (u=60.48 m, d=8.5 m, -70 amos)
];

/** South of this z (m) the road is drawn in Bayis Shlishi too, by the festival of the water drawing. */
export const ROAD_FOOT_Z = 757;

export interface RoadTread {
  mx: number; mz: number; yaw: number; len: number; y: number; start: number; end: number;
  half: number; plaza: boolean; interior: boolean;
}

/** One set of mitred courses for the paving, crowds, markets and foot collision. */
export function steppedRoad(pts: readonly [number, number][], width: number, stepMeters: number,
  yOffset: number, fixedGrades: Readonly<Record<number, number>>): RoadTread[] {
  const courses: RoadTread[] = [];
  const isPilgrimage = pts === PILGRIMAGE_PATH;
  for (let s = 0; s < pts.length - 1; s++) {
    const plaza = isPilgrimage && s === 5;
    const span = plaza ? 14 : width;
    const half = span / 2;
    const [ax, az] = pts[s]!;
    const [bx, bz] = pts[s + 1]!;
    const dist = Math.hypot(bx - ax, bz - az);
    const rise = Math.abs(fixedGrades[s + 1] - fixedGrades[s]);
    // Shorter courses where the upper street climbs the steep western slope, and from the pool, where the valley is as steep.
    const run = !isPilgrimage ? stepMeters : s >= 13 ? 1.25 : s >= 11 ? 1.65 : 1.9;
    const n = Math.max(1, Math.round(dist / run), Number.isFinite(rise) ? Math.ceil(rise / 0.19) : 0);
    const yaw = Math.atan2(az - bz, bx - ax);
    const len = dist / n;
    const junctionShear = (before: number, after: number): number => {
      const a = pts[before];
      const b = pts[after];
      if (!a || !b) return 0;
      const adjacentYaw = Math.atan2(a[1] - b[1], b[0] - a[0]);
      return Math.tan((adjacentYaw - yaw) / 2);
    };
    const startShear = isPilgrimage && s === 0 ? 0 : junctionShear(s - 1, s);
    const endShear = junctionShear(s + 1, s + 2);
    for (let i = 0; i < n; i++) {
      const mx = ax + ((bx - ax) * (i + 0.5)) / n;
      const mz = az + ((bz - az) * (i + 0.5)) / n;
      const t = (i + 0.5) / n;
      const start = fixedGrades[s];
      const end = fixedGrades[s + 1];
      const nx = Math.sin(yaw);
      const nz = Math.cos(yaw);
      const tx = Math.cos(yaw);
      const tz = -Math.sin(yaw);
      const sampleHalf = plaza ? 8 : half + 0.9;
      const crossOffsets = plaza ? [-8, -6, -4, -2, 0, 2, 4, 6, 8] : [-sampleHalf, -half * 0.5, 0, half * 0.5, sampleHalf];
      const miter0 = i === 0 ? startShear : 0, miter1 = i === n - 1 ? endShear : 0;
      // Include the sheared corners, curb margin and the back of each
      // vaulted stall. The envelope includes both polar triangle splits.
      const side = isPilgrimage ? marketSide(mz) : 0;
      if (side) crossOffsets.push(side * 8, side * 11.6);
      let treadTerrainMax = -Infinity;
      for (const dw of crossOffsets) {
        for (const f of [0, 0.5, 1]) {
          const ds = len * (f - 0.5) + dw * MathUtils.lerp(miter0, miter1, f);
          treadTerrainMax = Math.max(treadTerrainMax, ground(mx + tx * ds + nx * dw, mz + tz * ds + nz * dw));
        }
      }
      const grade = treadTerrainMax + yOffset;
      const endpointMax = (ex: number, ez: number): number => Math.max(
        ground(ex, ez),
        ground(ex + nx * sampleHalf, ez + nz * sampleHalf),
        ground(ex - nx * sampleHalf, ez - nz * sampleHalf),
      );
      const rawGy = start !== undefined && end !== undefined
        ? MathUtils.lerp(start, end, t)
        : grade + (start === undefined ? 0 : (start - endpointMax(ax, az) - yOffset) * (1 - t))
          + (end === undefined ? 0 : (end - endpointMax(bx, bz) - yOffset) * t);
      const minClear = isPilgrimage ? 0.45 : 0.12;
      const gy = Math.max(rawGy, treadTerrainMax + minClear);
      courses.push({ mx, mz, yaw, len, y: gy, start: miter0, end: miter1, half, plaza, interior: i > 0 && i < n - 1 });
    }
  }
  return courses;
}

// West stalls alternate with east stalls along the 600 m climb (~14 west + ~14 east).
// Leave the Lower Plaza, Podium, Measuring Table frontage, and junctions open.
export function marketSide(z: number): number {
  if (z > 741 && z < 775) return -1;
  if (z > 670 && z < 710) return 1;
  if (z > 630 && z < 652) return -1;
  if (z > 466 && z < 498) return 1;
  if (z > 432 && z < 454) return -1;
  return 0;
}

let pilgrimage: RoadTread[] | undefined;

export function pilgrimageTreads(): readonly RoadTread[] {
  if (pilgrimage) return pilgrimage;
  const [pSouthX, pSouthZ] = PILGRIMAGE_PATH[5]!;
  const [pNorthX, pNorthZ] = PILGRIMAGE_PATH[6]!;
  const pClear = 0.55;
  let plazaSouthSample = -Infinity;
  let plazaNorthSample = -Infinity;
  for (let dx = -8; dx <= 8; dx += 2) {
    plazaSouthSample = Math.max(plazaSouthSample, ground(pSouthX + dx, pSouthZ));
    plazaNorthSample = Math.max(plazaNorthSample, ground(pNorthX + dx, pNorthZ));
  }
  let plazaLift = 0;
  for (let k = 0; k <= 26; k++) {
    const f = k / 26;
    const sx = MathUtils.lerp(pSouthX, pNorthX, f);
    const sz = MathUtils.lerp(pSouthZ, pNorthZ, f);
    const baseY = MathUtils.lerp(plazaSouthSample, plazaNorthSample, f) + pClear;
    for (let dx = -8; dx <= 8; dx += 2) {
      plazaLift = Math.max(plazaLift, ground(sx + dx, sz) + pClear - baseY);
    }
  }
  const plazaSouthY = plazaSouthSample + pClear + plazaLift;
  const plazaNorthY = plazaNorthSample + pClear + plazaLift;
  const [s1x, s1z] = PILGRIMAGE_PATH[1]!;
  const [s2x, s2z] = PILGRIMAGE_PATH[2]!;
  const s1Yaw = Math.atan2(s1z - s2z, s2x - s1x);
  const s1Nx = Math.sin(s1Yaw);
  const s1Nz = Math.cos(s1Yaw);
  const shiloachLandingY = Math.max(
    ground(s1x, s1z),
    ground(s1x + s1Nx * 5.2, s1z + s1Nz * 5.2),
    ground(s1x - s1Nx * 5.2, s1z - s1Nz * 5.2),
  ) + pClear;
  pilgrimage = steppedRoad(PILGRIMAGE_PATH, 8.6, 2.5, pClear,
    { 0: SHILOACH.rim, 1: shiloachLandingY, 5: plazaSouthY, 6: plazaNorthY, 15: -70 * AMAH });
  // Raise low neighbours only. A local crest must never produce an
  // isolated high step or a downhill step on the climb from the pool.
  for (let i = pilgrimage.length - 2; i >= 0; i--) {
    pilgrimage[i]!.y = Math.max(pilgrimage[i]!.y, pilgrimage[i + 1]!.y - 0.31);
  }
  for (let i = 1; i < pilgrimage.length; i++) {
    pilgrimage[i]!.y = Math.max(pilgrimage[i]!.y, pilgrimage[i - 1]!.y);
  }
  return pilgrimage;
}

export function pilgrimageFloor(x: number, z: number): number | null {
  if (x < -185 || x > -89 || z > PILGRIMAGE_PATH[0]![1] + 5 || z < 240) return null;
  for (const t of pilgrimageTreads()) {
    const dz = z - t.mz;
    if (dz > 10) break;
    if (dz < -10) continue;
    const dx = x - t.mx, c = Math.cos(t.yaw), s = Math.sin(t.yaw);
    const across = dx * s + dz * c;
    if (Math.abs(across) > t.half) continue;
    const along = dx * c - dz * s;
    if (along >= -t.len / 2 + t.start * across - 1e-6 && along <= t.len / 2 + t.end * across + 1e-6) return t.y;
  }
  return null;
}
