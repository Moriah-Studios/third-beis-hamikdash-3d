/**
 * Keilim Studio · Archaeology pack (Archaeological Context).
 *
 *  - `soreg_warning_stone`         Greek warning stone of the Soreg, with the exact 49 × 31 × 27 cm 1935 fragment
 *  - `shiloach_inscription`        Six-line Ktav Ivri inscription from the Shiloach tunnel
 *  - `beqa_weight`                 First Temple domed stone weight inscribed בקע in mirror script
 *  - `tyropoeon_gold_bell`         Small gold bell from the Second Temple drainage channel
 *  - `trumpeting_stone_studio`     “To the place of trumpeting” parapet stone (surviving text לבית התקיעה לה)
 *  - `magdala_stone_studio`        Carved limestone replica from Migdal
 *  - `upper_city_menorah_graffito` Incised 32 × 32 cm lime-plaster wall sketch (Avigad, 1969 — NOT a halachic ruling)
 *  - `ketef_hinnom_scrolls`        Strictly rolled & sealed First Temple silver scrolls (27 × 11 mm & 11 × 5 mm)
 *
 * These are replicas of finds, shown beside the Torah sources and never in place of them.
 * Where a size, weight or alloy is not published in the sources we read, the studio says the
 * model is illustrative instead of inventing a number.
 *
 * Inscriptions are cut procedurally into DataTextures from stroke tables (no fonts, so the
 * letters render the same everywhere, including Ktav Ivri, which most system fonts lack).
 * Every part is built in metres and registered at scale 1. No dynamic lights. Every new
 * `MeshStandardMaterial` defines `TB_NO_POINT_LIGHTS` and opaque meshes are `FrontSide`.
 * Every `he` string is pure Hebrew.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Vec3 } from '../data/dimensions';
import type { AnimatedEffect } from '../materials/shaders';
import type { MaterialLibrary } from '../materials/textures';
import type { BilingualText, InspectableKliMeta, KliPartInfo } from './keilimInspector';
import { at, mesh, ring, rod, tube } from './sacredVessels';
import {
  MORE_ARCHAEOLOGY_KEILIM_IDS,
  MORE_ARCHAEOLOGY_KEILIM_META,
  buildMoreArchaeologyArtifact,
  type MoreArchaeologyKliId,
} from './keilimExtraArchaeologyMore';

// ---------------------------------------------------------------------------
// Public contract
// ---------------------------------------------------------------------------

export const BASE_ARCHAEOLOGY_KEILIM_IDS = [
  'soreg_warning_stone',
  'shiloach_inscription',
  'beqa_weight',
  'tyropoeon_gold_bell',
  'trumpeting_stone_studio',
  'magdala_stone_studio',
  'upper_city_menorah_graffito',
  'ketef_hinnom_scrolls',
] as const;

export const ARCHAEOLOGY_KEILIM_IDS = [
  ...BASE_ARCHAEOLOGY_KEILIM_IDS,
  ...MORE_ARCHAEOLOGY_KEILIM_IDS,
] as const;

export type BaseArchaeologyKliId = typeof BASE_ARCHAEOLOGY_KEILIM_IDS[number];
export type ArchaeologyKliId = typeof ARCHAEOLOGY_KEILIM_IDS[number];

export type ArchaeologyKliMeta = Omit<InspectableKliMeta, 'id'> & { readonly id: ArchaeologyKliId };

export const label = (en: string, he: string): BilingualText => ({ en, he });

const soregCitation = label('Middos 2:3 · Keilim 1:8 · Josephus, Wars 5.5.2', 'מדות ב׳, ג׳ · כלים א׳, ח׳ · מלחמות היהודים ה׳, ה׳, ב׳');
const shiloachCitation = label('Melachim II 20:20 · Divrei HaYamim II 32:30', 'מלכים ב׳ כ׳, כ׳ · דברי הימים ב׳ ל״ב, ל׳');
const beqaCitation = label('Shemos 38:26 · Shemos 30:13', 'שמות ל״ח, כ״ו · שמות ל׳, י״ג');
const bellCitation = label('Shemos 28:33–35', 'שמות כ״ח, ל״ג–ל״ה');
const trumpetCitation = label('Shabbos 35b · Sukkah 53b', 'שבת ל״ה ע״ב · סוכה נ״ג ע״ב');
const menorahGraffitoCitation = label('Rambam, Beis HaBechirah 3:1–10 · Rashi, Shemos 25:32 · Menachos 28b', 'רמב״ם, בית הבחירה ג׳, א׳–י׳ · רש״י, שמות כ״ה, ל״ב · מנחות כ״ח ע״ב');
const ketefHinnomCitation = label('Bamidbar 6:24–26 · Sotah 7:6 · Rambam, Nesias Kapayim 14:1–2', 'במדבר ו׳, כ״ד–כ״ו · סוטה ז׳, ו׳ · רמב״ם, נשיאת כפיים י״ד, א׳–ב׳');
export const displayAid = label('Display aid', 'עזר תצוגה');

export const BASE_ARCHAEOLOGY_KEILIM_META: Record<BaseArchaeologyKliId, ArchaeologyKliMeta> = {
  soreg_warning_stone: {
    id: 'soreg_warning_stone', sourceId: 'soreg_warning_stone',
    title: label('Soreg Warning Stone · Greek Inscription', 'אבן האזהרה של הסורג · כתובת יוונית'),
    shortTitle: label('Soreg Warning Stone', 'אבן האזהרה'),
    subtitle: label('Archaeological Context · the fence that non-Jews could not pass', 'הקשר ארכאולוגי · הגדר שנכרים לא עברו אותה'),
    measure: label('Seven lines of Greek · 1935 fragment 49 × 31 × 27 cm', 'שבע שורות ביוונית · שבר 1935 במידות 49 × 31 × 27 ס״מ'),
    summary: label(
      'A dressed limestone block carries a Greek warning in seven lines: no foreigner may pass the balustrade and enclosure around the Sanctuary, and whoever is caught bears the blame for the death that follows. One complete stone (found 1871, now in Istanbul) and one fractured block (found 1935 by J. H. Iliffe near Lions’ Gate, Rockefeller Museum, exact size 49 × 31 × 27 cm) survive, both in Greek with red-ochre traces in the chiseled lines. Josephus also mentions stones in Latin letters; none has been found.',
      'גוש אבן גיר מסותת נושא אזהרה ביוונית בשבע שורות: לא ייכנס נכרי פנימה מן הגדר והסורג שסביב המקדש, ומי שייתפס — דמו בראשו על המוות שיבוא אחריו. נשתמרו אבן שלמה אחת (נמצאה בשנת 1871, כיום באיסטנבול) ושבר אחד שנמצא בשנת 1935 ליד שער האריות במידות מדויקות של 49 × 31 × 27 ס״מ (מוזיאון רוקפלר). בשני הגושים נותרו שרידי צבע אוכרה אדמדם בחריצי האותיות. יוסף בן מתתיהו מזכיר גם אבנים בכתב רומי, ואף אחת מהן לא נמצאה.',
    ),
    citation: soregCitation,
  },
  shiloach_inscription: {
    id: 'shiloach_inscription', sourceId: 'shiloach_inscription',
    title: label('Shiloach Tunnel Inscription · Ktav Ivri', 'כתובת נקבת השילוח · כתב עברי קדום'),
    shortTitle: label('Shiloach Inscription', 'כתובת השילוח'),
    subtitle: label('Archaeological Context · the day the two tunnelling teams met', 'הקשר ארכאולוגי · היום שבו נפגשו שתי קבוצות החוצבים'),
    measure: label('Six lines · 1,200 amos of tunnel · 100 amos of rock overhead', 'שש שורות · אלף ומאתיים אמה של נקבה · מאה אמה של סלע מעל'),
    summary: label(
      'Six lines in Ktav Ivri, cut on the lower half of a smoothed panel on the tunnel wall, tell how the hewers dug toward each other, heard a man calling to his fellow through a fissure in the rock, and struck axe against axe. Then the water flowed from the spring to the pool, 1,200 amos. Found in 1880 and cut out in 1890, it is now in Istanbul. The letters follow a published transcription; letters it marks as lost or restored are left as broken stone. The frame, panel size and pickaxes are illustrative.',
      'שש שורות בכתב עברי קדום, חקוקות במחצית התחתונה של משטח מוחלק בדופן הנקבה, מספרות כיצד חצבו החוצבים זה לקראת זה, שמעו קול איש קורא אל רעהו דרך סדק בסלע, והכו גרזן על גרזן. אז הלכו המים מן המוצא אל הברכה, אלף ומאתיים אמה. הכתובת נמצאה בשנת 1880, נעקרה בשנת 1890 ונמצאת כיום באיסטנבול. האותיות לפי העתקה שפורסמה; אותיות שסומנו בה כאבודות או כמשוחזרות נשארו כאבן שבורה. המסגרת, מידות המשטח והמכושים להמחשה.',
    ),
    citation: shiloachCitation,
  },
  beqa_weight: {
    id: 'beqa_weight', sourceId: 'beqa_weight',
    title: label('Beqa Stone Weight · Half a Shekel', 'משקולת בקע · מחצית השקל'),
    shortTitle: label('Beqa Weight', 'משקולת בקע'),
    subtitle: label('Archaeological Context · a First Temple weight from wet-sifted fill', 'הקשר ארכאולוגי · משקולת מימי הבית הראשון מעפר שסונן'),
    measure: label('Shown greatly enlarged · half a shekel is about 5.7 g by arithmetic', 'מוצגת בהגדלה רבה · מחצית השקל כ־5.7 גרם בחשבון'),
    summary: label(
      'A small domed stone weight is incised בקע in mirror-image Ktav Ivri. Announced in 2018, it was found by a volunteer wet-sifting earth from the drainage channel excavated beneath Robinson’s Arch, so it has no layer of its own to date it. The Torah calls the half-shekel that each person gave a beqa. Its measured weight is not given here: 5.7 g is half of a shekel of 11.33 g, arithmetic only. The colour and exact form of the stone are illustrative.',
      'משקולת אבן קטנה בצורת כיפה חרוטה במילה בקע בכתב עברי קדום הפוך כבמראה. על מציאתה הודיעו בשנת 2018: מתנדב מצא אותה בסינון רטוב של עפר מתעלת הניקוז שנחפרה מתחת לקשת רובינסון, ולכן אין לה שכבה משלה לתיארוך. התורה קוראת בקע למחצית השקל שנתן כל איש. משקלה הנמדד אינו מובא כאן: 5.7 גרם הם מחצית שקל של 11.33 גרם, חשבון בלבד. גוון האבן וצורתה המדויקת להמחשה.',
    ),
    citation: beqaCitation,
  },
  tyropoeon_gold_bell: {
    id: 'tyropoeon_gold_bell', sourceId: 'tyropoeon_gold_bell',
    title: label('Gold Bell from the Drainage Channel', 'פעמון הזהב מתעלת הניקוז'),
    shortTitle: label('Gold Bell', 'פעמון הזהב'),
    subtitle: label('Archaeological Context · a Second Temple find near Robinson’s Arch', 'הקשר ארכאולוגי · ממצא מימי הבית השני ליד קשת רובינסון'),
    measure: label('Shown enlarged · size and alloy illustrative', 'מוצג בהגדלה · הגודל וההרכב להמחשה'),
    summary: label(
      'A small gold bell with a loop for sewing, announced in 2011, was found in the drainage channel beneath the main street at the foot of the Temple Mount. The excavators suggest it fell from the garment of a high Jerusalem official. They write that it cannot be known whether it belonged to a Kohen Gadol, though the possibility is not ruled out. It recalls the bells on the hem of the Me’il without being identified with them. The X-Ray view shows the clapper inside.',
      'פעמון זהב קטן ובו לולאה לתפירה, שעל מציאתו הודיעו בשנת 2011, נמצא בתעלת הניקוז שמתחת לרחוב הראשי למרגלות הר הבית. החופרים משערים שנשר מבגדו של אדם רם מעלה בירושלים. לדבריהם אין לדעת אם היה שייך לכהן גדול, אף שאין לשלול זאת. הוא מזכיר את הפעמונים שבשולי המעיל, אך אינו מזוהה עמם. במבט שקוף נראה העינבל שבתוכו.',
    ),
    citation: bellCitation,
  },
  magdala_stone_studio: {
    id: 'magdala_stone_studio', sourceId: 'magdala_stone',
    title: label('Magdala Stone Replica', 'העתק אבן מגדל'),
    shortTitle: label('Magdala Stone', 'אבן מגדל'),
    subtitle: label('Archaeological Context · Migdal, Galilee', 'הקשר ארכאולוגי · מגדל שבגליל'),
    measure: label('About 0.6 × 0.5 × 0.4 m', 'כ־0.6 × 0.5 × 0.4 מטרים'),
    summary: label(
      'Found in 2009, this carved limestone predates 70 CE. The reliefs are illustrative. Whether the artist saw the Temple remains uncertain, and the carving cannot settle the debate over the shape of the Menorah branches.',
      'אבן הגיר המגולפת נמצאה בשנת 2009 וזמנה קודם לשנת 70 לספירה. התבליטים להמחשה. אין ודאות שהאומן ראה את המקדש ואין בתבליט הכרעה במחלוקת על צורת קני המנורה.',
    ),
    citation: label('Shemos 25:31–40 · Menachos 28b', 'שמות כ״ה, ל״א–מ׳ · מנחות כ״ח ע״ב'),
  },
  trumpeting_stone_studio: {
    id: 'trumpeting_stone_studio', sourceId: 'trumpeting_place_stone',
    title: label('“To the Place of Trumpeting” Corner Stone', 'אבן ״לבית התקיעה״ מפינת ההר'),
    shortTitle: label('Place of Trumpeting', 'לבית התקיעה'),
    subtitle: label('Archaeological Context · a parapet stone from the southwest corner', 'הקשר ארכאולוגי · אבן מעקה מהפינה הדרומית־מערבית'),
    measure: label('Surviving text “L’Beis HaTekiah Le[—]” · 2.43 × 1.00 m original block', 'הטקסט ששרד ״לבית התקיעה לה[—]״ · גוש מקורי 2.43 × 1.00 מ׳'),
    summary: label(
      'Benjamin Mazar’s excavation found this drafted-margin stone in 1968 on the Herodian street below the southwest corner of the Temple Mount; it is thought to have fallen from the top of the corner. The surviving inscription breaks cleanly after the letters לה (“לבית התקיעה לה”). No conjectural letter is carved onto the stone itself. Two side-by-side comparison plaques show the main scholarly completions: להכריז (“to proclaim”, B. Mazar, 1970) and להבדיל (“to distinguish between holy and weekday”, A. Demsky, 1986, citing Sukkah 53b and Shabbos 35b).',
      'בחפירות בנימין מזר נמצאה בשנת 1968 אבן זו, מסותתת בשוליים ובזיז, על הרחוב ההרודיאני שלמרגלות הפינה הדרומית־מערבית של הר הבית; משערים שנפלה מראש הפינה. הכתובת ששרדה נשברת מיד אחרי האותיות לה (״לבית התקיעה לה״). אף אות משוערת אינה חקוקה על האבן עצמה. שני לוחות השוואה המוצבים לצדה מציגים את שתי ההשלמות המרכזיות במחקר: ״להכריז״ (בנימין מזר, 1970) ו״להבדיל״ בין קודש לחול (אהרן דמסקי, 1986, על פי סוכה נ״ג ע״ב ושבת ל״ה ע״ב).',
    ),
    citation: trumpetCitation,
  },
  upper_city_menorah_graffito: {
    id: 'upper_city_menorah_graffito', sourceId: 'menorah_graffito',
    title: label('Upper City Menorah Plaster Graffito', 'חריטת המנורה בטיח מן הרובע היהודי'),
    shortTitle: label('Menorah Graffito', 'חריטת המנורה'),
    subtitle: label('Archaeological Context · incised ancient wall sketch, NOT a halachic ruling', 'הקשר ארכאולוגי · שרטוט עתיק חרוט בטיח, אינו פסיקה הלכתית'),
    measure: label('True size 32 × 32 cm (shown ×2.5 in studio)', 'מידה מקורית 32 × 32 ס״מ (מוצגת בהגדלה פי 2.5 בסטודיו)'),
    summary: label(
      'Archaeological Context — Incised ancient wall sketch, NOT a halachic ruling. Excavated in 1969 by N. Avigad in the Herodian Quarter of the Jewish Quarter (Jerusalem), this 32 × 32 cm lime-plaster fragment bears a stylized 7-branched Menorah (~20 cm tall) with a flared triangular base, flanked by rough sketches of the Shulchan and Mizbeach HaZahav. Halachic authorities differ on the Menorah’s branch geometry and base (Rambam Hilchos Beis HaBechirah 3:1–10 diagonal straight branches and three-legged base vs. Rashi Shemos 25:32 curved branches vs. ancient relief/graffito depictions). Ancient sketches provide historical witness without deciding halachah.',
      'הקשר ארכאולוגי — שרטוט קיר עתיק חרוט בטיח, אינו פסיקה הלכתית. שבר טיח סיד זה (32 × 32 ס״מ), שנחשף בשנת 1969 בחפירות נחמן אביגד ברובע ההרודיאני בירושלים, נושא חריטת חרט של מנורת שבעת הקנים (כ־20 ס״מ גובהה) עם בסיס משולש מתרחב, ולצדה רישומים חופשיים של השולחן ומזבח הזהב. פוסקי ההלכה חלוקים בצורת קני המנורה ובסיסה (הרמב״ם בהלכות בית הבחירה ג׳, א׳–י׳: קנים ישרים באלכסון ובסיס תלת־רגלי, לעומת רש״י שמות כ״ה, ל״ב: קנים מעוגלים, לעומת תיאורים אמנותיים עתיקים). רישומים עתיקים מהווים עדות היסטורית בלבד ואינם מכריעים בהלכה.',
    ),
    citation: menorahGraffitoCitation,
  },
  ketef_hinnom_scrolls: {
    id: 'ketef_hinnom_scrolls', sourceId: 'ketef_hinnom_scrolls',
    title: label('Ketef Hinnom Silver Scrolls (Rolled & Sealed)', 'גלילי הכסף מכתף הינום (מגולגלים וסגורים)'),
    shortTitle: label('Ketef Hinnom Scrolls', 'גלילי כתף הינום'),
    subtitle: label('Archaeological Context · First Temple Birkas Kohanim witness (strictly closed)', 'הקשר ארכאולוגי · עדות קדומה לברכת כהנים מימי בית ראשון (סגורים בלבד)'),
    measure: label('True sizes 27 × 11 mm & 11 × 5 mm (shown ×12 in studio)', 'מידות מקוריות 27 × 11 מ״מ ו־11 × 5 מ״מ (בהגדלה פי 12 בסטודיו)'),
    summary: label(
      'Excavated in 1979 by G. Barkay at Ketef Hinnom (late First Temple period), these two tiny rolled pure-silver cylinders preserve the earliest known archaeological witness to Birkas Kohanim (“May Hashem bless you and guard you”, Bamidbar 6:24–26). Out of halachic reverence for the sacred Name, both scrolls are modeled strictly rolled, sealed, and closed, with zero unrolled text or exposed Divine Name anywhere in the studio.',
      'שני גלילי כסף טהור זעירים אלה, שנחשפו בשנת 1979 בחפירות גבריאל ברקאי בכתף הינום (סוף ימי הבית הראשון), משמרים את העדות הארכאולוגית הקדומה ביותר המוכרת לברכת כהנים (״יברכך ה׳ וישמרך״, במדבר ו׳, כ״ד–כ״ו). מתוך כבוד והקפדה הלכתית לשם הקודש, שני הגלילים מוצגים מגולגלים, אטומים וסגורים לחלוטין, ללא פרישת הכתב וללא הצגת השם המפורש בשום מקום בסטודיו.',
    ),
    citation: ketefHinnomCitation,
  },
};

export const ARCHAEOLOGY_KEILIM_META: Record<ArchaeologyKliId, ArchaeologyKliMeta> = {
  ...BASE_ARCHAEOLOGY_KEILIM_META,
  ...MORE_ARCHAEOLOGY_KEILIM_META,
};

type RegisterPart = (info: KliPartInfo, object: THREE.Object3D) => void;

export function buildArchaeologyArtifact(
  id: ArchaeologyKliId,
  materials: MaterialLibrary,
  registerPart: RegisterPart,
  _addEffect: (eff: AnimatedEffect) => void,
): {
  root: THREE.Group;
  radius: number;
  height: number;
  defaultCamera: readonly [number, number, number];
  defaultTarget: readonly [number, number, number];
  disposeExtras?: () => void;
} {
  const build = new ArchaeologyBuild(materials);
  build.root.name = `keilim-archaeology-${id}`;
  let layout: Layout;
  switch (id) {
    case 'soreg_warning_stone': layout = buildSoregStone(build); break;
    case 'shiloach_inscription': layout = buildShiloach(build); break;
    case 'beqa_weight': layout = buildBeqa(build); break;
    case 'tyropoeon_gold_bell': layout = buildGoldBell(build); break;
    case 'magdala_stone_studio': layout = buildMagdalaStone(build); break;
    case 'trumpeting_stone_studio': layout = buildTrumpetingStone(build); break;
    case 'upper_city_menorah_graffito': layout = buildMenorahGraffito(build); break;
    case 'ketef_hinnom_scrolls': layout = buildKetefHinnomScrolls(build); break;
    default: layout = buildMoreArchaeologyArtifact(id as MoreArchaeologyKliId, build); break;
  }
  build.register(registerPart);
  return {
    root: build.root,
    radius: layout.radius,
    height: layout.height,
    defaultCamera: layout.camera,
    defaultTarget: layout.target,
    disposeExtras: () => build.dispose(),
  };
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export interface Layout {
  readonly radius: number;
  readonly height: number;
  readonly camera: readonly [number, number, number];
  readonly target: readonly [number, number, number];
}

type Mat = THREE.Material;
export type RGB = readonly [number, number, number];

export const tau = 2 * Math.PI;
export const origin: Vec3 = [0, 0, 0];
export const range = (count: number) => Array.from({ length: count }, (_, index) => index);
export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (edge0: number, edge1: number, x: number) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

export function partInfo(
  id: string, name: BilingualText, measure: BilingualText, detail: BilingualText, citation: BilingualText,
  explodeOffset: readonly [number, number, number], xrayShell = false,
): KliPartInfo {
  return { id, name, measure, detail, citation, explodeOffset, xrayShell };
}

/** Repeatable lattice noise in [-1, 1], smooth in all three axes. */
function hash3(x: number, y: number, z: number, seed: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453;
  return 2 * (s - Math.floor(s)) - 1;
}
function noise3(x: number, y: number, z: number, seed: number): number {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [fx, fy, fz] = [x - ix, y - iy, z - iz];
  const [ux, uy, uz] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)];
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const corner = (dx: number, dy: number, dz: number) => hash3(ix + dx, iy + dy, iz + dz, seed);
  return lerp(
    lerp(lerp(corner(0, 0, 0), corner(1, 0, 0), ux), lerp(corner(0, 1, 0), corner(1, 1, 0), ux), uy),
    lerp(lerp(corner(0, 0, 1), corner(1, 0, 1), ux), lerp(corner(0, 1, 1), corner(1, 1, 1), ux), uy),
    uz,
  );
}
function fbm(x: number, y: number, z: number, seed: number): number {
  return 0.6 * noise3(x, y, z, seed) + 0.3 * noise3(x * 2.1, y * 2.1, z * 2.1, seed + 3) + 0.1 * noise3(x * 4.3, y * 4.3, z * 4.3, seed + 7);
}

/** A 256 × 256 table of random values, filled once, for fast 2D noise in texture bakes. */
let lattice: Float32Array | null = null;
function lattice2(): Float32Array {
  if (lattice) return lattice;
  lattice = new Float32Array(256 * 256);
  let seed = 1234567;
  for (let i = 0; i < lattice.length; i++) {
    seed = (seed * 16807) % 2147483647;
    lattice[i] = (2 * seed) / 2147483647 - 1;
  }
  return lattice;
}
/** Smooth value noise in [-1, 1] from the table; `seed` shifts to an unrelated region. */
export function noise2(x: number, y: number, seed: number): number {
  const t = lattice2();
  x += seed * 37.1;
  y += seed * 17.3;
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - ix, y - iy];
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const x0 = ix & 255;
  const x1 = (ix + 1) & 255;
  const y0 = (iy & 255) << 8;
  const y1 = ((iy + 1) & 255) << 8;
  const a = t[y0 + x0]! + (t[y0 + x1]! - t[y0 + x0]!) * ux;
  const b = t[y1 + x0]! + (t[y1 + x1]! - t[y1 + x0]!) * ux;
  return a + (b - a) * uy;
}
export function fbm2(x: number, y: number, seed: number): number {
  return 0.6 * noise2(x, y, seed) + 0.3 * noise2(x * 2.1, y * 2.1, seed + 3) + 0.1 * noise2(x * 4.3, y * 4.3, seed + 7);
}

/** A slow field sampled on a coarse grid over u, v in 0..1 and read back bilinearly: a texture bake calls it per texel. */
export function gridded(n: number, field: (u: number, v: number) => number): (u: number, v: number) => number {
  const grid = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) grid[j * (n + 1) + i] = field(i / n, j / n);
  return (u, v) => {
    const x = clamp01(u) * n;
    const y = clamp01(v) * n;
    const i = Math.min(n - 1, Math.floor(x));
    const j = Math.min(n - 1, Math.floor(y));
    const [fx, fy] = [x - i, y - j];
    const k = j * (n + 1) + i;
    const a = grid[k]! + (grid[k + 1]! - grid[k]!) * fx;
    const b = grid[k + n + 1]! + (grid[k + n + 2]! - grid[k + n + 1]!) * fx;
    return a + (b - a) * fy;
  };
}

/**
 * Move every vertex by a smooth function of its position, so duplicated seam vertices stay joined.
 * `keep` returns 0 where the surface must stay put (for example under an inscription) and 1 elsewhere.
 */
export function weather(
  geometry: THREE.BufferGeometry, amplitude: number, frequency: number, seed: number,
  keep: (x: number, y: number, z: number) => number = () => 1,
): THREE.BufferGeometry {
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const a = amplitude * keep(x, y, z);
    position.setXYZ(
      i,
      x + a * fbm(x * frequency, y * frequency, z * frequency, seed),
      y + a * fbm(x * frequency, y * frequency, z * frequency, seed + 11),
      z + a * fbm(x * frequency, y * frequency, z * frequency, seed + 23),
    );
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/** A dressed block with softened arrises, chipped only along its edges. */
export function ashlar(size: Vec3, bevel: number, chip: number, seed: number, segments = 4): THREE.BufferGeometry {
  const geometry = new RoundedBoxGeometry(size[0], size[1], size[2], segments, bevel);
  if (chip <= 0) return geometry;
  const [hx, hy, hz] = size.map((s) => s / 2) as [number, number, number];
  // Only the vertices near an arris move; flat faces stay flat for the inscription.
  return weather(geometry, chip, 9, seed, (x, y, z) => {
    const near = [hx - Math.abs(x), hy - Math.abs(y), hz - Math.abs(z)].filter((d) => d < bevel * 1.5).length;
    return near >= 2 ? 1 : 0;
  });
}

/** Merge static meshes that share a material inside one exploded part. */
function batched(group: THREE.Group): void {
  const batches = new Map<THREE.Material, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>();
  group.updateMatrixWorld(true);
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh || Array.isArray(object.material)) return;
    const batch = batches.get(object.material) ?? [];
    batch.push(object);
    batches.set(object.material, batch);
  });
  const inverse = group.matrixWorld.clone().invert();
  for (const [material, objects] of batches) {
    if (objects.length < 2) continue;
    const indexed = objects.every((object) => object.geometry.index !== null);
    const geometries = objects.map((object) => {
      const { geometry } = object;
      const copy = !indexed && geometry.index ? geometry.toNonIndexed() : geometry.clone();
      return copy.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld));
    });
    // mergeGeometries needs the same attribute set on every piece.
    const names = geometries.map((g) => Object.keys(g.attributes).sort().join(','));
    if (names.some((n) => n !== names[0])) {
      for (const geometry of geometries) geometry.dispose();
      continue;
    }
    const merged = mergeGeometries(geometries);
    for (const geometry of geometries) geometry.dispose();
    if (!merged) continue;
    for (const object of objects) {
      object.removeFromParent();
      object.geometry.dispose();
    }
    mesh(group, material, merged);
  }
}

export function instanced(
  group: THREE.Group, material: Mat, geometry: THREE.BufferGeometry, transforms: readonly THREE.Matrix4[],
): THREE.InstancedMesh {
  const batch = new THREE.InstancedMesh(geometry, material, transforms.length);
  transforms.forEach((transform, index) => batch.setMatrixAt(index, transform));
  batch.instanceMatrix.needsUpdate = true;
  batch.computeBoundingBox();
  batch.computeBoundingSphere();
  group.add(batch);
  return batch;
}

export function place(p: Vec3, rotation: Vec3 = origin, scale: Vec3 = [1, 1, 1]): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
    new THREE.Vector3(...scale),
  );
}

export class ArchaeologyBuild {
  readonly root = new THREE.Group();
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly ownedTextures: THREE.Texture[] = [];
  private readonly disposers: (() => void)[] = [];
  private readonly staging: { info: KliPartInfo; shape: THREE.Group }[] = [];

  readonly lib: MaterialLibrary;

  constructor(lib: MaterialLibrary) {
    this.lib = lib;
  }

  std(parameters: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ ...parameters, side: THREE.FrontSide });
    material.defines = { ...material.defines, TB_NO_POINT_LIGHTS: '' };
    this.ownedMaterials.push(material);
    return material;
  }

  stone(color: number, roughness = 0.88): THREE.MeshStandardMaterial {
    return this.std({ color, roughness, metalness: 0 });
  }

  metal(color: number, roughness: number, metalness = 0.95): THREE.MeshStandardMaterial {
    return this.std({ color, roughness, metalness });
  }

  ownTexture<T extends THREE.Texture>(texture: T): T {
    this.ownedTextures.push(texture);
    return texture;
  }

  onDispose(fn: () => void): void {
    this.disposers.push(fn);
  }

  /** A carved face: the stone colour lives in the map and the cut depth in the bump map. */
  carved(carving: Carving, look: Look, bumpScale = 2.4): THREE.MeshStandardMaterial {
    const { map, bump } = carving.textures(look);
    this.ownedTextures.push(map, bump);
    return this.std({
      map, bumpMap: bump, bumpScale, roughness: look.roughness ?? 0.86, metalness: look.metalness ?? 0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      ...(look.feather ? { transparent: true, depthWrite: false } : {}),
    });
  }

  part(info: KliPartInfo): THREE.Group {
    const shape = new THREE.Group();
    this.staging.push({ info, shape });
    return shape;
  }

  register(registerPart: RegisterPart): void {
    for (const { info, shape } of this.staging) {
      batched(shape);
      const group = at(this.root, origin, `kli-part-${info.id}`);
      group.add(shape);
      group.traverse((object) => {
        if (object instanceof THREE.Mesh) object.castShadow = false;
      });
      registerPart(info, group);
    }
  }

  dispose(): void {
    for (const fn of this.disposers) fn();
    this.disposers.length = 0;
    for (const material of this.ownedMaterials) material.dispose();
    for (const texture of this.ownedTextures) texture.dispose();
    this.ownedMaterials.length = 0;
    this.ownedTextures.length = 0;
  }
}

// ---------------------------------------------------------------------------
// Procedural inscriptions
// ---------------------------------------------------------------------------

/**
 * Letters as a mason cuts them: strokes on a field 4 wide and 6 high (y up), joined by spaces
 * between points and by `|` between strokes. Tails may run below 0 and heads above 6.
 */
export type GlyphTable = Readonly<Record<string, string>>;

/** Greek capitals, copied from the Soreg stone texture in templeEras.ts. */
export const GREEK: GlyphTable = {
  Α: '0 0 2 6 4 0|.7 2 3.3 2', Β: '0 0 0 6 2.6 6 3.4 5.2 3.4 3.8 2.6 3 0 3|2.6 3 3.8 2.2 3.8 .8 2.8 0 0 0', Γ: '0 0 0 6 3.6 6', Δ: '0 0 2 6 4 0 0 0', Ε: '3.6 0 0 0 0 6 3.6 6|0 3 3 3',
  Η: '0 0 0 6|4 0 4 6|0 3 4 3', Θ: '1.2 0 0 1.4 0 4.6 1.2 6 2.8 6 4 4.6 4 1.4 2.8 0 1.2 0|1.2 3 2.8 3', Ι: '2 0 2 6', Κ: '0 0 0 6|3.8 6 0 2.6|1.3 3.7 4 0', Λ: '0 0 2 6 4 0', Μ: '0 0 .4 6 2 2.4 3.6 6 4 0',
  Ν: '0 0 0 6 4 0 4 6', Ξ: '0 6 4 6|.6 3 3.4 3|0 0 4 0', Ο: '1.2 0 0 1.4 0 4.6 1.2 6 2.8 6 4 4.6 4 1.4 2.8 0 1.2 0', Π: '0 0 0 6 4 6 4 0', Ρ: '0 0 0 6 2.8 6 3.8 5.2 3.8 3.7 2.8 2.9 0 2.9', Σ: '3.8 6 .2 6 2.2 3 .2 0 3.8 0',
  Τ: '0 6 4 6|2 6 2 0', Υ: '0 6 2 3 4 6|2 3 2 0', Φ: '2 6.4 2 -.4|1.2 1.2 .2 2.2 .2 3.8 1.2 4.8 2.8 4.8 3.8 3.8 3.8 2.2 2.8 1.2 1.2 1.2', Ω: '0 0 1.2 0 0 2.4 0 4.6 1.2 6 2.8 6 4 4.6 4 2.4 2.8 0 4 0',
};

/** The seven lines of the complete warning stone, copied from templeEras.ts. */
const GREEK_WARNING_LINES: readonly string[] = ['ΜΗΘΕΝΑΑΛΛΟΓΕΝΗΕΙΣΠΟ', 'ΡΕΥΕΣΘΑΙΕΝΤΟΣΤΟΥΠΕ', 'ΡΙΤΟΙΕΡΟΝΤΡΥΦΑΚΤΟΥΚΑΙ', 'ΠΕΡΙΒΟΛΟΥΟΣΔΑΝΛΗ', 'ΦΘΗΕΑΥΤΩΙΑΙΤΙΟΣΕΣ', 'ΤΑΙΔΙΑΤΟΕΞΑΚΟΛΟΥ', 'ΘΕΙΝΘΑΝΑΤΟΝ'];

/** Ktav Ivri letters in the forms of the eighth- and seventh-century Judean inscriptions, facing left. */
export const KTAV_IVRI: GlyphTable = {
  א: '1.2 -0.4 2.9 6.2|4 5.4 0.3 3.9 4 2.4',
  ב: '3.4 6 0.8 5 3.4 3.8 3.4 6|3.4 3.8 3.2 0.6 1.4 -1',
  ג: '0.4 -0.6 2.6 6 3.6 3.2',
  ד: '3.4 6 0.4 4.2 3.2 2.6 3.4 6|3.2 2.6 3.5 0.4',
  ה: '3.4 -0.8 3.4 6|3.4 6 0.2 6|3.4 4.2 0.4 4.2|3.4 2.4 0.6 2.4',
  ו: '2.2 -1 2.2 3.8|2.2 3.8 0.6 6|2.2 3.8 3.3 4.4 3.6 6',
  ז: '0.4 5.4 3.6 6|3.4 6 0.6 0|0.4 0 3.6 0.6',
  ח: '0.6 -0.4 0.6 6|3.4 -0.4 3.4 6|0.6 4.6 3.4 4.6|0.6 2.6 3.4 2.6|0.6 0.8 3.4 0.8',
  י: '3.4 6.2 0.8 4.8 3.4 3.4 0.8 2.2|3.4 4.8 3.8 3.4',
  כ: '3 -0.8 3 3.6|3 3.6 0.4 6|3 3.6 1.9 6.2|3 3.6 3.8 6',
  ל: '1.2 6.4 1 1.4 1.8 0 3.4 0.6',
  מ: '0.2 4.2 1 6 1.8 4.4 2.6 6 3.4 4.6 3.2 -1',
  נ: '0.6 4.6 1.6 6 2.4 4.4 3.2 -1',
  ס: '2 -0.6 2 6|0.4 5 3.6 5.4|0.4 3.2 3.6 3.6|0.4 1.4 3.6 1.8',
  ע: '2 4.6 3 4.2 3.4 3.2 3 2.2 2 1.8 1 2.2 0.6 3.2 1 4.2 2 4.6',
  פ: '3.4 -0.8 3.4 4.6 2.2 6 0.8 5.2',
  צ: '3.4 -0.8 3.4 4.4 0.8 6|3.4 4.4 1.4 3',
  ק: '2 -1 2 6.2|2 6 0.6 5.2 0.6 3.8 2 3 3.4 3.8 3.4 5.2 2 6',
  ר: '3.2 6 0.6 5 3.2 3.6|3.2 6 3.2 -0.8',
  ש: '0 6 1 2.8 2 4.8 3 2.8 4 6',
  ת: '0.4 5.4 3.6 0.8|0.6 1.2 3.4 5.8',
};

/** Square Hebrew letters as on the Herodian stone, x-height 0 to 5, with the lamed rising higher. */
export const SQUARE_HEBREW: GlyphTable = {
  א: '0.4 5 3.6 0|3.4 5 2 2.4|1.8 2.4 0.4 0',
  ב: '0.4 5 3.2 5 3.2 0.6|0.2 0.6 3.8 0.6',
  ג: '0.8 5 2.8 5 2.8 0|2.8 1.8 0.6 0',
  ד: '0.2 5 3.6 5|2.8 5 2.8 0',
  ה: '0.2 5 3.6 5 3.6 0|0.9 3.4 0.9 0',
  ו: '1.2 5 2.4 5 2.4 0',
  ז: '0.6 5 3.4 5|2.2 5 2 0',
  ח: '0.4 0 0.4 5 3.6 5 3.6 0',
  ט: '0.6 5 0.6 0.8 1.4 0 2.8 0 3.6 0.8 3.6 4.6 2.8 5 2.2 4.2',
  י: '1.4 5 2.4 5 2.4 3.4',
  כ: '0.2 5 3.2 5 3.6 4.2 3.6 1 3.2 0.4 0.2 0.4',
  ל: '0.4 7 0.4 5.4|0.4 5.4 3.4 5 3.2 3 1.2 0',
  מ: '0.4 0.4 0.4 4.6 1.4 5 3.4 5 3.6 4 3.6 0|0.4 0.4 2.2 0.4',
  נ: '1 5 2.8 5 2.8 0.6 0.6 0.6',
  ס: '1.2 5 3 5 3.6 3.6 3.6 1.4 2.8 0 1.2 0 0.4 1.4 0.4 3.6 1.2 5',
  ע: '3.6 5 2.6 0.6 0.4 0.4|0.6 5 2.2 2',
  פ: '0.4 2.6 0.4 4.6 1.2 5 3.4 5 3.6 4.2 3.6 0.4 0.4 0.4',
  צ: '3.2 5 2.4 2.6|0.6 5 2.8 1.2 3.6 0.4 0.4 0.4',
  ק: '0.2 5 3.6 5 3.6 2.2|0.9 3.6 0.9 -1.6',
  ר: '0.4 5 3.4 5 3.4 0',
  ש: '0.4 5 0.4 0.6 1.2 0 3 0 3.6 0.8 3.6 5|2 5 2 2.2 1.2 1.6',
  ת: '0.2 5 3.4 5 3.4 0|1 5 1 0.2 0.4 0',
};

/** Paleo-Hebrew has no final forms. */
export const FINALS: Readonly<Record<string, string>> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

/**
 * The six lines of the Shiloach inscription after the transcription on Hebrew Wikisource
 * (“כתובת השילוח”, section “הכתובת בציטוט מדויק, כצורתו”), with `#` for every letter that page
 * marks as lost or restored, so only letters it prints as preserved are cut. Pass #4 compared every
 * line, word division and lacuna against that page's “exact shape” block (line 2 ends in a qof, line 3
 * opens with an alef, and each `#` run sits where the page prints `[----?]`, `[..?]`, `[מ .ו]`,
 * `[---?]` or `[-?]`), and the reading against its prose editions and the Hebrew Wikipedia
 * article (line 3 divided as “ובים / הנקבה”; line 6 ends `החצב`, the mem lost). No letter changed.
 * The edition itself (KAI 189, Ahituv, Echoes from the Past) was not readable from here, so confirm
 * the lacunae there before treating them as final.
 * Line 3 opens with a lost letter: the page prints only the alef of what is usually read קרא, with
 * the resh restored in brackets, so the resh stays a cell of broken stone (`#`) and is not cut.
 */
const SHILOACH_LINES: readonly string[] = [
  '##הנקבה.וזה.היה.דבר.הנקבה.בעוד##',
  'הגרזנ.אש.אל.רעו.ובעוד.שלש.אמת.להנ####ע.קל.אש.ק',
  '#א.אל.רעו.כי.הית.זדה.בצר.מימנ.ו###.ובימ ה',
  'נקבה.הכו.החצבמ.אש.לקרת.רעו.גרזנ.על #רזנ.וילכו.',
  'המימ.מנ.המוצא.אל.הברכה.במאתי###אלפ.אמה.ומ',
  'ת.אמה.היה.גבה.הצר.על.ראש.החצב',
];

export interface Look {
  /** Stone colour at a texel (u, v in 0..1) before shading, written into `out`. */
  readonly tone: (u: number, v: number, out: [number, number, number]) => void;
  /** Colour left in the bottom of the cuts (paint, grime), mixed by depth. */
  readonly groove: RGB;
  /** Colour of spalled, broken surface. */
  readonly loss?: RGB;
  readonly roughness?: number;
  readonly metalness?: number;
  /** Softly feather outer border alpha so decal matches surrounding stone with zero visible seam. */
  readonly feather?: boolean;
}

interface TextOptions {
  readonly glyphs: GlyphTable;
  readonly rtl: boolean;
  /** Draw each letter reversed, as on a seal or a mirror-script weight. */
  readonly mirror?: boolean;
  /** Margin in texels around the text block. */
  readonly margin: number;
  /** Height of one glyph unit over its width. */
  readonly aspect: number;
  /** Half-width of the chisel cut, in glyph units. */
  readonly pen: number;
  /** Space between letters, in glyph units. */
  readonly tracking?: number;
  readonly ascent?: number;
  readonly descent?: number;
  readonly leading?: number;
  readonly seed?: number;
}

/** A field of chisel cuts and spalls that becomes a colour map and a bump map. */
export class Carving {
  readonly cut: Float32Array;
  readonly loss: Float32Array;

  constructor(readonly w: number, readonly h: number) {
    this.cut = new Float32Array(w * h);
    this.loss = new Float32Array(w * h);
  }

  /** One V-shaped chisel cut from a to b, in texels (y up). */
  stroke(ax: number, ay: number, bx: number, by: number, radius: number): void {
    const { w, h, cut } = this;
    const [dx, dy] = [bx - ax, by - ay];
    const square = Math.max(1e-6, dx * dx + dy * dy);
    const pad = radius + 2;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - pad)); y <= Math.min(h - 1, Math.ceil(Math.max(ay, by) + pad)); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - pad)); x <= Math.min(w - 1, Math.ceil(Math.max(ax, bx) + pad)); x++) {
        const t = clamp01(((x - ax) * dx + (y - ay) * dy) / square);
        const d = Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
        const depth = clamp01(1 - d / radius);
        if (depth > cut[y * w + x]!) cut[y * w + x] = depth;
      }
    }
  }

  glyph(strokes: string, ox: number, oy: number, sx: number, sy: number, radius: number, mirror: boolean): void {
    for (const stroke of strokes.split('|')) {
      const p = stroke.trim().split(/\s+/).map(Number);
      const point = (k: number): [number, number] => [ox + (mirror ? 4 - p[k]! : p[k]!) * sx, oy + p[k + 1]! * sy];
      if (p.length === 2) {
        const [x, y] = point(0);
        this.stroke(x, y, x, y, radius);
      }
      for (let k = 0; k + 3 < p.length; k += 2) {
        const [[ax, ay], [bx, by]] = [point(k), point(k + 2)];
        this.stroke(ax, ay, bx, by, radius);
      }
    }
  }

  /** A word divider: a small drilled point. */
  dot(x: number, y: number, radius: number): void {
    this.stroke(x, y, x, y, radius * 1.25);
  }

  /** Broken, spalled stone where letters are lost, with a ragged edge. */
  spall(x0: number, y0: number, x1: number, y1: number, seed: number): void {
    const { w, h, loss } = this;
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const [rx, ry] = [Math.max(4, (x1 - x0) / 2), Math.max(4, (y1 - y0) / 2)];
    for (let y = Math.max(0, Math.floor(cy - ry * 1.4)); y <= Math.min(h - 1, Math.ceil(cy + ry * 1.4)); y++) {
      for (let x = Math.max(0, Math.floor(cx - rx * 1.4)); x <= Math.min(w - 1, Math.ceil(cx + rx * 1.4)); x++) {
        const r = Math.hypot((x - cx) / rx, (y - cy) / ry);
        const ragged = 1 + 0.28 * fbm2(x * 0.06, y * 0.06, seed);
        const v = 1 - smooth(0.82, 1.0, r / ragged);
        if (v > loss[y * w + x]!) loss[y * w + x] = v;
      }
    }
  }

  /** Cut lines of text, fitted into the field. `.` is a word divider and `#` a lost letter. */
  text(lines: readonly string[], o: TextOptions): void {
    const tracking = o.tracking ?? 1.3;
    const ascent = o.ascent ?? 6.6;
    const descent = o.descent ?? 1.4;
    const leading = o.leading ?? 1.6;
    const extent = (ch: string): readonly [number, number] => {
      const strokes = o.glyphs[ch];
      if (!strokes) return [0, 4];
      const xs = strokes.split('|').flatMap((stroke) => stroke.trim().split(/\s+/).map(Number).filter((_, k) => k % 2 === 0));
      const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
      return o.mirror ? [4 - hi, 4 - lo] : [lo, hi];
    };
    // Narrow letters such as yod and iota take less room, as a mason would space them.
    const advance = (raw: string) => {
      const ch = FINALS[raw] ?? raw;
      if (ch === '.') return 2.2;
      if (ch === ' ') return 2.6;
      if (ch === '#') return 3.6 + tracking;
      const [lo, hi] = extent(ch);
      return Math.max(1.4, hi - lo) + tracking;
    };
    const widths = lines.map((line) => [...line].reduce((sum, ch) => sum + advance(ch), 0) - tracking);
    const rowUnits = ascent + descent + leading;
    const sx = Math.min(
      (this.w - 2 * o.margin) / Math.max(...widths),
      (this.h - 2 * o.margin) / ((lines.length * rowUnits - leading) * o.aspect),
    );
    const sy = sx * o.aspect;
    const radius = o.pen * sx;
    const blockHeight = (lines.length * rowUnits - leading) * sy;
    const top = (this.h + blockHeight) / 2;
    lines.forEach((line, row) => {
      const baseline = top - (row * rowUnits + ascent) * sy;
      let cursor = o.rtl ? this.w - o.margin : o.margin;
      let lostFrom: number | null = null;
      const flushLoss = (to: number) => {
        if (lostFrom === null) return;
        const [a, b] = [Math.min(lostFrom, to), Math.max(lostFrom, to)];
        this.spall(a, baseline - descent * 0.6 * sy, b, baseline + ascent * 0.95 * sy, (o.seed ?? 1) + row * 3.7 + a * 0.01);
        lostFrom = null;
      };
      for (const raw of line) {
        const ch = FINALS[raw] ?? raw;
        const step = advance(ch) * sx;
        const left = o.rtl ? cursor - step : cursor;
        if (ch === '#') {
          lostFrom ??= o.rtl ? cursor : left;
        } else {
          flushLoss(o.rtl ? cursor : left);
          if (ch === '.') this.dot(left + step / 2 - (o.rtl ? -0.3 : 0.3) * sx, baseline + 2.2 * sy, radius);
          else if (ch !== ' ') {
            const strokes = o.glyphs[ch];
            if (!strokes) throw new Error(`Missing glyph ${ch}`);
            const [lo, hi] = extent(ch);
            const inset = (Math.max(1.4, hi - lo) - (hi - lo)) / 2 - lo;
            this.glyph(strokes, (o.rtl ? left + tracking * sx : left) + inset * sx, baseline, sx, sy, radius, o.mirror ?? false);
          }
        }
        cursor = o.rtl ? cursor - step : cursor + step;
      }
      flushLoss(cursor);
    });
  }

  /** Bake colour and height. Light falls from the upper left, as in a museum case. */
  textures(look: Look): { map: THREE.DataTexture; bump: THREE.DataTexture } {
    const { w, h, cut, loss } = this;
    const height = new Float32Array(w * h);
    const table = lattice2();
    // The broad undulation varies over about ten texels, so a grid every four texels holds it.
    const cells = Math.ceil(Math.max(w, h) / 4);
    const swell = gridded(cells, (u, v) => fbm2(u * cells * 0.36, v * cells * 0.36, 4));
    const side = cells * 4;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        // Broad undulation plus a per-texel speck for the crystalline grain of the stone.
        const grain = 0.05 * swell(x / side, y / side) + 0.018 * table[(x * 31 + y * 1031) & 65535]!;
        const l = loss[i]!;
        const pits = l > 0 ? l * (0.55 + 0.35 * fbm2(x * 0.2, y * 0.2, 6)) : 0;
        height[i] = -cut[i]! * 0.9 - pits + grain;
      }
    }
    const colour = new Uint8Array(w * h * 4);
    const bump = new Uint8Array(w * h * 4);
    const tone: [number, number, number] = [0, 0, 0];
    const len = Math.hypot(-0.55, 0.65, 0.52);
    const [lx, ly, lz] = [-0.55 / len, 0.65 / len, 0.52 / len];
    const [lr, lg, lb] = look.loss ?? [0.62, 0.58, 0.5];
    const [gr, gg, gb] = look.groove;
    for (let y = 0; y < h; y++) {
      const up = y < h - 1 ? w : 0;
      const down = y > 0 ? -w : 0;
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        look.tone(x / (w - 1), y / (h - 1), tone);
        const [r0, g0, b0] = tone;
        const c = cut[i]!;
        const l = loss[i]!;
        const nx = -(height[x < w - 1 ? i + 1 : i]! - height[x > 0 ? i - 1 : i]!) * 2.2;
        const ny = -(height[i + up]! - height[i + down]!) * 2.2;
        const nl = Math.sqrt(nx * nx + ny * ny + 1);
        const lambert = 0.55 + (0.45 * Math.max(0, (nx * lx + ny * ly + lz) / nl)) / lz;
        const inCut = smooth(0.05, 0.6, c);
        const shade = lambert * (1 - 0.35 * inCut - 0.15 * l);
        const keep = (1 - inCut * 0.85) * (1 - l * 0.6);
        const k = i * 4;
        colour[k] = Math.round(255 * clamp01((r0 * keep + gr * inCut * 0.85 * (1 - l * 0.6) + lr * l * 0.6) * shade));
        colour[k + 1] = Math.round(255 * clamp01((g0 * keep + gg * inCut * 0.85 * (1 - l * 0.6) + lg * l * 0.6) * shade));
        colour[k + 2] = Math.round(255 * clamp01((b0 * keep + gb * inCut * 0.85 * (1 - l * 0.6) + lb * l * 0.6) * shade));
        if (look.feather) {
          const u = x / (w - 1);
          const v = y / (h - 1);
          const edge = smooth(0, 0.04, Math.min(u, 1 - u)) * smooth(0, 0.14, Math.min(v, 1 - v));
          colour[k + 3] = Math.round(255 * clamp01(Math.max(edge, inCut, l)));
        } else {
          colour[k + 3] = 255;
        }
        const hb = Math.round(255 * clamp01(0.7 + height[i]! * 0.6));
        bump[k] = hb;
        bump[k + 1] = hb;
        bump[k + 2] = hb;
        bump[k + 3] = 255;
      }
    }
    const make = (data: Uint8Array, srgb: boolean) => {
      const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
      texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.magFilter = THREE.LinearFilter;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.generateMipmaps = true;
      texture.anisotropy = 8;
      texture.needsUpdate = true;
      return texture;
    };
    return { map: make(colour, true), bump: make(bump, false) };
  }
}

/** Warm Jerusalem limestone with soft clouding and the faint tooling of a claw chisel. */
export function limestoneTone(base: RGB, seed: number, claw = 0): Look['tone'] {
  const clouds = gridded(96, (u, v) => fbm2(u * 5, v * 5, seed));
  const wobble = gridded(128, (u, v) => noise2(u * 9, v * 9, seed));
  return (u, v, out) => {
    const cloud = 0.92 + 0.1 * clouds(u, v);
    const tool = claw ? 1 - claw * Math.max(0, Math.sin((u * 0.8 + v) * 260 + 3 * wobble(u, v))) ** 6 : 1;
    const k = cloud * tool;
    out[0] = base[0] * k;
    out[1] = base[1] * k;
    out[2] = base[2] * k;
  };
}

/** A plane facing +z whose UVs map the whole carving. */
export function face(width: number, height: number): THREE.PlaneGeometry {
  return new THREE.PlaneGeometry(width, height, 1, 1);
}

/** A domed lathe whose UVs project straight down, so a top inscription is not stretched. */
export function domeProfileGeometry(profile: readonly (readonly [number, number])[], segments: number, span: number): THREE.LatheGeometry {
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, 0.5 + position.getX(i) / span, 0.5 - position.getZ(i) / span);
  }
  uv.needsUpdate = true;
  return geometry;
}

// ---------------------------------------------------------------------------
// 1 · Soreg warning stone (Greek)
// ---------------------------------------------------------------------------

const SOREG = { w: 0.9, h: 0.6, d: 0.36, plinth: 0.14, draft: 0.045, boss: 0.012 } as const;

function buildSoregStone(b: ArchaeologyBuild): Layout {
  const stoneColour: RGB = [0.86, 0.79, 0.66];
  const limestone = b.stone(0xd9c6a2);
  const plinthStone = b.stone(0x4a4642, 0.7);

  const carving = new Carving(1024, 628);
  carving.text(GREEK_WARNING_LINES, { glyphs: GREEK, rtl: false, margin: 35, aspect: 1.3, pen: 0.36, tracking: 1.0, ascent: 6.2, descent: 0.4, leading: 1.5, seed: 2 });
  const inscribed = b.carved(carving, {
    tone: limestoneTone(stoneColour, 3, 0.05),
    // Traces of red paint survive in the letters.
    groove: [0.55, 0.14, 0.09],
  });

  const y0 = SOREG.plinth;
  const front = SOREG.d / 2;

  const stele = b.part(partInfo('warning_stele',
    label('Dressed Limestone Block', 'גוש אבן גיר מסותת'),
    label('Drafted margins · weathered arrises', 'שוליים מסותתים · פינות בלויות'),
    label('A block of local limestone with a smoothed face for the text. The drafted margin and the chipped edges are illustrative; the published measurements of the stone were not used here.',
      'גוש אבן גיר מקומית ובו משטח מוחלק לכתובת. השוליים המסותתים והפינות השבורות להמחשה; מידות האבן שפורסמו לא שימשו כאן.'),
    soregCitation, [0, 0.08, -0.32]));
  mesh(stele, limestone, ashlar([SOREG.w, SOREG.h, SOREG.d], 0.03, 0.012, 5), [0, y0 + SOREG.h / 2, 0]);
  mesh(stele, limestone, ashlar([SOREG.w - 2 * SOREG.draft, SOREG.h - 2 * SOREG.draft, SOREG.boss * 2], 0.006, 0, 0, 2), [0, y0 + SOREG.h / 2, front]);

  const text = b.part(partInfo('greek_inscription',
    label('Greek Warning in Seven Lines', 'אזהרה ביוונית בשבע שורות'),
    label('Red paint in the letters', 'צבע אדום באותיות'),
    label('No foreigner may enter within the balustrade and enclosure around the Sanctuary; whoever is caught bears the blame for the death that follows. The Mishnah says the Chel is holier than the Temple Mount, for non-Jews may not enter it. Josephus names stones in Latin letters too; none has been found.',
      'לא ייכנס נכרי פנימה מן הגדר והסורג שסביב המקדש; מי שייתפס — דמו בראשו על המוות שיבוא אחריו. המשנה אומרת שהחיל מקודש מהר הבית, שאין נכרים נכנסים לשם. יוסף בן מתתיהו מזכיר גם אבנים בכתב רומי; אף אחת מהן לא נמצאה.'),
    label('Keilim 1:8 · Middos 2:3 · Josephus, Wars 5.5.2', 'כלים א׳, ח׳ · מדות ב׳, ג׳ · מלחמות היהודים ה׳, ה׳, ב׳'), [0, 0.1, 0.3]));
  const fieldW = SOREG.w - 2 * SOREG.draft - 0.024;
  mesh(text, inscribed, face(fieldW, fieldW * (carving.h / carving.w)), [0, y0 + SOREG.h / 2, front + SOREG.boss + 0.0015]);

  const fragment = b.part(partInfo('iliffe_fragment',
    label('Fragment Found in 1935 (IAA 1936-989)', 'השבר שנמצא בשנת 1935'),
    label('Exact 49 × 31 × 27 cm · Rockefeller Museum', 'מידות מדויקות 49 × 31 × 27 ס״מ · מוזיאון רוקפלר'),
    label('A fractured right-side block of a second warning stone, excavated in 1935 by J. H. Iliffe near Lions’ Gate (IAA 1936-989, Rockefeller Museum). Modeled to exact documented dimensions (49 cm wide × 31 cm high × 27 cm thick) with weathered meleke limestone and five recessed chiseled warning lines retaining burnt-ochre pigment traces.',
      'גוש שבור מימין של אבן אזהרה שנייה, שנמצא בשנת 1935 סמוך לשער האריות (מוזיאון רוקפלר). בנוי במידותיו המתועדות המדויקות (49 ס״מ רוחב × 31 ס״מ גובה × 27 ס״מ עובי) מאבן גיר מלוטשת ובלויה עם חמישה חריצים אופקיים מסותתים הנושאים שרידי צבע אוכרה אדמדם.'),
    soregCitation, [0.34, 0.12, 0.28]));
  {
    const fragStone = b.stone(0xd6c8ae, 0.86);
    // Exact 0.49 m × 0.31 m × 0.27 m fractured limestone block with 7-vertex jagged contour.
    const outline = [
      [-0.245, -0.155],
      [-0.08, -0.145],
      [0.14, -0.155],
      [0.245, -0.12],
      [0.245, 0.155],
      [-0.175, 0.155],
      [-0.245, 0.045],
    ] as const;
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const body = new THREE.ExtrudeGeometry(shape, { depth: 0.27, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 8 });
    weather(body, 0.005, 14, 31, (_x, _y, z) => (z > 0.25 ? 0 : 1));
    const holder = at(fragment, [0.76, SOREG.plinth + 0.205, 0.18]);
    holder.rotation.set(-0.04, -0.32, 0);
    mesh(holder, fragStone, body, [0, 0, -0.27]);

    // Five clean horizontal recessed chiseled lines with faint burnt-ochre pigment wash (#7a3324).
    let fragFaceMat: THREE.Material = fragStone;
    if (typeof document !== 'undefined') {
      const cw = 512, ch = 320;
      const colorCanvas = document.createElement('canvas');
      colorCanvas.width = cw;
      colorCanvas.height = ch;
      const ctx = colorCanvas.getContext('2d')!;
      ctx.fillStyle = '#d6c8ae';
      ctx.fillRect(0, 0, cw, ch);

      const bumpCanvas = document.createElement('canvas');
      bumpCanvas.width = cw;
      bumpCanvas.height = ch;
      const bctx = bumpCanvas.getContext('2d')!;
      bctx.fillStyle = '#d8d8d8';
      bctx.fillRect(0, 0, cw, ch);

      // Subtle limestone mottling
      for (let i = 0; i < 420; i++) {
        const px = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * cw;
        const py = (Math.sin(i * 78.233) * 43758.5453 % 1 + 1) % 1 * ch;
        const r = 4 + (i % 14);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(182, 166, 138, 0.14)' : 'rgba(228, 218, 198, 0.16)';
        ctx.beginPath();
        ctx.arc(px, py, r, 0, tau);
        ctx.fill();
      }
      // Five crisp chiseled horizontal warning grooves with faint ochre residue
      const rowYs = [62, 114, 166, 218, 270];
      rowYs.forEach((ry, idx) => {
        const xStart = idx === 0 ? 110 : idx === 4 ? 140 : 48;
        const xEnd = 472;
        ctx.fillStyle = 'rgba(122, 51, 36, 0.48)';
        ctx.fillRect(xStart, ry - 7, xEnd - xStart, 14);
        ctx.fillStyle = 'rgba(92, 36, 24, 0.62)';
        ctx.fillRect(xStart + 2, ry - 3, xEnd - xStart - 4, 6);

        bctx.fillStyle = '#606060';
        bctx.fillRect(xStart, ry - 7, xEnd - xStart, 14);
        bctx.fillStyle = '#282828';
        bctx.fillRect(xStart + 2, ry - 3, xEnd - xStart - 4, 6);
      });
      const mapTex = b.ownTexture(new THREE.CanvasTexture(colorCanvas));
      mapTex.colorSpace = THREE.SRGBColorSpace;
      mapTex.anisotropy = 4;
      const bumpTex = b.ownTexture(new THREE.CanvasTexture(bumpCanvas));
      bumpTex.colorSpace = THREE.NoColorSpace;
      bumpTex.anisotropy = 4;
      fragFaceMat = b.std({
        map: mapTex,
        bumpMap: bumpTex,
        bumpScale: 0.012,
        roughness: 0.86,
        metalness: 0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
    }
    const facePiece = new THREE.ShapeGeometry(shape, 8);
    const position = facePiece.getAttribute('position');
    const uv = facePiece.getAttribute('uv');
    for (let i = 0; i < position.count; i++) {
      uv.setXY(i, (position.getX(i) + 0.245) / 0.49, (position.getY(i) + 0.155) / 0.31);
    }
    uv.needsUpdate = true;
    mesh(holder, fragFaceMat, facePiece, [0, 0, 0.0095]);
    // Low museum riser supporting the exact 49 × 31 × 27 cm block
    mesh(fragment, plinthStone, ashlar([0.52, 0.05, 0.31], 0.008, 0, 0, 2), [0.76, SOREG.plinth + 0.025, 0.18]);
  }

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'),
    label('Studio mount', 'מעמד הסטודיו'),
    label('A dark plinth for the studio. It is not part of the find.', 'כן כהה לסטודיו. אינו חלק מן הממצא.'),
    displayAid, [0, 0, 0]));
  mesh(plinth, plinthStone, ashlar([1.72, SOREG.plinth, 0.7], 0.012, 0, 0, 2), [0.24, SOREG.plinth / 2, 0.04]);

  return { radius: 1.05, height: 0.8, camera: [0.62, 0.95, 2.55], target: [0.2, 0.38, 0] };
}

// ---------------------------------------------------------------------------
// 2 · Shiloach tunnel inscription (Ktav Ivri)
// ---------------------------------------------------------------------------

function buildShiloach(b: ArchaeologyBuild): Layout {
  const rockColour: RGB = [0.8, 0.73, 0.6];
  const bedrock = b.std({ color: 0xa48d6b, roughness: 0.95, metalness: 0, flatShading: false });
  const tablet = b.stone(0xcfbd99, 0.86);
  const frameStone = b.std({ color: 0x3b3a38, roughness: 0.76, metalness: 0.08 });
  const iron = b.metal(0x34302c, 0.62, 0.7);
  const haft = b.std({ color: 0x6e4c2c, roughness: 0.8, metalness: 0 });

  const carving = new Carving(1664, 716);
  carving.text(SHILOACH_LINES, { glyphs: KTAV_IVRI, rtl: true, margin: 32, aspect: 1.25, pen: 0.32, tracking: 1.1, ascent: 6.6, descent: 1.2, leading: 1.2, seed: 5 });
  const inscribed = b.carved(carving, {
    tone: limestoneTone(rockColour, 12, 0.04),
    groove: [0.36, 0.3, 0.22],
    loss: [0.66, 0.6, 0.5],
  }, 2.8);

  const WALL = { y: 0.1, h: 1.12, w: 1.52, d: 0.24 } as const;
  const TABLET = { w: 0.92, h: 0.74, y: 0.25 } as const;
  const tabletFront = WALL.d / 2 + 0.016;

  const rock = b.part(partInfo('tunnel_bedrock',
    label('Bedrock of the Tunnel Wall', 'סלע דופן הנקבה'),
    label('Rock-cut limestone', 'אבן גיר חצובה בסלע'),
    label('The hewers cut through the bedrock beneath the City of David from both ends at once. This block of rough rock stands for the tunnel wall; its shape is illustrative.',
      'החוצבים חצבו בסלע שמתחת לעיר דוד משני הקצוות בבת אחת. גוש הסלע המחוספס מייצג את דופן הנקבה; צורתו להמחשה.'),
    shiloachCitation, [0, 0, -0.35], false));
  {
    const block = new THREE.BoxGeometry(WALL.w, WALL.h, WALL.d, 32, 24, 6);
    weather(block, 0.04, 3.0, 17, (_x, y, z) => (z > WALL.d / 2 - 0.01 && Math.abs(y) < TABLET.h / 2 + 0.06 ? 0.22 : 1));
    mesh(rock, bedrock, block, [0, WALL.y + WALL.h / 2, 0]);
  }

  const panel = b.part(partInfo('smoothed_panel',
    label('Smoothed Panel', 'המשטח המוחלק'),
    label('Upper half left blank', 'מחציתו העליונה ריקה'),
    label('The hewers smoothed a panel on the rock and cut the text only in its lower half; the upper half stayed blank. The size of the panel here is illustrative.',
      'החוצבים החליקו משטח בסלע וחקקו את הכתובת רק במחציתו התחתונה; המחצית העליונה נשארה ריקה. מידות המשטח כאן להמחשה.'),
    shiloachCitation, [0, 0.05, 0.14]));
  mesh(panel, tablet, ashlar([TABLET.w, TABLET.h, 0.04], 0.008, 0.004, 21, 2), [0, WALL.y + TABLET.y + TABLET.h / 2, WALL.d / 2 - 0.004]);

  const text = b.part(partInfo('ktav_ivri_text',
    label('Six Lines in Ktav Ivri', 'שש שורות בכתב עברי קדום'),
    label('Words divided by points', 'המילים מופרדות בנקודות'),
    label('“[…] the tunnel. And this was the matter of the tunnel: while [the hewers swung] the axe, each toward his fellow, and while three amos were left to cut, [a voice was hea]rd, a man calling to his fellow… And on the day of the tunnelling the hewers struck, each toward his fellow, axe upon axe. And the water flowed from the spring to the pool, 1,200 amos, and 100 amos was the height of the rock above the head of the hewers.” Square brackets mark words that scholars restore; on the stone those letters are lost, and here they are left as broken stone.',
      '״[…] הנקבה. וזה היה דבר הנקבה: בעוד [החוצבים מניפים] את הגרזן איש אל רעו, ובעוד שלוש אמות להנ[קב נשמ]ע קול איש קורא אל רעו… וביום הנקבה הכו החוצבים איש לקראת רעו, גרזן על גרזן. וילכו המים מן המוצא אל הברכה במאתי[ים ו]אלף אמה, ומאת אמה היה גובה הצור על ראש החוצבים.״ בסוגריים מרובעים מילים שהשלימו חוקרים; על האבן אותיותיהן אבדו, וכאן הן נשארו כאבן שבורה.'),
    shiloachCitation, [0, 0.03, 0.34]));
  const textW = TABLET.w - 0.06;
  const textH = textW * (carving.h / carving.w);
  mesh(text, inscribed, face(textW, textH), [0, WALL.y + TABLET.y + 0.03 + textH / 2, tabletFront + 0.0015]);

  const frame = b.part(partInfo('display_frame',
    label('Dressed Display Frame', 'מסגרת תצוגה מסותתת'),
    label('Museum mount', 'מעמד מוזיאוני'),
    label('A dressed stone frame and base for the studio. They are not part of the find.', 'מסגרת אבן מסותתת ובסיס לסטודיו. אינם חלק מן הממצא.'),
    displayAid, [0, 0, 0.14]));
  {
    const fw = WALL.w + 0.16;
    const fh = WALL.h + 0.1;
    const bar = 0.07;
    const fz = WALL.d / 2 + 0.03;
    mesh(frame, frameStone, ashlar([fw, bar, 0.09], 0.01, 0, 0, 2), [0, WALL.y + WALL.h + bar / 2, fz - 0.03]);
    for (const side of [-1, 1] as const) {
      mesh(frame, frameStone, ashlar([bar, fh, 0.09], 0.01, 0, 0, 2), [side * (fw / 2 - bar / 2), WALL.y + fh / 2 - 0.02, fz - 0.03]);
    }
    mesh(frame, frameStone, ashlar([fw + 0.12, 0.1, 0.6], 0.014, 0, 0, 2), [0, 0.05, 0.08]);
  }

  const picks = b.part(partInfo('meeting_picks',
    label('Two Pickaxes Meeting', 'שני מכושים נפגשים'),
    label('“Axe upon axe”', '״גרזן על גרזן״'),
    label('The inscription tells that the two teams struck toward each other, axe upon axe. These two iron picks only illustrate that moment; no tool was found with the inscription.',
      'הכתובת מספרת ששתי הקבוצות הכו זו לקראת זו, גרזן על גרזן. שני מכושי הברזל רק ממחישים את הרגע; שום כלי לא נמצא עם הכתובת.'),
    shiloachCitation, [0, 0.12, 0.3]));
  for (const side of [-1, 1] as const) {
    const pick = at(picks, [side * 0.21, 0.135, 0.26]);
    pick.rotation.set(0, 0, side * 0.08);
    rod(pick, haft, [side * 0.02, 0, 0], [side * 0.3, -0.02, 0.02], 0.012, 0.011, 10);
    const head = at(pick, [side * 0.02, 0, 0]);
    head.rotation.z = side * 0.05;
    rod(head, iron, [0, -0.05, 0], [0, 0.05, 0], 0.014, 0.012, 8);
    rod(head, iron, [0, 0, 0], [-side * 0.11, 0.01, 0], 0.012, 0.003, 8);
  }

  return { radius: 1.0, height: 1.25, camera: [0.45, 0.85, 2.3], target: [0, 0.55, 0] };
}

// ---------------------------------------------------------------------------
// 3 · Beqa weight
// ---------------------------------------------------------------------------

const BEQA_R = 0.15;

function buildBeqa(b: ArchaeologyBuild): Layout {
  const mount = b.stone(0x2f2c2a, 0.6);
  const brass = b.metal(0xc9a65a, 0.35, 0.9);
  const cedar = b.std({ color: 0x7a5636, roughness: 0.78, metalness: 0 });
  const wire = b.metal(0x8a8a86, 0.45, 0.85);
  const mud = b.std({ color: 0x5a4632, roughness: 0.55, metalness: 0 });

  const carving = new Carving(768, 768);
  // Mirror script: the letters are reversed and run left to right.
  carving.text(['בקע'], { glyphs: KTAV_IVRI, rtl: false, mirror: true, margin: 172, aspect: 1.15, pen: 0.5, tracking: 1.2, seed: 7 });
  const veinWarp = gridded(128, (u, v) => fbm2(u * 4, v * 4, 5));
  const mottle = gridded(128, (u, v) => fbm2(u * 6, v * 6, 2));
  const domeStone = b.carved(carving, {
    tone: (u, v, out) => {
      // Polished pinkish-brown limestone with darker veins
      const vein = Math.abs(Math.sin((u * 3 + v * 1.4 + 0.6 * veinWarp(u, v)) * 9));
      const k = 0.9 + 0.1 * mottle(u, v) - 0.08 * (1 - smooth(0, 0.12, vein));
      out[0] = 0.66 * k;
      out[1] = 0.5 * k;
      out[2] = 0.38 * k;
    },
    groove: [0.2, 0.14, 0.1],
    roughness: 0.42,
  }, 2.4);

  const weight = b.part(partInfo('beqa_dome',
    label('Domed Weight Inscribed בקע', 'משקולת כיפה חרוטה בקע'),
    label('Enlarged · about 5.7 g by arithmetic', 'בהגדלה · כ־5.7 גרם בחשבון'),
    label('The letters bet, kuf and ayin are cut in mirror image. The Torah calls the half-shekel a beqa. The weight of the find in grams is not given here; 5.7 g is half of an 11.33 g shekel, arithmetic only. Colour, polish and exact form are illustrative.',
      'האותיות בית, קוף ועין חרותות הפוך כבמראה. התורה קוראת למחצית השקל בקע. משקל הממצא בגרמים אינו מובא כאן; 5.7 גרם הם מחצית שקל של 11.33 גרם, חשבון בלבד. הגוון, הליטוש והצורה המדויקת להמחשה.'),
    beqaCitation, [0, 0.22, 0.05]));
  const profile: (readonly [number, number])[] = [
    [0, 0], [BEQA_R * 0.92, 0], [BEQA_R * 0.99, 0.006], [BEQA_R, 0.016], [BEQA_R * 0.97, 0.036], [BEQA_R * 0.88, 0.06],
    [BEQA_R * 0.72, 0.083], [BEQA_R * 0.52, 0.099], [BEQA_R * 0.3, 0.108], [0, 0.112],
  ];
  const dome = domeProfileGeometry(profile, 96, BEQA_R * 2.1);
  weather(dome, 0.0007, 22, 3);
  const MOUNT_TOP = 0.09;
  mesh(weight, domeStone, dome, [0, MOUNT_TOP, 0]);

  const ringPart = b.part(partInfo('shekel_ring',
    label('Comparison Ring · One Shekel', 'טבעת השוואה · שקל שלם'),
    label('About 1.26 times as wide', 'רחבה פי 1.26 בערך'),
    label('A full shekel of the same stone and shape would weigh twice as much and be about 1.26 times as wide, the cube root of two. This is arithmetic for comparison, not a measured find.',
      'שקל שלם מאותה אבן ובאותה צורה היה שוקל פי שניים ורוחבו היה גדול פי 1.26 בערך, השורש השלישי של שתיים. זהו חשבון להשוואה ולא ממצא שנמדד.'),
    label('Shemos 30:13', 'שמות ל׳, י״ג'), [0, 0.06, 0]));
  ring(ringPart, brass, [0, MOUNT_TOP + 0.003, 0], BEQA_R * Math.cbrt(2), 0.0035, 'y', 8, 128);
  for (const k of range(4)) {
    const angle = (k * tau) / 4 + tau / 8;
    const r = BEQA_R * Math.cbrt(2);
    rod(ringPart, brass, [Math.cos(angle) * r, MOUNT_TOP + 0.003, Math.sin(angle) * r], [Math.cos(angle) * (r + 0.02), MOUNT_TOP + 0.003, Math.sin(angle) * (r + 0.02)], 0.002, 0.002, 6);
  }

  const base = b.part(partInfo('museum_mount',
    label('Museum Mount', 'מעמד תצוגה'),
    label('Studio base', 'בסיס הסטודיו'),
    label('A dark round mount for the studio. It is not part of the find.', 'מעמד עגול כהה לסטודיו. אינו חלק מן הממצא.'),
    displayAid, [0, 0, 0]));
  mesh(base, mount, new THREE.CylinderGeometry(0.27, 0.29, MOUNT_TOP, 96), [0, MOUNT_TOP / 2, 0]);

  const sieve = b.part(partInfo('wet_sifting_screen',
    label('Wet-Sifting Screen', 'רשת הסינון הרטוב'),
    label('Fill from beneath Robinson’s Arch', 'עפר מתחת לקשת רובינסון'),
    label('The weight was found by a volunteer washing excavated fill through a screen, so it was not found in a dated layer. The screen and the wet earth illustrate how it was found.',
      'המשקולת נמצאה בידי מתנדב ששטף עפר מן החפירה דרך רשת, ולכן לא נמצאה בשכבה מתוארכת. הרשת והעפר הרטוב ממחישים את דרך הגילוי.'),
    beqaCitation, [0, 0.05, -0.3]));
  {
    const tray = at(sieve, [0, 0.16, -0.5]);
    tray.rotation.x = 0.5;
    const S = 0.6;
    const bar = 0.035;
    for (const side of [-1, 1] as const) {
      mesh(tray, cedar, new THREE.BoxGeometry(S, bar, bar), [0, 0, side * (S / 2 - bar / 2)]);
      mesh(tray, cedar, new THREE.BoxGeometry(bar, bar, S - 2 * bar), [side * (S / 2 - bar / 2), 0, 0]);
    }
    const strands: THREE.BufferGeometry[] = [];
    for (const k of range(23)) {
      const t = -S / 2 + bar + ((S - 2 * bar) * (k + 0.5)) / 23;
      strands.push(new THREE.BoxGeometry(S - 2 * bar, 0.002, 0.002).translate(0, -0.008, t));
      strands.push(new THREE.BoxGeometry(0.002, 0.002, S - 2 * bar).translate(t, -0.008, 0));
    }
    const grid = mergeGeometries(strands);
    for (const g of strands) g.dispose();
    if (grid) mesh(tray, wire, grid);
    const clods: THREE.Matrix4[] = [];
    let seed = 11;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (const _ of range(90)) {
      const s = 0.004 + 0.008 * random();
      clods.push(place([(random() - 0.5) * (S - 0.1), -0.004 + s * 0.3, (random() - 0.5) * (S - 0.1)], [random() * tau, random() * tau, 0], [s * 1.3, s * 0.7, s]));
    }
    instanced(tray, mud, new THREE.IcosahedronGeometry(1, 1), clods);
    rod(sieve, cedar, [-0.27, 0, -0.38], [-0.27, 0.16, -0.5], 0.012, 0.012, 8);
    rod(sieve, cedar, [0.27, 0, -0.38], [0.27, 0.16, -0.5], 0.012, 0.012, 8);
  }

  return { radius: 0.5, height: 0.32, camera: [0.22, 0.62, 0.95], target: [0, 0.1, -0.12] };
}

// ---------------------------------------------------------------------------
// 4 · Gold bell
// ---------------------------------------------------------------------------

function buildGoldBell(b: ArchaeologyBuild): Layout {
  const gold = b.metal(0xe3b34c, 0.24, 1);
  const goldDark = b.metal(0xb7862d, 0.34, 1);
  const brass = b.metal(0x6b6258, 0.4, 0.8);
  const base = b.stone(0x8f8270, 0.92);
  const pad = b.stone(0x2d2a28, 0.7);

  const HANG = 0.62;
  const BELL_H = 0.2;
  const mouthY = HANG - 0.05 - BELL_H;

  const shell = b.part(partInfo('bell_shell',
    label('Hollow Gold Bell', 'פעמון זהב חלול'),
    label('Enlarged · size and alloy not given here', 'בהגדלה · הגודל וההרכב אינם מובאים כאן'),
    label('A small hollow bell of gold. The excavators suggest it was sewn on the garment of a high official and fell into the drainage channel. Whether it belonged to a Kohen Gadol cannot be known, though it is not ruled out. Its proportions and wall thickness here are illustrative.',
      'פעמון זהב קטן וחלול. החופרים משערים שהיה תפור לבגדו של אדם רם מעלה ונפל לתעלת הניקוז. אין לדעת אם היה שייך לכהן גדול, אף שאין לשלול זאת. היחסים ועובי הדופן כאן להמחשה.'),
    label('Shemos 28:33–35 · Israel Antiquities Authority, 2011', 'שמות כ״ח, ל״ג–ל״ה · רשות העתיקות, 2011'), [0, 0, 0], true));
  {
    // Inside first, then out round the lip and up the outside, so every face looks outward.
    const profile: (readonly [number, number])[] = [
      [0, 0.186], [0.022, 0.184], [0.04, 0.176], [0.05, 0.158], [0.056, 0.12], [0.06, 0.08], [0.066, 0.045], [0.074, 0.018], [0.082, 0.004],
      [0.088, -0.002], [0.093, 0.002], [0.094, 0.008],
      [0.086, 0.022], [0.077, 0.048], [0.07, 0.082], [0.066, 0.12], [0.06, 0.16], [0.048, 0.184], [0.03, 0.196], [0, 0.2],
    ];
    const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 128);
    weather(geometry, 0.0006, 60, 9);
    mesh(shell, gold, geometry, [0, mouthY, 0]);
    // A rolled bead round the shoulder and a fine one at the lip
    ring(shell, goldDark, [0, mouthY + 0.154, 0], 0.061, 0.0035, 'y', 8, 96);
    ring(shell, goldDark, [0, mouthY + 0.006, 0], 0.091, 0.0028, 'y', 8, 128);
  }

  const loop = b.part(partInfo('suspension_loop',
    label('Rolled Suspension Loop', 'לולאת התלייה'),
    label('For sewing to a garment', 'לתפירה לבגד'),
    label('A loop at the top allowed the bell to be sewn to a garment. Its exact form here is illustrative.',
      'לולאה בראש הפעמון אפשרה לתפור אותו לבגד. צורתה המדויקת כאן להמחשה.'),
    label('Israel Antiquities Authority, 2011', 'רשות העתיקות, 2011'), [0, 0.1, 0]));
  ring(loop, gold, [0, mouthY + BELL_H + 0.026, 0], 0.024, 0.0065, 'z', 10, 40);

  const clapper = b.part(partInfo('clapper',
    label('Clapper Inside', 'העינבל שבפנים'),
    label('Seen in X-Ray or exploded view', 'נראה במבט שקוף או בפירוק'),
    label('A small clapper hangs inside and strikes the wall as the bell moves. Its form here is illustrative.',
      'עינבל קטן תלוי בפנים ומקיש על הדופן כשהפעמון זז. צורתו כאן להמחשה.'),
    label('Israel Antiquities Authority, 2011', 'רשות העתיקות, 2011'), [0, -0.26, 0]));
  ring(clapper, goldDark, [0, mouthY + 0.176, 0], 0.008, 0.002, 'z', 6, 16);
  rod(clapper, goldDark, [0, mouthY + 0.168, 0], [0, mouthY + 0.045, 0], 0.0035, 0.0035, 10);
  mesh(clapper, goldDark, new THREE.SphereGeometry(0.017, 24, 16), [0, mouthY + 0.036, 0]);

  const stand = b.part(partInfo('display_stand',
    label('Display Stand on a Channel Stone', 'מעמד תצוגה על אבן התעלה'),
    label('Studio mount', 'מעמד הסטודיו'),
    label('A thin stand and a block of limestone, like the stones of the drainage channel where the bell was found. They are not part of the find.',
      'מעמד דק וגוש אבן גיר, כמו אבני תעלת הניקוז שבה נמצא הפעמון. אינם חלק מן הממצא.'),
    displayAid, [0, -0.1, 0]));
  {
    const block = ashlar([0.5, 0.12, 0.34], 0.016, 0.006, 41, 3);
    mesh(stand, base, block, [0, 0.06, 0]);
    mesh(stand, pad, new THREE.CylinderGeometry(0.05, 0.055, 0.012, 48), [-0.16, 0.126, 0]);
    rod(stand, brass, [-0.16, 0.12, 0], [-0.16, HANG + 0.06, 0], 0.005, 0.005, 12);
    rod(stand, brass, [-0.16, HANG + 0.06, 0], [0, HANG + 0.06, 0], 0.004, 0.004, 12);
    rod(stand, brass, [0, HANG + 0.06, 0], [0, mouthY + BELL_H + 0.044, 0], 0.0025, 0.0025, 8);
  }

  return { radius: 0.42, height: 0.7, camera: [0.35, 0.66, 1.34], target: [-0.04, 0.36, 0] };
}

// ---------------------------------------------------------------------------
// 5 · “To the place of trumpeting” corner stone
// ---------------------------------------------------------------------------

function buildTrumpetingStone(b: ArchaeologyBuild): Layout {
  // Exact normalized sRGB match to surrounding dressed boss limestone (0xdcc9a4) so no dark patch appears.
  const stoneColour: RGB = [220 / 255, 201 / 255, 164 / 255];
  const limestone = b.stone(0xdcc9a4, 0.86);
  const niche = b.stone(0xc9b58e, 0.92);
  const paving = b.stone(0xbfae8f, 0.9);
  const joint = b.stone(0x6b5f50, 1);

  const carving = new Carving(1536, 240);
  // Exact surviving broken-edge text: stops cleanly after לה (no conjectural letters carved on the stone).
  carving.text(['לבית התקיעה לה'], { glyphs: SQUARE_HEBREW, rtl: true, margin: 20, aspect: 1.05, pen: 0.36, tracking: 1.0, ascent: 7.2, descent: 1.8, leading: 0, seed: 13 });
  const clouds = gridded(96, (u, v) => fbm2(u * 5, v * 5, 21));
  const wobble = gridded(128, (u, v) => noise2(u * 9, v * 9, 21));
  const matchedTone: Look['tone'] = (u, v, out) => {
    const edge = smooth(0, 0.08, Math.min(u, 1 - u)) * smooth(0, 0.2, Math.min(v, 1 - v));
    const cloud = 1 + edge * 0.016 * clouds(u, v);
    const tool = 1 - edge * 0.012 * Math.max(0, Math.sin((u * 0.8 + v) * 260 + 3 * wobble(u, v))) ** 6;
    const k = cloud * tool;
    out[0] = stoneColour[0] * k;
    out[1] = stoneColour[1] * k;
    out[2] = stoneColour[2] * k;
  };
  const inscribed = b.carved(carving, { tone: matchedTone, groove: [0.4, 0.33, 0.24], loss: [0.7, 0.64, 0.52], feather: true }, 2.6);

  const STREET = 0.1;
  const L = 1.9;
  const H = 0.95;
  const D = 0.9;
  const NICHE = { w: 0.86, h: 0.5, back: 0.55 } as const;
  const y0 = STREET;
  const zf = D / 2;

  const stone = b.part(partInfo('corner_ashlar',
    label('Herodian Parapet Stone', 'אבן מעקה הרודיאנית'),
    label('Drafted margins and boss', 'שוליים מסותתים וזיז'),
    label('A large stone dressed with flat margins round a raised boss, like the masonry of the Temple Mount walls. It is thought to have fallen from the top of the southwest corner onto the street below. Its size here is illustrative.',
      'אבן גדולה מסותתת בשוליים חלקים סביב זיז בולט, כבנייה של חומות הר הבית. משערים שנפלה מראש הפינה הדרומית־מערבית אל הרחוב שלמטה. מידותיה כאן להמחשה.'),
    trumpetCitation, [0, 0, -0.3]));
  {
    const pieces: [Vec3, Vec3][] = [
      [[0, y0 + H / 2, zf - (D - NICHE.back) / 2], [L, H, D - NICHE.back]],
      [[0, y0 + (H - NICHE.h) / 2, -zf + NICHE.back / 2], [L, H - NICHE.h, NICHE.back]],
      ...([-1, 1] as const).map((side): [Vec3, Vec3] => [
        [side * (L / 2 - (L - NICHE.w) / 4), y0 + H - NICHE.h / 2, -zf + NICHE.back / 2],
        [(L - NICHE.w) / 2, NICHE.h, NICHE.back],
      ]),
    ];
    pieces.forEach(([p, size], k) => mesh(stone, limestone, ashlar(size, 0.025, 0.01, 50 + k, 3), p));
    // Raised boss inside the drafted margin on the face
    mesh(stone, limestone, ashlar([L - 0.16, H - 0.16, 0.03], 0.008, 0.004, 57, 2), [0, y0 + H / 2, zf]);
  }

  const recess = b.part(partInfo('trumpeter_recess',
    label('Recess Cut into the Stone', 'השקע החצוב באבן'),
    label('Depth illustrative', 'העומק להמחשה'),
    label('A recess is cut into the stone. Scholars suggest it was a place to stand on the top of the wall. Its size and depth here are illustrative.',
      'באבן חצוב שקע. חוקרים מציעים שהיה מקום עמידה בראש החומה. מידותיו ועומקו כאן להמחשה.'),
    trumpetCitation, [0, 0.35, -0.2]));
  {
    const floorY = y0 + H - NICHE.h;
    mesh(recess, niche, new THREE.BoxGeometry(NICHE.w, 0.012, NICHE.back).translate(0, 0.006, 0), [0, floorY, -zf + NICHE.back / 2]);
    mesh(recess, niche, new THREE.BoxGeometry(NICHE.w, NICHE.h, 0.012).translate(0, 0, -0.006), [0, floorY + NICHE.h / 2, zf - (D - NICHE.back)]);
  }

  const text = b.part(partInfo('hebrew_inscription',
    label('Hebrew Inscription · \u2067לבית התקיעה לה[—]\u2069', 'הכתובת ״לבית התקיעה לה[—]״'),
    label('Breaks cleanly after לה', 'נשברת בדיוק אחרי האותיות לה'),
    label('“To the place of trumpeting to …”. The surviving inscription breaks cleanly right after the two letters לה. Zero conjectural letters are carved onto the stone itself; compare the two scholarly proposals on the side-by-side plaques below.',
      '״לבית התקיעה לה[—]״. הכתובת ששרדה נשברת מיד אחרי שתי האותיות לה. אף אות משוערת אינה חקוקה על האבן עצמה; ניתן להשוות בין שתי ההשלמות המחקריות על הלוחות שלפניה.'),
    trumpetCitation, [0, 0.06, 0.4]));
  {
    const tw = L - 0.26;
    const th = tw * (carving.h / carving.w);
    mesh(text, inscribed, face(tw, th), [0, y0 + H - 0.1 - th / 2, zf + 0.015 + 0.0015]);
  }

  // Side-by-side scholarly comparison plaques (Mazar: להכריז vs Demsky: להבדיל)
  const comparison = b.part(partInfo('scholarly_comparison',
    label('Scholarly Comparison · \u2067לה[כריז]\u2069 vs. \u2067לה[בדיל]\u2069', 'השוואת קריאות · ״לה[כריז]״ מול ״לה[בדיל]״'),
    label('Two comparative museum plaques', 'שני לוחות השוואה מוזיאוניים'),
    label('Left plaque — B. Mazar (1970): לבית התקיעה לה[כריז], “to the place of trumpeting to [proclaim]”. Right plaque — A. Demsky (1986, citing Sukkah 53b & Shabbos 35b): לבית התקיעה לה[בדיל], “to the place of trumpeting to [distinguish between holy and weekday]”.',
      'לוח ראשון — בנימין מזר (1970): ״לבית התקיעה לה[כריז]״. לוח שני — אהרן דמסקי (1986, על פי סוכה נ״ג ע״ב ושבת ל״ה ע״ב): ״לבית התקיעה לה[בדיל]״ בין קודש לחול.'),
    trumpetCitation, [0, 0.08, 0.56]));
  {
    const slate = b.std({ color: 0x3a3835, roughness: 0.78, metalness: 0.06 });
    const brass = b.metal(0xc2a15b, 0.36, 0.85);
    const makePlaqueMat = (heading: string, reading: string, gloss: string): THREE.Material => {
      if (typeof document === 'undefined') return slate;
      const canvas = document.createElement('canvas');
      canvas.width = 768;
      canvas.height = 240;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#3a3835';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#c2a15b';
      ctx.lineWidth = 5;
      ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
      ctx.fillStyle = '#d9be82';
      ctx.font = 'bold 28px serif';
      ctx.textAlign = 'center';
      ctx.fillText(heading, 384, 58);
      ctx.direction = 'rtl';
      ctx.fillStyle = '#f5eedc';
      ctx.font = 'bold 58px serif';
      ctx.fillText(reading, 384, 140);
      ctx.direction = 'ltr';
      ctx.fillStyle = '#d3cbb8';
      ctx.font = '24px sans-serif';
      ctx.fillText(gloss, 384, 198);
      const tex = b.ownTexture(new THREE.CanvasTexture(canvas));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return b.std({ map: tex, roughness: 0.72, metalness: 0.05 });
    };
    const plaques: readonly [number, string, string, string][] = [
      [-0.36, 'Mazar (1970) · \u2067מזר\u2069', 'לבית התקיעה לה[כריז]', 'to proclaim · \u2067להכריז\u2069'],
      [0.36, 'Demsky (1986) · \u2067דמסקי\u2069', 'לבית התקיעה לה[בדיל]', 'to distinguish · \u2067להבדיל\u2069 (Sukkah 53b)'],
    ];
    for (const [px, heading, reading, gloss] of plaques) {
      const mount = at(comparison, [px, STREET + 0.085, zf + 0.34]);
      mount.rotation.x = -0.58;
      mesh(mount, slate, ashlar([0.52, 0.16, 0.025], 0.005, 0, 0, 2));
      mesh(mount, makePlaqueMat(heading, reading, gloss), face(0.5, 0.145), [0, 0, 0.0135]);
      rod(comparison, brass, [px - 0.16, STREET, zf + 0.36], [px - 0.16, STREET + 0.07, zf + 0.34], 0.006, 0.006, 8);
      rod(comparison, brass, [px + 0.16, STREET, zf + 0.36], [px + 0.16, STREET + 0.07, zf + 0.34], 0.006, 0.006, 8);
    }
  }

  const street = b.part(partInfo('herodian_street',
    label('Herodian Street Paving', 'ריצוף הרחוב ההרודיאני'),
    label('Where the stone was found', 'מקום מציאת האבן'),
    label('Paving slabs like those of the street along the foot of the Western Wall, where the stone was found. The slabs are illustrative.',
      'אבני ריצוף כמו אלה של הרחוב שלמרגלות הכותל המערבי, שעליו נמצאה האבן. האבנים להמחשה.'),
    trumpetCitation, [0, -0.15, 0]));
  {
    const rows = [[-1.2, -0.4, 0.4, 1.2], [-0.8, 0, 0.8]] as const;
    rows.forEach((row, r) => {
      for (const [k, x] of row.entries()) {
        const z = r === 0 ? -0.42 : 0.42;
        mesh(street, paving, ashlar([0.78, STREET - 0.01, 0.8], 0.02, 0.006, 70 + r * 5 + k, 2), [x, (STREET - 0.01) / 2 + 0.01, z]);
      }
    });
    mesh(street, joint, new THREE.BoxGeometry(3.2, 0.01, 1.7), [0, 0.005, 0]);
  }

  return { radius: 1.6, height: 1.1, camera: [1.2, 1.9, 3.7], target: [0, 0.5, 0] };
}

// Relief depths and the profiles of individual carvings are illustrative.
// Keep each decorated surface together when the visitor separates the parts.
function buildMagdalaStone(b: ArchaeologyBuild): Layout {
  const stone = b.stone(0xc3ad8d);
  const raised = b.stone(0xe5d1ac);
  const field = b.stone(0x9c8569);
  const find = label('Migdal · 2009', 'מגדל · 2009');
  const body = b.part(partInfo('block', label('Limestone block', 'גוש אבן גיר'),
    ARCHAEOLOGY_KEILIM_META.magdala_stone_studio.measure,
    label('The excavators date the carved stone to before 70 CE.', 'החופרים מתארכים את האבן המגולפת לתקופה שלפני שנת 70 לספירה.'),
    find, [0, 0.075, 0], true));
  mesh(body, stone, ashlar([0.574, 0.33, 0.476], 0.014, 0.002, 17, 8), [0, 0.22, 0]);

  const feet = b.part(partInfo('feet', label('Corner feet', 'רגליים פינתיות'),
    label('Four feet', 'ארבע רגליים'),
    label('Short feet lift the block above the floor. Their profiles are illustrative.', 'רגליים קצרות מגביהות את האבן מעל הרצפה. צורתן להמחשה.'),
    find, [0, 0, 0]));
  for (const x of [-0.216, 0.216]) for (const z of [-0.17, 0.17]) {
    mesh(feet, stone, ashlar([0.112, 0.065, 0.105], 0.009, 0.002, 8), [x, 0.0325, z]);
  }

  // Work in the local XY plane of each face, with positive Z towards the viewer.
  const bar = (g: THREE.Group, x: number, y: number, w: number, h: number) =>
    mesh(g, raised, new RoundedBoxGeometry(w, h, 0.014, 2, 0.002), [x, y, 0.006]);
  const arch = (g: THREE.Group, x: number, y: number, r: number, wire: number) =>
    mesh(g, raised, new THREE.TorusGeometry(r, wire, 10, 36, Math.PI), [x, y, 0.006]);
  const column = (g: THREE.Group, x: number, spring: number) => {
    bar(g, x, (spring + 0.105) / 2, 0.017, spring - 0.105);
    for (const y of [0.106, spring]) bar(g, x, y, 0.029, 0.014);
  };
  const front = b.part(partInfo('menorah_relief', label('Menorah and amphorae', 'מנורה וכדים'),
    label('Seven branches · two jars', 'שבעה קנים · שני כדים'),
    label('Two handled jars flank the Menorah. Mordechai Aviam interprets the motif below it as the Golden Altar.',
      'שני כדים בעלי ידיות ניצבים משני צדי המנורה. מרדכי אביעם מפרש את העיטור שתחתיה כמזבח הזהב.'),
    ARCHAEOLOGY_KEILIM_META.magdala_stone_studio.citation, [0, 0.075, 0.16]));
  const panel = at(front, [0, 0, 0.238]);
  mesh(panel, field, ashlar([0.532, 0.283, 0.008], 0.003, 0.0004, 5), [0, 0.22, 0]);
  bar(panel, 0, 0.094, 0.515, 0.014);
  arch(panel, 0, 0.219, 0.126, 0.009);
  bar(panel, 0, 0.207, 0.011, 0.132);
  bar(panel, 0, 0.129, 0.064, 0.024);
  bar(panel, 0, 0.144, 0.079, 0.009);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.03;
    rod(panel, raised, [x, 0.268, 0.007], [x, 0.281, 0.007], 0.005, 0.011);
    if (i) tube(panel, raised, [[0, 0.242 - Math.abs(i) * 0.024, 0.007],
      [x * 0.7, 0.25 - Math.abs(i) * 0.016, 0.007], [x, 0.242, 0.007], [x, 0.27, 0.007]], 0.005);
  }
  for (const sign of [-1, 1]) {
    column(panel, sign * 0.126, 0.219);
    const x = sign * 0.199;
    const profile = [[0, 0.103], [0.021, 0.103], [0.011, 0.117], [0.033, 0.179],
      [0.034, 0.207], [0.016, 0.23], [0.013, 0.269], [0.022, 0.277], [0, 0.277]];
    mesh(panel, raised, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 24),
      [x, 0, 0.005]).scale.z = 0.35;
    for (const d of [-1, 1]) tube(panel, raised, [[x + d * 0.012, 0.26, 0.006],
      [x + d * 0.04, 0.254, 0.006], [x + d * 0.043, 0.229, 0.006], [x + d * 0.029, 0.205, 0.006]], 0.004);
  }

  const top = b.part(partInfo('rosette', label('Rosette', 'שושנה'),
    label('Six petals', 'שישה עלי כותרת'),
    label('A ring encloses the flower on the upper surface.', 'טבעת מקיפה את הפרח שעל פני האבן העליונים.'),
    find, [0, 0.22, 0]));
  rod(top, field, [0, 0.382, 0], [0, 0.388, 0], 0.197, 0.197, 80);
  for (const r of [0.175, 0.192]) ring(top, raised, [0, 0.39, 0], r, 0.005);
  for (const i of range(6)) {
    const petal = at(top, [0, 0.388, 0]);
    petal.rotation.y = i * tau / 6;
    mesh(petal, raised, new THREE.SphereGeometry(1, 32, 16), [0, 0, 0.089]).scale.set(0.034, 0.012, 0.077);
  }
  rod(top, raised, [0, 0.388, 0], [0, 0.4, 0], 0.022, 0.017, 24);

  for (const sign of [-1, 1]) {
    const side = b.part(partInfo(sign > 0 ? 'right_arcade' : 'left_arcade',
      sign > 0 ? label('Right arcade', 'קשתות מימין') : label('Left arcade', 'קשתות משמאל'),
      label('Carved colonnade', 'שדרת עמודים מגולפת'),
      label('A row of arches rests on short pillars along the side.', 'שורת קשתות נשענת על עמודים קצרים לאורך הדופן.'),
      find, [sign * 0.14, 0.075, 0]));
    const wall = at(side, [sign * 0.287, 0, 0]);
    wall.rotation.y = sign * Math.PI / 2;
    mesh(wall, field, ashlar([0.438, 0.283, 0.008], 0.003, 0.0004, 6), [0, 0.22, 0]);
    for (const y of [0.094, 0.343]) bar(wall, 0, y, 0.426, 0.014);
    for (let i = -2; i <= 2; i++) {
      column(wall, i * 0.098, 0.272);
      if (i < 2) arch(wall, (i + 0.5) * 0.098, 0.272, 0.049, 0.008);
    }
  }
  return { radius: 0.41, height: 0.4, camera: [0.63, 0.75, 1.18], target: [0, 0.21, 0] };
}

// ---------------------------------------------------------------------------
// 7 · Upper City Menorah Plaster Graffito (32 × 32 cm, Avigad 1969)
// ---------------------------------------------------------------------------

function buildMenorahGraffito(b: ArchaeologyBuild): Layout {
  const plaster = b.std({ color: 0xe9e2d3, roughness: 0.88, metalness: 0 });
  const mortar = b.std({ color: 0xb89578, roughness: 0.94, metalness: 0 });
  const steel = b.metal(0x2a2a2d, 0.48, 0.78);
  const slate = b.std({ color: 0x353538, roughness: 0.76, metalness: 0.06 });
  const easelBaseY = 0.08;
  const panelCenterY = 0.56;

  // Scaled ×2.5 in studio (0.80 × 0.80 × 0.11 m represents true 32 × 32 × 4.5 cm fragment)
  const panel = b.part(partInfo('plaster_panel',
    label('Lime-Plaster Wall Fragment', 'שבר טיח סיד מן הקיר'),
    label('True size 32 × 32 × 4.5 cm (studio ×2.5)', 'מידה מקורית 32 × 32 × 4.5 ס״מ (בהגדלה פי 2.5)'),
    label('White lime-plaster fragment backed by terracotta mortar bedding, recovered by N. Avigad in 1969 in the Herodian Quarter of the Jewish Quarter (Jerusalem). Shown on a museum steel easel.',
      'שבר טיח סיד לבן על גבי תשתית מלט טרקוטה, שנחשף בשנת 1969 בחפירות נחמן אביגד ברובע ההרודיאני בירושלים. מוצג על כן פלדה מוזיאוני.'),
    menorahGraffitoCitation, [0, 0, -0.2]));
  {
    const outline: readonly [number, number][] = [
      [-0.39, -0.37],
      [-0.12, -0.40],
      [0.29, -0.38],
      [0.40, -0.18],
      [0.37, 0.31],
      [0.14, 0.40],
      [-0.28, 0.38],
      [-0.40, 0.14],
    ];
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const slab = new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
    const backing = new THREE.ExtrudeGeometry(shape, { depth: 0.065, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 });
    const holder = at(panel, [0, panelCenterY, 0]);
    holder.rotation.x = -0.12;
    mesh(holder, mortar, backing, [0, 0, -0.08]);
    mesh(holder, plaster, slab, [0, 0, -0.015]);
    // Minimal dark steel museum easel
    mesh(panel, steel, ashlar([0.74, 0.04, 0.46], 0.006, 0, 0, 2), [0, 0.02, -0.04]);
    for (const sx of [-0.28, 0.28]) {
      rod(panel, steel, [sx, 0.04, -0.12], [sx, 0.96, -0.16], 0.016, 0.014, 10);
      rod(panel, steel, [sx, 0.04, 0.14], [sx, 0.17, 0.05], 0.014, 0.014, 10);
      rod(panel, steel, [sx, 0.16, 0.05], [sx, 0.16, -0.11], 0.012, 0.012, 8);
    }
    rod(panel, steel, [-0.36, 0.155, 0.055], [0.36, 0.155, 0.055], 0.014, 0.014, 10);
  }

  // Incised 7-branched Menorah, Shulchan & Mizbeach sketch (NOT a halachic ruling)
  const incised = b.part(partInfo('incised_menorah',
    label('Incised 7-Branched Menorah Sketch', 'חריטת מנורת שבעת הקנים'),
    label('Archaeological sketch · NOT halachah', 'שרטוט ארכאולוגי · אינו פסיקה הלכתית'),
    label('Stylus-incised plaster drawing (~20 cm tall on the original fragment) showing a 7-branched Menorah with flared triangular base, flanked by rough sketches of the Mizbeach HaZahav and Shulchan. NOTE: Archaeological witness only — NOT a halachic ruling (Rambam Beis HaBechirah 3:1–10 vs. Rashi Shemos 25:32).',
      'שרטוט חרוט בחרט (כ־20 ס״מ גובהו במקור) המציג מנורת שבעת קנים עם בסיס משולש מתרחב, ולצדה רישומים חופשיים של מזבח הזהב והשולחן. הערה: עדות ארכאולוגית בלבד — אינה פסיקה הלכתית (הרמב״ם בית הבחירה ג׳, א׳–י׳ לעומת רש״י שמות כ״ה, ל״ב).'),
    menorahGraffitoCitation, [0, 0.05, 0.28]));
  {
    let artMat: THREE.Material = plaster;
    if (typeof document !== 'undefined') {
      const sz = 1024;
      const colorCanvas = document.createElement('canvas');
      colorCanvas.width = sz;
      colorCanvas.height = sz;
      const ctx = colorCanvas.getContext('2d')!;
      ctx.fillStyle = '#e9e2d3';
      ctx.fillRect(0, 0, sz, sz);

      const bumpCanvas = document.createElement('canvas');
      bumpCanvas.width = sz;
      bumpCanvas.height = sz;
      const bctx = bumpCanvas.getContext('2d')!;
      bctx.fillStyle = '#dedede';
      bctx.fillRect(0, 0, sz, sz);

      // Subtle lime-plaster trowel texture
      for (let i = 0; i < 650; i++) {
        const px = (Math.sin(i * 19.31) * 43758.5453 % 1 + 1) % 1 * sz;
        const py = (Math.sin(i * 47.71) * 43758.5453 % 1 + 1) % 1 * sz;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(195, 184, 162, 0.12)' : 'rgba(244, 239, 228, 0.18)';
        ctx.beginPath();
        ctx.arc(px, py, 5 + (i % 22), 0, tau);
        ctx.fill();
      }

      const drawStroke = (fn: (c: CanvasRenderingContext2D) => void, width = 8) => {
        ctx.save();
        ctx.strokeStyle = '#5a4d3f';
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        fn(ctx);
        ctx.stroke();
        ctx.restore();

        bctx.save();
        bctx.strokeStyle = '#383838';
        bctx.lineWidth = width + 3;
        bctx.lineCap = 'round';
        bctx.lineJoin = 'round';
        fn(bctx);
        bctx.stroke();
        bctx.restore();
      };

      // Central Menorah shaft
      const cx = 500;
      const topY = 230;
      const baseTopY = 670;
      const baseBotY = 815;
      drawStroke((c) => {
        c.beginPath();
        c.moveTo(cx, topY);
        c.lineTo(cx, baseTopY);
      }, 11);

      // Flared triangular / stepped base matching Avigad plaster graffito
      drawStroke((c) => {
        c.beginPath();
        c.moveTo(cx - 24, baseTopY);
        c.lineTo(cx - 118, baseBotY);
        c.lineTo(cx + 118, baseBotY);
        c.lineTo(cx + 24, baseTopY);
        c.closePath();
      }, 10);
      // Cross-hatching on base & stem
      for (let hy = baseTopY + 26; hy < baseBotY - 12; hy += 28) {
        const t = (hy - baseTopY) / (baseBotY - baseTopY);
        const hw = 24 + t * 92;
        drawStroke((c) => {
          c.beginPath();
          c.moveTo(cx - hw, hy);
          c.lineTo(cx + hw, hy);
        }, 5);
      }
      for (let sy = 360; sy < baseTopY; sy += 34) {
        drawStroke((c) => {
          c.beginPath();
          c.moveTo(cx - 12, sy);
          c.lineTo(cx + 12, sy - 8);
        }, 5);
      }

      // 3 pairs of semi-circular incised branches (6 outer + 1 central = 7 lamps)
      for (const r of [90, 165, 240]) {
        const yCenter = 310 + r * 0.48;
        drawStroke((c) => {
          c.beginPath();
          c.arc(cx, yCenter, r, 0, Math.PI, false);
          c.moveTo(cx - r, yCenter);
          c.lineTo(cx - r, topY);
          c.moveTo(cx + r, yCenter);
          c.lineTo(cx + r, topY);
        }, 9);
      }
      // 7 simple lamp rim ticks along the top line
      for (const lx of [cx - 240, cx - 165, cx - 90, cx, cx + 90, cx + 165, cx + 240]) {
        drawStroke((c) => {
          c.beginPath();
          c.moveTo(lx - 14, topY - 4);
          c.lineTo(lx + 14, topY - 4);
        }, 7);
      }

      // Left flanking sketch: Golden Altar (Mizbeach HaZahav) rough incised outline
      drawStroke((c) => {
        c.beginPath();
        c.rect(112, 460, 86, 150);
        c.moveTo(112, 460);
        c.lineTo(100, 444);
        c.moveTo(198, 460);
        c.lineTo(210, 444);
        c.moveTo(96, 610);
        c.lineTo(214, 610);
      }, 6);

      // Right flanking sketch: Shulchan (table with schematic side bars)
      drawStroke((c) => {
        c.beginPath();
        c.moveTo(815, 455);
        c.lineTo(945, 455);
        c.moveTo(826, 455);
        c.lineTo(826, 635);
        c.moveTo(934, 455);
        c.lineTo(934, 635);
        c.moveTo(810, 520);
        c.lineTo(950, 520);
      }, 6);

      const mapTex = b.ownTexture(new THREE.CanvasTexture(colorCanvas));
      mapTex.colorSpace = THREE.SRGBColorSpace;
      mapTex.anisotropy = 4;
      const bumpTex = b.ownTexture(new THREE.CanvasTexture(bumpCanvas));
      bumpTex.colorSpace = THREE.NoColorSpace;
      bumpTex.anisotropy = 4;
      artMat = b.std({
        map: mapTex,
        bumpMap: bumpTex,
        bumpScale: 0.015,
        roughness: 0.88,
        metalness: 0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
    }
    const holder = at(incised, [0, panelCenterY, 0]);
    holder.rotation.x = -0.12;
    mesh(holder, artMat, face(0.68, 0.68), [0, 0, 0.04]);
  }

  // Museum caption strip clearly distinguishing ancient sketch from halachah
  const caption = b.part(partInfo('halachic_note_plaque',
    label('Museum Caption & Halachic Note', 'שלט הסבר והבחנה הלכתית'),
    label('32 × 32 cm · Avigad, 1969', '32 × 32 ס״מ · אביגד, 1969'),
    label('Clearly separates this archaeological wall sketch from primary halachic rulings regarding the Menorah’s branches and base.',
      'מבחין באופן ברור בין שרטוט קיר ארכאולוגי זה לבין הפסיקה ההלכתית לגבי צורת קני המנורה ובסיסה.'),
    menorahGraffitoCitation, [0, -0.05, 0.36]));
  {
    let capMat: THREE.Material = slate;
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 768;
      canvas.height = 128;
      const ctx = canvas.getContext('2d')!;
      const tex = b.ownTexture(new THREE.CanvasTexture(canvas));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const drawCaption = (isHe: boolean) => {
        ctx.fillStyle = '#2d2d30';
        ctx.fillRect(0, 0, 768, 128);
        ctx.strokeStyle = '#c4a86e';
        ctx.lineWidth = 4;
        ctx.strokeRect(8, 8, 752, 112);
        ctx.fillStyle = '#f2e8cf';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.direction = isHe ? 'rtl' : 'ltr';
        ctx.fillText(
          isHe ? '32 × 32 ס״מ — חריטת טיח (אביגד, 1969)' : '32 × 32 cm — Incised Plaster Sketch (Avigad, 1969)',
          384,
          52,
        );
        ctx.fillStyle = '#d7b878';
        ctx.font = '23px sans-serif';
        ctx.fillText(
          isHe ? 'עדות ארכאולוגית · אינה פסיקה הלכתית' : 'Archaeological Witness · NOT a Halachic Ruling',
          384,
          92,
        );
        tex.needsUpdate = true;
      };
      let lastIsHe = document.documentElement.lang === 'he';
      drawCaption(lastIsHe);
      if (typeof MutationObserver !== 'undefined') {
        const observer = new MutationObserver(() => {
          const isHe = document.documentElement.lang === 'he';
          if (isHe !== lastIsHe) {
            lastIsHe = isHe;
            drawCaption(isHe);
          }
        });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
        b.onDispose(() => observer.disconnect());
      }
      capMat = b.std({ map: tex, roughness: 0.72, metalness: 0.05 });
    }
    const strip = at(caption, [0, easelBaseY + 0.02, 0.24]);
    strip.rotation.x = -0.68;
    mesh(strip, slate, ashlar([0.66, 0.11, 0.02], 0.004, 0, 0, 2));
    mesh(strip, capMat, face(0.64, 0.1), [0, 0, 0.0115]);
  }

  return { radius: 0.72, height: 1.05, camera: [0.35, 0.78, 1.85], target: [0, 0.48, 0] };
}

// ---------------------------------------------------------------------------
// 8 · Ketef Hinnom Silver Scrolls (STRICTLY ROLLED & CLOSED — zero exposed text)
// ---------------------------------------------------------------------------

function buildKetefHinnomScrolls(b: ArchaeologyBuild): Layout {
  // Ancient tarnished pure-silver patina (99% Ag, strictly sealed ends, NO unrolled foil, NO text, NO Divine Name glyphs).
  let patinaMap: THREE.DataTexture | undefined;
  let patinaRough: THREE.DataTexture | undefined;
  {
    const w = 256;
    const h = 128;
    const col = new Uint8Array(w * h * 4);
    const rgh = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const v = y / (h - 1);
      // Slight darkening toward the crimped/oxidized sealed ends
      const endTarnish = 0.86 + 0.14 * Math.sin(v * Math.PI);
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const a = u * Math.PI * 2;
        const n1 = fbm2(Math.cos(a) * 2.2 + 4, v * 4.5 + Math.sin(a) * 2.2, 31);
        const n2 = fbm2(Math.cos(a) * 7.0 + 11, v * 12.0 + Math.sin(a) * 7.0, 47);
        const band = 0.04 * Math.sin(v * 34 + n1 * 2.5);
        const tone = clamp01((0.92 + 0.12 * n1 + 0.06 * n2 + band) * endTarnish);
        const k = (y * w + x) * 4;
        col[k] = Math.round(tone * 246);
        col[k + 1] = Math.round(tone * 241);
        col[k + 2] = Math.round(tone * 231);
        col[k + 3] = 255;
        const rv = Math.round(255 * clamp01(0.42 + 0.14 * (0.5 - n1 * 0.5) + 0.06 * (1 - endTarnish) / 0.14));
        rgh[k] = rv;
        rgh[k + 1] = rv;
        rgh[k + 2] = rv;
        rgh[k + 3] = 255;
      }
    }
    patinaMap = b.ownTexture(new THREE.DataTexture(col, w, h, THREE.RGBAFormat, THREE.UnsignedByteType));
    patinaMap.colorSpace = THREE.SRGBColorSpace;
    patinaMap.wrapS = THREE.RepeatWrapping;
    patinaMap.wrapT = THREE.ClampToEdgeWrapping;
    patinaMap.generateMipmaps = true;
    patinaMap.minFilter = THREE.LinearMipmapLinearFilter;
    patinaMap.needsUpdate = true;

    patinaRough = b.ownTexture(new THREE.DataTexture(rgh, w, h, THREE.RGBAFormat, THREE.UnsignedByteType));
    patinaRough.colorSpace = THREE.NoColorSpace;
    patinaRough.wrapS = THREE.RepeatWrapping;
    patinaRough.wrapT = THREE.ClampToEdgeWrapping;
    patinaRough.generateMipmaps = true;
    patinaRough.minFilter = THREE.LinearMipmapLinearFilter;
    patinaRough.needsUpdate = true;
  }
  const silverOuter = b.std({ color: 0xb8b4ac, map: patinaMap, roughnessMap: patinaRough, roughness: 0.96, metalness: 0.80, envMapIntensity: 0.78 });
  const silverInner = b.std({ color: 0x98938b, map: patinaMap, roughness: 0.54, metalness: 0.76, envMapIntensity: 0.68 });
  const silverSeal = b.std({ color: 0x7e7970, roughness: 0.62, metalness: 0.72, envMapIntensity: 0.6 });
  const brass = b.metal(0xc2a15b, 0.35, 0.86);
  const mountMat = b.std({ color: 0x2c2e33, roughness: 0.9, metalness: 0.02 });
  const linenPad = b.std({ color: 0x3b3d44, roughness: 0.94, metalness: 0 });
  const MOUNT_H = 0.04;

  const buildSealedRoll = (group: THREE.Group, len: number, radius: number, centerX: number, centerZ: number, yaw: number) => {
    const holder = at(group, [centerX, MOUNT_H + 0.026 + radius, centerZ]);
    holder.rotation.set(0, yaw, Math.PI / 2);
    // Outer sealed cylinder
    mesh(holder, silverOuter, new THREE.CylinderGeometry(radius, radius * 0.97, len, 48));
    // Two nested inner spiral-edge lip rings suggesting tightly rolled silver sheet
    mesh(holder, silverInner, new THREE.CylinderGeometry(radius * 0.82, radius * 0.82, len + 0.006, 40));
    mesh(holder, silverSeal, new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, len + 0.01, 32));
    // Completely sealed / oxidized pinched end caps (zero open interior, zero exposed writing)
    for (const end of [-1, 1] as const) {
      mesh(holder, silverSeal, new THREE.CylinderGeometry(radius * 0.96, radius * 0.96, 0.008, 40), [0, end * (len / 2 - 0.002), 0]);
      ring(holder, silverInner, [0, end * (len / 2 + 0.003), 0], radius * 0.72, radius * 0.07, 'y', 8, 36);
    }
    // Subtle hammered edge collars
    for (const frac of [-0.34, 0, 0.34]) {
      ring(holder, silverInner, [0, frac * len, 0], radius * 1.005, radius * 0.025, 'y', 6, 44);
    }
  };

  // Ketef Hinnom I: true 27 × 11 mm -> 12× Studio macro = 0.324 m long × 0.132 m diameter (radius 0.066 m)
  const kh1 = b.part(partInfo('scroll_kh1',
    label('Ketef Hinnom I · Rolled & Sealed', 'גליל כתף הינום א׳ · מגולגל וסגור'),
    label('True size 27 × 11 mm (shown ×12)', 'מידה מקורית 27 × 11 מ״מ (בהגדלה פי 12)'),
    label('Tightly rolled pure-silver cylinder (unrolled sheet 97 × 27 mm). First Temple archaeological witness to Birkas Kohanim (“May Hashem bless you and guard you”, Bamidbar 6:24–26). Kept strictly closed and sealed out of halachic reverence.',
      'גליל כסף טהור מגולגל בחוזקה (מידת היריעה הפרושה 97 × 27 מ״מ). עדות ארכאולוגית מימי בית ראשון לברכת כהנים (״יברכך ה׳ וישמרך״, במדבר ו׳, כ״ד–כ״ו). מוצג סגור ואטום לחלוטין מתוך כבוד והקפדה הלכתית.'),
    ketefHinnomCitation, [-0.14, 0.16, 0.05], false));
  buildSealedRoll(kh1, 0.324, 0.066, -0.11, -0.025, 0.08);

  // Ketef Hinnom II: true 11 × 5 mm -> 12× Studio macro = 0.132 m long × 0.060 m diameter (radius 0.030 m)
  const kh2 = b.part(partInfo('scroll_kh2',
    label('Ketef Hinnom II · Rolled & Sealed', 'גליל כתף הינום ב׳ · מגולגל וסגור'),
    label('True size 11 × 5 mm (shown ×12)', 'מידה מקורית 11 × 5 מ״מ (בהגדלה פי 12)'),
    label('Smaller companion rolled silver cylinder (unrolled sheet 39 × 11 mm). Strictly rolled and closed with zero exposed sacred script or Divine Name.',
      'גליל כסף זעיר נוסף (מידת היריעה הפרושה 39 × 11 מ״מ). מוצג מגולגל ואטום לחלוטין ללא פרישת הכתב וללא הצגת שם הקודש.'),
    ketefHinnomCitation, [0.18, 0.16, 0.08], false));
  buildSealedRoll(kh2, 0.132, 0.03, 0.19, 0.015, -0.08);

  // Conservation mount & 1 cm calibration scale rod (0.12 m in 12× studio scale)
  const mount = b.part(partInfo('conservation_mount',
    label('Conservation Mount & 1 cm Scale Bar', 'מעמד שימור וסרגל קנה מידה (1 ס״מ)'),
    label('Studio mount · 12× macro display', 'מעמד תצוגה · הגדלה פי 12'),
    label('Dark slate and linen conservation plinth with brass micro-cradle rests and a calibrated 1 cm scale bar (12 cm on the enlarged display) to convey the miniature scale of the actual silver rolls.',
      'מעמד שימור מצפחה ופשתן כהה עם תושבות פליז וסרגל כיול של סנטימטר אחד (12 ס״מ בתצוגה המוגדלת) כדי להמחיש את גודלם הזעיר של גלילי הכסף המקוריים.'),
    displayAid, [0, 0, 0]));
  {
    mesh(mount, mountMat, ashlar([0.72, MOUNT_H, 0.36], 0.008, 0, 0, 2), [0, MOUNT_H / 2, 0]);
    mesh(mount, linenPad, ashlar([0.66, 0.008, 0.3], 0.003, 0, 0, 2), [0, MOUNT_H + 0.004, 0]);
    // Brass micro-cradle rests for KH1
    for (const dx of [-0.1, 0.1]) {
      const cx = -0.11 + dx;
      mesh(mount, brass, ashlar([0.018, 0.024, 0.11], 0.003, 0, 0, 2), [cx, MOUNT_H + 0.018, -0.025]);
    }
    // Brass micro-cradle rests for KH2
    for (const dx of [-0.04, 0.04]) {
      const cx = 0.19 + dx;
      mesh(mount, brass, ashlar([0.014, 0.024, 0.064], 0.003, 0, 0, 2), [cx, MOUNT_H + 0.018, 0.015]);
    }
    // 1 cm calibration scale bar (0.12 m = 1 cm at 12× magnification)
    rod(mount, brass, [-0.06, MOUNT_H + 0.014, 0.12], [0.06, MOUNT_H + 0.014, 0.12], 0.004, 0.004, 8);
    for (const tx of [-0.06, 0, 0.06]) {
      mesh(mount, brass, new THREE.BoxGeometry(0.005, 0.014, 0.018), [tx, MOUNT_H + 0.014, 0.12]);
    }
  }

  return { radius: 0.45, height: 0.25, camera: [0.18, 0.46, 0.92], target: [0.0, 0.08, 0.0] };
}
