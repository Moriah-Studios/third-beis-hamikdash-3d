/**
 * Live 3D Interactive World for Playthroughs ("Walk in Their Footsteps").
 *
 * Lazy-loaded strictly on demand when the user starts a playthrough (0 bytes at startup).
 * Features:
 *  - Sculpted anatomical human figures (LatheGeometry contoured heads, rounded shoulders,
 *    draped robes, tailored modern-frum Yom Tov attire in Bayis Shlishi, Bigdei Zahav /
 *    Bigdei Lavan, layered beards, payos, facial features, greeting wave & bowing gestures).
 *  - Authentic 12-animal Paschal sheep flock inside a rustic cedar hurdle pen with straw
 *    bedding & stone water trough; multi-puff woolly sculpted sheep & spiral-horned ram;
 *    true curved-horn Yom Kippur goats with crimson wool ribbons; gilded-horn Bikkurim ox
 *    with olive wreath & flute player.
 *  - Interactive surroundings (13 Shofar donation chests, Mikveh pools, Soreg tablet,
 *    lyres & cymbals of the Levi'im), roaming ambient Temple pilgrims, pooled 3D particle bursts
 *    (water droplets, silver coins, sound-wave rings, incense cloud, golden sparkles), and
 *    3D-to-screen projected floating ambient speech bubbles.
 *  - Pooled geometries & materials with TB_NO_POINT_LIGHTS and zero per-frame allocations.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AMAH, SHULCHAN } from '../data/dimensions';
import { HERODIAN_AMOS, HERODIAN_WALLS_AMOS, HERODIAN_WORLD_METERS } from '../data/herodianMount';
import { terrainHeightAt } from '../engine/scene';
import { mergeRigidParts } from '../engine/visibility';
import type { Vec3 } from '../data/dimensions';
import { ERA_LAYOUT, type TempleEraId } from '../data/eras';
import { kedushahZoneAt } from '../data/kedushahZones';
import { WalkGround, type WalkerState } from '../cinematic/flythrough';
import { bystanderVerb } from '../data/i18n';
import type { BilingualText, PlaythroughId } from '../data/playthroughs';
import type { QualityPreset } from '../engine/scene';
import { createSculptedAnimalManager, type SculptedAnimalTarget, type SculptedOverlayAttachment } from './sculptedAnimalLoader';
import { applyDetailedWalkGait, buildDetailedHuman, getSharedHumanAssetBank, SHARED_HUMAN_TIME, updateDetailedHumanMicroLife, type DetailedDress, type HumanAssetBank } from './humanFigures';
import {
  DUCHAN_SINGERS,
  getJourneyBystanders,
  playerRoleForStep,
  resolveStepLayout,
  routeToStation,
  STEP_INTERACTIONS,
  type BystanderKind,
  type JourneyBystander,
  type PlayerPropId,
  type PlayerRole,
  type StationActorKind,
  type StepWorldLayout,
  type TactileEffectKind,
} from '../data/playthroughWorldData';

export interface InteractableInfo {
  readonly id: string;
  readonly kind: 'station' | 'bystander';
  readonly name: BilingualText;
  readonly verb: BilingualText;
  readonly posAmos: Vec3;
  readonly interactRadius: number;
  readonly bystander?: JourneyBystander;
}

export interface ScreenCallout {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly text: BilingualText;
  readonly speaker: BilingualText;
  readonly opacity: number;
  /** The overlay takes the words of the other languages from the bystander, or from its greeting reply of this index. */
  readonly bystander?: JourneyBystander;
  readonly greetReplyIdx?: number;
}

export interface PlaythroughWorldState {
  readonly specId: PlaythroughId;
  readonly era: TempleEraId;
  readonly stepIdx: number;
  readonly props: ReadonlySet<PlayerPropId>;
  readonly completed: boolean;
}

export type PlayerGestureKind = 'greet' | 'bow' | 'use_item';

export interface PlaythroughWorld {
  readonly group: THREE.Group;
  sync(state: PlaythroughWorldState, standAt: (xAmos: number, zAmos: number) => Vec3): void;
  update(elapsed: number, dt: number, walker: WalkerState, standAt: (xAmos: number, zAmos: number) => Vec3): void;
  pickInteractable(ndcX: number, ndcY: number, camera: THREE.Camera): InteractableInfo | null;
  pickInteractableRay(origin: THREE.Vector3, direction: THREE.Vector3): InteractableInfo | null;
  nearestInteractable(feetAmos: Vec3): { info: InteractableInfo; distAmos: number } | null;
  getActiveStationPos(): Vec3 | null;
  triggerWalkRipple(posAmos: Vec3): void;
  triggerEffect(kind: TactileEffectKind, posAmos: Vec3): void;
  triggerPlayerGesture(gesture: PlayerGestureKind, feetAmos: Vec3): boolean;
  getVisibleCallouts(camera: THREE.Camera, width: number, height: number, feetAmos: Vec3): ScreenCallout[];
  setHovered(id: string | null): void;
  setQuality(quality: QualityPreset): void;
  clear(): void;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Shared Material Palette (TB_NO_POINT_LIGHTS for crisp fast shading)
// ---------------------------------------------------------------------------

interface WorldMats {
  eyeDark: THREE.MeshBasicMaterial;
  linenWhite: THREE.MeshStandardMaterial;
  linenWarm: THREE.MeshStandardMaterial;
  argaman: THREE.MeshStandardMaterial;
  crimson: THREE.MeshStandardMaterial;
  woolWhiteGlow: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  silver: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodLight: THREE.MeshStandardMaterial;
  straw: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  woolWhite: THREE.MeshStandardMaterial;
  woolCream: THREE.MeshStandardMaterial;
  woolSpotted: THREE.MeshStandardMaterial;
  woolBrown: THREE.MeshStandardMaterial;
  hoofDark: THREE.MeshStandardMaterial;
  hornBone: THREE.MeshStandardMaterial;
  oxBrown: THREE.MeshStandardMaterial;
  oxDark: THREE.MeshStandardMaterial;
  oliveLeaf: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  sheepVertexColor: THREE.MeshStandardMaterial;
  beaconGold: THREE.MeshBasicMaterial;
  beaconCyan: THREE.MeshBasicMaterial;
  crumbGold: THREE.MeshBasicMaterial;
  rippleMat: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  mantleOchre: THREE.MeshStandardMaterial;
  flameGlow: THREE.MeshBasicMaterial;
  incenseWisp: THREE.MeshBasicMaterial;
  incensePlume: THREE.MeshBasicMaterial;
  incensePlumeTex: THREE.Texture | null;
  particleDot: THREE.MeshBasicMaterial;
  dropletTex: THREE.Texture | null;
  waveRing: THREE.MeshBasicMaterial;
  invisibleHit: THREE.MeshBasicMaterial;
  humanBank: HumanAssetBank;
  all: readonly THREE.Material[];
}

function createIncensePlumeTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const c = size / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0.0, 'rgba(248, 242, 226, 0.56)');
  grad.addColorStop(0.32, 'rgba(244, 236, 216, 0.30)');
  grad.addColorStop(0.65, 'rgba(238, 229, 206, 0.09)');
  grad.addColorStop(1.0, 'rgba(236, 226, 202, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Seamless vertical sheen gradient for instanced droplets/sparkles (zero UV seam around equator). */
function createWaterDropletTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 16;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.12)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.55, 'rgba(232, 246, 255, 0.82)');
  grad.addColorStop(0.85, 'rgba(210, 238, 255, 0.48)');
  grad.addColorStop(1.0, 'rgba(195, 232, 255, 0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMaterials(): WorldMats {
  const all: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => { all.push(m); return m; };
  const std = (color: number, roughness = 0.8, metalness = 0.04, vertexColors = false) => {
    const m = track(new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors }));
    m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
    return m;
  };
  const noPt = (m: THREE.MeshStandardMaterial) => {
    m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
    return track(m);
  };
  const incensePlumeTex = createIncensePlumeTexture();
  const dropletTex = createWaterDropletTexture();

  return {
    eyeDark: track(new THREE.MeshBasicMaterial({ color: 0x1a130e })),
    linenWhite: std(0xf4f0e4, 0.88),
    linenWarm: std(0xe7ddcc, 0.88),
    argaman: std(0x6d254b, 0.78),
    crimson: std(0xb32626, 0.72),
    woolWhiteGlow: noPt(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8e0, emissiveIntensity: 0.45, roughness: 0.6 })),
    gold: std(0xe2b84a, 0.24, 0.88),
    silver: std(0xd7dce2, 0.22, 0.86),
    bronze: std(0x9b6e39, 0.36, 0.74),
    wood: std(0x6e4729, 0.86),
    woodLight: std(0x946b42, 0.88),
    straw: std(0xd2b368, 0.95),
    stone: std(0xd7cbb4, 0.9),
    woolWhite: std(0xf3eee2, 0.96),
    woolCream: std(0xded0b7, 0.96),
    woolSpotted: std(0xc4b59c, 0.96),
    woolBrown: std(0x735942, 0.94),
    hoofDark: std(0x28211b, 0.7),
    hornBone: std(0xcab484, 0.62),
    oxBrown: std(0x6c4022, 0.84),
    oxDark: std(0x422614, 0.82),
    oliveLeaf: std(0x4c7436, 0.78),
    water: noPt(new THREE.MeshStandardMaterial({ color: 0x3ba6c4, roughness: 0.14, metalness: 0.1, transparent: true, opacity: 0.86 })),
    sheepVertexColor: std(0xffffff, 0.95, 0.02, true),
    beaconGold: track(new THREE.MeshBasicMaterial({
      color: 0xf0c954, transparent: true, opacity: 0.68, side: THREE.DoubleSide,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    })),
    beaconCyan: track(new THREE.MeshBasicMaterial({
      color: 0x6ce8ee, transparent: true, opacity: 0.54, side: THREE.DoubleSide,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    })),
    crumbGold: track(new THREE.MeshBasicMaterial({ color: 0xf2cf62, transparent: true, opacity: 0.64, side: THREE.DoubleSide, depthWrite: false })),
    rippleMat: track(new THREE.MeshBasicMaterial({ color: 0xf0c954, transparent: true, opacity: 0.75, depthWrite: false })),
    contactShadow: track(new THREE.MeshBasicMaterial({ color: 0x090705, transparent: true, opacity: 0.3, depthWrite: false })),
    mantleOchre: std(0xb98d45, 0.86),
    flameGlow: track(new THREE.MeshBasicMaterial({ color: 0xffb338 })),
    incenseWisp: track(new THREE.MeshBasicMaterial({ color: 0xf5eedc, transparent: true, opacity: 0.34, depthWrite: false })),
    incensePlume: track(new THREE.MeshBasicMaterial({
      color: 0xf5eedc,
      map: incensePlumeTex ?? undefined,
      transparent: true,
      opacity: incensePlumeTex ? 0.72 : 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })),
    incensePlumeTex,
    particleDot: track(new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: dropletTex ?? undefined,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })),
    dropletTex,
    waveRing: track(new THREE.MeshBasicMaterial({ color: 0xf6d878, transparent: true, opacity: 0.65, depthWrite: false })),
    invisibleHit: track(new THREE.MeshBasicMaterial({ visible: false })),
    humanBank: getSharedHumanAssetBank(),
    all,
  };
}

// ---------------------------------------------------------------------------
// Reusable Sculpted Geometry Pool (Lathe, Capsule, Curved Horns, Woolly Forms)
// ---------------------------------------------------------------------------

class GeoPool {
  private readonly cache = new Map<string, THREE.BufferGeometry>();

  get(key: string, create: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.cache.get(key);
    if (!g) {
      g = create();
      this.cache.set(key, g);
    }
    return g;
  }

  /** Only direct opaque children are fixed. Each animal head still has its own pivot. */
  batch(root: THREE.Group, key: string): void {
    const batches = new Map<THREE.Material, THREE.Mesh[]>();
    for (const child of root.children) {
      if (!(child instanceof THREE.Mesh) || child.material.transparent) continue;
      const material = child.material as THREE.Material;
      let parts = batches.get(material);
      if (!parts) batches.set(material, (parts = []));
      parts.push(child);
    }
    root.updateWorldMatrix(true, true);
    for (const [material, parts] of batches) {
      if (parts.length < 2) continue;
      const geometry = this.get(`batch:${key}:${material.id}`, () => mergeRigidParts(root, parts));
      root.remove(...parts);
      root.add(new THREE.Mesh(geometry, material));
    }
  }

  box(w: number, h: number, d: number): THREE.BufferGeometry {
    return this.get(`b:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
  }

  cyl(rt: number, rb: number, h: number, seg = 10): THREE.BufferGeometry {
    return this.get(`c:${rt}:${rb}:${h}:${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
  }

  capsule(r: number, len: number, capSeg = 5, radSeg = 8): THREE.BufferGeometry {
    return this.get(`cap:${r}:${len}:${capSeg}:${radSeg}`, () => new THREE.CapsuleGeometry(r, len, capSeg, radSeg));
  }

  sphere(r: number, ws = 10, hs = 8, phiLen = Math.PI * 2, thetaLen = Math.PI): THREE.BufferGeometry {
    return this.get(`s:${r}:${ws}:${hs}:${phiLen.toFixed(2)}:${thetaLen.toFixed(2)}`, () =>
      new THREE.SphereGeometry(r, ws, hs, 0, phiLen, 0, thetaLen));
  }

  torus(r: number, t: number, rs = 6, ts = 14, arc = Math.PI * 2): THREE.BufferGeometry {
    return this.get(`t:${r}:${t}:${rs}:${ts}:${arc.toFixed(2)}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc));
  }

  cone(r: number, h: number, seg = 8): THREE.BufferGeometry {
    return this.get(`cn:${r}:${h}:${seg}`, () => new THREE.ConeGeometry(r, h, seg));
  }

  circle(r: number, seg = 14): THREE.BufferGeometry {
    return this.get(`ci:${r}:${seg}`, () => new THREE.CircleGeometry(r, seg));
  }

  ring(r0: number, r1: number, seg = 24): THREE.BufferGeometry {
    return this.get(`rg:${r0}:${r1}:${seg}`, () => new THREE.RingGeometry(r0, r1, seg));
  }

  plane(w: number, h: number): THREE.BufferGeometry {
    return this.get(`pl:${w}:${h}`, () => new THREE.PlaneGeometry(w, h));
  }

  oct(r: number): THREE.BufferGeometry {
    return this.get(`oc:${r}`, () => new THREE.OctahedronGeometry(r, 0));
  }

  lathe(key: string, pts: readonly (readonly [number, number])[], seg = 14): THREE.BufferGeometry {
    return this.get(`la:${key}`, () =>
      new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg));
  }

  tube(key: string, pts: readonly (readonly [number, number, number])[], r: number, seg = 12, radSeg = 6): THREE.BufferGeometry {
    return this.get(`tu:${key}`, () => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      return new THREE.TubeGeometry(curve, seg, r, radSeg, false);
    });
  }

  dispose(): void {
    for (const g of this.cache.values()) g.dispose();
    this.cache.clear();
  }
}

// ---------------------------------------------------------------------------
// Sculpted Anatomical Human Figures (Halachic + Era-Accurate Dress)
// ---------------------------------------------------------------------------

export type CharacterDress =
  | 'kohen'
  | 'kohen_gadol_zahav'
  | 'kohen_gadol_lavan'
  | 'levi'
  | 'woman_shiloh'
  | 'woman_sheni'
  | 'woman_modern'
  | 'civilian_mishkan'
  | 'civilian_shiloh'
  | 'civilian_rishon'
  | 'civilian_ezra'
  | 'civilian_sheni'
  | 'civilian_shlishi_frum';

interface CharacterRig {
  root: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftShin: THREE.Object3D;
  rightShin: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftForearm: THREE.Object3D;
  rightForearm: THREE.Object3D;
  torso: THREE.Object3D;
  head: THREE.Object3D;
  handHold: THREE.Group;
  leftHandHold: THREE.Group;
  shoulderHold: THREE.Group;
  skeleton?: THREE.Skeleton;
  wavePhase: number;
}

function dressForCivilian(era: TempleEraId): CharacterDress {
  switch (era) {
    case 'mishkan': return 'civilian_mishkan';
    case 'givon':
    case 'shiloh': return 'civilian_shiloh';
    case 'bayis_rishon': return 'civilian_rishon';
    case 'bayis_sheni_ezra': return 'civilian_ezra';
    case 'bayis_sheni': return 'civilian_sheni';
    case 'bayis_shlishi': return 'civilian_shlishi_frum';
  }
}

function dressForWoman(era: TempleEraId): CharacterDress {
  return era === 'bayis_shlishi'
    ? 'woman_modern'
    : era === 'bayis_sheni' || era === 'bayis_sheni_ezra'
      ? 'woman_sheni'
      : 'woman_shiloh';
}

function dressForRole(role: PlayerRole, era: TempleEraId, inBigdeiLavan: boolean): CharacterDress {
  if (role === 'levi') return 'levi';
  if (role === 'kohen') return 'kohen';
  if (role === 'kohen_gadol') return inBigdeiLavan ? 'kohen_gadol_lavan' : 'kohen_gadol_zahav';
  return dressForCivilian(era);
}

/** Build a high-detail sculpted & fabric-textured 1.74 m human figure from the shared builder. */
function buildCharacter(mats: WorldMats, _geo: GeoPool, dress: CharacterDress, elder = false, seed?: number): CharacterRig {
  const rig = buildDetailedHuman(mats.humanBank, dress as DetailedDress, {
    elder,
    beardShade: elder ? 'grey' : dress === 'civilian_shiloh' || dress === 'civilian_ezra' ? 'brown' : 'dark',
    seed,
  });
  return { ...rig, wavePhase: 0 };
}

function animateCharacterWalk(
  rig: CharacterRig,
  stridePhase: number,
  speed: number,
  elapsed: number,
  bowAmount = 0,
  greetAmount = 0,
  grade = 0,
  bank = 0,
  sprint?: number,
): void {
  applyDetailedWalkGait(rig, stridePhase / (Math.PI * 2), speed, elapsed, {
    bowAmount,
    greetAmount,
    grade,
    bank,
    sprint,
  });
}

// ---------------------------------------------------------------------------
// Organic Sculpted Animals: Woolly Sheep, Curved-Horn Goats & Gilded Ox
// ---------------------------------------------------------------------------

type SheepVariant = 'valid_lamb' | 'old_ram' | 'eye_blemish' | 'ear_blemish' | 'ewe';

/** Multi-puff woolly organic sheep with curved neck, tapered snout, ears, tail & dark hooves! */
function buildSheep(mats: WorldMats, geo: GeoPool, variant: SheepVariant): THREE.Group {
  const g = new THREE.Group();
  const s = variant === 'old_ram' ? 1.2 : variant === 'ewe' ? 1.06 : 0.86;
  const woolMat = variant === 'valid_lamb'
    ? mats.woolWhite
    : variant === 'ear_blemish'
      ? mats.woolSpotted
      : variant === 'old_ram'
        ? mats.woolCream
        : mats.woolWhite;
  const faceMat = variant === 'old_ram' ? mats.woolBrown : variant === 'ear_blemish' ? mats.woolBrown : mats.linenWarm;

  const sh = new THREE.Mesh(geo.circle(0.45, 14), mats.contactShadow);
  sh.name = 'contact_shadow';
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  sh.scale.setScalar(s);
  g.add(sh);

  // Core sculpted barrel + 7 overlapping soft wool fleece clusters for true organic wool silhouette!
  const barrel = new THREE.Mesh(geo.capsule(0.23, 0.36, 5, 10), woolMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.scale.set(1.02 * s, 1.0 * s, 0.96 * s);
  barrel.position.set(0, 0.56 * s, 0);
  g.add(barrel);

  const puffGeo = geo.sphere(0.185, 8, 7);
  const puffs: readonly [number, number, number, number][] = [
    [0, 0.66, 0.16, 1.05],
    [0, 0.67, -0.14, 1.08],
    [0.14, 0.58, 0.08, 0.92],
    [-0.14, 0.58, 0.08, 0.92],
    [0.13, 0.57, -0.16, 0.95],
    [-0.13, 0.57, -0.16, 0.95],
    [0, 0.56, 0.29, 0.88],
  ];
  for (const [px, py, pz, ps] of puffs) {
    const p = new THREE.Mesh(puffGeo, woolMat);
    p.scale.setScalar(ps * s);
    p.position.set(px * s, py * s, pz * s);
    g.add(p);
  }

  // Head & Neck assembly (named so update() can gently animate grazing/head nods!)
  const headGroup = new THREE.Group();
  headGroup.name = 'animalHead';
  headGroup.position.set(0, 0.64 * s, 0.34 * s);
  g.add(headGroup);

  const neck = new THREE.Mesh(geo.capsule(0.095, 0.16, 4, 8), woolMat);
  neck.rotation.x = 0.55;
  neck.scale.setScalar(s);
  neck.position.set(0, 0.07 * s, 0.08 * s);
  headGroup.add(neck);

  // Tapered ovine skull + angled snout
  const skull = new THREE.Mesh(geo.sphere(0.115, 9, 7), faceMat);
  skull.scale.set(0.86 * s, 0.92 * s, 1.15 * s);
  skull.position.set(0, 0.15 * s, 0.19 * s);
  headGroup.add(skull);

  const snout = new THREE.Mesh(geo.capsule(0.056, 0.09, 4, 7), faceMat);
  snout.rotation.x = Math.PI * 0.58;
  snout.scale.setScalar(s);
  snout.position.set(0, 0.11 * s, 0.30 * s);
  headGroup.add(snout);

  const noseTip = new THREE.Mesh(geo.sphere(0.032, 6, 5), mats.hoofDark);
  noseTip.scale.set(1.1 * s, 0.8 * s, 0.8 * s);
  noseTip.position.set(0, 0.095 * s, 0.365 * s);
  headGroup.add(noseTip);

  // Woolly topknot on crown
  const crownWool = new THREE.Mesh(geo.sphere(0.085, 7, 6), woolMat);
  crownWool.scale.set(1.0 * s, 0.68 * s, 1.0 * s);
  crownWool.position.set(0, 0.24 * s, 0.17 * s);
  headGroup.add(crownWool);

  // Side-set eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(geo.sphere(0.018, 6, 5), mats.eyeDark);
    eye.scale.setScalar(s);
    eye.position.set(side * 0.085 * s, 0.175 * s, 0.24 * s);
    headGroup.add(eye);
  }
  // Subtle eyelid blemish clue on candidate #2
  if (variant === 'eye_blemish') {
    const blemish = new THREE.Mesh(geo.box(0.025, 0.015, 0.025), mats.crimson);
    blemish.position.set(-0.092 * s, 0.192 * s, 0.245 * s);
    headGroup.add(blemish);
  }

  // Drooping sculpted ears (slight notch cue on left ear for candidate #3)
  const earGeo = geo.capsule(0.028, 0.095, 4, 6);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, faceMat);
    ear.scale.set(s, (variant === 'ear_blemish' && side === 1 ? 0.65 : 1.0) * s, 0.55 * s);
    ear.position.set(side * 0.125 * s, 0.175 * s, 0.16 * s);
    ear.rotation.z = side * -1.05;
    ear.rotation.x = 0.2;
    headGroup.add(ear);
  }

  // Sculpted sweeping curved ram horns (TubeGeometry!) on the 2-year ram
  if (variant === 'old_ram') {
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(
        geo.tube(`ram-horn-${side}`, [
          [side * 0.06, 0.25, 0.15],
          [side * 0.17, 0.30, 0.07],
          [side * 0.22, 0.21, 0.04],
          [side * 0.19, 0.12, 0.14],
          [side * 0.22, 0.14, 0.23],
        ], 0.032, 14, 6),
        mats.hornBone,
      );
      headGroup.add(horn);
    }
  }

  // Fluffy hanging sheep tail
  const tail = new THREE.Mesh(geo.capsule(0.055, 0.11, 4, 6), woolMat);
  tail.rotation.x = 0.35;
  tail.scale.setScalar(s);
  tail.position.set(0, 0.52 * s, -0.42 * s);
  g.add(tail);

  // 4 slender tapered legs with dark hooves
  const legGeo = geo.cyl(0.036, 0.026, 0.42, 7);
  const hoofGeo = geo.cyl(0.027, 0.031, 0.055, 7);
  for (const [lx, lz] of [[-0.14, 0.22], [0.14, 0.22], [-0.14, -0.22], [0.14, -0.22]] as const) {
    const leg = new THREE.Mesh(legGeo, faceMat);
    leg.scale.setScalar(s);
    leg.position.set(lx * s, 0.25 * s, lz * s);
    g.add(leg);
    const hoof = new THREE.Mesh(hoofGeo, mats.hoofDark);
    hoof.scale.setScalar(s);
    hoof.position.set(lx * s, 0.028 * s, lz * s);
    g.add(hoof);
  }
  geo.batch(headGroup, `sheep:${variant}:head`);
  geo.batch(g, `sheep:${variant}:body`);
  return g;
}

/** True sculpted Yom Kippur goat (Se'ir) with slender barrel, curved horns, goatee & crimson wool ribbon (Yoma 4:2). */
function buildGoat(mats: WorldMats, geo: GeoPool, ribbonAt: 'horns' | 'neck'): THREE.Group {
  const g = new THREE.Group();
  const sh = new THREE.Mesh(geo.circle(0.42, 14), mats.contactShadow);
  sh.name = 'contact_shadow';
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  g.add(sh);

  const body = new THREE.Mesh(geo.capsule(0.185, 0.48, 5, 10), mats.woolCream);
  body.rotation.x = Math.PI / 2;
  body.scale.set(0.84, 1, 1.05);
  body.position.set(0, 0.64, 0);
  g.add(body);

  const headGroup = new THREE.Group();
  headGroup.name = 'animalHead';
  headGroup.position.set(0, 0.72, 0.34);
  g.add(headGroup);

  const neck = new THREE.Mesh(geo.capsule(0.08, 0.22, 4, 8), mats.woolCream);
  neck.rotation.x = 0.48;
  neck.position.set(0, 0.10, 0.08);
  headGroup.add(neck);

  const head = new THREE.Mesh(geo.capsule(0.072, 0.14, 4, 8), mats.linenWarm);
  head.rotation.x = Math.PI * 0.56;
  head.position.set(0, 0.22, 0.22);
  headGroup.add(head);

  // Pointed goat chin goatee
  const goatee = new THREE.Mesh(geo.cone(0.036, 0.13, 6), mats.woolBrown);
  goatee.rotation.x = Math.PI;
  goatee.position.set(0, 0.11, 0.28);
  headGroup.add(goatee);

  // Swept curved goat horns (TubeGeometry)
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(
      geo.tube(`goat-horn-${s}`, [
        [s * 0.04, 0.29, 0.17],
        [s * 0.075, 0.41, 0.08],
        [s * 0.11, 0.47, -0.04],
      ], 0.022, 10, 6),
      mats.hornBone,
    );
    headGroup.add(horn);
    const ear = new THREE.Mesh(geo.capsule(0.022, 0.08, 3, 6), mats.linenWarm);
    ear.position.set(s * 0.09, 0.25, 0.15);
    ear.rotation.z = s * -1.1;
    headGroup.add(ear);
  }

  // Crimson wool strip (Leshon Shel Zehoris — Yoma 4:2!) in its own group on the head: it nods with the head, and sculpted swaps preserve it.
  const ribbonGroup = new THREE.Group();
  ribbonGroup.name = 'lashon_ribbon';
  const ribbon = new THREE.Mesh(geo.torus(ribbonAt === 'horns' ? 0.08 : 0.095, 0.018, 6, 12), mats.crimson);
  ribbon.rotation.x = Math.PI / 2;
  ribbon.position.set(0, ribbonAt === 'horns' ? 0.34 : 0.10, ribbonAt === 'horns' ? 0.12 : 0.10);
  ribbonGroup.add(ribbon);
  const ribbonTail = new THREE.Mesh(geo.box(0.03, 0.18, 0.012), mats.crimson);
  ribbonTail.position.set(0.06, ribbonAt === 'horns' ? 0.24 : 0.02, ribbonAt === 'horns' ? 0.12 : 0.15);
  ribbonGroup.add(ribbonTail);
  headGroup.add(ribbonGroup);

  const tail = new THREE.Mesh(geo.cone(0.032, 0.14, 6), mats.woolCream);
  tail.rotation.x = -0.65;
  tail.position.set(0, 0.74, -0.44);
  g.add(tail);

  const legGeo = geo.cyl(0.032, 0.024, 0.56, 7);
  const hoofGeo = geo.cyl(0.025, 0.028, 0.05, 6);
  for (const [lx, lz] of [[-0.12, 0.30], [0.12, 0.30], [-0.12, -0.30], [0.12, -0.30]] as const) {
    const leg = new THREE.Mesh(legGeo, mats.woolBrown);
    leg.position.set(lx, 0.30, lz);
    g.add(leg);
    const hoof = new THREE.Mesh(hoofGeo, mats.hoofDark);
    hoof.position.set(lx, 0.025, lz);
    g.add(hoof);
  }
  geo.batch(headGroup, `goat:${ribbonAt}:head`);
  geo.batch(g, `goat:${ribbonAt}:body`);
  return g;
}

/**
 * Seat of the olive wreath on `korban_bull_sculpt`, in the sculpt's metres. Its head is turned 28.7° toward -X. The horn bases
 * are centred at (-0.074, 1.249, 1.023) and (0.060, 1.249, 1.097), 0.118 m apart inside, with their tops at y = 1.283.
 * The wreath rests on the crown (y = 1.29) midway between them, just above their roots, and leans forward with the brow.
 */
const SCULPTED_BULL_WREATH: SculptedOverlayAttachment = {
  name: 'olive_wreath',
  position: [-0.007, 1.298, 1.060],
  rotation: [Math.PI / 2 + 0.30, -0.5, 0],
  scale: 0.44,
};

/** Muscular contoured Bikkurim Gilded-Horn Ox with sweeping golden horns & olive wreath (Bikkurim 3:3). */
function buildGildedOx(mats: WorldMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const sh = new THREE.Mesh(geo.circle(0.95, 16), mats.contactShadow);
  sh.name = 'contact_shadow';
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  g.add(sh);

  const barrel = new THREE.Mesh(geo.capsule(0.39, 0.92, 6, 12), mats.oxBrown);
  barrel.rotation.x = Math.PI / 2;
  barrel.scale.set(0.92, 1, 1.05);
  barrel.position.set(0, 1.08, 0);
  g.add(barrel);

  // Muscular shoulder hump & dewlap
  const hump = new THREE.Mesh(geo.sphere(0.34, 9, 7), mats.oxDark);
  hump.scale.set(0.95, 1.15, 0.95);
  hump.position.set(0, 1.24, 0.42);
  g.add(hump);

  const headGroup = new THREE.Group();
  headGroup.name = 'animalHead';
  headGroup.position.set(0, 1.24, 0.72);
  g.add(headGroup);

  const head = new THREE.Mesh(geo.capsule(0.18, 0.28, 5, 10), mats.oxBrown);
  head.rotation.x = Math.PI * 0.56;
  head.position.set(0, 0.0, 0.24);
  headGroup.add(head);

  const muzzle = new THREE.Mesh(geo.sphere(0.145, 8, 6), mats.oxDark);
  muzzle.scale.set(1.12, 0.85, 0.85);
  muzzle.position.set(0, -0.06, 0.44);
  headGroup.add(muzzle);

  // Sweeping gilded lyre-shaped horns + olive wreath, in a group on the head so that they nod with it. A sculpted swap
  // hides `gilded_horns` (the sculpted bull's own horns are gilded instead) and keeps `olive_wreath`.
  const gildedGroup = new THREE.Group();
  gildedGroup.name = 'gilded_horns_wreath';
  const gildedHorns = new THREE.Group();
  gildedHorns.name = 'gilded_horns';
  gildedGroup.add(gildedHorns);
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(
      geo.tube(`ox-horn-${side}`, [
        [side * 0.14, 0.14, 0.14],
        [side * 0.34, 0.24, 0.18],
        [side * 0.42, 0.44, 0.22],
      ], 0.042, 12, 7),
      mats.gold,
    );
    gildedHorns.add(horn);
    const ear = new THREE.Mesh(geo.capsule(0.045, 0.14, 4, 6), mats.oxBrown);
    ear.position.set(side * 0.22, 0.06, 0.10);
    ear.rotation.z = side * -1.2;
    headGroup.add(ear);
  }

  // Olive-branch wreath crown between the golden horns
  const wreath = new THREE.Mesh(geo.torus(0.17, 0.05, 6, 14), mats.oliveLeaf);
  wreath.name = 'olive_wreath';
  wreath.rotation.x = Math.PI / 2;
  wreath.position.set(0, 0.20, 0.16);
  gildedGroup.add(wreath);
  headGroup.add(gildedGroup);

  // Hanging tufted tail
  const tail = new THREE.Mesh(geo.cyl(0.025, 0.018, 0.65, 6), mats.oxDark);
  tail.position.set(0, 0.78, -0.84);
  tail.rotation.x = 0.12;
  g.add(tail);

  const legGeo = geo.cyl(0.075, 0.055, 0.76, 8);
  const hoofGeo = geo.cyl(0.058, 0.066, 0.08, 8);
  for (const [lx, lz] of [[-0.25, 0.54], [0.25, 0.54], [-0.25, -0.54], [0.25, -0.54]] as const) {
    const leg = new THREE.Mesh(legGeo, mats.oxBrown);
    leg.position.set(lx, 0.40, lz);
    g.add(leg);
    const hoof = new THREE.Mesh(hoofGeo, mats.hoofDark);
    hoof.position.set(lx, 0.04, lz);
    g.add(hoof);
  }
  geo.batch(headGroup, 'ox:head');
  geo.batch(g, 'ox:body');
  return g;
}

// ---------------------------------------------------------------------------
// Sacred Props & Interactive Surroundings
// ---------------------------------------------------------------------------

function buildBikkurimBasket(mats: WorldMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const basket = new THREE.Mesh(geo.cyl(0.24, 0.16, 0.24, 12), mats.mantleOchre);
  basket.position.y = 0.12;
  g.add(basket);
  const rim = new THREE.Mesh(geo.torus(0.24, 0.025, 6, 14), mats.gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.24;
  g.add(rim);
  const fruitGeo = geo.sphere(0.062, 7, 5);
  const fruits: readonly [number, number, number, THREE.Material][] = [
    [-0.08, 0.28, 0.06, mats.crimson],
    [0.09, 0.29, 0.05, mats.argaman],
    [0.0, 0.31, -0.07, mats.oliveLeaf],
    [-0.09, 0.27, -0.06, mats.gold],
    [0.08, 0.28, -0.05, mats.crimson],
    [0.0, 0.33, 0.03, mats.argaman],
  ];
  for (const [fx, fy, fz, m] of fruits) {
    const f = new THREE.Mesh(fruitGeo, m);
    f.position.set(fx, fy, fz);
    g.add(f);
  }
  return g;
}

function buildGoldenFlask(mats: WorldMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const flaskGeo = geo.lathe('golden-flask', [
    [0.0, 0.0], [0.07, 0.02], [0.115, 0.11], [0.095, 0.20], [0.036, 0.26], [0.048, 0.33], [0.038, 0.33],
  ], 12);
  g.add(new THREE.Mesh(flaskGeo, mats.gold));
  return g;
}

/** A loaf of the Lechem HaPanim across both forearms: an open box, a flat bottom with two upright sides, by one opinion in Menachos 94b. */
function buildPanimLoaf(mats: WorldMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const bottom = new THREE.Mesh(geo.box(0.44, 0.035, 0.2), mats.mantleOchre);
  g.add(bottom);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(geo.box(0.035, 0.12, 0.2), mats.mantleOchre);
    wall.position.set(side * 0.2025, 0.075, 0);
    g.add(wall);
  }
  g.position.set(0, 1.12, 0.4);
  return g;
}

/** Strings of a lyre: the Kinnor of the Mikdash has seven, and that of the days of Mashiach has eight (Arachin 13b). The Nevel has ten (Tehillim 33:2). */
export const lyreStrings = (kind: 'kinnor' | 'nevel', era: TempleEraId): number => (kind === 'nevel' ? 10 : era === 'bayis_shlishi' ? 8 : 7);

/** The lyre of a Levi: a sound box, two arms, a yoke and the strings. It stands upright on its box. The Nevel is the larger one. */
function buildLyre(mats: WorldMats, geo: GeoPool, kind: 'kinnor' | 'nevel', era: TempleEraId): THREE.Group {
  const g = new THREE.Group();
  const [half, tall] = kind === 'nevel' ? [0.17, 0.5] as const : [0.12, 0.34] as const;
  const strings = lyreStrings(kind, era);
  const box = new THREE.Mesh(geo.box(half * 2, tall * 0.34, 0.07), mats.wood);
  box.position.y = tall * 0.17;
  g.add(box);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(geo.cyl(0.011, 0.015, tall * 0.74, 6), mats.wood);
    arm.position.set(side * (half + 0.012), tall * 0.64, 0);
    arm.rotation.z = -side * 0.1;
    g.add(arm);
  }
  const yoke = new THREE.Mesh(geo.cyl(0.012, 0.012, half * 2 + 0.12, 6), mats.gold);
  yoke.rotation.z = Math.PI / 2;
  yoke.position.y = tall;
  g.add(yoke);
  for (let i = 0; i < strings; i++) {
    const string = new THREE.Mesh(geo.cyl(0.0022, 0.0022, tall * 0.68, 3), mats.linenWarm);
    string.position.set((i / (strings - 1) - 0.5) * half * 1.5, tall * 0.66, 0.012);
    g.add(string);
  }
  geo.batch(g, `lyre:${kind}:${strings}`);
  return g;
}

export interface LechemPlace {
  /** In amos. */
  readonly at: readonly [x: number, z: number];
  readonly yaw: number;
  /** He brings the new ones, or takes the old ones away. */
  readonly task: 'bring' | 'remove';
  readonly holds: 'loaves' | 'bazich';
}

/**
 * The eight Kohanim who change the Lechem HaPanim. Four come in with it and stand in the north, facing south: two of them have the two rows of loaves and
 * two have the two Bazichim. Four have come before them to take away the old ones, two and two, and stand in the south, facing north. The hands of the
 * one are beside the hands of the other, so that the table is never bare. Menachos 11:7; Rambam, Temidin UMusafin 5:4.
 */
export function lechemPlaces(era: TempleEraId): LechemPlace[] {
  const tent = era === 'mishkan' || era === 'shiloh' || era === 'givon';
  const { mishkan, bayis_rishon: rishon } = ERA_LAYOUT;
  // The last two numbers are the lines of the two rows, clear of the walls. In the House of Shlomo each row stands in the lane between the table of
  // Moshe and the tables beside it, so that nothing is between them and the bread.
  const [x, z, north, south] = tent ? [mishkan.vesselsX, mishkan.shulchanZ, -1.9, 1.5]
    : era === 'bayis_rishon' ? [rishon.vesselsX, rishon.shulchanZ, -1, 0.98]
      : [SHULCHAN.position[0], SHULCHAN.position[2], -1.7, 1.7];
  // Those with the loaves are at the middle of the table. In the south the Kohen of the model has the middle place in some eras. In the tent the Menorah and the golden altar are near.
  const along = { north: [-1.5, -0.5, 0.5, 1.5], south: tent ? [-2.6, -1.6, -0.6, 0.4] : era === 'bayis_rishon' ? [-1.5, -0.5, 0.5, 1.5] : [-2, -1, 1, 2] };
  return (['north', 'south'] as const).flatMap((side) => along[side].map((dx, i): LechemPlace => ({
    at: [x + dx, z + (side === 'north' ? north : south)],
    yaw: side === 'north' ? 0 : Math.PI,
    task: side === 'north' ? 'bring' : 'remove',
    holds: i === 1 || i === 2 ? 'loaves' : 'bazich',
  })));
}

/** The change of the loaves. `origin` is the place of the station in amos. One loaf stands here for the six of a row. */
function buildLechemChange(mats: WorldMats, geo: GeoPool, era: TempleEraId, origin: Vec3): THREE.Group {
  const g = new THREE.Group();
  g.name = 'eight Kohanim at the Shulchan';
  for (const [i, { at, yaw, task, holds }] of lechemPlaces(era).entries()) {
    const k = buildCharacter(mats, geo, 'kohen', i % 5 === 1, i * 5 + 2);
    k.root.name = `lechem ${task} ${holds}`;
    k.root.position.set((at[0] - origin[0]) * AMAH, 0, (at[1] - origin[2]) * AMAH);
    k.root.rotation.y = yaw;
    // Those who take away the old ones have empty hands over the table.
    const [upper, fore] = task === 'remove' ? [-1, -0.45] as const : [-0.72, -0.7] as const;
    k.leftArm.rotation.x = k.rightArm.rotation.x = upper;
    k.leftForearm.rotation.x = k.rightForearm.rotation.x = fore;
    if (task === 'bring' && holds === 'loaves') k.root.add(buildPanimLoaf(mats, geo));
    if (task === 'bring' && holds === 'bazich') {
      const bazich = new THREE.Mesh(geo.cyl(0.07, 0.045, 0.07, 12), mats.gold);
      bazich.position.set(0, 1.15, 0.4);
      k.root.add(bazich);
    }
    g.add(k.root);
  }
  return g;
}

/** The least number that may stand on the Duchan: one cymbal, two Nevalim and nine Kinnoros (Arachin 2:3, 2:5-6), from the middle outward. */
const DUCHAN_PARTS: readonly ('cymbal' | 'nevel' | 'kinnor')[] = ['cymbal', 'nevel', 'nevel', ...Array.from({ length: 9 }, () => 'kinnor' as const)];

/** The Levi'im on the Duchan, who face the altar in the west. `spots` and `origin` are places in amos. */
function buildDuchanChoir(mats: WorldMats, geo: GeoPool, spots: readonly Vec3[], origin: Vec3, era: TempleEraId): THREE.Group {
  const choir = new THREE.Group();
  const fromMiddle = [...spots].sort((a, b) => Math.abs(a[2]) - Math.abs(b[2]));
  for (const [i, spot] of fromMiddle.entries()) {
    const levi = buildCharacter(mats, geo, 'levi', i % 5 === 3, i * 7 + 3);
    levi.root.position.set((spot[0] - origin[0]) * AMAH, (spot[1] - origin[1]) * AMAH, (spot[2] - origin[2]) * AMAH);
    levi.root.rotation.y = -Math.PI / 2 + Math.sin(i * 1.9) * 0.1;
    const part = DUCHAN_PARTS[i] ?? 'kinnor';
    const [upper, fore] = part === 'cymbal' ? [-0.75, -0.75] as const : [-0.5, -1.1] as const;
    levi.leftArm.rotation.set(upper, 0, -0.1);
    levi.rightArm.rotation.set(upper, 0, 0.2);
    levi.leftForearm.rotation.x = fore;
    levi.rightForearm.rotation.x = fore - 0.1;
    if (part === 'cymbal') {
      for (const hand of [levi.leftHandHold, levi.handHold]) {
        const disc = new THREE.Mesh(geo.cyl(0.11, 0.1, 0.012, 14), mats.bronze);
        disc.rotation.z = Math.PI / 2;
        hand.add(disc);
      }
    } else {
      // Upright in the left hand, whatever the arm does.
      const lyre = buildLyre(mats, geo, part, era);
      lyre.rotation.x = -(upper + fore);
      levi.leftHandHold.add(lyre);
    }
    choir.add(levi.root);
  }
  return choir;
}

function buildSilverMachtah(mats: WorldMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(geo.cyl(0.018, 0.018, 0.52, 6), mats.silver);
  handle.rotation.x = Math.PI / 2;
  handle.position.z = 0.18;
  g.add(handle);
  const pan = new THREE.Mesh(geo.box(0.22, 0.04, 0.26), mats.silver);
  pan.position.set(0, 0, 0.5);
  g.add(pan);
  const embers = new THREE.Mesh(geo.sphere(0.08, 7, 5), mats.flameGlow);
  embers.scale.set(1.1, 0.45, 1.1);
  embers.position.set(0, 0.03, 0.5);
  g.add(embers);
  return g;
}

function buildIncensePlume(mats: WorldMats, geo: GeoPool): THREE.Group {
  const plume = new THREE.Group();
  const quad = geo.plane(1, 1);
  // Soft radial-alpha crossed smoke billboards rising smoothly from the altar rim (zero faceted spheres).
  const layers: readonly [x: number, y: number, z: number, size: number, yaw: number][] = [
    [0.0, 1.24, 0.0, 0.58, 0.0],
    [-0.04, 1.56, 0.03, 0.74, 0.45],
    [0.05, 1.92, -0.02, 0.90, -0.35],
    [-0.03, 2.30, 0.02, 1.06, 0.65],
    [0.04, 2.68, -0.03, 1.20, -0.50],
  ];
  for (const [lx, ly, lz, sz, yaw] of layers) {
    for (const cross of [0, Math.PI / 2]) {
      const puff = new THREE.Mesh(quad, mats.incensePlume);
      puff.position.set(lx, ly, lz);
      puff.rotation.y = yaw + cross;
      puff.scale.set(sz, sz * 1.15, 1);
      puff.renderOrder = 2;
      plume.add(puff);
    }
  }
  return plume;
}

const _flockColor = new THREE.Color();
const _flockMat = new THREE.Matrix4();
const _flockPos = new THREE.Vector3();
const _flockQuat = new THREE.Quaternion();
const _flockEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _flockScale = new THREE.Vector3();
const _particleUp = new THREE.Vector3(0, 1, 0);
const _particleVel = new THREE.Vector3();

function paintPart(
  source: THREE.BufferGeometry,
  hex: number,
  pos?: readonly [number, number, number],
  rot?: readonly [number, number, number],
  scale?: readonly [number, number, number],
): THREE.BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source.clone();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (pos || rot || scale) {
    _flockPos.set(pos?.[0] ?? 0, pos?.[1] ?? 0, pos?.[2] ?? 0);
    _flockQuat.setFromEuler(_flockEuler.set(rot?.[0] ?? 0, rot?.[1] ?? 0, rot?.[2] ?? 0));
    _flockScale.set(scale?.[0] ?? 1, scale?.[1] ?? 1, scale?.[2] ?? 1);
    _flockMat.compose(_flockPos, _flockQuat, _flockScale);
    g.applyMatrix4(_flockMat);
  }
  const n = g.getAttribute('position').count;
  _flockColor.setHex(hex);
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    colors[i * 3] = _flockColor.r;
    colors[i * 3 + 1] = _flockColor.g;
    colors[i * 3 + 2] = _flockColor.b;
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && attr !== 'color') g.deleteAttribute(attr);
  }
  return g;
}

/** Build merged unit-scale vertex-colored sheep body & head geometries for instancing the 12-sheep flock (~90 draws -> 4). */
function getInstancedSheepGeos(geo: GeoPool): { body: THREE.BufferGeometry; head: THREE.BufferGeometry } {
  const body = geo.get('instanced:sheep-body', () => {
    const parts: THREE.BufferGeometry[] = [
      paintPart(geo.capsule(0.23, 0.36, 5, 10), 0xffffff, [0, 0.56, 0], [Math.PI / 2, 0, 0], [1.02, 1.0, 0.96]),
      paintPart(geo.capsule(0.055, 0.11, 4, 6), 0xffffff, [0, 0.52, -0.42], [0.35, 0, 0]),
    ];
    const puffGeo = geo.sphere(0.185, 8, 7);
    for (const [px, py, pz, ps] of [
      [0, 0.66, 0.16, 1.05], [0, 0.67, -0.14, 1.08], [0.14, 0.58, 0.08, 0.92],
      [-0.14, 0.58, 0.08, 0.92], [0.13, 0.57, -0.16, 0.95], [-0.13, 0.57, -0.16, 0.95], [0, 0.56, 0.29, 0.88],
    ] as const) {
      parts.push(paintPart(puffGeo, 0xffffff, [px, py, pz], undefined, [ps, ps, ps]));
    }
    const legGeo = geo.cyl(0.036, 0.026, 0.42, 7);
    const hoofGeo = geo.cyl(0.027, 0.031, 0.055, 7);
    for (const [lx, lz] of [[-0.14, 0.22], [0.14, 0.22], [-0.14, -0.22], [0.14, -0.22]] as const) {
      parts.push(
        paintPart(legGeo, 0xd8cdb8, [lx, 0.25, lz]),
        paintPart(hoofGeo, 0x28211b, [lx, 0.028, lz]),
      );
    }
    const merged = mergeGeometries(parts, false);
    for (const p of parts) p.dispose();
    return merged;
  });

  const head = geo.get('instanced:sheep-head', () => {
    const earGeo = geo.capsule(0.028, 0.095, 4, 6);
    const parts: THREE.BufferGeometry[] = [
      paintPart(geo.capsule(0.095, 0.16, 4, 8), 0xffffff, [0, 0.07, 0.08], [0.55, 0, 0]),
      paintPart(geo.sphere(0.115, 9, 7), 0xd8cdb8, [0, 0.15, 0.19], undefined, [0.86, 0.92, 1.15]),
      paintPart(geo.capsule(0.056, 0.09, 4, 7), 0xd8cdb8, [0, 0.11, 0.30], [Math.PI * 0.58, 0, 0]),
      paintPart(geo.sphere(0.032, 6, 5), 0x28211b, [0, 0.095, 0.365], undefined, [1.1, 0.8, 0.8]),
      paintPart(geo.sphere(0.085, 7, 6), 0xffffff, [0, 0.24, 0.17], undefined, [1.0, 0.68, 1.0]),
      paintPart(geo.sphere(0.018, 6, 5), 0x1a130e, [-0.085, 0.175, 0.24]),
      paintPart(geo.sphere(0.018, 6, 5), 0x1a130e, [0.085, 0.175, 0.24]),
      paintPart(earGeo, 0xd8cdb8, [-0.125, 0.175, 0.16], [0.2, 0, 1.05], [1, 1, 0.55]),
      paintPart(earGeo, 0xd8cdb8, [0.125, 0.175, 0.16], [0.2, 0, -1.05], [1, 1, 0.55]),
    ];
    const merged = mergeGeometries(parts, false);
    for (const p of parts) p.dispose();
    return merged;
  });

  return { body, head };
}

/** Sculpted cedar hurdle sheep-pen fence + straw bedding + water trough + 12 instanced living sheep & lambs (~90 draws -> 4)! */
function buildShepherdFlockPen(mats: WorldMats, geo: GeoPool, shepherdDress: CharacterDress): THREE.Group {
  const g = new THREE.Group();

  // Shepherd with carved wooden shepherd's crook staff
  const shepherd = buildCharacter(mats, geo, shepherdDress, true);
  shepherd.root.position.set(-0.2, 0, 0.4);
  const staff = new THREE.Mesh(
    geo.tube('shepherd-crook', [
      [0, -0.78, 0], [0, 0.72, 0], [0.06, 0.88, 0], [0.16, 0.84, 0], [0.17, 0.72, 0],
    ], 0.022, 14, 6),
    mats.wood,
  );
  staff.position.set(0, 0.24, 0.06);
  shepherd.handHold.add(staff);
  shepherd.rightArm.rotation.x = -0.35;
  g.add(shepherd.root);

  // Rustic 3-sided open cedar hurdle pen framing the flock behind & beside the Shepherd
  const postGeo = geo.cyl(0.045, 0.052, 1.02, 7);
  const railGeo = geo.cyl(0.028, 0.028, 1.85, 6);
  const addFencePanel = (x0: number, z0: number, x1: number, z1: number): void => {
    const midX = (x0 + x1) * 0.5;
    const midZ = (z0 + z1) * 0.5;
    const ang = Math.atan2(x1 - x0, z1 - z0);
    for (const [px, pz] of [[x0, z0], [x1, z1]] as const) {
      const post = new THREE.Mesh(postGeo, mats.wood);
      post.position.set(px, 0.51, pz);
      g.add(post);
    }
    for (const ry of [0.34, 0.74]) {
      const rail = new THREE.Mesh(railGeo, mats.woodLight);
      rail.position.set(midX, ry, midZ);
      rail.rotation.x = Math.PI / 2;
      rail.rotation.z = -ang;
      g.add(rail);
    }
  };
  // Back fence + left & right flanking wings (front wide open so player walks right up to inspect!)
  addFencePanel(-2.7, -3.1, -0.9, -3.1);
  addFencePanel(-0.9, -3.1, 0.9, -3.1);
  addFencePanel(0.9, -3.1, 2.7, -3.1);
  addFencePanel(-2.7, -3.1, -2.7, -1.3);
  addFencePanel(-2.7, -1.3, -2.7, 0.5);
  addFencePanel(2.7, -3.1, 2.7, -1.3);
  addFencePanel(2.7, -1.3, 2.7, 0.5);

  // Golden straw bedding mound & carved limestone water trough inside the pen
  const straw = new THREE.Mesh(geo.cyl(1.45, 1.65, 0.09, 14), mats.straw);
  straw.position.set(0.3, 0.045, -1.7);
  g.add(straw);
  const trough = new THREE.Mesh(geo.box(1.15, 0.36, 0.48), mats.stone);
  trough.position.set(-1.55, 0.18, -2.35);
  g.add(trough);
  const troughWater = new THREE.Mesh(geo.box(0.96, 0.04, 0.34), mats.water);
  troughWater.position.set(-1.55, 0.35, -2.35);
  g.add(troughWater);

  geo.batch(g, 'sheep-pen');

  // Authentic bustling Paschal flock: 12 sculpted woolly sheep & lambs instanced into 4 draw calls!
  const flock: readonly [SheepVariant, number, number, number][] = [
    // Front 4 inspection candidates right beside the Shepherd:
    ['old_ram', -1.55, 0.45, 0.45],
    ['valid_lamb', 1.15, 0.65, -0.55],
    ['eye_blemish', -1.25, -0.75, 0.85],
    ['ear_blemish', 1.55, -0.55, -0.9],
    // Rest of the living grazing flock inside the hurdle pen:
    ['ewe', -0.25, -1.45, 0.25],
    ['valid_lamb', 0.55, -1.25, -0.35],
    ['ewe', -1.85, -1.55, 1.15],
    ['valid_lamb', 1.95, -1.75, -1.3],
    ['ewe', 0.95, -2.25, -0.6],
    ['valid_lamb', -0.55, -2.35, 0.65],
    ['ear_blemish', 1.85, -2.45, -2.1],
    ['valid_lamb', 0.15, -2.1, 0.1],
  ];
  const { body: bodyGeo, head: headGeo } = getInstancedSheepGeos(geo);
  const bodiesInst = new THREE.InstancedMesh(bodyGeo, mats.sheepVertexColor, flock.length);
  const headsInst = new THREE.InstancedMesh(headGeo, mats.sheepVertexColor, flock.length);
  headsInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const shadowsInst = new THREE.InstancedMesh(geo.circle(0.45, 14), mats.contactShadow, flock.length);

  // Curved horns on candidate #0 (`old_ram`) attached to a tiny animated pivot that mirrors head #0
  const ramHornsGeo = geo.get('merged:ram-horns', () => {
    const h0 = geo.tube('ram-horn--1', [[-0.06, 0.25, 0.15], [-0.17, 0.30, 0.07], [-0.22, 0.21, 0.04], [-0.19, 0.12, 0.14], [-0.22, 0.14, 0.23]], 0.032, 14, 6);
    const h1 = geo.tube('ram-horn-1', [[0.06, 0.25, 0.15], [0.17, 0.30, 0.07], [0.22, 0.21, 0.04], [0.19, 0.12, 0.14], [0.22, 0.14, 0.23]], 0.032, 14, 6);
    const c0 = h0.clone();
    const c1 = h1.clone();
    const merged = mergeGeometries([c0, c1], false);
    c0.dispose();
    c1.dispose();
    return merged;
  });
  const ramHorns = new THREE.Mesh(ramHornsGeo, mats.hornBone);
  g.add(bodiesInst, headsInst, shadowsInst, ramHorns);

  const headBases: { x: number; y: number; z: number; yaw: number; s: number }[] = [];
  for (let i = 0; i < flock.length; i++) {
    const [variant, fx, fz, rot] = flock[i]!;
    const s = variant === 'old_ram' ? 1.2 : variant === 'ewe' ? 1.06 : 0.86;
    const tint = variant === 'ear_blemish' ? 0xc4b59c : variant === 'old_ram' ? 0xded0b7 : 0xf3eee2;
    _flockColor.setHex(tint);
    bodiesInst.setColorAt(i, _flockColor);
    headsInst.setColorAt(i, _flockColor);

    _flockMat.compose(_flockPos.set(fx, 0, fz), _flockQuat.setFromEuler(_flockEuler.set(0, rot, 0)), _flockScale.set(s, s, s));
    bodiesInst.setMatrixAt(i, _flockMat);

    _flockMat.compose(_flockPos.set(fx, 0.015, fz), _flockQuat.setFromEuler(_flockEuler.set(-Math.PI / 2, 0, 0)), _flockScale.set(s, s, s));
    shadowsInst.setMatrixAt(i, _flockMat);

    const hx = fx + Math.sin(rot) * 0.34 * s;
    const hy = 0.64 * s;
    const hz = fz + Math.cos(rot) * 0.34 * s;
    headBases.push({ x: hx, y: hy, z: hz, yaw: rot, s });
    _flockMat.compose(_flockPos.set(hx, hy, hz), _flockQuat.setFromEuler(_flockEuler.set(0, rot, 0)), _flockScale.set(s, s, s));
    headsInst.setMatrixAt(i, _flockMat);
  }
  bodiesInst.instanceMatrix.needsUpdate = true;
  if (bodiesInst.instanceColor) bodiesInst.instanceColor.needsUpdate = true;
  if (headsInst.instanceColor) headsInst.instanceColor.needsUpdate = true;
  shadowsInst.instanceMatrix.needsUpdate = true;
  bodiesInst.computeBoundingSphere();
  headsInst.computeBoundingSphere();
  shadowsInst.computeBoundingSphere();

  const updateFlock = (elapsed: number): void => {
    for (let h = 0; h < headBases.length; h++) {
      const b = headBases[h]!;
      const pitch = Math.max(0, Math.sin(elapsed * 0.9 + h * 1.7)) * 0.42;
      const yawOff = Math.sin(elapsed * 0.65 + h * 2.3) * 0.18;
      _flockPos.set(b.x, b.y, b.z);
      _flockQuat.setFromEuler(_flockEuler.set(pitch, b.yaw + yawOff, 0, 'YXZ'));
      _flockScale.set(b.s, b.s, b.s);
      _flockMat.compose(_flockPos, _flockQuat, _flockScale);
      headsInst.setMatrixAt(h, _flockMat);
      if (h === 0) {
        ramHorns.position.copy(_flockPos);
        ramHorns.quaternion.copy(_flockQuat);
        ramHorns.scale.setScalar(b.s);
      }
    }
    headsInst.instanceMatrix.needsUpdate = true;
  };
  updateFlock(0);
  g.userData.updateFlock = updateFlock;
  return g;
}

/** Sculpted bronze/gold curved Shofar donation chest on a cedar pedestal (Shekalim 6:5). */
function buildShofarChest(mats: WorldMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(geo.box(0.75, 0.78, 0.55), mats.wood);
  base.position.y = 0.39;
  g.add(base);
  const trim = new THREE.Mesh(geo.box(0.8, 0.08, 0.6), mats.gold);
  trim.position.y = 0.78;
  g.add(trim);
  // Twin curved Shofar trumpets (narrow top, wide bottom to prevent reaching in — Shekalim 6:5)
  for (const s of [-0.18, 0.18]) {
    const horn = new THREE.Mesh(
      geo.lathe('shofar-chest-horn', [
        [0.14, 0.0], [0.11, 0.22], [0.065, 0.44], [0.055, 0.56], [0.08, 0.62],
      ], 12),
      mats.bronze,
    );
    horn.position.set(s, 0.82, 0);
    g.add(horn);
  }
  return g;
}

/** Stepped Second Temple Pilgrim Mikveh with carved descending stairs & central purity divider (Shekalim 8:2; Chagigah 3:6). */
function buildMikvehPool(mats: WorldMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  // Recessed limestone floor slab & enclosing stone walls
  const floor = new THREE.Mesh(geo.box(2.16, 0.08, 2.56), mats.stone);
  floor.position.y = 0.04;
  g.add(floor);
  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(geo.box(0.18, 0.50, 2.60), mats.stone);
    sideWall.position.set(side * 1.01, 0.25, 0);
    g.add(sideWall);
    const entryPier = new THREE.Mesh(geo.box(0.24, 0.54, 0.18), mats.stone);
    entryPier.position.set(side * 0.88, 0.27, 1.21);
    g.add(entryPier);
  }
  const backWall = new THREE.Mesh(geo.box(1.84, 0.50, 0.18), mats.stone);
  backWall.position.set(0, 0.25, -1.21);
  g.add(backWall);

  // Four carved descending limestone steps + stepped central divider separating impure descending from pure ascending
  const steps: readonly [z: number, depth: number, height: number, divH: number][] = [
    [1.00, 0.36, 0.36, 0.18],
    [0.66, 0.34, 0.27, 0.18],
    [0.34, 0.32, 0.18, 0.18],
    [0.02, 0.32, 0.09, 0.16],
  ];
  for (const [sz, sd, sh, dh] of steps) {
    const tread = new THREE.Mesh(geo.box(1.84, sh, sd), mats.stone);
    tread.position.set(0, 0.08 + sh * 0.5, sz);
    g.add(tread);
    const divider = new THREE.Mesh(geo.box(0.14, dh, sd), mats.stone);
    divider.position.set(0, 0.08 + sh + dh * 0.5, sz);
    g.add(divider);
  }

  // Batch all opaque limestone masonry (walls, floor, carved steps, central stair divider) into 1 draw call
  geo.batch(g, 'mikveh-pool');

  // Clear translucent mikveh water submerging the lower carved steps & immersion basin
  const water = new THREE.Mesh(geo.box(1.82, 0.04, 1.66), mats.water);
  water.position.set(0, 0.29, -0.29);
  g.add(water);
  return g;
}

/** Handcrafted 4-legged cedar table frame with chamfered legs, apron rails, slatted top & lower shelf. */
function buildCedarTableFrame(
  mats: WorldMats,
  geo: GeoPool,
  width: number,
  depth: number,
  height: number,
  withCanopy = false,
): THREE.Group {
  const g = new THREE.Group();
  const legW = 0.075;
  const halfX = width / 2 - legW / 2 - 0.04;
  const halfZ = depth / 2 - legW / 2 - 0.04;
  const legGeo = geo.box(legW, height - 0.045, legW);
  const footGeo = geo.box(legW + 0.018, 0.06, legW + 0.018);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lx = sx * halfX;
      const lz = sz * halfZ;
      const leg = new THREE.Mesh(legGeo, mats.wood);
      leg.position.set(lx, (height - 0.045) / 2, lz);
      g.add(leg);
      const foot = new THREE.Mesh(footGeo, mats.woodLight);
      foot.position.set(lx, 0.03, lz);
      g.add(foot);
    }
  }
  // Perimeter apron rails just below the slatted tabletop
  const apronY = height - 0.095;
  const frontBackApron = geo.box(halfX * 2, 0.09, 0.042);
  const sideApron = geo.box(0.042, 0.09, halfZ * 2);
  for (const sz of [-1, 1]) {
    const a = new THREE.Mesh(frontBackApron, mats.wood);
    a.position.set(0, apronY, sz * halfZ);
    g.add(a);
  }
  for (const sx of [-1, 1]) {
    const a = new THREE.Mesh(sideApron, mats.wood);
    a.position.set(sx * halfX, apronY, 0);
    g.add(a);
  }
  // Slatted cedar tabletop (top surface flush at exact `height` so props rest cleanly with zero float/clip)
  const slats = 5;
  const slatGap = 0.014;
  const slatD = (depth - slatGap * (slats - 1)) / slats;
  const slatGeo = geo.box(width, 0.045, slatD);
  for (let i = 0; i < slats; i++) {
    const z = -depth / 2 + slatD / 2 + i * (slatD + slatGap);
    const plank = new THREE.Mesh(slatGeo, i % 2 === 0 ? mats.woodLight : mats.wood);
    plank.position.set(0, height - 0.0225, z);
    g.add(plank);
  }
  // Lower slatted storage shelf & side stretchers (y ≈ 0.24 m)
  const shelfY = 0.24;
  const stretcherGeo = geo.box(0.045, 0.045, halfZ * 2);
  for (const sx of [-1, 1]) {
    const s = new THREE.Mesh(stretcherGeo, mats.wood);
    s.position.set(sx * halfX, shelfY - 0.02, 0);
    g.add(s);
  }
  const shelfSlats = 3;
  const shelfD = (halfZ * 1.75) / shelfSlats - 0.02;
  const shelfGeo = geo.box(halfX * 2 - 0.02, 0.032, shelfD);
  for (let i = 0; i < shelfSlats; i++) {
    const sz = -halfZ * 0.6 + i * (halfZ * 0.6);
    const plank = new THREE.Mesh(shelfGeo, mats.woodLight);
    plank.position.set(0, shelfY, sz);
    g.add(plank);
  }

  if (withCanopy) {
    // Four slender upright cedar canopy posts supporting a gently pitched warm-linen/ochre sun awning
    const frontH = 2.02;
    const backH = 2.18;
    const postW = 0.052;
    for (const sx of [-1, 1]) {
      const fPost = new THREE.Mesh(geo.box(postW, frontH, postW), mats.wood);
      fPost.position.set(sx * halfX, frontH / 2, halfZ);
      g.add(fPost);
      const bPost = new THREE.Mesh(geo.box(postW, backH, postW), mats.wood);
      bPost.position.set(sx * halfX, backH / 2, -halfZ);
      g.add(bPost);
    }
    const fBeam = new THREE.Mesh(geo.box(width + 0.16, 0.055, 0.055), mats.wood);
    fBeam.position.set(0, frontH, halfZ);
    g.add(fBeam);
    const bBeam = new THREE.Mesh(geo.box(width + 0.16, 0.055, 0.055), mats.wood);
    bBeam.position.set(0, backH, -halfZ);
    g.add(bBeam);

    const canopyD = depth + 0.42;
    const canopyW = width + 0.34;
    const pitch = Math.atan2(backH - frontH, halfZ * 2);
    const rafterLen = canopyD / Math.cos(pitch);
    const midY = (frontH + backH) / 2 + 0.035;
    for (const sx of [-1, 1]) {
      const rafter = new THREE.Mesh(geo.box(0.048, 0.048, rafterLen), mats.wood);
      rafter.position.set(sx * halfX, midY - 0.025, 0);
      rafter.rotation.x = pitch;
      g.add(rafter);
    }
    const canopy = new THREE.Mesh(geo.box(canopyW, 0.028, rafterLen), mats.linenWhite);
    canopy.position.set(0, midY, 0);
    canopy.rotation.x = pitch;
    g.add(canopy);
    // Warm ochre woven valance along the front & sides of the awning
    const frontDropY = frontH - 0.03;
    const frontValance = new THREE.Mesh(geo.box(canopyW, 0.12, 0.024), mats.mantleOchre);
    frontValance.position.set(0, frontDropY, canopyD / 2 - 0.012);
    g.add(frontValance);
    for (const sx of [-1, 1]) {
      const sideValance = new THREE.Mesh(geo.box(0.024, 0.11, rafterLen), mats.mantleOchre);
      sideValance.position.set(sx * (canopyW / 2 - 0.012), midY - 0.055, 0);
      sideValance.rotation.x = pitch;
      g.add(sideValance);
    }
  }
  return g;
}

const markerAt = new THREE.Vector3();
const eyeAt = new THREE.Vector3();

function buildBeaconMarker(
  mats: WorldMats,
  geo: GeoPool,
  isPrimary: boolean,
  posAmos: Vec3,
  standAt: (xAmos: number, zAmos: number) => Vec3,
  facingYaw = 0,
  ringRadii?: readonly [number, number],
): { group: THREE.Group; ring: THREE.Mesh; diamond: THREE.Mesh } {
  const group = new THREE.Group();
  // Owned RingGeometry rotated directly into XZ so each vertex conforms to sloped terrain/steps cleanly.
  const innerR = ringRadii ? ringRadii[0] : (isPrimary ? 0.95 : 0.62);
  const outerR = ringRadii ? ringRadii[1] : (isPrimary ? 1.18 : 0.78);
  const ringGeo = new THREE.RingGeometry(innerR, outerR, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const posAttr = ringGeo.getAttribute('position') as THREE.BufferAttribute;
  const cosY = Math.cos(facingYaw);
  const sinY = Math.sin(facingYaw);
  let maxAbsDelta = 0;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const dxA = (vx * cosY + vz * sinY) / AMAH;
    const dzA = (-vx * sinY + vz * cosY) / AMAH;
    const sampled = standAt(posAmos[0] + dxA, posAmos[2] + dzA);
    const rawDeltaM = (sampled[1] - posAmos[1]) * AMAH;
    maxAbsDelta = Math.max(maxAbsDelta, Math.abs(rawDeltaM));
    // Follow gentle slopes and Southern Steps risers, but ignore adjacent vertical walls/platforms (>0.20 m jump for primary rings).
    const jumpLimit = isPrimary ? 0.20 : 0.65;
    const clampLimit = isPrimary ? 0.20 : 0.45;
    const deltaM = Math.abs(rawDeltaM) > jumpLimit ? 0 : THREE.MathUtils.clamp(rawDeltaM, -clampLimit, clampLimit);
    posAttr.setY(i, deltaM + 0.07);
  }
  posAttr.needsUpdate = true;
  ringGeo.computeVertexNormals();
  ringGeo.computeBoundingSphere();

  const ring = new THREE.Mesh(ringGeo, isPrimary ? mats.beaconGold : mats.beaconCyan);
  ring.renderOrder = 1;
  // Suppress secondary bystander ground rings on steep narrow stairs (e.g., Southern Steps) where a 1.56 m ring hangs over open air.
  if (!isPrimary && maxAbsDelta > 0.22) ring.visible = false;
  group.add(ring);

  const diamond = new THREE.Mesh(
    geo.oct(isPrimary ? 0.22 : 0.14),
    isPrimary ? mats.beaconGold : mats.beaconCyan,
  );
  diamond.position.set(0, isPrimary ? 2.38 : 2.3, 0);
  // From nearby the marker would hide what it points at, so it never looks larger than it does from six metres.
  diamond.onBeforeRender = (_renderer, _scene, camera) => {
    const { matrixWorld } = diamond;
    if (diamond.parent) matrixWorld.multiplyMatrices(diamond.parent.matrixWorld, diamond.matrix);
    const near = markerAt.setFromMatrixPosition(matrixWorld).distanceTo(eyeAt.setFromMatrixPosition(camera.matrixWorld)) / 6;
    if (near < 1) matrixWorld.scale(markerAt.setScalar(Math.max(near, 0.05)));
  };
  group.add(diamond);
  return { group, ring, diamond };
}

// ---------------------------------------------------------------------------
// Station Diorama Builder
// ---------------------------------------------------------------------------

function buildStationActor(
  mats: WorldMats,
  geo: GeoPool,
  kind: StationActorKind,
  era: TempleEraId,
  props: ReadonlySet<PlayerPropId>,
  suppressSequenceDuplicate = false,
  registerAnimal?: (target: SculptedAnimalTarget) => void,
): THREE.Group {
  const g = new THREE.Group();
  const civ = dressForCivilian(era);

  switch (kind) {
    case 'shepherd_pen':
      return buildShepherdFlockPen(mats, geo, civ);
    case 'chuldah_gatekeeper': {
      const gatekeeper = buildCharacter(mats, geo, 'levi', true);
      g.add(gatekeeper.root);
      // Skip the miniature flat mikveh prop on Herod's sloped Southern Steps (real carved ophel_beis_hamikvaos sit below).
      if (era !== 'bayis_sheni') {
        const mk = buildMikvehPool(mats, geo);
        mk.scale.setScalar(0.68);
        mk.position.set(1.55, 0, 0.1);
        g.add(mk);
      }
      break;
    }
    case 'chosamos_treasurer': {
      const yochanan = buildCharacter(mats, geo, 'kohen', true);
      yochanan.root.position.set(0, 0, -0.5);
      g.add(yochanan.root);
      const table = buildCedarTableFrame(mats, geo, 1.6, 0.72, 0.85, false);
      table.position.set(0, 0, 0.38);
      g.add(table);
      const sealGeo = geo.cyl(0.08, 0.08, 0.04, 8);
      for (let i = 0; i < 4; i++) {
        const seal = new THREE.Mesh(sealGeo, mats.mantleOchre);
        seal.position.set(-0.45 + i * 0.3, 0.87, 0.38);
        g.add(seal);
      }
      const bowl = new THREE.Mesh(geo.cyl(0.16, 0.1, 0.1, 10), mats.silver);
      bowl.position.set(0.55, 0.9, 0.35);
      g.add(bowl);
      break;
    }
    case 'azarah_kohen': {
      const kohen1 = buildCharacter(mats, geo, 'kohen');
      g.add(kohen1.root);
      const mizrak = new THREE.Mesh(geo.cone(0.14, 0.28, 10), mats.silver);
      mizrak.rotation.x = Math.PI;
      mizrak.position.set(0, 0.04, 0.16);
      kohen1.handHold.add(mizrak);
      kohen1.rightArm.rotation.x = -0.85;
      const kohen2 = buildCharacter(mats, geo, 'kohen');
      kohen2.root.position.set(-1.2, 0, -0.45);
      kohen2.root.rotation.y = 0.3;
      g.add(kohen2.root);
      break;
    }
    case 'kohen_pair': {
      const speaker = buildCharacter(mats, geo, 'kohen', true);
      speaker.rightArm.rotation.x = -0.6;
      g.add(speaker.root);
      const brother = buildCharacter(mats, geo, 'kohen');
      brother.root.position.set(-1.2, 0, -0.45);
      brother.root.rotation.y = 0.3;
      g.add(brother.root);
      break;
    }
    case 'lechem_kohanim': {
      // At the table itself `buildLechemChange` shows all eight.
      if (suppressSequenceDuplicate) break;
      for (const [x, z, yaw] of [[0, 0, 0], [-1.2, -0.45, 0.3]] as const) {
        const k = buildCharacter(mats, geo, 'kohen');
        k.root.position.set(x, 0, z);
        k.root.rotation.y = yaw;
        k.leftArm.rotation.x = -0.72;
        k.rightArm.rotation.x = -0.72;
        k.leftForearm.rotation.x = -0.7;
        k.rightForearm.rotation.x = -0.7;
        k.root.add(buildPanimLoaf(mats, geo));
        g.add(k.root);
      }
      break;
    }
    case 'chaburah_elder': {
      const elder = buildCharacter(mats, geo, civ, true);
      g.add(elder.root);
      const companion = buildCharacter(mats, geo, civ, false);
      companion.root.position.set(1.05, 0, -0.35);
      companion.root.rotation.y = -0.4;
      g.add(companion.root);
      break;
    }
    case 'kiyor_basin': {
      const helper = buildCharacter(mats, geo, 'kohen');
      helper.root.position.set(1.1, 0, 0.4);
      helper.root.rotation.y = -0.5;
      g.add(helper.root);
      break;
    }
    case 'payis_memuneh': {
      const memuneh = buildCharacter(mats, geo, 'kohen', true);
      memuneh.rightArm.rotation.x = -1.1;
      g.add(memuneh.root);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 1.3 + 0.5;
        const k = buildCharacter(mats, geo, 'kohen');
        k.root.position.set(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5);
        k.root.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
        k.rightArm.rotation.x = -0.95;
        g.add(k.root);
      }
      break;
    }
    case 'gate_watch_officer': {
      // The Ish Har HaBayis goes round to every post, with torches burning before him. He is not in Bigdei Kehunah. Middos 1:2; Rambam, Beis HaBechirah 8:10.
      const officer = buildCharacter(mats, geo, 'levi', true);
      officer.rightArm.rotation.x = -0.7;
      g.add(officer.root);
      for (const side of [-1, 1]) {
        const bearer = buildCharacter(mats, geo, 'levi', false, 11 + side);
        bearer.root.position.set(side * 1.05, 0, 0.55);
        bearer.root.rotation.y = -side * 0.25;
        const [upper, fore] = [-0.95, -0.75];
        bearer.rightArm.rotation.x = upper;
        bearer.rightForearm.rotation.x = fore;
        const torch = new THREE.Mesh(geo.cyl(0.03, 0.02, 0.5, 6), mats.wood);
        // Upright, whatever the arm does.
        torch.rotation.x = -(upper + fore);
        const flame = new THREE.Mesh(geo.sphere(0.11, 7, 5), mats.flameGlow);
        flame.position.y = 0.28;
        torch.add(flame);
        bearer.handHold.add(torch);
        g.add(bearer.root);
      }
      break;
    }
    case 'gate_watch_kohen': {
      const watch = buildCharacter(mats, geo, 'kohen');
      watch.rightArm.rotation.x = -1.2;
      g.add(watch.root);
      break;
    }
    case 'ketores_altar': {
      // Suppress duplicate floor coals & fallback plume when standing beside the real Mizbeach HaZahav.
      if (suppressSequenceDuplicate) break;
      g.add(buildIncensePlume(mats, geo));
      break;
    }
    case 'ulam_birkas': {
      for (const side of [-1, 1]) {
        const k = buildCharacter(mats, geo, 'kohen');
        k.root.position.set(0, 0, side * 1.15);
        k.root.rotation.y = Math.PI / 2;
        k.leftArm.rotation.x = -2.4;
        k.rightArm.rotation.x = -2.4;
        g.add(k.root);
      }
      break;
    }
    case 'bikkurim_stand': {
      const farmer = buildCharacter(mats, geo, civ, true);
      farmer.root.position.set(0, 0, -0.45);
      g.add(farmer.root);
      const stall = buildCedarTableFrame(mats, geo, 1.85, 0.78, 0.80, true);
      stall.position.set(0, 0, 0.35);
      g.add(stall);
      for (const bx of [-0.52, 0, 0.52]) {
        const b = buildBikkurimBasket(mats, geo);
        b.position.set(bx, 0.8, 0.35);
        g.add(b);
      }
      break;
    }
    case 'gilded_ox_artisan': {
      const artisan = buildCharacter(mats, geo, civ, false);
      artisan.root.position.set(-1.15, 0, 0);
      artisan.root.rotation.y = 0.5;
      g.add(artisan.root);
      const ox = buildGildedOx(mats, geo);
      ox.position.set(1.18, 0, 0.05);
      ox.rotation.y = -0.35;
      registerAnimal?.({
        root: ox,
        asset: 'korban_bull_sculpt',
        scale: 0.96,
        keepVisible: (ch) => /shadow|olive_wreath/i.test(ch.name),
        gildHorns: true,
        wreathAttachment: SCULPTED_BULL_WREATH,
      });
      g.add(ox);
      const flutist = buildCharacter(mats, geo, 'levi', false);
      flutist.root.position.set(-0.38, 0, 1.65);
      flutist.root.rotation.y = -0.25;
      // Both hands raised along the reed chalil extending smoothly forward from the lips (~[0, 1.51, 0.11] -> [0, 1.37, 0.62]).
      flutist.rightArm.rotation.set(-0.88, 0, 0.52);
      flutist.rightForearm.rotation.set(-1.50, 0, 0);
      flutist.leftArm.rotation.set(-0.96, 0, -0.36);
      flutist.leftForearm.rotation.set(-1.10, 0, 0);
      const flute = new THREE.Mesh(geo.cyl(0.014, 0.016, 0.52, 8), mats.wood);
      flute.position.set(0.004, 0.007, -0.032);
      flute.rotation.set(-1.677, -0.70, 0.634);
      flutist.handHold.add(flute);
      g.add(flutist.root);
      break;
    }
    case 'bikkurim_nikanor': {
      const levi = buildCharacter(mats, geo, 'levi');
      g.add(levi.root);
      break;
    }
    case 'bikkurim_kohen': {
      const kohen = buildCharacter(mats, geo, 'kohen', true);
      kohen.leftArm.rotation.x = -0.7;
      kohen.rightArm.rotation.x = -0.7;
      g.add(kohen.root);
      break;
    }
    case 'yk_segan_goats': {
      // When the active yom_kippur sequence (stage 3) runs, avodahSequences.ts already renders
      // the sculpted goats, draped Kalpi table with golden/boxwood lots, and Kohen Gadol / Segan.
      if (suppressSequenceDuplicate) break;
      const segan = buildCharacter(mats, geo, 'kohen', true);
      g.add(segan.root);
      const kalpi = new THREE.Mesh(geo.box(0.45, 0.65, 0.45), mats.wood);
      kalpi.position.set(0, 0.325, 0.75);
      g.add(kalpi);
      const goatRight = buildGoat(mats, geo, 'neck');
      goatRight.position.set(-1.45, 0, 0.85);
      registerAnimal?.({ root: goatRight, asset: 'korban_goat_sculpt', scale: 1.0 });
      g.add(goatRight);
      const goatLeft = buildGoat(mats, geo, 'horns');
      goatLeft.position.set(1.45, 0, 0.85);
      registerAnimal?.({ root: goatLeft, asset: 'korban_goat_sculpt', scale: 1.0 });
      g.add(goatLeft);
      break;
    }
    case 'yk_lavan_screen': {
      // Pleated FrontSide linen screen hung between two vertical cedar side poles held by flanking Kohanim (Yoma 3:4).
      const pleated = geo.get('yk-lavan-screen', () => {
        const sheetGeo = new THREE.BoxGeometry(1.8, 2.02, 0.024, 24, 1, 1);
        const sheetPos = sheetGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < sheetPos.count; i++) {
          const sx = sheetPos.getX(i);
          const pleat = Math.sin((sx / 0.9) * Math.PI * 5) * 0.022 * (1 - Math.pow(Math.abs(sx) / 0.92, 4));
          sheetPos.setZ(i, sheetPos.getZ(i) + pleat);
        }
        sheetGeo.computeVertexNormals();
        return sheetGeo;
      });
      const screen = new THREE.Mesh(pleated, mats.linenWhite);
      screen.position.set(0, 1.09, 0);
      g.add(screen);
      const poleGeo = geo.cyl(0.026, 0.028, 2.24, 8);
      for (const s of [-1, 1]) {
        const pole = new THREE.Mesh(poleGeo, mats.wood);
        pole.position.set(s * 0.90, 1.12, 0);
        g.add(pole);
        const k = buildCharacter(mats, geo, 'kohen');
        k.root.position.set(s * 1.06, 0, -0.44);
        k.root.rotation.y = -s * 0.35;
        // Inner hand grips upper pole (~y=1.24), outer hand steadies lower pole (~y=1.02).
        const innerArm = s < 0 ? k.leftArm : k.rightArm;
        const innerFore = s < 0 ? k.leftForearm : k.rightForearm;
        const outerArm = s < 0 ? k.rightArm : k.leftArm;
        const outerFore = s < 0 ? k.rightForearm : k.leftForearm;
        innerArm.rotation.set(-0.66, 0, s * 0.36);
        innerFore.rotation.set(-1.0, 0, 0);
        outerArm.rotation.set(-0.74, 0, -s * 0.20);
        outerFore.rotation.set(-0.20, 0, 0);
        g.add(k.root);
      }
      break;
    }
    case 'yk_devir_stone': {
      if (suppressSequenceDuplicate) break;
      g.add(buildIncensePlume(mats, geo));
      break;
    }
    case 'yk_crimson_wool': {
      // Suppress the giant flat red plank when the active yom_kippur azazel sequence renders the draped lashon shel zehoris.
      if (!suppressSequenceDuplicate) {
        const whitened = props.has('wool_whitened');
        const strip = new THREE.Mesh(geo.box(0.24, 1.25, 0.06), whitened ? mats.woolWhiteGlow : mats.crimson);
        strip.position.set(0, 2.1, 0);
        g.add(strip);
      }
      const witness = buildCharacter(mats, geo, 'kohen');
      witness.root.position.set(1.1, 0, 0.5);
      g.add(witness.root);
      break;
    }
    case 'shiloach_spring': {
      // Bigdei Kehunah are for the service in the Mikdash (Yoma 69a), so at the spring in the city he wears his own clothes.
      const kohen = buildCharacter(mats, geo, civ);
      kohen.root.position.set(0, 0, 0.45);
      kohen.torso.rotation.x = 0.14;
      const flask = buildGoldenFlask(mats, geo);
      // Counter-rotate torso (0.14) + rightArm (-0.95) = -0.81 so the flask stands upright, belly seated in palm.
      flask.rotation.x = 0.85;
      flask.position.set(0, -0.075, -0.075);
      kohen.handHold.add(flask);
      kohen.rightArm.rotation.x = -0.95;
      g.add(kohen.root);
      // Compact beacon ring (0.62..0.78 m, peak hover 0.975 m) clears the limestone curb outer rim
      // (center z = 2.15 m, outer radius 1.00 m -> starts at z = 1.15 m, +0.175 m gap even when hovered).
      const curbZ = 2.15;
      const curbGeo = geo.lathe('shiloach-stone-curb', [
        [0.82, 0.0],
        [1.00, 0.0],
        [1.00, 0.16],
        [0.98, 0.20],
        [0.85, 0.20],
        [0.83, 0.16],
        [0.83, 0.04],
      ], 24);
      const curb = new THREE.Mesh(curbGeo, mats.stone);
      curb.position.set(0, 0, curbZ);
      g.add(curb);
      const bed = new THREE.Mesh(geo.circle(0.84, 24), mats.stone);
      bed.rotation.x = -Math.PI / 2;
      bed.position.set(0, 0.04, curbZ);
      g.add(bed);
      const pool = new THREE.Mesh(geo.circle(0.85, 24), mats.water);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0, 0.13, curbZ);
      g.add(pool);
      break;
    }
    case 'water_gate_trumpets': {
      const trumpetGeo = geo.cone(0.08, 0.65, 10);
      for (const s of [-1, 1]) {
        const k = buildCharacter(mats, geo, 'kohen');
        k.root.position.set(s * 0.85, 0, 0);
        // Face outward (-Z, north toward the player & open Azarah court).
        k.root.rotation.y = Math.PI;
        k.rightArm.rotation.set(-1.20, 0, 0.52);
        k.rightForearm.rotation.set(-1.40, 0, 0);
        k.leftArm.rotation.set(-1.52, 0, -0.28);
        k.leftForearm.rotation.set(-0.70, 0, 0);
        // Cone apex (mouthpiece) at +Y meets the Kohen's lips; wide bell flares forward and slightly up.
        const trumpet = new THREE.Mesh(trumpetGeo, mats.silver);
        trumpet.position.set(-0.045, -0.058, -0.078);
        trumpet.rotation.set(0.729, -0.175, -0.452);
        k.handHold.add(trumpet);
        g.add(k.root);
      }
      break;
    }
    case 'nisuch_sefalim': {
      const sefelGeo = geo.cyl(0.16, 0.11, 0.24, 10);
      for (const s of [-0.28, 0.28]) {
        const sefel = new THREE.Mesh(sefelGeo, mats.silver);
        sefel.position.set(s, 0.12, 0);
        g.add(sefel);
      }
      const k = buildCharacter(mats, geo, 'kohen');
      k.root.position.set(0.9, 0, 0.4);
      g.add(k.root);
      break;
    }
    case 'torch_dancer': {
      const chasid = buildCharacter(mats, geo, civ, true);
      chasid.leftArm.rotation.x = -1.8;
      chasid.rightArm.rotation.x = -1.9;
      const stickGeo = geo.cyl(0.03, 0.02, 0.5, 6);
      const flameGeo = geo.sphere(0.11, 7, 5);
      for (const h of [chasid.handHold, chasid.leftArm]) {
        const torch = new THREE.Mesh(stickGeo, mats.wood);
        const flame = new THREE.Mesh(flameGeo, mats.flameGlow);
        flame.position.y = 0.28;
        torch.add(flame);
        if (h === chasid.leftArm) torch.position.set(0, -0.58, 0.14);
        h.add(torch);
      }
      g.add(chasid.root);
      break;
    }
  }
  return g;
}

function buildBystanderMesh(mats: WorldMats, geo: GeoPool, kind: BystanderKind, era: TempleEraId, seed = 0): { root: THREE.Group; rig?: CharacterRig } {
  if (kind === 'tablet') {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(geo.box(0.95, 1.35, 0.22), mats.stone);
    plinth.position.y = 0.675;
    g.add(plinth);
    const inlay = new THREE.Mesh(geo.box(0.76, 0.72, 0.24), mats.linenWarm);
    inlay.position.y = 0.84;
    g.add(inlay);
    return { root: g };
  }
  if (kind === 'shofar_chest') {
    return { root: buildShofarChest(mats, geo) };
  }
  if (kind === 'mikveh_pool') {
    return { root: buildMikvehPool(mats, geo) };
  }
  const dress: CharacterDress =
    kind === 'woman' ? dressForWoman(era) :
      kind === 'kohen' ? 'kohen' :
        kind === 'levi' ? 'levi' :
          dressForCivilian(era);
  const rig = buildCharacter(mats, geo, dress, kind === 'artisan', seed);
  return { root: rig.root, rig };
}

// ---------------------------------------------------------------------------
// Pooled Tactile Particle System (Water, Coins, Sparks, Incense, Sound Rings)
// ---------------------------------------------------------------------------

interface LiveParticle {
  active: boolean;
  kind: TactileEffectKind;
  x: number;
  y: number;
  z: number;
  scale: number;
  color: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  age: number;
  life: number;
  isRing: boolean;
}

// ---------------------------------------------------------------------------
// Controller Implementation
// ---------------------------------------------------------------------------

/** Each locale pack holds the same replies in the same order, as `ptUi.greetReplies`. */
const GREET_REPLIES: readonly BilingualText[] = [
  { en: '“Shalom aleichem!”', he: '״שלום עליכם!״' },
  { en: '“Bruchim ha’ba’im!”', he: '״ברוכים הבאים!״' },
  { en: '“Chag Sameach!”', he: '״חג שמח!״' },
];

/** One who walks to and fro near a station while the player is there. `from` and `to` are in amos. */
export interface RoamerPlan {
  readonly index: number;
  readonly dress: CharacterDress;
  readonly from: Vec3;
  readonly to: Vec3;
  readonly pace: number;
}

export interface RoamerScene {
  readonly specId: PlaythroughId;
  readonly era: TempleEraId;
  readonly role: PlayerRole;
  readonly actorKind: StationActorKind | null;
  readonly station: Vec3;
  readonly standAt: (xAmos: number, zAmos: number) => Vec3;
  /** Whether a wall leaves no room for one whose feet are at that height. */
  readonly blocked: (xAmos: number, zAmos: number, feetAmos: number) => boolean;
}

/** Someone who only walks past does not go so far in: a Kohen stays before the place between the Ulam and the altar, and all others before Ezras Kohanim. Keilim 1:8-9. */
export const roamerLimit = (dress: CharacterDress): number => (dress === 'kohen' ? 8 : 7);
/** Amos between the points at which a way is tried, and how far the ground may lie from the straight line that he follows. */
const ROAMER_STRIDE = 0.4;
const ROAMER_GROUND = 0.55;

/**
 * Those who walk about near a station, with every one left out whose way comes to a wall, off the ground, or past the place where he may be.
 * On Yom Kippur nobody walks about: the people stand in the court, and no man may be in the House while the Kohen Gadol serves (Vayikra 16:17).
 * The same holds for every station inside the Heichal.
 */
export function planRoamers({ specId, era, role, actorKind, station: stationAnchor, standAt, blocked }: RoamerScene): RoamerPlan[] {
  const isSolitarySanctuary = actorKind === 'ketores_altar' || actorKind === 'yk_devir_stone'
    || specId === 'yom_kippur_kohen_gadol' || kedushahZoneAt(era, stationAnchor[0], stationAnchor[2]).level >= 9;
  if (isSolitarySanctuary) return [];
  const hitsAzarahObstacle = (ax: number, az: number): boolean =>
    // Mizbeach, Ulam steps & Kiyor zone, plus the Kevesh ramp corridor
    (ax >= -48 && ax <= 8 && az >= -20 && az <= 24)
    || (ax >= -15 && ax <= 5 && az >= 15 && az <= 49);
  const stationY = stationAnchor[1];
  const roamerDress: CharacterDress =
    role === 'pilgrim' ? dressForCivilian(era)
      : role === 'levi' ? 'levi'
        : 'kohen';
  /** Every step of the way: he may be there, he has room, and there is ground under him. */
  const mayWalk = (dress: CharacterDress, from: Vec3, to: Vec3): boolean => {
    const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[2] - from[2]) / ROAMER_STRIDE));
    for (let i = 0; i <= steps; i++) {
      const [x, y, z] = from.map((v, k) => THREE.MathUtils.lerp(v, to[k]!, i / steps)) as [number, number, number];
      if (kedushahZoneAt(era, x, z).level >= roamerLimit(dress)) return false;
      const ground = standAt(x, z);
      // `standAt` gives a place beside this one when there is no room here.
      if (Math.hypot(ground[0] - x, ground[2] - z) > 0.05 || Math.abs(ground[1] - y) > ROAMER_GROUND || blocked(x, z, ground[1])) return false;
    }
    return true;
  };
  const offsets: readonly [readonly [number, number], readonly [number, number], number][] = [
    [[14, 10], [-10, 14], 0.14],
    [[-16, -8], [10, -14], 0.11],
    [[18, -14], [14, 12], 0.12],
  ];
  const plans: RoamerPlan[] = [];
  for (let i = 0; i < offsets.length; i++) {
    const [d0, d1, pace] = offsets[i]!;
    const p0: readonly [number, number] = [stationAnchor[0] + d0[0], stationAnchor[2] + d0[1]];
    const p1: readonly [number, number] = [stationAnchor[0] + d1[0], stationAnchor[2] + d1[1]];
    const midX = (p0[0] + p1[0]) * 0.5;
    const midZ = (p0[1] + p1[1]) * 0.5;
    const s0 = standAt(p0[0], p0[1]);
    const s1 = standAt(p1[0], p1[1]);
    const sm = standAt(midX, midZ);
    if (Math.abs(s0[1] - stationY) > 1.1 || Math.abs(s1[1] - stationY) > 1.1 || Math.abs(sm[1] - stationY) > 1.1) continue;
    if (Math.abs(s0[1] - s1[1]) > 1.1) continue;
    if (hitsAzarahObstacle(s0[0], s0[2]) || hitsAzarahObstacle(s1[0], s1[2]) || hitsAzarahObstacle(sm[0], sm[2])) continue;
    const dress = i === 1 && role === 'pilgrim' ? 'levi' : roamerDress;
    if (!mayWalk(dress, s0, s1)) continue;
    plans.push({ index: i, dress, from: s0, to: s1, pace });
  }
  return plans;
}

export function createPlaythroughWorld(): PlaythroughWorld {
  const group = new THREE.Group();
  group.name = 'PlaythroughWorld';
  const mats = createMaterials();
  const geo = new GeoPool();

  const actorsGroup = new THREE.Group();
  const roamGroup = new THREE.Group();
  roamGroup.name = 'roamers';
  const crumbsGroup = new THREE.Group();
  const fxGroup = new THREE.Group();
  const playerGroup = new THREE.Group();
  group.add(actorsGroup, roamGroup, crumbsGroup, fxGroup, playerGroup);

  // Instanced pooled tactile particles & breadcrumbs (40 draws -> 2 active InstancedMeshes, 0 when idle!)
  const DOT_SLOTS = 20;
  const RING_SLOTS = 4;
  const CRUMB_SLOTS = 16;
  /** How far ahead the golden floor marks go, in amos. */
  const CRUMB_REACH = 100;
  const particles: LiveParticle[] = [];
  const pDotGeo = geo.sphere(0.036, 8, 6);
  const pRingGeo = geo.ring(0.35, 0.48, 22);
  const dotInst = new THREE.InstancedMesh(pDotGeo, mats.particleDot, DOT_SLOTS);
  dotInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dotInst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DOT_SLOTS * 3).fill(1), 3);
  dotInst.count = 0;
  dotInst.visible = false;
  dotInst.frustumCulled = false;

  const ringInst = new THREE.InstancedMesh(pRingGeo, mats.waveRing, RING_SLOTS);
  ringInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ringInst.count = 0;
  ringInst.visible = false;
  ringInst.frustumCulled = false;
  fxGroup.add(dotInst, ringInst);

  for (let i = 0; i < DOT_SLOTS + RING_SLOTS; i++) {
    particles.push({
      active: false, kind: 'sparkle', x: 0, y: 0, z: 0, scale: 1, color: 0xffd764,
      vx: 0, vy: 0, vz: 0, gravity: 0, age: 99, life: 1, isRing: i >= DOT_SLOTS,
    });
  }

  const crumbGeo = geo.circle(0.22, 10);
  const crumbInst = new THREE.InstancedMesh(crumbGeo, mats.crumbGold, CRUMB_SLOTS);
  crumbInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  crumbInst.count = 0;
  crumbInst.visible = false;
  crumbInst.frustumCulled = false;
  crumbsGroup.add(crumbInst);

  const rippleMesh = new THREE.Mesh(geo.ring(0.32, 0.46, 20), mats.rippleMat);
  rippleMesh.rotation.x = -Math.PI / 2;
  rippleMesh.visible = false;
  group.add(rippleMesh);
  let rippleAge = 99;

  interface LiveNode {
    readonly info: InteractableInfo;
    readonly root: THREE.Group;
    readonly rig?: CharacterRig;
    readonly animalHeads: THREE.Object3D[];
    readonly updateFlock?: (elapsed: number) => void;
    readonly hitBox: THREE.Mesh;
    readonly beacon: { group: THREE.Group; ring: THREE.Mesh; diamond: THREE.Mesh };
    greetTimer: number;
    greetReplyIdx?: number;
    callout?: { -readonly [K in keyof ScreenCallout]: ScreenCallout[K] };
    nearby?: { info: InteractableInfo; distAmos: number };
  }

  interface Roamer {
    readonly rig: CharacterRig;
    readonly p0: readonly [number, number];
    readonly p1: readonly [number, number];
    readonly y0: number;
    readonly y1: number;
    readonly lengthM: number;
    readonly walkSpeedMps: number;
    readonly walkDur: number;
    readonly pauseDur: number;
    readonly yawFwd: number;
    phase: number;
    distM: number;
    prevX: number;
    prevZ: number;
    speed: number;
    greetTimer: number;
  }

  const nodes: LiveNode[] = [];
  const pickTargets: THREE.Object3D[] = [];
  const pickHits: THREE.Intersection[] = [];
  const callouts: ScreenCallout[] = [];
  const roamers: Roamer[] = [];
  let activeStationPos: Vec3 | null = null;
  let activeLayout: StepWorldLayout | null = null;
  let hoveredId: string | null = null;

  let playerRig: CharacterRig | null = null;
  let playerDressKey = '';
  let playerPropKey = '';
  let playerBowTimer = 0;
  let playerGreetTimer = 0;
  let prevPlayerX = NaN;
  let prevPlayerY = NaN;
  let prevPlayerZ = NaN;
  let prevPlayerYaw = NaN;
  let playerGrade = 0;
  let playerBank = 0;
  let playerGaitCycles = 0;
  let followerLamb: THREE.Group | null = null;
  let followerLambUnreg: (() => void) | null = null;
  const animalMgr = createSculptedAnimalManager();
  const sceneAnimalUnregs: Array<() => void> = [];
  const registerSceneAnimal = (target: SculptedAnimalTarget): void => {
    sceneAnimalUnregs.push(animalMgr.register(target));
  };
  let lambHopBoost = 0;
  const lambWorldPos = new THREE.Vector3();
  const lambGoalScratch = new THREE.Vector3();
  const projScratch = new THREE.Vector3();
  let lambInitialized = false;

  let lastCrumbX = NaN;
  let lastCrumbZ = NaN;
  let lastCrumbBucket = -1;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const disposeActorResources = (root: THREE.Object3D): void => {
    root.traverse((o) => {
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).skeleton?.dispose();
    });
  };

  const clearActors = (): void => {
    for (const unreg of sceneAnimalUnregs) unreg();
    sceneAnimalUnregs.length = 0;
    for (const n of nodes) {
      n.beacon.ring.geometry.dispose();
      disposeActorResources(n.root);
      actorsGroup.remove(n.root);
    }
    nodes.length = pickTargets.length = callouts.length = 0;
    for (const r of roamers) {
      r.rig.skeleton?.dispose();
      roamGroup.remove(r.rig.root);
    }
    roamers.length = 0;
    activeStationPos = null;
    activeLayout = null;
    lastCrumbX = NaN;
  };

  const triggerEffect = (kind: TactileEffectKind, posAmos: Vec3): void => {
    const wx = posAmos[0] * AMAH;
    const wy = posAmos[1] * AMAH;
    const wz = posAmos[2] * AMAH;

    if (kind === 'trumpet') {
      // Expanding golden acoustic wave rings!
      let spawned = 0;
      for (const p of particles) {
        if (!p.isRing) continue;
        p.x = wx;
        p.y = wy + 1.45 + spawned * 0.15;
        p.z = wz;
        p.scale = 0.5;
        p.active = true;
        p.age = -spawned * 0.16;
        p.life = 1.05;
        spawned++;
        if (spawned >= 3) break;
      }
      return;
    }

    const colorHex = kind === 'water'
      ? 0xc6f2ff
      : kind === 'coin'
        ? 0xd7dce2
        : kind === 'incense'
          ? 0xf5eedc
          : kind === 'embers'
            ? 0xffb338
            : 0xffd764;
    const count = kind === 'incense' ? 10 : 14;
    let spawned = 0;
    for (const p of particles) {
      if (p.isRing) continue;
      const a = (spawned / count) * Math.PI * 2 + Math.random() * 0.4;
      const sp = kind === 'incense'
        ? 0.25 + Math.random() * 0.35
        : kind === 'water'
          ? 0.55 + Math.random() * 0.90
          : 0.8 + Math.random() * 1.3;
      const spread = kind === 'water' ? 0.14 + Math.random() * 0.08 : 0.25;
      p.kind = kind;
      p.color = colorHex;
      p.x = wx + Math.cos(a) * spread;
      p.y = wy + (kind === 'coin' ? 1.15 : kind === 'water' ? 0.52 + Math.random() * 0.20 : 0.95);
      p.z = wz + Math.sin(a) * spread;
      p.scale = kind === 'incense'
        ? 3.6
        : kind === 'coin'
          ? 1.05
          : kind === 'water'
            ? 0.88 + Math.random() * 0.30
            : 1.35;
      p.active = true;
      p.vx = Math.cos(a) * sp;
      p.vz = Math.sin(a) * sp;
      p.vy = kind === 'incense'
        ? 0.9 + Math.random() * 0.6
        : kind === 'coin'
          ? 2.1 + Math.random() * 0.8
          : kind === 'water'
            ? 1.15 + Math.random() * 1.10
            : 1.8 + Math.random() * 1.4;
      p.gravity = kind === 'incense' ? -0.15 : kind === 'embers' ? -0.4 : kind === 'water' ? 5.4 : 4.6;
      p.age = 0;
      p.life = kind === 'incense' ? 1.5 : kind === 'water' ? 0.78 : 0.85;
      spawned++;
      if (spawned >= count) break;
    }
  };

  const triggerPlayerGesture = (gesture: PlayerGestureKind, feetAmos: Vec3): boolean => {
    if (gesture === 'bow') {
      playerBowTimer = 1.15;
      triggerEffect('sparkle', [feetAmos[0], feetAmos[1] + 0.5, feetAmos[2]]);
      return true;
    }
    if (gesture === 'greet') {
      playerGreetTimer = 1.2;
      // Nearby NPCs & roamers wave back and reply warmly!
      let replied = 0;
      for (const n of nodes) {
        if (n.info.bystander && (n.info.bystander.kind === 'tablet' || n.info.bystander.kind === 'shofar_chest' || n.info.bystander.kind === 'mikveh_pool')) continue;
        const d = Math.hypot(n.info.posAmos[0] - feetAmos[0], n.info.posAmos[2] - feetAmos[2]);
        if (d < 28) {
          n.greetTimer = 2.8;
          n.greetReplyIdx = replied % GREET_REPLIES.length;
          replied++;
        }
      }
      for (const r of roamers) {
        const dx = r.rig.root.position.x / AMAH - feetAmos[0];
        const dz = r.rig.root.position.z / AMAH - feetAmos[2];
        if (Math.hypot(dx, dz) < 28) r.greetTimer = 2.4;
      }
      return true;
    }
    if (gesture === 'use_item') {
      playerGreetTimer = 0.85;
      if (followerLamb && followerLamb.visible) {
        lambHopBoost = 1.1;
        triggerEffect('sparkle', [lambWorldPos.x / AMAH, lambWorldPos.y / AMAH, lambWorldPos.z / AMAH]);
      } else {
        triggerEffect('sparkle', feetAmos);
      }
      return true;
    }
    return false;
  };

  const rebuildPlayer = (role: PlayerRole, era: TempleEraId, props: ReadonlySet<PlayerPropId>): void => {
    const inLavan = props.has('bigdei_lavan');
    const nextDress = dressForRole(role, era, inLavan);
    const nextPropKey = [...props].sort().join(',');
    if (nextDress === playerDressKey && nextPropKey === playerPropKey && playerRig) return;
    playerDressKey = nextDress;
    playerPropKey = nextPropKey;

    playerRig?.skeleton?.dispose();
    while (playerGroup.children.length) playerGroup.remove(playerGroup.children[0]!);
    playerRig = buildCharacter(mats, geo, nextDress, role === 'kohen_gadol');
    playerGroup.add(playerRig.root);

    if (props.has('bikkurim_basket')) {
      playerRig.shoulderHold.add(buildBikkurimBasket(mats, geo));
    }
    if (props.has('shiloach_flask')) {
      const flask = buildGoldenFlask(mats, geo);
      // Counter-rotate idle rightArm (-0.08) + rightForearm (-0.18) = -0.26 so the player holds the flask upright.
      flask.rotation.x = 0.26;
      flask.position.set(0, -0.09, -0.03);
      playerRig.handHold.add(flask);
    } else if (props.has('ketores_bazach')) {
      const bazach = new THREE.Mesh(geo.cyl(0.095, 0.06, 0.09, 12), mats.gold);
      bazach.position.set(0, -0.03, 0.02);
      bazach.rotation.x = 0.26;
      playerRig.handHold.add(bazach);
    } else if (props.has('machtah')) {
      playerRig.handHold.add(buildSilverMachtah(mats, geo));
    } else if (props.has('seal')) {
      playerRig.handHold.add(new THREE.Mesh(geo.cyl(0.06, 0.06, 0.03, 8), mats.mantleOchre));
    }

    if (props.has('lamb')) {
      if (!followerLamb) {
        followerLamb = buildSheep(mats, geo, 'valid_lamb');
        followerLambUnreg = animalMgr.register({
          root: followerLamb,
          asset: 'korban_lamb_sculpt',
          scale: 0.90,
        });
        group.add(followerLamb);
        lambInitialized = false;
      }
      followerLamb.visible = true;
    } else if (followerLamb) {
      followerLamb.visible = false;
    }
  };

  const eraGround = new WalkGround();
  const southTreads = Array.from({ length: 20 }, (_, idx) => ((idx + 1) % 2 ? 0.68 : 1.14) / AMAH);
  const southStepFootD = 2.0 + southTreads.reduce((sum, tread) => sum + tread, 0);
  const southYaw = HERODIAN_WALLS_AMOS.southYaw;
  const southCos = Math.cos(southYaw);
  const southSin = Math.sin(southYaw);
  const doubleGateHalfW = (62 / AMAH) / 2;
  const doubleGateLandingY = (terrainHeightAt(HERODIAN_WORLD_METERS.doubleGate[0], HERODIAN_WORLD_METERS.doubleGate[1] + 12) + 1.1 + 6.5) / AMAH;
  const sampleDoubleGateFootLocalY = (u: number): number =>
    terrainHeightAt(
      (HERODIAN_AMOS.doubleGate[0] + u * southCos + southStepFootD * southSin) * AMAH,
      (HERODIAN_AMOS.doubleGate[1] - u * southSin + southStepFootD * southCos) * AMAH,
    ) / AMAH - doubleGateLandingY;
  const doubleGateFootLocalY = Math.max(
    sampleDoubleGateFootLocalY(-doubleGateHalfW),
    sampleDoubleGateFootLocalY(0),
    sampleDoubleGateFootLocalY(doubleGateHalfW),
  ) + 0.18;
  /** Exact visual flat tread top Y on Herod's Double Gate Southern Steps so figures never sink behind risers. */
  const southernStepsSurfaceY = (xAmos: number, zAmos: number): number | null => {
    const dx = xAmos - HERODIAN_AMOS.doubleGate[0];
    const dz = zAmos - HERODIAN_AMOS.doubleGate[1];
    const u = dx * southCos - dz * southSin;
    const d = dx * southSin + dz * southCos;
    if (Math.abs(u) > doubleGateHalfW || d < 0.1 || d > southStepFootD) return null;
    if (d <= 2.0) return doubleGateLandingY + 0.02;
    let cursor = 2.0;
    for (let i = 1; i <= southTreads.length; i++) {
      const tread = southTreads[i - 1]!;
      if (d <= cursor + tread) {
        return doubleGateLandingY + (i / southTreads.length) * doubleGateFootLocalY + 0.02;
      }
      cursor += tread;
    }
    return null;
  };
  const sync = (state: PlaythroughWorldState, rawStandAt: (xAmos: number, zAmos: number) => Vec3): void => {
    clearActors();
    // Guard against cold-start async era loading (bayis_shlishi -> bayis_sheni) where the caller's
    // WalkGround still holds the previous era's Southern Steps slope heights until templeEras finishes loading.
    eraGround.setEra(state.era);
    eraGround.setExistingPlatform(true);
    const standAt = (xAmos: number, zAmos: number): Vec3 => {
      const caller = rawStandAt(xAmos, zAmos);
      if (state.era === 'bayis_shlishi') return caller;
      const expected = eraGround.stand(xAmos, zAmos);
      const base = expected && Math.abs(caller[1] - expected[1]) > 0.5 ? expected : caller;
      if (state.era === 'bayis_sheni') {
        const stepTop = southernStepsSurfaceY(base[0], base[2]);
        if (stepTop !== null) return [base[0], stepTop, base[2]];
      }
      return base;
    };
    const role = playerRoleForStep(state.specId, state.stepIdx);
    rebuildPlayer(role, state.era, state.props);

    let stationAnchor: readonly [number, number, number] | null = null;
    let activeActorKind: StationActorKind | null = null;
    if (!state.completed) {
      const layout = resolveStepLayout(state.specId, state.stepIdx, state.era);
      const interact = STEP_INTERACTIONS[state.specId][state.stepIdx]!;
      activeActorKind = interact.actorKind;
      const posAmos = standAt(layout.stationAmos[0], layout.stationAmos[1]);
      activeStationPos = posAmos;
      activeLayout = layout;
      stationAnchor = posAmos;

      const root = new THREE.Group();
      root.position.set(posAmos[0] * AMAH, posAmos[1] * AMAH, posAmos[2] * AMAH);

      const hasTempleSeq = state.era === 'bayis_sheni' || state.era === 'bayis_sheni_ezra' || state.era === 'bayis_shlishi';
      const atTheTable = interact.actorKind === 'lechem_kohanim' && state.stepIdx === 1;
      const suppressSeqProp = atTheTable ||
        (state.specId === 'yom_kippur_kohen_gadol' && (
          (state.stepIdx === 1 && interact.actorKind === 'yk_segan_goats')
          || (state.stepIdx === 2 && interact.actorKind === 'yk_devir_stone')
          || (hasTempleSeq && state.stepIdx === 3 && interact.actorKind === 'yk_crimson_wool')
        ))
        || (state.specId === 'kohen_morning_payis' && interact.actorKind === 'ketores_altar');
      const actor = buildStationActor(mats, geo, interact.actorKind, state.era, state.props, suppressSeqProp, registerSceneAnimal);
      actor.rotation.y = layout.actorYaw ?? 0;
      root.add(actor);
      if (atTheTable) root.add(buildLechemChange(mats, geo, state.era, posAmos));
      const singers = state.specId === 'levi_duchan_watch' && state.stepIdx >= 2 ? DUCHAN_SINGERS[state.era] : undefined;
      if (singers) root.add(buildDuchanChoir(mats, geo, singers.map(([x, z]) => standAt(x, z)), posAmos, state.era));

      const animalHeads: THREE.Object3D[] = [];
      actor.traverse((obj) => { if (obj.name === 'animalHead') animalHeads.push(obj); });

      const ringRadii: readonly [number, number] | undefined =
        interact.actorKind === 'shiloach_spring' ? [0.62, 0.78]
          : interact.actorKind === 'gate_watch_kohen' ? [0.36, 0.46]
            : interact.actorKind === 'gate_watch_officer' ? [0.36, 0.46]
              : interact.actorKind === 'kiyor_basin' ? [0.56, 0.70]
                : interact.actorKind === 'yk_lavan_screen' ? [0.72, 0.90]
                  : undefined;
      const beacon = buildBeaconMarker(mats, geo, true, posAmos, standAt, 0, ringRadii);
      root.add(beacon.group);

      const hitBox = new THREE.Mesh(geo.cyl(interact.actorKind === 'shepherd_pen' ? 2.4 : 1.35, interact.actorKind === 'shepherd_pen' ? 2.4 : 1.35, 2.7, 8), mats.invisibleHit);
      hitBox.position.y = 1.35;
      hitBox.userData.interactId = 'station';
      root.add(hitBox);

      actorsGroup.add(root);
      pickTargets.push(hitBox);
      nodes.push({
        info: {
          id: 'station',
          kind: 'station',
          name: interact.actorName,
          verb: interact.actionVerb,
          posAmos,
          interactRadius: layout.interactRadius,
        },
        root,
        animalHeads,
        updateFlock: actor.userData.updateFlock as ((elapsed: number) => void) | undefined,
        hitBox,
        beacon,
        greetTimer: 0,
      });
    }

    for (const [bIdx, b] of getJourneyBystanders(state.specId, state.era).entries()) {
      const posAmos = standAt(b.posAmos[0], b.posAmos[1]);
      const root = new THREE.Group();
      root.position.set(posAmos[0] * AMAH, posAmos[1] * AMAH, posAmos[2] * AMAH);
      if (b.facingYaw !== undefined) root.rotation.y = b.facingYaw;

      const built = buildBystanderMesh(mats, geo, b.kind, state.era, bIdx);
      root.add(built.root);

      const beacon = buildBeaconMarker(mats, geo, false, posAmos, standAt, b.facingYaw ?? 0);
      root.add(beacon.group);

      const hitBox = new THREE.Mesh(geo.cyl(1.15, 1.15, 2.4, 8), mats.invisibleHit);
      hitBox.position.y = 1.2;
      hitBox.userData.interactId = b.id;
      root.add(hitBox);

      actorsGroup.add(root);
      pickTargets.push(hitBox);
      nodes.push({
        info: {
          id: b.id,
          kind: 'bystander',
          name: b.name,
          verb: bystanderVerb(b),
          posAmos,
          interactRadius: 8.5,
          bystander: b,
        },
        root,
        rig: built.rig,
        animalHeads: [],
        hitBox,
        beacon,
        greetTimer: 0,
      });
    }

    if (stationAnchor) {
      const plans = planRoamers({
        specId: state.specId, era: state.era, role, actorKind: activeActorKind, station: stationAnchor, standAt,
        blocked: (x, z, y) => eraGround.blocked(x, z, y),
      });
      for (const { index: i, dress, from: s0, to: s1, pace: spd } of plans) {
        const rig = buildCharacter(mats, geo, dress, i === 2);
        rig.root.name = `roamer ${dress}`;
        rig.root.position.set(s0[0] * AMAH, s0[1] * AMAH, s0[2] * AMAH);
        roamGroup.add(rig.root);
        const lengthM = Math.max(0.5, Math.hypot(s1[0] - s0[0], s1[2] - s0[2]) * AMAH);
        const walkSpeedMps = THREE.MathUtils.clamp(spd * 6.5, 0.72, 1.05);
        const walkDur = lengthM / walkSpeedMps + 0.7;
        const pauseDur = 1.4;
        const yawFwd = Math.atan2(s1[0] - s0[0], s1[2] - s0[2]);
        roamers.push({
          rig,
          p0: [s0[0], s0[2]],
          p1: [s1[0], s1[2]],
          y0: s0[1] * AMAH,
          y1: s1[1] * AMAH,
          lengthM,
          walkSpeedMps,
          walkDur,
          pauseDur,
          yawFwd,
          phase: i * 2.7,
          distM: 0,
          prevX: NaN,
          prevZ: NaN,
          speed: spd,
          greetTimer: 0,
        });
      }
    }
  };

  const update = (
    elapsed: number,
    dt: number,
    walker: WalkerState,
    standAt: (xAmos: number, zAmos: number) => Vec3,
  ): void => {
    const safeDt = Math.max(dt, 0);
    SHARED_HUMAN_TIME.value = elapsed;
    const px = walker.feetAmos[0] * AMAH;
    const py = walker.feetAmos[1] * AMAH;
    const pz = walker.feetAmos[2] * AMAH;

    if (playerBowTimer > 0) playerBowTimer = Math.max(0, playerBowTimer - safeDt);
    if (playerGreetTimer > 0) playerGreetTimer = Math.max(0, playerGreetTimer - safeDt);
    if (lambHopBoost > 0) lambHopBoost = Math.max(0, lambHopBoost - safeDt);

    playerGroup.visible = walker.walking && walker.perspective === 'overhead'
      && (walker.overheadDistance === undefined || walker.overheadDistance >= 0.75);
    if (playerRig) {
      playerGroup.position.set(px, py, pz);
      playerGroup.rotation.y = walker.yaw + Math.PI;
      const sprint = THREE.MathUtils.clamp((walker.speed - 2.6) / 3.8, 0, 1);
      if (Number.isNaN(prevPlayerX) || Math.hypot(px - prevPlayerX, pz - prevPlayerZ) > 5) {
        prevPlayerX = px;
        prevPlayerY = py;
        prevPlayerZ = pz;
        prevPlayerYaw = walker.yaw;
        playerGrade = 0;
        playerBank = 0;
      } else if (safeDt > 1e-4) {
        const stepH = Math.hypot(px - prevPlayerX, pz - prevPlayerZ);
        const pairLen = THREE.MathUtils.lerp(1.12, 1.733, sprint);
        playerGaitCycles += stepH / pairLen;
        const rawGrade = stepH > 0.01 ? THREE.MathUtils.clamp((py - prevPlayerY) / stepH, -0.4, 0.4) : 0;
        const dYaw = THREE.MathUtils.euclideanModulo(walker.yaw - prevPlayerYaw + Math.PI, Math.PI * 2) - Math.PI;
        const yawRate = dYaw / safeDt;
        const rawBank = THREE.MathUtils.clamp(-yawRate * 0.06 * Math.min(1, walker.speed / 3.0), -0.12, 0.12);
        const damp = 1 - Math.exp(-8.0 * safeDt);
        playerGrade += (rawGrade - playerGrade) * damp;
        playerBank += (rawBank - playerBank) * damp;
        prevPlayerX = px;
        prevPlayerY = py;
        prevPlayerZ = pz;
        prevPlayerYaw = walker.yaw;
      }
      const bowAmt = playerBowTimer > 0 ? Math.sin((playerBowTimer / 1.15) * Math.PI) : 0;
      const greetAmt = playerGreetTimer > 0 ? Math.sin((playerGreetTimer / 1.2) * Math.PI) : 0;
      animateCharacterWalk(playerRig, playerGaitCycles * Math.PI * 2, walker.speed, elapsed, bowAmt, greetAmt, playerGrade, playerBank, sprint);
      updateDetailedHumanMicroLife(playerRig, elapsed, 0.7);
    }

    if (followerLamb && followerLamb.visible) {
      const rightX = Math.cos(walker.yaw);
      const rightZ = -Math.sin(walker.yaw);
      const backX = Math.sin(walker.yaw);
      const backZ = Math.cos(walker.yaw);
      const goalX = px + rightX * 0.95 + backX * 0.75;
      const goalZ = pz + rightZ * 0.95 + backZ * 0.75;
      lambGoalScratch.set(goalX, py, goalZ);
      if (!lambInitialized || lambWorldPos.distanceToSquared(lambGoalScratch) > 400) {
        lambWorldPos.copy(lambGoalScratch);
        lambInitialized = true;
      } else {
        const k = safeDt > 0 ? 1 - Math.exp(-5.2 * safeDt) : 0;
        lambWorldPos.x = THREE.MathUtils.lerp(lambWorldPos.x, goalX, k);
        lambWorldPos.z = THREE.MathUtils.lerp(lambWorldPos.z, goalZ, k);
        lambWorldPos.y = THREE.MathUtils.lerp(lambWorldPos.y, py, k);
      }
      const hop = (walker.speed > 0.25 ? Math.abs(Math.sin(walker.stridePhase * 1.4)) * 0.08 : 0)
        + (lambHopBoost > 0 ? Math.abs(Math.sin(lambHopBoost * 9)) * 0.22 : 0);
      followerLamb.position.set(lambWorldPos.x, lambWorldPos.y + hop, lambWorldPos.z);
      followerLamb.rotation.y = walker.yaw + Math.PI;
    }

    for (let idx = 0; idx < nodes.length; idx++) {
      const n = nodes[idx]!;
      if (n.greetTimer > 0) n.greetTimer = Math.max(0, n.greetTimer - safeDt);
      const isHover = hoveredId === n.info.id;
      const pulse = 1 + Math.sin(elapsed * 3.2) * 0.09 + (isHover ? 0.16 : 0);
      n.beacon.ring.scale.set(pulse, 1, pulse);
      n.beacon.diamond.rotation.y = elapsed * 1.6;
      n.beacon.diamond.position.y = (n.info.kind === 'station' ? 2.38 : 2.3) + Math.sin(elapsed * 2.8) * 0.12;

      const isObject = n.info.bystander && (
        n.info.bystander.kind === 'tablet' ||
        n.info.bystander.kind === 'shofar_chest' ||
        n.info.bystander.kind === 'mikveh_pool'
      );
      const dx = px - n.root.position.x;
      const dz = pz - n.root.position.z;
      const d2 = dx * dx + dz * dz;
      if (!isObject && d2 < 225 && d2 > 0.25 && n.info.kind !== 'station') {
        const targetYaw = Math.atan2(dx, dz);
        const diff = THREE.MathUtils.euclideanModulo(targetYaw - n.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
        if (safeDt > 0) n.root.rotation.y += diff * (1 - Math.exp(-4.0 * safeDt));
      }
      if (n.rig) {
        const nearWave = d2 < 36 ? 0.35 : 0;
        const gAmt = n.greetTimer > 0 ? Math.min(1, n.greetTimer) : nearWave;
        animateCharacterWalk(n.rig, 0, 0, elapsed + idx, 0, gAmt);
      }
      // Subtle living grazing / nodding animation on sheep, goats & ox!
      n.updateFlock?.(elapsed);
      for (let h = 0; h < n.animalHeads.length; h++) {
        const headObj = n.animalHeads[h]!;
        headObj.rotation.x = Math.max(0, Math.sin(elapsed * 0.9 + h * 1.7)) * 0.42;
        headObj.rotation.y = Math.sin(elapsed * 0.65 + h * 2.3) * 0.18;
      }
    }

    // Gently strolling ambient Temple pilgrims / Kohanim (4-phase eased walk + pause & smooth turn-in-place)
    for (let i = 0; i < roamers.length; i++) {
      const r = roamers[i]!;
      if (r.greetTimer > 0) r.greetTimer = Math.max(0, r.greetTimer - safeDt);
      r.phase += safeDt;
      const halfPeriod = r.walkDur + r.pauseDur;
      const cycleT = THREE.MathUtils.euclideanModulo(r.phase, halfPeriod * 2);
      const soft = Math.min(0.7, r.walkDur * 0.25);
      const vMax = r.walkDur > soft ? r.lengthM / (r.walkDur - soft) : r.walkSpeedMps;
      let u = 0;
      let yaw = r.yawFwd;
      let speedMps = 0;
      let turning = 0;
      if (cycleT < r.walkDur) {
        const t = cycleT;
        if (t < soft) { u = (0.5 * vMax * t * t) / (soft * r.lengthM); speedMps = vMax * (t / soft); }
        else if (t > r.walkDur - soft) { const rem = r.walkDur - t; u = 1 - (0.5 * vMax * rem * rem) / (soft * r.lengthM); speedMps = vMax * (rem / soft); }
        else { u = (vMax * (t - soft * 0.5)) / r.lengthM; speedMps = vMax; }
        yaw = r.yawFwd;
      } else if (cycleT < halfPeriod) {
        const p = THREE.MathUtils.clamp((cycleT - r.walkDur) / r.pauseDur, 0, 1);
        const turnK = THREE.MathUtils.smoothstep(p, 0.15, 0.85);
        u = 1;
        yaw = r.yawFwd + Math.PI * turnK;
        turning = Math.sin(turnK * Math.PI);
      } else if (cycleT < halfPeriod + r.walkDur) {
        const t = cycleT - halfPeriod;
        let back = 0;
        if (t < soft) { back = (0.5 * vMax * t * t) / (soft * r.lengthM); speedMps = vMax * (t / soft); }
        else if (t > r.walkDur - soft) { const rem = r.walkDur - t; back = 1 - (0.5 * vMax * rem * rem) / (soft * r.lengthM); speedMps = vMax * (rem / soft); }
        else { back = (vMax * (t - soft * 0.5)) / r.lengthM; speedMps = vMax; }
        u = 1 - back;
        yaw = r.yawFwd + Math.PI;
      } else {
        const p = THREE.MathUtils.clamp((cycleT - halfPeriod - r.walkDur) / r.pauseDur, 0, 1);
        const turnK = THREE.MathUtils.smoothstep(p, 0.15, 0.85);
        u = 0;
        yaw = r.yawFwd + Math.PI + Math.PI * turnK;
        turning = Math.sin(turnK * Math.PI);
      }
      const rx = THREE.MathUtils.lerp(r.p0[0], r.p1[0], u) * AMAH;
      const rz = THREE.MathUtils.lerp(r.p0[1], r.p1[1], u) * AMAH;
      const stepDist = Number.isNaN(r.prevX) ? 0 : Math.hypot(rx - r.prevX, rz - r.prevZ);
      if (stepDist < 4.0) r.distM += stepDist;
      r.prevX = rx;
      r.prevZ = rz;
      const groundY = THREE.MathUtils.lerp(r.y0, r.y1, u);
      const isWalkingPhase = cycleT < r.walkDur || (cycleT >= halfPeriod && cycleT < halfPeriod + r.walkDur);
      const grade = isWalkingPhase ? ((r.y1 - r.y0) / r.lengthM) * (cycleT < r.walkDur ? 1 : -1) : 0;
      r.rig.root.position.set(rx, groundY, rz);
      r.rig.root.rotation.y = yaw;
      const stridePhase = (r.distM / 1.12) * Math.PI * 2 + (turning > 0.05 ? Math.sin(r.phase * 6) * 0.15 * turning : 0);
      const effSpeed = Math.max(speedMps, turning * 0.35);
      animateCharacterWalk(r.rig, stridePhase, effSpeed, elapsed, 0, r.greetTimer > 0 ? 0.85 : 0, grade);
    }

    // Update instanced tactile particles (zero allocations, 0 draws when idle!)
    let dotCount = 0;
    let ringCount = 0;
    const stepDt = Math.min(safeDt, 0.1);
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]!;
      if (!p.active) continue;
      p.age += stepDt;
      if (p.age < 0) continue;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      const frac = p.age / p.life;
      if (p.isRing) {
        p.scale = 0.5 + frac * 6.5;
        mats.waveRing.opacity = (1 - frac) * 0.65;
        _flockMat.compose(
          _flockPos.set(p.x, p.y, p.z),
          _flockQuat.setFromEuler(_flockEuler.set(-Math.PI / 2, 0, 0)),
          _flockScale.set(p.scale, p.scale, 1),
        );
        ringInst.setMatrixAt(ringCount++, _flockMat);
      } else {
        p.vy -= p.gravity * stepDt;
        p.x += p.vx * stepDt;
        p.y += p.vy * stepDt;
        p.z += p.vz * stepDt;
        const taper = Math.pow(Math.max(0, 1 - frac), 1.1);
        if (p.kind === 'water') {
          const speed = Math.hypot(p.vx, p.vy, p.vz);
          if (speed > 0.05) {
            _particleVel.set(p.vx / speed, p.vy / speed, p.vz / speed);
            _flockQuat.setFromUnitVectors(_particleUp, _particleVel);
          } else {
            _flockQuat.identity();
          }
          const s = p.scale * taper;
          const stretch = 1.25 + Math.min(0.95, speed * 0.32);
          _flockScale.set(s * 0.34, s * stretch, s * 0.34);
        } else {
          const s = p.scale * (0.35 + 0.65 * taper);
          _flockQuat.identity();
          _flockScale.set(s, s, s);
        }
        _flockMat.compose(
          _flockPos.set(p.x, p.y, p.z),
          _flockQuat,
          _flockScale,
        );
        dotInst.setMatrixAt(dotCount, _flockMat);
        _flockColor.setHex(p.color);
        dotInst.setColorAt(dotCount, _flockColor);
        dotCount++;
      }
    }
    dotInst.count = dotCount;
    dotInst.visible = dotCount > 0;
    if (dotCount > 0) {
      dotInst.instanceMatrix.needsUpdate = true;
      if (dotInst.instanceColor) dotInst.instanceColor.needsUpdate = true;
    }
    ringInst.count = ringCount;
    ringInst.visible = ringCount > 0;
    if (ringCount > 0) ringInst.instanceMatrix.needsUpdate = true;

    // Cached instanced golden floor breadcrumbs (16 draws -> 1 InstancedMesh)
    if (activeLayout && walker.walking) {
      const bucket = Math.floor(elapsed * 4);
      const moved = Number.isNaN(lastCrumbX) || Math.hypot(walker.feetAmos[0] - lastCrumbX, walker.feetAmos[2] - lastCrumbZ) > 0.4;
      if (moved || bucket !== lastCrumbBucket) {
        lastCrumbX = walker.feetAmos[0];
        lastCrumbZ = walker.feetAmos[2];
        lastCrumbBucket = bucket;
        // They lie along the route through the gates, as far as the next hundred amos of it.
        const route = [[walker.feetAmos[0], walker.feetAmos[2]] as const, ...routeToStation(activeLayout, walker.feetAmos[0], walker.feetAmos[2])];
        let whole = 0;
        for (let i = 1; i < route.length; i++) whole += Math.hypot(route[i]![0] - route[i - 1]![0], route[i]![1] - route[i - 1]![1]);
        const distA = Math.min(CRUMB_REACH, whole);
        const count = distA < 7 ? 0 : Math.min(CRUMB_SLOTS, Math.floor(distA / 6));
        const shift = (elapsed * 0.45) % 1;
        let visibleCrumbs = 0;
        _flockQuat.setFromEuler(_flockEuler.set(-Math.PI / 2, 0, 0));
        _flockScale.set(1, 1, 1);
        for (let i = 0; i < count; i++) {
          const frac = (i + 0.65 + shift) / (count + 0.5);
          if (frac >= 0.94 || frac <= 0.06) continue;
          let leg = 1;
          let along = frac * distA;
          let length = Math.hypot(route[1]![0] - route[0]![0], route[1]![1] - route[0]![1]);
          while (along > length && leg < route.length - 1) {
            along -= length;
            leg++;
            length = Math.hypot(route[leg]![0] - route[leg - 1]![0], route[leg]![1] - route[leg - 1]![1]);
          }
          const part = length > 0 ? along / length : 0;
          const cx = route[leg - 1]![0] + (route[leg]![0] - route[leg - 1]![0]) * part;
          const cz = route[leg - 1]![1] + (route[leg]![1] - route[leg - 1]![1]) * part;
          const groundPt = standAt(cx, cz);
          _flockMat.compose(_flockPos.set(cx * AMAH, groundPt[1] * AMAH + 0.07, cz * AMAH), _flockQuat, _flockScale);
          crumbInst.setMatrixAt(visibleCrumbs++, _flockMat);
        }
        crumbInst.count = visibleCrumbs;
        crumbInst.visible = visibleCrumbs > 0;
        if (visibleCrumbs > 0) crumbInst.instanceMatrix.needsUpdate = true;
      }
    } else if (!Number.isNaN(lastCrumbX)) {
      lastCrumbX = NaN;
      crumbInst.count = 0;
      crumbInst.visible = false;
    }

    if (rippleAge < 0.75) {
      rippleAge += Math.min(safeDt, 0.1);
      const u = rippleAge / 0.75;
      const s = 0.6 + u * 2.2;
      rippleMesh.scale.set(s, s, 1);
      mats.rippleMat.opacity = (1 - u) * 0.8;
      rippleMesh.visible = u < 1;
    } else {
      rippleMesh.visible = false;
    }
  };

  const getVisibleCallouts = (camera: THREE.Camera, width: number, height: number, feetAmos: Vec3): ScreenCallout[] => {
    callouts.length = 0;
    for (const n of nodes) {
      const replyIdx = n.greetTimer > 0 ? n.greetReplyIdx : undefined;
      const text = replyIdx !== undefined
        ? GREET_REPLIES[replyIdx]!
        : n.info.bystander?.ambientCallout ?? null;
      if (!text) continue;
      const dist = Math.hypot(n.info.posAmos[0] - feetAmos[0], n.info.posAmos[2] - feetAmos[2]);
      const maxD = n.greetTimer > 0 ? 28 : 19;
      if (dist > maxD) continue;
      projScratch.set(n.root.position.x, n.root.position.y + 2.18, n.root.position.z);
      projScratch.project(camera);
      if (projScratch.z < -1 || projScratch.z > 1) continue;
      const sx = (projScratch.x * 0.5 + 0.5) * width;
      const sy = (-projScratch.y * 0.5 + 0.5) * height;
      if (sx < 60 || sx > width - 60 || sy < 90 || sy > height - 90) continue;
      const callout = n.callout ??= { id: n.info.id, x: sx, y: sy, text, speaker: n.info.name, opacity: 1, bystander: n.info.bystander };
      callout.x = sx;
      callout.y = sy;
      callout.text = text;
      callout.greetReplyIdx = replyIdx;
      callout.opacity = Math.min(1, Math.max(0.25, 1 - (dist / maxD) * 0.65));
      callouts.push(callout);
      if (callouts.length >= 2) break;
    }
    return callouts;
  };

  const pickWithRay = (): InteractableInfo | null => {
    pickHits.length = 0;
    raycaster.intersectObjects(pickTargets, false, pickHits);
    if (!pickHits.length) return null;
    const hitId = pickHits[0]!.object.userData.interactId as string | undefined;
    return nodes.find((n) => n.info.id === hitId)?.info ?? null;
  };

  const pickInteractable = (ndcX: number, ndcY: number, camera: THREE.Camera): InteractableInfo | null => {
    if (!nodes.length) return null;
    ndc.set(ndcX, ndcY);
    raycaster.setFromCamera(ndc, camera);
    return pickWithRay();
  };

  const pickInteractableRay = (origin: THREE.Vector3, direction: THREE.Vector3): InteractableInfo | null => {
    if (!nodes.length) return null;
    raycaster.set(origin, direction);
    return pickWithRay();
  };

  const nearestInteractable = (feetAmos: Vec3): { info: InteractableInfo; distAmos: number } | null => {
    let best: { info: InteractableInfo; distAmos: number } | null = null;
    for (const n of nodes) {
      const d = Math.hypot(n.info.posAmos[0] - feetAmos[0], n.info.posAmos[2] - feetAmos[2]);
      if (d <= n.info.interactRadius && (!best || d < best.distAmos)) {
        best = n.nearby ??= { info: n.info, distAmos: d };
        best.distAmos = d;
      }
    }
    return best;
  };

  const triggerWalkRipple = (posAmos: Vec3): void => {
    rippleMesh.position.set(posAmos[0] * AMAH, posAmos[1] * AMAH + 0.07, posAmos[2] * AMAH);
    rippleAge = 0;
    rippleMesh.visible = true;
  };

  const clear = (): void => {
    clearActors();
    playerGroup.visible = false;
    if (followerLamb) followerLamb.visible = false;
    crumbInst.count = 0;
    crumbInst.visible = false;
    dotInst.count = 0;
    dotInst.visible = false;
    ringInst.count = 0;
    ringInst.visible = false;
    for (const p of particles) p.active = false;
    rippleMesh.visible = false;
  };

  return {
    group,
    sync,
    update,
    pickInteractable,
    pickInteractableRay,
    nearestInteractable,
    getActiveStationPos: () => activeStationPos,
    triggerWalkRipple,
    triggerEffect,
    triggerPlayerGesture,
    getVisibleCallouts,
    setHovered(id) { hoveredId = id; },
    setQuality(quality) {
      animalMgr.setQuality(quality);
    },
    clear,
    dispose() {
      clear();
      followerLambUnreg?.();
      followerLambUnreg = null;
      animalMgr.dispose();
      playerRig?.skeleton?.dispose();
      dotInst.dispose();
      ringInst.dispose();
      crumbInst.dispose();
      group.removeFromParent();
      group.clear();
      geo.dispose();
      mats.humanBank.dispose();
      mats.incensePlumeTex?.dispose();
      mats.dropletTex?.dispose();
      for (const m of mats.all) m.dispose();
    },
  };
}
