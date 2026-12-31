import * as THREE from 'three';
import { tagSource } from '../engine/sourceTags';

/**
 * Rashi on Shabbos 90a and Arachin 6a. Each square of iron measures one amah.
 * Nail count and pitch are illustrative. Each plate lies on the roof at `y`:
 * two four-sided points, its upper face and its four edges cost 18 triangles.
 * The roof itself closes the underside.
 */
export function ironPlates(
  iron: THREE.Material, y: number, west: number, east: number, halfWidth: (x: number) => number,
  clear?: (x: number, z: number) => boolean,
): THREE.InstancedMesh {
  const p = 0.485, t = 0.045;
  const positions = [-p, t, -p, -p, t, p, p, t, p, p, t, -p];
  const indices = [0, 1, 2, 0, 2, 3];
  for (const c of [-0.22, 0.22]) {
    const i = positions.length / 3;
    for (const [dx, dz] of [[-1, -1], [-1, 1], [1, 1], [1, -1]] as const) {
      positions.push(c + dx * 0.072, t, c + dz * 0.072);
    }
    positions.push(c, 1, c);
    for (let j = 0; j < 4; j++) indices.push(i + j, i + (j + 1) % 4, i + 4);
  }
  for (const [x0, z0, x1, z1] of [[-p, p, p, p], [p, p, p, -p], [p, -p, -p, -p], [-p, -p, -p, p]] as const) {
    const i = positions.length / 3;
    positions.push(x0, 0, z0, x1, 0, z1, x1, t, z1, x0, t, z0);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Inset one module inside the parapet and omit the hatch and downpipe.
  const visit = (put: (x: number, z: number) => void): void => {
    for (let x = west + 1.5; x < east - 1; x++) {
      const half = Math.floor(halfWidth(x)) - 1;
      for (let z = -half + 0.5; z < half; z++) if (!clear?.(x, z)) put(x, z);
    }
  };
  let count = 0;
  visit(() => count++);
  const mesh = tagSource(new THREE.InstancedMesh(geometry, iron, count), 'roof_kalai_orev');
  const matrix = new THREE.Matrix4();
  let index = 0;
  visit((x, z) => mesh.setMatrixAt(index++, matrix.makeTranslation(x, y, z)));
  mesh.name = 'koleh-orev-nail-plates';
  mesh.matrixAutoUpdate = false;
  mesh.matrixWorldNeedsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}
