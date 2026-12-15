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
import { disposeMaps, type MaterialLibrary, type MaterialName } from './textures';

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export interface PhotorealisticSkinMaps {
  kohenGadolFace: THREE.Texture;
  kohenFace: THREE.Texture;
  kohenYoungFace: THREE.Texture;
  choshenBreastplate: THREE.Texture;
  tashbetzLinen: THREE.Texture;
  avnetEmbroidery: THREE.Texture;
  normalFromAlbedo: (tex: THREE.Texture, strength?: number) => THREE.CanvasTexture;
}

const FILES = {
  goldRelief: 'gold-cheruvim-relief',
  paroches: 'paroches-tapestry',
  marbleWave: 'jerusalem-marble-wave',
  limestone: 'jerusalem-limestone-ashlar',
  choshen: 'choshen-breastplate',
  kohenFace: 'kohen-face-skin',
  kohenGadolFace: 'kohen-gadol-face-skin',
  kohenYoungFace: 'kohen-young-face-skin',
  tashbetz: 'tashbetz-linen',
  avnet: 'avnet-embroidery',
  cedar: 'lebanon-cedar',
  pavement: 'courtyard-pavement',
  whitewash: 'altar-whitewash',
} as const;
type PhotoName = keyof typeof FILES;

/** Derived maps are never larger than this, which keeps start-up fast. */
const DERIVED_SIZE = 256;

/** Photographs of the earlier eras. They are fetched only when somebody opens the first of those eras. */
const ERA_FILES = {
  yerios: 'yerios-tapestry',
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
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, width, height);
    // Throws when the page runs from file:// and the canvas is tainted.
    return { width, height, data: ctx.getImageData(0, 0, width, height).data };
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

/** Wrap RGBA bytes in a linear CanvasTexture that samples exactly like `source`. */
function linearTexture(data: Uint8ClampedArray<ArrayBuffer>, w: number, h: number, source: THREE.Texture): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.putImageData(new ImageData(data, w, h), 0, 0);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = source.wrapS;
  t.wrapT = source.wrapT;
  t.repeat.copy(source.repeat);
  t.offset.copy(source.offset);
  t.center.copy(source.center);
  t.rotation = source.rotation;
  t.flipY = source.flipY;
  t.anisotropy = source.anisotropy;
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
}

interface DerivedMaps {
  // Keep the slopes so a second strength (e.g. garment linen) needs no new
  // readback, blur or Sobel pass. Heights use 4 fractional bits.
  slopes: Int16Array;
  normals: Map<number, THREE.CanvasTexture>;
  surface: THREE.CanvasTexture | null;
  width: number;
  height: number;
}

const derived = new WeakMap<THREE.Texture, DerivedMaps>();

function encodeNormal(out: Uint8ClampedArray, o: number, x: number, y: number): void {
  const k = 127.5 / Math.sqrt(x * x + y * y + 1);
  out[o] = x * k + 127.5;
  out[o + 1] = y * k + 127.5;
  out[o + 2] = k + 127.5;
  out[o + 3] = 255;
}

/** One readback and one shared output pass for the normal and packed surface. */
function derive(tex: THREE.Texture, strength: number, options?: SurfaceOptions): DerivedMaps {
  const cached = derived.get(tex);
  if (cached) return cached;
  const pixels = readPixels(tex, options?.size);
  if (!pixels) {
    const flat: DerivedMaps = { slopes: new Int16Array(2), normals: new Map(), surface: null, width: 1, height: 1 };
    derived.set(tex, flat);
    return flat;
  }

  const { width: w, height: h, data } = pixels;
  const { polish = 0.2, cavity = 1.2, metal = 'none' } = options ?? {};
  const wrapX = tex.wrapS !== THREE.ClampToEdgeWrapping;
  const wrapY = tex.wrapT !== THREE.ClampToEdgeWrapping;
  const lum = luminance(pixels);
  // Downsampling the gold relief already filters its fine engraving. A
  // second blur flattens the highlights at this resolution.
  const soft = metal === 'all' ? lum : boxBlur(lum, w, h, 1, wrapX, wrapY);
  const around = options && boxBlur(lum, w, h, Math.round(w / 48), wrapX, wrapY);
  // Retain the original 65% smoothing to suppress high-frequency sparkle.
  const height = new Uint16Array(w * h);
  for (let i = 0; i < height.length; i++) height[i] = Math.round(16 * (soft[i] * 0.65 + lum[i] * 0.35));
  const xs = neighbours(w, wrapX, 1);
  const ys = neighbours(h, wrapY, 1);
  const slopes = new Int16Array(w * h * 2);
  const normal = new Uint8ClampedArray(w * h * 4);
  const packed = options && new Uint8ClampedArray(normal.length);
  const gain = strength * Math.max(w, h) / (DERIVED_SIZE * 255 * 16);
  const signY = tex.flipY ? 1 : -1;
  for (let y = 0, i = 0, o = 0; y < h; y++) {
    const up = ys[y] * w;
    const row = y * w;
    const down = ys[y + 2] * w;
    for (let x = 0; x < w; x++, i++, o += 4) {
      const l = xs[x];
      const r = xs[x + 2];
      const nx = height[up + l] + 2 * height[row + l] + height[down + l]
        - height[up + r] - 2 * height[row + r] - height[down + r];
      const ny = signY * (height[down + l] + 2 * height[down + x] + height[down + r]
        - height[up + l] - 2 * height[up + x] - height[up + r]);
      slopes[i * 2] = nx;
      slopes[i * 2 + 1] = ny;
      encodeNormal(normal, o, nx * gain, ny * gain);
      if (!packed || !around) continue;
      const delta = (lum[i] - around[i]) / 255;
      let rough = 1 - polish * Math.min(1, Math.max(0, 0.5 + delta * 4));
      let metalness = metal === 'all' ? 1 : 0;
      if (metal === 'thread') {
        const b = data[o + 2];
        metalness = THREE.MathUtils.smoothstep((data[o] - b) / 255, 0.14, 0.34)
          * THREE.MathUtils.smoothstep((data[o + 1] - b) / 255, 0.08, 0.22);
        rough *= 1 - metalness * 0.45;
      }
      packed[o] = 255 * (1 - Math.min(0.65, Math.max(0, -delta) * cavity * 2));
      packed[o + 1] = rough * 255;
      packed[o + 2] = metalness * 255;
      packed[o + 3] = 255;
    }
  }
  const normals = new Map([[strength, linearTexture(normal, w, h, tex)]]);
  const surface = packed ? linearTexture(packed, w, h, tex) : null;
  const result = { slopes, normals, surface, width: w, height: h };
  derived.set(tex, result);
  return result;
}

function normalFromAlbedo(tex: THREE.Texture, strength = 2): THREE.CanvasTexture {
  const { normals, slopes, width, height } = derive(tex, strength);
  const cached = normals.get(strength);
  if (cached) return cached;
  const gain = strength * Math.max(width, height) / (DERIVED_SIZE * 255 * 16);
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < slopes.length; i += 2) {
    encodeNormal(out, i * 2, slopes[i] * gain, slopes[i + 1] * gain);
  }
  const normal = linearTexture(out, width, height, tex);
  normals.set(strength, normal);
  return normal;
}

// ---------------------------------------------------------------------------
// Upgrading the library
// ---------------------------------------------------------------------------

interface Upgrade extends SurfaceOptions {
  strength: number;
  roughness: number;
  metalness?: number;
  /** Multiplies the image colour. Makes up for shading that is baked into a photo. */
  tint?: readonly [number, number, number];
}

/** `shared` is for a material whose present maps belong to another one too, so they are not disposed of. */
function upgrade(material: THREE.MeshStandardMaterial, photo: THREE.Texture | null, options: Upgrade, shared = false): void {
  if (!photo) return;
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

/** One flat colour, for a face whose photo is missing. */
function plainTexture(color: string): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 4;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 4, 4);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Set how a photograph is sampled. Everything but a whole picture is a tile and repeats. */
function prepare(t: THREE.Texture, name: string, anisotropy: number, wrap: THREE.Wrapping = THREE.RepeatWrapping): THREE.Texture {
  t.name = name;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = wrap;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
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

/**
 * Fetch the photographs of the earlier eras and put each on its materials as soon as it is there. Until then, and
 * where one does not load, a material keeps the maps that it has. They may belong to the library and stay intact.
 */
export async function loadEraTextures(targets: readonly EraPhotoTarget[], anisotropy: number): Promise<void> {
  const loader = new THREE.TextureLoader();
  await Promise.all((Object.keys(ERA_FILES) as EraPhotoName[]).map(async (name) => {
    const url = `./textures/${ERA_FILES[name]}.webp`;
    try {
      const photo = prepare(await loader.loadAsync(url), ERA_FILES[name], anisotropy);
      // Decoded away from the main thread, so the first frame that shows it does not wait.
      await (photo.image as HTMLImageElement).decode();
      for (const { material, photo: wanted, tint } of targets) {
        if (wanted === name) upgrade(material, photo, { ...ERA_LOOKS[name], size: ERA_DERIVED_SIZE, tint }, true);
      }
    } catch {
      console.warn(`Texture ${url} did not load. The plainer surface stays in use.`);
    }
  }));
}

/**
 * Load all photographs, upgrade the matching library materials and return the
 * maps that the figures need. Always resolves.
 */
export async function loadPhotorealisticTextures(
  materials: MaterialLibrary,
  renderer: THREE.WebGLRenderer,
): Promise<PhotorealisticSkinMaps> {
  const loader = new THREE.TextureLoader();
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
  /** Whole pictures. Everything else is a tile and repeats. */
  const pictures = new Set<PhotoName>(['paroches', 'choshen', 'kohenFace', 'kohenGadolFace', 'kohenYoungFace']);

  const load = async (name: PhotoName): Promise<[PhotoName, THREE.Texture | null]> => {
    const url = `./textures/${FILES[name]}.webp`;
    try {
      const wrap = pictures.has(name) ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      return [name, prepare(await loader.loadAsync(url), FILES[name], anisotropy, wrap)];
    } catch {
      console.warn(`Texture ${url} did not load. The procedural version stays in use.`);
      return [name, null];
    }
  };
  const photos = Object.fromEntries(
    await Promise.all((Object.keys(FILES) as PhotoName[]).map(load)),
  ) as Record<PhotoName, THREE.Texture | null>;

  const apply = (name: MaterialName, photo: PhotoName, options: Upgrade): void => {
    try {
      upgrade(materials[name], photos[photo], options);
    } catch (error) {
      console.warn(`Could not upgrade ${name}. The procedural version stays in use.`, error);
    }
  };
  apply('marbleWaveWall', 'marbleWave', { strength: 1.1, roughness: 0.26, polish: 0.3 });
  apply('jerusalemLimestone', 'limestone', { strength: 2.0, roughness: 0.78, polish: 0.15, cavity: 1.5 });
  apply('goldCheruvimRelief', 'goldRelief', {
    strength: 2.15, roughness: 0.24, metalness: 0.9, metal: 'all', polish: 0.35, cavity: 1.6, tint: [1.5, 1.4, 1.15],
  });
  apply('parochesTapestry', 'paroches', {
    strength: 1.2, roughness: 0.85, metalness: 0.45, metal: 'thread', polish: 0.1, cavity: 0.6, tint: [1.15, 1.12, 1.15],
  });
  apply('lebanonCedar', 'cedar', { strength: 1.6, roughness: 0.55, polish: 0.25, cavity: 1.4 });
  apply('courtyardPavement', 'pavement', { strength: 0.9, roughness: 0.42, polish: 0.3 });
  apply('altarWhitewash', 'whitewash', { strength: 2.6, roughness: 0.88, polish: 0.1, cavity: 1.4 });
  apply('tashbetzLinen', 'tashbetz', { strength: 1.4, roughness: 0.9, polish: 0.1, cavity: 0.8 });
  apply('avnetFabric', 'avnet', { strength: 1.8, roughness: 0.82, polish: 0.15, cavity: 0.8 });

  return {
    kohenGadolFace: photos.kohenGadolFace ?? plainTexture('#b98a68'),
    kohenFace: photos.kohenFace ?? plainTexture('#b98a68'),
    kohenYoungFace: photos.kohenYoungFace ?? plainTexture('#c4977a'),
    choshenBreastplate: photos.choshen ?? materials.ephodFabric.map ?? plainTexture('#b8923c'),
    tashbetzLinen: photos.tashbetz ?? materials.tashbetzLinen.map ?? plainTexture('#f5f1e6'),
    avnetEmbroidery: photos.avnet ?? materials.avnetFabric.map ?? plainTexture('#8c3d52'),
    normalFromAlbedo,
  };
}
