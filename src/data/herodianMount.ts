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
