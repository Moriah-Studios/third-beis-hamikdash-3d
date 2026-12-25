/**
 * Shared survey geometry of Herod's expanded Temple Mount retaining enclosure
 * (~488 m × 280 m), anchored to Even HaShtiyah at `ERA_LAYOUT.sacredPoint`
 * (x = -124 amos, z = 0).
 *
 * Both the Post-Herod Second Temple (`bayis_sheni` in `templeEras.ts`) and
 * Today's Mount Overlay (`presentDayMount.ts`), as well as walking collision
 * (`flythrough.ts`), terrain clearance (`scene.ts`) and the minimap (`minimap.ts`),
 * import these coordinates directly so Herod's retaining walls, Double & Triple
 * Sha'arei Chuldah, Robinson's Arch, and Wilson's Arch / Kiponus Bridge align
 * 1-to-1 across the model and today's site.
 */
import { AMAH } from './dimensions';
import { ERA_LAYOUT } from './eraLayout';

export type Point2 = readonly [x: number, z: number];

const [stoneX] = ERA_LAYOUT.sacredPoint;

/** Survey constants of the straightened orthophoto (560 m across 2048 px). */
export const HERODIAN_SURVEY = {
  stoneX,
  originX: stoneX * AMAH,
  span: 560,
  pixels: 2048,
  metresPerPixel: 560 / 2048,
  anchorU: 980,
  anchorV: 1047.5,
  /** Retaining wall foundation depth in metres (reaches below Kidron / Tyropoeon valleys). */
  foundationMeters: -64,
  /** Retaining wall foundation depth in amos. */
  foundationAmos: -64 / AMAH,
} as const;

/** Plan offset in metres relative to Even HaShtiyah (used by presentDayMount, whose root is at originX). */
export function photoOffset(u: number, v: number): Point2 {
  return [
    (u - HERODIAN_SURVEY.anchorU) * HERODIAN_SURVEY.metresPerPixel,
    (v - HERODIAN_SURVEY.anchorV) * HERODIAN_SURVEY.metresPerPixel,
  ];
}

/** Plan position in world metres (+X east, +Z south, origin = centre of the 500×500 square). */
export function photoWorldMeters(u: number, v: number): Point2 {
  const [dx, dz] = photoOffset(u, v);
  return [HERODIAN_SURVEY.originX + dx, dz];
}

/** Plan position in world amos (+X east, +Z south, origin = centre of the 500×500 square). */
export function photoAmos(u: number, v: number): Point2 {
  const [dx, dz] = photoOffset(u, v);
  return [stoneX + dx / AMAH, dz / AMAH];
}

export const offsetToAmos = ([dx, dz]: Point2): Point2 => [stoneX + dx / AMAH, dz / AMAH];
export const offsetToWorldMeters = ([dx, dz]: Point2): Point2 => [HERODIAN_SURVEY.originX + dx, dz];

export const lerpPoint = (a: Point2, b: Point2, t: number): Point2 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

export const pointDist = (a: Point2, b: Point2): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Y-axis rotation turning local +X along the segment `a -> b`. */
export const segmentBearing = (a: Point2, b: Point2): number => Math.atan2(a[1] - b[1], b[0] - a[0]);

/** Point-in-polygon test in the XZ plane. */
export function pointInPolygon(x: number, z: number, polygon: readonly Point2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i]!;
    const [xj, zj] = polygon[j]!;
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

// ---------------------------------------------------------------------------
// Perimeter corners (offsets in metres from Even HaShtiyah)
// ---------------------------------------------------------------------------

const nwOff = photoOffset(563, 170);
const neOff = photoOffset(1704, 217);
const seOff = photoOffset(1638, 1931);
const swOff = photoOffset(613, 1956);
const bendOff = photoOffset(607, 1440);
const goldenOff = photoOffset(1683, 765);

const southYaw = segmentBearing(swOff, seOff);
const southLen = pointDist(swOff, seOff);
const onSouthOffset = (offsetX: number): Point2 =>
  lerpPoint(swOff, seOff, ((offsetX - swOff[0]) / Math.cos(southYaw)) / southLen);

const onWestLowerOffset = (v: number): Point2 =>
  lerpPoint(swOff, bendOff, (1956 - v) / (1956 - 1440));

// Exact anchors matching presentDayMount.ts
const doubleGateOff = onSouthOffset(12);
const tripleGateOff = onSouthOffset(86);
const wilsonOff = onWestLowerOffset(1428);
// Survey distances used by both the archaeological reconstruction and today’s Mount.
const barclayOff = lerpPoint(swOff, bendOff, 82 / pointDist(swOff, bendOff));
const warrenOff = lerpPoint(bendOff, nwOff, (pointDist(bendOff, wilsonOff) + 46) / pointDist(bendOff, nwOff));
const robinsonOff = onWestLowerOffset(1885);

// Axial gates on the Herodian Eastern (z = 0) and Northern (x = 0) walls
const shushanT = (0 - neOff[1]) / (seOff[1] - neOff[1]);
const shushanOff = lerpPoint(neOff, seOff, shushanT);
const tadiT = (-HERODIAN_SURVEY.originX - nwOff[0]) / (neOff[0] - nwOff[0]);
const tadiOff = lerpPoint(nwOff, neOff, tadiT);

/** Survey points in metres relative to Even HaShtiyah (for presentDayMount.ts). */
export const HERODIAN_OFFSETS = {
  nw: nwOff,
  ne: neOff,
  se: seOff,
  sw: swOff,
  bend: bendOff,
  perimeter: [nwOff, neOff, seOff, swOff, bendOff] as readonly Point2[],
  doubleGate: doubleGateOff,
  tripleGate: tripleGateOff,
  wilson: wilsonOff,
  robinson: robinsonOff,
  goldenGate: goldenOff,
  shushan: shushanOff,
  tadi: tadiOff,
} as const;

/** Survey points in world amos (for templeEras.ts, flythrough.ts, minimap.ts, eras.ts). */
export const HERODIAN_AMOS = {
  nw: offsetToAmos(nwOff),
  ne: offsetToAmos(neOff),
  se: offsetToAmos(seOff),
  sw: offsetToAmos(swOff),
  bend: offsetToAmos(bendOff),
  perimeter: [nwOff, neOff, seOff, swOff, bendOff].map(offsetToAmos) as readonly Point2[],
  doubleGate: offsetToAmos(doubleGateOff),
  tripleGate: offsetToAmos(tripleGateOff),
  wilson: offsetToAmos(wilsonOff),
  barclay: offsetToAmos(barclayOff),
  warren: offsetToAmos(warrenOff),
  robinson: offsetToAmos(robinsonOff),
  goldenGate: offsetToAmos(goldenOff),
  shushan: offsetToAmos(shushanOff),
  tadi: offsetToAmos(tadiOff),
} as const;

/** Survey points in world metres (for scene.ts terrain/vegetation clearance). */
export const HERODIAN_WORLD_METERS = {
  nw: offsetToWorldMeters(nwOff),
  ne: offsetToWorldMeters(neOff),
  se: offsetToWorldMeters(seOff),
  sw: offsetToWorldMeters(swOff),
  bend: offsetToWorldMeters(bendOff),
  perimeter: [nwOff, neOff, seOff, swOff, bendOff].map(offsetToWorldMeters) as readonly Point2[],
  doubleGate: offsetToWorldMeters(doubleGateOff),
  tripleGate: offsetToWorldMeters(tripleGateOff),
  wilson: offsetToWorldMeters(wilsonOff),
  barclay: offsetToWorldMeters(barclayOff),
  warren: offsetToWorldMeters(warrenOff),
  robinson: offsetToWorldMeters(robinsonOff),
  shushan: offsetToWorldMeters(shushanOff),
  tadi: offsetToWorldMeters(tadiOff),
} as const;

/**
 * Signed distance (in amos) along the south wall (`sw -> se`) from its midpoint,
 * useful for placing the Double/Triple Huldah gates and Royal Stoa bays cleanly.
 */
export const HERODIAN_WALLS_AMOS = {
  southMid: lerpPoint(HERODIAN_AMOS.sw, HERODIAN_AMOS.se, 0.5),
  southLen: pointDist(HERODIAN_AMOS.sw, HERODIAN_AMOS.se),
  southYaw: segmentBearing(HERODIAN_AMOS.sw, HERODIAN_AMOS.se),
  westLowerYaw: segmentBearing(HERODIAN_AMOS.sw, HERODIAN_AMOS.bend),
  westUpperYaw: segmentBearing(HERODIAN_AMOS.bend, HERODIAN_AMOS.nw),
  northYaw: segmentBearing(HERODIAN_AMOS.nw, HERODIAN_AMOS.ne),
  eastYaw: segmentBearing(HERODIAN_AMOS.ne, HERODIAN_AMOS.se),
} as const;

/** Metres from the line of the Southern Wall to a world point: positive out over the Ophel, negative inside the Mount. */
export function southOfWall(x: number, z: number): number {
  const [x0, z0] = HERODIAN_WORLD_METERS.sw;
  return (x - x0) * Math.sin(HERODIAN_WALLS_AMOS.southYaw) + (z - z0) * Math.cos(HERODIAN_WALLS_AMOS.southYaw);
}

// ---------------------------------------------------------------------------
// Heights: one surveyed table for every layer of the Mount
// ---------------------------------------------------------------------------

/**
 * How far each surveyed feature lies below the court of the Mount, in metres. The published court is at 2,420 ft
 * (Warren & Conder, 1884), and every figure is that height less the height of the feature.
 *
 * The three layers raise the court by choice (`MOUNT_DECK`), so none of them has the real height above sea level. Each
 * takes its gates from `mountLevels(deck)`. A gate therefore keeps its surveyed distance to the court in every layer.
 */
export const MOUNT_SURVEY_DROP = {
  /** Sills of the Double and the Triple Chuldah Gates. The survey gives both one level. */
  huldahSill: 12.2,
  /** Underside of the great lintel of Barclay's Gate, and its sill 8.8 m lower. */
  barclayLintel: 6.6,
  barclaySill: 15.4,
  /** Floor of the passage behind Warren's Gate. */
  warrenSill: 9.1,
  /** Crown of the vault of Wilson's Arch, on its underside. */
  wilsonCrown: 2.4,
  /** Springing of Robinson's Arch. */
  robinsonSpring: 9.8,
  goldenGateSill: 7.3,
  /** Top of the Western Stone course. It passes just under the sill of Warren's Gate. */
  westernStoneTop: 9.2,
} as const;

/** The court of each layer in world metres: Herod's Mount, the platform under the Third House, and today's Mount. */
export const MOUNT_DECK = { sheni: 0, existing: -3.5 * AMAH, presentDay: -2 } as const;

/** Every surveyed level in world metres, for a court at `deck`. */
export function mountLevels(deck: number): Record<keyof typeof MOUNT_SURVEY_DROP, number> {
  const levels = {} as Record<keyof typeof MOUNT_SURVEY_DROP, number>;
  for (const key of Object.keys(MOUNT_SURVEY_DROP) as (keyof typeof MOUNT_SURVEY_DROP)[]) levels[key] = deck - MOUNT_SURVEY_DROP[key];
  return levels;
}

/**
 * Natural rock keeps its height above sea level, because the hills do not move with the courts. `y = 0` is 743 m, and
 * the rock under Even HaShtiyah reaches 743.7 m.
 */
export const SEA_LEVEL_AT_ZERO = 743;
export const bedrockY = (metresAboveSea: number): number => metresAboveSea - SEA_LEVEL_AT_ZERO;
export const MORIAH_SUMMIT_M = 743.7;

/** Ascent of the Chuldah tunnels, in degrees. The survey gives a mean of about 1 in 4.8. */
export const HULDAH_SLOPE_DEG = 12;

/** Wilson's Arch: 42 ft (12.8 m) between the piers, and the length of the vault from north to south. */
export const WILSON_ARCH = { span: 12.8, width: 12.8 } as const;

/** Clear openings of the two sealed western gates. Barclay's is the surveyed 28 ft 9 in. Warren's is illustrative: it leaves
 * room for the lintel under the edge of the court. */
export const WESTERN_GATE_OPENING = { barclay: 8.8, warren: 5.5 } as const;

/**
 * The Eastern Wall, in metres north of the south-east corner. The straight joint is at 105 ft 6 in. The wall runs
 * straight for the first 260 ft and only then turns a little to the east (Warren & Conder, 1884). They are two places.
 */
export const EAST_WALL_SURVEY = { joint: 32.2, bend: 79.2, bendOut: 0.35 * AMAH } as const;

/**
 * Cistern 8, "the Great Sea", between the southern hall and the raised platform. Plan in world metres. It is 43 ft deep. The
 * Second Temple and the X-ray both draw it from here. Its outline is illustrative, sized for the surveyed 9,100 m³ (two million gallons).
 */
export const CISTERN_8 = { x0: -61, x1: -27, z0: 121.2, z1: 157.2, roof: 3, depth: 13.1, arm: 9, pier: { out: 5, half: 1.5 } } as const;

/**
 * Plan of Cistern No. 8, in metres from its middle: one cross whose arms are twice `arm` wide, and the four piers of native rock left
 * standing where they meet. Without the piers it covers 936 m², and with them 900 m². `grow` moves the walls that far outwards.
 */
export function cistern8Plan(grow = 0): { middle: Point2; outline: readonly Point2[]; piers: readonly Point2[] } {
  const { x0, x1, z0, z1, arm, pier: { out } } = CISTERN_8;
  const [a, w, l] = [arm + grow, (x1 - x0) / 2 + grow, (z1 - z0) / 2 + grow];
  return {
    middle: [(x0 + x1) / 2, (z0 + z1) / 2],
    outline: [[w, -a], [w, a], [a, a], [a, l], [-a, l], [-a, a], [-w, a], [-w, -a], [-a, -a], [-a, -l], [a, -l], [a, -a]],
    piers: [[-out, -out], [out, -out], [-out, out], [out, out]],
  };
}

/**
 * Ritmeyer's step, in world metres: a line of large ashlars that forms the lowest step of the stairs at the north-west corner
 * of the raised platform. It runs north to south, parallel to the Eastern Wall. He takes it for the western side of the
 * older square of 500 amos.
 */
export const RITMEYER_STEP: { north: Point2; south: Point2; mid: Point2 } = (() => {
  const [x, z] = photoWorldMeters(768, 720);
  const mid: Point2 = [x - 8, z]; // the stairs run 8 m out from the platform
  const along = lerpPoint([0, 0], [seOff[0] - neOff[0], seOff[1] - neOff[1]], 5.75 / pointDist(neOff, seOff));
  return {
    north: [mid[0] - along[0], mid[1] - along[1]],
    south: [mid[0] + along[0], mid[1] + along[1]],
    mid,
  };
})();

// ---------------------------------------------------------------------------
// The Great Street under the Western Wall, and the stairs from it to the two western gates
// ---------------------------------------------------------------------------

type Ground = (x: number, z: number) => number;
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** One stretch of the street in amos. `u` runs south along the wall and `d` out from it. The paving lies at `y` up to `end`. */
export interface StreetRun { u0: number; u1: number; y: number; end: number; gMin: number; gWest: number }

/**
 * Plan and heights of the street in amos, in the frames of the lower wall (`robinson`, sw to bend) and of the upper wall (`bend`,
 * bend to nw). The carriageway lies between two raised sidewalks and stays clear of the shops and stairs on them.
 */
export const GREAT_STREET = {
  level: -63, low: -70, wilson: -63 + Math.ceil((-38 - -244) / 4) * 0.54,
  east: (8.5 - 4.3) / AMAH, west: (8.5 + 4.3) / AMAH, end: 31.5,
  sidewalk: 0.4, carriageway: 0.08, curb: 0.54, curbWidth: 0.52,
  south: 126, north: -244, wilsonNorth: -274, upperStart: -22.5, upperEnd: -714, plaza: -674, plazaWidth: 42,
} as const;

const WEST_LOW = HERODIAN_WALLS_AMOS.westLowerYaw + Math.PI, WEST_UP = HERODIAN_WALLS_AMOS.westUpperYaw + Math.PI;
/** Height of the ground in amos at `(u, d)` in the frame of a point on the wall. */
const groundFrom = ([x, z]: Point2, yaw: number, terrain: Ground) => (u: number, d: number): number =>
  terrain((x + u * Math.cos(yaw) + d * Math.sin(yaw)) * AMAH, (z - u * Math.sin(yaw) + d * Math.cos(yaw)) * AMAH) / AMAH;
/** The street climbs in steps of 0.54 amah. */
const streetCourse = (need: number, from: number): number => need <= from ? from : from + Math.ceil((need - from) / 0.54) * 0.54;

/** The street along the lower wall, two amos at a time from north to south, in the frame of Robinson's Arch. */
export function lowerStreetRuns(terrain: Ground): StreetRun[] {
  const { level, low, end, south, north } = GREAT_STREET;
  const ground = groundFrom(HERODIAN_AMOS.robinson, WEST_LOW, terrain);
  const runs: StreetRun[] = [];
  for (let u = north; u < south; u += 2) {
    const heights = [0.2, 8.5 / AMAH, end].map((d) => ground(u + 1, d));
    const need = Math.max(...heights) + 0.85;
    const y = u < -38 ? Math.max(level + Math.ceil((-38 - u) / 4) * 0.54, streetCourse(need, level))
      : u < 46 ? level : Math.max(lerp(level, low, Math.min(1, (u - 44) / 64)), need);
    runs.push({ u0: u, u1: u + 2, y, end: u >= 110 ? 50 : end, gMin: Math.min(...heights), gWest: heights[2]! });
  }
  return runs;
}

/** The street along the upper wall, from Wilson's Arch north to the plaza before Antonia, in the frame of the bend. */
export function upperStreetRuns(terrain: Ground): StreetRun[] {
  const { wilson, end: edge, upperStart, upperEnd, plaza, plazaWidth } = GREAT_STREET;
  const ground = groundFrom(HERODIAN_AMOS.bend, WEST_UP, terrain);
  const runs: StreetRun[] = [];
  for (let u1: number = upperStart; u1 > upperEnd; u1 -= 4) {
    const u0 = Math.max(upperEnd, u1 - 4);
    const end = u0 < plaza ? plazaWidth : edge;
    const heights = [u1, u0].map((u) => [0.25, (0.25 + end) * 0.5, end].map((d) => ground(u, d)));
    const y = Math.max(...heights.map((row) => streetCourse(Math.max(...row) + 0.85, wilson)));
    const gMin = Math.min(...heights.flat()), gWest = Math.min(...heights.map((row) => row[2]!));
    const prev = runs.at(-1);
    if (prev && prev.y === y && prev.end === end) {
      prev.u0 = u0;
      prev.gMin = Math.min(prev.gMin, gMin);
      prev.gWest = Math.min(prev.gWest, gWest);
    } else runs.push({ u0, u1, y, end, gMin, gWest });
  }
  return runs;
}

/**
 * The landing before a gate high in the Western Wall, and the stair that comes down from it northward (-u) along the foot of the
 * wall to the east sidewalk, in amos in the frame of the gate. The builder and the walker both take it from here. The landing lies
 * at the surveyed sill. The stair ends on the sidewalk that lies at its foot.
 */
export function westernGateStair(gate: 'barclay' | 'warren', terrain: Ground) {
  const lower = gate === 'barclay';
  const [origin, at] = [HERODIAN_AMOS[lower ? 'robinson' : 'bend'], HERODIAN_AMOS[gate]];
  const yaw = lower ? WEST_LOW : WEST_UP;
  const along = (at[0] - origin[0]) * Math.cos(yaw) - (at[1] - origin[1]) * Math.sin(yaw);
  const runs = (lower ? lowerStreetRuns : upperStreetRuns)(terrain);
  /** Finished height of the sidewalk at `u`. */
  const sidewalk = (u: number): number => runs.find(({ u0, u1 }) => u + along >= u0 && u + along <= u1)!.y + GREAT_STREET.sidewalk;
  const landing = mountLevels(MOUNT_DECK.sheni)[lower ? 'barclaySill' : 'warrenSill'] / AMAH + 0.04;
  const half = (lower ? 5.06 / 2 : 3) / AMAH + (lower ? 1.25 : 1.15);
  const tread = 0.7;
  let foot = sidewalk(-half), steps = 0;
  for (let i = 0; i < 8; i++) {
    steps = Math.ceil((landing - foot) / 0.42);
    const next = sidewalk(-half - (steps - 1) * tread - 0.2);
    if (next === foot) break;
    foot = next;
  }
  const treads = Array.from({ length: steps - 1 }, (_, i) => (
    { u0: -half - (i + 1) * tread, u1: -half - i * tread, y: lerp(landing, foot, (i + 1) / steps) }));
  return { at, yaw, half, landing, foot, treads, end: treads.at(-1)!.u0, wall: 0.58, inner: 7.05, outer: 8.15, parapet: 2.36 };
}

// ---------------------------------------------------------------------------
// Today's Mount, for `presentDayMount.ts` and for the walker while it stands alone
// ---------------------------------------------------------------------------

const [NORTH, SOUTH, EAST, WEST] = [Math.PI, 0, Math.PI / 2, -Math.PI / 2];

/**
 * The courts of today's Mount. Plans are in metres from Even HaShtiyah and heights in world metres.
 * `excavations` are the two patches south and west of the south-west corner whose paving lies `rise` above the hillside.
 */
export const TODAY_MOUNT = {
  esplanade: MOUNT_DECK.presentDay,
  /** The parapet on the retaining walls: depth inside the wall line, and height. */
  parapet: { depth: 1.7, height: 1.78 },
  court: MOUNT_DECK.presentDay + 3.5,
  plaza: MOUNT_DECK.presentDay - 16.8,
  // The western stair is cut into the raised court.
  raisedCourt: [
    photoOffset(767, 678), photoOffset(1335, 686), photoOffset(1257, 1278), photoOffset(782, 1278),
    photoOffset(771, 1098), photoOffset(842, 1098), photoOffset(842, 1040), photoOffset(770, 1040),
  ],
  prayerCourt: [
    photoOffset(304, 1452), photoOffset(607.2, 1452), photoOffset(609.7, 1670), photoOffset(492, 1660),
    photoOffset(452, 1668), photoOffset(436, 1748), photoOffset(308, 1748),
  ],
  /** The eight stairs up to the raised court. Each runs down and away from it, with a pier between every two bays of its arcade. */
  courtSteps: 10,
  courtStairs: [
    { at: photoOffset(1002, 681), yaw: NORTH, bays: 3, run: 10 },
    { at: photoOffset(1157, 683), yaw: NORTH, bays: 3, run: 10 },
    { at: photoOffset(1002, 1278), yaw: SOUTH, bays: 4, run: 9 },
    { at: photoOffset(1152, 1278), yaw: SOUTH, bays: 3, run: 9 },
    { at: photoOffset(1287, 1048), yaw: EAST, bays: 5, run: 11 },
    { at: photoOffset(842, 1069), yaw: WEST, bays: 4, run: 19 },
    { at: photoOffset(768, 720), yaw: WEST, bays: 3, run: 8 },
    { at: photoOffset(778, 1200), yaw: WEST, bays: 3, run: 8 },
  ],
  excavations: [
    [photoOffset(440, 1957), photoOffset(1636, 1931.5), photoOffset(1590, 2042), photoOffset(440, 2042)],
    [photoOffset(486, 1700), photoOffset(611, 1692), photoOffset(613, 1957), photoOffset(440, 1957)],
  ],
  /** Columns from west to east and rows from north to south of the flat pieces that pave each excavation. */
  excavationGrid: [[60, 5], [7, 14]],
  rise: 1.1,
} as const satisfies {
  raisedCourt: readonly Point2[]; prayerCourt: readonly Point2[]; excavations: readonly (readonly Point2[])[];
  [key: string]: unknown;
};

/** Height of tread `i` of a stair to the raised court, from the top. */
export const courtStairTop = (i: number): number =>
  TODAY_MOUNT.court - ((i + 1) * (TODAY_MOUNT.court - TODAY_MOUNT.esplanade)) / (TODAY_MOUNT.courtSteps + 1);
/** The prayer court falls gently away from the wall. */
export const prayerCourtLevel = (x: number): number => TODAY_MOUNT.plaza - 2.4 * Math.min(1, Math.max(0, (bendOff[0] - x) / 84));

/** Corner `i`, `j` of the paving of excavation `k`. The builder lays the paving on these points, two flat triangles to a cell. */
export function excavationCorner(k: number, i: number, j: number): Point2 {
  const [a, b, c, d] = TODAY_MOUNT.excavations[k]!;
  const [columns, rows] = TODAY_MOUNT.excavationGrid[k]!;
  const [s, t] = [i / columns, j / rows];
  const on = (m: 0 | 1): number => {
    const north = a![m] + (b![m] - a![m]) * s, south = d![m] + (c![m] - d![m]) * s;
    return north + (south - north) * t;
  };
  return [on(0), on(1)];
}

/**
 * The paving of today's excavations as it is drawn: flat triangles between points that lie `rise` above the hillside. The gentle
 * curve of the hillside runs up to 0.7 m above or below them. Offsets from the Mount's own origin, in metres.
 * `away` is the distance to the nearest edge, 0 on the paving, and `height` is that of the paving at that place.
 */
export function todayPaving(x: number, z: number, hillside: (x: number, z: number) => number): { away: number; height: number } {
  let away = Infinity, height = -Infinity;
  const side = (p: Point2, q: Point2, u: number, v: number): number => (q[0] - p[0]) * (v - p[1]) - (q[1] - p[1]) * (u - p[0]);
  TODAY_MOUNT.excavations.forEach((patch, k) => {
    let [u, v, off] = [x, z, 0];
    if (!pointInPolygon(x, z, patch)) {
      off = Infinity;
      for (let i = 0; i < patch.length; i++) {
        const [a, b] = [patch[i]!, patch[(i + 1) % patch.length]!];
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
        const [px, pz] = [a[0] + t * dx, a[1] + t * dz];
        const gap = Math.hypot(x - px, z - pz);
        if (gap < off) [u, v, off] = [px, pz, gap];
      }
    }
    if (off > away) return;
    const [columns, rows] = TODAY_MOUNT.excavationGrid[k]!;
    // The columns stand side by side from west to east, and the rows from north to south.
    let i = 0, j = 0;
    while (i < columns - 1 && side(excavationCorner(k, i + 1, 0), excavationCorner(k, i + 1, rows), u, v) < 0) i++;
    while (j < rows - 1 && side(excavationCorner(k, i, j + 1), excavationCorner(k, i + 1, j + 1), u, v) > 0) j++;
    const [p, r] = [excavationCorner(k, i, j), excavationCorner(k, i + 1, j + 1)];
    const q = side(p, r, u, v) > 0 ? excavationCorner(k, i, j + 1) : excavationCorner(k, i + 1, j);
    const area = side(p, q, r[0], r[1]);
    const [atQ, atR] = [side(r, p, u, v) / area, side(p, q, u, v) / area];
    const y = TODAY_MOUNT.rise + hillside(...p) * (1 - atQ - atR) + hillside(...q) * atQ + hillside(...r) * atR;
    if (off < away || y > height) [away, height] = [off, y];
  });
  return { away, height };
}
