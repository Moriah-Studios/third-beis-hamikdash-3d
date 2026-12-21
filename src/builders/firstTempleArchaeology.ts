import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH } from '../data/dimensions';
import { terrainHeightAt } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { applyBoxUV, TILE_METERS, type MaterialLibrary as Materials } from '../materials/textures';

const SOURCE_ID = 'givati_first_temple_channel';
const MOAT_SOURCE_ID = 'givati_first_temple_moat';
const channelX = -74;
const channelStart = 258;
const slabLength = 2.4;
const slabCount = 70;
const inspection = 30;

const FIRST_TEMPLE_Z_SHIFT_M = 15;

/** Shared geometry for the First Temple Givati rock-cut defensive moat & guarded timber crossing (world metres). */
export const FIRST_TEMPLE_MOAT_BRIDGE = {
  xCenterM: -3,
  widthM: 5.4,
  northZM: 321.5, // north acropolis gatehouse outer threshold
  southZM: 359.5, // south stone abutment receiving Ophel Promenade
} as const;

/** Exact world-metre deck elevation at the north & south bridgeheads spanning the sunken Givati moat. */
export function firstTempleMoatBridgeGrades(
  terrainM: (xM: number, zM: number) => number = terrainHeightAt,
): { northY: number; southY: number; floorY: number } {
  const { xCenterM } = FIRST_TEMPLE_MOAT_BRIDGE;
  let northRim = -Infinity;
  let southRim = -Infinity;
  for (let ix = -1; ix <= 1; ix++) {
    const x = xCenterM + ix * 3.5;
    for (const z of [320, 323, 325.5]) northRim = Math.max(northRim, terrainM(x, z));
    for (const z of [357.5, 359.5, 361]) southRim = Math.max(southRim, terrainM(x, z));
  }
  const floorY = southRim - 6.8;
  const northY = northRim + 0.35;
  const southY = southRim + 0.35;
  return { northY, southY, floorY };
}

/**
 * The height callback accepts and returns amos at the caller's +15 m world-Z shifted frame
 * (matching `templeEras.ts`). The returned group is scaled to world metres.
 */
export function buildFirstTempleArchaeology(
  mats: Materials,
  terrainY = (xAmos: number, zAmos: number) =>
    terrainHeightAt(xAmos * AMAH, zAmos * AMAH + FIRST_TEMPLE_Z_SHIFT_M) / AMAH,
): { group: THREE.Group; disposables: Array<{ dispose(): void }> } {
  const group = new THREE.Group();
  group.name = 'firstTempleArchaeologyGivati';
  group.scale.setScalar(AMAH);
  tagSource(group, SOURCE_ID);

  const disposables: Array<{ dispose(): void }> = [];
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const material = (base: THREE.MeshStandardMaterial, tint: number): THREE.MeshStandardMaterial => {
    const owned = base.clone();
    owned.color.multiply(new THREE.Color(tint));
    owned.side = THREE.FrontSide;
    owned.defines = { ...owned.defines, TB_NO_POINT_LIGHTS: '' };
    disposables.push(owned);
    return owned;
  };
  const stone = material(mats.jerusalemLimestone, 0xf2e8d8);
  const quarryLedge = material(mats.jerusalemLimestone, 0xd8cbb6);
  const darkBedrock = material(mats.jerusalemLimestone, 0x5c5246);
  darkBedrock.roughness = 0.95;
  const hillsideShoulder = new THREE.MeshStandardMaterial({
    color: 0x8f836e,
    roughness: 0.97,
    metalness: 0,
    side: THREE.FrontSide,
  });
  hillsideShoulder.defines = { ...hillsideShoulder.defines, TB_NO_POINT_LIGHTS: '' };
  disposables.push(hillsideShoulder);
  const damStone = mats.jerusalemLimestone;
  const floor = material(mats.altarWhitewash, 0x9e886d);
  const lining = material(mats.altarWhitewash, 0x695f50);
  const timber = material(mats.lebanonCedar, 0xbd9b77);
  const ceramic = new THREE.MeshStandardMaterial({ color: 0x935a3b, roughness: 0.91 });
  ceramic.defines = { ...ceramic.defines, TB_NO_POINT_LIGHTS: '' };
  disposables.push(ceramic);

  const add = (mat: THREE.Material, geometry: THREE.BufferGeometry): void => {
    if (geometry.index) {
      const indexed = geometry;
      geometry = indexed.toNonIndexed();
      indexed.dispose();
    }
    const batch = batches.get(mat);
    if (batch) batch.push(geometry);
    else batches.set(mat, [geometry]);
  };
  const tileInAmos = ([u, v]: readonly [number, number]): [number, number] => [u / AMAH, v / AMAH];
  const limestoneTile = tileInAmos(TILE_METERS.jerusalemLimestone);
  const box = (mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
    const geometry = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)
      .translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    add(mat, mat === stone || mat === quarryLedge || mat === darkBedrock || mat === damStone ? applyBoxUV(geometry, limestoneTile) : geometry.toNonIndexed());
    geometry.dispose();
  };

  // A shortened display trace west of the modeled Ophel wall and ridge houses.
  // Recess the foundation skirts while keeping the inspection bed visible above the terrain.
  const grade = (z: number): number => Math.max(
    terrainY(channelX - 1.25, z), terrainY(channelX, z), terrainY(channelX + 1.25, z),
  ) + 0.32;
  for (let i = 0; i < slabCount; i++) {
    const z0 = channelStart + i * slabLength;
    const z1 = channelStart + (i + 1) * slabLength;
    const mid = (z0 + z1) / 2;
    const bed = Math.max(grade(z0), grade(mid), grade(z1));
    const footing = Math.min(grade(z0), grade(mid), grade(z1)) - 1.4;
    const west = channelX - 1.25;
    const east = channelX + 1.25;

    box(lining, west + 0.22, east - 0.22, footing, bed, z0, z1);
    box(stone, east - 0.4, east, footing, bed + 1.85, z0, z1);
    if (i === inspection + 1) {
      // The branch has a real inlet through the west wall.
      box(floor, west, west + 0.39, footing, bed + 0.08, z0, z1);
    } else {
      box(stone, west, west + 0.4, footing, bed + 1.85, z0, z1);
    }
    if (i < inspection || i >= inspection + 4) {
      box(stone, west - 0.09, east + 0.09, bed + 1.83, bed + 2.3, z0 + 0.018, z1 - 0.018);
    } else if (i !== inspection + 1) {
      // Three displaced slabs leave the conduit and branch visible.
      const restX = east + 1.13;
      const restZ = mid;
      const restY = terrainY(restX, restZ);
      box(stone, east - 0.21, restX + 1.34, restY - 0.21, restY + 0.26, z0 + 0.055, z1 - 0.055);
    }
  }

  const inletZ = channelStart + (inspection + 1.5) * slabLength;
  const z0 = inletZ - 8;
  const z1 = inletZ + 6;
  const x0 = -95;
  const x1 = -80;
  let terrace = -Infinity;
  let foundation = Infinity;
  for (let x = x0; x <= x1; x++) {
    for (let z = z0; z <= z1; z++) {
      const y = terrainY(x, z);
      terrace = Math.max(terrace, y);
      foundation = Math.min(foundation, y);
    }
  }
  terrace = Math.max(terrace + 0.28, grade(inletZ) + 0.48);
  box(stone, x0, x1, foundation - 1.2, terrace - 0.18, z0, z1);
  for (let ix = 0; ix < 10; ix++) {
    for (let iz = 0; iz < 7; iz++) {
      box(floor, x0 + ix * 1.5 + 0.014, x0 + (ix + 1) * 1.5 - 0.014,
        terrace - 0.21, terrace, z0 + iz * 2 + 0.014, z0 + (iz + 1) * 2 - 0.014);
    }
  }

  // A west range of rooms beside an open east courtyard.
  const roofX = x0 + 6;
  const wall = (a: number, b: number, c: number, d: number, courses: number): void => {
    const alongX = b - a > d - c;
    const length = alongX ? b - a : d - c;
    for (let row = 0; row < courses; row++) {
      const bottom = terrace - 0.025 + row * 0.65;
      for (let start = row % 2 ? -0.85 : 0; start < length; start += 1.7) {
        const lo = Math.max(0, start) + 0.012;
        const hi = Math.min(length, start + 1.7) - 0.012;
        if (hi <= lo) continue;
        box(stone, alongX ? a + lo : a, alongX ? a + hi : b,
          bottom, bottom + 0.638, alongX ? c : c + lo, alongX ? d : c + hi);
      }
    }
  };
  wall(x0, x0 + 0.65, z0, z1, 9);
  wall(x0 + 0.65, x1, z0, z0 + 0.65, 4);
  wall(x0 + 0.65, x1, z1 - 0.65, z1, 4);
  wall(x0 + 0.65, roofX - 0.6, z0 + 0.65, z0 + 1.3, 8);
  wall(x0 + 0.65, roofX - 0.6, z1 - 1.3, z1 - 0.65, 8);
  for (const [a, b] of [[z0 + 0.65, z0 + 5.2], [z0 + 7.6, z1 - 0.65]] as const) {
    wall(roofX - 0.6, roofX, a, b, 8);
  }
  for (let z = z0 + 1.1; z < z1 - 0.7; z += 1.25) {
    box(timber, x0 + 0.57, roofX + 0.26, terrace + 4.88, terrace + 5.18, z, z + 0.23);
  }
  box(floor, x0 + 0.65, roofX + 0.22, terrace + 5.18, terrace + 5.48, z0 + 0.56, z1 - 0.56);
  box(stone, roofX - 0.25, roofX + 0.22, terrace + 5.48, terrace + 5.92, z0 + 0.56, z1 - 0.56);
  wall(x1 - 0.6, x1, z0 + 0.65, inletZ - 0.55, 4);
  wall(x1 - 0.6, x1, inletZ + 0.55, z1 - 0.65, 4);

  const gutterEnd = channelX - 0.86;
  const outlet = grade(inletZ) + 0.14;
  const gutter = (za: number, zb: number, depth: number, lip: number): void => {
    const geometry = new THREE.BoxGeometry(gutterEnd - x1, depth, zb - za)
      .translate((x1 + gutterEnd) / 2, terrace + lip - depth / 2, (za + zb) / 2);
    const vertices = geometry.getAttribute('position');
    for (let i = 0; i < vertices.count; i++) {
      const t = (vertices.getX(i) - x1) / (gutterEnd - x1);
      vertices.setY(i, vertices.getY(i) + (outlet - terrace) * t);
    }
    geometry.computeVertexNormals();
    add(floor, geometry);
  };
  gutter(inletZ - 0.42, inletZ + 0.42, 1.3, 0.035);
  gutter(inletZ - 0.54, inletZ - 0.42, 1.3, 0.31);
  gutter(inletZ + 0.42, inletZ + 0.54, 1.3, 0.31);

  const profile = [[0, 0], [0.29, 0], [0.42, 0.28], [0.45, 0.69],
    [0.31, 1.04], [0.18, 1.14], [0.18, 1.27], [0.23, 1.29],
    [0.22, 1.36], [0.15, 1.36], [0.14, 1.24], [0, 1.17]];
  for (let i = 0; i < 7; i++) {
    add(ceramic, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 12)
      .translate(roofX + 0.8 + (i % 2) * 0.93, terrace - 0.018, z0 + 1.4 + i * 1.65));
  }

  const flush = (sourceId: string, target: THREE.Group = group): void => {
    for (const [mat, parts] of batches) {
      const geometry = mergeGeometries(parts);
      for (const part of parts) part.dispose();
      if (!geometry) throw new Error('Could not batch First Temple archaeology geometry');
      disposables.push(geometry);
      const mesh = tagSource(new THREE.Mesh(geometry, mat), sourceId);
      mesh.receiveShadow = true;
      target.add(mesh);
    }
    batches.clear();
  };
  flush(SOURCE_ID);

  // First Temple Givati dry rock-cut defensive moat sunken directly into the carved terrain ridge.
  // Spans x ∈ [-59.5, 58.0] m from the Solomonic western blocking curtain wall straight to HaMillo's
  // deepened western podium, with flush bedrock rim collars, northern acropolis parapet, western
  // Tyropoeon rock-cut chute, and an Iron Age guarded cedar-timber trestle crossing.
  const moatGroup = new THREE.Group();
  moatGroup.name = 'givatiFirstTempleMoat';
  tagSource(moatGroup, MOAT_SOURCE_ID);
  group.add(moatGroup);

  const mToAmah = (m: number): number => m / AMAH;
  const mzToAmah = (zWorldM: number): number => (zWorldM - FIRST_TEMPLE_Z_SHIFT_M) / AMAH;
  const slopedCollar = (
    mat: THREE.Material,
    x0: number, x1: number,
    z0: number, z1: number,
    y00: number, y10: number,
    y01: number, y11: number,
    yBot: number,
  ): void => {
    const w = x1 - x0;
    const d = z1 - z0;
    if (w <= 0 || d <= 0) return;
    const raw = new THREE.BoxGeometry(w, 1, d);
    const pos = raw.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const tx = (pos.getX(i) + w * 0.5) / w;
      const tz = (pos.getZ(i) + d * 0.5) / d;
      if (pos.getY(i) > 0) {
        const yN = y00 + (y10 - y00) * tx;
        const yS = y01 + (y11 - y01) * tx;
        pos.setY(i, yN + (yS - yN) * tz);
      } else {
        pos.setY(i, yBot);
      }
    }
    raw.translate((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5);
    raw.computeVertexNormals();
    const mapped = mat === stone || mat === quarryLedge || mat === darkBedrock || mat === damStone
      ? applyBoxUV(raw, limestoneTile)
      : raw.toNonIndexed();
    add(mat, mapped);
    raw.dispose();
  };
  const slopedBeam = (
    mat: THREE.Material,
    x0: number, x1: number,
    z0: number, z1: number,
    yTop0: number, yTop1: number,
    thickness: number,
  ): void => {
    const d = z1 - z0;
    if (x1 <= x0 || d <= 0) return;
    const raw = new THREE.BoxGeometry(x1 - x0, thickness, d);
    const pos = raw.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getZ(i) + d * 0.5) / d;
      const top = yTop0 + (yTop1 - yTop0) * t;
      pos.setY(i, pos.getY(i) > 0 ? top : top - thickness);
    }
    raw.translate((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5);
    raw.computeVertexNormals();
    add(mat, raw.toNonIndexed());
    raw.dispose();
  };

  const moatX0M = -59.5;
  const moatX1M = 58.0;
  const moatZ0M = 326;
  const moatZ1M = 358;
  const moatBays = 8;
  const bayWidthM = (moatX1M - moatX0M) / moatBays;
  const gateOpenX0M = FIRST_TEMPLE_MOAT_BRIDGE.xCenterM - 5.8;
  const gateOpenX1M = FIRST_TEMPLE_MOAT_BRIDGE.xCenterM + 5.8;

  for (let b = 0; b < moatBays; b++) {
    const bx0M = moatX0M + b * bayWidthM;
    const bx1M = bx0M + bayWidthM;
    const bx0 = mToAmah(bx0M);
    const bx1 = mToAmah(bx1M);
    const ov0 = b > 0 ? bx0 - 0.04 : bx0;
    const ov1 = b < moatBays - 1 ? bx1 + 0.04 : bx1;

    let northRim = -Infinity;
    let southRim = -Infinity;
    for (let ix = 0; ix <= 4; ix++) {
      const x = mToAmah(bx0M + (bayWidthM * ix) / 4);
      for (const zm of [324.5, 326.5]) northRim = Math.max(northRim, terrainY(x, mzToAmah(zm)));
      for (const zm of [357.5, 359.5]) southRim = Math.max(southRim, terrainY(x, mzToAmah(zm)));
    }

    const bayFloor = southRim - mToAmah(6.8);
    const bayMin = bayFloor - mToAmah(6.5);
    const northCrest = northRim + mToAmah(0.25);
    const southCrest = southRim + mToAmah(0.20);
    const northLedgeMid = bayFloor + (northCrest - bayFloor) * 0.34;
    const northLedgeTop = bayFloor + (northCrest - bayFloor) * 0.56;
    const southLedgeMid = bayFloor + (southCrest - bayFloor) * 0.36;
    const southLedgeTop = bayFloor + (southCrest - bayFloor) * 0.62;

    // Central shadowed quarried bedrock trench floor + recessed shadow-depth curb lips.
    const zChasmN = mzToAmah(334.6);
    const zChasmS = mzToAmah(349.4);
    box(darkBedrock, ov0, ov1, bayMin, bayFloor, mzToAmah(330.5), mzToAmah(353.5));
    box(darkBedrock, ov0, ov1, bayFloor, bayFloor + mToAmah(0.45), zChasmN - mToAmah(0.9), zChasmN);
    box(darkBedrock, ov0, ov1, bayFloor, bayFloor + mToAmah(0.45), zChasmS, zChasmS + mToAmah(0.9));
    // Staggered quarried bedrock shelf outcrops along chasm edges.
    const offA = ((b * 7) % 3) * 0.45;
    box(quarryLedge, mToAmah(bx0M + 1.2 + offA), mToAmah(bx0M + 5.8 + offA), bayFloor - mToAmah(0.05), bayFloor + mToAmah(0.26), zChasmN, zChasmN + mToAmah(0.95));
    const offB = ((b * 5 + 1) % 3) * 0.55;
    box(quarryLedge, mToAmah(bx1M - 6.0 - offB), mToAmah(bx1M - 1.2 - offB), bayFloor - mToAmah(0.05), bayFloor + mToAmah(0.22), zChasmS - mToAmah(0.95), zChasmS);

    // Lower stepped quarry benches flanking the central chasm.
    box(quarryLedge, ov0, ov1, bayFloor, bayFloor + mToAmah(0.95), mzToAmah(330.8), mzToAmah(333.8));
    box(quarryLedge, ov0, ov1, bayFloor, bayFloor + mToAmah(1.85), mzToAmah(330.2), mzToAmah(332.2));
    box(quarryLedge, ov0, ov1, bayFloor, bayFloor + mToAmah(0.9), mzToAmah(350.2), mzToAmah(353.2));
    box(quarryLedge, ov0, ov1, bayFloor, bayFloor + mToAmah(1.7), mzToAmah(351.8), mzToAmah(353.8));

    // Sheer north Ophel rock-cut cliff scarp (~12 m drop) facing southward into the chasm.
    box(darkBedrock, ov0, ov1, bayMin, northLedgeMid, mzToAmah(moatZ0M), mzToAmah(331.0));
    box(quarryLedge, ov0, ov1, bayMin, northLedgeTop, mzToAmah(moatZ0M), mzToAmah(329.8));
    box(stone, ov0, ov1, northLedgeTop, northCrest, mzToAmah(moatZ0M), mzToAmah(328.6));
    box(quarryLedge, ov0, ov1, northCrest - mToAmah(0.5), northCrest + mToAmah(0.14), mzToAmah(325.4), mzToAmah(328.4));

    // Sheer south City of David rock-cut cliff scarp (~7 m drop) facing northward into the chasm.
    box(darkBedrock, ov0, ov1, bayMin, southLedgeMid, mzToAmah(353.0), mzToAmah(moatZ1M));
    box(quarryLedge, ov0, ov1, bayMin, southLedgeTop, mzToAmah(354.2), mzToAmah(moatZ1M));
    box(stone, ov0, ov1, southLedgeTop, southCrest, mzToAmah(355.4), mzToAmah(moatZ1M));
    box(quarryLedge, ov0, ov1, southCrest - mToAmah(0.5), southCrest + mToAmah(0.14), mzToAmah(355.6), mzToAmah(358.6));

    // Narrow 2.5 m quarried bedrock cliff brow + un-tiled natural hillside-blended outer shoulder (tucked -0.85 m under terrain).
    const xL = mToAmah(bx0M);
    const xR = mToAmah(bx1M);
    const nEdgeL = Math.max(terrainY(xL, mzToAmah(324.5)), terrainY(xL, mzToAmah(326.5))) + mToAmah(0.22);
    const nEdgeR = Math.max(terrainY(xR, mzToAmah(324.5)), terrainY(xR, mzToAmah(326.5))) + mToAmah(0.22);
    const sEdgeL = Math.max(terrainY(xL, mzToAmah(357.5)), terrainY(xL, mzToAmah(359.5))) + mToAmah(0.18);
    const sEdgeR = Math.max(terrainY(xR, mzToAmah(357.5)), terrainY(xR, mzToAmah(359.5))) + mToAmah(0.18);
    const nBrowL = terrainY(xL, mzToAmah(323.5)) + mToAmah(0.08);
    const nBrowR = terrainY(xR, mzToAmah(323.5)) + mToAmah(0.08);
    const sBrowL = terrainY(xL, mzToAmah(360.5)) + mToAmah(0.08);
    const sBrowR = terrainY(xR, mzToAmah(360.5)) + mToAmah(0.08);
    const nOutL = terrainY(xL, mzToAmah(315)) - mToAmah(0.85);
    const nOutR = terrainY(xR, mzToAmah(315)) - mToAmah(0.85);
    const sOutL = terrainY(xL, mzToAmah(372)) - mToAmah(0.85);
    const sOutR = terrainY(xR, mzToAmah(372)) - mToAmah(0.85);
    slopedCollar(hillsideShoulder, ov0, ov1, mzToAmah(315), mzToAmah(323.5), nOutL, nOutR, nBrowL, nBrowR, bayMin);
    slopedCollar(quarryLedge, ov0, ov1, mzToAmah(323.5), mzToAmah(moatZ0M), nBrowL, nBrowR, nEdgeL, nEdgeR, bayMin);
    slopedCollar(quarryLedge, ov0, ov1, mzToAmah(moatZ1M), mzToAmah(360.5), sEdgeL, sEdgeR, sBrowL, sBrowR, bayMin);
    slopedCollar(hillsideShoulder, ov0, ov1, mzToAmah(360.5), mzToAmah(372), sBrowL, sBrowR, sOutL, sOutR, bayMin);

    // Staggered irregular quarried bedrock outcrop ledges breaking up both cliff brows (clear of bridge/gatehouse).
    for (let o = 0; o < 2; o++) {
      const ocM = bx0M + 2.6 + o * (bayWidthM * 0.5) + ((b * 3 + o * 5) % 3) * 0.7;
      if (ocM > -9.5 && ocM < 3.5) continue;
      const halfW = 1.1 + ((b + o) % 3) * 0.45;
      const ox0 = mToAmah(Math.max(bx0M + 0.3, ocM - halfW));
      const ox1 = mToAmah(Math.min(bx1M - 0.3, ocM + halfW));
      const hOut = mToAmah(0.18 + ((b * 5 + o * 2) % 3) * 0.1);
      const tX = Math.max(0, Math.min(1, (ocM - bx0M) / bayWidthM));
      const nY = nBrowL + (nBrowR - nBrowL) * tX;
      const sY = sBrowL + (sBrowR - sBrowL) * tX;
      const mat = (b + o) % 2 === 0 ? quarryLedge : stone;
      box(mat, ox0, ox1, nY - mToAmah(0.25), nY + hOut, mzToAmah(323.1 + (o % 2) * 0.4), mzToAmah(324.6 + (o % 2) * 0.4));
      box(mat, ox0, ox1, sY - mToAmah(0.25), sY + hOut, mzToAmah(359.0 + ((b + o) % 2) * 0.5), mzToAmah(360.6 + ((b + o) % 2) * 0.5));
    }

    // Low northern acropolis defensive parapet & rear sentry patrol walkway, split cleanly around the gatehouse.
    const parapetSpans: readonly [number, number][] = [
      [bx0M, Math.min(bx1M, gateOpenX0M)],
      [Math.max(bx0M, gateOpenX1M), bx1M],
    ];
    for (const [pa, pb] of parapetSpans) {
      if (pb - pa <= 0.1) continue;
      box(stone, mToAmah(pa), mToAmah(pb), northCrest - mToAmah(0.1), northCrest + mToAmah(1.15), mzToAmah(325.1), mzToAmah(326.0));
      box(quarryLedge, mToAmah(pa), mToAmah(pb), northCrest + mToAmah(1.15), northCrest + mToAmah(1.32), mzToAmah(325.0), mzToAmah(326.1));
      box(stone, mToAmah(pa), mToAmah(pb), northCrest - mToAmah(0.15), northCrest + mToAmah(0.35), mzToAmah(323.8), mzToAmah(325.2));
    }

    // Tool-cut vertical bedrock pilasters/channels breaking each bay into quarry strata.
    for (let p = 0; p < 2; p++) {
      const pxM = bx0M + (p + 0.5) * (bayWidthM / 2);
      const pw = mToAmah(0.8);
      const jitter = ((b * 3 + p) % 3) * mToAmah(0.2);
      box(stone, mToAmah(pxM) - pw, mToAmah(pxM) + pw, northLedgeMid, northCrest - jitter, mzToAmah(328.4), mzToAmah(329.3));
      box(quarryLedge, mToAmah(pxM) - pw * 0.85, mToAmah(pxM) + pw * 0.85, bayFloor + mToAmah(0.8), northLedgeTop, mzToAmah(329.6), mzToAmah(330.8));
      box(stone, mToAmah(pxM) - pw, mToAmah(pxM) + pw, southLedgeMid, southCrest - jitter, mzToAmah(354.7), mzToAmah(355.5));
      box(quarryLedge, mToAmah(pxM) - pw * 0.85, mToAmah(pxM) + pw * 0.85, bayFloor + mToAmah(0.8), southLedgeTop, mzToAmah(353.2), mzToAmah(354.4));
    }
  }

  // Western outer rock-cut chute & collar outside the blocking wall descending into the Tyropoeon flank.
  {
    const wNorth = terrainY(mToAmah(-60), mzToAmah(325.5));
    const wSouth = terrainY(mToAmah(-60), mzToAmah(358.5));
    const wFloor = wSouth - mToAmah(6.8);
    const wMin = wFloor - mToAmah(6.5);
    for (let s = 0; s < 4; s++) {
      const xA = mToAmah(-59.5 - (s + 1) * 2.5);
      const xB = mToAmah(-59.5 - s * 2.5);
      const stepTop = wFloor + mToAmah(Math.max(-0.45, 0.08 - s * 0.16));
      box(s % 2 === 0 ? quarryLedge : darkBedrock, xA, xB, wMin, stepTop, mzToAmah(326), mzToAmah(358));
    }
    const wxL = mToAmah(-72.0);
    const wxR = mToAmah(-59.5);
    slopedCollar(
      hillsideShoulder, wxL, wxR, mzToAmah(315), mzToAmah(325.5),
      terrainY(wxL, mzToAmah(315)) - mToAmah(1.1), terrainY(wxR, mzToAmah(315)) - mToAmah(1.0),
      terrainY(wxL, mzToAmah(325.5)) - mToAmah(1.4), wNorth - mToAmah(0.15), wMin,
    );
    slopedCollar(
      hillsideShoulder, wxL, wxR, mzToAmah(358.5), mzToAmah(372),
      terrainY(wxL, mzToAmah(358.5)) - mToAmah(1.4), wSouth - mToAmah(0.15),
      terrainY(wxL, mzToAmah(372)) - mToAmah(1.1), terrainY(wxR, mzToAmah(372)) - mToAmah(1.0), wMin,
    );
    // Low eastern abutment bedrock floor closing the seam between HaMillo (z=340) and SE curtain wall (z=354).
    const eSouth = terrainY(mToAmah(58), mzToAmah(358.5));
    const eFloor = eSouth - mToAmah(6.8);
    const eMin = eFloor - mToAmah(6.5);
    box(darkBedrock, mToAmah(58.0), mToAmah(68.0), eMin, eFloor, mzToAmah(326), mzToAmah(359));
    const exL = mToAmah(58.0);
    const exR = mToAmah(70.0);
    slopedCollar(
      hillsideShoulder, exL, exR, mzToAmah(315), mzToAmah(325.5),
      terrainY(exL, mzToAmah(315)) - mToAmah(0.85), terrainY(exR, mzToAmah(315)) - mToAmah(0.85),
      terrainY(exL, mzToAmah(325.5)) + mToAmah(0.12), terrainY(exR, mzToAmah(325.5)) - mToAmah(0.4), eMin,
    );
    slopedCollar(
      hillsideShoulder, exL, exR, mzToAmah(358.5), mzToAmah(372),
      eSouth + mToAmah(0.12), terrainY(exR, mzToAmah(358.5)) - mToAmah(0.4),
      terrainY(exL, mzToAmah(372)) - mToAmah(0.85), terrainY(exR, mzToAmah(372)) - mToAmah(0.85), eMin,
    );
  }

  // Iron Age II guarded cedar-timber trestle crossing & northern acropolis gatehouse (interpretive reconstruction).
  {
    const { xCenterM, widthM, northZM, southZM } = FIRST_TEMPLE_MOAT_BRIDGE;
    const grades = firstTempleMoatBridgeGrades((xm, zm) => terrainY(mToAmah(xm), mzToAmah(zm)) * AMAH);
    const bx0 = mToAmah(xCenterM - widthM * 0.5);
    const bx1 = mToAmah(xCenterM + widthM * 0.5);
    const deckN = mToAmah(grades.northY);
    const deckS = mToAmah(grades.southY);
    const deckAt = (zM: number): number => {
      const t = Math.max(0, Math.min(1, (zM - northZM) / (southZM - northZM)));
      return deckN + (deckS - deckN) * t;
    };
    const pierFoot = mToAmah(grades.floorY - 6.5);

    // North acropolis gatehouse: twin rectangular Solomonic guard towers flanking the central portal.
    const gZ0 = mzToAmah(319.5);
    const gZ1 = mzToAmah(326.2);
    const towerTop = deckN + mToAmah(7.2);
    for (const [tx0M, tx1M] of [[xCenterM - 5.8, xCenterM - widthM * 0.5], [xCenterM + widthM * 0.5, xCenterM + 5.8]] as const) {
      const tx0 = mToAmah(tx0M);
      const tx1 = mToAmah(tx1M);
      box(stone, tx0, tx1, pierFoot, towerTop, gZ0, gZ1);
      // Recessed flat compacted-earth roof framed by low stone parapet & coping.
      box(floor, tx0 + mToAmah(0.4), tx1 - mToAmah(0.4), towerTop - mToAmah(0.1), towerTop + mToAmah(0.18), gZ0 + mToAmah(0.4), gZ1 - mToAmah(0.4));
      box(stone, tx0, tx1, towerTop, towerTop + mToAmah(0.85), gZ0, gZ0 + mToAmah(0.48));
      box(stone, tx0, tx1, towerTop, towerTop + mToAmah(0.85), gZ1 - mToAmah(0.48), gZ1);
      box(stone, tx0, tx0 + mToAmah(0.48), towerTop, towerTop + mToAmah(0.85), gZ0 + mToAmah(0.48), gZ1 - mToAmah(0.48));
      box(stone, tx1 - mToAmah(0.48), tx1, towerTop, towerTop + mToAmah(0.85), gZ0 + mToAmah(0.48), gZ1 - mToAmah(0.48));
      box(quarryLedge, tx0 - mToAmah(0.08), tx1 + mToAmah(0.08), towerTop + mToAmah(0.85), towerTop + mToAmah(1.0), gZ0 - mToAmah(0.08), gZ0 + mToAmah(0.56));
      box(quarryLedge, tx0 - mToAmah(0.08), tx1 + mToAmah(0.08), towerTop + mToAmah(0.85), towerTop + mToAmah(1.0), gZ1 - mToAmah(0.56), gZ1 + mToAmah(0.08));
    }
    // Grounded gate passage sill + twin pinned-open cedar gate leaves, heavy lintel beams & upper stone gallery parapet.
    box(stone, bx0, bx1, pierFoot, deckN - mToAmah(0.08), gZ0, gZ1);
    for (const side of [-1, 1] as const) {
      const lx0 = side < 0 ? bx0 + mToAmah(0.05) : bx1 - mToAmah(0.35);
      const lx1 = side < 0 ? bx0 + mToAmah(0.35) : bx1 - mToAmah(0.05);
      box(timber, lx0, lx1, deckN, deckN + mToAmah(3.95), mzToAmah(320.6), mzToAmah(324.4));
      const bxB0 = side < 0 ? lx1 : lx0 - mToAmah(0.12);
      const bxB1 = side < 0 ? lx1 + mToAmah(0.12) : lx0;
      for (const bOff of [0.8, 2.0, 3.2]) {
        box(darkBedrock, bxB0, bxB1, deckN + mToAmah(bOff), deckN + mToAmah(bOff + 0.18), mzToAmah(320.7), mzToAmah(324.3));
      }
    }
    for (let li = 0; li < 4; li++) {
      const lz = 319.9 + li * 1.65;
      box(timber, bx0 - mToAmah(0.2), bx1 + mToAmah(0.2), deckN + mToAmah(4.2), deckN + mToAmah(4.75), mzToAmah(lz), mzToAmah(lz + 0.85));
    }
    box(stone, bx0, bx1, deckN + mToAmah(4.75), deckN + mToAmah(6.1), mzToAmah(319.8), mzToAmah(325.9));
    box(stone, bx0, bx1, deckN + mToAmah(6.1), deckN + mToAmah(7.0), mzToAmah(319.8), mzToAmah(320.35));
    box(stone, bx0, bx1, deckN + mToAmah(6.1), deckN + mToAmah(7.0), mzToAmah(325.35), mzToAmah(325.9));

    // Projecting stone corbel beam-bearing brackets on the north cliff face under the four cedar stringers.
    const stringerXs = [-2.2, -0.75, 0.75, 2.2];
    for (const sx of stringerXs) {
      const cx0 = mToAmah(xCenterM + sx - 0.24);
      const cx1 = mToAmah(xCenterM + sx + 0.24);
      box(stone, cx0, cx1, deckN - mToAmah(0.95), deckN - mToAmah(0.58), mzToAmah(326.0), mzToAmah(327.0));
      box(quarryLedge, cx0, cx1, deckN - mToAmah(1.3), deckN - mToAmah(0.95), mzToAmah(326.0), mzToAmah(326.62));
    }

    // Two heavy dressed-limestone central bridge piers (NO semicircular arches) + battered plinth collars.
    const pierZs: readonly [number, number][] = [[335.5, 338.8], [346.2, 349.5]];
    const pW0 = mToAmah(xCenterM - 2.8);
    const pW1 = mToAmah(xCenterM + 2.8);
    for (const [pz0, pz1] of pierZs) {
      const top = deckAt((pz0 + pz1) * 0.5) - mToAmah(0.55);
      box(stone, pW0, pW1, pierFoot, top, mzToAmah(pz0), mzToAmah(pz1));
      box(quarryLedge, pW0 - mToAmah(0.4), pW1 + mToAmah(0.4), pierFoot, mToAmah(grades.floorY + 1.1), mzToAmah(pz0 - 0.6), mzToAmah(pz1 + 0.6));
      box(timber, pW0 - mToAmah(0.1), pW1 + mToAmah(0.1), top, top + mToAmah(0.28), mzToAmah(pz0 - 0.15), mzToAmah(pz1 + 0.15));
    }

    // South stone bridgehead abutment keyed into the south bedrock rim.
    box(stone, mToAmah(xCenterM - 3.2), mToAmah(xCenterM + 3.2), pierFoot, deckS - mToAmah(0.25), mzToAmah(357.2), mzToAmah(360.2));

    // Longitudinal cedar stringer beams + angled corbel knee-braces across the three open bays.
    const spans: readonly [number, number][] = [[325.9, 335.8], [338.5, 346.5], [349.2, 357.5]];
    for (const [sz0, sz1] of spans) {
      const y0 = deckAt(sz0) - mToAmah(0.14);
      const y1 = deckAt(sz1) - mToAmah(0.14);
      for (const sx of stringerXs) {
        const s0 = mToAmah(xCenterM + sx - 0.17);
        const s1 = mToAmah(xCenterM + sx + 0.17);
        slopedBeam(timber, s0, s1, mzToAmah(sz0), mzToAmah(sz1), y0, y1, mToAmah(0.48));
      }
      // Stepped timber knee-brace struts projecting outward from both ends of each span under outer stringers.
      for (const side of [-1, 1] as const) {
        const bX0 = mToAmah(xCenterM + side * 2.2 - 0.16);
        const bX1 = mToAmah(xCenterM + side * 2.2 + 0.16);
        for (const end of [0, 1] as const) {
          const zBase = end === 0 ? sz0 : sz1;
          const dir = end === 0 ? 1 : -1;
          const yTopSpan = end === 0 ? y0 : y1;
          for (let k = 0; k < 3; k++) {
            const zA = zBase + dir * (k * 0.7);
            const zB = zBase + dir * ((k + 1) * 0.72);
            const yStrutTop = yTopSpan - mToAmah(0.46 + (2 - k) * 0.56);
            box(timber, bX0, bX1, yStrutTop - mToAmah(0.36), yStrutTop, mzToAmah(Math.min(zA, zB)), mzToAmah(Math.max(zA, zB)));
          }
        }
      }
    }

    // Cross-planked Lebanon cedar roadway deck + central earth/plank wear tread & timber side rails.
    const plankStep = 0.95;
    for (let z = northZM; z < southZM - 0.05; z += plankStep) {
      const zEnd = Math.min(southZM, z + plankStep - 0.06);
      const yDeck = deckAt((z + zEnd) * 0.5);
      box(timber, bx0, bx1, yDeck - mToAmah(0.18), yDeck + mToAmah(0.06), mzToAmah(z), mzToAmah(zEnd));
      box(floor, bx0 + mToAmah(0.7), bx1 - mToAmah(0.7), yDeck + mToAmah(0.03), yDeck + mToAmah(0.09), mzToAmah(z + 0.04), mzToAmah(zEnd - 0.04));
    }
    const postStep = 2.2;
    for (let z = 326.4; z <= southZM - 0.2; z += postStep) {
      const yDeck = deckAt(z);
      for (const side of [-1, 1] as const) {
        const px = mToAmah(xCenterM + side * (widthM * 0.5 - 0.14));
        box(timber, px - mToAmah(0.11), px + mToAmah(0.11), yDeck - mToAmah(0.1), yDeck + mToAmah(1.05), mzToAmah(z - 0.11), mzToAmah(z + 0.11));
      }
    }
    for (const side of [-1, 1] as const) {
      const rx0 = mToAmah(xCenterM + side * (widthM * 0.5 - 0.14) - 0.09);
      const rx1 = mToAmah(xCenterM + side * (widthM * 0.5 - 0.14) + 0.09);
      slopedBeam(timber, rx0, rx1, mzToAmah(326.2), mzToAmah(southZM), deckAt(326.2) + mToAmah(0.56), deckS + mToAmah(0.56), mToAmah(0.14));
      slopedBeam(timber, rx0, rx1, mzToAmah(326.2), mzToAmah(southZM), deckAt(326.2) + mToAmah(1.00), deckS + mToAmah(1.00), mToAmah(0.16));
    }
  }
  flush(MOAT_SOURCE_ID, moatGroup);

  // The Rishon display is translated 15 m south by its caller. Place the Siloam Dam
  // at the exact southern retaining edge of the 1-to-1 Shiloach Pool (x=-112..-58, z=864..872 m).
  const basinNorth = (842 - 15) / AMAH;
  const damNorth = (864 - 15) / AMAH;
  const damSouth = (872 - 15) / AMAH;
  const west = -112 / AMAH;
  const east = -58 / AMAH;
  const base = -93 / AMAH;
  const crest = -84 / AMAH;
  const sluice = (west + east) / 2;
  for (let row = 0; row < 12; row++) {
    const bottom = base + row / AMAH;
    const south = damSouth - row * 0.17 / AMAH;
    // The upper courses leave an open spillway with a stepped downstream apron.
    const spans = row < 9 ? [[west, east]] : [[west, sluice - 1.5], [sluice + 1.5, east]];
    for (const [left, right] of spans) {
      box(damStone, left, right, bottom, bottom + 1 / AMAH, damNorth, south - 0.18);
      for (let x = left - (row % 2) * 2; x < right; x += 4) {
        const lo = Math.max(left, x) + 0.025;
        const hi = Math.min(right, x + 4) - 0.025;
        if (hi > lo) box(damStone, lo, hi, bottom + 0.025, bottom + 1 / AMAH - 0.025,
          south - 0.32, south);
      }
    }
  }
  // Key the masonry into both banks and the excavated Shiloach Pool floor below the original twelve-metre face.
  const bankFoot = (left: number, right: number, north = damNorth, south = damSouth): number => {
    const midX = (left + right) * 0.5;
    const midZ = (north + south) * 0.5;
    return Math.min(
      base,
      terrainY(left, north), terrainY(midX, north), terrainY(right, north),
      terrainY(left, midZ), terrainY(midX, midZ), terrainY(right, midZ),
      terrainY(left, south), terrainY(midX, south), terrainY(right, south),
    ) - 3.5 / AMAH;
  };
  const damFoot = bankFoot(west, east, basinNorth, damSouth);
  box(damStone, west, east, damFoot, base, damNorth, damSouth);
  box(damStone, west - 6 / AMAH, west, bankFoot(west - 6 / AMAH, west, damNorth, damSouth), crest, damNorth, damSouth - 1.9 / AMAH);
  box(damStone, east, east + 10 / AMAH, bankFoot(east, east + 10 / AMAH, basinNorth, damSouth), crest, basinNorth, damSouth - 1.9 / AMAH);
  for (const [left, right] of [[west, sluice - 1.5], [sluice + 1.5, east]]) {
    box(damStone, left, right, crest, crest + 0.32 / AMAH, damNorth, damNorth + 1.2 / AMAH);
  }
  const spillwayFoot = bankFoot(sluice - 2.5, sluice + 2.5, damSouth - 4, damSouth + 6);
  for (let step = 0; step < 5; step++) {
    const start = damSouth - 4 + step * 2;
    const end = start + 2;
    const sill = crest - 4.4 / AMAH - step * 0.6;
    box(damStone, sluice - 1.45, sluice + 1.45, spillwayFoot, sill, start, end);
    box(damStone, sluice - 2.5, sluice - 1.45, spillwayFoot, sill + 1.2, start, end);
    box(damStone, sluice + 1.45, sluice + 2.5, spillwayFoot, sill + 1.2, start, end);
  }

  const waterY = crest - 3.6 / AMAH;
  for (const [left, right] of [[west, west + 2], [east - 2, east]]) {
    box(damStone, left, right, damFoot, waterY + 0.8, basinNorth, damNorth);
  }
  box(damStone, west + 2, east - 2, damFoot, waterY + 0.8, basinNorth, basinNorth + 2);
  const water = new THREE.MeshStandardMaterial({
    color: 0x277b88, roughness: 0.27, side: THREE.FrontSide,
  });
  water.defines = { ...water.defines, TB_NO_POINT_LIGHTS: '' };
  disposables.push(water);
  add(water, new THREE.PlaneGeometry(east - west - 4, damNorth - basinNorth - 2)
    .rotateX(-Math.PI / 2).translate((west + east) / 2, waterY, (basinNorth + 2 + damNorth) / 2));
  flush('siloam_first_temple_dam');
  return { group, disposables };
}
