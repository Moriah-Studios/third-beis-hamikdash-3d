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

const BLOCK = 48 * 3;
/** This many blocks in a row share one larger box. A ray that misses it skips them all. */
const RUN = 8;
/** The box of a run is this much larger in metres than the boxes of its blocks can be after rounding. */
const RUN_ROOM = 1e-3;
interface Block {
  box: THREE.Box3;
  /** All joints that contribute to the corners, and the largest offsets of each cloth target. */
  bones: number[];
  offsets: number[];
}
interface BlockIndex {
  position: THREE.BufferAttribute;
  index: THREE.BufferAttribute;
  positionVersion: number;
  indexVersion: number;
  blocks: Block[];
  /** `runs[k]` holds blocks `k * RUN` to `k * RUN + RUN - 1`: the union of their boxes, joints and offsets. */
  runs: Block[];
}
const indices = new WeakMap<THREE.BufferGeometry, BlockIndex>();

/** Nearby triangles tend to be consecutive in the sculpted parts and the masonry. Keep that order. */
function blocksOf(geometry: THREE.BufferGeometry, position: THREE.BufferAttribute, index: THREE.BufferAttribute): BlockIndex {
  const saved = indices.get(geometry);
  if (saved && saved.position === position && saved.index === index
    && saved.positionVersion === position.version && saved.indexVersion === index.version) return saved;

  const blocks: Block[] = [];
  const { skinIndex, skinWeight } = geometry.attributes;
  const targets = geometry.morphAttributes.position ?? [];
  // A cloth vertex often belongs to six triangles. Read its weights and offsets once per block.
  const visited = skinIndex || targets.length ? new Uint32Array(position.count) : null;
  const point = new THREE.Vector3(), delta = new THREE.Vector3();
  for (let start = 0; start < index.count; start += BLOCK) {
    const box = new THREE.Box3(), bones: number[] = [], offsets = targets.map(() => 0);
    const end = Math.min(start + BLOCK, index.count);
    for (let i = start; i < end; i++) {
      const vertex = index.getX(i);
      if (visited) {
        if (visited[vertex] === end) continue;
        visited[vertex] = end;
      }
      box.expandByPoint(point.fromBufferAttribute(position, vertex));
      if (skinIndex && skinWeight) {
        for (let k = 0; k < 4; k++) {
          if (!skinWeight.getComponent(vertex, k)) continue;
          const bone = skinIndex.getComponent(vertex, k);
          if (!bones.includes(bone)) bones.push(bone);
        }
      }
      for (let k = 0; k < targets.length; k++) {
        delta.fromBufferAttribute(targets[k]!, vertex);
        if (!geometry.morphTargetsRelative) delta.sub(point);
        offsets[k] = Math.max(offsets[k]!, Math.abs(delta.x), Math.abs(delta.y), Math.abs(delta.z));
      }
    }
    blocks.push({ box, bones, offsets });
  }
  // The second level. Each larger box holds every corner of its blocks, moved by any of their joints and cloth targets.
  const runs: Block[] = [];
  for (let first = 0; first < blocks.length; first += RUN) {
    const box = new THREE.Box3(), bones: number[] = [], offsets = targets.map(() => 0);
    for (let i = first; i < Math.min(first + RUN, blocks.length); i++) {
      const block = blocks[i]!;
      box.union(block.box);
      for (const bone of block.bones) if (!bones.includes(bone)) bones.push(bone);
      for (let k = 0; k < offsets.length; k++) offsets[k] = Math.max(offsets[k]!, block.offsets[k]!);
    }
    runs.push({ box, bones, offsets });
  }
  const built: BlockIndex = { position, index, positionVersion: position.version, indexVersion: index.version, blocks, runs };
  indices.set(geometry, built);
  return built;
}

/** Let the mesh confirm the hit and resolve its tag once, with the original faceIndex.
 * The index buffer is shared by every copy of a garment, so never slice or reorder it. */
function intersectRange(mesh: THREE.Mesh, raycaster: THREE.Raycaster, hits: THREE.Intersection[], from: number, to: number): void {
  const { geometry } = mesh;
  const { start, count } = geometry.drawRange;
  const first = Math.max(from, start);
  const end = Math.min(to, start + count);
  if (first >= end) return;
  geometry.setDrawRange(first, end - first);
  try {
    mesh.raycast(raycaster, hits);
  } finally {
    geometry.setDrawRange(start, count);
  }
}

interface FrozenGroup {
  children: { mesh: THREE.Mesh; matrix: THREE.Matrix4; geometry: THREE.BufferGeometry }[];
  local: THREE.Box3;
}

interface CachedBox {
  sphere: THREE.Sphere;
  geometry: THREE.BufferGeometry;
  box: THREE.Box3;
  matrix: Float32Array;
  instanceVersion: number;
  instanceCount: number;
  lastBoxTime: number;
}

export interface PickHit {
  readonly sourceId: string;
  readonly personKey?: string;
}

export class SourcePicker {
  private readonly raycaster = new THREE.Raycaster();
  /** Cached world boxes, invalidated on matrixWorld or InstancedMesh changes. */
  private readonly frozen = new WeakMap<THREE.Object3D, FrozenGroup>();
  private readonly groupBox = new THREE.Box3();
  private readonly groupSphere = new THREE.Sphere();
  private readonly boxes = new WeakMap<THREE.Mesh, CachedBox>();
  private readonly batches = new WeakMap<THREE.InstancedMesh, {
    probe: THREE.Mesh; spheres: THREE.Sphere[]; version: number; count: number;
  }>();
  private readonly instance = new THREE.Matrix4();
  private readonly pointer = new THREE.Vector2();
  private readonly candidates: Candidate[] = [];
  private readonly pool: Candidate[] = [];
  private readonly hits: THREE.Intersection[] = [];
  private readonly inverse = new THREE.Matrix4();
  private readonly local = new THREE.Ray();
  private readonly joints: THREE.Matrix4[] = [];
  private readonly rest = new THREE.Box3();
  private readonly posed = new THREE.Box3();
  private readonly part = new THREE.Box3();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private readonly hitPoint = new THREE.Vector3();
  /** Adjacent faces share corners. Reuse their skinning only within one ray against one mesh. */
  private readonly vertices = Array.from({ length: 512 }, () => ({ pass: 0, index: -1, point: new THREE.Vector3() }));
  private pass = 0;
  /** The objects from a root down to the one that `collect` is at, and how many of the first of them `renewPath` has done. */
  private readonly path: THREE.Object3D[] = [];
  private fresh = 0;
  /** For each object of the path: whether it, or anything above it up to the scene, sets its own matrix in every frame. */
  private readonly live: boolean[] = [];

  constructor(
    private readonly roots: readonly THREE.Object3D[],
    private readonly camera: THREE.PerspectiveCamera,
    private readonly priorityRoots: readonly THREE.Object3D[] = [],
  ) {}

  /** `x` and `y` run from -1 to 1, with +y up. Returns null over sky, hills and trees. */
  pick(x: number, y: number): string | null {
    return this.pickHit(x, y)?.sourceId ?? null;
  }

  /** Like `pick`, but also returns `personKey` when an individual person or Kohen was hit. */
  pickHit(x: number, y: number): PickHit | null {
    this.raycaster.setFromCamera(this.pointer.set(x, y), this.camera);
    this.raycaster.near = this.camera.near;
    this.raycaster.far = this.camera.far;
    return this.pickCurrentHit();
  }

  /** Test an arbitrary world-space ray (for WebXR controllers). Returns null over sky, hills and trees. */
  pickRay(origin: THREE.Vector3, direction: THREE.Vector3): string | null {
    return this.pickRayHit(origin, direction)?.sourceId ?? null;
  }

  /** Like `pickRay`, returning `personKey` when a person was hit. */
  pickRayHit(origin: THREE.Vector3, direction: THREE.Vector3): PickHit | null {
    this.raycaster.set(origin, direction);
    this.raycaster.near = 0.05;
    this.raycaster.far = 2000;
    return this.pickCurrentHit();
  }

  private pickFromRoots(roots: readonly THREE.Object3D[]): PickHit | null {
    const { raycaster, candidates, hits } = this;
    try {
      for (const root of roots) {
        if (!root.visible) continue;
        this.path.length = this.fresh = 0;
        this.collect(root, null);
      }
      if (candidates.length === 0) return null;
      candidates.sort(nearest);
      let found: THREE.Mesh | null = null;
      let bestInstanceId = -1;
      for (const { mesh, near } of candidates) {
        if (near > raycaster.far) break;
        hits.length = 0;
        this.intersect(mesh!);
        for (const hit of hits) {
          if (hit.distance > raycaster.far) continue;
          raycaster.far = hit.distance;
          found = mesh;
          bestInstanceId = typeof hit.instanceId === 'number' ? hit.instanceId : -1;
        }
      }
      const sourceId = sourceIdOf(found);
      if (!sourceId || !found) return null;
      const resolver = found.userData.resolvePerson as ((i: number) => string | null) | undefined;
      let personKey: string | undefined = typeof resolver === 'function' && bestInstanceId >= 0
        ? (resolver(bestInstanceId) ?? undefined)
        : undefined;
      if (!personKey) {
        for (let node: THREE.Object3D | null = found; node; node = node.parent) {
          if (typeof node.userData.personKey === 'string') {
            personKey = node.userData.personKey;
            break;
          }
        }
      }
      return personKey ? { sourceId, personKey } : { sourceId };
    } finally {
      // A pick may be the last one before an entire era is removed.
      for (const candidate of candidates) candidate.mesh = null;
      candidates.length = hits.length = 0;
      this.path.length = this.fresh = 0;
    }
  }

  private pickCurrentHit(): PickHit | null {
    if (this.priorityRoots.length > 0) {
      const savedFar = this.raycaster.far;
      const priorityHit = this.pickFromRoots(this.priorityRoots);
      if (priorityHit) return priorityHit;
      this.raycaster.far = savedFar;
    }
    return this.pickFromRoots(this.roots);
  }

  /** Far groves can contain thousands of instances. Test their local spheres
   * before transforming any triangles. Visibility repacks the buffer on a
   * camera change, so invalidate the cache on every matrix upload. */
  private intersectBatch(mesh: THREE.InstancedMesh): void {
    let batch = this.batches.get(mesh);
    if (!batch || batch.probe.geometry !== mesh.geometry) {
      batch = { probe: new THREE.Mesh(mesh.geometry, mesh.material), spheres: [], version: -1, count: 0 };
      this.batches.set(mesh, batch);
    }
    const { probe, spheres } = batch;
    if (batch.version !== mesh.instanceMatrix.version || batch.count !== mesh.count) {
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, this.instance);
        (spheres[i] ??= new THREE.Sphere()).copy(mesh.geometry.boundingSphere!).applyMatrix4(this.instance);
      }
      batch.version = mesh.instanceMatrix.version;
      batch.count = mesh.count;
    }
    this.local.copy(this.raycaster.ray).applyMatrix4(this.inverse.copy(mesh.matrixWorld).invert());
    probe.material = mesh.material;
    for (let i = 0; i < mesh.count; i++) {
      if (!this.local.intersectsSphere(spheres[i]!)) continue;
      mesh.getMatrixAt(i, this.instance);
      probe.matrixWorld.multiplyMatrices(mesh.matrixWorld, this.instance);
      const before = this.hits.length;
      probe.raycast(this.raycaster, this.hits);
      // Preserve the matched instance index so resolvePerson() works on >= 64 instanced crowds.
      for (let h = before; h < this.hits.length; h++) {
        this.hits[h]!.instanceId = i;
        this.hits[h]!.object = mesh;
      }
    }
  }

  private intersect(mesh: THREE.Mesh): void {
    const { raycaster, hits } = this;
    const { geometry } = mesh;
    const { index, drawRange } = geometry;
    const position = geometry.getAttribute('position');
    const skin = mesh as THREE.SkinnedMesh;
    // Even a small garment costs three bone transforms per triangle on a miss.
    const limit = skin.isSkinnedMesh ? BLOCK : 4 * BLOCK;
    const batch = mesh as THREE.InstancedMesh;
    if (batch.isInstancedMesh && batch.count >= 64 && !batch.morphTexture
      && mesh.raycast === THREE.InstancedMesh.prototype.raycast) return this.intersectBatch(batch);
    // Instance batches and custom targets do their own placement and hit testing.
    if (!index || index.count <= limit || !(position instanceof THREE.BufferAttribute)
      || (mesh as THREE.InstancedMesh).isInstancedMesh || Object.hasOwn(mesh, 'raycast')
      || Array.isArray(mesh.material) || drawRange.start % 3) return mesh.raycast(raycaster, hits);

    const { local, inverse, joints } = this;
    local.copy(raycaster.ray).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
    if (skin.isSkinnedMesh) {
      const { bones, boneInverses } = skin.skeleton;
      for (let i = 0; i < bones.length; i++) {
        const joint = joints[i] ??= new THREE.Matrix4();
        joint.multiplyMatrices(bones[i]!.matrixWorld, boneInverses[i]!).multiply(skin.bindMatrix).premultiply(skin.bindMatrixInverse);
      }
    }
    const { blocks, runs } = blocksOf(geometry, position, index);
    const end = Math.min(index.count, drawRange.start + drawRange.count);
    const back = mesh.material.side === THREE.BackSide;
    const cull = mesh.material.side !== THREE.DoubleSide;
    const { a, b, c, hitPoint } = this;
    this.pass++;
    let closest = Infinity;
    let face = -1;
    // -1: not asked yet. A run is asked about once, when the first of its blocks in the draw range comes up.
    let run = -1;
    let runMissed = false;
    for (let i = Math.floor(drawRange.start / BLOCK); i * BLOCK < end; i++) {
      const at = Math.floor(i / RUN);
      if (at !== run) {
        run = at;
        const stored = runs[at]!;
        const bound = this.boundsOf(stored, mesh);
        // A stored box is the exact union of its blocks. A box that was moved by joints or cloth gets room for rounding.
        runMissed = !local.intersectsBox(bound === stored.box ? bound : bound.expandByScalar(RUN_ROOM));
      }
      // The blocks are still asked in their order, so the same triangle wins as before.
      if (runMissed) continue;
      if (!local.intersectsBox(this.boundsOf(blocks[i]!, mesh))) continue;
      const stop = Math.min(end, (i + 1) * BLOCK);
      for (let j = Math.max(i * BLOCK, drawRange.start); j < stop; j += 3) {
        this.vertex(mesh, index.getX(j), a);
        this.vertex(mesh, index.getX(j + 1), b);
        this.vertex(mesh, index.getX(j + 2), c);
        if (!local.intersectTriangle(back ? c : a, b, back ? a : c, cull, hitPoint)) continue;
        const distance = raycaster.ray.origin.distanceTo(hitPoint.applyMatrix4(mesh.matrixWorld));
        if (distance < raycaster.near || distance > raycaster.far || distance >= closest) continue;
        closest = distance;
        face = j;
      }
    }
    if (face !== -1) intersectRange(mesh, raycaster, hits, face, face + 3);
  }

  private vertex(mesh: THREE.Mesh, index: number, out: THREE.Vector3): void {
    if (!(mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      mesh.getVertexPosition(index, out);
      return;
    }
    const slot = this.vertices[index % this.vertices.length]!;
    if (slot.pass !== this.pass || slot.index !== index) {
      mesh.getVertexPosition(index, slot.point);
      slot.index = index;
      slot.pass = this.pass;
    }
    out.copy(slot.point);
  }

  /** The cloth moves before skinning. A blend of joints stays inside the union's bounding box. */
  private boundsOf({ box, bones, offsets }: Block, mesh: THREE.Mesh): THREE.Box3 {
    const weights = mesh.morphTargetInfluences;
    if (weights && offsets.length) {
      let margin = 0;
      for (let i = 0; i < offsets.length; i++) margin += offsets[i]! * Math.abs(weights[i]!);
      box = this.rest.copy(box).expandByScalar(margin);
    }
    if (!(mesh as THREE.SkinnedMesh).isSkinnedMesh) return box;
    this.posed.makeEmpty();
    for (const bone of bones) this.posed.union(this.part.copy(box).applyMatrix4(this.joints[bone]!));
    return this.posed.expandByScalar(1e-6);
  }

  // freezeStaticTransforms leaves animated branches live. Only aggregate
  // groups of frozen, ordinary leaf meshes. Include hidden LODs so visibility
  // changes need no rebuild. Nested groups are tested on their own descent.
  private missesFrozenGroup(group: THREE.Object3D): boolean {
    const children = group.children;
    if (group.matrixAutoUpdate || children.length < 4 || (group as THREE.Mesh).isMesh) return false;
    let cached = this.frozen.get(group);
    for (let i = 0; i < children.length; i++) {
      const mesh = children[i] as THREE.Mesh;
      if (!mesh.isMesh || mesh.matrixAutoUpdate || mesh.children.length || mesh.userData.worldBounds
        || mesh.morphTargetInfluences || mesh.raycast !== THREE.Mesh.prototype.raycast
        || !(mesh.geometry.attributes.position instanceof THREE.BufferAttribute)
        || mesh.geometry.attributes.position.usage !== THREE.StaticDrawUsage) return false;
      const saved = cached?.children[i];
      if (saved?.mesh !== mesh || saved.geometry !== mesh.geometry || !saved.matrix.equals(mesh.matrix)) cached = undefined;
    }
    if (!cached || cached.children.length !== children.length) {
      const local = new THREE.Box3();
      const parts = children.map(child => {
        const mesh = child as THREE.Mesh;
        const { geometry, matrix } = mesh;
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        local.union(this.groupBox.copy(geometry.boundingBox!).applyMatrix4(matrix));
        return { mesh, geometry, matrix: matrix.clone() };
      });
      this.frozen.set(group, cached = { children: parts, local });
    }
    this.renewPath();
    // Transform the box first, so non-uniformly scaled ancestors are safe.
    this.groupBox.copy(cached.local).applyMatrix4(group.matrixWorld).getBoundingSphere(this.groupSphere);
    return !this.raycaster.ray.intersectsSphere(this.groupSphere);
  }

  /**
   * Renew the world matrices from the scene down to the object that `collect` is at. Each object is renewed once in a
   * pick, the first time that a mesh or a frozen group below it needs its place. Before, every mesh called
   * `updateWorldMatrix(true, false)`, which walks up to the scene and renews all of that again. The same objects are
   * renewed as before, with the same result: joints with no mesh under them, and everything inside a moving figure,
   * keep the matrices of the last frame.
   *
   * three renews a frozen object only if it is marked or if something above it was renewed in the same call. A second
   * call from further down finds the marks cleared, so there only an object that sets its own matrix (`live`) still
   * renews what is below it. The third argument carries exactly that, as a walk from the scene would.
   */
  private renewPath(): void {
    const { path, fresh } = this;
    let force = fresh === 0
      ? (path[0]!.parent?.updateWorldMatrix(true, false) as unknown as boolean | undefined) === true
      : this.live[fresh - 1]!;
    const renew = THREE.Object3D.prototype.updateWorldMatrix as unknown as (this: THREE.Object3D, parents: boolean, children: boolean, force: boolean) => boolean;
    for (let i = fresh; i < path.length; i++) force = renew.call(path[i]!, false, false, force);
    this.fresh = path.length;
  }

  /** `figure` is the distance to the box of the moving figure that holds this object, if any. */
  private collect(object: THREE.Object3D, figure: number | null): void {
    if (!object.visible || object.userData.shadowOnly) return;
    const { path, live } = this;
    const depth = path.length;
    if (depth === 0) {
      let above = false;
      for (let at = object.parent; at && !above; at = at.parent) above = at.matrixAutoUpdate;
      live[0] = above || object.matrixAutoUpdate;
    } else live[depth] = live[depth - 1]! || object.matrixAutoUpdate;
    path.push(object);
    const { worldBounds } = object.userData as { worldBounds?: THREE.Box3 };
    let open = true;
    if (worldBounds) {
      const near = this.entry(worldBounds);
      if (near === null) open = false;
      else figure = near;
    } else if (figure === null && this.missesFrozenGroup(object)) open = false;
    if (open) {
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh && mesh.layers.test(this.raycaster.layers) && !isLightEffect(mesh)) {
        const near = figure ?? this.meshEntry(mesh);
        if (near !== null) {
          const slot = this.pool[this.candidates.length] ??= { mesh: null, near: 0 };
          slot.mesh = mesh;
          slot.near = near;
          this.candidates.push(slot);
        }
      }
      const { children } = object;
      for (let i = 0; i < children.length; i++) this.collect(children[i]!, figure);
    }
    path.length--;
    if (this.fresh > path.length) this.fresh = path.length;
  }

  private entry(box: THREE.Box3): number | null {
    const { ray } = this.raycaster;
    if (box.containsPoint(ray.origin)) return 0;
    return ray.intersectBox(box, entryPoint) ? entryPoint.distanceTo(ray.origin) : null;
  }

  private static sameMatrix(world: ArrayLike<number>, cached: Float32Array): boolean {
    for (let i = 0; i < 16; i++) {
      if (Math.fround(world[i]!) !== cached[i]) return false;
    }
    return true;
  }

  private meshEntry(mesh: THREE.Mesh): number | null {
    // The mesh is the last object of the path.
    this.renewPath();
    const instanced = mesh as THREE.InstancedMesh;
    const isInstanced = Boolean(instanced.isInstancedMesh);
    const instanceVersion = isInstanced ? instanced.instanceMatrix.version : -1;
    const instanceCount = isInstanced ? instanced.count : -1;
    const worldElements = mesh.matrixWorld.elements;
    let cached = this.boxes.get(mesh);
    if (!cached) {
      cached = {
        sphere: new THREE.Sphere(),
        geometry: mesh.geometry,
        box: new THREE.Box3(),
        matrix: new Float32Array(16),
        instanceVersion: -2,
        instanceCount: -2,
        lastBoxTime: 0,
      };
      this.boxes.set(mesh, cached);
    }
    const replaced = cached.geometry !== mesh.geometry;
    const instanceChanged = isInstanced
      && (replaced || cached.instanceVersion !== instanceVersion || cached.instanceCount !== instanceCount);
    if (replaced || instanceChanged || !SourcePicker.sameMatrix(worldElements, cached.matrix)) {
      if (isInstanced) {
        const now = performance.now();
        const reuseDynamicBox = !replaced
          && instanced.boundingBox !== null
          && instanced.instanceMatrix.usage === THREE.DynamicDrawUsage
          && instanceCount <= cached.instanceCount
          && now - cached.lastBoxTime < 400;
        const ownBox = instanced.boundingBox !== null && Object.hasOwn(mesh, 'raycast');
        if (instanceChanged && !ownBox && (!reuseDynamicBox || !instanced.boundingBox)) {
          instanced.computeBoundingBox();
          cached.lastBoxTime = now;
        }
        cached.box.copy(instanced.boundingBox!);
      } else {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        cached.box.copy(mesh.geometry.boundingBox!);
      }
      cached.box.applyMatrix4(mesh.matrixWorld);
      cached.geometry = mesh.geometry;
      if (isInstanced) cached.box.getBoundingSphere(cached.sphere);
      cached.matrix.set(worldElements);
      cached.instanceVersion = instanceVersion;
      cached.instanceCount = instanceCount;
    }
    if (isInstanced && instanceCount >= 64 && !instanced.morphTexture
      && mesh.raycast === THREE.InstancedMesh.prototype.raycast
      && !this.raycaster.ray.intersectsSphere(cached.sphere)) return null;
    return this.entry(cached.box);
  }
}

function letsLightThrough(material: THREE.Material): boolean {
  return (
    material.transparent ||
    (material as THREE.ShaderMaterial).isShaderMaterial === true ||
    material.userData?.tslFromShader === true
  );
}

function isAdditiveLightEffect(material: THREE.Material): boolean {
  return (
    material.transparent &&
    !material.depthWrite &&
    material.blending === THREE.AdditiveBlending
  );
}

/** Sunbeams, flames and smoke let the ray through to what stands behind them. */
function isLightEffect(mesh: THREE.Mesh): boolean {
  if (mesh.userData?.sunbeamMaterial) return true;
  const { material } = mesh;
  const hasOwnSource = typeof mesh.userData?.sourceId === 'string';
  // This runs for every visible mesh of every pick, so it makes no array and no closure.
  let additive = false;
  let lets = false;
  if (Array.isArray(material)) {
    for (let i = 0; i < material.length; i++) {
      const one = material[i]!;
      if (!additive && isAdditiveLightEffect(one)) additive = true;
      if (!lets && letsLightThrough(one)) lets = true;
    }
  } else {
    additive = isAdditiveLightEffect(material);
    lets = letsLightThrough(material);
  }
  // Volumetric additive light/ray effects without an explicit own sourceId must never inherit a parent room tag.
  if (!hasOwnSource && additive) return true;
  return lets && sourceIdOf(mesh) === null;
}
