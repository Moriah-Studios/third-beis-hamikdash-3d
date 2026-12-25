/**
 * Visual-context HUD overlays and stratigraphic masonry-phase lens:
 *  1. Archaeological Findspot Pins (era-aware, zero-GC pooled DOM markers + inline popover)
 *  2. Topographic Horizon Compass (slim top-center azimuth tape with era landmarks)
 *  3. Stratigraphic Masonry-Phase Lens (3D FrontSide emissive-free highlight bands + legend)
 *  4. Mishkan & Ark Historical Stations Journey Strip (9-station interactive timeline)
 *
 * Strictly zero PointLight, zero ShaderMaterial, zero DoubleSide, zero tslFallback.
 * Every `he` string is 100% pure Hebrew (zero Latin `[A-Za-z]`).
 */
import * as THREE from 'three';
import { AMAH } from '../data/dimensions';
import type { TempleEraId } from '../data/eras';
import { EAST_WALL_SURVEY, HERODIAN_OFFSETS, HERODIAN_SURVEY } from '../data/herodianMount';
import { baseLang, getLocaleContent, type Lang } from '../data/i18n';
import { tagSource } from '../engine/sourceTags';
import { BETHESDA_COORDS } from './jerusalemCity';

export interface ContextPinsCallbacks {
  onFlyTo(posM: readonly [number, number, number], targetM: readonly [number, number, number], fov?: number): void;
  onOpenSource(sourceId: string): void;
  onOpenKeilim?(kliId: string): void;
  onSelectEra(era: TempleEraId): void;
}

export interface ContextPinsController {
  readonly group: THREE.Group;
  readonly pinsActive: boolean;
  readonly compassActive: boolean;
  readonly stratigraphyActive: boolean;
  readonly journeyActive: boolean;
  setPinsActive(on: boolean): void;
  setCompassActive(on: boolean): void;
  setStratigraphyActive(on: boolean): void;
  setJourneyActive(on: boolean): void;
  setEra(era: TempleEraId): void;
  setRishonBroadWall(on: boolean): void;
  setLanguage(lang: Lang): void;
  setSuppressed(hidden: boolean): void;
  update(camera: THREE.PerspectiveCamera, viewportW: number, viewportH: number): void;
  dispose(): void;
}

type LocalizedText = { readonly en: string; readonly he: string };

interface FindspotPin {
  readonly id: string;
  readonly sourceId: string;
  readonly kliId?: string;
  readonly posM: readonly [number, number, number];
  readonly camPosM: readonly [number, number, number];
  readonly fov?: number;
  readonly requiresBroadWall?: boolean;
  readonly title: LocalizedText;
  readonly note: LocalizedText;
}

interface CompassLandmark {
  readonly bearingDeg: number;
  readonly label: LocalizedText;
}

interface JourneyStation {
  readonly id: string;
  readonly era: TempleEraId;
  readonly sourceId: string;
  readonly secondarySourceId?: string;
  readonly label: LocalizedText;
  readonly duration: LocalizedText;
  readonly detail: LocalizedText;
}

// ---------------------------------------------------------------------------
// Shared Herodian survey helpers (world metres: +X east, +Z south, +Y up)
// ---------------------------------------------------------------------------

const ox = HERODIAN_SURVEY.originX; // -124 * 0.48 = -59.52 m
const offToWorld = ([dx, dz]: readonly [number, number]): readonly [number, number] => [ox + dx, dz];
const lerp2 = (a: readonly [number, number], b: readonly [number, number], t: number): readonly [number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

const HW_NW = offToWorld(HERODIAN_OFFSETS.nw);
const HW_NE = offToWorld(HERODIAN_OFFSETS.ne);
const HW_SE = offToWorld(HERODIAN_OFFSETS.se);
const HW_SW = offToWorld(HERODIAN_OFFSETS.sw);
const HW_BEND = offToWorld(HERODIAN_OFFSETS.bend);
const HW_DOUBLE = offToWorld(HERODIAN_OFFSETS.doubleGate);
const HW_ROBINSON = offToWorld(HERODIAN_OFFSETS.robinson);
const HW_WILSON = offToWorld(HERODIAN_OFFSETS.wilson);

const EAST_LEN = Math.hypot(HW_NE[0] - HW_SE[0], HW_NE[1] - HW_SE[1]);
const STRAIGHT_JOINT_M = EAST_WALL_SURVEY.joint;
const HW_STRAIGHT_JOINT = lerp2(HW_SE, HW_NE, STRAIGHT_JOINT_M / EAST_LEN);
const HW_WESTERN_STONE = lerp2(HW_WILSON, HW_NW, 20.8 / Math.hypot(HW_NW[0] - HW_WILSON[0], HW_NW[1] - HW_WILSON[1]));

const MOUNT_CENTER_X = (HW_NW[0] + HW_NE[0] + HW_SE[0] + HW_SW[0]) * 0.25;
const MOUNT_CENTER_Z = (HW_NW[1] + HW_NE[1] + HW_SE[1] + HW_SW[1]) * 0.25;

// ---------------------------------------------------------------------------
// Localized UI Chrome Strings (pure Hebrew in every `he` field)
// ---------------------------------------------------------------------------

const UI_TEXT = {
  flyTo: { en: 'Fly To', he: 'מעבר לנקודה' },
  source: { en: 'Source', he: 'מקור' },
  studio: { en: '3D Studio', he: 'סטודיו תלת־ממד' },
  close: { en: 'Close', he: 'סגירה' },
  pinsAria: { en: 'Archaeological findspot pins', he: 'סמני ממצאים ארכאולוגיים' },
  compassAria: { en: 'Topographic horizon compass', he: 'מצפן אופק טופוגרפי' },
  stratTitle: { en: 'Masonry Phases', he: 'שלבי הבנייה בחומות' },
  stratPreHerodian: {
    en: 'Pre-Herodian / Hasmonean Eastern Wall (north of Straight Joint)',
    he: 'חומה מזרחית קדם־הרודיאנית וחשמונאית (צפונה מן התפר הישר)',
  },
  stratHerodian: {
    en: 'Herodian Drafted-Margin Expansion (SW, South, Robinson & Wilson)',
    he: 'הרחבת הורדוס עם שוליים מסותתים (דרום, הפינה הדרומית־מערבית וקשתות רובינסון ווילסון)',
  },
  stratOphel: {
    en: 'First Temple / Nehemiah Ophel Seam',
    he: 'קו העופל מתקופת בית ראשון ונחמיה',
  },
  journeyTitle: { en: 'Ark & Mishkan Journey', he: 'מסע המשכן והארון' },
  journeyJump: { en: 'View Era', he: 'מעבר לתקופה' },
  journeyPrimary: { en: 'Torah & Site', he: 'תורה ואתר' },
  journeyContext: { en: 'Context', he: 'הקשר נוסף' },
  cardinals: {
    n: { en: 'N', he: 'צ׳' },
    ne: { en: 'NE', he: 'צפ׳-מז׳' },
    e: { en: 'E', he: 'מז׳' },
    se: { en: 'SE', he: 'דר׳-מז׳' },
    s: { en: 'S', he: 'ד׳' },
    sw: { en: 'SW', he: 'דר׳-מע׳' },
    w: { en: 'W', he: 'מע׳' },
    nw: { en: 'NW', he: 'צפ׳-מע׳' },
  },
} as const;

// ---------------------------------------------------------------------------
// Curated Per-Era Archaeological Findspot Pins (world metres)
// ---------------------------------------------------------------------------

export const ERA_PINS: Readonly<Record<TempleEraId, readonly FindspotPin[]>> = {
  mishkan: [
    {
      id: 'mishkan-dyes',
      sourceId: 'timna_purple_and_textiles',
      posM: [-53.5, 4.4, 3.8],
      camPosM: [-46.0, 9.0, 14.5],
      fov: 48,
      title: { en: 'Sacred Dye Context', he: 'הקשר צבעי הקודש' },
      note: {
        en: 'Arid-zone royal purple, scarlet kermes, and acacia fuel parallels illuminating the Mishkan coverings.',
        he: 'ממצאי ארגמן, שני ועצי שיטה מאזורי המדבר המאירים את חומרי יריעות המשכן.',
      },
    },
    {
      id: 'mishkan-mirrors',
      sourceId: 'bronze_age_copper_mirrors',
      posM: [-80 * AMAH, 2.2, 3.8 * AMAH],
      camPosM: [-31.0, 4.6, 8.8],
      fov: 46,
      title: { en: 'Bronze Mirrors Context', he: 'הקשר מראות הנחושת' },
      note: {
        en: 'Late Bronze cast copper-bronze hand mirrors illuminating the Kiyor forged from mar’os ha-tzov’os.',
        he: 'מראות יד יצוקות מנחושת וברונזה מתקופת הברונזה המאוחרת להבנת כיור מראות הצובאות.',
      },
    },
    {
      id: 'mishkan-tent',
      sourceId: 'bronze_age_portable_tent_engineering',
      posM: [-57.0, 6.2, -3.4],
      camPosM: [-42.0, 11.5, -16.5],
      fov: 48,
      title: { en: 'Portable Tent Parallels', he: 'מקבילות אוהל נייד' },
      note: {
        en: 'Text-only ancient Near Eastern modular wood-and-socket tent shrines comparable to the Kerashim frame.',
        he: 'מקבילות טקסטואליות ממסגרות אוהל מתפרקות של המזרח הקדום בהשוואה למערכת הקרשים והאדנים.',
      },
    },
    {
      id: 'mishkan-eival-horizon',
      sourceId: 'mount_eival_altar_archaeology',
      posM: [-28.3, 4.6, 0],
      camPosM: [-12.0, 11.0, 18.0],
      fov: 50,
      title: { en: 'Mount Eival / Gilgal Horizon', he: 'אופק הר עיבל והגלגל' },
      note: {
        en: 'Eastward covenant horizon linking the Mizbeach to Jordan Valley footprint enclosures and the Mount Eival altar debate.',
        he: 'אופק מזרחי המחבר את המזבח אל מתחמי כף הרגל בבקעת הירדן ואל דיון המזבח בהר עיבל.',
      },
    },
  ],
  givon: [{
    id: 'givon-pool', sourceId: 'givon_and_nov_mishkan_stations',
    posM: [-55.2, -2.2, 56.6], camPosM: [-45.1, 9.6, 70.1], fov: 58,
    title: { en: 'Great Pool · Archaeological Context', he: 'הבריכה הגדולה · הקשר ארכאולוגי' },
    note: { en: 'The exact site of the Mishkan remains unknown.', he: 'מקומו המדויק של המשכן אינו ידוע.' },
  }],
  shiloh: [
    {
      id: 'shiloh-area-c',
      sourceId: 'shiloh_collared_rim_pithoi',
      posM: [-133, 4.2, 6],
      camPosM: [-160, 16, 26],
      fov: 48,
      title: { en: 'Area C Collared-Rim Pithoi', he: 'שטח ג׳ — קנקני שפת הצווארון' },
      note: {
        en: 'Iron I pillared storerooms housing seven pithoi and charred grain from the Stratum V fire (1050–1000 BCE).',
        he: 'מחסנים עמודיים מתקופת הברזל עם שבעה קנקנים גדולים ודגנים מפוחמים משריפת שכבה ה׳ (1050–1000 לפנה״ס).',
      },
    },
    {
      id: 'shiloh-area-d',
      sourceId: 'shiloh_tel_archaeology',
      posM: [35, 3.2, -36],
      camPosM: [62, 16, -58],
      fov: 48,
      title: { en: 'Area D Grain Silos', he: 'שטח ד׳ — ממגורות התבואה' },
      note: {
        en: 'Stone-lined Iron I grain silos on the northeast flank alongside Tel Shiloh’s excavated perimeter.',
        he: 'ממגורות מדופנות אבן מתקופת הברזל במורד הצפוני־מזרחי לצד היקף החפירות בתל שילה.',
      },
    },
    {
      id: 'shiloh-area-h1',
      sourceId: 'shiloh_northern_plateau_area_h1',
      posM: [-48, 4.8, -28],
      camPosM: [-75, 18, -62],
      fov: 50,
      title: { en: 'Area H1 Northern Plateau', he: 'הרמה הצפונית — שטח ח׳־1' },
      note: {
        en: 'Wilson’s rock-cut northern terrace and preliminary Area H1 monumental walls (awaiting final peer review).',
        he: 'המדף החצוב בצפון התל וחומות מונומנטליות מדוחות ראשוניים בשטח ח׳־1 (ממתינים לפרסום סופי).',
      },
    },
    {
      id: 'shiloh-altar-horns',
      sourceId: 'shiloh_altar_horns_context',
      posM: [-28.3, 4.5, -3.5],
      camPosM: [-11, 10.5, 13],
      fov: 46,
      title: { en: 'Altar Horn Context', he: 'הקשר קרנות המזבח' },
      note: {
        en: 'Preliminary 2019 limestone altar horns from secondary contexts; distinct from the Torah’s copper-clad Mizbeach.',
        he: 'שלוש קרנות אבן גיר מהקשר משני (דיווח ראשוני 2019), להבחין ממזבח הנחושת של משה.',
      },
    },
    {
      id: 'shiloh-ein-seilun',
      sourceId: 'shiloh_continuity_siloun_mikvaot',
      posM: [108, -10, -35],
      camPosM: [55, 22, 18],
      fov: 52,
      title: { en: 'Ein Seilun Spring', he: 'עין סילון' },
      note: {
        en: 'Spring ~1 km northeast down Wadi Seilun, matching Shoftim 21:19 regional landmarks and later purity mikva’ot.',
        he: 'מעיין כ־1 ק״מ מצפון־מזרח בנחל שילה, התואם לתיאור שופטים כ״א:י״ט לצד מקוואות מתקופות מאוחרות.',
      },
    },
  ],
  bayis_rishon: [
    {
      id: 'rishon-ophel-gate',
      sourceId: 'ophel_solomonic_wall_gatehouse',
      posM: [18, -16, 255],
      camPosM: [72, 18, 325],
      fov: 48,
      title: { en: 'Ophel Solomonic Gate', he: 'שער שלמה בעופל' },
      note: {
        en: 'Excavated Iron II four-chambered gatehouse and fortification line along the southern Ophel ridge.',
        he: 'שער ארבעה תאים וקו ביצורים מתקופת הברזל ב׳ במדרון העופל הדרומי.',
      },
    },
    {
      id: 'rishon-beis-hamelech',
      sourceId: 'rishon_beis_yaar_halevanon',
      posM: [52, 1, 246],
      camPosM: [140, 22, 306],
      fov: 48,
      title: { en: 'Beis HaMelech (reconstruction)', he: 'בית המלך (שחזור)' },
      note: {
        en: 'Shlomo’s own house (I Melachim 7:1–8). The verses name it. Its place and form here are reconstructed, and it is not an excavated find.',
        he: 'בית המלך שבנה שלמה (מלכים א׳ ז׳, א׳–ח׳). הבניין מפורש בפסוקים. מקומו וצורתו כאן משוחזרים, ואינו ממצא מחפירה.',
      },
    },
    {
      id: 'rishon-gihon',
      sourceId: 'gihon_spring_tower_channel_ii',
      posM: [44, -86, 552],
      camPosM: [122, -72, 588],
      fov: 48,
      title: { en: 'Gihon Spring Tower', he: 'מגדל מעיין הגיחון' },
      note: {
        en: 'Tower of very large stones over the spring, at the foot of the slope, 108 m below the Even HaShtiyah. Wade in from the pool to walk Chizkiyahu’s Tunnel to the Shiloach.',
        he: 'מגדל מאבנים גדולות מאוד על המעיין, בתחתית המדרון, 108 מ׳ מתחת לאבן השתייה. מן הבריכה נכנסים במים אל נקבת חזקיהו והולכים בה עד השילוח.',
      },
    },
    {
      id: 'rishon-broad-wall',
      sourceId: 'broad_wall',
      requiresBroadWall: true,
      posM: [-390.8, 8, 222.3],
      camPosM: [-445, 58, 305],
      fov: 50,
      title: { en: 'Broad Wall & Israelite Tower', he: 'החומה הרחבה והמגדל הישראלי' },
      note: {
        en: 'King Chizkiyahu’s 7 m wide late-8th-century BCE defensive wall shielding the Mishneh quarter on the Western Hill.',
        he: 'חומת המגן ברוחב 7 מ׳ מימי חזקיהו המלך שהגנה על רובע המשנה בגבעה המערבית.',
      },
    },
    {
      id: 'rishon-bullae',
      sourceId: 'house_of_bullae',
      posM: [9, -62, 492],
      camPosM: [82, -44, 520],
      fov: 46,
      title: { en: 'House of Bullae', he: 'בית הבולות' },
      note: {
        en: 'Archive on a terrace of the Stepped Stone Structure (Area G), burnt in 586 BCE. It held dozens of Hebrew seal impressions, including Gemaryahu ben Shafan.',
        he: 'ארכיון על מדרגה במבנה האבן המדורג (שטח ג׳), שנשרף בחורבן הבית. נמצאו בו עשרות טביעות חותם עבריות ובהן גמריהו בן שפן.',
      },
    },
    {
      id: 'rishon-givati-moat',
      sourceId: 'givati_first_temple_moat',
      posM: [-3, -24, 343],
      camPosM: [-68, 12, 386],
      fov: 48,
      title: { en: 'Givati Defensive Moat', he: 'חפיר ההגנה בגבעתי' },
      note: {
        en: 'Rock-cut First Temple defensive moat severing the Ophel approach from the lower City of David ridge.',
        he: 'חפיר חצוב בסלע מימי בית ראשון המפריד בין העופל לרכס עיר דוד.',
      },
    },
    {
      id: 'rishon-givati-channel',
      sourceId: 'givati_first_temple_channel',
      requiresBroadWall: true,
      posM: [-80, -53, 389],
      camPosM: [-112, -32, 424],
      fov: 48,
      title: { en: 'Givati Water Channel', he: 'תעלת המים בגבעתי' },
      note: {
        en: 'Stone-built First Temple water channel (Channel 4473) with plastered side drains descending the Tyropoeon Valley west of the City of David.',
        he: 'תעלת מים בנויה באבן מימי בית ראשון (תעלה 4473) ובה פתחי ניקוז מטויחים היורדת בגיא המרכזי ממערב לעיר דוד.',
      },
    },
    {
      id: 'rishon-ketef-hinnom',
      sourceId: 'ketef_hinnom_scrolls',
      kliId: 'ketef_hinnom_scrolls',
      posM: [-460, -10, 480],
      camPosM: [-360, 48, 415],
      fov: 50,
      title: { en: 'Ketef Hinnom Direction', he: 'כיוון כתף הינום' },
      note: {
        en: 'Southwest across Hinnom Valley: late First Temple silver amulets inscribed with Birchas Kohanim.',
        he: 'מדרום־מערב מעבר לגיא בן הינום: גלילי הכסף מימי בית ראשון ועליהם ברכת כהנים.',
      },
    },
  ],
  bayis_sheni_ezra: [
    {
      id: 'ezra-nehemiah-tower',
      sourceId: 'nehemiah_wall_northern_tower',
      posM: [8, -46, 448],
      camPosM: [88, -24, 492],
      fov: 48,
      title: { en: 'Nehemiah Northern Tower', he: 'מגדל נחמיה הצפוני' },
      note: {
        en: 'Persian-period fortification line repaired atop the eastern crest of the City of David (Area G).',
        he: 'קו הביצורים והמגדל מהתקופה הפרסית בראש המורד המזרחי של עיר דוד (שטח ג׳).',
      },
    },
    {
      id: 'ezra-acra',
      sourceId: 'givati_seleucid_acra_chanukah',
      posM: [-112, -26, 368],
      camPosM: [-190, 20, 418],
      fov: 48,
      title: { en: 'Seleucid Acra', he: 'החקרא הסלאוקית' },
      note: {
        en: 'Fortified tower, glacis, and stamped Rhodian handles excavated beneath the Givati Parking Lot.',
        he: 'מגדל ביצור, חלקלקה וידיות רודיות שנחפרו בחניון גבעתי מימי המרד החשמונאי.',
      },
    },
    {
      id: 'ezra-baris',
      sourceId: 'hasmonean_mount_baris_aqueduct',
      posM: [-175, 9, -238],
      camPosM: [-262, 44, -300],
      fov: 50,
      title: { en: 'Hasmonean Baris', he: 'מצודת הבירה החשמונאית' },
      note: {
        en: 'Northwest Hasmonean citadel (HaBirah) and severed ~80 m northern rock-cut aqueduct.',
        he: 'מצודת הבירה החשמונאית בצפון־מערב ההר ואמת המים החצובה באורך כ־80 מ׳.',
      },
    },
    {
      id: 'ezra-kishle',
      sourceId: 'kishle_hasmonean_first_wall_2025',
      posM: [-690, 52, 234],
      camPosM: [-618, 88, 300],
      fov: 50,
      title: { en: 'Kishle First Wall', he: 'החומה הראשונה בקישלה' },
      note: {
        en: 'Excavated Hasmonean First Wall foundation segment revealed in the Kishle compound (Dec 2025).',
        he: 'קטע יסוד של החומה הראשונה החשמונאית שנחשף במתחם הקישלה.',
      },
    },
    {
      id: 'ezra-yehud',
      sourceId: 'yehud_yrslm_stamp_impressions',
      kliId: 'yehud_yrslm_stamp_handles',
      posM: [-18, -10, 268],
      camPosM: [45, 22, 318],
      fov: 48,
      title: { en: 'Yehud Jar Handles', he: 'ידיות קנקני יהד' },
      note: {
        en: 'Persian and Hasmonean “Yehud” and “Yrslm” stamped jar handles from the Ophel and City of David.',
        he: 'טביעות חותם ״יהד״ ו״ירשלם״ על ידיות קנקנים מן העופל ועיר דוד.',
      },
    },
  ],
  bayis_sheni: [
    {
      id: 'sheni-robinson',
      sourceId: 'robinsons_arch_excavations',
      posM: [HW_ROBINSON[0] - 8, -10, HW_ROBINSON[1]],
      camPosM: [HW_ROBINSON[0] - 62, 16, HW_ROBINSON[1] + 44],
      fov: 48,
      title: { en: 'Robinson’s Arch', he: 'קשת רובינסון' },
      note: {
        en: 'Monumental staircase springing from the SW retaining wall above the Herodian street and 70 CE rubble.',
        he: 'שרידי קשת הגשר והרחוב ההרודיאני מתחת למפולת אבני החורבן משנת 70 לספירה.',
      },
    },
    {
      id: 'sheni-trumpeting',
      sourceId: 'trumpeting_place_stone',
      kliId: 'trumpeting_stone_studio',
      posM: [HW_SW[0] + 4, 9.5, HW_SW[1] - 4],
      camPosM: [HW_SW[0] - 42, 24, HW_SW[1] + 42],
      fov: 46,
      title: { en: 'Trumpeting Stone', he: 'אבן בית התקיעה' },
      note: {
        en: 'Inscribed stone from the SW corner, “To the Place of Trumpeting”. Trumpets (chatzotzros) announced Shabbos from here (Sukkah 53b).',
        he: 'הכתובת ״לבית התקיעה לה…״ מן הפינה הדרומית־מערבית, מקום התקיעה בחצוצרות להכריז על השבת (סוכה נ״ג ע״ב).',
      },
    },
    {
      id: 'sheni-wilson',
      sourceId: 'wilsons_arch_excavations',
      posM: [HW_WILSON[0] - 10, -8, HW_WILSON[1]],
      camPosM: [HW_WILSON[0] - 66, 22, HW_WILSON[1] + 38],
      fov: 48,
      title: { en: 'Wilson’s Arch', he: 'קשת וילסון' },
      note: {
        en: 'Broad vaulted causeway spanning the Tyropoeon Valley from the Upper City to the Western Wall.',
        he: 'גשר האבן הרחב מעל עמק הגיא בין העיר העליונה להר הבית.',
      },
    },
    {
      id: 'sheni-double-gate',
      sourceId: 'double_gate_herodian_domes',
      posM: [HW_DOUBLE[0], -3, HW_DOUBLE[1] + 2],
      camPosM: [HW_DOUBLE[0] - 28, 12, HW_DOUBLE[1] + 58],
      fov: 48,
      title: { en: 'Double Gate Domes', he: 'כיפות השער הכפול' },
      note: {
        en: 'Ornate Herodian carved limestone saucer domes inside the western Huldah Gate vestibule.',
        he: 'כיפות אבן מגולפות מעוצבות באולם הכניסה של שערי חולדה המערביים.',
      },
    },
    {
      id: 'sheni-soreg',
      sourceId: 'soreg_warning_stone',
      kliId: 'soreg_warning_stone',
      posM: [176 * AMAH, 2.2, 16],
      camPosM: [118, 14, 48],
      fov: 48,
      title: { en: 'Soreg Warning', he: 'אבן האזהרה של הסורג' },
      note: {
        en: 'Low lattice barrier with Greek warning inscriptions marking the boundary of the Cheil.',
        he: 'מחיצת הסורג וכתובות האזהרה ביוונית בגבול החיל.',
      },
    },
    {
      id: 'sheni-shiloach',
      sourceId: 'shiloach_pilgrimage',
      posM: [-85, -102.7, 840],
      camPosM: [-25, -62, 755],
      fov: 50,
      title: { en: 'Pool of Shiloach', he: 'בריכת השילוח' },
      note: {
        en: 'Stepped Second Temple immersion basin feeding the broad Pilgrimage Road up to the Mount.',
        he: 'בריכת הטבילה המדורגת שממנה עלה רחוב עולי הרגל אל ההר.',
      },
    },
    {
      id: 'sheni-bethesda',
      sourceId: 'pools_of_bethesda_aqueducts',
      posM: [BETHESDA_COORDS.x, BETHESDA_COORDS.north.rimY + 9, BETHESDA_COORDS.z],
      camPosM: [BETHESDA_COORDS.x + 84, BETHESDA_COORDS.north.rimY + 62, BETHESDA_COORDS.z + 74],
      fov: 50,
      title: { en: 'Pools of Bethesda', he: 'בריכות בית חסדא' },
      note: {
        en: 'Twin rock-cut reservoirs north of the Mount, more than 13 m deep. Broad steps go down into the southern one.',
        he: 'צמד בריכות חצובות בסלע מצפון להר, בעומק של יותר מ־13 מ׳. אל הדרומית יורדות מדרגות רחבות.',
      },
    },
    {
      id: 'sheni-western-stone',
      sourceId: 'western_stone_tunnel',
      posM: [HW_WESTERN_STONE[0] - 4, -17, HW_WESTERN_STONE[1]],
      camPosM: [HW_WESTERN_STONE[0] - 46, -4, HW_WESTERN_STONE[1] + 24],
      fov: 46,
      title: { en: 'Western Stone', he: 'האבן המערבית' },
      note: {
        en: '13.55 m monolith in the Western Wall Tunnels north of Wilson’s Arch, about 250–300 tonnes by radar. Older estimates gave ~550–600.',
        he: 'אבן ענק באורך 13.55 מ׳ במנהרות הכותל צפונה מקשת וילסון, במשקל של כ־250–300 טון לפי מדידת מכ״ם. אומדנים ישנים נקבו בכ־550–600 טון.',
      },
    },
    {
      id: 'sheni-straight-joint',
      sourceId: 'eastern_wall_straight_joint',
      posM: [HW_STRAIGHT_JOINT[0] + 4, -10, HW_STRAIGHT_JOINT[1]],
      camPosM: [HW_STRAIGHT_JOINT[0] + 68, 18, HW_STRAIGHT_JOINT[1] + 42],
      fov: 48,
      title: { en: 'Eastern Straight Joint', he: 'התפר הישר בחומה המזרחית' },
      note: {
        en: 'Vertical seam ~32 m north of the SE corner where Herodian dressed masonry abuts earlier stone courses.',
        he: 'תפר בנייה אנכי כ־32 מ׳ צפונה מהפינה הדרומית־מזרחית בין נדבך קדם־הרודיאני לבניית הורדוס.',
      },
    },
  ],
  bayis_shlishi: [
    {
      id: 'shlishi-cave',
      sourceId: 'even_hashtiyah_cave',
      posM: [ox, 2.5, 0],
      camPosM: [ox + 28, 14, 24],
      fov: 46,
      title: { en: 'Even HaShtiyah Cave', he: 'המערה תחת אבן השתייה' },
      note: {
        en: 'Natural rock-cut chamber directly beneath the Foundation Stone bedrock peak.',
        he: 'המערה החצובה בסלע הטבעי מתחת לפסגת אבן השתייה.',
      },
    },
    {
      id: 'shlishi-cistern-8',
      sourceId: 'cistern_8_great_sea',
      posM: [-44, -2.5, 139],
      camPosM: [12, 28, 175],
      fov: 50,
      title: { en: 'Cistern #8 · Great Sea', he: 'בור מס׳ 8 · הים הגדול' },
      note: {
        en: 'Immense ~9,100 m³ rock-cut reservoir under the southern court, between the southern hall and the raised platform.',
        he: 'מאגר מים תת־קרקעי עצום מתחת לחלק הדרומי של הר הבית, בין המבנה הדרומי לרחבה המוגבהת.',
      },
    },
    {
      id: 'shlishi-ritmeyer',
      sourceId: 'ritmeyer_500_amah_step',
      posM: [-125.5, 2.0, -89.6],
      camPosM: [-207, 48, -148],
      fov: 50,
      title: { en: 'Ritmeyer 500-Amah Step', he: 'מדרגת ה־500 אמה (ריטמאייר)' },
      note: {
        en: 'A line of large ashlar stones forming the lowest step at the NW of the platform. Leen Ritmeyer reads it as the western line of the older 500-amah square.',
        he: 'שורה של אבני גזית גדולות היוצרת את המדרגה התחתונה בצפון־מערב הרחבה. לין ריטמאייר רואה בה את הקו המערבי של ריבוע ה־500 אמה הקדום.',
      },
    },
    {
      id: 'shlishi-bedrock',
      sourceId: 'mount_moriah_bedrock_contours',
      posM: [ox + 26, 2.0, -48],
      camPosM: [ox + 128, 68, -118],
      fov: 50,
      title: { en: 'Mount Moriah Bedrock', he: 'מתאר סלע הר המוריה' },
      note: {
        en: 'Subsurface bedrock elevation contours sloping steeply east to Kidron and west to the Tyropoeon.',
        he: 'קווי גובה של הסלע הטבעי היורדים במזרח לקדרון ובמערב אל עמק הגיא.',
      },
    },
  ],
};

// ---------------------------------------------------------------------------
// Topographic Horizon Compass Landmarks (bearing deg: 0 N, 90 E, 180 S, 270 W)
// ---------------------------------------------------------------------------

const JERUSALEM_LANDMARKS: readonly CompassLandmark[] = [
  { bearingDeg: 45, label: { en: 'Mount Scopus', he: 'הר הצופים' } },
  { bearingDeg: 90, label: { en: 'Har HaZeisim', he: 'הר הזיתים' } },
  { bearingDeg: 180, label: { en: 'Ir David / Silwan', he: 'עיר דוד / השילוח' } },
  { bearingDeg: 225, label: { en: 'Valley of Hinnom', he: 'גיא בן הינום' } },
  { bearingDeg: 270, label: { en: 'Upper City', he: 'העיר העליונה' } },
  { bearingDeg: 315, label: { en: 'Nebi Samuel', he: 'שמואל הנביא' } },
];

const SHILOH_LANDMARKS: readonly CompassLandmark[] = [
  { bearingDeg: 0, label: { en: 'Levonah Ridge', he: 'רכס לבונה' } },
  { bearingDeg: 90, label: { en: 'Wadi Seilun', he: 'נחל שילה' } },
  { bearingDeg: 180, label: { en: 'Emek Shiloh', he: 'עמק שילה' } },
  { bearingDeg: 270, label: { en: 'Derech HaAvos', he: 'דרך האבות' } },
];

const MISHKAN_LANDMARKS: readonly CompassLandmark[] = [
  { bearingDeg: 0, label: { en: 'Dan', he: 'מחנה דן' } },
  { bearingDeg: 90, label: { en: 'Machaneh Yehudah', he: 'מחנה יהודה' } },
  { bearingDeg: 180, label: { en: 'Reuven', he: 'מחנה ראובן' } },
  { bearingDeg: 270, label: { en: 'Efrayim', he: 'מחנה אפרים' } },
];

function landmarksForEra(era: TempleEraId): readonly CompassLandmark[] {
  if (era === 'mishkan') return MISHKAN_LANDMARKS;
  if (era === 'givon') return [{ bearingDeg: 155, label: { en: 'Jerusalem', he: 'ירושלים' } }];
  if (era === 'shiloh') return SHILOH_LANDMARKS;
  return JERUSALEM_LANDMARKS;
}

// ---------------------------------------------------------------------------
// 9-Station Mishkan & Ark Historical Journey Timeline
// ---------------------------------------------------------------------------

const JOURNEY_STATIONS: readonly JourneyStation[] = [
  {
    id: 'sinai',
    era: 'mishkan',
    sourceId: 'merneptah_stele_and_desert_context',
    secondarySourceId: 'bronze_age_portable_tent_engineering',
    label: { en: 'Sinai', he: 'סיני' },
    duration: { en: '40 yrs wilderness', he: '40 שנה במדבר' },
    detail: {
      en: 'Portable Mishkan erected on 1 Nissan; journeyed through the wilderness encampments.',
      he: 'הקמת המשכן בראש חודש ניסן ומסעותיו בדגלי המדבר.',
    },
  },
  {
    id: 'gilgal',
    era: 'mishkan',
    sourceId: 'gilgal_jordan_valley_enclosures',
    label: { en: 'Gilgal', he: 'גלגל' },
    duration: { en: '14 yrs', he: '14 שנה' },
    detail: {
      en: 'First station in Eretz Yisrael during conquest and tribal allocation (Zevachim 118b).',
      he: 'התחנה הראשונה בארץ ישראל שנות הכיבוש והחלוקה (זבחים קי״ח ע״ב).',
    },
  },
  {
    id: 'har-eival',
    era: 'mishkan',
    sourceId: 'mount_eival_altar_archaeology',
    label: { en: 'Har Eival', he: 'הר עיבל' },
    duration: { en: 'Covenant day', he: 'מעמד הברית' },
    detail: {
      en: 'National assembly of blessings and curses flanking the Aron and stone Mizbeach (Yehoshua 8).',
      he: 'מעמד הברכות והקללות סביב הארון ומזבח האבנים (יהושע ח׳).',
    },
  },
  {
    id: 'shiloh',
    era: 'shiloh',
    sourceId: 'shiloh_tel_archaeology',
    secondarySourceId: 'shiloh_northern_plateau_area_h1',
    label: { en: 'Shiloh', he: 'שילה' },
    duration: { en: '369 yrs', he: '369 שנה' },
    detail: {
      en: 'Stone-walled Beis Avanim draped with Yeri’os, central sanctuary of the Judges era.',
      he: 'בית אבנים מקורה ביריעות, המשכן המרכזי בימי השופטים.',
    },
  },
  {
    id: 'eben-ezer',
    era: 'shiloh',
    sourceId: 'shiloh_collared_rim_pithoi',
    label: { en: 'Eben-Ezer', he: 'אבן העזר' },
    duration: { en: '7 mo exile', he: '7 חודשי שבי' },
    detail: {
      en: 'Conflagration of Shiloh and temporary capture of the Aron (I Shmuel 4–5).',
      he: 'חורבן שילה ולקיחת הארון הזמנית בימי עלי (שמואל א׳ ד׳–ה׳).',
    },
  },
  {
    id: 'beis-shemesh',
    era: 'shiloh',
    sourceId: 'ark_stations_beth_shemesh_kiryat_yearim',
    label: { en: 'Beis Shemesh', he: 'בית שמש' },
    duration: { en: 'Harvest return', he: 'שיבה בקציר' },
    detail: {
      en: 'Return of the Aron by cart to the field of Yehoshua of Beis Shemesh (I Shmuel 6).',
      he: 'שיבת הארון בעגלה אל שדה יהושע בית־השמשי (שמואל א׳ ו׳).',
    },
  },
  {
    id: 'kiryat-yearim',
    era: 'shiloh',
    sourceId: 'ark_stations_beth_shemesh_kiryat_yearim',
    label: { en: 'Kiryat Ye’arim', he: 'קריית יערים' },
    duration: { en: '20 yrs', he: '20 שנה' },
    detail: {
      en: 'Resting place of the Aron in the hillside house of Avinadav until King David (I Shmuel 7).',
      he: 'מקום מנוחת הארון בבית אבינדב בגבעה עד העלאתו בימי דוד (שמואל א׳ ז׳).',
    },
  },
  {
    id: 'nov-givon',
    era: 'givon',
    sourceId: 'givon_and_nov_mishkan_stations',
    label: { en: 'Nov & Givon', he: 'נוב וגבעון' },
    duration: { en: '57 yrs', he: '57 שנה' },
    detail: {
      en: 'Combined priesthood service at Nov (13 yrs) and the great Mizbeach at Givon (44 yrs).',
      he: 'תקופת הכהונה בנוב (13 שנה) ובבמה הגדולה בגבעון (44 שנה).',
    },
  },
  {
    id: 'jerusalem',
    era: 'bayis_rishon',
    sourceId: 'goren_aravnah',
    secondarySourceId: 'ophel_solomonic_wall_gatehouse',
    label: { en: 'Jerusalem / Har HaMoriah', he: 'ירושלים / הר המוריה' },
    duration: { en: 'Eternal House', he: 'בית עולמים' },
    detail: {
      en: 'Permanent site purchased at Goren Aravnah where King Shlomo built the Beis HaMikdash.',
      he: 'מקום הנחלה הקבוע שנרכש בגורן ארוונה ובו נבנה בית המקדש בידי שלמה.',
    },
  },
];

// ---------------------------------------------------------------------------
// Scoped Styles (uses tokens from main.css without editing any other file)
// ---------------------------------------------------------------------------

const STYLE_ID = 'vc-context-overlays-style';

/**
 * The three rows of text on the Horizon Compass, in px from its top edge, each `line` px high: the directions, the landmarks
 * and the degrees. No row reaches into the next, so the degrees never lie on the name of a landmark.
 */
export const COMPASS_ROWS = { height: 48, line: 12, directions: 3, landmarks: 18, degrees: 32 } as const;

const OVERLAY_CSS = `
.vc-root[hidden] { display: none !important; }

/* 1. Archaeological Findspot Pins */
.vc-pins-layer {
  position: fixed;
  inset: 0;
  z-index: var(--z-hud-ambient, 10);
  pointer-events: none;
  overflow: hidden;
  overflow: clip;
}
.vc-pin {
  position: absolute;
  left: 0;
  top: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px 4px 7px;
  border: 1px solid rgba(224, 190, 90, 0.62);
  border-radius: 999px;
  background: rgba(13, 11, 8, 0.84);
  backdrop-filter: var(--panel-blur-md);
  -webkit-backdrop-filter: var(--panel-blur-md);
  color: var(--hud-ivory, #f6efe0);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  pointer-events: auto;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.44);
  will-change: transform;
  transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;
}
.vc-pin[hidden] { display: none !important; }
.vc-pin:hover,
.vc-pin.is-open {
  border-color: var(--hud-gold, #e0be5a);
  background: rgba(24, 19, 12, 0.94);
  box-shadow: 0 0 0 2px rgba(224, 190, 90, 0.25), 0 6px 20px rgba(0, 0, 0, 0.55);
}
.vc-pin-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--hud-gold, #e0be5a);
  box-shadow: 0 0 8px rgba(224, 190, 90, 0.85);
  flex: none;
}
.vc-pin-card {
  position: absolute;
  left: 0;
  top: 0;
  width: min(296px, calc(100vw - 24px));
  padding: 12px 13px;
  border: 1px solid var(--hud-hair, rgba(224, 190, 90, 0.42));
  border-radius: 8px;
  background: rgba(13, 11, 8, 0.94);
  backdrop-filter: var(--panel-blur-xl);
  -webkit-backdrop-filter: var(--panel-blur-xl);
  color: var(--hud-ivory, #f6efe0);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.58);
  pointer-events: auto;
  z-index: 2;
}
.vc-pin-card[hidden] { display: none !important; }
.vc-pin-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}
.vc-pin-card-title {
  margin: 0;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--hud-gold, #e0be5a);
  line-height: 1.3;
}
.vc-pin-card-close {
  border: 1px solid transparent;
  background: transparent;
  color: var(--hud-dim, #cdc2ac);
  border-radius: 4px;
  width: 24px;
  height: 24px;
  line-height: 1;
  font-size: 15px;
  cursor: pointer;
  flex: none;
}
.vc-pin-card-close:hover {
  color: var(--hud-ivory, #f6efe0);
  border-color: var(--hud-hair, rgba(224, 190, 90, 0.42));
}
.vc-pin-card-note {
  margin: 0 0 10px;
  font-size: 12px;
  line-height: 1.45;
  color: var(--hud-dim, #cdc2ac);
}
.vc-pin-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.vc-btn {
  padding: 5px 10px;
  border: 1px solid var(--hud-hair, rgba(224, 190, 90, 0.42));
  border-radius: 5px;
  background: rgba(224, 190, 90, 0.12);
  color: var(--hud-ivory, #f6efe0);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease;
}
.vc-btn:hover {
  background: rgba(224, 190, 90, 0.24);
  border-color: var(--hud-gold, #e0be5a);
}
.vc-btn.is-primary {
  background: rgba(224, 190, 90, 0.26);
  border-color: rgba(224, 190, 90, 0.72);
  color: #fff6dc;
}

/* 2. Topographic Horizon Compass */
.vc-horizon-compass {
  position: fixed;
  top: max(88px, calc(env(safe-area-inset-top) + 78px));
  left: 50%;
  transform: translateX(-50%);
  width: min(380px, calc(100vw - 32px));
  height: ${COMPASS_ROWS.height}px;
  z-index: var(--z-hud-ambient, 10);
  pointer-events: none;
  border: 1px solid var(--hud-hair, rgba(224, 190, 90, 0.42));
  border-radius: 999px;
  background: rgba(13, 11, 8, 0.76);
  backdrop-filter: var(--panel-blur-md);
  -webkit-backdrop-filter: var(--panel-blur-md);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.36);
  overflow: hidden;
  overflow: clip;
}
.vc-compass-mask {
  position: relative;
  width: 100%;
  height: 100%;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent);
}
.vc-compass-needle {
  position: absolute;
  left: 50%;
  top: 0;
  width: 2px;
  height: 4px;
  transform: translateX(-50%);
  background: var(--hud-gold, #e0be5a);
  border-radius: 0 0 2px 2px;
  box-shadow: 0 0 6px rgba(224, 190, 90, 0.85);
}
.vc-compass-deg {
  position: absolute;
  left: 50%;
  top: ${COMPASS_ROWS.degrees}px;
  transform: translateX(-50%);
  font-size: 11px;
  line-height: ${COMPASS_ROWS.line}px;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
  color: var(--hud-gold, #e0be5a);
  opacity: 0.92;
}
.vc-compass-tick {
  position: absolute;
  left: 50%;
  top: ${COMPASS_ROWS.directions - 3}px;
  display: flex;
  flex-direction: column;
  align-items: center;
  color: var(--hud-ivory, #f6efe0);
  font-size: 11px;
  font-weight: 700;
  line-height: ${COMPASS_ROWS.line}px;
  white-space: nowrap;
  will-change: transform, opacity;
}
.vc-compass-tick[hidden] { display: none !important; }
.vc-compass-tick-bar {
  width: 1px;
  height: 2px;
  margin-bottom: 1px;
  background: rgba(246, 239, 224, 0.55);
}
.vc-compass-mark {
  position: absolute;
  left: 50%;
  top: ${COMPASS_ROWS.landmarks - 3}px;
  display: flex;
  flex-direction: column;
  align-items: center;
  color: #f3d283;
  font-size: 11px;
  font-weight: 600;
  line-height: ${COMPASS_ROWS.line}px;
  white-space: nowrap;
  will-change: transform, opacity;
}
.vc-compass-mark[hidden] { display: none !important; }
.vc-compass-mark-dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--hud-gold, #e0be5a);
}

/* 3. Stratigraphic Masonry-Phase Legend Pill */
.vc-legend.vc-stratigraphy {
  position: fixed;
  inset-inline-start: max(14px, env(safe-area-inset-left));
  bottom: max(118px, calc(env(safe-area-inset-bottom) + 108px));
  z-index: var(--z-kedushah, 30);
  pointer-events: auto;
  max-width: min(360px, calc(100vw - 28px));
  padding: 10px 12px;
  border: 1px solid var(--hud-hair, rgba(224, 190, 90, 0.42));
  border-radius: 8px;
  background: var(--hud-glass, rgba(13, 11, 8, 0.84));
  backdrop-filter: var(--panel-blur-lg);
  -webkit-backdrop-filter: var(--panel-blur-lg);
  color: var(--hud-ivory, #f6efe0);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
}
.vc-strat-title {
  margin: 0 0 7px;
  font-size: 12px;
  font-weight: 700;
  color: var(--hud-gold, #e0be5a);
  letter-spacing: 0.04em;
}
.vc-strat-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 5px;
}
.vc-strat-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  line-height: 1.3;
  color: var(--hud-dim, #cdc2ac);
}
.vc-swatch {
  width: 11px;
  height: 11px;
  border-radius: 3px;
  flex: none;
  box-shadow: 0 0 8px currentColor;
}

/* 4. Mishkan & Ark Historical Stations Journey Strip */
.vc-journey-strip {
  position: fixed;
  left: 50%;
  bottom: max(16px, calc(env(safe-area-inset-bottom) + 12px));
  transform: translateX(-50%);
  width: min(740px, calc(100vw - 220px));
  max-width: calc(100vw - 24px);
  z-index: var(--z-overlay-bar, 32);
  pointer-events: auto;
  padding: 10px 12px;
  border: 1px solid var(--hud-hair, rgba(224, 190, 90, 0.42));
  border-radius: 10px;
  background: rgba(13, 11, 8, 0.9);
  backdrop-filter: var(--panel-blur-xl);
  -webkit-backdrop-filter: var(--panel-blur-xl);
  color: var(--hud-ivory, #f6efe0);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.55);
}
.vc-journey-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}
.vc-journey-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--hud-gold, #e0be5a);
}
.vc-journey-rail {
  display: flex;
  align-items: stretch;
  gap: 5px;
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: thin;
}
.vc-journey-step {
  flex: 1 0 auto;
  min-width: 82px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 6px 8px;
  border: 1px solid rgba(224, 190, 90, 0.24);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.03);
  color: var(--hud-dim, #cdc2ac);
  text-align: start;
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease, color 140ms ease;
}
.vc-journey-step:hover {
  border-color: rgba(224, 190, 90, 0.62);
  color: var(--hud-ivory, #f6efe0);
}
.vc-journey-step.is-selected {
  border-color: var(--hud-gold, #e0be5a);
  background: rgba(224, 190, 90, 0.16);
  color: #fff6dc;
}
.vc-journey-step-num {
  font-size: 11px;
  color: var(--hud-gold, #e0be5a);
  font-variant-numeric: tabular-nums;
}
.vc-journey-step-name {
  font-size: 12px;
  font-weight: 700;
  line-height: 1.2;
}
.vc-journey-step-dur {
  font-size: 11px;
  opacity: 0.78;
}
.vc-journey-detail {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(224, 190, 90, 0.2);
}
.vc-journey-note {
  flex: 1 1 260px;
  margin: 0;
  font-size: 12px;
  line-height: 1.38;
  color: var(--hud-ivory, #f6efe0);
}
.vc-journey-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
@media (max-width: 900px) {
  .vc-journey-strip {
    width: min(740px, calc(100vw - 24px));
    max-width: calc(100vw - 24px);
    bottom: max(68px, calc(env(safe-area-inset-bottom) + 64px));
    max-height: min(44dvh, 300px);
    overflow-y: auto;
  }
  .vc-journey-note {
    flex-basis: 100%;
  }
}
@media (pointer: coarse), (max-width: 820px) {
  .vc-pin-card-close {
    width: 44px;
    height: 44px;
    min-width: 44px;
    min-height: 44px;
    display: inline-grid;
    place-items: center;
  }
  .vc-btn,
  .vc-journey-step {
    min-height: 44px;
    padding: 8px 14px;
  }
}
@media (max-height: 500px) {
  .vc-journey-strip {
    width: min(620px, calc(100vw - 96px));
    bottom: max(10px, env(safe-area-inset-bottom));
    max-height: min(55dvh, 210px);
    overflow-y: auto;
  }
}

.vc-root[lang='he'] :is(.vc-pin, .vc-pin-card, .vc-horizon-compass, .vc-legend, .vc-journey-strip),
.vc-root[lang='yi'] :is(.vc-pin, .vc-pin-card, .vc-horizon-compass, .vc-legend, .vc-journey-strip) {
  font-family: var(--font-hebrew, inherit);
  letter-spacing: 0;
}
`;

let styleRefCount = 0;

function acquireStyles(): void {
  styleRefCount += 1;
  if (document.getElementById(STYLE_ID)) return;
  const el = document.createElement('style');
  el.id = STYLE_ID;
  el.textContent = OVERLAY_CSS;
  document.head.appendChild(el);
}

function releaseStyles(): void {
  styleRefCount = Math.max(0, styleRefCount - 1);
  if (styleRefCount === 0) {
    document.getElementById(STYLE_ID)?.remove();
  }
}

// ---------------------------------------------------------------------------
// 3D Stratigraphy Masonry-Phase Lens (FrontSide, zero PointLight/ShaderMaterial)
// ---------------------------------------------------------------------------

function buildStratigraphyGroup(): { group: THREE.Group; disposables: Array<{ dispose(): void }> } {
  const group = new THREE.Group();
  group.name = 'stratigraphyMasonryPhaseLens';
  group.visible = false;
  group.raycast = () => undefined;

  const disposables: Array<{ dispose(): void }> = [];

  const COLORS = {
    preHerodian: 0x4fc994,
    herodian: 0xf0be59,
    ophel: 0xe87d52,
  } as const;

  const makeBandMat = (color: number, opacity: number): THREE.MeshBasicMaterial => {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.FrontSide,
      toneMapped: false,
    });
    disposables.push(mat);
    return mat;
  };

  const makeLineMat = (color: number, opacity = 0.92): THREE.LineBasicMaterial => {
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
    });
    disposables.push(mat);
    return mat;
  };

  const preHeroMat = makeBandMat(COLORS.preHerodian, 0.72);
  const heroMat = makeBandMat(COLORS.herodian, 0.76);
  const ophelMat = makeBandMat(COLORS.ophel, 0.74);

  const preHeroLineMat = makeLineMat(COLORS.preHerodian, 0.95);
  const heroLineMat = makeLineMat(COLORS.herodian, 0.95);
  const ophelLineMat = makeLineMat(COLORS.ophel, 0.92);

  const lineVerts: Record<'preHerodian' | 'herodian' | 'ophel', number[]> = {
    preHerodian: [],
    herodian: [],
    ophel: [],
  };

  const pushOutwardNormal = (
    a: readonly [number, number],
    b: readonly [number, number],
  ): readonly [number, number] => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    let nx = -dz / len;
    let nz = dx / len;
    const midX = (a[0] + b[0]) * 0.5;
    const midZ = (a[1] + b[1]) * 0.5;
    // Flip if pointing inward toward the Temple Mount centroid.
    if (nx * (midX - MOUNT_CENTER_X) + nz * (midZ - MOUNT_CENTER_Z) < 0) {
      nx = -nx;
      nz = -nz;
    }
    return [nx, nz];
  };

  const addBeam = (
    a: readonly [number, number],
    b: readonly [number, number],
    yCenter: number,
    thickness: number,
    height: number,
    outwardOffset: number,
    mat: THREE.MeshBasicMaterial,
    sourceId: string,
    lineBucket: 'preHerodian' | 'herodian' | 'ophel',
    name: string,
  ): void => {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.1) return;
    const [nx, nz] = pushOutwardNormal(a, b);
    const geo = new THREE.BoxGeometry(len, height, thickness);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.position.set(
      (a[0] + b[0]) * 0.5 + nx * outwardOffset,
      yCenter,
      (a[1] + b[1]) * 0.5 + nz * outwardOffset,
    );
    mesh.rotation.y = Math.atan2(a[1] - b[1], b[0] - a[0]);
    mesh.renderOrder = 6;
    mesh.raycast = () => undefined;
    tagSource(mesh, sourceId);
    group.add(mesh);

    const edgeOff = outwardOffset + thickness * 0.55;
    const bucket = lineVerts[lineBucket];
    bucket.push(
      a[0] + nx * edgeOff, yCenter + height * 0.55, a[1] + nz * edgeOff,
      b[0] + nx * edgeOff, yCenter + height * 0.55, b[1] + nz * edgeOff,
      a[0] + nx * edgeOff, yCenter - height * 0.55, a[1] + nz * edgeOff,
      b[0] + nx * edgeOff, yCenter - height * 0.55, b[1] + nz * edgeOff,
    );
  };

  const addSeamPillar = (
    p: readonly [number, number],
    dirRef: readonly [number, number],
    y0: number,
    y1: number,
    width: number,
    outwardOffset: number,
    mat: THREE.MeshBasicMaterial,
    sourceId: string,
    lineBucket: 'preHerodian' | 'herodian' | 'ophel',
    name: string,
  ): void => {
    const [nx, nz] = pushOutwardNormal(p, dirRef);
    const h = y1 - y0;
    const geo = new THREE.BoxGeometry(width, h, width);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.position.set(p[0] + nx * outwardOffset, (y0 + y1) * 0.5, p[1] + nz * outwardOffset);
    mesh.renderOrder = 7;
    mesh.raycast = () => undefined;
    tagSource(mesh, sourceId);
    group.add(mesh);

    const edgeOff = outwardOffset + width * 0.6;
    lineVerts[lineBucket].push(
      p[0] + nx * edgeOff, y0, p[1] + nz * edgeOff,
      p[0] + nx * edgeOff, y1, p[1] + nz * edgeOff,
    );
  };

  // Phase 1: Pre-Herodian / Hasmonean Eastern Masonry (north of the 32 m Straight Joint)
  for (const [y, h] of [[-1.6, 2.0], [-18.0, 1.5], [-34.0, 1.3]] as const) {
    addBeam(
      HW_STRAIGHT_JOINT, HW_NE, y, 0.9, h, 0.95,
      preHeroMat, 'eastern_wall_straight_joint', 'preHerodian', 'strat-east-pre-herodian',
    );
  }
  addSeamPillar(
    HW_STRAIGHT_JOINT, HW_NE, -46, 5.0, 1.25, 1.15,
    preHeroMat, 'eastern_wall_straight_joint', 'preHerodian', 'strat-straight-joint-north-seam',
  );

  // Phase 2: Herodian Drafted-Margin Expansion (SE corner south of Straight Joint, South Wall, SW, Robinson, Wilson)
  const herodianRuns: readonly [readonly [number, number], readonly [number, number], string][] = [
    [HW_SE, HW_STRAIGHT_JOINT, 'strat-east-herodian-south'],
    [HW_SW, HW_SE, 'strat-south-herodian'],
    [HW_SW, HW_BEND, 'strat-west-robinson-herodian'],
    [HW_BEND, HW_WILSON, 'strat-west-wilson-herodian'],
  ];
  for (const [a, b, runName] of herodianRuns) {
    for (const [y, h] of [[-1.6, 2.1], [-18.0, 1.6], [-34.0, 1.3]] as const) {
      addBeam(
        a, b, y, 0.95, h, 0.95,
        heroMat, 'robinsons_arch_excavations', 'herodian', runName,
      );
    }
  }
  addSeamPillar(
    lerp2(HW_SE, HW_STRAIGHT_JOINT, 0.98), HW_SE, -46, 5.0, 1.1, 1.15,
    heroMat, 'robinsons_arch_excavations', 'herodian', 'strat-straight-joint-south-seam',
  );
  addSeamPillar(
    HW_SW, HW_SE, -46, 6.0, 1.4, 1.25,
    heroMat, 'robinsons_arch_excavations', 'herodian', 'strat-sw-corner-pillar',
  );
  addSeamPillar(
    HW_ROBINSON, HW_BEND, -36, 4.0, 1.1, 1.2,
    heroMat, 'robinsons_arch_excavations', 'herodian', 'strat-robinson-pillar',
  );
  addSeamPillar(
    HW_WILSON, HW_BEND, -36, 4.0, 1.1, 1.2,
    heroMat, 'wilsons_arch_excavations', 'herodian', 'strat-wilson-pillar',
  );

  // Phase 3: First Temple / Nehemiah Ophel Seam (southern Ophel ridge contour south of Huldah gates)
  const ophelPts: readonly (readonly [number, number])[] = [
    [-62, 256],
    [-26, 266],
    [12, 260],
    [54, 256],
    [98, 262],
    [118, 286],
  ];
  for (let i = 1; i < ophelPts.length; i++) {
    const a = ophelPts[i - 1]!;
    const b = ophelPts[i]!;
    addBeam(
      a, b, -14.5, 1.05, 1.9, 0.0,
      ophelMat, 'ophel_solomonic_wall_gatehouse', 'ophel', `strat-ophel-seam-${i}`,
    );
    addBeam(
      a, b, -26.0, 0.9, 1.35, 0.0,
      ophelMat, 'ophel_solomonic_wall_gatehouse', 'ophel', `strat-ophel-lower-${i}`,
    );
  }
  addSeamPillar(
    [18, 259], [54, 256], -34, 2.0, 1.3, 0.0,
    ophelMat, 'ophel_solomonic_wall_gatehouse', 'ophel', 'strat-ophel-gate-marker',
  );

  // Crisp glowing LineSegments edge frames for each masonry phase
  const flushLines = (key: 'preHerodian' | 'herodian' | 'ophel', mat: THREE.LineBasicMaterial, sourceId: string): void => {
    const verts = lineVerts[key];
    if (verts.length === 0) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    disposables.push(geo);
    const lines = new THREE.LineSegments(geo, mat);
    lines.name = `strat-lines-${key}`;
    lines.renderOrder = 8;
    lines.raycast = () => undefined;
    tagSource(lines, sourceId);
    group.add(lines);
  };
  flushLines('preHerodian', preHeroLineMat, 'eastern_wall_straight_joint');
  flushLines('herodian', heroLineMat, 'robinsons_arch_excavations');
  flushLines('ophel', ophelLineMat, 'ophel_solomonic_wall_gatehouse');

  return { group, disposables };
}

// ---------------------------------------------------------------------------
// Controller Factory
// ---------------------------------------------------------------------------

const MAX_PIN_POOL = 10;
const CARDINAL_ANGLES: readonly { deg: number; key: keyof typeof UI_TEXT.cardinals }[] = [
  { deg: 0, key: 'n' },
  { deg: 45, key: 'ne' },
  { deg: 90, key: 'e' },
  { deg: 135, key: 'se' },
  { deg: 180, key: 's' },
  { deg: 225, key: 'sw' },
  { deg: 270, key: 'w' },
  { deg: 315, key: 'nw' },
];
const MAX_LANDMARK_POOL = 8;
const COMPASS_HALF_FOV_DEG = 68;
const COMPASS_PX_PER_DEG = 2.85;

function shortestAngleDiffDeg(targetDeg: number, yawDeg: number): number {
  let d = (targetDeg - yawDeg) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

export function createContextPinsController(cb: ContextPinsCallbacks): ContextPinsController {
  acquireStyles();
  const mountRoot = document.getElementById('ui') ?? document.body;
  const events = new AbortController();
  const { signal } = events;

  const { group, disposables } = buildStratigraphyGroup();

  let currentEra: TempleEraId = 'bayis_sheni';
  let rishonBroadWall = true;
  let currentLang: 'en' | 'he' = 'en';
  let rawLang: Lang = 'en';
  let pinsOn = false;
  let compassOn = false;
  let stratigraphyOn = false;
  let journeyOn = false;
  let suppressed = false;
  let openPinId: string | null = null;
  let selectedStationIdx = 3; // Shiloh default or synced on era change
  let disposed = false;

  // Reusable math scratch vectors (ZERO allocation in update())
  const projVec = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  let lastYawDeg = NaN;
  let lastW = 0;
  let lastH = 0;

  // -------------------------------------------------------------------------
  // 1. Archaeological Findspot Pins Layer
  // -------------------------------------------------------------------------

  const pinsLayer = document.createElement('div');
  pinsLayer.className = 'vc-root vc-pins-layer';
  pinsLayer.hidden = true;
  pinsLayer.inert = true;
  pinsLayer.setAttribute('role', 'region');

  interface PinSlot {
    btn: HTMLButtonElement;
    labelEl: HTMLSpanElement;
    pin: FindspotPin | null;
  }

  const pinSlots: PinSlot[] = [];
  for (let i = 0; i < MAX_PIN_POOL; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vc-pin';
    btn.hidden = true;
    const dot = document.createElement('span');
    dot.className = 'vc-pin-dot';
    dot.setAttribute('aria-hidden', 'true');
    const labelEl = document.createElement('span');
    btn.append(dot, labelEl);
    const slot: PinSlot = { btn, labelEl, pin: null };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!slot.pin) return;
      openPinId = openPinId === slot.pin.id ? null : slot.pin.id;
      syncPinCardContent();
    }, { signal });
    pinSlots.push(slot);
    pinsLayer.appendChild(btn);
  }

  // Inline anchored micro-popover card
  const pinCard = document.createElement('div');
  pinCard.className = 'vc-pin-card';
  pinCard.hidden = true;
  pinCard.setAttribute('role', 'dialog');

  const cardHead = document.createElement('div');
  cardHead.className = 'vc-pin-card-head';
  const cardTitle = document.createElement('h4');
  cardTitle.className = 'vc-pin-card-title';
  const cardClose = document.createElement('button');
  cardClose.type = 'button';
  cardClose.className = 'vc-pin-card-close';
  cardClose.textContent = '×';
  cardHead.append(cardTitle, cardClose);

  const cardNote = document.createElement('p');
  cardNote.className = 'vc-pin-card-note';

  const cardActions = document.createElement('div');
  cardActions.className = 'vc-pin-card-actions';
  const cardFlyBtn = document.createElement('button');
  cardFlyBtn.type = 'button';
  cardFlyBtn.className = 'vc-btn is-primary';
  const cardSrcBtn = document.createElement('button');
  cardSrcBtn.type = 'button';
  cardSrcBtn.className = 'vc-btn';
  const cardKliBtn = document.createElement('button');
  cardKliBtn.type = 'button';
  cardKliBtn.className = 'vc-btn';
  cardActions.append(cardFlyBtn, cardSrcBtn, cardKliBtn);
  pinCard.append(cardHead, cardNote, cardActions);
  pinsLayer.appendChild(pinCard);

  const visiblePinsForEra = (): readonly FindspotPin[] =>
    ERA_PINS[currentEra].filter((p) => !p.requiresBroadWall || rishonBroadWall);

  const getOpenPin = (): FindspotPin | null => {
    if (!openPinId) return null;
    return visiblePinsForEra().find((p) => p.id === openPinId) ?? null;
  };

  cardClose.addEventListener('click', (e) => {
    e.stopPropagation();
    openPinId = null;
    syncPinCardContent();
  }, { signal });

  cardFlyBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const p = getOpenPin();
    if (p) cb.onFlyTo(p.camPosM, p.posM, p.fov);
  }, { signal });

  cardSrcBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const p = getOpenPin();
    if (p) cb.onOpenSource(p.sourceId);
  }, { signal });

  cardKliBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const p = getOpenPin();
    if (p?.kliId && cb.onOpenKeilim) cb.onOpenKeilim(p.kliId);
  }, { signal });

  pinsLayer.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openPinId) {
      e.preventDefault();
      e.stopPropagation();
      openPinId = null;
      syncPinCardContent();
    }
  }, { signal });

  // -------------------------------------------------------------------------
  // 2. Topographic Horizon Compass
  // -------------------------------------------------------------------------

  const compassEl = document.createElement('div');
  compassEl.className = 'vc-root vc-horizon-compass';
  compassEl.hidden = true;
  compassEl.inert = true;
  compassEl.setAttribute('role', 'region');

  const compassMask = document.createElement('div');
  compassMask.className = 'vc-compass-mask';
  const compassNeedle = document.createElement('div');
  compassNeedle.className = 'vc-compass-needle';
  compassNeedle.setAttribute('aria-hidden', 'true');
  const compassDeg = document.createElement('div');
  compassDeg.className = 'vc-compass-deg';
  compassDeg.textContent = '0°';

  const cardinalNodes: { el: HTMLDivElement; labelEl: HTMLSpanElement; deg: number; key: keyof typeof UI_TEXT.cardinals }[] = [];
  for (const c of CARDINAL_ANGLES) {
    const el = document.createElement('div');
    el.className = 'vc-compass-tick';
    const bar = document.createElement('span');
    bar.className = 'vc-compass-tick-bar';
    const labelEl = document.createElement('span');
    labelEl.textContent = UI_TEXT.cardinals[c.key].en;
    el.append(bar, labelEl);
    compassMask.appendChild(el);
    cardinalNodes.push({ el, labelEl, deg: c.deg, key: c.key });
  }

  const landmarkNodes: { el: HTMLDivElement; labelEl: HTMLSpanElement; bearingDeg: number; active: boolean }[] = [];
  for (let i = 0; i < MAX_LANDMARK_POOL; i++) {
    const el = document.createElement('div');
    el.className = 'vc-compass-mark';
    el.hidden = true;
    const dot = document.createElement('span');
    dot.className = 'vc-compass-mark-dot';
    const labelEl = document.createElement('span');
    el.append(dot, labelEl);
    compassMask.appendChild(el);
    landmarkNodes.push({ el, labelEl, bearingDeg: 0, active: false });
  }

  compassMask.append(compassNeedle, compassDeg);
  compassEl.appendChild(compassMask);

  // -------------------------------------------------------------------------
  // 3. Stratigraphic Masonry-Phase Legend Pill
  // -------------------------------------------------------------------------

  const stratLegend = document.createElement('div');
  stratLegend.className = 'vc-root vc-legend vc-stratigraphy';
  stratLegend.hidden = true;
  stratLegend.inert = true;
  stratLegend.setAttribute('role', 'region');

  const stratTitle = document.createElement('h4');
  stratTitle.className = 'vc-strat-title';
  const stratList = document.createElement('ul');
  stratList.className = 'vc-strat-list';

  const makeStratItem = (colorHex: string): { li: HTMLLIElement; textEl: HTMLSpanElement } => {
    const li = document.createElement('li');
    li.className = 'vc-strat-item';
    const sw = document.createElement('span');
    sw.className = 'vc-swatch';
    sw.style.background = colorHex;
    sw.style.color = colorHex;
    sw.setAttribute('aria-hidden', 'true');
    const textEl = document.createElement('span');
    li.append(sw, textEl);
    return { li, textEl };
  };
  const stratPreItem = makeStratItem('#4fc994');
  const stratHeroItem = makeStratItem('#f0be59');
  const stratOphelItem = makeStratItem('#e87d52');
  stratList.append(stratPreItem.li, stratHeroItem.li, stratOphelItem.li);
  stratLegend.append(stratTitle, stratList);

  // -------------------------------------------------------------------------
  // 4. Mishkan & Ark Historical Stations Journey Strip
  // -------------------------------------------------------------------------

  const journeyStrip = document.createElement('div');
  journeyStrip.className = 'vc-root vc-journey-strip';
  journeyStrip.hidden = true;
  journeyStrip.inert = true;
  journeyStrip.setAttribute('role', 'region');

  const journeyHead = document.createElement('div');
  journeyHead.className = 'vc-journey-head';
  const journeyTitle = document.createElement('span');
  journeyTitle.className = 'vc-journey-title';
  const journeyClose = document.createElement('button');
  journeyClose.type = 'button';
  journeyClose.className = 'vc-pin-card-close';
  journeyClose.textContent = '×';
  journeyHead.append(journeyTitle, journeyClose);

  const journeyRail = document.createElement('div');
  journeyRail.className = 'vc-journey-rail';

  const stepNodes: {
    btn: HTMLButtonElement;
    nameEl: HTMLSpanElement;
    durEl: HTMLSpanElement;
    station: JourneyStation;
  }[] = [];

  JOURNEY_STATIONS.forEach((station, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vc-journey-step';
    const numEl = document.createElement('span');
    numEl.className = 'vc-journey-step-num';
    numEl.textContent = String(idx + 1);
    const nameEl = document.createElement('span');
    nameEl.className = 'vc-journey-step-name';
    const durEl = document.createElement('span');
    durEl.className = 'vc-journey-step-dur';
    btn.append(numEl, nameEl, durEl);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedStationIdx = idx;
      syncJourneyContent();
    }, { signal });
    journeyRail.appendChild(btn);
    stepNodes.push({ btn, nameEl, durEl, station });
  });

  const journeyDetail = document.createElement('div');
  journeyDetail.className = 'vc-journey-detail';
  const journeyNote = document.createElement('p');
  journeyNote.className = 'vc-journey-note';
  const journeyActions = document.createElement('div');
  journeyActions.className = 'vc-journey-actions';
  const journeyJumpBtn = document.createElement('button');
  journeyJumpBtn.type = 'button';
  journeyJumpBtn.className = 'vc-btn is-primary';
  const journeySrcBtn = document.createElement('button');
  journeySrcBtn.type = 'button';
  journeySrcBtn.className = 'vc-btn';
  const journeySecBtn = document.createElement('button');
  journeySecBtn.type = 'button';
  journeySecBtn.className = 'vc-btn';
  journeyActions.append(journeyJumpBtn, journeySrcBtn, journeySecBtn);
  journeyDetail.append(journeyNote, journeyActions);
  journeyStrip.append(journeyHead, journeyRail, journeyDetail);

  journeyClose.addEventListener('click', (e) => {
    e.stopPropagation();
    journeyOn = false;
    syncVisibility();
  }, { signal });

  journeyJumpBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const st = JOURNEY_STATIONS[selectedStationIdx];
    if (st) cb.onSelectEra(st.era);
  }, { signal });

  journeySrcBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const st = JOURNEY_STATIONS[selectedStationIdx];
    if (st) cb.onOpenSource(st.sourceId);
  }, { signal });

  journeySecBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const st = JOURNEY_STATIONS[selectedStationIdx];
    if (st?.secondarySourceId) cb.onOpenSource(st.secondarySourceId);
  }, { signal });

  mountRoot.append(pinsLayer, compassEl, stratLegend, journeyStrip);

  // -------------------------------------------------------------------------
  // Sync Helpers
  // -------------------------------------------------------------------------

  function syncPinCardContent(): void {
    const pin = getOpenPin();
    for (const slot of pinSlots) {
      slot.btn.classList.toggle('is-open', !!pin && slot.pin?.id === pin.id);
    }
    if (!pin) {
      pinCard.hidden = true;
      return;
    }
    const yi = getLocaleContent(rawLang)?.contextPins;
    const pinKey = pin.id.replaceAll('-', '_');
    cardTitle.textContent = yi?.[`pin_${pinKey}_title`] ?? pin.title[currentLang];
    cardNote.textContent = yi?.[`pin_${pinKey}_note`] ?? pin.note[currentLang];
    cardClose.setAttribute('aria-label', yi?.close ?? UI_TEXT.close[currentLang]);
    cardFlyBtn.textContent = yi?.flyTo ?? UI_TEXT.flyTo[currentLang];
    cardSrcBtn.textContent = yi?.source ?? UI_TEXT.source[currentLang];
    const hasKli = Boolean(pin.kliId && cb.onOpenKeilim);
    cardKliBtn.hidden = !hasKli;
    if (hasKli) cardKliBtn.textContent = yi?.studio ?? UI_TEXT.studio[currentLang];
    pinCard.hidden = false;
  }

  function syncPinsForEraAndLang(): void {
    const pins = visiblePinsForEra();
    const yi = getLocaleContent(rawLang)?.contextPins;
    for (let i = 0; i < MAX_PIN_POOL; i++) {
      const slot = pinSlots[i]!;
      const p = pins[i] ?? null;
      slot.pin = p;
      if (p) {
        const pTitle = yi?.[`pin_${p.id.replaceAll('-', '_')}_title`] ?? p.title[currentLang];
        slot.labelEl.textContent = pTitle;
        slot.btn.setAttribute('aria-label', pTitle);
      } else {
        slot.btn.hidden = true;
      }
    }
    if (openPinId && !pins.some((p) => p.id === openPinId)) {
      openPinId = null;
    }
    syncPinCardContent();
  }

  function syncCompassLabels(): void {
    const yi = getLocaleContent(rawLang)?.contextPins;
    for (const node of cardinalNodes) {
      node.labelEl.textContent = yi?.[`cardinal_${node.key}`] ?? UI_TEXT.cardinals[node.key][currentLang];
    }
    const marks = landmarksForEra(currentEra);
    const markGroup = currentEra === 'mishkan' ? 'mishkan' : currentEra === 'givon' ? 'givon' : currentEra === 'shiloh' ? 'shiloh' : 'jerusalem';
    for (let i = 0; i < MAX_LANDMARK_POOL; i++) {
      const node = landmarkNodes[i]!;
      const m = marks[i];
      if (m) {
        node.active = true;
        node.bearingDeg = m.bearingDeg;
        node.labelEl.textContent = yi?.[`landmark_${markGroup}_${m.bearingDeg}`] ?? m.label[currentLang];
      } else {
        node.active = false;
        node.el.hidden = true;
      }
    }
    lastYawDeg = NaN; // Force refresh on next frame
  }

  function syncStratLabels(): void {
    const yi = getLocaleContent(rawLang)?.contextPins;
    stratTitle.textContent = yi?.stratTitle ?? UI_TEXT.stratTitle[currentLang];
    stratPreItem.textEl.textContent = yi?.stratPreHerodian ?? UI_TEXT.stratPreHerodian[currentLang];
    stratHeroItem.textEl.textContent = yi?.stratHerodian ?? UI_TEXT.stratHerodian[currentLang];
    stratOphelItem.textEl.textContent = yi?.stratOphel ?? UI_TEXT.stratOphel[currentLang];
  }

  function syncJourneyContent(): void {
    const yi = getLocaleContent(rawLang)?.contextPins;
    journeyTitle.textContent = yi?.journeyTitle ?? UI_TEXT.journeyTitle[currentLang];
    journeyClose.setAttribute('aria-label', yi?.close ?? UI_TEXT.close[currentLang]);
    journeyJumpBtn.textContent = yi?.journeyJump ?? UI_TEXT.journeyJump[currentLang];
    journeySrcBtn.textContent = yi?.journeyPrimary ?? UI_TEXT.journeyPrimary[currentLang];
    journeySecBtn.textContent = yi?.journeyContext ?? UI_TEXT.journeyContext[currentLang];

    stepNodes.forEach(({ btn, nameEl, durEl, station }, idx) => {
      const stKey = station.id.replaceAll('-', '_');
      nameEl.textContent = yi?.[`station_${stKey}_label`] ?? station.label[currentLang];
      durEl.textContent = yi?.[`station_${stKey}_duration`] ?? station.duration[currentLang];
      btn.classList.toggle('is-selected', idx === selectedStationIdx);
      btn.setAttribute('aria-pressed', idx === selectedStationIdx ? 'true' : 'false');
    });

    const active = JOURNEY_STATIONS[selectedStationIdx];
    if (active) {
      journeyNote.textContent = yi?.[`station_${active.id.replaceAll('-', '_')}_detail`] ?? active.detail[currentLang];
      journeySecBtn.hidden = !active.secondarySourceId;
    }
  }

  function syncDirectionAndLang(): void {
    const dir = baseLang(currentLang) === 'he' ? 'rtl' : 'ltr';
    const yi = getLocaleContent(rawLang)?.contextPins;
    for (const el of [pinsLayer, compassEl, stratLegend, journeyStrip]) {
      el.setAttribute('lang', rawLang);
      el.setAttribute('dir', dir);
    }
    pinsLayer.setAttribute('aria-label', yi?.pinsAria ?? UI_TEXT.pinsAria[currentLang]);
    compassEl.setAttribute('aria-label', yi?.compassAria ?? UI_TEXT.compassAria[currentLang]);
    stratLegend.setAttribute('aria-label', yi?.stratTitle ?? UI_TEXT.stratTitle[currentLang]);
    journeyStrip.setAttribute('aria-label', yi?.journeyTitle ?? UI_TEXT.journeyTitle[currentLang]);
    // Keep compass azimuth tape LTR spatially even in Hebrew so +90° East sits right of 0° North.
    compassMask.setAttribute('dir', 'ltr');
  }

  function syncVisibility(): void {
    const showPins = pinsOn && !suppressed;
    pinsLayer.hidden = !showPins;
    pinsLayer.inert = !showPins;

    const showCompass = compassOn && !suppressed;
    compassEl.hidden = !showCompass;
    compassEl.inert = !showCompass;

    const showStrat = stratigraphyOn && !suppressed;
    group.visible = showStrat;
    stratLegend.hidden = !showStrat;
    stratLegend.inert = !showStrat;

    const showJourney = journeyOn && !suppressed;
    journeyStrip.hidden = !showJourney;
    journeyStrip.inert = !showJourney;

    if (showCompass) lastYawDeg = NaN;
  }

  // Initial content hydration
  syncDirectionAndLang();
  syncPinsForEraAndLang();
  syncCompassLabels();
  syncStratLabels();
  syncJourneyContent();
  syncVisibility();

  // -------------------------------------------------------------------------
  // Public Controller API
  // -------------------------------------------------------------------------

  return {
    group,
    get pinsActive() {
      return pinsOn;
    },
    get compassActive() {
      return compassOn;
    },
    get stratigraphyActive() {
      return stratigraphyOn;
    },
    get journeyActive() {
      return journeyOn;
    },

    setPinsActive(on: boolean) {
      if (disposed || pinsOn === on) return;
      pinsOn = on;
      if (!on) openPinId = null;
      syncPinCardContent();
      syncVisibility();
    },

    setCompassActive(on: boolean) {
      if (disposed || compassOn === on) return;
      compassOn = on;
      syncVisibility();
    },

    setStratigraphyActive(on: boolean) {
      if (disposed || stratigraphyOn === on) return;
      stratigraphyOn = on;
      syncVisibility();
    },

    setJourneyActive(on: boolean) {
      if (disposed || journeyOn === on) return;
      journeyOn = on;
      syncVisibility();
    },

    setEra(era: TempleEraId) {
      if (disposed || currentEra === era) return;
      currentEra = era;
      openPinId = null;
      syncPinsForEraAndLang();
      syncCompassLabels();
      // Gently highlight a matching station if none matches the new era yet.
      if (JOURNEY_STATIONS[selectedStationIdx]?.era !== era) {
        const matchIdx = JOURNEY_STATIONS.findIndex((s) => s.era === era);
        if (matchIdx >= 0) {
          selectedStationIdx = matchIdx;
          syncJourneyContent();
        }
      }
    },

    setRishonBroadWall(on: boolean) {
      if (disposed || rishonBroadWall === on) return;
      rishonBroadWall = on;
      if (currentEra === 'bayis_rishon') syncPinsForEraAndLang();
    },

    setLanguage(lang: Lang) {
      if (disposed || rawLang === lang) return;
      rawLang = lang;
      currentLang = baseLang(lang);
      syncDirectionAndLang();
      syncPinsForEraAndLang();
      syncCompassLabels();
      syncStratLabels();
      syncJourneyContent();
    },

    setSuppressed(hidden: boolean) {
      if (disposed || suppressed === hidden) return;
      suppressed = hidden;
      syncVisibility();
    },

    update(camera: THREE.PerspectiveCamera, viewportW: number, viewportH: number) {
      if (disposed || suppressed || viewportW <= 0 || viewportH <= 0) return;

      // 1. Update projected archaeological findspot pins (zero allocation)
      if (pinsOn) {
        const openId = openPinId;
        let openX = 0;
        let openY = 0;
        let openVisible = false;

        for (let i = 0; i < MAX_PIN_POOL; i++) {
          const slot = pinSlots[i]!;
          const pin = slot.pin;
          if (!pin) {
            if (!slot.btn.hidden) slot.btn.hidden = true;
            continue;
          }
          projVec.set(pin.posM[0], pin.posM[1], pin.posM[2]).project(camera);
          const sx = (projVec.x * 0.5 + 0.5) * viewportW;
          const sy = (-projVec.y * 0.5 + 0.5) * viewportH;
          const inView =
            projVec.z >= -1 &&
            projVec.z <= 1 &&
            sx >= 8 &&
            sx <= viewportW - 8 &&
            sy >= 48 &&
            sy <= viewportH - 16;

          if (!inView) {
            if (!slot.btn.hidden) slot.btn.hidden = true;
            continue;
          }
          const clampedX = viewportW > 180 ? Math.max(76, Math.min(viewportW - 76, sx)) : sx;
          if (slot.btn.hidden) slot.btn.hidden = false;
          slot.btn.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;

          if (openId === pin.id) {
            openX = clampedX;
            openY = sy;
            openVisible = true;
          }
        }

        if (openId && !pinCard.hidden) {
          if (!openVisible) {
            pinCard.style.transform = 'translate3d(-9999px, -9999px, 0)';
          } else {
            const cardW = Math.min(296, viewportW - 24);
            const cardH = 160;
            const cx = Math.max(12, Math.min(viewportW - cardW - 12, openX - cardW * 0.5));
            const above = openY - cardH - 36 >= 68;
            const cy = above ? openY - cardH - 36 : Math.min(viewportH - cardH - 16, openY + 12);
            pinCard.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
          }
        }
      }

      // 2. Update Topographic Horizon Compass azimuth tape (zero allocation)
      if (compassOn) {
        camera.getWorldDirection(camDir);
        // +X east (90°), +Z south (180°), -X west (270°), -Z north (0°)
        let yawDeg = (Math.atan2(camDir.x, -camDir.z) * 180) / Math.PI;
        if (yawDeg < 0) yawDeg += 360;

        if (
          Math.abs(shortestAngleDiffDeg(yawDeg, lastYawDeg)) >= 0.08 ||
          viewportW !== lastW ||
          viewportH !== lastH
        ) {
          lastYawDeg = yawDeg;
          lastW = viewportW;
          lastH = viewportH;
          compassDeg.textContent = `${Math.round(yawDeg) % 360}°`;

          for (let i = 0; i < cardinalNodes.length; i++) {
            const node = cardinalNodes[i]!;
            const diff = shortestAngleDiffDeg(node.deg, yawDeg);
            if (Math.abs(diff) > COMPASS_HALF_FOV_DEG) {
              if (!node.el.hidden) node.el.hidden = true;
              continue;
            }
            if (node.el.hidden) node.el.hidden = false;
            const px = diff * COMPASS_PX_PER_DEG;
            node.el.style.transform = `translate3d(${px.toFixed(1)}px, 0, 0) translateX(-50%)`;
            node.el.style.opacity = String(Math.max(0.15, 1 - Math.abs(diff) / COMPASS_HALF_FOV_DEG).toFixed(2));
          }

          for (let i = 0; i < landmarkNodes.length; i++) {
            const node = landmarkNodes[i]!;
            if (!node.active) continue;
            const diff = shortestAngleDiffDeg(node.bearingDeg, yawDeg);
            if (Math.abs(diff) > COMPASS_HALF_FOV_DEG) {
              if (!node.el.hidden) node.el.hidden = true;
              continue;
            }
            if (node.el.hidden) node.el.hidden = false;
            const px = diff * COMPASS_PX_PER_DEG;
            node.el.style.transform = `translate3d(${px.toFixed(1)}px, 0, 0) translateX(-50%)`;
            node.el.style.opacity = String(Math.max(0.2, 1 - Math.abs(diff) / COMPASS_HALF_FOV_DEG).toFixed(2));
          }
        }
      }
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      events.abort();
      pinsLayer.remove();
      compassEl.remove();
      stratLegend.remove();
      journeyStrip.remove();
      for (const d of disposables) d.dispose();
      group.clear();
      group.removeFromParent();
      releaseStyles();
    },
  };
}
