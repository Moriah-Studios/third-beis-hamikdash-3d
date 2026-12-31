/**
 * Seder HaKorbanos: ten scenes of the offerings, as the Torah and the Mishnah teach them.
 *
 * This module imports only types from `sequences.ts`, which registers `KORBANOS_SEQUENCE` at load time, so there is no runtime
 * cycle. Every view is placed for each era by hand: it stays above the floor and clear of the altar, the Kevesh, the Ulam steps,
 * the Kiyor and the walls. The views reused from the daily service (`dailyCameras` in `sequences.ts`) are marked.
 */
import type { Vec3 } from './dimensions'
import { TEMPLE_ERA_MAP, type TempleEraId } from './eras'
import type { AvodahRealismMode, AvodahSequence, IndividualKorbanSequenceId, SequenceStage } from './sequences'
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

/**
 * The free floor of the court of the Kohanim east of the altar, on the level of the court, for each era: the place of the Tenufah
 * (Menachos 5:6; Rambam, Ma'aseh HaKorbanos 9:6), of the table where the Kohanim eat, and of the Kodashim Kalim beside them.
 */
export const KORBAN_EAST_AMOS: Readonly<Record<TempleEraId, Vec3>> = {
  mishkan: [-49.6, 0.04, -7],
  shiloh: [-49.6, 0.06, -7],
  givon: [-49.6, 0.04, -7],
  bayis_rishon: [7.9, 0.06, -7],
  bayis_sheni_ezra: [8.9, 16.04, -7],
  bayis_sheni: [8.9, 16.04, -7],
  bayis_shlishi: [24.4, 4, -7],
}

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
  en: 'The six Ashamos are Gezeilos, Me’ilos, Shifchah Charufah, Nazir, Metzora and Taluy. Slaughter and reception are in the north. Two gifts reach the four faces of the altar, on its lower half. Male Kohanim eat the meat within the curtains that day and the following night, until midnight.',
  he: 'שישה אשמות הם: גזלות, מעילות, שפחה חרופה, נזיר, מצורע ותלוי. שחיטה וקבלת הדם בצפון. שתי מתנות שהן ארבע, בחציו התחתון של המזבח. זכרי כהונה אוכלים את הבשר לפנים מן הקלעים ליום ולילה עד חצות.',
}
/** Of the altar of the Second House only (Middos 3:1). */
const noYesodInTheSouthEast = {
  en: 'The south-eastern corner of the altar of the Second House had no Yesod.',
  he: 'לקרן הדרומית מזרחית של מזבח הבית השני לא היה יסוד.',
}
const singleGiftLaw = {
  en: 'Bechor, Ma’aser Beheimah and Pesach each require one pouring against the wall above the Yesod. At the pen, the owner marks every tenth animal with a rod dipped in red ochre and declares it holy.',
  he: 'הבכור, מעשר הבהמה והפסח טעונים מתנה אחת בשפיכה על הקיר כנגד היסוד. בפתח הדיר הבעלים סוקר כל עשירי בשבט טבול בסיקרא ואומר ״הרי זה מעשר״.',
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
      en: 'Realistic view: the blood is thrown from the bowl itself, not put on with a finger, and the remnant is poured at the base of the altar.',
      he: 'תצוגה מציאותית: הדם נזרק מן הכלי עצמו ולא באצבע, והשיריים נשפכים אל יסוד המזבח.',
    },
  },
  korban_chatas_karnos: {
    kind: 'korban_chatas_karnos', classification: 'kodshei_kodashim', bloodMode: 'four_karnos_above', shirayim: 'sw_yesod', hasShirayim: true, slaughterZone: 'north',
    classroomNote: {
      en: 'Classroom view: the four horns light up in the order of the Mishnah, and an arrow shows the way round the altar.',
      he: 'תצוגה לימודית: ארבע הקרנות מוארות כסדר המשנה, וחץ מראה את הדרך סביב המזבח.',
    },
    realisticNote: {
      en: 'Realistic view: the Kohen dips his finger in the Mizrak for each horn and goes round turning to his right, with the altar on his left.',
      he: 'תצוגה מציאותית: הכהן טובל את אצבעו במזרק לכל קרן ומקיף דרך ימין, והמזבח לשמאלו.',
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
      en: 'Realistic view: the flaying (Hefsheit), the cutting joint by joint (Nituach), the washing of the innards and the legs, the salting, and the Kohanim who carry the limbs up to the great fire (Ma’arachah Gedolah).',
      he: 'תצוגה מציאותית: ההפשט, הניתוח לאברים, רחיצת הקרב והכרעיים, המליחה, והכהנים המעלים את האברים אל המערכה הגדולה.',
    },
  },
  korban_shelamim_todah: {
    kind: 'korban_shelamim_todah', classification: 'kodashim_kalim', bloodMode: 'two_below', shirayim: 'sw_yesod', hasShirayim: true, slaughterZone: 'anywhere_azarah',
    classroomNote: {
      en: 'Classroom view: the waving is shown as one slow motion — forward and back, up and down.',
      he: 'תצוגה לימודית: התנופה מוצגת בתנועה אחת איטית — מוליך ומביא, מעלה ומוריד.',
    },
    realisticNote: {
      en: 'Realistic view: the owner and the Kohen wave together, the Kohen’s hands beneath the owner’s. The owner and his household then eat the meat.',
      he: 'תצוגה מציאותית: הבעלים והכהן מניפים יחד וידי הכהן מתחת לידי הבעלים. אחר כך אוכלים הבעלים ובני ביתם את הבשר.',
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
      en: 'Realistic view: the Kohen nips the neck from the back with his thumbnail, and the blood is pressed out against the wall of the altar.',
      he: 'תצוגה מציאותית: הכהן מולק בציפורנו ממול העורף, והדם נמצה על קיר המזבח.',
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
      narration: 'The ram here is an Asham Gezeilos. The owner repays what he took and adds a fifth. ' + ashamLaw.en + ' The Kohen pours the remaining blood at the base (Yesod) of the altar, at the south-western corner.',
      citations: [
        vayikra('5:14–26', 'Restitution, the added fifth and the ram.'),
        vayikra('7:1–7', 'The place of slaughter and the portion of the Kohanim.'),
        zevachim('5:5', 'Six Ashamos, two gifts that are four and the time for eating.'),
        cite('Rambam, Ma’aseh HaKorbanos', '9:1–2', 'The order of the Asham service.'),
      ],
    },
    he: {
      title: 'אשם — קדשי קדשים', subtitle: 'שחיטה וקבלת הדם בצפון',
      narration: 'האיל שלפנינו הוא אשם גזלות. הבעלים משיב את הגזלה ומוסיף חומש. ' + ashamLaw.he + ' הכהן שופך את שיירי הדם אל יסוד המזבח, בקרן מערבית דרומית.',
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
      narration: '“Ha’asiri yihyeh kodesh” — the tenth shall be holy. ' + singleGiftLaw.en + ' ' + noYesodInTheSouthEast.en + ' Slaughter may take place anywhere in the Azarah. Kohanim eat the Bechor, the owner eats Ma’aser, and only the registered group eats Pesach.',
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
      narration: '״העשירי יהיה קדש״. ' + singleGiftLaw.he + ' ' + noYesodInTheSouthEast.he + ' שחיטתם בכל מקום בעזרה. הבכור נאכל לכהנים, המעשר לבעלים והפסח למנוייו בלבד.',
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
// The rings, the hooks, the marble tables, the red line, the Sovev and the drain holes are known from the Mishnah of the Second House. The
// earlier eras keep the Torah's order, in words that fit their own altar and court, and do not borrow those installations.

type StageChange = { en: Partial<StageText>; he: Partial<StageText> }
type EraChanges = Partial<Record<KorbanStageKind, StageChange>>
const shmos = (ref: string, note: string) => cite('Shmos', ref, note)
const shmosHe = (ref: string, note: string) => cite('שמות', ref, note)
const divreiHaYamim = (ref: string, note: string) => cite('Divrei HaYamim II', ref, note)
const divreiHaYamimHe = (ref: string, note: string) => cite('דברי הימים ב׳', ref, note)

/** The words that differ between the tents and the First House, for texts that are otherwise the same. */
interface EraWords {
  /** The court, after `in`. The Hebrew carries its own prefix. */
  readonly court: Bilingual
  readonly altar: Bilingual
  /** Where the lower and the upper blood are given. */
  readonly below: Bilingual
  readonly above: Bilingual
  /** Where that division is learned from. */
  readonly division: { readonly en: TorahCitation; readonly he: TorahCitation }
}

// The grating reached to the middle of the altar: from it Chazal learn the division between the upper and the lower blood. Zevachim 53a.
const TENT_WORDS: EraWords = {
  court: { en: 'the courtyard of the Ohel Moed', he: 'בחצר אוהל מועד' },
  altar: { en: 'the copper altar', he: 'מזבח הנחושת' },
  below: { en: 'below the middle of the altar, which the copper grating marks', he: 'למטה מחצי המזבח, שהמכבר מסמנו' },
  above: { en: 'above the middle of the altar, which the copper grating marks', he: 'למעלה מחצי המזבח, שהמכבר מסמנו' },
  division: {
    en: cite('Shmos 27:5; Bavli Zevachim', '53a', 'The grating reaches to the middle of the altar: the Torah made it the partition between the upper and the lower blood.'),
    he: cite('שמות כז, ה; בבלי זבחים', 'נג ע״א', '״והיתה הרשת עד חצי המזבח״: התורה נתנה מחיצה להבדיל בין דמים העליונים לדמים התחתונים.'),
  },
}
const RISHON_WORDS: EraWords = {
  court: { en: 'the Azarah', he: 'בעזרה' },
  altar: { en: 'Shlomo’s bronze altar', he: 'מזבח הנחושת של שלמה' },
  below: { en: 'below the middle of the altar', he: 'למטה מחצי המזבח' },
  above: { en: 'above the middle of the altar', he: 'למעלה מחצי המזבח' },
  division: {
    en: cite('Bavli Zevachim', '53a', 'The Torah divides the upper from the lower blood at the middle of the altar, as the grating did on the altar of Moshe.'),
    he: cite('בבלי זבחים', 'נג ע״א', 'התורה הבדילה בין דמים העליונים לדמים התחתונים בחצי המזבח, כמכבר שבמזבח משה.'),
  },
}

const birdsOnTheWall = (w: EraWords): StageChange => ({
  en: {
    subtitle: 'Melikah, and draining on the wall of the altar',
    narration: `Bird offerings are not slaughtered with a knife: the Kohen nips the head with his thumbnail. The blood of the Olas HaOf is drained on the wall ${w.above.en}, and the crop with its feathers is cast beside the altar on the east, at the place of the ashes. Of the Chatas HaOf he sprinkles of the blood on the wall ${w.below.en}, and the rest is drained at its base.`,
    citations: [
      vayikra('1:14–17', 'The Olah of a bird: the head nipped off, the blood drained on the wall, and the crop cast east beside the altar.'),
      vayikra('5:9', 'The Chatas of a bird: sprinkled on the wall, and the rest drained at the base.'),
      w.division.en,
    ],
  },
  he: {
    subtitle: 'מליקה ומיצוי על קיר המזבח',
    narration: `קרבנות העוף אינם נשחטים בסכין: הכהן מולק את הראש בציפורנו. דם עולת העוף נמצה על הקיר ${w.above.he}, והמוראה בנוצתה מושלכת אצל המזבח קדמה, אל מקום הדשן. מחטאת העוף הוא מזה מן הדם על הקיר ${w.below.he}, והנשאר בדם נמצה אל יסודו.`,
    citations: [
      vayikraHe('א, יד–יז', 'עולת העוף: מליקת הראש, מיצוי הדם על הקיר, והשלכת המוראה אצל המזבח קדמה.'),
      vayikraHe('ה, ט', 'חטאת העוף: הזאה על הקיר, והנשאר נמצה אל היסוד.'),
      w.division.he,
    ],
  },
})

const tentChanges: EraChanges = {
  korban_olah_semichah: {
    en: {
      subtitle: 'North of the altar, at the entrance of the Ohel Moed',
      narration: 'The owner leans his hands on the head of his Olah at the entrance of the Ohel Moed, and it is slaughtered on the north side of the altar, before Hashem. The sons of Aharon receive the blood in a holy vessel.',
      citations: [vayikra('1:3–5', 'Semichah at the entrance of the Ohel Moed, and the sons of Aharon who receive the blood.'), vayikra('1:11', 'The Olah is slaughtered on the north side of the altar.')],
    },
    he: {
      subtitle: 'בצפון המזבח, פתח אוהל מועד',
      narration: 'הבעלים סומך את ידיו על ראש עולתו פתח אוהל מועד, והיא נשחטת על ירך המזבח צפונה לפני ה׳. בני אהרן מקבלים את הדם בכלי שרת.',
      citations: [vayikraHe('א, ג–ה', 'הסמיכה פתח אוהל מועד, ובני אהרן המקבלים את הדם.'), vayikraHe('א, יא', 'העולה נשחטת על ירך המזבח צפונה.')],
    },
  },
  korban_olah_zerikah: {
    en: {
      subtitle: 'Round about the copper altar',
      narration: `The sons of Aharon throw the blood round about on the copper altar at the entrance of the Ohel Moed. The Mishnah teaches that “round about” means two gifts that are four, at two opposite corners. The blood of the Olah is given ${TENT_WORDS.below.en}.`,
      citations: [vayikra('1:5', 'The blood is thrown round about on the altar at the entrance of the Ohel Moed.'), zevachim('5:4', 'Two gifts that are four.'), TENT_WORDS.division.en],
    },
    he: {
      subtitle: 'סביב על מזבח הנחושת',
      narration: `בני אהרן זורקים את הדם על המזבח סביב, על מזבח הנחושת אשר פתח אוהל מועד. המשנה מלמדת ש״סביב״ הן שתי מתנות שהן ארבע, בשתי קרנות שזו כנגד זו. דם העולה ניתן ${TENT_WORDS.below.he}.`,
      citations: [vayikraHe('א, ה', 'זריקת הדם על המזבח סביב אשר פתח אוהל מועד.'), zevachimHe('ה, ד', 'שתי מתנות שהן ארבע.'), TENT_WORDS.division.he],
    },
  },
  korban_chatas_karnos: {
    en: {
      title: 'Outer Chatas · the four horns', subtitle: 'The horns of the copper altar',
      narration: `The Kohen takes of the blood with his finger and puts it on the horns of the copper altar, ${TENT_WORDS.above.en}, and pours the rest at its base.`,
      citations: [vayikra('4:30', 'Blood on the horns with the finger, and the rest at the base.'), shmos('27:1–2', 'The copper altar and its horns.'), TENT_WORDS.division.en],
    },
    he: {
      title: 'חטאת חיצונה · ארבע הקרנות', subtitle: 'קרנות מזבח הנחושת',
      narration: `הכהן לוקח מן הדם באצבעו ונותן על קרנות מזבח הנחושת, ${TENT_WORDS.above.he}, ואת השאר שופך אל יסוד המזבח.`,
      citations: [vayikraHe('ד, ל', 'מן הדם באצבע על הקרנות, והשאר אל היסוד.'), shmosHe('כז, א–ב', 'מזבח הנחושת וקרנותיו.'), TENT_WORDS.division.he],
    },
  },
  korban_chatas_pnimis: {
    en: {
      title: 'Inner Chatas · within the Ohel Moed',
      narration: 'The anointed Kohen brings the blood of the bull (or communal idolatry goats, Se’irei Avodah Zarah) into the Ohel Moed. He sprinkles it seven times before Hashem, toward the Paroches of the Kodesh, and puts it on the horns of the golden incense altar. All the rest he pours at the base of the altar of the Olah at the entrance of the Ohel Moed, and the flesh is burned outside the camp, at the place of the ashes.',
      citations: [
        vayikra('4:5–7', 'Seven sprinklings toward the Paroches, the horns of the incense altar, and the rest at the base of the altar of the Olah.'),
        vayikra('4:12, 4:21', 'The flesh is burned outside the camp, where the ashes are poured out.'),
        cite('Bamidbar', '15:24–25', 'The goats of the community for avodah zarah.'),
        zevachim('5:2', 'The inner Chatas: sprinkling toward the Paroches and on the golden altar, and the rest on the western base of the outer altar.'),
      ],
    },
    he: {
      title: 'חטאת פנימית · בתוך אוהל מועד',
      narration: 'הכהן המשיח מביא מדם הפר (או מדם שעירי עבודה זרה של ציבור) אל אוהל מועד, מזה ממנו שבע פעמים לפני ה׳ את פני פרוכת הקודש ונותן על קרנות מזבח קטורת הסמים. את כל הדם הנותר הוא שופך אל יסוד מזבח העולה אשר פתח אוהל מועד, והבשר נשרף מחוץ למחנה, אל שפך הדשן.',
      citations: [
        vayikraHe('ד, ה–ז', 'שבע הזאות כלפי הפרוכת, קרנות מזבח הקטורת, ושאר הדם אל יסוד מזבח העולה.'),
        vayikraHe('ד, יב וכן ד, כא', 'הבשר נשרף מחוץ למחנה, אל שפך הדשן.'),
        cite('במדבר', 'טו, כד–כה', 'שעירי עבודה זרה של ציבור.'),
        zevachimHe('ה, ב', 'חטאות הפנימיות: הזאה על הפרוכת ועל מזבח הזהב, והשיריים על יסוד מערבי של מזבח החיצון.'),
      ],
    },
  },
  korban_hefsheit_tables: {
    en: {
      subtitle: 'Flaying, washing and arranging on the fire',
      narration: 'The Olah is flayed and cut into its pieces. Its innards and legs are washed in water, and the Kohanim arrange the pieces on the wood on the fire of the altar. Every offering is salted.',
      citations: [vayikra('1:6–9', 'Flaying, cutting, washing, and arranging the pieces on the wood.'), vayikra('2:13', 'Salt on every offering.')],
    },
    he: {
      subtitle: 'הפשט, רחיצה ועריכה על האש',
      narration: 'מפשיטים את העולה ומנתחים אותה לנתחיה. את הקרב והכרעיים רוחצים במים, והכהנים עורכים את הנתחים על העצים אשר על האש אשר על המזבח. על כל קרבן נותנים מלח.',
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
  korban_haof: birdsOnTheWall(TENT_WORDS),
  korban_bechor_maaser: {
    en: { narration: '“Ha’asiri yihyeh kodesh” — the tenth shall be holy. ' + singleGiftLaw.en + ' Slaughter may take place anywhere in the courtyard of the Ohel Moed. Kohanim eat the Bechor, the owner eats Ma’aser, and only the registered group eats Pesach.' },
    he: { narration: '״העשירי יהיה קדש״. ' + singleGiftLaw.he + ' שחיטתם בכל מקום בחצר אוהל מועד. הבכור נאכל לכהנים, המעשר לבעלים והפסח למנוייו בלבד.' },
  },
}

type EarlierEra = Exclude<TempleEraId, 'bayis_shlishi'>
type TentEra = 'mishkan' | 'shiloh' | 'givon'
/** Where Kodashim Kalim are eaten: in the desert in all the camp, at Shiloh within sight of it, and in the days of Nov and Givon in every town. Zevachim 14:4–7. */
const TENT_EATING: Readonly<Record<TentEra, Bilingual & { readonly ref: string; readonly refHe: string }>> = {
  mishkan: { en: 'anywhere in the camp of Israel', he: 'בכל מחנה ישראל', ref: '14:4', refHe: 'יד, ד' },
  shiloh: { en: 'in any place within sight of Shiloh', he: 'בכל מקום הרואה את שילה', ref: '14:6', refHe: 'יד, ו' },
  givon: { en: 'in any town of Israel', he: 'בכל ערי ישראל', ref: '14:7', refHe: 'יד, ז' },
}

const shelamimIn = (era: TentEra): StageChange => {
  const eaten = TENT_EATING[era]
  return {
    en: {
      subtitle: 'Kodashim Kalim, at the entrance of the Ohel Moed',
      narration: 'Shelamim are slaughtered at the entrance of the Ohel Moed. The owner brings the fats with the breast in his own hands, and the breast is waved before Hashem. The fats are burned, the breast and the right thigh go to the Kohanim, and a Todah comes with its loaves. The owner eats the rest ' + eaten.en + '.',
      citations: [
        vayikra('3:1–2', 'Shelamim slaughtered at the entrance of the Ohel Moed.'),
        vayikra('7:11–14, 7:30–34', 'The Todah and its loaves, the waving of the breast and the right thigh for the Kohen.'),
        zevachim(eaten.ref, 'Where Kodashim Kalim were eaten in this period.'),
      ],
    },
    he: {
      subtitle: 'קדשים קלים, פתח אוהל מועד',
      narration: 'השלמים נשחטים פתח אוהל מועד. ידי הבעלים מביאות את החלב על החזה, והחזה מונף לפני ה׳. החלב מוקטר, החזה ושוק הימין לכהנים, והתודה באה עם חלותיה. את השאר אוכלים הבעלים ' + eaten.he + '.',
      citations: [
        vayikraHe('ג, א–ב', 'השלמים נשחטים פתח אוהל מועד.'),
        vayikraHe('ז, יא–יד וכן ז, ל–לד', 'התודה וחלותיה, תנופת החזה ושוק הימין לכהן.'),
        zevachimHe(eaten.refHe, 'מקום אכילת קדשים קלים בתקופה זו.'),
      ],
    },
  }
}

const rishonChanges: EraChanges = {
  korban_olah_semichah: {
    en: {
      subtitle: 'North of the altar, in the court of Shlomo’s House',
      narration: 'In the court of Shlomo’s House the owner leans his hands on the head of his Olah, and it is slaughtered on the north side of the altar, as the Torah requires. A Kohen receives the blood in a holy Mizrak.',
      citations: [vayikra('1:4', 'Semichah on the head of the Olah.'), vayikra('1:11', 'The Olah is slaughtered on the north side of the altar.')],
    },
    he: {
      subtitle: 'בצפון המזבח, בעזרת בית שלמה',
      narration: 'בעזרת בית שלמה הבעלים סומך את ידיו על ראש עולתו, והיא נשחטת בצפון המזבח כדין התורה. כהן מקבל את הדם במזרק של שרת.',
      citations: [vayikraHe('א, ד', 'הסמיכה על ראש העולה.'), vayikraHe('א, יא', 'העולה נשחטת על ירך המזבח צפונה.')],
    },
  },
  korban_olah_zerikah: {
    en: {
      subtitle: 'On Shlomo’s bronze altar',
      narration: `The Kohanim throw the blood on Shlomo’s bronze altar, twenty amos square and ten high, as two gifts that are four at two opposite corners. The blood of Olah and Shelamim is given ${RISHON_WORDS.below.en}.`,
      citations: [divreiHaYamim('4:1', 'The bronze altar, twenty by twenty amos and ten high.'), vayikra('1:5', 'The blood is thrown round about on the altar.'), zevachim('5:4', 'Two gifts that are four.'), RISHON_WORDS.division.en],
    },
    he: {
      subtitle: 'על מזבח הנחושת של שלמה',
      narration: `הכהנים זורקים את הדם על מזבח הנחושת של שלמה, עשרים אמה על עשרים אמה וקומתו עשר, שתי מתנות שהן ארבע בשתי קרנות שזו כנגד זו. דם העולה והשלמים ניתן ${RISHON_WORDS.below.he}.`,
      citations: [divreiHaYamimHe('ד, א', 'מזבח הנחושת, עשרים על עשרים אמה וקומתו עשר.'), vayikraHe('א, ה', 'זריקת הדם על המזבח סביב.'), zevachimHe('ה, ד', 'שתי מתנות שהן ארבע.'), RISHON_WORDS.division.he],
    },
  },
  korban_chatas_karnos: {
    en: {
      title: 'Outer Chatas · the four horns', subtitle: 'The horns of the bronze altar',
      narration: `The Kohen puts the blood with his finger on the four horns of the bronze altar, ${RISHON_WORDS.above.en}, in the order that the Mishnah gives, and pours the rest at its base.`,
      citations: [vayikra('4:30', 'Blood on the horns with the finger, and the rest at the base.'), zevachim('5:3', 'The order of the four horns.'), RISHON_WORDS.division.en],
    },
    he: {
      title: 'חטאת חיצונה · ארבע הקרנות', subtitle: 'קרנות מזבח הנחושת',
      narration: `הכהן נותן מן הדם באצבעו על ארבע קרנות מזבח הנחושת, ${RISHON_WORDS.above.he}, כסדר שבמשנה, ואת השאר שופך אל יסודו.`,
      citations: [vayikraHe('ד, ל', 'מן הדם באצבע על הקרנות, והשאר אל היסוד.'), zevachimHe('ה, ג', 'סדר ארבע הקרנות.'), RISHON_WORDS.division.he],
    },
  },
  korban_hefsheit_tables: {
    en: {
      subtitle: 'The ten lavers of Shlomo',
      narration: 'The Olah is flayed and cut into its limbs. In Shlomo’s House the parts of the Olah are rinsed in the ten lavers on their bronze stands, and every limb is salted before it goes on the fire.',
      citations: [vayikra('1:6–9', 'Flaying, cutting, and washing the innards and the legs.'), divreiHaYamim('4:6', 'Ten lavers to rinse in them the work of the Olah.'), vayikra('2:13', 'Salt on every offering.')],
    },
    he: {
      subtitle: 'עשרת הכיורות של שלמה',
      narration: 'מפשיטים את העולה ומנתחים אותה לאבריה. בבית שלמה מדיחים את מעשה העולה בעשרת הכיורות שעל המכונות, ועל כל אבר נותנים מלח לפני שהוא עולה לאש.',
      citations: [vayikraHe('א, ו–ט', 'הפשט, ניתוח ורחיצת הקרב והכרעיים.'), divreiHaYamimHe('ד, ו', 'עשרה כיורות להדיח בהם את מעשה העולה.'), vayikraHe('ב, יג', 'על כל קרבנך תקריב מלח.')],
    },
  },
  korban_haof: birdsOnTheWall(RISHON_WORDS),
  korban_bechor_maaser: {
    en: { narration: '“Ha’asiri yihyeh kodesh” — the tenth shall be holy. ' + singleGiftLaw.en + ' Slaughter may take place anywhere in the Azarah. Kohanim eat the Bechor, the owner eats Ma’aser, and only the registered group eats Pesach.' },
    he: { narration: '״העשירי יהיה קדש״. ' + singleGiftLaw.he + ' שחיטתם בכל מקום בעזרה. הבכור נאכל לכהנים, המעשר לבעלים והפסח למנוייו בלבד.' },
  },
}

const changesByEra: Readonly<Record<EarlierEra, EraChanges>> = {
  mishkan: { ...tentChanges, korban_shelamim_todah: shelamimIn('mishkan') },
  givon: { ...tentChanges, korban_shelamim_todah: shelamimIn('givon') },
  shiloh: { ...tentChanges, korban_shelamim_todah: shelamimIn('shiloh') },
  bayis_rishon: rishonChanges,
  bayis_sheni_ezra: {},
  bayis_sheni: {},
}

const ERA_OVERVIEW: Readonly<Record<EarlierEra, Bilingual>> = {
  mishkan: {
    en: 'The copper altar in the courtyard of the Ohel Moed, with the ramp on its south and the grating round its middle.',
    he: 'מזבח הנחושת בחצר אוהל מועד, הכבש בדרומו והמכבר סביב אמצעו.',
  },
  givon: {
    en: 'Betzalel’s bronze altar at Givon. Private altars were permitted during the years of Nov and Givon.',
    he: 'מזבח הנחושת של בצלאל בגבעון. בימי נוב וגבעון הותרו הבמות.',
  },
  shiloh: {
    en: 'The copper altar of the Mishkan in its courtyard at Shiloh, with the ramp on its south and the grating round its middle.',
    he: 'מזבח הנחושת של המשכן בחצרו בשילה, הכבש בדרומו והמכבר סביב אמצעו.',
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
  // From the west: the face of the beast, and behind its head the owner who faces west with his hands on it.
  korban_olah_semichah: view([-67.3, 4.3, -9.3], [-59.5, 1.9, -6.5], 48),
  // From the west, past the south-western corner, clear of the ramp and of the Kiyor.
  korban_olah_zerikah: view([-67.65, 5.79, -1.77], [-61.7, 1.4, 2.2], 50),
  // From the east, north of the ramp and above its edge, onto the east face of the south-eastern horn, past the Kohen who stands south of it.
  korban_chatas_karnos: view([-51, 5.3, 1], [-56.8, 3.1, 2.2], 50),
  // Inside the tent, east of the golden altar, toward the Paroches. Between the Shulchan and the Menorah.
  korban_chatas_pnimis: view([-103.5, 4.3, -2.8], [-116, 2.4, 0], 58),
  korban_hefsheit_tables: view([-52.5, 4.6, -9], [-60, 1.2, -5.5], 50),
  // From the east: the Tenufah on the free floor east of the altar, with the altar behind it (`KORBAN_EAST_AMOS`).
  korban_shelamim_todah: view([-42.2, 4.3, -11.4], [-50.0, 1.8, -9.4], 46),
  // From the north, along the western side of the altar: the face of the Kohen and what is in his two hands.
  korban_menachos: view([-64.4, 4.5, -3.4], [-63.1, 2.0, 3.9], 44),
  // From the north-east, on the side of his right hand, in which he holds the bird.
  korban_haof: view([-50.6, 4.5, -1.6], [-55.8, 2.1, 3.3], 46),
  korban_asham: view([-65, 4.3, -4], [-59.6, 1.6, -7], 50),
  korban_bechor_maaser: view([-66, 4, 6], [-62.5, 1.6, 1.5], 50),
}

const RISHON_VIEWS: Readonly<Record<KorbanStageKind, View>> = {
  // From the west, clear of the 28×28 stepped altar (z <= -14).
  korban_olah_semichah: view([-20.7, 4.4, -21.3], [-12.9, 2.0, -18.5], 48),
  korban_olah_zerikah: view([-33.0, 8.0, 20.0], [-26.5, 3.6, 13.5], 50),
  korban_chatas_karnos: view([3.6, 14.5, 17.4], [-2.2, 10.2, 11.0], 50),
  // East of the golden altar, between the rows of tables and lamps, toward the Devir.
  korban_chatas_pnimis: view([-88, 4.4, -3.4], [-104, 2.2, 0], 54),
  // The view of `rishon-mechonos` in eras.ts: the southern row of five Mechonos at z 28.
  korban_hefsheit_tables: view([-28, 9, 34], [-48, 3, 28], 55),
  // From the east: the Tenufah on the free floor east of the altar, with the altar behind it (`KORBAN_EAST_AMOS`).
  korban_shelamim_todah: view([15.3, 4.4, -11.4], [7.5, 1.9, -9.4], 46),
  korban_menachos: view([-29.6, 4.7, 7.7], [-28.7, 2.1, 15.4], 44),
  korban_haof: view([6.4, 9.8, 17.2], [-0.8, 7.8, 11.3], 38),
  korban_asham: view([-19, 4.3, -16], [-13, 1.6, -19], 50),
  korban_bechor_maaser: view([-31.5, 4.8, 18.0], [-26.6, 2.0, 13.0], 50),
}

const SHENI_VIEWS: Readonly<Record<KorbanStageKind, View>> = {
  // From the west, clear of the northern edge of the altar (z < -16.5).
  korban_olah_semichah: view([-28.2, 20.3, -23.7], [-20.4, 17.9, -20.9], 48),
  // South of the Ulam steps and east of the Kiyor, high enough to pass over the Kohen at the laver.
  korban_olah_zerikah: view([-35.68, 25.81, 24.6], [-28, 18.5, 15], 50),
  korban_chatas_karnos: view([8.5, 31.2, 21.5], [1.3, 25.4, 14.3], 50),
  // In the Heichal, east of the golden altar (x -95), toward the Paroches.
  korban_chatas_pnimis: view([-88, 26.5, -3.4], [-103, 24, 0], 54),
  // From the south-east of Beis HaMitbachayim, above the rings.
  korban_hefsheit_tables: view([-7, 23, -22], [-14, 18, -34], 50),
  // From the east: the Tenufah on the free floor east of the altar, with the altar behind it (`KORBAN_EAST_AMOS`).
  korban_shelamim_todah: view([16.3, 20.3, -11.4], [8.5, 17.8, -9.4], 46),
  // From the south-east, between the corner and the Kevesh: his face, the pan in his left hand and the Kometz in his right.
  korban_menachos: view([-24.2, 20.6, 20.9], [-30.9, 17.9, 17.4], 44),
  korban_haof: view([8.4, 26.0, 19.2], [1.2, 23.9, 13.3], 38),
  korban_asham: view([-28, 20.3, -19], [-20.5, 17.6, -23], 50),
  korban_bechor_maaser: view([-31, 21, 21.5], [-29, 17.6, 14], 50),
}

const SHLISHI_VIEWS: Readonly<Record<KorbanStageKind, View>> = {
  // From the west, clear of the northern edge of the altar (z < -16.5).
  korban_olah_semichah: view([-15.2, 8.3, -23.7], [-7.4, 5.9, -20.9], 48),
  // From the south-west, west of the Kevesh tables and south of the Kiyor.
  korban_olah_zerikah: view([-22.68, 9.9, 22.68], [-15, 6.2, 15], 50),
  // From the south-east, pulled back slightly so the background Kohen's mitznefes clears the top HUD bar.
  korban_chatas_karnos: view([22.2, 18.2, 22.2], [13.5, 13.0, 13.5], 52),
  // In the Heichal, east of the golden altar (x -95), toward the Paroches.
  korban_chatas_pnimis: view([-88, 14.6, -3.4], [-104, 12, 0], 54),
  // Above the rings, toward the pillars and the eight tables at z -34.
  korban_hefsheit_tables: view([4, 10.5, -22], [-1, 5.6, -34], 52),
  // From the east: the Tenufah on the free floor east of the altar, with the altar behind it (`KORBAN_EAST_AMOS`).
  korban_shelamim_todah: view([31.8, 8.3, -11.4], [24.0, 5.8, -9.4], 46),
  // From the north, along the western side of the altar and past the Kiyor: his face, the pan in his left hand and the Kometz in his right.
  korban_menachos: view([-18.4, 8.7, 9.7], [-17.6, 6.0, 17.4], 44),
  korban_haof: view([21.4, 14.0, 19.2], [14.2, 11.9, 13.3], 38),
  korban_asham: view([-15, 8.3, -19], [-7.5, 5.6, -23], 50),
  korban_bechor_maaser: view([-21, 8, 19], [-16, 5.6, 14], 50),
}

/** Scenes of the single Korbanos that are not at the place of the scene of their kind. */
export type KorbanScenePlace = 'east_tenufah' | 'east_kalim' | 'east_eating' | 'west_yesod' | 'altar_fire'

/** Where a stage of a single Korban is seen when that is not where the stage of its kind is. */
export const KORBAN_STAGE_PLACE: Readonly<Partial<Record<string, KorbanScenePlace>>> = {
  olah_4_haktarah: 'altar_fire',
  chatas_3_eating: 'east_eating',
  pnimis_3_burning: 'west_yesod',
  asham_3_eating: 'east_eating',
  shelamim_1_shechitah: 'east_kalim',
  shelamim_3_tenufah_eating: 'east_tenufah',
  todah_1_shechitah: 'east_kalim',
  todah_3_loaves_feast: 'east_tenufah',
}

const HEFSHEIT_ALTAR_VIEWS: Readonly<Record<TempleEraId, View>> = {
  mishkan: view([-51.5, 6.6, 6.8], [-58.8, 3.2, 0.4], 48),
  givon: view([-51.5, 6.6, 6.8], [-58.8, 3.2, 0.4], 48),
  shiloh: view([-51.5, 6.6, 6.8], [-58.8, 3.2, 0.4], 48),
  bayis_rishon: view([4.8, 17.2, 16.8], [-13.0, 10.2, 1.8], 48),
  bayis_sheni_ezra: view([7.5, 34.8, 16.8], [-11.8, 26.0, 5.2], 48),
  bayis_sheni: view([7.5, 34.8, 16.8], [-11.8, 26.0, 6.2], 48),
  bayis_shlishi: view([20.5, 22.8, 16.8], [5.8, 14.0, 0.8], 48),
}

const placeViews = (tent: View, rishon: View, sheni: View, shlishi: View): Readonly<Record<TempleEraId, View>> => ({
  mishkan: tent, givon: tent, shiloh: tent, bayis_rishon: rishon, bayis_sheni_ezra: sheni, bayis_sheni: sheni, bayis_shlishi: shlishi,
})
const PLACE_VIEWS: Readonly<Record<KorbanScenePlace, Readonly<Record<TempleEraId, View>>>> = {
  // From the east, as in the scene of the kind.
  east_tenufah: placeViews(TENT_VIEWS.korban_shelamim_todah, RISHON_VIEWS.korban_shelamim_todah, SHENI_VIEWS.korban_shelamim_todah, SHLISHI_VIEWS.korban_shelamim_todah),
  // From the west, beside the eastern face of the altar: the owner east of the head, who faces west, and the table with the loaves.
  east_kalim: placeViews(
    view([-55.6, 4.6, -3.4], [-49.0, 1.5, -2.6], 52),
    view([2.0, 4.6, -3.4], [8.5, 1.5, -2.6], 52),
    view([4.0, 20.6, -3.4], [9.5, 17.5, -2.6], 54),
    view([17.8, 8.6, -3.4], [25.0, 5.5, -2.6], 52),
  ),
  // From the south-east, onto the open side of the table.
  east_eating: placeViews(
    view([-46.0, 4.8, 1.4], [-49.7, 1.8, -7.4], 46),
    view([11.5, 4.8, 1.4], [7.8, 1.8, -7.4], 46),
    view([12.5, 20.8, 1.4], [8.8, 17.8, -7.4], 46),
    view([28.0, 8.8, 1.4], [24.3, 5.8, -7.4], 46),
  ),
  // The fire and the head of the ramp, as in the close view of the scene of the kind.
  altar_fire: HEFSHEIT_ALTAR_VIEWS,
  // From the north-west, between the altar and the Ulam, clear of its steps.
  west_yesod: placeViews(
    view([-68.6, 4.6, -6.2], [-61.9, 1.4, 0.0], 42),
    view([-34.6, 5.4, -7.6], [-27.8, 1.8, 0.0], 42),
    view([-34.6, 22.0, -13.2], [-29.2, 17.8, 0.0], 36),
    view([-23.4, 9.0, -8.2], [-16.6, 5.8, 0.0], 42),
  ),
}

const VIEWS_BY_ERA: Readonly<Record<TempleEraId, Readonly<Record<KorbanStageKind, View>>>> = {
  mishkan: TENT_VIEWS,
  givon: TENT_VIEWS,
  shiloh: TENT_VIEWS,
  bayis_rishon: RISHON_VIEWS,
  bayis_sheni_ezra: SHENI_VIEWS,
  bayis_sheni: SHENI_VIEWS,
  bayis_shlishi: SHLISHI_VIEWS,
}

/** Close-up camera sub-views within a stage so visitors can inspect every station cleanly. */
export interface KorbanSubView {
  readonly id: string
  readonly labelKey: string
  readonly cameraAmos: SequenceStage['cameraAmos']
}

const SEMI_SHECHITAH_VIEWS: Readonly<Record<TempleEraId, View>> = {
  mishkan: view([-64.2, 3.2, -5.0], [-59.4, 1.9, -5.4], 44),
  givon: view([-64.2, 3.2, -5.0], [-59.4, 1.9, -5.4], 44),
  shiloh: view([-64.2, 3.2, -5.0], [-59.4, 1.9, -5.4], 44),
  bayis_rishon: view([-17.8, 3.3, -17.0], [-12.8, 2.0, -17.4], 44),
  bayis_sheni_ezra: view([-25.4, 19.2, -19.2], [-20.4, 17.9, -19.8], 44),
  bayis_sheni: view([-25.4, 19.2, -19.2], [-20.4, 17.9, -19.8], 44),
  bayis_shlishi: view([-12.4, 7.2, -19.2], [-7.4, 5.9, -19.8], 44),
}

const HEFSHEIT_WASHING_VIEWS: Readonly<Record<TempleEraId, View>> = {
  mishkan: view([-73.0, 4.2, -3.5], [-77.4, 1.6, 2.2], 48),
  givon: view([-73.0, 4.2, -3.5], [-77.4, 1.6, 2.2], 48),
  shiloh: view([-73.0, 4.2, -3.5], [-77.4, 1.6, 2.2], 48),
  bayis_rishon: view([-44.5, 4.8, 15.0], [-47.5, 2.2, 21.4], 50),
  bayis_sheni_ezra: view([-7.2, 20.6, -26.5], [-13.4, 17.8, -34.2], 46),
  bayis_sheni: view([-7.2, 20.6, -26.5], [-13.4, 17.8, -34.2], 46),
  bayis_shlishi: view([5.8, 8.6, -26.5], [-0.4, 5.8, -34.2], 46),
}

const HEFSHEIT_SALTING_VIEWS: Readonly<Record<TempleEraId, View>> = {
  mishkan: view([-65.8, 3.9, 12.6], [-61.0, 1.5, 9.0], 46),
  givon: view([-65.8, 3.9, 12.6], [-61.0, 1.5, 9.0], 46),
  shiloh: view([-65.8, 3.9, 12.6], [-61.0, 1.5, 9.0], 46),
  bayis_rishon: view([-21.2, 5.4, 39.2], [-15.2, 2.7, 36.2], 46),
  bayis_sheni_ezra: view([-24.2, 21.2, 41.2], [-17.0, 18.7, 38.2], 46),
  bayis_sheni: view([-24.2, 21.2, 41.2], [-17.0, 18.7, 38.2], 46),
  bayis_shlishi: view([-11.2, 9.2, 41.2], [-4.0, 6.7, 38.2], 46),
}

/** Optional instant close-up station views for multi-station rites across all seven eras. */
export function getKorbanSubViews(kind: KorbanStageKind, era: TempleEraId): readonly KorbanSubView[] {
  const base = VIEWS_BY_ERA[era][kind]
  if (kind === 'korban_olah_semichah') {
    return [
      { id: 'semichah_overview', labelKey: 'korbanViewSemichah', cameraAmos: base },
      { id: 'semichah_shechitah', labelKey: 'korbanViewShechitah', cameraAmos: SEMI_SHECHITAH_VIEWS[era] },
    ]
  }
  if (kind === 'korban_hefsheit_tables') {
    return [
      { id: 'hefsheit_flaying', labelKey: 'korbanViewFlaying', cameraAmos: base },
      { id: 'hefsheit_washing', labelKey: 'korbanViewWashing', cameraAmos: HEFSHEIT_WASHING_VIEWS[era] },
      { id: 'hefsheit_salting', labelKey: 'korbanViewSalting', cameraAmos: HEFSHEIT_SALTING_VIEWS[era] },
      { id: 'hefsheit_altar', labelKey: 'korbanViewAltar', cameraAmos: HEFSHEIT_ALTAR_VIEWS[era] },
    ]
  }
  return []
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

// ---------------------------------------------------------------------------
// Dedicated multi-stage sequence for every individual Korban family
// ---------------------------------------------------------------------------

interface IndividualStageSpec {
  readonly id: string
  readonly durationSec: number
  readonly korbanStage: KorbanStageKind
  readonly cameraKind?: KorbanStageKind
  readonly lighting?: SequenceStage['sceneState']['lighting']
  /** Where the Kohen Gadol serves in this stage. Without it he is not needed. */
  readonly kohenGadolSpot?: SequenceStage['sceneState']['kohenGadolSpot']
  readonly en: StageText
  readonly he: StageText
}

interface IndividualKorbanDef {
  readonly id: IndividualKorbanSequenceId
  readonly classification: KorbanClassification
  readonly en: AvodahSequence['en']
  readonly he: AvodahSequence['he']
  readonly stages: readonly IndividualStageSpec[]
}

const bamidbar = (ref: string, note: string) => cite('Bamidbar', ref, note)
const bamidbarHe = (ref: string, note: string) => cite('במדבר', ref, note)
const maaseh = (ref: string, note: string) => cite('Rambam, Hilchos Ma’aseh HaKorbanos', ref, note)
const maasehHe = (ref: string, note: string) => cite('רמב״ם הלכות מעשה הקרבנות', ref, note)

/** The bull for an error of the community, with the elders who lean on it (Menachos 9:7; Rambam, Ma'aseh HaKorbanos 3:10). */
const elderSemichah = (inside: Bilingual): StageChange => ({
  en: {
    title: 'Semichah of the elders & north slaughter',
    subtitle: 'Par He’elem Davar · Par Kohen Mashiach · Se’irei Avodah Zarah',
    narration: `The bull shown here is brought when most of Israel erred through a mistaken ruling of the Sanhedrin (Par He’elem Davar). Three elders of the Sanhedrin lean on it, one after another. On the bull for his own mistaken ruling the anointed Kohen Gadol leans himself. The Rambam rules that only two offerings of the community have Semichah: this bull, and the goat sent away on Yom Kippur. Rabbi Shimon adds the goats for avodah zarah. The bull is slaughtered in the north, and its blood is carried into ${inside.en}.`,
    citations: [
      vayikra('4:3–5, 13–16', 'The bull of the anointed Kohen and the bull of the community, on which the elders lean; the blood is brought inside.'),
      menachos('9:7', 'No offering of the community has Semichah except this bull and the goat sent away. Rabbi Shimon adds the goats for avodah zarah.'),
      maaseh('3:10', 'Rules like the first opinion; three of the Sanhedrin lean on the bull.'),
      zevachim('5:2', 'The bulls and goats that are burned are slaughtered in the north, and their blood is received in the north.'),
    ],
  },
  he: {
    title: 'סמיכת הזקנים ושחיטה בצפון',
    subtitle: 'פר העלם דבר · פר כהן משיח · שעירי עבודה זרה',
    narration: `הפר שלפנינו בא כאשר שגגו רוב ישראל על פי הוראת בית דין (פר העלם דבר). שלושה מזקני הסנהדרין סומכים עליו, זה אחר זה. על הפר שמביא הכהן המשיח על הוראתו שלו הוא סומך בעצמו. הרמב״ם פוסק שרק שני קרבנות ציבור טעונים סמיכה: פר זה ושעיר המשתלח ביום הכיפורים. רבי שמעון מוסיף את שעירי עבודה זרה. שוחטים את הפר בצפון ומכניסים את דמו אל ${inside.he}.`,
    citations: [
      vayikraHe('ד, ג–ה, יג–טז', 'פר כהן משיח ופר הציבור, שהזקנים סומכים עליו, והבאת הדם פנימה.'),
      menachosHe('ט, ז', 'כל קרבנות הציבור אין בהם סמיכה חוץ מפר זה ושעיר המשתלח. רבי שמעון מוסיף את שעירי עבודה זרה.'),
      maasehHe('ג, י', 'הלכה כדעה הראשונה; שלושה מן הסנהדרין סומכים על הפר.'),
      zevachimHe('ה, ב', 'פרים הנשרפים ושעירים הנשרפים שחיטתן בצפון וקבלת דמן בצפון.'),
    ],
  },
})

/** The four loaves that are waved with the breast and the thigh, and the feast of the rest (Rambam, Ma'aseh HaKorbanos 9:7). */
const todahFeast = (place: Bilingual, where?: { readonly en: TorahCitation; readonly he: TorahCitation }): StageChange => ({
  en: {
    title: 'Four loaves to the Kohen & one-day feast',
    subtitle: '1 day & 1 night until midnight · Inviting guests to give thanks',
    narration: `One loaf of each of the four kinds, four in all, is laid with the breast and the right thigh and waved before Hashem. These four loaves go to the Kohen. The other thirty-six loaves and the meat are eaten ${place.en}, that day and the following night until midnight. So much food for so short a time leads the owner to invite many guests, and together they give thanks.`,
    citations: [
      vayikra('7:14–15', 'One of each offering-loaf to the Kohen; meat eaten on the day of offering, none left until morning.'),
      maaseh('9:7', 'One loaf of every ten is laid with the breast and the thigh and waved.'),
      zevachim('5:6', 'The Todah is eaten for one day and one night until midnight.'),
      ...(where ? [where.en] : []),
    ],
  },
  he: {
    title: 'ארבע חלות לכהן וסעודת הודיה ליום ולילה',
    subtitle: 'יום ולילה עד חצות · פרסום הנס ברבים',
    narration: `חלה אחת מכל מין, ארבע חלות בסך הכול, מונחת עם החזה ושוק הימין ומונפת לפני ה׳. ארבע החלות האלה לכהן. שלושים ושש החלות הנותרות והבשר נאכלים ${place.he}, לאותו יום וללילה שלאחריו עד חצות. מאכל רב כל כך בזמן קצר כל כך מביא את הבעלים להזמין אורחים רבים, ויחד הם מודים ומפרסמים את הנס.`,
    citations: [
      vayikraHe('ז, יד–טו', 'אחד מכל קרבן תרומה לכהן ואכילת הבשר ביום קרבנו.'),
      maasehHe('ט, ז', 'חלה אחת מכל עשר מונחת עם החזה והשוק ומונפת.'),
      zevachimHe('ה, ו', 'התודה נאכלת ליום ולילה עד חצות.'),
      ...(where ? [where.he] : []),
    ],
  },
})

const INDIVIDUAL_KORBAN_DEFS: Readonly<Record<IndividualKorbanSequenceId, IndividualKorbanDef>> = {
  korban_olah: {
    id: 'korban_olah',
    classification: 'kodshei_kodashim',
    en: {
      title: 'Korban Olah · Burnt Offering',
      subtitle: 'Kodshei Kodashim · 4 stages · Wholly burned on the altar fire',
      overview: 'Follow the Olah from start to finish: Semichah and slaughter north of the altar, two opposite blood throws reaching all four walls, flaying and rinsing on the marble tables, and salting every limb for complete burning on the Great Pyre.',
    },
    he: {
      title: 'קרבן עולה',
      subtitle: 'קדשי קדשים · ארבעה שלבים · כולה כליל לאש המזבח',
      overview: 'ליווי קרבן העולה משלב לשלב: סמיכה ושחיטה בצפון המזבח, שתי מתנות שהן ארבע על ארבעת הכתלים, הפשט וניתוח והדחה על שולחנות השיש, ומליחת כל האברים להקטרה כליל על המערכה הגדולה.',
    },
    stages: [
      {
        id: 'olah_1_semichah',
        durationSec: 11,
        korbanStage: 'korban_olah_semichah',
        en: {
          title: 'Semichah & north slaughter',
          subtitle: 'Kodshei Kodashim · Pressing hands & Kabbalah in Tzafon',
          narration: 'The owner brings an unblemished male bull, ram, lamb, or goat, leans both hands firmly between its horns, and confesses. As Kodshei Kodashim, slaughter and blood reception into a sacred Mizrak take place strictly north of the altar.',
          citations: [
            vayikra('1:3–5, 11', 'Semichah and slaughter on the north side of the altar.'),
            zevachim('5:4', 'The Olah is Kodshei Kodashim; its slaughter is in the north.'),
          ],
        },
        he: {
          title: 'סמיכה ושחיטה בצפון',
          subtitle: 'קדשי קדשים · סמיכת שתי ידיים וקבלת הדם בצפון',
          narration: 'הבעלים מביא זכר תמים מן הבקר או מן הצאן, סומך את שתי ידיו בחוזקה בין קרניו ומתוודה. כקדשי קדשים, השחיטה וקבלת הדם במזרק כלי שרת נעשות בצפון המזבח בלבד.',
          citations: [
            vayikraHe('א, ג–ה, יא', 'סמיכה ושחיטה על ירך המזבח צפונה.'),
            zevachimHe('ה, ד', 'העולה קדשי קדשים ושחיטתה בצפון.'),
          ],
        },
      },
      {
        id: 'olah_2_zerikah',
        durationSec: 11,
        korbanStage: 'korban_olah_zerikah',
        en: {
          title: 'Zerikah — two gifts that are four',
          subtitle: 'NE & SW corners below the red line · Shirayim at southern Yesod',
          narration: 'The Kohen carries the Mizrak to the northeast corner and throws blood below the red line so it wets the north and east walls, then repeats at the southwest corner to wet the south and west walls. Remaining blood is poured onto the southern Yesod (at the southwest corner).',
          citations: [
            zevachim('5:4', 'Two gifts that are four; Bavli Zevachim 53a–b & Ma’aseh HaKorbanos 5:6 detail below the red line and pouring the remnant at the southern Yesod.'),
            middos('3:2', 'Two holes at the southwest Yesod draining to Nachal Kidron.'),
          ],
        },
        he: {
          title: 'זריקת הדם — שתי מתנות שהן ארבע',
          subtitle: 'קרנות צפון־מזרח ודרום־מערב למטה מן החוט · שיריים ביסוד דרומי',
          narration: 'הכהן מוליך את המזרק לקרן צפון־מזרח וזורק מן הכלי למטה מחוט הסיקרא כדי להרטיב את הכותל הצפוני והמזרחי, וחוזר על כך בקרן דרום־מערב לכותל הדרומי והמערבי. שירי הדם נשפכים אל היסוד הדרומי (שבקרן דרום־מערב).',
          citations: [
            zevachimHe('ה, ד', 'טעונה שתי מתנות שהן ארבע; ובזבחים נג ע״א–ע״ב ומעשה הקרבנות ה, ו: למטה מן החוט ושיריים ביסוד דרומי.'),
            middosHe('ג, ב', 'שני נקבים בקרן דרום־מערב היורדים לאמה.'),
          ],
        },
      },
      {
        id: 'olah_3_hefsheit',
        durationSec: 11,
        korbanStage: 'korban_hefsheit_tables',
        en: {
          title: 'Flaying, dissection & rinsing',
          subtitle: 'Beis HaMitbachayim · Iron hooks & eight marble tables',
          narration: 'The Olah requires complete flaying and cutting into defined limbs (Hefsheit and Nituach). Hung on cedar-mounted iron hooks, the hide is removed for the Kohanim, the limbs are separated, and the innards and legs are rinsed cleanly on the eight marble tables.',
          citations: [
            vayikra('1:6, 9', 'Flaying the Olah, cutting into limbs, and washing innards and legs.'),
            tamid('4:2–3', 'Order of flaying, dissection, and rinsing on the marble tables.'),
          ],
        },
        he: {
          title: 'הפשט, ניתוח והדחה',
          subtitle: 'בית המטבחיים · אונקליות ברזל ושמונה שולחנות שיש',
          narration: 'העולה טעונה הפשט וניתוח לאברים מוגדרים. תולים אותה באונקליות הברזל, מפשיטים את העור הניתן לכהנים, מנתחים את האברים ומדיחים את הקרביים והכרעיים על שמונה שולחנות השיש.',
          citations: [
            vayikraHe('א, ו, ט', 'הפשטת העולה, ניתוחה לנתחיה ורחיצת הקרב והכרעיים.'),
            tamidHe('ד, ב–ג', 'סדר ההפשט, הניתוח וההדחה על שולחנות השיש.'),
          ],
        },
      },
      {
        id: 'olah_4_haktarah',
        durationSec: 11,
        korbanStage: 'korban_hefsheit_tables',
        en: {
          title: 'Salting & complete burning (Kalil)',
          subtitle: 'Kevesh salting · Wholly offered on the Great Pyre',
          narration: 'Every limb is salted on the lower western half of the Kevesh ramp and carried up to the Great Pyre alongside its wine and meal libations (Nesachim). Unlike other sacrifices, none of an Olah’s meat is eaten — it ascends wholly to G-d.',
          citations: [
            vayikra('1:9, 2:13', 'Wholly burned as a fire-offering, with salt on every offering.'),
            maaseh('6:1–4', 'Salting the limbs on the ramp and arranging them on the fire.'),
          ],
        },
        he: {
          title: 'מליחה והקטרה כליל לאש',
          subtitle: 'מליחה בכבש · כולה עולה על המערכה הגדולה',
          narration: 'כל אבר נמלח מחצי הכבש ולמטה במערבו ומועלה אל המערכה הגדולה עם מנחת נסכים וניסוך היין. בניגוד לשאר הקרבנות, אין אוכלים מבשר העולה כלל — כולה עולה כליל לאש.',
          citations: [
            vayikraHe('א, ט; ב, יג', 'הקטרת הכל המזבחה ומצוות מלח על כל קרבן.'),
            maasehHe('ו, א–ד', 'מליחת האברים על הכבש וסידורם על המערכה.'),
          ],
        },
      },
    ],
  },

  korban_chatas: {
    id: 'korban_chatas',
    classification: 'kodshei_kodashim',
    en: {
      title: 'Outer Chatas · Sin Offering',
      subtitle: 'Kodshei Kodashim · 3 stages · Four horns above the red line',
      overview: 'Trace the outer Chatas (individual female goat or sheep, Nasi’s he-goat, or festival communal goat): slaughter in the north, four finger-applied blood gifts on the upper horns along the Sovev, and eating strictly by male Kohanim inside the Azarah.',
    },
    he: {
      title: 'חטאת חיצונה',
      subtitle: 'קדשי קדשים · שלושה שלבים · ארבע קרנות למעלה מחוט הסיקרא',
      overview: 'סדר החטאת החיצונה (חטאת יחיד, שעיר נשיא ושעירי מועדים): שחיטה בצפון, ארבע מתנות באצבע על הקרנות העליונות בהליכה דרך ימין על הסובב, ואכילת הבשר לזכרי כהונה בעזרה.',
    },
    stages: [
      {
        id: 'chatas_1_shechitah',
        durationSec: 11,
        korbanStage: 'korban_olah_semichah',
        en: {
          title: 'Semichah & north slaughter',
          subtitle: 'Kodshei Kodashim · Confessing an unintentional sin',
          narration: 'Brought for an unintentional transgression of a severe prohibition (Kares), the owner leans both hands on the female sheep or goat and confesses. As Kodshei Kodashim, both slaughter and blood reception occur strictly north of the altar.',
          citations: [
            vayikra('4:27–33', 'Semichah and slaughter in the place of the Olah (north).'),
            zevachim('5:3', 'Outer Chatas offerings are slaughtered in the north and received in a sacred vessel in the north.'),
          ],
        },
        he: {
          title: 'סמיכה ושחיטה בצפון',
          subtitle: 'קדשי קדשים · וידוי על שגגה ושחיטה בצפון',
          narration: 'החטאת באה על שגגת איסור חמור שחייבים על זדונו כרת. הבעלים סומך שתי ידיו על ראש הכבשה או השעירה ומתוודה. כקדשי קדשים, השחיטה וקבלת הדם במזרק הן בצפון המזבח בלבד.',
          citations: [
            vayikraHe('ד, כז–לג', 'סמיכה ושחיטה במקום אשר ישחט את העולה בצפון.'),
            zevachimHe('ה, ג', 'חטאות הציבור והיחיד שחיטתן בצפון וקבלת דמן בכלי שרת בצפון.'),
          ],
        },
      },
      {
        id: 'chatas_2_karnos',
        durationSec: 12,
        korbanStage: 'korban_chatas_karnos',
        en: {
          title: 'Four horns above the red line',
          subtitle: 'Sovev walk turning right · SE → NE → NW → SW',
          narration: 'Unlike an Olah, outer Chatas blood is never thrown from a bowl. The Kohen ascends the Kevesh, turns right onto the Sovev, and dips his right forefinger into the Mizrak before touching each upper horn in turn — SE, NE, NW, and SW — then pours the remnant at the southern Yesod.',
          citations: [
            vayikra('4:30, 34', 'Applying blood by finger to the horns and pouring the rest at the base.'),
            zevachim('5:3', 'Four gifts on the four horns; Bavli Zevachim 53a, 62b & Ma’aseh HaKorbanos 5:7–10 detail walking right along the Sovev and pouring Shirayim at the southern Yesod.'),
          ],
        },
        he: {
          title: 'מתן ארבע קרנות למעלה מחוט הסיקרא',
          subtitle: 'הליכה דרך ימין על הסובב · דרום־מזרח ← צפון־מזרח ← צפון־מערב ← דרום־מערב',
          narration: 'בניגוד לעולה, דם החטאת אינו נזרק מן הכלי. הכהן עולה בכבש, פונה ימינה לסובב, טובל את אצבע ימינו במזרק לכל קרן ונותן בארבע הקרנות כסדרן — דרום־מזרח, צפון־מזרח, צפון־מערב ודרום־מערב — ושופך את השיריים ליסוד דרומי.',
          citations: [
            vayikraHe('ד, ל, לד', 'לקיחת הדם באצבע על הקרנות ושפיכת השיריים אל היסוד.'),
            zevachimHe('ה, ג', 'טעונה ארבע מתנות על ארבע קרנות; ובזבחים נג ע״א, סב ע״ב ומעשה הקרבנות ה, ז–י: הליכה דרך ימין ושיריים ביסוד דרומי.'),
          ],
        },
      },
      {
        id: 'chatas_3_eating',
        durationSec: 11,
        korbanStage: 'korban_chatas_karnos',
        en: {
          title: 'Emurim & eating by male Kohanim',
          subtitle: 'Kodshei Kodashim · Inside the Azarah · 1 day & 1 night',
          narration: 'The animal is flayed, its choicest fats and kidneys (Emurim) are salted and burned on the altar fire, and the Kohanim eat the meat inside the Azarah — prepared any way — for that day and the following night until midnight, completing the owner’s atonement.',
          citations: [
            vayikra('6:19–22', 'Eaten in a holy place in the courtyard by every male among the Kohanim.'),
            zevachim('5:3', 'Eaten within the curtains by male Kohanim for one day and one night until midnight.'),
          ],
        },
        he: {
          title: 'הקטרת אימורים ואכילה לזכרי כהונה',
          subtitle: 'קדשי קדשים · לפנים מן הקלעים ליום ולילה עד חצות',
          narration: 'מפשיטים את החטאת, מולחים ומקטירים את האימורים והכליות על המזבח, ואת הבשר אוכלים זכרי כהונה בתוך העזרה בכל מאכל, לאותו יום וללילה שלאחריו עד חצות, ובאכילתם נגמרת כפרת הבעלים.',
          citations: [
            vayikraHe('ו, יט–כב', 'נאכלת במקום קדוש בחצר אוהל מועד לכל זכר בכהנים.'),
            zevachimHe('ה, ג', 'נאכלת לפנים מן הקלעים לזכרי כהונה בכל מאכל ליום ולילה עד חצות.'),
          ],
        },
      },
    ],
  },

  korban_chatas_pnimis: {
    id: 'korban_chatas_pnimis',
    classification: 'kodshei_kodashim',
    en: {
      title: 'Inner Chatas · Chatas Pnimis',
      subtitle: 'Kodshei Kodashim · 3 stages · Blood brought inside the Heichal',
      overview: 'Follow the inner sin offerings (Par Kohen Mashiach, Par He’elem Davar, and Se’irei Avodah Zarah): slaughter in the north, seven sprinklings toward the Paroches and four Golden Altar horns inside the Heichal, remnant at the western Yesod, and burning outside the camp.',
    },
    he: {
      title: 'חטאת פנימית',
      subtitle: 'קדשי קדשים · שלושה שלבים · דמה נכנס לפנים אל ההיכל',
      overview: 'סדר החטאות הפנימיות (פר כהן משיח, פר העלם דבר של ציבור ושעירי עבודה זרה): שחיטה בצפון, שבע הזאות כלפי הפרוכת וארבע קרנות מזבח הזהב בהיכל, שיריים ביסוד מערבי ושריפה מחוץ למחנה.',
    },
    stages: [
      {
        id: 'pnimis_1_shechitah',
        durationSec: 11,
        korbanStage: 'korban_olah_semichah',
        ...elderSemichah({ en: 'the Heichal', he: 'ההיכל' }) as { en: StageText; he: StageText },
      },
      {
        id: 'pnimis_2_heichal',
        durationSec: 12,
        korbanStage: 'korban_chatas_pnimis',
        // The Kohen Gadol himself sprinkles before the Paroches, as in the whole Seder HaKorbanos (Vayikra 4:5-6, 4:16-17).
        kohenGadolSpot: 'paroches_sprinkle',
        en: {
          title: 'Seven Paroches sprinklings & Golden Altar horns',
          subtitle: 'Inside the Heichal · Finger dipping for every stroke',
          narration: 'Standing inside the Heichal before the Paroches, the Kohen dips his right forefinger anew for each stroke and sprinkles seven times toward the veil, then applies blood to the four horns of the Golden Incense Altar (11 inner strokes; on Yom Kippur, the Kohen Gadol expands this inner sanctum pattern to 43 strokes across the Devir, Paroches, and Golden Altar — Mishnah Yoma 5:3–5).',
          citations: [
            vayikra('4:6–7, 17–18', 'Seven sprinklings before the Paroches and blood on the four horns of the Golden Altar.'),
            zevachim('5:2', 'Their blood requires sprinkling toward the Paroches and on the Golden Altar.'),
          ],
        },
        he: {
          title: 'שבע הזאות לפרוכת וארבע קרנות מזבח הזהב',
          subtitle: 'פנים ההיכל · טבילת אצבע לכל הזאה ומתנה',
          narration: 'בעומדו בהיכל לפני הפרוכת טובל הכהן את אצבע ימינו מחדש לכל הזאה ומזה שבע פעמים כלפי הפרוכת, ואחר כך נותן מן הדם על ארבע קרנות מזבח הקטורת של זהב (אחת עשרה מתנות פנימיות; וביום הכיפורים מרחיב הכהן הגדול את סדר הפנים לארבעים ושלוש מתנות בדביר, בפרוכת ובמזבח הזהב — משנה יומא ה, ג–ה).',
          citations: [
            vayikraHe('ד, ו–ז, יז–יח', 'שבע הזאות את פני הפרוכת ומתן על קרנות מזבח הקטורת.'),
            zevachimHe('ה, ב', 'דמן טעון הזיה על הפרוכת ועל מזבח הזהב.'),
          ],
        },
      },
      {
        id: 'pnimis_3_burning',
        durationSec: 11,
        korbanStage: 'korban_chatas_pnimis',
        en: {
          title: 'Western Yesod & burning at Beis HaDeshen',
          subtitle: 'Never eaten · Burned outside the three camps',
          narration: 'Exiting the Heichal, the Kohen pours the remaining blood onto the outer altar’s western Yesod — the face directly opposite the Heichal entrance. The Emurim are burned on the outer altar, while the entire hide and flesh are carried out and burned at Beis HaDeshen outside Jerusalem.',
          citations: [
            vayikra('4:7–12, 6:23', 'Pouring remnant at the outer base; burning outside the camp; no inner Chatas may be eaten.'),
            zevachim('5:2', 'Burned at Beis HaDeshen; Bavli Zevachim 51a–52b & Ma’aseh HaKorbanos 5:11 specify pouring Shirayim at the western Yesod.'),
          ],
        },
        he: {
          title: 'שיריים ביסוד מערבי ושריפה בבית הדשן',
          subtitle: 'אינה נאכלת · נשרפת מחוץ לשלוש מחנות',
          narration: 'בצאתו מן ההיכל שופך הכהן את שירי הדם אל היסוד המערבי של מזבח החיצון — הפונה כנגד פתח ההיכל. האימורים מוקטרים על המזבח, וכל העור והבשר מוצאים ונשרפים בבית הדשן מחוץ לירושלים ואינם נאכלים.',
          citations: [
            vayikraHe('ד, ז–יב; ו, כג', 'שפיכת השיריים ביסוד, שריפה מחוץ למחנה ואיסור אכילת חטאת פנימית.'),
            zevachimHe('ה, ב', 'שריפתן בבית הדשן; ובזבחים נא ע״א–נב ע״ב ומעשה הקרבנות ה, יא: שירי הדם ביסוד מערבי.'),
          ],
        },
      },
    ],
  },

  korban_asham: {
    id: 'korban_asham',
    classification: 'kodshei_kodashim',
    en: {
      title: 'Korban Asham · Guilt Offering',
      subtitle: 'Kodshei Kodashim · 3 stages · The six Ashamos',
      overview: 'Follow the six guilt offerings — Gezeilos, Me’ilos, Shifchah Charufah, Nazir, Metzora, and Taluy: restitution plus a fifth where required, Semichah and north slaughter, two opposite blood throws below the red line, and eating by male Kohanim in the Azarah.',
    },
    he: {
      title: 'קרבן אשם',
      subtitle: 'קדשי קדשים · שלושה שלבים · שישה אשמות',
      overview: 'סדר ששת האשמות — גזלות, מעילות, שפחה חרופה, נזיר, מצורע ואשם תלוי: השבת קרן וחומש במקומן, סמיכה ושחיטה בצפון, שתי מתנות שהן ארבע למטה מחוט הסיקרא ואכילה לזכרי כהונה בעזרה.',
    },
    stages: [
      {
        id: 'asham_1_shechitah',
        durationSec: 11,
        korbanStage: 'korban_asham',
        en: {
          title: 'The six Ashamos, Semichah & north slaughter',
          subtitle: 'Kodshei Kodashim · Restitution + fifth & Tzafon slaughter',
          narration: 'Six specific cases require a male ram (or yearling lamb for Nazir and Metzora): theft with false oath (Gezeilos), misusing consecrated property (Me’ilos), Shifchah Charufah, an impure Nazir, a purified Metzora, and a doubtful severe sin (Asham Taluy). After restitution plus a fifth where applicable, the owner performs Semichah and slaughters strictly in the north.',
          citations: [
            vayikra('5:14–26, 7:1–2', 'Asham Me’ilos, Taluy, Gezeilos, and north slaughter.'),
            zevachim('5:5', 'The six Ashamos are Kodshei Kodashim; slaughter and reception are in the north.'),
          ],
        },
        he: {
          title: 'ששת האשמות, סמיכה ושחיטה בצפון',
          subtitle: 'קדשי קדשים · קרן וחומש ושחיטה בצפון המזבח',
          narration: 'שישה מצבים מחייבים אשם (איל זכר, או כבש בן שנתו לנזיר ומצורע): גזלות, מעילות, שפחה חרופה, נזיר שנטמא, מצורע שנטהר וספק חטאת (אשם תלוי). לאחר השבת קרן וחומש במקומן סומך הבעלים ושוחט בצפון בלבד.',
          citations: [
            vayikraHe('ה, יד–כו; ז, א–ב', 'אשם מעילות, אשם תלוי, אשם גזלות ושחיטה במקום העולה.'),
            zevachimHe('ה, ה', 'שישה אשמות הם קדשי קדשים ושחיטתן וקבלת דמן בצפון.'),
          ],
        },
      },
      {
        id: 'asham_2_zerikah',
        durationSec: 11,
        korbanStage: 'korban_olah_zerikah',
        en: {
          title: 'Zerikah — two gifts that are four',
          subtitle: 'NE & SW corners below the red line · Shirayim at southern Yesod',
          narration: 'Unlike a Chatas whose blood goes on the upper horns, the Asham shares the Olah’s blood service: two opposite throws from the Mizrak at the northeast and southwest corners below the red line, wetting all four walls, with the remnant poured onto the southern Yesod (at the southwest corner).',
          citations: [
            vayikra('7:2', 'Its blood is thrown upon the altar all around.'),
            zevachim('5:5', 'Two gifts that are four; Bavli Zevachim 53a–b & Ma’aseh HaKorbanos 5:6 detail below the red line and the southern Yesod.'),
          ],
        },
        he: {
          title: 'זריקת הדם — שתי מתנות שהן ארבע',
          subtitle: 'קרנות צפון־מזרח ודרום־מערב למטה מן החוט · שיריים ביסוד דרומי',
          narration: 'בניגוד לחטאת שדמה ניתן על הקרנות העליונות, עבודת הדם של האשם זהה לעולה: שתי זריקות מן המזרק בקרנות צפון־מזרח ודרום־מערב למטה מחוט הסיקרא המגיעות לארבע רוחות, והשיריים אל היסוד הדרומי (שבקרן דרום־מערב).',
          citations: [
            vayikraHe('ז, ב', 'ואת דמו יזרוק על המזבח סביב.'),
            zevachimHe('ה, ה', 'טעונים שתי מתנות שהן ארבע; ובזבחים נג ע״א–ע״ב ומעשה הקרבנות ה, ו: למטה מן החוט ושיריים ביסוד דרומי.'),
          ],
        },
      },
      {
        id: 'asham_3_eating',
        durationSec: 11,
        korbanStage: 'korban_asham',
        en: {
          title: 'Emurim & eating by male Kohanim',
          subtitle: 'Kodshei Kodashim · Inside the Azarah · 1 day & 1 night',
          narration: 'The Emurim — tail fat, internal fats, and kidneys — are salted and burned on the altar. Like the outer Chatas, the Asham’s meat is eaten strictly by male Kohanim inside the Azarah, prepared any way, for that day and the following night until midnight.',
          citations: [
            vayikra('7:3–7', 'Burning the Emurim; “Like the Chatas, so is the Asham” — eaten by male Kohanim in a holy place.'),
            zevachim('5:5', 'Eaten within the curtains by male Kohanim for one day and one night until midnight.'),
          ],
        },
        he: {
          title: 'הקטרת אימורים ואכילה לזכרי כהונה',
          subtitle: 'קדשי קדשים · בעזרה ליום ולילה עד חצות',
          narration: 'האימורים — האליה, החלבים והכליות — נמלחים ומוקטרים על המזבח. כחטאת כן האשם: בשרו נאכל לזכרי כהונה בתוך העזרה בכל מאכל, לאותו יום וללילה שלאחריו עד חצות.',
          citations: [
            vayikraHe('ז, ג–ז', 'הקטרת האימורים ודין כחטאת כאשם לאכילת זכרי כהונה במקום קדוש.'),
            zevachimHe('ה, ה', 'נאכלים לפנים מן הקלעים לזכרי כהונה ליום ולילה עד חצות.'),
          ],
        },
      },
    ],
  },

  korban_shelamim: {
    id: 'korban_shelamim',
    classification: 'kodashim_kalim',
    en: {
      title: 'Korban Shelamim · Peace Offering',
      subtitle: 'Kodashim Kalim · 3 stages · Shared by altar, Kohanim & owner',
      overview: 'Follow the private Shelamim (cattle, sheep, or goat, male or female): Semichah and slaughter anywhere in the Azarah, two opposite throws below the red line, waving the breast and right thigh (Tenufah), and joyful eating across Jerusalem for two days and one night.',
    },
    he: {
      title: 'קרבן שלמים',
      subtitle: 'קדשים קלים · שלושה שלבים · מתחלק למזבח, לכהנים ולבעלים',
      overview: 'סדר שלמי יחיד (בקר, כבשים או עזים, זכר או נקבה): סמיכה ושחיטה בכל מקום בעזרה, שתי מתנות שהן ארבע, תנופת חזה ושוק ואימורים, ואכילה בכל ירושלים לשני ימים ולילה אחד.',
    },
    stages: [
      {
        id: 'shelamim_1_shechitah',
        durationSec: 11,
        korbanStage: 'korban_shelamim_todah',
        en: {
          title: 'Semichah & slaughter anywhere in the Azarah',
          subtitle: 'Kodashim Kalim · Not restricted to the north',
          narration: 'Private Shelamim — brought as a vow, voluntary gift, or festival Chagigah — are Kodashim Kalim. After the owner presses both hands on the animal’s head, it may be slaughtered anywhere in the Azarah, even south of the altar, and its blood is caught in a Mizrak.',
          citations: [
            vayikra('3:1–2', 'Male or female unblemished animal; Semichah and slaughter at the entrance of the Tent.'),
            zevachim('5:7', 'Shelamim are Kodashim Kalim; their slaughter is anywhere in the Azarah.'),
          ],
        },
        he: {
          title: 'סמיכה ושחיטה בכל העזרה',
          subtitle: 'קדשים קלים · אינם טעונים צפון',
          narration: 'שלמי יחיד — נדר, נדבה או חגיגה — הם קדשים קלים. לאחר שהבעלים סומך את שתי ידיו על ראש הבהמה, שחיטתם כשרה בכל מקום בעזרה ואף בדרום המזבח, והכהן מקבל את דמם במזרק.',
          citations: [
            vayikraHe('ג, א–ב', 'זכר או נקבה תמים, סמיכה ושחיטה פתח אוהל מועד.'),
            zevachimHe('ה, ז', 'השלמים קדשים קלים ושחיטתן בכל מקום בעזרה.'),
          ],
        },
      },
      {
        id: 'shelamim_2_zerikah',
        durationSec: 11,
        korbanStage: 'korban_olah_zerikah',
        en: {
          title: 'Zerikah — two gifts that are four',
          subtitle: 'NE & SW corners below the red line · Shirayim at southern Yesod',
          narration: 'The Kohen throws the blood from the Mizrak onto two opposite corners — northeast and southwest — below the red line, wetting all four walls of the altar, and pours the remaining blood down the southern Yesod (at the southwest corner).',
          citations: [
            vayikra('3:2, 8', 'Throwing the blood of the Shelamim upon the altar all around.'),
            zevachim('5:7', 'Two gifts that are four; Bavli Zevachim 53a–b & Ma’aseh HaKorbanos 5:6 detail below the red line and the southern Yesod.'),
          ],
        },
        he: {
          title: 'זריקת הדם — שתי מתנות שהן ארבע',
          subtitle: 'קרנות צפון־מזרח ודרום־מערב למטה מן החוט · שיריים ביסוד דרומי',
          narration: 'הכהן זורק את הדם מן המזרק בשתי הקרנות הנגדיות — צפון־מזרח ודרום־מערב — למטה מחוט הסיקרא כדי להרטיב את ארבע רוחות המזבח, ושופך את שירי הדם אל היסוד הדרומי (שבקרן דרום־מערב).',
          citations: [
            vayikraHe('ג, ב, ח', 'זריקת דם השלמים על המזבח סביב.'),
            zevachimHe('ה, ז', 'דמן טעון שתי מתנות שהן ארבע; ובזבחים נג ע״א–ע״ב ומעשה הקרבנות ה, ו: למטה מן החוט ושיריים ביסוד דרומי.'),
          ],
        },
      },
      {
        id: 'shelamim_3_tenufah_eating',
        durationSec: 12,
        korbanStage: 'korban_shelamim_todah',
        en: {
          title: 'Tenufah, Emurim & eating in Yerushalayim',
          subtitle: 'Breast & right thigh to Kohanim · 2 days & 1 night',
          narration: 'The Kohen places his hands beneath the owner’s hands to wave the Emurim together with the breast and right thigh (Chazeh V’Shok) forward, back, up, and down. The Emurim burn on the altar, the breast and thigh go to the Kohanim and their families, and the owner’s family eats the rest anywhere in Jerusalem for two days and the intervening night. (Only the two communal Shavuos lambs are Kodshei Kodashim.)',
          citations: [
            vayikra('7:15–16, 29–34', 'Waving the Emurim, breast, and right thigh; eating for two days and one night.'),
            zevachim('5:7', 'Eaten throughout the entire city by anyone pure for two days and one night.'),
          ],
        },
        he: {
          title: 'תנופה, אימורים ואכילה בירושלים',
          subtitle: 'חזה ושוק לכהנים · שני ימים ולילה אחד',
          narration: 'הכהן מניח את ידיו מתחת לידי הבעלים ומניפים יחד את האימורים עם החזה ושוק הימין — מוליך ומביא, מעלה ומוריד. האימורים מוקטרים, החזה והשוק ניתנים לכהנים ולמשפחותיהם, ושאר הבשר נאכל לבעלים ולכל אדם טהור בכל ירושלים לשני ימים ולילה אחד. (רק שני כבשי עצרת הציבוריים הם קדשי קדשים.)',
          citations: [
            vayikraHe('ז, טו–טז, כט–לד', 'תנופת האימורים, החזה והשוק ואכילה לשני ימים ולילה.'),
            zevachimHe('ה, ז', 'נאכלים בכל העיר לכל אדם בכל מאכל לשני ימים ולילה אחד.'),
          ],
        },
      },
    ],
  },

  korban_todah: {
    id: 'korban_todah',
    classification: 'kodashim_kalim',
    en: {
      title: 'Korban Todah · Thanksgiving Offering',
      subtitle: 'Kodashim Kalim · 3 stages · Forty loaves & one-day feast',
      overview: 'Follow the Thanksgiving offering brought after surviving peril (sea, desert, illness, or prison): animal slaughter anywhere in the Azarah, two opposite blood throws, and waving four separated loaves out of forty — thirty matzah and ten chametz — eaten in Jerusalem within a single day and night.',
    },
    he: {
      title: 'קרבן תודה',
      subtitle: 'קדשים קלים · שלושה שלבים · ארבעים לחמים ואכילה ליום ולילה',
      overview: 'סדר קרבן התודה המובא על הצלה מסכנה (יורדי הים, הולכי מדברות, חולה ואסיר): שחיטה בכל העזרה, שתי מתנות שהן ארבע, וארבעים חלות — שלושים מצה ועשר חמץ — הנאכלות בירושלים ליום ולילה אחד בלבד.',
    },
    stages: [
      {
        id: 'todah_1_shechitah',
        durationSec: 11,
        korbanStage: 'korban_shelamim_todah',
        en: {
          title: 'Bringing the Todah & forty loaves',
          subtitle: 'Kodashim Kalim · Semichah & slaughter anywhere in Azarah',
          narration: 'One saved from danger brings a Todah animal accompanied by forty loaves — ten each of matzah challos, thin wafers (rekikin), scalded flour (revuchah), and leavened chametz. The owner leans both hands on the animal and slaughters it anywhere in the Azarah; the loaves become sanctified upon slaughter.',
          citations: [
            vayikra('7:11–13', 'The Todah offering accompanied by three matzah varieties and leavened loaves.'),
            menachos('7:1', 'Ten loaves of each of the four kinds — forty loaves total.'),
          ],
        },
        he: {
          title: 'הבאת התודה וארבעים הלחמים',
          subtitle: 'קדשים קלים · סמיכה ושחיטה המקדשת את הלחם',
          narration: 'הניצול מסכנה מביא בהמת תודה ועימה ארבעים לחמים — עשר חלות מצה, עשרה רקיקים, עשר חלות רבוכה ועשר חלות חמץ. הבעלים סומך ושוחט בכל מקום בעזרה, ובשחיטת התודה מתקדשים ארבעים הלחמים.',
          citations: [
            vayikraHe('ז, יא–יג', 'קרבן התודה עם שלושת מיני המצה וחלות לחם חמץ.'),
            menachosHe('ז, א', 'עשר מכל מין — ארבעים לחמי תודה.'),
          ],
        },
      },
      {
        id: 'todah_2_zerikah',
        durationSec: 11,
        korbanStage: 'korban_olah_zerikah',
        en: {
          title: 'Zerikah — two gifts that are four',
          subtitle: 'NE & SW corners below the red line · Shirayim at southern Yesod',
          narration: 'Just like Shelamim, the Kohen throws the Todah’s blood from the Mizrak onto the northeast and southwest corners below the red line so it reaches all four walls, and pours the remaining blood at the southern Yesod (at the southwest corner).',
          citations: [
            zevachim('5:6', 'Todah and the Nazir’s ram are Kodashim Kalim; two gifts that are four.'),
            maaseh('5:6, 9:6', 'Blood service of the Todah matches private Shelamim (two gifts below the red line, Shirayim at the southern Yesod).'),
          ],
        },
        he: {
          title: 'זריקת הדם — שתי מתנות שהן ארבע',
          subtitle: 'קרנות צפון־מזרח ודרום־מערב למטה מן החוט · שיריים ביסוד דרומי',
          narration: 'כדין השלמים, הכהן זורק את דם התודה מן המזרק בקרנות צפון־מזרח ודרום־מערב למטה מחוט הסיקרא כדי להגיע לארבע רוחות המזבח, ושופך את השיריים אל היסוד הדרומי (שבקרן דרום־מערב).',
          citations: [
            zevachimHe('ה, ו', 'התודה ואיל נזיר קדשים קלים ודמן שתי מתנות שהן ארבע.'),
            maasehHe('ה, ו; ט, ו', 'עבודת דם התודה זהה לשלמים (שתי מתנות למטה מן החוט ושיריים ביסוד דרומי).'),
          ],
        },
      },
      {
        id: 'todah_3_loaves_feast',
        durationSec: 12,
        korbanStage: 'korban_shelamim_todah',
        ...todahFeast({ en: 'anywhere in Jerusalem', he: 'בכל ירושלים' }) as { en: StageText; he: StageText },
      },
    ],
  },

  korban_menachos: {
    id: 'korban_menachos',
    classification: 'kodshei_kodashim',
    en: {
      title: 'Korban Minchah · Meal Offerings',
      subtitle: 'Kodshei Kodashim · 3 stages · Flour, oil, frankincense & Kemitzah',
      overview: 'Follow the fine-flour meal offering (Soles, Machavas, Marcheshes, or Ma’afeh Tanur): measuring and mixing in a Kli Shareis, touching the southwest corner (Hagashah), scooping an exact three-finger Kometz, burning Kometz and Levonah, and eating the unleavened Shirayim in the Azarah.',
    },
    he: {
      title: 'קרבן מנחה',
      subtitle: 'קדשי קדשים · שלושה שלבים · סולת, שמן, לבונה וקמיצה',
      overview: 'סדר קרבן המנחה (סולת, מחבת, מרחשת ומאפה תנור): בלילת הסולת והשמן בכלי שרת, הגשה לקרן דרום־מערב, קמיצה מדויקת בשלוש אצבעות, הקטרת הקומץ והלבונה ואכילת השיריים מצות בעזרה.',
    },
    stages: [
      {
        id: 'menachos_1_mixing',
        durationSec: 11,
        korbanStage: 'korban_menachos',
        en: {
          title: 'Fine flour, olive oil & Levonah in a Kli Shareis',
          subtitle: 'Kodshei Kodashim · Never chametz or honey',
          narration: 'The bringer pours fine wheat flour (Soles) with pure olive oil into a consecrated vessel (Kli Shareis) and places a handful of frankincense (Levonah) on top. No leaven (chametz) or fruit honey may ever be burned on the altar — every Minchah is unleavened and salted.',
          citations: [
            vayikra('2:1–2, 11–13', 'Fine flour, olive oil, and frankincense; prohibition of chametz and honey; salt required.'),
            menachos('5:1–3', 'All meal offerings are brought unleavened, except the two Shavuos loaves and ten Todah loaves.'),
          ],
        },
        he: {
          title: 'סולת, שמן זית ולבונה בכלי שרת',
          subtitle: 'קדשי קדשים · ללא חמץ וללא דבש',
          narration: 'המביא נותן סולת חיטים נקייה עם שמן זית טהור בתוך כלי שרת, ומניח עליה קומץ לבונה. אין מקטירים על המזבח שום שאור ודבש — כל מנחה נאפית מצה וטעונה מלח.',
          citations: [
            vayikraHe('ב, א–ב, יא–יג', 'סולת, שמן ולבונה, איסור שאור ודבש וחיוב מלח.'),
            menachosHe('ה, א–ג', 'כל המנחות באות מצה חוץ מלחמי תודה ושתי הלחם.'),
          ],
        },
      },
      {
        id: 'menachos_2_hagashah_kemitzah',
        durationSec: 12,
        korbanStage: 'korban_menachos',
        en: {
          title: 'Hagashah at SW corner & three-finger Kemitzah',
          subtitle: 'Exact handful · One of the hardest services',
          narration: 'The Kohen touches the Kli Shareis to the southwest corner of the altar (Hagashah). He then scoops a Kometz by folding his three middle fingers over the palm and leveling off excess flour with his thumb above and little finger below, transferring the exact handful into a second sacred vessel.',
          citations: [
            vayikra('2:2, 8', 'Bringing the Minchah to the altar and scooping a full Kometz.'),
            maaseh('13:12–13', 'Hagashah at the southwest corner (Menachos 19b; Zevachim 63b) and three-finger Kemitzah (Menachos 11a).'),
          ],
        },
        he: {
          title: 'הגשה בקרן דרום־מערב וקמיצה בשלוש אצבעות',
          subtitle: 'קמיצה מדויקת · מן העבודות הקשות שבמקדש',
          narration: 'הכהן מגיש את כלי השרת ונוגע בקרן דרום־מערב של המזבח (הגשה). אחר כך הוא קומץ בשלוש אצבעותיו האמצעיות ומוחק את העודף באגודל מלמעלה ובאצבע הקטנה מלמטה, ונותן את הקומץ בכלי שרת שני.',
          citations: [
            vayikraHe('ב, ב, ח', 'הגשת המנחה אל המזבח וקמיצת מלוא קומצו.'),
            maasehHe('יג, יב–יג', 'הגשה בקרן מערבית דרומית (מנחות יט ע״ב; זבחים סג ע״ב) וקמיצה בשלוש אצבעות (מנחות יא ע״א).'),
          ],
        },
      },
      {
        id: 'menachos_3_haktarah_shirayim',
        durationSec: 11,
        korbanStage: 'korban_menachos',
        en: {
          title: 'Haktarah & eating the unleavened Shirayim',
          subtitle: 'Kometz & all Levonah burned · Male Kohanim in Azarah',
          narration: 'All of the frankincense is gathered onto the Kometz, salted, and burned on the altar fire. Once the Kometz is burned, the remaining flour (Shirayim) is eaten unleavened by male Kohanim inside the Azarah for that day and night. (A Kohen’s own Minchah, such as the daily Chavitin, is wholly burned.)',
          citations: [
            vayikra('6:7–16', 'Burning the memorial portion; eating unleavened remnants in the courtyard; Kohen’s Minchah wholly burned.'),
            maaseh('13:12–13', 'Gathering the frankincense, salting, burning the Kometz, and eating the Shirayim (Kohen’s Minchah: 12:9).'),
          ],
        },
        he: {
          title: 'הקטרת הקומץ ואכילת השיריים מצות',
          subtitle: 'הקומץ וכל הלבונה לאש · השיריים לזכרי כהונה בעזרה',
          narration: 'מלקטים את כל הלבונה אל תוך הקומץ, מולחים ומקטירים על האש. משהוקטר הקומץ מותרים השיריים באכילה כמצות לזכרי כהונה בתוך העזרה לאותו יום וללילה. (מנחת כהן, כגון החביתין שבכל יום, כולה כליל לאש.)',
          citations: [
            vayikraHe('ו, ז–טז', 'הקטרת האזכרה, אכילת השיריים מצות בחצר ואיסור אכילת מנחת כהן.'),
            maasehHe('יג, יב–יג', 'ליקוט הלבונה, מליחת הקומץ והקטרתו ואכילת השיריים (מנחת כהן: יב, ט).'),
          ],
        },
      },
    ],
  },

  korban_olas_haof: {
    id: 'korban_olas_haof',
    classification: 'kodshei_kodashim',
    en: {
      title: 'Olas HaOf · Bird Burnt Offering',
      subtitle: 'Kodshei Kodashim · 2 stages · SE corner above the red line',
      overview: 'Follow the bird Olah (turtledove or young pigeon): Melikah by thumbnail at the southeast corner on the Sovev above the red line, pressing the blood directly onto the upper wall, casting the crop to the ash pile, and salting and burning the entire bird on the altar.',
    },
    he: {
      title: 'עולת העוף',
      subtitle: 'קדשי קדשים · שני שלבים · קרן דרום־מזרח למעלה מן החוט',
      overview: 'סדר עולת העוף (תור או בן יונה): מליקה בציפורן בקרן דרום־מזרח על הסובב למעלה מחוט הסיקרא, מיצוי הדם על הקיר העליון, השלכת המוראה למקום הדשן ומליחה והקטרה כליל על המזבח.',
    },
    stages: [
      {
        id: 'olas_haof_1_melikah',
        durationSec: 11,
        korbanStage: 'korban_haof',
        en: {
          title: 'Melikah & Mitzui above the red line',
          subtitle: 'SE corner on the Sovev · Cutting both pipes by thumbnail',
          narration: 'Ascending the Kevesh to the southeast corner of the Sovev — above the red line — the Kohen holds the turtledove or young pigeon and performs Melikah, piercing the back of the neck with his right thumbnail to sever both pipes. He presses the bird’s head and body directly against the upper altar wall (Mitzui) so the blood drains downward.',
          citations: [
            vayikra('1:14–15', 'Melikah of the bird Olah and pressing out its blood upon the altar wall.'),
            zevachim('6:5', 'Olas HaOf is performed above the red line at the southeast corner, severing both pipes.'),
          ],
        },
        he: {
          title: 'מליקה ומיצוי למעלה מחוט הסיקרא',
          subtitle: 'קרן דרום־מזרח על הסובב · חיתוך שני סימנים בציפורן',
          narration: 'הכהן עולה בכבש אל קרן דרום־מזרח שעל הסובב — למעלה מחוט הסיקרא — אוחז בתור או בבן היונה ומולק בציפורן ימינו ממול העורף וחותך את שני הסימנים. הוא ממצה את דם הראש והגוף ישירות על קיר המזבח העליון.',
          citations: [
            vayikraHe('א, יד–טו', 'מליקת עולת העוף ומיצוי דמה על קיר המזבח.'),
            zevachimHe('ו, ה', 'עולת העוף נעשית למעלה בקרן דרום־מזרח ומבדיל בשני סימנים.'),
          ],
        },
      },
      {
        id: 'olas_haof_2_haktarah',
        durationSec: 11,
        korbanStage: 'korban_haof',
        en: {
          title: 'Crop to ashes, salting & complete burning',
          subtitle: 'Beis HaDeshen east of Kevesh · Wholly burned on the fire',
          narration: 'Because the southeast corner stands right beside the eastern ash repository (Beis HaDeshen), the Kohen removes the crop and its feathers and casts them directly down to the ash pile. He splits the wings without detaching them, salts the head and body, and burns the entire bird on the altar fire.',
          citations: [
            vayikra('1:16–17', 'Casting the crop and feathers east of the altar to the place of ashes, splitting wings, and burning.'),
            zevachim('6:5', 'Salted and thrown onto the altar fires — wholly burned.'),
          ],
        },
        he: {
          title: 'השלכת המוראה, מליחה והקטרה כליל',
          subtitle: 'מקום הדשן ממזרח לכבש · כולה עולה לאש',
          narration: 'מקרן דרום־מזרח הקרובה לבית הדשן מסיר הכהן את המוראה בנוצתה ומשליכה אל מקום הדשן שממזרח לכבש. הוא משסע את העוף בכנפיו בלא להבדיל, מולח את הראש והגוף ומקטיר את כולם על אש המזבח.',
          citations: [
            vayikraHe('א, טז–יז', 'הסרת המוראה בנוצתה למקום הדשן, שיסוע בכנפיים והקטרה.'),
            zevachimHe('ו, ה', 'מולח את הראש והגוף ומעלה לאישים.'),
          ],
        },
      },
    ],
  },

  korban_chatas_haof: {
    id: 'korban_chatas_haof',
    classification: 'kodshei_kodashim',
    en: {
      title: 'Chatas HaOf · Bird Sin Offering',
      subtitle: 'Kodshei Kodashim · 2 stages · SW corner below the red line',
      overview: 'Follow the bird Chatas (brought by a Yoledes, Zav, Zavah, or poor Oleh VeYored): standing on the Azarah floor at the southwest corner below the red line, Melikah of one pipe, sprinkling and pressing blood onto the lower wall, and eating wholly by male Kohanim.',
    },
    he: {
      title: 'חטאת העוף',
      subtitle: 'קדשי קדשים · שני שלבים · קרן דרום־מערב למטה מן החוט',
      overview: 'סדר חטאת העוף (ליולדת, זב, זבה ודל בקרבן עולה ויורד): בעמידה על הרצפה בקרן דרום־מערב למטה מחוט הסיקרא, מליקת סימן אחד, הזאה ומיצוי על הקיר התחתון ואכילה כולה לזכרי כהונה.',
    },
    stages: [
      {
        id: 'chatas_haof_1_melikah',
        durationSec: 11,
        korbanStage: 'korban_haof',
        cameraKind: 'korban_menachos',
        en: {
          title: 'Melikah & Haza’ah below the red line',
          subtitle: 'SW corner on Azarah floor · One pipe only (not severed)',
          narration: 'Standing on the courtyard pavement at the southwest corner — below the red line — the Kohen performs Melikah on the bird Chatas, piercing only one pipe (windpipe or gullet) without severing the head. He swings the bird’s body to sprinkle droplets of blood directly onto the lower altar wall (Haza’ah).',
          citations: [
            vayikra('5:8–9', 'Melikah without severing the head; sprinkling blood upon the wall of the altar.'),
            zevachim('6:4', 'Chatas HaOf is performed below the red line at the southwest corner, cutting one pipe.'),
          ],
        },
        he: {
          title: 'מליקה והזאה למטה מחוט הסיקרא',
          subtitle: 'קרן דרום־מערב על הרצפה · סימן אחד ולא יבדיל',
          narration: 'בעומדו על רצפת העזרה בקרן דרום־מערב — למטה מחוט הסיקרא — מולק הכהן את חטאת העוף וחותך סימן אחד בלבד בלא להבדיל את הראש מן הגוף. הוא מנענע את הגוף ומזה מן הדם ישירות על קיר המזבח התחתון.',
          citations: [
            vayikraHe('ה, ח–ט', 'מליקה ממול עורפו ולא יבדיל והזאת מדם החטאת על קיר המזבח.'),
            zevachimHe('ו, ד', 'חטאת העוף נעשית למטה בקרן דרום־מערב בסימן אחד.'),
          ],
        },
      },
      {
        id: 'chatas_haof_2_mitzui_eating',
        durationSec: 11,
        korbanStage: 'korban_haof',
        cameraKind: 'korban_menachos',
        en: {
          title: 'Mitzui at the Yesod & eating by male Kohanim',
          subtitle: 'Nothing burned on the fire · Wholly eaten in the Azarah',
          narration: 'The Kohen presses the remaining blood out onto the southwest Yesod (Mitzui). Unlike animal sin offerings, nothing from a Chatas HaOf is burned on the altar fire — the entire bird is eaten by male Kohanim inside the Azarah for that day and the following night until midnight.',
          citations: [
            vayikra('5:9', 'The remainder of the blood is pressed out to the base of the altar.'),
            zevachim('6:4', 'After Haza’ah and Mitzui to the base, nothing goes to the altar; it belongs entirely to the Kohanim.'),
          ],
        },
        he: {
          title: 'מיצוי אל היסוד ואכילה כולה לכהנים',
          subtitle: 'אין ממנה כלום לאישים · נאכלת כולה לזכרי כהונה בעזרה',
          narration: 'הכהן ממצה את שאר הדם אל יסוד קרן דרום־מערב. בניגוד לחטאת בהמה, אין מחטאת העוף שום חלק המוקטר על האש — העוף כולו נאכל לזכרי כהונה בתוך העזרה לאותו יום וללילה עד חצות.',
          citations: [
            vayikraHe('ה, ט', 'והנשאר בדם יימצה אל יסוד המזבח.'),
            zevachimHe('ו, ד', 'אין למזבח אלא דמה בלבד וכולה לכהנים.'),
          ],
        },
      },
    ],
  },

  korban_bechor_maaser: {
    id: 'korban_bechor_maaser',
    classification: 'kodashim_kalim',
    en: {
      title: 'Bechor & Ma’aser Beheimah',
      subtitle: 'Kodashim Kalim · 2 stages · Single pouring opposite the Yesod',
      overview: 'Follow the firstborn (Bechor) and animal tithe (Ma’aser Beheimah) — which share the single-pouring blood law with Korban Pesach: tithing every tenth animal under the ochre rod, slaughter anywhere in the Azarah without Semichah, one pouring against a wall above the Yesod, and their distinct eating laws.',
    },
    he: {
      title: 'בכור ומעשר בהמה',
      subtitle: 'קדשים קלים · שני שלבים · מתנה אחת בשפיכה כנגד היסוד',
      overview: 'סדר הבכור ומעשר הבהמה (השווים במתן דמם לקרבן הפסח): עישור כל עשירי בשבט צבוע בסיקרא, שחיטה בכל העזרה ללא סמיכה, שפיכה אחת על הקיר כנגד היסוד ודיני אכילתם השונים.',
    },
    stages: [
      {
        id: 'bechor_1_tithing_shechitah',
        durationSec: 11,
        korbanStage: 'korban_bechor_maaser',
        en: {
          title: 'Tithing under the rod & slaughter without Semichah',
          subtitle: 'Kodashim Kalim · Slaughtered anywhere in the Azarah',
          narration: 'Every unblemished firstborn male calf, lamb, or kid (Bechor) is given to a Kohen, while every tenth newborn animal leaving the pen is touched with a red-ochre rod and declared Ma’aser. Neither Bechor, Ma’aser, nor Pesach requires Semichah; all three are Kodashim Kalim slaughtered anywhere in the Azarah.',
          citations: [
            vayikra('27:32', 'Every tenth animal passing under the rod is holy to G-d.'),
            zevachim('5:8', 'Bechor, Ma’aser, and Pesach are Kodashim Kalim; slaughtered anywhere in the Azarah.'),
          ],
        },
        he: {
          title: 'עישור תחת השבט ושחיטה ללא סמיכה',
          subtitle: 'קדשים קלים · שחיטה בכל מקום בעזרה',
          narration: 'כל בכור זכר תמים מן הבקר והצאן ניתן לכהן, וכל בהמה עשירית היוצאת מן הדיר מסומנת בשבט צבוע בסיקרא ונקראת מעשר. הבכור, המעשר והפסח אינם טעונים סמיכה, ושחיטתם כקדשים קלים בכל מקום בעזרה.',
          citations: [
            vayikraHe('כז, לב', 'כל אשר יעבור תחת השבט העשירי יהיה קודש לה׳.'),
            zevachimHe('ה, ח', 'הבכור והמעשר והפסח קדשים קלים ושחיטתן בכל מקום בעזרה.'),
          ],
        },
      },
      {
        id: 'bechor_2_pouring_eating',
        durationSec: 12,
        korbanStage: 'korban_bechor_maaser',
        en: {
          title: 'Single pouring opposite the Yesod & eating laws',
          subtitle: 'Matanah Achas · Bechor to Kohanim, Ma’aser to owners',
          narration: 'Instead of two corner throws, the Kohen tilts the Mizrak for one single pouring (Matanah Achas) onto any altar wall resting directly above the Yesod — avoiding the eastern and southern walls beyond their 1-amah corner returns (including the entire southeast corner) in Bayis Sheni, which lacked a Yesod. Emurim burn on the altar; Bechor is eaten by Kohanim and their families for two days and a night, while Ma’aser is eaten by its owners anywhere in Jerusalem for two days and a night (and Pesach on Seder night alone).',
          citations: [
            bamidbar('18:17–18', 'Throwing the blood of the Bechor, burning its fats, and giving its meat to the Kohanim.'),
            zevachim('5:8', 'One pouring opposite the Yesod; distinct eating rules for Bechor, Ma’aser, and Pesach.'),
          ],
        },
        he: {
          title: 'שפיכה אחת כנגד היסוד ודיני האכילה',
          subtitle: 'מתנה אחת · הבכור לכהנים והמעשר לבעלים בירושלים',
          narration: 'במקום שתי זריקות, הכהן מטה את המזרק לשפיכה אחת (מתנה אחת) על קיר המזבח שמעל היסוד — ולא על הכותל המזרחי והדרומי מעבר לאמת היסוד שבפינות (ובכללן קרן דרום־מזרח) בבית שני שחסר בהן יסוד. האימורים מוקטרים; הבכור נאכל לכהנים ולנשיהם ולבניהם לשני ימים ולילה, המעשר נאכל לבעלים ולכל אדם בירושלים לשני ימים ולילה, והפסח נאכל בליל הסדר בלבד.',
          citations: [
            bamidbarHe('יח, יז–יח', 'זריקת דם הבכור, הקטרת חלבו ונתינת בשרו לכהנים.'),
            zevachimHe('ה, ח', 'מתנה אחת ובלבד שייתן כנגד היסוד, והבדלי האכילה בין בכור, מעשר ופסח.'),
          ],
        },
      },
    ],
  },
}

// ---------------------------------------------------------------------------
// The single Korbanos in the earlier eras
// ---------------------------------------------------------------------------
// The stages above describe the later House. In the tents and in the First House these texts take their place, so that no stage there
// speaks of an installation of the Second House or of a place of eating that is not of its time (Zevachim 14:4–8).

type HeadChange = { en: Partial<AvodahSequence['en']>; he: Partial<AvodahSequence['he']> }
interface SingleChanges {
  readonly heads: Readonly<Partial<Record<IndividualKorbanSequenceId, HeadChange>>>
  /** By the id of the stage. */
  readonly stages: Readonly<Record<string, StageChange>>
}
type Cited = { readonly en: TorahCitation; readonly he: TorahCitation }

/** Two gifts that are four, for the Olah, the Asham, the Shelamim and the Todah. */
const twoThrows = (w: EraWords, verse: Cited, mishnah: Cited, lead?: Bilingual): StageChange => ({
  en: {
    subtitle: 'Two opposite corners · On the lower half of the altar · The rest at its base',
    narration: `${lead?.en ?? ''}The Kohen throws the blood from the Mizrak at one corner of ${w.altar.en} and then at the corner opposite it. Each throw wets the two walls that meet at its corner, so the blood reaches all four sides. It is given ${w.below.en}. The rest is poured at the base (Yesod) of the altar.`,
    citations: [verse.en, mishnah.en, w.division.en],
  },
  he: {
    subtitle: 'שתי קרנות שזו כנגד זו · בחציו התחתון של המזבח · השיריים אל היסוד',
    narration: `${lead?.he ?? ''}הכהן זורק מן המזרק על קרן אחת של ${w.altar.he} ואחר כך על הקרן שכנגדה. כל זריקה מרטיבה את שני הכתלים הנפגשים בקרן, וכך הדם מגיע לארבע הרוחות. הדם ניתן ${w.below.he}. את השיריים שופכים אל יסוד המזבח.`,
    citations: [verse.he, mishnah.he, w.division.he],
  },
})

interface EatingWords extends Bilingual { readonly ref: string; readonly refHe: string }
const eatenThere = (eaten: EatingWords): Cited => ({
  en: zevachim(eaten.ref, 'Where Kodashim Kalim were eaten in this period.'),
  he: zevachimHe(eaten.refHe, 'מקום אכילת קדשים קלים בתקופה זו.'),
})

/** What the tents and the First House have in common, each in its own words. */
const earlierSingles = (w: EraWords, eaten: EatingWords): SingleChanges => ({
  heads: {
    korban_chatas: {
      en: {
        subtitle: 'Kodshei Kodashim · 3 stages · Blood on the four horns',
        overview: `Trace the outer Chatas (the female goat or sheep of an individual, the he-goat of a Nasi, or the communal goat of a festival): slaughter in the north, four gifts with the finger on the horns of the altar, and eating by male Kohanim in ${w.court.en}.`,
      },
      he: {
        subtitle: 'קדשי קדשים · שלושה שלבים · ארבע מתנות על ארבע הקרנות',
        overview: `סדר החטאת החיצונה (חטאת יחיד, שעיר נשיא ושעירי מועדים): שחיטה בצפון, ארבע מתנות באצבע על קרנות המזבח, ואכילת הבשר לזכרי כהונה ${w.court.he}.`,
      },
    },
    korban_asham: {
      en: { overview: `Follow the six guilt offerings — Gezeilos, Me’ilos, Shifchah Charufah, Nazir, Metzora, and Taluy: restitution plus a fifth where required, Semichah and north slaughter, two opposite blood throws on the lower half of the altar, and eating by male Kohanim in ${w.court.en}.` },
      he: { overview: `סדר ששת האשמות — גזלות, מעילות, שפחה חרופה, נזיר, מצורע ואשם תלוי: השבת קרן וחומש במקומן, סמיכה ושחיטה בצפון, שתי מתנות שהן ארבע בחציו התחתון של המזבח ואכילה לזכרי כהונה ${w.court.he}.` },
    },
    korban_shelamim: {
      en: { overview: `Follow the private Shelamim (cattle, sheep, or goat, male or female): Semichah and slaughter anywhere in ${w.court.en}, two opposite blood throws, waving the breast and right thigh (Tenufah), and eating ${eaten.en} for two days and the night between.` },
      he: { overview: `סדר שלמי יחיד (בקר, כבשים או עזים, זכר או נקבה): סמיכה ושחיטה בכל מקום ${w.court.he}, שתי מתנות שהן ארבע, תנופת חזה ושוק ואימורים, ואכילה ${eaten.he} לשני ימים ולילה אחד.` },
    },
    korban_olas_haof: {
      en: {
        subtitle: 'Kodshei Kodashim · 2 stages · South-eastern corner, on the upper half',
        overview: 'Follow the bird Olah (turtledove or young pigeon): Melikah by thumbnail at the south-eastern corner, pressing the blood out on the upper half of the wall, casting the crop to the place of the ashes, and salting and burning the entire bird on the altar.',
      },
      he: {
        subtitle: 'קדשי קדשים · שני שלבים · קרן דרום־מזרח, בחציו העליון של המזבח',
        overview: 'סדר עולת העוף (תור או בן יונה): מליקה בציפורן בקרן דרום־מזרח, מיצוי הדם על חציו העליון של הקיר, השלכת המוראה למקום הדשן ומליחה והקטרה כליל על המזבח.',
      },
    },
    korban_chatas_haof: {
      en: {
        subtitle: 'Kodshei Kodashim · 2 stages · South-western corner, on the lower half',
        overview: 'Follow the bird Chatas (brought by a Yoledes, Zav, Zavah, or poor Oleh VeYored): standing on the ground at the south-western corner, Melikah of one pipe, sprinkling and pressing out the blood on the lower half of the wall, and eating wholly by male Kohanim.',
      },
      he: {
        subtitle: 'קדשי קדשים · שני שלבים · קרן דרום־מערב, בחציו התחתון של המזבח',
        overview: 'סדר חטאת העוף (ליולדת, זב, זבה ודל בקרבן עולה ויורד): בעמידה על הקרקע בקרן דרום־מערב, מליקת סימן אחד, הזאה ומיצוי על חציו התחתון של הקיר ואכילה כולה לזכרי כהונה.',
      },
    },
  },
  stages: {
    olah_2_zerikah: twoThrows(w,
      { en: vayikra('1:5', 'The sons of Aharon throw the blood round about on the altar.'), he: vayikraHe('א, ה', 'בני אהרן זורקים את הדם על המזבח סביב.') },
      { en: zevachim('5:4', 'The Olah: two gifts that are four.'), he: zevachimHe('ה, ד', 'העולה: שתי מתנות שהן ארבע.') }),
    asham_2_zerikah: twoThrows(w,
      { en: vayikra('7:2', 'Its blood is thrown upon the altar all around.'), he: vayikraHe('ז, ב', '״ואת דמו יזרוק על המזבח סביב״.') },
      { en: zevachim('5:5', 'The Asham: two gifts that are four.'), he: zevachimHe('ה, ה', 'האשם: שתי מתנות שהן ארבע.') },
      { en: 'The blood of the Asham is given like that of the Olah, and not on the horns like that of the Chatas. ', he: 'דם האשם ניתן כדם העולה, ולא על הקרנות כדם החטאת. ' }),
    shelamim_2_zerikah: twoThrows(w,
      { en: vayikra('3:2, 8', 'Throwing the blood of the Shelamim upon the altar all around.'), he: vayikraHe('ג, ב, ח', 'זריקת דם השלמים על המזבח סביב.') },
      { en: zevachim('5:7', 'Shelamim: two gifts that are four.'), he: zevachimHe('ה, ז', 'השלמים: שתי מתנות שהן ארבע.') },
      { en: 'The blood of Shelamim is given like that of the Olah. ', he: 'דם השלמים ניתן כדם העולה. ' }),
    todah_2_zerikah: twoThrows(w,
      { en: vayikra('3:2, 7:14', 'The blood of Shelamim is thrown upon the altar all around; the Todah is one of them.'), he: vayikraHe('ג, ב; ז, יד', 'דם השלמים נזרק על המזבח סביב, והתודה מכללם.') },
      { en: zevachim('5:6', 'The Todah: two gifts that are four.'), he: zevachimHe('ה, ו', 'התודה: שתי מתנות שהן ארבע.') },
      { en: 'The blood of the Todah is given like that of other Shelamim. ', he: 'דם התודה ניתן כדם שאר השלמים. ' }),
    chatas_2_karnos: {
      en: {
        title: 'The blood on the four horns',
        subtitle: 'With the finger · Turning to the right · SE → NE → NW → SW',
        narration: `The blood of an outer Chatas is not thrown from the bowl. The Kohen goes up to the altar, dips his right forefinger into the Mizrak for each horn, and puts the blood on all four in the order of the Mishnah: south-east, north-east, north-west and south-west. He always turns to his right. The blood of the Chatas is given ${w.above.en}. He pours the rest at the base (Yesod) of the altar.`,
        citations: [
          vayikra('4:30, 34', 'Applying blood by finger to the horns and pouring the rest at the base.'),
          zevachim('5:3', 'Four gifts on the four horns, and their order.'),
          w.division.en,
        ],
      },
      he: {
        title: 'מתן הדם על ארבע הקרנות',
        subtitle: 'באצבע · דרך ימין · דרום־מזרח ← צפון־מזרח ← צפון־מערב ← דרום־מערב',
        narration: `דם החטאת החיצונה אינו נזרק מן הכלי. הכהן עולה אל המזבח, טובל את אצבע ימינו במזרק לכל קרן ונותן על ארבע הקרנות כסדר המשנה: דרומית מזרחית, מזרחית צפונית, צפונית מערבית ומערבית דרומית, ופונה תמיד לימינו. דם החטאת ניתן ${w.above.he}. את השיריים הוא שופך אל יסוד המזבח.`,
        citations: [
          vayikraHe('ד, ל, לד', 'לקיחת הדם באצבע על הקרנות ושפיכת השיריים אל היסוד.'),
          zevachimHe('ה, ג', 'ארבע מתנות על ארבע קרנות וסדרן.'),
          w.division.he,
        ],
      },
    },
    olas_haof_1_melikah: {
      en: {
        title: 'Melikah & Mitzui on the upper half of the altar',
        subtitle: 'South-eastern corner · Cutting both pipes by thumbnail',
        narration: `At the south-eastern corner of the altar the Kohen holds the turtledove or young pigeon in one hand and performs Melikah: with his thumbnail he cuts from the back of the neck through both pipes. He then presses the blood out (Mitzui) on the wall ${w.above.en}.`,
        citations: [
          vayikra('1:14–15', 'Melikah of the bird Olah and pressing out its blood upon the altar wall.'),
          zevachim('6:5', 'The Olah of a bird is done above, at the south-eastern corner, and both pipes are cut.'),
          w.division.en,
        ],
      },
      he: {
        title: 'מליקה ומיצוי בחציו העליון של המזבח',
        subtitle: 'קרן דרום־מזרח · חיתוך שני סימנים בציפורן',
        narration: `בקרן דרום־מזרח של המזבח אוחז הכהן בידו האחת את התור או את בן היונה ומולק: הוא חותך בציפורנו ממול העורף את שני הסימנים. אחר כך הוא ממצה את הדם על הקיר ${w.above.he}.`,
        citations: [
          vayikraHe('א, יד–טו', 'מליקת עולת העוף ומיצוי דמה על קיר המזבח.'),
          zevachimHe('ו, ה', 'עולת העוף נעשית למעלה בקרן דרום־מזרח בשני סימנים.'),
          w.division.he,
        ],
      },
    },
    chatas_haof_1_melikah: {
      en: {
        title: 'Melikah & Haza’ah on the lower half of the altar',
        subtitle: 'South-western corner, standing on the ground · One pipe only (not severed)',
        narration: `The Kohen stands on the ground at the south-western corner of the altar. He performs Melikah and cuts only one pipe, the windpipe or the gullet, without severing the head. From the body of the bird he sprinkles of the blood (Haza’ah) on the wall ${w.below.en}.`,
        citations: [
          vayikra('5:8–9', 'Melikah without severing the head; sprinkling blood upon the wall of the altar.'),
          zevachim('6:4', 'The Chatas of a bird is done below, at the south-western corner, and one pipe is cut.'),
          w.division.en,
        ],
      },
      he: {
        title: 'מליקה והזאה בחציו התחתון של המזבח',
        subtitle: 'קרן דרום־מערב, בעמידה על הקרקע · סימן אחד ולא יבדיל',
        narration: `הכהן עומד על הקרקע בקרן דרום־מערב של המזבח. הוא מולק וחותך סימן אחד בלבד, הקנה או הוושט, ואינו מבדיל את הראש מן הגוף. מגוף העוף הוא מזה מן הדם על הקיר ${w.below.he}.`,
        citations: [
          vayikraHe('ה, ח–ט', 'מליקה ממול עורפו ולא יבדיל והזאת מדם החטאת על קיר המזבח.'),
          zevachimHe('ו, ד', 'חטאת העוף נעשית למטה בקרן דרום־מערב בסימן אחד.'),
          w.division.he,
        ],
      },
    },
    bechor_2_pouring_eating: {
      en: {
        subtitle: 'Matanah Achas · Bechor to the Kohanim, Ma’aser to its owners',
        narration: `Instead of two throws at the corners there is one pouring (Matanah Achas): the Kohen tilts the Mizrak and pours the blood on a wall of the altar, opposite its base (Yesod). The Emurim are burned on the altar. The Kohanim and their families eat the Bechor, and the owners eat the Ma’aser, ${eaten.en}, for two days and the night between. The Pesach is eaten only on its own night, by those registered for it.`,
        citations: [
          bamidbar('18:17–18', 'Throwing the blood of the Bechor, burning its fats, and giving its meat to the Kohanim.'),
          zevachim('5:8', 'One pouring opposite the Yesod; distinct eating rules for Bechor, Ma’aser, and Pesach.'),
          eatenThere(eaten).en,
        ],
      },
      he: {
        subtitle: 'מתנה אחת · הבכור לכהנים והמעשר לבעלים',
        narration: `במקום שתי זריקות בקרנות יש כאן שפיכה אחת (מתנה אחת): הכהן מטה את המזרק ושופך את הדם על קיר המזבח כנגד היסוד. האימורים מוקטרים על המזבח. הכהנים ובני ביתם אוכלים את הבכור, והבעלים אוכלים את המעשר, ${eaten.he}, לשני ימים ולילה אחד. הפסח נאכל בלילו בלבד, למנוייו.`,
        citations: [
          bamidbarHe('יח, יז–יח', 'זריקת דם הבכור, הקטרת חלבו ונתינת בשרו לכהנים.'),
          zevachimHe('ה, ח', 'מתנה אחת ובלבד שייתן כנגד היסוד, והבדלי האכילה בין בכור, מעשר ופסח.'),
          eatenThere(eaten).he,
        ],
      },
    },
  },
})

const tentSingles = (era: TentEra): SingleChanges => {
  const eaten = TENT_EATING[era]
  const shared = earlierSingles(TENT_WORDS, eaten)
  return {
    heads: {
      ...shared.heads,
      korban_olah: {
        en: { overview: 'Follow the Olah from start to finish: Semichah and slaughter north of the altar, two opposite blood throws reaching all four sides, flaying, cutting and washing in water, and salting every part for complete burning on the fire of the altar.' },
        he: { overview: 'ליווי קרבן העולה משלב לשלב: סמיכה ושחיטה בצפון המזבח, שתי מתנות שהן ארבע על ארבע הרוחות, הפשט, ניתוח ורחיצה במים, ומליחת כל הנתחים להקטרה כליל על אש המזבח.' },
      },
      korban_chatas_pnimis: {
        en: {
          subtitle: 'Kodshei Kodashim · 3 stages · Blood brought inside the Ohel Moed',
          overview: 'Follow the inner sin offerings (Par Kohen Mashiach, Par He’elem Davar, and Se’irei Avodah Zarah): slaughter in the north, seven sprinklings toward the Paroches and four gifts on the horns of the golden altar inside the Ohel Moed, the rest at the western base of the copper altar, and burning outside the camp.',
        },
        he: {
          subtitle: 'קדשי קדשים · שלושה שלבים · דמה נכנס אל אוהל מועד',
          overview: 'סדר החטאות הפנימיות (פר כהן משיח, פר העלם דבר של ציבור ושעירי עבודה זרה): שחיטה בצפון, שבע הזאות כלפי הפרוכת וארבע מתנות על קרנות מזבח הזהב באוהל מועד, שיריים אל היסוד המערבי של מזבח הנחושת ושריפה מחוץ למחנה.',
        },
      },
      korban_todah: {
        en: {
          overview: `Follow the Thanksgiving offering brought after surviving peril (sea, desert, illness, or prison): slaughter anywhere in the courtyard of the Ohel Moed, two opposite blood throws, and four loaves waved out of forty — thirty matzah and ten chametz — eaten ${eaten.en} within a single day and night.`,
        },
        he: {
          overview: `סדר קרבן התודה המובא על הצלה מסכנה (יורדי הים, הולכי מדברות, חולה ואסיר): שחיטה בכל מקום בחצר אוהל מועד, שתי מתנות שהן ארבע, וארבעים חלות — שלושים מצה ועשר חמץ — הנאכלות ${eaten.he} ליום ולילה אחד בלבד.`,
        },
      },
      korban_menachos: {
        en: { overview: 'Follow the fine-flour meal offering (Soles, Machavas, Marcheshes, or Ma’afeh Tanur): measuring and mixing in a Kli Shareis, touching the southwest corner (Hagashah), scooping an exact three-finger Kometz, burning Kometz and Levonah, and eating the rest as matzah in the courtyard of the Ohel Moed.' },
        he: { overview: 'סדר קרבן המנחה (סולת, מחבת, מרחשת ומאפה תנור): בלילת הסולת והשמן בכלי שרת, הגשה לקרן דרום־מערב, קמיצה מדויקת בשלוש אצבעות, הקטרת הקומץ והלבונה ואכילת השיריים מצות בחצר אוהל מועד.' },
      },
      korban_bechor_maaser: {
        en: { overview: 'Follow the firstborn (Bechor) and animal tithe (Ma’aser Beheimah) — which share the single-pouring blood law with Korban Pesach: tithing every tenth animal under the ochre rod, slaughter anywhere in the courtyard of the Ohel Moed without Semichah, one pouring on the wall of the altar opposite its base, and their distinct eating laws.' },
        he: { overview: 'סדר הבכור ומעשר הבהמה (השווים במתן דמם לקרבן הפסח): עישור כל עשירי בשבט צבוע בסיקרא, שחיטה בכל מקום בחצר אוהל מועד ללא סמיכה, שפיכה אחת על קיר המזבח כנגד היסוד ודיני אכילתם השונים.' },
      },
    },
    stages: {
      ...shared.stages,
      olah_3_hefsheit: {
        en: {
          title: 'Flaying, cutting & washing',
          subtitle: 'The skin to the Kohanim · The innards and legs washed in water',
          narration: 'The Olah is flayed (Hefsheit), and its skin goes to the Kohanim. It is cut into its pieces (Nituach), and the innards and the legs are washed in water.',
          citations: [
            vayikra('1:6, 9', 'Flaying the Olah, cutting it into its pieces, and washing the innards and the legs.'),
            vayikra('7:8', 'The skin of the Olah belongs to the Kohen.'),
          ],
        },
        he: {
          title: 'הפשט, ניתוח ורחיצה',
          subtitle: 'העור לכהנים · הקרב והכרעיים נרחצים במים',
          narration: 'מפשיטים את העולה, ועורה ניתן לכהנים. מנתחים אותה לנתחיה, ורוחצים את הקרב ואת הכרעיים במים.',
          citations: [
            vayikraHe('א, ו, ט', 'הפשטת העולה, ניתוחה לנתחיה ורחיצת הקרב והכרעיים.'),
            vayikraHe('ז, ח', 'עור העולה לכהן.'),
          ],
        },
      },
      olah_4_haktarah: {
        en: {
          subtitle: 'Salt on every part · Wholly offered on the fire',
          narration: 'Every part is salted, carried up the ramp and arranged on the wood on the fire of the copper altar. None of the meat of an Olah is eaten: all of it goes up to Hashem.',
          citations: [
            vayikra('1:8–9', 'The pieces arranged on the wood on the fire, and all of it burned on the altar.'),
            vayikra('2:13', 'Salt on every offering.'),
          ],
        },
        he: {
          subtitle: 'מלח על כל נתח · כולה עולה על האש',
          narration: 'כל נתח נמלח, מועלה בכבש ונערך על העצים אשר על אש מזבח הנחושת. אין אוכלים מבשר העולה כלל: כולה עולה כליל לה׳.',
          citations: [
            vayikraHe('א, ח–ט', 'עריכת הנתחים על העצים אשר על האש, והקטרת הכול המזבחה.'),
            vayikraHe('ב, יג', 'על כל קרבנך תקריב מלח.'),
          ],
        },
      },
      chatas_3_eating: {
        en: {
          subtitle: 'Kodshei Kodashim · Within the curtains · 1 day & 1 night',
          narration: 'The choicest fats and the kidneys (Emurim) are salted and burned on the altar. Male Kohanim eat the meat within the curtains, in the courtyard of the Ohel Moed, that day and the following night until midnight. Their eating completes the owner’s atonement.',
          citations: [
            vayikra('6:19–22', 'Eaten in a holy place, in the courtyard of the Ohel Moed, by every male among the Kohanim.'),
            zevachim('5:3, ' + eaten.ref, 'Kodshei Kodashim are eaten within the curtains; the Chatas by male Kohanim until midnight.'),
          ],
        },
        he: {
          subtitle: 'קדשי קדשים · לפנים מן הקלעים ליום ולילה עד חצות',
          narration: 'מולחים את האימורים ואת הכליות ומקטירים אותם על המזבח. זכרי כהונה אוכלים את הבשר לפנים מן הקלעים, בחצר אוהל מועד, לאותו יום וללילה שלאחריו עד חצות, ובאכילתם נגמרת כפרת הבעלים.',
          citations: [
            vayikraHe('ו, יט–כב', 'נאכלת במקום קדוש בחצר אוהל מועד לכל זכר בכהנים.'),
            zevachimHe('ה, ג; ' + eaten.refHe, 'קודשי קודשים נאכלים לפנים מן הקלעים, והחטאת לזכרי כהונה עד חצות.'),
          ],
        },
      },
      pnimis_1_shechitah: elderSemichah({ en: 'the Ohel Moed', he: 'אוהל מועד' }),
      pnimis_2_heichal: {
        en: {
          title: 'Seven Paroches sprinklings & the horns of the golden altar',
          subtitle: 'Inside the Ohel Moed · Finger dipping for every sprinkling',
          narration: 'In the Kodesh of the Ohel Moed, before the Paroches, the Kohen dips his right forefinger anew for each gift. He sprinkles seven times toward the Paroches and then puts blood on the four horns of the golden incense altar: eleven gifts in all. On Yom Kippur the Kohen Gadol adds those in the Kodesh HaKodashim.',
        },
        he: {
          subtitle: 'בתוך אוהל מועד · טבילת אצבע לכל הזאה ומתנה',
          narration: 'בקודש שבאוהל מועד, לפני הפרוכת, טובל הכהן את אצבע ימינו מחדש לכל מתנה. הוא מזה שבע פעמים כלפי הפרוכת, ואחר כך נותן מן הדם על ארבע קרנות מזבח הקטורת של זהב: אחת עשרה מתנות בסך הכול. ביום הכיפורים מוסיף הכהן הגדול את המתנות שבקודש הקודשים.',
        },
      },
      pnimis_3_burning: {
        en: {
          title: 'The rest at the western base & burning outside the camp',
          subtitle: 'Never eaten · Burned at the place of the ashes',
          narration: 'When the Kohen comes out of the Ohel Moed, he pours the rest of the blood at the western base of the copper altar, the side that faces the entrance. The Emurim are burned on the altar. The skin and all the flesh are carried outside the camp, to the place where the ashes are poured out, and burned there.',
          citations: [
            vayikra('4:7–12, 6:23', 'Pouring the rest at the outer base, burning outside the camp, and the ban on eating an inner Chatas.'),
            zevachim('5:2', 'The rest of the blood is poured on the western base of the outer altar.'),
          ],
        },
        he: {
          title: 'השיריים אל היסוד המערבי ושריפה מחוץ למחנה',
          subtitle: 'אינה נאכלת · נשרפת אל שפך הדשן',
          narration: 'בצאתו מאוהל מועד שופך הכהן את שירי הדם אל היסוד המערבי של מזבח הנחושת, שכנגד הפתח. האימורים מוקטרים על המזבח. את העור ואת כל הבשר מוציאים אל מחוץ למחנה, אל שפך הדשן, ושורפים אותם שם.',
          citations: [
            vayikraHe('ד, ז–יב; ו, כג', 'שפיכת השיריים ביסוד, שריפה מחוץ למחנה ואיסור אכילת חטאת פנימית.'),
            zevachimHe('ה, ב', 'שיירי הדם נשפכים על יסוד מערבי של מזבח החיצון.'),
          ],
        },
      },
      asham_3_eating: {
        en: {
          subtitle: 'Kodshei Kodashim · Within the curtains · 1 day & 1 night',
          narration: 'The Emurim — the tail fat, the inner fats and the kidneys — are salted and burned on the altar. Like the outer Chatas, the meat of the Asham is eaten only by male Kohanim, within the curtains, in the courtyard of the Ohel Moed, that day and the following night until midnight.',
          citations: [
            vayikra('7:3–7', 'Burning the Emurim; “Like the Chatas, so is the Asham” — eaten by male Kohanim in a holy place.'),
            zevachim('5:5, ' + eaten.ref, 'Kodshei Kodashim are eaten within the curtains; the Asham by male Kohanim until midnight.'),
          ],
        },
        he: {
          subtitle: 'קדשי קדשים · לפנים מן הקלעים ליום ולילה עד חצות',
          narration: 'האימורים — האליה, החלבים והכליות — נמלחים ומוקטרים על המזבח. כחטאת כאשם: בשרו נאכל לזכרי כהונה בלבד, לפנים מן הקלעים, בחצר אוהל מועד, לאותו יום וללילה שלאחריו עד חצות.',
          citations: [
            vayikraHe('ז, ג–ז', 'הקטרת האימורים ודין כחטאת כאשם לאכילת זכרי כהונה במקום קדוש.'),
            zevachimHe('ה, ה; ' + eaten.refHe, 'קודשי קודשים נאכלים לפנים מן הקלעים, והאשם לזכרי כהונה עד חצות.'),
          ],
        },
      },
      shelamim_1_shechitah: {
        en: {
          title: 'Semichah & slaughter anywhere in the courtyard',
          narration: 'Shelamim are brought as a vow or a gift, and they are Kodashim Kalim. The owner leans both hands on the head of the animal. It may be slaughtered anywhere in the courtyard of the Ohel Moed, also south of the altar, and a Kohen receives its blood in a Mizrak.',
          citations: [
            vayikra('3:1–2', 'Male or female unblemished animal; Semichah and slaughter at the entrance of the Ohel Moed.'),
            zevachim('5:7', 'Shelamim are Kodashim Kalim, and need not be slaughtered in the north.'),
          ],
        },
        he: {
          title: 'סמיכה ושחיטה בכל מקום בחצר',
          narration: 'השלמים באים בנדר או בנדבה, והם קדשים קלים. הבעלים סומך את שתי ידיו על ראש הבהמה. שחיטתם כשרה בכל מקום בחצר אוהל מועד, אף בדרום המזבח, וכהן מקבל את דמם במזרק.',
          citations: [
            vayikraHe('ג, א–ב', 'זכר או נקבה תמים, סמיכה ושחיטה פתח אוהל מועד.'),
            zevachimHe('ה, ז', 'השלמים קדשים קלים ואינם טעונים צפון.'),
          ],
        },
      },
      shelamim_3_tenufah_eating: {
        en: {
          title: 'Tenufah, Emurim & eating',
          subtitle: 'Breast & right thigh to the Kohanim · 2 days & the night between',
          narration: `The Kohen places his hands beneath the owner’s hands, and together they wave the Emurim with the breast and the right thigh (Chazeh V’Shok): forward and back, up and down. The Emurim are burned on the altar, and the breast and the thigh go to the Kohanim and their families. The owner and the household eat the rest ${eaten.en}, for two days and the night between.`,
          citations: [
            vayikra('7:15–16, 29–34', 'Waving the Emurim, breast, and right thigh; eating for two days and one night.'),
            zevachim('5:7', 'Shelamim are eaten by anyone who is pure, for two days and one night.'),
            eatenThere(eaten).en,
          ],
        },
        he: {
          title: 'תנופה, אימורים ואכילה',
          narration: `הכהן מניח את ידיו מתחת לידי הבעלים ומניפים יחד את האימורים עם החזה ושוק הימין: מוליך ומביא, מעלה ומוריד. האימורים מוקטרים על המזבח, והחזה והשוק ניתנים לכהנים ולמשפחותיהם. את השאר אוכלים הבעלים ובני ביתם ${eaten.he}, לשני ימים ולילה אחד.`,
          citations: [
            vayikraHe('ז, טו–טז, כט–לד', 'תנופת האימורים, החזה והשוק ואכילה לשני ימים ולילה.'),
            zevachimHe('ה, ז', 'השלמים נאכלים לכל אדם טהור לשני ימים ולילה אחד.'),
            eatenThere(eaten).he,
          ],
        },
      },
      todah_1_shechitah: {
        en: {
          subtitle: 'Kodashim Kalim · Semichah & slaughter anywhere in the courtyard',
          narration: 'One saved from danger brings a Todah animal with forty loaves, ten of each kind: matzah challos, thin wafers (rekikin), scalded flour (revuchah), and leavened chametz. The owner leans both hands on the animal, and it is slaughtered anywhere in the courtyard of the Ohel Moed. The slaughter makes the loaves holy.',
        },
        he: {
          narration: 'הניצול מסכנה מביא בהמת תודה ועימה ארבעים לחמים — עשר חלות מצה, עשרה רקיקים, עשר חלות רבוכה ועשר חלות חמץ. הבעלים סומך עליה, ושוחטים אותה בכל מקום בחצר אוהל מועד. בשחיטת התודה מתקדשים ארבעים הלחמים.',
        },
      },
      todah_3_loaves_feast: todahFeast(eaten, eatenThere(eaten)),
      menachos_3_haktarah_shirayim: {
        en: {
          title: 'Haktarah & eating the unleavened Shirayim',
          subtitle: 'Kometz & all Levonah burned · Male Kohanim in the courtyard',
          narration: 'All of the frankincense is gathered onto the Kometz, salted, and burned on the altar fire. Once the Kometz is burned, male Kohanim eat the remaining flour (Shirayim) as matzah in the courtyard of the Ohel Moed that day and night. (A Kohen’s own Minchah, such as the daily Chavitin, is wholly burned.)',
        },
        he: {
          subtitle: 'הקומץ וכל הלבונה לאש · השיריים לזכרי כהונה בחצר',
          narration: 'מלקטים את כל הלבונה אל תוך הקומץ, מולחים ומקטירים על האש. משהוקטר הקומץ מותרים השיריים באכילה כמצות לזכרי כהונה בחצר אוהל מועד, לאותו יום וללילה. (מנחת כהן, כגון החביתין שבכל יום, כולה כליל לאש.)',
        },
      },
      olas_haof_2_haktarah: {
        en: {
          subtitle: 'The place of the ashes, east of the altar · Wholly burned on the fire',
          narration: 'The Kohen removes the crop with its feathers and casts it beside the altar on the east, at the place of the ashes. He splits the bird by its wings without separating them, salts the head and the body, and burns the entire bird on the fire of the copper altar.',
        },
        he: {
          subtitle: 'מקום הדשן ממזרח למזבח · כולה עולה לאש',
          narration: 'הכהן מסיר את המוראה בנוצתה ומשליך אותה אצל המזבח קדמה, אל מקום הדשן. הוא משסע את העוף בכנפיו בלא להבדיל, מולח את הראש ואת הגוף ומקטיר את כולו על אש מזבח הנחושת.',
        },
      },
      chatas_haof_2_mitzui_eating: {
        en: {
          title: 'Mitzui at the base & eating by male Kohanim',
          subtitle: 'Nothing burned on the fire · Wholly eaten in the courtyard',
          narration: 'The Kohen presses out the rest of the blood at the base of the altar (Mitzui). Unlike the Chatas of an animal, nothing of a Chatas HaOf is burned on the altar. Male Kohanim eat all of it within the curtains, in the courtyard of the Ohel Moed, that day and the following night until midnight.',
        },
        he: {
          subtitle: 'אין ממנה כלום לאישים · נאכלת כולה לזכרי כהונה בחצר',
          narration: 'הכהן ממצה את שאר הדם אל יסוד המזבח. בניגוד לחטאת בהמה, אין מחטאת העוף שום חלק המוקטר על האש. זכרי כהונה אוכלים את כולה לפנים מן הקלעים, בחצר אוהל מועד, לאותו יום וללילה עד חצות.',
        },
      },
      bechor_1_tithing_shechitah: {
        en: {
          subtitle: 'Kodashim Kalim · Slaughtered anywhere in the courtyard',
          narration: 'Every unblemished firstborn male calf, lamb, or kid (Bechor) is given to a Kohen, while every tenth newborn animal leaving the pen is touched with a red-ochre rod and declared Ma’aser. Neither Bechor, Ma’aser, nor Pesach requires Semichah; all three are Kodashim Kalim slaughtered anywhere in the courtyard of the Ohel Moed.',
          citations: [
            vayikra('27:32', 'Every tenth animal passing under the rod is holy to Hashem.'),
            zevachim('5:8', 'Bechor, Ma’aser, and Pesach are Kodashim Kalim, and need not be slaughtered in the north.'),
          ],
        },
        he: {
          subtitle: 'קדשים קלים · שחיטה בכל מקום בחצר',
          narration: 'כל בכור זכר תמים מן הבקר והצאן ניתן לכהן, וכל בהמה עשירית היוצאת מן הדיר מסומנת בשבט צבוע בסיקרא ונקראת מעשר. הבכור, המעשר והפסח אינם טעונים סמיכה, ושחיטתם כקדשים קלים בכל מקום בחצר אוהל מועד.',
          citations: [
            vayikraHe('כז, לב', 'כל אשר יעבור תחת השבט העשירי יהיה קודש לה׳.'),
            zevachimHe('ה, ח', 'הבכור והמעשר והפסח קדשים קלים ואינם טעונים צפון.'),
          ],
        },
      },
    },
  }
}

const rishonSingles = (): SingleChanges => {
  const shared = earlierSingles(RISHON_WORDS, { en: 'anywhere within the walls of Jerusalem', he: 'בכל ירושלים לפנים מן החומה', ref: '14:8', refHe: 'יד, ח' })
  return {
    heads: {
      ...shared.heads,
      korban_olah: {
        en: { overview: 'Follow the Olah from start to finish: Semichah and slaughter north of the altar, two opposite blood throws reaching all four sides, flaying, cutting and rinsing with the water of the ten lavers, and salting every limb for complete burning on the fire of the altar.' },
        he: { overview: 'ליווי קרבן העולה משלב לשלב: סמיכה ושחיטה בצפון המזבח, שתי מתנות שהן ארבע על ארבע הרוחות, הפשט, ניתוח והדחה במי עשרת הכיורות, ומליחת כל האברים להקטרה כליל על אש המזבח.' },
      },
    },
    stages: {
      ...shared.stages,
      olah_3_hefsheit: {
        en: {
          title: 'Flaying, cutting & rinsing',
          subtitle: 'The ten lavers of Shlomo · The skin to the Kohanim',
          narration: 'The Olah is flayed (Hefsheit), and its skin goes to the Kohanim. It is cut into its limbs (Nituach). In Shlomo’s House the parts of the Olah are rinsed in the ten lavers on their bronze stands, and the innards and the legs are washed.',
          citations: [
            vayikra('1:6, 9; 7:8', 'Flaying the Olah, cutting it into its limbs, washing the innards and the legs, and the skin that belongs to the Kohen.'),
            divreiHaYamim('4:6', 'Ten lavers to rinse in them the work of the Olah.'),
          ],
        },
        he: {
          title: 'הפשט, ניתוח והדחה',
          subtitle: 'עשרת הכיורות של שלמה · העור לכהנים',
          narration: 'מפשיטים את העולה, ועורה ניתן לכהנים. מנתחים אותה לאבריה. בבית שלמה מדיחים את מעשה העולה בעשרת הכיורות שעל המכונות, ורוחצים את הקרב ואת הכרעיים.',
          citations: [
            vayikraHe('א, ו, ט; ז, ח', 'הפשטת העולה, ניתוחה לנתחיה, רחיצת הקרב והכרעיים, ועורה לכהן.'),
            divreiHaYamimHe('ד, ו', 'עשרה כיורות להדיח בהם את מעשה העולה.'),
          ],
        },
      },
    },
  }
}

/** The changes of the single Korbanos for an era. The later House and the Third have none. */
const singlesByEra: Readonly<Partial<Record<TempleEraId, SingleChanges>>> = {
  mishkan: tentSingles('mishkan'), shiloh: tentSingles('shiloh'), givon: tentSingles('givon'), bayis_rishon: rishonSingles(),
}

/** Classification of each dedicated individual Korban sequence for UI badges. */
export const INDIVIDUAL_KORBAN_CLASSIFICATION: Readonly<Record<IndividualKorbanSequenceId, KorbanClassification>> =
  Object.fromEntries(
    (Object.keys(INDIVIDUAL_KORBAN_DEFS) as IndividualKorbanSequenceId[]).map((id) => [
      id,
      INDIVIDUAL_KORBAN_DEFS[id].classification,
    ]),
  ) as Readonly<Record<IndividualKorbanSequenceId, KorbanClassification>>

function buildIndividualKorbanSequence(id: IndividualKorbanSequenceId, era: TempleEraId): AvodahSequence {
  const def = INDIVIDUAL_KORBAN_DEFS[id]
  const temple = TEMPLE_ERA_MAP[era]
  const views = VIEWS_BY_ERA[era]
  const eraOverview = era === 'bayis_shlishi' ? null : ERA_OVERVIEW[era]
  const changes = singlesByEra[era]
  const en = { ...def.en, ...changes?.heads[id]?.en }
  const he = { ...def.he, ...changes?.heads[id]?.he }
  return {
    id,
    en: { ...en, overview: eraOverview ? `${temple.en.name} · ${eraOverview.en} ${en.overview}` : en.overview },
    he: { ...he, overview: eraOverview ? `${temple.he.name} · ${eraOverview.he} ${he.overview}` : he.overview },
    stages: def.stages.map((s) => ({
      id: s.id,
      durationSec: s.durationSec,
      cameraAmos: KORBAN_STAGE_PLACE[s.id] ? PLACE_VIEWS[KORBAN_STAGE_PLACE[s.id]!][era] : views[s.cameraKind ?? s.korbanStage],
      sceneState: scene(s.korbanStage, { lighting: s.lighting ?? 'midday', ...(s.kohenGadolSpot ? { kohenGadolSpot: s.kohenGadolSpot } : {}) }),
      en: { ...s.en, ...changes?.stages[s.id]?.en },
      he: { ...s.he, ...changes?.stages[s.id]?.he },
    })),
  }
}

/** All 10 dedicated single-Korban sequences in Bayis Shlishi. */
export const INDIVIDUAL_KORBAN_SEQUENCES: Readonly<Record<IndividualKorbanSequenceId, AvodahSequence>> =
  Object.fromEntries(
    (Object.keys(INDIVIDUAL_KORBAN_DEFS) as IndividualKorbanSequenceId[]).map((id) => [
      id,
      buildIndividualKorbanSequence(id, 'bayis_shlishi'),
    ]),
  ) as Readonly<Record<IndividualKorbanSequenceId, AvodahSequence>>

const individualEraSequences = new Map<string, AvodahSequence>()

/** Return any dedicated single-Korban sequence adapted to the chosen era. */
export function getIndividualKorbanSequenceForEra(
  id: IndividualKorbanSequenceId,
  era: TempleEraId,
): AvodahSequence {
  if (era === 'bayis_shlishi') return INDIVIDUAL_KORBAN_SEQUENCES[id]
  const key = `${era}:${id}`
  let cached = individualEraSequences.get(key)
  if (!cached) {
    cached = buildIndividualKorbanSequence(id, era)
    individualEraSequences.set(key, cached)
  }
  return cached
}
