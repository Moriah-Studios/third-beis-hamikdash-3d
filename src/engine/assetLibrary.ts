/**
 * Shared loader for the sculpted hero models that `scripts/compile-hero-assets.mjs` writes to
 * `public/models/{lite,hd}/<name>.glb`.
 *
 * Nothing here costs start-up time: GLTFLoader and the Meshopt decoder are imported with the first model.
 * Each file is fetched and sanitized once. Callers get copies of the node tree that share its geometry,
 * materials and textures, so only this module may dispose of those.
 */
import * as THREE from 'three';
import { SOURCE_MAP } from '../data/sources';

export type HeroAssetTier = 'lite' | 'hd';

export interface SanitizeOptions {
  /** Torah source ids by node name, for a model whose nodes carry no `extras.sourceId`. */
  readonly sourceIds?: Readonly<Record<string, string>>;
}

type Clone = (source: THREE.Object3D) => THREE.Object3D;
interface LoadedAsset { readonly template: THREE.Group; readonly clone: Clone }

const ASSET_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const TIERS: readonly HeroAssetTier[] = ['lite', 'hd'];

const cache = new Map<string, Promise<LoadedAsset>>();
let toolchain: Promise<{ parse: (url: string) => Promise<THREE.Group>; clone: Clone }> | undefined;

function loadToolchain(): NonNullable<typeof toolchain> {
  toolchain ??= Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
    import('three/examples/jsm/utils/SkeletonUtils.js'),
  ]).then(([{ GLTFLoader }, { MeshoptDecoder }, { clone }]) => {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    return { parse: async (url: string) => (await loader.loadAsync(url)).scene, clone };
  }).catch((error: unknown) => {
    // A lost connection must not disable every later model.
    toolchain = undefined;
    throw error;
  });
  return toolchain;
}

/**
 * Remove a light or camera. glTF may hang other nodes below one, and those stay where they are.
 * A spot or directional light also has a target, which goes with it.
 */
function dropNode(node: THREE.Object3D): void {
  const target = (node as THREE.SpotLight).target as THREE.Object3D | undefined;
  const children = node.children.filter((child) => child !== target);
  if (children.length) {
    const stand = new THREE.Group();
    stand.name = node.name;
    stand.userData = node.userData;
    stand.position.copy(node.position);
    stand.quaternion.copy(node.quaternion);
    stand.scale.copy(node.scale);
    stand.add(...children);
    node.parent?.add(stand);
  }
  node.removeFromParent();
  if (node instanceof THREE.Light) node.dispose();
}

/** The scene holds PBR materials only. An unlit one would glow in the lit courts. */
function toStandard(material: THREE.Material): THREE.MeshStandardMaterial {
  if (material instanceof THREE.MeshStandardMaterial) return material; // MeshPhysicalMaterial too
  const { color, map } = material as THREE.MeshBasicMaterial;
  const standard = new THREE.MeshStandardMaterial({
    name: material.name, roughness: 0.8, metalness: 0, map: map ?? null, ...(color ? { color } : {}),
    transparent: material.transparent, opacity: material.opacity, alphaTest: material.alphaTest,
    side: material.side, vertexColors: material.vertexColors, depthWrite: material.depthWrite,
  });
  standard.userData = material.userData;
  material.dispose();
  return standard;
}

/**
 * Make a loaded glTF scene obey the rules of this project: no lights or cameras of its own, opaque
 * surfaces drawn from the front only, no point-light code, and plain PBR materials with no shader hooks,
 * so that the WebGPU renderer needs no fallback for them. Source tags that SOURCE_MAP does not know are
 * removed. Changes `root` and returns it. A second call changes nothing.
 */
export function sanitizeLoadedAsset<T extends THREE.Object3D>(root: T, { sourceIds = {} }: SanitizeOptions = {}): T {
  const extras: THREE.Object3D[] = [];
  const meshes: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (node !== root && (node instanceof THREE.Light || node instanceof THREE.Camera)) extras.push(node);
    else if (node instanceof THREE.Mesh) meshes.push(node);

    // GLTFLoader has already copied `extras` into userData. It keeps the original node name there as well,
    // because it strips characters such as ':' from `name`.
    const name = typeof node.userData.name === 'string' ? node.userData.name : node.name;
    const declared: unknown = node.userData.sourceId
      ?? (Object.hasOwn(sourceIds, name) ? sourceIds[name] : undefined);
    if (typeof declared === 'string' && Object.hasOwn(SOURCE_MAP, declared)) node.userData.sourceId = declared;
    else if (declared !== undefined) {
      console.warn(`Unknown Torah source id ${JSON.stringify(declared)} on "${name}"`);
      delete node.userData.sourceId;
    } else if (Object.hasOwn(SOURCE_MAP, name)) node.userData.sourceId = name;
  });
  extras.forEach(dropNode);

  const done = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  const sanitize = (source: THREE.Material): THREE.MeshStandardMaterial => {
    let material = done.get(source);
    if (!material) {
      material = toStandard(source);
      if (!material.transparent && material.alphaTest === 0) material.side = THREE.FrontSide;
      material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
      material.needsUpdate = true;
      done.set(source, material);
    }
    return material;
  };
  for (const mesh of meshes) {
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(sanitize) : sanitize(mesh.material);
  }
  return root;
}

/** Free the geometry, materials and textures below `root`. */
function disposeTree(root: THREE.Object3D): void {
  const textures = new Set<THREE.Texture>();
  root.traverse((node) => {
    if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose();
    const { geometry, material } = node as Partial<THREE.Mesh>;
    geometry?.dispose();
    for (const m of material ? [material].flat() : []) {
      for (const value of Object.values(m)) if (value instanceof THREE.Texture) textures.add(value);
      m.dispose();
    }
  });
  for (const texture of textures) {
    texture.dispose();
    const image: unknown = texture.source.data;
    if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) image.close();
  }
}

/**
 * Load `models/<tier>/<name>.glb`. Every call returns a new copy of the node tree, for the caller to place
 * and remove. Do not dispose of its geometry or materials, and clone a material before changing it: use
 * `disposeHeroAsset` once no copy is in a scene. A failed load is not kept, so a later call tries again.
 */
export async function loadHeroAsset(
  name: string, tier: HeroAssetTier, options?: SanitizeOptions,
): Promise<THREE.Group> {
  if (!ASSET_NAME_RE.test(name)) throw new Error(`Invalid hero asset name ${JSON.stringify(name)}`);
  if (!TIERS.includes(tier)) throw new Error(`Invalid hero asset tier ${JSON.stringify(tier)}`);
  const key = `${tier}/${name}`;
  let entry = cache.get(key);
  if (!entry) {
    entry = loadToolchain().then(async ({ parse, clone }) => {
      const template = await parse(`${import.meta.env.BASE_URL}models/${key}.glb`);
      template.name = name;
      return { template: sanitizeLoadedAsset(template, options), clone };
    });
    cache.set(key, entry);
    const started = entry;
    started.catch(() => { if (cache.get(key) === started) cache.delete(key); });
  }
  const { template, clone } = await entry;
  if (cache.get(key) !== entry) throw new Error(`Hero asset "${key}" was disposed while it loaded`);
  return clone(template) as THREE.Group;
}

/** Free one model, in one tier or in both. Take its copies out of the scene first. */
export function disposeHeroAsset(name: string, tier?: HeroAssetTier): void {
  for (const t of tier ? [tier] : TIERS) {
    const key = `${t}/${name}`;
    const entry = cache.get(key);
    if (!entry) continue;
    cache.delete(key);
    entry.then(({ template }) => disposeTree(template), () => { /* loadHeroAsset reports a failed load */ });
  }
}

/** Free every model. */
export function disposeAssetLibrary(): void {
  for (const key of [...cache.keys()]) {
    const [tier, name] = key.split('/') as [HeroAssetTier, string];
    disposeHeroAsset(name, tier);
  }
}
