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
import {
  HERODIAN_SURVEY,
  HERODIAN_WORLD_METERS,
  lerpPoint,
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

/** Build a vertical polygon prism from `yBot` to `yTop` in world XZ coordinates. */
function extrudePolygonXZ(pts: readonly Point2[], yBot: number, yTop: number): THREE.BufferGeometry {
  // THREE.Shape lives in XY; rotateX(-PI/2) maps (x, y) -> (x, 0, -y), so negate Z.
  const shape = new THREE.Shape();
  shape.moveTo(pts[0]![0], -pts[0]![1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i]![0], -pts[i]![1]);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: yTop - yBot, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, yBot, 0);
  return toNonIndexedBoxUV(g, [7.2, 7.2]);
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
  const darkParts: THREE.BufferGeometry[] = [];

  // 1. Massive Herodian Retaining Wall Plinth (~488 × 280 m) from -64 m up to esplanade (-1.68 m)
  stoneParts.push(extrudePolygonXZ(perimeter, FOOTING_Y, ESPLANADE_Y - 0.04));

  // 2. Paved Herodian Esplanade Deck (top of the existing platform at y = APPROACH_LEVEL = -1.68 m)
  const deckShape = new THREE.Shape();
  deckShape.moveTo(perimeter[0]![0], -perimeter[0]![1]);
  for (let i = 1; i < perimeter.length; i++) deckShape.lineTo(perimeter[i]![0], -perimeter[i]![1]);
  deckShape.closePath();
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

  // Project a point onto segment a -> b
  const proj = (a: Point2, b: Point2, p: Point2): number => {
    const yaw = segmentBearing(a, b);
    return (p[0] - a[0]) * Math.cos(yaw) - (p[1] - a[1]) * Math.sin(yaw);
  };

  const uWilson = proj(sw, bend, wilson);
  const uRobinson = proj(sw, bend, robinson);
  const uStream = proj(ne, se, [128, 11.2]); // Yechezkel 47 living stream exit on east wall

  addParapetWall(nw, ne);
  addParapetWall(ne, se, [[uStream - 4.2, uStream + 4.2]]);
  addParapetWall(se, sw);
  addParapetWall(sw, bend, [[uRobinson - 6.5, uRobinson + 6.5], [uWilson - 7.5, uWilson + 7.5]]);
  addParapetWall(bend, nw);

  // 5. Excavated Kotel Prayer Plaza along the Western Wall (OUTWARD WEST = -c, between Robinson's Arch and Wilson's Arch, y = -13.2 m)
  const kotelPlazaY = -13.2;
  addSegmentBox(paveParts, sw, bend, uRobinson + 14, uWilson - 12, kotelPlazaY - 0.5, kotelPlazaY, -46, -0.2, 3.6);
  // Retaining terrace wall bordering the west side of the Kotel Plaza
  addSegmentBox(stoneParts, sw, bend, uRobinson + 14, uWilson - 12, FOOTING_Y + 18, kotelPlazaY + 1.1, -48.0, -45.5);
  // Broad ceremonial steps connecting the Kotel Plaza up to Wilson's Bridge promenade
  const kotelSteps = 18;
  for (let i = 0; i < kotelSteps; i++) {
    const t = i / kotelSteps;
    const sy = kotelPlazaY + t * (ESPLANADE_Y - kotelPlazaY);
    addSegmentBox(stoneParts, sw, bend, uWilson - 24 + t * 14, uWilson - 10, kotelPlazaY - 1, sy, -14.0, -2.0, 4.8);
  }

  // 6. Existing Wilson's Arch / Great Western Viaduct (connecting Upper City directly onto the existing platform)
  const bridgeStartX = wilson[0] - 0.5;
  const bridgeEndX = -415;
  const bridgeZ = wilson[1];
  const bridgeHalfW = 6.2;
  const bridgeDeckY = ESPLANADE_Y;
  // Road deck + parapets
  stoneParts.push(toNonIndexedBoxUV(
    new THREE.BoxGeometry(bridgeStartX - bridgeEndX, 1.3, bridgeHalfW * 2 + 1.6)
      .translate((bridgeStartX + bridgeEndX) * 0.5, bridgeDeckY - 0.65, bridgeZ),
    [6, 6],
  ));
  for (const s of [-1, 1] as const) {
    stoneParts.push(toNonIndexedBoxUV(
      new THREE.BoxGeometry(bridgeStartX - bridgeEndX, 1.15, 0.75)
        .translate((bridgeStartX + bridgeEndX) * 0.5, bridgeDeckY + 0.575, bridgeZ + s * (bridgeHalfW + 0.4)),
      [6, 6],
    ));
  }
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

  // 7. Robinson's Arch Monumental Southwestern Stairway (OUTWARD WEST = -c, aligned with HERODIAN_WORLD_METERS.robinson)
  const robLandY = ESPLANADE_Y - 1.0;
  const robBotY = Math.min(-24, terrainHeightAt(robinson[0] - 20, robinson[1] + 42) - 2);
  // Pier & landing west of SW corner
  addSegmentBox(stoneParts, sw, bend, uRobinson - 7, uRobinson + 7, robBotY - 6, robLandY, -16, 0);
  // Broad stepped flight descending southward from Robinson's landing into the Tyropoeon street
  const robSteps = 28;
  for (let i = 0; i < robSteps; i++) {
    const t0 = i / robSteps, t1 = (i + 1) / robSteps;
    const sy = robLandY - t0 * (robLandY - robBotY);
    addSegmentBox(stoneParts, sw, bend, uRobinson - 7 - t1 * 38, uRobinson - 7 - t0 * 38 + 0.1, robBotY - 6, sy, -14.8, -1.2, 4.8);
  }

  // 8. Existing Double & Triple Sha'arei Chuldah + Monumental Southern Steps leading up from the Ophel!
  const addChuldahEntrance = (gate: Point2, bays: number, stairWidth: number): void => {
    const u = proj(sw, se, gate);
    const gateW = bays * 4.4;
    const gateTopY = -12.5;
    const gateBotY = -20.5;
    const baySpan = gateW / bays;
    // Recessed arched stone portals with flanking piers, carved lintels, and deep stepped threshold
    for (let b = 0; b < bays; b++) {
      const bu = u - gateW * 0.5 + (b + 0.5) * baySpan;
      // Deep shadow backing strictly recessed inside the archway
      addSegmentBox(darkParts, sw, se, bu - 1.48, bu + 1.48, gateBotY + 0.4, gateTopY - 0.15, -0.85, 0.12, 4);
      // Visible ascending interior threshold steps inside each gate bay
      for (let st = 0; st < 3; st++) {
        addSegmentBox(stoneParts, sw, se, bu - 1.5, bu + 1.5, gateBotY - 0.6, gateBotY + 0.25 + st * 0.35, -0.55 - st * 0.4, 0.35 - st * 0.35, 4);
      }
      // Flanking carved limestone jamb piers + stepped architrave lintel & cornice
      addSegmentBox(stoneParts, sw, se, bu - baySpan * 0.5, bu - 1.48, gateBotY, gateTopY + 0.2, -0.2, 0.72, 4);
      addSegmentBox(stoneParts, sw, se, bu + 1.48, bu + baySpan * 0.5, gateBotY, gateTopY + 0.2, -0.2, 0.72, 4);
      addSegmentBox(stoneParts, sw, se, bu - 1.95, bu + 1.95, gateTopY - 0.1, gateTopY + 1.05, -0.2, 0.85, 4);
      addSegmentBox(stoneParts, sw, se, bu - 2.1, bu + 2.1, gateTopY + 1.05, gateTopY + 1.55, -0.15, 1.08, 4);
    }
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
    const steps = 22;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps;
      const sy = gateBotY - t0 * (gateBotY - footY);
      const c0 = startC + t0 * runC;
      const c1 = startC + t1 * runC + 0.15;
      addSegmentBox(stoneParts, sw, se, u - stairWidth * 0.5, u + stairWidth * 0.5, footY - 6, sy, c0, c1, 4.8);
      // Stepped/sloping flanking cheek walls following the stair descent cleanly (no tall protruding box!)
      for (const s of [-1, 1] as const) {
        const cx0 = u + s * (stairWidth * 0.5 + 0.6) - 0.65;
        const cx1 = cx0 + 1.3;
        addSegmentBox(stoneParts, sw, se, cx0, cx1, footY - 6, sy + 1.05, c0, c1);
      }
    }
    // Stone-hooded vaulted pilgrim exit stairway emerging northward onto the Southern Esplanade toward the Third Temple's South Gate
    // (Along sw -> se, -c is NORTH / inward and +c is SOUTH / outward.)
    const exitMid = lerpPoint(gate, [gate[0], PLATFORM_HALF + 28], 0.55);
    const exitU = proj(sw, se, exitMid);
    const halfExit = gateW * 0.48;
    // Covered vaulted limestone hood on the south side (c = -77..-68) where the tunnel arrives from the Southern Wall
    addSegmentBox(stoneParts, sw, se, exitU - halfExit - 0.9, exitU + halfExit + 0.9, ESPLANADE_Y + 2.6, ESPLANADE_Y + 3.45, -77.2, -68.0, 4.8);
    addSegmentBox(stoneParts, sw, se, exitU - halfExit - 0.9, exitU + halfExit + 0.9, ESPLANADE_Y, ESPLANADE_Y + 2.8, -69.6, -68.0, 4.8);
    for (const s of [-1, 1] as const) {
      const px0 = exitU + s * (halfExit + 0.45) - 0.45;
      const px1 = px0 + 0.9;
      // Full-height hood flanks on south half + low balustrade walls flanking the open ascending exit stairs heading north
      addSegmentBox(stoneParts, sw, se, px0, px1, ESPLANADE_Y, ESPLANADE_Y + 2.8, -77.2, -68.0, 4.8);
      addSegmentBox(stoneParts, sw, se, px0, px1, ESPLANADE_Y, ESPLANADE_Y + 1.05, -88.2, -77.2, 4.8);
    }
    // Deep shadow strictly inside the covered stone archway mouth (no flat black hole on the open deck!)
    addSegmentBox(darkParts, sw, se, exitU - halfExit + 0.05, exitU + halfExit - 0.05, ESPLANADE_Y - 1.6, ESPLANADE_Y + 2.55, -75.6, -69.7, 4);
    // Visible rising stone steps emerging northward from beneath the hood up to ESPLANADE_Y
    const exitSteps = 7;
    for (let st = 0; st < exitSteps; st++) {
      const f0 = st / exitSteps;
      const f1 = (st + 1) / exitSteps;
      const stepY = ESPLANADE_Y - 1.4 + f1 * 1.4;
      const sc1 = -75.6 - f0 * 12.6;
      const sc0 = -75.6 - f1 * 12.6 - 0.1;
      addSegmentBox(stoneParts, sw, se, exitU - halfExit, exitU + halfExit, ESPLANADE_Y - 2.0, stepY, sc0, sc1, 4.8);
    }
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

  const darkMat = own(new THREE.MeshStandardMaterial({
    name: 'existing-portal-recess',
    color: 0x0b0a0d,
    roughness: 0.95,
    metalness: 0,
  }));
  darkMat.defines = { ...darkMat.defines, TB_NO_POINT_LIGHTS: '' };

  const darkMesh = new THREE.Mesh(own(mergeAndDispose(darkParts)), darkMat);
  darkMesh.name = 'existing-chuldah-portals';
  darkMesh.castShadow = false;
  darkMesh.receiveShadow = false;
  tagSource(darkMesh, 'herodian_retaining_enclosure');
  group.add(darkMesh);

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
