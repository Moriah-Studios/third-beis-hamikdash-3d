/**
 * Museum-Grade Anatomical Sculpted Human Figure Builder
 * shared by the lazy-loaded Playthrough World and Tanach/Gemara Story Cast.
 *
 * Built directly on top of `kohanim.ts`'s anatomical sculpting primitives
 * (`plainHead`, `plainSheet`, `plainHand`, `plainFoot`, `plainSleeve`, `Sculpt`, `MAN`):
 *  - Continuous sculpted anatomical heads with brow ridge, eye sockets, cheekbones,
 *    nose, lips, jaw, neck, sclera/pupils, and layered sculpted beards (or clean
 *    youthful/female sculpted faces for women and children).
 *  - Gravity-draped pleated garments (`plainSheet`) with real chest/shoulder/waist/hip
 *    contours, flowing woven linen/brocade folds, Bigdei Zahav (72 bells & pomegranates:
 *    36 golden bells & 36 pomegranates,
 *    woven Ephod, 12-gem Choshen, onyx Avnei Shoham, golden Tzitz), tailored Modern-Frum
 *    Yom Tov black wool suit + full-cut trousers + Borsalino hat + dangling tzitzis,
 *    royal brocade mantles & jeweled crowns, draped Tallit shawls, and modest head-veils.
 *  - Full draped cloth two-segment sleeves (`plainSleeve` profile) + 5-fingered sculpted
 *    hands (`plainHand`) + sculpted anatomical bare feet (`plainFoot`).
 *  - Geometry cached per `(dress, elder, beardShade)` inside `HumanAssetBank` and rendered
 *    with shared vertex-colored materials (`TB_NO_POINT_LIGHTS`), 0 bytes at startup.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { QualityPreset } from '../engine/scene';
import type { MaterialLibrary } from '../materials/textures';
import {
  MAN,
  Sculpt,
  place,
  plainFoot,
  plainHand,
  plainHead,
  plainSheet,
  plainSleeve,
  treadAt,
} from './kohanim';
import { GLSL_FIRE_LIGHTS, SHARED_DETAIL_MAPS, SHARED_FIRE_LIGHTS } from '../materials/shaders';
import { createSculptedHeadManager, type SculptedHeadSkin, type SculptedHeadTarget } from './sculptedHeadUpgrade';

export type DetailedDress =
  | 'kohen'
  | 'kohen_gadol_zahav'
  | 'kohen_gadol_lavan'
  | 'levi'
  | 'king_shlomo'
  | 'king_agrippas'
  | 'tanna_sage'
  | 'woman_shiloh'
  | 'woman_sheni'
  | 'woman_modern'
  | 'child_shmuel'
  | 'child_sheni'
  | 'child_modern'
  | 'civilian_mishkan'
  | 'civilian_shiloh'
  | 'civilian_rishon'
  | 'civilian_ezra'
  | 'civilian_sheni'
  | 'civilian_shlishi_frum';

export interface DetailedHumanRig {
  root: THREE.Group;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftForearm: THREE.Object3D;
  rightForearm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftShin: THREE.Object3D;
  rightShin: THREE.Object3D;
  handHold: THREE.Group;
  leftHandHold: THREE.Group;
  shoulderHold: THREE.Group;
  skeleton?: THREE.Skeleton;
}

type RGB = readonly [number, number, number];
const TAU = Math.PI * 2;
const TORSO_PIVOT_Y = 0.82; // Matches existing walk/idle animation pivot in playthroughWorld & storyStage
/** Height of the hip joints above the soles of a standing figure. Walk and idle poses keep the legs here. */
export const HIP_PIVOT_Y = TORSO_PIVOT_Y;
/** Vertical drop from hip joint to knee joint in meters (knee sits at y = 0.41 m). */
const KNEE_DROP = 0.41;
/** Bells plus pomegranates on the Me'il hem: 36 of each, alternating. */
const ME_IL_HEM_COUNT = 72;
const SEATED_TORSO_Y = 0.54; // Seated hip/torso pivot above plinth so shoulders & elbows match Shiloh throne
const SHOULDER_X = MAN.shoulder[0]; // 0.158 m
const SHOULDER_Y = MAN.shoulder[1] - TORSO_PIVOT_Y; // 0.542 m above torso pivot
const SHOULDER_Z = MAN.shoulder[2]; // -0.006 m
const HEAD_PIVOT_Y = MAN.neck - TORSO_PIVOT_Y; // 0.704 m above torso pivot
const SKULL_ABOVE_NECK = MAN.skull - MAN.neck; // 0.076 m

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const linear = (hex: number): RGB => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
const lerpRgb = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

// Authentic Temple & historical linear RGB palettes
const LINEN = linear(0xf2ede0);
const LINEN_WARM = linear(0xe4dac5);
const LEVI_CLOTH = linear(0xd8ceb5);
const TECHEILES = linear(0x142a5c);
const ARGAMAN = linear(0x6b2248);
const TOLAAS = linear(0xb02329);
const ROYAL_CRIMSON = linear(0x8a1e24);
const ROYAL_PURPLE = linear(0x4b1d52);
const INDIGO = linear(0x284369);
const OCHRE = linear(0xbc9150);
const OLIVE = linear(0x5f6544);
const SUIT_BLACK = linear(0x181b22);
const SUIT_LAPEL = linear(0x0f1218);
const SHIRT_WHITE = linear(0xf8f8f5);
const LEATHER = linear(0x52341b);
const GOLD_RGB = linear(0xe2b644);
const SKIN_MALE = linear(0xc89571);
const SKIN_LIGHT = linear(0xd6a786);
const HAIR_DARK = linear(0x2d1f15);
const HAIR_BROWN = linear(0x4d3422);
const HAIR_GREY = linear(0xd5d0c6);
const HAIR_WOMAN = linear(0x2d1d14);
const HAIR_CHESTNUT = linear(0x523421);

/**
 * Skin and hair of one man, for the people of one crowd who do not look alike. Levantine and Mediterranean: warm fair olive,
 * sun-warmed tan, golden ochre and rich bronze. Women and children take the same range, a shade lighter. `hair` is null where
 * the dress and the age fix it: elders keep their silver and women their own palette. Index 0 is the figure before there were any.
 */
interface Complexion { readonly man: RGB; readonly light: RGB; readonly hair: RGB | null }
const COMPLEXIONS: readonly Complexion[] = [
  { man: SKIN_MALE, light: SKIN_LIGHT, hair: null },
  { man: linear(0xd7a883), light: linear(0xe0b595), hair: linear(0x17110d) },
  { man: linear(0xb98262), light: linear(0xc99673), hair: linear(0x2a1a12) },
  { man: linear(0xd1a064), light: linear(0xdbb078), hair: linear(0x5a3a24) },
  { man: linear(0xa86f4c), light: linear(0xb98059), hair: linear(0x1c140f) },
  { man: linear(0xc28a64), light: linear(0xd09c7a), hair: linear(0x5e341f) },
  { man: linear(0xb88a62), light: linear(0xc89b76), hair: linear(0x6b645c) },
  { man: linear(0xead0bc), light: linear(0xf2dccb), hair: linear(0x7c5030) }, // fair Ashkenazi rosy-olive + chestnut
  { man: linear(0x986848), light: linear(0xa87654), hair: linear(0x19120e) }, // Teimani warm deep bronze
  { man: linear(0x6c4835), light: linear(0x7d5640), hair: linear(0x140f0c) }, // Ethiopian Beta Israel rich warm brown
];
/** The complexion that belongs to a seed, or 0 for a figure without one. The same seed always gives the same man. */
const complexionOf = (seed: number | undefined): number =>
  seed === undefined ? 0 : Math.floor((Math.abs(Math.sin(seed * 91.7 + 3.3) * 43758.5453) % 1) * COMPLEXIONS.length);

const WOMAN_SHENI_PALETTES: readonly { tunic: RGB; mantle: RGB; veil: RGB; trim: RGB; sash: RGB }[] = [
  { tunic: linear(0x9c4f3b), mantle: linear(0xe8dec9), veil: linear(0xefe6d4), trim: linear(0x6d2940), sash: linear(0x7c3a2b) }, // Judean terracotta & cream
  { tunic: linear(0x324c6e), mantle: linear(0xe1d5bc), veil: linear(0xe8ddc8), trim: linear(0xb58a48), sash: linear(0x263954) }, // Judean indigo & sandstone
  { tunic: linear(0xe3d8c2), mantle: linear(0x7a3a44), veil: linear(0xf0e9da), trim: linear(0x627053), sash: linear(0x6a313a) }, // Unbleached linen & wine
  { tunic: linear(0x5c6d52), mantle: linear(0xe7ddc9), veil: linear(0xeae0cc), trim: linear(0x98523c), sash: linear(0x47553e) }, // Judean sage & ivory
];

const WOMAN_MODERN_PALETTES: readonly { dress: RGB; jacket: RGB; belt: RGB; head: RGB; accent: RGB; hair: RGB }[] = [
  { dress: linear(0x1d2c4a), jacket: linear(0x16223a), belt: linear(0x121b2e), head: linear(0x5e2438), accent: linear(0xdfd3bc), hair: HAIR_WOMAN }, // Deep navy + burgundy tichel
  { dress: linear(0x622235), jacket: linear(0x4a1828), belt: linear(0x3b121f), head: linear(0x1e2b45), accent: linear(0xd8cbb4), hair: HAIR_WOMAN }, // Burgundy + navy beret
  { dress: linear(0x21473b), jacket: linear(0x19372e), belt: linear(0x132b24), head: HAIR_CHESTNUT, accent: linear(0xdfd3bc), hair: HAIR_CHESTNUT }, // Forest emerald + chestnut sheitel
  { dress: linear(0x4b2a54), jacket: linear(0x391f40), belt: linear(0x2d1833), head: linear(0xe2d6be), accent: linear(0x5e2e66), hair: HAIR_WOMAN }, // Plum + cream tichel
  { dress: linear(0xdfd3bc), jacket: linear(0x223250), belt: linear(0x1b2842), head: linear(0x5b2234), accent: linear(0xe8dec8), hair: HAIR_BROWN }, // Warm cream + navy cardigan + burgundy beret
];

const GEM_RGB: readonly RGB[] = [
  0xc8222a, 0x2e944c, 0xd8a02a,
  0x227c68, 0x224da8, 0xe2ebf2,
  0xd46b24, 0x7650a2, 0x943268,
  0x2aa89c, 0x223244, 0x569658,
].map(linear);

/** Preserve shared corners, including UV seams and vertex colours, through all garment merges. */
function normalizeGeo(g: THREE.BufferGeometry, fallbackColor?: RGB): THREE.BufferGeometry {
  const count = g.getAttribute('position').count;
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (!g.index) g.setIndex(Array.from({ length: count }, (_, i) => i));
  if (!g.getAttribute('uv')) {
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
  }
  if (!g.getAttribute('color')) {
    const col = fallbackColor ?? [1, 1, 1];
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = col[0];
      arr[i * 3 + 1] = col[1];
      arr[i * 3 + 2] = col[2];
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
  }
  if (!g.getAttribute('aSurf')) {
    g.setAttribute('aSurf', new THREE.Float32BufferAttribute(new Float32Array(count), 1));
  }
  // Remove any extra morph/skin attributes if present
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color' && name !== 'aSurf') {
      g.deleteAttribute(name);
    }
  }
  return g;
}

/**
 * Surface material classes encoded per vertex in `aSurf` (1 draw call, zero alpha blending, 100% WebGL2 + WebGPU TSL parity):
 *  0.00 = matte worsted wool / linen cloth   | 0.20 = satin-silk bekishe / royal robe
 *  0.40 = plush velvet kippah / shtreimel   | 0.60 = skin (SSS wrap + crimson-amber band)
 *  0.80 = matte hair / beard / peyos / brow | 1.00 = glossy cornea / eyes
 */
const SURF_CLOTH = 0.0;
const SURF_SILK = 0.2;
const SURF_VELVET = 0.4;
const SURF_SKIN = 0.6;
const SURF_HAIR = 0.8;
const SURF_EYE = 1.0;

function tagSurf(g: THREE.BufferGeometry, value: number): THREE.BufferGeometry {
  const count = g.getAttribute('position').count;
  const arr = new Float32Array(count);
  arr.fill(value);
  g.setAttribute('aSurf', new THREE.Float32BufferAttribute(arr, 1));
  return g;
}

function tagHeadSurf(cranium: THREE.BufferGeometry, skin: RGB, hair: RGB): void {
  const col = cranium.getAttribute('color');
  const count = cranium.getAttribute('position').count;
  const arr = new Float32Array(count);
  const skinLum = 0.299 * skin[0] + 0.587 * skin[1] + 0.114 * skin[2];
  const hairLum = 0.299 * hair[0] + 0.587 * hair[1] + 0.114 * hair[2];
  const split = hairLum < skinLum ? hairLum + (skinLum - hairLum) * 0.46 : skinLum * 0.62;
  for (let i = 0; i < count; i++) {
    const r = col.getX(i), g = col.getY(i), b = col.getZ(i);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const isDarkHair = hairLum < skinLum ? lum < split : Math.abs(r - hair[0]) + Math.abs(g - hair[1]) + Math.abs(b - hair[2]) < Math.abs(r - skin[0]) + Math.abs(g - skin[1]) + Math.abs(b - skin[2]);
    arr[i] = isDarkHair ? SURF_HAIR : SURF_SKIN;
  }
  cranium.setAttribute('aSurf', new THREE.Float32BufferAttribute(arr, 1));
}

/** Blood shows through the thin skin of the ears and over the cheekbones: a subtle warm flush on bare skin only. */
function warmCheeksAndEars(cranium: THREE.BufferGeometry): void {
  const pos = cranium.getAttribute('position');
  const col = cranium.getAttribute('color');
  const surf = cranium.getAttribute('aSurf');
  const { smoothstep } = THREE.MathUtils;
  for (let i = 0; i < pos.count; i++) {
    // The attribute is single precision, so 0.6 is not exactly SURF_SKIN.
    if (Math.abs(surf.getX(i) - SURF_SKIN) > 0.05) continue;
    const x = Math.abs(pos.getX(i));
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const cheek = z > 0.03 ? Math.exp(-(((y + 0.032) / 0.026) ** 2) - ((x - 0.044) / 0.024) ** 2) : 0;
    const ear = smoothstep(x, 0.056, 0.07) * Math.exp(-(((y + 0.012) / 0.022) ** 2) - ((z + 0.015) / 0.03) ** 2);
    const w = Math.min(1, 0.5 * cheek + 0.9 * ear);
    if (w < 0.01) continue;
    col.setXYZ(i, col.getX(i) * (1 + 0.07 * w), col.getY(i) * (1 - 0.05 * w), col.getZ(i) * (1 - 0.07 * w));
  }
  col.needsUpdate = true;
}

function tagEyeAndBeardSurf(geo: THREE.BufferGeometry, eyeOnly: boolean): void {
  const pos = geo.getAttribute('position');
  const arr = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), z = pos.getZ(i);
    if (eyeOnly || (z > 0.06 && y > -0.018)) arr[i] = SURF_EYE;
    else arr[i] = SURF_HAIR;
  }
  geo.setAttribute('aSurf', new THREE.Float32BufferAttribute(arr, 1));
}

function createRadialContactShadowTex(): THREE.Texture {
  const size = 64;
  const px = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ny = (y + 0.5) / size * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size * 2 - 1;
      const d = Math.min(1, Math.hypot(nx, ny));
      const f = 1 - d * d;
      const o = (y * size + x) * 4;
      px[o] = 16; px[o + 1] = 12; px[o + 2] = 8;
      px[o + 3] = Math.round(Math.max(0, f * f) * 255);
    }
  }
  const tex = typeof document !== 'undefined'
    ? (() => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px), size, size), 0, 0);
      return new THREE.CanvasTexture(c);
    })()
    : new THREE.DataTexture(px, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normed = parts.map((p) => normalizeGeo(p));
  const merged = mergeGeometries(normed, false);
  for (const p of normed) p.dispose();
  return merged;
}

/** Paint woven vertical + horizontal cloth texture shading directly into vertex colors. */
function addClothWeave(g: THREE.BufferGeometry, strength = 0.045): THREE.BufferGeometry {
  const pos = g.getAttribute('position');
  const col = g.getAttribute('color');
  if (!pos || !col) return g;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(x, z);
    const weave = 1 + strength * (Math.sin(ang * 14 + y * 5) * 0.6 + Math.sin(y * 38) * 0.4);
    col.setXYZ(i, col.getX(i) * weave, col.getY(i) * weave, col.getZ(i) * weave);
  }
  col.needsUpdate = true;
  return g;
}

/** Avnet multi-colored woven priestly sash band (Shemos 39:29). */
function avnetColor(y: number, theta: number): RGB {
  const band = Math.floor((y - 0.98) * 32 + Math.sin(theta * 5) * 0.5);
  const idx = ((band % 4) + 4) % 4;
  return [LINEN, TECHEILES, ARGAMAN, TOLAAS][idx]!;
}

/** Remove male cheek/lip beard stubble from `plainHead`'s cranium for women & young children. */
function cleanBeardlessFace(cranium: THREE.BufferGeometry, skin: RGB, hair: RGB): void {
  const pos = cranium.getAttribute('position');
  const col = cranium.getAttribute('color');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const phi = Math.abs(Math.atan2(x, z));
    // Keep soft brow & back scalp hair; restore warm clean skin on cheeks, chin & upper lip
    const isFrontLower = phi < 1.35 && y < 0.008;
    if (isFrontLower) {
      const mouth = z > 0.04 ? Math.exp(-(((y + 0.067) / 0.006) ** 2)) * Math.exp(-((x / 0.021) ** 2)) : 0;
      const cheekWarmth = z > 0.03 ? Math.exp(-(((y + 0.025) / 0.028) ** 2)) * Math.exp(-(((Math.abs(x) - 0.042) / 0.024) ** 2)) * 0.14 : 0;
      const shadeFactor = 0.86 + 0.14 * THREE.MathUtils.clamp((z + 0.05) / 0.16, 0, 1);
      const r = skin[0] * shadeFactor * (1 + cheekWarmth * 0.45) * THREE.MathUtils.lerp(1, 0.88, mouth);
      const g = skin[1] * shadeFactor * THREE.MathUtils.lerp(1, 0.58, mouth);
      const b = skin[2] * shadeFactor * THREE.MathUtils.lerp(1, 0.58, mouth);
      col.setXYZ(i, r, g, b);
    } else if (phi >= 1.25 && y > -0.02) {
      // Soft hair framing the back & sides
      col.setXYZ(i, hair[0] * 0.92, hair[1] * 0.92, hair[2] * 0.92);
    }
  }
  col.needsUpdate = true;
}

export type ModernStyle =
  | 'chassidish'
  | 'chabad'
  | 'brisk'
  | 'flat_hat'
  | 'chazon_ish'
  | 'yerushalmi'
  | 'sefardi'
  | 'sefardi_chacham'
  | 'bukharian'
  | 'teimani'
  | 'ethiopian'
  | 'dati_leumi'
  | 'modox';

export const MODERN_STYLES: readonly ModernStyle[] = [
  'chabad',
  'brisk',
  'flat_hat',
  'chassidish',
  'yerushalmi',
  'chazon_ish',
  'sefardi',
  'sefardi_chacham',
  'bukharian',
  'teimani',
  'ethiopian',
  'dati_leumi',
  'modox',
];
let modernStyleCounter = 0;

/** Build a classic contoured black felt Borsalino hat geometry (centered in skull space). */
function buildBorsalinoGeo(): THREE.BufferGeometry {
  const brim = new THREE.LatheGeometry(
    [
      [0.172, 0.042], [0.150, 0.036], [0.104, 0.045],
      [0.099, 0.142], [0.074, 0.164], [0.032, 0.156], [0.0, 0.150],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    22,
  );
  brim.scale(0.96, 1, 1.12);
  const band = new THREE.CylinderGeometry(0.102, 0.105, 0.026, 20);
  band.scale(0.96, 1, 1.12);
  band.translate(0, 0.062, 0);
  return mergeParts([
    normalizeGeo(brim, SUIT_BLACK),
    normalizeGeo(band, SUIT_LAPEL),
  ]);
}

/** Build a Yeshivish / Litvish Homburg (Flat Hat): crisp stiff curled flat brim & flatter cylindrical crown (no front pinch). */
function buildHomburgGeo(): THREE.BufferGeometry {
  const hat = new THREE.LatheGeometry(
    [
      [0.168, 0.056], [0.160, 0.045], [0.105, 0.045],
      [0.104, 0.136], [0.092, 0.144], [0.042, 0.140], [0.0, 0.137],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    24,
  );
  hat.scale(0.96, 1, 1.09);
  const band = new THREE.CylinderGeometry(0.106, 0.107, 0.028, 22);
  band.scale(0.96, 1, 1.09);
  band.translate(0, 0.062, 0);
  const brimPiping = new THREE.TorusGeometry(0.163, 0.0055, 6, 24);
  brimPiping.rotateX(Math.PI / 2);
  brimPiping.scale(0.96, 1, 1.09);
  brimPiping.translate(0, 0.055, 0);
  return mergeParts([
    normalizeGeo(hat, SUIT_BLACK),
    normalizeGeo(band, SUIT_LAPEL),
    normalizeGeo(brimPiping, SUIT_LAPEL),
  ]);
}

/** Build a classic Brisker / Litvish wide upturned-brim black scholarly hat (unpinched full rounded crown). */
function buildUpHatGeo(): THREE.BufferGeometry {
  const hat = new THREE.LatheGeometry(
    [
      [0.184, 0.072], [0.156, 0.052], [0.105, 0.046],
      [0.102, 0.146], [0.082, 0.166], [0.036, 0.162], [0.0, 0.159],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    24,
  );
  hat.scale(0.97, 1, 1.10);
  const band = new THREE.CylinderGeometry(0.105, 0.107, 0.028, 22);
  band.scale(0.97, 1, 1.10);
  band.translate(0, 0.064, 0);
  return mergeParts([
    normalizeGeo(hat, SUIT_BLACK),
    normalizeGeo(band, SUIT_LAPEL),
  ]);
}

/** Build a plush Chassidish fur shtreimel (wide sable/dark fur ring + velvet crown + subtle side peyos). */
function buildShtreimelGeo(hair: RGB): THREE.BufferGeometry {
  const furBase: RGB = [0.052, 0.032, 0.018];
  const furHighlight: RGB = [0.095, 0.060, 0.034];
  const crown = new THREE.LatheGeometry(
    [
      [0.100, 0.042], [0.158, 0.056], [0.172, 0.095], [0.168, 0.145],
      [0.142, 0.174], [0.102, 0.176], [0.064, 0.168], [0.0, 0.165],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    24,
  );
  crown.scale(1.02, 1, 1.06);
  const parts: THREE.BufferGeometry[] = [normalizeGeo(crown, furBase)];
  // Plush fur outer collar texture ring
  const ring = new THREE.TorusGeometry(0.144, 0.034, 8, 20);
  ring.rotateX(Math.PI / 2);
  ring.translate(0, 0.108, 0);
  parts.push(normalizeGeo(ring, furHighlight));
  // Subtle curled side peyos framing temples
  for (const s of [-1, 1]) {
    const peyah = new THREE.CylinderGeometry(0.011, 0.008, 0.12, 7);
    peyah.rotateZ(s * 0.08);
    peyah.translate(s * 0.092, -0.028, 0.022);
    parts.push(normalizeGeo(peyah, hair));
  }
  return mergeParts(parts);
}

/** Build a tall cylindrical Polish/Gerer Chassidish dark fur spodik + subtle side peyos. */
function buildSpodikGeo(hair: RGB): THREE.BufferGeometry {
  const furDark: RGB = [0.030, 0.020, 0.015];
  const furPlush: RGB = [0.054, 0.036, 0.025];
  const velvetTop: RGB = [0.014, 0.014, 0.018];
  const body = new THREE.LatheGeometry(
    [
      [0.098, 0.042], [0.126, 0.058], [0.132, 0.125], [0.134, 0.195],
      [0.128, 0.244], [0.106, 0.256], [0.0, 0.258],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    22,
  );
  body.scale(0.98, 1, 1.04);
  const plushBand = new THREE.CylinderGeometry(0.136, 0.132, 0.155, 20);
  plushBand.scale(0.98, 1, 1.04);
  plushBand.translate(0, 0.148, 0);
  const cap = new THREE.CylinderGeometry(0.092, 0.102, 0.016, 18);
  cap.scale(0.98, 1, 1.04);
  cap.translate(0, 0.256, 0);
  const parts: THREE.BufferGeometry[] = [
    normalizeGeo(body, furDark),
    normalizeGeo(plushBand, furPlush),
    normalizeGeo(cap, velvetTop),
  ];
  for (const s of [-1, 1]) {
    const peyah = new THREE.CylinderGeometry(0.010, 0.008, 0.115, 7);
    peyah.rotateZ(s * 0.08);
    peyah.translate(s * 0.092, -0.028, 0.022);
    parts.push(normalizeGeo(peyah, hair));
  }
  return mergeParts(parts);
}

/** Build a modern kippah: Sefardi velvet, Dati Leumi serugah, ModOx suede, Chazon Ish black cloth, Bukharian pillbox, Teimani embroidered, or Ethiopian white ceremonial cap. */
function buildKippahGeo(kind: 'sefardi' | 'dati_leumi' | 'modox' | 'chazon_ish' | 'bukharian' | 'teimani' | 'ethiopian'): THREE.BufferGeometry {
  const baseRgb: RGB = kind === 'dati_leumi'
    ? [0.08, 0.22, 0.56]
    : kind === 'chazon_ish'
      ? [0.016, 0.016, 0.020]
      : kind === 'sefardi'
        ? [0.025, 0.026, 0.042]
        : kind === 'bukharian'
          ? [0.10, 0.22, 0.50]
          : kind === 'teimani'
            ? [0.12, 0.14, 0.22]
            : kind === 'ethiopian'
              ? [0.92, 0.90, 0.85]
              : [0.06, 0.08, 0.14];
  const rimRgb: RGB = kind === 'dati_leumi'
    ? [0.88, 0.88, 0.86]
    : kind === 'chazon_ish'
      ? [0.022, 0.022, 0.028]
      : kind === 'sefardi' || kind === 'bukharian'
        ? [0.76, 0.58, 0.22]
        : kind === 'teimani'
          ? [0.68, 0.52, 0.26]
          : kind === 'ethiopian'
            ? [0.62, 0.16, 0.16]
            : [0.10, 0.13, 0.21];
  if (kind === 'bukharian') {
    const cap = new THREE.CylinderGeometry(0.090, 0.099, 0.066, 20);
    cap.translate(0, 0.082, -0.008);
    const band = new THREE.TorusGeometry(0.096, 0.010, 6, 22);
    band.rotateX(Math.PI / 2);
    band.translate(0, 0.056, -0.008);
    return mergeParts([normalizeGeo(cap, baseRgb), normalizeGeo(band, rimRgb)]);
  }
  const coverAngle = kind === 'chazon_ish' || kind === 'ethiopian' || kind === 'teimani' ? Math.PI * 0.50 : Math.PI * 0.45;
  const dome = new THREE.SphereGeometry(0.097, 16, 10, 0, TAU, 0, coverAngle);
  dome.translate(0, kind === 'chazon_ish' ? 0.032 : 0.036, -0.014);
  const rim = new THREE.TorusGeometry(kind === 'chazon_ish' ? 0.094 : 0.091, 0.0065, 6, 18);
  rim.rotateX(Math.PI / 2 + 0.16);
  rim.translate(0, kind === 'chazon_ish' ? 0.042 : 0.048, -0.018);
  return mergeParts([normalizeGeo(dome, baseRgb), normalizeGeo(rim, rimRgb)]);
}

/** Build an 8-spire royal golden crown with crimson velvet cap and faceted jewels. */
function buildRoyalCrownGeo(): { clothGeo: THREE.BufferGeometry; goldGeo: THREE.BufferGeometry } {
  const cap = new THREE.LatheGeometry(
    [
      [0.095, 0.038], [0.102, 0.095], [0.088, 0.145], [0.048, 0.172], [0.0, 0.178],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    18,
  );
  const goldParts: THREE.BufferGeometry[] = [];
  const band = new THREE.CylinderGeometry(0.105, 0.102, 0.056, 20);
  band.translate(0, 0.074, 0);
  goldParts.push(normalizeGeo(band, GOLD_RGB));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const spire = new THREE.ConeGeometry(0.022, 0.066, 6);
    spire.translate(Math.sin(a) * 0.101, 0.132, Math.cos(a) * 0.101);
    goldParts.push(normalizeGeo(spire, GOLD_RGB));
  }
  const gemParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const gem = new THREE.OctahedronGeometry(0.015, 0);
    gem.translate(Math.sin(a) * 0.109, 0.074, Math.cos(a) * 0.109);
    gemParts.push(normalizeGeo(gem, i % 2 === 0 ? GEM_RGB[0]! : GEM_RGB[4]!));
  }
  return {
    clothGeo: mergeParts([normalizeGeo(cap, ROYAL_CRIMSON), ...gemParts]),
    goldGeo: mergeParts(goldParts),
  };
}

/** Build a modest draped head-veil flowing smoothly over the crown & back of the neck. */
function buildHeadVeilGeo(veilColor: RGB, trimColor: RGB): THREE.BufferGeometry {
  const s = new Sculpt();
  // Soft flowing veil draped over the head and falling to shoulder blades
  s.grid(10, 18, (i, j, o) => {
    const u = i / 10; // 0 = crown top, 1 = shoulder drape
    const ang = THREE.MathUtils.lerp(-Math.PI * 0.72, Math.PI * 0.72, j / 18) + Math.PI; // centered behind head (-Z), framing cheeks
    const r = u < 0.25
      ? THREE.MathUtils.lerp(0.015, 0.112, u / 0.25)
      : THREE.MathUtils.lerp(0.112, 0.165, (u - 0.25) / 0.75) * (1 + 0.06 * Math.sin(j * 2.2) * u);
    const y = THREE.MathUtils.lerp(0.132, -0.22, u ** 1.15);
    const zShift = -0.014 - u * 0.028;
    o.x = Math.sin(ang) * r;
    o.y = y;
    o.z = Math.cos(ang) * r + zShift;
    const edge = u > 0.88 || j === 0 || j === 18;
    const c = edge ? trimColor : shade(veilColor, 0.88 + 0.12 * Math.sin(j * 1.9 + u * 3));
    o.r = c[0]; o.g = c[1]; o.b = c[2];
  });
  // Forehead linen band
  const band = new THREE.TorusGeometry(0.098, 0.015, 6, 18);
  band.rotateX(Math.PI / 2 - 0.12);
  band.translate(0, 0.062, -0.006);
  return mergeParts([s.build(), normalizeGeo(band, trimColor)]);
}

/** Build a contemporary wrapped headscarf / tichel covering the crown and gathered into a soft rear bun. */
function buildModernTichelGeo(scarfColor: RGB, bandColor: RGB): THREE.BufferGeometry {
  const crown = new THREE.SphereGeometry(0.104, 18, 12, 0, TAU, 0, Math.PI * 0.62);
  crown.scale(0.98, 1.04, 1.06);
  crown.translate(0, 0.022, -0.014);
  const bun = new THREE.SphereGeometry(0.068, 14, 10);
  bun.scale(1.05, 0.94, 0.92);
  bun.translate(0, 0.028, -0.105);
  const band = new THREE.TorusGeometry(0.098, 0.015, 6, 18);
  band.rotateX(Math.PI / 2 - 0.16);
  band.translate(0, 0.056, -0.008);
  const knot = new THREE.TorusGeometry(0.058, 0.013, 6, 14);
  knot.translate(0, 0.026, -0.092);
  return mergeParts([
    normalizeGeo(crown, scarfColor),
    normalizeGeo(bun, shade(scarfColor, 0.9)),
    normalizeGeo(band, bandColor),
    normalizeGeo(knot, shade(bandColor, 0.92)),
  ]);
}

/** Build sculpted modest shoulder-length hair / sheitel framing cheeks and shoulders (clean face in front). */
function buildModernSheitelGeo(hairColor: RGB): THREE.BufferGeometry {
  const s = new Sculpt();
  s.grid(10, 18, (i, j, o) => {
    const u = i / 10; // 0 = crown top, 1 = shoulder-length ends
    const ang = THREE.MathUtils.lerp(-Math.PI * 0.70, Math.PI * 0.70, j / 18) + Math.PI;
    const wave = 1 + 0.045 * Math.sin(j * 2.4 + u * 4) * u;
    const r = u < 0.28
      ? THREE.MathUtils.lerp(0.014, 0.106, u / 0.28)
      : THREE.MathUtils.lerp(0.106, 0.132, (u - 0.28) / 0.72) * wave;
    const y = THREE.MathUtils.lerp(0.122, -0.165, u ** 1.12);
    const zShift = -0.012 - u * 0.022;
    o.x = Math.sin(ang) * r;
    o.y = y;
    o.z = Math.cos(ang) * r + zShift;
    const c = shade(hairColor, 0.84 + 0.16 * Math.sin(j * 2.1 + u * 3));
    o.r = c[0]; o.g = c[1]; o.b = c[2];
  });
  const topCap = new THREE.SphereGeometry(0.102, 16, 10, 0, TAU, 0, Math.PI * 0.48);
  topCap.scale(0.98, 1.0, 1.05);
  topCap.translate(0, 0.024, -0.008);
  return mergeParts([s.build(), normalizeGeo(topCap, shade(hairColor, 0.96))]);
}

/** Build an elegant modest contemporary pillbox/beret hat perched over sculpted hair. */
function buildModernBeretGeo(hatColor: RGB, trimColor: RGB, hairColor: RGB): THREE.BufferGeometry {
  const hairBack = new Sculpt();
  hairBack.grid(7, 16, (i, j, o) => {
    const u = i / 7;
    const ang = THREE.MathUtils.lerp(-Math.PI * 0.66, Math.PI * 0.66, j / 16) + Math.PI;
    const r = THREE.MathUtils.lerp(0.102, 0.118, u);
    o.x = Math.sin(ang) * r;
    o.y = THREE.MathUtils.lerp(0.065, -0.125, u);
    o.z = Math.cos(ang) * r - 0.016 - u * 0.014;
    const c = shade(hairColor, 0.85 + 0.12 * (1 - u));
    o.r = c[0]; o.g = c[1]; o.b = c[2];
  });
  const beret = new THREE.LatheGeometry(
    [
      [0.098, 0.048], [0.126, 0.072], [0.122, 0.108], [0.092, 0.132], [0.044, 0.140], [0.0, 0.142],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    20,
  );
  beret.scale(1.02, 1, 1.08);
  beret.rotateX(-0.14);
  beret.translate(0, 0.006, -0.012);
  const band = new THREE.TorusGeometry(0.102, 0.009, 6, 18);
  band.rotateX(Math.PI / 2 - 0.14);
  band.translate(0, 0.058, -0.012);
  return mergeParts([
    hairBack.build(),
    normalizeGeo(beret, hatColor),
    normalizeGeo(band, trimColor),
  ]);
}

/** Build a sculpted draped sleeve segment (upper or forearm) using `plainSleeve(t)` radius profile. */
function buildDrapedSleeveGeo(
  color: RGB,
  isUpper: boolean,
  cuffColor?: RGB,
  slimSuit = false,
): THREE.BufferGeometry {
  const s = new Sculpt();
  const len = isUpper ? MAN.upperArm : MAN.foreArm;
  const rings = 9;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= rings; i++) {
    const f = i / rings;
    pts.push(v3(0, (isUpper ? 0.008 : 0.018) - f * (len + (isUpper ? 0.012 : 0.022)), 0));
  }
  if (!isUpper) {
    // Folded thick cuff lip tucked cleanly back inside the forearm sleeve.
    const yEnd = pts[pts.length - 1]!.y;
    pts.push(v3(0, yEnd - 0.002, 0), v3(0, yEnd + 0.014, 0));
  }
  const scaleW = slimSuit ? 0.86 : 1.04;
  s.domeRows = 3;
  s.tube(
    pts,
    (t, a) => {
      const fullT = isUpper ? t * 0.52 : 0.52 + Math.min(t, 0.90) * 0.48;
      // Taper upper-sleeve root inward into the torso shoulder slope (no proud ball-joint cap).
      const rootTaper = isUpper ? THREE.MathUtils.lerp(0.64, 1.0, THREE.MathUtils.smoothstep(t, 0, 0.24)) : 1.0;
      const cuffTuck = !isUpper && t > 0.91 ? THREE.MathUtils.lerp(1.0, 0.62, THREE.MathUtils.smoothstep(t, 0.91, 1.0)) : 1.0;
      const baseR = plainSleeve(fullT) * scaleW * rootTaper * cuffTuck;
      const fold = 1 + 0.065 * Math.sin(a * 3 + t * 12) * Math.sin(Math.min(t, 0.9) * Math.PI);
      return baseR * fold;
    },
    12,
    {
      domeStart: !isUpper,
      domeEnd: !isUpper,
      color: (t, a) => {
        if (!isUpper && t > 0.93) return shade(cuffColor ?? color, THREE.MathUtils.lerp(0.84, 0.34, THREE.MathUtils.smoothstep(t, 0.93, 1.0)));
        if (!isUpper && cuffColor && t > 0.85) return shade(cuffColor, t < 0.875 ? 0.86 : 1.0);
        const cuffSeam = !isUpper && !cuffColor ? (t > 0.86 && t < 0.89 ? -0.10 : t >= 0.89 ? 0.04 : 0) : 0;
        const k = 0.88 + 0.12 * Math.sin(a * 2 + t * 14) - (isUpper ? 0 : 0.08 * THREE.MathUtils.smoothstep(t, 0.88, 0.93)) + cuffSeam;
        return shade(color, k);
      },
    },
  );
  return s.build();
}

/** Build full-cut draped trousers leg geometry (so Modern-Frum figures never have stick legs!). */
function buildTrouserLegGeo(color: RGB): THREE.BufferGeometry {
  const s = new Sculpt();
  const pts = Array.from({ length: 10 }, (_, i) => v3(0, 0.04 - (i / 9) * 0.78, 0));
  s.domeRows = 2;
  s.tube(
    pts,
    (t, a) => {
      const baseR = THREE.MathUtils.lerp(0.112, 0.084, t ** 0.75);
      const crease = 1 + 0.05 * Math.cos(a * 2) * Math.sin(t * Math.PI);
      return baseR * crease;
    },
    12,
    {
      domeStart: true,
      color: (t, a) => shade(color, 0.88 + 0.10 * Math.cos(a * 2 + t * 4) - 0.12 * t),
    },
  );
  return s.build();
}

interface SeatedStation {
  u: number;
  py: number;
  pz: number;
  pitch: number;
  rx: number;
  rFront: number;
  rBack: number;
}

const SEATED_STATIONS: readonly SeatedStation[] = [
  { u: 0.00, py: 0.600, pz: 0.000, pitch: 0.00, rx: 0.196, rFront: 0.142, rBack: 0.146 },
  { u: 0.16, py: 0.592, pz: 0.065, pitch: 0.72, rx: 0.214, rFront: 0.118, rBack: 0.076 },
  { u: 0.32, py: 0.592, pz: 0.250, pitch: 1.48, rx: 0.218, rFront: 0.092, rBack: 0.066 },
  { u: 0.48, py: 0.582, pz: 0.420, pitch: 1.38, rx: 0.215, rFront: 0.084, rBack: 0.056 },
  { u: 0.58, py: 0.542, pz: 0.506, pitch: 0.68, rx: 0.212, rFront: 0.082, rBack: 0.048 },
  { u: 0.70, py: 0.425, pz: 0.516, pitch: 0.06, rx: 0.216, rFront: 0.072, rBack: 0.048 },
  { u: 0.80, py: 0.310, pz: 0.495, pitch: 0.00, rx: 0.222, rFront: 0.078, rBack: 0.090 },
  { u: 1.00, py: 0.078, pz: 0.486, pitch: 0.00, rx: 0.232, rFront: 0.082, rBack: 0.084 },
];

function sampleSeatedStation(u: number): SeatedStation {
  const uc = THREE.MathUtils.clamp(u, 0, 1);
  let i = 0;
  while (i + 1 < SEATED_STATIONS.length - 1 && uc > SEATED_STATIONS[i + 1]!.u) i++;
  const a = SEATED_STATIONS[i]!;
  const b = SEATED_STATIONS[i + 1]!;
  const raw = (uc - a.u) / Math.max(1e-5, b.u - a.u);
  const t = raw * raw * (3 - 2 * raw);
  return {
    u: uc,
    py: THREE.MathUtils.lerp(a.py, b.py, t),
    pz: THREE.MathUtils.lerp(a.pz, b.pz, t),
    pitch: THREE.MathUtils.lerp(a.pitch, b.pitch, t),
    rx: THREE.MathUtils.lerp(a.rx, b.rx, t),
    rFront: THREE.MathUtils.lerp(a.rFront, b.rFront, t),
    rBack: THREE.MathUtils.lerp(a.rBack, b.rBack, t),
  };
}

function seatedSurfacePoint(
  u: number,
  theta: number,
  outOffset: number,
): { x: number; y: number; z: number; valley: number; pleat: number } {
  const st = sampleSeatedStation(u);
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const sp = Math.sin(st.pitch);
  const cp = Math.cos(st.pitch);
  const legMask = THREE.MathUtils.smoothstep(u, 0.16, 0.34) * (1 - 0.35 * THREE.MathUtils.smoothstep(u, 0.72, 1.0));
  const valley = c > 0 ? Math.exp(-((theta / 0.25) ** 2)) * legMask : 0;
  const kneeMound = c > 0 ? 0.008 * Math.exp(-(((Math.abs(theta) - 0.50) / 0.28) ** 2)) * legMask : 0;
  const pleat = Math.sin(theta * 14 + u * 5) * THREE.MathUtils.smoothstep(u, 0.45, 0.96);
  const rRadial = (c > 0 ? st.rFront - 0.024 * valley + kneeMound : st.rBack) + outOffset + 0.0045 * pleat;
  const x = Math.sign(s) * (Math.abs(s) ** 0.88) * (st.rx + outOffset + 0.0045 * pleat);
  const radialF = Math.sign(c) * (Math.abs(c) ** 0.88) * rRadial;
  const y = st.py + sp * radialF;
  const z = st.pz + cp * radialF;
  return { x, y, z, valley, pleat };
}

/** Build sculpted anatomical seated lower robe in root-space, translated into torso-local space. */
function buildSeatedLowerRobeGeo(
  baseRgb: RGB,
  dress: DetailedDress,
): THREE.BufferGeometry {
  const s = new Sculpt();
  const rows = 20;
  const cols = 34;
  const isLevi = dress === 'levi';
  const isWoman = dress === 'woman_shiloh' || dress === 'woman_sheni' || dress === 'woman_modern';
  s.grid(rows, cols, (i, j, o) => {
    const u = i / rows;
    const theta = THREE.MathUtils.lerp(-Math.PI, Math.PI, j / cols);
    const pt = seatedSurfacePoint(u, theta, 0);
    o.x = pt.x;
    o.y = pt.y;
    o.z = pt.z;
    o.u = (theta / TAU) * 4;
    o.v = u * 2.2;
    let rgb = baseRgb;
    if (isLevi && ((u > 0.88 && u < 0.915) || (u > 0.945 && u < 0.97))) rgb = TECHEILES;
    else if (isWoman && u > 0.90 && u < 0.96) rgb = GOLD_RGB;
    else if (dress === 'civilian_sheni' && Math.abs(Math.abs(theta) - 0.34) < 0.08) rgb = ARGAMAN;
    const frontLight = 0.72 + 0.28 * (0.5 + 0.5 * Math.cos(theta));
    const foldShade = 1 - 0.16 * pt.valley + 0.06 * pt.pleat;
    const k = frontLight * foldShade;
    const col = shade(rgb, k);
    o.r = col[0];
    o.g = col[1] * THREE.MathUtils.lerp(0.975, 1, Math.min(1, k));
    o.b = col[2] * THREE.MathUtils.lerp(0.93, 1, Math.min(1, k));
  }, { closed: true });
  const geo = addClothWeave(s.build(), 0.04);
  geo.translate(0, -SEATED_TORSO_Y, 0);
  return geo;
}

/** Build seated Tekheles Me'il lap & knee apron plus 28 bells & pomegranates along the curved knee-hem. */
function buildSeatedMeilApronGeo(): { clothGeo: THREE.BufferGeometry; goldGeo: THREE.BufferGeometry } {
  const s = new Sculpt();
  const rows = 15;
  const cols = 26;
  const U_END = 0.77; // y_root ≈ 0.34 m just past the knees
  const THETA_MAX = Math.PI * 0.56;
  s.grid(rows, cols, (i, j, o) => {
    const f = i / rows;
    const u = THREE.MathUtils.lerp(0.02, U_END, f);
    const theta = THREE.MathUtils.lerp(-THETA_MAX, THETA_MAX, j / cols);
    const pt = seatedSurfacePoint(u, theta, 0.020);
    o.x = pt.x;
    o.y = pt.y;
    o.z = Math.max(pt.z, u > 0.55 ? 0.468 : pt.z);
    o.u = (theta / TAU) * 4;
    o.v = u * 2;
    const isHem = f > 0.91;
    const base = isHem ? shade(TECHEILES, 0.72) : TECHEILES;
    const frontLight = 0.78 + 0.22 * (0.5 + 0.5 * Math.cos(theta));
    const k = frontLight * (1 - 0.14 * pt.valley + 0.05 * pt.pleat);
    const col = shade(base, k);
    o.r = col[0];
    o.g = col[1];
    o.b = col[2];
  }, { outward: v3(0, 0.5, 1) });

  const pomSculpt = new Sculpt();
  const bellSculpt = new Sculpt();
  // The front 54% of the hem is in view: that share of 36 bells and 36 pomegranates, in step with the standing Me'il.
  const hemCount = 2 * Math.round((ME_IL_HEM_COUNT * (THETA_MAX * 0.96) / Math.PI) / 2);
  for (let i = 0; i < hemCount; i++) {
    const theta = THREE.MathUtils.lerp(-THETA_MAX * 0.96, THETA_MAX * 0.96, i / (hemCount - 1));
    const pt = seatedSurfacePoint(U_END, theta, 0.022);
    const zPos = Math.max(0.470, pt.z);
    const m = place(pt.x, pt.y - 0.012, zPos, 0.0092, 0.0135, 0.0092);
    if (i % 2 === 0) bellSculpt.blob(m, 6, GOLD_RGB);
    else pomSculpt.blob(m, 6, [TOLAAS, ARGAMAN, TECHEILES][Math.floor(i / 2) % 3]!);
  }

  const clothGeo = mergeParts([addClothWeave(s.build(), 0.038), pomSculpt.build()]);
  clothGeo.translate(0, -SEATED_TORSO_Y, 0);
  const goldGeo = bellSculpt.build();
  goldGeo.translate(0, -SEATED_TORSO_Y, 0);
  return { clothGeo, goldGeo };
}

const HUMAN_BOUNDS_BOX = new THREE.Box3(
  new THREE.Vector3(-0.65, -0.05, -0.65),
  new THREE.Vector3(0.65, 2.05, 0.65),
);
const HUMAN_BOUNDS_SPHERE = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35);
/** Rest-pose model-space joint positions matching `buildDetailedHuman`'s 11-bone hierarchy (indices 0..8 preserved). */
function restBonePositions(seated: boolean): readonly (readonly [number, number, number])[] {
  const torsoY = seated ? SEATED_TORSO_Y : TORSO_PIVOT_Y;
  const shoulderX = SHOULDER_X - 0.018;
  const legX = seated ? 0.115 : 0.098;
  const kneeY = TORSO_PIVOT_Y - KNEE_DROP;
  return [
    [0, 0, 0],
    [0, torsoY, 0],
    [0, torsoY + HEAD_PIVOT_Y, 0],
    [shoulderX, torsoY + SHOULDER_Y, SHOULDER_Z],
    [shoulderX, torsoY + SHOULDER_Y - MAN.upperArm, SHOULDER_Z],
    [-shoulderX, torsoY + SHOULDER_Y, SHOULDER_Z],
    [-shoulderX, torsoY + SHOULDER_Y - MAN.upperArm, SHOULDER_Z],
    [legX, TORSO_PIVOT_Y, 0],
    [-legX, TORSO_PIVOT_Y, 0],
    [legX, kneeY, 0],
    [-legX, kneeY, 0],
  ];
}
const STANDING_REST_POS = restBonePositions(false);
const SEATED_REST_POS = restBonePositions(true);
const STANDING_BIND_INVERSES: readonly THREE.Matrix4[] = STANDING_REST_POS.map(
  ([x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z),
);
const SEATED_BIND_INVERSES: readonly THREE.Matrix4[] = SEATED_REST_POS.map(
  ([x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z),
);

/** Shared time uniform driving cloth hem breeze & staggered blinking on DetailedHumanRig materials. */
export const SHARED_HUMAN_TIME = { value: 0 };

/**
 * Merge bone-local part geometries into unified rest-pose model space with proper dual-bone weights
 * across shoulder, elbow & neck seams (paired with `STANDING_BIND_INVERSES` / `SEATED_BIND_INVERSES`).
 */
function mergeSkinnedParts(
  parts: readonly { geo: THREE.BufferGeometry; bone: number }[],
  seated: boolean,
  smooth = true,
): THREE.BufferGeometry {
  const restPos = seated ? SEATED_REST_POS : STANDING_REST_POS;
  const prepared: THREE.BufferGeometry[] = [];
  for (const { geo, bone } of parts) {
    const g = normalizeGeo(geo);
    const pos = g.getAttribute('position');
    const count = pos.count;
    const indices = new Uint16Array(count * 4);
    const weights = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const y = pos.getY(i);
      const b0 = bone;
      let b1 = bone;
      let w1 = 0;
      if (smooth) {
        if (bone === 2 && y < 0.035) {
          // Neck seam blends smoothly between head (2) and torso (1).
          b1 = 1;
          w1 = THREE.MathUtils.clamp((0.035 - y) / 0.075, 0, 0.48);
        } else if (bone === 3 || bone === 5) {
          if (y > -0.065) {
            // Shoulder root blends smoothly into torso (1).
            b1 = 1;
            w1 = THREE.MathUtils.clamp((y + 0.065) / 0.075, 0, 0.42);
          } else if (y < -MAN.upperArm + 0.045) {
            // Lower upper-arm blends smoothly into forearm (4/6).
            b1 = bone + 1;
            w1 = THREE.MathUtils.clamp((-MAN.upperArm + 0.045 - y) / 0.065, 0, 0.36);
          }
        } else if ((bone === 4 || bone === 6) && y > -0.045) {
          // Forearm elbow seam blends smoothly back into upper arm (3/5).
          b1 = bone - 1;
          w1 = THREE.MathUtils.clamp((y + 0.045) / 0.065, 0, 0.38);
        } else if (!seated && (bone === 7 || bone === 8)) {
          // Trouser leg bends smoothly across the knee joint (y = -KNEE_DROP) into leftShin (9) / rightShin (10).
          b1 = bone + 2;
          w1 = THREE.MathUtils.clamp((-KNEE_DROP + 0.055 - y) / 0.11, 0, 1);
        }
      }
      indices[i * 4] = b0;
      indices[i * 4 + 1] = b1;
      weights[i * 4] = 1 - w1;
      weights[i * 4 + 1] = w1;
    }
    const [rx, ry, rz] = restPos[bone]!;
    g.translate(rx, ry, rz);
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    prepared.push(g);
  }
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  merged.boundingBox = HUMAN_BOUNDS_BOX.clone();
  merged.boundingSphere = HUMAN_BOUNDS_SPHERE.clone();
  return merged;
}

/**
 * Apply subtle breathing lift, idle head micro-motion, and conversational speaking cadence
 * to a DetailedHumanRig (safe additive micro-life over standing, seated, or walking poses).
 */
export function updateDetailedHumanMicroLife(
  rig: Pick<DetailedHumanRig, 'torso' | 'head' | 'leftArm' | 'rightArm'>,
  elapsed: number,
  seed: number,
  speaking = 0,
): void {
  const breathHz = 0.24 + 0.05 * Math.sin(seed * 2.13);
  const breath = Math.sin(elapsed * breathHz * TAU + seed);
  rig.torso.position.y += breath * 0.008;
  rig.head.rotation.x += Math.sin(elapsed * 0.72 + seed * 1.9) * 0.014 - breath * 0.012;
  rig.head.rotation.y += Math.sin(elapsed * 0.41 + seed * 3.1) * 0.025;
  if (speaking > 0.01) {
    const k = THREE.MathUtils.clamp(speaking, 0, 1);
    rig.head.rotation.x += Math.sin(elapsed * 4.4 + seed) * 0.045 * k;
    rig.head.rotation.z += Math.sin(elapsed * 2.8 + seed * 0.7) * 0.028 * k;
    rig.rightArm.rotation.x -= (0.14 + 0.08 * Math.sin(elapsed * 3.2 + seed)) * k;
  }
  const headTarget = sculptedHeadTargets.get(rig.head);
  if (headTarget) headTarget.isSpeaker = speaking > 0.01;
  sharedHumanBank?.updateSculptedHeads(elapsed);
}

export interface DetailedWalkOpts {
  bowAmount?: number;
  greetAmount?: number;
  grade?: number;
  bank?: number;
  sprint?: number;
  upperBodyOverride?: boolean;
}

/**
 * Shared 60%-stance grounded gait for 11-bone `DetailedHumanRig` figures (playthrough avatar,
 * roaming pilgrims, and story actors). Uses `kohanim.ts`'s `treadAt()` waveform with knee
 * articulation, early-stance loading-response bend, pelvis bob/counter-twist, grade lean,
 * turn banking, and smooth walk→jog scaling.
 */
export function applyDetailedWalkGait(
  rig: Pick<DetailedHumanRig, 'torso' | 'head' | 'leftArm' | 'rightArm' | 'leftForearm' | 'rightForearm' | 'leftLeg' | 'rightLeg' | 'leftShin' | 'rightShin'>,
  strideCycles: number,
  speedMps: number,
  elapsed: number,
  opts: DetailedWalkOpts = {},
): void {
  const {
    bowAmount = 0,
    greetAmount = 0,
    grade = 0,
    bank = 0,
    upperBodyOverride = false,
  } = opts;
  const gaitBlend = THREE.MathUtils.clamp(speedMps / 0.28, 0, 1);
  const blend = THREE.MathUtils.clamp(speedMps / 1.4, 0, 1);
  const sprint = opts.sprint ?? THREE.MathUtils.clamp((speedMps - 4.0) / 4.5, 0, 1);
  const reach = THREE.MathUtils.lerp(0.336, 0.52, sprint) * gaitBlend;

  const tL = treadAt(strideCycles);
  const fL = strideCycles - Math.floor(strideCycles);
  const fwdL = tL.forward;
  const upL = tL.up;

  const tR = treadAt(strideCycles + 0.5);
  const fR = (strideCycles + 0.5) - Math.floor(strideCycles + 0.5);
  const fwdR = tR.forward;
  const upR = tR.up;

  const swingKneeL = upL * (0.58 + 0.34 * sprint) * gaitBlend;
  const swingKneeR = upR * (0.58 + 0.34 * sprint) * gaitBlend;
  const loadKneeL = fL < 0.22 ? Math.sin((fL / 0.22) * Math.PI) * (0.14 + 0.08 * sprint) * gaitBlend : 0;
  const loadKneeR = fR < 0.22 ? Math.sin((fR / 0.22) * Math.PI) * (0.14 + 0.08 * sprint) * gaitBlend : 0;
  const kneeL = Math.min(1.15, swingKneeL + loadKneeL);
  const kneeR = Math.min(1.15, swingKneeR + loadKneeR);
  const hipL = -Math.asin(THREE.MathUtils.clamp((fwdL * reach) / 0.82, -0.72, 0.72)) - kneeL * 0.44;
  const hipR = -Math.asin(THREE.MathUtils.clamp((fwdR * reach) / 0.82, -0.72, 0.72)) - kneeR * 0.44;

  rig.leftLeg.rotation.x = hipL;
  rig.rightLeg.rotation.x = hipR;
  rig.leftShin.rotation.x = kneeL;
  rig.rightShin.rotation.x = kneeR;

  const phaseRad = strideCycles * TAU;
  const gaitBob = Math.abs(Math.sin(phaseRad)) * (0.024 + 0.030 * sprint) * blend
    - (reach * reach) * 0.14 * gaitBlend;
  const idleBreath = Math.sin(elapsed * 2.1) * 0.01 * (1 - blend);
  const clampedGrade = THREE.MathUtils.clamp(grade, -0.4, 0.4);
  const clampedBank = THREE.MathUtils.clamp(bank, -0.14, 0.14);

  rig.leftLeg.position.y = HIP_PIVOT_Y + gaitBob;
  rig.rightLeg.position.y = HIP_PIVOT_Y + gaitBob;

  if (!upperBodyOverride) {
    const armSwingAmp = THREE.MathUtils.lerp(0.46, 0.76, sprint) * blend;
    // Contralateral arm swing: left arm opposes left leg (matches torso.rotation.y counter-twist).
    const lSwing = -fwdR * armSwingAmp;
    const rSwing = -fwdL * armSwingAmp;
    const baseElbow = THREE.MathUtils.lerp(-0.18, -1.05, sprint * blend);
    rig.leftArm.rotation.x = lSwing - 0.08;
    rig.leftForearm.rotation.x = baseElbow - Math.max(0, -lSwing) * 0.36;
    rig.leftArm.rotation.z = 0;
    rig.rightArm.rotation.x = greetAmount > 0.01
      ? THREE.MathUtils.lerp(rSwing - 0.08, -1.65 + Math.sin(elapsed * 10) * 0.14, greetAmount)
      : rSwing - 0.08;
    rig.rightForearm.rotation.x = greetAmount > 0.01
      ? THREE.MathUtils.lerp(baseElbow - Math.max(0, -rSwing) * 0.36, -0.78 + Math.sin(elapsed * 12) * 0.22, greetAmount)
      : baseElbow - Math.max(0, -rSwing) * 0.36;
    rig.rightArm.rotation.z = greetAmount > 0.01 ? -0.32 * greetAmount : 0;

    rig.torso.rotation.x = (0.04 + 0.14 * sprint + 0.22 * Math.max(0, clampedGrade)) * blend + bowAmount * 0.72;
    rig.torso.rotation.y = (fwdL - fwdR) * 0.065 * blend;
    rig.torso.rotation.z = Math.cos(phaseRad) * 0.022 * blend + clampedBank;
    rig.torso.position.y = TORSO_PIVOT_Y + gaitBob + idleBreath;
  }
}

interface CachedDressSet {
  clothGeo: THREE.BufferGeometry;
  headClothGeo: THREE.BufferGeometry;
  goldGeo: THREE.BufferGeometry | null;
}

let sharedHumanBank: HumanAssetBank | null = null;
let sharedHumanBankUsers = 0;
let sharedHumanQuality: QualityPreset = 'medium';
let sharedHumanMaterials: MaterialLibrary | undefined;
const liveHumanBanks = new Set<HumanAssetBank>();
/** The sculpted head of each figure, by its head bone, so that the cadence of speech reaches it. */
const sculptedHeadTargets = new WeakMap<THREE.Object3D, SculptedHeadTarget>();
const humanCameraPos = new THREE.Vector3();
let humanCameraKnown = false;

/**
 * Tell the figures where the viewer's eye is, in the same world metres as the figures while they update.
 * Call it before each update of a story or a playthrough: only the nearest story heads are sculpted.
 */
export function setHumanCameraPos(position: THREE.Vector3): void {
  humanCameraPos.copy(position);
  humanCameraKnown = true;
}

/**
 * A mesh with the bank's `headShadowMat` colours nothing, but a pass that overrides every material, such as the normal
 * prepass of the ambient occlusion, would still draw it. Draw no triangles there. Shadow passes are not affected: they
 * use depth materials.
 */
function skipShadowHeadInNormalPass(
  this: THREE.Object3D, _renderer: THREE.WebGLRenderer, _scene: THREE.Scene, _camera: THREE.Camera,
  geometry: THREE.BufferGeometry, material: THREE.Material,
): void {
  const own = (this as THREE.Mesh).material as THREE.Material;
  if (own.userData.shadowHead === true && (material as THREE.MeshNormalMaterial).isMeshNormalMaterial) {
    geometry.setDrawRange(0, 0);
  }
}
function restoreShadowHeadRange(
  this: THREE.Object3D, _renderer: THREE.WebGLRenderer, _scene: THREE.Scene, _camera: THREE.Camera,
  geometry: THREE.BufferGeometry,
): void {
  if (geometry.drawRange.count === 0) geometry.setDrawRange(0, Infinity);
}

/** Update rendering quality for all active and future shared/standalone detailed human figures. */
export function setSharedHumanQuality(quality: QualityPreset, materials?: MaterialLibrary): void {
  sharedHumanQuality = quality;
  if (materials) sharedHumanMaterials = materials;
  for (const bank of liveHumanBanks) {
    bank.setQuality(quality, materials ?? sharedHumanMaterials);
  }
}

/** Shared singleton HumanAssetBank so playthroughWorld and storyStage never duplicate dress geometry/material caches. */
export function getSharedHumanAssetBank(): HumanAssetBank {
  if (!sharedHumanBank) sharedHumanBank = new HumanAssetBank(true);
  sharedHumanBankUsers += 1;
  return sharedHumanBank;
}

/** Shared geometry & material cache per scene controller so disposal is 100% clean. */
/** Height of draped folds on a part of a garment, in the space of its bone. About -1 in the hollows and +1 on the ridges. */
const GLSL_CLOTH_FOLDS = /* glsl */ `
float tbHumanFolds( vec3 p ) {
  float crease = sin( p.x * 52.0 + sin( p.y * 6.0 + p.z * 8.0 ) * 1.6 + p.z * 28.0 );
  float fine = sin( p.x * 118.0 - p.z * 66.0 + p.y * 10.0 ) * 0.26;
  float hang = 0.55 + 0.45 * sin( p.y * 4.0 + 0.9 );
  return ( crease * 0.72 + fine ) * hang;
}`;

export class HumanAssetBank {
  private readonly cache = new Map<string, CachedDressSet>();
  private readonly shadowGeo: THREE.CircleGeometry;
  private readonly isShared: boolean;
  private readonly liveMeshes = new Set<WeakRef<THREE.SkinnedMesh>>();
  private readonly sculptedHeads = createSculptedHeadManager();
  private lastHeadUpdateT = -1;
  private readonly lastHeadCam = new THREE.Vector3(NaN, NaN, NaN);
  private castShadowEnabled = false;
  readonly clothMat: THREE.MeshStandardMaterial;
  readonly goldMat: THREE.MeshStandardMaterial;
  /** Worn by a plain head under a sculpted one: it keeps casting its shadow and leaves the picture alone. */
  readonly headShadowMat: THREE.MeshBasicMaterial;
  readonly contactShadow: THREE.MeshBasicMaterial;
  private readonly contactShadowTex: THREE.Texture;

  constructor(isShared = false) {
    this.isShared = isShared;
    this.clothMat = new THREE.MeshStandardMaterial({
      name: 'human-surface',
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.FrontSide,
    });
    this.clothMat.defines = { ...this.clothMat.defines, TB_NO_POINT_LIGHTS: '' };
    this.clothMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTbFirePos = SHARED_FIRE_LIGHTS.uPos;
      shader.uniforms.uTbFireCol = SHARED_FIRE_LIGHTS.uCol;
      shader.uniforms.uTbHumanTime = SHARED_HUMAN_TIME;
      shader.uniforms.uTbSkinMicro = SHARED_DETAIL_MAPS.skinMicroNormal;
      shader.uniforms.uTbClothMicro = SHARED_DETAIL_MAPS.clothMicroNormal;
      shader.uniforms.uTbDetailReady = SHARED_DETAIL_MAPS.ready;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTbHumanTime;\nattribute float aSurf;\nvarying float vSurf;\nvarying vec3 vTbHumanW;\nvarying vec3 vTbHumanN;\nvarying vec3 vTbHumanP;\nvarying float vTbHumanK;\nvarying float vTbBlink;')
        // Folds run down a hang of cloth, so they stay off the head bone; lower garment hems carry gentle breeze sway.
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vSurf = aSurf;
vTbHumanP = position;
#ifdef USE_SKINNING
vTbHumanK = abs( skinIndex.x - 2.0 ) < 0.5 ? 0.0 : 1.0;
if ( aSurf < 0.5 && position.y > 0.06 && position.y < 0.62 && abs( skinIndex.x - 1.0 ) < 0.5 ) {
  float tbHem = smoothstep( 0.62, 0.14, position.y ) * smoothstep( 0.04, 0.12, position.y );
  float tbPhase = uTbHumanTime * 1.65 + modelMatrix[3].x * 0.7 + modelMatrix[3].z * 0.9;
  transformed.x += sin( tbPhase + position.y * 3.0 ) * 0.011 * tbHem;
  transformed.z += cos( tbPhase * 0.8 + position.x * 4.0 ) * 0.008 * tbHem;
}
#else
vTbHumanK = 1.0;
if ( aSurf < 0.5 && position.y > 0.06 && position.y < 0.62 ) {
  float tbHem = smoothstep( 0.62, 0.14, position.y ) * smoothstep( 0.04, 0.12, position.y );
  float tbPhase = uTbHumanTime * 1.65 + modelMatrix[3].x * 0.7 + modelMatrix[3].z * 0.9;
  transformed.x += sin( tbPhase + position.y * 3.0 ) * 0.011 * tbHem;
  transformed.z += cos( tbPhase * 0.8 + position.x * 4.0 ) * 0.008 * tbHem;
}
#endif
float tbSeed = fract( sin( dot( modelMatrix[3].xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
float tbCycle = mod( uTbHumanTime + tbSeed * 7.0, 3.6 + tbSeed * 2.4 );
vTbBlink = smoothstep( 0.0, 0.05, tbCycle ) * ( 1.0 - smoothstep( 0.07, 0.14, tbCycle ) );`)
        .replace('#include <project_vertex>', `#include <project_vertex>\n{\n  vec4 tbHPos = vec4( transformed, 1.0 );\n  #ifdef USE_INSTANCING\n    tbHPos = instanceMatrix * tbHPos;\n  #endif\n  vTbHumanW = ( modelMatrix * tbHPos ).xyz;\n  vTbHumanN = normalize( mat3( modelMatrix ) * objectNormal );\n}`);
      const physChunk = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
        /* glsl */ `reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
        if ( vSurf > 0.5 && vSurf < 0.7 ) {
          float tbRawNL = dot( geometryNormal, directLight.direction );
          float tbWrap = max( 0.0, ( tbRawNL + 0.38 ) / 1.38 );
          float tbBand = smoothstep( -0.28, 0.05, tbRawNL ) * ( 1.0 - smoothstep( 0.05, 0.38, tbRawNL ) );
          float tbExtra = max( 0.0, tbWrap - dotNL );
          float tbBack = pow( saturate( dot( -geometryViewDir, directLight.direction ) ), 3.0 );
          reflectedLight.directDiffuse += directLight.color * material.diffuseContribution * ( vec3( 0.92, 0.36, 0.20 ) * ( tbBand * 0.24 + tbExtra * 0.30 ) + vec3( 0.95, 0.32, 0.16 ) * ( tbBack * 0.16 ) ) * ( 1.0 - F ) * RECIPROCAL_PI;
        }`,
      );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform sampler2D uTbSkinMicro;\nuniform sampler2D uTbClothMicro;\nuniform float uTbDetailReady;\nvarying float vSurf;\nvarying vec3 vTbHumanW;\nvarying vec3 vTbHumanN;\nvarying vec3 vTbHumanP;\nvarying float vTbHumanK;\nvarying float vTbBlink;\n${GLSL_CLOTH_FOLDS}\n${GLSL_FIRE_LIGHTS}`)
        .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
if ( vSurf > 0.9 && vTbBlink > 0.01 ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.25, 0.16 ), vTbBlink * 0.92 );
if ( vSurf > 0.7 && vSurf < 0.9 ) {
  float tbAng = atan( vTbHumanP.x, vTbHumanP.z );
  float tbS1 = sin( tbAng * 165.0 + sin( vTbHumanP.y * 28.0 ) * 1.4 );
  float tbS2 = sin( tbAng * 340.0 - vTbHumanP.y * 14.0 );
  float tbStrandCrest = 0.5 + 0.5 * ( tbS1 * 0.70 + tbS2 * 0.30 );
  diffuseColor.rgb *= 0.88 + 0.22 * tbStrandCrest;
}`)
        .replace('#include <lights_physical_pars_fragment>', physChunk)
        // Cloth, satin and velvet get fold bump (grazing-clamped) + micro-weave; skin gets micro-pore relief; hair gets strand grooves.
        .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
          {
            float tbDist = length( vViewPosition );
            float tbGraze = smoothstep( 0.16, 0.44, abs( dot( normal, normalize( vViewPosition ) ) ) );
            if ( vSurf < 0.5 ) {
              float tbFoldFade = ( 1.0 - smoothstep( 0.6, 7.0, tbDist ) ) * vTbHumanK * tbGraze;
              if ( tbFoldFade > 0.01 ) {
                float tbH = tbHumanFolds( vTbHumanP );
                vec3 tbDpx = dFdx( - vViewPosition );
                vec3 tbDpy = dFdy( - vViewPosition );
                vec3 tbR1 = cross( tbDpy, normal );
                vec3 tbR2 = cross( normal, tbDpx );
                float tbDet = dot( tbDpx, tbR1 ) * faceDirection;
                if ( abs( tbDet ) > 1e-12 ) {
                  vec3 tbGrad = sign( tbDet ) * ( dFdx( tbH ) * tbR1 + dFdy( tbH ) * tbR2 ) / abs( tbDet );
                  vec3 tbTilt = tbGrad * ( 0.0030 * tbFoldFade );
                  float tbTiltLen = length( tbTilt );
                  if ( tbTiltLen > 0.2 ) tbTilt *= 0.2 / tbTiltLen;
                  normal = normalize( normal - tbTilt );
                }
                diffuseColor.rgb *= 1.0 - 0.07 * ( 1.0 - smoothstep( -0.95, -0.2, tbH ) ) * tbFoldFade;
              }
              if ( uTbDetailReady > 0.5 && tbDist < 6.5 ) {
                float tbCF = ( 1.0 - smoothstep( 0.5, 6.5, tbDist ) ) * tbGraze;
                vec3 tbCM = texture2D( uTbClothMicro, vTbHumanP.xy * 6.5 + vTbHumanP.zy * 2.5 ).xyz * 2.0 - 1.0;
                vec3 tbRef = abs( normal.y ) < 0.9 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
                vec3 tbTan = normalize( cross( tbRef, normal ) );
                vec3 tbBit = cross( normal, tbTan );
                normal = normalize( normal + ( tbTan * tbCM.x + tbBit * tbCM.y ) * ( 0.14 * tbCF ) );
              }
            } else if ( vSurf > 0.5 && vSurf < 0.7 ) {
              if ( uTbDetailReady > 0.5 && tbDist < 4.5 ) {
                float tbSF = ( 1.0 - smoothstep( 0.4, 4.5, tbDist ) ) * tbGraze;
                vec3 tbSM = texture2D( uTbSkinMicro, vTbHumanP.xy * 9.0 + vTbHumanP.zy * 4.5 ).xyz * 2.0 - 1.0;
                vec3 tbRef = abs( normal.y ) < 0.9 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
                vec3 tbTan = normalize( cross( tbRef, normal ) );
                vec3 tbBit = cross( normal, tbTan );
                normal = normalize( normal + ( tbTan * tbSM.x + tbBit * tbSM.y ) * ( 0.12 * tbSF ) );
              }
            } else if ( vSurf > 0.7 && vSurf < 0.9 ) {
              float tbHairFade = ( 1.0 - smoothstep( 0.8, 6.5, tbDist ) ) * tbGraze;
              if ( tbHairFade > 0.01 ) {
                float tbAng = atan( vTbHumanP.x, vTbHumanP.z );
                float tbHH = sin( tbAng * 165.0 + sin( vTbHumanP.y * 28.0 ) * 1.4 ) * 0.70 + sin( tbAng * 340.0 - vTbHumanP.y * 14.0 ) * 0.30;
                vec3 tbDpx = dFdx( - vViewPosition );
                vec3 tbDpy = dFdy( - vViewPosition );
                vec3 tbR1 = cross( tbDpy, normal );
                vec3 tbR2 = cross( normal, tbDpx );
                float tbDet = dot( tbDpx, tbR1 ) * faceDirection;
                if ( abs( tbDet ) > 1e-12 ) {
                  vec3 tbGrad = sign( tbDet ) * ( dFdx( tbHH ) * tbR1 + dFdy( tbHH ) * tbR2 ) / abs( tbDet );
                  vec3 tbTilt = tbGrad * ( 0.008 * tbHairFade );
                  float tbTiltLen = length( tbTilt );
                  if ( tbTiltLen > 0.28 ) tbTilt *= 0.28 / tbTiltLen;
                  normal = normalize( normal - tbTilt );
                }
              }
            }
          }`)
        .replace('#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
          {
            if ( vSurf > 0.9 ) roughnessFactor = 0.09;
            else if ( vSurf > 0.7 ) roughnessFactor = 0.86;
            else if ( vSurf > 0.5 ) {
              float tbSkinGrain = sin( vTbHumanW.x * 420.0 ) * cos( vTbHumanW.y * 420.0 + vTbHumanW.z * 380.0 ) * 0.025;
              roughnessFactor = clamp( 0.56 + tbSkinGrain, 0.44, 0.68 );
            }
            else if ( vSurf > 0.3 ) roughnessFactor = 0.88;
            else if ( vSurf > 0.1 ) roughnessFactor = 0.44;
            else {
              float tbWeaveGrain = sin( vTbHumanW.x * 160.0 + vTbHumanW.y * 120.0 ) * 0.03;
              roughnessFactor = max( roughnessFactor + tbWeaveGrain, 0.78 );
            }
          }`)
        .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
          {
            vec3 tbHView = normalize( cameraPosition - vTbHumanW );
            vec3 tbFireAdd = tbEvalFireLights( vTbHumanW, normalize( vTbHumanN ), tbHView, diffuseColor.rgb, roughnessFactor );
            reflectedLight.directDiffuse += tbFireAdd;
            reflectedLight.directSpecular += tbFireAdd * 0.22;
          }`)
        .replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
          {
            float tbNdotV = saturate( dot( normal, normalize( vViewPosition ) ) );
            float tbRim = pow( 1.0 - tbNdotV, 2.8 );
            float tbSheenStr = 0.18;
            vec3 tbSheenTint = vec3( 0.94, 0.91, 0.86 );
            if ( vSurf > 0.9 ) {
              tbSheenStr = 0.0;
            } else if ( vSurf > 0.7 ) {
              tbSheenStr = 0.18;
              tbSheenTint = vec3( 0.90, 0.80, 0.68 );
              vec3 tbV = normalize( vViewPosition );
              vec3 tbT = normalize( vec3( 0.0, 1.0, 0.0 ) - normal * normal.y + vec3( 1e-5 ) );
              float tbTdH = dot( tbT, normalize( tbV + normalize( vec3( 0.35, 0.85, 0.40 ) ) ) );
              float tbSpec = pow( sqrt( max( 0.0, 1.0 - tbTdH * tbTdH ) ), 24.0 ) * 0.12;
              reflectedLight.directSpecular += vec3( 0.94, 0.84, 0.72 ) * tbSpec;
            } else if ( vSurf > 0.5 ) {
              tbSheenStr = 0.10;
              tbSheenTint = vec3( 1.0, 0.86, 0.76 );
            } else if ( vSurf > 0.3 ) {
              // Plush velvet kippot / shtreimels / spodiks: lifts deep blacks gracefully.
              tbSheenStr = 0.38;
              tbSheenTint = vec3( 0.78, 0.80, 0.88 );
            } else if ( vSurf > 0.1 ) {
              // Satin-silk bekishes / kapotes / royal robes: crisp satin edge glint with zero black crush.
              tbSheenStr = 0.34;
              tbSheenTint = vec3( 0.88, 0.90, 0.96 );
            }
            reflectedLight.indirectSpecular += tbSheenTint * ( tbRim * tbSheenStr * 0.42 ) * mix( vec3( 0.48 ), max( diffuseColor.rgb, vec3( 0.24 ) ), 0.42 );
          }`);
    };
    this.clothMat.customProgramCacheKey = () => 'tb-human-surface';
    this.clothMat.userData.tsl = { isHumanSurface: true, uTbHumanTime: SHARED_HUMAN_TIME };

    this.goldMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.24,
      metalness: 0.86,
      side: THREE.FrontSide,
    });
    this.goldMat.defines = { ...this.goldMat.defines, TB_NO_POINT_LIGHTS: '' };

    this.headShadowMat = new THREE.MeshBasicMaterial({
      name: 'human-head-shadow-only', colorWrite: false, depthWrite: false, side: THREE.FrontSide,
    });
    this.headShadowMat.userData.shadowHead = true;

    this.contactShadowTex = createRadialContactShadowTex();
    this.contactShadow = new THREE.MeshBasicMaterial({
      name: 'human-contact-shadow',
      map: this.contactShadowTex,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.FrontSide,
    });
    this.shadowGeo = new THREE.CircleGeometry(0.36, 18);
    liveHumanBanks.add(this);
    this.sculptedHeads.setQuality(sharedHumanQuality);
    if (sharedHumanQuality !== 'medium' || sharedHumanMaterials) {
      this.setQuality(sharedHumanQuality, sharedHumanMaterials);
    }
  }

  registerSculptedHead(target: SculptedHeadTarget): () => void {
    return this.sculptedHeads.register(target);
  }

  /** Every figure calls this. Only the first call for a given time and eye does the work. */
  updateSculptedHeads(elapsed: number, camWorldPos = humanCameraKnown ? humanCameraPos : undefined): void {
    if (elapsed === this.lastHeadUpdateT && (!camWorldPos || this.lastHeadCam.equals(camWorldPos))) return;
    this.lastHeadUpdateT = elapsed;
    if (camWorldPos) this.lastHeadCam.copy(camWorldPos);
    this.sculptedHeads.update(elapsed, camWorldPos);
  }

  registerMesh(mesh: THREE.SkinnedMesh): void {
    mesh.userData.essentialShadow = true;
    mesh.castShadow = this.castShadowEnabled;
    mesh.receiveShadow = this.castShadowEnabled;
    if (this.liveMeshes.size > 64) {
      for (const ref of this.liveMeshes) {
        if (!ref.deref()) this.liveMeshes.delete(ref);
      }
    }
    this.liveMeshes.add(new WeakRef(mesh));
  }

  setQuality(quality: QualityPreset, materials?: MaterialLibrary): void {
    this.sculptedHeads.setQuality(quality);
    const rich = quality === 'high' || quality === 'ultra';
    this.castShadowEnabled = rich;
    const lib = (materials ?? sharedHumanMaterials) as ({ linen?: THREE.MeshStandardMaterial } & Partial<MaterialLibrary>) | undefined;
    const clothBump = rich ? (lib?.linen?.bumpMap ?? lib?.tashbetzLinen?.map ?? null) : null;
    const prevBump = this.clothMat.bumpMap;
    this.clothMat.bumpMap = clothBump;
    this.clothMat.bumpScale = clothBump ? (quality === 'ultra' ? 0.014 : 0.009) : 0;
    this.clothMat.roughness = rich ? 0.80 : 0.84;
    if (this.clothMat.bumpMap !== prevBump || rich) this.clothMat.needsUpdate = true;

    this.goldMat.envMapIntensity = quality === 'ultra' ? 1.55 : quality === 'high' ? 1.3 : 1.0;
    this.goldMat.needsUpdate = true;

    this.contactShadow.opacity = rich ? (quality === 'ultra' ? 0.14 : 0.18) : 0.28;

    for (const ref of this.liveMeshes) {
      const mesh = ref.deref();
      if (!mesh) {
        this.liveMeshes.delete(ref);
        continue;
      }
      mesh.castShadow = rich;
      mesh.receiveShadow = rich;
    }
  }

  getShadowGeo(): THREE.CircleGeometry {
    return this.shadowGeo;
  }

  getDressSet(
    dress: DetailedDress,
    elder: boolean,
    beardShade: 'dark' | 'brown' | 'grey',
    seated = false,
    modernStyle: ModernStyle = 'chabad',
    womanVariant = 0,
    complexion = 0,
    hairVaries = false,
  ): CachedDressSet {
    const styleKey = dress === 'civilian_shlishi_frum'
      ? `:${modernStyle}`
      : dress === 'woman_modern' || dress === 'woman_sheni'
        ? `:w${womanVariant}`
        : '';
    // Colour is baked into the vertices, so each complexion is its own cached set. Figure 0 keeps its old key.
    const key = `${dress}:${elder ? 1 : 0}:${beardShade}:${seated ? 1 : 0}${styleKey}${complexion ? `:c${complexion}${hairVaries ? 'h' : ''}` : ''}`;
    let set = this.cache.get(key);
    if (!set) {
      set = buildDressSet(dress, elder, beardShade, seated, modernStyle, womanVariant, complexion, hairVaries);
      this.cache.set(key, set);
    }
    return set;
  }

  dispose(): void {
    if (this.isShared) {
      sharedHumanBankUsers = Math.max(0, sharedHumanBankUsers - 1);
      if (sharedHumanBankUsers > 0) return;
      sharedHumanBank = null;
    }
    liveHumanBanks.delete(this);
    this.sculptedHeads.dispose();
    this.liveMeshes.clear();
    for (const set of this.cache.values()) {
      set.clothGeo.dispose();
      set.headClothGeo.dispose();
      set.goldGeo?.dispose();
    }
    this.cache.clear();
    this.shadowGeo.dispose();
    this.clothMat.bumpMap = null;
    this.clothMat.dispose();
    this.goldMat.dispose();
    this.headShadowMat.dispose();
    this.contactShadow.dispose();
    this.contactShadowTex.dispose();
  }
}

function buildDressSet(
  dress: DetailedDress,
  elder: boolean,
  beardShade: 'dark' | 'brown' | 'grey',
  seated = false,
  modernStyle: ModernStyle = 'chabad',
  womanVariant = 0,
  complexion = 0,
  hairVaries = false,
): CachedDressSet {
  const isChild = dress === 'child_shmuel' || dress === 'child_sheni' || dress === 'child_modern';
  const isWoman = dress === 'woman_shiloh' || dress === 'woman_sheni' || dress === 'woman_modern';
  const isKing = dress === 'king_shlomo' || dress === 'king_agrippas';
  const isKGZahav = dress === 'kohen_gadol_zahav';
  const isKGLavan = dress === 'kohen_gadol_lavan';
  const isKohen = dress === 'kohen' || isKGZahav || isKGLavan;
  const isLevi = dress === 'levi';
  const isFrumModern = dress === 'civilian_shlishi_frum';
  const isSage = dress === 'tanna_sage';

  const sheniWomanPal = WOMAN_SHENI_PALETTES[((womanVariant % WOMAN_SHENI_PALETTES.length) + WOMAN_SHENI_PALETTES.length) % WOMAN_SHENI_PALETTES.length]!;
  const modernWomanPal = WOMAN_MODERN_PALETTES[((womanVariant % WOMAN_MODERN_PALETTES.length) + WOMAN_MODERN_PALETTES.length) % WOMAN_MODERN_PALETTES.length]!;

  // The Kohen Gadol is one man, and his complexion never varies.
  const own = isKGZahav || isKGLavan ? COMPLEXIONS[0]! : COMPLEXIONS[complexion] ?? COMPLEXIONS[0]!;
  const skin = isWoman || isChild ? own.light : own.man;
  const hair = dress === 'woman_modern'
    ? modernWomanPal.hair
    : isWoman
      ? HAIR_WOMAN
      : beardShade === 'grey' || elder
        ? HAIR_GREY
        : (hairVaries && !isChild ? own.hair : null) ?? (beardShade === 'brown'
          ? HAIR_BROWN
          : HAIR_DARK);

  const tunicRgb: RGB = (() => {
    switch (dress) {
      case 'kohen':
      case 'kohen_gadol_zahav':
      case 'kohen_gadol_lavan':
      case 'child_shmuel':
        return LINEN;
      case 'levi':
        return LEVI_CLOTH;
      case 'king_shlomo':
        return ROYAL_CRIMSON;
      case 'king_agrippas':
        return ROYAL_PURPLE;
      case 'woman_shiloh':
        return INDIGO;
      case 'woman_sheni':
        return sheniWomanPal.tunic;
      case 'woman_modern':
        return modernWomanPal.dress;
      case 'tanna_sage':
      case 'civilian_sheni':
      case 'child_sheni':
        return LINEN_WARM;
      case 'civilian_mishkan':
        return OCHRE;
      case 'civilian_shiloh':
        return OLIVE;
      case 'civilian_rishon':
        return ROYAL_CRIMSON;
      case 'civilian_ezra':
        return INDIGO;
      case 'civilian_shlishi_frum':
        return SUIT_BLACK;
      case 'child_modern':
        return SHIRT_WHITE;
    }
  })();

  // -------------------------------------------------------------------------
  // 1. SCULPTED ANATOMICAL TORSO & DRAPED GARMENTS (`plainSheet`, translated by -TORSO_PIVOT_Y)
  // -------------------------------------------------------------------------
  const torsoClothParts: THREE.BufferGeometry[] = [];
  const torsoGoldParts: THREE.BufferGeometry[] = [];

  const isChassidish = isFrumModern && modernStyle === 'chassidish';
  const isBrisk = isFrumModern && modernStyle === 'brisk';
  const isFlatHat = isFrumModern && modernStyle === 'flat_hat';
  const isChazonIsh = isFrumModern && modernStyle === 'chazon_ish';
  const isYerushalmi = isFrumModern && modernStyle === 'yerushalmi';
  const isDatiLeumi = isFrumModern && modernStyle === 'dati_leumi';
  const isSefardi = isFrumModern && (modernStyle === 'sefardi' || modernStyle === 'sefardi_chacham');
  const isSefardiChacham = isFrumModern && modernStyle === 'sefardi_chacham';
  const isBukharian = isFrumModern && modernStyle === 'bukharian';
  const isTeimani = isFrumModern && modernStyle === 'teimani';
  const isEthiopian = isFrumModern && modernStyle === 'ethiopian';
  const isModOx = isFrumModern && modernStyle === 'modox';
  const isLongFrock = isBrisk || isChazonIsh || isSefardiChacham || (isFlatHat && elder);
  const isKapoteCoat = isChassidish || isYerushalmi;
  const isNoTieShirt = isBrisk || isChazonIsh || isSefardiChacham || isTeimani || isEthiopian;
  const yerushalmiGold: RGB = linear(0xc89a40);
  const yerushalmiCream: RGB = linear(0xebdcb4);
  const modernJacketRgb: RGB = isYerushalmi
    ? yerushalmiGold
    : isEthiopian
      ? SHIRT_WHITE
      : isSefardiChacham
        ? [0.016, 0.022, 0.045] // deep navy-black rabbinic Glima frock
        : isSefardi || isBukharian
          ? [0.024, 0.036, 0.072] // deep Yom Tov navy suit
          : isTeimani
            ? [0.030, 0.042, 0.070]
            : isModOx
              ? [0.045, 0.056, 0.088] // slate/navy sport blazer
              : isChassidish
                ? [0.015, 0.015, 0.020] // silk bekishe / kapote
                : isChazonIsh
                  ? [0.022, 0.024, 0.029] // modest charcoal-black scholarly jacket/frock
                  : SUIT_BLACK;
  const modernTrouserRgb: RGB = isDatiLeumi
    ? [0.042, 0.052, 0.084] // navy slacks
    : isEthiopian
      ? SHIRT_WHITE
      : isModOx
        ? [0.072, 0.074, 0.082] // charcoal grey slacks
        : isSefardi || isBukharian || isTeimani
          ? [0.024, 0.036, 0.072]
          : SUIT_BLACK;
  const modernShirtRgb: RGB = isModOx ? [0.76, 0.84, 0.94] : SHIRT_WHITE;
  const modernTieRgb: RGB = isSefardi
    ? [0.34, 0.06, 0.09]
    : isFlatHat
      ? [0.038, 0.044, 0.078]
      : [0.08, 0.14, 0.30];

  if (isFrumModern) {
    if (isDatiLeumi) {
      // Dati Leumi Yom Tov style: crisp white Shabbat button-down shirt (no jacket!), tucked into navy trousers + dangling tzitzis
      torsoClothParts.push(
        addClothWeave(
          plainSheet({
            from: 1.474,
            to: seated ? 0.80 : 0.78,
            seed: 2,
            out: 0.008,
            rows: 10,
            cols: 28,
            tint: (y) => (y < 0.84 ? modernTrouserRgb : SHIRT_WHITE),
          }),
          0.025,
        ),
      );
    } else {
      // Chassidish bekishe, Yerushalmi golden-striped silk kaftan, Brisker/Chazon Ish long frock, Litvish Homburg suit, Chabad/Sefardi/ModOx suit
      const coatBottom = seated
        ? 0.78
        : isYerushalmi
          ? 0.40
          : isChassidish
            ? 0.44
            : isBrisk
              ? 0.48
              : isChazonIsh
                ? 0.56
                : isLongFrock
                  ? 0.52
                  : 0.72;
      const isLong = isKapoteCoat || isLongFrock;
      torsoClothParts.push(
        addClothWeave(
          plainSheet({
            from: 1.474,
            to: coatBottom,
            seed: isLong ? 3 : 1,
            out: isLong ? 0.018 : 0.014,
            rows: isLong ? 14 : 11,
            cols: 32,
            tint: (y, theta) => {
              const frontAngle = Math.abs(theta);
              const vStart = isNoTieShirt ? 1.24 : 1.16;
              const vWidth = isNoTieShirt ? 0.34 : 0.44;
              const inShirtV = frontAngle < vWidth * THREE.MathUtils.clamp((y - vStart) / (1.46 - vStart), 0, 1) && y > vStart;
              if (inShirtV) {
                if (!isNoTieShirt && (isSefardi || isModOx || isFlatHat) && frontAngle < 0.085 && y > 1.18 && y < 1.44) return modernTieRgb;
                return modernShirtRgb;
              }
              const inLapel = !isYerushalmi && !isEthiopian
                && frontAngle >= (vWidth - 0.04) * THREE.MathUtils.clamp((y - vStart) / (1.46 - vStart), 0, 1)
                && frontAngle < (vWidth + 0.24) * THREE.MathUtils.clamp((y - (vStart - 0.02)) / (1.46 - (vStart - 0.02)), 0, 1)
                && y > vStart - 0.01;
              if (inLapel) return isSefardiChacham ? linear(0xcfa442) : SUIT_LAPEL;
              if (isEthiopian && y < coatBottom + 0.08) {
                // Woven crimson-gold-indigo tibeb holiday border along Ethiopian netela hem.
                if (y > coatBottom + 0.035 && y < coatBottom + 0.055) return linear(0x9e2a2b);
                if (y > coatBottom + 0.055 && y < coatBottom + 0.068) return linear(0xcfa442);
                return linear(0x1f3a6d);
              }
              if (isYerushalmi) {
                // Iconic Old Yishuv / Meah Shearim vertical golden-ochre & cream striped silk kaftan!
                const stripe = Math.sin(theta * 14);
                return stripe > 0.15 ? yerushalmiGold : stripe < -0.55 ? shade(yerushalmiGold, 0.72) : yerushalmiCream;
              }
              return modernJacketRgb;
            },
          }),
          0.03,
        ),
      );
      if (isKapoteCoat) {
        // Woven black silk gartel tied cleanly around the waist of the kapote / Yerushalmi kaftan, with knotted side ends.
        const gartelCol: RGB = [0.008, 0.008, 0.012];
        const gartel = new THREE.CylinderGeometry(0.194, 0.198, 0.056, 20);
        gartel.scale(1.06, 1, 0.78);
        gartel.translate(0, 0.96, -0.004);
        torsoClothParts.push(normalizeGeo(gartel, gartelCol));
        if (!seated) {
          const gKnot = new THREE.SphereGeometry(0.022, 8, 6);
          gKnot.scale(1.1, 0.9, 0.8);
          gKnot.translate(0.072, 0.955, 0.152);
          torsoClothParts.push(normalizeGeo(gKnot, gartelCol));
          for (const [dx, len, dz] of [[-0.012, 0.24, 0.004], [0.014, 0.28, 0.001]] as const) {
            const tail = new THREE.CylinderGeometry(0.010, 0.013, len, 6);
            tail.translate(0.072 + dx, 0.945 - len * 0.5, 0.154 + dz);
            torsoClothParts.push(normalizeGeo(tail, gartelCol));
          }
        }
      }
    }
    // Crisp dress shirt collar around neck (buttoned cleanly to the collar for Brisk & Chazon Ish)
    const collar = new THREE.CylinderGeometry(0.072, 0.084, 0.068, 16);
    collar.translate(0, 1.48, -0.006);
    const collarFold = new THREE.TorusGeometry(0.081, 0.010, 6, 18);
    collarFold.rotateX(Math.PI / 2 + 0.08);
    collarFold.translate(0, 1.468, -0.004);
    torsoClothParts.push(normalizeGeo(collar, modernShirtRgb), normalizeGeo(collarFold, shade(modernShirtRgb, 0.92)));
    // Hanging braided wool tzitzis strings with canonical Techeiles (#234CA4) ptil cord on all standing modern males
    if (!seated) {
      const extraLong = isBrisk || isChazonIsh;
      const tzLen = extraLong ? 0.34 : 0.24;
      const tzY = isBrisk
        ? 0.36
        : isChazonIsh
          ? 0.44
          : isYerushalmi
            ? 0.36
            : isChassidish
              ? 0.56
              : 0.65;
      const tzOffsets = extraLong ? [-0.032, 0.0, 0.036] : [-0.025, 0.008, 0.038];
      for (const s of [-1, 1]) {
        for (let k = 0; k < tzOffsets.length; k++) {
          const dz = tzOffsets[k]!;
          const tz = new THREE.CylinderGeometry(0.0065, 0.0115, tzLen, 6);
          tz.translate(s * (extraLong ? 0.212 : 0.205), tzY, dz);
          torsoClothParts.push(normalizeGeo(tz, k === 1 ? TECHEILES : SHIRT_WHITE));
        }
      }
    }
  } else if (dress === 'child_modern') {
    torsoClothParts.push(
      addClothWeave(
        plainSheet({
          from: 1.47,
          to: 0.78,
          seed: 2,
          rows: 10,
          cols: 26,
          tint: () => SHIRT_WHITE,
        }),
        0.025,
      ),
    );
  } else {
    // Full-length gravity-draped pleated robe (`plainSheet` — identical anatomical contour to `kohanim.ts`!)
    torsoClothParts.push(
      addClothWeave(
        plainSheet({
          from: 1.476,
          to: seated ? 0.78 : 0.065,
          seed: isKohen ? 1 : isKing ? 3 : 2,
          rows: seated ? 10 : 13,
          cols: 36,
          edges: seated ? [] : isLevi ? [0.185, 0.15, 0.125, 0.11, 1.452] : isWoman ? [0.16, 0.11] : [0.145, 0.105],
          tint: (y, theta) => {
            if (isLevi && (y > 1.452 || (!seated && ((y > 0.15 && y < 0.185) || (y > 0.11 && y < 0.125))))) return TECHEILES;
            if (!seated && dress === 'woman_shiloh' && y > 0.11 && y < 0.16) return GOLD_RGB;
            if (!seated && dress === 'woman_sheni' && y > 0.11 && y < 0.155) return sheniWomanPal.trim;
            if (dress === 'civilian_sheni' && Math.abs(Math.abs(theta) - 0.34) < 0.08) return ARGAMAN;
            if (!seated && !isKohen && !isLevi && !isKing && !isWoman && y > 0.105 && y < 0.145) return INDIGO;
            return tunicRgb;
          },
        }),
        0.045,
      ),
    );
    // Clean sculpted woven neckline collar hem seated around the collarbone (period-appropriate trim per role).
    if (!isKGZahav && dress !== 'woman_modern') {
      const neckTrimRgb: RGB = isLevi
        ? TECHEILES
        : isKohen
          ? shade(LINEN, 0.94)
          : isKing || dress === 'woman_shiloh'
            ? GOLD_RGB
            : dress === 'woman_sheni'
              ? sheniWomanPal.trim
              : INDIGO;
      const neckHem = new THREE.TorusGeometry(0.088, 0.011, 6, 20);
      neckHem.rotateX(Math.PI / 2 + 0.10);
      neckHem.scale(1.06, 1, 0.96);
      neckHem.translate(0, 1.472, -0.004);
      torsoClothParts.push(normalizeGeo(neckHem, neckTrimRgb));
    }

    if (isKGZahav) {
      // Sky-blue Tekheles Me'il draped over Kesones (Shmos 28:31)
      torsoClothParts.push(
        addClothWeave(
          plainSheet({
            from: 1.476,
            to: seated ? 0.78 : 0.40,
            seed: 1,
            out: 0.022,
            rows: seated ? 8 : 10,
            cols: 36,
            edges: seated ? [] : [0.425],
            tint: (y) => (!seated && y < 0.425 ? shade(TECHEILES, 0.72) : TECHEILES),
          }),
          0.04,
        ),
      );
      if (!seated) {
        // 36 golden bells alternating with 36 woven pomegranates (72 in all) along the Me'il hem
        // (Rambam, Hilchos Klei HaMikdash 9:4; Zevachim 88b)
        const pomSculpt = new Sculpt();
        const bellSculpt = new Sculpt();
        for (let i = 0; i < ME_IL_HEM_COUNT; i++) {
          const a = (i / ME_IL_HEM_COUNT) * TAU;
          const z = Math.cos(a);
          const m = place(Math.sin(a) * 0.224, 0.396, z * (z > 0 ? 0.168 : 0.178), 0.0092, 0.0135, 0.0092);
          if (i % 2 === 0) bellSculpt.blob(m, 6, GOLD_RGB);
          else pomSculpt.blob(m, 6, [TOLAAS, ARGAMAN, TECHEILES][Math.floor(i / 2) % 3]!);
        }
        torsoClothParts.push(pomSculpt.build());
        torsoGoldParts.push(bellSculpt.build());
      }

      // Woven gold-and-wool Ephod apron + Choshen backing
      const ephodTint = (y: number, theta: number): RGB => {
        const c = [TECHEILES, ARGAMAN, TOLAAS, LINEN][(((Math.round(theta * 7)) % 4) + 4) % 4]!;
        const k = 0.24 + 0.08 * Math.sin(y * 85);
        return lerpRgb(shade(GOLD_RGB, 0.85), c, k);
      };
      torsoClothParts.push(
        plainSheet({ from: 1.16, to: seated ? 0.78 : 0.50, seed: 1, out: 0.032, theta: [0.58, TAU - 0.58], cols: 36, rows: seated ? 6 : 8, tint: ephodTint }),
        plainSheet({ from: 1.40, to: 1.12, seed: 1, out: 0.036, theta: [-0.72, 0.72], cols: 12, rows: 6, flat: true, tint: ephodTint }),
      );
      // Gleaming gold Choshen frame + 4×3 filigree bezel grid dividers + shoulder gold settings & double-braided chains
      const choshenFrame = new THREE.BoxGeometry(0.215, 0.215, 0.024);
      choshenFrame.translate(0, 1.255, 0.156);
      torsoGoldParts.push(normalizeGeo(choshenFrame, GOLD_RGB));
      for (const gx of [-0.028, 0.028]) {
        const vBar = new THREE.BoxGeometry(0.007, 0.196, 0.009);
        vBar.translate(gx, 1.255, 0.169);
        torsoGoldParts.push(normalizeGeo(vBar, shade(GOLD_RGB, 1.05)));
      }
      for (const gy of [1.302, 1.255, 1.208]) {
        const hBar = new THREE.BoxGeometry(0.196, 0.007, 0.009);
        hBar.translate(0, gy, 0.169);
        torsoGoldParts.push(normalizeGeo(hBar, shade(GOLD_RGB, 1.05)));
      }
      for (const s of [-1, 1]) {
        const clasp = new THREE.BoxGeometry(0.056, 0.026, 0.068);
        clasp.translate(s * 0.125, 1.448, 0.004);
        torsoGoldParts.push(normalizeGeo(clasp, GOLD_RGB));
        for (const strand of [-1, 1]) {
          const chain = new THREE.CylinderGeometry(0.0052, 0.0052, 0.152, 6);
          chain.rotateZ(s * -0.18 + strand * 0.045);
          chain.rotateX(0.38);
          chain.translate(s * 0.098 + strand * 0.004, 1.385, 0.105 + strand * 0.002);
          torsoGoldParts.push(normalizeGeo(chain, shade(GOLD_RGB, strand > 0 ? 1.04 : 0.90)));
        }
      }
      // 12 sculpted Choshen HaMishpat gemstones + 2 black-onyx Avnei Shoham
      const gems = new Sculpt();
      for (let i = 0; i < 12; i++) {
        gems.blob(
          place(0.056 - (i % 3) * 0.056, 1.326 - Math.floor(i / 3) * 0.047, 0.172 - Math.abs((i % 3) - 1) * 0.005, 0.020, 0.016, 0.010),
          6,
          GEM_RGB[i]!,
        );
      }
      for (const s of [-1, 1]) {
        gems.blob(place(s * 0.125, 1.464, 0.004, 0.022, 0.012, 0.024), 8, linear(0x1f1916));
      }
      torsoClothParts.push(gems.build());
    } else if (isKohen || isLevi) {
      // Woven Avnet sash + hanging front tails (Vayikra 8:7 / Rambam Klei HaMikdash 8:19)
      const sashTint = (y: number, theta: number): RGB =>
        isKGLavan
          ? shade(LINEN, 0.94 - 0.08 * Math.max(0, Math.sin(y * 240)))
          : isLevi
            ? shade(TECHEILES, 0.88 + 0.12 * Math.sin(y * 200))
            : avnetColor(y, theta);
      torsoClothParts.push(
        plainSheet({ from: 1.12, to: 0.98, seed: 0, out: 0.015, rows: 5, cols: 24, flat: true, tint: sashTint }),
        plainSheet({ from: 1.06, to: seated ? 0.79 : 0.36, seed: 0, out: 0.028, theta: [-0.20, 0.02], cols: 5, rows: 6, flat: true, tint: sashTint }),
        plainSheet({ from: 1.06, to: seated ? 0.79 : 0.42, seed: 0, out: 0.028, theta: [0.06, 0.26], cols: 5, rows: 6, flat: true, tint: sashTint }),
      );
      const sashKnot = new THREE.SphereGeometry(0.028, 8, 6);
      sashKnot.scale(1.15, 0.85, 0.72);
      sashKnot.translate(0.028, 1.045, 0.162);
      torsoClothParts.push(normalizeGeo(sashKnot, isKGLavan ? LINEN : isLevi ? TECHEILES : TOLAAS));
    } else if (isKing) {
      // Flowing gold-trimmed royal mantle draped over shoulders + golden sash belt!
      const mantleRgb = dress === 'king_shlomo' ? ROYAL_PURPLE : ROYAL_CRIMSON;
      torsoClothParts.push(
        addClothWeave(
          plainSheet({
            from: 1.476,
            to: seated ? 0.78 : 0.18,
            seed: 3,
            out: 0.032,
            theta: [0.48, TAU - 0.48],
            rows: 11,
            cols: 36,
            tint: (y, theta) => {
              const nearEdge = y < 0.24 || theta < 0.62 || theta > TAU - 0.62;
              return nearEdge ? GOLD_RGB : mantleRgb;
            },
          }),
          0.04,
        ),
      );
      torsoGoldParts.push(
        plainSheet({ from: 1.09, to: 0.99, seed: 0, out: 0.018, rows: 4, cols: 24, flat: true, tint: () => GOLD_RGB }),
      );
    } else if (dress === 'woman_modern') {
      // Contemporary modest Yom Tov tailored cardigan/jacket bodice & clean waist belt
      torsoClothParts.push(
        addClothWeave(
          plainSheet({
            from: 1.476,
            to: seated ? 0.88 : 0.92,
            seed: 2,
            out: 0.020,
            theta: [0.24, TAU - 0.24],
            rows: 7,
            cols: 36,
            tint: (y, theta) => {
              const nearLapel = theta < 0.34 || theta > TAU - 0.34;
              return nearLapel ? shade(modernWomanPal.jacket, 0.86) : y < 0.96 ? modernWomanPal.belt : modernWomanPal.jacket;
            },
          }),
          0.03,
        ),
        plainSheet({ from: 1.04, to: 0.97, seed: 0, out: 0.019, rows: 4, cols: 24, flat: true, tint: () => modernWomanPal.belt }),
      );
    } else if (dress === 'woman_sheni') {
      // Second Temple Judean woman: draped outer mantle/shawl with woven hem band + modest waist sash
      torsoClothParts.push(
        addClothWeave(
          plainSheet({
            from: 1.476,
            to: seated ? 0.78 : 0.42,
            seed: 2,
            out: 0.032,
            theta: [0.32, TAU - 0.32],
            rows: 10,
            cols: 36,
            tint: (y, theta) => {
              const border = y < 0.49 || theta < 0.44 || theta > TAU - 0.44;
              return border ? sheniWomanPal.trim : sheniWomanPal.mantle;
            },
          }),
          0.04,
        ),
        plainSheet({ from: 1.07, to: 0.98, seed: 0, out: 0.016, rows: 4, cols: 24, flat: true, tint: () => sheniWomanPal.sash }),
      );
      if (!seated) {
        const wKnot = new THREE.SphereGeometry(0.022, 8, 6);
        wKnot.scale(1.1, 0.88, 0.76);
        wKnot.translate(0.068, 1.015, 0.148);
        torsoClothParts.push(normalizeGeo(wKnot, sheniWomanPal.sash));
        for (const [dx, len] of [[-0.014, 0.24], [0.014, 0.29]] as const) {
          const wTail = new THREE.CylinderGeometry(0.011, 0.015, len, 6);
          wTail.translate(0.068 + dx, 1.00 - len * 0.5, 0.152);
          torsoClothParts.push(normalizeGeo(wTail, shade(sheniWomanPal.sash, dx < 0 ? 0.94 : 1.02)));
        }
      }
    } else if (isWoman) {
      // Draped modest shawl over shoulders & gold waist sash (Biblical / Shiloh)
      torsoClothParts.push(
        addClothWeave(
          plainSheet({
            from: 1.476,
            to: 1.10,
            seed: 2,
            out: 0.032,
            rows: 7,
            cols: 36,
            tint: (y) => (y < 1.15 ? GOLD_RGB : LINEN_WARM),
          }),
          0.035,
        ),
        plainSheet({ from: 1.08, to: 0.99, seed: 0, out: 0.016, rows: 4, cols: 24, flat: true, tint: () => GOLD_RGB }),
      );
      if (!seated) {
        const wKnot = new THREE.SphereGeometry(0.022, 8, 6);
        wKnot.scale(1.1, 0.88, 0.76);
        wKnot.translate(0.068, 1.025, 0.148);
        torsoClothParts.push(normalizeGeo(wKnot, GOLD_RGB));
        for (const [dx, len] of [[-0.013, 0.23], [0.013, 0.28]] as const) {
          const wTail = new THREE.CylinderGeometry(0.011, 0.014, len, 6);
          wTail.translate(0.068 + dx, 1.01 - len * 0.5, 0.152);
          torsoClothParts.push(normalizeGeo(wTail, GOLD_RGB));
        }
      }
    } else {
      // Tannaim & historical pilgrims: draped Tallit mantle with crisp paired Techeiles/dark-indigo border stripes + knotted waist sash + 4 corner tzitzis!
      const tallitRgb = isSage || dress === 'civilian_sheni'
        ? LINEN
        : dress === 'civilian_mishkan'
          ? LINEN_WARM
          : dress === 'civilian_ezra'
            ? OCHRE
            : LINEN_WARM;
      const darkIndigo: RGB = linear(0x163663);
      const stripeRgb = TECHEILES;
      const pinStripeRgb = isSage || dress === 'civilian_sheni' || dress === 'civilian_ezra' ? darkIndigo : ARGAMAN;
      const sashRgb = isSage ? darkIndigo : LEATHER;
      torsoClothParts.push(
        addClothWeave(
          plainSheet({
            from: 1.476,
            to: seated ? 0.78 : 0.34,
            seed: 2,
            out: 0.032,
            theta: [0.34, TAU - 0.34],
            rows: 12,
            cols: 36,
            edges: seated ? [] : [0.365, 0.405, 0.425, 0.442, 0.460, 0.474],
            tint: (y, theta) => {
              const mainBand = !seated && y > 0.365 && y < 0.405;
              const thinPair = !seated && ((y > 0.425 && y < 0.442) || (y > 0.460 && y < 0.474));
              const vertBorder = Math.abs(theta - 0.44) < 0.08 || Math.abs(theta - (TAU - 0.44)) < 0.08;
              if (mainBand || vertBorder) return stripeRgb;
              if (thinPair) return pinStripeRgb;
              return tallitRgb;
            },
          }),
          0.04,
        ),
        plainSheet({ from: 1.06, to: 0.98, seed: 0, out: 0.015, rows: 4, cols: 22, flat: true, tint: () => sashRgb }),
      );
      if (!seated) {
        for (const s of [-1, 1]) {
          for (const [dz, col] of [[-0.014, SHIRT_WHITE], [0.006, TECHEILES], [0.024, SHIRT_WHITE]] as const) {
            const tz = new THREE.CylinderGeometry(0.0065, 0.010, 0.18, 6);
            tz.translate(s * 0.215, 0.25, 0.05 + dz);
            torsoClothParts.push(normalizeGeo(tz, col));
          }
        }
        // Sculpted waist-sash knot + asymmetric hanging woven sash ends
        const sKnot = new THREE.SphereGeometry(0.024, 8, 6);
        sKnot.scale(1.15, 0.88, 0.76);
        sKnot.translate(0.062, 1.015, 0.152);
        torsoClothParts.push(normalizeGeo(sKnot, sashRgb));
        for (const [dx, len, dz] of [[-0.014, 0.26, 0.004], [0.016, 0.32, 0.001]] as const) {
          const tail = new THREE.CylinderGeometry(0.012, 0.016, len, 6);
          tail.translate(0.062 + dx, 1.00 - len * 0.5, 0.155 + dz);
          torsoClothParts.push(normalizeGeo(tail, shade(sashRgb, dx < 0 ? 0.92 : 1.04)));
        }
      }
    }
  }

  for (const p of torsoClothParts) p.translate(0, -TORSO_PIVOT_Y, 0);
  for (const p of torsoGoldParts) p.translate(0, -TORSO_PIVOT_Y, 0);

  if (seated) {
    // Sculpted anatomical seated lower robe wrapping thighs, knees & shins in front of the throne
    torsoClothParts.push(buildSeatedLowerRobeGeo(isFrumModern ? (isYerushalmi ? yerushalmiGold : modernTrouserRgb) : tunicRgb, dress));
    if (isKGZahav) {
      const meilLap = buildSeatedMeilApronGeo();
      torsoClothParts.push(meilLap.clothGeo);
      torsoGoldParts.push(meilLap.goldGeo);
    }
  }

  // -------------------------------------------------------------------------
  // 2. SCULPTED ANATOMICAL HEAD (`plainHead` from `kohanim.ts`!)
  // -------------------------------------------------------------------------
  const headClothParts: THREE.BufferGeometry[] = [];
  const headAccentParts: THREE.BufferGeometry[] = [];
  const headGoldParts: THREE.BufferGeometry[] = [];

  const turbanType = isKGZahav || isKGLavan ? 'mitznefes' : isKohen ? 'migbaas' : 'levi';
  const turbanCloth = isKohen
    ? LINEN
    : isLevi
      ? LEVI_CLOTH
      : dress === 'civilian_rishon'
        ? OCHRE
        : LINEN_WARM;
  const beardLen = isWoman || isChild
    ? 0
    : isKGZahav || isKGLavan || isSage || elder || isChassidish || isYerushalmi || isBrisk || isChazonIsh
      ? 0.078
      : isFrumModern
        ? (modernStyle === 'chabad' ? 0.064 : isFlatHat ? 0.056 : isSefardi ? 0.034 : isDatiLeumi ? 0.026 : 0.018)
        : 0.042;

  const [cranium, eyesAndBeard, neck, turban] = plainHead({
    skin,
    hair,
    beard: beardLen,
    turban: turbanType,
    cloth: turbanCloth,
    accent: isLevi || isSage ? TECHEILES : undefined,
  }) as [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry];

  tagHeadSurf(cranium, skin, hair);
  if (!isWoman && !isChild) warmCheeksAndEars(cranium);
  tagSurf(neck, SURF_SKIN);
  if (isWoman || isChild) {
    cleanBeardlessFace(cranium, skin, hair);
    // Rebuild crisp eyes with a subtle dark limbal ring WITHOUT beard geometry for women & children!
    eyesAndBeard.dispose();
    const eyeOnly = new Sculpt();
    for (const s of [-1, 1]) {
      eyeOnly.blob(place(s * 0.0315, -0.0004, 0.0884, 0.0135, 0.0135, 0.0135), 8, [0.56, 0.53, 0.49]);
      eyeOnly.blob(place(s * 0.0315, -0.0002, 0.0978, 0.0064, 0.0064, 0.0038), 8, [0.018, 0.014, 0.012]);
      eyeOnly.blob(place(s * 0.0315, -0.0002, 0.0992, 0.0048, 0.0048, 0.0036), 8, [0.055, 0.032, 0.020]);
    }
    const eyeGeo = eyeOnly.build();
    tagEyeAndBeardSurf(eyeGeo, true);
    headClothParts.push(cranium, eyeGeo, neck);
  } else {
    tagEyeAndBeardSurf(eyesAndBeard, false);
    headClothParts.push(cranium, eyesAndBeard, neck);
  }

  // Headwear matching era & halachah!
  if (isFrumModern) {
    turban.dispose();
    if (isChassidish) {
      headClothParts.push(tagSurf(elder ? buildSpodikGeo(hair) : buildShtreimelGeo(hair), SURF_VELVET));
    } else if (isYerushalmi) {
      headClothParts.push(tagSurf(buildShtreimelGeo(hair), SURF_VELVET));
    } else if (isBrisk) {
      headClothParts.push(tagSurf(buildUpHatGeo(), SURF_VELVET));
    } else if (isFlatHat) {
      headClothParts.push(tagSurf(buildHomburgGeo(), SURF_VELVET));
    } else if (isChazonIsh) {
      headClothParts.push(tagSurf(buildKippahGeo('chazon_ish'), SURF_CLOTH));
    } else if (modernStyle === 'chabad') {
      headClothParts.push(tagSurf(buildBorsalinoGeo(), SURF_VELVET));
    } else if (isBukharian) {
      headClothParts.push(tagSurf(buildKippahGeo('bukharian'), SURF_CLOTH));
    } else if (isTeimani) {
      headClothParts.push(tagSurf(buildKippahGeo('teimani'), SURF_CLOTH));
      // Neat curled Teimani simanim (side peyos).
      for (const s of [-1, 1]) {
        const siman = new THREE.CylinderGeometry(0.011, 0.008, 0.135, 7);
        siman.rotateZ(s * 0.10);
        siman.translate(s * 0.090, -0.036, 0.026);
        headClothParts.push(tagSurf(normalizeGeo(siman, hair), SURF_HAIR));
      }
    } else if (isEthiopian) {
      headClothParts.push(tagSurf(buildKippahGeo('ethiopian'), SURF_CLOTH));
    } else {
      const kippahStyle = isSefardi ? 'sefardi' : modernStyle === 'dati_leumi' ? 'dati_leumi' : 'modox';
      headClothParts.push(tagSurf(buildKippahGeo(kippahStyle), kippahStyle === 'sefardi' ? SURF_VELVET : SURF_CLOTH));
    }
  } else if (isKing) {
    turban.dispose();
    const crown = buildRoyalCrownGeo();
    headAccentParts.push(crown.clothGeo);
    headGoldParts.push(crown.goldGeo);
  } else if (dress === 'woman_modern') {
    turban.dispose();
    const headStyle = womanVariant % 3;
    if (headStyle === 0) {
      headClothParts.push(buildModernTichelGeo(modernWomanPal.head, modernWomanPal.accent));
    } else if (headStyle === 1) {
      headClothParts.push(buildModernBeretGeo(modernWomanPal.head, modernWomanPal.accent, modernWomanPal.hair));
    } else {
      headClothParts.push(tagSurf(buildModernSheitelGeo(modernWomanPal.hair), SURF_HAIR));
    }
  } else if (dress === 'woman_sheni') {
    turban.dispose();
    headClothParts.push(buildHeadVeilGeo(sheniWomanPal.veil, sheniWomanPal.trim));
  } else if (isWoman) {
    turban.dispose();
    headClothParts.push(buildHeadVeilGeo(LINEN_WARM, GOLD_RGB));
  } else if (dress === 'child_modern') {
    turban.dispose();
    const kipah = new THREE.SphereGeometry(0.094, 14, 10, 0, TAU, 0, Math.PI * 0.46);
    kipah.translate(0, 0.038, -0.012);
    headClothParts.push(normalizeGeo(kipah, SUIT_BLACK));
  } else if (dress === 'child_sheni') {
    turban.dispose();
    const cap = new THREE.SphereGeometry(0.096, 14, 10, 0, TAU, 0, Math.PI * 0.48);
    cap.translate(0, 0.034, -0.008);
    headClothParts.push(tagSurf(normalizeGeo(cap, LINEN_WARM), SURF_CLOTH));
  } else {
    headClothParts.push(turban);
    if (isKGZahav) {
      // Gleaming curved golden Tzitz with beveled upper/lower rims & P'til Techeiles tie cord around the Mitznefes (Shemos 28:36–37)
      const tzitz = new Sculpt();
      const tzitzPts = Array.from({ length: 15 }, (_, i) => {
        const a = THREE.MathUtils.lerp(-1.45, 1.45, i / 14);
        return v3(Math.sin(a) * 0.086, 0.056, Math.cos(a) * 0.102 - 0.002);
      });
      tzitz.tube(tzitzPts, () => 0.0105, 6, { color: () => GOLD_RGB });
      for (const dy of [-0.010, 0.010]) {
        tzitz.tube(tzitzPts.map((q) => v3(q.x, q.y + dy, q.z + 0.0015)), () => 0.0022, 5, { color: () => shade(GOLD_RGB, 1.08) });
      }
      headGoldParts.push(tzitz.build());
      const ptil = new Sculpt();
      ptil.tube(
        Array.from({ length: 17 }, (_, i) => {
          const a = THREE.MathUtils.lerp(1.42, TAU - 1.42, i / 16);
          return v3(Math.sin(a) * 0.090, 0.054 - 0.016 * Math.sin((i / 16) * Math.PI), Math.cos(a) * 0.104 - 0.004);
        }),
        () => 0.0038,
        5,
        { color: () => TECHEILES },
      );
      headAccentParts.push(ptil.build());
    }
  }

  for (const p of headClothParts) p.translate(0, SKULL_ABOVE_NECK, 0);
  for (const p of headAccentParts) p.translate(0, SKULL_ABOVE_NECK, 0);
  for (const p of headGoldParts) p.translate(0, SKULL_ABOVE_NECK, 0);

  // -------------------------------------------------------------------------
  // 3. DRAPED CLOTH SLEEVES + 5-FINGERED SCULPTED HANDS + SCULPTED BARE FEET
  // -------------------------------------------------------------------------
  const sleeveRgb = isKGZahav
    ? LINEN
    : isFrumModern
      ? (isDatiLeumi ? SHIRT_WHITE : modernJacketRgb)
      : dress === 'woman_modern'
        ? modernWomanPal.jacket
        : tunicRgb;
  const cuffRgb = isFrumModern ? (isDatiLeumi ? undefined : modernShirtRgb) : isKing ? GOLD_RGB : undefined;
  const upperArm = buildDrapedSleeveGeo(sleeveRgb, true, undefined, isFrumModern || dress === 'woman_modern');
  const forearm = buildDrapedSleeveGeo(sleeveRgb, false, cuffRgb, isFrumModern || dress === 'woman_modern');

  // `plainHand` points fingers along +Z; rotate +PI/2 around X so fingers hang naturally along -Y!
  const leftHand = tagSurf(plainHand('relaxed', true, skin), SURF_SKIN);
  leftHand.rotateX(Math.PI / 2);
  leftHand.translate(0, -MAN.foreArm, 0);
  const rightHand = tagSurf(plainHand('relaxed', false, skin), SURF_SKIN);
  rightHand.rotateX(Math.PI / 2);
  rightHand.translate(0, -MAN.foreArm, 0);

  // `plainFoot` has sole at y = 0; translate relative to knee joint (y = TORSO_PIVOT_Y - KNEE_DROP) and bind to shin bones 9/10.
  const leftFoot = tagSurf(plainFoot(true, skin), SURF_SKIN);
  const rightFoot = tagSurf(plainFoot(false, skin), SURF_SKIN);
  if (seated) {
    leftFoot.rotateY(0.12);
    leftFoot.translate(0, -(TORSO_PIVOT_Y - KNEE_DROP), 0.48);
    rightFoot.rotateY(-0.12);
    rightFoot.translate(0, -(TORSO_PIVOT_Y - KNEE_DROP), 0.48);
  } else {
    leftFoot.translate(0, -(TORSO_PIVOT_Y - KNEE_DROP), 0);
    rightFoot.translate(0, -(TORSO_PIVOT_Y - KNEE_DROP), 0);
  }

  const trouserLeg = !seated && (isFrumModern || dress === 'child_modern') ? buildTrouserLegGeo(isFrumModern ? modernTrouserRgb : SUIT_BLACK) : null;

  const torsoSurf = (isKapoteCoat || isKing) ? SURF_SILK : SURF_CLOTH;
  const torsoMerged = tagSurf(mergeParts(torsoClothParts), torsoSurf);
  tagSurf(upperArm, torsoSurf);
  tagSurf(forearm, torsoSurf);
  // Bone indices: 0=root, 1=torso, 2=head, 3=leftArm, 4=leftForearm, 5=rightArm, 6=rightForearm, 7=leftLeg, 8=rightLeg, 9=leftShin, 10=rightShin
  const clothSkinnedParts: { geo: THREE.BufferGeometry; bone: number }[] = [
    { geo: torsoMerged, bone: 1 },
    { geo: upperArm, bone: 3 },
    { geo: upperArm.clone(), bone: 5 },
    { geo: forearm, bone: 4 },
    { geo: forearm.clone(), bone: 6 },
    { geo: leftHand, bone: 4 },
    { geo: rightHand, bone: 6 },
    { geo: leftFoot, bone: 9 },
    { geo: rightFoot, bone: 10 },
  ];
  if (headAccentParts.length) {
    clothSkinnedParts.push({ geo: mergeParts(headAccentParts), bone: 2 });
  }
  if (trouserLeg) {
    clothSkinnedParts.push(
      { geo: trouserLeg, bone: 7 },
      { geo: trouserLeg.clone(), bone: 8 },
    );
  }

  const goldSkinnedParts: { geo: THREE.BufferGeometry; bone: number }[] = [];
  if (torsoGoldParts.length) goldSkinnedParts.push({ geo: mergeParts(torsoGoldParts), bone: 1 });
  if (headGoldParts.length) goldSkinnedParts.push({ geo: mergeParts(headGoldParts), bone: 2 });

  return {
    clothGeo: mergeSkinnedParts(clothSkinnedParts, seated, true),
    headClothGeo: mergeSkinnedParts([{ geo: mergeParts(headClothParts), bone: 2 }], seated, true),
    goldGeo: goldSkinnedParts.length ? mergeSkinnedParts(goldSkinnedParts, seated, false) : null,
  };
}

/** Build a museum-grade anatomical, gravity-draped 3D human figure sharing cached skinned geometries (1–2 draw calls). */
/**
 * Hishtachavayah: falling on the face with the arms and legs stretched out (II Divrei HaYamim 7:3; Yechezkel 43:3).
 * `amount` 0 is the neutral standing pose, 1 is lying face down. The end pose was measured on the rig (standing
 * figures only): chest, forehead, hands and toes end 0.00 to 0.05 m above the floor, the head leans toward the
 * pavement and never back, and nothing sinks below the floor. The caller must reset the pose each frame, because
 * this also moves the leg joints down to the hips' new height.
 */
export function applyProstrationPose(
  rig: Pick<DetailedHumanRig, 'torso' | 'head' | 'leftArm' | 'rightArm' | 'leftForearm' | 'rightForearm' | 'leftLeg' | 'rightLeg'>
    & Partial<Pick<DetailedHumanRig, 'leftShin' | 'rightShin'>>,
  amount: number,
): void {
  const k = THREE.MathUtils.clamp(amount, 0, 1);
  const mix = THREE.MathUtils.lerp;
  // While falling, the hips stay high enough that the hem of the robe and the feet never dip into the floor.
  const fall = k * Math.PI / 2;
  const lift = Math.cos(fall) + 0.12 * Math.sin(2 * fall);
  rig.torso.position.y = 0.17 + (HIP_PIVOT_Y - 0.17) * lift;
  rig.torso.rotation.x = fall;
  rig.head.rotation.x = mix(0, 0.3, k);
  // The arms reach forward past the head, a little apart, with the hands near the pavement.
  rig.leftArm.rotation.x = mix(0, -3.04, k);
  rig.rightArm.rotation.x = mix(0, -3.04, k);
  rig.leftArm.rotation.z = mix(0, 0.14, k);
  rig.rightArm.rotation.z = mix(0, -0.14, k);
  rig.leftForearm.rotation.x = mix(-0.18, 0, k);
  rig.rightForearm.rotation.x = mix(-0.18, 0, k);
  // The legs stretch straight back at the height of the hips.
  for (const leg of [rig.leftLeg, rig.rightLeg]) {
    leg.position.y = 0.18 + (HIP_PIVOT_Y - 0.18) * lift;
    leg.rotation.x = mix(0, 1.64, k);
  }
  if (rig.leftShin) rig.leftShin.rotation.x = 0;
  if (rig.rightShin) rig.rightShin.rotation.x = 0;
}

export function buildDetailedHuman(
  bank: HumanAssetBank,
  dress: DetailedDress,
  opts: { elder?: boolean; beardShade?: 'dark' | 'brown' | 'grey'; seated?: boolean; modernStyle?: ModernStyle; seed?: number } = {},
): DetailedHumanRig {
  const root = new THREE.Group();
  const isChild = dress === 'child_shmuel' || dress === 'child_sheni' || dress === 'child_modern';
  const isKG = dress === 'kohen_gadol_zahav' || dress === 'kohen_gadol_lavan';
  const elder = opts.elder ?? (isKG || dress === 'tanna_sage');
  const beardShade = opts.beardShade ?? (elder ? 'grey' : 'dark');
  const seated = Boolean(opts.seated);
  const modernStyle: ModernStyle = opts.modernStyle
    ?? (dress === 'civilian_shlishi_frum' ? MODERN_STYLES[modernStyleCounter++ % MODERN_STYLES.length]! : 'chabad');
  const womanVariant = dress === 'woman_modern'
    ? (opts.seed !== undefined ? ((Math.floor(opts.seed) % WOMAN_MODERN_PALETTES.length) + WOMAN_MODERN_PALETTES.length) % WOMAN_MODERN_PALETTES.length : (elder ? 1 : 0))
    : dress === 'woman_sheni'
      ? (opts.seed !== undefined ? ((Math.floor(opts.seed) % WOMAN_SHENI_PALETTES.length) + WOMAN_SHENI_PALETTES.length) % WOMAN_SHENI_PALETTES.length : (elder ? 1 : 0))
      : 0;

  // Distinct men and women of one crowd: the seed fixes skin and hair, and the Kohen Gadol keeps his own.
  const complexion = isKG ? 0 : complexionOf(opts.seed);
  // A caller who names the beard shade has chosen the hair, and a child has none to vary: only skin varies for them.
  const set = bank.getDressSet(dress, elder, beardShade, seated, modernStyle, womanVariant, complexion, opts.beardShade === undefined);

  // Soft ground contact shadow
  const shadow = new THREE.Mesh(bank.getShadowGeo(), bank.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.015, seated ? 0.36 : 0);
  if (isChild) shadow.scale.setScalar(0.68);
  root.add(shadow);

  // 11-bone skeleton matching the exact anatomical limb + knee pivots (indices 0..8 preserved)
  const rootBone = new THREE.Bone();
  const torso = new THREE.Bone();
  torso.position.y = seated ? SEATED_TORSO_Y : TORSO_PIVOT_Y;
  rootBone.add(torso);

  const head = new THREE.Bone();
  head.position.y = HEAD_PIVOT_Y;
  torso.add(head);

  const leftArm = new THREE.Bone();
  leftArm.position.set(SHOULDER_X - 0.018, SHOULDER_Y, SHOULDER_Z);
  torso.add(leftArm);
  const leftForearm = new THREE.Bone();
  leftForearm.position.set(0, -MAN.upperArm, 0);
  leftArm.add(leftForearm);

  const rightArm = new THREE.Bone();
  rightArm.position.set(-(SHOULDER_X - 0.018), SHOULDER_Y, SHOULDER_Z);
  torso.add(rightArm);
  const rightForearm = new THREE.Bone();
  rightForearm.position.set(0, -MAN.upperArm, 0);
  rightArm.add(rightForearm);

  const leftLeg = new THREE.Bone();
  leftLeg.position.set(seated ? 0.115 : 0.098, TORSO_PIVOT_Y, 0);
  rootBone.add(leftLeg);
  const leftShin = new THREE.Bone();
  leftShin.position.set(0, -KNEE_DROP, 0);
  leftLeg.add(leftShin);

  const rightLeg = new THREE.Bone();
  rightLeg.position.set(seated ? -0.115 : -0.098, TORSO_PIVOT_Y, 0);
  rootBone.add(rightLeg);
  const rightShin = new THREE.Bone();
  rightShin.position.set(0, -KNEE_DROP, 0);
  rightLeg.add(rightShin);

  const bones = [rootBone, torso, head, leftArm, leftForearm, rightArm, rightForearm, leftLeg, rightLeg, leftShin, rightShin];
  const skeleton = new THREE.Skeleton(bones, (seated ? SEATED_BIND_INVERSES : STANDING_BIND_INVERSES) as THREE.Matrix4[]);

  const clothMesh = new THREE.SkinnedMesh(set.clothGeo, bank.clothMat);
  clothMesh.bind(skeleton, new THREE.Matrix4());
  clothMesh.boundingBox = HUMAN_BOUNDS_BOX.clone();
  clothMesh.boundingSphere = HUMAN_BOUNDS_SPHERE.clone();
  bank.registerMesh(clothMesh);
  root.add(rootBone, clothMesh);

  const headClothMesh = new THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>(set.headClothGeo, bank.clothMat);
  headClothMesh.name = 'proc-head-cloth';
  headClothMesh.bind(skeleton, new THREE.Matrix4());
  headClothMesh.boundingBox = HUMAN_BOUNDS_BOX.clone();
  headClothMesh.boundingSphere = HUMAN_BOUNDS_SPHERE.clone();
  headClothMesh.onBeforeRender = skipShadowHeadInNormalPass;
  headClothMesh.onAfterRender = restoreShadowHeadRange;
  bank.registerMesh(headClothMesh);
  root.add(headClothMesh);

  if (set.goldGeo) {
    const goldMesh = new THREE.SkinnedMesh(set.goldGeo, bank.goldMat);
    goldMesh.bind(skeleton, new THREE.Matrix4());
    goldMesh.boundingBox = HUMAN_BOUNDS_BOX.clone();
    goldMesh.boundingSphere = HUMAN_BOUNDS_SPHERE.clone();
    bank.registerMesh(goldMesh);
    root.add(goldMesh);
  }

  const isWomanDress = dress === 'woman_shiloh' || dress === 'woman_sheni' || dress === 'woman_modern';
  const isKingDress = dress === 'king_shlomo' || dress === 'king_agrippas';
  const seedVal = opts.seed ?? 1.0;
  const hairRgbForDress: RGB = isWomanDress
    ? (dress === 'woman_modern' ? WOMAN_MODERN_PALETTES[womanVariant % WOMAN_MODERN_PALETTES.length]!.hair : HAIR_WOMAN)
    : beardShade === 'grey' || elder
      ? HAIR_GREY
      : beardShade === 'brown'
        ? HAIR_BROWN
        : HAIR_DARK;
  let headModel: SculptedHeadTarget['model'] = 'human_head_male_sculpt';
  let headRole: SculptedHeadTarget['role'] = 'story_man';
  let headSkin: SculptedHeadSkin = elder ? 'elder' : 'sephardi';
  let headBeard = elder ? 'beard_long_sculpt' : 'beard_full_sculpt';
  let headHw = 'headwear_turban_sculpt';
  let headOffset: readonly [number, number, number] = [0, SKULL_ABOVE_NECK - 0.039, 0.004];
  let headScale = 1.0;
  if (isWomanDress) {
    headModel = 'human_head_woman_sculpt';
    headRole = 'story_woman';
    headSkin = 'woman';
    headBeard = 'none';
    headOffset = [0, SKULL_ABOVE_NECK - 0.028, 0.004];
    headHw = dress === 'woman_modern'
      ? (['headwear_tichel_sculpt', 'headwear_beret_sculpt', 'headwear_sheitel_sculpt'][womanVariant % 3]!)
      : 'headwear_tichel_sculpt';
  } else if (isChild) {
    headModel = 'human_head_child_sculpt';
    headRole = 'story_child';
    headSkin = 'woman';
    headBeard = 'none';
    headOffset = [0, SKULL_ABOVE_NECK - 0.040, 0.004];
    headScale = 1.12;
    headHw = dress === 'child_modern' ? 'headwear_serugah_sculpt' : 'none';
  } else if (isKG) {
    headSkin = 'gadol';
    headBeard = 'beard_long_sculpt';
    headHw = 'headwear_mitznefes_sculpt';
  } else if (dress === 'kohen') {
    headSkin = 'kohen';
    headBeard = elder ? 'beard_long_sculpt' : 'beard_full_sculpt';
    headHw = 'headwear_migbaat_sculpt';
  } else if (dress === 'levi') {
    headSkin = 'sephardi';
    headBeard = 'beard_sephardi_sculpt';
    headHw = 'headwear_turban_sculpt';
  } else if (isKingDress) {
    headSkin = 'sephardi';
    headBeard = 'beard_full_sculpt';
    headHw = 'none';
  } else if (dress === 'civilian_shlishi_frum') {
    if (modernStyle === 'chassidish' || modernStyle === 'yerushalmi') {
      headSkin = elder ? 'elder' : 'ashkenazi';
      headBeard = elder ? 'beard_long_sculpt' : 'beard_chassidic_sculpt';
      headHw = 'headwear_shtreimel_sculpt';
    } else if (modernStyle === 'brisk' || modernStyle === 'flat_hat' || modernStyle === 'chabad') {
      headSkin = elder ? 'elder' : 'ashkenazi';
      headBeard = modernStyle === 'chabad' ? 'beard_full_sculpt' : 'beard_neat_sculpt';
      headHw = 'headwear_borsalino_sculpt';
    } else if (modernStyle === 'bukharian') {
      headSkin = 'sephardi';
      headBeard = 'beard_sephardi_sculpt';
      headHw = 'headwear_bukharian_sculpt';
    } else if (modernStyle === 'teimani') {
      headSkin = 'teimani';
      headBeard = 'beard_teimani_sculpt';
      headHw = 'headwear_serugah_sculpt';
    } else if (modernStyle === 'ethiopian') {
      headSkin = 'ethiopian';
      headBeard = 'beard_ethiopian_sculpt';
      headHw = 'headwear_serugah_sculpt';
    } else if (modernStyle === 'sefardi' || modernStyle === 'sefardi_chacham') {
      headSkin = elder ? 'elder' : 'sephardi';
      headBeard = modernStyle === 'sefardi_chacham' ? 'beard_full_sculpt' : 'beard_sephardi_sculpt';
      headHw = 'headwear_serugah_sculpt';
    } else {
      headSkin = elder ? 'elder' : 'ashkenazi';
      headBeard = modernStyle === 'chazon_ish' ? 'beard_full_sculpt' : 'beard_neat_sculpt';
      headHw = 'headwear_serugah_sculpt';
    }
  }
  // The sculpted meshes cast no shadow. The plain head goes on casting it while they cover it.
  let plainHeadMat = headClothMesh.material;
  const headTarget: SculptedHeadTarget = {
    parent: head,
    model: headModel,
    role: headRole,
    skin: headSkin,
    beard: headBeard,
    headwear: headHw,
    hairRgb: hairRgbForDress,
    offset: headOffset,
    scale: headScale,
    seed: seedVal,
    onActiveChange(active) {
      const worn = headClothMesh.material;
      if (active && worn !== bank.headShadowMat) {
        // Not always `bank.clothMat`: WebGPU and some stories put their own version on the mesh.
        plainHeadMat = worn;
        headClothMesh.material = bank.headShadowMat;
      } else if (!active && worn === bank.headShadowMat) headClothMesh.material = plainHeadMat;
    },
  };
  sculptedHeadTargets.set(head, headTarget);
  bank.registerSculptedHead(headTarget);

  const handHold = new THREE.Group();
  handHold.position.set(0, -(MAN.foreArm + 0.04), 0.07);
  rightForearm.add(handHold);

  const leftHandHold = new THREE.Group();
  leftHandHold.position.set(0, -(MAN.foreArm + 0.04), 0.07);
  leftForearm.add(leftHandHold);

  const shoulderHold = new THREE.Group();
  shoulderHold.position.set(-SHOULDER_X, SHOULDER_Y + 0.16, 0.02);
  torso.add(shoulderHold);

  if (isChild) {
    root.scale.setScalar(0.64);
  } else if (!isKG && opts.seed !== undefined) {
    const hash = Math.abs(Math.sin(opts.seed * 12.9898 + 78.233) * 43758.5453) % 1;
    const hash2 = Math.abs(Math.sin(opts.seed * 39.3468 + 11.135) * 24634.6345) % 1;
    const hScale = 0.96 + 0.09 * hash;
    const wScale = 0.97 + 0.06 * hash2;
    root.scale.set(hScale * wScale, hScale, hScale * wScale);
  }

  return {
    root,
    torso,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    handHold,
    leftHandHold,
    shoulderHold,
    skeleton,
  };
}

/**
 * Safely tint ONLY garment cloth vertices (`aSurf < 0.1`, i.e. `SURF_CLOTH`) on a `DetailedHumanRig`
 * without altering skin, face, lips, eyes, hair, beards, leather, or dyed blue/purple stripes, while
 * keeping `bank.clothMat` intact so `onBeforeCompile`, `TB_NO_POINT_LIGHTS`, and WebGPU TSL stay in sync.
 */
export function applySafeClothTint(
  root: THREE.Object3D,
  baseMat: THREE.Material,
  tintHexOrRgb: number | readonly [number, number, number],
  cache: Map<string, THREE.BufferGeometry>,
  onAllocated: (geo: THREE.BufferGeometry) => void,
  mode: 'multiply' | 'recolor' = 'multiply',
): void {
  const cTmp = typeof tintHexOrRgb === 'number' ? new THREE.Color(tintHexOrRgb) : null;
  const tr = cTmp ? cTmp.r : (tintHexOrRgb as readonly [number, number, number])[0];
  const tg = cTmp ? cTmp.g : (tintHexOrRgb as readonly [number, number, number])[1];
  const tb = cTmp ? cTmp.b : (tintHexOrRgb as readonly [number, number, number])[2];
  const tintKey = typeof tintHexOrRgb === 'number' ? `h${tintHexOrRgb}` : `${tr.toFixed(3)},${tg.toFixed(3)},${tb.toFixed(3)}`;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.SkinnedMesh) || obj.material !== baseMat) return;
    const srcGeo = obj.geometry;
    const colorAttr = srcGeo.getAttribute('color');
    if (!colorAttr) return;
    const surfAttr = srcGeo.getAttribute('aSurf');
    const key = `${srcGeo.uuid}:${mode}:${tintKey}`;
    let dyed = cache.get(key);
    if (!dyed) {
      const cloned = srcGeo.clone();
      const c = cloned.getAttribute('color') as THREE.BufferAttribute;
      for (let k = 0; k < c.count; k++) {
        // Strictly cloth vertices only (never skin 0.6, hair/beard 0.8, eyes 1.0, velvet 0.4, or silk 0.2).
        if (surfAttr && surfAttr.getX(k) >= 0.1) continue;
        const r = c.getX(k), g = c.getY(k), b = c.getZ(k);
        // Preserve techeiles/indigo/argaman accent stripes and dark leather belts.
        const isBlueStripe = b > r + 0.08 && b > 0.22;
        const isDarkLeather = r < 0.22 && g < 0.16 && b < 0.10;
        if (isBlueStripe || isDarkLeather) continue;
        if (mode === 'recolor') {
          const isNeutralOrWarmRobe = r > 0.25 && ((r > 0.45 && g > 0.40 && b > 0.30) || (r - g > 0.14));
          if (!isNeutralOrWarmRobe) continue;
          const lum = Math.max(0.45, Math.min(1.05, 0.30 * r + 0.58 * g + 0.12 * b));
          c.setXYZ(k, lum * tr * 1.15, lum * tg * 1.15, lum * tb * 1.15);
        } else {
          if (!(b > 0.38 && g > 0.44 && r > 0.46 && (r - b) < 0.32)) continue;
          c.setXYZ(k, r * tr, g * tg, b * tb);
        }
      }
      c.needsUpdate = true;
      cache.set(key, cloned);
      onAllocated(cloned);
      dyed = cloned;
    }
    obj.geometry = dyed;
  });
}
