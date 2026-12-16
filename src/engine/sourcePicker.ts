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
  mesh: THREE.Mesh | null;
  /** Distance along the ray at which the box of the mesh begins. */
  near: number;
}

const entryPoint = new THREE.Vector3();
const nearest = (a: Candidate, b: Candidate): number => a.near - b.near;

export class SourcePicker {
  private readonly raycaster = new THREE.Raycaster();
  /** World boxes of the meshes that stand still. */
  private readonly boxes = new WeakMap<THREE.Mesh, THREE.Box3>();
  private readonly pointer = new THREE.Vector2();
  private readonly candidates: Candidate[] = [];
  private readonly pool: Candidate[] = [];
  private readonly hits: THREE.Intersection[] = [];

  constructor(private readonly roots: readonly THREE.Object3D[], private readonly camera: THREE.PerspectiveCamera) {}

  /** `x` and `y` run from -1 to 1, with +y up. Returns null over sky, hills and trees. */
  pick(x: number, y: number): string | null {
    const { raycaster, candidates, hits } = this;
    raycaster.setFromCamera(this.pointer.set(x, y), this.camera);
    raycaster.near = this.camera.near;
    raycaster.far = this.camera.far;
    try {
      for (const root of this.roots) this.collect(root, null);
      candidates.sort(nearest);
      let found: THREE.Mesh | null = null;
      for (const { mesh, near } of candidates) {
        if (near > raycaster.far) break;
        hits.length = 0;
        mesh!.raycast(raycaster, hits);
        for (const hit of hits) {
          if (hit.distance > raycaster.far) continue;
          raycaster.far = hit.distance;
          found = mesh;
        }
      }
      return sourceIdOf(found);
    } finally {
      // A pick may be the last one before an entire era is removed.
      for (const candidate of candidates) candidate.mesh = null;
      candidates.length = hits.length = 0;
    }
  }

  /** `figure` is the distance to the box of the moving figure that holds this object, if any. */
  private collect(object: THREE.Object3D, figure: number | null): void {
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
      if (near !== null) {
        const slot = this.pool[this.candidates.length] ??= { mesh: null, near: 0 };
        slot.mesh = mesh;
        slot.near = near;
        this.candidates.push(slot);
      }
    }
    for (const child of object.children) this.collect(child, figure);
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

function letsLightThrough(material: THREE.Material): boolean {
  return material.transparent || (material as THREE.ShaderMaterial).isShaderMaterial === true;
}

/** Sunbeams, flames and smoke have no tag. They let the ray through to what stands behind them. */
function isLightEffect(mesh: THREE.Mesh): boolean {
  const { material } = mesh;
  const see = Array.isArray(material) ? material.some(letsLightThrough) : letsLightThrough(material);
  return see && sourceIdOf(mesh) === null;
}
