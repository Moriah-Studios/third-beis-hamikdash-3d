import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { weldIndexedGeometry } from '../engine/indexedGeometry';
import { terrainHeightAt } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { enableFlagstoneRelief } from '../materials/shaders';
import { applyBoxUV, TILE_METERS, type MaterialLibrary as Materials } from '../materials/textures';

/** The straight stretch of the 1-to-1 Pilgrimage Road beside the exhibit, in world metres (`PILGRIMAGE_PATH` in jerusalemCity.ts), and the outer face of its curb. */
const ROAD = { from: [-123.0, 535.0], to: [-125.0, 505.0], curb: 8.6 / 2 + 0.9 } as const;

/**
 * Roadside exhibit in world metres: a masonry terrace against the eastern curb of the Pilgrimage Road. The open section is for viewing from it.
 * It is built along +Z and then turned to stand parallel to the road.
 */
export function buildSecondTempleArchaeology(
  mats: Materials,
  terrainY = terrainHeightAt,
): { group: THREE.Group; disposables: Array<{ dispose(): void }> } {
  const sourceId = 'pilgrimage_road_measures';
  const group = tagSource(new THREE.Group(), sourceId);
  group.name = 'pilgrimage-road-archaeology';
  const parts: THREE.BufferGeometry[] = [];
  const paving: THREE.BufferGeometry[] = [];
  const box = (width: number, height: number, depth: number, x: number, y: number, z: number, into = parts): void => {
    into.push(new THREE.BoxGeometry(width, height, depth).translate(x, y, z));
  };

  // The middle of the exhibit stands 8.9 m from the middle of the road, which leaves room for a paved strip behind the curb.
  const [dx, dz] = [ROAD.from[0] - ROAD.to[0], ROAD.from[1] - ROAD.to[1]];
  const turn = Math.atan2(dx, dz);
  const beside = 8.9;
  const along = (520 - ROAD.to[1]) / dz;
  const at = [ROAD.to[0] + dx * along + Math.cos(turn) * beside, ROAD.to[1] + dz * along - Math.sin(turn) * beside] as const;
  const ground = (u: number, v: number): number =>
    terrainY(at[0] + u * Math.cos(turn) + v * Math.sin(turn), at[1] - u * Math.sin(turn) + v * Math.cos(turn));
  const x = 0;
  const z = 0;
  const halfWidth = 2;
  const halfLength = 5;
  const west = ROAD.curb - 0.1 - beside; // a little way into the curb
  let bed = -Infinity;
  let footing = Infinity;
  for (let u = west; u <= halfWidth + 0.5; u += 0.5) {
    for (let v = -halfLength - 0.5; v <= halfLength + 0.5; v += 0.5) {
      const y = ground(u, v);
      // Only the open drain has to stay clear of the ground. Solid masonry covers the rest.
      if (Math.abs(u) <= 1 && Math.abs(v) <= 3.5) bed = Math.max(bed, y);
      footing = Math.min(footing, y);
    }
  }
  bed += 0.1;
  const deck = bed + 1.55;
  footing -= 1.2;
  const paved = 0.12;
  const under = deck - paved;
  box(4, bed - footing, 10, x, (bed + footing) / 2, z);
  for (const side of [-1, 1]) {
    box(1.35, under - bed, 10, x + side * 1.325, (bed + under) / 2, z);
    box(1.35, paved, 10, x + side * 1.325, deck - paved / 2, z, paving);
    box(1.3, 0.22, 2, x, deck - 0.11, z + side * 4, paving);
    box(0.18, 0.28, 6, x + side * 0.73, deck + 0.14, z);
  }
  // The drain runs on into the hill at the north end. At the south end its mouth is open.
  box(1.3, under - 0.1 - bed, 1.8, x, (bed + under - 0.1) / 2, z - 4.1);
  // The strip of paving between the curb and the exhibit, on its own masonry (inset slightly from the curb coping west face).
  const stripWest = west + 0.02;
  const strip = -halfWidth - stripWest;
  box(strip, under - footing, 10, stripWest + strip / 2, (under + footing) / 2, z);
  box(strip, paved, 10, stripWest + strip / 2, deck - paved / 2, z, paving);
  // Round the three free sides: a footing course that steps out into the hillside, and a flush coping.
  const lowCourse = bed + 0.25;
  const ends = (out: number, lo: number, hi: number, side: number, from: number, to: number): void =>
    box(to - from, hi - lo, out + 0.3, (from + to) / 2, (lo + hi) / 2, side * (halfLength + (out - 0.3) / 2));
  const east = halfWidth - 0.3;
  for (const [out, lo, hi] of [[0.35, footing, lowCourse], [0.12, deck - 0.24, deck + 0.02]] as const) {
    box(out + 0.3, hi - lo, 10 + 2 * out, halfWidth + (out - 0.3) / 2, (lo + hi) / 2, z);
    ends(out, lo, hi, -1, west, east);
    if (lo > bed) ends(out, lo, hi, 1, west, east);
    else {
      ends(out, lo, hi, 1, west, -0.65);
      ends(out, lo, hi, 1, 0.65, east);
      ends(out, lo, bed, 1, -0.65, 0.65);
    }
  }
  // The coping goes on along the curb, which steps down past it.
  box(0.4, 0.26, 10 - 0.6, west + 0.2, deck - 0.11, z);

  // Springing walls and individual wedge stones form a hollow barrel vault.
  const radius = 0.56;
  const outer = 0.64;
  const spring = bed + 0.69;
  for (const side of [-1, 1]) {
    box(0.08, spring - bed, 6, x + side * 0.60, (bed + spring) / 2, z);
  }
  for (const [start, length] of [[-3, 1.1], [1.0, 2]] as const) {
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 12 + 0.009;
      const b = (i + 1) * Math.PI / 12 - 0.009;
      const wedge = new THREE.Shape();
      wedge.moveTo(radius * Math.cos(a), radius * Math.sin(a));
      wedge.lineTo(outer * Math.cos(a), outer * Math.sin(a));
      wedge.lineTo(outer * Math.cos(b), outer * Math.sin(b));
      wedge.lineTo(radius * Math.cos(b), radius * Math.sin(b));
      wedge.closePath();
      parts.push(new THREE.ExtrudeGeometry(wedge, { depth: length, bevelEnabled: false })
        .translate(x, spring, z + start));
    }
    box(1.3, deck - spring - outer, length, x, (deck + spring + outer) / 2, z + start + length / 2);
  }
  // A lifted flagstone leans on the curb of the opening, with its lower edge on the paving.
  const [curbEdge, curbTop, flag, thick] = [0.82, 0.28, 1.1, 0.14];
  const lean = Math.asin(curbTop / flag);
  parts.push(new THREE.BoxGeometry(flag, thick, 0.88).translate(flag / 2, thick / 2, 0)
    .rotateZ(-lean).translate(x + curbEdge, deck + curbTop, z + 0.9));

  const tableZ = z + 4;
  const tableTop = deck + 0.98;
  const slab = new THREE.Shape();
  slab.moveTo(-0.8, -0.36);
  slab.lineTo(0.8, -0.36);
  slab.lineTo(0.8, 0.36);
  slab.lineTo(-0.8, 0.36);
  slab.closePath();
  for (const [offset, r] of [[-0.35, 0.25], [0.34, 0.20]] as const) {
    const hole = new THREE.Path();
    hole.absarc(offset, 0, r, 0, Math.PI * 2, true);
    slab.holes.push(hole);
    // From lip to outlet, so the front faces point into the cone. A full
    // extrusion would put a cylindrical wall across the sloping surface.
    const drain = 0.028;
    const profile = [new THREE.Vector2(r, 0), new THREE.Vector2(drain, -0.26),
      new THREE.Vector2(drain, -0.32)];
    parts.push(new THREE.LatheGeometry(profile, 48).translate(x + offset, tableTop, tableZ));
  }
  const underside = new THREE.Shape(slab.getPoints());
  for (const offset of [-0.35, 0.34]) {
    const outlet = new THREE.Path();
    outlet.absarc(offset, 0, 0.028, 0, Math.PI * 2, true);
    underside.holes.push(outlet);
  }
  parts.push(new THREE.ShapeGeometry(slab, 24).rotateX(-Math.PI / 2).translate(x, tableTop, tableZ));
  parts.push(new THREE.ShapeGeometry(underside, 24).rotateX(Math.PI / 2).translate(x, tableTop - 0.32, tableZ));
  for (const side of [-1, 1]) {
    parts.push(new THREE.PlaneGeometry(1.6, 0.32).rotateY(side < 0 ? Math.PI : 0)
      .translate(x, tableTop - 0.16, tableZ + side * 0.36));
    parts.push(new THREE.PlaneGeometry(0.72, 0.32).rotateY(side * Math.PI / 2)
      .translate(x + side * 0.8, tableTop - 0.16, tableZ));
  }
  for (const side of [-1, 1]) {
    box(0.21, 0.66, 0.57, x + side * 0.64, deck + 0.33, tableZ);
  }

  const disposables: Array<{ dispose(): void }> = [];
  for (const [list, name, tint] of [[parts, 'jerusalemLimestone', 0xf1e4cf], [paving, 'courtyardPavement', 0xf4ead6]] as const) {
    // Dressed to the same stone as the curb and the paving of the road, with baked curb/drainage-seam contact AO.
    const faced = list.map((part) => applyBoxUV(part, TILE_METERS[name]));
    const geometry = mergeGeometries(faced);
    for (const part of [...faced, ...list]) part.dispose();
    if (!geometry) throw new Error('Could not batch Pilgrimage Road archaeology geometry');
    const posAttr = geometry.getAttribute('position');
    const colArr = new Float32Array(posAttr.count * 3);
    for (let vi = 0; vi < posAttr.count; vi++) {
      const vx = posAttr.getX(vi);
      const vy = posAttr.getY(vi);
      const vz = posAttr.getZ(vi);
      // Crisp contact AO along the open drainage channel lips, road curb gutter, and masonry terrace base.
      const nearDrain = Math.abs(vz) < 3.65 && Math.abs(vx) < 0.96
        ? Math.max(0, 1 - Math.abs(Math.abs(vx) - 0.72) / 0.34)
        : 0;
      const nearCurb = Math.max(0, 1 - Math.abs(vx - west) / 0.65);
      const lowVault = vy < deck - 0.15 ? Math.min(1, (deck - 0.15 - vy) / 1.4) : 0;
      const ao = Math.max(0.76, 1 - 0.18 * Math.max(nearDrain, nearCurb * 0.85) - 0.14 * lowVault);
      colArr[vi * 3] = ao;
      colArr[vi * 3 + 1] = ao * 0.992;
      colArr[vi * 3 + 2] = ao * 0.975;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    geometry.rotateY(turn).translate(at[0], 0, at[1]);
    const stone = mats[name].clone();
    stone.name = `pilgrimage-road-${name}`;
    stone.onBeforeCompile = mats[name].onBeforeCompile;
    stone.customProgramCacheKey = mats[name].customProgramCacheKey;
    stone.color.multiply(new THREE.Color(tint));
    stone.vertexColors = true;
    stone.side = THREE.FrontSide;
    stone.defines = { ...stone.defines, TB_NO_POINT_LIGHTS: '' };
    if (name === 'courtyardPavement') enableFlagstoneRelief(stone);
    const mesh = tagSource(new THREE.Mesh(geometry, stone), sourceId);
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(geometry, stone);
  }
  return { group, disposables };
}

// IAA stepped street report 25046. Origin at the upper face of the cover.
export function drainCoverGeometry(): THREE.BufferGeometry {
  const cover = new THREE.Shape();
  cover.moveTo(-0.265, -0.30);
  cover.lineTo(0.265, -0.30);
  cover.lineTo(0.265, 0.30);
  cover.lineTo(-0.265, 0.30);
  cover.closePath();
  for (const x of [-0.14, 0.14]) {
    const hole = new THREE.Path();
    hole.absarc(x, 0, 0.048, 0, 2 * Math.PI, true);
    cover.holes.push(hole);
  }
  return new THREE.ExtrudeGeometry(cover, { depth: 0.15, bevelEnabled: false, curveSegments: 8 })
    .rotateX(-Math.PI / 2).translate(0, -0.15, 0);
}

export interface MarketBay {
  frame: THREE.Matrix4;
  pitch: number;
}

/**
 * Archaeological context — stepped street (IAA, Hadashot Arkheologiyot 134,
 * Jerusalem, City of David, the Stepped Street). The repeated vaults, like
 * the stalls' contents, are illustrative. Local +Z faces out to the road.
 * One prototype for all bays, with the counter at the local origin.
 */
export function marketBayGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const block = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    parts.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  const arch = new THREE.Shape();
  arch.moveTo(-2.38, 0);
  arch.lineTo(-1.66, 0);
  arch.lineTo(-1.66, 2.14);
  arch.absarc(0, 2.14, 1.66, Math.PI, 0, true);
  arch.lineTo(1.66, 0);
  arch.lineTo(2.38, 0);
  arch.lineTo(2.38, 4.32);
  arch.lineTo(-2.38, 4.32);
  arch.closePath();
  parts.push(new THREE.ExtrudeGeometry(arch, { depth: 3.1, bevelEnabled: false, curveSegments: 8 })
    .translate(0, 0, -3.6));
  block(4.76, 4.32, 0.32, 0, 2.16, -3.76);
  block(4.8, 0.21, 3.72, 0, 4.425, -2.18);
  block(4.76, 0.25, 0.22, 0, 4.655, -0.51);
  for (let i = 0; i < 13; i++) {
    const a = (i + 0.5) * Math.PI / 13;
    const r = i === 6 ? 1.88 : 1.81;
    const vertex = (radius: number, angle: number) =>
      new THREE.Vector2(radius * Math.cos(angle), radius * Math.sin(angle));
    const outer = r * 2 - 1.66;
    const wedge = new THREE.Shape([
      vertex(1.66, a - 0.115), vertex(outer, a - 0.115),
      vertex(outer, a + 0.115), vertex(1.66, a + 0.115),
    ]);
    wedge.closePath();
    parts.push(new THREE.ExtrudeGeometry(wedge, { depth: 0.17, bevelEnabled: false }).translate(0, 2.14, -0.51));
  }
  for (const s of [-1, 1]) {
    const x = s * 1.93;
    block(0.59, 0.24, 0.59, x, 0.12, -0.32);
    parts.push(new THREE.CylinderGeometry(0.18, 0.24, 1.72, 10).translate(x, 1.1, -0.32));
    block(0.6, 0.18, 0.6, x, 2.05, -0.32);
    block(0.25, 0.77, 0.72, s * 1.19, 0.385, 0);
  }
  block(3.08, 0.12, 0.84, 0, 0.83, 0);
  const faced = parts.map(g => applyBoxUV(g, TILE_METERS.jerusalemLimestone));
  const geometry = mergeGeometries(faced)!;
  for (const g of new Set([...parts, ...faced])) g.dispose();
  return geometry;
}

/**
 * High/Ultra upper-story foreground townhouse facade seated flush on `marketBayGeometry()`
 * (`y = 4.53` cornice top & `y = 4.78` curb top, 0.0 mm gap, hidden underside faces omitted for 0 coplanar overlaps):
 * two true 0.50 m 3D recessed linteled upper windows with closed horizontal reveal soffits/sills,
 * projecting dressed-stone sills/lintels/cornices (<= 0.058 m < 1 tefach per Bava Kamma 82b),
 * continuous 4-sided 0.90 m halachic parapet (ma'akeh, Devarim 22:8), and shaded cedar roof-beam ends.
 */
export function marketBayUpperGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const [tileU, tileV] = TILE_METERS.jerusalemLimestone;

  const pushQuad = (
    p0: readonly [number, number, number],
    p1: readonly [number, number, number],
    p2: readonly [number, number, number],
    p3: readonly [number, number, number],
    nx: number, ny: number, nz: number,
    r: number, g: number, b: number,
  ): void => {
    const base = pos.length / 3;
    const pts = [p0, p1, p2, p3] as const;
    for (const [x, y, z] of pts) {
      pos.push(x, y, z);
      nor.push(nx, ny, nz);
      if (Math.abs(ny) > 0.5) uv.push(x / tileU, z / tileV);
      else if (Math.abs(nx) > 0.5) uv.push(z / tileU, y / tileV);
      else uv.push(x / tileU, y / tileV);
      col.push(r, g, b);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const boxFaces = (
    x0: number, x1: number, y0: number, y1: number, z0: number, z1: number,
    r = 1.0, g = 0.99, b = 0.96, skip = '',
  ): void => {
    if (!skip.includes('s')) pushQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, r, g, b);
    if (!skip.includes('n')) pushQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, r, g, b);
    if (!skip.includes('e')) pushQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, r, g, b);
    if (!skip.includes('w')) pushQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, r, g, b);
    if (!skip.includes('u')) pushQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, r, g, b);
    if (!skip.includes('d')) pushQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, r, g, b);
  };

  // Plinth seated flush on ground bay cornice (y = 4.53) directly behind front curb (z = -3.86..-0.62); omit hidden bottom/front/top faces.
  boxFaces(-2.35, 2.35, 4.53, 4.78, -3.86, -0.62, 0.85, 0.83, 0.79, 'dsu');
  // Rear townhouse mass behind recessed window plane (y = 4.78..8.05, z = -3.86..-1.06)
  boxFaces(-2.35, 2.35, 4.78, 8.05, -3.86, -1.06, 0.96, 0.94, 0.89, 'du');
  // Front masonry wall seated flush at y = 4.78 on both plinth & front curb, pierced by two 0.50 m recessed windows (x = ±1.12, y = 5.56..7.04)
  boxFaces(-2.35, 2.35, 4.78, 5.56, -1.06, -0.56, 0.98, 0.96, 0.91, 'dn');
  boxFaces(-2.35, 2.35, 7.04, 8.05, -1.06, -0.56, 0.99, 0.97, 0.93, 'un');
  // Window piers (all 4 window interior reveal faces enclosed: piers + spandrel 'u' + entablature 'd')
  boxFaces(-2.35, -1.60, 5.56, 7.04, -1.06, -0.56, 0.98, 0.96, 0.92, 'dun');
  boxFaces(-0.64, 0.64, 5.56, 7.04, -1.06, -0.56, 0.98, 0.96, 0.92, 'dun');
  boxFaces(1.60, 2.35, 5.56, 7.04, -1.06, -0.56, 0.98, 0.96, 0.92, 'dun');

  for (const wx of [-1.12, 1.12]) {
    // Deep shadowed room interior backdrop (offset 0.03 m proud of -1.06 rear wall -> 0 coplanar)
    pushQuad([wx - 0.46, 5.58, -1.03], [wx + 0.46, 5.58, -1.03], [wx + 0.46, 7.02, -1.03], [wx - 0.46, 7.02, -1.03], 0, 0, 1, 0.14, 0.11, 0.09);
    // Projecting dressed-stone sill & lintel (0.055 m proud -> strictly < 1 tefach)
    boxFaces(wx - 0.59, wx + 0.59, 5.43, 5.56, -0.56, -0.505, 1.03, 1.00, 0.95, 'n');
    boxFaces(wx - 0.61, wx + 0.61, 7.04, 7.22, -0.56, -0.505, 1.02, 0.99, 0.94, 'n');
    // Recessed arch-head shadow strip tucked cleanly under the window soffit
    boxFaces(wx - 0.45, wx + 0.45, 6.90, 7.04, -0.78, -0.60, 0.80, 0.77, 0.72, 'unew');
    // Recessed wooden vertical shutter mullion
    boxFaces(wx - 0.035, wx + 0.035, 5.58, 7.02, -0.95, -0.89, 0.40, 0.27, 0.17, 'dun');
  }

  // Projecting upper cornice (0.058 m front & 0.020 m side projections, < 1 tefach; top at y = 8.25 forms roof deck; close all 3 projecting underside soffits!)
  boxFaces(-2.37, 2.37, 8.05, 8.25, -3.86, -0.502, 1.02, 0.99, 0.94, 'd');
  pushQuad([-2.37, 8.05, -0.56], [2.37, 8.05, -0.56], [2.37, 8.05, -0.502], [-2.37, 8.05, -0.502], 0, -1, 0, 0.80, 0.77, 0.72);
  pushQuad([-2.37, 8.05, -3.86], [-2.35, 8.05, -3.86], [-2.35, 8.05, -0.56], [-2.37, 8.05, -0.56], 0, -1, 0, 0.80, 0.77, 0.72);
  pushQuad([2.35, 8.05, -3.86], [2.37, 8.05, -3.86], [2.37, 8.05, -0.56], [2.35, 8.05, -0.56], 0, -1, 0, 0.80, 0.77, 0.72);
  // Continuous 4-sided 0.90 m halachic roof parapet (ma'akeh, Devarim 22:8: y = 8.25..9.15 on all 4 sides)
  boxFaces(-2.35, 2.35, 8.25, 9.15, -0.88, -0.56, 0.96, 0.94, 0.89, 'd');
  boxFaces(-2.35, 2.35, 8.25, 9.15, -3.86, -3.54, 0.95, 0.93, 0.88, 'd');
  boxFaces(-2.35, -2.03, 8.25, 9.15, -3.54, -0.88, 0.93, 0.91, 0.86, 'dns');
  boxFaces(2.03, 2.35, 8.25, 9.15, -3.54, -0.88, 0.93, 0.91, 0.86, 'dns');

  // Shaded cedar roof-beam ends tucked under the upper cornice (0.055 m projection)
  for (const bx of [-1.68, -0.84, 0, 0.84, 1.68]) {
    boxFaces(bx - 0.08, bx + 0.08, 7.90, 8.05, -0.56, -0.505, 0.42, 0.26, 0.16, 'nu');
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(nor), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(uv), 2));
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(col), 3));
  g.setIndex(new THREE.BufferAttribute(Uint16Array.from(idx), 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/**
 * High/Ultra warm oil-lamp-lit recessed interior depth for `herodian-tabernae` merchant archways:
 *  - Arched plaster back panel strictly inscribed inside the 8-segment R=1.66 m barrel vault
 *    (R=1.54 m < 1.628 m chord radius, z=-3.50 -> 0.0 mm vault penetration, 0 coplanar overlaps)
 *    with radial vertex colors + radial UVs mapped to the soft oil-lamp emissive falloff texture.
 *  - Low vertical pier side bounce strips strictly below the y=2.14 springline (0.0 mm penetration).
 *  - Slender bronze suspension rod reaching cleanly from the vault crown (y=3.80) down to the
 *    hanging Judean oil-lamp bowl & subtle amber wick flame (0.0 mm floating gap, zero iconography).
 */
export function marketBayLampInteriorGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Shaped arched alcove back wall (z = -3.50) with 2 radial rings for smooth quadratic oil-lamp falloff
  {
    const zBack = -3.50;
    const cx = 0;
    const cy = 2.25;
    const rad = 1.54;
    const segs = 8;
    const perim: Array<readonly [number, number]> = [[-rad, 0.08], [rad, 0.08]];
    for (let i = 0; i <= segs; i++) {
      const a = (i * Math.PI) / segs;
      perim.push([rad * Math.cos(a), 2.14 + rad * Math.sin(a)]);
    }
    const nPerim = perim.length;
    const pos: number[] = [cx, cy, zBack];
    const nor: number[] = [0, 0, 1];
    const uv: number[] = [0.5, 0.5];
    const col: number[] = [0.82, 0.58, 0.32];
    // Inner ring (52% toward perimeter)
    for (const [px, py] of perim) {
      const ix = cx + (px - cx) * 0.52;
      const iy = cy + (py - cy) * 0.52;
      const dx = (ix - cx) / rad;
      const dy = (iy - cy) / 2.2;
      pos.push(ix, iy, zBack);
      nor.push(0, 0, 1);
      uv.push(0.5 + dx * 0.44, 0.5 + dy * 0.44);
      col.push(0.46, 0.32, 0.18);
    }
    // Outer perimeter ring (UV radius >= 0.49 -> 0.0 emissive at edges for natural shadow framing)
    for (const [px, py] of perim) {
      const dx = (px - cx) / rad;
      const dy = (py - cy) / 2.2;
      const len = Math.hypot(dx, dy) || 1;
      pos.push(px, py, zBack);
      nor.push(0, 0, 1);
      uv.push(0.5 + (dx / len) * 0.49, 0.5 + (dy / len) * 0.49);
      col.push(0.18, 0.13, 0.08);
    }
    const idx: number[] = [];
    for (let i = 0; i < nPerim; i++) {
      const j = (i + 1) % nPerim;
      const iIn = 1 + i, jIn = 1 + j;
      const iOut = 1 + nPerim + i, jOut = 1 + nPerim + j;
      idx.push(0, iIn, jIn);
      idx.push(iIn, iOut, jOut, iIn, jOut, jIn);
    }
    const backGeo = new THREE.BufferGeometry();
    backGeo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos), 3));
    backGeo.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(nor), 3));
    backGeo.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(uv), 2));
    backGeo.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(col), 3));
    backGeo.setIndex(new THREE.BufferAttribute(Uint16Array.from(idx), 1));
    parts.push(backGeo);
  }

  // 2. Low vertical pier warm bounce strips strictly below the y = 2.14 arch springline (inward-facing CCW winding, 0 mm vault penetration)
  for (const side of [-1, 1] as const) {
    const x = side * 1.54;
    const nx = -side;
    const zRear = -3.44, zFront = -1.75;
    const yBot = 0.10, yTop = 2.04;
    const g = new THREE.BufferGeometry();
    const verts = side > 0
      ? [x, yBot, zRear, x, yBot, zFront, x, yTop, zFront, x, yTop, zRear]
      : [x, yBot, zFront, x, yBot, zRear, x, yTop, zRear, x, yTop, zFront];
    const uvs = side > 0
      ? [0.14, 0.14, 0.02, 0.02, 0.02, 0.06, 0.28, 0.34]
      : [0.02, 0.02, 0.14, 0.14, 0.28, 0.34, 0.02, 0.06];
    const cols = side > 0
      ? [0.32, 0.22, 0.12, 0.16, 0.12, 0.08, 0.20, 0.14, 0.09, 0.42, 0.28, 0.14]
      : [0.16, 0.12, 0.08, 0.32, 0.22, 0.12, 0.42, 0.28, 0.14, 0.20, 0.14, 0.09];
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(verts), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from([nx, 0, 0, nx, 0, 0, nx, 0, 0, nx, 0, 0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(uvs), 2));
    g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(cols), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    parts.push(g);
  }

  const paintSolid = (raw: THREE.BufferGeometry, rgb: readonly [number, number, number], uvPt: readonly [number, number]): void => {
    const n = raw.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    const uvArr = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      col[i * 3] = rgb[0];
      col[i * 3 + 1] = rgb[1];
      col[i * 3 + 2] = rgb[2];
      uvArr[i * 2] = uvPt[0];
      uvArr[i * 2 + 1] = uvPt[1];
    }
    raw.setAttribute('color', new THREE.BufferAttribute(col, 3));
    raw.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    parts.push(raw);
  };

  // 3. Slender tapered bronze suspension rod anchored cleanly at the interior vault apex (y = 3.7998 -> 3.08, rTop = 0.0005 m -> 0.00 mm vault penetration & 0.00 mm float)
  paintSolid(new THREE.CylinderGeometry(0.0005, 0.014, 0.7198, 5, 1, true).translate(0, 3.4399, -2.25), [0.24, 0.19, 0.13], [0.02, 0.02]);
  // 4. Hanging Judean clay/bronze oil-lamp dish & subtle warm wick flame
  paintSolid(new THREE.CylinderGeometry(0.14, 0.07, 0.08, 6).translate(0, 3.08, -2.25), [0.46, 0.33, 0.18], [0.34, 0.34]);
  paintSolid(new THREE.SphereGeometry(0.048, 5, 3).translate(0, 3.16, -2.25), [1.25, 0.86, 0.38], [0.5, 0.5]);

  const merged = mergeGeometries(parts, false)!;
  for (const g of parts) g.dispose();
  return weldIndexedGeometry(merged);
}
