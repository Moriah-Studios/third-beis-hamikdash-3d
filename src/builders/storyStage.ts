/**
 * Live Animated 3D Cast, Props & Choreography for Tanach & Gemara Stories.
 *
 * Lazy-loaded strictly on demand with `storyTheater.ts` (0 bytes at startup).
 * Reuses pooled geometries (`GeoPool`) and `TB_NO_POINT_LIGHTS` materials so every
 * story scene stays fast even on `q=low` software/integrated GPUs while bringing
 * Chanah, Eli HaKohen, Young Shmuel, King Shlomo, Shimon HaTzaddik, King Agrippas,
 * Rabbi Akiva & the Tannaim, the Makkos 24b fox, and the Third Temple crowd to life!
 *
 * Every `he` label is 100% pure Hebrew (zero Latin letters).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AMAH, ARON, KEVESH, MIZBEACH_HAOLAH, WATER_PATH, rampY, type Vec3 } from '../data/dimensions';
import { ERA_LAYOUT, secondTempleUlamTopAt } from '../data/eras';
import { terrainHeightAt } from '../engine/scene';
import type { BilingualText } from '../data/playthroughs';
import {
  applyProstrationPose, buildDetailedHuman, getSharedHumanAssetBank, HIP_PIVOT_Y,
  SHARED_HUMAN_TIME, updateDetailedHumanMicroLife, type DetailedDress, type HumanAssetBank,
} from './humanFigures';
import { setupEarlyExtraScene } from './storyStageExtraEarly';
import { setupLaterExtraScene } from './storyStageExtraLater';

export interface StoryLabelProjection {
  readonly id: string;
  readonly text: BilingualText;
  readonly x: number;
  readonly y: number;
  readonly opacity: number;
}

export interface StoryStageController {
  readonly group: THREE.Group;
  setScene(sceneId: string | null, standAt: (xAmos: number, zAmos: number, preferredY?: number) => Vec3): void;
  update(elapsed: number, sceneElapsed: number): void;
  getProjectedLabels(camera: THREE.Camera, width: number, height: number): readonly StoryLabelProjection[];
  clear(): void;
  dispose(): void;
}

type ActorRole =
  | 'woman_shiloh'
  | 'woman_modern'
  | 'child_shmuel'
  | 'child_modern'
  | 'elder_kohen_gadol'
  | 'kohen_gadol_zahav'
  | 'kohen_gadol_lavan'
  | 'kohen_white'
  | 'levi_choir'
  | 'king_shlomo'
  | 'king_agrippas'
  | 'tanna_sage'
  | 'pilgrim_biblical'
  | 'pilgrim_herodian'
  | 'modern_frum';

type ActorAction =
  | 'idle'
  | 'walk'
  | 'daven'
  | 'seated_watch'
  | 'seated_staff'
  | 'comforted'
  | 'consoling'
  | 'skip_play'
  | 'bless'
  | 'pray_arms_up'
  | 'prostrate'
  | 'raise_right_lot'
  | 'cheer'
  | 'weep'
  | 'speak_joy'
  | 'play_harp'
  | 'play_flute'
  | 'blow_trumpet'
  | 'carry_shoulder'
  | 'tenufah'
  | 'tend_menorah'
  | 'pour_feet'
  | 'shield_recoil'
  | 'hurl_esrog'
  | 'hold_flask_high'
  | 'hold_spear'
  | 'juggle_torches';

interface StoryActorRig {
  root: THREE.Group;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftForearm: THREE.Object3D;
  rightForearm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  handHold: THREE.Group;
  shoulderHold: THREE.Group;
  skeleton?: THREE.Skeleton;
  action: ActorAction;
  phase: number;
  /** Optional smooth world-space walk path in amos `(x0, z0) -> (x1, z1)` over `dur` sec. */
  walkPath?: { from: Vec3; to: Vec3; dur: number; /** Ground heights (amos) sampled evenly along the path, so a walker follows slopes and steps. */ heights?: readonly number[];
    /** Optional corner points (amos x,z) the walker follows in order, e.g. through a gate lane. */
    route?: { readonly xz: readonly (readonly [number, number])[]; readonly cum: readonly number[] } };
  /** Fixed facing yaw (radians) when stationary. */
  baseYaw: number;
}

interface LabelAnchor {
  projected?: { -readonly [K in keyof StoryLabelProjection]: StoryLabelProjection[K] };
  id: string;
  text: BilingualText;
  target: THREE.Object3D;
  yOffsetM: number;
}

// ---------------------------------------------------------------------------
// Pooled Materials & Geometries (zero runtime leaks, fast shaders)
// ---------------------------------------------------------------------------

interface StageMats {
  propVertexColor: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  cruseSeal: THREE.MeshStandardMaterial;
  satinGold: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  silver: THREE.MeshStandardMaterial;
  tinIron: THREE.MeshStandardMaterial;
  foxFur: THREE.MeshStandardMaterial;
  ruinsStone: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  charredWood: THREE.MeshStandardMaterial;
  esrog: THREE.MeshStandardMaterial;
  saltCrystal: THREE.MeshStandardMaterial;
  woolRibbon: THREE.MeshStandardMaterial; // dynamically transitions crimson -> snow white!
  cloudGlow: THREE.MeshBasicMaterial;
  softCloudGlow: THREE.ShaderMaterial;
  fireBaseGlow: THREE.ShaderMaterial;
  flameHalo: THREE.ShaderMaterial;
  fireCore: THREE.MeshBasicMaterial;
  fireOuter: THREE.MeshBasicMaterial;
  flamePillar: THREE.ShaderMaterial;
  waterSpark: THREE.MeshBasicMaterial;
  dawnGlow: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  amberPool: THREE.MeshBasicMaterial;
  all: THREE.Material[];
  textures: THREE.Texture[];
}

export function createFresnelGlowMaterial(color: number, opacity: number, power = 2.6): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uPower: { value: power },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vec4 localPos = vec4(position, 1.0);
        vec3 localNormal = normal;
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          localNormal = mat3(instanceMatrix) * localNormal;
        #endif
        vec4 worldPos = modelMatrix * localPos;
        vNormalW = normalize(mat3(modelMatrix) * localNormal);
        vViewDirW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uPower;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        float facing = max(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0);
        float a = pow(facing, uPower) * uOpacity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  mat.name = 'story-fresnel-glow';
  mat.userData.tsl = { kind: 'story-fresnel-glow' };
  return mat;
}

export function createStoryFireColumnMaterial(opacity = 0.84): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      varying vec3 vColor;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        vColor = color;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDirW = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying vec3 vNormalW;
      varying vec3 vViewDirW;
      void main() {
        float facing = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
        float edge = pow(facing, 2.35);
        gl_FragColor = vec4(vColor * edge * uOpacity, edge * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  mat.name = 'story-fire-column';
  mat.userData.tsl = { kind: 'story-fire-column' };
  return mat;
}

function createStageMats(): StageMats {
  const all: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const track = <T extends THREE.Material>(m: T): T => { all.push(m); return m; };
  const makeAmberPoolTex = (): THREE.CanvasTexture | null => {
    if (typeof document === 'undefined') return null;
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0.0, 'rgba(255, 198, 102, 0.32)');
    g.addColorStop(0.32, 'rgba(255, 158, 56, 0.19)');
    g.addColorStop(0.68, 'rgba(232, 112, 24, 0.06)');
    g.addColorStop(1.0, 'rgba(200, 84, 12, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.push(tex);
    return tex;
  };
  const std = (color: number, roughness = 0.82, metalness = 0.04, vertexColors = false) => {
    const m = track(new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors }));
    m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
    return m;
  };
  const stdEmissive = (color: number, roughness: number, metalness: number, vertexColors: boolean, emissive: number, emissiveIntensity: number) => {
    const m = track(new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors, emissive, emissiveIntensity }));
    m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
    return m;
  };
  const woolRibbon = track(new THREE.MeshStandardMaterial({
    color: 0xb82222,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.72,
  }));
  woolRibbon.defines = { ...woolRibbon.defines, TB_NO_POINT_LIGHTS: '' };

  return {
    propVertexColor: std(0xffffff, 0.88, 0.03, true),
    gold: std(0xe6be4c, 0.22, 0.88),
    cruseSeal: stdEmissive(0xf2cb56, 0.18, 0.86, false, 0xffc648, 0.55),
    satinGold: std(0xdcb04a, 0.36, 0.72),
    bronze: std(0x9f713a, 0.34, 0.76),
    silver: std(0xd8dde4, 0.22, 0.86),
    tinIron: stdEmissive(0xeef2f6, 0.24, 0.54, false, 0x6a5334, 0.26),
    foxFur: stdEmissive(0xffffff, 0.76, 0.02, true, 0x8e3b14, 0.72),
    ruinsStone: stdEmissive(0xffffff, 0.86, 0.03, true, 0x3f434e, 0.50),
    wood: std(0x6e4729, 0.86),
    charredWood: std(0x1f140d, 0.96),
    esrog: std(0xf4cf24, 0.36, 0.04),
    saltCrystal: std(0xf4faff, 0.16, 0.08),
    woolRibbon,
    cloudGlow: track(new THREE.MeshBasicMaterial({ color: 0xfff8e2, transparent: true, opacity: 0.34, depthWrite: false })),
    softCloudGlow: track(createFresnelGlowMaterial(0xfff4d4, 0.26, 2.8)),
    fireBaseGlow: track(createFresnelGlowMaterial(0xffb85c, 0.42, 2.6)),
    flameHalo: track(createFresnelGlowMaterial(0xffb84d, 0.36, 2.4)),
    fireCore: track(new THREE.MeshBasicMaterial({ color: 0xffcf6e, transparent: true, opacity: 0.86, depthWrite: false })),
    fireOuter: track(new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.54, depthWrite: false })),
    flamePillar: track(createStoryFireColumnMaterial(0.84)),
    waterSpark: track(new THREE.MeshBasicMaterial({ color: 0x8beeff, transparent: true, opacity: 0.85, depthWrite: false })),
    dawnGlow: track(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending })),
    contactShadow: track(new THREE.MeshBasicMaterial({ color: 0x0a0806, transparent: true, opacity: 0.32, depthWrite: false })),
    amberPool: track(new THREE.MeshBasicMaterial({
      map: makeAmberPoolTex(),
      color: 0xffb858,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    })),
    all,
    textures,
  };
}

const _paintColor = new THREE.Color();
const _partMat = new THREE.Matrix4();
const _partPos = new THREE.Vector3();
const _partQuat = new THREE.Quaternion();
const _partEuler = new THREE.Euler();
const _partScale = new THREE.Vector3();

/** Paint uniform linear sRGB color onto a geometry, strip extra attributes, apply optional transform, and return normalized non-indexed copy. */
function coloredPart(
  source: THREE.BufferGeometry,
  hex: number | null,
  pos?: readonly [number, number, number],
  rot?: readonly [number, number, number],
  scale?: readonly [number, number, number],
): THREE.BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source.clone();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (pos || rot || scale) {
    _partPos.set(pos?.[0] ?? 0, pos?.[1] ?? 0, pos?.[2] ?? 0);
    _partQuat.setFromEuler(_partEuler.set(rot?.[0] ?? 0, rot?.[1] ?? 0, rot?.[2] ?? 0));
    _partScale.set(scale?.[0] ?? 1, scale?.[1] ?? 1, scale?.[2] ?? 1);
    _partMat.compose(_partPos, _partQuat, _partScale);
    g.applyMatrix4(_partMat);
  }
  const n = g.getAttribute('position').count;
  if (hex !== null) {
    _paintColor.setHex(hex);
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      colors[i * 3] = _paintColor.r;
      colors[i * 3 + 1] = _paintColor.g;
      colors[i * 3 + 2] = _paintColor.b;
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && (hex === null || attr !== 'color')) {
      g.deleteAttribute(attr);
    }
  }
  return g;
}

function mergeAndDispose(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

class GeoPool {
  private readonly cache = new Map<string, THREE.BufferGeometry>();
  get(key: string, create: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.cache.get(key);
    if (!g) { g = create(); this.cache.set(key, g); }
    return g;
  }
  box(w: number, h: number, d: number) { return this.get(`b:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d)); }
  cyl(rt: number, rb: number, h: number, s = 10) { return this.get(`c:${rt}:${rb}:${h}:${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s)); }
  capsule(r: number, l: number, cs = 4, rs = 8) { return this.get(`cap:${r}:${l}:${cs}:${rs}`, () => new THREE.CapsuleGeometry(r, l, cs, rs)); }
  sphere(r: number, ws = 9, hs = 7) { return this.get(`s:${r}:${ws}:${hs}`, () => new THREE.SphereGeometry(r, ws, hs)); }
  cone(r: number, h: number, s = 8) { return this.get(`cn:${r}:${h}:${s}`, () => new THREE.ConeGeometry(r, h, s)); }
  torus(r: number, t: number, rs = 6, ts = 14) { return this.get(`t:${r}:${t}:${rs}:${ts}`, () => new THREE.TorusGeometry(r, t, rs, ts)); }
  circle(r: number, s = 14) { return this.get(`ci:${r}:${s}`, () => new THREE.CircleGeometry(r, s)); }
  lathe(key: string, pts: readonly (readonly [number, number])[], s = 14) {
    return this.get(`la:${key}`, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), s));
  }
  tube(key: string, pts: readonly (readonly [number, number, number])[], r: number, s = 12, rs = 6) {
    return this.get(`tu:${key}`, () => new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), s, r, rs, false,
    ));
  }
  dispose() { for (const g of this.cache.values()) g.dispose(); this.cache.clear(); }
}

// ---------------------------------------------------------------------------
// Sculpted Story Actors & Props
// ---------------------------------------------------------------------------

const ROLE_TO_DRESS: Record<ActorRole, { dress: DetailedDress; elder?: boolean; beardShade?: 'dark' | 'brown' | 'grey' }> = {
  woman_shiloh: { dress: 'woman_shiloh' },
  woman_modern: { dress: 'woman_modern' },
  child_shmuel: { dress: 'child_shmuel' },
  child_modern: { dress: 'child_modern' },
  elder_kohen_gadol: { dress: 'kohen_gadol_zahav', elder: true, beardShade: 'grey' },
  kohen_gadol_zahav: { dress: 'kohen_gadol_zahav', elder: true, beardShade: 'grey' },
  // Bigdei Lavan: white linen Kesones, white Avnet and Mitznefes, barefoot. No Choshen, Ephod, Me'il or gold Tzitz.
  kohen_gadol_lavan: { dress: 'kohen_gadol_lavan', elder: true, beardShade: 'grey' },
  kohen_white: { dress: 'kohen', elder: false },
  levi_choir: { dress: 'levi', elder: false },
  king_shlomo: { dress: 'king_shlomo', elder: false, beardShade: 'dark' },
  king_agrippas: { dress: 'king_agrippas', elder: false, beardShade: 'brown' },
  tanna_sage: { dress: 'tanna_sage', elder: true, beardShade: 'grey' },
  pilgrim_biblical: { dress: 'civilian_rishon', elder: false, beardShade: 'brown' },
  pilgrim_herodian: { dress: 'civilian_sheni', elder: false },
  modern_frum: { dress: 'civilian_shlishi_frum', elder: false },
};

function buildStoryActor(humanBank: HumanAssetBank, role: ActorRole, action: ActorAction, phase = 0, elder?: boolean, dressOverride?: DetailedDress): StoryActorRig {
  const cfg = ROLE_TO_DRESS[role];
  const isElder = elder ?? cfg.elder;
  const rig = buildDetailedHuman(humanBank, dressOverride ?? cfg.dress, {
    elder: isElder,
    beardShade: elder && !cfg.beardShade ? 'grey' : cfg.beardShade,
    seated: action === 'seated_watch' || action === 'seated_staff',
  });
  return { ...rig, action, phase, baseYaw: 0 };
}

const { altarTopY } = ERA_LAYOUT.bayis_sheni;
const sheniRampY = (z: number): number => z <= KEVESH.head[2] ? altarTopY : altarTopY + (rampY(z) - MIZBEACH_HAOLAH.topY);

// The bearers face local -Z. The poles cross the width, with the long side between them (Menachos 98b).
// Torah-faithful Aron HaBris: triple-gold molding, Zer crown, Kapores lid, 4 corner rings, Badim poles,
// and sculpted clean-shaven youthful Keruvim with exactly two outstretched wings each (Shemos 25:10-22, Sukkah 5b).
const storyPoleX = Math.abs(ARON.poles[0].position[2]) * AMAH;
function buildStoryAron(mats: StageMats, geo: GeoPool): THREE.Group {
  const w = ARON.size[2] * AMAH; // 0.72 m (1.5 amos width)
  const h = ARON.size[1] * AMAH; // 0.72 m (1.5 amos height)
  const d = ARON.size[0] * AMAH; // 1.20 m (2.5 amos length)
  const baseY = 1.15 - h / 2;    // 0.79 m (0.33 m below poles at y = 1.12 m)
  const topY = baseY + h;        // 1.51 m
  const kapH = AMAH / 6;         // 0.08 m (1 tefach Kapores thickness)
  const kapTop = topY + kapH;    // 1.59 m

  const satinGeo = geo.get('merged:story-aron-satin', () => {
    const parts: THREE.BufferGeometry[] = [
      // Main gilded body (recessed slightly so framing rails catch crisp specular highlights)
      coloredPart(geo.box(w - 0.02, h - 0.02, d - 0.02), null, [0, 1.15, 0]),
      // Sculpted stepping plinths rising out of the Kapores beneath each Keruv
      coloredPart(geo.box(0.24, 0.05, 0.24), null, [-0.19, kapTop + 0.025, 0]),
      coloredPart(geo.box(0.24, 0.05, 0.24), null, [0.19, kapTop + 0.025, 0]),
    ];
    return mergeAndDispose(parts);
  });

  const brightGeo = geo.get('merged:story-aron-bright', () => {
    const parts: THREE.BufferGeometry[] = [
      // Base molding plinth & upper cornice fillet
      coloredPart(geo.box(w + 0.05, 0.045, d + 0.05), null, [0, baseY + 0.0225, 0]),
      coloredPart(geo.box(w + 0.04, 0.032, d + 0.04), null, [0, topY - 0.016, 0]),
      // Corner pilasters & mid-panel raised molding ribs
      forCornerPilasters(),
      // Kapores golden lid slab (1 tefach thick)
      coloredPart(geo.box(w + 0.015, kapH, d + 0.015), null, [0, topY + kapH / 2, 0]),
    ].flat();

    // Zer Zahav (stepped golden crown rim rising above the Kapores perimeter, Shemos 25:11)
    const zerH = 0.075;
    const zerT = 0.026;
    const zerY = topY + kapH * 0.65 + zerH / 2;
    for (const sx of [-1, 1]) {
      parts.push(
        coloredPart(geo.box(zerT, zerH, d + 0.065), null, [sx * (w / 2 + 0.02), zerY, 0]),
        coloredPart(geo.box(zerT * 1.45, 0.022, d + 0.08), null, [sx * (w / 2 + 0.025), zerY + zerH / 2 + 0.008, 0]),
      );
    }
    for (const sz of [-1, 1]) {
      parts.push(
        coloredPart(geo.box(w + 0.065, zerH, zerT), null, [0, zerY, sz * (d / 2 + 0.02)]),
        coloredPart(geo.box(w + 0.08, 0.022, zerT * 1.45), null, [0, zerY + zerH / 2 + 0.008, sz * (d / 2 + 0.025)]),
      );
    }

    // Center raised recessed panel frames on both long & short sides
    for (const sx of [-1, 1]) {
      for (const zf of [-0.30, 0.30]) {
        parts.push(coloredPart(geo.box(0.018, 0.44, 0.026), null, [sx * (w / 2 + 0.002), 1.15, zf]));
      }
      for (const yf of [0.94, 1.36]) {
        parts.push(coloredPart(geo.box(0.018, 0.026, 0.62), null, [sx * (w / 2 + 0.002), yf, 0]));
      }
    }

    // 4 golden corner rings (Taba'os) + gold-sheathed Badim carrying poles with turned end-caps
    for (const sx of [-storyPoleX, storyPoleX]) {
      parts.push(
        coloredPart(geo.cyl(0.030, 0.030, 3.84, 10), null, [sx, 1.12, 0], [Math.PI / 2, 0, 0]),
        coloredPart(geo.sphere(0.042, 8, 6), null, [sx, 1.12, -1.93]),
        coloredPart(geo.sphere(0.042, 8, 6), null, [sx, 1.12, 1.93]),
      );
      for (const sz of [-1, 1]) {
        parts.push(
          coloredPart(geo.torus(0.056, 0.014, 7, 14), null, [sx, 1.12, sz * (d / 2 - 0.14)]),
          // Mounting collar bridging ring cleanly to Aron body
          coloredPart(geo.box(0.11, 0.04, 0.04), null, [Math.sign(sx) * (w / 2 + 0.03), 1.12, sz * (d / 2 - 0.14)]),
        );
      }
    }

    // Smoothly curved sculpted golden wing airfoil (reused for both outstretched wings of each Keruv).
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.bezierCurveTo(0.06, 0.11, 0.13, 0.25, 0.24, 0.315);
    wingShape.bezierCurveTo(0.30, 0.345, 0.35, 0.335, 0.39, 0.305);
    // Gentle scalloped trailing-edge pinion contour (clean smooth silhouette, zero blocky steps)
    wingShape.bezierCurveTo(0.33, 0.275, 0.28, 0.24, 0.235, 0.205);
    wingShape.bezierCurveTo(0.19, 0.165, 0.145, 0.115, 0.105, 0.065);
    wingShape.bezierCurveTo(0.07, 0.028, 0.038, -0.012, 0.0, -0.045);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 2,
      curveSegments: 16,
    });
    wingGeo.translate(0, 0, -0.011);

    // Sculpted Torah-faithful beaten-gold Keruvim facing each other across the Kapores (Sukkah 5b:
    // clean-shaven youthful ravyah figures, strictly two outstretched wings curving overhead, zero halos/pagan traits).
    for (const s of [-1, 1]) {
      const cx = s * 0.21;
      const base = kapTop + 0.05;
      const faceYaw = -s * Math.PI / 2;
      // Draped lower pedestal skirt / waist / chest
      parts.push(
        coloredPart(geo.cyl(0.072, 0.105, 0.16, 10), null, [cx, base + 0.08, 0]),
        coloredPart(geo.cyl(0.082, 0.068, 0.17, 10), null, [cx, base + 0.24, 0]),
        // Shoulders & neck
        coloredPart(geo.sphere(0.078, 10, 8), null, [cx, base + 0.31, 0], [0, faceYaw, 0], [1.18, 0.72, 0.85]),
        coloredPart(geo.cyl(0.030, 0.036, 0.055, 8), null, [cx, base + 0.365, 0]),
        // Clean-shaven youthful head gently bowed inward toward the center of the Kapores
        coloredPart(geo.sphere(0.064, 12, 10), null, [cx - s * 0.015, base + 0.425, 0], [0, faceYaw, -s * 0.22], [0.92, 1.08, 0.96]),
      );
      // Strictly two curved golden wings arching upward & forward sheltering the Kapores (tip inward toward x = 0).
      for (const wz of [-1, 1]) {
      // Strictly two curved golden wings arching upward & forward sheltering the Kapores (tip inward toward x = 0).
      // Use positive scale + Math.PI Y-rotation on the east Cheruv so FrontSide winding never inverts.
      const wingRot: readonly [number, number, number] = [
        -s * wz * 0.24,
        (s > 0 ? Math.PI : 0) + s * wz * 0.32,
        0,
      ];
      parts.push(
        coloredPart(
          wingGeo,
          null,
          [cx - s * 0.018, base + 0.31, wz * 0.052],
          wingRot,
        ),
        // Smooth sculpted dorsal covert ridge lending delicate curved thickness near the shoulder joint
        coloredPart(
          geo.tube(`aron-wing-ridge-${s}-${wz}`, [
            [0, 0.01, 0],
            [0.09, 0.15, 0.008 * wz],
            [0.21, 0.275, 0.006 * wz],
            [0.34, 0.315, 0],
          ], 0.012, 12, 6),
          null,
          [cx - s * 0.018, base + 0.31, wz * 0.052],
          wingRot,
        ),
      );
      }
    }
    wingGeo.dispose();

    function forCornerPilasters(): THREE.BufferGeometry[] {
      const list: THREE.BufferGeometry[] = [];
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          list.push(coloredPart(geo.box(0.048, h, 0.048), null, [sx * (w / 2), 1.15, sz * (d / 2)]));
        }
      }
      return list;
    }

    return mergeAndDispose(parts);
  });

  const g = new THREE.Group();
  g.name = 'story-aron-habris';
  g.add(new THREE.Mesh(satinGeo, mats.satinGold), new THREE.Mesh(brightGeo, mats.gold));
  return g;
}

function buildBikkurimBasketProp(mats: StageMats, geo: GeoPool, isGold: boolean): THREE.Group {
  const g = new THREE.Group();
  const addFruit = (parts: THREE.BufferGeometry[]) => {
    const pom = geo.sphere(0.056, 9, 7);
    const crown = geo.cone(0.018, 0.028, 6);
    const grape = geo.sphere(0.022, 6, 5);
    // Two crowned pomegranates (Rimonim)
    for (const [px, py, pz] of [[-0.085, 0.275, 0.06], [0.085, 0.28, -0.055]] as const) {
      parts.push(
        coloredPart(pom, 0x9b2228, [px, py, pz]),
        coloredPart(crown, 0x7c1c20, [px, py + 0.056, pz]),
      );
    }
    // Hanging cluster of dark purple grapes spilling over the rim
    const cluster: readonly (readonly [number, number, number])[] = [
      [0.095, 0.278, 0.065], [0.125, 0.268, 0.085], [0.075, 0.262, 0.092],
      [0.105, 0.246, 0.115], [0.132, 0.236, 0.135], [0.092, 0.224, 0.148],
      [0.114, 0.212, 0.168],
    ];
    for (const pt of cluster) parts.push(coloredPart(grape, 0x4d1d4d, pt));
    // Figs & olives
    parts.push(
      coloredPart(geo.sphere(0.044, 7, 5), 0x526e37, [0.0, 0.295, -0.065], undefined, [1.0, 0.85, 1.0]),
      coloredPart(geo.sphere(0.036, 7, 5), 0x5c3a50, [-0.01, 0.272, 0.015], undefined, [0.95, 1.15, 0.95]),
      coloredPart(geo.sphere(0.034, 7, 5), 0xd4a442, [-0.06, 0.285, -0.06], undefined, [1.1, 0.82, 0.9]),
      coloredPart(geo.sphere(0.028, 6, 5), 0x3b4d29, [0.035, 0.275, 0.08], undefined, [1.2, 0.78, 0.85]),
    );
  };
  const addRibs = (parts: THREE.BufferGeometry[], col: number | null) => {
    // Braided/rolled rim torus & horizontal woven bands + vertical basket ribs
    parts.push(
      coloredPart(geo.torus(0.238, 0.022, 7, 18), col, [0, 0.235, 0], [Math.PI / 2, 0, 0]),
      coloredPart(geo.torus(0.205, 0.012, 6, 16), col, [0, 0.14, 0], [Math.PI / 2, 0, 0]),
      coloredPart(geo.torus(0.172, 0.012, 6, 16), col, [0, 0.055, 0], [Math.PI / 2, 0, 0]),
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      parts.push(coloredPart(geo.cyl(0.011, 0.010, 0.24, 5), col, [Math.cos(a) * 0.202, 0.12, Math.sin(a) * 0.202], [Math.sin(a) * 0.30, 0, -Math.cos(a) * 0.30]));
    }
  };
  if (isGold) {
    const goldGeo = geo.get('merged:bikkurim-gold-shell', () => {
      const parts: THREE.BufferGeometry[] = [
        coloredPart(geo.cyl(0.24, 0.16, 0.24, 14), null, [0, 0.12, 0]),
      ];
      addRibs(parts, null);
      return mergeAndDispose(parts);
    });
    const fruitGeo = geo.get('merged:bikkurim-gold-fruit', () => {
      const parts: THREE.BufferGeometry[] = [
        coloredPart(geo.sphere(0.052, 7, 5), 0xe6be4c, [-0.07, 0.265, -0.02]),
      ];
      addFruit(parts);
      return mergeAndDispose(parts);
    });
    g.add(new THREE.Mesh(goldGeo, mats.gold), new THREE.Mesh(fruitGeo, mats.propVertexColor));
  } else {
    const wickerGeo = geo.get('merged:bikkurim-wicker', () => {
      const parts: THREE.BufferGeometry[] = [
        coloredPart(geo.cyl(0.24, 0.16, 0.24, 14), 0xb8863c, [0, 0.12, 0]),
      ];
      addRibs(parts, 0x996d2f);
      addFruit(parts);
      return mergeAndDispose(parts);
    });
    g.add(new THREE.Mesh(wickerGeo, mats.propVertexColor));
  }
  return g;
}

interface StoryOxOptions {
  gildedHorns?: boolean;
  garland?: boolean;
}

function buildStoryOx(mats: StageMats, geo: GeoPool, options?: StoryOxOptions): THREE.Group {
  const gilded = Boolean(options?.gildedHorns);
  const garland = Boolean(options?.garland);
  const COAT = 0x6b3e22;
  const COAT_DARK = 0x452614;
  const COAT_WARM = 0x7a4829;
  const MUZZLE = 0xc9ab8b;
  const NOSTRIL = 0x24150d;
  const HOOF = 0x231710;
  const HORN_BASE = 0xdccbb0;
  const HORN_TIP = 0x6b543f;
  const WREATH = 0x4d6b36;
  const LEATHER = 0x462b18;

  const hornParts = (tintBase: number | null, tintTip: number | null): THREE.BufferGeometry[] => {
    const out: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1] as const) {
      // Lower curved horn shaft
      out.push(coloredPart(
        geo.tube(`st-ox-hb-${s}`, [
          [s * 0.11, 1.38, 0.87],
          [s * 0.25, 1.41, 0.90],
          [s * 0.36, 1.52, 0.95],
        ], 0.032, 8, 7),
        tintBase,
      ));
      // Tapered upper horn tip
      out.push(coloredPart(
        geo.cone(0.028, 0.20, 7),
        tintTip,
        [s * 0.39, 1.61, 0.98],
        [0.24, 0, -s * 0.28],
      ));
    }
    return out;
  };

  const bodyKey = `merged:story-ox-body:${garland ? 'garland' : 'collar'}:${gilded ? 'gh' : 'nh'}`;
  const bodyGeo = geo.get(bodyKey, () => {
    const parts: THREE.BufferGeometry[] = [
      // Main barrel torso, chest brisket, shoulder hump, and hindquarters
      coloredPart(geo.capsule(0.35, 0.92, 6, 12), COAT, [0, 1.02, -0.04], [Math.PI / 2, 0, 0], [0.92, 1.0, 1.04]),
      coloredPart(geo.sphere(0.34, 10, 8), COAT_WARM, [0, 0.98, 0.44], undefined, [0.96, 1.05, 0.92]),
      coloredPart(geo.sphere(0.30, 10, 8), COAT_DARK, [0, 1.24, 0.34], undefined, [0.98, 0.84, 1.0]),
      coloredPart(geo.sphere(0.20, 9, 7), COAT_DARK, [0, 1.38, 0.31], undefined, [0.90, 0.72, 1.08]),
      coloredPart(geo.sphere(0.33, 10, 8), COAT, [0, 1.04, -0.46], undefined, [0.95, 1.02, 1.04]),
      // Muscular tapered neck & dewlap
      coloredPart(geo.cyl(0.165, 0.255, 0.48, 10), COAT_DARK, [0, 1.13, 0.62], [0.96, 0, 0]),
      coloredPart(geo.capsule(0.068, 0.34, 4, 7), COAT_DARK, [0, 0.94, 0.68], [0.68, 0, 0], [0.55, 1.0, 1.0]),
      // Sculpted skull, sloping face bridge, broad muzzle, nostrils, eyes & ears
      coloredPart(geo.sphere(0.17, 10, 8), COAT_DARK, [0, 1.29, 0.89], undefined, [0.96, 0.98, 1.20]),
      coloredPart(geo.cyl(0.092, 0.145, 0.28, 9), COAT_DARK, [0, 1.16, 1.07], [1.90, 0, 0]),
      coloredPart(geo.sphere(0.095, 9, 7), MUZZLE, [0, 1.09, 1.18], undefined, [1.08, 0.86, 0.88]),
      // Tail + dark tufted tip
      coloredPart(geo.tube('st-ox-tail', [[0, 1.18, -0.78], [0.01, 0.92, -0.84], [0.025, 0.52, -0.83]], 0.024, 8, 6), COAT_DARK),
      coloredPart(geo.cone(0.046, 0.18, 7), COAT_DARK, [0.025, 0.44, -0.83], [Math.PI, 0, 0]),
    ];

    for (const s of [-1, 1] as const) {
      // Nostrils, dark eyes & alert ears
      parts.push(
        coloredPart(geo.sphere(0.019, 6, 5), NOSTRIL, [s * 0.046, 1.10, 1.255]),
        coloredPart(geo.sphere(0.020, 6, 5), NOSTRIL, [s * 0.145, 1.30, 0.955]),
        coloredPart(geo.sphere(0.068, 7, 5), COAT_DARK, [s * 0.22, 1.32, 0.80], [0.15, -s * 0.35, -s * 0.35], [1.35, 0.42, 0.65]),
      );
      // Front legs (flush at y = 0 with hooves)
      const fx = s * 0.225;
      parts.push(
        coloredPart(geo.sphere(0.115, 8, 6), COAT_DARK, [fx, 0.90, 0.41], undefined, [0.88, 1.15, 1.05]),
        coloredPart(geo.cyl(0.095, 0.068, 0.46, 8), COAT, [fx, 0.66, 0.42]),
        coloredPart(geo.sphere(0.064, 7, 5), COAT_DARK, [fx, 0.44, 0.43]),
        coloredPart(geo.cyl(0.060, 0.050, 0.355, 8), COAT_DARK, [fx, 0.262, 0.43]),
        coloredPart(geo.cyl(0.055, 0.067, 0.085, 8), HOOF, [fx, 0.0425, 0.44]),
      );
      // Hind legs (angled hock, flush at y = 0 with hooves)
      const hx = s * 0.22;
      parts.push(
        coloredPart(geo.sphere(0.135, 8, 6), COAT, [hx, 0.86, -0.46], undefined, [0.88, 1.25, 1.08]),
        coloredPart(geo.cyl(0.094, 0.066, 0.44, 8), COAT, [hx, 0.60, -0.50], [0.18, 0, 0]),
        coloredPart(geo.sphere(0.062, 7, 5), COAT_DARK, [hx, 0.38, -0.54]),
        coloredPart(geo.cyl(0.058, 0.048, 0.305, 8), COAT_DARK, [hx, 0.232, -0.52], [-0.10, 0, 0]),
        coloredPart(geo.cyl(0.054, 0.066, 0.085, 8), HOOF, [hx, 0.0425, -0.50]),
      );
    }

    if (garland) {
      // Snug seated olive-leaf wreath around the upper neck/poll (Bikkurim 3:3)
      parts.push(coloredPart(geo.torus(0.195, 0.036, 7, 16), WREATH, [0, 1.21, 0.68], [0.82, 0, 0]));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const lx = Math.cos(a) * 0.205;
        const ly = Math.sin(a) * 0.14 + 1.21;
        const lz = -Math.sin(a) * 0.14 + 0.68;
        parts.push(coloredPart(geo.sphere(0.038, 6, 4), i % 2 === 0 ? WREATH : 0x5c7c41, [lx, ly, lz], [a, 0, 0], [1.2, 0.65, 0.9]));
      }
    } else {
      // Snug dark leather working collar seated directly on the neck base/shoulders
      parts.push(coloredPart(geo.torus(0.242, 0.034, 7, 16), LEATHER, [0, 1.11, 0.56], [0.92, 0, 0], [0.96, 1.14, 1.0]));
    }

    if (!gilded) {
      parts.push(...hornParts(HORN_BASE, HORN_TIP));
    }

    return mergeAndDispose(parts);
  });

  const g = new THREE.Group();
  const sh = new THREE.Mesh(geo.circle(0.95, 14), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.set(0, 0.015, 0.05);
  sh.scale.set(0.68, 1.22, 1);
  g.add(sh, new THREE.Mesh(bodyGeo, mats.propVertexColor));
  if (gilded) {
    const hornsGeo = geo.get('merged:story-ox-horns-gold', () => mergeAndDispose(hornParts(null, null)));
    g.add(new THREE.Mesh(hornsGeo, mats.satinGold));
  }
  return g;
}

/** Sculpted Yom Kippur goat (Se'ir) ported from playthroughWorld.ts: slender barrel, curved horns, goatee, eyes, hooves, tail & crimson wool ribbon (Yoma 4:2). */
function buildStoryGoat(mats: StageMats, geo: GeoPool, ribbonAt: 'horns' | 'neck' = 'horns'): THREE.Group {
  const WOOL_CREAM = 0xe8dec8;
  const LINEN_WARM = 0xdac8aa;
  const WOOL_BROWN = 0x6e4729;
  const HORN_BONE = 0xc5b28f;
  const HOOF_DARK = 0x261d17;
  const CRIMSON = 0xa82026;
  const EYE_DARK = 0x16100c;

  const merged = geo.get(`merged:story-goat:${ribbonAt}`, () => {
    const parts: THREE.BufferGeometry[] = [
      // Slender sculpted barrel & shoulder/haunch contours
      coloredPart(geo.capsule(0.185, 0.48, 5, 10), WOOL_CREAM, [0, 0.64, 0], [Math.PI / 2, 0, 0], [0.84, 1, 1.05]),
      // Neck rising into sculpted head & muzzle (forward is +Z)
      coloredPart(geo.capsule(0.08, 0.22, 4, 8), WOOL_CREAM, [0, 0.82, 0.42], [0.48, 0, 0]),
      coloredPart(geo.capsule(0.072, 0.14, 4, 8), LINEN_WARM, [0, 0.94, 0.56], [Math.PI * 0.56, 0, 0]),
      // Pointed goat chin goatee
      coloredPart(geo.cone(0.036, 0.13, 6), WOOL_BROWN, [0, 0.83, 0.62], [Math.PI, 0, 0]),
      // Crimson wool strip (Leshon Shel Zehoris — Yoma 4:2: horns for Azazel, neck for LaHashem)
      coloredPart(
        geo.torus(ribbonAt === 'horns' ? 0.08 : 0.095, 0.018, 6, 12),
        CRIMSON,
        [0, ribbonAt === 'horns' ? 1.06 : 0.82, ribbonAt === 'horns' ? 0.46 : 0.44],
        [Math.PI / 2, 0, 0],
      ),
      coloredPart(
        geo.box(0.03, 0.18, 0.012),
        CRIMSON,
        [0.06, ribbonAt === 'horns' ? 0.96 : 0.74, ribbonAt === 'horns' ? 0.46 : 0.49],
      ),
      // Uplifted stub goat tail
      coloredPart(geo.cone(0.032, 0.14, 6), WOOL_CREAM, [0, 0.74, -0.44], [-0.65, 0, 0]),
    ];
    // Swept curved goat horns, ears, eyes & nostrils
    for (const s of [-1, 1]) {
      parts.push(
        coloredPart(
          geo.tube(`story-goat-horn-${s}`, [
            [s * 0.04, 1.01, 0.51],
            [s * 0.075, 1.13, 0.42],
            [s * 0.11, 1.19, 0.30],
          ], 0.022, 10, 6),
          HORN_BONE,
        ),
        coloredPart(geo.capsule(0.022, 0.08, 3, 6), LINEN_WARM, [s * 0.09, 0.97, 0.49], [0, 0, s * -1.1]),
        coloredPart(geo.sphere(0.012, 6, 5), EYE_DARK, [s * 0.056, 0.955, 0.585]),
        coloredPart(geo.sphere(0.008, 5, 4), EYE_DARK, [s * 0.022, 0.905, 0.682]),
      );
    }
    const legGeo = geo.cyl(0.032, 0.024, 0.56, 7);
    const hoofGeo = geo.cyl(0.025, 0.029, 0.05, 6);
    for (const [lx, lz] of [[-0.12, 0.30], [0.12, 0.30], [-0.12, -0.30], [0.12, -0.30]] as const) {
      parts.push(
        coloredPart(legGeo, WOOL_BROWN, [lx, 0.30, lz]),
        coloredPart(hoofGeo, HOOF_DARK, [lx, 0.025, lz]),
      );
    }
    return mergeAndDispose(parts);
  });
  const g = new THREE.Group();
  const sh = new THREE.Mesh(geo.circle(0.42, 14), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  g.add(sh, new THREE.Mesh(merged, mats.propVertexColor));
  return g;
}

interface StoryFoxRig {
  readonly group: THREE.Group;
  readonly body: THREE.Group;
  readonly head: THREE.Group;
  readonly tail: THREE.Group;
  readonly legFL: THREE.Group;
  readonly legFR: THREE.Group;
  readonly legBL: THREE.Group;
  readonly legBR: THREE.Group;
}

/**
 * Articulated Judean red fox for Makkos 24b: forward is +Z, shoulder height ≈ 0.40 m.
 * Four hip/shoulder-pivoted legs, a turning head, and a fluffy white-tipped tail, all as pooled merged meshes.
 */
function buildStoryFox(mats: StageMats, geo: GeoPool): StoryFoxRig {
  const RED = 0xd66b28;
  const DEEP = 0xa84b18;
  const CREAM = 0xfff4df;
  const SOCK = 0x3a2214;
  const bodyGeo = geo.get('merged:fox-body', () => mergeAndDispose([
    coloredPart(geo.capsule(0.095, 0.30, 4, 10), RED, [0, 0.40, 0], [Math.PI / 2, 0, 0]),
    coloredPart(geo.sphere(0.102, 9, 7), RED, [0, 0.415, 0.15]),
    coloredPart(geo.sphere(0.108, 9, 7), DEEP, [0, 0.405, -0.16]),
    coloredPart(geo.sphere(0.075, 8, 6), CREAM, [0, 0.35, 0.21], undefined, [0.85, 1, 0.9]),
    coloredPart(geo.sphere(0.072, 8, 6), RED, [0, 0.45, 0.25]),
  ]));
  const headGeo = geo.get('merged:fox-head', () => {
    const ear = geo.cone(0.038, 0.13, 5);
    const tip = geo.cone(0.022, 0.05, 5);
    const parts: THREE.BufferGeometry[] = [
      coloredPart(geo.sphere(0.072, 9, 7), RED, [0, 0.015, 0.06], undefined, [0.95, 0.9, 1.0]),
      coloredPart(geo.cone(0.042, 0.15, 8), 0xc9692c, [0, -0.005, 0.15], [Math.PI / 2, 0, 0]),
      coloredPart(geo.sphere(0.016, 6, 5), 0x1a1210, [0, 0.0, 0.228]),
    ];
    for (const sx of [-1, 1]) {
      parts.push(
        coloredPart(geo.sphere(0.034, 7, 5), CREAM, [sx * 0.046, -0.026, 0.095], undefined, [0.8, 0.7, 1.3]),
        coloredPart(ear, RED, [sx * 0.048, 0.108, 0.02], [0, 0, -sx * 0.2]),
        coloredPart(tip, SOCK, [sx * 0.056, 0.178, 0.02], [0, 0, -sx * 0.2]),
        coloredPart(geo.sphere(0.011, 5, 4), 0x120c08, [sx * 0.043, 0.036, 0.108]),
      );
    }
    return mergeAndDispose(parts);
  });
  const tailGeo = geo.get('merged:fox-tail', () => mergeAndDispose([
    coloredPart(geo.sphere(0.052, 8, 6), RED, [0, 0, -0.05], undefined, [1, 1, 1.3]),
    coloredPart(geo.sphere(0.072, 8, 6), RED, [0, 0, -0.17], undefined, [1, 1, 1.6]),
    coloredPart(geo.sphere(0.078, 8, 6), DEEP, [0, 0, -0.30], undefined, [1, 1, 1.6]),
    coloredPart(geo.sphere(0.068, 8, 6), CREAM, [0, 0, -0.44], undefined, [1, 1, 1.7]),
  ]));
  const legGeo = geo.get('merged:fox-leg', () => mergeAndDispose([
    coloredPart(geo.cyl(0.032, 0.022, 0.19, 7), RED, [0, -0.095, 0]),
    coloredPart(geo.cyl(0.019, 0.016, 0.17, 6), SOCK, [0, -0.275, 0]),
    coloredPart(geo.sphere(0.026, 6, 5), SOCK, [0, -0.355, 0.012], undefined, [1, 0.7, 1.5]),
  ]));

  const group = new THREE.Group();
  const shadow = new THREE.Mesh(geo.circle(0.36, 12), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  const body = new THREE.Group();
  body.add(new THREE.Mesh(bodyGeo, mats.foxFur));
  const head = new THREE.Group();
  head.position.set(0, 0.46, 0.27);
  head.add(new THREE.Mesh(headGeo, mats.foxFur));
  const tail = new THREE.Group();
  tail.position.set(0, 0.42, -0.22);
  tail.rotation.x = -0.22;
  tail.add(new THREE.Mesh(tailGeo, mats.foxFur));
  const mkLeg = (x: number, z: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, 0.37, z);
    g.add(new THREE.Mesh(legGeo, mats.foxFur));
    return g;
  };
  const legFL = mkLeg(-0.07, 0.16);
  const legFR = mkLeg(0.07, 0.16);
  const legBL = mkLeg(-0.07, -0.17);
  const legBR = mkLeg(0.07, -0.17);
  body.add(head, tail, legFL, legFR, legBL, legBR);
  group.add(shadow, body);
  return { group, body, head, tail, legFL, legFR, legBL, legBR };
}

/** Carved limestone plaza bench (long axis = local X, front = +Z). Seat top at y = 0.40 m. */
function buildStoneBench(geo: GeoPool, mats: StageMats, length: number): THREE.Group {
  const merged = geo.get(`merged:stone-bench:${length}`, () => {
    const STONE = 0xd8cdb4;
    const EDGE = 0xc2b698;
    const parts: THREE.BufferGeometry[] = [
      coloredPart(geo.box(length + 0.5, 0.05, 0.92), EDGE, [0, 0.025, 0]),
      coloredPart(geo.box(length, 0.12, 0.62), STONE, [0, 0.34, 0]),
      coloredPart(geo.box(length + 0.06, 0.04, 0.66), EDGE, [0, 0.40 - 0.02, 0]),
      coloredPart(geo.box(length * 0.96, 0.46, 0.09), STONE, [0, 0.50, -0.30]),
    ];
    for (const sx of [-1, 1]) {
      const x = sx * (length / 2 - 0.12);
      parts.push(
        coloredPart(geo.box(0.2, 0.30, 0.58), STONE, [x, 0.20, 0]),
        coloredPart(geo.cyl(0.075, 0.075, 0.64, 10), EDGE, [sx * (length / 2 + 0.02), 0.44, 0], [Math.PI / 2, 0, 0]),
      );
    }
    return mergeAndDispose(parts);
  });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merged, mats.propVertexColor));
  return g;
}

/** Slender wooden walking staff with a small crook (Zechariah 8:4 "each with his staff in his hand"). Local axis = Y. */
function buildWalkingStaff(geo: GeoPool, mats: StageMats): THREE.Group {
  const merged = geo.get('merged:walking-staff', () => mergeAndDispose([
    coloredPart(geo.cyl(0.018, 0.024, 1.14, 8), 0x7a5230, [0, 0, 0]),
    coloredPart(geo.torus(0.05, 0.016, 5, 10), 0x7a5230, [0.05, 0.60, 0], [0, 0, 0]),
  ]));
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merged, mats.propVertexColor));
  return g;
}

/** Crafted Levitical Kinnor (wooden resonator soundbox, curved twin arms, upper yoke crossbar & 7 fine strings). */
function buildHarpProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const woodGeo = geo.get('merged:story-kinnor-wood', () => {
    const parts: THREE.BufferGeometry[] = [
      // Rounded trapezoidal resonator soundbox
      coloredPart(geo.box(0.28, 0.17, 0.068), 0x7c4a26, [0, 0.04, 0.14]),
      coloredPart(geo.cyl(0.036, 0.036, 0.28, 8), 0x6e3f1f, [0, -0.045, 0.14], [0, 0, Math.PI / 2]),
      // Curved twin arms arching outward & upward from soundbox to yoke
      coloredPart(geo.tube('kinnor-arm-l', [[-0.125, 0.10, 0.14], [-0.19, 0.24, 0.14], [-0.155, 0.40, 0.14]], 0.019, 10, 6), 0x8b572e),
      coloredPart(geo.tube('kinnor-arm-r', [[0.125, 0.10, 0.14], [0.19, 0.24, 0.14], [0.155, 0.40, 0.14]], 0.019, 10, 6), 0x8b572e),
      // Upper yoke crossbar
      coloredPart(geo.cyl(0.018, 0.018, 0.36, 8), 0x6a3c1d, [0, 0.40, 0.14], [0, 0, Math.PI / 2]),
    ];
    return mergeAndDispose(parts);
  });
  const metalGeo = geo.get('merged:story-kinnor-gold', () => {
    const parts: THREE.BufferGeometry[] = [
      // Soundhole rim, bridge bar & yoke end-caps
      coloredPart(geo.torus(0.036, 0.005, 6, 12), null, [0, 0.04, 0.176]),
      coloredPart(geo.box(0.20, 0.016, 0.018), null, [0, -0.005, 0.176]),
      coloredPart(geo.sphere(0.022, 6, 5), null, [-0.18, 0.40, 0.14]),
      coloredPart(geo.sphere(0.022, 6, 5), null, [0.18, 0.40, 0.14]),
    ];
    // 7 fine vertical gold/gut strings (Kinnor shel shiv'ah minim)
    for (let i = -3; i <= 3; i++) {
      parts.push(coloredPart(geo.cyl(0.0024, 0.0024, 0.40, 4), null, [i * 0.032, 0.20, 0.170]));
    }
    return mergeAndDispose(parts);
  });
  g.add(new THREE.Mesh(woodGeo, mats.propVertexColor), new THREE.Mesh(metalGeo, mats.gold));
  return g;
}

/** Lip-aligned silver Chatzotzrah mounted on the trumpeter's head bone so the mouthpiece meets his lips. */
function buildLipTrumpetProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(geo.cyl(0.024, 0.013, 0.50, 10), mats.silver);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(0, 0, 0.25);
  const bell = new THREE.Mesh(geo.cyl(0.082, 0.024, 0.15, 12), mats.silver);
  bell.rotation.x = Math.PI / 2;
  bell.position.set(0, 0, 0.57);
  const rim = new THREE.Mesh(geo.torus(0.08, 0.008, 6, 14), mats.silver);
  rim.position.set(0, 0, 0.645);
  g.add(shaft, bell, rim);
  g.position.set(0, 0.075, 0.13);
  g.rotation.x = -0.10;
  return g;
}

/** Sculpted royal crowning pillar (HaAmud, II Melachim 11:14): stepped plinth, fluted limestone shaft, gilded/bronze collars & stepped abacus molding. */
function buildRoyalPillarProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const stoneGeo = geo.get('merged:yoash-royal-pillar-stone', () => {
    const STONE = 0xd8cdb8;
    const LIGHT = 0xe6dcc8;
    const FLUTE = 0xb8aa92;
    const WARM_TRIM = 0xcbb892;
    const parts: THREE.BufferGeometry[] = [
      // Two-tier stepped plinth base
      coloredPart(geo.box(1.56, 0.22, 1.56), LIGHT, [0, 0.11, 0]),
      coloredPart(geo.box(1.24, 0.20, 1.24), STONE, [0, 0.32, 0]),
      // Fluted limestone shaft
      coloredPart(geo.cyl(0.41, 0.46, 2.52, 16), STONE, [0, 1.72, 0]),
      // Sculpted flared echinus capital, carved necking, & stepped abacus molding
      coloredPart(geo.cyl(0.50, 0.41, 0.12, 16), WARM_TRIM, [0, 3.04, 0]),
      coloredPart(geo.cyl(0.64, 0.44, 0.28, 16), LIGHT, [0, 3.20, 0]),
      coloredPart(geo.box(1.18, 0.08, 1.18), WARM_TRIM, [0, 3.36, 0]),
      coloredPart(geo.box(1.34, 0.11, 1.34), LIGHT, [0, 3.455, 0]),
      coloredPart(geo.box(1.22, 0.05, 1.22), WARM_TRIM, [0, 3.535, 0]),
    ];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      parts.push(coloredPart(geo.box(0.055, 2.38, 0.06), FLUTE, [Math.cos(a) * 0.425, 1.72, Math.sin(a) * 0.425], [0, -a, 0]));
    }
    return mergeAndDispose(parts);
  });
  const bronzeGeo = geo.get('merged:yoash-royal-pillar-bronze', () => mergeAndDispose([
    coloredPart(geo.torus(0.48, 0.055, 8, 20), null, [0, 0.46, 0], [Math.PI / 2, 0, 0]),
    coloredPart(geo.torus(0.44, 0.036, 8, 20), null, [0, 1.15, 0], [Math.PI / 2, 0, 0]),
    coloredPart(geo.torus(0.415, 0.042, 8, 20), null, [0, 2.94, 0], [Math.PI / 2, 0, 0]),
    coloredPart(geo.torus(0.455, 0.034, 8, 20), null, [0, 3.01, 0], [Math.PI / 2, 0, 0]),
    // Stepped bronze capital collar & abacus frame bands matching the gilded wall
    coloredPart(geo.torus(0.56, 0.032, 8, 20), null, [0, 3.29, 0], [Math.PI / 2, 0, 0]),
    coloredPart(geo.box(1.37, 0.045, 0.055), null, [0, 3.41, 0.66]),
    coloredPart(geo.box(1.37, 0.045, 0.055), null, [0, 3.41, -0.66]),
    coloredPart(geo.box(0.055, 0.045, 1.37), null, [0.66, 3.41, 0]),
    coloredPart(geo.box(0.055, 0.045, 1.37), null, [-0.66, 3.41, 0]),
  ]));
  const goldTrimGeo = geo.get('merged:yoash-royal-pillar-gold-trim', () => mergeAndDispose([
    coloredPart(geo.torus(0.435, 0.022, 6, 20), null, [0, 2.98, 0], [Math.PI / 2, 0, 0]),
    coloredPart(geo.box(1.26, 0.035, 0.035), null, [0, 3.515, 0.62]),
    coloredPart(geo.box(1.26, 0.035, 0.035), null, [0, 3.515, -0.62]),
    coloredPart(geo.box(0.035, 0.035, 1.26), null, [0.62, 3.515, 0]),
    coloredPart(geo.box(0.035, 0.035, 1.26), null, [-0.62, 3.515, 0]),
  ]));
  g.add(
    new THREE.Mesh(stoneGeo, mats.propVertexColor),
    new THREE.Mesh(bronzeGeo, mats.bronze),
    new THREE.Mesh(goldTrimGeo, mats.gold),
  );
  return g;
}

/** Upright rolled Sefer Torah (HaEidus, II Melachim 11:12) with parchment body, crimson tie & turned wooden/gold Atzei Chaim. */
function buildSeferTorahProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const parchmentGeo = geo.get('merged:yoash-sefer-torah-parchment', () => mergeAndDispose([
    coloredPart(geo.cyl(0.058, 0.058, 0.44, 12), 0xf3e8ce, [-0.052, 0.28, 0]),
    coloredPart(geo.cyl(0.058, 0.058, 0.44, 12), 0xf3e8ce, [0.052, 0.28, 0]),
    coloredPart(geo.box(0.11, 0.43, 0.042), 0xeadcb8, [0, 0.28, 0.036]),
  ]));
  const woodGeo = geo.get('merged:yoash-sefer-torah-wood', () => mergeAndDispose([
    coloredPart(geo.cyl(0.014, 0.014, 0.62, 8), null, [-0.052, 0.27, 0]),
    coloredPart(geo.cyl(0.014, 0.014, 0.62, 8), null, [0.052, 0.27, 0]),
  ]));
  const goldGeo = geo.get('merged:yoash-sefer-torah-gold', () => mergeAndDispose([
    coloredPart(geo.cyl(0.068, 0.068, 0.016, 12), null, [-0.052, 0.50, 0]),
    coloredPart(geo.cyl(0.068, 0.068, 0.016, 12), null, [0.052, 0.50, 0]),
    coloredPart(geo.cyl(0.068, 0.068, 0.016, 12), null, [-0.052, 0.06, 0]),
    coloredPart(geo.cyl(0.068, 0.068, 0.016, 12), null, [0.052, 0.06, 0]),
    coloredPart(geo.sphere(0.024, 8, 6), null, [-0.052, 0.60, 0]),
    coloredPart(geo.sphere(0.024, 8, 6), null, [0.052, 0.60, 0]),
  ]));
  const sash = new THREE.Mesh(geo.box(0.24, 0.055, 0.13), mats.woolRibbon);
  sash.position.set(0, 0.27, 0);
  g.add(
    new THREE.Mesh(parchmentGeo, mats.propVertexColor),
    new THREE.Mesh(woodGeo, mats.wood),
    new THREE.Mesh(goldGeo, mats.gold),
    sash,
  );
  return g;
}

/** Sculpted pointed lemon-yellow esrog (citron with pitom tip) for InstancedMesh swarms. */
function getEsrogGeo(geo: GeoPool): THREE.BufferGeometry {
  return geo.lathe('story-esrog', [
    [0.0, -0.13],
    [0.032, -0.11],
    [0.072, -0.065],
    [0.084, 0.0],
    [0.074, 0.068],
    [0.040, 0.118],
    [0.018, 0.145],
    [0.0, 0.162],
  ], 10);
}

/** Merged green lulav with hadasim, aravos & woven palm rings (1 draw when instanced!). */
function getLulavGeo(geo: GeoPool): THREE.BufferGeometry {
  return geo.get('merged:story-lulav', () => mergeAndDispose([
    coloredPart(geo.cyl(0.014, 0.028, 0.96, 6), 0x4b8730, [0, 0.48, 0]),
    coloredPart(geo.cone(0.032, 0.28, 6), 0x5c9b3a, [0, 1.04, 0]),
    coloredPart(geo.cyl(0.012, 0.022, 0.46, 5), 0x2f6324, [-0.04, 0.28, 0.02], [0.06, 0, 0.18]),
    coloredPart(geo.cyl(0.012, 0.022, 0.44, 5), 0x356e28, [0.04, 0.27, -0.02], [-0.06, 0, -0.18]),
    coloredPart(geo.cyl(0.036, 0.036, 0.09, 7), 0xc7a552, [0, 0.16, 0]),
    coloredPart(geo.cyl(0.032, 0.032, 0.06, 7), 0xc7a552, [0, 0.30, 0]),
  ]));
}

/** Gleaming three-log golden tzelochis flask for Nisuch HaMayim (Sukkah 4:9). */
function buildGoldenFlaskProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const flaskGeo = geo.lathe('story-tzelochis', [
    [0.0, 0.0],
    [0.085, 0.01],
    [0.125, 0.09],
    [0.12, 0.19],
    [0.055, 0.27],
    [0.048, 0.34],
    [0.072, 0.38],
    [0.058, 0.38],
    [0.040, 0.33],
  ], 12);
  const g = new THREE.Group();
  const body = new THREE.Mesh(flaskGeo, mats.gold);
  body.position.set(0, -0.06, 0.04);
  g.add(body);
  return g;
}

/** Pair of silver Sefalim bowls at the SW corner of the Bayis Sheni Mizbeach (Sukkah 4:9). */
function buildSefalimPair(mats: StageMats, geo: GeoPool): THREE.Group {
  const merged = geo.get('merged:story-sefalim-pair', () => {
    const bowlLathe = geo.lathe('story-sefel-bowl', [
      [0.0, 0.0],
      [0.16, 0.02],
      [0.18, 0.12],
      [0.24, 0.34],
      [0.28, 0.44],
      [0.24, 0.44],
      [0.18, 0.24],
      [0.0, 0.18],
    ], 12);
    const spoutThin = geo.cyl(0.018, 0.018, 0.26, 6);
    const spoutWide = geo.cyl(0.032, 0.032, 0.26, 6);
    // Western bowl (water, narrower spout) at local x=0; Eastern bowl (wine, wider spout) at +2.2 amos
    const dx = 2.2 * AMAH;
    return mergeAndDispose([
      coloredPart(bowlLathe, null, [0, 0, 0]),
      coloredPart(spoutThin, null, [0, 0.15, 0.26], [Math.PI * 0.45, 0, 0]),
      coloredPart(bowlLathe, null, [dx, 0, 0]),
      coloredPart(spoutWide, null, [dx, 0.15, 0.26], [Math.PI * 0.45, 0, 0]),
    ]);
  });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merged, mats.silver));
  // Grounding contact AO discs beneath both silver Sefalim bowls (FrontSide, depthWrite: false)
  const aoGeo = geo.circle(0.24, 14);
  const dx = 2.2 * AMAH;
  for (const bx of [0, dx]) {
    const ao = new THREE.Mesh(aoGeo, mats.contactShadow);
    ao.rotation.x = -Math.PI / 2;
    ao.position.set(bx, 0.005, 0);
    g.add(ao);
  }
  return g;
}

/** Chipped SW horn notch (Sukkah 48b) — optionally patched with a glistening block of Sodom salt. */
function buildSwHornPatch(mats: StageMats, geo: GeoPool, withSalt: boolean): THREE.Group {
  const g = new THREE.Group();
  // Darkened chipped stone recess on the outer SW corner of the 1x1-amah horn
  const chipGeo = geo.get('merged:sw-horn-chip', () => mergeAndDispose([
    coloredPart(geo.box(0.24, 0.22, 0.24), 0x6f6454, [-0.16, 0.30, 0.16], [0.12, 0.35, -0.10]),
    coloredPart(geo.box(0.09, 0.05, 0.08), 0xd9cfc0, [-0.36, 0.025, 0.32], [0.08, 0.6, 0.12]),
    coloredPart(geo.box(0.07, 0.04, 0.06), 0xd9cfc0, [-0.22, 0.02, 0.38], [-0.06, 1.1, 0.08]),
    coloredPart(geo.box(0.06, 0.04, 0.06), 0xd9cfc0, [-0.38, 0.02, 0.16], [0.1, 0.2, -0.06]),
  ]));
  g.add(new THREE.Mesh(chipGeo, mats.propVertexColor));
  if (withSalt) {
    const saltGeo = geo.get('merged:sw-horn-salt', () => mergeAndDispose([
      coloredPart(geo.box(0.28, 0.27, 0.28), null, [-0.17, 0.31, 0.17], [0.06, 0.22, -0.05]),
      coloredPart(geo.box(0.18, 0.16, 0.18), null, [-0.24, 0.35, 0.24], [0.35, 0.65, 0.25]),
      coloredPart(geo.box(0.14, 0.12, 0.14), null, [-0.12, 0.41, 0.20], [-0.25, 0.4, 0.3]),
    ]));
    const saltMesh = new THREE.Mesh(saltGeo, mats.saltCrystal);
    saltMesh.name = 'sodom-salt-block';
    g.add(saltMesh);
  }
  return g;
}

/** King David's ceremonial spear from the Temple armory (II Melachim 11:10). */
function buildSpearProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(geo.cyl(0.018, 0.022, 1.85, 7), mats.wood);
  shaft.position.y = 0.55;
  const tip = new THREE.Mesh(geo.cone(0.042, 0.24, 6), mats.bronze);
  tip.position.y = 1.58;
  const collar = new THREE.Mesh(geo.cyl(0.03, 0.024, 0.08, 7), mats.gold);
  collar.position.y = 1.44;
  g.add(shaft, tip, collar);
  return g;
}

/** Gilded bronze shield of King David (II Melachim 11:10). */
function buildShieldProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(geo.cyl(0.28, 0.28, 0.035, 14), mats.bronze);
  disc.rotation.x = Math.PI / 2;
  const boss = new THREE.Mesh(geo.sphere(0.08, 8, 6), mats.gold);
  boss.scale.set(1, 1, 0.5);
  boss.position.z = 0.02;
  const rim = new THREE.Mesh(geo.torus(0.27, 0.018, 6, 16), mats.gold);
  g.add(disc, boss, rim);
  return g;
}

/** Royal golden crown (HaNezer) & parchment Torah scroll (HaEidus) for King Yoash (II Melachim 11:12). */
function buildRoyalCrownProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const band = new THREE.Mesh(geo.torus(0.11, 0.022, 6, 16), mats.gold);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.05;
  g.add(band);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const tip = new THREE.Mesh(geo.cone(0.022, 0.075, 5), mats.gold);
    tip.position.set(Math.cos(a) * 0.11, 0.095, Math.sin(a) * 0.11);
    g.add(tip);
  }
  const scroll = new THREE.Mesh(geo.cyl(0.032, 0.032, 0.24, 8), mats.propVertexColor);
  scroll.rotation.z = Math.PI / 2;
  scroll.position.set(0, -0.02, 0.06);
  g.add(scroll);
  return g;
}

/** Wooden treasury chest with bored lid & silver coins beside the Altar (II Melachim 12:10). */
function buildYoashChestProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(geo.box(1.15, 0.78, 0.74), mats.wood);
  body.position.y = 0.39;
  const lid = new THREE.Mesh(geo.box(1.22, 0.09, 0.80), mats.wood);
  lid.position.y = 0.82;
  const slot = new THREE.Mesh(geo.cyl(0.09, 0.09, 0.11, 12), mats.contactShadow);
  slot.position.y = 0.83;
  const bandL = new THREE.Mesh(geo.box(0.06, 0.82, 0.77), mats.bronze);
  bandL.position.set(-0.36, 0.41, 0);
  const bandR = bandL.clone();
  bandR.position.x = 0.36;
  const coinPile = new THREE.Mesh(geo.sphere(0.14, 10, 7), mats.silver);
  coinPile.scale.set(1.2, 0.35, 1.0);
  coinPile.position.set(0.24, 0.88, 0.08);
  g.add(body, lid, slot, bandL, bandR, coinPile);
  return g;
}

/** Tall golden Simchas Beis HaSho'evah lampstand with 4 bowls, cedar ladder, curved flames & subtle amber floor pool (Sukkah 5:2). */
function buildGoldenLampstandProp(mats: StageMats, geo: GeoPool, heightAmos = 16): { group: THREE.Group; flames: THREE.Object3D[] } {
  const g = new THREE.Group();
  const h = heightAmos * AMAH;

  // 1. Batch all static golden stand parts (base, shaft, collar, 4 arms, 4 oil bowls) into ONE merged BufferGeometry.
  const goldGeo = geo.get(`merged:story-lampstand-gold:${heightAmos}`, () => {
    const parts: THREE.BufferGeometry[] = [
      coloredPart(geo.cyl(0.55, 0.92, 0.65, 10), null, [0, 0.32, 0]),
      coloredPart(geo.cyl(0.16, 0.24, h, 10), null, [0, h * 0.5 + 0.3, 0]),
      coloredPart(geo.cyl(0.42, 0.24, 0.45, 10), null, [0, h + 0.15, 0]),
    ];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const bx = Math.cos(a) * 0.95;
      const bz = Math.sin(a) * 0.95;
      parts.push(
        coloredPart(geo.cyl(0.06, 0.06, 1.05, 8), null, [bx * 0.5, h + 0.22, bz * 0.5], [0, -a, Math.PI / 2]),
        coloredPart(geo.cyl(0.42, 0.22, 0.36, 12), null, [bx, h + 0.42, bz]),
      );
    }
    return mergeAndDispose(parts);
  });
  const standMesh = new THREE.Mesh(goldGeo, mats.gold);
  standMesh.castShadow = true;
  standMesh.receiveShadow = true;
  g.add(standMesh);

  // 2. Batch cedar ladder rails + 12 rungs (baked at leaning transform) into ONE merged BufferGeometry.
  const ladderGeo = geo.get(`merged:story-lampstand-ladder:${heightAmos}`, () => {
    const railLen = h + 0.4;
    const parts: THREE.BufferGeometry[] = [];
    for (const s of [-0.26, 0.26] as const) {
      parts.push(coloredPart(geo.cyl(0.032, 0.036, railLen, 6), null, [s, railLen * 0.5, 0]));
    }
    const rungs = 12;
    for (let r = 1; r <= rungs; r++) {
      parts.push(coloredPart(geo.cyl(0.018, 0.018, 0.54, 6), null, [0, (r / (rungs + 1)) * railLen, 0], [0, 0, Math.PI / 2]));
    }
    const merged = mergeAndDispose(parts);
    merged.rotateX(-0.15);
    merged.translate(0, 0, 1.35);
    return merged;
  });
  const ladderMesh = new THREE.Mesh(ladderGeo, mats.wood);
  ladderMesh.castShadow = true;
  g.add(ladderMesh);

  // 3. Sculpted curved teardrop LatheGeometry flames merged per lampstand (2 draw calls total instead of 8 cones!).
  const outerGeo = geo.get(`merged:story-lampstand-flames-outer:${heightAmos}`, () => {
    const profile = geo.lathe('story-lamp-flame-outer', [
      [0.01, 0.0],
      [0.24, 0.14],
      [0.34, 0.36],
      [0.28, 0.62],
      [0.14, 0.90],
      [0.03, 1.14],
      [0.004, 1.24],
    ], 10);
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      parts.push(coloredPart(profile, null, [Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95]));
    }
    return mergeAndDispose(parts);
  });
  const coreGeo = geo.get(`merged:story-lampstand-flames-core:${heightAmos}`, () => {
    const profile = geo.lathe('story-lamp-flame-core', [
      [0.008, 0.02],
      [0.14, 0.12],
      [0.19, 0.28],
      [0.14, 0.50],
      [0.06, 0.72],
      [0.004, 0.86],
    ], 10);
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      parts.push(coloredPart(profile, null, [Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95]));
    }
    return mergeAndDispose(parts);
  });
  const flameGroup = new THREE.Group();
  flameGroup.position.y = h + 0.58;
  const outerMesh = new THREE.Mesh(outerGeo, mats.fireOuter);
  const coreMesh = new THREE.Mesh(coreGeo, mats.fireCore);
  outerMesh.castShadow = coreMesh.castShadow = false;
  flameGroup.add(outerMesh, coreMesh);
  g.add(flameGroup);

  // 4. Soft subtle warm amber courtyard floor pool (peak alpha 0.32, depthWrite: false, zero extra PointLights).
  const pool = new THREE.Mesh(geo.circle(3.8, 20), mats.amberPool);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.025;
  pool.castShadow = false;
  g.add(pool);

  return { group: g, flames: [flameGroup] };
}

/** Hand-held flaming torch for Simchas Beis HaSho'evah dancers (layered teardrop flame, brass collar, charred head, zero PointLights). */
function buildFlamingTorchProp(mats: StageMats, geo: GeoPool): { group: THREE.Group; flame: THREE.Object3D } {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(geo.cyl(0.022, 0.016, 0.56, 7), mats.wood);
  handle.position.y = 0.16;
  const cup = new THREE.Mesh(geo.cyl(0.056, 0.026, 0.09, 9), mats.bronze);
  cup.position.y = 0.45;
  const charredHead = new THREE.Mesh(
    geo.get('lathe:torch-charred-head', () => new THREE.LatheGeometry([
      new THREE.Vector2(0.022, 0.0),
      new THREE.Vector2(0.044, 0.025),
      new THREE.Vector2(0.046, 0.055),
      new THREE.Vector2(0.032, 0.085),
      new THREE.Vector2(0.0, 0.095),
    ], 10)),
    mats.charredWood,
  );
  charredHead.position.y = 0.47;
  const flame = new THREE.Group();
  flame.position.y = 0.51;
  const outer = new THREE.Mesh(
    geo.get('lathe:torch-flame-outer', () => new THREE.LatheGeometry([
      new THREE.Vector2(0.004, 0.0),
      new THREE.Vector2(0.052, 0.03),
      new THREE.Vector2(0.072, 0.085),
      new THREE.Vector2(0.058, 0.155),
      new THREE.Vector2(0.028, 0.23),
      new THREE.Vector2(0.002, 0.29),
    ], 10)),
    mats.fireOuter,
  );
  const core = new THREE.Mesh(
    geo.get('lathe:torch-flame-core', () => new THREE.LatheGeometry([
      new THREE.Vector2(0.003, 0.005),
      new THREE.Vector2(0.032, 0.025),
      new THREE.Vector2(0.04, 0.065),
      new THREE.Vector2(0.028, 0.115),
      new THREE.Vector2(0.002, 0.175),
    ], 10)),
    mats.fireCore,
  );
  flame.add(outer, core);
  g.add(handle, cup, charredHead, flame);
  return { group: g, flame };
}

/** Stacked defiled altar stones respectfully stored away by the Chashmonaim (Middos 1:6). */
function buildDefiledStonesProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const stonesGeo = geo.get('merged:chanukah-defiled-stones', () => mergeAndDispose([
    coloredPart(geo.box(0.92, 0.42, 0.62), 0xc8bba4, [-0.52, 0.21, 0.10], [0, 0.08, 0]),
    coloredPart(geo.box(0.86, 0.40, 0.58), 0xbfb29a, [0.46, 0.20, -0.06], [0, -0.14, 0]),
    coloredPart(geo.box(0.82, 0.38, 0.56), 0xb7aa92, [0.02, 0.20, -0.58], [0, 0.24, 0]),
    coloredPart(geo.box(0.84, 0.38, 0.54), 0xcbc0aa, [-0.14, 0.60, 0.04], [0, -0.06, 0]),
    coloredPart(geo.box(0.72, 0.36, 0.50), 0xb9ac95, [0.38, 0.58, -0.40], [0, 0.31, 0]),
    coloredPart(geo.box(0.74, 0.34, 0.48), 0xc3b7a0, [0.04, 0.94, -0.14], [0.03, 0.12, -0.02]),
  ]));
  g.add(new THREE.Mesh(stonesGeo, mats.propVertexColor));
  return g;
}

/** Seven-branched iron-spit Menorah overlaid with tin (Rosh Hashanah 24b, Menachos 28b). */
function buildIronSpitMenorahProp(mats: StageMats, geo: GeoPool, lit: boolean): { group: THREE.Group; flames: THREE.Object3D[] } {
  const g = new THREE.Group();
  const foot = new THREE.Mesh(geo.cyl(0.18, 0.34, 0.14, 6), mats.tinIron);
  foot.position.y = 0.07;
  const stem = new THREE.Mesh(geo.cyl(0.038, 0.046, 1.38, 8), mats.tinIron);
  stem.position.y = 0.76;
  g.add(foot, stem);

  const branchZ = [-0.56, -0.37, -0.19, 0, 0.19, 0.37, 0.56];
  const flames: THREE.Object3D[] = [];
  for (const bz of branchZ) {
    if (bz !== 0) {
      const dist = Math.abs(bz);
      const startY = 0.68 + (0.56 - dist) * 0.42;
      const dx = 0;
      const dy = 1.44 - startY;
      const len = Math.hypot(dy, dist);
      const rod = new THREE.Mesh(geo.cyl(0.024, 0.026, len, 6), mats.tinIron);
      rod.position.set(dx, (startY + 1.44) * 0.5, bz * 0.5);
      rod.rotation.x = Math.atan2(bz, dy);
      g.add(rod);
    }
    const cup = new THREE.Mesh(geo.cyl(0.055, 0.034, 0.08, 8), mats.tinIron);
    cup.position.set(0, 1.48, bz);
    g.add(cup);
    if (lit) {
      const f = new THREE.Group();
      f.position.set(0, 1.52, bz);
      const outerGeo = geo.lathe('oil-flame-outer', [
        [0.0, 0.0], [0.042, 0.028], [0.056, 0.076], [0.046, 0.145], [0.022, 0.21], [0.002, 0.265],
      ], 14);
      const coreGeo = geo.lathe('oil-flame-core', [
        [0.0, 0.0], [0.026, 0.02], [0.034, 0.056], [0.026, 0.105], [0.011, 0.15], [0.001, 0.175],
      ], 12);
      const outer = new THREE.Mesh(outerGeo, mats.fireOuter);
      const core = new THREE.Mesh(coreGeo, mats.fireCore);
      const halo = new THREE.Mesh(geo.sphere(0.14, 14, 10), mats.flameHalo);
      halo.position.y = 0.10;
      f.add(outer, core, halo);
      flames.push(f);
      g.add(f);
    }
  }
  return { group: g, flames };
}

/** Single intact amphora cruse of pure olive oil with loop handle and embossed golden signet seal of the Kohen Gadol (Shabbos 21b). */
function buildSealedCruseProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const bodyGeo = geo.get('merged:story-oil-cruse-body', () => mergeAndDispose([
    coloredPart(
      geo.lathe('oil-cruse-amphora', [
        [0.0, 0.0], [0.056, 0.0], [0.066, 0.018], [0.048, 0.04],
        [0.098, 0.10], [0.108, 0.155], [0.082, 0.205],
        [0.042, 0.238], [0.036, 0.285], [0.054, 0.308], [0.046, 0.312], [0.028, 0.285],
      ], 16),
      null,
    ),
    coloredPart(
      geo.tube('oil-cruse-handle', [
        [0.038, 0.275, 0],
        [0.102, 0.270, 0],
        [0.120, 0.215, 0],
        [0.092, 0.175, 0],
      ], 0.012, 10, 6),
      null,
    ),
  ]));
  const sealGeo = geo.get('merged:story-oil-cruse-seal', () => mergeAndDispose([
    coloredPart(geo.cyl(0.056, 0.050, 0.028, 12), null, [0, 0.322, 0]),
    coloredPart(geo.torus(0.052, 0.008, 6, 14), null, [0, 0.308, 0], [Math.PI / 2, 0, 0]),
    coloredPart(geo.torus(0.032, 0.006, 5, 12), null, [0, 0.336, 0], [Math.PI / 2, 0, 0]),
    coloredPart(geo.cyl(0.022, 0.022, 0.008, 10), null, [0, 0.338, 0]),
  ]));
  g.add(new THREE.Mesh(bodyGeo, mats.bronze), new THREE.Mesh(sealGeo, mats.cruseSeal));
  g.scale.setScalar(1.3);
  return g;
}
const PALM_LOCAL = new THREE.Vector3(0, -0.317, 0.015);

/** Compute the world-space palm center of a DetailedHumanRig forearm bone (after updateMatrixWorld). */
function getForearmPalmWorldPos(forearm: THREE.Object3D, out: THREE.Vector3): THREE.Vector3 {
  return out.copy(PALM_LOCAL).applyMatrix4(forearm.matrixWorld);
}

function buildInstancedCrowdProps(
  mats: StageMats,
  geo: GeoPool,
  pilgrims: readonly StoryActorRig[],
  includeHeldEsrog: boolean,
): {
  lulavInst: THREE.InstancedMesh;
  esrogInst: THREE.InstancedMesh | null;
  updateProps: (elapsed: number) => void;
} {
  const lulavInst = new THREE.InstancedMesh(getLulavGeo(geo), mats.propVertexColor, pilgrims.length);
  lulavInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lulavInst.frustumCulled = false;
  const esrogInst = includeHeldEsrog
    ? new THREE.InstancedMesh(getEsrogGeo(geo), mats.esrog, pilgrims.length)
    : null;
  if (esrogInst) {
    esrogInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    esrogInst.frustumCulled = false;
  }

  const lulavUp = new THREE.Vector3();
  const updateProps = (elapsed: number): void => {
    for (let i = 0; i < pilgrims.length; i++) {
      const p = pilgrims[i]!;
      const yaw = p.baseYaw;
      const t = elapsed + p.phase;
      const sway = Math.sin(t * 3.1) * 0.09;
      const nod = Math.sin(t * 3.2) * 0.08;
      // Anchor the lulav grip (y = 0.18 m along stem) directly inside the actor's left hand palm
      getForearmPalmWorldPos(p.leftForearm, _partPos);
      _partQuat.setFromEuler(_partEuler.set(0.16 + nod, yaw, sway, 'YXZ'));
      lulavUp.set(0, 1, 0).applyQuaternion(_partQuat);
      _partPos.addScaledVector(lulavUp, -0.18);
      _partMat.compose(_partPos, _partQuat, _partScale.set(1, 1, 1));
      lulavInst.setMatrixAt(i, _partMat);

      if (esrogInst) {
        // Anchor the golden esrog directly inside the actor's right hand palm
        getForearmPalmWorldPos(p.rightForearm, _partPos);
        _partQuat.setFromEuler(_partEuler.set(0.25, yaw + 0.4, -0.15, 'YXZ'));
        _partMat.compose(_partPos, _partQuat, _partScale.set(0.95, 0.95, 0.95));
        esrogInst.setMatrixAt(i, _partMat);
      }
    }
    lulavInst.instanceMatrix.needsUpdate = true;
    if (esrogInst) esrogInst.instanceMatrix.needsUpdate = true;
  };
  return { lulavInst, esrogInst, updateProps };
}

/** Half-width of Har HaBayis in amos (500 × 500): trees are forbidden inside it (Devarim 16:21). */
const HAR_HABAYIS_HALF = 250;

/**
 * Instanced Yechezkel 47:12 monthly fruit trees (50 meshes -> 2 InstancedMeshes).
 * Each spot is `[xAmos, zAmos, groundYMetres?, scale?]`; callers must keep every spot OUTSIDE Har HaBayis (Devarim 16:21).
 */
function buildInstancedSpringTrees(
  mats: StageMats,
  geo: GeoPool,
  spots: readonly (readonly [number, number, number?, number?])[],
): [THREE.InstancedMesh, THREE.InstancedMesh] {
  const foliageGeo = geo.get('merged:spring-tree-body', () => {
    const parts: THREE.BufferGeometry[] = [
      coloredPart(geo.cyl(0.14, 0.20, 2.2, 8), 0x6e4729, [0, 1.1, 0]),
    ];
    for (const [cx, cy, cz, r] of [[0, 2.6, 0, 1.05], [-0.6, 2.3, 0.3, 0.72], [0.6, 2.35, -0.25, 0.74]] as const) {
      parts.push(coloredPart(geo.sphere(r, 9, 7), 0x506e3a, [cx, cy, cz]));
    }
    const fruitGeo = geo.sphere(0.08, 6, 5);
    for (let i = 1; i < 6; i += 2) {
      const a = (i / 6) * Math.PI * 2;
      parts.push(coloredPart(fruitGeo, 0x9a262a, [Math.cos(a) * 0.85, 2.65, Math.sin(a) * 0.85]));
    }
    return mergeAndDispose(parts);
  });
  const goldFruitGeo = geo.get('merged:spring-tree-gold-fruit', () => {
    const fruitGeo = geo.sphere(0.08, 6, 5);
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i += 2) {
      const a = (i / 6) * Math.PI * 2;
      parts.push(coloredPart(fruitGeo, null, [Math.cos(a) * 0.85, 2.35, Math.sin(a) * 0.85]));
    }
    return mergeAndDispose(parts);
  });
  // Devarim 16:21 · Rambam, Avodas Kochavim 6:9: no tree may stand anywhere on Har HaBayis (x, z ∈ [-250, +250] amos).
  const outside = spots.filter(([x, z]) => Math.abs(x) > HAR_HABAYIS_HALF || Math.abs(z) > HAR_HABAYIS_HALF);
  const bodies = new THREE.InstancedMesh(foliageGeo, mats.propVertexColor, outside.length);
  const goldFruits = new THREE.InstancedMesh(goldFruitGeo, mats.gold, outside.length);
  for (let i = 0; i < outside.length; i++) {
    const [tx, tz, ty = 0, ts = 1] = outside[i]!;
    _partPos.set(tx * AMAH, ty, tz * AMAH);
    _partQuat.setFromEuler(_partEuler.set(0, tx * 0.1, 0));
    _partScale.set(ts, ts, ts);
    _partMat.compose(_partPos, _partQuat, _partScale);
    bodies.setMatrixAt(i, _partMat);
    goldFruits.setMatrixAt(i, _partMat);
  }
  bodies.instanceMatrix.needsUpdate = true;
  goldFruits.instanceMatrix.needsUpdate = true;
  bodies.computeBoundingSphere();
  goldFruits.computeBoundingSphere();
  return [bodies, goldFruits];
}

/** Local (metre) position of the breach in the western wall of the ruined Devir, where the Makkos 24b fox emerges. */
const RUIN_BREACH_X = -6.2;

/**
 * Post-Churban Kodesh HaKodashim ruins (Makkos 24b, Michah 3:12: "the Mount of the House like the heights of a forest"),
 * merged into one vertex-coloured mesh. Local origin = the Even HaShtiyah crest; units are metres, +X east, +Z south.
 * Only low, dry, tan thorn scrub grows here: this is a ruin, not a planted grove.
 */
function buildChurbanRuins(mats: StageMats, geo: GeoPool): THREE.Group {
  const merged = geo.get('merged:churban-ruins', () => {
    const ASHLAR = 0xd2c2a2;
    const ASHLAR_LIGHT = 0xe2d5b9;
    const JOINT = 0x9c8c72;
    const CHAR = 0x4a392b;
    const parts: THREE.BufferGeometry[] = [
      coloredPart(geo.box(340, 1.2, 340), 0xa38f6c, [40, -0.62, 0]),
    ];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3(1, 1, 1);
    const placed = (g: THREE.BufferGeometry, pos: readonly [number, number, number], rot: readonly [number, number, number]) => {
      m.compose(p.set(...pos), q.setFromEuler(e.set(...rot)), sc);
      g.applyMatrix4(m);
      parts.push(g);
    };
    // A weathered Herodian ashlar: body, bossed face, drafted margin lines. Local box centred on (0,0,0).
    const ashlar = (pos: readonly [number, number, number], rot: readonly [number, number, number], w: number, h: number, d: number, hex = ASHLAR) => {
      placed(coloredPart(geo.box(w, h, d), hex), pos, rot);
      const bossLocal = (lx: number, ly: number, lz: number, sw: number, sh: number, sd: number, c: number) => {
        const g = coloredPart(geo.box(sw, sh, sd), c, [lx, ly, lz]);
        placed(g, pos, rot);
      };
      bossLocal(0, 0, d / 2 + 0.012, w * 0.72, h * 0.64, 0.05, ASHLAR_LIGHT);
      bossLocal(0, 0, -d / 2 - 0.012, w * 0.72, h * 0.64, 0.05, ASHLAR_LIGHT);
      bossLocal(0, h / 2 + 0.012, 0, w * 0.7, 0.05, d * 0.7, ASHLAR_LIGHT);
    };
    // Broken wall stub with course joints and a ragged top.
    const stub = (cx: number, cz: number, w: number, d: number, h: number, ry = 0) => {
      placed(coloredPart(geo.box(w, h, d), ASHLAR), [cx, h / 2, cz], [0, ry, 0]);
      for (let k = 1; k * 0.6 < h - 0.1; k++) {
        placed(coloredPart(geo.box(w + 0.03, 0.035, d + 0.03), JOINT), [cx, k * 0.6, cz], [0, ry, 0]);
      }
      placed(coloredPart(geo.box(w * 0.55, 0.28, d * 0.8), ASHLAR_LIGHT), [cx + w * 0.12, h + 0.1, cz], [0.06, ry + 0.2, -0.1]);
    };

    // Rubble skirt and mounds across the mount
    for (const [mx, mz, r, h] of [[-18, -14, 9, 1.1], [22, -16, 11, 1.3], [16, 18, 10, 0.9], [-24, 15, 8, 1.0], [38, 4, 12, 1.2]] as const) {
      parts.push(coloredPart(geo.cyl(r * 0.45, r, h, 9), 0xa38f6c, [mx, h * 0.45, mz]));
    }
    parts.push(coloredPart(geo.cyl(3.6, 5.4, 0.5, 11), 0xa89878, [0, 0.24, 0], undefined, [1.25, 1, 1.0]));
    // Exposed pale Even HaShtiyah bedrock crest at the centre of the ruined Devir
    parts.push(
      coloredPart(geo.sphere(1.75, 12, 8), 0xf2ead6, [0, 0.40, 0.1], undefined, [1.25, 0.30, 1.0]),
      coloredPart(geo.sphere(0.95, 9, 6), 0xdcd2ba, [-1.0, 0.44, -0.8], undefined, [1.1, 0.36, 0.9]),
      coloredPart(geo.sphere(0.72, 9, 6), 0xefe7d3, [1.1, 0.50, 0.7], undefined, [1.15, 0.38, 0.9]),
      coloredPart(geo.box(0.05, 0.03, 2.2), 0x9d927c, [0.1, 0.54, 0.1], [0, 0.35, 0]),
    );
    // Western wall of the Devir footprint with a shadowed breach (the fox's den)
    stub(-5.2, -2.3, 0.95, 2.6, 2.35, 0.03);
    stub(-5.2, 2.3, 0.95, 2.6, 1.55, -0.04);
    parts.push(coloredPart(geo.box(0.6, 2.0, 2.2), 0x120d09, [RUIN_BREACH_X + 0.1, 1.0, 0]));
    placed(coloredPart(geo.box(0.9, 0.36, 2.05), ASHLAR), [-5.15, 2.2, 0.05], [0, 0.05, 0.05]);
    // North and south wall stubs, east corner posts
    stub(-1.4, -5.2, 4.0, 0.95, 1.65);
    stub(3.4, -5.2, 2.0, 0.95, 0.85);
    stub(-2.0, 5.2, 3.0, 0.95, 1.35);
    stub(3.4, 5.2, 1.6, 0.95, 0.8);
    stub(5.4, -4.9, 1.0, 1.0, 1.2);
    stub(5.5, 4.9, 0.95, 0.95, 0.7);
    // Fallen bossed ashlars scattered clear of the fox's trail
    const blocks: readonly [number, number, number, number, number, number, number, number, number][] = [
      [-4.2, 0.40, 2.5, 2.2, 0.8, 1.05, 0.2, 0.05, 0.1],
      [-3.0, 0.38, 3.5, 1.9, 0.76, 1.0, -0.4, 0.0, -0.06],
      [-1.2, 0.80, 3.9, 1.6, 0.7, 0.95, 0.5, 0.06, 0.04],
      [0.9, 0.34, 3.3, 1.8, 0.68, 1.0, -0.3, 0.0, 0.0],
      [2.6, 0.30, 2.6, 1.5, 0.6, 0.9, 0.7, -0.05, 0.05],
      [-4.4, 0.34, -3.6, 2.0, 0.68, 1.0, 0.4, 0.0, 0.08],
      [-6.8, 0.32, -0.6, 1.7, 0.64, 0.9, 1.2, 0.0, -0.05],
      [4.6, 0.28, 2.0, 1.5, 0.56, 0.9, -0.6, 0.04, 0.0],
      [6.8, 0.30, -1.4, 1.6, 0.6, 0.9, 0.3, 0.0, 0.1],
      [-2.7, 0.30, 0.55, 1.4, 0.6, 0.85, 0.15, 0.0, 0.05],
    ];
    for (const [bx, by, bz, w, h, d, ry, rx, rz] of blocks) ashlar([bx, by, bz], [rx, ry, rz], w, h, d);
    // Split fluted column drums (one whole, one split lengthwise, one standing stump)
    const flutes = (cx: number, cy: number, cz: number, ry: number, rx: number, len: number, rad: number, arc: number) => {
      const n = Math.round(14 * (arc / (Math.PI * 2)));
      for (let i = 0; i < n; i++) {
        const a = (i / Math.max(1, n - 1)) * arc + 0.1;
        const g = coloredPart(geo.box(0.05, len * 0.95, 0.05), JOINT, [Math.cos(a) * rad, 0, Math.sin(a) * rad], [0, -a, 0]);
        placed(g, [cx, cy, cz], [rx, ry, 0]);
      }
    };
    const drumFull = geo.cyl(0.55, 0.58, 1.65, 14);
    placed(coloredPart(drumFull, ASHLAR_LIGHT), [5.2, 0.58, 3.0], [Math.PI / 2, 0.4, 0]);
    flutes(5.2, 0.58, 3.0, 0.4, Math.PI / 2, 1.65, 0.57, Math.PI * 2);
    const drumHalf = geo.get('half-drum', () => new THREE.CylinderGeometry(0.56, 0.58, 1.65, 14, 1, false, 0, Math.PI));
    placed(coloredPart(drumHalf, ASHLAR_LIGHT), [-3.9, 0.56, 5.6], [Math.PI / 2, -0.7, 0]);
    flutes(-3.9, 0.56, 5.6, -0.7, Math.PI / 2, 1.65, 0.57, Math.PI);
    placed(coloredPart(drumFull, ASHLAR_LIGHT), [8.4, 0.58, 4.4], [Math.PI / 2 + 0.05, 1.1, 0.06]);
    placed(coloredPart(geo.cyl(0.58, 0.64, 1.1, 14), ASHLAR_LIGHT), [-6.9, 0.55, 4.6], [0, 0, 0.04]);
    flutes(-6.9, 0.55, 4.6, 0, 0, 1.1, 0.62, Math.PI * 2);
    // Charred fallen cedar beams (Lebanon cedar of the Heichal ceiling)
    for (const [tx, ty, tz, ry, rz, len] of [
      [2.1, 0.32, 3.9, 0.75, 0.05, 3.4], [-6.0, 0.30, -3.9, -0.5, -0.04, 3.0], [6.6, 0.26, 0.9, 0.25, 0.03, 2.6], [-1.0, 0.64, -4.0, 0.15, 0.1, 2.4],
    ] as const) {
      placed(coloredPart(geo.box(len, 0.24, 0.28), CHAR), [tx, ty, tz], [0.04, ry, rz]);
      placed(coloredPart(geo.box(len * 0.22, 0.26, 0.30), 0x62493a), [tx + Math.cos(ry) * len * 0.36, ty, tz - Math.sin(ry) * len * 0.36], [0.04, ry, rz]);
    }
    // Dry wild mountain thorn-scrub among the stones: tan/brown spikes only, no trunks or green canopy
    const dry = [0x8b7345, 0x6e5b36, 0x9a8450, 0x5e4d2d] as const;
    const tufts: readonly (readonly [number, number, number])[] = [
      [-7.6, -3.8, 0.8], [-7.0, 4.0, 0.7], [-2.6, 6.4, 0.6], [1.6, 6.5, 0.7], [6.4, 4.8, 0.55], [7.6, -2.8, 0.6], [5.8, -6.2, 0.75],
      [-4.6, -6.7, 0.7], [-9.6, 1.6, 0.75], [-1.0, -7.4, 0.65], [3.2, -7.6, 0.6], [-8.8, -7.0, 0.8], [0.9, 0.9, 0.4], [-3.6, -3.4, 0.45], [2.0, 1.8, 0.35],
    ];
    const spike = [
      { g: geo.cone(0.028, 0.52, 4), h: 0.52 },
      { g: geo.cone(0.028, 0.74, 4), h: 0.74 },
      { g: geo.cone(0.03, 0.92, 4), h: 0.92 },
    ] as const;
    tufts.forEach(([tx, tz, r], ti) => {
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2 + ti * 1.7;
        const tilt = 0.55 + ((k * 7 + ti * 3) % 5) * 0.12;
        const { g, h: hgt } = spike[(k + ti) % 3]!;
        placed(
          coloredPart(g, dry[(k + ti) % 4]!),
          [tx + Math.cos(a) * r * 0.25, hgt * 0.45 + 0.02, tz + Math.sin(a) * r * 0.25],
          [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt],
        );
      }
      placed(coloredPart(geo.sphere(0.22 * r + 0.12, 6, 4), 0x7a6740, [tx, 0.08, tz], undefined, [1.3, 0.35, 1.3]), [0, 0, 0], [0, 0, 0]);
    });
    return mergeAndDispose(parts);
  });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merged, mats.ruinsStone));
  return g;
}

// ---------------------------------------------------------------------------
// Story Stage Controller
// ---------------------------------------------------------------------------

const WALK_GROUND_SAMPLES = 32;
/** Point and heading at fraction `u` (0..1) of the polyline `xz` whose running lengths are `cum`. */
function pointAlongRoute(
  xz: readonly (readonly [number, number])[], cum: readonly number[], u: number,
): [number, number, number] {
  const total = cum[cum.length - 1]!;
  const d = THREE.MathUtils.clamp(u, 0, 1) * total;
  let i = 1;
  while (i < xz.length - 1 && cum[i]! < d) i++;
  const [x0, z0] = xz[i - 1]!;
  const [x1, z1] = xz[i]!;
  const seg = cum[i]! - cum[i - 1]!;
  const f = seg > 1e-9 ? (d - cum[i - 1]!) / seg : 1;
  return [x0 + (x1 - x0) * f, z0 + (z1 - z0) * f, Math.atan2(x1 - x0, z1 - z0)];
}
/** Linear read of evenly spaced ground heights at path fraction `u` (0..1). */
function sampleHeights(heights: readonly number[], u: number): number {
  const f = THREE.MathUtils.clamp(u, 0, 1) * (heights.length - 1);
  const i = Math.min(heights.length - 2, Math.floor(f));
  return THREE.MathUtils.lerp(heights[i]!, heights[i + 1]!, f - i);
}

export function createStoryStage(): StoryStageController {
  const mats = createStageMats();
  const geo = new GeoPool();
  const humanBank = getSharedHumanAssetBank();
  const group = new THREE.Group();
  group.name = 'Tanach & Gemara Story Cast';

  let currentScene: string | null = null;
  let actors: StoryActorRig[] = [];
  let labels: LabelAnchor[] = [];
  let fxUpdate: ((elapsed: number, sceneElapsed: number) => void) | null = null;
  const sceneInstanced: THREE.InstancedMesh[] = [];
  const sceneSkeletons: THREE.Skeleton[] = [];
  // Walking staffs (Zechariah 8:4) and ceremonial spears (II Melachim 11:10) stay world-vertical and planted while the holder's hand moves.
  const staffed: { rig: StoryActorRig; staff: THREE.Group; footOffset?: number; minLift?: number }[] = [];
  const _qHand = new THREE.Quaternion();
  const _pHand = new THREE.Vector3();
  const _vOff = new THREE.Vector3();
  const updateStaffs = (): void => {
    for (const { rig, staff, footOffset = 0.575, minLift = -0.3 } of staffed) {
      rig.handHold.getWorldQuaternion(_qHand);
      rig.handHold.getWorldPosition(_pHand);
      staff.quaternion.copy(_qHand).invert();
      const lift = THREE.MathUtils.clamp(rig.root.position.y + footOffset - _pHand.y, minLift, 0.5);
      staff.position.copy(_vOff.set(0, lift, 0).applyQuaternion(staff.quaternion));
    }
  };

  const projVec = new THREE.Vector3();
  const projected: StoryLabelProjection[] = [];

  // Every scene may register several disposers (restored exhibits, extra resources, listeners).
  // They are kept in an array so a later registration can never overwrite and leak an earlier one.
  const cleanups: (() => void)[] = [];
  const addCleanup = (fn: () => void): void => { cleanups.push(fn); };
  const clear = (): void => {
    // Run in reverse registration order; one failing disposer must not leak the rest.
    while (cleanups.length) {
      const fn = cleanups.pop()!;
      try { fn(); } catch (err) { console.error('[storyStage] cleanup failed', err); }
    }
    for (const sk of sceneSkeletons) sk.dispose();
    sceneSkeletons.length = 0;
    for (const a of actors) a.skeleton?.dispose();
    for (const im of sceneInstanced) im.dispose();
    sceneInstanced.length = 0;
    staffed.length = 0;
    while (group.children.length) group.remove(group.children[0]!);
    actors = [];
    labels = [];
    projected.length = 0;
    fxUpdate = null;
    currentScene = null;
  };

  const setScene = (
    sceneId: string | null,
    standAt: (xAmos: number, zAmos: number, preferredY?: number) => Vec3,
  ): void => {
    clear();
    if (!sceneId) return;
    currentScene = sceneId;

    const place = (
      role: ActorRole,
      xA: number,
      zA: number,
      lookX: number,
      lookZ: number,
      action: ActorAction,
      opts: {
        label?: BilingualText;
        labelId?: string;
        labelYOffsetM?: number;
        walkTo?: readonly [number, number];
        /** Corner points (amos x,z) between the start and `walkTo`, so a walker passes gates and avoids walls. */
        via?: readonly (readonly [number, number])[];
        walkDur?: number;
        phase?: number;
        fixedY?: number;
        /** Override the role's default elder look (grey beard / hair). */
        elder?: boolean;
        /** Override the role's default detailed dress (e.g., Shiloh olive/linen tunic vs Bayis Rishon crimson). */
        dress?: DetailedDress;
      } = {},
    ): StoryActorRig => {
      const rig = buildStoryActor(humanBank, role, action, opts.phase ?? actors.length * 0.9, opts.elder, opts.dress);
      const p0: Vec3 = opts.fixedY !== undefined ? [xA, opts.fixedY, zA] : standAt(xA, zA);
      rig.root.position.set(p0[0] * AMAH, p0[1] * AMAH, p0[2] * AMAH);
      rig.baseYaw = Math.atan2(lookX - xA, lookZ - zA);
      rig.root.rotation.y = rig.baseYaw;
      if (opts.walkTo) {
        const p1: Vec3 = opts.fixedY !== undefined
          ? [opts.walkTo[0], opts.fixedY, opts.walkTo[1]]
          : standAt(opts.walkTo[0], opts.walkTo[1]);
        // With no fixed height the walker follows the real ground along the whole path, not a straight
        // line between the two end heights (which floats or buries him over slopes and steps).
        const xz: (readonly [number, number])[] = [[xA, zA], ...(opts.via ?? []), [opts.walkTo[0], opts.walkTo[1]]];
        const cum: number[] = [0];
        for (let i = 1; i < xz.length; i++) cum.push(cum[i - 1]! + Math.hypot(xz[i]![0] - xz[i - 1]![0], xz[i]![1] - xz[i - 1]![1]));
        const route = opts.via?.length ? { xz, cum } : undefined;
        let heights: number[] | undefined;
        if (opts.fixedY === undefined) {
          heights = [];
          for (let i = 0; i <= WALK_GROUND_SAMPLES; i++) {
            const [sx, sz] = pointAlongRoute(xz, cum, i / WALK_GROUND_SAMPLES);
            heights.push(standAt(sx, sz)[1]);
          }
        }
        rig.walkPath = { from: p0, to: p1, dur: opts.walkDur ?? 10, heights, route };
        rig.baseYaw = Math.atan2(xz[1]![0] - xA, xz[1]![1] - zA);
        rig.root.rotation.y = rig.baseYaw;
      }
      group.add(rig.root);
      actors.push(rig);
      if (opts.label) {
        labels.push({
          id: opts.labelId ?? `lbl-${labels.length}`,
          text: opts.label,
          target: rig.root,
          yOffsetM: opts.labelYOffsetM ?? (role.startsWith('child_') ? 1.35 : 2.05),
        });
      }
      return rig;
    };

    const putObj = (obj: THREE.Object3D, xA: number, zA: number, yaw = 0, fixedY?: number): Vec3 => {
      const p: Vec3 = fixedY !== undefined ? [xA, fixedY, zA] : standAt(xA, zA);
      obj.position.set(p[0] * AMAH, p[1] * AMAH, p[2] * AMAH);
      obj.rotation.y = yaw;
      group.add(obj);
      return p;
    };

    // King Shlomo's bronze platform: five amos long, five wide and three high (Divrei HaYamim II 6:13).
    // Crafted with a two-tier stepped base plinth, corner pilasters, framed recessed relief panels with
    // raised bosses on all four sides, molded cornice crown, and three east-facing access steps.
    const placeKingDais = (xA: number): number => {
      const floorY = 0.06;
      const w = 5 * AMAH; // 2.40 m
      const h = 3 * AMAH; // 1.44 m
      const daisGroup = new THREE.Group();
      const bodyGeo = geo.get('merged:shlomo-dais-bronze', () => {
        const parts: THREE.BufferGeometry[] = [
          // Two-tier stepped base plinth
          coloredPart(geo.box(w + 0.30, 0.14, w + 0.30), null, [0, 0.07, 0]),
          coloredPart(geo.box(w + 0.16, 0.12, w + 0.16), null, [0, 0.20, 0]),
          // Recessed central core shaft
          coloredPart(geo.box(w - 0.10, h - 0.42, w - 0.10), null, [0, 0.26 + (h - 0.42) / 2, 0]),
          // Upper molded cornice flare & flat top platform flush at y = h
          coloredPart(geo.box(w + 0.12, 0.09, w + 0.12), null, [0, h - 0.115, 0]),
          coloredPart(geo.box(w + 0.24, 0.07, w + 0.24), null, [0, h - 0.035, 0]),
        ];
        // Four corner pilasters
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            parts.push(coloredPart(geo.box(0.24, h - 0.40, 0.24), null, [sx * (w / 2 - 0.06), 0.26 + (h - 0.40) / 2, sz * (w / 2 - 0.06)]));
          }
        }
        // Framed recessed bronze relief panels on all four sides (vertical stiles + top/bottom rails)
        const midY = 0.26 + (h - 0.42) / 2;
        const pH = h - 0.62;
        for (const s of [-1, 1]) {
          for (const off of [-0.74, 0, 0.74]) {
            // East / West stiles
            parts.push(coloredPart(geo.box(0.055, pH, 0.09), null, [s * (w / 2 - 0.03), midY, off]));
            // North / South stiles
            parts.push(coloredPart(geo.box(0.09, pH, 0.055), null, [off, midY, s * (w / 2 - 0.03)]));
          }
          for (const yf of [midY - pH / 2 + 0.04, midY + pH / 2 - 0.04]) {
            parts.push(
              coloredPart(geo.box(0.055, 0.08, 1.56), null, [s * (w / 2 - 0.03), yf, 0]),
              coloredPart(geo.box(1.56, 0.08, 0.055), null, [0, yf, s * (w / 2 - 0.03)]),
            );
          }
        }
        // Three broad bronze access steps on the east (+X) side where the king ascends from the court
        const stepW = 1.24;
        for (let i = 0; i < 3; i++) {
          const sh = (h - 0.30) * ((3 - i) / 3);
          const sd = 0.34;
          const sx = w / 2 + 0.06 + sd * (i + 0.5);
          parts.push(coloredPart(geo.box(sd + 0.03, sh, stepW), null, [sx, sh / 2, 0]));
        }
        return mergeAndDispose(parts);
      });
      const trimGeo = geo.get('merged:shlomo-dais-trim', () => {
        const parts: THREE.BufferGeometry[] = [
          // Cornice accent fillet just beneath the crown lip
          coloredPart(geo.box(w + 0.28, 0.028, w + 0.28), null, [0, h - 0.075, 0]),
          // Plinth neck fillet
          coloredPart(geo.box(w + 0.20, 0.024, w + 0.20), null, [0, 0.268, 0]),
        ];
        // Subtle raised bronze-gold boss medallions centered inside each side panel bay
        const midY = 0.26 + (h - 0.42) / 2;
        for (const s of [-1, 1]) {
          for (const off of [-0.37, 0.37]) {
            parts.push(
              coloredPart(geo.cyl(0.09, 0.11, 0.045, 10), null, [s * (w / 2 - 0.015), midY, off], [0, 0, Math.PI / 2]),
              coloredPart(geo.cyl(0.09, 0.11, 0.045, 10), null, [off, midY, s * (w / 2 - 0.015)], [Math.PI / 2, 0, 0]),
            );
          }
        }
        return mergeAndDispose(parts);
      });
      daisGroup.add(new THREE.Mesh(bodyGeo, mats.bronze), new THREE.Mesh(trimGeo, mats.satinGold));
      putObj(daisGroup, xA, 0, 0, floorY);
      return floorY + 3;
    };

    // The fixed exhibits belong to the era. Restore only those visible on entry, even on an early exit.
    // Tag matched exhibits with userData.storyHidden so era builders (e.g. applyShittah) keep them hidden.
    const replaceExhibits = (era: string, ...names: string[]) => {
      const matched = group.parent?.getObjectByName(era)?.children.filter(o => names.includes(o.name)) ?? [];
      const hidden = matched.filter(o => o.visible);
      for (const o of hidden) o.visible = false;
      for (const o of matched) o.userData.storyHidden = true;
      addCleanup(() => {
        for (const o of matched) delete o.userData.storyHidden;
        for (const o of hidden) o.visible = true;
      });
    };

    const onFrame = (update: NonNullable<typeof fxUpdate>) => { fxUpdate = update; };
    if (setupEarlyExtraScene(sceneId, {
      stageGroup: group, mats, spawnActor: place, addProp: putObj,
      buildStoryOx: (options?: StoryOxOptions) => buildStoryOx(mats, geo, options),
      buildStoryAron: () => buildStoryAron(mats, geo),
      addFx: onFrame,
      trackDisposable(resource) { addCleanup(() => resource.dispose()); },
    })) return;
    if (setupLaterExtraScene(sceneId, {
      place, putObj, onFrame,
      onDispose(dispose) { addCleanup(dispose); },
      replaceFixed: replaceExhibits,
      hideByName(name: string) {
        const target = group.parent?.getObjectByName(name);
        if (!target || target.userData.storyHidden) return;
        const wasVisible = target.visible;
        target.userData.storyHidden = true;
        target.visible = false;
        addCleanup(() => {
          delete target.userData.storyHidden;
          target.visible = wasVisible;
        });
      },
    })) return;

    // =========================================================================
    // STORY 1: CHANAH'S SILENT PRAYER AT SHILOH
    // =========================================================================
    if (sceneId === 'chanah_approach') {
      // Quiet doorway ambient Kohanim so Elkanah & Chanah's ascent stays uncluttered.
      replaceExhibits('Mishkan Shiloh', 'blessing--1', 'blessing-1', 'usher--1', 'usher-1');
      // The Shiloh east wall and its gateposts close x -39.8..-36.7 at |z| 4.8..8.2, so the whole party goes through the
      // gate opening in separate lanes (|z| <= 3.5 from x = -35 to -41) and fans out only inside the court.
      place('woman_shiloh', -26, 6, -75, 0, 'walk', {
        label: { en: 'Chanah', he: 'חנה' },
        via: [[-34, 2.2], [-41.5, 2.2]],
        walkTo: [-46, 2.2],
        walkDur: 10,
      });
      place('pilgrim_biblical', -24, 9, -75, 0, 'walk', {
        label: { en: 'Elkanah', he: 'אלקנה' },
        via: [[-34, 3.3], [-41.5, 3.3]],
        walkTo: [-44.5, 6],
        walkDur: 10,
        dress: 'civilian_shiloh',
      });
      place('pilgrim_biblical', -19, 12, -75, 0, 'walk', { via: [[-34, 0.8], [-41.5, 0.8]], walkTo: [-44.5, 9], walkDur: 10, dress: 'civilian_shiloh' });
      place('woman_shiloh', -21, 14, -75, 0, 'walk', { via: [[-34, -0.8], [-41.5, -0.8]], walkTo: [-44.5, 12], walkDur: 10 });
      place('kohen_white', -54, -4.4, -30, 0, 'idle');
      return;
    }

    if (sceneId === 'chanah_doorpost') {
      // Quiet the pair performing Birkas Kohanim beside Chanah so her silent Amidah stays reverent & focused.
      replaceExhibits('Mishkan Shiloh', 'blessing--1', 'blessing-1');
      // Eli HaKohen seated directly on Shiloh's carved doorpost throne (Shmuel I 1:9)
      place('elder_kohen_gadol', -95.42, 5.15, -89.0, 5.15, 'seated_watch', {
        label: { en: 'Eli HaKohen', he: 'עלי הכהן' },
        fixedY: 0.34,
      });
      // Chanah standing before the Heichal swaying in silent Amidah!
      place('woman_shiloh', -89.5, 1.2, -104, 0, 'daven', {
        label: { en: 'Chanah (Silent Amidah)', he: 'חנה בתפילת לחש' },
        fixedY: 0.04,
      });
      return;
    }

    if (sceneId === 'chanah_blessing') {
      // Suppress the ambient Shiloh Birkas Kohanim pair so this private blessing stays focused.
      replaceExhibits('Mishkan Shiloh', 'blessing--1', 'blessing-1');
      // Eli rises from his throne and lifts both hands in blessing, angled slightly for clean hand-to-veil separation.
      place('elder_kohen_gadol', -93.9, 2.5, -89.2, 1.8, 'bless', {
        label: { en: 'Eli HaKohen', he: 'עלי הכהן' },
        fixedY: 0.04,
      });
      place('woman_shiloh', -89.2, 1.8, -93.9, 2.5, 'speak_joy', {
        label: { en: 'Chanah', he: 'חנה' },
        fixedY: 0.04,
      });
      return;
    }

    if (sceneId === 'chanah_shmuel') {
      // Quiet the ambient Shiloh Birkas Kohanim pair during Shmuel's dedication as well.
      replaceExhibits('Mishkan Shiloh', 'blessing--1', 'blessing-1');
      // Chanah & Elkanah dedicate young Shmuel HaNavi to Eli HaKohen!
      // Break collinear sightline laterally so Eli, young Shmuel, and Chanah separate cleanly.
      place('elder_kohen_gadol', -94.5, 0.2, -89.0, 1.4, 'bless', {
        label: { en: 'Eli HaKohen', he: 'עלי הכהן' },
        fixedY: 0.04,
      });
      place('child_shmuel', -91.8, 1.0, -94.5, 0.2, 'idle', {
        label: { en: 'Young Shmuel HaNavi', he: 'שמואל הנער' },
        fixedY: 0.04,
      });
      place('woman_shiloh', -89.8, 4.4, -94.5, 0.2, 'speak_joy', {
        label: { en: 'Chanah', he: 'חנה' },
        fixedY: 0.04,
      });
      place('pilgrim_biblical', -88.4, -0.8, -94.5, 0.2, 'idle', {
        label: { en: 'Elkanah', he: 'אלקנה' },
        fixedY: 0.04,
        dress: 'civilian_shiloh',
      });
      // Offering bulls nearby in courtyard
      putObj(buildStoryOx(mats, geo), -77, -6, 0.4, 0.04);
      putObj(buildStoryOx(mats, geo), -74, -10, 0.8, 0.04);
      return;
    }

    // =========================================================================
    // STORY 2: KING SHLOMO'S DEDICATION OF THE FIRST TEMPLE
    // =========================================================================
    if (sceneId === 'shlomo_assemble') {
      // King Shlomo on his royal bronze platform inside the First Temple Court (Divrei HaYamim II 6:13).
      const kingY = placeKingDais(11);
      place('king_shlomo', 11, 0, -40, 0, 'speak_joy', {
        label: { en: 'King Shlomo', he: 'שלמה המלך' },
        fixedY: kingY,
      });
      // Elders of Israel & Levitical musicians inside the court facing Shlomo & the Altar. The elders stand on the
      // open flat court (their heights come from the real ground), clear of the stepped solids (tops 0.6–1.5) near x 17–20.
      for (const [ex, ez] of [[16, -11], [18, -7], [17, -3.5], [19.5, 0.5], [17, 4], [16, 12]] as const) {
        place('pilgrim_biblical', ex, ez, 11, 0, 'cheer');
      }
      for (let i = 0; i < 4; i++) {
        const lev = place('levi_choir', 6, -11 + i * 7.2, -40, 0, i % 2 === 0 ? 'play_harp' : 'blow_trumpet', { fixedY: 0.06 });
        if (i % 2 === 0) lev.handHold.add(buildHarpProp(mats, geo));
        else lev.head.add(buildLipTrumpetProp(mats, geo));
      }
      return;
    }

    if (sceneId === 'shlomo_aron') {
      // 4 Kohanim carrying the golden Aron HaBris into the First Temple Heichal toward the Devir!
      replaceExhibits('Bayis Rishon', 'copy: Aron HaBris', 'copy: Aron poles', 'copy: Luchos and Sefer Torah', 'bread');
      const aronGroup = new THREE.Group();
      aronGroup.add(buildStoryAron(mats, geo));
      // 4 carrying Kohanim offset laterally so the golden Badim poles rest along their inner shoulders rather than piercing torso centers
      const carrierSpots = [-1, 1].flatMap(side => [-1.48, 1.48].map(z => [side * (storyPoleX + 0.24), z] as const));
      const carriers: StoryActorRig[] = [];
      for (const [cx, cz] of carrierSpots) {
        const k = buildStoryActor(humanBank, 'kohen_white', 'walk', cx * 2);
        k.root.position.set(cx, 0, cz);
        k.root.rotation.y = Math.PI; // facing -Z local -> -X world when aronGroup rotated +PI/2
        aronGroup.add(k.root);
        if (k.skeleton) sceneSkeletons.push(k.skeleton);
        carriers.push(k);
      }
      // Rotate so local -Z points toward -X (west, into Kodesh HaKodashim)
      aronGroup.rotation.y = Math.PI / 2;
      // Start with both pole ends west of the incense altar and pass through the open Devir doorway.
      const startX = (ERA_LAYOUT.bayis_rishon.incenseX - 5) * AMAH;
      // The leading bearers (1.48 m ahead of the Aron's centre) stop at x = -112.4 amos, east of the Paroches at -113.3,
      // instead of walking through the curtain.
      const endX = -112.4 * AMAH + 1.48;
      aronGroup.position.set(startX, 0.08 * AMAH, 0);
      group.add(aronGroup);
      labels.push({
        id: 'aron-procession',
        text: { en: 'Kohanim Carrying the Aron HaBris', he: 'הכהנים נושאים את ארון הברית' },
        target: aronGroup,
        yOffsetM: 2.4,
      });

      // Radiant Cloud of Glory (Anan HaKavod) softly filling the Heichal — 1 InstancedMesh instead of 8 draws!
      const puffSpecs = Array.from({ length: 8 }, (_, i) => ({
        x: (-92 - i * 3.5) * AMAH,
        y: (4 + (i % 3) * 2.2) * AMAH,
        z: ((i % 2 ? 1 : -1) * 3.2) * AMAH,
        baseR: 1.8 + (i % 3) * 0.7,
      }));
      const cloudInst = new THREE.InstancedMesh(geo.sphere(1, 20, 14), mats.softCloudGlow, puffSpecs.length);
      cloudInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(cloudInst);
      sceneInstanced.push(cloudInst);

      fxUpdate = (elapsed, sceneElapsed) => {
        const u = Math.min(1, sceneElapsed / 10.5);
        aronGroup.position.x = THREE.MathUtils.lerp(startX, endX, u);
        const swing = u < 1 ? Math.sin(elapsed * 5.2) * 0.35 : 0;
        for (const c of carriers) {
          c.leftLeg.rotation.x = swing;
          c.rightLeg.rotation.x = -swing;
          c.leftArm.rotation.x = -0.7;
          c.rightArm.rotation.x = -0.7;
        }
        _partQuat.identity();
        for (let i = 0; i < puffSpecs.length; i++) {
          const p = puffSpecs[i]!;
          const s = p.baseR * (0.85 + 0.35 * Math.sin(elapsed * 0.9 + i * 0.8));
          _partMat.compose(_partPos.set(p.x, p.y, p.z), _partQuat, _partScale.set(s, s, s));
          cloudInst.setMatrixAt(i, _partMat);
        }
        cloudInst.instanceMatrix.needsUpdate = true;
      };
      return;
    }

    if (sceneId === 'shlomo_prayer') {
      // Suppress static altar-top & ramp Kohanim so none stand inside the Bronze Altar fire.
      replaceExhibits('Bayis Rishon', 'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2');
      const kingY = placeKingDais(8);
      // King Shlomo spreading his palms heavenward before the Bronze Altar & Molten Sea!
      place('king_shlomo', 8, 0, -40, 0, 'pray_arms_up', {
        label: { en: 'King Shlomo’s Prayer', he: 'תפילת שלמה המלך' },
        fixedY: kingY,
      });
      // The pilgrims stand on the flat court, clear of the stepped solids (tops 1.4–1.5) near x 18–20.
      for (const [ex, ez] of [[24, -13], [22.8, -8.4], [20, -2.8], [24, 2.8], [20, 6], [24, 12]] as const) {
        place('pilgrim_biblical', ex, ez, -40, 0, 'daven');
      }
      // Stand east of the 28-amah altar (x -27..+1), not against its eastern face.
      place('kohen_white', 3.4, 12, -40, 0, 'idle', { fixedY: 0.06 });
      place('kohen_white', 3.4, -12, -40, 0, 'idle', { fixedY: 0.06 });
      return;
    }

    if (sceneId === 'shlomo_fire') {
      // Suppress static altar-top & ramp Kohanim during the heavenly fire climax (Divrei HaYamim II 7:2–3).
      replaceExhibits('Bayis Rishon', 'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2');
      // Soft tapered translucent heavenly fire pillar grounded directly onto the Bronze Altar (-13, 0)!
      const fireColumn = new THREE.Group();
      const buildPillarLayer = (key: string, rBot: number, rTop: number, h: number, cBot: number, cMid: number, cTop: number) =>
        geo.get(key, () => {
          const g = new THREE.CylinderGeometry(rTop, rBot, h, 24, 16, true).translate(0, h / 2, 0);
          const pos = g.getAttribute('position');
          const colors = new Float32Array(pos.count * 3);
          const bot = new THREE.Color(cBot);
          const mid = new THREE.Color(cMid);
          const top = new THREE.Color(cTop);
          const black = new THREE.Color(0x000000);
          const tmp = new THREE.Color();
          for (let i = 0; i < pos.count; i++) {
            const f = THREE.MathUtils.clamp(pos.getY(i) / h, 0, 1);
            if (f < 0.14) tmp.copy(black).lerp(bot, THREE.MathUtils.smoothstep(f, 0, 0.14));
            else if (f < 0.44) tmp.copy(bot).lerp(mid, THREE.MathUtils.smoothstep(f, 0.14, 0.44));
            else if (f < 0.72) tmp.copy(mid).lerp(top, THREE.MathUtils.smoothstep(f, 0.44, 0.72));
            else tmp.copy(top).lerp(black, THREE.MathUtils.smoothstep(f, 0.72, 1.0));
            colors[i * 3] = tmp.r;
            colors[i * 3 + 1] = tmp.g;
            colors[i * 3 + 2] = tmp.b;
          }
          g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
          return g;
        });
      const outerBeam = new THREE.Mesh(buildPillarLayer('shlomo-fire-outer', 3.4, 1.35, 38, 0x8a2c04, 0xff7014, 0x260800), mats.flamePillar);
      const midBeam = new THREE.Mesh(buildPillarLayer('shlomo-fire-mid', 2.05, 0.78, 36, 0xff8a1e, 0xffc24d, 0x4a1600), mats.flamePillar);
      const innerBeam = new THREE.Mesh(buildPillarLayer('shlomo-fire-inner', 1.0, 0.36, 33, 0xffe49c, 0xfff3c8, 0x803806), mats.flamePillar);
      const baseGlow = new THREE.Mesh(geo.sphere(2.8, 20, 14), mats.fireBaseGlow);
      baseGlow.scale.set(1.25, 0.42, 1.25);
      baseGlow.position.y = 0.5;
      fireColumn.add(outerBeam, midBeam, innerBeam, baseGlow);
      fireColumn.position.set(-13 * AMAH, 9.9 * AMAH, 0);
      group.add(fireColumn);
      labels.push({
        id: 'heavenly-fire',
        text: { en: 'Heavenly Fire Descends', he: 'אש יורדת מן השמיים' },
        target: fireColumn,
        yOffsetM: 7.4,
      });

      // King Shlomo & all Israel bowing prostrate inside the court clear of the front bronze Altar wall.
      place('king_shlomo', 11.5, 4.5, -13, 0, 'prostrate', {
        label: { en: 'King Shlomo & Israel Bowing', he: 'שלמה וישראל משתחווים' },
        labelYOffsetM: 1.55,
        fixedY: 0.06,
      });
      for (const [px, pz] of [[12, 11], [15, 5], [15, -4], [12, -11], [7, 13], [7, -12]] as const) {
        place('pilgrim_biblical', px, pz, -13, 0, 'prostrate', { fixedY: 0.06 });
      }

      fxUpdate = (elapsed, sceneElapsed) => {
        const drop = Math.min(1, sceneElapsed / 1.4);
        // Grounded solidly on the Altar fire at t=0 with subtle vertical pulse as it settles.
        fireColumn.position.y = (9.9 + (1 - drop) * 0.4) * AMAH;
        const flicker = 0.92 + 0.14 * Math.sin(elapsed * 14);
        outerBeam.scale.set(flicker, 1, flicker);
        const midF = 0.94 + 0.11 * Math.sin(elapsed * 17 + 1.1);
        midBeam.scale.set(midF, 1, midF);
        const inF = 0.95 + 0.12 * Math.cos(elapsed * 18);
        innerBeam.scale.set(inF, 1, inF);
        baseGlow.scale.set(1.2 * flicker, 0.42 + 0.06 * Math.sin(elapsed * 11), 1.2 * flicker);
      };
      return;
    }

    // =========================================================================
    // STORY 3: SHIMON HATZADDIK'S FORTY YEARS OF MIRACLES (Ezra Bayis Sheni)
    // =========================================================================
    if (sceneId === 'shimon_goral') {
      // Wooden Kalpi urn + Shimon HaTzaddik raising the boxwood lot "LaHashem" in his RIGHT hand!
      // He draws the goat lots in Bigdei Lavan (Yoma 3:8-9; Rambam, Avodas Yom HaKippurim 4:1). The lots were
      // boxwood (eshkeroa) in his day; Ben Gamla made them gold only later (Yoma 3:9; Rambam 3:1).
      // Sculpted plain boxwood (eshkeroa) Kalpi urn — stepped base, paneled chest, carved lip & dark hollow mouth
      // (Yoma 39a; Rambam, Avodas Yom HaKippurim 3:1). Ben Gamla introduced gold lots only later.
      const kalpiGroup = new THREE.Group();
      const kalpiWoodGeo = geo.get('merged:story-kalpi-wood', () => {
        const [kw, kh, kd, wt] = [0.72, 0.88, 0.62, 0.055];
        const parts: THREE.BufferGeometry[] = [
          // Stepped base plinth
          coloredPart(geo.box(kw + 0.14, 0.09, kd + 0.14), null, [0, 0.045, 0]),
          coloredPart(geo.box(kw + 0.06, 0.07, kd + 0.06), null, [0, 0.125, 0]),
          // Four outer chest walls leaving a true hollow opening at the top
          coloredPart(geo.box(wt, kh - 0.16, kd), null, [-(kw - wt) / 2, 0.16 + (kh - 0.16) / 2, 0]),
          coloredPart(geo.box(wt, kh - 0.16, kd), null, [(kw - wt) / 2, 0.16 + (kh - 0.16) / 2, 0]),
          coloredPart(geo.box(kw - 2 * wt, kh - 0.16, wt), null, [0, 0.16 + (kh - 0.16) / 2, -(kd - wt) / 2]),
          coloredPart(geo.box(kw - 2 * wt, kh - 0.16, wt), null, [0, 0.16 + (kh - 0.16) / 2, (kd - wt) / 2]),
          // Flared carved upper collar rim molding around the open mouth
          coloredPart(geo.box(wt + 0.06, 0.075, kd + 0.09), null, [-(kw - wt) / 2 - 0.02, kh + 0.02, 0]),
          coloredPart(geo.box(wt + 0.06, 0.075, kd + 0.09), null, [(kw - wt) / 2 + 0.02, kh + 0.02, 0]),
          coloredPart(geo.box(kw + 0.09, 0.075, wt + 0.06), null, [0, kh + 0.02, -(kd - wt) / 2 - 0.02]),
          coloredPart(geo.box(kw + 0.09, 0.075, wt + 0.06), null, [0, kh + 0.02, (kd - wt) / 2 + 0.02]),
        ];
        // Corner stiles and recessed panel rails on all four sides
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            parts.push(coloredPart(geo.box(0.08, kh - 0.14, 0.08), null, [sx * (kw / 2 - 0.02), 0.16 + (kh - 0.14) / 2, sz * (kd / 2 - 0.02)]));
          }
          parts.push(
            coloredPart(geo.box(0.028, 0.055, kd - 0.12), null, [sx * (kw / 2 + 0.008), 0.25, 0]),
            coloredPart(geo.box(0.028, 0.055, kd - 0.12), null, [sx * (kw / 2 + 0.008), kh - 0.08, 0]),
            coloredPart(geo.box(kw - 0.12, 0.055, 0.028), null, [0, 0.25, sx * (kd / 2 + 0.008)]),
            coloredPart(geo.box(kw - 0.12, 0.055, 0.028), null, [0, kh - 0.08, sx * (kd / 2 + 0.008)]),
          );
        }
        return mergeAndDispose(parts);
      });
      const kalpiCavity = new THREE.Mesh(geo.box(0.58, 0.06, 0.48), mats.charredWood);
      kalpiCavity.position.y = 0.78;
      kalpiGroup.add(new THREE.Mesh(kalpiWoodGeo, mats.wood), kalpiCavity);
      putObj(kalpiGroup, 6, -15, 0, 16);

      const shimon = place('kohen_gadol_lavan', 7.5, -15, 2, -15, 'raise_right_lot', {
        label: { en: 'Shimon HaTzaddik (Right Hand: “LaHashem”)', he: 'שמעון הצדיק — גורל ״לה׳״ בימינו' },
        fixedY: 16,
      });
      // Realistic palm-sized engraved boxwood lot tablet in his raised right hand.
      const boxwoodLot = new THREE.Mesh(geo.box(0.11, 0.14, 0.02), mats.wood);
      shimon.handHold.add(boxwoodLot);

      // Facing west, the Segan is on his right (north) and the Rosh Beis Av on his left (Yoma 3:9).
      place('kohen_white', 8.2, -17.5, 2, -15, 'cheer', {
        label: { en: 'Segan HaKohanim', he: 'סגן הכהנים' },
        fixedY: 16,
      });
      place('kohen_white', 8.2, -12.5, 2, -15, 'cheer', {
        label: { en: 'Rosh Beis Av', he: 'ראש בית אב' },
        fixedY: 16,
      });
      // The two Yom Kippur goats (Se'irim) standing facing west (Yoma 4:2: crimson strip on horns vs neck).
      putObj(buildStoryGoat(mats, geo, 'horns'), 3.5, -12.5, -Math.PI / 2, 16);
      putObj(buildStoryGoat(mats, geo, 'neck'), 3.5, -17.5, -Math.PI / 2, 16);
      return;
    }

    if (sceneId === 'shimon_wool') {
      // Gently curved, tapered draped crimson wool ribbon (Leshon Shel Zehoris, Yoma 67a) suspended from a
      // slender gilded crossbar anchored across the Ezra Ulam doorway reveal (x = -51.6, z = ±6.98 amos inner liners) — no step pole.
      const stripGroup = new THREE.Group();
      const spanM = 13.96 * AMAH; // 6.70 m spanning flush between the inner stone doorway jamb liners (±6.98 amos)
      const barGeo = geo.get('shimon-ulam-crossbar', () => mergeAndDispose([
        coloredPart(geo.cyl(0.032, 0.032, spanM, 10), null, [0, 0, 0], [Math.PI / 2, 0, 0]),
        coloredPart(geo.cyl(0.075, 0.075, 0.14, 10), null, [0, 0, -spanM / 2 + 0.07], [Math.PI / 2, 0, 0]),
        coloredPart(geo.cyl(0.075, 0.075, 0.14, 10), null, [0, 0, spanM / 2 - 0.07], [Math.PI / 2, 0, 0]),
        coloredPart(geo.torus(0.06, 0.016, 6, 14), null, [0, -0.02, 0], [0, 0, 0]),
      ]));
      stripGroup.add(new THREE.Mesh(barGeo, mats.gold));

      const ribbonPivot = new THREE.Group();
      ribbonPivot.position.set(0, -0.03, 0);
      const ribbonGeo = geo.get('merged:shimon-wool-tongue', () => {
        const parts: THREE.BufferGeometry[] = [];
        // Soft knotted wool tie wrapping the gilded ring at the top of the draped ribbon.
        parts.push(coloredPart(geo.torus(0.062, 0.030, 8, 14), null, [0, 0.01, 0], [0, 0, 0]));
        // Closed thick curved tongue-shaped ribbon (FrontSide) flaring softly mid-drape and tapering to a rounded tip.
        const segsY = 20;
        const len = 2.05;
        const positions: number[] = [];
        const uvs: number[] = [];
        const indices: number[] = [];
        const widthAt = (u: number): number => {
          // Starts narrow at the knot (0.075 half-width), widens gently to 0.155, tapers to a soft tongue tip.
          const flare = Math.sin(u * Math.PI * 0.78);
          const tip = Math.max(0.06, Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.62) / 0.38), 2))));
          return (0.068 + 0.092 * flare) * tip;
        };
        const swayX = (u: number): number => 0.11 * Math.sin(u * Math.PI * 1.45) + 0.045 * u * u;
        const waveZ = (u: number): number => 0.065 * Math.sin(u * Math.PI * 1.9);
        const thickAt = (u: number): number => 0.022 * (1 - 0.45 * u);
        // Build front (+X), back (-X), and side edge strips cleanly as a closed FrontSide mesh.
        for (let iy = 0; iy <= segsY; iy++) {
          const u = iy / segsY;
          const y = -u * len;
          const w = widthAt(u);
          const cx = swayX(u);
          const cz = waveZ(u);
          const th = thickAt(u);
          // 4 vertices per ring: front-left, front-right, back-right, back-left (facing +X / -X outward)
          positions.push(
            cx + th, y, cz - w,
            cx + th, y, cz + w,
            cx - th, y, cz + w,
            cx - th, y, cz - w,
          );
          uvs.push(0, u, 1, u, 0, u, 1, u);
        }
        for (let iy = 0; iy < segsY; iy++) {
          const a = iy * 4;
          const b = (iy + 1) * 4;
          for (let s = 0; s < 4; s++) {
            const s1 = (s + 1) % 4;
            indices.push(a + s, b + s1, b + s, a + s, a + s1, b + s1);
          }
        }
        // Top & bottom end caps so the closed ribbon has zero open seams (outward FrontSide winding).
        const last = segsY * 4;
        indices.push(0, 2, 1, 0, 3, 2);
        indices.push(last, last + 1, last + 2, last, last + 2, last + 3);
        const ribbonBuf = new THREE.BufferGeometry();
        ribbonBuf.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        ribbonBuf.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        ribbonBuf.setIndex(indices);
        ribbonBuf.computeVertexNormals();
        parts.push(coloredPart(ribbonBuf, null));
        ribbonBuf.dispose();
        return mergeAndDispose(parts);
      });
      const ribbon = new THREE.Mesh(ribbonGeo, mats.woolRibbon);
      ribbonPivot.add(ribbon);
      stripGroup.add(ribbonPivot);
      // Recessed 0.6 amos inside the stone doorway reveal between the ashlar jamb liners (x = -56..-50.95, z = ±6.98 amos).
      putObj(stripGroup, -51.6, 0, 0, 30.2);
      const ulamTread = (x: number): number => secondTempleUlamTopAt(x) ?? 16;
      labels.push({
        id: 'crimson-wool',
        text: { en: 'Leshon Shel Zehoris Turning White!', he: 'לשון של זהורית מלבינה!' },
        target: ribbonPivot,
        yOffsetM: 0.55,
      });

      place('kohen_gadol_zahav', -36.5, -2.2, -43, 0, 'bless', {
        label: { en: 'Shimon HaTzaddik', he: 'שמעון הצדיק' },
        fixedY: ulamTread(-36.5),
      });
      for (const [kx, kz] of [[-35.6, 3.0], [-36.2, -5.5], [-38.6, -4.8]] as const) {
        place('kohen_white', kx, kz, -43, 0, 'cheer', { fixedY: ulamTread(kx) });
      }

      const crimsonCol = new THREE.Color(0xb82222);
      const snowWhite = new THREE.Color(0xffffff);
      const whiteEmissive = new THREE.Color(0xfff8e8);
      fxUpdate = (elapsed, sceneElapsed) => {
        // Smooth miraculous transition from crimson -> glowing snow-white over 2..7 sec!
        const t = THREE.MathUtils.clamp((sceneElapsed - 1.5) / 4.5, 0, 1);
        mats.woolRibbon.color.copy(crimsonCol).lerp(snowWhite, t);
        mats.woolRibbon.emissive.copy(whiteEmissive);
        mats.woolRibbon.emissiveIntensity = t * (0.55 + 0.15 * Math.sin(elapsed * 4));
        ribbonPivot.rotation.z = Math.sin(elapsed * 1.9) * 0.06;
        ribbonPivot.rotation.x = Math.cos(elapsed * 1.4) * 0.03;
      };
      return;
    }

    if (sceneId === 'shimon_menorah') {
      // Suppress the era Kohen Gadol & static 'lights' Kohen so only Shimon HaTzaddik appears at the Menorah.
      // Leave 'lamps' intact so the real golden Menorah flames keep burning.
      replaceExhibits('Bayis Sheni before Herod', 'kohen_gadol_bigdei_zahav_incense_offering', 'gadol', 'lights');
      // Shimon HaTzaddik inside the Heichal tending the miraculous Western Lamp (Ner HaMa'aravi)!
      const shimon = place('kohen_gadol_zahav', -98.0, 6.2, -100.28, 7.5, 'tend_menorah', {
        label: { en: 'Shimon HaTzaddik at the Menorah', he: 'שמעון הצדיק ליד המנורה' },
        fixedY: 22.08,
      });
      const oilCruse = new THREE.Mesh(geo.cyl(0.052, 0.072, 0.22, 10), mats.gold);
      oilCruse.rotation.x = 1.05;
      shimon.handHold.add(oilCruse);

      // Soft additive translucent halo so the Ner HaMa'aravi flame & Shimon's face shine clearly.
      const innerHaloMat = new THREE.MeshBasicMaterial({
        color: 0xffd27a,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
      });
      const outerHaloMat = new THREE.MeshBasicMaterial({
        color: 0xff922e,
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
      });
      const oilStreamMat = new THREE.MeshBasicMaterial({
        color: 0xffd66b,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        side: THREE.FrontSide,
      });
      addCleanup(() => {
        innerHaloMat.dispose();
        outerHaloMat.dispose();
        oilStreamMat.dispose();
      });
      const halo = new THREE.Group();
      const lampTargetX = -100.28 * AMAH;
      const lampTargetY = 25.45 * AMAH;
      const lampTargetZ = 7.5 * AMAH;
      halo.position.set(lampTargetX, lampTargetY, lampTargetZ);
      const innerHalo = new THREE.Mesh(geo.sphere(0.14, 12, 10), innerHaloMat);
      const outerHalo = new THREE.Mesh(geo.sphere(0.32, 14, 10), outerHaloMat);
      halo.add(innerHalo, outerHalo);
      group.add(halo);
      const oilSegs = 12;
      const oilRadial = 6;
      const oilInitCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.2, 0),
        new THREE.Vector3(0, 0.14, 0.06),
        new THREE.Vector3(0, 0, 0.12),
      ]);
      const oilStreamGeo = new THREE.TubeGeometry(oilInitCurve, oilSegs, 0.0085, oilRadial, false);
      const oilStream = new THREE.Mesh(oilStreamGeo, oilStreamMat);
      group.add(oilStream);
      addCleanup(() => oilStreamGeo.dispose());
      labels.push({
        id: 'ner-maaravi',
        text: { en: 'Miraculous Western Lamp', he: 'נר מערבי דולק תמיד' },
        target: halo,
        yOffsetM: 1.12,
      });
      const _spoutWorld = new THREE.Vector3();
      const _lampWorld = new THREE.Vector3(lampTargetX, lampTargetY, lampTargetZ);
      const _p = new THREE.Vector3();
      const _tan = new THREE.Vector3();
      const _side = new THREE.Vector3();
      const _binorm = new THREE.Vector3();
      const _refUp = new THREE.Vector3(0, 1, 0);
      const _refAlt = new THREE.Vector3(1, 0, 0);
      const oilPosAttr = oilStreamGeo.getAttribute('position') as THREE.BufferAttribute;
      fxUpdate = (elapsed) => {
        shimon.rightArm.rotation.x = -1.78 + Math.sin(elapsed * 1.8) * 0.06;
        shimon.rightForearm.rotation.x = -0.26;
        shimon.root.updateMatrixWorld(true);
        _spoutWorld.set(0, 0.11, 0.08).applyMatrix4(oilCruse.matrixWorld);
        group.worldToLocal(_spoutWorld);
        const targetLocal = _vOff.copy(_lampWorld);
        group.worldToLocal(targetLocal);
        const dist = _spoutWorld.distanceTo(targetLocal);
        if (dist > 0.02 && dist < 1.8) {
          oilStream.visible = true;
          const drop = _spoutWorld.y - targetLocal.y;
          const arcLift = drop > 0.04 ? 0 : Math.max(0.08, 0.10 - drop * 0.4);
          for (let i = 0; i <= oilSegs; i++) {
            const u = i / oilSegs;
            const px = THREE.MathUtils.lerp(_spoutWorld.x, targetLocal.x, u);
            const pz = THREE.MathUtils.lerp(_spoutWorld.z, targetLocal.z, u);
            const py = drop > 0.04
              ? _spoutWorld.y - drop * (u * u)
              : THREE.MathUtils.lerp(_spoutWorld.y, targetLocal.y, u) + arcLift * 4 * u * (1 - u);
            _p.set(px, py, pz);
            // Analytical tangent matching gravity-curved parabola
            const tx = targetLocal.x - _spoutWorld.x;
            const tz = targetLocal.z - _spoutWorld.z;
            const ty = drop > 0.04
              ? -2 * drop * u
              : (targetLocal.y - _spoutWorld.y) + arcLift * 4 * (1 - 2 * u);
            _tan.set(tx, ty, tz).normalize();
            const ref = Math.abs(_tan.y) > 0.92 ? _refAlt : _refUp;
            _side.crossVectors(_tan, ref).normalize();
            _binorm.crossVectors(_side, _tan).normalize();
            const radius = THREE.MathUtils.lerp(0.011, 0.0065, u);
            for (let j = 0; j <= oilRadial; j++) {
              const ang = (j / oilRadial) * Math.PI * 2;
              const ca = Math.cos(ang) * radius;
              const sa = Math.sin(ang) * radius;
              const idx = i * (oilRadial + 1) + j;
              oilPosAttr.setXYZ(
                idx,
                _p.x + _side.x * ca + _binorm.x * sa,
                _p.y + _side.y * ca + _binorm.y * sa,
                _p.z + _side.z * ca + _binorm.z * sa,
              );
            }
          }
          oilPosAttr.needsUpdate = true;
          oilStreamGeo.computeBoundingSphere();
        } else {
          oilStream.visible = false;
        }
        const s = 0.92 + 0.16 * Math.sin(elapsed * 5.2);
        innerHalo.scale.setScalar(s);
        outerHalo.scale.setScalar(0.95 + 0.20 * Math.sin(elapsed * 3.6 + 0.7));
      };
      fxUpdate(0, 0);
      return;
    }

    if (sceneId === 'shimon_fire') {
      // Kohanim carrying just two logs up the Mizbeach ramp + Shimon HaTzaddik watching!
      // Place Shimon on the east Azarah side of the ramp so both he and the ascending Kohanim stay unoccluded.
      place('kohen_gadol_zahav', 2, 19, -13, 8, 'idle', {
        label: { en: 'Shimon HaTzaddik', he: 'שמעון הצדיק' },
        fixedY: 16,
      });
      const k1 = place('kohen_white', -13, 20, -13, 0, 'walk', {
        label: { en: 'Kohanim with Two Logs', he: 'כהנים עם שני גזירי עצים' },
        walkTo: [-13, 10],
        walkDur: 9,
        fixedY: sheniRampY(20),
      });
      const log1 = new THREE.Mesh(geo.cyl(0.06, 0.06, 0.72, 7), mats.wood);
      log1.rotation.z = Math.PI / 2;
      k1.handHold.add(log1);

      const k2 = place('kohen_white', -10, 23, -13, 0, 'walk', {
        walkTo: [-11, 13],
        walkDur: 9,
        fixedY: sheniRampY(23),
      });
      const log2 = new THREE.Mesh(geo.cyl(0.06, 0.06, 0.72, 7), mats.wood);
      log2.rotation.z = Math.PI / 2;
      k2.handHold.add(log2);
      return;
    }

    // =========================================================================
    // STORY 4: KING AGRIPPAS CARRYING HIS BIKKURIM BASKET (Herodian Bayis Sheni)
    // =========================================================================
    if (sceneId === 'agrippas_steps') {
      // Vibrant Bikkurim procession halting cleanly south of the bottom Southern Steps riser (d=39.9, z≈551.7)
      // and clear east of the u=-10 Ophel mikveh curb!
      const ox = buildStoryOx(mats, geo, { gildedHorns: true, garland: true });
      const oxStart = standAt(-98, 568);
      const oxEnd = standAt(-98, 556);
      ox.position.set(oxStart[0] * AMAH, oxStart[1] * AMAH, oxStart[2] * AMAH);
      ox.rotation.y = Math.PI; // facing north (-Z)
      group.add(ox);
      labels.push({
        id: 'bikkurim-ox',
        text: { en: 'Gilded-Horn Ox', he: 'שור שקרניו מצופות זהב' },
        target: ox,
        yOffsetM: 2.1,
      });

      const flutist = place('pilgrim_herodian', -94.5, 566, -98, 520, 'play_flute', {
        label: { en: 'Flute Player (Chalil)', he: 'החליל המכה לפניהם' },
        walkTo: [-94.5, 554.5],
        walkDur: 10,
      });
      const flute = new THREE.Mesh(geo.cyl(0.014, 0.016, 0.42, 6), mats.wood);
      flute.rotation.z = Math.PI * 0.48;
      flutist.handHold.add(flute);

      const agrippas = place('king_agrippas', -100, 573, -98, 520, 'carry_shoulder', {
        label: { en: 'King Agrippas', he: 'אגריפס המלך' },
        walkTo: [-100, 561],
        walkDur: 10,
      });
      agrippas.shoulderHold.add(buildBikkurimBasketProp(mats, geo, true));

      for (const [px, pz] of [[-103, 575], [-94, 574], [-101, 579], [-95.5, 579]] as const) {
        const p = place('pilgrim_herodian', px, pz, -98, 520, 'carry_shoulder', {
          walkTo: [px, pz - 12],
          walkDur: 10,
        });
        p.shoulderHold.add(buildBikkurimBasketProp(mats, geo, false));
      }

      fxUpdate = (_elapsed, sceneElapsed) => {
        const u = Math.min(1, sceneElapsed / 10);
        ox.position.set(
          THREE.MathUtils.lerp(oxStart[0], oxEnd[0], u) * AMAH,
          THREE.MathUtils.lerp(oxStart[1], oxEnd[1], u) * AMAH,
          THREE.MathUtils.lerp(oxStart[2], oxEnd[2], u) * AMAH,
        );
      };
      return;
    }

    if (sceneId === 'agrippas_shoulder') {
      // King Agrippas carrying the golden Bikkurim basket on his own shoulder across Har HaBayis!
      const agrippas = place('king_agrippas', 96, 6, 40, 0, 'carry_shoulder', {
        label: { en: 'King Agrippas Carrying His Basket', he: 'אגריפס המלך נושא את הטנא על כתפו' },
        walkTo: [68, 2],
        walkDur: 10,
        fixedY: 6,
      });
      agrippas.shoulderHold.add(buildBikkurimBasketProp(mats, geo, true));

      for (const [px, pz] of [[102, 10], [103, -4.5], [108, 8], [108, 0]] as const) {
        const p = place('pilgrim_herodian', px, pz, 40, 0, 'carry_shoulder', {
          walkTo: [px - 28, pz - 4],
          walkDur: 10,
          fixedY: 6,
        });
        p.shoulderHold.add(buildBikkurimBasketProp(mats, geo, false));
      }
      return;
    }

    if (sceneId === 'agrippas_hallel') {
      // Entering Sha'ar Nikanor as the Levitical choir sings "Aromimcha Hashem"!
      // Ezras Yisrael is 13.5 up to x = 14 and then rises to the Kohanim floor (16) by x = 10, so every height here
      // comes from the real ground (`standAt`), sampled along Agrippas's whole walk, never a fixed 16.
      const agrippas = place('king_agrippas', 28, 2, -13, 0, 'carry_shoulder', {
        label: { en: 'King Agrippas Entering Azarah', he: 'אגריפס המלך נכנס לעזרה' },
        walkTo: [12, 2],
        walkDur: 10,
      });
      agrippas.shoulderHold.add(buildBikkurimBasketProp(mats, geo, true));

      // Levitical choir with harps & silver trumpets flanking the entry. The side chambers of Pinchas HaMalbish and
      // Osei Chavitin fill x 17–25 at |z| 13–25 (`templeEras.ts`), so the singers stand in the open court, |z| <= 11.5.
      const choirSpots: readonly [number, number][] = [[18.8, -5.2], [17, -9], [15.5, -11.5], [18.8, 5.2], [17, 9], [15.5, 11.5]];
      for (let i = 0; i < choirSpots.length; i++) {
        const [lx, lz] = choirSpots[i]!;
        const lev = place('levi_choir', lx, lz, 20, 2, i % 2 === 0 ? 'play_harp' : 'blow_trumpet', {
          label: i === 0 ? { en: 'Levitical Choir (Psalm 30)', he: 'מקהלת הלוויים (תהילים ל׳)' } : undefined,
        });
        if (i % 2 === 0) lev.handHold.add(buildHarpProp(mats, geo));
        else lev.head.add(buildLipTrumpetProp(mats, geo));
      }
      return;
    }

    if (sceneId === 'agrippas_tenufah') {
      // Halachically accurate Tenufah beside the SOUTHWEST corner of the Mizbeach (clear of x∈[-29,+3], z∈[-16,+16] and west of the ramp x∈[-21,-5])!
      const agrippas = place('king_agrippas', -25.6, 21.6, -23.0, 20.2, 'tenufah', {
        label: { en: 'King Agrippas (Mikra Bikkurim)', he: 'אגריפס המלך במקרא ביכורים' },
        fixedY: 16,
      });
      const kohen = place('kohen_white', -23.0, 20.2, -25.6, 21.6, 'tenufah', {
        label: { en: 'Officiating Kohen (Tenufah)', he: 'הכהן מניף עמו את הטנא' },
        fixedY: 16,
      });
      // Shared golden basket suspended right between their outstretched hands, waving smoothly!
      const sharedBasket = buildBikkurimBasketProp(mats, geo, true);
      sharedBasket.position.set(-24.3 * AMAH, 16 * AMAH + 1.12, 20.9 * AMAH);
      group.add(sharedBasket);
      void agrippas;
      void kohen;
      fxUpdate = (elapsed) => {
        sharedBasket.position.x = -24.3 * AMAH + Math.sin(elapsed * 2.2) * 0.20;
        sharedBasket.position.y = 16 * AMAH + 1.14 + Math.cos(elapsed * 2.2) * 0.14;
      };
      return;
    }

    // The Makkos 24b fox: one choreography shared by both ruin scenes. All times are scene-seconds.
    const addAkivaFox = (ruins: THREE.Group, choreographed: boolean): ((s: number) => void) => {
      const rig = buildStoryFox(mats, geo);
      rig.group.scale.setScalar(1.5);
      ruins.add(rig.group);
      labels.push({
        id: 'makkos-fox',
        text: { en: 'The Fox of Makkos 24b', he: 'השועל ממכות כ״ד ע״ב' },
        target: rig.group,
        yOffsetM: 1.0,
      });
      const V = (x: number, z: number) => new THREE.Vector3(x, 0, z);
      const pathA = new THREE.CatmullRomCurve3([V(RUIN_BREACH_X - 0.1, 0.0), V(-5.1, -0.1), V(-4.2, -0.5), V(-3.3, -0.9)], false, 'centripetal');
      const pathB = new THREE.CatmullRomCurve3([V(-3.3, -0.9), V(-1.4, -2.5), V(2.4, -3.3), V(5.6, -3.2), V(9.0, -4.5), V(12.0, -6.4)], false, 'centripetal');
      const lenA = pathA.getLength();
      const lenB = pathB.getLength();
      const ease = (u: number) => u * u * (3 - 2 * u);
      const smooth = THREE.MathUtils.smoothstep;
      const wrapLerp = (a0: number, a1: number, k: number) => {
        const d = ((a1 - a0 + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        return a0 + d * k;
      };
      const tanYaw = (c: THREE.CatmullRomCurve3, u: number) => {
        const t = c.getTangentAt(THREE.MathUtils.clamp(u, 0, 1));
        return Math.atan2(t.x, t.z);
      };
      const yawEndA = tanYaw(pathA, 1);
      const yawStartB = tanYaw(pathB, 0);
      const PAUSE_YAW = 1.95; // body stays on its path; only the head turns toward the four Tannaim (south-east of the fox)
      // beat 1 (0..3.5): out of the breach; beat 2 (3.5..5.5): pause by the fallen stone; beat 3 (5.5..11): trot away east
      const arcAt = (ts: number): number => {
        if (ts < 3.5) return lenA * ease(Math.max(0, ts) / 3.5);
        if (ts < 5.5) return lenA;
        return lenA + lenB * ease(Math.min(1, (ts - 5.5) / 5.5));
      };
      const standing = !choreographed;
      return (sceneT: number): void => {
        const ts = standing ? 3.0 : sceneT;
        const arc = standing ? lenA : arcAt(ts);
        const speed = standing ? 0 : (arcAt(ts + 0.06) - arc) / 0.06;
        let pos: THREE.Vector3;
        let yaw: number;
        if (arc <= lenA + 1e-6) {
          pos = pathA.getPointAt(Math.min(1, arc / lenA));
          yaw = tanYaw(pathA, arc / lenA);
        } else {
          pos = pathB.getPointAt(Math.min(1, (arc - lenA) / lenB));
          yaw = tanYaw(pathB, (arc - lenA) / lenB);
        }
        let headYaw = 0;
        if (standing) {
          yaw = 1.2;
          headYaw = -0.5 + Math.sin(sceneT * 0.8) * 0.12;
        } else if (ts >= 3.5 && ts < 5.5) {
          yaw = wrapLerp(yawEndA, PAUSE_YAW, smooth(ts, 3.5, 4.3));
          yaw = wrapLerp(yaw, yawStartB, smooth(ts, 5.0, 5.5));
          const bump = smooth(ts, 3.6, 4.3) * (1 - smooth(ts, 5.0, 5.5));
          headYaw = -0.72 * bump + Math.sin(ts * 2.1) * 0.04;
        } else if (ts >= 5.5) {
          yaw = wrapLerp(yawStartB, yaw, smooth(ts, 5.5, 6.3));
        }
        const amp = 0.72 * smooth(speed, 0.05, 0.9);
        const phase = (arc / 0.58) * Math.PI * 2;
        const sw = Math.sin(phase) * amp;
        rig.legFL.rotation.x = sw;
        rig.legBR.rotation.x = sw;
        rig.legFR.rotation.x = -sw;
        rig.legBL.rotation.x = -sw;
        rig.group.position.set(pos.x, 0, pos.z);
        rig.group.rotation.y = yaw;
        rig.body.position.y = Math.abs(Math.sin(phase)) * 0.018 * (amp / 0.72);
        rig.body.rotation.x = -Math.cos(phase) * 0.025 * (amp / 0.72);
        rig.head.rotation.y = headYaw;
        rig.head.rotation.x = 0.26 * (1 - smooth(ts, 0.5, 2.8)) + 0.05 + Math.sin(sceneT * 2.3) * 0.035 - amp * 0.06;
        rig.tail.rotation.y = Math.sin(sceneT * 3.2) * 0.22 + Math.sin(sceneT * 5.7) * 0.06 + Math.sin(phase * 0.5) * 0.10 * (amp / 0.72);
        rig.tail.rotation.x = -0.22 - (amp / 0.72) * 0.10 + Math.sin(sceneT * 2.0) * 0.05;
      };
    };

    // Warm pre-dawn light pooling on the eastern half of the ruins: ONE flat additive disc that fades to black at its rim (no lights).
    const addEastGlow = (ruins: THREE.Group): void => {
      const disc = geo.get('dawn-glow-disc', () => {
        const g = new THREE.CircleGeometry(18, 64);
        const n = g.getAttribute('position').count;
        const colors = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          const k = i === 0 ? 1 : 0;
          colors[i * 3] = k;
          colors[i * 3 + 1] = k * 0.62;
          colors[i * 3 + 2] = k * 0.30;
        }
        g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        return g;
      });
      const glow = new THREE.Mesh(disc, mats.dawnGlow);
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(9, 0.05, 0);
      glow.renderOrder = 4;
      ruins.add(glow);
    };

    // =========================================================================
    // STORY 5: RABBI AKIVA'S LAUGHTER & THE THIRD TEMPLE PROMISE
    // =========================================================================
    if (sceneId === 'akiva_twilight') {
      // POST-CHURBAN ruined Kodesh HaKodashim (Makkos 24b / Michah 3:12): Bayis Sheni sages in Tannaic dress, Temple hidden
      const ruins = buildChurbanRuins(mats, geo);
      putObj(ruins, -94, 0, 0, 0);
      // Rabban Gamliel, R' Elazar ben Azaryah and R' Yehoshua bowed in grief, facing the ruined Devir (west)
      place('tanna_sage', -71, 12.4, -94, 0, 'weep', { label: { en: 'Rabban Gamliel', he: 'רבן גמליאל' }, fixedY: 0 });
      place('tanna_sage', -70, 4.4, -94, 0, 'weep', { label: { en: 'R’ Elazar ben Azaryah', he: 'ר׳ אלעזר בן עזריה' }, fixedY: 0 });
      place('tanna_sage', -67, 8.6, -94, 0, 'weep', { label: { en: 'Rabbi Yehoshua', he: 'רבי יהושע' }, fixedY: 0 });
      // Rabbi Akiva stands calm and radiant, gazing toward the eastern sky
      place('tanna_sage', -61.5, 7.6, -30, 12, 'speak_joy', {
        label: { en: 'Rabbi Akiva (Smiling)', he: 'רבי עקיבא (מחייך)' },
        fixedY: 0,
      });
      const stepFox = addAkivaFox(ruins, true);
      fxUpdate = (_elapsed, sceneElapsed) => stepFox(sceneElapsed);
      return;
    }

    if (sceneId === 'akiva_faith') {
      // Amid the ruins Rabbi Akiva consoles his colleagues: solemn, heartfelt comfort ("Akiva, nichamtanu!") as dawn glows in the east
      const ruins = buildChurbanRuins(mats, geo);
      putObj(ruins, -94, 0, 0, 0);
      addEastGlow(ruins);
      place('tanna_sage', -78.5, 4.5, -69, 4.5, 'consoling', {
        label: { en: 'Rabbi Akiva', he: 'רבי עקיבא' },
        fixedY: 0,
      });
      place('tanna_sage', -72.5, 0.6, -78.5, 4.5, 'comforted', { label: { en: 'Rabban Gamliel', he: 'רבן גמליאל' }, fixedY: 0 });
      place('tanna_sage', -71.5, 4.6, -78.5, 4.5, 'comforted', { label: { en: 'R’ Elazar ben Azaryah', he: 'ר׳ אלעזר בן עזריה' }, fixedY: 0 });
      place('tanna_sage', -72.5, 8.6, -78.5, 4.5, 'comforted', { label: { en: 'Rabbi Yehoshua', he: 'רבי יהושע' }, fixedY: 0 });
      // The fox lingers calmly among the stones: the first visible sign of Zechariah's promise beginning
      const stepFox = addAkivaFox(ruins, false);
      fxUpdate = (_elapsed, sceneElapsed) => {
        stepFox(sceneElapsed);
        mats.dawnGlow.opacity = 0.04 + 0.20 * THREE.MathUtils.smoothstep(sceneElapsed, 0, 26);
      };
      return;
    }

    if (sceneId === 'akiva_shlishi_dawn') {
      // Zechariah 8:4–5 fulfilled on the sunlit EAST esplanade of the Third Beis HaMikdash: NO trees anywhere on Har HaBayis (Devarim 16:21).
      // Plaza benches (x≈170) sit well east of the inner gates and west of the east-side chambers (x ≥ 218); the stream runs along z = 3.
      const seat = (role: ActorRole, x: number, z: number, label?: BilingualText): void => {
        const rig = place(role, x, z, x + 12, z, 'seated_staff', { elder: true, fixedY: 0, label });
        const staff = buildWalkingStaff(geo, mats);
        rig.handHold.add(staff);
        staffed.push({ rig, staff });
      };
      for (const [zc, len] of [[13.0, 5.4], [29.5, 3.6]] as const) {
        putObj(buildStoneBench(geo, mats, len), 170.9, zc, Math.PI / 2, 0);
      }
      // Elderly men (modern_frum) on the first bench, elderly women (woman_modern) on the second
      seat('modern_frum', 170.9, 10.8, { en: 'Elders Seated with Staffs (Zechariah 8:4)', he: 'זקנים יושבים ואיש משענתו בידו' });
      seat('modern_frum', 170.9, 13.0);
      seat('modern_frum', 170.9, 15.2);
      seat('woman_modern', 170.9, 28.4, { en: 'Elderly Women Seated', he: 'זקנות יושבות ברחובות' });
      seat('woman_modern', 170.9, 30.6);
      // Children skipping and playing joyfully in the plaza in front of the elders (Zechariah 8:5)
      const rings: { cx: number; cz: number; r: number; w: number; kids: StoryActorRig[] }[] = [
        { cx: 186, cz: 16, r: 3.2, w: 0.85, kids: [] },
        { cx: 188, cz: 27.5, r: 2.4, w: -0.95, kids: [] },
      ];
      rings[0]!.kids.push(
        place('child_modern', 186, 16, 0, 0, 'skip_play', { fixedY: 0, label: { en: 'Boys and Girls Playing (Zechariah 8:5)', he: 'ילדים וילדות משחקים ברחובותיה' } }),
        place('child_modern', 186, 16, 0, 0, 'skip_play', { fixedY: 0, phase: 2.1 }),
        place('child_modern', 186, 16, 0, 0, 'skip_play', { fixedY: 0, phase: 4.2 }),
      );
      rings[1]!.kids.push(
        place('child_modern', 188, 27.5, 0, 0, 'skip_play', { fixedY: 0, phase: 1.0 }),
        place('child_modern', 188, 27.5, 0, 0, 'skip_play', { fixedY: 0, phase: 3.3 }),
      );
      // Contemporary Yom Tov families ascending barefoot toward the Temple (south of the benches, and north of the stream)
      const ascend: readonly (readonly [ActorRole, number, number, number, number])[] = [
        ['modern_frum', 204, 38, 150, 36], ['woman_modern', 207, 41, 153, 39], ['child_modern', 202, 40, 148, 38],
        ['modern_frum', 214, -17.5, 150, -9], ['woman_modern', 217, -19.5, 153, -12.5], ['child_modern', 212, -18.5, 148, -11.5],
      ];
      ascend.forEach(([role, x0, z0, x1, z1], i) => {
        // The northern family starts clear of the east-side chambers (x 200..250, z -12.5..-5) and keeps at z <= -15 until it is west of x = 198.
        const north = z0 < -15;
        place(role, x0, z0, x1, z1, 'walk', {
          via: north ? [[196, z0]] : undefined,
          walkTo: [x1, z1], walkDur: 15, fixedY: 0, phase: i * 0.7,
          label: i === 0 ? { en: 'Families Ascending Barefoot', he: 'משפחות עולות יחפות להר ה׳' } : undefined,
        });
      });
      // Two Kohanim sound the silver Chatzotzros to welcome the dawn (Bamidbar 10:2), facing the rising sun
      for (const [i, kz] of ([13, 21] as const).entries()) {
        const k = place('kohen_white', 197.5, kz, 230, kz, 'blow_trumpet', {
          fixedY: 0,
          label: i === 0 ? { en: 'Kohanim Sounding Silver Chatzotzros', he: 'הכהנים תוקעים בחצוצרות הכסף' } : undefined,
        });
        k.head.add(buildLipTrumpetProp(mats, geo));
      }
      fxUpdate = (elapsed) => {
        for (const ring of rings) {
          ring.kids.forEach((kid, i) => {
            const th = elapsed * ring.w + (i / ring.kids.length) * Math.PI * 2;
            const x = ring.cx + Math.cos(th) * ring.r;
            const z = ring.cz + Math.sin(th) * ring.r;
            const dir = Math.sign(ring.w);
            kid.root.position.set(x * AMAH, 0, z * AMAH);
            kid.root.rotation.y = Math.atan2(-Math.sin(th) * dir, Math.cos(th) * dir);
          });
        }
      };
      return;
    }

    if (sceneId === 'akiva_spring') {
      // Yechezkel 47:12 — healing fruit trees line BOTH banks of the widening river, strictly OUTSIDE Har HaBayis (Devarim 16:21;
      // Rambam, Avodas Kochavim 6:9): the mount is x ∈ [-250, 250] and the Herodian platform ends at x ≈ 270, so every tree stands at x ≥ 286.
      const zAt = (x: number): number => {
        for (let i = 1; i < WATER_PATH.length; i++) {
          const [x1, , z1] = WATER_PATH[i]!;
          const [x0, , z0] = WATER_PATH[i - 1]!;
          if (x <= x1) return THREE.MathUtils.lerp(z0, z1, THREE.MathUtils.clamp((x - x0) / (x1 - x0), 0, 1));
        }
        return WATER_PATH.at(-1)![2];
      };
      const halfAt = (x: number): number => {
        const table: readonly (readonly [number, number])[] = [[250, 1.05], [257, 1.1], [276, 1.3], [300, 2.6], [425, 6.4]];
        for (let i = 1; i < table.length; i++) {
          const [x1, w1] = table[i]!;
          const [x0, w0] = table[i - 1]!;
          if (x <= x1) return THREE.MathUtils.lerp(w0, w1, THREE.MathUtils.clamp((x - x0) / (x1 - x0), 0, 1));
        }
        return table.at(-1)![1];
      };
      const treeSpots: [number, number, number, number][] = [];
      [288, 297, 307, 318, 330, 343, 357, 372].forEach((tx, i) => {
        for (const side of [-1, 1] as const) {
          const jitter = ((i * 3 + (side + 1)) % 4) * 0.9;
          const tz = zAt(tx) + side * (halfAt(tx) + 5 + jitter);
          const tzx = tx + (side > 0 ? 4 : 0);
          treeSpots.push([tzx, tz, terrainHeightAt(tzx * AMAH, tz * AMAH), 1.7 + ((i + side + 2) % 3) * 0.25]);
        }
      });
      const [treeBodies, treeFruits] = buildInstancedSpringTrees(mats, geo, treeSpots);
      group.add(treeBodies, treeFruits);
      sceneInstanced.push(treeBodies, treeFruits);

      // Families and an elder on the eastern approach, just outside the Outer East Gate, looking out over the living stream
      place('modern_frum', 262, -7.5, 300, -7.5, 'speak_joy', {
        label: { en: 'Joy Beside the Living Spring', he: 'שמחה ליד המעיין החי' },
      });
      place('woman_modern', 261.5, -4.2, 300, -4.2, 'speak_joy');
      place('child_modern', 264.5, -5.8, 300, -5.8, 'cheer');
      const elder = place('modern_frum', 260.5, -10.8, 300, -10.8, 'idle', { elder: true });
      const elderStaff = buildWalkingStaff(geo, mats);
      elder.handHold.add(elderStaff);
      staffed.push({ rig: elder, staff: elderStaff });
      place('modern_frum', 263.5, -13.2, 300, -13.2, 'speak_joy');

      // Shimmering water droplets along the stream from the Outer East Gate outward (x = 248..330): 28 draws -> 1 InstancedMesh
      const sparkXs: number[] = [];
      for (let i = 0; sparkXs.length < 28; i++) {
        const x = 248 + i * 3.1;
        if (x > 269 && x < 281) continue; // the waterfall over the eastern edge of the platform
        sparkXs.push(x);
      }
      const sparkBase = sparkXs.map((x, i) => {
        const z = zAt(x) + (i % 2 ? 0.45 : -0.45) * halfAt(x);
        const y = x < 258 ? THREE.MathUtils.lerp(0.04, -3.4 * AMAH, THREE.MathUtils.clamp((x - 250) / 7, 0, 1))
          : x <= 269 ? -3.4 * AMAH
            : terrainHeightAt(x * AMAH, z * AMAH) + 0.16;
        return [x * AMAH, y, z * AMAH] as const;
      });
      const sparksInst = new THREE.InstancedMesh(geo.sphere(0.11, 6, 5), mats.waterSpark, sparkBase.length);
      sparksInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(sparksInst);
      sceneInstanced.push(sparksInst);
      fxUpdate = (elapsed) => {
        _partQuat.identity();
        _partScale.set(1, 1, 1);
        sparkBase.forEach(([bx, by, bz], i) => {
          const y = by + 0.08 + Math.abs(Math.sin(elapsed * 2.8 + i * 0.6)) * 0.5;
          _partMat.compose(_partPos.set(bx, y, bz), _partQuat, _partScale);
          sparksInst.setMatrixAt(i, _partMat);
        });
        sparksInst.instanceMatrix.needsUpdate = true;
      };
      return;
    }

    // =========================================================================
    // STORY 6: THE ESROGIM OF SUKKOS — SADDUCEE KOHEN GADOL AT NISUCH HAMAYIM
    // (Mishnah Sukkah 4:9 · Sukkah 48b · Tosefta Sukkah 3:16 — Bayis Sheni before Herod)
    // =========================================================================
    if (sceneId === 'esrog_water_gate') {
      // Officiating Kohen carrying the gleaming 3-log golden flask from Sha'ar HaMayim (-20, 67.5) toward the Kevesh ramp!
      const flaskKohen = place('kohen_white', -20, 62, -14, 46, 'hold_flask_high', {
        label: { en: 'Golden Flask of Shiloach Water', he: 'צלוחית הזהב ממעיין השילוח' },
        walkTo: [-14, 48],
        walkDur: 10,
        fixedY: 16.04,
      });
      flaskKohen.handHold.add(buildGoldenFlaskProp(mats, geo));

      // Two Kohanim blasting silver trumpets (Tekiah-Teruah-Tekiah) flanking Sha'ar HaMayim!
      for (const [idx, [tx, tz]] of ([[-24.5, 62], [-15.5, 62]] as const).entries()) {
        const tr = place('kohen_white', tx, tz, -20, 42, 'blow_trumpet', {
          label: idx === 0 ? { en: 'Trumpeters at Sha’ar HaMayim', he: 'תוקעי החצוצרות בשער המים' } : undefined,
          fixedY: 16.04,
        });
        tr.head.add(buildLipTrumpetProp(mats, geo));
      }

      // Joyful Sukkos pilgrims lining both sides of the procession waving lulavim & golden esrogim!
      const crowdSpots: readonly [number, number][] = [
        [-26.5, 58], [-25.5, 53], [-24.5, 48.5], [-28.5, 55],
        [-13.0, 58], [-11.5, 53], [-10.5, 48.5], [-8.5, 55.5],
      ];
      const pilgrims = crowdSpots.map(([px, pz], i) =>
        place('pilgrim_herodian', px, pz, -18, 54, 'cheer', {
          label: i === 1 ? { en: 'Pilgrims with Lulav & Esrog', he: 'עולי הרגל בלולב ואתרוג' } : undefined,
          fixedY: 16.04,
          dress: 'civilian_ezra',
        }),
      );
      const { lulavInst, esrogInst, updateProps } = buildInstancedCrowdProps(mats, geo, pilgrims, true);
      group.add(lulavInst);
      sceneInstanced.push(lulavInst);
      if (esrogInst) {
        group.add(esrogInst);
        sceneInstanced.push(esrogInst);
      }
      fxUpdate = (elapsed) => {
        updateProps(elapsed);
      };
      update(0, 0);
      return;
    }

    if (sceneId === 'esrog_feet_pour') {
      // Two silver Sefalim bowls at the SW corner of the Bayis Sheni Mizbeach
      const sefalim = buildSefalimPair(mats, geo);
      putObj(sefalim, -25.0, 12.25, 0, altarTopY + 0.02);
      const sefalimAnchor = new THREE.Object3D();
      sefalimAnchor.position.set(-24.4 * AMAH, altarTopY * AMAH + 0.02, 13.0 * AMAH);
      group.add(sefalimAnchor);
      labels.push({
        id: 'nisuch-sefalim',
        text: { en: 'Silver Sefalim (Water & Wine Bowls)', he: 'שני ספלי הכסף לניסוך' },
        target: sefalimAnchor,
        yOffsetM: 0.48,
      });

      // The Sadducee Kohen Gadol deliberately pouring the Shiloach water DOWN onto his own feet!
      const sadducee = place('kohen_gadol_zahav', -24.4, 10.6, -26.8, 14.5, 'pour_feet', {
        label: { en: 'Sadducee Kohen Gadol Pouring on His Feet', he: 'הכהן הצדוקי מנסך על גבי רגליו' },
        fixedY: altarTopY,
      });
      const tiltedFlask = buildGoldenFlaskProp(mats, geo);
      tiltedFlask.rotation.x = Math.PI * 0.72;
      sadducee.handHold.add(tiltedFlask);

      // Animated blue-white water stream arcing from the tilted flask straight onto his feet (1 InstancedMesh)!
      const dropCount = 14;
      const dropsInst = new THREE.InstancedMesh(geo.sphere(0.055, 6, 5), mats.waterSpark, dropCount);
      dropsInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      dropsInst.frustumCulled = false;
      group.add(dropsInst);
      sceneInstanced.push(dropsInst);

      // Expanding water splash ring at his feet on the whitewashed Mizbeach top
      const puddle = new THREE.Mesh(geo.circle(0.42, 16), mats.waterSpark);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(-24.94 * AMAH, (altarTopY + 0.04) * AMAH, 11.48 * AMAH);
      group.add(puddle);

      // Shocked pilgrims below in the Azarah (y = 16.04) lifting hands in protest!
      const crowdSpots: readonly [number, number][] = [
        [-34, 21], [-31, 22], [-28, 22.5], [-25, 22],
        [-35, 26], [-31.5, 27], [-27.5, 27], [-24, 26],
      ];
      const pilgrims = crowdSpots.map(([px, pz], i) =>
        place('pilgrim_herodian', px, pz, -25, 12, 'cheer', {
          label: i === 1 ? { en: 'Outraged Pilgrims Calling “Hagbah Yadecha!”', he: 'קהל העזרה קורא ״הגבה ידך!״' } : undefined,
          fixedY: 16.04,
          dress: 'civilian_ezra',
        }),
      );
      const { lulavInst, esrogInst, updateProps } = buildInstancedCrowdProps(mats, geo, pilgrims, true);
      group.add(lulavInst);
      sceneInstanced.push(lulavInst);
      if (esrogInst) {
        group.add(esrogInst);
        sceneInstanced.push(esrogInst);
      }

      // Arc outward along the Kohen Gadol's SW facing direction so water clears his chest/Choshen down toward his feet.
      const startM = new THREE.Vector3(-24.78 * AMAH, altarTopY * AMAH + 1.06, 11.18 * AMAH);
      const endM = new THREE.Vector3(-24.94 * AMAH, altarTopY * AMAH + 0.06, 11.48 * AMAH);
      fxUpdate = (elapsed) => {
        updateProps(elapsed);
        _partQuat.identity();
        for (let i = 0; i < dropCount; i++) {
          const u = (elapsed * 1.9 + i / dropCount) % 1;
          const arcOut = Math.sin(u * Math.PI) * 0.085;
          const x = THREE.MathUtils.lerp(startM.x, endM.x, u) - arcOut * 0.52 + Math.sin(elapsed * 9 + i) * 0.015;
          const z = THREE.MathUtils.lerp(startM.z, endM.z, u) + arcOut * 0.85 + Math.cos(elapsed * 8 + i) * 0.015;
          const y = startM.y + (endM.y - startM.y) * (u * u);
          const sc = 0.75 + 0.45 * Math.sin(u * Math.PI);
          _partMat.compose(_partPos.set(x, y, z), _partQuat, _partScale.set(sc * 0.85, sc * 1.35, sc * 0.85));
          dropsInst.setMatrixAt(i, _partMat);
        }
        dropsInst.instanceMatrix.needsUpdate = true;
        const ps = 0.88 + 0.16 * Math.sin(elapsed * 4.5);
        puddle.scale.set(ps, ps, 1);
      };
      update(0, 0);
      return;
    }

    if (sceneId === 'esrog_pelted') {
      // Silver Sefalim + visibly chipped SW horn (Sukkah 48b) + dropped golden flask
      const sefalim = buildSefalimPair(mats, geo);
      putObj(sefalim, -25.0, 12.25, 0, altarTopY + 0.02);

      const chippedHorn = buildSwHornPatch(mats, geo, false);
      putObj(chippedHorn, -26.5, 13.5, 0, altarTopY);
      const hornLabelAnchor = new THREE.Object3D();
      hornLabelAnchor.position.set(-27.2 * AMAH, altarTopY * AMAH, 14.3 * AMAH);
      group.add(hornLabelAnchor);
      labels.push({
        id: 'sw-horn-chipped',
        text: { en: 'SW Horn Chipped in the Storm (Sukkah 48b)', he: 'פגימת קרן המזבח ברגימת האתרוגים' },
        target: hornLabelAnchor,
        yOffsetM: 0.55,
      });

      const droppedFlask = buildGoldenFlaskProp(mats, geo);
      droppedFlask.rotation.set(Math.PI / 2, 0.4, 0.5);
      putObj(droppedFlask, -23.6, 10.7, 0.6, altarTopY + 0.12);

      // The Sadducee Kohen Gadol recoiling & shielding himself on the SW corner of the Mizbeach!
      place('kohen_gadol_zahav', -24.4, 11.2, -30, 22, 'shield_recoil', {
        label: { en: 'Sadducee Kohen Gadol Pelted with Esrogim!', he: 'הכהן הגדול הצדוקי נרגם באתרוגים!' },
        fixedY: altarTopY,
      });

      // 18 pilgrims in the open Azarah SW of the Mizbeach hurling golden esrogim upward!
      // Kept clear of the Kevesh side ramp, the Kiyor basin (-35, 16.5), its Muchni wheel (-38, 16.5),
      // and the wash-south Kohen (-35, 19.6); each takes his height from the real surface via WalkGround.
      const throwSpots: readonly [number, number][] = [
        [-38.2, 21.8], [-32.5, 21.8], [-30.5, 20.5], [-40.8, 22.4], [-24.5, 20.5], [-22.8, 22.0],
        [-37.5, 23.5], [-34.5, 24.0], [-31.5, 25.5], [-28.5, 24.5], [-40.5, 25.5], [-23.2, 26.0],
        [-36.5, 28.0], [-33.0, 28.5], [-29.5, 29.0], [-26.5, 29.0], [-34.5, 32.5], [-29.0, 33.0],
      ];
      // Second Temple Judean wool/linen mantle dyes so pilgrims read distinctly from pure-white Kohanim.
      const PILGRIM_DYE_TINTS: readonly [number, number, number][] = [
        [0.74, 0.62, 0.48], // muted warm earth / sandstone
        [0.92, 0.88, 0.78], // unbleached cream
        [0.54, 0.59, 0.67], // muted slate blue-grey
        [0.82, 0.68, 0.44], // soft Judean ochre
        [0.58, 0.63, 0.48], // quiet olive drab
        [0.70, 0.52, 0.44], // dusty terracotta clay
      ];
      const dyedClothGeos = new Map<string, THREE.BufferGeometry>();
      const applyPilgrimDye = (rig: StoryActorRig, idx: number): void => {
        const tint = PILGRIM_DYE_TINTS[idx % PILGRIM_DYE_TINTS.length]!;
        rig.root.traverse((obj) => {
          if (!(obj instanceof THREE.SkinnedMesh) || obj.material !== humanBank.clothMat) return;
          const srcGeo = obj.geometry;
          const colorAttr = srcGeo.getAttribute('color');
          if (!colorAttr) return;
          const key = `${srcGeo.uuid}:${idx % PILGRIM_DYE_TINTS.length}`;
          let dyed = dyedClothGeos.get(key);
          if (!dyed) {
            const cloned = srcGeo.clone();
            const c = cloned.getAttribute('color') as THREE.BufferAttribute;
            for (let k = 0; k < c.count; k++) {
              const r = c.getX(k), g = c.getY(k), b = c.getZ(k);
              // Tint only neutral bright linen/mantle vertices; leave skin, beards, leather & dyed stripes intact.
              if (b > 0.42 && g > 0.50 && r > 0.52 && (r - b) < 0.28) {
                c.setXYZ(k, r * tint[0], g * tint[1], b * tint[2]);
              }
            }
            c.needsUpdate = true;
            dyedClothGeos.set(key, cloned);
            addCleanup(() => cloned.dispose());
            dyed = cloned;
          }
          obj.geometry = dyed;
        });
      };
      const throwers = throwSpots.map(([px, pz], i) => {
        const rig = place('pilgrim_herodian', px, pz, -25.0, 12.0, 'hurl_esrog', {
          label: i === 2 ? { en: 'Pilgrims Hurling Esrogim', he: 'עולי הרגל רוגמים באתרוגים' } : undefined,
          phase: i * 0.43,
          dress: 'civilian_ezra',
        });
        applyPilgrimDye(rig, i);
        return rig;
      });
      // 1 InstancedMesh for all 18 green lulavim held in their left hands
      const { lulavInst, updateProps } = buildInstancedCrowdProps(mats, geo, throwers, false);
      group.add(lulavInst);
      sceneInstanced.push(lulavInst);

      // ONE single InstancedMesh for 36 synchronized held/flying/bouncing golden esrogim + 28 fallen esrogim (64 total, 1 draw call!)
      const THROW_FREQ = 0.85;
      const CYCLE_SEC = 1 / THROW_FREQ;
      const RELEASE_CYC = 0.44;
      const FLIGHT_SEC = 1.05;
      const BOUNCE_SEC = 0.40;
      const TOTAL_AIR_SEC = FLIGHT_SEC + BOUNCE_SEC;
      const flyingCount = throwers.length * 2;
      const fallenSpots: readonly [number, number, number, number][] = [
        // Fallen esrogim scattered atop the Mizbeach around the SW corner & horn
        [-26.2, altarTopY + 0.08, 12.9, 0.3], [-25.6, altarTopY + 0.08, 13.3, 1.1], [-24.8, altarTopY + 0.08, 12.6, 2.0],
        [-25.3, altarTopY + 0.08, 11.6, 0.7], [-24.1, altarTopY + 0.08, 11.9, 1.8], [-23.4, altarTopY + 0.08, 12.7, 2.5],
        [-26.0, altarTopY + 0.08, 11.0, 0.2], [-25.0, altarTopY + 0.08, 10.2, 1.4], [-23.8, altarTopY + 0.08, 10.1, 2.9],
        [-22.6, altarTopY + 0.08, 11.4, 0.9], [-24.5, altarTopY + 0.08, 13.4, 1.6], [-23.0, altarTopY + 0.08, 13.2, 2.2],
        [-26.4, altarTopY + 0.08, 11.9, 0.5], [-25.8, altarTopY + 0.08, 10.5, 1.9], [-22.1, altarTopY + 0.08, 12.9, 2.7],
        [-24.2, altarTopY + 0.08, 9.6, 1.0],
        // Fallen esrogim scattered on the Azarah stone pavement below (y = 16.12)
        [-29.2, 16.12, 17.5, 0.4], [-27.6, 16.12, 18.2, 1.3], [-25.8, 16.12, 17.8, 2.1],
        [-24.2, 16.12, 18.5, 0.8], [-31.0, 16.12, 18.8, 1.7], [-28.5, 16.12, 21.8, 2.4],
        [-32.2, 16.12, 22.4, 0.6], [-26.2, 16.12, 22.6, 1.5], [-30.0, 16.12, 26.2, 2.8],
        [-33.8, 16.12, 25.8, 1.1], [-27.4, 16.12, 27.0, 0.3], [-31.5, 16.12, 17.2, 2.0],
      ];
      // Esrogim lying on the pavement rest on the real surface (the side ramp lifts it to 16.8 near x -28..-24).
      const PAVEMENT_Y = 16.12;
      const fallenOnGround: readonly [number, number, number, number][] = fallenSpots.map(([fx, fy, fz, r]) =>
        fy === PAVEMENT_Y ? [fx, standAt(fx, fz)[1] + 0.08, fz, r] as const : [fx, fy, fz, r] as const);
      const totalEsrogim = flyingCount + fallenSpots.length;
      const esrogSwarm = new THREE.InstancedMesh(getEsrogGeo(geo), mats.esrog, totalEsrogim);
      esrogSwarm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      esrogSwarm.frustumCulled = false;
      group.add(esrogSwarm);
      sceneInstanced.push(esrogSwarm);

      // Compute exact world-space release hand position for each thrower at RELEASE_CYC
      const releaseHandsM = throwers.map((tr) => {
        tr.torso.rotation.set(0.12, 0, 0);
        tr.rightArm.rotation.set(-2.185, 0, 0);
        tr.rightForearm.rotation.set(-0.35, 0, 0);
        tr.root.updateMatrixWorld(true);
        const posM = new THREE.Vector3();
        getForearmPalmWorldPos(tr.rightForearm, posM);
        return posM;
      });

      // Deterministic per-esrog ballistic flight specs from exact throwing hands -> SW corner & Kohen Gadol -> Mizbeach top
      const flights = Array.from({ length: flyingCount }, (_, idx) => {
        const throwerIdx = idx >> 1;
        const slot = idx & 1;
        const p0M = releaseHandsM[throwerIdx]!;
        const s1 = Math.sin(idx * 12.9898) * 43758.5453;
        const r1 = s1 - Math.floor(s1);
        const s2 = Math.sin((idx + 17) * 78.233) * 43758.5453;
        const r2 = s2 - Math.floor(s2);
        const s3 = Math.sin((idx + 53) * 39.346) * 43758.5453;
        const r3 = s3 - Math.floor(s3);
        const aimHorn = idx % 5 === 0;
        const tx = aimHorn ? -26.4 + (r1 - 0.5) * 0.6 : -24.5 + (r1 - 0.5) * 3.0;
        const ty = altarTopY + (aimHorn ? 0.6 + r2 * 0.6 : 0.8 + r2 * 2.2);
        const tz = aimHorn ? 13.3 + (r3 - 0.5) * 0.6 : 11.6 + (r3 - 0.5) * 2.4;
        // Clamp bounce landing strictly onto the Mizbeach top (x in [-26.6, -21.3], z in [9.2, 13.6])
        const bx = THREE.MathUtils.clamp(tx + (aimHorn ? 0.6 + r2 * 1.4 : (r1 - 0.3) * 2.2), -26.6, -21.3);
        const bz = THREE.MathUtils.clamp(tz + (aimHorn ? -(0.6 + r3 * 1.4) : (r3 - 0.5) * 2.0), 9.2, 13.6);
        return {
          throwerIdx,
          slot,
          x0: p0M.x / AMAH,
          y0: p0M.y / AMAH,
          z0: p0M.z / AMAH,
          x1: tx, y1: ty, z1: tz,
          bx, bz,
          apex: 4.5 + r2 * 3.8, // arc height in amos above chord
          spinX: 6.5 + r1 * 6.0,
          spinZ: 5.0 + r3 * 6.5,
          restRotY: r2 * Math.PI * 2,
        };
      });

      // Set static matrices for the 28 fallen esrogim once (realistic citron scale ~55% smaller)
      for (let j = 0; j < fallenSpots.length; j++) {
        const [fx, fy, fz, rotY] = fallenOnGround[j]!;
        _partQuat.setFromEuler(_partEuler.set(Math.PI * 0.48, rotY, 0.2));
        _partMat.compose(_partPos.set(fx * AMAH, (fy - 0.03) * AMAH, fz * AMAH), _partQuat, _partScale.set(0.48, 0.48, 0.48));
        esrogSwarm.setMatrixAt(flyingCount + j, _partMat);
      }

      fxUpdate = (elapsed) => {
        updateProps(elapsed);
        for (let idx = 0; idx < flyingCount; idx++) {
          const f = flights[idx]!;
          const tr = throwers[f.throwerIdx]!;
          const cycleFloat = (elapsed + tr.phase) * THROW_FREQ;
          const currK = Math.floor(cycleFloat);
          const cyc = cycleFloat - currK;

          if ((currK & 1) === f.slot && cyc < RELEASE_CYC) {
            // Held inside the thrower's right hand during wind-up & release stroke
            getForearmPalmWorldPos(tr.rightForearm, _partPos);
            _partQuat.setFromEuler(_partEuler.set(0.3, tr.baseYaw + 0.3, 0.15, 'YXZ'));
            _partMat.compose(_partPos, _partQuat, _partScale.set(0.46, 0.46, 0.46));
            esrogSwarm.setMatrixAt(idx, _partMat);
            continue;
          }

          const k = (currK & 1) === f.slot ? currK : currK - 1;
          const age = (cycleFloat - (k + RELEASE_CYC)) * CYCLE_SEC;

          if (age < FLIGHT_SEC) {
            const p = age / FLIGHT_SEC;
            const x = THREE.MathUtils.lerp(f.x0, f.x1, p);
            const z = THREE.MathUtils.lerp(f.z0, f.z1, p);
            const y = THREE.MathUtils.lerp(f.y0, f.y1, p) + 4 * f.apex * p * (1 - p);
            const spinT = elapsed + idx * 0.17;
            _partQuat.setFromEuler(_partEuler.set(spinT * f.spinX, spinT * 3.1, spinT * f.spinZ));
            _partMat.compose(_partPos.set(x * AMAH, y * AMAH, z * AMAH), _partQuat, _partScale.set(0.52, 0.52, 0.52));
          } else if (age < TOTAL_AIR_SEC) {
            const b = (age - FLIGHT_SEC) / BOUNCE_SEC;
            const x = THREE.MathUtils.lerp(f.x1, f.bx, b);
            const z = THREE.MathUtils.lerp(f.z1, f.bz, b);
            const y = THREE.MathUtils.lerp(f.y1, altarTopY + 0.08, b) + 1.45 * b * (1 - b);
            const spinT = elapsed + idx * 0.17;
            _partQuat.setFromEuler(_partEuler.set(spinT * f.spinX * 0.5, f.restRotY, spinT * f.spinZ * 0.5));
            _partMat.compose(_partPos.set(x * AMAH, y * AMAH, z * AMAH), _partQuat, _partScale.set(0.50, 0.50, 0.50));
          } else {
            // Settled squarely on the Mizbeach stone surface before the thrower's next cycle
            _partQuat.setFromEuler(_partEuler.set(Math.PI * 0.48, f.restRotY, 0.2));
            _partMat.compose(_partPos.set(f.bx * AMAH, (altarTopY + 0.05) * AMAH, f.bz * AMAH), _partQuat, _partScale.set(0.48, 0.48, 0.48));
          }
          esrogSwarm.setMatrixAt(idx, _partMat);
        }
        esrogSwarm.instanceMatrix.needsUpdate = true;
      };
      update(0, 0);
      return;
    }

    if (sceneId === 'esrog_salt_horn') {
      // Silver Sefalim + SW horn patched with a gleaming white crystalline block of Sodom salt!
      const sefalim = buildSefalimPair(mats, geo);
      putObj(sefalim, -25.0, 12.25, 0, altarTopY + 0.02);

      const saltHorn = buildSwHornPatch(mats, geo, true);
      putObj(saltHorn, -26.5, 13.5, 0, altarTopY);
      labels.push({
        id: 'sodom-salt-horn',
        text: { en: 'Lump of Sodom Salt (Honor of the Altar)', he: 'בול של מלח — מפני כבוד המזבח' },
        target: saltHorn,
        yOffsetM: 0.52,
      });

      const repairer = place('kohen_white', -26.2, 10.6, -26.5, 13.5, 'tend_menorah', {
        label: { en: 'Kohanim Honoring the Mizbeach', he: 'כהנים מניחים בול של מלח בקרן' },
        fixedY: altarTopY,
      });

      // Faithful Kohen #2 raising the golden flask HIGH ("Hagbah Yadecha!") pouring into the silver bowl!
      const faithfulPourer = place('kohen_white', -23.1, 10.6, -25.0, 12.25, 'hold_flask_high', {
        label: { en: '“Hagbah Yadecha!” — Hands Raised High', he: '״הגבה ידך!״ — ניסוך המים בגלוי' },
        fixedY: altarTopY,
      });
      const raisedFlask = buildGoldenFlaskProp(mats, geo);
      raisedFlask.rotation.x = Math.PI * 0.38;
      faithfulPourer.handHold.add(raisedFlask);

      // Clean shimmering arc of living water pouring openly into the western silver bowl (1 InstancedMesh)
      const pourDrops = 10;
      const pourInst = new THREE.InstancedMesh(geo.sphere(0.05, 6, 5), mats.waterSpark, pourDrops);
      pourInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      pourInst.frustumCulled = false;
      group.add(pourInst);
      sceneInstanced.push(pourInst);

      // 10 united pilgrims below in the Azarah raising lulavim & esrogim in harmony!
      const crowdSpots: readonly [number, number][] = [
        [-35.5, 20.5], [-32.5, 21.0], [-29.5, 21.5], [-38.5, 22.5], [-24.0, 22.0],
        [-35.0, 25.5], [-31.5, 26.0], [-28.5, 26.5], [-38.5, 27.5], [-33.0, 29.5],
      ];
      // The side ramp lifts the surface to about 16.8 near x -28..-25 (z 20–27): two pilgrims moved west of x = -31,
      // and every pilgrim takes his height from the real ground instead of a fixed 16.04.
      const pilgrims = crowdSpots.map(([px, pz]) =>
        place('pilgrim_herodian', px, pz, -25.0, 12.5, 'cheer', { dress: 'civilian_ezra' }),
      );
      const { lulavInst, esrogInst, updateProps } = buildInstancedCrowdProps(mats, geo, pilgrims, true);
      group.add(lulavInst);
      sceneInstanced.push(lulavInst);
      if (esrogInst) {
        group.add(esrogInst);
        sceneInstanced.push(esrogInst);
      }

      const pourStart = new THREE.Vector3(-23.9 * AMAH, altarTopY * AMAH + 1.92, 11.45 * AMAH);
      const pourEnd = new THREE.Vector3(-25.0 * AMAH, altarTopY * AMAH + 0.44, 12.25 * AMAH);
      const saltBlock = saltHorn.getObjectByName('sodom-salt-block');
      fxUpdate = (elapsed, sceneElapsed) => {
        // Cut to a later, valid service only once the undamaged horn is visible again.
        const restored = sceneElapsed >= 6;
        saltHorn.visible = repairer.root.visible = !restored;
        pourInst.visible = faithfulPourer.root.visible = restored;
        updateProps(elapsed);
        _partQuat.identity();
        for (let i = 0; i < pourDrops; i++) {
          const u = (elapsed * 1.7 + i / pourDrops) % 1;
          const x = THREE.MathUtils.lerp(pourStart.x, pourEnd.x, u);
          const z = THREE.MathUtils.lerp(pourStart.z, pourEnd.z, u);
          const y = THREE.MathUtils.lerp(pourStart.y, pourEnd.y, u * u);
          const sc = 0.72 + 0.38 * Math.sin(u * Math.PI);
          _partMat.compose(_partPos.set(x, y, z), _partQuat, _partScale.set(sc * 0.8, sc * 1.3, sc * 0.8));
          pourInst.setMatrixAt(i, _partMat);
        }
        pourInst.instanceMatrix.needsUpdate = true;
        if (saltBlock) {
          const shimmer = 1.0 + 0.03 * Math.sin(elapsed * 3.5);
          saltBlock.scale.setScalar(shimmer);
        }
      };
      update(0, 0);
      return;
    }

    // -----------------------------------------------------------------------
    // STORY 7: Crowning Seven-Year-Old King Yoash in the Azarah (Melachim II 11–12)
    // -----------------------------------------------------------------------
    if (sceneId === 'yoash_hidden') {
      // Suppress ambient Ulam Kohanim between Yachin & Boaz (matches yoash_crowned).
      replaceExhibits('Bayis Rishon', 'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2', 'service-1', 'service--1', 'blessing-1', 'blessing--1');
      // Yehoyada HaKohen Gadol & Yehosheva quietly protecting young Yoash near the north side-chamber
      place('elder_kohen_gadol', -34.2, -9.2, -32.2, -8.4, 'bless', {
        label: { en: 'Yehoyada HaKohen Gadol', he: 'יהוידע הכהן הגדול' },
        fixedY: 0,
      });
      place('woman_shiloh', -35.6, -7.8, -32.2, -8.4, 'daven', {
        label: { en: 'Yehosheva Daughter of the King', he: 'יהושבע בת המלך' },
        fixedY: 0,
      });
      place('child_shmuel', -32.4, -8.4, -34.2, -9.2, 'idle', {
        label: { en: 'Young Yoash (Hidden 6 Years)', he: 'יואש הנער במחבוא' },
        fixedY: 0,
      });
      // Two faithful Levi watchmen flanking the entrance cleanly outside the camera-to-Yoash sightline
      const g1 = place('levi_choir', -28.0, -14.2, -22.0, -14.0, 'hold_spear', { fixedY: 0 });
      const s1 = buildSpearProp(mats, geo);
      g1.handHold.add(s1);
      staffed.push({ rig: g1, staff: s1, footOffset: 0.375, minLift: -0.9 });
      const g2 = place('levi_choir', -29.2, -4.6, -22.0, -5.0, 'hold_spear', { fixedY: 0 });
      const s2 = buildSpearProp(mats, geo);
      g2.handHold.add(s2);
      staffed.push({ rig: g2, staff: s2, footOffset: 0.375, minLift: -0.9 });
      return;
    }

    if (sceneId === 'yoash_guards') {
      // Yehoyada directing the semicircle of Levi guards armed with King David's spears & gilded shields
      place('elder_kohen_gadol', 2.0, 0, 8.0, 0, 'speak_joy', {
        label: { en: 'Yehoyada Arms the Divisions', he: 'יהוידע מפקיד את משמרות הלוויים' },
        fixedY: 0,
      });
      const guardAngles = [-1.45, -1.05, -0.68, -0.32, 0.32, 0.68, 1.05, 1.45];
      guardAngles.forEach((ang, idx) => {
        const gx = 2 + Math.cos(ang) * 11.5;
        const gz = Math.sin(ang) * 11.5;
        const guard = place('levi_choir', gx, gz, gx + Math.cos(ang) * 4, gz + Math.sin(ang) * 4, 'hold_spear', {
          label: idx === 2 ? { en: 'Levi’im with King David’s Spears & Shields', he: 'לוויים בחניתות ושלטי דוד המלך' } : undefined,
          fixedY: 0,
        });
        const spear = buildSpearProp(mats, geo);
        guard.handHold.add(spear);
        staffed.push({ rig: guard, staff: spear, footOffset: 0.375, minLift: -0.9 });
        const shield = buildShieldProp(mats, geo);
        shield.position.set(0.08, -0.05, 0.14);
        guard.leftForearm.add(shield);
      });
      return;
    }

    if (sceneId === 'yoash_crowned') {
      // Suppress ambient altar Kohanim so none peeks behind the golden wall during the crowning.
      replaceExhibits('Bayis Rishon', 'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2', 'service-1', 'service--1');

      // Sculpted limestone & bronze-collared royal crowning pillar (HaAmud) beside seven-year-old Yoash in the Azarah
      const pillarGroup = buildRoyalPillarProp(mats, geo);
      putObj(pillarGroup, 2.6, -1.6, 0, 0);

      const yoash = place('child_shmuel', 4.0, 0.0, 12.0, 0.0, 'idle', {
        label: { en: 'King Yoash (Age 7)', he: 'יואש המלך בן שבע' },
        labelYOffsetM: 1.55,
        fixedY: 0,
      });
      const crownOnHead = buildRoyalCrownProp(mats, geo);
      crownOnHead.position.set(0, 0.24, 0);
      yoash.head.add(crownOnHead);
      // The Sefer Torah (HaEidus, II Melachim 11:12) cradled directly against Yoash's chest in both hands
      const seferTorah = buildSeferTorahProp(mats, geo);
      seferTorah.scale.setScalar(0.84);
      seferTorah.position.set(0, -0.02, 0.23);
      seferTorah.rotation.set(-0.18, 0, 0);
      yoash.torso.add(seferTorah);
      fxUpdate = (t) => {
        const breath = Math.sin(t * 2.1) * 0.025;
        yoash.leftArm.rotation.set(-0.62 + breath, 0, -0.26);
        yoash.rightArm.rotation.set(-0.62 + breath, 0, 0.26);
        yoash.leftForearm.rotation.set(-0.92, 0, -0.28);
        yoash.rightForearm.rotation.set(-0.92, 0, 0.28);
      };

      place('elder_kohen_gadol', 2.4, 1.1, 4.0, 0.0, 'bless', {
        label: { en: 'Yehoyada Crowns & Anoints Yoash', he: 'יהוידע ממליך ומושח את יואש' },
        labelYOffsetM: 2.14,
        fixedY: 0,
      });

      // Two Kohanim sounding silver trumpets aligned cleanly to their lips beside the new king
      for (const tz of [-3.6, 3.6] as const) {
        const trumpeter = place('kohen_white', 3.4, tz, 12.0, tz, 'blow_trumpet', {
          label: tz < 0 ? { en: 'Silver Trumpets: “Yechi HaMelech!”', he: 'חצוצרות: ״יחי המלך!״' } : undefined,
          labelYOffsetM: 1.88,
          fixedY: 0,
        });
        trumpeter.head.add(buildLipTrumpetProp(mats, geo));
      }

      // Cheering Israelite crowd with Biblical robe/turban dye variation, varied gestures & staggered phases
      const BIBLICAL_DYES: readonly (readonly [number, number, number])[] = [
        [0.92, 0.86, 0.72], // natural fleece cream
        [0.44, 0.58, 0.78], // muted techeiles blue
        [0.78, 0.62, 0.36], // warm ochre wool
        [0.54, 0.60, 0.44], // desert olive sage
        [0.74, 0.48, 0.38], // terracotta clay
        [0.62, 0.48, 0.36], // cedar brown
        [0.84, 0.76, 0.58], // sandstone linen
        [0.56, 0.40, 0.50], // muted wine-plum
      ];
      const yoashDyedGeos = new Map<string, THREE.BufferGeometry>();
      const applyYoashCrowdDye = (rig: StoryActorRig, idx: number): void => {
        const tint = BIBLICAL_DYES[idx % BIBLICAL_DYES.length]!;
        rig.root.traverse((obj) => {
          if (!(obj instanceof THREE.SkinnedMesh) || obj.material !== humanBank.clothMat) return;
          const srcGeo = obj.geometry;
          const colorAttr = srcGeo.getAttribute('color');
          if (!colorAttr) return;
          const key = `${srcGeo.uuid}:${idx % BIBLICAL_DYES.length}`;
          let dyed = yoashDyedGeos.get(key);
          if (!dyed) {
            const cloned = srcGeo.clone();
            const c = cloned.getAttribute('color') as THREE.BufferAttribute;
            for (let k = 0; k < c.count; k++) {
              const r = c.getX(k), g = c.getY(k), b = c.getZ(k);
              // Recolor garment/turban cloth while keeping skin tones warm and natural.
              const isRobe = r > 0.25 && (r - g > 0.14 || (r > 0.50 && g > 0.46 && b > 0.36));
              if (isRobe) {
                const lum = Math.max(0.45, Math.min(1.05, 0.30 * r + 0.58 * g + 0.12 * b));
                c.setXYZ(k, lum * tint[0] * 1.15, lum * tint[1] * 1.15, lum * tint[2] * 1.15);
              }
            }
            c.needsUpdate = true;
            yoashDyedGeos.set(key, cloned);
            addCleanup(() => cloned.dispose());
            dyed = cloned;
          }
          obj.geometry = dyed;
        });
      };
      const crowd: readonly [number, number][] = [
        [10.2, -5.2], [11.5, -2.4], [11.8, 0.5], [11.2, 3.4], [10.0, 6.0],
        [14.0, -4.0], [14.6, -0.8], [14.2, 2.6],
      ];
      const crowdActions: readonly ActorAction[] = ['cheer', 'speak_joy', 'cheer', 'pray_arms_up'];
      crowd.forEach(([cx, cz], idx) => {
        const rig = place('pilgrim_biblical', cx, cz, 4.0, 0.0, crowdActions[idx % crowdActions.length]!, {
          fixedY: 0,
          phase: idx * 1.73 + 0.4,
        });
        applyYoashCrowdDye(rig, idx);
      });
      return;
    }

    if (sceneId === 'yoash_chest') {
      // Bored wooden treasury chest beside the right side of the Altar (II Melachim 12:10)
      const chest = buildYoashChestProp(mats, geo);
      putObj(chest, 2.0, 8.2, 0.3, 0);
      labels.push({
        id: 'yoash-chest',
        text: { en: 'King Yoash’s Bored Treasury Chest', he: 'ארון העץ המנוקב לבדק הבית' },
        target: chest,
        yOffsetM: 1.35,
      });

      place('king_shlomo', 2.9, 6.9, 4.5, 8.6, 'speak_joy', {
        label: { en: 'King Yoash Overseeing Temple Repairs', he: 'המלך יואש מפקח על בדק הבית' },
        fixedY: 0,
      });
      place('kohen_white', 2.2, 5.0, 2.0, 8.2, 'idle', {
        label: { en: 'Doorway-Keeping Kohanim', he: 'הכהנים שומרי הסף' },
        fixedY: 0,
      });

      // Joyful Judah pilgrims walking up to drop silver coins into the bored chest
      place('pilgrim_biblical', 4.6, 9.2, 2.0, 8.2, 'tenufah', { fixedY: 0 });
      place('pilgrim_biblical', 7.4, 10.6, 2.0, 8.2, 'walk', { walkTo: [5.9, 9.7], walkDur: 9, fixedY: 0 });
      place('pilgrim_biblical', 9.8, 12.2, 2.0, 8.2, 'walk', { walkTo: [7.4, 11.4], walkDur: 10, fixedY: 0 });
      place('pilgrim_biblical', 6.2, 13.0, 2.0, 8.2, 'cheer', { fixedY: 0 });
      return;
    }

    // -----------------------------------------------------------------------
    // STORY 8: Rabban Shimon ben Gamliel & The Eight Torches (Sukkah 51a–53a)
    // -----------------------------------------------------------------------
    if (sceneId === 'shohevah_lamps') {
      // Four towering golden lampstands in Ezras Nashim (floor y = 6.04) with animated flames
      const lampSpots: readonly [number, number][] = [
        [68, -14], [68, 14], [86, -14], [86, 14],
      ];
      const allFlames: THREE.Object3D[] = [];
      lampSpots.forEach(([lx, lz], idx) => {
        const lamp = buildGoldenLampstandProp(mats, geo, 14);
        putObj(lamp.group, lx, lz, idx * 0.4, 6.04);
        allFlames.push(...lamp.flames);
        if (idx === 0) {
          labels.push({
            id: 'shohevah-lampstand',
            text: { en: 'Golden Lampstands & Oil Ladders', he: 'מנורות הזהב הענקיות בעזרת נשים' },
            target: lamp.group,
            yOffsetM: 6.8,
          });
        }
        // Young Kohen tending oil pitcher at the foot of each ladder
        place('kohen_white', lx, lz + 4.4, lx, lz, 'hold_flask_high', {
          label: idx === 2 ? { en: 'Young Kohanim with 120-Log Oil Pitchers', he: 'פרחי כהונה בכדי השמן' } : undefined,
          labelYOffsetM: idx === 2 ? 1.85 : undefined,
          fixedY: 6.04,
        });
      });

      // Joyful nocturnal crowd filling Ezras Nashim in golden light
      const dancers: readonly [number, number][] = [
        [77, -6], [77, 6], [73, 0], [82, 0], [92, -5], [92, 5],
      ];
      const heldTorches: { hand: THREE.Group; torch: THREE.Group }[] = [];
      for (const [dx, dz] of dancers) {
        const p = place('pilgrim_herodian', dx, dz, 77, 0, 'cheer', { fixedY: 6.04 });
        const torch = buildFlamingTorchProp(mats, geo);
        torch.group.rotation.x = Math.PI;
        p.handHold.add(torch.group);
        heldTorches.push({ hand: p.handHold, torch: torch.group });
        allFlames.push(torch.flame);
      }

      fxUpdate = (elapsed) => {
        for (const { hand, torch } of heldTorches) {
          hand.getWorldQuaternion(_qHand);
          torch.quaternion.copy(_qHand).invert();
        }
        for (let i = 0; i < allFlames.length; i++) {
          const f = allFlames[i]!;
          const pulse = 0.88 + 0.24 * Math.sin(elapsed * 8.5 + i * 1.7);
          f.scale.set(0.92 + 0.14 * Math.cos(elapsed * 6.2 + i), pulse, 0.92 + 0.14 * Math.sin(elapsed * 7.1 + i));
        }
      };
      fxUpdate(0, 0);
      return;
    }

    if (sceneId === 'shohevah_torches') {
      // Rabban Shimon ben Gamliel juggling EIGHT flaming torches in Ezras Nashim (Sukkah 53a)!
      const lampA = buildGoldenLampstandProp(mats, geo, 14);
      putObj(lampA.group, 66, -15, 0.2, 6.04);
      const lampB = buildGoldenLampstandProp(mats, geo, 14);
      putObj(lampB.group, 66, 15, 0.7, 6.04);

      place('tanna_sage', 78, 0, 90, 0, 'juggle_torches', {
        label: { en: 'Rabban Shimon ben Gamliel (8 Torches)', he: 'רבן שמעון בן גמליאל — שמונה אבוקות' },
        fixedY: 6.04,
      });

      // Surrounding Chassidim & Anshei Ma'aseh dancing with torches in a semicircle
      const ringSpots: readonly [number, number][] = [
        [74, -8.5], [79, -9.2], [84, -7.8], [74, 8.5], [79, 9.2], [84, 7.8],
      ];
      const staticFlames: THREE.Object3D[] = [...lampA.flames, ...lampB.flames];
      const heldTorches: { hand: THREE.Group; torch: THREE.Group }[] = [];
      ringSpots.forEach(([rx, rz], idx) => {
        const sage = place('tanna_sage', rx, rz, 78, 0, idx % 3 === 1 ? 'speak_joy' : 'cheer', {
          label: idx === 0 ? { en: 'Chassidim & Men of Deeds', he: 'חסידים ואנשי מעשה מרקדים' } : undefined,
          phase: idx * 1.63 + 0.35,
          fixedY: 6.04,
        });
        const tr = buildFlamingTorchProp(mats, geo);
        tr.group.rotation.x = Math.PI;
        sage.handHold.add(tr.group);
        heldTorches.push({ hand: sage.handHold, torch: tr.group });
        staticFlames.push(tr.flame);
      });

      // 8 live flying torches in smooth non-colliding figure-eight parabolic juggling arcs (shaft + outer amber teardrop + white-gold core)
      const torchCount = 8;
      const shaftInst = new THREE.InstancedMesh(geo.cyl(0.024, 0.018, 0.56, 7), mats.wood, torchCount);
      const outerFlameGeo = geo.get('lathe:torch-flame-outer', () => new THREE.LatheGeometry([
        new THREE.Vector2(0.004, 0.0),
        new THREE.Vector2(0.052, 0.03),
        new THREE.Vector2(0.072, 0.085),
        new THREE.Vector2(0.058, 0.155),
        new THREE.Vector2(0.028, 0.23),
        new THREE.Vector2(0.002, 0.29),
      ], 10));
      const coreFlameGeo = geo.get('lathe:torch-flame-core', () => new THREE.LatheGeometry([
        new THREE.Vector2(0.003, 0.005),
        new THREE.Vector2(0.032, 0.025),
        new THREE.Vector2(0.04, 0.065),
        new THREE.Vector2(0.028, 0.115),
        new THREE.Vector2(0.002, 0.175),
      ], 10));
      const flameInst = new THREE.InstancedMesh(outerFlameGeo, mats.fireOuter, torchCount);
      const flameCoreInst = new THREE.InstancedMesh(coreFlameGeo, mats.fireCore, torchCount);
      shaftInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      flameInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      flameCoreInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      shaftInst.frustumCulled = false;
      flameInst.frustumCulled = false;
      flameCoreInst.frustumCulled = false;
      group.add(shaftInst, flameInst, flameCoreInst);
      sceneInstanced.push(shaftInst, flameInst, flameCoreInst);

      const centerX = 78.4 * AMAH;
      const baseY = 6.04 * AMAH + 1.35;
      const centerZ = 0;

      fxUpdate = (elapsed) => {
        for (const { hand, torch } of heldTorches) {
          hand.getWorldQuaternion(_qHand);
          torch.quaternion.copy(_qHand).invert();
        }
        for (let i = 0; i < staticFlames.length; i++) {
          const f = staticFlames[i]!;
          f.scale.setScalar(0.90 + 0.18 * Math.sin(elapsed * 8.2 + i * 1.4));
        }
        for (let i = 0; i < torchCount; i++) {
          // Staggered phase keeps all 8 torches strictly separated in mid-air ("never touching one another")
          const u = ((elapsed * 0.62) + i / torchCount) % 1;
          const dir = i % 2 === 0 ? 1 : -1;
          const arcZ = THREE.MathUtils.lerp(-0.52 * dir, 0.52 * dir, u);
          const arcY = baseY + 4 * 2.35 * u * (1 - u);
          const arcX = centerX + 0.34 + 0.18 * Math.sin(u * Math.PI * 2 + i);
          const spin = elapsed * 5.8 * dir + i * 1.1;
          _partQuat.setFromEuler(_partEuler.set(spin, 0, 0.25 * dir));
          _partMat.compose(_partPos.set(arcX, arcY, centerZ + arcZ), _partQuat, _partScale.set(1, 1, 1));
          shaftInst.setMatrixAt(i, _partMat);

          // Sculpted teardrop flame (outer amber + inner white-gold core) sits cleanly at the top tip of each spinning torch
          const tipOffset = new THREE.Vector3(0, 0.27, 0).applyQuaternion(_partQuat);
          const fScale = 1.05 + 0.26 * Math.sin(elapsed * 12 + i * 2.1);
          _partQuat.identity();
          _partMat.compose(_partPos.set(arcX + tipOffset.x, arcY + tipOffset.y, centerZ + arcZ + tipOffset.z), _partQuat, _partScale.set(fScale, fScale * 1.18, fScale));
          flameInst.setMatrixAt(i, _partMat);
          _partMat.compose(_partPos.set(arcX + tipOffset.x, arcY + tipOffset.y + 0.015, centerZ + arcZ + tipOffset.z), _partQuat, _partScale.set(fScale * 0.92, fScale * 1.12, fScale * 0.92));
          flameCoreInst.setMatrixAt(i, _partMat);
        }
        shaftInst.instanceMatrix.needsUpdate = true;
        flameInst.instanceMatrix.needsUpdate = true;
        flameCoreInst.instanceMatrix.needsUpdate = true;
      };
      fxUpdate(0, 0);
      return;
    }

    if (sceneId === 'shohevah_steps') {
      // The ambient Levi'im of the Herodian Ezras Nashim steps stand on the same treads as this scene's choir; hide them.
      replaceExhibits('Bayis Sheni', 'music--1-0', 'music--1-1', 'music--1-2', 'music-1-0', 'music-1-1', 'music-1-2');
      // Levitical orchestra on the 15 semicircular steps (Shir HaMa'alos) descending from Nikanor Gate
      // The half-circle is centred on the Nikanor gate sill (x = 28, ezrasNashim floor 6) with its outer step at radius
      // 13.05; each half-amah step rises toward the gate (`nikanorSteps` in flythrough.ts, Middos 2:5).
      const NIKANOR_X = 28;
      const NIKANOR_R = 13.05;
      const stepTop = (r: number): number => 6 + 0.5 * THREE.MathUtils.clamp(1 + Math.floor((NIKANOR_R - r) * 2), 0, 15);
      const stepRows: readonly { r: number; angles: readonly number[] }[] = [
        { r: 12.2, angles: [-0.95, -0.52, -0.15, 0.22, 0.60, 0.98] },
        { r: 9.2, angles: [-0.82, -0.34, 0.16, 0.68] },
      ];
      let firstLabeled = false;
      for (const row of stepRows) {
        row.angles.forEach((a, idx) => {
          const lx = NIKANOR_X + Math.cos(a) * row.r;
          const lz = Math.sin(a) * row.r;
          const playsTrumpet = idx % 3 === 2;
          const levi = place('levi_choir', lx, lz, 70, 0, playsTrumpet ? 'blow_trumpet' : 'play_harp', {
            label: !firstLabeled ? { en: 'Levi’im Singing 15 Shir HaMa’alos', he: 'לוויים על חמש עשרה המעלות' } : undefined,
            fixedY: stepTop(row.r),
          });
          firstLabeled = true;
          if (playsTrumpet) {
            levi.head.add(buildLipTrumpetProp(mats, geo));
          } else {
            levi.handHold.add(buildHarpProp(mats, geo));
          }
        });
      }
      // Crowd watching joyfully from Ezras Nashim below
      for (const [px, pz] of [[56, -7], [58, -2], [58, 3], [56, 8]] as const) {
        place('pilgrim_herodian', px, pz, 42, 0, 'cheer', { fixedY: 6.04 });
      }
      return;
    }

    if (sceneId === 'shohevah_dawn') {
      // Two Kohanim at the East Gate turning back west toward the Heichal ("Our eyes are unto Hashem!")
      for (const kz of [-2.4, 2.4] as const) {
        const k = place('kohen_white', 100, kz, 40, 0, 'blow_trumpet', { fixedY: 6.04 });
        k.head.add(buildLipTrumpetProp(mats, geo));
      }
      const dawnAnchor = new THREE.Object3D();
      dawnAnchor.position.set(100 * AMAH, 6.04 * AMAH, 0);
      group.add(dawnAnchor);
      labels.push({
        id: 'shohevah-dawn-label',
        text: { en: 'Dawn Trumpets: “Our Eyes Are Unto Hashem!”', he: 'תקיעות השחר: ״אנו ליה וליה עינינו!״' },
        target: dawnAnchor,
        yOffsetM: 1.92,
      });
      const dawnSpots: readonly (readonly [number, number, ActorAction, number])[] = [
        [92, -6, 'cheer', 0.4],
        [90, -2, 'pray_arms_up', 1.85],
        [90, 2, 'speak_joy', 3.1],
        [92, 6, 'cheer', 4.65],
      ];
      dawnSpots.forEach(([px, pz, action, phase]) => {
        const rig = place('pilgrim_herodian', px, pz, 40, 0, action, { fixedY: 6.04, phase });
        // Slight per-actor torso/arm variation so silhouettes never look cloned.
        if (action === 'pray_arms_up') {
          fxUpdate = (t) => {
            rig.leftArm.rotation.x = -2.05 + Math.sin(t * 1.5 + phase) * 0.12;
            rig.rightArm.rotation.x = -2.28 + Math.cos(t * 1.3 + phase) * 0.10;
            rig.leftForearm.rotation.x = -0.35;
            rig.rightForearm.rotation.x = -0.22;
          };
        }
      });
      return;
    }

    // -----------------------------------------------------------------------
    // STORY 9: The Chashmonaim Purify the Temple & The Oil Miracle (Shabbos 21b · Middos 1:6)
    // -----------------------------------------------------------------------
    if (sceneId === 'chanukah_stones') {
      // Defiled altar stones respectfully stored away in the northeast Beis HaMoked chamber
      const stones = buildDefiledStonesProp(mats, geo);
      putObj(stones, -25.5, -31.8, 0.2, 16.04);
      labels.push({
        id: 'chanukah-defiled-stones',
        text: { en: 'Defiled Altar Stones Stored in Beis HaMoked', he: 'אבני המזבח שנגנזו בבית המוקד' },
        target: stones,
        yOffsetM: 1.4,
      });
      place('elder_kohen_gadol', -22.2, -29.2, -25.5, -31.8, 'bless', {
        label: { en: 'Chashmonaim Kohanim Purifying the Azarah', he: 'כהני החשמונאים מטהרים את העזרה' },
        fixedY: 16.04,
      });
      place('kohen_white', -23.8, -31.0, -25.5, -31.8, 'tenufah', { fixedY: 16.04 });
      place('kohen_white', -27.4, -30.0, -25.5, -31.8, 'tenufah', { fixedY: 16.04 });
      place('kohen_white', -19.0, -28.0, -25.5, -31.8, 'walk', { walkTo: [-20.5, -29.5], walkDur: 9, fixedY: 16.04 });
      return;
    }

    if (sceneId === 'chanukah_cruse' || sceneId === 'chanukah_kindling') {
      replaceExhibits('Bayis Sheni before Herod', 'era_menorah_straight', 'era_menorah_curved', 'lamps', 'lights', 'bread', 'kohen_gadol_bigdei_zahav_incense_offering');
    }
    if (sceneId === 'chanukah_cruse') {
      // Unlit iron-and-tin Menorah inside the Heichal + Kohen discovering the single sealed oil cruse!
      const ironMenorah = buildIronSpitMenorahProp(mats, geo, false);
      putObj(ironMenorah.group, -98.2, 5.6, 0, 22.08);
      labels.push({
        id: 'iron-spit-menorah',
        text: { en: 'Menorah of Seven Iron Spits Overlaid with Tin', he: 'מנורת שבעה שפודין של ברזל מחופים בבדיל' },
        target: ironMenorah.group,
        yOffsetM: 1.95,
      });

      const finder = place('kohen_white', -96.4, 4.3, -92.0, 2.0, 'hold_flask_high', {
        label: { en: 'One Sealed Cruse of Pure Oil', he: 'פך שמן אחד חתום בחותם כהן גדול' },
        fixedY: 22.08,
      });
      const cruse = buildSealedCruseProp(mats, geo);
      // Counter-rotate handHold's raised-arm tilt so the amphora stays upright with its golden seal clearly visible on top.
      cruse.position.set(0.06, -0.02, 0.04);
      finder.handHold.add(cruse);

      place('elder_kohen_gadol', -95.4, 6.8, -96.4, 4.3, 'speak_joy', { fixedY: 22.08 });
      const keepCruseUpright = (): void => {
        finder.rightArm.rotation.z = -0.36;
        finder.handHold.updateWorldMatrix(true, false);
        finder.handHold.getWorldQuaternion(_qHand);
        cruse.quaternion.copy(_qHand).invert();
        cruse.position.copy(_vOff.set(0, 0.04, 0).applyQuaternion(cruse.quaternion));
      };
      keepCruseUpright();
      fxUpdate = () => keepCruseUpright();
      return;
    }

    if (sceneId === 'chanukah_kindling') {
      // Blazing 7-lamp iron-spit Menorah burning miraculously inside the Heichal
      const litMenorah = buildIronSpitMenorahProp(mats, geo, true);
      putObj(litMenorah.group, -98.2, 5.6, 0, 22.08);
      labels.push({
        id: 'chanukah-miracle-flames',
        text: { en: 'Eight Days of Miraculous Light', he: 'נס האור הדולק שמונה ימים' },
        target: litMenorah.group,
        yOffsetM: 1.95,
      });

      const kindler = place('kohen_white', -97.4, 4.4, -98.2, 5.6, 'tend_menorah', {
        label: { en: 'Kindling the Seven Lamps', he: 'הדלקת שבעת הנרות' },
        labelYOffsetM: 1.72,
        fixedY: 22.08,
      });
      const cruse = buildSealedCruseProp(mats, geo);
      kindler.handHold.add(cruse);
      const bystander = place('kohen_white', -96.6, 2.5, -98.2, 5.6, 'daven', { fixedY: 22.08 });

      // Gentle warm golden fill bounce scaled by vertex/map color (zero extra PointLights,
      // zero uniform emissive washout on vertexColors: true faces, beards, eyes, and sashes).
      const clonedMats = new Map<THREE.Material, THREE.MeshStandardMaterial>();
      const applyWarmBounce = (rig: StoryActorRig): void => {
        rig.root.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.Sprite) return;
          const list = Array.isArray(obj.material) ? obj.material : [obj.material];
          const next = list.map((mat) => {
            if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
            let copy = clonedMats.get(mat);
            if (!copy) {
              copy = mat.clone();
              copy.emissive.setHex(0x000000);
              copy.emissiveIntensity = 0;
              copy.defines = { ...copy.defines, TB_NO_POINT_LIGHTS: '' };
              copy.customProgramCacheKey = () => 'chanukah-warm-bounce';
              copy.onBeforeCompile = (shader) => {
                shader.fragmentShader = shader.fragmentShader.replace(
                  '#include <emissivemap_fragment>',
                  `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vec3(0.30, 0.19, 0.08);`,
                );
              };
              clonedMats.set(mat, copy);
              addCleanup(() => copy!.dispose());
            }
            return copy;
          });
          obj.material = Array.isArray(obj.material) ? next : next[0]!;
        });
      };
      applyWarmBounce(kindler);
      applyWarmBounce(bystander);

      const keepCruseUpright = (): void => {
        kindler.rightArm.rotation.z = -0.24;
        kindler.handHold.updateWorldMatrix(true, false);
        kindler.handHold.getWorldQuaternion(_qHand);
        cruse.quaternion.copy(_qHand).invert();
        cruse.position.copy(_vOff.set(0, -0.02, 0.03).applyQuaternion(cruse.quaternion));
      };

      fxUpdate = (elapsed) => {
        keepCruseUpright();
        for (let i = 0; i < litMenorah.flames.length; i++) {
          const f = litMenorah.flames[i]!;
          const pulse = 0.90 + 0.25 * Math.sin(elapsed * 9.0 + i * 1.3);
          f.scale.set(0.95 + 0.12 * Math.cos(elapsed * 6.5 + i), pulse, 0.95 + 0.12 * Math.sin(elapsed * 7.2 + i));
        }
      };
      fxUpdate(0, 0);
      return;
    }

    if (sceneId === 'chanukah_hallel') {
      // Suppress static era trumpet-Kohanim & entry Kohanim so zero duplicates overlap the Hallel choir.
      replaceExhibits('Bayis Sheni before Herod', 'silver-1', 'silver--1', 'entry-1', 'entry--1');
      // Joyful Hallel & Thanksgiving in the purified Azarah (Shabbos 21b). The Kohen and the Levi'im stand east of the
      // Mizbeach base (x -29..3) on the Kohanim's floor; the celebrating Yisraelim stand in Ezras Yisrael (x >= 14,
      // Keilim 1:8). Every actor takes his height from the real surface (`standAt`).
      place('elder_kohen_gadol', 6.0, 0, 14.0, 0, 'pray_arms_up', {
        label: { en: 'Hallel & Thanksgiving in the Purified Azarah', he: 'הלל והודאה בעזרה המטוהרת' },
      });
      for (const lz of [-7.2, -3.8, 3.8, 7.2] as const) {
        const levi = place('levi_choir', 8.4, lz, 14.0, lz, lz < 0 ? 'play_harp' : 'blow_trumpet', {
          label: lz === -7.2 ? { en: 'Levitical Orchestra & Hallel Choir', he: 'הלוויים בשירת ההלל' } : undefined,
        });
        if (lz < 0) levi.handHold.add(buildHarpProp(mats, geo));
        else levi.head.add(buildLipTrumpetProp(mats, geo));
      }
      const celebrants: readonly [number, number][] = [
        [14.8, -8.4], [16.8, -5.6], [15.2, -2.8], [17.0, 0.2], [15.2, 3.0], [16.8, 5.8], [14.8, 8.6],
      ];
      for (const [cx, cz] of celebrants) {
        place('pilgrim_herodian', cx, cz, 6.0, 0, 'cheer', { dress: 'civilian_ezra' });
      }
    }
  };

  const update = (elapsed: number, sceneElapsed: number): void => {
    SHARED_HUMAN_TIME.value = elapsed;
    if (!currentScene) return;

    for (const a of actors) {
      let walking = false;
      if (a.walkPath) {
        const u = Math.min(1, sceneElapsed / a.walkPath.dur);
        walking = u < 1;
        const wp = a.walkPath;
        let wx = THREE.MathUtils.lerp(wp.from[0], wp.to[0], u);
        let wz = THREE.MathUtils.lerp(wp.from[2], wp.to[2], u);
        if (wp.route) {
          const [rx, rz, yaw] = pointAlongRoute(wp.route.xz, wp.route.cum, u);
          wx = rx;
          wz = rz;
          a.root.rotation.y = yaw;
        }
        a.root.position.set(
          wx * AMAH,
          (currentScene === 'shimon_fire'
            ? sheniRampY(wz)
            : wp.heights
              ? sampleHeights(wp.heights, u)
              : THREE.MathUtils.lerp(wp.from[1], wp.to[1], u)) * AMAH,
          wz * AMAH,
        );
      }

      const t = elapsed + a.phase;
      // Reset neutral pose before applying action
      a.torso.rotation.set(0, 0, 0);
      a.torso.position.y = 0.82;
      a.head.rotation.set(0, 0, 0);
      a.leftLeg.rotation.set(0, 0, 0);
      a.rightLeg.rotation.set(0, 0, 0);
      a.leftLeg.position.y = HIP_PIVOT_Y;
      a.rightLeg.position.y = HIP_PIVOT_Y;
      a.leftArm.rotation.set(0, 0, 0);
      a.rightArm.rotation.set(0, 0, 0);
      a.leftForearm.rotation.set(-0.18, 0, 0);
      a.rightForearm.rotation.set(-0.18, 0, 0);

      if (walking) {
        const sw = Math.sin(t * 5.2) * 0.38;
        a.leftLeg.rotation.x = sw;
        a.rightLeg.rotation.x = -sw;
        a.leftArm.rotation.x = -sw * 0.7;
        a.rightArm.rotation.x = sw * 0.7;
        a.torso.position.y = 0.82 + Math.abs(Math.sin(t * 5.2)) * 0.03;
      }

      switch (a.action) {
        case 'daven':
          a.torso.rotation.x = 0.14 + Math.sin(t * 2.4) * 0.09;
          a.head.rotation.x = 0.12 + Math.sin(t * 2.4) * 0.06;
          a.leftArm.rotation.x = -0.55;
          a.rightArm.rotation.x = -0.55;
          a.leftForearm.rotation.x = -0.85;
          a.rightForearm.rotation.x = -0.85;
          a.leftArm.rotation.z = -0.22;
          a.rightArm.rotation.z = 0.22;
          break;
        case 'seated_watch':
          a.torso.position.y = 0.54;
          a.torso.rotation.x = 0.025 + Math.sin(t * 0.7) * 0.010;
          a.leftLeg.rotation.x = 0;
          a.rightLeg.rotation.x = 0;
          a.head.rotation.x = 0.05;
          a.head.rotation.y = 0.40 + Math.sin(t * 0.9) * 0.08;
          a.leftArm.rotation.x = -0.16;
          a.rightArm.rotation.x = -0.16;
          a.leftArm.rotation.z = 0.16;
          a.rightArm.rotation.z = -0.16;
          a.leftForearm.rotation.x = -1.30;
          a.rightForearm.rotation.x = -1.30;
          break;
        case 'seated_staff':
          // Zechariah 8:4: an elder seated on a limestone bench, one hand resting on a walking staff
          a.torso.position.y = 0.54;
          a.torso.rotation.x = 0.03 + Math.sin(t * 0.7) * 0.010;
          a.head.rotation.x = 0.04;
          a.head.rotation.y = Math.sin(t * 0.6) * 0.16;
          a.leftArm.rotation.x = -0.16;
          a.leftArm.rotation.z = 0.16;
          a.leftForearm.rotation.x = -1.30;
          a.rightArm.rotation.x = -0.46;
          a.rightArm.rotation.z = -0.10;
          a.rightForearm.rotation.x = -0.62;
          break;
        case 'comforted': {
          // Makkos 24b: grief eases into hope as Rabbi Akiva consoles ("Akiva, nichamtanu!")
          const k = THREE.MathUtils.smoothstep(sceneElapsed, 1.2, 8.5);
          const nod = Math.sin(t * 1.7) * 0.07 * k;
          a.torso.rotation.x = THREE.MathUtils.lerp(0.24, 0.02, k);
          a.head.rotation.x = THREE.MathUtils.lerp(0.34, -0.10, k) + nod;
          a.head.rotation.y = Math.sin(t * 0.8) * 0.06;
          a.rightArm.rotation.x = THREE.MathUtils.lerp(-1.1, -0.72, k);
          a.rightForearm.rotation.x = THREE.MathUtils.lerp(-1.25, -1.35, k);
          a.rightArm.rotation.z = THREE.MathUtils.lerp(0.22, 0.10, k);
          a.leftArm.rotation.x = THREE.MathUtils.lerp(0, -0.30, k);
          a.leftForearm.rotation.x = THREE.MathUtils.lerp(-0.18, -0.65, k);
          a.leftArm.rotation.z = THREE.MathUtils.lerp(0, 0.10, k);
          break;
        }
        case 'consoling':
          // Rabbi Akiva faces his colleagues, one open hand toward them, the other toward the eastern horizon
          a.torso.rotation.x = -0.03;
          a.head.rotation.x = -0.12 + Math.sin(t * 0.9) * 0.03;
          a.head.rotation.y = Math.sin(t * 0.7) * 0.10;
          a.rightArm.rotation.x = -1.25 + Math.sin(t * 1.4) * 0.07;
          a.rightForearm.rotation.x = -0.28;
          a.rightArm.rotation.z = -0.22;
          a.leftArm.rotation.x = -0.62 + Math.cos(t * 1.9) * 0.06;
          a.leftForearm.rotation.x = -0.95;
          a.leftArm.rotation.z = 0.16;
          break;
        case 'skip_play': {
          // Zechariah 8:5: children skipping and playing in the plazas (position & heading come from fxUpdate)
          const s = Math.sin(t * 7.2);
          a.leftLeg.rotation.x = s * 0.62;
          a.rightLeg.rotation.x = -s * 0.62;
          a.leftArm.rotation.x = -0.95 - s * 0.45;
          a.rightArm.rotation.x = -0.95 + s * 0.45;
          a.leftArm.rotation.z = 0.38;
          a.rightArm.rotation.z = -0.38;
          a.leftForearm.rotation.x = -0.35;
          a.rightForearm.rotation.x = -0.35;
          a.torso.position.y = 0.82 + Math.abs(Math.sin(t * 3.6)) * 0.07;
          a.head.rotation.y = Math.sin(t * 2.4) * 0.18;
          a.head.rotation.x = -0.08;
          break;
        }
        case 'bless':
          a.leftArm.rotation.x = -1.35 + Math.sin(t * 1.8) * 0.08;
          a.rightArm.rotation.x = -1.35 + Math.sin(t * 1.8) * 0.08;
          a.leftArm.rotation.z = 0.18;
          a.rightArm.rotation.z = -0.18;
          break;
        case 'pray_arms_up':
          // King Shlomo spreading his palms heavenward (Melachim I 8:22)
          a.leftArm.rotation.x = -2.35 + Math.sin(t * 1.4) * 0.08;
          a.rightArm.rotation.x = -2.35 + Math.sin(t * 1.4) * 0.08;
          a.leftArm.rotation.z = 0.32;
          a.rightArm.rotation.z = -0.32;
          a.head.rotation.x = -0.28;
          break;
        case 'prostrate':
          applyProstrationPose(a, THREE.MathUtils.smoothstep(sceneElapsed, 0.5, 2.3));
          break;
        case 'raise_right_lot':
          a.rightArm.rotation.x = -2.65 + Math.sin(t * 2.2) * 0.08;
          a.leftArm.rotation.x = -0.65;
          break;
        case 'cheer': {
          const seed = a.phase;
          const rate = 2.5 + (Math.sin(seed * 3.7) * 0.5 + 0.5) * 1.6;
          const style = Math.abs(Math.sin(seed * 2.13));
          const spread = 0.14 + style * 0.24;
          const lBase = style < 0.35 ? -1.45 : style < 0.7 ? -2.05 : -2.32;
          const rBase = style < 0.35 ? -2.18 : style < 0.7 ? -1.62 : -2.26;
          const waveL = Math.sin(t * rate + seed) * 0.24;
          const waveR = Math.cos(t * rate * 0.94 + seed * 1.4) * 0.24;
          a.leftArm.rotation.x = lBase + waveL;
          a.rightArm.rotation.x = rBase + waveR;
          a.leftArm.rotation.z = spread;
          a.rightArm.rotation.z = -spread;
          a.leftForearm.rotation.x = -0.22 - style * 0.52;
          a.rightForearm.rotation.x = -0.28 - (1 - style) * 0.45;
          a.head.rotation.x = -0.06 - 0.06 * Math.sin(t * rate + seed);
          a.torso.position.y = 0.82 + Math.abs(Math.sin(t * rate + seed * 0.8)) * (0.02 + style * 0.03);
          break;
        }
        case 'weep':
          a.torso.rotation.x = 0.24;
          a.head.rotation.x = 0.34;
          a.rightArm.rotation.x = -1.1;
          a.rightForearm.rotation.x = -1.25;
          a.rightArm.rotation.z = 0.22;
          break;
        case 'speak_joy':
          a.rightArm.rotation.x = -0.55 + Math.sin(t * 2.6) * 0.20;
          a.rightForearm.rotation.x = -0.75 + Math.sin(t * 2.6) * 0.16;
          a.leftArm.rotation.x = -0.35 + Math.cos(t * 2.1) * 0.12;
          a.leftForearm.rotation.x = -0.55;
          a.head.rotation.y = Math.sin(t * 1.5) * 0.12;
          break;
        case 'play_harp':
          a.leftArm.rotation.x = -0.65;
          a.leftForearm.rotation.x = -0.85;
          a.rightArm.rotation.x = -0.7 + Math.sin(t * 6.5) * 0.16;
          a.rightForearm.rotation.x = -0.95 + Math.cos(t * 6.5) * 0.20;
          break;
        case 'play_flute':
          a.leftArm.rotation.x = -0.85;
          a.leftForearm.rotation.x = -1.2;
          a.rightArm.rotation.x = -0.95;
          a.rightForearm.rotation.x = -1.25;
          a.head.rotation.z = Math.sin(t * 2.5) * 0.08;
          break;
        case 'blow_trumpet':
          // Converged two-handed grip supporting the lip-aligned silver Chatzotzrah shaft.
          a.rightArm.rotation.set(-1.70, 0, -0.20);
          a.rightForearm.rotation.set(-1.45, 0, 0.65);
          a.leftArm.rotation.set(-1.95, 0, 0.0);
          a.leftForearm.rotation.set(-0.40, 0, -0.40);
          a.head.rotation.x = -0.14;
          break;
        case 'carry_shoulder':
          a.rightArm.rotation.x = -1.25;
          a.rightForearm.rotation.x = -1.35;
          a.rightArm.rotation.z = 0.12;
          break;
        case 'tenufah':
          a.leftArm.rotation.x = -0.75 + Math.sin(t * 2.2) * 0.22;
          a.rightArm.rotation.x = -0.75 + Math.sin(t * 2.2) * 0.22;
          a.leftForearm.rotation.x = -0.75;
          a.rightForearm.rotation.x = -0.75;
          break;
        case 'tend_menorah':
          a.rightArm.rotation.x = -1.45 + Math.sin(t * 1.8) * 0.15;
          a.leftArm.rotation.x = -0.5;
          break;
        case 'pour_feet':
          // Sadducee Kohen Gadol deliberately lowering & tilting the golden flask down onto his own feet
          a.torso.rotation.x = 0.14;
          a.head.rotation.x = 0.24;
          a.rightArm.rotation.x = -0.72 + Math.sin(t * 2.0) * 0.05;
          a.rightForearm.rotation.x = -0.42;
          a.rightArm.rotation.z = -0.14;
          a.leftArm.rotation.x = -0.35;
          a.leftForearm.rotation.x = -0.45;
          break;
        case 'shield_recoil':
          // Sadducee Kohen Gadol recoiling and shielding his head from the storm of esrogim!
          a.torso.rotation.x = -0.14 + Math.sin(t * 7.5) * 0.06;
          a.torso.rotation.y = Math.sin(t * 4.8) * 0.22;
          a.head.rotation.x = 0.26;
          a.head.rotation.y = Math.cos(t * 5.2) * 0.24;
          a.leftArm.rotation.x = -1.85 + Math.sin(t * 6.5) * 0.14;
          a.rightArm.rotation.x = -2.05 + Math.cos(t * 6.5) * 0.14;
          a.leftForearm.rotation.x = -1.35;
          a.rightForearm.rotation.x = -1.35;
          a.leftArm.rotation.z = -0.34;
          a.rightArm.rotation.z = 0.34;
          break;
        case 'hurl_esrog': {
          // Staggered energetic overhand throw toward the SW corner of the Mizbeach!
          const cyc = (t * 0.85) % 1;
          const throwArm = cyc < 0.35
            ? THREE.MathUtils.lerp(-0.6, -2.85, cyc / 0.35)
            : cyc < 0.58
              ? THREE.MathUtils.lerp(-2.85, -1.15, (cyc - 0.35) / 0.23)
              : THREE.MathUtils.lerp(-1.15, -0.6, (cyc - 0.58) / 0.42);
          a.rightArm.rotation.x = throwArm;
          a.rightForearm.rotation.x = cyc < 0.35 ? -0.95 : -0.35;
          a.torso.rotation.x = cyc < 0.35 ? -0.08 : cyc < 0.58 ? 0.12 : 0.02;
          a.leftArm.rotation.x = -0.85;
          a.leftForearm.rotation.x = -0.65;
          break;
        }
        case 'hold_flask_high':
          // Holding the golden tzelochis high and clearly visible ("Hagbah Yadecha!")
          a.rightArm.rotation.x = -2.25 + Math.sin(t * 2.1) * 0.08;
          a.rightForearm.rotation.x = -0.45;
          a.leftArm.rotation.x = -0.75;
          a.leftForearm.rotation.x = -0.6;
          break;
        case 'hold_spear':
          // Upright ceremonial guard stance holding King David's spear & left forearm tucked across chest/shield strap
          a.rightArm.rotation.x = -0.78;
          a.rightForearm.rotation.x = -0.72;
          a.leftArm.rotation.x = -0.32;
          a.leftArm.rotation.z = -0.14;
          a.leftForearm.rotation.x = -1.18;
          a.leftForearm.rotation.z = 0.24;
          break;
        case 'juggle_torches': {
          // Rabban Shimon ben Gamliel tossing & catching 8 flaming torches in rhythm (Sukkah 53a)
          const rToss = Math.sin(t * 5.2);
          const lToss = Math.sin(t * 5.2 + Math.PI);
          a.torso.position.y = 0.82 + Math.abs(Math.sin(t * 2.6)) * 0.04;
          a.torso.rotation.y = Math.sin(t * 2.6) * 0.14;
          a.head.rotation.x = -0.34;
          a.rightArm.rotation.x = -1.35 + rToss * 0.42;
          a.rightForearm.rotation.x = -0.75 + rToss * 0.25;
          a.rightArm.rotation.z = -0.22;
          a.leftArm.rotation.x = -1.35 + lToss * 0.42;
          a.leftForearm.rotation.x = -0.75 + lToss * 0.25;
          a.leftArm.rotation.z = 0.22;
          break;
        }
        case 'idle':
        case 'walk':
          if (!walking) {
            a.torso.position.y = 0.82 + Math.sin(t * 1.8) * 0.012;
          }
          break;
      }
      if (a.action !== 'prostrate' && a.action !== 'shield_recoil' && a.action !== 'juggle_torches') {
        const speaking = (a.action === 'consoling' || a.action === 'hold_flask_high') ? 0.55 : 0;
        updateDetailedHumanMicroLife(a, elapsed, a.phase, speaking);
      }
      a.root.updateMatrixWorld(true);
    }

    updateStaffs();
    fxUpdate?.(elapsed, sceneElapsed);
  };

  const getProjectedLabels = (camera: THREE.Camera, width: number, height: number): readonly StoryLabelProjection[] => {
    projected.length = 0;
    if (!labels.length || width < 100 || height < 100) return projected;
    for (const lbl of labels) {
      if (!lbl.target.visible) continue;
      lbl.target.getWorldPosition(projVec);
      projVec.y += lbl.yOffsetM;
      projVec.project(camera);
      if (projVec.z < -1 || projVec.z > 1) continue;
      const sx = (projVec.x * 0.5 + 0.5) * width;
      const sy = (-projVec.y * 0.5 + 0.5) * height;
      if (sx < -40 || sx > width + 40 || sy < 0 || sy > height + 40) continue;
      const point = lbl.projected ??= { id: lbl.id, text: lbl.text, x: sx, y: sy, opacity: 0.94 };
      point.x = sx;
      point.y = sy;
      projected.push(point);
    }
    return projected;
  };

  return {
    group,
    setScene,
    update,
    getProjectedLabels,
    clear,
    dispose() {
      clear();
      group.removeFromParent();
      geo.dispose();
      humanBank.dispose();
      for (const m of mats.all) m.dispose();
      for (const tex of mats.textures) tex.dispose();
    },
  };
}
