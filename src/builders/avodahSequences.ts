/**
 * Scene rig for the guided sequences in ../data/sequences.ts: the Kohen Gadol at each place of his
 * service, the offerings, the lots, the crimson wool and the cloud of Ketores.
 *
 * `apply` takes a complete snapshot, so any stage can follow any other. While `active` is false the
 * whole rig is hidden and the model is as it was. The rig adds no lights: a change in their number
 * would make three compile every material again. The coals shine by emission.
 *
 * The Kohanim of the daily service move: they are the casts of ./livingAvodah.ts, one for each stage. Built here are
 * their vessels, tables and fires, the beasts, and the few who stand still beside a beast: the two with the lamb of
 * the Tamid, and the owners with their offerings. Those of a stage are one mesh with one material, and all its
 * flames are another.
 *
 * Each of the six eras has its own scene. That of the Third Beis HaMikdash stands in `group`. The
 * others are built when they are first shown, in `eraGroup`, and share figures and offerings with it.
 *
 * Places are in amos: +X east, -Z north, +Y up. Sculpted parts are in metres.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH, MIZBEACH_HAOLAH, ULAM, amah, meters } from '../data/dimensions';
import type { Vec3 } from '../data/dimensions';
import { ERA_LAYOUT, type TempleEraId } from '../data/eras';
import type { DailyAvodahSlotId } from '../data/liveSchedule';
import { KORBAN_STAGE_PLACE } from '../data/korbanos';
import type { KorbanStageKind } from '../data/korbanos';
import type { ShittahOptions } from '../data/shittos';
import { DEFAULT_AVODAH_REALISM, DEFAULT_SEQUENCE_STATE, evenHashtiyahDxFor, getEraKohenGadolSpotAmos, getEraRitePlaceAmos, getLeviteWatchPostAmos, getSequenceForEra, isHolyDayNow, isKorbanSequenceId } from '../data/sequences';
import type { AvodahRealismMode, KohenGadolGarmentMode, KohenGadolPoseSpot, RitePlace, SequenceSceneState } from '../data/sequences';
import type { QualityPreset } from '../engine/scene';
import { tagSource } from '../engine/sourceTags';
import { detailLevels, markShadowOnly, refreshStaticRoot, simplifyGeometry } from '../engine/visibility';
import { GLSL_BILLBOARD, GLSL_NOISE, seededRandom } from '../materials/shaders';
import type { AtmosphereState } from '../materials/shaders';
import { createVolumePlume, setVolumePlumeQuality } from '../materials/volumePlume';
import type { PhotorealisticSkinMaps } from '../materials/photoTextures';
import { TILE_METERS, applyBoxUV } from '../materials/textures';
import type { MaterialLibrary } from '../materials/textures';
import { buildCrimsonSkein, createSculptedAnimalManager, type CrimsonPlace, type SculptedAnimalAsset } from './sculptedAnimalLoader';
import { MEIL_CUTS, MEIL_HEMS, Sculpt, applyKohenGadolShittah, createKohenGadolFigure, setKohenGadolTefillinVisible, curve, place, spline, updateFigureBounds } from './kohanim';
import type { BuiltKohanim } from './kohanim';
import { buildKorbanosStage, EAST_KEVESH_ASHES, HEAD_WEST, turnHeadWest } from './korbanosStage';
import type { KorbanBeasts, KorbanosStage, KorbanPerson } from './korbanosStage';
import { avodahAnchorsFor, buildDailyAvodahCast } from './livingAvodah';
import type { LivingCast } from './livingAvodah';
import { box, createWorkshop, oval } from './sacredVessels';
import { applySafeClothTint } from './humanFigures';
import { createSculptedHeroHumanManager, heroHumanPose, type HeroHumanAsset, type HeroHumanPose } from './sculptedHumanLoader';

export interface AvodahSequenceController {
  /** The scene in the Third Beis HaMikdash. */
  group: THREE.Group;
  /** The scenes in the five earlier eras. The rooms of the Third House do not apply to them. */
  eraGroup: THREE.Group;
  /** Show the scene of one stage, in the present era or in `era`. */
  apply: (state: SequenceSceneState, era?: TempleEraId) => void;
  /** Move the present stage to another Beis HaMikdash. */
  setEra: (era: TempleEraId) => void;
  update: (elapsed: number) => void;
  /** Scale LOD distances, shadow casting, and cloth micro-detail for active and lazily built scenes. */
  setQuality: (quality: QualityPreset) => void;
  /** Sync the Bayis Shlishi daily ramp Kohanim, the Terumas HaDeshen ash heap and the stage of the Korbanos with the south/east Kevesh Shittah. */
  setKeveshDirection?: (dir: 'south' | 'east') => void;
  /** Shift Devir priest, fire-pan and incense cloud west under Rambam BHB 4:1 reading. */
  setEvenHashtiyah?: (reading: ShittahOptions['evenHashtiyah']) => void;
  /**
   * The readings that the visitor chose for the golden garments of the Kohen Gadol. Give all options of the visitor, or only those that changed.
   * Until this is called, the scene reads what it can from the main figure, which knows nothing of the order of the tribes on the Choshen.
   */
  setGarmentShittah?: (options: Partial<ShittahOptions>) => void;
  /** Light of the hour for the cloud of Ketores. Call it when the light preset changes. */
  setAtmosphere?: (state: AtmosphereState) => void;
  /**
   * Choose the classroom view or the realistic view of the rites. It takes effect at once on the stage in view, and it stays while
   * stages are stepped: `apply` keeps it whenever `state.realism` is undefined.
   */
  setRealismMode(mode: AvodahRealismMode): void;
  getRealismMode(): AvodahRealismMode;
  /** Hide the scene and give back the buffers of its living people, its vessels and the earlier era in view. */
  dispose: () => void;
}

/** The readings of the golden garments among which the visitor can choose. */
type GoldenReadings = Pick<ShittahOptions, 'meilBells' | 'meilBellsPlacement' | 'meilCut' | 'tzitzLines' | 'tzitzCords' | 'ephodSilhouette'
  | 'choshenPouchCutaway' | 'choshenUrimMode' | 'choshenTribeOrder' | 'argamanHue' | 'techeilesHue'>;

/** The readings that `hero_kohen_gadol_sculpt` shows. For any other reading the simple figure stays, which follows all of them. */
export const GADOL_SCULPT_READINGS: Readonly<GoldenReadings> = {
  meilBells: 'rambam_72', meilBellsPlacement: 'between_pomegranates', meilCut: 'rambam_split', tzitzLines: 'two_lines', tzitzCords: 'three_cords',
  ephodSilhouette: 'rashi_apron', choshenPouchCutaway: 'closed_breastplate', choshenUrimMode: 'rambam_yah_bulging',
  choshenTribeOrder: 'rambam_birth_order', argamanHue: 'rambam_crimson', techeilesHue: 'murex_sky',
};
const GOLDEN_KEYS = Object.keys(GADOL_SCULPT_READINGS) as (keyof GoldenReadings)[];
const DYES = ['techeilesHue', 'argamanHue', 'choshenUrimMode'] as const;

/** The parts of a Kohen Gadol in gold that are there in one reading only, by their names in `kohanim.ts`. */
const PARTS_OF_READINGS: Readonly<Record<string, (r: Readonly<GoldenReadings>) => boolean>> = {
  [MEIL_HEMS.rambam_72]: (r) => r.meilBells === 'rambam_72',
  [MEIL_HEMS.rashi_36]: (r) => r.meilBells === 'rashi_36',
  [MEIL_CUTS.rambam_split]: (r) => r.meilCut === 'rambam_split',
  [MEIL_CUTS.raavad_unsplit]: (r) => r.meilCut === 'raavad_unsplit',
  Paamonim: (r) => r.meilBellsPlacement === 'between_pomegranates',
  'Paamonim inside': (r) => r.meilBellsPlacement === 'inside_pomegranates',
  'Tzitz crown cord': (r) => r.tzitzCords === 'three_cords',
  'Ephod back vest': (r) => r.ephodSilhouette === 'rambam_back_vest',
  'Choshen Urim parchment': (r) => r.choshenPouchCutaway === 'urim_parchment_peek',
};

/** The dyes and the metals that all figures of the Kohen Gadol share. */
interface GoldenMaterials { techeiles?: THREE.Material; ephod?: THREE.Material; choshen?: THREE.Material; tzitz?: THREE.Material }

const AVODAH_LOD_SCALE: Record<QualityPreset, number> = {
  ultra_low: 0.55,
  low: 0.72,
  medium: 1.0,
  high: 1.85,
  ultra: 3.4,
};
const AVODAH_SKIP_SHADOW = /^(Eyes|Tzitz|Choshen|Shoham|Ephod rings|Avnet knot|Paamonim|Rimonim|Techeiles cords|Meil armhole|Meil binding)|(\b(patch|contact|glow|flame|steam|cloud|smoke)\b)/i;

type RGB = readonly [number, number, number];
type Pose = NonNullable<Parameters<typeof createKohenGadolFigure>[3]>;
const signs = [-1, 1] as const;
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const [EAST, WEST] = [Math.PI / 2, -Math.PI / 2];

// ---------------------------------------------------------------------------
// Where he stands
// ---------------------------------------------------------------------------

/** The bull stands between the Ulam and the altar, its head to the south and its face to the west. Yoma 3:8. */
const BULL: Vec3 = [-30.2, 4, -2.4];
/** East of the Azarah, north of the altar. Yoma 3:9. */
const KALPI: Vec3 = [24.3, 4, -26];
const ALTAR_TOP = MIZBEACH_HAOLAH.topY;
const fire = MIZBEACH_HAOLAH.maarachos[0].position;
const TENDING: Vec3 = [3.5, ALTAR_TOP, 4.5];

const SPOTS: Readonly<Record<Exclude<KohenGadolPoseSpot, 'default_heichal'>, { at: Vec3; facing: number; pose: Pose }>> = {
  // "The Kohen stands in the east with his face to the west", both hands on the head of the bull.
  azarah_bull: { at: [BULL[0] + 1.13, 4, BULL[2] + 2.2], facing: WEST, pose: 'viduy' },
  lottery_north: { at: [KALPI[0] + 1.75, 4, KALPI[2]], facing: WEST, pose: 'prayer' },
  // Between the two poles, before the Aron. Yoma 5:1.
  kodesh_hakodashim: { at: [-121.3, 10, 0], facing: WEST, pose: 'ketores_lifnim' },
  paroches_sprinkle: { at: [-108, 10, 0], facing: WEST, pose: 'sprinkling' },
  ulam_steps: { at: [-49.62, 10, 0], facing: EAST, pose: 'prayer' },
  mizbeach_top: { at: TENDING, facing: Math.atan2(fire[0] - TENDING[0], fire[2] - TENDING[2]), pose: 'altar_fire' },
};

// ---------------------------------------------------------------------------
// Offerings
// ---------------------------------------------------------------------------

/** The owners and beasts keep their full detail in the picture. Their shadows omit the fine folds and fleece. */
function simplifyShadow(mesh: THREE.Mesh, host: THREE.Object3D = mesh): void {
  const { geometry } = mesh;
  if ((geometry.index ?? geometry.getAttribute('position')).count < 3000 * 3) return;
  const coarse = simplifyGeometry(geometry, 0.04);
  if (!coarse.index?.count) return;
  for (const key of Object.keys(coarse.attributes)) if (key !== 'position') coarse.deleteAttribute(key);
  const shadow = new THREE.Mesh(coarse, CASTER);
  shadow.name = `${mesh.name}: shadow`;
  shadow.castShadow = true;
  markShadowOnly(shadow);
  mesh.castShadow = false;
  host.add(shadow);
}

/** Add a mesh to `parent` with simplified shadow proxy and 2–3 LOD tiers via `detailLevels`. */
function addWithLOD(parent: THREE.Group, mesh: THREE.Mesh, cells: readonly [number, number], simplifyCast = true): void {
  if (simplifyCast && mesh.castShadow) simplifyShadow(mesh, parent);
  const geo = mesh.geometry;
  const baseTris = (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
  if (baseTris < 1200) {
    parent.add(mesh);
    return;
  }
  const versions: THREE.Mesh[] = [mesh];
  const errors: number[] = [0];
  let prevTris = baseTris;
  for (const cell of cells) {
    const simplified = simplifyGeometry(geo, cell);
    const tris = (simplified.index ? simplified.index.count : simplified.getAttribute('position').count) / 3;
    if (tris > 0 && tris < prevTris * 0.72) {
      const tier = new THREE.Mesh(simplified, mesh.material);
      tier.name = mesh.name;
      tier.castShadow = mesh.castShadow;
      tier.receiveShadow = mesh.receiveShadow;
      // Leave `visible` on. `VisibilitySet` picks one copy by its layer mask alone, so a copy hidden here is a person who is never drawn.
      versions.push(tier);
      errors.push(cell);
      prevTris = tris;
    } else {
      simplified.dispose();
    }
  }
  if (versions.length > 1) {
    const lod = detailLevels(versions, errors);
    lod.name = mesh.name;
    parent.add(lod);
  } else parent.add(mesh);
}

/** A ring of the trunk: height and length of its centre, half width, and reach above and below. */
type Station = readonly [y: number, z: number, wide: number, up: number, down: number];
interface Beast {
  readonly trunk: readonly Station[];
  /** Crown of the head between the horns. The head hangs from here. */
  readonly poll: Vec3;
  /** Turn of the face to the side and down. */
  readonly yaw: number;
  readonly pitch: number;
  /** Along the face, from the poll (0) to the lips (1). */
  readonly face: { length: number; wide: readonly (readonly [number, number])[]; deep: readonly (readonly [number, number])[] };
  /** Leg as [side, height, length, radius], from the body down to the fetlock. */
  readonly fore: readonly (readonly [number, number, number, number])[];
  readonly hind: readonly (readonly [number, number, number, number])[];
  readonly hoof: number;
  readonly horn: { path: readonly Vec3[]; radius: number };
  readonly ear: { size: Vec3; droop: number };
  readonly tail: readonly Vec3[];
  readonly coat: { base: RGB; dark: RGB; pale: RGB };
  readonly beard: boolean;
  /** Curls of wool all over, and no horns. */
  readonly fleece?: boolean;
}

/** A young bull, about 1.35 m at the withers. */
const YOUNG_BULL: Beast = {
  trunk: [
    [1.1, -1.06, 0.02, 0.02, 0.02], [1.08, -1.02, 0.15, 0.15, 0.2], [1.02, -0.9, 0.255, 0.265, 0.33], [0.98, -0.66, 0.3, 0.33, 0.34],
    [0.94, -0.36, 0.315, 0.335, 0.35], [0.92, -0.04, 0.345, 0.345, 0.385], [0.92, 0.28, 0.335, 0.385, 0.37], [0.94, 0.52, 0.3, 0.435, 0.36],
    [1.01, 0.72, 0.235, 0.36, 0.37], [1.1, 0.88, 0.175, 0.25, 0.33], [1.15, 1.0, 0.14, 0.17, 0.22], [1.15, 1.08, 0.08, 0.1, 0.12], [1.15, 1.11, 0.01, 0.01, 0.01],
  ],
  poll: [0, 1.26, 1.05], yaw: -0.5, pitch: 0.95,
  face: {
    length: 0.5,
    wide: [[0, 0.1], [0.14, 0.122], [0.34, 0.118], [0.6, 0.08], [0.82, 0.076], [0.94, 0.078], [1, 0.05]],
    deep: [[0, 0.08], [0.15, 0.135], [0.35, 0.15], [0.6, 0.105], [0.82, 0.08], [0.94, 0.074], [1, 0.045]],
  },
  fore: [[0.12, 0.98, 0.54, 0.15], [0.175, 0.74, 0.58, 0.12], [0.185, 0.5, 0.6, 0.07], [0.185, 0.4, 0.61, 0.068], [0.182, 0.27, 0.595, 0.045], [0.182, 0.14, 0.59, 0.052], [0.184, 0.07, 0.61, 0.05]],
  hind: [[0.08, 1.02, -0.74, 0.2], [0.165, 0.8, -0.69, 0.165], [0.2, 0.62, -0.76, 0.1], [0.19, 0.47, -0.89, 0.066], [0.185, 0.3, -0.875, 0.048], [0.185, 0.14, -0.84, 0.054], [0.187, 0.07, -0.82, 0.05]],
  hoof: 0.066,
  horn: { path: [[0.07, 0.0, 0.015], [0.15, 0.03, 0.02], [0.215, 0.1, 0.05], [0.225, 0.185, 0.1]], radius: 0.034 },
  ear: { size: [0.2, 0.03, 0.062], droop: 0.3 },
  tail: [[0, 1.2, -1.03], [0, 1.15, -1.1], [0.01, 0.9, -1.12], [0.02, 0.6, -1.09], [0.015, 0.45, -1.08]],
  coat: { base: [0.15, 0.056, 0.025], dark: [0.048, 0.02, 0.012], pale: [0.36, 0.2, 0.115] },
  beard: false,
};

/** A he-goat, about 0.8 m at the withers. The two were alike in looks, height and worth. Yoma 6:1. */
const HE_GOAT: Beast = {
  trunk: [
    [0.68, -0.57, 0.01, 0.01, 0.01], [0.67, -0.54, 0.075, 0.08, 0.09], [0.63, -0.46, 0.125, 0.14, 0.16], [0.61, -0.3, 0.145, 0.165, 0.18],
    [0.6, -0.08, 0.165, 0.17, 0.2], [0.6, 0.14, 0.155, 0.19, 0.19], [0.63, 0.29, 0.125, 0.18, 0.18], [0.71, 0.4, 0.09, 0.13, 0.155],
    [0.81, 0.47, 0.068, 0.085, 0.11], [0.89, 0.52, 0.055, 0.07, 0.08], [0.93, 0.55, 0.01, 0.01, 0.01],
  ],
  poll: [0, 0.965, 0.515], yaw: 0, pitch: 0.62,
  face: {
    length: 0.25,
    wide: [[0, 0.042], [0.15, 0.057], [0.36, 0.055], [0.62, 0.036], [0.85, 0.032], [0.95, 0.029], [1, 0.016]],
    deep: [[0, 0.045], [0.18, 0.068], [0.38, 0.07], [0.62, 0.047], [0.85, 0.036], [0.95, 0.031], [1, 0.018]],
  },
  fore: [[0.055, 0.64, 0.22, 0.075], [0.084, 0.46, 0.24, 0.052], [0.088, 0.33, 0.25, 0.031], [0.088, 0.26, 0.255, 0.031], [0.086, 0.17, 0.25, 0.02], [0.086, 0.085, 0.246, 0.025], [0.087, 0.045, 0.255, 0.024]],
  hind: [[0.035, 0.65, -0.37, 0.1], [0.08, 0.52, -0.335, 0.082], [0.094, 0.41, -0.39, 0.047], [0.09, 0.31, -0.47, 0.031], [0.087, 0.19, -0.46, 0.022], [0.087, 0.085, -0.44, 0.026], [0.088, 0.045, -0.43, 0.024]],
  hoof: 0.031,
  horn: { path: [[0.024, 0.005, 0.0], [0.036, 0.07, -0.02], [0.058, 0.125, -0.07], [0.088, 0.14, -0.14], [0.115, 0.115, -0.195]], radius: 0.021 },
  ear: { size: [0.1, 0.015, 0.03], droop: 0.35 },
  tail: [[0, 0.75, -0.54], [0, 0.8, -0.585], [0, 0.82, -0.63]],
  coat: { base: [0.2, 0.108, 0.055], dark: [0.045, 0.028, 0.019], pale: [0.46, 0.34, 0.23] },
  beard: true,
};

/** A lamb in its first year, about 0.62 m at the withers. Bamidbar 28:3. */
const LAMB: Beast = {
  trunk: [
    [0.5, -0.43, 0.01, 0.01, 0.01], [0.49, -0.405, 0.08, 0.075, 0.085], [0.47, -0.34, 0.125, 0.12, 0.135], [0.46, -0.21, 0.142, 0.14, 0.15],
    [0.455, -0.04, 0.152, 0.145, 0.16], [0.46, 0.12, 0.146, 0.15, 0.155], [0.48, 0.23, 0.12, 0.14, 0.15], [0.55, 0.315, 0.088, 0.105, 0.13],
    [0.635, 0.365, 0.066, 0.075, 0.095], [0.7, 0.4, 0.05, 0.055, 0.065], [0.725, 0.42, 0.01, 0.01, 0.01],
  ],
  poll: [0, 0.765, 0.395], yaw: 0.25, pitch: 0.7,
  face: {
    length: 0.2,
    wide: [[0, 0.04], [0.15, 0.052], [0.36, 0.05], [0.62, 0.034], [0.85, 0.029], [0.95, 0.025], [1, 0.014]],
    deep: [[0, 0.042], [0.18, 0.06], [0.38, 0.06], [0.62, 0.042], [0.85, 0.032], [0.95, 0.027], [1, 0.015]],
  },
  fore: [[0.05, 0.47, 0.17, 0.07], [0.075, 0.33, 0.185, 0.045], [0.078, 0.235, 0.195, 0.026], [0.078, 0.185, 0.198, 0.027], [0.077, 0.12, 0.195, 0.018], [0.077, 0.065, 0.193, 0.022], [0.078, 0.035, 0.2, 0.021]],
  hind: [[0.035, 0.48, -0.27, 0.09], [0.072, 0.38, -0.25, 0.07], [0.084, 0.295, -0.295, 0.04], [0.08, 0.225, -0.35, 0.027], [0.078, 0.135, -0.345, 0.019], [0.078, 0.065, -0.33, 0.023], [0.079, 0.035, -0.322, 0.021]],
  hoof: 0.026,
  horn: { path: [[0, 0, 0], [0, 0, 0.001]], radius: 0 },
  ear: { size: [0.085, 0.014, 0.028], droop: 0.55 },
  tail: [[0, 0.54, -0.41], [0, 0.5, -0.45], [0, 0.4, -0.46], [0, 0.31, -0.445]],
  coat: { base: [0.66, 0.59, 0.47], dark: [0.42, 0.35, 0.26], pale: [0.78, 0.73, 0.62] },
  beard: false,
  fleece: true,
};

/** Horn also covers the hooves and the eyes, so that a beast needs two or three meshes. */
interface BeastMaterials { coat: THREE.Material; horn: THREE.Material; wool: THREE.Material }

/**
 * Looks towards +Z, with its feet on y = 0. `wool`: the crimson strip of Yom Kippur (Yoma 4:2), on `HE_GOAT` alone. `'horns'` ties it on the
 * head of the goat that is sent away, between the horns: the sculpted goat has the same head, so both wear the same skein. `'neck'` ties it
 * around the neck of the goat for Hashem, on the side of the throat that faces its place of slaughter.
 */
function sculptBeastGeometries(spec: Beast, seed: number, wool?: CrimsonPlace): {
  hide: THREE.BufferGeometry | null;
  horn: THREE.BufferGeometry | null;
  wool: THREE.BufferGeometry | null;
} {
  const rand = seededRandom(seed);
  const phase = rand() * 40;
  const { base, dark, pale } = spec.coat;
  const fleece = spec.fleece ?? false;
  // Tight curls, as a share of the radius.
  const curl = (a: number, b: number): number => (fleece ? 1 + 0.045 * Math.sin(a * 34 + 2.2 * Math.sin(b * 19)) * Math.sin(b * 41 + 1.7 * Math.sin(a * 13)) : 1);
  // Broad patches, with fine streaks for the lie of the hair.
  const coat = (x: number, y: number, z: number, shade: number, light: number): RGB => {
    const patch = 0.5 + 0.25 * Math.sin(z * 6.1 + phase) * Math.cos(y * 7.3 + x * 4) + 0.14 * Math.sin(z * 17 + y * 11 + phase);
    const hair = 0.88 + 0.12 * Math.sin(z * 190 + Math.sin(y * 70 + x * 50) * 2.4) + 0.1 * Math.sin(y * 260 + z * 120);
    return [0, 1, 2].map((k) => lerp(lerp(base[k]!, dark[k]!, clamp(shade + (patch - 0.5) * 0.5, 0, 1)), pale[k]!, clamp(light, 0, 1)) * hair) as unknown as RGB;
  };
  const skin = new Sculpt();
  const horn = new Sculpt();
  const red = new Sculpt();

  // Trunk and neck: one skin over a row of rings. The shoulder, the ribs and the haunch swell out of it.
  const n = spec.trunk.length;
  const follow = (k: number) => curve(spec.trunk.map((s, i) => [i / (n - 1), s[k]!] as const));
  const [cy, cz, wide, up, down] = [0, 1, 2, 3, 4].map(follow) as [ReturnType<typeof follow>, ReturnType<typeof follow>, ReturnType<typeof follow>, ReturnType<typeof follow>, ReturnType<typeof follow>];
  const size = spec.trunk.reduce((m, s) => Math.max(m, s[2]), 0);
  const [rows, cols] = fleece ? [132, 96] : [88, 56];
  skin.grid(rows, cols, (i, j, o) => {
    const t = i / rows;
    const a = (j / cols) * Math.PI * 2;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    // Slope of the spine, so that the rings of the neck lie across it.
    const d = 0.02;
    const slope = t > 0.62 ? Math.atan2(cy(Math.min(1, t + d)) - cy(t - d), cz(Math.min(1, t + d)) - cz(t - d)) * smoothstep(t, 0.62, 0.8) * 0.8 : 0;
    const tall = c > 0 ? up(t) : down(t);
    const z = cz(t);
    const woolly = curl(a, t * 3.2);
    // The belly is round, the back narrows to the spine.
    const narrow = c > 0 ? 1 - 0.26 * c ** 3 : 1 - 0.1 * c * c;
    const muscle = 1 + 0.07 * Math.exp(-(((t - 0.22) / 0.1) ** 2)) * Math.max(0, 1 - Math.abs(c - 0.1)) + 0.07 * Math.exp(-(((t - 0.58) / 0.08) ** 2)) * Math.max(0, 1 - Math.abs(c + 0.1))
      + 0.008 * Math.sin(z * 70) * Math.exp(-(((t - 0.44) / 0.09) ** 2)) * Math.max(0, 1 - Math.abs(c) * 1.4);
    o.x = s * wide(t) * narrow * muscle * woolly;
    o.y = cy(t) + c * tall * Math.cos(slope) * woolly;
    o.z = z - c * tall * Math.sin(slope);
    const colour = coat(o.x, o.y, o.z, 0.25 * smoothstep(t, 0.6, 0.95) + 0.5 * smoothstep(c, 0.55, 1), 0.3 * smoothstep(-c, 0.5, 1));
    const shade = fleece ? 0.55 + 0.45 * smoothstep(woolly, 0.965, 1.02) : 1;
    [o.r, o.g, o.b] = [colour[0] * shade, colour[1] * shade, colour[2] * shade];
    o.u = j / cols * 3; o.v = t * 4;
  }, { closed: true });

  for (const s of signs) {
    for (const leg of [spec.fore, spec.hind]) {
      const path = spline(leg.map(([x, y, z]) => v3(s * x, y, z)), 40);
      // The thigh grows out of the trunk, so its top is drawn in and hidden there.
      const thick = curve(leg.map(([, , , r], i) => [i / (leg.length - 1), r] as const));
      const radius = (t: number) => thick(t) * lerp(0.45, 1, smoothstep(t, 0, 0.2));
      const top = leg[0]![1];
      skin.tube(path, (t, a) => radius(t) * (1 + 0.22 * Math.sin(a) ** 2 * (1 - t) - 0.1 * Math.cos(a) ** 2 * smoothstep(t, 0.3, 0.7)), 22, {
        domeStart: true,
        color: (t, a) => coat(s * leg[0]![0] + Math.cos(a) * 0.05, top * (1 - t), leg[0]![2] + Math.sin(a) * 0.05, 0.2 + 0.75 * smoothstep(t, 0.45, 0.8), 0),
      });
      // Cloven hoof: two toes side by side, with the dew claws behind.
      const [x, y, z] = leg.at(-1)!;
      const r = spec.hoof;
      for (const e of signs) {
        horn.tube([v3(s * x + e * r * 0.4, y + r * 0.45, z), v3(s * x + e * r * 0.47, y * 0.45, z + r * 0.24), v3(s * x + e * r * 0.5, 0.002, z + r * 0.42)],
          (t, a) => r * (0.5 + 0.1 * t) * (1 + 0.42 * Math.sin(a) ** 2), 14, { color: (t) => [0.034 - 0.012 * t, 0.026 - 0.01 * t, 0.02 - 0.008 * t] });
        horn.blob(place(s * x + e * r * 0.42, y + r * 1.1, z - r * 0.85, r * 0.2, r * 0.3, r * 0.2), 8, [0.03, 0.023, 0.018]);
      }
    }
  }
  const tail = spline(spec.tail.map((p) => v3(...p)), 26);
  const thin = size * (fleece ? 0.17 : 0.085);
  skin.tube(tail, (t) => thin * (1.25 - 0.6 * t) * (spec.beard ? 1.25 : 1), 10, { color: (t) => coat(0, 1 - t, 0, 0.2 + 0.5 * t, 0), domeEnd: true });
  if (!spec.beard && !fleece) {
    const tip = tail.at(-1)!;
    for (let i = 0; i < 16; i++) {
      const [a, r] = [i * 2.4, 0.03 * Math.sqrt(i / 16)];
      const lock = v3(tip.x + Math.cos(a) * r, tip.y - 0.17 - 0.07 * rand(), tip.z + Math.sin(a) * r);
      skin.tube([v3(tip.x, tip.y + 0.02, tip.z), tip.clone().lerp(lock, 0.5).add(v3(Math.cos(a) * 0.018, 0, Math.sin(a) * 0.018)), lock], (t) => 0.012 * (1 - 0.85 * t), 6, { color: () => [0.018, 0.011, 0.008] });
    }
  }

  // Head, built along +Z from the poll, then turned into place.
  const head = new THREE.Group();
  head.position.set(...spec.poll);
  head.rotation.set(spec.pitch, spec.yaw, 0, 'YXZ');
  const face = new Sculpt();
  const { length } = spec.face;
  const [faceWide, faceDeep] = [curve(spec.face.wide), curve(spec.face.deep)];
  const w0 = faceWide(0.2);
  face.grid(52, 40, (i, j, o) => {
    const t = i / 52;
    const a = (j / 40) * Math.PI * 2;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const closing = t < 0.06 ? Math.sqrt(1 - (1 - t / 0.06) ** 2) : t > 0.95 ? Math.sqrt(Math.max(0, 1 - ((t - 0.95) / 0.05) ** 2)) : 1;
    const jaw = c < 0 ? 1 - 0.3 * (c * c) : 1 - 0.08 * c * c;
    const brow = 1 + 0.16 * Math.exp(-(((t - 0.3) / 0.07) ** 2) - ((c - 0.42) / 0.3) ** 2);
    const hollow = 1 - 0.1 * Math.exp(-(((t - 0.52) / 0.12) ** 2) - ((c - 0.15) / 0.4) ** 2);
    const nostril = 1 - 0.14 * Math.exp(-(((t - 0.93) / 0.03) ** 2) - ((c - 0.45) / 0.16) ** 2);
    const lips = 1 - 0.07 * Math.exp(-(((c + 0.38) / 0.07) ** 2)) * smoothstep(t, 0.68, 0.82);
    const k = closing * brow * hollow * nostril * lips;
    o.x = s * faceWide(t) * jaw * k;
    o.y = -w0 * 0.55 + c * faceDeep(t) * k + (c < 0 ? -0.1 * w0 * Math.sin(Math.PI * clamp(t * 1.6, 0, 1)) : 0);
    o.z = t * length;
    // A pale ring around the muzzle, then the bare dark nose.
    const nose = smoothstep(t, 0.87, 0.91) * smoothstep(c, -0.45, -0.2);
    const ringed = Math.exp(-(((t - 0.8) / 0.06) ** 2));
    const colour = coat(o.x, o.y, o.z, 0.45 - 0.3 * Math.exp(-(((t - 0.32) / 0.12) ** 2)), 0.6 * ringed);
    [o.r, o.g, o.b] = [lerp(colour[0], 0.022, nose), lerp(colour[1], 0.016, nose), lerp(colour[2], 0.015, nose)];
  }, { closed: true });
  const horns = new Sculpt();
  for (const s of signs) {
    const t = 0.36;
    const [ex, ey] = [faceWide(t) * 0.93, -w0 * 0.55 + faceDeep(t) * 0.42];
    const r = w0 * 0.17;
    horns.blob(place(s * ex, ey, t * length, r * 0.72, r, r * 1.15), 18, [0.012, 0.007, 0.004]);
    for (const lid of signs) {
      face.tube(spline([v3(s * ex * 0.97, ey, t * length - r * 1.65), v3(s * (ex + r * 0.5), ey + lid * r * 0.92, t * length - r * 0.2), v3(s * ex * 0.97, ey - r * 0.1, t * length + r * 1.75)], 12),
        () => r * 0.27, 7, { color: () => [dark[0] * 0.8, dark[1] * 0.8, dark[2] * 0.8] });
    }
    horns.blob(place(s * faceWide(0.95) * 0.5, -w0 * 0.55 + faceDeep(0.95) * 0.5, length * 0.962, w0 * 0.1, w0 * 0.07, w0 * 0.06), 10, [0.004, 0.003, 0.003]);
    const thick = spec.horn.radius;
    if (thick) horns.tube(spline(spec.horn.path.map(([x, y, z]) => v3(s * x, y, z)), 30), (u) => thick * (1 - 0.86 * u ** 1.3) * (1 + 0.045 * Math.sin(u * 62) * (1 - u)), 16, {
      domeEnd: true,
      color: (u) => {
        const k = smoothstep(u, 0.45, 0.95);
        return spec.beard ? [0.1 - 0.07 * k, 0.075 - 0.055 * k, 0.05 - 0.037 * k] : [lerp(0.5, 0.03, k), lerp(0.39, 0.022, k), lerp(0.25, 0.018, k)];
      },
    });
    // Ear: a hollow leaf that stands out behind the horn.
    const [el, eh, ew] = spec.ear.size;
    const rest = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.25, s * 0.42, -s * spec.ear.droop))
      .setPosition(s * w0 * 0.7, -w0 * 0.5, length * 0.07);
    const q = new THREE.Vector3();
    face.grid(16, 18, (i, j, o) => {
      const u = i / 16;
      const a = (j / 18) * Math.PI * 2;
      const open = Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88) ** 0.75) ** 0.8;
      const front = Math.sin(a) > 0 ? -0.35 : 1;
      q.set(s * u * el, Math.sin(a) * eh * open * front + eh * 0.5, Math.cos(a) * ew * open).applyMatrix4(rest);
      [o.x, o.y, o.z] = q.toArray();
      const inner = front < 0 ? 0.55 * smoothstep(Math.abs(Math.sin(a)), 0.3, 0.8) : 0;
      [o.r, o.g, o.b] = coat(o.x, o.y, o.z, 0.5 - inner, inner);
    }, { closed: true });
  }
  // Curls of hair on the brow of the bull, and the beard of the goat.
  const locks = spec.beard ? 22 : fleece ? 60 : 44;
  for (let i = 0; i < locks; i++) {
    const a = i * 2.4;
    const r = Math.sqrt(i / locks);
    if (spec.beard) {
      const root = v3(Math.cos(a) * 0.014 * r, -w0 * 0.55 - faceDeep(0.72) * 0.75, length * (0.72 + 0.07 * Math.sin(a) * r));
      // Undo the pitch of the head, so that the beard hangs down.
      const fall = v3(0, -Math.cos(spec.pitch), -Math.sin(spec.pitch)).multiplyScalar(0.1 + 0.05 * rand());
      face.tube([root, root.clone().addScaledVector(fall, 0.5).add(v3(Math.cos(a) * 0.006, 0, 0.006 * Math.sin(a))), root.clone().add(fall)], (t) => 0.0055 * (1 - 0.85 * t), 5, { color: () => [0.03, 0.02, 0.014] });
    } else {
      const [x, z] = [Math.cos(a) * r * w0 * 0.75, length * (0.07 + 0.11 * Math.sin(a) * r)];
      const y = -w0 * 0.55 + faceDeep(clamp(z / length, 0.02, 1)) * Math.sqrt(Math.max(0.1, 1 - (x / w0) ** 2)) * 0.97;
      face.tube([v3(x, y - 0.006, z - 0.01), v3(x + 0.008 * Math.cos(a * 3), y + 0.014, z + 0.006), v3(x * 1.08, y + 0.004, z + 0.028)], (t) => 0.0085 * (1 - 0.7 * t), 6, {
        color: () => [base[0] * (0.7 + 0.5 * rand()), base[1] * (0.7 + 0.5 * rand()), base[2] * 0.9],
      });
    }
  }

  if (wool === 'neck') {
    // Three turns of the skein around the neck, a hand's breadth behind the head, knotted under the throat with two ends hanging.
    const [t0, d] = [0.8, 0.02];
    const mid = v3(0, cy(t0), cz(t0));
    const along = v3(0, cy(t0 + d) - cy(t0 - d), cz(t0 + d) - cz(t0 - d)).normalize();
    // Across the neck and out of its back, the same frame as the rings of the trunk.
    const upward = v3(0, along.z, -along.y).normalize();
    const ring = (shift: number, count: number): THREE.Vector3[] => Array.from({ length: count + 1 }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const narrow = c > 0 ? 1 - 0.26 * c ** 3 : 1 - 0.1 * c * c;
      return mid.clone().addScaledVector(along, shift).addScaledVector(v3(1, 0, 0), s * wide(t0) * narrow * 1.09).addScaledVector(upward, c * (c > 0 ? up(t0) : down(t0)) * 1.09);
    });
    for (let k = 0; k < 3; k++) red.tube(ring(-0.012 + k * 0.012, 24), () => 0.0085, 9);
    const knot = ring(0, 24)[12]!.clone();
    knot.addScaledVector(along, 0.006);
    const hang = (sign: number): THREE.Vector3[] => [knot.clone(), knot.clone().add(v3(sign * 0.024, -0.03, 0.02)), knot.clone().add(v3(sign * 0.04, -0.09, 0.034)), knot.clone().add(v3(sign * 0.036, -0.17, 0.05))];
    for (const e of signs) red.tube(spline(hang(e), 20), (t) => 0.0085 + 0.006 * t, 10, { domeEnd: true });
    red.blob(place(knot.x, knot.y - 0.002, knot.z + 0.004, 0.022, 0.02, 0.02), 14);
  }

  // The head is joined to the body, so that each material needs one mesh.
  head.updateMatrix();
  const buildMerged = (ofBody: Sculpt, ofHead: Sculpt): THREE.BufferGeometry | null => {
    const parts = [ofBody.build(), ofHead.empty ? undefined : ofHead.build().applyMatrix4(head.matrix)].filter((g) => g !== undefined);
    if (!parts.length) return null;
    const merged = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    return merged ?? null;
  };
  return {
    hide: buildMerged(skin, face),
    horn: buildMerged(horn, horns),
    wool: wool === 'horns' ? buildCrimsonSkein(wool) : red.empty ? null : red.build(),
  };
}

function sculptBeast(name: string, spec: Beast, materials: BeastMaterials, seed: number, wool?: CrimsonPlace): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  const geos = sculptBeastGeometries(spec, seed, wool);
  const attach = (part: string, geometry: THREE.BufferGeometry | null, material: THREE.Material): void => {
    if (!geometry) return;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `${name}: ${part}`;
    mesh.castShadow = mesh.receiveShadow = true;
    addWithLOD(group, mesh, [0.022, 0.06], true);
  };
  attach('hide', geos.hide, materials.coat);
  attach('horns, hooves and eyes', geos.horn, materials.horn);
  attach('crimson wool', geos.wool, materials.wool);
  return tagSource(group, 'beis_hamitbachayim');
}

/** Export raw high-resolution anatomical hide & horn/hoof/eye geometries for offline Blender PBR baking (zero crimson wool). */
export function buildBeastGeometryForBake(kind: 'bull' | 'goat' | 'lamb'): { hide: THREE.BufferGeometry; horn: THREE.BufferGeometry } {
  const [spec, seed] = kind === 'bull'
    ? [YOUNG_BULL, 11] as const
    : kind === 'goat'
      ? [HE_GOAT, 23] as const
      : [LAMB, 31] as const;
  const geos = sculptBeastGeometries(spec, seed);
  if (!geos.hide || !geos.horn) {
    geos.hide?.dispose();
    geos.horn?.dispose();
    throw new Error(`Failed to build ${kind} bake geometry`);
  }
  return { hide: geos.hide, horn: geos.horn };
}

// ---------------------------------------------------------------------------
// The lots. Yoma 3:9, 4:1.
// ---------------------------------------------------------------------------

/** Letters cut into burnished gold, or into boxwood as before the days of Ben Gamla. Yoma 3:9. */
function engraved(text: string, gold: boolean): THREE.MeshStandardMaterial {
  const [w, h] = [768, 448];
  const canvas = () => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const [colour, relief] = [canvas(), canvas()];
  const map = new THREE.CanvasTexture(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(relief);
  bumpMap.anisotropy = 8;
  const font = '"Frank Ruhl Libre Variable", "Frank Ruhl Libre", "David Libre", "Noto Serif Hebrew", "Times New Roman", serif';
  const tones = gold ? ['#e2ad3f', '#4a2505', '#a36a17'] as const : ['#c9a163', '#3a1f0c', '#8a6231'] as const;
  const draw = (): void => {
    for (const [target, ground, ink, edge] of [[colour, ...tones], [relief, '#c0c0c0', '#202020', '#505050']] as const) {
      const c = target.getContext('2d')!;
      c.fillStyle = ground;
      c.fillRect(0, 0, w, h);
      if (!gold) {
        // The grain of the wood.
        c.lineWidth = 2;
        c.strokeStyle = target === colour ? 'rgba(112, 74, 34, 0.28)' : 'rgba(120, 120, 120, 0.5)';
        for (let i = 0; i < 46; i++) {
          c.beginPath();
          for (let x = 0; x <= w; x += 32) c.lineTo(x, i * 10 + 7 * Math.sin(i * 1.7 + x * 0.006) + 3 * Math.sin(i * 4.1 + x * 0.013));
          c.stroke();
        }
      }
      c.strokeStyle = edge;
      c.lineWidth = 10;
      c.strokeRect(30, 30, w - 60, h - 60);
      c.lineWidth = 4;
      c.strokeRect(50, 50, w - 100, h - 100);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.direction = 'rtl';
      c.font = `700 250px ${font}`;
      c.fillStyle = ink;
      c.fillText(text, w / 2, h * 0.54, w * 0.8);
    }
    map.needsUpdate = bumpMap.needsUpdate = true;
  };
  draw();
  // Draw again once the Hebrew font of the page has arrived.
  document.fonts?.load(`700 250px ${font}`, text).then(draw, () => undefined);
  const goralMat = new THREE.MeshStandardMaterial({ name: `goral ${text}`, map, bumpMap, bumpScale: 2.4, metalness: gold ? 0.92 : 0, roughness: gold ? 0.27 : 0.55 });
  goralMat.defines = { TB_NO_POINT_LIGHTS: '' };
  return goralMat;
}

/** The box for the lots on its stand, with both lots on view at its foot. */
function buildKalpi(materials: MaterialLibrary, linen: THREE.Material): THREE.Group {
  const { workshop: w, finish } = createWorkshop(materials, 'kalpi_lottery');
  const { m } = w;
  const gold = m.pureGold;
  const boxwood = new THREE.MeshStandardMaterial({ name: 'Eshkeroa boxwood', color: 0xc8aa70, roughness: 0.8 });
  boxwood.defines = { TB_NO_POINT_LIGHTS: '' };
  const stand = w.section('Kalpi stand', 'azarah', KALPI);
  // Marble stand: two steps, a moulded shaft and a broad table.
  box(stand, m.avneiKachal, [0, 0.07, 0], [1.62, 0.14, 1.95], 0.02);
  box(stand, m.avneiShish, [0, 0.2, 0], [1.42, 0.14, 1.75], 0.03);
  box(stand, m.avneiShish, [0, 0.86, 0], [0.94, 1.2, 1.24], 0.03);
  for (const s of signs) {
    for (const [x, z, turn] of [[s * 0.472, 0, 1], [0, s * 0.622, 0]] as const) {
      const size: Vec3 = turn ? [0.03, 0.8, 0.8] : [0.56, 0.8, 0.03];
      box(stand, m.avneiKachal, [x, 0.86, z], size, 0.01);
      const mark = new THREE.Group();
      mark.position.set(x * 1.03, 0.86, z * 1.03);
      mark.rotation.y = turn ? (s * Math.PI) / 2 : s > 0 ? 0 : Math.PI;
      stand.add(mark);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        oval(mark, gold, [Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.012], [0.055, 0.055, 0.02], 10);
      }
      oval(mark, gold, [0, 0, 0.02], [0.05, 0.05, 0.03], 12);
    }
  }
  box(stand, m.avneiShish, [0, 1.51, 0], [1.14, 0.1, 1.44], 0.03);
  box(stand, m.avneiShish, [0, 1.62, 0], [1.42, 0.13, 1.86], 0.035);
  // Plain boxwood box, open above: wide enough for two hands and no more (Yoma 39a).
  const top = 1.685;
  const chest = w.section('Kalpi', 'kohen_gadol', [KALPI[0], KALPI[1] + top, KALPI[2] - 0.12]);
  const [cw, ch, cd, wall] = [0.8, 0.66, 1.0, 0.07];
  box(chest, boxwood, [0, 0.04, 0], [cw + 0.08, 0.08, cd + 0.08], 0.018);
  for (const side of signs) {
    box(chest, boxwood, [(side * (cw - wall)) / 2, 0.08 + ch / 2, 0], [wall, ch, cd], 0.012);
    box(chest, boxwood, [0, 0.08 + ch / 2, (side * (cd - wall)) / 2], [cw - 2 * wall, ch, wall], 0.012);
  }
  const built = finish().group;

  // The two lots lie inside the open box.
  const lots = tagSource(new THREE.Group(), 'kohen_gadol');
  lots.name = 'Goralos';
  lots.position.set(...meters([KALPI[0], KALPI[1] + top, KALPI[2] - 0.12]));
  const tilt = (x: number) => new THREE.Matrix4().makeRotationX(-0.32).setPosition(x, 0.086, 0.315);
  const plates: THREE.BufferGeometry[] = [];
  for (const [text, side] of [['לה׳', 1], ['לעזאזל', -1]] as const) {
    plates.push(new THREE.BoxGeometry(0.28, 0.166, 0.013).applyMatrix4(tilt(side * 0.162)));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.268, 0.154).translate(0, 0, 0.0074).applyMatrix4(tilt(side * 0.162)), engraved(text, true));
    face.name = `Goral ${text}`;
    face.receiveShadow = true;
    lots.add(face);
  }
  const plate = new THREE.Mesh(mergeGeometries(plates), materials.pureGold);
  plate.name = 'Goralos: plates';
  plate.castShadow = plate.receiveShadow = true;
  lots.add(plate);
  built.add(lots);
  built.userData.kalpiBoxwood = boxwood;

  // A linen cloth over the table. It hangs in soft folds down the two long sides.
  const cloth = new Sculpt();
  const [reach, length, height] = [0.72 * AMAH, 0.88 * AMAH, top * AMAH];
  cloth.grid(90, 64, (i, j, o) => {
    const along = (i / 90) * 2 - 1;
    const across = (j / 64) * 2 - 1;
    const side = Math.sign(across);
    const drop = Math.max(0, Math.abs(across) - 0.5) / 0.5;
    const fall = drop * (0.27 + 0.02 * Math.cos(along * 9));
    const fold = smoothstep(drop, 0.05, 1) * (0.011 * Math.sin(along * 21 + side) + 0.006 * Math.sin(along * 47));
    o.x = side * (Math.min(1, Math.abs(across) / 0.5) * reach + (drop > 0 ? 0.004 + fold + 0.012 * drop : 0));
    o.y = height + 0.0035 - fall;
    o.z = along * length;
    o.u = along * 4; o.v = across * 4;
    // A woven border of techeiles near the hem.
    if (drop > 0.76 && drop < 0.86) { o.r = 0.07; o.g = 0.13; o.b = 0.36; }
  }, { outward: v3(0, 1, 0) });
  const cover = new THREE.Mesh(cloth.build(), linen);
  cover.name = 'Kalpi cloth';
  cover.position.set(...meters(KALPI));
  cover.castShadow = cover.receiveShadow = true;
  built.add(cover);
  return built;
}

// ---------------------------------------------------------------------------
// Lashon shel Zehoris. Yoma 6:8.
// ---------------------------------------------------------------------------

const CRIMSON = new THREE.Color('#b8141c');
const SNOW = new THREE.Color('#faf8f2');
/** Seconds for the crimson to turn white. */
const WHITENING = 4;

/** Dyed wool with the weave of the Me'il. */
function woolMaterial(materials: MaterialLibrary, name: string, vertexColors: boolean): THREE.MeshPhysicalMaterial {
  const weave = materials.meilTecheiles;
  const woolMat = new THREE.MeshPhysicalMaterial({
    name, vertexColors, color: CRIMSON, normalMap: weave.normalMap, normalScale: weave.normalScale.clone(),
    roughness: 0.84, metalness: 0, sheen: 0.7, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xff9a8c), side: THREE.DoubleSide,
  });
  woolMat.defines = { TB_NO_POINT_LIGHTS: '' };
  return woolMat;
}

/** Where the wool hangs: half the distance between its hooks, the plane before the wall, and the height of the hooks. */
interface ThreadPlace { jamb: number; front: number; hook: number }

/**
 * A broad strip of wool tied to both jambs of the Ulam. It hangs low in the opening of forty amos,
 * where everyone in the Azarah can see it. `update` writes into the buffers of one mesh and allocates nothing.
 */
function buildCrimsonThread(materials: MaterialLibrary, { jamb, front, hook }: ThreadPlace): { group: THREE.Group; update: (elapsed: number) => void; whiten: (share: number) => void } {
  const group = tagSource(new THREE.Group(), 'four_sacred_dyes');
  group.name = 'lashon_shel_zehoris';
  const wool = woolMaterial(materials, 'lashon shel zehoris', false);
  const [dip, fall] = [3.1, 7.4];
  /** Writes the place of a point into `at`, in amos. */
  const at = { x: 0, y: 0, z: 0 };
  interface Strip { rows: number; cols: number; first: number; point: (u: number, v: number, t: number) => void }
  const strips: Strip[] = [];
  const parts: THREE.BufferGeometry[] = [];
  let corners = 0;
  const add = (rows: number, cols: number, length: number, width: number, point: Strip['point']): void => {
    const geometry = new THREE.PlaneGeometry(1, 1, cols, rows);
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * amah(width) * 2, uv.getY(i) * amah(length) * 2);
    strips.push({ rows, cols, first: corners, point });
    parts.push(geometry);
    corners += uv.count;
  };
  // Swag from jamb to jamb. Gathered at the hooks, it opens into soft folds between them.
  add(120, 20, 2 * jamb + 1.1, 1.5, (u, v, t) => {
    const s = u * 2 - 1;
    const open = Math.sqrt(Math.max(0, 1 - s ** 6));
    const breeze = Math.cos((s * Math.PI) / 2);
    const gust = 0.65 + 0.35 * Math.sin(t * 0.37);
    const sway = breeze * gust * (0.3 * Math.sin(t * 0.83 + s * 1.2) + 0.11 * Math.sin(t * 1.9 - s * 3.4));
    const ripple = breeze * 0.05 * Math.sin(s * 15 - t * 2.1) * (0.4 + v);
    const w = 0.16 + 0.62 * open;
    const fold = 0.12 * open * Math.sin(v * 5.6 + s * 0.8) + 0.03 * Math.sin(v * 17 + s * 5);
    at.x = front + 0.14 + sway + fold + ripple;
    at.y = hook - dip * (1 - s * s) - v * w * (1 + 0.1 * breeze) + 0.05 * breeze * Math.sin(t * 1.1 + s * 2);
    at.z = s * jamb;
  });
  const hooks: THREE.BufferGeometry[] = [];
  const knots: THREE.BufferGeometry[] = [];
  for (const side of signs) {
    // A loose end down each jamb, cut in a swallowtail.
    add(60, 14, fall, 1, (u, v, t) => {
      const loose = u * u;
      const w = lerp(0.13, 0.46, Math.sqrt(u));
      const cut = u > 0.9 ? (1 - Math.abs(v)) * 0.7 * ((u - 0.9) / 0.1) : 0;
      const swing = loose * (0.24 * Math.sin(t * 0.95 + side) + 0.09 * Math.sin(t * 2.3 + u * 5 + side));
      const fold = 0.1 * Math.sin(v * 4.6 + u * 2.4) * Math.sqrt(u) + 0.04 * loose * Math.sin(u * 14 - t * 2.4);
      at.x = front + 0.2 + fold + Math.abs(swing) * 0.6;
      at.y = hook - 0.1 - u * fall + cut;
      at.z = side * jamb + v * w + swing * 0.8;
    });
    // Knot and golden hook.
    const knot = new Sculpt();
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + side;
      const r = amah(0.2);
      const loop = Array.from({ length: 22 }, (_, i) => {
        const b = (i / 21) * Math.PI * 2;
        return v3(amah(0.1) * Math.sin(b * 2 + a), Math.cos(b) * r * (1 + 0.1 * k), Math.sin(b) * r * Math.cos(a * 0.5 + 0.4));
      });
      knot.tube(loop, () => amah(0.085), 10);
    }
    const tied = knot.build();
    tied.deleteAttribute('color');
    knots.push(tied.translate(...meters([front + 0.2, hook - 0.08, side * jamb])));
    hooks.push(new THREE.TorusGeometry(amah(0.34), amah(0.05), 14, 40).rotateY(Math.PI / 2).translate(...meters([front + 0.04, hook + 0.1, side * jamb])));
  }
  // All the wool is one mesh. The strips come first, so that their corners can be found by number.
  const cloth = new THREE.Mesh(mergeGeometries([...parts, ...knots]), wool);
  cloth.name = 'crimson wool';
  const gold = new THREE.Mesh(mergeGeometries(hooks), materials.pureGold);
  gold.name = 'hooks';
  for (const mesh of [cloth, gold]) {
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  // It sways, so its bounds are given once with room to spare.
  const bounds = new THREE.Box3(v3(...meters([front - 1, hook - fall - 1, -jamb - 1.5])), v3(...meters([front + 2, hook + 1.5, jamb + 1.5])));
  group.userData.worldBounds = bounds;
  cloth.geometry.boundingBox = bounds;
  cloth.geometry.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
  const position = cloth.geometry.getAttribute('position') as THREE.BufferAttribute;
  const normal = cloth.geometry.getAttribute('normal') as THREE.BufferAttribute;
  const [p, n] = [position.array as Float32Array, normal.array as Float32Array];
  const update = (elapsed: number): void => {
    for (let s = 0; s < strips.length; s++) {
      const { rows, cols, first, point } = strips[s]!;
      const w = cols + 1;
      for (let i = 0, k = first * 3; i <= rows; i++) {
        for (let j = 0; j <= cols; j++, k += 3) {
          point(i / rows, (j / cols) * 2 - 1, elapsed);
          p[k] = at.x * AMAH; p[k + 1] = at.y * AMAH; p[k + 2] = at.z * AMAH;
        }
      }
      // Normals from the neighbours along both edges of the cloth.
      for (let i = 0; i <= rows; i++) {
        for (let j = 0; j <= cols; j++) {
          const k = (first + i * w + j) * 3;
          const a = (first + Math.min(rows, i + 1) * w + j) * 3;
          const b = (first + Math.max(0, i - 1) * w + j) * 3;
          const c = (first + i * w + Math.min(cols, j + 1)) * 3;
          const d = (first + i * w + Math.max(0, j - 1)) * 3;
          const x1 = p[a]! - p[b]!, y1 = p[a + 1]! - p[b + 1]!, z1 = p[a + 2]! - p[b + 2]!;
          const x2 = p[c]! - p[d]!, y2 = p[c + 1]! - p[d + 1]!, z2 = p[c + 2]! - p[d + 2]!;
          const x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2;
          const l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
          n[k] = x * l; n[k + 1] = y * l; n[k + 2] = z * l;
        }
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  };
  const whiten = (share: number): void => {
    wool.color.copy(CRIMSON).lerp(SNOW, share);
    wool.sheenColor.set(0xff9a8c).lerp(SNOW, share);
    // As if lit from within once it is white.
    wool.emissive.copy(SNOW);
    wool.emissiveIntensity = 0.42 * share * share;
  };
  update(0);
  whiten(0);
  return { group, update, whiten };
}

// ---------------------------------------------------------------------------
// The cloud over the Kapores. Vayikra 16:13.
// ---------------------------------------------------------------------------

const CLOUD_VERTEX = /* glsl */ `
attribute vec4 aPuff;
attribute vec4 aSeed;
attribute float aKind;
uniform float uTime;
uniform vec3 uSource;
uniform float uFloor;
varying vec2 vUv;
varying vec3 vWorld;
varying float vSeed;
varying float vFade;
varying float vWarm;
void main() {
  vec3 centre = aPuff.xyz;
  float size = aPuff.w;
  vFade = 1.0;
  if (aKind < 0.5) {
    // Straight up from the coals like a staff, then out under the ceiling.
    float life = fract(uTime / 15.0 + aSeed.x);
    float spread = smoothstep(0.45, 1.0, life);
    float turn = aSeed.y * 6.2831853 + life * 1.5;
    centre = uSource + vec3(cos(turn) * spread * 1.5, life * 3.3, sin(turn) * spread * 1.9);
    size = mix(0.16, 1.5, pow(life, 0.75));
    vFade = smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.72, 1.0, life));
    vWarm = 1.0 - smoothstep(0.0, 0.4, life);
  } else {
    float t = uTime * mix(0.10, 0.19, aSeed.x) + aSeed.y * 40.0;
    centre += vec3(sin(t), 0.45 * sin(t * 1.31 + 1.7), cos(t * 0.83)) * mix(0.14, 0.34, aSeed.z);
    size *= 1.0 + 0.1 * sin(t * 1.7);
    vWarm = 0.35 * (1.0 - smoothstep(0.28, 2.88, centre.y - uFloor));
  }
  vSeed = aSeed.w * 37.0;
  vec4 world = modelMatrix * vec4(centre, 1.0);
  vec4 mv = viewMatrix * world;
  float spin = aSeed.z * 6.2831853 + uTime * (aSeed.w - 0.5) * 0.07;
  vec2 corner = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * position.xy;
  mv.xy += corner * size;
  vUv = position.xy;
  // The place of this corner of the puff, not of its centre, for the soft edges at the floor and the walls.
  vWorld = cameraPosition + transpose(mat3(viewMatrix)) * mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const CLOUD_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
varying float vSeed;
varying float vFade;
varying float vWarm;
uniform float uTime;
uniform vec3 uGlow;
uniform vec3 uLow;
uniform vec3 uHigh;
${GLSL_NOISE}
void main() {
  float r = length(vUv) * 2.0;
  if (r > 1.0) discard;
  vec2 p = vUv * 2.1 + vSeed;
  float t = uTime * 0.085;
  float warp = tbFbm3(vec3(p * 0.9, t + vSeed));
  float n = tbFbm3(vec3(p * 1.5 + warp * 1.4, t * 1.4 + vSeed * 0.7));
  float body = 1.0 - smoothstep(0.1, 1.0, r + (0.5 - n) * 0.85);
  float density = body * body * smoothstep(0.12, 0.7, n + 0.14);
  float near = smoothstep(0.5, 2.1, length(vWorld - cameraPosition));
  vec3 room = smoothstep(vec3(0.0), vec3(0.55), vWorld - uLow) * smoothstep(vec3(0.0), vec3(0.55), uHigh - vWorld);
  float alpha = 0.38 * density * vFade * near * room.x * room.y * room.z;
  if (alpha < 0.002) discard;
  // Rolls of the cloud catch the light above, while the lower pillar catches warm fireglow from the Machtah coals.
  float light = 0.72 + 0.68 * smoothstep(0.32, 0.78, n) + 0.24 * vUv.y + 0.45 * vWarm;
  vec3 tint = mix(vec3(1.0, 0.95, 0.85), vec3(1.0, 0.62, 0.24), vWarm);
  gl_FragColor = vec4(uGlow * tint * light * alpha, alpha * 0.86);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** The walls, the floor and the ceiling of the Kodesh HaKodashim, in amos. */
interface HolyRoom { low: Vec3; high: Vec3 }

interface HolyCloud {
  group: THREE.Group;
  update: (elapsed: number) => void;
  setAtmosphere: (state: AtmosphereState) => void;
  /** Move the fire-pan, and the smoke that rises from it, by `dx` metres along X. The cloud still fills the same room. */
  shift: (dx: number) => void;
}

/**
 * The cloud that fills the room, and the thin pillar that feeds it. Every frame depends on `elapsed` alone.
 * The cloud is one ray-marched box. The pillar is a hand wide, far less than one step through a room of twenty amos,
 * so it keeps its own puffs: one draw each.
 */
function buildHolyCloud(source: Vec3, { low, high }: HolyRoom): HolyCloud {
  const group = new THREE.Group();
  group.name = 'holy_of_holies_incense';
  const rand = seededRandom(1613);
  const rising = 22;
  const puffs: number[] = [];
  const seeds: number[] = [];
  for (let i = 0; i < rising; i++) {
    seeds.push(i / rising, rand(), rand(), rand());
    puffs.push(0, 0, 0, 1);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('aPuff', new THREE.InstancedBufferAttribute(new Float32Array(puffs), 4));
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
  geometry.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(rising), 1));
  geometry.instanceCount = rising;
  geometry.boundingSphere = new THREE.Sphere(v3(source[0], source[1] + 1.7, source[2]), 4.2);
  const uniforms = {
    uLow: { value: v3(...meters(low)) },
    uHigh: { value: v3(...meters(high)) },
    uFloor: { value: amah(low[1]) },
    uTime: { value: 0 },
    uSource: { value: v3(...source) },
    uGlow: { value: new THREE.Color(1.38, 1.18, 0.86) },
  };
  const pillar = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    name: 'ketores cloud', vertexShader: CLOUD_VERTEX, fragmentShader: CLOUD_FRAGMENT, uniforms,
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  pillar.name = 'pillar of smoke from the Machtah';
  pillar.renderOrder = 25;

  const [from, to] = [meters(low), meters(high)];
  const foot: Vec3 = [(from[0] + to[0]) / 2, from[1], (from[2] + to[2]) / 2];
  const volume = createVolumePlume({
    mode: 'ketores_cloud',
    name: 'cloud of Ketores',
    size: [to[0] - from[0], to[1] - from[1], to[2] - from[2]],
    base: foot,
    source: [source[0] - foot[0], source[1] - foot[1], source[2] - foot[2]],
  });
  const cloud = volume.mesh;
  const home = { x: cloud.position.x, source: volume.material.uniforms.uSource!.value.x as number };
  group.add(cloud, pillar);
  // It never leaves the room.
  group.userData.worldBounds = new THREE.Box3(v3(...meters([low[0] + 0.1, low[1] + 0.1, low[2] + 0.1])), v3(...meters([high[0] - 0.1, high[1] - 0.1, high[2] - 0.1])));
  const { uSunColor, uAmbient } = volume.material.uniforms;
  const setGlow = (beamStrength: number): void => {
    uniforms.uGlow.value.setRGB(0.96, 0.78, 0.52).lerp(new THREE.Color(1.38, 1.18, 0.86), beamStrength);
    // No sunbeam reaches this room. The cloud takes the same light of the hour as the pillar, from above.
    uSunColor!.value.copy(uniforms.uGlow.value).multiplyScalar(0.52);
    uAmbient!.value.copy(uniforms.uGlow.value).multiplyScalar(0.40);
  };
  setGlow(1);
  return {
    group,
    update(elapsed) {
      uniforms.uTime.value = elapsed;
      volume.update(elapsed);
    },
    setAtmosphere({ beamStrength }) { setGlow(beamStrength); },
    shift(dx) {
      group.position.x = dx;
      cloud.position.x = home.x - dx;
      volume.material.uniforms.uSource!.value.x = home.source + dx / cloud.scale.x;
    },
  };
}

// ---------------------------------------------------------------------------
// The people of the daily service
// ---------------------------------------------------------------------------

/** Writes the time that moves the flames and the cloth. One write serves every stage of every era. */
interface Clock { readonly uTime: { value: number } }

const linear = (hex: number): RGB => new THREE.Color(hex).toArray() as unknown as RGB;
const tone = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
const mixed = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const bell = (x: number, centre: number, width: number): number => Math.exp(-(((x - centre) / width) ** 2));
const TAU = Math.PI * 2;

const LINEN = linear(0xeae4d6);
const SKIN = linear(0xc7946f);
const BLACK_HAIR = linear(0x2e2018);
const BROWN_HAIR = linear(0x5f4029);
const GREY_HAIR = linear(0xaaa59c);
const BARK = linear(0x5a3d28);
const SHIRT_WHITE = linear(0xf3f1ea);
const HAT_DARK = linear(0x16171d);
const HAT_BAND = linear(0x0b0c10);
const SHTREIMEL_FUR = linear(0x3a2315);
const SHTREIMEL_TOP = linear(0x16161c);
const SPODIK_FUR = linear(0x231914);
const YERUSHALMI_GOLD = linear(0xc89a40);
const YERUSHALMI_CREAM = linear(0xe8d9b0);
const TIE_DARK = linear(0x151c30);
const KIPPAH_DARK = linear(0x181c26);
const SERUGAH_BLUE = linear(0x284e8a);
const SERUGAH_GOLD = linear(0xc7a24b);
const GARTEL = linear(0x101116);
const BELT_DARK = linear(0x271d16);
const TROUSER_NAVY = linear(0x1e283b);
/** The sash of a Kohen is woven from linen and three dyed wools. Rambam, Klei HaMikdash 8:1. */
const AVNET: readonly RGB[] = [linear(0x9b2129), linear(0x34508f), linear(0x7a3563), linear(0xcfc3ad)];

/**
 * Cloth, skin and hand-held things in one material, so that all the people of a stage need one draw.
 * `uv.x` is polish (1 = metal) or, below zero, how far the point moves with the breath or the wind, in metres.
 * `uv.y` is the light of the fires near it, which `Prop.finish` works out.
 */
function castMaterial({ uTime }: Clock): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ name: 'people of the service', vertexColors: true, roughness: 0.84, side: THREE.DoubleSide });
  const swap = (source: string, from: string, to: string): string => {
    if (!source.includes(from)) throw new Error(`avodahSequences: shader text not found: ${from}`);
    return source.replace(from, to);
  };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = swap(swap(shader.vertexShader,
      '#include <common>', '#include <common>\nuniform float uTime;\nvarying vec2 vTbCast;\nvarying vec3 vTbPlace;'),
      '#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      vTbCast = uv;
      vTbPlace = position;
      float tbMoves = max(-uv.x, 0.0);
      // A cloth that is waved runs in short ripples. A standing figure only shifts its weight.
      float tbWaved = step(0.02, tbMoves);
      float tbPhase = dot(position, mix(vec3(0.9, 0.0, 1.3), vec3(4.0, 7.0, 5.0), tbWaved));
      transformed.x += tbMoves * sin(uTime * mix(0.83, 3.4, tbWaved) + tbPhase);
      transformed.z += tbMoves * 0.8 * sin(uTime * mix(0.67, 2.7, tbWaved) + tbPhase * 1.31 + 1.0);`);
    shader.fragmentShader = swap(swap(swap(swap(shader.fragmentShader,
      '#include <common>', `#include <common>\nuniform float uTime;\nvarying vec2 vTbCast;\nvarying vec3 vTbPlace;\n${GLSL_NOISE}`),
      '#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
      float tbMetal = clamp(vTbCast.x, 0.0, 1.0);
      float tbThread = tbNoise3(vTbPlace * vec3(58.0, 34.0, 58.0)) - 0.5;
      diffuseColor.rgb *= 1.0 + tbThread * mix(0.15, 0.06, tbMetal);
      roughnessFactor = mix(roughnessFactor, 0.28 + tbThread * 0.1, tbMetal);`),
      '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = max(metalnessFactor, tbMetal);'),
      '#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.42, 0.13) * vTbCast.y * (0.8 + 0.4 * tbNoise2(vec2(uTime * 2.3, vTbPlace.x * 0.4)));`);
  };
  material.customProgramCacheKey = () => 'people-of-the-service';
  material.userData.tsl = { uTime };
  return material;
}

/** A flame, or with `pool` the light that it throws on the floor. In metres. `glow` is the strength of its halo. */
interface Flame { at: THREE.Vector3; size: number; broad: number; glow: number; pool: boolean }

/** Flames on cards that turn to the eye, and pools of light that lie on the floor. All of one stage are one draw. */
function flameMaterial({ uTime }: Clock): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'flames of the service', uniforms: { uTime }, side: THREE.DoubleSide,
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      attribute vec4 aSpot;
      attribute vec4 aFlame;
      varying vec2 vPlace;
      varying vec4 vFlame;
      ${GLSL_BILLBOARD}
      void main() {
        vFlame = aFlame;
        vec3 centre = (modelMatrix * vec4(aSpot.xyz, 1.0)).xyz;
        vec3 toEye, right;
        tbBillboard(cameraPosition - centre, toEye, right);
        // It leans a little towards an eye that looks from above, so that the halo stays round.
        vec3 up = normalize(vec3(0.0, 1.0, 0.0) - toEye * toEye.y * 0.7);
        vec2 p = position.xy * 4.2;
        if (aFlame.w > 0.5) { right = vec3(1.0, 0.0, 0.0); up = vec3(0.0, 0.0, 1.0); p = position.xy * 2.0; }
        else p.y += 0.45;
        vPlace = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(centre + (right * p.x + up * p.y) * aSpot.w, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vPlace;
      varying vec4 vFlame;
      ${GLSL_NOISE}
      void main() {
        float seed = vFlame.x * 37.7;
        float t = uTime * 1.7 + seed;
        float beat = 0.88 + 0.24 * tbNoise2(vec2(t * 1.9, seed + 3.0));
        if (vFlame.w > 0.5) {
          float far = length(vPlace);
          float fall = 1.0 - smoothstep(0.0, 1.0, far);
          float core = pow(fall, 1.35);
          float inner = pow(fall, 3.0);
          vec3 poolCol = mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.62, 0.22), inner) * core * beat * vFlame.z;
          gl_FragColor = vec4(poolCol, 0.0);
        } else {
          float y = max(vPlace.y, 0.0);
          float x = vPlace.x;
          // The draught bends the whole flame, and small eddies run up its edges.
          x += (tbNoise2(vec2(t * 0.6, seed)) - 0.5) * 0.5 * y * y;
          x += (tbNoise2(vec2(x * 2.1 + seed, y * 2.3 - t * 1.35)) - 0.5) * 0.46 * smoothstep(0.05, 0.85, y);
          x += (tbNoise2(vec2(x * 5.3 - seed, y * 5.1 - t * 2.6)) - 0.5) * 0.13 * smoothstep(0.15, 0.9, y);
          float tall = 0.80 + 0.24 * tbNoise2(vec2(seed + 9.0, t * 1.1));
          float v = y / tall;
          // Smooth curved teardrop silhouette with soft tip taper (no white diamond clip or sharp cusp).
          float profile = pow(sin(3.1416 * clamp(v, 0.0, 1.0)), 0.78) * (1.0 - 0.38 * v);
          float wide = vFlame.y * 0.28 * profile + 1e-4;
          float inside = 1.0 - pow(min(abs(x) / wide, 1.0), 1.45);
          float tipFade = 1.0 - smoothstep(0.64, 1.0, v);
          float body = smoothstep(0.0, 0.58, inside) * tipFade * smoothstep(-0.02, 0.08, vPlace.y);
          float heat = clamp(inside * 0.92, 0.0, 1.0) * (1.0 - 0.7 * v);
          vec3 light = mix(vec3(0.92, 0.14, 0.01), vec3(1.0, 0.36, 0.04), smoothstep(0.05, 0.50, heat));
          light = mix(light, vec3(1.0, 0.62, 0.14), smoothstep(0.50, 0.98, heat));
          light *= body * mix(0.68, 0.96, heat);
          float r = length(vec2(vPlace.x, vPlace.y - 0.42));
          float halo = (exp(-3.6 * r * r) * 0.16 + exp(-3.0 * r) * 0.07) * (1.0 - smoothstep(0.95, 1.85, r));
          light += vec3(0.98, 0.44, 0.09) * halo * beat * vFlame.z;
          gl_FragColor = vec4(min(light, vec3(0.98, 0.76, 0.36)), body * 0.80);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function flameMesh(flames: readonly Flame[], material: THREE.Material): THREE.Mesh {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(flames.flatMap(({ at, size }) => [at.x, at.y, at.z, size])), 4));
  geometry.setAttribute('aFlame', new THREE.InstancedBufferAttribute(new Float32Array(flames.flatMap(({ broad, glow, pool }, i) => [(i * 0.618 + 0.17) % 1, broad, glow, pool ? 1 : 0])), 4));
  geometry.instanceCount = flames.length;
  const reach = new THREE.Box3();
  for (const { at, size } of flames) reach.expandByPoint(at.clone().addScalar(size)).expandByPoint(at.clone().addScalar(-size));
  geometry.boundingBox = reach;
  geometry.boundingSphere = reach.getBoundingSphere(new THREE.Sphere());
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'flames';
  mesh.renderOrder = 22;
  mesh.raycast = () => undefined;
  return mesh;
}

type ModernStyle =
  | 'chassidish'
  | 'chabad'
  | 'brisk'
  | 'flat_hat'
  | 'chazon_ish'
  | 'yerushalmi'
  | 'sefardi'
  | 'modox'
  | 'dati_leumi';

interface Garb {
  robe: RGB;
  /** The colours of the woven girdle. */
  sash: readonly RGB[];
  /** A cloak that is open in front. */
  mantle?: RGB;
  hat: 'migbaas' | 'scarf' | 'fedora' | 'homburg' | 'uphat' | 'shtreimel' | 'spodik' | 'kippah' | 'serugah';
  hatTint?: RGB;
  hair?: RGB;
  /** Length of the beard, in amos. */
  beard?: number;
  skin?: RGB;
  /** Kohanim and all visitors on Har HaBayis stand barefoot (Berachos 9:5, Beis HaBechirah 7:2). */
  barefoot?: boolean;
  /** Modern Bayis Shlishi Klal Yisrael civilian dress style. */
  modern?: ModernStyle;
  /** Dress shirt colour for modern civilian attire. */
  shirt?: RGB;
  /** Trouser colour for modern civilian attire. */
  trousers?: RGB;
  /** The sculpt that may take his place on `high` and `ultra`, with the dyes of its garments. */
  sculpt?: { asset: HeroHumanAsset; cloth?: number; mantle?: number; sash?: number; scarf?: number };
}

const KOHEN: Garb = { robe: LINEN, sash: AVNET, hat: 'migbaas', barefoot: true, sculpt: { asset: 'hero_kohen_lavan_sculpt' } };

/** Where the hands are and how the body is held, in amos. The right hand is on the side of -X. */
interface Stance {
  right?: Vec3;
  left?: Vec3;
  elbows?: { right?: Vec3; left?: Vec3 };
  /** Which way the palms face. */
  palms?: { right?: Vec3; left?: Vec3 };
  /** He holds a round vessel. A sculpt cups it with both hands, whose palms lie this far aside from its middle and from the palms of the simple person. */
  cup?: { aside: number; up: number; forward: number };
  /** How far the fingers are closed, 0..1: one number, or one for each from the forefinger on. */
  curl?: number | { right?: readonly number[] | number; left?: readonly number[] | number };
  lean?: number;
  /** The head turns to the left hand, and nods. */
  turn?: number;
  nod?: number;
}

// The robe by height, in amos: half width, half depth, and the depth of its folds as a share of them.
const ROBE_W = curve([[0, 0.5], [0.95, 0.425], [1.6, 0.375], [1.98, 0.345], [2.2, 0.385], [2.45, 0.41], [2.64, 0.42], [2.8, 0.375], [2.87, 0.31], [2.94, 0.19], [3.01, 0.135]]);
const ROBE_D = curve([[0, 0.43], [0.95, 0.345], [1.6, 0.295], [1.98, 0.26], [2.2, 0.295], [2.45, 0.295], [2.64, 0.275], [2.8, 0.215], [2.87, 0.18], [2.94, 0.15], [3.01, 0.13]]);
const ROBE_FOLD = curve([[0, 0.1], [1, 0.07], [1.75, 0.03], [1.98, 0.012], [2.2, 0.03], [2.6, 0.012], [2.8, 0]]);
// The skull by height above the neck: half width, half depth and the place of its centre.
const SKULL_W = curve([[-0.16, 0.12], [-0.06, 0.108], [0, 0.115], [0.06, 0.137], [0.14, 0.156], [0.25, 0.166], [0.34, 0.163], [0.43, 0.125], [0.5, 0]]);
const SKULL_D = curve([[-0.16, 0.12], [-0.06, 0.115], [0, 0.14], [0.06, 0.172], [0.14, 0.192], [0.25, 0.206], [0.34, 0.2], [0.43, 0.15], [0.5, 0]]);
const SKULL_Z = curve([[-0.16, -0.03], [-0.06, -0.005], [0, 0.028], [0.06, 0.034], [0.14, 0.022], [0.25, 0.004], [0.34, -0.004], [0.5, -0.01]]);
const HIP = 1.72;
const [UPPER_ARM, FOREARM] = [0.64, 0.6];

type Corner = Parameters<Parameters<Sculpt['grid']>[2]>[2];

/** Draws people and what they hold with the one material of `castMaterial`. All lengths are in amos. */
class Troupe {
  /** Polish of what is drawn next, or the way that it moves in the wind. */
  private surface = 0;
  private seed = 0;
  constructor(private readonly p: Prop, private readonly material: THREE.Material) {}

  grid(rows: number, cols: number, at: (i: number, j: number, out: Corner) => void, options: Parameters<Sculpt['grid']>[3] = {}): void {
    this.p.of(this.material).grid(rows, cols, (i, j, o) => { o.u = this.surface; o.v = 0; at(i, j, o); }, options);
  }

  tube(path: readonly THREE.Vector3[], radius: (t: number, a: number) => number, sides: number, color: RGB | ((t: number, a: number) => RGB), ends: { domeStart?: boolean; domeEnd?: boolean } = { domeStart: true, domeEnd: true }): void {
    const { surface } = this;
    this.p.of(this.material).tube(path, radius, sides, { ...ends, color: typeof color === 'function' ? color : () => color, uv: () => [surface, 0] });
  }

  ball(x: number, y: number, z: number, r: Vec3 | number, color: RGB, sides = 10): void {
    const [a, b, c] = typeof r === 'number' ? [r, r, r] : r;
    this.p.of(this.material).blob(place(x, y, z, a, b, c), sides, color, [this.surface, 0]);
  }

  turned(profile: readonly (readonly [number, number])[], sides: number, color: RGB, ripple?: (i: number, a: number) => number): void {
    this.grid(profile.length - 1, sides, (i, j, o) => {
      const a = (j / sides) * TAU;
      const r = profile[i]![0] * (ripple?.(i, a) ?? 1);
      o.x = Math.sin(a) * r; o.y = profile[i]![1]; o.z = Math.cos(a) * r;
      [o.r, o.g, o.b] = color;
    }, { closed: true });
  }

  /** What `draw` adds is polished metal (1), cloth in the wind (below 0) or plain (0). */
  as(surface: number, draw: () => void): void {
    const before = this.surface;
    this.surface = surface;
    draw();
    this.surface = before;
  }

  /** One who stands at a place on the floor and faces +Z before the turn. `hold` draws what is in the palms. */
  person(x: number, z: number, turn: number, garb: Garb, stance: Stance = {}, hold?: (right: THREE.Vector3, left: THREE.Vector3) => void, y = 0, size = 1): void {
    this.seed = x * 1.7 + z * 2.9 + turn;
    const { sculpt } = garb;
    if (!sculpt) return this.p.within(x, y, z, () => this.body(garb, stance, hold), turn, size);
    // One whom a sculpt may replace is drawn apart from the others, and so is he without what he holds.
    const pose = heroHumanPose();
    pose.bend = stance.lean ?? 0;
    const palm = (way: Vec3 | undefined): HeroHumanPose['rightPalm'] => (!way || Math.abs(way[1]) < 0.7 ? 'in' : way[1] < 0 ? 'down' : 'up');
    this.p.within(x, y, z, () => {
      this.p.alone({ ...sculpt, pose }, () => this.body(garb, stance, (right, left) => {
        pose.right.copy(right);
        pose.left.copy(left);
      }));
      pose.rightPalm = palm(stance.palms?.right);
      pose.leftPalm = palm(stance.palms?.left);
      if (hold) this.as(0, () => hold(pose.right.clone(), pose.left.clone()));
      if (stance.cup) {
        const { aside, up, forward } = stance.cup;
        const middle = pose.right.clone().add(pose.left).multiplyScalar(0.5).add(v3(0, up, forward));
        pose.right.copy(middle).setX(middle.x - aside);
        pose.left.copy(middle).setX(middle.x + aside);
        pose.rightPalm = pose.leftPalm = 'cup';
      }
    }, turn, size);
  }

  private body(garb: Garb, stance: Stance, hold?: (right: THREE.Vector3, left: THREE.Vector3) => void): void {
    const { robe, sash, mantle, skin = SKIN } = garb;
    const { lean = 0 } = stance;
    const { seed } = this;
    // The trunk bends about the hips, and the skirt less and less towards the floor.
    const bent = (k: number): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(0, HIP, 0)
      .multiply(new THREE.Matrix4().makeRotationX(lean * k)).multiply(new THREE.Matrix4().makeTranslation(0, -HIP, 0));
    const trunk = bent(1);
    const point = v3(0, 0, 0);
    const bends = new Map<number, THREE.Matrix4>();
    const onBody = (x: number, y: number, z: number): THREE.Vector3 => {
      const k = smoothstep(y, 1.1, 2.1);
      let m = bends.get(k);
      if (!m) bends.set(k, (m = bent(k)));
      return point.set(x, y, z).applyMatrix4(m);
    };
    const folds = (a: number, y: number): number => 0.56 * Math.sin(a * 11 + seed + 0.5 * Math.sin(y * 1.7 + a * 2)) + 0.3 * Math.sin(a * 19 - seed * 2 + y * 0.8) + 0.2 * Math.sin(a * 5 + seed * 3 - y);
    /** One layer of cloth round the body, `out` further from it. */
    const layer = (from: number, to: number, rows: number, cols: number, out: (y: number) => number, paint: (y: number, a: number, j: number) => RGB, opening = 0): void => {
      this.grid(rows, cols, (i, j, o) => {
        const y = lerp(from, to, i / rows);
        const gap = opening * lerp(1, 0.75, smoothstep(y, 2.3, 2.9));
        const a = lerp(gap, TAU - gap, j / cols);
        const deep = ROBE_FOLD(y);
        const wave = folds(a, y);
        const k = 1 + deep * wave;
        const q = onBody(Math.sin(a) * (ROBE_W(y) * k + out(y)), y, Math.cos(a) * (ROBE_D(y) * k + out(y)));
        [o.x, o.y, o.z] = [q.x, q.y, q.z];
        if (this.surface === 0) o.u = -0.0035 * smoothstep(y, 0.2, 3);
        // The valleys of the folds, the armpits and the hem are in shade.
        const shade = (1 + Math.min(0, wave) * deep * 4.2) * (1 - 0.14 * bell(y, 2.45, 0.3) * Math.abs(Math.sin(a)) ** 4) * lerp(0.8, 1, smoothstep(y, from, from + 0.12));
        [o.r, o.g, o.b] = tone(paint(y, a, j), shade);
      }, { closed: opening === 0 });
    };
    const modern = garb.modern;
    if (modern) {
      const shirtColor = garb.shirt ?? SHIRT_WHITE;
      const trouserColor = garb.trousers ?? (modern === 'dati_leumi' ? TROUSER_NAVY : modern === 'yerushalmi' ? linear(0x15161c) : robe);
      const isYerushalmi = modern === 'yerushalmi';
      const isKapote = modern === 'chassidish' || isYerushalmi;
      const isFrock = modern === 'brisk' || modern === 'chazon_ish';
      const isLongCoat = isKapote || isFrock;
      const isNoTie = modern === 'brisk' || modern === 'chazon_ish';
      const hasTie = modern === 'flat_hat' || modern === 'sefardi' || modern === 'modox';
      const isShirtOnly = modern === 'dati_leumi';
      // Distinct separated trouser legs from ankle above bare feet up to hip/waist.
      const legTop = isShirtOnly ? 1.88 : isLongCoat ? 1.05 : 1.66;
      for (const s of signs) {
        const legPath = spline([v3(s * 0.165, 0.16, 0.03), v3(s * 0.168, lerp(0.16, legTop, 0.5), 0.01), v3(s * 0.172, legTop, 0)], 12)
          .map((q) => onBody(q.x, q.y, q.z).clone());
        this.tube(legPath, (t, a) => lerp(0.112, 0.164, t) * (1 + 0.08 * Math.cos(a) * Math.cos(a)), 16, (t) => tone(trouserColor, lerp(0.84, 0.96, t)), {});
      }
      if (isShirtOnly) {
        // Dati Leumi: trouser waistband + dark leather belt + crisp button-down Shabbat shirt + dangling white tzitzis.
        layer(1.56, 1.88, 6, 48, () => -0.01, () => trouserColor);
        layer(1.85, 1.95, 3, 48, () => 0.012, () => BELT_DARK);
        layer(1.94, 3.01, 20, 56, () => 0.0, (y, a) => {
          const front = Math.min(a, TAU - a);
          const placket = front < 0.09 && y < 2.92;
          return placket ? tone(shirtColor, 0.92) : shirtColor;
        });
      } else {
        // Tailored suit jacket (Chabad / Flat Hat / Sefardi / ModOx), long black frock (Brisk / Chazon Ish), or kapote/Yerushalmi kaftan.
        const hemY = isKapote ? 0.85 : modern === 'brisk' ? 0.96 : isFrock ? 1.08 : 1.48;
        const vStart = isNoTie ? 2.48 : 2.34;
        const vMax = isNoTie ? 0.34 : 0.44;
        layer(hemY, 3.01, isLongCoat ? 30 : 22, 60, (y) => (y < 1.9 ? 0.014 : 0.01), (y, a) => {
          const front = Math.min(a, TAU - a);
          const vSpan = vMax * clamp((y - vStart) / (2.92 - vStart), 0, 1);
          if (y > vStart && front < vSpan) {
            if (hasTie && front < 0.078 && y > vStart + 0.04 && y < 2.90) return TIE_DARK;
            return shirtColor;
          }
          if (!isYerushalmi && y > vStart - 0.08 && front >= vSpan && front < vSpan + 0.24) return tone(robe, 0.72);
          if (isYerushalmi) {
            // Golden-ochre & cream striped Old Yishuv Yerushalmi silk kaftan
            const stripe = Math.sin(a * 14);
            return stripe > 0.15 ? YERUSHALMI_GOLD : stripe < -0.55 ? tone(YERUSHALMI_GOLD, 0.72) : YERUSHALMI_CREAM;
          }
          return robe;
        });
        // Crisp white shirt collar around the neck (buttoned cleanly to the collar for Brisk & Chazon Ish)
        layer(2.90, 3.03, 4, 32, () => 0.018, () => shirtColor);
        if (isKapote) {
          // Black silk gartel tied around the waist with short side tassels
          layer(1.86, 2.05, 5, 56, (y) => 0.024 * Math.sqrt(Math.max(0, 1 - ((y - 1.955) / 0.1) ** 2)) + 0.008, () => GARTEL);
          const tassel = spline([v3(0.32, 1.94, 0.06), v3(0.37, 1.56, 0.08), v3(0.39, 1.24, 0.09)], 12).map((q) => onBody(q.x, q.y, q.z).clone());
          this.tube(tassel, (t) => lerp(0.024, 0.016, t), 6, GARTEL, {});
        }
      }
      // Dangling soft ivory wool tzitzis tassel at each side corner (compact gathered knot + slender splayed cords,
      // angled slightly away from the trouser leg so they never read as vertical trouser stripes).
      {
        const WOOL_IVORY = linear(0xe4ddce);
        const TECHEILES = linear(0x142a5c);
        const tzTop = isShirtOnly ? 1.84 : isFrock ? (modern === 'brisk' ? 1.02 : 1.12) : isYerushalmi ? 0.92 : isKapote ? 1.02 : 1.50;
        const tzLen = isFrock ? 0.27 : 0.22;
        const tzX = isFrock ? 0.38 : 0.35;
        const splay = isFrock ? [-0.026, -0.009, 0.009, 0.028] : [-0.02, 0.0, 0.02];
        for (const s of signs) {
          // Small tallis-katan corner fabric peeking cleanly below the jacket/frock edge.
          this.ball(s * tzX, tzTop + 0.015, 0.03, [0.028, 0.032, 0.042], tone(WOOL_IVORY, 0.94), 8);
          // Wrapped gedil knot neck gathering the cords at the corner (Techeiles #234CA4).
          this.ball(s * (tzX + 0.012), tzTop - 0.03, 0.035, [0.012, 0.026, 0.012], TECHEILES, 6);
          for (const [k, dz] of splay.entries()) {
            const outBow = 0.018 + 0.01 * (k % 2);
            const strand = [
              v3(s * (tzX + 0.012), tzTop - 0.035, 0.035 + dz * 0.25),
              v3(s * (tzX + 0.012 + outBow), tzTop - tzLen * 0.55, 0.042 + dz * 0.7),
              v3(s * (tzX + 0.01 + outBow * 1.4), tzTop - tzLen - 0.012 * (k % 2), 0.048 + dz),
            ].map((q) => onBody(q.x, q.y, q.z).clone());
            const strandColor = k === 1 ? TECHEILES : tone(WOOL_IVORY, 0.92 + 0.06 * (k % 2));
            this.tube(strand, () => 0.0042, 5, strandColor, { domeEnd: true });
          }
        }
      }
    } else {
      layer(garb.barefoot ? 0.13 : 0.03, 3.01, 38, 72, () => 0, () => robe);
      if (mantle) layer(0.42, 2.97, 32, 60, (y) => 0.055 * smoothstep(y, 3, 2.7) + 0.012, (y) => (Math.abs(y - 0.62) < 0.07 ? tone(mantle, 0.55) : mantle), 0.62);
      // The girdle, wound with a pattern that runs across it, and its two ends.
      layer(1.83, 2.13, 7, 72, (y) => 0.026 * Math.sqrt(Math.max(0, 1 - ((y - 1.98) / 0.15) ** 2)) + 0.008, (y, _, j) => sash[Math.floor((j >> 1) + (y - 1.83) * 20) % sash.length]!);
      for (const [k, x] of [-0.075, 0.07].entries()) {
        const low = 0.45 + k * 0.13;
        const way = spline([v3(x * 0.6, 1.95, ROBE_D(1.95) + 0.035), v3(x, 1.3, ROBE_D(1.3) + 0.065), v3(x * 1.25, low, ROBE_D(low) + 0.075)], 22).map((q) => onBody(q.x, q.y, q.z).clone());
        this.tube(way, (t, a) => (0.034 + 0.016 * t) * (1 - 0.72 * Math.abs(Math.sin(a))), 8, (t) => sash[Math.floor(t * 26 + k) % sash.length]!, {});
      }
    }
    for (const s of signs) {
      if (!garb.barefoot) {
        this.ball(s * 0.17, 0.05, 0.42, [0.095, 0.07, 0.2], linear(0x4a2f1e), 12);
        continue;
      }
      this.tube(spline([v3(s * 0.15, 0.17, 0.16), v3(s * 0.16, 0.115, 0.3), v3(s * 0.17, 0.065, 0.46), v3(s * 0.175, 0.045, 0.54)], 12), (t, a) => (0.068 + 0.016 * t) * (1 - (0.2 + 0.35 * t) * Math.abs(Math.sin(a)) ** 2), 12, skin);
      for (let k = 0; k < 5; k++) this.ball(s * (0.11 + k * 0.032), 0.032, 0.605 - 0.016 * k * k * 0.6, [k === 0 ? 0.023 : 0.016, 0.02, 0.034], tone(skin, 1.04), 8);
    }

    const neck = v3(0, 2.98, 0.02).applyMatrix4(trunk);
    const headAt = new THREE.Matrix4().makeTranslation(neck.x, neck.y, neck.z)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((stance.nod ?? 0) + lean * 0.35, stance.turn ?? 0, 0, 'YXZ')));
    this.p.posed(headAt, () => this.head(garb));

    const palms: THREE.Vector3[] = [];
    for (const s of signs) {
      const key = s < 0 ? 'right' : 'left';
      // Without a task the hands rest on the girdle.
      const wrist = v3(...(stance[key] ?? [s * 0.16, 1.98, 0.46] as Vec3));
      if (!stance[key]) wrist.applyMatrix4(trunk);
      const shoulder = v3(s * 0.335, 2.7, 0).applyMatrix4(trunk);
      const span = wrist.clone().sub(shoulder);
      if (span.length() > 1.23) wrist.copy(shoulder).add(span.setLength(1.23));
      const length = span.length();
      const dirTo = span.normalize();
      const on = (UPPER_ARM ** 2 - FOREARM ** 2 + length ** 2) / (2 * length);
      const hint = v3(...(stance.elbows?.[key] ?? [s * 0.75, -0.75, -0.35] as Vec3));
      const side = hint.addScaledVector(dirTo, -hint.dot(dirTo)).normalize();
      const elbow = shoulder.clone().addScaledVector(dirTo, on).addScaledVector(side, Math.sqrt(Math.max(0, UPPER_ARM ** 2 - on ** 2)));
      const dir = wrist.clone().sub(elbow).normalize();
      const cuff = wrist.clone().addScaledVector(dir, -0.07);
      const cloth = modern === 'dati_leumi' ? (garb.shirt ?? SHIRT_WHITE) : modern === 'yerushalmi' ? YERUSHALMI_GOLD : mantle ? mixed(mantle, robe, 0.35) : robe;
      const way = spline([shoulder.clone().addScaledVector(dirTo, -0.02), shoulder.clone().lerp(elbow, 0.55), elbow, elbow.clone().lerp(cuff, 0.5), cuff], 30);
      way.push(cuff.clone().addScaledVector(dir, 0.004));
      const thick = modern
        ? curve([[0, 0.135], [0.1, 0.158], [0.3, 0.14], [0.5, 0.125], [0.75, 0.11], [0.97, 0.095]])
        : curve([[0, 0.14], [0.1, 0.175], [0.3, 0.158], [0.5, 0.142], [0.75, 0.125], [0.97, 0.108]]);
      this.tube(way, (t, a) => (t > 0.985 ? 0.07 : thick(t) * (1 + 0.05 * Math.sin(t * 34 + a * 2 + seed) * (0.4 + bell(t, 0.5, 0.18)) + 0.03 * Math.sin(a * 5 + t * 9 + seed))), 22, (t, a) => {
        if (t > 0.985) return tone(cloth, 0.25);
        if (modern && modern !== 'dati_leumi' && t > 0.91) return garb.shirt ?? SHIRT_WHITE;
        return tone(cloth, (1 - 0.16 * bell(t, 0.5, 0.1) * (0.5 + 0.5 * Math.sin(t * 60 + a * 2))) * lerp(0.9, 1, smoothstep(t, 0, 0.2)));
      }, { domeStart: true });
      this.tube([wrist.clone().addScaledVector(dir, -0.24), wrist.clone().addScaledVector(dir, -0.1), wrist.clone().addScaledVector(dir, 0.01)], (t) => lerp(0.064, 0.049, t), 12, skin);
      const facing = stance.palms?.[key];
      const { curl = 0.9 } = stance;
      const bend = typeof curl === 'object' ? curl[key] ?? 0.9 : curl;
      this.hand(wrist, dir, facing ? v3(...facing) : v3(-s, 0, 0), typeof bend === 'number' ? [bend, bend, bend, bend] : bend, s, skin);
      palms.push(wrist.clone().addScaledVector(dir, 0.13));
    }
    this.as(0, () => hold?.(palms[0]!, palms[1]!));
  }

  private hand(wrist: THREE.Vector3, dir: THREE.Vector3, palm: THREE.Vector3, curl: readonly number[], thumbSide: number, skin: RGB): void {
    const n = palm.clone().addScaledVector(dir, -palm.dot(dir));
    if (n.lengthSq() < 1e-4) n.set(dir.y, dir.z, dir.x).addScaledVector(dir, -(dir.y * dir.x + dir.z * dir.y + dir.x * dir.z));
    n.normalize();
    const s = v3(0, 0, 0).crossVectors(dir, n).normalize();
    // The thumb is on the inner side: of the two ways across the palm, the one that a left or right hand has.
    const inward = -thumbSide;
    const at = (along: number, across: number, up: number): THREE.Vector3 => wrist.clone().addScaledVector(dir, along).addScaledVector(s, across * inward).addScaledVector(n, up);
    const [wide, deep] = [curve([[-0.02, 0.048], [0.06, 0.072], [0.15, 0.08], [0.19, 0.074]]), curve([[-0.02, 0.042], [0.06, 0.04], [0.15, 0.034], [0.19, 0.024]])];
    this.grid(8, 14, (i, j, o) => {
      const x = lerp(-0.02, 0.195, i / 8);
      const a = (j / 14) * TAU;
      const close = i === 8 ? 0.3 : 1;
      const q = at(x, Math.cos(a) * wide(x) * close, Math.sin(a) * deep(x) * close);
      [o.x, o.y, o.z] = [q.x, q.y, q.z];
      [o.r, o.g, o.b] = skin;
    }, { closed: true });
    for (let k = 0; k < 4; k++) {
      const across = 0.057 - k * 0.038;
      const length = [0.085, 0.1, 0.095, 0.075][k]!;
      const splay = [0.06, 0.02, -0.02, -0.06][k]! * (1 - curl[k]!);
      const points = [at(0.15, across, 0), at(0.18, across, 0)];
      for (const bend of [0.5, 1.5, 2.2]) {
        const a = curl[k]! * bend;
        points.push(points.at(-1)!.clone().addScaledVector(dir, Math.cos(a) * length * 0.72).addScaledVector(n, Math.sin(a) * length * 0.72).addScaledVector(s, splay * inward * length));
      }
      this.tube(spline(points, 12), (t) => lerp(0.0215, 0.0155, t), 8, (t) => tone(skin, 0.93 + 0.12 * t));
    }
    const shut = curl.reduce((a, b) => a + b, 0) / 4;
    this.tube(spline([at(0.02, 0.05, 0.01), at(0.09, 0.105, 0.035), at(0.165, 0.112 * (1 - shut * 0.55), 0.045 + shut * 0.045), at(0.2, 0.105 * (1 - shut * 0.8), 0.045 + shut * 0.055)], 10), (t) => lerp(0.03, 0.017, t), 8, skin);
  }

  private head({ hat, hatTint = LINEN, hair = BLACK_HAIR, beard = 0.11, skin = SKIN }: Garb): void {
    const lips = linear(0x8c4a3c);
    const hasHairCrown = hat === 'fedora' || hat === 'homburg' || hat === 'uphat' || hat === 'shtreimel' || hat === 'spodik' || hat === 'kippah' || hat === 'serugah';
    const [rows, cols] = [32, 40];
    const maxSkullY = hasHairCrown ? 0.495 : 0.34;
    this.grid(rows, cols, (i, j, o) => {
      const y = lerp(-0.15, maxSkullY, i / rows);
      const part = j / cols;
      const way = part <= 0.5 ? part * 2 : (part - 1) * 2;
      // The columns stand closer together round the nose.
      const a = Math.sign(way) * Math.PI * Math.abs(way) ** 1.3;
      const f = Math.abs(a);
      let depth = Math.cos(a) * SKULL_D(y) + SKULL_Z(y);
      depth += 0.055 * bell(f, 0, 0.2) * bell(y, 0.172, 0.05) - 0.02 * bell(f, 0.5, 0.2) * bell(y, 0.245, 0.03);
      depth += 0.01 * bell(f, 0.35, 0.3) * bell(y, 0.29, 0.022) + 0.008 * bell(f, 0, 0.3) * bell(y, 0.105, 0.016) + 0.006 * bell(f, 0.75, 0.25) * bell(y, 0.17, 0.04);
      o.x = Math.sin(a) * SKULL_W(y);
      o.y = y;
      o.z = depth;
      let c: RGB = skin;
      if (y > 0.32 || (f > 1.3 && y > 0.03)) c = tone(hair, 0.85 + 0.2 * Math.sin(a * 31 + y * 22));
      else if (beard > 0 && y < 0.115 && f < 1.75) c = mixed(skin, hair, 0.8);
      else {
        c = mixed(c, [0.62, 0.27, 0.18], 0.3 * bell(f, 0.75, 0.3) * bell(y, 0.16, 0.05));
        c = mixed(c, lips, 0.8 * bell(f, 0, 0.3) * bell(y, 0.105, 0.017));
        c = tone(c, 1 - 0.32 * bell(f, 0.5, 0.2) * bell(y, 0.245, 0.022));
        c = mixed(c, hair, 0.85 * bell(f, 0.45, 0.26) * bell(y, 0.292, 0.012));
        if (beard > 0) c = mixed(c, hair, 0.85 * bell(f, 0.2, 0.32) * bell(y, 0.128, 0.012));
      }
      [o.r, o.g, o.b] = c;
    }, { closed: true });
    for (const s of signs) {
      this.ball(s * 0.077, 0.247, 0.163, [0.024, 0.014, 0.014], linear(0xd9d0c4), 10);
      this.ball(s * 0.077, 0.247, 0.173, [0.011, 0.012, 0.007], linear(0x1c120c), 8);
      if (hat !== 'scarf') this.ball(s * 0.172, 0.2, 0.012, [0.018, 0.048, 0.032], tone(skin, 0.95), 10);
    }
    if (beard > 0) this.grid(12, 48, (i, j, o) => {
      // A shell round the jaw, which rises to the temples at the sides.
      const k = Math.max(0, 1 - i / 11);
      const a = (j / 48) * TAU;
      const f = Math.min(a, TAU - a);
      const y = lerp(-0.03 - beard * Math.max(0.15, Math.cos(f * 0.8)), lerp(0.088, 0.25, smoothstep(f, 0.5, 1.35)), k);
      const wide = i === 12 ? 0 : lerp(0.35, 1, smoothstep(k, -0.12, 0.6));
      const strand = Math.sin(j * 2.6 + Math.sin(i * 0.8 + j) * 0.9);
      const lock = wide * (1 + 0.06 * strand * (1 - k));
      o.x = Math.sin(a) * (SKULL_W(Math.max(0.03, y)) + 0.016) * lock;
      o.y = y;
      o.z = (f > 1.9 ? -0.4 : Math.cos(a)) * (SKULL_D(Math.max(0.05, y)) + 0.012) * lock + lerp(0.075, 0.024, k);
      [o.r, o.g, o.b] = tone(hair, (1 + 0.2 * strand) * lerp(1.12, 0.9, k));
    }, { closed: true });
    if (hat === 'fedora') {
      // Pinched black Borsalino fedora: curved brim, dark ribbon band & tapered pinched crown.
      const brim = [[0.305, 0.18, 0.215], [0.312, 0.285, 0.33], [0.326, 0.282, 0.328], [0.332, 0.19, 0.226], [0.382, 0.186, 0.222], [0.515, 0.162, 0.198], [0.555, 0.12, 0.16], [0.545, 0, 0]] as const;
      const hatCol = hatTint === LINEN ? HAT_DARK : hatTint;
      this.grid(brim.length - 1, 36, (i, j, o) => {
        const [y0, w, d] = brim[i]!;
        const a = (j / 36) * TAU;
        const pinch = i >= 5 ? 1 - 0.1 * Math.abs(Math.sin(a)) * smoothstep(Math.cos(a), 0.1, 0.9) : 1;
        const dip = (i === 1 || i === 2) ? -0.022 * Math.cos(a) : 0;
        o.x = Math.sin(a) * w * pinch;
        o.y = y0 + dip;
        o.z = Math.cos(a) * d * pinch + 0.008;
        const band = i === 3 || i === 4;
        [o.r, o.g, o.b] = band ? HAT_BAND : tone(hatCol, i === 1 ? 0.88 : 1);
      }, { closed: true });
      return;
    }
    if (hat === 'homburg') {
      // Yeshivish / Litvish Flat Hat (Homburg): crisp stiff curled-edge flat brim, dark ribbon band & flatter cylindrical crown (no front pinch).
      const profile = [[0.308, 0.184, 0.214], [0.320, 0.278, 0.312], [0.344, 0.294, 0.328], [0.336, 0.270, 0.304], [0.332, 0.194, 0.224], [0.382, 0.192, 0.222], [0.514, 0.188, 0.216], [0.530, 0.158, 0.184], [0.524, 0, 0]] as const;
      const hatCol = hatTint === LINEN ? HAT_DARK : hatTint;
      this.grid(profile.length - 1, 36, (i, j, o) => {
        const [y0, w, d] = profile[i]!;
        const a = (j / 36) * TAU;
        o.x = Math.sin(a) * w;
        o.y = y0;
        o.z = Math.cos(a) * d + 0.004;
        const band = i === 4 || i === 5 || i === 2;
        [o.r, o.g, o.b] = band ? HAT_BAND : tone(hatCol, i === 1 ? 0.9 : 1);
      }, { closed: true });
      return;
    }
    if (hat === 'uphat') {
      // Classic Brisker / Litvish upturned wide-brim scholarly black hat (full rounded crown, wide sweeping upturned brim).
      const profile = [[0.306, 0.184, 0.215], [0.324, 0.268, 0.305], [0.368, 0.318, 0.352], [0.356, 0.298, 0.332], [0.334, 0.194, 0.226], [0.386, 0.192, 0.224], [0.525, 0.182, 0.214], [0.562, 0.135, 0.165], [0.556, 0, 0]] as const;
      const hatCol = hatTint === LINEN ? HAT_DARK : hatTint;
      this.grid(profile.length - 1, 36, (i, j, o) => {
        const [y0, w, d] = profile[i]!;
        const a = (j / 36) * TAU;
        o.x = Math.sin(a) * w;
        o.y = y0;
        o.z = Math.cos(a) * d + 0.004;
        const band = i === 4 || i === 5;
        [o.r, o.g, o.b] = band ? HAT_BAND : tone(hatCol, i === 1 ? 0.88 : 1);
      }, { closed: true });
      return;
    }
    if (hat === 'spodik') {
      // Tall cylindrical Polish/Gerer Chassidish dark fur spodik + side peyos.
      const fur = [[0.295, 0.18, 0.195], [0.308, 0.232, 0.244], [0.42, 0.248, 0.260], [0.54, 0.248, 0.260], [0.635, 0.232, 0.244], [0.652, 0.162, 0.172], [0.660, 0, 0]] as const;
      this.grid(fur.length - 1, 38, (i, j, o) => {
        const [y0, w, d] = fur[i]!;
        const a = (j / 38) * TAU;
        const tuft = i >= 1 && i <= 4 ? 1 + 0.028 * Math.sin(a * 11 + i * 1.7) : 1;
        o.x = Math.sin(a) * w * tuft;
        o.y = y0;
        o.z = Math.cos(a) * d * tuft - 0.005;
        [o.r, o.g, o.b] = i >= 5 ? SHTREIMEL_TOP : tone(SPODIK_FUR, 0.84 + 0.26 * Math.abs(Math.sin(a * 9 + i)));
      }, { closed: true });
      for (const s of signs) {
        this.tube([v3(s * 0.168, 0.28, 0.04), v3(s * 0.182, 0.14, 0.055), v3(s * 0.174, 0.02, 0.06)], () => 0.017, 6, hair);
      }
      return;
    }
    if (hat === 'shtreimel') {
      // Plush Chassidish sable-brown fur shtreimel around dark velvet inner crown + side peyos.
      const fur = [[0.295, 0.18, 0.20], [0.305, 0.288, 0.30], [0.38, 0.315, 0.325], [0.47, 0.31, 0.32], [0.535, 0.275, 0.285], [0.548, 0.185, 0.195], [0.558, 0, 0]] as const;
      this.grid(fur.length - 1, 40, (i, j, o) => {
        const [y0, w, d] = fur[i]!;
        const a = (j / 40) * TAU;
        const tuft = i >= 1 && i <= 4 ? 1 + 0.032 * Math.sin(a * 11 + i * 1.9) : 1;
        o.x = Math.sin(a) * w * tuft;
        o.y = y0;
        o.z = Math.cos(a) * d * tuft - 0.006;
        [o.r, o.g, o.b] = i >= 5 ? SHTREIMEL_TOP : tone(SHTREIMEL_FUR, 0.84 + 0.24 * Math.abs(Math.sin(a * 9 + i)));
      }, { closed: true });
      for (const s of signs) {
        this.tube([v3(s * 0.168, 0.28, 0.04), v3(s * 0.182, 0.14, 0.055), v3(s * 0.174, 0.02, 0.06)], () => 0.017, 6, hair);
      }
      return;
    }
    if (hat === 'kippah' || hat === 'serugah') {
      const knitted = hat === 'serugah';
      const baseCol = knitted ? SERUGAH_BLUE : (hatTint === LINEN ? KIPPAH_DARK : hatTint);
      const dome = knitted
        ? [[0.385, 0.168, 0.184], [0.43, 0.162, 0.176], [0.485, 0.128, 0.142], [0.525, 0.068, 0.078], [0.542, 0, 0]] as const
        : [[0.415, 0.145, 0.158], [0.475, 0.124, 0.136], [0.518, 0.068, 0.076], [0.536, 0, 0]] as const;
      this.grid(dome.length - 1, 28, (i, j, o) => {
        const [y0, w, d] = dome[i]!;
        const a = (j / 28) * TAU;
        o.x = Math.sin(a) * w;
        o.y = y0;
        o.z = Math.cos(a) * d - 0.025;
        [o.r, o.g, o.b] = knitted && i === 0 ? (j % 2 === 0 ? SHIRT_WHITE : SERUGAH_GOLD) : tone(baseCol, 0.92 + 0.12 * (i / (dome.length - 1)));
      }, { closed: true });
      return;
    }
    if (hat === 'scarf') {
      const drop = [[-0.32, 0.27, 0.23, -0.07], [-0.08, 0.2, 0.215, -0.045], [0.14, 0.2, 0.24, -0.02], [0.315, 0.19, 0.228, 0], [0.43, 0.15, 0.18, -0.005], [0.49, 0.07, 0.085, -0.008], [0.512, 0, 0, -0.01]] as const;
      const [w, d, z] = [1, 2, 3].map((k) => curve(drop.map((r) => [r[0], r[k]!] as const))) as [ReturnType<typeof curve>, ReturnType<typeof curve>, ReturnType<typeof curve>];
      this.grid(26, 52, (i, j, o) => {
        const y = lerp(-0.32, 0.512, (i / 26) ** 0.85);
        const a = (j / 52) * TAU;
        const f = Math.min(a, TAU - a);
        // In front the cloth goes behind the face.
        const open = lerp(smoothstep(f, 0.8, 1.35), 1, smoothstep(y, 0.26, 0.31));
        const fold = 1 + 0.05 * Math.sin(j * 1.3 + y * 3) * smoothstep(y, 0.15, -0.2);
        o.x = Math.sin(a) * lerp(0.1, w(y), open) * fold;
        o.y = y;
        o.z = Math.cos(a) * lerp(0.08, d(y), open) * fold + z(y);
        const cord = y > 0.3 && y < 0.36;
        [o.r, o.g, o.b] = tone(hatTint, cord ? 0.35 : 1 - 0.18 * Math.max(0, -Math.sin(j * 1.3 + y * 3)) * smoothstep(y, 0.15, -0.2));
      }, { closed: true });
      return;
    }
    // Wound linen: that of a Kohen rises to a blunt point. Rambam, Klei HaMikdash 8:2.
    const profile = [[0.275, 0.18, 0.215], [0.3, 0.2, 0.235], [0.35, 0.212, 0.246], [0.47, 0.196, 0.224], [0.6, 0.14, 0.16], [0.7, 0.07, 0.08], [0.735, 0, 0]] as const;
    const [w, d] = [curve(profile.map((r) => [r[0], r[1]] as const)), curve(profile.map((r) => [r[0], r[2]] as const))];
    const [low, high] = [profile[0][0], profile.at(-1)![0]];
    this.grid(34, 48, (i, j, o) => {
      const y = lerp(low, high, 1 - (1 - i / 34) ** 1.4);
      const a = (j / 48) * TAU;
      const turnOf = (y - low) * 46 + 0.9 * Math.sin(a + 0.6);
      const roll = Math.abs(Math.sin(turnOf));
      const k = 1 + 0.045 * (roll - 0.6);
      o.x = Math.sin(a) * w(y) * k; o.y = y; o.z = Math.cos(a) * d(y) * k;
      [o.r, o.g, o.b] = tone(hatTint, 0.72 + 0.28 * roll ** 0.6);
    }, { closed: true });
  }
}

// ---------------------------------------------------------------------------
// The vessels of each stage
// ---------------------------------------------------------------------------

interface RiteMaterials {
  gold: THREE.Material; silver: THREE.Material; bronze: THREE.Material;
  cedar: THREE.Material; marble: THREE.Material; blue: THREE.Material;
  /** White cloth. Both sides are drawn. */
  linen: THREE.Material;
  /** Ash, Ketores and wicks, in the colours of their corners. */
  matter: THREE.Material;
  /** Coals. Red in a corner is its heat and green is the ash on it. */
  ember: THREE.Material;
  /** Wine, blood, oil and water, in the colours of their corners. */
  liquid: THREE.Material;
  /** The people of the daily service with what they hold, and their flames. */
  cast: THREE.Material;
  /** Gold that shows its colour by the light of a torch at dusk. */
  flame: THREE.Material;
  clock: Clock;
}

function riteMaterials(materials: MaterialLibrary): RiteMaterials {
  const weave = materials.tashbetzLinen;
  const ember = new THREE.MeshStandardMaterial({ name: 'machtah coals', vertexColors: true, roughness: 0.94, emissive: 0xff5212, emissiveIntensity: 3.4 });
  ember.defines = { TB_NO_POINT_LIGHTS: '' };
  ember.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb = mix( vec3( 0.022, 0.018, 0.016 ), vec3( 0.34, 0.315, 0.29 ), vColor.g );')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.r * ( 0.35 + 0.65 * vColor.r ) * vec3( 1.0, 0.52 + 1.15 * vColor.r, 0.95 );');
  };
  ember.customProgramCacheKey = () => 'machtah-coals';
  const clock: Clock = { uTime: { value: 0 } };
  return {
    gold: materials.pureGold, silver: materials.silverVessel, bronze: materials.corinthianBronze,
    cedar: materials.lebanonCedar, marble: materials.avneiShish, blue: materials.avneiKachal,
    linen: new THREE.MeshPhysicalMaterial({
      name: 'bleached linen', vertexColors: true, color: 0xf3eee2, normalMap: weave.normalMap, normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.88, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xfff6e4), side: THREE.DoubleSide,
    }),
    matter: new THREE.MeshStandardMaterial({ name: 'ash and incense', vertexColors: true, roughness: 0.96 }),
    ember,
    liquid: new THREE.MeshPhysicalMaterial({ name: 'wine, blood and water', vertexColors: true, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04 }),
    cast: castMaterial(clock),
    flame: flameMaterial(clock), clock,
  };
}

const WINE: RGB = [0.16, 0.006, 0.018];
const BLOOD: RGB = [0.2, 0.004, 0.004];
const WATER: RGB = [0.16, 0.29, 0.32];

/** A shape of a prop, and the frame in which it was drawn. */
interface PropPart { source: Sculpt | THREE.BufferGeometry; frame: THREE.Matrix4 }
/** One of a scene whom a sculpt may replace, with the pose in which he was drawn, in amos. */
interface ScenePerson { asset: HeroHumanAsset; cloth?: number; mantle?: number; sash?: number; scarf?: number; pose: HeroHumanPose }

/** Collects the parts of one scene and joins them to one mesh for each material. In metres. */
class Prop {
  private readonly parts = new Map<THREE.Material, PropPart[]>();
  /** Those whom a sculpt may replace. */
  private readonly people: { person: ScenePerson; frame: THREE.Matrix4; parts: Map<THREE.Material, PropPart[]> }[] = [];
  /** The one who is drawn just now. */
  private drawn: Map<THREE.Material, PropPart[]> | null = null;
  private readonly flames: Flame[] = [];
  private frame = new THREE.Matrix4();

  constructor(private readonly stock: RiteMaterials) {}

  /** Build `fn` in a local frame, turned by `turn` about the vertical and scaled by `size`. */
  within(x: number, y: number, z: number, fn: () => void, turn = 0, size = 1): void {
    const before = this.frame;
    this.frame = before.clone().multiply(new THREE.Matrix4().makeRotationY(turn).scale(v3(size, size, size)).setPosition(x, y, z));
    fn();
    this.frame = before;
  }

  /** What `fn` draws is one person, who gets a group of his own. `ritesOf` offers it to the sculpts. */
  alone(person: ScenePerson, fn: () => void): void {
    const parts = new Map<THREE.Material, PropPart[]>();
    this.people.push({ person, frame: this.frame, parts });
    this.drawn = parts;
    fn();
    this.drawn = null;
  }

  /** The same, in any frame. */
  posed(matrix: THREE.Matrix4, fn: () => void): void {
    const before = this.frame;
    this.frame = before.clone().multiply(matrix);
    fn();
    this.frame = before;
  }

  /** A flame with its foot at the point. `size` is its height, and `glow` its halo: little by day, much at night. */
  flame(x: number, y: number, z: number, size: number, broad: number, glow: number): void {
    this.flames.push({ at: v3(x, y, z).applyMatrix4(this.frame), size: size * this.frame.getMaxScaleOnAxis(), broad, glow, pool: false });
  }

  /** Firelight on the floor, in a round of this radius. */
  pool(x: number, y: number, z: number, radius: number, glow: number): void {
    this.flames.push({ at: v3(x, y, z).applyMatrix4(this.frame), size: radius * this.frame.getMaxScaleOnAxis(), broad: 1, glow, pool: true });
  }

  /** The light of the flames on the people near them, which the shader adds to their own colour. */
  private warm(geometry: THREE.BufferGeometry): void {
    const [position, normal, uv] = ['position', 'normal', 'uv'].map((name) => geometry.getAttribute(name)) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute];
    const fires = this.flames.filter((f) => !f.pool);
    for (let i = 0; i < position.count; i++) {
      let light = 0;
      for (const { at, size, glow } of fires) {
        const [x, y, z] = [at.x - position.getX(i), at.y + size * 0.4 - position.getY(i), at.z - position.getZ(i)];
        const far = Math.hypot(x, y, z) + 1e-4;
        const face = (x * normal.getX(i) + y * normal.getY(i) + z * normal.getZ(i)) / far;
        light += glow * Math.min(1, size * 2.6) * Math.max(0, (face + 0.45) / 1.45) / (0.22 + far * far);
      }
      uv.setY(i, Math.min(1.8, light * 1.45));
    }
  }

  /** The same, leaning by `tilt` about the local x axis. */
  leaning(tilt: number, fn: () => void): void {
    const before = this.frame;
    this.frame = before.clone().multiply(new THREE.Matrix4().makeRotationX(tilt));
    fn();
    this.frame = before;
  }

  private add(material: THREE.Material, source: Sculpt | THREE.BufferGeometry): void {
    const parts = this.drawn ?? this.parts;
    const list = parts.get(material);
    if (list) list.push({ source, frame: this.frame });
    else parts.set(material, [{ source, frame: this.frame }]);
  }

  of(material: THREE.Material): Sculpt {
    const sculpt = new Sculpt();
    this.add(material, sculpt);
    return sculpt;
  }

  /** A block with its middle at the given point. `tile` is the size of the pattern. */
  block(material: THREE.Material, size: Vec3, at: Vec3, tile: readonly [number, number]): void {
    const g = applyBoxUV(new THREE.BoxGeometry(...size), tile, at);
    const n = g.getAttribute('position').count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Array<number>(n * 3).fill(1), 3));
    g.setIndex(Array.from({ length: n }, (_, i) => i));
    this.add(material, g.translate(...at));
  }

  finish(name: string, source: string): THREE.Group {
    const group = tagSource(new THREE.Group(), source);
    group.name = name;
    this.build(name, this.parts, group);
    for (const { person, frame, parts } of this.people) {
      // The group stands where he stands, in the units of the scene. His shape is in the frame of the whole, as the firelight on him is.
      const man = new THREE.Group();
      man.name = 'person of the service';
      frame.decompose(man.position, man.quaternion, man.scale);
      man.userData.scenePerson = person;
      const shape = new THREE.Group();
      frame.clone().invert().decompose(shape.position, shape.quaternion, shape.scale);
      this.build(name, parts, shape);
      group.add(man.add(shape));
    }
    if (this.flames.length) group.add(flameMesh(this.flames, this.stock.flame));
    return group;
  }

  private build(name: string, parts: ReadonlyMap<THREE.Material, readonly PropPart[]>, group: THREE.Group): void {
    for (const [material, list] of parts) {
      const builtParts = list.map((part) => (part.source instanceof Sculpt ? part.source.build() : part.source).applyMatrix4(part.frame));
      const geometry = mergeGeometries(builtParts);
      for (const g of builtParts) g.dispose();
      if (material === this.stock.cast && this.flames.length) this.warm(geometry);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `${name}: ${material.name}`;
      mesh.castShadow = mesh.receiveShadow = true;
      if (material === this.stock.cast) {
        addWithLOD(group, mesh, [0.022, 0.065], true);
      } else {
        simplifyShadow(mesh, group);
        group.add(mesh);
      }
    }
  }
}

const UP = new THREE.Matrix4();
const MARBLE_TILE = TILE_METERS.avneiShish;
const CEDAR_TILE = TILE_METERS.lebanonCedar;
/** A round of points, evenly spread over a disc of radius 1. */
const spread = (i: number, n: number): readonly [number, number] => [Math.cos(i * 2.399963) * Math.sqrt((i + 0.5) / n), Math.sin(i * 2.399963) * Math.sqrt((i + 0.5) / n)];

/** A broken lump of charcoal. A live one glows below and in its cracks, and the air has turned its top to ash. */
function coal(coals: Sculpt, rand: () => number, x: number, y: number, z: number, size: number, live: boolean): void {
  const [turn, a1, a2, a3] = [rand() * 6.28, rand() * 6.28, rand() * 6.28, rand() * 6.28];
  const [wide, deep, high] = [0.95 + 0.45 * rand(), 0.75 + 0.3 * rand(), 0.6 + 0.25 * rand()];
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  coals.grid(6, 9, (i, j, o) => {
    const [t, a] = [(i / 6) * Math.PI, (j / 9) * Math.PI * 2];
    const ring = i === 0 || i === 6 ? 0 : Math.sin(t);
    const up = Math.cos(t);
    const broken = ring * (0.2 * Math.sin(a * 2 + a1 + up * 2) + 0.13 * Math.sin(a * 4 + a2 - up * 3));
    const reach = 1 + broken;
    const [u, w] = [Math.sin(a) * ring * reach * wide, Math.cos(a) * ring * reach * deep];
    o.x = x + size * (u * cos + w * sin);
    o.y = y + size * high * up * (1 + 0.4 * broken);
    o.z = z + size * (w * cos - u * sin);
    const crack = ring * Math.max(0, Math.sin(a * 3 + a3 + up * 4)) ** 3;
    o.r = live ? Math.min(1, Math.max(0.03, 0.42 - 0.62 * up + 0.55 * crack)) : 0;
    o.g = Math.min(1, Math.max(0, (live ? 0.75 : 0.35) * up + 0.22 * Math.sin(a * 5 + a2) * ring)) * (1 - 0.7 * crack);
    o.b = 0;
  }, { closed: true });
}

/** A fire-pan with a long handle towards +X. Its base is at the origin. The pan of Yom Kippur is of red gold and light. Yoma 4:4. */
function firePan(p: Prop, stock: RiteMaterials, metal: THREE.Material, load: 'incense' | 'smoldering' | 'embers', seed: number): void {
  const pan = p.of(metal);
  pan.turned([[0.001, 0.012], [0.05, 0.012], [0.056, 0], [0.066, 0.002], [0.07, 0.014], [0.1, 0.024], [0.122, 0.05], [0.128, 0.076], [0.136, 0.082], [0.135, 0.09], [0.126, 0.09], [0.119, 0.078], [0.112, 0.052], [0.092, 0.032], [0.001, 0.028]], 48, UP);
  pan.tube(spline([v3(0.124, 0.066, 0), v3(0.2, 0.088, 0), v3(0.34, 0.092, 0), v3(0.47, 0.082, 0)], 26), (t, a) => (0.011 + 0.003 * Math.sin(t * Math.PI)) * (1 + 0.25 * Math.cos(a) ** 2), 12, { domeEnd: true });
  for (const x of [0.185, 0.45]) pan.blob(place(x, x < 0.3 ? 0.086 : 0.084, 0, 0.01, 0.019, 0.019), 14);
  // A foot near the end of the handle keeps the pan level.
  pan.tube([v3(0.43, 0.084, 0), v3(0.434, 0.04, 0), v3(0.44, 0.002, 0)], (t) => 0.007 + 0.005 * t, 10);
  const coals = p.of(stock.ember);
  const dust = p.of(stock.matter);
  const rand = seededRandom(seed);
  for (let i = 0; i < 46; i++) {
    const [x, z] = spread(i, 46);
    const r = 0.074 * Math.hypot(x, z);
    const size = 0.010 + 0.006 * rand();
    coal(coals, rand, x * 0.074, 0.058 + 0.024 * (1 - (r / 0.074) ** 2) + 0.006 * rand(), z * 0.074, size, load === 'incense' || (load === 'smoldering' ? i % 3 !== 0 : i % 4 !== 0));
  }
  if (load === 'embers') return;
  if (load === 'incense') {
    // "He heaps the incense on the coals." Yoma 5:1. Warm shader glow accents the coals on the Even HaShtiyah without adding any PointLight.
    p.pool(0, 0.015, 0, 1.45, 0.48);
    p.flame(0, 0.085, 0, 0.16, 1.6, 0.65);
  } else {
    // After the Ketores is offered, the Machtah holds smoldering coals with a gentle ember glow and no open flame.
    p.pool(0, 0.015, 0, 0.9, 0.24);
  }
  for (let i = 0; i < 110; i++) {
    const [x, z] = spread(i, 110);
    const r = Math.hypot(x, z);
    const tone = (load === 'incense' ? 0.75 : 0.48) + (load === 'incense' ? 0.5 : 0.3) * rand();
    dust.blob(place(x * 0.058, 0.094 + 0.018 * (1 - r), z * 0.058, 0.006, 0.0045, 0.006), 6, [0.3 * tone, 0.17 * tone, 0.075 * tone]);
  }
}

/** A heap of fine ground incense, up to `top` in the middle. */
function ketoresHeap(p: Prop, stock: RiteMaterials, radius: number, rim: number, top: number): void {
  p.of(stock.matter).grid(18, 40, (i, j, o) => {
    const [k, a] = [i / 18, (j / 40) * Math.PI * 2];
    const grain = 0.5 + 0.5 * Math.sin(i * 12.9 + j * 78.2) * Math.sin(i * 39.4 - j * 11.1);
    o.x = Math.cos(a) * radius * k;
    o.z = Math.sin(a) * radius * k;
    o.y = rim + (top - rim) * (1 - k ** 1.6) + 0.0016 * grain;
    [o.r, o.g, o.b] = [0.25 + 0.15 * grain, 0.135 + 0.085 * grain, 0.055 + 0.04 * grain];
  }, { outward: v3(0, 1, 0) });
}

/** The golden Kaf, with the Bazach heaped with Ketores in it (`full`) or empty after the Kohen Gadol has poured it out. Its handle points to +X. Tamid 5:4, Yoma 5:1. */
function ladle(p: Prop, stock: RiteMaterials, full = true): void {
  const gold = p.of(stock.gold);
  gold.turned([[0.001, 0.005], [0.034, 0.005], [0.04, 0], [0.05, 0.003], [0.056, 0.014], [0.086, 0.03], [0.104, 0.062], [0.108, 0.092], [0.115, 0.098], [0.114, 0.105], [0.106, 0.104], [0.1, 0.09], [0.094, 0.062], [0.076, 0.036], [0.001, 0.02]], 48, UP, {
    radius: (i, a) => (i > 4 && i < 8 ? 1 + 0.028 * Math.abs(Math.sin(a * 8)) : 1),
  });
  gold.tube(spline([v3(0.106, 0.086, 0), v3(0.17, 0.104, 0), v3(0.28, 0.112, 0), v3(0.36, 0.1, 0)], 24), (t, a) => (0.009 + 0.004 * t) * (1 + 0.35 * Math.cos(a) ** 2), 12, { domeEnd: true });
  gold.blob(place(0.362, 0.1, 0, 0.018, 0.016, 0.018), 14);
  gold.turned([[0.001, 0.022], [0.034, 0.022], [0.05, 0.04], [0.066, 0.08], [0.073, 0.112], [0.077, 0.115], [0.074, 0.121], [0.068, 0.118], [0.06, 0.1], [0.001, 0.09]], 40, UP);
  if (full) ketoresHeap(p, stock, 0.068, 0.114, 0.152);
}

/** A sprinkling bowl with fluted sides. `fill` is what it holds. */
function mizrakBowl(p: Prop, stock: RiteMaterials, metal: THREE.Material, fill: RGB | null): void {
  p.of(metal).turned([[0.001, 0.004], [0.03, 0.004], [0.036, 0], [0.043, 0.004], [0.072, 0.022], [0.098, 0.054], [0.112, 0.092], [0.117, 0.11], [0.124, 0.115], [0.122, 0.122], [0.113, 0.12], [0.106, 0.092], [0.092, 0.058], [0.066, 0.03], [0.001, 0.014]], 64, UP, {
    radius: (i, a) => (i > 3 && i < 7 ? 1 + 0.035 * Math.abs(Math.sin(a * 10)) : 1),
  });
  if (fill) p.of(stock.liquid).grid(8, 40, (i, j, o) => {
    const [r, a] = [(i / 8) * 0.1035, (j / 40) * Math.PI * 2];
    o.x = Math.cos(a) * r; o.z = Math.sin(a) * r;
    o.y = 0.084 + 0.0025 * (i / 8) ** 4;
    [o.r, o.g, o.b] = fill;
  }, { outward: v3(0, 1, 0) });
}

/** The Teni, "like a large tarkav of gold" (Tamid 3:6), with the ash and the old wicks of the lamps. */
function teniBasket(p: Prop, stock: RiteMaterials): void {
  const gold = p.of(stock.gold);
  const profile: (readonly [number, number])[] = [[0.001, 0.004], [0.112, 0.004], [0.12, 0]];
  const rows = 34;
  for (let i = 0; i <= rows; i++) profile.push([0.122 + 0.045 * Math.sin((i / rows) * 1.35), 0.006 + 0.2 * (i / rows)]);
  profile.push([0.176, 0.208], [0.178, 0.22], [0.166, 0.222], [0.158, 0.206], [0.146, 0.14], [0.001, 0.13]);
  // Plaited strips: each row passes over and under the uprights.
  gold.turned(profile, 144, UP, { radius: (i, a) => (i > 2 && i <= rows + 2 ? 1 + 0.02 * Math.sin(a * 24 + (Math.floor((i - 3) / 3) % 2) * Math.PI) * Math.sin((((i - 3) % 3) + 0.5) * 1.05) : 1) });
  for (const y of [0.012, 0.214]) gold.tube(Array.from({ length: 61 }, (_, i) => v3(Math.cos((i / 60) * Math.PI * 2) * (y < 0.1 ? 0.124 : 0.172), y, Math.sin((i / 60) * Math.PI * 2) * (y < 0.1 ? 0.124 : 0.172))), (t) => 0.009 + 0.0022 * Math.sin(t * 240), 10);
  for (const s of signs) gold.tube(spline([v3(s * 0.168, 0.196, -0.045), v3(s * 0.2, 0.245, -0.034), v3(s * 0.206, 0.262, 0), v3(s * 0.2, 0.245, 0.034), v3(s * 0.168, 0.196, 0.045)], 24), () => 0.0085, 10);
  const rand = seededRandom(93);
  const ash = p.of(stock.matter);
  ash.grid(20, 48, (i, j, o) => {
    const [k, a] = [i / 20, (j / 48) * Math.PI * 2];
    const lump = Math.sin(a * 3 + k * 7) * 0.5 + Math.sin(a * 7 - k * 13) * 0.3;
    o.x = Math.cos(a) * 0.154 * k; o.z = Math.sin(a) * 0.154 * k;
    o.y = 0.186 + 0.035 * (1 - k * k) + 0.006 * lump * (1 - k);
    const tone = 0.56 + 0.1 * lump;
    [o.r, o.g, o.b] = [tone, tone * 0.95, tone * 0.88];
  }, { outward: v3(0, 1, 0) });
  for (let i = 0; i < 26; i++) {
    // Spent wicks: short twists of linen, black at one end.
    const [x, z] = spread(i, 26);
    const turn = rand() * 6.3;
    const [dx, dz] = [Math.cos(turn) * 0.02, Math.sin(turn) * 0.02];
    const at = v3(x * 0.125, 0.192 + 0.035 * (1 - x * x - z * z) + 0.006 * rand(), z * 0.125);
    ash.tube([at.clone().add(v3(-dx, 0, -dz)), at.clone().add(v3(0, 0.006, 0)), at.clone().add(v3(dx, 0.001, dz))], () => 0.0035, 6, {
      domeStart: true, domeEnd: true, color: (t) => [lerp(0.62, 0.03, smoothstep(t, 0.2, 0.7)), lerp(0.55, 0.025, smoothstep(t, 0.2, 0.7)), lerp(0.42, 0.02, smoothstep(t, 0.2, 0.7))],
    });
  }
}

/** A tall jug with a pouring lip towards +X and a handle behind: the Kuz of oil, the Kiton of water and the Kesavos of wine. */
function ewer(p: Prop, metal: THREE.Material): void {
  const body = p.of(metal);
  body.turned([[0.001, 0.008], [0.046, 0.008], [0.056, 0], [0.064, 0.004], [0.06, 0.02], [0.036, 0.034], [0.042, 0.046], [0.076, 0.078], [0.1, 0.128], [0.104, 0.164], [0.092, 0.206], [0.064, 0.244], [0.04, 0.272], [0.036, 0.3], [0.039, 0.33], [0.052, 0.352], [0.058, 0.36], [0.053, 0.364], [0.034, 0.33], [0.029, 0.3], [0.001, 0.296]], 56, UP, {
    radius: (i, a) => {
      const lip = i > 13 && i < 18 ? 0.5 * Math.max(0, Math.cos(a - Math.PI / 2)) ** 8 : 0;
      return 1 + lip + (i > 6 && i < 11 ? 0.018 * Math.cos(a * 16) : 0);
    },
  });
  for (const [y, r] of [[0.268, 0.043], [0.21, 0.092]] as const) body.tube(Array.from({ length: 41 }, (_, i) => v3(Math.cos((i / 40) * Math.PI * 2) * r, y, Math.sin((i / 40) * Math.PI * 2) * r)), () => 0.0045, 8);
  body.tube(spline([v3(-0.046, 0.344, 0), v3(-0.1, 0.366, 0), v3(-0.148, 0.31, 0), v3(-0.146, 0.22, 0), v3(-0.098, 0.172, 0)], 34), (t, a) => (0.0095 + 0.003 * Math.sin(t * Math.PI)) * (1 + 0.3 * Math.cos(a) ** 2), 12);
  body.blob(place(-0.1, 0.372, 0, 0.014, 0.014, 0.014), 12);
}

/** The broad basin for his hands and feet. */
function basin(p: Prop, stock: RiteMaterials): void {
  p.of(stock.gold).turned([[0.001, 0.006], [0.09, 0.006], [0.1, 0], [0.11, 0.005], [0.114, 0.02], [0.18, 0.05], [0.225, 0.1], [0.236, 0.126], [0.256, 0.132], [0.256, 0.142], [0.228, 0.14], [0.212, 0.104], [0.168, 0.062], [0.001, 0.04]], 72, UP, {
    radius: (i, a) => (i > 4 && i < 8 ? 1 + 0.02 * Math.abs(Math.sin(a * 14)) : 1),
  });
  p.of(stock.liquid).grid(10, 48, (i, j, o) => {
    const [r, a] = [(i / 10) * 0.208, (j / 48) * Math.PI * 2];
    o.x = Math.cos(a) * r; o.z = Math.sin(a) * r;
    o.y = 0.102 + 0.0012 * Math.sin(r * 90);
    [o.r, o.g, o.b] = WATER;
  }, { outward: v3(0, 1, 0) });
}

/** A golden stand with a ring that takes a Mizrak. Yoma 5:3. The bowl has its base at the height that comes back. */
function goldenStand(p: Prop, stock: RiteMaterials): number {
  const gold = p.of(stock.gold);
  gold.turned([[0.001, 0.03], [0.15, 0.03], [0.158, 0.02], [0.165, 0], [0.172, 0.012], [0.166, 0.04], [0.12, 0.062], [0.062, 0.084], [0.038, 0.12], [0.03, 0.2], [0.046, 0.24], [0.03, 0.28], [0.025, 0.5], [0.044, 0.54], [0.026, 0.58], [0.03, 0.7], [0.05, 0.745], [0.092, 0.775], [0.096, 0.785], [0.09, 0.792], [0.001, 0.786]], 48, UP, {
    radius: (i, a) => ((i > 10 && i < 13) || i === 15 ? 1 + 0.06 * Math.cos(a * 10) : 1),
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    gold.tube(spline([v3(Math.cos(a) * 0.07, 0.782, Math.sin(a) * 0.07), v3(Math.cos(a) * 0.108, 0.8, Math.sin(a) * 0.108), v3(Math.cos(a) * 0.112, 0.836, Math.sin(a) * 0.112), v3(Math.cos(a) * 0.126, 0.858, Math.sin(a) * 0.126)], 14), (t) => 0.008 * (1 - 0.5 * t), 8, { domeEnd: true });
  }
  return 0.79;
}

/** A small table of marble, or of cedar in the days of the Mishkan. Its top is at the height that comes back. */
function sideTable(p: Prop, stock: RiteMaterials, wood: boolean, [w, h, d]: Vec3): number {
  const [top, legs, tile] = wood ? [stock.cedar, stock.cedar, CEDAR_TILE] : [stock.marble, stock.blue, MARBLE_TILE];
  p.block(top, [w, 0.05, d], [0, h - 0.025, 0], tile);
  p.block(top, [w - 0.06, 0.05, d - 0.06], [0, h - 0.075, 0], tile);
  for (const x of signs) for (const z of signs) {
    p.block(legs, [0.075, h - 0.1, 0.075], [x * (w / 2 - 0.08), (h - 0.1) / 2, z * (d / 2 - 0.08)], tile);
    p.block(top, [0.1, 0.04, 0.1], [x * (w / 2 - 0.08), 0.02, z * (d / 2 - 0.08)], tile);
  }
  return h;
}

/** The sheet of fine linen between him and the people (Yoma 3:4), with the bath behind it, his clothes and the golden Kiton. */
function immersionScreen(p: Prop, stock: RiteMaterials, builtInBath = false): void {
  const [half, back, height] = builtInBath ? [0.85, -1.3, 2.3] : [1.5, -1.5, 2.3];
  // Posts of cedar on marble feet, with golden knobs, and the rods between them.
  for (const [x, z] of [[-half, 0], [0, 0], [half, 0], [-half, back], [half, back]] as const) {
    p.block(stock.marble, [0.24, 0.1, 0.24], [x, 0.05, z], MARBLE_TILE);
    p.of(stock.cedar).turned([[0.052, 0.1], [0.052, 0.16], [0.04, 0.19], [0.034, 1.2], [0.033, height - 0.08], [0.046, height - 0.05], [0.046, height], [0.001, height]], 20, place(x, 0, z));
    p.of(stock.gold).turned([[0.048, height - 0.004], [0.05, height + 0.02], [0.02, height + 0.03], [0.034, height + 0.055], [0.036, height + 0.075], [0.022, height + 0.1], [0.001, height + 0.11]], 20, place(x, 0, z));
  }
  const rod = p.of(stock.cedar);
  const [level, front] = [height - 0.13, 0.05];
  rod.tube([v3(-half - 0.08, level, front), v3(half + 0.08, level, front)], () => 0.016, 10, { domeStart: true, domeEnd: true });
  for (const s of signs) rod.tube([v3(s * (half + 0.05), level, 0.08), v3(s * (half + 0.05), level, back - 0.08)], () => 0.016, 10, { domeStart: true, domeEnd: true });
  const sheet = p.of(stock.linen);
  const rings = p.of(stock.gold);
  /** One breadth of cloth from `a` to `b`, gathered by `gather` into deeper folds. */
  const hang = (a: THREE.Vector3, b: THREE.Vector3, out: THREE.Vector3, folds: number, deep: number, phase: number): void => {
    const cols = folds * 14;
    sheet.grid(30, cols, (i, j, o) => {
      const [v, u] = [i / 30, j / cols];
      const swell = 0.4 + 0.6 * smoothstep(v, 0, 0.55);
      const fold = deep * swell * (Math.sin(u * folds * Math.PI * 2 + phase + 0.35 * Math.sin(v * 3)) + 0.3 * Math.sin(u * folds * 4.6 * Math.PI + v * 2 + phase));
      const sag = 0.014 * (1 - Math.abs(Math.cos(u * folds * Math.PI))) * (1 - v);
      o.x = lerp(a.x, b.x, u) + out.x * fold;
      o.z = lerp(a.z, b.z, u) + out.z * fold;
      o.y = level - 0.035 - sag - v * (level - 0.075) + 0.012 * v * Math.sin(u * folds * Math.PI * 2 + phase);
      o.u = u * folds * 1.6; o.v = v * 13;
      const shade = 0.86 + 0.14 * clamp(fold / deep, -1, 1);
      [o.r, o.g, o.b] = [shade, shade, shade * 0.985];
    }, { outward: out });
    for (let k = 0; k <= folds; k++) {
      const c = a.clone().lerp(b, k / folds);
      rings.tube(Array.from({ length: 15 }, (_, i) => v3(c.x + Math.cos((i / 14) * Math.PI * 2) * 0.027 * out.x, level - 0.004 + Math.sin((i / 14) * Math.PI * 2) * 0.027, c.z + Math.cos((i / 14) * Math.PI * 2) * 0.027 * out.z)), () => 0.0035, 6);
    }
  };
  // The front is drawn back at one end, where he came out.
  hang(v3(builtInBath ? -0.44 : -0.62, 0, front), v3(half, 0, front), v3(0, 0, 1), builtInBath ? 8 : 11, 0.034, 0);
  hang(v3(-half, 0, front), v3(builtInBath ? -0.66 : -1.16, 0, front), v3(0, 0, 1), builtInBath ? 2 : 3, 0.036, 1);
  hang(v3(half + 0.05, 0, 0), v3(half + 0.05, 0, back), v3(1, 0, 0), builtInBath ? 7 : 8, 0.032, 2);
  hang(v3(-half - 0.05, 0, 0), v3(-half - 0.05, 0, back), v3(-1, 0, 0), builtInBath ? 7 : 8, 0.032, 0.5);
  // In Bayis Sheni the permanent marble bath is already built on the roof of Lishkas HaParvah (templeEras.ts, Middos 5:3).
  if (!builtInBath) {
    // The bath: a kerb of marble around the water, with two steps.
    const [w, d, rim] = [1.12, 0.62, 0.42];
    for (const s of signs) {
      p.block(stock.marble, [0.16, rim, 2 * d + 0.32], [s * (w + 0.08), rim / 2, -0.95], MARBLE_TILE);
      p.block(stock.marble, [2 * w, rim, 0.16], [0, rim / 2, -0.95 + s * (d + 0.08)], MARBLE_TILE);
    }
    p.block(stock.blue, [0.9, 0.2, 0.2], [-0.95, 0.1, -0.16], MARBLE_TILE);
    p.of(stock.liquid).grid(16, 24, (i, j, o) => {
      o.x = -w + (2 * w * j) / 24; o.z = -0.95 - d + (2 * d * i) / 16;
      o.y = rim - 0.08 + 0.003 * Math.sin(j * 1.1 + i * 0.6) * Math.cos(i * 0.9);
      [o.r, o.g, o.b] = WATER;
    }, { outward: v3(0, 1, 0) });
  }
  // A bench with folded linen.
  p.within(1.12, 0, builtInBath ? 0.62 : 0.82, () => {
    const top = sideTable(p, stock, true, [0.72, 0.46, 0.36]);
    const folded = p.of(stock.linen);
    for (let k = 0; k < 4; k++) {
      const [x, depth, y] = [0.2 - 0.012 * k, 0.13 - 0.006 * k, top + 0.004 + k * 0.034];
      folded.grid(12, 48, (i, j, o) => {
        // A cushion with soft edges for each folded garment.
        const [t, a] = [(i / 12) * Math.PI, (j / 48) * Math.PI * 2];
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const square = 1 / Math.max(Math.abs(c), Math.abs(s)) ** 0.8;
        const r = Math.sin(t) ** 0.35;
        o.x = -0.1 + c * square * r * x; o.z = s * square * r * depth;
        o.y = y + 0.017 * (1 - Math.cos(t)) + 0.0015 * Math.sin(j * 2.1 + k);
        const shade = 0.9 + 0.1 * Math.sin(t);
        [o.r, o.g, o.b] = [shade, shade, shade];
      }, { closed: true });
    }
    // The wound sash beside it.
    for (let k = 0; k < 3; k++) folded.tube(Array.from({ length: 41 }, (_, i) => v3(0.22 + Math.cos((i / 40) * Math.PI * 2) * 0.066, top + 0.018 + k * 0.03, Math.sin((i / 40) * Math.PI * 2) * 0.066)), () => 0.0185, 10);
  });
  // The golden Kiton and its basin, for the hands and the feet. Yoma 4:5.
  p.within(-1.05, 0, builtInBath ? 0.42 : 0.95, () => {
    p.block(stock.marble, [0.62, 0.09, 0.62], [0, 0.045, 0], MARBLE_TILE);
    p.block(stock.blue, [0.46, 0.36, 0.46], [0, 0.27, 0], MARBLE_TILE);
    p.block(stock.marble, [0.58, 0.06, 0.58], [0, 0.48, 0], MARBLE_TILE);
    p.within(0, 0.51, 0, () => basin(p, stock));
  });
  p.within(-0.5, 0, builtInBath ? 0.58 : 1.08, () => {
    const top = sideTable(p, stock, false, [0.3, 0.5, 0.3]);
    p.within(0, top, 0, () => ewer(p, stock.gold), Math.PI, 1.15);
  });
}

/** Embers and ash from the altar in a heap on the floor. Tamid 1:4. */
function ashesOfTheAltar(p: Prop, stock: RiteMaterials): void {
  const rand = seededRandom(104);
  const [radius, height] = [0.5, 0.21];
  const top = (x: number, z: number): number => {
    const r = Math.hypot(x, z) / radius;
    const a = Math.atan2(z, x);
    return height * Math.max(0, 1 - r) ** 1.25 * (1 + 0.12 * Math.sin(a * 3 + r * 5) + 0.06 * Math.sin(a * 8 - r * 11));
  };
  const ash = p.of(stock.matter);
  ash.grid(34, 90, (i, j, o) => {
    const [k, a] = [i / 34, (j / 90) * Math.PI * 2];
    const reach = radius * k * (1 + 0.09 * Math.sin(a * 2 + 1) + 0.05 * Math.sin(a * 5));
    o.x = Math.cos(a) * reach; o.z = Math.sin(a) * reach;
    o.y = 0.004 + top(Math.cos(a) * radius * k, Math.sin(a) * radius * k);
    const tone = 0.56 + 0.14 * Math.sin(a * 6 + k * 9) * Math.sin(k * 14 - a * 2) - 0.1 * (1 - k);
    [o.r, o.g, o.b] = [tone, tone * 0.955, tone * 0.9];
  }, { outward: v3(0, 1, 0) });
  const coals = p.of(stock.ember);
  for (let i = 0; i < 190; i++) {
    const [x, z] = spread(i, 190);
    const [px, pz] = [x * radius * 0.86, z * radius * 0.86];
    const size = 0.012 + 0.016 * rand();
    coal(coals, rand, px, top(px, pz) + size * 0.3, pz, size, rand() < 0.75 - 0.5 * Math.hypot(x, z));
  }
}

/** Lamb, golden cup of water (Tamid 3:4) and bowls for the blood beside it. */
function offeringTable(p: Prop, stock: RiteMaterials, tent: boolean): void {
  p.within(0.02, 0, 0.72, () => {
    // "They gave it water from a cup of gold."
    p.of(stock.gold).turned([[0.001, 0.012], [0.05, 0.012], [0.066, 0], [0.072, 0.008], [0.03, 0.03], [0.018, 0.05], [0.026, 0.07], [0.018, 0.088], [0.05, 0.105], [0.084, 0.14], [0.096, 0.19], [0.1, 0.2], [0.094, 0.202], [0.088, 0.188], [0.076, 0.145], [0.001, 0.12]], 48, UP);
    p.of(stock.liquid).grid(6, 36, (i, j, o) => {
      const [r, a] = [(i / 6) * 0.0855, (j / 36) * Math.PI * 2];
      o.x = Math.cos(a) * r; o.z = Math.sin(a) * r; o.y = 0.18;
      [o.r, o.g, o.b] = WATER;
    }, { outward: v3(0, 1, 0) });
  });
  p.within(1.0, 0, 0.15, () => {
    const top = sideTable(p, stock, tent, [0.5, 0.56, 1.05]);
    p.within(0, top, 0.3, () => mizrakBowl(p, stock, tent ? stock.bronze : stock.gold, null), 0, 1.12);
    p.within(0.02, top, -0.04, () => mizrakBowl(p, stock, tent ? stock.bronze : stock.silver, null), 0, 1.12);
    // Seated upright flush on the marble slab, clear of the middle bowl.
    p.within(0, top, -0.39, () => mizrakBowl(p, stock, tent ? stock.bronze : stock.gold, null), 0, 1.05);
  });
}

/** Two silver bowls with a pair of fine spouts each (Sukkah 4:9), above the opening that leads down to the Shitin. */
function libationBowls(p: Prop, stock: RiteMaterials): void {
  p.block(stock.marble, [1.18, 0.07, 0.82], [0, 0.035, 0.04], MARBLE_TILE);
  p.block(stock.blue, [1.06, 0.2, 0.36], [0, 0.17, -0.16], MARBLE_TILE);
  p.block(stock.marble, [1.12, 0.05, 0.42], [0, 0.295, -0.16], MARBLE_TILE);
  for (const s of signs) {
    // West for the water and east for the wine. Every day has wine, and the water is for Sukkos alone.
    const wine = s > 0;
    p.within(s * 0.28, 0.32, -0.13, () => {
      const silver = p.of(stock.silver);
      silver.turned([[0.001, 0.01], [0.07, 0.01], [0.08, 0], [0.09, 0.006], [0.07, 0.03], [0.1, 0.05], [0.15, 0.09], [0.176, 0.15], [0.18, 0.18], [0.194, 0.188], [0.192, 0.198], [0.172, 0.194], [0.162, 0.15], [0.136, 0.1], [0.001, 0.066]], 64, UP, { radius: (i, a) => (i > 4 && i < 8 ? 1 + 0.022 * Math.abs(Math.sin(a * 12)) : 1) });
      if (wine) p.of(stock.liquid).grid(8, 48, (i, j, o) => {
        const [r, a] = [(i / 8) * 0.166, (j / 48) * Math.PI * 2];
        o.x = Math.cos(a) * r; o.z = Math.sin(a) * r; o.y = 0.166 + 0.0012 * Math.sin(r * 120 - 1);
        [o.r, o.g, o.b] = WINE;
      }, { outward: v3(0, 1, 0) });
      // "Like two thin nostrils", one wider for the wine, so that both run out at once.
      for (const e of signs) {
        const [x, r] = [e * 0.034, wine ? 0.0135 : 0.009];
        silver.tube(spline([v3(x, 0.1, 0.132), v3(x, 0.092, 0.19), v3(x, 0.086, 0.232), v3(x, 0.07, 0.256)], 18), (t) => r * (1.5 - 0.4 * t), 12);
        if (wine) p.of(stock.liquid).tube(spline([v3(x, 0.074, 0.252), v3(x, 0.03, 0.272), v3(x, -0.09, 0.288), v3(x, -0.235, 0.296)], 26), (t) => r * (0.95 - 0.35 * t) * (1 + 0.05 * Math.sin(t * 40)), 10, { color: () => WINE });
      }
      // The funnel of marble under the spouts.
      p.within(0, -0.262, 0.295, () => {
        p.of(stock.matter).turned([[0.13, 0.002], [0.128, 0.03], [0.112, 0.036], [0.07, 0.016], [0.034, -0.006], [0.034, -0.02]], 40, UP, { color: () => [0.56, 0.6, 0.62] });
        p.of(stock.matter).turned([[0.036, -0.004], [0.001, -0.004]], 24, UP, { color: () => [0.008, 0.007, 0.006] });
        if (wine) p.of(stock.liquid).grid(8, 40, (i, j, o) => {
          const [k, a] = [i / 8, (j / 40) * Math.PI * 2];
          const r = lerp(0.03, 0.082 + 0.007 * Math.sin(a * 5), k);
          o.x = Math.cos(a) * r; o.z = Math.sin(a) * r; o.y = 0.0015 + 0.0265 * k ** 1.25 * 0.82;
          [o.r, o.g, o.b] = WINE;
        }, { outward: v3(0, 1, 0) });
      });
    });
  }
  // The jug in which the wine was brought.
  p.within(0.8, 0.0, 0.1, () => ewer(p, stock.silver), 2.4, 1.15);
}

/** In the earlier courts: jugs and a bowl of wine beside the altar. Shmos 25:29, 29:40. */
function libationTable(p: Prop, stock: RiteMaterials, tent: boolean): void {
  const top = sideTable(p, stock, tent, [1.05, 0.6, 0.52]);
  p.within(-0.3, top, 0, () => ewer(p, stock.gold), -0.5, 1.1);
  p.within(0.06, top, 0.06, () => mizrakBowl(p, stock, tent ? stock.bronze : stock.gold, WINE), 0, 1.2);
  p.within(0.37, top, -0.04, () => ewer(p, stock.gold), 0.4, 0.86);
}

// ---------------------------------------------------------------------------
// The scenes of the day. Places are in amos from the middle of the scene, which faces +Z.
// ---------------------------------------------------------------------------

/** The way from one point of the floor to another, as a turn about the vertical. */
const towards = (x: number, z: number, atX: number, atZ: number): number => Math.atan2(atX - x, atZ - z);
const elder = (garb: Garb, beard = 0.2): Garb => ({ ...garb, hair: GREY_HAIR, beard });
const brown = (garb: Garb): Garb => ({ ...garb, hair: BROWN_HAIR, skin: linear(0xd2a481) });
const pilgrim = (mantle: number, scarf: number, robe = 0xd6c8ab): Garb => ({
  robe: linear(robe), sash: [linear(0x6a4329), linear(0x7c5233)], mantle: linear(mantle), hat: 'scarf', hatTint: linear(scarf), barefoot: true,
  sculpt: { asset: 'hero_pilgrim_man_sculpt', cloth: robe, mantle },
});

/** A man of the days of the Mishkan and of the First House. The sculpt has the colour of the mantle on its tunic, and an under-tunic of linen. */
const manOfOld = (mantle: number, scarf: number, robe: number, sash: number): Garb => ({
  ...pilgrim(mantle, scarf, robe), sash: [linear(sash), tone(linear(sash), 1.25)],
  sculpt: { asset: 'hero_biblical_man_sculpt', mantle, sash, scarf },
});
const isBiblical = (era: TempleEraId): boolean => era === 'mishkan' || era === 'shiloh' || era === 'givon' || era === 'bayis_rishon';

function pilgrimForEra(era: TempleEraId, variant: 0 | 1 | 2): Garb {
  if (era === 'bayis_shlishi') {
    if (variant === 0) {
      // Brisker: long black frock coat, buttoned crisp white shirt (no tie), prominent long wool tzitzis, full beard & upturned-brim black hat
      return { robe: linear(0x14151b), sash: [GARTEL], hat: 'uphat', hatTint: HAT_DARK, beard: 0.32, shirt: SHIRT_WHITE, modern: 'brisk', barefoot: true };
    }
    if (variant === 1) {
      // Yeshivish / Litvish Flat Hat (Homburg): dark charcoal suit, crisp white shirt + silk tie, curled-edge flat Homburg hat & tzitzis
      return { robe: linear(0x1b202b), sash: [BELT_DARK], hat: 'homburg', hatTint: HAT_DARK, hair: BROWN_HAIR, beard: 0.22, shirt: SHIRT_WHITE, modern: 'flat_hat', barefoot: true };
    }
    // Old Yishuv / Yerushalmi elder: golden-ochre & cream striped silk kaftan + gartel + fur shtreimel + full grey beard
    return { robe: YERUSHALMI_GOLD, sash: [GARTEL], hat: 'shtreimel', hair: GREY_HAIR, beard: 0.36, shirt: SHIRT_WHITE, modern: 'yerushalmi', barefoot: true };
  }
  if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') {
    // Second Temple Judean tunics & tallit mantles (argaman/wine, muted indigo/slate, olive, warm linen)
    if (variant === 0) return { ...pilgrim(0x6e3645, 0xe4dcc8, 0xd9ceb5), beard: 0.16 };
    if (variant === 1) return { ...pilgrim(0x4d627d, 0xd9ceb5, 0xe4dcc8), hair: BROWN_HAIR };
    return elder(pilgrim(0x6d7754, 0xe4dcc8, 0xc4a87e));
  }
  // Biblical (Mishkan / Shiloh / Givon / Bayis Rishon): natural wool/linen earth tunics & woven sashes
  if (variant === 0) return { ...manOfOld(0xa8553a, 0xe2d5ba, 0xd2be94, 0x3f5674), beard: 0.16 };
  if (variant === 1) return { ...manOfOld(0x3c5f8a, 0xc29346, 0xe2d5ba, 0x8a5b34), hair: BROWN_HAIR };
  return elder(manOfOld(0x75825b, 0xe2d5ba, 0xb27e48, 0x6b3a2a));
}

/** Puts a vessel that is sculpted in metres into a scene that is laid out in amos. */
type Vessel = (x: number, y: number, z: number, draw: () => void, turn?: number, size?: number) => void;

/** A low ring of stones with a bed of live coals and flames. */
function hearth(p: Prop, stock: RiteMaterials, flames: number, glow: number): void {
  const rand = seededRandom(77);
  p.of(stock.matter).turned([[0.001, 0.02], [0.3, 0.03], [0.34, 0.1], [0.37, 0.2], [0.43, 0.22], [0.49, 0.19], [0.52, 0.08], [0.53, 0]], 56, UP, {
    radius: (i, a) => 1 + (i > 1 ? 0.03 * Math.sin(a * 9 + i) + 0.02 * Math.sin(a * 23) : 0),
    color: (i, a) => tone([0.36, 0.33, 0.29], (i < 3 ? 0.35 : 1) * (0.85 + 0.2 * Math.sin(a * 14 + i * 0.3))),
  });
  const coals = p.of(stock.ember);
  for (let i = 0; i < 120; i++) {
    const [x, z] = spread(i, 120);
    coal(coals, rand, x * 0.31, 0.1 + 0.09 * (1 - Math.hypot(x, z)) + 0.02 * rand(), z * 0.31, 0.026 + 0.018 * rand(), rand() < 0.85);
  }
  for (let i = 0; i < flames; i++) {
    const [x, z] = spread(i, flames);
    p.flame(x * 0.2, 0.15, z * 0.2, 0.26 + 0.16 * rand(), 1.15, i ? glow * 0.25 : glow);
  }
  p.pool(0, 0.03, 0, 2.8, glow * 0.55);
}

/** A round log with rough bark, pale at the ends. Along +X, from its middle. In amos. */
function log(t: Troupe, at: Vec3, length: number, thick: number, turn: number, seed: number): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const end = (k: number): THREE.Vector3 => v3(at[0] + c * k * length, at[1], at[2] - s * k * length);
  t.tube([-0.5, -0.49, -0.25, 0, 0.25, 0.49, 0.5].map(end), (u, a) => thick * (1 + 0.05 * Math.sin(a * 9 + seed) + 0.035 * Math.sin(a * 17 + u * 12) + 0.03 * Math.sin(u * 15 + seed)), 26, (u, a) => {
    const cut = u < 0.01 || u > 0.99;
    return cut ? linear(0xc79a63) : tone(BARK, 0.75 + 0.4 * Math.sin(a * 9 + seed + u * 3) ** 2);
  }, {});
  // A stub where a branch was cut.
  const knot = end(0.18);
  t.tube([knot, knot.clone().add(v3(0, thick * 1.25, thick * 0.4))], (u) => thick * lerp(0.36, 0.28, u), 10, (u) => (u > 0.98 ? linear(0xc79a63) : BARK), {});
}

/** Unobstructed flat Azarah spot for the Erev Yom Kippur oath across all 6 eras (Mishnah Yoma 1:5). */
function oathPlace(era: TempleEraId): { pos: Vec3; yaw: number } {
  if (era === 'mishkan' || era === 'shiloh' || era === 'givon') return { pos: [-74, 0.04, -10], yaw: Math.PI / 2 };
  if (era === 'bayis_rishon') return { pos: [-38, 0.06, -18], yaw: Math.PI / 2 };
  if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') return { pos: [-38, 16.04, -22], yaw: Math.PI / 2 };
  return { pos: [-35.5, 4, -22], yaw: Math.PI / 2 };
}

/**
 * Four grey-bearded elders (two Ziknei Beis Din and two Ziknei Kehunah / Mishmar) in a respectful arc
 * facing the Kohen Gadol, with a wide center aisle clear for the camera (Mishnah Yoma 1:5).
 */
function oathAssembly(t: Troupe, era: TempleEraId): void {
  // The sculpts are men in their prime. These four are old and grey, so they stay as they are drawn here.
  const beisDinLead = elder({ ...pilgrimForEra(era, 2), sculpt: undefined }, 0.36);
  const beisDinSide = elder({ ...pilgrimForEra(era, 0), sculpt: undefined }, 0.34);
  const kohenElderA = elder({ ...KOHEN, sculpt: undefined }, 0.34);
  const kohenElderB = elder({ ...KOHEN, sculpt: undefined }, 0.32);

  // Lead elder of Beis Din raises his right hand in solemn adjuration.
  t.person(-1.25, 2.45, towards(-1.25, 2.45, 0, 0), beisDinLead, {
    right: [-0.36, 2.78, 0.84],
    left: [0.22, 1.88, 0.46],
    palms: { right: [0, 0.4, 1] },
    curl: 0.15,
    nod: 0.04,
  });
  // Elder of the Kehunah (Mishmar) facing the Kohen Gadol attentively.
  t.person(1.25, 2.45, towards(1.25, 2.45, 0, 0), kohenElderA, {
    right: [-0.14, 1.96, 0.5],
    left: [0.16, 1.98, 0.52],
    nod: 0.12,
  });
  // Outer elders turn slightly aside with bowed heads ("hen porshin u'vochin").
  t.person(-2.7, 1.05, towards(-2.7, 1.05, 0, 0) + 0.65, beisDinSide, {
    right: [-0.16, 2.58, 0.54],
    left: [0.28, 1.72, 0.4],
    lean: 0.14,
    nod: 0.34,
  });
  t.person(2.7, 1.05, towards(2.7, 1.05, 0, 0) - 0.65, kohenElderB, {
    right: [-0.28, 1.72, 0.4],
    left: [0.16, 2.58, 0.54],
    lean: 0.14,
    nod: 0.34,
  });
}

/** Draw a wooden patrol torch angled forward with a warm shader flame and floor pool (0 extra PointLights). */
function holdTorch(p: Prop, t: Troupe, hand: THREE.Vector3, leanX: number, leanZ: number): void {
  const tip = v3(hand.x + leanX * 0.85, hand.y + 1.08, hand.z + leanZ * 0.85);
  const butt = v3(hand.x - leanX * 0.22, hand.y - 0.32, hand.z - leanZ * 0.22);
  t.tube([butt, hand, tip], (u) => lerp(0.045, u > 0.84 ? 0.085 : 0.055, u), 10, (u) => (u > 0.86 ? linear(0x281c14) : BARK));
  p.flame(tip.x, tip.y + 0.04, tip.z, 0.46, 1.25, 0.92);
  p.pool(tip.x, 0.03, tip.z, 3.4, 0.5);
}

/**
 * Mishnah Middos 1:2:
 * - On weekdays: the Ish Har HaBayis taps a sleeping Levite with his staff beside two torch-bearing attendants,
 *   with a small warm singeing ember glow and thin smoke wisp at the hem of his cloak.
 * - On Shabbos/Yom Tov: zero torches, zero ember glow, zero staff-strike — calm torchless Levite night guards.
 *   This is a staging choice. The Mishnah gives no exception and does not say how the round was made on those days.
 */
function nightWatch(p: Prop, t: Troupe, stock: RiteMaterials, holyDay: boolean, era: TempleEraId): void {
  const LEVI_ROBE = linear(0xdfd8c8);
  const LEVI_SASH: readonly RGB[] = [linear(0x4a5b73), linear(0x8e8678)];
  const leviGarb: Garb = { robe: LEVI_ROBE, sash: LEVI_SASH, hat: 'scarf', hatTint: linear(0x4a5b73), hair: BROWN_HAIR, beard: 0.14, barefoot: true, sculpt: { asset: 'hero_levi_sculpt' } };
  const officerGarb: Garb = { robe: linear(0xd9ceb5), sash: [linear(0x6d2c28), linear(0xc29e5a)], mantle: linear(0x523929), hat: 'scarf', hatTint: linear(0x6d2c28), hair: GREY_HAIR, beard: 0.28, barefoot: true,
    sculpt: isBiblical(era) ? { asset: 'hero_biblical_man_sculpt', mantle: 0x523929, sash: 0x6d2c28, scarf: 0x6d2c28 } : { asset: 'hero_pilgrim_man_sculpt', cloth: 0xd9ceb5, mantle: 0x523929 } };

  if (holyDay) {
    // Calm, reverent torchless night guards on Shabbos / Yom Tov.
    t.person(-0.95, 0.25, 0.35, leviGarb, { right: [-0.14, 1.85, 0.42], left: [0.16, 1.82, 0.44], nod: 0.06 });
    t.person(1.05, -0.35, -0.45, { ...leviGarb, hair: BLACK_HAIR }, { right: [-0.12, 1.86, 0.44], left: [0.14, 1.8, 0.4], nod: 0.05 });
    return;
  }

  // Sculpted drowsy Levite at his exterior Har HaBayis guard post (Mishnah Middos 1:1–2; Rambam Beis HaBechirah 8:6),
  // slumped forward and jolting awake as the Ish Har HaBayis taps him beside his singeing cloak hem.
  t.person(0.2, 0.05, 0.25, leviGarb, {
    right: [-0.26, 1.54, 0.58],
    left: [0.24, 1.50, 0.54],
    lean: 0.36,
    nod: 0.48,
  });

  // Tiny warm singeing ember glow + dark scorched flecks + thin rising smoke wisp right by the cloak hem.
  const coals = p.of(stock.ember);
  const rand = seededRandom(120);
  for (let i = 0; i < 4; i++) {
    coal(coals, rand, 0.52 + (i - 1.5) * 0.04, 0.055 + 0.025 * (i % 2), 0.36 + (i % 2) * 0.04, 0.022, true);
  }
  p.flame(0.55, 0.09, 0.38, 0.24, 1.35, 0.72);
  p.pool(0.55, 0.03, 0.38, 2.2, 0.45);
  const wisp = p.of(stock.matter);
  for (const [wx, wy, wz, wr] of [
    [0.55, 0.34, 0.38, 0.048],
    [0.59, 0.56, 0.36, 0.062],
    [0.64, 0.82, 0.33, 0.075],
  ] as const) {
    wisp.blob(place(wx, wy, wz, wr * 0.85, wr * 1.35, wr * 0.85), 8, [0.68, 0.60, 0.50]);
  }

  // Ish Har HaBayis standing beside him with his wooden staff angled gently toward the drowsy guard.
  t.person(-1.25, 0.55, towards(-1.25, 0.55, 0.2, 0.05), officerGarb, {
    right: [-0.28, 1.92, 0.74],
    left: [0.3, 1.78, 0.42],
    lean: 0.14,
    nod: 0.22,
  }, (right) => {
    const tip = v3(right.x + 0.28, 1.08, right.z + 0.96);
    const butt = v3(right.x - 0.16, right.y + 0.62, right.z - 0.32);
    t.tube([butt, right, tip], (u) => lerp(0.052, 0.038, u), 10, BARK);
  });

  // Two weekday torch-bearing attendants flanking the officer.
  for (const [tx, tz, lx, lz, hair] of [
    [-2.15, -0.75, 0.18, 0.22, BLACK_HAIR],
    [1.85, -0.85, -0.18, 0.24, BROWN_HAIR],
  ] as const) {
    t.person(tx, tz, towards(tx, tz, 0.1, 0.1), { ...leviGarb, hair }, {
      right: [-0.34, 2.24, 0.62],
      left: [0.22, 1.78, 0.38],
      nod: 0.16,
    }, (right) => holdTorch(p, t, right, lx, lz));
  }
}

/** The coals that were poured on the heap still burn. Tamid 1:4. */
function glowOnTheAshes(p: Prop): void {
  p.flame(0.04, 0.42, 0, 0.36, 1.3, 1);
  p.flame(-0.2, 0.35, 0.12, 0.24, 1.2, 0.2);
  p.pool(0, 0.06, 0, 3.8, 0.55);
}

/** A bronze bowl of water at the Kiyor, and the drops on the floor around it. */
function waterOfTheKiyor(p: Prop, stock: RiteMaterials, vessel: Vessel): void {
  vessel(-0.15, 0, 0.75, () => {
    p.of(stock.bronze).turned([[0.001, 0.012], [0.1, 0.012], [0.12, 0], [0.135, 0.01], [0.13, 0.03], [0.2, 0.07], [0.26, 0.13], [0.28, 0.18], [0.3, 0.188], [0.3, 0.2], [0.27, 0.198], [0.245, 0.14], [0.19, 0.085], [0.001, 0.05]], 64, UP, { radius: (i, a) => (i > 4 && i < 8 ? 1 + 0.02 * Math.abs(Math.sin(a * 12)) : 1) });
    p.of(stock.liquid).grid(14, 56, (i, j, o) => {
      const [r, a] = [(i / 14) * 0.262, (j / 56) * TAU];
      o.x = Math.cos(a) * r; o.z = Math.sin(a) * r; o.y = 0.165 + 0.003 * Math.sin(r * 95);
      [o.r, o.g, o.b] = WATER;
    }, { outward: v3(0, 1, 0) });
  });
  const rand = seededRandom(5);
  for (let i = 0; i < 46; i++) {
    const [x, z] = spread(i, 46);
    const r = 0.02 + 0.05 * rand() ** 2;
    p.of(stock.liquid).blob(place(x * 1.3, 0.012, 0.4 + z * 1.2, r, 0.01, r * (0.8 + 0.4 * rand())), 10, WATER);
  }
}

/** The two logs of fig wood lie beside the Ma'arachah, as with every Tamid. Tamid 2:3, Yoma 2:5. */
function logsOnTheAltar(t: Troupe): void {
  log(t, [0, 0.2, 0], 2.1, 0.2, 0.1, 2);
  log(t, [0.06, 0.2, 0.43], 2.05, 0.19, 0.02, 7);
}

/** On a Mizrak of 1.25 whose foot is 0.04 below the palms and 0.12 before them: halfway up its two sides. */
const MIZRAK_CUP = { aside: 0.265, up: 0.085, forward: 0.1 };

/** Those who won the second lottery stand ready with the lamb. Yoma 2:3. */
function withTheLamb(p: Prop, stock: RiteMaterials, t: Troupe, vessel: Vessel, tent: boolean): void {
  t.person(-0.95, 0.35, 1.5, KOHEN, { right: [-0.2, 1.32, 0.72], left: [0.3, 1.4, 0.86], palms: { right: [0, -1, 0], left: [0, -1, 0] }, curl: 0.35, lean: 0.42, nod: 0.12 });
  t.person(0.5, -1.75, 0.1, brown(KOHEN), { right: [-0.26, 1.95, 0.72], left: [0.26, 1.95, 0.72], palms: { right: [0.6, 1, 0], left: [-0.6, 1, 0] }, cup: MIZRAK_CUP, curl: 0.6 }, (right, left) =>
    vessel((right.x + left.x) / 2, right.y - 0.04, right.z + 0.12, () => mizrakBowl(p, stock, tent ? stock.bronze : stock.gold, null), 0, 1.25));
}

/** Where the one Yisrael who has come in for his offering stands with it, in amos from the place of Beis HaMitbachayim. */
const SEMICHAH = { lamb: [-1.9, 0.85, Math.PI / 2], owner: [-0.2, 0.85] } as const;

/**
 * The marble table with the Mizrakim, and the Kohen who stands ready beside the lamb. Only the Kohanim stand in Ezras Kohanim:
 * a Yisrael comes in just for his Semichah, Shechitah and Tenufah, and goes out again. Keilim 1:8, Rambam, Beis HaBechirah 7:19.
 * Everyone else who brings an offering waits in Ezras Yisrael and is not shown here.
 */
function atTheTables(p: Prop, stock: RiteMaterials, t: Troupe, vessel: Vessel, tent: boolean): void {
  const bowls = tent ? [stock.bronze, stock.bronze, stock.bronze, stock.bronze] : [stock.gold, stock.silver, stock.gold, stock.silver];
  p.within(1.7, 0, -1.5, () => vessel(0, 0, 0, () => {
    const top = sideTable(p, stock, tent, [1.9, 0.72, 0.72]);
    bowls.forEach((metal, i) => p.within(-0.68 + i * 0.4, top, i % 2 ? 0.1 : -0.08, () => mizrakBowl(p, stock, metal, null), i, 1.2));
    p.within(0.78, top + 0.14, 0.02, () => p.leaning(1.2, () => mizrakBowl(p, stock, bowls[0]!, null)), 0, 1.1);
  }));
  // The Kohen stands to the north of the lamb with a Mizrak ready: the slaughter follows the Semichah at once. Menachos 93a.
  const [lambX, lambZ] = SEMICHAH.lamb;
  const [kohenX, kohenZ] = [lambX + 1.25, lambZ - 2];
  t.person(kohenX, kohenZ, towards(kohenX, kohenZ, lambX + 0.7, lambZ), brown(KOHEN), { right: [-0.24, 1.55, 0.66], left: [0.24, 1.55, 0.66], palms: { right: [0.6, 1, 0], left: [-0.6, 1, 0] }, cup: MIZRAK_CUP, curl: 0.6, lean: 0.08 }, (right, left) =>
    vessel((right.x + left.x) / 2, right.y - 0.04, right.z + 0.12, () => mizrakBowl(p, stock, tent ? stock.bronze : stock.gold, null), 0, 1.25));
}

/** The owner leans both hands on the head of his offering with all his strength, and then he goes out again. Vayikra 1:4, Keilim 1:8. */
function semichahOfTheOwner(t: Troupe, era: TempleEraId): void {
  const [x, z] = SEMICHAH.owner;
  t.person(x, z, towards(x, z, SEMICHAH.lamb[0], SEMICHAH.lamb[1]), pilgrimForEra(era, 0), { right: [-0.13, 1.66, 0.82], left: [0.13, 1.66, 0.82], palms: { right: [0, -1, 0.1], left: [0, -1, 0.1] }, curl: 0.3, lean: 0.4, nod: 0.18 });
}

/** Limbs of the afternoon lie on the glowing bed until morning. Vayikra 6:2. */
function eveningEmbers(p: Prop, stock: RiteMaterials, t: Troupe, vessel: Vessel): void {
  vessel(0, 0, 0, () => {
    const rand = seededRandom(606);
    const coals = p.of(stock.ember);
    for (let i = 0; i < 150; i++) {
      const [x, z] = spread(i, 150);
      coal(coals, rand, x * 0.85, 0.05 + 0.16 * (1 - Math.hypot(x, z)), z * 0.6, 0.045 + 0.035 * rand(), rand() < 0.9);
    }
    for (let i = 0; i < 6; i++) {
      const [x, z] = spread(i, 6);
      p.flame(x * 0.55, 0.12, z * 0.35, 0.4 + 0.25 * rand(), 1.1, i ? 0.15 : 0.8);
    }
  });
  log(t, [0, 0.42, -0.2], 2.0, 0.17, 0.5, 3);
  log(t, [0.1, 0.5, 0.25], 1.9, 0.15, -0.7, 8);
}

/** Beasts that the stages borrow. Their geometry is shared. */
interface RiteBeasts { goat: () => THREE.Object3D; plainGoat: () => THREE.Object3D; lamb: () => THREE.Object3D }

const animalAssetForName = (nm: string): SculptedAnimalAsset | null =>
  nm === 'par_kohen_gadol' || nm === 'korban_olah_bull'
    ? 'korban_bull_sculpt'
    : nm === 'seir_lashem' || nm === 'seir_laazazel'
      ? 'korban_goat_sculpt'
      : nm === 'kivsei_hatamid' || nm === 'korban_lamb'
        ? 'korban_lamb_sculpt'
        : null;

/** How still a beast holds its head: the hands of its owner lie on the young bull (Yoma 3:8, 4:2), and people stand close to the goats. */
const calmFor = (nm: string): number => (nm === 'par_kohen_gadol' ? 0.85 : nm.startsWith('seir_') ? 0.6 : 0);
/** Where the crimson wool is tied on the two goats of Yom Kippur (Yoma 4:2). */
const CRIMSON_AT: Readonly<Record<string, CrimsonPlace | undefined>> = { seir_laazazel: 'horns', seir_lashem: 'neck' };

/**
 * The ram of the Asham (Vayikra 5:15). Its stage stretches the frame of a lamb by [1.6, 1.43, 1.5] and turns the head to the west. The
 * sculpt is a grown ram, so it undoes the stretch, and it is seated so that its poll lies below the hands of the owner.
 */
const ASHAM_RAM = 'korban_asham_ayil';
const ASHAM_RAM_SEAT = {
  asset: 'korban_ram_sculpt', scale: [1.094 / 1.6, 1.094 / 1.43, 1.094 / 1.5], position: [-0.028 / 1.6, 0, 0.049 / 1.5], headTurn: 1.2, calm: 0.85,
} as const;

/** One who leans with both palms on the head of a beast. */
interface Leaning {
  readonly root: THREE.Object3D;
  readonly pose: HeroHumanPose;
  readonly beast: THREE.Object3D;
  /** The palms of the simple man, right and left, in the frame of `root`. */
  readonly simple: readonly [THREE.Vector3, THREE.Vector3];
  /** The palms in the frame of the head of the sculpted beast. */
  readonly on: readonly [THREE.Vector3, THREE.Vector3];
  /** That head, while there is a sculpt. */
  head: THREE.Object3D | null;
  /** The sculpt has come or gone since the palms were laid on. */
  isNew: boolean;
}
/**
 * The palms press on the head of the sculpted beast, and go with it when it breathes and stirs. When the sculpt comes, the height of its
 * head below each palm is looked up once.
 */
function pressHands(one: Leaning): void {
  const { root, pose, beast, simple, on } = one;
  const palms = [pose.right, pose.left] as const;
  if (one.isNew) {
    one.isNew = false;
    one.head = null;
    palms.forEach((palm, i) => palm.copy(simple[i]!));
    let sculpt: THREE.Object3D | null = null;
    beast.traverse((o) => { if (o.name.startsWith('sculpted-animal-')) sculpt ??= o; });
    const head = (sculpt as THREE.Object3D | null)?.getObjectByName('head');
    if (!head) return;
    root.updateWorldMatrix(true, false);
    beast.updateWorldMatrix(true, false);
    // Only this one keeps the binding of the skin up to date as well.
    beast.updateMatrixWorld(true);
    const wanted = simple.map((palm) => root.localToWorld(palm.clone()));
    const ahead = v3(0, 0, 1).transformDirection(root.matrixWorld).setY(0).normalize();
    const tops = wanted.map(() => -Infinity);
    const p = v3(0, 0, 0);
    (sculpt as unknown as THREE.Object3D).traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh) || /horn|eye/.test(o.name)) return;
      for (let v = 0; v < o.geometry.attributes.position!.count; v++) {
        o.getVertexPosition(v, p).applyMatrix4(o.matrixWorld);
        wanted.forEach((at, i) => {
          // Below the hand with its thumb, from the heel to the middle of the fingers.
          const [x, z] = [p.x - at.x, p.z - at.z];
          const along = x * ahead.x + z * ahead.z;
          if (along > -0.06 && along < 0.1 && Math.abs(x * ahead.z - z * ahead.x) < 0.062 && Math.abs(p.y - at.y) < 0.2) tops[i] = Math.max(tops[i]!, p.y);
        });
      }
    });
    if (!tops.every(Number.isFinite)) return;
    one.head = head;
    wanted.forEach((at, i) => head.worldToLocal(on[i]!.copy(at).setY(tops[i]!)));
  }
  if (!one.head) return;
  one.head.updateWorldMatrix(true, false);
  root.updateWorldMatrix(true, false);
  toLeaning.copy(root.matrixWorld).invert().multiply(one.head.matrixWorld);
  for (let i = 0; i < 2; i++) palms[i]!.copy(on[i]!).applyMatrix4(toLeaning);
}
const toLeaning = new THREE.Matrix4();

const stripSculptedOverlays = (root: THREE.Object3D): void => {
  const drop: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (/^sculpted-(animal|human)-/.test(o.name)) drop.push(o);
  });
  for (const o of drop) o.removeFromParent();
};

/** Everything that a stage shows beside the Kohen Gadol, the bull and the lots. Null when the model already has it all. */
function buildRite(stage: string, era: TempleEraId, stock: RiteMaterials, beasts: RiteBeasts, eastKevesh = false): THREE.Object3D | null {
  const p = new Prop(stock);
  const vessel: Vessel = (x, y, z, draw, turn = 0, size = 1) => p.within(x, y, z, draw, turn, size / AMAH);
  /** Lay out a scene in amos. */
  const people = (draw: (t: Troupe) => void): void => p.within(0, 0, 0, () => draw(new Troupe(p, stock.cast)), 0, AMAH);
  /** The parts of a stage that stand in more than one place. */
  const together = (...parts: THREE.Object3D[]): THREE.Object3D => {
    const all = new THREE.Group();
    all.name = `stage ${stage}`;
    return all.add(...parts);
  };
  const tent = era === 'mishkan' || era === 'shiloh' || era === 'givon';
  // The pans of the altar were of bronze in the Mishkan (Shmos 27:3) and with Shlomo, and of silver in Bayis Sheni (Yoma 4:4).
  const early = tent || era === 'bayis_rishon';
  // Without the Aron (Bayis Sheni and Ezra) the golden Machtah rests on the Even HaShtiyah, three etzba'os above the floor (Yoma 5:2).
  // With the Aron it rests on the floor of the Devir between the two Badim (Yoma 5:1). The Aron stands on the stone, the Machtah
  // east of it. These are the finished floors of the Devir in templeEras.ts and templeArchitecture.ts.
  const onStone = era === 'bayis_sheni_ezra' || era === 'bayis_sheni';
  const stand = (spot: RitePlace, group: THREE.Object3D): THREE.Object3D => {
    const at = era === 'bayis_shlishi' && eastKevesh && spot === 'ashes'
      ? { pos: EAST_KEVESH_ASHES, yaw: Math.PI }
      : getEraRitePlaceAmos(spot, era);
    group.position.set(...meters(at.pos));
    group.rotation.y = at.yaw;
    if (spot === 'pan') group.userData.isDevirPan = true;
    return group;
  };
  const borrowed = (beast: THREE.Object3D): THREE.Object3D => {
    const copy = beast.clone();
    stripSculptedOverlays(copy);
    copy.traverse((o) => { o.layers.set(0); o.visible = true; });
    copy.position.set(0, 0, 0);
    copy.rotation.set(0, 0, 0);
    copy.scale.setScalar(1);
    return copy;
  };
  const vesselOf = (q: Prop): Vessel => (x, y, z, draw, turn = 0, size = 1) => q.within(x, y, z, draw, turn, size / AMAH);
  /** People at a second place of the same stage. */
  const another = (spot: RitePlace, name: string, source: string, draw: (t: Troupe, q: Prop) => void): THREE.Object3D => {
    const q = new Prop(stock);
    q.within(0, 0, 0, () => draw(new Troupe(q, stock.cast), q), 0, AMAH);
    return stand(spot, q.finish(name, source));
  };
  // Tamid 6:1–2. Only the Teni rests here. The Kohen takes the emptied Machtah out with him.
  const ketoresOnTheFloor = (): THREE.Group => {
    p.within(0.52, 0, 0.16, () => teniBasket(p, stock), 0.4);
    return p.finish('teni', 'avodah_ketores');
  };
  /**
   * The golden Machtah of Yom Kippur with its Ketores, and the empty Kaf beside it (`kaf`): the Kohen Gadol pours the Ketores out of the
   * Kaf and leaves both in the Devir, and he comes back for them after the Minchah. Yoma 5:1, 7:4.
   */
  const machtah = (q: Prop, kaf: boolean, load: 'incense' | 'smoldering' = 'incense'): THREE.Object3D => {
    firePan(q, stock, stock.gold, load, 502);
    // On the stone the handle points north and the Kaf lies on its west, so that nothing hangs over the edge of the stone.
    if (kaf) {
      if (onStone) q.within(-0.36, 0, 0, () => ladle(q, stock, false), 0);
      else q.within(0.05, 0, 0.36, () => ladle(q, stock, false), 0.35);
    }
    const set = stand('pan', q.finish('machtah_vekaf', 'avodah_ketores'));
    set.rotation.y = onStone ? Math.PI / 2 : 0.5;
    return set;
  };
  switch (stage) {
    case 'oath_of_kohen_gadol': {
      const at = oathPlace(era);
      const q = new Prop(stock);
      q.within(0, 0, 0, () => oathAssembly(new Troupe(q, stock.cast), era), 0, AMAH);
      const group = q.finish('shvuas_hakohen_gadol', 'avodah_guards');
      group.position.set(...meters(at.pos));
      group.rotation.y = at.yaw;
      return group;
    }
    case 'white_linen':
      immersionScreen(p, stock, era === 'bayis_sheni');
      return stand('immersion', p.finish('sadin_shel_butz', 'kohen_gadol'));
    case 'inner_ketores':
      return machtah(p, true, 'incense');
    case 'short_prayer':
    // Yoma 7:4: both vessels still lie in the Devir where he left them (the Machtah on the Even HaShtiyah, or between the Badim with
    // the Aron), and he comes to take them out in the fourth entry. After inner_ketores the coals smolder without open flame.
    case 'retrieve_vessels':
      return machtah(p, true, 'smoldering');
    case 'hazaos_par': {
      // Yoma 5:3–4: the bull's blood Mizrak rests on its golden stand in the outer Heichal before the Paroches between entries,
      // while the smoldering Machtah and the Kaf remain inside the Devir.
      const top = goldenStand(p, stock);
      p.within(0, top, 0, () => mizrakBowl(p, stock, stock.gold, BLOOD));
      const parStand = stand('blood', p.finish('mizrak_par_yom_hakippurim', 'service_vessels_93'));
      return together(parStand, machtah(new Prop(stock), true, 'smoldering'));
    }
    case 'hazaos_sair': {
      // Two golden stands in the outer Heichal before the Paroches for the bull's and goat's blood (Yoma 5:4),
      // while the smoldering golden Machtah and the Kaf remain inside the Devir (Yoma 5:1–2, 7:4).
      const top = goldenStand(p, stock);
      p.within(0, top, 0, () => mizrakBowl(p, stock, stock.gold, BLOOD));
      p.within(0.62, 0, 0, () => { p.within(0, goldenStand(p, stock), 0, () => mizrakBowl(p, stock, stock.gold, BLOOD)); });
      const stands = stand('blood', p.finish('mizrakim_yom_hakippurim', 'service_vessels_93'));
      return together(stands, machtah(new Prop(stock), true, 'smoldering'));
    }
    case 'azazel':
      return stand('goat', borrowed(beasts.goat()));
    case 'evening_lamps':
      return null;
    case 'daily_night_watch': {
      const holyDay = isHolyDayNow();
      people((t) => nightWatch(p, t, stock, holyDay, era));
      // Place the Levite guard post strictly OUTSIDE the Azarah (Mishnah Middos 1:1–2; Rambam Beis HaBechirah 7:6, 8:6).
      const post = getLeviteWatchPostAmos(era);
      const watch = p.finish('shemiras_hamikdash', 'avodah_guards');
      watch.position.set(...meters(post.pos));
      watch.rotation.y = post.yaw;
      // The fire of the camp burns only by the tents. In the Second House the watch warmed itself in Beis HaMoked (Tamid 1:1), and no fire burns on the
      // pavement of the Azarah. No source was found for a Beis HaMoked in the Third House, so none is claimed there.
      if (!tent) return watch;
      return together(watch, another('hearth', 'medurah', 'avodah_guards', (_, q) => {
        vesselOf(q)(0, 0, 0, () => hearth(q, stock, 5, 0.9));
      }));
    }
    case 'daily_terumas_hadeshen':
      ashesOfTheAltar(p, stock);
      people(() => glowOnTheAshes(p));
      return stand('ashes', p.finish('terumas_hadeshen', 'avodah_mizbeach'));
    case 'daily_maarachah_kiyor': {
      people(() => waterOfTheKiyor(p, stock, vessel));
      const washed = stand('laver', p.finish('kiddush_yadayim', 'avodah_kiyor'));
      return together(washed, another('logs', 'shnei_gizrei_etzim', 'avodah_mizbeach', (t) => logsOnTheAltar(t)));
    }
    case 'daily_morning_tamid_slaughter': {
      offeringTable(p, stock, tent);
      people((t) => withTheLamb(p, stock, t, vessel, tent));
      const set = p.finish('keves_hatamid', 'beis_hamitbachayim');
      set.add(borrowed(beasts.lamb()));
      return stand('lamb', set);
    }
    case 'daily_menorah_dishun':
      // In Bayis Sheni the living Kohanim already carry the kuz and teni to Even HaMa'alos; omit the duplicate floor pair.
      if (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') return null;
      teniBasket(p, stock);
      p.within(0.42, 0, 0.08, () => ewer(p, stock.gold), 0.6, 0.92);
      return stand('lamps', p.finish('teni_vekuz', 'menorah'));
    case 'daily_morning_ketores_eivarim':
      // Tamid 3:6, 6:1: the Teni stays by Even HaMa'alos / is carried out by the Dishun Kohen, not left loose on the open floor behind the Kohen Gadol.
      return null;
    case 'daily_birkas_kohanim_shir': {
      if (early) libationTable(p, stock, tent);
      else libationBowls(p, stock);
      return stand('wine', p.finish('nisuch_hayayin', early ? 'service_vessels_93' : 'mizbeach_haolah'));
    }
    case 'daily_midday_korbanos': {
      // Shabbos 132b / Beitzah 19a: never render private Semichah, Yisrael, lamb, or weekday offerings on Shabbos/Yom Tov.
      if (isHolyDayNow()) return null;
      people((t) => atTheTables(p, stock, t, vessel, tent));
      const tables = stand('midday', p.finish('korbanos_hayachid', 'beis_hamitbachayim'));
      // The one Yisrael who has come in for his Semichah has a place of his own, so that a click on him or on his lamb says why he is here.
      const owner = another('midday', 'semichah_yisrael', 'semichah_yisrael', (t) => semichahOfTheOwner(t, era));
      const lamb = tagSource(borrowed(beasts.lamb()), 'semichah_yisrael');
      const [lambX, lambZ, turn] = SEMICHAH.lamb;
      lamb.position.set(amah(lambX), 0, amah(lambZ));
      lamb.rotation.y = turn;
      lamb.scale.setScalar(1.18);
      return together(tables, owner.add(lamb));
    }
    case 'daily_afternoon_tamid_menorah': {
      // In every era a Kohen of the model tends the lamps, and one of the living cast brings the Kuz of oil.
      return together(stand('ketores', ketoresOnTheFloor()), stand('lambLate', borrowed(beasts.lamb())));
    }
    case 'daily_evening_neilah': {
      // The Kohanim of the watch have their fire in Beis HaMoked, and none burns on the open pavement of the Azarah. Middos 1:8, Tamid 1:1.
      // The model of Bayis Sheni has that hearth. In the tents the fire of the watch is in the camp, outside the court.
      const fire = tent ? [another('hearth', 'medurah', 'avodah_guards', (_, q) => {
        vesselOf(q)(0, 0, 0, () => hearth(q, stock, 5, 0.9));
      })] : [];
      return together(...fire, another('logs', 'eivarim_shel_erev', 'avodah_mizbeach', (t, q) => eveningEmbers(q, stock, t, vesselOf(q))));
    }
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// The people in the courts
// ---------------------------------------------------------------------------

export type Assembly = 'standing' | 'bowing' | 'bowing_inside' | 'maamad' | 'blessing';

function assemblyAt(state: SequenceSceneState, stage: string): Assembly | null {
  if (!state.active || !stage) return null;
  if (state.sequenceId === 'yom_kippur') {
    if (stage === 'first_viduy' || stage === 'azazel') return 'bowing';
    // During the inner rites and outer Heichal brief prayer the people remain outside and Bein HaUlam VeLaMizbeach is clear.
    return stage === 'inner_ketores' || stage === 'short_prayer' || stage === 'hazaos_par' || stage === 'hazaos_sair' ? 'bowing_inside' : 'standing';
  }
  if (state.sequenceId !== 'tamid' || ['daily_night_watch', 'daily_terumas_hadeshen', 'daily_maarachah_kiyor'].includes(stage)) return null;
  return stage === 'daily_birkas_kohanim_shir' ? 'blessing' : 'maamad';
}

/** Local +Z faces the House. The garment, headwear and two sleeves take 30 + 12 + 8 triangles. `kohen`: with the Avnet round his waist. */
function worshiper(bowing: boolean, modern = false, kohen = false): THREE.BufferGeometry {
  const shape = new Sculpt();
  // A section through the garment. In prostration the legs extend behind the hips and the
  // shoulders slope down to the forehead and hands resting on the pavement.
  const robe = bowing && kohen ? [
    [-1.72, 0, 0.055], [-1.42, 0.29, 0.22], [-0.12, 0.4, 0.53], [0.18, 0.43, 0.51], [0.18, 0.445, 0.525], [0.38, 0.46, 0.51], [0.38, 0.445, 0.495], [0.74, 0.47, 0.46], [1.04, 0, 0.15],
  ] : bowing ? [
    [-1.72, 0, 0.055], [-1.42, 0.29, 0.22], [-0.12, 0.4, 0.53], [0.74, 0.47, 0.46], [1.04, 0, 0.15],
  ] : modern ? [
    [0.06, 0.38, 0.30], [1.65, 0.36, 0.27], [2.62, 0.45, 0.29], [2.96, 0.16, 0.15],
  ] : [
    [0, 0.5, 0.43], [1.87, 0.38, 0.3], [2.63, 0.48, 0.31], [2.96, 0.15, 0.14],
  ];
  shape.grid(robe.length - 1, 5, (i, j, o) => {
    const [along, width, depth] = robe[i]!;
    const angle = TAU * j / 5;
    o.x = width * Math.sin(angle);
    o.y = !bowing ? along : width === 0 ? depth : depth * (1 - Math.cos(angle)) / 1.81;
    o.z = bowing ? along : depth * Math.cos(angle);
    const shirtV = modern && !bowing && i >= 2 && j % 5 === 0;
    if (shirtV) {
      [o.r, o.g, o.b] = SHIRT_WHITE;
      o.u = 0;
    } else if (bowing && kohen && (i === 4 || i === 5)) {
      // The Avnet, of techeiles, argaman, tola'as shani and white linen (Shemos 39:29).
      [o.r, o.g, o.b] = AVNET[j % AVNET.length]!;
      o.u = 0;
    } else {
      o.r = o.g = o.b = (i === 0 ? 0.63 : i === 1 ? 0.78 : 1) * (j % 5 === 0 ? 0.82 : 1);
      o.u = 1; // amount of the wearer's dye
    }
    o.v = bowing ? o.y * 0.006 : o.y * 0.005;
  }, { closed: true });
  const headCover = modern ? HAT_DARK : LINEN;
  shape.grid(2, 4, (i, j, o) => {
    const r = i === 2 ? 0 : i ? (modern ? 0.26 : 0.22) : 0.19;
    const front = Math.cos(j * WEST);
    const face = front > 0.9 && i < 2;
    o.x = r * Math.sin(j * WEST);
    o.y = bowing ? 0.22 - front * r : [2.89, 3.27, modern ? 3.54 : 3.5][i]!;
    o.z = bowing ? [0.86, 1.22, 1.41][i]! : 0.03 + front * r;
    [o.r, o.g, o.b] = face ? tone(SKIN, i ? 1 : 0.52) : tone(headCover, i ? 1.15 : 0.84);
    o.u = 0;
    o.v = bowing ? 0 : o.y * 0.005;
  }, { closed: true });
  for (const s of signs) shape.grid(1, 2, (i, j, o) => {
    const fold = j === 1 ? 0.12 : 0;
    o.x = s * (bowing ? (i ? 0.29 : 0.4) + (j - 1) * 0.1 : i ? 0.08 : 0.41);
    o.y = bowing ? (i ? 0 : 0.18) + fold : (i ? 2.08 : 1.9) + (j - 1) * 0.13;
    o.z = bowing ? (i ? 1.73 : 0.62) : (i ? 0.31 : 0.1) + fold;
    [o.r, o.g, o.b] = i ? SKIN : [0.94, 0.92, 0.87];
    o.u = 1 - i;
    o.v = bowing ? 0 : o.y * 0.005;
  }, { outward: bowing ? v3(0, 1, 0) : v3(0, 0, 1) });
  return shape.build().scale(AMAH, AMAH, AMAH);
}

/** The dye is for the garments alone. Each breath has its own phase, with no per-frame CPU work. */
function congregationMaterial({ uTime }: Clock): THREE.MeshStandardMaterial {
  const cloth = new THREE.MeshStandardMaterial({ name: 'congregation linen', vertexColors: true, roughness: 0.92 });
  cloth.defines = { TB_NO_POINT_LIGHTS: '' };
  cloth.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <color_vertex>', `#include <color_vertex>
        vColor.rgb = color * mix(vec3(1.0), instanceColor, uv.x);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float phase = dot(instanceMatrix[3].xz, vec2(2.17, 3.51));
        transformed.z += uv.y * sin(0.93 * uTime + phase);`);
  };
  cloth.customProgramCacheKey = () => 'avodah-congregation';
  cloth.userData.tsl = { uTime };
  return cloth;
}

// Festive whites and warm unbleached linen on Yom Kippur (Tur, Orach Chaim 610), with varied natural ivory/cream spread.
const WHITES = [0xfffdf8, 0xf6efde, 0xeae1cd, 0xfff5da, 0xe4d9c4, 0xfcf9f0, 0xefe6d2, 0xfbf4e4].map((c) => new THREE.Color(c));
// Modern Klal Yisrael weekday/Yom Tov congregation palette: black/charcoal/navy/slate suits, golden Yerushalmi kaftans & crisp white/sky-blue Dati Leumi shirts.
const WEEKDAY_MODERN = [0x16171d, 0x1c263d, 0x262f3d, 0xf2f0e8, 0xc89a40, 0x14151a, 0xd8e6f4, 0x383e49, 0x1e2230, 0xd6ae58].map((c) => new THREE.Color(c));
// Second Temple Judean palette: unbleached linen, warm ivory, muted indigo/slate, deep wine/argaman, olive, sandstone.
const WEEKDAY_SHENI = [0xe4dcc8, 0x4d627d, 0x6e3645, 0x6d7754, 0xd9ceb5, 0xc4a87e, 0x7a4854, 0x536e7a, 0xdfd2b4].map((c) => new THREE.Color(c));
// Biblical wool/linen earth palette: natural fleece cream, ochre, terracotta, cedar brown, desert sage, techeiles indigo.
const WEEKDAY_BIBLICAL = [0xa8553a, 0xc29346, 0x3c5f8a, 0x75825b, 0xe2d5ba, 0x7b563c, 0x945238, 0x664935, 0xd2be94].map((c) => new THREE.Color(c));
/** The four white garments of a Kohen, with no dye. */
const KOHANIM_WHITES = [0xffffff, 0xfdfbf5].map((c) => new THREE.Color(c));
const weekdayDyesForEra = (era: TempleEraId): readonly THREE.Color[] =>
  era === 'bayis_shlishi' ? WEEKDAY_MODERN : era === 'bayis_sheni' || era === 'bayis_sheni_ezra' ? WEEKDAY_SHENI : WEEKDAY_BIBLICAL;

export type PrayerPlot = readonly [west: number, east: number, north: number, south: number];
export interface PrayerCourt {
  source: string;
  floor: number;
  /** Standing, bowing, and the much smaller Ma'amad. The number on the Mount stays the same as the rows spread out. */
  numbers: readonly [standing: number, bowing: number, daily: number];
  plots: readonly PrayerPlot[];
  /** The Kohanim also bow at the confession (Yoma 6:2). Only they occupy this strip near the Ulam, in linen, with a mesh of their own. */
  kohanim?: PrayerPlot;
}

/** Clear strips of pavement in templeEras and templeArchitecture, inset for the whole figure.
 * Each pair leaves the gate approach open. Only the inner strips receive the daily worshipers.
 * The people stay in Ezras Yisrael. A Yisrael enters Ezras Kohanim only for his own offering (Rambam, Beis HaBechirah 7:19). */
export function prayerCourts(era: TempleEraId): PrayerCourt[] {
  const sides = (x0: number, x1: number, near: number, far: number): PrayerPlot[] => [[x0, x1, near, far], [x0, x1, -far, -near]];
  switch (era) {
    case 'mishkan':
    case 'givon':
    case 'shiloh': {
      // Inside the cords of the hangings. On Yom Kippur the rows extend along the sides of the altar.
      const edge = era === 'shiloh' ? 23.2 : 20.8;
      return [{ source: 'azarah', floor: era === 'shiloh' ? 0.05 : 0.04, numbers: [128, 128, 44],
        plots: [...sides(-53.8, -44, 6, edge), [-92.5, -54, 6.5, edge], [-92.5, -54, -20.8, -9]] }];
    }
    case 'bayis_rishon':
      // Beyond the ends of the choir platform, then the great court between the two eastern walls. Ezras Yisrael begins at x=14.
      return [
        { source: 'azarah', floor: 0.06, numbers: [256, 68, 160], plots: sides(14.5, 22.9, 23, 52.5), kohanim: [-51, -42, -22, -4] },
        { source: 'har_habayis', floor: 0.03, numbers: [1064, 1252, 0], plots: sides(33, 81, 11, 96) },
      ];
    case 'bayis_sheni_ezra':
    case 'bayis_sheni': {
      const { levels } = ERA_LAYOUT[era];
      const ezra = era === 'bayis_sheni_ezra';
      return [
        // The Kohanim bow north of the flight of the Ulam (|z| ≤ 12). The Duchan ends at x=14. In the later House the rooms beside Nikanor reach |z|=25, and corner Azarah chambers reach |z|=55.5.
        { source: 'azarah', floor: levels.yisrael + 0.04, numbers: ezra ? [400, 160, 172] : [320, 120, 208],
          plots: sides(15.5, 23.35, ezra ? 10 : 26.8, ezra ? 62.5 : 54.8), kohanim: [-37, -31.8, -28, -13.4] },
        // Clear of the fifteen steps, the four 40-amah chambers and the gallery columns.
        { source: 'sheni_ezras_nashim', floor: levels.nashim + 0.04, numbers: ezra ? [900, 1140, 0] : [1240, 1120, 0],
          plots: ezra ? sides(40, 149, 6.5, 55) : [...sides(43, 151, 5, 25), ...sides(70, 121, 26, 55)] },
        { source: 'har_habayis', floor: ezra ? 0.05 : 0, numbers: ezra ? [140, 140, 0] : [440, 760, 0],
          plots: sides(182, ezra ? 190 : 217, 12, 81) },
      ];
    }
    case 'bayis_shlishi':
      // East of the Duchan and beyond its northern end, all in Ezras Yisrael, which begins at x=39. No row stands before the southern
      // chamber of the Kohanim (x 30 to 48, z 41 to 50), whose door faces north. Leave the inner gate and the optional Chel free.
      return [
        { source: 'azarah', floor: ERA_LAYOUT.bayis_shlishi.azarahLevel, numbers: [160, 50, 104],
          plots: [...sides(42, 46.8, 9, 18.4), [39.5, 47, -45, -22]],
          // North of the twelve Ulam steps and their cheek walls (x = -31 to -50, |z| ≤ 14.3), which the Kohanim bow beside.
          kohanim: [-37, -34, -24, -15] },
        { source: 'har_habayis', floor: 0, numbers: [2040, 2150, 0], plots: [...sides(58, 101, 16, 88), ...sides(125, 185, 9, 87)] },
      ];
  }
}

export interface PrayerRows { matrices: Float32Array; colors: Float32Array; count: number; bounds: THREE.Box3 }

/** As many Kohanim as the strip beside the Ulam may hold when they bow at the confession. */
const KOHANIM_AT_PRAYER = 24;

/** Avos 5:5. One place per cell, with a little freedom within it. The key is unique over the
 * 500-amah Mount. Mark the camera and service clearances once, then visit each cell at most once. */
export function prayerRows(era: TempleEraId, court: PrayerCourt, pose: Assembly, group: 'people' | 'kohanim' = 'people'): PrayerRows {
  const bowing = pose === 'bowing' || pose === 'bowing_inside';
  const daily = pose === 'maamad' || pose === 'blessing';
  const pitch = daily ? 1.56 : bowing ? 2.3 : 1.28;
  const priests = group === 'kohanim';
  const limit = priests ? KOHANIM_AT_PRAYER : court.numbers[daily ? 2 : bowing ? 1 : 0];
  const matrices = new Float32Array(limit * 16);
  const colors = new Float32Array(limit * 3);
  const occupied = new Set<number>();
  const key = (i: number, j: number) => i * 1024 + j;
  const reserve = (x: number, z: number, dx: number, dz: number): void => {
    for (let i = Math.ceil((x - dx) / pitch); i * pitch <= x + dx; i++) {
      for (let j = Math.ceil((z - dz) / pitch); j * pitch <= z + dz; j++) occupied.add(key(i, j));
    }
  };
  for (const id of ['yom_kippur', 'tamid', 'korbanos'] as const) {
    for (const { cameraAmos: { pos: [x, , z] } } of getSequenceForEra(id, era).stages) {
      // 3½ amos plus the reach of the figure and the stagger of the row, even below a high camera.
      reserve(x, z, bowing ? 5.5 : 4.4, bowing ? 4.8 : 4.5);
    }
  }
  const [lx, kohanimFloor, lz] = getEraRitePlaceAmos('lots', era).pos;
  reserve(lx + 0.5, lz, 4.5, 5.3);
  const tent = era === 'mishkan' || era === 'shiloh' || era === 'givon';
  if (tent) {
    reserve(-59, 8, 4, 6); // ramp
    reserve(-86, -11, 6.5, 6); // linen screen
    reserve(-45, -14, 1.8, 1.8); // watchman
    if (era === 'shiloh') for (const x of [-92, -80, -68]) reserve(x, -20, 4.4, 3.5); // tables and benches
  }
  if (era === 'bayis_shlishi') reserve(-24, -10, 3.1, 1.8); // Magrefah
  if (era === 'bayis_rishon') {
    // The bronze platform of Shlomo with its steps, and the posts of the shade beside it. Divrei HaYamim II 6:13.
    const { dais, shade } = ERA_LAYOUT.bayis_rishon;
    reserve(dais.x + 1.5, dais.z, dais.half + 2.2, dais.half + 0.8);
    for (const dx of [-6, 0, 6]) for (const dz of [-3, 3]) reserve(shade.x + dx, shade.z + dz, 1, 1);
  }

  const [bx, , bz] = getEraRitePlaceAmos('blessing', era).pos;
  const random = seededRandom(610 + limit);
  const dyes = priests ? KOHANIM_WHITES : daily ? weekdayDyesForEra(era) : WHITES;
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  let count = 0;
  // The Kohanim bow only at the confession, so in every other pose their strip is empty.
  const plots = priests ? (pose === 'bowing' && court.kohanim ? [court.kohanim] : [])
    : daily && tent ? court.plots.slice(0, 2) : court.plots;
  const bounds = new THREE.Box3();
  const at = new THREE.Vector3();
  // Grow the rows together from the west and from either side of the central aisle.
  const depth = Math.max(...plots.map(([a, b]) => Math.ceil((b - a) / pitch)));
  for (let row = 0; row <= depth && count < limit; row++) {
    for (const plot of plots) {
      const [west, east, north, south] = plot;
      const i = Math.ceil(west / pitch) + row;
      if (i * pitch > east) continue;
      const side = north < 0 ? -1 : 1;
      const first = Math.ceil((side < 0 ? -south : north) / pitch);
      const last = Math.floor((side < 0 ? -north : south) / pitch);
      for (let k = first; k <= last && count < limit; k++) {
        const j = side * k;
        const cell = key(i, j);
        if (occupied.has(cell)) continue;
        occupied.add(cell);
        const x = i * pitch + (random() - 0.5) * (bowing ? 0.04 : daily ? 0.26 : 0.12);
        // The outstretched hands fit between the feet in the row ahead, half a place to the side.
        const stagger = bowing ? pitch / 4 : 0.13;
        const z = j * pitch + (i & 1 ? stagger : -stagger) + (random() - 0.5) * (bowing ? 0.03 : daily ? 0.25 : 0.12);
        // For the blessing the same people turn in place toward the row on the Ulam steps.
        const facing = WEST + (random() - 0.5) * 0.24;
        const turn = pose === 'blessing' ? towards(x, z, bx, bz) : bowing ? WEST : facing;
        const height = 0.95 + random() * 0.09;
        const girth = 0.94 + random() * 0.11;
        scale.set(girth, height, girth);
        at.set(x, priests ? kohanimFloor : court.floor, z).multiplyScalar(AMAH);
        bounds.expandByPoint(at);
        matrix.makeRotationY(turn).scale(scale).setPosition(at);
        matrix.toArray(matrices, count * 16);
        dyes[Math.floor(random() * dyes.length)].toArray(colors, count * 3);
        count++;
      }
    }
  }
  bounds.min.add(v3(...meters([bowing ? -1.9 : -0.8, 0, -0.8])));
  bounds.max.add(v3(...meters([bowing ? 1.9 : 0.8, bowing ? 0.6 : 3.7, 0.8])));
  return { matrices, colors, count, bounds };
}

/** One mesh per court, even after seeking through both sequences. Keep the GPU attributes in place
 * and copy the cached rows only on a change of posture. The two shapes share one material. */
function congregationOf(era: TempleEraId, root: THREE.Object3D, clock: Clock) {
  const batches: { court: PrayerCourt; group: 'people' | 'kohanim'; mesh?: THREE.InstancedMesh; layouts: Partial<Record<Assembly, PrayerRows>> }[] = [];
  let standing: THREE.BufferGeometry | undefined;
  let bowing: THREE.BufferGeometry | undefined;
  let kohanimBowing: THREE.BufferGeometry | undefined;
  let cloth: THREE.MeshStandardMaterial | undefined;
  let shown: Assembly | null = null;
  return {
    show(pose: Assembly | null): void {
      if (shown === pose) return;
      shown = pose;
      for (const { mesh } of batches) if (mesh) mesh.visible = false;
      if (!pose) return;
      if (!batches.length) for (const court of prayerCourts(era)) {
        batches.push({ court, group: 'people', layouts: {} });
        // The Kohanim wear linen in every era, so they never share the coats and hats of the congregation of the Third House.
        if (court.kohanim) batches.push({ court, group: 'kohanim', layouts: {} });
      }
      const modern = era === 'bayis_shlishi';
      const people = pose === 'bowing' || pose === 'bowing_inside' ? (bowing ??= worshiper(true, modern)) : (standing ??= worshiper(false, modern));
      for (const batch of batches) {
        const { court, group, layouts } = batch;
        const priests = group === 'kohanim';
        if (priests && pose !== 'bowing') continue;
        if (!court.numbers[2] && (pose === 'maamad' || pose === 'blessing')) continue;
        const shape = priests ? (kohanimBowing ??= worshiper(true, false, true)) : people;
        const layout = pose === 'bowing_inside' ? 'bowing' : pose;
        const rows = layouts[layout] ??= prayerRows(era, court, layout, group);
        let mesh = batch.mesh;
        if (!mesh) {
          const capacity = priests ? KOHANIM_AT_PRAYER : Math.max(...court.numbers);
          mesh = tagSource(new THREE.InstancedMesh(shape, cloth ??= congregationMaterial(clock), capacity), priests ? 'kohen_hedyot' : court.source);
          mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
          mesh.castShadow = false;
          mesh.receiveShadow = true;
          // The portal tests and the source picker both use this box, even when a different pose is first seen.
          mesh.userData.worldBounds = mesh.boundingBox = new THREE.Box3();
          mesh.boundingSphere = new THREE.Sphere();
          batch.mesh = mesh;
        }
        mesh.name = `congregation: ${pose} · ${priests ? 'kohanim' : court.source}`;
        mesh.geometry = shape;
        mesh.count = rows.count;
        mesh.boundingBox!.copy(rows.bounds).getBoundingSphere(mesh.boundingSphere!);
        mesh.instanceMatrix.array.set(rows.matrices);
        mesh.instanceColor!.array.set(rows.colors);
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
        mesh.visible = true;
        if (!mesh.parent) root.add(mesh);
      }
    },
    free(): void {
      for (const { mesh } of batches) {
        if (!mesh) continue;
        mesh.removeFromParent();
        mesh.dispose();
      }
      batches.length = 0;
      standing?.dispose();
      bowing?.dispose();
      kohanimBowing?.dispose();
      cloth?.dispose();
      standing = bowing = kohanimBowing = cloth = undefined;
      shown = null;
    },
  };
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

type EarlierEra = Exclude<TempleEraId, 'bayis_shlishi'>;

/** What differs in the earlier eras. The priest's places come from `getEraKohenGadolSpotAmos`. */
const SITES: Readonly<Record<EarlierEra, { room: HolyRoom; thread: ThreadPlace | null }>> = {
  mishkan: { room: { low: [-129, 0.04, -5], high: [-119, 10.3, 5] }, thread: null },
  givon: { room: { low: [-129, 0.04, -5], high: [-119, 10.3, 5] }, thread: null },
  // The ceiling of cloth sags to 9½ amos between walls of stone.
  shiloh: { room: { low: [-129, 0.04, -5], high: [-119, 9.6, 5] }, thread: null },
  bayis_rishon: { room: { low: [-133.8, 0.08, -9.8], high: [-114.5, 20, 9.8] }, thread: null },
  bayis_sheni_ezra: { room: { low: [-133.8, 22.08, -9.8], high: [-114, 42, 9.8] }, thread: null },
  // The doorway of this Ulam is 20 wide and 40 high, and its floor is at 22. Middos 3:7. Keep strip & swallowtails inside ±10 jamb columns.
  bayis_sheni: { room: { low: [-133.8, 22.08, -9.8], high: [-114, 42, 9.8] }, thread: { jamb: 9.45, front: -50.32, hook: 34.6 } },
};
/** In both phases of Bayis Sheni there was no Aron, so the pan stood on the bare stone. Yoma 5:2. */
const WITHOUT_ARON: readonly EarlierEra[] = ['bayis_sheni_ezra', 'bayis_sheni'];
/** Before Ben Gamla made the lots of gold, they were of boxwood. Yoma 3:9. */
const LOTS_OF_WOOD: readonly EarlierEra[] = ['mishkan', 'shiloh', 'givon', 'bayis_rishon', 'bayis_sheni_ezra'];

/** Is in the shadow map and nowhere else. The Third model does this through `engine/visibility.ts`. */
const CASTER = new THREE.MeshBasicMaterial({ name: 'sequence-figure-shadow', colorWrite: false, depthWrite: false, side: THREE.DoubleSide });

/** One of the six eras, with everything that a stage can show there. Yom Kippur beasts & props build lazily on first demand. */
interface Scene {
  figureFor: (state: SequenceSceneState) => BuiltKohanim | null;
  bull: THREE.Object3D | null;
  goats: THREE.Object3D | null;
  kalpi: THREE.Object3D | null;
  cloud: ReturnType<typeof buildHolyCloud> | null;
  thread: ReturnType<typeof buildCrimsonThread> | null;
  ensureBull: () => THREE.Object3D;
  ensureGoats: () => THREE.Object3D;
  ensureKalpi: () => THREE.Object3D;
  ensureCloud: () => ReturnType<typeof buildHolyCloud>;
  ensureThread: () => ReturnType<typeof buildCrimsonThread> | null;
  /** Vessels and offerings of a stage. Built when the stage is first shown. */
  ritesFor: (state: SequenceSceneState) => THREE.Object3D | null;
  /** The Kohanim who do the service of a stage of the day. Built when the stage is first shown. */
  castFor: (state: SequenceSceneState) => LivingCast | null;
  congregation: ReturnType<typeof congregationOf>;
  /** Take out what this era alone needs and give its buffers back. It is built again when the era comes back. */
  free: () => void;
}

/** The men of an earlier model who make way for the cast of a stage: those on the ramp, the Ketores Kohen Gadol, blessing stations, and one among the men with the bowls. Before the Heichal doors open and after lockup (Middos 1:1–2; Tamid 1:1–4, 3:6), the Sanctuary is empty. */
const MAKE_WAY: Partial<Record<string, readonly string[]>> = {
  daily_night_watch: ['lights', 'bread', 'gadol', 'kohen_gadol_', 'blessing--1', 'blessing-1', 'wash-east', 'wash-south', 'ramp-', 'north-', 'wood', 'embers', 'service-', 'court-', 'vessels-', 'silver-', 'music-', 'givon-'],
  daily_terumas_hadeshen: ['lights', 'bread', 'gadol', 'kohen_gadol_', 'ramp-'],
  daily_maarachah_kiyor: ['lights', 'bread', 'gadol', 'kohen_gadol_', 'ramp-'],
  daily_menorah_dishun: ['gadol', 'kohen_gadol_'],
  daily_morning_ketores_eivarim: ['gadol', 'kohen_gadol_', 'ramp-'],
  daily_birkas_kohanim_shir: ['blessing--1', 'blessing-1'],
  daily_afternoon_tamid_menorah: ['ramp-'],
  daily_evening_neilah: ['lights', 'bread', 'gadol', 'kohen_gadol_', 'ramp-'],
  daily_midday_korbanos: ['north-1'],
  oath_of_kohen_gadol: ['blessing--1', 'blessing-1', 'wash-east', 'wash-south'],
  first_viduy: ['blessing--1', 'blessing-1'],
  azazel: ['blessing--1', 'blessing-1', 'wash-east', 'wash-south'],
  korban_chatas_karnos: ['ramp-', 'wood', 'embers', 'watch-fire'],
  korban_chatas_pnimis: ['gadol', 'kohen_gadol_'],
  korban_olah_semichah: ['service-'],
  korban_asham: ['service-'],
  korban_hefsheit_tables: ['service-', 'vessels-', 'ramp-', 'wood'],
  korban_shelamim_todah: ['silver-', 'music-', 'court-', 'service-', 'embers'],
} satisfies Partial<Record<DailyAvodahSlotId | KorbanStageKind | 'oath_of_kohen_gadol' | 'azazel' | 'first_viduy', readonly string[]>>;
/** The ramp of the Third House is wide enough for its own men and the cast except at Terumas HaDeshen (Tamid 1:4); locked-Heichal stages hide lights, bread, and gadol (Middos 1:1–2; Tamid 1:1–4, 3:6); Dishun hides Bigdei Zahav Gadol (Tamid 3:6, 3:9); Ketores and Birkas Kohanim always supersede their static stations; Korbanos stages clear conflicting static Kohanim. */
const MAKE_WAY_THIRD: Partial<Record<string, readonly string[]>> = {
  daily_night_watch: ['lights', 'bread', 'gadol', 'blessing--1', 'blessing-1', 'wash-east', 'wash-south', 'ramp-', 'north-', 'wood', 'embers', 'service-', 'court-', 'vessels-', 'silver-', 'music-'],
  daily_terumas_hadeshen: ['lights', 'bread', 'gadol', 'ramp-'],
  daily_maarachah_kiyor: ['lights', 'bread', 'gadol'],
  daily_menorah_dishun: ['gadol'],
  daily_morning_ketores_eivarim: ['gadol'],
  daily_birkas_kohanim_shir: ['blessing--1', 'blessing-1'],
  daily_evening_neilah: ['lights', 'bread', 'gadol'],
  oath_of_kohen_gadol: ['blessing--1', 'blessing-1', 'wash-east', 'wash-south'],
  korban_chatas_karnos: ['ramp-', 'wood', 'embers', 'watch-fire'],
  korban_chatas_pnimis: ['gadol'],
  korban_olah_semichah: ['service-'],
  korban_asham: ['service-'],
  korban_hefsheit_tables: ['service-', 'vessels-', 'ramp-', 'wood'],
  korban_shelamim_todah: ['silver-', 'music-', 'court-', 'service-', 'embers'],
} satisfies Partial<Record<DailyAvodahSlotId | KorbanStageKind | 'oath_of_kohen_gadol', readonly string[]>>;

/**
 * Who makes way for a stage of a single Korban. Those stages have names of their own, so they take the list of the kind of rite that they
 * show, and the men of the eastern court make way when the scene is there.
 */
function korbanClearing(state: SequenceSceneState, stage: string, third: boolean): readonly string[] {
  const kind = state.korbanStage;
  if (!kind || kind === stage) return [];
  const map = third ? MAKE_WAY_THIRD : MAKE_WAY;
  return [...(map[kind] ?? []), ...(KORBAN_STAGE_PLACE[stage]?.startsWith('east_') ? map.korban_shelamim_todah ?? [] : [])];
}

/** The names of the models in ./templeEras.ts. */
const MODELS: Readonly<Record<EarlierEra, string>> = {
  mishkan: 'Mishkan', shiloh: 'Mishkan Shiloh', bayis_rishon: 'Bayis Rishon', bayis_sheni_ezra: 'Bayis Sheni before Herod', bayis_sheni: 'Bayis Sheni',
  givon: 'Bamah Gedolah · Givon',
};

/** A man of an earlier era, as far as the shadow of the crowd knows him. See `Man` in ./templeEras.ts. */
interface InTheCrowd { readonly isLOD?: boolean; readonly own?: boolean; readonly place?: number; readonly crowd?: { release(place: number, own: boolean): void } }

/**
 * Give back the buffers of every shape below `root`. A beast or a box that another era also shows is sent to the GPU
 * again when it is next drawn. The materials belong to the library, so they stay.
 */
function freeShapes(root: THREE.Object3D): void {
  const walk = (o: THREE.Object3D, sharedGeo: boolean): void => {
    const isShared = sharedGeo || Boolean(o.userData.__sharedKohanim);
    if (!isShared) (o as THREE.Mesh).geometry?.dispose();
    (o as THREE.SkinnedMesh).skeleton?.dispose();
    for (const child of o.children) walk(child, isShared);
  };
  walk(root, false);
}

const stageOf = ({ sequenceId, stageIndex }: SequenceSceneState, era: TempleEraId): string =>
  (sequenceId ? getSequenceForEra(sequenceId, era).stages[stageIndex]?.id ?? '' : '');

/** Where he stands when a stage has its vessels elsewhere than at the usual spot, in amos, with a pose of its own. */
function stationFor(stage: string, spot: KohenGadolPoseSpot, era: TempleEraId): { pos: Vec3; yaw: number; pose: Pose } | null {
  if (stage === 'oath_of_kohen_gadol') {
    const at = oathPlace(era);
    return { pos: at.pos, yaw: at.yaw, pose: 'hands_lowered' };
  }
  if (stage === 'white_linen') {
    // Newly dressed, before the sheet of linen.
    const { pos: [x, y, z], yaw } = getEraRitePlaceAmos('immersion', era);
    const [a, c] = [0.75, 1.9];
    return { pos: [x + a * Math.cos(yaw) + c * Math.sin(yaw), y, z - a * Math.sin(yaw) + c * Math.cos(yaw)], yaw, pose: 'prayer' };
  }
  if (stage === 'short_prayer') {
    // Brief prayer in the outer Heichal, just east of the Paroches facing west (Yoma 5:1, 53b).
    const { pos: [x, y, z], yaw } = getEraKohenGadolSpotAmos('paroches_sprinkle', era);
    const px = (era === 'bayis_sheni' || era === 'bayis_sheni_ezra') ? -108 : x;
    return { pos: [px, y, z], yaw, pose: 'prayer' };
  }
  if (stage === 'azazel') {
    // He leans both hands on the head of the live goat and confesses (Yoma 6:2). He stands at its side, level with its head, and faces
    // it, as he does at the bull (`SPOTS.azarah_bull`): not on the steps of the Ulam, up to 17 amos from it and 6 amos higher.
    const { pos: [x, y, z] } = getEraRitePlaceAmos('goat', era);
    return { pos: [x + HE_GOAT.poll[2] / AMAH, y, z + 1.25], yaw: Math.PI, pose: 'viduy' };
  }
  const stone = (WITHOUT_ARON as readonly TempleEraId[]).includes(era);
  if (spot !== 'kodesh_hakodashim') return null;
  const { pos: [x, y, z], yaw } = getEraKohenGadolSpotAmos(spot, era);
  // The Machtah lies in the Devir through all four entries, 0.55 to 0.95 amah west of his spot, with its handle toward the south-east
  // (`machtah`). With the Aron he steps 0.95 amah east of it, so that the handle does not run under his feet or his hem.
  // On the stone the handle points north and the Kaf lies on its west, so he keeps his place.
  const clear: Vec3 = [x + (stone ? 0 : 0.95), y, z];
  // The pan is down. He keeps his hands at his sash here. The short prayer comes outside the Devir (Yoma 5:1).
  if (stage === 'inner_ketores' || stage === 'retrieve_vessels') return { pos: clear, yaw, pose: 'hands_lowered' };
  if (stage === 'hazaos_par' || stage === 'hazaos_sair') return { pos: clear, yaw, pose: 'sprinkling' };
  return null;
}

/**
 * Named groups: `kohen_gadol_<garments>_<place>`, `par_kohen_gadol`, `seirei_yom_hakippurim`,
 * `kalpi_lottery`, `lashon_shel_zehoris` and `holy_of_holies_incense`. The Kohen Gadol of the Heichal
 * stays in `refs.kohanim`; only his body is hidden while he serves elsewhere. The lamp light on him stays, or goes with him indoors.
 * In the earlier eras the rig shows the Kohen Gadol at every stage, also in the Heichal.
 */
export function buildAvodahSequences(
  materials: MaterialLibrary,
  skinMaps: PhotorealisticSkinMaps,
  refs: { kohanim: THREE.Group },
): AvodahSequenceController {
  const group = new THREE.Group();
  group.name = 'Avodah sequences';
  const eraGroup = new THREE.Group();
  eraGroup.name = 'Avodah sequences of the earlier eras';
  const main = refs.kohanim.children.find((o) => o.name === 'gadol');
  const body = main?.children.find((o) => o.name === 'body');
  if (!main || !body) throw new Error('The Kohen Gadol is missing from the Kohanim');
  // The fill light on his face goes with him inside the House. Outdoors he has the sun.
  const glow = main.children.find((o) => (o as THREE.PointLight).isPointLight);
  const glowHome = glow?.position.clone();
  const indoors: readonly KohenGadolPoseSpot[] = ['kodesh_hakodashim', 'paroches_sprinkle'];

  let quality: QualityPreset = 'medium';
  /**
   * A sculpt comes and goes long after the engine has listed the meshes of a part of this scene. So have that part listed again, once for
   * all animals that change at the same moment. This also draws the shadow map again: the shadow of the animal before must not stay.
   */
  const changedParts = new Set<THREE.Object3D>();
  const listAgain = (): void => {
    for (const part of changedParts) {
      if (!part.parent) continue;
      // `refreshStaticRoot` takes all below it for still from now on. What moved before goes on moving.
      const moving: THREE.Object3D[] = [];
      part.traverse((o) => { if (o.matrixAutoUpdate) moving.push(o); });
      refreshStaticRoot(part);
      for (const o of moving) o.matrixAutoUpdate = true;
    }
    changedParts.clear();
  };
  const onAnimalSwap = (root: THREE.Object3D): void => {
    let part = root;
    while (part.parent && part.parent !== group && part.parent !== eraGroup) part = part.parent;
    if (!part.parent) return;
    if (!changedParts.size) queueMicrotask(listAgain);
    changedParts.add(part);
  };
  const animalMgr = createSculptedAnimalManager({ onSwap: (root) => { onAnimalSwap(root); for (const one of leaning) one.isNew = true; } });
  const humanMgr = createSculptedHeroHumanManager({ tintCloth: applySafeClothTint, onSwap: onAnimalSwap });
  /** Those who lean on the head of a beast (Vayikra 1:4; Menachos 93a). */
  const leaning: Leaning[] = [];
  const korbanHumanUnregs: Array<() => void> = [];
  /** Offer the people of a scene to the sculpts. */
  const registerPeopleIn = (root: THREE.Object3D, bucket: Array<() => void>): void => {
    root.traverse((man) => {
      const person = man.userData.scenePerson as ScenePerson | undefined;
      if (!person || !(man instanceof THREE.Group)) return;
      const { asset, cloth, mantle, sash, scarf, pose } = person;
      // They look at their hands, or before their feet when they bow over them.
      const look = pose.right.clone().add(pose.left).multiplyScalar(0.5);
      look.z = Math.max(look.z, 1);
      bucket.push(humanMgr.register({ root: man, asset, scale: 1 / AMAH, pose, look, calm: 0.5, keepVisible: () => false, ...(cloth === undefined ? {} : { cloth }), ...(mantle === undefined ? {} : { mantle }), ...(sash === undefined ? {} : { sash }), ...(scarf === undefined ? {} : { scarf }) }));
    });
  };
  /** The dyes of the owners of the Korbanos: tunic and mantle. One goes in the colours of the simple man, the next in others. */
  const OWNER_DYES = [[0xc9ae7c, 0x7a5a40], [0xd8cbb0, 0x6e4a4a], [0xcbbd9c, 0x56657a]] as const;
  /** The same from the Mishkan to the First House: tunic, sash and head cloth. */
  const OWNER_DYES_OF_OLD = [[0x7a5a40, 0x3f5674, 0xc9ae7c], [0x945238, 0xc4a367, 0xe2d5ba], [0x56657a, 0x8a5b34, 0xd2be94]] as const;
  let owners = 0;
  const masterAnimalUnregs: Array<() => void> = [];
  const korbanAnimalUnregs: Array<() => void> = [];
  const registerAnimalsIn = (root: THREE.Object3D, bucket: Array<() => void>): void => {
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Group)) return;
      const asset = animalAssetForName(obj.name);
      // The wool of the simple goat for Hashem lies on its own lower neck. The sculpts wear a skein that fits them (Yoma 4:2).
      const crimson = CRIMSON_AT[obj.name];
      if (asset) bucket.push(animalMgr.register({ root: obj, asset, calm: calmFor(obj.name), crimson: crimson && { at: crimson, material: wool } }));
    });
  };
  let eastKevesh = false;
  let evenHashtiyah: ShittahOptions['evenHashtiyah'] = 'center';
  const devirDx = (era: TempleEraId): number => evenHashtiyahDxFor(era, evenHashtiyah);
  const placeCloudForShift = (cloud: ReturnType<typeof buildHolyCloud>, era: TempleEraId): void => {
    cloud.shift(amah(devirDx(era)));
    for (const part of cloud.group.children) part.updateMatrix();
    cloud.group.updateMatrix();
    cloud.group.updateMatrixWorld(true);
  };
  const placeDevirPanForShift = (rite: THREE.Object3D | null, era: TempleEraId): void => {
    if (!rite) return;
    const dx = devirDx(era);
    rite.traverse((o) => {
      if (!o.userData.isDevirPan) return;
      if (o.userData.homePanX === undefined) o.userData.homePanX = o.position.x;
      o.position.x = (o.userData.homePanX as number) + amah(dx);
      o.updateMatrix();
      o.updateMatrixWorld(true);
    });
  };
  const placeDevirFigureForShift = (fig: THREE.Object3D, era: TempleEraId): void => {
    const dx = devirDx(era);
    if (fig.userData.homeDevirX === undefined) fig.userData.homeDevirX = fig.position.x;
    fig.position.x = (fig.userData.homeDevirX as number) + amah(dx);
    fig.updateMatrix();
    fig.updateMatrixWorld(true);
    updateFigureBounds(fig);
  };

  const clothBumpFor = (q: QualityPreset): THREE.Texture | null => {
    if (q !== 'high' && q !== 'ultra') return null;
    const lib = materials as ({ linen?: THREE.MeshStandardMaterial } & Partial<MaterialLibrary>) | undefined;
    return lib?.linen?.bumpMap ?? lib?.tashbetzLinen?.map ?? null;
  };

  const applyQualityToSubtree = (root: THREE.Object3D): void => {
    const lodScale = AVODAH_LOD_SCALE[quality];
    const rich = quality === 'high' || quality === 'ultra';
    const clothBump = clothBumpFor(quality);
    const bumpScale = quality === 'ultra' ? 0.012 : 0.008;

    root.traverse((obj) => {
      if ((obj as THREE.LOD).isLOD) {
        const lod = obj as THREE.LOD;
        let base = lod.userData.baseLodDistances as number[] | undefined;
        if (!base || base.length !== lod.levels.length) {
          base = lod.levels.map((lvl) => lvl.distance);
          lod.userData.baseLodDistances = base;
        }
        for (let i = 0; i < lod.levels.length; i++) {
          lod.levels[i]!.distance = base[i]! * lodScale;
        }
      }
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      if (mesh.userData.shadowOnly) return;
      if (AVODAH_SKIP_SHADOW.test(mesh.name)) return;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (!mat || mat.transparent || (mat as THREE.ShaderMaterial).isShaderMaterial) return;
      if (mesh.userData.baseCastShadow === undefined) {
        mesh.userData.baseCastShadow = mesh.castShadow;
      }
      const isCharacter = (mesh as THREE.SkinnedMesh).isSkinnedMesh
        || mat === stock.cast
        || mat === stock.linen
        || mat.name === 'people'
        || mat.name === 'people by the fire'
        || mat.name === 'congregation linen';
      if (isCharacter) {
        mesh.castShadow = rich ? true : Boolean(mesh.userData.baseCastShadow);
      }
      if ((mat.name === 'people' || mat.name === 'people by the fire') && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = mat as THREE.MeshStandardMaterial;
        if (std.bumpMap !== clothBump) {
          std.bumpMap = clothBump;
          std.needsUpdate = true;
        }
        std.bumpScale = clothBump ? bumpScale : 0;
      }
    });
  };

  // ---- The readings of the golden garments --------------------------------------
  const readings: GoldenReadings = { ...GADOL_SCULPT_READINGS };
  /** What the visitor chose, as far as `setGarmentShittah` was told. */
  const chosen: Partial<GoldenReadings> = {};
  /**
   * The parts of the main figure that say which reading he wears. He gets the finer of them only when somebody comes near him, but his garments
   * are switched by the names of their parts. So each part that can still come or go has a bare sign here, which is switched with it.
   */
  const readingSigns = new Map<string, THREE.Object3D>();
  const bare = new THREE.Group();
  bare.name = 'readings of the golden garments';
  for (const [name, isWorn] of Object.entries(PARTS_OF_READINGS)) {
    const part = main.getObjectByName(name);
    if (part && !(part as THREE.Mesh).isMesh) { readingSigns.set(name, part); continue; }
    const sign = new THREE.Object3D();
    sign.name = name;
    sign.visible = part?.visible ?? isWorn(GADOL_SCULPT_READINGS);
    bare.add(sign);
    readingSigns.set(name, sign);
  }
  if (bare.children.length) main.add(bare);
  /** Holds the shared materials for `applyKohenGadolShittah`. */
  const dyed = new THREE.Object3D();
  const dyes = (): GoldenMaterials | undefined => dyed.userData.kohenGadolMats as GoldenMaterials | undefined;
  let seenLines: GoldenReadings['tzitzLines'] | undefined;
  const holdDyes = (found: GoldenMaterials): void => {
    dyed.userData.kohenGadolMats = found;
    const plate = found.tzitz?.userData as { setTzitzLines?: (lines: GoldenReadings['tzitzLines']) => void } | undefined;
    const write = plate?.setTzitzLines;
    if (plate && write) plate.setTzitzLines = (lines) => { seenLines = lines; write(lines); };
  };
  const hexOf = (material: THREE.Material | undefined, key: 'color' | 'emissive'): number => (material as THREE.MeshStandardMaterial | undefined)?.[key]?.getHex() ?? 0;
  /** Bring `readings` up to date: from what the visitor chose, or else from what the main figure and the shared dyes show. */
  const readGarments = (): void => {
    const has = (name: string): boolean => readingSigns.get(name)!.visible;
    readings.meilBells = has(MEIL_HEMS.rambam_72) && !has(MEIL_HEMS.rashi_36) ? 'rambam_72' : 'rashi_36';
    readings.meilCut = has(MEIL_CUTS.raavad_unsplit) ? 'raavad_unsplit' : 'rambam_split';
    readings.meilBellsPlacement = has('Paamonim inside') ? 'inside_pomegranates' : 'between_pomegranates';
    readings.tzitzCords = has('Tzitz crown cord') ? 'three_cords' : 'two_cords';
    readings.ephodSilhouette = has('Ephod back vest') ? 'rambam_back_vest' : 'rashi_apron';
    readings.choshenPouchCutaway = has('Choshen Urim parchment') ? 'urim_parchment_peek' : 'closed_breastplate';
    if (seenLines) readings.tzitzLines = seenLines;
    const mats = dyes();
    if (mats) {
      readings.techeilesHue = hexOf(mats.techeiles, 'color') === 0x142654 ? 'radzyn_indigo' : 'murex_sky';
      // Radzyn darkens the whole cloth of the Ephod a little, so the red is measured against that.
      const red = ((mats.ephod as THREE.MeshStandardMaterial | undefined)?.color?.r ?? 1) / (readings.techeilesHue === 'radzyn_indigo' ? 0.88 : 1);
      readings.argamanHue = red < 0.71 ? 'raavad_purple' : 'rambam_crimson';
      readings.choshenUrimMode = hexOf(mats.choshen, 'emissive') === 0xffe29a ? 'rashi_yeshurun_glow' : 'rambam_yah_bulging';
      // Another figure of the Kohen Gadol that is built later dyes the shared cloth in the usual way. The visitor's choice comes back at once.
      if (DYES.some((key) => chosen[key] && chosen[key] !== readings[key])) dye();
    }
    Object.assign(readings, chosen);
  };
  const dye = (): void => applyKohenGadolShittah(dyed, {
    techeilesHue: chosen.techeilesHue ?? readings.techeilesHue, argaman: chosen.argamanHue ?? readings.argamanHue,
    choshenUrimMode: chosen.choshenUrimMode, tzitzLines: chosen.tzitzLines,
  });
  /** The parts of the figure in view that come or go with a reading. Filled when the stage changes, and when finer parts of him arrive. */
  const following: { part: THREE.Object3D; isWorn: (r: Readonly<GoldenReadings>) => boolean }[] = [];
  const followReadings = (figure: THREE.Object3D | undefined): void => {
    following.length = 0;
    figure?.traverse((part) => {
      const isWorn = Object.hasOwn(PARTS_OF_READINGS, part.name) ? PARTS_OF_READINGS[part.name] : undefined;
      if (isWorn) following.push({ part, isWorn });
    });
  };
  /** A Kohen Gadol for one stage, in the readings of this moment. */
  const gadolIn = (garments: KohenGadolGarmentMode, stance: Pose): BuiltKohanim => {
    if (!dyes()) {
      // Before the first of them is built, the shared cloth can only be found on the main figure.
      const found: GoldenMaterials = {};
      main.traverse((o) => {
        const material = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (material?.name === 'meil') found.techeiles = material;
        else if (material?.name === 'choshen') found.choshen = material;
        else if (o.name === 'Ephod' && material) found.ephod = material;
      });
      if (found.techeiles && found.ephod && found.choshen) dyed.userData.kohenGadolMats = found;
    }
    readGarments();
    const figure = createKohenGadolFigure(materials, skinMaps, garments, stance, {
      meilCut: readings.meilCut, meilBellsPlacement: readings.meilBellsPlacement, tzitzCords: readings.tzitzCords, ephodSilhouette: readings.ephodSilhouette,
      choshenPouchCutaway: readings.choshenPouchCutaway, techeilesHue: readings.techeilesHue, argaman: readings.argamanHue,
      choshenUrimMode: chosen.choshenUrimMode, tzitzLines: chosen.tzitzLines,
      onHydrated: (fig) => {
        applyQualityToSubtree(fig);
        if (fig === shown?.group) followReadings(fig);
      },
    });
    // From here on this figure leaves the shared cloth alone: a finer part of him that comes later would dye it as it was at this moment.
    const own = figure.group.userData.kohenGadolMats as GoldenMaterials | undefined;
    delete figure.group.userData.kohenGadolMats;
    if (own && garments === 'bigdei_zahav' && !dyes()?.tzitz) holdDyes(own);
    return figure;
  };

  /** Each figure is built when its stage is first shown, and then kept. The daily service needs none of them. */
  const figures = new Map<string, BuiltKohanim>();
  const figureAt = (garments: KohenGadolGarmentMode, spot: KohenGadolPoseSpot, stage = ''): BuiltKohanim => {
    const own = stationFor(stage, spot, 'bayis_shlishi');
    const key = `${garments}_${own ? stage : spot}`;
    let figure = figures.get(key);
    if (!figure) {
      const station = own ? { at: own.pos, facing: own.yaw, pose: own.pose } : spot === 'default_heichal' ? null : SPOTS[spot];
      figure = gadolIn(garments, station?.pose ?? 'incense_offering');
      figure.group.name = `kohen_gadol_${key}`;
      figure.group.userData.__sharedKohanim = true;
      figure.group.visible = false;
      // Before the golden altar he takes the place of the main figure, which a shittah can move.
      figure.group.position.set(...(station ? meters(station.at) : main.position.toArray()));
      figure.group.rotation.y = station ? station.facing : main.rotation.y;
      if (spot === 'kodesh_hakodashim') {
        figure.group.userData.homeDevirX = figure.group.position.x;
        placeDevirFigureForShift(figure.group, 'bayis_shlishi');
      } else {
        updateFigureBounds(figure.group);
      }
      applyQualityToSubtree(figure.group);
      group.add(figure.group);
      figures.set(key, figure);
    } else if (spot === 'kodesh_hakodashim') {
      placeDevirFigureForShift(figure.group, 'bayis_shlishi');
    }
    return figure;
  };

  const wool = woolMaterial(materials, 'crimson wool', true);
  const coatMat = new THREE.MeshPhysicalMaterial({ name: 'hide', vertexColors: true, roughness: 0.62, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x9a6a48) });
  coatMat.defines = { TB_NO_POINT_LIGHTS: '' };
  const hornMat = new THREE.MeshPhysicalMaterial({ name: 'horn', vertexColors: true, roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.25 });
  hornMat.defines = { TB_NO_POINT_LIGHTS: '' };
  const beastMaterials: BeastMaterials = {
    coat: coatMat,
    horn: hornMat,
    wool,
  };
  const stock = riteMaterials(materials);
  let atmosphere: AtmosphereState | null = null;
  // Lazy Yom Kippur beasts & props — never built if the user only opens Daily Tamid.
  let bullMaster: THREE.Group | null = null;
  let goatsMaster: THREE.Group | null = null;
  let kalpiMaster: THREE.Group | null = null;
  let threadMaster: ReturnType<typeof buildCrimsonThread> | null = null;
  let cloudMaster: ReturnType<typeof buildHolyCloud> | null = null;
  let lamb: THREE.Group | null = null;

  const getBull = (): THREE.Group => {
    if (!bullMaster) {
      bullMaster = sculptBeast('par_kohen_gadol', YOUNG_BULL, beastMaterials, 11);
      bullMaster.position.set(...meters(BULL));
      bullMaster.visible = false;
      registerAnimalsIn(bullMaster, masterAnimalUnregs);
      group.add(bullMaster);
      bullMaster.updateMatrixWorld(true);
    }
    return bullMaster;
  };
  const getGoats = (): THREE.Group => {
    if (!goatsMaster) {
      goatsMaster = new THREE.Group();
      goatsMaster.name = 'seirei_yom_hakippurim';
      for (const side of signs) {
        const goat = sculptBeast(side < 0 ? 'seir_lashem' : 'seir_laazazel', HE_GOAT, beastMaterials, 23, side > 0 ? 'horns' : 'neck');
        goat.position.set(...meters([KALPI[0] + 0.6, 4, KALPI[2] + side * 2.9]));
        goat.rotation.y = WEST;
        registerAnimalsIn(goat, masterAnimalUnregs);
        goatsMaster.add(goat);
      }
      goatsMaster.visible = false;
      group.add(goatsMaster);
      goatsMaster.updateMatrixWorld(true);
    }
    return goatsMaster;
  };
  const getKalpi = (): THREE.Group => {
    if (!kalpiMaster) {
      kalpiMaster = buildKalpi(materials, stock.linen);
      kalpiMaster.visible = false;
      group.add(kalpiMaster);
      kalpiMaster.updateMatrixWorld(true);
    }
    return kalpiMaster;
  };
  const getThread = (): ReturnType<typeof buildCrimsonThread> => {
    if (!threadMaster) {
      threadMaster = buildCrimsonThread(materials, { jamb: ULAM.opening.z[1] - 0.45, front: ULAM.opening.x[1] + 0.82, hook: 21.6 });
      threadMaster.group.visible = false;
      group.add(threadMaster.group);
      threadMaster.group.updateMatrixWorld(true);
    }
    return threadMaster;
  };
  /** The goat by itself, and a lamb: shared by all the eras. */
  const beasts: RiteBeasts = {
    goat: () => getGoats().children[1]!,
    plainGoat: () => getGoats().children[0]!,
    lamb: () => {
      if (!lamb) {
        lamb = sculptBeast('kivsei_hatamid', LAMB, beastMaterials, 31);
        registerAnimalsIn(lamb, masterAnimalUnregs);
      }
      return lamb;
    },
  };
  /** Builds the vessels of a stage when they are first asked for, and keeps them in `root` while the era is in view. */
  const ritesOf = (era: TempleEraId, root: THREE.Object3D): Pick<Scene, 'ritesFor' | 'free'> => {
    const built = new Map<string, THREE.Object3D | null>();
    const riteAnimalUnregs: Array<() => void> = [];
    return {
      ritesFor: (state) => {
        const stage = stageOf(state, era);
        const holyKey = (stage === 'daily_midday_korbanos' || stage === 'daily_night_watch') ? `|${isHolyDayNow() ? 'holy' : 'week'}` : '';
        const cacheKey = `${stage}${holyKey}`;
        let rite = built.get(cacheKey);
        if (rite === undefined) {
          rite = buildRite(stage, era, stock, beasts, era === 'bayis_shlishi' && eastKevesh);
          built.set(cacheKey, rite);
          if (rite) {
            registerAnimalsIn(rite, riteAnimalUnregs);
            registerPeopleIn(rite, riteAnimalUnregs);
            placeDevirPanForShift(rite, era);
            applyQualityToSubtree(rite);
            root.add(rite);
            rite.updateMatrixWorld(true);
          }
        } else {
          placeDevirPanForShift(rite, era);
        }
        return rite;
      },
      free: () => {
        for (const unreg of riteAnimalUnregs) unreg();
        riteAnimalUnregs.length = 0;
        for (const rite of built.values()) {
          if (!rite) continue;
          rite.removeFromParent();
          freeShapes(rite);
        }
        built.clear();
      },
    };
  };
  /**
   * The living people of each stage, below `root` while the era is in view. Their shapes are shared and counted by
   * ./livingAvodah.ts, so only `dispose` may free them: `freeShapes` must come after it.
   */
  const castsOf = (era: TempleEraId, root: THREE.Object3D): { castFor: Scene['castFor']; freeCasts: () => void } => {
    const built = new Map<string, LivingCast>();
    return {
      castFor: (state) => {
        const stage = stageOf(state, era);
        if (!stage.startsWith('daily_')) return null;
        const holyDay = (stage === 'daily_night_watch' || stage === 'daily_evening_neilah' || stage === 'daily_midday_korbanos') && isHolyDayNow();
        const cacheKey = `${stage}|${holyDay ? 'holy' : 'week'}`;
        let cast = built.get(cacheKey);
        if (!cast) {
          const baseAnchors = avodahAnchorsFor(era, era === 'bayis_shlishi' && eastKevesh);
          const anchors = stage === 'daily_birkas_kohanim_shir' && era === 'bayis_shlishi'
            ? { ...baseAnchors, ulamSteps: { ...baseAnchors.ulamSteps, row: [-8.8, -5.8, -0.8, 2.0, 5.0, 8.0] } }
            : baseAnchors;
          cast = buildDailyAvodahCast(stage as DailyAvodahSlotId, anchors, materials, holyDay, true);
          if (stage === 'daily_evening_neilah' && (era === 'bayis_sheni' || era === 'bayis_sheni_ezra')) {
            // The Kohen with the keys stands a step nearer to the gate that he shuts (Tamid 1:1).
            const keysActor = cast.group.children.find((c) => c.name === 'kohen: patrol_torch');
            if (keysActor) {
              const yaw = anchors.gate.yaw;
              const dx = 1.15 * AMAH * Math.sin(yaw);
              const dz = 1.15 * AMAH * Math.cos(yaw);
              keysActor.position.x += dx;
              keysActor.position.z += dz;
              if (keysActor.userData.worldBounds instanceof THREE.Box3) {
                keysActor.userData.worldBounds.translate(new THREE.Vector3(dx, 0, dz));
              }
            }
          }
          built.set(cacheKey, cast);
          applyQualityToSubtree(cast.group);
          root.add(cast.group);
          cast.group.updateMatrixWorld(true);
        }
        return cast;
      },
      freeCasts: () => {
        for (const cast of built.values()) {
          cast.group.visible = false;
          cast.dispose();
        }
        built.clear();
      },
    };
  };
  // The smoke starts at the fire-pan between the poles (base center; cloud group shifts by evenHashtiyahDx).
  const smokeFrom = (era: TempleEraId): Vec3 => {
    const [x, y, z] = meters(getEraRitePlaceAmos('pan', era, 'center').pos);
    return [x, y + 0.1, z];
  };
  const getCloud = (): ReturnType<typeof buildHolyCloud> => {
    if (!cloudMaster) {
      cloudMaster = buildHolyCloud(smokeFrom('bayis_shlishi'), { low: [-134, 10, -10], high: [-114, 30, 10] });
      if (atmosphere) cloudMaster.setAtmosphere(atmosphere);
      cloudMaster.group.visible = false;
      group.add(cloudMaster.group);
    }
    placeCloudForShift(cloudMaster, 'bayis_shlishi');
    return cloudMaster;
  };
  /** The new beasts of the Korbanos. Their stage still has to name them and to set their size. */
  const newBeasts: Array<{ kind: 'bull' | 'lamb'; root: THREE.Group; frame: THREE.Group | null }> = [];
  /** Give the new beasts their sculpts. The bones of a sculpt turn its head to the west by the angle of `HEAD_WEST`. */
  const adoptNewBeasts = (): void => {
    for (const { kind, root, frame } of newBeasts) {
      if (frame?.name === ASHAM_RAM) {
        // The stage winds horns of its own around the ears of the lamb. The sculpted ram has horns.
        const replaces = (): THREE.Object3D[] => (frame.parent?.children ?? []).filter((o) => ((o as THREE.Mesh).material as THREE.Material | undefined)?.name === 'etzem');
        korbanAnimalUnregs.push(animalMgr.register({ root, ...ASHAM_RAM_SEAT, replaces }));
        continue;
      }
      // The lamb is mirrored (see `korbanBeast`), so for its bones west is on the other side.
      const headTurn = !frame ? 0 : kind === 'bull' ? HEAD_WEST.bull.turn : -HEAD_WEST.lamb.turn;
      korbanAnimalUnregs.push(animalMgr.register({ root, asset: kind === 'bull' ? 'korban_bull_sculpt' : 'korban_lamb_sculpt', headTurn, calm: frame ? 0.85 : 0 }));
    }
    newBeasts.length = 0;
  };
  const korbanBeast = (kind: 'bull' | 'lamb', headWest: boolean): THREE.Group => {
    const root = kind === 'bull'
      ? sculptBeast('korban_olah_bull', YOUNG_BULL, beastMaterials, 17)
      : sculptBeast('korban_lamb', LAMB, beastMaterials, 33);
    if (!headWest) {
      newBeasts.push({ kind, root, frame: null });
      return root;
    }
    const frame = new THREE.Group();
    frame.name = `${root.name}: head to the west`;
    // The lamb looks a little to its left at rest. Mirrored, it looks a little to the west, and its neck bends less.
    if (kind === 'lamb') root.scale.x = -1;
    frame.add(root);
    const straight: THREE.BufferGeometry[] = [];
    root.traverse((o) => { if ((o as THREE.Mesh).isMesh) straight.push((o as THREE.Mesh).geometry); });
    // The bent geometries of the beast itself are freed with it, by the stage.
    turnHeadWest(frame, root, kind);
    for (const geometry of straight) geometry.dispose();
    newBeasts.push({ kind, root, frame });
    return frame;
  };
  /** The animals of Seder HaKorbanos: new ones each time, which the stage frees with its rite. */
  const korbanBeasts: KorbanBeasts = {
    bull: (headWest = false) => korbanBeast('bull', headWest),
    lamb: (headWest = false) => korbanBeast('lamb', headWest),
    // A bird in the hand of a Kohen. Its wings and its neck are held, so it only breathes and turns its face a little.
    bird: (root: THREE.Group) => {
      korbanAnimalUnregs.push(animalMgr.register({ root, asset: 'korban_dove_sculpt', mode: 'held', calm: 0.5 }));
    },
    human: ({ group: root, kohen, body: simple, pose, look, ownHandR, ground, handsOn, sculptAt }: KorbanPerson) => {
      if (handsOn) leaning.push({ root, pose, beast: handsOn, simple: [pose.right.clone(), pose.left.clone()], on: [new THREE.Vector3(), new THREE.Vector3()], head: null, isNew: true });
      const ofOld = isBiblical(present), [cloth, mantle] = OWNER_DYES[owners % OWNER_DYES.length]!, [tunic, sash, scarf] = OWNER_DYES_OF_OLD[owners % OWNER_DYES_OF_OLD.length]!;
      if (!kohen) owners += 1;
      korbanHumanUnregs.push(humanMgr.register({
        root, asset: kohen ? 'hero_kohen_lavan_sculpt' : ofOld ? 'hero_biblical_man_sculpt' : 'hero_pilgrim_man_sculpt', pose, calm: 0.7,
        keepVisible: (child) => !simple.has(child),
        ...(kohen ? {} : ofOld ? { mantle: tunic, sash, scarf } : { cloth, mantle }), ...(look ? { look } : {}), ...(ground ? { ground } : {}), ...(ownHandR ? { ownHand: 'right' as const } : {}),
        ...(sculptAt ? { position: sculptAt } : {}),
      }));
    },
    // The Kohen Gadol who sprinkles before the Paroches or in the Kodesh HaKodashim. To find his finger at another moment he is put into the pose of that
    // moment, and then back into the one in which he is drawn.
    sprinkler: {
      since: (t) => (hazaosStart === null ? 0 : t - hazaosStart),
      fingertip: (t, clock, out) => {
        if (!korban || !shown?.sprinkle || !shown.fingertip) return false;
        shown.sprinkle(sinceHeCame(t), clock);
        shown.fingertip(out);
        if (stands) shown.sprinkle(...stands);
        korban.group.updateWorldMatrix(true, false);
        korban.group.worldToLocal(out);
        return true;
      },
    },
    onClear: () => {
      for (const unreg of korbanHumanUnregs) unreg();
      korbanHumanUnregs.length = 0;
      leaning.length = 0;
      owners = 0;
      for (const unreg of korbanAnimalUnregs) unreg();
      korbanAnimalUnregs.length = 0;
      newBeasts.length = 0;
    },
  };
  const thirdRites = ritesOf('bayis_shlishi', group);
  // The engine watches `eraGroup` for moving people, and so it keeps their shadows up to date.
  const thirdCasts = castsOf('bayis_shlishi', eraGroup);
  const thirdCongregation = congregationOf('bayis_shlishi', group, stock.clock);
  const third: Scene = {
    figureFor: (state) => {
      const { kohenGadolGarments: garments, kohenGadolSpot: spot } = state;
      return garments === 'bigdei_zahav' && spot === 'default_heichal' ? null : figureAt(garments, spot, stageOf(state, 'bayis_shlishi'));
    },
    get bull() { return bullMaster; },
    get goats() { return goatsMaster; },
    get kalpi() { return kalpiMaster; },
    get cloud() { return cloudMaster; },
    get thread() { return threadMaster; },
    ensureBull: getBull,
    ensureGoats: getGoats,
    ensureKalpi: getKalpi,
    ensureCloud: getCloud,
    ensureThread: getThread,
    ritesFor: thirdRites.ritesFor,
    castFor: thirdCasts.castFor,
    congregation: thirdCongregation,
    free: () => { thirdCongregation.free(); thirdCasts.freeCasts(); thirdRites.free(); },
  };

  // --- The earlier eras --------------------------------------------------------------------------

  /** The same object in another place, with all its copies for a distance. `at` is where its point `from` comes to, in amos. */
  const copyTo = (part: THREE.Object3D, from: Vec3, at: Vec3, into: THREE.Object3D): THREE.Object3D => {
    const copy = part.clone();
    stripSculptedOverlays(copy);
    // The rooms of the Third House may have hidden the original just now.
    copy.traverse((o) => { o.layers.set(0); o.visible = true; });
    copy.position.add(v3(...meters([at[0] - from[0], at[1] - from[1], at[2] - from[2]])));
    copy.visible = false;
    into.add(copy);
    return copy;
  };

  const wooden = new Map<string, THREE.Material>();
  const woodenLot = (text: string): THREE.Material => {
    let material = wooden.get(text);
    if (!material) wooden.set(text, (material = engraved(text, false)));
    return material;
  };

  const buildEra = (era: EarlierEra): Scene => {
    const site = SITES[era];
    const root = new THREE.Group();
    root.name = `Avodah sequences: ${era}`;
    const cast = new Map<string, BuiltKohanim>();
    const figureFor = (state: SequenceSceneState): BuiltKohanim | null => {
      const { kohenGadolGarments: garments, kohenGadolSpot: spot } = state;
      const stage = stageOf(state, era);
      if (garments === 'bigdei_zahav' && spot === 'default_heichal' && [...(MAKE_WAY[stage] ?? []), ...korbanClearing(state, stage, false)].some((prefix) => prefix === 'gadol' || prefix === 'kohen_gadol_')) return null;
      const own = stationFor(stage, spot, era);
      const key = `${garments}_${own ? stage : spot}`;
      let figure = cast.get(key);
      if (!figure) {
        const pose = own?.pose ?? (spot === 'default_heichal' ? 'incense_offering' : SPOTS[spot].pose);
        figure = gadolIn(garments, pose);
        const { pos, yaw } = own ?? getEraKohenGadolSpotAmos(spot, era);
        figure.group.name = `kohen_gadol_${key}`;
        figure.group.userData.__sharedKohanim = true;
        figure.group.visible = false;
        figure.group.position.set(...meters(pos));
        figure.group.rotation.y = yaw;
        figure.group.traverse((o) => {
          if (!o.userData.shadowOnly) return;
          (o as THREE.Mesh).material = CASTER;
          o.raycast = () => undefined;
        });
        applyQualityToSubtree(figure.group);
        root.add(figure.group);
        if (spot === 'kodesh_hakodashim') {
          figure.group.userData.homeDevirX = figure.group.position.x;
          placeDevirFigureForShift(figure.group, era);
        } else {
          updateFigureBounds(figure.group);
        }
        cast.set(key, figure);
      } else if (spot === 'kodesh_hakodashim') {
        placeDevirFigureForShift(figure.group, era);
      }
      return figure;
    };
    const [bx, by, bz] = getEraKohenGadolSpotAmos('azarah_bull', era).pos;
    const lots = getEraRitePlaceAmos('lots', era).pos;
    let eraBull: THREE.Object3D | null = null;
    let eraGoats: THREE.Object3D | null = null;
    const eraAnimalUnregs: Array<() => void> = [];
    let eraKalpi: THREE.Object3D | null = null;
    let eraCloud: ReturnType<typeof buildHolyCloud> | null = null;
    let eraThread: ReturnType<typeof buildCrimsonThread> | null = null;
    const ensureEraBull = (): THREE.Object3D => {
      if (!eraBull) {
        eraBull = copyTo(getBull(), BULL, [bx - 1.13, by, bz - 2.2], root);
        registerAnimalsIn(eraBull, eraAnimalUnregs);
        eraBull.updateMatrixWorld(true);
      }
      return eraBull;
    };
    const ensureEraGoats = (): THREE.Object3D => {
      if (!eraGoats) {
        eraGoats = copyTo(getGoats(), KALPI, lots, root);
        registerAnimalsIn(eraGoats, eraAnimalUnregs);
        eraGoats.updateMatrixWorld(true);
      }
      return eraGoats;
    };
    const ensureEraKalpi = (): THREE.Object3D => {
      if (!eraKalpi) {
        const box = copyTo(getKalpi(), KALPI, lots, root);
        if (LOTS_OF_WOOD.includes(era)) {
          box.traverse((o) => {
            if (!(o instanceof THREE.Mesh)) return;
            if (o.name.startsWith('Goral ')) o.material = woodenLot(o.name.slice(6));
            if (o.name === 'Goralos: plates') o.material = materials.lebanonCedar;
          });
        }
        box.updateMatrixWorld(true);
        eraKalpi = box;
      }
      return eraKalpi;
    };
    const ensureEraCloud = (): ReturnType<typeof buildHolyCloud> => {
      if (!eraCloud) {
        eraCloud = buildHolyCloud(smokeFrom(era), site.room);
        if (atmosphere) eraCloud.setAtmosphere(atmosphere);
        eraCloud.group.visible = false;
        root.add(eraCloud.group);
      }
      placeCloudForShift(eraCloud, era);
      return eraCloud;
    };
    const ensureEraThread = (): ReturnType<typeof buildCrimsonThread> | null => {
      if (!site.thread) return null;
      if (!eraThread) {
        eraThread = buildCrimsonThread(materials, site.thread);
        eraThread.group.visible = false;
        root.add(eraThread.group);
        eraThread.group.updateMatrixWorld(true);
      }
      return eraThread;
    };
    const { castFor, freeCasts } = castsOf(era, root);
    const congregation = congregationOf(era, root, stock.clock);
    const eraRites = ritesOf(era, root);
    const scene: Scene = {
      figureFor,
      castFor,
      congregation,
      get bull() { return eraBull; },
      get goats() { return eraGoats; },
      get kalpi() { return eraKalpi; },
      get cloud() { return eraCloud; },
      get thread() { return eraThread; },
      ensureBull: ensureEraBull,
      ensureGoats: ensureEraGoats,
      ensureKalpi: ensureEraKalpi,
      ensureCloud: ensureEraCloud,
      ensureThread: ensureEraThread,
      ritesFor: eraRites.ritesFor,
      free: () => {
        for (const unreg of eraAnimalUnregs) unreg();
        eraAnimalUnregs.length = 0;
        for (const fig of cast.values()) fig.dispose?.();
        cast.clear();
        congregation.free();
        freeCasts();
        eraRites.free();
        root.visible = false;
        root.removeFromParent();
        // Do not dispose geometries cloned from the Third Temple master beasts/kalpi (shared across eras).
        for (const cloned of [eraBull, eraGoats, eraKalpi]) cloned?.removeFromParent();
        freeShapes(root);
        // These two have materials of their own.
        for (const part of [eraCloud?.group, eraThread?.group]) part?.traverse((o) => { for (const own of [(o as THREE.Mesh).material ?? []].flat()) own.dispose(); });
      },
    };
    eraGroup.add(root);
    root.updateMatrixWorld(true);
    return scene;
  };

  const scenes = new Map<TempleEraId, Scene>([['bayis_shlishi', third]]);
  const sceneOf = (era: TempleEraId): Scene => {
    let scene = scenes.get(era);
    if (!scene) scenes.set(era, scene = buildEra(era as EarlierEra));
    return scene;
  };
  /** Only the era in view stays built. The others copy from the Third House, so that one loses nothing but the vessels of its stages. */
  const leave = (era: TempleEraId): void => {
    gadolSculpt?.leave();
    gadolSculpt = null;
    scenes.get(era)?.free();
    if (era !== 'bayis_shlishi') scenes.delete(era);
    scene = third;
  };

  let current: SequenceSceneState = DEFAULT_SEQUENCE_STATE;
  let present: TempleEraId = 'bayis_shlishi';
  /** The view of the rites that the viewer chose. A snapshot without `realism` never changes it. */
  let realismMode: AvodahRealismMode = DEFAULT_AVODAH_REALISM;
  /** The offerings, the blood and the realistic work of the Korbanos. Built when first shown. */
  let korban: KorbanosStage | null = null;
  let scene = third;
  let shown: BuiltKohanim | null = null;
  let last = 0;
  let hazaosStage = '';
  let hazaosStart: number | null = null;
  /** The time and the clock of his strokes in which the Kohen Gadol who sprinkles is drawn. */
  let stands: [number, number] | null = null;
  /** At the sprinklings of Yom Kippur the time of the Kohen Gadol begins when he comes to their place. */
  const sinceHeCame = (elapsed: number): number => (hazaosStage ? elapsed - (hazaosStart ?? elapsed) : elapsed);
  /** When the wool began to turn. null = it has its final colour. */
  let turning: number | null = null;
  let rites: THREE.Object3D | null = null;
  let people: LivingCast | null = null;

  /** The men of the earlier model who are out of sight now. */
  const away: THREE.Object3D[] = [];
  /** How the names of those begin who must still make way. Empty = nobody. */
  let clearing: readonly string[] = [];
  /** The shadow of a man far off is thrown by a crowd, which has to leave him out as well. */
  const shadowOf = (man: THREE.Object3D, gone: boolean): void => {
    const body = man.children.find((o) => (o as InTheCrowd).isLOD) as InTheCrowd | undefined;
    if (body?.place !== undefined && body.place >= 0) body.crowd?.release(body.place, gone || body.own === true);
  };
  /** Keep suppressed stations hidden while the active stage runs (even if syncAvodahClock refreshes schedule visibility). */
  const makeWay = (): void => {
    const model = scene === third ? refs.kohanim : eraGroup.parent?.children.find(({ name }) => name === 'Temple eras')?.children.find(({ name }) => name === MODELS[present as EarlierEra]);
    if (!model) return;
    for (const man of model.children) {
      if (!clearing.some((prefix) => man.name.startsWith(prefix)) || !man.visible) continue;
      man.visible = false;
      shadowOf(man, true);
      if (!away.includes(man)) away.push(man);
    }
  };
  const comeBack = (): void => {
    for (const man of away) {
      const keepHidden = Boolean(man.userData.storyHidden) || Boolean(man.userData.festivalHidden) || man.userData.avodahActive === false;
      man.visible = !keepHidden;
      shadowOf(man, keepHidden);
    }
    away.length = 0;
  };

  /**
   * The Kohen Gadol in his golden garments, before the elders who adjure him (Yoma 1:5). At the other stages in gold he holds a pan or a
   * rake, which the sculpt has not. In the service of the day he wears white linen (Vayikra 16:4), so there he stays as he is. The sculpt
   * shows one reading of each of his garments (`GADOL_SCULPT_READINGS`), so for any other reading he stays as well.
   */
  const LOWERED_EYES = v3(0, 1, 1.8);
  let gadolSculpt: { root: THREE.Group; leave: () => void } | null = null;
  const seatGadol = (): void => {
    const isGolden = shown && /^kohen_gadol_bigdei_zahav_oath_of_kohen_gadol$/.test(shown.group.name);
    const root = isGolden && GOLDEN_KEYS.every((key) => readings[key] === GADOL_SCULPT_READINGS[key]) ? shown!.group : null;
    if (root === (gadolSculpt?.root ?? null)) return;
    gadolSculpt?.leave();
    gadolSculpt = root && {
      root,
      leave: humanMgr.register({ root, asset: 'hero_kohen_gadol_sculpt', scale: 1 / root.scale.x, mode: 'idle', calm: 0.9, look: LOWERED_EYES, keepVisible: () => false }),
    };
  };

  const pose = (elapsed: number): void => {
    stock.clock.uTime.value = elapsed;
    if (clearing.length) makeWay();
    people?.update(elapsed);
    if (shown) {
      const now = sinceHeCame(elapsed);
      if (shown.sprinkle) {
        // The blood that the stage of the Korbanos draws leaves his finger, so both go by one clock.
        stands = [now, (korban?.group.visible ? korban.strokes(elapsed) : null) ?? now];
        shown.sprinkle(...stands);
      } else shown.update(now);
      // His garments follow the readings that are chosen now.
      readGarments();
      for (let i = 0; i < following.length; i++) following[i]!.part.visible = following[i]!.isWorn(readings);
    }
    seatGadol();
    const thread = scene.thread;
    const cloud = scene.cloud;
    const bull = scene.bull;
    const goats = scene.goats;
    if (thread?.group.visible) thread.update(elapsed);
    if (cloud?.group.visible) cloud.update(elapsed);
    // A calm breath, at most a few millimetres. A sculpt with bones breathes by itself.
    if (bull?.visible) bull.scale.x = animalMgr.isRigged(bull) ? 1 : 1 + 0.008 * Math.sin(elapsed * 1.5);
    if (goats?.visible) for (let i = 0; i < goats.children.length; i++) {
      const goat = goats.children[i]!;
      goat.scale.x = animalMgr.isRigged(goat) ? 1 : 1 + 0.01 * Math.sin(elapsed * 2.1 + i * 2);
    }
    animalMgr.update(elapsed);
    // After the animals: hands that lie on the head of one go where that head is now, also when the clock jumps.
    if (korban?.group.visible) korban.update(elapsed);
    for (let i = 0; i < leaning.length; i++) pressHands(leaning[i]!);
    humanMgr.update(elapsed);
  };

  const update = (elapsed: number): void => {
    if (turning !== null) {
      // A clock that stands still or runs back means a still picture, so the wool takes its final colour.
      const share = elapsed > last ? (elapsed - turning) / WHITENING : 1;
      scene.thread?.whiten(smoothstep(share, 0, 1));
      if (share >= 1) turning = null;
    }
    if (hazaosStage && (hazaosStart === null || elapsed < last)) hazaosStart = elapsed;
    last = elapsed;
    if (current.active) pose(elapsed);
  };

  /** Show the stage of the Korbanos, or the realistic blood that the Tamid and Yom Kippur add, in the view that is chosen. */
  const syncKorban = (state: SequenceSceneState, era: TempleEraId): void => {
    const wanted = state.active && (isKorbanSequenceId(state.sequenceId)
      || (realismMode === 'realistic' && (state.sequenceId === 'tamid' || state.sequenceId === 'yom_kippur')));
    if (!korban && !wanted) return;
    korban ??= buildKorbanosStage(materials, korbanBeasts);
    korban.setKeveshDirection(eastKevesh ? 'east' : 'south');
    const host = era === 'bayis_shlishi' ? group : eraGroup;
    if (korban.group.parent !== host) host.add(korban.group);
    korban.apply(state, era, realismMode);
    adoptNewBeasts();
    korban.update(last);
    korban.group.updateMatrixWorld(true);
  };

  const apply = (state: SequenceSceneState, era: TempleEraId = present): void => {
    const before = current.active && era === present ? current.crimsonThread : 'none';
    // The choice of the viewer stays through the stages: a snapshot that has no `realism` does not reset it.
    if (state.realism) realismMode = state.realism;
    current = { ...state };
    const { active, kohenGadolSpot: spot } = state;
    if (shown) shown.group.visible = false;
    if (rites) rites.visible = false;
    if (people) people.group.visible = false;
    comeBack();
    if (era !== present) {
      for (const part of [scene.bull, scene.goats, scene.kalpi, scene.cloud?.group, scene.thread?.group]) if (part) part.visible = false;
      leave(present);
      present = era;
    }
    if (!active) {
      for (const part of [scene.bull, scene.goats, scene.kalpi, scene.cloud?.group, scene.thread?.group]) if (part) part.visible = false;
      leave(present);
    }
    if (active || scenes.has(era)) scene = sceneOf(era);
    shown = active ? scene.figureFor(state) : null;
    stands = null;
    rites = active ? scene.ritesFor(state) : null;
    if (rites) rites.visible = true;
    people = active ? scene.castFor(state) : null;
    if (people) people.group.visible = true;
    const stage = stageOf(state, era);
    const sprinkling = active && (stage === 'hazaos_par' || stage === 'hazaos_sair') ? stage : '';
    if (sprinkling !== hazaosStage) {
      hazaosStage = sprinkling;
      hazaosStart = null;
    }
    const wearTefillin = !(active && state.sequenceId === 'yom_kippur') && !isHolyDayNow();
    setKohenGadolTefillinVisible(eraGroup.parent ?? main, wearTefillin);
    if (shown) setKohenGadolTefillinVisible(shown.group, wearTefillin);
    if (active) scene.congregation.show(assemblyAt(state, stage));
    const extraClearing = state.korbanStage ? korbanClearing(state, stage, scene === third)
      : (era === 'mishkan' || era === 'shiloh' || era === 'givon') && (stage === 'daily_maarachah_kiyor' || stage === 'daily_evening_neilah')
        ? ['watch-fire']
        : era === 'bayis_sheni' && stage === 'daily_shema_ketores_payis'
          ? ['north-1']
          : [];
    clearing = active ? [...((scene === third ? MAKE_WAY_THIRD[stage] : MAKE_WAY[stage]) ?? []), ...extraClearing] : [];
    followReadings(shown?.group);
    const inThird = scene === third;
    const gadolCleared = inThird && clearing.some((prefix) => main.name.startsWith(prefix));
    const mainAllowed = main.userData.avodahActive !== false && !main.userData.storyHidden && !main.userData.festivalHidden;
    body.userData.hiddenBySequence = inThird && (Boolean(shown) || gadolCleared);
    body.visible = !inThird || (!body.userData.hiddenBySequence && mainAllowed);
    if (shown) {
      shown.group.visible = true;
      if (inThird && spot === 'default_heichal' && !shown.group.position.equals(main.position)) {
        shown.group.position.copy(main.position);
        updateFigureBounds(shown.group);
      }
    }
    if (glow && glowHome) {
      glow.position.copy(glowHome);
      if (shown && inThird && indoors.includes(spot)) main.worldToLocal(shown.group.localToWorld(glow.position));
    }
    const wantBull = active && state.showBullOfferings;
    const wantKalpi = active && state.kalpiLotteryVisible;
    const wantGoats = wantBull && wantKalpi;
    const wantCloud = active && state.holyOfHoliesIncense;
    const thread_ = active ? state.crimsonThread : 'none';
    if (wantBull) scene.ensureBull().visible = true;
    else if (scene.bull) scene.bull.visible = false;
    if (wantKalpi) scene.ensureKalpi().visible = true;
    else if (scene.kalpi) scene.kalpi.visible = false;
    if (wantGoats) scene.ensureGoats().visible = true;
    else if (scene.goats) scene.goats.visible = false;
    if (wantCloud) scene.ensureCloud().group.visible = true;
    else if (scene.cloud) scene.cloud.group.visible = false;
    const thread = thread_ !== 'none' ? scene.ensureThread() : scene.thread;
    if (thread) {
      thread.group.visible = thread_ !== 'none';
      if (thread_ !== before) {
        // It turns before our eyes only when it was red a moment ago.
        turning = thread_ === 'white' && before === 'red' ? last : null;
        thread.whiten(thread_ === 'white' && turning === null ? 1 : 0);
      }
    }
    syncKorban(state, era);
    if (active) {
      applyQualityToSubtree(group);
      applyQualityToSubtree(eraGroup);
      pose(last);
    }
  };

  const applyStockQuality = (): void => {
    const linenMat = stock.linen as THREE.MeshPhysicalMaterial;
    const clothBump = clothBumpFor(quality);
    if (linenMat.bumpMap !== clothBump) {
      linenMat.bumpMap = clothBump;
      linenMat.needsUpdate = true;
    }
    linenMat.bumpScale = clothBump ? (quality === 'ultra' ? 0.012 : 0.008) : 0;
    if (linenMat.normalScale) {
      const ns = quality === 'ultra' ? 0.55 : quality === 'high' ? 0.45 : quality === 'medium' ? 0.35 : 0.22;
      linenMat.normalScale.set(ns, ns);
    }
  };

  return {
    group, eraGroup, apply, update,
    setEra: (era) => { if (era !== present) apply(current, era); },
    setRealismMode(mode) {
      if (mode === realismMode) return;
      realismMode = mode;
      // Redraw the stage in view in place: nothing else about the scene changes. `current` is what `setEra` and `setKeveshDirection` apply again.
      current = { ...current, realism: mode };
      if (current.active) syncKorban(current, present);
    },
    getRealismMode: () => realismMode,
    setQuality(next: QualityPreset) {
      quality = next;
      animalMgr.setQuality(next);
      humanMgr.setQuality(next);
      setVolumePlumeQuality(next);
      applyStockQuality();
      applyQualityToSubtree(group);
      applyQualityToSubtree(eraGroup);
    },
    setKeveshDirection(dir) {
      const next = dir === 'east';
      if (next === eastKevesh) return;
      eastKevesh = next;
      if (rites) { rites.visible = false; rites = null; }
      if (people) { people.group.visible = false; people = null; }
      thirdRites.free();
      thirdCasts.freeCasts();
      if (present === 'bayis_shlishi' && current.sequenceId !== null) apply(current, present);
    },
    setGarmentShittah(options) {
      for (const key of GOLDEN_KEYS) if (options[key] !== undefined) Object.assign(chosen, { [key]: options[key] });
      if (dyes()) dye();
      if (current.active) pose(last);
    },
    setEvenHashtiyah(reading) {
      if (reading === evenHashtiyah) return;
      evenHashtiyah = reading;
      if (cloudMaster) placeCloudForShift(cloudMaster, 'bayis_shlishi');
      for (const [era, sc] of scenes) {
        if (sc.cloud) placeCloudForShift(sc.cloud, era);
      }
      if (rites) placeDevirPanForShift(rites, present);
      for (const fig of figures.values()) {
        if (fig.group.userData.homeDevirX !== undefined) placeDevirFigureForShift(fig.group, 'bayis_shlishi');
      }
      if (current.active && current.sequenceId !== null) apply(current, present);
    },
    setAtmosphere(state) {
      atmosphere = state;
      for (const { cloud } of scenes.values()) cloud?.setAtmosphere(state);
    },
    dispose() {
      apply(DEFAULT_SEQUENCE_STATE);
      for (const unregs of [korbanHumanUnregs, korbanAnimalUnregs, masterAnimalUnregs]) {
        for (const unreg of unregs) unreg();
        unregs.length = 0;
      }
      animalMgr.dispose();
      humanMgr.dispose();
      korban?.dispose();
      korban = null;
      leave(present);
      // Dispose cached Third Temple Kohen Gadol figures (workers & skeletons; shared workshop geometries stay cached in kohanim.ts).
      for (const fig of figures.values()) {
        fig.dispose?.();
        fig.group.removeFromParent();
        freeShapes(fig.group);
      }
      figures.clear();
      // Dispose lazy master Yom Kippur beasts, kalpi, thread, cloud, lamb and owned materials.
      for (const part of [bullMaster, goatsMaster, kalpiMaster, lamb]) {
        if (!part) continue;
        part.removeFromParent();
        if (part.userData.kalpiBoxwood) part.userData.kalpiBoxwood.dispose();
        freeShapes(part);
      }
      for (const fx of [cloudMaster?.group, threadMaster?.group]) {
        if (!fx) continue;
        fx.removeFromParent();
        freeShapes(fx);
        fx.traverse((o) => {
          for (const own of [(o as THREE.Mesh).material ?? []].flat()) {
            if (own !== materials.pureGold && own !== materials.silverVessel && own !== materials.corinthianBronze) own.dispose();
          }
        });
      }
      bullMaster = goatsMaster = kalpiMaster = lamb = null;
      cloudMaster = null;
      threadMaster = null;
      beastMaterials.coat.dispose();
      beastMaterials.horn.dispose();
      wool.dispose();
      stock.linen.dispose();
      stock.matter.dispose();
      stock.ember.dispose();
      stock.liquid.dispose();
      stock.cast.dispose();
      stock.flame.dispose();
      for (const mat of wooden.values()) {
        const std = mat as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.bumpMap?.dispose();
        mat.dispose();
      }
      wooden.clear();
      rites = null;
      people = null;
    },
  };
}
