import * as THREE from 'three';
import type { ShittahOptions } from '../data/shittahDefaults';
import type { Kit } from './templeArchitecture';
import type { TempleEraId } from '../data/eras';

/** Divrei HaYamim I 24:7–18. Pinchas's three banks of eight use the same order. */
export const MISHMAROS = [
  'יהויריב', 'ידעיה', 'חרים', 'שעורים', 'מלכיה', 'מימין', 'הקוץ', 'אביה',
  'ישוע', 'שכניהו', 'אלישיב', 'יקים', 'חפה', 'ישבאב', 'בלגה', 'אמר',
  'חזיר', 'הפצץ', 'פתחיה', 'יחזקאל', 'יכין', 'גמול', 'דליהו', 'מעזיהו',
] as const;

export const CHALIFOS_WALL = { half: 3.2, depth: 0.6, height: 3.9 } as const;

/** Broad, straight cutting edge, a shallow taper on the spine and a squared end. */
function blade(nicked: boolean): THREE.BufferGeometry {
  const profile = new THREE.Shape().moveTo(-0.57, 0);
  if (nicked) profile.lineTo(-0.29, 0).lineTo(-0.26, 0.033).lineTo(-0.23, 0);
  profile.lineTo(0.2, 0).lineTo(0.2, 0.092).lineTo(-0.57, 0.064).closePath();
  return new THREE.ExtrudeGeometry(profile, { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.006);
}

function handle(): THREE.BufferGeometry {
  const grip = new THREE.Shape().moveTo(0.24, 0.02).lineTo(0.3, 0).lineTo(0.53, 0).lineTo(0.56, 0.03)
    .lineTo(0.56, 0.086).lineTo(0.53, 0.116).lineTo(0.3, 0.116).lineTo(0.24, 0.096).closePath();
  return new THREE.ExtrudeGeometry(grip, { depth: 0.088, bevelEnabled: false }).translate(0, 0, -0.044);
}

/** Three stacked chalafim in a cedar tray. Only the retired blades have a nick. */
function stack(kit: Kit, retired = false): void {
  kit.box('inCedar', -0.66, 0.66, 0, 0.055, -0.48, -0.065);
  for (const x of [-0.66, 0.615]) kit.box('inCedar', x, x + 0.045, 0.055, 0.144, -0.48, -0.065);
  // A notched cedar rest supports the long ends without letting the edges touch.
  kit.box('inCedar', -0.43, -0.36, 0.055, 0.32, -0.26, -0.2);
  for (let n = 0; n < 3; n++) {
    const y = 0.055 + n * 0.116;
    const x = n === 1 ? 0.035 : 0;
    kit.box('inCedar', -0.43, -0.36, Math.max(0.055, y - 0.01), y + 0.01, -0.2, -0.158);
    kit.stamp('inSilver', retired ? 'chalaf-nicked' : 'chalaf', () => blade(retired), [x, y + 0.01, -0.18]);
    kit.stamp('inCedar', 'chalaf-grip', handle, [x, y, -0.18]);
    kit.box('inBronze', x + 0.2, x + 0.24, y + 0.004, y + 0.112, -0.228, -0.132);
    for (const pin of [0.31, 0.49]) kit.stamp('inBronze', 'chalaf-pin',
      () => new THREE.CylinderGeometry(0.015, 0.015, 0.01, 6).rotateX(Math.PI / 2), [x + pin, y + 0.058, -0.134]);
  }
}

const GENIZAH = 'Beis HaChalifos Genizah';
const PLINTH = 'Beis HaChalifos plain plinth';

export function setChalifosMode(root: THREE.Object3D, mode: ShittahOptions['beisHaChalifosMode']): void {
  const coffer = root.getObjectByName(GENIZAH);
  if (!coffer) return;
  coffer.visible = mode === 'with_genizah';
  root.getObjectByName(PLINTH)!.visible = !coffer.visible;
}

/** Meleches Shlomo on Middos 4:7 reads Rambam, Klei HaMikdash 1:15 as referring
 * to this room. Illustrative closed coffer below the southern chalonos.
 * The cavity is hollow, so its contents survive the Kit's buried-face removal. */
function genizah(kit: Kit): void {
  kit.box('inShish', -0.92, 0.92, 0.12, 0.24, -0.6, 0);
  for (const x of [-0.92, 0.8]) kit.box('inShish', x, x + 0.12, 0.24, 0.82, -0.6, 0);
  kit.box('inCedar', -0.8, 0.8, 0.24, 0.82, -0.6, -0.53);
  kit.box('inCedar', -0.8, 0.8, 0.24, 0.82, -0.06, 0);
  kit.within([0, 0.24, 0], 0, () => stack(kit, true));
  kit.box('inCedar', -0.92, 0.92, 0.82, 0.96, -0.6, 0.035);
  for (const x of [-0.64, 0.54]) kit.box('inBronze', x, x + 0.1, 0.24, 0.96, 0, 0.065);
  kit.box('inBronze', -0.12, 0.12, 0.59, 0.89, 0, 0.06);
  kit.box('inGold', -0.05, 0.05, 0.64, 0.73, 0.06, 0.09);
}

/** A flush closure with staggered dressed stones over a continuous mortar bed. */
function sealBilgah(kit: Kit): void {
  kit.box('inDark', -0.675, 0.675, 0, 0.74, -0.54, -0.045);
  for (let course = 0; course < 3; course++) {
    const joints = course === 1 ? [-0.675, -0.36, 0.36, 0.675] : [-0.675, 0, 0.675];
    for (let i = 1; i < joints.length; i++) {
      kit.box('inShish', joints[i - 1]! + 0.009, joints[i]! - 0.009,
        course * 0.245 + 0.009, (course + 1) * 0.245 - 0.009, -0.045, 0);
    }
  }
}

type Era = Extract<TempleEraId, 'bayis_shlishi' | 'bayis_sheni' | 'bayis_sheni_ezra'>;

/** Middos 4:7, Rashi on Sukkah 56a. Reconstruct the 24 chalonos as three tiers
 * of four per wing, reading right to left. Local +Z faces into the room. */
export function chalifosWall(kit: Kit, era: Era, x: number, floor: number, z: number): void {
  const south = z > 0;
  const start = south ? 12 : 0;
  const { half, depth, height } = CHALIFOS_WALL;
  const watches = MISHMAROS.slice(start, start + 12);
  // Keep the watch order inspectable on the material batches, including cached masonry.
  kit.group.userData[south ? 'chalifosSouth' : 'chalifosNorth'] = watches;
  kit.quiet(() => kit.within([x, floor, z], south ? Math.PI : 0, () => {
    kit.box('inShish', -half, half, 0, 0.12, -depth, 0);
    if (south) {
      kit.box('inShish', -half, -0.92, 0.12, 0.96, -depth, 0);
      kit.box('inShish', 0.92, half, 0.12, 0.96, -depth, 0);
      kit.variant(GENIZAH, () => genizah(kit));
      // A stamped facing, not a solid that could strip the alternate coffer's buried faces.
      kit.variant(PLINTH, () => kit.stamp('inShish', 'box', () => new THREE.BoxGeometry(), [0, 0.54, -0.04], [1.84, 0.84, 0.08]));
    } else kit.box('inShish', -half, half, 0.12, 0.96, -depth, 0);
    kit.box('inDark', -half, half, 0.96, 3.82, -depth, -0.54);
    for (let row = 0; row <= 3; row++) {
      const y = 0.96 + 0.9 * row;
      kit.box('inShish', -half, half, y, y + 0.16, -0.54, 0);
      kit.box('inBronze', -half, half, y + 0.06, y + 0.1, 0, 0.025);
    }
    kit.chamferBox('inShish', -half, half, 3.82, height, -depth, 0.05, 0.025);
    for (let col = 0; col <= 4; col++) {
      const u = (col - 2) * 1.55;
      for (let row = 0; row < 3; row++) {
        const y = 1.12 + row * 0.9;
        kit.box('inShish', u - 0.1, u + 0.1, y, y + 0.74, -0.54, 0);
      }
    }
    watches.forEach((watch, i) => {
      const u = (1.5 - i % 4) * 1.55;
      const y = 1.12 + (2 - Math.floor(i / 4)) * 0.9;
      kit.within([u, y, 0], 0, () => {
        // Sukkah 5:8, 56a–b. As with Bilgah's ring the penalty is specific to Herodian Bayis Sheni.
        if (era === 'bayis_sheni' && watch === 'בלגה') {
          kit.group.userData.chalifosSealed = start + i + 1;
          kit.variant('Beis HaChalifos · Bilgah #15 · חלונה סתומה', () => sealBilgah(kit));
        } else stack(kit);
      });
    });
  }));
}
