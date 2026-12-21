/**
 * Shared loader for the sculpted hero models that `scripts/compile-hero-assets.mjs` writes to
 * `public/models/{lite,hd}/<name>.glb`.
 *
 * Nothing here costs start-up time: GLTFLoader and the Meshopt decoder are imported with the first model.
 * Embedded glTF textures are content-addressed via 64-bit FNV-1a buffer/pixel fingerprints, decoded off-thread
 * once via `createImageBitmap` where available, and deduplicated across models through a ref-counted GPU pool
 * so redundant textures are disposed before they ever upload to VRAM.
 */
import * as THREE from 'three';
import { SOURCE_MAP } from '../data/sourcesIndex';

export type HeroAssetTier = 'lite' | 'hd';

export interface SanitizeOptions {
  /** Torah source ids by node name, for a model whose nodes carry no `extras.sourceId`. */
  readonly sourceIds?: Readonly<Record<string, string>>;
}

export interface HeroTexturePoolStats {
  readonly uniqueTextures: number;
  readonly totalRefs: number;
  readonly uniqueImages: number;
}

type Clone = (source: THREE.Object3D) => THREE.Object3D;

interface LoadedAsset {
  readonly template: THREE.Group;
  readonly clone: Clone;
  readonly textureKeys: ReadonlySet<string>;
}

/** One model of one tier. It stays loaded while at least one owner holds it. */
interface CacheEntry {
  readonly key: string;
  readonly owners: Set<symbol>;
  /** Set once the load has finished. */
  asset: LoadedAsset | null;
  readonly loading: Promise<LoadedAsset>;
}

/**
 * One holder of hero models. Several scopes may hold the same model: they share its geometry and textures, and the
 * library frees them only when the last holder has let go. A scope can release only what it loaded itself.
 */
export interface HeroAssetScope {
  /**
   * Load `models/<tier>/<name>.glb` and hold it. Every call returns a new copy of the node tree. Loading the same
   * model again adds no second hold. Rejects if this scope releases the model before the load has finished.
   */
  load(name: string, tier: HeroAssetTier, options?: SanitizeOptions): Promise<THREE.Group>;
  /** Let go of one model, in one tier or in both. Take its copies out of the scene first. */
  release(name: string, tier?: HeroAssetTier): void;
  /** Let go of every model this scope holds. The scope can load again afterwards. */
  releaseAll(): void;
}

interface SharedTextureEntry {
  readonly texture: THREE.Texture;
  refs: number;
}

interface SharedImageEntry {
  readonly hash: string;
  readonly promise: Promise<ImageBitmap>;
  bitmap: ImageBitmap | null;
  refs: number;
}

interface GltfImageDef {
  uri?: string;
  mimeType?: string;
  bufferView?: number;
  name?: string;
  extras?: Record<string, unknown>;
}

interface GltfParserLike {
  json: { images?: GltfImageDef[] };
  options: { path?: string };
  sourceCache: Record<number, Promise<THREE.Texture> | undefined>;
  getDependency(type: 'bufferView', index: number): Promise<ArrayBuffer>;
  loadImageSource(sourceIndex: number, loader: { isKTX2Loader?: boolean }): Promise<THREE.Texture>;
}

const ASSET_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const TIERS: readonly HeroAssetTier[] = ['lite', 'hd'];

const cache = new Map<string, CacheEntry>();
/** The holder behind `loadHeroAsset` and `disposeHeroAsset`. All of their callers share it. */
const LEGACY_OWNER = Symbol('hero-assets:shared');
const sharedTextures = new Map<string, SharedTextureEntry>();
const sharedImages = new Map<string, SharedImageEntry>();
const imageContentHashes = new WeakMap<object, string>();

let hashCanvas: HTMLCanvasElement | null = null;
let hashCtx: CanvasRenderingContext2D | null = null;

/** Fast deterministic 64-bit FNV-1a dual-lane hash over raw bytes (`< 0.05 ms` per 100 KB buffer). */
function hashBytes64(bytes: Uint8Array): string {
  let h1 = 0x811c9dc5;
  let h2 = 0xcbf29ce4;
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    const b = bytes[i]!;
    h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ((b + i) & 0xff), 0x01000193) >>> 0;
  }
  return `${len}:${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

function releaseSharedImageRef(entry: SharedImageEntry): void {
  entry.refs -= 1;
  if (entry.refs <= 0) {
    if (sharedImages.get(entry.hash) === entry) sharedImages.delete(entry.hash);
    if (entry.bitmap) {
      entry.bitmap.close();
      entry.bitmap = null;
    } else {
      // Close if an aborted in-flight decode settles after its last holder already released.
      void entry.promise.then((bmp) => bmp.close(), () => {});
    }
  }
}

function releaseImageHolds(holds: ReadonlySet<SharedImageEntry>): void {
  for (const entry of holds) releaseSharedImageRef(entry);
}

/** Resolve or compute a deterministic content hash for a `THREE.Texture`'s underlying image data. */
function resolveImageContentHash(texture: THREE.Texture): string {
  const tagged = (texture.userData as { contentHash?: unknown } | undefined)?.contentHash;
  if (typeof tagged === 'string' && tagged.length > 0) return tagged;

  const raw: unknown = texture.source?.data ?? texture.image;
  if (raw && typeof raw === 'object') {
    const cached = imageContentHashes.get(raw);
    if (cached) return cached;

    // DataTexture / CompressedTexture raw buffer bytes.
    const dataHolder = raw as {
      data?: ArrayBufferView;
      width?: number;
      height?: number;
      currentSrc?: string;
      src?: string;
    };
    const mip0 = (texture as THREE.CompressedTexture).mipmaps?.[0]?.data;
    const view = dataHolder.data ?? mip0;
    if (view && ArrayBuffer.isView(view)) {
      const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
      const hash = `buf:${dataHolder.width ?? 0}x${dataHolder.height ?? 0}:${hashBytes64(bytes)}`;
      imageContentHashes.set(raw, hash);
      return hash;
    }

    // Drawable ImageBitmap / HTMLImageElement / HTMLCanvasElement fallback fingerprint.
    if (
      typeof document !== 'undefined' &&
      typeof dataHolder.width === 'number' &&
      typeof dataHolder.height === 'number' &&
      dataHolder.width > 0 &&
      dataHolder.height > 0
    ) {
      try {
        if (!hashCanvas) {
          hashCanvas = document.createElement('canvas');
          hashCanvas.width = 32;
          hashCanvas.height = 32;
          hashCtx = hashCanvas.getContext('2d', { willReadFrequently: true });
        }
        if (hashCanvas && hashCtx) {
          hashCtx.clearRect(0, 0, 32, 32);
          hashCtx.drawImage(raw as CanvasImageSource, 0, 0, 32, 32);
          const pixels = hashCtx.getImageData(0, 0, 32, 32).data;
          const bytes = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength);
          const hash = `px:${dataHolder.width}x${dataHolder.height}:${hashBytes64(bytes)}`;
          imageContentHashes.set(raw, hash);
          return hash;
        }
      } catch {
        // Tainted or non-drawable image source; fall through to URI/UUID fallback.
      }
    }

    const src = dataHolder.currentSrc || dataHolder.src;
    if (typeof src === 'string' && src.length > 0 && !src.startsWith('blob:')) {
      const hash = `uri:${src}`;
      imageContentHashes.set(raw, hash);
      return hash;
    }
  }

  return `uuid:${texture.uuid}`;
}

/** Deterministic key combining image content bytes with all sampling, color-space, and UV transform properties. */
export function fingerprintTexture(t: THREE.Texture): string {
  const content = resolveImageContentHash(t);
  return [
    content,
    t.colorSpace,
    t.flipY ? 1 : 0,
    t.premultiplyAlpha ? 1 : 0,
    t.wrapS,
    t.wrapT,
    t.magFilter,
    t.minFilter,
    t.generateMipmaps ? 1 : 0,
    t.mapping,
    t.channel,
    t.repeat.x.toFixed(6),
    t.repeat.y.toFixed(6),
    t.offset.x.toFixed(6),
    t.offset.y.toFixed(6),
    t.center.x.toFixed(6),
    t.center.y.toFixed(6),
    t.rotation.toFixed(6),
  ].join('|');
}

const canUseOffThreadGlbBitmaps = (): boolean =>
  typeof window !== 'undefined' &&
  typeof createImageBitmap === 'function' &&
  typeof Blob !== 'undefined';

function acquireSharedBitmap(
  hash: string,
  bufferView: ArrayBuffer,
  mimeType: string,
  holds: Set<SharedImageEntry>,
): SharedImageEntry {
  let entry = sharedImages.get(hash);
  if (!entry) {
    const blob = new Blob([bufferView], { type: mimeType || 'image/webp' });
    const promise = createImageBitmap(blob, {
      imageOrientation: 'none',
      premultiplyAlpha: 'none',
      colorSpaceConversion: 'none',
    });
    const created: SharedImageEntry = { hash, promise, bitmap: null, refs: 0 };
    entry = created;
    sharedImages.set(hash, created);
    promise.then(
      (bmp) => {
        if (created.refs <= 0) {
          bmp.close();
          return;
        }
        created.bitmap = bmp;
        imageContentHashes.set(bmp, hash);
      },
      () => {
        if (sharedImages.get(hash) === created) sharedImages.delete(hash);
      },
    );
  }
  if (!holds.has(entry)) {
    holds.add(entry);
    entry.refs += 1;
  }
  return entry;
}

let toolchain:
  | Promise<{
      parse: (url: string) => Promise<{ scene: THREE.Group; holds: Set<SharedImageEntry> }>;
      clone: Clone;
    }>
  | undefined;

function loadToolchain(): NonNullable<typeof toolchain> {
  toolchain ??= Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
    import('three/examples/jsm/utils/SkeletonUtils.js'),
  ]).then(([{ GLTFLoader }, { MeshoptDecoder }, { clone }]) => {
    const parse = async (url: string): Promise<{ scene: THREE.Group; holds: Set<SharedImageEntry> }> => {
      const holds = new Set<SharedImageEntry>();
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      loader.register((rawParser) => {
        const parser = rawParser as unknown as GltfParserLike;
        const origLoadImageSource = parser.loadImageSource.bind(parser);
        parser.loadImageSource = (sourceIndex: number, imgLoader: { isKTX2Loader?: boolean }): Promise<THREE.Texture> => {
          const cached = parser.sourceCache[sourceIndex];
          if (cached !== undefined) return cached.then((tex) => tex.clone());

          const sourceDef = parser.json.images?.[sourceIndex];
          if (!sourceDef) return origLoadImageSource(sourceIndex, imgLoader);

          // Embedded binary bufferView: hash raw bytes immediately and decode off-thread once across all GLBs.
          if (sourceDef.bufferView !== undefined && !imgLoader?.isKTX2Loader) {
            const pending = parser.getDependency('bufferView', sourceDef.bufferView).then(async (bufferView) => {
              const hash = `bv:${hashBytes64(new Uint8Array(bufferView))}`;
              if (canUseOffThreadGlbBitmaps()) {
                try {
                  const imgEntry = acquireSharedBitmap(hash, bufferView, sourceDef.mimeType ?? 'image/webp', holds);
                  const bitmap = await imgEntry.promise;
                  imageContentHashes.set(bitmap, hash);
                  const tex = new THREE.Texture(bitmap);
                  if (sourceDef.extras && typeof sourceDef.extras === 'object') {
                    tex.userData = { ...sourceDef.extras };
                  }
                  tex.userData.mimeType = sourceDef.mimeType || 'image/webp';
                  tex.userData.contentHash = hash;
                  tex.needsUpdate = true;
                  return tex;
                } catch {
                  // Fall back to standard GLTFLoader image loader while keeping exact byte hash.
                }
              }
              const fallbackTex = await origLoadImageSource(sourceIndex, imgLoader);
              fallbackTex.userData.contentHash = hash;
              if (fallbackTex.source?.data && typeof fallbackTex.source.data === 'object') {
                imageContentHashes.set(fallbackTex.source.data, hash);
              }
              return fallbackTex;
            });
            parser.sourceCache[sourceIndex] = pending;
            return pending;
          }

          // External URI texture (e.g. `--externalize-textures` content-addressed files).
          if (typeof sourceDef.uri === 'string' && !sourceDef.uri.startsWith('data:')) {
            const resolvedUri = THREE.LoaderUtils.resolveURL(sourceDef.uri, parser.options.path ?? '');
            const uriHash = `uri:${resolvedUri}`;
            return origLoadImageSource(sourceIndex, imgLoader).then((tex) => {
              tex.userData.contentHash = uriHash;
              if (tex.source?.data && typeof tex.source.data === 'object') {
                imageContentHashes.set(tex.source.data, uriHash);
              }
              return tex;
            });
          }

          return origLoadImageSource(sourceIndex, imgLoader);
        };
        return { name: 'mikdash_texture_dedup' };
      });

      try {
        const gltf = await loader.loadAsync(url);
        return { scene: gltf.scene, holds };
      } catch (err) {
        releaseImageHolds(holds);
        throw err;
      }
    };
    return { parse, clone };
  }).catch((error: unknown) => {
    // A lost connection must not disable every later model.
    toolchain = undefined;
    throw error;
  });
  return toolchain;
}

/**
 * Deduplicate every `THREE.Texture` on `root` through `sharedTextures` BEFORE `root` is attached to any scene
 * or uploaded to VRAM. Returns the set of shared pool keys held by this asset (1 ref per unique key).
 */
function deduplicateAssetTextures(root: THREE.Object3D): Set<string> {
  const assetKeys = new Set<string>();
  const visitedMaterials = new Set<THREE.Material>();

  root.traverse((node) => {
    const { material } = node as Partial<THREE.Mesh>;
    if (!material) return;
    for (const mat of Array.isArray(material) ? material : [material]) {
      if (visitedMaterials.has(mat)) continue;
      visitedMaterials.add(mat);
      const record = mat as unknown as Record<string, unknown>;
      for (const prop of Object.keys(record)) {
        const val = record[prop];
        if (!(val instanceof THREE.Texture)) continue;
        const fp = fingerprintTexture(val);
        let shared = sharedTextures.get(fp);
        if (shared) {
          if (val !== shared.texture) {
            record[prop] = shared.texture;
            const duplicateData: unknown = val.source?.data;
            const sharedData: unknown = shared.texture.source?.data;
            // Dispose redundant THREE.Texture wrapper before it ever uploads to WebGL/WebGPU VRAM.
            val.dispose();
            if (
              duplicateData &&
              duplicateData !== sharedData &&
              typeof ImageBitmap !== 'undefined' &&
              duplicateData instanceof ImageBitmap
            ) {
              const rawHash = imageContentHashes.get(duplicateData);
              const strippedHash = rawHash?.startsWith('bv:') ? rawHash : undefined;
              if (!strippedHash || !sharedImages.has(strippedHash)) {
                duplicateData.close();
              }
            }
          }
          if (!assetKeys.has(fp)) {
            assetKeys.add(fp);
            shared.refs += 1;
          }
        } else {
          shared = { texture: val, refs: 1 };
          sharedTextures.set(fp, shared);
          assetKeys.add(fp);
          const data: unknown = val.source?.data;
          const imgHash =
            (data && typeof data === 'object' ? imageContentHashes.get(data) : undefined) ??
            (typeof val.userData?.contentHash === 'string' ? val.userData.contentHash : undefined);
          const imgEntry = imgHash ? sharedImages.get(imgHash) : undefined;
          if (imgEntry) imgEntry.refs += 1;
        }
      }
    }
  });

  return assetKeys;
}

/** Inspect live ref-counted GLB texture pool counts. */
export function getHeroTexturePoolStats(): HeroTexturePoolStats {
  let totalRefs = 0;
  for (const entry of sharedTextures.values()) totalRefs += entry.refs;
  return {
    uniqueTextures: sharedTextures.size,
    totalRefs,
    uniqueImages: sharedImages.size,
  };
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

/**
 * Free geometry, skeletons, and materials below `root`, and decrement shared texture refcounts,
 * disposing a GPU texture (and closing its `ImageBitmap`) strictly when `refs === 0`.
 */
function releaseLoadedAsset(root: THREE.Object3D, textureKeys: ReadonlySet<string>): void {
  const unpooledTextures = new Set<THREE.Texture>();
  const pooledTextures = new Set<THREE.Texture>();
  for (const key of textureKeys) {
    const entry = sharedTextures.get(key);
    if (entry) pooledTextures.add(entry.texture);
  }

  root.traverse((node) => {
    if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose();
    const { geometry, material } = node as Partial<THREE.Mesh>;
    geometry?.dispose();
    for (const m of material ? [material].flat() : []) {
      for (const value of Object.values(m)) {
        if (value instanceof THREE.Texture && !pooledTextures.has(value)) {
          unpooledTextures.add(value);
        }
      }
      m.dispose();
    }
  });

  for (const key of textureKeys) {
    const entry = sharedTextures.get(key);
    if (!entry) continue;
    entry.refs -= 1;
    if (entry.refs <= 0) {
      sharedTextures.delete(key);
      const image: unknown = entry.texture.source?.data;
      const imgHash =
        (image && typeof image === 'object' ? imageContentHashes.get(image) : undefined) ??
        (typeof entry.texture.userData?.contentHash === 'string' ? entry.texture.userData.contentHash : undefined);
      entry.texture.dispose();
      const imgEntry = imgHash ? sharedImages.get(imgHash) : undefined;
      if (imgEntry) {
        releaseSharedImageRef(imgEntry);
      } else if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) {
        let stillReferenced = false;
        for (const live of sharedTextures.values()) {
          if (live.texture.source?.data === image) {
            stillReferenced = true;
            break;
          }
        }
        if (!stillReferenced) image.close();
      }
    }
  }

  for (const texture of unpooledTextures) {
    let inPool = false;
    for (const live of sharedTextures.values()) {
      if (live.texture === texture) {
        inPool = true;
        break;
      }
    }
    if (inPool) continue;
    const image: unknown = texture.source?.data;
    texture.dispose();
    if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) {
      let stillReferenced = false;
      for (const live of sharedTextures.values()) {
        if (live.texture.source?.data === image) {
          stillReferenced = true;
          break;
        }
      }
      if (!stillReferenced) image.close();
    }
  }
}

/** Free an entry that no one holds. While it still loads, it is freed when the load finishes. */
function evictIfUnowned(entry: CacheEntry): void {
  if (entry.owners.size > 0 || !entry.asset) return;
  if (cache.get(entry.key) === entry) cache.delete(entry.key);
  const { template, textureKeys } = entry.asset;
  entry.asset = null;
  releaseLoadedAsset(template, textureKeys);
}

function startLoad(key: string, name: string, options?: SanitizeOptions): CacheEntry {
  const loading = loadToolchain().then(async ({ parse, clone }) => {
    const { scene, holds } = await parse(`${import.meta.env.BASE_URL}models/${key}.glb`);
    try {
      scene.name = name;
      const sanitized = sanitizeLoadedAsset(scene, options);
      const textureKeys = deduplicateAssetTextures(sanitized);
      return { template: sanitized, clone, textureKeys };
    } finally {
      releaseImageHolds(holds);
    }
  });
  const entry: CacheEntry = { key, owners: new Set(), asset: null, loading };
  cache.set(key, entry);
  // Registered before any caller waits, so an entry that everyone let go of is freed before they look at it.
  loading.then(
    (asset) => {
      entry.asset = asset;
      evictIfUnowned(entry);
    },
    () => {
      // A failed load is not kept, so a later call tries again.
      entry.owners.clear();
      if (cache.get(key) === entry) cache.delete(key);
    },
  );
  return entry;
}

async function loadForOwner(
  owner: symbol, name: string, tier: HeroAssetTier, options?: SanitizeOptions,
): Promise<THREE.Group> {
  if (!ASSET_NAME_RE.test(name)) throw new Error(`Invalid hero asset name ${JSON.stringify(name)}`);
  if (!TIERS.includes(tier)) throw new Error(`Invalid hero asset tier ${JSON.stringify(tier)}`);
  const key = `${tier}/${name}`;
  // An entry that still loads after its last holder let go is taken up again here, without a second download.
  const entry = cache.get(key) ?? startLoad(key, name, options);
  entry.owners.add(owner);
  const { template, clone } = await entry.loading;
  if (!entry.asset || !entry.owners.has(owner)) throw new Error(`Hero asset "${key}" was disposed while it loaded`);
  return clone(template) as THREE.Group;
}

function releaseForOwner(owner: symbol, key: string): void {
  const entry = cache.get(key);
  if (entry?.owners.delete(owner)) evictIfUnowned(entry);
}

/** Make an independent holder of hero models. See {@link HeroAssetScope}. */
export function createHeroAssetScope(): HeroAssetScope {
  const owner = Symbol('hero-assets:scope');
  return {
    load: (name, tier, options) => loadForOwner(owner, name, tier, options),
    release(name, tier) {
      for (const t of tier ? [tier] : TIERS) releaseForOwner(owner, `${t}/${name}`);
    },
    releaseAll() {
      for (const key of [...cache.keys()]) releaseForOwner(owner, key);
    },
  };
}

/**
 * Load `models/<tier>/<name>.glb`. Every call returns a new copy of the node tree, for the caller to place
 * and remove. Do not dispose of its geometry or materials, and clone a material before changing it: use
 * `disposeHeroAsset` once no copy is in a scene. A failed load is not kept, so a later call tries again.
 * All callers of this function count as one holder: code with a lifetime of its own uses `createHeroAssetScope`.
 */
export function loadHeroAsset(name: string, tier: HeroAssetTier, options?: SanitizeOptions): Promise<THREE.Group> {
  return loadForOwner(LEGACY_OWNER, name, tier, options);
}

/**
 * Let go of one model that `loadHeroAsset` loaded, in one tier or in both. Take its copies out of the scene first.
 * A model that a scope still holds stays loaded.
 */
export function disposeHeroAsset(name: string, tier?: HeroAssetTier): void {
  for (const t of tier ? [tier] : TIERS) releaseForOwner(LEGACY_OWNER, `${t}/${name}`);
}

/** Free every model, whoever holds it. */
export function disposeAssetLibrary(): void {
  for (const entry of [...cache.values()]) {
    // Out of the cache at once, so that a load that begins now does not take up an entry about to be freed.
    cache.delete(entry.key);
    entry.owners.clear();
    evictIfUnowned(entry);
  }
}
