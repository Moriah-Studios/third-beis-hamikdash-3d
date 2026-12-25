import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import type { TempleEraId } from './eras';

// The city and the excavation layer use metres, irrespective of the Temple's amah.
// Plan after Shimron, Gutkin & Uvarov (2022), fig. 1b, adapted to the model's
// spring and lower basin. These are reconstruction stations, not survey fixes.
// The spring lies on the slope of the model, about 130 m from its true place in the Kidron and far too high, so a stair of
// 150 steps goes down to the bed of the tunnel. No such stair was found. Both are schematic, to keep the whole way open to
// walkers, and the pin of the spring says so (`rishon-gihon` in contextPinsAndHorizon.ts).
// The inscription's 1,200 amos is a reading, not a scale factor for this layer.
export const GIHON = { x: 148, z: 472, bed: -85.9, entry: 424, grade: -58.2, steps: 150 };
// The inlet is cut 44 cm below the coping. With 30 cm of water that
// leaves 14 cm of freeboard, and two shallow steps onto the dry side.
export const SHILOACH = { x: -66, z: 809.6, bed: -86.64, rim: -86.2 };
export const CHANNEL_HALF = 0.56;
export const INLET_HALF = 0.84;
export const INLET_WALK = 1.45;
export const OPEN_STAIRS = 20;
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

function stations() {
  // First turn west under the ridge, dogleg where the crews met, turn west
  // again and finish due south, square to the inlet of the stepped pool.
  const plan = [
    [GIHON.x, GIHON.z], [148, 475], [143, 478], [104, 475], [92, 479], [73.12879, 488],
    [85, 502], [98, 528], [99, 550], [89, 578], [57, 629], [58, 636], [65, 642],
    [60, 648], [47, 659], [46, 667], [50, 676], [55, 689], [50, 701], [30, 718],
    [1, 714], [-22, 714], [-48, 720], [-63, 733], [-66, 749], [-66, 770], [SHILOACH.x, SHILOACH.z],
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

export const stairRun = (GIHON.z - GIHON.entry) / GIHON.steps;
export const stairHeight = (i: number) => MathUtils.lerp(GIHON.grade, GIHON.bed, i / GIHON.steps);

// Model the existing Herodian runnel, the longer approach to the earlier
// dam basin, and the descent to the excavated ground in today's park.
function outlet(era: TempleEraId) {
  // The coarse polar mesh sits about 0.33 m above the analytic park
  // floor at z=841. Keep the last tread within a walking step of both.
  const depth = SHILOACH.rim - SHILOACH.bed;
  const steps = era === 'bayis_sheni' ? SHILOACH_STEPS.map(({ y, run }, i) => ({
    y: y - (i === SHILOACH_STEPS.length - 1 ? WATER_DEPTH : depth), run,
  }))
    : era === 'bayis_shlishi' ? Array.from({ length: 52 }, (_, i) => ({ y: MathUtils.lerp(SHILOACH.bed, -96.18, (i + 1) / 52), run: 0.52 }))
    : Array.from({ length: 7 }, (_, i) => ({ y: MathUtils.lerp(SHILOACH.bed, -87.6 - WATER_DEPTH, (i + 1) / 7), run: (842.96 - SHILOACH.z - 4.5) / 7 }));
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
  const along = [-97, -87.25, -86.94, -88.3, -97];
  const sample = (p: number, axis: number[], levels: number[]) => {
    let i = 1;
    while (i < axis.length - 1 && p > axis[i]!) i++;
    return MathUtils.lerp(levels[i - 1]!, levels[i]!, (p - axis[i - 1]!) / (axis[i]! - axis[i - 1]!));
  };
  return sample(x, EARLY_BASIN_X, across) + sample(z, EARLY_BASIN_Z, along);
}

// Dressed landing from the spring pool's south coping to the first
// rock stair, with level access from the east side of the springhouse.
export const SPRING_RIM = -56.94;
export const SPRING_LANDING = -58.09;
export const springSteps = Array.from({ length: 6 }, (_, i) => ({
  z: 420.6 + 0.32 * i, y: MathUtils.lerp(SPRING_RIM, SPRING_LANDING, (i + 1) / 7),
}));

export function springApproach(x: number, z: number): number | null {
  if (x < 144 || x > 152 || z < 420 || z >= GIHON.entry) return null;
  if (z < 420.6) return SPRING_RIM;
  if (z < 422.52) return springSteps[Math.floor((z - 420.6) / 0.32)]!.y;
  return x > 149 ? -57.88 : SPRING_LANDING;
}

// Only the west kerb opens onto the coping. The north side of the
// coping is the rock face, with no separate walkway into the hillside.
export function westExit(z: number) {
  return z > 810.4 && z < 812.8;
}

export function shiloachLanding(x: number, z: number, era: TempleEraId): number | null {
  if (z < SHILOACH.z || z > 843 || !hasChizkiyahuTunnel(era)) return null;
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
  if (z < GIHON.entry || z > 843 || x < -69 || x > 151 || !hasChizkiyahuTunnel(era)) return null;
  if (z < GIHON.z && Math.abs(x - GIHON.x) < 1.25 && z >= GIHON.entry) {
    const step = Math.min(GIHON.steps, 1 + Math.floor((z - GIHON.entry) / stairRun));
    const floor = stairHeight(step);
    const ceiling = step <= OPEN_STAIRS ? Infinity : floor + 2.3;
    if (y !== undefined && (y < floor - 0.6 || y > ceiling + 0.1)) return null;
    return { x: GIHON.x, z, floor, ceiling, offset: Math.abs(x - GIHON.x), distance: z - GIHON.z };
  }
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
