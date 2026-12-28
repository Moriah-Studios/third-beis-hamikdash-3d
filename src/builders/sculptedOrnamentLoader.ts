/**
 * Lazy HD/Lite sculpted ornament and hillside flora swapper.
 *
 * Holds its models through `createHeroAssetScope()` from `src/engine/assetLibrary.ts` (not the shared
 * `loadHeroAsset()` / `disposeHeroAsset()` pair, whose callers all count as one holder; the library itself loads with the
 * first `high` or `ultra` request, so that it stays out of the initial bundle) to upgrade tagged LOD-0
 * `InstancedMesh` ornaments (`temple_rosette_sculpt`, `temple_pomegranate_sculpt`)
 * and hillside groves (`judean_olive_sculpt`, `judean_cypress_sculpt`), plus the Judean landscape set
 * (limestone crag, bedrock ledge, karst scarp, talus boulder, gnarled olive, batha scrub, tussock grass) on desktop
 * `high` (`lite` GLB) and `ultra` (`hd` GLB) tiers while keeping startup at 0 bytes
 * and leaving `ultra_low`, `low`, and `medium` on their lean procedural fallbacks.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HeroAssetScope, HeroAssetTier } from '../engine/assetLibrary';
import type { QualityPreset } from '../engine/scene';
import { applyBoxUV } from '../materials/textures';
import { indexExact, refreshOrnament } from '../engine/visibility';
export {
  SILHOUETTE_LOD0_CUTOFF_M,
  getLodPriorityBucket,
  getSilhouetteLod0Cutoff,
  type LodPriorityBucket,
} from '../materials/shaders';

export type SculptedOrnamentName =
  | 'temple_rosette_sculpt'
  | 'temple_pomegranate_sculpt'
  | 'temple_golden_vine_cluster_sculpt'
  | 'temple_palm_relief_sculpt'
  | 'judean_olive_sculpt'
  | 'judean_cypress_sculpt'
  | 'judean_outcrop_crag_sculpt'
  | 'judean_bedrock_ledge_sculpt'
  | 'judean_karst_scarp_sculpt'
  | 'judean_talus_boulder_sculpt'
  | 'judean_olive_gnarled_sculpt'
  | 'judean_date_palm_sculpt'
  | 'street_pilgrimage_props_sculpt'
  | 'judean_maquis_scrub_sculpt'
  | 'judean_tussock_grass_sculpt';

export interface SculptedFoliagePalette {
  readonly canopyLow: readonly [number, number, number];
  readonly canopyHigh: readonly [number, number, number];
  readonly barkLow: readonly [number, number, number];
  readonly barkHigh: readonly [number, number, number];
}

export interface SculptedAssetSwapper {
  setQuality(q: QualityPreset): Promise<void>;
  dispose(): void;
}

export interface SculptedSwapperOptions {
  /** Uniform scale applied to extracted ornament geometries (e.g. `AMAH` for architectural ornaments). */
  readonly ornamentScale?: number;
}

const VALID_ASSETS: ReadonlySet<string> = new Set<SculptedOrnamentName>([
  'temple_rosette_sculpt',
  'temple_pomegranate_sculpt',
  'temple_golden_vine_cluster_sculpt',
  'temple_palm_relief_sculpt',
  'judean_olive_sculpt',
  'judean_cypress_sculpt',
  'judean_outcrop_crag_sculpt',
  'judean_bedrock_ledge_sculpt',
  'judean_karst_scarp_sculpt',
  'judean_talus_boulder_sculpt',
  'judean_olive_gnarled_sculpt',
  'judean_date_palm_sculpt',
  'street_pilgrimage_props_sculpt',
  'judean_maquis_scrub_sculpt',
  'judean_tussock_grass_sculpt',
]);

/** Woody and stone meshes take the bark palette (`aLeaf = 0`); every other mesh is canopy (`aLeaf = 1`). */
const SOLID_MESH_RE = /bark|bedrock|rock|crag|scarp|ledge|boulder|talus/i;
/** Fields set directly on hillside materials that `Material.clone()` does not copy. */
const ROCK_BY_HAND = ['onBeforeRender', 'setupFog', 'tbLamps'] as const;

type RockLook = {
  readonly map: THREE.Texture;
  readonly normalMap: THREE.Texture;
  readonly roughnessMap: THREE.Texture;
  readonly made: Map<THREE.Material, THREE.Material>;
};
const rockLooks = new WeakMap<THREE.BufferGeometry, RockLook>();
/** Original hillside material saved before a sculpted rock mesh receives its baked PBR maps. */
const rockPlain = new WeakMap<THREE.Mesh, THREE.Material>();

/** Comes with the first sculpted plant. */
let leafCards: typeof import('./sculptedLeafCards') | undefined;

const slotKey = (asset: string, tier: HeroAssetTier) => `${asset}:${tier}`;

function dressedRock(source: THREE.MeshStandardMaterial, look: RockLook): THREE.Material {
  const copy = source.clone();
  const given = source as Partial<Record<(typeof ROCK_BY_HAND)[number], unknown>>;
  for (const key of ROCK_BY_HAND) if (Object.hasOwn(source, key)) Object.assign(copy, { [key]: given[key] });
  const userData: Record<string, unknown> = { ...source.userData };
  delete userData.tbSolidCrossSection;
  Object.defineProperty(userData, 'tsl', { enumerable: true, get: () => source.userData.tsl });
  const defines: Record<string, unknown> = { ...source.defines, TB_NO_POINT_LIGHTS: '', TB_SCULPTED_ROCK_PBR: '' };
  delete defines.TB_SOLID_LIMESTONE_STRATA;
  delete defines.TB_SOLID_CEDAR_CUT;
  Object.assign(copy, {
    name: 'sculpted-rock-pbr',
    userData,
    defines,
    map: look.map,
    normalMap: look.normalMap,
    roughnessMap: look.roughnessMap,
    roughness: 1,
    metalness: 0,
    side: THREE.FrontSide,
    vertexColors: true,
  });
  if ('isNodeMaterial' in source) {
    // Keep inherited positionNode (Herodian/Modern/Today clearing) and aerial haze; sample baked rock PBR maps natively.
    Object.assign(copy, { colorNode: null, normalNode: null, roughnessNode: null, maskNode: null });
    return copy;
  }
  copy.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer);
    // Baked Cycles strata & karst maps carry authentic Judean limestone relief; strip untextured-blob darkening so WebGL2 === WebGPU.
    shader.fragmentShader = shader.fragmentShader.replace(/#include <color_fragment>[\s\S]*?tbRockNear\);/, '#include <color_fragment>');
  };
  copy.customProgramCacheKey = () => source.customProgramCacheKey();
  let own = 0;
  Object.defineProperty(copy, 'version', { get: () => own + source.version, set: (next: number) => { own = next - source.version; } });
  return copy;
}

/** Give a sculpted rock mesh its baked PBR limestone maps, or restore its plain hillside material on fallback/dispose. */
export function dressRockMaps(mesh: THREE.Mesh): void {
  const look = rockLooks.get(mesh.geometry);
  const source = rockPlain.get(mesh) ?? (mesh.material as THREE.Material);
  if (!look) {
    if (rockPlain.delete(mesh)) mesh.material = source;
    return;
  }
  rockPlain.set(mesh, source);
  let copy = look.made.get(source);
  if (!copy) {
    copy = dressedRock(source as THREE.MeshStandardMaterial, look);
    look.made.set(source, copy);
  }
  mesh.material = copy;
}

/**
 * The patch-compacted groves (`userData.patchCulled`) draw only the patches in view, so their `count`
 * shrinks with the camera. Their bounds stay the conservative ones the terrain built; recompute only the rest.
 */
function refreshBounds(mesh: THREE.InstancedMesh): void {
  leafCards?.dressLeafCards(mesh);
  dressRockMaps(mesh);
  refreshOrnament(mesh);
  if (mesh.userData.patchCulled === true || mesh.count <= 0) return;
  mesh.computeBoundingSphere();
}

function tierForQuality(q: QualityPreset): HeroAssetTier | null {
  if (q === 'ultra') return 'hd';
  if (q === 'high') return 'lite';
  return null;
}

function keepAttributes(g: THREE.BufferGeometry, keep: ReadonlySet<string>): void {
  for (const name of Object.keys(g.attributes)) {
    if (!keep.has(name)) g.deleteAttribute(name);
  }
}

/**
 * Promote quantized / interleaved glTF attributes (e.g. Meshopt Int16Array in [-1, 1])
 * into plain Float32Array buffers before `applyMatrix4` so node scales/translations never overflow.
 */
function dequantizeAttributes(geometry: THREE.BufferGeometry): void {
  for (const [name, attr] of Object.entries(geometry.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') continue;
    const isInterleaved = attr instanceof THREE.InterleavedBufferAttribute;
    if (!isInterleaved && !attr.normalized && attr.array instanceof Float32Array) continue;
    const out = new Float32Array(attr.count * attr.itemSize);
    for (let i = 0; i < attr.count; i++) {
      const base = i * attr.itemSize;
      out[base] = attr.getX(i);
      if (attr.itemSize >= 2) out[base + 1] = attr.getY(i);
      if (attr.itemSize >= 3) out[base + 2] = attr.getZ(i);
      if (attr.itemSize >= 4) out[base + 3] = attr.getW(i);
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(out, attr.itemSize, false));
  }
}

/** Preserve the original flat-normal fallback for a mesh without authored normals. */
function ensureNormals(g: THREE.BufferGeometry): void {
  if (g.hasAttribute('normal')) return;
  if (g.index) {
    const { array, count } = g.index;
    for (const name of ['position', 'uv']) {
      const attr = g.getAttribute(name);
      if (!attr) continue;
      const size = attr.itemSize;
      const out = new Float32Array(count * size);
      for (let i = 0; i < count; i++) {
        for (let k = 0; k < size; k++) out[i * size + k] = attr.array[array[i]! * size + k]!;
      }
      g.setAttribute(name, new THREE.BufferAttribute(out, size));
    }
    g.setIndex(null);
  }
  g.computeVertexNormals();
}

/** Same per-face projection as applyBoxUV. Split an indexed corner only
 * where neighbouring triangles choose different faces of the UV box. */
function projectOrnamentUV(g: THREE.BufferGeometry, tile: number): void {
  if (!g.index) { applyBoxUV(g, tile); return; }
  const p = g.getAttribute('position'), n = g.getAttribute('normal');
  const { array } = g.index;
  const slots = new Uint32Array(p.count * 6);
  const positions: number[] = [], normals: number[] = [], uv: number[] = [];
  const indices = new Uint32Array(array.length);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < array.length; i += 3) {
    a.fromBufferAttribute(p, array[i]!);
    b.fromBufferAttribute(p, array[i + 1]!);
    c.fromBufferAttribute(p, array[i + 2]!);
    const face = b.sub(a).cross(c.sub(a));
    const ax = Math.abs(face.x), ay = Math.abs(face.y), az = Math.abs(face.z);
    const axis = ay >= ax && ay >= az ? 1 : ax >= az ? 0 : 2;
    const sign = Math.sign(face.getComponent(axis) || 1);
    for (let k = i; k < i + 3; k++) {
      const v = array[k]!;
      const key = 6 * v + 2 * axis + Number(sign < 0);
      if (!slots[key]) {
        positions.push(p.getX(v), p.getY(v), p.getZ(v));
        normals.push(n.getX(v), n.getY(v), n.getZ(v));
        const x = p.getX(v) + 0, y = p.getY(v) + 0, z = p.getZ(v) + 0;
        uv.push((axis === 0 ? -z * sign : axis === 1 ? x : x * sign) / tile, (axis === 1 ? -z * sign : y) / tile);
        slots[key] = uv.length / 2;
      }
      indices[k] = slots[key]! - 1;
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(indices, 1));
}

/**
 * Extract and merge all mesh geometries under `group` with local transforms baked in,
 * normalizing strictly to indexed `{ position, normal, uv }` (plus vertex-color patina
 * matching `templeArchitecture.ts`'s `inCarved` shader when `withPatina` is true).
 */
export function extractOrnamentGeometry(
  group: THREE.Group,
  boxUvTile = 1.2,
  scale = 1,
  withPatina = false,
): THREE.BufferGeometry | null {
  group.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const rel = new THREE.Matrix4();
  const parts: THREE.BufferGeometry[] = [];
  // Box UVs for the shared gold: the UVs of these models fit only the pictures that they carry.
  const keep = new Set(['position', 'normal']);

  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !(obj.geometry instanceof THREE.BufferGeometry)) return;
    rel.multiplyMatrices(invRoot, obj.matrixWorld);
    const cloned = obj.geometry.clone();
    dequantizeAttributes(cloned);
    cloned.applyMatrix4(rel);
    keepAttributes(cloned, keep);
    ensureNormals(cloned);
    projectOrnamentUV(cloned, boxUvTile);
    parts.push(cloned.index ? cloned : indexExact(cloned));
  });

  if (parts.length === 0) return null;
  const merged = parts.length === 1 ? parts[0]! : mergeGeometries(parts, false);
  if (parts.length > 1) for (const p of parts) p.dispose();
  if (!merged) return null;
  if (scale !== 1) merged.scale(scale, scale, scale);
  indexExact(merged);
  merged.computeBoundingBox();
  if (withPatina) {
    const pos = merged.getAttribute('position');
    const nrm = merged.getAttribute('normal');
    const minZ = merged.boundingBox!.min.z;
    const zSpan = Math.max(1e-4, merged.boundingBox!.max.z - minZ);
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const zNorm = Math.max(0, Math.min(1, (pos.getZ(i) - minZ) / zSpan));
      const nz = nrm ? Math.max(0, nrm.getZ(i)) : 0;
      const t = Math.max(0, Math.min(1, 0.28 + 0.50 * zNorm + 0.28 * nz));
      const s = t * t * (3 - 2 * t);
      colors[i * 3] = 0.30 + (1.0 - 0.30) * s;
      colors[i * 3 + 1] = 0.14 + (0.96 - 0.14) * s;
      colors[i * 3 + 2] = 0.04 + (0.88 - 0.04) * s;
    }
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Extract an opaque sculpted limestone formation with baked Cycles PBR maps (`map`, `normalMap`, `roughnessMap`),
 * preserving UVs, indexed topology, `aLeaf = 0`, and neutral P5-safe crevice AO (`[0.97, 1.07]`) so runtime
 * `albedo * vertexAO * instanceColor` stays strictly `Y >= 0.55` across WebGL2 and WebGPU.
 */
export function extractRockGeometry(group: THREE.Group): THREE.BufferGeometry | null {
  const meshes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry instanceof THREE.BufferGeometry) meshes.push(obj);
  });
  if (meshes.length === 0) return null;
  const firstMat = meshes[0]!.material;
  const allTexturedRocks = meshes.every((m) => {
    const mat = m.material;
    return SOLID_MESH_RE.test(m.name)
      && mat instanceof THREE.MeshStandardMaterial
      && mat.alphaTest <= 0
      && Boolean(mat.map && mat.normalMap && mat.roughnessMap)
      && m.geometry.hasAttribute('uv');
  });
  if (!allTexturedRocks || !firstMat.map || !firstMat.normalMap || !firstMat.roughnessMap) return null;

  const invRoot = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const rel = new THREE.Matrix4();
  const parts: THREE.BufferGeometry[] = [];
  const keep = new Set(['position', 'normal', 'uv', 'color', 'aLeaf']);

  for (const obj of meshes) {
    rel.multiplyMatrices(invRoot, obj.matrixWorld);
    const cloned = obj.geometry.clone();
    dequantizeAttributes(cloned);
    cloned.applyMatrix4(rel);
    keepAttributes(cloned, keep);
    ensureNormals(cloned);
    const pos = cloned.getAttribute('position');
    const bakedAo = cloned.getAttribute('color');
    let meanAo = 1;
    if (bakedAo && bakedAo.count === pos.count) {
      let sum = 0;
      for (let i = 0; i < pos.count; i++) sum += bakedAo.getX(i);
      meanAo = Math.max(0.2, sum / Math.max(1, pos.count));
    }
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const aoMul = bakedAo && bakedAo.count === pos.count
        ? Math.max(0.97, Math.min(1.07, 0.94 + 0.08 * (bakedAo.getX(i) / meanAo)))
        : 1.02;
      colors[i * 3] = aoMul;
      colors[i * 3 + 1] = aoMul;
      colors[i * 3 + 2] = aoMul;
    }
    cloned.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    cloned.setAttribute('aLeaf', new THREE.BufferAttribute(new Float32Array(pos.count), 1));
    parts.push(cloned.index ? cloned : indexExact(cloned));
  }

  const merged = parts.length === 1 ? parts[0]! : mergeGeometries(parts, false);
  if (parts.length > 1) for (const p of parts) p.dispose();
  if (!merged) return null;
  indexExact(merged);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();

  const look: RockLook = {
    map: firstMat.map,
    normalMap: firstMat.normalMap,
    roughnessMap: firstMat.roughnessMap,
    made: new Map(),
  };
  rockLooks.set(merged, look);
  merged.addEventListener('dispose', () => {
    for (const mat of look.made.values()) mat.dispose();
    look.made.clear();
  });
  return merged;
}

/**
 * Extract bark and stone (`aLeaf = 0`, see `SOLID_MESH_RE`) and `canopy` (`aLeaf = 1`) meshes under `group`,
 * producing an indexed `{ position, normal, color, aLeaf }` geometry matching
 * `createFoliageMaterial()` in `src/engine/scene.ts` on both WebGL2 and WebGPU.
 */
export function extractFoliageGeometry(
  group: THREE.Group,
  palette: SculptedFoliagePalette,
): THREE.BufferGeometry | null {
  group.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const rel = new THREE.Matrix4();
  const parts: THREE.BufferGeometry[] = [];
  const keep = new Set(['position', 'normal', 'color', 'aLeaf']);

  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !(obj.geometry instanceof THREE.BufferGeometry)) return;
    rel.multiplyMatrices(invRoot, obj.matrixWorld);
    const cloned = obj.geometry.clone();
    dequantizeAttributes(cloned);
    cloned.applyMatrix4(rel);
    keepAttributes(cloned, keep);
    ensureNormals(cloned);
    cloned.computeBoundingBox();
    const box = cloned.boundingBox!;
    const pos = cloned.getAttribute('position');
    const bakedAo = cloned.getAttribute('color');
    const isBark = SOLID_MESH_RE.test(obj.name);
    const low = isBark ? palette.barkLow : palette.canopyLow;
    const high = isBark ? palette.barkHigh : palette.canopyHigh;
    // Sculpted 3D grass blades (tussock) have real geometry silhouettes; set aLeaf = 0 so both GLSL
    // (scene.ts: vLeaf > 0.5) and WGSL (tslShaders.ts: jitter * leaf * 1.5) skip leaf-card jitter identically.
    const leaf = isBark || /tussock/i.test(obj.name) ? 0 : 1;
    let meanAo = 1;
    if (bakedAo && bakedAo.count === pos.count) {
      let sum = 0;
      for (let i = 0; i < pos.count; i++) sum += bakedAo.getX(i);
      meanAo = Math.max(0.15, sum / Math.max(1, pos.count));
    }
    const colors = new Float32Array(pos.count * 3);
    const span = Math.max(1e-6, box.max.y - box.min.y);
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) - box.min.y) / span;
      const aoMul = bakedAo && bakedAo.count === pos.count
        ? Math.max(0.78, Math.min(1.12, 0.76 + 0.24 * (bakedAo.getX(i) / meanAo)))
        : 1;
      colors[i * 3] = (low[0] + (high[0] - low[0]) * t) * aoMul;
      colors[i * 3 + 1] = (low[1] + (high[1] - low[1]) * t) * aoMul;
      colors[i * 3 + 2] = (low[2] + (high[2] - low[2]) * t) * aoMul;
    }
    cloned.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    cloned.setAttribute('aLeaf', new THREE.BufferAttribute(new Float32Array(pos.count).fill(leaf), 1));
    parts.push(cloned.index ? cloned : indexExact(cloned));
  });

  if (parts.length === 0) return null;
  const merged = parts.length === 1 ? parts[0]! : mergeGeometries(parts, false);
  if (parts.length > 1) for (const p of parts) p.dispose();
  if (!merged) return null;
  indexExact(merged);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Find all `InstancedMesh`es tagged with `userData.sculptAsset` under `root` and swap
 * their LOD-0 geometry lazily between procedural fallback (`ultra_low`/`low`/`medium`)
 * and compiled Meshopt GLBs (`high` -> `'lite'`, `ultra` -> `'hd'`).
 */
export function createSculptedAssetSwapper(
  root: THREE.Object3D,
  options: SculptedSwapperOptions = {},
): SculptedAssetSwapper {
  const ornamentScale = options.ornamentScale ?? 1;
  let token = 0;
  let disposed = false;
  let currentTier: HeroAssetTier | null = null;
  const activeTiers = new Map<SculptedOrnamentName, HeroAssetTier>();
  const swappedGeos = new Map<string, THREE.BufferGeometry>();
  let assets: HeroAssetScope | null = null;
  const loadAsset = async (asset: SculptedOrnamentName, tier: HeroAssetTier): Promise<THREE.Group> => {
    const { createHeroAssetScope } = await import('../engine/assetLibrary');
    // `dispose()` has released the scope for good, so a request that waited for the library must not start a load.
    if (disposed) throw new Error('The swapper was disposed while the asset library loaded');
    assets ??= createHeroAssetScope();
    return assets.load(asset, tier);
  };
  /**
   * In-flight requests of this swapper, counted by `${asset}:${tier}`. A request that finishes stale or fails must
   * not free a model that a newer request still waits for: the scope rejects a load that it released meanwhile.
   * Other swappers have scopes of their own.
   */
  const pendingLoads = new Map<string, number>();
  const acquirePending = (slot: string): void => {
    pendingLoads.set(slot, (pendingLoads.get(slot) ?? 0) + 1);
  };
  const releasePending = (slot: string): void => {
    const left = (pendingLoads.get(slot) ?? 0) - 1;
    if (left > 0) pendingLoads.set(slot, left);
    else pendingLoads.delete(slot);
  };

  const collectTargets = (): THREE.InstancedMesh[] => {
    const out: THREE.InstancedMesh[] = [];
    root.traverse((obj) => {
      if (!(obj instanceof THREE.InstancedMesh)) return;
      const asset = obj.userData?.sculptAsset as string | undefined;
      if (!asset || !VALID_ASSETS.has(asset)) return;
      if (!obj.userData.baseGeometry) obj.userData.baseGeometry = obj.geometry;
      out.push(obj);
    });
    return out;
  };

  const restoreBases = (targets: readonly THREE.InstancedMesh[]): void => {
    for (const mesh of targets) {
      const base = mesh.userData.baseGeometry as THREE.BufferGeometry | undefined;
      if (base && mesh.geometry !== base) {
        mesh.geometry = base;
        refreshBounds(mesh);
      }
    }
    for (const g of swappedGeos.values()) g.dispose();
    swappedGeos.clear();
    for (const [name, tier] of activeTiers) assets?.release(name, tier);
    activeTiers.clear();
  };

  return {
    async setQuality(q: QualityPreset): Promise<void> {
      if (disposed) return;
      const nextTier = tierForQuality(q);
      const myToken = ++token;
      const targets = collectTargets();
      if (!nextTier) {
        currentTier = null;
        restoreBases(targets);
        return;
      }
      if (nextTier === currentTier && targets.every((m) => m.geometry !== m.userData.baseGeometry)) {
        return;
      }

      const meshNeedsPatina = (mesh: THREE.InstancedMesh): boolean =>
        Boolean(
          (mesh.material as THREE.MeshStandardMaterial)?.vertexColors
            || (mesh.userData.baseGeometry as THREE.BufferGeometry | undefined)?.getAttribute('color'),
        );
      const unique = new Map<string, { asset: SculptedOrnamentName; palette?: SculptedFoliagePalette; withPatina: boolean }>();
      for (const mesh of targets) {
        const asset = mesh.userData.sculptAsset as SculptedOrnamentName;
        const palette = mesh.userData.sculptFoliagePalette as SculptedFoliagePalette | undefined;
        const withPatina = !palette && meshNeedsPatina(mesh);
        const key = palette ? `${asset}:foliage` : withPatina ? `${asset}:ornament:patina` : `${asset}:ornament`;
        if (!unique.has(key)) unique.set(key, { asset, palette, withPatina });
      }

      // Date palms use their full-crown hd GLB on both high and ultra (~6-11 visible within 74 m) so their
      // 74 m silhouette matches the hd-baked 8x8 hemi-octahedral impostor at every yaw (< 12% cov, <= 4 px).
      const tierFor = (asset: SculptedOrnamentName): HeroAssetTier =>
        asset === 'judean_date_palm_sculpt' ? 'hd' : nextTier;
      // Count this batch's requests before the first await and release them only once all have settled,
      // so a newer batch sees them as live until then. Reuse any already-active geometry at the same tier.
      const slots: string[] = [];
      for (const [key, { asset }] of unique) {
        const t = tierFor(asset);
        if (activeTiers.get(asset) === t && swappedGeos.has(key)) continue;
        slots.push(slotKey(asset, t));
      }
      for (const slot of slots) acquirePending(slot);
      let loaded: readonly (readonly [string, SculptedOrnamentName, HeroAssetTier, THREE.BufferGeometry | null, boolean])[];
      try {
        loaded = await Promise.all([...unique.entries()].map(async ([key, { asset, palette, withPatina }]) => {
          const assetTier = tierFor(asset);
          const reused = activeTiers.get(asset) === assetTier ? swappedGeos.get(key) : undefined;
          if (reused) return [key, asset, assetTier, reused, true] as const;
          try {
            const group = await loadAsset(asset, assetTier);
            if (palette) leafCards ??= await import('./sculptedLeafCards');
            const geo = palette
              ? extractRockGeometry(group) ?? leafCards!.extractLeafCards(group, palette) ?? extractFoliageGeometry(group, palette)
              : extractOrnamentGeometry(group, 1.2, ornamentScale, withPatina);
            return [key, asset, assetTier, geo, false] as const;
          } catch {
            return [key, asset, assetTier, null, false] as const;
          }
        }));
      } finally {
        for (const slot of slots) releasePending(slot);
      }
      /** Free `asset` at `nextTier` unless this swapper shows it or another request still waits for it. */
      const releaseUnused = (asset: SculptedOrnamentName, nextTier: HeroAssetTier, holders: ReadonlyMap<SculptedOrnamentName, HeroAssetTier>) => {
        if (holders.get(asset) === nextTier || pendingLoads.has(slotKey(asset, nextTier))) return;
        assets?.release(asset, nextTier);
      };

      if (disposed || myToken !== token) {
        for (const [, asset, assetTier, geo, reused] of loaded) {
          if (!reused) geo?.dispose();
          releaseUnused(asset, assetTier, activeTiers);
        }
        return;
      }

      const prevGeos = new Set(swappedGeos.values());
      const prevAssets = new Map(activeTiers);
      const nextGeos = new Map<string, THREE.BufferGeometry>();
      const nextAssets = new Map<SculptedOrnamentName, HeroAssetTier>();

      for (const [key, asset, assetTier, geo] of loaded) {
        if (!geo) continue;
        nextGeos.set(key, geo);
        nextAssets.set(asset, assetTier);
      }

      for (const mesh of targets) {
        const asset = mesh.userData.sculptAsset as SculptedOrnamentName;
        const palette = mesh.userData.sculptFoliagePalette as SculptedFoliagePalette | undefined;
        const withPatina = !palette && meshNeedsPatina(mesh);
        const key = palette ? `${asset}:foliage` : withPatina ? `${asset}:ornament:patina` : `${asset}:ornament`;
        // A failed load falls back to the procedural base, never to the previous tier's geometry (disposed below).
        const geo = nextGeos.get(key) ?? (mesh.userData.baseGeometry as THREE.BufferGeometry);
        if (mesh.geometry !== geo) {
          mesh.geometry = geo;
          refreshBounds(mesh);
        }
      }

      swappedGeos.clear();
      for (const [k, g] of nextGeos) swappedGeos.set(k, g);
      activeTiers.clear();
      for (const [n, t] of nextAssets) activeTiers.set(n, t);
      currentTier = nextTier;

      for (const oldGeo of prevGeos) {
        if (![...swappedGeos.values()].includes(oldGeo)) oldGeo.dispose();
      }
      for (const [name, tier] of prevAssets) {
        if (activeTiers.get(name) !== tier && !pendingLoads.has(slotKey(name, tier))) assets?.release(name, tier);
      }
      // A load whose extraction came back empty (or failed) is shown nowhere: free it unless it is still wanted.
      for (const [, asset, assetTier, geo] of loaded) {
        if (!geo) releaseUnused(asset, assetTier, activeTiers);
      }
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      ++token;
      restoreBases(collectTargets());
      assets?.releaseAll();
      currentTier = null;
    },
  };
}
