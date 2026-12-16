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
 *    Levitical trumpets & harps), roaming ambient Temple pilgrims, pooled 3D particle bursts
 *    (water droplets, silver coins, sound-wave rings, incense cloud, golden sparkles), and
 *    3D-to-screen projected floating ambient speech bubbles.
 *  - Pooled geometries & materials with TB_NO_POINT_LIGHTS and zero per-frame allocations.
 */
import * as THREE from 'three';
import { AMAH } from '../data/dimensions';
import type { Vec3 } from '../data/dimensions';
import type { TempleEraId } from '../data/eras';
import type { WalkerState } from '../cinematic/flythrough';
import type { BilingualText, PlaythroughId } from '../data/playthroughs';
import {
  getJourneyBystanders,
  PLAYTHROUGH_META,
  resolveStepLayout,
  STEP_INTERACTIONS,
  type BystanderKind,
  type JourneyBystander,
  type PlayerPropId,
  type PlayerRole,
  type StationActorKind,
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
  nearestInteractable(feetAmos: Vec3): { info: InteractableInfo; distAmos: number } | null;
  getActiveStationPos(): Vec3 | null;
  triggerWalkRipple(posAmos: Vec3): void;
  triggerEffect(kind: TactileEffectKind, posAmos: Vec3): void;
  triggerPlayerGesture(gesture: PlayerGestureKind, feetAmos: Vec3): boolean;
  getVisibleCallouts(camera: THREE.Camera, width: number, height: number, feetAmos: Vec3): ScreenCallout[];
  setHovered(id: string | null): void;
  clear(): void;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Shared Material Palette (TB_NO_POINT_LIGHTS for crisp fast shading)
// ---------------------------------------------------------------------------

const GEM_HEX = [
  0xd83232, 0x3ea852, 0xe8b931,
  0x267956, 0x2a54b8, 0xdff0ff,
  0xe5862e, 0x8e56b5, 0x7a48a8,
  0x39b6b2, 0x2e829c, 0xc97b52,
] as const;

interface WorldMats {
  skin: THREE.MeshStandardMaterial;
  skinNose: THREE.MeshStandardMaterial;
  eyeDark: THREE.MeshBasicMaterial;
  eyeWhite: THREE.MeshBasicMaterial;
  hairDark: THREE.MeshStandardMaterial;
  hairBrown: THREE.MeshStandardMaterial;
  hairGrey: THREE.MeshStandardMaterial;
  linenWhite: THREE.MeshStandardMaterial;
  linenWarm: THREE.MeshStandardMaterial;
  tekheles: THREE.MeshStandardMaterial;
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
  suitBlack: THREE.MeshStandardMaterial;
  suitLapel: THREE.MeshStandardMaterial;
  shirtWhite: THREE.MeshStandardMaterial;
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
  beaconGold: THREE.MeshBasicMaterial;
  beaconCyan: THREE.MeshBasicMaterial;
  crumbGold: THREE.MeshBasicMaterial;
  rippleMat: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  tunicMishkan: THREE.MeshStandardMaterial;
  tunicShiloh: THREE.MeshStandardMaterial;
  tunicRishon: THREE.MeshStandardMaterial;
  tunicEzra: THREE.MeshStandardMaterial;
  tunicSheni: THREE.MeshStandardMaterial;
  mantleOchre: THREE.MeshStandardMaterial;
  mantleBlue: THREE.MeshStandardMaterial;
  flameGlow: THREE.MeshBasicMaterial;
  incenseWisp: THREE.MeshBasicMaterial;
  waterDrop: THREE.MeshBasicMaterial;
  sparkGold: THREE.MeshBasicMaterial;
  waveRing: THREE.MeshBasicMaterial;
  invisibleHit: THREE.MeshBasicMaterial;
  gems: readonly THREE.MeshStandardMaterial[];
  all: readonly THREE.Material[];
}

function createMaterials(): WorldMats {
  const all: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => { all.push(m); return m; };
  const std = (color: number, roughness = 0.8, metalness = 0.04) => {
    const m = track(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
    m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
    return m;
  };
  const gems = GEM_HEX.map((c) => std(c, 0.18, 0.28));

  return {
    skin: std(0xcfa07c, 0.72),
    skinNose: std(0xc4926e, 0.74),
    eyeDark: track(new THREE.MeshBasicMaterial({ color: 0x1a130e })),
    eyeWhite: track(new THREE.MeshBasicMaterial({ color: 0xf4efe8 })),
    hairDark: std(0x2d1f15, 0.9),
    hairBrown: std(0x4b3524, 0.88),
    hairGrey: std(0xd8d3c9, 0.86),
    linenWhite: std(0xf4f0e4, 0.88),
    linenWarm: std(0xe7ddcc, 0.88),
    tekheles: std(0x1f568a, 0.76),
    argaman: std(0x6d254b, 0.78),
    crimson: std(0xb32626, 0.72),
    woolWhiteGlow: track(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8e0, emissiveIntensity: 0.45, roughness: 0.6 })),
    gold: std(0xe2b84a, 0.24, 0.88),
    silver: std(0xd7dce2, 0.22, 0.86),
    bronze: std(0x9b6e39, 0.36, 0.74),
    wood: std(0x6e4729, 0.86),
    woodLight: std(0x946b42, 0.88),
    straw: std(0xd2b368, 0.95),
    stone: std(0xd7cbb4, 0.9),
    suitBlack: std(0x17191f, 0.82, 0.03),
    suitLapel: std(0x0f1116, 0.52, 0.08),
    shirtWhite: std(0xfafaf8, 0.82),
    woolWhite: std(0xf3eee2, 0.96),
    woolCream: std(0xded0b7, 0.96),
    woolSpotted: std(0xc4b59c, 0.96),
    woolBrown: std(0x735942, 0.94),
    hoofDark: std(0x28211b, 0.7),
    hornBone: std(0xcab484, 0.62),
    oxBrown: std(0x6c4022, 0.84),
    oxDark: std(0x422614, 0.82),
    oliveLeaf: std(0x4c7436, 0.78),
    water: track(new THREE.MeshStandardMaterial({ color: 0x3ba6c4, roughness: 0.14, metalness: 0.1, transparent: true, opacity: 0.86 })),
    beaconGold: track(new THREE.MeshBasicMaterial({ color: 0xf0c954, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false })),
    beaconCyan: track(new THREE.MeshBasicMaterial({ color: 0x6ce8ee, transparent: true, opacity: 0.54, side: THREE.DoubleSide, depthWrite: false })),
    crumbGold: track(new THREE.MeshBasicMaterial({ color: 0xf2cf62, transparent: true, opacity: 0.64, side: THREE.DoubleSide, depthWrite: false })),
    rippleMat: track(new THREE.MeshBasicMaterial({ color: 0xf0c954, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })),
    contactShadow: track(new THREE.MeshBasicMaterial({ color: 0x090705, transparent: true, opacity: 0.3, depthWrite: false })),
    tunicMishkan: std(0xd4be96, 0.88),
    tunicShiloh: std(0x787451, 0.88),
    tunicRishon: std(0x883b3a, 0.84),
    tunicEzra: std(0x4a6375, 0.84),
    tunicSheni: std(0xebe3d3, 0.88),
    mantleOchre: std(0xb98d45, 0.86),
    mantleBlue: std(0x3f5e7a, 0.86),
    flameGlow: track(new THREE.MeshBasicMaterial({ color: 0xffb338 })),
    incenseWisp: track(new THREE.MeshBasicMaterial({ color: 0xf5eedc, transparent: true, opacity: 0.34, depthWrite: false })),
    waterDrop: track(new THREE.MeshBasicMaterial({ color: 0x7ce6ff, transparent: true, opacity: 0.88 })),
    sparkGold: track(new THREE.MeshBasicMaterial({ color: 0xffd764, transparent: true, opacity: 0.92 })),
    waveRing: track(new THREE.MeshBasicMaterial({ color: 0xf6d878, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })),
    invisibleHit: track(new THREE.MeshBasicMaterial({ visible: false })),
    gems,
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

type CharacterDress =
  | 'kohen'
  | 'kohen_gadol_zahav'
  | 'kohen_gadol_lavan'
  | 'levi'
  | 'civilian_mishkan'
  | 'civilian_shiloh'
  | 'civilian_rishon'
  | 'civilian_ezra'
  | 'civilian_sheni'
  | 'civilian_shlishi_frum';

interface CharacterRig {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  handHold: THREE.Group;
  shoulderHold: THREE.Group;
  wavePhase: number;
}

function dressForCivilian(era: TempleEraId): CharacterDress {
  switch (era) {
    case 'mishkan': return 'civilian_mishkan';
    case 'shiloh': return 'civilian_shiloh';
    case 'bayis_rishon': return 'civilian_rishon';
    case 'bayis_sheni_ezra': return 'civilian_ezra';
    case 'bayis_sheni': return 'civilian_sheni';
    case 'bayis_shlishi': return 'civilian_shlishi_frum';
  }
}

function dressForRole(role: PlayerRole, era: TempleEraId, inBigdeiLavan: boolean): CharacterDress {
  if (role === 'kohen') return 'kohen';
  if (role === 'kohen_gadol') return inBigdeiLavan ? 'kohen_gadol_lavan' : 'kohen_gadol_zahav';
  return dressForCivilian(era);
}

/** Build a smoothly contoured, natural 1.74 m human figure using sculpted Lathe & Capsule forms. */
function buildCharacter(mats: WorldMats, geo: GeoPool, dress: CharacterDress, elder = false): CharacterRig {
  const root = new THREE.Group();
  const isFrumModern = dress === 'civilian_shlishi_frum';
  const isKohenGadolZahav = dress === 'kohen_gadol_zahav';
  const isKohenLavan = dress === 'kohen' || dress === 'kohen_gadol_lavan';
  const isLevi = dress === 'levi';

  const shadow = new THREE.Mesh(geo.circle(0.36, 16), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const tunicMat = (() => {
    switch (dress) {
      case 'kohen':
      case 'kohen_gadol_lavan':
      case 'kohen_gadol_zahav': return mats.linenWhite;
      case 'levi': return mats.linenWarm;
      case 'civilian_mishkan': return mats.tunicMishkan;
      case 'civilian_shiloh': return mats.tunicShiloh;
      case 'civilian_rishon': return mats.tunicRishon;
      case 'civilian_ezra': return mats.tunicEzra;
      case 'civilian_sheni': return mats.tunicSheni;
      case 'civilian_shlishi_frum': return mats.suitBlack;
    }
  })();

  // Tapered anatomical legs + sculpted bare feet (Berachos 9:5 & Avodah halachah)
  const legGeo = geo.lathe('human-leg', [
    [0.044, -0.71], [0.046, -0.62], [0.056, -0.44], [0.068, -0.22], [0.078, 0.0],
  ], 10);
  const footGeo = geo.capsule(0.036, 0.11, 4, 8);
  const makeLeg = (xOff: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.82, 0);
    const upperMat = isFrumModern ? mats.suitBlack : tunicMat;
    const limb = new THREE.Mesh(legGeo, upperMat);
    leg.add(limb);
    const ankle = new THREE.Mesh(geo.cyl(0.038, 0.04, 0.09, 8), mats.skin);
    ankle.position.y = -0.74;
    leg.add(ankle);
    const foot = new THREE.Mesh(footGeo, mats.skin);
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(1.05, 1.0, 0.72);
    foot.position.set(0, -0.785, 0.055);
    leg.add(foot);
    root.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(0.105);
  const rightLeg = makeLeg(-0.105);

  const torso = new THREE.Group();
  torso.position.y = 0.82;
  root.add(torso);

  // Rounded anatomical shoulder yoke so arms merge smoothly without boxy corners!
  const shoulderGeo = geo.capsule(0.092, 0.25, 5, 10);
  const shoulderMat = isKohenGadolZahav ? mats.tekheles : tunicMat;
  const shoulders = new THREE.Mesh(shoulderGeo, shoulderMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.scale.set(1, 1, 0.88);
  shoulders.position.y = 0.52;
  torso.add(shoulders);

  if (isFrumModern) {
    // Modern-day frum Yom Tov attire: contoured tailored black suit jacket, crisp white collared shirt,
    // dark silk lapels, dangling braided white tzitzis, barefoot in reverence on Har HaBayis.
    const jacketGeo = geo.lathe('frum-jacket', [
      [0.215, -0.18], [0.205, -0.02], [0.185, 0.14], [0.195, 0.34], [0.21, 0.50], [0.11, 0.59],
    ], 14);
    const jacket = new THREE.Mesh(jacketGeo, mats.suitBlack);
    jacket.scale.set(1.04, 1, 0.68);
    torso.add(jacket);

    // Crisp white shirt front V + sculpted collar
    const shirtFront = new THREE.Mesh(geo.box(0.115, 0.31, 0.045), mats.shirtWhite);
    shirtFront.position.set(0, 0.42, 0.128);
    torso.add(shirtFront);
    const collar = new THREE.Mesh(geo.cyl(0.082, 0.092, 0.075, 12), mats.shirtWhite);
    collar.position.y = 0.60;
    torso.add(collar);
    // Tailored dark jacket lapels
    for (const s of [-1, 1]) {
      const lapel = new THREE.Mesh(geo.box(0.046, 0.32, 0.028), mats.suitLapel);
      lapel.position.set(s * 0.068, 0.41, 0.146);
      lapel.rotation.z = s * 0.16;
      torso.add(lapel);
    }
    // Delicate hanging white tzitzis strings at both sides
    for (const s of [-1, 1]) {
      const tz1 = new THREE.Mesh(geo.cyl(0.008, 0.015, 0.24, 6), mats.shirtWhite);
      tz1.position.set(s * 0.195, -0.14, 0.04);
      torso.add(tz1);
      const tz2 = new THREE.Mesh(geo.cyl(0.007, 0.012, 0.20, 6), mats.shirtWhite);
      tz2.position.set(s * 0.18, -0.15, -0.02);
      torso.add(tz2);
    }
  } else {
    // Gracefully draped woven robe (Kesones / Chaluk / Simlah) with waist gather & flowing hem
    const robeGeo = geo.lathe('draped-robe', [
      [0.275, -0.68], [0.245, -0.42], [0.215, -0.12], [0.182, 0.16], [0.195, 0.36], [0.21, 0.50], [0.11, 0.59],
    ], 14);
    const robe = new THREE.Mesh(robeGeo, tunicMat);
    robe.scale.set(1.03, 1, 0.72);
    torso.add(robe);

    if (isKohenGadolZahav) {
      // Draped sky-blue Tekheles Me'il with subtle hem flare
      const meilGeo = geo.lathe('kg-meil', [
        [0.268, -0.45], [0.24, -0.22], [0.21, 0.06], [0.198, 0.30], [0.215, 0.51], [0.115, 0.59],
      ], 14);
      const meil = new THREE.Mesh(meilGeo, mats.tekheles);
      meil.scale.set(1.04, 1, 0.74);
      torso.add(meil);

      // Alternating golden bells & crimson pomegranates along the Me'il hem
      const pipGeo = geo.sphere(0.024, 6, 5);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const pip = new THREE.Mesh(pipGeo, i % 2 === 0 ? mats.gold : mats.crimson);
        pip.position.set(Math.sin(a) * 0.272, -0.455, Math.cos(a) * 0.198);
        torso.add(pip);
      }

      // Woven Ephod apron + golden Choshev belt
      const ephodGeo = geo.lathe('kg-ephod', [
        [0.245, -0.26], [0.218, -0.02], [0.205, 0.18],
      ], 14);
      const ephod = new THREE.Mesh(ephodGeo, mats.argaman);
      ephod.scale.set(1.04, 1, 0.75);
      torso.add(ephod);

      const belt = new THREE.Mesh(geo.torus(0.208, 0.028, 6, 16), mats.gold);
      belt.rotation.x = Math.PI / 2;
      belt.scale.set(1.04, 0.74, 1);
      belt.position.y = 0.17;
      torso.add(belt);

      // Gleaming Choshen HaMishpat + 12 distinct gemstones + golden chains to shoulder Avnei Shoham
      const choshen = new THREE.Mesh(geo.box(0.22, 0.22, 0.036), mats.gold);
      choshen.position.set(0, 0.37, 0.156);
      torso.add(choshen);

      const gemGeo = geo.box(0.038, 0.032, 0.018);
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
          const gem = new THREE.Mesh(gemGeo, mats.gems[r * 3 + c]!);
          gem.position.set((c - 1) * 0.062, 0.44 - r * 0.048, 0.178);
          torso.add(gem);
        }
      }
      for (const s of [-1, 1]) {
        const clasp = new THREE.Mesh(geo.box(0.068, 0.038, 0.078), mats.gold);
        clasp.position.set(s * 0.145, 0.585, 0.02);
        torso.add(clasp);
        const chain = new THREE.Mesh(geo.cyl(0.008, 0.008, 0.15, 6), mats.gold);
        chain.position.set(s * 0.11, 0.51, 0.12);
        chain.rotation.z = s * -0.22;
        chain.rotation.x = 0.42;
        torso.add(chain);
      }
    } else if (isKohenLavan) {
      const sashMat = dress === 'kohen_gadol_lavan' ? mats.linenWhite : mats.argaman;
      const avnet = new THREE.Mesh(geo.cyl(0.194, 0.198, 0.13, 14), sashMat);
      avnet.scale.set(1.04, 1, 0.74);
      avnet.position.y = 0.17;
      torso.add(avnet);
      if (dress === 'kohen') {
        const stripe = new THREE.Mesh(geo.torus(0.198, 0.014, 6, 14), mats.tekheles);
        stripe.rotation.x = Math.PI / 2;
        stripe.scale.set(1.04, 0.74, 1);
        stripe.position.y = 0.17;
        torso.add(stripe);
      }
    } else if (isLevi) {
      const sash = new THREE.Mesh(geo.cyl(0.192, 0.196, 0.1, 12), mats.mantleBlue);
      sash.scale.set(1.04, 1, 0.74);
      sash.position.y = 0.16;
      torso.add(sash);
    } else {
      // Historical civilian mantles, curved Tallit shoulder drape & tekheles tzitzis
      if (dress === 'civilian_sheni') {
        for (const s of [-1, 1]) {
          const clavus = new THREE.Mesh(geo.box(0.022, 0.92, 0.018), mats.argaman);
          clavus.position.set(s * 0.088, 0.04, 0.142);
          torso.add(clavus);
        }
      }
      const cloakMat = dress === 'civilian_sheni'
        ? mats.linenWhite
        : dress === 'civilian_rishon'
          ? mats.linenWarm
          : dress === 'civilian_ezra'
            ? mats.mantleOchre
            : dress === 'civilian_mishkan'
              ? mats.tekheles
              : mats.linenWarm;
      // Curved draped Tallit / Simlah shawl flowing organically across the left shoulder & back
      const shawlGeo = geo.tube('tallit-shawl', [
        [-0.14, 0.08, 0.15], [0.06, 0.34, 0.16], [0.15, 0.56, 0.04], [0.13, 0.25, -0.16], [0.16, -0.32, -0.15],
      ], 0.075, 14, 7);
      const shawl = new THREE.Mesh(shawlGeo, cloakMat);
      torso.add(shawl);

      const belt = new THREE.Mesh(geo.cyl(0.192, 0.196, 0.072, 12), mats.wood);
      belt.scale.set(1.04, 1, 0.74);
      belt.position.y = 0.14;
      torso.add(belt);
      for (const s of [-1, 1]) {
        const tz = new THREE.Mesh(geo.cyl(0.01, 0.016, 0.16, 6), mats.tekheles);
        tz.position.set(s * 0.22, -0.64, 0.06);
        torso.add(tz);
      }
    }
  }

  // Smooth articulated sleeves + sculpted forearms & hands
  const sleeveGeo = geo.capsule(0.052, 0.42, 4, 8);
  const makeArm = (xOff: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 0.50, 0);
    const sleeveMat = isKohenGadolZahav ? mats.tekheles : tunicMat;
    const upperArm = new THREE.Mesh(sleeveGeo, sleeveMat);
    upperArm.position.y = -0.24;
    arm.add(upperArm);
    const hand = new THREE.Mesh(geo.capsule(0.036, 0.055, 4, 7), mats.skin);
    hand.position.set(0, -0.51, 0.02);
    arm.add(hand);
    torso.add(arm);
    return arm;
  };
  const leftArm = makeArm(0.205);
  const rightArm = makeArm(-0.205);

  const handHold = new THREE.Group();
  handHold.position.set(0, -0.52, 0.11);
  rightArm.add(handHold);

  const shoulderHold = new THREE.Group();
  shoulderHold.position.set(-0.16, 0.68, 0.02);
  torso.add(shoulderHold);

  // Contoured anatomical Head + Neck + Facial Features + Layered Beard & Payos
  const head = new THREE.Group();
  head.position.y = 0.62;
  torso.add(head);

  const headLathe = geo.lathe('human-head', [
    [0.054, -0.02], [0.056, 0.05], [0.072, 0.09], [0.092, 0.15], [0.096, 0.21], [0.088, 0.26], [0.055, 0.295], [0.0, 0.305],
  ], 14);
  const cranium = new THREE.Mesh(headLathe, mats.skin);
  cranium.scale.set(0.95, 1, 1.06);
  head.add(cranium);

  // Expressive eyes, subtle brow & nose bridge
  for (const s of [-1, 1]) {
    const sclera = new THREE.Mesh(geo.sphere(0.015, 6, 5), mats.eyeWhite);
    sclera.position.set(s * 0.034, 0.19, 0.092);
    head.add(sclera);
    const pupil = new THREE.Mesh(geo.sphere(0.01, 6, 5), mats.eyeDark);
    pupil.position.set(s * 0.034, 0.19, 0.101);
    head.add(pupil);
    // Natural ears
    const ear = new THREE.Mesh(geo.capsule(0.016, 0.03, 3, 6), mats.skin);
    ear.position.set(s * 0.092, 0.175, 0.0);
    head.add(ear);
  }
  const nose = new THREE.Mesh(geo.cone(0.016, 0.044, 6), mats.skinNose);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.162, 0.106);
  head.add(nose);

  const beardMat = elder ? mats.hairGrey : mats.hairDark;
  // Sculpted natural full beard tapering along chin & cheeks + subtle payos
  const beardGeo = geo.lathe('human-beard', [
    [0.0, 0.04], [0.052, 0.065], [0.086, 0.115], [0.092, 0.155], [0.076, 0.175],
  ], 12);
  const beard = new THREE.Mesh(beardGeo, beardMat);
  beard.scale.set(0.96, 1, 1.08);
  beard.position.set(0, -0.005, 0.014);
  head.add(beard);

  for (const s of [-1, 1]) {
    const payah = new THREE.Mesh(geo.capsule(0.013, 0.07, 3, 6), beardMat);
    payah.position.set(s * 0.082, 0.155, 0.035);
    head.add(payah);
  }

  // Headwear (Halachic or Era-Accurate)
  if (isFrumModern) {
    // Classic contoured Borsalino black felt hat with curved brim & tapered crown!
    const hatGeo = geo.lathe('frum-borsalino', [
      [0.185, 0.242], [0.16, 0.236], [0.105, 0.245], [0.098, 0.345], [0.072, 0.365], [0.0, 0.358],
    ], 18);
    const hat = new THREE.Mesh(hatGeo, mats.suitBlack);
    hat.scale.set(0.96, 1, 1.12);
    head.add(hat);
    const band = new THREE.Mesh(geo.cyl(0.103, 0.106, 0.026, 16), mats.suitLapel);
    band.scale.set(0.96, 1, 1.12);
    band.position.y = 0.262;
    head.add(band);
  } else if (isKohenGadolZahav) {
    const mitzGeo = geo.lathe('kg-mitznefes', [
      [0.098, 0.22], [0.125, 0.26], [0.132, 0.31], [0.115, 0.36], [0.06, 0.39], [0.0, 0.395],
    ], 14);
    head.add(new THREE.Mesh(mitzGeo, mats.linenWhite));
    const tzitz = new THREE.Mesh(geo.box(0.145, 0.04, 0.022), mats.gold);
    tzitz.position.set(0, 0.228, 0.102);
    head.add(tzitz);
  } else if (isKohenLavan) {
    const migGeo = geo.lathe('kohen-migbaas', [
      [0.096, 0.22], [0.116, 0.26], [0.112, 0.33], [0.088, 0.39], [0.03, 0.415], [0.0, 0.42],
    ], 14);
    head.add(new THREE.Mesh(migGeo, mats.linenWhite));
  } else if (dress === 'civilian_mishkan') {
    const clothGeo = geo.lathe('desert-cloth', [
      [0.145, 0.08], [0.125, 0.18], [0.112, 0.27], [0.085, 0.32], [0.0, 0.33],
    ], 12);
    const cloth = new THREE.Mesh(clothGeo, mats.linenWarm);
    cloth.position.z = -0.018;
    head.add(cloth);
    const cord = new THREE.Mesh(geo.torus(0.108, 0.016, 6, 14), mats.hairDark);
    cord.rotation.x = Math.PI / 2;
    cord.position.y = 0.268;
    head.add(cord);
  } else {
    const wrapMat = dress === 'civilian_rishon' ? mats.mantleOchre : mats.linenWarm;
    const sudarGeo = geo.lathe('sudar-wrap', [
      [0.102, 0.22], [0.122, 0.26], [0.118, 0.31], [0.082, 0.35], [0.0, 0.36],
    ], 14);
    head.add(new THREE.Mesh(sudarGeo, wrapMat));
  }

  return { root, leftLeg, rightLeg, leftArm, rightArm, torso, head, handHold, shoulderHold, wavePhase: 0 };
}

function animateCharacterWalk(
  rig: CharacterRig,
  stridePhase: number,
  speed: number,
  elapsed: number,
  bowAmount = 0,
  greetAmount = 0,
): void {
  const blend = THREE.MathUtils.clamp(speed / 2.6, 0, 1);
  const swing = Math.sin(stridePhase) * 0.52 * blend;
  rig.leftLeg.rotation.x = swing;
  rig.rightLeg.rotation.x = -swing;
  rig.leftArm.rotation.x = -swing * 0.68 - 0.08;
  rig.rightArm.rotation.x = greetAmount > 0.01
    ? THREE.MathUtils.lerp(swing * 0.68, -2.15 + Math.sin(elapsed * 12) * 0.25, greetAmount)
    : swing * 0.68 - 0.08;
  rig.rightArm.rotation.z = greetAmount > 0.01 ? -0.35 * greetAmount : 0;
  rig.torso.rotation.x = bowAmount * 0.72;
  rig.torso.position.y = 0.82 + Math.sin(elapsed * 2.1) * 0.01 * (1 - blend) + Math.abs(Math.sin(stridePhase)) * 0.03 * blend;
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
  return g;
}

/** True sculpted Yom Kippur goat (Se'ir) with slender barrel, curved horns, goatee & crimson wool ribbon (Yoma 4:2). */
function buildGoat(mats: WorldMats, geo: GeoPool, ribbonAt: 'horns' | 'neck'): THREE.Group {
  const g = new THREE.Group();
  const sh = new THREE.Mesh(geo.circle(0.42, 14), mats.contactShadow);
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

  // Crimson wool strip (Leshon Shel Zehoris — Yoma 4:2!)
  const ribbon = new THREE.Mesh(geo.torus(ribbonAt === 'horns' ? 0.08 : 0.095, 0.018, 6, 12), mats.crimson);
  ribbon.rotation.x = Math.PI / 2;
  ribbon.position.set(0, ribbonAt === 'horns' ? 0.34 : 0.10, ribbonAt === 'horns' ? 0.12 : 0.10);
  headGroup.add(ribbon);
  const ribbonTail = new THREE.Mesh(geo.box(0.03, 0.18, 0.012), mats.crimson);
  ribbonTail.position.set(0.06, ribbonAt === 'horns' ? 0.24 : 0.02, ribbonAt === 'horns' ? 0.12 : 0.15);
  headGroup.add(ribbonTail);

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
  return g;
}

/** Muscular contoured Bikkurim Gilded-Horn Ox with sweeping golden horns & olive wreath (Bikkurim 3:3). */
function buildGildedOx(mats: WorldMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const sh = new THREE.Mesh(geo.circle(0.95, 16), mats.contactShadow);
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

  // Sweeping gilded lyre-shaped horns (TubeGeometry!)
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(
      geo.tube(`ox-horn-${side}`, [
        [side * 0.14, 0.14, 0.14],
        [side * 0.34, 0.24, 0.18],
        [side * 0.42, 0.44, 0.22],
      ], 0.042, 12, 7),
      mats.gold,
    );
    headGroup.add(horn);
    const ear = new THREE.Mesh(geo.capsule(0.045, 0.14, 4, 6), mats.oxBrown);
    ear.position.set(side * 0.22, 0.06, 0.10);
    ear.rotation.z = side * -1.2;
    headGroup.add(ear);
  }

  // Olive-branch wreath crown between the golden horns
  const wreath = new THREE.Mesh(geo.torus(0.17, 0.05, 6, 14), mats.oliveLeaf);
  wreath.rotation.x = Math.PI / 2;
  wreath.position.set(0, 0.20, 0.16);
  headGroup.add(wreath);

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
  const puffGeo = geo.sphere(0.16, 7, 6);
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(puffGeo, mats.incenseWisp);
    p.position.set((i % 2 ? 0.06 : -0.06), 1.15 + i * 0.36, 0);
    p.scale.setScalar(0.8 + i * 0.28);
    plume.add(p);
  }
  return plume;
}

/** Sculpted cedar hurdle sheep-pen fence + straw bedding + water trough + 12 living sheep & lambs! */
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

  // Authentic bustling Paschal flock: 12 sculpted woolly sheep & lambs!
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
  for (const [variant, fx, fz, rot] of flock) {
    const animal = buildSheep(mats, geo, variant);
    animal.position.set(fx, 0, fz);
    animal.rotation.y = rot;
    g.add(animal);
  }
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

/** Stepped limestone Pilgrim Mikveh basin with divider wall (Chagigah 3:6). */
function buildMikvehPool(mats: WorldMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(geo.box(2.1, 0.42, 1.6), mats.stone);
  rim.position.y = 0.21;
  g.add(rim);
  const water = new THREE.Mesh(geo.box(1.75, 0.06, 1.25), mats.water);
  water.position.y = 0.41;
  g.add(water);
  // Low central stone step divider separating those descending impure vs ascending pure!
  const divider = new THREE.Mesh(geo.box(0.12, 0.18, 1.25), mats.stone);
  divider.position.set(0, 0.46, 0);
  g.add(divider);
  return g;
}

function buildBeaconMarker(mats: WorldMats, geo: GeoPool, isPrimary: boolean): { group: THREE.Group; ring: THREE.Mesh; diamond: THREE.Mesh } {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    geo.ring(isPrimary ? 0.95 : 0.62, isPrimary ? 1.18 : 0.78, 24),
    isPrimary ? mats.beaconGold : mats.beaconCyan,
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  group.add(ring);

  const diamond = new THREE.Mesh(
    geo.oct(isPrimary ? 0.22 : 0.14),
    isPrimary ? mats.beaconGold : mats.beaconCyan,
  );
  diamond.position.y = isPrimary ? 2.55 : 2.3;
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
): THREE.Group {
  const g = new THREE.Group();
  const civ = dressForCivilian(era);

  switch (kind) {
    case 'shepherd_pen':
      return buildShepherdFlockPen(mats, geo, civ);
    case 'chuldah_gatekeeper': {
      const gatekeeper = buildCharacter(mats, geo, 'levi', true);
      g.add(gatekeeper.root);
      const mk = buildMikvehPool(mats, geo);
      mk.scale.setScalar(0.68);
      mk.position.set(1.55, 0, 0.1);
      g.add(mk);
      break;
    }
    case 'chosamos_treasurer': {
      const yochanan = buildCharacter(mats, geo, 'kohen', true);
      yochanan.root.position.set(0, 0, -0.5);
      g.add(yochanan.root);
      const table = new THREE.Mesh(geo.box(1.6, 0.85, 0.72), mats.wood);
      table.position.set(0, 0.425, 0.38);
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
    case 'gate_watch_kohen': {
      const watch = buildCharacter(mats, geo, 'kohen');
      watch.rightArm.rotation.x = -1.2;
      g.add(watch.root);
      break;
    }
    case 'ketores_altar': {
      const coals = new THREE.Mesh(geo.sphere(0.16, 8, 6), mats.flameGlow);
      coals.scale.set(1.2, 0.4, 1.2);
      coals.position.y = 1.0;
      g.add(coals);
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
      const table = new THREE.Mesh(geo.box(1.85, 0.8, 0.78), mats.wood);
      table.position.set(0, 0.4, 0.35);
      g.add(table);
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
      ox.position.set(0.95, 0, 0.2);
      ox.rotation.y = -0.35;
      g.add(ox);
      const flutist = buildCharacter(mats, geo, 'levi', false);
      flutist.root.position.set(0.15, 0, 1.35);
      flutist.root.rotation.y = -0.25;
      flutist.rightArm.rotation.x = -1.25;
      flutist.leftArm.rotation.x = -1.15;
      const flute = new THREE.Mesh(geo.cyl(0.015, 0.015, 0.54, 6), mats.wood);
      flute.rotation.z = Math.PI / 2;
      flute.position.set(0.16, 0.06, 0.08);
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
      const segan = buildCharacter(mats, geo, 'kohen', true);
      g.add(segan.root);
      const kalpi = new THREE.Mesh(geo.box(0.45, 0.65, 0.45), mats.wood);
      kalpi.position.set(0, 0.325, 0.75);
      g.add(kalpi);
      const goatRight = buildGoat(mats, geo, 'neck');
      goatRight.position.set(-1.15, 0, 0.65);
      g.add(goatRight);
      const goatLeft = buildGoat(mats, geo, 'horns');
      goatLeft.position.set(1.15, 0, 0.65);
      g.add(goatLeft);
      break;
    }
    case 'yk_lavan_screen': {
      const screen = new THREE.Mesh(geo.box(2.4, 2.1, 0.05), mats.linenWhite);
      screen.position.set(0, 1.05, 0);
      g.add(screen);
      for (const s of [-1, 1]) {
        const k = buildCharacter(mats, geo, 'kohen');
        k.root.position.set(s * 1.25, 0, 0.12);
        g.add(k.root);
      }
      break;
    }
    case 'yk_devir_stone': {
      g.add(buildIncensePlume(mats, geo));
      break;
    }
    case 'yk_crimson_wool': {
      const whitened = props.has('wool_whitened');
      const strip = new THREE.Mesh(geo.box(0.24, 1.25, 0.06), whitened ? mats.woolWhiteGlow : mats.crimson);
      strip.position.set(0, 2.1, 0);
      g.add(strip);
      const witness = buildCharacter(mats, geo, 'kohen');
      witness.root.position.set(1.1, 0, 0.5);
      g.add(witness.root);
      break;
    }
    case 'shiloach_spring': {
      const kohen = buildCharacter(mats, geo, 'kohen');
      kohen.handHold.add(buildGoldenFlask(mats, geo));
      kohen.rightArm.rotation.x = -0.8;
      g.add(kohen.root);
      const pool = new THREE.Mesh(geo.circle(1.15, 16), mats.water);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0, 0.04, 1.25);
      g.add(pool);
      break;
    }
    case 'water_gate_trumpets': {
      const trumpetGeo = geo.cone(0.08, 0.65, 8);
      for (const s of [-1, 1]) {
        const k = buildCharacter(mats, geo, 'kohen');
        k.root.position.set(s * 0.8, 0, 0);
        const trumpet = new THREE.Mesh(trumpetGeo, mats.silver);
        trumpet.rotation.x = -Math.PI / 2;
        trumpet.position.set(0, 0.06, 0.35);
        k.handHold.add(trumpet);
        k.rightArm.rotation.x = -1.35;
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

function buildBystanderMesh(mats: WorldMats, geo: GeoPool, kind: BystanderKind, era: TempleEraId): { root: THREE.Group; rig?: CharacterRig } {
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
    kind === 'kohen' ? 'kohen' :
      kind === 'levi' || kind === 'trumpet_stand' ? 'levi' :
        dressForCivilian(era);
  const rig = buildCharacter(mats, geo, dress, kind === 'artisan');
  return { root: rig.root, rig };
}

// ---------------------------------------------------------------------------
// Pooled Tactile Particle System (Water, Coins, Sparks, Incense, Sound Rings)
// ---------------------------------------------------------------------------

interface LiveParticle {
  mesh: THREE.Mesh;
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

const GREET_REPLIES: readonly BilingualText[] = [
  { en: '“Shalom aleichem!”', he: '״שלום עליכם!״' },
  { en: '“Bruchim ha’ba’im!”', he: '״ברוכים הבאים!״' },
  { en: '“Chag Sameach!”', he: '״חג שמח!״' },
];

export function createPlaythroughWorld(): PlaythroughWorld {
  const group = new THREE.Group();
  group.name = 'PlaythroughWorld';
  const mats = createMaterials();
  const geo = new GeoPool();

  const actorsGroup = new THREE.Group();
  const roamGroup = new THREE.Group();
  const crumbsGroup = new THREE.Group();
  const fxGroup = new THREE.Group();
  const playerGroup = new THREE.Group();
  group.add(actorsGroup, roamGroup, crumbsGroup, fxGroup, playerGroup);

  // Pooled particle slots (24 reusable meshes, zero per-frame allocation)
  const particles: LiveParticle[] = [];
  const pDotGeo = geo.sphere(0.055, 6, 5);
  const pRingGeo = geo.ring(0.35, 0.48, 22);
  for (let i = 0; i < 24; i++) {
    const isRing = i >= 20;
    const m = new THREE.Mesh(isRing ? pRingGeo : pDotGeo, isRing ? mats.waveRing : mats.sparkGold);
    if (isRing) m.rotation.x = -Math.PI / 2;
    m.visible = false;
    fxGroup.add(m);
    particles.push({ mesh: m, vx: 0, vy: 0, vz: 0, gravity: 0, age: 99, life: 1, isRing });
  }

  const crumbMeshes: THREE.Mesh[] = [];
  const crumbGeo = geo.circle(0.22, 10);
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(crumbGeo, mats.crumbGold);
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    crumbsGroup.add(m);
    crumbMeshes.push(m);
  }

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
    readonly hitBox: THREE.Mesh;
    readonly beacon: { group: THREE.Group; ring: THREE.Mesh; diamond: THREE.Mesh };
    greetTimer: number;
    greetReply?: BilingualText;
  }

  interface Roamer {
    readonly rig: CharacterRig;
    readonly p0: readonly [number, number];
    readonly p1: readonly [number, number];
    phase: number;
    speed: number;
    greetTimer: number;
  }

  const nodes: LiveNode[] = [];
  const roamers: Roamer[] = [];
  let activeStationPos: Vec3 | null = null;
  let hoveredId: string | null = null;

  let playerRig: CharacterRig | null = null;
  let playerDressKey = '';
  let playerPropKey = '';
  let playerBowTimer = 0;
  let playerGreetTimer = 0;
  let followerLamb: THREE.Group | null = null;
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

  const clearActors = (): void => {
    for (const n of nodes) actorsGroup.remove(n.root);
    nodes.length = 0;
    for (const r of roamers) roamGroup.remove(r.rig.root);
    roamers.length = 0;
    activeStationPos = null;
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
        p.mesh.position.set(wx, wy + 1.45 + spawned * 0.15, wz);
        p.mesh.scale.setScalar(0.5);
        p.mesh.material = mats.waveRing;
        p.mesh.visible = true;
        p.age = -spawned * 0.16;
        p.life = 1.05;
        spawned++;
        if (spawned >= 3) break;
      }
      return;
    }

    const mat = kind === 'water'
      ? mats.waterDrop
      : kind === 'coin'
        ? mats.silver
        : kind === 'incense'
          ? mats.incenseWisp
          : kind === 'embers'
            ? mats.flameGlow
            : mats.sparkGold;
    const count = kind === 'incense' ? 10 : 14;
    let spawned = 0;
    for (const p of particles) {
      if (p.isRing) continue;
      const a = (spawned / count) * Math.PI * 2 + Math.random() * 0.4;
      const sp = kind === 'incense' ? 0.25 + Math.random() * 0.35 : 0.8 + Math.random() * 1.3;
      p.mesh.material = mat;
      p.mesh.position.set(wx + Math.cos(a) * 0.25, wy + (kind === 'coin' ? 1.15 : 0.95), wz + Math.sin(a) * 0.25);
      p.mesh.scale.setScalar(kind === 'incense' ? 2.6 : kind === 'coin' ? 0.75 : 1.0);
      p.mesh.visible = true;
      p.vx = Math.cos(a) * sp;
      p.vz = Math.sin(a) * sp;
      p.vy = kind === 'incense' ? 0.9 + Math.random() * 0.6 : kind === 'coin' ? 2.1 + Math.random() * 0.8 : 1.8 + Math.random() * 1.4;
      p.gravity = kind === 'incense' ? -0.15 : kind === 'embers' ? -0.4 : 4.6;
      p.age = 0;
      p.life = kind === 'incense' ? 1.5 : 0.85;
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
          n.greetReply = GREET_REPLIES[replied % GREET_REPLIES.length]!;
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

    while (playerGroup.children.length) playerGroup.remove(playerGroup.children[0]!);
    playerRig = buildCharacter(mats, geo, nextDress, role === 'kohen_gadol');
    playerGroup.add(playerRig.root);

    if (props.has('bikkurim_basket')) {
      playerRig.shoulderHold.add(buildBikkurimBasket(mats, geo));
    }
    if (props.has('shiloach_flask')) {
      playerRig.handHold.add(buildGoldenFlask(mats, geo));
    } else if (props.has('machtah') || props.has('ketores_bazach')) {
      playerRig.handHold.add(buildSilverMachtah(mats, geo));
    } else if (props.has('seal')) {
      playerRig.handHold.add(new THREE.Mesh(geo.cyl(0.06, 0.06, 0.03, 8), mats.mantleOchre));
    }

    if (props.has('lamb')) {
      if (!followerLamb) {
        followerLamb = buildSheep(mats, geo, 'valid_lamb');
        group.add(followerLamb);
        lambInitialized = false;
      }
      followerLamb.visible = true;
    } else if (followerLamb) {
      followerLamb.visible = false;
    }
  };

  const sync = (state: PlaythroughWorldState, standAt: (xAmos: number, zAmos: number) => Vec3): void => {
    clearActors();
    const meta = PLAYTHROUGH_META[state.specId];
    rebuildPlayer(meta.role, state.era, state.props);

    let stationAnchor: readonly [number, number] | null = null;
    if (!state.completed) {
      const layout = resolveStepLayout(state.specId, state.stepIdx, state.era);
      const interact = STEP_INTERACTIONS[state.specId][state.stepIdx]!;
      const posAmos = standAt(layout.stationAmos[0], layout.stationAmos[1]);
      activeStationPos = posAmos;
      stationAnchor = [posAmos[0], posAmos[2]];

      const root = new THREE.Group();
      root.position.set(posAmos[0] * AMAH, posAmos[1] * AMAH, posAmos[2] * AMAH);

      const actor = buildStationActor(mats, geo, interact.actorKind, state.era, state.props);
      root.add(actor);

      const animalHeads: THREE.Object3D[] = [];
      actor.traverse((obj) => { if (obj.name === 'animalHead') animalHeads.push(obj); });

      const beacon = buildBeaconMarker(mats, geo, true);
      root.add(beacon.group);

      const hitBox = new THREE.Mesh(geo.cyl(interact.actorKind === 'shepherd_pen' ? 2.4 : 1.35, interact.actorKind === 'shepherd_pen' ? 2.4 : 1.35, 2.7, 8), mats.invisibleHit);
      hitBox.position.y = 1.35;
      hitBox.userData.interactId = 'station';
      root.add(hitBox);

      actorsGroup.add(root);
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
        hitBox,
        beacon,
        greetTimer: 0,
      });
    }

    for (const b of getJourneyBystanders(state.specId, state.era)) {
      const posAmos = standAt(b.posAmos[0], b.posAmos[1]);
      const root = new THREE.Group();
      root.position.set(posAmos[0] * AMAH, posAmos[1] * AMAH, posAmos[2] * AMAH);
      if (b.facingYaw !== undefined) root.rotation.y = b.facingYaw;

      const built = buildBystanderMesh(mats, geo, b.kind, state.era);
      root.add(built.root);

      const beacon = buildBeaconMarker(mats, geo, false);
      root.add(beacon.group);

      const hitBox = new THREE.Mesh(geo.cyl(1.15, 1.15, 2.4, 8), mats.invisibleHit);
      hitBox.position.y = 1.2;
      hitBox.userData.interactId = b.id;
      root.add(hitBox);

      actorsGroup.add(root);
      nodes.push({
        info: {
          id: b.id,
          kind: 'bystander',
          name: b.name,
          verb: b.tactileAction
            ? b.tactileAction.label
            : b.kind === 'tablet'
              ? { en: 'Inspect', he: 'עיין בכתובת' }
              : { en: 'Speak with', he: 'שוחח עם' },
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

    // Spawn 3 living gently strolling pilgrims/Kohanim nearby so the plaza feels genuinely alive!
    if (stationAnchor) {
      const roamerDress: CharacterDress = meta.role === 'pilgrim' ? dressForCivilian(state.era) : 'kohen';
      const offsets: readonly [readonly [number, number], readonly [number, number], number][] = [
        [[14, 10], [-10, 14], 0.14],
        [[-16, -8], [10, -14], 0.11],
        [[18, -14], [14, 12], 0.12],
      ];
      for (let i = 0; i < offsets.length; i++) {
        const [d0, d1, spd] = offsets[i]!;
        const p0: readonly [number, number] = [stationAnchor[0] + d0[0], stationAnchor[1] + d0[1]];
        const p1: readonly [number, number] = [stationAnchor[0] + d1[0], stationAnchor[1] + d1[1]];
        const s0 = standAt(p0[0], p0[1]);
        const s1 = standAt(p1[0], p1[1]);
        // Only place roamer if both ends sit on valid similar floor height
        if (Math.abs(s0[1] - s1[1]) > 4.5) continue;
        const rig = buildCharacter(mats, geo, i === 1 && meta.role === 'pilgrim' ? 'levi' : roamerDress, i === 2);
        rig.root.position.set(s0[0] * AMAH, s0[1] * AMAH, s0[2] * AMAH);
        roamGroup.add(rig.root);
        roamers.push({ rig, p0: [s0[0], s0[2]], p1: [s1[0], s1[2]], phase: i * 1.9, speed: spd, greetTimer: 0 });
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
    const px = walker.feetAmos[0] * AMAH;
    const py = walker.feetAmos[1] * AMAH;
    const pz = walker.feetAmos[2] * AMAH;

    if (playerBowTimer > 0) playerBowTimer = Math.max(0, playerBowTimer - safeDt);
    if (playerGreetTimer > 0) playerGreetTimer = Math.max(0, playerGreetTimer - safeDt);
    if (lambHopBoost > 0) lambHopBoost = Math.max(0, lambHopBoost - safeDt);

    playerGroup.visible = walker.walking && walker.perspective === 'overhead';
    if (playerRig) {
      playerGroup.position.set(px, py, pz);
      playerGroup.rotation.y = walker.yaw + Math.PI;
      const bowAmt = playerBowTimer > 0 ? Math.sin((playerBowTimer / 1.15) * Math.PI) : 0;
      const greetAmt = playerGreetTimer > 0 ? Math.sin((playerGreetTimer / 1.2) * Math.PI) : 0;
      animateCharacterWalk(playerRig, walker.stridePhase, walker.speed, elapsed, bowAmt, greetAmt);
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
        const k = Math.min(1, Math.max(dt, 0.016) * 5.2);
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
      n.beacon.ring.scale.set(pulse, pulse, 1);
      n.beacon.diamond.rotation.y = elapsed * 1.6;
      n.beacon.diamond.position.y = (n.info.kind === 'station' ? 2.55 : 2.3) + Math.sin(elapsed * 2.8) * 0.12;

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
        n.root.rotation.y += diff * Math.min(1, Math.max(dt, 0.016) * 4.0);
      }
      if (n.rig) {
        const nearWave = d2 < 36 ? 0.35 : 0;
        const gAmt = n.greetTimer > 0 ? Math.min(1, n.greetTimer) : nearWave;
        animateCharacterWalk(n.rig, 0, 0, elapsed + idx, 0, gAmt);
      }
      // Subtle living grazing / nodding animation on sheep, goats & ox!
      for (let h = 0; h < n.animalHeads.length; h++) {
        const headObj = n.animalHeads[h]!;
        headObj.rotation.x = Math.max(0, Math.sin(elapsed * 0.9 + h * 1.7)) * 0.42;
        headObj.rotation.y = Math.sin(elapsed * 0.65 + h * 2.3) * 0.18;
      }
    }

    // Gently strolling ambient Temple pilgrims / Kohanim
    for (let i = 0; i < roamers.length; i++) {
      const r = roamers[i]!;
      if (r.greetTimer > 0) r.greetTimer = Math.max(0, r.greetTimer - safeDt);
      r.phase += safeDt * r.speed;
      const u = 0.5 - 0.5 * Math.cos(r.phase);
      const rx = THREE.MathUtils.lerp(r.p0[0], r.p1[0], u);
      const rz = THREE.MathUtils.lerp(r.p0[1], r.p1[1], u);
      const dirSign = Math.sin(r.phase) >= 0 ? 1 : -1;
      const tx = (r.p1[0] - r.p0[0]) * dirSign;
      const tz = (r.p1[1] - r.p0[1]) * dirSign;
      const groundY = r.rig.root.position.y;
      r.rig.root.position.set(rx * AMAH, groundY, rz * AMAH);
      r.rig.root.rotation.y = Math.atan2(tx, tz);
      const strideSpd = Math.abs(Math.sin(r.phase)) * 2.4;
      animateCharacterWalk(r.rig, elapsed * 4.5 + i * 2, strideSpd, elapsed, 0, r.greetTimer > 0 ? 0.85 : 0);
    }

    // Update tactile particles (zero allocations!)
    for (const p of particles) {
      if (!p.mesh.visible) continue;
      p.age += Math.max(dt, 0.016);
      if (p.age < 0) continue;
      if (p.age >= p.life) {
        p.mesh.visible = false;
        continue;
      }
      const frac = p.age / p.life;
      if (p.isRing) {
        const s = 0.5 + frac * 6.5;
        p.mesh.scale.setScalar(s);
        mats.waveRing.opacity = (1 - frac) * 0.65;
      } else {
        const stepDt = Math.max(dt, 0.016);
        p.vy -= p.gravity * stepDt;
        p.mesh.position.x += p.vx * stepDt;
        p.mesh.position.y += p.vy * stepDt;
        p.mesh.position.z += p.vz * stepDt;
        p.mesh.scale.multiplyScalar(0.985);
      }
    }

    // Cached golden floor breadcrumbs
    if (activeStationPos && walker.walking) {
      const bucket = Math.floor(elapsed * 4);
      const moved = Number.isNaN(lastCrumbX) || Math.hypot(walker.feetAmos[0] - lastCrumbX, walker.feetAmos[2] - lastCrumbZ) > 0.4;
      if (moved || bucket !== lastCrumbBucket) {
        lastCrumbX = walker.feetAmos[0];
        lastCrumbZ = walker.feetAmos[2];
        lastCrumbBucket = bucket;
        const dxA = activeStationPos[0] - walker.feetAmos[0];
        const dzA = activeStationPos[2] - walker.feetAmos[2];
        const distA = Math.hypot(dxA, dzA);
        const count = distA < 7 ? 0 : Math.min(crumbMeshes.length, Math.floor(distA / 6));
        const shift = (elapsed * 0.45) % 1;
        for (let i = 0; i < crumbMeshes.length; i++) {
          const m = crumbMeshes[i]!;
          if (i >= count) {
            m.visible = false;
            continue;
          }
          const frac = (i + 0.65 + shift) / (count + 0.5);
          if (frac >= 0.94 || frac <= 0.06) {
            m.visible = false;
            continue;
          }
          const cx = walker.feetAmos[0] + dxA * frac;
          const cz = walker.feetAmos[2] + dzA * frac;
          const groundPt = standAt(cx, cz);
          m.position.set(cx * AMAH, groundPt[1] * AMAH + 0.07, cz * AMAH);
          m.visible = true;
        }
      }
    } else if (!Number.isNaN(lastCrumbX)) {
      lastCrumbX = NaN;
      for (const m of crumbMeshes) m.visible = false;
    }

    if (rippleAge < 0.75) {
      rippleAge += Math.max(dt, 0.016);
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
    const out: ScreenCallout[] = [];
    for (const n of nodes) {
      const text = n.greetTimer > 0 && n.greetReply
        ? n.greetReply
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
      out.push({
        id: n.info.id,
        x: sx,
        y: sy,
        text,
        speaker: n.info.name,
        opacity: Math.min(1, Math.max(0.25, 1 - (dist / maxD) * 0.65)),
      });
      if (out.length >= 2) break;
    }
    return out;
  };

  const pickInteractable = (ndcX: number, ndcY: number, camera: THREE.Camera): InteractableInfo | null => {
    if (!nodes.length) return null;
    ndc.set(ndcX, ndcY);
    raycaster.setFromCamera(ndc, camera);
    const targets = nodes.map((n) => n.hitBox);
    const hits = raycaster.intersectObjects(targets, false);
    if (!hits.length) return null;
    const hitId = hits[0]!.object.userData.interactId as string | undefined;
    return nodes.find((n) => n.info.id === hitId)?.info ?? null;
  };

  const nearestInteractable = (feetAmos: Vec3): { info: InteractableInfo; distAmos: number } | null => {
    let best: { info: InteractableInfo; distAmos: number } | null = null;
    for (const n of nodes) {
      const d = Math.hypot(n.info.posAmos[0] - feetAmos[0], n.info.posAmos[2] - feetAmos[2]);
      if (d <= n.info.interactRadius && (!best || d < best.distAmos)) {
        best = { info: n.info, distAmos: d };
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
    for (const m of crumbMeshes) m.visible = false;
    for (const p of particles) p.mesh.visible = false;
    rippleMesh.visible = false;
  };

  return {
    group,
    sync,
    update,
    pickInteractable,
    nearestInteractable,
    getActiveStationPos: () => activeStationPos,
    triggerWalkRipple,
    triggerEffect,
    triggerPlayerGesture,
    getVisibleCallouts,
    setHovered(id) { hoveredId = id; },
    clear,
    dispose() {
      clear();
      geo.dispose();
      for (const m of mats.all) m.dispose();
    },
  };
}
