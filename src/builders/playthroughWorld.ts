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
 *  - Live 3D interactive station NPCs, animals & props + ambient talkable bystanders.
 *  - Subtle golden ground beacon ring, hovering marker, breadcrumb dots & click-to-walk ripple.
 *  - Direct 3D raycast picking for hovering/clicking NPCs & objects.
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
// Shared Material Palette (lightweight, PBR-friendly, no shadow bloat)
// ---------------------------------------------------------------------------

interface WorldMats {
  skin: THREE.MeshStandardMaterial;
  hairDark: THREE.MeshStandardMaterial;
  hairGrey: THREE.MeshStandardMaterial;
  linenWhite: THREE.MeshStandardMaterial;
  linenWarm: THREE.MeshStandardMaterial;
  tekheles: THREE.MeshStandardMaterial;
  argaman: THREE.MeshStandardMaterial;
  crimson: THREE.MeshStandardMaterial;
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
  contactShadow: THREE.MeshBasicMaterial;
  tunicMishkan: THREE.MeshStandardMaterial;
  tunicShiloh: THREE.MeshStandardMaterial;
  tunicRishon: THREE.MeshStandardMaterial;
  tunicEzra: THREE.MeshStandardMaterial;
  tunicSheni: THREE.MeshStandardMaterial;
  mantleOchre: THREE.MeshStandardMaterial;
  mantleBlue: THREE.MeshStandardMaterial;
  flameGlow: THREE.MeshBasicMaterial;
}

function createMaterials(): WorldMats {
  const std = (color: number, roughness = 0.78, metalness = 0.04) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return {
    skin: std(0xc99672, 0.72),
    hairDark: std(0x302116, 0.88),
    hairGrey: std(0xd8d3c9, 0.85),
    linenWhite: std(0xf5f1e6, 0.86),
    linenWarm: std(0xe8dfd0, 0.86),
    tekheles: std(0x21588d, 0.76),
    argaman: std(0x6d254b, 0.76),
    crimson: std(0xb32828, 0.72),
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
    water: new THREE.MeshStandardMaterial({ color: 0x3ba6c4, roughness: 0.14, metalness: 0.1, transparent: true, opacity: 0.86 }),
    beaconGold: new THREE.MeshBasicMaterial({ color: 0xf0c954, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
    beaconCyan: new THREE.MeshBasicMaterial({ color: 0x6ce8ee, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false }),
    crumbGold: new THREE.MeshBasicMaterial({ color: 0xf2cf62, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false }),
    contactShadow: new THREE.MeshBasicMaterial({ color: 0x090705, transparent: true, opacity: 0.32, depthWrite: false }),
    tunicMishkan: std(0xd4be96, 0.88),
    tunicShiloh: std(0x787451, 0.88),
    tunicRishon: std(0x883b3a, 0.82),
    tunicEzra: std(0x4a6375, 0.84),
    tunicSheni: std(0xebe3d3, 0.86),
    mantleOchre: std(0xb98d45, 0.86),
    mantleBlue: std(0x3f5e7a, 0.85),
    flameGlow: new THREE.MeshBasicMaterial({ color: 0xffb338 }),
  };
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

/** Build a clean, expressive, animated 1.74 m human figure with halachic or era-accurate dress. */
function buildCharacter(mats: WorldMats, dress: CharacterDress, elder = false): CharacterRig {
  const root = new THREE.Group();
  const isFrumModern = dress === 'civilian_shlishi_frum';
  const isKohenGadolZahav = dress === 'kohen_gadol_zahav';
  const isKohenLavan = dress === 'kohen' || dress === 'kohen_gadol_lavan';
  const isLevi = dress === 'levi';

  // Soft contact shadow disc on floor
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.38, 18), mats.contactShadow);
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

  // Legs (animated in walk cycle; barefoot per Berachos 9:5 & Avodah halachah)
  const makeLeg = (xOff: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.78, 0);
    const upperMat = isFrumModern ? mats.suitBlack : tunicMat;
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.068, 0.68, 10), upperMat);
    thigh.position.y = -0.34;
    leg.add(thigh);
    // Bare foot
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.2), mats.skin);
    foot.position.set(0, -0.74, 0.045);
    leg.add(foot);
    root.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(0.11);
  const rightLeg = makeLeg(-0.11);

  // Torso group
  const torso = new THREE.Group();
  torso.position.y = 0.78;
  root.add(torso);

  if (isFrumModern) {
    // Modern-day frum Yom Tov attire: black suit jacket/kapote over crisp white dress shirt + dangling white tzitzis!
    const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.72, 14), mats.suitBlack);
    jacket.scale.set(1.05, 1, 0.74);
    jacket.position.y = 0.28;
    torso.add(jacket);

    // Crisp white collared shirt visible in front V-opening
    const shirtV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.06), mats.shirtWhite);
    shirtV.position.set(0, 0.44, 0.145);
    torso.add(shirtV);

    // White collar band
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.08, 12), mats.shirtWhite);
    collar.position.y = 0.64;
    torso.add(collar);

    // Dangling white tzitzis strings on both hips
    for (const side of [-1, 1]) {
      const tzitzis = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.26, 6), mats.shirtWhite);
      tzitzis.position.set(side * 0.2, -0.08, 0.05);
      torso.add(tzitzis);
    }
  } else {
    // Robe / Kesones / Chaluk
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.62, 14), tunicMat);
    upper.scale.set(1.04, 1, 0.72);
    upper.position.y = 0.31;
    torso.add(upper);

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.29, 0.68, 14), tunicMat);
    skirt.scale.set(1.04, 1, 0.78);
    skirt.position.y = -0.3;
    torso.add(skirt);

    // Era-specific / Halachic overlays
    if (isKohenGadolZahav) {
      // Sky-blue Tekheles Me'il robe
      const meil = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.28, 0.92, 14), mats.tekheles);
      meil.scale.set(1.05, 1, 0.76);
      meil.position.y = 0.06;
      torso.add(meil);

      // Alternating golden bells & crimson pomegranates around Me'il hem
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const pip = new THREE.Mesh(
          new THREE.SphereGeometry(0.026, 8, 6),
          i % 2 === 0 ? mats.gold : mats.crimson,
        );
        pip.position.set(Math.sin(a) * 0.285, -0.4, Math.cos(a) * 0.215);
        torso.add(pip);
      }

      // Woven Ephod apron (gold & argaman)
      const ephod = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.26, 0.56, 12), mats.argaman);
      ephod.scale.set(1.05, 1, 0.77);
      ephod.position.y = -0.02;
      torso.add(ephod);
      const ephodBelt = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 8, 18), mats.gold);
      ephodBelt.rotation.x = Math.PI / 2;
      ephodBelt.scale.set(1.04, 0.76, 1);
      ephodBelt.position.y = 0.22;
      torso.add(ephodBelt);

      // Golden Choshen HaMishpat breastplate with 12 distinct gemstone pips!
      const choshen = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.045), mats.gold);
      choshen.position.set(0, 0.42, 0.165);
      torso.add(choshen);
      const gemColors = [0xd83232, 0x3ea852, 0xe8b931, 0x267956, 0x2a54b8, 0xdff0ff, 0xe5862e, 0x8e56b5, 0x7a48a8, 0x39b6b2, 0x2e829c, 0xc97b52];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
          const gem = new THREE.Mesh(
            new THREE.BoxGeometry(0.042, 0.036, 0.02),
            new THREE.MeshStandardMaterial({ color: gemColors[r * 3 + c]!, roughness: 0.18, metalness: 0.25 }),
          );
          gem.position.set((c - 1) * 0.068, 0.495 - r * 0.052, 0.19);
          torso.add(gem);
        }
      }
      // Two golden Avnei Shoham shoulder clasps
      for (const s of [-1, 1]) {
        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.045, 0.09), mats.gold);
        clasp.position.set(s * 0.16, 0.62, 0.02);
        torso.add(clasp);
      }
    } else if (isKohenLavan) {
      // Avnet sash: pure white for Kohen Gadol Bigdei Lavan, colorful woven sash for Kohen Hedyot
      const sashMat = dress === 'kohen_gadol_lavan' ? mats.linenWhite : mats.argaman;
      const avnet = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.14, 14), sashMat);
      avnet.scale.set(1.04, 1, 0.74);
      avnet.position.y = 0.24;
      torso.add(avnet);
      if (dress === 'kohen') {
        const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.015, 6, 16), mats.tekheles);
        stripe.rotation.x = Math.PI / 2;
        stripe.scale.set(1.04, 0.74, 1);
        stripe.position.y = 0.24;
        torso.add(stripe);
      }
    } else if (isLevi) {
      const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.222, 0.222, 0.1, 12), mats.mantleBlue);
      sash.scale.set(1.04, 1, 0.74);
      sash.position.y = 0.22;
      torso.add(sash);
    } else {
      // Historical civilian mantles, clavi stripes & tekheles tzitzis!
      if (dress === 'civilian_sheni') {
        // Cave-of-Letters twin vertical purple-brown clavi stripes + white Tallit over left shoulder
        for (const s of [-1, 1]) {
          const clavus = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.92, 0.02), mats.argaman);
          clavus.position.set(s * 0.095, 0.08, 0.158);
          torso.add(clavus);
        }
        const tallit = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.34), mats.linenWhite);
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
        const drape = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.76, 0.32), cloakMat);
        drape.position.set(0.13, 0.22, 0);
        drape.rotation.z = -0.12;
        torso.add(drape);
      }
      // Tekheles-tipped corner tzitzis on historical pilgrims
      for (const s of [-1, 1]) {
        const tz = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.16, 6), mats.tekheles);
        tz.position.set(s * 0.22, -0.58, 0.06);
        torso.add(tz);
      }
      // Waist girdle
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.222, 0.222, 0.075, 12), mats.wood);
      belt.scale.set(1.04, 1, 0.74);
      belt.position.y = 0.16;
      torso.add(belt);
    }
  }

  // Arms
  const makeArm = (xOff: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 0.56, 0);
    const sleeveMat = isKohenGadolZahav ? mats.tekheles : tunicMat;
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.52, 10), sleeveMat);
    upperArm.position.y = -0.26;
    arm.add(upperArm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mats.skin);
    hand.position.y = -0.54;
    arm.add(hand);
    torso.add(arm);
    return arm;
  };
  const leftArm = makeArm(0.27);
  const rightArm = makeArm(-0.27);

  // Attachment points for carried props (right hand + right shoulder)
  const handHold = new THREE.Group();
  handHold.position.set(0, -0.54, 0.12);
  rightArm.add(handHold);

  const shoulderHold = new THREE.Group();
  shoulderHold.position.set(-0.18, 0.72, 0.02);
  torso.add(shoulderHold);

  // Head + Beard + Period/Halachic Headwear
  const head = new THREE.Group();
  head.position.y = 0.78;
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), mats.skin);
  skull.scale.set(0.95, 1.08, 1.0);
  head.add(skull);

  const beardMat = elder ? mats.hairGrey : mats.hairDark;
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), beardMat);
  beard.scale.set(0.92, 0.95, 0.85);
  beard.position.set(0, -0.085, 0.055);
  head.add(beard);

  if (isFrumModern) {
    // Modern frum Yom Tov black hat (brimmed Borsalino over black kipah!)
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.018, 18), mats.suitBlack);
    brim.position.y = 0.095;
    head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.145, 0.13, 16), mats.suitBlack);
    crown.position.y = 0.165;
    head.add(crown);
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.146, 0.024, 16), mats.hairDark);
    ribbon.position.y = 0.112;
    head.add(ribbon);
  } else if (isKohenGadolZahav) {
    // Mitznefes linen turban + gleaming golden Tzitz forehead plate
    const turban = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.145, 0.16, 14), mats.linenWhite);
    turban.position.y = 0.12;
    head.add(turban);
    const tzitz = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.048, 0.025), mats.gold);
    tzitz.position.set(0, 0.065, 0.138);
    head.add(tzitz);
  } else if (isKohenLavan) {
    // Migba'as / Mitznefes white linen turban
    const migbaas = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.18, 14), mats.linenWhite);
    migbaas.position.y = 0.13;
    head.add(migbaas);
  } else if (dress === 'civilian_mishkan') {
    // Desert headcloth draped down neck with dark woven cord headband
    const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.18, 0.22, 12), mats.linenWarm);
    cloth.position.set(0, 0.04, -0.03);
    head.add(cloth);
    const cord = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.02, 8, 16), mats.hairDark);
    cord.rotation.x = Math.PI / 2;
    cord.position.y = 0.095;
    head.add(cord);
  } else {
    // Sudar / Tzanif wrapped linen/cloth cap
    const wrapMat = dress === 'civilian_rishon' ? mats.mantleOchre : mats.linenWarm;
    const sudar = new THREE.Mesh(new THREE.SphereGeometry(0.152, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), wrapMat);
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
  // Gentle breathing when idle
  rig.torso.position.y = 0.78 + Math.sin(elapsed * 2.1) * 0.012 * (1 - blend) + Math.abs(Math.sin(stridePhase)) * 0.035 * blend;
}

// ---------------------------------------------------------------------------
// Sculpted Animals & Sacred Props
// ---------------------------------------------------------------------------

function buildSheep(mats: WorldMats, variant: 'valid_lamb' | 'old_ram' | 'blemished'): THREE.Group {
  const g = new THREE.Group();
  const s = variant === 'old_ram' ? 1.24 : variant === 'blemished' ? 0.96 : 0.88;
  const woolMat = variant === 'valid_lamb' ? mats.woolWhite : variant === 'old_ram' ? mats.woolCream : mats.woolBrown;

  const sh = new THREE.Mesh(new THREE.CircleGeometry(0.42 * s, 14), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  g.add(sh);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32 * s, 12, 10), woolMat);
  body.scale.set(0.88, 0.92, 1.38);
  body.position.set(0, 0.52 * s, 0);
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15 * s, 10, 8), variant === 'valid_lamb' ? mats.linenWarm : mats.woolBrown);
  head.scale.set(0.85, 0.9, 1.3);
  head.position.set(0, 0.66 * s, 0.44 * s);
  g.add(head);

  // Floppy ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.11 * s, 0.04 * s, 0.06 * s), mats.woolCream);
    ear.position.set(side * 0.14 * s, 0.68 * s, 0.39 * s);
    ear.rotation.z = side * -0.4;
    g.add(ear);
  }

  // Curved horns for the 2-year ram!
  if (variant === 'old_ram') {
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 12, Math.PI * 1.15), mats.mantleOchre);
      horn.position.set(side * 0.13, 0.86, 0.48);
      horn.rotation.y = side * 0.85;
      g.add(horn);
    }
  }

  // 4 slender legs
  for (const [lx, lz] of [[-0.14, 0.22], [0.14, 0.22], [-0.14, -0.22], [0.14, -0.22]] as const) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036 * s, 0.028 * s, 0.42 * s, 6), mats.woolBrown);
    leg.position.set(lx * s, 0.21 * s, lz * s);
    g.add(leg);
  }

  return g;
}

function buildGildedOx(mats: WorldMats): THREE.Group {
  const g = new THREE.Group();
  const sh = new THREE.Mesh(new THREE.CircleGeometry(0.95, 16), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.015;
  g.add(sh);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 1.55), mats.oxBrown);
  body.position.set(0, 1.05, 0);
  g.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.52), mats.oxBrown);
  head.position.set(0, 1.24, 0.94);
  g.add(head);

  // Gilded horns (Bikkurim 3:3!)
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.46, 8), mats.gold);
    horn.position.set(side * 0.26, 1.52, 0.96);
    horn.rotation.z = side * -0.68;
    horn.rotation.x = 0.35;
    g.add(horn);
  }
  // Olive-branch wreath crown on its head
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 8, 14), mats.oliveLeaf);
  wreath.rotation.x = Math.PI / 2;
  wreath.position.set(0, 1.5, 0.96);
  g.add(wreath);

  for (const [lx, lz] of [[-0.25, 0.54], [0.25, 0.54], [-0.25, -0.54], [0.25, -0.54]] as const) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.75, 8), mats.oxBrown);
    leg.position.set(lx, 0.375, lz);
    g.add(leg);
  }
  return g;
}

function buildBikkurimBasket(mats: WorldMats): THREE.Group {
  const g = new THREE.Group();
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.24, 12), mats.mantleOchre);
  basket.position.y = 0.12;
  g.add(basket);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 16), mats.gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.24;
  g.add(rim);
  // Overflowing Seven Species (grapes, figs, pomegranates, golden wheat)
  const fruits: readonly [number, number, number, THREE.Material][] = [
    [-0.08, 0.28, 0.06, mats.crimson],
    [0.09, 0.29, 0.05, mats.argaman],
    [0.0, 0.31, -0.07, mats.oliveLeaf],
    [-0.09, 0.27, -0.06, mats.gold],
    [0.08, 0.28, -0.05, mats.crimson],
    [0.0, 0.33, 0.03, mats.argaman],
  ];
  for (const [fx, fy, fz, m] of fruits) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), m);
    f.position.set(fx, fy, fz);
    g.add(f);
  }
  return g;
}

function buildGoldenFlask(mats: WorldMats): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mats.gold);
  body.scale.set(1, 1.35, 1);
  body.position.y = 0.14;
  g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.12, 8), mats.gold);
  neck.position.y = 0.29;
  g.add(neck);
  return g;
}

function buildSilverMachtah(mats: WorldMats): THREE.Group {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8), mats.silver);
  handle.rotation.x = Math.PI / 2;
  handle.position.z = 0.18;
  g.add(handle);
  const pan = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.26), mats.silver);
  pan.position.set(0, 0, 0.5);
  g.add(pan);
  const embers = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mats.flameGlow);
  embers.scale.set(1.1, 0.45, 1.1);
  embers.position.set(0, 0.03, 0.5);
  g.add(embers);
  return g;
}

function buildBeaconMarker(mats: WorldMats, isPrimary: boolean): { group: THREE.Group; ring: THREE.Mesh; diamond: THREE.Mesh } {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(isPrimary ? 0.95 : 0.62, isPrimary ? 1.18 : 0.78, 28),
    isPrimary ? mats.beaconGold : mats.beaconCyan,
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  group.add(ring);

  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(isPrimary ? 0.24 : 0.15, 0),
    isPrimary ? mats.beaconGold : mats.beaconCyan,
  );
  diamond.position.y = isPrimary ? 2.55 : 2.3;
  group.add(diamond);
  return { group, ring, diamond };
}

// ---------------------------------------------------------------------------
// Station Diorama Builder (Interactive People, Animals & Surroundings)
// ---------------------------------------------------------------------------

function buildStationActor(mats: WorldMats, kind: StationActorKind, era: TempleEraId): THREE.Group {
  const g = new THREE.Group();
  const civ = dressForCivilian(era);

  switch (kind) {
    case 'shepherd_pen': {
      const shepherd = buildCharacter(mats, civ, true);
      shepherd.root.position.set(0, 0, 0);
      g.add(shepherd.root);
      // 3 selectable Paschal sheep right next to the shepherd!
      const lambValid = buildSheep(mats, 'valid_lamb');
      lambValid.position.set(1.15, 0, 0.65);
      lambValid.rotation.y = -0.6;
      g.add(lambValid);
      const oldRam = buildSheep(mats, 'old_ram');
      oldRam.position.set(-1.25, 0, 0.4);
      oldRam.rotation.y = 0.5;
      g.add(oldRam);
      const blemished = buildSheep(mats, 'blemished');
      blemished.position.set(0.35, 0, -1.15);
      blemished.rotation.y = 2.1;
      g.add(blemished);
      break;
    }
    case 'chuldah_gatekeeper': {
      const gatekeeper = buildCharacter(mats, 'levi', true);
      g.add(gatekeeper.root);
      // Stone mikveh / washing basin beside him
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.55, 0.58, 12), mats.stone);
      basin.position.set(1.3, 0.29, 0.2);
      g.add(basin);
      const water = new THREE.Mesh(new THREE.CircleGeometry(0.56, 12), mats.water);
      water.rotation.x = -Math.PI / 2;
      water.position.set(1.3, 0.59, 0.2);
      g.add(water);
      break;
    }
    case 'chosamos_treasurer': {
      const yochanan = buildCharacter(mats, 'kohen', true);
      yochanan.root.position.set(0, 0, -0.5);
      g.add(yochanan.root);
      // Wooden Chosamos seal table with 4 stamped clay seals & coin bowls
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.85, 0.72), mats.wood);
      table.position.set(0, 0.425, 0.38);
      g.add(table);
      for (let i = 0; i < 4; i++) {
        const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), mats.mantleOchre);
        seal.position.set(-0.45 + i * 0.3, 0.87, 0.38);
        g.add(seal);
      }
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.1, 10), mats.silver);
      bowl.position.set(0.55, 0.9, 0.35);
      g.add(bowl);
      break;
    }
    case 'azarah_kohen': {
      const kohen1 = buildCharacter(mats, 'kohen');
      g.add(kohen1.root);
      // Pointed-bottom silver mizrak!
      const mizrak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 10), mats.silver);
      mizrak.rotation.x = Math.PI;
      mizrak.position.set(0, 0.04, 0.16);
      kohen1.handHold.add(mizrak);
      kohen1.rightArm.rotation.x = -0.85;
      // Second Kohen in the line
      const kohen2 = buildCharacter(mats, 'kohen');
      kohen2.root.position.set(-1.2, 0, -0.45);
      kohen2.root.rotation.y = 0.3;
      g.add(kohen2.root);
      break;
    }
    case 'chaburah_elder': {
      const elder = buildCharacter(mats, civ, true);
      g.add(elder.root);
      const companion = buildCharacter(mats, civ, false);
      companion.root.position.set(1.05, 0, -0.35);
      companion.root.rotation.y = -0.4;
      g.add(companion.root);
      break;
    }
    case 'kiyor_basin': {
      // Interactive Kiyor attendant Kohen standing beside the real Kiyor
      const helper = buildCharacter(mats, 'kohen');
      helper.root.position.set(1.1, 0, 0.4);
      helper.root.rotation.y = -0.5;
      g.add(helper.root);
      break;
    }
    case 'payis_memuneh': {
      const memuneh = buildCharacter(mats, 'kohen', true);
      memuneh.rightArm.rotation.x = -1.1;
      g.add(memuneh.root);
      // Circle of 4 Kohanim extending one finger!
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 1.3 + 0.5;
        const k = buildCharacter(mats, 'kohen');
        k.root.position.set(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5);
        k.root.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
        k.rightArm.rotation.x = -0.95;
        g.add(k.root);
      }
      break;
    }
    case 'gate_watch_kohen': {
      const watch = buildCharacter(mats, 'kohen');
      watch.rightArm.rotation.x = -1.2;
      g.add(watch.root);
      break;
    }
    case 'ketores_altar': {
      // Subtle glowing coals dish beside the golden incense altar
      const coals = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mats.flameGlow);
      coals.scale.set(1.2, 0.4, 1.2);
      coals.position.y = 1.0;
      g.add(coals);
      break;
    }
    case 'ulam_birkas': {
      for (const side of [-1, 1]) {
        const k = buildCharacter(mats, 'kohen');
        k.root.position.set(0, 0, side * 1.15);
        k.root.rotation.y = Math.PI / 2;
        k.leftArm.rotation.x = -2.4;
        k.rightArm.rotation.x = -2.4;
        g.add(k.root);
      }
      break;
    }
    case 'bikkurim_stand': {
      const farmer = buildCharacter(mats, civ, true);
      farmer.root.position.set(0, 0, -0.45);
      g.add(farmer.root);
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.72), mats.wood);
      table.position.set(0, 0.4, 0.35);
      g.add(table);
      const b1 = buildBikkurimBasket(mats);
      b1.position.set(-0.35, 0.8, 0.35);
      g.add(b1);
      const b2 = buildBikkurimBasket(mats);
      b2.position.set(0.35, 0.8, 0.35);
      g.add(b2);
      break;
    }
    case 'gilded_ox_artisan': {
      const artisan = buildCharacter(mats, civ, false);
      artisan.root.position.set(-1.1, 0, 0);
      artisan.root.rotation.y = 0.5;
      g.add(artisan.root);
      const ox = buildGildedOx(mats);
      ox.position.set(0.95, 0, 0.2);
      ox.rotation.y = -0.35;
      g.add(ox);
      break;
    }
    case 'bikkurim_nikanor': {
      const levi = buildCharacter(mats, 'levi');
      g.add(levi.root);
      break;
    }
    case 'bikkurim_kohen': {
      const kohen = buildCharacter(mats, 'kohen', true);
      kohen.leftArm.rotation.x = -0.7;
      kohen.rightArm.rotation.x = -0.7;
      g.add(kohen.root);
      break;
    }
    case 'yk_segan_goats': {
      const segan = buildCharacter(mats, 'kohen', true);
      g.add(segan.root);
      // Wooden Kalpi urn
      const kalpi = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 0.45), mats.wood);
      kalpi.position.set(0, 0.325, 0.75);
      g.add(kalpi);
      // Two identical goats on right & left
      const g1 = buildSheep(mats, 'valid_lamb');
      g1.position.set(-1.1, 0, 0.6);
      g.add(g1);
      const g2 = buildSheep(mats, 'valid_lamb');
      g2.position.set(1.1, 0, 0.6);
      g.add(g2);
      break;
    }
    case 'yk_lavan_screen': {
      // Pure white linen privacy curtain held by two Kohanim
      const screen = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.1, 0.05), mats.linenWhite);
      screen.position.set(0, 1.05, 0);
      g.add(screen);
      for (const s of [-1, 1]) {
        const k = buildCharacter(mats, 'kohen');
        k.root.position.set(s * 1.25, 0, 0.12);
        g.add(k.root);
      }
      break;
    }
    case 'yk_devir_stone': {
      // Soft ambient incense glow marker in front of Aron / Even HaShtiyah
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mats.beaconGold);
      glow.position.y = 0.9;
      g.add(glow);
      break;
    }
    case 'yk_crimson_wool': {
      // Crimson wool strip hanging above doorway level
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.25, 0.06), mats.crimson);
      strip.position.set(0, 2.1, 0);
      g.add(strip);
      const witness = buildCharacter(mats, 'kohen');
      witness.root.position.set(1.1, 0, 0.5);
      g.add(witness.root);
      break;
    }
    case 'shiloach_spring': {
      const kohen = buildCharacter(mats, 'kohen');
      const flask = buildGoldenFlask(mats);
      kohen.handHold.add(flask);
      kohen.rightArm.rotation.x = -0.8;
      g.add(kohen.root);
      // Shiloach spring pool
      const pool = new THREE.Mesh(new THREE.CircleGeometry(1.15, 18), mats.water);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0, 0.04, 1.25);
      g.add(pool);
      break;
    }
    case 'water_gate_trumpets': {
      for (const s of [-1, 1]) {
        const k = buildCharacter(mats, 'kohen');
        k.root.position.set(s * 0.8, 0, 0);
        const trumpet = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.65, 10), mats.silver);
        trumpet.rotation.x = -Math.PI / 2;
        trumpet.position.set(0, 0.06, 0.35);
        k.handHold.add(trumpet);
        k.rightArm.rotation.x = -1.35;
        g.add(k.root);
      }
      break;
    }
    case 'nisuch_sefalim': {
      // Two silver libation bowls (Sefalim) on the southwest corner!
      for (const s of [-0.28, 0.28]) {
        const sefel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.24, 12), mats.silver);
        sefel.position.set(s, 0.12, 0);
        g.add(sefel);
      }
      const k = buildCharacter(mats, 'kohen');
      k.root.position.set(0.9, 0, 0.4);
      g.add(k.root);
      break;
    }
    case 'torch_dancer': {
      const chasid = buildCharacter(mats, civ, true);
      chasid.leftArm.rotation.x = -1.8;
      chasid.rightArm.rotation.x = -1.9;
      for (const h of [chasid.handHold, chasid.leftArm]) {
        const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.5, 6), mats.wood);
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mats.flameGlow);
        flame.position.y = 0.28;
        torch.add(flame);
        if (h === chasid.leftArm) {
          torch.position.set(0, -0.58, 0.14);
        }
        h.add(torch);
      }
      g.add(chasid.root);
      break;
    }
  }

  return g;
}

function buildBystanderMesh(mats: WorldMats, kind: BystanderKind, era: TempleEraId): THREE.Group {
  if (kind === 'tablet') {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.22), mats.stone);
    plinth.position.y = 0.675;
    g.add(plinth);
    const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.24), mats.linenWarm);
    inlay.position.y = 0.84;
    g.add(inlay);
    return g;
  }
  const dress: CharacterDress =
    kind === 'kohen' ? 'kohen' :
      kind === 'levi' ? 'levi' :
        dressForCivilian(era);
  return buildCharacter(mats, dress, kind === 'artisan').root;
}

// ---------------------------------------------------------------------------
// Controller Implementation
// ---------------------------------------------------------------------------

export function createPlaythroughWorld(): PlaythroughWorld {
  const group = new THREE.Group();
  group.name = 'PlaythroughWorld';
  const mats = createMaterials();

  const actorsGroup = new THREE.Group();
  const crumbsGroup = new THREE.Group();
  const playerGroup = new THREE.Group();
  group.add(actorsGroup, crumbsGroup, playerGroup);

  // Subtle golden floor breadcrumbs (16 reusable discs)
  const crumbMeshes: THREE.Mesh[] = [];
  const crumbGeo = new THREE.CircleGeometry(0.22, 12);
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(crumbGeo, mats.crumbGold);
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    crumbsGroup.add(m);
    crumbMeshes.push(m);
  }

  // Click-to-walk ground ripple
  const rippleMesh = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.46, 24), mats.beaconGold.clone());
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

  // Player avatar & following lamb
  let playerRig: CharacterRig | null = null;
  let playerDressKey = '';
  let playerPropKey = '';
  let followerLamb: THREE.Group | null = null;
  const lambWorldPos = new THREE.Vector3();
  let lambInitialized = false;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const clearActors = (): void => {
    for (const n of nodes) {
      actorsGroup.remove(n.root);
    }
    nodes.length = 0;
    activeStationPos = null;
  };

  const rebuildPlayer = (role: PlayerRole, era: TempleEraId, props: ReadonlySet<PlayerPropId>): void => {
    const inLavan = props.has('bigdei_lavan');
    const nextDress = dressForRole(role, era, inLavan);
    const nextPropKey = [...props].sort().join(',');
    if (nextDress === playerDressKey && nextPropKey === playerPropKey && playerRig) return;
    playerDressKey = nextDress;
    playerPropKey = nextPropKey;

    while (playerGroup.children.length) playerGroup.remove(playerGroup.children[0]!);
    playerRig = buildCharacter(mats, nextDress, role === 'kohen_gadol');
    playerGroup.add(playerRig.root);

    // Attach visible carried items!
    if (props.has('bikkurim_basket')) {
      const basket = buildBikkurimBasket(mats);
      playerRig.shoulderHold.add(basket);
    }
    if (props.has('shiloach_flask')) {
      const flask = buildGoldenFlask(mats);
      playerRig.handHold.add(flask);
    } else if (props.has('machtah') || props.has('ketores_bazach')) {
      const shovel = buildSilverMachtah(mats);
      playerRig.handHold.add(shovel);
    } else if (props.has('seal')) {
      const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), mats.mantleOchre);
      playerRig.handHold.add(seal);
    }

    // Trotting white Paschal lamb following beside the player!
    if (props.has('lamb')) {
      if (!followerLamb) {
        followerLamb = buildSheep(mats, 'valid_lamb');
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

      const actor = buildStationActor(mats, interact.actorKind, state.era);
      root.add(actor);

      const beacon = buildBeaconMarker(mats, true);
      root.add(beacon.group);

      // Generous invisible click cylinder so clicking the NPC/station feels effortless
      const hitBox = new THREE.Mesh(
        new THREE.CylinderGeometry(1.35, 1.35, 2.7, 10),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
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

    // Ambient interactive bystanders & surroundings
    for (const b of getJourneyBystanders(state.specId, state.era)) {
      const posAmos = standAt(b.posAmos[0], b.posAmos[1]);
      const root = new THREE.Group();
      root.position.set(posAmos[0] * AMAH, posAmos[1] * AMAH, posAmos[2] * AMAH);
      if (b.facingYaw !== undefined) root.rotation.y = b.facingYaw;

      const mesh = buildBystanderMesh(mats, b.kind, state.era);
      root.add(mesh);

      const beacon = buildBeaconMarker(mats, false);
      root.add(beacon.group);

      const hitBox = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.1, 2.4, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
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

    // Player avatar: visible in Overhead mode, hidden in First-Person so camera never clips inside own head
    playerGroup.visible = walker.walking && walker.perspective === 'overhead';
    if (playerRig) {
      playerGroup.position.set(px, py, pz);
      // Camera forward is (-sin(yaw), -cos(yaw)); character local forward is +Z => rotation.y = yaw + PI
      playerGroup.rotation.y = walker.yaw + Math.PI;
      animateCharacterWalk(playerRig, walker.stridePhase, walker.speed, elapsed);
    }

    // Trotting white Paschal lamb beside/behind the player (visible in BOTH overhead and when glancing around in 1st person!)
    if (followerLamb && followerLamb.visible) {
      const rightX = Math.cos(walker.yaw);
      const rightZ = -Math.sin(walker.yaw);
      const backX = Math.sin(walker.yaw);
      const backZ = Math.cos(walker.yaw);
      const goalX = px + rightX * 0.95 + backX * 0.75;
      const goalZ = pz + rightZ * 0.95 + backZ * 0.75;
      if (!lambInitialized || lambWorldPos.distanceToSquared(new THREE.Vector3(goalX, py, goalZ)) > 400) {
        lambWorldPos.set(goalX, py, goalZ);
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

    // Animate NPC beacons, gentle turning toward player when close
    for (const n of nodes) {
      const isHover = hoveredId === n.info.id;
      const pulse = 1 + Math.sin(elapsed * 3.2) * 0.09 + (isHover ? 0.16 : 0);
      n.beacon.ring.scale.set(pulse, pulse, 1);
      n.beacon.diamond.rotation.y = elapsed * 1.6;
      n.beacon.diamond.position.y = (n.info.kind === 'station' ? 2.55 : 2.3) + Math.sin(elapsed * 2.8) * 0.12;
      // Gently turn NPCs to face the approaching player
      const dx = px - n.root.position.x;
      const dz = pz - n.root.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 225 && d2 > 0.25 && n.info.bystander?.kind !== 'tablet') {
        const targetYaw = Math.atan2(dx, dz);
        const diff = THREE.MathUtils.euclideanModulo(targetYaw - n.root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
        n.root.rotation.y += diff * Math.min(1, Math.max(dt, 0.016) * 4.0);
      }
    }

    // Subtle golden floor breadcrumbs leading from player toward the active station
    if (activeStationPos && walker.walking) {
      const dxA = activeStationPos[0] - walker.feetAmos[0];
      const dzA = activeStationPos[2] - walker.feetAmos[2];
      const distA = Math.hypot(dxA, dzA);
      const count = distA < 7 ? 0 : Math.min(crumbMeshes.length, Math.floor(distA / 6));
      for (let i = 0; i < crumbMeshes.length; i++) {
        const m = crumbMeshes[i]!;
        if (i >= count) {
          m.visible = false;
          continue;
        }
        const frac = ((i + 0.65 + ((elapsed * 0.45) % 1)) / (count + 0.5));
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
    } else {
      for (const m of crumbMeshes) m.visible = false;
    }

    // Click-to-walk ground ripple
    if (rippleAge < 0.75) {
      rippleAge += Math.max(dt, 0.016);
      const u = rippleAge / 0.75;
      const s = 0.6 + u * 2.2;
      rippleMesh.scale.set(s, s, 1);
      (rippleMesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.8;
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
      crumbGeo.dispose();
      Object.values(mats).forEach((m) => (m as THREE.Material).dispose());
    },
  };
}
