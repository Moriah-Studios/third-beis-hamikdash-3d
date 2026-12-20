/**
 * Lazy Near-Camera Hero Pool for Har HaBayis.
 *
 * Promotes up to 8 closest visible standing/walking Har HaBayis figures within
 * 10.5 m (12.0 m release hysteresis) on `high` (`lite` GLBs) and `ultra` (`hd` GLBs)
 * to Loop-subdivided, dual-bone-skinned sculpted hero characters from `public/models/{lite,hd}/`,
 * paired with:
 *   - Heritage-matched photorealistic cylindrical face textures (Ashkenazi, Sefardi/Mizrachi,
 *     Teimani/Ethiopian, Elder Sage, Levantine, Woman) loaded lazily on first promotion.
 *   - Multi-layer alpha-tested hair-card beards mounted on `socket_beard` with feathered
 *     strand fibers fading seamlessly into the face scan.
 *   - Community-authentic Klal Yisrael headwear mounted on `socket_headwear` (Borsalino,
 *     Homburg, Shtreimel + peyos, Spodik + peyos, velvet Kippah, knitted Serugah, Bukharian
 *     gold-trimmed pillbox cap, Sefardi Chacham cap, Teimani embroidered cap, Ethiopian white
 *     cap, Judean turban, and modest women's Tichel / Sheitel / Beret / Habesha scarf).
 *   - Handheld staff strictly for `ish_har_habayis` (Middos 1:2) on `socket_hand_r`.
 *
 * `0` bytes loaded at startup; skips loading entirely on `ultra_low`, `low`, and `medium`.
 * Every geometry, cloned material, skeleton, lazily loaded texture, and cached hero asset
 * is released cleanly in `dispose()`.
 */
import * as THREE from 'three';
import { AMAH } from '../data/dimensions';
import type { QualityPreset } from '../engine/scene';
import { disposeHeroAsset, loadHeroAsset, type HeroAssetTier } from '../engine/assetLibrary';
import type { Heritage } from './harHabayisLife';

export type SculptedArchetype =
  | 'human_man_sculpt'
  | 'human_elder_sculpt'
  | 'human_woman_sculpt'
  | 'human_child_sculpt';

export const ARCHETYPE_HEIGHT_M: Readonly<Record<SculptedArchetype, number>> = {
  human_man_sculpt: 1.752,
  human_elder_sculpt: 1.70,
  human_woman_sculpt: 1.63,
  human_child_sculpt: 1.18,
};

const ALL_ARCHETYPES: readonly SculptedArchetype[] = [
  'human_man_sculpt',
  'human_elder_sculpt',
  'human_woman_sculpt',
  'human_child_sculpt',
];

const MAX_POOL = 8;
const PROMOTE_DIST_M = 10.5;
const RELEASE_DIST_M = 12.0;
const TAU = Math.PI * 2;

type RGB = readonly [number, number, number];

export interface NearHeroPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly lean: number;
  readonly side: number;
  readonly twist: number;
  readonly nod: number;
  readonly tilt: number;
  readonly breath: number;
  readonly go: number;
  readonly steps: number;
  readonly reach: number;
  readonly lx: number;
  readonly ly: number;
  readonly lz: number;
  readonly rx: number;
  readonly ry: number;
  readonly rz: number;
}

export interface NearHeroPersonInfo {
  readonly personKey: string;
  readonly personaId: string;
  readonly station: string;
  readonly kind: string;
  readonly face: string;
  readonly ageGroup: 'child' | 'youth' | 'adult' | 'elder';
  readonly heritage: Heritage;
  readonly groupStyle: number;
  readonly isWoman: boolean;
  readonly isSacred: boolean;
  readonly size: number;
  readonly widthScale: number;
  readonly stoop: number;
  readonly dye: RGB;
  readonly altColor: RGB;
  readonly skin: RGB;
  readonly hairRgb: RGB;
}

interface PoolSlot {
  archetype: SculptedArchetype;
  tier: HeroAssetTier;
  root: THREE.Group;
  bones: {
    pelvis?: THREE.Object3D;
    spine?: THREE.Object3D;
    head?: THREE.Object3D;
    armL?: THREE.Object3D;
    forearmL?: THREE.Object3D;
    armR?: THREE.Object3D;
    forearmR?: THREE.Object3D;
    legL?: THREE.Object3D;
    legR?: THREE.Object3D;
  };
  socketHeadwear?: THREE.Object3D;
  socketBeard?: THREE.Object3D;
  socketHandR?: THREE.Object3D;
  garmentMat?: THREE.MeshStandardMaterial;
  trimMat?: THREE.MeshStandardMaterial;
  skinMat?: THREE.MeshStandardMaterial;
  defaultFaceMap: THREE.Texture | null;
  limbsMat?: THREE.MeshStandardMaterial;
  clonedMaterials: THREE.Material[];
  skeletons: THREE.Skeleton[];
  headwearMesh: THREE.Object3D | null;
  headwearKey: string;
  beardGroup: THREE.Group | null;
  beardMatCore: THREE.MeshStandardMaterial | null;
  beardMatWisp: THREE.MeshStandardMaterial | null;
  beardKey: string;
  propMesh: THREE.Object3D | null;
  propKey: string;
  personKey: string | null;
  distM: number;
  touched: boolean;
}

interface HairCardAssets {
  albedo: THREE.CanvasTexture;
  alphaDense: THREE.CanvasTexture;
  alphaWisp: THREE.CanvasTexture;
  normal: THREE.DataTexture;
  geoms: Map<string, { core: THREE.BufferGeometry; wisp: THREE.BufferGeometry; simanim?: THREE.BufferGeometry }>;
}

export interface NearHeroPool {
  setQuality(q: QualityPreset): void;
  setModern(modern: boolean): void;
  beginFrame(elapsed: number, modern: boolean): void;
  updateCandidate(person: NearHeroPersonInfo, pose: NearHeroPose, viewDistM: number, visible: boolean): boolean;
  endFrame(): void;
  dispose(): void;
}

const linearColor = (rgb: RGB, out: THREE.Color): THREE.Color => out.setRGB(rgb[0], rgb[1], rgb[2]);

function tierForQuality(q: QualityPreset): HeroAssetTier | null {
  if (q === 'ultra') return 'hd';
  if (q === 'high') return 'lite';
  return null;
}

function archetypeFor(p: NearHeroPersonInfo): SculptedArchetype {
  if (p.ageGroup === 'child') return 'human_child_sculpt';
  if (p.isWoman) return 'human_woman_sculpt';
  if (p.ageGroup === 'elder') return 'human_elder_sculpt';
  return 'human_man_sculpt';
}

function isEligibleKind(kind: string): boolean {
  return kind !== 'seated' && kind !== 'grounded' && kind !== 'sacredSeated';
}

/** Generate a crisp 512x512 combed beard fiber albedo, dense/feathered alpha maps, and normal map (browser only). */
function createBeardHairCardAssets(): HairCardAssets | null {
  if (typeof document === 'undefined') return null;
  const size = 512;
  const makeCanvas = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return [c, c.getContext('2d')!] as const;
  };
  const [albedoC, aCtx] = makeCanvas();
  const [denseC, dCtx] = makeCanvas();
  const [wispC, wCtx] = makeCanvas();

  // Soft neutral combed hair fiber base tinted per person via material.color
  aCtx.fillStyle = '#9a9088';
  aCtx.fillRect(0, 0, size, size);
  dCtx.fillStyle = '#000000';
  dCtx.fillRect(0, 0, size, size);
  wCtx.fillStyle = '#000000';
  wCtx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Draw overlapping curved strands running vertically downward (V=0 root -> V=1 feathered tip)
  for (let i = 0; i < 640; i++) {
    const x0 = rand() * size;
    const wave = (rand() - 0.5) * 14;
    const thick = 1.1 + rand() * 2.1;
    const shadeVal = Math.round(135 + rand() * 115);
    const len = size * (0.68 + rand() * 0.34);

    aCtx.strokeStyle = `rgb(${shadeVal},${Math.round(shadeVal * 0.96)},${Math.round(shadeVal * 0.91)})`;
    aCtx.lineWidth = thick;
    aCtx.beginPath();
    aCtx.moveTo(x0, 0);
    aCtx.quadraticCurveTo(x0 + wave, len * 0.52, x0 + wave * 0.4, len);
    aCtx.stroke();

    const gradD = dCtx.createLinearGradient(0, 0, 0, len);
    gradD.addColorStop(0, 'rgba(255,255,255,0.0)');
    gradD.addColorStop(0.14, 'rgba(255,255,255,0.92)');
    gradD.addColorStop(0.76, 'rgba(255,255,255,0.84)');
    gradD.addColorStop(1, 'rgba(255,255,255,0.0)');
    dCtx.strokeStyle = gradD;
    dCtx.lineWidth = thick * 1.35;
    dCtx.beginPath();
    dCtx.moveTo(x0, 0);
    dCtx.quadraticCurveTo(x0 + wave, len * 0.52, x0 + wave * 0.4, len);
    dCtx.stroke();

    if (i % 2 === 0) {
      const gradW = wCtx.createLinearGradient(0, 0, 0, len);
      gradW.addColorStop(0, 'rgba(255,255,255,0.0)');
      gradW.addColorStop(0.22, 'rgba(255,255,255,0.62)');
      gradW.addColorStop(0.80, 'rgba(255,255,255,0.45)');
      gradW.addColorStop(1, 'rgba(255,255,255,0.0)');
      wCtx.strokeStyle = gradW;
      wCtx.lineWidth = thick * 1.1;
      wCtx.beginPath();
      wCtx.moveTo(x0, 0);
      wCtx.quadraticCurveTo(x0 + wave * 1.3, len * 0.5, x0 + wave * 0.55, len);
      wCtx.stroke();
    }
  }

  // Derive horizontal tangent-space normal bumps from vertical strand luminance
  const img = aCtx.getImageData(0, 0, size, size).data;
  const nData = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xl = (x - 1 + size) % size;
      const xr = (x + 1) % size;
      const gx = (img[(y * size + xl) * 4]! - img[(y * size + xr) * 4]!) / 255;
      const nx = gx * 2.2;
      const ny = 0;
      const inv = 1 / Math.hypot(nx, ny, 1);
      const o = (y * size + x) * 4;
      nData[o] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      nData[o + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      nData[o + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nData[o + 3] = 255;
    }
  }
  const normal = new THREE.DataTexture(nData, size, size, THREE.RGBAFormat);
  normal.wrapS = THREE.RepeatWrapping;
  normal.wrapT = THREE.ClampToEdgeWrapping;
  normal.colorSpace = THREE.NoColorSpace;
  normal.needsUpdate = true;

  const prep = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return {
    albedo: prep(albedoC, true),
    alphaDense: prep(denseC, false),
    alphaWisp: prep(wispC, false),
    normal,
    geoms: new Map(),
  };
}

/** Build a curved multi-row hair-card shell matching `kohanim.ts` skull jaw proportions. */
function buildBeardCardShell(length: number, fullness: number, depthOff: number, cols = 20, rows = 8): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const s = i / rows;
    for (let j = 0; j <= cols; j++) {
      const u = (j / cols) * 2 - 1;
      const phi = u * 1.24;
    const jawDrop = 1 - u * u * 0.62;
    const topY = -0.064 + Math.abs(u) * 0.042;
    const hang = (0.016 + length * jawDrop) * (1 + 0.14 * Math.sin(u * 17) * s);
    const y = topY - s * (0.046 + hang);
    const wBase = 0.071 + 0.008 * Math.sin(Math.abs(u) * 1.4);
    const radW = wBase * (1 - 0.15 * s * s);
    const radZ = 0.090 + fullness * depthOff * Math.sin(s * Math.PI * 0.85) + 0.003 * Math.sin(phi * 16 + s * 2);
      const x = Math.sin(phi) * radW;
      const z = Math.cos(phi) * radZ - 0.010 * s * s;
      pos.push(x, y, z);
      uv.push(u * 1.2 + 0.5, 1 - s);
      // Roots slightly darker/softer to blend seamlessly into the scanned face stubble
      const k = (0.68 + 0.34 * Math.min(1, s * 1.3)) * (0.85 + 0.15 * Math.cos(phi));
      col.push(k, k, k);
    }
  }
  const stride = cols + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * stride + j;
      idx.push(a, a + stride, a + stride + 1, a, a + stride + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildSimanimGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const c = new THREE.CylinderGeometry(0.007, 0.005, 0.11, 7);
    c.rotateZ(s * 0.08);
    c.translate(s * 0.082, -0.028, 0.020);
    parts.push(c);
  }
  return mergeSimple(parts);
}

function mergeSimple(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vCount = 0;
  let iCount = 0;
  const nonIdx = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    vCount += n.getAttribute('position').count;
    iCount += n.getAttribute('position').count;
    return n;
  });
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  let vo = 0;
  for (const g of nonIdx) {
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const p = g.getAttribute('position');
    const nr = g.getAttribute('normal');
    const u = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++, vo++) {
      pos[vo * 3] = p.getX(i); pos[vo * 3 + 1] = p.getY(i); pos[vo * 3 + 2] = p.getZ(i);
      nor[vo * 3] = nr.getX(i); nor[vo * 3 + 1] = nr.getY(i); nor[vo * 3 + 2] = nr.getZ(i);
      uv[vo * 2] = u ? u.getX(i) : 0; uv[vo * 2 + 1] = u ? u.getY(i) : 0;
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (iCount > 0) out.computeBoundingSphere();
  return out;
}

export function createNearHeroPool(parentGroup: THREE.Group): NearHeroPool {
  const heroGroup = new THREE.Group();
  heroGroup.name = 'har-habayis-near-heroes';
  // `harHabayisLife`'s parent group is scaled by AMAH; undo so hero GLBs sit in real meters.
  heroGroup.scale.setScalar(1 / AMAH);
  parentGroup.add(heroGroup);

  let quality: QualityPreset = 'medium';
  let activeTier: HeroAssetTier | null = null;
  let modern = true;
  let elapsedTime = 0;
  let disposed = false;

  const loading = new Set<string>();
  const failed = new Set<string>();
  const ready = new Set<string>();
  const slots: PoolSlot[] = [];

  // Shared lazy caches disposed cleanly on `dispose()`
  let hairCards: HairCardAssets | null = null;
  const heritageFaceMaps = new Map<string, THREE.Texture>();
  const heritageFacePending = new Set<string>();
  const headwearGeoms = new Map<string, THREE.BufferGeometry>();
  const headwearMats = new Map<string, THREE.MeshStandardMaterial>();
  const propGeoms = new Map<string, THREE.BufferGeometry>();
  const propMats = new Map<string, THREE.MeshStandardMaterial>();
  const tmpColor = new THREE.Color();
  const whiteColor = new THREE.Color(1, 1, 1);

  const ensureFaceTexture = (fileKey: string): THREE.Texture | null => {
    const cached = heritageFaceMaps.get(fileKey);
    if (cached) return cached;
    if (heritageFacePending.has(fileKey) || typeof document === 'undefined') return null;
    heritageFacePending.add(fileKey);
    const loader = new THREE.TextureLoader();
    const url = `${import.meta.env.BASE_URL}textures/${fileKey}.webp`;
    loader.load(
      url,
      (tex) => {
        if (disposed) { tex.dispose(); return; }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.flipY = false; // glTF UV convention!
        tex.needsUpdate = true;
        heritageFaceMaps.set(fileKey, tex);
        heritageFacePending.delete(fileKey);
      },
      undefined,
      () => { heritageFacePending.delete(fileKey); },
    );
    return null;
  };

  const faceTextureFor = (p: NearHeroPersonInfo, slot: PoolSlot): THREE.Texture | null => {
    if (p.ageGroup === 'child' || p.isWoman) return slot.defaultFaceMap;
    if (p.ageGroup === 'elder') return ensureFaceTexture('face-elder-sage') ?? slot.defaultFaceMap;
    switch (p.heritage) {
      case 'ashkenazi': return ensureFaceTexture('face-ashkenazi-man') ?? slot.defaultFaceMap;
      case 'sefardi':
      case 'mizrachi': return ensureFaceTexture('face-sephardi-man') ?? slot.defaultFaceMap;
      case 'teimani':
      case 'ethiopian': return ensureFaceTexture('face-ethiopian-teimani-man') ?? slot.defaultFaceMap;
      default: return slot.defaultFaceMap;
    }
  };

  const ensureHairCards = (): HairCardAssets | null => {
    if (!hairCards) hairCards = createBeardHairCardAssets();
    return hairCards;
  };

  const beardStyleFor = (p: NearHeroPersonInfo): 'none' | 'longFlowing' | 'fullMedium' | 'neatTrimmed' | 'teimaniCurled' => {
    if (p.isWoman || p.ageGroup === 'child' || p.face === 'bare') return 'none';
    if (!modern) return p.ageGroup === 'elder' ? 'longFlowing' : p.heritage === 'teimani' ? 'teimaniCurled' : 'fullMedium';
    const s = p.groupStyle % 12;
    if (p.ageGroup === 'elder' || p.face === 'elder' || p.face === 'spodik' || s === 2 || s === 6 || s === 8) return 'longFlowing';
    if (p.heritage === 'teimani' || s === 10) return 'teimaniCurled';
    if (p.face === 'serugah' || p.heritage === 'ethiopian' || s === 1 || s === 11) return 'neatTrimmed';
    return 'fullMedium';
  };

  const stdMat = (key: string, color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial => {
    let m = headwearMats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ name: `hero-${key}`, color, roughness, metalness, side: THREE.FrontSide });
      m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
      headwearMats.set(key, m);
    }
    return m;
  };

  const getHeadwear = (key: string): THREE.Object3D | null => {
    let g = headwearGeoms.get(key);
    let mat: THREE.MeshStandardMaterial;
    if (key === 'none') return null;
    if (key === 'borsalino') {
      if (!g) {
        const brim = new THREE.LatheGeometry(
          [[0.156, 0.032], [0.132, 0.026], [0.092, 0.034], [0.088, 0.118], [0.064, 0.138], [0, 0.128]].map(([r, y]) => new THREE.Vector2(r, y)), 20,
        );
        brim.scale(0.95, 1, 1.09);
        g = brim;
      }
      mat = stdMat('felt-black', 0x15161c, 0.90);
    } else if (key === 'flatHat') {
      if (!g) {
        const brim = new THREE.LatheGeometry(
          [[0.154, 0.044], [0.146, 0.034], [0.094, 0.034], [0.093, 0.118], [0.080, 0.124], [0, 0.120]].map(([r, y]) => new THREE.Vector2(r, y)), 22,
        );
        brim.scale(0.95, 1, 1.08);
        g = brim;
      }
      mat = stdMat('felt-black', 0x15161c, 0.90);
    } else if (key === 'shtreimel') {
      if (!g) {
        const body = new THREE.LatheGeometry(
          [[0.090, 0.032], [0.144, 0.044], [0.156, 0.082], [0.150, 0.126], [0.124, 0.148], [0, 0.146]].map(([r, y]) => new THREE.Vector2(r, y)), 20,
        );
        body.scale(1.02, 1, 1.06);
        g = body;
      }
      mat = stdMat('shtreimel-fur', 0x3b2416, 0.94);
    } else if (key === 'spodik') {
      if (!g) {
        const body = new THREE.LatheGeometry(
          [[0.088, 0.032], [0.114, 0.048], [0.120, 0.120], [0.118, 0.212], [0.094, 0.228], [0, 0.228]].map(([r, y]) => new THREE.Vector2(r, y)), 20,
        );
        body.scale(0.98, 1, 1.04);
        g = body;
      }
      mat = stdMat('spodik-fur', 0x221712, 0.94);
    } else if (key === 'bukharian') {
      if (!g) {
        g = new THREE.CylinderGeometry(0.082, 0.090, 0.060, 18);
        g.translate(0, 0.082, -0.008);
      }
      mat = stdMat('bukharian', 0x204282, 0.72);
    } else if (key === 'ethiopianCap') {
      if (!g) {
        g = new THREE.SphereGeometry(0.087, 16, 10, 0, TAU, 0, Math.PI * 0.50);
        g.translate(0, 0.046, -0.010);
      }
      mat = stdMat('ethiopian-cap', 0xf0ece0, 0.85);
    } else if (key === 'serugah') {
      if (!g) {
        g = new THREE.SphereGeometry(0.086, 14, 8, 0, TAU, 0, Math.PI * 0.44);
        g.translate(0, 0.048, -0.012);
      }
      mat = stdMat('serugah', 0x244985, 0.86);
    } else if (key === 'kippah') {
      if (!g) {
        g = new THREE.SphereGeometry(0.088, 14, 8, 0, TAU, 0, Math.PI * 0.48);
        g.translate(0, 0.044, -0.012);
      }
      mat = stdMat('kippah-velvet', 0x161922, 0.88);
    } else if (key === 'turban') {
      if (!g) {
        const t = new THREE.LatheGeometry(
          [[0.090, 0.036], [0.114, 0.070], [0.118, 0.112], [0.100, 0.148], [0.062, 0.168], [0, 0.172]].map(([r, y]) => new THREE.Vector2(r, y)), 18,
        );
        t.scale(0.98, 1, 1.04);
        g = t;
      }
      mat = stdMat('turban-linen', 0xe8e0cc, 0.86);
    } else if (key === 'tichel' || key === 'womanVeil') {
      if (!g) {
        const crown = new THREE.SphereGeometry(0.095, 18, 12, 0, TAU, 0, Math.PI * 0.58);
        crown.scale(0.99, 1.03, 1.09);
        crown.translate(0, 0.030, -0.010);
        // Modest wrapped rear scarf tail descending gracefully past the nape
        const drape = new THREE.CylinderGeometry(0.072, 0.118, 0.22, 14, 1, false, Math.PI * 0.55, Math.PI * 0.90);
        drape.translate(0, -0.085, -0.048);
        g = mergeSimple([crown, drape]);
      }
      mat = stdMat(key, key === 'tichel' ? 0x2b4562 : 0xdfd4bc, 0.84);
      mat.side = THREE.DoubleSide;
    } else if (key === 'womanHat') {
      if (!g) {
        g = new THREE.SphereGeometry(0.098, 16, 10, 0, TAU, 0, Math.PI * 0.52);
        g.scale(1.04, 0.65, 1.06);
        g.translate(0, 0.064, -0.018);
      }
      mat = stdMat('woman-beret', 0x3b2434, 0.86);
    } else {
      if (!g) {
        // Natural parted sheitel seated gently behind the hairline with soft rear fall past the nape
        const crown = new THREE.SphereGeometry(0.092, 18, 12, 0, TAU, 0, Math.PI * 0.56);
        crown.scale(0.99, 1.02, 1.06);
        crown.translate(0, 0.036, -0.024);
        const fall = new THREE.CylinderGeometry(0.078, 0.096, 0.20, 14, 1, false, Math.PI * 0.52, Math.PI * 0.96);
        fall.translate(0, -0.068, -0.046);
        g = mergeSimple([crown, fall]);
      }
      mat = stdMat('sheitel', 0x3b2618, 0.80);
      mat.side = THREE.DoubleSide;
    }
    headwearGeoms.set(key, g);
    const m = new THREE.Mesh(g, mat);
    m.name = `headwear-${key}`;
    return m;
  };

  const headwearKeyFor = (p: NearHeroPersonInfo): string => {
    if (p.ageGroup === 'child') return modern && !p.isWoman ? 'kippah' : 'none';
    if (p.isWoman) {
      if (!modern) return 'womanVeil';
      if (p.face === 'womanHat') return 'womanHat';
      if (p.face === 'womanSheitel') return 'sheitel';
      return 'tichel';
    }
    if (!modern || p.isSacred) return p.face === 'bare' ? 'none' : 'turban';
    const s = p.groupStyle % 12;
    if (s === 9) return 'bukharian';
    if (s === 11 && p.heritage === 'ethiopian') return 'ethiopianCap';
    switch (p.face) {
      case 'man': return 'borsalino';
      case 'flatHat': return 'flatHat';
      case 'elder': return 'shtreimel';
      case 'spodik': return 'spodik';
      case 'serugah': return 'serugah';
      case 'kippah': return 'kippah';
      case 'bare': return 'none';
      default: return 'borsalino';
    }
  };

  const getStaffProp = (): THREE.Mesh => {
    let g = propGeoms.get('staff');
    if (!g) {
      g = new THREE.CylinderGeometry(0.014, 0.017, 1.38, 8);
      g.translate(0, 0.16, 0.03);
      propGeoms.set('staff', g);
    }
    let m = propMats.get('staff');
    if (!m) {
      m = new THREE.MeshStandardMaterial({ name: 'hero-staff', color: 0x6e4728, roughness: 0.78, metalness: 0 });
      m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
      propMats.set('staff', m);
    }
    return new THREE.Mesh(g, m);
  };

  const initSlot = (archetype: SculptedArchetype, tier: HeroAssetTier, root: THREE.Group): PoolSlot => {
    const slot: PoolSlot = {
      archetype, tier, root,
      bones: {},
      defaultFaceMap: null,
      clonedMaterials: [],
      skeletons: [],
      headwearMesh: null, headwearKey: '',
      beardGroup: null, beardMatCore: null, beardMatWisp: null, beardKey: '',
      propMesh: null, propKey: '',
      personKey: null, distM: 1e9, touched: false,
    };
    root.traverse((node) => {
      switch (node.name) {
        case 'bone_pelvis': slot.bones.pelvis = node; break;
        case 'bone_spine': slot.bones.spine = node; break;
        case 'bone_head': slot.bones.head = node; break;
        case 'bone_arm_l': slot.bones.armL = node; break;
        case 'bone_forearm_l': slot.bones.forearmL = node; break;
        case 'bone_arm_r': slot.bones.armR = node; break;
        case 'bone_forearm_r': slot.bones.forearmR = node; break;
        case 'bone_leg_l': slot.bones.legL = node; break;
        case 'bone_leg_r': slot.bones.legR = node; break;
        case 'socket_headwear': slot.socketHeadwear = node; break;
        case 'socket_beard': slot.socketBeard = node; break;
        case 'socket_hand_r': slot.socketHandR = node; break;
      }
      if (node instanceof THREE.SkinnedMesh) {
        node.castShadow = quality === 'high' || quality === 'ultra';
        node.receiveShadow = true;
        slot.skeletons.push(node.skeleton);
        const mat = node.material;
        if (mat instanceof THREE.MeshStandardMaterial) {
          const cloned = mat.clone();
          slot.clonedMaterials.push(cloned);
          node.material = cloned;
          if (mat.name === 'garment_mat') slot.garmentMat = cloned;
          else if (mat.name === 'trim_mat') slot.trimMat = cloned;
          else if (mat.name === 'skin_mat') {
            slot.skinMat = cloned;
            slot.defaultFaceMap = cloned.map;
          } else if (mat.name === 'skin_limbs_mat') slot.limbsMat = cloned;
        }
      }
    });
    root.visible = false;
    heroGroup.add(root);
    slots.push(slot);
    return slot;
  };

  const ensureLoaded = (archetype: SculptedArchetype, tier: HeroAssetTier): void => {
    const key = `${tier}/${archetype}`;
    if (ready.has(key) || loading.has(key) || failed.has(key)) return;
    loading.add(key);
    loadHeroAsset(archetype, tier).then(
      (root) => {
        loading.delete(key);
        if (disposed || activeTier !== tier || slots.length >= MAX_POOL) {
          root.traverse((n) => { if (n instanceof THREE.SkinnedMesh) n.skeleton.dispose(); });
          return;
        }
        ready.add(key);
        initSlot(archetype, tier, root);
      },
      () => {
        loading.delete(key);
        failed.add(key);
      },
    );
  };

  const createSlotSync = (archetype: SculptedArchetype, tier: HeroAssetTier): PoolSlot | null => {
    const key = `${tier}/${archetype}`;
    if (!ready.has(key)) { ensureLoaded(archetype, tier); return null; }
    const existing = slots.find((s) => !s.touched && s.archetype === archetype && s.tier === tier);
    if (existing) return existing;
    if (slots.length >= MAX_POOL) return null;
    if (!loading.has(`slot:${key}`)) {
      loading.add(`slot:${key}`);
      loadHeroAsset(archetype, tier).then((root) => {
        loading.delete(`slot:${key}`);
        if (disposed || activeTier !== tier || slots.length >= MAX_POOL) {
          root.traverse((n) => { if (n instanceof THREE.SkinnedMesh) n.skeleton.dispose(); });
          return;
        }
        initSlot(archetype, tier, root);
      }, () => { loading.delete(`slot:${key}`); });
    }
    return null;
  };

  const applySlotStyle = (slot: PoolSlot, p: NearHeroPersonInfo): void => {
    const faceMap = faceTextureFor(p, slot);
    if (slot.skinMat) {
      if (faceMap && slot.skinMat.map !== faceMap) {
        slot.skinMat.map = faceMap;
        slot.skinMat.needsUpdate = true;
      }
      linearColor(p.skin, tmpColor).lerp(whiteColor, 0.65);
      slot.skinMat.color.copy(tmpColor);
    }
    if (slot.limbsMat) {
      // `p.skin` is a relative tone multiplier over BASE_SKIN (0xc99672), not a raw albedo color!
      slot.limbsMat.color.setHex(0xc99672);
      slot.limbsMat.color.r = THREE.MathUtils.clamp(slot.limbsMat.color.r * p.skin[0], 0.05, 1.0);
      slot.limbsMat.color.g = THREE.MathUtils.clamp(slot.limbsMat.color.g * p.skin[1], 0.04, 1.0);
      slot.limbsMat.color.b = THREE.MathUtils.clamp(slot.limbsMat.color.b * p.skin[2], 0.03, 1.0);
    }
    if (slot.garmentMat) {
      // Soft floor on dark silk/wool garments so linen weave & drapery folds stay legible up close.
      linearColor(p.dye, slot.garmentMat.color);
      const lift = Math.max(0, 0.030 - Math.max(slot.garmentMat.color.r, slot.garmentMat.color.g, slot.garmentMat.color.b));
      if (lift > 0) slot.garmentMat.color.setRGB(slot.garmentMat.color.r + lift, slot.garmentMat.color.g + lift, slot.garmentMat.color.b + lift * 1.15);
    }
    if (slot.trimMat) linearColor(p.altColor, slot.trimMat.color);

    // Headwear socket
    const hwKey = headwearKeyFor(p);
    if (slot.socketHeadwear && slot.headwearKey !== hwKey) {
      if (slot.headwearMesh) { slot.headwearMesh.removeFromParent(); slot.headwearMesh = null; }
      const hw = getHeadwear(hwKey);
      if (hw) { slot.socketHeadwear.add(hw); slot.headwearMesh = hw; }
      slot.headwearKey = hwKey;
    }

    // Layered alpha-tested hair-card beard socket
    const bKey = beardStyleFor(p);
    if (slot.socketBeard && slot.beardKey !== bKey) {
      if (slot.beardGroup) { slot.beardGroup.removeFromParent(); slot.beardGroup = null; }
      const hc = bKey === 'none' ? null : ensureHairCards();
      if (hc) {
        let pack = hc.geoms.get(bKey);
        if (!pack) {
          const len = bKey === 'longFlowing' ? 0.075 : bKey === 'fullMedium' ? 0.042 : 0.018;
          const full = bKey === 'longFlowing' ? 1.0 : bKey === 'fullMedium' ? 0.85 : 0.62;
          pack = {
            core: buildBeardCardShell(len * 0.96, full * 1.05, 0.0085, 20, 8),
            wisp: buildBeardCardShell(len * 1.08, full * 1.22, 0.0145, 24, 9),
            simanim: bKey === 'teimaniCurled' ? buildSimanimGeo() : undefined,
          };
          hc.geoms.set(bKey, pack);
        }
        if (!slot.beardMatCore) {
          slot.beardMatCore = new THREE.MeshStandardMaterial({
            name: 'hero-beard-core', map: hc.albedo, alphaMap: hc.alphaDense, normalMap: hc.normal,
            normalScale: new THREE.Vector2(0.85, 0.85), alphaTest: 0.25, side: THREE.DoubleSide,
            vertexColors: true, roughness: 0.82, metalness: 0,
          });
          slot.beardMatCore.defines = { ...slot.beardMatCore.defines, TB_NO_POINT_LIGHTS: '' };
          slot.beardMatWisp = new THREE.MeshStandardMaterial({
            name: 'hero-beard-wisp', map: hc.albedo, alphaMap: hc.alphaWisp, normalMap: hc.normal,
            normalScale: new THREE.Vector2(0.7, 0.7), transparent: true, depthWrite: false, side: THREE.DoubleSide,
            vertexColors: true, roughness: 0.80, metalness: 0,
          });
          slot.beardMatWisp.defines = { ...slot.beardMatWisp.defines, TB_NO_POINT_LIGHTS: '' };
          slot.clonedMaterials.push(slot.beardMatCore, slot.beardMatWisp);
        }
        const g = new THREE.Group();
        g.name = `beard-${bKey}`;
        g.add(new THREE.Mesh(pack.core, slot.beardMatCore!));
        g.add(new THREE.Mesh(pack.wisp, slot.beardMatWisp!));
        if (pack.simanim) g.add(new THREE.Mesh(pack.simanim, slot.beardMatCore!));
        slot.socketBeard.add(g);
        slot.beardGroup = g;
      }
      slot.beardKey = bKey;
    }
    if (slot.beardMatCore && slot.beardMatWisp) {
      linearColor(p.hairRgb, slot.beardMatCore.color);
      linearColor(p.hairRgb, slot.beardMatWisp.color);
    }

    // Staff strictly for Ish Har HaBayis (Middos 1:2)
    const pKey = p.personaId === 'ish_har_habayis' ? 'staff' : 'none';
    if (slot.socketHandR && slot.propKey !== pKey) {
      if (slot.propMesh) { slot.propMesh.removeFromParent(); slot.propMesh = null; }
      if (pKey === 'staff') {
        const s = getStaffProp();
        slot.socketHandR.add(s);
        slot.propMesh = s;
      }
      slot.propKey = pKey;
    }

    slot.root.userData.personKey = p.personKey;
    slot.root.userData.sourceId = p.station;
    slot.root.traverse((n) => {
      if (n instanceof THREE.Mesh) {
        n.userData.personKey = p.personKey;
        n.userData.sourceId = p.station;
      }
    });
    slot.personKey = p.personKey;
  };

  const syncSlotPose = (slot: PoolSlot, p: NearHeroPersonInfo, pose: NearHeroPose): void => {
    const scaleY = (p.size * 3.65 * AMAH) / ARCHETYPE_HEIGHT_M[slot.archetype];
    const scaleXZ = scaleY * p.widthScale;
    slot.root.position.set(pose.x * AMAH, pose.y * AMAH, pose.z * AMAH);
    slot.root.rotation.set(0, pose.yaw, 0);
    slot.root.scale.set(scaleXZ, scaleY, scaleXZ);
    const stride = pose.go > 0.02 ? Math.sin(pose.steps * TAU) * pose.reach * pose.go * 1.15 : 0;
    const bob = pose.go > 0.02 ? Math.abs(Math.sin(pose.steps * TAU)) * 0.014 : 0;
    const { spine, head, armL, forearmL, armR, forearmR, legL, legR } = slot.bones;
    if (spine) {
      spine.rotation.set(pose.lean + p.stoop, 0, pose.side);
      slot.root.position.y += bob + pose.breath * 0.010 * Math.sin(elapsedTime * 1.4);
    }
    if (head) head.rotation.set(pose.nod - p.stoop * 0.45, pose.twist, pose.tilt);
    if (legL) legL.rotation.set(stride, 0, 0);
    if (legR) legR.rotation.set(-stride, 0, 0);
    if (armL) armL.rotation.set(-stride * 0.72 + (pose.ly < 2.2 ? -0.35 : 0), 0, -0.08);
    if (armR) armR.rotation.set(stride * 0.72 + (pose.ry < 2.2 ? -0.35 : 0), 0, 0.08);
    if (forearmL) forearmL.rotation.set(-0.18 - Math.max(0, -stride * 0.35), 0, 0);
    if (forearmR) forearmR.rotation.set(-0.18 - Math.max(0, stride * 0.35), 0, 0);
  };

  return {
    setQuality(next) {
      quality = next;
      const tier = tierForQuality(next);
      if (tier !== activeTier) {
        activeTier = tier;
        for (const s of slots) {
          s.root.removeFromParent();
          for (const sk of s.skeletons) sk.dispose();
          for (const m of s.clonedMaterials) m.dispose();
        }
        slots.length = 0;
      }
    },
    setModern(isModern) { modern = isModern; },
    beginFrame(elapsed, isModern) {
      elapsedTime = elapsed;
      modern = isModern;
      for (const s of slots) s.touched = false;
    },
    updateCandidate(p, pose, viewDistM, visible) {
      if (disposed || !activeTier || !visible || !isEligibleKind(p.kind)) return false;
      const existing = slots.find((s) => s.personKey === p.personKey && s.tier === activeTier);
      const limit = existing ? RELEASE_DIST_M : PROMOTE_DIST_M;
      if (viewDistM > limit) return false;
      const arch = archetypeFor(p);
      let slot = existing;
      if (!slot) {
        // Reuse an untouched slot of matching archetype, or ask to load one lazily
        slot = slots.find((s) => !s.touched && s.archetype === arch && s.tier === activeTier)
          ?? createSlotSync(arch, activeTier)
          ?? undefined;
      }
      if (!slot) return false;
      slot.touched = true;
      slot.distM = viewDistM;
      if (slot.personKey !== p.personKey) applySlotStyle(slot, p);
      else if (slot.skinMat && p.ageGroup !== 'child' && !p.isWoman) {
        const wanted = faceTextureFor(p, slot);
        if (wanted && slot.skinMat.map !== wanted) {
          slot.skinMat.map = wanted;
          slot.skinMat.needsUpdate = true;
        }
      }
      syncSlotPose(slot, p, pose);
      slot.root.visible = true;
      return true;
    },
    endFrame() {
      for (const s of slots) {
        if (!s.touched) {
          s.root.visible = false;
          s.personKey = null;
        }
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      heroGroup.removeFromParent();
      for (const s of slots) {
        for (const sk of s.skeletons) sk.dispose();
        for (const m of s.clonedMaterials) m.dispose();
      }
      slots.length = 0;
      for (const g of headwearGeoms.values()) g.dispose();
      headwearGeoms.clear();
      for (const m of headwearMats.values()) m.dispose();
      headwearMats.clear();
      for (const g of propGeoms.values()) g.dispose();
      propGeoms.clear();
      for (const m of propMats.values()) m.dispose();
      propMats.clear();
      for (const t of heritageFaceMaps.values()) t.dispose();
      heritageFaceMaps.clear();
      if (hairCards) {
        hairCards.albedo.dispose();
        hairCards.alphaDense.dispose();
        hairCards.alphaWisp.dispose();
        hairCards.normal.dispose();
        for (const p of hairCards.geoms.values()) {
          p.core.dispose();
          p.wisp.dispose();
          p.simanim?.dispose();
        }
        hairCards = null;
      }
      for (const name of ALL_ARCHETYPES) disposeHeroAsset(name);
    },
  };
}
