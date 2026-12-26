import { AMAH } from '../data/dimensions';
import { gradedTerrainHeightAt, terrainHeightAt } from './scene';
import { steppedRoad, type RoadTread } from './steppedRoad';

/**
 * The Ophel gate of Bayis Rishon, the steps before it and the road from it over the Givati moat to the first Shiloach, in world metres.
 * The city, its pilgrims and the walker all read this one survey, so they cannot stand on different ground. The hill does not take the
 * size of the amah, and neither does the gate. The form and the size of the gate are a reconstruction.
 */
export const OPHEL_GATE = {
  /** The paving of the gate, half of its width along x and its ends along z. */
  pad: { half: 12, z: [214, 244] },
  /** Each of the two towers, from its inner to its outer face, and the four pairs of piers that stand out from them into the way. */
  tower: { x: [6.2, 19], z: [216, 238], top: 14.2 },
  pier: { x: 4.6, z: [217, 224, 231, 237], half: 1.1, top: 10.5 },
  /** The cedar beams over the way. */
  lintel: { half: 6.5, z: [216.5, 237.5], y: [10.4, 11.4] },
} as const;

/**
 * Depth of the moat in metres under the higher ground of its south rim. The excavators give at least 9 m
 * (`givati_first_temple_moat`). The rim falls by up to 0.7 m within one bay, and the floor of a bay is level, so 9.8 m keeps
 * 9 m everywhere. The bridge, its piers and the wall across the mouth stand on the same floor.
 */
export const FIRST_TEMPLE_MOAT_DEPTH_M = 9.8;

/** Shared geometry for the First Temple Givati rock-cut defensive moat & guarded timber crossing (world metres). */
export const FIRST_TEMPLE_MOAT_BRIDGE = {
  xCenterM: -3,
  widthM: 5.4,
  northZM: 321.5, // north acropolis gatehouse outer threshold
  gateZM: 326.2, // south face of that gatehouse, where the deck leaves its level sill
  southZM: 359.5, // south stone abutment receiving Ophel Promenade
} as const;

let naturalGrades: { northY: number; southY: number; floorY: number } | undefined;
/** Exact world-metre deck elevation at the north & south bridgeheads spanning the sunken Givati moat. */
export function firstTempleMoatBridgeGrades(
  terrainM: (xM: number, zM: number) => number = terrainHeightAt,
): { northY: number; southY: number; floorY: number } {
  if (terrainM === terrainHeightAt && naturalGrades) return naturalGrades;
  const { xCenterM } = FIRST_TEMPLE_MOAT_BRIDGE;
  let northRim = -Infinity;
  let southRim = -Infinity;
  for (let ix = -1; ix <= 1; ix++) {
    const x = xCenterM + ix * 3.5;
    for (const z of [320, 323, 325.5]) northRim = Math.max(northRim, terrainM(x, z));
    for (const z of [357.5, 359.5, 361]) southRim = Math.max(southRim, terrainM(x, z));
  }
  const floorY = southRim - FIRST_TEMPLE_MOAT_DEPTH_M;
  const northY = northRim + 0.35;
  const southY = southRim + 0.35;
  const grades = { northY, southY, floorY };
  if (terrainM === terrainHeightAt) naturalGrades = grades;
  return grades;
}

const BRIDGE_PLANK_STEP_M = 0.95;

/**
 * Exact top surface Y (world metres) of the First Temple Givati moat timber bridge, wear tread,
 * or northern gatehouse sill at `(xM, zM)`, snapping inter-plank gaps onto the nearest plank center.
 */
export function firstTempleMoatBridgeSurfaceY(
  xM: number,
  zM: number,
  terrainM: (xM: number, zM: number) => number = terrainHeightAt,
): { y: number; snappedZ: number } {
  const { xCenterM, widthM, northZM, gateZM, southZM } = FIRST_TEMPLE_MOAT_BRIDGE;
  const grades = firstTempleMoatBridgeGrades(terrainM);
  const deckAt = (z: number): number => {
    const t = Math.max(0, Math.min(1, (z - gateZM) / (southZM - gateZM)));
    return grades.northY + (grades.southY - grades.northY) * t;
  };
  const sillY = zM >= 319.5 && zM <= gateZM ? grades.northY - 0.08 : -Infinity;
  if (zM < northZM) {
    return { y: grades.northY - 0.08, snappedZ: zM };
  }
  const idx = Math.max(0, Math.min(Math.floor((southZM - northZM - 0.05) / BRIDGE_PLANK_STEP_M), Math.floor((zM - northZM) / BRIDGE_PLANK_STEP_M)));
  const z0 = northZM + idx * BRIDGE_PLANK_STEP_M;
  const zEnd = Math.min(southZM, z0 + BRIDGE_PLANK_STEP_M - 0.06);
  const zMid = (z0 + zEnd) * 0.5;
  const onWearTread = Math.abs(xM - xCenterM) <= widthM * 0.5 - 0.72;
  // Center pilgrims along each timber plank so full rotated robe/ankle footprints (>= 0.32 m radius)
  // clear both adjacent stepped plank risers cleanly.
  const plankPad = Math.min(0.36, (zEnd - z0) * 0.48);
  const snappedZ = Math.max(z0 + plankPad, Math.min(zEnd - plankPad, zM));
  const plankY = deckAt(zMid) + (onWearTread ? 0.09 : 0.06);
  if (sillY >= plankY) return { y: sillY, snappedZ: zM };
  return { y: plankY, snappedZ };
}

/** The rim of the first Shiloach, which the road reaches level. */
export const SHILOACH_FIRST_RIM_Y = -70.0;

export const PROMENADE_PATH: readonly [number, number][] = [
  [0, 244],
  [-2.5, 308],
  [FIRST_TEMPLE_MOAT_BRIDGE.xCenterM, FIRST_TEMPLE_MOAT_BRIDGE.northZM],
  [FIRST_TEMPLE_MOAT_BRIDGE.xCenterM, FIRST_TEMPLE_MOAT_BRIDGE.southZM],
  [-5.5, 382],
  [-10, 420],
  [-10, 564],
  [-13, 608.6],
];

/** Room between the hill, on either grid, and the paving over it. */
const CLEAR = 0.12;
/** The highest step on the way, less than one step of the walker at 48 cm to the amah, and the longest course of paving. */
const RISE = 0.28;
const COURSE = 5;
/** Half the width of the road, and how far its curbs reach. */
const ROAD_HALF = 3.75;
const ROAD_EDGE = 4.65;

type Spot = readonly [along: number, y: number];

/** The lowest line over all these points that never dips: straight between the points that carry it. */
function stretched(spots: readonly Spot[]): (along: number) => number {
  const line: Spot[] = [];
  for (const spot of spots) {
    for (let a = line.at(-2), b = line.at(-1); a && b && (b[1] - a[1]) * (spot[0] - a[0]) <= (spot[1] - a[1]) * (b[0] - a[0]); a = line.at(-2), b = line.at(-1)) line.pop();
    line.push(spot);
  }
  return (along) => {
    const i = Math.max(1, line.findIndex(([s]) => s >= along));
    const [a, b] = [line[i - 1]!, line[i]!];
    return a[1] + ((b[1] - a[1]) * (along - a[0])) / (b[0] - a[0]);
  };
}

/** Level courses along a straight way from `a` to `b`, given by their ends along it and their heights. */
function courses([ax, az]: readonly [number, number], [bx, bz]: readonly [number, number], half: number, ends: readonly (readonly [from: number, to: number, y: number])[]): RoadTread[] {
  const length = Math.hypot(bx - ax, bz - az), [ux, uz] = [(bx - ax) / length, (bz - az) / length];
  return ends.map(([from, to, y], i) => ({
    mx: ax + (ux * (from + to)) / 2, mz: az + (uz * (from + to)) / 2, yaw: Math.atan2(-uz, ux), len: to - from, y, start: 0, end: 0,
    half, plaza: false, interior: i > 0 && i < ends.length - 1,
  }));
}

const highest = (xs: readonly number[], zs: readonly number[]): number => Math.max(...xs.flatMap((x) => zs.map((z) => gradedTerrainHeightAt(x, z))));
const spread = (from: number, to: number, step: number): number[] => {
  const n = Math.ceil((to - from) / step);
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
};

export interface OphelWay {
  /** The level of the paving in the gate. */
  floor: number;
  /** The broad steps up to the gate from the hill below the Mount, from north to south. */
  steps: RoadTread[];
  /** The road from the gate to the bridge over the moat, and from the bridge to the first Shiloach. */
  north: RoadTread[];
  south: RoadTread[];
}
let survey: OphelWay | undefined;

export function ophelWay(): OphelWay {
  if (survey) return survey;
  const { half: padHalf, z: [z0, z1] } = OPHEL_GATE.pad;
  // The floor lies over the highest ground in the gate. The hill falls away to its south, so there it stands on masonry.
  const floor = highest(spread(-padHalf, padHalf, 3), spread(z0, z1, 1)) + CLEAR;

  // From the hill in the north, courses rise with the ground to the level of the gate.
  const steps: (readonly [number, number, number])[] = [];
  const foot = 206.4;
  for (let z = foot, y = -Infinity; z < z0 - 0.01;) {
    let to = z, next = y;
    const rise = steps.length ? RISE : 0.2;
    const start = steps.length ? y : terrainHeightAt(0, foot);
    for (const end of spread(z, z0, 0.1).slice(1)) {
      const top = highest(spread(-padHalf, padHalf, 3), [end - 0.1, end]) + CLEAR * Math.min(1, (end - foot) / 3 + 0.3);
      if (to > z && (Math.max(next, top) > start + rise || end - z > COURSE)) break;
      [to, next] = [end, Math.max(next, top)];
    }
    steps.push([z - foot, to - foot, Math.min(next, floor)]);
    [z, y] = [to, next];
  }

  // The road goes straight from the gate to the bridge, over the dip behind the gate and down the slope of the moat.
  const [from, to] = [PROMENADE_PATH[0]!, PROMENADE_PATH[2]!];
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]), [ux, uz] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const sill = firstTempleMoatBridgeSurfaceY(to[0], to[1] - 0.1).y;
  const across = [-ROAD_EDGE, -ROAD_HALF / 2, 0, ROAD_HALF / 2, ROAD_EDGE];
  const grade = stretched([[0, floor], ...spread(0.5, length - 4, 0.5).map((s): Spot =>
    [s, Math.max(...across.map((d) => gradedTerrainHeightAt(from[0] + ux * s - uz * d, from[1] + uz * s + ux * d))) + CLEAR]), [length, sill]]);
  const road: (readonly [number, number, number])[] = [];
  // The road is turned a little to the west, so its first course begins under the edge of the gate and its last ends under the bridge.
  const lap = 0.3;
  let s = 0;
  // Down to the last slope there are long courses.
  while (s < length && grade(s) - grade(Math.min(length, s + 1)) < 0.5) {
    let end = Math.min(length, s + 0.1);
    while (end < length && end - s < COURSE && Math.abs(grade(end + 0.1) - grade(s)) < RISE && grade(end) - grade(Math.min(length, end + 1)) < 0.5) end += 0.1;
    road.push([s || -lap, end, Math.max(grade(s), grade(end))]);
    s = end;
  }
  // Then three flights of stairs, each with a landing before it.
  const [flights, landing] = [3, 1.35];
  const flight = (length - s) / flights;
  for (let f = 0; f < flights; f++) {
    const top = s + f * flight, [high, low] = [grade(top), grade(Math.min(length, top + flight))];
    const risers = Math.ceil((high - low) / 0.3), run = (flight - landing) / (risers - 1);
    road.push([top, top + landing, high]);
    for (let i = 1; i < risers; i++) road.push([top + landing + (i - 1) * run, top + landing + i * run, high - ((high - low) * i) / risers]);
  }
  // What reaches under the bridge lies a little lower than its deck.
  road.push([length, length + lap, firstTempleMoatBridgeSurfaceY(to[0] - 2.5, to[1]).y - 0.03]);
  survey = {
    floor,
    steps: courses([0, foot], [0, z0], padHalf, steps),
    north: courses(from, to, ROAD_HALF, road),
    south: steppedRoad(PROMENADE_PATH.slice(3), 2 * ROAD_HALF, 2, 0.35, { 0: firstTempleMoatBridgeGrades().southY, 4: SHILOACH_FIRST_RIM_Y }),
  };
  return survey;
}

/** The course that holds this point, or null beside the road. */
function courseAt(treads: readonly RoadTread[], x: number, z: number, curb = 0): RoadTread | null {
  for (const t of treads) {
    const dx = x - t.mx, dz = z - t.mz;
    if (Math.abs(dz) > 8) continue;
    const c = Math.cos(t.yaw), s = Math.sin(t.yaw);
    const across = dx * s + dz * c, along = dx * c - dz * s;
    if (Math.abs(across) <= t.half + curb && along >= -t.len / 2 + t.start * across - 1e-6 && along <= t.len / 2 + t.end * across + 1e-6) return t;
  }
  return null;
}

/** The paving under this point of the way from the hill through the gate to the Shiloach, in metres, or null beside it. */
export function ophelWayFloor(x: number, z: number): number | null {
  const { pad } = OPHEL_GATE, bridge = FIRST_TEMPLE_MOAT_BRIDGE;
  if (Math.abs(x) > 18 || z < 206 || z > 609) return null;
  if (z <= pad.z[1]) {
    if (Math.abs(x) > pad.half) return null;
    return z >= pad.z[0] ? ophelWay().floor : courseAt(ophelWay().steps, x, z)?.y ?? null;
  }
  if (z < bridge.northZM) return courseAt(ophelWay().north, x, z)?.y ?? null;
  if (z <= bridge.southZM) return Math.abs(x - bridge.xCenterM) <= bridge.widthM / 2 ? firstTempleMoatBridgeSurfaceY(x, z).y : null;
  // The first course of the road beyond the bridge is turned away from its end, on the masonry that carries them both.
  return (courseAt(ophelWay().south, x, z) ?? (z < bridge.southZM + 0.6 ? courseAt(ophelWay().south, x, z + 0.6) : null))?.y ?? null;
}

/** A box in amos of 48 cm that a walker meets, as `Solid` in cinematic/flythrough.ts. */
export interface OphelSolid { x: [number, number]; z: [number, number]; base: number; top(x: number, z: number): number; noFloor: true }

/** The towers and the piers of the gate, and the sides of its paving and of the raised road behind it. Its floor is `ophelWayFloor`. */
export function ophelGateSolids(): OphelSolid[] {
  const { pad, tower, pier } = OPHEL_GATE;
  const solid = (x: readonly [number, number], z: readonly [number, number], top: (x: number, z: number) => number): OphelSolid => ({
    x: [x[0] / AMAH, x[1] / AMAH], z: [z[0] / AMAH, z[1] / AMAH], base: -220, top: (px, pz) => top(px * AMAH, pz * AMAH) / AMAH, noFloor: true,
  });
  const built = [
    solid([-pad.half, pad.half], pad.z, () => ophelWay().floor),
    solid([-7, 5], [pad.z[1], 264], (x, z) => courseAt(ophelWay().north, x, z, ROAD_EDGE - ROAD_HALF)?.y ?? -Infinity),
  ];
  for (const s of [-1, 1] as const) {
    const side = (a: number, b: number): [number, number] => (s < 0 ? [-b, -a] : [a, b]);
    built.push(solid(side(...tower.x), tower.z, () => ophelWay().floor + tower.top));
    for (const z of pier.z) built.push(solid(side(pier.x, tower.x[0]), [z - pier.half, z + pier.half], () => ophelWay().floor + pier.top));
  }
  return built;
}
