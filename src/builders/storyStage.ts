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
import { AMAH, type Vec3 } from '../data/dimensions';
import type { BilingualText } from '../data/playthroughs';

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
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  handHold: THREE.Group;
  shoulderHold: THREE.Group;
  action: ActorAction;
  phase: number;
  /** Optional smooth world-space walk path in amos `(x0, z0) -> (x1, z1)` over `dur` sec. */
  walkPath?: { from: Vec3; to: Vec3; dur: number };
  /** Fixed facing yaw (radians) when stationary. */
  baseYaw: number;
}

interface LabelAnchor {
  id: string;
  text: BilingualText;
  target: THREE.Object3D;
  yOffsetM: number;
}

// ---------------------------------------------------------------------------
// Pooled Materials & Geometries (zero runtime leaks, fast shaders)
// ---------------------------------------------------------------------------

interface StageMats {
  skin: THREE.MeshStandardMaterial;
  skinLight: THREE.MeshStandardMaterial;
  eyeDark: THREE.MeshBasicMaterial;
  hairDark: THREE.MeshStandardMaterial;
  hairGrey: THREE.MeshStandardMaterial;
  linenWhite: THREE.MeshStandardMaterial;
  linenWarm: THREE.MeshStandardMaterial;
  tekheles: THREE.MeshStandardMaterial;
  royalPurple: THREE.MeshStandardMaterial;
  royalCrimson: THREE.MeshStandardMaterial;
  ochre: THREE.MeshStandardMaterial;
  olive: THREE.MeshStandardMaterial;
  indigo: THREE.MeshStandardMaterial;
  suitBlack: THREE.MeshStandardMaterial;
  shirtWhite: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  silver: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  foxFur: THREE.MeshStandardMaterial;
  foxTip: THREE.MeshStandardMaterial;
  oxBrown: THREE.MeshStandardMaterial;
  oxDark: THREE.MeshStandardMaterial;
  woolCream: THREE.MeshStandardMaterial;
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
  const std = (color: number, roughness = 0.82, metalness = 0.04) => {
    const m = track(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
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
    skin: std(0xcfa07c, 0.72),
    skinLight: std(0xd8b191, 0.72),
    eyeDark: track(new THREE.MeshBasicMaterial({ color: 0x1a130e })),
    hairDark: std(0x2a1d14, 0.9),
    hairGrey: std(0xdcd7cd, 0.86),
    linenWhite: std(0xf4f0e4, 0.88),
    linenWarm: std(0xe5dac6, 0.88),
    tekheles: std(0x1f568a, 0.74),
    royalPurple: std(0x5b2050, 0.72, 0.08),
    royalCrimson: std(0x9a262a, 0.74, 0.06),
    ochre: std(0xc29348, 0.84),
    olive: std(0x506e3a, 0.84),
    indigo: std(0x2b4568, 0.82),
    suitBlack: std(0x17191f, 0.82, 0.03),
    shirtWhite: std(0xfafaf8, 0.82),
    gold: std(0xe6be4c, 0.22, 0.88),
    bronze: std(0x9f713a, 0.34, 0.76),
    silver: std(0xd8dde4, 0.22, 0.86),
    wood: std(0x6e4729, 0.86),
    foxFur: std(0xb55a24, 0.9),
    foxTip: std(0xf2ebe0, 0.9),
    oxBrown: std(0x6c4022, 0.84),
    oxDark: std(0x3f2412, 0.82),
    woolCream: std(0xded0b7, 0.94),
    woolRibbon,
    cloudGlow: track(new THREE.MeshBasicMaterial({ color: 0xfff8e2, transparent: true, opacity: 0.34, depthWrite: false })),
    fireCore: track(new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.88, depthWrite: false })),
    fireOuter: track(new THREE.MeshBasicMaterial({ color: 0xff7c1f, transparent: true, opacity: 0.56, depthWrite: false })),
    waterSpark: track(new THREE.MeshBasicMaterial({ color: 0x8beeff, transparent: true, opacity: 0.85, depthWrite: false })),
    contactShadow: track(new THREE.MeshBasicMaterial({ color: 0x0a0806, transparent: true, opacity: 0.32, depthWrite: false })),
    all,
  };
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

function buildStoryActor(mats: StageMats, geo: GeoPool, role: ActorRole, action: ActorAction, phase = 0): StoryActorRig {
  const root = new THREE.Group();
  const isChild = role === 'child_shmuel' || role === 'child_modern';
  const isWoman = role === 'woman_shiloh' || role === 'woman_modern';
  const isElder = role === 'elder_kohen_gadol' || role === 'kohen_gadol_zahav' || role === 'tanna_sage';
  const isKing = role === 'king_shlomo' || role === 'king_agrippas';
  const isKG = role === 'elder_kohen_gadol' || role === 'kohen_gadol_zahav';
  const isModern = role === 'modern_frum' || role === 'woman_modern' || role === 'child_modern';

  const shadow = new THREE.Mesh(geo.circle(isChild ? 0.25 : 0.36, 14), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const tunicMat = (() => {
    switch (role) {
      case 'woman_shiloh': return mats.indigo;
      case 'woman_modern': return mats.royalPurple;
      case 'child_shmuel': return mats.linenWhite;
      case 'child_modern': return mats.shirtWhite;
      case 'elder_kohen_gadol':
      case 'kohen_gadol_zahav':
      case 'kohen_white':
      case 'levi_choir': return mats.linenWhite;
      case 'king_shlomo': return mats.royalCrimson;
      case 'king_agrippas': return mats.royalPurple;
      case 'tanna_sage': return mats.linenWarm;
      case 'pilgrim_biblical': return mats.ochre;
      case 'pilgrim_herodian': return mats.linenWarm;
      case 'modern_frum': return mats.suitBlack;
    }
  })();

  const torso = new THREE.Group();
  torso.position.y = 0.82;
  root.add(torso);

  // Legs
  const makeLeg = (xOff: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.82, 0);
    const legMat = role === 'modern_frum' || role === 'child_modern' ? mats.suitBlack : tunicMat;
    const limb = new THREE.Mesh(geo.capsule(0.062, 0.56, 4, 8), legMat);
    limb.position.y = -0.36;
    leg.add(limb);
    const foot = new THREE.Mesh(geo.capsule(0.042, 0.09, 3, 7), mats.skin);
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(1, 1, 0.55);
    foot.position.set(0, -0.78, 0.04);
    leg.add(foot);
    root.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(0.095);
  const rightLeg = makeLeg(-0.095);

  // Sculpted torso / robe
  if (role === 'modern_frum') {
    const jacket = new THREE.Mesh(geo.lathe('st-jacket', [
      [0.19, -0.22], [0.18, 0.04], [0.19, 0.34], [0.22, 0.52], [0.15, 0.61], [0.06, 0.63],
    ], 14), mats.suitBlack);
    jacket.scale.set(1.06, 1, 0.72);
    torso.add(jacket);
    const shirt = new THREE.Mesh(geo.cone(0.09, 0.30, 6), mats.shirtWhite);
    shirt.rotation.x = Math.PI;
    shirt.position.set(0, 0.44, 0.12);
    torso.add(shirt);
    const collar = new THREE.Mesh(geo.cyl(0.072, 0.082, 0.06, 10), mats.shirtWhite);
    collar.position.set(0, 0.60, 0);
    torso.add(collar);
  } else {
    const robe = new THREE.Mesh(geo.lathe('st-robe', [
      [0.24, -0.74], [0.21, -0.32], [0.18, 0.08], [0.19, 0.38], [0.22, 0.53], [0.14, 0.61], [0.06, 0.63],
    ], 14), tunicMat);
    robe.scale.set(1.04, 1, 0.74);
    torso.add(robe);
  }

  // Distinct role vestments / cloaks
  if (isKG) {
    // Blue Me'il + golden hem bells + Ephod + 12-gem Choshen!
    const meil = new THREE.Mesh(geo.lathe('st-meil', [
      [0.255, -0.58], [0.215, -0.1], [0.195, 0.32], [0.225, 0.52], [0.14, 0.61],
    ], 14), mats.tekheles);
    meil.scale.set(1.04, 1, 0.75);
    torso.add(meil);
    const choshen = new THREE.Mesh(geo.box(0.21, 0.21, 0.036), mats.gold);
    choshen.position.set(0, 0.33, 0.165);
    torso.add(choshen);
    const bellGeo = geo.sphere(0.017, 6, 5);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const bell = new THREE.Mesh(bellGeo, i % 2 === 0 ? mats.gold : mats.royalCrimson);
      bell.position.set(Math.cos(ang) * 0.26, -0.58, Math.sin(ang) * 0.19);
      torso.add(bell);
    }
  } else if (isKing) {
    // Flowing royal gold-trimmed mantle + royal gold sash
    const mantle = new THREE.Mesh(geo.lathe('st-king-mantle', [
      [0.27, -0.70], [0.23, -0.12], [0.21, 0.36], [0.24, 0.54], [0.16, 0.62],
    ], 14), role === 'king_shlomo' ? mats.royalPurple : mats.royalCrimson);
    mantle.scale.set(1.05, 1, 0.76);
    torso.add(mantle);
    const goldSash = new THREE.Mesh(geo.box(0.075, 0.68, 0.34), mats.gold);
    goldSash.rotation.z = 0.36;
    goldSash.position.set(0, 0.24, 0.01);
    torso.add(goldSash);
  } else if (role === 'kohen_white' || role === 'levi_choir') {
    const sash = new THREE.Mesh(geo.cyl(0.195, 0.20, 0.13, 12), role === 'kohen_white' ? mats.tekheles : mats.royalPurple);
    sash.scale.set(1.04, 1, 0.76);
    sash.position.y = 0.20;
    torso.add(sash);
  } else if (role === 'woman_shiloh' || role === 'woman_modern') {
    // Modest outer woven shawl
    const shawl = new THREE.Mesh(geo.torus(0.205, 0.055, 6, 14), role === 'woman_shiloh' ? mats.ochre : mats.linenWarm);
    shawl.rotation.x = Math.PI / 2;
    shawl.scale.set(1.08, 0.78, 1);
    shawl.position.y = 0.50;
    torso.add(shawl);
  } else if (role === 'tanna_sage' || role === 'pilgrim_herodian' || role === 'pilgrim_biblical') {
    // Tallit shoulder drape with tekheles stripe
    const drape = new THREE.Mesh(geo.torus(0.205, 0.05, 6, 14), role === 'tanna_sage' ? mats.linenWhite : mats.tekheles);
    drape.rotation.x = Math.PI / 2;
    drape.scale.set(1.08, 0.78, 1);
    drape.position.y = 0.51;
    torso.add(drape);
    const stripe = new THREE.Mesh(geo.box(0.032, 0.62, 0.35), mats.tekheles);
    stripe.position.set(0.11, 0.16, 0.01);
    torso.add(stripe);
  }

  // Arms
  const sleeveGeo = geo.capsule(0.050, 0.40, 4, 8);
  const makeArm = (xOff: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 0.50, 0);
    const upper = new THREE.Mesh(sleeveGeo, isKG ? mats.tekheles : tunicMat);
    upper.position.y = -0.23;
    arm.add(upper);
    const hand = new THREE.Mesh(geo.capsule(0.035, 0.05, 3, 6), isWoman ? mats.skinLight : mats.skin);
    hand.position.set(0, -0.49, 0.02);
    arm.add(hand);
    torso.add(arm);
    return arm;
  };
  const leftArm = makeArm(0.205);
  const rightArm = makeArm(-0.205);

  const handHold = new THREE.Group();
  handHold.position.set(0, -0.49, 0.12);
  rightArm.add(handHold);

  const shoulderHold = new THREE.Group();
  shoulderHold.position.set(-0.16, 0.68, 0.02);
  torso.add(shoulderHold);

  // Head + facial features + beard / veil / crown / hat
  const head = new THREE.Group();
  head.position.y = 0.61;
  torso.add(head);

  const cranium = new THREE.Mesh(geo.lathe('st-head', [
    [0.052, -0.02], [0.054, 0.05], [0.072, 0.09], [0.092, 0.15], [0.095, 0.21], [0.086, 0.26], [0.0, 0.30],
  ], 14), isWoman ? mats.skinLight : mats.skin);
  cranium.scale.set(0.95, 1, 1.05);
  head.add(cranium);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(geo.sphere(0.012, 6, 5), mats.eyeDark);
    eye.position.set(s * 0.034, 0.185, 0.095);
    head.add(eye);
  }

  if (!isWoman && !isChild) {
    const beardMat = isElder ? mats.hairGrey : mats.hairDark;
    const beard = new THREE.Mesh(geo.lathe('st-beard', [
      [0.0, 0.04], [0.054, 0.07], [0.088, 0.12], [0.092, 0.16], [0.072, 0.175],
    ], 12), beardMat);
    beard.scale.set(0.96, 1, 1.08);
    beard.position.set(0, -0.005, 0.015);
    head.add(beard);
  }

  // Headwear
  if (isKing) {
    // Golden royal crown (Keter Malchus) with scalloped points
    const band = new THREE.Mesh(geo.cyl(0.118, 0.105, 0.085, 14), mats.gold);
    band.position.y = 0.27;
    head.add(band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spire = new THREE.Mesh(geo.cone(0.022, 0.075, 5), mats.gold);
      spire.position.set(Math.cos(a) * 0.102, 0.34, Math.sin(a) * 0.102);
      head.add(spire);
    }
  } else if (isKG) {
    const mitznefes = new THREE.Mesh(geo.sphere(0.122, 12, 9), mats.linenWhite);
    mitznefes.scale.set(1.06, 0.85, 1.06);
    mitznefes.position.y = 0.275;
    head.add(mitznefes);
    const tzitz = new THREE.Mesh(geo.box(0.145, 0.04, 0.024), mats.gold);
    tzitz.position.set(0, 0.23, 0.105);
    head.add(tzitz);
  } else if (isWoman) {
    // Modest graceful head-veil draping over crown & shoulders
    const veil = new THREE.Mesh(geo.sphere(0.118, 12, 9), role === 'woman_shiloh' ? mats.linenWarm : mats.indigo);
    veil.scale.set(1.08, 1.02, 1.12);
    veil.position.set(0, 0.23, -0.022);
    head.add(veil);
    const veilDrape = new THREE.Mesh(geo.cyl(0.11, 0.16, 0.32, 10), role === 'woman_shiloh' ? mats.linenWarm : mats.indigo);
    veilDrape.position.set(0, 0.08, -0.045);
    head.add(veilDrape);
  } else if (role === 'modern_frum') {
    const hat = new THREE.Mesh(geo.lathe('st-borsalino', [
      [0.18, 0.242], [0.155, 0.236], [0.102, 0.245], [0.095, 0.345], [0.068, 0.365], [0.0, 0.358],
    ], 16), mats.suitBlack);
    head.add(hat);
  } else if (role === 'child_modern') {
    const kipah = new THREE.Mesh(geo.sphere(0.088, 10, 6), mats.suitBlack);
    kipah.scale.set(1, 0.45, 1);
    kipah.position.y = 0.28;
    head.add(kipah);
  } else if (role === 'child_shmuel') {
    const hair = new THREE.Mesh(geo.sphere(0.102, 10, 8), mats.hairDark);
    hair.position.set(0, 0.22, -0.015);
    head.add(hair);
  } else {
    const migbaas = new THREE.Mesh(geo.lathe('st-turban', [
      [0.105, 0.23], [0.118, 0.28], [0.11, 0.35], [0.055, 0.40], [0.0, 0.41],
    ], 12), mats.linenWhite);
    head.add(migbaas);
  }

  if (isChild) root.scale.setScalar(0.62);
  else if (isWoman) root.scale.setScalar(0.92);
  else if (isModern) root.scale.setScalar(1.0);

  return {
    root, torso, head, leftArm, rightArm, leftLeg, rightLeg, handHold, shoulderHold,
    action, phase, baseYaw: 0,
  };
}

function buildStoryAron(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(geo.box(0.85, 0.72, 1.35), mats.gold);
  box.position.y = 1.15;
  g.add(box);
  // Two golden Cheruvim atop the Kapores with outstretched wings
  for (const s of [-1, 1]) {
    const cBody = new THREE.Mesh(geo.cyl(0.08, 0.11, 0.34, 8), mats.gold);
    cBody.position.set(0, 1.66, s * 0.38);
    g.add(cBody);
    const wing = new THREE.Mesh(geo.box(0.28, 0.05, 0.54), mats.gold);
    wing.position.set(0, 1.88, s * 0.22);
    wing.rotation.x = s * 0.38;
    g.add(wing);
  }
  // Long gold-plated carrying poles (Badim)
  for (const sx of [-0.46, 0.46]) {
    const pole = new THREE.Mesh(geo.cyl(0.032, 0.032, 3.8, 8), mats.gold);
    pole.rotation.x = Math.PI / 2;
    pole.position.set(sx, 1.12, 0);
    g.add(pole);
  }
  return g;
}

function buildBikkurimBasketProp(mats: StageMats, geo: GeoPool, isGold: boolean): THREE.Group {
  const g = new THREE.Group();
  const basket = new THREE.Mesh(geo.cyl(0.24, 0.16, 0.24, 12), isGold ? mats.gold : mats.ochre);
  basket.position.y = 0.12;
  g.add(basket);
  const fruitGeo = geo.sphere(0.06, 7, 5);
  for (const [fx, fy, fz, m] of [
    [-0.08, 0.27, 0.06, mats.royalCrimson],
    [0.09, 0.28, 0.05, mats.royalPurple],
    [0, 0.30, -0.06, mats.olive],
    [-0.07, 0.27, -0.05, mats.gold],
    [0.07, 0.28, -0.05, mats.royalCrimson],
  ] as const) {
    const f = new THREE.Mesh(fruitGeo, m);
    f.position.set(fx, fy, fz);
    g.add(f);
  }
  return g;
}

function buildStoryOx(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const sh = new THREE.Mesh(geo.circle(0.9, 14), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  g.add(sh);
  const barrel = new THREE.Mesh(geo.capsule(0.38, 0.90, 5, 10), mats.oxBrown);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 1.05, 0);
  g.add(barrel);
  const head = new THREE.Mesh(geo.capsule(0.17, 0.26, 4, 8), mats.oxDark);
  head.rotation.x = Math.PI * 0.56;
  head.position.set(0, 1.24, 0.92);
  g.add(head);
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(geo.tube(`st-ox-h-${s}`, [
      [s * 0.13, 1.36, 0.84], [s * 0.34, 1.56, 0.90], [s * 0.44, 1.76, 0.95],
    ], 0.036, 10, 6), mats.gold);
    g.add(horn);
  }
  const wreath = new THREE.Mesh(geo.torus(0.20, 0.04, 6, 14), mats.olive);
  wreath.rotation.x = Math.PI / 2;
  wreath.position.set(0, 1.42, 0.86);
  g.add(wreath);
  for (const [lx, lz] of [[-0.24, 0.52], [0.24, 0.52], [-0.24, -0.52], [0.24, -0.52]] as const) {
    const leg = new THREE.Mesh(geo.cyl(0.072, 0.055, 0.78, 8), mats.oxBrown);
    leg.position.set(lx, 0.39, lz);
    g.add(leg);
  }
  return g;
}

function buildStoryGoat(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(geo.capsule(0.18, 0.46, 4, 8), mats.woolCream);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.62, 0);
  g.add(body);
  const head = new THREE.Mesh(geo.capsule(0.07, 0.15, 4, 8), mats.linenWarm);
  head.rotation.x = Math.PI * 0.55;
  head.position.set(0, 0.88, 0.48);
  g.add(head);
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(geo.cone(0.024, 0.22, 6), mats.wood);
    horn.position.set(s * 0.06, 1.02, 0.42);
    horn.rotation.x = -0.5;
    g.add(horn);
  }
  const ribbon = new THREE.Mesh(geo.torus(0.09, 0.018, 6, 12), mats.royalCrimson);
  ribbon.rotation.x = Math.PI / 2;
  ribbon.position.set(0, 0.80, 0.36);
  g.add(ribbon);
  for (const [lx, lz] of [[-0.11, 0.28], [0.11, 0.28], [-0.11, -0.28], [0.11, -0.28]] as const) {
    const leg = new THREE.Mesh(geo.cyl(0.03, 0.024, 0.56, 6), mats.wood);
    leg.position.set(lx, 0.28, lz);
    g.add(leg);
  }
  return g;
}

/** Sculpted Judean red fox for Makkos 24b! */
function buildStoryFox(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const sh = new THREE.Mesh(geo.circle(0.36, 12), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  g.add(sh);
  const body = new THREE.Mesh(geo.capsule(0.13, 0.42, 4, 8), mats.foxFur);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.42, 0);
  g.add(body);
  const head = new THREE.Mesh(geo.cone(0.10, 0.28, 8), mats.foxFur);
  head.rotation.x = Math.PI / 2;
  head.position.set(0, 0.52, 0.38);
  g.add(head);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(geo.cone(0.04, 0.13, 5), mats.foxFur);
    ear.position.set(s * 0.065, 0.63, 0.30);
    g.add(ear);
  }
  const tail = new THREE.Mesh(geo.capsule(0.075, 0.34, 4, 8), mats.foxFur);
  tail.rotation.x = Math.PI * 0.42;
  tail.position.set(0, 0.45, -0.44);
  g.add(tail);
  const tailTip = new THREE.Mesh(geo.sphere(0.065, 7, 5), mats.foxTip);
  tailTip.position.set(0, 0.48, -0.62);
  g.add(tailTip);
  for (const [lx, lz] of [[-0.08, 0.20], [0.08, 0.20], [-0.08, -0.20], [0.08, -0.20]] as const) {
    const leg = new THREE.Mesh(geo.cyl(0.025, 0.02, 0.36, 6), mats.oxDark);
    leg.position.set(lx, 0.18, lz);
    g.add(leg);
  }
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

function buildSpringTree(mats: StageMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(geo.cyl(0.14, 0.20, 2.2, 8), mats.wood);
  trunk.position.y = 1.1;
  g.add(trunk);
  for (const [cx, cy, cz, r] of [[0, 2.6, 0, 1.05], [-0.6, 2.3, 0.3, 0.72], [0.6, 2.35, -0.25, 0.74]] as const) {
    const canopy = new THREE.Mesh(geo.sphere(r, 9, 7), mats.olive);
    canopy.position.set(cx, cy, cz);
    g.add(canopy);
  }
  // Golden/crimson monthly fruits (Yechezkel 47:12)
  const fruitGeo = geo.sphere(0.08, 6, 5);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const fr = new THREE.Mesh(fruitGeo, i % 2 === 0 ? mats.gold : mats.royalCrimson);
    fr.position.set(Math.cos(a) * 0.85, 2.35 + (i % 2) * 0.3, Math.sin(a) * 0.85);
    g.add(fr);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Story Stage Controller
// ---------------------------------------------------------------------------

export function createStoryStage(): StoryStageController {
  const mats = createStageMats();
  const geo = new GeoPool();
  const group = new THREE.Group();
  group.name = 'Tanach & Gemara Story Cast';

  let currentScene: string | null = null;
  let actors: StoryActorRig[] = [];
  let labels: LabelAnchor[] = [];
  let fxUpdate: ((elapsed: number, sceneElapsed: number) => void) | null = null;

  const projVec = new THREE.Vector3();

  const clear = (): void => {
    while (group.children.length) group.remove(group.children[0]!);
    actors = [];
    labels = [];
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
      const rig = buildStoryActor(mats, geo, role, action, opts.phase ?? actors.length * 0.9);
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
      place('elder_kohen_gadol', -95.2, 4.6, -89, 1.2, 'seated_watch', {
        label: { en: 'Eli HaKohen', he: 'עלי הכהן' },
        fixedY: 0.55,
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
      place('elder_kohen_gadol', -94.5, 1.0, -89.0, 1.0, 'bless', {
        label: { en: 'Eli HaKohen', he: 'עלי הכהן' },
        fixedY: 0.04,
      });
      place('child_shmuel', -91.4, 0.8, -94.5, 1.0, 'idle', {
        label: { en: 'Young Shmuel HaNavi', he: 'שמואל הנער' },
        fixedY: 0.04,
      });
      place('woman_shiloh', -89.2, 2.4, -94.5, 1.0, 'speak_joy', {
        label: { en: 'Chanah', he: 'חנה' },
        fixedY: 0.04,
      });
      place('pilgrim_biblical', -88.2, -0.6, -94.5, 1.0, 'idle', {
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
      // King Shlomo on his royal bronze platform (Kiyor Nechoshes — Divrei HaYamim II 6:13)
      const dais = new THREE.Mesh(geo.box(3.2, 1.1, 3.2), mats.bronze);
      dais.position.y = 0.55;
      putObj(dais, 20, 0, 0, 0.06);
      place('king_shlomo', 20, 0, -40, 0, 'speak_joy', {
        label: { en: 'King Shlomo', he: 'שלמה המלך' },
        fixedY: 2.35,
      });
      // Elders of Israel & Levitical musicians filling the court
      for (let i = 0; i < 6; i++) {
        const z = -14 + i * 5.6;
        place('pilgrim_biblical', 30 + (i % 2) * 3, z, 20, 0, 'cheer', { fixedY: 0.06 });
      }
      for (let i = 0; i < 4; i++) {
        const lev = place('levi_choir', 14, -12 + i * 8, -40, 0, i % 2 === 0 ? 'play_harp' : 'blow_trumpet', { fixedY: 0.06 });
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
        const k = buildStoryActor(mats, geo, 'kohen_white', 'walk', cx * 2);
        k.root.position.set(cx, 0, cz);
        k.root.rotation.y = Math.PI; // facing -Z local -> -X world when aronGroup rotated +PI/2
        aronGroup.add(k.root);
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

      // Radiant Cloud of Glory (Anan HaKavod) softly filling the Heichal!
      const cloudGroup = new THREE.Group();
      const cloudPuffs: THREE.Mesh[] = [];
      for (let i = 0; i < 8; i++) {
        const puff = new THREE.Mesh(geo.sphere(1.8 + (i % 3) * 0.7, 10, 8), mats.cloudGlow);
        puff.position.set((-92 - i * 3.5) * AMAH, (4 + (i % 3) * 2.2) * AMAH, ((i % 2 ? 1 : -1) * 3.2) * AMAH);
        cloudGroup.add(puff);
        cloudPuffs.push(puff);
      }
      group.add(cloudGroup);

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
        for (let i = 0; i < cloudPuffs.length; i++) {
          const p = cloudPuffs[i]!;
          p.scale.setScalar(0.85 + 0.35 * Math.sin(elapsed * 0.9 + i * 0.8));
        }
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
      // Heavenly pillar of fire descending from the sky onto the Bronze Altar (-13, 0)!
      const fireColumn = new THREE.Group();
      const outerBeam = new THREE.Mesh(geo.cyl(1.1, 2.2, 26, 12), mats.fireOuter);
      outerBeam.position.y = 13;
      fireColumn.add(outerBeam);
      const innerBeam = new THREE.Mesh(geo.cyl(0.45, 1.1, 26, 10), mats.fireCore);
      innerBeam.position.y = 13;
      fireColumn.add(innerBeam);
      fireColumn.position.set(-13 * AMAH, 10.5 * AMAH, 0);
      group.add(fireColumn);
      labels.push({
        id: 'heavenly-fire',
        text: { en: 'Heavenly Fire Descends', he: 'אש יורדת מן השמיים' },
        target: fireColumn,
        yOffsetM: 6.5,
      });

      // King Shlomo & all Israel bowing prostrate upon the stone pavement!
      place('king_shlomo', 14, 4, -13, 0, 'prostrate', {
        label: { en: 'King Shlomo & Israel Bowing', he: 'שלמה וישראל משתחווים' },
        fixedY: 0.06,
      });
      for (const [px, pz] of [[18, 12], [22, 6], [22, -4], [18, -12], [12, 16], [12, -16]] as const) {
        place('pilgrim_biblical', px, pz, -13, 0, 'prostrate', { fixedY: 0.06 });
      }

      fxUpdate = (elapsed, sceneElapsed) => {
        const drop = Math.min(1, sceneElapsed / 2.2);
        fireColumn.position.y = (10.5 + (1 - drop) * 28) * AMAH;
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

      place('kohen_gadol_zahav', -36, 3, -44, 0, 'bless', {
        label: { en: 'Shimon HaTzaddik', he: 'שמעון הצדיק' },
        fixedY: 16,
      });
      for (const [kx, kz] of [[-34, -4], [-31, 6], [-30, -6]] as const) {
        place('kohen_white', kx, kz, -44, 0, 'cheer', { fixedY: 16 });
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

      // Radiant miraculous glow halo around the Ner HaMa'aravi!
      const halo = new THREE.Mesh(geo.sphere(0.42, 10, 8), mats.fireCore);
      halo.position.set(-100 * AMAH, 25.4 * AMAH, 7.5 * AMAH);
      group.add(halo);
      labels.push({
        id: 'ner-maaravi',
        text: { en: 'Miraculous Western Lamp', he: 'נר מערבי דולק תמיד' },
        target: halo,
        yOffsetM: 0.75,
      });
      fxUpdate = (elapsed) => {
        const s = 0.85 + 0.25 * Math.sin(elapsed * 6.5);
        halo.scale.setScalar(s);
      };
      return;
    }

    if (sceneId === 'shimon_fire') {
      // Kohanim carrying just two logs up the Mizbeach + Shimon HaTzaddik watching!
      place('kohen_gadol_zahav', -32, 6, -13, 0, 'idle', {
        label: { en: 'Shimon HaTzaddik', he: 'שמעון הצדיק' },
        fixedY: 16,
      });
      const k1 = place('kohen_white', -13, 24, -13, 0, 'walk', {
        label: { en: 'Kohanim with Two Logs', he: 'כהנים עם שני גזירי עצים' },
        walkTo: [-13, 14],
        walkDur: 9,
        fixedY: 19,
      });
      const log1 = new THREE.Mesh(geo.cyl(0.06, 0.06, 0.72, 7), mats.wood);
      log1.rotation.z = Math.PI / 2;
      k1.handHold.add(log1);

      const k2 = place('kohen_white', -10, 26, -13, 0, 'walk', {
        walkTo: [-11, 16],
        walkDur: 9,
        fixedY: 18,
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
      // Tenufah waving ceremony beside the Mizbeach: King Agrippas & Kohen holding the golden basket together!
      const agrippas = place('king_agrippas', -22, 12, -19.2, 10.5, 'tenufah', {
        label: { en: 'King Agrippas (Mikra Bikkurim)', he: 'אגריפס המלך במקרא ביכורים' },
        fixedY: 16,
      });
      const kohen = place('kohen_white', -19.2, 10.5, -22, 12, 'tenufah', {
        label: { en: 'Officiating Kohen (Tenufah)', he: 'הכהן מניף עמו את הטנא' },
        fixedY: 16,
      });
      // Shared golden basket suspended right between their outstretched hands, waving smoothly!
      const sharedBasket = buildBikkurimBasketProp(mats, geo, true);
      sharedBasket.position.set(-20.6 * AMAH, 16 * AMAH + 1.12, 11.25 * AMAH);
      group.add(sharedBasket);
      // Keep reference variables active cleanly
      void agrippas;
      void kohen;
      fxUpdate = (elapsed) => {
        sharedBasket.position.x = -20.6 * AMAH + Math.sin(elapsed * 2.2) * 0.22;
        sharedBasket.position.y = 16 * AMAH + 1.14 + Math.cos(elapsed * 2.2) * 0.16;
      };
      return;
    }

    // =========================================================================
    // STORY 5: RABBI AKIVA'S LAUGHTER & THE THIRD TEMPLE PROMISE
    // =========================================================================
    if (sceneId === 'akiva_twilight') {
      // The Four Tannaim on the wide-open Herodian Har HaBayis Esplanade at dusk (Makkos 24b)
      place('tanna_sage', 198, 16, 120, 0, 'speak_joy', {
        label: { en: 'Rabbi Akiva (Smiling)', he: 'רבי עקיבא (מצחק)' },
        fixedY: 0.06,
      });
      place('tanna_sage', 201, 21, 120, 0, 'weep', {
        label: { en: 'Rabban Gamliel', he: 'רבן גמליאל' },
        fixedY: 0.06,
      });
      place('tanna_sage', 202, 11, 120, 0, 'weep', {
        label: { en: 'R’ Elazar ben Azaryah', he: 'ר׳ אלעזר בן עזריה' },
        fixedY: 0.06,
      });
      place('tanna_sage', 205, 17, 120, 0, 'weep', {
        label: { en: 'Rabbi Yehoshua', he: 'רבי יהושע' },
        fixedY: 0.06,
      });

      // The fox of Makkos 24b trotting across the open pavement ahead of them!
      const fox = buildStoryFox(mats, geo);
      fox.position.set(184 * AMAH, 0.06 * AMAH, 20 * AMAH);
      group.add(fox);
      labels.push({
        id: 'makkos-fox',
        text: { en: 'Fox (Makkos 24b)', he: 'שועל (מכות כ״ד ע״ב)' },
        target: fox,
        yOffsetM: 1.05,
      });
      fxUpdate = (elapsed, sceneElapsed) => {
        const u = Math.min(1, sceneElapsed / 10);
        const fx = THREE.MathUtils.lerp(186, 174, u);
        const fz = THREE.MathUtils.lerp(22, 6, u) + Math.sin(elapsed * 2.5) * 1.0;
        fox.position.set(fx * AMAH, 0.06 * AMAH + Math.abs(Math.sin(elapsed * 9)) * 0.09, fz * AMAH);
        fox.rotation.y = Math.atan2(-12, -16);
      };
      return;
    }

    if (sceneId === 'akiva_faith') {
      // Open Ezras Nashim center: Rabbi Akiva comforting his three colleagues ("Akiva, nichamtanu!")
      place('tanna_sage', 92, 0, 98, 2, 'speak_joy', {
        label: { en: 'Rabbi Akiva', he: 'רבי עקיבא' },
        fixedY: 6,
      });
      place('tanna_sage', 98, -3, 92, 0, 'cheer', {
        label: { en: 'Rabban Gamliel', he: 'רבן גמליאל' },
        fixedY: 6,
      });
      place('tanna_sage', 99, 2, 92, 0, 'cheer', {
        label: { en: 'R’ Elazar ben Azaryah', he: 'ר׳ אלעזר בן עזריה' },
        fixedY: 6,
      });
      place('tanna_sage', 97, 6, 92, 0, 'cheer', {
        label: { en: 'Rabbi Yehoshua', he: 'רבי יהושע' },
        fixedY: 6,
      });
      return;
    }

    if (sceneId === 'akiva_shlishi_dawn') {
      // Zechariah 8:4–5 fulfilled in the Third Beis HaMikdash: modern frum families, elders & children!
      place('modern_frum', 195, 16, 120, 0, 'walk', {
        label: { en: 'Pilgrims Ascending to Bayis Shlishi', he: 'עולי רגל לבית המקדש השלישי' },
        walkTo: [165, 10],
        walkDur: 11,
        fixedY: 0,
      });
      place('woman_modern', 198, 20, 120, 0, 'walk', { walkTo: [168, 14], walkDur: 11, fixedY: 0 });
      place('child_modern', 193, 21, 120, 0, 'walk', { walkTo: [163, 15], walkDur: 11, fixedY: 0 });
      place('modern_frum', 206, 8, 120, 0, 'walk', { walkTo: [176, 4], walkDur: 11, fixedY: 0 });
      place('modern_frum', 204, 24, 120, 0, 'walk', { walkTo: [174, 18], walkDur: 11, fixedY: 0 });
      place('child_modern', 202, 12, 120, 0, 'walk', { walkTo: [172, 8], walkDur: 11, fixedY: 0 });
      const k = place('kohen_white', 178, -6, 205, 10, 'blow_trumpet', {
        label: { en: 'Kohanim Sounding Silver Trumpets', he: 'הכהנים תוקעים בחצוצרות הכסף' },
        fixedY: 0,
      });
      k.handHold.add(buildTrumpetProp(mats, geo));
      return;
    }

    if (sceneId === 'akiva_spring') {
      // Yechezkel 47:12 — lush fruit trees along the living spring + Kohanim & modern frum families rejoicing!
      for (const [tx, tz] of [[92, -6], [116, 7], [142, -7], [168, 8], [192, -6]] as const) {
        putObj(buildSpringTree(mats, geo), tx, tz, tx * 0.1, 0);
      }
      place('modern_frum', 86, 10, 120, 2, 'cheer', {
        label: { en: 'Joy Beside the Living Spring', he: 'שמחה ליד המעיין החי' },
        fixedY: 0,
      });
      place('woman_modern', 90, 12, 120, 2, 'cheer', { fixedY: 0 });
      place('child_modern', 84, 12, 120, 2, 'cheer', { fixedY: 0 });
      place('kohen_white', 96, -10, 120, 2, 'bless', { fixedY: 0 });

      // Shimmering animated water droplets rising along the living stream
      const sparks: THREE.Mesh[] = [];
      for (let i = 0; i < 16; i++) {
        const sp = new THREE.Mesh(geo.sphere(0.11, 6, 5), mats.waterSpark);
        sp.position.set((72 + i * 9) * AMAH, 0.35, ((i % 2 ? 1 : -1) * 1.1) * AMAH);
        group.add(sp);
        sparks.push(sp);
      }
      fxUpdate = (elapsed) => {
        for (let i = 0; i < sparks.length; i++) {
          const sp = sparks[i]!;
          sp.position.y = 0.25 + Math.abs(Math.sin(elapsed * 2.8 + i * 0.6)) * 0.55;
        }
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
          a.leftArm.rotation.x = -0.85;
          a.rightArm.rotation.x = -0.85;
          a.leftArm.rotation.z = -0.25;
          a.rightArm.rotation.z = 0.25;
          break;
        case 'seated_watch':
          a.torso.position.y = 0.62;
          // Seated robe drapes naturally over the throne cushion; feet rest forward-down
          a.leftLeg.rotation.x = -0.58;
          a.rightLeg.rotation.x = -0.58;
          a.head.rotation.y = Math.sin(t * 0.9) * 0.14;
          a.leftArm.rotation.x = -0.55;
          a.rightArm.rotation.x = -0.55;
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
          a.rightArm.rotation.x = -1.65;
          a.rightArm.rotation.z = 0.25;
          break;
        case 'speak_joy':
          a.rightArm.rotation.x = -0.95 + Math.sin(t * 2.6) * 0.24;
          a.leftArm.rotation.x = -0.45 + Math.cos(t * 2.1) * 0.14;
          a.head.rotation.y = Math.sin(t * 1.5) * 0.12;
          break;
        case 'play_harp':
          a.leftArm.rotation.x = -1.05;
          a.rightArm.rotation.x = -1.1 + Math.sin(t * 6.5) * 0.22;
          break;
        case 'play_flute':
          a.leftArm.rotation.x = -1.45;
          a.rightArm.rotation.x = -1.55;
          a.head.rotation.z = Math.sin(t * 2.5) * 0.08;
          break;
        case 'blow_trumpet':
          a.rightArm.rotation.x = -1.68;
          a.leftArm.rotation.x = -1.35;
          a.head.rotation.x = -0.18;
          break;
        case 'carry_shoulder':
          a.rightArm.rotation.x = -2.25;
          a.rightArm.rotation.z = 0.15;
          break;
        case 'tenufah':
          a.leftArm.rotation.x = -1.25 + Math.sin(t * 2.2) * 0.25;
          a.rightArm.rotation.x = -1.25 + Math.sin(t * 2.2) * 0.25;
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
    if (!labels.length || width < 100 || height < 100) return [];
    const out: StoryLabelProjection[] = [];
    for (const lbl of labels) {
      lbl.target.getWorldPosition(projVec);
      projVec.y += lbl.yOffsetM;
      projVec.project(camera);
      if (projVec.z < -1 || projVec.z > 1) continue;
      const sx = (projVec.x * 0.5 + 0.5) * width;
      const sy = (-projVec.y * 0.5 + 0.5) * height;
      if (sx < 60 || sx > width - 60 || sy < 72 || sy > height - 180) continue;
      out.push({ id: lbl.id, text: lbl.text, x: sx, y: sy, opacity: 0.94 });
    }
    return out;
  };

  return {
    group,
    setScene,
    update,
    getProjectedLabels,
    clear,
    dispose() {
      clear();
      geo.dispose();
      for (const m of mats.all) m.dispose();
    },
  };
}
