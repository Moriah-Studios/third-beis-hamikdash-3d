/**
 * Existing Herodian Temple Mount Platform (~488 m × 280 m) seated directly beneath
 * the Third Beis HaMikdash (`bayis_shlishi`), showing how the sacred 500 × 500 amah
 * (240 × 240 m) enclosure of Yechezkel / Rambam fits 1-to-1 inside today's standing
 * Herodian retaining walls, Kotel, Wilson's Arch, Robinson's Arch, and Southern Huldah Steps.
 *
 * Built for zero performance penalty:
 *  - Lazy-loaded on demand (~3 kB gzipped)
 *  - Only 4 merged draw calls across the entire ~488 × 280 m platform, Kotel Plaza,
 *    Southern Steps, Double/Triple Chuldah Gates, Robinson's Arch, Wilson's Bridge,
 *    and golden sacred-boundary inlay
 *  - Aligned 1-to-1 with `HERODIAN_WORLD_METERS` and `presentDayMount.ts`
 *  - Leaves a clean arched conduit on the Eastern Wall for the Yechezkel 47 living stream
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH } from '../data/dimensions';
import {
  HERODIAN_SURVEY,
  HERODIAN_WORLD_METERS,
  pointDist,
  segmentBearing,
  type Point2,
} from '../data/herodianMount';
import { APPROACH_LEVEL, PLATFORM_HALF, terrainHeightAt } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { applyBoxUV, type MaterialLibrary } from '../materials/textures';

export interface ExistingPlatformController {
  readonly group: THREE.Group;
  setVisible(visible: boolean): void;
  dispose(): void;
}

const ESPLANADE_Y = APPROACH_LEVEL; // -1.68 m: exact foot of the Third Temple's 7 outer gate steps!
const FOOTING_Y = HERODIAN_SURVEY.foundationMeters; // -64 m
const WALL_THICK = 3.2;

function toNonIndexedBoxUV(g: THREE.BufferGeometry, tile: number | [number, number]): THREE.BufferGeometry {
  const raw = g.index ? g.toNonIndexed() : g;
  if (raw !== g) g.dispose();
  return applyBoxUV(raw, tile);
}

function mergeAndDispose(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  return merged;
}

function cloneNoPointLights(src: THREE.MeshStandardMaterial, name: string): THREE.MeshStandardMaterial {
  const m = src.clone();
  m.name = name;
  m.onBeforeCompile = src.onBeforeCompile;
  m.customProgramCacheKey = src.customProgramCacheKey;
  m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
  return m;
}

/** Build a vertical polygon prism from `yBot` to `yTop` in world XZ coordinates, with optional holes. */
function extrudePolygonXZ(
  pts: readonly Point2[],
  yBot: number,
  yTop: number,
  holes: readonly (readonly Point2[])[] = [],
): THREE.BufferGeometry {
  // THREE.Shape lives in XY; rotateX(-PI/2) maps (x, y) -> (x, 0, -y), so negate Z.
  const shape = new THREE.Shape();
  shape.moveTo(pts[0]![0], -pts[0]![1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i]![0], -pts[i]![1]);
  shape.closePath();
  for (const h of holes) {
    const path = new THREE.Path();
    path.moveTo(h[0]![0], -h[0]![1]);
    for (let i = 1; i < h.length; i++) path.lineTo(h[i]![0], -h[i]![1]);
    path.closePath();
    shape.holes.push(path);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: yTop - yBot, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, yBot, 0);
  return toNonIndexedBoxUV(g, [7.2, 7.2]);
}

/** Extrude a 2D (u, y) cross-section along segment `a -> b` from `c0` to `c1` (offset laterally by `uOffset`). */
function addSegmentExtrusion(
  target: THREE.BufferGeometry[],
  a: Point2,
  b: Point2,
  shape: THREE.Shape,
  uOffset: number,
  c0: number,
  c1: number,
  tile: number | [number, number] = [6.0, 6.0],
): void {
  const depth = c1 - c0;
  if (depth <= 0.02) return;
  const yaw = segmentBearing(a, b);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 })
    .translate(uOffset, 0, c0)
    .rotateY(yaw)
    .translate(a[0], 0, a[1]);
  target.push(toNonIndexedBoxUV(g, tile));
}

function vaultArchShape(hw: number, ow: number, yBot: number, spring: number, rise: number, topY: number, segs = 12): THREE.Shape {
  const sh = new THREE.Shape().moveTo(-ow, yBot).lineTo(-hw, yBot).lineTo(-hw, spring);
  for (let i = 1; i <= segs; i++) {
    const ang = Math.PI * (1 - i / segs);
    sh.lineTo(Math.cos(ang) * hw, spring + Math.sin(ang) * rise);
  }
  return sh.lineTo(hw, yBot).lineTo(ow, yBot).lineTo(ow, topY).lineTo(-ow, topY).closePath();
}

function vaultRibShape(hw: number, spring: number, rise: number, thick = 0.34, segs = 12): THREE.Shape {
  const sh = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const ang = Math.PI * (1 - i / segs);
    const px = Math.cos(ang) * (hw + 0.08);
    const py = spring + Math.sin(ang) * (rise + 0.08);
    if (i === 0) sh.moveTo(px, py);
    else sh.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const ang = Math.PI * (1 - i / segs);
    sh.lineTo(Math.cos(ang) * (hw - thick), spring + Math.sin(ang) * (rise - thick));
  }
  return sh.closePath();
}

/** Helper to push a box aligned along segment `a -> b` with local u ∈ [u0, u1], y ∈ [y0, y1], cross ∈ [c0, c1]. */
function addSegmentBox(
  target: THREE.BufferGeometry[],
  a: Point2,
  b: Point2,
  u0: number,
  u1: number,
  y0: number,
  y1: number,
  c0: number,
  c1: number,
  tile: number | [number, number] = [7.2, 7.2],
): void {
  const lu = Math.abs(u1 - u0);
  const ly = Math.abs(y1 - y0);
  const lc = Math.abs(c1 - c0);
  if (lu <= 0.02 || ly <= 0.02 || lc <= 0.02) return;
  const yaw = segmentBearing(a, b);
  const ux = Math.cos(yaw), uz = -Math.sin(yaw);
  const nx = Math.sin(yaw), nz = Math.cos(yaw); // right-hand perpendicular
  const um = (u0 + u1) * 0.5;
  const cm = (c0 + c1) * 0.5;
  const wx = a[0] + ux * um + nx * cm;
  const wz = a[1] + uz * um + nz * cm;
  const g = new THREE.BoxGeometry(lu, ly, lc).rotateY(yaw).translate(wx, (y0 + y1) * 0.5, wz);
  target.push(toNonIndexedBoxUV(g, tile));
}

export function buildExistingPlatform(materials: MaterialLibrary): ExistingPlatformController {
  const group = new THREE.Group();
  group.name = 'bayis-shlishi-existing-platform';
  const owned: Array<{ dispose(): void }> = [];
  const own = <T extends { dispose(): void }>(item: T): T => { owned.push(item); return item; };

  const { nw, ne, se, sw, bend, perimeter, doubleGate, tripleGate, wilson, robinson } = HERODIAN_WORLD_METERS;
  const stoneParts: THREE.BufferGeometry[] = [];
  const paveParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];
  const sconceParts: THREE.BufferGeometry[] = [];

  // Project a point onto segment a -> b
  const proj = (a: Point2, b: Point2, p: Point2): number => {
    const yaw = segmentBearing(a, b);
    return (p[0] - a[0]) * Math.cos(yaw) - (p[1] - a[1]) * Math.sin(yaw);
  };
  const slideAlong = (from: Point2, toward: Point2, dist: number): Point2 => {
    const len = pointDist(from, toward) || 1;
    return [from[0] + ((toward[0] - from[0]) / len) * dist, from[1] + ((toward[1] - from[1]) / len) * dist];
  };

  // Shared Double & Triple Chuldah Gate coordinates along `sw -> se` (+c is SOUTH/outward, -c is NORTH/inward)
  const southYaw = segmentBearing(sw, se);
  const cosS = Math.cos(southYaw);
  const sinS = Math.sin(southYaw);
  const southLen = pointDist(sw, se);
  const gateBotY = -20.5;
  const gateTopY = -12.5;
  const doubleHalfClear = 2.2 + 1.55; // 3.75 m (matches outer edges of 2 portal arches)
  const tripleHalfClear = 4.4 + 1.55; // 5.95 m (matches outer edges of 3 portal arches)
  const exitHolePoly = (gate: Point2, halfW: number): readonly Point2[] => {
    const pt = (uOff: number, cVal: number): Point2 => [
      gate[0] + uOff * cosS + cVal * sinS,
      gate[1] - uOff * sinS + cVal * cosS,
    ];
    return [pt(-halfW, -68.0), pt(halfW, -68.0), pt(halfW, -88.0), pt(-halfW, -88.0)];
  };
  const exitHoles = [exitHolePoly(doubleGate, doubleHalfClear), exitHolePoly(tripleGate, tripleHalfClear)];

  // 1. Massive Herodian Retaining Wall Plinth (~488 × 280 m) down to -64 m, recessing the southern 96 m
  //    subterranean gallery behind Double & Triple Chuldah Gates so vaulted tunnels run continuously inside!
  const seIn = slideAlong(se, ne, 96);
  const swIn = slideAlong(sw, bend, 96);
  stoneParts.push(extrudePolygonXZ([nw, ne, seIn, swIn, bend], FOOTING_Y, ESPLANADE_Y - 1.2));
  // East & West retaining wall skirts closing the recessed 96 m southern gallery cleanly (+c is INWARD)
  addSegmentBox(stoneParts, seIn, se, -0.1, pointDist(seIn, se) + 0.1, FOOTING_Y, ESPLANADE_Y - 0.04, 0, WALL_THICK);
  addSegmentBox(stoneParts, sw, swIn, -0.1, pointDist(sw, swIn) + 0.1, FOOTING_Y, ESPLANADE_Y - 0.04, 0, WALL_THICK);
  // Southern retaining wall (`sw -> se`, -c is INWARD) with genuine open apertures at Double & Triple Gates
  const southApertures = [
    { a: proj(sw, se, doubleGate) - doubleHalfClear, b: proj(sw, se, doubleGate) + doubleHalfClear },
    { a: proj(sw, se, tripleGate) - tripleHalfClear, b: proj(sw, se, tripleGate) + tripleHalfClear },
  ].sort((p, q) => p.a - q.a);
  let su = 0;
  for (const ap of southApertures) {
    if (ap.a > su + 0.05) {
      addSegmentBox(stoneParts, sw, se, su, ap.a, FOOTING_Y, ESPLANADE_Y - 0.04, -WALL_THICK, 0);
    }
    addSegmentBox(stoneParts, sw, se, ap.a, ap.b, FOOTING_Y, gateBotY, -WALL_THICK, 0);
    addSegmentBox(stoneParts, sw, se, ap.a, ap.b, gateTopY, ESPLANADE_Y - 0.04, -WALL_THICK, 0);
    su = ap.b;
  }
  if (su < southLen - 0.05) {
    addSegmentBox(stoneParts, sw, se, su, southLen, FOOTING_Y, ESPLANADE_Y - 0.04, -WALL_THICK, 0);
  }
  // Upper structural esplanade slab (-2.88 m..-1.72 m) with open stairwell cutouts matching `exitHoles`
  stoneParts.push(extrudePolygonXZ(perimeter, ESPLANADE_Y - 1.2, ESPLANADE_Y - 0.04, exitHoles));

  // 2. Paved Herodian Esplanade Deck (top of the existing platform at y = APPROACH_LEVEL = -1.68 m) with exit cutouts
  const deckShape = new THREE.Shape();
  deckShape.moveTo(perimeter[0]![0], -perimeter[0]![1]);
  for (let i = 1; i < perimeter.length; i++) deckShape.lineTo(perimeter[i]![0], -perimeter[i]![1]);
  deckShape.closePath();
  for (const h of exitHoles) {
    const hole = new THREE.Path();
    hole.moveTo(h[0]![0], -h[0]![1]);
    for (let i = 1; i < h.length; i++) hole.lineTo(h[i]![0], -h[i]![1]);
    hole.closePath();
    deckShape.holes.push(hole);
  }
  const deckGeo = new THREE.ShapeGeometry(deckShape).rotateX(-Math.PI / 2).translate(0, ESPLANADE_Y, 0);
  paveParts.push(toNonIndexedBoxUV(deckGeo, 4.8));

  // 3. Raised 500 × 500 Amah Sacred Platform Riser (240 × 240 m rising from -1.68 m to -0.02 m)
  //    Seats the Third Beis HaMikdash's outer wall cleanly 3.5 amos above the surrounding Herodian forecourts!
  const riser = new THREE.BoxGeometry(PLATFORM_HALF * 2, -ESPLANADE_Y - 0.02, PLATFORM_HALF * 2)
    .translate(0, ESPLANADE_Y * 0.5 - 0.01, 0);
  stoneParts.push(toNonIndexedBoxUV(riser, [6, 6]));
  const sacredDeck = new THREE.PlaneGeometry(PLATFORM_HALF * 2, PLATFORM_HALF * 2)
    .rotateX(-Math.PI / 2)
    .translate(0, -0.02, 0);
  paveParts.push(toNonIndexedBoxUV(sacredDeck, 4.8));

  // 4. Perimeter Parapet & Battlement Coping along all 5 existing Herodian walls (with openings at Wilson's Arch, Robinson's Arch, and the Yechezkel 47 East Stream!)
  const addParapetWall = (a: Point2, b: Point2, gaps: readonly [number, number][] = []): void => {
    const len = pointDist(a, b);
    const sorted = [...gaps].sort((p, q) => p[0] - q[0]);
    let cursor = 0;
    const emit = (u0: number, u1: number): void => {
      if (u1 - u0 <= 0.4) return;
      // Clockwise perimeter: +c is strictly INWARD, -c is OUTWARD. Seat parapet flush with outer wall face (c = 0..1.35 m).
      addSegmentBox(stoneParts, a, b, u0, u1, ESPLANADE_Y, ESPLANADE_Y + 1.35, 0, WALL_THICK * 0.42);
      addSegmentBox(stoneParts, a, b, u0, u1, ESPLANADE_Y + 1.35, ESPLANADE_Y + 1.62, -0.14, WALL_THICK * 0.48);
    };
    for (const [g0, g1] of sorted) {
      emit(cursor, Math.max(cursor, g0));
      cursor = Math.max(cursor, g1);
    }
    emit(cursor, len);
  };

  const uWilson = proj(sw, bend, wilson);
  const uWilsonUp = proj(bend, nw, wilson);
  const uRobinson = proj(sw, bend, robinson);
  const { shushan } = HERODIAN_WORLD_METERS;
  const uEastGate = proj(ne, se, shushan); // Axial Third Temple East Gate & Parah Adumah bridgehead (z = 0)
  const uStream = proj(ne, se, [shushan[0] - 0.19, 10.26 * AMAH]); // Yechezkel 47 living stream sluice south of bridge (z ≈ +10.3 amos)

  addParapetWall(nw, ne);
  addParapetWall(ne, se, [[uEastGate - 3.1, uEastGate + 3.1], [uStream - 1.25, uStream + 1.25]]);
  addParapetWall(se, sw);
  addParapetWall(sw, bend, [[uRobinson - 6.5, uRobinson + 6.5], [uWilson - 7.5, uWilson + 7.5]]);
  addParapetWall(bend, nw, [[0, uWilsonUp + 7.5]]);

  // 5. Excavated Kotel Prayer Plaza along the Western Wall (OUTWARD WEST = -c, between Robinson's Arch and Wilson's Arch, y = -13.2 m)
  const kotelPlazaY = -13.2;
  // Solid masonry terrace foundation beneath the entire Kotel Plaza so it never floats above the Tyropoeon slope
  addSegmentBox(stoneParts, sw, bend, uRobinson + 14, uWilson - 10, FOOTING_Y + 18, kotelPlazaY - 0.15, -46.5, -0.1, [7.2, 7.2]);
  addSegmentBox(paveParts, sw, bend, uRobinson + 14, uWilson - 10, kotelPlazaY - 0.15, kotelPlazaY, -46.2, -0.1, 3.6);
  // Retaining parapet wall bordering the west and south edges of the Kotel Plaza
  addSegmentBox(stoneParts, sw, bend, uRobinson + 14, uWilson - 10, kotelPlazaY, kotelPlazaY + 1.15, -47.4, -45.8);
  addSegmentBox(stoneParts, sw, bend, uRobinson + 14, uRobinson + 15.2, kotelPlazaY, kotelPlazaY + 1.15, -47.4, -0.1);
  // Broad ceremonial steps connecting the Kotel Plaza flush up to a top landing meeting Wilson's Bridge (c = -14.0..0)
  const kotelSteps = 18;
  const kotelStartU = uWilson - 24;
  const kotelTopU = uWilson - 10;
  for (let i = 0; i < kotelSteps; i++) {
    const t0 = i / kotelSteps;
    const t1 = (i + 1) / kotelSteps;
    const su0 = kotelStartU + t0 * (kotelTopU - kotelStartU);
    const su1 = kotelStartU + t1 * (kotelTopU - kotelStartU) + 0.08;
    const sy = kotelPlazaY + t1 * (ESPLANADE_Y - kotelPlazaY);
    addSegmentBox(stoneParts, sw, bend, su0, su1, kotelPlazaY - 1, sy, -14.0, -0.1, 4.8);
    // Stepped west cheek parapet flanking the Kotel stairs
    addSegmentBox(stoneParts, sw, bend, su0, su1, kotelPlazaY - 1, sy + 1.15, -14.85, -14.0, 4.8);
  }
  // Flush upper stone landing joining the Kotel staircase smoothly into the south side of Wilson's Bridge
  addSegmentBox(stoneParts, sw, bend, kotelTopU, uWilson - 6.0, kotelPlazaY - 1, ESPLANADE_Y - 0.12, -14.0, 0.2, 4.8);
  addSegmentBox(paveParts, sw, bend, kotelTopU, uWilson - 6.0, ESPLANADE_Y - 0.12, ESPLANADE_Y, -14.0, 0.2, 3.6);
  addSegmentBox(stoneParts, sw, bend, kotelTopU, uWilson - 6.0, ESPLANADE_Y, ESPLANADE_Y + 1.15, -14.85, -14.0, 4.8);

  // 6. Existing Wilson's Arch / Great Western Viaduct (connecting Upper City directly onto the existing platform)
  const bridgeStartX = wilson[0] + 0.8;
  const bridgeEndX = -415;
  const bridgeZ = wilson[1];
  const bridgeHalfW = 6.2;
  const bridgeDeckY = ESPLANADE_Y;
  // Road deck + parapets (with a clean 12.8 m opening on the south parapet where the Kotel stairs landing joins!)
  stoneParts.push(toNonIndexedBoxUV(
    new THREE.BoxGeometry(bridgeStartX - bridgeEndX, 1.3, bridgeHalfW * 2 + 1.6)
      .translate((bridgeStartX + bridgeEndX) * 0.5, bridgeDeckY - 0.65, bridgeZ),
    [6, 6],
  ));
  const addBridgeParapet = (x0: number, x1: number, s: -1 | 1): void => {
    if (x1 - x0 <= 0.2) return;
    stoneParts.push(toNonIndexedBoxUV(
      new THREE.BoxGeometry(x1 - x0, 1.15, 0.75)
        .translate((x0 + x1) * 0.5, bridgeDeckY + 0.575, bridgeZ + s * (bridgeHalfW + 0.4)),
      [6, 6],
    ));
  };
  addBridgeParapet(bridgeEndX, bridgeStartX, -1);
  addBridgeParapet(bridgeEndX, wilson[0] - 14.0, 1);
  addBridgeParapet(wilson[0] - 1.2, bridgeStartX, 1);
  // 11 vaulted masonry arches spanning the Tyropoeon Valley
  const spans = 11;
  const bayLen = (bridgeStartX - bridgeEndX) / spans;
  const archR = Math.min(bayLen * 0.36, 7.6);
  for (let i = 0; i < spans; i++) {
    const mx = bridgeStartX - (i + 0.5) * bayLen;
    const bot = Math.min(bridgeDeckY - 6, terrainHeightAt(mx, bridgeZ) - 5);
    const spring = bridgeDeckY - 1.3 - archR - 0.9;
    const sh = new THREE.Shape();
    const hb = bayLen * 0.5 + 0.04;
    sh.moveTo(-hb, bot);
    if (spring > bot + 0.5) {
      sh.lineTo(-archR, bot);
      sh.lineTo(-archR, spring);
      sh.absarc(0, spring, archR, Math.PI, 0, true);
      sh.lineTo(archR, bot);
    }
    sh.lineTo(hb, bot);
    sh.lineTo(hb, bridgeDeckY - 1.2);
    sh.lineTo(-hb, bridgeDeckY - 1.2);
    sh.closePath();
    const arch = new THREE.ExtrudeGeometry(sh, { depth: bridgeHalfW * 2 + 1.4, bevelEnabled: false, curveSegments: 8 });
    arch.translate(mx, 0, bridgeZ - (bridgeHalfW + 0.7));
    stoneParts.push(toNonIndexedBoxUV(arch, [7.2, 7.2]));
  }

  // 7. Robinson's Arch Monumental Southwestern Arch & Stairway (OUTWARD WEST = -c, aligned with HERODIAN_WORLD_METERS.robinson)
  const robLandY = ESPLANADE_Y - 0.08;
  const robBotY = Math.min(-24, terrainHeightAt(robinson[0] - 16, robinson[1] + 34) - 2);
  // Genuine vaulted Robinson's Arch spanning west across the Tyropoeon street (c = -10.5..+0.4, open street underneath!)
  {
    const archC0 = -10.6;
    const archC1 = 0.5;
    const archMidC = (archC0 + archC1) * 0.5;
    const rArch = 4.4;
    const springY = robLandY - 1.2 - rArch;
    const sh = new THREE.Shape();
    sh.moveTo(archC0, robBotY - 6);
    sh.lineTo(archMidC - rArch, robBotY - 6);
    sh.lineTo(archMidC - rArch, springY);
    sh.absarc(archMidC, springY, rArch, Math.PI, 0, true);
    sh.lineTo(archMidC + rArch, robBotY - 6);
    sh.lineTo(archC1, robBotY - 6);
    sh.lineTo(archC1, robLandY - 0.12);
    sh.lineTo(archC0, robLandY - 0.12);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 14, bevelEnabled: false, curveSegments: 10 })
      .rotateY(-Math.PI / 2)
      .translate(uRobinson + 7, 0, 0)
      .rotateY(segmentBearing(sw, bend))
      .translate(sw[0], 0, sw[1]);
    stoneParts.push(toNonIndexedBoxUV(g, [7.2, 7.2]));
  }
  // Monumental western landing pier supporting Robinson's Arch & top of the southern staircase (c = -17.0..-10.5)
  addSegmentBox(stoneParts, sw, bend, uRobinson - 7, uRobinson + 7, robBotY - 6, robLandY - 0.12, -17.0, -10.4);
  // Flush stone roadway pavement across the arch and western pier landing
  addSegmentBox(paveParts, sw, bend, uRobinson - 7, uRobinson + 7, robLandY - 0.12, robLandY, -17.0, 0.5, 3.6);
  // Landing parapets on the north, west, and south-over-arch edges (leaving the southern staircase mouth c = -16.2..-11.2 open)
  addSegmentBox(stoneParts, sw, bend, uRobinson + 6.2, uRobinson + 7.0, robLandY, robLandY + 1.15, -17.0, 0.4);
  addSegmentBox(stoneParts, sw, bend, uRobinson - 7.0, uRobinson + 7.0, robLandY, robLandY + 1.15, -17.0, -16.2);
  addSegmentBox(stoneParts, sw, bend, uRobinson - 7.0, uRobinson - 6.2, robLandY, robLandY + 1.15, -10.5, 0.4);
  // Monumental stepped flight descending southward from the western pier (clear of the open Tyropoeon street beneath the arch)
  const robSteps = 26;
  const robRun = 32;
  for (let i = 0; i < robSteps; i++) {
    const t0 = i / robSteps, t1 = (i + 1) / robSteps;
    const sy = robLandY - t1 * (robLandY - robBotY);
    const su0 = uRobinson - 7 - t1 * robRun;
    const su1 = uRobinson - 7 - t0 * robRun + 0.1;
    addSegmentBox(stoneParts, sw, bend, su0, su1, robBotY - 6, sy, -16.4, -11.1, 4.8);
    // Stepped cheek parapets following the stair slope on both flanks
    addSegmentBox(stoneParts, sw, bend, su0, su1, robBotY - 6, sy + 1.1, -17.0, -16.2, 4.8);
    addSegmentBox(stoneParts, sw, bend, su0, su1, robBotY - 6, sy + 1.1, -11.3, -10.5, 4.8);
  }

  // 8. Existing Double & Triple Sha'arei Chuldah + Monumental Southern Steps + Continuous Navigable Vaulted Tunnels!
  const tunnelFloorY = (c: number): number => {
    const cn = Math.max(0, -c);
    if (cn <= 68.0) return gateBotY + (cn / 68.0) * (-8.6 - gateBotY);
    return -8.6 + (Math.min(20.0, cn - 68.0) / 20.0) * (ESPLANADE_Y - -8.6);
  };

  const addChuldahEntrance = (gate: Point2, bays: number, stairWidth: number): void => {
    const u = proj(sw, se, gate);
    const baySpan = 4.4;
    const gateW = bays * baySpan;
    const halfClear = (bays - 1) * (baySpan * 0.5) + 1.55;
    const wallT = 1.15;
    const outerHalf = halfClear + wallT;

    // Open arched stone portal piers, lintels & cornices (zero opaque blocking slabs!)
    for (let b = 0; b < bays; b++) {
      const bu = u - gateW * 0.5 + (b + 0.5) * baySpan;
      // Flanking carved limestone jamb piers + stepped architrave lintel & cornice
      addSegmentBox(stoneParts, sw, se, bu - baySpan * 0.5, bu - 1.55, gateBotY, gateTopY + 0.2, -WALL_THICK, 0.72, 4);
      addSegmentBox(stoneParts, sw, se, bu + 1.55, bu + baySpan * 0.5, gateBotY, gateTopY + 0.2, -WALL_THICK, 0.72, 4);
      addSegmentBox(stoneParts, sw, se, bu - 2.0, bu + 2.0, gateTopY - 0.1, gateTopY + 1.05, -0.35, 0.85, 4);
      addSegmentBox(stoneParts, sw, se, bu - 2.15, bu + 2.15, gateTopY + 1.05, gateTopY + 1.55, -0.25, 1.08, 4);
    }
    // Flush stone threshold floor bridging Southern Steps landing cleanly through the open gate bays
    addSegmentBox(stoneParts, sw, se, u - halfClear - 0.3, u + halfClear + 0.3, gateBotY - 1.4, gateBotY - 0.06, -WALL_THICK - 0.1, 0.25, 4.8);
    addSegmentBox(paveParts, sw, se, u - halfClear - 0.2, u + halfClear + 0.2, gateBotY - 0.06, gateBotY + 0.02, -WALL_THICK - 0.1, 0.25, 3.6);

    // Broad paved landing terrace flush in front of the gate bays before the steps descend
    const landC = 3.2;
    const startC = landC;
    const runC = 26;
    const footY = Math.min(gateBotY - 11.5, terrainHeightAt(gate[0], gate[1] + startC + runC) - 2);
    addSegmentBox(stoneParts, sw, se, u - stairWidth * 0.5, u + stairWidth * 0.5, footY - 6, gateBotY - 0.08, 0.1, landC + 0.12, 4.8);
    addSegmentBox(paveParts, sw, se, u - stairWidth * 0.5, u + stairWidth * 0.5, gateBotY - 0.08, gateBotY + 0.02, 0.15, landC + 0.08, 3.6);
    // Landing cheek parapets
    for (const s of [-1, 1] as const) {
      const cx0 = u + s * (stairWidth * 0.5 + 0.6) - 0.65;
      const cx1 = cx0 + 1.3;
      addSegmentBox(stoneParts, sw, se, cx0, cx1, footY - 6, gateBotY + 1.05, 0.1, landC + 0.12);
    }
    // Monumental alternating broad/narrow Southern Pilgrim Steps descending into the Ophel plaza
    const steps = 24;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps;
      const sy = gateBotY - t0 * (gateBotY - footY);
      const c0 = startC + t0 * runC;
      const c1 = startC + t1 * runC + 0.15;
      addSegmentBox(stoneParts, sw, se, u - stairWidth * 0.5, u + stairWidth * 0.5, footY - 6, sy, c0, c1, 4.8);
      for (const s of [-1, 1] as const) {
        const cx0 = u + s * (stairWidth * 0.5 + 0.6) - 0.65;
        const cx1 = cx0 + 1.3;
        addSegmentBox(stoneParts, sw, se, cx0, cx1, footY - 6, sy + 1.05, c0, c1);
      }
    }

    // Continuous receding barrel-vaulted subterranean passage from southern wall (c = -3.2) to northern shaft (c = -68.0)
    const segCount = 12;
    const segLen = (68.0 - WALL_THICK) / segCount; // 5.4 m per vaulted bay
    const vaultRise = 1.95;
    for (let seg = 0; seg < segCount; seg++) {
      const cFront = -WALL_THICK - seg * segLen;
      const cBack = cFront - segLen;
      const y0 = tunnelFloorY(cFront);
      const y1 = tunnelFloorY(cBack);
      const spring = y1 + 3.25;
      const topY = seg < segCount - 1 ? Math.min(ESPLANADE_Y - 1.22, y1 + 7.2) : ESPLANADE_Y - 1.22;
      addSegmentExtrusion(stoneParts, sw, se, vaultArchShape(halfClear, outerHalf, y0 - 1.6, spring, vaultRise, topY, 12), u, cBack - 0.05, cFront + 0.05, [6, 6]);
      // Transverse stone vault rib at each bay junction
      addSegmentExtrusion(stoneParts, sw, se, vaultRibShape(halfClear, spring, vaultRise, 0.34, 12), u, cBack - 0.03, cBack + 0.36, [4, 4]);
      // Warm emissive wall sconces along both ashlar side walls (zero dynamic PointLights)
      const cMid = (cFront + cBack) * 0.5;
      const yLamp = tunnelFloorY(cMid) + 2.3;
      for (const s of [-1, 1] as const) {
        const wallU = u + s * halfClear;
        const inward = -s;
        const corb0 = Math.min(wallU, wallU + inward * 0.28);
        const corb1 = Math.max(wallU, wallU + inward * 0.28);
        addSegmentBox(stoneParts, sw, se, corb0, corb1, yLamp - 0.26, yLamp - 0.06, cMid - 0.24, cMid + 0.24, 3);
        const glow0 = Math.min(wallU + inward * 0.03, wallU + inward * 0.22);
        const glow1 = Math.max(wallU + inward * 0.03, wallU + inward * 0.22);
        addSegmentBox(sconceParts, sw, se, glow0, glow1, yLamp - 0.04, yLamp + 0.36, cMid - 0.16, cMid + 0.16, 1);
      }
    }

    // Continuous 112-step limestone staircase climbing from c = -3.2 (gateBotY) all the way up to c = -88.0 (ESPLANADE_Y)
    const totalSteps = 112;
    const totalRun = 88.0 - WALL_THICK;
    const stepTread = totalRun / totalSteps;
    for (let st = 0; st < totalSteps; st++) {
      const sc1 = -WALL_THICK - st * stepTread + 0.06;
      const sc0 = -WALL_THICK - (st + 1) * stepTread;
      const sy = tunnelFloorY(sc0);
      addSegmentBox(stoneParts, sw, se, u - halfClear - 0.12, u + halfClear + 0.12, sy - 1.5, sy - 0.06, sc0, sc1, 4.8);
      addSegmentBox(paveParts, sw, se, u - halfClear - 0.08, u + halfClear + 0.08, sy - 0.06, sy, sc0, sc1, 3.6);
    }

    // Northern Exit Stairwell & Open Stone Hood emerging onto the Herodian Esplanade (c = -88.0..-68.0)
    const shaftFloorY = tunnelFloorY(-68.0);
    // Continuous subterranean shaft side walls beneath the open exit hole
    for (const s of [-1, 1] as const) {
      const px0 = s < 0 ? u - outerHalf : u + halfClear;
      const px1 = s < 0 ? u - halfClear : u + outerHalf;
      addSegmentBox(stoneParts, sw, se, px0, px1, shaftFloorY - 1.6, ESPLANADE_Y + 0.04, -88.1, -67.9, 4.8);
      // Full-height hood flanks on south half (-77.2..-68.0) + low balustrades flanking open ascending stairs (-88.2..-77.2)
      addSegmentBox(stoneParts, sw, se, px0, px1, ESPLANADE_Y, ESPLANADE_Y + 2.9, -77.2, -67.9, 4.8);
      addSegmentBox(stoneParts, sw, se, px0, px1, ESPLANADE_Y, ESPLANADE_Y + 1.05, -88.2, -77.2, 4.8);
    }
    // Covered vaulted limestone hood roof on the south half (c = -77.2..-68.0) — wide open northward at c = -77.2!
    addSegmentBox(stoneParts, sw, se, u - outerHalf - 0.2, u + outerHalf + 0.2, ESPLANADE_Y + 2.75, ESPLANADE_Y + 3.55, -77.3, -67.8, 4.8);
    // South gable back wall of hood strictly ABOVE the esplanade structural slab underside (ESPLANADE_Y - 1.2) — OPEN below into tunnel!
    addSegmentBox(stoneParts, sw, se, u - outerHalf, u + outerHalf, ESPLANADE_Y - 1.22, ESPLANADE_Y + 2.9, -68.15, -66.9, 4.8);
  };
  addChuldahEntrance(doubleGate, 2, 56);
  addChuldahEntrance(tripleGate, 3, 28);

  // 9. Golden Sacred Boundary Inlay Framing the 500 × 500 Amah Third Temple Square Inside Today's Platform
  const bandW = 1.1;
  const bandH = 0.08;
  const outerR = PLATFORM_HALF + 0.9;
  for (const s of [-1, 1] as const) {
    accentParts.push(toNonIndexedBoxUV(
      new THREE.BoxGeometry(outerR * 2 + bandW, bandH, bandW).translate(0, ESPLANADE_Y + 0.05, s * outerR),
      2,
    ));
    accentParts.push(toNonIndexedBoxUV(
      new THREE.BoxGeometry(bandW, bandH, outerR * 2 - bandW).translate(s * outerR, ESPLANADE_Y + 0.05, 0),
      2,
    ));
  }

  // Finalize into 4 clean merged draw calls (zero shadow-map overhead; crisp Herodian stone & pavement).
  const stoneMat = own(cloneNoPointLights(materials.jerusalemLimestone, 'existing-platform-stone'));

  const stoneMesh = new THREE.Mesh(own(mergeAndDispose(stoneParts)), stoneMat);
  stoneMesh.name = 'existing-herodian-walls';
  stoneMesh.castShadow = false;
  stoneMesh.receiveShadow = true;
  tagSource(stoneMesh, 'herodian_retaining_enclosure');
  group.add(stoneMesh);

  const paveMat = own(cloneNoPointLights(materials.courtyardPavement, 'existing-platform-pavement'));

  const paveMesh = new THREE.Mesh(own(mergeAndDispose(paveParts)), paveMat);
  paveMesh.name = 'existing-herodian-esplanade';
  paveMesh.castShadow = false;
  paveMesh.receiveShadow = true;
  tagSource(paveMesh, 'herodian_retaining_enclosure');
  group.add(paveMesh);

  const accentMat = own(new THREE.MeshStandardMaterial({
    name: 'existing-sacred-boundary',
    color: 0xd8a848,
    roughness: 0.35,
    metalness: 0.72,
    emissive: 0x3a2608,
    emissiveIntensity: 0.35,
  }));
  accentMat.defines = { ...accentMat.defines, TB_NO_POINT_LIGHTS: '' };

  const accentMesh = new THREE.Mesh(own(mergeAndDispose(accentParts)), accentMat);
  accentMesh.name = 'existing-sacred-500-boundary';
  accentMesh.castShadow = false;
  accentMesh.receiveShadow = false;
  tagSource(accentMesh, 'har_habayis');
  group.add(accentMesh);

  const sconceMat = own(new THREE.MeshStandardMaterial({
    name: 'existing-chuldah-sconce-glow',
    color: 0xffe0a8,
    emissive: 0xffaa44,
    emissiveIntensity: 1.85,
    roughness: 0.4,
    metalness: 0,
  }));
  sconceMat.defines = { ...sconceMat.defines, TB_NO_POINT_LIGHTS: '' };

  const sconceMesh = new THREE.Mesh(own(mergeAndDispose(sconceParts)), sconceMat);
  sconceMesh.name = 'existing-chuldah-sconces';
  sconceMesh.castShadow = false;
  sconceMesh.receiveShadow = false;
  tagSource(sconceMesh, 'herodian_retaining_enclosure');
  group.add(sconceMesh);

  group.visible = false;

  return {
    group,
    setVisible(visible: boolean) {
      group.visible = visible;
    },
    dispose() {
      group.removeFromParent();
      for (const item of owned) item.dispose();
    },
  };
}
