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
import { AMAH, ARON, KEVESH, MENORAH, MIZBEACH_HAOLAH, WATER_PATH, rampY, type Vec3 } from '../data/dimensions';
import { ERA_LAYOUT, SHILOH_ELI_SEAT } from '../data/eras';
import { SURVEYED_STORY_SCENES, TANACH_STORIES } from '../data/stories';
import { ESROG_VOLLEY, ESROG_CRACK, ESROG_DROP } from '../engine/playthroughSfx';
import { putHakhelPlatformAway } from '../cinematic/flythrough';
import { gradedTerrainHeightAt, shownMountHalf, terrainHeightAt } from '../engine/scene';
import { HERODIAN_AMOS, HERODIAN_WALLS_AMOS } from '../data/herodianMount';
import type { BilingualText } from '../data/playthroughs';
import {
  applyDetailedWalkGait, applyProstrationPose, applySafeClothTint, buildDetailedHuman, getSharedHumanAssetBank, HIP_PIVOT_Y,
  SHARED_HUMAN_TIME, updateDetailedHumanMicroLife, type DetailedDress, type HumanAssetBank,
} from './humanFigures';
import { southernSteps } from './huldahInteriors';
import { textureQuality, type MaterialQuality } from '../materials/textures';
import { treadAt } from './kohanim';
import type { ArbaMinimSculpt, HandGrip, HandToClose } from './sculptedHumanLoader';
import { CLIMB_LEAN, climbHeight, climbing, poseClimbingLeg, stairHoof, stairLine, type StairFoot, type StairWay } from './stairClimb';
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
  | 'woman_sheni'
  | 'woman_modern'
  | 'child_shmuel'
  | 'child_sheni'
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
  | 'pilgrim_ezra'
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
  | 'tenufah_kohen'
  | 'tend_menorah'
  | 'stand_place_salt'
  | 'nisuch'
  | 'pour_feet'
  | 'shield_recoil'
  | 'hurl_esrog'
  | 'hold_flask_high'
  | 'hold_spear'
  | 'juggle_torches'
  | 'clap';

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
  leftShin: THREE.Object3D;
  rightShin: THREE.Object3D;
  handHold: THREE.Group;
  leftHandHold: THREE.Group;
  shoulderHold: THREE.Group;
  skeleton?: THREE.Skeleton;
  action: ActorAction;
  nisuchPose?: (sceneTime: number, strideCycles: number, speed: number) => void;
  phase: number;
  /** Optional smooth world-space walk path in amos `(x0, z0) -> (x1, z1)` over `dur` sec. */
  walkPath?: { from: Vec3; to: Vec3; dur: number; /** Ground heights (amos) sampled evenly along the path, so a walker follows slopes and steps. */ heights?: readonly number[];
    /** Optional corner points (amos x,z) the walker follows in order, e.g. through a gate lane. */
    route?: { readonly xz: readonly (readonly [number, number])[]; readonly cum: readonly number[] } };
  /** The treads under `walkPath`, for someone who climbs a flight of steps foot by foot. */
  climb?: { way: StairWay; rightFirst: boolean; shadow?: THREE.Object3D };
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
  terracotta: THREE.MeshStandardMaterial;
  crimsonSash: THREE.MeshStandardMaterial;
  darkHole: THREE.MeshStandardMaterial;
  boxwood: THREE.MeshStandardMaterial;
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
    terracotta: std(0xb8734b, 0.86, 0.02),
    crimsonSash: std(0x9e1f24, 0.78),
    darkHole: std(0x120d09, 0.96),
    boxwood: std(0xd8c392, 0.78),
    esrog: std(0xf4cf24, 0.36, 0.04),
    saltCrystal: stdEmissive(0xf6fbff, 0.28, 0.04, false, 0xdceeff, 0.28),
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
  woman_sheni: { dress: 'woman_sheni' },
  woman_modern: { dress: 'woman_modern' },
  child_shmuel: { dress: 'child_shmuel' },
  child_sheni: { dress: 'child_sheni' },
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
  pilgrim_ezra: { dress: 'civilian_ezra', elder: false },
  pilgrim_herodian: { dress: 'civilian_sheni', elder: false },
  modern_frum: { dress: 'civilian_shlishi_frum', elder: false },
};

function buildStoryActor(humanBank: HumanAssetBank, role: ActorRole, action: ActorAction, phase = 0, elder?: boolean, dressOverride?: DetailedDress, seed?: number): StoryActorRig {
  const cfg = ROLE_TO_DRESS[role];
  const isElder = elder ?? cfg.elder;
  const rig = buildDetailedHuman(humanBank, dressOverride ?? cfg.dress, {
    elder: isElder,
    beardShade: elder && !cfg.beardShade ? 'grey' : cfg.beardShade,
    seated: action === 'seated_watch' || action === 'seated_staff',
    seed,
  });
  return { ...rig, action, phase, baseYaw: 0 };
}

const { altarTopY } = ERA_LAYOUT.bayis_sheni;
const sheniRampY = (z: number): number => z <= KEVESH.head[2] ? altarTopY : altarTopY + (rampY(z) - MIZBEACH_HAOLAH.topY);

// The bearers face local -Z. The poles cross the width, with the long side between them (Menachos 98b).
// Torah-faithful Aron HaBris: triple-gold molding, Zer crown, Kapores lid, 4 corner rings, Badim poles,
// and sculpted clean-shaven youthful Keruvim with exactly two outstretched wings each (Shemos 25:10-22, Sukkah 5b).
const storyPoleX = Math.abs(ARON.poles[0].position[2]) * AMAH;
function buildStoryAron(mats: StageMats, geo: GeoPool, poleLenM = 3.84): THREE.Group {
  const w = ARON.size[2] * AMAH; // 1.20 m (2.5 amos length)
  const h = ARON.size[1] * AMAH; // 0.72 m (1.5 amos height)
  const d = ARON.size[0] * AMAH; // 0.72 m (1.5 amos width)
  const baseY = 1.15 - h / 2;    // 0.79 m (0.33 m below poles at y = 1.12 m)
  const topY = baseY + h;        // 1.51 m
  const kapH = AMAH / 6;         // 0.08 m (1 tefach Kapores thickness)
  const kapTop = topY + kapH;    // 1.59 m

  const satinGeo = geo.get('merged:story-aron-satin', () => {
    const parts: THREE.BufferGeometry[] = [
      // Main gilded body (recessed slightly so framing rails catch crisp specular highlights)
      coloredPart(geo.box(w - 0.02, h - 0.02, d - 0.02), null, [0, 1.15, 0]),
      // Sculpted stepping plinths rising out of the Kapores beneath each Keruv at the two ends
      coloredPart(geo.box(0.24, 0.05, 0.24), null, [-0.38, kapTop + 0.025, 0]),
      coloredPart(geo.box(0.24, 0.05, 0.24), null, [0.38, kapTop + 0.025, 0]),
    ];
    return mergeAndDispose(parts);
  });

  const brightGeo = geo.get(`merged:story-aron-bright:${poleLenM.toFixed(2)}`, () => {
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
        coloredPart(geo.cyl(0.030, 0.030, poleLenM, 10), null, [sx, 1.12, 0], [Math.PI / 2, 0, 0]),
        coloredPart(geo.sphere(0.042, 8, 6), null, [sx, 1.12, -poleLenM / 2 - 0.01]),
        coloredPart(geo.sphere(0.042, 8, 6), null, [sx, 1.12, poleLenM / 2 + 0.01]),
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
      const cx = s * 0.38;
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
      // Strictly two curved golden wings arching upward & forward sheltering the Kapores (meeting tip-to-tip near x = 0).
      for (const wz of [-1, 1]) {
        const wingRot: readonly [number, number, number] = [
          wz * 0.12,
          (s > 0 ? Math.PI : 0) + s * wz * 0.14,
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
      // Dates & golden wheat/barley sprigs completing the Seven Species (Bikkurim 1:3, 3:10).
      const parts: THREE.BufferGeometry[] = [
        coloredPart(geo.sphere(0.034, 7, 5), 0x6b3f1e, [-0.07, 0.275, -0.02], [0.3, 0, 0.2], [1.3, 0.78, 0.85]),
        coloredPart(geo.sphere(0.030, 7, 5), 0x7c4a24, [-0.04, 0.285, -0.045], [0.1, 0.5, -0.2], [1.25, 0.75, 0.85]),
        coloredPart(geo.cyl(0.012, 0.008, 0.14, 5), 0xd4a948, [-0.11, 0.31, -0.03], [0.25, 0, 0.45]),
        coloredPart(geo.cyl(0.011, 0.007, 0.13, 5), 0xc59a3e, [0.10, 0.305, -0.02], [-0.18, 0, -0.38]),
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
  /** Leave out the legs and the shadow on the ground, for an ox on a flight of steps (`buildClimbingOx`). */
  body?: boolean;
}

const OX_COAT = 0x6b3e22, OX_COAT_DARK = 0x452614, OX_HOOF = 0x231710;

/** Upper and lower part of a leg, on the side `s`, with the shoulder or hip and the knee or hock that they turn about. */
function oxLeg(geo: GeoPool, front: boolean, s: -1 | 1, shoulder = OX_COAT_DARK) {
  if (front) {
    const x = s * 0.225;
    return {
      joints: [[x, 0.90, 0.41], [x, 0.44, 0.43], [x, 0, 0.44]] as const,
      upper: () => [
        coloredPart(geo.sphere(0.115, 8, 6), shoulder, [x, 0.90, 0.41], undefined, [0.88, 1.15, 1.05]),
        coloredPart(geo.cyl(0.095, 0.068, 0.46, 8), OX_COAT, [x, 0.66, 0.42]),
      ],
      lower: () => [
        coloredPart(geo.sphere(0.064, 7, 5), OX_COAT_DARK, [x, 0.44, 0.43]),
        coloredPart(geo.cyl(0.060, 0.050, 0.355, 8), OX_COAT_DARK, [x, 0.262, 0.43]),
        coloredPart(geo.cyl(0.055, 0.067, 0.085, 8), OX_HOOF, [x, 0.0425, 0.44]),
      ],
    };
  }
  const x = s * 0.22;
  return {
    joints: [[x, 0.86, -0.46], [x, 0.38, -0.54], [x, 0, -0.50]] as const,
    upper: () => [
      coloredPart(geo.sphere(0.135, 8, 6), OX_COAT, [x, 0.86, -0.46], undefined, [0.88, 1.25, 1.08]),
      coloredPart(geo.cyl(0.094, 0.066, 0.44, 8), OX_COAT, [x, 0.60, -0.50], [0.18, 0, 0]),
    ],
    lower: () => [
      coloredPart(geo.sphere(0.062, 7, 5), OX_COAT_DARK, [x, 0.38, -0.54]),
      coloredPart(geo.cyl(0.058, 0.048, 0.305, 8), OX_COAT_DARK, [x, 0.232, -0.52], [-0.10, 0, 0]),
      coloredPart(geo.cyl(0.054, 0.066, 0.085, 8), OX_HOOF, [x, 0.0425, -0.50]),
    ],
  };
}

function buildStoryOx(mats: StageMats, geo: GeoPool, options?: StoryOxOptions): THREE.Group {
  const gilded = Boolean(options?.gildedHorns);
  const garland = Boolean(options?.garland);
  const COAT = OX_COAT;
  const COAT_DARK = OX_COAT_DARK;
  const COAT_WARM = 0x7a4829;
  const MUZZLE = 0xc9ab8b;
  const NOSTRIL = 0x24150d;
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

  const bodyKey = `merged:story-ox-body:${garland ? 'garland' : 'collar'}:${gilded ? 'gh' : 'nh'}${options?.body ? ':no-legs' : ''}`;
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
      // The legs stand with their hooves flush at y = 0.
      if (!options?.body) for (const front of [true, false]) {
        const { upper, lower } = oxLeg(geo, front, s);
        parts.push(...upper(), ...lower());
      }
    }

    if (garland) {
      // Olive-leaf wreath crowning the brow/horns (Bikkurim 3:3: "atarah shel zayis b'rosho")
      parts.push(coloredPart(geo.torus(0.155, 0.030, 7, 16), WREATH, [0, 1.39, 0.88], [0.95, 0, 0]));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const lx = Math.cos(a) * 0.165;
        const ly = Math.sin(a) * 0.11 + 1.39;
        const lz = -Math.sin(a) * 0.09 + 0.88;
        parts.push(coloredPart(geo.sphere(0.032, 6, 4), i % 2 === 0 ? WREATH : 0x5c7c41, [lx, ly, lz], [a, 0, 0], [1.2, 0.65, 0.9]));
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
  if (!options?.body) {
    const sh = new THREE.Mesh(geo.circle(0.95, 14), mats.contactShadow);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0, 0.015, 0.05);
    sh.scale.set(0.68, 1.22, 1);
    g.add(sh);
  }
  g.add(new THREE.Mesh(bodyGeo, mats.propVertexColor));
  if (gilded) {
    const hornsGeo = geo.get('merged:story-ox-horns-gold', () => mergeAndDispose(hornParts(null, null)));
    g.add(new THREE.Mesh(hornsGeo, mats.satinGold));
  }
  return g;
}

/** The ox leans this far up a flight of steps. For the rest of the slope its shoulders give way by up to `give`, and then its knees bend. */
const OX_CLIMB = { pitch: 0.35, sink: 0.02, give: 0.16 };

/** An ox that climbs a flight of steps, hoof by hoof. `climb` puts it `d` metres along the way of its middle. It faces +Z, up the steps. */
function buildClimbingOx(mats: StageMats, geo: GeoPool, front: StairWay, hind: StairWay, options: StoryOxOptions): { ox: THREE.Group; climb(d: number): void } {
  const ox = new THREE.Group();
  ox.name = 'story-bikkurim-ox';
  const body = buildStoryOx(mats, geo, { ...options, body: true });
  body.rotation.x = -OX_CLIMB.pitch;
  // It leans about a point in the middle of the barrel.
  body.position.set(0, 0.95 - 0.95 * Math.cos(OX_CLIMB.pitch) - OX_CLIMB.sink, 0.95 * Math.sin(OX_CLIMB.pitch));
  ox.add(body);
  const middleY = (d: number): number => (stairLine(front, d) + stairLine(hind, d)) / 2;
  // Near hind, near fore, off hind, off fore: the walk of cattle.
  const legs = ([[false, 1, 0], [true, 1, 0.22], [false, -1, 0.47], [true, -1, 0.7]] as const).map(([fore, side, turn]) => {
    const { joints: [top, knee, sole], upper, lower } = oxLeg(geo, fore, side, OX_COAT);
    const part = (name: string, parts: () => THREE.BufferGeometry[], [x, y, z]: readonly [number, number, number]) => {
      const mesh = new THREE.Mesh(geo.get(`merged:story-ox-${name}-${fore ? 'fore' : 'hind'}:${side}`, () => mergeAndDispose(parts()).translate(-x, -y, -z)), mats.propVertexColor);
      mesh.name = `story-ox-${name}`;
      ox.add(mesh);
      return mesh;
    };
    const bones = [[knee, top], [sole, knee]].map(([a, b]) => ({ long: Math.hypot(a![1] - b![1], a![2] - b![2]), rest: Math.atan2(a![2] - b![2], b![1] - a![1]) }));
    return { fore, turn, way: fore ? front : hind, reach: sole[2], x: top[0], top: new THREE.Vector3(...top).applyMatrix4((body.updateMatrix(), body.matrix)), upper: part('thigh', upper, top), lower: part('shank', lower, knee), bones };
  });
  const hoof: StairFoot = { along: 0, y: 0, swing: 1 };
  return {
    ox,
    climb(d) {
      const y = middleY(d);
      for (const { fore, turn, way, reach, x, top, upper, lower, bones: [thigh, shank] } of legs) {
        stairHoof(way, d, turn, hoof);
        // From the shoulder or hip to the hoof. The hoof stands on its edge when the shank turns.
        let [dz, dy, tilt] = [0, 0, shank!.rest];
        let [topZ, topY] = [top.z, top.y];
        let [bend, line] = [0, 0];
        for (let i = 0; i < 8; i++) {
          [dz, dy] = [reach + hoof.along - d - top.z, top.y - (hoof.y - y + 0.067 * Math.abs(Math.sin(shank!.rest - tilt)))];
          // An upright leg moves a little into the body or out of it.
          const far = Math.hypot(dz, dy);
          const slide = Math.max(-OX_CLIMB.give, far - 0.985 * (thigh!.long + shank!.long));
          topZ = top.z + (dz * slide) / far;
          topY = top.y - (dy * slide) / far;
          const span = far - slide;
          line = Math.atan2(dz, dy);
          bend = Math.acos(THREE.MathUtils.clamp((thigh!.long ** 2 + span ** 2 - shank!.long ** 2) / (2 * thigh!.long * span), -1, 1));
          const kneeAt = line + (fore ? bend : -bend);
          const next = Math.atan2(dz * (span / far) - thigh!.long * Math.sin(kneeAt), dy * (span / far) - thigh!.long * Math.cos(kneeAt));
          tilt = i ? (tilt + next) / 2 : next;
        }
        const kneeAt = line + (fore ? bend : -bend);
        upper.position.set(x, topY, topZ);
        upper.rotation.x = thigh!.rest - kneeAt;
        lower.position.set(x, topY - thigh!.long * Math.cos(kneeAt), topZ + thigh!.long * Math.sin(kneeAt));
        lower.rotation.x = shank!.rest - tilt;
      }
    },
  };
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

/** Carved limestone plaza bench (long axis = local X, front = +Z). Seat top at y = 0.51 m to match SEATED_TORSO_Y. */
function buildStoneBench(geo: GeoPool, mats: StageMats, length: number): THREE.Group {
  const merged = geo.get(`merged:stone-bench:${length}`, () => {
    const STONE = 0xd8cdb4;
    const EDGE = 0xc2b698;
    const parts: THREE.BufferGeometry[] = [
      coloredPart(geo.box(length + 0.5, 0.05, 0.92), EDGE, [0, 0.025, 0]),
      coloredPart(geo.box(length, 0.12, 0.62), STONE, [0, 0.43, 0]),
      coloredPart(geo.box(length + 0.06, 0.04, 0.66), EDGE, [0, 0.51 - 0.02, 0]),
      coloredPart(geo.box(length * 0.96, 0.50, 0.09), STONE, [0, 0.60, -0.30]),
    ];
    for (const sx of [-1, 1]) {
      const x = sx * (length / 2 - 0.12);
      parts.push(
        coloredPart(geo.box(0.2, 0.39, 0.58), STONE, [x, 0.245, 0]),
        coloredPart(geo.cyl(0.075, 0.075, 0.64, 10), EDGE, [sx * (length / 2 + 0.02), 0.55, 0], [Math.PI / 2, 0, 0]),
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
  // `play_harp` points the left forearm straight ahead (1.5 rad from hanging). Turn the kinnor back
  // by the same angle, so it stands upright on the palm with its strings before the right hand.
  g.name = 'Kinnor';
  g.rotation.x = 1.5;
  g.position.set(-0.1, 0.14, 0.03);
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
  g.position.set(0, 0.007, 0.13);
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
  const sash = new THREE.Mesh(geo.box(0.24, 0.055, 0.13), mats.crimsonSash);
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

/** Merged green lulav with 3 hadasim + 2 aravos & woven palm rings (1 draw when instanced!). */
function getLulavGeo(geo: GeoPool): THREE.BufferGeometry {
  return geo.get('merged:story-lulav-v2', () => mergeAndDispose([
    // Central closed palm frond (lulav)
    coloredPart(geo.cyl(0.014, 0.028, 0.96, 6), 0x4b8730, [0, 0.48, 0]),
    coloredPart(geo.cone(0.032, 0.28, 6), 0x5c9b3a, [0, 1.04, 0]),
    // 3 myrtle sprigs (hadassim) bound on the right side
    coloredPart(geo.cyl(0.011, 0.018, 0.46, 5), 0x2f6324, [-0.042, 0.29, 0.018], [0.05, 0, 0.16]),
    coloredPart(geo.cyl(0.010, 0.016, 0.44, 5), 0x295920, [-0.030, 0.27, -0.024], [-0.06, 0, 0.12]),
    coloredPart(geo.cyl(0.010, 0.016, 0.45, 5), 0x356e28, [-0.052, 0.28, -0.004], [0.0, 0, 0.20]),
    // 2 willow sprigs (aravos) bound on the left side
    coloredPart(geo.cyl(0.010, 0.017, 0.43, 5), 0x5d8232, [0.042, 0.27, 0.016], [0.05, 0, -0.17]),
    coloredPart(geo.cyl(0.010, 0.017, 0.42, 5), 0x557a2e, [0.034, 0.26, -0.020], [-0.05, 0, -0.14]),
    // Woven palm rings (koishiklach)
    coloredPart(geo.cyl(0.044, 0.044, 0.08, 7), 0xc7a552, [0, 0.15, 0]),
    coloredPart(geo.cyl(0.040, 0.040, 0.06, 7), 0xc7a552, [0, 0.29, 0]),
  ]));
}

/** Realistic ~3-log golden tzelochis flask for Nisuch HaMayim (Sukkah 4:9) with live world spout anchor. */
function buildGoldenFlaskProp(mats: StageMats, geo: GeoPool, wine = false): THREE.Group {
  const s = 0.58;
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
  g.name = wine ? 'nisuch-silver' : 'nisuch-gold';
  const body = new THREE.Mesh(flaskGeo, wine ? mats.silver : mats.gold);
  body.scale.setScalar(s);
  body.position.set(0, -0.06 * s, 0.04 * s);
  const spoutAnchor = new THREE.Object3D();
  spoutAnchor.name = 'spout-anchor';
  spoutAnchor.position.set(0, 0.32 * s, 0.04 * s);
  g.add(body, spoutAnchor);
  return g;
}

/** Scaled pair of silver Sefalim bowls at the SW corner of the Bayis Sheni Mizbeach (Sukkah 4:9). */
function buildSefalimPair(mats: StageMats, geo: GeoPool): THREE.Group {
  const s = 0.56;
  const merged = geo.get('merged:story-sefalim-pair-v2', () => {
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
    const bowlS = bowlLathe.clone().scale(s, s, s);
    const spThinS = spoutThin.clone().scale(s, s, s);
    const spWideS = spoutWide.clone().scale(s, s, s);
    // Western bowl (water, narrower spout) at local x=0; Eastern bowl (wine, wider spout) at +2.2 amos
    const dx = 2.2 * AMAH;
    const out = mergeAndDispose([
      coloredPart(bowlS, null, [0, 0, 0]),
      coloredPart(spThinS, null, [0, 0.14 * s, 0.23 * s], [Math.PI * 0.26, 0, 0]),
      coloredPart(bowlS, null, [dx, 0, 0]),
      coloredPart(spWideS, null, [dx, 0.14 * s, 0.23 * s], [Math.PI * 0.26, 0, 0]),
    ]);
    bowlS.dispose();
    spThinS.dispose();
    spWideS.dispose();
    return out;
  });
  const g = new THREE.Group();
  g.name = 'nisuch-sefalim';
  g.add(new THREE.Mesh(merged, mats.silver));
  // Grounding contact AO discs beneath both silver Sefalim bowls (FrontSide, depthWrite: false)
  const aoGeo = geo.circle(0.24 * s, 14);
  const dx = 2.2 * AMAH;
  for (const bx of [0, dx]) {
    const ao = new THREE.Mesh(aoGeo, mats.contactShadow);
    ao.rotation.x = -Math.PI / 2;
    ao.position.set(bx, 0.005, 0);
    g.add(ao);
  }
  return g;
}

/** Chipped SW horn notch (Sukkah 48b) anchored at the exact 1x1-amah SW horn center (-26.833, 13.833) — optionally patched with glistening salt. */
function buildSwHornPatch(mats: StageMats, geo: GeoPool, withSalt: boolean): THREE.Group {
  const g = new THREE.Group();
  // The exposed upper lip faces the standing Kohen on the northeast side of the horn.
  const shardsGeo = geo.get('merged:sw-horn-shards-v4', () => mergeAndDispose([
    coloredPart(geo.box(0.08, 0.045, 0.07), 0xd9cfc0, [0.18, 0.022, -0.34], [0.08, 0.6, 0.12]),
    coloredPart(geo.box(0.065, 0.04, 0.055), 0xd9cfc0, [0.32, 0.02, -0.16], [-0.06, 1.1, 0.08]),
    coloredPart(geo.box(0.06, 0.035, 0.055), 0xd9cfc0, [0.04, 0.018, -0.40], [0.1, 0.2, -0.06]),
  ]));
  g.add(new THREE.Mesh(shardsGeo, mats.propVertexColor));
  const chipGeo = geo.get('nisuch-chip', () => mergeAndDispose([
    coloredPart(geo.box(0.079, 0.024, 0.108), 0x6a5845, [0, 0, 0], [0.04, 0.12, -0.05]),
    coloredPart(geo.box(0.056, 0.036, 0.048), 0x4a3f30, [0.025, -0.003, -0.039], [-0.18, 0.44, 0.06]),
    coloredPart(geo.box(0.038, 0.018, 0.09), 0x897a68, [-0.042, 0.001, 0], [0.06, -0.18, -0.2]),
  ]));
  const chipRecess = new THREE.Mesh(chipGeo, mats.propVertexColor);
  chipRecess.position.copy(CHIP);
  chipRecess.rotation.y = 0.24;
  chipRecess.name = 'sw-horn-chip-recess';
  g.add(chipRecess);
  if (withSalt) {
    const saltGeo = geo.get('merged:sw-horn-salt-v5', () => mergeAndDispose([
      coloredPart(geo.box(0.127, 0.084, 0.12), null, [0, 0, 0], [0.06, 0.22, -0.05]),
      coloredPart(geo.box(0.068, 0.062, 0.063), null, [-0.026, 0.021, 0.02], [0.35, 0.65, 0.25]),
      coloredPart(geo.box(0.06, 0.05, 0.061), null, [0.024, 0.027, -0.016], [-0.25, 0.4, 0.3]),
    ]));
    const saltMesh = new THREE.Mesh(saltGeo, mats.saltCrystal);
    saltMesh.name = 'altar-salt-block';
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

/** Royal golden crown (HaNezer) seated flush on young King Yoash's turban/head (II Melachim 11:12). */
function buildRoyalCrownProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const band = new THREE.Mesh(geo.torus(0.102, 0.020, 6, 16), mats.gold);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.02;
  g.add(band);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const tip = new THREE.Mesh(geo.cone(0.020, 0.068, 5), mats.gold);
    tip.position.set(Math.cos(a) * 0.102, 0.062, Math.sin(a) * 0.102);
    g.add(tip);
  }
  return g;
}

/** Wooden treasury chest with bored lid & silver coins beside the Altar (II Melachim 12:10). */
function buildYoashChestProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(geo.box(1.15, 0.78, 0.74), mats.wood);
  body.position.y = 0.39;
  const lid = new THREE.Mesh(geo.box(1.22, 0.09, 0.80), mats.wood);
  lid.position.y = 0.82;
  // Opaque recessed dark bore hole flush on top of the lid (y = 0.865)
  const slot = new THREE.Mesh(geo.cyl(0.09, 0.09, 0.02, 12), mats.darkHole);
  slot.position.y = 0.858;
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

/** Tall golden Simchas Beis HaSho'evah lampstand (default 50 amos) with 4 bowls, 4 aligned cedar ladders, per-bowl curved flames & amber floor pool (Sukkah 5:2). */
function buildGoldenLampstandProp(mats: StageMats, geo: GeoPool, heightAmos = 50): { group: THREE.Group; flames: THREE.Object3D[] } {
  const g = new THREE.Group();
  const h = heightAmos * AMAH;
  const armR = heightAmos >= 30 ? 1.55 : 0.95;
  const footR = heightAmos >= 30 ? 5.2 : 3.2;

  // 1. Batch all static golden stand parts (base, shaft, collar, 4 arms, 4 oil bowls) into ONE merged BufferGeometry.
  const goldGeo = geo.get(`merged:story-lampstand-gold:${heightAmos}`, () => {
    const parts: THREE.BufferGeometry[] = [
      coloredPart(geo.cyl(0.55, 1.05, 0.65, 10), null, [0, 0.32, 0]),
      coloredPart(geo.cyl(0.16, 0.28, h, 10), null, [0, h * 0.5 + 0.3, 0]),
      coloredPart(geo.cyl(0.42, 0.24, 0.45, 10), null, [0, h + 0.15, 0]),
    ];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const bx = Math.cos(a) * armR;
      const bz = Math.sin(a) * armR;
      parts.push(
        coloredPart(geo.cyl(0.065, 0.065, armR + 0.1, 8), null, [bx * 0.5, h + 0.22, bz * 0.5], [0, -a, Math.PI / 2]),
        coloredPart(geo.cyl(0.46, 0.24, 0.38, 12), null, [bx, h + 0.42, bz]),
      );
    }
    return mergeAndDispose(parts);
  });
  const standMesh = new THREE.Mesh(goldGeo, mats.gold);
  standMesh.castShadow = true;
  standMesh.receiveShadow = true;
  g.add(standMesh);

  // 2. Batch FOUR cedar ladders (Mishnah Sukkah 5:2) each leaning from pavement straight to its diagonal oil bowl.
  const ladderGeo = geo.get(`merged:story-lampstand-ladder:${heightAmos}`, () => {
    const parts: THREE.BufferGeometry[] = [];
    const rungCount = heightAmos >= 30 ? 28 : 12;
    const vFoot = new THREE.Vector3();
    const vHead = new THREE.Vector3();
    const vSide = new THREE.Vector3();
    const vDir = new THREE.Vector3();
    const vUp = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const makeSegment = (a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry => {
      vDir.subVectors(b, a);
      const len = vDir.length();
      q.setFromUnitVectors(vUp, vDir.clone().normalize());
      e.setFromQuaternion(q);
      const mid = a.clone().addScaledVector(vDir, 0.5);
      return coloredPart(geo.cyl(r, r, len, 5), null, [mid.x, mid.y, mid.z], [e.x, e.y, e.z]);
    };
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      vFoot.set(Math.cos(a) * footR, 0, Math.sin(a) * footR);
      vHead.set(Math.cos(a) * (armR * 1.12), h + 0.34, Math.sin(a) * (armR * 1.12));
      vSide.set(-Math.sin(a) * 0.27, 0, Math.cos(a) * 0.27);
      for (const s of [-1, 1] as const) {
        parts.push(makeSegment(vFoot.clone().addScaledVector(vSide, s), vHead.clone().addScaledVector(vSide, s), 0.032));
      }
      for (let r = 1; r < rungCount; r++) {
        const c = vFoot.clone().lerp(vHead, r / rungCount);
        parts.push(makeSegment(c.clone().sub(vSide), c.clone().add(vSide), 0.017));
      }
    }
    return mergeAndDispose(parts);
  });
  const ladderMesh = new THREE.Mesh(ladderGeo, mats.wood);
  ladderMesh.castShadow = true;
  g.add(ladderMesh);

  // 3. Individual per-bowl sculpted teardrop LatheGeometry flames so vertical Y flicker stays strictly centered on each bowl!
  const outerProfile = geo.lathe('story-lamp-flame-outer', [
    [0.01, 0.0],
    [0.24, 0.14],
    [0.34, 0.36],
    [0.28, 0.62],
    [0.14, 0.90],
    [0.03, 1.14],
    [0.004, 1.24],
  ], 10);
  const coreProfile = geo.lathe('story-lamp-flame-core', [
    [0.008, 0.02],
    [0.14, 0.12],
    [0.19, 0.28],
    [0.14, 0.50],
    [0.06, 0.72],
    [0.004, 0.86],
  ], 10);
  const flames: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fg = new THREE.Group();
    fg.position.set(Math.cos(a) * armR, h + 0.58, Math.sin(a) * armR);
    const om = new THREE.Mesh(outerProfile, mats.fireOuter);
    const cm = new THREE.Mesh(coreProfile, mats.fireCore);
    om.castShadow = cm.castShadow = false;
    fg.add(om, cm);
    g.add(fg);
    flames.push(fg);
  }

  // 4. Soft subtle warm amber courtyard floor pool (peak alpha 0.32, depthWrite: false, zero extra PointLights).
  const pool = new THREE.Mesh(geo.circle(3.8, 20), mats.amberPool);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.025;
  pool.castShadow = false;
  g.add(pool);

  return { group: g, flames };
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

/** Seven-branched iron-spit Menorah overlaid with tin (Rosh Hashanah 24b, Menachos 28b) — tripod base & wick spouts angled toward central Ner Ma'aravi. */
function buildIronSpitMenorahProp(mats: StageMats, geo: GeoPool, lit: boolean): { group: THREE.Group; flames: THREE.Object3D[] } {
  const g = new THREE.Group();
  // Tripod base legs (Rambam, Beis HaBechirah 3:1 / Menachos 28b)
  const collar = new THREE.Mesh(geo.cyl(0.085, 0.105, 0.14, 8), mats.tinIron);
  collar.position.y = 0.17;
  g.add(collar);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(geo.cyl(0.032, 0.028, 0.36, 6), mats.tinIron);
    leg.position.set(Math.cos(a) * 0.16, 0.09, Math.sin(a) * 0.16);
    leg.rotation.set(Math.sin(a) * 0.92, 0, -Math.cos(a) * 0.92);
    g.add(leg);
  }
  const stem = new THREE.Mesh(geo.cyl(0.038, 0.046, 1.32, 8), mats.tinIron);
  stem.position.y = 0.80;
  g.add(stem);

  const branchZ = [-0.56, -0.37, -0.19, 0, 0.19, 0.37, 0.56];
  const branchStartMap = new Map<number, number>([[0.56, 0.68], [0.37, 0.84], [0.19, 1.00]]);
  const flames: THREE.Object3D[] = [];
  for (const bz of branchZ) {
    if (bz !== 0) {
      const dist = Math.abs(bz);
      const startY = branchStartMap.get(dist) ?? 0.68;
      const dy = 1.44 - startY;
      const len = Math.hypot(dy, dist);
      const rod = new THREE.Mesh(geo.cyl(0.024, 0.026, len, 6), mats.tinIron);
      rod.position.set(0, (startY + 1.44) * 0.5, bz * 0.5);
      rod.rotation.x = Math.atan2(bz, dy);
      g.add(rod);
    }
    const cup = new THREE.Mesh(geo.cyl(0.055, 0.034, 0.08, 8), mats.tinIron);
    cup.position.set(0, 1.48, bz);
    g.add(cup);
    // Directional wick spout pointing toward central Ner HaMa'aravi (Shabbos 22b, Beis HaBechirah 3:8)
    const spout = new THREE.Mesh(geo.box(0.022, 0.020, 0.055), mats.tinIron);
    spout.position.set(bz === 0 ? -0.05 : 0, 1.51, bz === 0 ? 0 : bz - Math.sign(bz) * 0.045);
    g.add(spout);
    if (lit) {
      const f = new THREE.Group();
      f.position.set(bz === 0 ? -0.04 : 0, 1.52, bz === 0 ? 0 : bz - Math.sign(bz) * 0.03);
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

/** Single intact earthenware amphora cruse of pure olive oil with loop handle; pass sealed=false when opened for pouring (Shabbos 21b). */
function buildSealedCruseProp(mats: StageMats, geo: GeoPool, sealed = true): THREE.Group {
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
  g.add(new THREE.Mesh(bodyGeo, mats.terracotta));
  if (sealed) {
    const sealGeo = geo.get('merged:story-oil-cruse-seal', () => mergeAndDispose([
      coloredPart(geo.cyl(0.056, 0.050, 0.028, 12), null, [0, 0.322, 0]),
      coloredPart(geo.torus(0.052, 0.008, 6, 14), null, [0, 0.308, 0], [Math.PI / 2, 0, 0]),
      coloredPart(geo.torus(0.032, 0.006, 5, 12), null, [0, 0.336, 0], [Math.PI / 2, 0, 0]),
      coloredPart(geo.cyl(0.022, 0.022, 0.008, 10), null, [0, 0.338, 0]),
    ]));
    g.add(new THREE.Mesh(sealGeo, mats.cruseSeal));
  } else {
    // Open broken collar ring around neck when unsealed for pouring
    const collarGeo = geo.get('merged:story-oil-cruse-open-collar', () => mergeAndDispose([
      coloredPart(geo.torus(0.052, 0.008, 6, 14), null, [0, 0.308, 0], [Math.PI / 2, 0, 0]),
    ]));
    g.add(new THREE.Mesh(collarGeo, mats.cruseSeal));
  }
  // Offset grip slightly toward the loop handle/neck at ~30-log / 1-day cruse scale (~0.32 m)
  g.scale.setScalar(1.0);
  return g;
}
/** Exact palm center matching `humanFigures.ts` `handHold` / `leftHandHold` `(0, -(MAN.foreArm + 0.04), 0.07)`. */
const PALM_LOCAL = new THREE.Vector3(0, -0.302, 0.07);

/** Compute the world-space palm center of a DetailedHumanRig forearm bone (after updateMatrixWorld). */
function getForearmPalmWorldPos(forearm: THREE.Object3D, out: THREE.Vector3): THREE.Vector3 {
  return out.copy(PALM_LOCAL).applyMatrix4(forearm.matrixWorld);
}

// Choreography is a function of scene time, including after seeking or pausing for a source card.
const { smoothstep: ease, lerp: mix, clamp } = THREE.MathUtils;
const GRAVITY = 9.81; // metres per second squared, in the unscaled story overlay
const CITRON_RADIUS = 0.084 * 0.48;
const SW_HORN = new THREE.Vector3(-26.833 * AMAH, altarTopY * AMAH, 13.833 * AMAH);
const CHIP = new THREE.Vector3(0.075, 0.392, -0.18);

// The shared rig uses indices 0–10. The walkers have two additional ankle joints.
// The standing salt bearer has a single extra joint at the top of the Avnet tails.
const FIRST_EXTRA_JOINT = 11;
// The shared standing rig binds the entire tunic to the chest. Blend the hem back to the
// standing root, so a deep bend at the waist doesn't take the lower robe up with the shoulders.
function weightNisuchRobe(g: THREE.BufferGeometry, mode: 'walking' | 'bending' | 'standing' | 'pilgrim'): void {
  const { position, skinIndex, skinWeight } = g.attributes;
  const walking = mode === 'walking', sash = mode === 'bending';
  for (let i = 0; i < position.count; i++) {
    const bone = skinIndex.getX(i);
    if (walking && (bone === 9 || bone === 10)) skinIndex.setX(i, FIRST_EXTRA_JOINT + bone - 9);
    if (bone !== 1) continue;
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    // Seat the ellipsoidal knot from humanFigures against the band. Its back otherwise
    // sits a centimetre outside the linen, particularly visible in profile.
    if (mode !== 'pilgrim' && z > 0.14 && y > 1.02 && y < 1.07
      && ((x - 0.028) / 0.0322) ** 2 + ((y - 1.045) / 0.0238) ** 2 + ((z - 0.162) / 0.02016) ** 2 < 1.01) {
      position.setZ(i, z - 0.015);
    }
    // The two narrow ends of the Avnet lie in front of the tunic. Their top row (1.06 m)
    // stays sewn to the band. Let the free rows hang from the knot even in a deep bend.
    if (sash && y > 0.35 && y < 0.975 && Math.abs(x) < 0.075 && z > 0.154 - 0.018 * ease(y, 0.73, 0.98)) {
      skinIndex.setX(i, FIRST_EXTRA_JOINT);
      continue;
    }
    if (y > 0.9) continue;
    const chest = ease(y, sash ? 0.66 : 0.48, 0.9);
    skinIndex.setY(i, 0);
    // Carry each side of the hem with its own ankle, fading the movement up the skirt.
    const hem = walking ? 0.86 * (1 - ease(y, 0.065, 0.72)) * (1 - chest) : 0;
    const left = hem * ease(x, -0.11, 0.11);
    if (hem) skinIndex.setXYZW(i, 1, 0, FIRST_EXTRA_JOINT, FIRST_EXTRA_JOINT + 1);
    skinWeight.setXYZW(i, chest, 1 - chest - hem, left, hem - left);
  }
  g.name = 'nisuch-robe';
}

// Extend only the individual actor's skeleton, before its first draw. The inverses
// supplied by the human bank are shared across figures and must remain untouched.
function nisuchJoint(skeleton: THREE.Skeleton, parent: number, y: number, z: number): void {
  const joint = new THREE.Bone();
  joint.position.set(0, y, z);
  skeleton.bones[parent]!.add(joint);
  skeleton.bones.push(joint);
  const inverse = new THREE.Matrix4().makeTranslation(0, -y, -z).multiply(skeleton.boneInverses[parent]!);
  skeleton.boneInverses = [...skeleton.boneInverses, inverse];
}

function carryNisuchVessel(a: StoryActorRig, ascent: boolean, t: number, cycles: number, speed: number): void {
  const swing = a.leftLeg.rotation.x - a.rightLeg.rotation.x;
  const slope = ascent ? ease(a.root.position.z / AMAH, KEVESH.head[2], KEVESH.head[2] + 1) : 0;
  a.torso.position.y = a.leftLeg.position.y;
  a.torso.rotation.set(0.042 + 0.105 * slope, -0.13 * swing, swing * 0.025);
  a.head.rotation.x = -0.05 - 0.09 * slope;
  a.head.rotation.y = -0.55 * a.torso.rotation.y - (ascent ? 0.32 * ease(t, 7.6, 8.4) * (1 - ease(t, 8.6, 9.5)) : 0);
  a.rightArm.rotation.set(-0.58 - a.torso.rotation.x, 0, -0.19);
  a.rightForearm.rotation.x = -1.16 + (a.torso.position.y - HIP_PIVOT_Y) * 2;
  a.leftArm.rotation.set(-0.15 - 0.43 * swing, 0, 0.16 + 0.12 * slope);
  a.leftForearm.rotation.x = -0.42 + 0.16 * swing;
  // Retain the shared knee flex and shoulder rhythm. Solve each sole from the same
  // stance/swing phase, independently of pelvis bob and the shortening of a bent leg.
  const moving = clamp(speed / 0.28, 0, 1);
  const cos = Math.cos(a.root.rotation.y), sin = Math.sin(a.root.rotation.y);
  for (let i = 0; i < 2; i++) {
    const leg = i ? a.rightLeg : a.leftLeg;
    const shin = i ? a.rightShin : a.leftShin;
    const ankle = a.skeleton!.bones[FIRST_EXTRA_JOINT + i]!;
    const step = treadAt(cycles + i * 0.5);
    const forward = step.forward * 0.336 * moving;
    const z = (a.root.position.z + forward * cos - leg.position.x * sin) / AMAH;
    const floor = ascent ? sheniRampY(z) * AMAH - a.root.position.y : 0;
    const grade = ascent ? (rampY(z + cos) - rampY(z)) * ease(z, KEVESH.head[2] - 0.12, KEVESH.head[2] + 0.12) : 0;
    const roll = step.pitch * moving;
    const lift = 0.045 * step.up * moving + (roll > 0 ? 0.15 : -0.064) * Math.sin(roll);
    const thigh = leg.rotation.x, calf = thigh + shin.rotation.x;
    leg.position.z = forward + 0.41 * (Math.sin(thigh) + Math.sin(calf));
    leg.position.y = floor + lift + 0.41 * (Math.cos(thigh) + Math.cos(calf));
    ankle.rotation.x = roll - Math.atan(grade) - calf;
  }
}

function reactToPour(a: StoryActorRig, t: number, i: number, shocked: boolean): void {
  const local = t - (shocked ? 4.52 + (i * 17 % 11) * 0.098 : 0);
  const startle = shocked ? ease(local, 0, 0.32) : 0;
  const lean = shocked ? ease(local, 0.24, 0.85) : 0;
  const gesture = lean * (0.5 + 0.5 * Math.sin(3.1 * local + a.phase));
  // Three out-and-back motions followed by a pause. Neighbours begin on different beats.
  const phase = (t * (0.84 + (i % 4) * 0.04) + a.phase) % 4;
  const wave = phase < 3 ? Math.sin(phase * Math.PI) ** 2 : 0;
  const lift = wave * (1 - startle);
  const turn = (i % 2 ? 1 : -1) * (shocked ? 0.31 * (1 - startle) : 0.12 * Math.sin(t + a.phase));
  a.torso.rotation.set(0.07 * lift + 0.24 * lean - 0.1 * startle, turn, 0.04 * gesture);
  a.head.rotation.set(-0.17 - 0.1 * startle, turn * 0.5, 0);
  a.rightArm.rotation.set(-0.64 - 0.56 * lift + 0.51 * startle - 0.22 * gesture, 0, -0.16 - 0.24 * lean);
  a.rightForearm.rotation.x = -1.29 + 0.59 * startle + 0.4 * lift;
  a.leftArm.rotation.set(-0.6 - 0.52 * lift - (i % 3 ? 0.93 : 0.2) * gesture, 0, 0.14);
  a.leftForearm.rotation.x = -1.26 + 0.43 * lift + 0.98 * gesture;
}

function throwEsrog(a: StoryActorRig, age: number, i: number): void {
  const gather = ease(age, -0.68, -0.53) - ease(age, -0.42, -0.24);
  const load = ease(age, -0.45, -0.18);
  const hips = ease(age, -0.23, -0.03);
  const drive = ease(age, -0.16, 0.035);
  const whip = ease(age, -0.1, 0.01);
  const follow = ease(age, 0, 0.26);
  const recover = ease(age, 0.28, 0.98);
  const point = recover * (0.72 + 0.28 * Math.sin(age * (2.4 + i % 3) + a.phase));
  const waiting = (1 - ease(age, -1.08, -0.68)) * Math.sin(age * 2.9 + a.phase);
  const twist = 0.21 * waiting + (0.52 + (i % 4) * 0.06) * (-load + 1.64 * drive - 0.64 * recover);
  a.torso.rotation.set(-0.14 * load + 0.36 * drive + 0.12 * follow - 0.21 * recover,
    twist, -0.11 * load + 0.2 * drive - 0.09 * recover);
  a.head.rotation.set(-0.16 - 0.17 * drive + 0.13 * recover, -0.75 * twist, 0);
  a.torso.position.z = -0.085 * load + 0.18 * hips - 0.07 * recover;
  a.torso.position.y = HIP_PIVOT_Y - 0.04 * (load - hips) - 0.025 * (follow - recover);
  a.leftLeg.rotation.x = -0.26 * load + 0.14 * recover;
  a.leftShin.rotation.x = 0.18 * (load - hips) + 0.09 * (drive - recover);
  a.rightLeg.rotation.x = -0.13 * load + 0.31 * hips - 0.12 * recover;
  a.rightShin.rotation.x = 0.32 * (load - hips) + 0.16 * (follow - recover);
  a.rightArm.rotation.set(-0.54 + 0.28 * waiting - 0.34 * gather - 2.64 * load + 1.15 * drive + 1.19 * follow - 0.75 * point,
    -0.39 * load + 0.21 * drive + 0.18 * recover, 0.23 * gather - 0.68 * load + 0.53 * drive + 0.7 * follow - 0.66 * recover);
  a.rightForearm.rotation.set(-1.05 - 0.27 * load + 1.16 * whip - 0.34 * follow + 0.29 * point, 0, 0.24 * gather);
  a.leftArm.rotation.set(-0.54 - 0.36 * waiting - 0.34 * gather - 0.63 * load + 0.78 * drive, 0, -0.23 * gather + 0.45 * load - 0.27 * recover);
  a.leftForearm.rotation.set(-1.05 + 0.36 * load - 0.53 * drive, 0, -0.24 * gather);
  // Bring the palms back together for the return of the lulav before gesturing.
  const take = ease(age, 0.28, 0.56) - ease(age, 0.76, 0.98);
  if (take > 0) {
    for (const arm of [a.rightArm, a.leftArm, a.rightForearm, a.leftForearm]) {
      const side = arm === a.rightArm || arm === a.rightForearm ? 1 : -1;
      const upper = arm === a.rightArm || arm === a.leftArm;
      arm.rotation.set(mix(arm.rotation.x, upper ? -0.88 : -1.05, take),
        arm.rotation.y * (1 - take), mix(arm.rotation.z, side * (upper ? 0.23 : 0.24), take));
    }
  }
}

function recoilFromVolley(a: StoryActorRig, t: number): void {
  const snap = ease(t, 0.62, 0.95);
  const shield = ease(t, 1.22, 2.23);
  const first = ease(t, 1.65, 2.61);
  const next = ease(t, 2.81, 3.74);
  const last = ease(t, 4.8, 5.59);
  const release = ease(t, ESROG_DROP, 6.01);
  const recover = ease(t, 9.8, 12.8);
  const flinch = ease(t, 2.34, 2.57) - ease(t, 2.63, 3.2) + ease(t, 4.74, 4.94) - ease(t, 5, 5.55);
  const step = (first + next + last) / 3;
  const stride = Math.sin(step * Math.PI * 3);
  const brace = ease(t, 6.26, 6.53) - ease(t, 6.58, 7.17) + ease(t, 8.72, 8.96) - ease(t, 9.1, 9.63);
  a.root.position.set((-24.4 + 1.48 * step) * AMAH, altarTopY * AMAH, (10.9 - 1.03 * step) * AMAH);
  a.root.rotation.y = -0.25 + 1.31 * ease(t, 0.76, 1.58) - 0.36 * shield;
  a.head.rotation.set(0.4 - 0.6 * snap + 0.58 * shield - 0.35 * recover, 0.7 * (snap - shield) + 0.23 * flinch, -0.1 * shield);
  a.torso.rotation.set(0.12 - 0.23 * snap + 0.57 * shield + 0.16 * flinch + 0.11 * brace - 0.31 * recover,
    0.35 * snap - 0.68 * shield + 0.35 * recover, -0.13 * shield + 0.18 * flinch);
  a.torso.position.y = HIP_PIVOT_Y - 0.055 * (shield - recover) - 0.04 * flinch;
  a.leftLeg.rotation.x = -0.17 * stride;
  a.rightLeg.rotation.x = 0.17 * stride;
  a.leftShin.rotation.x = Math.max(0, stride) * 0.35;
  a.rightShin.rotation.x = Math.max(0, -stride) * 0.35;
  a.rightArm.rotation.set(-0.3 - 0.55 * snap - 0.84 * shield + 0.7 * release - 0.35 * brace + 0.52 * recover, 0, -0.36 * shield);
  a.rightForearm.rotation.set(-0.35 - 0.75 * shield - 0.29 * release + 0.97 * recover, 0, 0.28 * shield);
  a.leftArm.rotation.set(-0.21 - 0.96 * snap - 0.77 * shield + 1.14 * recover, 0, 0.32 * shield);
  a.leftForearm.rotation.set(-0.48 - 1.16 * shield + 0.74 * recover, 0, -0.93 * shield + 0.67 * recover);
}

/** A single instanced fruit follows each pair of hands, then a ballistic arc and two diminishing bounces.
 * Sample the actual release pose once so jumping over a frame (or seeking backwards) cannot detach the fruit. */
function buildInstancedCrowdProps(mats: StageMats, geo: GeoPool, actors: StoryActorRig[], target?: StoryActorRig) {
  const lulavInst = new THREE.InstancedMesh(getLulavGeo(geo), mats.propVertexColor, actors.length);
  const fruit = new THREE.InstancedMesh(getEsrogGeo(geo), mats.esrog, actors.length);
  lulavInst.name = 'nisuch-lulavim';
  fruit.name = 'nisuch-esrogim';
  for (const inst of [lulavInst, fruit]) {
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.frustumCulled = false;
  }
  // Most first contacts are on the hearth or the paving east of the ramp. For glancing
  // blows sample the moving shoulder at the time of arrival, just as we sample the palm.
  const contacts: readonly (readonly [number, number] | 'shoulder' | 'horn')[] = [
    'shoulder', [-23.1, 11.98], [6.5, 25.7], [-22.25, 11.22],
    [-24.12, 13.91], [-20.96, 11.91], 'horn', [-25.31, 13.51],
    'shoulder', [-24.41, 13.45], [8.5, 30.6], [-23.52, 12.96],
    [-25.69, 10.85], [-23.38, 11.31], [6.5, 33.64], [-21.48, 13.81],
    [-24.12, 11.68], 'shoulder', [4.5, 36.68], [-24.92, 13.94],
    [-22.12, 13.88], [-23.07, 13.79], [8.5, 39.72], [-25.32, 11.68],
  ];
  const flights = target ? actors.map((a, i) => {
    throwEsrog(a, 0, i);
    a.root.updateMatrixWorld(true);
    const from = getForearmPalmWorldPos(a.rightForearm, new THREE.Vector3());
    const contact = contacts[i]!;
    const [release, flight] = ESROG_VOLLEY[i]!;
    const floor = (typeof contact !== 'string' && contact[0] > 0 ? 16.04 : altarTopY) * AMAH + CITRON_RADIUS;
    const to = new THREE.Vector3(), run = new THREE.Vector3();
    if (contact === 'horn') {
      to.set(SW_HORN.x + 0.18, floor + 0.4, SW_HORN.z + 0.075);
      run.set(0.61, 0, -0.19);
    } else if (contact === 'shoulder') {
      recoilFromVolley(target, release + flight);
      target.root.updateMatrixWorld(true);
      to.set(0.12, 0.43, 0.13).applyMatrix4(target.torso.matrixWorld);
      run.set(0.32 + i * 0.014, 0, i === 0 ? 0.23 : i === 8 ? 0.69 : 0.33);
    } else {
      to.set(contact[0] * AMAH, floor, contact[1] * AMAH);
      run.set(-0.22 - i % 5 * 0.068, 0, -0.19 - (i % 3) * 0.075);
    }
    const down = (from.y - to.y) / flight + 0.5 * GRAVITY * flight;
    const up = contact === 'shoulder' ? 0.68 : down * (contact === 'horn' ? 0.18 : 0.28);
    const first = (up + Math.sqrt(up * up + 2 * GRAVITY * (to.y - floor))) / GRAVITY;
    const second = 2 * (GRAVITY * first - up) * 0.36 / GRAVITY;
    return { from, to, run, floor, release, flight, up, first, second };
  }) : [];
  const otherPalm = new THREE.Vector3(), up = new THREE.Vector3();
  // The grip is 18 cm up the stem. Only interpolate between palms during the handoff.
  const holdLulav = (
    p: StoryActorRig, i: number, t: number, pass: number,
    lulavHand: 'right' | 'left' = 'right',
  ) => {
    _partQuat.setFromEuler(_partEuler.set(0.12 + 0.09 * Math.sin(t * 3.4 + p.phase),
      p.baseYaw, 0.07 * Math.sin(t * 2.4 + p.phase) - 0.22 * pass, 'YXZ'));
    getForearmPalmWorldPos(lulavHand === 'right' ? p.rightForearm : p.leftForearm, _partPos);
    if (pass > 0 && pass < 1) _partPos.lerp(getForearmPalmWorldPos(p.leftForearm, otherPalm), pass);
    up.set(0, 1, 0).applyQuaternion(_partQuat);
    _partPos.addScaledVector(up, -0.18);
    _partMat.compose(_partPos, _partQuat, _partScale.setScalar(1));
    lulavInst.setMatrixAt(i, _partMat);
  };
  /** Seconds since he let go of his Esrog, and how far the Lulav has gone over to his left hand for the throw. */
  const throwOf = (i: number, t: number): { age: number; pass: number } => {
    const f = flights[i];
    const age = f ? t - f.release : -1;
    return { age, pass: ease(age, -0.54, -0.43) - ease(age, 0.58, 0.74) };
  };
  const animate = (t: number) => {
    for (let i = 0; i < actors.length; i++) {
      const p = actors[i]!;
      const f = flights[i];
      const { age, pass } = throwOf(i, t);
      holdLulav(p, i, t, pass, pass === 1 ? 'left' : undefined);
      let pitch = 0, yaw = p.baseYaw;
      if (age < 0) getForearmPalmWorldPos(p.leftForearm, _partPos);
      _partScale.set(0.48, 0.48, 0.48);
      if (!f || age < 0) {
        if (pass > 0) _partPos.lerp(getForearmPalmWorldPos(p.rightForearm, otherPalm), pass);
        _partPos.y += 0.07 * Math.sin(pass * Math.PI);
      } else if (age < f.flight) {
        _partPos.lerpVectors(f.from, f.to, age / f.flight);
        _partPos.y += 0.5 * GRAVITY * age * (f.flight - age);
        pitch = age * (8 + i % 6);
        yaw += age * 4;
      } else {
        const dt = age - f.flight;
        const settle = Math.min(1, dt / (f.first + f.second + 0.32));
        _partPos.copy(f.to).addScaledVector(f.run, 1 - (1 - settle) ** 2);
        if (dt < f.first) _partPos.y += dt * (f.up - 0.5 * GRAVITY * dt);
        else {
          const b = Math.min(f.second, dt - f.first);
          _partPos.y = f.floor + 0.5 * GRAVITY * b * (f.second - b);
        }
        const impact = f.flight * (8 + i % 6);
        pitch = mix(impact, Math.ceil(impact / Math.PI) * Math.PI + Math.PI / 2, 1 - (1 - settle) ** 2);
        yaw += f.flight * 4 + settle * 2;
      }
      _partQuat.setFromEuler(_partEuler.set(pitch, yaw, 0, 'YXZ'));
      _partMat.compose(_partPos, _partQuat, _partScale);
      fruit.setMatrixAt(i, _partMat);
    }
    lulavInst.instanceMatrix.needsUpdate = fruit.instanceMatrix.needsUpdate = true;
  };
  /** Puts him in the pose in which he lets go, and gives the place where his Esrog then is. Null for who throws nothing. */
  const releaseOf = (i: number): THREE.Vector3 | null => {
    const f = flights[i];
    if (!f) return null;
    throwEsrog(actors[i]!, 0, i);
    actors[i]!.root.updateMatrixWorld(true);
    return f.from;
  };
  return { actors, lulavim: lulavInst, fruit, animate, throwOf, releaseOf };
}
type CrowdProps = ReturnType<typeof buildInstancedCrowdProps>;

/** So many of the crowd, those who stand nearest to the lens, hold the sculpted four kinds on `high` and `ultra`. */
const SCULPTED_FOUR_KINDS = 8;
/**
 * The hands of these pilgrims, closed so far that each can hold the Lulav as well as the Esrog: for the throw the two change places. `HandGrip` and the
 * places are as in a right hand: out of the palm, along the fingers and to the little finger, in metres from the wrist.
 */
const PILGRIM_GRIP: HandGrip = { bends: [1.555, 1.445, 1.23, 1.025, 1.3], round: 0.03, palm: 0.018, thumb: [0.012, 0.02] };
/** The hand that has just thrown. */
const LET_GO: HandGrip = { ...PILGRIM_GRIP, bends: [0.12, 0.08, 0.08, 0.12, 1.3] };
const PILGRIM_HOLDS = { lulav: [0.0725, 0.064, 0], esrog: [0.057, 0.058, -0.02] } as const;
const WRIST = 0.262;
/** The two hands stay so far apart from side to side, in metres of his own: what one holds does not touch the other. */
const HANDS_APART = 0.25;
/** For the right (1) or the left hand (-1): from a forearm to the hand as above, and where the hand holds something, in the space of the forearm. */
const pilgrimHand = (side: 1 | -1) => ({
  toHand: new THREE.Matrix4().set(0, 0, -1, 0, 0, -1, 0, -WRIST, -side, 0, 0, 0, 0, 0, 0, 1),
  seat: ([out, along, down]: readonly [number, number, number]): THREE.Matrix4 =>
    new THREE.Matrix4().set(0, side, 0, -side * down, 0, 0, -1, -WRIST - along, -side, 0, 0, -out, 0, 0, 0, 1),
});
const NO_ONE = new THREE.Matrix4().makeScale(0, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Gives the sculpted Lulav and Esrog to `who`, in place of the simple ones: the Lulav in the right hand and the Esrog in the left one (Sukkah 37b).
 * They are fetched only when the quality asks for them, and go with it. Call the result after the simple ones have moved. Until the sculpts
 * are here, and when they do not come, the simple ones stay.
 */
function sculptFourKinds(group: THREE.Group, { actors, lulavim, fruit, throwOf, releaseOf }: CrowdProps, who: readonly number[], dispose: (fn: () => void) => void) {
  interface Held { sculpt: ArbaMinimSculpt; lulavim: THREE.InstancedMesh; fruit: THREE.InstancedMesh; hands: { mesh: THREE.SkinnedMesh; open: THREE.BufferGeometry; closed: THREE.BufferGeometry[]; k: number }[]; leaves: { by: THREE.Vector3; turn: THREE.Quaternion }[] }
  let four: Held | null = null;
  let asked: MaterialQuality | null = null;
  const [right, left] = [pilgrimHand(1), pilgrimHand(-1)];
  const [lulavRight, lulavLeft, esrogRight, esrogLeft] = [right.seat(PILGRIM_HOLDS.lulav), left.seat(PILGRIM_HOLDS.lulav), right.seat(PILGRIM_HOLDS.esrog), left.seat(PILGRIM_HOLDS.esrog)];
  const drop = (): void => {
    if (!four) return;
    for (const { mesh, open, closed } of four.hands) {
      for (const geometry of closed) geometry.dispose();
      mesh.geometry = open;
    }
    for (const mesh of [four.lulavim, four.fruit]) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    four.sculpt.dispose();
    four = null;
  };
  const ask = async (quality: MaterialQuality): Promise<void> => {
    const { loadArbaMinim, closeHands } = await import('./sculptedHumanLoader');
    const sculpt = asked === quality ? await loadArbaMinim(quality) : null;
    if (!sculpt) return;
    if (asked !== quality || four) {
      sculpt.dispose();
      return;
    }
    const inHand = (shape: THREE.BufferGeometry): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(shape, sculpt.material, who.length);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      return mesh;
    };
    const own = inHand(sculpt.lulav);
    const ownFruit = inHand(sculpt.esrog);
    own.name = 'nisuch-lulavim-sculpted';
    ownFruit.name = 'nisuch-esrogim-sculpted';
    group.add(own, ownFruit);
    const hands: Held['hands'] = [];
    const leaves = who.map((i, k) => {
      const { root, rightForearm, leftForearm, baseYaw } = actors[i]!;
      const start = releaseOf(i);
      for (const mesh of root.children) {
        if (!(mesh instanceof THREE.SkinnedMesh) || mesh.name === 'proc-head-cloth') continue;
        const [r, l] = ([[rightForearm, right], [leftForearm, left]] as const).map(([bone, { toHand }]) =>
          ({ bone: mesh.skeleton.bones.indexOf(bone as THREE.Bone), toHand, grip: PILGRIM_GRIP })) as [HandToClose, HandToClose];
        // Both hands hold something, then only the left one, and then only the right one.
        hands.push({ mesh, open: mesh.geometry, closed: (start ? [[r, l], [{ ...r, grip: LET_GO }, l], [r]] : [[r, l]]).map((closing) => closeHands(mesh, closing)), k });
      }
      // The arc of the throw begins where the simple Esrog is. This one leaves the hand a little beside it, turned as he held it. The pose of this moment comes back with the next frame.
      const leave = { by: new THREE.Vector3(), turn: new THREE.Quaternion() };
      if (!start) return leave;
      hold(rightForearm, 1, 0);
      _partMat.multiplyMatrices(rightForearm.matrixWorld, esrogRight).decompose(leave.by, leave.turn, _partScale);
      leave.by.sub(start);
      leave.turn.premultiply(_partQuat.setFromAxisAngle(UP, -baseYaw));
      return leave;
    });
    four = { sculpt, lulavim: own, fruit: ownFruit, hands, leaves };
  };
  dispose(() => { asked = null; drop(); });
  const [across, along, thumb, from, to] = Array.from({ length: 5 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const [turn, back, raised] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  /** Turns a joint in the world. */
  const turnTo = (joint: THREE.Object3D, world: THREE.Quaternion): void => {
    joint.quaternion.copy(joint.parent!.getWorldQuaternion(back).invert()).multiply(world);
    joint.updateMatrixWorld(true);
  };
  /**
   * Brings the forearm of the right (1) or the left hand (-1) nearly to the level by this share, with the thumb up, so that what the hand holds stands up and
   * the palms look at each other. Without it the right palm turns to the front for the throw, and the left arm hangs free.
   */
  const hold = (forearm: THREE.Object3D, side: 1 | -1, share: number): void => {
    forearm.getWorldQuaternion(turn);
    along.set(0, -1, 0).applyQuaternion(turn);
    along.setY(0.25 * along.y - 0.06).normalize();
    thumb.set(0, 0, 0.25).applyQuaternion(turn).y += 0.75;
    thumb.addScaledVector(along, -thumb.dot(along)).normalize().multiplyScalar(side);
    along.negate();
    raised.setFromRotationMatrix(_partMat.makeBasis(thumb, along, across.crossVectors(thumb, along)));
    if (side > 0) turn.multiply(_partQuat.setFromAxisAngle(UP, -Math.PI));
    turnTo(forearm, turn.slerp(raised, share));
  };
  /** Moves the elbows out as far as the hands are too near each other. The forearms keep their direction. */
  const part = ({ root, rightArm, leftArm, rightForearm, leftForearm }: StoryActorRig): void => {
    const palm = (forearm: THREE.Object3D, at: THREE.Vector3) => root.worldToLocal(at.set(0, -WRIST - 0.06, 0).applyMatrix4(forearm.matrixWorld)).x;
    const short = HANDS_APART - (palm(leftForearm, from) - palm(rightForearm, to));
    if (short <= 0) return;
    for (const [arm, forearm, side] of [[rightArm, rightForearm, -1], [leftArm, leftForearm, 1]] as const) {
      forearm.getWorldQuaternion(raised);
      const shoulder = across.setFromMatrixPosition(arm.matrixWorld);
      from.setFromMatrixPosition(forearm.matrixWorld).sub(shoulder);
      to.set(side, 0, 0).transformDirection(root.matrixWorld).multiplyScalar(0.56 * short * root.matrixWorld.getMaxScaleOnAxis()).add(from);
      turnTo(arm, _partQuat.setFromUnitVectors(from.normalize(), to.normalize()).multiply(arm.getWorldQuaternion(turn)));
      turnTo(forearm, raised);
    }
  };
  const place = (t: number): void => {
    if (!four) return;
    const { leaves, hands } = four;
    const stage = who.map((i, k) => {
      const { rightForearm, leftForearm } = actors[i]!;
      const { age, pass } = throwOf(i, t);
      hold(rightForearm, 1, 1 - ease(age, -0.48, -0.3) + ease(age, 0.35, 0.62));
      hold(leftForearm, -1, age < 0 ? 1 : 1 - ease(age, 0.7, 0.95));
      part(actors[i]!);
      // The two change hands from one moment to the next: on the way they would go through the fingers.
      const swapped = pass > 0.5;
      four!.lulavim.setMatrixAt(k, _partMat.multiplyMatrices((swapped ? leftForearm : rightForearm).matrixWorld, swapped ? lulavLeft : lulavRight));
      if (age < 0) _partMat.multiplyMatrices((swapped ? rightForearm : leftForearm).matrixWorld, swapped ? esrogRight : esrogLeft);
      else {
        const { by, turn: held } = leaves[k]!;
        const still = 1 - ease(age, 0, 0.3);
        fruit.getMatrixAt(i, _partMat);
        _partMat.decompose(_partPos, _partQuat, _partScale);
        _partMat.compose(_partPos.addScaledVector(by, still), _partQuat.multiply(turn.identity().slerp(held, still)), _partScale.setScalar(1));
      }
      four!.fruit.setMatrixAt(k, _partMat);
      lulavim.setMatrixAt(i, NO_ONE);
      fruit.setMatrixAt(i, NO_ONE);
      return age < 0 ? 0 : swapped ? 1 : 2;
    });
    for (const { mesh, closed, k } of hands) mesh.geometry = closed[stage[k]!]!;
    for (const mesh of [lulavim, fruit, four.lulavim, four.fruit]) mesh.instanceMatrix.needsUpdate = true;
  };
  return (t: number): void => {
    const quality = textureQuality();
    const wanted = quality === 'high' || quality === 'ultra' ? quality : null;
    if (wanted !== asked) {
      drop();
      asked = wanted;
      if (wanted) ask(wanted).catch(() => { /* The simple ones stay. */ });
    }
    place(t);
  };
}

function nisuchLiquid(wine = false): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: wine ? 0x890b22 : 0x9ee6ff, emissive: wine ? 0x370311 : 0x367fa7,
    emissiveIntensity: 0.3, roughness: 0.11, transparent: true, opacity: wine ? 0.91 : 0.76, depthWrite: false,
  });
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
  return mat;
}

/** Bend the rings of one indexed cylinder in place. The mouth follows the wrist, the end stays on the stone or in the bowl. */
function nisuchPour(
  group: THREE.Group, geo: GeoPool, stream: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>,
  flask: THREE.Group, end: THREE.Vector3, start: number, dispose: (fn: () => void) => void,
) {
  const spout = flask.getObjectByName('spout-anchor')!;
  const onStone = start === 4.5;
  const from = new THREE.Vector3();
  const position = stream.geometry.getAttribute('position');
  const rest = position.array.slice();
  if (position instanceof THREE.BufferAttribute) position.setUsage(THREE.DynamicDrawUsage);
  stream.frustumCulled = false;
  const pool = new THREE.Mesh(geo.circle(onStone ? 0.32 : 0.112, 24), stream.material);
  const ripple = new THREE.Mesh(geo.torus(onStone ? 0.18 : 0.09, 0.003, 5, 24), stream.material);
  pool.rotation.x = ripple.rotation.x = -Math.PI / 2;
  pool.position.copy(end);
  ripple.position.copy(end).y += 0.004;
  const mist = new THREE.InstancedMesh(geo.sphere(0.005, 5, 4), stream.material, 12);
  mist.frustumCulled = false;
  group.add(stream, pool, ripple, mist);
  dispose(() => { mist.dispose(); stream.geometry.dispose(); stream.material.dispose(); });
  return (t: number) => {
    const age = t - start;
    const flowing = age >= 0 && t < 13;
    stream.visible = mist.visible = ripple.visible = flowing;
    pool.visible = age >= 0 && (onStone || flowing);
    if (age < 0) return;
    const spread = onStone ? 0.14 + 0.86 * ease(age, 0, 6.7) : 1;
    pool.scale.set(spread, spread * (onStone ? 0.7 : 1), 1);
    if (!flowing) return;
    // The vessel is staged in the overlay, whose matrix the host resets to base scale for each update.
    spout.getWorldPosition(from);
    const pulse = 1 + 0.06 * Math.sin(age * 16);
    for (let i = 0; i < position.count; i++) {
      const k = i * 3;
      const u = 0.5 - rest[k + 1]!;
      position.setXYZ(i, mix(from.x, end.x, u) + rest[k]! * pulse,
        mix(from.y, end.y, u * (0.28 + 0.72 * u)), mix(from.z, end.z, u) + rest[k + 2]! * pulse);
    }
    position.needsUpdate = true;
    ripple.scale.setScalar((0.2 + 0.8 * ((age * 3) % 1)) * spread);
    for (let i = 0; i < mist.count; i++) {
      const u = (age * 4 + i * 0.618) % 1;
      const r = u * (onStone ? 0.15 : 0.073);
      _partMat.makeTranslation(end.x + r * Math.cos(i * 2.4), end.y + 0.24 * u * (1 - u), end.z + r * Math.sin(i * 2.4));
      mist.setMatrixAt(i, _partMat);
    }
    mist.instanceMatrix.needsUpdate = true;
  };
}

/** The same flask leaves the palm, falls onto its side, skips once and rolls to a stop. */
function tumbleFlask(a: StoryActorRig, flask: THREE.Group) {
  recoilFromVolley(a, ESROG_DROP);
  a.root.updateMatrixWorld(true);
  const release = a.handHold.getWorldPosition(new THREE.Vector3());
  const restingY = altarTopY * AMAH + 0.125 * 0.58 + 0.04 * 0.58;
  const fall = Math.sqrt(2 * (release.y - restingY) / GRAVITY);
  const startRot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.45, a.root.rotation.y, 0, 'YXZ'));
  const side = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0.45, 0, 'YXZ'));
  return (t: number) => {
    const dt = t - ESROG_DROP;
    if (dt < 0) {
      flask.position.setFromMatrixPosition(a.handHold.matrixWorld);
      flask.rotation.set(mix(2.76, 0.45, ease(t, 0.55, 1.64)), a.root.rotation.y, 0, 'YXZ');
      return;
    }
    const bounce = clamp(dt - fall, 0, 0.29);
    const roll = 1 - (1 - clamp((dt - fall) / 1.1, 0, 1)) ** 2;
    flask.position.copy(release);
    flask.position.y -= 0.5 * GRAVITY * (Math.min(dt, fall) ** 2 - bounce * (0.29 - bounce));
    flask.position.x -= 0.53 * Math.min(dt, fall) + 0.34 * roll;
    flask.position.z += 0.31 * Math.min(dt, fall) + 0.16 * roll;
    flask.quaternion.slerpQuaternions(startRot, side, Math.min(1, dt / fall));
    flask.rotateY(-Math.PI * 2 * roll);
  };
}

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
  // Devarim 16:21 · Rambam, Avodas Kochavim 6:9: no tree may stand anywhere on Har HaBayis, at the size that the visitor chose.
  const half = shownMountHalf();
  const outside = spots.filter(([x, z]) => Math.abs(x) > half || Math.abs(z) > half);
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
/** Fillet interior corners of a multi-segment walk route with quadratic Bezier arcs for smooth gate turns. */
function filletRoute(raw: readonly (readonly [number, number])[]): (readonly [number, number])[] {
  if (raw.length < 3) return [...raw];
  const out: (readonly [number, number])[] = [raw[0]!];
  for (let i = 1; i < raw.length - 1; i++) {
    const a = raw[i - 1]!;
    const b = raw[i]!;
    const c = raw[i + 1]!;
    const lenPrev = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const lenNext = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const r = Math.min(1.2, lenPrev * 0.35, lenNext * 0.35);
    if (r < 0.05 || lenPrev < 1e-4 || lenNext < 1e-4) {
      out.push(b);
      continue;
    }
    const p: readonly [number, number] = [b[0] - ((b[0] - a[0]) / lenPrev) * r, b[1] - ((b[1] - a[1]) / lenPrev) * r];
    const q: readonly [number, number] = [b[0] + ((c[0] - b[0]) / lenNext) * r, b[1] + ((c[1] - b[1]) / lenNext) * r];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      const omt = 1 - t;
      out.push([
        omt * omt * p[0] + 2 * omt * t * b[0] + t * t * q[0],
        omt * omt * p[1] + 2 * omt * t * b[1] + t * t * q[1],
      ]);
    }
  }
  out.push(raw[raw.length - 1]!);
  return out;
}
function sampleRouteXZ(
  xz: readonly (readonly [number, number])[], cum: readonly number[], d: number,
): readonly [number, number] {
  const clamped = THREE.MathUtils.clamp(d, 0, cum[cum.length - 1]!);
  let i = 1;
  while (i < xz.length - 1 && cum[i]! < clamped) i++;
  const [x0, z0] = xz[i - 1]!;
  const [x1, z1] = xz[i]!;
  const seg = cum[i]! - cum[i - 1]!;
  const f = seg > 1e-9 ? (clamped - cum[i - 1]!) / seg : 1;
  return [x0 + (x1 - x0) * f, z0 + (z1 - z0) * f];
}
/** Point and smooth lookahead heading at fraction `u` (0..1) of the polyline `xz` whose running lengths are `cum`. */
function pointAlongRoute(
  xz: readonly (readonly [number, number])[], cum: readonly number[], u: number,
): [number, number, number] {
  const total = cum[cum.length - 1]!;
  const d = THREE.MathUtils.clamp(u, 0, 1) * total;
  const [px, pz] = sampleRouteXZ(xz, cum, d);
  const look = Math.min(0.45, total * 0.25);
  const [bx, bz] = sampleRouteXZ(xz, cum, d - look);
  const [ax, az] = sampleRouteXZ(xz, cum, d + look);
  return [px, pz, Math.atan2(ax - bx, az - bz)];
}
/** Linear read of evenly spaced ground heights at path fraction `u` (0..1). */
function sampleHeights(heights: readonly number[], u: number): number {
  const f = THREE.MathUtils.clamp(u, 0, 1) * (heights.length - 1);
  const i = Math.min(heights.length - 2, Math.floor(f));
  return THREE.MathUtils.lerp(heights[i]!, heights[i + 1]!, f - i);
}
/** One coordinate of `sampleRouteXZ` (0 = x, 1 = z): the same arithmetic, with no array made. For the loop of every frame. */
function routeCoord(xz: readonly (readonly [number, number])[], cum: readonly number[], d: number, axis: 0 | 1): number {
  const clamped = THREE.MathUtils.clamp(d, 0, cum[cum.length - 1]!);
  let i = 1;
  while (i < xz.length - 1 && cum[i]! < clamped) i++;
  const from = xz[i - 1]![axis];
  const to = xz[i]![axis];
  const seg = cum[i]! - cum[i - 1]!;
  const f = seg > 1e-9 ? (clamped - cum[i - 1]!) / seg : 1;
  return from + (to - from) * f;
}
/** Share of a walk of `dur` seconds that is done after `t`, and its rate. Everyone starts and stops softly, within 0.65 s. */
const eased = { u: 0, uRate: 0 };
function walkEase(t: number, dur: number): Readonly<typeof eased> {
  const soft = Math.min(0.65, dur * 0.22);
  const vMax = dur > soft ? 1 / (dur - soft) : 1 / Math.max(0.01, dur);
  const tCl = Math.max(0, Math.min(dur, t));
  if (soft <= 1e-4) {
    eased.u = tCl / Math.max(0.01, dur);
    eased.uRate = t < dur ? 1 / Math.max(0.01, dur) : 0;
  } else if (tCl < soft) {
    eased.u = (0.5 * vMax * tCl * tCl) / soft;
    eased.uRate = vMax * (tCl / soft);
  } else if (tCl > dur - soft) {
    const rem = dur - tCl;
    eased.u = 1 - (0.5 * vMax * rem * rem) / soft;
    eased.uRate = vMax * (rem / soft);
  } else {
    eased.u = vMax * (tCl - soft * 0.5);
    eased.uRate = vMax;
  }
  return eased;
}
/** Height of the ground in amos at fraction `uf` of a walk. `onSheniRamp`: the walk is on the ramp of the Second Temple altar. */
function walkHeightAt(wp: NonNullable<StoryActorRig['walkPath']>, onSheniRamp: boolean, uf: number): number {
  if (onSheniRamp) {
    return sheniRampY(wp.route
      ? routeCoord(wp.route.xz, wp.route.cum, THREE.MathUtils.clamp(uf, 0, 1) * wp.route.cum[wp.route.cum.length - 1]!, 1)
      : THREE.MathUtils.lerp(wp.from[2], wp.to[2], uf));
  }
  return wp.heights ? sampleHeights(wp.heights, uf) : THREE.MathUtils.lerp(wp.from[1], wp.to[1], uf);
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
    mats.woolRibbon.color.setHex(0xb82222);
    mats.woolRibbon.emissive.setHex(0x000000);
    mats.woolRibbon.emissiveIntensity = 0;
    actors = [];
    labels = [];
    projected.length = 0;
    fxUpdate = null;
    currentScene = null;
  };

  /** The platform of the king stands in the Second Houses on ordinary days (`HAKHEL_VARIANTS` in templeEras.ts). A story has its own, or people in its place. */
  const putHakhelPlatformsAway = (): void => {
    const platforms: THREE.Object3D[] = [];
    for (const era of ['Bayis Sheni', 'Bayis Sheni before Herod']) {
      group.parent?.getObjectByName(era)?.traverse((o) => { if (o.name.startsWith('sheni-hakhel-')) platforms.push(o); });
    }
    for (const o of platforms) {
      o.userData.storyHidden = true;
      o.visible = false;
    }
    putHakhelPlatformAway('story', true);
    addCleanup(() => {
      putHakhelPlatformAway('story', false);
      for (const o of platforms) {
        delete o.userData.storyHidden;
        o.visible = o.userData.avodahActive !== false && !o.userData.festivalHidden;
      }
    });
  };

  const setScene = (
    sceneId: string | null,
    standAt: (xAmos: number, zAmos: number, preferredY?: number) => Vec3,
  ): void => {
    clear();
    if (!sceneId) return;
    currentScene = sceneId;
    // The overlay is temporarily at base scale during setup and animation. Keep the
    // complete surveyed scene in world metres even after the overlay is scaled again.
    const surveyed = SURVEYED_STORY_SCENES.has(sceneId);
    const cast = surveyed ? new THREE.Group() : group;
    if (surveyed) {
      cast.name = 'Surveyed story ground';
      cast.matrixWorldAutoUpdate = false;
      group.add(cast);
    }
    putHakhelPlatformsAway();

    /**
     * The gown of a figure hides that it has feet and no legs. On steep steps the legs show. The gown then falls over the thighs and
     * the knees, in its own colour, and the shins below are bare like the feet.
     */
    const addLegs = (rig: StoryActorRig): void => {
      // The shades of one cloth fall into one bin, and the bin that is met most often is the cloth: a border is not.
      const seen = { bare: new Map<number, [THREE.Color, number]>(), cloth: new Map<number, [THREE.Color, number]>() };
      const tint = new THREE.Color();
      rig.root.traverse((o) => {
        if (!(o instanceof THREE.SkinnedMesh)) return;
        const { position, skinIndex, color } = o.geometry.attributes;
        for (let i = 0; position && skinIndex && color && i < position.count; i++) {
          const bone = skinIndex.getX(i), y = position.getY(i);
          const found = bone === 9 ? seen.bare : bone === 1 && y > 0.32 && y < 0.6 && position.getZ(i) > 0.05 ? seen.cloth : null;
          if (!found) continue;
          const bin = tint.fromBufferAttribute(color, i).getHex() & 0xc0c0c0;
          const [sum, n] = found.get(bin) ?? [new THREE.Color(0, 0, 0), 0];
          found.set(bin, [sum.add(tint), n + 1]);
        }
      });
      const [bare, cloth] = [seen.bare, seen.cloth].map((found) => {
        const most = [...found.values()].sort((a, b) => b[1] - a[1])[0];
        return most ? most[0].multiplyScalar(1 / most[1]).getHex() : 0xffffff;
      }) as [number, number];
      const thigh = geo.get(`climb-thigh:${cloth}`, () => mergeAndDispose([
        coloredPart(geo.sphere(0.092, 10, 7), cloth), coloredPart(geo.cyl(0.092, 0.078, 0.41, 10), cloth, [0, -0.205, 0]),
      ]));
      const shin = geo.get(`climb-shin:${cloth}:${bare}`, () => mergeAndDispose([
        coloredPart(geo.sphere(0.079, 10, 7), cloth),
        coloredPart(geo.cyl(0.078, 0.074, 0.2, 10), cloth, [0, -0.1, 0]),
        coloredPart(geo.cyl(0.05, 0.036, 0.16, 9), bare, [0, -0.25, 0]),
      ]));
      for (const [bone, part] of [[rig.leftLeg, thigh], [rig.rightLeg, thigh], [rig.leftShin, shin], [rig.rightShin, shin]] as const) {
        const mesh = new THREE.Mesh(part, mats.propVertexColor);
        mesh.name = 'climbing-leg';
        bone.add(mesh);
      }
    };
    /** The soft round shadow under someone's feet. */
    const contactDisc = (rig: StoryActorRig): THREE.Object3D | undefined =>
      rig.root.children.find((o) => o instanceof THREE.Mesh && o.material === humanBank.contactShadow);
    const place = (
      role: ActorRole,
      xA: number,
      zA: number,
      lookX: number,
      lookZ: number,
      action: ActorAction | 'kneel_place_salt',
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
        /** Deterministic complexion/hair/palette variety seed for crowds. */
        seed?: number;
        /** The treads under the walk, which he climbs foot by foot. */
        climb?: StairWay;
      } = {},
    ): StoryActorRig => {
      // Legacy placement key retained for the existing horn-clearance check. Both legs stay planted.
      if (action === 'kneel_place_salt') action = 'stand_place_salt';
      const rig = buildStoryActor(humanBank, role, action, opts.phase ?? actors.length * 0.9, opts.elder, opts.dress, opts.seed);
      const p0: Vec3 = opts.fixedY !== undefined ? [xA, opts.fixedY, zA] : standAt(xA, zA);
      rig.root.position.set(p0[0] * AMAH, p0[1] * AMAH, p0[2] * AMAH);
      rig.baseYaw = Math.atan2(lookX - xA, lookZ - zA);
      rig.root.rotation.y = rig.baseYaw;
      // Lets the staging audit check each figure's zone, posture and footing by role.
      rig.root.userData.storyActor = { role, action };
      if (opts.walkTo) {
        const p1: Vec3 = opts.fixedY !== undefined
          ? [opts.walkTo[0], opts.fixedY, opts.walkTo[1]]
          : standAt(opts.walkTo[0], opts.walkTo[1]);
        // With no fixed height the walker follows the real ground along the whole path, not a straight
        // line between the two end heights (which floats or buries him over slopes and steps).
        const rawXz: (readonly [number, number])[] = [[xA, zA], ...(opts.via ?? []), [opts.walkTo[0], opts.walkTo[1]]];
        const xz = opts.via?.length ? filletRoute(rawXz) : rawXz;
        const cum: number[] = [0];
        for (let i = 1; i < xz.length; i++) cum.push(cum[i - 1]! + Math.hypot(xz[i]![0] - xz[i - 1]![0], xz[i]![1] - xz[i - 1]![1]));
        const route = opts.via?.length ? { xz, cum } : undefined;
        let heights: number[] | undefined;
        if (opts.climb) {
          // The flat shadow under him would cut into the steps, so it goes while he climbs.
          rig.climb = { way: opts.climb, rightFirst: (opts.seed ?? 0) % 2 === 0, shadow: contactDisc(rig) };
          addLegs(rig);
        } else if (opts.fixedY === undefined) {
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
      cast.add(rig.root);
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
      cast.add(obj);
      return p;
    };

    // King Shlomo's bronze platform: five amos long, five wide and three high (Divrei HaYamim II 6:13).
    // Crafted with a two-tier stepped base plinth, corner pilasters, framed recessed relief panels with
    // raised bosses on all four sides, molded cornice crown, and three east-facing access steps.
    const placeKingDais = (xA: number): number => {
      replaceExhibits('Bayis Rishon', 'rishon-standing-dais');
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
      const root = group.parent?.getObjectByName(era);
      const matched: THREE.Object3D[] = [];
      if (root) {
        root.traverse((o) => {
          if (o !== root && names.includes(o.name)) matched.push(o);
        });
      }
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
      // Only the west end of the surveyed bridge travels with Sha’ar Shushan.
      templeScale: surveyed ? group.parent?.getObjectByName('Temple eras')?.getWorldScale(projVec).x : undefined,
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

    // Helper: lip-aligned wooden Chalil flute mounted on head bone (Bikkurim 3:3) so both hands grip the tube.
    const buildLipFluteProp = (): THREE.Group => {
      const fg = new THREE.Group();
      const tube = new THREE.Mesh(geo.cyl(0.014, 0.016, 0.36, 7), mats.wood);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, 0, 0.18);
      fg.add(tube);
      fg.position.set(0, 0.008, 0.115);
      fg.rotation.x = -0.06;
      return fg;
    };

    // Helper: attach Bikkurim basket slightly outboard on shoulderHold so it clears head & crown cleanly.
    const attachShoulderBasket = (rig: StoryActorRig, isGold: boolean): THREE.Group => {
      const basket = buildBikkurimBasketProp(mats, geo, isGold);
      basket.scale.setScalar(0.88);
      basket.position.set(-0.14, 0.06, 0.02);
      basket.rotation.z = 0.18;
      rig.shoulderHold.add(basket);
      return basket;
    };

    // Helper: 30-log oil pitcher prop for young Kohanim tending the Simchas Beis HaSho'evah lampstands (Sukkah 5:2).
    const buildOilPitcherProp = (): THREE.Group => {
      const pg = new THREE.Group();
      const bodyGeo = geo.get('merged:shohevah-oil-pitcher', () => mergeAndDispose([
        coloredPart(geo.lathe('shohevah-pitcher-lathe', [
          [0.0, 0.0], [0.09, 0.01], [0.15, 0.11], [0.16, 0.24],
          [0.10, 0.36], [0.06, 0.44], [0.09, 0.50], [0.075, 0.50], [0.05, 0.43],
        ], 12), null),
        coloredPart(geo.tube('shohevah-pitcher-handle', [
          [0.065, 0.43, 0], [0.15, 0.40, 0], [0.18, 0.29, 0], [0.14, 0.22, 0],
        ], 0.016, 8, 6), null),
      ]));
      pg.add(new THREE.Mesh(bodyGeo, mats.gold));
      pg.position.set(0, -0.06, 0.04);
      return pg;
    };

    // Helper: central ruin mound surface height matching buildChurbanRuins (Makkos 24b fox paws stay grounded).
    const ruinMoundY = (x: number, z: number): number => {
      const r = Math.hypot(x / 1.25, z);
      if (r <= 3.6) return 0.49;
      if (r >= 5.4) return 0;
      return 0.49 * (1 - (r - 3.6) / 1.8);
    };

    // =========================================================================
    // STORY 1: CHANAH'S SILENT PRAYER AT SHILOH
    // =========================================================================
    // Outside the court Eli wears a plain tunic and mantle. The garments of the service are not worn outside the Mikdash (Yoma 69a), and
    // the sash is worn only for the service (Rambam, Klei HaMikdash 8:11-12).
    const eliAtTheGate = { label: { en: 'Eli HaKohen', he: 'עלי הכהן' }, dress: 'civilian_shiloh', elder: true } as const;
    if (sceneId === 'chanah_approach') {
      // Quiet doorway ambient Kohanim & duplicate Kohen Gadol so Elkanah & Chanah's ascent stays uncluttered.
      replaceExhibits('Mishkan Shiloh', 'blessing--1', 'blessing-1', 'usher--1', 'usher-1', 'kohen_gadol_bigdei_zahav_incense_offering');
      // Monotonic Z-lanes through the open east gate (|z| <= 3.2) guarantee >= 1.5 amos pairwise separation with zero crossings!
      place('woman_shiloh', -26, 2.0, -75, -1.6, 'walk', {
        label: { en: 'Chanah', he: 'חנה' },
        via: [[-34, -1.6], [-41.5, -1.6]],
        walkTo: [-46, -1.6],
        walkDur: 10,
        seed: 1,
      });
      place('pilgrim_biblical', -24, 4.0, -75, 0.8, 'walk', {
        label: { en: 'Elkanah', he: 'אלקנה' },
        via: [[-34, 0.0], [-41.5, 0.0]],
        walkTo: [-45.5, 0.8],
        walkDur: 10,
        dress: 'civilian_shiloh',
        seed: 2,
      });
      place('pilgrim_biblical', -21, 5.8, -75, 3.0, 'walk', {
        via: [[-34, 1.6], [-41.5, 1.6]],
        walkTo: [-45.0, 3.0],
        walkDur: 10,
        dress: 'civilian_shiloh',
        seed: 5,
      });
      place('woman_shiloh', -22.5, 7.6, -75, 5.2, 'walk', {
        via: [[-34, 3.2], [-41.5, 3.2]],
        walkTo: [-44.5, 5.2],
        walkDur: 10,
        seed: 6,
      });
      place('kohen_white', -54, -4.4, -30, 0, 'idle');
      return;
    }

    if (sceneId === 'chanah_doorpost') {
      // The gate stays clear of its ushers, and there is no second Kohen Gadol in the House.
      replaceExhibits('Mishkan Shiloh', 'blessing--1', 'blessing-1', 'usher--1', 'usher-1', 'kohen_gadol_bigdei_zahav_incense_offering');
      // Eli HaKohen sits on the seat that the model draws by the doorpost of the gate, outside the court (Shmuel I 1:9, 4:18; Yoma 25a).
      const seat = SHILOH_ELI_SEAT;
      place('pilgrim_biblical', seat.x - seat.back, seat.z, seat.x + 6, seat.z, 'seated_watch', {
        ...eliAtTheGate,
        fixedY: seat.foot,
      });
      // Chanah stands before the gate and prays towards the House. She is more than four amos from him, for no one sits closer than that to a person in prayer (Berachos 31b),
      // and to the south of those who come and go through the gate (z = 0.3 and 1.9).
      place('woman_shiloh', -30, 4.4, -104, 0, 'daven', {
        label: { en: 'Chanah (Silent Amidah)', he: 'חנה בתפילת לחש' },
        seed: 1,
      });
      return;
    }

    if (sceneId === 'chanah_blessing') {
      // Suppress ambient Birkas Kohanim pair & duplicate ambient Kohen Gadol behind the open Masach!
      replaceExhibits('Mishkan Shiloh', 'blessing--1', 'blessing-1', 'usher--1', 'usher-1', 'kohen_gadol_bigdei_zahav_incense_offering');
      // Eli has risen from his seat by the gate and lifts both hands in blessing, angled slightly for clean hand-to-veil separation.
      place('pilgrim_biblical', -32.8, 5, -28.1, 4.3, 'bless', eliAtTheGate);
      place('woman_shiloh', -28.1, 4.3, -32.8, 5, 'speak_joy', {
        label: { en: 'Chanah', he: 'חנה' },
        seed: 1,
      });
      return;
    }

    if (sceneId === 'chanah_shmuel') {
      // The same gate as in the two scenes before. Elkanah's family brings the boy to Eli there (Shmuel I 1:25), and does not go in to the altar.
      replaceExhibits('Mishkan Shiloh', 'blessing--1', 'blessing-1', 'usher--1', 'usher-1', 'kohen_gadol_bigdei_zahav_incense_offering');
      // Eli has risen from his seat by the gate and blesses the boy.
      place('pilgrim_biblical', -32.8, 6, -30.2, 5.5, 'bless', eliAtTheGate);
      place('child_shmuel', -30.2, 5.5, -32.8, 6, 'idle', {
        label: { en: 'Young Shmuel HaNavi', he: 'שמואל הנער' },
      });
      place('woman_shiloh', -29.2, 3.3, -32.8, 6, 'speak_joy', {
        label: { en: 'Chanah', he: 'חנה' },
        seed: 1,
      });
      place('pilgrim_biblical', -28.6, 0.8, -32.8, 6, 'idle', {
        label: { en: 'Elkanah', he: 'אלקנה' },
        dress: 'civilian_shiloh',
        seed: 2,
      });
      // The three bulls (Shmuel I 1:24: "b'farim shloshah") stand north of the family, clear of the guards and their round.
      putObj(buildStoryOx(mats, geo), -30, -4.9, 0.15);
      putObj(buildStoryOx(mats, geo), -27.1, -5.2, -0.1);
      putObj(buildStoryOx(mats, geo), -28.5, -9.8, 0.05);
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
      // Elders of Israel in Ezras Yisrael (x >= 14), clear of Duchan stepped solids (x 17..21, |z| 7.5..20.5).
      for (const [idx, [ex, ez]] of ([[16, -11], [18, -7], [17, -3.5], [19.5, 0.5], [17, 4], [16, 12]] as const).entries()) {
        place('pilgrim_biblical', ex, ez, 11, 0, 'cheer', { seed: idx + 1 });
      }
      // Levi'im play harps (kinnor); ONLY Kohanim blow the silver Chatzotzros (Bamidbar 10:8, Divrei HaYamim II 5:12).
      for (let i = 0; i < 4; i++) {
        const isHarp = i % 2 === 0;
        const mus = place(isHarp ? 'levi_choir' : 'kohen_white', 6, -11 + i * 7.2, -40, 0, isHarp ? 'play_harp' : 'blow_trumpet', { fixedY: 0.06 });
        if (isHarp) mus.leftHandHold.add(buildHarpProp(mats, geo));
        else mus.head.add(buildLipTrumpetProp(mats, geo));
      }
      return;
    }

    if (sceneId === 'shlomo_aron') {
      // 4 Kohanim carrying the golden Aron HaBris (10-amah poles, Yoma 54a) into the First Temple Heichal toward the Devir!
      replaceExhibits('Bayis Rishon', 'copy: Aron HaBris', 'copy: Aron poles', 'copy: permanent Aron badim', 'rishon-veil-contact', 'rishon-veil-free', 'bread', 'lights', 'kohen_gadol_bigdei_zahav_incense_offering');
      const aronGroup = new THREE.Group();
      aronGroup.add(buildStoryAron(mats, geo, 10 * AMAH));
      // 4 carrying Kohanim offset laterally so the golden Badim poles rest along their inner shoulders (y = 1.36 m when lifted)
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
      // Lift poles gently by +0.24 m to sit flush at carrier shoulder level (y = 1.36 m) while advancing into the Devir!
      const startX = (ERA_LAYOUT.bayis_rishon.incenseX - 5) * AMAH;
      const endX = -119.5 * AMAH;
      aronGroup.position.set(startX, 0.08 * AMAH, 0);
      group.add(aronGroup);
      labels.push({
        id: 'aron-procession',
        text: { en: 'Kohanim Carrying the Aron HaBris', he: 'הכהנים נושאים את ארון הברית' },
        target: aronGroup,
        yOffsetM: 2.55,
      });

      // Radiant Cloud of Glory (Anan HaKavod) softly filling the Heichal — 1 InstancedMesh instead of 8 draws!
      const puffSpecs = Array.from({ length: 8 }, (_, i) => ({
        x: (-94 - i * 3.8) * AMAH,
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
          c.leftArm.rotation.x = -0.52;
          c.rightArm.rotation.x = -0.52;
          c.leftForearm.rotation.x = -1.25;
          c.rightForearm.rotation.x = -1.25;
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
      // Suppress static altar-top & ramp Kohanim so none stand inside the Stone Altar fire.
      replaceExhibits('Bayis Rishon', 'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2');
      const kingY = placeKingDais(11);
      // King Shlomo spreading his palms heavenward before the great Stone Altar & Molten Sea!
      place('king_shlomo', 11, 0, -40, 0, 'pray_arms_up', {
        label: { en: 'King Shlomo’s Prayer', he: 'תפילת שלמה המלך' },
        fixedY: kingY,
      });
      // The pilgrims stand on the flat Ezras Yisrael court (x >= 14), clear of the stepped Duchan solids.
      for (const [idx, [ex, ez]] of ([[24, -13], [22.8, -8.4], [20, -2.8], [24, 2.8], [20, 6], [24, 12]] as const).entries()) {
        place('pilgrim_biblical', ex, ez, -40, 0, 'daven', { seed: idx + 1 });
      }
      // Stand east of the 28-amah altar (x -27..+1), not against its eastern face.
      place('kohen_white', 3.4, 12, -40, 0, 'idle', { fixedY: 0.06 });
      place('kohen_white', 3.4, -12, -40, 0, 'idle', { fixedY: 0.06 });
      return;
    }

    if (sceneId === 'shlomo_fire') {
      // Suppress static altar-top, ramp, and upright court Kohanim/Levi'im during the universal prostration (Divrei HaYamim II 7:2–3).
      replaceExhibits(
        'Bayis Rishon',
        'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2',
        'silver-1', 'silver--1', 'service-1', 'service--1',
        'music-1-0', 'music-1-1', 'music-1-2', 'music-1-3',
        'music--1-0', 'music--1-1', 'music--1-2', 'music--1-3',
        'blessing-1', 'blessing--1',
      );
      // Keep King Shlomo's dais consistently at x = 11 across all 3 courtyard scenes (Divrei HaYamim II 6:13).
      placeKingDais(11);
      // Soft tapered translucent heavenly fire pillar grounded directly onto the Stone Altar (-13, 0)!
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
      fireColumn.position.set(-13 * AMAH, 9.05 * AMAH, 0);
      group.add(fireColumn);
      labels.push({
        id: 'heavenly-fire',
        text: { en: 'Heavenly Fire Descends', he: 'אש יורדת מן השמיים' },
        target: fireColumn,
        yOffsetM: 7.4,
      });

      // King Shlomo descends from his dais to bow beside it; ALL 6 ordinary Israelites bow strictly in Ezras Yisrael (x >= 17.5, Keilim 1:8-9)!
      place('king_shlomo', 11.5, 4.5, -13, 0, 'prostrate', {
        label: { en: 'King Shlomo & Israel Bowing', he: 'שלמה וישראל משתחווים' },
        labelYOffsetM: 1.55,
        fixedY: 0.06,
      });
      for (const [idx, [px, pz]] of ([[18, 5.5], [18, -5.5], [21, 3.0], [21, -3.0], [23.5, 9.5], [23.5, -9.5]] as const).entries()) {
        place('pilgrim_biblical', px, pz, -13, 0, 'prostrate', { fixedY: 0.06, seed: idx + 1 });
      }

      fxUpdate = (elapsed, sceneElapsed) => {
        // Heavenly fire descends from sky (y = 48 -> 9.05 amos) synced to 'sf_descend' SFX (t = 1.6..3.1 s).
        const drop = THREE.MathUtils.smoothstep(sceneElapsed, 1.6, 3.1);
        fireColumn.position.y = THREE.MathUtils.lerp(48, 9.05, drop) * AMAH;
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
    // STORY #36: SHIMON HATZADDIK'S FORTY YEARS OF MIRACLES (Ezra Bayis Sheni)
    // =========================================================================
    if (sceneId === 'shimon_goral') {
      // Suppress Ezra 3:10 foundation-day musicians so the Yom Kippur goat lottery stands solemn and uncluttered.
      replaceExhibits(
        'Bayis Sheni before Herod',
        'music--1-0', 'music--1-1', 'music--1-2', 'music--1-3',
        'music-1-0', 'music-1-1', 'music-1-2', 'music-1-3',
        'silver--1', 'silver-1',
      );
      // Narrow boxwood (eshkeroa) Kalpi urn — opening fitting only two hands (Yoma 39a; Rambam, Avodas Yom HaKippurim 3:1).
      const kalpiGroup = new THREE.Group();
      const kalpiWoodGeo = geo.get('merged:story-kalpi-wood-v2', () => {
        const [kw, kh, kd, wt] = [0.46, 0.88, 0.38, 0.055];
        const parts: THREE.BufferGeometry[] = [
          coloredPart(geo.box(kw + 0.14, 0.09, kd + 0.14), null, [0, 0.045, 0]),
          coloredPart(geo.box(kw + 0.06, 0.07, kd + 0.06), null, [0, 0.125, 0]),
          coloredPart(geo.box(wt, kh - 0.16, kd), null, [-(kw - wt) / 2, 0.16 + (kh - 0.16) / 2, 0]),
          coloredPart(geo.box(wt, kh - 0.16, kd), null, [(kw - wt) / 2, 0.16 + (kh - 0.16) / 2, 0]),
          coloredPart(geo.box(kw - 2 * wt, kh - 0.16, wt), null, [0, 0.16 + (kh - 0.16) / 2, -(kd - wt) / 2]),
          coloredPart(geo.box(kw - 2 * wt, kh - 0.16, wt), null, [0, 0.16 + (kh - 0.16) / 2, (kd - wt) / 2]),
          coloredPart(geo.box(wt + 0.05, 0.075, kd + 0.08), null, [-(kw - wt) / 2 - 0.02, kh + 0.02, 0]),
          coloredPart(geo.box(wt + 0.05, 0.075, kd + 0.08), null, [(kw - wt) / 2 + 0.02, kh + 0.02, 0]),
          coloredPart(geo.box(kw + 0.08, 0.075, wt + 0.05), null, [0, kh + 0.02, -(kd - wt) / 2 - 0.02]),
          coloredPart(geo.box(kw + 0.08, 0.075, wt + 0.05), null, [0, kh + 0.02, (kd - wt) / 2 + 0.02]),
        ];
        return mergeAndDispose(parts);
      });
      const kalpiCavity = new THREE.Mesh(geo.box(0.32, 0.06, 0.24), mats.charredWood);
      kalpiCavity.position.y = 0.78;
      kalpiGroup.add(new THREE.Mesh(kalpiWoodGeo, mats.wood), kalpiCavity);
      putObj(kalpiGroup, 7.8, -15, 0, 16.04);
      labels.push({
        id: 'kalpi-urn',
        text: { en: 'Boxwood Kalpi Urn', he: 'הקלפי מעץ אשכרוע' },
        target: kalpiGroup,
        yOffsetM: 1.25,
      });

      const shimon = place('kohen_gadol_lavan', 9.3, -15, 3.8, -15, 'raise_right_lot', {
        label: { en: 'Shimon HaTzaddik (Right Hand: “LaHashem”)', he: 'שמעון הצדיק — גורל ״לה׳״ בימינו' },
        fixedY: 16.04,
      });
      // Pale boxwood (eshkeroa) lot tablets in BOTH hands (Yoma 4:1: "LaHashem" in right, "La'Azazel" in left)
      const rightLot = new THREE.Mesh(geo.box(0.11, 0.14, 0.02), mats.boxwood);
      shimon.handHold.add(rightLot);
      const leftLot = new THREE.Mesh(geo.box(0.11, 0.14, 0.02), mats.boxwood);
      shimon.leftHandHold.add(leftLot);

      // Facing west, the Segan is on his right (north) and the Rosh Beis Av on his left (Yoma 3:9) — solemn Yom Kippur stance!
      place('kohen_white', 10.0, -17.5, 3.8, -15, 'idle', {
        label: { en: 'Segan HaKohanim', he: 'סגן הכהנים' },
        fixedY: 16.04,
      });
      place('kohen_white', 10.0, -12.5, 3.8, -15, 'daven', {
        label: { en: 'Rosh Beis Av', he: 'ראש בית אב' },
        fixedY: 16.04,
      });
      // Both Yom Kippur goats shifted +1.8 amos east so muzzle sits at x = 3.88, cleanly clear of Yesod (x <= 3.0)!
      const goatAzazel = putObj(buildStoryGoat(mats, geo, 'horns'), 5.3, -12.5, -Math.PI / 2, 16.04);
      const goatHashem = putObj(buildStoryGoat(mats, geo, 'neck'), 5.3, -17.5, -Math.PI / 2, 16.04);
      const gAzAnchor = new THREE.Object3D();
      gAzAnchor.position.set(goatAzazel[0] * AMAH, goatAzazel[1] * AMAH, goatAzazel[2] * AMAH);
      const gHaAnchor = new THREE.Object3D();
      gHaAnchor.position.set(goatHashem[0] * AMAH, goatHashem[1] * AMAH, goatHashem[2] * AMAH);
      group.add(gAzAnchor, gHaAnchor);
      labels.push(
        { id: 'goat-azazel', text: { en: 'Goat “La’Azazel”', he: 'שעיר לעזאזל' }, target: gAzAnchor, yOffsetM: 1.35 },
        { id: 'goat-hashem', text: { en: 'Goat “LaHashem”', he: 'שעיר לה׳' }, target: gHaAnchor, yOffsetM: 1.35 },
      );
      return;
    }

    if (sceneId === 'shimon_wool') {
      // Suppress ambient Birkas Kohanim pair standing on the Ulam landing behind Shimon during the crimson wool miracle.
      replaceExhibits('Bayis Sheni before Herod', 'blessing--1', 'blessing-1');
      // Gently curved, tapered draped crimson wool ribbon (Leshon Shel Zehoris, Yoma 67a) suspended from a
      // slender gilded crossbar anchored across the Ezra Ulam doorway reveal (x = -51.6, z = ±6.98 amos inner liners).
      const stripGroup = new THREE.Group();
      const spanM = 13.96 * AMAH;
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
        parts.push(coloredPart(geo.torus(0.062, 0.030, 8, 14), null, [0, 0.01, 0], [0, 0, 0]));
        const segsY = 20;
        const len = 2.05;
        const positions: number[] = [];
        const uvs: number[] = [];
        const indices: number[] = [];
        const widthAt = (u: number): number => {
          const flare = Math.sin(u * Math.PI * 0.78);
          const tip = Math.max(0.06, Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.62) / 0.38), 2))));
          return (0.068 + 0.092 * flare) * tip;
        };
        const swayX = (u: number): number => 0.11 * Math.sin(u * Math.PI * 1.45) + 0.045 * u * u;
        const waveZ = (u: number): number => 0.065 * Math.sin(u * Math.PI * 1.9);
        const thickAt = (u: number): number => 0.022 * (1 - 0.45 * u);
        for (let iy = 0; iy <= segsY; iy++) {
          const u = iy / segsY;
          const y = -u * len;
          const w = widthAt(u);
          const cx = swayX(u);
          const cz = waveZ(u);
          const th = thickAt(u);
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
      putObj(stripGroup, -51.6, 0, 0, 30.2);
      labels.push({
        id: 'crimson-wool',
        text: { en: 'Leshon Shel Zehoris Turning White!', he: 'לשון של זהורית מלבינה!' },
        target: ribbonPivot,
        yOffsetM: 0.55,
      });

      // Bigdei Lavan (Yoma 6:8–7:3: wool turns white while Kohen Gadol still wears white linen!); omit fixedY so standAt() fits any Ulam Shittah!
      place('kohen_gadol_lavan', -36.5, -2.2, -43, 0, 'daven', {
        label: { en: 'Shimon HaTzaddik', he: 'שמעון הצדיק' },
      });
      for (const [kx, kz] of [[-35.6, 3.0], [-36.2, -5.5], [-38.6, -4.8]] as const) {
        place('kohen_white', kx, kz, -43, 0, 'idle');
      }

      const crimsonCol = new THREE.Color(0xb82222);
      const snowWhite = new THREE.Color(0xffffff);
      const whiteEmissive = new THREE.Color(0xfff8e8);
      addCleanup(() => {
        mats.woolRibbon.color.setHex(0xb82222);
        mats.woolRibbon.emissive.setHex(0x000000);
        mats.woolRibbon.emissiveIntensity = 0;
      });
      fxUpdate = (elapsed, sceneElapsed) => {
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
      replaceExhibits('Bayis Sheni before Herod', 'kohen_gadol_bigdei_zahav_incense_offering', 'gadol', 'lights');
      // Shimon HaTzaddik closer to the Menorah, pouring a sculpted half-log bazach cruse into the exact Ner HaMa'aravi flame!
      const shimon = place('kohen_gadol_zahav', -98.8, 6.25, -100 - MENORAH.wickOut, 6.5, 'tend_menorah', {
        label: { en: 'Shimon HaTzaddik at the Menorah', he: 'שמעון הצדיק ליד המנורה' },
        fixedY: 22.08,
      });
      const oilCruse = new THREE.Mesh(geo.lathe('shimon-bazach', [
        [0, -0.07], [0.042, -0.065], [0.055, -0.01], [0.038, 0.04], [0.022, 0.075], [0.030, 0.095], [0.018, 0.095],
      ], 10), mats.gold);
      oilCruse.rotation.x = Math.PI * 1.32;
      const cruseSpout = new THREE.Object3D();
      cruseSpout.position.set(0, 0.095, 0);
      oilCruse.add(cruseSpout);
      shimon.handHold.add(oilCruse);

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
      const lampTargetX = (-100 - MENORAH.wickOut) * AMAH;
      const lampTargetY = (22.08 + MENORAH.height + MENORAH.wickY) * AMAH;
      const lampTargetZ = 6.5 * AMAH;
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
        shimon.rightArm.rotation.x = -1.62 + Math.sin(elapsed * 1.8) * 0.05;
        shimon.rightForearm.rotation.x = -0.25;
        shimon.root.updateMatrixWorld(true);
        cruseSpout.getWorldPosition(_spoutWorld);
        group.worldToLocal(_spoutWorld);
        const targetLocal = _vOff.copy(_lampWorld);
        group.worldToLocal(targetLocal);
        const dist = _spoutWorld.distanceTo(targetLocal);
        if (dist > 0.02 && dist < 1.8) {
          oilStream.visible = true;
          const drop = _spoutWorld.y - targetLocal.y;
          const arcLift = drop > 0.04 ? 0 : Math.max(0.04, 0.06 - drop * 0.25);
          for (let i = 0; i <= oilSegs; i++) {
            const u = i / oilSegs;
            const px = THREE.MathUtils.lerp(_spoutWorld.x, targetLocal.x, u);
            const pz = THREE.MathUtils.lerp(_spoutWorld.z, targetLocal.z, u);
            const py = drop > 0.04
              ? _spoutWorld.y - drop * (u * u)
              : THREE.MathUtils.lerp(_spoutWorld.y, targetLocal.y, u) + arcLift * 4 * u * (1 - u);
            _p.set(px, py, pz);
            const tx = targetLocal.x - _spoutWorld.x;
            const tz = targetLocal.z - _spoutWorld.z;
            const ty = drop > 0.04
              ? -2 * drop * u
              : (targetLocal.y - _spoutWorld.y) + arcLift * 4 * (1 - 2 * u);
            _tan.set(tx, ty, tz).normalize();
            const ref = Math.abs(_tan.y) > 0.92 ? _refAlt : _refUp;
            _side.crossVectors(_tan, ref).normalize();
            _binorm.crossVectors(_side, _tan).normalize();
            const radius = THREE.MathUtils.lerp(0.009, 0.0055, u);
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
      // Suppress stationary ambient ramp Kohanim alongside the walking log-bearers.
      replaceExhibits('Bayis Sheni before Herod', 'ramp-0', 'ramp-1', 'ramp-2');
      // Place Shimon on the east Azarah side of the ramp (slab top y = 16.04) so he and both ascending Kohanim stay unoccluded.
      place('kohen_gadol_zahav', 2, 19, -13, 8, 'idle', {
        label: { en: 'Shimon HaTzaddik', he: 'שמעון הצדיק' },
        fixedY: 16.04,
      });
      // Both Kohanim ascend strictly along the EAST side of the Kevesh ramp (Zevachim 62b)!
      const k1 = place('kohen_white', -9.5, 20, -9.5, 0, 'walk', {
        label: { en: 'Kohanim with Two Logs', he: 'כהנים עם שני גזירי עצים' },
        walkTo: [-9.5, 15],
        walkDur: 9,
        fixedY: sheniRampY(20),
      });
      const log1 = new THREE.Mesh(geo.cyl(0.06, 0.06, 0.72, 7), mats.wood);
      log1.rotation.x = Math.PI / 2;
      k1.shoulderHold.add(log1);

      const k2 = place('kohen_white', -7.5, 23, -7.5, 0, 'walk', {
        walkTo: [-7.5, 13],
        walkDur: 9,
        fixedY: sheniRampY(23),
      });
      const log2 = new THREE.Mesh(geo.cyl(0.06, 0.06, 0.72, 7), mats.wood);
      log2.rotation.x = Math.PI / 2;
      k2.shoulderHold.add(log2);
      return;
    }

    // =========================================================================
    // STORY 4: KING AGRIPPAS CARRYING HIS BIKKURIM BASKET (Herodian Bayis Sheni)
    // =========================================================================
    if (sceneId === 'agrippas_steps') {
      // Vibrant Bikkurim procession climbing the Southern Steps. These treads have the same height in amos at every size of the amah,
      // and the mikva'os of the Ophel begin farther south. The hill below keeps its height when the amah grows.
      const { treads } = southernSteps('sheni', 2, terrainHeightAt);
      const [stepCos, stepSin] = [Math.cos(HERODIAN_WALLS_AMOS.southYaw), Math.sin(HERODIAN_WALLS_AMOS.southYaw)];
      /** A place in amos, `u` metres east of the middle of the flight and on the middle of a tread. Broad treads have odd numbers. */
      const onTread = (u: number, tread: number): readonly [number, number] => {
        const d = (treads[tread]!.d0 + treads[tread]!.d1) / 2;
        return [HERODIAN_AMOS.doubleGate[0] + (u * stepCos + d * stepSin) / AMAH, HERODIAN_AMOS.doubleGate[1] + (d * stepCos - u * stepSin) / AMAH];
      };
      const CLIMB = 10;
      /** The way up from a tread, for a foot that reaches `toe` forward. `back`: how far it moves back on a narrow tread. */
      const wayUp = (tread: number, toe: number, back = 0): StairWay => {
        const way = treads.slice(tread - CLIMB, tread + 1).reverse();
        const middle = ({ d0, d1 }: typeof way[number]): number => (d0 + d1) / 2;
        const at = way.map((t) => middle(way[0]!) - middle(t));
        const deep = way.map(({ d0, d1 }) => d1 - d0);
        return { at, toe, y: way.map(({ y }) => y), foot: at.map((d, i) => d - (deep[i]! < 0.4 ? back : 0)), edge: at.map((d, i) => d - deep[i]! / 2) };
      };

      // The hooves of the ox stand on the treads before and behind its middle.
      const { ox, climb: leadOx } = buildClimbingOx(mats, geo, wayUp(29, 0.07), wayUp(31, 0.07), { gildedHorns: true, garland: true });
      const [oxFrom, oxTo] = [onTread(0.12, 30), onTread(0.12, 30 - CLIMB)];
      const oxWay = wayUp(30, 0);
      ox.rotation.y = Math.PI + HERODIAN_WALLS_AMOS.southYaw; // facing up the steps
      const walkOx = (seconds: number): void => {
        const d = walkEase(seconds, 10).u * oxWay.at.at(-1)!;
        const part = d / oxWay.at.at(-1)!;
        ox.position.set(THREE.MathUtils.lerp(oxFrom[0], oxTo[0], part) * AMAH, stairLine(oxWay, d), THREE.MathUtils.lerp(oxFrom[1], oxTo[1], part) * AMAH);
        leadOx(d);
      };
      walkOx(0);
      group.add(ox);
      labels.push({
        id: 'bikkurim-ox',
        text: { en: 'Gilded-Horn Ox', he: 'שור שקרניו מצופות זהב' },
        target: ox,
        yOffsetM: 2.1,
      });

      /** Someone who climbs ten steps in the procession, from a tread `u` metres east of the middle. */
      const climber = (role: ActorRole, u: number, tread: number, action: ActorAction, opts: { label?: BilingualText; seed?: number; walkDur: number }): StoryActorRig =>
        place(role, ...onTread(u, tread), ...onTread(u, 0), action, { ...opts, walkTo: onTread(u, tread - CLIMB), climb: wayUp(tread, 0.165, 0.048) });
      const flutist = climber('pilgrim_herodian', 1.9, 27, 'play_flute', {
        label: { en: 'Flute Player (Chalil)', he: 'החליל המכה לפניהם' },
        walkDur: 10,
        seed: 1,
      });
      flutist.head.add(buildLipFluteProp());

      const agrippas = climber('king_agrippas', -1.6, 33, 'carry_shoulder', {
        label: { en: 'King Agrippas', he: 'אגריפס המלך' },
        walkDur: 10,
      });
      attachShoulderBasket(agrippas, true);

      for (const [idx, [u, tread, walkDur]] of ([[0.9, 35, 10.3], [2.7, 33, 9.8], [-3.1, 35, 10], [4.2, 35, 10.5]] as const).entries()) {
        attachShoulderBasket(climber('pilgrim_herodian', u, tread, 'carry_shoulder', { walkDur, seed: idx + 2 }), false);
      }
      // Jerusalem artisans rising beside the approach to greet the pilgrims (Bikkurim 3:3)
      for (const artisan of [
        place('pilgrim_herodian', ...onTread(4.6, 19), -98, 536, 'speak_joy', { seed: 10 }),
        place('pilgrim_herodian', ...onTread(-3.8, 17), -98, 536, 'idle', { seed: 11 }),
      ]) contactDisc(artisan)?.scale.setScalar(0.94); // a broad tread is 0.72 m deep

      fxUpdate = (_elapsed, sceneElapsed) => walkOx(sceneElapsed);
      return;
    }

    if (sceneId === 'agrippas_shoulder') {
      // King Agrippas carrying the golden Bikkurim basket on his own shoulder across Ezras Nashim (floor y = 6.04)!
      const agrippas = place('king_agrippas', 96, 6, 40, 0, 'carry_shoulder', {
        label: { en: 'King Agrippas Carrying His Basket', he: 'אגריפס המלך נושא את הטנא על כתפו' },
        walkTo: [68, 2],
        walkDur: 10,
        fixedY: 6.04,
      });
      attachShoulderBasket(agrippas, true);

      for (const [idx, [px, pz]] of ([[92, 9], [99, 1.5], [100, 9.5], [103, 4]] as const).entries()) {
        const p = place('pilgrim_herodian', px, pz, 40, 0, 'carry_shoulder', {
          walkTo: [px - 28, pz - 4],
          walkDur: 10,
          fixedY: 6.04,
          seed: idx + 2,
        });
        attachShoulderBasket(p, false);
      }
      return;
    }

    if (sceneId === 'agrippas_hallel') {
      // Suppress ambient entry Kohanim & semicircular-step musicians so the Duchan choir stays uncluttered.
      replaceExhibits('Bayis Sheni', 'entry-1', 'entry--1', 'music--1-0', 'music--1-1', 'music--1-2', 'music--1-3', 'music-1-0', 'music-1-1', 'music-1-2', 'music-1-3');
      const agrippas = place('king_agrippas', 28, 2, -13, 0, 'carry_shoulder', {
        label: { en: 'King Agrippas Entering Azarah', he: 'אגריפס המלך נכנס לעזרה' },
        walkTo: [15.2, 2],
        walkDur: 10,
      });
      attachShoulderBasket(agrippas, true);

      // Levi'im sing & play kinnoros ON THE DUCHAN (x in [12, 14]); ONLY Kohanim blow silver Chatzotzros (Bamidbar 10:8)!
      const choirSpots: readonly [number, number][] = [[12.4, -5.2], [13.0, -8.5], [12.4, -11.2], [12.4, 5.2], [13.0, 8.5], [12.4, 11.2]];
      for (let i = 0; i < choirSpots.length; i++) {
        const [lx, lz] = choirSpots[i]!;
        const isTrumpet = i % 3 === 1;
        const mus = place(isTrumpet ? 'kohen_white' : 'levi_choir', lx, lz, 16, 2, isTrumpet ? 'blow_trumpet' : 'play_harp', {
          label: i === 0
            ? { en: 'Levitical Choir on the Duchan (Psalm 30)', he: 'מקהלת הלוויים על הדוכן (תהילים ל׳)' }
            : i === 1
              ? { en: 'Kohanim (Silver Trumpets)', he: 'כהנים בחצוצרות הכסף' }
              : undefined,
        });
        if (isTrumpet) mus.head.add(buildLipTrumpetProp(mats, geo));
        else mus.leftHandHold.add(buildHarpProp(mats, geo));
      }
      return;
    }

    if (sceneId === 'agrippas_tenufah') {
      // Halachically accurate Tenufah beside the SOUTHWEST corner of the Mizbeach (floor y = 16.04), hands synchronized!
      const agrippas = place('king_agrippas', -25.4, 21.3, -23.2, 20.1, 'tenufah', {
        label: { en: 'King Agrippas (Mikra Bikkurim)', he: 'אגריפס המלך במקרא ביכורים' },
        fixedY: 16.04,
        phase: 0,
      });
      const kohen = place('kohen_white', -23.2, 20.1, -25.4, 21.3, 'tenufah_kohen', {
        label: { en: 'Officiating Kohen (Tenufah)', he: 'הכהן מניף עמו את הטנא' },
        fixedY: 16.04,
        phase: 0,
      });
      const sharedBasket = buildBikkurimBasketProp(mats, geo, true);
      group.add(sharedBasket);
      const _lp = new THREE.Vector3();
      const _rp = new THREE.Vector3();
      fxUpdate = (_elapsed, sceneElapsed) => {
        if (sceneElapsed >= 6.5) {
          // Set down gently beside the SW corner of the Altar (Bikkurim 3:6)
          sharedBasket.position.set(-26.2 * AMAH, 16.04 * AMAH, 17.8 * AMAH);
          agrippas.action = 'daven';
          kohen.action = 'idle';
        } else {
          agrippas.action = 'tenufah';
          kohen.action = 'tenufah_kohen';
          getForearmPalmWorldPos(agrippas.leftForearm, _lp);
          getForearmPalmWorldPos(agrippas.rightForearm, _rp);
          sharedBasket.position.addVectors(_lp, _rp).multiplyScalar(0.5);
          sharedBasket.position.y -= 0.04;
        }
      };
      update(0, 0);
      return;
    }

    // The Makkos 24b fox: one choreography shared by both ruin scenes. All times are scene-seconds.
    const addAkivaFox = (ruins: THREE.Group, choreographed: boolean): ((s: number) => void) => {
      const rig = buildStoryFox(mats, geo);
      rig.group.scale.setScalar(1.22);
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
      const PAUSE_YAW = 1.3; // body stays on its path; only the head turns toward the four Tannaim (south of the fox)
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
        rig.group.position.set(pos.x, ruinMoundY(pos.x, pos.z), pos.z);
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
      // POST-CHURBAN ruined Kodesh HaKodashim (Makkos 24b / Michah 3:12): Even HaShtiyah centered at canonical datum x = -124 amos!
      const ruins = buildChurbanRuins(mats, geo);
      putObj(ruins, -124, 0, 0, 0);
      // Rabban Gamliel, R' Elazar ben Azaryah and R' Yehoshua bowed in grief, facing the ruined Devir (north of them).
      // They stand on Har HaBayis south of the Chel (z > 83): the site keeps its kedushah in ruins (Beis HaBechirah 6:16),
      // so nobody walks in the place of the Azarah or the Heichal, and they see the fox from there.
      place('tanna_sage', -119, 87.2, -124, 0, 'weep', { label: { en: 'Rabban Gamliel', he: 'רבן גמליאל' }, fixedY: 0 });
      place('tanna_sage', -115.4, 86.2, -124, 0, 'weep', { label: { en: 'R’ Elazar ben Azaryah', he: 'ר׳ אלעזר בן עזריה' }, fixedY: 0 });
      place('tanna_sage', -111.6, 87.4, -124, 0, 'weep', { label: { en: 'Rabbi Yehoshua', he: 'רבי יהושע' }, fixedY: 0 });
      // Rabbi Akiva stands calm and radiant, gazing toward the eastern sky
      place('tanna_sage', -106.6, 86.4, -78, 62, 'speak_joy', {
        label: { en: 'Rabbi Akiva (Smiling)', he: 'רבי עקיבא (מחייך)' },
        fixedY: 0,
      });
      const stepFox = addAkivaFox(ruins, true);
      fxUpdate = (_elapsed, sceneElapsed) => stepFox(sceneElapsed);
      return;
    }

    if (sceneId === 'akiva_faith') {
      // Still on Har HaBayis outside the Chel, with the ruins (canonical x = -124 datum) behind them, Rabbi Akiva consoles his colleagues as dawn glows in the east.
      const ruins = buildChurbanRuins(mats, geo);
      putObj(ruins, -124, 0, 0, 0);
      addEastGlow(ruins);
      place('tanna_sage', -118.5, 87.0, -109, 87.0, 'consoling', {
        label: { en: 'Rabbi Akiva', he: 'רבי עקיבא' },
        fixedY: 0,
      });
      place('tanna_sage', -112.5, 83.9, -118.5, 87.0, 'comforted', { label: { en: 'Rabban Gamliel', he: 'רבן גמליאל' }, fixedY: 0 });
      place('tanna_sage', -111.5, 87.1, -118.5, 87.0, 'comforted', { label: { en: 'R’ Elazar ben Azaryah', he: 'ר׳ אלעזר בן עזריה' }, fixedY: 0 });
      place('tanna_sage', -112.5, 90.6, -118.5, 87.0, 'comforted', { label: { en: 'Rabbi Yehoshua', he: 'רבי יהושע' }, fixedY: 0 });
      const stepFox = addAkivaFox(ruins, false);
      fxUpdate = (_elapsed, sceneElapsed) => {
        stepFox(sceneElapsed);
        mats.dawnGlow.opacity = 0.04 + 0.20 * THREE.MathUtils.smoothstep(sceneElapsed, 0, 26);
      };
      return;
    }

    if (sceneId === 'akiva_shlishi_dawn') {
      // Zechariah 8:4–5 fulfilled on the sunlit EAST esplanade of the Third Beis HaMikdash: NO trees anywhere on Har HaBayis (Devarim 16:21).
      // All actors & paths stay clear of ezrasNashimThird east wall (x = 183.5..186) and soregAndChel (x = 197).
      const seat = (role: ActorRole, x: number, z: number, seed: number, label?: BilingualText): void => {
        const rig = place(role, x, z, x + 12, z, 'seated_staff', { elder: true, fixedY: 0, seed, label });
        const staff = buildWalkingStaff(geo, mats);
        rig.handHold.add(staff);
        staffed.push({ rig, staff });
      };
      for (const [zc, len] of [[13.0, 5.4], [29.5, 3.6]] as const) {
        putObj(buildStoneBench(geo, mats, len), 170.9, zc, Math.PI / 2, 0);
      }
      seat('modern_frum', 170.9, 10.8, 1, { en: 'Elders Seated with Staffs (Zechariah 8:4)', he: 'זקנים יושבים ואיש משענתו בידו' });
      seat('modern_frum', 170.9, 13.0, 2);
      seat('modern_frum', 170.9, 15.2, 3);
      seat('woman_modern', 170.9, 28.4, 4, { en: 'Elderly Women Seated', he: 'זקנות יושבות ברחובות' });
      seat('woman_modern', 170.9, 30.6, 5);
      // Children skipping cleanly west of ezrasNashimThird wall (x <= 179.5) in front of the elders (Zechariah 8:5)
      const rings: { cx: number; cz: number; r: number; w: number; kids: StoryActorRig[] }[] = [
        { cx: 176.2, cz: 18.0, r: 2.6, w: 0.85, kids: [] },
        { cx: 175.8, cz: 28.5, r: 2.2, w: -0.95, kids: [] },
      ];
      rings[0]!.kids.push(
        place('child_modern', 176.2, 18.0, 0, 0, 'skip_play', { fixedY: 0, seed: 10, label: { en: 'Children Playing (Zechariah 8:5)', he: 'ילדים וילדות משחקים ברחובותיה' } }),
        place('child_modern', 176.2, 18.0, 0, 0, 'skip_play', { fixedY: 0, phase: 2.1, seed: 11 }),
        place('child_modern', 176.2, 18.0, 0, 0, 'skip_play', { fixedY: 0, phase: 4.2, seed: 12 }),
      );
      rings[1]!.kids.push(
        place('child_modern', 175.8, 28.5, 0, 0, 'skip_play', { fixedY: 0, phase: 1.0, seed: 13 }),
        place('child_modern', 175.8, 28.5, 0, 0, 'skip_play', { fixedY: 0, phase: 3.3, seed: 14 }),
      );
      // Families routed cleanly through the |z| <= 5 central gate lane to clear ezrasNashimThird & soregAndChel walls!
      const ascend: readonly (readonly [ActorRole, number, number, number, number])[] = [
        ['modern_frum', 202, 2.2, 150, 12], ['woman_modern', 204, 4.0, 153, 14.5], ['child_modern', 200, 3.2, 148, 13.5],
        ['modern_frum', 202, -2.2, 150, -9], ['woman_modern', 204, -4.0, 153, -11.5], ['child_modern', 200, -3.2, 148, -10.5],
      ];
      ascend.forEach(([role, x0, z0, x1, z1], i) => {
        place(role, x0, z0, x1, z1, 'walk', {
          via: [[199, z0 * 0.5], [180, z0 * 0.5]],
          walkTo: [x1, z1], walkDur: 15, fixedY: 0, phase: i * 0.7, seed: 20 + i,
          label: i === 0 ? { en: 'Families Ascending Barefoot', he: 'משפחות עולות יחפות להר ה׳' } : undefined,
        });
      });
      // Two Kohanim sound the silver Chatzotzros west of ezrasNashimThird wall (x = 181.5), facing the rising sun
      for (const [i, kz] of ([13, 21] as const).entries()) {
        const k = place('kohen_white', 181.5, kz, 230, kz, 'blow_trumpet', {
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
          treeSpots.push([tzx, tz, gradedTerrainHeightAt(tzx * AMAH, tz * AMAH), 1.7 + ((i + side + 2) % 3) * 0.25]);
        }
      });
      const [treeBodies, treeFruits] = buildInstancedSpringTrees(mats, geo, treeSpots);
      group.add(treeBodies, treeFruits);
      sceneInstanced.push(treeBodies, treeFruits);

      // Families and an elder on the eastern approach, just outside the Outer East Gate, looking out over the living stream
      place('modern_frum', 262, -7.5, 300, -7.5, 'speak_joy', {
        label: { en: 'Joy Beside the Living Spring', he: 'שמחה ליד המעיין החי' },
        seed: 1,
      });
      place('woman_modern', 261.5, -4.2, 300, -4.2, 'speak_joy', { seed: 2 });
      place('child_modern', 264.5, -5.8, 300, -5.8, 'cheer', { seed: 3 });
      const elder = place('modern_frum', 260.5, -10.8, 300, -10.8, 'idle', { elder: true, seed: 4 });
      const elderStaff = buildWalkingStaff(geo, mats);
      elder.handHold.add(elderStaff);
      staffed.push({ rig: elder, staff: elderStaff });
      place('modern_frum', 263.5, -13.2, 300, -13.2, 'speak_joy', { seed: 5 });

      // Shimmering water droplets along the stream from the Outer East Gate outward (x = 248..330): 28 draws -> 1 InstancedMesh
      const sparkXs: number[] = [];
      for (let i = 0; sparkXs.length < 28; i++) {
        const x = 248 + i * 3.1;
        if (x > 269 && x < 281) continue; // the waterfall over the eastern edge of the platform
        sparkXs.push(x);
      }
      const sparkBase = sparkXs.map((x, i) => {
        const z = zAt(x) + (i % 2 ? 0.45 : -0.45) * halfAt(x);
        const y = x < 258 ? THREE.MathUtils.lerp(0.0, -3.4 * AMAH, THREE.MathUtils.clamp((x - 250) / 7, 0, 1))
          : x <= 269 ? -3.4 * AMAH
            : gradedTerrainHeightAt(x * AMAH, z * AMAH) + 0.16;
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
    // STORY #63: THE ESROGIM OF SUKKOS — THE TZEDUKI KOHEN AT NISUCH HAMAYIM (Sukkah 48b: `a certain Tzeduki`, not a Kohen Gadol)
    // (Mishnah Sukkah 4:9 · Sukkah 48b · Tosefta Sukkah 3:16 — Bayis Sheni before Herod)
    // All lay pilgrims stand strictly in Ezras Yisrael (x >= 14, y = 13.54, Keilim 1:8–9)!
    // =========================================================================
    if (sceneId.startsWith('esrog_')) {
      replaceExhibits('Bayis Sheni before Herod', 'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2',
        'wash-east', 'wash-south', 'blessing-1', 'blessing--1', 'service-1', 'service--1', 'silver-1', 'silver--1', 'music-1-0', 'music-1-1', 'music-1-2', 'music-1-3',
        'music--1-0', 'music--1-1', 'music--1-2', 'music--1-3', 'entry-1', 'entry--1');
      const gate = sceneId === 'esrog_water_gate';
      const ascent = sceneId === 'esrog_kevesh_ascent';
      const defiance = sceneId === 'esrog_feet_pour';
      const volley = sceneId === 'esrog_pelted';
      const finale = sceneId === 'esrog_hagbah_yadecha';
      const effects: ((t: number) => void)[] = [];
      const fitPriestRobe = (a: StoryActorRig) => {
        const garment = a.root.children.find(o => o instanceof THREE.SkinnedMesh && o.material === humanBank.clothMat);
        if (!(garment instanceof THREE.SkinnedMesh)) return;
        const walking = !!a.walkPath;
        const sash = a.action === 'stand_place_salt';
        if (walking) {
          nisuchJoint(garment.skeleton, 9, -0.41, 0);
          nisuchJoint(garment.skeleton, 10, -0.41, 0);
        } else if (sash) {
          nisuchJoint(garment.skeleton, 1, 1.06 - HIP_PIVOT_Y, 0.143);
        }
        if (walking || sash) garment.skeleton.init();
        const mode = walking ? 'walking' : sash ? 'bending' : 'standing';
        garment.geometry = geo.get('nisuch-robe:' + mode + garment.geometry.uuid, () => {
          const g = garment.geometry.clone();
          weightNisuchRobe(g, mode);
          return g;
        });
      };
      fxUpdate = (_, t) => { for (const animate of effects) animate(t); };
      const bowlZ = 12.35;
      if (!gate) putObj(buildSefalimPair(mats, geo), -25, bowlZ, 0, altarTopY);

      if (sceneId === 'esrog_salt_horn') {
        // Sukkah 48b. There is no libation while the stone is blemished.
        const saltHorn = buildSwHornPatch(mats, geo, true);
        putObj(saltHorn, -26.833, 13.833, 0, altarTopY);
        const recess = saltHorn.getObjectByName('sw-horn-chip-recess')!;
        const salt = saltHorn.getObjectByName('altar-salt-block')!;
        labels.push({ id: 'altar-salt-horn', text: { en: 'Salt for the honor of the altar', he: 'בול של מלח לכבוד המזבח' },
          target: salt, yOffsetM: 0.25 });
        const repairer = place('kohen_white', -25.9, 12.9, -26.833, 13.833, 'kneel_place_salt', {
          fixedY: altarTopY, seed: 4,
        });
        fitPriestRobe(repairer);
        repairer.nisuchPose = t => {
          const withdraw = ease(t, 4.2, 6.8);
          const bend = ease(t, 0.3, 2.5) - ease(t, 3.5, 6.1);
          repairer.torso.rotation.x = 1.24 * bend;
          repairer.skeleton!.bones[FIRST_EXTRA_JOINT]!.rotation.set(-repairer.torso.rotation.x, -0.6 * bend, 0);
          repairer.head.rotation.x = 0.35 - 0.19 * bend;
          repairer.rightArm.rotation.set(-0.42 - 0.56 * bend + 0.31 * withdraw, 0, 0.16 * bend - 0.09 * withdraw);
          repairer.rightForearm.rotation.x = -1.15 + 0.98 * bend + 0.84 * withdraw;
          repairer.leftArm.rotation.set(-0.4 - 0.59 * bend + 0.31 * withdraw, 0, -0.14 * bend + 0.09 * withdraw);
          repairer.leftForearm.rotation.x = -1.13 + 0.95 * bend + 0.76 * withdraw;
        };
        const elder = place('kohen_white', -24.35, 13.25, -26.83, 13.83, 'nisuch', { elder: true, fixedY: altarTopY });
        fitPriestRobe(elder);
        elder.nisuchPose = t => {
          const inspect = ease(t, 3.5, 5.8) - ease(t, 8, 10);
          elder.torso.rotation.x = 0.1 + inspect * 0.33;
          elder.head.rotation.x = 0.36 - inspect * 0.1;
          elder.head.rotation.y = 0.22 * (1 - inspect);
        };
        effects.push(t => {
          recess.visible = t < 2.5;
          salt.position.setFromMatrixPosition(repairer.handHold.matrixWorld).sub(SW_HORN).lerp(CHIP, ease(t, 2.1, 2.5));
        });
        update(0, 0);
        return;
      }

      const addCrowd = (target?: StoryActorRig) => {
        const PILGRIM_DYE_TINTS: readonly [number, number, number][] = [
          [0.74, 0.62, 0.48], [0.92, 0.88, 0.78], [0.54, 0.59, 0.67],
          [0.82, 0.68, 0.44], [0.58, 0.63, 0.48], [0.70, 0.52, 0.44],
        ];
        const dyedClothGeos = new Map<string, THREE.BufferGeometry>();
        // Shuffle rows so the volley travels through the assembly instead of rippling down a line.
        const pilgrims = Array.from({ length: ESROG_VOLLEY.length }, (_, i) => {
          const slot = (i * 11 + 3) % ESROG_VOLLEY.length;
          const row = Math.floor(slot / 8);
          const px = 15.45 + 3.31 * row + 0.43 * Math.sin(i * 2.1);
          const pz = 31 + (slot % 8) * 3.35 + row * 0.81 + 0.4 * Math.cos(i * 1.7);
          const rig = place('pilgrim_ezra', px, pz, -25, 12, volley ? 'hurl_esrog' : 'nisuch', {
            fixedY: 13.54, phase: (i * 1.37) % 4, seed: 13 + i,
          });
          if (gate) rig.root.rotation.y = rig.baseYaw = Math.atan2(-18 - px, 57 - pz);
          rig.root.scale.setScalar(0.94 + 0.12 * ((i * 13) % 23) / 22);
          // Keep some ochre mantles. On the others, recolor warm cloth (the linen multiply mask
          // deliberately ignores ochre). Both paths leave indigo borders and skin untouched.
          if (i % 6 === 0) {
            applySafeClothTint(rig.root, humanBank.clothMat, PILGRIM_DYE_TINTS[i % PILGRIM_DYE_TINTS.length]!, dyedClothGeos, (g) => addCleanup(() => g.dispose()), 'multiply');
          } else {
            applySafeClothTint(rig.root, humanBank.clothMat, PILGRIM_DYE_TINTS[i % PILGRIM_DYE_TINTS.length]!,
              dyedClothGeos, g => addCleanup(() => g.dispose()), 'recolor');
          }
          rig.nisuchPose = volley
            ? t => throwEsrog(rig, t - ESROG_VOLLEY[i]![0], i)
            : t => reactToPour(rig, t, i, defiance);
          return rig;
        });
        for (const g of dyedClothGeos.values()) weightNisuchRobe(g, 'pilgrim');
        const props = buildInstancedCrowdProps(mats, geo, pilgrims, target);
        group.add(props.lulavim, props.fruit);
        sceneInstanced.push(props.lulavim, props.fruit);
        effects.push(props.animate);
        const lens = TANACH_STORIES.esrog_nisuch.scenes.find(({ id }) => id === sceneId)?.glide ?? [];
        const far = pilgrims.map(({ root: { position: { x, z } } }) => Math.min(...lens.map(({ pos }) => Math.hypot(pos[0] * AMAH - x, pos[2] * AMAH - z))));
        const who = pilgrims.map((_, i) => i).sort((a, b) => far[a]! - far[b]!).slice(0, SCULPTED_FOUR_KINDS);
        effects.push(sculptFourKinds(group, props, who, addCleanup));
      };

      const flaskFor = (a: StoryActorRig, wine = false) => {
        fitPriestRobe(a);
        const flask = buildGoldenFlaskProp(mats, geo, wine);
        group.add(flask);
        if (volley && !wine) effects.push(tumbleFlask(a, flask));
        else effects.push(t => {
          flask.position.setFromMatrixPosition(a.handHold.matrixWorld);
          const tilt = defiance && !wine ? 2.76 * ease(t, 2.5, 4.5)
            : finale ? (2.14 + 0.24 * ease(t, 3.8, 12.8)) * (ease(t, 2.25, 3.32) - ease(t, 13, 13.93)) : 0;
          flask.rotation.set(tilt, a.root.rotation.y, 0, 'YXZ');
        });
        return flask;
      };
      if (gate) {
        addCrowd();
        const bearer = place('kohen_white', -20, 69.8, -20, 54, 'nisuch', {
          fixedY: 16.04, via: [[-20, 65]], walkTo: [-15.8, 48], walkDur: 12,
          label: { en: 'Three log of Shiloach water', he: 'שלושה לוגין ממי השילוח' },
        });
        bearer.nisuchPose = (t, cycles, speed) => carryNisuchVessel(bearer, false, t, cycles, speed);
        flaskFor(bearer);
        for (const x of [-23.6, -16.4]) {
          const trumpeter = place('kohen_white', x, 64, -20, 49, 'blow_trumpet', { fixedY: 16.04 });
          trumpeter.head.add(buildLipTrumpetProp(mats, geo));
        }
        update(0, 0);
        return;
      }

      if (ascent || finale) {
        for (const west of [true, false]) {
          const sefalimAnchor = new THREE.Object3D();
          sefalimAnchor.position.set((west ? -25 : -22.8) * AMAH, altarTopY * AMAH, bowlZ * AMAH);
          group.add(sefalimAnchor);
          labels.push({ id: west ? 'sefel-west' : 'sefel-east', target: sefalimAnchor, yOffsetM: west ? 0.52 : 0.32,
            text: west ? { en: 'West · water · narrow outlet', he: 'מערב · מים · נקב צר' }
              : { en: 'East · wine · wide outlet', he: 'מזרח · יין · נקב רחב' } });
        }
      }
      if (ascent) {
        for (const water of [true, false]) {
          const x = water ? -18.4 : -15.9;
          const z = water ? 41 : 43.2;
          const bearer = place('kohen_white', x, z, x, 12, 'nisuch', {
            phase: water ? 0 : 3.14, fixedY: sheniRampY(z), via: [[x, 11.14]], walkTo: [water ? -24.4 : -22.2, 10.9],
            walkDur: water ? 11.5 : 12, seed: water ? 2 : 5,
          });
          const shadow = contactDisc(bearer);
          bearer.nisuchPose = (t, cycles, speed) => {
            const face = ease(t, water ? 10.85 : 11.35, water ? 11.6 : 12);
            bearer.root.rotation.y = mix(bearer.root.rotation.y, -0.35, face);
            carryNisuchVessel(bearer, true, t, cycles, speed);
            if (shadow) shadow.rotation.x = -Math.PI / 2 - 0.27 * ease(bearer.root.position.z / AMAH, 14.34, 15.34);
          };
          flaskFor(bearer, !water);
        }
        update(0, 0);
        return;
      }

      const water = place('kohen_white', -24.4, 10.9, -25, bowlZ, volley ? 'shield_recoil' : defiance ? 'pour_feet' : 'nisuch', {
        fixedY: altarTopY, seed: finale ? 8 : 2,
        label: finale ? { en: '“Raise your hand!”', he: '״הגבה ידך!״' } : { en: 'The Tzeduki Kohen', he: 'הכהן הצדוקי' },
      });
      const wine = place('kohen_white', -22.2, 10.9, -22.8, bowlZ, 'nisuch', { fixedY: altarTopY, seed: finale ? 11 : 5 });
      addCrowd(volley ? water : undefined);
      const gold = flaskFor(water);
      const silver = flaskFor(wine, true);
      if (!finale) {
        wine.nisuchPose = t => {
          const shock = volley ? 1 : ease(t, 4.5, 5.04);
          wine.torso.rotation.set(-0.13 * shock, -0.48 * shock, 0);
          wine.head.rotation.set(0.18, -0.66 * shock, 0);
          wine.rightArm.rotation.set(-0.7 + 0.2 * shock, 0, -0.15);
          wine.rightForearm.rotation.x = -1.1;
          wine.leftArm.rotation.x = -0.22 - 0.84 * shock + 0.23 * ease(t, 6.1, 7.9);
          wine.leftForearm.rotation.x = -0.36 - 0.8 * shock;
          if (volley) {
            const evade = ease(t, 0.55, 2.32);
            wine.root.position.x = (-22.2 + 1.86 * evade) * AMAH;
            wine.leftArm.rotation.x -= 0.49 * evade;
            wine.leftForearm.rotation.z = -0.76 * evade;
            wine.leftLeg.rotation.z = 0.16 * Math.sin(evade * Math.PI * 2);
            wine.rightLeg.rotation.z = -wine.leftLeg.rotation.z;
          }
        };
      }
      if (defiance) {
        water.nisuchPose = t => {
          const step = ease(t, 0.5, 2.46);
          const lower = ease(t, 2.45, 4.5);
          water.root.position.x = (-24.4 - 0.31 * step) * AMAH;
          water.root.rotation.y = water.baseYaw - 0.57 * step;
          water.leftLeg.rotation.x = -0.18 * Math.sin(step * Math.PI);
          water.leftShin.rotation.x = 0.26 * Math.sin(step * Math.PI);
          const glance = ease(t, 5.82, 6.71) - ease(t, 8, 9.14);
          water.torso.rotation.x = (0.19 + 0.016 * Math.sin(2 * t)) * lower;
          water.head.rotation.set(0.18 + 0.36 * ease(t, 1.7, 3.6), 0.39 * step * (1 - lower) + 0.56 * glance, 0);
          water.rightArm.rotation.set(-0.72 + 0.46 * lower, 0, -0.21);
          water.rightForearm.rotation.x = -1.15 + 0.86 * lower;
          water.leftArm.rotation.set(-0.25 - 0.28 * glance, 0, 0.15 + 0.14 * lower);
        };
        const tzedukiStreamGeo = new THREE.CylinderGeometry(0.015, 0.009, 1, 9, 14, true);
        const tzedukiStreamMat = nisuchLiquid();
        const tzedukiStream = new THREE.Mesh(tzedukiStreamGeo, tzedukiStreamMat);
        tzedukiStream.name = 'water-on-feet';
        const foot = new THREE.Vector3(-0.098, 0.01, 0.11).applyAxisAngle(new THREE.Vector3(0, 1, 0), water.baseYaw - 0.57);
        foot.add(new THREE.Vector3(-24.71, altarTopY, 10.9).multiplyScalar(AMAH));
        effects.push(nisuchPour(group, geo, tzedukiStream, gold, foot, 4.5, addCleanup));
      } else if (volley) {
        water.nisuchPose = t => recoilFromVolley(water, t);
        const chip = buildSwHornPatch(mats, geo, false);
        putObj(chip, -26.833, 13.833, 0, altarTopY);
        // Rashi on Sukkah 48b attributes the chip to stones. One comes in from beyond
        // the visible rows and breaks the north lip as a citron glances off the east lip.
        const stone = new THREE.Mesh(geo.get('nisuch-stone', () => coloredPart(
          geo.sphere(0.054, 6, 4), 0x675547, undefined, undefined, [1, 0.83, 1.16])), mats.propVertexColor);
        stone.name = 'nisuch-horn-stone';
        group.add(stone);
        const origin = new THREE.Vector3(23.3, 16.9, 56.5).multiplyScalar(AMAH);
        const hit = SW_HORN.clone().add(CHIP);
        hit.y += 0.05;
        const flight = 2.02;
        const fragments = new THREE.InstancedMesh(geo.box(0.025, 0.017, 0.02), mats.saltCrystal, 9);
        fragments.frustumCulled = false;
        group.add(fragments);
        sceneInstanced.push(fragments);
        const dustMat = new THREE.MeshBasicMaterial({ color: 0xeaddc4, transparent: true, depthWrite: false });
        const dust = new THREE.Mesh(geo.sphere(0.15), dustMat);
        addCleanup(() => dustMat.dispose());
        group.add(dust);
        effects.push(t => {
          const age = t - ESROG_CRACK;
          stone.visible = age >= -flight && age < 0.27;
          if (stone.visible) {
            stone.rotation.set(7 * age, 4 * age, 0);
            if (age < 0) {
              stone.position.lerpVectors(origin, hit, 1 + age / flight);
              stone.position.y -= 0.5 * GRAVITY * age * (flight + age);
            } else {
              // Deflected into the hollow inside the horn.
              stone.position.copy(hit);
              stone.position.x -= age * 0.36;
              stone.position.z += age * 0.87;
              stone.position.y += age * (0.48 - 0.5 * GRAVITY * age);
            }
          }
          chip.visible = age >= 0;
          fragments.visible = dust.visible = age >= 0 && age <= 0.58;
          if (!dust.visible) return;
          dust.position.copy(SW_HORN).add(CHIP).y += age * 0.32;
          dust.scale.setScalar(0.2 + age * 2.8);
          dustMat.opacity = 0.29 * (1 - ease(age, 0.09, 0.58));
          for (let i = 0; i < fragments.count; i++) {
            _partPos.copy(SW_HORN).add(CHIP);
            _partPos.x += age * (0.3 + 0.13 * i);
            _partPos.z -= age * (0.74 + 0.52 * Math.cos(i * 2.4));
            _partPos.y += age * (0.94 + 0.12 * i - 0.5 * GRAVITY * age);
            _partQuat.setFromEuler(_partEuler.set(i, age * 13, age * i));
            _partScale.setScalar(_partPos.y < SW_HORN.y ? 0 : 1 - ease(age, 0.35, 0.58));
            fragments.setMatrixAt(i, _partMat.compose(_partPos, _partQuat, _partScale));
          }
          fragments.instanceMatrix.needsUpdate = true;
        });
      } else if (finale) {
        for (const a of [water, wine]) {
          a.nisuchPose = t => {
            // Longer captions can keep the camera here after the libations finish.
            const lift = ease(t, 0.12, 2.86) - ease(t, 13.65, 15.5);
            const pour = ease(t, 2.62, 3.68) - ease(t, 13, 13.9);
            a.rightArm.rotation.set(-0.69 - 1.65 * lift + 0.12 * pour, 0, -0.13);
            a.leftArm.rotation.set(-0.52 - 1.75 * lift + 0.12 * pour, 0, 0.14 - lift * 0.44);
            a.rightForearm.rotation.x = -1.03 + 0.55 * lift;
            a.leftForearm.rotation.set(-1.05 + 0.48 * lift, 0, -0.51 * lift);
            a.head.rotation.x = -0.25 * lift + 0.42 * pour;
            a.torso.rotation.x = -0.045 * lift + (0.12 + 0.014 * Math.sin(t * 2.2 + a.phase)) * pour;
          };
        }
        for (const z of [10, 13, 16, 19]) place('levi_choir', 12.25, z, -25, 12, 'speak_joy', { seed: z });
        const libationStreamGeo = new THREE.CylinderGeometry(0.014, 0.009, 1, 9, 14, true);
        const waterStreamMat = nisuchLiquid(), wineStreamMat = nisuchLiquid(true);
        const waterStream = new THREE.Mesh(libationStreamGeo, waterStreamMat);
        const wineStream = new THREE.Mesh(libationStreamGeo, wineStreamMat);
        wineStream.geometry = libationStreamGeo.clone(); // each stream bends from a different moving wrist
        waterStream.name = 'water-to-west';
        wineStream.name = 'wine-to-east';
        const surface = (x: number) => new THREE.Vector3(x * AMAH, altarTopY * AMAH + 0.41 * 0.56, bowlZ * AMAH);
        effects.push(nisuchPour(group, geo, waterStream, gold, surface(-25), 3, addCleanup),
          nisuchPour(group, geo, wineStream, silver, surface(-22.8), 3, addCleanup));
      }
      update(0, 0);
      return;
    }

    // -----------------------------------------------------------------------
    // STORY #22: Crowning Seven-Year-Old King Yoash in the Azarah (Melachim II 11–12)
    // -----------------------------------------------------------------------
    if (sceneId === 'yoash_hidden') {
      // Suppress ambient Ulam Kohanim & altar figures.
      replaceExhibits('Bayis Rishon', 'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2', 'service-1', 'service--1', 'blessing-1', 'blessing--1');
      // Aliyas Beis Kodesh HaKodashim (upper chamber above the 20-amah Devir ceiling, y = 20.2..30.0, x ∈ [-134, -114.5], z ∈ [-10, 10])
      // — Cheder HaMitos bedding storeroom where Yehoyada & Yehosheva hid young Yoash for six years (Melachim II 11:2–3 with Rashi).
      const aliyahFloorY = 20.25;
      const chamber = new THREE.Group();
      const chGeo = geo.get('merged:yoash-aliyah-chamber', () => mergeAndDispose([
        // Cedar floor matting resting cleanly atop the golden Devir ceiling slab (y = 20.20..20.25, zero coplanar z-fighting)
        coloredPart(geo.box(6.4, 0.048, 6.2), 0x8f7450, [0, 0.024, 0]),
        // Two stacked cedar bedding cots & folded linen/crimson blankets (Cheder HaMitos) along the west interior wall
        coloredPart(geo.box(1.10, 0.42, 2.05), 0x7b5c3b, [-2.25, 0.21, -1.65]),
        coloredPart(geo.box(0.96, 0.14, 1.88), 0xe6dcc7, [-2.25, 0.49, -1.65]),
        coloredPart(geo.box(0.84, 0.16, 0.64), 0x8c3b3b, [-2.25, 0.64, -2.15]),
        coloredPart(geo.box(1.10, 0.42, 2.05), 0x755636, [-2.25, 0.21, 1.45]),
        coloredPart(geo.box(0.96, 0.14, 1.88), 0xe0d4bc, [-2.25, 0.49, 1.45]),
        coloredPart(geo.box(0.86, 0.16, 0.72), 0x5c6f78, [-2.25, 0.64, 1.95]),
        // Cedar oil-lamp stand & small terracotta lamp bowl
        coloredPart(geo.cyl(0.055, 0.095, 1.02, 8), 0x6f5132, [1.05, 0.51, -1.25]),
        coloredPart(geo.cyl(0.22, 0.26, 0.08, 10), 0x6f5132, [1.05, 0.04, -1.25]),
        coloredPart(geo.cyl(0.16, 0.10, 0.09, 10), 0xb87448, [1.05, 1.05, -1.25]),
      ]));
      chamber.add(new THREE.Mesh(chGeo, mats.propVertexColor));
      const lampFlame = new THREE.Group();
      const flameOuter = new THREE.Mesh(geo.cone(0.055, 0.18, 8), mats.fireOuter);
      flameOuter.position.y = 0.09;
      const flameCore = new THREE.Mesh(geo.cone(0.028, 0.11, 7), mats.fireCore);
      flameCore.position.y = 0.07;
      lampFlame.add(flameOuter, flameCore);
      lampFlame.position.set(1.05, 1.09, -1.25);
      chamber.add(lampFlame);
      putObj(chamber, -125.8, -0.6, 0, 20.20);

      // Yehoyada & Yehosheva sheltering young Yoash inside Aliyas Kodesh HaKodashim (y = 20.25)
      const yehoyada = place('elder_kohen_gadol', -126.4, -1.6, -124.8, -0.6, 'idle', {
        label: { en: 'Yehoyada HaKohen Gadol', he: 'יהוידע הכהן הגדול' },
        fixedY: aliyahFloorY,
      });
      const yehosheva = place('woman_shiloh', -127.6, 0.3, -124.8, -0.6, 'daven', {
        label: { en: 'Yehosheva Daughter of the King', he: 'יהושבע בת המלך' },
        fixedY: aliyahFloorY,
        seed: 1,
      });
      const youngYoash = place('child_shmuel', -124.8, -0.6, -126.4, -1.6, 'idle', {
        label: { en: 'Young Yoash (Aliyas Kodesh HaKodashim)', he: 'יואש הנער בעליית קודש הקודשים' },
        fixedY: aliyahFloorY,
      });

      // Soft warm oil-lamp bounce inside the enclosed upper chamber (zero extra PointLights).
      const aliyahMats = new Map<THREE.Material, THREE.MeshStandardMaterial>();
      const applyAliyahWarmth = (rig: StoryActorRig): void => {
        rig.root.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh) || obj instanceof THREE.Sprite) return;
          const list = Array.isArray(obj.material) ? obj.material : [obj.material];
          const next = list.map((mat) => {
            if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
            let copy = aliyahMats.get(mat);
            if (!copy) {
              copy = mat.clone();
              copy.emissive.setHex(0x000000);
              copy.emissiveIntensity = 0;
              copy.defines = { ...copy.defines, TB_NO_POINT_LIGHTS: '' };
              copy.customProgramCacheKey = () => 'yoash-aliyah-warm-bounce';
              copy.onBeforeCompile = (shader) => {
                shader.fragmentShader = shader.fragmentShader.replace(
                  '#include <emissivemap_fragment>',
                  `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vec3(0.24, 0.16, 0.08);`,
                );
              };
              aliyahMats.set(mat, copy);
              addCleanup(() => copy!.dispose());
            }
            return copy;
          });
          obj.material = Array.isArray(obj.material) ? next : next[0]!;
        });
      };
      applyAliyahWarmth(yehoyada);
      applyAliyahWarmth(yehosheva);
      applyAliyahWarmth(youngYoash);
      fxUpdate = (elapsed) => {
        const pulse = 0.92 + 0.16 * Math.sin(elapsed * 8.5);
        lampFlame.scale.set(0.96 + 0.08 * Math.cos(elapsed * 6.2), pulse, 0.96 + 0.08 * Math.sin(elapsed * 7.1));
      };
      return;
    }

    if (sceneId === 'yoash_guards') {
      // Suppress conflicting ambient court Kohanim during the armed division muster.
      replaceExhibits('Bayis Rishon', 'silver-1', 'silver--1', 'service-1', 'service--1', 'ramp-0', 'ramp-1', 'ramp-2');
      // Yehoyada directing a wide U-shaped defensive cordon wrapping north, east, and south around the Altar!
      place('elder_kohen_gadol', 2.0, 0, 8.0, 0, 'speak_joy', {
        label: { en: 'Yehoyada Arms the Divisions', he: 'יהוידע מפקיד את משמרות הלוויים' },
        fixedY: 0.06,
      });
      const guardSpots: readonly (readonly [number, number, number, number])[] = [
        [-22, -18.5, -22, -24], [-10, -18.5, -10, -24], [3.5, -17.5, 6, -23],
        [10.2, -11.5, 16, -15], [12.5, -5.5, 18, -7], [12.5, 0.0, 19, 0],
        [12.5, 5.5, 18, 7], [10.2, 11.5, 16, 15], [3.5, 17.5, 6, 23],
        [-3.5, 18.5, -3.5, 24], [-22, 18.5, -22, 24],
      ];
      guardSpots.forEach(([gx, gz, lx, lz], idx) => {
        const guard = place('levi_choir', gx, gz, lx, lz, 'hold_spear', {
          label: idx === 4 ? { en: 'Levi’im with King David’s Spears & Shields', he: 'לוויים בחניתות ושלטי דוד המלך' } : undefined,
          fixedY: 0.06,
        });
        const spear = buildSpearProp(mats, geo);
        guard.handHold.add(spear);
        staffed.push({ rig: guard, staff: spear, footOffset: 0.375, minLift: -0.9 });
        const shield = buildShieldProp(mats, geo);
        // Upright shield guarding outer front/chest horizontally (normal ≈ +Z)!
        shield.rotation.set(Math.PI / 2, -0.2, 0);
        shield.position.set(0.10, -0.06, 0.06);
        guard.leftForearm.add(shield);
      });
      return;
    }

    if (sceneId === 'yoash_crowned') {
      // Suppress ambient altar Kohanim so none peeks behind the golden wall during the crowning.
      replaceExhibits('Bayis Rishon', 'wood', 'embers', 'watch-fire', 'ramp-0', 'ramp-1', 'ramp-2', 'service-1', 'service--1');

      // Sculpted limestone & bronze-collared royal crowning pillar (HaAmud) cleanly clear of seven-year-old Yoash!
      const pillarGroup = buildRoyalPillarProp(mats, geo);
      // Divrei HaYamim II 23:13: the king stands `al amudo bamavo`, by his pillar at the entrance, so in Ezras Yisrael near the east gate.
      putObj(pillarGroup, 14.4, -2.2, 0, 0.06);

      const yoash = place('child_shmuel', 16.6, 0.0, 26.0, 0.0, 'idle', {
        label: { en: 'King Yoash (Age 7)', he: 'יואש המלך בן שבע' },
        labelYOffsetM: 1.55,
        fixedY: 0.06,
      });
      const crownOnHead = buildRoyalCrownProp(mats, geo);
      crownOnHead.position.set(0, 0.165, 0);
      yoash.head.add(crownOnHead);
      // The Sefer Torah (HaEidus) cradled flush against Yoash's chest in both hands
      const seferTorah = buildSeferTorahProp(mats, geo);
      seferTorah.scale.setScalar(0.88);
      seferTorah.position.set(0, 0.14, 0.25);
      seferTorah.rotation.set(-0.14, 0, 0);
      yoash.torso.add(seferTorah);
      fxUpdate = (t) => {
        const breath = Math.sin(t * 2.1) * 0.025;
        yoash.leftArm.rotation.set(-0.32 + breath, 0, -0.16);
        yoash.rightArm.rotation.set(-0.32 + breath, 0, 0.16);
        yoash.leftForearm.rotation.set(-1.52, 0, 0.12);
        yoash.rightForearm.rotation.set(-1.52, 0, -0.12);
      };

      place('elder_kohen_gadol', 14.4, 1.3, 16.6, 0.0, 'bless', {
        label: { en: 'Yehoyada Crowns & Anoints Yoash', he: 'יהוידע ממליך ומושח את יואש' },
        labelYOffsetM: 2.14,
        fixedY: 0.06,
      });

      // Two Kohanim sounding silver trumpets aligned cleanly to their lips beside the new king
      for (const tz of [-3.6, 3.6] as const) {
        const trumpeter = place('kohen_white', 13.2, tz * 1.2, 24.0, tz * 1.2, 'blow_trumpet', {
          label: tz < 0 ? { en: 'Silver Trumpets: “Yechi HaMelech!”', he: 'חצוצרות: ״יחי המלך!״' } : undefined,
          labelYOffsetM: 1.88,
          fixedY: 0.06,
        });
        trumpeter.head.add(buildLipTrumpetProp(mats, geo));
      }

      // Cheering & clapping Israelite crowd STRICTLY in Ezras Yisrael, on the open floor between the Duchan wings (|z| < 7.5)!
      const BIBLICAL_DYES: readonly (readonly [number, number, number])[] = [
        [0.92, 0.86, 0.72],
        [0.44, 0.58, 0.78],
        [0.78, 0.62, 0.36],
        [0.54, 0.60, 0.44],
        [0.74, 0.48, 0.38],
        [0.62, 0.48, 0.36],
        [0.84, 0.76, 0.58],
        [0.56, 0.40, 0.50],
      ];
      const yoashDyedGeos = new Map<string, THREE.BufferGeometry>();
      const crowd: readonly [number, number][] = [
        [18.2, -5.8], [20.4, -3.8], [22.4, -1.4], [22.6, 1.6], [20.4, 4.0], [18.2, 6.0],
        [23.8, -4.4], [24.0, 4.4],
      ];
      const crowdActions: readonly ActorAction[] = ['clap', 'cheer', 'clap', 'speak_joy', 'clap', 'pray_arms_up', 'cheer', 'speak_joy'];
      crowd.forEach(([cx, cz], idx) => {
        const rig = place('pilgrim_biblical', cx, cz, 16.6, 0.0, crowdActions[idx % crowdActions.length]!, {
          fixedY: 0.06,
          phase: idx * 1.73 + 0.4,
          seed: idx + 1,
        });
        applySafeClothTint(rig.root, humanBank.clothMat, BIBLICAL_DYES[idx % BIBLICAL_DYES.length]!, yoashDyedGeos, (g) => addCleanup(() => g.dispose()), 'recolor');
      });
      return;
    }

    if (sceneId === 'yoash_chest') {
      // Suppress conflicting ambient court Kohanim.
      replaceExhibits('Bayis Rishon', 'silver-1', 'silver--1', 'service-1', 'service--1', 'ramp-0', 'ramp-1', 'ramp-2');
      // "Beside the Altar, on the right as one enters" (Melachim II 12:10): north of the way in from the East Gate, on the line
      // between Ezras Yisrael (x > 14), where the donors stand, and Ezras Kohanim, where the Kohanim receive the silver.
      const chest = buildYoashChestProp(mats, geo);
      putObj(chest, 14.8, -5.6, -0.25, 0.06);
      labels.push({
        id: 'yoash-chest',
        text: { en: 'King Yoash’s Bored Treasury Chest', he: 'ארון העץ המנוקב לבדק הבית' },
        target: chest,
        yOffsetM: 1.35,
      });

      // Adult King Yoash (Year 23) & elder Yehoyada HaKohen Gadol together beside the chest
      place('king_shlomo', 16.9, -7.2, 14.8, -5.6, 'speak_joy', {
        label: { en: 'King Yoash Overseeing Temple Repairs', he: 'המלך יואש מפקח על בדק הבית' },
        fixedY: 0.06,
      });
      place('elder_kohen_gadol', 14.8, -8.2, 14.8, -5.6, 'idle', {
        label: { en: 'Yehoyada HaKohen Gadol', he: 'יהוידע הכהן הגדול' },
        fixedY: 0.06,
      });
      // Two doorway-keeping Kohanim matching the plural label
      place('kohen_white', 12.9, -7.2, 14.8, -5.6, 'idle', {
        label: { en: 'Doorway-Keeping Kohanim', he: 'הכהנים שומרי הסף' },
        fixedY: 0.06,
      });
      place('kohen_white', 13.0, -3.6, 14.8, -5.6, 'idle', { fixedY: 0.06 });

      // Joyful donors of Yehudah come in through the open East Gate (|z| < 5) and stay in Ezras Yisrael.
      place('pilgrim_biblical', 17.4, -4.8, 14.8, -5.6, 'speak_joy', { fixedY: 0.06, seed: 1 });
      place('pilgrim_biblical', 29.6, -1.6, 14.8, -5.6, 'walk', { walkTo: [19.0, -2.8], walkDur: 9, fixedY: 0.06, seed: 2 });
      place('pilgrim_biblical', 32.4, 0.9, 14.8, -5.6, 'walk', { walkTo: [21.4, -0.4], walkDur: 10, fixedY: 0.06, seed: 3 });
      place('pilgrim_biblical', 16.4, -2.4, 14.8, -5.6, 'cheer', { fixedY: 0.06, seed: 4 });
      return;
    }

    // -----------------------------------------------------------------------
    // STORY #64: Rabban Shimon ben Gamliel & The Eight Torches (Sukkah 51a–53a)
    // -----------------------------------------------------------------------
    const addGalleryWomen = (xs: readonly number[]): void => {
      xs.forEach((wx, idx) => {
        for (const s of [-1, 1] as const) {
          place('woman_sheni', wx, s * 22.0, wx, 0, idx % 2 === 0 ? 'cheer' : 'speak_joy', {
            fixedY: 18.45,
            phase: idx * 0.9 + (s > 0 ? 0.5 : 0),
            seed: idx * 2 + (s > 0 ? 2 : 1),
          });
        }
      });
    };

    if (sceneId === 'shohevah_lamps') {
      // Four towering 50-amah golden lampstands in Ezras Nashim (Sukkah 52b) with 4 aligned ladders & per-bowl flames!
      const lampSpots: readonly [number, number][] = [
        [68, -14], [68, 14], [86, -14], [86, 14],
      ];
      const allFlames: THREE.Object3D[] = [];
      lampSpots.forEach(([lx, lz], idx) => {
        const yaw = idx * 0.4;
        const lamp = buildGoldenLampstandProp(mats, geo, 50);
        putObj(lamp.group, lx, lz, yaw, 6.04);
        allFlames.push(...lamp.flames);
        if (idx === 0) {
          labels.push({
            id: 'shohevah-lampstand',
            text: { en: '50-Amah Golden Lampstands & 4 Ladders', he: 'מנורות הזהב הענקיות וארבעת הסולמות' },
            target: lamp.group,
            yOffsetM: 22.5,
          });
        }
        // Young Kohen aligned to the first ladder foot angle holding a 30-log golden oil pitcher (120 log per stand!)
        const ladA = yaw + Math.PI / 4;
        const kx = lx + Math.cos(ladA) * 12.2;
        const kz = lz + Math.sin(ladA) * 12.2;
        const youth = place('kohen_white', kx, kz, lx, lz, 'hold_flask_high', {
          label: idx === 2 ? { en: 'Young Kohanim with 30-Log Oil Pitchers (120 Log Total)', he: 'פרחי כהונה בכדי השמן (ל׳ לוג לכל כד)' } : undefined,
          labelYOffsetM: idx === 2 ? 1.85 : undefined,
          fixedY: 6.04,
        });
        youth.root.scale.setScalar(0.84);
        youth.handHold.add(buildOilPitcherProp());
      });

      // Women watching from the elevated Ezras Nashim gallery (Tikkun Gadol, Sukkah 51b)
      addGalleryWomen([82, 92, 102, 112, 122]);

      const dancers: readonly [number, number][] = [
        [77, -6], [77, 6], [73, 0], [82, 0], [92, -5], [92, 5], [98, -2], [98, 2],
      ];
      const heldTorches: { hand: THREE.Group; torch: THREE.Group }[] = [];
      dancers.forEach(([dx, dz], i) => {
        const p = place('pilgrim_herodian', dx, dz, 77, 0, 'cheer', { fixedY: 6.04, seed: i + 1 });
        const torch = buildFlamingTorchProp(mats, geo);
        p.handHold.add(torch.group);
        heldTorches.push({ hand: p.handHold, torch: torch.group });
        allFlames.push(torch.flame);
      });

      fxUpdate = (elapsed) => {
        for (const { hand, torch } of heldTorches) {
          hand.getWorldQuaternion(_qHand);
          torch.quaternion.copy(_qHand).invert();
        }
        for (let i = 0; i < allFlames.length; i++) {
          const f = allFlames[i]!;
          const pulse = 0.88 + 0.24 * Math.sin(elapsed * 8.5 + i * 1.7);
          f.scale.set(1.0, pulse, 1.0);
        }
      };
      fxUpdate(0, 0);
      return;
    }

    if (sceneId === 'shohevah_torches') {
      // Two 50-amah lampstands flanking Rabban Shimon ben Gamliel juggling EIGHT non-touching flaming torches!
      const lampA = buildGoldenLampstandProp(mats, geo, 50);
      putObj(lampA.group, 66, -15, 0.2, 6.04);
      const lampB = buildGoldenLampstandProp(mats, geo, 50);
      putObj(lampB.group, 66, 15, 0.7, 6.04);

      place('tanna_sage', 78, 0, 90, 0, 'juggle_torches', {
        label: { en: 'Rabban Shimon ben Gamliel (8 Torches)', he: 'רבן שמעון בן גמליאל — שמונה אבוקות' },
        fixedY: 6.04,
      });

      addGalleryWomen([82, 94, 106, 118]);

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
        sage.handHold.add(tr.group);
        heldTorches.push({ hand: sage.handHold, torch: tr.group });
        staticFlames.push(tr.flame);
      });

      // 8 live flying torches separated in TWO distinct depth planes (0.58 m apart!) with upright flame sway so they NEVER collide or flip upside down!
      const torchCount = 8;
      const shaftInst = new THREE.InstancedMesh(geo.cyl(0.024, 0.018, 0.56, 7), mats.wood, torchCount);
      const outerFlameGeo = geo.get('lathe:torch-flame-outer', () => new THREE.LatheGeometry([
        new THREE.Vector2(0.004, 0.0), new THREE.Vector2(0.052, 0.03), new THREE.Vector2(0.072, 0.085),
        new THREE.Vector2(0.058, 0.155), new THREE.Vector2(0.028, 0.23), new THREE.Vector2(0.002, 0.29),
      ], 10));
      const coreFlameGeo = geo.get('lathe:torch-flame-core', () => new THREE.LatheGeometry([
        new THREE.Vector2(0.003, 0.005), new THREE.Vector2(0.032, 0.025), new THREE.Vector2(0.04, 0.065),
        new THREE.Vector2(0.028, 0.115), new THREE.Vector2(0.002, 0.175),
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

      fxUpdate = (elapsed) => {
        for (const { hand, torch } of heldTorches) {
          hand.getWorldQuaternion(_qHand);
          torch.quaternion.copy(_qHand).invert();
        }
        for (let i = 0; i < staticFlames.length; i++) {
          const f = staticFlames[i]!;
          f.scale.set(1.0, 0.90 + 0.18 * Math.sin(elapsed * 8.2 + i * 1.4), 1.0);
        }
        for (let i = 0; i < torchCount; i++) {
          const u = ((elapsed * 0.62) + i / torchCount) % 1;
          const lane = i % 2;
          const dir = lane === 0 ? 1 : -1;
          const arcZ = THREE.MathUtils.lerp(-0.68 * dir, 0.68 * dir, u);
          const arcY = baseY + 4 * 2.35 * u * (1 - u);
          const arcX = centerX + (lane === 0 ? 0.18 : 0.76) + 0.04 * Math.sin(u * Math.PI) * dir;
          // Upright gentle sway keeps flames burning strictly ABOVE the wooden shaft at all phases
          const swayX = Math.sin(elapsed * 3.8 + i * 1.1) * 0.36;
          _partQuat.setFromEuler(_partEuler.set(swayX, 0, 0.22 * dir));
          _partMat.compose(_partPos.set(arcX, arcY, arcZ), _partQuat, _partScale.set(1, 1, 1));
          shaftInst.setMatrixAt(i, _partMat);

          const tipOffset = new THREE.Vector3(0, 0.27, 0).applyQuaternion(_partQuat);
          const fScale = 1.05 + 0.22 * Math.sin(elapsed * 12 + i * 2.1);
          _partQuat.identity();
          _partMat.compose(_partPos.set(arcX + tipOffset.x, arcY + tipOffset.y, arcZ + tipOffset.z), _partQuat, _partScale.set(fScale, fScale * 1.18, fScale));
          flameInst.setMatrixAt(i, _partMat);
          _partMat.compose(_partPos.set(arcX + tipOffset.x, arcY + tipOffset.y + 0.015, arcZ + tipOffset.z), _partQuat, _partScale.set(fScale * 0.92, fScale * 1.12, fScale * 0.92));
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
      // Hide ALL ambient musicians on the 15 semicircular steps (including voice index 3!).
      replaceExhibits('Bayis Sheni', 'music--1-0', 'music--1-1', 'music--1-2', 'music--1-3', 'music-1-0', 'music-1-1', 'music-1-2', 'music-1-3');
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
          // ONLY Kohanim blow hammered silver Chatzotzros (Bamidbar 10:8, Sukkah 5:4)! Levi'im play kinnoros!
          const mus = place(playsTrumpet ? 'kohen_white' : 'levi_choir', lx, lz, 70, 0, playsTrumpet ? 'blow_trumpet' : 'play_harp', {
            label: !firstLabeled ? { en: 'Levi’im & Trumpeting Kohanim on the 15 Steps', he: 'לוויים וכהנים בחצוצרות על חמש עשרה המעלות' } : undefined,
            fixedY: stepTop(row.r),
          });
          firstLabeled = true;
          if (playsTrumpet) mus.head.add(buildLipTrumpetProp(mats, geo));
          else mus.leftHandHold.add(buildHarpProp(mats, geo));
        });
      }
      addGalleryWomen([80, 90, 100]);
      for (const [idx, [px, pz]] of ([[56, -7], [58, -2], [58, 3], [56, 8]] as const).entries()) {
        place('pilgrim_herodian', px, pz, 42, 0, 'cheer', { fixedY: 6.04, seed: idx + 1 });
      }
      return;
    }

    if (sceneId === 'shohevah_dawn') {
      // Two Kohanim standing at the EAST GATE (x = 159.5, nz.x1 = 163) turning back west toward the Heichal (Sukkah 5:4)!
      for (const kz of [-2.4, 2.4] as const) {
        const k = place('kohen_white', 159.5, kz, 40, 0, 'blow_trumpet', { fixedY: 6.04 });
        k.head.add(buildLipTrumpetProp(mats, geo));
      }
      const dawnAnchor = new THREE.Object3D();
      dawnAnchor.position.set(159.5 * AMAH, 6.04 * AMAH, 0);
      group.add(dawnAnchor);
      labels.push({
        id: 'shohevah-dawn-label',
        text: { en: 'Dawn Trumpets: “Our Eyes Are Unto Hashem!”', he: 'תקיעות השחר: ״אנו לי־ה ולי־ה עינינו!״' },
        target: dawnAnchor,
        yOffsetM: 1.92,
      });
      // Crowd flanking/behind so nothing obstructs the Kohanim's sightline westward toward the Sanctuary
      const dawnSpots: readonly (readonly [number, number, ActorAction, number])[] = [
        [152, -7.2, 'cheer', 0.4],
        [154, -4.8, 'pray_arms_up', 1.85],
        [154, 4.8, 'speak_joy', 3.1],
        [152, 7.2, 'cheer', 4.65],
      ];
      let prayRig: StoryActorRig | null = null;
      let prayPhase = 0;
      dawnSpots.forEach(([px, pz, action, phase], idx) => {
        const rig = place('pilgrim_herodian', px, pz, 40, 0, action, { fixedY: 6.04, phase, seed: idx + 1 });
        if (action === 'pray_arms_up') {
          prayRig = rig;
          prayPhase = phase;
        }
      });
      if (prayRig) {
        const pr: StoryActorRig = prayRig;
        fxUpdate = (t) => {
          pr.leftArm.rotation.x = -2.05 + Math.sin(t * 1.5 + prayPhase) * 0.12;
          pr.rightArm.rotation.x = -2.28 + Math.cos(t * 1.3 + prayPhase) * 0.10;
          pr.leftForearm.rotation.x = -0.35;
          pr.rightForearm.rotation.x = -0.22;
        };
      }
      return;
    }

    // -----------------------------------------------------------------------
    // STORY #38: The Chashmonaim Purify the Temple & The Oil Miracle (Middos 1:6, 3:4 · Shabbos 21b)
    // (Scenes 1–4 chashmonaim_stone_council..whitewash_tamid are staged in storyStageExtraLater.ts)
    // -----------------------------------------------------------------------
    if (sceneId === 'chanukah_cruse' || sceneId === 'chanukah_kindling') {
      replaceExhibits(
        'Bayis Sheni before Herod',
        'era_menorah_straight', 'era_menorah_curved', 'lamps', 'lights', 'bread',
        'kohen_gadol_bigdei_zahav_incense_offering', 'copy: Even HaMa’alos', 'ketores',
      );
    }
    if (sceneId === 'chanukah_cruse') {
      const ironMenorah = buildIronSpitMenorahProp(mats, geo, false);
      putObj(ironMenorah.group, -98.2, 5.6, 0, 22.08);
      labels.push({
        id: 'iron-spit-menorah',
        text: { en: 'Menorah of Seven Iron Spits Overlaid with Tin', he: 'מנורת שבעה שפודין של ברזל מחופים בבדיל' },
        target: ironMenorah.group,
        yOffsetM: 1.95,
      });

      const finder = place('kohen_white', -96.4, 3.6, -92.0, 2.0, 'hold_flask_high', {
        label: { en: 'One Sealed Cruse of Pure Oil', he: 'פך שמן אחד חתום בחותם כהן גדול' },
        labelYOffsetM: 2.35,
        fixedY: 22.08,
      });
      const cruse = buildSealedCruseProp(mats, geo, true);
      finder.handHold.add(cruse);

      // Regular Hasmonean Kohanim rededicated the Temple on 25 Kislev 164 BCE (not an 8-garment Bigdei Zahav Kohen Gadol).
      place('kohen_white', -95.4, 6.8, -96.4, 3.6, 'speak_joy', { fixedY: 22.08, elder: true });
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
      const litMenorah = buildIronSpitMenorahProp(mats, geo, true);
      putObj(litMenorah.group, -98.2, 5.6, 0, 22.08);
      labels.push({
        id: 'chanukah-miracle-flames',
        text: { en: 'Eight Days of Miraculous Light', he: 'נס האור הדולק שמונה ימים' },
        target: litMenorah.group,
        yOffsetM: 1.95,
      });

      // Shifted slightly east for clean reach; uses UNSEALED earthenware cruse tilted forward toward the cup!
      const kindler = place('kohen_white', -96.7, 4.7, -98.2, 5.6, 'tend_menorah', {
        label: { en: 'Kindling the Seven Lamps', he: 'הדלקת שבעת הנרות' },
        labelYOffsetM: 1.72,
        fixedY: 22.08,
      });
      const cruse = buildSealedCruseProp(mats, geo, false);
      kindler.handHold.add(cruse);
      const bystander = place('kohen_white', -96.4, 2.5, -98.2, 5.6, 'daven', { fixedY: 22.08 });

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

      const tiltQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.95, 0, 0));
      fxUpdate = (elapsed) => {
        kindler.rightArm.rotation.z = -0.20;
        kindler.handHold.updateWorldMatrix(true, false);
        kindler.handHold.getWorldQuaternion(_qHand);
        cruse.quaternion.copy(_qHand).invert().multiply(tiltQ);
        cruse.position.copy(_vOff.set(0, -0.02, 0.03).applyQuaternion(cruse.quaternion));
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
      // Suppress static era trumpet-Kohanim, entry Kohanim & music figures so zero duplicates overlap the Hallel choir.
      replaceExhibits('Bayis Sheni before Herod', 'silver-1', 'silver--1', 'entry-1', 'entry--1', 'music-1-0', 'music-1-1', 'music-1-2', 'music-1-3', 'music--1-0', 'music--1-1', 'music--1-2', 'music--1-3');
      // Lead Hasmonean Kohen (regular Bigdei Kehunah, not 8-garment Bigdei Zahav) faces WEST (-13, 0) toward the Mizbeach & Heichal during Hallel prayer.
      place('kohen_white', 6.0, 0, -13.0, 0, 'pray_arms_up', {
        elder: true,
        label: { en: 'Hallel & Thanksgiving in the Purified Azarah', he: 'הלל והודאה בעזרה המטוהרת' },
      });
      // CRITICAL (Bamidbar 10:8): Levi'im play kinnoros on the Duchan (x >= 11.5); ONLY Kohanim blow silver Chatzotzros!
      for (const lz of [-7.2, -3.8] as const) {
        const levi = place('levi_choir', 12.6, lz, 14.0, lz, 'play_harp', {
          label: lz === -7.2 ? { en: 'Levitical Orchestra & Hallel Choir', he: 'הלוויים בשירת ההלל' } : undefined,
        });
        levi.leftHandHold.add(buildHarpProp(mats, geo));
      }
      for (const lz of [3.8, 7.2] as const) {
        const kohenTr = place('kohen_white', 6.8, lz, 14.0, lz, 'blow_trumpet', {
          label: lz === 3.8 ? { en: 'Kohanim Sounding the Silver Chatzotzros', he: 'הכהנים תוקעים בחצוצרות הכסף' } : undefined,
        });
        kohenTr.head.add(buildLipTrumpetProp(mats, geo));
      }
      const celebrants: readonly [number, number][] = [
        [14.8, -8.4], [16.8, -5.6], [15.2, -2.8], [17.0, 0.2], [15.2, 3.0], [16.8, 5.8], [14.8, 8.6],
      ];
      celebrants.forEach(([cx, cz], idx) => {
        place('pilgrim_ezra', cx, cz, 6.0, 0, 'cheer', { seed: idx + 1 });
      });
    }
  };

  const update = (elapsed: number, sceneElapsed: number): void => {
    SHARED_HUMAN_TIME.value = elapsed;
    if (!currentScene) return;

    for (const a of actors) {
      let walking = false;
      let walkDistM = 0;
      let walkSpeedMps = 0;
      let walkGrade = 0;
      if (a.walkPath) {
        const wp = a.walkPath;
        const totalM = wp.route
          ? wp.route.cum[wp.route.cum.length - 1]! * AMAH
          : Math.hypot(wp.to[0] - wp.from[0], wp.to[2] - wp.from[2]) * AMAH;
        const { u, uRate } = walkEase(sceneElapsed, wp.dur);
        walking = sceneElapsed < wp.dur && uRate > 0.002;
        walkDistM = u * totalM;
        walkSpeedMps = uRate * totalM;
        let wx = THREE.MathUtils.lerp(wp.from[0], wp.to[0], u);
        let wz = THREE.MathUtils.lerp(wp.from[2], wp.to[2], u);
        if (wp.route) {
          // `pointAlongRoute`, with no arrays made.
          const { xz, cum } = wp.route;
          const total = cum[cum.length - 1]!;
          const d = THREE.MathUtils.clamp(u, 0, 1) * total;
          const look = Math.min(0.45, total * 0.25);
          wx = routeCoord(xz, cum, d, 0);
          wz = routeCoord(xz, cum, d, 1);
          a.root.rotation.y = Math.atan2(
            routeCoord(xz, cum, d + look, 0) - routeCoord(xz, cum, d - look, 0),
            routeCoord(xz, cum, d + look, 1) - routeCoord(xz, cum, d - look, 1),
          );
        }
        const curY = a.climb
          ? climbHeight(a.climb.way, walkDistM) / AMAH
          : currentScene === 'shimon_fire' || currentScene === 'esrog_kevesh_ascent'
          ? sheniRampY(wz)
          : wp.heights
            ? sampleHeights(wp.heights, u)
            : THREE.MathUtils.lerp(wp.from[1], wp.to[1], u);
        if (totalM > 0.1) {
          const uNext = Math.min(1, u + 0.04);
          const uPrev = Math.max(0, u - 0.04);
          const onSheniRamp = currentScene === 'shimon_fire' || currentScene === 'esrog_kevesh_ascent';
          walkGrade = THREE.MathUtils.clamp(
            ((walkHeightAt(wp, onSheniRamp, uNext) - walkHeightAt(wp, onSheniRamp, uPrev)) * AMAH) / Math.max(0.1, (uNext - uPrev) * totalM),
            -0.4, 0.4,
          );
        }
        a.root.position.set(wx * AMAH, curY * AMAH, wz * AMAH);
      }

      const t = elapsed + a.phase;
      // Reset neutral pose before applying action
      a.torso.rotation.set(0, 0, 0);
      a.torso.position.y = 0.82;
      a.head.rotation.set(0, 0, 0);
      a.leftLeg.rotation.set(0, 0, 0);
      a.rightLeg.rotation.set(0, 0, 0);
      a.leftShin.rotation.set(0, 0, 0);
      a.rightShin.rotation.set(0, 0, 0);
      a.leftLeg.position.y = HIP_PIVOT_Y;
      a.rightLeg.position.y = HIP_PIVOT_Y;
      a.leftArm.rotation.set(0, 0, 0);
      a.rightArm.rotation.set(0, 0, 0);
      a.leftForearm.rotation.set(-0.18, 0, 0);
      a.rightForearm.rotation.set(-0.18, 0, 0);

      let strideCycles = 0;
      if (walking && !a.climb) {
        strideCycles = walkDistM / (1.12 * Math.max(0.55, a.root.scale.y)) + a.phase * 0.15;
        applyDetailedWalkGait(
          a,
          strideCycles,
          walkSpeedMps,
          elapsed,
          { grade: a.nisuchPose ? 0 : walkGrade, upperBodyOverride: a.action !== 'walk' && a.action !== 'idle' },
        );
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
        case 'prostrate': {
          const p0 = currentScene === 'shlomo_fire' ? 2.8 : 0.5;
          const p1 = currentScene === 'shlomo_fire' ? 5.2 : 2.3;
          applyProstrationPose(a, THREE.MathUtils.smoothstep(sceneElapsed, p0, p1));
          break;
        }
        case 'clap': {
          // Joyful rhythmic hand-clapping (Melachim II 11:12 "maki kaf")
          const c = Math.sin(t * 7.8) * 0.5 + 0.5;
          a.leftArm.rotation.set(-0.78, 0, -0.14 - c * 0.14);
          a.rightArm.rotation.set(-0.78, 0, 0.14 + c * 0.14);
          a.leftForearm.rotation.set(-0.92, 0, -0.22 - c * 0.18);
          a.rightForearm.rotation.set(-0.92, 0, 0.22 + c * 0.18);
          a.head.rotation.x = -0.06;
          break;
        }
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
          a.rightArm.rotation.set(-0.7 + Math.sin(t * 6.5) * 0.16, 0, 0.24);
          a.rightForearm.rotation.x = -0.95 + Math.cos(t * 6.5) * 0.20;
          break;
        case 'play_flute':
          // Forward lip-aligned Chalil held in both hands at mouth height (0, 1.532, 0.115).
          a.leftArm.rotation.set(-1.32, 0, 0.32);
          a.leftForearm.rotation.set(-1.72, 0, -0.52);
          a.rightArm.rotation.set(-1.32, 0, -0.32);
          a.rightForearm.rotation.set(-1.72, 0, 0.52);
          a.head.rotation.z = Math.sin(t * 2.5) * 0.06;
          break;
        case 'blow_trumpet':
          // Converged two-handed grip supporting the lowered lip-aligned silver Chatzotzrah shaft.
          a.rightArm.rotation.set(-1.48, 0, -0.22);
          a.rightForearm.rotation.set(-1.45, 0, 0.65);
          a.leftArm.rotation.set(-1.74, 0, 0.0);
          a.leftForearm.rotation.set(-0.42, 0, -0.40);
          a.head.rotation.x = -0.14;
          break;
        case 'carry_shoulder':
          // Right palm cradling the front-lower rim of the outboard shoulder basket.
          a.rightArm.rotation.set(-0.78, 0, -0.45);
          a.rightForearm.rotation.set(-2.05, 0, 0.10);
          break;
        case 'tenufah':
          a.leftArm.rotation.x = -0.75 + Math.sin(t * 2.2) * 0.22;
          a.rightArm.rotation.x = -0.75 + Math.sin(t * 2.2) * 0.22;
          a.leftForearm.rotation.x = -0.75;
          a.rightForearm.rotation.x = -0.75;
          break;
        case 'tenufah_kohen':
          // Officiating Kohen's palms positioned directly BENEATH the owner's hands (Bikkurim 3:6)
          a.leftArm.rotation.x = -0.60 + Math.sin(t * 2.2) * 0.22;
          a.rightArm.rotation.x = -0.60 + Math.sin(t * 2.2) * 0.22;
          a.leftForearm.rotation.x = -0.82;
          a.rightForearm.rotation.x = -0.82;
          break;
        case 'tend_menorah':
          a.rightArm.rotation.x = -1.45 + Math.sin(t * 1.8) * 0.15;
          a.leftArm.rotation.x = -0.5;
          break;
        case 'nisuch':
        case 'stand_place_salt':
        case 'pour_feet':
        case 'shield_recoil':
        case 'hurl_esrog':
          a.nisuchPose?.(sceneElapsed, strideCycles, walkSpeedMps);
          break;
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

      if (a.climb) {
        const { way, rightFirst, shadow } = a.climb;
        const share = climbing(way, walkDistM);
        const [bodyY, scale] = [a.root.position.y, a.root.scale.y];
        a.torso.rotation.x += CLIMB_LEAN * share;
        a.head.rotation.x -= 0.6 * CLIMB_LEAN * share;
        poseClimbingLeg(a.leftLeg, a.leftShin, way, walkDistM, bodyY, !rightFirst, scale);
        poseClimbingLeg(a.rightLeg, a.rightShin, way, walkDistM, bodyY, rightFirst, scale);
        if (shadow) {
          const wide = Math.max(0, 0.9 - 4 * share);
          shadow.visible = wide > 0.05;
          shadow.scale.setScalar(Math.max(0.05, wide));
        }
      }
      if (!a.nisuchPose && a.action !== 'prostrate' && a.action !== 'shield_recoil') {
        const speaking = (a.action === 'consoling' || a.action === 'hold_flask_high') ? 0.55 : 0;
        updateDetailedHumanMicroLife(a, elapsed, a.phase, speaking);
      }
    }

    // The effects of a scene and the planted staffs read world matrices. One pass from the group renews every actor for
    // them. A scene with neither leaves it to the renderer, which renews all matrices before it draws. The labels need
    // no pass: `getProjectedLabels` renews the chain of each anchor itself.
    if (fxUpdate || staffed.length > 0) group.updateMatrixWorld(true);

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
