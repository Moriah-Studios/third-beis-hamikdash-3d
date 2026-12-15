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
 * Nothing here rejects. If an image cannot be loaded or read, the procedural
 * maps stay in place.
 */
import * as THREE from 'three';
import type { MaterialLibrary } from './textures';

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
const DERIVED_SIZE = 512;

// ---------------------------------------------------------------------------
// Reading pixels
// ---------------------------------------------------------------------------

interface Pixels { width: number; height: number; data: Uint8ClampedArray }

/** Copy a texture's image to a small canvas and read it back. Returns null when it cannot be read. */
function readPixels(texture: THREE.Texture): Pixels | null {
  try {
    const image = texture.image as (CanvasImageSource & { width: number; height: number; data?: ArrayLike<number> }) | null;
    if (!image || !image.width || !image.height) return null;
    const scale = Math.min(1, DERIVED_SIZE / Math.max(image.width, image.height));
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

function luminance({ data }: Pixels): Float32Array {
  const out = new Float32Array(data.length / 4);
  for (let i = 0, o = 0; i < out.length; i++, o += 4) {
    out[i] = (data[o]! * 0.2126 + data[o + 1]! * 0.7152 + data[o + 2]! * 0.0722) / 255;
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
function boxBlur(src: Float32Array, w: number, h: number, radius: number, wrapX: boolean, wrapY: boolean): Float32Array {
  const xs = neighbours(w, wrapX, radius + 1);
  const ys = neighbours(h, wrapY, radius + 1);
  const at = radius + 1;
  const norm = 1 / (radius * 2 + 1);
  const mid = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += src[row + xs[k + at]!]!;
    for (let x = 0; x < w; x++) {
      mid[row + x] = sum * norm;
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

const normalCache = new WeakMap<THREE.Texture, Map<number, THREE.CanvasTexture>>();

/**
 * Tangent-space normal map from the brightness of an image: light areas stand
 * out and dark joints sink in. `strength` scales the slope. Results are cached
 * per texture. An image that cannot be read gives a flat normal map.
 */
function normalFromAlbedo(tex: THREE.Texture, strength = 2.0): THREE.CanvasTexture {
  const cached = normalCache.get(tex)?.get(strength);
  if (cached) return cached;
  const pixels = readPixels(tex);
  let result: THREE.CanvasTexture;
  if (!pixels) {
    result = linearTexture(new Uint8ClampedArray([128, 128, 255, 255]), 1, 1, tex);
  } else {
    const { width: w, height: h } = pixels;
    const wrapX = tex.wrapS !== THREE.ClampToEdgeWrapping;
    const wrapY = tex.wrapT !== THREE.ClampToEdgeWrapping;
    const lum = luminance(pixels);
    const soft = boxBlur(lum, w, h, 1, wrapX, wrapY);
    // Most of the slope comes from the softened image, so JPEG noise does not sparkle.
    const height = new Float32Array(lum.length);
    for (let i = 0; i < height.length; i++) height[i] = soft[i]! * 0.65 + lum[i]! * 0.35;
    const xs = neighbours(w, wrapX, 1);
    const ys = neighbours(h, wrapY, 1);
    const out = new Uint8ClampedArray(w * h * 4);
    // Image rows run downwards. With flipY they run against V, which flips the sign of the slope.
    const signY = tex.flipY ? 1 : -1;
    const gain = strength * (Math.max(w, h) / DERIVED_SIZE);
    for (let y = 0, o = 0; y < h; y++) {
      const up = ys[y]! * w;
      const here = y * w;
      const down = ys[y + 2]! * w;
      for (let x = 0; x < w; x++, o += 4) {
        const l = xs[x]!;
        const r = xs[x + 2]!;
        const gx = height[up + r]! + 2 * height[here + r]! + height[down + r]!
          - height[up + l]! - 2 * height[here + l]! - height[down + l]!;
        const gy = height[down + l]! + 2 * height[down + x]! + height[down + r]!
          - height[up + l]! - 2 * height[up + x]! - height[up + r]!;
        const nx = -gx * gain;
        const ny = signY * gy * gain;
        const k = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        out[o] = (nx * k * 0.5 + 0.5) * 255;
        out[o + 1] = (ny * k * 0.5 + 0.5) * 255;
        out[o + 2] = (k * 0.5 + 0.5) * 255;
        out[o + 3] = 255;
      }
    }
    result = linearTexture(out, w, h, tex);
  }
  let perTexture = normalCache.get(tex);
  if (!perTexture) normalCache.set(tex, (perTexture = new Map()));
  perTexture.set(strength, result);
  return result;
}

interface SurfaceOptions {
  /** How much smoother the brightest parts are than the darkest, 0..1. */
  polish?: number;
  /** Darkening of joints and hollows in ambient light. */
  cavity?: number;
  /** 'all' = solid metal, 'thread' = only the yellow (gold) pixels, 'none' = stone, wood, cloth. */
  metal?: 'all' | 'thread' | 'none';
}

/** Packed occlusion, roughness and metalness from the same image. */
function surfaceFromAlbedo(tex: THREE.Texture, options: SurfaceOptions): THREE.CanvasTexture | null {
  const pixels = readPixels(tex);
  if (!pixels) return null;
  const { polish = 0.2, cavity = 1.2, metal = 'none' } = options;
  const { width: w, height: h, data } = pixels;
  const wrapX = tex.wrapS !== THREE.ClampToEdgeWrapping;
  const wrapY = tex.wrapT !== THREE.ClampToEdgeWrapping;
  const lum = luminance(pixels);
  const around = boxBlur(lum, w, h, Math.round(w / 48), wrapX, wrapY);
  const out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0, o = 0; i < lum.length; i++, o += 4) {
    const delta = lum[i]! - around[i]!;
    const occlusion = 1 - Math.min(0.65, Math.max(0, -delta) * cavity * 2);
    // Raised, worn areas are smoother. Hollows hold dust and stay rough.
    let rough = 1 - polish * Math.min(1, Math.max(0, 0.5 + delta * 4));
    let metalness = metal === 'all' ? 1 : 0;
    if (metal === 'thread') {
      const r = data[o]! / 255;
      const g = data[o + 1]! / 255;
      const b = data[o + 2]! / 255;
      const gold = THREE.MathUtils.smoothstep(r - b, 0.14, 0.34) * THREE.MathUtils.smoothstep(g - b, 0.08, 0.22);
      metalness = gold;
      rough *= 1 - gold * 0.45;
    }
    out[o] = occlusion * 255;
    out[o + 1] = rough * 255;
    out[o + 2] = metalness * 255;
    out[o + 3] = 255;
  }
  return linearTexture(out, w, h, tex);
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

function upgrade(material: THREE.MeshStandardMaterial, photo: THREE.Texture | null, options: Upgrade): void {
  if (!photo) return;
  const surface = surfaceFromAlbedo(photo, options);
  // Without a packed map the old one would multiply the new roughness, so keep the whole fallback.
  if (!surface) return;
  const old = new Set([material.map, material.normalMap, material.aoMap, material.roughnessMap, material.metalnessMap]);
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
  for (const texture of old) texture?.dispose();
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
    const url = `./textures/${FILES[name]}.jpg`;
    try {
      const t = await loader.loadAsync(url);
      t.name = FILES[name];
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = pictures.has(name) ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      t.anisotropy = anisotropy;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.needsUpdate = true;
      return [name, t];
    } catch {
      console.warn(`Texture ${url} did not load. The procedural version stays in use.`);
      return [name, null];
    }
  };
  const photos = Object.fromEntries(
    await Promise.all((Object.keys(FILES) as PhotoName[]).map(load)),
  ) as Record<PhotoName, THREE.Texture | null>;

  const apply = (name: keyof MaterialLibrary & string, photo: PhotoName, options: Upgrade): void => {
    try {
      upgrade(materials[name as 'marbleWaveWall'], photos[photo], options);
    } catch (error) {
      console.warn(`Could not upgrade ${name}. The procedural version stays in use.`, error);
    }
  };
  apply('marbleWaveWall', 'marbleWave', { strength: 1.1, roughness: 0.26, polish: 0.3 });
  apply('jerusalemLimestone', 'limestone', { strength: 2.0, roughness: 0.78, polish: 0.15, cavity: 1.5 });
  apply('goldCheruvimRelief', 'goldRelief', {
    strength: 3.2, roughness: 0.24, metalness: 0.9, metal: 'all', polish: 0.35, cavity: 1.6, tint: [1.5, 1.4, 1.15],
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
