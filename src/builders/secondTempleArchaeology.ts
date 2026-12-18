import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { terrainHeightAt } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { applyBoxUV, TILE_METERS, type MaterialLibrary as Materials } from '../materials/textures';

export function opusSectileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  const size = 256;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#403d39';
  ctx.fillRect(0, 0, size, size);

  const stone = (color: string, points: readonly (readonly [number, number])[]): void => {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#514339';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };

  stone('#d9c6a3', [[64, 0], [192, 0], [256, 64], [256, 192],
    [192, 256], [64, 256], [0, 192], [0, 64]]);
  stone('#60394a', [[128, 23], [233, 128], [128, 233], [23, 128]]);
  stone('#cca25d', [[128, 60], [196, 128], [128, 196], [60, 128]]);
  stone('#8e5149', [[128, 89], [167, 128], [128, 167], [89, 128]]);
  for (const x of [0, size]) {
    for (const y of [0, size]) {
      const dx = x === 0 ? 1 : -1;
      const dy = y === 0 ? 1 : -1;
      stone('#3e4247', [[x, y], [x + 64 * dx, y], [x, y + 64 * dy]]);
      stone('#b89154', [[x, y], [x + 29 * dx, y], [x, y + 29 * dy]]);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

export function trumpetingInscriptionTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const relief = canvas.cloneNode() as HTMLCanvasElement;
  const draw = (target: HTMLCanvasElement, stone: string, incision: string): void => {
    const ctx = target.getContext('2d')!;
    ctx.fillStyle = stone;
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.fillStyle = incision;
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '126px serif';
    ctx.fillText('לבית התקיעה להכ...', target.width / 2, target.height / 2, target.width - 100);
  };
  draw(canvas, '#d2bf9e', '#7b6a52');
  draw(relief, '#dedede', '#252525');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap: new THREE.CanvasTexture(relief) };
}

/** The straight stretch of the Pilgrimage Road beside the exhibit, in world metres (`PILGRIMAGE_PATH` in jerusalemCity.ts), and the outer face of its curb. */
const ROAD = { from: [-72, 480], to: [-90, 432], curb: 8.6 / 2 + 0.9 } as const;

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
  const along = (456 - ROAD.to[1]) / dz;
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
  // The strip of paving between the curb and the exhibit, on its own masonry.
  const strip = -halfWidth - west;
  box(strip, under - footing, 10, west + strip / 2, (under + footing) / 2, z);
  box(strip, paved, 10, west + strip / 2, deck - paved / 2, z, paving);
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
    const bowl: THREE.Vector2[] = [];
    const drain = 0.028;
    const limit = Math.acos(drain / r);
    for (let ring = 0; ring <= 10; ring++) {
      const angle = limit * ring / 10;
      bowl.push(new THREE.Vector2(r * Math.cos(angle), -r * Math.sin(angle)));
    }
    bowl.push(new THREE.Vector2(drain, -0.32));
    parts.push(new THREE.LatheGeometry(bowl, 48).translate(x + offset, tableTop, tableZ));
  }
  parts.push(new THREE.ExtrudeGeometry(slab, { depth: 0.32, bevelEnabled: false, curveSegments: 24 })
    .rotateX(-Math.PI / 2).translate(x, tableTop - 0.32, tableZ));
  for (const side of [-1, 1]) {
    box(0.21, 0.66, 0.57, x + side * 0.64, deck + 0.33, tableZ);
  }

  const disposables: Array<{ dispose(): void }> = [];
  for (const [list, name, tint] of [[parts, 'jerusalemLimestone', 0xf1e4cf], [paving, 'courtyardPavement', 0xf4ead6]] as const) {
    // Dressed to the same stone as the curb and the paving of the road.
    const faced = list.map((part) => applyBoxUV(part, TILE_METERS[name]));
    const geometry = mergeGeometries(faced);
    for (const part of [...faced, ...list]) part.dispose();
    if (!geometry) throw new Error('Could not batch Pilgrimage Road archaeology geometry');
    geometry.rotateY(turn).translate(at[0], 0, at[1]);
    const stone = mats[name].clone();
    stone.name = `pilgrimage-road-${name}`;
    stone.color.multiply(new THREE.Color(tint));
    stone.side = THREE.FrontSide;
    stone.defines = { ...stone.defines, TB_NO_POINT_LIGHTS: '' };
    const mesh = tagSource(new THREE.Mesh(geometry, stone), sourceId);
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(geometry, stone);
  }
  return { group, disposables };
}
