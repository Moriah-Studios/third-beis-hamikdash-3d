/**
 * Plain-language study guide, Quick Facts, Step-by-Step cues, 3D callout anchors,
 * and live Shittah links for every stage of Yom Kippur, Daily Tamid, Seder HaKorbanos,
 * and all 28 Festival & National Ceremonies.
 *
 * Strictly lazy-loaded alongside `sequences.ts` and `events.ts` — adds 0 bytes
 * to the initial application bundle. All Hebrew strings are 100% pure Hebrew.
 */
import type { Vec3 } from './dimensions';
import type { TempleEraId } from './eras';
import { FESTIVAL_SITES } from './events';
import type { FestivalEventId, FestivalStage } from './events';
import { getEraRitePlaceAmos } from './sequences';
import type { RitePlace, SequenceId, SequenceStage } from './sequences';
import { isFestivalStagedInEra } from './sequencesMeta';
import type { ShittahOptions } from './shittos';

export type GuideId = SequenceId | FestivalEventId;

export type AvodahCalloutAnchor =
  | 'cameraTarget'
  | { readonly kind: 'offset'; readonly dx: number; readonly dy: number; readonly dz: number }
  | { readonly kind: 'ritePlace'; readonly place: RitePlace; readonly dy?: number }
  | {
    readonly kind: 'festivalSite';
    readonly field: 'altar' | 'gathering' | 'loaves' | 'threshold' | 'shofaros' | 'woodStore' | 'oilStore' | 'meeting' | 'sanhedrin' | 'blessing' | 'gateSteps';
    readonly dx?: number;
    readonly dy?: number;
    readonly dz?: number;
  };

export interface AvodahCalloutSpec {
  readonly id: string;
  readonly anchor: AvodahCalloutAnchor;
  readonly en: string;
  readonly he: string;
  readonly accent?: 'gold' | 'crimson' | 'linen' | 'water';
}

export interface AvodahShittahNote {
  readonly shittahKey?: keyof ShittahOptions;
  readonly en: string;
  readonly he: string;
}

export interface BilingualText {
  readonly en: string;
  readonly he: string;
}

export interface AvodahStageGuide {
  readonly headline: BilingualText;
  readonly facts: {
    readonly who: BilingualText;
    readonly where: BilingualText;
    readonly rule: BilingualText;
  };
  readonly steps: readonly BilingualText[];
  readonly callouts: readonly AvodahCalloutSpec[];
  readonly shittos?: readonly AvodahShittahNote[];
}

const bi = (en: string, he: string): BilingualText => ({ en, he });
const off = (id: string, dx: number, dy: number, dz: number, en: string, he: string, accent: AvodahCalloutSpec['accent'] = 'gold'): AvodahCalloutSpec =>
  ({ id, anchor: { kind: 'offset', dx, dy, dz }, en, he, accent });
const aim = (id: string, en: string, he: string, accent: AvodahCalloutSpec['accent'] = 'gold'): AvodahCalloutSpec =>
  ({ id, anchor: 'cameraTarget', en, he, accent });
const rite = (id: string, place: RitePlace, dy: number, en: string, he: string, accent: AvodahCalloutSpec['accent'] = 'gold'): AvodahCalloutSpec =>
  ({ id, anchor: { kind: 'ritePlace', place, dy }, en, he, accent });
const site = (
  id: string,
  field: Extract<AvodahCalloutAnchor, { kind: 'festivalSite' }>['field'],
  dx: number,
  dy: number,
  dz: number,
  en: string,
  he: string,
  accent: AvodahCalloutSpec['accent'] = 'gold',
): AvodahCalloutSpec => ({ id, anchor: { kind: 'festivalSite', field, dx, dy, dz }, en, he, accent });
const shNote = (shittahKey: keyof ShittahOptions | undefined, en: string, he: string): AvodahShittahNote =>
  ({ shittahKey, en, he });

// ---------------------------------------------------------------------------
// Bespoke guides keyed by stage ID (Yom Kippur 13, Daily Tamid 11, Korbanos 10,
// 3 new ceremonies 12, and key festival stages with live Shittos or complex rites).
// ---------------------------------------------------------------------------

const STAGE_GUIDES: Readonly<Record<string, AvodahStageGuide>> = {
  // === Yom Kippur (13 stages) ===
  oath_of_kohen_gadol: {
    headline: bi(
      'After seven days secluded in Palhedrin, the Kohen Gadol swears not to alter the Oral Law.',
      'לאחר שבעה ימי פרישה בפרהדרין נשבע הכהן הגדול שלא לשנות ממסורת התורה שבעל פה.',
    ),
    facts: {
      who: bi('Kohen Gadol, Elders of Beis Din & Elders of Kehunah', 'הכהן הגדול, זקני בית דין וזקני כהונה'),
      where: bi('Upper chamber of Beis Avtinas (Yoma 1:5), shown here outside by the Ulam', 'עליית בית אבטינס (יומא א, ה), ומוצג כאן בחוץ ליד האולם'),
      rule: bi('Sprinkled with Parah Adumah ashes on days 3 & 7; kept awake all night reading Iyov, Ezra, Divrei HaYamim & Daniel.', 'הזאת אפר פרה בשלישי ובשביעי; קריאת איוב, עזרא, דברי הימים ודניאל כל הלילה.'),
    },
    steps: [
      bi('Seven days of seclusion prepare the Kohen Gadol for inner holiness.', 'שבעה ימי פרישה מכינים את הכהן הגדול לקדושת היום.'),
      bi('Elders of Beis Din hand him to the Mishmar and administer the oath.', 'זקני בית דין מוסרים אותו לזקני הכהונה ומשביעים אותו.'),
      bi('Both turn aside and weep — out of awe that suspicion was ever needed.', 'שני הצדדים פורשים ובוכים מצער שצריך היה להשביעו.'),
    ],
    callouts: [
      aim('yk_oath_kg', 'Kohen Gadol in Bigdei Zahav', 'הכהן הגדול בבגדי זהב', 'gold'),
      off('yk_oath_elders', -1.8, 0.8, 1.2, 'Elders of Beis Din & Mishmar', 'זקני בית דין והמשמר', 'linen'),
    ],
  },
  morning_tamid: {
    headline: bi(
      'Immersion #1: Dressed in eight gold garments, the Kohen Gadol opens the day with the morning Tamid.',
      'טבילה ראשונה: בשמונת בגדי הזהב פותח הכהן הגדול את היום בתמיד של שחר.',
    ),
    facts: {
      who: bi('Kohen Gadol (in eight Bigdei Zahav)', 'הכהן הגדול (בשמונת בגדי הזהב)'),
      where: bi('Outer Altar top & Heichal', 'גג המזבח החיצון וההיכל'),
      rule: bi('Every Yom Kippur service is performed strictly by the Kohen Gadol alone.', 'כל עבודות יום הכיפורים נעשות בידי הכהן הגדול בלבד.'),
    },
    steps: [
      bi('Immerse and sanctify hands and feet, then don the eight gold garments.', 'טבילה, קידוש ידיים ורגליים ולבישת שמונת בגדי הזהב.'),
      bi('Offer the morning Tamid lamb, tend the Menorah, and burn morning incense.', 'הקרבת תמיד של שחר, הטבת הנרות והקטרת קטורת הבוקר.'),
    ],
    callouts: [
      aim('yk_mt_altar', 'Altar fire & morning Tamid', 'אש המזבח ותמיד של שחר', 'gold'),
      off('yk_mt_kg', 2.2, 1.2, -1.6, 'Kohen Gadol · Bigdei Zahav', 'הכהן הגדול · בגדי זהב', 'gold'),
    ],
    shittos: [
      shNote('yomKippurMusafOrder', 'Does the Musaf bull & seven lambs accompany the morning Tamid (R’ Akiva, Rashi & Rambam) or wait until after Torah reading (R’ Eliezer)?', 'האם פר המוסף ושבעת הכבשים קרבים בשחרית (רבי עקיבא, רש״י ורמב״ם) או אחר קריאת התורה (רבי אליעזר)?'),
      shNote('outerAltarHeight', 'Toggle between R’ Meir/Rambam (53/58 tefachim) and R’ Yehudah (54/60 tefachim) altar heights.', 'החלפה בין גובה המזבח לרבי מאיר והרמב״ם לבין רבי יהודה.'),
    ],
  },
  white_linen: {
    headline: bi(
      'Immersion #2: He removes gold and puts on four humble white linen garments for the inner atonement.',
      'טבילה שנייה: הוא פושט את בגדי הזהב ולובש ארבעה בגדי לבן פשוטים לעבודת הפנים.',
    ),
    facts: {
      who: bi('Kohen Gadol (changing gold → white linen)', 'הכהן הגדול (מזהב לבגדי לבן)'),
      where: bi('Beis HaTevilah (roof of Parvah in Bayis Sheni)', 'בית הטבילה (גג לשכת הפרווה בבית שני)'),
      rule: bi('“An accuser cannot become a defender” — no gold is worn inside Kodesh HaKodashim.', 'אין קטיגור נעשה סניגור — אין נכנסים בבגדי זהב לפנים ולפנים.'),
    },
    steps: [
      bi('Sanctify hands and feet, remove gold garments, and immerse completely.', 'קידוש ידיים ורגליים, פשיטת בגדי זהב וטבילה מלאה.'),
      bi('Put on four linen garments (Pelusin morning linen) and sanctify again.', 'לבישת ארבעה בגדי בד (פלוסין של שחרית) וקידוש נוסף.'),
    ],
    callouts: [
      aim('yk_wl_kg', 'Four linen garments (Bigdei Lavan)', 'ארבעה בגדי לבן', 'linen'),
      off('yk_wl_screen', -1.8, 1.0, -0.6, 'Linen privacy screen', 'סדין של בוץ לחציצה', 'linen'),
    ],
  },
  first_viduy: {
    headline: bi(
      'Between the Ulam and Altar, the Kohen Gadol confesses for himself and his household over his bull.',
      'בין האולם למזבח מתוודה הכהן הגדול על פרו בעדו ובעד ביתו.',
    ),
    facts: {
      who: bi('Kohen Gadol with his personal Chatas bull', 'הכהן הגדול עם פר החטאת שלו'),
      where: bi('Between the Ulam steps and the Outer Altar', 'בין מעלות האולם למזבח החיצון'),
      rule: bi('At the explicit Name of G-d, the crowd falls prostrate and responds “Baruch Shem…”.', 'בשמעו את השם המפורש כורעים העם ועונים ״ברוך שם כבוד מלכותו לעולם ועד״.'),
    },
    steps: [
      bi('Press both hands firmly on the head of the bull facing west.', 'סמיכת שתי ידיים על ראש הפר כשפניו למערב.'),
      bi('Recite the first Viduy confessing sins, iniquities, and rebellions.', 'אמירת הווידוי הראשון: עוויתי, פשעתי, חטאתי.'),
    ],
    callouts: [
      aim('yk_v1_bull', 'Bull of the Kohen Gadol', 'פר הכהן הגדול', 'crimson'),
      off('yk_v1_kg', 1.4, 1.2, 0.8, 'Semichah & first Viduy', 'סמיכה ווידוי ראשון', 'linen'),
    ],
  },
  goat_lottery: {
    headline: bi(
      'Two gold lots select one goat for Hashem and one for Azazel; crimson wool marks both before the second Viduy.',
      'שני גורלות זהב קובעים שעיר לה׳ ושעיר לעזאזל, ולשון של זהורית מסמנת את שניהם.',
    ),
    facts: {
      who: bi('Kohen Gadol, Segan, Rosh Beis Av & blood-stirring Kohen', 'הכהן הגדול, הסגן, ראש בית אב והכהן הממרס בדם'),
      where: bi('East of the Altar, north side (Kalpi box)', 'מזרח העזרה, צפון המזבח (הקלפי)'),
      rule: bi('After the second Viduy & slaughter, the bull’s blood is stirred (memares) so it will not congeal.', 'לאחר הווידוי השני והשחיטה ממרסים בדם הפר שלא ייקרש.'),
    },
    steps: [
      bi('Shake the wooden Kalpi and draw both gold lots simultaneously.', 'טלטול הקלפי והעלאת שני גורלות הזהב יחד.'),
      bi('Tie crimson wool on the Azazel goat’s head and the Hashem goat’s throat.', 'קשירת לשון זהורית בראש השעיר המשתלח וכנגד בית שחיטת השעיר לה׳.'),
      bi('Recite the second Viduy over the bull, slaughter it, rake a 3-kav Machtah, and scoop Chofinah.', 'וידוי שני על הפר, שחיטתו, חתיית מחתת שלושה קבין וחפינת הקטורת.'),
    ],
    callouts: [
      aim('yk_lot_kalpi', 'Kalpi lottery box & gold lots', 'הקלפי ושני גורלות הזהב', 'gold'),
      off('yk_lot_goat', 2.4, 0.6, 0.8, 'Azazel goat · crimson strip', 'שעיר לעזאזל · לשון זהורית', 'crimson'),
      off('yk_lot_hashem', -2.0, 0.6, -1.0, 'Goat for Hashem', 'שעיר לה׳', 'linen'),
    ],
  },
  inner_ketores: {
    headline: bi(
      'Entry 1 of 4: Carrying unlit incense inside — refuting the Tzedukim — he fills the Devir with cloud.',
      'כניסה 1 מתוך 4: בהקטרה לפנים בלבד (לאפוקי מצדוקים) מתמלא הדביר עשן קטורת.',
    ),
    facts: {
      who: bi('Kohen Gadol alone in white linen', 'הכהן הגדול לבדו בבגדי לבן'),
      where: bi('Inside Kodesh HaKodashim (Aron poles / Even HaShtiyah)', 'קודש הקודשים (בדי הארון / אבן השתייה)'),
      rule: bi('Incense must be poured onto the coals strictly inside the Devir, never outside.', 'חובה לתת את הקטורת על הגחלים בפנים בלבד ולא בחוץ.'),
    },
    steps: [
      bi('Carry the golden Machtah of coals in his right hand and spoon of incense in his left.', 'כניסה עם מחתת גחלים בימין וכף קטורת בשמאל.'),
      bi('Set the pan between the Aron poles (or on the Even HaShtiyah) and pour the incense.', 'הנחת המחתה בין הבדים (או על אבן השתייה) ויציקת הקטורת.'),
    ],
    callouts: [
      aim('yk_ik_pan', 'Golden Machtah & smoke cloud', 'מחתת הזהב וענן הקטורת', 'gold'),
      off('yk_ik_kg', 2.0, 1.4, 1.2, 'Kohen Gadol · Bigdei Lavan', 'הכהן הגדול · בגדי לבן', 'linen'),
    ],
    shittos: [
      shNote('evenHashtiyah', 'Switch between central Even HaShtiyah and Rambam’s western placement.', 'החלפה בין אבן השתייה במרכז לשיטת הרמב״ם במערב הדביר.'),
      shNote('paroches', 'Compare open drawn curtains with the double offset Amah Traksin curtains.', 'השוואה בין פרוכות פתוחות לשתי פרוכות אמה טרקסין.'),
    ],
  },
  short_prayer: {
    headline: bi(
      'Stepping out backward, he pauses in the Heichal for a brief prayer for rain, dew, and peace.',
      'ביציאתו לאחוריו מתפלל הכהן הגדול תפילה קצרה לטל, גשם ושלום.',
    ),
    facts: {
      who: bi('Kohen Gadol alone', 'הכהן הגדול לבדו'),
      where: bi('Outer Heichal, east of the Paroches', 'ההיכל החיצון, ממזרח לפרוכת'),
      rule: bi('Kept brief so the waiting nation outside does not fear he perished inside.', 'תפילה קצרה שלא להבעית את ישראל הממתינים בחוץ.'),
    },
    steps: [
      bi('Walk backward out of Kodesh HaKodashim keeping face toward the Sanctum.', 'יציאה לאחור כשפניו אל קודש הקודשים.'),
      bi('Offer the brief prayer asking that travelers’ prayers for dry weather not be heard.', 'תפילה שלא תיכנס לפניו תפילת עוברי דרכים לעניין הגשם.'),
    ],
    callouts: [
      aim('yk_sp_kg', 'Tefillah Ketzarah', 'תפילה קצרה', 'linen'),
      off('yk_sp_veil', -2.4, 1.4, 0, 'Outer face of Paroches', 'הפרוכת החיצונה', 'crimson'),
    ],
    shittos: [
      shNote('paroches', 'Toggle between drawn curtains and opposite-folded double Parochos.', 'החלפה בין פרוכת פתוחה לשתי פרוכות זו כנגד זו.'),
    ],
  },
  hazaos_par: {
    headline: bi(
      'Entry 2 of 4: With a whip-like stroke (k’matzlif), he sprinkles bull’s blood 1 up and 7 down, counting aloud.',
      'כניסה 2 מתוך 4: כמצליף מזה הכהן הגדול מדם הפר אחת למעלה ושבע למטה ומונה בקול.',
    ),
    facts: {
      who: bi('Kohen Gadol holding the Mizrak of bull’s blood', 'הכהן הגדול ומזרק דם הפר'),
      where: bi('Kodesh HaKodashim, facing the Kapores / Even HaShtiyah', 'קודש הקודשים כנגד הכפורת ואבן השתייה'),
      rule: bi('Count aloud: “One; one and one; one and two…” up to “one and seven.”', 'מונה בקול: ״אחת; אחת ואחת; אחת ושתיים…״ עד ״אחת ושבע״.'),
    },
    steps: [
      bi('Take the stirred bull’s blood from the Kohen in the outer Heichal.', 'קבלת מזרק דם הפר מן הממרס.'),
      bi('Sprinkle once upward and seven times downward with a k’matzlif stroke.', 'הזאה אחת למעלה ושבע למטה כמצליף.'),
    ],
    callouts: [
      aim('yk_hp_target', '1 upward + 7 downward', 'אחת למעלה ושבע למטה', 'crimson'),
      off('yk_hp_kg', 2.0, 1.4, -1.2, 'Counting each stroke aloud', 'מנייה בקול לכל הזאה', 'linen'),
    ],
    shittos: [
      shNote('evenHashtiyah', 'Compare central vs. western position of the Even HaShtiyah & Aron.', 'השוואה בין מרכז הדביר למערבו לרמב״ם.'),
    ],
  },
  hazaos_sair: {
    headline: bi(
      'Entry 3 of 4: Goat’s blood inside the Devir, 8+8 before the Paroches, then Golden Altar horns & 7× on cleared gold.',
      'כניסה 3 מתוך 4: דם השעיר בדביר, שמונה ושמונה לפרוכת, קרנות מזבח הזהב ושבע על זהבו.',
    ),
    facts: {
      who: bi('Kohen Gadol with bull and goat bloods', 'הכהן הגדול עם דם הפר והשעיר'),
      where: bi('Devir → Paroches → Golden Altar → Western Yesod', 'דביר ← פרוכת ← מזבח הזהב ← יסוד מערבי'),
      rule: bi('Clears coals from the golden altar’s top (teharo shel mizbeach) before sprinkling 7× directly on gold.', 'חותה את הגחלים מטהרו של מזבח הזהב ומזה שבע פעמים על גבי הזהב.'),
    },
    steps: [
      bi('Sprinkle goat’s blood 1 up + 7 down in the Devir, then 8+8 before the Paroches.', 'הזאה בדביר אחת ושבע, ואחר כך שמונה ושמונה כנגד הפרוכת.'),
      bi('Mix both bloods, apply to the 4 horns, sprinkle 7× on cleared gold, and pour remnant on western Yesod.', 'עירוב הדמים, ארבע קרנות, שבע על טהרו של מזבח ושפיכה על יסוד מערבי.'),
    ],
    callouts: [
      aim('yk_hs_veil', '8 + 8 toward Paroches', 'שמונה ושמונה כנגד הפרוכת', 'crimson'),
      rite('yk_hs_gold', 'ketores', 2.8, 'Golden Altar · 4 horns & 7×', 'מזבח הזהב · ארבע קרנות ושבע', 'gold'),
    ],
    shittos: [
      shNote('incenseAltar', 'Switch between Shmos (1×1×2) and Yechezkel (2×2×3 gold-overlaid) Golden Altar.', 'החלפה בין מזבח הזהב שבשמות לזה שביחזקאל.'),
      shNote('paroches', 'Toggle single drawn curtains vs. double offset Amah Traksin curtains.', 'השוואה בין פרוכות פתוחות לפרוכות אמה טרקסין.'),
    ],
  },
  azazel: {
    headline: bi(
      'Israel’s sins are confessed over the Azazel goat; simultaneously the bull & goat flesh go to Beis HaDeshen.',
      'וידוי על השעיר המשתלח לעזאזל; במקביל שורפים את בשר הפר והשעיר בבית הדשן.',
    ),
    facts: {
      who: bi('Kohen Gadol & appointed escort (Ish Iti)', 'הכהן הגדול ואיש עתי'),
      where: bi('Ulam steps / doorway (crimson strip) → wilderness', 'מעלות האולם (לשון זהורית) אל המדבר'),
      rule: bi('Emurim go onto the outer altar; flesh burns outside all three camps at Beis HaDeshen.', 'האימורים קרבים על המזבח החיצון והבשר נשרף בבית הדשן מחוץ לשלוש מחנות.'),
    },
    steps: [
      bi('Confess all Israel’s sins on the live goat and hand it to the Ish Iti.', 'סמיכה ווידוי על ישראל ומסירת השעיר לאיש עתי.'),
      bi('Prepare Emurim in a dish and carry bull & goat carcasses out to burn.', 'הנחת האימורים במגס והוצאת הפר והשעיר לשריפה.'),
      bi('Watch the crimson strip on the Ulam turn white as atonement is sealed.', 'הלבנת לשון הזהורית בפתח ההיכל.'),
    ],
    callouts: [
      aim('yk_az_wool', 'Crimson strip turns white', 'לשון הזהורית מלבינה', 'crimson'),
      rite('yk_az_goat', 'goat', 4.2, 'Azazel goat & Ish Iti', 'שעיר לעזאזל ואיש עתי', 'linen'),
    ],
  },
  torah_musaf: {
    headline: bi(
      'Immersion #3: He reads Acharei Mos, Ach BeAsor & BeAsor by heart with 8 blessings, then offers Musaf in gold.',
      'טבילה שלישית: קריאת אחרי מות, אך בעשור ובעשור בעל פה עם שמונה ברכות, ומוסף בבגדי זהב.',
    ),
    facts: {
      who: bi('Kohen Gadol (changing white → Bigdei Zahav)', 'הכהן הגדול (מלבן לזהב)'),
      where: bi('Ezras Nashim (reading) → Outer Altar (Musaf)', 'עזרת הנשים (קריאה) והמזבח החיצון (מוסף)'),
      rule: bi('Do not roll the scroll between Acharei Mos and Ach BeAsor; recite BeAsor (Bamidbar 29) by heart.', 'אין גוללים ספר תורה בציבור; פרשת בעשור נאמרת בעל פה.'),
    },
    steps: [
      bi('Read Torah aloud and pronounce eight blessings over the scroll.', 'קריאה בספר תורה ואמירת שמונה ברכות.'),
      bi('Immerse, return to Bigdei Zahav, and offer Musaf per the chosen halachic order.', 'טבילה, חזרה לבגדי זהב והקרבת המוסף לפי השיטה הנבחרת.'),
    ],
    callouts: [
      aim('yk_tm_altar', 'Musaf & afternoon Tamid', 'קרבן המוסף ותמיד בין הערביים', 'gold'),
      off('yk_tm_kg', 2.0, 1.3, -1.5, 'Kohen Gadol · 8 blessings', 'הכהן הגדול · שמונה ברכות', 'gold'),
    ],
    shittos: [
      shNote('yomKippurMusafOrder', 'Toggle between R’ Akiva, Rashi & Rambam (bull & 7 lambs in morning) and R’ Eliezer (bull & 7 lambs after Torah reading).', 'החלפה בין סדר רבי עקיבא, רש״י ורמב״ם לסדר רבי אליעזר במוסף.'),
    ],
  },
  retrieve_vessels: {
    headline: bi(
      'Entry 4 of 4: In lighter Hindi afternoon linen, he retrieves the golden incense spoon and Machtah.',
      'כניסה 4 מתוך 4: בבגדי הנדיין של בין הערביים מוציא הכהן הגדול את הכף והמחתה.',
    ),
    facts: {
      who: bi('Kohen Gadol (Immersion #4 · Hindi white linen)', 'הכהן הגדול (טבילה רביעית · בגדי הנדיין)'),
      where: bi('Kodesh HaKodashim (final entry of the year)', 'קודש הקודשים (כניסה אחרונה בשנה)'),
      rule: bi('Morning linen was Pelusin (12/18 maneh); afternoon linen is Hindi (800 zuz / 12 maneh).', 'שחרית: פלוסין (12 או 18 מנה); בין הערביים: הנדיין (800 זוז או 12 מנה).'),
    },
    steps: [
      bi('Immerse, dress in fresh Hindi white linen, and enter the Devir a fourth time.', 'טבילה, לבישת בגדי הנדיין וכניסה רביעית לדביר.'),
      bi('Lift both the empty Kaf and Machtah and carry them out backward.', 'נטילת הכף והמחתה ויציאה לאחור מן הקודש.'),
    ],
    callouts: [
      aim('yk_rv_vessels', 'Retrieving Kaf & Machtah', 'הוצאת הכף והמחתה', 'gold'),
      off('yk_rv_kg', 1.8, 1.3, 1.0, 'Afternoon Hindi linen', 'בגדי הנדיין הלבנים', 'linen'),
    ],
    shittos: [
      shNote('evenHashtiyah', 'Compare central vs. western Even HaShtiyah placement.', 'השוואה בין מרכז הדביר למערבו.'),
    ],
  },
  evening_lamps: {
    headline: bi(
      'Immersion #5: Back in gold, he burns evening incense, lights the Menorah, and is escorted home in joy.',
      'טבילה חמישית: בבגדי זהב מקטיר קטורת, מדליק את הנרות ומלווה לביתו בשמחה.',
    ),
    facts: {
      who: bi('Kohen Gadol & celebrating Yerushalayim crowd', 'הכהן הגדול והעם המלווה'),
      where: bi('Heichal (Menorah & Golden Altar) → home', 'ההיכל (מנורה ומזבח הזהב) וביתו'),
      rule: bi('Marks safe completion of the entire Yom Kippur Avodah.', 'סיום בשלום של כל עבודת יום הכיפורים.'),
    },
    steps: [
      bi('Don Bigdei Zahav, burn evening Ketores, and kindle all seven Menorah lamps.', 'לבישת בגדי זהב, קטורת ערב והדלקת שבעת נרות המנורה.'),
      bi('Sanctify, remove sacred garments, and celebrate the safe return with a festive feast.', 'קידוש, פשיטת בגדי הקודש ויום טוב לאוהביו.'),
    ],
    callouts: [
      rite('yk_el_menorah', 'lamps', 3.4, 'Seven lamps of the Menorah', 'שבעת נרות המנורה', 'gold'),
      rite('yk_el_ketores', 'ketores', 2.8, 'Evening Ketores', 'קטורת של בין הערביים', 'gold'),
    ],
    shittos: [
      shNote('menorahBranches', 'Toggle between Rambam’s straight branches and arched branches.', 'החלפה בין קנים ישרים למעוגלים.'),
      shNote('menorahBase', 'Compare Rambam’s tripod base with Rashi’s box base.', 'השוואה בין תלת־רגל לתיבה עם שלוש רגליים.'),
    ],
  },

  // === Daily Tamid (11 stages) ===
  daily_night_watch: {
    headline: bi(
      '24 night-watch posts guard the Temple: Kohanim at 3 inside, Levi’im at 21 outside the Azarah.',
      'עשרים וארבעה משמרות שומרים על המקדש: שלושה כהנים בפנים ועשרים ואחד לויים בחוץ.',
    ),
    facts: {
      who: bi('Kohanim, Levi’im & Ish Har HaBayis', 'הכהנים, הלויים ואיש הר הבית'),
      where: bi('Beis HaMoked & outside the Azarah gates', 'בית המוקד ומחוץ לשערי העזרה'),
      rule: bi('On Shabbos, inspections use pre-lit oil lamps instead of open torches.', 'בשבת בודקים לאור נרות שהודלקו מערב שבת ולא באבוקות.'),
    },
    steps: [
      bi('Guards station themselves at all 24 posts across Har HaBayis and Azarah.', 'השומרים מוצבים בעשרים וארבעה מקומות.'),
      bi('Two priestly patrols circle opposite ways and greet: “Shalom, hakol shalom.”', 'שתי כתות כהנים נפגשות ומברכות: ״שלום, הכל שלום״.'),
    ],
    callouts: [
      aim('tm_nw_guard', 'Exterior Levite guard post', 'משמר הלויים מחוץ לעזרה', 'linen'),
      off('tm_nw_gate', -4.0, 2.2, 2.5, 'Azarah Eastern Gate', 'שער העזרה המזרחי', 'gold'),
    ],
  },
  daily_terumas_hadeshen: {
    headline: bi(
      'First Payis: One barefoot Kohen removes spent coals in a silver Machtah before dawn.',
      'הפיס הראשון: כהן יחף ויחידי מרים דשן במחתת כסף לפני עלות השחר.',
    ),
    facts: {
      who: bi('Kohen who won the first lottery (Payis)', 'הכהן שזכה בפיס הראשון'),
      where: bi('Outer Altar top → east of the Kevesh foot', 'ראש המזבח ואצל מזרח הכבש'),
      rule: bi('The ashes stay beside the ramp as a miraculous sign of the service.', 'הדשן נשאר מונח במקומו במזרח הכבש.'),
    },
    steps: [
      bi('Wash hands and feet at the Kiyor and ascend barefoot alone.', 'קידוש ידיים ורגליים ועלייה יחף ויחידי.'),
      bi('Scoop inner glowing embers and heap them east of the ramp foot.', 'חתיית גחלים פנימיות והנחתן במזרח הכבש.'),
    ],
    callouts: [
      aim('tm_th_ash', 'Heap of ash (east of Kevesh)', 'מקום תרומת הדשן', 'linen'),
      off('tm_th_ramp', 0.8, 1.8, -1.6, 'Silver Machtah & ascent', 'מחתת הכסף והעלייה', 'gold'),
    ],
  },
  daily_maarachah_kiyor: {
    headline: bi(
      'Ben Katin’s wheel raises the Kiyor while Kohanim wash hands and feet and lay three altar fires.',
      'מוכני בן קטין מעלה את הכיור, והכהנים מקדשים ידיים ורגליים ומסדרים שלוש מערכות.',
    ),
    facts: {
      who: bi('Morning Mishmar Kohanim', 'כהני בית האב של שחרית'),
      where: bi('Kiyor (between Ulam & Altar) and Altar hearth', 'הכיור ומערכת המזבח'),
      rule: bi('Right hand washes right foot, left hand washes left foot simultaneously.', 'יד ימין על רגל ימין ויד שמאל על רגל שמאל.'),
    },
    steps: [
      bi('Winch the Kiyor up from its overnight cistern using Ben Katin’s wheel.', 'העלאת הכיור מן הבור במוכני.'),
      bi('Sanctify hands and feet at its twelve spouts before service.', 'קידוש ידיים ורגליים משנים עשר הדדים.'),
      bi('Arrange three fires: main pyre, Ketores coals, and perpetual flame.', 'סידור שלוש המערכות: גדולה, קטורת וקיום האש.'),
    ],
    callouts: [
      rite('tm_mk_kiyor', 'laver', 3.6, 'Kiyor · 12 spouts & wheel', 'הכיור · שנים עשר דדים', 'water'),
      off('tm_mk_fire', 4.5, 1.8, -2.5, 'Three altar Ma’arachos', 'שלוש המערכות', 'crimson'),
    ],
    shittos: [
      shNote('keveshDirection', 'Compare the standard southern ramp with Radak’s eastern ascent.', 'השוואה בין כבש בדרום לכבש במזרח לרד״ק.'),
    ],
  },
  daily_morning_tamid_slaughter: {
    headline: bi(
      'At “Barkai!”, the Second Payis assigns 13 Kohanim and the 4-day-inspected Tamid lamb is offered.',
      'בהכרזת ״ברקאי״ מטיל הפיס השני עבודה על 13 כהנים ושוחטים את כבש התמיד.',
    ),
    facts: {
      who: bi('Lookout & 13 Kohanim of the Second Payis', 'הרואה ושלושה עשר כהני הפיס השני'),
      where: bi('North-western rings of the Azarah', 'הטבעות שבצפון־מערב העזרה'),
      rule: bi('Lamb checked 4 days in Lishkas HaTela’im; slaughtered only when the great gate opens.', 'הכבש נבדק ארבעה ימים בלשכת הטלאים; שחיטה בשמע קול פתיחת השער.'),
    },
    steps: [
      bi('Lookout verifies dawn light reaching Chevron (“Barkai!”).', 'הרואה מאשר שהאיר כל המזרח עד חברון.'),
      bi('Inspect the lamb again and let it drink from a golden cup.', 'ביקור חוזר והשקייה בכוס של זהב.'),
      bi('Slaughter north-west of the altar and receive blood in a Mizrak.', 'שחיטה בצפון־מערב וקבלת הדם במזרק.'),
    ],
    callouts: [
      aim('tm_ms_lamb', 'Morning Tamid lamb (NW rings)', 'כבש התמיד · טבעות צפון־מערב', 'linen'),
      off('tm_ms_cup', 1.4, 0.8, 1.0, '4-day check & golden cup', 'ביקור ארבעה ימים וכוס זהב', 'gold'),
    ],
  },
  daily_menorah_dishun: {
    headline: bi(
      'Clean the golden altar into the Teni, tend 5 Menorah lamps before blood-dashing, and the last 2 after.',
      'דישון מזבח הזהב לטני, והטבת חמישה נרות לפני זריקת הדם ושניים אחריה.',
    ),
    facts: {
      who: bi('Two Kohanim with Teni & Kuz vessels', 'שני כהנים עם הטני והכוז'),
      where: bi('Heichal (Menorah & Golden Altar)', 'ההיכל (המנורה ומזבח הזהב)'),
      rule: bi('The Tamid blood-throwing interrupts the 5 lamps and 2 lamps.', 'זריקת דם התמיד מפסיקה בין חמישה נרות לשניים.'),
    },
    steps: [
      bi('Clear golden-altar ash into the golden Teni before any incense burns.', 'דישון מזבח הזהב אל הטני לפני הקטורת.'),
      bi('Clear the old wicks and oil into the golden Kuz, and put in fresh oil and wicks (5 lamps, then 2).', 'נתינת הפתילות והשמן הישנים אל הכוז, ונתינת שמן ופתילות חדשים (חמישה נרות ואחר כך שניים).'),
      bi('Keep the Ner HaMa’aravi burning to rekindle the others at dusk.', 'הנר המערבי נשאר דולק להדליק ממנו.'),
    ],
    callouts: [
      rite('tm_md_menorah', 'lamps', 3.4, 'Menorah · 5 lamps, then 2', 'המנורה · חמישה נרות ואז שניים', 'gold'),
      rite('tm_md_altar', 'ketores', 2.8, 'Golden Teni & altar dishun', 'דישון מזבח הזהב בטני', 'gold'),
    ],
    shittos: [
      shNote('vesselOrientation', 'Ner HaMa’aravi depends on how the Menorah stands: 2nd from the east (E–W: Rabbi, Ra’avad) or the central lamp (N–S: R’ Elazar b’R’ Shimon, Rambam).', 'מקום הנר המערבי תלוי בהצבת המנורה: השני ממזרח (מזרח ומערב: רבי, ראב״ד) או האמצעי (צפון ודרום: רבי אלעזר ברבי שמעון, רמב״ם).'),
      shNote('menorahBranches', 'Toggle straight diagonal vs. arched Menorah branches.', 'החלפה בין קנים ישרים למעוגלים.'),
    ],
  },
  daily_shema_ketores_payis: {
    headline: bi(
      'After Shema and the Ten Commandments, the Third & Fourth Payis count fingers for Ketores and limbs.',
      'לאחר עשרת הדברות ושמע מטילים פיס שלישי ורביעי במניין אצבעות לקטורת ולאברים.',
    ),
    facts: {
      who: bi('Mishmar Kohanim & Memuneh (officer)', 'כהני המשמר והממונה'),
      where: bi('Lishkas HaGazis (illustrated in the court)', 'לשכת הגזית (מוצג בעזרה)'),
      rule: bi('Only a Kohen who never offered Ketores before may enter the Third Payis.', 'רק כהן חדש שלא הקטיר קטורת מעולם נכנס לפיס הקטורת.'),
    },
    steps: [
      bi('Recite one blessing, Ten Commandments, Shema, and morning prayers.', 'ברכה אחת, עשרת הדברות, שמע וברכות.'),
      bi('Officer removes one turban to mark the start and counts extended fingers.', 'נטילת מצנפת ומניין האצבעות בהיקף.'),
    ],
    callouts: [
      aim('tm_sp_circle', 'Circle of Kohanim (finger count)', 'מעגל הכהנים ומניין האצבעות', 'linen'),
      off('tm_sp_memuneh', -1.8, 1.4, 0.8, 'Memuneh lifts one turban', 'הממונה נוטל מצנפת', 'gold'),
    ],
  },
  daily_morning_ketores_eivarim: {
    headline: bi(
      'The Magrefah booms, crowds withdraw from the Heichal, and fragrant morning Ketores rises with the limbs.',
      'קול המגרפה נשמע, העם פורש, וקטורת הבוקר עולה עם אברי התמיד והחביתין.',
    ),
    facts: {
      who: bi('Ketores Kohen, coals Kohen & limb-bearers', 'מקטיר הקטורת, בעל המחתה ומעלי האברים'),
      where: bi('Golden Altar (Heichal) & Outer Altar ramp', 'מזבח הזהב וכבש המזבח החיצון'),
      rule: bi('Every limb is salted on the lower west half of the Kevesh before burning.', 'מליחת כל אבר מחצי הכבש ולמטה במערבו.'),
    },
    steps: [
      bi('Throw down the Magrefah signaling Kohanim & Levi’im to take position.', 'זריקת המגרפה לאות התייצבות.'),
      bi('Spread coals and burn Ketores inside while all withdraw.', 'רידוד הגחלים והקטרת הקטורת כשהעם פורש.'),
      bi('Carry salted Tamid limbs and half of the Chavitin up to the main fire.', 'העלאת האברים המלוחים ומחצית החביתין.'),
    ],
    callouts: [
      aim('tm_ke_incense', 'Morning Ketores cloud', 'ענן קטורת של שחר', 'gold'),
      off('tm_ke_altar', 2.4, 0.8, -1.0, 'Golden Altar before Paroches', 'מזבח הזהב לפני הפרוכת', 'gold'),
    ],
    shittos: [
      shNote('incenseAltar', 'Switch between Shmos (1×1×2) and Yechezkel (2×2×3 gold-overlaid) altar.', 'החלפה בין מידות מזבח הזהב שבשמות ליחזקאל.'),
    ],
  },
  daily_birkas_kohanim_shir: {
    headline: bi(
      'Kohanim bless Israel in one blessing; trumpets sound, wine pours, and Levi’im sing the daily psalm.',
      'הכהנים מברכים ברכה אחת, תוקעים בחצוצרות, מנסכים יין והלויים שרים שיר של יום.',
    ),
    facts: {
      who: bi('Kohanim, Segan, Ben Arza & Levi’im on Duchan', 'הכהנים, הסגן, בן ארזא והלויים על הדוכן'),
      where: bi('Ulam steps, Duchan & SW altar corner', 'מעלות האולם, הדוכן וקרן דרום־מערב'),
      rule: bi('Raised hands above heads (Kohen Gadol no higher than the Tzitz). The Mishnah describes the Name as written. After Shimon HaTzaddik the Kohanim no longer said it (Yoma 39b).', 'נשיאת כפיים למעלה מן הראש (כהן גדול לא למעלה מן הציץ). המשנה מתארת את אמירת השם ככתבו. לאחר שמעון הצדיק שוב לא אמרוהו הכהנים (יומא לט ע״ב).'),
    },
    steps: [
      bi('Kohanim raise their hands and recite the three verses as one blessing. The people answer “Baruch Shem Kevod Malchuso” (Rashi, Sotah 40b) or “Baruch Hashem Elokim Elokei Yisrael” (Rambam, Tefillah 14:9).', 'ברכת כהנים כברכה אחת. העם עונים ״ברוך שם כבוד מלכותו״ (רש״י, סוטה מ ע״ב) או ״ברוך ה׳ אלוקים אלוקי ישראל״ (רמב״ם, תפילה יד, ט).'),
      bi('Segan waves cloths, Ben Arza strikes the cymbal, and trumpets sound over wine.', 'הנפת סודרים, צלצל, חצוצרות וניסוך היין.'),
      bi('Levi’im sing the designated Shir Shel Yom psalm.', 'שירת הלויים את מזמור היום.'),
    ],
    callouts: [
      rite('tm_bk_steps', 'blessing', 5.2, 'Birkas Kohanim on Ulam steps', 'ברכת כהנים במעלות האולם', 'linen'),
      rite('tm_bk_sig', 'signals', 4.6, 'Segan’s cloths & Ben Arza cymbal', 'אות הסגן והצלצל', 'gold'),
    ],
    shittos: [
      shNote('tzitzLines', 'Compare 1-line vs. 2-line Tzitz inscription on the Kohen Gadol.', 'השוואה בין שיטה אחת לשתי שיטין בציץ.'),
    ],
  },
  daily_midday_korbanos: {
    headline: bi(
      'Between the two Tamid lambs, individuals bring Olos, Shelamim, Chatas, and Asham offerings.',
      'בין שני התמידים מביאים ישראל נדרים, נדבות, חטאות ואשמות.',
    ),
    facts: {
      who: bi('Bringing Israelites, Kohanim & Sanhedrin', 'המביאים מישראל, הכהנים והסנהדרין'),
      where: bi('Ezras Kohanim (only for Semichah/Shechitah/Tenufah)', 'עזרת כהנים (לסמיכה, שחיטה ותנופה בלבד)'),
      rule: bi('No private offering may precede the morning Tamid or follow the afternoon Tamid.', 'אין קרבן קודם לתמיד של שחר ואין מאחר מתמיד בין הערביים.'),
    },
    steps: [
      bi('Owner leans both hands on the animal and confesses (Semichah).', 'סמיכת שתי ידיים ווידוי הבעלים.'),
      bi('Kohen receives blood in a Mizrak and applies it per the offering’s law.', 'קבלת הדם במזרק וזריקתו כדין הקרבן.'),
    ],
    callouts: [
      aim('tm_mk_mid', 'Semichah & Mizrak reception', 'סמיכה וקבלת הדם במזרק', 'crimson'),
      off('tm_mk_tables', -3.0, 1.4, 2.0, 'Rinsing & marble tables', 'שולחנות השיש להדחה', 'linen'),
    ],
  },
  daily_afternoon_tamid_menorah: {
    headline: bi(
      'The second lamb is slaughtered at 8½ hours and offered at 9½, with evening Ketores and lighting all 7 lamps.',
      'הכבש השני נשחט בשמונה וחצי שעות וקרב בתשע וחצי, עם קטורת והדלקת שבעת הנרות.',
    ),
    facts: {
      who: bi('Afternoon Mishmar Kohanim & Levi’im', 'כהני ולויי משמר בין הערביים'),
      where: bi('North-eastern rings & Heichal Menorah', 'טבעות צפון־מזרח ומנורת ההיכל'),
      rule: bi('Lights burn from evening until morning; wine & remaining Chavitin accompany the lamb.', 'הנרות דולקים מערב עד בוקר עם ניסוך היין ומחצית החביתין.'),
    },
    steps: [
      bi('Slaughter the second lamb at the north-eastern rings (8½ hrs).', 'שחיטת הכבש השני בטבעות צפון־מזרח.'),
      bi('Offer evening Ketores and kindle all seven lamps of the Menorah.', 'קטורת בין הערביים והדלקת שבעת הנרות.'),
    ],
    callouts: [
      rite('tm_at_menorah', 'lamps', 3.4, 'All 7 lamps lit until dawn', 'שבעת נרות המנורה עד הבוקר', 'gold'),
      rite('tm_at_ketores', 'ketores', 2.8, 'Afternoon Ketores', 'קטורת של בין הערביים', 'gold'),
    ],
    shittos: [
      shNote('menorahBranches', 'Toggle straight vs. arched Menorah branches.', 'החלפה בין קנים ישרים למעוגלים.'),
    ],
  },
  daily_evening_neilah: {
    headline: bi(
      'Altar limbs burn through the night while Ben Gever and elders lock the Azarah gates from inside.',
      'האברים והחלבים קרבים כל הלילה ובן גבר והזקנים נועלים את שערי העזרה מבפנים.',
    ),
    facts: {
      who: bi('Ben Gever & elders of the Beis Av', 'בן גבר וזקני בית האב'),
      where: bi('Eastern Azarah Gate & Beis HaMoked marble slab', 'שער העזרה המזרחי וטבלת השיש בבית המוקד'),
      rule: bi('Keys remain locked under the floor slab chained beneath the sleeping elders.', 'המפתחות תלויים בשלשלת תחת טבלת השיש.'),
    },
    steps: [
      bi('Lift the marble slab by its ring and retrieve the Azarah keys.', 'הרמת טבלת השיש ונטילת המפתחות מן השלשלת.'),
      bi('Lock the gates inward and return the keys under the watch of the elders.', 'נעילת השערים מבפנים והשבת המפתחות.'),
    ],
    callouts: [
      aim('tm_en_gate', 'Azarah gate locked from inside', 'שער העזרה ננעל מבפנים', 'gold'),
      off('tm_en_keys', 2.2, 1.0, 1.0, 'Keys held by elders of Beis Av', 'מפתחות בידי זקני בית אב', 'linen'),
    ],
  },

  // === Seder HaKorbanos (10 stages) ===
  korban_olah_semichah: {
    headline: bi(
      'Olah (Kodshei Kodashim): Owner leans both hands on the animal; slaughter & blood reception occur strictly north.',
      'עולה (קדשי קדשים): הבעלים סומך שתי ידיים; השחיטה וקבלת הדם בצפון בלבד.',
    ),
    facts: {
      who: bi('Owner (Semichah) & Kohen (reception)', 'הבעלים (סמיכה) והכהן (קבלה)'),
      where: bi('North of the Altar (24 floor rings)', 'צפון המזבח (עשרים וארבע טבעות)'),
      rule: bi('Wholly burned on the fire — neither owner nor Kohen eats its meat.', 'כולה כליל לאש — אין הבעלים ואין הכהנים אוכלים מבשרה.'),
    },
    steps: [
      bi('Owner presses both hands onto the animal’s head and confesses.', 'סמיכת שתי ידיים ווידוי.'),
      bi('Slaughter north of the altar and catch all blood directly in a Mizrak.', 'שחיטה בצפון וקבלה בכלי שרת.'),
    ],
    callouts: [
      aim('kb_os_ring', 'Northern rings (Kodshei Kodashim)', 'טבעות הצפון (קדשי קדשים)', 'crimson'),
      off('kb_os_bowl', 1.6, 1.0, 0.8, 'Mizrak catches flowing blood', 'מזרק מקבל את הדם', 'gold'),
    ],
  },
  korban_olah_zerikah: {
    headline: bi(
      'Two opposite corner throws (NE & SW) below the red line hit all four walls; remnant drains into the Yesod.',
      'שתי זריקות בנגדיות (צפון־מזרח ודרום־מערב) למטה מחוט הסיקרא מגיעות לארבע רוחות.',
    ),
    facts: {
      who: bi('Kohen carrying the Mizrak', 'הכהן הנושא את המזרק'),
      where: bi('NE & SW corners below Chut HaSikra → SW Yesod', 'קרנות צפון־מזרח ודרום־מערב ← יסוד דרומי'),
      rule: bi('“Two gifts that are four”: each throw wets two adjacent walls.', '״שתי מתנות שהן ארבע״ — כל זריקה נוגעת בשני כתלים.'),
    },
    steps: [
      bi('Throw blood from the Mizrak onto the NE corner, then the SW corner below the red line.', 'זריקה בקרן צפון־מזרח ואז דרום־מערב למטה מן החוט.'),
      bi('Pour the remnant blood (Shirayim) down the two SW holes to Nachal Kidron.', 'שפיכת השיריים בשני נקבי היסוד אל האמה.'),
    ],
    callouts: [
      aim('kb_oz_sw', 'SW corner · below red line & Yesod', 'קרן דרום־מערב · יסוד ושני נקבים', 'crimson'),
      off('kb_oz_line', 3.0, 1.8, -1.8, 'Chut HaSikra (red dividing line)', 'חוט הסיקרא', 'crimson'),
    ],
    shittos: [
      shNote('altarYesod', 'Compare partial Yesod (north & west) with Metzudas David’s all-round Yesod.', 'השוואה בין יסוד חלקי ליסוד סביב.'),
      shNote('outerAltarHeight', 'Compare 53/58 tefachim (R’ Meir/Rambam) vs. 54/60 (R’ Yehudah).', 'השוואה בין גובה המזבח לרבי מאיר לרבי יהודה.'),
    ],
  },
  korban_chatas_karnos: {
    headline: bi(
      'Outer Chatas: Walking right along the Sovev, the Kohen dabs blood by finger on all four upper horns.',
      'חטאת חיצונה: בהליכה דרך ימין על הסובב נותן הכהן דם באצבע על ארבע הקרנות.',
    ),
    facts: {
      who: bi('Kohen (eaten by male Kohanim inside Azarah)', 'הכהן (נאכל לזכרי כהונה בעזרה)'),
      where: bi('Sovev walkway · SE → NE → NW → SW horns', 'הסובב · דרום־מזרח ← צפון־מזרח ← צפון־מערב ← דרום־מערב'),
      rule: bi('Applied directly by right forefinger above the red line, never thrown from a bowl.', 'מתן באצבע ימין למעלה מחוט הסיקרא ולא בזריקה.'),
    },
    steps: [
      bi('Ascend the Kevesh and turn right onto the Sovev ledge.', 'עלייה בכבש ופנייה ימינה לסובב.'),
      bi('Dip right forefinger into the Mizrak before touching each of the four horns.', 'טבילת אצבע ימין לכל קרן וקרן.'),
      bi('Pour Shirayim at the southern Yesod.', 'שפיכת השיריים ביסוד דרומי.'),
    ],
    callouts: [
      aim('kb_ck_horn', 'Horn above Chut HaSikra', 'קרן למעלה מחוט הסיקרא', 'crimson'),
      off('kb_ck_sovev', -2.2, -0.6, 1.5, 'Sovev ledge (turn right)', 'הסובב (פונה לימין)', 'gold'),
    ],
    shittos: [
      shNote('keveshDirection', 'Toggle south Kevesh vs. Radak’s east ascent.', 'החלפה בין כבש בדרום לכבש במזרח.'),
      shNote('outerAltarHeight', 'Compare 53/58 vs. 54/60 tefachim horn elevation.', 'השוואה בין גובה הקרנות.'),
    ],
  },
  korban_chatas_pnimis: {
    headline: bi(
      'Inner Chatas (incl. Se’irei Avodah Zarah): Sprinkled 7× at the Paroches, on the Golden Altar horns, and burned outside.',
      'חטאת פנימית (כולל שעירי עבודה זרה): שבע הזאות לפרוכת, קרנות מזבח הזהב ושריפה בחוץ.',
    ),
    facts: {
      who: bi('Kohen Gadol (bull/goat burned outside 3 camps)', 'הכהן הגדול (שריפה מחוץ לשלוש מחנות)'),
      where: bi('Heichal (Paroches & Golden Altar) → West Yesod → Beis HaDeshen', 'ההיכל ← יסוד מערבי ← בית הדשן'),
      rule: bi('Meat is never eaten; it is burned entirely at Beis HaDeshen.', 'אין הבשר נאכל אלא נשרף כולו בבית הדשן.'),
    },
    steps: [
      bi('Sprinkle seven times with finger toward the Paroches.', 'שבע הזאות כלפי הפרוכת.'),
      bi('Apply blood to the four horns of the Golden Altar.', 'מתן על ארבע קרנות מזבח הזהב.'),
      bi('Pour remnant on the outer altar’s western Yesod and burn flesh at Beis HaDeshen.', 'שיריים ביסוד מערבי ושריפה בבית הדשן.'),
    ],
    callouts: [
      aim('kb_cp_veil', '7× toward Paroches', 'שבע הזאות לפרוכת', 'crimson'),
      off('kb_cp_altar', 3.4, 1.0, -1.0, 'Golden Altar · 4 horns', 'מזבח הזהב · ארבע קרנות', 'gold'),
    ],
    shittos: [
      shNote('incenseAltar', 'Toggle Shmos (1×1×2) vs. Yechezkel (2×2×3 gold-overlaid) altar.', 'השוואה בין מידות מזבח הזהב.'),
    ],
  },
  korban_hefsheit_tables: {
    headline: bi(
      'At Beis HaMitbachayim, offerings are flayed on cedar-mounted iron hooks, washed on marble tables, and salted.',
      'בבית המטבחיים מפשיטים על אונקליות ברזל, מדיחים על שולחנות שיש ומולחים על הכבש.',
    ),
    facts: {
      who: bi('Kohanim of the Mishmar', 'כהני המשמר'),
      where: bi('8 low pillars & 8 marble tables (north) → Kevesh', 'בית המטבחיים ושולחן מערב הכבש'),
      rule: bi('Every single offering requires salt (Vayikra 2:13).', 'על כל קרבנך תקריב מלח.'),
    },
    steps: [
      bi('Hang the offering on iron hooks and flay and divide into limbs.', 'תלייה באונקליות, הפשט וניתוח לאברים.'),
      bi('Rinse innards on the eight marble tables and wash the legs.', 'הדחת הקרביים ורחיצת הכרעיים.'),
      bi('Salt all limbs on the lower west half of the ramp.', 'מליחה מחצי הכבש ולמטה במערבו.'),
      bi('Carry the salted limbs up the Kevesh and arrange them on the Ma’arachah Gedolah fire.', 'העלאת האברים הממולחים בכבש ועריכתם על אש המערכה הגדולה.'),
    ],
    callouts: [
      aim('kb_ht_tables', 'Marble rinsing tables', 'שולחנות השיש להדחה', 'linen'),
      off('kb_ht_hooks', 2.4, 1.8, -1.0, 'Low pillars & iron hooks', 'עמודים ננסין ואונקליות', 'gold'),
    ],
  },
  korban_shelamim_todah: {
    headline: bi(
      'Private Shelamim & 40-loaf Todah are Kodashim Kalim; only Shavuos’ two communal Shelamim are Kodshei Kodashim.',
      'שלמים ותודה כיחיד הם קדשים קלים; רק שני כבשי עצרת הציבוריים הם קדשי קדשים.',
    ),
    facts: {
      who: bi('Owner & family (Todah: 1 day/night; Shelamim: 2 days/1 night)', 'הבעלים וביתו (תודה: יום ולילה; שלמים: שני ימים ולילה)'),
      where: bi('Slaughtered anywhere in Azarah; eaten across Yerushalayim', 'שחיטה בכל העזרה ואכילה בכל ירושלים'),
      rule: bi('Todah includes 40 loaves (30 matzah, 10 chametz); 4 go to the Kohen.', 'ארבעים חלות בתודה (30 מצה ו־10 חמץ); ארבע לכהן.'),
    },
    steps: [
      bi('Slaughter anywhere in the Azarah and apply blood (2 gifts = 4).', 'שחיטה בכל העזרה ושתי מתנות שהן ארבע.'),
      bi('Wave fats, breast, and right thigh together (Kohen’s hands underneath).', 'תנופת האימורים, החזה והשוק יד תחת יד.'),
    ],
    callouts: [
      aim('kb_st_wave', 'Tenufah (hands beneath hands)', 'תנופה יד תחת יד', 'gold'),
      off('kb_st_loaves', 2.0, 0.8, 1.0, '40 Todah loaves (4 kinds)', 'ארבעים חלות התודה', 'linen'),
    ],
  },
  korban_menachos: {
    headline: bi(
      'Fine flour, oil & frankincense come to the SW corner for Hagashah and the 3-finger Kometz handful.',
      'סולת, שמן ולבונה מוגשים לקרן דרום־מערב להגשה ולקמיצה בשלוש אצבעות.',
    ),
    facts: {
      who: bi('Kohen (eaten inside Azarah by male Kohanim)', 'הכהן (נאכל לזכרי כהונה בעזרה)'),
      where: bi('South-western horn (Hagashah corner)', 'קרן מערבית דרומית (קרן ההגשה)'),
      rule: bi('5 voluntary Menachos (Soles, Machavas, Marcheshes, Challos/Rekikin) plus Chotei, Kohanim & Nesachim.', 'חמש מנחות נדבה ומנחות חוטא, כהנים ונסכים.'),
    },
    steps: [
      bi('Bring the vessel near the edge of the south-western horn (Hagashah).', 'הגשה כנגד חודה של קרן דרום־מערב.'),
      bi('Take a level handful (Kometz) with three middle fingers.', 'קמיצה בשלוש אצבעות אמצעיות.'),
      bi('Burn Kometz + all Levonah; Kohanim eat the remainder.', 'הקטרת הקומץ וכל הלבונה ואכילת השיריים.'),
    ],
    callouts: [
      aim('kb_mn_corner', 'SW Hagashah corner', 'קרן דרום־מערב · הגשה', 'gold'),
      off('kb_mn_kometz', 1.4, 0.8, 1.2, '3-finger Kometz & Levonah', 'קמיצה ולבונה', 'linen'),
    ],
  },
  korban_haof: {
    headline: bi(
      'Bird offerings use Melikah by thumbnail — Olah high at SE, Chatas low at SW.',
      'קרבנות העוף נעשים במליקה בציפורן — עולה למעלה בדרום־מזרח וחטאת למטה בדרום־מערב.',
    ),
    facts: {
      who: bi('Kohen performing Melikah (no knife)', 'הכהן המולק בציפורן (בלא סכין)'),
      where: bi('Olah: SE above red line · Chatas: SW below red line', 'עולה: דרום־מזרח למעלה · חטאת: דרום־מערב למטה'),
      rule: bi('Olah severs the head and casts crop east; Chatas leaves head attached and is eaten.', 'עולה מבדילה ונשרפת; חטאת אינה מבדילה ונאכלת.'),
    },
    steps: [
      bi('Nip the neck from behind using the Kohen’s right thumbnail (Melikah).', 'מליקת העורף בציפורן האגודל.'),
      bi('Drain Olah high at SE; sprinkle and drain Chatas low at SW.', 'מיצוי עולה למעלה והזאת חטאת למטה.'),
    ],
    callouts: [
      aim('kb_hf_se', 'SE upper corner · Olas HaOf', 'דרום־מזרח למעלה · עולת העוף', 'crimson'),
      off('kb_hf_line', -2.0, -0.8, 0.8, 'Below line · SW Chatas HaOf', 'למטה מחוט הסיקרא · חטאת העוף', 'linen'),
    ],
  },
  korban_asham: {
    headline: bi(
      'Six Ashamos (shown: Asham Gezeilos with principal + fifth) are slaughtered north and eaten in the Azarah.',
      'שישה אשמות (מוצג: אשם גזלות בקרן וחומש) נשחטים בצפון ונאכלים בעזרה.',
    ),
    facts: {
      who: bi('Owner (restitution + fifth) & male Kohanim', 'הבעלים (קרן וחומש) וזכרי כהונה'),
      where: bi('North slaughter → NE & SW corners below line', 'שחיטה בצפון ← שתי מתנות שהן ארבע'),
      rule: bi('Eaten inside the Azarah for one day and night until midnight.', 'נאכל בעזרה ליום ולילה עד חצות.'),
    },
    steps: [
      bi('Return stolen principal plus a fifth (Chomesh) before offering.', 'השבת הקרן ותוספת חומש.'),
      bi('Slaughter north and dash blood as two gifts that are four.', 'שחיטה בצפון ושתי מתנות שהן ארבע.'),
    ],
    callouts: [
      aim('kb_as_ram', 'Asham ram (Kodshei Kodashim)', 'איל האשם (קדשי קדשים)', 'crimson'),
      off('kb_as_silver', 1.4, 0.5, 0.8, 'Principal + 1/5 restitution', 'קרן וחומש', 'gold'),
    ],
  },
  korban_bechor_maaser: {
    headline: bi(
      'Bechor, Ma’aser Beheimah & Pesach share a single pouring opposite the Yesod (Matanah Achas).',
      'בכור, מעשר בהמה ופסח טעונים מתנה אחת בשפיכה כנגד היסוד.',
    ),
    facts: {
      who: bi('Kohen (Bechor), Owner (Ma’aser), Group (Pesach)', 'כהן (בכור), בעלים (מעשר), מנויים (פסח)'),
      where: bi('Slaughter anywhere in Azarah; west wall above Yesod', 'בכל מקום בעזרה; קיר מערבי כנגד היסוד'),
      rule: bi('Every tenth animal exiting the pen is marked with red ochre (Sikra).', 'כל עשירי מסומן בסיקרא בעוברו תחת השבט.'),
    },
    steps: [
      bi('Mark every tenth animal exiting the pen with red ochre.', 'סימון העשירי בשבט טבול בסיקרא.'),
      bi('Pour blood once cleanly opposite a wall that has a Yesod below.', 'שפיכה אחת כנגד כותל שיש לו יסוד.'),
    ],
    callouts: [
      aim('kb_bm_pour', 'Single pouring (Matanah Achas)', 'מתנה אחת בשפיכה', 'crimson'),
      off('kb_bm_pen', -1.8, 0.6, 1.0, 'Tenth marked with Sikra', 'העשירי מסומן בסיקרא', 'gold'),
    ],
  },

  // === 3 New Ceremonies (12 bespoke stages) ===
  mk_yoledes: {
    headline: bi(
      'A new mother brings a lamb + bird (or two birds if poor) at Sha’ar Nikanor to eat Kodashim again.',
      'היולדת מביאה כבש ועוף (או שני עופות לדלות) בשער ניקנור להיטהר לקודשים.',
    ),
    facts: {
      who: bi('Yoledes (new mother) & receiving Kohen', 'היולדת והכהן המקבל'),
      where: bi('Sha’ar Nikanor (unconsecrated eastern gateway)', 'פתח שער ניקנור'),
      rule: bi('40 days after a son, 80 days after a daughter; completes purification.', 'ארבעים יום לזכר ושמונים לנקבה.'),
    },
    steps: [
      bi('Stand at the Nikanor threshold after immersion and counting days.', 'עמידה בפתח שער ניקנור בתום ימי הטהרה.'),
      bi('Hand over the yearling Olah lamb and Chatas bird (or two birds).', 'מסירת כבש לעולה ובן יונה לחטאת (או שני עופות).'),
    ],
    callouts: [
      aim('mk_y_gate', 'Sha’ar Nikanor threshold', 'פתח שער ניקנור', 'linen'),
      site('mk_y_dish', 'threshold', 0.4, 1.9, 1.1, 'Chatas bird dish', 'סל עוף החטאת', 'gold'),
    ],
  },
  mk_zav_zavah: {
    headline: bi(
      'On day eight after seven clean days, Zav and Zavah each bring two birds — Chatas low, Olah high.',
      'ביום השמיני לאחר שבעה נקיים מביאים הזב והזבה שני עופות — חטאת למטה ועולה למעלה.',
    ),
    facts: {
      who: bi('Zav (spring immersion) & Zavah (mikveh)', 'הזב והזבה'),
      where: bi('Sha’ar Nikanor → SW & SE altar corners', 'שער ניקנור ← קרנות דרום־מערב ודרום־מזרח'),
      rule: bi('Chatas HaOf is offered below the red line; Olas HaOf above it.', 'חטאת העוף למטה מחוט הסיקרא ועולת העוף למעלה.'),
    },
    steps: [
      bi('Count seven clean days and immerse before arriving on day eight.', 'שבעה נקיים וטבילה לפני יום השמיני.'),
      bi('Present two doves or pigeons to the Kohen at the gate.', 'מסירת שני תורים או שני בני יונה לכהן.'),
    ],
    callouts: [
      aim('mk_zz_gate', 'Two birds for Zav & Zavah', 'שני עופות לזב ולזבה', 'linen'),
      off('mk_zz_kohen', -1.4, 1.4, 0, 'Kohen receives at gate', 'הכהן מקבל בשער', 'gold'),
    ],
  },
  mk_oleh_veyored: {
    headline: bi(
      'Sliding-scale atonement fits the offering to one’s means: lamb/goat, two birds, or oil-free flour.',
      'קרבן עולה ויורד מותאם ליכולת המביא: בהמה, שני עופות או סולת בלא שמן ולבונה.',
    ),
    facts: {
      who: bi('Obligated bringer (wealthy, modest, or destitute)', 'המחויב (עשיר, עני או דל שדלים)'),
      where: bi('Azarah presentation plinths', 'שולחנות ההגשה בעזרה'),
      rule: bi('For Tumas Mikdash, Shevuas HaEidus & Bituy; flour has NO oil or Levonah.', 'לטומאת מקדש, שבועת העדות וביטוי; מנחת חוטא בלא שמן ולבונה.'),
    },
    steps: [
      bi('Assess whether the person can afford an animal, two birds, or flour.', 'קביעת הדרגה לפי השגת יד.'),
      bi('Inspect the plain dry flour bowl — no olive oil, no frankincense.', 'בדיקת הסולת היבשה בלא שמן ולבונה.'),
    ],
    callouts: [
      site('mk_ov_1', 'loaves', -2.5, 1.6, 0, 'Tier 1 · Lamb or goat', 'דרגה 1 · כשבה או שעירה', 'crimson'),
      site('mk_ov_2', 'loaves', 0, 1.4, 0, 'Tier 2 · Two birds', 'דרגה 2 · שני עופות', 'linen'),
      site('mk_ov_3', 'loaves', 2.5, 1.3, 0, 'Tier 3 · Flour (no oil)', 'דרגה 3 · סולת בלא שמן', 'gold'),
    ],
  },
  mk_kinnim_chests: {
    headline: bi(
      'Shofaros #3 & #4 collect bird-offering funds daily so no purification is delayed; Pesachyah oversees Kinnim.',
      'שופרות שלוש וארבע אוספים דמי עופות בכל יום בהשגחת פתחיה שלא תתעכב כפרה.',
    ),
    facts: {
      who: bi('Pesachyah (Memuneh) & obligated donors', 'פתחיה הממונה והתורמים'),
      where: bi('Shofar #3 (Kinnim) & Shofar #4 (Gozelei Olah)', 'שופר שלוש (קינין) וארבע (גוזלי עולה)'),
      rule: bi('Kohanim empty both chests daily to separate lower Chatas from upper Olah birds.', 'הכהנים מרוקנים בכל יום ומפרידים חטאות מעולות.'),
    },
    steps: [
      bi('Drop the exact coin price into Shofar #3 (paired) or #4 (Olah birds).', 'הנחת דמי העופות בשופר שלוש או ארבע.'),
      bi('Kohanim buy, separate, and offer every pair before nightfall.', 'קניית העופות והפרדתן להקרבה באותו יום.'),
    ],
    callouts: [
      site('mk_kc_3', 'shofaros', -0.85, 2.2, 1.25, 'Shofar #3 · Kinnim', 'שופר שלוש · קינין', 'gold'),
      site('mk_kc_4', 'shofaros', 0.95, 2.2, 1.25, 'Shofar #4 · Gozelei Olah', 'שופר ארבע · גוזלי עולה', 'linen'),
    ],
  },
  nc_chosamos: {
    headline: bi(
      'Pilgrims pay Yochanan for stamped Chosamos seals — Egel, Zachar, Gedi, or Chotei — to draw libations.',
      'העולים משלמים ליוחנן ומקבלים חותמות (עגל, זכר, גדי וחוטא) לקבלת הנסכים.',
    ),
    facts: {
      who: bi('Yochanan (Memuneh al HaChosamos) & pilgrims', 'יוחנן הממונה על החותמות והעולים'),
      where: bi('Seal desk in the court / chamber', 'שולחן החותמות'),
      rule: bi('4 seals (5 per Ben Azzai distinguishing poor vs. rich Metzora); balanced nightly.', 'ארבעה חותמות (חמישה לבן עזאי); איזון בכל ערב.'),
    },
    steps: [
      bi('Pay the fixed daily market rate for the offering’s animal type.', 'תשלום המחיר הקצוב לפי סוג הקרבן.'),
      bi('Receive the stamped seal token to redeem at Lishkas HaShemanim.', 'קבלת החותם המוטבע ללשכת השמנים.'),
    ],
    callouts: [
      site('nc_c_seals', 'gathering', 0.5, 2.1, 0.2, 'Stamped Chosamos tokens', 'החותמות המוטבעים', 'gold'),
      site('nc_c_scale', 'gathering', -1.35, 2.5, 0, 'Nightly balance scale', 'מאזני האיזון לערב', 'linen'),
    ],
  },
  nc_lishkas_shemanim: {
    headline: bi(
      'Achiya redeems each seal using calibrated dry & liquid measures: Bull 3/½, Ram 2/⅓, Lamb 1/¼ hin.',
      'אחיה מוסר נסכים במידות מכוילות: פר 3/½, איל 2/⅓ וכבש 1/¼ ההין.',
    ),
    facts: {
      who: bi('Achiya (Memuneh al HaNesachim)', 'אחיה הממונה על הנסכים'),
      where: bi('Lishkas HaShemanim (SW Ezras Nashim corner)', 'לשכת השמנים (קרן דרומית־מערבית בעזרת נשים)'),
      rule: bi('Tannaim dispute whether dry flour vessels were heaped (Gadush) or leveled (Machuk).', 'מחלוקת תנאים אם מידות היבש גדושות או מחוקות.'),
    },
    steps: [
      bi('Hand the Chosam seal to Achiya for verification.', 'מסירת החותם לאחיה.'),
      bi('Measure exact issaron flour, olive oil, and wine vessels.', 'מדידת הסולת, השמן והיין בכלים המכוילים.'),
    ],
    callouts: [
      site('nc_ls_bull', 'oilStore', -2.0, 2.95, -0.3, 'Bull · 3 issaron / ½ hin', 'פר · 3 עשרונים וחצי ההין', 'gold'),
      site('nc_ls_ram', 'oilStore', 0, 2.85, -0.3, 'Ram · 2 issaron / ⅓ hin', 'איל · 2 עשרונים ושליש ההין', 'linen'),
      site('nc_ls_lamb', 'oilStore', 2.0, 2.75, -0.3, 'Lamb · 1 issaron / ¼ hin', 'כבש · עשרון ורבע ההין', 'water'),
    ],
  },
  nc_minchas_nesachim: {
    headline: bi(
      'Oil-mixed flour burns wholly on the fire while wine pours down the eastern silver Sefel into the Shitin.',
      'הסולת הבלולה נקטרת כליל והיין ניצוק לספל הכסף המזרחי ויורד לשיתין.',
    ),
    facts: {
      who: bi('Kohen offering Nesachim', 'הכהן המקריב את הנסכים'),
      where: bi('SW Altar horn · eastern silver Sefel', 'קרן דרום־מערב · ספל הכסף המזרחי'),
      rule: bi('Every animal Olah and Shelamim carries a mandatory Minchas Nesachim.', 'כל עולה ושלמי בהמה טעונים מנחת נסכים.'),
    },
    steps: [
      bi('Burn the oil-blended fine flour completely on the altar fire.', 'הקטרת הסולת הבלולה בשמן כליל.'),
      bi('Pour wine into the eastern silver Sefel draining to the subterranean Shitin.', 'ניסוך היין בספל המזרחי אל השיתין.'),
    ],
    callouts: [
      aim('nc_mn_sefel', 'Eastern silver Sefel (wine)', 'ספל הכסף המזרחי (יין)', 'crimson'),
      off('nc_mn_west', -1.1, 0.8, 0, 'Western Sefel (Sukkos water)', 'ספל המים המערבי', 'water'),
    ],
  },
  nc_hotzaas_hadeshen: {
    headline: bi(
      'Worn-linen Kohanim remove the full Tapuach ash heap outside the city; twice yearly whitewashed with cloth.',
      'בבגדים פחותים מוציאים את אפר התפוח מחוץ לעיר ומסיידים את המזבח במפה בלא ברזל.',
    ),
    facts: {
      who: bi('Kohanim in worn garments (Rashi/Rambam Shittah)', 'כהנים בבגדים פחותים (רש״י ורמב״ם)'),
      where: bi('Central Tapuach mound → Beis HaDeshen outside city', 'התפוח שבאמצע המזבח ← בית הדשן'),
      rule: bi('Whitewashed before Pesach & Sukkos with a linen cloth — never iron tools.', 'סיוד לפני פסח וסוכות במפת בד — לעולם לא בכפיס ברזל.'),
    },
    steps: [
      bi('Change from sacred service garments into lesser worn linen.', 'החלפה לבגדים פחותים להוצאת הדשן.'),
      bi('Carry out the accumulated ash mound to Beis HaDeshen outside Jerusalem.', 'הוצאת התפוח לבית הדשן שמחוץ לעיר.'),
      bi('Brush fresh limewash onto the stone sides with a cloth twice a year.', 'סיוד האבנים במפה פעמיים בשנה.'),
    ],
    callouts: [
      aim('nc_hh_tapuach', 'Tapuach ash mound', 'התפוח שבאמצע המזבח', 'linen'),
      off('nc_hh_wash', 6.0, -4.0, 9.0, 'Cloth whitewash (no iron)', 'סיוד במפה בלא ברזל', 'water'),
    ],
  },
  ab_arachin_vow: {
    headline: bi(
      'Arachin vows pay fixed Torah amounts by age & gender — or Heseig Yad if the vower is poor.',
      'נדרי ערכין משולמים לפי גיל ומין מהתורה, ולדל לפי השגת ידו.',
    ),
    facts: {
      who: bi('Vower & assessing Kohen', 'הנודר והכהן המעריך'),
      where: bi('Valuation desk in the Azarah entry', 'שולחן הערכין'),
      rule: bi('Not market value — fixed Shekel scale, leaving the poor enough to live on.', 'קצבה קבועה ולא שווי שוק; לדל משאירים כדי מחייתו.'),
    },
    steps: [
      bi('Check the Torah’s fixed age-and-gender valuation table.', 'בדיקת טבלת הערכים לפי גיל ומין.'),
      bi('Adjust downward to Heseig Yad when the vower cannot afford the sum.', 'הקלה להישג יד כשאין לידו לשלם.'),
    ],
    callouts: [
      site('ab_av_plaques', 'meeting', 0.4, 2.1, 0.35, 'Age-tier valuation plaques', 'לוחות קצבאות הערכים', 'gold'),
      site('ab_av_scale', 'meeting', -0.95, 2.5, 0, 'Shekel balance scale', 'מאזני השקלים', 'linen'),
    ],
  },
  ab_hekdesh_court: {
    headline: bi(
      '3 judges appraise consecrated movables; 10 judges (incl. a Kohen) appraise land — owners add a fifth.',
      'שלושה שמים מטלטלי הקדש ועשרה (ובהם כהן) שמים קרקעות; פדיון בעלים מוסיף חומש.',
    ),
    facts: {
      who: bi('3 or 10 judges (at least 1 Kohen) & redeemer', 'שלושה או עשרה (ובהם כהן) והפודה'),
      where: bi('Appraisal court (Lishkas HaGazis / court)', 'בית הדין לשומה'),
      rule: bi('Redeeming one’s own consecrated item adds a Chomesh (25% of base = 1/5 of total).', 'פדיון בעלים מוסיף חומש על ערך השומה.'),
    },
    steps: [
      bi('Convene three judges for movables or ten (including a Kohen) for land.', 'כינוס שלושה למטלטלין או עשרה עם כהן לקרקעות.'),
      bi('Add the Chomesh fifth if the original owner redeems the property.', 'הוספת חומש בפדיון הבעלים.'),
    ],
    callouts: [
      aim('ab_hc_court', '10 judges (1 Kohen in center)', 'עשרה דיינים (בהם כהן)', 'linen'),
      site('ab_hc_chomesh', 'sanhedrin', 0.9, 2.1, 1.25, 'Redemption + Chomesh (fifth)', 'פדיון ותוספת חומש', 'gold'),
    ],
  },
  ab_chashaim_keilim: {
    headline: bi(
      'Anonymous charity enters Lishkas Chasha’im; Lishkas HaKeilim sorts donated vessels every 30 days.',
      'צדקה בסתר ניתנת בלשכת חשאים; בלשכת הכלים ממיינים כלים כל שלושים יום.',
    ),
    facts: {
      who: bi('Secret donors, dignified poor & Gizbarim', 'יראי חטא, עניים בני טובים והגזברים'),
      where: bi('Lishkas Chasha’im & Lishkas HaKeilim', 'לשכת חשאים ולשכת הכלים'),
      rule: bi('Fit vessels enter service; others are sold to fund Bedek HaBayis repairs.', 'הכלים הראויים לעבודה והשאר נמכרים לבדק הבית.'),
    },
    steps: [
      bi('Donors give quietly and recipients collect discreetly — never meeting.', 'נתינה ונטילה בחשאי בלא היכרות.'),
      bi('Gizbarim review Lishkas HaKeilim donations every thirty days.', 'מיון הכלים בידי הגזברים מדי שלושים יום.'),
    ],
    callouts: [
      site('ab_ck_secret', 'gathering', -2.5, 2.5, -0.1, 'Lishkas Chasha’im slot', 'לשכת חשאים', 'linen'),
      site('ab_ck_keilim', 'gathering', 2.5, 2.3, 0, 'Lishkas HaKeilim (30-day sort)', 'לשכת הכלים', 'gold'),
    ],
  },
  ab_bedek_teivos: {
    headline: bi(
      'Devir repairs lower craftsmen inside enclosed 3-sided wooden Teivos so they never gaze unnecessarily.',
      'בבדק קודש הקודשים משלשלים אומנים בתיבות סגורות משלושה צדדים שלא יזונו עיניהם.',
    ),
    facts: {
      who: bi('Kohen craftsmen (lechatchilah per Rambam) & Gizbar', 'כהנים אומנים (לכתחילה לרמב״ם) והגזבר המפקח'),
      where: bi('Kodesh HaKodashim upper Lulin openings', 'לולין עליית קודש הקודשים'),
      rule: bi('Open only toward the exact wall under repair; paid faithfully (Melachim II 12).', 'התיבה פתוחה רק כנגד הקיר המתוקן.'),
    },
    steps: [
      bi('Open upper ceiling Lulin hatches above the repair zone.', 'פתיחת הלולין שבעלייה מעל מקום הבדק.'),
      bi('Lower craftsmen in 3-sided wooden Teivos facing strictly the wall.', 'שלשול האומנים בתיבות עץ סגורות.'),
    ],
    callouts: [
      site('ab_bt_box1', 'blessing', 0, 4.1, 0, 'Suspended 3-sided Teivah', 'תיבת עץ סגורה משלושה צדדים', 'gold'),
      site('ab_bt_gizbar', 'blessing', -2.5, 2.3, 1.1, 'Gizbar overseeing repairs', 'הגזבר המפקח', 'linen'),
    ],
  },

  // === Key Festival stages with live Shittos or highlighted halachos ===
  rh_shofar_trumpets: {
    headline: bi(
      'At the eastern gates the shofar sounds long between two short silver trumpets — ibex (Mishnah) or ram (Rambam).',
      'בשערי מזרח מאריך השופר בין שתי חצוצרות כסף מקצרות — יעל (משנה) או איל (רמב״ם).',
    ),
    facts: {
      who: bi('Shofar blower & two trumpet Kohanim', 'תוקע השופר ושני כהנים בחצוצרות'),
      where: bi('Eastern gates & Har HaBayis only', 'שערי מזרח והר הבית בלבד'),
      rule: bi('Shofar outlasts the trumpets because the mitzvah of Rosh Hashanah is the shofar.', 'השופר מאריך והחצוצרות מקצרות שמצוות היום בשופר.'),
    },
    steps: [
      bi('Begin blowing shofar and silver trumpets together.', 'פתיחה משותפת בשופר ובחצוצרות.'),
      bi('Trumpets stop short while the shofar sustains the blast.', 'החצוצרות פוסקות והשופר ממשיך.'),
    ],
    callouts: [
      site('rh_st_shofar', 'gateSteps', 1.55, 3.35, 0, 'Shofar (toggle ibex / ram)', 'שופר (יעל או איל)', 'gold'),
      site('rh_st_trumpets', 'gateSteps', 0.85, 3.65, 3.45, 'Silver Chatzotzros', 'חצוצרות הכסף', 'linen'),
    ],
    shittos: [
      shNote('mikdashShofar', 'Swap the 3D shofar live between Mishnah’s straight ibex horn and Rambam/R’ Yehudah’s bent ram’s horn.', 'החלפת השופר בתלת־ממד בין קרן יעל פשוטה לקרן איל כפופה.'),
    ],
  },
  rh_malchuyos: {
    headline: bi(
      'The congregation stands in awe hearing Malchuyos, Zichronos & Shofaros with tekiah-teruah-tekiah.',
      'העם עומד באימה ושומע מלכיות, זכרונות ושופרות בתקיעה, תרועה ותקיעה.',
    ),
    facts: {
      who: bi('Kohanim & assembled nation', 'הכהנים והעם המתאסף'),
      where: bi('Eastern gates & outer courts', 'שערי מזרח והחצרות'),
      rule: bi('Three sets of three blasts accompany the ten-verse blessings.', 'שלוש של שלוש שלוש במלכיות, זכרונות ושופרות.'),
    },
    steps: [
      bi('Recite ten verses each of Sovereignty, Remembrance, and Shofar.', 'אמירת עשרה פסוקים בכל חטיבה.'),
      bi('Listen to tekiah, teruah, tekiah after each blessing.', 'שמיעת תקיעה, תרועה ותקיעה.'),
    ],
    callouts: [
      aim('rh_ml_crowd', 'Nation standing in awe', 'העם עומד באימה', 'linen'),
      site('rh_ml_blow', 'gateSteps', 0, 3.2, 0, 'Shofar & trumpets', 'השופר והחצוצרות', 'gold'),
    ],
    shittos: [
      shNote('mikdashShofar', 'Switch between straight ibex horn and curved ram’s horn.', 'החלפה בין קרן יעל לאיל.'),
    ],
  },
  sukkos_nisuch_hamayim: {
    headline: bi(
      'Water from Shiloach pours into the western silver Sefel beside wine — “Raise your hand!” recalls the Tzeduki.',
      'מי השילוח ניצוקים לספל המערבי לצד היין — וקוראים ״הגבה ידך״ בעקבות מעשה הצדוקי.',
    ),
    facts: {
      who: bi('Kohen carrying the 3-log golden flask', 'הכהן הנושא צלוחית זהב בת שלושה לוגים'),
      where: bi('SW Altar horn · western silver Sefel', 'קרן דרום־מערב · ספל הכסף המערבי'),
      rule: bi('After a Tzeduki poured water on his feet and was pelted with esrogim, crowds watch carefully.', 'בעקבות צדוקי שניסך על רגליו ורגמוהו באתרוגים קוראים ״הגבה ידך״.'),
    },
    steps: [
      bi('Ascend the ramp and turn left to the SW corner.', 'עלייה בכבש ופנייה לשמאל.'),
      bi('Pour water into the western bowl while wine pours into the eastern one.', 'יציקת המים במערבי והיין במזרחי יחד.'),
    ],
    callouts: [
      aim('sk_nw_water', 'Western Sefel · water', 'הספל המערבי · מים', 'water'),
      off('sk_nw_wine', 1.4, 0.2, 0, 'Eastern Sefel · wine', 'הספל המזרחי · יין', 'crimson'),
    ],
  },
  sukkos_hoshanos: {
    headline: bi(
      'Across 70 Musaf bulls, Kohanim circle the willow-lined altar — with Lulavim (R’ Elazar, Rambam) or Aravos (R’ Chanina, Rav Nachman).',
      'לאורך שבעים פרי המוסף מקיפים הכהנים את המזבח — בלולבים (רבי אלעזר, רמב״ם) או בערבות (רבי חנינא, רב נחמן).',
    ),
    facts: {
      who: bi('Kohanim circling counterclockwise (right)', 'הכהנים המקיפים דרך ימין'),
      where: bi('Around the Outer Altar beneath 11-amah willows', 'סביב המזבח ותחת מורביות ערבה'),
      rule: bi('1 circuit on days 1–6; 7 circuits on Hoshanah Rabbah (day 7).', 'הקפה אחת בימים א׳–ו׳ ושבע הקפות בהושענא רבה.'),
    },
    steps: [
      bi('Stand tall 11-amah Motza willow boughs bending over the altar rim.', 'זקיפת מורביות ערבה בגובה אחת עשרה אמה.'),
      bi('Circle chanting “Ana Hashem hoshiah na” (7× on day 7).', 'הקפה בקריאת ״אנא ה׳ הושיעה נא״.'),
    ],
    callouts: [
      aim('sk_ho_circuit', 'Altar circuit (toggle Lulav / Aravah)', 'הקפת המזבח (לולב או ערבה)', 'gold'),
      site('sk_ho_willow', 'altar', 0, 8.0, 0, '70 Musaf bulls across 7 days', 'שבעים פרי המוסף בשבעה ימים', 'water'),
    ],
    shittos: [
      shNote('sukkosAravahCircuit', 'Swap the 3D marching Kohanim live between Lulav & Esrog (R’ Elazar / Rambam) and tall Aravos (R’ Chanina / Rav Nachman).', 'החלפת חפצי ההקפה בתלת־ממד בין לולב ואתרוג לערבות.'),
    ],
  },
  shabbos_bazichim_burning: {
    headline: bi(
      'After Shabbos Musaf, both frankincense bowls burn and the 12 loaves are shared (Kohen Gadol: 4 or 5, or half).',
      'אחר מוסף שבת נקטרים שני בזיכי הלבונה ומחלקים 12 חלות (חלק כהן גדול: 4 או 5, או מחצה).',
    ),
    facts: {
      who: bi('Incoming & outgoing watches and Kohen Gadol', 'המשמר הנכנס, היוצא והכהן הגדול'),
      where: bi('Outer Altar (2nd pyre) & north/south court', 'המזבח החיצון וצפון/דרום העזרה'),
      rule: bi('6/6 (or 7/5 per R’ Yehudah); Kohen Gadol takes 4 or 5 (Sages), always 5 (Rabbi), or half from each watch (Rambam).', 'שש ושש (רבי יהודה: שבע וחמש); כהן גדול נוטל ארבע או חמש (חכמים), לעולם חמש (רבי) או מחצה מכל משמר (רמב״ם).'),
    },
    steps: [
      bi('Burn both golden Bazichim of frankincense after the Shabbos Musaf.', 'הקטרת שני בזיכי הלבונה אחר המוסף.'),
      bi('Divide the warm miraculous loaves between incoming and outgoing watches.', 'חלוקת החלות למשמר הנכנס והיוצא.'),
    ],
    callouts: [
      aim('sh_bb_bazich', 'Bazichim of frankincense', 'שני בזיכי הלבונה', 'gold'),
      off('sh_bb_loaves', 2.0, 0.8, 0.6, 'Twelve Lechem HaPanim loaves', 'שתים עשרה חלות הפנים', 'linen'),
    ],
    shittos: [
      shNote('bazichimPlacement', 'Compare Bazichim resting beside the loaves (Rambam) vs. atop the stacks (Rashi).', 'השוואה בין הנחת הבזיכים בצד המערכות לעל גבי החלות.'),
      shNote('lechemShape', 'Toggle open-box (Rambam) vs. rocking-boat (R’ Yochanan) loaf shape.', 'השוואה בין תיבה פרוצה לספינה רוקדת.'),
    ],
  },
  pesach_maklos: {
    headline: bi(
      'Flaying on iron hooks or shared shoulder staves; when Erev Pesach is Shabbos, the three groups wait until dark on Har HaBayis, in the Cheil and in the Azarah.',
      'הפשטה על אונקליות או מקלות על כתפי שניים; בערב פסח שחל בשבת ממתינות שלוש הכתות עד החשיכה בהר הבית, בחיל ובעזרה.',
    ),
    facts: {
      who: bi('Pilgrim Chaburos & assisting Kohanim/Levi’im', 'חבורות העולים והכהנים והלויים'),
      where: bi('Beis HaMitbachayim hooks & Azarah court', 'בית המטבחיים והעזרה'),
      rule: bi('Chagigas Arba’ah Asar on weekdays when needed; Azarah flushed clean after Group 3.', 'חגיגת ארבעה עשר בחול; הדחת העזרה אחר כת שלישית.'),
    },
    steps: [
      bi('Suspend each Pesach lamb on iron hooks or a smooth shoulder staff.', 'תליית הפסח באונקליות או מקל.'),
      bi('Wash the Azarah court thoroughly once the third group completes.', 'הדחת העזרה במים אחר הכת השלישית.'),
    ],
    callouts: [
      aim('ps_mk_staves', 'Iron hooks & smooth staves', 'אונקליות ומקלות חלקים', 'gold'),
      off('ps_mk_wash', -2.4, -0.4, 2.0, 'Flushing the Azarah stone floor', 'הדחת רצפת העזרה', 'water'),
    ],
  },
  shavuos_shtei_halechem: {
    headline: bi(
      'Two chametz loaves are waved twice with the two lambs — the only communal Shelamim (Kodshei Kodashim).',
      'שתי הלחם מונפות פעמיים עם כבשי עצרת — השלמים הציבוריים היחידים (קדשי קדשים).',
    ),
    facts: {
      who: bi('Kohen waving loaves & lambs', 'הכהן המניף את הלחם והכבשים'),
      where: bi('East of the Altar (Loaves table)', 'מזרח המזבח'),
      rule: bi('Waved live (Tenufah beChayim) and again after slaughter; eaten only by male Kohanim inside.', 'תנופה בחיים ולאחר שחיטה; נאכלים לזכרי כהונה בעזרה.'),
    },
    steps: [
      bi('Wave the two chametz loaves beside the two live lambs.', 'תנופה בחיים עם שני הכבשים.'),
      bi('Slaughter north and wave again with breast & thigh; share one loaf with Kohen Gadol.', 'שחיטה בצפון ותנופה שנייה; חלה אחת לכהן גדול.'),
    ],
    callouts: [
      aim('sv_sl_loaves', 'Two chametz loaves (7×4 tefachim)', 'שתי הלחם חמץ', 'gold'),
      off('sv_sl_lambs', -1.4, -0.2, 1.0, 'Kivsei Atzeres (Kodshei Kodashim)', 'כבשי עצרת (קדשי קדשים)', 'crimson'),
    ],
  },
  rc_musaf: {
    headline: bi(
      'Silver trumpets herald the Rosh Chodesh Musaf — including the unique Se’ir Chatas L’Hashem.',
      'חצוצרות כסף על מוסף ראש חודש — כולל שעיר חטאת לה׳.',
    ),
    facts: {
      who: bi('Two trumpeting Kohanim & Levi’im choir', 'שני כהנים בחצוצרות ומקהלת הלויים'),
      where: bi('Altar side & Duchan platform', 'אצל המזבח והדוכן'),
      rule: bi('2 bulls, 1 ram, 7 lambs & 1 goat sin offering (atonement for diminishing the moon).', 'שני פרים, איל, שבעה כבשים ושעיר חטאת לה׳.'),
    },
    steps: [
      bi('Sound the hammered silver trumpets over the Musaf burnt offerings.', 'תקיעה בחצוצרות הכסף על המוסף.'),
      bi('Sing the psalm of Rosh Chodesh; recite Hallel by custom.', 'שירת ראש חודש והלל במנהג.'),
    ],
    callouts: [
      aim('rc_ms_trumpets', 'Two silver Chatzotzros', 'שתי חצוצרות כסף', 'linen'),
      site('rc_ms_altar', 'altar', 0, 4.0, 0, 'Musaf + Se’ir Chatas L’Hashem', 'מוסף ושעיר חטאת לה׳', 'gold'),
    ],
  },
  parah_causeway: {
    headline: bi(
      'After 7-day Beis HaEven seclusion and Tevul Yom immersion, the Kohen crosses arched piers to Har HaMishchah.',
      'לאחר פרישת בית האבן וטבול יום עובר הכהן על כיפין שעל גבי כיפין להר המשחה.',
    ),
    facts: {
      who: bi('Burning Kohen, helpers, elders & pure children on doors laid across oxen with cups of stone', 'הכהן, מסעדיו, הזקנים ותינוקות על דלתות שעל גבי שוורים וכוסות של אבן בידיהם'),
      where: bi('Double-arched causeway over Nachal Kidron', 'כבש הכיפין מעל נחל קדרון'),
      rule: bi('Double arches block hidden-grave impurity; Tevul Yom refutes the Sadducees.', 'כיפין מפני קבר התהום; טבול יום לאפוקי מצדוקים.'),
    },
    steps: [
      bi('Children sit on doors laid across oxen, with cups of stone, to draw Shiloach water.', 'תינוקות יושבים על דלתות שעל גבי שוורים, וכוסות של אבן בידיהם, לשאוב מים מן השילוח.'),
      bi('Cross the arched causeway while elders walk ahead to the mount.', 'מעבר בכבש הכיפין להר המשחה.'),
    ],
    callouts: [
      aim('pa_cw_bridge', 'Arches above arches', 'כיפין על גבי כיפין', 'linen'),
      off('pa_cw_heifer', 3.0, 1.0, 0, 'Red heifer & Tevul Yom Kohen', 'הפרה האדומה והכהן', 'crimson'),
    ],
  },
  nazir_three_offerings: {
    headline: bi(
      'Pure Nazir brings 3 animals + 20 loaves; an impure Nazir restarts after 2 birds + Asham.',
      'נזיר טהור מביא שלוש בהמות ועשרים מצות; נזיר טמא מביא שני עופות ואשם.',
    ),
    facts: {
      who: bi('Completing Nazir & receiving Kohen', 'הנזיר והכהן המקבל'),
      where: bi('Azarah presentation spot', 'מקום ההגשה בעזרה'),
      rule: bi('Order: Chatas first, then Olah, then Shelamim (20 loaves: 10 Challos, 10 Rekikin).', 'חטאת, עולה ואחריה שלמים עם עשרים מצות.'),
    },
    steps: [
      bi('Present ewe lamb (Chatas), male lamb (Olah), and ram (Shelamim).', 'הבאת כבשה, כבש ואיל.'),
      bi('Bring the basket of 10 Challos & 10 Rekikin alongside the ram.', 'סל עשר חלות ועשרה רקיקים.'),
    ],
    callouts: [
      aim('nz_to_basket', '20-loaf Nazir basket', 'סל עשרים המצות', 'gold'),
      off('nz_to_ram', -1.8, 0.5, 0.8, 'Chatas, Olah & Shelamim', 'שלושת קרבנות הנזיר', 'crimson'),
    ],
  },
  nazir_hair_beneath_pot: {
    headline: bi(
      'Consecrated hair is coated with broth and burned under the Shelamim pot (Chachamim vs. R’ Meir).',
      'נותנים רוטב על שער הנזיר ומשליכים תחת הדוד (מחלוקת חכמים ורבי מאיר).',
    ),
    facts: {
      who: bi('Nazir completing his vow', 'הנזיר המגלח'),
      where: bi('Lishkas HaNezirim (SE Ezras Nashim)', 'לשכת הנזירים'),
      rule: bi('Chachamim: pure Nazir in Mikdash only; R’ Meir: all except impure outside.', 'חכמים: טהור במקדש בלבד; רבי מאיר: הכול חוץ מטמא במדינה.'),
    },
    steps: [
      bi('Shave hair after Shelamim slaughter (R’ Elazar: after Chatas).', 'תגלחת אחר שחיטת השלמים.'),
      bi('Pour broth onto the hair and cast it into the fire beneath the pot.', 'נתינת רוטב והשלכה לאש שתחת הדוד.'),
    ],
    callouts: [
      aim('nz_hp_pot', 'Shelamim cauldron & fire', 'דוד השלמים והאש', 'crimson'),
      off('nz_hp_hair', 1.4, 0.8, 0.6, 'Shaved Nazir hair & broth', 'שער הנזיר והרוטב', 'gold'),
    ],
  },
  kg_vestments: {
    headline: bi(
      'The new Kohen Gadol dons all eight Bigdei Zahav bearing the twelve tribes upon his heart.',
      'הכהן הגדול החדש לובש שמונה בגדי זהב ושמות השבטים על ליבו.',
    ),
    facts: {
      who: bi('Incoming Kohen Gadol & assisting Kohanim', 'הכהן הגדול הנכנס והכהנים'),
      where: bi('Lishkas Pinchas HaMalbish', 'לשכת פנחס המלביש'),
      rule: bi('Ordinary Kohen wears 4 garments; Kohen Gadol adds Me’il, Ephod, Choshen & Tzitz.', 'הדיוט בארבעה וכהן גדול בשמונה.'),
    },
    steps: [
      bi('Put on tunic, breeches, belt, and turban.', 'לבישת ארבעת בגדי הלבן.'),
      bi('Add Me’il with bells, Ephod, Choshen, and golden Tzitz.', 'הוספת מעיל, אפוד, חושן וציץ.'),
    ],
    callouts: [
      aim('kg_v_robe', 'Eight golden garments', 'שמונת בגדי הזהב', 'gold'),
      off('kg_v_rack', -1.8, 0.6, -0.8, 'Lishkas Pinchas wardrobe', 'ארון הבגדים', 'linen'),
    ],
    shittos: [
      shNote('meilBells', 'Compare 72 bells (Rambam) vs. 36 bells (R’ Dosa).', 'השוואה בין 72 ל־36 פעמונים.'),
      shNote('meilCut', 'Compare split Me’il (Rambam) vs. unsplit robe (Ra’avad).', 'השוואה בין מעיל חלוק לשלם.'),
      shNote('tzitzLines', 'Compare 1-line vs. 2-line Tzitz inscription.', 'השוואה בין שיטה אחת לשתי שיטין.'),
    ],
  },
  urim_letters: {
    headline: bi(
      'All 22 Hebrew letters sit on the 12 Choshen stones — bulging (Rambam) or glowing (Ramban).',
      'כל 22 האותיות חקוקות על 12 אבני החושן — בולטות (רמב״ם) או מאירות (רמב״ן).',
    ),
    facts: {
      who: bi('Kohen Gadol reading by Ruach HaKodesh', 'הכהן הגדול הקורא ברוח הקודש'),
      where: bi('Before the Aron / Shechinah (absent in Bayis Sheni)', 'לפני הארון והשכינה (חסר בבית שני)'),
      rule: bi('“Shivtei Yah” (Rambam, bulging) vs. “Shivtei Yeshurun” (Gemara/Ramban, shining).', '״שבטי יה״ בולטות (רמב״ם) לעומת ״שבטי ישורון״ מאירות (רמב״ן).'),
    },
    steps: [
      bi('Ask one national question quietly facing the Kohen Gadol.', 'שאלה אחת בלחש לצורך הציבור.'),
      bi('Read the highlighted letters and join them into the answer.', 'צירוף האותיות לתשובה ברוח הקודש.'),
    ],
    callouts: [
      aim('ur_l_grid', '12 tribe stones · 22 letters', '12 אבני החושן · 22 אותיות', 'gold'),
      off('ur_l_kg', 0, -0.4, -2.5, 'Kohen Gadol facing Shechinah', 'הכהן הגדול פניו לשכינה', 'linen'),
    ],
    shittos: [
      shNote('choshenUrimMode', 'Toggle the enlarged Choshen live between Rambam’s bulging letters and Ramban’s glowing letters.', 'החלפה חיה בין אותיות בולטות לאותיות מאירות.'),
    ],
  },
};

// ---------------------------------------------------------------------------
// Ceremony-level defaults covering every remaining stage of all 28 festivals
// so 100% of stages return rich, accurate EN + pure-HE guidance.
// ---------------------------------------------------------------------------

interface EventDefault {
  readonly who: BilingualText;
  readonly where: BilingualText;
  readonly rule: BilingualText;
  readonly shittos?: readonly AvodahShittahNote[];
  readonly accent?: AvodahCalloutSpec['accent'];
}

const EVENT_DEFAULTS: Readonly<Record<FestivalEventId, EventDefault>> = {
  sukkos: {
    who: bi('Kohanim, Levi’im, elders & joyful pilgrims', 'הכהנים, הלויים, החסידים ואנשי מעשה'),
    where: bi('Ezras Nashim, Water Gate & Outer Altar', 'עזרת הנשים, שער המים והמזבח החיצון'),
    rule: bi('“One who has not seen Simchas Beis HaSho’evah has never seen joy in his life.”', 'מי שלא ראה שמחת בית השואבה לא ראה שמחה מימיו.'),
    shittos: [shNote('sukkosAravahCircuit', 'Toggle Lulav vs. Aravah for the altar Hoshanos circuits.', 'החלפה בין לולב לערבה בהקפות.')],
    accent: 'water',
  },
  pesach: {
    who: bi('All Israel in three groups, Kohanim & Levi’im', 'כל ישראל בשלוש כיתות, כהנים ולויים'),
    where: bi('Azarah court (rows of Kohanim with gold/silver Mizrakim)', 'העזרה (שורות בזיכי זהב וכסף)'),
    rule: bi('Slaughtered 14 Nissan afternoon in three shifts while Levi’im sing Hallel.', 'נשחט בי״ד בניסן בשלוש כיתות בהלל.'),
    accent: 'crimson',
  },
  shavuos: {
    who: bi('Bikkurim pilgrims, Kohanim & Levi’im', 'עולי הביכורים, הכהנים והלויים'),
    where: bi('Pilgrim road → Ezras Kohanim & Altar', 'דרך העולים ← עזרת כהנים והמזבח'),
    rule: bi('Bikkurim open the season; Shtei HaLechem permit new wheat inside the Mikdash.', 'שתי הלחם מתירות את החדש במקדש.'),
    accent: 'gold',
  },
  hakhel: {
    who: bi('King of Israel, Kohen Gadol & every man, woman, and child', 'מלך ישראל, הכהן הגדול וכל ישראל — אנשים, נשים וטף'),
    where: bi('Wooden Bimah in Ezras Nashim (Ezras Yisrael in Bayis Sheni)', 'בימת עץ בעזרת הנשים'),
    rule: bi('Held after Shmittah at Sukkos; the king reads selected sections of Devarim.', 'במוצאי שביעית בחג הסוכות קורא המלך מן התורה.'),
    accent: 'gold',
  },
  yovel: {
    who: bi('Great Sanhedrin & all Israel', 'הסנהדרין הגדולה וכל ישראל'),
    where: bi('Lishkas HaGazis & across the Land', 'לשכת הגזית וכל ארץ ישראל'),
    rule: bi('On Yom Kippur of the 50th year, the shofar proclaims liberty and ancestral return.', 'ביום הכיפורים בשנת החמישים תוקעים בשופר לחירות והשבת אחוזה.'),
    accent: 'gold',
  },
  rosh_chodesh: {
    who: bi('Watch Kohanim, trumpeters & Levi’im', 'כהני המשמר, החצוצרות והלויים'),
    where: bi('Azarah, Duchan & Outer Altar', 'העזרה, הדוכן והמזבח החיצון'),
    rule: bi('Two silver trumpets sound over the Musaf (incl. Se’ir Chatas L’Hashem).', 'שתי חצוצרות על המוסף ושעיר חטאת לה׳.'),
    accent: 'linen',
  },
  shabbos_lechem: {
    who: bi('Incoming & outgoing watches, Kohen Gadol & Levi’im', 'המשמר הנכנס, היוצא, הכהן הגדול והלויים'),
    where: bi('Heichal Shulchan & Outer Altar', 'השולחן בהיכל והמזבח החיצון'),
    rule: bi('12 fresh loaves replace the week-old loaves simultaneously without leaving the table bare; both Bazichim burn after Musaf.', 'מחליפים שתים עשרה חלות בבת אחת כדי שלא ילין השולחן בלא לחם; הבזיכים נקטרים אחר המוסף.'),
    shittos: [
      shNote('lechemShape', 'Toggle open-box (Rambam) vs. rocking-boat (R’ Yochanan) loaf shape.', 'החלפה בין תיבה פרוצה לספינה רוקדת.'),
      shNote('bazichimPlacement', 'Compare Bazichim beside the loaves (Rambam) vs. atop the stacks (Rashi).', 'השוואה בין הבזיכים בצד המערכות לעל גביהן.'),
    ],
    accent: 'gold',
  },
  kiddush_hachodesh: {
    who: bi('Witnesses, Sanhedrin & fire-beacon messengers', 'העדים, בית הדין ושליחי המשואות'),
    where: bi('Beis Ya’azek → Har HaMishchah beacon chain', 'בית יעזק ומשואות הר המשחה'),
    rule: bi('Beis Din declares “Mekudash!”; olive/cedar beacons flash the new month to Bavel.', 'בית דין אומר ״מקודש״ והמשואות מודיעות עד בבל.'),
    accent: 'gold',
  },
  korban_haomer: {
    who: bi('Reapers, witnesses & officiating Kohen', 'הקוצרים, העדים והכהן'),
    where: bi('Barley valley → SW Altar corner', 'שדה השעורים ← קרן דרום־מערב'),
    rule: bi('Reaped with great fanfare on 16 Nissan night; permits new grain across the land.', 'נקצר במוצאי יום טוב ראשון ומתיר את החדש במדינה.'),
    accent: 'gold',
  },
  rosh_hashanah: {
    who: bi('Shofar blower, trumpeters, Levi’im & congregation', 'תוקע השופר, החצוצרות, הלויים והעם'),
    where: bi('Eastern gates & Altar', 'שערי מזרח והמזבח'),
    rule: bi('Shofar long, trumpets short — only at the Mikdash eastern gates.', 'שופר מאריך וחצוצרות מקצרות בשערי מזרח בלבד.'),
    shittos: [shNote('mikdashShofar', 'Toggle straight ibex horn (Mishnah) vs. bent ram’s horn (Rambam).', 'החלפה בין קרן יעל לאיל.')],
    accent: 'gold',
  },
  chanukas_habayis: {
    who: bi('Leadership, Kohanim, Levi’im & assembled Israel', 'ההנהגה, הכהנים, הלויים וכל ישראל'),
    where: bi('Court, Altar & Sanctuary dedication', 'העזרה, המזבח וחנוכת ההיכל'),
    rule: bi('Marks the sacred consecration and inaugural offerings of the Temple.', 'חנוכת המקדש וקרבנות הפתיחה.'),
    accent: 'gold',
  },
  tu_bav_eitzim: {
    who: bi('Wood-bringing families & Kohanim checking logs', 'המשפחות המביאות עצים וכהני לשכת העצים'),
    where: bi('Lishkas HaEtz (wood inspection chamber)', 'לשכת העצים'),
    rule: bi('Worm-free wood is sorted by Kohanim for the perpetual altar fire.', 'הכהנים מתליעים את העצים הכשרים למערכה.'),
    accent: 'gold',
  },
  chanukah_kislev: {
    who: bi('Chashmonaim Kohanim & returning worshippers', 'הכהנים החשמונאים והעם'),
    where: bi('Restored Altar & Menorah inside Heichal', 'המזבח החדש והמנורה בהיכל'),
    rule: bi('Eight days of Hallel, restored Tamid, and pure sealed oil for the Menorah.', 'שמונה ימי הלל וחידוש הדלקת המנורה בשמן טהור.'),
    shittos: [shNote('menorahEmergency', 'Compare ideal beaten gold Menorah with Hasmonean non-gold emergency Menorah.', 'השוואה בין מנורת זהב מקשה למנורת שעת הדחק.')],
    accent: 'gold',
  },
  shalosh_regalim: {
    who: bi('Pilgrims ascending from all Israel & Kohanim', 'עולי הרגל מכל ישראל והכהנים'),
    where: bi('Har HaBayis gates, Ezras Nashim & Azarah', 'שערי הר הבית, עזרת נשים והעזרה'),
    rule: bi('Ten miracles accompanied the crowds — standing packed yet bowing with room.', 'עומדים צפופים ומשתחווים רווחים.'),
    accent: 'gold',
  },
  pesach_sheni: {
    who: bi('Those unable to offer Pesach on 14 Nissan', 'טמאים ורחוקים שלא יכלו לעשות פסח ראשון'),
    where: bi('Azarah court', 'העזרה'),
    rule: bi('14 Iyar afternoon — second opportunity with matzah and maror, no chametz ban indoors.', 'י״ד באייר — הזדמנות שנייה על מצות ומרורים.'),
    accent: 'linen',
  },
  shemini_atzeres: {
    who: bi('Kohanim, Levi’im & departing pilgrims', 'הכהנים, הלויים והעולים'),
    where: bi('Outer Altar & Heichal approach', 'המזבח החיצון ומבוא ההיכל'),
    rule: bi('A single bull symbolizes intimate closeness with Israel; prayer for rain begins.', 'פר אחד בלבד וראשית תפילת הגשם.'),
    accent: 'water',
  },
  maamad_taanis: {
    who: bi('Anshei Maamad delegates representing all 24 watches', 'אנשי מעמד נציגי כל ישראל'),
    where: bi('Court viewing platform & town gatherings', 'מעמד הישראל והיישובים'),
    rule: bi('Israel reads Maaseh Bereishis and prays alongside the daily Tamid offering.', 'עומדים על קרבן התמיד וקוראים במעשה בראשית.'),
    accent: 'linen',
  },
  parah_adumah: {
    who: bi('Burning Kohen (Tevul Yom), helpers & elders', 'הכהן השורף, מסעדיו והזקנים'),
    where: bi('Double-arched causeway → Har HaMishchah', 'כבש הכיפין להר המשחה'),
    rule: bi('Prepared outside the camp facing the Heichal doorway across the low eastern wall.', 'נעשית מחוץ למחנה אל נוכח פתחו של היכל.'),
    accent: 'crimson',
  },
  taharas_hametzora: {
    who: bi('Recovering Metzora & officiating Kohen', 'המצורע והכהן המטהר'),
    where: bi('Sha’ar Nikanor (thumb/ear/toe rites) & Altar', 'שער ניקנור (בהונות) והמזבח'),
    rule: bi('Two birds, cedar, hyssop & crimson wool, then blood and seven-fold oil on day eight.', 'שתי ציפורים, עץ ארז, אזוב ושני, ומתן בהונות ביום שמיני.'),
    accent: 'water',
  },
  tiglachas_hanazir: {
    who: bi('Completing Nazir & Kohen', 'הנזיר והכהן'),
    where: bi('Lishkas HaNezirim (SE Ezras Nashim)', 'לשכת הנזירים'),
    rule: bi('Three offerings, 20 loaves, hair burned beneath pot, then Zeroa waved hand-under-hand.', 'שלושה קרבנות, עשרים מצות, שיער תחת הדוד ותנופת הזרוע.'),
    accent: 'gold',
  },
  seder_hasotah: {
    who: bi('Suspected wife, husband, Kohen & witnesses', 'הסוטה, בעלה, הכהן והעדים'),
    where: bi('Sha’ar Nikanor & Kiyor water/earth basin', 'שער ניקנור והכיור'),
    rule: bi('G-d’s Name is erased into bitter water solely to restore peace between husband and wife.', 'השם נמחה על המים לעשות שלום בין איש לאשתו.'),
    accent: 'water',
  },
  shekalim_lishkah: {
    who: bi('Herald, money-changers, Gizbarim & Kohanim', 'המכריז, השולחנים, הגזברים והכהנים'),
    where: bi('Lishkas HaTerumah & 13 Shofaros', 'לשכת התרומה ושלושה עשר השופרות'),
    rule: bi('Half-shekel collected from 1 Adar funds all communal offerings equally.', 'מחצית השקל מאחד באדר קונה את קרבנות הציבור בשווה.'),
    accent: 'gold',
  },
  sacred_craftsmen: {
    who: bi('Beis Avtinas, Beis Garmu, Chavitin makers & Pinchas', 'בית אבטינס, בית גרמו, עושי חביתין ופנחס המלביש'),
    where: bi('Respective Temple craft chambers', 'לשכות האומנים במקדש'),
    rule: bi('Each family guarded irreplaceable sacred skills: Ketores smoke, showbread, Chavitin & vestments.', 'אומנות הקטורת, לחם הפנים, החביתין ובגדי הכהונה.'),
    accent: 'gold',
  },
  kohen_gadol_investiture: {
    who: bi('New Kohen Gadol & supervising elders', 'הכהן הגדול החדש והזקנים'),
    where: bi('Lishkas Pinchas, Azarah & Altar', 'לשכת פנחס והעזרה'),
    rule: bi('Seven days in eight garments; anointed while Shemen HaMishchah existed, Merubeh Begadim after.', 'שבעה ימים בשמונה בגדים; משיחה בשמן או מרובה בגדים.'),
    shittos: [
      shNote('meilBells', 'Toggle 72 vs. 36 bells on the Me’il hem.', 'החלפה בין 72 ל־36 פעמונים.'),
      shNote('tzitzLines', 'Toggle 1-line vs. 2-line Tzitz inscription.', 'החלפה בין שיטה אחת לשתי שיטין בציץ.'),
    ],
    accent: 'gold',
  },
  sanhedrin_urim: {
    who: bi('71 Sanhedrin judges, Kohen candidate & King', 'שבעים ואחד דייני הסנהדרין, כהן ומלך'),
    where: bi('Lishkas HaGazis (unconsecrated half) & Heichal', 'חציה החול של לשכת הגזית וההיכל'),
    rule: bi('Only Davidic kings may sit in the Azarah; Urim VeTumim did not answer in Bayis Sheni.', 'אין ישיבה בעזרה אלא למלכי בית דוד; אורים ותומים חסרו בבית שני.'),
    shittos: [shNote('choshenUrimMode', 'Toggle bulging (Rambam) vs. shining (Ramban) Choshen letters.', 'החלפה בין אותיות בולטות למאירות.')],
    accent: 'gold',
  },
  mechusrei_kapparah: {
    who: bi('Yoledes, Zav, Zavah & Oleh VeYored bringers', 'היולדת, הזב, הזבה ומביאי עולה ויורד'),
    where: bi('Sha’ar Nikanor & Shofaros #3–4', 'שער ניקנור ושופרות שלוש וארבע'),
    rule: bi('Completes atonement to enter the Sanctuary and eat Kodashim.', 'גמר הכפרה לאכילת קודשים.'),
    accent: 'linen',
  },
  nesachim_chosamos: {
    who: bi('Yochanan, Achiya & officiating Kohanim', 'יוחנן, אחיה והכהנים'),
    where: bi('Seal desk, Lishkas HaShemanim & Altar', 'שולחן החותמות, לשכת השמנים והמזבח'),
    rule: bi('Exact dry/liquid measures via seals; ash removed in worn linen; whitewashed with cloth.', 'מידות בחותמות, הוצאת הדשן וסיוד במפה.'),
    accent: 'gold',
  },
  arachin_bedek_habayis: {
    who: bi('Kohen, 3/10 judges, Gizbarim & craftsmen', 'הכהן, שלושה/עשרה דיינים, הגזברים והאומנים'),
    where: bi('Valuation desk, court, secret chambers & Devir Lulin', 'שולחן הערכין, בית הדין, חשאים ותיבות הבדק'),
    rule: bi('Fixed Torah age vows, added fifth on self-redemption, and 3-sided Teivos for Devir repair.', 'ערכים קצובים, חומש ותיבות סגורות לבדק.'),
    accent: 'gold',
  },
};

function firstSentence(text: string, fallback: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return fallback;
  const match = clean.match(/^[^.!?]+[.!?]/);
  const first = (match ? match[0] : clean).trim();
  return first.length <= 135 ? first : `${first.slice(0, 128).replace(/\s+\S*$/, '')}…`;
}

function splitSteps(text: string, fallback: string): BilingualText['en'][] {
  const sentences = text.replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+["”״’)]*/g) ?? [text];
  const out = sentences.map((s) => s.trim()).filter((s) => s.length > 10);
  if (out.length >= 2) return out.slice(0, 4);
  if (out.length === 1) return [out[0]!, fallback];
  return [fallback, fallback];
}

function fallbackGuideForStage(
  guideId: GuideId,
  stage: SequenceStage | FestivalStage,
): AvodahStageGuide {
  const def = EVENT_DEFAULTS[guideId as FestivalEventId] ?? {
    who: bi('Officiating Kohanim & Levi’im', 'הכהנים והלויים העובדים'),
    where: bi('Beis HaMikdash court', 'עזרת בית המקדש'),
    rule: bi('Performed strictly according to Torah and Mishnaic order.', 'נעשה על פי סדר התורה והמשנה.'),
    accent: 'gold' as const,
  };
  const enSteps = splitSteps(stage.en.narration, 'Follow the primary halachic citations listed below.');
  const heSteps = splitSteps(stage.he.narration, 'עיינו במקורות ההלכה המפורטים מטה.');
  const count = Math.max(2, Math.min(enSteps.length, heSteps.length));
  const steps = Array.from({ length: count }, (_, i) => bi(enSteps[i] ?? enSteps[0]!, heSteps[i] ?? heSteps[0]!));
  const accent = def.accent ?? 'gold';
  return {
    headline: bi(firstSentence(stage.en.narration, stage.en.subtitle), firstSentence(stage.he.narration, stage.he.subtitle)),
    facts: {
      who: def.who,
      where: def.where,
      rule: def.rule,
    },
    steps,
    callouts: [
      aim(`${stage.id}_main`, stage.en.title, stage.he.title, accent),
      off(`${stage.id}_ctx`, 2.2, 1.3, 0.8, stage.en.subtitle, stage.he.subtitle, accent === 'gold' ? 'linen' : 'gold'),
    ],
    ...(def.shittos ? { shittos: def.shittos } : {}),
  };
}

/** Return the complete plain-language stage guide, callouts, facts, steps, and live Shittos for any stage. */
export function getAvodahStageGuide(
  guideId: GuideId,
  stageId: string,
  stage: SequenceStage | FestivalStage,
  era: TempleEraId,
  _shittah?: Readonly<ShittahOptions>,
): AvodahStageGuide {
  if (guideId === 'sukkos' && !isFestivalStagedInEra(guideId, era)) {
    const enSteps = splitSteps(stage.en.narration, 'View this ceremony in the Jerusalem Temple eras.');
    const heSteps = splitSteps(stage.he.narration, 'ניתן לצפות במעמד זה בתקופות בית המקדש בירושלים.');
    const count = Math.max(2, Math.min(enSteps.length, heSteps.length));
    return {
      headline: bi(firstSentence(stage.en.narration, stage.en.subtitle), firstSentence(stage.he.narration, stage.he.subtitle)),
      facts: {
        who: bi('Not staged in this era (Jerusalem Temple rite)', 'אינו מוצג בתקופה זו (מעמד בבית המקדש בירושלים)'),
        where: bi('Beis HaMikdash in Jerusalem (not Mishkan / Shiloh)', 'בית המקדש בירושלים (ולא במשכן ובשילה)'),
        rule: bi('Simchas Beis HaSho’evah belongs to the four Jerusalem Temple eras; Aravah and Nisuch HaMayim are Halachah LeMoshe MiSinai (Sukkah 44a).', 'שמחת בית השואבה שייכת לתקופות בית המקדש בירושלים; ערבה וניסוך המים הם הלכה למשה מסיני (סוכה מד ע״א).'),
      },
      steps: Array.from({ length: count }, (_, i) => bi(enSteps[i] ?? enSteps[0]!, heSteps[i] ?? heSteps[0]!)),
      callouts: [
        aim(`${stage.id}_main`, stage.en.title, stage.he.title, 'water'),
        off(`${stage.id}_ctx`, 2.2, 1.3, 0.8, stage.en.subtitle, stage.he.subtitle, 'linen'),
      ],
    };
  }
  const direct = STAGE_GUIDES[stageId];
  if (direct) return direct;
  const korbanKind = 'sceneState' in stage ? stage.sceneState.korbanStage : undefined;
  const korbanBase = korbanKind ? STAGE_GUIDES[korbanKind] : undefined;
  if (korbanBase) {
    const fallback = fallbackGuideForStage(guideId, stage);
    return {
      ...korbanBase,
      headline: fallback.headline,
      steps: fallback.steps,
    };
  }
  return fallbackGuideForStage(guideId, stage);
}

/** Resolve any callout anchor to a finite world-space coordinate in Temple amos. */
export function resolveCalloutAmos(
  spec: AvodahCalloutSpec,
  stage: SequenceStage | FestivalStage,
  era: TempleEraId,
  shittah: Readonly<ShittahOptions>,
): Vec3 {
  const target = stage.cameraAmos.target;
  const anchor = spec.anchor;
  if (anchor === 'cameraTarget') {
    return [target[0], target[1], target[2]];
  }
  if (anchor.kind === 'offset') {
    return [target[0] + anchor.dx, target[1] + anchor.dy, target[2] + anchor.dz];
  }
  if (anchor.kind === 'ritePlace') {
    const p = getEraRitePlaceAmos(anchor.place, era, shittah.evenHashtiyah).pos;
    return [p[0], p[1] + (anchor.dy ?? 0), p[2]];
  }
  const fs = FESTIVAL_SITES[era];
  const base: Vec3 = anchor.field === 'altar' ? fs.altar.center : fs[anchor.field];
  return [base[0] + (anchor.dx ?? 0), base[1] + (anchor.dy ?? 0), base[2] + (anchor.dz ?? 0)];
}
