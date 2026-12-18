import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH } from '../data/dimensions';
import { terrainHeightAt } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { applyBoxUV, TILE_METERS, type MaterialLibrary as Materials } from '../materials/textures';

const SOURCE_ID = 'givati_first_temple_channel';
const channelX = -74;
const channelStart = 258;
const slabLength = 2.4;
const slabCount = 70;
const inspection = 30;

const FIRST_TEMPLE_Z_SHIFT_M = 15;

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
  const stone = material(mats.jerusalemLimestone, 0xe7d3b5);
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
    add(mat, mat === stone || mat === damStone ? applyBoxUV(geometry, limestoneTile) : geometry.toNonIndexed());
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

  const flush = (sourceId: string): void => {
    for (const [mat, parts] of batches) {
      const geometry = mergeGeometries(parts);
      for (const part of parts) part.dispose();
      if (!geometry) throw new Error('Could not batch First Temple archaeology geometry');
      disposables.push(geometry);
      const mesh = tagSource(new THREE.Mesh(geometry, mat), sourceId);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    batches.clear();
  };
  flush(SOURCE_ID);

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
