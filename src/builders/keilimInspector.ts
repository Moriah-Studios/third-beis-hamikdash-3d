/**
 * Lazy-loaded Interactive 3D Keilim Inspector (Studio Mode).
 *
 * Mounts a single studio stage group inside the existing Three.js scene and uses the
 * existing WebGLRenderer (zero second WebGL context, zero extra dynamic PointLights).
 * Supports sacred vessels and vestments with:
 *   - Smoothly interpolated Exploded View choreography
 *   - Interactive X / Y / Z world-space Cutaway Slicing with a golden section-frame guide
 *   - Translucent X-Ray Shell mode revealing nested interiors (Aron triple-nested boxes,
 *     Luchos, Sefer Torah, Acacia cores, Kiyor water, Mizbeach interior)
 *   - Clickable Halachic sub-part highlighting & camera focus presets
 *   - Full `.dispose()` cleanup restoring `renderer.localClippingEnabled`
 *
 * Every `he` string is 100% pure Hebrew (zero Latin letters).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  AMAH,
  ARON,
  COLORS,
  KEVESH,
  KIYOR,
  MENORAH,
  MIZBEACH_HAOLAH,
  MIZBEACH_HAZAHAV,
  SHULCHAN,
  TEFACH,
  amah,
  type Vec3,
} from '../data/dimensions';
import { DEFAULT_SHITTAH, SHITTAH_CONTROLS, SHITTAH_PRESETS, resolveShittahValue, type ShittahOptions } from '../data/shittos';
import { canonicalizeShittah } from '../data/shittahDefaults';
import { CEDAR_ALTAR } from '../specs/shittos';
import type { MaterialLibrary } from '../materials/textures';
import {
  createAltarFireSystem,
  createKetoresIncenseSystem,
  createMenorahFlame,
  createPropheticWaterMaterial,
  seededRandom,
  type AnimatedEffect,
} from '../materials/shaders';
import {
  altarHorn,
  altarRings,
  aronShortRings,
  around,
  ashHeapGeometry,
  at,
  bazich,
  beadedRim,
  beatenGold,
  box,
  chased,
  chasedGold,
  crustMaterial,
  flowerGeometry,
  flushSootHearthGeometry,
  frame,
  halfReed,
  heapProfile,
  hearthPlate,
  kaporesCheruv,
  kiyorPedestal,
  normalizeKiyorPedestal,
  lampLinenMaterial,
  lampOilMaterial,
  loafGeometry,
  menorahBoxBase,
  menorahFeet,
  misgeres,
  setAronPoles,
  setAronZerCrown,
  setEvenHaMaalos,
  setGoralosMaterial,
  setMenorahBase,
  setShulchanMisgeres,
  type AltarHornsOption,
  type AronZerCrownOption,
  type EvenHaMaalosOption,
  type GoralosMaterialOption,
  type KinnorStringsOption,
  type KiyorMuchniOption,
  type KiyorPedestalOption,
  type KodsheiAltarTopOption,
  type MagrefahFormOption,
  type MenorahEmergencyOption,
  type MenorahGobletsOption,
  type NerMaaraviWicksOption,
  type SacredLiquidMeasuresOption,
  type ShulchanDimensionsOption,
  type TecheilesOption,
  mapped,
  mesh,
  oval,
  poleRings,
  poleRods,
  poles,
  ring,
  rod,
  scoop,
  slab,
  solomonCheruvFigure,
  solomonCheruvWing,
  solomonCheruvWingCore,
  spout,
  table,
  tone,
  tube,
  turned,
} from './sacredVessels';
import { EXTRA_ARCH_KEILIM_IDS, EXTRA_ARCH_KEILIM_META, buildExtraArchVessel, type ExtraArchKliId } from './keilimExtraArchitecture';
import { EXTRA_SERVICE_KEILIM_IDS, EXTRA_SERVICE_KEILIM_META, LETTER_FONT, buildExtraServiceVessel, type ExtraServiceKliId } from './keilimExtraService';
import { EXTRA_SPECIALIST_KEILIM_IDS, EXTRA_SPECIALIST_KEILIM_META, buildExtraSpecialistVessel, type ExtraSpecialistKliId } from './keilimExtraSpecialist';
import { ARCHAEOLOGY_KEILIM_IDS, ARCHAEOLOGY_KEILIM_META, buildArchaeologyArtifact, type ArchaeologyKliId } from './keilimExtraArchaeology';
import type { ArgamanOption, BigdeiLavanGradeOption, ChoshenPouchOption, EphodSilhouetteOption, MachtahGoldHueOption, MeilBellsPlacementOption, TzitzCordsOption } from './kohanim';

// ---------------------------------------------------------------------------
// Public Types & Metadata
// ---------------------------------------------------------------------------

type BaseKliId =
  | 'aron_habris'
  | 'solomon_cheruvim'
  | 'menorah'
  | 'shulchan'
  | 'mizbeach_hazahav'
  | 'kiyor'
  | 'mizbeach_haolah'
  | 'yam_shel_shlomo'
  | 'bigdei_kehunah'
  | 'chatzotzros_instruments'
  | 'ketores_machtah';

export type InspectableKliId = BaseKliId | ExtraArchKliId | ExtraServiceKliId | ExtraSpecialistKliId | ArchaeologyKliId;

export const KLI_CATEGORIES = [
  {
    id: 'sanctuary', title: { en: 'Sanctuary & Devir', he: 'היכל ודביר' },
    vessels: ['aron_habris', 'solomon_cheruvim', 'double_paroches', 'menorah', 'shulchan', 'mizbeach_hazahav'],
  },
  {
    id: 'altars', title: { en: 'Altars & Water', he: 'מזבחות ומים' },
    vessels: ['mizbeach_haolah', 'mishkan_bronze_altar', 'kiyor', 'nisuch_sefalim'],
  },
  {
    id: 'solomon', title: { en: 'Solomon’s Works', he: 'מעשה שלמה' },
    vessels: ['yam_shel_shlomo', 'solomon_mechonah', 'yachin_boaz'],
  },
  {
    id: 'service', title: { en: 'Vestments & Service', he: 'בגדים ועבודה' },
    vessels: ['bigdei_kehunah', 'ketores_machtah', 'lechem_defusim', 'avtinas_machtesh', 'chavitin_pans', 'sacred_measures', 'shemen_hamishchah'],
  },
  {
    id: 'music_treasury', title: { en: 'Music, Festival & Treasury', he: 'שיר, מועד ואוצר' },
    vessels: ['chatzotzros_instruments', 'magrefah', 'thirteen_shofaros', 'kalpi_goralos', 'shohevah_lampstands'],
  },
  {
    // Finds from excavations, shown as Archaeological Context beside the Torah sources, never in their place.
    id: 'archaeology', title: { en: 'Archaeological Context', he: 'הקשר ארכאולוגי' },
    vessels: [...ARCHAEOLOGY_KEILIM_IDS],
  },
] as const satisfies readonly { id: string; title: BilingualText; vessels: readonly InspectableKliId[] }[];

/**
 * Bidirectional side-by-side comparison pairs linking Torah/Chazal sanctuary vessels
 * with relevant excavated Archaeological Context artifacts (always framed side-by-side,
 * never conflating an archaeological witness with a halachic ruling).
 */
export const KEILIM_ARCHAEOLOGY_PAIRS: Readonly<Partial<Record<InspectableKliId, InspectableKliId>>> = {
  // Primary Torah vessel -> Archaeological Context
  menorah: 'mattityahu_antigonus_coin',
  shulchan: 'mattityahu_antigonus_coin',
  bigdei_kehunah: 'tyropoeon_gold_bell',
  sacred_measures: 'first_temple_weights_set',
  mishkan_bronze_altar: 'shiloh_limestone_altar_horn',
  mizbeach_haolah: 'shiloh_limestone_altar_horn',
  kiyor: 'lb_copper_mirror',
  double_paroches: 'mishkan_yarns_specimen_tray',
  thirteen_shofaros: 'great_revolt_shekel_set',
  ketores_machtah: 'daka_leyah_seal',
  yachin_boaz: 'armon_hanatziv_capital',
  chavitin_pans: 'kelei_even_studio',
  // Archaeological Context -> Primary Torah vessel
  mattityahu_antigonus_coin: 'menorah',
  upper_city_menorah_graffito: 'menorah',
  magdala_stone_studio: 'menorah',
  tyropoeon_gold_bell: 'bigdei_kehunah',
  first_temple_weights_set: 'sacred_measures',
  beqa_weight: 'sacred_measures',
  shiloh_limestone_altar_horn: 'mishkan_bronze_altar',
  lb_copper_mirror: 'kiyor',
  mishkan_yarns_specimen_tray: 'double_paroches',
  great_revolt_shekel_set: 'thirteen_shofaros',
  daka_leyah_seal: 'ketores_machtah',
  armon_hanatziv_capital: 'yachin_boaz',
  kelei_even_studio: 'chavitin_pans',
  soreg_warning_stone: 'double_paroches',
  trumpeting_stone_studio: 'chatzotzros_instruments',
  shiloach_inscription: 'kiyor',
  ketef_hinnom_scrolls: 'aron_habris',
  qorban_chalk_vessel: 'mizbeach_haolah',
  nikanor_ossuary: 'yachin_boaz',
  givon_jar_handle: 'sacred_measures',
  simon_builder_ossuary: 'yachin_boaz',
  first_temple_officials_bullae: 'bigdei_kehunah',
  theodotus_inscription: 'aron_habris',
  qeiyafa_limestone_shrine: 'aron_habris',
  shiloh_ceramic_pomegranate: 'bigdei_kehunah',
  shiloh_collared_rim_pithos: 'sacred_measures',
  tmsp_immer_yedayah_bullae: 'bigdei_kehunah',
  givati_ivory_plaque: 'shulchan',
  yehud_yrslm_stamp_handles: 'sacred_measures',
  ophel_herodian_sundial: 'chatzotzros_instruments',
};

export type KliCategoryId = (typeof KLI_CATEGORIES)[number]['id'];

function inPack<T extends string>(ids: readonly T[], id: string): id is T {
  return ids.some((item) => item === id);
}

export type CutawayAxis = 'off' | 'x' | 'y' | 'z';

export interface BilingualText {
  readonly en: string;
  readonly he: string;
}

export interface InspectableKliMeta {
  readonly id: InspectableKliId;
  readonly sourceId: string;
  readonly title: BilingualText;
  readonly shortTitle: BilingualText;
  readonly subtitle: BilingualText;
  readonly measure: BilingualText;
  readonly summary: BilingualText;
  readonly citation: BilingualText;
}

export interface KliPartInfo {
  readonly id: string;
  readonly name: BilingualText;
  readonly measure: BilingualText;
  readonly detail: BilingualText;
  readonly citation: BilingualText;
  /** Displacement vector in local meters when explode = 1. */
  readonly explodeOffset: readonly [number, number, number];
  /** True for outer housing shells that turn translucent in X-Ray mode. */
  readonly xrayShell?: boolean;
  /** Optional camera focus offset relative to part center (in meters). */
  readonly focusOffset?: readonly [number, number, number];
}

export interface KliCameraPreset {
  readonly pos: THREE.Vector3;
  readonly target: THREE.Vector3;
  readonly radius: number;
}

export interface KliInspectionState {
  readonly kli: InspectableKliMeta;
  readonly camera: KliCameraPreset;
  readonly parts: readonly KliPartInfo[];
}

export interface KeilimInspectorStage {
  readonly group: THREE.Group;
  readonly currentId: InspectableKliId | null;
  readonly compareId: InspectableKliId | null;
  load(id: InspectableKliId, aspect?: number): KliInspectionState;
  setCompare(secondaryId: InspectableKliId | null, aspect?: number): KliCameraPreset | null;
  /**
   * Put the loaded vessel back to its resting state (assembled, no cutaway, no x-ray, nothing selected) without
   * rebuilding it, so a parked Studio can open again with no new buffers or programs. Returns null while no vessel is loaded.
   */
  reset(aspect?: number): KliInspectionState | null;
  /** True while the vessel with this id, or the one that an alias of it stands for, is built and loaded (shown or parked). */
  holds(id: InspectableKliId): boolean;
  /**
   * Hide the stage and keep the loaded vessel with its buffers, textures and programs, for the next time that the
   * Studio opens. The vessel is put back to rest first (see `reset`), and a second vessel shown for comparison is freed.
   * `reset()` shows the same vessel again with nothing new to build. `load()` of any vessel frees this one.
   */
  park(): void;
  getCameraPreset(aspect?: number, explodeFactor?: number): KliCameraPreset;
  pickPart(ndcX: number, ndcY: number, camera: THREE.Camera): string | null;
  setExplode(t: number): void;
  setCutaway(axis: CutawayAxis, normalizedPos: number, flip?: boolean): void;
  setXray(on: boolean): void;
  setTurntable(on: boolean): void;
  setViewportBottomFraction(fraction: number): void;
  selectPart(partId: string | null): { target: THREE.Vector3; distance: number } | null;
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Vessel Catalog & Halachic Parts Data (EN & 100% Pure Hebrew)
// ---------------------------------------------------------------------------

export const INSPECTABLE_KEILIM: readonly InspectableKliMeta[] = [
  {
    id: 'aron_habris',
    sourceId: 'aron_habris',
    title: { en: 'Aron HaBris · Ark of the Covenant', he: 'ארון הברית' },
    shortTitle: { en: 'Aron HaBris', he: 'ארון הברית' },
    subtitle: {
      en: 'Triple-nested gold & acacia ark with Kapores, Cheruvim, Luchos & Sefer Torah',
      he: 'שלושה ארונות זה בתוך זה, כפורת, כרובים, לוחות הברית וספר התורה',
    },
    measure: {
      en: '2½ × 1½ × 1½ amos · 120 × 72 × 72 cm (1:1 scale)',
      he: '2.5 × 1.5 × 1.5 אמות · 120 × 72 × 72 ס״מ (קנה מידה מלא)',
    },
    summary: {
      en: 'Betzalel crafted three nested chests (Yoma 72b): pure gold inside and out encasing the acacia wood core, holding the Whole and Broken Luchos and Moshe’s Sefer Torah beneath the Cheruvim.',
      he: 'בצלאל עשה שלושה ארונות זה בתוך זה (יומא ע״ב ע״ב): ארון זהב חיצוני, ארון עצי שיטים באמצע וארון זהב פנימי, ובתוכו לוחות ושברי לוחות וספר תורה תחת כנפי הכרובים.',
    },
    citation: {
      en: 'Shemos 25:10–22 · Yoma 72b · Bava Basra 14a · Beis HaBechirah 4:1',
      he: 'שמות כ״ה, י׳–כ״ב · יומא ע״ב ע״ב · בבא בתרא י״ד ע״א · הלכות בית הבחירה ד׳, א׳',
    },
  },
  {
    id: 'solomon_cheruvim',
    sourceId: 'solomon_cheruvim',
    title: { en: 'Solomon’s Great Olivewood Cheruvim', he: 'כרובי שלמה מעצי שמן' },
    shortTitle: { en: 'Solomon’s Cheruvim', he: 'כרובי שלמה' },
    subtitle: {
      en: 'Ten-amah olivewood Cheruv overlaid in pure gold with two five-amah outstretched wings',
      he: 'כרוב בגובה עשר אמות מעצי שמן מצופה זהב טהור ומוטת כנפיים של עשר אמות',
    },
    measure: {
      en: '10 amos tall · 10 amos wingspan · 4.8 × 4.8 m (studio scale 1:4.2)',
      he: 'גובה 10 אמות · מוטת כנפיים 10 אמות · 4.8 × 4.8 מ׳ (דגם מוקטן לתצוגה)',
    },
    summary: {
      en: 'King Shlomo carved two monumental Cheruvim of olivewood (Atzei Shemen) and overlaid them completely in pure gold (I Melachim 6:23–28). Standing barefoot on the Devir floor facing the House (II Divrei HaYamim 3:13), their wings spanned the entire twenty-amah width of Kodesh HaKodashim.',
      he: 'שלמה המלך עשה בדביר שני כרובים מעצי שמן בגובה עשר אמות וציפם זהב טהור (מלכים א׳ ו׳, כ״ג–כ״ח). עומדים על רגליהם ופניהם לבית (דברי הימים ב׳ ג׳, י״ג), וכנפיהם פרושות לכל עשרים אמות רוחב קודש הקודשים.',
    },
    citation: {
      en: 'I Melachim 6:23–28, 8:6–7 · II Divrei HaYamim 3:10–13 · Bava Basra 99a',
      he: 'מלכים א׳ ו׳, כ״ג–כ״ח; ח׳, ו׳–ז׳ · דברי הימים ב׳ ג׳, י׳–י״ג · בבא בתרא צ״ט ע״א',
    },
  },
  {
    id: 'menorah',
    sourceId: 'menorah',
    title: { en: 'Menorah · Golden Lampstand', he: 'מנורת הזהב' },
    shortTitle: { en: 'Menorah', he: 'המנורה' },
    subtitle: {
      en: 'Single hammered kikar of pure gold with 22 goblets, 11 knops & 9 flowers',
      he: 'מקשה אחת מכיכר זהב טהור עם 22 גביעים, 11 כפתורים ו־9 פרחים',
    },
    measure: {
      en: '18 tefachim (3 amos) tall · 144 cm (1:1 scale)',
      he: 'גובה 18 טפחים (3 אמות) · 144 ס״מ (קנה מידה מלא)',
    },
    summary: {
      en: 'Beaten from one solid talent of pure gold with six straight diagonal branches (Rambam, Menachos 3:7), seven oil lamps angled toward the central Ner HaMa’aravi, and the three-step Even HaMa’alos.',
      he: 'מקשה אחת מכיכר זהב טהור, שישה קנים אלכסוניים ישרים (רמב״ם מנחות ג׳, ז׳), שבעה נרות הפונים אל הנר המערבי, ואבן המעלות בת שלוש מדרגות.',
    },
    citation: {
      en: 'Shemos 25:31–40 · Menachos 28b–29a · Beis HaBechirah 3:1–12',
      he: 'שמות כ״ה, ל״א–מ׳ · מנחות כ״ח ע״ב–כ״ט ע״א · הלכות בית הבחירה ג׳, א׳–י״ב',
    },
  },
  {
    id: 'shulchan',
    sourceId: 'shulchan',
    title: { en: 'Shulchan & Lechem HaPanim', he: 'שולחן לחם הפנים' },
    shortTitle: { en: 'Shulchan', he: 'השולחן' },
    subtitle: {
      en: 'Gold-clad acacia table with 4 Senifim, 28 ventilation Kanim, 12 loaves & frankincense',
      he: 'שולחן עצי שיטים מצופה זהב, 4 סניפים, 28 קנים, 12 חלות ו־2 בזיכי לבונה',
    },
    measure: {
      en: '2 × 1 × 1½ amos · 96 × 48 × 72 cm (1:1 scale)',
      he: '2 × 1 × 1.5 אמות · 96 × 48 × 72 ס״מ (קנה מידה מלא)',
    },
    summary: {
      en: 'Stands on the north side of the Heichal bearing two six-loaf stacks of folded Lechem HaPanim separated by 28 split golden reeds for air circulation, with two bowls of frankincense standing on the table beside the stacks.',
      he: 'עומד בצפון ההיכל ועליו שתי מערכות של שש חלות לחם הפנים, מופרדות ב־28 קנים חלולים לאוורור, ובצד המערכות עומדים על השולחן שני בזיכי לבונה זכה.',
    },
    citation: {
      en: 'Shemos 25:23–30 · Vayikra 24:5–9 · Menachos 94b–97a · Beis HaBechirah 3:12–16',
      he: 'שמות כ״ה, כ״ג–ל׳ · ויקרא כ״ד, ה׳–ט׳ · מנחות צ״ד ע״ב–צ״ז ע״א · בית הבחירה ג׳, י״ב–ט״ז',
    },
  },
  {
    id: 'mizbeach_hazahav',
    sourceId: 'mizbeach_hazahav',
    title: { en: 'Mizbeach HaZahav · Incense Altar', he: 'מזבח הזהב · מזבח הקטורת' },
    shortTitle: { en: 'Incense Altar', he: 'מזבח הזהב' },
    subtitle: {
      en: 'Acacia wood core overlaid with pure gold, crown molding, four horns & Ketores hearth',
      he: 'ליבת עצי שיטים מצופה זהב טהור, זר זהב, ארבע קרנות וגג הקטורת',
    },
    measure: {
      en: '1 × 1 × 2 amos · 48 × 48 × 96 cm (1:1 scale)',
      he: '1 × 1 × 2 אמות · 48 × 48 × 96 ס״מ (קנה מידה מלא)',
    },
    summary: {
      en: 'Square acacia wood altar overlaid completely in pure gold — including its top hearth (Gag) — for the twice-daily Ketores incense offering inside the Heichal.',
      he: 'מזבח רבוע מעצי שיטים המצופה כולו זהב טהור — כולל גגו — להקטרת קטורת הסמים שחרית ובין הערביים בתוך ההיכל.',
    },
    citation: {
      en: 'Shemos 30:1–10 · Yoma 33b · Beis HaBechirah 3:17',
      he: 'שמות ל׳, א׳–י׳ · יומא ל״ג ע״ב · הלכות בית הבחירה ג׳, י״ז',
    },
  },
  {
    id: 'kiyor',
    sourceId: 'kiyor',
    title: { en: 'Kiyor, Kano & Ben Katin’s Muchni', he: 'הכיור, כנו והמוכני' },
    shortTitle: { en: 'Kiyor', he: 'הכיור' },
    subtitle: {
      en: 'Copper laver forged from the mirrors of the Tzov’os with 12 spouts & Ben Katin’s Muchni',
      he: 'כיור נחושת ממראות הצובאות עם 12 דדים וגלגל המוכני של בן קטין',
    },
    measure: {
      en: 'Illustrative · Basin ~4 × 2 amos · Wheel 3½ amos (1:1 scale)',
      he: 'להמחשה · אגן כ־4 × 2 אמות · גלגל 3.5 אמות (קנה מידה מלא)',
    },
    summary: {
      en: 'Between the Ulam and Outer Altar, twelve bronze spouts allowed twelve Kohanim to sanctify hands and feet simultaneously, while the Muchni, a mechanism that was not itself holy, kept its water fit overnight (Beis HaBechirah 3:18). The Torah specifies the bronze basin and stand without prescribing dimensions or ornament; pedestal options follow the two readings in Tosafos (Zevachim 22a), and exact contours are illustrative.',
      he: 'בין האולם ולמזבח, שנים עשר דדי נחושת איפשרו לשנים עשר כהנים לקדש ידיהם ורגליהם כאחד, והמוכני, שלא היה קודש, שמר שלא ייפסלו מימיו בלינה (בית הבחירה ג׳, י״ח). התורה מצווה על הכיור וכנו מבלי לפרש מידות או עיטור; אפשרויות הכן עוקבות אחר שני הפירושים בתוספות (זבחים כ״ב ע״א), והמתאר המדויק להמחשה.',
    },
    citation: {
      en: 'Shemos 30:18–21, 38:8 · Tosafos, Zevachim 22a · Yoma 3:10, 37a · Beis HaBechirah 3:18',
      he: 'שמות ל׳, י״ח–כ״א; ל״ח, ח׳ · תוספות זבחים כ״ב ע״א · יומא ג׳, י׳; ל״ז ע״א · הלכות בית הבחירה ג׳, י״ח',
    },
  },
  {
    id: 'mizbeach_haolah',
    sourceId: 'mizbeach_haolah',
    title: { en: 'Mizbeach HaOlah · Outer Altar', he: 'מזבח העולה והכבש' },
    shortTitle: { en: 'Outer Altar', he: 'מזבח העולה' },
    subtitle: {
      en: 'Stepped whole-stone altar (Yesod, Sovev, Ma’arachah, Karnos), Tapuach & 32-amah Kevesh',
      he: 'מזבח אבנים שלמות (יסוד, סובב, מערכה וקרנות), התפוח והכבש הדרומי',
    },
    measure: {
      en: '32 × 32 amos · 15.36 × 15.36 m · 58 tefachim high (studio scale 1:6.9)',
      he: '32 × 32 אמות · 15.36 × 15.36 מ׳ · גובה 58 טפחים (דגם מוקטן לתצוגה)',
    },
    summary: {
      en: 'Built of whole unhewn stones bonded in lime, pitch and molten lead without iron. Three stepped tiers rise to the four hollow Karnos, three sacred fires, and the 32-amah southern ramp.',
      he: 'בנוי מאבנים שלמות שלא הונף עליהן ברזל, יצוקות בסיד, זפת וקוניא. שלוש מדרגות עולות אל ארבע הקרנות החלולות, שלוש המערכות והכבש הדרומי בן 32 אמות.',
    },
    citation: {
      en: 'Yechezkel 43:13–17 · Middos 3:1–4 · Zevachim 54a · Beis HaBechirah 2:5–16',
      he: 'יחזקאל מ״ג, י״ג–י״ז · מידות ג׳, א׳–ד׳ · זבחים נ״ד ע״א · הלכות בית הבחירה ב׳, ה׳–ט״ז',
    },
  },
  {
    id: 'yam_shel_shlomo', sourceId: 'rishon_yam_shel_shlomo',
    title: { en: 'Yam shel Shlomo', he: 'ים של שלמה' },
    shortTitle: { en: 'Molten Sea', he: 'ים של שלמה' },
    subtitle: { en: 'The bronze Sea of the First Beis HaMikdash', he: 'ים הנחושת של בית המקדש הראשון' },
    measure: { en: '10 amos across · 5 high · 1 tefach thick', he: 'קוטר עשר אמות · גובה חמש אמות · עובי טפח' },
    summary: {
      en: 'The Kohanim washed in the Sea. Follow the square lower three amos up to the round upper two, then count the four trios of oxen beneath.',
      he: 'הים שימש לרחיצת הכהנים. שלוש אמותיו התחתונות מרובעות ושתיים העליונות עגולות. תחתיו ארבע שלשות בקר.',
    },
    citation: { en: 'I Melachim 7:23–26 · II Divrei HaYamim 4:2–6 · Eruvin 14b', he: 'מלכים א׳ ז׳, כ״ג–כ״ו · דברי הימים ב׳ ד׳, ב׳–ו׳ · עירובין י״ד ע״ב' },
  },
  {
    id: 'bigdei_kehunah', sourceId: 'kohen_gadol',
    title: { en: 'Bigdei Kehunah', he: 'בגדי כהונה' },
    shortTitle: { en: 'Vestments', he: 'בגדי כהונה' },
    subtitle: { en: 'The eight Bigdei Zahav of the Kohen Gadol', he: 'שמונת בגדי הזהב של הכהן הגדול' },
    measure: { en: 'Four basic garments · four added garments', he: 'ארבעה בגדים ועוד ארבעה לכהן הגדול' },
    summary: {
      en: 'The Kohen Gadol adds the Me’il, Ephod, Choshen and Tzitz to the four basic garments. Use X-Ray to look between the folds of the Choshen.',
      he: 'על ארבעת הבגדים מוסיף הכהן הגדול מעיל, אפוד, חושן וציץ. פתחו את מצב השקיפות כדי להביט בין כפלי החושן.',
    },
    citation: { en: 'Shemos 28 · Yoma 7:5 · Yoma 71b–72a · Klei HaMikdash 8–9', he: 'שמות כ״ח · יומא ז׳, ה׳ · יומא ע״א ע״ב–ע״ב ע״א · כלי המקדש ח׳–ט׳' },
  },
  {
    id: 'chatzotzros_instruments', sourceId: 'musical_instruments',
    title: { en: 'Chatzotzros & Instruments', he: 'חצוצרות וכלי שיר' },
    shortTitle: { en: 'Instruments', he: 'כלי שיר' },
    subtitle: { en: 'Silver trumpets, Levi’im orchestra (Kinnor, Nevel, Chalil, Tziltzal) and shofar', he: 'חצוצרות הכסף, תזמורת הלויים (כינור, נבל, חליל, צלצל) והשופר' },
    measure: { en: 'Chatzotzros 2–120 · Kinnor 9+ · Nevel 2–6 · Chalil 2–12 · Tziltzal 1', he: 'חצוצרות 2–120 · כינור 9+ · נבל 2–6 · חליל 2–12 · צלצל 1' },
    summary: {
      en: 'Mishnah and Rambam orchestra counts (Arachin 2:3–5, 13b; Sukkah 51a; Klei HaMikdash 3:3–6): 2–120 silver Chatzotzros, 9 to unlimited 7-string Kinnoros, 2–6 Nevalim (shown with 12 strings after Josephus, Ant. 7.12.3; Chazal & Rambam do not assign 12 strings), 1 copper Tziltzal, and 2–12 reed Chalilim on the 12 festive days each year, alongside the ibex-horn Shofar.',
      he: 'מניין כלי השיר לפי המשנה והרמב״ם (ערכין ב׳, ג׳–ה׳ וי״ג ע״ב; סוכה נ״א ע״א; כלי המקדש ג׳, ג׳–ו׳): 2–120 חצוצרות כסף, 9 ומעלה כינורות בני 7 נימים, 2–6 נבלים (מוצגים ב־12 מיתרים על פי יוסף בן מתתיהו, קדמוניות ז׳, י״ב, ג׳; חז״ל והרמב״ם אינם קובעים 12 מיתרים), צלצל נחושת יחיד ו־2–12 חלילי קנה ב־12 ימי חג בשנה, לצד שופר היעל.',
    },
    citation: { en: 'Bamidbar 10:2, 8 · Arachin 2:3–6, 13b · Sukkah 51a · Klei HaMikdash 3:3–6 · Josephus Ant. 7.12.3', he: 'במדבר י׳, ב׳ וח׳ · ערכין ב׳, ג׳–ו׳ וי״ג ע״ב · סוכה נ״א ע״א · כלי המקדש ג׳, ג׳–ו׳ · יוסף בן מתתיהו קדמוניות ז׳, י״ב, ג׳' },
  },
  {
    id: 'ketores_machtah', sourceId: 'avodah_ketores',
    title: { en: 'Machtah, Kaf, Mezarek & Machavas', he: 'מחתה, כף, מזרק ומחבת' },
    shortTitle: { en: 'Ketores & Service', he: 'כלי הקטורת והשרת' },
    subtitle: { en: 'Gold vs. silver Machtah, pointed-bottom Mizrak, Kaf & Machavas cross-link', he: 'מחתת זהב מול מחתת כסף, מזרק חד־תחתית, כף והקשר למחבת' },
    measure: { en: 'Gold 3 kav · silver 4 kav · pointed Mizrak', he: 'זהב 3 קבין · כסף 4 קבין · מזרק מחודד' },
    summary: {
      en: 'Compare the golden Machtah (3 kav), heavy and pale on every day and thin and red on Yom Kippur, with the silver coal pan of every day (4 kav), the pointed-bottom Mizrak resting upright only in its display cradle (so blood never congeals, Pesachim 64a–b), the incense Kaf and Bezech, and the reference Machavas griddle linked to the Chavitin Pans exhibit.',
      he: 'השוו בין מחתת הזהב (3 קבין), שהייתה כבדה וירוקה בכל יום ודקה ואדומה ביום הכיפורים, למחתת הכסף של כל יום (4 קבין), המזרק מחודד־התחתית הניצב רק במעמד התצוגה (שלא ייקרש הדם, פסחים ס״ד ע״א–ע״ב), כף הקטורת והבזך, ומחבת ההתייחסות המקשרת לתצוגת חביתי כהן גדול.',
    },
    citation: { en: 'Pesachim 64a–b · Yoma 43b–47a · Menachos 50b · Beis HaBechirah 1:18–19', he: 'פסחים ס״ד ע״א–ע״ב · יומא מ״ג ע״ב–מ״ז ע״א · מנחות נ׳ ע״ב · בית הבחירה א׳, י״ח–י״ט' },
  },
  ...EXTRA_ARCH_KEILIM_IDS.map((id) => EXTRA_ARCH_KEILIM_META[id]),
  ...EXTRA_SERVICE_KEILIM_IDS.map((id) => EXTRA_SERVICE_KEILIM_META[id]),
  ...EXTRA_SPECIALIST_KEILIM_IDS.map((id) => EXTRA_SPECIALIST_KEILIM_META[id]),
  ...ARCHAEOLOGY_KEILIM_IDS.map((id) => ARCHAEOLOGY_KEILIM_META[id]),
];

export const INSPECTABLE_KLI_IDS: ReadonlySet<string> = new Set(INSPECTABLE_KEILIM.map((k) => k.id));

// The stones and their colours stay in place (Shemos 28:17–21). Read each row from the viewer's right.
const CHOSHEN_STONES = [
  ['Odem', 'אדם', 0xa82028], ['Pitdah', 'פטדה', 0x8da838], ['Barekes', 'ברקת', 0x247a4c],
  ['Nofech', 'נפך', 0x287c82], ['Sapir', 'ספיר', 0x1e3c8c], ['Yahalom', 'יהלום', 0xdce3eb],
  ['Leshem', 'לשם', 0xc97828], ['Shevo', 'שבו', 0x8c7d6e], ['Achlamah', 'אחלמה', 0x6c3b8c],
  ['Tarshish', 'תרשיש', 0x429ca8], ['Shoham', 'שהם', 0x3c4045], ['Yashfeh', 'ישפה', 0x9c563a],
] as const;
const TRIBE_EN = {
  ראובן: 'Reuven', שמעון: 'Shimon', לוי: 'Levi', יהודה: 'Yehudah', דן: 'Dan', נפתלי: 'Naftali',
  גד: 'Gad', אשר: 'Asher', יששכר: 'Yissachar', זבולן: 'Zevulun', יוסף: 'Yosef', בנימין: 'Binyamin',
} as const;
// Shemos Rabbah 38:9 gives the order here (Naftali on Shevo, Gad on Achlamah). We compare order alone,
// keeping the spelling יוסף on both Choshen readings. The Ephod follows its own inscription below.
const CHOSHEN_ORDERS = {
  rambam_birth_order: ['ראובן', 'שמעון', 'לוי', 'יהודה', 'דן', 'נפתלי', 'גד', 'אשר', 'יששכר', 'זבולן', 'יוסף', 'בנימין'],
  midrash_leah_first: ['ראובן', 'שמעון', 'לוי', 'יהודה', 'יששכר', 'זבולן', 'דן', 'נפתלי', 'גד', 'אשר', 'יוסף', 'בנימין'],
} as const;

function choshenReading({ choshenTribeOrder, choshenUrimMode }: Pick<ShittahOptions, 'choshenTribeOrder' | 'choshenUrimMode'>) {
  const tribes = CHOSHEN_ORDERS[choshenTribeOrder];
  const birth = choshenTribeOrder === 'rambam_birth_order';
  const glow = choshenUrimMode === 'rashi_yeshurun_glow';
  const fathers = ['אברהם יצחק', 'ויעקב'];
  const closing = glow ? 'שבטי ישורון' : 'שבטי יה';
  const stones = CHOSHEN_STONES.map(([en, he, color], i) => {
    const tribe = tribes[i]!;
    const names = i === 0 ? [...fathers, tribe] : i === 11 ? [tribe, closing] : [tribe];
    return { color, names, en: `${en} (${TRIBE_EN[tribe]})`, he: `${he} (${tribe})` };
  });
  const rows = (lang: 'en' | 'he') => [0, 3, 6, 9].map((i) => stones.slice(i, i + 3).map((s) => s[lang]).join(', ')).join('. ');
  const card = {
    detail: {
      en: `${birth ? 'In birth order' : 'With Leah’s sons first'}, from right to left. ${rows('en')}. Above Reuven are Avraham, Yitzchak and Yaakov. Below Binyamin is “${glow ? 'Shivtei Yeshurun' : 'Shivtei Yah'}”. These additions complete the Hebrew alphabet. The ${glow ? 'glow' : 'relief'} illustrates how the letters of an answer ${glow ? 'shone' : 'stood out'}.`,
      he: `${birth ? 'כסדר לידתם' : 'בני לאה תחילה'}, מימין לשמאל. ${rows('he')}. מעל ראובן חקוקים ״${fathers.join(' ')}״ ומתחת לבנימין ״${closing}״. כך נשלמות כל אותיות האלף־בית. ${glow ? 'האור ממחיש כיצד האירו אותיות התשובה' : 'התבליט ממחיש כיצד בלטו אותיות התשובה'}.`,
    },
    citation: {
      en: `Shemos 28:17–21 · ${birth ? 'Rashi on Shemos 28:10, 21' : 'Shemos Rabbah 38:9'} · Rambam, Klei HaMikdash 9:7${glow ? ' · Yoma 73b · Ramban on Shemos 28:30' : ', 10:11'}`,
      he: `שמות כח, יז–כא · ${birth ? 'רש״י על שמות כח, י וכא' : 'שמות רבה לח, ט'} · רמב״ם הלכות כלי המקדש ט, ז${glow ? ' · יומא עג ע״ב · רמב״ן על שמות כח, ל' : ' וכן י, יא'}`,
    },
  };
  return { stones, card, glow };
}

const PARTS_BY_KLI: Readonly<Record<BaseKliId, readonly KliPartInfo[]>> = {
  aron_habris: [
    {
      id: 'outer_gold',
      name: { en: 'Outer Gold Ark (Aron Chitzon)', he: 'ארון הזהב החיצון' },
      measure: { en: '2½ × 1½ × 1½ amos · 120 × 72 × 72 cm', he: '2.5 × 1.5 × 1.5 אמות · 120 × 72 × 72 ס״מ' },
      detail: {
        en: 'Pure hammered gold outer box bearing recessed chased panels, the Zer Zahav crown molding symbolizing the Crown of Torah, and four cast corner rings (Taba’os) for the poles.',
        he: 'תיבת הזהב החיצונית מזהב טהור, מעוטרת בפיתוחי רוזטות, זר זהב סביב המסמל כתר תורה, וארבע טבעות זהב יצוקות לבדים.',
      },
      citation: { en: 'Shemos 25:11–12 · Yoma 72b', he: 'שמות כ״ה, י״א–י״ב · יומא ע״ב ע״ב' },
      explodeOffset: [0, 0, 0],
      xrayShell: true,
    },
    {
      id: 'acacia_core',
      name: { en: 'Acacia Wood Core (Aron Etz Shittim)', he: 'ארון עצי השיטים הפנימי' },
      measure: { en: 'Nested wood chest · ~115 × 67 × 69 cm', he: 'ארון עץ שיטים משולב · כ־115 × 67 × 69 ס״מ' },
      detail: {
        en: 'Per Rabbi Yochanan (Yoma 72b), Betzalel built three separate boxes: he placed the acacia wood chest inside the outer gold chest, then nested the inner gold chest inside the wood.',
        he: 'כדברי רבי יוחנן (יומא ע״ב ע״ב), שלוש ארונות עשה בצלאל: נתן את ארון עצי השיטים בתוך ארון הזהב החיצון ואת ארון הזהב הפנימי בתוך העץ.',
      },
      citation: { en: 'Shemos 25:10 · Yoma 72b · Rashi', he: 'שמות כ״ה, י׳ · יומא ע״ב ע״ב · רש״י' },
      explodeOffset: [0, 0.96, 0],
      xrayShell: true,
    },
    {
      id: 'inner_gold',
      name: { en: 'Inner Gold Ark (Aron Pnimi)', he: 'ארון הזהב הפנימי' },
      measure: { en: 'Pure gold lining · ~110 × 62 × 67 cm', he: 'ציפוי זהב פנימי · כ־110 × 62 × 67 ס״מ' },
      detail: {
        en: 'Pure gold inner chest whose rim rises slightly above and caps the acacia wood edge — teaching that a Torah scholar’s inner integrity must match their outer appearance (tocho k’varo).',
        he: 'ארון הזהב הפנימי ששפתו עולה ומצפה את שפת העץ — ללמד שתלמיד חכם צריך שיהא תוכו כברו.',
      },
      citation: { en: 'Shemos 25:11 · Yoma 72b', he: 'שמות כ״ה, י״א · יומא ע״ב ע״ב' },
      explodeOffset: [0, 1.76, 0],
      xrayShell: true,
    },
    {
      id: 'poles',
      name: { en: 'Carrying Poles (Badim)', he: 'בדי הארון' },
      measure: { en: 'Acacia clad in gold · span 10 amos in Devir', he: 'עצי שיטים מצופי זהב · אורך 10 אמות בדביר' },
      detail: {
        en: 'Two gold-overlaid acacia poles permanently locked in the four rings (lo yasuru mimenu — never removed, remaining seated in the outer gold rings even in Exploded View), pressing visibly into the Paroches (Yoma 54a). Shittah variant switches between Rashi’s mounting on the two 1½-amah narrow ends at the upper corners (so the 2½-amah length spans between the poles; Menachos 98a–b, Rashi on Shemos 25:12) and Ramban’s mounting along the two 2½-amah long sides at the lower feet corners (Ramban on Shemos 25:12).',
        he: 'שני בדי עצי שיטים מצופי זהב הנתונים תמיד בטבעות (לא יסורו ממנו — ולכן נשארים נעוצים בטבעות ארון הזהב החיצון גם בתצוגה המפורקת) ובולטים בפרוכת (יומא נ״ד ע״א). שיטות הראשונים חלוקות במיקום הטבעות: לפי רש״י על שני צדי הרוחב (אמה ומחצה) בזוויות העליונות, כך שאורך הארון (שתי אמות ומחצה) מפסיק בין הבדים (מנחות צ״ח ע״א–ע״ב; רש״י על שמות כ״ה, י״ב), ולפי הרמב״ן לאורך שתי צלעות האורך (שתי אמות ומחצה) בזוויות התחתונות (רמב״ן על שמות כ״ה, י״ב).',
      },
      citation: { en: 'Shemos 25:12–15 · Yoma 54a · Menachos 98a–b · Beis HaBechirah 4:1', he: 'שמות כ״ה, י״ב–ט״ו · יומא נ״ד ע״א · מנחות צ״ח ע״א–ע״ב · בית הבחירה ד׳, א׳' },
      explodeOffset: [0, 0, 0],
    },
    {
      id: 'luchos',
      name: { en: 'Tablets of the Covenant (Luchos & Shivrei Luchos)', he: 'לוחות הברית ושברי הלוחות' },
      measure: { en: 'Each 6 × 6 × 3 tefachim · 48 × 48 × 24 cm', he: 'כל לוח 6 × 6 × 3 טפחים · 48 × 48 × 24 ס״מ' },
      detail: {
        en: 'Both the Whole Second Tablets carved of heavenly sapphire-stone (Sapir) and the Broken First Tablets (Shivrei Luchos) rested together inside the Ark — honoring both intact and weathered wisdom.',
        he: 'הלוחות השלמים השניים החצובים מספיר ושברי הלוחות הראשונים מונחים יחד בתוך הארון — ללמד שמכבדים זקן ששכח תלמודו מחמת אונסו.',
      },
      citation: { en: 'Devarim 10:1–5 · Bava Basra 14a · Berachos 8b', he: 'דברים י׳, א׳–ה׳ · בבא בתרא י״ד ע״א · ברכות ח׳ ע״ב' },
      explodeOffset: [0, 2.51, 0],
    },
    {
      id: 'sefer_torah',
      name: { en: 'Moshe’s Sefer Torah Scroll', he: 'ספר התורה שכתב משה' },
      measure: { en: 'Length 6 tefachim (1 amah) · diameter 2 tefachim', he: 'אורך 6 טפחים (אמה) · קוטר 2 טפחים' },
      detail: {
        en: 'This model follows Rabbi Meir, who places Moshe’s 6-tefach Sefer Torah inside the Aron in the 2-tefach bay beside the Luchos, oriented across the Ark’s width (Bava Basra 14a & Rashi). Rabbi Yehudah measures the Aron with a five-tefach amah and places the scroll outside on a projecting shelf (Bava Basra 14a–b).',
        he: 'בדגם מונח ספר התורה בן ששת הטפחים שכתב משה רבנו בתוך הארון ברווח שני הטפחים לצד הלוחות, ואורכו לרוחב הארון, כדעת רבי מאיר (בבא בתרא י״ד ע״א ורש״י שם). רבי יהודה מודד את הארון באמה בת חמישה טפחים ולדעתו הספר מונח מבחוץ על דף הבולט מן הארון (בבא בתרא י״ד ע״א–ע״ב).',
      },
      citation: { en: 'Devarim 31:26 · Bava Basra 14a–b', he: 'דברים ל״א, כ״ו · בבא בתרא י״ד ע״א–ע״ב' },
      explodeOffset: [0, 2.90, 0],
    },
    {
      id: 'kapores',
      name: { en: 'Pure Gold Cover (Kapores)', he: 'הכפורת מזהב טהור' },
      measure: { en: '2½ × 1½ amos × 1 tefach · 120 × 72 × 8 cm', he: '2.5 × 1.5 אמות × טפח · 120 × 72 × 8 ס״מ' },
      detail: {
        en: 'A solid slab of pure gold one handbreadth (tefach) thick resting cleanly over the Ark’s rim without hinges, forming one continuous hammered ingot (Mikshah) with the two Cheruvim — they rise together in Exploded View to preserve that halachic unity.',
        he: 'לוח שלם מזהב טהור בעובי טפח אחד המכסה את הארון מלמעלה ועשוי מקשה אחת עם שני הכרובים — לכן הם מתרוממים יחד כגוש אחד בתצוגה המפורקת.',
      },
      citation: { en: 'Shemos 25:17–18 · Sukkah 5a', he: 'שמות כ״ה, י״ז–י״ח · סוכה ה׳ ע״א' },
      explodeOffset: [0, 2.53, 0],
    },
    {
      id: 'cheruvim',
      name: { en: 'Two Beaten-Gold Cheruvim (Mikshah)', he: 'שני הכרובים מזהב מקשה' },
      measure: { en: '10 tefachim tall · 10 tefachim clear space under wings · 80 cm', he: 'גובה 10 טפחים · חלל 10 טפחים תחת הכנפיים · 80 ס״מ' },
      detail: {
        en: 'Hammered integrally from both ends of the Kapores as one solid piece of gold (Mikshah, Shemos 25:18) — remaining joined to the cover in Exploded View. Their youthful faces look toward each other (Sukkah 5b; Shemos 25:20), and their wings spread upward to shelter the Kapores.',
        he: 'מעשה מקשה משני קצות הכפורת (שמות כ״ה, י״ח), ולכן נשארים מחוברים לכפורת גם בתצוגה המפורקת. פניהם פני תינוק (סוכה ה׳ ע״ב) ופונים איש אל אחיו, וכנפיהם פרושות למעלה וסוככות על הכפורת (שמות כ״ה, כ׳).',
      },
      citation: { en: 'Shemos 25:18–20 · Sukkah 5b · Bava Basra 99a', he: 'שמות כ״ה, י״ח–כ׳ · סוכה ה׳ ע״ב · בבא בתרא צ״ט ע״א' },
      explodeOffset: [0, 2.53, 0],
    },
    {
      id: 'tzintzenes_haman',
      name: { en: 'Jar of Manna (Tzintzenes HaMan)', he: 'צנצנת המן' },
      measure: { en: 'Holds 1 Omer (~2.2 L) · height ~46 cm', he: 'מכילה עומר מן · גובה כ־46 ס״מ' },
      detail: {
        en: 'Preserved jar holding an exact Omer of heavenly Manna placed before the Ark as eternal testimony to Israel’s sustenance in the wilderness, later concealed with the Ark by King Yoshiyahu.',
        he: 'צנצנת ובה מלא העומר מן שהונחה לפני העדות למשמרת לדורות, ונגנזה עם הארון על ידי יאשיהו המלך.',
      },
      citation: { en: 'Shemos 16:32–34 · Yoma 52b · Beis HaBechirah 4:1', he: 'שמות ט״ז, ל״ב–ל״ד · יומא נ״ב ע״ב · בית הבחירה ד׳, א׳' },
      explodeOffset: [0.55, 0.02, 0],
    },
    {
      id: 'mateh_aharon',
      name: { en: 'Aharon’s Blossoming Staff (Mateh Aharon)', he: 'מטה אהרן הפורח' },
      measure: { en: 'Almond wood with blossoms & ripe almonds', he: 'עץ שקד עם פרחים ושקדים בשלים' },
      detail: {
        en: 'Aharon HaKohen’s staff that miraculously sprouted buds, pink-white blossoms, and ripe almonds overnight to affirm the eternal Kehunah, preserved before the Ark.',
        he: 'מטה אהרן הכהן שפרח בן לילה והוציא פרח וציץ ויגמול שקדים לאות על כהונת עולם, ונשמר לפני העדות.',
      },
      citation: { en: 'Bamidbar 17:23–25 · Yoma 52b · Beis HaBechirah 4:1', he: 'במדבר י״ז, כ״ג–כ״ה · יומא נ״ב ע״ב · בית הבחירה ד׳, א׳' },
      explodeOffset: [0.55, 0.02, 0],
    },
    {
      id: 'shemen_hamishchah_flask',
      name: { en: 'Anointing Oil Flask (Tzlachis Shemen HaMishchah)', he: 'צלוחית שמן המשחה' },
      measure: { en: '12 log miraculous oil · flask form illustrative', he: '12 לוג שמן פלאי · צורת הצלוחית להמחשה' },
      detail: {
        en: 'Flask holding the sacred anointing oil prepared by Moshe Rabbeinu, placed before the Ark and concealed alongside it by King Yoshiyahu (Kerisos 5b; Yoma 52b; Beis HaBechirah 4:1). The sources do not specify the flask’s material or profile; the cylindrical golden vessel shown here is a reconstruction.',
        he: 'הצלוחית ובה שמן המשחה שעשה משה רבנו, שהונחה לפני הארון ונגנזה עמו בימי יאשיהו המלך (כריתות ה׳ ע״ב; יומא נ״ב ע״ב; בית הבחירה ד׳, א׳). חומר הצלוחית וצורתה לא פורשו במקורות, והצורה הגלילית המוזהבת המוצגת כאן היא שחזור להמחשה.',
      },
      citation: { en: 'Shemos 30:22–33 · Kerisos 5b · Yoma 52b · Beis HaBechirah 4:1', he: 'שמות ל׳, כ״ב–ל״ג · כריתות ה׳ ע״ב · יומא נ״ב ע״ב · בית הבחירה ד׳, א׳' },
      explodeOffset: [0.55, 0.02, 0],
    },
    {
      id: 'argaz_plishtim',
      name: { en: 'Philistine Tribute Chest (Argaz Plishtim)', he: 'ארגז פלשתים' },
      measure: { en: 'Return chest beside the Aron · form illustrative', he: 'ארגז לצד הארון · העיצוב והחומרים להמחשה' },
      detail: {
        en: 'The chest sent beside the Ark by the Philistines holding their golden guilt-offering objects (I Shmuel 6:8). Chazal preserve a tradition that it was later concealed together with the Ark (Tosefta Sotah 13:1; Yoma 52b; Rashi on Yoma 52b). Scripture does not specify the chest’s materials or dimensions; the cedar-and-gold coffer shown here is a reconstruction.',
        he: 'הארגז ששלחו הפלשתים לצד הארון ובו כלי הזהב שהשיבו לו אשם (שמואל א׳ ו׳, ח׳). בחז״ל נמסר שנגנז לימים עם הארון (תוספתא סוטה י״ג, א׳; יומא נ״ב ע״ב; רש״י יומא נ״ב ע״ב). המקרא אינו מפרש את מידות הארגז וחומריו, ותיבת הארז והזהב המוצגת כאן היא שחזור להמחשה.',
      },
      citation: { en: 'I Shmuel 6:8 · Tosefta Sotah 13:1 · Yoma 52b', he: 'שמואל א׳ ו׳, ח׳ · תוספתא סוטה י״ג, א׳ · יומא נ״ב ע״ב' },
      explodeOffset: [0.55, 0.02, 0],
    },
  ],

  solomon_cheruvim: [
    {
      id: 'devir_floor',
      name: { en: 'Gilded Devir Floor & 10-Amah Span', he: 'רצפת הדביר ומידת עשר האמות' },
      measure: { en: '10 amos wide · half the 20-amah Devir breadth', he: 'רוחב 10 אמות · מחצית רוחב הדביר בן 20 האמות' },
      detail: {
        en: 'Each great Cheruv stood directly on the gold-overlaid cedar floor of Kodesh HaKodashim (II Divrei HaYamim 3:13), spanning ten amos from the Devir wall to the exact center where its inner wing met its companion.',
        he: 'כל כרוב עמד על רגליו על רצפת קודש הקודשים המצופה זהב (דברי הימים ב׳ ג׳, י״ג), ופרש כנפיו לאורך עשר אמות מקיר הדביר ועד למרכז הבית.',
      },
      citation: { en: 'I Melachim 6:27, 30 · II Divrei HaYamim 3:13', he: 'מלכים א׳ ו׳, כ״ז, ל׳ · דברי הימים ב׳ ג׳, י״ג' },
      explodeOffset: [0, 0, 0],
    },
    {
      id: 'olivewood_core',
      name: { en: 'Carved Olivewood Core (Atzei Shemen)', he: 'ליבת עצי השמן המגולפת' },
      measure: { en: '10 amos tall · 4.8 m · Atzei Shemen timber', he: 'גובה 10 אמות · 4.8 מ׳ · מגולף בעצי שמן' },
      detail: {
        en: 'Unlike the Kapores Cheruvim beaten from solid gold, King Shlomo sculpted these colossal Cheruvim from dense, aromatic olivewood (Atzei Shemen) before overlaying them with gold. Toggle X-Ray or Cutaway to inspect the carved wood core inside.',
        he: 'בניגוד לכרובי הכפורת העשויים זהב מקשה, שלמה המלך גילף את הכרובים הגדולים בעצי שמן לפני שציפם בזהב. הפעילו מצב שיקוף או חתך כדי לראות את ליבת העץ שבתוך הציפוי.',
      },
      citation: { en: 'I Melachim 6:23 · Radak & Rashi ad loc.', he: 'מלכים א׳ ו׳, כ״ג · רש״י ורד״ק שם' },
      explodeOffset: [0, 0, 0],
    },
    {
      id: 'gold_overlay',
      name: { en: 'Beaten-Gold Overlay Shell', he: 'ציפוי הזהב הטהור' },
      measure: { en: 'Continuous gold sheathing over all carved detail', he: 'ציפוי זהב רציף המיושר על המלאכה המגולפת' },
      detail: {
        en: '“And he overlaid the Cheruvim with gold” (I Melachim 6:28), hammered closely onto every contour of the carved olivewood figure facing eastward toward the Heichal (II Divrei HaYamim 3:13).',
        he: '״ויצף את הכרובים זהב״ (מלכים א׳ ו׳, כ״ח) — ציפוי זהב מיושר על כל פרטי הגילוף בעץ, כשהפנים פונות מזרחה אל ההיכל (דברי הימים ב׳ ג׳, י״ג).',
      },
      citation: { en: 'I Melachim 6:28 · II Divrei HaYamim 3:13', he: 'מלכים א׳ ו׳, כ״ח · דברי הימים ב׳ ג׳, י״ג' },
      explodeOffset: [0.85, 0.08, 0],
      xrayShell: true,
    },
    {
      id: 'wing_south',
      name: { en: 'Outer 5-Amah Wing (To Devir Wall)', he: 'הכנף החיצונית בת חמש האמות (אל הקיר)' },
      measure: { en: '5 amos long · 2.4 m · touches the Devir wall', he: 'אורך 5 אמות · 2.4 מ׳ · נוגעת בקיר הדביר' },
      detail: {
        en: 'Five amos from shoulder to tip (I Melachim 6:24), sweeping outward until the outermost feathers touch the gilded cedar wall of Kodesh HaKodashim.',
        he: 'חמש אמות מן הכתף ועד הקצה (מלכים א׳ ו׳, כ״ד), פרושה החוצה עד שקצה הכנף נוגע בקיר קודש הקודשים.',
      },
      citation: { en: 'I Melachim 6:24, 27', he: 'מלכים א׳ ו׳, כ״ד, כ״ז' },
      explodeOffset: [0, 0.2, 0.56],
      xrayShell: true,
    },
    {
      id: 'wing_north',
      name: { en: 'Inner 5-Amah Wing (Meeting at Center)', he: 'הכנף הפנימית בת חמש האמות (פוגשת באמצע הבית)' },
      measure: { en: '5 amos long · 2.4 m · meets companion Cheruv at center', he: 'אורך 5 אמות · 2.4 מ׳ · נוגעת בכנף הכרוב השני באמצע הבית' },
      detail: {
        en: 'The inner five-amah wing extends over the Aron HaBris and its poles, meeting the companion Cheruv’s wingtip precisely in the middle of the Devir (I Melachim 6:27, 8:7).',
        he: 'הכנף הפנימית בת חמש האמות סוככת מעל ארון הברית ובדיו ונוגעת בכנף הכרוב שכנגדה בדיוק באמצע הדביר (מלכים א׳ ו׳, כ״ז; ח׳, ז׳).',
      },
      citation: { en: 'I Melachim 6:27, 8:6–7', he: 'מלכים א׳ ו׳, כ״ז; ח׳, ו׳–ז׳' },
      explodeOffset: [0, 0.2, -0.56],
      xrayShell: true,
    },
  ],

  menorah: [
    {
      id: 'even_hamaalos',
      name: { en: 'Even HaMa’alos · Three-Step Stone & Tools', he: 'אבן המעלות וכלי ההטבה' },
      measure: { en: '3 marble steps · tongs, scoop & golden Kuz', he: '3 מדרגות שיש · מלקחיים, מחתה וכוז זהב' },
      detail: {
        en: 'A three-stepped stone stood before the Menorah. The Kohen stood on it to clear spent wicks and leftover oil into the golden Kuz (Tamid 3:9; Rambam Temidin uMusafin 3:17) and set his gold tongs (Melkachayim), scoop (Machtah) and Kuz on its second step.',
        he: 'אבן בת שלוש מעלות עמדה לפני המנורה ועליה עמד הכהן לפנות פתילות ישנות ושמן נותר אל כוז הזהב (תמיד ג׳, ט׳; רמב״ם תמידין ומוספין ג׳, י״ז), ועל המדרגה השנייה הניח את המלקחיים, המחתה והכוז.',
      },
      citation: { en: 'Shemos 25:38 · Tamid 3:9 · Beis HaBechirah 3:11 · Temidin uMusafin 3:17', he: 'שמות כ״ה, ל״ח · תמיד ג׳, ט׳ · בית הבחירה ג׳, י״א · תמידין ומוספין ג׳, י״ז' },
      explodeOffset: [0.38, 0, 0],
    },
    {
      id: 'menorah_base',
      name: { en: 'Base (Yerech) & Base Flower', he: 'ירך המנורה והפרח התחתון' },
      measure: { en: '3 tefachim tall · 24 cm', he: 'גובה 3 טפחים · 24 ס״מ' },
      detail: {
        en: 'The lowest three handbreadths anchor the Menorah above the ribbed chased bell and foundational almond flower (Perach). Shittah variant switches between Rambam’s three sculpted tripod legs (Beis HaBechirah 3:2, 10) and Rashi’s box-like pedestal Yerech with three descending legs (Rashi on Shemos 25:31; Baraisa d’Meleches HaMishkan).',
        he: 'שלושה טפחים תחתונים הנושאים את פעמון המנורה והפרח התחתון. שיטות הראשונים חלוקות בצורת הירך: לפי הרמב״ם שלוש רגליים מעוצבות (בית הבחירה ג׳, ב׳, י׳) ולפי רש״י (שמות כ״ה, ל״א; ברייתא דמלאכת המשכן) בסיס כמין תיבה ושלוש רגליים יוצאות הימנה למטה.',
      },
      citation: { en: 'Shemos 25:31 · Menachos 28b · Beis HaBechirah 3:2, 10 · Rashi', he: 'שמות כ״ה, ל״א · מנחות כ״ח ע״ב · בית הבחירה ג׳, ב׳, י׳ · רש״י' },
      explodeOffset: [0, 0, 0],
    },
    {
      id: 'menorah_shaft',
      name: { en: 'Central Shaft (Kaneh HaEmtza’i)', he: 'הקנה האמצעי וגביעיו' },
      measure: { en: '18 tefachim total · 4 goblets, 5 knops, 2 upper flowers', he: 'גובה 18 טפחים · 4 גביעים, 5 כפתורים ו־2 פרחים עליונים' },
      detail: {
        en: 'The vertical spine carries four upright conical almond-embossed goblets (Gevi’im, Rashi & Menachos 28b), five knops (Kaftorim) — three of which anchor the branch pairs — and two upper flowers. Switching Menorah Goblets to Rambam turns all twenty-two goblets downward.',
        he: 'הקנה המרכזי נושא ארבעה גביעים משוקדים זקופים כגביעי אלכסנדריה (רש״י ומנחות כ״ח ע״ב), חמישה כפתורים (שלושה מהם למוצא הקנים) ושני פרחים. במעבר לשיטת הרמב״ם פונים כל עשרים ושניים הגביעים כלפי מטה.',
      },
      citation: { en: 'Shemos 25:34–35 · Menachos 28b · Beis HaBechirah 3:9–10', he: 'שמות כ״ה, ל״ד–ל״ה · מנחות כ״ח ע״ב · בית הבחירה ג׳, ט׳–י׳' },
      explodeOffset: [0, 0, 0],
    },
    {
      id: 'menorah_branches',
      name: { en: 'Six Straight Diagonal Branches', he: 'ששת הקנים האלכסוניים' },
      measure: { en: '3 pairs · 18 goblets, 6 knops, 6 flowers', he: '3 זוגות · 18 גביעים, 6 כפתורים ו־6 פרחים' },
      detail: {
        en: 'Following Rambam’s handwritten diagram (Peirush HaMishnayos Menachos 3:7) and Rashi, six straight diagonal arms rise evenly from the three central knops to a single horizontal plane.',
        he: 'לפי ציור הרמב״ם בכתב ידו (פירוש המשניות מנחות ג׳, ז׳) ורש״י, שישה קנים אלכסוניים ישרים עולים משלושת הכפתורים עד לגובה שווה.',
      },
      citation: { en: 'Shemos 25:32–33 · Rambam Menachos 3:7 · Likkutei Sichos 21', he: 'שמות כ״ה, ל״ב–ל״ג · רמב״ם מנחות ג׳, ז׳ · לקוטי שיחות כ״א' },
      explodeOffset: [0, 0, 0],
    },
    {
      id: 'menorah_lamps',
      name: { en: 'Seven Oil Lamps & Ner HaMa’aravi', he: 'שבעת הנרות והנר המערבי' },
      measure: { en: '½ log pure olive oil each · flames face center', he: 'חצי לוג שמן זית זך לכל נר · הפתילות פונות לאמצע' },
      detail: {
        en: 'Seven pinched-spout golden oil lamps holding clear beaten olive oil (Shemen Zayis Zach). On the golden Menorah, base, shaft, branches, and lamps remain united in Exploded View to preserve the single beaten-gold ingot (Mikshah, Shemos 25:31–36; Rambam, Beis HaBechirah 3:4–8, whereas an emergency alternate-metal Menorah did not require Mikshah). Menachos 88b discusses whether the lamps were fixed/tilting or removable cups for servicing. The six outer wicks incline toward the Ner HaMa’aravi, which burned miraculously continuously throughout the forty years of Shimon HaTzaddik, while in later periods it sometimes went out (Yoma 39a).',
        he: 'שבעה נרות זהב ובהם שמן זית זך כתית למאור. במנורת הזהב נשארים הירך, הקנה האמצעי, הקנים והנרות מאוחדים גם בתצוגה המפורקת לשמירת מקשה אחת מכיכר זהב טהור (שמות כ״ה, ל״א–ל״ו; רמב״ם, בית הבחירה ג׳, ד׳–ח׳; ואילו במנורת שעת הדחק משאר מתכות לא נדרשה מקשה). במסכת מנחות פ״ח ע״ב נחלקו הדעות אם הנרות היו קבועים ומיטים אותם להטבה או נשלפים לניקוי. ששת הנרות החיצוניים פונים אל הנר המערבי, שדלק בנס ברציפות כל ארבעים שנות שמעון הצדיק, ואילו בדורות שאחריו לעיתים כבה (יומא ל״ט ע״א).',
      },
      citation: { en: 'Shemos 25:31–37, 27:20 · Shabbos 22b · Yoma 39a · Menachos 88b · Beis HaBechirah 3:4–8', he: 'שמות כ״ה, ל״א–ל״ז; כ״ז, כ׳ · שבת כ״ב ע״ב · יומא ל״ט ע״א · מנחות פ״ח ע״ב · בית הבחירה ג׳, ד׳–ח׳' },
      explodeOffset: [0, 0, 0],
    },
  ],

  shulchan: [
    {
      id: 'shulchan_frame',
      name: { en: 'Gold-Clad Table, Misgeres & Zer Zahav', he: 'גוף השולחן, המסגרת וזר הזהב' },
      measure: { en: '2 × 1 × 1½ amos · 96 × 48 × 72 cm', he: '2 × 1 × 1.5 אמות · 96 × 48 × 72 ס״מ' },
      detail: {
        en: 'Acacia wood tabletop overlaid in pure gold (visible inside in X-Ray mode), golden Zer crown symbolizing the Crown of Kingship, four legs, rings and poles. Shittah variant switches the one-tefach Misgeres between a structural apron below the tabletop (Tosafos & Rambam) and a raised gold rim rising above the tabletop (Rashi on Menachos 96b).',
        he: 'לוח עצי שיטים מצופה זהב טהור (נראה מבפנים בשקיפות), זר זהב המסמל כתר מלכות, ארבע רגליים, טבעות ובדים. שיטות הראשונים חלוקות במיקום מסגרת הטפח: לפי התוספות והרמב״ם מתחת לשולחן בין הרגליים, ולפי רש״י (מנחות צ״ו ע״ב) שפה מוגבהת מעל משטח השולחן.',
      },
      citation: { en: 'Shemos 25:23–28 · Yoma 72b · Menachos 96b · Beis HaBechirah 3:12', he: 'שמות כ״ה, כ״ג–כ״ח · יומא ע״ב ע״ב · מנחות צ״ו ע״ב · בית הבחירה ג׳, י״ב' },
      explodeOffset: [0, 0, 0],
      xrayShell: true,
    },
    {
      id: 'senifim',
      name: { en: 'Four Forked Gold Props (Senifim)', he: 'ארבעת הסניפים המפוצלים' },
      measure: { en: '4 floor-standing uprights · 5 forked tiers each', he: '4 עמודי זהב מן הרצפה · 5 פיצולים בכל עמוד' },
      detail: {
        en: 'Four golden supports standing on the Heichal floor beside the table (Menachos 97a), branching into five levels of two-pronged forks that cradle the ventilation reeds and stabilize the tall bread stacks.',
        he: 'ארבעה עמודי זהב העומדים על רצפת ההיכל לצד השולחן (מנחות צ״ז ע״א) ומתפצלים לחמש קומות לתמוך בקנים ובחלות.',
      },
      citation: { en: 'Mishnah Menachos 11:6 · Menachos 94b, 97a · Beis HaBechirah 3:13', he: 'משנה מנחות י״א, ו׳ · מנחות צ״ד ע״ב, צ״ז ע״א · בית הבחירה ג׳, י״ג' },
      explodeOffset: [1.315, 0, 0.42],
    },
    {
      id: 'kanim',
      name: { en: '28 Split Gold Ventilation Reeds (Kanim)', he: '28 קנים חלולים לאוורור' },
      measure: { en: '14 per stack (3 + 3 + 3 + 3 + 2)', he: '14 לכל מערכה (3 + 3 + 3 + 3 + 2)' },
      detail: {
        en: 'Half-hollow golden half-tubes resting between the loaves — three under each middle loaf and two under the top loaf (none under the lowest) — allowing air to circulate so the bread stayed fresh all week.',
        he: 'חצאי קני זהב חלולים המונחים בין החלות — שלושה תחת כל חלה אמצעית ושניים תחת העליונה — להזרמת אוויר בין החלות.',
      },
      citation: { en: 'Menachos 97a · Beis HaBechirah 3:14–15', he: 'מנחות צ״ז ע״א · הלכות בית הבחירה ג׳, י״ד–ט״ו' },
      explodeOffset: [-0.94, 0.44, -0.48],
    },
    {
      id: 'lechem_hapanim',
      name: { en: '12 Folded Loaves (Lechem HaPanim)', he: 'שתים עשרה חלות לחם הפנים' },
      measure: { en: '10 × 5 tefachim flat · folded U-profile · 2 stacks of 6', he: '10 × 5 טפחים לפני קיפול · בצורת תיבה פתוחה · 2 מערכות של 6' },
      detail: {
        en: 'Twelve unleavened wheat loaves representing the Twelve Tribes, folded upward at both ends like an open box (R. Chanina, Menachos 94b) and replaced every Shabbos while still miraculously hot.',
        he: 'שתים עשרה חלות מצה כנגד שנים עשר השבטים, מקופלות משני צדדיהן כתיבה פרוצה (מנחות צ״ד ע״ב), ונשארות חמות בנס משבת לשבת.',
      },
      citation: { en: 'Vayikra 24:5–6 · Menachos 94b · Yoma 21a', he: 'ויקרא כ״ד, ה׳–ו׳ · מנחות צ״ד ע״ב · יומא כ״א ע״א' },
      explodeOffset: [0, 0.68, 0],
    },
    {
      id: 'bazichim',
      name: { en: 'Two Frankincense Bowls (Bazichei Levonah)', he: 'שני בזיכי הלבונה' },
      measure: { en: '2 flat-based gold bowls · 1 kometz frankincense each', he: '2 בזיכי זהב שטוחי שוליים · קומץ לבונה זכה בכל אחד' },
      detail: {
        en: 'Two pure gold bowls of white frankincense (Levonah Zakah). Their flat bases let them stand on the table itself, beside the two stacks, in the two tefachim that stay free between them (Rambam). Both are burned on the Outer Altar each Shabbos as the Azkarah. (Menachos 11:5 discusses another reading, with the bowls on top of the stacks: “and you shall put pure frankincense upon the row.”)',
        he: 'שני בזיכי זהב טהור מלאים לבונה זכה. שוליהם שטוחים, ולכן הם עומדים על השולחן עצמו בצד שתי המערכות, בשני הטפחים הפנויים ביניהן (רמב״ם). שניהם מוקטרים על מזבח העולה בכל שבת לאזכרה. (במנחות י״א, ה׳ נידונה גם הדעה שהבזיכים מונחים על גבי המערכות: «וְנָתַתָּ עַל הַמַּעֲרֶכֶת לְבֹנָה זַכָּה».)',
      },
      citation: { en: 'Vayikra 24:7 · Menachos 11:5 · Beis HaBechirah 3:14 · Temidin UMusafin 5:2', he: 'ויקרא כ״ד, ז׳ · מנחות י״א, ה׳ · הלכות בית הבחירה ג׳, י״ד · הלכות תמידין ומוספין ה׳, ב׳' },
      explodeOffset: [0, 0.34, 0.38],
    },
  ],

  mizbeach_hazahav: [
    {
      id: 'outer_gold',
      name: { en: 'Outer Pure Gold Overlay & Poles', he: 'ציפוי הזהב החיצון והבדים' },
      measure: { en: '1 × 1 × 2 amos · 48 × 48 × 96 cm', he: '1 × 1 × 2 אמות · 48 × 48 × 96 ס״מ' },
      detail: {
        en: 'Pure hammered gold encasing all four sides, decorative panels, horizontal moldings, two golden rings under the Zer at two opposite corners (Shemos 30:4 — not four, unlike the Aron and the Shulchan), and the gold-clad acacia carrying poles (Badim) that pass through them. Switch on X-Ray to peer directly through to the wood core.',
        he: 'ציפוי זהב טהור סביב ארבעת הצדדים עם פיתוחים ומסגרות, שתי טבעות זהב מתחת לזרו בשתי זויות מנוגדות (שמות ל׳, ד׳), ושני בדי עצי שיטים מצופי זהב העוברים בהן. הפעילו שקיפות מעטפת לצפייה בליבת עצי השיטים שבתוכו.',
      },
      citation: { en: 'Shemos 30:3–5 · Beis HaBechirah 3:17', he: 'שמות ל׳, ג׳–ה׳ · הלכות בית הבחירה ג׳, י״ז' },
      explodeOffset: [0, 0, 0],
      xrayShell: true,
    },
    {
      id: 'acacia_core',
      name: { en: 'Acacia Wood Core (Atzei Shittim)', he: 'ליבת עצי השיטים' },
      measure: { en: '1 × 1 × 2 amos interior timber block', he: 'גוש עץ שיטים פנימי · 1 × 1 × 2 אמות' },
      detail: {
        en: 'Despite glowing coals resting directly on its gold-clad top twice every day, the inner acacia wood core miraculously never scorched or burned throughout the centuries (Chagigah 27a). Because the overlaid altar and horns form one unified structure, use X-Ray or Cutaway to inspect the wood core inside.',
        he: 'אף שגחלי אש בערה הונחו על גגו המצופה זהב פעמיים בכל יום, עץ השיטים שבפנים לא נשרף בנס לדורות (חגיגה כ״ז ע״א). מפני שהמזבח וקרנותיו עשויים גוף אחד מצופה זהב, השתמשו בשקיפות מעטפת או בחתך לצפייה בליבת העץ.',
      },
      citation: { en: 'Shemos 30:1 · Chagigah 27a', he: 'שמות ל׳, א׳ · חגיגה כ״ז ע״א' },
      explodeOffset: [0, 0, 0],
    },
    {
      id: 'zer_and_karnos',
      name: { en: 'Zer Zahav Crown & Four Corner Horns', he: 'זר הזהב וארבע הקרנות' },
      measure: { en: 'Integral corner horns · crown of Kehunah', he: 'קרנות ״ממנו קרנתיו״ בפינות · זר המסמל כתר כהונה' },
      detail: {
        en: 'Four integral corner horns (mimenu karnosav — Shemos 30:2) receiving blood applications on Yom Kippur and inner Chatas offerings, framed by the Zer Zahav symbolizing the Crown of Priesthood (Yoma 72b). The horns remain joined to the gold-clad altar body in Exploded View to preserve their commanded unity.',
        he: 'ארבע קרנות ״ממנו קרנתיו״ (שמות ל׳, ב׳) להזאות הדם ביום הכיפורים ובחטאות פנימיות, וזר זהב סביב המסמל כתר כהונה (יומא ע״ב ע״ב). הקרנות נשארות מחוברות לגוף המזבח גם בתצוגה המפורקת לשמירת אחדותן.',
      },
      citation: { en: 'Shemos 30:2–3, 10 · Yoma 72b', he: 'שמות ל׳, ב׳–ג׳, י׳ · יומא ע״ב ע״ב' },
      explodeOffset: [0, 0, 0],
    },
    {
      id: 'hearth_ketores',
      name: { en: 'Illustrative Coal Pan, Embers & Rising Ketores', he: 'קערת הגחלים (להמחשה) וענן הקטורת מעל הגג' },
      measure: { en: '1 × 1 amah golden hearth · 11 spices', he: 'גג 1 × 1 אמה מזהב · 11 סממני הקטורת' },
      detail: {
        en: 'Unlike the Ark and Shulchan, the Torah explicitly commands overlaying its top (Gago) with gold. Morning and afternoon, a Kohen spread embers from the Outer Altar directly onto its roof (Tamid 6:2) and burned a half-maneh of Ketores. In Exploded View, the illustrative coal pan and rising incense lift cleanly above the sealed golden altar roof.',
        he: 'שלא כשאר הכלים, התורה מצווה בפירוש לצפות את גגו בזהב. שחרית ובין הערביים היו מפזרים עליו גחלי אש מן המזבח החיצון (תמיד ו׳, ב׳) ומקטירים פרס קטורת מ־11 סממנים. בתצוגה המפורקת מתרוממים קערת הגחלים (להמחשה) וענן הקטורת מעל גג הזהב האטום של המזבח.',
      },
      citation: { en: 'Shemos 30:3, 7–8 · Kerisos 6a · Tamid 6:2–3', he: 'שמות ל׳, ג׳, ז׳–ח׳ · כריתות ו׳ ע״א · תמיד ו׳, ב׳–ג׳' },
      explodeOffset: [0, 0.62, 0],
    },
  ],

  kiyor: [
    {
      id: 'kano',
      name: { en: 'Bronze Pedestal (Kano · Open-Topped Box)', he: 'כן הכיור (תיבה פתוחה מלמעלה)' },
      measure: { en: 'Illustrative · ~2.3 × 2.3 × 1 amah (~110 × 48 cm)', he: 'להמחשה · כ־2.3 × 2.3 × 1 אמה (כ־110 × 48 ס״מ)' },
      detail: {
        en: 'Bronze stand (Ken) supporting the Kiyor between the Ulam and Outer Altar (Shemos 30:18; Middos 3:6). Following the first reading in Tosafos (Zevachim 22a, cited by Malbim on Shemos 30:18), it is shown as a hollow open-topped bronze box stand; Tosafos also records a second reading shaped like an overturned hollow pot with its bottom opened (selectable in Shittos). Because the primary sources do not specify exact proportions or surface ornament, this profile and its dimensions are illustrative.',
        he: 'כן הנחושת הנושא את הכיור בין האולם למזבח (שמות ל׳, י״ח; מידות ג׳, ו׳). לפי הפירוש הראשון בתוספות (זבחים כ״ב ע״א, והובא במלבי״ם על שמות ל׳, י״ח) הוא מוצג כתיבת נחושת חלולה הפתוחה מלמעלה; בתוספות מובא גם פירוש שני כקדירה הפוכה ששוליה פתוחים (ניתן לבחירה בשיטות). מאחר שהמקורות אינם מפרטים מידות מדויקות או עיטור, הצורה והמידות כאן הן להמחשה בלבד.',
      },
      citation: { en: 'Shemos 30:18, 38:8 · Tosafos, Zevachim 22a · Malbim on Shemos 30:18 · Middos 3:6', he: 'שמות ל׳, י״ח; ל״ח, ח׳ · תוספות זבחים כ״ב ע״א · מלבי״ם על שמות ל׳, י״ח · מידות ג׳, ו׳' },
      explodeOffset: [0, 0, 0],
    },
    {
      id: 'kiyor_basin',
      name: { en: 'Copper Laver Basin & Living Water', he: 'אגן הכיור מן המראות ומי הקידוש' },
      measure: { en: 'Illustrative · ~4 diameter × 2 high amos (~192 × 96 cm)', he: 'להמחשה · קוטר כ־4 אמות × גובה כ־2 אמות (כ־192 × 96 ס״מ)' },
      detail: {
        en: 'Forged from the polished copper mirrors of the righteous women (Mar’os HaTzov’os, Shemos 38:8) for Kohanim to sanctify hands and feet (Shemos 30:18–21). The Torah commands the basin and stand without prescribing dimensions, contour, or surface ornament, so the bowl proportions and mirror-plate motif shown here are illustrative. Toggle X-Ray Shell to inspect the clear water reservoir inside.',
        he: 'עשוי ממראות הנחושת של הנשים הצדקניות (מראות הצובאות, שמות ל״ח, ח׳) לקידוש ידיים ורגליים (שמות ל׳, י״ח–כ״א). התורה מצווה על הכיור וכנו מבלי לפרש מידות, מתאר או עיטורים, ולכן מידות האגן ועיטור לוחיות המראות כאן הם להמחשה בלבד. הפעילו שקיפות מעטפת לראות את המים שבתוכו.',
      },
      citation: { en: 'Shemos 30:18–21, 38:8 · Rashi Shemos 38:8', he: 'שמות ל׳, י״ח–כ״א; ל״ח, ח׳ · רש״י שמות ל״ח, ח׳' },
      explodeOffset: [0, 0.52, 0],
      xrayShell: true,
    },
    {
      id: 'dadim',
      name: { en: 'Twelve Spouts (Dadim)', he: 'שנים עשר הדדים' },
      measure: { en: '12 bronze spigots · simultaneous washing', he: '12 ברזי נחושת · קידוש ל־12 כהנים כאחד' },
      detail: {
        en: 'Originally built with two spouts, the Kohen Gadol Ben Katin expanded the Kiyor to twelve Dadim (Mishnah Yoma 3:10) so all twelve Kohanim of the daily Tamid could sanctify hands and feet together.',
        he: 'מתחילה היו לו שני דדים, והכהן הגדול בן קטין עשה לו שנים עשר דדים (יומא ג׳, י׳) כדי ש־12 כהני התמיד יקדשו בבת אחת.',
      },
      citation: { en: 'Mishnah Yoma 3:10 · Beis HaBechirah 3:18', he: 'משנה יומא ג׳, י׳ · הלכות בית הבחירה ג׳, י״ח' },
      explodeOffset: [0, 0.52, 0],
    },
    {
      id: 'muchni',
      name: { en: 'Ben Katin’s Pulley Wheel (Muchni)', he: 'גלגל המוכני של בן קטין' },
      measure: { en: 'Wheel Ø 3½ amos · 168 cm · stone water well', he: 'קוטר גלגל 3.5 אמות · 168 ס״מ · בור מים' },
      detail: {
        en: 'Ben Katin made a Muchni for the Kiyor. The Rambam writes that it always held water and was not holy, so that its water would not become unfit overnight (linah). This model shows a wheel and chain over a well. In his Mishnah commentary the Rambam describes it in Yoma as a vessel around the Kiyor that kept it supplied with water, and in Tamid as a cover lowered by a wheel.',
        he: 'בן קטין עשה מוכני לכיור. הרמב״ם כותב שהיו בו המים תמיד והוא חול, כדי שלא ייפסלו המים בלינה. כאן מוצגים גלגל ושרשראות מעל בור מים. בפירוש המשנה מתאר הרמב״ם ביומא כלי סביב הכיור שהמים מצויים בו תמיד, ובתמיד מכסה שמורידים אותו בגלגל.',
      },
      citation: { en: 'Yoma 37a · Tamid 1:4 · Beis HaBechirah 3:18 · Peirush HaMishnayos Yoma 3, Tamid 3 · Bi’as HaMikdash 5:14', he: 'יומא ל״ז ע״א · תמיד א׳, ד׳ · הלכות בית הבחירה ג׳, י״ח · פירוש המשניות יומא ג׳, תמיד ג׳ · הלכות ביאת המקדש ה׳, י״ד' },
      explodeOffset: [-0.85, 0.12, 0],
    },
  ],

  mizbeach_haolah: [
    {
      id: 'yesod',
      name: { en: 'Yesod Base & Southwest Shitin Drains', he: 'היסוד והשיתין בקרן דרום־מערב' },
      measure: { en: '32 × 32 amos × 5 tefachim · missing SE corner', he: '32 × 32 אמות × 5 טפחים · חסר בקרן דרום־מזרח' },
      detail: {
        en: 'The foundation ran along the entire North and West sides with 1-amah returns on East and South — deliberately absent in the SE corner, which lay outside Binyamin’s tribal portion. Includes the twin Shitin blood drains.',
        he: 'היסוד הקיף את הצפון והמערב ואמה אחת בדרום ובמזרח — וחסר בקרן דרום־מזרח שלא הייתה בחלקו של בנימין. כולל שני נקבי השיתין.',
      },
      citation: { en: 'Middos 3:1–3 · Zevachim 53b · Beis HaBechirah 2:10–12', he: 'מידות ג׳, א׳–ג׳ · זבחים נ״ג ע״ב · בית הבחירה ב׳, י׳–י״ב' },
      explodeOffset: [0, 0, 0],
    },
    {
      id: 'sovev',
      name: { en: 'Sovev Middle Tier & Chut HaSikra', he: 'הסובב וחוט הסיקרא' },
      measure: { en: '30⅓ × 30⅓ amos (30 amos 2 tefachim) · top at 35 tefachim · red line at 29', he: '30⅓ × 30⅓ אמות (30 אמות ו־2 טפחים) · גובה 35 טפחים · חוט הסיקרא ב־29' },
      detail: {
        en: 'Stepped inward by one 5-tefach amah on each side (rounded to 30 in Middos 3:1) to create a walkway for the Kohanim, encircled mid-height by the crimson Chut HaSikra line separating upper and lower blood applications.',
        he: 'כונס אמה בת חמישה טפחים מכל צד (מעוגל ל־30 במשנת מדות ג׳, א׳) ויוצר שביל להילוך הכהנים, ומוקף באמצעו בחוט הסיקרא האדום המבדיל בין דמים עליונים לתחתונים.',
      },
      citation: { en: 'Middos 3:1 · Beis HaBechirah 2:7, 9', he: 'מידות ג׳, א׳ · הלכות בית הבחירה ב׳, ז׳, ט׳' },
      explodeOffset: [0, 0.28, 0],
    },
    {
      id: 'maarachah_karnos',
      name: { en: 'Hearth Deck (Ma’arachah) & 4 Hollow Karnos', he: 'מקום המערכה וארבע הקרנות החלולות' },
      measure: { en: '28⅔ × 28⅔ amos (28 amos 4 tefachim) · deck 53 tefachim · horns 1 × 1 × 5/6 amah', he: '28⅔ × 28⅔ אמות (28 אמות ו־4 טפחים) · גג 53 טפחים · קרנות אמה על אמה × 5 טפחים' },
      detail: {
        en: 'Top altar deck measuring 28⅔ × 28⅔ amos (28 amos and 4 tefachim — rounded to 28 in Middos 3:1) at a deck height of 53 tefachim (58 tefachim to the tops of the four 1-amah square hollow corner horns, each 5 tefachim tall; Beis HaBechirah 2:7–8). The 24⅔ × 24⅔ (24 amos 4 tefachim; rounded to 24 in Middos 3:1) Makom HaMa’arachah is shown by flush fire-darkened soot shading on the whitewashed deck, inside the 1-amah walk of the Kohanim. Turn on X-Ray to inspect the whole-stone unhewn masonry core and hollow horn cavities.',
        he: 'גג המזבח במידת 28⅔ × 28⅔ אמות (עשרים ושמונה אמות וארבעה טפחים — מעוגל ל־28 במשנת מדות ג׳, א׳), בגובה 53 טפחים מעל הרצפה (58 טפחים עד ראשי ארבע הקרנות החלולות בפינות, שכל אחת מהן אמה על אמה ובגובה חמישה טפחים; בית הבחירה ב׳, ז׳–ח׳). מקום המערכה, עשרים וארבע אמות וארבעה טפחים על עשרים וארבע אמות וארבעה טפחים (מעוגל ל־24 במשנת מדות), מוצג בגוון פיח שטוח על גג המזבח המסויד, בתוך אמת הילוך הכוהנים. הפעילו שקיפות מעטפת לצפייה בליבת האבנים השלמות ובחללי הקרנות.',
      },
      citation: { en: 'Yechezkel 43:15–16 · Middos 3:1, 4 · Beis HaBechirah 2:7–8', he: 'יחזקאל מ״ג, ט״ו–ט״ז · מידות ג׳, א׳, ד׳ · בית הבחירה ב׳, ז׳–ח׳' },
      explodeOffset: [0, 0.72, 0],
      xrayShell: true,
    },
    {
      id: 'poured_core',
      name: { en: 'Whole stones & poured binder', he: 'אבנים שלמות וחומרי היציקה' },
      measure: { en: 'X-Ray · materials shown separately', he: 'מבט שקוף · החומרים מוצגים בנפרד' },
      detail: {
        en: 'Builders poured a mixture of molten pitch (zefet), lime (sid) and konia (molten lead) around whole, unhewn stones in a mold. The dark, cream and blue-gray bands distinguish the ingredients. The white salt layer is illustrative only. Neither source lists salt in the binder.',
        he: 'הבונים יצקו לתבנית סביב אבנים שלמות תערובת של זפת מותכת, סיד וקוניא (עופרת מותכת). הפסים הכהים, הבהירים והאפורים־כחולים מבדילים בין החומרים. שכבת המלח הלבנה להמחשה בלבד. בשני המקורות לא נזכר מלח בתערובת.',
      },
      citation: { en: 'Zevachim 54a · Rambam, Beis HaBechirah 2:16', he: 'זבחים נ״ד ע״א · רמב״ם, הלכות בית הבחירה ב׳, ט״ז' },
      explodeOffset: [0, 0.48, 0],
    },
    {
      id: 'tapuach',
      name: { en: 'Tapuach Ash Mound & Three Sacred Fires', he: 'התפוח ושלוש המערכות' },
      measure: { en: '3 Ma’arachos · central ash mound ~5 amos wide', he: '3 מערכות אש · תפוח הדשן במרכז כ־5 אמות' },
      detail: {
        en: 'The heaped central mound of sacred ash (Tapuach) alongside the three perpetual fires: the Great Pyre for offerings, the Incense Coal Pyre, and the Reserve Fire maintaining eternal flame (Vayikra 6:6).',
        he: 'תל הדשן המרכזי (התפוח) לצד שלוש המערכות: מערכה גדולה לקרבנות, מערכה שנייה לגחלי הקטורת ומערכה שלישית לקיום האש התמידית.',
      },
      citation: { en: 'Vayikra 6:6 · Tamid 2:2 · Yoma 45a · Temidin 2:4', he: 'ויקרא ו׳, ו׳ · תמיד ב׳, ב׳ · יומא מ״ה ע״א · תמידין ב׳, ד׳' },
      explodeOffset: [0, 0.96, 0],
    },
    {
      id: 'kevesh',
      name: { en: 'Kevesh Ramp, Side Ramps & Ravuvah', he: 'הכבש הדרומי, כבשים קטנים ורבודה' },
      measure: { en: '32 × 16 amos · 15.36 × 7.68 m · 0.04 amah gap', he: '32 × 16 אמות · 15.36 × 7.68 מ׳ · אוויר בין הכבש למזבח' },
      detail: {
        en: 'Smooth whitewashed ramp fulfilling “Do not ascend My altar by steps” (Shemos 20:23), with the western Ravuvah niche (one amah by one amah, Middos 3:3) and two 1-amah auxiliary ramps branching to the Yesod and Sovev.',
        he: 'כבש חלק המגשים את הציווי ״לא תעלה במעלות על מזבחי״ (שמות כ׳, כ״ג), כולל חלון הרבודה במערב, אמה על אמה, ושני כבשים קטנים ליסוד ולסובב.',
      },
      citation: { en: 'Shemos 20:23 · Middos 3:3 · Zevachim 62b · Beis HaBechirah 2:13–14', he: 'שמות כ׳, כ״ג · מידות ג׳, ג׳ · זבחים ס״ב ע״ב · בית הבחירה ב׳, י״ג–י״ד' },
      explodeOffset: [0, 0, 0.82],
    },
  ],
  yam_shel_shlomo: [
    {
      id: 'oxen', name: { en: 'Twelve bronze oxen', he: 'שנים עשר בקר' },
      measure: { en: 'Three facing each direction', he: 'שלושה לכל רוח' },
      detail: { en: 'The oxen face north, west, south and east with their hindquarters turned inward. The Sea rests on their backs.', he: 'שלושה פונים צפונה, שלושה ימה, שלושה נגבה ושלושה מזרחה. אחוריהם פנימה והים על גביהם.' },
      citation: { en: 'I Melachim 7:25 · II Divrei HaYamim 4:4', he: 'מלכים א׳ ז׳, כ״ה · דברי הימים ב׳ ד׳, ד׳' },
      explodeOffset: [0, 0, 0],
    },
    {
      id: 'yam_basin', name: { en: 'Cast basin & Peka’im', he: 'הים המוצק והפקעים' },
      measure: { en: 'Two rows · ten gourds per amah', he: 'שני טורים · עשרה פקעים לאמה' },
      detail: { en: 'The gourds were cast with the bronze wall in a single pour. Each row follows the thirty-amah circumference described in Melachim.', he: 'הפקעים נוצקו עם דופן הנחושת ביציקה אחת. כל טור מקיף את הים לאורך שלושים אמה כמתואר במלכים.' },
      citation: { en: 'I Melachim 7:23–24 · Eruvin 14a–b', he: 'מלכים א׳ ז׳, כ״ג–כ״ד · עירובין י״ד ע״א–ע״ב' },
      explodeOffset: [0, 0.34, 0], xrayShell: true,
    },
    {
      id: 'lily', name: { en: 'Perach Shoshan · lily rim', he: 'שפת פרח שושן' },
      measure: { en: 'Ten amos from lip to lip', he: 'עשר אמות משפה עד שפה' },
      detail: { en: 'The lip opens outward like a lily. Its petal pattern is illustrative. The rim rises together with the single-pour bronze casting in Exploded View; use Cutaway to examine the section profile.', he: 'שפת הים נפתחת כפרח שושן. דגם עלי הכותרת להמחשה. השפה מתרוממת יחד עם יציקת הנחושת האחת בתצוגה המפורקת; השתמשו בחתך כדי לראות את עובי היציקה.' },
      citation: { en: 'I Melachim 7:26 · II Divrei HaYamim 4:5', he: 'מלכים א׳ ז׳, כ״ו · דברי הימים ב׳ ד׳, ה׳' },
      explodeOffset: [0, 0.34, 0],
    },
    {
      id: 'yam_water', name: { en: 'Water for the Kohanim', he: 'מים לרחצת הכהנים' },
      measure: { en: '2,000 bath of liquid', he: 'אלפיים בת לח' },
      detail: { en: 'Eruvin distinguishes the liquid measure in Melachim from the heaped dry capacity of three thousand bath in Divrei HaYamim.', he: 'במסכת עירובין מובחנת מידת הלח שבמלכים ממידת היבש הגדושה בת שלושת אלפים בת שבדברי הימים.' },
      citation: { en: 'II Divrei HaYamim 4:5–6 · Eruvin 14b', he: 'דברי הימים ב׳ ד׳, ה׳–ו׳ · עירובין י״ד ע״ב' },
      explodeOffset: [0, 1.34, 0],
    },
  ],
  bigdei_kehunah: [
    {
      id: 'tzitz', name: { en: 'Tzitz · forehead plate', he: 'ציץ הזהב' },
      measure: { en: 'Pure gold · blue cord', he: 'זהב טהור · פתיל תכלת' },
      detail: { en: 'The engraved plate lay on the forehead. The display abbreviates the sacred dedication.', he: 'הציץ החקוק הונח על המצח. בתצוגה נכתב שם הקודש בקיצור.' },
      citation: { en: 'Shemos 28:36–38', he: 'שמות כ״ח, ל״ו–ל״ח' },
      explodeOffset: [-0.48, 0.18, 0.17],
    },
    {
      id: 'mitznefes', name: { en: 'Mitznefes · turban', he: 'מצנפת' },
      measure: { en: 'Fine linen', he: 'שש' },
      detail: { en: 'Layers of fine linen wind around the head above the Tzitz.', he: 'רצועת שש כרוכה סביב הראש מעל הציץ.' },
      citation: { en: 'Shemos 28:39 · Yoma 7:5', he: 'שמות כ״ח, ל״ט · יומא ז׳, ה׳' },
      explodeOffset: [0, 0.28, 0],
    },
    {
      id: 'choshen', name: { en: 'Choshen HaMishpat (12 Tribal Stones)', he: 'חושן המשפט (שתים עשרה אבני החושן)' },
      measure: { en: 'One span square · 4 rows × 3 stones', he: 'זרת על זרת · ארבעה טורים × שלוש אבנים' },
      ...choshenReading(DEFAULT_SHITTAH).card,
      explodeOffset: [-0.91, 0.04, 0.38], xrayShell: true,
    },
    {
      id: 'urim', name: { en: 'Urim VeTumim', he: 'אורים ותומים' },
      measure: { en: 'Inside the fold', he: 'בין כפלי החושן' },
      detail: { en: 'Rashi describes writing placed inside the Choshen. The glow marks its position. No sacred text is reproduced here.', he: 'רש״י מתאר כתב שהונח בין כפלי החושן. האור מסמן את מקומו ללא העתקת הכתב הקדוש.' },
      citation: { en: 'Shemos 28:30 · Rashi ad loc.', he: 'שמות כ״ח, ל׳ ורש״י שם' },
      explodeOffset: [-0.84, 0.04, 0.04],
    },
    {
      id: 'ephod', name: { en: 'Ephod & Avnei Shoham', he: 'אפוד ואבני שוהם' },
      measure: { en: 'Two stones · six names apiece', he: 'שתי אבנים · שישה שמות על כל אחת' },
      detail: {
        en: 'Gold is woven with blue, purple, scarlet and linen. The names of the sons of Yisrael are cut into the two square shoulder stones, six on each. Yosef is written “Yehosef”, so that each stone has twenty-five letters (Sotah 36a–b). The stone with Reuven is on the right shoulder, and the stone with Shimon on the left (Rambam).',
        he: 'זהב שזור בתכלת, ארגמן, תולעת שני ושש. שמות בני ישראל חקוקים בשתי אבני הכתפיים המרובעות, שישה בכל אחת. שם יוסף נכתב «יהוסף», ונמצאו עשרים וחמש אותיות בכל אבן (סוטה ל״ו ע״א–ע״ב). האבן שכתוב בה ראובן על הכתף הימנית, והאבן שכתוב בה שמעון על השמאלית (רמב״ם).',
      },
      citation: { en: 'Shemos 28:6–14 · Sotah 36a–b · Klei HaMikdash 9:9', he: 'שמות כ״ח, ו׳–י״ד · סוטה ל״ו ע״א–ע״ב · כלי המקדש ט׳, ט׳' },
      explodeOffset: [0.92, 0.10, -0.22],
    },
    {
      id: 'meil', name: { en: 'Me’il · robe of Techeiles', he: 'מעיל התכלת' },
      measure: { en: 'Pa’amonim & Rimonim', he: 'פעמונים ורימונים' },
      detail: { en: 'Gold bells alternate with pomegranates of blue, purple and scarlet wool around the hem. The sound accompanied the Kohen Gadol as he entered and left.', he: 'פעמוני זהב ורימוני תכלת, ארגמן ותולעת שני לסירוגין בשולי המעיל. קולו נשמע בבוא הכהן הגדול ובצאתו.' },
      citation: { en: 'Shemos 28:31–35', he: 'שמות כ״ח, ל״א–ל״ה' },
      explodeOffset: [-0.49, 0, -0.39], xrayShell: true,
    },
    {
      id: 'linen', name: { en: 'Kesones & Avnet', he: 'כתונת ואבנט' },
      measure: { en: 'Checkered linen · embroidered sash', he: 'שש משובץ · אבנט מעשה רוקם' },
      detail: { en: 'The embroidered sash binds the checkered tunic beneath the Me’il.', he: 'האבנט הרקום חוגר את כתונת התשבץ מתחת למעיל.' },
      citation: { en: 'Shemos 28:39 · 39:27–29', he: 'שמות כ״ח, ל״ט · ל״ט, כ״ז–כ״ט' },
      explodeOffset: [0, 0, 0], xrayShell: true,
    },
    {
      id: 'breeches', name: { en: 'Michnasayim', he: 'מכנסיים' },
      measure: { en: 'Linen · waist to thighs', he: 'בד · ממתניים ועד ירכיים' },
      detail: { en: 'The linen breeches were worn next to the body, beneath the checkered tunic.', he: 'מכנסי הבד נלבשו על הבשר מתחת לכתונת התשבץ.' },
      citation: { en: 'Shemos 28:42 · 39:28', he: 'שמות כ״ח, מ״ב · ל״ט, כ״ח' },
      explodeOffset: [0.78, -0.58, 0.28],
    },
    {
      id: 'thread_ply_board', name: { en: 'Thread-Ply & Natural Dye Board', he: 'לוח שזירת החוטים והצבעים הטבעיים' },
      measure: { en: '6 / 12 / 24 / 28-ply · 4 natural dyes + gold wire', he: 'שזירת 6 / 12 / 24 / 28 חוטים · ארבעה צבעים ופתיל זהב' },
      detail: {
        en: 'Exact twisted thread counts (Yoma 71b–72a; Rambam Klei HaMikdash 8–9): 6-ply Shesh linen (Kesones, Michnasayim, Mitznefes, Bigdei Lavan); 12-ply Techeiles (Me’il); 24-ply four-color without gold wire (Avnet & Paroches); 28-ply four yarns each twisted with gold wire (Choshen & Ephod). Bowls below display Chilazon, Argaman, Tola’as Shani, Shesh flax, and beaten gold foil.',
        he: 'מניין החוטים השזורים (יומא ע״א ע״ב–ע״ב ע״א; רמב״ם כלי המקדש ח׳–ט׳): שש כפול ששה (כתונת, מכנסיים, מצנפת ובגדי לבן); תכלת כפול שנים עשר (מעיל); עשרים וארבעה חוטים מארבעת המינים ללא זהב (אבנט ופרוכת); עשרים ושמונה חוטים עם פתיל זהב בכל מין (חושן ואפוד). בקעריות שמתחת: חילזון, ארגמן, תולעת שני, פשתן וריקוע זהב.',
      },
      citation: { en: 'Shemos 28:6–39 · Yoma 71b–72a · Klei HaMikdash 8:15–19, 9:3–5', he: 'שמות כ״ח, ו׳–ל״ט · יומא ע״א ע״ב–ע״ב ע״א · כלי המקדש ח׳, ט״ו–י״ט וט׳, ג׳–ה׳' },
      explodeOffset: [0.65, 0.08, 0.25],
    },
  ],
  chatzotzros_instruments: [
    {
      id: 'chatzotzros', name: { en: 'Silver Chatzotzros', he: 'חצוצרות כסף' },
      measure: { en: '2 to 120 · hammered silver · ~1 amah (48 cm)', he: '2 עד 120 · מקשה כסף · כאמה (48 ס״מ)' },
      detail: { en: 'Each trumpet is hammered from silver (mikshah). The Mishnah records between 2 and 120 trumpets sounded by Kohanim.', he: 'כל חצוצרה עשויה מקשה כסף. המשנה מונה בין שתיים למאה ועשרים חצוצרות שתקעו בהן הכהנים.' },
      citation: { en: 'Bamidbar 10:2, 8 · Arachin 2:3 · Klei HaMikdash 3:5', he: 'במדבר י׳, ב׳ וח׳ · ערכין ב׳, ג׳ · כלי המקדש ג׳, ה׳' },
      explodeOffset: [0, 0.47, -0.08],
    },
    {
      id: 'kinnor', name: { en: 'Kinnor', he: 'כינור' },
      measure: { en: '9 to unlimited · 7 strings · wood soundbox', he: '9 ומעלה ללא הגבלה · שבעה נימים' },
      detail: { en: 'The Temple Kinnor carried seven strings over a wooden soundbox. At least nine Kinnoros accompanied the daily song, with no upper limit.', he: 'לכינור המקדש היו שבעה נימים על גבי תיבת עץ. לפחות תשעה כינורות ליוו את השיר ללא גבול עליון.' },
      citation: { en: 'Arachin 2:5 · Arachin 13b · Klei HaMikdash 3:4', he: 'ערכין ב׳, ה׳ · ערכין י״ג ע״ב · כלי המקדש ג׳, ד׳' },
      explodeOffset: [-0.31, 0.18, 0.12],
    },
    {
      id: 'nevel', name: { en: 'Nevel', he: 'נבל' },
      measure: { en: '2 to 6 · 12 strings (Josephus) · taut skin resonator', he: '2 עד 6 · שנים עשר מיתרים (יוסף בן מתתיהו) · עור מתוח' },
      detail: { en: 'Between two and six Nevalim played in the orchestra (Arachin 2:3, 5–6; Rambam Klei HaMikdash 3:3–4), using a taut skin soundboard for a deeper resonant timbre than the Kinnor. Chazal and Rambam do not assign twelve strings (Arachin 13b notes ten strings for the Asor); the 12-string form shown here follows Josephus (Antiquities 7.12.3).', he: 'בין שני נבלים לשישה ניגנו בתזמורת המקדש (ערכין ב׳, ג׳ וה׳–ו׳; רמב״ם כלי המקדש ג׳, ג׳–ד׳), עם תיבת תהודה מצופה עור שהפיקה צליל עמוק יותר מן הכינור. חז״ל והרמב״ם אינם קובעים שנים עשר מיתרים לנבל (בערכין י״ג ע״ב נזכר עשור בן עשרה נימים); המבנה בן שנים עשר המיתרים המוצג כאן הוא על פי יוסף בן מתתיהו (קדמוניות היהודים ז׳, י״ב, ג׳).' },
      citation: { en: 'Arachin 2:3, 5–6 · Arachin 13b · Klei HaMikdash 3:3–4 · Josephus Ant. 7.12.3', he: 'ערכין ב׳, ג׳ וה׳–ו׳ · ערכין י״ג ע״ב · כלי המקדש ג׳, ג׳–ד׳ · יוסף בן מתתיהו קדמוניות ז׳, י״ב, ג׳' },
      explodeOffset: [0.31, 0.18, 0.12],
    },
    {
      id: 'shofar', name: { en: 'Shofar', he: 'שופר' },
      measure: { en: 'Ibex horn · gold plating at flared bell', he: 'קרן יעל · ציפוי זהב בשפה הרחבה' },
      detail: { en: 'The Mishnah describes a straight ibex horn on Rosh Hashanah, plated with gold strictly at its wide flared bell — far from the mouthpiece, since gold where the lips touch invalidates the Shofar (Rosh Hashanah 27a).', he: 'המשנה מתארת שופר פשוט של יעל בראש השנה, מצופה זהב בשפתו הרחבה בלבד — הרחק ממקום הנחת הפה, שציפוי במקום הנחת פיו פוסל את השופר (ראש השנה כ״ז ע״א).' },
      citation: { en: 'Rosh Hashanah 3:3 · 27a', he: 'ראש השנה ג׳, ג׳ · כ״ז ע״א' },
      explodeOffset: [-0.35, 0.02, 0.35],
    },
    {
      id: 'tziltzal', name: { en: 'Copper Tziltzal · Cymbals', he: 'צלצל נחושת' },
      measure: { en: '1 only · single resonant copper cymbal', he: '1 בלבד · מצילה אחת של נחושת' },
      detail: { en: 'Strictly one Tziltzal signaled the start of the Levitical song (Ben Arza struck it to cue the choir).', he: 'צלצל אחד בלבד שימש לאות הפתיחה של שירת הלויים; בן ארזא הקיש בו להנחות את המקהלה.' },
      citation: { en: 'Arachin 2:5 · Tamid 7:3 · Klei HaMikdash 3:4', he: 'ערכין ב׳, ה׳ · תמיד ז׳, ג׳ · כלי המקדש ג׳, ד׳' },
      explodeOffset: [0.41, 0.08, 0.38],
    },
    {
      id: 'chalil', name: { en: 'Chalil · Reed Flutes', he: 'חליל של קנה' },
      measure: { en: '2 to 12 · 12 festive days each year', he: '2 עד 12 · שנים עשר ימים בשנה' },
      detail: { en: 'Pair of smooth natural reed flutes (abuv). Preferred over copper because reed yields a sweeter tone (Arachin 10a–b). Sounded on 12 festive days: 1st & 2nd Pesach slaughter, 1st day of Pesach, Shavuos, and all 8 days of Sukkos and Shemini Atzeres.', he: 'זוג חלילי קנה חלקים (אבוב). קנה המדבר עדיף על נחושת משום שקולו ערב יותר (ערכין י׳ ע״א–ע״ב). תקעו בהם שנים עשר ימים בשנה: שחיטת פסח ראשון ושני, יום טוב ראשון של פסח, שבועות ושמונת ימי סוכות ושמיני עצרת.' },
      citation: { en: 'Arachin 2:3 · Arachin 10a–b · Sukkah 51a · Klei HaMikdash 3:4', he: 'ערכין ב׳, ג׳ · ערכין י׳ ע״א–ע״ב · סוכה נ״א ע״א · כלי המקדש ג׳, ד׳' },
      explodeOffset: [0.22, 0.24, 0.42],
    },
  ],
  ketores_machtah: [
    {
      id: 'machtah', name: { en: 'Machtah shel Zahav (Yom Kippur)', he: 'מחתה של זהב (יום הכיפורים)' },
      measure: { en: '3 kav · thin zahav parvayim · long handle', he: 'שלושה קבים · זהב פרוויים דק · יד ארוכה' },
      detail: { en: 'On Yom Kippur the Kohen Gadol carried this thin-walled, long-handled 3-kav pan of zahav parvayim directly into Kodesh HaKodashim without transferring the coals.', he: 'ביום הכיפורים הכניס הכהן הגדול את הגחלים במחתה דקת־דופן זו מזהב פרוויים (שלושה קבים, יד ארוכה) ישירות לקודש הקודשים ללא עירוי.' },
      citation: { en: 'Yoma 43b–47a · Yoma 4:4, 5:1 · Beis HaBechirah 1:18–19', he: 'יומא מ״ג ע״ב–מ״ז ע״א · יומא ד׳, ד׳ וה׳, א׳ · בית הבחירה א׳, י״ח–י״ט' },
      explodeOffset: [-0.23, 0.29, 0],
    },
    {
      id: 'copper_machtah', name: { en: 'Silver Machtah of Every Day (Comparison)', he: 'מחתת הכסף של כל יום (להשוואה)' },
      measure: { en: '4 kav · silver · scoops the coals each day', he: 'ארבעה קבים · כסף · חותה את הגחלים בכל יום' },
      detail: { en: 'On ordinary days the Kohen scooped glowing coals with a silver pan of 4 kav and poured them into the golden pan of 3 kav (Yoma 4:4). It is shown here at half its size. No iron klei shareis were permitted (Rambam Beis HaBechirah 1:18–19).', he: 'בכל יום חתה הכהן גחלים במחתת כסף בת ארבעה קבים ועירה אותן למחתת הזהב בת שלושה קבים (יומא ד׳, ד׳). היא מוצגת כאן בחצי גודלה. אסור לעשות כלי שרת מברזל (רמב״ם בית הבחירה א׳, י״ח–י״ט).' },
      citation: { en: 'Yoma 4:4, 43b–44b · Tamid 5:5 · Beis HaBechirah 1:18–19', he: 'יומא ד׳, ד׳; מ״ג ע״ב–מ״ד ע״ב · תמיד ה׳, ה׳ · בית הבחירה א׳, י״ח–י״ט' },
      explodeOffset: [-0.60, 0.24, 0.26],
    },
    {
      id: 'kaf', name: { en: 'Kaf · incense spoon', he: 'כף הקטורת' },
      measure: { en: 'A double handful on Yom Kippur', he: 'מלוא חופניו ביום הכיפורים' },
      detail: { en: 'The Kohen Gadol put his double handful of incense into the Kaf and carried it in his left hand, with the pan in his right.', he: 'הכהן הגדול נתן מלוא חופניו קטורת לתוך הכף. את הכף נשא בשמאלו ואת המחתה בימינו.' },
      citation: { en: 'Yoma 5:1', he: 'יומא ה׳, א׳' },
      explodeOffset: [-0.1, 0.12, 0.32],
    },
    {
      id: 'bezech', name: { en: 'Bezech & Ketores', he: 'בזך וקטורת' },
      measure: { en: 'Daily service · heaped with incense', he: 'עבודת התמיד · גדוש קטורת' },
      detail: { en: 'For the daily service the Bezech traveled inside a larger Kaf to catch spilled grains. The vessels are separated here for inspection.', he: 'בעבודת התמיד הונח הבזך בתוך כף גדולה כדי לקלוט את הקטורת שנשפכה. כאן הופרדו הכלים לעיון.' },
      citation: { en: 'Tamid 5:4, 6:3', he: 'תמיד ה׳, ד׳ וו׳, ג׳' },
      explodeOffset: [0.22, 0.25, 0.32],
    },
    {
      id: 'mezarek', name: { en: 'Pointed-Bottom Mezarek (Blood Basin)', he: 'מזרק חד־תחתית לקבלת הדם' },
      measure: { en: 'Conical tip · no flat foot (ein lahem shulayim)', he: 'חוד קוני · אין להם שוליים' },
      detail: { en: 'Its conical pointed bottom prevents the basin from ever standing upright on the floor lest the blood congeal (Pesachim 64a–b). It rests here only inside a demonstration ring-cradle.', he: 'תחתיתו הקונית המחודדת מונעת העמדה על הרצפה כדי שלא ייקרש הדם (פסחים ס״ד ע״א–ע״ב). כאן הוא נשען רק בתוך טבעת הדגמה.' },
      citation: { en: 'Zevachim 5:1 · Pesachim 64a–b', he: 'זבחים ה׳, א׳ · פסחים ס״ד ע״א–ע״ב' },
      explodeOffset: [0.3, 0.48, -0.04],
    },
    {
      id: 'machavas_ref', name: { en: 'Machavas Griddle (Service Set Cross-Link)', he: 'מחבת (הפניה למערכת כלי השרת)' },
      measure: { en: 'Reference plate · see Chavitin Pans exhibit', he: 'צלחת השוואה · ראו תצוגת מחבת ומרחשת' },
      detail: { en: 'Flat bronze/silver griddle completing the unified Klei Shareis service trio (Mizrak, Machtah, Machavas). Open the Machavat & Marcheshet exhibit in Vestments & Service for the full hearth cutaway.', he: 'מחבת שטוחה מארד וכסף המשלימה את שלישיית כלי השרת (מזרק, מחתה, מחבת). לתצוגת חתך מלאה על אח גחלים פתחו את תצוגת ״מחבת ומרחשת״.' },
      citation: { en: 'Menachos 50b · Tamid 1:3 · Beis HaBechirah 1:18–19', he: 'מנחות נ׳ ע״ב · תמיד א׳, ג׳ · בית הבחירה א׳, י״ח–י״ט' },
      explodeOffset: [0.46, 0.14, 0.3],
    },
    {
      id: 'teni', name: { en: 'Teni · ash basket', he: 'טני לדישון' },
      measure: { en: 'Gold · two and a half kav', he: 'זהב · קביים וחצי' },
      detail: { en: 'The Kohen gathered the ashes from the inner altar into the Teni, then left it there while he withdrew.', he: 'הכהן אסף את דשן המזבח הפנימי לתוך הטני, הניחו שם ויצא.' },
      citation: { en: 'Tamid 3:6, 9', he: 'תמיד ג׳, ו׳ וט׳' },
      explodeOffset: [-0.17, 0.51, -0.23],
    },
  ],
};

/**
 * What a part says when a reading gives it another form than the one described in `PARTS_BY_KLI`. The fields named here take the
 * place of those of the part.
 */
const PARTS_OF_READING = {
  inverted_goblets: {
    detail: {
      en: 'The vertical spine carries four inverted conical almond-embossed goblets (Gevi’im, following Rambam’s handwritten diagram in Peirush HaMishnayos Menachos 3:7 and Beis HaBechirah 3:9–10), five knops (Kaftorim) — three of which anchor the branch pairs — and two upper flowers.',
      he: 'הקנה המרכזי נושא ארבעה גביעים משוקדים הפוכים כגביעי אלכסנדריה (לפי ציור הרמב״ם בפירוש המשניות מנחות ג׳, ז׳ ובית הבחירה ג׳, ט׳–י׳), חמישה כפתורים (שלושה מהם למוצא הקנים) ושני פרחים.',
    },
    citation: { en: 'Shemos 25:34–35 · Menachos 28b · Rambam Menachos 3:7 · Beis HaBechirah 3:9–10', he: 'שמות כ״ה, ל״ד–ל״ה · מנחות כ״ח ע״ב · רמב״ם מנחות ג׳, ז׳ · בית הבחירה ג׳, ט׳–י׳' },
  },
  curved_branches: {
    name: { en: 'Six Curved Branches', he: 'ששת הקנים המעוגלים' },
    detail: {
      en: 'Maaseh Choshev (ch. 7) and Ibn Ezra’s short commentary describe rounded branches. Each pair leaves the shaft level and bends up to the height of the middle lamp, so that the two together form a half round. The goblets, knops and flowers keep their number and order. Rashi and the Rambam’s own drawing show straight branches.',
      he: 'במעשה חושב (פרק ז׳) ובפירוש הקצר של אבן עזרא הקנים מעוגלים. כל זוג יוצא מן הקנה האמצעי במאוזן ועולה בקשת עד גובה הנר האמצעי, ושניהם יחד יוצרים חצי עיגול. מניין הגביעים, הכפתורים והפרחים וסדרם אינם משתנים. לפי רש״י וציור הרמב״ם הקנים ישרים.',
    },
    citation: { en: 'Shemos 25:32–33 · Maaseh Choshev 7 · Ibn Ezra (short commentary) 25:32, 37', he: 'שמות כ״ה, ל״ב–ל״ג · מעשה חושב ז׳ · אבן עזרא (הפירוש הקצר) כ״ה, ל״ב, ל״ז' },
  },
  emergency_metal_lamps: {
    detail: {
      en: 'Seven pinched-spout oil lamps of alternate emergency metal (such as tin, iron, or lead — Menachos 28b; Beis HaBechirah 3:4–5) holding clear beaten olive oil (Shemen Zayis Zach). An alternate-metal Menorah omits ornamental goblets, knops, and flowers and did not require Mikshah (single beaten ingot), though its branches and lamps stay assembled together here for unobstructed comparison with Even HaMa’alos. Menachos 88b discusses whether lamps were fixed/tilting or removable cups for servicing. The six outer wicks incline toward the Ner HaMa’aravi, which burned miraculously continuously throughout the forty years of Shimon HaTzaddik, while in later periods it sometimes went out (Yoma 39a).',
      he: 'שבעה נרות ממתכת שעת דחק (כגון בדיל, ברזל או עופרת — מנחות כ״ח ע״ב; בית הבחירה ג׳, ד׳–ה׳) ובהם שמן זית זך כתית למאור. במנורה משאר מתכות אין עושים גביעים, כפתורים ופרחים ואין חובת מקשה, וכאן הם נשארים מחוברים יחד בתצוגה לשם השוואה נוחה מול אבן המעלות. במסכת מנחות פ״ח ע״ב נחלקו הדעות אם הנרות היו קבועים ומיטים אותם להטבה או נשלפים לניקוי. ששת הנרות החיצוניים פונים אל הנר המערבי, שדלק בנס ברציפות כל ארבעים שנות שמעון הצדיק, ואילו בדורות שאחריו לעיתים כבה (יומא ל״ט ע״א).',
    },
    citation: { en: 'Menachos 28b, 88b · Yoma 39a · Beis HaBechirah 3:4–5', he: 'מנחות כ״ח ע״ב, פ״ח ע״ב · יומא ל״ט ע״א · בית הבחירה ג׳, ד׳–ה׳' },
  },
  emergency_wood_lamps: {
    detail: {
      en: 'Seven pinched-spout oil lamps on the emergency Hasmonean-era Menorah (wood or tin-sheathed iron spits per Menachos 28b and R’ Yose bar Yehudah) holding clear beaten olive oil (Shemen Zayis Zach). An emergency non-gold Menorah omits goblets, knops, and flowers and did not require Mikshah, though its assembly stays joined here beside Even HaMa’alos. Menachos 88b discusses fixed/tilting vs. removable lamps; the six outer wicks incline toward the Ner HaMa’aravi, which burned miraculously continuously throughout the forty years of Shimon HaTzaddik, while in later periods it sometimes went out (Yoma 39a).',
      he: 'שבעה נרות על מנורת שעת הדחק (של עץ או שפודין של ברזל מחופים בבדיל, מנחות כ״ח ע״ב ושיטת רבי יוסי בר יהודה) ובהם שמן זית זך כתית למאור. במנורת שעת דחק שאינה של זהב אין גביעים, כפתורים ופרחים ואין חובת מקשה, וכאן היא נשארת מחוברת יחד לצד אבן המעלות. במסכת מנחות פ״ח ע״ב נחלקו הדעות אם הנרות היו קבועים או נשלפים; ששת הנרות החיצוניים פונים אל הנר המערבי, שדלק בנס ברציפות כל ארבעים שנות שמעון הצדיק, ואילו בדורות שאחריו לעיתים כבה (יומא ל״ט ע״א).',
    },
    citation: { en: 'Menachos 28b, 88b · Yoma 39a · Beis HaBechirah 3:4–5', he: 'מנחות כ״ח ע״ב, פ״ח ע״ב · יומא ל״ט ע״א · בית הבחירה ג׳, ד׳–ה׳' },
  },
  bowls_on_stacks: {
    detail: {
      en: 'Two pure gold bowls of white frankincense (Levonah Zakah). The Chachamim answer Abba Shaul from the verse “you shall place pure frankincense on each stack”, so here one bowl stands on the uppermost loaf of each stack. Both are burned on the Outer Altar each Shabbos as the Azkarah. (Abba Shaul and the Rambam set the bowls on the table itself, between the two stacks.)',
      he: 'שני בזיכי זהב טהור מלאים לבונה זכה. חכמים השיבו לאבא שאול מן הכתוב «וְנָתַתָּ עַל הַמַּעֲרֶכֶת לְבֹנָה זַכָּה», ולכן מונח כאן בזיך אחד על החלה העליונה של כל מערכה. שניהם מוקטרים על מזבח העולה בכל שבת לאזכרה. (לדעת אבא שאול והרמב״ם הבזיכים עומדים על השולחן עצמו, בין שתי המערכות.)',
    },
    citation: { en: 'Vayikra 24:7 · Menachos 11:5 · Rashi, Menachos 96a', he: 'ויקרא כ״ד, ז׳ · מנחות י״א, ה׳ · רש״י מנחות צ״ו ע״א' },
  },
  yechezkel_overlay: {
    name: { en: 'Pure Gold Overlay of Yechezkel’s Altar', he: 'ציפוי הזהב של מזבח יחזקאל' },
    measure: { en: '2 × 2 × 3 amos · 96 × 96 × 144 cm', he: '2 × 2 × 3 אמות · 96 × 96 × 144 ס״מ' },
    detail: {
      en: 'Yechezkel measures an altar of wood, three amos high and two amos square. Chagigah 27a asks how he can call it wood when it was overlaid with gold, so pure gold covers it here on every side and no wood is bare. The verse mentions neither rings nor poles, and none are shown. Switch on X-Ray to see the wooden core.',
      he: 'יחזקאל מודד מזבח עץ שגובהו שלוש אמות ורוחבו שתי אמות על שתי אמות. בחגיגה כ״ז ע״א הקשו כיצד הוא קרוי עץ והלא מצופה זהב היה, ולכן הזהב הטהור מכסה אותו כאן מכל צדדיו ואין בו עץ גלוי. בפסוק לא נזכרו טבעות ובדים, ואף כאן אינם. הפעילו שקיפות מעטפת לצפייה בליבת העץ.',
    },
    citation: { en: 'Yechezkel 41:22 · Chagigah 27a · Radak & Malbim there', he: 'יחזקאל מ״א, כ״ב · חגיגה כ״ז ע״א · רד״ק ומלבי״ם שם' },
    explodeOffset: [0, 0, 0],
  },
  yechezkel_core: {
    name: { en: 'Wooden Core', he: 'ליבת העץ' },
    measure: { en: '2 × 2 × 3 amos interior timber block', he: 'גוש עץ פנימי · 2 × 2 × 3 אמות' },
    detail: {
      en: '“The altar was of wood” (Yechezkel 41:22). The wood is the core under the gold. Reish Lakish learns from the golden altar, whose gold was the thickness of a dinar and yet the fire did not rule over it, that the fire of Gehinnom does not rule over the sinners of Yisrael (Chagigah 27a).',
      he: '«הַמִּזְבֵּחַ עֵץ» (יחזקאל מ״א, כ״ב). העץ הוא הליבה שמתחת לזהב. ריש לקיש למד ממזבח הזהב, שעוביו כעובי דינר זהב ולא שלטה בו האור, שאין אור של גיהינום שולטת בפושעי ישראל (חגיגה כ״ז ע״א).',
    },
    citation: { en: 'Yechezkel 41:22 · Chagigah 27a', he: 'יחזקאל מ״א, כ״ב · חגיגה כ״ז ע״א' },
    explodeOffset: [0, 0, 0],
  },
  yechezkel_horns: { explodeOffset: [0, 0, 0] },
  yechezkel_hearth: {
    measure: { en: '2 × 2 amos golden top · 11 spices', he: 'גג 2 × 2 אמות מזהב · 11 סממני הקטורת' },
    explodeOffset: [0, 0.86, 0],
  },
  kano_overturned_pot: {
    name: { en: 'Bronze Pedestal (Kano · Overturned Hollow Pot)', he: 'כן הכיור (קדירה הפוכה ששוליה פתוחים)' },
    measure: { en: 'Illustrative · Ø ~2.9 × 1 amah (~138 × 48 cm)', he: 'להמחשה · קוטר כ־2.9 × גובה אמה (כ־138 × 48 ס״מ)' },
    detail: {
      en: 'Second reading reported in Tosafos (Zevachim 22a, cited by Malbim on Shemos 30:18): a hollow bronze stand shaped like an overturned pot with its bottom opened to seat the Kiyor basin, with no extra liquid-catching rim. Tosafos’s first reading describes an open-topped box stand (selectable in Shittos). Exact profile and dimensions are illustrative.',
      he: 'פירוש שני בתוספות (זבחים כ״ב ע״א, והובא במלבי״ם על שמות ל׳, י״ח): כן נחושת חלול כמין קדירה הפוכה ששוליה פתוחים להושיב עליהם את הכיור, ללא שפת קליטה נוספת למים. הפירוש הראשון בתוספות מתאר תיבה פתוחה מלמעלה (ניתן לבחירה בשיטות). הצורה המדויקת והמידות להמחשה בלבד.',
    },
    citation: { en: 'Shemos 30:18, 38:8 · Tosafos, Zevachim 22a · Malbim on Shemos 30:18 · Middos 3:6', he: 'שמות ל׳, י״ח; ל״ח, ח׳ · תוספות זבחים כ״ב ע״א · מלבי״ם על שמות ל׳, י״ח · מידות ג׳, ו׳' },
  },
  two_dadim: {
    name: { en: 'Two Original Spouts (Dadim)', he: 'שני הדדים הראשונים' },
    measure: { en: '2 bronze spigots · before Ben Katin', he: '2 ברזי נחושת · קודם תקנת בן קטין' },
    detail: {
      en: 'The Kiyor had only two spouts until Ben Katin made twelve for it. He also made the Muchni, so the original Kiyor stands here without one (Mishnah Yoma 3:10, Yoma 37a).',
      he: 'לא היו לכיור אלא שני דדים, עד שעשה לו בן קטין שנים עשר. הוא עשה גם את המוכני, ולכן הכיור הראשון עומד כאן בלעדיו (משנה יומא ג׳, י׳; יומא ל״ז ע״א).',
    },
    citation: { en: 'Shemos 30:18–21 · Mishnah Yoma 3:10 · Yoma 37a', he: 'שמות ל׳, י״ח–כ״א · משנה יומא ג׳, י׳ · יומא ל״ז ע״א' },
  },
  muchni_holding_tank: {
    name: { en: 'Ben Katin’s Holding Reservoir (Muchni · Rambam)', he: 'מכל המוכני של בן קטין (שיטת הרמב״ם)' },
    measure: { en: 'Illustrative · Non-sacred (chulin) stone & bronze tank + feed pipe', he: 'להמחשה · מכל אבן ונחושת של חול וצינור הזנה' },
    detail: {
      en: 'Following the Rambam (Beis HaBechirah 3:18; Peirush HaMishnayos Yoma 3:10; Bi’as HaMikdash 5:14), Ben Katin’s Muchni was an adjacent non-sacred (chulin) water reservoir supplying the Kiyor so its water would not become unfit overnight (linah). Rashi (Yoma 37a) describes a pulley wheel lowering the Kiyor into a cistern (selectable in Shittos). Exact reservoir shape and pipe fittings are illustrative.',
      he: 'לפי שיטת הרמב״ם (הלכות בית הבחירה ג׳, י״ח; פירוש המשניות יומא ג׳, י׳; ביאת המקדש ה׳, י״ד), המוכני של בן קטין היה מכל מים של חול הסמוך לכיור ומזין אותו כדי שלא ייפסלו מימיו בלינה. רש״י (יומא ל״ז ע״א) מפרש גלגל המשקיע את הכיור בבור מים (ניתן לבחירה בשיטות). צורת המכל והצינור להמחשה בלבד.',
    },
    citation: { en: 'Yoma 3:10, 37a · Beis HaBechirah 3:18 · Peirush HaMishnayos Yoma 3:10 · Bi’as HaMikdash 5:14', he: 'יומא ג׳, י׳; ל״ז ע״א · הלכות בית הבחירה ג׳, י״ח · פירוש המשניות יומא ג׳, י׳ · הלכות ביאת המקדש ה׳, י״ד' },
  },
  eight_strings: {
    measure: { en: '9 to unlimited · 8 strings · wood soundbox', he: '9 ומעלה ללא הגבלה · שמונה נימים' },
    detail: {
      en: 'Rabbi Yehudah says that the Kinnor of the days of Mashiach has eight strings, as it says “For the conductor, on the eighth” (Tehillim 12:1). The Kinnor of the Mikdash had seven, and that of the World to Come has ten.',
      he: 'רבי יהודה אומר שכינור של ימות המשיח יש בו שמונה נימים, שנאמר «לַמְנַצֵּחַ עַל הַשְּׁמִינִית» (תהלים י״ב, א׳). בכינור של מקדש היו שבעה, ובשל העולם הבא עשרה.',
    },
    citation: { en: 'Arachin 13b · Tehillim 12:1', he: 'ערכין י״ג ע״ב · תהלים י״ב, א׳' },
  },
  ten_strings: {
    measure: { en: '9 to unlimited · 10 strings · wood soundbox', he: '9 ומעלה ללא הגבלה · עשרה נימים' },
    detail: {
      en: 'Rabbi Yehudah says that the Kinnor of the World to Come has ten strings, as it says “on the asor and on the nevel” (Tehillim 92:4). The pegs stand here in two rows of five. The Kinnor of the Mikdash had seven strings, and that of the days of Mashiach has eight.',
      he: 'רבי יהודה אומר שכינור של העולם הבא יש בו עשרה נימים, שנאמר «עֲלֵי עָשׂוֹר וַעֲלֵי נָבֶל» (תהלים צ״ב, ד׳). היתדות עומדות כאן בשתי שורות של חמש. בכינור של מקדש היו שבעה נימים, ובשל ימות המשיח שמונה.',
    },
    citation: { en: 'Arachin 13b · Tehillim 92:4', he: 'ערכין י״ג ע״ב · תהלים צ״ב, ד׳' },
  },
  daily_machtah: {
    name: { en: 'Machtah shel Zahav (Every Day)', he: 'מחתה של זהב (בכל יום)' },
    measure: { en: '3 kav · pale gold · heavy, with a short handle', he: 'שלושה קבים · זהב ירוק · כבדה וידה קצרה' },
    detail: {
      en: 'Every day the Kohen scooped the coals with a silver pan of four kavin and emptied them into this golden pan of three. It was heavy, its handle was short and its gold was pale (yarok). On Yom Kippur the pan was light, with a long handle and red gold.',
      he: 'בכל יום היה חותה בשל כסף בת ארבעה קבים ומערה לתוך מחתה זו של זהב בת שלושה. היא הייתה כבדה, ידה קצרה וזהבה ירוק. ביום הכיפורים הייתה המחתה קלה, ידה ארוכה וזהבה אדום.',
    },
    citation: { en: 'Mishnah Yoma 4:4 · Yoma 43b–45a · Avodas Yom HaKippurim 2:5', he: 'משנה יומא ד׳, ד׳ · יומא מ״ג ע״ב–מ״ה ע״א · עבודת יום הכיפורים ב׳, ה׳' },
  },
} as const satisfies Readonly<Record<string, Partial<Omit<KliPartInfo, 'id'>>>>;

/** The words on the card of a vessel that a chosen reading changes. */
const CARD_OF_READING = {
  curved_branches: {
    summary: {
      en: 'Beaten from one solid talent of pure gold with six rounded branches (Maaseh Choshev 7, Ibn Ezra’s short commentary), seven oil lamps angled toward the central Ner HaMa’aravi, and the three-step Even HaMa’alos.',
      he: 'מקשה אחת מכיכר זהב טהור, שישה קנים מעוגלים (מעשה חושב ז׳, הפירוש הקצר של אבן עזרא), שבעה נרות הפונים אל הנר המערבי, ואבן המעלות בת שלוש מדרגות.',
    },
  },
  bowls_on_stacks: {
    summary: {
      en: 'Stands on the north side of the Heichal bearing two six-loaf stacks of folded Lechem HaPanim separated by 28 split golden reeds for air circulation, with a bowl of frankincense on the uppermost loaf of each stack.',
      he: 'עומד בצפון ההיכל ועליו שתי מערכות של שש חלות לחם הפנים, מופרדות ב־28 קנים חלולים לאוורור, ועל החלה העליונה של כל מערכה עומד בזיך של לבונה זכה.',
    },
  },
  yechezkel_altar: {
    subtitle: {
      en: 'Yechezkel’s altar: a wooden core wholly overlaid with pure gold, crown molding, four horns & Ketores hearth',
      he: 'מזבח יחזקאל: ליבת עץ המצופה כולה זהב טהור, זר זהב, ארבע קרנות וגג הקטורת',
    },
    measure: { en: '2 × 2 × 3 amos · 96 × 96 × 144 cm (1:1 scale)', he: '2 × 2 × 3 אמות · 96 × 96 × 144 ס״מ (קנה מידה מלא)' },
    summary: {
      en: 'The altar that Yechezkel measures in the Heichal, two amos square and three amos high. The verse calls it wood, and the gold covers all of it, so no wood is bare (Chagigah 27a).',
      he: 'המזבח שיחזקאל מודד בהיכל, שתי אמות על שתי אמות וגובהו שלוש אמות. הכתוב קורא לו עץ, והזהב מכסה את כולו, ואין בו עץ גלוי (חגיגה כ״ז ע״א).',
    },
    citation: { en: 'Yechezkel 41:22 · Chagigah 27a', he: 'יחזקאל מ״א, כ״ב · חגיגה כ״ז ע״א' },
  },
  two_dadim: {
    title: { en: 'Kiyor & Kano · Before Ben Katin', he: 'הכיור וכנו' },
    subtitle: { en: 'Copper laver forged from the mirrors of the Tzov’os with its two original spouts', he: 'כיור נחושת ממראות הצובאות עם שני דדיו הראשונים' },
    measure: { en: 'Illustrative · Basin ~4 × 2 amos (1:1 scale)', he: 'להמחשה · אגן כ־4 × 2 אמות (קנה מידה מלא)' },
    summary: {
      en: 'The Kiyor between the Ulam and the Outer Altar, as it was before Ben Katin. It had only two spouts. He made twelve for it, and the Muchni that kept its water from becoming unfit overnight.',
      he: 'הכיור שבין האולם ולמזבח, כפי שהיה קודם בן קטין. לא היו לו אלא שני דדים. בן קטין עשה לו שנים עשר, ואף את המוכני שלא יהיו מימיו נפסלים בלינה.',
    },
  },
  rambam_holding_tank: {
    subtitle: {
      en: 'Copper laver with 12 spouts & Ben Katin’s non-sacred holding reservoir (Rambam)',
      he: 'כיור נחושת עם 12 דדים ומכל המוכני של בן קטין (שיטת הרמב״ם)',
    },
    measure: {
      en: 'Illustrative · Basin ~4 × 2 amos · Adjacent holding reservoir (1:1 scale)',
      he: 'להמחשה · אגן כ־4 × 2 אמות · מכל מים סמוך (קנה מידה מלא)',
    },
    summary: {
      en: 'Between the Ulam and Outer Altar, twelve bronze spouts allowed twelve Kohanim to sanctify hands and feet simultaneously. Following the Rambam (Beis HaBechirah 3:18; Peirush HaMishnayos Yoma 3:10), Ben Katin’s Muchni is shown as an adjacent non-sacred (chulin) holding reservoir feeding the Kiyor so its water stayed fit overnight. Pedestal options follow Tosafos (Zevachim 22a), and exact contours are illustrative.',
      he: 'בין האולם ולמזבח, שנים עשר דדי נחושת איפשרו לשנים עשר כהנים לקדש ידיהם ורגליהם כאחד. לפי שיטת הרמב״ם (הלכות בית הבחירה ג׳, י״ח; פירוש המשניות יומא ג׳, י׳), המוכני של בן קטין מוצג כמכל חולין סמוך המזין את הכיור כדי שלא ייפסלו מימיו בלינה. אפשרויות הכן עוקבות אחר תוספות (זבחים כ״ב ע״א), והמתאר המדויק להמחשה.',
    },
  },
} as const satisfies Readonly<Record<string, Partial<Omit<InspectableKliMeta, 'id' | 'sourceId'>>>>;

/** The card of a vessel under the readings in force. */
function cardOf(id: InspectableKliId | null): InspectableKliMeta {
  const card = INSPECTABLE_KEILIM.find((k) => k.id === id) ?? INSPECTABLE_KEILIM[0]!;
  const shittah = studioShittah();
  const reading =
    id === 'menorah' && shittah.menorahBranches === 'curved' ? CARD_OF_READING.curved_branches
    : id === 'shulchan' && bowlsOnStacks(shittah) ? CARD_OF_READING.bowls_on_stacks
    : id === 'mizbeach_hazahav' && shittah.incenseAltar === 'yechezkel_2x2x3' ? CARD_OF_READING.yechezkel_altar
    : id === 'kiyor' && shittah.kiyorSpigots === 'original_2' ? CARD_OF_READING.two_dadim
    : id === 'kiyor' && shittah.kiyorMuchni === 'rambam_holding_tank' ? CARD_OF_READING.rambam_holding_tank
    : null;
  return reading ? { ...card, ...reading } : card;
}

/** The bowls stand on the loaves by choice, and on a table that the loaves fill from end to end. */
const bowlsOnStacks = (shittah: StudioShittah): boolean => shittah.shulchanDimensions === 'r_yehudah_10x5' || shittah.bazichimPlacement === 'rashi_atop';

// ---------------------------------------------------------------------------
// Internal Types & Helpers
// ---------------------------------------------------------------------------

interface ClonedMatRecord {
  readonly material: THREE.Material;
  readonly isXrayTarget: boolean;
  readonly origTransparent: boolean;
  readonly origOpacity: number;
  readonly origDepthWrite: boolean;
  readonly origSide: THREE.Side;
  readonly origColor?: THREE.Color;
  readonly origEmissive?: THREE.Color;
  readonly origEmissiveIntensity?: number;
}

interface PartRuntime {
  readonly info: KliPartInfo;
  readonly root: THREE.Group;
  readonly amosGroup: THREE.Group;
  readonly mats: ClonedMatRecord[];
}

interface VesselBuildContext {
  readonly materials: MaterialLibrary;
  readonly unitScale: number;
  readonly display: THREE.Group;
  finish(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial;
  readonly parts: PartRuntime[];
  readonly effects: AnimatedEffect[];
  readonly animatedMats: { update(elapsed: number): void }[];
  readonly ownedTextures: THREE.Texture[];
  addPart(info: KliPartInfo): { root: THREE.Group; amosGroup: THREE.Group };
  ownTexture(tex: THREE.Texture): THREE.Texture;
}

/**
 * The Shittos that the Studio follows: loaf shape, Me'il bells & placement, Techeiles and Argaman hue, Aron poles, Menorah
 * branches/base/goblets/wicks, Shulchan Misgeres & dimensions, place of the Bazichim, golden altar, Kiyor spouts, Yam shel Shlomo
 * shape, Choshen inscriptions, and Tzitz cords.
 */
type StudioShittah = Pick<ShittahOptions, 'lechemShape' | 'meilBells' | 'tzitzLines' | 'menorahBranches' | 'kiyorSpigots' | 'incenseAltar' | 'bazichimPlacement' | 'choshenTribeOrder' | 'choshenUrimMode'> & {
  argamanHue: ArgamanOption;
  aronPoles: 'rashi_long' | 'ramban_short';
  menorahBase: 'rambam_tripod' | 'rashi_box';
  menorahEmergency?: MenorahEmergencyOption;
  menorahGoblets: MenorahGobletsOption;
  nerMaaraviWicks: NerMaaraviWicksOption;
  shulchanMisgeres: 'rambam_below' | 'rashi_above';
  shulchanDimensions?: ShulchanDimensionsOption;
  yamShelShlomoShape?: 'square_cylinder' | 'full_cylinder';
  techeilesHue: TecheilesOption;
  meilBellsPlacement: MeilBellsPlacementOption;
  tzitzCords?: TzitzCordsOption;
  ephodSilhouette?: EphodSilhouetteOption;
  altarHornsHollow?: AltarHornsOption;
  kiyorMuchni?: KiyorMuchniOption;
  aronZerCrown?: AronZerCrownOption;
  evenHaMaalosPlacement?: EvenHaMaalosOption;
  kiyorPedestalShape?: KiyorPedestalOption;
  machtahGoldHue?: MachtahGoldHueOption;
  sacredLiquidMeasures?: SacredLiquidMeasuresOption;
  magrefahForm?: MagrefahFormOption;
  yomKippurGoralosMaterial?: GoralosMaterialOption;
  kinnorStringsEra?: KinnorStringsOption;
  choshenPouchCutaway?: ChoshenPouchOption;
  bigdeiLavanGrade?: BigdeiLavanGradeOption;
  kodsheiKodashimAltarTop?: KodsheiAltarTopOption;
};
let chosenShittah: Partial<StudioShittah> | null = null;
/** Counts the calls of `setKeilimStudioShittah`, so that a stage knows when to look at the readings again. */
let shittahEdition = 0;
/** Each reading that a vessel asked for while it was built, with the answer it got. */
type ReadingsUsed = Map<keyof StudioShittah, unknown>;
let readingsUsed: ReadingsUsed | null = null;

/** Tell the Studio which Shittos are in force. Pass null to read them again from the address and the browser storage. */
export function setKeilimStudioShittah(options: (Partial<ShittahOptions> & Partial<StudioShittah>) | null): void {
  chosenShittah = options ? canonicalizeShittah({ ...options }) : null;
  shittahEdition++;
}

let activeStudioStage: KeilimInspectorStage | null = null;
let pendingBottomFraction = 0;

/**
 * Notify the active Keilim Studio stage how much of the bottom portrait viewport is covered
 * by an expanded mobile dock sheet (0..0.6), so the vessel lifts cleanly into the open upper band.
 */
export function setKeilimStudioBottomFraction(fraction: number): void {
  pendingBottomFraction = Number.isFinite(fraction) ? Math.max(0, Math.min(0.6, fraction)) : 0;
  activeStudioStage?.setViewportBottomFraction(pendingBottomFraction);
}

/** The Shittos in force, for the builder of a vessel. Every reading that it takes from here is noted in `readingsUsed`. */
function studioShittah(): StudioShittah {
  const used = readingsUsed;
  return !used ? shittahInForce() : new Proxy(shittahInForce(), {
    get(all, key: keyof StudioShittah) {
      used.set(key, all[key]);
      return all[key];
    },
  });
}

/** The choice made with `setKeilimStudioShittah`, else the one the page remembers. */
function shittahInForce(): StudioShittah {
  let chosen: Partial<ShittahOptions> | null = chosenShittah;
  if (!chosen && typeof window !== 'undefined') {
    let text: string | null = new URLSearchParams(window.location.search).get('shittah');
    try {
      text ??= window.localStorage.getItem('beis-hamikdash:shittah');
    } catch {
      // Storage can be closed to the page.
    }
    const read: Record<string, unknown> = {};
    for (const part of (text ?? '').split(',')) {
      const [key, value] = part.split(':');
      const preset = SHITTAH_PRESETS.find(({ id }) => id === key);
      const control = SHITTAH_CONTROLS.find((c) => c.key === key);
      if (preset) Object.assign(read, preset.options);
      else if (control && value !== undefined) {
        const option = resolveShittahValue(control.key, value);
        if (option !== undefined) read[control.key] = option;
      }
    }
    chosen = read as Partial<ShittahOptions>;
  }
  const ext = chosen as Partial<StudioShittah> | null;
  return {
    lechemShape: chosen?.lechemShape ?? DEFAULT_SHITTAH.lechemShape,
    meilBells: chosen?.meilBells ?? DEFAULT_SHITTAH.meilBells,
    menorahBranches: chosen?.menorahBranches ?? DEFAULT_SHITTAH.menorahBranches,
    kiyorSpigots: chosen?.kiyorSpigots ?? DEFAULT_SHITTAH.kiyorSpigots,
    incenseAltar: chosen?.incenseAltar ?? DEFAULT_SHITTAH.incenseAltar,
    bazichimPlacement: chosen?.bazichimPlacement ?? DEFAULT_SHITTAH.bazichimPlacement,
    argamanHue: ext?.argamanHue ?? 'rambam_crimson',
    aronPoles: ext?.aronPoles ?? 'rashi_long',
    menorahBase: ext?.menorahBase ?? 'rambam_tripod',
    menorahEmergency: ext?.menorahEmergency ?? DEFAULT_SHITTAH.menorahEmergency,
    menorahGoblets: ext?.menorahGoblets ?? DEFAULT_SHITTAH.menorahGoblets,
    nerMaaraviWicks: ext?.nerMaaraviWicks ?? 'middle_inward',
    shulchanMisgeres: ext?.shulchanMisgeres ?? 'rambam_below',
    shulchanDimensions: ext?.shulchanDimensions ?? 'r_meir_12x6',
    yamShelShlomoShape: ext?.yamShelShlomoShape ?? 'square_cylinder',
    techeilesHue: ext?.techeilesHue ?? 'murex_sky',
    meilBellsPlacement: ext?.meilBellsPlacement ?? 'between_pomegranates',
    tzitzCords: ext?.tzitzCords ?? 'three_cords',
    tzitzLines: chosen?.tzitzLines ?? DEFAULT_SHITTAH.tzitzLines,
    ephodSilhouette: ext?.ephodSilhouette ?? 'rashi_apron',
    altarHornsHollow: ext?.altarHornsHollow ?? 'rambam_hollow',
    kiyorMuchni: ext?.kiyorMuchni ?? 'rashi_winch_wheel',
    aronZerCrown: ext?.aronZerCrown ?? 'rashi_raised_crown',
    evenHaMaalosPlacement: ext?.evenHaMaalosPlacement ?? 'broad_three_step',
    kiyorPedestalShape: normalizeKiyorPedestal(ext?.kiyorPedestalShape),
    machtahGoldHue: ext?.machtahGoldHue ?? 'zahav_yarok_daily',
    sacredLiquidMeasures: ext?.sacredLiquidMeasures ?? 'seven_separate',
    magrefahForm: ext?.magrefahForm ?? 'hundred_sound_organ',
    yomKippurGoralosMaterial: ext?.yomKippurGoralosMaterial ?? 'gold_yehoshua_ben_gamla',
    kinnorStringsEra: ext?.kinnorStringsEra ?? 'seven_strings_temple',
    choshenTribeOrder: chosen?.choshenTribeOrder ?? DEFAULT_SHITTAH.choshenTribeOrder,
    choshenUrimMode: chosen?.choshenUrimMode ?? DEFAULT_SHITTAH.choshenUrimMode,
    choshenPouchCutaway: ext?.choshenPouchCutaway ?? 'closed_breastplate',
    bigdeiLavanGrade: ext?.bigdeiLavanGrade ?? 'chachamim_18_maneh',
    kodsheiKodashimAltarTop: ext?.kodsheiKodashimAltarTop ?? 'floor_north_only',
  };
}

/** The Studio header takes about this many pixels from the top of the canvas, and a canvas shorter than the second number needs room for it. */
const STUDIO_HEADER_PX = 196;
const STUDIO_LANDSCAPE_HEADER_PX = 82;
const STUDIO_LANDSCAPE_DOCK_PX = 50;
const STUDIO_SHORT_SCREEN = 760;

function createContactAoTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  // Normalized radial falloff (1.0 -> 0.52 -> 0.0) so material.opacity sets peak darkness directly:
  // exhibit decal 0.46 -> 0.24 -> 0.0, rotunda column AO 0.34 -> 0.18 -> 0.0.
  grad.addColorStop(0, 'rgba(5, 3, 1, 1)');
  grad.addColorStop(0.55, 'rgba(5, 3, 1, 0.52)');
  grad.addColorStop(1, 'rgba(5, 3, 1, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const hand = TEFACH / AMAH;
const sides = [-1, 1] as const;
const tau = Math.PI * 2;
const origin: Vec3 = [0, 0, 0];
const upVec = new THREE.Vector3(0, 1, 0);
const mid = (a: number, b: number) => (a + b) / 2;

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

function ease(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function makeNoPointLightStd(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial(params);
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
  return mat;
}

function makeAcaciaMat(m: MaterialLibrary): THREE.MeshStandardMaterial {
  const acacia = m.lebanonCedar.clone();
  acacia.name = 'Studio Acacia';
  acacia.onBeforeCompile = m.lebanonCedar.onBeforeCompile;
  acacia.customProgramCacheKey = m.lebanonCedar.customProgramCacheKey;
  acacia.color.set(COLORS.acacia);
  acacia.defines = { ...acacia.defines, TB_NO_POINT_LIGHTS: '' };
  return acacia;
}

function makeMachtahGoldMat(ctx: VesselBuildContext): THREE.MeshStandardMaterial {
  const isParvayim = (studioShittah().machtahGoldHue ?? 'zahav_yarok_daily') === 'zahav_parvayim_yk';
  const mat = ctx.finish({
    name: isParvayim ? 'Machtah Zahav Parvayim' : 'Machtah Zahav Yarok',
    color: isParvayim ? 0xd87c3c : 0xd8cf78,
    metalness: isParvayim ? 0.92 : 0.90,
    roughness: isParvayim ? 0.22 : 0.26,
    side: THREE.FrontSide,
    vertexColors: true,
  });
  mat.userData.machtahGold = true;
  return mat;
}

function makeSapphireStoneMat(): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    name: 'Sapphire Luchos',
    color: 0x264c8c,
    roughness: 0.30,
    metalness: 0.14,
    clearcoat: 0.42,
    clearcoatRoughness: 0.22,
  });
  mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
  return mat;
}

/** Dispose the unused room-detail geometries after building a studio close-up. */
function disposeScratchGroup(group: THREE.Group): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      obj.geometry.dispose();
    }
  });
  group.clear();
}

/**
 * On WebGPU the scene has already swapped the materials of a vessel for node materials when they come to be isolated.
 * Those extend NodeMaterial, so `instanceof` does not find them. Ask for the marks that both kinds carry.
 */
const isShaderDriven = (material: THREE.Material): boolean =>
  material instanceof THREE.ShaderMaterial || material.userData.tslFromShader === true;
const isStandard = (material: THREE.Material): material is THREE.MeshStandardMaterial =>
  (material as THREE.MeshStandardMaterial).isMeshStandardMaterial === true;

/** Clone a material cleanly for per-part isolation (clipping, xray, selection tint) without mutating shared library materials. */
function cloneIsolatedMaterial(src: THREE.Material, isXrayTarget: boolean, hasVertexColor = true, frontOnly = false): ClonedMatRecord {
  // ShaderMaterials (animated flames, smoke, water) should not be cloned into broken uniforms;
  // they are already freshly allocated per vessel and owned by AnimatedEffect / animatedMats.
  if (isShaderDriven(src)) {
    return {
      material: src,
      isXrayTarget: false,
      origTransparent: src.transparent,
      origOpacity: src.opacity,
      origDepthWrite: src.depthWrite,
      origSide: src.side,
    };
  }
  const cloned = src.clone();
  if (frontOnly && !cloned.transparent) cloned.side = THREE.FrontSide;
  if (src.onBeforeCompile) cloned.onBeforeCompile = src.onBeforeCompile;
  if (src.customProgramCacheKey) cloned.customProgramCacheKey = src.customProgramCacheKey;
  if (isStandard(cloned)) {
    cloned.defines = { ...cloned.defines, TB_NO_POINT_LIGHTS: '' };
    if (cloned.envMap) cloned.envMap = null;
    // Guard against vertexColors:true on geometries that lack a vertex color attribute (prevents black gold!).
    if (cloned.vertexColors && !hasVertexColor) {
      cloned.vertexColors = false;
    }
    // Give high-metalness gold/bronze subtle museum-studio warmth so polished facets gleam cleanly against dark studio backdrop.
    if (cloned.metalness >= 0.7) {
      cloned.envMapIntensity = Math.max(cloned.envMapIntensity ?? 1, 1.55);
      if (cloned.emissiveIntensity === 0) {
        cloned.emissive.setHex(0x281b05);
        cloned.emissiveIntensity = 0.22;
      }
    }
  }
  const rec: ClonedMatRecord = {
    material: cloned,
    isXrayTarget,
    origTransparent: cloned.transparent,
    origOpacity: cloned.opacity,
    origDepthWrite: cloned.depthWrite,
    origSide: cloned.side,
    origColor: 'color' in cloned && cloned.color instanceof THREE.Color ? cloned.color.clone() : undefined,
    origEmissive: 'emissive' in cloned && cloned.emissive instanceof THREE.Color ? cloned.emissive.clone() : undefined,
    origEmissiveIntensity:
      'emissiveIntensity' in cloned && typeof cloned.emissiveIntensity === 'number'
        ? cloned.emissiveIntensity
        : undefined,
  };
  return rec;
}

// ---------------------------------------------------------------------------
// Goldsmith's Kit: the finer solids of the Studio close-ups (all in amos)
// ---------------------------------------------------------------------------

/** One corner of a section: its place across, its height, and its tone (1 is bright gold, 0 the bottom of a hollow). */
type Section = readonly (readonly [across: number, y: number, light?: number])[];

const point = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const axisX = new THREE.Vector3(1, 0, 0);

/** The size of one repeat of the material's texture, in amos. */
function tileAmos(mat: THREE.Material): readonly [number, number] {
  const tile = mat.userData.tileMeters as readonly [number, number] | undefined;
  return tile ? [tile[0] / AMAH, tile[1] / AMAH] : [1, 1];
}

/** An indexed body from plain lists. Without `normal`, the normals are smoothed over the shared corners. */
function solidBody(position: number[], normal: number[] | null, uv: number[], light: number[], index: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  if (normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  else g.computeVertexNormals();
  return tone(g, (i) => light[i]!);
}

/**
 * A moulding run around a rectangle of `w` by `d` with true mitres at its four corners. In `section`, `across` counts outward from
 * the edge of the rectangle. A section is a closed ring of metal. With `filled` it runs open from the bottom to the top, and a flat
 * lid closes the middle at either end, which makes a slab with moulded edges. Bends under about 37 degrees are rounded.
 */
function moulding(parent: THREE.Group, mat: THREE.Material, p: Vec3, w: number, d: number, section: Section, filled = false): THREE.Mesh {
  const turn = section.reduce((sum, [a, h], i) => {
    const [b, k] = section[(i + 1) % section.length]!;
    return sum + a * k - b * h;
  }, 0);
  const s = (filled ? section[0]![1] > section.at(-1)![1] : turn < 0) ? [...section].reverse() : section;
  const [tu, tv] = tileAmos(mat);
  const count = filled ? s.length - 1 : s.length;
  const faces: { a: Section[number]; b: Section[number]; n: readonly [number, number]; from: number; to: number }[] = [];
  let run = 0;
  for (let i = 0; i < count; i++) {
    const [a, b] = [s[i]!, s[(i + 1) % s.length]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 1e-7) continue;
    faces.push({ a, b, n: [(b[1] - a[1]) / length, (a[0] - b[0]) / length], from: run, to: (run += length) });
  }
  const bend = (i: number, j: number): readonly [number, number] => {
    const [n, m] = [faces[i]!.n, faces[j]?.n];
    if (!m || n[0] * m[0] + n[1] * m[1] < 0.8) return n;
    const length = Math.hypot(n[0] + m[0], n[1] + m[1]);
    return [(n[0] + m[0]) / length, (n[1] + m[1]) / length];
  };
  const [position, normal, uv, light, index]: number[][] = [[], [], [], [], []];
  for (let q = 0; q < 4; q++) {
    const [c, z] = [[1, 0], [0, 1], [-1, 0], [0, -1]][q]!;
    const [reach, half] = q % 2 ? [d / 2, w / 2] : [w / 2, d / 2];
    faces.forEach(({ a, b, from, to }, i) => {
      const last = filled ? -1 : faces.length - 1;
      const na = bend(i, i ? i - 1 : last);
      const nb = bend(i, i < faces.length - 1 ? i + 1 : filled ? -1 : 0);
      const first = light!.length;
      for (const [corner, n, v, e] of [[a, na, from, -1], [b, nb, to, -1], [b, nb, to, 1], [a, na, from, 1]] as const) {
        const [out, along] = [reach + corner[0], e * (half + corner[0])];
        position!.push(c! * out - z! * along, corner[1], z! * out + c! * along);
        normal!.push(c! * n[0], n[1], z! * n[0]);
        uv!.push(along / tu, v / tv);
        light!.push(corner[2] ?? 1);
      }
      index!.push(first, first + 1, first + 2, first, first + 2, first + 3);
    });
  }
  if (filled) {
    for (const [corner, up] of [[s[0]!, -1], [s.at(-1)!, 1]] as const) {
      const first = light!.length;
      const [x, z] = [w / 2 + corner[0], d / 2 + corner[0]];
      for (const [i, j] of [[-1, -1], [-1, 1], [1, 1], [1, -1]] as const) {
        position!.push(i * x, corner[1], j * z);
        normal!.push(0, up, 0);
        uv!.push((i * x) / tu, (j * z) / tv);
        light!.push(corner[2] ?? 1);
      }
      const [k, l] = up > 0 ? [1, 2] : [2, 1];
      index!.push(first, first + k, first + l, first, first + k + 1, first + l + 1);
    }
  }
  return mesh(parent, mat, solidBody(position!, normal!, uv!, light!, index!), p);
}

/** Many copies of one small piece, set as one indexed body. The piece itself is freed. */
function strew(parent: THREE.Group, mat: THREE.Material, piece: THREE.BufferGeometry, places: readonly THREE.Matrix4[]): THREE.Mesh {
  const from = piece.index!;
  const corners = piece.getAttribute('position').count;
  const out = new THREE.BufferGeometry();
  const turn = new THREE.Matrix3();
  const v = new THREE.Vector3();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) {
    const source = piece.getAttribute(name);
    const data = new Float32Array(corners * places.length * size).fill(1);
    if (source) {
      places.forEach((place, k) => {
        turn.getNormalMatrix(place);
        for (let i = 0; i < corners; i++) {
          const spot = (k * corners + i) * size;
          v.set(source.getX(i), source.getY(i), size > 2 ? source.getZ(i) : 0);
          if (name === 'position') v.applyMatrix4(place);
          if (name === 'normal') v.applyMatrix3(turn).normalize();
          data[spot] = v.x;
          data[spot + 1] = v.y;
          if (size > 2) data[spot + 2] = v.z;
        }
      });
    }
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  const index = new Uint32Array(from.count * places.length);
  for (let k = 0; k < places.length; k++) for (let i = 0; i < from.count; i++) index[k * from.count + i] = from.getX(i) + k * corners;
  out.setIndex(new THREE.BufferAttribute(index, 1));
  piece.dispose();
  return mesh(parent, mat, out);
}

/** A place for `strew`: where the piece stands, its size, and its turn about Z (or about the given axis). */
function put(p: Vec3, size: number | Vec3 = 1, angle = 0, axis: 'x' | 'y' | 'z' = 'z'): THREE.Matrix4 {
  const scale = typeof size === 'number' ? point(size, size, size) : point(...size);
  return new THREE.Matrix4().compose(point(...p), new THREE.Quaternion().setFromAxisAngle(point(+(axis === 'x'), +(axis === 'y'), +(axis === 'z')), angle), scale);
}

/** Points at an even pitch around a rectangle, with one on every corner. */
function rectangleRun(y: number, w: number, d: number, pitch: number): Vec3[] {
  const [nx, nz] = [Math.max(1, Math.round(w / pitch)), Math.max(1, Math.round(d / pitch))];
  const spots: Vec3[] = [];
  for (const s of sides) {
    for (let i = 0; i < nx; i++) spots.push([s * w * (i / nx - 0.5), y, (s * d) / 2]);
    for (let i = 0; i < nz; i++) spots.push([(-s * w) / 2, y, s * d * (i / nz - 0.5)]);
  }
  return spots;
}

/** A round stud that rises along +Y. It leaves out the foot of the ball, which is sunk in its bed. */
const stud = (around = 8, rows = 2): THREE.BufferGeometry => new THREE.SphereGeometry(1, around, rows, 0, tau, 0, 0.62 * Math.PI);
/** The same stud, facing +Z. */
const studOut = (around = 8, rows = 2): THREE.BufferGeometry => stud(around, rows).rotateX(Math.PI / 2);

/** A row of round beads about a rectangle. A bead sits on each corner, and the others fall at an even pitch between them. */
function beadRow(parent: THREE.Group, mat: THREE.Material, y: number, w: number, d: number, r: number, pitch: number): void {
  strew(parent, mat, stud(), rectangleRun(y, w, d, pitch).map((p) => put(p, r)));
}

/** A round wire along `path`, with a flat end on either side. `r` may change on the way, from f = 0 to f = 1. */
function wire(
  parent: THREE.Group, mat: THREE.Material, path: readonly THREE.Vector3[], r: number | ((f: number) => number),
  around = 6, light: (f: number) => number = () => 1,
): THREE.Mesh {
  const [tu, tv] = tileAmos(mat);
  const [position, normal, uv, tones, index]: number[][] = [[], [], [], [], []];
  const radius = typeof r === 'number' ? () => r : r;
  const [along, side, up, out] = [point(0, 0, 0), point(0, 0, 0), point(0, 0, 0), point(0, 0, 0)];
  const last = path.length - 1;
  let run = 0;
  path.forEach((p, i) => {
    along.subVectors(path[Math.min(last, i + 1)]!, path[Math.max(0, i - 1)]!).normalize();
    if (!i) side.set(Math.abs(along.y) < 0.9 ? 0 : 1, Math.abs(along.y) < 0.9 ? 1 : 0, 0);
    else run += p.distanceTo(path[i - 1]!);
    // Carry the frame from the point before, so that the wire does not twist.
    side.addScaledVector(along, -side.dot(along)).normalize();
    up.crossVectors(along, side);
    const [f, first] = [i / last, tones!.length];
    for (let j = 0; j <= around; j++) {
      const a = (tau * j) / around;
      out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
      position!.push(p.x + out.x * radius(f), p.y + out.y * radius(f), p.z + out.z * radius(f));
      normal!.push(out.x, out.y, out.z);
      uv!.push(run / tu, (j / around) * Math.max(1, Math.round((tau * radius(f)) / tv)));
      tones!.push(light(f));
      if (i < last && j < around) {
        const next = first + around + 1;
        index!.push(first + j, first + j + 1, next + j, first + j + 1, next + j + 1, next + j);
      }
    }
  });
  for (const [ring, way] of [[0, -1], [last * (around + 1), 1]] as const) {
    if (radius(ring ? 1 : 0) < 1e-6) continue;
    const first = tones!.length;
    along.subVectors(path[ring ? last : 1]!, path[ring ? last - 1 : 0]!).normalize().multiplyScalar(way);
    for (let j = 0; j < around; j++) {
      position!.push(...position!.slice((ring + j) * 3, (ring + j) * 3 + 3));
      normal!.push(along.x, along.y, along.z);
      uv!.push(0, 0);
      tones!.push(light(ring ? 1 : 0));
      if (j > 1) index!.push(first, ...(way > 0 ? [first + j - 1, first + j] : [first + j, first + j - 1]));
    }
  }
  return mesh(parent, mat, solidBody(position!, normal!, uv!, tones!, index!));
}

/** `steps` + 1 even points on a smooth curve through `through`. */
const curvePoints = (through: readonly Vec3[], steps: number): THREE.Vector3[] =>
  new THREE.CatmullRomCurve3(through.map((p) => point(...p))).getSpacedPoints(steps);

/** Strands plaited about a common line, as a cord of twisted gold wire or wool. `flat` presses the plait to a ribbon. */
function plait(
  parent: THREE.Group, mats: readonly THREE.Material[], line: readonly THREE.Vector3[], reach: number, r: number, turns: number, around = 5, flat = 1,
): THREE.Mesh[] {
  const last = line.length - 1;
  return mats.map((mat, k) => {
    const [along, side, up] = [point(0, 0, 0), point(0, 0, 0), point(0, 0, 0)];
    return wire(parent, mat, line.map((p, i) => {
      along.subVectors(line[Math.min(last, i + 1)]!, line[Math.max(0, i - 1)]!).normalize();
      if (!i) side.set(Math.abs(along.x) < 0.9 ? 1 : 0, 0, Math.abs(along.x) < 0.9 ? 0 : 1);
      side.addScaledVector(along, -side.dot(along)).normalize();
      up.crossVectors(along, side);
      const a = tau * ((turns * i) / last + k / mats.length);
      return p.clone().addScaledVector(side, reach * Math.cos(a)).addScaledVector(up, reach * flat * Math.sin(a));
    }), r, around);
  });
}

/**
 * A chased leaf of unit size: it lies on the ground z = 0, runs from the stem at y = 0 to its tip at y = 1, is 2 wide, and rises
 * to 1 along a sharp midrib. `veined` rounds the blade to either side of the rib and costs 32 triangles, not 16.
 */
function leafGeometry(veined = false): THREE.BufferGeometry {
  const across: readonly (readonly [number, number, number])[] = veined
    ? [[-1, -0.12, 0.35], [-0.5, 0.62, 0.8], [0, 1, 1], [0.5, 0.62, 0.8], [1, -0.12, 0.35]]
    : [[-1, -0.12, 0.35], [0, 1, 1], [1, -0.12, 0.35]];
  const rows = [[0.2, 0.62, 0.62], [0.42, 1, 1], [0.66, 0.84, 0.86], [0.86, 0.42, 0.5]] as const;
  const n = across.length;
  const [position, uv, light, index]: number[][] = [[0, 0, 0], [0, 0], [0.4], []];
  for (const [y, width, high] of rows) {
    for (const [x, z, lit] of across) {
      position!.push(x * width, y, z * high);
      uv!.push(x * width * 0.1, y * 0.1);
      light!.push(lit);
    }
  }
  position!.push(0, 1, 0.05);
  uv!.push(0, 0.1);
  light!.push(0.8);
  const tip = light!.length - 1;
  for (let j = 0; j < n - 1; j++) {
    index!.push(0, 2 + j, 1 + j, tip, tip - n + j, tip - n + j + 1);
    for (let i = 0; i < rows.length - 1; i++) {
      const a = 1 + i * n + j;
      index!.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
    }
  }
  return solidBody(position!, null, uv!, light!, index!);
}

/** A turned solid along `axis`, whose texture keeps its true size. A point that stands twice in the profile makes a sharp edge. */
function lathed(
  parent: THREE.Group, mat: THREE.Material, p: Vec3, axis: 'x' | 'y' | 'z', profile: Section, segments: number,
  press?: Parameters<typeof chased>[2], way = 1,
): THREE.Mesh {
  const g = chased(profile, segments, press);
  const [tu, tv] = tileAmos(mat);
  const [uv, n] = [g.getAttribute('uv'), profile.length];
  const turns = Math.max(1, Math.round((tau * Math.max(...profile.map(([r]) => r))) / tu));
  const run = [0];
  for (let i = 1; i < n; i++) run.push(run[i - 1]! + Math.hypot(profile[i]![0] - profile[i - 1]![0], profile[i]![1] - profile[i - 1]![1]));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * turns, run[i % n]! / tv);
  if (axis === 'z') g.rotateX((way * Math.PI) / 2);
  if (axis === 'x') g.rotateZ((-way * Math.PI) / 2);
  if (axis === 'y' && way < 0) g.rotateX(Math.PI);
  return mesh(parent, mat, g, p);
}

/**
 * The Zer Zahav in goldsmith's work, `h` high from `y` (Shemos 25:11, 25:24, 30:3). A stepped and coved band runs around the rim with
 * mitred corners. A frieze in its face carries a scroll of gold wire with a grain in every bend, a boss covers each mitre, and a row of
 * beads stands on the lip.
 */
function zerZahav(parent: THREE.Group, gold: THREE.Material, y: number, w: number, d: number, h: number): void {
  const scaled = (list: Section): Section => list.map(([a, k, light = 1]) => [a * h, k * h, light] as const);
  moulding(parent, gold, [0, y, 0], w, d, scaled([
    [-0.4, 0, 0.4], [0.16, 0, 0.6], [0.16, 0.1], [0.07, 0.13, 0.35], [0, 0.2, 0.3], [0.02, 0.28, 0.45], [0.1, 0.35, 0.9], [0.16, 0.38],
    [0.16, 0.46], [0.09, 0.48, 0.5], [0.02, 0.5, 0.25], [0.02, 0.76, 0.25], [0.09, 0.78, 0.6], [0.13, 0.8], [0.13, 0.87], [0.02, 0.91], [-0.4, 0.91],
  ]));
  beadRow(parent, gold, y + 0.9 * h, w - 0.16 * h, d - 0.16 * h, 0.125 * h, 0.72 * h);
  const [face, middle, swing] = [0.045 * h, y + 0.63 * h, 0.08 * h];
  const grains: THREE.Matrix4[] = [];
  for (const across of [true, false]) {
    const [span, reach] = across ? [w, d / 2 + face] : [d, w / 2 + face];
    const waves = Math.round(span / (1.2 * h));
    for (const s of sides) {
      const spot = (u: number, k: number): THREE.Vector3 => (across ? point(u, k, s * reach) : point(s * reach, k, u));
      const steps = waves * 6;
      wire(parent, gold, Array.from({ length: steps + 1 }, (_, i) => spot(span * (i / steps - 0.5), middle + swing * Math.sin((tau * waves * i) / steps))), 0.026 * h, 4);
      for (let i = 0; i < waves * 2; i++) {
        grains.push(put(spot(span * ((i + 0.5) / (waves * 2) - 0.5), middle - (i % 2 ? -1 : 1) * swing * 0.42).toArray(), 0.044 * h));
      }
    }
  }
  strew(parent, gold, new THREE.SphereGeometry(1, 4, 2), grains);
  strew(parent, gold, new THREE.SphereGeometry(1, 10, 6), rectangleRun(middle, w + 0.03 * h, d + 0.03 * h, 1e9).map((p) => put(p, 0.135 * h)));
}

/**
 * One chased field on the wall of a gold-clad vessel, seen from +Z. A moulded border steps down to a sunk ground, a little browner
 * than the work that stands on it but still plainly gold: a double rosette in a ring, with paired leaves above and below it.
 */
function chasedField(field: THREE.Group, gold: THREE.Material, width: number, height: number): void {
  // The moulding runs around +Y, so lay it down with its top towards +Z.
  const lying = at(field, origin);
  lying.rotation.x = Math.PI / 2;
  moulding(lying, gold, origin, width, height, [
    [0, -0.01, 0.4], [0, 0.026, 0.7], [-0.006, 0.034], [-0.018, 0.034], [-0.023, 0.027, 0.7], [-0.027, 0.012, 0.3],
    [-0.031, 0.018, 0.7], [-0.037, 0.021], [-0.043, 0.018, 0.7], [-0.048, 0.0075, 0.3], [-0.066, 0.006, 0.62],
  ], true);
  const ground = 0.006;
  const r = width * 0.235;
  const petals: THREE.Matrix4[] = [];
  const leaves: THREE.Matrix4[] = [];
  for (let i = 0; i < 8; i++) {
    petals.push(new THREE.Matrix4().makeRotationZ((tau * i) / 8).multiply(put([0, r * 0.16, ground], [r * 0.2, r * 0.7, 0.024])));
    leaves.push(new THREE.Matrix4().makeRotationZ((tau * (i + 0.5)) / 8).multiply(put([0, r * 0.2, ground], [r * 0.1, r * 0.64, 0.013])));
  }
  lathed(field, gold, [0, 0, ground], 'z', [
    [r * 1.05, -0.004, 0.3], [r * 1.03, 0.008], [r * 0.99, 0.013], [r * 0.95, 0.008], [r * 0.93, -0.004, 0.3],
  ], 36);
  lathed(field, gold, [0, 0, ground], 'z', [[r * 0.27, 0, 0.3], [r * 0.26, 0.02, 0.5], [r * 0.19, 0.029], [r * 0.15, 0.027, 0.5], [r * 0.1, 0.035], [0, 0.038]], 16);
  const stem = height / 2 - 0.075 - r * 1.05;
  const pairs = Math.max(2, Math.round(stem / 0.11));
  for (const k of sides) {
    const spot = (x: number, up: number, z: number): Vec3 => [x, k * (r * 1.05 + up), z];
    wire(field, gold, [0, 0.35, 0.7, 1].map((f) => point(...spot(0, stem * 0.84 * f, ground + 0.004))), (f) => 0.0085 - 0.004 * f, 6);
    for (let i = 0; i < pairs; i++) {
      const f = i / pairs;
      for (const j of sides) {
        const lean = -j * k * (0.86 - 0.2 * f);
        leaves.push(put(spot(0, stem * (0.06 + 0.72 * f), ground), [r * (0.135 - 0.03 * f), (stem / pairs) * (1.12 - 0.2 * f), 0.016], (k < 0 ? Math.PI : 0) + lean));
      }
    }
    leaves.push(put(spot(0, stem * 0.76, ground), [r * 0.13, stem * 0.24, 0.018], k < 0 ? Math.PI : 0));
  }
  strew(field, gold, leafGeometry(true), petals);
  strew(field, gold, leafGeometry(), leaves);
}

/** The chased fields on the four walls of a vessel of `w` by `h` by `d`, between the heights `low` and `high`. */
function chasedWalls(g: THREE.Group, gold: THREE.Material, w: number, d: number, low: number, high: number): void {
  for (let q = 0; q < 4; q++) {
    const [span, reach] = q % 2 ? [d, w / 2] : [w, d / 2];
    const face = at(g, origin);
    face.rotation.y = (q * Math.PI) / 2;
    const count = Math.max(1, Math.round(span / 0.84));
    const width = (span - 0.1) / count;
    for (let j = 0; j < count; j++) chasedField(at(face, [(j - (count - 1) / 2) * width, mid(low, high), reach]), gold, width - 0.034, high - low);
  }
}

/**
 * The end of a carrying pole: grooved collars and a domed cap. The cap is a little thicker than the pole, so the pole slides in its
 * rings but does not slip out of them ("mispar'kin ve'ein nishmatin", Yoma 72a). It reaches 0.4 of the radius past `p`.
 */
function staveEnd(parent: THREE.Group, mat: THREE.Material, p: Vec3, axis: 'x' | 'z', way: number, radius: number): void {
  const R = radius;
  lathed(parent, mat, p, axis, ([
    [1.01, -2.86, 0.6], [1.24, -2.7], [1.22, -2.54], [1.05, -2.38, 0.3], [1.05, -2.12, 0.3], [1.34, -1.9],
    [1.4, -1.64], [1.28, -1.4], [1.08, -1.26, 0.35], [1.12, -1.1, 0.35], [1.32, -0.88], [1.3, -0.46], [0.98, 0.02], [0.5, 0.31], [0, 0.4],
  ] as const).map(([r, y, light]) => [r * R, y * R, light ?? 1] as const), 16, undefined, way);
}

/**
 * Finer work over a cast ring of `poleRings`, `aronShortRings` or `altarRings`: a stepped flange on the wall, two knuckles that
 * clasp the ring at its root, the ring itself in full round, and beaded lips on the sleeve. `p` is the middle of the pole, which
 * runs along `axis`, and the wall lies 1.4 radii behind it, away from `side`.
 */
function dressRing(parent: THREE.Group, mat: THREE.Material, p: Vec3, axis: 'x' | 'z', side: number, radius: number): void {
  const R = radius;
  const out = axis === 'x' ? 'z' : 'x';
  const spot = (away: number, along = 0): Vec3 => (axis === 'x' ? [p[0] + along, p[1], p[2] + side * away] : [p[0] + side * away, p[1], p[2] + along]);
  lathed(parent, mat, spot(-1.42 * R), out, ([
    [2.42, 0, 0.5], [2.46, 0.12], [2.32, 0.24], [2.06, 0.26, 0.4], [2.02, 0.34, 0.5], [1.96, 0.46], [1.74, 0.52], [1.5, 0.5, 0.5], [0, 0.5, 0.5],
  ] as const).map(([r, y, light]) => [r * R, y * R, light ?? 1] as const), 20, undefined, side);
  const studs = Array.from({ length: 10 }, (_, i): Vec3 => {
    const a = (tau * (i + 0.5)) / 10;
    const [u, v] = [2.24 * R * Math.cos(a), 2.24 * R * Math.sin(a)];
    const base = spot(-1.18 * R, u);
    return [base[0], base[1] + v, base[2]];
  });
  strew(parent, mat, axis === 'x' ? studOut(6).rotateY(side < 0 ? Math.PI : 0) : stud(6).rotateZ((-side * Math.PI) / 2), studs.map((q) => put(q, 0.15 * R)));
  ring(parent, mat, p, 1.48 * R, 0.41 * R, axis, 8, 26);
  for (const k of sides) {
    // Seat clasping knuckles on the outer flange face (-1.05 R) so they stay strictly outside inner acacia/gold shells.
    lathed(parent, mat, spot(-1.05 * R, k * 0.66 * R), axis, ([
      [0, -0.24, 0.5], [0.46, -0.24, 0.5], [0.56, -0.12], [0.56, 0.12], [0.46, 0.24, 0.5], [0, 0.24, 0.5],
    ] as const).map(([r, y, light]) => [r * R, y * R, light ?? 1] as const), 10);
    ring(parent, mat, spot(0, k * 0.68 * R), 1.2 * R, 0.13 * R, axis, 4, 18);
  }
}

/** Finer work over a Keren of `altarHorn`: a coved neck above its plinth and a mitred cornice about its hollow top (Shemos 30:2). */
function dressAltarHorn(horn: THREE.Group, gold: THREE.Material, [w, y, d]: Vec3): void {
  const [plinth, cap] = [Math.min(0.055, y * 0.24), Math.min(0.042, y * 0.18)];
  const [sw, sd] = [w * 0.88, d * 0.88];
  moulding(horn, gold, origin, w, d, [[-0.03, 0, 0.4], [0.008, 0, 0.5], [0.008, 0.018], [0.001, 0.026, 0.6], [0.001, plinth - 0.008], [-0.006, plinth + 0.001], [-0.03, plinth + 0.001]]);
  moulding(horn, gold, [0, plinth, 0], sw, sd, [[-0.01, 0, 0.3], [0.007, 0, 0.3], [0.009, 0.006], [0.006, 0.012, 0.8], [0.001, 0.02, 0.4], [-0.01, 0.02, 0.4]]);
  // A sunk panel on each of the four faces of the shaft.
  const [low, high] = [plinth + 0.03, y - cap - 0.022];
  for (let q = 0; q < 4; q++) {
    const face = at(horn, origin);
    face.rotation.y = (q * Math.PI) / 2;
    const lying = at(face, [0, mid(low, high), (q % 2 ? sw : sd) / 2]);
    lying.rotation.x = Math.PI / 2;
    moulding(lying, gold, origin, (q % 2 ? sd : sw) - 0.03, high - low, [
      [0, -0.004, 0.4], [0, 0.003, 0.8], [-0.004, 0.006], [-0.009, 0.006], [-0.013, 0.002, 0.3], [-0.019, 0.0015, 0.62],
    ], true);
  }
  moulding(horn, gold, [0, y - cap, 0], sw, sd, [
    [-0.01, -0.016, 0.3], [0.001, -0.016, 0.4], [0.005, -0.006, 0.7], [0.011, 0.001], [0.011, 0.007], [0.007, 0.011, 0.5], [0.013, 0.018],
    [0.014, cap - 0.008], [0.009, cap + 0.0015], [-0.03, cap + 0.0015], [-0.034, cap - 0.003, 0.6], [-0.036, cap - 0.02, 0.2], [-0.02, cap - 0.024, 0.2],
  ]);
}

/** The solid that `make` builds, without a parent, for `strew`. */
const loose = (make: (bench: THREE.Group) => THREE.Mesh): THREE.BufferGeometry => make(new THREE.Group()).geometry;

/** `count` places around the Y axis for `strew`. Each piece faces outward from a radius of `r`, leaning back by `lean`. */
function aboutAxis(count: number, r: number, y: number, size: number | Vec3 = 1, lean = 0, start = 0): THREE.Matrix4[] {
  return Array.from({ length: count }, (_, i) =>
    new THREE.Matrix4().makeRotationY((tau * (i + start)) / count).multiply(put([0, y, r], size, lean, 'x')));
}

/**
 * One of the four Senifim (Shemos 25:29, Menachos 94b): a turned upright on a spreading foot. At every course a double collar
 * carries two arms, and each arm ends in a fork that holds the end of a reed.
 */
function turnedStand(stand: THREE.Group, gold: THREE.Material, r: number, high: number, courses: readonly number[], forkScale = 1): void {
  lathed(stand, gold, origin, 'y', [
    [0, 0, 0.4], [0.046, 0, 0.4], [0.047, 0.012], [0.045, 0.024], [0.042, 0.036, 0.6], [0.041, 0.052], [0.038, 0.074, 0.7], [0.034, 0.094, 0.4], [r + 0.008, 0.106], [r, 0.122, 0.7],
    ...courses.flatMap((y, i) => ([
      [r, y - 0.23, 0.85], [0.048, y - 0.22, 0.8], [0.056, y - 0.208], [0.045, y - 0.192, 0.35], [0.045, y - 0.188, 0.35], [0.056, y - 0.172], [0.048, y - 0.16, 0.8], [r, y - 0.15, 0.85],
      // Sculpted collar seat cleanly beneath the central middle reed on the lower 4 three-reed courses (Menachos 97a).
      ...(i < 4
        ? ([
            [r, y - 0.032, 0.85], [0.054, y - 0.018], [r, y - 0.004, 0.85],
          ] as const)
        : []),
    ] as const)),
    [r, high - 0.12, 0.85], [0.050, high - 0.108], [0.036, high - 0.086, 0.3], [0.048, high - 0.06], [0.044, high - 0.026], [0.026, high - 0.005], [0, high],
  ], 9);
  const tips: THREE.Matrix4[] = [];
  const nodes: THREE.Matrix4[] = [];
  courses.forEach((y, i) => {
    const spread = (i === 4 ? 0.14 : 0.28) * forkScale;
    for (const k of sides) {
      wire(stand, gold, curvePoints([[k * 0.03, y - 0.19, 0], [k * spread * 0.6, y - 0.158, 0], [k * spread, y - 0.072, 0], [k * spread, y - 0.020, 0]], 7), (f) => 0.018 - 0.004 * f, 6);
      wire(stand, gold, curvePoints([[-0.052, 0.078], [-0.046, 0.024], [0, -0.018], [0.046, 0.024], [0.052, 0.078]].map(([x, up]): Vec3 => [k * spread + x!, y + up!, 0]), 8),
        (f) => 0.0085 + 0.003 * Math.sin(Math.PI * f), 5);
      nodes.push(put([k * spread, y - 0.038, 0], [0.022, 0.010, 0.022]));
      for (const tip of sides) tips.push(put([k * spread + tip * 0.052, y + 0.082, 0], [0.0135, 0.016, 0.0135]));
    }
  });
  strew(stand, gold, stud(5, 2), tips);
  strew(stand, gold, new THREE.CylinderGeometry(0.62, 0.62, 2, 6, 2, true), nodes);
}

/** Chased leaves about the cup of a `bazich`, a beaded lip, and some darker tears among the pale resin (Vayikra 24:7). */
function dressBazich(cup: THREE.Group, gold: THREE.Material, amber: THREE.Material): void {
  strew(cup, gold, leafGeometry(), aboutAxis(12, 0.0635, 0.052, [0.0155, 0.105, 0.0065], 0.13));
  strew(cup, gold, studOut(6), aboutAxis(26, 0.0965, 0.2085, 0.0082));
  strew(cup, amber, new THREE.OctahedronGeometry(1, 0).setIndex([...Array(24).keys()]), Array.from({ length: 16 }, (_, i) => {
    const r = 0.064 * Math.sqrt((i + 0.6) / 16);
    return put([r * Math.cos(2.4 * i + 0.9), 0.211 + 0.088 * (1 - (r / 0.08) ** 1.6), r * Math.sin(2.4 * i + 0.9)], [0.0105, 0.0135, 0.0095], 1.7 * i, 'x');
  }));
}

/** A spout of the Kiyor: a beaded flange on the bowl, a curved neck between turned collars, and the valve with its cross-handle. */
function turnedSpout(tap: THREE.Group, bronze: THREE.Material): void {
  const y = 0.124;
  lathed(tap, bronze, [0, y, 0], 'z', [
    [0.205, -0.7, 0.4], [0.205, -0.474], [0.194, -0.456], [0.172, -0.45, 0.5], [0.164, -0.436], [0.142, -0.42], [0.112, -0.416, 0.4], [0.07, -0.37, 0.7],
  ], 18);
  strew(tap, bronze, studOut(5), Array.from({ length: 10 }, (_, i) => put([0.182 * Math.cos((tau * i) / 10), y + 0.182 * Math.sin((tau * i) / 10), -0.452], 0.017)));
  wire(tap, bronze, curvePoints([[0, y, -0.42], [0, 0.123, -0.3], [0, 0.117, -0.16], [0, 0.084, -0.036], [0, 0.034, -0.002], [0, 0, 0]], 9), (f) => 0.074 - 0.012 * f, 11);
  // The lip.
  lathed(tap, bronze, origin, 'y', [[0.05, 0.012, 0.3], [0.066, -0.008, 0.8], [0.087, 0.002], [0.087, 0.02], [0.07, 0.036, 0.6], [0.075, 0.05], [0.06, 0.062, 0.6]], 13);
  // The valve: a turned body across the neck, two collars, the stem, and the handle.
  lathed(tap, bronze, [0, 0.122, -0.206], 'z', [[0.06, -0.066, 0.4], [0.088, -0.054], [0.084, -0.036, 0.5], [0.102, -0.02], [0.102, 0.02], [0.084, 0.036, 0.5], [0.088, 0.054], [0.06, 0.066, 0.4]], 12);
  lathed(tap, bronze, [0, 0, -0.206], 'y', [[0.05, 0.19, 0.4], [0.058, 0.22], [0.04, 0.236, 0.5], [0.044, 0.248], [0.027, 0.262, 0.6], [0.026, 0.312], [0, 0.334]], 10);
  lathed(tap, bronze, [0, 0.291, -0.206], 'x', [[0, -0.128], [0.03, -0.12], [0.034, -0.1], [0.02, -0.086, 0.6], [0.026, 0], [0.02, 0.086, 0.6], [0.034, 0.1], [0.03, 0.12], [0, 0.128]], 8);
}

/** Collars and a chased leaf on each of the three legs of the Menorah, and a moulded pad under its toe. */
function dressFeet(base: THREE.Group, gold: THREE.Material, through: readonly Vec3[], thick: number, toe: Vec3, pad: number): void {
  const line = new THREE.CatmullRomCurve3(through.map((p) => point(...p)));
  around(base, 3, (leg) => {
    for (const f of [0.6, 0.86]) {
      const collar = at(leg, line.getPointAt(f).toArray());
      collar.quaternion.setFromUnitVectors(upVec, line.getTangentAt(f));
      ring(collar, gold, origin, thick * 1.02, thick * 0.15, 'y', 6, thick < 0.05 ? 14 : 20);
    }
    // A leaf bends over the back of the leg, from the upper collar towards the toe.
    const leaf = leafGeometry(true);
    const spots = leaf.getAttribute('position');
    const [spine, along, out] = [point(0, 0, 0), point(0, 0, 0), point(0, 0, 0)];
    for (let i = 0; i < spots.count; i++) {
      const f = 0.61 + 0.24 * spots.getY(i);
      line.getPointAt(f, spine);
      line.getTangentAt(f, along);
      const turn = spots.getX(i) * 0.62;
      const reach = thick * (1.01 + 0.13 * spots.getZ(i));
      out.crossVectors(along, axisX).normalize().multiplyScalar(-Math.cos(turn) * reach);
      if (out.y < 0) out.negate();
      spots.setXYZ(i, Math.sin(turn) * reach, spine.y + out.y, spine.z + out.z);
    }
    leaf.computeVertexNormals();
    mesh(leg, gold, leaf);
    lathed(leg, gold, [toe[0], 0, toe[2]], 'y', [[0, 0, 0.4], [pad * 1.12, 0, 0.5], [pad * 1.14, 0.009], [pad * 1.08, 0.018], [pad * 0.98, 0.021, 0.4], [pad * 0.96, 0.03, 0.4]], 20);
  });
}

/** The pieces laid out on one bench, joined into one solid. */
function joined(make: (bench: THREE.Group) => void): THREE.BufferGeometry {
  const bench = new THREE.Group();
  make(bench);
  const pieces = (bench.children as THREE.Mesh[]).map((piece) => {
    piece.updateMatrix();
    const g = piece.geometry.applyMatrix4(piece.matrix);
    return g.getAttribute('color') ? g : tone(g, () => 1);
  });
  const whole = mergeGeometries(pieces)!;
  for (const piece of pieces) piece.dispose();
  return whole;
}

/**
 * A goblet (gevia) of the Menorah for the close view: a wide mouth with a rolled lip, a narrow foot (Menachos 28b), and six pointed
 * almonds in high relief (meshukadim, Shemos 25:33). It fills the same space as the goblet in the Heichal, with the mouth below.
 */
function finelyChasedGevia(mat: THREE.Material): THREE.BufferGeometry {
  return joined((bench) => {
    lathed(bench, mat, origin, 'y', [
      [0.03, -0.034, 0], [0.074, -0.044, 0.5], [0.086, -0.0455], [0.088, -0.04], [0.0795, -0.034, 0.35],
      [0.0665, -0.017, 0.55], [0.05, 0.008, 0.45], [0.0395, 0.027, 0.35], [0.042, 0.0325, 0.4], [0.052, 0.037], [0.052, 0.0425], [0.03, 0.048, 0.6],
    ], 20);
    strew(bench, mat, leafGeometry(true), aboutAxis(6, 0.0765, -0.035, [0.0215, 0.079, 0.0155], -0.56));
  });
}

/** A knop (kaftor) for the close view: a round fruit in nine lobes with a moulded band about its middle and a collar at either end. */
function finelyChasedKaftor(mat: THREE.Material): THREE.BufferGeometry {
  return joined((bench) => {
    const half = [[0.0772, 0.0145, 0.25], [0.0815, 0.019, 0.9], [0.0805, 0.034], [0.071, 0.058], [0.055, 0.079, 0.8], [0.043, 0.0875, 0.25], [0.053, 0.096], [0.034, 0.108, 0.5]] as const;
    const lobes = lathed(bench, mat, origin, 'y', [
      ...[...half].reverse().map(([r, y, light = 1]) => [r, -y, light] as const), [0.0855, -0.01], [0.0875, 0], [0.0855, 0.01], ...half,
    ], 36, (a, r, y) => {
      const lift = Math.sin(Math.PI * clamp01((Math.abs(y) - 0.016) / 0.07)) ** 0.7;
      return [r + 0.0095 * lift * (Math.abs(Math.cos(4.5 * a)) - 0.45), y];
    });
    // The furrows between the lobes are browner than the lobes.
    const rows = half.length * 2 + 3;
    const [colors, heights] = [lobes.geometry.getAttribute('color'), lobes.geometry.getAttribute('position')];
    for (let i = 0; i < colors.count; i++) {
      const height = Math.abs(heights.getY(i));
      if (Math.floor(i / rows) % 4 === 2 && height > 0.017 && height < 0.082) colors.setXYZ(i, 0.52, 0.34, 0.19);
    }
  });
}

/**
 * The letters of the Tzitz in strokes: the width of each stroke, then its points. The body of a letter is 1 high, x runs to the right,
 * and only the Lamed rises above it and the Kuf falls below it. A blank is the space between the two words.
 */
const TZITZ_LETTERS: Readonly<Record<string, { wide: number; strokes: readonly (readonly [number, ...(readonly [number, number])[]])[] }>> = {
  'ק': { wide: 0.82, strokes: [[0.21, [-0.03, 0.9], [0.82, 0.9]], [0.2, [0.71, 0.93], [0.71, 0.52], [0.5, 0.16]], [0.19, [0.13, 0.58], [0.13, -0.34]]] },
  'ד': { wide: 0.82, strokes: [[0.21, [-0.03, 0.9], [0.82, 0.9]], [0.2, [0.63, 0.92], [0.61, 0]]] },
  'ש': { wide: 1.04, strokes: [[0.19, [0.09, 1.02], [0.14, 0.5], [0.23, 0.09]], [0.19, [0.15, 0.09], [0.84, 0.09]], [0.17, [0.52, 1.02], [0.48, 0.64], [0.2, 0.34]], [0.19, [0.95, 1.02], [0.92, 0.5], [0.79, 0.09]]] },
  'ל': { wide: 0.7, strokes: [[0.18, [0.1, 1.42], [0.1, 0.9]], [0.21, [0.01, 0.9], [0.7, 0.9]], [0.2, [0.6, 0.92], [0.56, 0.55], [0.26, 0]]] },
  'ה': { wide: 0.82, strokes: [[0.21, [-0.03, 0.9], [0.82, 0.9]], [0.2, [0.71, 0.92], [0.71, 0]], [0.18, [0.14, 0.56], [0.11, 0]]] },
  '׳': { wide: 0.24, strokes: [[0.17, [0.2, 1.02], [0.05, 0.68]]] },
  ' ': { wide: 0.3, strokes: [] },
};

/**
 * A line of raised letters bent around the Y axis at radius `R`, with its middle at +Z. The letters stand out of the plate, as they
 * did when they were struck from behind (Rambam, Klei HaMikdash 9:2). `size` is the height of a letter, and `y` the foot of the line.
 * A thin dark line lies around the foot of each letter, so that it can be read on the bright gold.
 */
function raisedLetters(plate: THREE.Group, mat: THREE.Material, text: string, size: number, y: number, R: number, stretch = 1): void {
  const letters = [...text].map((letter) => TZITZ_LETTERS[letter]!);
  const gap = 0.2;
  const [bevel, lift, rim, low] = [0.045, 0.0042, 0.085, 0.0006];
  let right = (letters.reduce((sum, { wide }) => sum + wide, 0) + gap * (letters.length - 1)) / 2;
  const [position, normal, uv, tones, index]: number[][] = [[], [], [], [], []];
  const [side, along, face, out] = [point(0, 0, 0), point(0, 0, 0), point(0, 0, 0), point(0, 0, 0)];
  for (const { wide, strokes } of letters) {
    const left = right - wide;
    const seat = ([u, v]: readonly [number, number], high: number): THREE.Vector3 => {
      const a = ((left + u) * size * stretch) / R;
      return point((R + high) * Math.sin(a), y + v * size, (R + high) * Math.cos(a));
    };
    const quad = (corners: readonly THREE.Vector3[], light: readonly number[]): void => {
      const first = tones!.length;
      face.crossVectors(side.subVectors(corners[1]!, corners[0]!), along.subVectors(corners[3]!, corners[0]!)).normalize();
      const flip = face.dot(out.set(corners[0]!.x, 0, corners[0]!.z)) < 0;
      if (flip) face.negate();
      corners.forEach((corner, i) => {
        position!.push(...corner.toArray());
        normal!.push(...face.toArray());
        uv!.push(corner.x, corner.y);
        tones!.push(light[i]!);
      });
      index!.push(...(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map((i) => first + i));
    };
    for (const [width, ...points] of strokes) {
      // Cut the long strokes, so that they follow the curve of the plate.
      const line: [number, number][] = [];
      points.forEach((to, i) => {
        const from = points[i - 1];
        const cuts = from ? Math.ceil(Math.abs(to[0] - from[0]) / 0.3) || 1 : 1;
        for (let k = 1; k <= cuts; k++) line.push(from ? [from[0] + ((to[0] - from[0]) * k) / cuts, from[1] + ((to[1] - from[1]) * k) / cuts] : [to[0], to[1]]);
      });
      const last = line.length - 1;
      const edges = line.map((p, i) => {
        const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(last, i + 1)]!];
        const reach = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [dx, dy] = [(b[0] - a[0]) / reach, (b[1] - a[1]) / reach];
        const inset = i === 0 ? bevel : i === last ? -bevel : 0;
        const spot = (off: number, on: number, high: number): THREE.Vector3 => seat([p[0] - dy * off + dx * on, p[1] + dx * off + dy * on], high);
        const beyond = i === 0 ? -rim : i === last ? rim : 0;
        return [
          spot(-width / 2, 0, 0), spot(-width / 2 + bevel, inset, lift), spot(width / 2 - bevel, inset, lift), spot(width / 2, 0, 0),
          spot(-width / 2 - rim, beyond, low), spot(width / 2 + rim, beyond, low),
        ] as const;
      });
      for (let i = 0; i < last; i++) {
        const [a, b] = [edges[i]!, edges[i + 1]!];
        for (let j = 0; j < 3; j++) quad([a[j]!, b[j]!, b[j + 1]!, a[j + 1]!], [j ? 1 : 0.2, j ? 1 : 0.2, j < 2 ? 1 : 0.2, j < 2 ? 1 : 0.2]);
        quad([a[4], b[4], b[5], a[5]], [0, 0, 0, 0]);
      }
      for (const end of [edges[0]!, edges[last]!]) quad(end.slice(0, 4), [0.2, 1, 1, 0.2]);
    }
    right = left - gap;
  }
  mesh(plate, mat, solidBody(position!, normal!, uv!, tones!, index!));
}

/** A solid band bent around the Y axis from -`angle` to `angle`. `section` runs around the cut of the band, up its outer face. */
function bentBand(parent: THREE.Group, mat: THREE.Material, p: Vec3, section: Section, angle: number, segments: number): THREE.Mesh {
  const g = new THREE.LatheGeometry([...section, section[0]!].map(([r, y]) => new THREE.Vector2(r, y)), segments, -angle, 2 * angle);
  const n = section.length;
  tone(g, (i) => section[(i % (n + 1)) % n]![2] ?? 1);
  const cap = (way: number): THREE.BufferGeometry => {
    const [position, normal, uv, light, index]: number[][] = [[], [], [], [], []];
    const [sin, cos] = [Math.sin(way * angle), Math.cos(angle)];
    // Level strips run from a line within the plate to each stretch of its edge, so that hollows in the edge stay open.
    const radii = section.map(([r]) => r);
    const core = Math.min(...radii) * 0.65 + Math.max(...radii) * 0.35;
    section.forEach(([edge, y], i) => {
      for (const r of [core, edge]) {
        position!.push(r * sin, y, r * cos);
        normal!.push(way * cos, 0, -way * sin);
        uv!.push(r, y);
        light!.push(0.8);
      }
      const [a, b] = [2 * i, 2 * ((i + 1) % n)];
      index!.push(...(way > 0 ? [a, b, b + 1, a, b + 1, a + 1] : [a, b + 1, b, a, a + 1, b + 1]));
    });
    return solidBody(position!, normal!, uv!, light!, index!);
  };
  for (const way of sides) mesh(parent, mat, cap(way), p);
  return mesh(parent, mat, g, p);
}

/** Where the table lies on the engraved sheet, as [left, bottom, right, top], and an unlettered spot for its other faces. */
interface CutFace { readonly table: readonly [number, number, number, number]; readonly blank: readonly [number, number] }

/**
 * A step-cut stone facing +Z: an oblong with cut corners, `w` by `h` from middle to edge, that rises in three tiers to its flat table.
 * The sheet of `engravedStones` colours the stone. Without a canvas the vertex colours supply its hue.
 */
function cutStone(w: number, h: number, high: number, color: THREE.Color, cut: CutFace | null): THREE.BufferGeometry {
  const corner = Math.min(w, h) * 0.38;
  const girdle = [[w, h - corner], [w - corner, h], [corner - w, h], [-w, h - corner], [-w, corner - h], [corner - w, -h], [w - corner, -h], [w, corner - h]] as const;
  // The table has corners of its own, as it takes its colour from another place.
  const tiers = [[1, 0], [1, 0.3], [0.91, 0.68], [0.8, 0.95], [0.8, 0.95]] as const;
  const [position, uv, tint, index]: number[][] = [[], [], [], []];
  tiers.forEach(([f, up], t) => girdle.forEach(([x, y], i) => {
    // The tiers step in by one width on all sides.
    const inset = (1 - f) * Math.min(w, h);
    const [px, py] = [x - Math.sign(x) * inset, y - Math.sign(y) * inset];
    position!.push(px, py, up * high);
    if (cut && t === 4) {
      const [left, bottom, right, top] = cut.table;
      uv!.push(mid(left, right) + ((px / (w - inset)) * (right - left)) / 2, mid(bottom, top) + ((py / (h - inset)) * (top - bottom)) / 2);
    } else {
      uv!.push(...(cut?.blank ?? [0, 0]));
    }
    if (cut) tint!.push(1, 1, 1);
    else tint!.push(color.r, color.g, color.b);
    const [a, b] = [t * 8 + i, t * 8 + ((i + 1) % 8)];
    if (t < 3) index!.push(a, b, b + 8, a, b + 8, a + 8);
    if (t === 4 && i > 0 && i < 7) index!.push(32, a, b);
  }));
  const g = solidBody(position!, null, uv!, Array(40).fill(1), index!);
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint!, 3));
  return g;
}

/**
 * The names on the two Avnei Shoham, twenty-five letters to a stone, with Yosef written "Yehosef" (Sotah 36a-b). This is the order of
 * the Rambam (Klei HaMikdash 9:9, quoted name by name in Or HaChaim on Shemos 28:10): the names go to the two stones in turn, Reuven's
 * on the right shoulder and Shimon's on the left.
 */
const NAMES_ON_SHOHAM = {
  right: ['ראובן', 'לוי', 'יששכר', 'נפתלי', 'גד', 'יהוסף'],
  left: ['שמעון', 'יהודה', 'זבולן', 'דן', 'אשר', 'בנימן'],
} as const;

/**
 * The faces of the engraved stones on one sheet: twelve oblong tables of the Choshen, then the two square Avnei Shoham. `map` holds the
 * colour of the stone and its letters. `relief` holds the depth of the cut in red and the polish of the stone in green. Null where there
 * is no canvas to draw on, and the stones then stay plain.
 */
function engravedStones(ctx: VesselBuildContext, stones: readonly { color: number; names: readonly string[] }[], glow: boolean): {
  map: THREE.Texture; relief: THREE.Texture; letters: THREE.Texture | null; faces: readonly CutFace[];
} | null {
  if (typeof document === 'undefined') return null;
  const size = 1024;
  const pen = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    return canvas.getContext('2d');
  };
  const face = pen(), relief = pen(), light = glow ? pen() : null;
  if (!face || !relief) return null;
  const pens = light ? [face, relief, light] : [face, relief];
  const cells = stones.map((_, i) => (i < 12 ? [(i % 4) * 256, Math.floor(i / 4) * 156, 256, 156] as const : [(i - 12) * 512, 468, 512, 512] as const));
  const texture = (pen: CanvasRenderingContext2D, name: string) => {
    const sheet = ctx.ownTexture(new THREE.CanvasTexture(pen.canvas));
    sheet.name = name;
    sheet.anisotropy = 8;
    return sheet;
  };
  const map = texture(face, 'Engraved stones');
  map.colorSpace = THREE.SRGBColorSpace;
  const cut = texture(relief, 'Engraved stones, relief');
  const letters = light && texture(light, 'Choshen luminous letters');
  if (letters) letters.colorSpace = THREE.SRGBColorSpace;
  let freed = false;
  map.addEventListener('dispose', () => { freed = true; });
  const font = (px: number): string => `700 ${px}px ${LETTER_FONT}`;
  const draw = (): void => {
    if (freed) return;
    face.fillStyle = '#ffffff';
    face.fillRect(0, 0, size, size);
    relief.fillStyle = 'rgb(255, 41, 0)';
    relief.fillRect(0, 0, size, size);
    if (light) {
      light.shadowBlur = 0;
      light.fillStyle = '#000000';
      light.fillRect(0, 0, size, size);
    }
    for (const pen of pens) {
      pen.textAlign = 'center';
      pen.textBaseline = 'alphabetic';
      pen.direction = 'rtl';
      pen.lineJoin = 'round';
    }
    stones.forEach(({ color, names }, i) => {
      const [x, y, w, h] = cells[i]!;
      const isShoham = i >= 12;
      const stone = new THREE.Color(color);
      face.fillStyle = `#${stone.getHexString()}`;
      // The colour runs on below the square stones, so that the white strip does not show at their edge from afar.
      face.fillRect(x, y, w, h + (isShoham ? 24 : 0));
      // A cut is frosted. It is pale in a dark stone, and rubbed dark in a pale one, whichever can be read better.
      const bright = 0.2126 * stone.r + 0.7152 * stone.g + 0.0722 * stone.b;
      const pale = 0.95 / (bright + 0.05) > (bright + 0.05) / 0.06;
      const row = (h * (isShoham ? 0.88 : 0.81)) / names.length;
      // The outer lines on Odem and Yashfeh need clearance at the clipped corners of the oblong table.
      const span = w * (isShoham ? 0.62 : names.length > 1 ? 0.76 : 0.83);
      const broad = isShoham ? 1.45 : 1;
      const edge = isShoham || glow ? 0.022 : -0.022;
      names.forEach((name, k) => {
        face.font = font(100);
        const m = face.measureText(name);
        const left = m.actualBoundingBoxLeft ?? m.width / 2, right = m.actualBoundingBoxRight ?? m.width / 2;
        const up = m.actualBoundingBoxAscent ?? 56, down = m.actualBoundingBoxDescent ?? 0;
        const scale = Math.min(0.92, span / (broad * (left + right)), row * 0.8 / (up + down));
        const px = 100 * scale;
        // Center the ink itself, including the ascender of ל and the descender of ן.
        const cx = (x + w / 2) / broad + (left - right) * scale / 2;
        const cy = y + h / 2 + (k - (names.length - 1) / 2) * row + (up - down) * scale / 2;
        const spot = [cx, cy] as const;
        for (const pen of pens) {
          pen.font = font(px);
          pen.setTransform(broad, 0, 0, 1, 0, 0);
        }
        // The same strokes shine even where the engraving is dark on a pale mineral.
        if (light && !isShoham) {
          light.fillStyle = '#ffe699';
          light.shadowColor = '#ffb539';
          light.shadowBlur = px * 0.13;
          light.fillText(name, ...spot);
        }
        // A dark rim keeps the luminous strokes legible on the palest stones.
        const rim = light && !isShoham && !pale;
        if (rim) {
          face.strokeStyle = '#170f08';
          face.lineWidth = px * 0.09;
          face.strokeText(name, ...spot);
        }
        // A raised letter catches the light on its upper edge, a cut on its lower edge.
        for (const [ink, off] of [['rgba(0, 0, 0, 0.55)', -edge], ['rgba(255, 255, 255, 0.5)', edge], [pale || rim ? '#fff6e0' : '#170f08', 0]] as const) {
          face.fillStyle = ink;
          face.fillText(name, spot[0] + off * px, spot[1] + off * px);
        }
        relief.strokeStyle = 'rgb(170, 90, 0)';
        relief.lineWidth = px * 0.05;
        relief.strokeText(name, ...spot);
        relief.fillStyle = 'rgb(70, 150, 0)';
        relief.fillText(name, ...spot);
        for (const pen of pens) pen.setTransform(1, 0, 0, 1, 0, 0);
      });
    });
    map.needsUpdate = cut.needsUpdate = true;
    if (letters) letters.needsUpdate = true;
  };
  draw();
  // Draw again once the Hebrew font of the page has arrived.
  document.fonts?.load(font(100), stones.flatMap(({ names }) => names).join('')).then(draw, () => undefined);
  return {
    map, relief: cut, letters,
    // Facets sample the bare corner of the mineral, away from the luminous letters.
    faces: cells.map(([x, y, w, h]) => ({
      table: [(x + 3) / size, 1 - (y + h - 3) / size, (x + w - 3) / size, 1 - (y + 3) / size],
      blank: [(x + 16) / size, 1 - (y + 16) / size],
    })),
  };
}

/** The dyed wool under each reading. Argaman is a deep red for the Rambam, and a mixture that looks purple for the Raavad (Klei HaMikdash 8:13). */
const ARGAMAN_WOOL: Readonly<Record<ArgamanOption, number>> = { rambam_crimson: 0x7f1a38, raavad_purple: 0x5e2688 };
const RADZYN_INDIGO = 0x142654;

/**
 * A copy of a woven cloth of the library with its Techeiles and Argaman threads dyed as the readings say. The gold, scarlet and linen
 * threads stay as they are. The copy does not follow the library, which would put the old threads back. Free it after the build.
 */
function dyedCloth(ctx: VesselBuildContext, cloth: THREE.MeshStandardMaterial, techeiles: TecheilesOption, argaman: ArgamanOption): THREE.MeshStandardMaterial {
  const copy = (Object.getPrototypeOf(cloth) as THREE.MeshStandardMaterial).clone.call(cloth) as THREE.MeshStandardMaterial;
  copy.onBeforeCompile = cloth.onBeforeCompile;
  copy.customProgramCacheKey = cloth.customProgramCacheKey;
  const woven = copy.map;
  if (!woven) return copy;
  // The hues, in degrees, between which the threads of each dye lie, and how bright their colour is in the cloth.
  const dyes = [
    { from: [262, 280], to: [342, 351], full: 107, wool: new THREE.Color(ARGAMAN_WOOL[argaman]) },
    ...(techeiles === 'radzyn_indigo' ? [{ from: [186, 198], to: [240, 252], full: 140, wool: new THREE.Color(RADZYN_INDIGO) }] : []),
  ].map(({ wool, ...dye }) => ({ ...dye, rgb: wool.convertLinearToSRGB().toArray().map((v) => v * 255) }));
  const dye = (px: Uint8Array | Uint8ClampedArray): void => {
    for (let i = 0; i < px.length; i += 4) {
      const [r, g, b] = [px[i]!, px[i + 1]!, px[i + 2]!];
      const most = Math.max(r, g, b);
      const reach = most - Math.min(r, g, b);
      if (reach < 14) continue;
      const hue = 60 * (most === r ? ((g - b) / reach + 6) % 6 : most === g ? (b - r) / reach + 2 : (r - g) / reach + 4);
      for (const { from, to, full, rgb } of dyes) {
        const part = ease(from[0]!, from[1]!, hue) * ease(to[1]!, to[0]!, hue) * ease(0.12, 0.34, reach / most);
        // The thread keeps its light and shade.
        for (let k = 0; part && k < 3; k++) px[i + k] = Math.min(255, px[i + k]! * (1 - part) + ((rgb[k]! * most) / full) * part);
      }
    }
  };
  let dyed: THREE.Texture | null = null;
  const { data, width, height } = woven.image as { data?: unknown; width: number; height: number };
  if (data instanceof Uint8Array && data.length === width * height * 4) {
    const threads = new Uint8Array(data);
    dye(threads);
    dyed = new THREE.DataTexture(threads, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  } else if (typeof document !== 'undefined' && !(woven as THREE.CompressedTexture).isCompressedTexture) {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [width, height];
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    if (pen) {
      pen.drawImage(woven.image as CanvasImageSource, 0, 0);
      const threads = pen.getImageData(0, 0, width, height);
      dye(threads.data);
      pen.putImageData(threads, 0, 0);
      dyed = new THREE.CanvasTexture(canvas);
    }
  }
  if (dyed) {
    for (const key of ['name', 'colorSpace', 'wrapS', 'wrapT', 'magFilter', 'minFilter', 'generateMipmaps', 'anisotropy', 'flipY', 'rotation'] as const) {
      Object.assign(dyed, { [key]: woven[key] });
    }
    dyed.repeat.copy(woven.repeat);
    dyed.offset.copy(woven.offset);
    dyed.center.copy(woven.center);
    dyed.needsUpdate = true;
    copy.map = ctx.ownTexture(dyed);
  } else if (argaman === 'raavad_purple') {
    // A picture that only the graphics card can read is tinted as a whole, as on the figure of the Kohen Gadol.
    copy.color.multiply(new THREE.Color().setRGB(0.87, 1.05, 1.32));
  }
  return copy;
}

/** A gold setting (mishbetzes, Shemos 28:11, 28:20) for a cut stone, lying on y = 0: a stepped bezel with a beaded edge around `w` by `d`. */
function goldSetting(parent: THREE.Group, gold: THREE.Material, w: number, d: number, k: number, beads: number): void {
  moulding(parent, gold, origin, w, d, ([
    [0.012, 0, 0.4], [0.012, 0.01, 0.8], [0.009, 0.014, 0.6], [0.002, 0.015, 0.35], [0, 0.022, 0.6], [0, 0.03], [-0.004, 0.034], [-0.0085, 0.031, 0.7], [-0.01, 0.012, 0.2],
  ] as const).map(([a, y, light = 1]) => [a * k, y * k, light] as const), true);
  beadRow(parent, gold, 0.0155 * k, w + 0.0115 * k, d + 0.0115 * k, 0.0052 * k, beads);
}

/** A wool pomegranate of the Me'il, 0.1 long below y = 0, woven of three colours. Its mouth has not opened (Zevachim 88b). */
function wovenPomegranate(yarns: readonly THREE.Color[]): THREE.BufferGeometry {
  const profile = [[0, -0.098], [0.0075, -0.09], [0.006, -0.083], [0.0225, -0.074], [0.0355, -0.055], [0.036, -0.038], [0.025, -0.02], [0.009, -0.011], [0.0045, 0.002]] as const;
  const around = 9;
  const [position, normal, uv, light, index]: number[][] = [[], [], [], [], []];
  const colors: number[] = [];
  for (let row = 0; row < profile.length - 1; row++) {
    for (let j = 0; j < around; j++) {
      const first = light!.length;
      const yarn = yarns[j % yarns.length]!;
      for (const [up, turn] of [[0, 0], [0, 1], [1, 1], [1, 0]] as const) {
        const [r, y] = profile[row + up]!;
        const [below, above] = [profile[Math.max(0, row + up - 1)]!, profile[Math.min(profile.length - 1, row + up + 1)]!];
        // Each row is turned a little on the one below, so that the strands wind around the fruit.
        const a = (tau * (j + turn + 0.55 * (row + up))) / around;
        const [dr, dy] = [above[0] - below[0], above[1] - below[1]];
        const reach = Math.hypot(dr, dy);
        position!.push(r * Math.sin(a), y, r * Math.cos(a));
        normal!.push((dy / reach) * Math.sin(a), -dr / reach, (dy / reach) * Math.cos(a));
        uv!.push(j + turn, row + up);
        light!.push(1);
        colors.push(yarn.r, yarn.g, yarn.b);
      }
      index!.push(...(row ? [first, first + 1, first + 2] : []), first, first + 2, first + 3);
    }
  }
  const g = solidBody(position!, normal!, uv!, light!, index!);
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

/** Places at an even pitch along the oval hem of the Me'il, as [x, z, angle]. `start` counts in steps. */
function hemPlaces(count: number, rx: number, rz: number, start: number): [number, number, number][] {
  const fine = 1440;
  const run = [0];
  const spot = (i: number): [number, number] => [rx * Math.sin((tau * i) / fine), rz * Math.cos((tau * i) / fine)];
  for (let i = 1; i <= fine; i++) run.push(run[i - 1]! + Math.hypot(spot(i)[0] - spot(i - 1)[0], spot(i)[1] - spot(i - 1)[1]));
  let i = 0;
  return Array.from({ length: count }, (_, k) => {
    const goal = (run[fine]! * (k + start)) / count;
    while (run[i + 1]! < goal) i++;
    const f = i + (goal - run[i]!) / (run[i + 1]! - run[i]!);
    // The piece faces straight out from the cloth.
    const a = (tau * f) / fine;
    return [rx * Math.sin(a), rz * Math.cos(a), Math.atan2(Math.sin(a) / rx, Math.cos(a) / rz)];
  });
}

/** A link of cast chain, 1 long and 0.62 wide, that lies in the plane z = 0 with its length along Y. */
const chainLink = (): THREE.BufferGeometry => new THREE.TorusGeometry(0.31, 0.105, 4, 8).scale(1, 1.28, 1);

// ---------------------------------------------------------------------------
// Vessel Builders (All 6 Sacred Keilim)
// ---------------------------------------------------------------------------

/**
 * Add a selectable part whose solids never animate on their own. The inspector bakes such a part into one mesh per
 * material, so a vessel of hundreds of small pieces costs a handful of draw calls. The part keeps its own group,
 * so explode, X-Ray, cutaway and picking still address it independently.
 */
function addStaticPart(ctx: VesselBuildContext, info: KliPartInfo) {
  const assembly = ctx.addPart(info);
  assembly.amosGroup.userData.batchStatic = true;
  // X-Ray shows the inside faces of a shell, so a shell part keeps its authored sidedness.
  if (info.xrayShell) assembly.amosGroup.userData.keepSides = true;
  return assembly;
}

function buildAronHaBris(ctx: VesselBuildContext): KliCameraPreset {
  const { materials: m } = ctx;
  const gold = chasedGold(m);
  const brightGold = m.pureGold;
  const acacia = makeAcaciaMat(m);
  const sapphire = makeSapphireStoneMat();
  const goldInk = makeNoPointLightStd({ color: 0xf7d26a, metalness: 0.92, roughness: 0.28, emissive: 0x3b2806, emissiveIntensity: 0.2 });
  const vellum = makeNoPointLightStd({ color: 0xffe9bf, roughness: 0.72 });
  const olivewood = makeNoPointLightStd({ color: COLORS.olivewood, roughness: 0.7 });
  const blossomPink = makeNoPointLightStd({ color: 0xffd9d4, roughness: 0.58 });
  const beaten = beatenGold(m.pureGold, 0.021);
  const partsInfo = PARTS_BY_KLI.aron_habris;
  const infoOf = (id: string) => partsInfo.find((p) => p.id === id)!;

  const [x, y, z] = ARON.size; // 1.5 × 1.5 × 2.5 amos

  // 1. Outer Gold Ark (Aron Chitzon)
  const poleYRashi = 1.20;
  const poleYRamban = 0.20;
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('outer_gold'));
    box(g, gold, [0, 0.024, 0], [x, 0.048, z], 0.014);
    frame(g, gold, mid(0.048, y), x, z, y - 0.048, 0.024);
    // Chased fields on all four walls, over a stepped foot with mitred corners. The Zer Zahav rises cleanly above the 1-tefach Kapores (Yoma 72b; Rashi Shemos 25:11).
    chasedWalls(g, gold, x, z, 0.125, y - 0.09);
    moulding(g, gold, origin, x, z, [
      [-0.01, 0, 0.4], [0.034, 0, 0.6], [0.034, 0.05], [0.026, 0.058], [0.02, 0.06, 0.5], [0.014, 0.07, 0.4], [0.012, 0.084, 0.6], [0.018, 0.092], [0.016, 0.102], [-0.01, 0.106, 0.5],
    ]);
    const zerCrown = at(g, [0, y, 0], 'aron_zer_crown');
    zerCrown.userData.aronZerCrown = true;
    frame(zerCrown, gold, 0.084, x + 0.09, z + 0.09, 0.168, 0.038);
    // Span x+0.122 so inner return flange sits at ±0.753 > ±0.750 (clears lifting Kapores cleanly from t = 0.01 onward).
    zerZahav(zerCrown, gold, 0.164, x + 0.122, z + 0.122, 0.145);
    setAronZerCrown(zerCrown, studioShittah().aronZerCrown ?? 'rashi_raised_crown');
    const aronMode = studioShittah().aronPoles;
    if (aronMode === 'rashi_long') {
      const ringsLong = at(g, origin, 'aron_rings_long');
      ringsLong.userData.aronPoles = 'rashi_long';
      // Rashi (Shemos 25:12): four gold rings at the upper corners of the two 1½-amah narrow ends (y = 1.20 amos).
      poleRings(ringsLong, gold, 0.61, poleYRashi, 1.32, 0.05);
      for (const s of sides) for (const end of sides) dressRing(ringsLong, gold, [end * 0.61, poleYRashi, s * 1.32], 'x', s, 0.05);
    } else {
      const ringsShort = at(g, origin, 'aron_rings_short');
      ringsShort.userData.aronPoles = 'ramban_short';
      // Ramban (Shemos 25:12): four gold rings at the lower feet corners along the two 2½-amah long sides (y = 0.20 amos).
      aronShortRings(ringsShort, gold, x / 2 + 0.07, poleYRamban, 0.92, 0.05);
      for (const s of sides) for (const end of sides) dressRing(ringsShort, gold, [s * (x / 2 + 0.07), poleYRamban, end * 0.92], 'z', s, 0.05);
    }
    setAronPoles(g, aronMode);
  }

  // 2. Middle Acacia Wood Ark (Aron Etz Shittim) — ~½ tefach total 3-shell wall per Bava Basra 14a
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('acacia_core'));
    const ax = x - 0.056;
    const az = z - 0.056;
    box(g, acacia, [0, 0.074, 0], [ax, 0.052, az], 0.01);
    frame(g, acacia, mid(0.10, y - 0.012), ax, az, y - 0.112, 0.034);
  }

  // 3. Inner Gold Ark (Aron Pnimi)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('inner_gold'));
    const ix = x - 0.132;
    const iz = z - 0.132;
    box(g, brightGold, [0, 0.12, 0], [ix, 0.04, iz], 0.008);
    frame(g, brightGold, mid(0.14, y + 0.006), ix, iz, y - 0.134, 0.020);
    // Raised gold lip capping the wood rim (Yoma 72b)
    frame(g, brightGold, y - 0.002, x - 0.054, z - 0.054, 0.020, 0.058);
  }

  // 4. Carrying Poles (Badim) — gold-clad acacia poles passing through the rings (Rashi upper ends vs Ramban lower long sides)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('poles'));
    const poleLen = 4.6;
    const aronMode = studioShittah().aronPoles;
    if (aronMode === 'rashi_long') {
      const polesLong = at(g, origin, 'aron_poles_long');
      polesLong.userData.aronPoles = 'rashi_long';
      const shaft = poleLen - 0.04; // The two domed caps make up the full length.
      poleRods(polesLong, gold, poleYRashi, 1.32, shaft, 0.05, 0);
      for (const s of sides) for (const end of sides) staveEnd(polesLong, gold, [(end * shaft) / 2, poleYRashi, s * 1.32], 'x', end, 0.05);
      // Inner acacia core rods visible when sliced with cutaway
      for (const s of sides) {
        rod(polesLong, acacia, [-poleLen / 2 + 0.06, poleYRashi, s * 1.32], [poleLen / 2 - 0.06, poleYRashi, s * 1.32], 0.036, 0.036, 16);
      }
    } else {
      const polesShort = at(g, origin, 'aron_poles_short');
      polesShort.userData.aronPoles = 'ramban_short';
      const shortSideX = x / 2 + 0.07;
      const shortLen = 5.4;
      for (const s of sides) {
        rod(polesShort, gold, [s * shortSideX, poleYRamban, 0.02 - shortLen / 2], [s * shortSideX, poleYRamban, shortLen / 2 - 0.02], 0.05, 0.05, 24);
        rod(polesShort, acacia, [s * shortSideX, poleYRamban, -shortLen / 2 + 0.06], [s * shortSideX, poleYRamban, shortLen / 2 - 0.06], 0.036, 0.036, 16);
        for (const end of sides) staveEnd(polesShort, gold, [s * shortSideX, poleYRamban, end * (shortLen / 2 - 0.02)], 'z', end, 0.05);
      }
    }
    setAronPoles(g, aronMode);
  }

  // 5. Luchos HaBris (Whole & Broken Tablets) — occupying 12 tefachim along the 15-tefach length (Bava Basra 14a)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('luchos'));
    // Shivrei Luchos (Broken First Tablets resting beneath on the Ark floor, clear of the south Sefer Torah bay)
    const shardSpecs: readonly [Vec3, Vec3, number][] = [
      [[-0.22, 0.18, -0.68], [0.40, 0.07, 0.42], 0.14],
      [[0.18, 0.18, -0.58], [0.34, 0.07, 0.36], -0.22],
      [[-0.14, 0.18, 0.36], [0.42, 0.07, 0.38], 0.09],
      [[0.20, 0.18, 0.14], [0.28, 0.07, 0.32], -0.34],
    ];
    for (const [pos, sz, rotY] of shardSpecs) {
      const shard = box(g, sapphire, pos, sz, 0.012);
      shard.rotation.y = rotY;
    }
    // Two Whole Luchos (6 × 6 × 3 tefachim = 1 × 1 × 0.5 amos each) pushed toward -Z to open the 2-tefach +Z bay
    for (const zOff of [-0.66, 0.32] as const) {
      const tablet = at(g, [0, 0.25, zOff]);
      box(tablet, sapphire, [0, 0.25, 0], [0.96, 0.50, 0.96], 0.022);
      // Engraved golden border & 5 commandment lines on top face
      frame(tablet, goldInk, 0.503, 0.84, 0.84, 0.008, 0.016);
      for (let line = 0; line < 5; line++) {
        const lx = -0.28 + line * 0.14;
        box(tablet, goldInk, [lx, 0.504, 0], [0.028, 0.008, 0.66], 0.002);
      }
    }
  }

  // 6. Moshe's Sefer Torah (Bava Basra 14a & Rashi): 6 tefachim (1.0 amah) long along the E-W width axis,
  // 2 tefachim diameter, resting cleanly in the 2-tefach length bay beside the Luchos.
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('sefer_torah'));
    const scroll = at(g, [0, 0.15, 0.985]);
    box(scroll, gold, [0, 0.012, 0], [1.0, 0.024, 0.28], 0.006);
    box(scroll, vellum, [0, 0.115, 0], [0.76, 0.008, 0.15]);
    for (const s of sides) {
      const a = s * 0.074;
      rod(scroll, acacia, [-0.49, 0.115, a], [0.49, 0.115, a], 0.015);
      rod(scroll, vellum, [-0.38, 0.115, a], [0.38, 0.115, a], 0.068, 0.068, 28);
      for (const k of sides) {
        rod(scroll, gold, [k * 0.382, 0.115, a], [k * 0.408, 0.115, a], 0.074, 0.074, 20);
        oval(scroll, gold, [k * 0.478, 0.115, a], [0.022, 0.028, 0.028]);
      }
    }
  }

  // 7. Kapores (Pure Gold Cover — 1 tefach thick)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('kapores'));
    const lid = at(g, [0, y, 0]);
    // One slab of pure gold, exactly 2½ by 1½ amos and a tefach thick (Shemos 25:17, Sukkah 5a). Its mouldings are cut into the edge.
    moulding(lid, gold, origin, x, z, [
      [-0.016, 0, 0.5], [-0.004, 0.006], [0, 0.012], [0, 0.034], [-0.006, 0.039, 0.6], [-0.013, 0.046, 0.3], [-0.013, 0.094, 0.3], [-0.006, 0.101, 0.6],
      [0, 0.106], [0, 0.132], [-0.004, 0.142], [-0.013, 0.149, 0.7], [-0.02, 0.151, 0.35], [-0.024, 0.156, 0.5], [-0.03, 0.163], [-0.044, hand],
    ], true);
    beadRow(lid, gold, 0.07, x - 0.028, z - 0.028, 0.0135, 0.058);
  }

  // 8. Two Beaten-Gold Cheruvim (exact close-up sculpt from sacredVessels.ts)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('cheruvim'));
    const scratch = new THREE.Group();
    ARON.cheruvim.forEach((c, i) => {
      const relPos: Vec3 = [
        c.position[0] - ARON.position[0],
        c.position[1] - ARON.position[1],
        c.position[2] - ARON.position[2],
      ];
      const cheruvRoot = at(g, relPos);
      const roomRoot = at(scratch, relPos);
      kaporesCheruv(cheruvRoot, roomRoot, beaten, i);
    });
    disposeScratchGroup(scratch);
  }

  // The jar and the staff lie on the floor before the Aron (Beis HaBechirah 4:1), where the great model has them. The studio shows no Even HaShtiyah.
  const beforeAron = ([px, , pz]: Vec3): Vec3 => [px - ARON.position[0], 0, pz - ARON.position[2]];
  // 9. Tzintzenes HaMan (Golden Jar of Manna)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('tzintzenes_haman'));
    const jar = at(g, beforeAron(ARON.tzintzenesHaMan.position));
    turned(
      jar,
      gold,
      origin,
      [
        [0, 0],
        [0.21, 0],
        [0.23, 0.045],
        [0.16, 0.106],
        [0.26, 0.21],
        [0.285, 0.41],
        [0.26, 0.55],
        [0.151, 0.68],
        [0.17, 0.74],
        [0.19, 0.78],
        [0, 0.78],
      ],
      36,
      16,
    );
    turned(
      jar,
      gold,
      [0, 0.78, 0],
      [
        [0, 0],
        [0.208, 0],
        [0.2, 0.032],
        [0.1, 0.102],
        [0.04, 0.11],
        [0.05, 0.15],
        [0, 0.17],
      ],
      28,
    );
    for (const s of sides) ring(jar, gold, [s * 0.241, 0.59, 0], 0.089, 0.014, 'z');
  }

  // 10. Mateh Aharon (Almond-Blossoming Staff)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('mateh_aharon'));
    const staff = at(g, beforeAron(ARON.matehAharon.position));
    staff.rotation.y = -Math.PI / 2;
    tube(
      staff,
      olivewood,
      [
        [-1.7, 0.05, 0],
        [-0.38, 0.05, -0.036],
        [0.8, 0.06, 0],
        [1.68, 0.085, 0.022],
      ],
      0.049,
    );
    for (let i = 0; i < 6; i++) {
      const a = 0.22 + i * 0.235;
      const b = sides[i % 2]! * 0.15;
      const sprig = at(staff, [a, 0.06, 0]);
      tube(sprig, olivewood, [origin, [0.09, 0.05, b * 0.42], [0.23, 0.136, b]], 0.011, 8);
      oval(sprig, olivewood, [0.129, 0.056, b * 0.64], [0.036, 0.072, 0.031]).rotateZ(-0.42);
      const bloom = at(sprig, [0.23, 0.136, b]);
      around(bloom, 5, (petal) => oval(petal, blossomPink, [0, 0, 0.046], [0.034, 0.015, 0.051]).rotateX(-0.4));
      oval(bloom, gold, origin, [0.022, 0.023, 0.022]);
    }
  }

  // 11. Tzlachis Shemen HaMishchah (Golden Cylindrical-Necked Anointing Oil Flask — Beis HaBechirah 4:1)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('shemen_hamishchah_flask'));
    const flask = at(g, [1.9, 0, 0.75]);
    turned(
      flask,
      gold,
      origin,
      [
        [0, 0],
        [0.18, 0],
        [0.2, 0.04],
        [0.15, 0.09],
        [0.23, 0.2],
        [0.24, 0.36],
        [0.18, 0.48],
        [0.09, 0.56],
        [0.085, 0.8],
        [0.11, 0.84],
        [0.105, 0.88],
        [0, 0.88],
      ],
      32,
    );
    turned(
      flask,
      brightGold,
      [0, 0.88, 0],
      [
        [0, 0],
        [0.08, 0],
        [0.075, 0.05],
        [0.04, 0.09],
        [0.048, 0.13],
        [0, 0.15],
      ],
      24,
    );
    ring(flask, brightGold, [0, 0.28, 0], 0.242, 0.014, 'y');
    ring(flask, brightGold, [0, 0.58, 0], 0.096, 0.014, 'y');
    for (const s of sides) {
      tube(flask, gold, [[s * 0.09, 0.68, 0], [s * 0.21, 0.62, 0], [s * 0.26, 0.46, 0], [s * 0.235, 0.32, 0]], 0.016, 16);
    }
  }

  // 12. Argaz Plishtim (Small Cedar-and-Gold Chest beside the Aron — Shmuel I 6:8; Beis HaBechirah 4:1)
  const cedar = makeNoPointLightStd({
    color: 0x6f4624,
    map: m.lebanonCedar.map ?? null,
    roughness: 0.76,
    metalness: 0.04,
  });
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('argaz_plishtim'));
    const chest = at(g, [1.85, 0, -0.55]);
    const [cw, ch, cd] = [0.76, 0.5, 1.06] as const;
    // Main cedar box
    box(chest, cedar, [0, ch * 0.5, 0], [cw, ch, cd], 0.014);
    // Stepped cedar-and-gold lid
    box(chest, cedar, [0, ch + 0.055, 0], [cw + 0.05, 0.11, cd + 0.05], 0.012);
    box(chest, gold, [0, ch + 0.125, 0], [cw + 0.07, 0.032, cd + 0.07], 0.008);
    // Gold base & upper bands and vertical corner straps
    frame(chest, gold, 0.03, cw + 0.015, cd + 0.015, 0.05, 0.018);
    frame(chest, gold, ch - 0.03, cw + 0.015, cd + 0.015, 0.05, 0.018);
    for (const sx of sides) {
      for (const sz of sides) {
        box(chest, gold, [sx * (cw * 0.5 + 0.005), ch * 0.5, sz * (cd * 0.5 + 0.005)], [0.05, ch + 0.01, 0.05], 0.006);
      }
    }
    // Front clasp plate & ring on the +X side
    box(chest, gold, [cw * 0.5 + 0.016, ch * 0.78, 0], [0.025, 0.16, 0.14], 0.004);
    ring(chest, gold, [cw * 0.5 + 0.042, ch * 0.7, 0], 0.05, 0.011, 'x');
  }

  // Clean up temporary non-library source materials that were cloned per-part
  acacia.dispose();
  cedar.dispose();
  sapphire.dispose();
  goldInk.dispose();
  vellum.dispose();
  olivewood.dispose();
  blossomPink.dispose();
  beaten.dispose();

  return {
    // From the south-east, framing the Aron together with the manna jar, staff, anointing oil flask and Argaz Plishtim.
    pos: new THREE.Vector3(5.65, 3.12, 3.24),
    target: new THREE.Vector3(0.56, 0.84, -0.22),
    radius: 2.9,
  };
}

function buildSolomonCheruv(ctx: VesselBuildContext): KliCameraPreset {
  const { materials: m } = ctx;
  const gold = chasedGold(m);
  const beaten = beatenGold(m.pureGold, 0.10);
  const olivewood = makeNoPointLightStd({
    color: COLORS.olivewood,
    map: m.lebanonCedar.map ?? null,
    bumpMap: m.lebanonCedar.bumpMap ?? null,
    bumpScale: 0.015,
    roughness: 0.72,
    metalness: 0.04,
  });
  const cedar = makeNoPointLightStd({
    color: 0x6f4a28,
    map: m.lebanonCedar.map ?? null,
    roughness: 0.78,
    metalness: 0.02,
  });
  const partsInfo = PARTS_BY_KLI.solomon_cheruvim;
  const infoOf = (id: string) => partsInfo.find((p) => p.id === id)!;
  const cheruvIndex = 1; // Southern statue, with its north wing meeting its mate at the center.

  // 1. Gilded Devir Floor & 10-Amah Span Reference
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('devir_floor'));
    box(g, cedar, [0, -0.24, 0], [4.6, 0.36, 10.6], 0.04);
    box(g, gold, [0, -0.03, 0], [4.4, 0.06, 10.4], 0.02);
    // Subtle raised gold boundary bars at z = ±5 marking the exact 10-amah span (wall to center)
    for (const s of sides) {
      box(g, gold, [0, 0.03, s * 5.05], [4.4, 0.06, 0.16], 0.015);
    }
  }

  const { amosGroup: core } = ctx.addPart(infoOf('olivewood_core'));
  core.userData.batchStatic = true;

  // 2. Carved Olivewood Core (Atzei Shemen — I Melachim 6:23), nested strictly inside the gold overlay
  {
    const g = at(core, [0, 0, 0]);
    const scratch = new THREE.Group();
    solomonCheruvFigure(g, scratch, olivewood, cheruvIndex);
    // Leave clearance for the gilt surface at the tapered joints and in the folds.
    g.scale.x *= 0.98;
    g.scale.z *= 0.98;
    g.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      const positions = part.geometry.getAttribute('position');
      const normals = part.geometry.getAttribute('normal');
      const inset = 0.003;
      for (let i = 0; i < positions.count; i++) {
        positions.setXYZ(
          i,
          positions.getX(i) - inset * normals.getX(i),
          positions.getY(i) - inset * normals.getY(i),
          positions.getZ(i) - inset * normals.getZ(i),
        );
      }
    });
    disposeScratchGroup(scratch);
  }

  // 3. Beaten-Gold Overlay Shell (I Melachim 6:28 — turns translucent in X-Ray mode)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('gold_overlay'));
    const scratch = new THREE.Group();
    solomonCheruvFigure(g, scratch, beaten, cheruvIndex);
    disposeScratchGroup(scratch);
  }

  // 4 & 5. Outer south wing and inner north wing (I Melachim 6:24–27).
  for (const [partId, wingIndex] of [['wing_south', 1], ['wing_north', 0]] as const) {
    const { amosGroup: g } = ctx.addPart(infoOf(partId));
    const scratch = new THREE.Group();
    solomonCheruvWing(g, scratch, beaten, cheruvIndex, wingIndex);
    solomonCheruvWingCore(core, scratch, olivewood, cheruvIndex, wingIndex);
    g.userData.batchStatic = true;
    disposeScratchGroup(scratch);
  }

  beaten.dispose();
  olivewood.dispose();
  cedar.dispose();

  return {
    pos: new THREE.Vector3(2.45, 1.28, 1.35),
    target: new THREE.Vector3(0.05, 0.58, 0),
    radius: 1.5,
  };
}

/**
 * A rounded branch of the Menorah, as in the Heichal: one quarter of an ellipse, which leaves the shaft level and reaches the lamp
 * upright (Maaseh Choshev, ch. 7).
 */
class CurvedBranch extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly from: Vec3, private readonly to: Vec3) { super(); }
  override getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const [[x, y, z], angle] = [this.from, (t * Math.PI) / 2];
    return target.set(x, y + (this.to[1] - y) * (1 - Math.cos(angle)), z + (this.to[2] - z) * Math.sin(angle));
  }
}

function buildMenorah(ctx: VesselBuildContext): KliCameraPreset {
  const { materials: m } = ctx;
  const gold = chasedGold(m);
  const shittah = studioShittah();
  const menorahEmergencyMode: MenorahEmergencyOption = shittah.menorahEmergency ?? 'gold_mikshah';
  const isEmergencyWood = menorahEmergencyMode === 'wood_r_yose';
  const isEmergencyMetal = menorahEmergencyMode === 'non_gold_hollow';
  const isEmergencyPlain = isEmergencyWood || isEmergencyMetal;
  const menorahMat: THREE.Material = isEmergencyWood
    ? ctx.finish({
      name: 'Emergency wood Menorah',
      color: 0x8e6238,
      metalness: 0.06,
      roughness: 0.78,
      side: THREE.FrontSide,
    })
    : isEmergencyMetal
      ? ctx.finish({
        name: 'Emergency non-gold Menorah',
        color: 0xc2c6cc,
        metalness: 0.88,
        roughness: 0.34,
        side: THREE.FrontSide,
      })
      : gold;
  const partsInfo = PARTS_BY_KLI.menorah;
  const infoOf = (id: string) => partsInfo.find((p) => p.id === id)!;
  const [ox, oy, oz] = MENORAH.position;
  const rel = (p: Vec3): Vec3 => [p[0] - ox, p[1] - oy, p[2] - oz];

  // 1. Even HaMa'alos (3-step stone + tongs, scoop & oil jug; Tiferes Yisrael broad 3-step vs Rambam compact stepped plinth)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('even_hamaalos'));
    const bx = 1.5;
    const stairsGroup = at(g, [bx, 0, 0], 'even_hamaalos_block');
    stairsGroup.userData.evenHaMaalos = true;
    stairsGroup.userData.basePos = stairsGroup.position.clone();
    const relStep = (p: Vec3): Vec3 => [p[0] - ox - bx, p[1] - oy, p[2] - oz];
    for (const step of MENORAH.evenHamaalos) {
      slab(
        stairsGroup,
        m.avneiShish,
        {
          x: [step.x[0] - ox - bx, step.x[1] - ox - bx],
          y: [step.y[0] - oy, step.y[1] - oy],
          z: [step.z[0] - oz, step.z[1] - oz],
        },
        0.014,
      );
    }
    const tongs = at(stairsGroup, relStep(MENORAH.tongs.position));
    for (const s of sides) {
      tube(
        tongs,
        gold,
        [
          [s * 0.058, 0.02, -0.32],
          [s * 0.04, 0.03, -0.25],
          [0, 0.04, -0.04],
          [-s * 0.036, 0.033, 0.23],
        ],
        0.011,
      );
      ring(tongs, gold, [-s * 0.036, 0.033, 0.273], 0.032, 0.008);
    }
    rod(tongs, gold, [0, 0.018, -0.04], [0, 0.064, -0.04], 0.017);
    scoop(at(stairsGroup, relStep(MENORAH.scoop.position)), gold, 0.55, 0.22);
    const kuz = at(stairsGroup, relStep(MENORAH.kuz));
    turned(
      kuz,
      gold,
      origin,
      [
        [0, 0],
        [0.11, 0],
        [0.12, 0.025],
        [0.155, 0.17],
        [0.145, 0.241],
        [0.063, 0.322],
        [0.062, 0.42],
        [0.092, 0.443],
        [0.082, 0.46],
        [0.052, 0.435],
        [0.046, 0.32],
        [0, 0.317],
      ],
      28,
      8,
    );
    tube(
      kuz,
      gold,
      [
        [0, 0.36, -0.05],
        [0, 0.38, -0.15],
        [0, 0.27, -0.203],
        [0, 0.16, -0.14],
      ],
      0.018,
    );
    tube(
      kuz,
      gold,
      [
        [0, 0.19, 0.124],
        [0, 0.232, 0.181],
        [0, 0.379, 0.24],
      ],
      0.035,
    );
    setEvenHaMaalos(stairsGroup, studioShittah().evenHaMaalosPlacement ?? 'broad_three_step');
  }

  const baseH = 3 * hand;
  const menorahGobletsMode = studioShittah().menorahGoblets;
  const gevia = finelyChasedGevia(menorahMat);
  if (menorahGobletsMode === 'upright') gevia.rotateX(Math.PI);
  const kaftor = finelyChasedKaftor(menorahMat);
  // The flower of the Heichal, with a ring of golden stamens about the stem.
  const perach = joined((bench) => {
    mesh(bench, menorahMat, flowerGeometry());
    strew(bench, menorahMat, stud(6), aboutAxis(10, 0.0625, 0.0285, 0.0062));
  });

  // 2. Menorah Base (Rambam 3-legged tripod vs Rashi stepped box pedestal + ribbed bell & flower)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('menorah_base'));
    const menorahBaseMode = shittah.menorahBase;
    if (menorahBaseMode === 'rambam_tripod') {
      const baseTripod = at(g, origin, 'menorah_base_tripod');
      baseTripod.userData.menorahBase = 'rambam_tripod';
      menorahFeet(baseTripod, menorahMat);
      if (!isEmergencyPlain) dressFeet(baseTripod, menorahMat, [[0, 0.268, 0.045], [0, 0.22, 0.185], [0, 0.081, 0.27], [0, 0.062, 0.32]], 0.061, [0, 0.05, 0.323], 0.078);
    } else {
      const baseBox = at(g, origin, 'menorah_base_box');
      baseBox.userData.menorahBase = 'rashi_box';
      menorahBoxBase(baseBox, menorahMat);
      if (!isEmergencyPlain) {
        moulding(baseBox, menorahMat, [0, 0.134, 0], 0.56, 0.56, [[-0.01, 0, 0.4], [0.014, 0, 0.5], [0.014, 0.008], [0.007, 0.014, 0.6], [0.003, 0.018, 0.4], [-0.01, 0.018, 0.4]]);
        moulding(baseBox, menorahMat, [0, 0.176, 0], 0.56, 0.56, [[-0.01, 0, 0.3], [0.003, 0, 0.4], [0.009, 0.005], [0.009, 0.013], [0.001, 0.019], [-0.02, 0.0195]]);
        strew(baseBox, menorahMat, stud(6), rectangleRun(0.194, 0.52, 0.52, 0.036).map((bead) => put(bead, 0.0085)));
        dressFeet(baseBox, menorahMat, [[0, 0.125, 0.2], [0, 0.088, 0.25], [0, 0.052, 0.29], [0, 0.04, 0.315]], 0.044, [0, 0.036, 0.325], 0.064);
      }
    }
    setMenorahBase(g, menorahBaseMode);
    mesh(
      g,
      menorahMat,
      chased(
        [
          [0, 0.14, 0],
          [0.175, 0.164, 0.3],
          [0.24, 0.213],
          [0.257, 0.232],
          [0.25, 0.25],
          [0.232, 0.258, 0.35],
          [0.178, 0.31],
          [0.112, 0.35],
          [0.084, 0.372, 0.3],
          [0.07, 0.45],
          [0.049, baseH],
        ],
        48,
        (angle, r, y) => [r * (1 + 0.06 * ease(0.25, 0.29, y) * ease(0.37, 0.3, y) * Math.cos(12 * angle)), y],
      ),
    );
    if (!isEmergencyPlain) {
      const baseFlower = at(g, rel(MENORAH.flowers[0]!));
      baseFlower.scale.setScalar(1.54);
      mesh(baseFlower, menorahMat, perach.clone());
    }
  }

  // 3. Central Shaft + its 4 goblets, 5 knops & 2 upper flowers (omitted in plain emergency Menorah per Beis HaBechirah 3:4–5)
  {
    const { amosGroup: g } = addStaticPart(ctx, { ...infoOf('menorah_shaft'), ...(menorahGobletsMode === 'inverted_rambam' ? PARTS_OF_READING.inverted_goblets : null) });
    rod(g, menorahMat, [0, baseH, 0], [0, MENORAH.height, 0], 0.043, 0.033, 20);
    if (!isEmergencyPlain) {
      for (let i = 0; i < 4; i++) {
        const cup = at(g, rel(MENORAH.goblets[i]!));
        if (i === 0) cup.scale.y = 0.53;
        mesh(cup, menorahMat, gevia.clone());
      }
      const shaftKnopScale = [0.39, 1, 1, 1, 0.56];
      for (let i = 0; i < 5; i++) {
        const knob = at(g, rel(MENORAH.knops[i]!));
        knob.scale.y = shaftKnopScale[i]!;
        mesh(knob, menorahMat, kaftor.clone());
      }
      for (let i = 1; i <= 2; i++) {
        const calyx = at(g, rel(MENORAH.flowers[i]!));
        if (i === 1) calyx.scale.y = 0.4;
        mesh(calyx, menorahMat, perach.clone());
      }
    }
  }

  // 4. Six branches, straight or curved, + their 18 goblets, 6 knops & 6 flowers (omitted in plain emergency Menorah)
  {
    const curved = shittah.menorahBranches === 'curved';
    const { amosGroup: g } = addStaticPart(ctx, { ...infoOf('menorah_branches'), ...(curved ? PARTS_OF_READING.curved_branches : null) });
    const curves = curved ? MENORAH.branches.map((arm) => new CurvedBranch(rel(arm.start), rel(arm.end))) : null;
    // The three branches of a side go from the longest to the shortest.
    curves?.forEach((curve, i) => wire(g, menorahMat, curve.getSpacedPoints([16, 13, 9][i % 3]!), (f) => 0.033 - 0.007 * f, 12));
    for (const arm of curves ? [] : MENORAH.branches) {
      const a = rel(arm.start);
      const b = rel(arm.end);
      const stem = rod(g, menorahMat, a, b, 0.033, 0.026, 16);
      const pos = stem.geometry.getAttribute('position');
      const angle = Math.atan2(b[2] - a[2], b[1] - a[1]);
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) > 0) pos.setY(i, pos.getY(i) + pos.getZ(i) * Math.tan(angle));
      }
      stem.geometry.computeVertexNormals();
    }
    if (!isEmergencyPlain) {
      // `f` counts along the branch. Both forms carry their ornaments at the same places.
      const orientOnBranch = (seat: THREE.Group, branchIdx: number, f: number) => {
        const curve = curves?.[branchIdx];
        if (curve) {
          seat.position.copy(curve.getPointAt(f));
          seat.quaternion.setFromUnitVectors(upVec, curve.getTangentAt(f));
          return;
        }
        const arm = MENORAH.branches[branchIdx]!;
        const dir = new THREE.Vector3(
          arm.end[0] - arm.start[0],
          arm.end[1] - arm.start[1],
          arm.end[2] - arm.start[2],
        ).normalize();
        seat.quaternion.setFromUnitVectors(upVec, dir);
      };
      const nBranches = MENORAH.branches.length;
      for (let i = 4; i < MENORAH.goblets.length; i++) {
        const seat = at(g, rel(MENORAH.goblets[i]!));
        orientOnBranch(seat, (i - 4) % nBranches, [0.44, 0.56, 0.68][Math.floor((i - 4) / nBranches)]!);
        seat.scale.setScalar(0.8);
        mesh(seat, menorahMat, gevia.clone());
      }
      for (let i = 5; i < MENORAH.knops.length; i++) {
        const seat = at(g, rel(MENORAH.knops[i]!));
        orientOnBranch(seat, (i - 5) % nBranches, 0.8);
        seat.scale.setScalar(0.66);
        mesh(seat, menorahMat, kaftor.clone());
      }
      for (let i = 3; i < MENORAH.flowers.length; i++) {
        const seat = at(g, rel(MENORAH.flowers[i]!));
        orientOnBranch(seat, (i - 3) % nBranches, 0.92);
        seat.scale.setScalar(0.85);
        mesh(seat, menorahMat, perach.clone());
        const reach = new THREE.Box3().setFromObject(seat, true).max.y - seat.position.y;
        const clearance = MENORAH.height - seat.position.y;
        if (reach > 1e-4) seat.scale.setScalar(Math.min(0.85, (0.85 * clearance) / reach));
      }
    }
  }

  gevia.dispose();
  kaftor.dispose();
  perach.dispose();

  // 5. Seven Lamps + Olive Oil + Wicks + Animated Flames (ZERO PointLights!)
  {
    const lampsReading = isEmergencyMetal
      ? PARTS_OF_READING.emergency_metal_lamps
      : isEmergencyWood
        ? PARTS_OF_READING.emergency_wood_lamps
        : null;
    const { root, amosGroup: g } = addStaticPart(ctx, { ...infoOf('menorah_lamps'), ...lampsReading });
    const oil = lampOilMaterial();
    const linen = lampLinenMaterial();
    const bowl = chased(
      [
        [0, -0.022, 0.4],
        [0.07, -0.022, 0.6],
        [0.082, -0.012],
        [0.077, 0.012, 0.45],
        [0.083, 0.024, 0.8],
        [0.124, 0.046],
        [0.146, 0.086],
        [0.149, 0.107, 0.6],
        [0.158, 0.113],
        [0.158, 0.124],
        [0.148, 0.128],
        [0.137, 0.12],
        [0.133, 0.1, 0.7],
        [0.098, 0.05, 0.4],
        [0, 0.042, 0.35],
      ],
      34,
      spout,
    );
    // Chased leaves rise around the bowl and leave the spout plain.
    const chasing = isEmergencyPlain ? null : loose((bench) => strew(bench, menorahMat, leafGeometry(), aboutAxis(16, 0.1235, 0.043, [0.0185, 0.058, 0.0115], 0.5)
      .filter((_, k) => k > 1 && k < 15)));
    chasing?.scale(MENORAH.lampScale, MENORAH.lampScale, MENORAH.lampScale);
    const lampScale = MENORAH.lampScale;
    bowl.scale(lampScale, lampScale, lampScale);
    const wickMode = studioShittah().nerMaaraviWicks;
    const perpetualIdx = wickMode === 'westernmost' ? 0 : wickMode === 'second_east' ? 5 : 3;
    MENORAH.lamps.forEach((p, i) => {
      const rp = rel(p);
      const lamp = at(g, rp);
      lamp.userData.menorahLampIdx = i;
      const isPerpetual = i === perpetualIdx;
      const dz = isPerpetual ? 0 : Math.sign(perpetualIdx - i);
      const dx = isPerpetual ? -1 : 0;
      lamp.rotation.y = Math.atan2(dx, dz);
      mesh(lamp, menorahMat, bowl.clone());
      if (chasing) mesh(lamp, menorahMat, chasing.clone());
      // The oil climbs a little where it meets the wall and the wick.
      const surface = chased([[0.1345, 0.1055], [0.129, 0.102], [0.114, 0.1005], [0, 0.1]], 30, spout);
      surface.deleteAttribute('color');
      surface.scale(lampScale, lampScale, lampScale);
      mesh(lamp, oil, surface);
      // Three strands of linen, plaited, with a burnt end where the flame sits.
      const wick = plait(lamp, [linen, linen, linen], curvePoints([[0, 0.07, 0.012], [0, 0.111, 0.084], [0, 0.143, 0.156], [0, 0.18, 0.181]], 10), 0.0068, 0.0082, 2.2, 4);
      for (const { geometry: strand } of wick) {
        const burnt = strand.getAttribute('position');
        const colors: number[] = [];
        for (let k = 0; k < burnt.count; k++) {
          const pale = 1 - ease(0.132, 0.163, burnt.getY(k));
          colors.push(0.03 + 0.72 * pale, 0.022 + 0.62 * pale, 0.018 + 0.44 * pale);
        }
        strand.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        strand.scale(lampScale, lampScale, lampScale);
      }

      // Zero PointLight shader flame positioned in meters on the lamps part root so it moves during explode
      const flame = createMenorahFlame(isPerpetual ? 1.06 : 0.88, {
        seed: i + 1,
        light: false,
        lean: [dx * 0.12, dz * 0.12],
      });
      flame.object.userData.menorahLampIdx = i;
      flame.object.userData.menorahLampRole = 'flame';
      flame.object.position.set(
        (rp[0] + dx * MENORAH.wickOut) * ctx.unitScale,
        (rp[1] + MENORAH.wickY) * ctx.unitScale,
        (rp[2] + dz * MENORAH.wickOut) * ctx.unitScale,
      );
      root.add(flame.object);
      ctx.effects.push(flame);
    });
    bowl.dispose();
    chasing?.dispose();
  }

  return {
    pos: new THREE.Vector3(3.2, 1.95, 2.55),
    target: new THREE.Vector3(0.22, 0.92, 0),
    radius: 1.45,
  };
}

function buildShulchan(ctx: VesselBuildContext): KliCameraPreset {
  const { materials: m } = ctx;
  const gold = chasedGold(m);
  const acacia = makeAcaciaMat(m);
  const partsInfo = PARTS_BY_KLI.shulchan;
  const infoOf = (id: string) => partsInfo.find((p) => p.id === id)!;
  const [ox, oy, oz] = SHULCHAN.position;
  const rel = (p: Vec3): Vec3 => [p[0] - ox, p[1] - oy, p[2] - oz];
  const [w, h, d] = SHULCHAN.size;
  const shittah = studioShittah();
  const isRYehudah = (shittah.shulchanDimensions ?? 'r_meir_12x6') === 'r_yehudah_10x5';
  const sx = isRYehudah ? 10 / 12 : 1;
  const sz = isRYehudah ? 5 / 6 : 1;
  // Pull R' Yehudah 10×5 stacks cleanly inside the scaled rashi_above Misgeres inner span (±0.8367) with zero clipping.
  const stackPull = isRYehudah ? 0.712 : 1;
  const loafSy = isRYehudah ? 1.12 : 1;
  const boat = shittah.lechemShape === 'rashi_boat';

  // 1. Shulchan Frame (gold table, turned legs, Misgeres, Zer Zahav, poles + inner acacia core!)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('shulchan_frame'));
    // Fluted legs on turned bases, with collared capitals (Shemos 25:26–27).
    const tbl = table(g, gold, { ...SHULCHAN, position: origin }, true, false, true, true);
    const misgeresMode = shittah.shulchanMisgeres;
    if (misgeresMode === 'rambam_below') {
      const misgeresBelow = at(tbl, origin, 'shulchan_misgeres_below');
      misgeresBelow.userData.shulchanMisgeres = 'rambam_below';
      misgeres(misgeresBelow, gold, h - 0.16 - hand / 2, w - 0.086, d - 0.086, hand, 0.072);
    } else {
      const misgeresAbove = at(tbl, origin, 'shulchan_misgeres_above');
      misgeresAbove.userData.shulchanMisgeres = 'rashi_above';
      // Clear inner span (w + 0.008, d + 0.008) = (2.008, 1.008) frames the 2 × 1 amah bottom loaves without clipping (Menachos 96b).
      frame(misgeresAbove, gold, h + hand / 2, w + 0.072, d + 0.072, hand, 0.032);
      frame(misgeresAbove, gold, h + hand + 0.011, w + 0.086, d + 0.086, 0.022, 0.039);
      beadedRim(misgeresAbove, gold, h + hand + 0.024, w + 0.068, d + 0.068, 0.01, 0.058);
    }
    setShulchanMisgeres(tbl, misgeresMode);
    zerZahav(tbl, gold, h - 0.086, w + 0.055, d + 0.055, 0.083);
    const staves = 3.5 - 0.034; // The domed caps make up the full length.
    poles(tbl, gold, 0.864, h - 0.22, 0.574, staves, 0.043);
    for (const s of sides) {
      for (const end of sides) {
        dressRing(tbl, gold, [end * 0.864, h - 0.22, s * 0.574], 'x', s, 0.043);
        staveEnd(tbl, gold, [(end * staves) / 2, h - 0.22, s * 0.574], 'x', end, 0.043);
      }
    }
    // Inner acacia core slab inside tabletop (remains opaque when X-Ray turns outer gold translucent!)
    const coreMesh = box(tbl, acacia, [0, h - 0.081, 0], [w - 0.09, 0.095, d - 0.09], 0.012);
    coreMesh.userData.noXray = true;
    if (isRYehudah) tbl.scale.set(sx, 1, sz);
  }

  // 2. Senifim (4 forked gold uprights standing cleanly outside the poles at z = ±0.680, paired north/south so Exploded View unclamps them off the reeds cleanly)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('senifim'));
    g.userData.batchStatic = false;
    const north = at(g, origin, 'senifim_north');
    const south = at(g, origin, 'senifim_south');
    const senifZ = 0.680 * sz;
    for (const { position, size } of SHULCHAN.senifim) {
      const [rx, ry, rz] = rel(position);
      const targetGroup = rz < 0 ? north : south;
      turnedStand(
        at(targetGroup, [rx * stackPull, ry, Math.sign(rz) * senifZ]),
        gold,
        size[0] / 2,
        isRYehudah ? h + (size[1] - h) * loafSy : size[1],
        SHULCHAN.courses.map((y) => h + y * loafSy),
        stackPull,
      );
    }
    batchStudioGroup(north);
    batchStudioGroup(south);
  }

  // 3. Kanim (28 split gold half-reeds seated cleanly inside the horizontal loaf slots and Senifim forks)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('kanim'));
    const nodes: THREE.Matrix4[] = [];
    for (const { position, size } of SHULCHAN.kanim) {
      const [rx, ry, rz] = rel(position);
      const across = Math.abs(Math.abs(rx) - SHULCHAN.stackOffset);
      // Outer reeds (1.42) rest in the lateral forks; middle reeds (1.24 -> z = ±0.62, scaled by sz) reach the Senif shafts without piercing them.
      const reedLen = (across > 0.1 ? 1.42 : 1.24) * sz;
      const reedH = Math.max(0.036, size[1] - 0.016);
      const spot: Vec3 = [rx * stackPull, h + (ry - h) * loafSy + 0.008, rz];
      halfReed(g, gold, [size[0], reedH, size[2]], reedLen, spot, 1);
      // The nodes of the reed: a raised collar around its back, near either end, strictly inside the slot height.
      for (const s of sides) nodes.push(put([spot[0], spot[1] + reedH * 0.52, rz + s * (reedLen / 2 - 0.075)], [size[0] / 2, reedH * 0.44, 1]));
    }
    const collar = [[1, -0.0095], [1.06, -0.004], [1.06, 0.004], [1, 0.0095]].map(([r, along]) => new THREE.Vector2(r, along));
    strew(g, gold, new THREE.LatheGeometry(collar, 6, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), nodes);
  }

  // 4. Lechem HaPanim (12 folded loaves in two 6-loaf stacks): open box (R. Chanina / Rashi / Rambam) or horned boat (R. Yochanan), as the Shittah chooses
  const bread = crustMaterial();
  if (bread.map) ctx.ownTexture(bread.map);
  const rng = seededRandom(183);
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('lechem_hapanim'));
    for (const { position, size } of SHULCHAN.loaves) {
      const [rx, ry, rz] = rel(position);
      const loafSize: Vec3 = isRYehudah ? [size[0], size[1] * loafSy, size[2] * sz] : size;
      const geo = loafGeometry(loafSize, rng() * tau, boat);
      // Seat each loaf cleanly atop the tabletop / reed slot with 0 penetration into tabletop or reeds above.
      geo.computeBoundingBox();
      const targetMaxY = size[1] * loafSy - 0.008;
      if (geo.boundingBox && geo.boundingBox.max.y > targetMaxY) {
        geo.scale(1, targetMaxY / geo.boundingBox.max.y, 1);
      }
      mesh(g, bread, geo, [rx * stackPull, h + (ry - h) * loafSy + 0.004, rz]);
    }
  }

  // 5. Bazichei Levonah: 2 golden frankincense bowls, on the table between the stacks (Abba Shaul, Rambam) or on top of the two 6th
  // loaves (Chachamim, Menachos 11:5). The stacks of R' Yehudah's 10 × 5 table leave no gap, so there they always rest on top.
  const resin = makeNoPointLightStd({ color: 0xf6e6c4, roughness: 0.4, flatShading: true });
  const amber = makeNoPointLightStd({ color: 0xd99a45, roughness: 0.3, flatShading: true });
  {
    const atop = bowlsOnStacks(shittah);
    const { amosGroup: g } = addStaticPart(ctx, { ...infoOf('bazichim'), ...(atop ? PARTS_OF_READING.bowls_on_stacks : null) });
    const cups: THREE.Group[] = [];
    if (atop) {
      for (const loaf of [SHULCHAN.loaves[5]!, SHULCHAN.loaves[11]!]) {
        const [rx, ry, rz] = rel(loaf.position);
        const bowlLift = boat ? 0.095 : 0.088;
        cups.push(at(g, [rx * stackPull, h + (ry - h + bowlLift) * loafSy, rz]));
      }
    } else {
      for (const { position } of SHULCHAN.bazichim) {
        const [rx, ry, rz] = rel(position);
        cups.push(at(g, [rx, ry + 0.006, rz]));
      }
    }
    for (const cup of cups) {
      bazich(cup, gold, resin, rng);
      dressBazich(cup, gold, amber);
    }
  }

  acacia.dispose();
  bread.dispose();
  resin.dispose();
  amber.dispose();

  return {
    pos: new THREE.Vector3(2.35, 2.22, 3.55),
    target: new THREE.Vector3(0, 0.92, 0),
    radius: 1.75,
  };
}

function buildMizbeachHaZahav(ctx: VesselBuildContext): KliCameraPreset {
  const { materials: m } = ctx;
  const gold = chasedGold(m);
  const acacia = makeAcaciaMat(m);
  const partsInfo = PARTS_BY_KLI.mizbeach_hazahav;
  // The altar of the Torah is 1 × 1 × 2 amos (Shemos 30:2). Yechezkel's is 2 × 2 × 3 (41:22), wood that is wholly overlaid with gold.
  const yechezkel = studioShittah().incenseAltar === 'yechezkel_2x2x3';
  const infoOf = (id: string, reading?: Partial<KliPartInfo>): KliPartInfo =>
    ({ ...partsInfo.find((p) => p.id === id)!, ...(yechezkel ? reading : null) });
  const a = MIZBEACH_HAZAHAV;
  const [w, h, d]: Vec3 = yechezkel ? [CEDAR_ALTAR.size, CEDAR_ALTAR.height, CEDAR_ALTAR.size] : a.size;

  // 1. Outer Gold Overlay (hollow shell + sealed golden top Gago per Shemos 30:3 so X-Ray & cutaway show the wood core while zero wood is exposed)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('outer_gold', PARTS_OF_READING.yechezkel_overlay));
    box(g, gold, [0, 0.028, 0], [w, 0.056, d], 0.014);
    frame(g, gold, mid(0.056, h - 0.028), w, d, h - 0.084, 0.044);
    // Overlaid pure gold roof slab (Gago, Shemos 30:3) seated flush up to y = h, strictly above the wood core & beneath the coal pan
    box(g, gold, [0, h - 0.022, 0], [w, 0.044, d], 0.008);
    if (yechezkel) {
      // Two tiers of chased panels, as in the Heichal, with a moulded band between them and a second step on the plinth.
      chasedWalls(g, gold, w, d, 0.35, 1.36);
      chasedWalls(g, gold, w, d, 1.62, h - 0.27);
      moulding(g, gold, [0, 1.4, 0], w, d, [
        [-0.02, 0, 0.4], [0.008, 0, 0.5], [0.016, 0.012], [0.016, 0.026], [0.008, 0.036, 0.4], [0.03, 0.064, 0.7], [0.036, 0.09], [0.03, 0.116, 0.7],
        [0.008, 0.144, 0.4], [0.016, 0.154], [0.016, 0.168], [0.008, 0.18, 0.5], [-0.02, 0.18, 0.4],
      ]);
      strew(g, gold, stud().rotateX(Math.PI / 2), [0, 1, 2, 3].flatMap((q) => Array.from({ length: 15 }, (_, i) =>
        new THREE.Matrix4().makeRotationY((q * Math.PI) / 2).multiply(put([(i - 7) * 0.132, 1.49, w / 2 + 0.03], [0.026, 0.026, 0.02])))));
      moulding(g, gold, origin, w, d, [
        [-0.02, 0, 0.3], [0.085, 0, 0.5], [0.085, 0.1], [0.079, 0.11], [0.06, 0.113, 0.5], [0.054, 0.126, 0.4], [0.054, 0.15], [0.046, 0.16], [0.032, 0.163, 0.5],
        [0.032, 0.2, 0.7], [0.02, 0.216, 0.4], [0.02, 0.232, 0.6], [0.026, 0.24], [0.026, 0.258], [0.014, 0.27, 0.5], [0.004, 0.292, 0.35], [0.01, 0.306], [0.002, 0.318, 0.5], [-0.02, 0.318, 0.4],
      ]);
      moulding(g, gold, [0, h - 0.24, 0], w, d, [
        [-0.02, 0, 0.4], [0.006, 0, 0.5], [0.016, 0.01], [0.017, 0.022], [0.008, 0.032, 0.4], [0.008, 0.05, 0.35], [0.02, 0.074, 0.6], [0.042, 0.092],
        [0.05, 0.1], [0.05, 0.124], [0.03, 0.134], [-0.02, 0.1345, 0.4],
      ]);
    } else {
      chasedWalls(g, gold, w, d, 0.2, h - 0.215);
      // A stepped plinth with mitred corners, and a coved necking under the Zer.
      moulding(g, gold, origin, w, d, [
        [-0.02, 0, 0.3], [0.032, 0, 0.5], [0.032, 0.075], [0.026, 0.083], [0.02, 0.085, 0.5], [0.02, 0.098, 0.6], [0.024, 0.104], [0.024, 0.12],
        [0.017, 0.127, 0.6], [0.009, 0.133, 0.3], [0.005, 0.146, 0.45], [0.01, 0.156], [0.014, 0.163], [0.01, 0.171], [0.002, 0.175, 0.5], [-0.02, 0.175, 0.4],
      ]);
      moulding(g, gold, [0, h - 0.185, 0], w, d, [
        [-0.02, 0, 0.4], [0.004, 0, 0.5], [0.012, 0.007], [0.013, 0.015], [0.006, 0.022, 0.4], [0.006, 0.034, 0.35], [0.014, 0.05, 0.6], [0.026, 0.06],
        [0.032, 0.066], [0.032, 0.079], [-0.02, 0.0795, 0.4],
      ]);
      const staves = 2.15 - 0.035; // The domed caps make up the full length.
      altarRings(g, gold, 0.379, 1.61, 0.586, staves, 0.044);
      for (const s of sides) {
        dressRing(g, gold, [s * 0.379, 1.61, s * 0.586], 'x', s, 0.044);
        for (const end of sides) staveEnd(g, gold, [(end * staves) / 2, 1.61, s * 0.586], 'x', end, 0.044);
      }
    }
  }

  // 2. Wood Core (interior timber block, strictly inside the gold casing on every side including base y >= 0.064 > 0.056 & roof y <= h - 0.052 < h - 0.044)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('acacia_core', PARTS_OF_READING.yechezkel_core));
    box(g, acacia, [0, mid(0.064, h - 0.052), 0], [w - 0.108, h - 0.116, d - 0.108], 0.014);
  }

  // 3. Zer Zahav Crown & 4 Corner Horns (seated flush on the y = h gold roof & continuous crown, 0 mm floating gap)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('zer_and_karnos', PARTS_OF_READING.yechezkel_horns));
    const horn: Vec3 = yechezkel ? [0.27, 0.42, 0.27] : a.hornSize;
    zerZahav(g, gold, h - (yechezkel ? 0.098 : 0.067), w + 0.025, d + 0.025, a.zerZahav.height * (yechezkel ? 1.4 : 1));
    // The four Kranot, each a collared shaft with a flared lip (Shemos 30:2), seated flush into the y = h gold roof.
    const corner = yechezkel ? w / 2 - horn[0] / 2 - 0.03 : 0.42;
    for (const i of sides) {
      for (const j of sides) {
        const keren = at(g, [i * corner, h - 0.002, j * corner]);
        altarHorn(keren, gold, horn, horn[0] / a.hornSize[0]);
        dressAltarHorn(keren, gold, horn);
      }
    }
  }

  // 4. Illustrative Coal Pan, Embers & Rising Ketores Smoke (ZERO PointLights!)
  // Circular beaten pan fits strictly inside the 4 corner horns & rests cleanly atop the sealed y = h gold roof so vertical lift has 0 crossings at all t.
  {
    const { root, amosGroup: g } = addStaticPart(ctx, infoOf('hearth_ketores', PARTS_OF_READING.yechezkel_hearth));
    const spread = yechezkel ? 1.85 : 0.96;
    const panLift = 0.060 * spread;
    const top = at(g, [0, h + panLift, 0]);
    top.scale.setScalar(spread);
    // Beaten circular coal pan (without the outer under-horn square frame) resting cleanly on the sealed gold roof.
    hearthPlate(top, makeMachtahGoldMat(ctx), false);
    const incenseFX = createKetoresIncenseSystem({ height: 1.55, spread, seed: 3 });
    const coalsNode = incenseFX.object.getObjectByName('ketores-coals');
    if (coalsNode) coalsNode.position.y = amah(-0.15 - 0.016 * spread);
    incenseFX.object.position.set(0, (h + 0.15 + panLift) * ctx.unitScale, 0);
    root.add(incenseFX.object);
    ctx.effects.push(incenseFX);
  }

  acacia.dispose();

  // The larger altar is seen from as much farther away as it is larger.
  const away = yechezkel ? 1.56 : 1;
  return {
    pos: new THREE.Vector3(2.2, 1.56, 2.2).multiplyScalar(away),
    target: new THREE.Vector3(0, 0.62, 0).multiplyScalar(away),
    radius: 1.2 * away,
  };
}

function buildKiyor(ctx: VesselBuildContext): KliCameraPreset {
  const { materials: m } = ctx;
  // The hollows of the castings are browner, as in the chased gold.
  const bronze = m.corinthianBronze.clone();
  bronze.onBeforeCompile = m.corinthianBronze.onBeforeCompile;
  bronze.customProgramCacheKey = m.corinthianBronze.customProgramCacheKey;
  bronze.vertexColors = true;
  // The burnished faces of the mirrors, whose copper went into the Kiyor (Shemos 38:8).
  const mirror = ctx.finish({ color: 0xffd9ae, metalness: 1, roughness: 0.1, envMapIntensity: 2.2 });
  const partsInfo = PARTS_BY_KLI.kiyor;
  const infoOf = (id: string) => partsInfo.find((p) => p.id === id)!;
  const [ox, oy, oz] = KIYOR.kano.position; // [-29, 4, 7]
  const rel = (p: Vec3): Vec3 => [p[0] - ox, p[1] - oy, p[2] - oz];

  const pool = createPropheticWaterMaterial({
    mapping: 'world',
    scale: [3.2, 3.2],
    flow: [0.04, 0.06],
    clarity: 0.78,
  });
  const streams = createPropheticWaterMaterial({
    scale: [13, 2],
    flow: [0.87, 0],
    ripple: 0.23,
    foam: 0.22,
    clarity: 0.58,
  });
  ctx.animatedMats.push(pool, streams);

  // 1. Kano (bronze pedestal per the two documented readings in Tosafos, Zevachim 22a — zero unsourced catchment trough or water ring)
  {
    const pedestalMode = normalizeKiyorPedestal(studioShittah().kiyorPedestalShape);
    const { amosGroup: g } = addStaticPart(ctx, {
      ...infoOf('kano'),
      ...(pedestalMode === 'overturned_pot_tosafos' ? PARTS_OF_READING.kano_overturned_pot : null),
    });
    const pedestalGroup = at(g, origin, `kiyor_pedestal_${pedestalMode}`);
    pedestalGroup.userData.kiyorPedestal = pedestalMode;
    kiyorPedestal(pedestalGroup, bronze, pedestalMode);
  }

  // 2. Kiyor Basin (copper bowl + living water volume inside; exact contour and mirror motif illustrative)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('kiyor_basin'));
    const bowl = at(g, [0, 1, 0]);
    turned(
      bowl,
      bronze,
      origin,
      [
        [0, 0],
        [1.01, 0],
        [1.21, 0.08],
        [1.42, 0.28],
        [1.61, 0.57],
        [1.76, 0.94],
        [1.82, 1.23],
        [1.855, 1.58],
        [1.92, 1.82],
        [1.997, 1.91],
        [1.98, 1.97],
        [1.912, 2],
        [1.86, 1.96],
        [1.81, 1.79],
        [1.72, 1.29],
        [1.64, 1],
        [1.48, 0.64],
        [1.22, 0.29],
        [0.96, 0.15],
        [0, 0.15],
      ],
      64,
    );
    // Clean illustrative mirror-panel band recalling Shemos 38:8 (simplified: zero unsourced cable plait, ribs, or extra studs).
    const lean = 0.115;
    const upright = (geo: THREE.BufferGeometry): THREE.BufferGeometry => geo.scale(0.145, 0.19, 1);
    strew(bowl, bronze, upright(loose((bench) => lathed(bench, bronze, origin, 'z', [
      [1.2, -0.03, 0.3], [1.15, 0.024], [1.02, 0.022], [0.96, -0.004, 0.3],
    ], 20))), aboutAxis(24, 1.822, 1.25, 1, lean));
    strew(bowl, mirror, upright(loose((bench) => lathed(bench, mirror, origin, 'z', [[1, -0.004], [0.55, 0.0245], [0, 0.025]], 20))), aboutAxis(24, 1.822, 1.25, 1, lean));
    // Interior shimmering water reservoir (stays clearly visible in X-Ray mode!)
    const waterBodyMat = makeNoPointLightStd({
      color: 0x3eb8c8,
      roughness: 0.16,
      metalness: 0.05,
      transparent: true,
      opacity: 0.68,
    });
    const waterFill = turned(
      bowl,
      waterBodyMat,
      origin,
      [
        [0, 0.17],
        [0.94, 0.17],
        [1.20, 0.31],
        [1.46, 0.64],
        [1.62, 1.0],
        [1.70, 1.29],
        [1.79, 1.74],
        [0, 1.74],
      ],
      48,
    );
    waterFill.userData.noXray = true;
    waterBodyMat.dispose();
    const topWater = mesh(bowl, pool, new THREE.CircleGeometry(1.813, 48).rotateX(-Math.PI / 2), [0, 1.756, 0]);
    topWater.userData.noXray = true;
  }

  // 3. Dadim with flowing streams: the twelve of Ben Katin, or the two that the Kiyor had before him (Yoma 3:10), as in the Azarah
  const original = studioShittah().kiyorSpigots === 'original_2';
  {
    const { amosGroup: g } = addStaticPart(ctx, { ...infoOf('dadim'), ...(original ? PARTS_OF_READING.two_dadim : null) });
    for (const p of original ? [KIYOR.spigots[0]!, KIYOR.spigots[6]!] : KIYOR.spigots) {
      const rp = rel(p);
      const tap = at(g, rp);
      tap.rotation.y = Math.atan2(rp[0], rp[2]);
      turnedSpout(tap, bronze);
      const drop = rp[1] - 0.015;
      tube(tap, streams, [origin, [0, -0.24, 0.023], [0, -0.68, 0.043], [0, -drop, 0.062]], 0.042);
      for (const r of [0.077, 0.145]) ring(tap, pool, [0, -drop + 0.005, 0.062], r, 0.012, 'y', 3, 18);
    }
  }

  // 4. Muchni (Rashi wooden windlass wheel & rope over cistern vs. Rambam adjacent chulin holding reservoir + feed pipe). Ben Katin made
  // it together with the twelve spouts, so the original Kiyor has none.
  if (!original) {
    const shittah = studioShittah();
    const isHoldingTank = shittah.kiyorMuchni === 'rambam_holding_tank';
    const { amosGroup: g } = addStaticPart(ctx, {
      ...infoOf('muchni'),
      ...(isHoldingTank ? PARTS_OF_READING.muchni_holding_tank : null),
    });
    const muchniRoot = at(g, rel(KIYOR.muchni.position));
    if (isHoldingTank) {
      const tankAt = at(muchniRoot, [-1.15, 0, 0]);
      const stone = m.jerusalemLimestone;
      const marble = m.avneiShish;
      box(tankAt, marble, [0, 0.12, 0], [2.24, 0.24, 2.24], 0.024);
      box(tankAt, stone, [0, 0.34, 0], [2.02, 0.2, 2.02], 0.02);
      turned(
        tankAt,
        stone,
        origin,
        [
          [0, 0.44],
          [0.92, 0.44],
          [0.92, 2.28],
          [0.86, 2.34],
          [0, 2.34],
        ],
        36,
      );
      turned(
        tankAt,
        marble,
        origin,
        [
          [0.82, 2.24],
          [0.99, 2.24],
          [1.04, 2.34],
          [1.04, 2.52],
          [0.96, 2.58],
          [0.78, 2.58],
          [0.78, 2.24],
        ],
        36,
      );
      for (const y of [0.88, 1.48, 2.04]) {
        ring(tankAt, bronze, [0, y, 0], 0.936, 0.036, 'y', 8, 36);
      }
      turned(
        tankAt,
        bronze,
        origin,
        [
          [0, 2.56],
          [0.86, 2.56],
          [0.86, 2.63],
          [0.74, 2.69],
          [0.42, 2.78],
          [0.14, 2.82],
          [0, 2.84],
        ],
        32,
      );
      ring(tankAt, bronze, [0, 2.91, 0], 0.095, 0.022, 'z', 8, 20);
      mesh(tankAt, pool, new THREE.CircleGeometry(0.76, 24).rotateX(-Math.PI / 2), [0, 2.18, 0]);
      const pipeY = 2.05;
      // Terminate feed pipe + coupling flange cleanly outside the Kiyor basin outer wall (x = -1.802 at y = 2.142;
      // muchniRoot sits at x = -3.0 so local x <= 1.145 keeps >= 2.5 cm clearance at t = 0%, 1%, 2%..100%!).
      rod(muchniRoot, bronze, [-0.26, pipeY, 0], [1.14, pipeY, 0], 0.092, 0.092, 20);
      for (const fx of [-0.20, 0.28, 1.09]) {
        ring(muchniRoot, bronze, [fx, pipeY, 0], 0.118, 0.032, 'x', 8, 20);
      }
      rod(muchniRoot, bronze, [0.28, pipeY, 0], [0.28, pipeY + 0.34, 0], 0.036, 0.032, 12);
      rod(muchniRoot, bronze, [0.28, pipeY + 0.34, -0.18], [0.28, pipeY + 0.34, 0.18], 0.028, 0.028, 10);
      box(muchniRoot, marble, [-0.04, 1.0, 0], [0.32, 2.0, 0.38], 0.02);
      box(muchniRoot, bronze, [-0.04, pipeY - 0.06, 0], [0.26, 0.14, 0.28], 0.015);
    } else {
      const wheel = muchniRoot;
      const r = KIYOR.muchni.size[1] / 2;
      const timber = m.lebanonCedar;
      // The rim has a moulded section, with a stud over the end of each turned spoke.
      lathed(wheel, bronze, [0, r, 0], 'x', [
        [r - 0.17, -0.05, 0.5], [r - 0.13, -0.085], [r - 0.1, -0.085], [r - 0.085, -0.066, 0.5], [r - 0.05, -0.066, 0.7], [r - 0.028, -0.085], [r, -0.05],
        [r, 0.05], [r - 0.028, 0.085], [r - 0.05, 0.066, 0.7], [r - 0.085, 0.066, 0.5], [r - 0.1, 0.085], [r - 0.13, 0.085], [r - 0.17, 0.05, 0.5], [r - 0.17, -0.05, 0.5],
      ], 64);
      ring(wheel, bronze, [0, r, 0], r - 0.3, 0.036, 'x', 6, 48);
      const about = (radius: number, x: number, start = 0): THREE.Matrix4[] => Array.from({ length: 12 }, (_, i) =>
        new THREE.Matrix4().makeTranslation(x, r, 0).multiply(new THREE.Matrix4().makeRotationX((tau * (i + start)) / 12)).multiply(new THREE.Matrix4().makeTranslation(0, radius, 0)));
      strew(wheel, bronze, loose((bench) => lathed(bench, bronze, origin, 'y', [
        [0.05, 0.16, 0.5], [0.066, 0.25], [0.042, 0.33, 0.7], [0.055, 0.62], [0.042, 0.9, 0.7], [0.066, 0.95], [0.038, 1, 0.6], [0.034, 1.38, 0.7], [0.058, 1.46], [0.044, 1.52, 0.5], [0.044, r - 0.14, 0.5],
      ], 8)), about(0, 0));
      for (const s of sides) strew(wheel, bronze, stud(8, 2).rotateZ((-s * Math.PI) / 2), about(r - 0.068, s * 0.068, 0.5).map((q) => q.multiply(put(origin, [0.024, 0.034, 0.034]))));
      // The hub, on the end of the axle.
      lathed(wheel, bronze, [0, r, 0], 'x', [
        [0.13, -0.24, 0.4], [0.19, -0.235], [0.205, -0.2], [0.19, -0.165, 0.5], [0.235, -0.13], [0.25, 0], [0.235, 0.13], [0.19, 0.165, 0.5], [0.2, 0.2], [0.17, 0.235], [0.1, 0.25, 0.6], [0.09, 0.275], [0, 0.29],
      ], 24);
      rod(wheel, bronze, [-1.85, r, 0], [0.235, r, 0], 0.13, 0.13, 24);
      rod(wheel, bronze, [0.06, r + 0.68, 0], [0.38, r + 0.68, 0], 0.052, 0.048, 12);
      for (const x of [-1.75, -0.36]) {
        box(wheel, timber, [x, 0.08, 0], [0.22, 0.16, 1.56], 0.02);
        for (const s of sides) {
          rod(wheel, timber, [x, 0.12, s * 0.62], [x, r + 0.08, s * 0.12], 0.105, 0.095, 8);
        }
        box(wheel, timber, [x, r * 0.48, 0], [0.16, 0.14, 0.88], 0.015);
        box(wheel, bronze, [x, r + 0.02, 0], [0.24, 0.26, 0.32], 0.02);
      }
      box(wheel, timber, [-1.055, r + 0.22, 0], [1.66, 0.14, 0.18], 0.018);
      const well = at(wheel, [-1.055, 0, 0]);
      turned(
        well,
        m.avneiShish,
        origin,
        [
          [0.58, 0],
          [0.76, 0],
          [0.76, 0.58],
          [0.806, 0.633],
          [0.806, 0.754],
          [0.573, 0.754],
          [0.573, 0],
        ],
        36,
      );
      mesh(well, pool, new THREE.CircleGeometry(0.575, 24).rotateX(-Math.PI / 2), [0, 0.074, 0]);
      rod(well, timber, [-0.26, r, 0], [0.26, r, 0], 0.234, 0.234, 24);
      for (const s of sides) ring(well, bronze, [s * 0.24, r, 0], 0.272, 0.042, 'x', 8, 36);
      // The chain lies in three turns on the drum, and both of its ends hang into the well. Each link stands across the one before it.
      const links: THREE.Matrix4[] = [];
      const pitch = 0.082;
      const turns = 3;
      const [wound, reach] = [Math.round((tau * 0.258 * turns) / pitch), 0.258];
      const flat = (k: number): THREE.Matrix4 => new THREE.Matrix4().makeRotationY(((k % 2 ? 1 : -1) * Math.PI) / 4).multiply(new THREE.Matrix4().makeScale(0.116, 0.116, 0.116));
      for (let k = 0; k < wound; k++) {
        const f = k / (wound - 1);
        const a = tau * turns * f;
        links.push(new THREE.Matrix4().makeTranslation(0.19 * (2 * f - 1), r, 0).multiply(new THREE.Matrix4().makeRotationX(a))
          .multiply(new THREE.Matrix4().makeTranslation(0, 0, -reach)).multiply(flat(k)));
      }
      for (const s of sides) {
        for (let k = 0; r - 0.04 - k * pitch > 0.05; k++) links.push(new THREE.Matrix4().makeTranslation(s * 0.19, r - 0.04 - k * pitch, s * reach).multiply(flat(k)));
      }
      strew(well, bronze, chainLink(), links);
    }
  }
  bronze.dispose();

  // Without the Muchni the Kiyor stands alone in the middle, with one of its two spouts to either side of the view.
  if (original) return { pos: new THREE.Vector3(0.9, 1.8, 4.8), target: new THREE.Vector3(0, 0.72, 0), radius: 1.6 };
  return {
    pos: new THREE.Vector3(3.32, 2.38, 4.02),
    target: new THREE.Vector3(-0.58, 0.78, 0),
    radius: 2.55,
  };
}

function buildMizbeachHaOlah(ctx: VesselBuildContext): KliCameraPreset {
  const { materials: m } = ctx;
  const a = MIZBEACH_HAOLAH;
  const lime = m.altarWhitewash;
  const partsInfo = PARTS_BY_KLI.mizbeach_haolah;
  const infoOf = (id: string) => partsInfo.find((p) => p.id === id)!;
  // Offset so Azarah floor y=4 sits on studio plinth y=0 and altar+ramp sit balanced on stage
  const yOff = 4;
  const zOff = -8;
  const shiftBounds = (b: { readonly x: readonly [number, number]; readonly y: readonly [number, number]; readonly z: readonly [number, number] }) => ({
    x: b.x,
    y: [b.y[0] - yOff, b.y[1] - yOff] as const,
    z: [b.z[0] + zOff, b.z[1] + zOff] as const,
  });

  // 1. Yesod Base (32×32 amos, missing SE corner, twin SW Shitin drains & marble trapdoor)
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('yesod'));
    for (const b of a.yesod.slice(0, -1)) slab(g, lime, shiftBounds(b));
    const sw = shiftBounds(a.yesod[a.yesod.length - 1]!);
    const drain = new THREE.Shape();
    drain
      .moveTo(sw.x[0], -sw.z[0])
      .lineTo(sw.x[1], -sw.z[0])
      .lineTo(sw.x[1], -sw.z[1])
      .lineTo(sw.x[0], -sw.z[1])
      .closePath();
    const dark = makeNoPointLightStd({ color: 0x261f1c, roughness: 0.8 });
    const marble = m.avneiKachal;
    const shitinShifted = a.shitin.map(([sx, sy, sz]): Vec3 => [sx, sy - yOff, sz + zOff]);
    const [plateX, plateZ] = [shitinShifted[0]![0], mid(shitinShifted[0]![2], shitinShifted[1]![2])];
    const plate = new THREE.Shape();
    // Sized inside the exact 5/6-amah (5-tefach) SW Yesod ledge (z ∈ [15⅙, 16]).
    plate.moveTo(-0.30, -0.36).lineTo(0.30, -0.36).lineTo(0.30, 0.36).lineTo(-0.30, 0.36).closePath();
    for (const [sx, sy, sz] of shitinShifted) {
      const hole = new THREE.Path();
      hole.absarc(sx, -sz, 0.14, 0, tau, false);
      drain.holes.push(hole);
      const opening = new THREE.Path();
      opening.absarc(sx - plateX, plateZ - sz, 0.155, 0, tau, false);
      plate.holes.push(opening);
      rod(g, dark, [sx, sy - 0.075, sz], [sx, sy - 0.062, sz], 0.115, 0.115, 24);
      turned(
        g,
        marble,
        [sx, sy, sz],
        [
          [0.168, 0.03],
          [0.165, 0.052],
          [0.155, 0.06],
          [0.142, 0.05],
          [0.118, 0.008],
          [0.104, -0.064],
        ],
        24,
      );
    }
    const cover = new THREE.ExtrudeGeometry(plate, { depth: 0.032, bevelEnabled: false, curveSegments: 12 });
    cover.rotateX(-Math.PI / 2);
    const plateAt: Vec3 = [plateX, shitinShifted[0]![1], plateZ];
    mesh(g, marble, mapped(cover, marble, plateAt), plateAt);
    const tablet: Vec3 = [sw.x[0] - 0.62, sw.y[0], plateZ];
    box(g, marble, [tablet[0], tablet[1] + 0.02, tablet[2]], [1, 0.06, 1], 0.016);
    ring(g, dark, [tablet[0], tablet[1] + 0.07, tablet[2]], 0.15, 0.023);
    box(g, dark, [tablet[0] - 0.15, tablet[1] + 0.065, tablet[2]], [0.07, 0.07, 0.11], 0.014);
    const block = new THREE.ExtrudeGeometry(drain, { depth: sw.y[1] - sw.y[0], bevelEnabled: false });
    block.rotateX(-Math.PI / 2).translate(0, sw.y[0], 0);
    mesh(g, lime, mapped(block, lime, origin));
    dark.dispose();
  }

  // 2. Sovev Middle Tier (30⅓×30⅓ amos) + Crimson Chut HaSikra
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('sovev'));
    slab(g, lime, shiftBounds(a.sovev), 0.029);
    const lineNode = at(g, [0, 0, zOff]);
    frame(
      lineNode,
      m.chutHaSikra,
      a.chutHasikra.y - yOff,
      a.widths[1] + 0.022,
      a.widths[1] + 0.022,
      a.chutHasikra.height,
      0.018,
    );
  }

  // 3. Top Hearth Deck (Ma'arachah, 28⅔×28⅔ amos) & 4 Hollow Karnos + Internal Unhewn Stones Core
  {
    const { root: hearthRoot, amosGroup: g } = addStaticPart(ctx, infoOf('maarachah_karnos'));
    const topB = shiftBounds(a.top);
    const topW = topB.x[1] - topB.x[0];
    const topD = topB.z[1] - topB.z[0];
    const deckThick = 0.45;
    const wallTop = topB.y[1] - deckThick;
    // Open-bottomed perimeter shell (inner half-span 13.533 > poured_core 13.40) + solid top hearth deck slab so poured_core slides cleanly out with 0 crossings.
    frame(at(g, [0, 0, zOff]), lime, mid(topB.y[0], wallTop), topW, topD, wallTop - topB.y[0], 0.80);
    slab(g, lime, { x: topB.x, y: [wallTop, topB.y[1]], z: topB.z }, 0.023);
    // Makom HaMa'arachah (BHB 2:7–8, Middos 3:1): the 24⅔ × 24⅔ fire zone inside the 1-amah walk of the Kohanim and horns.
    // Flush linked whitewashed surface with spatial vertex-color soot darkening (zero unsourced raised kerb; base luminance >= 0.55).
    const { x: [fx0, fx1], z: [fz0, fz1] } = a.makomHamaarachah;
    const sootBaseColor = new THREE.Color(lime.color).multiplyScalar(0.88);
    const soot = ctx.finish({
      color: sootBaseColor,
      map: lime.map ?? null,
      normalMap: lime.normalMap ?? null,
      normalScale: lime.normalScale?.clone(),
      bumpMap: lime.bumpMap ?? null,
      bumpScale: lime.bumpScale,
      roughnessMap: lime.roughnessMap ?? null,
      aoMap: lime.aoMap ?? null,
      roughness: Math.max(0.86, lime.roughness),
      vertexColors: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    soot.name = 'Makom HaMa’arachah soot';
    // Propagated onto every live isolated Studio clone in buildPrimary / buildCompare so materials.syncLinked('altarWhitewash') updates live meshes.
    soot.userData.linkedMaterialSpec = {
      sourceName: 'altarWhitewash',
      preserveColor: true,
      preserveRoughness: true,
      colorMultiply: 0.88,
    };
    const sootGeo = flushSootHearthGeometry(fx1 - fx0, fz1 - fz0, a.maarachos, a.tapuach, mid(fx0, fx1), mid(fz0, fz1));
    mesh(g, soot, sootGeo, [mid(fx0, fx1), a.topY - yOff + 0.002, mid(fz0, fz1) + zOff]);
    const shittah = studioShittah();
    const hornShadow = ctx.finish({ color: 0x28211c, roughness: 0.96 });
    const solidHorns = shittah.altarHornsHollow === 'rashi_solid';
    for (const { position, size } of a.karnos) {
      const horn = at(g, [position[0], position[1] - yOff, position[2] + zOff]);
      if (solidHorns) {
        // Rashi (Zevachim 54b): solid flush whitewashed corner stone block with a narrow central drilled bore hole.
        const boreR = 0.09;
        const blockShape = new THREE.Shape();
        const hw = size[0] * 0.5;
        const hd = size[2] * 0.5;
        blockShape.moveTo(-hw, -hd).lineTo(hw, -hd).lineTo(hw, hd).lineTo(-hw, hd).closePath();
        const boreHole = new THREE.Path();
        boreHole.absarc(0, 0, boreR, 0, tau, false);
        blockShape.holes.push(boreHole);
        const solidGeo = new THREE.ExtrudeGeometry(blockShape, { depth: size[1], bevelEnabled: false, curveSegments: 16 });
        solidGeo.rotateX(-Math.PI / 2);
        mesh(horn, lime, mapped(solidGeo, lime, position));
        rod(horn, hornShadow, [0, 0.38, 0], [0, size[1] - 0.032, 0], boreR - 0.004, boreR - 0.004, 16);
      } else {
        // Rambam (Beis HaBechirah 2:8): open-topped rimmed square stone box with dark shadowed hollow interior.
        frame(horn, lime, size[1] / 2, size[0], size[2], size[1], 0.204);
        box(horn, lime, [0, 0.19, 0], [0.61, 0.38, 0.61]);
        box(horn, hornShadow, [0, 0.39, 0], [0.576, 0.02, 0.576]);
        frame(horn, hornShadow, mid(0.40, size[1] - 0.025), 0.584, 0.584, size[1] - 0.425, 0.018);
      }
    }
    const kodsheiTopMode = shittah.kodsheiKodashimAltarTop ?? 'floor_north_only';
    hearthRoot.userData.kodsheiAltarTop = kodsheiTopMode;
    if (kodsheiTopMode === 'whole_altar_top' || kodsheiTopMode === 'north_half_altar_top') {
      const zoneCrimson = ctx.finish({ color: 0xa61c1c, roughness: 0.52, metalness: 0.08, side: THREE.FrontSide });
      const zoneGold = ctx.finish({ color: 0xdcb24c, roughness: 0.34, metalness: 0.72, side: THREE.FrontSide });
      zoneCrimson.userData.kodsheiAltarTop = kodsheiTopMode;
      zoneGold.userData.kodsheiAltarTop = kodsheiTopMode;
      const zoneHalf = 12.92;
      const zoneSpan = zoneHalf * 2;
      const trimY = a.topY - yOff + 0.025;
      const zoneOverlay = at(g, [0, 0, zOff], kodsheiTopMode === 'whole_altar_top' ? 'Altar top kodshei whole' : 'Altar top kodshei north');
      zoneOverlay.userData.kodsheiAltarTop = kodsheiTopMode;
      if (kodsheiTopMode === 'whole_altar_top') {
        frame(zoneOverlay, zoneCrimson, trimY, zoneSpan, zoneSpan, 0.028, 0.22);
        frame(zoneOverlay, zoneGold, trimY + 0.004, zoneSpan + 0.28, zoneSpan + 0.28, 0.022, 0.045);
        frame(zoneOverlay, zoneGold, trimY + 0.004, zoneSpan - 0.28, zoneSpan - 0.28, 0.022, 0.045);
      } else {
        for (const zLine of [-zoneHalf, 0]) {
          box(zoneOverlay, zoneCrimson, [0, trimY, zLine], [zoneSpan + 0.22, 0.028, 0.22]);
          for (const s of sides) {
            box(zoneOverlay, zoneGold, [0, trimY + 0.004, zLine + s * 0.14], [zoneSpan + 0.32, 0.022, 0.045]);
          }
        }
        for (const s of sides) {
          box(zoneOverlay, zoneCrimson, [s * zoneHalf, trimY, -zoneHalf * 0.5], [0.22, 0.028, zoneHalf]);
          for (const k of sides) {
            box(zoneOverlay, zoneGold, [s * zoneHalf + k * 0.14, trimY + 0.004, -zoneHalf * 0.5], [0.045, 0.022, zoneHalf + 0.28]);
          }
        }
      }
    }
  }
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('poured_core'));
    // Recess each successive band to keep the material key visible from above.
    const base = a.top.y[0] - yOff;
    const bands = [
      ['zefet', 26.8, 0.16, 0.53, 0x342323, 0.32, 0],
      ['sid', 25.4, 0.55, 0.97, 0xe4c894, 0.92, 0],
      ['konia', 24, 0.99, 1.37, 0x627789, 0.38, 0.53],
      ['salt-illustration', 22.6, 1.39, 1.53, 0xf7f9ff, 0.82, 0],
    ] as const;
    for (const [name, width, bottom, top, color, roughness, metalness] of bands) {
      const mat = ctx.finish({
        color,
        roughness,
        metalness,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });
      box(g, mat, [0, base + mid(bottom, top), zOff], [width, top - bottom, width], 0.045).name = name;
    }
    const innerRng = seededRandom(4317);
    const stone = new THREE.Object3D();
    studioInstances(g, new THREE.DodecahedronGeometry(1), ctx.finish({
      color: 0xa38a6c,
      roughness: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }), 25, (i) => {
      const x = (i % 5 - 2) * 4.4;
      const z = (Math.floor(i / 5) - 2) * 4.4;
      // Keep every unhewn stone strictly below the hollow maarachah_karnos ceiling (base + 2.55) so exploded separation has 0 crossings.
      stone.position.set(x + (innerRng() - 0.5) * 0.9, base + 1.66, z + zOff + (innerRng() - 0.5) * 0.9);
      stone.rotation.set(innerRng() * 0.18, innerRng() * Math.PI, innerRng() * 0.18);
      stone.scale.set(1.36 + innerRng() * 0.42, 0.52 + innerRng() * 0.22, 1.22 + innerRng() * 0.38);
      stone.updateMatrix();
      return stone.matrix;
    });
  }

  // 4. Tapuach Ash Mound & 3 Sacred Ma'arachos Fires (ZERO PointLights!)
  {
    const { root, amosGroup: g } = addStaticPart(ctx, infoOf('tapuach'));
    const mound = at(g, [a.tapuach.position[0], a.tapuach.position[1] - yOff, a.tapuach.position[2] + zOff]);
    const heap = makeNoPointLightStd({ name: 'Tapuach ash', roughness: 0.97, vertexColors: true });
    mesh(mound, heap, ashHeapGeometry(a.tapuach.size[0] / 2, a.tapuach.size[1], 340));
    const rng = seededRandom(340);
    const [crumbCol, flakeCol] = [new THREE.Color(0x211b18), new THREE.Color(0x8b837b)];
    for (let i = 0; i < 90; i++) {
      const r = (a.tapuach.size[0] / 2) * (0.25 + 0.80 * Math.sqrt(rng()));
      const angle = i * 2.4 + rng();
      const y = a.tapuach.size[1] * heapProfile(r / (a.tapuach.size[0] * 0.475)) - 0.02;
      const sz = 0.024 + 0.068 * rng() * rng();
      const geo = new THREE.IcosahedronGeometry(sz, 0).scale(1, 0.55 + 0.3 * rng(), 0.6 + 0.4 * rng());
      const c = i % 3 ? crumbCol : flakeCol;
      const count = geo.getAttribute('position').count;
      const colors = new Float32Array(count * 3);
      for (let k = 0; k < count; k++) {
        colors[k * 3] = c.r;
        colors[k * 3 + 1] = c.g;
        colors[k * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      mesh(mound, heap, geo, [r * Math.cos(angle), y + sz * 0.2, r * Math.sin(angle)]).rotation.set(
        rng() * 6,
        rng() * 6,
        0,
      );
    }
    heap.dispose();
    a.maarachos.forEach(({ position, radius }, i) => {
      const fire = createAltarFireSystem(radius * ctx.unitScale, {
        smoke: false,
        logs: true,
        light: false,
        lean: true,
        seed: 81 + i,
      });
      fire.object.position.set(
        position[0] * ctx.unitScale,
        (position[1] - yOff) * ctx.unitScale,
        (position[2] + zOff) * ctx.unitScale,
      );
      root.add(fire.object);
      ctx.effects.push(fire);
    });
  }

  // 5. Kevesh Southern Ramp (32×16 amos) + Ravuvah + Two Auxiliary Side Ramps
  {
    const { amosGroup: g } = addStaticPart(ctx, infoOf('kevesh'));
    const rampRoot = at(g, [0, -yOff, zOff]);
    const { profile, foot, width } = KEVESH;
    const recess = 0.48;
    const cross = new THREE.Shape(profile.map(([pz, py]) => new THREE.Vector2(pz, py)));
    const extrude = (ex: number, depth: number) => {
      const geo = new THREE.ExtrudeGeometry(cross, { depth, bevelEnabled: false });
      geo.rotateY(-Math.PI / 2).translate(ex, 0, 0);
      mesh(rampRoot, lime, mapped(geo, lime, origin));
    };
    extrude(width / 2, width - recess);
    const niche = new THREE.Path();
    // Exactly one amah wide and one amah high (Middos 3:3: «אמה על אמה»), as in the Third House.
    niche.moveTo(23.5, 5.28).lineTo(24.5, 5.28).lineTo(24.5, 6.28).lineTo(23.5, 6.28).closePath();
    cross.holes.push(niche);
    extrude(-width / 2 + recess, recess);
    box(rampRoot, m.avneiShish, [-7.83, 5.29, 24], [0.54, 0.064, 1], 0.018);

    // Middos 3:3; Rambam, Beis HaBechirah 2:13–14: smooth, flush whitewashed incline with no raised side curbs.

    // Two 1-amah auxiliary side ramps (Kevesh HaYesod & Kevesh HaSovev)
    for (const sr of KEVESH.sideRamps) {
      const pa = new THREE.Vector3(...sr.foot);
      const pb = new THREE.Vector3(...sr.head);
      const delta = pb.clone().sub(pa);
      const run = -delta.z;
      const baseRel = foot[1] - pa.y;
      const branch = at(rampRoot, sr.foot);
      const incline = new THREE.Shape();
      incline.moveTo(0, 0).lineTo(run, delta.y).lineTo(run, baseRel).lineTo(0, baseRel).closePath();
      const geo = new THREE.ExtrudeGeometry(incline, { depth: sr.width, bevelEnabled: false });
      geo.rotateY(Math.PI / 2).translate(-sr.width / 2, 0, 0);
      const pos = geo.getAttribute('position');
      for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) - (delta.x * pos.getZ(i)) / run);
      geo.computeVertexNormals();
      mesh(branch, lime, mapped(geo, lime, origin));
    }
  }

  return {
    pos: new THREE.Vector3(3.65, 2.68, 4.28),
    target: new THREE.Vector3(0, 0.44, 0.32),
    radius: 2.95,
  };
}


// Static pieces are built in amos. Bake their local transforms once per selectable
// part so the entire relief, including chains and embroidery, shares draw calls.
/** Drop the triangles without a surface (at the poles of turned bodies), and give any corner without a normal that of its faces. */
function cleanSolid(g: THREE.BufferGeometry): void {
  const [position, normal, index] = [g.getAttribute('position'), g.getAttribute('normal'), g.index];
  if (!index || !normal) return;
  const dull = new Set<number>();
  for (let i = 0; i < normal.count; i++) if (normal.getX(i) ** 2 + normal.getY(i) ** 2 + normal.getZ(i) ** 2 < 0.25) dull.add(i);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)] as const;
    a.fromBufferAttribute(position, corners[0]);
    b.fromBufferAttribute(position, corners[1]).sub(a);
    c.fromBufferAttribute(position, corners[2]).sub(a);
    if (b.cross(c).length() < 1e-10) continue;
    kept.push(...corners);
    if (!dull.size) continue;
    for (const k of corners) if (dull.has(k)) normal.setXYZ(k, normal.getX(k) + b.x, normal.getY(k) + b.y, normal.getZ(k) + b.z);
  }
  for (const k of dull) {
    a.fromBufferAttribute(normal, k);
    if (a.lengthSq() < 1e-20) a.set(0, 1, 0);
    a.normalize();
    normal.setXYZ(k, a.x, a.y, a.z);
  }
  if (kept.length < index.count) g.setIndex(kept);
}

function batchStudioGroup(group: THREE.Group): void {
  // Meshes flagged `noXray` (water, solid cores) stay in their own batch so X-Ray still leaves them opaque.
  const batches = new Map<THREE.Material, { pieces: THREE.BufferGeometry[]; noXray: boolean }[]>();
  const instances: THREE.InstancedMesh[] = [];
  const visit = (node: THREE.Object3D, parent: THREE.Matrix4): void => {
    node.updateMatrix();
    const matrix = parent.clone().multiply(node.matrix);
    if (node instanceof THREE.InstancedMesh) {
      instances.push(node);
    } else if (node instanceof THREE.Mesh) {
      const geometry: THREE.BufferGeometry = node.geometry;
      geometry.applyMatrix4(matrix);
      if (!geometry.index) {
        geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
      }
      const noXray = Boolean(node.userData.noXray);
      const lists = batches.get(node.material) ?? [];
      let batch = lists.find((entry) => entry.noXray === noXray);
      if (!batch) lists.push((batch = { pieces: [], noXray }));
      batch.pieces.push(geometry);
      batches.set(node.material, lists);
    } else {
      for (const child of node.children) visit(child, matrix);
    }
  };
  for (const child of group.children) visit(child, new THREE.Matrix4());
  group.clear();
  for (const instance of instances) group.add(instance);
  for (const [material, lists] of batches) {
    for (const { pieces, noXray } of lists) {
      // One material may collect pieces with different attribute sets (some with vertex colours, some without).
      // A neutral fill keeps every piece looking as it did on its own, then only true mismatches split a batch.
      const fill: Record<string, number> = { color: 1, uv: 0 };
      for (const name of Object.keys(fill)) {
        const donor = pieces.find((piece) => piece.getAttribute(name));
        if (!donor) continue;
        const { itemSize } = donor.getAttribute(name);
        for (const piece of pieces) {
          if (piece.getAttribute(name)) continue;
          const count = piece.getAttribute('position').count;
          piece.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * itemSize).fill(fill[name]!), itemSize));
        }
      }
      const compatible = new Map<string, THREE.BufferGeometry[]>();
      for (const piece of pieces) {
        const key = Object.keys(piece.attributes)
          .sort()
          .map((name) => `${name}:${piece.getAttribute(name).itemSize}:${piece.getAttribute(name).array.constructor.name}`)
          .join('|');
        const list = compatible.get(key) ?? [];
        list.push(piece);
        compatible.set(key, list);
      }
      for (const list of compatible.values()) {
        let geometry = list[0]!;
        if (list.length > 1) {
          geometry = mergeGeometries(list) ?? geometry;
          for (const piece of list) if (piece !== geometry) piece.dispose();
        }
        cleanSolid(geometry);
        const batch = mesh(group, material, geometry);
        if (noXray) batch.userData.noXray = true;
      }
    }
  }
}

/** The parts of a vessel, each with its own group. `readings` holds the texts and offsets of the parts that a chosen reading changes. */
function studioParts(ctx: VesselBuildContext, id: BaseKliId, readings: Readonly<Record<string, Partial<Omit<KliPartInfo, 'id'>> | null>> = {}) {
  const groups = new Map(PARTS_BY_KLI[id].map((part) => {
    const assembly = ctx.addPart({ ...part, ...readings[part.id] });
    assembly.amosGroup.userData.batchStatic = true;
    return [part.id, assembly] as const;
  }));
  return (name: string) => groups.get(name)!.amosGroup;
}

/** An oval between an ellipse (`n` = 2) and a rectangle, `w` by `d`, as `count` points at an even pitch. It widens by `flare` towards -Z. */
function squaredOval(w: number, d: number, n: number, count: number, flare = 0): Vec3[] {
  const bow = (v: number): number => Math.sign(v) * Math.abs(v) ** (2 / n);
  const line = new THREE.CatmullRomCurve3(Array.from({ length: 96 }, (_, i) => {
    const [x, z] = [bow(Math.sin((tau * i) / 96)), bow(Math.cos((tau * i) / 96))];
    return point((x * w * (1 - flare * z)) / 2, 0, (z * d) / 2);
  }), true);
  line.arcLengthDivisions = 768;
  return line.getSpacedPoints(count).slice(0, count).map((p) => p.toArray());
}

/**
 * A body about the outline `shape` on the ground, as a lathe makes one about a circle. In `section`, `across` counts outward from the
 * outline, and a point that stands twice makes a sharp edge. With `lids` a flat face closes the first ring and the last. `press` gives
 * each point its place after the punches, from its place on the outline (0 to 1), its row in the section and the way it faces.
 */
function outlined(
  parent: THREE.Group, mat: THREE.Material, p: Vec3, shape: readonly Vec3[], section: Section, lids = true,
  press?: (f: number, row: number, faces: readonly [x: number, z: number]) => readonly [across: number, y: number],
): THREE.Mesh {
  const [tu, tv] = tileAmos(mat);
  const [n, rows] = [shape.length, section.length];
  const [position, uv, light, index]: number[][] = [[], [], [], []];
  let along = 0;
  for (let i = 0; i <= n; i++) {
    const [x, , z] = shape[i % n]!;
    const [before, after] = [shape[(i + n - 1) % n]!, shape[(i + 1) % n]!];
    const span = Math.hypot(after[0] - before[0], after[2] - before[2]);
    const faces = [(before[2] - after[2]) / span, (after[0] - before[0]) / span] as const;
    if (i) along += Math.hypot(x - shape[i - 1]![0], z - shape[i - 1]![2]);
    let run = 0;
    section.forEach(([out, y, lit = 1], j) => {
      const [across, up] = press?.(i / n, j, faces) ?? [out, y];
      if (j) run += Math.hypot(out - section[j - 1]![0], y - section[j - 1]![1]);
      position!.push(x + faces[0] * across, up, z + faces[1] * across);
      uv!.push(along / tu, run / tv);
      light!.push(lit);
      const a = i * rows + j;
      if (i === n || j === rows - 1 || (out === section[j + 1]![0] && y === section[j + 1]![1])) return;
      index!.push(a, a + rows, a + 1, a + rows + 1, a + 1, a + rows);
    });
  }
  for (const row of lids ? [0, rows - 1] : []) {
    const first = light!.length;
    const ring = Array.from({ length: n }, (_, i) => position!.slice((i * rows + row) * 3, (i * rows + row) * 3 + 3));
    const middle = [0, 1, 2].map((k) => ring.reduce((sum, corner) => sum + corner[k]!, 0) / n);
    for (const [x, y, z] of [middle, ...ring]) {
      position!.push(x!, y!, z!);
      uv!.push(x! / tu, z! / tv);
      light!.push(section[row]![2] ?? 1);
    }
    for (let i = 0; i < n; i++) index!.push(first, ...(row ? [first + 1 + i, first + 1 + ((i + 1) % n)] : [first + 1 + ((i + 1) % n), first + 1 + i]));
  }
  const g = solidBody(position!, null, uv!, light!, index!);
  // The first and the last column meet at a seam, and share their normals.
  const normal = g.getAttribute('normal');
  const [a, b] = [point(0, 0, 0), point(0, 0, 0)];
  for (let j = 0; j < rows; j++) {
    a.fromBufferAttribute(normal, j).add(b.fromBufferAttribute(normal, n * rows + j)).normalize();
    for (const i of [j, n * rows + j]) normal.setXYZ(i, a.x, a.y, a.z);
  }
  return mesh(parent, mat, g, p);
}

/** The hollows of a chased body are brown, as in gold. In silver they are grey. */
function inSilver(body: THREE.Mesh): THREE.Mesh {
  const tones = body.geometry.getAttribute('color');
  for (let i = 0; i < tones.count; i++) tones.setXYZ(i, tones.getX(i), tones.getX(i), tones.getX(i));
  return body;
}

/** The marks of the hammer in beaten silver ("mikshah", Bamidbar 10:2): shallow dishes with a soft ridge between them, as a repeating bump map. */
function hammerMarks(ctx: VesselBuildContext): THREE.DataTexture {
  const [size, cells] = [128, 8];
  const rand = seededRandom(102);
  const blows = Array.from({ length: cells * cells * 2 }, () => 0.7 * (rand() - 0.5) + 0.5);
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let i = 0; i < size * size; i++) {
    const [x, y] = [((i % size) + 0.5) * (cells / size), (Math.floor(i / size) + 0.5) * (cells / size)];
    let near = 1;
    for (let k = 0; k < 9; k++) {
      const [cx, cy] = [Math.floor(x) + (k % 3) - 1, Math.floor(y) + Math.floor(k / 3) - 1];
      const blow = (((cy + cells) % cells) * cells + ((cx + cells) % cells)) * 2;
      near = Math.min(near, (cx + blows[blow]! - x) ** 2 + (cy + blows[blow + 1]! - y) ** 2);
    }
    data.fill(Math.round(255 * near), i * 4, i * 4 + 3);
  }
  const marks = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  marks.name = 'Hammer marks';
  marks.wrapS = marks.wrapT = THREE.RepeatWrapping;
  marks.magFilter = THREE.LinearFilter;
  marks.minFilter = THREE.LinearMipmapLinearFilter;
  marks.generateMipmaps = true;
  marks.anisotropy = 4;
  marks.repeat.set(4, 4);
  marks.needsUpdate = true;
  return ctx.ownTexture(marks) as THREE.DataTexture;
}

function studioInstances(
  group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material,
  count: number, place: (i: number) => THREE.Matrix4,
): THREE.InstancedMesh {
  const result = new THREE.InstancedMesh(geometry, material, count);
  for (let i = 0; i < count; i++) result.setMatrixAt(i, place(i));
  group.add(result);
  return result;
}

function buildYamShelShlomo(ctx: VesselBuildContext): KliCameraPreset {
  const part = studioParts(ctx, 'yam_shel_shlomo');
  const bronze = ctx.materials.corinthianBronze;
  const relief = ctx.finish({ color: 0xe8a760, roughness: 0.36, metalness: 0.82 });
  const patina = ctx.finish({ color: 0x493227, roughness: 0.54, metalness: 0.62 });
  // One ox faces +Z. Three abreast on each side, with their rumps toward the center.
  const ox = new THREE.Group();
  oval(ox, bronze, [0, 1.84, 0], [0.76, 0.89, 1.57], 24);
  oval(ox, bronze, [0, 1.82, 1], [0.74, 0.94, 0.78], 20);
  oval(ox, bronze, [0, 1.81, -1], [0.71, 0.86, 0.74], 20);
  oval(ox, bronze, [0, 2.07, 1.54], [0.58, 0.68, 0.85], 20);
  oval(ox, bronze, [0, 2.05, 2.1], [0.54, 0.67, 0.54], 22).rotation.x = -0.35;
  oval(ox, bronze, [0, 1.74, 2.44], [0.42, 0.41, 0.44], 18);
  oval(ox, relief, [0, 1.64, 2.72], [0.42, 0.23, 0.21], 18);
  oval(ox, bronze, [0, 1.45, 2.61], [0.33, 0.11, 0.22]);
  for (const s of sides) {
    oval(ox, patina, [s * 0.19, 1.68, 2.9], [0.066, 0.046, 0.04]);
    oval(ox, patina, [s * 0.385, 2.18, 2.44], [0.088, 0.073, 0.08]);
    oval(ox, bronze, [s * 0.43, 2.31, 2.39], [0.16, 0.063, 0.11]).rotation.z = s * 0.34;
    oval(ox, bronze, [s * 0.62, 2.27, 1.99], [0.33, 0.135, 0.12]).rotation.z = s * 0.29;
    tube(ox, relief, [[s * 0.29, 2.47, 2.05], [s * 0.59, 2.59, 2.1], [s * 0.74, 2.75, 2.18]], 0.096);
    rod(ox, relief, [s * 0.74, 2.71, 2.16], [s * 0.8, 3.03, 2.35], 0.099, 0.006);
    for (const end of sides) {
      const x = s * 0.46, z = end * 1.06;
      oval(ox, bronze, [x, 1.48, z], [0.28, 0.69, 0.45], 16);
      rod(ox, bronze, [x, 1.4, z], [x, 0.76, z - 0.15], 0.26, 0.17);
      oval(ox, bronze, [x, 0.76, z - 0.15], [0.17, 0.19, 0.19]);
      rod(ox, bronze, [x, 0.76, z - 0.15], [x, 0.16, z], 0.15, 0.116);
      for (const toe of sides) oval(ox, patina, [x + toe * 0.09, 0.12, z + 0.076], [0.094, 0.13, 0.23]);
    }
  }
  tube(ox, bronze, [[0, 2.19, -1.56], [0.15, 1.67, -1.78], [0.34, 0.76, -1.69]], 0.059);
  oval(ox, bronze, [0.34, 0.68, -1.69], [0.11, 0.22, 0.09]);
  batchStudioGroup(ox);
  for (const piece of ox.children) {
    if (!(piece instanceof THREE.Mesh)) continue;
    studioInstances(part('oxen'), piece.geometry, piece.material, 12, (i) =>
      new THREE.Matrix4().makeRotationY(Math.floor(i / 3) * tau / 4)
        .multiply(new THREE.Matrix4().makeTranslation((i % 3 - 1) * 2.12, 0, 3.96)));
  }
  ox.clear();

  const basin = part('yam_basin');
  const floor = 2.72;
  const r = 4.69;
  const isFullCylinder = (studioShittah().yamShelShlomoShape ?? 'square_cylinder') === 'full_cylinder';
  // Eruvin 14b: square 3-amah lower base + round 2-amah upper rim (square_cylinder) vs. full 5-amah circular flared cylindrical bowl (full_cylinder).
  const wall = turned(basin, bronze, [0, floor, 0], isFullCylinder
    ? [
        [0, 0], [4.56, 0], [4.59, 0.11], [4.62, 1.5], [4.66, 2.94], [4.67, 3], [r, 4.38],
        [r - hand, 4.38], [4.67 - hand, 3], [4.66 - hand, 2.94], [4.62 - hand, 1.5],
        [4.59 - hand, hand], [0, hand],
      ]
    : [
        [0, 0], [4.56, 0], [r, 0.11], [r, 2.94], [r, 3], [r, 3.03], [r, 4.38],
        [r - hand, 4.38], [r - hand, 3.03], [r - hand, 3 - hand], [r - hand, 2.76],
        [r - hand, hand], [0, hand],
      ], 192).geometry;
  if (!isFullCylinder) {
    const vertices = wall.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const row = i % 13;
      if (row === 0 || row === 12 || (row >= 5 && row <= 8)) continue;
      const x = vertices.getX(i), z = vertices.getZ(i);
      const factor = Math.hypot(x, z) / Math.max(Math.abs(x), Math.abs(z));
      vertices.setXYZ(i, x * factor, vertices.getY(i), z * factor);
    }
    wall.computeVertexNormals();
    for (const y of [0.19, 2.77]) {
      frame(basin, relief, floor + y, 2 * r + 0.045, 2 * r + 0.045, 0.1, 0.086);
    }
  } else {
    for (const [y, ry] of [[0.19, 4.60], [1.48, 4.63], [2.77, 4.66]] as const) {
      ring(basin, relief, [0, floor + y, 0], ry, 0.052, 'y', 8, 128);
    }
  }
  for (const y of [3.11, 3.56, 3.79, 4.04, 4.32]) ring(basin, relief, [0, floor + y, 0], r, 0.045, 'y', 8, 128);
  studioInstances(basin, new THREE.SphereGeometry(1, 7, 5).scale(0.047, 0.088, 0.078), relief, 600, (i) => {
    const angle = (i % 300 + (i >= 300 ? 0.5 : 0)) * tau / 300;
    return new THREE.Matrix4().makeRotationY(angle)
      .setPosition(r * Math.sin(angle), floor + (i >= 300 ? 3.92 : 3.68), r * Math.cos(angle));
  });

  const lip = turned(part('lily'), relief, [0, floor, 0], [
    [r, 4.38], [4.71, 4.53], [4.81, 4.72], [5, 4.97], [4.99, 5],
    [4.88, 4.97], [4.67, 4.78], [4.56, 4.58], [r - hand, 4.38], [r, 4.38],
  ], 288).geometry;
  const edge = lip.attributes.position;
  for (let i = 0; i < edge.count; i++) {
    const x = edge.getX(i), y = edge.getY(i), z = edge.getZ(i);
    const scallop = (y - 4.38) * (1 - Math.cos(24 * Math.atan2(x, z)));
    edge.setXYZ(i, x * (1 - 0.018 * scallop), y - 0.16 * scallop, z * (1 - 0.018 * scallop));
  }
  lip.computeVertexNormals();
  const water = createPropheticWaterMaterial({ mapping: 'world', scale: [4, 4], clarity: 0.96, deepColor: '#007291', shallowColor: '#24bad4', ripple: 0.43, flow: [0.045, 0.06] });
  water.defines = { ...water.defines, TB_NO_POINT_LIGHTS: '' };
  ctx.animatedMats.push(water);
  const waterPart = part('yam_water');
  mesh(waterPart, water, new THREE.CircleGeometry(r - hand, 128).rotateX(-Math.PI / 2), [0, floor + 4.47, 0]);
  // Translucent inner water volume matching the basin contour so Z-slicing reveals depth below the surface sheet.
  const rWater = r - hand - 0.03;
  const waterVolGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, hand + 0.02),
    new THREE.Vector2(isFullCylinder ? 4.59 - hand - 0.03 : rWater, hand + 0.02),
    new THREE.Vector2(isFullCylinder ? 4.65 - hand - 0.03 : rWater, 2.76),
    new THREE.Vector2(isFullCylinder ? 4.66 - hand - 0.03 : rWater, 3 - hand),
    new THREE.Vector2(isFullCylinder ? 4.67 - hand - 0.03 : rWater, 3.03),
    new THREE.Vector2(rWater, 4.455),
  ], 128);
  if (!isFullCylinder) {
    const wvPos = waterVolGeo.attributes.position;
    for (let i = 0; i < wvPos.count; i++) {
      const row = i % 6;
      if (row === 0 || row >= 4) continue;
      const x = wvPos.getX(i), z = wvPos.getZ(i);
      const factor = Math.hypot(x, z) / Math.max(Math.abs(x), Math.abs(z));
      wvPos.setXYZ(i, x * factor, wvPos.getY(i), z * factor);
    }
    waterVolGeo.computeVertexNormals();
  }
  const waterBody = ctx.finish({
    color: 0x0b6d88,
    emissive: 0x043444,
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.04,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  mesh(waterPart, waterBody, waterVolGeo, [0, floor, 0]);
  return { pos: new THREE.Vector3(2.62, 2.64, 4.65), target: new THREE.Vector3(0, 0.75, 0), radius: 1.65 };
}


function buildBigdeiKehunah(ctx: VesselBuildContext): KliCameraPreset {
  const { pureGold: gold, corinthianBronze: bronze, tashbetzLinen: baseLinen, meilTecheiles: baseBlue } = ctx.materials;
  const goldwork = chasedGold(ctx.materials);
  const shittah = studioShittah();
  const { stones, card, glow } = choshenReading(shittah);
  const part = studioParts(ctx, 'bigdei_kehunah', { choshen: card });
  // The Ephod and the Choshen are woven of the dyed wools, and the Avnet is embroidered with them, so they follow the hue of each dye.
  const [brocade, sash] = (['ephodFabric', 'avnetFabric'] as const).map((name) =>
    dyedCloth(ctx, ctx.materials[name], shittah.techeilesHue, shittah.argamanHue)) as [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
  const argamanHex = ARGAMAN_WOOL[shittah.argamanHue];
  const lavanGrade = shittah.bigdeiLavanGrade ?? 'chachamim_18_maneh';
  const isPelusin = lavanGrade === 'r_meir_pelusin_12';
  const linen = ctx.finish({
    name: isPelusin ? 'studio-linen-pelusin-12' : 'studio-linen-royal-18',
    color: isPelusin ? 0xf2efe6 : 0xfcfbf7,
    map: baseLinen.map,
    normalMap: baseLinen.normalMap,
    roughness: isPelusin ? 0.78 : 0.58,
    metalness: 0,
    side: THREE.FrontSide,
  });
  linen.userData.bigdeiLavanGrade = lavanGrade;
  const techeilesHex = shittah.techeilesHue === 'radzyn_indigo' ? RADZYN_INDIGO : 0x234ca4;
  const blue = ctx.finish({
    color: techeilesHex,
    map: baseBlue.map,
    normalMap: baseBlue.normalMap,
    roughness: 0.84,
    metalness: 0,
  });
  blue.name = 'studio-meil-techeiles';
  blue.userData.isTecheiles = true;
  const dark = ctx.finish({ color: 0x372020, metalness: 0.23, roughness: 0.55 });
  const stand = ctx.display;
  turned(stand, bronze, origin, [[0, 0], [0.56, 0], [0.56, 0.04], [0.51, 0.07], [0.4, 0.1], [0.11, 0.16], [0, 0.16]]);
  ring(stand, gold, [0, 0.07, 0], 0.51, 0.012);
  rod(stand, dark, [0, 0.1, 0], [0, 3.48, 0], 0.07, 0.058);
  turned(stand, dark, origin, [[0, 2.77], [0.17, 2.78], [0.168, 3.12], [0.132, 3.2],
    [0.142, 3.25], [0.142, 3.59], [0, 3.59]]).scale.z = 1.13;
  ring(stand, bronze, [0, 3.18, 0], 0.14, 0.013).scale.y = 1.13;

  const tunic = part('linen');
  const robe = part('meil');
  const ephod = part('ephod');
  // Elliptical sections, gathered at the waist with pleats falling to the hem.
  const cloth = (group: THREE.Group, mat: THREE.Material, profile: [number, number][], depth: number,
                 pleats = 0, start = 0, arc = tau) => {
    const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 128, start, arc);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const angle = Math.atan2(x, z);
      const fold = 1 + pleats * (0.36 + 0.64 * clamp01((2.13 - y) / 1.4)) *
        (Math.cos(18 * angle + y * 0.53) + 0.37 * Math.sin(11 * angle - y));
      pos.setXYZ(i, x * fold, y, z * depth * fold);
      uv.setXY(i, uv.getX(i) * 9, y * 3);
    }
    geo.computeVertexNormals();
    return mesh(group, mat, geo);
  };
  cloth(part('breeches'), linen, [[0.335, 1.78], [0.348, 1.78], [0.348, 2.12], [0.355, 2.16], [0.325, 2.16]], 0.61);
  for (const s of sides) {
    const leg = at(part('breeches'), [s * 0.177, 0, 0]);
    cloth(leg, linen, [[0.14, 1.32], [0.156, 1.32], [0.17, 1.82], [0.15, 1.84]], 1.16, 0.032);
    const sleeve = at(tunic, [s * 0.463, 2.875, 0]);
    sleeve.rotation.z = s * 0.261;
    cloth(sleeve, linen, [[0.112, -1.21], [0.138, -1.21], [0.135, -1.15], [0.152, -0.55],
      [0.165, -0.15], [0.15, 0.025], [0.07, 0.079], [0, 0.09]], 1.12, 0.038);
    ring(sleeve, linen, [0, -1.17, 0], 0.139, 0.012).scale.y = 1.12;
  }
  cloth(tunic, linen, [[0.445, 0.22], [0.49, 0.22], [0.49, 0.26], [0.46, 0.6], [0.402, 1.41],
    [0.375, 1.94], [0.362, 2.16], [0.415, 2.61], [0.487, 2.86], [0.41, 2.948], [0.18, 3.015], [0.169, 2.99]], 0.658, 0.044);
  cloth(tunic, sash, [[0.375, 2], [0.399, 2.01], [0.4, 2.05], [0.397, 2.199], [0.396, 2.21], [0.37, 2.21]], 0.69);
  box(tunic, sash, [-0.116, 1.78, 0.273], [0.145, 0.55, 0.023], 0.011).rotation.z = -0.11;
  box(tunic, sash, [0.02, 1.85, 0.284], [0.135, 0.44, 0.024], 0.011).rotation.z = 0.16;
  cloth(robe, blue, [[0.524, 0.72], [0.563, 0.72], [0.57, 0.755], [0.562, 0.825],
    [0.54, 1.08], [0.49, 1.69], [0.441, 2.13], [0.477, 2.57], [0.53, 2.9],
    [0.464, 2.987], [0.21, 3.044], [0.184, 3.025]], 0.705, 0.047);
  ring(robe, blue, [0, 3.043, 0], 0.196, 0.021).scale.y = 0.86;
  // Alternating hollow bells with clappers and pomegranates woven of three colours of wool.
  const wool = ctx.finish({ vertexColors: true, roughness: 0.88, metalness: 0 });
  const rimon = wovenPomegranate([techeilesHex, argamanHex, 0xc12340].map((hex) => new THREE.Color(hex)));
  // The wall of the bell runs from the crown inside down to the lip, and up again outside. The clapper and the loop belong to it.
  const paamon = joined((bench) => {
    lathed(bench, gold, origin, 'y', [
      [0, -0.022, 0.1], [0.024, -0.052, 0.15], [0.031, -0.083, 0.4], [0.0365, -0.085], [0.0365, -0.079], [0.03, -0.066, 0.7], [0.0285, -0.048], [0.0265, -0.03], [0.016, -0.0135], [0.005, -0.006, 0.7],
    ], 9);
    mesh(bench, gold, new THREE.SphereGeometry(0.0125, 6, 3), [0, -0.086, 0]);
    ring(bench, gold, origin, 0.0095, 0.0035, 'z', 3, 8);
  });
  // 72 bells and 72 pomegranates (Rambam, Klei HaMikdash 9:4) or 36 of each (Rashi). Zevachim 88b.
  const pairs = shittah.meilBells === 'rashi_36' ? 36 : 72;
  const bellsInside = shittah.meilBellsPlacement === 'inside_pomegranates';
  const [hemX, hemZ] = [0.548, 0.385];
  // They hang at an even pitch, and are as large as they can be without touching.
  const pitch = 2.968 / (bellsInside ? pairs : pairs * 2);
  const width = Math.min(0.62, (0.94 * pitch) / 0.074);
  const height = Math.min(0.62, width * 1.55);
  for (const [index, [piece, mat]] of ([[paamon, gold], [rimon, wool]] as const).entries()) {
    // Under Ramban ('inside_pomegranates'), nest each bell inside its pomegranate with the golden clapper glinting beneath.
    const nested = index === 0 && bellsInside;
    const places = hemPlaces(pairs, hemX, hemZ, bellsInside ? 0.5 : index / 2);
    studioInstances(robe, piece, mat, pairs, (i) => {
      const [x, z, a] = places[i]!;
      const across = nested ? width * 0.72 : width;
      return new THREE.Matrix4().makeRotationY(a).scale(new THREE.Vector3(across, height, across)).setPosition(x, nested ? 0.726 - 0.032 * height : 0.726, z);
    });
  }

  // Ephod silhouette: Rambam full shoulder-to-heels rectangular back vest (Klei HaMikdash 9:9) vs. Rashi waist-down curved riding apron (Shemos 28:6).
  if (shittah.ephodSilhouette === 'rambam_back_vest') {
    cloth(ephod, brocade, [[0.625, 0.28], [0.648, 0.28], [0.618, 0.85], [0.575, 1.45], [0.515, 2.11],
      [0.506, 2.24], [0.528, 2.72], [0.532, 2.96], [0.498, 2.96], [0.484, 2.24], [0.595, 0.85], [0.625, 0.28]], 0.765, 0.018, 1.48, tau - 2.96);
    for (const y of [0.295, 2.95]) {
      const rx = y < 1 ? 0.648 : 0.532;
      const pts: Vec3[] = [];
      for (let i = 0; i <= 16; i++) {
        const a = 1.48 + (i / 16) * (tau - 2.96);
        pts.push([rx * Math.sin(a), y, rx * 0.765 * Math.cos(a)]);
      }
      tube(ephod, gold, pts, 0.011, 20);
    }
  } else {
    cloth(ephod, brocade, [[0.597, 0.9], [0.616, 0.9], [0.58, 1.3], [0.495, 2.11],
      [0.49, 2.24], [0.465, 2.24], [0.47, 2.11], [0.555, 1.3], [0.597, 0.9]], 0.76, 0.023, 1.18, tau - 2.36);
  }
  cloth(ephod, brocade, [[0.456, 2.08], [0.49, 2.08], [0.489, 2.244], [0.455, 2.244]], 0.76);
  for (const y of [2.083, 2.24]) ring(ephod, gold, [0, y, 0], 0.491, 0.009).scale.y = 0.76;
  const face = part('choshen');
  const shohamHex = 0x0d2226;
  const engraved = engravedStones(ctx, [
    ...stones,
    { color: shohamHex, names: NAMES_ON_SHOHAM.right }, { color: shohamHex, names: NAMES_ON_SHOHAM.left },
  ], glow);
  const finish = {
    name: 'Engraved stones', vertexColors: true, metalness: 0.16, flatShading: true,
    ...(engraved ? { map: engraved.map, bumpMap: engraved.relief, roughnessMap: engraved.relief, roughness: 1 } : { roughness: 0.16 }),
  };
  const shoham = ctx.finish({ ...finish, bumpScale: 1.4 });
  const gems = ctx.finish({
    // Invert the cut for the raised reading. Only the letters emit light in the luminous reading.
    ...finish, bumpScale: glow ? 0.28 : -0.48,
    ...(engraved?.letters ? { emissiveMap: engraved.letters, emissive: 0xffffff, emissiveIntensity: 0.95 } : {}),
  });
  const inner = part('urim');
  const isPouchPeek = (shittah.choshenPouchCutaway ?? 'closed_breastplate') === 'urim_parchment_peek';
  const pouchTilt = isPouchPeek ? 0.24 : 0;
  // Hinge the front leaf of the double-square Choshen along its bottom fold (y = 2.30, z = 0.436) when parted open.
  const choshenFront = at(face, [0, 2.30, 0.436]);
  choshenFront.rotation.x = pouchTilt;
  const upperRingDy = 2.77 - 2.30;
  const upperRingY = 2.30 + upperRingDy * Math.cos(pouchTilt);
  const upperRingZ = 0.436 + upperRingDy * Math.sin(pouchTilt) + 0.002 * Math.cos(pouchTilt);
  for (const s of sides) {
    const x = s * 0.348;
    const strap = at(ephod, [x, 2.91, 0]);
    const ribbon = turned(strap, brocade, origin, [[0.226, -0.09], [0.251, -0.09], [0.251, 0.09], [0.226, 0.09], [0.226, -0.09]]);
    ribbon.rotation.z = Math.PI / 2;
    ribbon.scale.x = 0.61;
    for (const z of [-0.235, 0.235]) box(strap, brocade, [0, -0.33, z], [0.18, 0.701, 0.039], 0.018);
    // The square Shoham in its house of gold (Rambam, Klei HaMikdash 9:9), as on the figure of the Kohen Gadol.
    const shoulder = at(ephod, [x, 3.05, 0.09]);
    shoulder.rotation.x = 0.24;
    goldSetting(shoulder, goldwork, 0.158, 0.158, 1.25, 0.0176);
    // The right shoulder of the wearer, who faces +Z, is at -X. The names stand upright for whoever faces him.
    mesh(shoulder, shoham, cutStone(0.075, 0.075, 0.04, new THREE.Color(shohamHex), engraved?.faces[s < 0 ? 12 : 13] ?? null).rotateX(-Math.PI / 2), [0, 0.014, 0]);
    // The upper rings are on the border at the shoulder. The lower ones are on the inner edge that faces the Ephod,
    // behind the Choshen (Shemos 28:26 «עַל שְׂפָתוֹ אֲשֶׁר אֶל עֵבֶר הָאֵפוֹד בָּיְתָה»).
    ring(choshenFront, goldwork, [s * 0.257, upperRingDy, 0.002], 0.029, 0.007, 'z', 8, 28);
    ring(face, goldwork, [s * 0.257, 2.33, 0.42], 0.029, 0.007, 'z', 8, 28);
    // The Sharsheros: cords of gold wire, plaited and not made of links (Rashi, Shemos 28:14), from the upper rings to the settings.
    const cord = curvePoints([
      [s * 0.257, upperRingY + 0.026, upperRingZ], [s * 0.283, mid(upperRingY + 0.026, 2.95), mid(upperRingZ, 0.335)], [s * 0.316, 2.95, 0.308], [s * 0.341, 3.002, 0.24], [s * 0.348, 3.028, 0.192],
    ], 44);
    plait(face, [goldwork, goldwork, goldwork], cord, 0.0082, 0.0088, 8, 5);
    for (const end of [cord[0]!, cord[44]!]) lathed(face, goldwork, end.toArray(), 'y', [[0, -0.017, 0.5], [0.014, -0.014], [0.019, -0.004], [0.019, 0.004], [0.014, 0.014], [0, 0.017, 0.5]], 14);
    const lace = curvePoints([[s * 0.257, 2.33, 0.42], [s * 0.322, 2.26, 0.34], [s * 0.342, 2.195, 0.253]], 14);
    plait(face, [blue, blue], lace, 0.007, 0.0085, 3, 5);
  }
  // A moulded gold border with mitred corners, and a line of grains inside it.
  const border = at(choshenFront, [0, 0.25, 0.012]);
  border.rotation.x = Math.PI / 2;
  moulding(border, goldwork, origin, 0.488, 0.488, [[0.005, 0, 0.5], [0.006, 0.008], [0.002, 0.014], [-0.004, 0.011, 0.5], [-0.009, 0.015], [-0.014, 0.011], [-0.016, 0, 0.4]]);
  beadRow(border, goldwork, 0.0055, 0.444, 0.444, 0.0038, 0.0148);
  box(inner, brocade, [0, 2.55, 0.366], [0.5, 0.5, 0.028], 0.013);
  const parchment = ctx.finish({
    color: 0xffecb2,
    emissive: 0xffb34c,
    emissiveIntensity: isPouchPeek ? 0.55 : 1.5,
    roughness: 0.87,
  });
  const scrollLiftY = isPouchPeek ? 0.095 : 0;
  const scrollLiftZ = isPouchPeek ? 0.022 : 0;
  box(inner, parchment, [0, 2.55 + scrollLiftY, 0.397 + scrollLiftZ], [0.374, 0.332, 0.015], 0.007);
  for (const s of sides) {
    rod(inner, parchment, [-0.19, 2.55 + scrollLiftY + s * 0.16, 0.398 + scrollLiftZ], [0.19, 2.55 + scrollLiftY + s * 0.16, 0.398 + scrollLiftZ], 0.015);
    if (isPouchPeek) {
      // Gold-bordered scroll trim & rolled end-caps peeking cleanly above the parted pouch (zero Divine-Name glyphs).
      box(inner, gold, [0, 2.55 + scrollLiftY + s * 0.156, 0.405 + scrollLiftZ], [0.366, 0.011, 0.007], 0.002);
      box(inner, gold, [s * 0.178, 2.55 + scrollLiftY, 0.405 + scrollLiftZ], [0.011, 0.322, 0.007], 0.002);
      for (const end of sides) {
        oval(inner, gold, [end * 0.196, 2.55 + scrollLiftY + s * 0.16, 0.398 + scrollLiftZ], [0.014, 0.020, 0.020], 12);
      }
    }
  }
  box(choshenFront, brocade, [0, 0.25, 0], [0.5, 0.5, 0.032], 0.015);
  // The first stone of each row is on the right of the reader, as in Hebrew writing.
  for (const [i, { color }] of stones.entries()) {
    const x = (1 - i % 3) * 0.149, y = 0.25 + (1.5 - Math.floor(i / 3)) * 0.11;
    const seat = at(choshenFront, [x, y, 0.014]);
    seat.rotation.x = Math.PI / 2;
    goldSetting(seat, goldwork, 0.116, 0.079, 0.92, 0.023);
    mesh(choshenFront, gems, cutStone(0.0545, 0.036, 0.036, new THREE.Color(color), engraved?.faces[i] ?? null), [x, y, 0.026]);
  }

  const turban = part('mitznefes');
  oval(turban, linen, [0, 3.608, 0], [0.244, 0.186, 0.265], 32);
  for (let i = 0; i < 8; i++) {
    const wrap = ring(turban, linen, [0, 3.502 + i * 0.037, 0], 0.22 - 0.0021 * i * i, 0.043, 'y', 9, 44);
    wrap.scale.y = 1.097;
    wrap.rotateY((i % 2 ? -1 : 1) * 0.126);
  }
  const plate = part('tzitz');
  // Slightly softer natural dyed-wool cord so the golden Tzitz gleams clearly beneath the Mitznefes.
  const tzitzCord = ctx.finish({ color: shittah.techeilesHue === 'radzyn_indigo' ? 0x142654 : 0x3b6088, roughness: 0.9, metalness: 0 });
  tzitzCord.userData.isTecheiles = true;
  const angle = 1.29;
  const tzitzY = 3.392;
  const tzitzIn = 0.223;
  const tzitzOut = 0.231;
  const edge = 1 / 24;
  // One solid plate, two fingers high, bent to the forehead below the Mitznefes (Shabbos 63b, Zevachim 19a). A moulded rim runs along
  // both of its edges, above a narrow groove.
  bentBand(plate, goldwork, [0, tzitzY, 0], [
    [tzitzIn, -edge], [tzitzOut + 0.002, -edge], [tzitzOut + 0.0052, -edge + 0.0018], [tzitzOut + 0.0052, -edge + 0.0044], [tzitzOut + 0.0012, -edge + 0.0062, 0.3], [tzitzOut, -edge + 0.0075, 0.6], [tzitzOut, -edge + 0.0095, 0.86],
    [tzitzOut, edge - 0.0095, 0.86], [tzitzOut, edge - 0.0075, 0.6], [tzitzOut + 0.0012, edge - 0.0062, 0.3], [tzitzOut + 0.0052, edge - 0.0044], [tzitzOut + 0.0052, edge - 0.0018], [tzitzOut + 0.002, edge], [tzitzIn, edge],
  ], angle, 48);
  const burnished = ctx.finish({ color: 0xffdf8c, vertexColors: true, metalness: 0.9, roughness: 0.2, emissive: 0x4a3208, emissiveIntensity: 0.35 });
  if (shittah.tzitzLines === 'one_line') {
    raisedLetters(plate, burnished, 'קדש לה׳', 0.0355, tzitzY - 0.0193, tzitzOut, 1.1);
  } else {
    // The Name above, and "holy" below it (Shabbos 63b, Sukkah 5a).
    raisedLetters(plate, burnished, 'לה׳', 0.0212, tzitzY + 0.0028, tzitzOut, 1.45);
    raisedLetters(plate, burnished, 'קדש', 0.0212, tzitzY - 0.0243, tzitzOut, 1.45);
  }
  // Twisted cords of Techeiles run from an eyelet at either end of the plate to the back of the head.
  for (const s of sides) {
    const on = (a: number, r: number): Vec3 => [s * r * Math.sin(a), tzitzY - 0.002, r * Math.cos(a)];
    const eyelet = at(plate, on(1.13, tzitzOut + 0.001));
    eyelet.rotation.y = s * 1.13;
    ring(eyelet, goldwork, origin, 0.0115, 0.0036, 'z', 6, 20);
    plait(plate, [tzitzCord, tzitzCord], curvePoints([on(1.12, tzitzOut - 0.002), on(1.18, 0.2425), on(1.3, 0.243), [s * 0.228, tzitzY, 0.005], [s * 0.198, tzitzY + 0.004, -0.108], [0, tzitzY - 0.012, -0.22]], 40), 0.006, 0.0078, 8, 5);
  }
  if ((shittah.tzitzCords ?? 'three_cords') !== 'two_cords') {
    // The third cord goes over the head from a loop on the upper edge.
    ring(plate, goldwork, [0, tzitzY + edge + 0.006, tzitzOut], 0.0095, 0.0034, 'z', 6, 20);
    plait(plate, [tzitzCord, tzitzCord], curvePoints([[0, tzitzY + edge + 0.008, tzitzOut + 0.002], [0, 3.464, 0.276], [0, 3.505, 0.303], [0, 3.57, 0.305], [0, 3.786, 0.161], [0, 3.817, 0], [0, 3.71, -0.251], [0, tzitzY - 0.012, -0.22]], 60), 0.0062, 0.0082, 13, 5);
  }
  // The knot behind the head, and its loose ends.
  oval(plate, tzitzCord, [0, tzitzY - 0.012, -0.226], [0.021, 0.017, 0.016], 12);
  for (const s of sides) plait(plate, [tzitzCord, tzitzCord], curvePoints([[0, tzitzY - 0.014, -0.23], [s * 0.016, tzitzY - 0.065, -0.24], [s * 0.026, tzitzY - 0.15, -0.226]], 14), 0.0052, 0.0068, 3, 5);

  // Thread-Ply & Natural Dye Swatch Board (6 / 12 / 24 / 28-ply, Yoma 71b–72a; Klei HaMikdash 8–9)
  const board = at(part('thread_ply_board'), [1.3, 0, 0.26]);
  board.rotation.y = -0.32;
  const cedarBoard = ctx.finish({ color: 0x7a5436, roughness: 0.78, metalness: 0 });
  const flaxWhite = ctx.finish({ color: 0xefeae0, roughness: 0.88, metalness: 0 });
  const techeilesWool = ctx.finish({ color: techeilesHex, roughness: 0.86, metalness: 0 });
  techeilesWool.userData.isTecheiles = true;
  const argamanWool = ctx.finish({ color: argamanHex, roughness: 0.86, metalness: 0 });
  argamanWool.userData.argamanHue = shittah.argamanHue;
  const shaniWool = ctx.finish({ color: 0xa82424, roughness: 0.86, metalness: 0 });
  const goldWire = ctx.finish({ color: 0xe6be4c, roughness: 0.24, metalness: 0.96 });
  // Plinth & angled weaver's board (0.56 × 0.28 × 0.04 m ≈ 1.17 × 0.58 × 0.08 amos)
  box(board, cedarBoard, [0, 0.04, 0], [1.18, 0.08, 0.42], 0.015);
  const rack = at(board, [0, 0.37, -0.05]);
  rack.rotation.x = -0.18;
  box(rack, cedarBoard, [0, 0, 0], [1.17, 0.58, 0.08], 0.012);
  box(rack, bronze, [0, -0.295, 0.02], [1.19, 0.018, 0.1], 0.005);
  box(rack, bronze, [0, 0.295, 0.02], [1.19, 0.018, 0.1], 0.005);
  const makeHelix = (x: number, y0: number, y1: number, z: number, phase: number, radius: number, turns: number): Vec3[] =>
    Array.from({ length: 24 }, (_, k) => {
      const t = k / 23;
      const a = phase + t * turns * tau;
      return [x + Math.cos(a) * radius, y0 + (y1 - y0) * t, z + Math.sin(a) * radius];
    });
  // Specimen 1: 6-ply Shesh white linen (x = -0.39)
  tube(rack, flaxWhite, makeHelix(-0.39, -0.21, 0.21, 0.068, 0, 0.018, 3.5), 0.013, 24);
  tube(rack, flaxWhite, makeHelix(-0.39, -0.21, 0.21, 0.068, Math.PI, 0.018, 3.5), 0.013, 24);
  // Specimen 2: 12-ply Techeiles wool (x = -0.13)
  tube(rack, techeilesWool, makeHelix(-0.13, -0.21, 0.21, 0.068, 0, 0.02, 3.5), 0.015, 24);
  tube(rack, techeilesWool, makeHelix(-0.13, -0.21, 0.21, 0.068, Math.PI, 0.02, 3.5), 0.015, 24);
  // Specimen 3: 24-ply 4-color braid (Avnet & Paroches — NO gold wire!) (x = +0.13)
  ([
    [techeilesWool, 0],
    [argamanWool, Math.PI / 2],
    [shaniWool, Math.PI],
    [flaxWhite, (3 * Math.PI) / 2],
  ] as const).forEach(([mat, phase]) => {
    tube(rack, mat, makeHelix(0.13, -0.21, 0.21, 0.068, phase, 0.024, 3.0), 0.012, 24);
  });
  // Specimen 4: 28-ply royal gold-twined (Choshen & Ephod — 4 yarns + gold wire) (x = +0.39)
  ([
    [techeilesWool, 0],
    [argamanWool, Math.PI / 2],
    [shaniWool, Math.PI],
    [flaxWhite, (3 * Math.PI) / 2],
  ] as const).forEach(([mat, phase]) => {
    tube(rack, mat, makeHelix(0.39, -0.21, 0.21, 0.068, phase, 0.026, 3.0), 0.011, 24);
  });
  tube(rack, goldWire, makeHelix(0.39, -0.21, 0.21, 0.068, 0.35, 0.031, 4.0), 0.006, 28);
  // Small peg bars clamping top & bottom of each braided cord specimen
  for (const sy of [-0.21, 0.21]) {
    for (const sx of [-0.39, -0.13, 0.13, 0.39]) {
      box(rack, bronze, [sx, sy, 0.068], [0.09, 0.028, 0.07], 0.006);
    }
  }
  // 5 tiny natural dye / material bowls along front shelf (Chilazon, Argaman, Tola'as Shani, Shesh, Zahav)
  ([
    [-0.42, techeilesWool],
    [-0.21, argamanWool],
    [0.0, shaniWool],
    [0.21, flaxWhite],
    [0.42, goldWire],
  ] as const).forEach(([dx, swatchMat]) => {
    turned(board, bronze, [dx, 0.08, 0.135], [[0, 0], [0.045, 0], [0.065, 0.038], [0.06, 0.044], [0.04, 0.012], [0, 0.01]], 20);
    oval(board, swatchMat, [dx, 0.112, 0.135], [0.048, 0.018, 0.048], 14);
  });

  brocade.dispose();
  sash.dispose();
  return { pos: new THREE.Vector3(1.12, 1.6, 4.08), target: new THREE.Vector3(0.22, 0.94, 0), radius: 1.24 };
}


/** A pierced sound hole, seen from +Z: a dark opening in a stepped rim, crossed by eight petals about a boss. */
function soundRose(parent: THREE.Group, rim: THREE.Material, dark: THREE.Material, p: Vec3, r: number): void {
  const rose = at(parent, p);
  mesh(rose, dark, new THREE.CircleGeometry(r * 0.96, 24), [0, 0, r * 0.012]);
  lathed(rose, rim, origin, 'z', ([
    [1.2, 0, 0.5], [1.2, 0.07], [1.12, 0.11], [1.05, 0.08, 0.5], [1, 0.12], [0.92, 0.1], [0.88, 0.02, 0.4],
  ] as const).map(([a, y, light]) => [a * r, y * r, light ?? 1] as const), 28);
  strew(rose, rim, leafGeometry(), Array.from({ length: 8 }, (_, i) =>
    new THREE.Matrix4().makeRotationZ((tau * i) / 8).multiply(put([0, r * 0.16, r * 0.03], [r * 0.2, r * 0.78, r * 0.09]))));
  lathed(rose, rim, origin, 'z', [[r * 0.24, r * 0.02, 0.4], [r * 0.23, r * 0.13], [r * 0.12, r * 0.19], [0, r * 0.2]], 12);
}

/**
 * A lyre of the Levi'im, seen from +Z and standing on y = 0. The Kinnor has a flat wooden belly, a leaning yoke and `count` strings.
 * The Nevel is round as a skin bottle, with a skin stretched over its front and held by tacks. The strings are of gut (Kinnim 3:6),
 * and they thin out from the lowest note to the highest. Ten strings take two rows of pegs, and fewer take one.
 */
function buildLyre(lyre: THREE.Group, nevel: boolean, count: number, wood: {
  body: THREE.Material; arms: THREE.Material; dark: THREE.Material; hole: THREE.Material; skin: THREE.Material; gold: THREE.Material; tack: THREE.Material; gut: THREE.Material;
}): void {
  const { gold, dark } = wood;
  const [w, h] = nevel ? [1.14, 0.7] : [1.16, 0.68];
  const shape = squaredOval(w, h, nevel ? 2.25 : 3, 56, nevel ? -0.05 : 0.09);
  // The outline lies on the ground of this bench, and its +Y looks at the viewer.
  const bench = at(lyre, [0, h / 2, 0]);
  bench.rotation.x = Math.PI / 2;
  const front = 0.2;
  outlined(bench, wood.body, origin, shape, nevel
    ? [[-0.19, -0.2, 0.75], [-0.12, -0.185, 0.8], [-0.05, -0.13, 0.9], [-0.012, -0.05], [0, 0.03], [0, 0.17], [-0.02, 0.18, 0.5]]
    : [[-0.08, -0.17, 0.75], [-0.03, -0.158, 0.85], [-0.006, -0.13], [0, -0.1], [0, -0.1], [0, 0.128], [0, 0.128], [0.014, 0.134, 0.7], [0.018, 0.146], [0.018, 0.18],
      [0.012, 0.194], [0, front], [0, front]]);
  if (nevel) {
    outlined(bench, wood.skin, origin, shape, [[0.004, 0.105, 0.6], [0.013, 0.108, 0.9], [0.015, 0.16], [0.006, 0.187], [-0.024, front - 0.002], [-0.06, front]]);
    strew(bench, wood.tack, stud(6, 2), squaredOval(w + 0.028, h + 0.028, 2.25, 40, -0.05).map(([x, , z]) =>
      new THREE.Matrix4().compose(point(x, 0.128, z), new THREE.Quaternion().setFromUnitVectors(point(0, 1, 0), point(x / w, 0, z / h).normalize()), point(0.0125, 0.0085, 0.0125))));
  }
  // The purfling, let into the belly along its edge: a strip of dark wood between two lines of gold.
  const line = (from: number, to: number, high: number): Section => [
    [from, front - 0.002, 0.7], [from, front + high], [from, front + high], [to, front + high], [to, front + high], [to, front - 0.002, 0.7],
  ];
  for (const [mat, from, to, high] of [[gold, -0.03, -0.037, 0.0045], [dark, -0.037, -0.055, 0.003], [gold, -0.055, -0.062, 0.0045]] as const) {
    outlined(bench, mat, origin, shape, line(from, to, high), false);
  }
  for (const [x, y, r] of nevel ? [[-0.36, 0.41, 0.05], [0.36, 0.41, 0.05]] as const : [[0, 0.462, 0.092]] as const) soundRose(lyre, gold, wood.hole, [x, y, front], r);

  // The arms rise from the shoulders to the yoke, each out of a gold socket and with a gold line down its face.
  const yoke = (x: number): number => (nevel ? 1.583 + 0.11 * x : 1.56 + 0.51 * x + 0.25 * x * x);
  const z = 0.16;
  const twoRows = !nevel && count === 10;
  const thick = twoRows ? 0.074 : 0.057;
  for (const s of sides) {
    const top = s * 0.531;
    const arm = curvePoints(nevel
      ? [[s * 0.36, 0.5, 0], [s * 0.49, 0.72, 0.04], [s * 0.575, 1.06, 0.1], [top, yoke(top), z]]
      : [[s * 0.4, 0.5, 0], [s * 0.505, 0.69, 0.04], [s * 0.452, 1, 0.1], [top, yoke(top), z]], 26);
    const girth = (f: number): number => 0.08 - 0.03 * f + 0.008 * Math.cos(tau * f);
    wire(lyre, wood.arms, arm, girth, 12);
    wire(lyre, gold, arm.slice(5, 25).map((p, i) => p.clone().add(point(0, 0, girth((i + 5) / 26) - 0.002))), 0.0085, 5);
    const socket = at(lyre, arm[5]!.toArray());
    socket.quaternion.setFromUnitVectors(point(0, 1, 0), arm[6]!.clone().sub(arm[4]!).normalize());
    lathed(socket, gold, origin, 'y', [
      [0.078, -0.05, 0.4], [0.092, -0.045], [0.095, -0.03], [0.086, -0.018, 0.5], [0.086, 0.012, 0.5], [0.095, 0.024], [0.091, 0.038], [0.07, 0.044, 0.4],
    ], 20);
  }
  const reach = twoRows ? 0.63 : nevel ? 0.6 : 0.585;
  const beam = Array.from({ length: 25 }, (_, i) => { const x = reach * (i / 12 - 1); return point(x, yoke(x), z); });
  wire(lyre, wood.arms, beam, thick, 12);
  for (const s of sides) {
    const [end, inner] = s < 0 ? [beam[0]!, beam[1]!] : [beam[24]!, beam[23]!];
    const cap = at(lyre, end.toArray());
    cap.quaternion.setFromUnitVectors(point(0, 1, 0), end.clone().sub(inner).normalize());
    const R = thick;
    lathed(cap, gold, origin, 'y', ([
      [1, -0.75, 0.4], [1.18, -0.7], [1.22, -0.45], [1.08, -0.28, 0.5], [1.08, 0, 0.5], [1.24, 0.12], [1.2, 0.34], [0.72, 0.5, 0.4], [0.7, 0.6, 0.4], [0.98, 0.86], [1, 1.12], [0.76, 1.4], [0.32, 1.56], [0, 1.6],
    ] as const).map(([r, y, light]) => [r * R, y * R, light ?? 1] as const), 18);
  }

  // A tail bar holds the strings at the foot, and the bridge lifts them clear of the belly.
  const [foot, saddle] = [0.105, 0.252];
  const span = nevel ? 0.29 : 0.23 + 0.007 * count;
  box(lyre, dark, [0, foot, front + 0.012], [2 * span + 0.05, 0.036, 0.03], 0.009);
  box(lyre, dark, [0, saddle, front + 0.026], [2 * span + 0.07, 0.026, 0.045], 0.008);
  for (const s of sides) box(lyre, dark, [s * (span + 0.012), saddle, front + 0.008], [0.055, 0.05, 0.024], 0.009);
  rod(lyre, gold, [-span - 0.02, saddle, front + 0.049], [span + 0.02, saddle, front + 0.049], 0.0055, 0.0055, 6);
  const [fan, hold] = [nevel ? 0.4 : twoRows ? 0.44 : 0.4, z + thick + 0.034];
  const pegs: THREE.Matrix4[] = [];
  const knots: THREE.Matrix4[] = [];
  for (let i = 0; i < count; i++) {
    const f = (2 * i) / (count - 1) - 1;
    const x = f * fan;
    const y = yoke(x) + (twoRows ? (i % 2 ? 0.034 : -0.034) : 0);
    pegs.push(put([x, y, z]));
    knots.push(put([f * span * 0.94, foot, front + 0.027], 0.0095));
    wire(lyre, wood.gut, [point(f * span * 0.94, foot, front + 0.03), point(f * span, saddle, front + 0.055), point(x, y, hold)], 0.0068 - (0.0034 * i) / (count - 1), 5);
  }
  strew(lyre, gold, studOut(6, 2), knots);
  // A turned peg goes through the yoke. Its button stands behind, and the string winds about its waist in front.
  strew(lyre, dark, loose((spare) => lathed(spare, dark, origin, 'z', [
    [0, -thick - 0.085], [0.024, -thick - 0.08], [0.028, -thick - 0.05], [0.013, -thick - 0.03], [0.013, thick - 0.01],
    [0.019, thick + 0.008], [0.019, thick + 0.022], [0.0105, hold - z], [0.0185, thick + 0.047], [0.015, thick + 0.06], [0, thick + 0.063],
  ], 9)), pegs);
}

function buildInstruments(ctx: VesselBuildContext): KliCameraPreset {
  const kinnorEra = studioShittah().kinnorStringsEra ?? 'seven_strings_temple';
  const strings = kinnorEra === 'ten_strings_asor' ? 10 : kinnorEra === 'eight_strings_mashiach' ? 8 : 7;
  const part = studioParts(ctx, 'chatzotzros_instruments', {
    kinnor: strings === 10 ? PARTS_OF_READING.ten_strings : strings === 8 ? PARTS_OF_READING.eight_strings : null,
  });
  const { pureGold: gold, lebanonCedar: cedar, corinthianBronze: bronze } = ctx.materials;
  // Burnished hammered silver tuned so concave trumpet bells do not catch a glazed blue sky/dome cast.
  const trumpetSilver = ctx.finish({
    color: 0xdfe0dc, metalness: 0.88, roughness: 0.3, envMapIntensity: 0.42, vertexColors: true, bumpMap: hammerMarks(ctx), bumpScale: 0.45,
  });
  const stand = ctx.display;
  const ebony = ctx.finish({ color: 0x271714, roughness: 0.47 });
  const vellum = ctx.finish({ color: 0xe5be83, roughness: 0.77 });
  const gut = ctx.finish({ color: 0xead9b0, roughness: 0.5 });
  // King Shlomo made the Kinnoros and Nevalim of almug wood (I Melachim 10:12), which is a redder wood than the cedar here.
  const almug = cedar.clone();
  almug.color.multiply(new THREE.Color(0xc98a70));
  const horn = ctx.finish({ color: 0xc7894d, roughness: 0.38 });
  const reed = ctx.finish({ color: 0xc9a968, roughness: 0.68, metalness: 0 });
  const ferrule = ctx.finish({ color: 0xb88c42, roughness: 0.36, metalness: 0.84 });
  const holeDark = ctx.finish({ color: 0x241910, roughness: 0.95, metalness: 0 });
  box(stand, cedar, [0, 0.123, 0], [4.08, 0.22, 1.75], 0.059);
  for (const y of [0.06, 0.197]) frame(stand, gold, y, 4.1, 1.77, 0.017, 0.019);
  for (let i = -10; i <= 10; i++) {
    box(stand, bronze, [i * 0.18, 0.13, 0.877], [0.066, 0.066, 0.017], 0.007).rotateZ(Math.PI / 4);
  }
  box(stand, cedar, [0, 0.29, -0.353], [3.95, 0.14, 0.89], 0.042);
  frame(stand, gold, 0.32, 3.965, 0.906, 0.019, 0.021);
  for (const s of sides) {
    const x = s * 0.27;
    turned(stand, ebony, [x, 0.36, -0.36], [[0, 0], [0.2, 0], [0.2, 0.012], [0.186, 0.032], [0.12, 0.046], [0.1, 0.06], [0.094, 0.086], [0, 0.086]]);
    ring(stand, gold, [x, 0.4, -0.36], 0.168, 0.012);
    // The trumpet leans on a peg that goes up its bore, so that the mouthpiece stands in view.
    const [trumpet, seat] = [part('chatzotzros'), stand].map((parent) => {
      const node = at(parent, [x, 0.448, -0.36]);
      node.rotation.set(0.117, 0, -s * 0.012);
      return node;
    }) as [THREE.Group, THREE.Group];
    lathed(seat, ebony, origin, 'y', [[0, -0.03], [0.088, -0.03], [0.088, -0.003], [0.08, 0.002], [0.018, 0.002], [0.015, 0.2], [0, 0.21]], 24);
    // "Two silver trumpets, of beaten work shall you make them" (Bamidbar 10:2). Each is one piece of silver. The embossed cup of the
    // mouthpiece, the rings of the grip, the knop and the rolled lip of the bell are all raised from the wall of the tube.
    const grip = (y: number, r: number): Section => [[r, y - 0.018, 0.55], [r + 0.0115, y - 0.009], [r + 0.0115, y + 0.009], [r, y + 0.018, 0.55]];
    const beaten = inSilver(lathed(trumpet, trumpetSilver, origin, 'y', [
      [0.026, 0.012, 0.3], [0.048, 0.004, 0.8], [0.068, 0.003], [0.079, 0.012], [0.08, 0.026], [0.069, 0.04, 0.7], [0.053, 0.05, 0.4],
      [0.06, 0.058], [0.06, 0.068], [0.052, 0.076, 0.45], [0.061, 0.096, 0.9], [0.064, 0.12], [0.058, 0.146, 0.9], [0.044, 0.168, 0.5], [0.05, 0.178], [0.05, 0.188], [0.041, 0.198, 0.5],
      [0.0395, 0.3], ...grip(0.46, 0.04), ...grip(0.52, 0.04), ...grip(0.58, 0.04), [0.041, 0.86], ...grip(0.96, 0.042), ...grip(1.02, 0.042),
      [0.044, 1.17], [0.057, 1.18, 0.9], [0.057, 1.19, 0.9], [0.047, 1.2, 0.4], [0.066, 1.216], [0.0745, 1.24], [0.066, 1.264], [0.047, 1.28, 0.4], [0.057, 1.29, 0.9], [0.057, 1.3, 0.9], [0.046, 1.31, 0.5],
      [0.052, 1.42], [0.066, 1.55], [0.088, 1.67], [0.118, 1.77], [0.125, 1.778, 0.6], [0.133, 1.785], [0.136, 1.796], [0.134, 1.804, 0.6], [0.165, 1.87], [0.205, 1.925], [0.244, 1.962],
      [0.256, 1.962], [0.268, 1.97], [0.272, 1.983], [0.266, 1.995], [0.254, 1.999], [0.242, 1.99], [0.236, 1.976, 0.7],
      [0.2, 1.942, 0.92], [0.155, 1.88, 0.86], [0.115, 1.8, 0.74], [0.08, 1.69, 0.56], [0.054, 1.55, 0.36], [0.036, 1.4, 0.18], [0.026, 1.2, 0], [0.026, 0.012, 0],
    ], 40)).geometry;
    // The hammer marks go once about the tube and eight times about the bell, so that they keep their size.
    const [uv, spot] = [beaten.getAttribute('uv'), beaten.getAttribute('position')];
    for (let i = 0; i < uv.count; i++) if (spot.getY(i) < 1.285) uv.setX(i, uv.getX(i) / 8);
    inSilver(strew(trumpet, trumpetSilver, studOut(6, 2), [...aboutAxis(12, 0.0725, 1.24, 0.0105), ...aboutAxis(10, 0.0625, 0.12, 0.0095)]));
    // Leaves chased on the throat of the bell. They rise from the knop and lean out with the metal.
    inSilver(strew(trumpet, trumpetSilver, leafGeometry(true), aboutAxis(9, 0.0465, 1.335, [0.0155, 0.27, 0.008], 0.113)));
  }

  for (const nevel of [false, true]) {
    const instrument = at(part(nevel ? 'nevel' : 'kinnor'), [nevel ? 1.255 : -1.345, 0.362, -0.265]);
    instrument.rotation.y = nevel ? -0.18 : 0.18;
    buildLyre(instrument, nevel, nevel ? 12 : strings, { body: cedar, arms: almug, dark: ebony, hole: holeDark, skin: vellum, gold, tack: bronze, gut });
  }

  // A gently rising, open ibex horn. Gold plating wraps strictly around the wide flared bell (y = 0.58..0.76),
  // leaving the narrow mouthpiece (y = -0.75) completely bare horn per Rosh Hashanah 27a.
  const shofar = at(part('shofar'), [-1.01, 0.397, 0.497]);
  shofar.rotation.z = -Math.PI / 2;
  const shell = turned(shofar, horn, origin, [[0.018, -0.75], [0.049, -0.75], [0.067, -0.45], [0.082, -0.2],
    [0.103, 0], [0.13, 0.21], [0.159, 0.42], [0.191, 0.61], [0.227, 0.77], [0.211, 0.77],
    [0.17, 0.61], [0.14, 0.42], [0.108, 0.21], [0.08, 0], [0.059, -0.2], [0.035, -0.45], [0.018, -0.75]], 48, 9);
  const curve = (y: number) => -0.21 * (y + 0.18) ** 2;
  const pos = shell.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) + curve(pos.getY(i)));
  shell.geometry.computeVertexNormals();
  for (let i = 0; i < 13; i++) {
    const y = -0.39 + i * 0.075;
    ring(shofar, horn, [curve(y), y, 0], 0.103 + 0.11 * y + 0.054 * y * y, 0.009);
  }
  const bellGold = turned(
    shofar,
    gold,
    origin,
    [
      [0.186, 0.58], [0.195, 0.585], [0.205, 0.625], [0.215, 0.67], [0.226, 0.715], [0.235, 0.755],
      [0.231, 0.762], [0.222, 0.758], [0.212, 0.715], [0.202, 0.67], [0.193, 0.625], [0.184, 0.586], [0.186, 0.58],
    ],
    48,
  );
  const bPos = bellGold.geometry.attributes.position;
  for (let i = 0; i < bPos.count; i++) bPos.setX(i, bPos.getX(i) + curve(bPos.getY(i)));
  bellGold.geometry.computeVertexNormals();
  for (const x of [-1.59, -0.69]) box(stand, ebony, [x, 0.294, 0.497], [0.1, 0.139, 0.17], 0.024);
  for (const s of sides) {
    const cymbal = at(part('tziltzal'), [0.878 + 0.406 * s, 0.528, 0.475]);
    cymbal.rotation.x = 0.855;
    cymbal.rotation.z = s * 0.106;
    turned(cymbal, bronze, origin, [[0, 0.136], [0.073, 0.123], [0.122, 0.063], [0.237, 0.025], [0.365, 0],
      [0.37, 0.013], [0.24, 0.044], [0.13, 0.086], [0.081, 0.141], [0, 0.158]], 64);
    for (const radius of [0.285, 0.311, 0.338]) ring(cymbal, bronze, [0, 0.071 - 0.16 * radius, 0], radius, 0.005, 'y', 6, 48);
    tube(cymbal, ebony, [[-0.057, 0.14, 0], [-0.059, 0.24, 0], [0, 0.265, 0], [0.059, 0.24, 0], [0.057, 0.14, 0]], 0.018);
  }
  // Chalil (pair of natural reed flutes on ebony cradle, 2–12 on 12 festive days; Arachin 2:3, Sukkah 51a)
  const chalilGroup = at(part('chalil'), [0.08, 0.258, 0.56]);
  for (const dx of [-0.09, 0.09]) {
    box(stand, ebony, [0.08 + dx, 0.248, 0.38], [0.05, 0.056, 0.05], 0.01);
    box(stand, ebony, [0.08 + dx, 0.248, 0.74], [0.05, 0.056, 0.05], 0.01);
    const flute = at(chalilGroup, [dx, 0.036, 0]);
    flute.rotation.x = Math.PI / 2;
    // 0.42 m ≈ 0.875 amos long, tapering 0.011 m (0.023 amos) -> 0.008 m (0.017 amos) at mouthpiece
    mesh(flute, reed, new THREE.CylinderGeometry(0.017, 0.023, 0.875, 24));
    // Pinched double-reed mouthpiece lip (0.032 m ≈ 0.067 amos long)
    mesh(flute, reed, new THREE.CylinderGeometry(0.009, 0.016, 0.067, 16), [0, 0.471, 0]);
    // 2 thin bronze binding ferrules
    for (const fy of [-0.36, 0.26]) {
      ring(flute, ferrule, [0, fy, 0], fy < 0 ? 0.023 : 0.019, 0.005, 'y', 8, 24);
    }
    // 6 dark recessed finger holes along the upper barrel
    for (let h = 0; h < 6; h++) {
      const hy = -0.24 + h * 0.072;
      const rBarrel = 0.023 - ((hy + 0.4375) / 0.875) * 0.006;
      mesh(flute, holeDark, new THREE.CylinderGeometry(0.0065, 0.0065, 0.006, 12).rotateX(Math.PI / 2), [0, hy, rBarrel - 0.001]);
    }
  }
  almug.dispose();
  return { pos: new THREE.Vector3(0.68, 1.56, 3.68), target: new THREE.Vector3(0, 0.58, 0.08), radius: 1.24 };
}

/**
 * A Machtah: a pan with fluted walls and a rolled rim, whose mouth is low towards -X so that it can go under the coals, and a chased
 * round handle, `length` amos long, towards +X. `hung` ends the handle in a loose ring, as the pan of Yom Kippur had (Yoma 44b). The
 * other pans end in a turned knob with ring collars. `metal` turns the tones of gold into those of the metal at hand.
 */
function buildMachtahPan(pan: THREE.Group, mat: THREE.Material, length: number, wall: number, hung: boolean, metal: (body: THREE.Mesh) => THREE.Mesh = (body) => body): void {
  const lobes = 40;
  const section: Section = [
    [-0.034, 0, 0.4], [-0.012, 0.002, 0.6], [-0.002, 0.012], [-0.002, 0.026], [-0.012, 0.036, 0.4],
    [-0.01, 0.05, 0.7], [-0.004, 0.1, 0.9], [0.006, 0.16], [0.016, 0.215], [0.018, 0.232, 0.6],
    [0.024, 0.238, 0.5], [0.034, 0.244], [0.04, 0.256], [0.038, 0.27], [0.026, 0.28], [0.012, 0.278], [0.004, 0.268],
    [0.018 - wall, 0.236, 0.8], [0.004 - wall, 0.14, 0.7], [-0.012 - wall, 0.06, 0.55], [-0.026 - wall, 0.034, 0.5], [-0.05 - wall, 0.026, 0.6],
  ];
  metal(outlined(pan, mat, origin, squaredOval(0.94, 0.97, 7, lobes * 4), section, true, (f, row, [toward]) => {
    const [out, y] = section[row]!;
    const mouth = ease(0.6, 0.98, -toward);
    const flute = row > 4 && row < 9 ? 0.017 * Math.abs(Math.sin(Math.PI * lobes * f)) : 0;
    const high = y > 0.036 ? 0.036 + (y - 0.036) * (1 - 0.52 * mouth) : y;
    return [out + flute * (1 - 0.6 * mouth) + 0.16 * mouth * high, high];
  }));
  // A stepped plate lies against the back wall, and the handle springs from it along X, out of a cup of leaves.
  const plate = at(pan, [0.466, 0.145, 0]);
  plate.rotation.z = -0.12;
  metal(lathed(plate, mat, origin, 'x', [[0, 0, 0.4], [0.098, 0, 0.5], [0.102, 0.022], [0.094, 0.034], [0.084, 0.036, 0.4], [0.078, 0.046], [0, 0.048, 0.6]], 24));
  metal(strew(plate, mat, new THREE.SphereGeometry(1, 6, 4), Array.from({ length: 12 }, (_, i) => {
    const a = (tau * i) / 12;
    return put([0.033, 0.0885 * Math.cos(a), 0.0885 * Math.sin(a)], 0.008);
  })));
  const grip = at(pan, [0.47, 0.145, 0]);
  grip.rotation.z = 0.092;
  const tail = length - 0.17;
  const twist = Array.from({ length: 13 }, (_, i): Section[number] => [0.047, 0.262 + ((tail - 0.282) * i) / 12, 0.86]);
  metal(lathed(grip, mat, origin, 'x', [
    [0, 0.01, 0.4], [0.06, 0.01, 0.4], [0.058, 0.06, 0.6], [0.064, 0.11, 0.8], [0.06, 0.17, 0.8],
    [0.05, 0.2, 0.4], [0.062, 0.21], [0.066, 0.222], [0.062, 0.234], [0.049, 0.244, 0.4], ...twist, [0.049, tail, 0.4], [0.061, tail + 0.01], [0.065, tail + 0.022], [0.061, tail + 0.034], [0.05, tail + 0.044, 0.4],
    ...(hung
      ? [[0.054, tail + 0.06], [0.05, tail + 0.1], [0.036, tail + 0.12, 0.6], [0.024, tail + 0.13], [0, tail + 0.133]] as const
      : [[0.05, tail + 0.056, 0.4], [0.074, tail + 0.066], [0.08, tail + 0.08], [0.074, tail + 0.094], [0.05, tail + 0.1, 0.4], [0.066, tail + 0.116], [0.07, tail + 0.134], [0.056, tail + 0.154], [0.024, tail + 0.168], [0, tail + 0.17]] as const),
  ], 24, (angle, r, y) => [y > 0.25 && y < tail - 0.01 ? r + 0.0038 * Math.cos(6 * angle + (tau * (y - 0.25)) / 0.24) : r, y]));
  metal(strew(grip, mat, leafGeometry(true).rotateZ(-Math.PI / 2).rotateX(-Math.PI / 2), Array.from({ length: 8 }, (_, i) =>
    new THREE.Matrix4().makeRotationX((tau * i) / 8).multiply(put([0.036, 0, 0], 1).multiply(new THREE.Matrix4().makeTranslation(0, 0.0605, 0)).scale(point(0.15, 0.012, 0.021))))));
  if (hung) {
    // An eye at the end of the handle, and the ring that hangs from it.
    const eye = tail + 0.156;
    ring(grip, mat, [eye, 0, 0], 0.03, 0.0095, 'z', 8, 20);
    ring(grip, mat, [eye + 0.006, -0.076, 0], 0.075, 0.0105, 'x', 8, 32);
  }
}

function buildKetoresTools(ctx: VesselBuildContext): KliCameraPreset {
  const daily = (studioShittah().machtahGoldHue ?? 'zahav_yarok_daily') === 'zahav_yarok_daily';
  const part = studioParts(ctx, 'ketores_machtah', { machtah: daily ? PARTS_OF_READING.daily_machtah : null });
  const { pureGold: gold, silverVessel: silver, corinthianBronze: bronze, avneiShish: marble } = ctx.materials;
  const tray = ctx.display;
  const top = 0.116;
  box(tray, marble, [0, 0.062, 0], [3.91, 0.108, 2.52], 0.051);
  frame(tray, gold, 0.081, 3.94, 2.55, 0.1, 0.045);
  frame(tray, gold, top, 3.77, 2.38, 0.009, 0.017);
  for (const s of sides) {
    tube(tray, gold, [[s * 1.947, 0.09, -0.44], [s * 2.117, 0.135, -0.367],
      [s * 2.149, 0.166, 0], [s * 2.117, 0.135, 0.367], [s * 1.947, 0.09, 0.44]], 0.038, 32);
  }

  const machtahGold = makeMachtahGoldMat(ctx);
  const pan = at(part('machtah'), [-1.114, top, -0.044]);
  // The pan of every day was heavy and its handle short. The pan of Yom Kippur was light and its handle long (Yoma 4:4).
  buildMachtahPan(pan, machtahGold, daily ? 0.8 : 1.2, daily ? 0.03 : 0.016, !daily);
  const embers = ctx.finish({ color: 0x381716, emissive: 0xa02d0d, emissiveIntensity: 0.49, roughness: 0.95 });
  oval(pan, embers, [0, 0.099, 0], [0.36, 0.08, 0.36], 28);
  // White ash lies about the live coals.
  oval(pan, ctx.finish({ color: 0x6f665d, roughness: 0.98 }), [0, 0.05, 0], [0.425, 0.112, 0.425], 28);
  const incense = createKetoresIncenseSystem({ height: 1.04, spread: 1.046, seed: 31 });
  incense.object.traverse((node) => {
    if (node instanceof THREE.Mesh && isStandard(node.material)) {
      node.material.defines = { ...node.material.defines, TB_NO_POINT_LIGHTS: '' };
    }
  });
  incense.object.position.set(pan.position.x * ctx.unitScale, (top + 0.16) * ctx.unitScale, pan.position.z * ctx.unitScale);
  // Effects are in metres and own their geometry, so attach to the unscaled part root.
  part('machtah').parent!.add(incense.object);
  ctx.effects.push(incense);

  const kaf = at(part('kaf'), [-0.495, top, 0.83]);
  turned(kaf, gold, origin, [[0, 0], [0.113, 0], [0.202, 0.056], [0.279, 0.161], [0.294, 0.238],
    [0.264, 0.239], [0.25, 0.167], [0.19, 0.083], [0.108, 0.034], [0, 0.031]], 48, 12).scale.x = 1.244;
  ring(kaf, gold, [0, 0.236, 0], 0.279, 0.017).scale.x = 1.245;
  tube(kaf, gold, [[-0.337, 0.208, 0], [-0.464, 0.241, 0], [-0.792, 0.275, 0], [-1.071, 0.321, 0]], 0.041);
  oval(kaf, gold, [-1.101, 0.327, 0], [0.126, 0.037, 0.081]);
  oval(kaf, bronze, [-1.101, 0.358, 0], [0.074, 0.012, 0.039]);

  const bezech = at(part('bezech'), [0.469, top, 0.748]);
  turned(bezech, gold, origin, [[0, 0], [0.158, 0], [0.182, 0.032], [0.174, 0.064], [0.23, 0.133],
    [0.263, 0.269], [0.248, 0.304], [0.223, 0.297], [0.202, 0.139], [0, 0.077]], 64, 16);
  ring(bezech, gold, [0, 0.29, 0], 0.244, 0.018);
  const spice = ctx.finish({ color: 0x9a4821, roughness: 0.92 });
  const bits = ctx.finish({ color: 0xe49949, roughness: 0.82 });
  oval(bezech, spice, [0, 0.28, 0], [0.231, 0.093, 0.231], 28);
  const rand = seededRandom(121);
  studioInstances(part('bezech'), new THREE.IcosahedronGeometry(0.009).setIndex([...Array(60).keys()]), bits, 184, (i) => {
    const a = i * 2.39996, r = Math.sqrt(rand()) * 0.22;
    return new THREE.Matrix4().makeRotationY(a).setPosition(bezech.position.x + r * Math.cos(a),
      top + 0.28 + 0.093 * Math.sqrt(1 - (r / 0.231) ** 2), bezech.position.z + r * Math.sin(a));
  });

  // The silver pan of four kavin that scoops the coals each day, at half its size (Yoma 4:4, Tamid 5:5).
  const panSilver = ctx.finish({ color: 0xd9dad6, metalness: 0.9, roughness: 0.3, vertexColors: true, bumpMap: hammerMarks(ctx), bumpScale: 0.2 });
  const silverPan = at(part('copper_machtah'), [-1.34, top, 0.84]);
  silverPan.rotation.y = -0.45;
  silverPan.scale.setScalar(0.5);
  buildMachtahPan(silverPan, panSilver, 0.86, 0.03, false, inSilver);

  // Pointed-bottom Mizrak: unmistakably conical tip (radius 0.017 amos ≈ 0.008 m) that cannot stand flat (Pesachim 64a–b)
  const mezarek = at(part('mezarek'), [1.227, top, -0.226]);
  turned(mezarek, silver, origin, [[0.017, 0.078], [0.032, 0.125], [0.11, 0.26], [0.225, 0.44],
    [0.3, 0.6], [0.318, 0.74], [0.33, 0.78], [0.345, 0.802], [0.34, 0.814], [0.318, 0.816], [0.302, 0.808], [0.286, 0.74],
    [0.27, 0.605], [0.2, 0.455], [0.096, 0.285], [0.017, 0.135], [0, 0.12]], 80, 16);
  // A rolled lip on a flared rim, and two beaded bands below it.
  for (const [r, y] of [[0.342, 0.809], [0.322, 0.735], [0.309, 0.708]]) ring(mezarek, silver, [0, y, 0], r, 0.011, 'y', 8, 64);
  const cradle = at(tray, [mezarek.position.x, top, mezarek.position.z]);
  const woodCradle = ctx.finish({ color: 0x3b2a1d, roughness: 0.72, metalness: 0 });
  for (const y of [0.027, 0.418]) ring(cradle, woodCradle, [0, y, 0], y < 0.1 ? 0.305 : 0.265, 0.028);
  for (let i = 0; i < 3; i++) {
    const leg = at(cradle, origin);
    leg.rotation.y = tau * i / 3;
    tube(leg, woodCradle, [[0, 0.027, 0.305], [0, 0.181, 0.225], [0, 0.418, 0.265]], 0.022);
  }
  // Miniature Machavas flat griddle plate cross-linking the Chavitin Pans exhibit (Menachos 50b, Tamid 1:3)
  const machavas = at(part('machavas_ref'), [1.24, top, 0.76]);
  turned(machavas, bronze, origin, [[0, 0], [0.24, 0], [0.265, 0.012], [0.275, 0.042], [0.258, 0.046], [0.248, 0.018], [0, 0.014]], 48, 12);
  ring(machavas, silver, [0, 0.044, 0], 0.266, 0.008, 'y', 8, 48);
  const basket = at(part('teni'), [-0.219, top, -0.756]);
  turned(basket, gold, origin, [[0, 0], [0.261, 0], [0.282, 0.031], [0.338, 0.425],
    [0.354, 0.568], [0.327, 0.581], [0.309, 0.414], [0.249, 0.041], [0, 0.041]], 96, 24);
  for (const [r, y] of [[0.286, 0.068], [0.296, 0.111], [0.345, 0.494], [0.351, 0.567]]) ring(basket, gold, [0, y, 0], r, 0.016, 'y', 8, 56);
  for (const s of sides) ring(basket, gold, [s * 0.362, 0.449, 0], 0.079, 0.017, 'z');
  return { pos: new THREE.Vector3(0.926, 2.067, 3.217), target: new THREE.Vector3(0, 0.226, 0), radius: 1.254 };
}
// ---------------------------------------------------------------------------
// Studio Stage Controller Factory
// ---------------------------------------------------------------------------

const KLI_ID_ALIASES: Readonly<Record<string, InspectableKliId>> = {
  aron: 'aron_habris',
  ark: 'aron_habris',
  cheruvim: 'solomon_cheruvim',
  paroches: 'double_paroches',
  mizbeach: 'mizbeach_haolah',
  ketores: 'ketores_machtah',
  incense_altar: 'mizbeach_hazahav',
  yam: 'yam_shel_shlomo',
  shemen: 'shemen_hamishchah',
  anointing_oil: 'shemen_hamishchah',
};

/** Resolve an exact vessel ID, shorthand alias (e.g. 'aron' -> 'aron_habris'), or fall back safely to the first valid vessel. */
export function resolveInspectableKliId(rawId: string | null | undefined): InspectableKliId {
  if (rawId) {
    if (INSPECTABLE_KEILIM.some((k) => k.id === rawId)) return rawId as InspectableKliId;
    if (Object.hasOwn(KLI_ID_ALIASES, rawId)) return KLI_ID_ALIASES[rawId]!;
  }
  return INSPECTABLE_KEILIM[0]!.id;
}

function disposeGroupMeshes(group: THREE.Group): void {
  const geos = new Set<THREE.BufferGeometry>();
  group.traverse((node) => {
    if (node instanceof THREE.Mesh && node.geometry) geos.add(node.geometry);
  });
  group.clear();
  for (const g of geos) g.dispose();
}

/**
 * Apply Wave 5 Studio Shittah overrides to extra-service pack vessels (`sacred_measures`, `magrefah`, `kalpi_goralos`)
 * while keeping all geometries/materials strictly `FrontSide`, `TB_NO_POINT_LIGHTS`, and tracked for clean `.dispose()`.
 */
function applyExtraServiceStudioShittah(
  id: InspectableKliId,
  partId: string,
  solids: THREE.Group,
  materials: MaterialLibrary,
  ownedMats: THREE.Material[],
  shittah: StudioShittah,
): void {
  const bronze = materials.corinthianBronze;
  const gold = materials.pureGold;

  if (id === 'sacred_measures' && shittah.sacredLiquidMeasures === 'single_graduated_hin') {
    if (partId === 'liquid_set') {
      disposeGroupMeshes(solids);
      return;
    }
    if (partId === 'hin_vessel') {
      disposeGroupMeshes(solids);
      const CM = 0.01 / AMAH;
      const r = 7.2;
      const h = 28.5;
      const wall = 0.55;
      const R = r + wall;
      const top = 1 + h;
      const hin = at(solids, [0, 0.232, -0.1]);
      hin.scale.setScalar(CM);
      turned(hin, bronze, origin, [
        [0, 0], [R * 0.93, 0], [R + wall * 1.6, 0.15], [R + wall * 1.6, 0.75], [R + wall * 0.4, 1.1], [R, 1.5], [R, top - 1.1],
        [R + wall * 0.9, top - 0.55], [R + wall * 1.1, top - 0.15], [R + wall * 0.5, top], [r + wall * 0.2, top], [r, top - 0.12], [r, 1], [0, 1],
      ], 48);
      ring(hin, gold, [0, top - 0.5, 0], R + wall * 0.95, wall * 0.42, 'y', 8, 48);
      ring(hin, gold, [0, 0.45, 0], R + wall * 1.6, wall * 0.4, 'y', 8, 48);
      for (const turn of [-0.86, Math.PI - 0.86]) {
        const earNode = at(hin, origin);
        earNode.rotation.y = turn;
        tube(earNode, gold, [[0, 1 + h * 0.8, R - 0.1], [0, 1 + h * 0.88, R + h * 0.12], [0, 1 + h * 0.66, R + h * 0.2], [0, 1 + h * 0.42, R + h * 0.13], [0, 1 + h * 0.34, R - 0.05]], 0.44, 24);
      }
      // 3 crisp raised interior + exterior graduation rings (R' Elazar bar Tzadok, Menachos 9:2: lamb 1/4, ram 1/3, bull 1/2 Hin).
      for (const frac of [0.25, 1 / 3, 0.5]) {
        const yMark = 1 + h * frac;
        ring(hin, gold, [0, yMark, 0], r - 0.14, 0.24, 'y', 8, 48);
        ring(hin, gold, [0, yMark, 0], R + 0.16, 0.22, 'y', 8, 48);
      }
      // Vertical golden interior gauge rail uniting the three graduation rings up to the full Hin rim.
      rod(hin, gold, [0, 1.2, -(r - 0.18)], [0, top - 0.3, -(r - 0.18)], 0.22, 0.22, 10);
      batchStudioGroup(solids);
      return;
    }
  }

  if (id === 'magrefah') {
    const form = shittah.magrefahForm ?? 'hundred_sound_organ';
    if (form === 'thousand_sound_pipes') {
      if (partId === 'magrefah_windchest') {
        disposeGroupMeshes(solids);
        const [width, depth, bottom, top, wall] = [1.22, 0.60, 0.07, 0.38, 0.028];
        const cx = -width / 2;
        box(solids, bronze, [cx, bottom + wall / 2, 0], [width, wall, depth], 0.008);
        const chestFrame = at(solids, [cx, 0, 0]);
        frame(chestFrame, bronze, (bottom + top) / 2, width, depth, top - bottom, wall);
        box(solids, bronze, [cx, top, 0], [width + 0.03, 0.026, depth + 0.03], 0.006);
        for (const y of [bottom + 0.022, top - 0.03]) frame(chestFrame, gold, y, width + 0.024, depth + 0.024, 0.018, 0.016);
        for (const sx of sides) {
          for (const sz of sides) {
            turned(solids, bronze, [cx + sx * (width / 2 - 0.08), 0, sz * (depth / 2 - 0.07)],
              [[0, 0], [0.042, 0], [0.046, 0.014], [0.028, 0.032], [0.034, 0.056], [0.048, 0.074], [0, 0.078]], 20);
          }
        }
        const back = at(solids, [0, 0.215, 0]);
        back.rotation.z = 0.16 - Math.PI / 2;
        turned(back, bronze, [0, -0.012, 0], [[0.046, 0], [0.082, 0], [0.08, 0.018], [0.061, 0.034], [0.057, 0.11], [0.065, 0.122], [0.063, 0.14], [0.046, 0.14], [0.046, 0]], 28);
        ring(back, gold, [0, 0.062, 0], 0.06, 0.006, 'y', 8, 28);
        batchStudioGroup(solids);
        return;
      }
      if (partId === 'magrefah_pipes') {
        disposeGroupMeshes(solids);
        // Shmuel (Arachin 10b): 100 stepped sounding pipes arranged in 5 tiered ranks × 20 graduated bronze pipes.
        const top = 0.39;
        for (let rank = 0; rank < 5; rank++) {
          const rz = (rank - 2) * 0.108;
          const rankLift = (4 - rank) * 0.085;
          for (let col = 0; col < 20; col++) {
            const px = -1.16 + col * 0.056;
            const r = 0.021 - col * 0.00032;
            const pipeH = 0.34 + rankLift + (19 - col) * 0.012;
            turned(solids, bronze, [px, top, rz], [
              [r, 0],
              [r, pipeH - 0.016],
              [r + 0.005, pipeH],
              [r - 0.004, pipeH],
              [r - 0.005, pipeH - 0.016],
              [r - 0.005, 0],
            ], 10);
            ring(solids, gold, [px, top + pipeH - 0.006, rz], r + 0.003, 0.0025, 'y', 5, 10);
          }
          box(solids, gold, [-0.61, top + 0.16 + rankLift * 0.45, rz - 0.024], [1.14, 0.012, 0.008], 0.002);
        }
        batchStudioGroup(solids);
        return;
      }
    } else if (form === 'bronze_percussion_shovel') {
      if (partId === 'magrefah_windchest') {
        disposeGroupMeshes(solids);
        // Rashi / Tanna Kamma (Tamid 5:6): heavy cast-bronze flanged ash shovel scoop.
        box(solids, bronze, [-0.52, 0.105, 0], [1.02, 0.044, 0.68], 0.012);
        for (const sz of sides) {
          box(solids, bronze, [-0.50, 0.185, sz * 0.328], [0.98, 0.145, 0.038], 0.01);
          box(solids, gold, [-0.50, 0.258, sz * 0.328], [0.98, 0.016, 0.042], 0.004);
        }
        box(solids, bronze, [-0.015, 0.195, 0], [0.048, 0.17, 0.68], 0.012);
        for (const sz of [-0.22, -0.08, 0.08, 0.22]) {
          oval(solids, gold, [0.012, 0.195, sz], [0.01, 0.014, 0.014], 10);
        }
        const back = at(solids, [0, 0.215, 0]);
        back.rotation.z = 0.16 - Math.PI / 2;
        turned(back, bronze, [0, -0.018, 0], [[0.046, 0], [0.088, 0], [0.084, 0.022], [0.064, 0.04], [0.058, 0.12], [0.066, 0.132], [0.063, 0.146], [0.046, 0.146], [0.046, 0]], 28);
        ring(back, gold, [0, 0.068, 0], 0.062, 0.007, 'y', 8, 28);
        batchStudioGroup(solids);
        return;
      }
      if (partId === 'magrefah_airways') {
        disposeGroupMeshes(solids);
        // Interior cast-bronze reinforcing ribs & ash bolster inside the shovel bed.
        for (const sz of [-0.18, 0, 0.18]) {
          box(solids, bronze, [-0.48, 0.134, sz], [0.88, 0.018, 0.028], 0.005);
        }
        box(solids, gold, [-0.055, 0.155, 0], [0.04, 0.05, 0.60], 0.008);
        batchStudioGroup(solids);
        return;
      }
      if (partId === 'magrefah_pipes') {
        disposeGroupMeshes(solids);
        // Hammered beveled front bronze ash-scoop cutting lip & corner rivets.
        box(solids, bronze, [-1.06, 0.095, 0], [0.10, 0.024, 0.67], 0.006);
        box(solids, gold, [-1.01, 0.115, 0], [0.026, 0.014, 0.66], 0.004);
        for (const sz of [-0.26, 0, 0.26]) {
          oval(solids, gold, [-1.01, 0.124, sz], [0.014, 0.01, 0.014], 10);
        }
        batchStudioGroup(solids);
        return;
      }
    }
  }

  if (id === 'kalpi_goralos' && partId === 'golden_goralos') {
    const mode = shittah.yomKippurGoralosMaterial ?? 'gold_yehoshua_ben_gamla';
    const lotMat = makeNoPointLightStd({
      name: 'goralos-lots',
      color: 0xf2c95c,
      metalness: 0.94,
      roughness: 0.20,
      side: THREE.FrontSide,
    });
    lotMat.userData.goralosLotMat = true;
    ownedMats.push(lotMat);
    solids.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
      if (node.material.transparent || node.material.name === 'Engraved letters') return;
      node.material = lotMat;
      node.userData.goralosLotMat = true;
    });
    setGoralosMaterial(solids, mode);
  }
}

export function createKeilimInspector(
  materials: MaterialLibrary,
  renderer: THREE.WebGLRenderer,
): KeilimInspectorStage {
  const group = new THREE.Group();
  group.name = 'KeilimInspectorStage';

  const prevLocalClipping = renderer.localClippingEnabled;

  // Vertical framing carrier lifted cleanly when a mobile portrait bottom sheet expands
  const stageLiftGroup = new THREE.Group();
  stageLiftGroup.name = 'KeilimStageLift';
  group.add(stageLiftGroup);

  // Turntable & Vessel Root (also carries Three.js r187 WebGPU ClippingGroup contract for cutaway slicing)
  const vesselPivot = new THREE.Group();
  vesselPivot.name = 'KeilimStudioPivot';
  stageLiftGroup.add(vesselPivot);

  // Side-by-side comparison slot (keeps cutaway clipping & part picking isolated to primary vessel)
  const comparePivot = new THREE.Group();
  comparePivot.name = 'KeilimComparePivot';
  comparePivot.visible = false;
  stageLiftGroup.add(comparePivot);

  // Museum-Grade Sanctuary Rotunda Studio Backdrop (0 dynamic PointLights, 3 lightweight draw calls)
  const studioDomeGeo = new THREE.SphereGeometry(62, 32, 20);
  const studioDomeMat = new THREE.ShaderMaterial({
    name: 'keilim-studio-dome',
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -1.0, 1.0);
        // Deep royal sanctuary twilight zenith -> warm candlelit limestone horizon -> rich espresso ground
        vec3 zenith = vec3(0.085, 0.088, 0.135);
        vec3 midVault = vec3(0.185, 0.145, 0.115);
        vec3 horizonGlow = vec3(0.36, 0.265, 0.165);
        vec3 floorDark = vec3(0.075, 0.062, 0.052);
        vec3 col = h >= 0.0
          ? mix(horizonGlow, mix(midVault, zenith, smoothstep(0.14, 0.78, h)), smoothstep(0.0, 0.36, h))
          : mix(horizonGlow * 0.78, floorDark, smoothstep(0.0, 0.28, -h));
        // Soft radial warm gallery spotlight halo around the mid-elevation behind the vessel
        float halo = exp(-pow((h - 0.10) * 4.2, 2.0)) * 0.18;
        col += vec3(0.92, 0.72, 0.36) * halo;
        // Subtle vertical sanctuary vault ribs
        float az = atan(vDir.z, vDir.x);
        float rib = smoothstep(0.88, 1.0, abs(cos(az * 6.0))) * smoothstep(0.05, 0.55, h) * 0.045;
        col += vec3(0.75, 0.62, 0.42) * rib;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const studioDome = new THREE.Mesh(studioDomeGeo, studioDomeMat);
  studioDome.name = 'KeilimStudioDome';
  studioDome.renderOrder = -2;
  group.add(studioDome);

  // Extended Sanctuary Gallery Marble Floor (radially tiled Jerusalem stone fading seamlessly into the horizon)
  const galleryFloorGeo = new THREE.CircleGeometry(40, 64);
  galleryFloorGeo.rotateX(-Math.PI / 2);
  const galleryFloorMat = new THREE.ShaderMaterial({
    name: 'keilim-gallery-floor',
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec2 vXZ;
      void main() {
        vXZ = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vXZ;
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      void main() {
        float r = length(vXZ);
        float fade = 1.0 - smoothstep(5.5, 34.0, r);
        if (fade <= 0.002) discard;
        // Polished dark Jerusalem marble tiles with subtle procedural veining, warm brass-bounce pool & inlay rings
        vec2 grid = abs(fract(vXZ * 0.65 - 0.5) - 0.5) / max(fwidth(vXZ * 0.65), vec2(0.015));
        float line = 1.0 - min(min(grid.x, grid.y), 1.0);
        float n1 = vnoise(vXZ * 0.55);
        float n2 = vnoise(vXZ * 1.45 + vec2(7.3, 3.1));
        float vein = pow(abs(sin(vXZ.x * 0.62 + vXZ.y * 0.41 + n1 * 3.4 + n2 * 1.2)), 14.0);
        float slabTone = (hash21(floor(vXZ * 0.65)) - 0.5) * 0.032;
        float ring1 = smoothstep(0.06, 0.0, abs(r - 4.8));
        float ring2 = smoothstep(0.08, 0.0, abs(r - 11.2));
        float pool = exp(-r * r * 0.042);
        vec3 baseStone = mix(vec3(0.09, 0.076, 0.064), vec3(0.27, 0.21, 0.145), pool) + slabTone;
        baseStone = mix(baseStone, baseStone * vec3(1.28, 1.18, 0.96), vein * 0.38 * (0.35 + 0.65 * pool));
        vec3 col = mix(baseStone, vec3(0.48, 0.37, 0.22), line * 0.24 * (0.4 + 0.6 * pool));
        // Subtle warm overhead brass-bounce rim glow near the plinth edge
        float plinthBounce = exp(-pow((r - 1.45) * 1.2, 2.0)) * 0.11;
        col += vec3(0.86, 0.68, 0.36) * (ring1 * 0.34 + ring2 * 0.18 + plinthBounce);
        gl_FragColor = vec4(col, fade * 0.95);
      }
    `,
  });
  const galleryFloor = new THREE.Mesh(galleryFloorGeo, galleryFloorMat);
  galleryFloor.position.y = -0.128;
  galleryFloor.name = 'KeilimGalleryFloor';
  stageLiftGroup.add(galleryFloor);

  // Distant Sanctuary Treasury Colonnade (12 warm limestone columns with bases, capitals & entablature at r = 24 m)
  const colonnadeGroup = new THREE.Group();
  colonnadeGroup.name = 'KeilimStudioColonnade';
  const colShaftGeo = new THREE.CylinderGeometry(0.42, 0.48, 11.4, 16);
  colShaftGeo.translate(0, 6.2, 0);
  const colCapGeo = new THREE.BoxGeometry(1.36, 0.56, 1.36);
  const colStoneMat = makeNoPointLightStd({
    color: 0x73614d,
    roughness: 0.72,
    metalness: 0.05,
    emissive: 0x261d14,
    emissiveIntensity: 0.44,
  });
  const colInst = new THREE.InstancedMesh(colShaftGeo, colStoneMat, 12);
  const colEndsInst = new THREE.InstancedMesh(colCapGeo, colStoneMat, 24);
  const colDummy = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const cx = Math.cos(a) * 24;
    const cz = Math.sin(a) * 24;
    colDummy.position.set(cx, -0.13, cz);
    colDummy.rotation.set(0, -a, 0);
    colDummy.updateMatrix();
    colInst.setMatrixAt(i, colDummy.matrix);
    // Base plinth + molded capital
    colDummy.position.set(cx, 0.15, cz);
    colDummy.updateMatrix();
    colEndsInst.setMatrixAt(i * 2, colDummy.matrix);
    colDummy.position.set(cx, 12.05, cz);
    colDummy.updateMatrix();
    colEndsInst.setMatrixAt(i * 2 + 1, colDummy.matrix);
  }
  colInst.instanceMatrix.needsUpdate = true;
  colEndsInst.instanceMatrix.needsUpdate = true;
  colonnadeGroup.add(colInst, colEndsInst);

  const architraveGeo = new THREE.TorusGeometry(24, 0.56, 8, 48);
  architraveGeo.rotateX(Math.PI / 2);
  const architrave = new THREE.Mesh(architraveGeo, colStoneMat);
  architrave.position.y = 12.6;
  colonnadeGroup.add(architrave);

  const goldCorniceGeo = new THREE.TorusGeometry(23.45, 0.09, 6, 48);
  goldCorniceGeo.rotateX(Math.PI / 2);
  const plinthTrimMat = makeNoPointLightStd({
    color: 0xd6b05e,
    roughness: 0.32,
    metalness: 0.86,
    emissive: 0x2b1d06,
    emissiveIntensity: 0.22,
  });
  const goldCornice = new THREE.Mesh(goldCorniceGeo, plinthTrimMat);
  goldCornice.position.y = 12.08;
  colonnadeGroup.add(goldCornice);

  // Soft procedural radial contact-AO texture shared by the turntable decal and 12 rotunda column bases.
  const contactAoTex = createContactAoTexture();
  const contactAoGeo = new THREE.PlaneGeometry(1, 1);
  contactAoGeo.rotateX(-Math.PI / 2);

  const colAoMat = new THREE.MeshBasicMaterial({
    map: contactAoTex ?? undefined,
    color: contactAoTex ? 0xffffff : 0x050301,
    transparent: true,
    opacity: 0.34,
    blending: THREE.NormalBlending,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.FrontSide,
  });
  const colAoInst = new THREE.InstancedMesh(contactAoGeo, colAoMat, 12);
  colAoInst.name = 'keilim-column-ao';
  colAoInst.renderOrder = 1;
  colAoInst.visible = Boolean(contactAoTex);
  const colAoDiameter = 1.15 * 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    colDummy.position.set(Math.cos(a) * 24, -0.124, Math.sin(a) * 24);
    colDummy.rotation.set(0, 0, 0);
    colDummy.scale.set(colAoDiameter, 1, colAoDiameter);
    colDummy.updateMatrix();
    colAoInst.setMatrixAt(i, colDummy.matrix);
  }
  colAoInst.instanceMatrix.needsUpdate = true;
  colonnadeGroup.add(colAoInst);
  stageLiftGroup.add(colonnadeGroup);

  // Subtle Warm Jerusalem-Limestone Studio Plinth (not clipped by cutaway!)
  const plinthGroup = new THREE.Group();
  plinthGroup.name = 'KeilimStudioPlinth';
  stageLiftGroup.add(plinthGroup);

  const plinthMat = makeNoPointLightStd({
    color: 0x352c23,
    roughness: 0.54,
    metalness: 0.12,
    emissive: 0x160f09,
    emissiveIntensity: 0.30,
  });
  const plinthGridMat = new THREE.MeshBasicMaterial({
    color: 0xe3c274,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  const plinthDiscGeo = new THREE.CylinderGeometry(1, 1.045, 0.12, 64);
  const plinthDisc = new THREE.Mesh(plinthDiscGeo, plinthMat);
  plinthDisc.position.y = -0.062;
  plinthDisc.receiveShadow = true;
  plinthGroup.add(plinthDisc);

  const plinthRimGeo = new THREE.TorusGeometry(1.0, 0.012, 10, 72);
  plinthRimGeo.rotateX(Math.PI / 2);
  const plinthRim = new THREE.Mesh(plinthRimGeo, plinthTrimMat);
  plinthRim.position.y = -0.004;
  plinthGroup.add(plinthRim);

  // Both rings share a material and a transform: one merged geometry is one draw call instead of two.
  const ringGeos: THREE.BufferGeometry[] = [];
  for (const frac of [0.38, 0.68]) {
    const rGeo = new THREE.RingGeometry(frac - 0.005, frac + 0.005, 64);
    rGeo.rotateX(-Math.PI / 2);
    ringGeos.push(rGeo);
  }
  const plinthRingsGeo = mergeGeometries(ringGeos, false);
  if (plinthRingsGeo) {
    for (const rg of ringGeos) rg.dispose();
    ringGeos.length = 0;
    ringGeos.push(plinthRingsGeo);
    const rMesh = new THREE.Mesh(plinthRingsGeo, plinthGridMat);
    rMesh.position.y = 0.002;
    plinthGroup.add(rMesh);
  } else {
    for (const rGeo of ringGeos) {
      const rMesh = new THREE.Mesh(rGeo, plinthGridMat);
      rMesh.position.y = 0.002;
      plinthGroup.add(rMesh);
    }
  }

  const contactAoMat = new THREE.MeshBasicMaterial({
    map: contactAoTex ?? undefined,
    color: contactAoTex ? 0xffffff : 0x050301,
    transparent: true,
    opacity: 0.46,
    blending: THREE.NormalBlending,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.FrontSide,
  });
  const contactAoMesh = new THREE.Mesh(contactAoGeo, contactAoMat);
  contactAoMesh.name = 'keilim-contact-ao';
  contactAoMesh.position.y = 0.003;
  contactAoMesh.renderOrder = 1;
  contactAoMesh.visible = Boolean(contactAoTex);
  plinthGroup.add(contactAoMesh);

  // Golden Cutaway Section-Frame Guide
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 10);
  const sliceGuideGroup = new THREE.Group();
  sliceGuideGroup.name = 'KeilimCutawayGuide';
  sliceGuideGroup.visible = false;
  group.add(sliceGuideGroup);

  const sliceFrameGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-0.5, -0.5, 0),
    new THREE.Vector3(0.5, -0.5, 0),
    new THREE.Vector3(0.5, 0.5, 0),
    new THREE.Vector3(-0.5, 0.5, 0),
    new THREE.Vector3(-0.5, -0.5, 0),
  ]);
  const sliceFrameMat = new THREE.LineBasicMaterial({
    color: 0xf4c458,
    transparent: true,
    opacity: 0.85,
  });
  const sliceFrameLoop = new THREE.Line(sliceFrameGeo, sliceFrameMat);
  sliceGuideGroup.add(sliceFrameLoop);

  const sliceSheetGeo = new THREE.PlaneGeometry(1, 1);
  const sliceSheetMat = new THREE.MeshBasicMaterial({
    color: 0xf4c458,
    transparent: true,
    opacity: 0.06,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sliceSheet = new THREE.Mesh(sliceSheetGeo, sliceSheetMat);
  sliceGuideGroup.add(sliceSheet);

  // Live Runtime State
  let currentId: InspectableKliId | null = null;
  let compareId: InspectableKliId | null = null;
  let primaryOffsetX = 0;
  let compareRadiusExtra = 0;
  let compareDisplayRef: THREE.Group | null = null;
  let compareDisposers: (() => void)[] = [];
  let compareEffects: AnimatedEffect[] = [];
  let compareAnimatedMats: { update(elapsed: number): void }[] = [];
  let compareOwnedGeos: THREE.BufferGeometry[] = [];
  let compareOwnedMats: THREE.Material[] = [];
  let compareOwnedTex: THREE.Texture[] = [];
  let disposeVesselExtras: (() => void) | undefined;
  let primaryLinkedUnlinks: (() => void)[] = [];
  let parts: PartRuntime[] = [];
  let effects: AnimatedEffect[] = [];
  let animatedMats: { update(elapsed: number): void }[] = [];
  let ownedGeometries: THREE.BufferGeometry[] = [];
  let ownedMaterials: THREE.Material[] = [];
  let ownedTextures: THREE.Texture[] = [];
  let activeEffectObjects = new WeakSet<THREE.Object3D>();

  let targetExplode = 0;
  let currentExplode = 0;
  let cutawayAxis: CutawayAxis = 'off';
  let cutawayNorm = 0.5;
  let cutawayFlip = false;
  let xrayOn = false;
  let turntableOn = false;
  let selectedPartId: string | null = null;
  let vesselReadings: ReadingsUsed = new Map();
  let compareReadings: ReadingsUsed = new Map();
  let editionSeen = shittahEdition;
  let baseCamera: KliCameraPreset | null = null;
  let lastAspect: number | undefined;
  let viewportBottomFraction = pendingBottomFraction;
  let basePlinthRadius = 1.1;
  const contactAoFootprint = { cx: 0, cz: 0, w: 1.0, d: 1.0 };
  const vesselBounds = new THREE.Box3();
  const raycaster = new THREE.Raycaster();
  const ndcVec = new THREE.Vector2();

  const highlightEmissive = new THREE.Color(0x735214);
  const arkLuchosXrayEmissive = new THREE.Color(0x245eb8);
  const arkScrollXrayEmissive = new THREE.Color(0x46361c);

  function registerLinkedClone(src: THREE.Material, rec: ClonedMatRecord, bucket: (() => void)[]): void {
    const spec = src.userData?.linkedMaterialSpec as {
      readonly sourceName: Parameters<MaterialLibrary['linkClone']>[0];
      readonly preserveColor?: boolean;
      readonly preserveRoughness?: boolean;
      readonly colorMultiply?: number;
    } | undefined;
    if (!spec || typeof materials.linkClone !== 'function' || !isStandard(rec.material)) return;
    const unlink = materials.linkClone(spec.sourceName, rec.material, {
      preserveColor: spec.preserveColor,
      preserveRoughness: spec.preserveRoughness,
      onSync: (c, s) => {
        if (spec.colorMultiply !== undefined) {
          c.color.copy(s.color).multiplyScalar(spec.colorMultiply);
        }
        if (rec.origColor) rec.origColor.copy(c.color);
      },
    });
    if (typeof unlink === 'function') bucket.push(unlink);
  }

  function clearCompare(): void {
    const ownsInstances = !(compareId && inPack(EXTRA_SERVICE_KEILIM_IDS, compareId));
    compareId = null;
    primaryOffsetX = 0;
    compareRadiusExtra = 0;
    for (const fn of compareDisposers) fn();
    compareDisposers = [];
    for (const fx of compareEffects) fx.dispose();
    compareEffects = [];
    compareAnimatedMats = [];
    const disposedG = new Set<THREE.BufferGeometry>();
    for (const g of compareOwnedGeos) {
      if (!disposedG.has(g)) { disposedG.add(g); g.dispose(); }
    }
    compareOwnedGeos = [];
    const disposedM = new Set<THREE.Material>();
    for (const m of compareOwnedMats) {
      if (!disposedM.has(m)) { disposedM.add(m); m.dispose(); }
    }
    compareOwnedMats = [];
    const disposedT = new Set<THREE.Texture>();
    for (const t of compareOwnedTex) {
      if (!disposedT.has(t)) { disposedT.add(t); t.dispose(); }
    }
    compareOwnedTex = [];
    comparePivot.traverse((node) => {
      if (ownsInstances && node instanceof THREE.InstancedMesh) node.dispose();
      if ((node instanceof THREE.Mesh || node instanceof THREE.Line || node instanceof THREE.Points) && node.geometry) {
        const g = node.geometry as THREE.BufferGeometry;
        if (!disposedG.has(g)) { disposedG.add(g); g.dispose(); }
      }
    });
    comparePivot.clear();
    comparePivot.position.set(0, 0, 0);
    comparePivot.scale.setScalar(1);
    comparePivot.rotation.set(0, 0, 0);
    comparePivot.visible = false;
  }

  function clearCurrentVessel(): void {
    clearCompare();
    compareDisplayRef = null;
    for (const fn of primaryLinkedUnlinks) fn();
    primaryLinkedUnlinks = [];
    const effectObjs = activeEffectObjects;
    activeEffectObjects = new WeakSet<THREE.Object3D>();
    for (const fx of effects) fx.dispose();
    effects = [];
    animatedMats = [];
    const disposedGeos = new Set<THREE.BufferGeometry>();
    for (const g of ownedGeometries) {
      if (!disposedGeos.has(g)) {
        disposedGeos.add(g);
        g.dispose();
      }
    }
    ownedGeometries = [];
    const disposedMats = new Set<THREE.Material>();
    for (const mat of ownedMaterials) {
      if (!disposedMats.has(mat)) {
        disposedMats.add(mat);
        mat.dispose();
      }
    }
    ownedMaterials = [];
    const disposedTex = new Set<THREE.Texture>();
    for (const tex of ownedTextures) {
      if (!disposedTex.has(tex)) {
        disposedTex.add(tex);
        tex.dispose();
      }
    }
    ownedTextures = [];
    parts = [];
    // Dispose any remaining untracked non-effect geometries and non-service-pack instance buffers
    // so WebGLBindingStates releases all VAOs cleanly across repeated Studio open/close cycles.
    const isServicePack = Boolean(currentId && inPack(EXTRA_SERVICE_KEILIM_IDS, currentId));
    vesselPivot.traverse((node) => {
      if (effectObjs.has(node)) return;
      if (!isServicePack && node instanceof THREE.InstancedMesh) node.dispose();
      if ((node instanceof THREE.Mesh || node instanceof THREE.Line || node instanceof THREE.Points) && node.geometry) {
        const g = node.geometry as THREE.BufferGeometry;
        if (!disposedGeos.has(g)) {
          disposedGeos.add(g);
          g.dispose();
        }
      }
    });
    disposeVesselExtras?.();
    disposeVesselExtras = undefined;
    vesselPivot.clear();
    vesselPivot.rotation.set(0, 0, 0);
    selectedPartId = null;
    baseCamera = null;
  }

  function applyMaterialStates(): void {
    const clipActive = cutawayAxis !== 'off';
    const planes = clipActive ? [clipPlane] : [];
    const hasSelection = selectedPartId !== null;

    for (const part of parts) {
      const isSelected = hasSelection && part.info.id === selectedPartId;
      const layeredWing = part.info.id === 'wing_south' || part.info.id === 'wing_north';
      const nestedArkShell =
        currentId === 'aron_habris' &&
        (part.info.id === 'outer_gold' || part.info.id === 'acacia_core' || part.info.id === 'inner_gold');
      const isArkLuchos = currentId === 'aron_habris' && part.info.id === 'luchos';
      const isArkScroll = currentId === 'aron_habris' && part.info.id === 'sefer_torah';
      for (const rec of part.mats) {
        const mat = rec.material;
        mat.clippingPlanes = planes;

        const isXrayActive = xrayOn && rec.isXrayTarget;
        if (isXrayActive) {
          mat.transparent = true;
          // Stacked feather faces and the triple-nested Ark shells accumulate opacity much faster than a single shell.
          mat.opacity = layeredWing
            ? (isSelected ? 0.14 : 0.07)
            : nestedArkShell
              ? (isSelected ? 0.22 : 0.06)
              : (isSelected ? 0.42 : 0.24);
          mat.depthWrite = false;
          mat.side = (layeredWing || nestedArkShell) ? THREE.FrontSide : THREE.DoubleSide;
        } else {
          mat.transparent = rec.origTransparent;
          mat.opacity = rec.origOpacity;
          mat.depthWrite = rec.origDepthWrite;
          mat.side = clipActive ? THREE.DoubleSide : rec.origSide;
        }

        if (isStandard(mat)) {
          if (rec.origColor) {
            if (hasSelection && !isSelected && !isXrayActive) {
              mat.color.copy(rec.origColor).multiplyScalar(0.56);
            } else {
              mat.color.copy(rec.origColor);
            }
          }
          // Highlight the settings and cloth without washing out the two readings of the letters.
          if (isSelected && !(part.info.id === 'choshen' && mat.name === 'Engraved stones')) {
            mat.emissive.copy(highlightEmissive);
            mat.emissiveIntensity = 0.46;
          } else if (xrayOn && isArkLuchos && mat.metalness < 0.5) {
            mat.emissive.copy(arkLuchosXrayEmissive);
            mat.emissiveIntensity = 0.48;
          } else if (xrayOn && isArkScroll && mat.metalness < 0.5) {
            mat.emissive.copy(arkScrollXrayEmissive);
            mat.emissiveIntensity = 0.3;
          } else if (rec.origEmissive) {
            mat.emissive.copy(rec.origEmissive);
            mat.emissiveIntensity = rec.origEmissiveIntensity ?? 0;
          }
        }

        mat.needsUpdate = true;
      }
    }
  }

  const CUTAWAY_COMPANION_IDS = new Set([
    'tzintzenes_haman',
    'mateh_aharon',
    'argaz_plishtim',
    'shemen_hamishchah_flask',
  ]);

  function recomputeBounds(): void {
    vesselPivot.updateMatrixWorld(true);
    vesselBounds.makeEmpty();
    for (const part of parts) {
      if (currentId === 'aron_habris' && CUTAWAY_COMPANION_IDS.has(part.info.id)) continue;
      vesselBounds.expandByObject(part.root);
    }
    if (vesselBounds.isEmpty()) {
      for (const part of parts) vesselBounds.expandByObject(part.root);
    }
    if (vesselBounds.isEmpty()) {
      vesselBounds.set(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 1.5, 1));
    }
  }

  const fxWorldPos = new THREE.Vector3();

  function syncEffectCutawayVisibility(): void {
    if (cutawayAxis === 'off') {
      for (const fx of effects) fx.object.visible = true;
      return;
    }
    vesselPivot.updateMatrixWorld(true);
    for (const fx of effects) {
      fx.object.getWorldPosition(fxWorldPos);
      fx.object.visible = clipPlane.distanceToPoint(fxWorldPos) >= -0.02;
    }
  }

  function syncCutawayPlane(): void {
    const active = cutawayAxis !== 'off';
    renderer.localClippingEnabled = active;
    Object.assign(vesselPivot, {
      isClippingGroup: true,
      clippingPlanes: [clipPlane],
      enabled: active,
      clipIntersection: false,
      clipShadows: true,
    });
    sliceGuideGroup.visible = active;
    if (!active) {
      syncEffectCutawayVisibility();
      return;
    }

    recomputeBounds();
    const pad = 0.04;
    const min = vesselBounds.min;
    const max = vesselBounds.max;
    const size = vesselBounds.getSize(new THREE.Vector3());
    const center = vesselBounds.getCenter(new THREE.Vector3());
    const sign = cutawayFlip ? 1 : -1;

    if (cutawayAxis === 'x') {
      const coord = THREE.MathUtils.lerp(min.x - pad, max.x + pad, cutawayNorm);
      clipPlane.set(new THREE.Vector3(sign, 0, 0), -sign * coord);
      sliceGuideGroup.position.set(coord, center.y, center.z);
      sliceGuideGroup.rotation.set(0, Math.PI / 2, 0);
      sliceGuideGroup.scale.set(Math.max(0.6, size.z + 0.35), Math.max(0.6, size.y + 0.35), 1);
    } else if (cutawayAxis === 'y') {
      // Nudge exact mid-height (50%) slightly off horizontal masonry seams (e.g. Mizbeach binder layers) to avoid z-fighting.
      const yNorm = Math.abs(cutawayNorm - 0.5) < 0.004
        ? cutawayNorm + (currentId === 'mizbeach_haolah' ? 0.06 : 0.011)
        : cutawayNorm;
      const coord = THREE.MathUtils.lerp(min.y - pad, max.y + pad, yNorm);
      clipPlane.set(new THREE.Vector3(0, sign, 0), -sign * coord);
      sliceGuideGroup.position.set(center.x, coord, center.z);
      sliceGuideGroup.rotation.set(Math.PI / 2, 0, 0);
      sliceGuideGroup.scale.set(Math.max(0.6, size.x + 0.35), Math.max(0.6, size.z + 0.35), 1);
    } else {
      const coord = THREE.MathUtils.lerp(min.z - pad, max.z + pad, cutawayNorm);
      clipPlane.set(new THREE.Vector3(0, 0, sign), -sign * coord);
      sliceGuideGroup.position.set(center.x, center.y, coord);
      sliceGuideGroup.rotation.set(0, 0, 0);
      sliceGuideGroup.scale.set(Math.max(0.6, size.x + 0.35), Math.max(0.6, size.y + 0.35), 1);
    }
    // Custom shader flames/incense do not participate in Three.js clipping planes across WebGL+TSL parity.
    syncEffectCutawayVisibility();
  }

  function updateContactAoFootprint(): void {
    vesselPivot.updateMatrixWorld(true);
    const groundBox = new THREE.Box3();
    const meshBox = new THREE.Box3();
    vesselPivot.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || !node.visible || activeEffectObjects.has(node)) return;
      meshBox.setFromObject(node);
      if (meshBox.isEmpty()) return;
      if (meshBox.min.y - stageLiftGroup.position.y <= 0.25) {
        groundBox.union(meshBox);
      }
    });
    let minX: number;
    let maxX: number;
    let minZ: number;
    let maxZ: number;
    if (!groundBox.isEmpty()) {
      minX = groundBox.min.x;
      maxX = groundBox.max.x;
      minZ = groundBox.min.z;
      maxZ = groundBox.max.z;
    } else {
      const cx = (vesselBounds.min.x + vesselBounds.max.x) * 0.5;
      const cz = (vesselBounds.min.z + vesselBounds.max.z) * 0.5;
      const hx = (vesselBounds.max.x - vesselBounds.min.x) * 0.5 * 0.95;
      const hz = (vesselBounds.max.z - vesselBounds.min.z) * 0.5 * 0.95;
      minX = cx - hx;
      maxX = cx + hx;
      minZ = cz - hz;
      maxZ = cz + hz;
    }
    const maxSpan = basePlinthRadius * 1.92;
    const minSpan = Math.max(0.28, basePlinthRadius * 0.22);
    contactAoFootprint.w = THREE.MathUtils.clamp((maxX - minX) * 1.28, minSpan, maxSpan);
    contactAoFootprint.d = THREE.MathUtils.clamp((maxZ - minZ) * 1.28, minSpan, maxSpan);
    contactAoFootprint.cx = THREE.MathUtils.clamp((minX + maxX) * 0.5, -basePlinthRadius * 0.45, basePlinthRadius * 0.45);
    contactAoFootprint.cz = THREE.MathUtils.clamp((minZ + maxZ) * 0.5, -basePlinthRadius * 0.45, basePlinthRadius * 0.45);
  }

  function smoothPhase(a: number, b: number, t: number): number {
    const u = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);
    return u * u * (3 - 2 * u);
  }

  function partExplodeOffset(kliId: InspectableKliId | null, part: PartRuntime, factor: number): Vec3 {
    const [dx, dy, dz] = part.info.explodeOffset;
    if (factor <= 0) return [0, 0, 0];
    if (factor >= 1) return [dx, dy, dz];
    if (kliId === 'shulchan') {
      // 4-phase physical disassembly with 0 solid crossings at every 1% step (t = 0.01..1.00):
      // Phase 1 [0.00..0.25]: Senifim unclamp N/S off reed ends & Bazichim lift straight +Y clear of Misgeres/loaves.
      // Phase 2 [0.25..0.55]: Senifim slide right (+X) clear of frame & poles; Bazichim glide forward (+Z) to final pose.
      // Phase 3 [0.55..0.80]: Kanim slide straight back (-Z) out of loaf slots; Senifim close spread & settle at [1.315, 0, 0.42].
      // Phase 4 [0.80..1.00]: Lechem HaPanim lift straight +Y; Kanim swing left (-X) & up (+Y) to [-0.94, 0.44, -0.48].
      switch (part.info.id) {
        case 'bazichim': {
          const pUp = smoothPhase(0.0, 0.25, factor);
          const pFwd = smoothPhase(0.25, 0.55, factor);
          return [dx * pFwd, dy * pUp, dz * pFwd];
        }
        case 'senifim': {
          const pRight = smoothPhase(0.25, 0.55, factor);
          const pSettle = smoothPhase(0.55, 0.80, factor);
          return [dx * pRight, dy * pSettle, dz * pSettle];
        }
        case 'kanim': {
          const pBack = smoothPhase(0.55, 0.78, factor);
          const pLeft = smoothPhase(0.78, 0.92, factor);
          const pReturnZ = smoothPhase(0.92, 1.0, factor);
          const pUp = smoothPhase(0.78, 1.0, factor);
          const zBack = -0.74;
          const curZ = pBack * zBack + pReturnZ * (dz - zBack);
          return [dx * pLeft, dy * pUp, curZ];
        }
        case 'lechem_hapanim': {
          const pLift = smoothPhase(0.80, 1.0, factor);
          return [dx * pLift, dy * pLift, dz * pLift];
        }
      }
    }
    if (kliId === 'mizbeach_haolah' && part.info.id === 'tapuach') {
      // Lift Tapuach ash & pyre logs cleanly ahead of maarachah_karnos (+0.72) from t = 0.01 onward.
      const lead = 0.72 * factor + (dy - 0.72) * (1 - Math.pow(1 - factor, 8));
      return [dx * factor, lead, dz * factor];
    }
    return [dx * factor, dy * factor, dz * factor];
  }

  function applyExplodePositions(factor: number): void {
    const senifSpreadAmos = currentId === 'shulchan'
      ? (smoothPhase(0.0, 0.25, factor) - smoothPhase(0.55, 0.80, factor)) * 0.82
      : 0;
    for (const part of parts) {
      const [dx, dy, dz] = partExplodeOffset(currentId, part, factor);
      part.root.position.set(primaryOffsetX + dx, dy, dz);
      if (currentId === 'shulchan' && part.info.id === 'senifim') {
        const north = part.amosGroup.getObjectByName('senifim_north');
        const south = part.amosGroup.getObjectByName('senifim_south');
        if (north) north.position.z = -senifSpreadAmos;
        if (south) south.position.z = senifSpreadAmos;
      }
    }
    if (compareDisplayRef) compareDisplayRef.position.x = primaryOffsetX;
    const plinthScale = (basePlinthRadius + compareRadiusExtra) * (1 + factor * 0.22);
    plinthGroup.scale.set(plinthScale, 1, plinthScale);
    contactAoMat.opacity = compareId ? 0.28 : 0.46 * (1 - 0.58 * factor);
    contactAoMesh.position.set(contactAoFootprint.cx / plinthScale, 0.003, contactAoFootprint.cz / plinthScale);
    contactAoMesh.scale.set(contactAoFootprint.w / plinthScale, 1, contactAoFootprint.d / plinthScale);
  }

  function getViewportMetrics(): { vh: number; topFrac: number; openFrac: number } {
    const vh = renderer.domElement?.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 844);
    const headerPx = vh < 500 ? STUDIO_LANDSCAPE_HEADER_PX : STUDIO_HEADER_PX;
    const topFrac = THREE.MathUtils.clamp(headerPx / Math.max(1, vh), 0.12, 0.26);
    const openFrac = THREE.MathUtils.clamp(1 - topFrac - viewportBottomFraction, 0.26, 1);
    return { vh, topFrac, openFrac };
  }

  function getMaxExplodeUp(): number {
    if (parts.length === 0) return 0.9;
    let maxUp = 0;
    for (const p of parts) {
      maxUp = Math.max(maxUp, p.info.explodeOffset[1]);
    }
    return maxUp;
  }

  function getCameraPreset(aspect?: number, explodeFactor?: number): KliCameraPreset {
    if (aspect !== undefined && Number.isFinite(aspect) && aspect > 0) {
      lastAspect = aspect;
    }
    const base = baseCamera ?? {
      pos: new THREE.Vector3(3.2, 2.0, 3.2),
      target: new THREE.Vector3(0, 0.9, 0),
      radius: 2.0,
    };

    const effAspect = aspect !== undefined && Number.isFinite(aspect) && aspect > 0 ? aspect : lastAspect;
    const exp = clamp01(explodeFactor ?? targetExplode);

    const target = base.target.clone();
    const offset = base.pos.clone().sub(base.target);

    // Scale distance cleanly on narrow portrait screens so wide vessels (Aron poles,
    // Menorah branches, Kiyor Muchni, Mizbeach HaOlah) never crop horizontally.
    // The taller mannequin needs much less horizontal clearance than the wide stands.
    // Leave a margin around both sealings, the second inscribed face of the
    // ossuary and the edges of the Greek tablet even on a 19.5:9 phone.
    const wideFind = currentId === 'simon_builder_ossuary' || currentId === 'first_temple_officials_bullae'
      || currentId === 'theodotus_inscription';
    const portraitWidth =
      currentId === 'bigdei_kehunah' ? 0.4 + 0.14 * exp
      : wideFind ? 0.84
      : currentId === 'aron_habris' ? 0.62
      : currentId === 'chatzotzros_instruments' || currentId === 'ketores_machtah' ? 0.64
      : currentId === 'yam_shel_shlomo' ? 0.72
      : 0.74;
    const aspectScale = effAspect !== undefined && effAspect < 0.9
      ? THREE.MathUtils.clamp(portraitWidth / Math.max(0.4, effAspect), 1, wideFind || currentId === 'givon_jar_handle' ? 2.1 : 1.48)
      : 1;

    // Pull back and lift aim slightly as parts expand outward & upward during Exploded View.
    const maxUp = getMaxExplodeUp();
    let maxHoriz = 0.45;
    if (parts.length > 0) {
      maxHoriz = 0;
      for (const p of parts) {
        maxHoriz = Math.max(maxHoriz, Math.hypot(p.info.explodeOffset[0], p.info.explodeOffset[2]));
      }
    }
    const explodeScale = 1 + exp * (0.22 + Math.min(0.14, maxHoriz * 0.1));

    // The pack presets frame the full canvas. Reserve space for both navigation
    // rows and the side panels, especially for handles and outlying display pieces.
    const packed = currentId && !Object.hasOwn(PARTS_BY_KLI, currentId);
    const portrait = effAspect !== undefined && effAspect < 0.9;
    const clearance =
      currentId === 'magrefah' ? 1.53
      : currentId === 'double_paroches' ? (portrait ? 1.18 : 1.32)
      : currentId === 'kalpi_goralos' || currentId === 'mizbeach_haolah' ? 1.32
      : packed && !portrait ? 1.22
      : packed ? 1.08
      : 1;
    if (packed && !portrait) target.y += offset.length() * 0.056;

    const { vh: canvasHeight, openFrac } = getViewportMetrics();
    const sheetZoom = viewportBottomFraction > 0.05
      ? THREE.MathUtils.clamp((0.76 + exp * 0.16) / openFrac, 1, 1.95)
      : 1;
    offset.multiplyScalar(aspectScale * explodeScale * clearance * sheetZoom);
    // On a short screen (a 1024 × 640 window, say) the Studio header covers about 190 px at the top of the canvas.
    // Stand back a little and aim above the vessel, so that it sits in the part below the header: the seven lamps of the
    // Menorah and the horns and hearth of the Golden Altar are then clear of it.
    if (viewportBottomFraction <= 0.05 && canvasHeight > 0 && canvasHeight < STUDIO_SHORT_SCREEN) {
      const isCompactLandscape = canvasHeight < 500;
      const topCovered = Math.min(0.42, (isCompactLandscape ? STUDIO_LANDSCAPE_HEADER_PX : STUDIO_HEADER_PX) / canvasHeight);
      const bottomCovered = isCompactLandscape ? Math.min(0.24, STUDIO_LANDSCAPE_DOCK_PX / canvasHeight) : 0;
      offset.multiplyScalar(1 + 0.55 * (topCovered + bottomCovered));
      // The view is 42 degrees tall, so the canvas shows 2 tan 21° = 0.77 of the distance. Shift aim to centre the vessel between header and dock.
      target.y += 0.5 * (topCovered - bottomCovered) * 0.77 * offset.length();
    }
    if (currentId === 'aron_habris' && !compareId && parts.length > 0) {
      // Unified closed-form 8-corner projected-box camera fit across ALL t in [0, 1] (zero jump at t = 0.01),
      // centering the Aron stack strictly inside the open viewport band above the mobile dock & below the header
      // across desktop (1280×800) and mobile portrait (390×844) for both Rashi long-pole and Ramban short-pole variants.
      const savedYaw = vesselPivot.rotation.y;
      if (savedYaw !== 0) vesselPivot.rotation.y = 0;
      vesselPivot.updateMatrixWorld(true);
      const liftY = stageLiftGroup.position.y;
      const stackBox = new THREE.Box3();
      const partBox = new THREE.Box3();
      for (const p of parts) {
        partBox.setFromObject(p.root);
        if (partBox.isEmpty()) continue;
        const [dx, dy, dz] = partExplodeOffset(currentId, p, exp);
        partBox.translate(new THREE.Vector3(
          primaryOffsetX + dx - p.root.position.x,
          dy - p.root.position.y - liftY,
          dz - p.root.position.z,
        ));
        stackBox.union(partBox);
      }
      if (savedYaw !== 0) {
        vesselPivot.rotation.y = savedYaw;
        vesselPivot.updateMatrixWorld(true);
      }
      if (!stackBox.isEmpty()) {
        const stackCenter = stackBox.getCenter(new THREE.Vector3());
        const baseVec = base.pos.clone().sub(base.target);
        const baseDist = baseVec.length();
        const baseDir = baseVec.normalize();
        // Same horizontal azimuth as baseDir (55.8°), lowering elevation smoothly as the vertical stack grows.
        const tallDir = new THREE.Vector3(1, 0.20, 0.68).normalize();
        const viewDir = baseDir.clone().lerp(tallDir, exp).normalize();
        const worldUp = new THREE.Vector3(0, 1, 0);
        const camRight = new THREE.Vector3().crossVectors(worldUp, viewDir).normalize();
        const camUp = new THREE.Vector3().crossVectors(viewDir, camRight).normalize();
        const fitAspect = effAspect !== undefined && effAspect > 0 ? effAspect : 1.6;
        const { topFrac } = getViewportMetrics();
        const effTopFrac = Math.max(topFrac, 0.225);
        const visTop = 1 - 2 * effTopFrac - 0.04;
        const visBot = -1 + 2 * viewportBottomFraction + (viewportBottomFraction > 0.05 ? 0.04 : 0.08);
        const ndcMid = 0.5 * (visBot + visTop);
        const halfNdcY = Math.max(0.18, 0.5 * (visTop - visBot));
        const maxNdcX = portrait ? 0.88 : 0.80;
        const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(21));
        const corner = new THREE.Vector3();
        let reqDist = baseDist;
        for (const cx of [stackBox.min.x, stackBox.max.x]) {
          for (const cy of [stackBox.min.y, stackBox.max.y]) {
            for (const cz of [stackBox.min.z, stackBox.max.z]) {
              corner.set(cx - stackCenter.x, cy - stackCenter.y, cz - stackCenter.z);
              const px = Math.abs(corner.dot(camRight));
              const py = corner.dot(camUp);
              const pz = corner.dot(viewDir);
              const dX = pz + px / (maxNdcX * fitAspect * tanHalfFov);
              const dTop = (py / tanHalfFov + visTop * pz) / halfNdcY;
              const dBot = (-py / tanHalfFov - visBot * pz) / halfNdcY;
              const dCorner = 1.03 * Math.max(dX, dTop, dBot);
              if (dCorner > reqDist) reqDist = dCorner;
            }
          }
        }
        const fitDist = THREE.MathUtils.clamp(reqDist, baseDist, 17.4);
        // Shift camera aim along camUp (orthogonal to viewDir) to center stackCenter exactly at ndcMid.
        const camTarget = stackCenter.clone().addScaledVector(camUp, -ndcMid * fitDist * tanHalfFov);
        const stackRadius = stackBox.getSize(new THREE.Vector3()).length() * 0.5;
        return {
          pos: camTarget.clone().addScaledVector(viewDir, fitDist),
          target: camTarget,
          radius: Math.max(base.radius, stackRadius),
        };
      }
    }
    if (exp > 0) {
      target.y += exp * maxUp * 0.34;
      offset.y += exp * maxUp * 0.12;
      if (!compareId && (currentId === 'shulchan' || currentId === 'mishkan_bronze_altar')) {
        const extraZoom = currentId === 'mishkan_bronze_altar' ? 1.24 : 1.12;
        offset.multiplyScalar(1 + exp * (extraZoom - 1));
        target.y += exp * (currentId === 'mishkan_bronze_altar' ? 0.48 : 0.28);
      }
    }
    if (compareId) {
      offset.multiplyScalar(1.45);
      target.x = 0;
    }

    return {
      pos: target.clone().add(offset),
      target,
      radius: (base.radius + compareRadiusExtra) * explodeScale,
    };
  }

  function pickPart(ndcX: number, ndcY: number, camera: THREE.Camera): string | null {
    if (!currentId || parts.length === 0) return null;
    vesselPivot.updateMatrixWorld(true);
    ndcVec.set(ndcX, ndcY);
    raycaster.setFromCamera(ndcVec, camera);

    const hits = raycaster.intersectObjects(vesselPivot.children, true);
    const clipActive = cutawayAxis !== 'off';
    let shellFallbackId: string | null = null;

    for (const hit of hits) {
      if (!(hit.object instanceof THREE.Mesh) || !hit.object.visible) continue;
      if (clipActive && clipPlane.distanceToPoint(hit.point) < -1e-3) continue;

      let cur: THREE.Object3D | null = hit.object;
      let matchedPart: PartRuntime | undefined;
      while (cur && cur !== vesselPivot) {
        if (cur.name.startsWith('kli-part-')) {
          const partId = cur.name.slice('kli-part-'.length);
          matchedPart = parts.find((p) => p.info.id === partId);
          if (matchedPart) break;
        }
        cur = cur.parent;
      }
      if (!matchedPart) continue;

      // In X-Ray mode, allow tapping straight through translucent outer shells onto inner parts
      // (Luchos, Acacia core, Sefer Torah, water), falling back to the shell if nothing inner is hit.
      if (xrayOn && matchedPart.info.xrayShell) {
        if (!shellFallbackId) shellFallbackId = matchedPart.info.id;
        continue;
      }
      return matchedPart.info.id;
    }

    return shellFallbackId;
  }

  function noteReadings<T>(used: ReadingsUsed, build: () => T): T {
    readingsUsed = used;
    try {
      return build();
    } finally {
      readingsUsed = null;
    }
  }

  function upToDate(used: ReadingsUsed): boolean {
    const now = shittahInForce();
    return [...used].every(([key, value]) => now[key] === value);
  }

  function load(rawId: InspectableKliId, aspect?: number): KliInspectionState {
    vesselReadings = new Map();
    return noteReadings(vesselReadings, () => buildPrimary(rawId, aspect));
  }

  function buildPrimary(rawId: InspectableKliId, aspect?: number): KliInspectionState {
    const id = resolveInspectableKliId(rawId);
    if (id !== rawId) {
      console.warn(`[keilimInspector] Unknown or aliased kli id "${String(rawId)}" resolved to "${id}"`);
    }
    clearCurrentVessel();
    currentId = id;
    if (aspect !== undefined && Number.isFinite(aspect) && aspect > 0) {
      lastAspect = aspect;
    }
    targetExplode = 0;
    currentExplode = 0;
    cutawayAxis = 'off';
    cutawayNorm = 0.5;
    cutawayFlip = false;
    xrayOn = false;
    selectedPartId = null;
    renderer.localClippingEnabled = false;
    (vesselPivot as unknown as { enabled?: boolean }).enabled = false;
    sliceGuideGroup.visible = false;

    const unitScale =
      id === 'mizbeach_haolah' ? AMAH * 0.145
      : id === 'yam_shel_shlomo' ? AMAH * 0.42
      : id === 'solomon_cheruvim' ? AMAH * 0.22
      : AMAH;
    const display = new THREE.Group();
    display.scale.setScalar(unitScale);
    const ctx: VesselBuildContext = {
      display,
      finish(params) {
        const material = makeNoPointLightStd(params);
        ownedMaterials.push(material);
        return material;
      },
      materials,
      unitScale,
      parts,
      effects,
      animatedMats,
      ownedTextures,
      addPart(info) {
        const root = new THREE.Group();
        root.name = `kli-part-${info.id}`;
        const amosGroup = new THREE.Group();
        amosGroup.scale.setScalar(unitScale);
        root.add(amosGroup);
        vesselPivot.add(root);
        parts.push({ info, root, amosGroup, mats: [] });
        return { root, amosGroup };
      },
      ownTexture(tex) {
        ownedTextures.push(tex);
        return tex;
      },
    };

    let rawCamera: KliCameraPreset;
    switch (id) {
      case 'yam_shel_shlomo':
        rawCamera = buildYamShelShlomo(ctx);
        break;
      case 'bigdei_kehunah':
        rawCamera = buildBigdeiKehunah(ctx);
        break;
      case 'chatzotzros_instruments':
        rawCamera = buildInstruments(ctx);
        break;
      case 'ketores_machtah':
        rawCamera = buildKetoresTools(ctx);
        break;
      case 'aron_habris':
        rawCamera = buildAronHaBris(ctx);
        break;
      case 'solomon_cheruvim':
        rawCamera = buildSolomonCheruv(ctx);
        break;
      case 'menorah':
        rawCamera = buildMenorah(ctx);
        break;
      case 'shulchan':
        rawCamera = buildShulchan(ctx);
        break;
      case 'mizbeach_hazahav':
        rawCamera = buildMizbeachHaZahav(ctx);
        break;
      case 'kiyor':
        rawCamera = buildKiyor(ctx);
        break;
      case 'mizbeach_haolah':
        rawCamera = buildMizbeachHaOlah(ctx);
        break;
      default: {
        // Each pack supplies a metre-space shell around its already scaled solids.
        // Explode moves the shell, while material isolation visits only its solids.
        const repeatedCurtains = new Set<THREE.MeshStandardMaterial>();
        const registerPart = (info: KliPartInfo, root: THREE.Object3D) => {
          const solids = root.children[0];
          if (!(root instanceof THREE.Group) || !(solids instanceof THREE.Group)) {
            throw new Error(`Missing studio part group for ${id}.${info.id}`);
          }
          if (id === 'double_paroches' && (info.id === 'outer_paroches' || info.id === 'inner_paroches')) {
            solids.traverse((node) => {
              if (!(node instanceof THREE.Mesh) || !node.material.name?.startsWith('Woven Paroches · ')) return;
              const fabric = node.material;
              if (!isStandard(fabric) || !fabric.map?.image) return;
              const { width, height } = fabric.map.image as { width: number; height: number };
              // The square photo needs two tiers. The procedural fallback already has a 1:2 aspect.
              const tiers = Math.max(1, Math.round(2 * width / height));
              if (!(tiers > 1)) return;
              const uv = node.geometry.getAttribute('uv');
              for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * tiers);
              if (repeatedCurtains.has(fabric)) return;
              repeatedCurtains.add(fabric);
              const textureCopies = new Map<THREE.Texture, THREE.Texture>();
              for (const slot of ['map', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'aoMap'] as const) {
                const original = fabric[slot];
                if (!original) continue;
                let repeated = textureCopies.get(original);
                if (!repeated) {
                  repeated = ctx.ownTexture(original.clone());
                  repeated.wrapT = THREE.RepeatWrapping;
                  repeated.needsUpdate = true;
                  textureCopies.set(original, repeated);
                }
                fabric[slot] = repeated;
              }
            });
          }
          if (id === 'kalpi_goralos' && info.id === 'kalpi_collar') {
            let liftedCollarWood: THREE.MeshStandardMaterial | null = null;
            solids.traverse((node) => {
              if (!(node instanceof THREE.Mesh) || Array.isArray(node.material) || !isStandard(node.material)) return;
              if (node.material.name !== 'Dark wood') return;
              if (!liftedCollarWood) {
                const orig = node.material;
                const copy = orig.clone();
                copy.onBeforeCompile = orig.onBeforeCompile;
                copy.customProgramCacheKey = orig.customProgramCacheKey;
                copy.userData = { ...orig.userData };
                copy.defines = { ...orig.defines, TB_NO_POINT_LIGHTS: '' };
                copy.color.setHex(0xb89060);
                ownedMaterials.push(copy);
                liftedCollarWood = copy;
              }
              node.material = liftedCollarWood;
            });
          }
          applyExtraServiceStudioShittah(id, info.id, solids, materials, ownedMaterials, studioShittah());
          parts.push({ info, root, amosGroup: solids, mats: [] });
        };
        const addEffect = (fx: AnimatedEffect) => effects.push(fx);
        const vessel = inPack(EXTRA_ARCH_KEILIM_IDS, id)
          ? buildExtraArchVessel(id, materials, registerPart, addEffect)
          : inPack(EXTRA_SERVICE_KEILIM_IDS, id)
            ? buildExtraServiceVessel(id, materials, registerPart, addEffect)
            : inPack(EXTRA_SPECIALIST_KEILIM_IDS, id)
              ? buildExtraSpecialistVessel(id, materials, registerPart, addEffect, { lechemShape: studioShittah().lechemShape })
              : buildArchaeologyArtifact(id, materials, registerPart, addEffect);
        if (!vessel) {
          console.warn(`[keilimInspector] Pack builder returned no vessel for "${id}"; falling back to aron_habris`);
          currentId = 'aron_habris';
          rawCamera = buildAronHaBris(ctx);
          break;
        }
        vesselPivot.add(vessel.root);
        disposeVesselExtras = vessel.disposeExtras;
        rawCamera = {
          pos: new THREE.Vector3(...vessel.defaultCamera),
          target: new THREE.Vector3(...vessel.defaultTarget),
          radius: vessel.radius,
        };
      }
    }
    // Display furniture stays on the turntable when the individual tools lift away.
    if (display.children.length) {
      batchStudioGroup(display);
      const displayMatMap = new Map<THREE.Material, THREE.Material>();
      display.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          ownedGeometries.push(node.geometry);
          node.castShadow = false;
          const hasVC = Boolean(node.geometry?.getAttribute('color'));
          let cloned = displayMatMap.get(node.material);
          if (!cloned) {
            cloned = cloneIsolatedMaterial(node.material, false, hasVC, true).material;
            displayMatMap.set(node.material, cloned);
            if (!isShaderDriven(cloned)) ownedMaterials.push(cloned);
          }
          node.material = cloned;
        }
      });
      vesselPivot.add(display);
      compareDisplayRef = display;
    }
    baseCamera = {
      pos: rawCamera.pos.clone(),
      target: rawCamera.target.clone(),
      radius: rawCamera.radius,
    };

    // Isolate materials per part and register all geometries & materials for clean disposal.
    // Architectural water and fire effects can be nested inside a scaled group.
    // Their update and disposal callbacks retain the original meshes and shaders.
    const effectObjects = new WeakSet<THREE.Object3D>();
    for (const effect of effects) effect.object.traverse((node) => effectObjects.add(node));
    activeEffectObjects = effectObjects;
    for (const part of parts) {
      const staticAssembly = part.amosGroup.userData.batchStatic === true;
      const frontOnly = staticAssembly && part.amosGroup.userData.keepSides !== true;
      if (staticAssembly) batchStudioGroup(part.amosGroup);
      const partMap = new Map<THREE.Material, ClonedMatRecord>();

      part.amosGroup.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh) || effectObjects.has(obj)) return;
        if (obj.geometry) ownedGeometries.push(obj.geometry);
        obj.castShadow = false;
        obj.receiveShadow = true;

        const isXrayTarget = Boolean(part.info.xrayShell) && !obj.userData.noXray;
        const hasVC = Boolean(obj.geometry?.getAttribute('color'));
        const swap = (src: THREE.Material): THREE.Material => {
          // Key by (src, isXrayTarget, hasVC) so vertex-colored and plain meshes never clash.
          if ((!isXrayTarget && part.info.xrayShell) || (src.vertexColors && !hasVC)) {
            const rec = cloneIsolatedMaterial(src, isXrayTarget, hasVC, frontOnly);
            registerLinkedClone(src, rec, primaryLinkedUnlinks);
            part.mats.push(rec);
            if (!isShaderDriven(rec.material)) ownedMaterials.push(rec.material);
            return rec.material;
          }
          let rec = partMap.get(src);
          if (!rec) {
            rec = cloneIsolatedMaterial(src, isXrayTarget, hasVC, frontOnly);
            registerLinkedClone(src, rec, primaryLinkedUnlinks);
            partMap.set(src, rec);
            part.mats.push(rec);
            if (!isShaderDriven(rec.material)) ownedMaterials.push(rec.material);
          }
          return rec.material;
        };

        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map(swap);
        } else if (obj.material) {
          obj.material = swap(obj.material);
        }
      });
    }

    // Also own animated shader materials (water) for disposal
    for (const am of animatedMats) {
      if (am instanceof THREE.Material && !ownedMaterials.includes(am)) {
        ownedMaterials.push(am);
      }
    }

    // Scale studio plinth gracefully to vessel footprint
    basePlinthRadius = Math.max(1.1, rawCamera.radius * 0.96);
    plinthGroup.scale.set(basePlinthRadius, 1, basePlinthRadius);

    applyExplodePositions(0);
    syncStageLift();
    recomputeBounds();
    updateContactAoFootprint();
    applyExplodePositions(0);
    applyMaterialStates();

    const camera = getCameraPreset(aspect, 0);
    return {
      kli: cardOf(currentId),
      camera,
      parts: parts.map(({ info }) => info),
    };
  }

  function setCompare(rawSecondaryId: InspectableKliId | null, aspect?: number): KliCameraPreset | null {
    compareReadings = new Map();
    return noteReadings(compareReadings, () => buildCompare(rawSecondaryId, aspect));
  }

  function buildCompare(rawSecondaryId: InspectableKliId | null, aspect?: number): KliCameraPreset | null {
    if (!currentId) return null;
    if (aspect !== undefined && Number.isFinite(aspect) && aspect > 0) lastAspect = aspect;
    if (!rawSecondaryId) {
      clearCompare();
      applyExplodePositions(currentExplode);
      recomputeBounds();
      return getCameraPreset(aspect, currentExplode);
    }
    const secId = resolveInspectableKliId(rawSecondaryId);
    if (secId === currentId) {
      clearCompare();
      applyExplodePositions(currentExplode);
      return getCameraPreset(aspect, currentExplode);
    }
    clearCompare();
    // Temporarily reset primary offset so bounds measure the centered primary vessel.
    primaryOffsetX = 0;
    applyExplodePositions(0);
    recomputeBounds();
    const priSize = vesselBounds.getSize(new THREE.Vector3());
    const priHeight = Math.max(0.25, priSize.y);
    const priWidth = Math.max(0.25, priSize.x);
    const priMinY = Number.isFinite(vesselBounds.min.y) ? vesselBounds.min.y : 0;

    // Build secondary specimen inside comparePivot with isolated disposal tracking.
    const secWrap = new THREE.Group();
    const secUnitScale =
      secId === 'mizbeach_haolah' ? AMAH * 0.145
      : secId === 'yam_shel_shlomo' ? AMAH * 0.42
      : secId === 'solomon_cheruvim' ? AMAH * 0.22
      : AMAH;
    const secDisplay = new THREE.Group();
    secDisplay.scale.setScalar(secUnitScale);
    const secParts: PartRuntime[] = [];
    const secCtx: VesselBuildContext = {
      display: secDisplay,
      finish(params) {
        const material = makeNoPointLightStd(params);
        compareOwnedMats.push(material);
        return material;
      },
      materials,
      unitScale: secUnitScale,
      parts: secParts,
      effects: compareEffects,
      animatedMats: compareAnimatedMats,
      ownedTextures: compareOwnedTex,
      addPart(info) {
        const root = new THREE.Group();
        const amosGroup = new THREE.Group();
        amosGroup.scale.setScalar(secUnitScale);
        root.add(amosGroup);
        secWrap.add(root);
        secParts.push({ info, root, amosGroup, mats: [] });
        return { root, amosGroup };
      },
      ownTexture(tex) {
        compareOwnedTex.push(tex);
        return tex;
      },
    };
    const isCore = (
      secId === 'yam_shel_shlomo' || secId === 'bigdei_kehunah' || secId === 'chatzotzros_instruments'
      || secId === 'ketores_machtah' || secId === 'aron_habris' || secId === 'solomon_cheruvim'
      || secId === 'menorah' || secId === 'shulchan' || secId === 'mizbeach_hazahav'
      || secId === 'kiyor' || secId === 'mizbeach_haolah'
    );
    if (isCore) {
      switch (secId) {
        case 'yam_shel_shlomo': buildYamShelShlomo(secCtx); break;
        case 'bigdei_kehunah': buildBigdeiKehunah(secCtx); break;
        case 'chatzotzros_instruments': buildInstruments(secCtx); break;
        case 'ketores_machtah': buildKetoresTools(secCtx); break;
        case 'aron_habris': buildAronHaBris(secCtx); break;
        case 'solomon_cheruvim': buildSolomonCheruv(secCtx); break;
        case 'menorah': buildMenorah(secCtx); break;
        case 'shulchan': buildShulchan(secCtx); break;
        case 'mizbeach_hazahav': buildMizbeachHaZahav(secCtx); break;
        case 'kiyor': buildKiyor(secCtx); break;
        case 'mizbeach_haolah': buildMizbeachHaOlah(secCtx); break;
      }
      if (secDisplay.children.length) secWrap.add(secDisplay);
      // Batch the still parts and give each its own copies of the materials, as for the primary vessel. The copies are freed when the
      // comparison ends, and the shared originals stay untouched.
      const effectObjects = new Set<THREE.Object3D>();
      for (const effect of compareEffects) effect.object.traverse((node) => effectObjects.add(node));
      const copies = new Map<string, THREE.Material>();
      for (const solids of [secDisplay, ...secParts.map(({ amosGroup }) => amosGroup)]) {
        const still = solids === secDisplay || solids.userData.batchStatic === true;
        if (still) batchStudioGroup(solids);
        const frontOnly = still && solids.userData.keepSides !== true;
        solids.traverse((node) => {
          if (!(node instanceof THREE.Mesh) || effectObjects.has(node) || Array.isArray(node.material)) return;
          const hasColor = Boolean(node.geometry.getAttribute('color'));
          const key = `${node.material.uuid}/${hasColor}/${frontOnly}`;
          let copy = copies.get(key);
          if (!copy) {
            const copyRec = cloneIsolatedMaterial(node.material, false, hasColor, frontOnly);
            registerLinkedClone(node.material, copyRec, compareDisposers);
            copy = copyRec.material;
            copies.set(key, copy);
            if (!isShaderDriven(copy)) compareOwnedMats.push(copy);
          }
          node.material = copy;
        });
      }
    } else {
      const reg = (info: KliPartInfo, obj: THREE.Object3D) => {
        const solids = obj.children[0];
        if (solids instanceof THREE.Group) {
          applyExtraServiceStudioShittah(secId, info.id, solids, materials, compareOwnedMats, studioShittah());
        }
        secWrap.add(obj);
      };
      const addFx = (fx: AnimatedEffect) => compareEffects.push(fx);
      const built = inPack(EXTRA_ARCH_KEILIM_IDS, secId)
        ? buildExtraArchVessel(secId, materials, reg, addFx)
        : inPack(EXTRA_SERVICE_KEILIM_IDS, secId)
          ? buildExtraServiceVessel(secId, materials, reg, addFx)
          : inPack(EXTRA_SPECIALIST_KEILIM_IDS, secId)
            ? buildExtraSpecialistVessel(secId, materials, reg, addFx, { lechemShape: studioShittah().lechemShape })
            : buildArchaeologyArtifact(secId, materials, reg, addFx);
      if (built) {
        secWrap.add(built.root);
        if (built.disposeExtras) compareDisposers.push(built.disposeExtras);
      }
    }
    secWrap.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = false;
        compareOwnedGeos.push(node.geometry);
      }
    });
    secWrap.updateMatrixWorld(true);
    const secBox = new THREE.Box3().setFromObject(secWrap);
    const secSize = secBox.getSize(new THREE.Vector3());
    const secHeight = Math.max(0.08, secSize.y);
    // Normalize secondary height to 0.85x primary height (clamped for extreme scale ratios).
    const normScale = THREE.MathUtils.clamp((priHeight * 0.85) / secHeight, 0.25, 4.0);
    secWrap.scale.setScalar(normScale);
    secWrap.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(secWrap);
    const scaledWidth = Math.max(0.25, scaledBox.getSize(new THREE.Vector3()).x);
    const gap = Math.max(0.62, Math.min(priWidth, scaledWidth) * 0.42);
    const totalHalfSpan = (priWidth + gap + scaledWidth) * 0.5;
    primaryOffsetX = -(totalHalfSpan - priWidth * 0.5);
    const secCenterOffset = scaledBox.getCenter(new THREE.Vector3()).x;
    const secTargetX = totalHalfSpan - scaledWidth * 0.5;
    secWrap.position.set(secTargetX - secCenterOffset, priMinY - scaledBox.min.y, 0);

    comparePivot.add(secWrap);
    comparePivot.rotation.y = vesselPivot.rotation.y;
    comparePivot.visible = true;
    compareId = secId;
    compareRadiusExtra = Math.max(0.45, totalHalfSpan * 0.65);

    applyExplodePositions(currentExplode);
    recomputeBounds();
    return getCameraPreset(aspect, currentExplode);
  }

  function reset(aspect?: number): KliInspectionState | null {
    if (!currentId) return null;
    if (aspect !== undefined && Number.isFinite(aspect) && aspect > 0) lastAspect = aspect;
    const dirty = xrayOn || selectedPartId !== null || cutawayAxis !== 'off' || compareId !== null;
    clearCompare();
    targetExplode = 0;
    currentExplode = 0;
    cutawayAxis = 'off';
    cutawayNorm = 0.5;
    cutawayFlip = false;
    xrayOn = false;
    selectedPartId = null;
    // A parked stage must leave the renderer as it found it.
    renderer.localClippingEnabled = prevLocalClipping;
    (vesselPivot as unknown as { enabled?: boolean }).enabled = false;
    sliceGuideGroup.visible = false;
    syncEffectCutawayVisibility();
    vesselPivot.rotation.set(0, 0, 0);
    applyExplodePositions(0);
    recomputeBounds();
    // Rewriting every material marks it for a new check, so do it only when something was changed.
    if (dirty) applyMaterialStates();
    return {
      kli: cardOf(currentId),
      camera: getCameraPreset(aspect, 0),
      parts: parts.map(({ info }) => info),
    };
  }

  /** Whether the stage holds this vessel, built under the readings that are in force now. */
  function holds(id: InspectableKliId): boolean {
    return currentId !== null && parts.length > 0 && resolveInspectableKliId(id) === currentId && upToDate(vesselReadings);
  }

  /** Build the vessels on show again when a reading that shaped them has changed, and leave the view as the visitor set it. */
  function followShittah(): void {
    if (editionSeen === shittahEdition || !currentId || !group.visible) return;
    editionSeen = shittahEdition;
    const second = compareId;
    if (!upToDate(vesselReadings)) {
      const [toward, now, turn, chosen, xray] = [targetExplode, currentExplode, vesselPivot.rotation.y, selectedPartId, xrayOn];
      const cut = [cutawayAxis, cutawayNorm, cutawayFlip] as const;
      load(currentId);
      targetExplode = toward;
      currentExplode = now;
      vesselPivot.rotation.y = turn;
      applyExplodePositions(now);
      syncStageLift();
      if (second) setCompare(second);
      selectedPartId = parts.some(({ info }) => info.id === chosen) ? chosen : null;
      xrayOn = xray;
      setCutaway(...cut);
    } else if (second && !upToDate(compareReadings)) {
      setCompare(second);
    }
  }

  function park(): void {
    // Rest state, no cutaway plane left on the renderer, no second vessel. Nothing of the vessel itself is freed.
    reset();
    group.visible = false;
  }

  function setExplode(t: number): void {
    targetExplode = clamp01(t);
  }

  function setCutaway(axis: CutawayAxis, normalizedPos: number, flip = false): void {
    cutawayAxis = axis;
    cutawayNorm = clamp01(normalizedPos);
    cutawayFlip = flip;
    syncCutawayPlane();
    applyMaterialStates();
  }

  function setXray(on: boolean): void {
    xrayOn = on;
    applyMaterialStates();
  }

  function syncStageLift(): void {
    let nextLift = 0;
    if (viewportBottomFraction > 0.01 && baseCamera) {
      const cam = getCameraPreset(lastAspect, currentExplode);
      // Match OrbitControls maxDistance (18 m) so lift never overshoots into the top header pills.
      const dist = Math.min(cam.pos.distanceTo(cam.target), 18);
      const { topFrac } = getViewportMetrics();
      // Lift vessel/plinth into the center of the open strip above an expanded mobile dock sheet,
      // lowering slightly as Exploded View rises so the top of the stack clears the header pills.
      // At fov = 42 deg, frustum height at distance d is 2 * d * tan(21 deg) ~= 0.7677 * d.
      const shiftFrac = THREE.MathUtils.clamp((viewportBottomFraction - topFrac) * 0.5, 0, 0.24);
      // aron_habris already aims at the exact vertical center of its exploded stack in getCameraPreset, so skip extra center drop.
      const explodeCenterDrop = currentExplode > 0 && currentId !== 'aron_habris'
        ? 0.28 * getMaxExplodeUp() * currentExplode
        : 0;
      nextLift = Math.max(0, shiftFrac * 0.7677 * dist - explodeCenterDrop);
    }
    if (Math.abs(stageLiftGroup.position.y - nextLift) > 1e-4) {
      stageLiftGroup.position.y = nextLift;
      stageLiftGroup.updateMatrixWorld(true);
      if (cutawayAxis !== 'off') syncCutawayPlane();
    }
  }

  function setViewportBottomFraction(fraction: number): void {
    viewportBottomFraction = Number.isFinite(fraction) ? Math.max(0, Math.min(0.6, fraction)) : 0;
    syncStageLift();
  }

  function setTurntable(on: boolean): void {
    turntableOn = on;
  }

  function selectPart(partId: string | null): { target: THREE.Vector3; distance: number } | null {
    selectedPartId = partId;
    applyMaterialStates();
    if (!partId) return null;

    const part = parts.find((p) => p.info.id === partId);
    if (!part) return null;

    // Compute target center at the destination exploded offset so camera frames accurately immediately
    const savedPos = part.root.position.clone();
    const [dx, dy, dz] = partExplodeOffset(currentId, part, targetExplode);
    part.root.position.set(primaryOffsetX + dx, dy, dz);
    part.root.updateMatrixWorld(true);

    const box3 = new THREE.Box3().setFromObject(part.root);
    part.root.position.copy(savedPos);
    part.root.updateMatrixWorld(true);

    if (box3.isEmpty()) return null;
    const sphere = new THREE.Sphere();
    box3.getBoundingSphere(sphere);
    const target = sphere.center.clone();
    if (part.info.focusOffset) {
      target.x += part.info.focusOffset[0];
      target.y += part.info.focusOffset[1];
      target.z += part.info.focusOffset[2];
    }
    const portraitFactor =
      lastAspect !== undefined && lastAspect < 0.9
        ? Math.min(1.5, 0.92 / Math.max(0.45, lastAspect))
        : 1;
    const distance = Math.max(0.82, Math.min(6.5, (sphere.radius * 2.85 + 0.35) * portraitFactor));
    return { target, distance };
  }

  function update(dt: number, elapsed: number): void {
    followShittah();
    // Smoothly interpolate explode factor
    const diff = targetExplode - currentExplode;
    if (Math.abs(diff) > 1e-4) {
      const alpha = 1 - Math.exp(-Math.min(dt, 0.1) * 9.5);
      currentExplode += diff * alpha;
      if (Math.abs(targetExplode - currentExplode) < 1e-4) currentExplode = targetExplode;
      applyExplodePositions(currentExplode);
      syncStageLift();
      if (cutawayAxis !== 'off') syncCutawayPlane();
    }

    // Optional gentle studio turntable spin
    if (turntableOn) {
      vesselPivot.rotation.y += Math.min(dt, 0.1) * 0.28;
      comparePivot.rotation.y = vesselPivot.rotation.y;
      if (cutawayAxis !== 'off') syncEffectCutawayVisibility();
    }

    // Animate shader flames, incense smoke, and living water
    for (const fx of effects) fx.update(elapsed);
    for (const mat of animatedMats) mat.update(elapsed);
    for (const fx of compareEffects) fx.update(elapsed);
    for (const mat of compareAnimatedMats) mat.update(elapsed);
  }

  function dispose(): void {
    if (activeStudioStage === stage) activeStudioStage = null;
    viewportBottomFraction = 0;
    pendingBottomFraction = 0;
    stageLiftGroup.position.y = 0;
    clearCurrentVessel();
    currentId = null;
    renderer.localClippingEnabled = prevLocalClipping;

    studioDomeGeo.dispose();
    studioDomeMat.dispose();
    galleryFloorGeo.dispose();
    galleryFloorMat.dispose();
    colInst.dispose();
    colEndsInst.dispose();
    colShaftGeo.dispose();
    colCapGeo.dispose();
    architraveGeo.dispose();
    goldCorniceGeo.dispose();
    colStoneMat.dispose();

    plinthDiscGeo.dispose();
    plinthRimGeo.dispose();
    for (const rg of ringGeos) rg.dispose();
    plinthMat.dispose();
    plinthTrimMat.dispose();
    plinthGridMat.dispose();

    colAoInst.dispose();
    contactAoGeo.dispose();
    contactAoMat.dispose();
    colAoMat.dispose();
    contactAoTex?.dispose();

    sliceFrameGeo.dispose();
    sliceFrameMat.dispose();
    sliceSheetGeo.dispose();
    sliceSheetMat.dispose();

    group.removeFromParent();
    group.clear();
  }

  const stage: KeilimInspectorStage = {
    group,
    get currentId() {
      return currentId;
    },
    get compareId() {
      return compareId;
    },
    load,
    setCompare,
    reset,
    holds,
    park,
    getCameraPreset,
    pickPart,
    setExplode,
    setCutaway,
    setXray,
    setTurntable,
    setViewportBottomFraction,
    selectPart,
    update,
    dispose,
  };
  activeStudioStage = stage;
  return stage;
}
