import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { INLET_HALF, SHILOACH, SHILOACH_INLET } from '../data/chizkiyahuTunnel';
import { AMAH } from '../data/dimensions';
import { FIRST_TEMPLE_GIVATI_CHANNEL } from '../data/firstTempleChannel';
import { terrainHeightAt } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { applyBoxUV, TILE_METERS, type MaterialLibrary as Materials, type MaterialName } from '../materials/textures';

const SOURCE_ID = 'givati_first_temple_channel';
const MOAT_SOURCE_ID = 'givati_first_temple_moat';
const FIRST_TEMPLE_Z_SHIFT_M = 15;

export { FIRST_TEMPLE_GIVATI_CHANNEL };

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
  const floorY = southRim - FIRST_TEMPLE_MOAT_DEPTH_M;
  const northY = northRim + 0.35;
  const southY = southRim + 0.35;
  return { northY, southY, floorY };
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
  const { xCenterM, widthM, northZM, southZM } = FIRST_TEMPLE_MOAT_BRIDGE;
  const grades = firstTempleMoatBridgeGrades(terrainM);
  const deckAt = (z: number): number => {
    const t = Math.max(0, Math.min(1, (z - northZM) / (southZM - northZM)));
    return grades.northY + (grades.southY - grades.northY) * t;
  };
  const sillY = zM >= 319.5 && zM <= 326.2 ? grades.northY - 0.08 : -Infinity;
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

/**
 * The height callback accepts and returns amos at the caller's +15 m world-Z shifted frame
 * (matching `templeEras.ts`). The returned group is scaled to world metres.
 */
export function buildFirstTempleArchaeology(
  mats: Materials,
  terrainY = (xAmos: number, zAmos: number) =>
    terrainHeightAt(xAmos * AMAH, zAmos * AMAH + FIRST_TEMPLE_Z_SHIFT_M) / AMAH,
): { group: THREE.Group; channelGroup: THREE.Group; disposables: Array<{ dispose(): void }> } {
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
  const linkedMat = (
    sourceName: MaterialName,
    tint: number,
    opts?: { roughness?: number; metalness?: number; normalScale?: number },
  ): THREE.MeshStandardMaterial => {
    const owned = mats[sourceName].clone();
    owned.color.multiply(new THREE.Color(tint));
    if (opts?.roughness !== undefined) owned.roughness = opts.roughness;
    if (opts?.metalness !== undefined) owned.metalness = opts.metalness;
    if (opts?.normalScale !== undefined) owned.normalScale.set(opts.normalScale, opts.normalScale);
    owned.side = THREE.FrontSide;
    owned.defines = { ...owned.defines, TB_NO_POINT_LIGHTS: '' };
    const unlink = mats.linkClone(sourceName, owned, {
      preserveColor: true,
      preserveRoughness: opts?.roughness !== undefined,
      preserveMetalness: opts?.metalness !== undefined,
      preserveNormalScale: opts?.normalScale !== undefined,
    });
    disposables.push({ dispose: unlink }, owned);
    return owned;
  };

  // Authentic rough-hewn Iron Age materials for Channel 4473 & adjacent courtyard house.
  const ironStone = linkedMat('evenHaShtiyah', 0xdccdb3, { roughness: 0.92, metalness: 0, normalScale: 0.75 });
  const capstoneStone = linkedMat('evenHaShtiyah', 0xe8dcc7, { roughness: 0.90, metalness: 0, normalScale: 0.65 });
  const plasterMat = linkedMat('altarWhitewash', 0xc8bca6, { roughness: 0.90, metalness: 0, normalScale: 0.25 });
  // Matte compacted earth (zero Third Temple Ritzpah octagons) for flat Iron Age roof & earth-banked shoulders.
  const earthRoofMat = new THREE.MeshStandardMaterial({
    color: 0xa69476, roughness: 0.97, metalness: 0, side: THREE.FrontSide,
  });
  earthRoofMat.defines = { ...earthRoofMat.defines, TB_NO_POINT_LIGHTS: '' };
  disposables.push(earthRoofMat);
  const channelEarth = new THREE.MeshStandardMaterial({
    color: 0xb0a388, roughness: 0.98, metalness: 0, side: THREE.FrontSide,
  });
  channelEarth.defines = { ...channelEarth.defines, TB_NO_POINT_LIGHTS: '' };
  disposables.push(channelEarth);
  const courtyardPave = linkedMat('evenHaShtiyah', 0xe6dac5, { roughness: 0.90, metalness: 0, normalScale: 0.35 });
  const timber = linkedMat('lebanonCedar', 0xbd9b77);
  const runoffWater = new THREE.MeshStandardMaterial({
    color: 0x345864, roughness: 0.50, metalness: 0.0, side: THREE.FrontSide,
  });
  runoffWater.defines = { ...runoffWater.defines, TB_NO_POINT_LIGHTS: '' };
  disposables.push(runoffWater);
  const ceramic = new THREE.MeshStandardMaterial({ color: 0x9c5d3c, roughness: 0.86, side: THREE.FrontSide });
  ceramic.defines = { ...ceramic.defines, TB_NO_POINT_LIGHTS: '' };
  disposables.push(ceramic);

  // Textured carved bedrock & weathered limestone materials for the Givati Defensive Moat & Siloam Dam.
  // Use jerusalemLimestone (warm sunlit stone albedo) instead of dark evenHaShtiyah so moat rims & benches
  // harmonize naturally with the surrounding First Temple walls and Judean hillside.
  const stone = linkedMat('jerusalemLimestone', 0xf0e6d5, { roughness: 0.90, metalness: 0, normalScale: 0.72 });
  const quarryLedge = linkedMat('jerusalemLimestone', 0xe2d5be, { roughness: 0.93, metalness: 0, normalScale: 0.86 });
  const darkBedrock = linkedMat('jerusalemLimestone', 0xc2b299, { roughness: 0.95, metalness: 0, normalScale: 0.92 });
  const hillsideShoulder = linkedMat('jerusalemLimestone', 0xdacbb0, { roughness: 0.96, metalness: 0, normalScale: 0.58 });
  const damStone = mats.jerusalemLimestone;
  const floor = material(mats.altarWhitewash, 0x9e886d);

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
  const ironStoneTile = tileInAmos(TILE_METERS.evenHaShtiyah);
  const plasterTile = tileInAmos(TILE_METERS.altarWhitewash);
  const cedarTile = tileInAmos(TILE_METERS.lebanonCedar);

  const tileFor = (mat: THREE.Material): [number, number] | null => {
    if (mat === stone || mat === damStone) return limestoneTile;
    if (mat === ironStone || mat === capstoneStone || mat === courtyardPave
      || mat === quarryLedge || mat === darkBedrock || mat === hillsideShoulder) return ironStoneTile;
    if (mat === plasterMat || mat === floor) return plasterTile;
    if (mat === timber) return cedarTile;
    return null;
  };
  const mapGeometry = (mat: THREE.Material, geometry: THREE.BufferGeometry): THREE.BufferGeometry => {
    const tile = tileFor(mat);
    return tile ? applyBoxUV(geometry, tile) : geometry.toNonIndexed();
  };
  const box = (mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
    if (x1 <= x0 || y1 <= y0 || z1 <= z0) return;
    const geometry = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)
      .translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    add(mat, mapGeometry(mat, geometry));
    geometry.dispose();
  };
  const slopedBox = (
    mat: THREE.Material,
    x0: number, x1: number,
    z0: number, z1: number,
    yBot0: number, yBot1: number,
    yTop0: number, yTop1: number,
  ): void => {
    const w = x1 - x0;
    const d = z1 - z0;
    if (w <= 0 || d <= 0) return;
    const raw = new THREE.BoxGeometry(w, 1, d);
    const pos = raw.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const tz = (pos.getZ(i) + d * 0.5) / d;
      if (pos.getY(i) > 0) pos.setY(i, yTop0 + (yTop1 - yTop0) * tz);
      else pos.setY(i, yBot0 + (yBot1 - yBot0) * tz);
    }
    raw.translate((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5);
    raw.computeVertexNormals();
    add(mat, mapGeometry(mat, raw));
    raw.dispose();
  };
  const slopedBoxX = (
    mat: THREE.Material,
    x0: number, x1: number,
    z0: number, z1: number,
    yBot0: number, yBot1: number,
    yTop0: number, yTop1: number,
  ): void => {
    const w = x1 - x0;
    const d = z1 - z0;
    if (w <= 0 || d <= 0) return;
    const raw = new THREE.BoxGeometry(w, 1, d);
    const pos = raw.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const tx = (pos.getX(i) + w * 0.5) / w;
      if (pos.getY(i) > 0) pos.setY(i, yTop0 + (yTop1 - yTop0) * tx);
      else pos.setY(i, yBot0 + (yBot1 - yBot0) * tx);
    }
    raw.translate((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5);
    raw.computeVertexNormals();
    add(mat, mapGeometry(mat, raw));
    raw.dispose();
  };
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
    add(mat, mapGeometry(mat, raw));
    raw.dispose();
  };
  const slopedBeam = (
    mat: THREE.Material,
    x0: number, x1: number,
    z0: number, z1: number,
    yTop0: number, yTop1: number,
    thickness: number,
  ): void => {
    slopedBox(mat, x0, x1, z0, z1, yTop0 - thickness, yTop1 - thickness, yTop0, yTop1);
  };

  const mToAmah = (m: number): number => m / AMAH;
  const mzToAmah = (zWorldM: number): number => (zWorldM - FIRST_TEMPLE_Z_SHIFT_M) / AMAH;
  const terrainM = (xWorldM: number, zWorldM: number): number => terrainY(mToAmah(xWorldM), mzToAmah(zWorldM)) * AMAH;
  const smoothstep01 = (a: number, b: number, x: number): number => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  // Channel 4473 — Full 156 m First Temple royal water channel along the Tyropoeon Valley floor
  // directly west of the Givati Defensive Moat and City of David western wall.
  // Smooth, strictly monotonic downhill slope draining southward toward the Siloam Dam.
  {
    const {
      xCenterM, zStartM, zEndM, cutStartM, cutEndM,
      houseBoundsM, southDoorXM, innerHalfWidthM, wallThickM, innerHeightM,
    } = FIRST_TEMPLE_GIVATI_CHANNEL;
    const segM = 2.0;
    const segCount = Math.round((zEndM - zStartM) / segM); // 78 segments = exact 156 m
    const cutStartIdx = Math.round((cutStartM - zStartM) / segM); // 42
    const cutEndIdx = Math.round((cutEndM - zStartM) / segM); // 47 (exclusive -> i = 42..46)
    const inletIdx = cutStartIdx + 2; // 44 (z = 388..390 m)
    const capThickM = 0.32;

    const gMaxM: number[] = [];
    for (let k = 0; k <= segCount; k++) {
      const z = zStartM + k * segM;
      let hi = -Infinity;
      for (const x of [xCenterM - 1.6, xCenterM, xCenterM + 1.6]) {
        for (const dz of [-2.0, 0, 2.0]) {
          hi = Math.max(hi, terrainM(x, z + dz));
        }
      }
      gMaxM.push(hi);
    }

    const targetBedM = gMaxM.map((g, k) => {
      let w = 0;
      if (k >= cutStartIdx - 1 && k <= cutEndIdx + 1) w = 1;
      else if (k >= cutStartIdx - 5 && k < cutStartIdx - 1) w = smoothstep01(cutStartIdx - 5, cutStartIdx - 1, k);
      else if (k > cutEndIdx + 1 && k <= cutEndIdx + 5) w = 1 - smoothstep01(cutEndIdx + 1, cutEndIdx + 5, k);
      // Covered stretches sit partially subterranean (-0.42 m); cutaway clears all terrain triangles (+0.36 m).
      return g - 0.42 + w * 0.78;
    });
    const bedM = new Array<number>(segCount + 1);
    bedM[segCount] = targetBedM[segCount]!;
    for (let k = segCount - 1; k >= 0; k--) {
      bedM[k] = Math.max(targetBedM[k]!, bedM[k + 1]! + 0.025);
    }

    const inWestM = xCenterM - innerHalfWidthM; // -80.60 m (1.20 m clear internal width)
    const inEastM = xCenterM + innerHalfWidthM; // -79.40 m
    const outWestM = inWestM - wallThickM; // -81.02 m
    const outEastM = inEastM + wallThickM; // -78.98 m
    const inWest = mToAmah(inWestM);
    const inEast = mToAmah(inEastM);
    const outWest = mToAmah(outWestM);
    const outEast = mToAmah(outEastM);

    const inletZ0M = 388.45;
    const inletZ1M = 389.55;

    for (let i = 0; i < segCount; i++) {
      const z0M = zStartM + i * segM;
      const z1M = z0M + segM;
      const z0 = mzToAmah(z0M);
      const z1 = mzToAmah(z1M);
      const b0 = mToAmah(bedM[i]!);
      const b1 = mToAmah(bedM[i + 1]!);
      const foot = mToAmah(Math.min(bedM[i]!, bedM[i + 1]!) - 1.8);
      const wallTop0 = mToAmah(bedM[i]! + innerHeightM);
      const wallTop1 = mToAmah(bedM[i + 1]! + innerHeightM);

      // Plastered conduit bed strictly between inner wall faces (zero overlap with walls).
      slopedBox(plasterMat, inWest, inEast, z0, z1, mToAmah(bedM[i]! - 0.35), mToAmah(bedM[i + 1]! - 0.35), b0, b1);

      // East channel wall.
      slopedBox(ironStone, inEast, outEast, z0, z1, foot, foot, wallTop0, wallTop1);

      // West channel wall (real plastered side-inlet opening at i = inletIdx).
      if (i === inletIdx) {
        const iz0 = mzToAmah(inletZ0M);
        const iz1 = mzToAmah(inletZ1M);
        const tMid = 0.5;
        const bedMidM = bedM[i]! + (bedM[i + 1]! - bedM[i]!) * tMid;
        // Solid jamb segments north and south of inlet hole.
        const t0 = (inletZ0M - z0M) / segM;
        const t1 = (inletZ1M - z0M) / segM;
        slopedBox(ironStone, outWest, inWest, z0, iz0, foot, foot, wallTop0, mToAmah(bedM[i]! + (bedM[i + 1]! - bedM[i]!) * t0 + innerHeightM));
        slopedBox(ironStone, outWest, inWest, iz1, z1, foot, foot, mToAmah(bedM[i]! + (bedM[i + 1]! - bedM[i]!) * t1 + innerHeightM), wallTop1);
        // Plastered inlet sill & splash throat + overhead stone lintel.
        const sillM = bedMidM + 0.14;
        box(plasterMat, outWest, inWest - mToAmah(0.02), foot, mToAmah(sillM), iz0, iz1);
        box(plasterMat, inWest - mToAmah(0.06), inWest + mToAmah(0.03), mToAmah(bedMidM - 0.02), mToAmah(sillM + 0.02), iz0, iz1);
        box(ironStone, outWest, inWest, mToAmah(bedMidM + 0.85), mToAmah(bedMidM + innerHeightM), iz0, iz1);
      } else {
        slopedBox(ironStone, outWest, inWest, z0, z1, foot, foot, wallTop0, wallTop1);
      }

      const inCutaway = i >= cutStartIdx && i < cutEndIdx;
      if (!inCutaway) {
        // Sloped Iron Age flat limestone capstones with slight deterministic edge jitter & 2.5 cm joint gaps.
        const jW = (((i * 7) % 5) - 2) * 0.018;
        const jE = (((i * 11) % 5) - 2) * 0.018;
        const zGap = mToAmah(0.0125);
        const capB0 = mToAmah(bedM[i]! + innerHeightM - 0.02);
        const capB1 = mToAmah(bedM[i + 1]! + innerHeightM - 0.02);
        const capT0 = mToAmah(bedM[i]! + innerHeightM - 0.02 + capThickM);
        const capT1 = mToAmah(bedM[i + 1]! + innerHeightM - 0.02 + capThickM);
        slopedBox(capstoneStone, mToAmah(outWestM - 0.12 + jW), mToAmah(outEastM + 0.12 + jE), z0 + zGap, z1 - zGap, capB0, capB1, capT0, capT1);
      } else if (i !== inletIdx) {
        // 4 displaced capstones resting cleanly on the east bank, strictly east of outEastM (-78.98 m).
        const slabX0M = -78.30;
        const slabX1M = -76.02;
        const slabW = mToAmah(slabX1M - slabX0M);
        const slabD = mToAmah(segM - 0.08);
        const slabH = mToAmah(0.34);
        const cxM = (slabX0M + slabX1M) * 0.5 + (((i * 3) % 3) - 1) * 0.06;
        const czM = z0M + segM * 0.5;
        let cornerMaxM = -Infinity;
        for (const sx of [slabX0M, slabX1M]) {
          for (const sz of [z0M + 0.04, z1M - 0.04]) {
            cornerMaxM = Math.max(cornerMaxM, terrainM(sx, sz));
          }
        }
        const cy = mToAmah(cornerMaxM - 0.04 + 0.17);
        const rotY = (((i * 13) % 7) - 3) * 0.022;
        const raw = new THREE.BoxGeometry(slabW, slabH, slabD);
        const mapped = applyBoxUV(raw, ironStoneTile);
        mapped.rotateY(rotY);
        mapped.translate(mToAmah(cxM), cy, mzToAmah(czM));
        add(capstoneStone, mapped);
        raw.dispose();
      }

      // Damp rainwater runoff trickle along the exposed cutaway trench.
      if (i >= cutStartIdx - 1 && i <= cutEndIdx) {
        slopedBox(
          runoffWater,
          mToAmah(xCenterM - 0.42), mToAmah(xCenterM + 0.42),
          z0, z1,
          mToAmah(bedM[i]! + 0.008), mToAmah(bedM[i + 1]! + 0.008),
          mToAmah(bedM[i]! + 0.048), mToAmah(bedM[i + 1]! + 0.048),
        );
      }

      // Earth-banked hillside shoulders burying the covered conduit smoothly into the Tyropoeon slope.
      if (i < cutStartIdx - 1 || i >= cutEndIdx + 1) {
        const zA = z0 - mToAmah(0.02);
        const zB = z1 + mToAmah(0.02);
        const shBot = foot;
        const wOuterM = outWestM - 2.4;
        const eOuterM = outEastM + 2.4;
        // Taper collar crest softly at north/south portals and cutaway approaches so no vertical dirt walls appear.
        const shoulderLift = (idx: number): number => {
          if (idx === 0 || idx === segCount) return 0.35;
          if (idx === cutStartIdx - 1 || idx === cutEndIdx + 1) return 0.22;
          return 0.86;
        };
        const h0 = shoulderLift(i);
        const h1 = shoulderLift(i + 1);
        const wY0 = bedM[i]! + h0;
        const wY1 = bedM[i + 1]! + h1;
        slopedCollar(
          channelEarth, mToAmah(wOuterM), outWest, zA, zB,
          mToAmah(terrainM(wOuterM, z0M) - 0.65), mToAmah(wY0),
          mToAmah(terrainM(wOuterM, z1M) - 0.65), mToAmah(wY1),
          shBot,
        );
        slopedCollar(
          channelEarth, outEast, mToAmah(eOuterM), zA, zB,
          mToAmah(bedM[i]! + h0), mToAmah(terrainM(eOuterM, z0M) - 0.65),
          mToAmah(bedM[i + 1]! + h1), mToAmah(terrainM(eOuterM, z1M) - 0.65),
          shBot,
        );
      }
    }

    // Recessed subterranean portal throats & stone headwall collars at north (300 m) and south (456 m) ends.
    for (const [zEnd, dir, bedEndM] of [[zStartM, 1, bedM[0]!], [zEndM, -1, bedM[segCount]!]] as const) {
      const zFace = mzToAmah(zEnd);
      const zIn = mzToAmah(zEnd + dir * 0.40);
      const zHeadOut = mzToAmah(zEnd - dir * 0.18);
      const zMinT = Math.min(zFace, zIn);
      const zMaxT = Math.max(zFace, zIn);
      const zMinH = Math.min(zFace, zHeadOut);
      const zMaxH = Math.max(zFace, zHeadOut);
      const pFoot = mToAmah(bedEndM - 1.8);
      // Dark interior shadow plug suggesting continuous subterranean continuation.
      box(darkBedrock, inWest, inEast, mToAmah(bedEndM + 0.02), mToAmah(bedEndM + innerHeightM - 0.02), zMinT, zMaxT);
      // Keyed limestone portal framing collar. The jambs lap 2 cm over the walls, and the capstone stands out 2 cm over the jambs.
      const lap = mToAmah(0.02);
      box(ironStone, mToAmah(outWestM - 0.55), outWest + lap, pFoot, mToAmah(bedEndM + innerHeightM + 0.34), zMinH, zMaxH);
      box(ironStone, outEast - lap, mToAmah(outEastM + 0.55), pFoot, mToAmah(bedEndM + innerHeightM + 0.34), zMinH, zMaxH);
      box(capstoneStone, mToAmah(outWestM - 0.65), mToAmah(outEastM + 0.65), mToAmah(bedEndM + innerHeightM - 0.02), mToAmah(bedEndM + innerHeightM + 0.38), zMinH - lap, zMaxH + lap);
    }

    // Adjacent elite First Temple courtyard house (uphill west of the cutaway) with U-shaped plastered side drain.
    const [hx0M, hx1M, hz0M, hz1M] = houseBoundsM;
    let hMaxM = -Infinity;
    let hMinM = Infinity;
    for (let x = hx0M; x <= hx1M; x += 0.5) {
      for (let z = hz0M; z <= hz1M; z += 0.5) {
        const y = terrainM(x, z);
        hMaxM = Math.max(hMaxM, y);
        hMinM = Math.min(hMinM, y);
      }
    }
    const bedInletM = bedM[inletIdx]!;
    const terraceM = Math.max(hMaxM + 0.35, bedInletM + 0.75);
    const terrace = mToAmah(terraceM);
    const hFoot = mToAmah(hMinM - 1.5);
    const hx0 = mToAmah(hx0M);
    const hx1 = mToAmah(hx1M);
    const hz0 = mzToAmah(hz0M);
    const hz1 = mzToAmah(hz1M);
    const wingX1M = -88.2;
    const wingX1 = mToAmah(wingX1M);
    const wallT = mToAmah(0.45);
    const wingTop = mToAmah(terraceM + 3.3);
    const courtWallTop = mToAmah(terraceM + 1.75);
    const copingTop = mToAmah(terraceM + 1.87);

    // Deep masonry foundation podium sealed flush to terrace level (zero perimeter slot) & limestone courtyard paving.
    box(ironStone, hx0, hx1, hFoot, terrace, hz0, hz1);
    box(courtyardPave, wingX1, mToAmah(hx1M - 0.45), mToAmah(terraceM - 0.04), mToAmah(terraceM + 0.02), mzToAmah(hz0M + 0.45), mzToAmah(hz1M - 0.45));

    // West covered two-room residential wing (x = -92.0..-88.2 m), seated tightly on terrace.
    const wingWallBase = mToAmah(terraceM - 0.02);
    box(ironStone, hx0, hx0 + wallT, wingWallBase, wingTop, hz0, hz1); // west outer wall
    box(ironStone, hx0 + wallT, wingX1, wingWallBase, wingTop, hz0, hz0 + wallT); // north outer wall
    box(ironStone, hx0 + wallT, wingX1, wingWallBase, wingTop, hz1 - wallT, hz1); // south outer wall
    // Interior partition dividing the wing into two rooms.
    box(ironStone, hx0 + wallT, wingX1 - wallT, wingWallBase, mToAmah(terraceM + 3.02), mzToAmah(388.8), mzToAmah(389.2));
    // East wing facade facing the courtyard, with two framed doorways (384.6..386.0 & 391.4..392.8).
    const doorSpans: readonly [number, number][] = [[384.6, 386.0], [391.4, 392.8]];
    const doorTop = mToAmah(terraceM + 2.15);
    let cursorZ = hz0M + 0.45;
    for (const [d0M, d1M] of doorSpans) {
      box(ironStone, wingX1 - wallT, wingX1, wingWallBase, wingTop, mzToAmah(cursorZ), mzToAmah(d0M));
      box(timber, wingX1 - wallT - mToAmah(0.03), wingX1 + mToAmah(0.03), doorTop, mToAmah(terraceM + 2.38), mzToAmah(d0M - 0.08), mzToAmah(d1M + 0.08));
      box(ironStone, wingX1 - wallT, wingX1, mToAmah(terraceM + 2.38), wingTop, mzToAmah(d0M), mzToAmah(d1M));
      cursorZ = d1M;
    }
    box(ironStone, wingX1 - wallT, wingX1, wingWallBase, wingTop, mzToAmah(cursorZ), mzToAmah(hz1M - 0.45));

    // Projecting Lebanon-cedar rafters, solid stone rafter-pocket backing, compacted-earth flat roof & low parapet coping.
    box(ironStone, wingX1 - wallT, wingX1, mToAmah(terraceM + 3.02), mToAmah(terraceM + 3.28), hz0, hz1);
    for (let zM = hz0M + 0.75; zM < hz1M - 0.55; zM += 1.05) {
      box(timber, mToAmah(hx0M + 0.35), mToAmah(wingX1M + 0.30), mToAmah(terraceM + 3.02), mToAmah(terraceM + 3.24), mzToAmah(zM), mzToAmah(zM + 0.20));
    }
    const rX0 = mToAmah(hx0M + 0.45);
    const rX1 = mToAmah(wingX1M + 0.15);
    const rZ0 = mzToAmah(hz0M + 0.35);
    const rZ1 = mzToAmah(hz1M - 0.35);
    box(earthRoofMat, rX0, rX1, mToAmah(terraceM + 3.24), mToAmah(terraceM + 3.44), rZ0, rZ1);
    const roofParT = mToAmah(0.32);
    const roofParTop = mToAmah(terraceM + 3.86);
    box(ironStone, rX0, rX1, mToAmah(terraceM + 3.44), roofParTop, rZ0, rZ0 + roofParT);
    box(ironStone, rX0, rX1, mToAmah(terraceM + 3.44), roofParTop, rZ1 - roofParT, rZ1);
    box(ironStone, rX0, rX0 + roofParT, mToAmah(terraceM + 3.44), roofParTop, rZ0 + roofParT, rZ1 - roofParT);
    box(ironStone, rX1 - roofParT, rX1, mToAmah(terraceM + 3.44), roofParTop, rZ0 + roofParT, rZ1 - roofParT);

    // Courtyard perimeter walls (north, south with separate pedestrian entrance, east with drain opening).
    box(ironStone, wingX1, hx1, wingWallBase, courtWallTop, hz0, hz0 + wallT);
    box(capstoneStone, wingX1, hx1 + mToAmah(0.05), courtWallTop, copingTop, hz0 - mToAmah(0.04), hz0 + wallT + mToAmah(0.04));

    const [sd0M, sd1M] = southDoorXM;
    const sd0 = mToAmah(sd0M);
    const sd1 = mToAmah(sd1M);
    box(ironStone, wingX1, sd0, wingWallBase, courtWallTop, hz1 - wallT, hz1);
    box(ironStone, sd1, hx1, wingWallBase, courtWallTop, hz1 - wallT, hz1);
    box(capstoneStone, wingX1, sd0, courtWallTop, copingTop, hz1 - wallT - mToAmah(0.04), hz1 + mToAmah(0.04));
    box(capstoneStone, sd1, hx1 + mToAmah(0.05), courtWallTop, copingTop, hz1 - wallT - mToAmah(0.04), hz1 + mToAmah(0.04));
    // Taller framed doorway jamb pilasters + 6 grounded exterior limestone entry steps with stepped cheek walls.
    const jambTop = mToAmah(terraceM + 2.08);
    box(capstoneStone, sd0 - mToAmah(0.18), sd0 + mToAmah(0.06), wingWallBase, jambTop, hz1 - wallT - mToAmah(0.06), hz1 + mToAmah(0.06));
    box(capstoneStone, sd1 - mToAmah(0.06), sd1 + mToAmah(0.18), wingWallBase, jambTop, hz1 - wallT - mToAmah(0.06), hz1 + mToAmah(0.06));
    const stepCount = 6;
    const stepRunM = 0.42;
    const stepEndZM = hz1M + stepCount * stepRunM;
    const stepGroundM = Math.min(terrainM(sd0M, stepEndZM), terrainM(sd1M, stepEndZM));
    const stepFoot = mToAmah(stepGroundM - 0.8);
    const stepRiseM = Math.max(0.20, (terraceM - stepGroundM) / stepCount);
    for (let s = 0; s < stepCount; s++) {
      const sz0 = mzToAmah(hz1M + s * stepRunM);
      const sz1 = mzToAmah(hz1M + (s + 1) * stepRunM);
      const treadTopM = terraceM - (s + 0.65) * stepRiseM;
      const treadTop = mToAmah(treadTopM);
      const cheekTop = mToAmah(treadTopM + 0.50);
      box(courtyardPave, sd0, sd1, stepFoot, treadTop, sz0, sz1);
      box(ironStone, sd0 - mToAmah(0.22), sd0, stepFoot, cheekTop, sz0, sz1);
      box(ironStone, sd1, sd1 + mToAmah(0.22), stepFoot, cheekTop, sz0, sz1);
    }

    // East courtyard wall split cleanly around the drainage opening (388.45..389.55 m) with lintel above.
    const drainZ0 = mzToAmah(inletZ0M);
    const drainZ1 = mzToAmah(inletZ1M);
    box(ironStone, hx1 - wallT, hx1, wingWallBase, courtWallTop, hz0 + wallT, drainZ0);
    box(ironStone, hx1 - wallT, hx1, wingWallBase, courtWallTop, drainZ1, hz1 - wallT);
    box(ironStone, hx1 - wallT, hx1, mToAmah(terraceM + 0.55), courtWallTop, drainZ0, drainZ1);
    box(capstoneStone, hx1 - wallT - mToAmah(0.04), hx1 + mToAmah(0.05), courtWallTop, copingTop, hz0 + wallT, hz1 - wallT);

    // Recessed courtyard catch-basin feeding the downhill U-shaped plastered side gutter.
    const basinX0 = mToAmah(-84.95);
    const basinX1 = hx1 - wallT;
    box(plasterMat, basinX0, hx1, mToAmah(terraceM - 0.14), mToAmah(terraceM + 0.025), mzToAmah(388.45), mzToAmah(389.55));
    box(ironStone, basinX0 - mToAmah(0.14), basinX1, wingWallBase, mToAmah(terraceM + 0.24), mzToAmah(388.25), mzToAmah(388.45));
    box(ironStone, basinX0 - mToAmah(0.14), basinX1, wingWallBase, mToAmah(terraceM + 0.24), mzToAmah(389.55), mzToAmah(389.75));
    box(ironStone, basinX0 - mToAmah(0.14), basinX0, wingWallBase, mToAmah(terraceM + 0.24), mzToAmah(388.45), mzToAmah(389.55));
    box(runoffWater, basinX0 + mToAmah(0.08), hx1, mToAmah(terraceM + 0.026), mToAmah(terraceM + 0.050), mzToAmah(388.62), mzToAmah(389.38));

    // True U-shaped hollow plastered side gutter sloping downhill from x = -83.5 to -80.60 m.
    const gutterY0M = terraceM + 0.025;
    const gutterY1M = bedInletM + 0.14;
    const gX0 = hx1;
    const gX1 = inWest;
    slopedBoxX(plasterMat, gX0, gX1, mzToAmah(388.62), mzToAmah(389.38), mToAmah(gutterY0M - 0.90), mToAmah(gutterY1M - 0.90), mToAmah(gutterY0M), mToAmah(gutterY1M));
    slopedBoxX(ironStone, gX0, gX1, mzToAmah(388.40), mzToAmah(388.62), mToAmah(gutterY0M - 0.90), mToAmah(gutterY1M - 0.90), mToAmah(gutterY0M + 0.30), mToAmah(gutterY1M + 0.30));
    slopedBoxX(ironStone, gX0, gX1, mzToAmah(389.38), mzToAmah(389.60), mToAmah(gutterY0M - 0.90), mToAmah(gutterY1M - 0.90), mToAmah(gutterY0M + 0.30), mToAmah(gutterY1M + 0.30));
    slopedBoxX(runoffWater, gX0, gX1, mzToAmah(388.72), mzToAmah(389.28), mToAmah(gutterY0M + 0.008), mToAmah(gutterY1M + 0.008), mToAmah(gutterY0M + 0.048), mToAmah(gutterY1M + 0.048));

    // 7 terracotta pithos storage jars (echoing Building 100 wine jars) aligned along the inner veranda, clear of doorways.
    const profile = [[0, 0], [0.29, 0], [0.42, 0.28], [0.45, 0.69],
      [0.31, 1.04], [0.18, 1.14], [0.18, 1.27], [0.23, 1.29],
      [0.22, 1.36], [0.15, 1.36], [0.14, 1.24], [0, 1.17]];
    const jarZsM = [383.4, 386.8, 387.8, 388.9, 390.0, 393.6, 394.7];
    for (let i = 0; i < jarZsM.length; i++) {
      add(
        ceramic,
        new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 12)
          .translate(mToAmah(-87.6 + (i % 2) * 0.45), terrace - 0.018, mzToAmah(jarZsM[i]!)),
      );
    }
  }

  const flush = (sourceId: string, target: THREE.Group = group, castShadow = false): void => {
    for (const [mat, parts] of batches) {
      const geometry = mergeGeometries(parts);
      for (const part of parts) part.dispose();
      if (!geometry) throw new Error('Could not batch First Temple archaeology geometry');
      disposables.push(geometry);
      const mesh = tagSource(new THREE.Mesh(geometry, mat), sourceId);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      target.add(mesh);
    }
    batches.clear();
  };
  const channelGroup = new THREE.Group();
  channelGroup.name = 'givatiFirstTempleChannel';
  tagSource(channelGroup, SOURCE_ID);
  group.add(channelGroup);
  flush(SOURCE_ID, channelGroup, true);

  // First Temple Givati dry rock-cut defensive moat sunken directly into the carved terrain ridge.
  // Spans x ∈ [-59.5, 58.0] m from the Solomonic western blocking curtain wall to the rock scarp of its
  // eastern end, with flush bedrock rim collars, northern acropolis parapet, western
  // Tyropoeon rock-cut chute, and an Iron Age guarded cedar-timber trestle crossing.
  const moatGroup = new THREE.Group();
  moatGroup.name = 'givatiFirstTempleMoat';
  tagSource(moatGroup, MOAT_SOURCE_ID);
  group.add(moatGroup);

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
    // The layers of rock in a bay lie inside one another. Each ends 2 cm apart from the next, so no two ends share a plane, and
    // each runs into whatever stands beside the bay: the next bay, the wall in the west or the scarp in the east.
    const layer = (k: number): readonly [number, number] => [bx0 - (k + 1) * mToAmah(0.02), bx1 + (k + 1) * mToAmah(0.02)];

    let northRim = -Infinity;
    let southRim = -Infinity;
    for (let ix = 0; ix <= 4; ix++) {
      const x = mToAmah(bx0M + (bayWidthM * ix) / 4);
      for (const zm of [324.5, 326.5]) northRim = Math.max(northRim, terrainY(x, mzToAmah(zm)));
      for (const zm of [357.5, 359.5]) southRim = Math.max(southRim, terrainY(x, mzToAmah(zm)));
    }

    const bayFloor = southRim - mToAmah(FIRST_TEMPLE_MOAT_DEPTH_M);
    const bayMin = bayFloor - mToAmah(8.5);
    const northCrest = northRim + mToAmah(0.25);
    const southCrest = southRim + mToAmah(0.20);
    const northLedgeMid = bayFloor + (northCrest - bayFloor) * 0.34;
    const northLedgeTop = bayFloor + (northCrest - bayFloor) * 0.56;
    const southLedgeMid = bayFloor + (southCrest - bayFloor) * 0.36;
    const southLedgeTop = bayFloor + (southCrest - bayFloor) * 0.62;

    // Central quarried bedrock trench floor + weathered rock-cut curb benches (warm carved limestone, no dark banding).
    const zChasmN = mzToAmah(334.6);
    const zChasmS = mzToAmah(349.4);
    box(darkBedrock, ...layer(0), bayMin, bayFloor, mzToAmah(330.5), mzToAmah(353.5));
    box(quarryLedge, ...layer(0), bayFloor, bayFloor + mToAmah(0.42), zChasmN - mToAmah(0.9), zChasmN);
    box(quarryLedge, ...layer(0), bayFloor, bayFloor + mToAmah(0.42), zChasmS, zChasmS + mToAmah(0.9));
    // Staggered quarried bedrock shelf outcrops along chasm edges & floor seams (keeping z = 342 central floor clear).
    const isEastEndBay = b === moatBays - 1;
    const offA = ((b * 7) % 3) * 0.45;
    if (!isEastEndBay) {
      box(stone, mToAmah(bx0M + 1.2 + offA), mToAmah(bx0M + 5.8 + offA), bayFloor - mToAmah(0.05), bayFloor + mToAmah(0.26), zChasmN, zChasmN + mToAmah(0.95));
    }
    const offB = ((b * 5 + 1) % 3) * 0.55;
    box(stone, mToAmah(bx1M - 6.0 - offB), mToAmah(bx1M - 1.2 - offB), bayFloor - mToAmah(0.05), bayFloor + mToAmah(0.22), zChasmS - mToAmah(0.95), zChasmS);
    // Subtle quarried limestone extraction ribs along the trench floor flanks (strictly clear of bridge piers & z = 342).
    const ribX0M = bx0M + 2.4 + ((b * 5) % 4) * 0.9;
    const ribX1M = Math.min(bx1M - 1.4, ribX0M + 3.6);
    if (ribX1M > ribX0M + 1.0 && (ribX1M < FIRST_TEMPLE_MOAT_BRIDGE.xCenterM - 4.0 || ribX0M > FIRST_TEMPLE_MOAT_BRIDGE.xCenterM + 4.0)) {
      if (!isEastEndBay) {
        box(quarryLedge, mToAmah(ribX0M), mToAmah(ribX1M), bayFloor - mToAmah(0.04), bayFloor + mToAmah(0.14), mzToAmah(336.4), mzToAmah(338.2));
      }
      box(quarryLedge, mToAmah(ribX0M + 0.6), mToAmah(Math.min(bx1M - 0.8, ribX1M + 0.6)), bayFloor - mToAmah(0.04), bayFloor + mToAmah(0.14), mzToAmah(345.8), mzToAmah(347.6));
    }
    // At the eastern rock-cut cliff foot, raise a stepped quarry bench flush into the eastern scarp (x ∈ [51.5, 55.64])
    // and a lower cliff-foot ledge east of x = 54.75 so the coarse stride-2 eastern slope triangle has 0.000 m penetration
    // into the moat floor while preserving >= 9 m central depth along x <= 54.5 at z = 342.
    if (isEastEndBay) {
      box(quarryLedge, mToAmah(51.5), mToAmah(55.64), bayFloor + mToAmah(0.01), bayFloor + mToAmah(1.25), zChasmN + mToAmah(0.02), mzToAmah(341.8));
      box(quarryLedge, mToAmah(54.75), mToAmah(55.66), bayFloor + mToAmah(0.02), bayFloor + mToAmah(0.55), mzToAmah(341.76), mzToAmah(343.6));
    }

    // Lower stepped quarry benches flanking the central chasm.
    box(quarryLedge, ...layer(1), bayFloor, bayFloor + mToAmah(0.95), mzToAmah(330.8), mzToAmah(333.8));
    box(quarryLedge, ...layer(2), bayFloor, bayFloor + mToAmah(1.85), mzToAmah(330.2), mzToAmah(332.2));
    box(quarryLedge, ...layer(1), bayFloor, bayFloor + mToAmah(0.9), mzToAmah(350.2), mzToAmah(353.2));
    box(quarryLedge, ...layer(2), bayFloor, bayFloor + mToAmah(1.7), mzToAmah(351.8), mzToAmah(353.8));

    // Sheer north Ophel rock-cut cliff scarp (~12 m drop) facing southward into the chasm.
    box(darkBedrock, ...layer(3), bayMin, northLedgeMid, mzToAmah(moatZ0M), mzToAmah(331.0));
    box(quarryLedge, ...layer(4), bayMin, northLedgeTop, mzToAmah(moatZ0M), mzToAmah(329.8));
    box(stone, ...layer(1), northLedgeTop, northCrest, mzToAmah(moatZ0M), mzToAmah(328.6));
    box(quarryLedge, ...layer(2), northCrest - mToAmah(0.5), northCrest + mToAmah(0.14), mzToAmah(325.4), mzToAmah(328.4));

    // Sheer south City of David rock-cut cliff scarp (~7 m drop) facing northward into the chasm.
    box(darkBedrock, ...layer(3), bayMin, southLedgeMid, mzToAmah(353.0), mzToAmah(moatZ1M));
    box(quarryLedge, ...layer(4), bayMin, southLedgeTop, mzToAmah(354.2), mzToAmah(moatZ1M));
    box(stone, ...layer(1), southLedgeTop, southCrest, mzToAmah(355.4), mzToAmah(moatZ1M));
    box(quarryLedge, ...layer(2), southCrest - mToAmah(0.5), southCrest + mToAmah(0.14), mzToAmah(355.6), mzToAmah(358.6));

    // Narrow 2.5 m quarried bedrock cliff brow + textured weathered limestone rim apron tucked -0.95 m under terrain.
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
    // Slope outer rim aprons cleanly beneath BOTH fine and coarse carved terrain rims (0 exposed cliff edges or undersides).
    const nOutL = terrainY(xL, mzToAmah(315)) - mToAmah(10.8);
    const nOutR = terrainY(xR, mzToAmah(315)) - mToAmah(10.8);
    const sOutL = terrainY(xL, mzToAmah(368.5)) - mToAmah(11.4);
    const sOutR = terrainY(xR, mzToAmah(368.5)) - mToAmah(11.4);
    slopedCollar(hillsideShoulder, ...layer(5), mzToAmah(315), mzToAmah(323.5), nOutL, nOutR, nBrowL, nBrowR, bayMin);
    slopedCollar(quarryLedge, ...layer(3), mzToAmah(323.5), mzToAmah(moatZ0M), nBrowL, nBrowR, nEdgeL, nEdgeR, bayMin);
    slopedCollar(quarryLedge, ...layer(3), mzToAmah(moatZ1M), mzToAmah(360.5), sEdgeL, sEdgeR, sBrowL, sBrowR, bayMin);
    slopedCollar(hillsideShoulder, ...layer(5), mzToAmah(360.5), mzToAmah(368.5), sBrowL, sBrowR, sOutL, sOutR, bayMin);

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
    const wFloor = wSouth - mToAmah(FIRST_TEMPLE_MOAT_DEPTH_M);
    const wMin = wFloor - mToAmah(8.5);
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
      terrainY(wxL, mzToAmah(315)) - mToAmah(10.8), terrainY(wxR, mzToAmah(315)) - mToAmah(10.8),
      terrainY(wxL, mzToAmah(325.5)) - mToAmah(10.4), wNorth - mToAmah(0.15), wMin,
    );
    slopedCollar(
      hillsideShoulder, wxL, wxR, mzToAmah(358.5), mzToAmah(368.5),
      terrainY(wxL, mzToAmah(358.5)) - mToAmah(4.4), wSouth - mToAmah(0.15),
      terrainY(wxL, mzToAmah(368.5)) - mToAmah(11.4), terrainY(wxR, mzToAmah(368.5)) - mToAmah(11.4), wMin,
    );
    // The rock scarp of the eastern end, from the floor to the rim. The slope to the Kidron goes on behind it. The ground is
    // carved as far as x = 74, so the rock lies over it there and slopes cleanly under both fine & coarse carved terrain at x = 76.
    const eSouth = terrainY(mToAmah(58), mzToAmah(358.5));
    const eFloor = eSouth - mToAmah(FIRST_TEMPLE_MOAT_DEPTH_M);
    const eMin = eFloor - mToAmah(8.5);
    const eCrest = terrainY(mToAmah(58), mzToAmah(342));
    box(darkBedrock, mToAmah(55.6), mToAmah(58.2), eMin, eFloor + (eCrest - eFloor) * 0.3, mzToAmah(330.4), mzToAmah(353.6));
    box(quarryLedge, mToAmah(56.8), mToAmah(58.3), eMin, eFloor + (eCrest - eFloor) * 0.58, mzToAmah(329.6), mzToAmah(354.4));
    const scarpX = [58, 63, 68, 72, 76];
    const scarpZ = [325.5, 330, 334, 338, 342, 347, 352, 358.5];
    const scarpY = (x: number, z: number) =>
      terrainY(mToAmah(x), mzToAmah(z)) + mToAmah(x < 72 ? 0.22 : x < 76 ? -1.8 : -9.8);
    for (let i = 1; i < scarpX.length; i++) for (let j = 1; j < scarpZ.length; j++) {
      const [x0, x1, z0, z1] = [scarpX[i - 1]!, scarpX[i]!, scarpZ[j - 1]!, scarpZ[j]!];
      slopedCollar(i === 1 ? quarryLedge : hillsideShoulder, mToAmah(x0), mToAmah(x1), mzToAmah(z0), mzToAmah(z1),
        scarpY(x0, z0), scarpY(x1, z0), scarpY(x0, z1), scarpY(x1, z1), eMin);
    }
    const exL = mToAmah(58.0);
    const exR = mToAmah(76.0);
    slopedCollar(
      hillsideShoulder, exL, exR, mzToAmah(315), mzToAmah(325.5),
      terrainY(exL, mzToAmah(315)) - mToAmah(10.8), terrainY(exR, mzToAmah(315)) - mToAmah(10.8),
      terrainY(exL, mzToAmah(325.5)) + mToAmah(0.12), terrainY(exR, mzToAmah(325.5)) - mToAmah(9.8), eMin,
    );
    slopedCollar(
      hillsideShoulder, exL, exR, mzToAmah(358.5), mzToAmah(368.5),
      eSouth + mToAmah(0.12), terrainY(exR, mzToAmah(358.5)) - mToAmah(9.8),
      terrainY(exL, mzToAmah(368.5)) - mToAmah(11.4), terrainY(exR, mzToAmah(368.5)) - mToAmah(11.4), eMin,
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
    const pierFoot = mToAmah(grades.floorY - 8.5);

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
  const base = (SHILOACH.rim - 6.8) / AMAH;
  const crest = (SHILOACH.rim + 2.2) / AMAH;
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
  for (const [left, right] of [[west + 2, (SHILOACH_INLET.x - INLET_HALF) / AMAH], [(SHILOACH_INLET.x + INLET_HALF) / AMAH, east - 2]]) {
    box(damStone, left, right, damFoot, waterY + 0.8, basinNorth, basinNorth + 2);
  }
  const water = new THREE.MeshStandardMaterial({
    color: 0x277b88, roughness: 0.27, side: THREE.FrontSide,
  });
  water.defines = { ...water.defines, TB_NO_POINT_LIGHTS: '' };
  disposables.push(water);
  add(water, new THREE.PlaneGeometry(east - west - 4, damNorth - basinNorth - 2)
    .rotateX(-Math.PI / 2).translate((west + east) / 2, waterY, (basinNorth + 2 + damNorth) / 2));
  flush('siloam_first_temple_dam');
  return { group, channelGroup, disposables };
}
