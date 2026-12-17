import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { terrainHeightAt } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';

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

/** Roadside exhibit in world metres. The open section is for viewing from the apron. */
export function buildSecondTempleArchaeology(
  terrainY = terrainHeightAt,
): { group: THREE.Group; disposables: Array<{ dispose(): void }> } {
  const sourceId = 'pilgrimage_road_measures';
  const group = tagSource(new THREE.Group(), sourceId);
  group.name = 'pilgrimage-road-archaeology';
  const parts: THREE.BufferGeometry[] = [];
  const box = (width: number, height: number, depth: number, x: number, y: number, z: number): void => {
    parts.push(new THREE.BoxGeometry(width, height, depth).translate(x, y, z));
  };

  // East shoulder of the road segment from (-90, 432) to (-72, 480).
  // The raised apron leaves room for a recessed section without cutting terrain.
  const x = -72;
  const z = 454;
  const halfWidth = 2;
  const halfLength = 5;
  let bed = -Infinity;
  let footing = Infinity;
  for (let dx = -halfWidth; dx <= halfWidth; dx += 0.5) {
    for (let dz = -halfLength; dz <= halfLength; dz += 0.5) {
      const ground = terrainY(x + dx, z + dz);
      bed = Math.max(bed, ground);
      footing = Math.min(footing, ground);
    }
  }
  bed += 0.08;
  const deck = bed + 1.55;
  footing -= 1.2;
  box(4, bed - footing, 10, x, (bed + footing) / 2, z);
  for (const side of [-1, 1]) {
    box(1.35, deck - bed, 10, x + side * 1.325, (bed + deck) / 2, z);
    box(1.3, 0.22, 2, x, deck - 0.11, z + side * 4);
    box(0.18, 0.28, 6, x + side * 0.73, deck + 0.14, z);
  }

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
  // A lifted flagstone rests beside the roof opening.
  parts.push(new THREE.BoxGeometry(1.25, 0.16, 0.88)
    .rotateX(0.27).translate(x + 1.25, deck + 0.2, z + 0.9));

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

  const normalized = parts.map((part) => part.index ? part.toNonIndexed() : part);
  const geometry = mergeGeometries(normalized);
  for (const [i, part] of parts.entries()) {
    if (normalized[i] !== part) normalized[i]!.dispose();
    part.dispose();
  }
  if (!geometry) throw new Error('Could not batch Pilgrimage Road archaeology geometry');
  const limestone = new THREE.MeshStandardMaterial({
    color: 0xc6b397, roughness: 0.95, side: THREE.FrontSide,
  });
  limestone.defines = { ...limestone.defines, TB_NO_POINT_LIGHTS: '' };
  const mesh = tagSource(new THREE.Mesh(geometry, limestone), sourceId);
  mesh.receiveShadow = true;
  group.add(mesh);
  return { group, disposables: [geometry, limestone] };
}
