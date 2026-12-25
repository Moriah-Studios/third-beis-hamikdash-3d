import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import type { TempleEraId } from './eras';

// The city and the excavation layer use metres, irrespective of the Temple's amah.
// The spring and the pool stand at their surveyed places and heights: the Gichon is at about 31.7731° N, 35.2366° E, and its bed
// is about 636 m above the sea (`y = 0` is 743 m, see `SEA_LEVEL_AT_ZERO` in herodianMount.ts). Published plans of the spring
// differ by up to 25 m. The bed falls 32 cm over the 533 m to the Shiloach, as in the rock.
// The plan of the tunnel follows Shimron, Gutkin & Uvarov (2022), fig. 1b, in its bends and its length. It ends at the model's
// lower pool, some 70 m east of the true mouth, so the last bends are fitted to that pool. The inscription's 1,200 amos is a
// reading, not a scale factor for this layer.
/** `entry`, `OPEN_STAIRS` and `stairRun` give the cut in the ground under the floor of the spring pool (tunnelOpenings.ts). */
export const GIHON = { x: 52, z: 552, bed: -107, entry: 551.6 };
export const OPEN_STAIRS = 2;
export const stairRun = 0.4;
// The inlet is cut 44 cm below the coping. With 30 cm of water that
// leaves 14 cm of freeboard, and two shallow steps onto the dry side.
export const SHILOACH = { x: -66, z: 809.6, bed: -107.32, rim: -106.88 };
/** How far the Shiloach lies below the height at which `shiloachTerrain` describes the rock round its outlet. */
export const SHILOACH_DROP = SHILOACH.rim + 86.2;
export const CHANNEL_HALF = 0.56;
export const INLET_HALF = 0.84;
export const INLET_WALK = 1.45;
export const WATER_DEPTH = 0.3;
export const TUNNEL_LENGTH = 533;
export const TUNNEL_INTERVALS = 1333;
export const TUNNEL_WALK_RADIUS = 0.29;
export const SHILOACH_STEPS = Array.from({ length: 15 }, (_, i) => ({
  y: SHILOACH.rim - (i + 1) * 0.24,
  run: i === 4 || i === 9 ? 1.8 : 0.38,
}));

export function hasChizkiyahuTunnel(era: TempleEraId): boolean {
  return era !== 'mishkan' && era !== 'shiloh' && era !== 'givon';
}

/** The western side of the bends under the ridge. It sets the length of the whole tunnel to 533 m. */
const PLAN_WEST = -25.36814;
function stations() {
  // West from the spring to the foot of Warren's Shaft, the long bend south under the ridge, the doglegs where the two crews
  // met, and west again round the southern bend. It finishes due south, square to the inlet of the stepped pool.
  const plan = [
    [GIHON.x, GIHON.z], [46, 552], [38, 552], [24, 554], [PLAN_WEST + 4, 560], [PLAN_WEST - 6, 570], [PLAN_WEST - 2, 582], [14, 593],
    [24, 606], [20, 622], [PLAN_WEST + 2, 636], [PLAN_WEST - 8, 648], [PLAN_WEST - 3, 661], [10, 672], [15, 686], [8, 700],
    [-8, 710], [-30, 713], [-56, 716], [-82, 722], [-96, 733], [-95, 747], [-82, 755], [-70, 760], [-66, 769], [-66, 786], [SHILOACH.x, SHILOACH.z],
  ] as const;
  const path = new CatmullRomCurve3(plan.map(([x, z]) => new Vector3(x, 0, z)));
  path.arcLengthDivisions = 5000;
  return path.getSpacedPoints(TUNNEL_INTERVALS).map(({ x, z }, i) =>
    [x, MathUtils.lerp(GIHON.bed, SHILOACH.bed, i / TUNNEL_INTERVALS), z] as const);
}

export const CHIZKIYAHU_TUNNEL_POINTS = stations();

/**
 * Height of the vault over the bed. The diggers from the south began high, and the real tunnel reaches about 5 m there. The
 * hill of the model is lower than the real one at the exit, and at least 80 cm of rock must stay over the vault. So the
 * ceiling rises from 340 m on, stands at 4.9 m some 70 to 85 m before the exit, and comes down to the mouth.
 */
export function vaultHeight(distance: number): number {
  const { smoothstep } = MathUtils;
  return 2.15 + 0.1 * smoothstep(distance, TUNNEL_LENGTH - 116, TUNNEL_LENGTH)
    + 2.71 * smoothstep(distance, 340, 450) * (1 - smoothstep(distance, 466, 496));
}

/** Water level of the small basin behind the dam, before the great pool was cut. */
export const LOWER_BASIN_WATER = SHILOACH.rim - 1.4;

// Model the existing Herodian runnel, the longer approach to the earlier
// dam basin, and the descent to the excavated ground in today's park.
function outlet(era: TempleEraId) {
  // The coarse polar mesh sits about 0.33 m above the analytic park
  // floor at z=841. Keep the last tread within a walking step of both.
  const depth = SHILOACH.rim - SHILOACH.bed;
  const steps = era === 'bayis_sheni' ? SHILOACH_STEPS.map(({ y, run }, i) => ({
    y: y - (i === SHILOACH_STEPS.length - 1 ? WATER_DEPTH : depth), run,
  }))
    : era === 'bayis_shlishi' ? Array.from({ length: 52 }, (_, i) => ({ y: MathUtils.lerp(SHILOACH.bed, SHILOACH.rim - 9.98, (i + 1) / 52), run: 0.52 }))
    : Array.from({ length: 7 }, (_, i) => ({ y: MathUtils.lerp(SHILOACH.bed, LOWER_BASIN_WATER - WATER_DEPTH, (i + 1) / 7), run: (842.96 - SHILOACH.z - 4.5) / 7 }));
  let start = SHILOACH.z;
  return [{ y: SHILOACH.bed, run: 4.5 }, ...steps].map(({ y, run }) => {
    const z = start;
    start += run;
    return { z, end: start, y };
  });
}
export const OUTLETS = {
  bayis_sheni: outlet('bayis_sheni'),
  bayis_shlishi: outlet('bayis_shlishi'),
  earlier: outlet('bayis_rishon'),
};

export function outletKey(era: TempleEraId) {
  return era === 'bayis_sheni' || era === 'bayis_shlishi' ? era : 'earlier';
}

// Before the later pool was cut, the valley floor continued down to
// the dam basin at z=842. Slopes on either side return to natural grade.
export const EARLY_BASIN_X = [-124, -111, -97, -79, -69, -66, -63, -58, -45, -27];
export const EARLY_BASIN_Z = [796, 807, 809.6, 842, 842.96];
export function earlyBasinHeight(x: number, z: number) {
  if (x < EARLY_BASIN_X[0]! || x > EARLY_BASIN_X.at(-1)! || z < EARLY_BASIN_Z[0]! || z > EARLY_BASIN_Z.at(-1)!) return -Infinity;
  const across = [-12, -3.2, -1.15, 0.25, 0.54, 0, 0.54, 0.15, -3.8, -12];
  const along = [-10.8, -1.05, -0.74, -2.1, -10.8].map((d) => SHILOACH.rim + d);
  const sample = (p: number, axis: number[], levels: number[]) => {
    let i = 1;
    while (i < axis.length - 1 && p > axis[i]!) i++;
    return MathUtils.lerp(levels[i - 1]!, levels[i]!, (p - axis[i - 1]!) / (axis[i]! - axis[i - 1]!));
  };
  return sample(x, EARLY_BASIN_X, across) + sample(z, EARLY_BASIN_Z, along);
}

/**
 * The pool of the spring, open to the sky at the foot of the slope. Its floor is level with the bed of the tunnel, which opens
 * in its western side, so a walker wades straight in. Steps go up over the coping on the east and down to the valley.
 */
export const SPRING_POOL = { x0: GIHON.x, x1: 58.5, z0: GIHON.z - 3, z1: GIHON.z + 3, water: GIHON.bed + WATER_DEPTH } as const;
export const SPRING_RIM = GIHON.bed + 0.5;
/** Height of the ground that is cut level round the pool, below its floor. */
export const SPRING_GROUND = GIHON.bed - 0.35;
export const SPRING_COPING = { x1: 60, z0: SPRING_POOL.z0 - 1.2, z1: SPRING_POOL.z1 + 1.2 } as const;
/** The treads from the floor of the pool to the valley, from west to east. The second is the coping. */
export const springSteps = [
  { x0: 58, x1: 58.5, y: GIHON.bed + 0.25 }, { x0: 58.5, x1: 60, y: SPRING_RIM }, { x0: 60, x1: 60.5, y: GIHON.bed + 0.25 },
  { x0: 60.5, x1: 61, y: GIHON.bed }, { x0: 61, x1: 61.5, y: GIHON.bed - 0.25 }, { x0: 61.5, x1: 62, y: GIHON.bed - 0.5 },
  { x0: 62, x1: 62.5, y: GIHON.bed - 0.75 },
] as const;
/** The outer treads are this wide on each side of the middle. */
export const SPRING_STEP_HALF = 1.8;

export function springApproach(x: number, z: number): number | null {
  if (x < GIHON.x || x >= springSteps.at(-1)!.x1 || z < SPRING_COPING.z0 || z > SPRING_COPING.z1) return null;
  if (x < SPRING_COPING.x1 && (z < SPRING_POOL.z0 || z > SPRING_POOL.z1)) return SPRING_RIM;
  if (x < springSteps[0].x0) return GIHON.bed;
  if (x >= SPRING_COPING.x1 && Math.abs(z - GIHON.z) > SPRING_STEP_HALF) return null;
  return springSteps.find((step) => x < step.x1)!.y;
}

/**
 * True where the masonry over the mouth at the spring stops a walker with his feet at height `y`: the Spring Tower in Bayis
 * Rishon, and the smaller springhouse in the other eras. The passage between its two halves stays open, and whoever stands on
 * the slope above the roof is not inside it.
 */
export function springhouseBlocks(x: number, z: number, y: number, era: TempleEraId): boolean {
  if (!hasChizkiyahuTunnel(era)) return false;
  const [back, half, high] = era === 'bayis_rishon' ? [15.85, 8.9, 15.5] : [13, 5.4, 5.4];
  const [west, across] = [GIHON.x - x, Math.abs(z - GIHON.z)];
  if (west > back + 0.3 || west < -0.3 || across > half + 0.3 || y > GIHON.bed + high - 0.4) return false;
  return west > 0 || across > TUNNEL_WALK_RADIUS + 0.01;
}

// Only the west kerb opens onto the coping. The north side of the
// coping is the rock face, with no separate walkway into the hillside.
export function westExit(z: number) {
  return z > 810.4 && z < 812.8;
}

/** Floor of the dressed stone at either end of the tunnel, or null on open ground. */
export function shiloachLanding(x: number, z: number, era: TempleEraId): number | null {
  if (z < SHILOACH.z) return hasChizkiyahuTunnel(era) ? springApproach(x, z) : null;
  if (z > 843 || !hasChizkiyahuTunnel(era)) return null;
  const offset = Math.abs(x - SHILOACH.x);
  if (era !== 'bayis_sheni' && offset >= INLET_HALF && offset <= INLET_HALF + INLET_WALK) {
    const tread = OUTLETS[outletKey(era)].find(t => z <= t.end);
    return tread ? tread.y + (SHILOACH.rim - SHILOACH.bed) : null;
  }
  if (z > SHILOACH.z + 4.5 || x < (era === 'bayis_sheni' ? -115.6 : SHILOACH.x - INLET_HALF) || x > SHILOACH.x) return null;
  if (westExit(z) && x > SHILOACH.x - INLET_HALF) {
    return x > SHILOACH.x - CHANNEL_HALF ? SHILOACH.bed : (SHILOACH.rim + SHILOACH.bed) / 2;
  }
  return SHILOACH.rim;
}

export interface ChannelSection {
  x: number;
  z: number;
  floor: number;
  ceiling: number;
  offset: number;
  distance: number;
}

// Each 4 m cell holds only nearby short segments. Include a margin beyond
// both walls so a proposed step can be projected back to the walkable strip.
const cells = new Map<number, number[]>();
function indexChannel() {
  for (let i = 0; i < TUNNEL_INTERVALS; i++) {
    const [x, , z] = CHIZKIYAHU_TUNNEL_POINTS[i]!;
    for (let u = Math.floor((x - 2) / 4); u <= Math.floor((x + 2) / 4); u++) {
      for (let v = Math.floor((z - 2) / 4); v <= Math.floor((z + 2) / 4); v++) {
        const key = u * 1024 + v;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key)!.push(i);
      }
    }
  }
}

/** Nearest cross-section in world metres. Passing a Y distinguishes the surface above. */
export function chizkiyahuTunnelInfo(x: number, z: number, era: TempleEraId, y?: number): ChannelSection | null {
  // East of its mouth the tunnel is the open pool of the spring (`springApproach`).
  if (x > GIHON.x || x < -99 || z < GIHON.z - 1.25 || z > 843 || !hasChizkiyahuTunnel(era)) return null;
  if (z > SHILOACH.z && Math.abs(x - SHILOACH.x) < 1.25) {
    if (westExit(z) && x < SHILOACH.x) return null;
    const tread = OUTLETS[outletKey(era)].find(t => z <= t.end);
    if (!tread) return null;
    return { x: SHILOACH.x, z, floor: tread.y, ceiling: Infinity, offset: Math.abs(x - SHILOACH.x), distance: TUNNEL_LENGTH + z - SHILOACH.z };
  }
  if (!cells.size) indexChannel();
  const nearby = cells.get(Math.floor(x / 4) * 1024 + Math.floor(z / 4));
  if (!nearby) return null;
  let best = 1.25 ** 2, px = 0, pz = 0, station = -1;
  for (const i of nearby) {
    const [ax, , az] = CHIZKIYAHU_TUNNEL_POINTS[i]!;
    const [bx, , bz] = CHIZKIYAHU_TUNNEL_POINTS[i + 1]!;
    const dx = bx - ax, dz = bz - az;
    const t = MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const cx = ax + dx * t, cz = az + dz * t;
    const d2 = (x - cx) ** 2 + (z - cz) ** 2;
    if (d2 < best) { best = d2; station = i + t; px = cx; pz = cz; }
  }
  if (station < 0) return null;
  const distance = station * TUNNEL_LENGTH / TUNNEL_INTERVALS;
  const floor = MathUtils.lerp(GIHON.bed, SHILOACH.bed, station / TUNNEL_INTERVALS);
  const ceiling = floor + vaultHeight(distance);
  if (y !== undefined && (y < floor - 0.6 || y > ceiling + 0.1)) return null;
  return { x: px, z: pz, floor, ceiling, offset: Math.sqrt(best), distance };
}

export function clampChannelCamera(cam: Vector3, section: ChannelSection) {
  if (section.offset > TUNNEL_WALK_RADIUS) {
    const f = TUNNEL_WALK_RADIUS / section.offset;
    cam.x = section.x + (cam.x - section.x) * f;
    cam.z = section.z + (cam.z - section.z) * f;
  }
  // Reserve another 15 cm for the lowered haunch over an off-centre eye
  // and the largest cut in the crown, in addition to the 25 cm clearance.
  cam.y = MathUtils.clamp(cam.y, section.floor + 0.6, section.ceiling - 0.40);
}
