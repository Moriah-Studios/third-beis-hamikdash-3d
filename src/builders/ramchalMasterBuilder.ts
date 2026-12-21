import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH, GATE } from '../data/dimensions';
import { tagSource } from '../engine/sourceTags';
import type { MaterialLibrary } from '../materials/textures';
import { RAMCHAL_334_SPEC, RAMCHAL_MASTER_DIMS, RAMCHAL_GATES, ramchalSoregBays } from '../specs/ramchalMasterPlan';
import { compileToThree } from './specCompiler';

export function buildRamchalMasterLayout(materials: MaterialLibrary): { group: THREE.Group; dispose(): void } {
  // The compiler batches masonry by material and instances the gallery shafts.
  const group = compileToThree(RAMCHAL_334_SPEC, materials);
  const { eilimHeight } = RAMCHAL_MASTER_DIMS;
  const trim = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const add = (material: THREE.Material, geo: THREE.BufferGeometry) => {
    const parts = trim.get(material) ?? [];
    parts.push(geo);
    trim.set(material, parts);
  };
  for (const { side, face, inner, floor } of RAMCHAL_GATES) {
    // Local +Z faces outwards, with the gate axis at x=0.
    const angle = side === 'east' ? Math.PI / 2 : side === 'north' ? Math.PI : 0;
    const place = (g: THREE.BufferGeometry) => g.translate(0, floor, face).rotateY(angle);
    const radius = GATE.opening / 2;
    const spring = GATE.clearHeight - radius;
    for (const depth of inner ? [0] : [0, -GATE.depth]) {
      const direction = depth === 0 ? 1 : -1;
      // Closed stone spandrel, with an inset semicircular soffit.
      const shape = new THREE.Shape();
      shape.moveTo(-radius, spring);
      shape.absarc(0, spring, radius, Math.PI, 0, true);
      shape.lineTo(radius, GATE.clearHeight + .5);
      shape.lineTo(-radius, GATE.clearHeight + .5);
      shape.closePath();
      add(materials.avneiShish, place(new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false })
        .translate(0, 0, depth - .5 + direction * .15)));
      add(materials.avneiKachal, place(new THREE.BoxGeometry(14, 1, 1.3)
        .translate(0, GATE.clearHeight + 1, depth + direction * .35)));
    }
    const d = inner ? 1.3 : -GATE.depth - 1.3;
    for (const x of [-8, 8]) {
      for (let i = 0; i < 12; i++) {
        const theta = i * Math.PI / 6;
        const h = eilimHeight - 4;
        add(materials.avneiShish, place(new THREE.CylinderGeometry(.11, .14, h, 6)
          .translate(0, h / 2, 1.16).rotateY(theta).translate(x, 1, d)));
        // Long, tapered palm leaves spread out from the neck of the capital.
        add(materials.corinthianBronze, place(new THREE.ConeGeometry(.39, 4, 6)
          .rotateX(.46).translate(0, eilimHeight - 3.8, 1.35).rotateY(theta).translate(x, 0, d)));
      }
    }
  }
  // Cross braces between adjacent cedar posts. Share their spacing with the spec.
  for (const [[x0, z0], [x1, z1]] of ramchalSoregBays()) {
    for (const sign of [-1, 1]) {
      const delta = new THREE.Vector3(x1 - x0, sign * 1.3, z1 - z0);
      add(materials.lebanonCedar, new THREE.BoxGeometry(.09, delta.length(), .09)
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()))
        .translate((x0 + x1) / 2, .96, (z0 + z1) / 2));
    }
  }
  const detail = new THREE.Group();
  detail.scale.setScalar(AMAH);
  for (const [material, parts] of trim) {
    const flat = parts.map(g => g.index ? g.toNonIndexed() : g);
    const geometry = mergeGeometries(flat)!;
    for (const g of new Set([...parts, ...flat])) g.dispose();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    detail.add(mesh);
  }
  group.add(detail);
  group.traverse(o => { if (o instanceof THREE.Mesh) tagSource(o, 'ramchal_master_plan_334'); });
  return { group, dispose() {
    // Only the compiler owns material clones. Trim borrows the live library.
    detail.removeFromParent();
    detail.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    detail.clear();
    group.dispose();
  } };
}
