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
import { AMAH, type Vec3 } from '../data/dimensions';
import type { BilingualText } from '../data/playthroughs';
import { buildDetailedHuman, getSharedHumanAssetBank, type DetailedDress, type HumanAssetBank } from './humanFigures';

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
  | 'tend_menorah';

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
  walkPath?: { from: Vec3; to: Vec3; dur: number };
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
  bronze: THREE.MeshStandardMaterial;
  silver: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woolRibbon: THREE.MeshStandardMaterial; // dynamically transitions crimson -> snow white!
  cloudGlow: THREE.MeshBasicMaterial;
  fireCore: THREE.MeshBasicMaterial;
  fireOuter: THREE.MeshBasicMaterial;
  waterSpark: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  all: THREE.Material[];
}

function createStageMats(): StageMats {
  const all: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => { all.push(m); return m; };
  const std = (color: number, roughness = 0.82, metalness = 0.04, vertexColors = false) => {
    const m = track(new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors }));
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
    bronze: std(0x9f713a, 0.34, 0.76),
    silver: std(0xd8dde4, 0.22, 0.86),
    wood: std(0x6e4729, 0.86),
    woolRibbon,
    cloudGlow: track(new THREE.MeshBasicMaterial({ color: 0xfff8e2, transparent: true, opacity: 0.34, depthWrite: false })),
    fireCore: track(new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.88, depthWrite: false })),
    fireOuter: track(new THREE.MeshBasicMaterial({ color: 0xff7c1f, transparent: true, opacity: 0.56, depthWrite: false })),
    waterSpark: track(new THREE.MeshBasicMaterial({ color: 0x8beeff, transparent: true, opacity: 0.85, depthWrite: false })),
    contactShadow: track(new THREE.MeshBasicMaterial({ color: 0x0a0806, transparent: true, opacity: 0.32, depthWrite: false })),
    all,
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
  kohen_white: { dress: 'kohen', elder: false },
  levi_choir: { dress: 'levi', elder: false },
  king_shlomo: { dress: 'king_shlomo', elder: false, beardShade: 'dark' },
  king_agrippas: { dress: 'king_agrippas', elder: false, beardShade: 'brown' },
  tanna_sage: { dress: 'tanna_sage', elder: true, beardShade: 'grey' },
  pilgrim_biblical: { dress: 'civilian_rishon', elder: false, beardShade: 'brown' },
  pilgrim_herodian: { dress: 'civilian_sheni', elder: false },
  modern_frum: { dress: 'civilian_shlishi_frum', elder: false },
};

function buildStoryActor(humanBank: HumanAssetBank, role: ActorRole, action: ActorAction, phase = 0): StoryActorRig {
  const cfg = ROLE_TO_DRESS[role];
  const rig = buildDetailedHuman(humanBank, cfg.dress, {
    elder: cfg.elder,
    beardShade: cfg.beardShade,
    seated: action === 'seated_watch',
  });
  return { ...rig, action, phase, baseYaw: 0 };
}

function buildStoryAron(mats: StageMats, geo: GeoPool): THREE.Group {
  const merged = geo.get('merged:story-aron', () => {
    const parts: THREE.BufferGeometry[] = [
      coloredPart(geo.box(0.85, 0.72, 1.35), null, [0, 1.15, 0]),
    ];
    for (const s of [-1, 1]) {
      parts.push(
        coloredPart(geo.cyl(0.08, 0.11, 0.34, 8), null, [0, 1.66, s * 0.38]),
        coloredPart(geo.box(0.28, 0.05, 0.54), null, [0, 1.88, s * 0.22], [s * 0.38, 0, 0]),
      );
    }
    for (const sx of [-0.46, 0.46]) {
      parts.push(coloredPart(geo.cyl(0.032, 0.032, 3.8, 8), null, [sx, 1.12, 0], [Math.PI / 2, 0, 0]));
    }
    return mergeAndDispose(parts);
  });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merged, mats.gold));
  return g;
}

function buildBikkurimBasketProp(mats: StageMats, geo: GeoPool, isGold: boolean): THREE.Group {
  const g = new THREE.Group();
  if (isGold) {
    const goldGeo = geo.get('merged:bikkurim-gold-shell', () => mergeAndDispose([
      coloredPart(geo.cyl(0.24, 0.16, 0.24, 12), null, [0, 0.12, 0]),
      coloredPart(geo.sphere(0.06, 7, 5), null, [-0.07, 0.27, -0.05]),
    ]));
    const fruitGeo = geo.get('merged:bikkurim-gold-fruit', () => {
      const sp = geo.sphere(0.06, 7, 5);
      return mergeAndDispose([
        coloredPart(sp, 0x9a262a, [-0.08, 0.27, 0.06]),
        coloredPart(sp, 0x5b2050, [0.09, 0.28, 0.05]),
        coloredPart(sp, 0x506e3a, [0, 0.30, -0.06]),
        coloredPart(sp, 0x9a262a, [0.07, 0.28, -0.05]),
      ]);
    });
    g.add(new THREE.Mesh(goldGeo, mats.gold), new THREE.Mesh(fruitGeo, mats.propVertexColor));
  } else {
    const wickerGeo = geo.get('merged:bikkurim-wicker', () => {
      const sp = geo.sphere(0.06, 7, 5);
      return mergeAndDispose([
        coloredPart(geo.cyl(0.24, 0.16, 0.24, 12), 0xc29348, [0, 0.12, 0]),
        coloredPart(sp, 0x9a262a, [-0.08, 0.27, 0.06]),
        coloredPart(sp, 0x5b2050, [0.09, 0.28, 0.05]),
        coloredPart(sp, 0x506e3a, [0, 0.30, -0.06]),
        coloredPart(sp, 0xe6be4c, [-0.07, 0.27, -0.05]),
        coloredPart(sp, 0x9a262a, [0.07, 0.28, -0.05]),
      ]);
    });
    g.add(new THREE.Mesh(wickerGeo, mats.propVertexColor));
  }
  return g;
}

function buildStoryOx(mats: StageMats, geo: GeoPool): THREE.Group {
  const bodyGeo = geo.get('merged:story-ox-body', () => {
    const leg = geo.cyl(0.072, 0.055, 0.78, 8);
    const parts: THREE.BufferGeometry[] = [
      coloredPart(geo.capsule(0.38, 0.90, 5, 10), 0x6c4022, [0, 1.05, 0], [Math.PI / 2, 0, 0]),
      coloredPart(geo.capsule(0.17, 0.26, 4, 8), 0x3f2412, [0, 1.24, 0.92], [Math.PI * 0.56, 0, 0]),
      coloredPart(geo.torus(0.20, 0.04, 6, 14), 0x506e3a, [0, 1.42, 0.86], [Math.PI / 2, 0, 0]),
    ];
    for (const [lx, lz] of [[-0.24, 0.52], [0.24, 0.52], [-0.24, -0.52], [0.24, -0.52]] as const) {
      parts.push(coloredPart(leg, 0x6c4022, [lx, 0.39, lz]));
    }
    return mergeAndDispose(parts);
  });
  const hornsGeo = geo.get('merged:story-ox-horns', () => mergeAndDispose([
    coloredPart(geo.tube('st-ox-h--1', [[-0.13, 1.36, 0.84], [-0.34, 1.56, 0.90], [-0.44, 1.76, 0.95]], 0.036, 10, 6), null),
    coloredPart(geo.tube('st-ox-h-1', [[0.13, 1.36, 0.84], [0.34, 1.56, 0.90], [0.44, 1.76, 0.95]], 0.036, 10, 6), null),
  ]));
  const g = new THREE.Group();
  const sh = new THREE.Mesh(geo.circle(0.9, 14), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  g.add(sh, new THREE.Mesh(bodyGeo, mats.propVertexColor), new THREE.Mesh(hornsGeo, mats.gold));
  return g;
}

function buildStoryGoat(mats: StageMats, geo: GeoPool): THREE.Group {
  const merged = geo.get('merged:story-goat', () => {
    const horn = geo.cone(0.024, 0.22, 6);
    const leg = geo.cyl(0.03, 0.024, 0.56, 6);
    const parts: THREE.BufferGeometry[] = [
      coloredPart(geo.capsule(0.18, 0.46, 4, 8), 0xded0b7, [0, 0.62, 0], [Math.PI / 2, 0, 0]),
      coloredPart(geo.capsule(0.07, 0.15, 4, 8), 0xe5dac6, [0, 0.88, 0.48], [Math.PI * 0.55, 0, 0]),
      coloredPart(geo.torus(0.09, 0.018, 6, 12), 0x9a262a, [0, 0.80, 0.36], [Math.PI / 2, 0, 0]),
    ];
    for (const s of [-1, 1]) parts.push(coloredPart(horn, 0x6e4729, [s * 0.06, 1.02, 0.42], [-0.5, 0, 0]));
    for (const [lx, lz] of [[-0.11, 0.28], [0.11, 0.28], [-0.11, -0.28], [0.11, -0.28]] as const) {
      parts.push(coloredPart(leg, 0x6e4729, [lx, 0.28, lz]));
    }
    return mergeAndDispose(parts);
  });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merged, mats.propVertexColor));
  return g;
}

/** Sculpted Judean red fox for Makkos 24b! */
function buildStoryFox(mats: StageMats, geo: GeoPool): THREE.Group {
  const merged = geo.get('merged:story-fox', () => {
    const ear = geo.cone(0.04, 0.13, 5);
    const leg = geo.cyl(0.025, 0.02, 0.36, 6);
    const parts: THREE.BufferGeometry[] = [
      coloredPart(geo.capsule(0.13, 0.42, 4, 8), 0xb55a24, [0, 0.42, 0], [Math.PI / 2, 0, 0]),
      coloredPart(geo.cone(0.10, 0.28, 8), 0xb55a24, [0, 0.52, 0.38], [Math.PI / 2, 0, 0]),
      coloredPart(geo.capsule(0.075, 0.34, 4, 8), 0xb55a24, [0, 0.45, -0.44], [Math.PI * 0.42, 0, 0]),
      coloredPart(geo.sphere(0.065, 7, 5), 0xf2ebe0, [0, 0.48, -0.62]),
    ];
    for (const s of [-1, 1]) parts.push(coloredPart(ear, 0xb55a24, [s * 0.065, 0.63, 0.30]));
    for (const [lx, lz] of [[-0.08, 0.20], [0.08, 0.20], [-0.08, -0.20], [0.08, -0.20]] as const) {
      parts.push(coloredPart(leg, 0x3f2412, [lx, 0.18, lz]));
    }
    return mergeAndDispose(parts);
  });
  const g = new THREE.Group();
  const sh = new THREE.Mesh(geo.circle(0.36, 12), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  g.add(sh, new THREE.Mesh(merged, mats.propVertexColor));
  return g;
}

function buildHarpProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(geo.torus(0.24, 0.025, 6, 14), mats.gold);
  frame.scale.set(0.72, 1.1, 1);
  frame.position.set(0, 0.16, 0.14);
  g.add(frame);
  return g;
}

function buildTrumpetProp(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const tube = new THREE.Mesh(geo.cyl(0.015, 0.065, 0.58, 8), mats.silver);
  tube.rotation.x = Math.PI * 0.42;
  tube.position.set(0, 0.12, 0.28);
  g.add(tube);
  return g;
}

/** Instanced Yechezkel 47:12 monthly fruit trees (50 meshes -> 2 InstancedMeshes). */
function buildInstancedSpringTrees(
  mats: StageMats,
  geo: GeoPool,
  spots: readonly (readonly [number, number])[],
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
  const bodies = new THREE.InstancedMesh(foliageGeo, mats.propVertexColor, spots.length);
  const goldFruits = new THREE.InstancedMesh(goldFruitGeo, mats.gold, spots.length);
  for (let i = 0; i < spots.length; i++) {
    const [tx, tz] = spots[i]!;
    _partPos.set(tx * AMAH, 0, tz * AMAH);
    _partQuat.setFromEuler(_partEuler.set(0, tx * 0.1, 0));
    _partScale.set(1, 1, 1);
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

/** Post-Churban Temple Mount ruins (Makkos 24b) merged into 1 single vertex-colored mesh (27 draws -> 1). */
function buildChurbanRuins(mats: StageMats, geo: GeoPool): THREE.Group {
  const merged = geo.get('merged:churban-ruins', () => {
    const parts: THREE.BufferGeometry[] = [
      coloredPart(geo.box(340, 1.2, 340), 0x8e7d63, [40, -0.62, 0]),
    ];
    for (const [mx, mz, r, h] of [[-18, -14, 9, 1.1], [22, -16, 11, 1.3], [16, 18, 10, 0.9], [-24, 15, 8, 1.0], [38, 4, 12, 1.2]] as const) {
      parts.push(coloredPart(geo.cyl(r * 0.45, r, h, 9), 0x8e7d63, [mx, h * 0.45, mz]));
    }
    parts.push(
      coloredPart(geo.cyl(4.4, 5.4, 1.35, 10), 0xb9a88e, [0, 0.55, 0], undefined, [1.2, 1, 0.85]),
      coloredPart(geo.cyl(2.6, 3.6, 0.75, 9), 0xb9a88e, [-0.6, 1.35, 0.3]),
    );
    const blocks: readonly [number, number, number, number, number, number, number][] = [
      [-4.2, 0.45, -3.5, 2.2, 0.9, 1.1, 0.15],
      [-1.8, 0.45, -4.4, 2.0, 0.9, 1.1, -0.08],
      [1.6, 0.42, -4.1, 1.8, 0.85, 1.0, 0.32],
      [4.4, 0.48, -2.6, 1.9, 0.95, 1.1, -0.45],
      [-5.2, 0.42, 2.4, 2.1, 0.85, 1.05, 0.52],
      [3.8, 0.38, 3.8, 1.6, 0.75, 0.95, -0.62],
      [-2.5, 1.15, -3.9, 1.5, 0.72, 0.92, 0.24],
      [6.4, 0.36, 1.2, 1.4, 0.7, 0.85, 0.75],
      [7.8, 0.32, -3.6, 1.5, 0.65, 0.8, -0.22],
      [-6.8, 0.35, -0.8, 1.7, 0.7, 0.9, 0.41],
    ];
    for (const [bx, by, bz, w, h, d, ry] of blocks) {
      parts.push(coloredPart(geo.box(w, h, d), 0xb9a88e, [bx, by, bz], [0, ry, 0]));
    }
    const drumGeo = geo.cyl(0.55, 0.58, 1.65, 12);
    for (const [cx, cz, ry, rx] of [[5.2, 2.2, 0.4, Math.PI / 2], [-3.2, 4.5, -0.6, Math.PI / 2], [8.5, 4.2, 1.1, Math.PI / 2]] as const) {
      parts.push(coloredPart(drumGeo, 0xb9a88e, [cx, 0.55, cz], [rx, ry, 0]));
    }
    const beamGeo = geo.box(3.4, 0.22, 0.26);
    for (const [tx, tz, ry] of [[2.8, -1.8, 0.7], [-4.8, -1.2, -0.5], [6.8, -1.5, 0.25]] as const) {
      parts.push(coloredPart(beamGeo, 0x3f2412, [tx, 0.22, tz], [0.08, ry, 0.05]));
    }
    for (const [sx, sz, r] of [[-5.6, -4.6, 0.72], [5.8, -4.4, 0.68], [2.4, 5.2, 0.62], [-6.4, 4.8, 0.75], [9.6, -0.6, 0.58], [-1.2, 5.6, 0.55]] as const) {
      parts.push(coloredPart(geo.sphere(r, 8, 6), 0x506e3a, [sx, r * 0.48, sz], undefined, [1.25, 0.65, 1.15]));
    }
    return mergeAndDispose(parts);
  });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merged, mats.propVertexColor));
  return g;
}

// ---------------------------------------------------------------------------
// Story Stage Controller
// ---------------------------------------------------------------------------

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

  const projVec = new THREE.Vector3();
  const projected: StoryLabelProjection[] = [];

  const clear = (): void => {
    for (const sk of sceneSkeletons) sk.dispose();
    sceneSkeletons.length = 0;
    for (const a of actors) a.skeleton?.dispose();
    for (const im of sceneInstanced) im.dispose();
    sceneInstanced.length = 0;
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
        walkTo?: readonly [number, number];
        walkDur?: number;
        phase?: number;
        fixedY?: number;
      } = {},
    ): StoryActorRig => {
      const rig = buildStoryActor(humanBank, role, action, opts.phase ?? actors.length * 0.9);
      const p0: Vec3 = opts.fixedY !== undefined ? [xA, opts.fixedY, zA] : standAt(xA, zA);
      rig.root.position.set(p0[0] * AMAH, p0[1] * AMAH, p0[2] * AMAH);
      rig.baseYaw = Math.atan2(lookX - xA, lookZ - zA);
      rig.root.rotation.y = rig.baseYaw;
      if (opts.walkTo) {
        const p1: Vec3 = opts.fixedY !== undefined
          ? [opts.walkTo[0], opts.fixedY, opts.walkTo[1]]
          : standAt(opts.walkTo[0], opts.walkTo[1]);
        rig.walkPath = { from: p0, to: p1, dur: opts.walkDur ?? 10 };
        rig.baseYaw = Math.atan2(p1[0] - p0[0], p1[2] - p0[2]);
        rig.root.rotation.y = rig.baseYaw;
      }
      group.add(rig.root);
      actors.push(rig);
      if (opts.label) {
        labels.push({
          id: opts.labelId ?? `lbl-${labels.length}`,
          text: opts.label,
          target: rig.root,
          yOffsetM: role.startsWith('child_') ? 1.35 : 2.05,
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

    // =========================================================================
    // STORY 1: CHANAH'S SILENT PRAYER AT SHILOH
    // =========================================================================
    if (sceneId === 'chanah_approach') {
      place('woman_shiloh', -26, 6, -75, 0, 'walk', {
        label: { en: 'Chanah', he: 'חנה' },
        walkTo: [-46, 2],
        walkDur: 10,
      });
      place('pilgrim_biblical', -24, 9, -75, 0, 'walk', {
        label: { en: 'Elkanah', he: 'אלקנה' },
        walkTo: [-44, 5],
        walkDur: 10,
      });
      place('pilgrim_biblical', -19, 12, -75, 0, 'walk', { walkTo: [-39, 8], walkDur: 10 });
      place('woman_shiloh', -21, 14, -75, 0, 'walk', { walkTo: [-41, 10], walkDur: 10 });
      place('kohen_white', -56, -4, -30, 0, 'idle');
      return;
    }

    if (sceneId === 'chanah_doorpost') {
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
      // Eli rises from his throne and lifts both hands in blessing
      place('elder_kohen_gadol', -93.6, 2.8, -89.5, 1.2, 'bless', {
        label: { en: 'Eli HaKohen', he: 'עלי הכהן' },
        fixedY: 0.04,
      });
      place('woman_shiloh', -89.5, 1.2, -93.6, 2.8, 'speak_joy', {
        label: { en: 'Chanah', he: 'חנה' },
        fixedY: 0.04,
      });
      return;
    }

    if (sceneId === 'chanah_shmuel') {
      // Chanah & Elkanah dedicate young Shmuel HaNavi to Eli HaKohen!
      place('elder_kohen_gadol', -94.5, 0.6, -89.0, 1.4, 'bless', {
        label: { en: 'Eli HaKohen', he: 'עלי הכהן' },
        fixedY: 0.04,
      });
      place('child_shmuel', -91.8, 2.2, -94.5, 0.6, 'idle', {
        label: { en: 'Young Shmuel HaNavi', he: 'שמואל הנער' },
        fixedY: 0.04,
      });
      place('woman_shiloh', -89.4, 3.6, -94.5, 0.6, 'speak_joy', {
        label: { en: 'Chanah', he: 'חנה' },
        fixedY: 0.04,
      });
      place('pilgrim_biblical', -88.4, -0.8, -94.5, 0.6, 'idle', {
        label: { en: 'Elkanah', he: 'אלקנה' },
        fixedY: 0.04,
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
      // King Shlomo on his royal bronze platform inside the First Temple Court (Divrei HaYamim II 6:13)
      const dais = new THREE.Mesh(geo.box(3.4, 1.1, 3.4), mats.bronze);
      dais.position.y = 0.55;
      putObj(dais, 11, 0, 0, 0.06);
      place('king_shlomo', 11, 0, -40, 0, 'speak_joy', {
        label: { en: 'King Shlomo', he: 'שלמה המלך' },
        fixedY: 2.35,
      });
      // Elders of Israel & Levitical musicians inside the court facing Shlomo & the Altar
      for (let i = 0; i < 6; i++) {
        const z = -12 + i * 4.8;
        place('pilgrim_biblical', 17 + (i % 2) * 2.5, z, 11, 0, 'cheer', { fixedY: 0.06 });
      }
      for (let i = 0; i < 4; i++) {
        const lev = place('levi_choir', 6, -11 + i * 7.2, -40, 0, i % 2 === 0 ? 'play_harp' : 'blow_trumpet', { fixedY: 0.06 });
        lev.handHold.add(i % 2 === 0 ? buildHarpProp(mats, geo) : buildTrumpetProp(mats, geo));
      }
      return;
    }

    if (sceneId === 'shlomo_aron') {
      // 4 Kohanim carrying the golden Aron HaBris into the First Temple Heichal toward the Devir!
      const aronGroup = new THREE.Group();
      aronGroup.add(buildStoryAron(mats, geo));
      // 4 carrying Kohanim attached to the Aron group so they march in perfect lockstep
      const carrierSpots: readonly [number, number][] = [[-0.55, 1.35], [0.55, 1.35], [-0.55, -1.35], [0.55, -1.35]];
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
      const startX = -86 * AMAH;
      const endX = -106 * AMAH;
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
      const cloudInst = new THREE.InstancedMesh(geo.sphere(1, 10, 8), mats.cloudGlow, puffSpecs.length);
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
      const dais = new THREE.Mesh(geo.box(3.2, 1.1, 3.2), mats.bronze);
      dais.position.y = 0.55;
      putObj(dais, 8, 0, 0, 0.06);
      // King Shlomo spreading his palms heavenward before the Bronze Altar & Molten Sea!
      place('king_shlomo', 8, 0, -40, 0, 'pray_arms_up', {
        label: { en: 'King Shlomo’s Prayer', he: 'תפילת שלמה המלך' },
        fixedY: 2.35,
      });
      for (let i = 0; i < 6; i++) {
        place('pilgrim_biblical', 20 + (i % 2) * 4, -14 + i * 5.6, -40, 0, 'daven', { fixedY: 0.06 });
      }
      place('kohen_white', -2, 12, -40, 0, 'idle', { fixedY: 0.06 });
      place('kohen_white', -2, -12, -40, 0, 'idle', { fixedY: 0.06 });
      return;
    }

    if (sceneId === 'shlomo_fire') {
      // Heavenly pillar of fire descending straight down onto the Bronze Altar (-13, 0)!
      const fireColumn = new THREE.Group();
      const outerBeam = new THREE.Mesh(geo.cyl(1.1, 2.3, 28, 12), mats.fireOuter);
      outerBeam.position.y = 14;
      fireColumn.add(outerBeam);
      const innerBeam = new THREE.Mesh(geo.cyl(0.48, 1.15, 28, 10), mats.fireCore);
      innerBeam.position.y = 14;
      fireColumn.add(innerBeam);
      fireColumn.position.set(-13 * AMAH, 10.5 * AMAH, 0);
      group.add(fireColumn);
      labels.push({
        id: 'heavenly-fire',
        text: { en: 'Heavenly Fire Descends', he: 'אש יורדת מן השמיים' },
        target: fireColumn,
        yOffsetM: 6.2,
      });

      // King Shlomo & all Israel bowing prostrate inside the court right before the Altar!
      place('king_shlomo', 9, 4, -13, 0, 'prostrate', {
        label: { en: 'King Shlomo & Israel Bowing', he: 'שלמה וישראל משתחווים' },
        fixedY: 0.06,
      });
      for (const [px, pz] of [[12, 11], [15, 5], [15, -4], [12, -11], [7, 13], [7, -12]] as const) {
        place('pilgrim_biblical', px, pz, -13, 0, 'prostrate', { fixedY: 0.06 });
      }

      fxUpdate = (elapsed, sceneElapsed) => {
        const drop = Math.min(1, sceneElapsed / 1.8);
        // Starts already clearly visible in upper frame and plunges straight onto the Altar!
        fireColumn.position.y = (10.5 + (1 - drop) * 6.5) * AMAH;
        const flicker = 0.92 + 0.16 * Math.sin(elapsed * 14);
        outerBeam.scale.set(flicker, 1, flicker);
        innerBeam.scale.set(0.95 + 0.12 * Math.cos(elapsed * 18), 1, 0.95 + 0.12 * Math.cos(elapsed * 18));
      };
      return;
    }

    // =========================================================================
    // STORY 3: SHIMON HATZADDIK'S FORTY YEARS OF MIRACLES (Ezra Bayis Sheni)
    // =========================================================================
    if (sceneId === 'shimon_goral') {
      // Wooden Kalpi urn + Shimon HaTzaddik raising the Golden Lot "LaHashem" in his RIGHT hand!
      const kalpi = new THREE.Mesh(geo.box(0.75, 0.95, 0.65), mats.wood);
      kalpi.position.y = 0.48;
      putObj(kalpi, 6, -15, 0, 16);

      const shimon = place('kohen_gadol_zahav', 7.5, -15, 2, -15, 'raise_right_lot', {
        label: { en: 'Shimon HaTzaddik (Right Hand: “LaHashem”)', he: 'שמעון הצדיק — גורל ״לה׳״ בימינו' },
        fixedY: 16,
      });
      // Gleaming golden lot tablet in his raised right hand!
      const goldLot = new THREE.Mesh(geo.box(0.18, 0.24, 0.04), mats.gold);
      shimon.handHold.add(goldLot);

      // Segan on his right, Rosh Beis Av on his left (Yoma 4:1)
      place('kohen_white', 8.2, -12.5, 2, -15, 'cheer', {
        label: { en: 'Segan HaKohanim', he: 'סגן הכהנים' },
        fixedY: 16,
      });
      place('kohen_white', 8.2, -17.5, 2, -15, 'cheer', { fixedY: 16 });
      // The two Yom Kippur goats (Se'irim) standing facing west
      putObj(buildStoryGoat(mats, geo), 3.5, -12.5, -Math.PI / 2, 16);
      putObj(buildStoryGoat(mats, geo), 3.5, -17.5, -Math.PI / 2, 16);
      return;
    }

    if (sceneId === 'shimon_wool') {
      // Crimson wool strip suspended before the Ulam doorway that transforms to snow-white in real time!
      const post = new THREE.Mesh(geo.cyl(0.06, 0.07, 3.8, 8), mats.gold);
      post.position.y = 1.9;
      const stripGroup = new THREE.Group();
      stripGroup.add(post);
      const ribbon = new THREE.Mesh(geo.box(0.18, 1.35, 0.06), mats.woolRibbon);
      ribbon.position.set(0, 2.8, 0.12);
      stripGroup.add(ribbon);
      putObj(stripGroup, -44, 0, Math.PI / 2, 16);
      labels.push({
        id: 'crimson-wool',
        text: { en: 'Leshon Shel Zehoris Turning White!', he: 'לשון של זהורית מלבינה!' },
        target: stripGroup,
        yOffsetM: 3.9,
      });

      place('kohen_gadol_zahav', -37, -2.2, -43, 0, 'bless', {
        label: { en: 'Shimon HaTzaddik', he: 'שמעון הצדיק' },
        fixedY: 16,
      });
      for (const [kx, kz] of [[-35.5, 3.0], [-35.0, -5.5], [-38.5, -4.8]] as const) {
        place('kohen_white', kx, kz, -43, 0, 'cheer', { fixedY: 16 });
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
        ribbon.rotation.z = Math.sin(elapsed * 2.2) * 0.08;
      };
      return;
    }

    if (sceneId === 'shimon_menorah') {
      // Shimon HaTzaddik inside the Heichal tending the miraculous Western Lamp (Ner HaMa'aravi)!
      const shimon = place('kohen_gadol_zahav', -96, 5.2, -100, 7.5, 'tend_menorah', {
        label: { en: 'Shimon HaTzaddik at the Menorah', he: 'שמעון הצדיק ליד המנורה' },
        fixedY: 22,
      });
      const oilCruse = new THREE.Mesh(geo.cyl(0.06, 0.08, 0.22, 10), mats.gold);
      shimon.handHold.add(oilCruse);

      // Subtle warm glowing halo around the miraculous Ner HaMa'aravi flame!
      const halo = new THREE.Mesh(geo.sphere(0.22, 10, 8), mats.fireOuter);
      halo.position.set(-100 * AMAH, 25.35 * AMAH, 7.5 * AMAH);
      group.add(halo);
      labels.push({
        id: 'ner-maaravi',
        text: { en: 'Miraculous Western Lamp', he: 'נר מערבי דולק תמיד' },
        target: halo,
        yOffsetM: 0.65,
      });
      fxUpdate = (elapsed) => {
        const s = 0.85 + 0.25 * Math.sin(elapsed * 6.5);
        halo.scale.setScalar(s);
      };
      return;
    }

    if (sceneId === 'shimon_fire') {
      // Kohanim carrying just two logs up the Mizbeach ramp + Shimon HaTzaddik watching!
      place('kohen_gadol_zahav', -30, 8, -13, 12, 'idle', {
        label: { en: 'Shimon HaTzaddik', he: 'שמעון הצדיק' },
        fixedY: 16,
      });
      const k1 = place('kohen_white', -13, 20, -13, 0, 'walk', {
        label: { en: 'Kohanim with Two Logs', he: 'כהנים עם שני גזירי עצים' },
        walkTo: [-13, 10],
        walkDur: 9,
        fixedY: 22.8,
      });
      const log1 = new THREE.Mesh(geo.cyl(0.06, 0.06, 0.72, 7), mats.wood);
      log1.rotation.z = Math.PI / 2;
      k1.handHold.add(log1);

      const k2 = place('kohen_white', -10, 23, -13, 0, 'walk', {
        walkTo: [-11, 13],
        walkDur: 9,
        fixedY: 21.8,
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
      // Vibrant Bikkurim procession marching toward the Southern Steps!
      const ox = buildStoryOx(mats, geo);
      const oxStart = standAt(-98, 552);
      const oxEnd = standAt(-98, 536);
      ox.position.set(oxStart[0] * AMAH, oxStart[1] * AMAH, oxStart[2] * AMAH);
      ox.rotation.y = Math.PI; // facing north (-Z)
      group.add(ox);
      labels.push({
        id: 'bikkurim-ox',
        text: { en: 'Gilded-Horn Ox', he: 'שור שקרניו מצופות זהב' },
        target: ox,
        yOffsetM: 2.1,
      });

      const flutist = place('pilgrim_herodian', -95, 550, -98, 520, 'play_flute', {
        label: { en: 'Flute Player (Chalil)', he: 'החליל המכה לפניהם' },
        walkTo: [-95, 534],
        walkDur: 10,
      });
      const flute = new THREE.Mesh(geo.cyl(0.014, 0.016, 0.42, 6), mats.wood);
      flute.rotation.z = Math.PI * 0.48;
      flutist.handHold.add(flute);

      const agrippas = place('king_agrippas', -100, 558, -98, 520, 'carry_shoulder', {
        label: { en: 'King Agrippas', he: 'אגריפס המלך' },
        walkTo: [-100, 542],
        walkDur: 10,
      });
      agrippas.shoulderHold.add(buildBikkurimBasketProp(mats, geo, true));

      for (const [px, pz] of [[-104, 561], [-94, 560], [-102, 565], [-96, 565]] as const) {
        const p = place('pilgrim_herodian', px, pz, -98, 520, 'carry_shoulder', {
          walkTo: [px, pz - 16],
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

      for (const [px, pz] of [[102, 10], [103, 2], [108, 8], [108, 0]] as const) {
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
      const agrippas = place('king_agrippas', 28, 2, -13, 0, 'carry_shoulder', {
        label: { en: 'King Agrippas Entering Azarah', he: 'אגריפס המלך נכנס לעזרה' },
        walkTo: [12, 2],
        walkDur: 10,
        fixedY: 16,
      });
      agrippas.shoulderHold.add(buildBikkurimBasketProp(mats, geo, true));

      // Levitical choir with harps & silver trumpets flanking the entry
      const choirSpots: readonly [number, number][] = [[20, -10], [18, -14], [16, -18], [20, 10], [18, 14], [16, 18]];
      for (let i = 0; i < choirSpots.length; i++) {
        const [lx, lz] = choirSpots[i]!;
        const lev = place('levi_choir', lx, lz, 20, 2, i % 2 === 0 ? 'play_harp' : 'blow_trumpet', {
          label: i === 0 ? { en: 'Levitical Choir (Psalm 30)', he: 'מקהלת הלוויים (תהילים ל׳)' } : undefined,
          fixedY: 16,
        });
        lev.handHold.add(i % 2 === 0 ? buildHarpProp(mats, geo) : buildTrumpetProp(mats, geo));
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

    // =========================================================================
    // STORY 5: RABBI AKIVA'S LAUGHTER & THE THIRD TEMPLE PROMISE
    // =========================================================================
    if (sceneId === 'akiva_twilight') {
      // Historically accurate POST-CHURBAN ruined Har HaBayis (Makkos 24b — standing Temple hidden!)
      putObj(buildChurbanRuins(mats, geo), -94, 0, 0, 0);
      // The Four Tannaim standing before the ruined Kodesh HaKodashim at dusk
      place('tanna_sage', -70, 8, -94, 0, 'speak_joy', {
        label: { en: 'Rabbi Akiva (Smiling)', he: 'רבי עקיבא (מצחק)' },
        fixedY: 0,
      });
      place('tanna_sage', -68, 13, -94, 0, 'weep', {
        label: { en: 'Rabban Gamliel', he: 'רבן גמליאל' },
        fixedY: 0,
      });
      place('tanna_sage', -67, 3, -94, 0, 'weep', {
        label: { en: 'R’ Elazar ben Azaryah', he: 'ר׳ אלעזר בן עזריה' },
        fixedY: 0,
      });
      place('tanna_sage', -64, 9, -94, 0, 'weep', {
        label: { en: 'Rabbi Yehoshua', he: 'רבי יהושע' },
        fixedY: 0,
      });

      // The fox of Makkos 24b literally emerging from the ruined Kodesh HaKodashim stones!
      const fox = buildStoryFox(mats, geo);
      fox.scale.setScalar(1.38);
      fox.position.set(-83.5 * AMAH, 0.25, 8.2 * AMAH);
      group.add(fox);
      labels.push({
        id: 'makkos-fox',
        text: { en: 'Fox Emerging from Ruined Kodesh HaKodashim', he: 'שועל יוצא מחורבות קודש הקודשים' },
        target: fox,
        yOffsetM: 1.35,
      });
      fxUpdate = (elapsed, sceneElapsed) => {
        const u = Math.min(1, sceneElapsed / 10);
        const fx = THREE.MathUtils.lerp(-83.5, -75.0, u);
        const fz = THREE.MathUtils.lerp(8.2, 11.2, u) + Math.sin(elapsed * 2.5) * 0.45;
        const stepDown = Math.max(0, 1 - u * 4) * 0.24;
        fox.position.set(fx * AMAH, stepDown + Math.abs(Math.sin(elapsed * 9)) * 0.09, fz * AMAH);
        fox.rotation.y = Math.atan2(8.5, 3.0);
      };
      return;
    }

    if (sceneId === 'akiva_faith') {
      // Amid the post-Churban ruins: Rabbi Akiva comforting his three colleagues ("Akiva, nichamtanu!")
      putObj(buildChurbanRuins(mats, geo), -94, 0, 0, 0);
      place('tanna_sage', -76, 3, -70, 4, 'speak_joy', {
        label: { en: 'Rabbi Akiva', he: 'רבי עקיבא' },
        fixedY: 0,
      });
      place('tanna_sage', -70, 0, -76, 3, 'cheer', {
        label: { en: 'Rabban Gamliel', he: 'רבן גמליאל' },
        fixedY: 0,
      });
      place('tanna_sage', -69, 4.5, -76, 3, 'cheer', {
        label: { en: 'R’ Elazar ben Azaryah', he: 'ר׳ אלעזר בן עזריה' },
        fixedY: 0,
      });
      place('tanna_sage', -71, 8.5, -76, 3, 'cheer', {
        label: { en: 'Rabbi Yehoshua', he: 'רבי יהושע' },
        fixedY: 0,
      });
      return;
    }

    if (sceneId === 'akiva_shlishi_dawn') {
      // Zechariah 8:4–5 fulfilled in the Third Beis HaMikdash: modern frum families, elders & children inside the 500x500 esplanade!
      place('modern_frum', 178, 12, 110, 0, 'walk', {
        label: { en: 'Pilgrims Ascending to Bayis Shlishi', he: 'עולי רגל לבית המקדש השלישי' },
        walkTo: [148, 8],
        walkDur: 11,
        fixedY: 0,
      });
      place('woman_modern', 181, 16, 110, 0, 'walk', { walkTo: [151, 12], walkDur: 11, fixedY: 0 });
      place('child_modern', 176, 17, 110, 0, 'walk', { walkTo: [146, 13], walkDur: 11, fixedY: 0 });
      place('modern_frum', 186, 6, 110, 0, 'walk', { walkTo: [156, 3], walkDur: 11, fixedY: 0 });
      place('modern_frum', 184, 20, 110, 0, 'walk', { walkTo: [154, 15], walkDur: 11, fixedY: 0 });
      place('child_modern', 182, 9, 110, 0, 'walk', { walkTo: [152, 6], walkDur: 11, fixedY: 0 });
      const k = place('kohen_white', 162, -6, 186, 10, 'blow_trumpet', {
        label: { en: 'Kohanim Sounding Silver Trumpets', he: 'הכהנים תוקעים בחצוצרות הכסף' },
        fixedY: 0,
      });
      k.handHold.add(buildTrumpetProp(mats, geo));
      return;
    }

    if (sceneId === 'akiva_spring') {
      // Yechezkel 47:12 — lush fruit trees along the open eastern living spring (50 draws -> 2 InstancedMeshes)!
      const [treeBodies, treeFruits] = buildInstancedSpringTrees(mats, geo, [[138, -7], [156, 8], [174, -7], [192, 8], [208, -7]]);
      group.add(treeBodies, treeFruits);
      sceneInstanced.push(treeBodies, treeFruits);

      place('modern_frum', 144, 8, 174, 2, 'cheer', {
        label: { en: 'Joy Beside the Living Spring', he: 'שמחה ליד המעיין החי' },
        fixedY: 0,
      });
      place('woman_modern', 148, 10, 174, 2, 'cheer', { fixedY: 0 });
      place('child_modern', 142, 10, 174, 2, 'cheer', { fixedY: 0 });
      place('kohen_white', 152, -8, 174, 2, 'bless', { fixedY: 0 });

      // Shimmering animated water droplets rising along the living stream (16 draws -> 1 InstancedMesh)!
      const sparkCount = 16;
      const sparksInst = new THREE.InstancedMesh(geo.sphere(0.11, 6, 5), mats.waterSpark, sparkCount);
      sparksInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(sparksInst);
      sceneInstanced.push(sparksInst);
      fxUpdate = (elapsed) => {
        _partQuat.identity();
        _partScale.set(1, 1, 1);
        for (let i = 0; i < sparkCount; i++) {
          const x = (126 + i * 6.5) * AMAH;
          const y = 0.25 + Math.abs(Math.sin(elapsed * 2.8 + i * 0.6)) * 0.55;
          const z = ((i % 2 ? 1 : -1) * 1.1) * AMAH;
          _partMat.compose(_partPos.set(x, y, z), _partQuat, _partScale);
          sparksInst.setMatrixAt(i, _partMat);
        }
        sparksInst.instanceMatrix.needsUpdate = true;
      };
    }
  };

  const update = (elapsed: number, sceneElapsed: number): void => {
    if (!currentScene) return;
    fxUpdate?.(elapsed, sceneElapsed);

    for (const a of actors) {
      let walking = false;
      if (a.walkPath) {
        const u = Math.min(1, sceneElapsed / a.walkPath.dur);
        walking = u < 1;
        a.root.position.set(
          THREE.MathUtils.lerp(a.walkPath.from[0], a.walkPath.to[0], u) * AMAH,
          THREE.MathUtils.lerp(a.walkPath.from[1], a.walkPath.to[1], u) * AMAH,
          THREE.MathUtils.lerp(a.walkPath.from[2], a.walkPath.to[2], u) * AMAH,
        );
      }

      const t = elapsed + a.phase;
      // Reset neutral pose before applying action
      a.torso.rotation.set(0, 0, 0);
      a.torso.position.y = 0.82;
      a.head.rotation.set(0, 0, 0);
      a.leftLeg.rotation.set(0, 0, 0);
      a.rightLeg.rotation.set(0, 0, 0);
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
          a.torso.position.y = 0.48;
          a.torso.rotation.x = 1.15;
          a.leftArm.rotation.x = -1.2;
          a.rightArm.rotation.x = -1.2;
          a.leftLeg.rotation.x = -1.1;
          a.rightLeg.rotation.x = -1.1;
          break;
        case 'raise_right_lot':
          a.rightArm.rotation.x = -2.65 + Math.sin(t * 2.2) * 0.08;
          a.leftArm.rotation.x = -0.65;
          break;
        case 'cheer':
          a.leftArm.rotation.x = -2.1 + Math.sin(t * 3.2) * 0.22;
          a.rightArm.rotation.x = -2.1 + Math.cos(t * 3.2) * 0.22;
          a.torso.position.y = 0.82 + Math.abs(Math.sin(t * 3.2)) * 0.03;
          break;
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
          a.rightArm.rotation.x = -1.05;
          a.rightForearm.rotation.x = -1.05;
          a.leftArm.rotation.x = -0.85;
          a.leftForearm.rotation.x = -0.9;
          a.head.rotation.x = -0.18;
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
        case 'idle':
        case 'walk':
          if (!walking) {
            a.torso.position.y = 0.82 + Math.sin(t * 1.8) * 0.012;
          }
          break;
      }
    }
  };

  const getProjectedLabels = (camera: THREE.Camera, width: number, height: number): readonly StoryLabelProjection[] => {
    projected.length = 0;
    if (!labels.length || width < 100 || height < 100) return projected;
    for (const lbl of labels) {
      lbl.target.getWorldPosition(projVec);
      projVec.y += lbl.yOffsetM;
      projVec.project(camera);
      if (projVec.z < -1 || projVec.z > 1) continue;
      const sx = (projVec.x * 0.5 + 0.5) * width;
      const sy = (-projVec.y * 0.5 + 0.5) * height;
      if (sx < 60 || sx > width - 60 || sy < 72 || sy > height - 180) continue;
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
    },
  };
}
