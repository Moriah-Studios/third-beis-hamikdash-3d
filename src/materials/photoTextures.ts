/**
 * Photographic texture upgrade.
 *
 * `createMaterialLibrary` builds procedural maps. This module replaces them
 * with the images in `public/textures/`. Each image also drives a tangent-space
 * normal map (Sobel filter on brightness) and a packed linear map with
 * R = occlusion, G = roughness, B = metalness, the same layout that the
 * procedural materials use.
 *
 * The packed map is a multiplier: its roughness channel stays close to 1, so
 * the `roughness` set on a material is the value you see on screen.
 *
 * Materials change in place, so meshes that already use them update too. The
 * copies that `materials.tiled()` made earlier do not: load the images first.
 *
 * `loadEraTextures` does the same for the earlier eras, after start-up and only when one of them is opened.
 *
 * Nothing here rejects. If an image cannot be loaded or read, the procedural
 * maps stay in place.
 */
import * as THREE from 'three';
import {
  anisotropyFor, cappedDimensions, textureCap, textureQuality, disposeMaps, getRendererMaxAnisotropy, isWebGpuRenderer, markStoneLattice, rgbToRgba,
  type MaterialLibrary, type MaterialName, type MaterialQuality,
} from './textures';
import { SHARED_DETAIL_MAPS, resetSharedDetailMaps } from './shaders';
import { isNativeApp } from '../platform';
export { SHARED_DETAIL_MAPS };

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export interface PhotorealisticSkinMaps {
  kohenGadolFace: THREE.Texture;
  kohenFace: THREE.Texture;
  kohenYoungFace: THREE.Texture;
  elderSageFace: THREE.Texture;
  sephardiManFace: THREE.Texture;
  womanModestFace: THREE.Texture;
  ashkenaziManFace: THREE.Texture;
  ethiopianTeimaniFace: THREE.Texture;
  choshenBreastplate: THREE.Texture;
  choshenNormal?: THREE.Texture;
  choshenOrmh?: THREE.Texture;
  faceAnatomicalNormal?: THREE.Texture;
  tashbetzLinen: THREE.Texture;
  tashbetzNormal?: THREE.Texture;
  avnetEmbroidery: THREE.Texture;
  normalFromAlbedo: (tex: THREE.Texture, strength?: number) => THREE.DataTexture;
  /** Load deferred character textures (faces + choshen + anatomical face normal) in-place when `deferCharacters: true` was used. */
  loadCharacterPhotos: () => Promise<void>;
  /** Load deferred interior Sanctuary textures (gold relief, Paroches, cedar, bronze, marbles, avnet) when `deferInterior: true` was used. */
  loadInteriorPhotos: () => Promise<void>;
  /** Upgrade 512 px opening exterior photos to full quality after first paint when `progressiveExterior: true` was used. */
  upgradeExteriorPhotos: () => Promise<void>;
  /** The whitewash and the linen. With them here first, the builders of the altar and the garments do not paint a stand-in for each. */
  loadWorkshopPhotos: () => Promise<void>;
}

export interface LoadPhotorealisticOptions {
  quality?: MaterialQuality;
  /** Keep face and choshen photos as tiny 4×4 placeholders until `loadCharacterPhotos()` is called. */
  deferCharacters?: boolean;
  /** Defer interior Sanctuary textures & baked pairs so outdoor boot completes far faster. */
  deferInterior?: boolean;
  /** Boot high/ultra immediately on 512 px exterior copies, then call `upgradeExteriorPhotos()` after frame 1. */
  progressiveExterior?: boolean;
  /** Enable all KTX2 textures or just a custom set of base names. The URL opt-out always wins. */
  ktx2?: boolean | Iterable<string>;
}

export interface LoadCappedPhotoOptions {
  /** Flip rows vertically so row 0 of the source image maps to OpenGL UV `v = 1` (defaults to `!aerial`). */
  flipY?: boolean;
  /** True for linear non-color data maps (tangent normals, packed ORMH, masks). */
  linear?: boolean;
  /** Optional active renderer used to initialize lazy `KTX2Loader` GPU format support. */
  renderer?: THREE.WebGLRenderer | null;
}

export type TextureAnisotropyRole = 'surface' | 'orm' | 'character' | 'micro' | 'mask';

/**
 * Cap anisotropic filtering by texture role and quality tier to avoid blanket 16× sampling:
 *   - `'mask' | 'micro'`: `1×` (erosion masks, turbulence noise, high-frequency micro-detail overlays)
 *   - `'orm' | 'character'`: `1×` on low, `2×` on medium, `<= 4×` on high/ultra
 *   - `'surface'`: `2×` on low, `4×` on medium, `<= 8×` on high/ultra
 */
export function roleAnisotropy(
  role: TextureAnisotropyRole,
  quality: MaterialQuality,
  maxAnisotropy: number,
): number {
  if (role === 'mask' || role === 'micro') return 1;
  const base = anisotropyFor(quality, maxAnisotropy);
  if (role === 'orm' || role === 'character') {
    return Math.min(base.orm, quality === 'low' ? 1 : quality === 'medium' ? 2 : 4);
  }
  return Math.min(base.color, 8);
}

const FILES = {
  goldRelief: 'gold-cheruvim-relief-v4',
  paroches: 'paroches-lion-v4',
  parochesBack: 'paroches-eagle-v4',
  marbleWave: 'jerusalem-marble-wave',
  limestone: 'jerusalem-limestone-ashlar',
  pavement: 'courtyard-pavement',
  choshen: 'choshen-breastplate',
  kohenFace: 'kohen-face-skin',
  kohenGadolFace: 'kohen-gadol-face-skin',
  kohenYoungFace: 'kohen-young-face-skin',
  elderSageFace: 'face-elder-sage',
  sephardiManFace: 'face-sephardi-man',
  womanModestFace: 'face-woman-modest',
  ashkenaziManFace: 'face-ashkenazi-man',
  ethiopianTeimaniFace: 'face-ethiopian-teimani-man',
  tashbetz: 'tashbetz-linen',
  avnet: 'avnet-embroidery',
  cedar: 'lebanon-cedar',
  whitewash: 'altar-whitewash',
  shish: 'avnei-shish-marble',
  kachal: 'avnei-kachal-marble',
  marmora: 'avnei-marmora-marble',
  bronze: 'corinthian-bronze-patina',
} as const;
type PhotoName = keyof typeof FILES;
const CHARACTER_PHOTOS = new Set<PhotoName>([
  'choshen', 'kohenFace', 'kohenGadolFace', 'kohenYoungFace',
  'elderSageFace', 'sephardiManFace', 'womanModestFace',
  'ashkenaziManFace', 'ethiopianTeimaniFace',
]);
const INTERIOR_PHOTOS = new Set<PhotoName>([
  'goldRelief', 'paroches', 'parochesBack', 'cedar', 'bronze',
  'shish', 'kachal', 'marmora', 'avnet',
]);
/** A progressive page has a later frame for vessels. Standalone loaders need all four stones on return. */
const stagedOpening = (progressive = false): boolean => progressive && typeof document !== 'undefined';
const STAGE1_STONE = ['limestone', 'pavement', 'marbleWave', 'whitewash'] as const;
const EXTERIOR_STAGE1_ORDER: readonly PhotoName[] = [...STAGE1_STONE, 'tashbetz'];

/**
 * Smaller copies that `npm run build` writes beside the originals (`mobileTextures` in `vite.config.ts`). Keep both lists
 * the same. A name that is only here costs one failed request, and then the original loads.
 */
const BAKED_PBR_MAPS: Partial<Record<PhotoName, { readonly normal: string; readonly ormh: string }>> = {
  limestone: { normal: 'jerusalem-limestone-ashlar-normal', ormh: 'jerusalem-limestone-ashlar-ormh' },
  pavement: { normal: 'courtyard-pavement-normal', ormh: 'courtyard-pavement-ormh' },
  goldRelief: { normal: 'gold-cheruvim-relief-v4-normal', ormh: 'gold-cheruvim-relief-v4-ormh' },
  whitewash: { normal: 'altar-whitewash-normal', ormh: 'altar-whitewash-ormh' },
  marbleWave: { normal: 'jerusalem-marble-wave-normal', ormh: 'jerusalem-marble-wave-ormh' },
  shish: { normal: 'avnei-shish-marble-normal', ormh: 'avnei-shish-marble-ormh' },
  kachal: { normal: 'avnei-kachal-marble-normal', ormh: 'avnei-kachal-marble-ormh' },
  marmora: { normal: 'avnei-marmora-marble-normal', ormh: 'avnei-marmora-marble-ormh' },
  bronze: { normal: 'corinthian-bronze-patina-normal', ormh: 'corinthian-bronze-patina-ormh' },
  cedar: { normal: 'lebanon-cedar-normal', ormh: 'lebanon-cedar-ormh' },
  paroches: { normal: 'paroches-lion-v4-normal', ormh: 'paroches-lion-v4-ormh' },
  parochesBack: { normal: 'paroches-eagle-v4-normal', ormh: 'paroches-eagle-v4-ormh' },
  tashbetz: { normal: 'tashbetz-linen-normal', ormh: 'tashbetz-linen-ormh' },
  avnet: { normal: 'avnet-embroidery-normal', ormh: 'avnet-embroidery-ormh' },
  choshen: { normal: 'choshen-breastplate-normal', ormh: 'choshen-breastplate-ormh' },
};

const MOBILE_512_KEYS: ReadonlySet<string> = new Set([
  'jerusalem-limestone-ashlar', 'courtyard-pavement', 'jerusalem-marble-wave', 'altar-whitewash', 'lebanon-cedar',
  'tashbetz-linen', 'gold-cheruvim-relief-v4', 'paroches-lion-v4', 'paroches-eagle-v4',
  'kotel-stones', 'stone-micro-detail', 'beaten-gold-detail',
  'avnei-shish-marble', 'avnei-kachal-marble', 'avnei-marmora-marble', 'corinthian-bronze-patina', 'skin-micro-detail', 'woven-cloth-detail',
  'choshen-breastplate', 'kohen-face-skin', 'kohen-gadol-face-skin', 'kohen-young-face-skin',
  'face-elder-sage', 'face-sephardi-man', 'face-woman-modest',
  'face-ashkenazi-man', 'face-ethiopian-teimani-man',
  'jerusalem-limestone-ashlar-normal', 'jerusalem-limestone-ashlar-ormh',
  'courtyard-pavement-normal', 'courtyard-pavement-ormh',
  'gold-cheruvim-relief-v4-normal', 'gold-cheruvim-relief-v4-ormh',
  'altar-whitewash-normal', 'altar-whitewash-ormh',
  'jerusalem-marble-wave-normal', 'jerusalem-marble-wave-ormh',
  'avnei-shish-marble-normal', 'avnei-shish-marble-ormh',
  'avnei-kachal-marble-normal', 'avnei-kachal-marble-ormh',
  'avnei-marmora-marble-normal', 'avnei-marmora-marble-ormh',
  'corinthian-bronze-patina-normal', 'corinthian-bronze-patina-ormh',
  'lebanon-cedar-normal', 'lebanon-cedar-ormh',
  'paroches-lion-v4-normal', 'paroches-lion-v4-ormh',
  'paroches-eagle-v4-normal', 'paroches-eagle-v4-ormh',
  'choshen-breastplate-normal', 'choshen-breastplate-ormh',
  'jerusalem-erosion-mask',
]);
const MOBILE_1024_KEYS: ReadonlySet<string> = new Set(['jerusalem-aerial-near', 'jerusalem-aerial-wide']);
const MOBILE_256_KEYS: ReadonlySet<string> = new Set([
  'judean_olive-albedo', 'judean_olive_gnarled-albedo', 'judean_cypress-albedo',
  'judean_date_palm-albedo', 'judean_karst_scarp-albedo', 'judean_maquis_scrub-albedo',
  'judean_outcrop_crag-albedo',
]);

const DETAIL_FILES = {
  stoneMicro: 'stone-micro-detail',
  beatenGold: 'beaten-gold-detail',
  judeanRock: 'judean-rock-detail',
  fireTurbulence: 'fire-turbulence-detail',
  skinMicro: 'skin-micro-detail',
  clothMicro: 'woven-cloth-detail',
} as const;
const ownedDetailTextures = new Set<THREE.Texture>();
const ownedPhotoImages = new Set<ImageBitmap>();

function trackPhotoImage(texture: THREE.Texture | null | undefined): void {
  const image = texture?.image;
  if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) ownedPhotoImages.add(image);
}

export function disposeSharedDetailMaps(): void {
  ++activePhotoToken; // A loader still decoding must dispose its results instead of installing them.
  ++photoLife;
  releaseStage1Prefetch();
  for (const bitmap of ownedPhotoImages) bitmap.close();
  ownedPhotoImages.clear();
  for (const t of ownedDetailTextures) disposeTextureAndBitmap(t);
  ownedDetailTextures.clear();
  resetSharedDetailMaps();
  disposeKtx2Loader();
}

/** Close an `ImageBitmap` backing `tex` (when not still referenced in `keepImages`) and dispose the GPU texture. */
function disposeTextureAndBitmap(tex: THREE.Texture | null | undefined, keepImages?: ReadonlySet<unknown>): void {
  if (!tex) return;
  const img: unknown = tex.image;
  tex.dispose();
  if (
    img &&
    (!keepImages || !keepImages.has(img)) &&
    typeof ImageBitmap !== 'undefined' &&
    img instanceof ImageBitmap
  ) {
    ownedPhotoImages.delete(img);
    img.close();
  }
}

// ---------------------------------------------------------------------------
// GPU-compressed photographs
// ---------------------------------------------------------------------------

type KTX2LoaderLike = {
  workerConfig: { bptcSupported: boolean; dxtSupported: boolean; etc2Supported: boolean };
  setTranscoderPath(path: string): KTX2LoaderLike;
  setWorkerLimit(limit: number): KTX2LoaderLike;
  detectSupport(renderer: THREE.WebGLRenderer): KTX2LoaderLike;
  /** Fetches the transcoder. `parse()` calls it too. */
  init(): Promise<void>;
  parse(buffer: ArrayBuffer, onLoad: (texture: THREE.CompressedTexture) => void, onError: (error: unknown) => void): void;
  dispose(): void;
};

/** Only baked triples and world photographs. The remaining materials derive their maps from readable pixels. */
const KTX2_AERIALS = ['har-habayis-today-aerial', 'jerusalem-aerial-near', 'jerusalem-aerial-wide'];
export const KTX2_KEYS: readonly string[] = [
  ...Object.entries(BAKED_PBR_MAPS).flatMap(([name, pair]) => [FILES[name as PhotoName], pair.normal, pair.ormh]),
  ...KTX2_AERIALS,
];

/**
 * Transcoding takes well under a second. A worker that could not start never answers, and start-up waits for the
 * photographs. Counted in one-second ticks, so that time in which the page itself was busy does not use them up.
 */
const KTX2_TRANSCODE_TIMEOUT_TICKS = 15;
/** The workers and their WebAssembly memory are released when no texture has been asked for in this time. */
const KTX2_IDLE_DISPOSE_MS = 10_000;

const ktx2Preference = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('ktx2');
/** The Android app holds every `.ktx2` and the transcoder in its package, so they need neither a download nor a network. */
const ktx2InPackage = isNativeApp();
// Full coverage saves VRAM, but costs over three times the WebP transfer. The website opts in with ?ktx2=1, the app opts out with ?ktx2=0.
const availableKtx2Keys = new Set<string>(ktx2Preference === '1' || (ktx2InPackage && ktx2Preference !== '0') ? KTX2_KEYS : []);
// A tiled clone shares its Source. Keep the original URL and orientation available for GLB captures only.
const webpSources = new WeakMap<THREE.TextureSource<unknown>, { url: string; flipY: boolean }>();
const missingKtx2Urls = new Set<string>();
let ktx2TranscoderPath = `${(import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './'}basis/`;
let lastKnownRenderer: THREE.WebGLRenderer | null = null;
let ktx2DetectedRenderer: THREE.WebGLRenderer | null = null;
let ktx2LoaderPromise: Promise<KTX2LoaderLike> | null = null;
let ktx2LoaderInstance: KTX2LoaderLike | null = null;
let ktx2InFlight = 0;
let ktx2IdleTimer: ReturnType<typeof setTimeout> | undefined;
/** Set when the transcoder did not answer. Everything after that loads as WebP. */
let ktx2Unusable = false;

/** Register texture base names (e.g. `'jerusalem-limestone-ashlar'`) that have `.ktx2` files deployed. */
export function registerKtx2Textures(keys: Iterable<string>): void {
  for (const k of keys) {
    const clean = k.replace(/\.(?:ktx2|webp)$/i, '');
    if (clean) availableKtx2Keys.add(clean);
  }
}

/** Configure optional KTX2 GPU-compressed texture loading (`0` startup bytes until a `.ktx2` asset is loaded). */
export function configureKtx2Textures(options: {
  keys?: Iterable<string>;
  transcoderPath?: string;
  renderer?: THREE.WebGLRenderer | null;
}): void {
  if (options.keys) registerKtx2Textures(options.keys);
  if (options.transcoderPath) {
    ktx2TranscoderPath = options.transcoderPath.endsWith('/') ? options.transcoderPath : `${options.transcoderPath}/`;
    ktx2LoaderInstance?.setTranscoderPath(ktx2TranscoderPath);
  }
  if (options.renderer !== undefined) lastKnownRenderer = options.renderer;
}

/** Dispose any lazily instantiated `KTX2Loader` Web Worker pool. The next `.ktx2` starts a new one. */
export function disposeKtx2Loader(): void {
  clearTimeout(ktx2IdleTimer);
  ktx2LoaderInstance?.dispose();
  ktx2LoaderInstance = null;
  ktx2LoaderPromise = null;
  ktx2DetectedRenderer = null;
}

/**
 * The `.ktx2` to use for a `.webp` URL, or null. Only registered names match, so nothing is probed. The 512 px copies
 * for phones have names of their own and stay WebP: a full-size compressed tile takes more memory than they do.
 */
export function resolveKtx2CandidateUrl(url: string, flipY?: boolean): string | null {
  if (ktx2Preference === '0' || ktx2Unusable) return null;
  // The offline pack of the website holds the WebP copies only.
  if (!ktx2InPackage && typeof navigator !== 'undefined' && navigator.onLine === false) return null;
  if (/\.ktx2(?:[?#].*)?$/i.test(url)) return missingKtx2Urls.has(url) ? null : url;
  const [, base, key, query] = /^(.*?([^/?#]+))\.webp([?#].*)?$/i.exec(url) ?? [];
  if (!base || !key || !availableKtx2Keys.has(key)) return null;
  if (flipY !== undefined && flipY === KTX2_AERIALS.includes(key)) return null;
  const candidate = `${base}.ktx2${query ?? ''}`;
  return missingKtx2Urls.has(candidate) ? null : candidate;
}

/**
 * `detectSupport` handles both renderers. It asks WebGLRenderer for extensions and WebGPURenderer for device features,
 * and throws when a WebGPURenderer has not finished `init()`; the caller then uses the WebP.
 */
async function ensureKtx2Loader(renderer: THREE.WebGLRenderer | null): Promise<KTX2LoaderLike | null> {
  if (!renderer || typeof window === 'undefined' || typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') return null;
  ktx2LoaderPromise ??= import('three/examples/jsm/loaders/KTX2Loader.js').then(({ KTX2Loader }) => {
    const loader = new KTX2Loader() as unknown as KTX2LoaderLike;
    loader.setTranscoderPath(ktx2TranscoderPath);
    loader.setWorkerLimit(2);
    ktx2LoaderInstance = loader;
    return loader;
  });
  const loader = await ktx2LoaderPromise;
  if (ktx2DetectedRenderer !== renderer) {
    loader.detectSupport(renderer);
    ktx2DetectedRenderer = renderer;
  }
  // Require a target for both codecs. Three can only use ASTC for UASTC, and ETC1 cannot carry height in alpha.
  const formats = loader.workerConfig;
  return formats.bptcSupported || formats.etc2Supported || formats.dxtSupported ? loader : null;
}

/** Drop the mip levels above `cap`, so that a compressed texture obeys the same size limit as a photograph. */
export function capCompressedMips(tex: THREE.CompressedTexture, cap: number | undefined): void {
  const mips = tex.mipmaps as { width: number; height: number }[];
  let skip = 0;
  while (cap && skip < mips.length - 1 && Math.max(mips[skip]!.width, mips[skip]!.height) > cap) skip++;
  if (!skip) return;
  tex.mipmaps = tex.mipmaps!.slice(skip);
  const { width, height } = mips[skip]!;
  tex.image = { width, height };
}

/**
 * Load a `.ktx2`, or return null when the `.webp` has to be used.
 *
 * The GPU cannot flip the rows of compressed blocks, so `flipY` stays false and the file itself holds the rows bottom
 * first for PBR, top first for geographic aerials. This matches the ImageBitmap in `loadCappedPhoto`.
 * Only the rows are reversed. The green channel of a normal map keeps its sign.
 */
async function tryLoadKtx2Texture(
  ktx2Url: string,
  linear: boolean,
  renderer: THREE.WebGLRenderer | null,
  cap: number | undefined,
): Promise<THREE.CompressedTexture | null> {
  clearTimeout(ktx2IdleTimer);
  ktx2InFlight++;
  let timer: ReturnType<typeof setInterval> | undefined;
  try {
    const loader = await ensureKtx2Loader(renderer);
    if (!loader) return null;
    const [buffer] = await Promise.all([
      fetch(ktx2Url, { credentials: 'same-origin' }).then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status} fetching ${ktx2Url}`);
        return response.arrayBuffer();
      }),
      loader.init(),
    ]);
    const tex = await new Promise<THREE.CompressedTexture>((done, fail) => {
      let ticks = 0;
      timer = setInterval(() => {
        if (++ticks < KTX2_TRANSCODE_TIMEOUT_TICKS) return;
        if (ktx2LoaderInstance === loader) {
          ktx2Unusable = true;
          disposeKtx2Loader();
        }
        fail(new Error('The KTX2 transcoder did not answer'));
      }, 1000);
      loader.parse(buffer, done, fail);
    });
    capCompressedMips(tex, cap);
    tex.flipY = false;
    tex.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  } catch (error) {
    console.warn(`${ktx2Url} did not load. The WebP is used instead.`, error);
    missingKtx2Urls.add(ktx2Url);
    return null;
  } finally {
    clearInterval(timer);
    if (--ktx2InFlight === 0 && ktx2LoaderInstance) ktx2IdleTimer = setTimeout(disposeKtx2Loader, KTX2_IDLE_DISPOSE_MS);
  }
}

/** Captures and exports read the originals, whatever their quality. */
const originalsOnly = (): boolean =>
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('deterministic') === '1';

/** The smaller copy of `url` that already fits under `cap`, or null when the original is wanted. */
function mobileVariant(url: string, cap: number | undefined): string | null {
  if (!cap || originalsOnly()) return null;
  const [, base, key, query] = /^(.*?([^/?#]+))\.webp([?#].*)?$/.exec(url) ?? [];
  if (!base || !key) return null;
  const size = cap <= 512 && MOBILE_256_KEYS.has(key) ? 256 : cap <= 512 && MOBILE_512_KEYS.has(key) ? 512 : cap <= 1024 && MOBILE_1024_KEYS.has(key) ? 1024 : 0;
  return size ? `${base}-${size}.webp${query ?? ''}` : null;
}

/** Derived maps stay at 256 on low, 512 on medium/low-memory tiers, and unlock to 1024 on high/ultra desktop tiers. */
const DERIVED_SIZE = 256;
const DERIVED_SIZE_MEDIUM = 512;
const DERIVED_SIZE_HIGH = 1024;

function derivedSizeFor(quality: MaterialQuality): number {
  if (quality === 'low') return DERIVED_SIZE;
  if (quality === 'medium') return DERIVED_SIZE_MEDIUM;
  const deviceMem = typeof navigator !== 'undefined'
    ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory
    : undefined;
  if (deviceMem !== undefined && deviceMem < 4) return DERIVED_SIZE_MEDIUM;
  return DERIVED_SIZE_HIGH;
}

/** Recycled scratch canvas to keep memory tight while deriving normal/ORM maps. */
let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;

function releaseScratchCanvas(): void {
  if (!scratchCanvas) return;
  scratchCanvas.width = 1;
  scratchCanvas.height = 1;
}

/** Photographs of the earlier eras. They are fetched only when somebody opens the first of those eras. */
const ERA_FILES = {
  yerios: 'yerios-tapestry-v3',
  bronzeRelief: 'temple-bronze-relief',
  judeanAshlar: 'judean-ashlar',
} as const;
export type EraPhotoName = keyof typeof ERA_FILES;

/** They load after start-up and are seen from near by, so their derived maps may be finer. */
const ERA_DERIVED_SIZE = 512;

// ---------------------------------------------------------------------------
// Reading pixels
// ---------------------------------------------------------------------------

interface Pixels { width: number; height: number; data: Uint8ClampedArray }

/** Copy a texture's image to a small canvas and read it back. Returns null when it cannot be read. */
function readPixels(texture: THREE.Texture, size = DERIVED_SIZE): Pixels | null {
  try {
    const image = texture.image as (CanvasImageSource & { width: number; height: number; data?: ArrayLike<number> }) | null;
    if (!image || !image.width || !image.height) return null;
    const scale = Math.min(1, size / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    if (image.data) {
      // A DataTexture has no drawable image. Take the nearest texel.
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y++) {
        const sy = Math.floor((y * image.height) / height);
        for (let x = 0; x < width; x++) {
          const from = (sy * image.width + Math.floor((x * image.width) / width)) * 4;
          const to = (y * width + x) * 4;
          for (let c = 0; c < 4; c++) data[to + c] = image.data[from + c]!;
        }
      }
      return { width, height, data };
    }
    if (!scratchCanvas) {
      scratchCanvas = document.createElement('canvas');
      scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
    }
    if (!scratchCanvas || !scratchCtx) return null;
    if (scratchCanvas.width !== width) scratchCanvas.width = width;
    if (scratchCanvas.height !== height) scratchCanvas.height = height;
    scratchCtx.clearRect(0, 0, width, height);
    scratchCtx.imageSmoothingQuality = 'high';
    scratchCtx.drawImage(image, 0, 0, width, height);
    // Throws when the page runs from file:// and the canvas is tainted.
    return { width, height, data: scratchCtx.getImageData(0, 0, width, height).data };
  } catch {
    return null;
  }
}

function luminance({ data }: Pixels): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data.length / 4);
  for (let i = 0, o = 0; i < out.length; i++, o += 4) {
    // Rec. 709, scaled to 16-bit integer coefficients.
    out[i] = (13933 * data[o] + 46871 * data[o + 1] + 4732 * data[o + 2] + 32768) >>> 16;
  }
  return out;
}

/** Index lookup for one axis: wraps on repeating textures, clamps on others. */
function neighbours(size: number, wrap: boolean, radius: number): Int32Array {
  const table = new Int32Array(size + radius * 2);
  for (let i = -radius; i < size + radius; i++) {
    table[i + radius] = wrap ? ((i % size) + size) % size : Math.min(size - 1, Math.max(0, i));
  }
  return table;
}

/** Separable box blur with a running sum. */
function boxBlur(src: Uint8ClampedArray, w: number, h: number, radius: number, wrapX: boolean, wrapY: boolean): Float32Array {
  const xs = neighbours(w, wrapX, radius + 1);
  const ys = neighbours(h, wrapY, radius + 1);
  const at = radius + 1;
  const norm = 1 / (radius * 2 + 1) ** 2;
  const mid = new Uint16Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += src[row + xs[k + at]!]!;
    for (let x = 0; x < w; x++) {
      mid[row + x] = sum;
      sum += src[row + xs[x + radius + 1 + at]!]! - src[row + xs[x - radius + at]!]!;
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += mid[ys[k + at]! * w + x]!;
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum * norm;
      sum += mid[ys[y + radius + 1 + at]! * w + x]! - mid[ys[y - radius + at]! * w + x]!;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Derived maps
// ---------------------------------------------------------------------------

/** True while driving WebGPURenderer (whose GPUTextures have immutable dimensions and must be disposed on resize). */
let preferRgbaLinear = false;

/** Wrap 3-channel RGB bytes in a 4-channel RGBA8 linear DataTexture so gl.generateMipmap() is valid on WebGL2/GLES 3.0 mobile GPUs and WebGPU. */
function linearTexture(
  data: Uint8Array<ArrayBuffer>,
  w: number,
  h: number,
  source: THREE.Texture,
  anisotropy = source.anisotropy,
): THREE.DataTexture {
  const t = new THREE.DataTexture(rgbToRgba(data), w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.unpackAlignment = 1;
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = source.wrapS;
  t.wrapT = source.wrapT;
  t.repeat.copy(source.repeat);
  t.offset.copy(source.offset);
  t.center.copy(source.center);
  t.rotation = source.rotation;
  t.flipY = source.flipY;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

interface SurfaceOptions {
  /** How much smoother the brightest parts are than the darkest, 0..1. */
  polish?: number;
  /** Darkening of joints and hollows in ambient light. */
  cavity?: number;
  /** 'all' = solid metal, 'thread' = only the yellow (gold) pixels, 'none' = stone, wood, cloth. */
  metal?: 'all' | 'thread' | 'none';
  /** Longest side of the derived maps, in pixels. */
  size?: number;
  /** Anisotropy cap for packed ORM maps (defaults to min(4, source.anisotropy)). */
  ormAnisotropy?: number;
}

interface DerivedMaps {
  normals: Map<number, THREE.DataTexture>;
  surface: THREE.DataTexture | null;
  size: number;
}

const derived = new WeakMap<THREE.Texture, DerivedMaps>();

function encodeNormal(out: Uint8Array, o: number, x: number, y: number): void {
  const k = 127.5 / Math.sqrt(x * x + y * y + 1);
  out[o] = x * k + 127.5;
  out[o + 1] = y * k + 127.5;
  out[o + 2] = k + 127.5;
}

/** Wrap 4-channel RGBA bytes (ORM+Height) in a linear DataTexture compatible with both WebGL2 and WebGPU. */
function linearRgbaTexture(
  data: Uint8Array<ArrayBuffer>,
  w: number,
  h: number,
  source: THREE.Texture,
  anisotropy = source.anisotropy,
): THREE.DataTexture {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.unpackAlignment = 1;
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = source.wrapS;
  t.wrapT = source.wrapT;
  t.repeat.copy(source.repeat);
  t.offset.copy(source.offset);
  t.center.copy(source.center);
  t.rotation = source.rotation;
  t.flipY = source.flipY;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Encode tangent-space normal RGB bytes from an albedo texture using a 2-scale height field and 3x3 Scharr operator. */
function buildNormalData(
  tex: THREE.Texture,
  strength: number,
  size = DERIVED_SIZE,
  metal: 'all' | 'thread' | 'none' = 'none',
): { data: Uint8Array<ArrayBuffer>; width: number; height: number } | null {
  const pixels = readPixels(tex, size);
  if (!pixels) return null;
  const { width: w, height: h } = pixels;
  const wrapX = tex.wrapS !== THREE.ClampToEdgeWrapping;
  const wrapY = tex.wrapT !== THREE.ClampToEdgeWrapping;
  const lum = luminance(pixels);
  const micro = metal === 'all' ? lum : boxBlur(lum, w, h, 1, wrapX, wrapY);
  const macro = boxBlur(lum, w, h, Math.max(2, Math.min(4, Math.round(w / 256))), wrapX, wrapY);
  const height = new Uint16Array(w * h);
  for (let i = 0; i < height.length; i++) {
    height[i] = Math.round(16 * (macro[i]! * 0.42 + micro[i]! * 0.36 + lum[i]! * 0.22));
  }
  const xs = neighbours(w, wrapX, 1);
  const ys = neighbours(h, wrapY, 1);
  const normal = new Uint8Array(w * h * 3);
  // Scharr 3x3 sum has weight 32 instead of Sobel's 8 -> divide by 4 to match existing relief gain.
  const gain = (strength * Math.max(w, h)) / (DERIVED_SIZE * 255 * 16 * 4);
  const signY = tex.flipY ? 1 : -1;
  for (let y = 0, o = 0; y < h; y++) {
    const up = ys[y]! * w;
    const row = y * w;
    const down = ys[y + 2]! * w;
    for (let x = 0; x < w; x++, o += 3) {
      const l = xs[x]!;
      const r = xs[x + 2]!;
      const nx = 3 * height[up + l]! + 10 * height[row + l]! + 3 * height[down + l]!
        - 3 * height[up + r]! - 10 * height[row + r]! - 3 * height[down + r]!;
      const ny = signY * (3 * height[down + l]! + 10 * height[down + x]! + 3 * height[down + r]!
        - 3 * height[up + l]! - 10 * height[up + x]! - 3 * height[up + r]!);
      encodeNormal(normal, o, nx * gain, ny * gain);
    }
  }
  return { data: normal, width: w, height: h };
}

/** One readback and one shared output pass for 2-scale Scharr normals and packed 4-channel RGBA ORM+Height (A = height). */
function derive(tex: THREE.Texture, strength: number, options?: SurfaceOptions): DerivedMaps {
  const cached = derived.get(tex);
  if (cached) return cached;
  const targetSize = options?.size ?? DERIVED_SIZE;
  const pixels = readPixels(tex, targetSize);
  if (!pixels) {
    const flat: DerivedMaps = { normals: new Map(), surface: null, size: targetSize };
    derived.set(tex, flat);
    return flat;
  }

  const { width: w, height: h, data } = pixels;
  const { polish = 0.2, cavity = 1.2, metal = 'none' } = options ?? {};
  const wrapX = tex.wrapS !== THREE.ClampToEdgeWrapping;
  const wrapY = tex.wrapT !== THREE.ClampToEdgeWrapping;
  const lum = luminance(pixels);
  const micro = metal === 'all' ? lum : boxBlur(lum, w, h, 1, wrapX, wrapY);
  const macro = boxBlur(lum, w, h, Math.max(2, Math.min(4, Math.round(w / 256))), wrapX, wrapY);
  const around = options && boxBlur(lum, w, h, Math.max(2, Math.round(w / 48)), wrapX, wrapY);
  const height = new Uint16Array(w * h);
  let hMin = 65535;
  let hMax = 0;
  for (let i = 0; i < height.length; i++) {
    const hv = Math.round(16 * (macro[i]! * 0.42 + micro[i]! * 0.36 + lum[i]! * 0.22));
    height[i] = hv;
    if (hv < hMin) hMin = hv;
    if (hv > hMax) hMax = hv;
  }
  const hSpan = Math.max(1, hMax - hMin);
  const xs = neighbours(w, wrapX, 1);
  const ys = neighbours(h, wrapY, 1);
  const normal = new Uint8Array(w * h * 3);
  const packed = options && new Uint8Array(w * h * 4);
  const gain = (strength * Math.max(w, h)) / (DERIVED_SIZE * 255 * 16 * 4);
  const signY = tex.flipY ? 1 : -1;
  for (let y = 0, i = 0, o = 0, q = 0; y < h; y++) {
    const up = ys[y]! * w;
    const row = y * w;
    const down = ys[y + 2]! * w;
    for (let x = 0; x < w; x++, i++, o += 3, q += 4) {
      const l = xs[x]!;
      const r = xs[x + 2]!;
      const nx = 3 * height[up + l]! + 10 * height[row + l]! + 3 * height[down + l]!
        - 3 * height[up + r]! - 10 * height[row + r]! - 3 * height[down + r]!;
      const ny = signY * (3 * height[down + l]! + 10 * height[down + x]! + 3 * height[down + r]!
        - 3 * height[up + l]! - 10 * height[up + x]! - 3 * height[up + r]!);
      encodeNormal(normal, o, nx * gain, ny * gain);
      if (!packed || !around) continue;
      const delta = (lum[i]! - around[i]!) / 255;
      const ao = 1 - Math.min(0.65, Math.max(0, -delta) * cavity * 2);
      let rough = 1 - polish * Math.min(1, Math.max(0, 0.5 + delta * 4));
      let metalness = metal === 'all' ? 1 : 0;
      if (metal === 'all') {
        metalness = 0.76 + 0.24 * ao;
        rough = Math.min(1, rough + (1 - ao) * 0.35);
      } else if (metal === 'thread') {
        const rgba = i * 4;
        const b = data[rgba + 2]!;
        metalness = THREE.MathUtils.smoothstep((data[rgba]! - b) / 255, 0.14, 0.34)
          * THREE.MathUtils.smoothstep((data[rgba + 1]! - b) / 255, 0.08, 0.22);
        rough *= 1 - metalness * 0.45;
      }
      packed[q] = 255 * ao;
      packed[q + 1] = rough * 255;
      packed[q + 2] = metalness * 255;
      // Normalized 0..255 height field for tangent-space Parallax Occlusion Mapping (POM).
      packed[q + 3] = Math.round(((height[i]! - hMin) / hSpan) * 255);
    }
  }
  const ormAniso = options?.ormAnisotropy ?? Math.min(4, tex.anisotropy);
  const normals = new Map([[strength, linearTexture(normal, w, h, tex)]]);
  const surface = packed ? linearRgbaTexture(packed, w, h, tex, ormAniso) : null;
  const result: DerivedMaps = { normals, surface, size: targetSize };
  derived.set(tex, result);
  return result;
}

function normalFromAlbedo(tex: THREE.Texture, strength = 2): THREE.DataTexture {
  const entry = derive(tex, strength);
  const cached = entry.normals.get(strength);
  if (cached) return cached;
  const built = buildNormalData(tex, strength, entry.size);
  const normal = built
    ? linearTexture(built.data, built.width, built.height, tex)
    : linearTexture(new Uint8Array([128, 128, 255]), 1, 1, tex);
  entry.normals.set(strength, normal);
  return normal;
}

// ---------------------------------------------------------------------------
// Upgrading the library
// ---------------------------------------------------------------------------

interface BakedPair {
  readonly normal: THREE.Texture;
  readonly ormh: THREE.Texture;
}

interface Upgrade extends SurfaceOptions {
  strength: number;
  roughness: number;
  metalness?: number;
  /** Multiplies the image colour. Makes up for shading that is baked into a photo. */
  tint?: readonly [number, number, number];
  /** Pre-baked Baku/Cycles tangent normal + linear RGBA ORM+Height pair; bypasses CPU `derive()`. */
  baked?: BakedPair | null;
}

/** `shared` is for a material whose present maps belong to another one too, so they are not disposed of. */
function upgrade(material: THREE.MeshStandardMaterial, photo: THREE.Texture | null, options: Upgrade, shared = false): void {
  if (!photo) return;
  if (options.baked) {
    if (!shared) disposeMaps(material);
    material.map = photo;
    material.normalMap = options.baked.normal;
    material.normalScale.set(1, 1);
    material.aoMap = options.baked.ormh;
    material.roughnessMap = options.baked.ormh;
    material.metalnessMap = options.baked.ormh;
    material.roughness = options.roughness;
    material.metalness = options.metalness ?? 0;
    material.color.setRGB(...(options.tint ?? [1, 1, 1]));
    material.needsUpdate = true;
    return;
  }
  const { surface } = derive(photo, options.strength, options);
  // Without a packed map the old one would multiply the new roughness, so keep the whole fallback.
  if (!surface) return;
  if (!shared) disposeMaps(material);
  material.map = photo;
  material.normalMap = normalFromAlbedo(photo, options.strength);
  material.normalScale.set(1, 1);
  material.aoMap = surface;
  material.roughnessMap = surface;
  material.metalnessMap = surface;
  material.roughness = options.roughness;
  material.metalness = options.metalness ?? 0;
  material.color.setRGB(...(options.tint ?? [1, 1, 1]));
  material.needsUpdate = true;
}

/** Tiny 4×4 neutral placeholder (plain THREE.Texture so it works with drawImage and upgrades in-place; Node-safe fallback). */
function plainTexture(color: string): THREE.Texture {
  if (typeof document === 'undefined') {
    const parsed = new THREE.Color(color);
    const r = Math.round(THREE.MathUtils.clamp(parsed.r, 0, 1) * 255);
    const g = Math.round(THREE.MathUtils.clamp(parsed.g, 0, 1) * 255);
    const b = Math.round(THREE.MathUtils.clamp(parsed.b, 0, 1) * 255);
    const fallback = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, THREE.RGBAFormat);
    fallback.colorSpace = THREE.SRGBColorSpace;
    fallback.wrapS = fallback.wrapT = THREE.ClampToEdgeWrapping;
    fallback.needsUpdate = true;
    return fallback;
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 4;
  // Figure builders read these pixels back. On a GPU canvas that read waits for every shader still queued on the GPU.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 4, 4);
  const t = new THREE.Texture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

function plainLinearTexture(r: number, g: number, b: number): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

let activePhotoToken = 0;
/** Changes when the shared maps are freed. A library from before that loads nothing more. */
let photoLife = 0;
let loadedPhotoSignature: string | null = null;
let characterPhotosLoaded = false;
let interiorPhotosLoaded = false;
let lastCharacterTargets: { name: PhotoName; texture: THREE.Texture }[] | null = null;
let lastTashbetzRef: THREE.Texture | null = null;
let lastLoadPhotoFn: ((name: PhotoName, quality?: MaterialQuality) => Promise<[PhotoName, THREE.Texture | null]>) | null = null;
const BASE_UPGRADE_MATERIALS: readonly MaterialName[] = [
  'marbleWaveWall', 'avneiShish', 'avneiKachal', 'avneiMarmora', 'corinthianBronze',
  'jerusalemLimestone', 'courtyardPavement', 'goldCheruvimRelief', 'parochesTapestry',
  'parochesBackTapestry', 'lebanonCedar', 'altarWhitewash', 'tashbetzLinen', 'avnetFabric',
];

function photoSignatureFor(quality: MaterialQuality): string {
  return `${textureCap(quality) ?? 'full'}|${derivedSizeFor(quality)}|${quality === 'low' ? 256 : 512}`;
}

/** Upgrade a placeholder Texture in-place with a decoded image or canvas and refresh any derived normal maps. */
function upgradeTextureInPlace(target: THREE.Texture, loaded: THREE.Texture, derivedSize?: number): void {
  const prevImage: unknown = target.image;
  // Both WebGL2 (texStorage2D) and WebGPU (GPUTexture) allocate immutable texture storage dimensions;
  // release the previous GPU texture before uploading a resized image to avoid GL_INVALID_VALUE in texSubImage2D.
  const prevW = (prevImage as { width?: number } | null)?.width ?? 0;
  const prevH = (prevImage as { height?: number } | null)?.height ?? 0;
  const nextW = (loaded.image as { width?: number } | null)?.width ?? 0;
  const nextH = (loaded.image as { height?: number } | null)?.height ?? 0;
  if (target.source !== loaded.source || prevW !== nextW || prevH !== nextH || target.format !== loaded.format) {
    target.dispose();
  }
  // Wardrobes keep references to these placeholders. Both renderers dispatch by texture flags.
  // Switch the whole Source, block format and mip chain together, including on a downgrade to WebP.
  target.copy(loaded);
  Object.assign(target, {
    isCompressedTexture: Boolean((loaded as THREE.CompressedTexture).isCompressedTexture),
    isDataTexture: Boolean((loaded as THREE.DataTexture).isDataTexture),
  });
  if (
    prevImage &&
    prevImage !== loaded.image &&
    typeof ImageBitmap !== 'undefined' &&
    prevImage instanceof ImageBitmap && !ownedPhotoImages.has(prevImage)
  ) {
    prevImage.close();
  }
  const existing = derived.get(target);
  if (!existing) return;
  if (derivedSize !== undefined) existing.size = derivedSize;
  if (existing.normals.size === 0) return;
  for (const [strength, normalTex] of existing.normals) {
    const built = buildNormalData(target, strength, existing.size);
    if (!built) continue;
    if (preferRgbaLinear || normalTex.image.width !== built.width || normalTex.image.height !== built.height) {
      normalTex.dispose();
    }
    normalTex.image.data = rgbToRgba(built.data);
    normalTex.image.width = built.width;
    normalTex.image.height = built.height;
    normalTex.anisotropy = target.anisotropy;
    normalTex.needsUpdate = true;
  }
}

// Wardrobes retain these references across quality changes. A CompressedTexture instance
// would keep its prototype when switching back to a WebP, even after clearing its flags.
function wardrobeTexture(source: THREE.Texture): THREE.Texture {
  const target = new THREE.Texture();
  upgradeTextureInPlace(target, source);
  return target;
}

/** Run async work with bounded concurrency so iOS/mobile devices never decode dozens of large bitmaps at once. */
async function mapPool<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  if (limit <= 0 || items.length <= limit) return Promise.all(items.map(fn));
  const out = new Array<R>(items.length);
  let cursor = 0;
  const worker = async (): Promise<void> => {
    while (cursor < items.length) {
      const idx = cursor++;
      out[idx] = await fn(items[idx]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

const canDecodeImageBitmap = (): boolean =>
  typeof window !== 'undefined' &&
  typeof fetch === 'function' &&
  typeof createImageBitmap === 'function';

async function decodeImageBitmapOffThread(
  url: string,
  wantFlipY: boolean,
  { signal, size }: { signal?: AbortSignal; size?: number } = {},
): Promise<ImageBitmap> {
  const response = await fetch(url, { credentials: 'same-origin', signal });
  if (!response.ok) throw new Error(`HTTP ${response.status} fetching ${url}`);
  const blob = await response.blob();
  return createImageBitmap(blob, {
    imageOrientation: wantFlipY ? 'flipY' : 'none',
    ...(size ? { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' as const } : {}),
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  });
}

function openingQuality(quality: MaterialQuality, progressive = false): MaterialQuality {
  return progressive && (quality === 'high' || quality === 'ultra') ? 'low' : quality;
}

const stage1Prefetch = new Map<string, { bitmap: Promise<ImageBitmap>; controller: AbortController }>();
let prefetchExpiry: ReturnType<typeof setTimeout> | undefined;

function releaseStage1Prefetch(): void {
  clearTimeout(prefetchExpiry);
  prefetchExpiry = undefined;
  for (const { bitmap, controller } of stage1Prefetch.values()) {
    controller.abort();
    // A decode already handed to the browser can still finish after abort().
    void bitmap.then((image) => image.close(), () => {});
  }
  stage1Prefetch.clear();
}

/** Start the opening downloads before renderer selection. No GPU resources or material library required. */
export function prefetchStage1ExteriorTextures(quality: MaterialQuality | 'ultra_low', progressiveExterior = false): void {
  if (quality === 'ultra_low' || originalsOnly() || !canDecodeImageBitmap()) return;
  const cap = textureCap(openingQuality(quality, progressiveExterior));
  for (const name of STAGE1_STONE) {
    if (name === 'whitewash' && stagedOpening(progressiveExterior)) continue;
    const url = `./textures/${FILES[name]}.webp`;
    const key = mobileVariant(url, cap) ?? url;
    if (stage1Prefetch.has(key) || resolveKtx2CandidateUrl(key)) continue;
    const controller = new AbortController();
    const bitmap = decodeImageBitmapOffThread(key, true, { signal: controller.signal });
    // Observe errors immediately, preserving the rejection for the loader's normal fallback path.
    void bitmap.catch(() => {});
    stage1Prefetch.set(key, { bitmap, controller });
  }
  // A failed engine init or software-renderer downgrade may skip the photo loader altogether.
  if (stage1Prefetch.size) prefetchExpiry ??= setTimeout(releaseStage1Prefetch, 30_000);
}

function takeOrDecodeBitmap(url: string, flipY: boolean): Promise<ImageBitmap> {
  const entry = flipY && stage1Prefetch.get(url);
  if (!entry) return decodeImageBitmapOffThread(url, flipY);
  stage1Prefetch.delete(url); // Transfer ownership before awaiting, including in-flight decodes.
  if (!stage1Prefetch.size) releaseStage1Prefetch();
  return entry.bitmap;
}

/**
 * GLTFExporter rewrites normal and packed maps using drawImage. Supply a readable WebP only for
 * capture, once per source, preserving each tile's transform. Leave embedded GLB maps to the renderer.
 */
export async function preparePhotoExport(materials: Iterable<THREE.Material>, maxSize: number, undo: (() => void)[]): Promise<void> {
  const images = new Map<THREE.TextureSource<unknown>, ImageBitmap>();
  const copies = new Map<THREE.Texture, THREE.Texture>();
  for (const material of materials) {
    const slots = material as unknown as Record<string, unknown>;
    for (const [key, value] of Object.entries(slots)) {
      const texture = value as THREE.CompressedTexture | null;
      if (!texture?.isCompressedTexture) continue;
      const source = webpSources.get(texture.source);
      if (!source) continue;
      let copy = copies.get(texture);
      if (!copy) {
        let bitmap = images.get(texture.source);
        if (!bitmap) {
          bitmap = await decodeImageBitmapOffThread(source.url, source.flipY, { size: Math.min(maxSize, texture.image.width) });
          images.set(texture.source, bitmap);
          undo.push(bitmap.close.bind(bitmap));
        }
        copy = new THREE.Texture().copy(texture);
        copy.source = new THREE.TextureSource(bitmap);
        copy.format = THREE.RGBAFormat;
        copy.mipmaps = [];
        copies.set(texture, copy);
        undo.push(copy.dispose.bind(copy));
      }
      slots[key] = copy;
      undo.push(() => { slots[key] = texture; });
    }
  }
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = await new THREE.ImageLoader().loadAsync(url);
  await image.decode?.().catch(() => {});
  return image;
}

/**
 * Decode off-thread via `fetch()` -> `blob()` -> `createImageBitmap()` (with `imageOrientation: flipY ? 'flipY' : 'none'`
 * and `tex.flipY = false` so WebGL2 `texImage2D` and WebGPU `copyExternalImageToTexture` have 100% identical row orientation),
 * trying the `.ktx2` of a registered name first, and falling back to `THREE.ImageLoader` in headless/Node environments.
 */
export async function loadCappedPhoto(
  url: string,
  quality: MaterialQuality = textureQuality(),
  aerial = false,
  options?: LoadCappedPhotoOptions,
): Promise<THREE.Texture> {
  const wantFlipY = options?.flipY ?? !aerial;
  const isLinear = options?.linear ?? false;
  const renderer = options?.renderer ?? lastKnownRenderer;

  // Preserve full 3072×3072 aerial resolution on ultra and ?deterministic=1 captures; cap desktop high to 2048×2048.
  const cap = originalsOnly() && aerial ? undefined : textureCap(quality, aerial);
  const variant = mobileVariant(url, cap);

  // Native 512px maps and deterministic loads have no variant suffix. Guard the tier itself.
  const ktx2Candidate = quality === 'low' || !canDecodeImageBitmap() ? null : resolveKtx2CandidateUrl(variant ?? url, wantFlipY);
  if (ktx2Candidate) {
    const compressed = await tryLoadKtx2Texture(ktx2Candidate, isLinear, renderer, cap);
    if (compressed) {
      webpSources.set(compressed.source, { url, flipY: wantFlipY });
      return compressed;
    }
  }

  // 2. Off-thread `createImageBitmap` decode path (eliminates main-thread HTMLImageElement decode stalls).
  if (canDecodeImageBitmap()) {
    try {
      const bitmap = variant
        ? await takeOrDecodeBitmap(variant, wantFlipY).catch(() => takeOrDecodeBitmap(url, wantFlipY))
        : await takeOrDecodeBitmap(url, wantFlipY);
      const [width, height] = cappedDimensions(bitmap.width, bitmap.height, cap);
      if (width === bitmap.width && height === bitmap.height) {
        const texture = new THREE.Texture(bitmap);
        texture.flipY = false;
        texture.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
        texture.needsUpdate = true;
        return texture;
      }
      // Off-thread downscale where supported; fallback to 2D canvas preserving pre-oriented `flipY = false`.
      try {
        const resized = await createImageBitmap(bitmap, {
          imageOrientation: 'none',
          premultiplyAlpha: 'none',
          colorSpaceConversion: 'none',
          resizeWidth: width,
          resizeHeight: height,
          resizeQuality: 'high',
        });
        bitmap.close();
        const texture = new THREE.Texture(resized);
        texture.flipY = false;
        texture.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
        texture.needsUpdate = true;
        return texture;
      } catch {
        if (typeof document === 'undefined') {
          bitmap.close();
          throw new Error('Cannot resize ImageBitmap without OffscreenCanvas or document');
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) {
          bitmap.close();
          throw new Error('Cannot resize photo without a 2D canvas');
        }
        context.imageSmoothingQuality = 'high';
        context.drawImage(bitmap, 0, 0, width, height);
        bitmap.close();
        const texture = new THREE.Texture(canvas);
        texture.flipY = false;
        texture.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
        texture.needsUpdate = true;
        return texture;
      }
    } catch {
      // Fall through to HTMLImageElement loader if createImageBitmap or fetch fails.
    }
  }

  // 3. Headless / Node / legacy browser fallback via THREE.ImageLoader.
  const image = variant
    ? await loadImage(variant).catch(() => loadImage(url))
    : await loadImage(url);
  const [width, height] = cappedDimensions(image.width, image.height, cap);
  if (width === image.width && height === image.height) {
    const texture = new THREE.Texture(image);
    texture.flipY = wantFlipY;
    texture.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Cannot resize photo without a 2D canvas');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = wantFlipY;
  texture.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  return texture;
}

/** Set how a photograph is sampled. Everything but a whole picture is a tile and repeats. */
function prepare(t: THREE.Texture, name: string, anisotropy: number, wrap: THREE.Wrapping = THREE.RepeatWrapping): THREE.Texture {
  t.name = name;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = wrap;
  t.anisotropy = anisotropy;
  // A compressed file brings its own mip levels, and the GPU cannot make them.
  t.generateMipmaps = !(t as THREE.CompressedTexture).isCompressedTexture;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const ERA_LOOKS: Readonly<Record<EraPhotoName, Upgrade>> = {
  yerios: { strength: 1.5, roughness: 0.9, polish: 0.1, cavity: 0.7 },
  bronzeRelief: { strength: 1.2, roughness: 0.42, metalness: 0.9, metal: 'all', polish: 0.35, cavity: 1.5 },
  judeanAshlar: { strength: 1.5, roughness: 0.9, polish: 0.12, cavity: 1.4 },
};

/** A material of an earlier era, the photograph that it waits for, and the colour that multiplies the photograph. */
export interface EraPhotoTarget {
  material: THREE.MeshStandardMaterial;
  photo: EraPhotoName;
  tint?: readonly [number, number, number];
}

/** Track era-only photo textures and derived maps so `disposeEraTextures()` can free them on return to `bayis_shlishi`. */
let eraLoadToken = 0;
const eraLoadedTextures = new Set<THREE.Texture>();
const eraLoadedMaterials = new Set<THREE.MeshStandardMaterial>();

function recordEraTextureGraph(photo: THREE.Texture): void {
  eraLoadedTextures.add(photo);
  const entry = derived.get(photo);
  if (!entry) return;
  if (entry.surface) eraLoadedTextures.add(entry.surface);
  for (const normal of entry.normals.values()) eraLoadedTextures.add(normal);
}

/**
 * Release all era-only photo textures (and their derived normal/ORM maps) created by `loadEraTextures()`.
 * Cancels any in-flight `loadEraTextures()` calls so stale decodes dispose immediately without attaching to freed materials.
 * Only clears map slots pointing to textures owned by `eraLoadedTextures` so shared library textures stay intact.
 */
export function disposeEraTextures(): void {
  eraLoadToken += 1;
  if (eraLoadedTextures.size === 0 && eraLoadedMaterials.size === 0) return;
  const slots = ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap'] as const;
  for (const material of eraLoadedMaterials) {
    for (const slot of slots) {
      const current = material[slot];
      if (current && eraLoadedTextures.has(current)) {
        material[slot] = null;
      }
    }
  }
  eraLoadedMaterials.clear();
  for (const texture of eraLoadedTextures) {
    derived.delete(texture);
    disposeTextureAndBitmap(texture);
  }
  eraLoadedTextures.clear();
}

/**
 * Fetch the photographs of the earlier eras and put each on its materials as soon as it is there. Until then, and
 * where one does not load, a material keeps the maps that it has. They may belong to the library and stay intact.
 */
export async function loadEraTextures(targets: readonly EraPhotoTarget[], anisotropy: number): Promise<void> {
  const token = ++eraLoadToken;
  const quality = textureQuality();
  const color = roleAnisotropy('surface', quality, anisotropy);
  const ormAnisotropy = roleAnisotropy('orm', quality, anisotropy);
  await Promise.all((Object.keys(ERA_FILES) as EraPhotoName[]).map(async (name) => {
    const url = `./textures/${ERA_FILES[name]}.webp`;
    try {
      const photo = prepare(await loadCappedPhoto(url, quality), ERA_FILES[name], color);
      if (token !== eraLoadToken) {
        photo.dispose();
        disposeTextureAndBitmap(photo);
        return;
      }
      let attached = false;
      for (const { material, photo: wanted, tint } of targets) {
        if (wanted === name) {
          upgrade(material, photo, { ...ERA_LOOKS[name], size: ERA_DERIVED_SIZE, ormAnisotropy, tint }, true);
          eraLoadedMaterials.add(material);
          attached = true;
        }
      }
      if (attached) {
        recordEraTextureGraph(photo);
      } else {
        disposeTextureAndBitmap(photo);
      }
    } catch {
      console.warn(`Texture ${url} did not load. The plainer surface stays in use.`);
    }
  }));
  releaseScratchCanvas();
}

/** Whole pictures. Everything else is a tile and repeats. */
const PICTURE_PHOTOS: ReadonlySet<PhotoName> = new Set<PhotoName>([
  'paroches', 'parochesBack', 'choshen', 'kohenFace', 'kohenGadolFace', 'kohenYoungFace',
  'elderSageFace', 'sephardiManFace', 'womanModestFace',
  'ashkenaziManFace', 'ethiopianTeimaniFace',
]);

/** The photograph shows twelve settings across, so this many tiles in the space of one make them as fine as damask. */
const LINEN_REPEAT = 3;
/** Share of the relief that a caller asks for. Six-ply linen is nearly flat. */
const LINEN_RELIEF = 0.45;

async function loadLinearCompanion(
  fileBase: string,
  quality: MaterialQuality,
  anisotropy: number,
  wrap: THREE.Wrapping = THREE.RepeatWrapping,
): Promise<THREE.Texture | null> {
  const url = `./textures/${fileBase}.webp`;
  const wantFlipY = fileBase !== 'jerusalem-erosion-mask';
  try {
    const tex = await loadCappedPhoto(url, quality, false, { flipY: wantFlipY, linear: true });
    tex.name = fileBase;
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = wrap;
    tex.anisotropy = anisotropy;
    tex.generateMipmaps = !(tex as THREE.CompressedTexture).isCompressedTexture;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  } catch {
    return null;
  }
}

/**
 * The baked erosion mask covers the hills in world metres (`TERRAIN_EROSION_RECT` in src/engine/scene.ts).
 * Its rows run north to south, so row 0 (z = -2400) must sit at v = 0: keep the image unflipped, like the aerials.
 */
async function loadTerrainErosion(quality: MaterialQuality, anisotropy: number): Promise<THREE.Texture | null> {
  const tex = await loadLinearCompanion('jerusalem-erosion-mask', quality, anisotropy, THREE.ClampToEdgeWrapping);
  if (tex) tex.flipY = false;
  return tex;
}

async function loadBakedPair(
  name: PhotoName,
  quality: MaterialQuality,
  colorAniso: number,
  ormAniso: number,
): Promise<[PhotoName, BakedPair | null]> {
  const entry = BAKED_PBR_MAPS[name];
  if (!entry) return [name, null];
  const wrap = PICTURE_PHOTOS.has(name) ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  const normalAniso = CHARACTER_PHOTOS.has(name) ? Math.min(colorAniso, roleAnisotropy('character', quality, colorAniso)) : colorAniso;
  const cappedOrmAniso = Math.min(ormAniso, roleAnisotropy('orm', quality, ormAniso));
  const [normal, ormh] = await Promise.all([
    loadLinearCompanion(entry.normal, quality, normalAniso, wrap),
    loadLinearCompanion(entry.ormh, quality, cappedOrmAniso, wrap),
  ]);
  if (!normal || !ormh) {
    normal?.dispose();
    ormh?.dispose();
    disposeTextureAndBitmap(normal);
    disposeTextureAndBitmap(ormh);
    return [name, null];
  }
  return [name, { normal, ormh }];
}

function applyDetailMaps(
  details: Partial<Record<keyof typeof DETAIL_FILES, THREE.Texture | null>>,
  detailSize: number,
  bakedNormals: Partial<Record<'stoneMicro' | 'beatenGold' | 'skinMicro' | 'clothMicro' | 'terrainErosion', THREE.Texture | null>> = {},
): Set<THREE.Texture> {
  const created = new Set<THREE.Texture>();
  if (bakedNormals.stoneMicro) {
    SHARED_DETAIL_MAPS.stoneMicroNormal.value = bakedNormals.stoneMicro;
    created.add(bakedNormals.stoneMicro);
    details.stoneMicro?.dispose();
  } else if (details.stoneMicro) {
    const built = buildNormalData(details.stoneMicro, 1.35, detailSize, 'none');
    if (built) {
      const nTex = linearTexture(built.data, built.width, built.height, details.stoneMicro);
      SHARED_DETAIL_MAPS.stoneMicroNormal.value = nTex;
      created.add(nTex);
    }
    details.stoneMicro.dispose();
  }
  if (bakedNormals.beatenGold) {
    SHARED_DETAIL_MAPS.beatenGoldNormal.value = bakedNormals.beatenGold;
    created.add(bakedNormals.beatenGold);
    details.beatenGold?.dispose();
  } else if (details.beatenGold) {
    const built = buildNormalData(details.beatenGold, 0.22, detailSize, 'none');
    if (built) {
      const nTex = linearTexture(built.data, built.width, built.height, details.beatenGold);
      SHARED_DETAIL_MAPS.beatenGoldNormal.value = nTex;
      created.add(nTex);
    }
    details.beatenGold.dispose();
  }
  if (details.judeanRock) {
    SHARED_DETAIL_MAPS.judeanRockDetail.value = details.judeanRock;
    created.add(details.judeanRock);
  }
  if (details.fireTurbulence) {
    SHARED_DETAIL_MAPS.fireTurbulenceDetail.value = details.fireTurbulence;
    created.add(details.fireTurbulence);
  }
  if (bakedNormals.skinMicro) {
    SHARED_DETAIL_MAPS.skinMicroNormal.value = bakedNormals.skinMicro;
    created.add(bakedNormals.skinMicro);
    details.skinMicro?.dispose();
  } else if (details.skinMicro) {
    const built = buildNormalData(details.skinMicro, 0.55, detailSize, 'none');
    if (built) {
      const nTex = linearTexture(built.data, built.width, built.height, details.skinMicro);
      SHARED_DETAIL_MAPS.skinMicroNormal.value = nTex;
      created.add(nTex);
    }
    details.skinMicro.dispose();
  }
  if (bakedNormals.clothMicro) {
    SHARED_DETAIL_MAPS.clothMicroNormal.value = bakedNormals.clothMicro;
    created.add(bakedNormals.clothMicro);
    details.clothMicro?.dispose();
  } else if (details.clothMicro) {
    const built = buildNormalData(details.clothMicro, 0.90, detailSize, 'none');
    if (built) {
      const nTex = linearTexture(built.data, built.width, built.height, details.clothMicro);
      SHARED_DETAIL_MAPS.clothMicroNormal.value = nTex;
      created.add(nTex);
    }
    details.clothMicro.dispose();
  }
  // A missing mask leaves the neutral 1x1 default (no wadi, bedrock or scree; flat relief).
  if (bakedNormals.terrainErosion) {
    SHARED_DETAIL_MAPS.terrainErosion.value = bakedNormals.terrainErosion;
    created.add(bakedNormals.terrainErosion);
  }
  if (
    details.stoneMicro || bakedNormals.stoneMicro
    || details.beatenGold || bakedNormals.beatenGold
    || details.judeanRock || details.fireTurbulence
    || details.skinMicro || bakedNormals.skinMicro
    || details.clothMicro || bakedNormals.clothMicro
    || bakedNormals.terrainErosion
  ) {
    SHARED_DETAIL_MAPS.ready.value = 1;
  }
  for (const t of created) ownedDetailTextures.add(t);
  return created;
}

function collectBaseTextures(materials: MaterialLibrary): Set<THREE.Texture> {
  const out = new Set<THREE.Texture>();
  const slots = ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'] as const;
  for (const name of BASE_UPGRADE_MATERIALS) {
    const m = materials[name];
    for (const slot of slots) {
      const desc = Object.getOwnPropertyDescriptor(m, slot);
      const tex = (desc && 'value' in desc ? desc.value : null) as THREE.Texture | null;
      if (tex) out.add(tex);
    }
  }
  return out;
}

function collectActiveDetailTextures(): Set<THREE.Texture> {
  return new Set<THREE.Texture>([
    SHARED_DETAIL_MAPS.stoneMicroNormal.value,
    SHARED_DETAIL_MAPS.beatenGoldNormal.value,
    SHARED_DETAIL_MAPS.judeanRockDetail.value,
    SHARED_DETAIL_MAPS.fireTurbulenceDetail.value,
    SHARED_DETAIL_MAPS.skinMicroNormal.value,
    SHARED_DETAIL_MAPS.clothMicroNormal.value,
    SHARED_DETAIL_MAPS.terrainErosion.value,
  ]);
}

const SURFACE_FINISH: Record<'whitewash' | 'tashbetz', Upgrade> = {
  // Smooth lime trowelled over river stones. The tint avoids clipping in the noon sun.
  whitewash: { strength: 1.15, roughness: 0.95, polish: 0.06, cavity: 0.8, tint: [0.925, 0.905, 0.865] },
  tashbetz: { strength: 1.4 * LINEN_RELIEF, roughness: 0.9, polish: 0.1, cavity: 0.5 },
};

function applyBaseUpgrades(
  materials: MaterialLibrary,
  photos: Partial<Record<PhotoName, THREE.Texture | null>>,
  derivedSize: number,
  ormAnisotropy: number,
  shared = false,
  bakedPairs?: Partial<Record<PhotoName, BakedPair | null>>,
): void {
  // Before any map is derived from it, because those copy its repeat.
  photos.tashbetz?.repeat.setScalar(LINEN_REPEAT);

  const apply = (name: MaterialName, photo: PhotoName, opts: Upgrade): void => {
    try {
      upgrade(materials[name], photos[photo] ?? null, { ...opts, size: derivedSize, ormAnisotropy, baked: bakedPairs?.[photo] ?? null }, shared);
    } catch (error) {
      console.warn(`Could not upgrade ${name}. The procedural version stays in use.`, error);
    }
  };
  apply('marbleWaveWall', 'marbleWave', { strength: 1.35, roughness: 0.24, polish: 0.34 });
  apply('avneiShish', 'shish', { strength: 0.75, roughness: 0.34, polish: 0.42, cavity: 0.7 });
  apply('avneiKachal', 'kachal', { strength: 0.75, roughness: 0.36, polish: 0.40, cavity: 0.7 });
  apply('avneiMarmora', 'marmora', { strength: 0.75, roughness: 0.36, polish: 0.40, cavity: 0.7 });
  apply('corinthianBronze', 'bronze', { strength: 0.95, roughness: 0.30, metalness: 0.92, metal: 'all', polish: 0.42, cavity: 0.85 });
  // Both photographs are true courses, so the shader may put any stone in any place. See STONE_LATTICES.
  markStoneLattice(photos.limestone, 'ashlar');
  markStoneLattice(photos.pavement, 'slabs');
  apply('jerusalemLimestone', 'limestone', { strength: 2.65, roughness: 0.86, polish: 0.08, cavity: 1.95 });
  // Trodden paving is darker than a dressed wall. Keep dry Jerusalem stone matte/tactile, never mirror-shiny.
  apply('courtyardPavement', 'pavement', { strength: 2.35, roughness: 0.82, polish: 0.12, cavity: 1.90, tint: [0.89, 0.87, 0.82] });
  apply('goldCheruvimRelief', 'goldRelief', {
    strength: 1.65, roughness: 0.32, metalness: 0.9, metal: 'all', polish: 0.38, cavity: 1.05, tint: [1.16, 1.02, 0.78],
  });
  // Rashi, Shemos 26:1 and Yoma 72b: lion east, eagle west.
  const paroches: Upgrade = {
    // Yoma 71b: the Paroches uses the four woven materials without gold thread.
    // Slightly lifted diffuse tint & softer cavity keep the 4-yarn lion tapestry legible in evening lamp scenes.
    strength: 1.2, roughness: 0.88, metalness: 0, metal: 'none', polish: 0.05, cavity: 0.35, tint: [1.24, 1.20, 1.22],
  };
  apply('parochesTapestry', 'paroches', paroches);
  apply('parochesBackTapestry', 'parochesBack', paroches);
  // Real Sanctuary point lights illuminate the Paroches directly; keep emissive off so fabric folds shade naturally.
  for (const name of ['parochesTapestry', 'parochesBackTapestry'] as const) {
    const mat = materials[name];
    mat.emissiveMap = null;
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
    mat.needsUpdate = true;
  }
  apply('lebanonCedar', 'cedar', { strength: 1.85, roughness: 0.55, polish: 0.34, cavity: 1.6 });
  apply('altarWhitewash', 'whitewash', SURFACE_FINISH.whitewash);
  apply('tashbetzLinen', 'tashbetz', SURFACE_FINISH.tashbetz);
  apply('avnetFabric', 'avnet', { strength: 1.8, roughness: 0.82, polish: 0.15, cavity: 0.8 });
}

/**
 * Start a photo alongside the first consumer of a lazy procedural map (including
 * a clone). Restore the library accessor before reading it, retaining its setter
 * and the complete painted fallback while the three companion files decode.
 */
function onMapDemand(material: THREE.MeshStandardMaterial, request: () => Promise<void>): void {
  const slot = Object.getOwnPropertyDescriptor(material, 'map');
  if (!slot?.get || !slot.configurable) {
    void request();
    return;
  }
  Object.defineProperty(material, 'map', {
    ...slot,
    get() {
      Object.defineProperty(material, 'map', slot);
      void request();
      return material.map;
    },
  });
}

/**
 * Load all photographs, upgrade the matching library materials and return the
 * maps that the figures need. Always resolves.
 */
export async function loadPhotorealisticTextures(
  materials: MaterialLibrary,
  renderer: THREE.WebGLRenderer,
  options?: LoadPhotorealisticOptions,
): Promise<PhotorealisticSkinMaps> {
  preferRgbaLinear = isWebGpuRenderer(renderer);
  lastKnownRenderer = renderer;
  if (options?.ktx2 !== undefined) {
    availableKtx2Keys.clear();
    if (options.ktx2) registerKtx2Textures(options.ktx2 === true ? KTX2_KEYS : options.ktx2);
  }

  const maxAnisotropy = getRendererMaxAnisotropy(renderer);
  const activeQuality = options?.quality ?? textureQuality();
  const deferCharacters = options?.deferCharacters ?? false;
  const deferInterior = options?.deferInterior ?? false;
  const deferAltar = stagedOpening(options?.progressiveExterior) && deferInterior;
  const deferLinen = stagedOpening(options?.progressiveExterior) && deferCharacters;
  const stage1Quality = openingQuality(activeQuality, options?.progressiveExterior);
  const progressive = stage1Quality !== activeQuality;
  const stage1DerivedSize = derivedSizeFor(stage1Quality);
  const stage1OrmAniso = roleAnisotropy('orm', stage1Quality, maxAnisotropy);
  const microAniso = roleAnisotropy('micro', stage1Quality, maxAnisotropy);
  const maskAniso = roleAnisotropy('mask', stage1Quality, maxAnisotropy);

  const load = async (name: PhotoName, forcedQuality?: MaterialQuality): Promise<[PhotoName, THREE.Texture | null]> => {
    const url = `./textures/${FILES[name]}.webp`;
    try {
      const wrap = PICTURE_PHOTOS.has(name) ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      const quality = forcedQuality ?? (deferCharacters && CHARACTER_PHOTOS.has(name) ? textureQuality() : stage1Quality);
      const role: TextureAnisotropyRole = CHARACTER_PHOTOS.has(name) ? 'character' : 'surface';
      const aniso = roleAnisotropy(role, quality, maxAnisotropy);
      const tex = prepare(await loadCappedPhoto(url, quality), FILES[name], aniso, wrap);
      return [name, tex];
    } catch {
      console.warn(`Texture ${url} did not load. The procedural version stays in use.`);
      return [name, null];
    }
  };
  lastLoadPhotoFn = load;

  const priorityRank = (name: PhotoName): number => {
    const idx = EXTERIOR_STAGE1_ORDER.indexOf(name);
    return idx >= 0 ? idx : EXTERIOR_STAGE1_ORDER.length;
  };
  const bootNames = (Object.keys(FILES) as PhotoName[])
    .filter((n) => (!deferCharacters || !CHARACTER_PHOTOS.has(n)) && (!deferInterior || !INTERIOR_PHOTOS.has(n))
      && !(deferAltar && n === 'whitewash') && !(deferLinen && n === 'tashbetz'))
    .sort((a, b) => priorityRank(a) - priorityRank(b));
  const bootBakedNames = bootNames.filter((n) => BAKED_PBR_MAPS[n]);
  const detailSize = stage1Quality === 'low' ? 256 : 512;
  const loadDetail = async (key: keyof typeof DETAIL_FILES): Promise<[keyof typeof DETAIL_FILES, THREE.Texture | null]> => {
    const url = `./textures/${DETAIL_FILES[key]}.webp`;
    try {
      const role: TextureAnisotropyRole = key === 'fireTurbulence' ? 'mask' : 'micro';
      const aniso = roleAnisotropy(role, stage1Quality, maxAnisotropy);
      const tex = prepare(await loadCappedPhoto(url, stage1Quality), DETAIL_FILES[key], aniso, THREE.RepeatWrapping);
      return [key, tex];
    } catch {
      return [key, null];
    }
  };
  const token = ++activePhotoToken;
  const life = photoLife;
  let tashbetzLinen: THREE.Texture | undefined;
  let tashbetzNormal: THREE.Texture | undefined;
  const demand = (name: 'whitewash' | 'tashbetz', material: 'altarWhitewash' | 'tashbetzLinen') => {
    let task: Promise<void> | undefined;
    const request = async () => {
      if (token !== activePhotoToken) return;
      const q = textureQuality();
      const color = roleAnisotropy('surface', q, maxAnisotropy);
      const orm = roleAnisotropy('orm', q, maxAnisotropy);
      const [[, photo], [, pair]] = await Promise.all([load(name, q), loadBakedPair(name, q, color, orm)]);
      if (token !== activePhotoToken || !photo || !pair) {
        disposeTextureAndBitmap(photo);
        disposeTextureAndBitmap(pair?.normal);
        disposeTextureAndBitmap(pair?.ormh);
        return;
      }
      if (name === 'tashbetz') photo.repeat.setScalar(LINEN_REPEAT);
      upgrade(materials[material], photo, { ...SURFACE_FINISH[name], baked: pair });
      trackPhotoImage(photo);
      trackPhotoImage(pair.normal);
      trackPhotoImage(pair.ormh);
      if (name === 'tashbetz') {
        if (tashbetzLinen) upgradeTextureInPlace(tashbetzLinen, photo);
        if (tashbetzNormal) upgradeTextureInPlace(tashbetzNormal, pair.normal);
      }
      materials.syncLinked(material);
    };
    const once = () => task ??= request();
    onMapDemand(materials[material], once);
    return once;
  };
  const loadWhitewash = deferAltar ? demand('whitewash', 'altarWhitewash') : undefined;
  const loadLinen = deferLinen ? demand('tashbetz', 'tashbetzLinen') : undefined;
  const stage1ColorAniso = roleAnisotropy('surface', stage1Quality, maxAnisotropy);
  // Stage-1 boot fetches only visible exterior detail maps; interior gold & character micro-normals defer when requested.
  const loadBakedDetails = async () => {
    const [stoneMicro, beatenGold, skinMicro, clothMicro, terrainErosion] = await Promise.all([
      loadLinearCompanion('stone-micro-detail-normal', stage1Quality, microAniso, THREE.RepeatWrapping),
      deferInterior
        ? Promise.resolve(null)
        : loadLinearCompanion('beaten-gold-detail-normal', activeQuality, microAniso, THREE.RepeatWrapping),
      deferCharacters
        ? Promise.resolve(null)
        : loadLinearCompanion('skin-micro-detail-normal', activeQuality, microAniso, THREE.RepeatWrapping),
      deferCharacters
        ? Promise.resolve(null)
        : loadLinearCompanion('woven-cloth-detail-normal', activeQuality, microAniso, THREE.RepeatWrapping),
      loadTerrainErosion(stage1Quality, maskAniso),
    ]);
    return { stoneMicro, beatenGold, skinMicro, clothMicro, terrainErosion };
  };
  const bootConcurrency = stage1Quality === 'low' ? 4 : 16;
  const [photosList, bakedNormals, colorDetailList, bakedList, initFaceAnatNormal] = await Promise.all([
    mapPool(bootNames, bootConcurrency, (n) => load(n)),
    loadBakedDetails(),
    mapPool(['judeanRock', 'fireTurbulence'] as const, bootConcurrency, loadDetail),
    mapPool(bootBakedNames, bootConcurrency, (n) => loadBakedPair(n, stage1Quality, stage1ColorAniso, stage1OrmAniso)),
    deferCharacters
      ? Promise.resolve(null)
      : loadLinearCompanion('human-face-anatomical-normal', activeQuality, roleAnisotropy('character', activeQuality, maxAnisotropy), THREE.ClampToEdgeWrapping),
  ]);
  const fallbackKeys: (keyof typeof DETAIL_FILES)[] = [];
  if (!bakedNormals.stoneMicro) fallbackKeys.push('stoneMicro');
  if (!deferInterior && !bakedNormals.beatenGold) fallbackKeys.push('beatenGold');
  if (!deferCharacters && !bakedNormals.skinMicro) fallbackKeys.push('skinMicro');
  if (!deferCharacters && !bakedNormals.clothMicro) fallbackKeys.push('clothMicro');
  const fallbackDetailList = fallbackKeys.length ? await Promise.all(fallbackKeys.map(loadDetail)) : [];
  const photos = Object.fromEntries(photosList) as Partial<Record<PhotoName, THREE.Texture | null>>;
  const details = Object.fromEntries([...colorDetailList, ...fallbackDetailList]) as Partial<Record<keyof typeof DETAIL_FILES, THREE.Texture | null>>;
  const bakedPairs = Object.fromEntries(bakedList) as Partial<Record<PhotoName, BakedPair | null>>;

  if (token === activePhotoToken) {
    // GPU detection may have changed the tier. Discard any unclaimed variants now.
    releaseStage1Prefetch();
    for (const name of STAGE1_STONE) trackPhotoImage(photos[name]);
    applyDetailMaps(details, detailSize, bakedNormals);
    applyBaseUpgrades(materials, photos, stage1DerivedSize, stage1OrmAniso, false, bakedPairs);
    materials.syncLinked();
    loadedPhotoSignature = photoSignatureFor(progressive ? stage1Quality : activeQuality);
    interiorPhotosLoaded = !deferInterior;
  } else {
    for (const tex of Object.values(photos)) disposeTextureAndBitmap(tex);
    for (const tex of Object.values(details)) disposeTextureAndBitmap(tex);
    for (const pair of Object.values(bakedPairs)) {
      disposeTextureAndBitmap(pair?.normal);
      disposeTextureAndBitmap(pair?.ormh);
    }
    for (const tex of Object.values(bakedNormals)) disposeTextureAndBitmap(tex);
    disposeTextureAndBitmap(initFaceAnatNormal);
  }
  releaseScratchCanvas();

  const kohenGadolFace = photos.kohenGadolFace ?? plainTexture('#b98a68');
  const kohenFace = photos.kohenFace ?? plainTexture('#b98a68');
  const kohenYoungFace = photos.kohenYoungFace ?? plainTexture('#c4977a');
  const elderSageFace = photos.elderSageFace ?? plainTexture('#c49678');
  const sephardiManFace = photos.sephardiManFace ?? plainTexture('#b58260');
  const womanModestFace = photos.womanModestFace ?? plainTexture('#c89c80');
  const ashkenaziManFace = photos.ashkenaziManFace ?? plainTexture('#d8b096');
  const ethiopianTeimaniFace = photos.ethiopianTeimaniFace ?? plainTexture('#7c523c');
  const choshenBreastplate = deferCharacters
    ? plainTexture('#b8923c')
    : wardrobeTexture(photos.choshen ?? materials.ephodFabric.map ?? plainTexture('#b8923c'));
  const choshenNormal = deferCharacters
    ? plainLinearTexture(128, 128, 255)
    : bakedPairs.choshen?.normal && wardrobeTexture(bakedPairs.choshen.normal);
  const choshenOrmh = deferCharacters
    ? plainLinearTexture(255, 180, 64)
    : bakedPairs.choshen?.ormh && wardrobeTexture(bakedPairs.choshen.ormh);
  const faceAnatomicalNormal = deferCharacters
    ? plainLinearTexture(128, 128, 255)
    : (initFaceAnatNormal ?? undefined);
  if (bakedPairs.tashbetz) tashbetzNormal = wardrobeTexture(bakedPairs.tashbetz.normal);

  const characterTargets: { name: PhotoName; texture: THREE.Texture }[] = [
    { name: 'kohenGadolFace', texture: kohenGadolFace },
    { name: 'kohenFace', texture: kohenFace },
    { name: 'kohenYoungFace', texture: kohenYoungFace },
    { name: 'elderSageFace', texture: elderSageFace },
    { name: 'sephardiManFace', texture: sephardiManFace },
    { name: 'womanModestFace', texture: womanModestFace },
    { name: 'ashkenaziManFace', texture: ashkenaziManFace },
    { name: 'ethiopianTeimaniFace', texture: ethiopianTeimaniFace },
    { name: 'choshen', texture: choshenBreastplate },
  ];
  lastCharacterTargets = characterTargets;
  characterPhotosLoaded = !deferCharacters;
  // The wardrobe keeps a mutable wrapper across tier changes. Keep it distinct from the library's tiled source.
  const wardrobeLinen = () => {
    if (!tashbetzLinen) {
      tashbetzLinen = wardrobeTexture(photos.tashbetz ?? materials.tashbetzLinen.map ?? plainTexture('#f5f1e6'));
      lastTashbetzRef = tashbetzLinen;
    }
    return tashbetzLinen;
  };
  lastTashbetzRef = deferLinen ? null : wardrobeLinen();

  let deferredCharMicroTask: Promise<void> | null = null;
  const ensureCharacterMicroNormals = (): Promise<void> => {
    if (!deferCharacters) return Promise.resolve();
    if (deferredCharMicroTask) return deferredCharMicroTask;
    const myToken = token;
    deferredCharMicroTask = (async () => {
      const q = textureQuality();
      const [skinMicro, clothMicro] = await Promise.all([
        loadLinearCompanion('skin-micro-detail-normal', q, 1, THREE.RepeatWrapping),
        loadLinearCompanion('woven-cloth-detail-normal', q, 1, THREE.RepeatWrapping),
      ]);
      if (myToken !== activePhotoToken) {
        disposeTextureAndBitmap(skinMicro);
        disposeTextureAndBitmap(clothMicro);
        return;
      }
      const fbList: [keyof typeof DETAIL_FILES, THREE.Texture | null][] = [];
      if (!skinMicro) fbList.push(await loadDetail('skinMicro'));
      if (!clothMicro) fbList.push(await loadDetail('clothMicro'));
      const prevSkin = SHARED_DETAIL_MAPS.skinMicroNormal.value;
      const prevCloth = SHARED_DETAIL_MAPS.clothMicroNormal.value;
      applyDetailMaps(Object.fromEntries(fbList), q === 'low' ? 256 : 512, { skinMicro, clothMicro });
      if (ownedDetailTextures.has(prevSkin) && prevSkin !== SHARED_DETAIL_MAPS.skinMicroNormal.value) {
        ownedDetailTextures.delete(prevSkin);
        disposeTextureAndBitmap(prevSkin);
      }
      if (ownedDetailTextures.has(prevCloth) && prevCloth !== SHARED_DETAIL_MAPS.clothMicroNormal.value) {
        ownedDetailTextures.delete(prevCloth);
        disposeTextureAndBitmap(prevCloth);
      }
    })();
    return deferredCharMicroTask;
  };

  let characterTask: Promise<void> | null = null;
  const loadCharacterPhotos = (): Promise<void> => {
    if (!deferCharacters) return Promise.resolve();
    if (characterTask) return characterTask;
    const charConcurrency = textureQuality() === 'low' ? 3 : 12;
    characterTask = (async () => {
      await Promise.all([
        loadLinen?.(),
        ensureCharacterMicroNormals(),
        mapPool(characterTargets, charConcurrency, async ({ name, texture: placeholder }) => {
          const q = textureQuality();
          const [, loaded] = await load(name, q);
          if (loaded) upgradeTextureInPlace(placeholder, loaded, derivedSizeFor(q));
        }),
      ]);
      const q = textureQuality();
      const charAniso = roleAnisotropy('character', q, maxAnisotropy);
      const orm = roleAnisotropy('orm', q, maxAnisotropy);
      const [, pair] = await loadBakedPair('choshen', q, charAniso, orm);
      if (pair && choshenNormal && choshenOrmh) {
        upgradeTextureInPlace(choshenNormal, pair.normal);
        upgradeTextureInPlace(choshenOrmh, pair.ormh);
      } else {
        disposeTextureAndBitmap(pair?.normal);
        disposeTextureAndBitmap(pair?.ormh);
      }
      const loaded = await loadLinearCompanion('human-face-anatomical-normal', q, charAniso, THREE.ClampToEdgeWrapping);
      if (loaded && faceAnatomicalNormal) {
        upgradeTextureInPlace(faceAnatomicalNormal, loaded);
      } else {
        disposeTextureAndBitmap(loaded);
      }
      characterPhotosLoaded = true;
      releaseScratchCanvas();
    })();
    return characterTask;
  };

  let exteriorUpgradeTask: Promise<void> | null = null;
  let exteriorUpgraded = !progressive;
  const upgradeExteriorPhotos = (): Promise<void> => {
    if (!progressive || exteriorUpgraded) return Promise.resolve();
    if (exteriorUpgradeTask) return exteriorUpgradeTask;
    const myToken = token;
    exteriorUpgradeTask = (async () => {
      const q = textureQuality();
      if (q === 'low') {
        exteriorUpgraded = true;
        return;
      }
      const color = roleAnisotropy('surface', q, maxAnisotropy);
      const orm = roleAnisotropy('orm', q, maxAnisotropy);
      const [fullPhotosList, fullBakedList, fullErosion] = await Promise.all([
        mapPool(bootNames, 4, (n) => load(n, q)),
        mapPool(bootBakedNames, 4, (n) => loadBakedPair(n, q, color, orm)),
        loadTerrainErosion(q, roleAnisotropy('mask', q, maxAnisotropy)),
        ensureCharacterMicroNormals(),
      ]);
      const fullPhotos = Object.fromEntries(fullPhotosList) as Partial<Record<PhotoName, THREE.Texture | null>>;
      const fullBaked = Object.fromEntries(fullBakedList) as Partial<Record<PhotoName, BakedPair | null>>;
      if (myToken !== activePhotoToken) {
        for (const tex of Object.values(fullPhotos)) disposeTextureAndBitmap(tex);
        for (const pair of Object.values(fullBaked)) {
          disposeTextureAndBitmap(pair?.normal);
          disposeTextureAndBitmap(pair?.ormh);
        }
        disposeTextureAndBitmap(fullErosion);
        return;
      }
      const oldTextures = collectBaseTextures(materials);
      if (fullErosion) {
        const prevErosion = SHARED_DETAIL_MAPS.terrainErosion.value;
        if (ownedDetailTextures.has(prevErosion)) oldTextures.add(prevErosion);
        applyDetailMaps({}, 512, { terrainErosion: fullErosion });
      }
      applyBaseUpgrades(materials, fullPhotos, derivedSizeFor(q), orm, true, fullBaked);
      if (fullPhotos.tashbetz && lastTashbetzRef) {
        upgradeTextureInPlace(lastTashbetzRef, fullPhotos.tashbetz, derivedSizeFor(q));
      }
      if (tashbetzNormal && fullBaked.tashbetz) upgradeTextureInPlace(tashbetzNormal, fullBaked.tashbetz.normal);
      materials.syncLinked();
      const keepTextures = collectBaseTextures(materials);
      for (const t of collectActiveDetailTextures()) keepTextures.add(t);
      if (lastTashbetzRef) keepTextures.add(lastTashbetzRef);
      const keepImages = new Set<unknown>(Array.from(keepTextures, (t) => t.image));
      for (const oldTex of oldTextures) {
        if (keepTextures.has(oldTex)) continue;
        const entry = derived.get(oldTex);
        if (entry) {
          if (entry.surface && !keepTextures.has(entry.surface)) entry.surface.dispose();
          for (const nTex of entry.normals.values()) {
            if (!keepTextures.has(nTex)) nTex.dispose();
          }
          derived.delete(oldTex);
        }
        ownedDetailTextures.delete(oldTex);
        disposeTextureAndBitmap(oldTex, keepImages);
      }
      loadedPhotoSignature = photoSignatureFor(q);
      exteriorUpgraded = true;
      releaseScratchCanvas();
    })();
    return exteriorUpgradeTask;
  };

  let interiorTask: Promise<void> | null = null;
  const loadInteriorPhotos = (): Promise<void> => interiorTask ??= (async () => {
    // A change of quality meanwhile leaves these photos out, so they are loaded again for the new one.
    while (deferInterior && !interiorPhotosLoaded && life === photoLife) {
      const myToken = activePhotoToken;
      const q = textureQuality();
      const color = roleAnisotropy('surface', q, maxAnisotropy);
      const orm = roleAnisotropy('orm', q, maxAnisotropy);
      const interiorNames = Array.from(INTERIOR_PHOTOS);
      const interiorBakedNames = interiorNames.filter((n) => Boolean(BAKED_PBR_MAPS[n]));
      const concurrency = q === 'low' ? 3 : 12;
      const [intPhotosList, intBakedList, beatenGold] = await Promise.all([
        mapPool(interiorNames, concurrency, (n) => load(n, q)),
        mapPool(interiorBakedNames, concurrency, (n) => loadBakedPair(n, q, color, orm)),
        loadLinearCompanion('beaten-gold-detail-normal', q, 1, THREE.RepeatWrapping),
      ]);
      const intPhotos = Object.fromEntries(intPhotosList) as Partial<Record<PhotoName, THREE.Texture | null>>;
      const intBaked = Object.fromEntries(intBakedList) as Partial<Record<PhotoName, BakedPair | null>>;
      const beatenGoldFallback = beatenGold ? null : (await loadDetail('beatenGold'))[1];
      if (myToken !== activePhotoToken) {
        for (const tex of Object.values(intPhotos)) disposeTextureAndBitmap(tex);
        for (const pair of Object.values(intBaked)) {
          disposeTextureAndBitmap(pair?.normal);
          disposeTextureAndBitmap(pair?.ormh);
        }
        disposeTextureAndBitmap(beatenGold);
        disposeTextureAndBitmap(beatenGoldFallback);
        continue;
      }
      if (beatenGold || beatenGoldFallback) {
        const prevGold = SHARED_DETAIL_MAPS.beatenGoldNormal.value;
        applyDetailMaps(beatenGoldFallback ? { beatenGold: beatenGoldFallback } : {}, q === 'low' ? 256 : 512, { beatenGold });
        if (ownedDetailTextures.has(prevGold) && prevGold !== SHARED_DETAIL_MAPS.beatenGoldNormal.value) {
          ownedDetailTextures.delete(prevGold);
          disposeTextureAndBitmap(prevGold);
        }
      }
      applyBaseUpgrades(materials, intPhotos, derivedSizeFor(q), orm, false, intBaked);
      materials.syncLinked();
      interiorPhotosLoaded = true;
      releaseScratchCanvas();
    }
  })().finally(() => { interiorTask = null; });

  const loadWorkshopPhotos = async (): Promise<void> => {
    await Promise.all([loadWhitewash?.(), loadLinen?.()]);
  };

  const avnetEmbroidery = createStripedAvnetTexture(Math.min(8, maxAnisotropy));

  return {
    kohenGadolFace,
    kohenFace,
    kohenYoungFace,
    elderSageFace,
    sephardiManFace,
    womanModestFace,
    ashkenaziManFace,
    ethiopianTeimaniFace,
    choshenBreastplate,
    choshenNormal,
    choshenOrmh,
    faceAnatomicalNormal,
    get tashbetzLinen() { return wardrobeLinen(); },
    get tashbetzNormal() {
      if (deferLinen && !tashbetzNormal) {
        void loadLinen?.();
        const normal = materials.tashbetzLinen.normalMap;
        if (normal) tashbetzNormal = wardrobeTexture(normal);
      }
      return tashbetzNormal;
    },
    avnetEmbroidery,
    normalFromAlbedo: (tex, strength = 2) => normalFromAlbedo(tex, tex === lastTashbetzRef ? strength * LINEN_RELIEF : strength),
    loadCharacterPhotos,
    loadInteriorPhotos,
    upgradeExteriorPhotos,
    loadWorkshopPhotos,
  };
}

/**
 * Reload base photos, derived normal/ORM maps, detail maps, and loaded character photos
 * when runtime quality crosses a texture-resolution tier (swap-then-dispose safe).
 * Returns true if textures were replaced and linked builders should sync.
 */
export async function reloadPhotorealisticTextures(
  materials: MaterialLibrary,
  renderer: THREE.WebGLRenderer,
  quality: MaterialQuality,
  existingSkinMaps?: PhotorealisticSkinMaps | null,
  onBaseUpgradesApplied?: () => void,
): Promise<boolean> {
  const sig = photoSignatureFor(quality);
  if (loadedPhotoSignature === sig) return false;
  preferRgbaLinear = isWebGpuRenderer(renderer);
  lastKnownRenderer = renderer;
  const maxAnisotropy = getRendererMaxAnisotropy(renderer);
  const color = roleAnisotropy('surface', quality, maxAnisotropy);
  const ormAnisotropy = roleAnisotropy('orm', quality, maxAnisotropy);
  const microAniso = roleAnisotropy('micro', quality, maxAnisotropy);
  const maskAniso = roleAnisotropy('mask', quality, maxAnisotropy);
  const derivedSize = derivedSizeFor(quality);
  const detailSize = quality === 'low' ? 256 : 512;
  const includeInterior = interiorPhotosLoaded;
  const token = ++activePhotoToken;

  const loadPhoto = async (name: PhotoName): Promise<[PhotoName, THREE.Texture | null]> => {
    const url = `./textures/${FILES[name]}.webp`;
    try {
      const wrap = PICTURE_PHOTOS.has(name) ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      const role: TextureAnisotropyRole = CHARACTER_PHOTOS.has(name) ? 'character' : 'surface';
      const tex = prepare(await loadCappedPhoto(url, quality), FILES[name], roleAnisotropy(role, quality, maxAnisotropy), wrap);
      return [name, tex];
    } catch {
      return [name, null];
    }
  };
  const loadDetail = async (key: keyof typeof DETAIL_FILES): Promise<[keyof typeof DETAIL_FILES, THREE.Texture | null]> => {
    const url = `./textures/${DETAIL_FILES[key]}.webp`;
    try {
      const role: TextureAnisotropyRole = key === 'fireTurbulence' ? 'mask' : 'micro';
      const tex = prepare(await loadCappedPhoto(url, quality), DETAIL_FILES[key], roleAnisotropy(role, quality, maxAnisotropy), THREE.RepeatWrapping);
      return [key, tex];
    } catch {
      return [key, null];
    }
  };

  const bootNames = (Object.keys(FILES) as PhotoName[]).filter(
    (n) => !CHARACTER_PHOTOS.has(n) && (includeInterior || !INTERIOR_PHOTOS.has(n)),
  );
  const bakedNames = (Object.keys(BAKED_PBR_MAPS) as PhotoName[]).filter(
    (n) => !CHARACTER_PHOTOS.has(n) && (includeInterior || !INTERIOR_PHOTOS.has(n)),
  );
  if (characterPhotosLoaded && existingSkinMaps?.choshenNormal && existingSkinMaps.choshenOrmh) bakedNames.push('choshen');
  const reloadConcurrency = quality === 'low' ? 4 : 12;
  const [photosList, colorDetailList, bakedNormals, bakedList] = await Promise.all([
    mapPool(bootNames, reloadConcurrency, loadPhoto),
    Promise.all((['judeanRock', 'fireTurbulence'] as const).map(loadDetail)),
    Promise.all([
      loadLinearCompanion('stone-micro-detail-normal', quality, microAniso, THREE.RepeatWrapping),
      includeInterior
        ? loadLinearCompanion('beaten-gold-detail-normal', quality, microAniso, THREE.RepeatWrapping)
        : Promise.resolve(null),
      loadLinearCompanion('skin-micro-detail-normal', quality, microAniso, THREE.RepeatWrapping),
      loadLinearCompanion('woven-cloth-detail-normal', quality, microAniso, THREE.RepeatWrapping),
      loadTerrainErosion(quality, maskAniso),
    ]).then(([stoneMicro, beatenGold, skinMicro, clothMicro, terrainErosion]) => ({ stoneMicro, beatenGold, skinMicro, clothMicro, terrainErosion })),
    mapPool(bakedNames, reloadConcurrency, (n) => loadBakedPair(n, quality, color, ormAnisotropy)),
  ]);
  const fallbackKeys: (keyof typeof DETAIL_FILES)[] = [];
  if (!bakedNormals.stoneMicro) fallbackKeys.push('stoneMicro');
  if (includeInterior && !bakedNormals.beatenGold) fallbackKeys.push('beatenGold');
  if (!bakedNormals.skinMicro) fallbackKeys.push('skinMicro');
  if (!bakedNormals.clothMicro) fallbackKeys.push('clothMicro');
  const fallbackDetailList = fallbackKeys.length ? await Promise.all(fallbackKeys.map(loadDetail)) : [];
  const photos = Object.fromEntries(photosList) as Partial<Record<PhotoName, THREE.Texture | null>>;
  const details = Object.fromEntries([...colorDetailList, ...fallbackDetailList]) as Partial<Record<keyof typeof DETAIL_FILES, THREE.Texture | null>>;
  const bakedPairs = Object.fromEntries(bakedList) as Partial<Record<PhotoName, BakedPair | null>>;

  if (token !== activePhotoToken) {
    for (const tex of Object.values(photos)) disposeTextureAndBitmap(tex);
    for (const tex of Object.values(details)) disposeTextureAndBitmap(tex);
    for (const pair of Object.values(bakedPairs)) {
      disposeTextureAndBitmap(pair?.normal);
      disposeTextureAndBitmap(pair?.ormh);
    }
    for (const tex of Object.values(bakedNormals)) disposeTextureAndBitmap(tex);
    return false;
  }

  // 1. Snapshot all currently bound textures before swapping.
  const oldTextures = collectBaseTextures(materials);
  const prevOwnedDetails = new Set(ownedDetailTextures);
  for (const t of prevOwnedDetails) oldTextures.add(t);

  // 2. Bind new detail & base textures (using shared=true so old textures stay alive until linked clones rebind).
  applyDetailMaps(details, detailSize, bakedNormals);
  applyBaseUpgrades(materials, photos, derivedSize, ormAnisotropy, true, bakedPairs);
  // Notify listeners synchronously before awaiting character photos so alternate Paroches weaves never flash eagle for a frame.
  onBaseUpgradesApplied?.();

  // 3. Upgrade tashbetz & already-loaded character photos in-place (keeps existing mesh references valid).
  if (existingSkinMaps && photos.tashbetz && lastTashbetzRef) {
    upgradeTextureInPlace(lastTashbetzRef, photos.tashbetz, derivedSize);
  }
  if (existingSkinMaps?.tashbetzNormal && bakedPairs.tashbetz) {
    upgradeTextureInPlace(existingSkinMaps.tashbetzNormal, bakedPairs.tashbetz.normal);
  }
  if (existingSkinMaps?.choshenNormal && existingSkinMaps.choshenOrmh && bakedPairs.choshen) {
    upgradeTextureInPlace(existingSkinMaps.choshenNormal, bakedPairs.choshen.normal);
    upgradeTextureInPlace(existingSkinMaps.choshenOrmh, bakedPairs.choshen.ormh);
  }
  if (characterPhotosLoaded && lastCharacterTargets && lastLoadPhotoFn) {
    await Promise.all(lastCharacterTargets.map(async ({ name, texture }) => {
      const [, loaded] = await loadPhoto(name);
      if (loaded && token === activePhotoToken) upgradeTextureInPlace(texture, loaded, derivedSize);
    }));
  }

  // 4. Sync all tiled() and linked material variants before freeing old textures.
  materials.syncLinked();

  // 5. Dispose only textures no longer referenced by any base material or SHARED_DETAIL_MAPS.
  const keepTextures = collectBaseTextures(materials);
  for (const t of collectActiveDetailTextures()) keepTextures.add(t);
  if (lastTashbetzRef) keepTextures.add(lastTashbetzRef);
  const keepImages = new Set<unknown>(Array.from(keepTextures, (t) => t.image));
  for (const oldTex of oldTextures) {
    if (keepTextures.has(oldTex)) continue;
    const entry = derived.get(oldTex);
    if (entry) {
      if (entry.surface && !keepTextures.has(entry.surface)) entry.surface.dispose();
      for (const nTex of entry.normals.values()) {
        if (!keepTextures.has(nTex)) nTex.dispose();
      }
      derived.delete(oldTex);
    }
    ownedDetailTextures.delete(oldTex);
    disposeTextureAndBitmap(oldTex, keepImages);
  }

  loadedPhotoSignature = sig;
  releaseScratchCanvas();
  return true;
}

/**
 * Crisp horizontal 4-color wool/linen Avnet stripe texture matching `AVNET_LINEAR` (Rambam, Klei HaMikdash 8:1).
 * 24 bold bands across V ensure `AVNET_STRIPES` (`width = 0.17`) always samples all 4 distinct colors cleanly
 * without mipmapping into flat dusty mauve at mid-distance.
 */
function createStripedAvnetTexture(anisotropy: number): THREE.CanvasTexture {
  if (typeof document === 'undefined') {
    const fallback = new THREE.DataTexture(new Uint8Array([155, 33, 41, 255]), 1, 1, THREE.RGBAFormat);
    fallback.name = 'avnet-striped-wool-linen';
    fallback.colorSpace = THREE.SRGBColorSpace;
    fallback.wrapS = THREE.RepeatWrapping;
    fallback.wrapT = THREE.RepeatWrapping;
    fallback.needsUpdate = true;
    return fallback as unknown as THREE.CanvasTexture;
  }
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  // The wardrobe reads these pixels back for the relief of the weave.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const colors = ['#9b2129', '#34508f', '#7a3563', '#cfc3ad'] as const;
  const bands = 24;
  const bandH = size / bands;
  for (let b = 0; b < bands; b++) {
    const y0 = Math.floor(b * bandH);
    const y1 = Math.ceil((b + 1) * bandH);
    ctx.fillStyle = colors[b & 3]!;
    ctx.fillRect(0, y0, size, y1 - y0);
    // Subtle dark stitched seam along band edges to keep color boundaries crisp through mipmaps.
    ctx.fillStyle = 'rgba(18, 12, 16, 0.28)';
    ctx.fillRect(0, y0, size, 2);
    // Subtle woven weft highlight inside each stripe.
    ctx.fillStyle = b % 4 === 3 ? 'rgba(255, 248, 232, 0.14)' : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, y0 + Math.floor((y1 - y0) * 0.35), size, Math.max(2, Math.floor((y1 - y0) * 0.24)));
  }
  // Fine horizontal warp/weft thread grain so close-up inspection still reads as woven wool/linen.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.07)';
  for (let x = 0; x < size; x += 8) ctx.fillRect(x, 0, 2, size);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let x = 4; x < size; x += 8) ctx.fillRect(x, 0, 1, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.name = 'avnet-striped-wool-linen';
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.max(4, anisotropy);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
