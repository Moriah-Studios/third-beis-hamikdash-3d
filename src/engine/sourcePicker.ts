/**
 * Finds the Torah source entry under a point of the frame.
 *
 * Only what the last frame drew can be hit: hidden detail levels, culled meshes
 * and distant copies of a figure are left out. three has no spatial index, so
 * meshes are tested from the nearest box outwards and the search stops at the
 * first hit that no nearer box could beat.
 */
import * as THREE from 'three';
import { sourceIdOf } from './sourceTags';

interface Candidate {
  mesh: THREE.Mesh;
  /** Distance along the ray at which the box of the mesh begins. */
  near: number;
}

const entryPoint = new THREE.Vector3();

export class SourcePicker {
  private readonly raycaster = new THREE.Raycaster();
  /** World boxes of the meshes that stand still. */
  private readonly boxes = new Map<THREE.Mesh, THREE.Box3>();

  constructor(private readonly roots: readonly THREE.Object3D[], private readonly camera: THREE.PerspectiveCamera) {}

  /** `x` and `y` run from -1 to 1, with +y up. Returns null over sky, hills and trees. */
  pick(x: number, y: number): string | null {
    const { raycaster } = this;
    raycaster.setFromCamera(new THREE.Vector2(x, y), this.camera);
    raycaster.near = this.camera.near;
    const candidates: Candidate[] = [];
    for (const root of this.roots) this.collect(root, null, candidates);
    candidates.sort((a, b) => a.near - b.near);

    let found: THREE.Mesh | null = null;
    raycaster.far = this.camera.far;
    for (const { mesh, near } of candidates) {
      if (near > raycaster.far) break;
      const hits: THREE.Intersection[] = [];
      mesh.raycast(raycaster, hits);
      for (const hit of hits) {
        if (hit.distance > raycaster.far) continue;
        raycaster.far = hit.distance;
        found = mesh;
      }
    }
    return sourceIdOf(found);
  }

  /** `figure` is the distance to the box of the moving figure that holds this object, if any. */
  private collect(object: THREE.Object3D, figure: number | null, out: Candidate[]): void {
    if (!object.visible) return;
    const { worldBounds } = object.userData as { worldBounds?: THREE.Box3 };
    if (worldBounds) {
      const near = this.entry(worldBounds);
      if (near === null) return;
      figure = near;
    }
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh && mesh.layers.test(this.raycaster.layers) && !isLightEffect(mesh)) {
      const near = figure ?? this.entry(this.boxOf(mesh));
      if (near !== null) out.push({ mesh, near });
    }
    for (const child of object.children) this.collect(child, figure, out);
  }

  private entry(box: THREE.Box3): number | null {
    const { ray } = this.raycaster;
    if (box.containsPoint(ray.origin)) return 0;
    return ray.intersectBox(box, entryPoint) ? entryPoint.distanceTo(ray.origin) : null;
  }

  private boxOf(mesh: THREE.Mesh): THREE.Box3 {
    let box = this.boxes.get(mesh);
    if (!box) {
      const instanced = mesh as THREE.InstancedMesh;
      if (instanced.isInstancedMesh) {
        if (!instanced.boundingBox) instanced.computeBoundingBox();
        box = instanced.boundingBox!.clone();
      } else {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        box = mesh.geometry.boundingBox!.clone();
      }
      box.applyMatrix4(mesh.matrixWorld);
      this.boxes.set(mesh, box);
    }
    return box;
  }
}

/** Sunbeams, flames and smoke have no tag. They let the ray through to what stands behind them. */
function isLightEffect(mesh: THREE.Mesh): boolean {
  const see = [mesh.material].flat().some((m) => m.transparent || (m as THREE.ShaderMaterial).isShaderMaterial);
  return see && sourceIdOf(mesh) === null;
}
