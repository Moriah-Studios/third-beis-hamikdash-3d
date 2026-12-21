/**
 * Seder HaKorbanos: ten scenes of the offerings, as the Torah and the Mishnah teach them.
 *
 * This module imports only types from `sequences.ts`, which registers `KORBANOS_SEQUENCE` at load time, so there is no runtime
 * cycle. Every view is placed for each era by hand: it stays above the floor and clear of the altar, the Kevesh, the Ulam steps,
 * the Kiyor and the walls. The views reused from the daily service (`dailyCameras` in `sequences.ts`) are marked.
 */
import type { Vec3 } from './dimensions'
import { TEMPLE_ERA_MAP, type TempleEraId } from './eras'
import type { AvodahRealismMode, AvodahSequence, SequenceStage } from './sequences'
import type { TorahCitation } from './sources'

export type KorbanStageKind =
  | 'korban_olah_semichah'
  | 'korban_olah_zerikah'
  | 'korban_chatas_karnos'
  | 'korban_chatas_pnimis'
  | 'korban_hefsheit_tables'
  | 'korban_shelamim_todah'
  | 'korban_menachos'
  | 'korban_haof'
  | 'korban_asham'
  | 'korban_bechor_maaser'

/** The ten stages, in the order of the sequence. */
export const KORBAN_STAGE_KINDS: readonly KorbanStageKind[] = [
  'korban_olah_semichah',
  'korban_olah_zerikah',
  'korban_chatas_karnos',
  'korban_chatas_pnimis',
  'korban_hefsheit_tables',
  'korban_shelamim_todah',
  'korban_menachos',
  'korban_haof',
  'korban_asham',
  'korban_bechor_maaser',
]

export const isKorbanStageKind = (id: string): id is KorbanStageKind => (KORBAN_STAGE_KINDS as readonly string[]).includes(id)

/** Kodshei Kodashim are slaughtered in the north and eaten by male Kohanim in the Azarah. Kodashim Kalim anywhere and in all the city. */
export type KorbanClassification = 'kodshei_kodashim' | 'kodashim_kalim'
/**
 * How the blood is given. `two_below`: two gifts that are four, at the north-eastern and south-western corners below the red line.
 * `four_karnos_above`: on the four horns, above the red line. `inner_paroches_and_golden`: seven times toward the Paroches and on the
 * horns of the golden altar. `one_pouring`: one gift opposite the Yesod. `bird_se_above` / `bird_sw_below`: the corners of the Olas HaOf and the Chatas HaOf.
 */
export type KorbanBloodMode = 'two_below' | 'four_karnos_above' | 'inner_paroches_and_golden' | 'bird_se_above' | 'bird_sw_below' | 'one_pouring' | 'none'
/** Where the remnant of the blood (Shirayim) is poured. The southern Yesod is at the south-western corner. */
export type KorbanShirayim = 'sw_yesod' | 'west_yesod' | 'none'
/** `vessel` is a Minchah, which has no slaughter. `altar_corner` is the Melikah of a bird at the corner of the altar. */
export type KorbanSlaughterZone = 'north' | 'anywhere_azarah' | 'altar_corner' | 'vessel'

interface Bilingual { readonly en: string; readonly he: string }

/**
 * What a stage shows. `bloodMode` and `hasShirayim` describe the blood that is given in the scene itself, not the whole law of the
 * offering: the Olah of stage 1 is only slaughtered and its blood received (`none`), and its blood is given in stage 2.
 * `classification` and `slaughterZone` are the law of the offering shown.
 */
export interface KorbanStageInfo {
  readonly kind: KorbanStageKind
  readonly classification: KorbanClassification
  readonly bloodMode: KorbanBloodMode
  /** The second offering of the stage, where one stage shows two (the bird Chatas beside the bird Olah). */
  readonly secondaryBloodMode?: KorbanBloodMode
  readonly shirayim: KorbanShirayim
  readonly hasShirayim: boolean
  readonly slaughterZone: KorbanSlaughterZone
  /** What the realistic view shows, and the halachah behind it. */
  readonly realisticNote: Bilingual
  /** What the classroom view shows instead. */
  readonly classroomNote: Bilingual
}

const ashamLaw = {
  en: 'The six Ashamos are Gezeilos, Me’ilos, Shifchah Charufah, Nazir, Metzora and Taluy. Slaughter and reception are in the north. Two gifts reach four faces, below the Chut HaSikra in Bayis Sheni. Male Kohanim eat the meat in the Azarah that day and the following night, until midnight.',
  he: 'שישה אשמות הם: גזלות, מעילות, שפחה חרופה, נזיר, מצורע ותלוי. שחיטה וקבלת הדם בצפון. שתי מתנות שהן ארבע, ובבית שני למטה מחוט הסיקרא. זכרי כהונה אוכלים את הבשר בעזרה ליום ולילה עד חצות.',
}
const singleGiftLaw = {
  en: 'Bechor, Ma’aser Beheimah and Pesach each require one pouring against the wall above the Yesod. The south-east corner in Bayis Sheni had no Yesod. At the pen, the owner marks every tenth animal with a rod dipped in red ochre and declares it holy.',
  he: 'הבכור, מעשר הבהמה והפסח טעונים מתנה אחת בשפיכה על הקיר כנגד היסוד. לקרן הדרומית מזרחית בבית שני לא היה יסוד. בפתח הדיר הבעלים סוקר כל עשירי בשבט טבול בסיקרא ואומר ״הרי זה מעשר״.',
}

export const KORBAN_STAGE_INFO: Readonly<Record<KorbanStageKind, KorbanStageInfo>> = {
  korban_olah_semichah: {
    kind: 'korban_olah_semichah', classification: 'kodshei_kodashim', bloodMode: 'none', shirayim: 'none', hasShirayim: false, slaughterZone: 'north',
    classroomNote: {
      en: 'Classroom view: the slaughter is shown as one quick motion, and the blood as a small red mark in the Mizrak.',
      he: 'תצוגה לימודית: השחיטה מוצגת בתנועה אחת מהירה, והדם כסימן אדום קטן במזרק.',
    },
    realisticNote: {
      en: 'Realistic view: the slaughter cuts the windpipe and the gullet, and the Kohen catches the blood in a holy vessel as it flows, so that none of it falls to the floor.',
      he: 'תצוגה מציאותית: השחיטה חותכת את הקנה ואת הוושט, והכהן מקבל את הדם בכלי שרת בשעה שהוא יוצא, כדי שלא ייפול ממנו לרצפה.',
    },
  },
  korban_olah_zerikah: {
    kind: 'korban_olah_zerikah', classification: 'kodshei_kodashim', bloodMode: 'two_below', shirayim: 'sw_yesod', hasShirayim: true, slaughterZone: 'north',
    classroomNote: {
      en: 'Classroom view: two clean arcs show the two throws, and a highlight marks the four walls of the altar that they reach.',
      he: 'תצוגה לימודית: שתי קשתות נקיות מראות את שתי הזריקות, וסימון מאיר את ארבעת כותלי המזבח שהן מגיעות אליהם.',
    },
    realisticNote: {
      en: 'Realistic view: the blood is thrown from the bowl itself, not put on with a finger, and the remnant runs down the two holes at the south-western corner into the channel (Amah), which carries it out to Nachal Kidron.',
      he: 'תצוגה מציאותית: הדם נזרק מן הכלי עצמו ולא באצבע, והשיריים יורדים בשני הנקבים שבקרן מערבית דרומית אל האמה, ומשם יוצאים לנחל קדרון.',
    },
  },
  korban_chatas_karnos: {
    kind: 'korban_chatas_karnos', classification: 'kodshei_kodashim', bloodMode: 'four_karnos_above', shirayim: 'sw_yesod', hasShirayim: true, slaughterZone: 'north',
    classroomNote: {
      en: 'Classroom view: the four horns light up in the order of the Mishnah, with an arrow along the Sovev.',
      he: 'תצוגה לימודית: ארבע הקרנות מוארות כסדר המשנה, וחץ מראה את הדרך על הסובב.',
    },
    realisticNote: {
      en: 'Realistic view: the Kohen dips his finger in the Mizrak for each horn and walks the Sovev turning to his right, with the altar on his left.',
      he: 'תצוגה מציאותית: הכהן טובל את אצבעו במזרק לכל קרן והולך על הסובב דרך ימין, והמזבח לשמאלו.',
    },
  },
  korban_chatas_pnimis: {
    kind: 'korban_chatas_pnimis', classification: 'kodshei_kodashim', bloodMode: 'inner_paroches_and_golden', shirayim: 'west_yesod', hasShirayim: true, slaughterZone: 'north',
    classroomNote: {
      en: 'Classroom view: the seven sprinklings toward the Paroches are counted on the screen, one by one.',
      he: 'תצוגה לימודית: שבע ההזאות כלפי הפרוכת נמנות על המסך אחת אחת.',
    },
    realisticNote: {
      en: 'Realistic view: the Kohen Gadol dips his finger again for each sprinkling, then puts the blood on the four horns of the golden altar.',
      he: 'תצוגה מציאותית: הכהן הגדול טובל את אצבעו מחדש לכל הזאה, ואחר כך נותן מן הדם על ארבע קרנות מזבח הזהב.',
    },
  },
  korban_hefsheit_tables: {
    kind: 'korban_hefsheit_tables', classification: 'kodshei_kodashim', bloodMode: 'none', shirayim: 'none', hasShirayim: false, slaughterZone: 'north',
    classroomNote: {
      en: 'Classroom view: the offering is shown as clean limbs, already divided, so the order of the work is easy to follow.',
      he: 'תצוגה לימודית: הקרבן מוצג כאברים נקיים שכבר נותחו, כדי שיהיה קל לעקוב אחר סדר העבודה.',
    },
    realisticNote: {
      en: 'Realistic view: the skin is removed and the limbs are divided in the order of Mishnah Tamid, and every limb is salted before it goes on the fire.',
      he: 'תצוגה מציאותית: מפשיטים את העור ומנתחים את האברים כסדר משנת תמיד, ועל כל אבר נותנים מלח לפני שהוא עולה לאש.',
    },
  },
  korban_shelamim_todah: {
    kind: 'korban_shelamim_todah', classification: 'kodashim_kalim', bloodMode: 'two_below', shirayim: 'sw_yesod', hasShirayim: true, slaughterZone: 'anywhere_azarah',
    classroomNote: {
      en: 'Classroom view: the waving is shown as one slow motion — forward and back, up and down.',
      he: 'תצוגה לימודית: התנופה מוצגת בתנועה אחת איטית — מוליך ומביא, מעלה ומוריד.',
    },
    realisticNote: {
      en: 'Realistic view: the owner and the Kohen wave together, the Kohen’s hands beneath the owner’s, and the meat then leaves the Azarah to be eaten in Yerushalayim.',
      he: 'תצוגה מציאותית: הבעלים והכהן מניפים יחד וידי הכהן מתחת לידי הבעלים, ואחר כך הבשר יוצא מן העזרה ונאכל בירושלים.',
    },
  },
  korban_menachos: {
    kind: 'korban_menachos', classification: 'kodshei_kodashim', bloodMode: 'none', shirayim: 'none', hasShirayim: false, slaughterZone: 'vessel',
    classroomNote: {
      en: 'Classroom view: the Kometz and the frankincense are marked in colour, so the two parts burned on the altar stand apart from the rest.',
      he: 'תצוגה לימודית: הקומץ והלבונה מסומנים בצבע, כדי להבדיל בין שני החלקים המוקטרים על המזבח לבין השיריים.',
    },
    realisticNote: {
      en: 'Realistic view: the Kohen closes his three middle fingers over the flour and levels the handful with his thumb above and his little finger below.',
      he: 'תצוגה מציאותית: הכהן קומץ בשלוש אצבעותיו האמצעיות ומוחק את הקומץ באגודל מלמעלה ובאצבע הקטנה מלמטה.',
    },
  },
  korban_haof: {
    kind: 'korban_haof', classification: 'kodshei_kodashim', bloodMode: 'bird_se_above', secondaryBloodMode: 'bird_sw_below', shirayim: 'sw_yesod', hasShirayim: true, slaughterZone: 'altar_corner',
    classroomNote: {
      en: 'Classroom view: the birds are drawn simply, and two markers show the upper corner of the Olah and the lower corner of the Chatas.',
      he: 'תצוגה לימודית: העופות מצוירים בפשטות, ושני סימנים מראים את הקרן העליונה של העולה ואת הקרן התחתונה של החטאת.',
    },
    realisticNote: {
      en: 'Realistic view: the Kohen nips the neck from the back with his thumbnail, and the blood is pressed out against the stone wall of the altar.',
      he: 'תצוגה מציאותית: הכהן מולק בציפורנו ממול העורף, והדם נמצה על קיר האבן של המזבח.',
    },
  },
  korban_asham: {
    kind: 'korban_asham', classification: 'kodshei_kodashim', slaughterZone: 'north',
    bloodMode: 'two_below', shirayim: 'sw_yesod', hasShirayim: true,
    classroomNote: {
      en: 'Follow the gold marks from the northern slaughter area to the two opposite corners. ' + ashamLaw.en,
      he: 'עקבו אחר סימני הזהב ממקום השחיטה בצפון אל שתי הקרנות הנגדיות. ' + ashamLaw.he,
    },
    realisticNote: {
      en: 'Watch the owner lean both hands on the ram and the Kohen prepare the Mizrak. The silver illustrates repayment plus a fifth for Gezeilos. ' + ashamLaw.en,
      he: 'הבעלים סומך בשתי ידיו על האיל והכהן מכין את המזרק. הכסף ממחיש תשלום קרן וחומש באשם גזלות. ' + ashamLaw.he,
    },
  },
  korban_bechor_maaser: {
    kind: 'korban_bechor_maaser', classification: 'kodashim_kalim', slaughterZone: 'anywhere_azarah',
    bloodMode: 'one_pouring', shirayim: 'none', hasShirayim: false,
    classroomNote: {
      en: 'The gold arrow points to one place on the western wall. ' + singleGiftLaw.en,
      he: 'חץ הזהב מצביע על מקום אחד בקיר המערבי. ' + singleGiftLaw.he,
    },
    realisticNote: {
      en: 'Follow the single stream from the tilted Mizrak to the wall. No separate pouring of Shirayim follows. ' + singleGiftLaw.en,
      he: 'מן המזרק הנטוי יורד קילוח אחד אל הקיר. אין אחריו שפיכת שיריים נפרדת. ' + singleGiftLaw.he,
    },
  },
}

/** The note for the chosen view. The classroom view is the default (`DEFAULT_AVODAH_REALISM`). */
export function getKorbanNote(kind: KorbanStageKind, realism: AvodahRealismMode, lang: 'en' | 'he'): string {
  const info = KORBAN_STAGE_INFO[kind]
  return (realism === 'realistic' ? info.realisticNote : info.classroomNote)[lang]
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

type StageText = SequenceStage['en']
type View = SequenceStage['cameraAmos']
type StageBody = Omit<SequenceStage, 'id' | 'cameraAmos'>

const cite = (work: string, ref: string, note: string): TorahCitation => ({ work, ref, note })
const vayikra = (ref: string, note: string) => cite('Vayikra', ref, note)
const vayikraHe = (ref: string, note: string) => cite('ויקרא', ref, note)
const zevachim = (ref: string, note: string) => cite('Mishnah Zevachim', ref, note)
const zevachimHe = (ref: string, note: string) => cite('משנה זבחים', ref, note)
const middos = (ref: string, note: string) => cite('Mishnah Middos', ref, note)
const middosHe = (ref: string, note: string) => cite('משנה מדות', ref, note)
const tamid = (ref: string, note: string) => cite('Mishnah Tamid', ref, note)
const tamidHe = (ref: string, note: string) => cite('משנה תמיד', ref, note)
const menachos = (ref: string, note: string) => cite('Mishnah Menachos', ref, note)
const menachosHe = (ref: string, note: string) => cite('משנה מנחות', ref, note)

/** A complete snapshot for every stage, so that seeking never keeps the state of the stage before. */
const scene = (korbanStage: KorbanStageKind, extra: Partial<StageBody['sceneState']> = {}): StageBody['sceneState'] => ({
  lighting: 'tamid_morning',
  kohenGadolGarments: 'bigdei_zahav',
  kohenGadolSpot: 'default_heichal',
  kalpiLotteryVisible: false,
  crimsonThread: 'none',
  holyOfHoliesIncense: false,
  showBullOfferings: false,
  korbanStage,
  ...extra,
})

const STAGES: Readonly<Record<KorbanStageKind, StageBody>> = {
  korban_olah_semichah: {
    durationSec: 13, sceneState: scene('korban_olah_semichah'),
    en: {
      title: 'Olah · Semichah and slaughter in the north', subtitle: 'At the twenty-four rings, north of the altar',
      narration: 'The owner leans both his hands on the head of his Olah and confesses. The slaughter follows at once, north of the altar, as the Torah requires for Kodshei Kodashim, beside the rings set in the floor. A Kohen receives the blood in a holy Mizrak and carries it to the altar himself.',
      citations: [
        vayikra('1:3–5', 'Semichah, slaughter before Hashem, and the sons of Aharon who receive and throw the blood.'),
        vayikra('1:11', 'The Olah is slaughtered on the north side of the altar.'),
        zevachim('5:4', 'The Olah is Kodshei Kodashim: slaughtered in the north and its blood received in the north in a holy vessel.'),
        middos('3:5', 'The rings north of the altar, in rows, for the slaughter.'),
      ],
    },
    he: {
      title: 'עולה · סמיכה ושחיטה בצפון', subtitle: 'אצל עשרים וארבע הטבעות שבצפון המזבח',
      narration: 'הבעלים סומך את שתי ידיו על ראש עולתו ומתוודה. מיד אחר הסמיכה שוחטים את הבהמה בצפון המזבח, כדין קודשי קודשים, אצל הטבעות הקבועות ברצפה. כהן מקבל את הדם במזרק של שרת ומוליכו בעצמו אל המזבח.',
      citations: [
        vayikraHe('א, ג–ה', 'הסמיכה, השחיטה לפני ה׳ ובני אהרן המקבלים וזורקים את הדם.'),
        vayikraHe('א, יא', 'העולה נשחטת על ירך המזבח צפונה.'),
        zevachimHe('ה, ד', 'העולה קודשי קודשים: שחיטתה בצפון וקבלת דמה בכלי שרת בצפון.'),
        middosHe('ג, ה', 'הטבעות שבצפון המזבח, בסדרים, לשחיטה.'),
      ],
    },
  },
  korban_olah_zerikah: {
    durationSec: 13, sceneState: scene('korban_olah_zerikah'),
    en: {
      title: 'Olah and Shelamim · two gifts that are four', subtitle: 'North-east and south-west corners, below the red line',
      narration: 'From the Mizrak the Kohen throws the blood at the north-eastern corner and then at the south-western corner, below the red line (Chut HaSikra) that girds the middle of the altar. Each throw strikes the two walls that meet at its corner, so the blood reaches all four sides. The remnant is poured on the southern Yesod, at the south-western corner, and runs down through two holes into the channel (Amah) and out to Nachal Kidron.',
      citations: [
        vayikra('1:5', 'The blood is thrown round about on the altar.'),
        zevachim('5:4, 5:7', 'Olah and Shelamim: two gifts that are four.'),
        middos('3:1–2', 'The red line divides the upper and lower blood, and the two holes at the south-western corner lead to the channel and out to Nachal Kidron.'),
        tamid('4:1', 'The north-eastern corner, then the south-western, and the remnant poured on the southern Yesod.'),
      ],
    },
    he: {
      title: 'עולה ושלמים · שתי מתנות שהן ארבע', subtitle: 'קרן מזרחית צפונית וקרן מערבית דרומית, למטה מחוט הסיקרא',
      narration: 'הכהן זורק מן המזרק על קרן מזרחית צפונית ואחר כך על קרן מערבית דרומית, למטה מחוט הסיקרא החוגר את המזבח באמצעו. כל זריקה פוגעת בשני הכתלים הנפגשים בקרן, וכך הדם מגיע לארבע הרוחות. את השיריים שופכים על יסוד דרומי, בקרן מערבית דרומית, והם יורדים בשני נקבים אל האמה ויוצאים לנחל קדרון.',
      citations: [
        vayikraHe('א, ה', 'זריקת הדם על המזבח סביב.'),
        zevachimHe('ה, ד וכן ה, ז', 'עולה ושלמים: שתי מתנות שהן ארבע.'),
        middosHe('ג, א–ב', 'חוט הסיקרא מבדיל בין הדמים העליונים לתחתונים, ושני הנקבים שבקרן מערבית דרומית יורדים לאמה ויוצאים לנחל קדרון.'),
        tamidHe('ד, א', 'קרן מזרחית צפונית ואחריה מערבית דרומית, והשיריים נשפכים על יסוד דרומי.'),
      ],
    },
  },
  korban_chatas_karnos: {
    durationSec: 14, sceneState: scene('korban_chatas_karnos'),
    en: {
      title: 'Outer Chatas · four horns above the red line', subtitle: 'From the Sovev, turning to the right',
      narration: 'For the Chatas of an individual the Kohen goes up the Kevesh and turns onto the Sovev. He dips his right forefinger in the blood and puts it on each horn of the altar, above the red line: south-east, north-east, north-west and south-west, always turning to his right. He pours the remnant on the southern Yesod. The meat is eaten by male Kohanim within the curtains of the Azarah.',
      citations: [
        vayikra('4:27–31', 'The Chatas of an individual: blood on the horns of the altar of the Olah with the finger, and the rest at its base.'),
        zevachim('5:3', 'Up the Kevesh, onto the Sovev, and the order of the four horns. The meat is for male Kohanim within the curtains.'),
        middos('3:1', 'The red line divides the upper blood from the lower.'),
      ],
    },
    he: {
      title: 'חטאת חיצונה · ארבע קרנות למעלה מחוט הסיקרא', subtitle: 'מן הסובב, דרך ימין',
      narration: 'בחטאת היחיד עולה הכהן בכבש ופונה לסובב. הוא טובל אצבע ימינו בדם ונותן על כל קרן וקרן, למעלה מחוט הסיקרא: דרומית מזרחית, מזרחית צפונית, צפונית מערבית ומערבית דרומית, ופונה תמיד לימינו. את השיריים שופך על יסוד דרומי. הבשר נאכל לזכרי כהונה לפנים מן הקלעים.',
      citations: [
        vayikraHe('ד, כז–לא', 'חטאת היחיד: מן הדם באצבע על קרנות מזבח העולה, ואת השאר אל יסודו.'),
        zevachimHe('ה, ג', 'עלה בכבש ופנה לסובב, וסדר ארבע הקרנות. הבשר לזכרי כהונה לפנים מן הקלעים.'),
        middosHe('ג, א', 'חוט הסיקרא מבדיל בין הדמים העליונים לדמים התחתונים.'),
      ],
    },
  },
  korban_chatas_pnimis: {
    durationSec: 14, sceneState: scene('korban_chatas_pnimis', { lighting: 'midday', kohenGadolSpot: 'paroches_sprinkle' }),
    en: {
      title: 'Inner Chatas · within the Heichal', subtitle: 'Par Kohen Mashiach, Par He’elem Davar & Se’irei Avodah Zarah',
      narration: 'The bull of the anointed Kohen, the bull for a mistaken ruling of the Sanhedrin, and the communal idolatry goats (Se’irei Avodah Zarah) are inner offerings. The Kohen Gadol carries the blood into the Heichal, sprinkles it seven times toward the Paroches and puts it on the four horns of the golden altar. He pours the remnant on the western Yesod of the outer altar. Their flesh is carried outside the three camps and burned at Beis HaDeshen.',
      citations: [
        vayikra('4:5–7', 'Seven sprinklings toward the Paroches, the horns of the incense altar, and the rest at the base of the altar of the Olah.'),
        vayikra('4:16–18, 4:21', 'The bull of the community, and its burning outside the camp.'),
        cite('Bamidbar', '15:24–25', 'Communal idolatry offering (Se’irei Avodah Zarah).'),
        zevachim('5:2', 'The inner bulls and Se’irei Avodah Zarah: sprinkling on the Paroches and golden altar, remnant on western Yesod, burning at Beis HaDeshen.'),
      ],
    },
    he: {
      title: 'חטאת פנימית · בתוך ההיכל', subtitle: 'פר כהן משיח, פר העלם דבר ושעירי עבודה זרה',
      narration: 'פר הכהן המשיח, פר העלם דבר של ציבור ושעירי עבודה זרה הם חטאות פנימיות. הכהן הגדול מכניס את הדם להיכל, מזה ממנו שבע פעמים כלפי הפרוכת ונותן על ארבע קרנות מזבח הזהב. את השיריים הוא שופך על יסוד מערבי של המזבח החיצון. בשרם יוצא אל מחוץ לשלוש מחנות ונשרף בבית הדשן.',
      citations: [
        vayikraHe('ד, ה–ז', 'שבע הזאות כלפי הפרוכת, קרנות מזבח הקטורת, ושאר הדם אל יסוד מזבח העולה.'),
        vayikraHe('ד, טז–יח וכן ד, כא', 'פר הציבור ושריפתו מחוץ למחנה.'),
        cite('במדבר', 'טו, כד–כה', 'שעירי עבודה זרה של ציבור.'),
        zevachimHe('ה, ב', 'פרים הנשרפים ושעירי עבודה זרה: הזאה על הפרוכת ומזבח הזהב, שיריים על יסוד מערבי ושריפה בבית הדשן.'),
      ],
    },
  },
  korban_hefsheit_tables: {
    durationSec: 15, sceneState: scene('korban_hefsheit_tables'),
    en: {
      title: 'Flaying, cutting and salting', subtitle: 'Beis HaMitbachayim and the marble tables',
      narration: 'The Olah is hung on the iron hooks set in the cedar beams over the low pillars north of the altar. The Kohanim flay it and cut it into its limbs. The innards are rinsed on the eight marble tables between the pillars, and the legs are washed. The limbs are set on the marble table west of the Kevesh, salted on the lower half of the ramp, and carried up to the great fire (Ma’arachah Gedolah).',
      citations: [
        vayikra('1:6–9', 'Flaying, cutting into pieces, and washing the innards and the legs in water.'),
        vayikra('2:13', 'Salt on every offering.'),
        middos('3:5', 'The low pillars with cedar beams and iron hooks, and the marble tables between them.'),
        cite('Mishnah Shekalim', '6:4', 'Eight marble tables in Beis HaMitbachayim, and a marble table west of the Kevesh for the limbs.'),
        tamid('4:2–3', 'The order of flaying and cutting, and the salting on the lower half of the Kevesh, on its west.'),
      ],
    },
    he: {
      title: 'הפשט, ניתוח ומליחה', subtitle: 'בית המטבחיים ושולחנות השיש',
      narration: 'תולים את העולה באונקליות של ברזל הקבועות ברביעים של ארז שעל גבי העמודים הננסין שבצפון המזבח. הכהנים מפשיטים אותה ומנתחים אותה לאבריה. את הקרביים מדיחים על שמונה שולחנות של שיש שבין העמודים, ורוחצים את הכרעיים. את האברים נותנים על שולחן של שיש שבמערב הכבש, מולחים אותם מחצי הכבש ולמטה, ומעלים אותם אל המערכה הגדולה.',
      citations: [
        vayikraHe('א, ו–ט', 'הפשט, ניתוח לנתחים, ורחיצת הקרב והכרעיים במים.'),
        vayikraHe('ב, יג', 'על כל קרבנך תקריב מלח.'),
        middosHe('ג, ה', 'העמודים הננסין, רביעי הארז והאונקליות של ברזל, ושולחנות השיש שביניהם.'),
        cite('משנה שקלים', 'ו, ד', 'שמונה שולחנות של שיש בבית המטבחיים, ושולחן של שיש במערב הכבש לאברים.'),
        tamidHe('ד, ב–ג', 'סדר ההפשט והניתוח, והמליחה מחצי הכבש ולמטה במערבו.'),
      ],
    },
  },
  korban_shelamim_todah: {
    durationSec: 15, sceneState: scene('korban_shelamim_todah', { lighting: 'midday' }),
    en: {
      title: 'Shelamim and Todah · waving and the forty loaves', subtitle: 'Kodashim Kalim, slaughtered anywhere in the Azarah',
      narration: 'Shelamim and Todah are Kodashim Kalim. They may be slaughtered anywhere in the Azarah, and their blood is thrown as two gifts that are four. The owner holds the fats with the breast (Chazeh) and the right thigh (Shok), the Kohen puts his hands beneath, and together they wave them. The fats are burned on the altar, and the breast and thigh go to the Kohanim. A Todah comes with forty loaves of four kinds, ten of each: three kinds of matzah and one of chametz. The Kohen takes one loaf of each kind. The owner and his household eat the rest anywhere within the walls of Yerushalayim: a Todah for a day and a night until midnight, and Shelamim for two days and the night between. The Torah allows the Todah until dawn. Chazal set the cutoff at midnight to guard against eating it too late. Note the unique exception: the two Shavuos lambs (Zivchei Shalmei Tzibur) are the only communal Shelamim, and unlike private Shelamim they are Kodshei Kodashim — slaughtered in the north and eaten by male Kohanim inside the Azarah.',
      citations: [
        vayikra('7:11–14', 'The Todah and its loaves of matzah and chametz, and one of each for the Kohen.'),
        vayikra('7:30–34', 'The owner brings the fats with the breast in his own hands; the breast is waved, and the right thigh is for the Kohen.'),
        zevachim('5:5–7', 'Shavuos communal Shelamim as Kodshei Kodashim; private Todah and Shelamim as Kodashim Kalim.'),
        cite('Mishnah Berachos', '1:1', 'Chazal set midnight as a safeguard where the Torah permits eating until dawn.'),
        menachos('5:6, 7:1–2', 'Waving the fats, breast and thigh of Shelamim; the forty loaves of the Todah and the one of each kind for the Kohen.'),
      ],
    },
    he: {
      title: 'שלמים ותודה · תנופה וארבעים חלות', subtitle: 'קדשים קלים, שחיטתם בכל מקום בעזרה',
      narration: 'שלמים ותודה הם קדשים קלים. שחיטתם בכל מקום בעזרה, ודמם טעון שתי מתנות שהן ארבע. הבעלים אוחז את האימורים עם החזה ושוק הימין, הכהן מניח ידיו מתחת, ושניהם מניפים יחד. האימורים מוקטרים על המזבח, והחזה והשוק לכהנים. התודה באה עם ארבעים חלות מארבעה מינים, עשר מכל מין: שלושה מיני מצה ומין אחד של חמץ. הכהן נוטל חלה אחת מכל מין. את השאר אוכלים הבעלים ובני ביתם בכל העיר לפנים מחומות ירושלים: התודה ליום ולילה עד חצות, והשלמים לשני ימים ולילה אחד. מן התורה זמן אכילת התודה עד עלות השחר, וחכמים קבעו עד חצות כדי להרחיק את האדם מן העבירה. חריג יחיד: זבחי שלמי ציבור (שני כבשי עצרת) הם השלמים הציבוריים היחידים, ודינם כקדשי קדשים — נשחטים בצפון ונאכלים לזכרי כהונה בעזרה.',
      citations: [
        vayikraHe('ז, יא–יד', 'התודה, חלות המצה והחמץ, ואחד מכל קרבן לכהן.'),
        vayikraHe('ז, ל–לד', 'ידי הבעלים מביאות את החלב על החזה; החזה מונף, ושוק הימין לכהן.'),
        zevachimHe('ה, ה–ז', 'שלמי ציבור בשבועות כקדשי קדשים; תודה ושלמים כיחיד קדשים קלים.'),
        cite('משנה ברכות', 'א, א', 'עד חצות כדי להרחיק את האדם מן העבירה.'),
        menachosHe('ה, ו וכן ז, א–ב', 'תנופת האימורים, החזה והשוק של השלמים; ארבעים חלות התודה ואחת מכל מין לכהן.'),
      ],
    },
  },
  korban_menachos: {
    durationSec: 14, sceneState: scene('korban_menachos', { lighting: 'midday' }),
    en: {
      title: 'Menachos · bringing near and the handful', subtitle: 'Hagashah at the south-western corner',
      narration: 'A Minchah of fine wheat flour is mixed with olive oil in a holy vessel, and frankincense (Levonah) is put on it. The Kohen brings the vessel near to the south-western corner of the altar, opposite the edge of the horn. Then he takes a handful (Kometz) with his three middle fingers, puts it in a holy vessel and burns it on the fire with all the frankincense, and the Kohanim eat the rest inside the Azarah. The five voluntary Menachos are Soles (raw flour), Machavas (flat griddle), Marcheshes (deep pan), Ma’afeh Tannur (oven-baked Challos or Rekikin). Distinct mandatory meal offerings include Minchas Chotei (without oil or frankincense), Minchas Kohanim (wholly burned), and Minchas Nesachim accompanying animal offerings.',
      citations: [
        vayikra('2:1–13', 'The five voluntary Menachos: Soles, Machavas, Marcheshes, and oven-baked Challos/Rekikin.'),
        vayikra('5:11, 6:7–16', 'Minchas Chotei (no oil or frankincense), Minchas Kohanim (wholly burned), and eating the remainder.'),
        menachos('1:2', 'The Kometz, and a handful that is too much or too little.'),
        zevachim('6:2', 'The south-western corner serves below for the Hagashos.'),
        cite('Bavli Sotah', '14b', 'He brings it near at the south-western corner, opposite the edge of the horn.'),
        cite('Bavli Menachos', '11a', 'The three middle fingers, the thumb above and the little finger below.'),
      ],
    },
    he: {
      title: 'מנחות · הגשה וקמיצה', subtitle: 'הגשה בקרן מערבית דרומית',
      narration: 'מנחת סולת של חיטים נבללת בשמן זית בכלי שרת, ונותנים עליה לבונה. הכהן מגיש את הכלי לקרן מערבית דרומית של המזבח, כנגד חודה של קרן. אחר כך הוא קומץ בשלוש אצבעותיו האמצעיות, נותן את הקומץ בכלי שרת ומקטיר אותו על האש עם כל הלבונה, והכהנים אוכלים את השאר בעזרה. חמש מנחות הנדבה הן: סולת, מחבת, מרחשת ומאפה תנור (חלות או רקיקים). מנחות חובה נפרדות כוללות מנחת חוטא (בלא שמן ולבונה), מנחת כהנים (כליל לאש) ומנחת נסכים המלווה קרבנות בהמה.',
      citations: [
        vayikraHe('ב, א–יג', 'חמש מנחות הנדבה: סולת, מחבת, מרחשת ומאפה תנור (חלות או רקיקים).'),
        vayikraHe('ה, יא; ו, ז–טז', 'מנחת חוטא (בלא שמן ולבונה), מנחת כהנים (כליל) ואכילת השיריים.'),
        menachosHe('א, ב', 'הקומץ, וקומץ יתר או חסר.'),
        zevachimHe('ו, ב', 'הקרן המערבית הדרומית משמשת מלמטה להגשות.'),
        cite('בבלי סוטה', 'יד ע״ב', 'מגישה בקרן מערבית דרומית כנגד חודה של קרן.'),
        cite('בבלי מנחות', 'יא ע״א', 'שלוש האצבעות האמצעיות, האגודל מלמעלה והאצבע הקטנה מלמטה.'),
      ],
    },
  },
  korban_haof: {
    durationSec: 15, sceneState: scene('korban_haof', { lighting: 'midday' }),
    en: {
      title: 'Bird offerings · Melikah and draining', subtitle: 'Olah at the south-east above, Chatas at the south-west below',
      narration: 'Bird offerings are not slaughtered with a knife: the Kohen nips the neck with his thumbnail (Melikah). An Olas HaOf is offered above, at the south-eastern corner. He severs the head, drains the blood on the wall of the altar above the red line, and casts the crop with its feathers to the east, to the place of the ashes. A Chatas HaOf is offered below, at the south-western corner. He does not sever the head, sprinkles of its blood on the wall below the red line, and drains the rest onto the Yesod. Its meat is eaten by the Kohanim.',
      citations: [
        vayikra('1:14–17', 'The Olah of a bird: the head nipped off, the blood drained on the wall, and the crop cast east beside the altar to the place of the ashes.'),
        vayikra('5:7–10', 'The Chatas of a bird: nipped without severing, sprinkled on the wall, and the rest drained at the base.'),
        zevachim('6:2, 6:4–5', 'The Chatas HaOf is done below at the south-western corner; the Melikah of each bird; the Olas HaOf above at the south-eastern corner.'),
      ],
    },
    he: {
      title: 'קרבנות העוף · מליקה ומיצוי', subtitle: 'עולה בקרן דרומית מזרחית למעלה, חטאת בקרן מערבית דרומית למטה',
      narration: 'קרבנות העוף אינם נשחטים בסכין: הכהן מולק את העורף בציפורנו. עולת העוף נעשית למעלה, בקרן דרומית מזרחית. הוא מבדיל את הראש, ממצה את הדם על קיר המזבח למעלה מחוט הסיקרא, ומשליך את המוראה בנוצתה למזרח, אל מקום הדשן. חטאת העוף נעשית למטה, בקרן מערבית דרומית. אינו מבדיל את הראש, מזה מדמה על הקיר למטה מחוט הסיקרא, ושאר הדם נמצה על היסוד. בשרה נאכל לכהנים.',
      citations: [
        vayikraHe('א, יד–יז', 'עולת העוף: מליקת הראש, מיצוי הדם על הקיר, והשלכת המוראה אצל המזבח קדמה אל מקום הדשן.'),
        vayikraHe('ה, ז–י', 'חטאת העוף: מליקה בלי הבדלה, הזאה על הקיר, והנשאר נמצה אל היסוד.'),
        zevachimHe('ו, ב וכן ו, ד–ה', 'חטאת העוף נעשית למטה בקרן מערבית דרומית; מליקת כל עוף; עולת העוף למעלה בקרן דרומית מזרחית.'),
      ],
    },
  },
  korban_asham: {
    durationSec: 20, sceneState: scene('korban_asham', { lighting: 'midday' }),
    en: {
      title: 'Asham: Guilt Offering', subtitle: 'Kodshei Kodashim · Slaughter in the north',
      narration: 'The ram here is an Asham Gezeilos. The owner repays what he took and adds a fifth. ' + ashamLaw.en + ' The Kohen pours the remaining blood at the south-western Yesod.',
      citations: [
        vayikra('5:14–26', 'Restitution, the added fifth and the ram.'),
        vayikra('7:1–7', 'The place of slaughter and the portion of the Kohanim.'),
        zevachim('5:5', 'Six Ashamos, two gifts that are four and the time for eating.'),
        cite('Rambam, Ma’aseh HaKorbanos', '9:1–2', 'The order of the Asham service.'),
      ],
    },
    he: {
      title: 'אשם — קדשי קדשים', subtitle: 'שחיטה וקבלת הדם בצפון',
      narration: 'האיל שלפנינו הוא אשם גזלות. הבעלים משיב את הגזלה ומוסיף חומש. ' + ashamLaw.he + ' הכהן שופך את שיירי הדם על היסוד בקרן המערבית דרומית.',
      citations: [
        vayikraHe('ה, יד–כו', 'השבת הקרן, תוספת חומש והבאת איל.'),
        vayikraHe('ז, א–ז', 'מקום השחיטה וחלק הכהנים.'),
        zevachimHe('ה, ה', 'שישה אשמות, שתי מתנות שהן ארבע וזמן האכילה.'),
        cite('רמב״ם, הלכות מעשה הקרבנות', 'ט, א–ב', 'סדר עבודת האשם.'),
      ],
    },
  },
  korban_bechor_maaser: {
    durationSec: 21, sceneState: scene('korban_bechor_maaser', { lighting: 'midday' }),
    en: {
      title: 'Bechor & Ma’aser Beheimah: Matanah Achas', subtitle: 'Kodashim Kalim · One pouring opposite the Yesod',
      narration: '“Ha’asiri yihyeh kodesh” — the tenth shall be holy. ' + singleGiftLaw.en + ' Slaughter may take place anywhere in the Azarah. Kohanim eat the Bechor, the owner eats Ma’aser, and only the registered group eats Pesach.',
      citations: [
        cite('Bamidbar', '18:17–18', 'The blood and meat of the firstborn.'),
        vayikra('27:32', 'Every tenth animal passing under the rod is holy.'),
        zevachim('5:8', 'Three offerings share one blood application opposite the Yesod.'),
        cite('Mishnah Bechoros', '9:7', 'Counting the flock and marking the tenth with red ochre.'),
        cite('Rambam, Ma’aseh HaKorbanos', '5:17, 9:25, 10:5', 'The single pouring and who eats each offering.'),
      ],
    },
    he: {
      title: 'בכור ומעשר בהמה — מתנה אחת', subtitle: 'קדשים קלים · שפיכה כנגד היסוד',
      narration: '״העשירי יהיה קדש״. ' + singleGiftLaw.he + ' שחיטתם בכל מקום בעזרה. הבכור נאכל לכהנים, המעשר לבעלים והפסח למנוייו בלבד.',
      citations: [
        cite('במדבר', 'יח, יז–יח', 'דם הבכור ובשרו.'),
        vayikraHe('כז, לב', 'העשירי העובר תחת השבט קודש.'),
        zevachimHe('ה, ח', 'שלושה קרבנות שדמם טעון מתנה אחת כנגד היסוד.'),
        cite('משנה בכורות', 'ט, ז', 'מניין הצאן וסימון העשירי בסיקרא.'),
        cite('רמב״ם, הלכות מעשה הקרבנות', 'ה, יז וכן ט, כה וכן י, ה', 'מתנה אחת בשפיכה ומי אוכל מכל קרבן.'),
      ],
    },
  },
}

// ---------------------------------------------------------------------------
// The earlier eras
// ---------------------------------------------------------------------------
// The rings, the eight marble tables, the red line, the Sovev and the drain holes are known from the Mishnah of the Second House. The
// earlier eras keep the Torah's order and do not borrow those installations.

type StageChange = { en: Partial<StageText>; he: Partial<StageText> }
type EraChanges = Partial<Record<KorbanStageKind, StageChange>>

const birdsOnTheWall: StageChange = {
  en: {
    subtitle: 'Melikah, and draining on the wall of the altar',
    narration: 'Bird offerings are not slaughtered with a knife: the Kohen nips the head with his thumbnail. The blood of the Olas HaOf is drained on the wall of the altar, and the crop with its feathers is cast beside the altar on the east, at the place of the ashes. Of the Chatas HaOf he sprinkles of the blood on the wall of the altar, and the rest is drained at its base. The red line that divides the upper and the lower blood is known from the altar of the Second House.',
    citations: [
      vayikra('1:14–17', 'The Olah of a bird: the head nipped off, the blood drained on the wall, and the crop cast east beside the altar.'),
      vayikra('5:9', 'The Chatas of a bird: sprinkled on the wall, and the rest drained at the base.'),
    ],
  },
  he: {
    subtitle: 'מליקה ומיצוי על קיר המזבח',
    narration: 'קרבנות העוף אינם נשחטים בסכין: הכהן מולק את הראש בציפורנו. דם עולת העוף נמצה על קיר המזבח, והמוראה בנוצתה מושלכת אצל המזבח קדמה, אל מקום הדשן. מחטאת העוף הוא מזה מן הדם על קיר המזבח, והנשאר בדם נמצה אל יסודו. חוט הסיקרא המבדיל בין הדמים העליונים לתחתונים ידוע ממזבח הבית השני.',
    citations: [
      vayikraHe('א, יד–יז', 'עולת העוף: מליקת הראש, מיצוי הדם על הקיר, והשלכת המוראה אצל המזבח קדמה.'),
      vayikraHe('ה, ט', 'חטאת העוף: הזאה על הקיר, והנשאר נמצה אל היסוד.'),
    ],
  },
}

const tentChanges: EraChanges = {
  korban_olah_semichah: {
    en: {
      subtitle: 'North of the altar, at the entrance of the Ohel Moed',
      narration: 'The owner leans his hands on the head of his Olah at the entrance of the Ohel Moed, and it is slaughtered on the north side of the altar, before Hashem. The sons of Aharon receive the blood. The rings of the later Azarah are not part of the courtyard of the Mishkan.',
      citations: [vayikra('1:3–5', 'Semichah at the entrance of the Ohel Moed, and the sons of Aharon who receive the blood.'), vayikra('1:11', 'The Olah is slaughtered on the north side of the altar.')],
    },
    he: {
      subtitle: 'בצפון המזבח, פתח אוהל מועד',
      narration: 'הבעלים סומך את ידיו על ראש עולתו פתח אוהל מועד, והיא נשחטת על ירך המזבח צפונה לפני ה׳. בני אהרן מקבלים את הדם. הטבעות של העזרה המאוחרת אינן בחצר המשכן.',
      citations: [vayikraHe('א, ג–ה', 'הסמיכה פתח אוהל מועד, ובני אהרן המקבלים את הדם.'), vayikraHe('א, יא', 'העולה נשחטת על ירך המזבח צפונה.')],
    },
  },
  korban_olah_zerikah: {
    en: {
      subtitle: 'Round about the copper altar',
      narration: 'The sons of Aharon throw the blood round about on the copper altar at the entrance of the Ohel Moed. The Mishnah teaches that “round about” means two gifts that are four, at two opposite corners.',
      citations: [vayikra('1:5', 'The blood is thrown round about on the altar at the entrance of the Ohel Moed.'), zevachim('5:4', 'Two gifts that are four.')],
    },
    he: {
      subtitle: 'סביב על מזבח הנחושת',
      narration: 'בני אהרן זורקים את הדם על המזבח סביב, על מזבח הנחושת אשר פתח אוהל מועד. המשנה מלמדת ש״סביב״ הן שתי מתנות שהן ארבע, בשתי קרנות שזו כנגד זו.',
      citations: [vayikraHe('א, ה', 'זריקת הדם על המזבח סביב אשר פתח אוהל מועד.'), zevachimHe('ה, ד', 'שתי מתנות שהן ארבע.')],
    },
  },
  korban_chatas_karnos: {
    en: {
      title: 'Outer Chatas · the four horns', subtitle: 'The horns of the copper altar',
      narration: 'The Kohen takes of the blood with his finger and puts it on the horns of the copper altar, and pours the rest at its base. The Sovev and the red line of the stone altar of the later House are not shown here.',
      citations: [vayikra('4:30', 'Blood on the horns with the finger, and the rest at the base.'), cite('Shmos', '27:1–2', 'The copper altar and its horns.')],
    },
    he: {
      title: 'חטאת חיצונה · ארבע הקרנות', subtitle: 'קרנות מזבח הנחושת',
      narration: 'הכהן לוקח מן הדם באצבעו ונותן על קרנות מזבח הנחושת, ואת השאר שופך אל יסוד המזבח. הסובב וחוט הסיקרא של מזבח האבן שבבית המאוחר אינם מוצגים כאן.',
      citations: [vayikraHe('ד, ל', 'מן הדם באצבע על הקרנות, והשאר אל היסוד.'), cite('שמות', 'כז, א–ב', 'מזבח הנחושת וקרנותיו.')],
    },
  },
  korban_chatas_pnimis: {
    en: {
      title: 'Inner Chatas · within the Ohel Moed',
      narration: 'The anointed Kohen brings the blood of the bull (or communal idolatry goats, Se’irei Avodah Zarah) into the Ohel Moed. He sprinkles it seven times before Hashem, toward the Paroches of the Kodesh, and puts it on the horns of the golden incense altar. All the rest he pours at the base of the altar of the Olah at the entrance of the Ohel Moed, and the flesh is burned outside the camp at Beis HaDeshen.',
    },
    he: {
      title: 'חטאת פנימית · בתוך אוהל מועד',
      narration: 'הכהן המשיח מביא מדם הפר אל אוהל מועד, מזה ממנו שבע פעמים לפני ה׳ את פני פרוכת הקודש ונותן על קרנות מזבח קטורת הסמים. את כל הדם הוא שופך אל יסוד מזבח העולה אשר פתח אוהל מועד.',
    },
  },
  korban_hefsheit_tables: {
    en: {
      subtitle: 'Flaying, washing and arranging on the fire',
      narration: 'The Olah is flayed and cut into its pieces. Its innards and legs are washed in water, and the Kohanim arrange the pieces on the wood on the fire of the altar. Every offering is salted. The hooks and marble tables of Beis HaMitbachayim belong to the later House.',
      citations: [vayikra('1:6–9', 'Flaying, cutting, washing, and arranging the pieces on the wood.'), vayikra('2:13', 'Salt on every offering.')],
    },
    he: {
      subtitle: 'הפשט, רחיצה ועריכה על האש',
      narration: 'מפשיטים את העולה ומנתחים אותה לנתחיה. את הקרב והכרעיים רוחצים במים, והכהנים עורכים את הנתחים על העצים אשר על האש אשר על המזבח. על כל קרבן נותנים מלח. האונקליות ושולחנות השיש של בית המטבחיים שייכים לבית המאוחר.',
      citations: [vayikraHe('א, ו–ט', 'הפשט, ניתוח, רחיצה ועריכת הנתחים על העצים.'), vayikraHe('ב, יג', 'על כל קרבנך תקריב מלח.')],
    },
  },
  korban_menachos: {
    en: {
      narration: 'The Minchah of fine flour with oil and frankincense is brought before Hashem, before the altar. The Kohen takes a handful of it and burns it with all the frankincense, and Aharon and his sons eat the rest as matzah in the courtyard of the Ohel Moed.',
      citations: [vayikra('2:1–3', 'Fine flour, oil and frankincense, and the handful burned with all the frankincense.'), vayikra('6:7–9', 'Brought before the altar, and the rest eaten as matzah in the courtyard of the Ohel Moed.')],
    },
    he: {
      narration: 'מנחת הסולת עם השמן והלבונה מוגשת לפני ה׳ אל פני המזבח. הכהן קומץ ממנה מלוא קומצו ומקטיר אותו עם כל הלבונה, ואת הנותרת אוכלים אהרן ובניו מצות בחצר אוהל מועד.',
      citations: [vayikraHe('ב, א–ג', 'סולת, שמן ולבונה, והקומץ מוקטר עם כל הלבונה.'), vayikraHe('ו, ז–ט', 'הגשה אל פני המזבח, והנותרת נאכלת מצות בחצר אוהל מועד.')],
    },
  },
  korban_haof: birdsOnTheWall,
}

/** Where Kodashim Kalim are eaten: in the desert in all the camp, at Shiloh in any place within sight of it. Zevachim 14:4–6. */
const shelamimIn = (en: string, he: string, ref: string, refHe: string): StageChange => ({
  en: {
    subtitle: 'Kodashim Kalim, at the entrance of the Ohel Moed',
    narration: 'Shelamim are slaughtered at the entrance of the Ohel Moed. The owner brings the fats with the breast in his own hands, and the breast is waved before Hashem. The fats are burned, the breast and the right thigh go to the Kohanim, and a Todah comes with its loaves. The owner eats the rest ' + en + '.',
    citations: [
      vayikra('3:1–2', 'Shelamim slaughtered at the entrance of the Ohel Moed.'),
      vayikra('7:11–14, 7:30–34', 'The Todah and its loaves, the waving of the breast and the right thigh for the Kohen.'),
      zevachim(ref, 'Where Kodashim Kalim were eaten in this period.'),
    ],
  },
  he: {
    subtitle: 'קדשים קלים, פתח אוהל מועד',
    narration: 'השלמים נשחטים פתח אוהל מועד. ידי הבעלים מביאות את החלב על החזה, והחזה מונף לפני ה׳. החלב מוקטר, החזה ושוק הימין לכהנים, והתודה באה עם חלותיה. את השאר אוכלים הבעלים ' + he + '.',
    citations: [
      vayikraHe('ג, א–ב', 'השלמים נשחטים פתח אוהל מועד.'),
      vayikraHe('ז, יא–יד וכן ז, ל–לד', 'התודה וחלותיה, תנופת החזה ושוק הימין לכהן.'),
      zevachimHe(refHe, 'מקום אכילת קדשים קלים בתקופה זו.'),
    ],
  },
})

const rishonChanges: EraChanges = {
  korban_olah_semichah: {
    en: {
      subtitle: 'North of the altar, in the court of Shlomo’s House',
      narration: 'In the court of Shlomo’s House the owner leans his hands on the head of his Olah, and it is slaughtered on the north side of the altar, as the Torah requires. The rings in the floor of the Azarah are described only for the Second House.',
      citations: [vayikra('1:4', 'Semichah on the head of the Olah.'), vayikra('1:11', 'The Olah is slaughtered on the north side of the altar.')],
    },
    he: {
      subtitle: 'בצפון המזבח, בעזרת בית שלמה',
      narration: 'בעזרת בית שלמה הבעלים סומך את ידיו על ראש עולתו, והיא נשחטת בצפון המזבח כדין התורה. הטבעות שברצפת העזרה מתוארות רק בבית השני.',
      citations: [vayikraHe('א, ד', 'הסמיכה על ראש העולה.'), vayikraHe('א, יא', 'העולה נשחטת על ירך המזבח צפונה.')],
    },
  },
  korban_olah_zerikah: {
    en: {
      subtitle: 'On Shlomo’s bronze altar',
      narration: 'The Kohanim throw the blood on Shlomo’s bronze altar, twenty amos square and ten high, as two gifts that are four at two opposite corners. Where the red line ran on this altar is not recorded.',
      citations: [cite('Divrei HaYamim II', '4:1', 'The bronze altar, twenty by twenty amos and ten high.'), vayikra('1:5', 'The blood is thrown round about on the altar.'), zevachim('5:4', 'Two gifts that are four.')],
    },
    he: {
      subtitle: 'על מזבח הנחושת של שלמה',
      narration: 'הכהנים זורקים את הדם על מזבח הנחושת של שלמה, עשרים אמה על עשרים אמה וקומתו עשר, שתי מתנות שהן ארבע בשתי קרנות שזו כנגד זו. מקום חוט הסיקרא במזבח זה אינו מפורש.',
      citations: [cite('דברי הימים ב׳', 'ד, א', 'מזבח הנחושת, עשרים על עשרים אמה וקומתו עשר.'), vayikraHe('א, ה', 'זריקת הדם על המזבח סביב.'), zevachimHe('ה, ד', 'שתי מתנות שהן ארבע.')],
    },
  },
  korban_chatas_karnos: {
    en: {
      title: 'Outer Chatas · the four horns', subtitle: 'The horns of the bronze altar',
      narration: 'The Kohen puts the blood with his finger on the four horns of the bronze altar, in the order that the Mishnah gives, and pours the rest at its base. Where the red line ran on this altar is not recorded.',
      citations: [vayikra('4:30', 'Blood on the horns with the finger, and the rest at the base.'), zevachim('5:3', 'The order of the four horns.')],
    },
    he: {
      title: 'חטאת חיצונה · ארבע הקרנות', subtitle: 'קרנות מזבח הנחושת',
      narration: 'הכהן נותן מן הדם באצבעו על ארבע קרנות מזבח הנחושת, כסדר שבמשנה, ואת השאר שופך אל יסודו. מקום חוט הסיקרא במזבח זה אינו מפורש.',
      citations: [vayikraHe('ד, ל', 'מן הדם באצבע על הקרנות, והשאר אל היסוד.'), zevachimHe('ה, ג', 'סדר ארבע הקרנות.')],
    },
  },
  korban_hefsheit_tables: {
    en: {
      subtitle: 'The ten lavers of Shlomo',
      narration: 'The Olah is flayed and cut into its limbs. In Shlomo’s House the parts of the Olah are rinsed in the ten lavers on their bronze stands, and every limb is salted before it goes on the fire. The hooks and marble tables of Beis HaMitbachayim are described for the Second House.',
      citations: [vayikra('1:6–9', 'Flaying, cutting, and washing the innards and the legs.'), cite('Divrei HaYamim II', '4:6', 'Ten lavers to rinse in them the work of the Olah.'), vayikra('2:13', 'Salt on every offering.')],
    },
    he: {
      subtitle: 'עשרת הכיורות של שלמה',
      narration: 'מפשיטים את העולה ומנתחים אותה לאבריה. בבית שלמה מדיחים את מעשה העולה בעשרת הכיורות שעל המכונות, ועל כל אבר נותנים מלח לפני שהוא עולה לאש. האונקליות ושולחנות השיש של בית המטבחיים מתוארים בבית השני.',
      citations: [vayikraHe('א, ו–ט', 'הפשט, ניתוח ורחיצת הקרב והכרעיים.'), cite('דברי הימים ב׳', 'ד, ו', 'עשרה כיורות להדיח בהם את מעשה העולה.'), vayikraHe('ב, יג', 'על כל קרבנך תקריב מלח.')],
    },
  },
  korban_haof: birdsOnTheWall,
}

type EarlierEra = Exclude<TempleEraId, 'bayis_shlishi'>
const changesByEra: Readonly<Record<EarlierEra, EraChanges>> = {
  mishkan: { ...tentChanges, korban_shelamim_todah: shelamimIn('anywhere in the camp of Israel', 'בכל מחנה ישראל', '14:4', 'יד, ד') },
  shiloh: { ...tentChanges, korban_shelamim_todah: shelamimIn('in any place within sight of Shiloh', 'בכל מקום הרואה את שילה', '14:6', 'יד, ו') },
  bayis_rishon: rishonChanges,
  bayis_sheni_ezra: {},
  bayis_sheni: {},
}

const ERA_OVERVIEW: Readonly<Record<EarlierEra, Bilingual>> = {
  mishkan: {
    en: 'The copper altar in the courtyard of the Ohel Moed. The stone altar, the rings and the tables of the later House are not shown.',
    he: 'מזבח הנחושת בחצר אוהל מועד. מזבח האבן, הטבעות והשולחנות של הבית המאוחר אינם מוצגים.',
  },
  shiloh: {
    en: 'The copper altar of the Mishkan in its court at Shiloh. The stone altar, the rings and the tables of the later House are not shown.',
    he: 'מזבח הנחושת של המשכן בחצרו בשילה. מזבח האבן, הטבעות והשולחנות של הבית המאוחר אינם מוצגים.',
  },
  bayis_rishon: {
    en: 'Shlomo’s bronze altar of twenty amos, and ten lavers to rinse the Olah.',
    he: 'מזבח הנחושת של שלמה, עשרים אמה, ועשרה כיורות להדיח בהם את מעשה העולה.',
  },
  bayis_sheni_ezra: {
    en: 'The stone altar with its red line, the twenty-four rings and the eight marble tables, as the Mishnah describes the Second House.',
    he: 'מזבח האבן וחוט הסיקרא, עשרים וארבע הטבעות ושמונה שולחנות השיש, כפי שהמשנה מתארת את הבית השני.',
  },
  bayis_sheni: {
    en: 'The stone altar with its red line, the twenty-four rings and the eight marble tables, as the Mishnah describes the Second House.',
    he: 'מזבח האבן וחוט הסיקרא, עשרים וארבע הטבעות ושמונה שולחנות השיש, כפי שהמשנה מתארת את הבית השני.',
  },
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------
// Altars: Shlishi x -16..16, z -16..16, floor 4, red line 8.83, top 12.83; Kiyor (-24, 5, 16); Ulam steps x -31..-50, |z| <= 12;
// Kevesh x -8..8, z 14..46, with its two side ramps and the tables at (-18, 24) and (-18, 28).
// Sheni and Ezra: x -29..3, floor 16, red line 20.83, top 24.83; Kiyor (-35, 16, 16.5); Ulam steps x -32..-51, |z| <= 12.
// Rishon: x -23..-3, z -10..10, floor 0.06, top 10.1; the Sea (-38, 0, 46). Mishkan and Shiloh: x -61.5..-56.5, z -2.5..2.5,
// top 3.05, the ramp on the south (x -63..-55, z 2..14), the Kiyor (-80, 0, 3.8), the court x -139..-39, |z| <= 25.

const view = (pos: Vec3, target: Vec3, fov: number): View => ({ pos, target, fov })

const TENT_VIEWS: Readonly<Record<KorbanStageKind, View>> = {
  // `daily_morning_tamid_slaughter`. Framed clear of the bottom-right Temple map card.
  korban_olah_semichah: view([-64.6, 4.54, -0.2], [-57.4, 1.44, -7.4], 50),
  // From the west, past the south-western corner, clear of the ramp and of the Kiyor.
  korban_olah_zerikah: view([-67.65, 5.79, -1.77], [-61.7, 1.4, 2.2], 50),
  // From the east, north of the ramp and above its edge, onto the east face of the south-eastern horn, past the Kohen who stands south of it.
  korban_chatas_karnos: view([-51, 5.3, 1], [-56.8, 3.1, 2.2], 50),
  // Inside the tent, east of the golden altar, toward the Paroches. Between the Shulchan and the Menorah.
  korban_chatas_pnimis: view([-103.5, 4.3, -2.8], [-116, 2.4, 0], 58),
  korban_hefsheit_tables: view([-52.5, 4.6, -9], [-60, 1.2, -5.5], 50),
  // `daily_midday_korbanos`.
  korban_shelamim_todah: view([-51.87, 4.64, -15.61], [-64.1, 1.74, -14.28], 48),
  korban_menachos: view([-66.5, 4.6, -1], [-61.3, 1, 2.2], 46),
  // From the south-east of the south-eastern Kohen, who stands facing west with the dove in both hands, so that the east face of the altar shows.
  korban_haof: view([-51.2, 4.3, 7], [-55.5, 2.6, 3.5], 48),
  korban_asham: view([-65, 4.3, -4], [-59.6, 1.6, -7], 50),
  korban_bechor_maaser: view([-66, 4, 6], [-62.5, 1.6, 1.5], 50),
}

const RISHON_VIEWS: Readonly<Record<KorbanStageKind, View>> = {
  // `daily_morning_tamid_slaughter`. Framed clear of the bottom-right Temple map card and 28×28 stepped altar (z <= -14).
  korban_olah_semichah: view([-18.0, 4.56, -15.5], [-10.8, 1.46, -19.4], 50),
  korban_olah_zerikah: view([-33.0, 8.0, 20.0], [-26.5, 3.6, 13.5], 50),
  korban_chatas_karnos: view([3.6, 14.5, 17.4], [-2.2, 10.2, 11.0], 50),
  // East of the golden altar, between the rows of tables and lamps, toward the Devir.
  korban_chatas_pnimis: view([-88, 4.4, -3.4], [-104, 2.2, 0], 54),
  // The view of `rishon-mechonos` in eras.ts: the southern row of five Mechonos at z 28.
  korban_hefsheit_tables: view([-28, 9, 34], [-48, 3, 28], 55),
  // `daily_midday_korbanos`.
  korban_shelamim_todah: view([4.13, 4.66, -34.61], [-8.1, 1.76, -33.28], 48),
  korban_menachos: view([-32.5, 7.5, 19.5], [-26.4, 2.8, 13.4], 48),
  korban_haof: view([4.5, 13.8, 15.0], [-3.2, 10.6, 9.5], 50),
  korban_asham: view([-19, 4.3, -16], [-13, 1.6, -19], 50),
  korban_bechor_maaser: view([-31.5, 4.8, 18.0], [-26.6, 2.0, 13.0], 50),
}

const SHENI_VIEWS: Readonly<Record<KorbanStageKind, View>> = {
  // `daily_morning_tamid_slaughter`. Framed clear of the bottom-right Temple map card and altar north edge (z < -16.5).
  korban_olah_semichah: view([-27.6, 20.54, -17.2], [-20.4, 17.44, -23.5], 50),
  // South of the Ulam steps and east of the Kiyor, high enough to pass over the Kohen at the laver.
  korban_olah_zerikah: view([-35.68, 25.81, 24.6], [-28, 18.5, 15], 50),
  korban_chatas_karnos: view([8.5, 31.2, 21.5], [1.3, 25.4, 14.3], 50),
  // In the Heichal, east of the golden altar (x -95), toward the Paroches.
  korban_chatas_pnimis: view([-88, 26.5, -3.4], [-103, 24, 0], 54),
  // From the south-east of Beis HaMitbachayim, above the rings.
  korban_hefsheit_tables: view([-7, 23, -22], [-14, 18, -34], 50),
  // `daily_midday_korbanos`.
  korban_shelamim_todah: view([4.13, 20.64, -47.61], [-8.1, 17.74, -46.28], 48),
  korban_menachos: view([-31, 23.5, 26], [-28.6, 17.2, 15.5], 48),
  korban_haof: view([9.0, 26.2, 19.6], [1.5, 23.6, 14.5], 50),
  korban_asham: view([-28, 20.3, -19], [-20.5, 17.6, -23], 50),
  korban_bechor_maaser: view([-31, 21, 21.5], [-29, 17.6, 14], 50),
}

const SHLISHI_VIEWS: Readonly<Record<KorbanStageKind, View>> = {
  // `daily_morning_tamid_slaughter`. Framed clear of the bottom-right Temple map card and altar north edge (z < -16.5).
  korban_olah_semichah: view([-14.6, 8.5, -17.2], [-7.4, 5.4, -23.5], 50),
  // From the south-west, west of the Kevesh tables and south of the Kiyor.
  korban_olah_zerikah: view([-22.68, 9.9, 22.68], [-15, 6.2, 15], 50),
  // From the south-east, pulled back slightly so the background Kohen's mitznefes clears the top HUD bar.
  korban_chatas_karnos: view([22.2, 18.2, 22.2], [13.5, 13.0, 13.5], 52),
  // In the Heichal, east of the golden altar (x -95), toward the Paroches.
  korban_chatas_pnimis: view([-88, 14.6, -3.4], [-104, 12, 0], 54),
  // Above the rings, toward the pillars and the eight tables at z -34.
  korban_hefsheit_tables: view([4, 10.5, -22], [-1, 5.6, -34], 52),
  // `daily_midday_korbanos`.
  korban_shelamim_todah: view([17.13, 8.6, -44.61], [4.9, 5.7, -43.28], 48),
  // ~45° SE of the SW corner (clear west of the Kevesh ramp) so the Kohen's Kli Shareis, SW corner, and remnant vessel show in 3/4 view.
  korban_menachos: view([-11.5, 8.8, 25.5], [-16.8, 5.6, 16.5], 48),
  korban_haof: view([22.1, 14.5, 19.6], [14.5, 11.8, 14.5], 50),
  korban_asham: view([-15, 8.3, -19], [-7.5, 5.6, -23], 50),
  korban_bechor_maaser: view([-21, 8, 19], [-16, 5.6, 14], 50),
}

const VIEWS_BY_ERA: Readonly<Record<TempleEraId, Readonly<Record<KorbanStageKind, View>>>> = {
  mishkan: TENT_VIEWS,
  shiloh: TENT_VIEWS,
  bayis_rishon: RISHON_VIEWS,
  bayis_sheni_ezra: SHENI_VIEWS,
  bayis_sheni: SHENI_VIEWS,
  bayis_shlishi: SHLISHI_VIEWS,
}

/** The view of every stage in an era. */
export function getKorbanosCameras(era: TempleEraId): Readonly<Record<KorbanStageKind, View>> {
  return VIEWS_BY_ERA[era]
}

// ---------------------------------------------------------------------------
// The sequence
// ---------------------------------------------------------------------------

const stagesFor = (era: TempleEraId, changes: EraChanges = {}): SequenceStage[] =>
  KORBAN_STAGE_KINDS.map(id => {
    const body = STAGES[id]
    const change = changes[id]
    return {
      id, durationSec: body.durationSec, sceneState: { ...body.sceneState },
      cameraAmos: VIEWS_BY_ERA[era][id],
      en: { ...body.en, ...change?.en },
      he: { ...body.he, ...change?.he },
    }
  })

/** The ten stages as they are shown in the Third Beis HaMikdash. */
export const KORBANOS_SEQUENCE: AvodahSequence = {
  id: 'korbanos',
  en: {
    title: 'Order of the Offerings (Seder HaKorbanos)',
    subtitle: 'Olah, Chatas, Shelamim, Menachos, birds, Asham, Bechor and Ma’aser',
    overview: 'Ten scenes follow the offerings as the Torah and the Mishnah teach them: where each is slaughtered, how its blood is given, and who eats it. Choose the classroom view or the realistic view of the same halachos.',
  },
  he: {
    title: 'סדר הקרבנות',
    subtitle: 'עולה, חטאת, שלמים, מנחות, קרבנות העוף, אשם, בכור ומעשר',
    overview: 'עשרה מעמדים מלווים את הקרבנות כפי שמלמדות התורה והמשנה: היכן כל קרבן נשחט, כיצד ניתן דמו ומי אוכל אותו. אפשר לבחור תצוגה לימודית או תצוגה מציאותית של אותן הלכות.',
  },
  stages: stagesFor('bayis_shlishi'),
}

const eraSequences = new Map<TempleEraId, AvodahSequence>()

/** The sequence for an era, with its views and with the text of the earlier eras. */
export function getKorbanosSequenceForEra(era: TempleEraId): AvodahSequence {
  if (era === 'bayis_shlishi') return KORBANOS_SEQUENCE
  const cached = eraSequences.get(era)
  if (cached) return cached
  const temple = TEMPLE_ERA_MAP[era]
  const sequence: AvodahSequence = {
    ...KORBANOS_SEQUENCE,
    en: { ...KORBANOS_SEQUENCE.en, overview: temple.en.name + ' · ' + ERA_OVERVIEW[era].en },
    he: { ...KORBANOS_SEQUENCE.he, overview: temple.he.name + ' · ' + ERA_OVERVIEW[era].he },
    stages: stagesFor(era, changesByEra[era]),
  }
  eraSequences.set(era, sequence)
  return sequence
}
