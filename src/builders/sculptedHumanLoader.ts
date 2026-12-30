/**
 * Lazy Near-Camera Hero Pool for Har HaBayis.
 *
 * Promotes up to 16 (`ultra`) / 12 (`high`) closest visible standing/walking Har HaBayis
 * figures within 22.0 m (25.0 m release hysteresis) to 15-bone-skinned, Loop-subdivided
 * sculpted hero characters from `public/models/{lite,hd}/`, paired with:
 *   - 6 era- and garment-matched archetypes (`human_man_sculpt`, `human_elder_sculpt`,
 *     `human_woman_sculpt`, `human_child_sculpt`, `human_man_suit_sculpt`,
 *     `human_man_kapote_sculpt`) so Bayis Shlishi pilgrims NEVER swap suits for robes.
 *   - Heritage-matched cylindrical face textures loaded lazily on first promotion.
 *   - Separate glossy 2-layer `eyes_cornea` + morph-target 3D eyelid blinking.
 *   - Hero WebGL2/WebGPU-parity shaders (`hero-skin-sss`, `hero-cloth-sheen`,
 *     `hero-eye-cornea`, `hero-hair-aniso`) with zero extra dynamic `PointLight`s.
 *   - Multi-layer alpha-tested hair-card beards on `socket_beard` with Kajiya-Kay
 *     anisotropic strand highlights.
 *   - Procedurally textured Klal Yisrael headwear on `socket_headwear` (fur shtreimel/
 *     spodik + velvet cap + peyos, felt Borsalino/Homburg + grosgrain band, knitted
 *     serugah, gold-trimmed Bukharian/velvet kippah, spiraled linen turban, draped
 *     tichel/veil/beret, combed sheitel).
 *   - Handheld staff strictly for `ish_har_habayis` (Middos 1:2) on `socket_hand_r`.
 *
 * `0` bytes loaded at startup; skips loading entirely on `ultra_low`, `low`, and `medium`.
 * Every geometry, cloned material, skeleton, lazily loaded texture, and cached hero asset
 * is released cleanly in `dispose()`.
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { AMAH } from '../data/dimensions';
import type { QualityPreset } from '../engine/scene';
import { createHeroAssetScope, type HeroAssetTier } from '../engine/assetLibrary';
import { refreshStaticRoot } from '../engine/visibility';
import { attachHeroSkinSSS } from './sculptedHeadUpgrade';
import { SHARED_DETAIL_MAPS } from '../materials/shaders';
import type { Heritage } from './harHabayisLife';
import type { applySafeClothTint } from './humanFigures';
import { createHumanGait, measureHang, measureSoles, type HumanGait, type HumanGaitMode, type HumanGround, type HumanPalm, type HumanSoles } from './humanRigGait';

export type SculptedArchetype =
  | 'human_man_sculpt'
  | 'human_elder_sculpt'
  | 'human_woman_sculpt'
  | 'human_child_sculpt'
  | 'human_man_suit_sculpt'
  | 'human_man_kapote_sculpt'
  | 'human_seated_sculpt'
  | 'human_seated_suit_sculpt'
  | 'human_seated_woman_sculpt'
  | 'human_grounded_sculpt';

export const ARCHETYPE_HEIGHT_M: Readonly<Record<SculptedArchetype, number>> = {
  human_man_sculpt: 1.748,
  human_elder_sculpt: 1.718,
  human_woman_sculpt: 1.605,
  human_child_sculpt: 1.357,
  human_man_suit_sculpt: 1.748,
  human_man_kapote_sculpt: 1.748,
  human_seated_sculpt: 1.304,
  human_seated_suit_sculpt: 1.290,
  human_seated_woman_sculpt: 1.210,
  human_grounded_sculpt: 1.026,
};

const SCULPTED_BEARD_ASSETS = {
  stubbleTrim: 'beard_stubble_sculpt',
  neatTrimmed: 'beard_neat_sculpt',
  fullMedium: 'beard_full_sculpt',
  chassidicWide: 'beard_chassidic_sculpt',
  sephardiSculpted: 'beard_sephardi_sculpt',
  teimaniCurled: 'beard_teimani_sculpt',
  ethiopianCoiled: 'beard_ethiopian_sculpt',
  longFlowing: 'beard_long_sculpt',
} as const;

const SCULPTED_HEADWEAR_ASSETS = {
  borsalino: 'headwear_borsalino_sculpt',
  flatHat: 'headwear_borsalino_sculpt',
  shtreimel: 'headwear_shtreimel_sculpt',
  spodik: 'headwear_shtreimel_sculpt',
  turban: 'headwear_turban_sculpt',
  tichel: 'headwear_tichel_sculpt',
  womanVeil: 'headwear_tichel_sculpt',
  sheitel: 'headwear_sheitel_sculpt',
  bukharian: 'headwear_bukharian_sculpt',
  serugah: 'headwear_serugah_sculpt',
  kippah: 'headwear_serugah_sculpt',
  ethiopianCap: 'headwear_serugah_sculpt',
  womanHat: 'headwear_beret_sculpt',
} as const;

const PROMOTE_DIST_M = 20.0;
const RELEASE_DIST_M = 24.0;
const TAU = Math.PI * 2;
const maxPoolFor = (q: QualityPreset): number => (q === 'ultra' ? 24 : q === 'high' ? 16 : 8);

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
  readonly rightUp?: number;
  readonly leftUp?: number;
  readonly stairs?: number;
  readonly hasProp?: boolean;
  readonly customHands?: number;
  /** For torch bearers, return the animated palm in unscaled, yaw-local amos. */
  readonly torchGrip?: THREE.Vector3 | null;
  readonly lx: number;
  readonly ly: number;
  readonly lz: number;
  readonly rx: number;
  readonly ry: number;
  readonly rz: number;
  readonly lookTarget?: readonly [number, number, number] | null;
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

interface LegRestMetrics {
  readonly L1: number;
  readonly L2: number;
  readonly restHipY: number;
  readonly restHipZ: number;
  readonly restAnkY: number;
  readonly restAnkZ: number;
  readonly restThighPitch: number;
  readonly restShinPitch: number;
}

interface PoolSlot {
  archetype: SculptedArchetype;
  tier: HeroAssetTier;
  root: THREE.Group;
  bones: {
    pelvis?: THREE.Object3D;
    spine?: THREE.Object3D;
    chest?: THREE.Object3D;
    neck?: THREE.Object3D;
    head?: THREE.Object3D;
    armL?: THREE.Object3D;
    forearmL?: THREE.Object3D;
    armR?: THREE.Object3D;
    forearmR?: THREE.Object3D;
    legL?: THREE.Object3D;
    shinL?: THREE.Object3D;
    footL?: THREE.Object3D;
    legR?: THREE.Object3D;
    shinR?: THREE.Object3D;
    footR?: THREE.Object3D;
  };
  boneRest: Record<string, { local: THREE.Quaternion; parentWorld: THREE.Quaternion; parentWorldInv: THREE.Quaternion }>;
  legMetrics?: LegRestMetrics;
  headMesh?: THREE.SkinnedMesh;
  blinkMorphIndex?: number;
  smileMorphIndex?: number;
  talkMorphIndex?: number;
  browMorphIndex?: number;
  faceSephardiIdx?: number;
  faceTeimaniIdx?: number;
  faceEthiopianIdx?: number;
  faceBroadIdx?: number;
  eyeL?: THREE.Object3D;
  eyeR?: THREE.Object3D;
  eyeLRest?: THREE.Quaternion;
  eyeRRest?: THREE.Quaternion;
  gazeYaw: number;
  gazePitch: number;
  tallisMesh?: THREE.SkinnedMesh;
  tallisMantleMesh?: THREE.SkinnedMesh;
  socketHeadwear?: THREE.Object3D;
  socketBeard?: THREE.Object3D;
  socketHandR?: THREE.Object3D;
  chestPropMount?: THREE.Group;
  garmentMat?: THREE.MeshStandardMaterial;
  trimMat?: THREE.MeshStandardMaterial;
  shirtMat?: THREE.MeshStandardMaterial;
  skinMat?: THREE.MeshStandardMaterial;
  eyeMat?: THREE.MeshStandardMaterial;
  defaultFaceMap: THREE.Texture | null;
  limbsMat?: THREE.MeshStandardMaterial;
  scalpHairMat?: THREE.MeshStandardMaterial;
  skinnedMeshes: THREE.SkinnedMesh[];
  clonedMaterials: THREE.Material[];
  skeletons: THREE.Skeleton[];
  headwearMesh: THREE.Object3D | null;
  headwearKey: string;
  beardGroup: THREE.Group | null;
  beardMatCore: THREE.MeshStandardMaterial | null;
  beardKey: string;
  propMesh: THREE.Object3D | null;
  propKey: string;
  personKey: string | null;
  blinkSeed: number;
  distM: number;
  touched: boolean;
}

interface HeadwearTexPack {
  furAlbedo: THREE.CanvasTexture;
  furNormal: THREE.DataTexture;
  feltNormal: THREE.DataTexture;
  linenNormal: THREE.DataTexture;
  knitAlbedo: THREE.CanvasTexture;
  knitNormal: THREE.DataTexture;
  hairAlbedo: THREE.CanvasTexture;
  hairNormal: THREE.DataTexture;
}

export interface NearHeroPool {
  setQuality(q: QualityPreset): void;
  setModern(modern: boolean): void;
  beginFrame(elapsed: number, modern: boolean, camWorldPos?: THREE.Vector3): void;
  updateCandidate(person: NearHeroPersonInfo, pose: NearHeroPose, viewDistM: number, visible: boolean): boolean;
  endFrame(): void;
  dispose(): void;
}

const linearColor = (rgb: RGB, out: THREE.Color): THREE.Color => out.setRGB(rgb[0], rgb[1], rgb[2]);

function hashKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

function tierForQuality(q: QualityPreset): HeroAssetTier | null {
  if (q === 'ultra') return 'hd';
  if (q === 'high' || q === 'medium') return 'lite';
  return null;
}

function archetypeFor(p: NearHeroPersonInfo, modern: boolean): SculptedArchetype {
  if (p.kind === 'grounded') return 'human_grounded_sculpt';
  if (p.kind === 'seated' || p.kind === 'sacredSeated') {
    if (p.isWoman) return 'human_seated_woman_sculpt';
    if (modern && !p.isSacred && p.kind === 'seated') return 'human_seated_suit_sculpt';
    return 'human_seated_sculpt';
  }
  if (p.ageGroup === 'child') return 'human_child_sculpt';
  if (p.isWoman) return 'human_woman_sculpt';
  if (modern && !p.isSacred && p.kind === 'kapote') return 'human_man_kapote_sculpt';
  if (modern && !p.isSacred && (p.kind === 'robe' || p.kind === 'shirt')) return 'human_man_suit_sculpt';
  if (p.ageGroup === 'elder') return 'human_elder_sculpt';
  return 'human_man_sculpt';
}

function isEligibleKind(_kind: string): boolean {
  return true;
}

/** Attach Charlie/velvet grazing sheen + dark-silk lift + tangent-space cloth weave micro-normal. */
function attachHeroClothSheen(mat: THREE.MeshStandardMaterial, sheenTint = 0xede6da, strength = 0.28): void {
  const uSheenTint = { value: new THREE.Color(sheenTint) };
  const uSheenStrength = { value: strength };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSheenTint = uSheenTint;
    shader.uniforms.uSheenStrength = uSheenStrength;
    shader.uniforms.uTbClothMicro = SHARED_DETAIL_MAPS.clothMicroNormal;
    shader.uniforms.uTbDetailReady = SHARED_DETAIL_MAPS.ready;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSheenTint;\nuniform float uSheenStrength;\nuniform sampler2D uTbClothMicro;\nuniform float uTbDetailReady;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `${THREE.ShaderChunk.normal_fragment_maps}
        #ifdef USE_NORMALMAP_TANGENTSPACE
          if (uTbDetailReady > 0.5) {
            float tbFade = 1.0 - smoothstep(0.5, 6.0, length(vViewPosition));
            if (tbFade > 0.01) {
              vec3 tbCM = texture2D(uTbClothMicro, vNormalMapUv * 7.5).xyz * 2.0 - 1.0;
              tbCM.xy *= 0.26 * tbFade;
              normal = normalize(normal + tbn[0] * tbCM.x + tbn[1] * tbCM.y);
            }
          }
        #endif`)
      .replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
        {
          float tbNdotV = saturate(dot(normal, normalize(vViewPosition)));
          float tbRim = pow(1.0 - tbNdotV, 2.8);
          float tbLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          float tbFold = mix(0.90, 1.0, smoothstep(0.06, 0.48, tbLum));
          reflectedLight.directDiffuse *= tbFold;
          reflectedLight.indirectSpecular += uSheenTint * (tbRim * uSheenStrength * 0.45) * mix(vec3(0.45), max(diffuseColor.rgb, vec3(0.20)), 0.42);
        }`);
  };
  mat.customProgramCacheKey = () => 'hero-cloth-sheen';
  mat.userData.tsl = { uSheenTint, uSheenStrength };
  mat.needsUpdate = true;
}

/** Attenuate indirect sky reflection on wet eye corneas so sun/lamp catch-lights stay crisp. */
function attachHeroEyeCornea(mat: THREE.MeshStandardMaterial): void {
  mat.roughness = 0.06;
  mat.metalness = 0;
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
      reflectedLight.indirectSpecular *= 0.28;`);
  };
  mat.customProgramCacheKey = () => 'hero-eye-cornea';
  mat.needsUpdate = true;
}

/** Kajiya-Kay dual-lobe vertical strand anisotropic highlight for hair-card beards. */
function attachHeroHairAniso(mat: THREE.MeshStandardMaterial): void {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
      {
        vec3 tbV = normalize(vViewPosition);
        vec3 tbT = normalize(vec3(0.0, 1.0, 0.0) - normal * normal.y + vec3(1e-5));
        vec3 tbH1 = normalize(tbV + normalize(vec3(0.35, 0.85, 0.40)));
        float tbTdH = dot(tbT, tbH1);
        float tbSinTH = sqrt(max(0.0, 1.0 - tbTdH * tbTdH));
        float tbSpec1 = pow(tbSinTH, 28.0) * 0.08;
        vec3 tbH2 = normalize(tbV + normalize(vec3(0.35, 0.55, 0.55)));
        float tbTdH2 = dot(tbT, tbH2);
        float tbSpec2 = pow(sqrt(max(0.0, 1.0 - tbTdH2 * tbTdH2)), 10.0) * 0.09;
        reflectedLight.directSpecular += max(diffuseColor.rgb, vec3(0.18)) * tbSpec2 + mix(vec3(0.95, 0.88, 0.78), max(diffuseColor.rgb, vec3(0.14)), 0.45) * tbSpec1;
      }`);
  };
  mat.customProgramCacheKey = () => 'hero-hair-aniso';
  mat.needsUpdate = true;
}

/** Build a tangent-space DataTexture normal map from a 2D grayscale canvas. */
function normalTexFromCanvas(canvas: HTMLCanvasElement, strength: number, repeat = 1): THREE.DataTexture {
  const w = canvas.width;
  const h = canvas.height;
  const img = canvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const nData = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const yu = (y - 1 + h) % h;
    const yd = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xl = (x - 1 + w) % w;
      const xr = (x + 1) % w;
      const gx = (img[(y * w + xl) * 4]! - img[(y * w + xr) * 4]!) / 255;
      const gy = (img[(yu * w + x) * 4]! - img[(yd * w + x) * 4]!) / 255;
      const nx = gx * strength;
      const ny = gy * strength;
      const inv = 1 / Math.hypot(nx, ny, 1);
      const o = (y * w + x) * 4;
      nData[o] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      nData[o + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      nData[o + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nData[o + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(nData, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Lazy procedural 256x256 headwear PBR textures (fur, felt, spiraled linen, knitted serugah, hair). */
function createHeadwearTextures(): HeadwearTexPack | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return [c, c.getContext('2d')!] as const;
  };
  let seed = 4207;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  // Plush fur (shtreimel / spodik)
  const [furC, furCtx] = make();
  furCtx.fillStyle = '#604535';
  furCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1100; i++) {
    const x = rand() * size, y = rand() * size, len = 10 + rand() * 18;
    const dx = (rand() - 0.5) * 5;
    const v = Math.round(55 + rand() * 145);
    furCtx.strokeStyle = `rgb(${v},${Math.round(v * 0.72)},${Math.round(v * 0.52)})`;
    furCtx.lineWidth = 1.2 + rand() * 1.4;
    furCtx.beginPath();
    furCtx.moveTo(x, y);
    furCtx.lineTo(x + dx, y + len);
    furCtx.stroke();
  }
  const furAlbedo = new THREE.CanvasTexture(furC);
  furAlbedo.wrapS = furAlbedo.wrapT = THREE.RepeatWrapping;
  furAlbedo.repeat.set(3, 1.5);
  furAlbedo.colorSpace = THREE.SRGBColorSpace;
  const furNormal = normalTexFromCanvas(furC, 2.2, 3);

  // Brushed wool felt (Borsalino / Homburg)
  const [feltC, feltCtx] = make();
  feltCtx.fillStyle = '#808080';
  feltCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2400; i++) {
    const v = Math.round(108 + rand() * 44);
    feltCtx.fillStyle = `rgb(${v},${v},${v})`;
    feltCtx.fillRect(rand() * size, rand() * size, 1.6, 1.6);
  }
  const feltNormal = normalTexFromCanvas(feltC, 0.9, 3);

  // Spiraled woven linen (turban / tichel)
  const [linC, linCtx] = make();
  linCtx.fillStyle = '#808080';
  linCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    const b = Math.round(110 + 48 * Math.sin(y * 0.24));
    linCtx.fillStyle = `rgb(${b},${b},${b})`;
    linCtx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    linCtx.fillStyle = 'rgba(255,255,255,0.08)';
    linCtx.fillRect(x, 0, 1, size);
  }
  const linenNormal = normalTexFromCanvas(linC, 1.4, 2);

  // Knitted diamond pattern (kippah serugah)
  const [knitC, knitCtx] = make();
  knitCtx.fillStyle = '#244985';
  knitCtx.fillRect(0, 0, size, size);
  knitCtx.strokeStyle = '#d9d6cc';
  knitCtx.lineWidth = 3;
  for (let y = 0; y < size; y += 16) {
    for (let x = 0; x < size; x += 16) {
      knitCtx.strokeRect(x + 3, y + 3, 10, 10);
    }
  }
  const knitAlbedo = new THREE.CanvasTexture(knitC);
  knitAlbedo.wrapS = knitAlbedo.wrapT = THREE.RepeatWrapping;
  knitAlbedo.repeat.set(3, 1.5);
  knitAlbedo.colorSpace = THREE.SRGBColorSpace;
  const knitNormal = normalTexFromCanvas(knitC, 1.8, 3);

  // Combed hair strands (sheitel)
  const [hairC, hairCtx] = make();
  hairCtx.fillStyle = '#3b2618';
  hairCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 600; i++) {
    const x = rand() * size;
    const v = Math.round(45 + rand() * 80);
    hairCtx.strokeStyle = `rgb(${v},${Math.round(v * 0.68)},${Math.round(v * 0.44)})`;
    hairCtx.lineWidth = 1.2 + rand() * 1.0;
    hairCtx.beginPath();
    hairCtx.moveTo(x, 0);
    hairCtx.quadraticCurveTo(x + (rand() - 0.5) * 10, size * 0.5, x + (rand() - 0.5) * 6, size);
    hairCtx.stroke();
  }
  const hairAlbedo = new THREE.CanvasTexture(hairC);
  hairAlbedo.wrapS = hairAlbedo.wrapT = THREE.RepeatWrapping;
  hairAlbedo.repeat.set(2, 1);
  hairAlbedo.colorSpace = THREE.SRGBColorSpace;
  const hairNormal = normalTexFromCanvas(hairC, 2.0, 2);

  return { furAlbedo, furNormal, feltNormal, linenNormal, knitAlbedo, knitNormal, hairAlbedo, hairNormal };
}

function mergeSimple(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vCount = 0;
  let iCount = 0;
  for (const g of parts) {
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const p = g.getAttribute('position');
    vCount += p.count;
    iCount += g.index ? g.index.count : p.count;
  }
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const idx = vCount > 65535 ? new Uint32Array(iCount) : new Uint16Array(iCount);
  let vo = 0;
  let io = 0;
  for (const g of parts) {
    const p = g.getAttribute('position');
    const nr = g.getAttribute('normal');
    const u = g.getAttribute('uv');
    const base = vo;
    for (let i = 0; i < p.count; i++, vo++) {
      pos[vo * 3] = p.getX(i); pos[vo * 3 + 1] = p.getY(i); pos[vo * 3 + 2] = p.getZ(i);
      nor[vo * 3] = nr.getX(i); nor[vo * 3 + 1] = nr.getY(i); nor[vo * 3 + 2] = nr.getZ(i);
      uv[vo * 2] = u ? u.getX(i) : 0; uv[vo * 2 + 1] = u ? u.getY(i) : 0;
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++, io++) idx[io] = base + g.index.getX(i);
    } else {
      for (let i = 0; i < p.count; i++, io++) idx[io] = base + i;
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (iCount > 0) {
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
  }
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
  // Goes up at every change of tier. A load that began before the change answers to an older number: its models were
  // given back to the library, so `assets.load` rejects it, and that rejection must not mark the model as failed.
  let tierEpoch = 0;
  let modern = true;
  let elapsedTime = 0;
  let lastElapsedTime = 0;
  let disposed = false;

  // This pool's own hold on its models. Unlike the shared `loadHeroAsset` / `disposeHeroAsset` pair, giving them back
  // here never frees a headwear or beard model that the Kohanim or the story figures still wear.
  const assets = createHeroAssetScope();
  const loading = new Set<string>();
  const failed = new Set<string>();
  const ready = new Set<string>();
  const archetypeTemplates = new Map<string, THREE.Group>();
  const slots: PoolSlot[] = [];

  let hwTex: HeadwearTexPack | null = null;
  let liveCamWorld: THREE.Vector3 | null = null;
  const heritageFaceMaps = new Map<string, THREE.Texture>();
  const heritageFacePending = new Set<string>();
  const headwearGeoms = new Map<string, THREE.BufferGeometry>();
  const headwearMats = new Map<string, THREE.MeshStandardMaterial>();
  const sculptedHwTemplates = new Map<string, THREE.Group>();
  const sculptedHwLoading = new Set<string>();
  const sculptedHwFailed = new Set<string>();
  const sculptedBeardTemplates = new Map<string, THREE.Group>();
  const sculptedBeardLoading = new Set<string>();
  const sculptedBeardFailed = new Set<string>();
  const propGeoms = new Map<string, THREE.BufferGeometry>();
  const propMats = new Map<string, THREE.MeshStandardMaterial>();
  const frameCandidates: Array<{ key: string; dist: number }> = [];
  // The entries of `frameCandidates` are kept here and used again, so that a frame makes none.
  const candidatePool: Array<{ key: string; dist: number }> = [];
  const nearestFirst = (a: { dist: number }, b: { dist: number }): number => a.dist - b.dist;
  const allowedKeys = new Set<string>();
  const tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  const tmpDeltaQ = new THREE.Quaternion();
  const tmpColor = new THREE.Color();
  const whiteColor = new THREE.Color(1, 1, 1);

  const ensureHwTex = (): HeadwearTexPack | null => {
    if (!hwTex) hwTex = createHeadwearTextures();
    return hwTex;
  };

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
        tex.flipY = false;
        tex.needsUpdate = true;
        heritageFaceMaps.set(fileKey, tex);
        heritageFacePending.delete(fileKey);
      },
      undefined,
      () => { heritageFacePending.delete(fileKey); },
    );
    return null;
  };

  const HERITAGE_LIMB_BASE_SRGB: Readonly<Record<string, readonly [number, number, number]>> = {
    'mh-skin-ashkenazi': [214, 156, 135],
    'mh-skin-sephardi': [200, 133, 108],
    'mh-skin-teimani': [169, 107, 78],
    'mh-skin-ethiopian': [124, 78, 54],
    'mh-skin-elder': [212, 156, 132],
    'mh-skin-woman': [224, 164, 143],
  };

  const faceKeyFor = (p: NearHeroPersonInfo): string => {
    if (p.ageGroup === 'child' || p.isWoman || p.face === 'bare') return 'mh-skin-woman';
    if (p.ageGroup === 'elder') return 'mh-skin-elder';
    switch (p.heritage) {
      case 'ashkenazi': return 'mh-skin-ashkenazi';
      case 'sefardi':
      case 'mizrachi': return 'mh-skin-sephardi';
      case 'teimani': return 'mh-skin-teimani';
      case 'ethiopian': return 'mh-skin-ethiopian';
      default: return 'mh-skin-ashkenazi';
    }
  };

  const faceTextureFor = (p: NearHeroPersonInfo, slot: PoolSlot): THREE.Texture | null => {
    const key = faceKeyFor(p);
    return ensureFaceTexture(key) ?? slot.defaultFaceMap;
  };

  const ensureSculptedBeard = (assetName: string, tier: HeroAssetTier): THREE.Group | null => {
    const cacheKey = `${tier}/${assetName}`;
    const tpl = sculptedBeardTemplates.get(cacheKey);
    if (tpl) return tpl;
    if (sculptedBeardLoading.has(cacheKey) || sculptedBeardFailed.has(cacheKey)) return null;
    sculptedBeardLoading.add(cacheKey);
    const epoch = tierEpoch;
    assets.load(assetName, tier).then(
      (grp) => {
        if (epoch !== tierEpoch) return;
        sculptedBeardLoading.delete(cacheKey);
        if (disposed || activeTier !== tier) return;
        sculptedBeardTemplates.set(cacheKey, grp);
        for (const s of slots) {
          if (s.beardKey && s.beardKey in SCULPTED_BEARD_ASSETS
            && SCULPTED_BEARD_ASSETS[s.beardKey as keyof typeof SCULPTED_BEARD_ASSETS] === assetName) {
            s.beardKey = '';
          }
        }
      },
      () => {
        if (epoch !== tierEpoch) return;
        sculptedBeardLoading.delete(cacheKey);
        sculptedBeardFailed.add(cacheKey);
      },
    );
    return null;
  };

  const beardStyleFor = (p: NearHeroPersonInfo): 'none' | keyof typeof SCULPTED_BEARD_ASSETS => {
    if (p.isWoman || p.ageGroup === 'child' || p.face === 'bare') return 'none';
    const h = hashKey(p.personKey) % 100;
    if (!modern) {
      if (p.ageGroup === 'elder') return h < 60 ? 'longFlowing' : 'chassidicWide';
      if (p.heritage === 'teimani') return h < 70 ? 'teimaniCurled' : 'sephardiSculpted';
      if (p.heritage === 'ethiopian') return h < 70 ? 'ethiopianCoiled' : 'neatTrimmed';
      if (p.heritage === 'sefardi' || p.heritage === 'mizrachi') return h < 60 ? 'sephardiSculpted' : 'fullMedium';
      return h < 45 ? 'fullMedium' : h < 75 ? 'sephardiSculpted' : 'chassidicWide';
    }
    const s = p.groupStyle % 12;
    if (p.heritage === 'teimani' || s === 10) {
      if (p.ageGroup === 'elder' || p.face === 'elder') return h < 65 ? 'longFlowing' : 'teimaniCurled';
      return 'teimaniCurled';
    }
    if (p.heritage === 'ethiopian') {
      if (p.ageGroup === 'elder' || p.face === 'elder') return h < 50 ? 'fullMedium' : 'ethiopianCoiled';
      return h < 72 ? 'ethiopianCoiled' : 'stubbleTrim';
    }
    if (p.heritage === 'sefardi' || p.heritage === 'mizrachi' || s === 7 || s === 8 || s === 9) {
      if (p.ageGroup === 'elder' || p.face === 'elder') return h < 65 ? 'longFlowing' : 'sephardiSculpted';
      if (s === 8) return h < 65 ? 'sephardiSculpted' : 'fullMedium';
      return h < 45 ? 'sephardiSculpted' : h < 75 ? 'neatTrimmed' : 'stubbleTrim';
    }
    if (s === 2 || s === 3 || s === 6 || p.face === 'spodik') {
      if (p.ageGroup === 'elder' || p.face === 'elder') return h < 55 ? 'longFlowing' : 'chassidicWide';
      if (p.ageGroup === 'youth') return 'fullMedium';
      return h < 68 ? 'chassidicWide' : 'fullMedium';
    }
    if (s === 0 || s === 4 || s === 5) {
      if (p.ageGroup === 'elder' || p.face === 'elder') return 'longFlowing';
      if (p.ageGroup === 'youth') return h < 50 ? 'stubbleTrim' : 'neatTrimmed';
      return h < 40 ? 'fullMedium' : h < 75 ? 'neatTrimmed' : 'chassidicWide';
    }
    if (s === 1 || s === 11 || p.face === 'serugah') {
      if (p.ageGroup === 'elder' || p.face === 'elder') return h < 55 ? 'neatTrimmed' : 'fullMedium';
      return h < 55 ? 'stubbleTrim' : h < 85 ? 'neatTrimmed' : 'fullMedium';
    }
    if (p.ageGroup === 'elder' || p.face === 'elder') return 'longFlowing';
    return h < 50 ? 'fullMedium' : 'neatTrimmed';
  };

  const stdMat = (key: string, params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    let m = headwearMats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ name: `hero-${key}`, side: THREE.FrontSide, metalness: 0, ...params });
      m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
      headwearMats.set(key, m);
    }
    return m;
  };

  const ensureSculptedHeadwear = (assetName: string, tier: HeroAssetTier): THREE.Group | null => {
    const cacheKey = `${tier}/${assetName}`;
    const tpl = sculptedHwTemplates.get(cacheKey);
    if (tpl) return tpl;
    if (sculptedHwLoading.has(cacheKey) || sculptedHwFailed.has(cacheKey)) return null;
    sculptedHwLoading.add(cacheKey);
    const epoch = tierEpoch;
    assets.load(assetName, tier).then(
      (grp) => {
        if (epoch !== tierEpoch) return;
        sculptedHwLoading.delete(cacheKey);
        if (disposed || activeTier !== tier) return;
        sculptedHwTemplates.set(cacheKey, grp);
        // Trigger seamless swap on any active slot currently showing the matching procedural fallback.
        for (const s of slots) {
          if (s.headwearKey && s.headwearKey in SCULPTED_HEADWEAR_ASSETS
            && SCULPTED_HEADWEAR_ASSETS[s.headwearKey as keyof typeof SCULPTED_HEADWEAR_ASSETS] === assetName) {
            s.headwearKey = '';
          }
        }
      },
      () => {
        if (epoch !== tierEpoch) return;
        sculptedHwLoading.delete(cacheKey);
        sculptedHwFailed.add(cacheKey);
      },
    );
    return null;
  };

  const buildSculptedHeadwearInstance = (key: string, tpl: THREE.Group, archetype: SculptedArchetype): THREE.Group => {
    const clone = tpl.clone(true);
    clone.name = `headwear-sculpt-${key}`;
    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const srcMat = node.material;
      if (!(srcMat instanceof THREE.MeshStandardMaterial)) return;
      const mKey = `sculpt:${key}:${srcMat.name}`;
      let mat = headwearMats.get(mKey);
      if (!mat) {
        mat = srcMat.clone();
        mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
        mat.side = THREE.FrontSide;
        if (key === 'spodik' && mat.name === 'fur_mat') mat.color.setHex(0x908680);
        else if (key === 'shtreimel' && mat.name === 'fur_mat') mat.color.setHex(0xffffff);
        else if (key === 'flatHat' && mat.name === 'hat_mat') mat.color.setHex(0x16171d);
        else if (key === 'borsalino' && mat.name === 'hat_mat') mat.color.setHex(0x14151b);
        else if (key === 'turban' && mat.name === 'turban_mat') mat.color.setHex(0xece4d2);
        else if (key === 'tichel' && mat.name === 'tichel_mat') mat.color.setHex(0x2b4562);
        else if (key === 'womanVeil' && mat.name === 'tichel_mat') mat.color.setHex(0xdfd4bc);
        else if (key === 'sheitel' && mat.name === 'sheitel_mat') mat.color.setHex(0xffffff);
        else if (key === 'bukharian' && mat.name === 'bukharian_mat') mat.color.setHex(0xffffff);
        else if (key === 'serugah' && mat.name === 'serugah_mat') mat.color.setHex(0x2d4e8a);
        else if (key === 'kippah' && mat.name === 'serugah_mat') {
          mat.color.setHex(0x161922);
          mat.roughness = 0.90;
          mat.normalScale.set(0.18, 0.18);
        } else if (key === 'ethiopianCap' && mat.name === 'serugah_mat') {
          mat.color.setHex(0xf0ece0);
          mat.roughness = 0.85;
          mat.normalScale.set(0.24, 0.24);
        } else if (key === 'womanHat' && mat.name === 'beret_mat') mat.color.setHex(0x3b2434);
        if (mat.name === 'sheitel_mat' || mat.name === 'fur_mat') attachHeroHairAniso(mat);
        else if (mat.name === 'hat_mat') attachHeroClothSheen(mat, 0xd8dce4, 0.18);
        else if (mat.name === 'tichel_mat') attachHeroClothSheen(mat, 0xeef0f4, 0.24);
        else if (mat.name === 'turban_mat') attachHeroClothSheen(mat, 0xf6efe0, 0.20);
        else if (mat.name === 'beret_mat') attachHeroClothSheen(mat, 0xe8d8e4, 0.22);
        else if (mat.name === 'bukharian_mat') attachHeroClothSheen(mat, 0xf2e4c4, 0.26);
        mat.needsUpdate = true;
        headwearMats.set(mKey, mat);
      }
      node.material = mat;
    });
    const headScale = archetype === 'human_woman_sculpt' ? 0.94
      : archetype === 'human_child_sculpt' ? 0.91
        : (archetype === 'human_elder_sculpt' || archetype === 'human_seated_sculpt') ? 0.97
          : 1.0;
    if (key === 'spodik') {
      clone.scale.set(0.88 * headScale, 1.24 * headScale, 0.90 * headScale);
    } else if (key === 'flatHat') {
      clone.scale.set(1.04 * headScale, headScale, 1.04 * headScale);
    } else {
      clone.scale.setScalar(headScale);
    }
    clone.position.set(0, 0, 0);
    return clone;
  };

  const getHeadwear = (key: string, archetype: SculptedArchetype): THREE.Object3D | null => {
    if (key === 'none') return null;
    if (activeTier && key in SCULPTED_HEADWEAR_ASSETS) {
      const assetName = SCULPTED_HEADWEAR_ASSETS[key as keyof typeof SCULPTED_HEADWEAR_ASSETS];
      const tpl = ensureSculptedHeadwear(assetName, activeTier);
      if (tpl) return buildSculptedHeadwearInstance(key, tpl, archetype);
    }
    const tx = ensureHwTex();
    const cachedGeom = (k: string, build: () => THREE.BufferGeometry) => {
      let g = headwearGeoms.get(k);
      if (!g) { g = build(); headwearGeoms.set(k, g); }
      return g;
    };

    if (key === 'borsalino' || key === 'flatHat') {
      const grp = new THREE.Group();
      grp.name = `headwear-${key}`;
      const isFlat = key === 'flatHat';
      const crownGeo = cachedGeom(key, () => {
        const pts = isFlat
          ? [[0.156, 0.046], [0.148, 0.034], [0.094, 0.034], [0.093, 0.118], [0.080, 0.124], [0, 0.120]]
          : [[0.158, 0.034], [0.132, 0.026], [0.092, 0.034], [0.088, 0.120], [0.064, 0.138], [0, 0.126]];
        const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 24);
        if (!isFlat) {
          // Subtle front pinch on Borsalino fedora crown
          const pos = g.getAttribute('position');
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
            if (y > 0.06 && z > 0.02) {
              const k = Math.min(1, (y - 0.06) / 0.07) * Math.min(1, (z - 0.02) / 0.08);
              pos.setX(i, x * (1 - 0.18 * k));
            }
          }
          g.computeVertexNormals();
        }
        g.scale(0.95, 1, 1.09);
        return g;
      });
      const bandGeo = cachedGeom(`${key}-band`, () => {
        const g = new THREE.CylinderGeometry(0.092, 0.094, 0.022, 22);
        g.scale(0.95, 1, 1.09);
        g.translate(0, 0.047, 0);
        return g;
      });
      const feltMat = stdMat('felt-black', { color: 0x16171d, roughness: 0.90, normalMap: tx?.feltNormal ?? null, normalScale: new THREE.Vector2(0.45, 0.45) });
      const ribbonMat = stdMat('hat-ribbon', { color: 0x0d0e13, roughness: 0.38 });
      grp.add(new THREE.Mesh(crownGeo, feltMat), new THREE.Mesh(bandGeo, ribbonMat));
      return grp;
    }

    if (key === 'shtreimel' || key === 'spodik') {
      const grp = new THREE.Group();
      grp.name = `headwear-${key}`;
      const isSpodik = key === 'spodik';
      const bodyGeo = cachedGeom(key, () => {
        const pts = isSpodik
          ? [[0.088, 0.032], [0.114, 0.048], [0.120, 0.120], [0.118, 0.212], [0.096, 0.228], [0, 0.226]]
          : [[0.090, 0.032], [0.146, 0.044], [0.158, 0.084], [0.152, 0.128], [0.126, 0.148], [0, 0.145]];
        const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 22);
        g.scale(isSpodik ? 0.98 : 1.02, 1, isSpodik ? 1.04 : 1.06);
        return g;
      });
      const capGeo = cachedGeom(`${key}-cap`, () => {
        const g = new THREE.CylinderGeometry(isSpodik ? 0.084 : 0.112, isSpodik ? 0.092 : 0.120, 0.016, 18);
        g.translate(0, isSpodik ? 0.224 : 0.145, 0);
        return g;
      });
      const furMat = stdMat(
        isSpodik ? 'spodik-fur' : 'shtreimel-fur',
        {
          color: isSpodik ? 0x624e44 : 0x997055,
          map: tx?.furAlbedo ?? null,
          normalMap: tx?.furNormal ?? null,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughness: 0.94,
        },
      );
      const topMat = stdMat('velvet-cap', { color: 0x16161c, roughness: 0.88 });
      grp.add(new THREE.Mesh(bodyGeo, furMat), new THREE.Mesh(capGeo, topMat));
      // Subtle curled side peyos framing the temples
      const peyosGeo = cachedGeom('peyos', () => {
        const parts: THREE.BufferGeometry[] = [];
        for (const s of [-1, 1]) {
          const p = new THREE.CylinderGeometry(0.008, 0.0055, 0.105, 7);
          p.rotateZ(s * 0.08);
          p.translate(s * 0.084, -0.024, 0.022);
          parts.push(p);
        }
        return mergeSimple(parts);
      });
      grp.add(new THREE.Mesh(peyosGeo, stdMat('peyos-hair', { color: 0x2a1c14, roughness: 0.86 })));
      return grp;
    }

    if (key === 'bukharian') {
      const grp = new THREE.Group();
      grp.name = 'headwear-bukharian';
      const capGeo = cachedGeom('bukharian', () => {
        const g = new THREE.CylinderGeometry(0.082, 0.090, 0.060, 20);
        g.translate(0, 0.082, -0.008);
        return g;
      });
      const rimGeo = cachedGeom('bukharian-rim', () => {
        const g = new THREE.TorusGeometry(0.088, 0.006, 6, 22);
        g.rotateX(Math.PI / 2);
        g.translate(0, 0.056, -0.008);
        return g;
      });
      grp.add(
        new THREE.Mesh(capGeo, stdMat('bukharian', { color: 0x204282, roughness: 0.72, normalMap: tx?.linenNormal ?? null, normalScale: new THREE.Vector2(0.35, 0.35) })),
        new THREE.Mesh(rimGeo, stdMat('gold-trim', { color: 0xd4a644, roughness: 0.38, metalness: 0.65 })),
      );
      return grp;
    }

    if (key === 'ethiopianCap') {
      const g = cachedGeom('ethiopianCap', () => {
        const s = new THREE.SphereGeometry(0.087, 16, 10, 0, TAU, 0, Math.PI * 0.50);
        s.translate(0, 0.046, -0.010);
        return s;
      });
      return new THREE.Mesh(g, stdMat('ethiopian-cap', { color: 0xf0ece0, roughness: 0.85, normalMap: tx?.linenNormal ?? null, normalScale: new THREE.Vector2(0.3, 0.3) }));
    }

    if (key === 'serugah') {
      const g = cachedGeom('serugah', () => {
        const s = new THREE.SphereGeometry(0.086, 16, 10, 0, TAU, 0, Math.PI * 0.44);
        s.translate(0, 0.048, -0.012);
        return s;
      });
      return new THREE.Mesh(g, stdMat('serugah', {
        color: 0xffffff,
        map: tx?.knitAlbedo ?? null,
        normalMap: tx?.knitNormal ?? null,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.88,
      }));
    }

    if (key === 'kippah') {
      const g = cachedGeom('kippah', () => {
        const s = new THREE.SphereGeometry(0.088, 16, 10, 0, TAU, 0, Math.PI * 0.48);
        s.translate(0, 0.044, -0.012);
        return s;
      });
      return new THREE.Mesh(g, stdMat('kippah-velvet', { color: 0x161922, roughness: 0.88 }));
    }

    if (key === 'turban') {
      const g = cachedGeom('turban', () => {
        const t = new THREE.LatheGeometry(
          [[0.090, 0.036], [0.114, 0.070], [0.118, 0.112], [0.100, 0.148], [0.062, 0.168], [0, 0.172]].map(([r, y]) => new THREE.Vector2(r, y)), 20,
        );
        t.scale(0.98, 1, 1.04);
        return t;
      });
      return new THREE.Mesh(g, stdMat('turban-linen', {
        color: 0xe8e0cc, roughness: 0.86, normalMap: tx?.linenNormal ?? null, normalScale: new THREE.Vector2(0.6, 0.6),
      }));
    }

    if (key === 'tichel' || key === 'womanVeil') {
      const g = cachedGeom(key, () => {
        const crown = new THREE.SphereGeometry(0.095, 18, 12, 0, TAU, 0, Math.PI * 0.58);
        crown.scale(0.99, 1.03, 1.09);
        crown.translate(0, 0.030, -0.010);
        const drape = new THREE.SphereGeometry(0.088, 16, 12);
        drape.scale(1.06, 1.38, 0.62);
        drape.translate(0, -0.068, -0.068);
        return mergeSimple([crown, drape]);
      });
      return new THREE.Mesh(g, stdMat(key, {
        color: key === 'tichel' ? 0x2b4562 : 0xdfd4bc, roughness: 0.84, normalMap: tx?.linenNormal ?? null, normalScale: new THREE.Vector2(0.45, 0.45),
      }));
    }

    if (key === 'womanHat') {
      const g = cachedGeom('womanHat', () => {
        const s = new THREE.SphereGeometry(0.098, 16, 10, 0, TAU, 0, Math.PI * 0.52);
        s.scale(1.04, 0.65, 1.06);
        s.translate(0, 0.064, -0.018);
        return s;
      });
      return new THREE.Mesh(g, stdMat('woman-beret', {
        color: 0x3b2434, roughness: 0.86, normalMap: tx?.feltNormal ?? null, normalScale: new THREE.Vector2(0.4, 0.4),
      }));
    }

    const g = cachedGeom('sheitel', () => {
      const crown = new THREE.SphereGeometry(0.092, 18, 12, 0, TAU, 0, Math.PI * 0.56);
      crown.scale(0.99, 1.02, 1.06);
      crown.translate(0, 0.036, -0.024);
      const fall = new THREE.SphereGeometry(0.084, 16, 12);
      fall.scale(1.05, 1.30, 0.66);
      fall.translate(0, -0.056, -0.062);
      return mergeSimple([crown, fall]);
    });
    return new THREE.Mesh(g, stdMat('sheitel', {
      color: 0xffffff,
      map: tx?.hairAlbedo ?? null,
      normalMap: tx?.hairNormal ?? null,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.78,
    }));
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
    if (p.heritage === 'ethiopian') return 'ethiopianCap';
    if (s === 9) return 'bukharian';
    if (p.heritage === 'teimani' && (p.ageGroup === 'elder' || p.face === 'elder' || p.face === 'spodik')) return 'kippah';
    if ((p.heritage === 'sefardi' || p.heritage === 'mizrachi') && (p.face === 'elder' || p.face === 'spodik')) {
      return s === 8 ? 'borsalino' : 'kippah';
    }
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

  /** Open bound folio Sefer (Bayis Shlishi) resting flush atop both supinated seated palms (FrontSide, TB_NO_POINT_LIGHTS). */
  const getSeferProp = (archetype: SculptedArchetype): THREE.Group => {
    let coverG = propGeoms.get('sefer-cover');
    if (!coverG) {
      coverG = new THREE.BoxGeometry(0.152, 0.009, 0.185);
      propGeoms.set('sefer-cover', coverG);
    }
    let spineG = propGeoms.get('sefer-spine');
    if (!spineG) {
      spineG = new THREE.BoxGeometry(0.022, 0.013, 0.187);
      propGeoms.set('sefer-spine', spineG);
    }
    let pageG = propGeoms.get('sefer-page');
    if (!pageG) {
      pageG = new THREE.BoxGeometry(0.142, 0.015, 0.172);
      propGeoms.set('sefer-page', pageG);
    }
    let inkG = propGeoms.get('sefer-ink');
    if (!inkG) {
      inkG = new THREE.BoxGeometry(0.105, 0.002, 0.135);
      propGeoms.set('sefer-ink', inkG);
    }
    let coverM = propMats.get('sefer-cover');
    if (!coverM) {
      coverM = new THREE.MeshStandardMaterial({ name: 'hero-sefer-cover', color: 0x3b2416, roughness: 0.72, metalness: 0.06, side: THREE.FrontSide });
      coverM.defines = { ...coverM.defines, TB_NO_POINT_LIGHTS: '' };
      propMats.set('sefer-cover', coverM);
    }
    let pageM = propMats.get('sefer-page');
    if (!pageM) {
      pageM = new THREE.MeshStandardMaterial({ name: 'hero-sefer-page', color: 0xede4cc, roughness: 0.92, metalness: 0, side: THREE.FrontSide });
      pageM.defines = { ...pageM.defines, TB_NO_POINT_LIGHTS: '' };
      propMats.set('sefer-page', pageM);
    }
    let inkM = propMats.get('sefer-ink');
    if (!inkM) {
      inkM = new THREE.MeshStandardMaterial({ name: 'hero-sefer-ink', color: 0xc9bda0, roughness: 0.95, metalness: 0, side: THREE.FrontSide });
      inkM.defines = { ...inkM.defines, TB_NO_POINT_LIGHTS: '' };
      propMats.set('sefer-ink', inkM);
    }
    const grp = new THREE.Group();
    grp.name = 'hero-open-sefer';
    grp.add(new THREE.Mesh(spineG, coverM));
    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      const board = new THREE.Mesh(coverG, coverM);
      board.position.set(side * 0.078, 0.002, 0);
      const leaf = new THREE.Mesh(pageG, pageM);
      leaf.position.set(side * 0.074, 0.013, 0);
      const ink = new THREE.Mesh(inkG, inkM);
      ink.position.set(side * 0.074, 0.0215, 0);
      wing.add(board, leaf, ink);
      wing.rotation.z = side * 0.12;
      grp.add(wing);
    }
    // `chestPropMount` sits at exact character midline x=0 inside `bone_chest` so books/scrolls stay symmetric with both palms.
    if (archetype === 'human_seated_suit_sculpt') {
      grp.position.set(0, 0.058, 0.020);
      grp.rotation.set(-0.58, 0, 0);
    } else {
      grp.position.set(0, 0.050, 0.022);
      grp.rotation.set(-0.56, 0, 0);
    }
    return grp;
  };

  /** Authentic unrolled horizontal parchment scroll on wooden Atzei Chaim rollers for Bayis Sheni & earlier eras (Bava Basra 13b–14a). */
  const getScrollProp = (archetype: SculptedArchetype): THREE.Group => {
    let rodG = propGeoms.get('scroll-rod');
    if (!rodG) {
      rodG = new THREE.CylinderGeometry(0.009, 0.009, 0.245, 8);
      rodG.rotateX(Math.PI / 2);
      propGeoms.set('scroll-rod', rodG);
    }
    let flangeG = propGeoms.get('scroll-flange');
    if (!flangeG) {
      flangeG = new THREE.CylinderGeometry(0.017, 0.017, 0.010, 8);
      flangeG.rotateX(Math.PI / 2);
      propGeoms.set('scroll-flange', flangeG);
    }
    let rollG = propGeoms.get('scroll-roll');
    if (!rollG) {
      rollG = new THREE.CylinderGeometry(0.018, 0.018, 0.180, 10);
      rollG.rotateX(Math.PI / 2);
      propGeoms.set('scroll-roll', rollG);
    }
    let sheetG = propGeoms.get('scroll-sheet');
    if (!sheetG) {
      sheetG = new THREE.BoxGeometry(0.282, 0.004, 0.174);
      propGeoms.set('scroll-sheet', sheetG);
    }
    let inkG = propGeoms.get('scroll-ink');
    if (!inkG) {
      inkG = new THREE.BoxGeometry(0.098, 0.002, 0.136);
      propGeoms.set('scroll-ink', inkG);
    }
    let woodM = propMats.get('scroll-wood');
    if (!woodM) {
      woodM = new THREE.MeshStandardMaterial({ name: 'hero-scroll-wood', color: 0x6b4423, roughness: 0.78, metalness: 0, side: THREE.FrontSide });
      woodM.defines = { ...woodM.defines, TB_NO_POINT_LIGHTS: '' };
      propMats.set('scroll-wood', woodM);
    }
    let klafM = propMats.get('scroll-klaf');
    if (!klafM) {
      klafM = new THREE.MeshStandardMaterial({ name: 'hero-scroll-klaf', color: 0xe8dcc0, roughness: 0.90, metalness: 0, side: THREE.FrontSide });
      klafM.defines = { ...klafM.defines, TB_NO_POINT_LIGHTS: '' };
      propMats.set('scroll-klaf', klafM);
    }
    let inkM = propMats.get('scroll-ink');
    if (!inkM) {
      inkM = new THREE.MeshStandardMaterial({ name: 'hero-scroll-ink', color: 0xc8ba9c, roughness: 0.95, metalness: 0, side: THREE.FrontSide });
      inkM.defines = { ...inkM.defines, TB_NO_POINT_LIGHTS: '' };
      propMats.set('scroll-ink', inkM);
    }
    const grp = new THREE.Group();
    grp.name = 'hero-open-scroll';
    for (const side of [-1, 1]) {
      const rod = new THREE.Mesh(rodG, woodM);
      rod.position.set(side * 0.145, 0.006, 0);
      const roll = new THREE.Mesh(rollG, klafM);
      roll.position.set(side * 0.145, 0.006, 0);
      const fTop = new THREE.Mesh(flangeG, woodM);
      fTop.position.set(side * 0.145, 0.006, -0.095);
      const fBot = new THREE.Mesh(flangeG, woodM);
      fBot.position.set(side * 0.145, 0.006, 0.095);
      grp.add(rod, roll, fTop, fBot);
      const ink = new THREE.Mesh(inkG, inkM);
      ink.position.set(side * 0.060, 0.0145, 0);
      grp.add(ink);
    }
    const sheet = new THREE.Mesh(sheetG, klafM);
    sheet.position.set(0, 0.012, 0);
    grp.add(sheet);
    // Mounted on `chestPropMount` at exact character midline x=0; rollers rest cleanly atop both palms.
    if (archetype === 'human_seated_suit_sculpt') {
      grp.position.set(0, 0.086, 0.020);
      grp.rotation.set(-0.58, 0, 0);
    } else {
      grp.position.set(0, 0.078, 0.022);
      grp.rotation.set(-0.56, 0, 0);
    }
    return grp;
  };

  const initSlot = (archetype: SculptedArchetype, tier: HeroAssetTier, root: THREE.Group): PoolSlot => {
    const slot: PoolSlot = {
      archetype, tier, root,
      bones: {},
      boneRest: {},
      defaultFaceMap: null,
      skinnedMeshes: [],
      clonedMaterials: [],
      skeletons: [],
      headwearMesh: null, headwearKey: '',
      beardGroup: null, beardMatCore: null, beardKey: '',
      propMesh: null, propKey: '',
      gazeYaw: 0, gazePitch: 0,
      personKey: null, blinkSeed: 0, distM: 1e9, touched: false,
    };
    root.traverse((node) => {
      switch (node.name) {
        case 'bone_pelvis': slot.bones.pelvis = node; break;
        case 'bone_spine': slot.bones.spine = node; break;
        case 'bone_chest': slot.bones.chest = node; break;
        case 'bone_neck': slot.bones.neck = node; break;
        case 'bone_head': slot.bones.head = node; break;
        case 'bone_arm_l': slot.bones.armL = node; break;
        case 'bone_forearm_l': slot.bones.forearmL = node; break;
        case 'bone_arm_r': slot.bones.armR = node; break;
        case 'bone_forearm_r': slot.bones.forearmR = node; break;
        case 'bone_leg_l': slot.bones.legL = node; break;
        case 'bone_shin_l': slot.bones.shinL = node; break;
        case 'bone_foot_l': slot.bones.footL = node; break;
        case 'bone_leg_r': slot.bones.legR = node; break;
        case 'bone_shin_r': slot.bones.shinR = node; break;
        case 'bone_foot_r': slot.bones.footR = node; break;
        case 'socket_headwear': slot.socketHeadwear = node; break;
        case 'socket_beard': slot.socketBeard = node; break;
        case 'socket_hand_r': slot.socketHandR = node; break;
      }
      if (node instanceof THREE.Mesh && !(node instanceof THREE.SkinnedMesh)) {
        if (node.name.endsWith('_eye_l')) { slot.eyeL = node; slot.eyeLRest = node.quaternion.clone(); }
        else if (node.name.endsWith('_eye_r')) { slot.eyeR = node; slot.eyeRRest = node.quaternion.clone(); }
        const mat = node.material;
        if (mat instanceof THREE.MeshStandardMaterial && mat.name === 'eye_cornea_mat') {
          const cloned = mat.clone();
          cloned.defines = { ...cloned.defines, TB_NO_POINT_LIGHTS: '' };
          slot.clonedMaterials.push(cloned);
          node.material = cloned;
          slot.eyeMat = cloned;
          attachHeroEyeCornea(cloned);
        }
      }
      if (node instanceof THREE.SkinnedMesh) {
        node.castShadow = quality === 'ultra';
        node.receiveShadow = true;
        slot.skinnedMeshes.push(node);
        slot.skeletons.push(node.skeleton);
        if (node.name === 'head_sculpt' && node.morphTargetInfluences?.length) {
          slot.headMesh = node;
          const dict = node.morphTargetDictionary;
          slot.blinkMorphIndex = dict ? dict.blink : 0;
          slot.smileMorphIndex = dict?.smile;
          slot.talkMorphIndex = dict?.talk;
          slot.browMorphIndex = dict?.brow;
          slot.faceSephardiIdx = dict?.face_sephardi;
          slot.faceTeimaniIdx = dict?.face_teimani;
          slot.faceEthiopianIdx = dict?.face_ethiopian;
          slot.faceBroadIdx = dict?.face_broad;
        }
        if (node.name === 'tallis_tzitzis') slot.tallisMesh = node;
        if (node.name === 'tallis_mantle') slot.tallisMantleMesh = node;
        const mat = node.material;
        if (mat instanceof THREE.MeshStandardMaterial) {
          const cloned = mat.clone();
          cloned.defines = { ...cloned.defines, TB_NO_POINT_LIGHTS: '' };
          slot.clonedMaterials.push(cloned);
          node.material = cloned;
          if (mat.name === 'garment_mat') {
            slot.garmentMat = cloned;
            attachHeroClothSheen(cloned, 0xede6da, archetype === 'human_man_kapote_sculpt' ? 0.34 : 0.26);
          } else if (mat.name === 'trim_mat') {
            slot.trimMat = cloned;
            attachHeroClothSheen(cloned, 0xe8e2d8, 0.22);
          } else if (mat.name === 'shirt_mat') {
            slot.shirtMat = cloned;
            attachHeroClothSheen(cloned, 0xf6f3ee, 0.16);
          } else if (mat.name === 'skin_mat') {
            slot.skinMat = cloned;
            slot.defaultFaceMap = cloned.map;
            attachHeroSkinSSS(cloned);
          } else if (mat.name === 'skin_limbs_mat') {
            slot.limbsMat = cloned;
            attachHeroSkinSSS(cloned);
          } else if (mat.name === 'eye_cornea_mat') {
            slot.eyeMat = cloned;
            attachHeroEyeCornea(cloned);
          } else if (mat.name === 'scalp_hair_mat') {
            slot.scalpHairMat = cloned;
            attachHeroHairAniso(cloned);
          } else if (mat.name === 'tallis_mat') {
            attachHeroClothSheen(cloned, 0xf2eee4, 0.22);
          } else if (mat.name === 'tallis_mantle_mat') {
            attachHeroClothSheen(cloned, 0xf2eee4, 0.24);
          }
        }
      }
    });
    // Capture Blender bone rest quaternions BEFORE any animation mutates them so `setBoneDelta` preserves exact rest pose!
    root.updateMatrixWorld(true);
    for (const [bKey, bone] of Object.entries(slot.bones)) {
      if (!bone) continue;
      const parentWorld = bone.parent
        ? bone.parent.getWorldQuaternion(new THREE.Quaternion())
        : new THREE.Quaternion();
      slot.boneRest[bKey] = {
        local: bone.quaternion.clone(),
        parentWorld,
        parentWorldInv: parentWorld.clone().invert(),
      };
    }
    // Measure exact model-space rest leg lengths & sagittal pitches for 2-bone analytical IK.
    if (slot.bones.legL && slot.bones.shinL && slot.bones.footL) {
      const hipW = slot.bones.legL.getWorldPosition(new THREE.Vector3());
      const kneeW = slot.bones.shinL.getWorldPosition(new THREE.Vector3());
      const ankW = slot.bones.footL.getWorldPosition(new THREE.Vector3());
      const dz1 = kneeW.z - hipW.z;
      const dy1 = hipW.y - kneeW.y;
      const dz2 = ankW.z - kneeW.z;
      const dy2 = kneeW.y - ankW.y;
      slot.legMetrics = {
        L1: Math.max(0.15, Math.hypot(dz1, dy1)),
        L2: Math.max(0.15, Math.hypot(dz2, dy2)),
        restHipY: hipW.y,
        restHipZ: hipW.z,
        restAnkY: ankW.y,
        restAnkZ: ankW.z,
        restThighPitch: Math.atan2(dz1, dy1),
        restShinPitch: Math.atan2(dz2, dy2),
      };
    }
    // Counter-rotate sockets so headwear, skin-locked beards, Sefer, and staff sit upright regardless of parent bone tail orientation.
    if (slot.socketHeadwear && slot.bones.head) {
      slot.socketHeadwear.quaternion.copy(slot.bones.head.getWorldQuaternion(new THREE.Quaternion())).invert();
    }
    if (slot.socketBeard && slot.bones.head) {
      slot.socketBeard.quaternion.copy(slot.bones.head.getWorldQuaternion(new THREE.Quaternion())).invert();
    }
    if (slot.socketHandR && slot.bones.forearmR) {
      slot.socketHandR.quaternion.copy(slot.bones.forearmR.getWorldQuaternion(new THREE.Quaternion())).invert();
    }
    if (slot.bones.chest && slot.socketHandR) {
      const sockW = slot.socketHandR.getWorldPosition(new THREE.Vector3());
      const chestInv = slot.bones.chest.matrixWorld.clone().invert();
      const mount = new THREE.Group();
      mount.name = 'chest_prop_mount';
      mount.position.copy(new THREE.Vector3(0, sockW.y, sockW.z).applyMatrix4(chestInv));
      mount.quaternion.copy(slot.bones.chest.getWorldQuaternion(new THREE.Quaternion())).invert();
      slot.bones.chest.add(mount);
      slot.chestPropMount = mount;
    }
    root.visible = false;
    heroGroup.add(root);
    slots.push(slot);
    return slot;
  };

  const ensureLoaded = (archetype: SculptedArchetype, tier: HeroAssetTier): void => {
    const key = `${tier}/${archetype}`;
    if (ready.has(key) || loading.has(key) || failed.has(key)) return;
    loading.add(key);
    const epoch = tierEpoch;
    assets.load(archetype, tier).then(
      (root) => {
        if (epoch === tierEpoch) loading.delete(key);
        if (disposed || epoch !== tierEpoch || activeTier !== tier) {
          root.traverse((n) => { if (n instanceof THREE.SkinnedMesh) n.skeleton.dispose(); });
          return;
        }
        archetypeTemplates.set(key, root);
        ready.add(key);
        if (slots.length < maxPoolFor(quality)) {
          initSlot(archetype, tier, cloneSkinned(root) as THREE.Group);
        }
      },
      () => {
        if (epoch !== tierEpoch) return;
        loading.delete(key);
        failed.add(key);
      },
    );
  };

  /** Take one slot out of the scene and free what only it owns: bone textures and its own copies of the materials. */
  const releaseSlot = (slot: PoolSlot): void => {
    slot.root.removeFromParent();
    for (const sk of slot.skeletons) sk.dispose();
    for (const m of slot.clonedMaterials) m.dispose();
  };

  /** A slot of this archetype that no one has taken in this frame. A plain loop: this runs for every candidate of every frame. */
  const freeSlotOf = (archetype: SculptedArchetype, tier: HeroAssetTier): PoolSlot | undefined => {
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i]!;
      if (!s.touched && s.archetype === archetype && s.tier === tier) return s;
    }
    return undefined;
  };

  const createSlotSync = (archetype: SculptedArchetype, tier: HeroAssetTier): PoolSlot | null => {
    const key = `${tier}/${archetype}`;
    if (!ready.has(key)) { ensureLoaded(archetype, tier); return null; }
    const existing = freeSlotOf(archetype, tier);
    if (existing) return existing;
    const tpl = archetypeTemplates.get(key);
    if (!tpl) { ensureLoaded(archetype, tier); return null; }
    if (slots.length >= maxPoolFor(quality)) {
      // The pool is full. A slot of another archetype that stood idle through the whole last frame (`endFrame` took
      // its person away, and nobody has taken it in this frame) gives its place. A slot that only waits for its own
      // person later in this frame is never taken, so two archetypes cannot take one slot from each other in turn.
      let idle = -1;
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i]!;
        if (!s.touched && s.personKey === null) { idle = i; break; }
      }
      if (idle < 0) return null;
      releaseSlot(slots[idle]!);
      slots.splice(idle, 1);
    }
    return initSlot(archetype, tier, cloneSkinned(tpl) as THREE.Group);
  };

  const applySlotStyle = (slot: PoolSlot, p: NearHeroPersonInfo): void => {
    const faceMap = faceTextureFor(p, slot);
    if (slot.skinMat) {
      if (faceMap && slot.skinMat.map !== faceMap) {
        slot.skinMat.map = faceMap;
        slot.skinMat.needsUpdate = true;
      }
      const isNeutralLight = p.ageGroup === 'child' || p.isWoman || p.face === 'bare' || p.ageGroup === 'elder';
      // mh-skin-ethiopian.webp is already melanin-calibrated; avoid double-darkening it with a dark RGB multiply.
      const usingCalibratedEth = p.heritage === 'ethiopian' && Boolean(faceMap && faceMap !== slot.defaultFaceMap);
      const whiteMix = usingCalibratedEth
        ? 0.80
        : isNeutralLight
          ? (p.heritage === 'ethiopian' ? 0.22 : p.heritage === 'teimani' ? 0.35 : (p.heritage === 'sefardi' || p.heritage === 'mizrachi') ? 0.48 : 0.65)
          : (p.heritage === 'ethiopian' ? 0.42 : 0.68);
      linearColor(p.skin, tmpColor).lerp(whiteColor, whiteMix);
      slot.skinMat.color.copy(tmpColor);
    }
    // Note: NEVER overwrite slot.eyeMat.map — eye_cornea_mat keeps its dedicated photoreal iris + sclera map!
    if (slot.scalpHairMat) {
      linearColor(p.hairRgb, tmpColor);
      slot.scalpHairMat.color.setRGB(
        Math.min(0.75, tmpColor.r * 0.68 + 0.016),
        Math.min(0.72, tmpColor.g * 0.68 + 0.013),
        Math.min(0.68, tmpColor.b * 0.68 + 0.011),
      );
    }
    if (slot.limbsMat) {
      // p.skin is a white-centered multiplier, NOT a flesh RGB color; multiply the true heritage cheek base by slot.skinMat.color.
      const baseRgb = HERITAGE_LIMB_BASE_SRGB[faceKeyFor(p)] ?? HERITAGE_LIMB_BASE_SRGB['mh-skin-ashkenazi']!;
      slot.limbsMat.color.setRGB(baseRgb[0] / 255, baseRgb[1] / 255, baseRgb[2] / 255, THREE.SRGBColorSpace);
      if (slot.skinMat) slot.limbsMat.color.multiply(slot.skinMat.color);
      slot.limbsMat.color.multiplyScalar(0.86);
    }
    if (slot.garmentMat) {
      linearColor(p.dye, slot.garmentMat.color);
      const lift = Math.max(0, 0.032 - Math.max(slot.garmentMat.color.r, slot.garmentMat.color.g, slot.garmentMat.color.b));
      if (lift > 0) slot.garmentMat.color.setRGB(slot.garmentMat.color.r + lift, slot.garmentMat.color.g + lift, slot.garmentMat.color.b + lift * 1.15);
    }
    if (slot.trimMat) {
      if (slot.archetype === 'human_man_suit_sculpt') {
        if (p.kind === 'shirt') {
          slot.trimMat.color.setHex(0x1e283b); // Navy slacks for Dati Leumi shirtsleeve Shabbat attire
        } else {
          linearColor(p.dye, slot.trimMat.color).multiplyScalar(0.90);
          const lift = Math.max(0, 0.026 - Math.max(slot.trimMat.color.r, slot.trimMat.color.g, slot.trimMat.color.b));
          if (lift > 0) slot.trimMat.color.setRGB(slot.trimMat.color.r + lift, slot.trimMat.color.g + lift, slot.trimMat.color.b + lift * 1.12);
        }
      } else if (slot.archetype === 'human_man_kapote_sculpt') {
        // Dark silk gartel & charcoal trousers; Yerushalmi golden-ochre kaftans stay paired with dark trousers
        const lum = p.dye[0] * 0.3 + p.dye[1] * 0.59 + p.dye[2] * 0.11;
        if (lum > 0.25) slot.trimMat.color.setHex(0x15161c);
        else {
          linearColor(p.dye, slot.trimMat.color).multiplyScalar(0.84);
          const lift = Math.max(0, 0.024 - Math.max(slot.trimMat.color.r, slot.trimMat.color.g, slot.trimMat.color.b));
          if (lift > 0) slot.trimMat.color.setRGB(slot.trimMat.color.r + lift, slot.trimMat.color.g + lift, slot.trimMat.color.b + lift * 1.12);
        }
      } else if (modern && !p.isSacred && (slot.archetype === 'human_seated_sculpt' || slot.archetype === 'human_seated_suit_sculpt' || slot.archetype === 'human_grounded_sculpt')) {
        linearColor(p.dye, slot.trimMat.color).multiplyScalar(0.82);
        const lift = Math.max(0, 0.022 - Math.max(slot.trimMat.color.r, slot.trimMat.color.g, slot.trimMat.color.b));
        if (lift > 0) slot.trimMat.color.setRGB(slot.trimMat.color.r + lift, slot.trimMat.color.g + lift, slot.trimMat.color.b + lift * 1.12);
      } else {
        linearColor(p.altColor, slot.trimMat.color);
      }
    }
    if (slot.shirtMat) slot.shirtMat.color.setHex(0xf6f4ee);
    if (slot.tallisMesh) slot.tallisMesh.visible = !p.isWoman;
    if (slot.tallisMantleMesh) slot.tallisMantleMesh.visible = !p.isWoman && (!modern || p.isSacred);

    // Headwear socket
    const hwKey = headwearKeyFor(p);
    if (slot.socketHeadwear && slot.headwearKey !== hwKey) {
      if (slot.headwearMesh) { slot.headwearMesh.removeFromParent(); slot.headwearMesh = null; }
      const hw = getHeadwear(hwKey, slot.archetype);
      if (hw) { slot.socketHeadwear.add(hw); slot.headwearMesh = hw; }
      slot.headwearKey = hwKey;
    }

    // Skin-locked sculpted beard GLB on socket_beard (FrontSide strictly, zero DoubleSide overhead!)
    const bKey = beardStyleFor(p);
    if (slot.socketBeard && slot.beardKey !== bKey) {
      if (slot.beardGroup) { slot.beardGroup.removeFromParent(); slot.beardGroup = null; }
      if (bKey !== 'none' && activeTier && bKey in SCULPTED_BEARD_ASSETS) {
        const assetName = SCULPTED_BEARD_ASSETS[bKey as keyof typeof SCULPTED_BEARD_ASSETS];
        const tpl = ensureSculptedBeard(assetName, activeTier);
        if (tpl) {
          const g = tpl.clone(true);
          g.name = `beard-sculpt-${bKey}`;
          const bScale = (slot.archetype === 'human_elder_sculpt' || slot.archetype === 'human_seated_sculpt') ? 0.97 : 1.0;
          g.scale.setScalar(bScale);
          g.traverse((node) => {
            if (!(node instanceof THREE.Mesh)) return;
            const srcMat = node.material;
            if (!(srcMat instanceof THREE.MeshStandardMaterial)) return;
            if (!slot.beardMatCore) {
              const cloned = srcMat.clone();
              cloned.side = THREE.FrontSide;
              cloned.defines = { ...cloned.defines, TB_NO_POINT_LIGHTS: '' };
              attachHeroHairAniso(cloned);
              slot.beardMatCore = cloned;
              slot.clonedMaterials.push(cloned);
            } else if (slot.beardMatCore.map !== srcMat.map || slot.beardMatCore.normalMap !== srcMat.normalMap) {
              slot.beardMatCore.map = srcMat.map;
              slot.beardMatCore.normalMap = srcMat.normalMap;
              slot.beardMatCore.needsUpdate = true;
            }
            node.material = slot.beardMatCore;
          });
          slot.socketBeard.add(g);
          slot.beardGroup = g;
          slot.beardKey = bKey;
        }
      } else {
        slot.beardKey = bKey;
      }
    }
    if (slot.beardMatCore) {
      linearColor(p.hairRgb, tmpColor);
      slot.beardMatCore.color.setRGB(
        Math.min(1.0, tmpColor.r * 1.45 + 0.032),
        Math.min(1.0, tmpColor.g * 1.45 + 0.026),
        Math.min(1.0, tmpColor.b * 1.45 + 0.022),
      );
    }

    // Apply deterministic heritage + per-person cranial/facial identity morphs (zero-clamped at neck seam & hat crown).
    if (slot.headMesh?.morphTargetInfluences) {
      const infl = slot.headMesh.morphTargetInfluences;
      const setM = (idx: number | undefined, val: number): void => {
        if (idx !== undefined && idx >= 0 && idx < infl.length) infl[idx] = val;
      };
      setM(slot.faceSephardiIdx, 0);
      setM(slot.faceTeimaniIdx, 0);
      setM(slot.faceEthiopianIdx, 0);
      setM(slot.faceBroadIdx, 0);
      const s1 = hashKey(p.personKey + ':f1');
      const s2 = hashKey(p.personKey + ':f2');
      if (p.heritage === 'sefardi' || p.heritage === 'mizrachi') {
        setM(slot.faceSephardiIdx, 0.65 + 0.30 * s1);
        setM(slot.faceBroadIdx, 0.15 * s2);
      } else if (p.heritage === 'teimani') {
        setM(slot.faceTeimaniIdx, 0.70 + 0.25 * s1);
      } else if (p.heritage === 'ethiopian') {
        setM(slot.faceEthiopianIdx, 0.75 + 0.25 * s1);
      } else {
        setM(slot.faceBroadIdx, 0.15 + 0.55 * s1);
        setM(slot.faceSephardiIdx, 0.20 * s2);
      }
    }

    // Staff strictly for Ish Har HaBayis (Middos 1:2); era-aware open Sefer (Bayis Shlishi) vs horizontal scroll (Bayis Sheni & earlier); none for seated women.
    const isSeatedHero = !p.isWoman && (p.kind === 'seated' || p.kind === 'sacredSeated');
    const pKey = p.personaId === 'ish_har_habayis'
      ? 'staff'
      : (isSeatedHero ? `${modern ? 'sefer' : 'scroll'}:${slot.archetype}` : 'none');
    if (slot.socketHandR && slot.propKey !== pKey) {
      if (slot.propMesh) { slot.propMesh.removeFromParent(); slot.propMesh = null; }
      const twoHandParent = slot.chestPropMount ?? slot.socketHandR;
      if (pKey === 'staff') {
        const s = getStaffProp();
        slot.socketHandR.add(s);
        slot.propMesh = s;
      } else if (pKey.startsWith('sefer:')) {
        const sf = getSeferProp(slot.archetype);
        twoHandParent.add(sf);
        slot.propMesh = sf;
      } else if (pKey.startsWith('scroll:')) {
        const sc = getScrollProp(slot.archetype);
        twoHandParent.add(sc);
        slot.propMesh = sc;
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
    slot.gazeYaw = 0;
    slot.gazePitch = 0;
    slot.blinkSeed = hashKey(p.personKey);
    slot.personKey = p.personKey;
  };

  /** Compute exact ankle target relative to model root (ground-locked 60%-stance, both + and - stair treads). */
  const heroFootTarget = (
    a: number,
    reachAmos: number,
    go: number,
    footUpAmos: number,
    stairAmt: number,
    scaleY: number,
    widthScale: number,
    archHeightM: number,
    m: LegRestMetrics,
  ): { zNorm: number; targetZ: number; targetY: number; isSwing: boolean; stairOff: number; heelRise: number } => {
    const isSwing = a >= 0.6;
    const swing = isSwing ? (a - 0.6) / 0.4 : 0;
    const zNorm = !isSwing
      ? 1 - a / 0.3
      : -1 + 2 * THREE.MathUtils.smoothstep(swing, 0, 1);
    const zLocal = (zNorm * reachAmos * go * archHeightM) / (3.65 * Math.max(0.75, widthScale));
    const stairOff = THREE.MathUtils.clamp((footUpAmos * AMAH) / Math.max(0.01, scaleY), -0.36, 0.36);
    const swingLift = isSwing ? Math.sin(swing * Math.PI) ** 0.85 * (0.068 + 0.055 * stairAmt) * go : 0;
    const heelRise = !isSwing && a >= 0.46 ? Math.sin(((a - 0.46) / 0.14) * Math.PI * 0.5) * 0.024 * go : 0;
    const strikeLift = !isSwing && a < 0.08 ? (1 - a / 0.08) * 0.010 * go : 0;
    return {
      zNorm,
      targetZ: m.restAnkZ + zLocal,
      targetY: m.restAnkY + stairOff + swingLift + heelRise + strikeLift,
      isSwing,
      stairOff,
      heelRise,
    };
  };

  /** Exact 2-bone sagittal analytical leg IK solver locking soles cleanly onto ground & stairs. */
  const heroFootKinematics = (
    a: number,
    target: ReturnType<typeof heroFootTarget>,
    go: number,
    m: LegRestMetrics,
    pelvisDrop: number,
  ): { zNorm: number; hip: number; knee: number; ankle: number } => {
    const hipY = m.restHipY + pelvisDrop;
    const vz = target.targetZ - m.restHipZ;
    const vy = Math.max(0.05, hipY - target.targetY);
    const maxReach = (m.L1 + m.L2) * 0.996;
    const minReach = Math.max(0.18, Math.abs(m.L1 - m.L2) + 0.04);
    const d = THREE.MathUtils.clamp(Math.hypot(vz, vy), minReach, maxReach);
    const baseAng = Math.atan2(vz, vy);
    const cosKnee = THREE.MathUtils.clamp((m.L1 * m.L1 + m.L2 * m.L2 - d * d) / (2 * m.L1 * m.L2), -1, 1);
    const kneeFlex = Math.PI - Math.acos(cosKnee);
    const cosAlpha = THREE.MathUtils.clamp((m.L1 * m.L1 + d * d - m.L2 * m.L2) / (2 * m.L1 * d), -1, 1);
    const alpha = Math.acos(cosAlpha);
    const thighWorld = baseAng + alpha;
    const shinWorld = thighWorld - kneeFlex;
    const hip = m.restThighPitch - thighWorld;
    const knee = (m.restShinPitch - shinWorld) - hip;
    let ankle = -(hip + knee);
    const flat = ankle;
    if (go > 0.02) {
      const swingAnkle = flat - 0.06 * go;
      const strikeAnkle = flat - 0.16 * go;
      if (a < 0.10) ankle = THREE.MathUtils.lerp(strikeAnkle, flat, THREE.MathUtils.smoothstep(a, 0, 0.10));
      else if (a < 0.46) ankle = flat;
      else if (a < 0.60) ankle = flat + 0.20 * Math.sin(((a - 0.46) / 0.14) * Math.PI * 0.5) * go;
      else if (a < 0.72) ankle = THREE.MathUtils.lerp(flat + 0.20 * go, swingAnkle, THREE.MathUtils.smoothstep(a, 0.60, 0.72));
      else if (a < 0.90) ankle = swingAnkle;
      else ankle = THREE.MathUtils.lerp(swingAnkle, strikeAnkle, THREE.MathUtils.smoothstep(a, 0.90, 1.0));
    }
    return { zNorm: target.zNorm, hip, knee, ankle };
  };

  /** Solve shoulder pitch/roll + elbow bend from harHabayisLife hand targets relative to shoulder. */
  const heroArmTarget = (
    hx: number,
    hy: number,
    hz: number,
    sideSign: -1 | 1,
  ): { pitch: number; yaw: number; roll: number; elbow: number } => {
    const sx = sideSign * 0.35;
    const sy = 2.66;
    const dx = hx - sx;
    const dy = hy - sy;
    const dz = hz;
    const horiz = Math.hypot(dx, dz);
    const dist = Math.hypot(dx, dy, dz);
    // Negative pitch swings downward arm forward (+Z); elbow bends forward with negative rx.
    const pitch = -Math.atan2(dz, Math.max(0.08, -dy));
    const clampedPitch = THREE.MathUtils.clamp(pitch, -2.35, 0.75);
    const roll = THREE.MathUtils.clamp(sideSign * Math.atan2(Math.abs(dx) * (dx * sideSign > 0 ? 1 : -0.35), Math.max(0.18, Math.hypot(dy, dz))), -0.95, 0.95);
    const yaw = THREE.MathUtils.clamp(dx * 0.45, -0.55, 0.55);
    const bend = THREE.MathUtils.clamp(1.0 - (dist - 0.35) / 1.05, 0.08, 1.35);
    return {
      pitch: clampedPitch + bend * 0.22,
      yaw,
      roll: horiz > 0.05 ? roll * 0.65 : 0,
      elbow: -bend,
    };
  };

  /** Multi-harmonic 15-bone human locomotion + seated debate gestures + micro-saccades + double-blinks. */
  const syncSlotPose = (slot: PoolSlot, p: NearHeroPersonInfo, pose: NearHeroPose): void => {
    const isSeatedWomanHero = slot.archetype === 'human_seated_woman_sculpt';
    const isSeatedHero = slot.archetype === 'human_seated_sculpt' || slot.archetype === 'human_seated_suit_sculpt';
    const isGroundedHero = slot.archetype === 'human_grounded_sculpt';
    const isLowPosture = isSeatedHero || isSeatedWomanHero || isGroundedHero;
    const archH = ARCHETYPE_HEIGHT_M[slot.archetype];
    // Match exact 1-amah bench/ground scale (`0.48 m`) on both seated & cross-legged heroes across amah standards.
    const scaleY = isLowPosture
      ? p.size * (AMAH / 0.48)
      : (p.size * 3.65 * AMAH) / archH;
    const scaleXZ = scaleY * p.widthScale;
    const seed = slot.blinkSeed;
    const go = isLowPosture ? 0 : pose.go;
    const stairAmt = pose.stairs ?? 0;
    const aR = THREE.MathUtils.euclideanModulo(pose.steps, 1);
    const aL = THREE.MathUtils.euclideanModulo(pose.steps + 0.5, 1);
    const phase = pose.steps * TAU;
    const cCos = go > 0.02 ? Math.cos(phase) : 0;
    const fallbackLegM: LegRestMetrics = {
      L1: 0.25 * archH, L2: 0.25 * archH, restHipY: 0.53 * archH, restHipZ: 0,
      restAnkY: 0.04 * archH, restAnkZ: 0, restThighPitch: 0, restShinPitch: 0,
    };
    const legM = slot.legMetrics ?? fallbackLegM;
    const tL = !isLowPosture ? heroFootTarget(aL, pose.reach, go, pose.leftUp ?? 0, stairAmt, scaleY, p.widthScale, archH, legM) : null;
    const tR = !isLowPosture ? heroFootTarget(aR, pose.reach, go, pose.rightUp ?? 0, stairAmt, scaleY, p.widthScale, archH, legM) : null;
    // Derive vertical pelvis drop directly from stance-leg reach (inverted-pendulum ground lock — ZERO hovering!)
    let pelvisDrop = 0;
    if (tL && tR && (go > 0.02 || Math.abs(tL.stairOff) > 0.004 || Math.abs(tR.stairOff) > 0.004)) {
      const maxReach = (legM.L1 + legM.L2) * 0.996;
      const dropFor = (tg: NonNullable<typeof tL>, aVal: number): number => {
        if (tg.isSwing && go > 0.02) return 0;
        const horiz = Math.abs(tg.targetZ - legM.restHipZ);
        const vert = Math.sqrt(Math.max(0.01, maxReach * maxReach - horiz * horiz));
        const loadDip = go > 0.02 && aVal < 0.22 ? Math.sin((aVal / 0.22) * Math.PI) * 0.014 * go : 0;
        return Math.min(0, (tg.targetY + vert) - legM.restHipY - loadDip);
      };
      pelvisDrop = THREE.MathUtils.clamp(Math.min(dropFor(tL, aL), dropFor(tR, aR)), -0.18 * archH, 0);
    }
    const swayX = go > 0.02
      ? -Math.sin(phase) * 0.018 * go
      : Math.sin(elapsedTime * 0.42 + seed * TAU) * (isLowPosture ? 0.002 : 0.006);
    const breathWave = Math.sin(elapsedTime * (1.35 + seed * 0.25) + seed * TAU);

    const worldX = pose.x * AMAH;
    const worldY = pose.y * AMAH;
    const worldZ = pose.z * AMAH;
    slot.root.position.set(
      worldX + Math.cos(pose.yaw) * swayX,
      worldY + pelvisDrop * scaleY + pose.breath * 0.010 * breathWave,
      worldZ - Math.sin(pose.yaw) * swayX,
    );
    slot.root.rotation.set(0, pose.yaw, 0);
    slot.root.scale.set(scaleXZ, scaleY, scaleXZ);

    // Subtle periodic micro-saccades + damped gaze toward nearby viewer OR Torah-circle speaking sage.
    let targetGazeYaw = 0;
    let targetGazePitch = 0;
    if (liveCamWorld && go < 0.15) {
      const dx = liveCamWorld.x - worldX;
      const dz = liveCamWorld.z - worldZ;
      const d = Math.hypot(dx, dz);
      if (d > 0.8 && d < 6.5) {
        let rel = Math.atan2(dx, dz) - pose.yaw;
        while (rel > Math.PI) rel -= TAU;
        while (rel < -Math.PI) rel += TAU;
        if (Math.abs(rel) < 1.15) {
          const w = THREE.MathUtils.clamp((6.5 - d) / 4.0, 0, 1) * (1 - go * 5);
          targetGazeYaw = THREE.MathUtils.clamp(rel * 0.48, -0.36, 0.36) * w;
          targetGazePitch = -0.03 * w;
        }
      }
    } else if (pose.lookTarget && go < 0.18) {
      const dx = pose.lookTarget[0] - worldX;
      const dy = pose.lookTarget[1] - (worldY + archH * scaleY * 0.88);
      const dz = pose.lookTarget[2] - worldZ;
      const dH = Math.hypot(dx, dz);
      if (dH > 0.35) {
        let rel = Math.atan2(dx, dz) - pose.yaw;
        while (rel > Math.PI) rel -= TAU;
        while (rel < -Math.PI) rel += TAU;
        targetGazeYaw = THREE.MathUtils.clamp(rel * 0.65, -0.46, 0.46);
        targetGazePitch = THREE.MathUtils.clamp(-Math.atan2(dy, dH) * 0.5, -0.20, 0.20);
      }
    }
    const dtGaze = elapsedTime - lastElapsedTime;
    const gazeAlpha = dtGaze > 0 && dtGaze < 0.20 ? 1 - Math.exp(-5.0 * dtGaze) : 1;
    slot.gazeYaw += (targetGazeYaw - slot.gazeYaw) * gazeAlpha;
    slot.gazePitch += (targetGazePitch - slot.gazePitch) * gazeAlpha;
    const lookYaw = Math.sin(elapsedTime * 0.62 + seed * 11.3) * 0.055 * (1 - go * 0.7) + slot.gazeYaw * 0.70;
    const lookPitch = Math.sin(elapsedTime * 0.47 + seed * 7.7) * 0.030 * (1 - go * 0.6) + slot.gazePitch * 0.70;

    const { pelvis, spine, chest, neck, head, armL, forearmL, armR, forearmR, legL, shinL, footL, legR, shinR, footR } = slot.bones;
    const setBoneDelta = (bKey: string, bone: THREE.Object3D | undefined, rx: number, ry: number, rz: number): void => {
      if (!bone) return;
      const rest = slot.boneRest[bKey];
      if (!rest) return;
      if (rx === 0 && ry === 0 && rz === 0) {
        bone.quaternion.copy(rest.local);
        return;
      }
      tmpDeltaQ.setFromEuler(tmpEuler.set(rx, ry, rz));
      bone.quaternion.copy(rest.parentWorldInv).multiply(tmpDeltaQ).multiply(rest.parentWorld).multiply(rest.local);
    };
    const hipYaw = go > 0.02 ? (cCos * 0.072 + Math.sin(phase * 2) * 0.010) * go : 0;
    const hipRoll = go > 0.02 ? -Math.sin(phase) * 0.026 * go : 0;
    const weightShift = go < 0.05 && !isLowPosture ? Math.sin(elapsedTime * 0.38 + seed * TAU) * 0.016 : 0;
    // Dignified subtle shuckling / learning sway for seated scholars & cross-legged courtyard learners
    const learnSway = isLowPosture ? Math.sin(elapsedTime * (1.1 + seed * 0.4) + seed * TAU) * 0.045 : 0;

    setBoneDelta('pelvis', pelvis, 0, hipYaw, hipRoll + weightShift);
    setBoneDelta('spine', spine, (pose.lean + p.stoop) * 0.55 + learnSway * 0.65, -hipYaw * 0.45, pose.side * 0.6 - weightShift * 0.6);
    setBoneDelta('chest', chest, (pose.lean + p.stoop) * 0.45 + breathWave * 0.014 + learnSway * 0.45, -hipYaw * 1.25, pose.side * 0.4);
    setBoneDelta('neck', neck, (pose.nod - p.stoop * 0.45) * 0.45 + lookPitch * 0.45, pose.twist * 0.45 + lookYaw * 0.45, pose.tilt * 0.4);
    setBoneDelta('head', head, (pose.nod - p.stoop * 0.45) * 0.55 + lookPitch * 0.55 - learnSway * 0.35, pose.twist * 0.55 + lookYaw * 0.55, pose.tilt * 0.6);

    if (isSeatedHero) {
      // Keep legs, arms, and hands rigid in rest pose so `chestPropMount` and both palms sway symmetrically with the torso.
      setBoneDelta('legL', legL, 0, 0, 0);
      setBoneDelta('legR', legR, 0, 0, 0);
      setBoneDelta('shinL', shinL, 0, 0, 0);
      setBoneDelta('shinR', shinR, 0, 0, 0);
      setBoneDelta('footL', footL, 0, 0, 0);
      setBoneDelta('footR', footR, 0, 0, 0);
      setBoneDelta('armL', armL, 0, 0, 0);
      setBoneDelta('armR', armR, 0, 0, 0);
      setBoneDelta('forearmL', forearmL, 0, 0, 0);
      setBoneDelta('forearmR', forearmR, 0, 0, 0);
    } else if (isGroundedHero || isSeatedWomanHero) {
      // Cross-legged disciples & seated women keep legs and hands serene at rest
      setBoneDelta('legL', legL, 0, 0, 0);
      setBoneDelta('legR', legR, 0, 0, 0);
      setBoneDelta('shinL', shinL, 0, 0, 0);
      setBoneDelta('shinR', shinR, 0, 0, 0);
      setBoneDelta('footL', footL, 0, 0, 0);
      setBoneDelta('footR', footR, 0, 0, 0);
      setBoneDelta('armL', armL, 0.015 * breathWave, 0, 0);
      setBoneDelta('armR', armR, 0.015 * breathWave, 0, 0);
      setBoneDelta('forearmL', forearmL, 0, 0, 0);
      setBoneDelta('forearmR', forearmR, 0, 0, 0);
    } else {
      // Ground-locked 60%-stance analytical 2-bone leg IK + stair tread stepping (ascending & descending).
      const kL = heroFootKinematics(aL, tL!, go, legM, pelvisDrop);
      const kR = heroFootKinematics(aR, tR!, go, legM, pelvisDrop);
      setBoneDelta('legL', legL, kL.hip, 0, 0);
      setBoneDelta('legR', legR, kR.hip, 0, 0);
      setBoneDelta('shinL', shinL, kL.knee, 0, 0);
      setBoneDelta('shinR', shinR, kR.knee, 0, 0);
      setBoneDelta('footL', footL, kL.ankle, 0, 0);
      setBoneDelta('footR', footR, kR.ankle, 0, 0);

      // Gate active hand targeting on explicit customHands flag or deviation relative to stride-synced neutral hands.
      const handMask = pose.customHands ?? 0;
      const neutralRz = 0.16 - 0.30 * go * cCos;
      const neutralLz = 0.16 + 0.30 * go * cCos;
      const rightDev = Math.hypot(pose.rx + 0.45, pose.ry - 1.42, pose.rz - neutralRz);
      const leftDev = Math.hypot(pose.lx - 0.45, pose.ly - 1.42, pose.lz - neutralLz);
      const swingR = go > 0.02 ? -kR.zNorm * 0.30 * go : 0;
      const swingL = go > 0.02 ? -kL.zNorm * 0.30 * go : 0;
      if (pose.torchGrip && slot.socketHandR) {
        // The sculpt already bends the elbow by about a radian at rest. A second full
        // bend would put the torch at his temple. Open it when the watchman dozes.
        const lowered = pose.ry < 1.6;
        const lift = pose.ry - 2.15;
        setBoneDelta('armR', armR, lowered ? 0.05 : -0.15, 0, lowered ? -0.16 : (pose.rx + 0.45) * 0.65);
        setBoneDelta('forearmR', forearmR, lowered ? 0.56 : 0.06 - lift, 0, 0);
        // Follow only the socket's parent chain, including stride and breathing,
        // without forcing another world-matrix pass over the rig or scene.
        const grip = pose.torchGrip.set(0, 0, 0);
        for (let node: THREE.Object3D | null = slot.socketHandR; node && node !== slot.root; node = node.parent) {
          grip.multiply(node.scale).applyQuaternion(node.quaternion).add(node.position);
        }
        grip.multiply(slot.root.scale);
        grip.x += swayX;
        grip.y += slot.root.position.y - worldY;
        grip.divideScalar(p.size * AMAH);
      } else if ((handMask & 1) !== 0 || rightDev > 0.18) {
        const tgtR = heroArmTarget(pose.rx, pose.ry, pose.rz, -1);
        const wR = (handMask & 1) !== 0 ? 1 : THREE.MathUtils.clamp((rightDev - 0.18) / 0.25, 0, 1);
        setBoneDelta('armR', armR, THREE.MathUtils.lerp(swingL, tgtR.pitch, wR), tgtR.yaw * wR, tgtR.roll * wR);
        setBoneDelta('forearmR', forearmR, THREE.MathUtils.lerp(-0.04 - Math.max(0, -swingL) * 0.36, tgtR.elbow, wR), 0, 0);
      } else {
        setBoneDelta('armR', armR, swingL, 0, 0);
        setBoneDelta('forearmR', forearmR, -0.04 - Math.max(0, -swingL) * 0.36, 0, 0);
      }
      if ((handMask & 2) !== 0 || leftDev > 0.18) {
        const tgtL = heroArmTarget(pose.lx, pose.ly, pose.lz, 1);
        const wL = (handMask & 2) !== 0 ? 1 : THREE.MathUtils.clamp((leftDev - 0.18) / 0.25, 0, 1);
        setBoneDelta('armL', armL, THREE.MathUtils.lerp(swingR, tgtL.pitch, wL), tgtL.yaw * wL, tgtL.roll * wL);
        setBoneDelta('forearmL', forearmL, THREE.MathUtils.lerp(-0.04 - Math.max(0, -swingR) * 0.36, tgtL.elbow, wL), 0, 0);
      } else {
        setBoneDelta('armL', armL, swingR, 0, 0);
        setBoneDelta('forearmL', forearmL, -0.04 - Math.max(0, -swingR) * 0.36, 0, 0);
      }
    }

    // Subtle eyeball tracking layered on top of head rotation around exact eyeball centers
    const eyeYaw = THREE.MathUtils.clamp(slot.gazeYaw * 0.38, -0.12, 0.12);
    const eyePitch = THREE.MathUtils.clamp(slot.gazePitch * 0.45, -0.06, 0.06);
    if (slot.eyeL && slot.eyeLRest) {
      tmpDeltaQ.setFromEuler(tmpEuler.set(eyePitch, eyeYaw, 0));
      slot.eyeL.quaternion.copy(slot.eyeLRest).multiply(tmpDeltaQ);
    }
    if (slot.eyeR && slot.eyeRRest) {
      tmpDeltaQ.setFromEuler(tmpEuler.set(eyePitch, eyeYaw, 0));
      slot.eyeR.quaternion.copy(slot.eyeRRest).multiply(tmpDeltaQ);
    }

    // Deterministic staggered 3D eyelid blink with occasional natural double-blink
    if (
      slot.headMesh?.morphTargetInfluences
      && slot.blinkMorphIndex !== undefined
      && slot.blinkMorphIndex >= 0
      && slot.blinkMorphIndex < slot.headMesh.morphTargetInfluences.length
    ) {
      const period = 3.4 + seed * 2.6;
      const tMod = (elapsedTime + seed * 7.0) % period;
      let blink = 0;
      if (tMod < 0.055) blink = tMod / 0.055;
      else if (tMod < 0.085) blink = 1;
      else if (tMod < 0.15) blink = 1 - (tMod - 0.085) / 0.065;
      else if (seed > 0.72 && tMod > 0.22 && tMod < 0.35) {
        const dt2 = tMod - 0.22;
        blink = dt2 < 0.05 ? dt2 / 0.05 : 1 - (dt2 - 0.05) / 0.08;
      }
      slot.headMesh.morphTargetInfluences[slot.blinkMorphIndex] = Math.max(0, Math.min(1, blink));
    }
    if (slot.headMesh?.morphTargetInfluences) {
      const infl = slot.headMesh.morphTargetInfluences;
      if (slot.smileMorphIndex !== undefined && slot.smileMorphIndex >= 0 && slot.smileMorphIndex < infl.length) {
        let greetW = 0;
        if (liveCamWorld && go < 0.15) {
          const dx = liveCamWorld.x - worldX;
          const dz = liveCamWorld.z - worldZ;
          const d = Math.hypot(dx, dz);
          if (d > 0.8 && d < 6.5) {
            let rel = Math.atan2(dx, dz) - pose.yaw;
            while (rel > Math.PI) rel -= TAU;
            while (rel < -Math.PI) rel += TAU;
            if (Math.abs(rel) < 1.15) greetW = THREE.MathUtils.clamp((6.5 - d) / 4.0, 0, 1);
          }
        }
        const smileVal = p.personaId === 'hakafah_mourner'
          ? 0
          : 0.22 + 0.14 * Math.max(0, Math.sin(elapsedTime * 0.35 + seed * 9.3)) + 0.14 * greetW;
        infl[slot.smileMorphIndex] = Math.max(0, Math.min(1, smileVal));
      }
      if (slot.talkMorphIndex !== undefined && slot.talkMorphIndex >= 0 && slot.talkMorphIndex < infl.length) {
        const isSpeaker = isSeatedHero || p.personaId === 'portico_questioner' || (go < 0.05 && !isLowPosture && seed > 0.45);
        const talkGate = 0.5 + 0.5 * Math.sin(elapsedTime * 0.72 + seed * 6.4);
        const syllable = Math.max(0, Math.sin(elapsedTime * (5.2 + seed * 1.4) + seed * 11.7));
        const talkVal = isSpeaker ? Math.min(0.48, 0.48 * talkGate * (0.25 + 0.75 * syllable)) : 0;
        infl[slot.talkMorphIndex] = Math.max(0, Math.min(1, talkVal));
      }
      if (slot.browMorphIndex !== undefined && slot.browMorphIndex >= 0 && slot.browMorphIndex < infl.length) {
        const isThinker = isSeatedHero || isGroundedHero || p.personaId === 'portico_questioner';
        const browVal = p.personaId === 'hakafah_mourner'
          ? 0.36
          : isThinker
            ? 0.14 + 0.28 * Math.max(0, Math.sin(elapsedTime * 0.55 + seed * 8.3))
            : 0;
        infl[slot.browMorphIndex] = Math.max(0, Math.min(1, browVal));
      }
    }
  };

  return {
    setQuality(next) {
      quality = next;
      const tier = tierForQuality(next);
      if (tier !== activeTier) {
        const prevTier = activeTier;
        activeTier = tier;
        tierEpoch++;
        for (const s of slots) releaseSlot(s);
        slots.length = 0;
        for (const root of archetypeTemplates.values()) disposeSkeletons(root);
        archetypeTemplates.clear();
        ready.clear();
        sculptedHwTemplates.clear();
        sculptedBeardTemplates.clear();
        // Loads of the old tier are void now (see `tierEpoch`): forget them, so that coming back to it loads again.
        loading.clear();
        sculptedHwLoading.clear();
        sculptedBeardLoading.clear();
        // The materials of the sculpted headwear are copies that still point at the textures of the old tier.
        // Those textures are freed below: drop the copies, and the new tier makes its own.
        for (const [mKey, m] of headwearMats) {
          if (!mKey.startsWith('sculpt:')) continue;
          m.dispose();
          headwearMats.delete(mKey);
        }
        frameCandidates.length = 0;
        allowedKeys.clear();
        // Every copy is out of the scene: give the models of the old tier back to the library, which frees their
        // geometry and textures on the GPU. Without this each change of tier kept 60–120 MiB that nothing drew.
        // Nothing of the new tier has been asked for yet, so all that the pool holds is of the old one.
        if (prevTier) assets.releaseAll();
      } else {
        const cast = next === 'ultra';
        for (const s of slots) for (const sm of s.skinnedMeshes) sm.castShadow = cast;
      }
    },
    setModern(isModern) { modern = isModern; },
    beginFrame(elapsed, isModern, camWorldPos) {
      lastElapsedTime = elapsedTime;
      elapsedTime = elapsed;
      modern = isModern;
      liveCamWorld = camWorldPos ?? null;
      frameCandidates.length = 0;
      for (const s of slots) s.touched = false;
    },
    updateCandidate(p, pose, viewDistM, visible) {
      if (disposed || !activeTier || !visible || !isEligibleKind(p.kind)) return false;
      let existing: PoolSlot | undefined;
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i]!;
        if (s.personKey === p.personKey && s.tier === activeTier) { existing = s; break; }
      }
      const limit = existing ? RELEASE_DIST_M : PROMOTE_DIST_M;
      if (viewDistM > limit) return false;
      const candidate = candidatePool[frameCandidates.length] ??= { key: '', dist: 0 };
      candidate.key = p.personKey;
      candidate.dist = viewDistM;
      frameCandidates.push(candidate);
      if (allowedKeys.size > 0 && !allowedKeys.has(p.personKey)) return false;
      const arch = archetypeFor(p, modern);
      let slot = existing && existing.archetype === arch ? existing : undefined;
      if (!slot) {
        slot = freeSlotOf(arch, activeTier)
          ?? createSlotSync(arch, activeTier)
          ?? undefined;
      }
      if (!slot) return false;
      slot.touched = true;
      slot.distM = viewDistM;
      if (slot.personKey !== p.personKey || slot.beardKey === '' || slot.headwearKey === '') applySlotStyle(slot, p);
      else if (slot.skinMat && p.ageGroup !== 'child' && !p.isWoman && p.face !== 'bare') {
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
      frameCandidates.sort(nearestFirst);
      allowedKeys.clear();
      const cap = maxPoolFor(quality);
      for (let i = 0; i < frameCandidates.length && i < cap; i++) {
        allowedKeys.add(frameCandidates[i]!.key);
      }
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
      sculptedHwTemplates.clear();
      sculptedBeardTemplates.clear();
      for (const root of archetypeTemplates.values()) disposeSkeletons(root);
      archetypeTemplates.clear();
      frameCandidates.length = 0;
      allowedKeys.clear();
      for (const g of propGeoms.values()) g.dispose();
      propGeoms.clear();
      for (const m of propMats.values()) m.dispose();
      propMats.clear();
      for (const t of heritageFaceMaps.values()) t.dispose();
      heritageFaceMaps.clear();
      if (hwTex) {
        hwTex.furAlbedo.dispose();
        hwTex.furNormal.dispose();
        hwTex.feltNormal.dispose();
        hwTex.linenNormal.dispose();
        hwTex.knitAlbedo.dispose();
        hwTex.knitNormal.dispose();
        hwTex.hairAlbedo.dispose();
        hwTex.hairNormal.dispose();
        hwTex = null;
      }
      assets.releaseAll();
    },
  };
}

// ---------------------------------------------------------------------------
// The rigged people of the Mikdash Organic Forge (`hero_*_sculpt`)
// ---------------------------------------------------------------------------

/**
 * Puts a rigged person in the place of a simple one, in the scenes of the Avodah and of the Korbanos.
 *
 * - Loads only on `high` (`lite` GLB) and on `ultra` (`hd` GLB). Below that the simple people stay, and nothing is asked for.
 * - Each clone has bones of its own and moves by `humanRigGait.ts`: it breathes, walks as fast as its root moves, and its hands follow the
 *   hands of the simple person that it replaces (`pose`). What that person holds stays in view.
 * - Bounds hold each person in every pose, and wherever the hands may reach. The sculpt carries `userData.worldBounds`, by which the engine
 *   knows it as a figure that moves (`engine/visibility.ts`), and `onSwap` tells the scene that its meshes have changed.
 * - This file made the clones, so it alone frees their skeletons, each of them once.
 */
export type HeroHumanAsset = 'hero_kohen_lavan_sculpt' | 'hero_kohen_gadol_sculpt' | 'hero_levi_sculpt' | 'hero_pilgrim_man_sculpt' | 'hero_pilgrim_woman_sculpt'
  | 'hero_shlishi_man_sculpt' | 'hero_shlishi_woman_sculpt' | 'hero_biblical_man_sculpt' | 'hero_biblical_woman_sculpt';

/** What a scene changes from frame to frame. All places are in the frame of the root. */
export interface HeroHumanPose {
  mode?: HumanGaitMode;
  /** How far the root itself is tilted forward. The sculpt stands upright on flat soles whatever the root does. */
  tilt: number;
  /** How far the body leans forward from the ankles. */
  lean: number;
  /** A bow from the hips, in radians. */
  bend: number;
  /** How far the root is lifted off the ground, as in the bob of a walk. The sculpt stays on the ground. */
  lift: number;
  readonly right: THREE.Vector3;
  readonly left: THREE.Vector3;
  /** Null lets the arm hang, or do what the mode does. */
  rightPalm: HumanPalm | null;
  leftPalm: HumanPalm | null;
}
export const heroHumanPose = (): HeroHumanPose =>
  ({ tilt: 0, lean: 0, bend: 0, lift: 0, right: new THREE.Vector3(), left: new THREE.Vector3(), rightPalm: null, leftPalm: null });

export interface HeroHumanTarget {
  /** Root of the simple person: its feet at y = 0, its face to +Z. */
  readonly root: THREE.Group;
  readonly asset: HeroHumanAsset;
  /** Size of the sculpt in the units of the root. A man of the sculpt is 1.75 m tall. */
  readonly scale?: number;
  readonly position?: readonly [number, number, number];
  readonly rotationY?: number;
  /** What the person does. By default he stands, and walks when his root moves. */
  readonly mode?: HumanGaitMode;
  /** From 0 (free) to 1: how still the head stays. */
  readonly calm?: number;
  readonly pose?: HeroHumanPose;
  /** Where the eyes rest, in the frame of the root. */
  readonly look?: THREE.Vector3;
  /** Height of the ground in the frame of the sculpt, for a slope. */
  readonly ground?: HumanGround;
  /** The same for the hem of his robe, which hangs over the steps and does not follow each of them. Without it the robe goes with the feet. */
  readonly hem?: HumanGround;
  /** Length of a stride, which is two steps, in the frame of the sculpt, for who must come down on certain places. By default it goes with the speed. */
  readonly stride?: () => number;
  /**
   * Dyes for the plain cloth (a suit with its trousers), the mantle, the sash and the head cloth. In the dress of the Mishkan and of the First House the mantle is the
   * tunic of a man, over his long under-tunic (`cloth`), and the simlah of a woman. Skin, hair, shirt and tzitzis keep their own colours.
   */
  readonly cloth?: number;
  readonly mantle?: number;
  readonly sash?: number;
  readonly scarf?: number;
  /** Shoes come off before one enters Har HaBayis (Berachos 9:5), so all are barefoot. This gives a man in the streets of the city sandals. */
  readonly sandals?: boolean;
  /** Closed leather shoes of this colour, for a man or a woman in the streets of the city. They cover the whole foot. */
  readonly shoes?: number;
  /** His hands are closed round the four kinds. `FOUR_KINDS_HELD` says where these are in his hands. */
  readonly holdsFourKinds?: boolean;
  /** The scene draws this hand itself, for example one whose fingers hold a bird. */
  readonly ownHand?: 'left' | 'right';
  /** Which children of the root stay in view, such as what the hands hold. By default the shadow on the ground. */
  readonly keepVisible?: (child: THREE.Object3D) => boolean;
}

export interface HeroHumanManager {
  register(target: HeroHumanTarget): () => void;
  setQuality(quality: QualityPreset): void;
  /** Move all people in view. `dt` in seconds: without it, the time since the last call. A clock that stands still gives a still picture. */
  update(elapsed: number, dt?: number): void;
  /** Whether the sculpt of this person is in view now, with bones that move. */
  isRigged(root: THREE.Object3D): boolean;
  dispose(): void;
}
export interface HeroHumanManagerOptions {
  /**
   * `applySafeClothTint` of humanFigures.ts, which dyes the cloth. The scenes hand it over. With an import here, the bundler joins the shaders
   * and the mountain into one file, which waits for the model of the Temple while that file waits for the shaders, and then the page does not start.
   */
  tintCloth: typeof applySafeClothTint;
  /** Called when a sculpt has come (`sculpt`) or gone (null), after the meshes below `root` have changed. */
  readonly onSwap?: (root: THREE.Group, sculpt: THREE.Group | null) => void;
}

/**
 * The engine lists the meshes of a part of the scene once, and a sculpt comes and goes long after that. This has the part listed again, and
 * its shadows drawn again. `refreshStaticRoot` takes all below it for still from now on, so what moved before is told to go on moving.
 */
export function listAgain(part: THREE.Object3D): void {
  const moving: THREE.Object3D[] = [];
  part.traverse((object) => { if (object.matrixAutoUpdate) moving.push(object); });
  refreshStaticRoot(part);
  for (const object of moving) object.matrixAutoUpdate = true;
}

/** A gown that touches the ground must keep its hem level, so the foot under it hardly rolls. */
const HERO_ROLL: Partial<Record<HeroHumanAsset, number>> = { hero_pilgrim_woman_sculpt: 0.1, hero_shlishi_woman_sculpt: 0.1, hero_biblical_woman_sculpt: 0.1 };
const HERO_TELEPORT_MPS = 6;
/** The longest time that `createHumanGait` takes in one update, in seconds. */
const GAIT_MOST = 0.1;
/** Room beyond the poses that were looked at, in metres. */
const HERO_SPARE = 0.05;
/**
 * The engine draws the shadow map again as soon as a box has moved by a centimetre, which a walker does in each frame. So the boxes of all
 * people move together, on every fourth frame, and have this much room for the way in between, in metres.
 */
const HERO_BOUNDS_FRAMES = 4;
const HERO_BOUNDS_ROOM = 0.12;
/** Everything that a person may do, for the bounds: how it stands, the mode, the speed in m/s and a number of moments to look at. */
const HERO_REACH: readonly (readonly [lean: number, bend: number, mode: HumanGaitMode, speed: number, moments: number])[] = [
  [0, 0, 'idle', 0, 10], [0, 0, 'auto', 0.5, 12], [0, 0, 'auto', 1, 12], [0, 0, 'auto', 1.6, 12], [0, 0, 'semichah', 0, 8], [0, 0, 'avodah_hold', 0, 8], [0, 0, 'prayer_bow', 0, 8], [0, 0, 'blessing', 0, 8],
  [0.2, 0, 'semichah', 0, 6], [0.4, 0, 'semichah', 0, 6], [-0.35, 0, 'auto', 0.8, 10], [0, 0.45, 'idle', 0, 6], [0, 0.9, 'avodah_hold', 0, 6], [0.2, 0.9, 'idle', 0, 6],
];

/**
 * Give the skinned meshes of a template bounds that hold them in every pose, and return the bounds of the whole person. Every clone inherits
 * them. A skinned vertex lies between the places to which its bones carry it, so the boxes of the vertices of each bone, moved with the
 * bones, hold the whole mesh. A scene may lead a hand to any place, so round each shoulder the full length of the arm is taken as well.
 */
function measureHeroReach(template: THREE.Group, soles: HumanSoles | null, hang: number): THREE.Box3 {
  template.updateMatrixWorld(true);
  const parts: { bone: THREE.Bone; box: THREE.Box3 }[] = [];
  const skins: THREE.SkinnedMesh[] = [];
  const point = new THREE.Vector3();
  const inBone = new THREE.Vector3();
  template.traverse((mesh) => {
    if (!(mesh instanceof THREE.SkinnedMesh)) return;
    skins.push(mesh);
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
    const { bones, boneInverses } = mesh.skeleton;
    const boxes: (THREE.Box3 | undefined)[] = [];
    for (let i = 0; i < position!.count; i++) {
      point.fromBufferAttribute(position as THREE.BufferAttribute, i).applyMatrix4(mesh.bindMatrix);
      for (let k = 0; k < 4; k++) {
        if (skinWeight!.getComponent(i, k) <= 0) continue;
        const b = skinIndex!.getComponent(i, k);
        (boxes[b] ??= new THREE.Box3()).expandByPoint(inBone.copy(point).applyMatrix4(boneInverses[b]!));
      }
    }
    boxes.forEach((box, b) => { if (box) parts.push({ bone: bones[b]!, box }); });
  });
  const reach = new THREE.Box3();
  const moved = new THREE.Box3();
  const joint = (name: string): THREE.Vector3 => new THREE.Vector3().setFromMatrixPosition(template.getObjectByName(name)!.matrixWorld);
  // From the shoulder to the fingertips, which lie as far beyond the wrist as 0.7 of the forearm.
  const [shoulder, elbow, wrist] = [joint('upperArmL'), joint('forearmL'), joint('handL')];
  const arm = shoulder.distanceTo(elbow) + elbow.distanceTo(wrist) * 1.7;
  const shoulders = ['upperArmL', 'upperArmR'].map((name) => template.getObjectByName(name)!);
  const look = (): void => {
    template.updateMatrixWorld(true);
    for (const { bone, box } of parts) reach.union(moved.copy(box).applyMatrix4(bone.matrixWorld));
    for (const bone of shoulders) {
      point.setFromMatrixPosition(bone.matrixWorld);
      reach.union(moved.set(point, point).expandByScalar(arm));
    }
  };
  look();
  const gait = createHumanGait(template, soles ? { soles, hang } : { hang });
  for (const [lean, bend, mode, speed, moments] of gait ? HERO_REACH : []) {
    gait!.reset();
    gait!.posture(lean, bend);
    gait!.update(0, 0, 0, 'idle');
    // The way into the pose, the pose, and the way back.
    for (let i = 1; i <= moments; i++) { gait!.update(i * 0.47, 0.09, speed, mode); look(); }
    for (let i = 1; i <= 4; i++) { gait!.update(moments + i * 0.09, 0.09, 0, 'idle'); look(); }
  }
  gait?.reset();
  template.updateMatrixWorld(true);
  reach.expandByScalar(HERO_SPARE);
  const toMesh = new THREE.Matrix4();
  for (const mesh of skins) {
    mesh.boundingBox = reach.clone().applyMatrix4(toMesh.copy(mesh.matrixWorld).invert());
    mesh.boundingSphere = mesh.boundingBox.getBoundingSphere(new THREE.Sphere());
    // The engine reads the box of the geometry when it sorts objects into rooms. The quantized numbers there are not metres.
    mesh.geometry.boundingBox = mesh.boundingBox.clone();
    mesh.geometry.boundingSphere = mesh.boundingSphere.clone();
  }
  return reach;
}

/** A copy of a geometry with buffers of its own, and white vertex colours that `applySafeClothTint` can dye. */
function whiteCopy(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const copy = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) {
    // Keep the type of the numbers: WebGPU reads the bone indices as integers, and positions may be quantized.
    const { count, itemSize, normalized } = attribute;
    const array = attribute instanceof THREE.InterleavedBufferAttribute ? attribute.data.array : attribute.array;
    const own = new THREE.BufferAttribute(new (array.constructor as new (length: number) => THREE.TypedArray)(count * itemSize), itemSize, normalized);
    for (let i = 0; i < count; i++) for (let c = 0; c < itemSize; c++) own.setComponent(i, c, attribute.getComponent(i, c));
    copy.setAttribute(name, own);
  }
  copy.setAttribute('color', new THREE.BufferAttribute(new Float32Array(source.attributes.position!.count * 3).fill(1), 3));
  copy.setIndex(source.index!.clone());
  copy.boundingBox = source.boundingBox?.clone() ?? null;
  copy.boundingSphere = source.boundingSphere?.clone() ?? null;
  return copy;
}

const SANDAL_THICK = 0.011;
/** A leather sole and two straps for each foot, on the bones of the feet. The sculpt is at rest, in its own metres. */
function strapSandals(overlay: THREE.Group, geometries: THREE.BufferGeometry[], materials: THREE.Material[]): void {
  const leather = new THREE.MeshStandardMaterial({ name: 'sandal leather', color: 0x6a4526, roughness: 0.82 });
  leather.defines = { ...leather.defines, TB_NO_POINT_LIGHTS: '' };
  materials.push(leather);
  overlay.updateMatrixWorld(true);
  const toSculpt = overlay.matrixWorld.clone().invert();
  for (const side of [1, -1] as const) {
    const foot = overlay.getObjectByName(side > 0 ? 'footL' : 'footR');
    if (!foot) continue;
    const ankle = new THREE.Vector3().setFromMatrixPosition(foot.matrixWorld).applyMatrix4(toSculpt);
    // Wider at the toes than at the heel, from 7 cm behind the ankle to 19 cm in front of it.
    const outline = new THREE.Shape();
    const edge = [[-0.026, -0.052], [-0.036, -0.02], [-0.033, 0.04], [-0.043, 0.11], [-0.04, 0.16], [-0.012, 0.195], [0.025, 0.19], [0.046, 0.15], [0.05, 0.1], [0.036, 0.03], [0.036, -0.02], [0.026, -0.052], [0, -0.066]] as const;
    outline.setFromPoints(edge.map(([x, z]) => new THREE.Vector2(-x * side, z)));
    const sole = new THREE.ExtrudeGeometry(outline, { depth: SANDAL_THICK, bevelEnabled: false, curveSegments: 4 }).rotateX(Math.PI / 2).translate(ankle.x, 0, ankle.z + 0.012);
    const straps = [[0.052, 0.03, 0.05, 0.047], [0.112, 0.02, 0.05, 0.036]].map(([z, lean, wide, high]) =>
      new THREE.TorusGeometry(1, 0.13, 5, 12, Math.PI).scale(wide!, high!, 0.05).rotateX(-lean! * 8).translate(ankle.x, -0.003, ankle.z + z!));
    for (const geometry of [sole, ...straps]) {
      const mesh = new THREE.Mesh(geometry, leather);
      mesh.name = 'sandal';
      mesh.castShadow = mesh.receiveShadow = true;
      foot.matrixWorld.clone().invert().multiply(overlay.matrixWorld).decompose(mesh.position, mesh.quaternion, mesh.scale);
      foot.add(mesh);
      geometries.push(geometry);
    }
  }
}

/** What all who wear closed shoes on one sculpt share: the shoe of each foot by the name of its bone, and for a shape with feet the same without them. */
type ShodShapes = Map<THREE.BufferGeometry | string, THREE.BufferGeometry>;
const SHOE_THICK = 0.012;
/** How far a shoe stands off the foot in it, how high it reaches, and its places along the foot and round it. */
const SHOE_ROOM = 0.006, SHOE_TOP = 0.088, SHOE_RINGS = 15, SHOE_SIDES = 18;
/** The heel of a shoe is round over so many metres only: behind the ankle its rim has to stay behind the leg, also when he leans back. */
const HEEL_ROUND = 0.012;
/** How far from the ankle a corner of the foot stays that moves into the shoe, as a share of what it was. */
const INTO_SHOE = 0.45;
/**
 * Leaves the foot in a closed shoe undrawn. The leather is stiff, and the instep moves partly with the shin: at each step it would come through. Of the faces
 * that go through the rim, the corners up to 4 mm above it move in towards the ankle, so that the leg comes only out of the opening on top. Who wears the same sculpt
 * with shoes shares the result, which lives as long as `geometry` and uses its other buffers.
 */
function withoutFeet(mesh: THREE.SkinnedMesh, toSculpt: THREE.Matrix4): THREE.BufferGeometry {
  const cut = facesOf(mesh, toSculpt, (a, b, c) => Math.max(a, b, c) >= SHOE_TOP - 0.006);
  const { bones, boneInverses } = mesh.skeleton;
  // At rest all bones put a corner in the same place. The positions of a file are packed, and only this makes metres of them.
  const seat = toSculpt.clone().multiply(bones[0]!.matrixWorld).multiply(boneInverses[0]!).multiply(mesh.bindMatrix);
  const back = seat.clone().invert();
  const ankles = bones.filter(({ name }) => /^foot[LR]$/.test(name)).map((bone) => new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld).applyMatrix4(toSculpt));
  const packed = cut.attributes.position!;
  const position = new THREE.Float32BufferAttribute(packed.count * 3, 3);
  const drawn = new Set(cut.index!.array);
  const p = new THREE.Vector3();
  for (let i = 0; i < packed.count; i++) {
    p.fromBufferAttribute(packed, i).applyMatrix4(seat);
    if (drawn.has(i) && p.y < SHOE_TOP + 0.004) {
      const ankle = ankles.reduce((near, one) => (Math.abs(one.x - p.x) < Math.abs(near.x - p.x) ? one : near));
      p.set(THREE.MathUtils.lerp(ankle.x, p.x, INTO_SHOE), p.y, THREE.MathUtils.lerp(ankle.z, p.z, INTO_SHOE));
    }
    p.applyMatrix4(back);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  cut.setAttribute('position', position);
  return cut;
}
/** The faces of a part of a sculpt at rest for whose corners `wanted` holds, by their heights in its own metres. They use the buffers of that part. */
function facesOf(mesh: THREE.SkinnedMesh, toSculpt: THREE.Matrix4, wanted: (a: number, b: number, c: number) => boolean): THREE.BufferGeometry {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const p = new THREE.Vector3();
  const high = Array.from({ length: geometry.attributes.position!.count }, (_, i) =>
    mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld).applyMatrix4(toSculpt).y);
  const index = geometry.index!;
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (wanted(high[a]!, high[b]!, high[c]!)) kept.push(a, b, c);
  }
  const cut = new THREE.BufferGeometry().setIndex(kept);
  for (const [name, attribute] of Object.entries(geometry.attributes)) cut.setAttribute(name, attribute);
  cut.boundingBox = geometry.boundingBox?.clone() ?? null;
  cut.boundingSphere = geometry.boundingSphere?.clone() ?? null;
  return cut;
}
/** How high the socks reach under trousers, in metres, and their colour. */
const SOCK_TOP = 0.4, SOCK = 0x131316;
/**
 * Dark socks for a man in trousers: with closed shoes he has no bare foot or shin that could be seen between the shoe and the hem. They are the faces of his
 * leg itself, in a cloth of their own, and leave the skin.
 */
function pullOnSocks(skin: THREE.SkinnedMesh, toSculpt: THREE.Matrix4, materials: THREE.Material[], shod: ShodShapes): void {
  const leg = skin.geometry as THREE.BufferGeometry;
  if (!shod.has(leg)) {
    const inSock = (a: number, b: number, c: number): boolean => Math.min(a, b, c) < SOCK_TOP;
    const sock = facesOf(skin, toSculpt, inSock);
    const rest = facesOf(skin, toSculpt, (a, b, c) => !inSock(a, b, c));
    shod.set(leg, rest);
    shod.set(rest, sock);
  }
  const rest = shod.get(leg)!;
  const wool = new THREE.MeshStandardMaterial({ name: 'sock', color: SOCK, roughness: 0.95 });
  wool.defines = { ...wool.defines, TB_NO_POINT_LIGHTS: '' };
  materials.push(wool);
  const sock = new THREE.SkinnedMesh(shod.get(rest)!, wool);
  sock.name = skin.name.replace(/_skin$/, '_stocking');
  sock.castShadow = sock.receiveShadow = true;
  sock.frustumCulled = skin.frustumCulled;
  sock.position.copy(skin.position);
  sock.quaternion.copy(skin.quaternion);
  sock.scale.copy(skin.scale);
  skin.parent!.add(sock);
  sock.updateMatrixWorld(true);
  sock.bind(skin.skeleton, skin.bindMatrix);
  skin.geometry = rest;
}
/** The leather of the shoe on this foot: a smooth skin round all that hangs on its bone, and round the stocking on it, with a level sole. The sculpt is at rest. */
function fitShoe(overlay: THREE.Group, foot: THREE.Object3D, toSculpt: THREE.Matrix4): THREE.BufferGeometry | null {
  const p = new THREE.Vector3();
  const points: THREE.Vector3[] = [];
  overlay.traverse((mesh) => {
    if (!(mesh instanceof THREE.SkinnedMesh) || !/_(?:skin|stocking)$/.test(mesh.name)) return;
    const bone = mesh.skeleton.bones.findIndex(({ name }) => name === foot.name);
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes as Record<string, THREE.BufferAttribute>;
    mesh.skeleton.update();
    const corners = Array.from({ length: position!.count }, (_, i) => {
      let share = 0;
      for (let k = 0; k < 4; k++) if (skinIndex!.getComponent(i, k) === bone) share += skinWeight!.getComponent(i, k);
      return share < 0.3 ? null : mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld).applyMatrix4(toSculpt).clone();
    });
    // The corners lie up to 4 cm apart, so the leather is measured along the edges between them as well.
    const index = (mesh.geometry as THREE.BufferGeometry).index!;
    for (let i = 0; i < index.count; i++) {
      const [from, to] = [corners[index.getX(i)], corners[index.getX(i % 3 === 2 ? i - 2 : i + 1)]];
      if (from && to) for (const t of [0, 0.25, 0.5, 0.75]) {
        p.lerpVectors(from, to, t);
        if (p.y < SHOE_TOP + 0.02) points.push(new THREE.Vector3(p.x, Math.min(p.y, SHOE_TOP), p.z));
      }
    }
  });
  if (points.length < 8) return null;
  const box = new THREE.Box3().setFromPoints(points);
  const [back, front] = [box.min.z - SHOE_ROOM * 1.5, box.max.z + SHOE_ROOM * 1.6];
  // Round each place along the foot: how far the foot goes in every direction from its middle there.
  const rings = Array.from({ length: SHOE_RINGS }, (_, i) => {
    const u = (i + 1) / (SHOE_RINGS + 1);
    const z = THREE.MathUtils.lerp(back, front, (u + 0.5 - 0.5 * Math.cos(u * Math.PI)) / 2);
    const near = points.filter((q) => Math.abs(q.z - z) < 0.026);
    const here = new THREE.Box3().setFromPoints(near.length ? near : points);
    const [x, y] = [(here.min.x + here.max.x) / 2, here.max.y / 2];
    return { x, y, z, r: Array.from({ length: SHOE_SIDES }, (_, j) => {
      const a = (j / SHOE_SIDES) * Math.PI * 2;
      return near.reduce((far, q) => Math.max(far, (q.x - x) * Math.cos(a) + (q.y - y) * Math.sin(a)), 0.012) + SHOE_ROOM;
    }) };
  });
  // The leather runs evenly from place to place, and closes round the heel and the toes.
  const round = rings.map((ring, i) => ring.r.map((r, j) => {
    const [a, b] = [rings[Math.max(0, i - 1)]!, rings[Math.min(SHOE_RINGS - 1, i + 1)]!];
    const end = Math.min(1, (ring.z - back) / HEEL_ROUND, (front - ring.z) / 0.03);
    return Math.max(r * 0.97, (a.r[j]! + 2 * r + b.r[j]!) / 4) * Math.sqrt(end * (2 - end));
  }));
  const position: number[] = [];
  const index: number[] = [];
  rings.forEach(({ x, y, z }, i) => round[i]!.forEach((r, j) => {
    const a = (j / SHOE_SIDES) * Math.PI * 2;
    position.push(x + Math.cos(a) * r, THREE.MathUtils.clamp(y + Math.sin(a) * r, -SHOE_THICK, SHOE_TOP), z);
  }));
  const [first, last] = [rings[0]!, rings[SHOE_RINGS - 1]!];
  position.push(first.x, first.y, back, last.x, last.y * 0.7, front);
  const [heel, toe] = [SHOE_RINGS * SHOE_SIDES, SHOE_RINGS * SHOE_SIDES + 1];
  for (let j = 0; j < SHOE_SIDES; j++) {
    const n = (j + 1) % SHOE_SIDES;
    index.push(heel, n, j, toe, heel - SHOE_SIDES + j, heel - SHOE_SIDES + n);
    for (let i = 0; i < SHOE_RINGS - 1; i++) {
      const a = i * SHOE_SIDES;
      index.push(a + j, a + n, a + SHOE_SIDES + j, a + n, a + SHOE_SIDES + n, a + SHOE_SIDES + j);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
/**
 * A closed shoe for each foot. The leg comes out of its top. It moves with the bone of the foot alone, as leather does. The sculpt is at rest, in its own
 * metres. `shod` keeps the shoes and the legs without feet for all who wear shoes on this sculpt.
 */
function closeShoes(overlay: THREE.Group, color: number, materials: THREE.Material[], shod: ShodShapes): void {
  const leather = new THREE.MeshStandardMaterial({ name: 'shoe leather', color, roughness: 0.74 });
  leather.defines = { ...leather.defines, TB_NO_POINT_LIGHTS: '' };
  materials.push(leather);
  overlay.updateMatrixWorld(true);
  const toSculpt = overlay.matrixWorld.clone().invert();
  for (const name of ['footL', 'footR']) {
    const foot = overlay.getObjectByName(name);
    const geometry = foot && (shod.get(name) ?? fitShoe(overlay, foot, toSculpt));
    if (!geometry) continue;
    shod.set(name, geometry);
    const mesh = new THREE.Mesh(geometry, leather);
    mesh.name = 'shoe';
    mesh.castShadow = mesh.receiveShadow = true;
    foot.matrixWorld.clone().invert().multiply(overlay.matrixWorld).decompose(mesh.position, mesh.quaternion, mesh.scale);
    foot.add(mesh);
  }
  const trousers = overlay.getObjectsByProperty('isSkinnedMesh', true).some((mesh) => mesh.name.endsWith('_trousers'));
  const skins: THREE.SkinnedMesh[] = [];
  overlay.traverse((mesh) => {
    if (!(mesh instanceof THREE.SkinnedMesh) || !/_(?:skin|stocking)$/.test(mesh.name)) return;
    const whole = mesh.geometry as THREE.BufferGeometry;
    if (!shod.has(whole)) shod.set(whole, withoutFeet(mesh, toSculpt));
    mesh.geometry = shod.get(whole)!;
    if (mesh.name.endsWith('_skin') && trousers) skins.push(mesh);
  });
  for (const skin of skins) pullOnSocks(skin, toSculpt, materials, shod);
}

/** Frees the skeletons of a copy, each of them once. */
function disposeSkeletons(root: THREE.Object3D): void {
  const skeletons = new Set<THREE.Skeleton>();
  root.traverse((node) => { if (node instanceof THREE.SkinnedMesh) skeletons.add(node.skeleton); });
  for (const skeleton of skeletons) skeleton.dispose();
}

/** How far the arms of most models lean out at rest, in radians. */
const REST_LEAN = 0.126;
/**
 * How far the gait turns the arms out from their rest. `measureHang` takes it that they lean out by `REST_LEAN` there. In a model whose arms stand farther out at
 * rest, so that its hands are clear of a wide garment, most of the way out is made already.
 */
function hangFromRest(root: THREE.Object3D): number {
  const hang = measureHang(root);
  const [shoulder, hand] = ['upperArmL', 'handL'].map((name) => root.getObjectByName(name)?.getWorldPosition(new THREE.Vector3()));
  if (!shoulder || !hand) return hang;
  const farther = Math.atan2(hand.x - shoulder.x, shoulder.y - hand.y) - REST_LEAN;
  return farther > 0.01 ? hang - 0.75 * farther : hang;
}

/**
 * The soles of the shoes in place of those of the feet in them. A shoe is longer and rounder than its foot, so who rolls from one foot to the other would
 * hover up to 6 mm above the ground. For each pitch and tilt of the foot it has the place of the shoe that is lowest then. The sculpt is at rest.
 */
function shoeSoles(overlay: THREE.Group, bare: HumanSoles, shod: ShodShapes): HumanSoles {
  const soleOf = (side: 'left' | 'right'): HumanSoles['left'] => {
    const name = side === 'left' ? 'footL' : 'footR';
    const shoe = shod.get(name);
    if (!shoe) return bare[side];
    const ankle = overlay.getObjectByName(name)!.getWorldPosition(new THREE.Vector3()).applyMatrix4(overlay.matrixWorld.clone().invert());
    const position = shoe.getAttribute('position') as THREE.BufferAttribute;
    const kept = new Set<number>();
    for (let pitch = -0.4; pitch < 0.7; pitch += 0.05) for (const tilt of [-0.3, 0, 0.3]) {
      let [best, least] = [0, Infinity];
      for (let i = 0; i < position.count; i++) {
        const y = position.getY(i) - position.getZ(i) * Math.tan(pitch) + position.getX(i) * Math.tan(tilt);
        if (y < least) [best, least] = [i, y];
      }
      kept.add(best);
    }
    // The ground may rise anywhere below it, so it has places along both of its sides, too.
    for (let i = 0; i < SHOE_RINGS; i += 2) for (const j of [Math.round(SHOE_SIDES * 0.6), Math.round(SHOE_SIDES * 0.9)]) kept.add(i * SHOE_SIDES + j);
    return { ...bare[side], touch: Float64Array.from([...kept].flatMap((i) => [position.getX(i) - ankle.x, position.getY(i) - ankle.y, position.getZ(i) - ankle.z])) };
  };
  return { left: soleOf('left'), right: soleOf('right') };
}

/** Length of a stride at 1 m/s: it goes with the length of the leg from the hip to the ankle. See `createHumanGait`. */
function measureStride(group: THREE.Group): number {
  const [hip, knee, ankle] = ['thighL', 'shinL', 'footL'].map((name) => new THREE.Vector3().setFromMatrixPosition(group.getObjectByName(name)!.matrixWorld)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  return (0.98 * (hip.distanceTo(knee) + knee.distanceTo(ankle))) / 0.813;
}

/**
 * How a hand closes round what it holds, and where that is. All as in a right hand: x out of the palm, y along the fingers and z to the little finger,
 * in metres from the wrist. A left hand is its mirror image.
 */
export interface HandGrip {
  /** How far each finger bends, from the first one to the little one, and then the thumb, in radians. */
  readonly bends: readonly [number, number, number, number, number];
  /** How round the fingers bend. */
  readonly round: number;
  /** Where the skin of the palm is, and where the thumb turns. */
  readonly palm: number;
  readonly thumb: readonly [x: number, y: number];
}
/** What a hand closes round. */
interface HeldIn extends HandGrip { readonly at: readonly [x: number, y: number, z: number] }
/** Fitted to the shapes of both tiers: each finger and the palm touch what they hold, and nothing goes into it. */
const LULAV_HELD: HeldIn = { bends: [1.62, 1.535, 1.335, 1.138, 1.459], round: 0.036, palm: 0.014, thumb: [0.008, 0.028], at: [0.075, 0.061, 0] };
const ESROG_HELD: HeldIn = { bends: [1.545, 1.505, 1.231, 1.124, 1.575], round: 0.039, palm: 0.014, thumb: [0.008, 0.028], at: [0.0535, 0.063, -0.03] };
/** The place of the four kinds in the hands of a person with `holdsFourKinds`, in the space of `handR` and in that of `handL`. They stand up, as they grew. */
export const FOUR_KINDS_HELD: Readonly<Record<'lulav' | 'esrog', THREE.Matrix4>> = {
  lulav: new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(...LULAV_HELD.at),
  esrog: new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(-ESROG_HELD.at[0], ESROG_HELD.at[1], ESROG_HELD.at[2]),
};

/** The hands of a sculpt, in the space of the bones `handR` and `handL`. */
const SCULPT_HANDS = [
  { bone: 'handR', toHand: new THREE.Matrix4(), grip: LULAV_HELD }, { bone: 'handL', toHand: new THREE.Matrix4().makeScale(-1, 1, 1), grip: ESROG_HELD },
] as const;

/** The name or the number of the bone of a hand. `toHand` goes from the space of that bone to that of a right hand as `HandGrip` has it. */
export interface HandToClose { readonly bone: string | number; readonly toHand: THREE.Matrix4; readonly grip: HandGrip }

/**
 * The open hands of a person, closed. Each finger is a closed shape of its own, and so is the thumb.
 */
export function closeHands(mesh: THREE.SkinnedMesh, hands: readonly HandToClose[]): THREE.BufferGeometry {
  const { index, attributes } = mesh.geometry as THREE.BufferGeometry;
  const { position, normal, skinIndex, skinWeight } = attributes as Record<string, THREE.BufferAttribute>;
  const count = position!.count;
  const v = new THREE.Vector3();
  const [places, normals] = [position!, normal!].map((from) => {
    const to = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) v.fromBufferAttribute(from, i).toArray(to, 3 * i);
    return to;
  }) as [Float32Array, Float32Array];
  // Which vertices belong to one closed shape. Those at the same place are one.
  const same = new Map<string, number>();
  const root = Array.from({ length: count }, (_, i) => {
    const key = `${places[3 * i]},${places[3 * i + 1]},${places[3 * i + 2]}`;
    if (!same.has(key)) same.set(key, i);
    return same.get(key)!;
  });
  const rootOf = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]!]!; return i; };
  for (let i = 0; i < index!.count; i++) if (i % 3) root[rootOf(index!.getX(i))] = rootOf(index!.getX(i - 1));
  const { bones, boneInverses } = mesh.skeleton;
  for (const { bone, toHand: fromBone, grip: { bends, round, palm, thumb: pivot } } of hands) {
    const hand = typeof bone === 'number' ? bone : bones.findIndex(({ name }) => name === bone);
    const toHand = fromBone.clone().multiply(boneInverses[hand]!).multiply(mesh.bindMatrix);
    const back = toHand.clone().invert();
    const shapes = new Map<number, { held: boolean; low: THREE.Vector3; all: number[] }>();
    for (let i = 0; i < count; i++) {
      const at = rootOf(i);
      if (!shapes.has(at)) shapes.set(at, { held: true, low: new THREE.Vector3(Infinity, Infinity, Infinity), all: [] });
      const shape = shapes.get(at)!;
      let share = 0;
      for (let k = 0; k < 4; k++) if (skinIndex!.getComponent(i, k) === hand) share += skinWeight!.getComponent(i, k);
      shape.held &&= share > 0.5;
      shape.low.min(v.fromArray(places, 3 * i).applyMatrix4(toHand));
      shape.all.push(i);
    }
    const own = [...shapes.values()].filter(({ held }) => held);
    const fingers = own.filter(({ low }) => low.y > 0.06).sort((a, b) => a.low.z - b.low.z);
    const thumb = own.find(({ low }) => low.y > 0 && low.y < 0.06 && low.z < -0.05);
    [...fingers, thumb].forEach((shape, f) => {
      const from = shape && shape.low.y + 0.006;
      for (const i of shape?.all ?? []) {
        v.fromArray(places, 3 * i).applyMatrix4(toHand);
        const { x, y, z } = v;
        let turn: number;
        if (shape === thumb) {
          turn = bends[4] * THREE.MathUtils.smoothstep(y, 0.015, 0.05);
          const [dx, dy] = [x - pivot[0], y - pivot[1]];
          v.set(pivot[0] + dx * Math.cos(turn) + dy * Math.sin(turn), pivot[1] - dx * Math.sin(turn) + dy * Math.cos(turn), z);
        } else {
          const along = Math.max(0, y - from!);
          turn = Math.min(along / round, bends[f]!);
          const [rest, out] = [along - turn * round, round - (x - palm)];
          if (along) v.set(palm + round - out * Math.cos(turn) + rest * Math.sin(turn), from! + out * Math.sin(turn) + rest * Math.cos(turn), z);
        }
        v.applyMatrix4(back).toArray(places, 3 * i);
        v.fromArray(normals, 3 * i).transformDirection(toHand).applyAxisAngle(HERO_Z, -turn).transformDirection(back).toArray(normals, 3 * i);
      }
    });
  }
  const closed = new THREE.BufferGeometry().setIndex(index);
  closed.name = mesh.geometry.name;
  for (const [name, attribute] of Object.entries(attributes)) closed.setAttribute(name, attribute);
  closed.setAttribute('position', new THREE.BufferAttribute(places, 3));
  closed.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  closed.boundingBox = mesh.geometry.boundingBox?.clone() ?? null;
  closed.boundingSphere = mesh.geometry.boundingSphere?.clone() ?? null;
  return closed;
}

/** From so many sides the robe is held at the knees and at the hem. It keeps this far from a leg, in metres. */
const ROBE_SIDES = 8, ROBE_ROOM = 0.017;
/** Half the thickness of a leg at the knee and at the ankle, and what a shoe needs, in metres, and the part of its way that the cloth beside it goes with it. */
const KNEE = 0.094, ANKLE = 0.052, SHOE = 0.008, ROBE_SWAY = 0.05;
/**
 * How far a robe reaches before him at the least, in metres. As parts of the way that a place is pushed out: how far the robe comes in at the sides, how far
 * the cloth beside that place goes out, and how far the cloth at his sides goes forward or back. In metres again: how far the cloth at his sides may stay
 * behind the cloth next to it, which is a fifth of a metre away and draws it along.
 */
const ROBE_DEEP = 0.41, ROBE_GIVE = 0.15, ROBE_DRAWS = 0.6, ROBE_SIDE = 0.45, ROBE_PULL = 0.06;
/**
 * How the robes of old are cut for stairs. `oval`: how many times deeper than wide the ring is round which the cloth is held evenly; on a circle most of a
 * deep robe would hang from its sides. `wide` and `deep`: how much more cloth there is at the knees, which need it on a high step. At the hem it is 0.4 of that.
 * `knee`: half the thickness of the knee under it, in metres.
 * `floor`: the hem reaches the ground, so its height is taken where its folds hang after they have given way to the legs.
 */
interface RobeEase { readonly oval: number; readonly wide: number; readonly deep: number; readonly knee: number; readonly floor: boolean }
const ROBE_PLAIN: RobeEase = { oval: 1, wide: 0, deep: 0, knee: KNEE, floor: false };
const ROBE_EASE: Partial<Record<HeroHumanAsset, RobeEase>> = {
  hero_biblical_man_sculpt: { oval: 1.5, wide: 0.15, deep: 0.19, knee: 0.074, floor: false },
  hero_biblical_woman_sculpt: { oval: 1.25, wide: 0.06, deep: 0.08, knee: KNEE, floor: true },
};
interface RobeCut {
  readonly knees: number;
  readonly hem: number;
  readonly oval: number;
  readonly knee: number;
  /** How far the folds of the robe hang from the middle at the least on each side: at the knees, and then at the hem. */
  readonly room: Float64Array;
  /** How far they hang from it at the most at the hem, if that reaches the ground. */
  readonly far: Float64Array | null;
  /** The new shape and weights of each part, by the name of its mesh. */
  readonly parts: Map<string, {
    /** From the space of its bones at rest to that of the sculpt. Each part has a space of its own. */
    readonly rest: THREE.Matrix4;
    readonly shape: Record<'position' | 'skinIndex' | 'skinWeight', THREE.BufferAttribute>;
  }>;
}
const robeWay = (k: number, oval: number, out: THREE.Vector3): THREE.Vector3 => out.set(Math.sin((k / ROBE_SIDES) * Math.PI * 2) / oval, 0, Math.cos((k / ROBE_SIDES) * Math.PI * 2)).normalize();
/** Between which two sides a place lies, and how far on the way from the one to the other. */
const robeSide = ({ x, z }: THREE.Vector3, oval: number): { side: number; next: number; part: number } => {
  const turn = ((Math.atan2(x * oval, z) / (Math.PI * 2) + 1) % 1) * ROBE_SIDES;
  const side = Math.floor(turn) % ROBE_SIDES;
  return { side, next: (side + 1) % ROBE_SIDES, part: turn % 1 };
};

/**
 * Below the hips the sculpt has its robe hang on the legs, and at the hem on the feet. On a step the hem is then drawn out into points, up to three
 * times its length. Here it hangs on two rings of points instead: one at the knees and one at the hem.
 */
function cutRobe(overlay: THREE.Group, { oval, wide, deep: deeper, knee, floor }: RobeEase): RobeCut {
  overlay.updateMatrixWorld(true);
  const toSculpt = overlay.matrixWorld.clone().invert();
  const robes: THREE.SkinnedMesh[] = [];
  overlay.traverse((mesh) => { if (mesh instanceof THREE.SkinnedMesh && /_(?:cloth|mantle|sash|trim)$/.test(mesh.name)) robes.push(mesh); });
  const at = (name: string): THREE.Vector3 => new THREE.Vector3().setFromMatrixPosition(overlay.getObjectByName(name)!.matrixWorld).applyMatrix4(toSculpt);
  const [hips, knees] = [at('thighL').y, at('shinL').y];
  const rests = robes.map(({ skeleton: { bones, boneInverses } }) => {
    const pelvis = bones.findIndex(({ name }) => name === 'pelvis');
    return toSculpt.clone().multiply(bones[pelvis]!.matrixWorld).multiply(boneInverses[pelvis]!);
  });
  const room = new Float64Array(2 * ROBE_SIDES).fill(Infinity);
  const far = floor ? new Float64Array(ROBE_SIDES) : null;
  const p = new THREE.Vector3();
  const placed = robes.map((mesh, m) => {
    const position = mesh.geometry.attributes.position as THREE.BufferAttribute;
    return Array.from({ length: position.count }, (_, i) => p.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(rests[m]!).clone());
  });
  // Who climbs stairs in a robe needs one that is wide enough. That of the man is made wider before him and behind him.
  const deep = placed.flat().reduce((most, v) => (v.y < knees ? Math.max(most, v.z) : most), 0);
  const cloth = placed[robes.findIndex(({ name }) => name.endsWith('_cloth'))]!;
  const hem = cloth.reduce((low, { y }) => Math.min(low, y), Infinity);
  const parts: RobeCut['parts'] = new Map();
  robes.forEach((mesh, m) => {
    const { skinIndex, skinWeight } = mesh.geometry.attributes as Record<string, THREE.BufferAttribute>;
    const index = new Uint16Array(skinIndex!.count * 4);
    const weight = new Float32Array(skinIndex!.count * 4);
    const position = new Float32Array(skinIndex!.count * 3);
    const { bones } = mesh.skeleton;
    const pelvis = bones.findIndex(({ name }) => name === 'pelvis');
    const rest = rests[m]!;
    const toMesh = rest.clone().multiply(mesh.bindMatrix).invert();
    // The robe comes forward below the hips. The ends of a sash hang on it and are finer, so they begin a little higher and stay before it.
    const from = oval > 1 && mesh.name.endsWith('_sash') ? hips + 0.012 : hips;
    placed[m]!.forEach((v, i) => {
      p.copy(v).applyMatrix4(toMesh).toArray(position, 3 * i);
      let [onArms, all] = [0, 0];
      for (let k = 0; k < 4; k++) {
        const w = skinWeight!.getComponent(i, k);
        all += w;
        if (/arm|hand/i.test(bones[skinIndex!.getComponent(i, k)]!.name)) onArms += w;
      }
      if (onArms > 0.1 * all || v.y > from) {
        // Here the robe hangs on the body.
        for (let k = 0; k < 4; k++) { const b = skinIndex!.getComponent(i, k); index[4 * i + k] = /thigh|shin|foot/.test(bones[b]!.name) ? pelvis : b; weight[4 * i + k] = skinWeight!.getComponent(i, k) / all; }
        return;
      }
      const up = THREE.MathUtils.clamp((v.y - knees) / (hips - knees), 0, 1);
      const kneeT = Math.sqrt(THREE.MathUtils.clamp((from - v.y) / Math.max(0.05, hips - knees), 0, 1));
      const frontFactor = (v.z * v.z) / (v.x * v.x + v.z * v.z + 1e-4);
      v.x *= 1 + 0.22 * frontFactor * kneeT;
      v.z *= 1 + Math.max(0, ROBE_DEEP / deep - 1) * kneeT;
      const down = THREE.MathUtils.clamp((knees - v.y) / (knees - hem), 0, 1);
      // Beside the hands, which hang down to the middle of the thigh, there is no more cloth than before.
      const ease = THREE.MathUtils.smoothstep(1 - up, 0.6, 1) * (1 - 0.6 * down);
      // What is worn over the robe stays over it.
      const over = oval > 1 && /_(?:mantle|sash|trim)$/.test(mesh.name) ? 0.045 : 0;
      v.x *= 1 + (wide + over) * ease;
      v.z *= 1 + (deeper + over) * ease;
      p.copy(v).applyMatrix4(toMesh).toArray(position, 3 * i);
      const { side, next, part } = robeSide(v, oval);
      if (mesh.name.endsWith('_cloth')) for (let ring = 0; ring < 2; ring++) if (Math.abs(v.y - (ring ? hem : knees)) < (ring ? 0.05 : 0.12)) {
        for (const k of [side, next]) {
          room[ring * ROBE_SIDES + k] = Math.min(room[ring * ROBE_SIDES + k]!, Math.hypot(v.x, v.z));
          if (ring && far) far[k] = Math.max(far[k]!, Math.hypot(v.x, v.z));
        }
      }
      const first = bones.length;
      index.set(up > 0 ? [pelvis, first + side, first + next, 0] : [first + side, first + next, first + ROBE_SIDES + side, first + ROBE_SIDES + next], 4 * i);
      weight.set(up > 0 ? [up, (1 - up) * (1 - part), (1 - up) * part, 0] : [(1 - down) * (1 - part), (1 - down) * part, down * (1 - part), down * part], 4 * i);
    });
    parts.set(mesh.name, { rest, shape: { position: new THREE.BufferAttribute(position, 3), skinIndex: new THREE.BufferAttribute(index, 4), skinWeight: new THREE.BufferAttribute(weight, 4) } });
  });
  return { knees, hem, oval, knee, room, far, parts };
}

/**
 * Hangs the robe of one person on its two rings. The result seats them, after each change of the pose: the hem follows the steps evenly (`ground`), and
 * the robe gives way where a leg or a shoe comes near it.
 */
function hangRobe(overlay: THREE.Group, cut: RobeCut, ground: HumanGround, geometries: THREE.BufferGeometry[]): () => void {
  const holds = Array.from({ length: 2 * ROBE_SIDES }, (_, k) => { const bone = new THREE.Bone(); bone.name = `robe${k}`; overlay.add(bone); return bone; });
  overlay.traverse((mesh) => {
    const part = mesh instanceof THREE.SkinnedMesh && cut.parts.get(mesh.name);
    if (!part) return;
    const geometry = new THREE.BufferGeometry().setIndex(mesh.geometry.index);
    for (const [name, attribute] of Object.entries({ ...(mesh.geometry as THREE.BufferGeometry).attributes, ...part.shape })) geometry.setAttribute(name, attribute);
    geometry.boundingBox = mesh.geometry.boundingBox?.clone() ?? null;
    geometry.boundingSphere = mesh.geometry.boundingSphere?.clone() ?? null;
    geometries.push(geometry);
    mesh.geometry = geometry;
    const { bones, boneInverses } = mesh.skeleton;
    // Each mesh of a clone has a skeleton of its own, and nobody else sees this one any more.
    mesh.skeleton.dispose();
    mesh.skeleton = new THREE.Skeleton([...bones, ...holds], [...boneInverses, ...holds.map(() => part.rest.clone())]);
  });
  const part = (name: string): THREE.Object3D => overlay.getObjectByName(name)!;
  const pelvis = part('pelvis');
  const legs = ['L', 'R'].map((side) => {
    const [knee, foot] = [part(`shin${side}`), part(`foot${side}`)];
    const shoe = foot.children.find(({ name }) => name === 'shoe') as THREE.Mesh | undefined;
    const box = shoe && new THREE.Box3().setFromBufferAttribute(shoe.geometry.attributes.position as THREE.BufferAttribute);
    // Places round the outline of the shoe, at its sole and at its top.
    const outline = box ? [0, 0.35, 0.7, 1].flatMap((along) => [0, 0.5, 1].flatMap((across) => [0, 1].map((up) => new THREE.Vector3(across, up, along).multiply(box.getSize(new THREE.Vector3())).add(box.min)))) : [];
    return { knee, foot, shoe, outline, ankle: new THREE.Vector3() };
  });
  const toSculpt = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const kneePos = new THREE.Vector3();
  const way = new THREE.Vector3();
  const push = new Float64Array(2 * ROBE_SIDES);
  const level = new Float64Array(ROBE_SIDES);
  const own = new Float64Array(ROBE_SIDES);
  const seen = (object: THREE.Object3D): THREE.Vector3 => p.setFromMatrixPosition(object.matrixWorld).applyMatrix4(toSculpt);
  toSculpt.copy(overlay.matrixWorld).invert();
  const pelvisAtRest = seen(pelvis).y;
  let sunk = 0;
  /** Makes room in the robe for a place of the leg that is so thick. What is wholly below the hem needs none. */
  const makeRoom = (thick: number): void => {
    const { side, next, part: on } = robeSide(p, cut.oval);
    const up = (p.y - cut.hem - level[side]!) / (cut.knees - cut.hem);
    for (const ring of [0, 1]) {
      const [a, b] = [ring * ROBE_SIDES + side, ring * ROBE_SIDES + next];
      const share = ring ? THREE.MathUtils.smoothstep(up, -0.25, -0.06) * (1 - THREE.MathUtils.smoothstep(up, 0.6, 1)) : THREE.MathUtils.smoothstep(up, 0, 0.4);
      let lacks = (Math.hypot(p.x, p.z) + thick + ROBE_ROOM - THREE.MathUtils.lerp(cut.room[a]!, cut.room[b]!, on)) * 1.04;
      if (lacks > 0) lacks *= share; else if (share < 1) continue;
      push[a] = Math.max(push[a]!, lacks);
      push[b] = Math.max(push[b]!, lacks);
    }
  };
  return () => {
    toSculpt.copy(overlay.matrixWorld).invert();
    push.fill(-Infinity);
    pelvis.updateWorldMatrix(true, false);
    sunk = seen(pelvis).y - pelvisAtRest;
    for (let k = 0; k < ROBE_SIDES; k++) { robeWay(k, cut.oval, way).multiplyScalar(cut.far ? cut.far[k]! : cut.room[ROBE_SIDES + k]!); level[k] = ground(way.x, way.z); }
    for (const { knee, foot, shoe, outline, ankle } of legs) {
      foot.updateWorldMatrix(true, false);
      kneePos.copy(seen(knee));
      makeRoom(cut.knee);
      ankle.copy(seen(foot));
      makeRoom(ANKLE);
      for (const t of [0.33, 0.67]) {
        p.lerpVectors(kneePos, ankle, t);
        makeRoom(THREE.MathUtils.lerp(cut.knee, ANKLE, t));
      }
      if (!shoe) continue;
      shoe.updateWorldMatrix(false, false);
      for (const place of outline) {
        p.copy(place).applyMatrix4(shoe.matrixWorld).applyMatrix4(toSculpt);
        makeRoom(SHOE);
      }
    }
    // The cloth that goes out before him and behind him comes from his sides, and draws the cloth next to it along.
    for (const ring of [0, ROBE_SIDES]) {
      let most = 0;
      for (let k = 0; k < ROBE_SIDES; k++) most = Math.max(most, (own[k] = push[ring + k]!));
      for (let k = 0; k < ROBE_SIDES; k++) push[ring + k] = Math.max(own[k]!, -ROBE_GIVE * most, ROBE_DRAWS * Math.max(own[(k + 1) % ROBE_SIDES]!, own[(k + ROBE_SIDES - 1) % ROBE_SIDES]!));
    }
    for (let k = 0; k < ROBE_SIDES; k++) {
      robeWay(k, cut.oval, way);
      // The cloth goes a little way with the leg on its side.
      const left = 0.5 + 0.5 * way.x;
      const sway = ROBE_SWAY * THREE.MathUtils.lerp(legs[1]!.ankle.z, legs[0]!.ankle.z, left);
      // His legs swing forward and back, so there the cloth goes out. To the side it only comes in.
      for (const ring of [0, ROBE_SIDES]) {
        const drawn = ROBE_SIDE * (Math.max(0, push[ring]!) - Math.max(0, push[ring + ROBE_SIDES / 2]!));
        holds[ring + k]!.position.set(way.x * Math.min(0, push[ring + k]!), ring ? level[k]! : (level[k]! + sunk) / 2, way.z * push[ring + k]! + drawn * way.x * way.x + sway);
      }
    }
    for (const ring of [0, ROBE_SIDES]) for (const k of [ROBE_SIDES / 4, (ROBE_SIDES * 3) / 4]) {
      const [one, side, other] = [-1, 0, 1].map((by) => holds[ring + k + by]!.position) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      const [least, most] = [Math.max(one.z, other.z) - ROBE_PULL, Math.min(one.z, other.z) + ROBE_PULL];
      side.z = least > most ? (least + most) / 2 : THREE.MathUtils.clamp(side.z, least, most);
    }
    if (cut.far) for (let k = 0; k < ROBE_SIDES; k++) {
      const { position } = holds[ROBE_SIDES + k]!;
      robeWay(k, cut.oval, way).multiplyScalar(cut.far[k]!).add(position);
      position.y = ground(way.x, way.z);
    }
  };
}

interface AttachedHero {
  readonly target: HeroHumanTarget;
  readonly overlay: THREE.Group;
  readonly gait: HumanGait | null;
  /** Seats the robe after each change of the pose. */
  readonly drape: (() => void) | null;
  readonly materials: readonly THREE.Material[];
  readonly geometries: readonly THREE.BufferGeometry[];
  readonly hidden: readonly THREE.Object3D[];
  readonly reach: THREE.Box3;
  readonly bounds: THREE.Box3;
  /** Length of a stride at 1 m/s, as `createHumanGait` has it. */
  readonly stridesBy: number;
  /** Where the root was in the frame before, in the world. */
  readonly was: THREE.Vector3;
  /** Where he looked in the frame before, in the world: its length is the size of the root. */
  readonly faced: THREE.Vector3;
  seen: boolean;
  speed: number;
}
interface HeroTemplate { readonly group: THREE.Group; readonly reach: THREE.Box3; readonly stridesBy: number; readonly soles: HumanSoles | null; readonly hang: number; readonly materials: ReadonlyMap<THREE.Material, THREE.Material>; readonly shod: ShodShapes; /** The same with the hands closed. */ readonly closed: Map<THREE.BufferGeometry, THREE.BufferGeometry>; /** For who walks on stairs. */ robe?: RobeCut; /** For who wears closed shoes. */ shoes?: HumanSoles }

const HERO_X = new THREE.Vector3(1, 0, 0);
const HERO_Z = new THREE.Vector3(0, 0, 1);
const heroHere = new THREE.Vector3();
const heroBox = new THREE.Box3();
const heroHand = new THREE.Vector3();
const heroTilt = new THREE.Quaternion();
const heroToSculpt = new THREE.Matrix4();
const heroIsShown = (object: THREE.Object3D): boolean => {
  for (let o: THREE.Object3D | null = object; o; o = o.parent) if (!o.visible) return false;
  return true;
};

export function createSculptedHeroHumanManager({ tintCloth, onSwap }: HeroHumanManagerOptions): HeroHumanManager {
  let tier: HeroAssetTier | null = null;
  let disposed = false;
  /** Goes up whenever all sculpts are let go. What was asked for before that may no longer change anything. */
  let generation = 0;
  /** True while the gait gets the first parts of a long frame. */
  let between = false;
  let registered = 0;
  /** Counts to `HERO_BOUNDS_FRAMES`, for all people alike. */
  let frame = 0;
  let lastElapsed = Number.NaN;
  const assets = createHeroAssetScope();
  /** Each person with the phase of his movements: people of one scene must not move together, and move the same way in each run. */
  const targets = new Map<HeroHumanTarget, number>();
  const attached = new Map<HeroHumanTarget, AttachedHero>();
  const templates = new Map<HeroHumanAsset, HeroTemplate>();
  const inflight = new Map<HeroHumanAsset, Promise<HeroTemplate | null>>();

  const ensureTemplate = (asset: HeroHumanAsset, of: HeroAssetTier): Promise<HeroTemplate | null> => {
    const ready = templates.get(asset);
    if (ready) return Promise.resolve(ready);
    const pending = inflight.get(asset);
    if (pending) return pending;
    const own = generation;
    // `releaseAll` has already let go of a load from before. The same file may be asked for again since, and that claim is not ours to touch.
    const loading = assets.load(asset, of).then((group) => {
      // The nodes and the skeletons of `group` are a copy for this caller alone, and the asset library does not free them.
      if (own !== generation) { disposeSkeletons(group); return null; }
      // It keeps the geometries and materials for others too, so nothing in those is changed: the bounds and the settings of the materials go on copies.
      // Those geometries use the same buffers, and the ones of the library are never drawn.
      const materials = new Map<THREE.Material, THREE.Material>();
      group.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const source = node.material as THREE.MeshStandardMaterial;
        let copy = materials.get(source);
        if (!copy) {
          copy = source.clone();
          copy.side = THREE.FrontSide;
          copy.defines = { ...copy.defines, TB_NO_POINT_LIGHTS: '' };
          materials.set(source, copy);
        }
        node.material = copy;
        node.castShadow = node.receiveShadow = true;
        const buffers = node.geometry as THREE.BufferGeometry;
        const geometry = new THREE.BufferGeometry().setIndex(buffers.index);
        for (const [name, attribute] of Object.entries(buffers.attributes)) geometry.setAttribute(name, attribute);
        node.geometry = geometry;
      });
      const soles = measureSoles(group);
      const hang = hangFromRest(group);
      const template = { group, reach: measureHeroReach(group, soles, hang), stridesBy: measureStride(group), soles, hang, materials, shod: new Map(), closed: new Map() };
      templates.set(asset, template);
      inflight.delete(asset);
      return template;
    }).catch(() => {
      if (own !== generation) return null;
      inflight.delete(asset);
      assets.release(asset, of);
      return null;
    });
    inflight.set(asset, loading);
    return loading;
  };

  const detach = (target: HeroHumanTarget): void => {
    const hero = attached.get(target);
    if (!hero) return;
    attached.delete(target);
    hero.overlay.removeFromParent();
    disposeSkeletons(hero.overlay);
    for (const material of hero.materials) material.dispose();
    for (const geometry of hero.geometries) geometry.dispose();
    for (const child of hero.hidden) child.visible = true;
    onSwap?.(target.root, null);
  };

  /** Dyes one garment of one person. The cloth of our time is baked undyed and has its colour as a factor, whose place the dye takes. */
  const dye = (overlay: THREE.Group, part: 'cloth' | 'trousers' | 'mantle' | 'sash' | 'scarf', tint: number, materials: THREE.Material[], geometries: THREE.BufferGeometry[]): void => {
    const mesh = overlay.getObjectByName(`${overlay.name.slice('sculpted-human-hero_'.length, -'_sculpt'.length)}_${part}`)
      ?? overlay.getObjectsByProperty('isSkinnedMesh', true).find((o) => o.name.endsWith(`_${part}`));
    if (!(mesh instanceof THREE.SkinnedMesh)) return;
    const material = (mesh.material as THREE.MeshStandardMaterial).clone();
    material.color.setScalar(1);
    // `clone` of a standard material forgets the defines.
    material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
    material.vertexColors = true;
    materials.push(material);
    mesh.material = material;
    mesh.geometry = whiteCopy(mesh.geometry as THREE.BufferGeometry);
    tintCloth(mesh, material, tint, new Map(), (geometry) => geometries.push(geometry), 'multiply');
  };

  const mount = async (target: HeroHumanTarget, of: HeroAssetTier, own: number): Promise<void> => {
    const template = await ensureTemplate(target.asset, of);
    if (!template || disposed || own !== generation || !targets.has(target)) return;
    detach(target);
    const overlay = cloneSkinned(template.group) as THREE.Group;
    overlay.name = `sculpted-human-${target.asset}`;
    const materials: THREE.Material[] = [];
    const geometries: THREE.BufferGeometry[] = [];
    for (const [part, tint] of [['cloth', target.cloth], ['trousers', target.cloth], ['mantle', target.mantle], ['sash', target.sash], ['scarf', target.scarf]] as const) if (tint !== undefined) dye(overlay, part, tint, materials, geometries);
    if (target.sandals) strapSandals(overlay, geometries, materials);
    if (target.shoes !== undefined) closeShoes(overlay, target.shoes, materials, template.shod);
    if (target.holdsFourKinds) overlay.traverse((mesh) => {
      if (!(mesh instanceof THREE.SkinnedMesh) || !mesh.name.endsWith('_skin')) return;
      const open = mesh.geometry as THREE.BufferGeometry;
      if (!template.closed.has(open)) template.closed.set(open, closeHands(mesh, SCULPT_HANDS));
      mesh.geometry = template.closed.get(open)!;
    });
    const soles = template.soles && (target.shoes === undefined ? template.soles : (template.shoes ??= shoeSoles(overlay, template.soles, template.shod)));
    // The sculpt stands so much higher that the shoe has room below its foot, so for the gait the ground lies that much lower. The shoe itself keeps its
    // place at the ankle, or it would hover by `SHOE_THICK * (1 - cos(pitch))` when both feet are turned.
    const under = target.shoes === undefined ? 0 : SHOE_THICK;
    const gait = createHumanGait(overlay, {
      phase: targets.get(target)!, calm: target.calm, roll: HERO_ROLL[target.asset], belowTzitz: target.asset === 'hero_kohen_gadol_sculpt', ground: target.ground && ((x, z) => (between ? 0 : target.ground!(x, z)) - under), hang: template.hang, ...(soles ? { soles } : {}),
    });
    const drape = target.hem ? hangRobe(overlay, (template.robe ??= cutRobe(overlay, ROBE_EASE[target.asset] ?? ROBE_PLAIN)), target.hem, geometries) : null;
    if (target.ownHand) overlay.getObjectByName(target.ownHand === 'left' ? 'handL' : 'handR')?.scale.setScalar(1e-4);
    overlay.scale.setScalar(target.scale ?? 1);
    if (target.position) overlay.position.set(...target.position);
    overlay.rotation.y = target.rotationY ?? 0;

    const hidden: THREE.Object3D[] = [];
    for (const child of target.root.children) {
      if (!child.visible || (target.keepVisible ? target.keepVisible(child) : /shadow|contact/i.test(child.name))) continue;
      child.visible = false;
      hidden.push(child);
    }
    target.root.add(overlay);
    const hero: AttachedHero = {
      target, overlay, gait, drape, materials, geometries, hidden, reach: template.reach, stridesBy: template.stridesBy, bounds: new THREE.Box3(), was: new THREE.Vector3(), faced: new THREE.Vector3(), seen: false, speed: 0,
    };
    attached.set(target, hero);
    // Take the pose of this moment at once, or the arms would swing up in the next frame.
    move(hero, Number.isNaN(lastElapsed) ? 0 : lastElapsed, 0);
    overlay.userData.worldBounds = hero.bounds;
    onSwap?.(target.root, overlay);
  };

  /** Seat one person in the pose of this moment. */
  const move = (hero: AttachedHero, elapsed: number, dt: number): void => {
    const { target, overlay, gait, bounds } = hero;
    const { root, pose } = target;
    if (pose) {
      // Upright, on the ground, whatever the simple person does with his root.
      overlay.quaternion.setFromAxisAngle(HERO_X, -pose.tilt);
      if (target.rotationY) overlay.quaternion.multiply(heroTilt.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, target.rotationY));
      heroHere.set(target.position?.[0] ?? 0, (target.position?.[1] ?? 0) - pose.lift, target.position?.[2] ?? 0);
      overlay.position.copy(heroHere).applyAxisAngle(HERO_X, -pose.tilt);
    }
    const sole = target.sandals ? SANDAL_THICK : target.shoes === undefined ? 0 : SHOE_THICK;
    if (sole) overlay.position.y = (target.position?.[1] ?? 0) - (pose?.lift ?? 0) + sole * (target.scale ?? 1);
    root.updateWorldMatrix(true, false);
    overlay.updateMatrix();
    overlay.matrixWorld.multiplyMatrices(root.matrixWorld, overlay.matrix);
    // The engine keeps this box and reads it in each frame.
    heroBox.copy(hero.reach).applyMatrix4(overlay.matrixWorld);
    if (frame === 0 || !bounds.containsBox(heroBox)) bounds.copy(heroBox).expandByScalar(HERO_BOUNDS_ROOM);
    if (!gait) return;
    const m = overlay.matrixWorld.elements;
    heroHere.set(m[12]!, m[13]!, m[14]!);
    if (dt > 0) {
      // Only the way forward is a walk: who turns on the spot, or is put somewhere else, does not step out. At a corner he came by the way
      // on which he looked before.
      const size = Math.hypot(m[8]!, m[9]!, m[10]!) || 1;
      const x = heroHere.x - hero.was.x;
      const z = heroHere.z - hero.was.z;
      const way = hero.seen ? Math.max(x * m[8]! + z * m[10]!, x * hero.faced.x + z * hero.faced.z) : 0;
      const speed = way / (size * size * dt);
      hero.speed = speed > 0 && speed < HERO_TELEPORT_MPS ? speed : 0;
    }
    hero.was.copy(heroHere);
    hero.faced.set(m[8]!, m[9]!, m[10]!);
    hero.seen = true;
    if (pose) {
      gait.posture(pose.lean, pose.bend);
      overlay.updateMatrix();
      heroToSculpt.copy(overlay.matrix).invert();
      gait.reach('right', pose.rightPalm ? heroHand.copy(pose.right).applyMatrix4(heroToSculpt) : null, pose.rightPalm ?? 'in');
      gait.reach('left', pose.leftPalm ? heroHand.copy(pose.left).applyMatrix4(heroToSculpt) : null, pose.leftPalm ?? 'in');
    }
    if (target.look) gait.look(heroHand.copy(target.look).applyMatrix4(heroToSculpt.copy(overlay.matrix).invert()));
    // A gait has longer steps the faster it goes. For a stride of a certain length its time runs faster or slower and its speed is changed against
    // that, so the body goes on as before and no foot slides.
    const own = target.stride && hero.speed > 0 ? (target.stride() / hero.stridesBy) ** 2 : hero.speed;
    let time = own > 0 ? (dt * hero.speed) / own : dt;
    // The gait takes at most a tenth of a second at once. At a few frames per second the feet of who has a stride of his own would slide, so it gets a long
    // frame in parts. The body is at the end of the frame already, so only the last part asks for the ground.
    if (target.stride) {
      between = true;
      for (time = Math.min(time, 0.5); time > GAIT_MOST; time -= GAIT_MOST) gait.update(elapsed, GAIT_MOST, own, pose?.mode ?? target.mode);
      between = false;
    }
    gait.update(elapsed, time, own, pose?.mode ?? target.mode);
    hero.drape?.();
  };

  const releaseAll = (): void => {
    generation += 1;
    for (const target of [...attached.keys()]) detach(target);
    for (const { materials, group, shod, closed } of templates.values()) {
      for (const geometry of [...shod.values(), ...closed.values()]) geometry.dispose();
      for (const material of materials.values()) material.dispose();
      disposeSkeletons(group);
      group.traverse((node) => { if (node instanceof THREE.SkinnedMesh) node.geometry.dispose(); });
    }
    templates.clear();
    inflight.clear();
    assets.releaseAll();
  };

  return {
    register(target) {
      targets.set(target, (registered++ * 5.31) % 61);
      if (tier && !disposed) void mount(target, tier, generation);
      return () => { targets.delete(target); detach(target); };
    },
    setQuality(quality) {
      if (disposed) return;
      const next: HeroAssetTier | null = quality === 'ultra' ? 'hd' : quality === 'high' ? 'lite' : null;
      if (next === tier) return;
      releaseAll();
      tier = next;
      if (next) for (const target of targets.keys()) void mount(target, next, generation);
    },
    isRigged(root) {
      for (const [target, hero] of attached) if (target.root === root) return hero.gait !== null;
      return false;
    },
    update(elapsed, dt) {
      const since = dt ?? (Number.isNaN(lastElapsed) ? 0 : elapsed - lastElapsed);
      lastElapsed = elapsed;
      frame = (frame + 1) % HERO_BOUNDS_FRAMES;
      for (const hero of attached.values()) {
        if (heroIsShown(hero.target.root)) move(hero, elapsed, since > 0 ? since : 0);
        else hero.seen = false;
      }
    },
    dispose() {
      disposed = true;
      releaseAll();
      targets.clear();
    },
  };
}

// ---------------------------------------------------------------------------
// The four kinds (`ritual_arba_minim_sculpt`)
// ---------------------------------------------------------------------------

/**
 * The sculpted Lulav with its three Hadassim and two Aravos, and the Esrog, as two shapes for two hands: the bundle is held in the right one and the
 * Esrog in the left one (Sukkah 37b). He who holds them looks to +Z, so his right is at -X. In the file he looks the other way.
 */
export interface ArbaMinimSculpt {
  /** The Hadassim are on the right of the Lulav and the Aravos on its left. The origin is where the hand closes round it. */
  readonly lulav: THREE.BufferGeometry;
  /** The origin is in the middle of the fruit. The Pitom is up. */
  readonly esrog: THREE.BufferGeometry;
  readonly material: THREE.MeshStandardMaterial;
  dispose(): void;
}
/** How high the hand closes round the bundle, above the foot of the Lulav, in metres. */
export const LULAV_GRIP = 0.137;
/** The fruit of the file is 18 cm long, more than twice as long as it is in a hand. It becomes 13 cm. */
const ESROG_SIZE = 0.7;

/** Loads the four kinds on `high` (`lite` GLB) and `ultra` (`hd` GLB). Below that, or when the file does not come, null: the simple ones stay. */
export async function loadArbaMinim(quality: QualityPreset): Promise<ArbaMinimSculpt | null> {
  const tier: HeroAssetTier | null = quality === 'ultra' ? 'hd' : quality === 'high' ? 'lite' : null;
  if (!tier) return null;
  const assets = createHeroAssetScope();
  try {
    const file = await assets.load('ritual_arba_minim_sculpt', tier);
    file.updateMatrixWorld(true);
    const toFile = file.matrixWorld.clone().invert();
    const parts: { mesh: THREE.Mesh; esrog: boolean }[] = [];
    file.traverse((mesh) => { if (mesh instanceof THREE.Mesh) parts.push({ mesh, esrog: /esrog|pitom/.test(mesh.name) }); });
    const box = new THREE.Box3();
    for (const { mesh, esrog } of parts) if (esrog && /esrog/.test(mesh.name)) box.union(new THREE.Box3().setFromObject(mesh).applyMatrix4(toFile));
    const middle = box.getCenter(new THREE.Vector3());
    /** Buffers of our own, in plain metres: the library keeps its packed ones for others. */
    const join = (some: readonly THREE.Mesh[], move: THREE.Matrix4): THREE.BufferGeometry => {
      const total = some.reduce((sum, mesh) => sum + mesh.geometry.attributes.position!.count, 0);
      const [position, normal, color, uv] = [3, 3, 3, 2].map((size) => new Float32Array(total * size)) as [Float32Array, Float32Array, Float32Array, Float32Array];
      const index: number[] = [];
      const v = new THREE.Vector3();
      const [matrix, turn] = [new THREE.Matrix4(), new THREE.Matrix3()];
      let at = 0;
      for (const mesh of some) {
        const g = mesh.geometry as THREE.BufferGeometry;
        const { position: from, normal: out, color: dye, uv: map } = g.attributes as Record<string, THREE.BufferAttribute | undefined>;
        matrix.multiplyMatrices(toFile, mesh.matrixWorld).premultiply(move);
        turn.getNormalMatrix(matrix);
        for (let i = 0; i < from!.count; i++) {
          v.fromBufferAttribute(from!, i).applyMatrix4(matrix).toArray(position, (at + i) * 3);
          v.fromBufferAttribute(out!, i).applyMatrix3(turn).normalize().toArray(normal, (at + i) * 3);
          for (let c = 0; c < 3; c++) color[(at + i) * 3 + c] = dye?.getComponent(i, c) ?? 1;
          for (let c = 0; c < 2; c++) uv[(at + i) * 2 + c] = map?.getComponent(i, c) ?? 0;
        }
        for (let i = 0; i < g.index!.count; i++) index.push(at + g.index!.getX(i));
        at += from!.count;
      }
      const joined = new THREE.BufferGeometry();
      joined.setAttribute('position', new THREE.BufferAttribute(position, 3));
      joined.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      joined.setAttribute('color', new THREE.BufferAttribute(color, 3));
      joined.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      joined.setIndex(index);
      joined.computeBoundingBox();
      joined.computeBoundingSphere();
      return joined;
    };
    const about = new THREE.Matrix4().makeRotationY(Math.PI);
    const pick = (esrog: boolean): THREE.Mesh[] => parts.filter((part) => part.esrog === esrog).map(({ mesh }) => mesh);
    const lulav = join(pick(false), about.clone().multiply(new THREE.Matrix4().makeTranslation(0, -LULAV_GRIP, 0)));
    const esrog = join(pick(true), about.clone().scale(new THREE.Vector3(ESROG_SIZE, ESROG_SIZE, ESROG_SIZE)).multiply(new THREE.Matrix4().makeTranslation(-middle.x, -middle.y, -middle.z)));
    const material = (parts[0]!.mesh.material as THREE.MeshStandardMaterial).clone();
    material.name = 'arba minim';
    material.side = THREE.FrontSide;
    material.vertexColors = true;
    material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
    let live = true;
    return { lulav, esrog, material, dispose: () => {
      if (!live) return;
      live = false;
      lulav.dispose();
      esrog.dispose();
      material.dispose();
      assets.releaseAll();
    } };
  } catch {
    assets.releaseAll();
    return null;
  }
}
