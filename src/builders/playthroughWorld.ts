/**
 * Live 3D Interactive World for Playthroughs ("Walk in Their Footsteps").
 *
 * Lazy-loaded strictly on demand when the user starts a playthrough (0 bytes at startup).
 * Renders:
 *  - Visible 3D Player Avatar (shown in Overhead mode) wearing halachically mandated
 *    Bigdei Kehunah / Bigdei Zahav / Bigdei Lavan OR era-appropriate civilian attire
 *    (including Modern-Day Frum Yom Tov dress in the Third Beis HaMikdash!).
 *  - Visible carried / following items earned during the journey (trotting white Paschal lamb,
 *    shoulder Bikkurim basket, golden Shiloach flask, silver machtah, golden ketores bazach, seal).
 *  - Live 3D interactive station NPCs, animals (Paschal sheep/ram, Yom Kippur goats with crimson
 *    thread, gilded-horn Bikkurim ox + flute player) & props + ambient talkable bystanders.
 *  - Miraculous whitening of the Yom Kippur crimson wool strip at the Ulam doorway.
 *  - Pooled shared BufferGeometries & materials, zero per-frame allocations, and movement-cached
 *    breadcrumb terrain queries for ultra-smooth low-end & mobile performance.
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

export interface PlaythroughWorldState {
  readonly specId: PlaythroughId;
  readonly era: TempleEraId;
  readonly stepIdx: number;
  readonly props: ReadonlySet<PlayerPropId>;
  readonly completed: boolean;
}

export interface PlaythroughWorld {
  readonly group: THREE.Group;
  sync(state: PlaythroughWorldState, standAt: (xAmos: number, zAmos: number) => Vec3): void;
  update(elapsed: number, dt: number, walker: WalkerState, standAt: (xAmos: number, zAmos: number) => Vec3): void;
  pickInteractable(ndcX: number, ndcY: number, camera: THREE.Camera): InteractableInfo | null;
  nearestInteractable(feetAmos: Vec3): { info: InteractableInfo; distAmos: number } | null;
  getActiveStationPos(): Vec3 | null;
  triggerWalkRipple(posAmos: Vec3): void;
  setHovered(id: string | null): void;
  clear(): void;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Shared Material Palette & Reusable Geometry Pool (0 leaks, minimal GPU buffers)
// ---------------------------------------------------------------------------

const GEM_HEX = [
  0xd83232, 0x3ea852, 0xe8b931,
  0x267956, 0x2a54b8, 0xdff0ff,
  0xe5862e, 0x8e56b5, 0x7a48a8,
  0x39b6b2, 0x2e829c, 0xc97b52,
] as const;

interface WorldMats {
  skin: THREE.MeshStandardMaterial;
  eyeDark: THREE.MeshBasicMaterial;
  hairDark: THREE.MeshStandardMaterial;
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
  stone: THREE.MeshStandardMaterial;
  suitBlack: THREE.MeshStandardMaterial;
  shirtWhite: THREE.MeshStandardMaterial;
  woolWhite: THREE.MeshStandardMaterial;
  woolCream: THREE.MeshStandardMaterial;
  woolBrown: THREE.MeshStandardMaterial;
  oxBrown: THREE.MeshStandardMaterial;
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
  invisibleHit: THREE.MeshBasicMaterial;
  gems: readonly THREE.MeshStandardMaterial[];
  all: readonly THREE.Material[];
}

function createMaterials(): WorldMats {
  const all: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => { all.push(m); return m; };
  const std = (color: number, roughness = 0.78, metalness = 0.04) => {
    const m = track(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
    m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' };
    return m;
  };
  const gems = GEM_HEX.map((c) => std(c, 0.18, 0.28));

  return {
    skin: std(0xc99672, 0.72),
    eyeDark: track(new THREE.MeshBasicMaterial({ color: 0x1b1410 })),
    hairDark: std(0x302116, 0.88),
    hairGrey: std(0xd8d3c9, 0.85),
    linenWhite: std(0xf5f1e6, 0.86),
    linenWarm: std(0xe8dfd0, 0.86),
    tekheles: std(0x21588d, 0.76),
    argaman: std(0x6d254b, 0.76),
    crimson: std(0xb32828, 0.72),
    woolWhiteGlow: track(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8e0, emissiveIntensity: 0.45, roughness: 0.6 })),
    gold: std(0xe0b646, 0.24, 0.88),
    silver: std(0xd5dae0, 0.22, 0.86),
    bronze: std(0x9b6d38, 0.36, 0.72),
    wood: std(0x754b2c, 0.84),
    stone: std(0xd8ccb4, 0.9),
    suitBlack: std(0x181a20, 0.78, 0.04),
    shirtWhite: std(0xfafaf8, 0.82),
    woolWhite: std(0xf2ede0, 0.94),
    woolCream: std(0xdccdb3, 0.94),
    woolBrown: std(0x7c6148, 0.94),
    oxBrown: std(0x6f4324, 0.84),
    oliveLeaf: std(0x4c7436, 0.78),
    water: track(new THREE.MeshStandardMaterial({ color: 0x3ba6c4, roughness: 0.14, metalness: 0.1, transparent: true, opacity: 0.86 })),
    beaconGold: track(new THREE.MeshBasicMaterial({ color: 0xf0c954, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })),
    beaconCyan: track(new THREE.MeshBasicMaterial({ color: 0x6ce8ee, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false })),
    crumbGold: track(new THREE.MeshBasicMaterial({ color: 0xf2cf62, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false })),
    rippleMat: track(new THREE.MeshBasicMaterial({ color: 0xf0c954, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })),
    contactShadow: track(new THREE.MeshBasicMaterial({ color: 0x090705, transparent: true, opacity: 0.32, depthWrite: false })),
    tunicMishkan: std(0xd4be96, 0.88),
    tunicShiloh: std(0x787451, 0.88),
    tunicRishon: std(0x883b3a, 0.82),
    tunicEzra: std(0x4a6375, 0.84),
    tunicSheni: std(0xebe3d3, 0.86),
    mantleOchre: std(0xb98d45, 0.86),
    mantleBlue: std(0x3f5e7a, 0.85),
    flameGlow: track(new THREE.MeshBasicMaterial({ color: 0xffb338 })),
    incenseWisp: track(new THREE.MeshBasicMaterial({ color: 0xf5eedc, transparent: true, opacity: 0.34, depthWrite: false })),
    invisibleHit: track(new THREE.MeshBasicMaterial({ visible: false })),
    gems,
    all,
  };
}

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

  dispose(): void {
    for (const g of this.cache.values()) g.dispose();
    this.cache.clear();
  }
}

// ---------------------------------------------------------------------------
// Character Builder (Halachic Bigdei Kehunah + Era-Accurate Civilian Dress)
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

/** Build a clean, expressive, animated 1.74 m human figure using pooled geometries. */
function buildCharacter(mats: WorldMats, geo: GeoPool, dress: CharacterDress, elder = false): CharacterRig {
  const root = new THREE.Group();
  const isFrumModern = dress === 'civilian_shlishi_frum';
  const isKohenGadolZahav = dress === 'kohen_gadol_zahav';
  const isKohenLavan = dress === 'kohen' || dress === 'kohen_gadol_lavan';
  const isLevi = dress === 'levi';

  const shadow = new THREE.Mesh(geo.circle(0.38, 16), mats.contactShadow);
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

  const makeLeg = (xOff: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.78, 0);
    const upperMat = isFrumModern ? mats.suitBlack : tunicMat;
    const thigh = new THREE.Mesh(geo.cyl(0.082, 0.068, 0.68, 10), upperMat);
    thigh.position.y = -0.34;
    leg.add(thigh);
    const foot = new THREE.Mesh(geo.box(0.09, 0.055, 0.2), mats.skin);
    foot.position.set(0, -0.74, 0.045);
    leg.add(foot);
    root.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(0.11);
  const rightLeg = makeLeg(-0.11);

  const torso = new THREE.Group();
  torso.position.y = 0.78;
  root.add(torso);

  if (isFrumModern) {
    // Modern-day frum Yom Tov attire: black suit jacket/kapote over crisp white dress shirt + dangling white tzitzis!
    const jacket = new THREE.Mesh(geo.cyl(0.21, 0.23, 0.72, 12), mats.suitBlack);
    jacket.scale.set(1.05, 1, 0.74);
    jacket.position.y = 0.28;
    torso.add(jacket);

    const shirtV = new THREE.Mesh(geo.box(0.14, 0.34, 0.06), mats.shirtWhite);
    shirtV.position.set(0, 0.44, 0.145);
    torso.add(shirtV);

    // Subtle dark jacket lapels framing the crisp white shirt
    for (const s of [-1, 1]) {
      const lapel = new THREE.Mesh(geo.box(0.045, 0.32, 0.03), mats.suitBlack);
      lapel.position.set(s * 0.075, 0.43, 0.165);
      lapel.rotation.z = s * 0.16;
      torso.add(lapel);
    }

    const collar = new THREE.Mesh(geo.cyl(0.1, 0.11, 0.08, 12), mats.shirtWhite);
    collar.position.y = 0.64;
    torso.add(collar);

    for (const side of [-1, 1]) {
      const tzitzis = new THREE.Mesh(geo.cyl(0.014, 0.022, 0.26, 6), mats.shirtWhite);
      tzitzis.position.set(side * 0.2, -0.08, 0.05);
      torso.add(tzitzis);
    }
  } else {
    const upper = new THREE.Mesh(geo.cyl(0.2, 0.22, 0.62, 12), tunicMat);
    upper.scale.set(1.04, 1, 0.72);
    upper.position.y = 0.31;
    torso.add(upper);

    const skirt = new THREE.Mesh(geo.cyl(0.22, 0.29, 0.68, 12), tunicMat);
    skirt.scale.set(1.04, 1, 0.78);
    skirt.position.y = -0.3;
    torso.add(skirt);

    if (isKohenGadolZahav) {
      const meil = new THREE.Mesh(geo.cyl(0.215, 0.28, 0.92, 12), mats.tekheles);
      meil.scale.set(1.05, 1, 0.76);
      meil.position.y = 0.06;
      torso.add(meil);

      const pipGeo = geo.sphere(0.026, 6, 5);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const pip = new THREE.Mesh(pipGeo, i % 2 === 0 ? mats.gold : mats.crimson);
        pip.position.set(Math.sin(a) * 0.285, -0.4, Math.cos(a) * 0.215);
        torso.add(pip);
      }

      const ephod = new THREE.Mesh(geo.cyl(0.228, 0.26, 0.56, 12), mats.argaman);
      ephod.scale.set(1.05, 1, 0.77);
      ephod.position.y = -0.02;
      torso.add(ephod);

      const ephodBelt = new THREE.Mesh(geo.torus(0.22, 0.032, 6, 16), mats.gold);
      ephodBelt.rotation.x = Math.PI / 2;
      ephodBelt.scale.set(1.04, 0.76, 1);
      ephodBelt.position.y = 0.22;
      torso.add(ephodBelt);

      const choshen = new THREE.Mesh(geo.box(0.24, 0.24, 0.045), mats.gold);
      choshen.position.set(0, 0.42, 0.165);
      torso.add(choshen);

      const gemGeo = geo.box(0.042, 0.036, 0.02);
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
          const gem = new THREE.Mesh(gemGeo, mats.gems[r * 3 + c]!);
          gem.position.set((c - 1) * 0.068, 0.495 - r * 0.052, 0.19);
          torso.add(gem);
        }
      }
      for (const s of [-1, 1]) {
        const clasp = new THREE.Mesh(geo.box(0.075, 0.045, 0.09), mats.gold);
        clasp.position.set(s * 0.16, 0.62, 0.02);
        torso.add(clasp);
      }
    } else if (isKohenLavan) {
      const sashMat = dress === 'kohen_gadol_lavan' ? mats.linenWhite : mats.argaman;
      const avnet = new THREE.Mesh(geo.cyl(0.225, 0.225, 0.14, 12), sashMat);
      avnet.scale.set(1.04, 1, 0.74);
      avnet.position.y = 0.24;
      torso.add(avnet);
      if (dress === 'kohen') {
        const stripe = new THREE.Mesh(geo.torus(0.228, 0.015, 6, 14), mats.tekheles);
        stripe.rotation.x = Math.PI / 2;
        stripe.scale.set(1.04, 0.74, 1);
        stripe.position.y = 0.24;
        torso.add(stripe);
      }
    } else if (isLevi) {
      const sash = new THREE.Mesh(geo.cyl(0.222, 0.222, 0.1, 12), mats.mantleBlue);
      sash.scale.set(1.04, 1, 0.74);
      sash.position.y = 0.22;
      torso.add(sash);
    } else {
      if (dress === 'civilian_sheni') {
        for (const s of [-1, 1]) {
          const clavus = new THREE.Mesh(geo.box(0.025, 0.92, 0.02), mats.argaman);
          clavus.position.set(s * 0.095, 0.08, 0.158);
          torso.add(clavus);
        }
        const tallit = new THREE.Mesh(geo.box(0.18, 0.72, 0.34), mats.linenWhite);
        tallit.position.set(0.14, 0.24, 0);
        tallit.rotation.z = -0.14;
        torso.add(tallit);
      } else if (dress === 'civilian_rishon' || dress === 'civilian_ezra' || dress === 'civilian_shiloh' || dress === 'civilian_mishkan') {
        const cloakMat = dress === 'civilian_rishon'
          ? mats.linenWarm
          : dress === 'civilian_ezra'
            ? mats.mantleOchre
            : dress === 'civilian_mishkan'
              ? mats.tekheles
              : mats.linenWarm;
        const drape = new THREE.Mesh(geo.box(0.16, 0.76, 0.32), cloakMat);
        drape.position.set(0.13, 0.22, 0);
        drape.rotation.z = -0.12;
        torso.add(drape);
      }
      for (const s of [-1, 1]) {
        const tz = new THREE.Mesh(geo.cyl(0.012, 0.018, 0.16, 6), mats.tekheles);
        tz.position.set(s * 0.22, -0.58, 0.06);
        torso.add(tz);
      }
      const belt = new THREE.Mesh(geo.cyl(0.222, 0.222, 0.075, 12), mats.wood);
      belt.scale.set(1.04, 1, 0.74);
      belt.position.y = 0.16;
      torso.add(belt);
    }
  }

  const makeArm = (xOff: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 0.56, 0);
    const sleeveMat = isKohenGadolZahav ? mats.tekheles : tunicMat;
    const upperArm = new THREE.Mesh(geo.cyl(0.068, 0.056, 0.52, 8), sleeveMat);
    upperArm.position.y = -0.26;
    arm.add(upperArm);
    const hand = new THREE.Mesh(geo.sphere(0.055, 7, 6), mats.skin);
    hand.position.y = -0.54;
    arm.add(hand);
    torso.add(arm);
    return arm;
  };
  const leftArm = makeArm(0.27);
  const rightArm = makeArm(-0.27);

  const handHold = new THREE.Group();
  handHold.position.set(0, -0.54, 0.12);
  rightArm.add(handHold);

  const shoulderHold = new THREE.Group();
  shoulderHold.position.set(-0.18, 0.72, 0.02);
  torso.add(shoulderHold);

  // Head + Facial Features + Beard + Period/Halachic Headwear
  const head = new THREE.Group();
  head.position.y = 0.78;
  torso.add(head);

  const skull = new THREE.Mesh(geo.sphere(0.135, 10, 8), mats.skin);
  skull.scale.set(0.95, 1.08, 1.0);
  head.add(skull);

  // Subtle expressive eyes & nose bridge so close-up 1st-person encounters feel alive
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(geo.sphere(0.015, 6, 5), mats.eyeDark);
    eye.position.set(s * 0.044, 0.025, 0.122);
    head.add(eye);
  }
  const nose = new THREE.Mesh(geo.box(0.024, 0.044, 0.03), mats.skin);
  nose.position.set(0, -0.002, 0.134);
  head.add(nose);

  const beardMat = elder ? mats.hairGrey : mats.hairDark;
  const beard = new THREE.Mesh(geo.sphere(0.115, 9, 7), beardMat);
  beard.scale.set(0.92, 0.95, 0.85);
  beard.position.set(0, -0.085, 0.055);
  head.add(beard);

  if (isFrumModern) {
    const brim = new THREE.Mesh(geo.cyl(0.22, 0.22, 0.018, 16), mats.suitBlack);
    brim.position.y = 0.095;
    head.add(brim);
    const crown = new THREE.Mesh(geo.cyl(0.132, 0.145, 0.13, 14), mats.suitBlack);
    crown.position.y = 0.165;
    head.add(crown);
    const ribbon = new THREE.Mesh(geo.cyl(0.146, 0.146, 0.024, 14), mats.hairDark);
    ribbon.position.y = 0.112;
    head.add(ribbon);
  } else if (isKohenGadolZahav) {
    const turban = new THREE.Mesh(geo.cyl(0.155, 0.145, 0.16, 12), mats.linenWhite);
    turban.position.y = 0.12;
    head.add(turban);
    const tzitz = new THREE.Mesh(geo.box(0.17, 0.048, 0.025), mats.gold);
    tzitz.position.set(0, 0.065, 0.138);
    head.add(tzitz);
  } else if (isKohenLavan) {
    const migbaas = new THREE.Mesh(geo.cyl(0.13, 0.15, 0.18, 12), mats.linenWhite);
    migbaas.position.y = 0.13;
    head.add(migbaas);
  } else if (dress === 'civilian_mishkan') {
    const cloth = new THREE.Mesh(geo.cyl(0.145, 0.18, 0.22, 10), mats.linenWarm);
    cloth.position.set(0, 0.04, -0.03);
    head.add(cloth);
    const cord = new THREE.Mesh(geo.torus(0.142, 0.02, 6, 14), mats.hairDark);
    cord.rotation.x = Math.PI / 2;
    cord.position.y = 0.095;
    head.add(cord);
  } else {
    const wrapMat = dress === 'civilian_rishon' ? mats.mantleOchre : mats.linenWarm;
    const sudar = new THREE.Mesh(geo.sphere(0.152, 10, 7, Math.PI * 2, Math.PI * 0.56), wrapMat);
    sudar.position.y = 0.055;
    head.add(sudar);
  }

  return { root, leftLeg, rightLeg, leftArm, rightArm, torso, head, handHold, shoulderHold };
}

function animateCharacterWalk(rig: CharacterRig, stridePhase: number, speed: number, elapsed: number): void {
  const blend = THREE.MathUtils.clamp(speed / 2.8, 0, 1);
  const swing = Math.sin(stridePhase) * 0.55 * blend;
  rig.leftLeg.rotation.x = swing;
  rig.rightLeg.rotation.x = -swing;
  rig.leftArm.rotation.x = -swing * 0.72;
  rig.rightArm.rotation.x = swing * 0.72;
  rig.torso.position.y = 0.78 + Math.sin(elapsed * 2.1) * 0.012 * (1 - blend) + Math.abs(Math.sin(stridePhase)) * 0.035 * blend;
}

// ---------------------------------------------------------------------------
// Sculpted Animals & Sacred Props (Pooled Geometries)
// ---------------------------------------------------------------------------

function buildSheep(mats: WorldMats, geo: GeoPool, variant: 'valid_lamb' | 'old_ram' | 'blemished'): THREE.Group {
  const g = new THREE.Group();
  const s = variant === 'old_ram' ? 1.24 : variant === 'blemished' ? 0.96 : 0.88;
  const woolMat = variant === 'valid_lamb' ? mats.woolWhite : variant === 'old_ram' ? mats.woolCream : mats.woolBrown;

  const sh = new THREE.Mesh(geo.circle(0.42, 12), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  sh.scale.setScalar(s);
  g.add(sh);

  const body = new THREE.Mesh(geo.sphere(0.32, 10, 8), woolMat);
  body.scale.set(0.88 * s, 0.92 * s, 1.38 * s);
  body.position.set(0, 0.52 * s, 0);
  g.add(body);

  const head = new THREE.Mesh(geo.sphere(0.15, 9, 7), variant === 'valid_lamb' ? mats.linenWarm : mats.woolBrown);
  head.scale.set(0.85 * s, 0.9 * s, 1.3 * s);
  head.position.set(0, 0.66 * s, 0.44 * s);
  g.add(head);

  const earGeo = geo.box(0.11, 0.04, 0.06);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, mats.woolCream);
    ear.scale.setScalar(s);
    ear.position.set(side * 0.14 * s, 0.68 * s, 0.39 * s);
    ear.rotation.z = side * -0.4;
    g.add(ear);
  }

  // Little wool tail
  const tail = new THREE.Mesh(geo.sphere(0.08, 6, 5), woolMat);
  tail.scale.setScalar(s);
  tail.position.set(0, 0.52 * s, -0.43 * s);
  g.add(tail);

  if (variant === 'old_ram') {
    const hornGeo = geo.torus(0.11, 0.025, 6, 10, Math.PI * 1.15);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, mats.mantleOchre);
      horn.position.set(side * 0.13, 0.86, 0.48);
      horn.rotation.y = side * 0.85;
      g.add(horn);
    }
  }

  const legGeo = geo.cyl(0.036, 0.028, 0.42, 6);
  for (const [lx, lz] of [[-0.14, 0.22], [0.14, 0.22], [-0.14, -0.22], [0.14, -0.22]] as const) {
    const leg = new THREE.Mesh(legGeo, mats.woolBrown);
    leg.scale.setScalar(s);
    leg.position.set(lx * s, 0.21 * s, lz * s);
    g.add(leg);
  }
  return g;
}

/** True sculpted Yom Kippur goat (Se'ir) with slender body, goatee beard, swept horns & crimson thread (Yoma 4:2). */
function buildGoat(mats: WorldMats, geo: GeoPool, ribbonAt: 'horns' | 'neck'): THREE.Group {
  const g = new THREE.Group();
  const sh = new THREE.Mesh(geo.circle(0.4, 12), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  g.add(sh);

  // Slender goat torso
  const body = new THREE.Mesh(geo.cyl(0.19, 0.2, 0.82, 10), mats.woolCream);
  body.rotation.x = Math.PI / 2;
  body.scale.set(0.86, 1, 1.04);
  body.position.set(0, 0.62, 0);
  g.add(body);

  // Erect neck & angular head
  const neck = new THREE.Mesh(geo.cyl(0.085, 0.11, 0.36, 8), mats.woolCream);
  neck.rotation.x = 0.45;
  neck.position.set(0, 0.78, 0.4);
  g.add(neck);

  const head = new THREE.Mesh(geo.box(0.14, 0.16, 0.28), mats.linenWarm);
  head.position.set(0, 0.94, 0.56);
  g.add(head);

  // Pointed goat chin beard (goatee)
  const goatee = new THREE.Mesh(geo.cone(0.04, 0.12, 6), mats.woolBrown);
  goatee.rotation.x = Math.PI;
  goatee.position.set(0, 0.82, 0.62);
  g.add(goatee);

  // Swept-back goat horns
  const hornGeo = geo.cone(0.028, 0.26, 6);
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(hornGeo, mats.wood);
    horn.position.set(s * 0.065, 1.09, 0.45);
    horn.rotation.x = -0.75;
    horn.rotation.z = s * -0.22;
    g.add(horn);
  }

  // Crimson wool thread (Leshon Shel Zehoris — tied to Azazel's horns, and to LaHashem's neck per Yoma 4:2!)
  const ribbon = new THREE.Mesh(geo.box(0.16, 0.032, 0.04), mats.crimson);
  if (ribbonAt === 'horns') {
    ribbon.position.set(0, 1.05, 0.48);
  } else {
    ribbon.position.set(0, 0.78, 0.48);
  }
  g.add(ribbon);

  // Upright little goat tail
  const tail = new THREE.Mesh(geo.cone(0.035, 0.14, 6), mats.woolCream);
  tail.rotation.x = -0.6;
  tail.position.set(0, 0.72, -0.44);
  g.add(tail);

  // 4 slender goat legs
  const legGeo = geo.cyl(0.032, 0.025, 0.56, 6);
  for (const [lx, lz] of [[-0.12, 0.3], [0.12, 0.3], [-0.12, -0.3], [0.12, -0.3]] as const) {
    const leg = new THREE.Mesh(legGeo, mats.woolBrown);
    leg.position.set(lx, 0.28, lz);
    g.add(leg);
  }
  return g;
}

function buildGildedOx(mats: WorldMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const sh = new THREE.Mesh(geo.circle(0.95, 14), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  g.add(sh);

  const body = new THREE.Mesh(geo.box(0.76, 0.72, 1.55), mats.oxBrown);
  body.position.set(0, 1.05, 0);
  g.add(body);

  const head = new THREE.Mesh(geo.box(0.42, 0.44, 0.52), mats.oxBrown);
  head.position.set(0, 1.24, 0.94);
  g.add(head);

  const hornGeo = geo.cone(0.055, 0.46, 8);
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(hornGeo, mats.gold);
    horn.position.set(side * 0.26, 1.52, 0.96);
    horn.rotation.z = side * -0.68;
    horn.rotation.x = 0.35;
    g.add(horn);
  }

  const wreath = new THREE.Mesh(geo.torus(0.18, 0.055, 6, 12), mats.oliveLeaf);
  wreath.rotation.x = Math.PI / 2;
  wreath.position.set(0, 1.5, 0.96);
  g.add(wreath);

  const legGeo = geo.cyl(0.07, 0.055, 0.75, 8);
  for (const [lx, lz] of [[-0.25, 0.54], [0.25, 0.54], [-0.25, -0.54], [0.25, -0.54]] as const) {
    const leg = new THREE.Mesh(legGeo, mats.oxBrown);
    leg.position.set(lx, 0.375, lz);
    g.add(leg);
  }
  return g;
}

function buildBikkurimBasket(mats: WorldMats, geo: GeoPool): THREE.Group {
  const g = new THREE.Group();
  const basket = new THREE.Mesh(geo.cyl(0.24, 0.16, 0.24, 10), mats.mantleOchre);
  basket.position.y = 0.12;
  g.add(basket);
  const rim = new THREE.Mesh(geo.torus(0.24, 0.025, 6, 14), mats.gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.24;
  g.add(rim);
  const fruitGeo = geo.sphere(0.065, 7, 5);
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
  const body = new THREE.Mesh(geo.sphere(0.11, 8, 6), mats.gold);
  body.scale.set(1, 1.35, 1);
  body.position.y = 0.14;
  g.add(body);
  const neck = new THREE.Mesh(geo.cyl(0.04, 0.055, 0.12, 8), mats.gold);
  neck.position.y = 0.29;
  g.add(neck);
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
    geo.oct(isPrimary ? 0.24 : 0.15),
    isPrimary ? mats.beaconGold : mats.beaconCyan,
  );
  diamond.position.y = isPrimary ? 2.55 : 2.3;
  group.add(diamond);
  return { group, ring, diamond };
}

// ---------------------------------------------------------------------------
// Station Diorama Builder (Interactive People, Animals & Surroundings)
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
    case 'shepherd_pen': {
      const shepherd = buildCharacter(mats, geo, civ, true);
      g.add(shepherd.root);
      const lambValid = buildSheep(mats, geo, 'valid_lamb');
      lambValid.position.set(1.15, 0, 0.65);
      lambValid.rotation.y = -0.6;
      g.add(lambValid);
      const oldRam = buildSheep(mats, geo, 'old_ram');
      oldRam.position.set(-1.25, 0, 0.4);
      oldRam.rotation.y = 0.5;
      g.add(oldRam);
      const blemished = buildSheep(mats, geo, 'blemished');
      blemished.position.set(0.35, 0, -1.15);
      blemished.rotation.y = 2.1;
      g.add(blemished);
      break;
    }
    case 'chuldah_gatekeeper': {
      const gatekeeper = buildCharacter(mats, geo, 'levi', true);
      g.add(gatekeeper.root);
      const basin = new THREE.Mesh(geo.cyl(0.65, 0.55, 0.58, 12), mats.stone);
      basin.position.set(1.3, 0.29, 0.2);
      g.add(basin);
      const water = new THREE.Mesh(geo.circle(0.56, 12), mats.water);
      water.rotation.x = -Math.PI / 2;
      water.position.set(1.3, 0.59, 0.2);
      g.add(water);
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
      const table = new THREE.Mesh(geo.box(1.6, 0.8, 0.72), mats.wood);
      table.position.set(0, 0.4, 0.35);
      g.add(table);
      const b1 = buildBikkurimBasket(mats, geo);
      b1.position.set(-0.35, 0.8, 0.35);
      g.add(b1);
      const b2 = buildBikkurimBasket(mats, geo);
      b2.position.set(0.35, 0.8, 0.35);
      g.add(b2);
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
      // Flute player walking beside the gilded ox (Bikkurim 3:3!)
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
      // Two identical Yom Kippur goats (Se'irim) with crimson threads (Yoma 4:2)!
      const goatRight = buildGoat(mats, geo, 'neck');
      goatRight.position.set(-1.1, 0, 0.6);
      g.add(goatRight);
      const goatLeft = buildGoat(mats, geo, 'horns');
      goatLeft.position.set(1.1, 0, 0.6);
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
      // Miraculously turns from crimson to snow-white upon solving Step 4 (Yoma 6:8)!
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
      const flask = buildGoldenFlask(mats, geo);
      kohen.handHold.add(flask);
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

function buildBystanderMesh(mats: WorldMats, geo: GeoPool, kind: BystanderKind, era: TempleEraId): THREE.Group {
  if (kind === 'tablet') {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(geo.box(0.95, 1.35, 0.22), mats.stone);
    plinth.position.y = 0.675;
    g.add(plinth);
    const inlay = new THREE.Mesh(geo.box(0.76, 0.72, 0.24), mats.linenWarm);
    inlay.position.y = 0.84;
    g.add(inlay);
    return g;
  }
  const dress: CharacterDress =
    kind === 'kohen' ? 'kohen' :
      kind === 'levi' ? 'levi' :
        dressForCivilian(era);
  return buildCharacter(mats, geo, dress, kind === 'artisan').root;
}

// ---------------------------------------------------------------------------
// Controller Implementation (Zero Per-Frame Allocations)
// ---------------------------------------------------------------------------

export function createPlaythroughWorld(): PlaythroughWorld {
  const group = new THREE.Group();
  group.name = 'PlaythroughWorld';
  const mats = createMaterials();
  const geo = new GeoPool();

  const actorsGroup = new THREE.Group();
  const crumbsGroup = new THREE.Group();
  const playerGroup = new THREE.Group();
  group.add(actorsGroup, crumbsGroup, playerGroup);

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
    readonly hitBox: THREE.Mesh;
    readonly beacon: { group: THREE.Group; ring: THREE.Mesh; diamond: THREE.Mesh };
  }

  const nodes: LiveNode[] = [];
  let activeStationPos: Vec3 | null = null;
  let hoveredId: string | null = null;

  let playerRig: CharacterRig | null = null;
  let playerDressKey = '';
  let playerPropKey = '';
  let followerLamb: THREE.Group | null = null;
  const lambWorldPos = new THREE.Vector3();
  const lambGoalScratch = new THREE.Vector3();
  let lambInitialized = false;

  // Cached breadcrumb state so we never run 16× WalkGround.stand() when standing still!
  let lastCrumbX = NaN;
  let lastCrumbZ = NaN;
  let lastCrumbBucket = -1;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const clearActors = (): void => {
    for (const n of nodes) actorsGroup.remove(n.root);
    nodes.length = 0;
    activeStationPos = null;
    lastCrumbX = NaN;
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

    if (!state.completed) {
      const layout = resolveStepLayout(state.specId, state.stepIdx, state.era);
      const interact = STEP_INTERACTIONS[state.specId][state.stepIdx]!;
      const posAmos = standAt(layout.stationAmos[0], layout.stationAmos[1]);
      activeStationPos = posAmos;

      const root = new THREE.Group();
      root.position.set(posAmos[0] * AMAH, posAmos[1] * AMAH, posAmos[2] * AMAH);

      root.add(buildStationActor(mats, geo, interact.actorKind, state.era, state.props));

      const beacon = buildBeaconMarker(mats, geo, true);
      root.add(beacon.group);

      const hitBox = new THREE.Mesh(geo.cyl(1.35, 1.35, 2.7, 8), mats.invisibleHit);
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
        hitBox,
        beacon,
      });
    }

    for (const b of getJourneyBystanders(state.specId, state.era)) {
      const posAmos = standAt(b.posAmos[0], b.posAmos[1]);
      const root = new THREE.Group();
      root.position.set(posAmos[0] * AMAH, posAmos[1] * AMAH, posAmos[2] * AMAH);
      if (b.facingYaw !== undefined) root.rotation.y = b.facingYaw;

      root.add(buildBystanderMesh(mats, geo, b.kind, state.era));

      const beacon = buildBeaconMarker(mats, geo, false);
      root.add(beacon.group);

      const hitBox = new THREE.Mesh(geo.cyl(1.1, 1.1, 2.4, 8), mats.invisibleHit);
      hitBox.position.y = 1.2;
      hitBox.userData.interactId = b.id;
      root.add(hitBox);

      actorsGroup.add(root);
      nodes.push({
        info: {
          id: b.id,
          kind: 'bystander',
          name: b.name,
          verb: b.kind === 'tablet'
            ? { en: 'Inspect', he: 'עיין בכתובת' }
            : { en: 'Speak with', he: 'שוחח עם' },
          posAmos,
          interactRadius: 8.5,
          bystander: b,
        },
        root,
        hitBox,
        beacon,
      });
    }
  };

  const update = (
    elapsed: number,
    dt: number,
    walker: WalkerState,
    standAt: (xAmos: number, zAmos: number) => Vec3,
  ): void => {
    const px = walker.feetAmos[0] * AMAH;
    const py = walker.feetAmos[1] * AMAH;
    const pz = walker.feetAmos[2] * AMAH;

    playerGroup.visible = walker.walking && walker.perspective === 'overhead';
    if (playerRig) {
      playerGroup.position.set(px, py, pz);
      playerGroup.rotation.y = walker.yaw + Math.PI;
      animateCharacterWalk(playerRig, walker.stridePhase, walker.speed, elapsed);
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
      const hop = walker.speed > 0.25 ? Math.abs(Math.sin(walker.stridePhase * 1.4)) * 0.08 : 0;
      followerLamb.position.set(lambWorldPos.x, lambWorldPos.y + hop, lambWorldPos.z);
      followerLamb.rotation.y = walker.yaw + Math.PI;
    }

    for (const n of nodes) {
      const isHover = hoveredId === n.info.id;
      const pulse = 1 + Math.sin(elapsed * 3.2) * 0.09 + (isHover ? 0.16 : 0);
      n.beacon.ring.scale.set(pulse, pulse, 1);
      n.beacon.diamond.rotation.y = elapsed * 1.6;
      n.beacon.diamond.position.y = (n.info.kind === 'station' ? 2.55 : 2.3) + Math.sin(elapsed * 2.8) * 0.12;
      const dx = px - n.root.position.x;
      const dz = pz - n.root.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 225 && d2 > 0.25 && n.info.bystander?.kind !== 'tablet') {
        const targetYaw = Math.atan2(dx, dz);
        const diff = THREE.MathUtils.euclideanModulo(targetYaw - n.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
        n.root.rotation.y += diff * Math.min(1, Math.max(dt, 0.016) * 4.0);
      }
    }

    // Recompute breadcrumb ground elevation ONLY when walker moves >0.4 amos or every ~0.25s phase bucket!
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
    setHovered(id) { hoveredId = id; },
    clear,
    dispose() {
      clear();
      geo.dispose();
      for (const m of mats.all) m.dispose();
    },
  };
}
