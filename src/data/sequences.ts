import { KOHANIM_STATIONS, MIZBEACH_HAOLAH, type Vec3 } from './dimensions'
import { ERA_LAYOUT, TEMPLE_ERA_MAP, type TempleEraId } from './eras'
import type { TorahCitation } from './sources'

export type SequenceId = 'yom_kippur' | 'tamid'
export type KohenGadolGarmentMode = 'bigdei_zahav' | 'bigdei_lavan'
export type KohenGadolPoseSpot =
  | 'default_heichal'
  | 'azarah_bull'
  | 'lottery_north'
  | 'kodesh_hakodashim'
  | 'paroches_sprinkle'
  | 'ulam_steps'
  | 'mizbeach_top'

export interface SequenceSceneState {
  active: boolean
  sequenceId: SequenceId | null
  stageIndex: number
  lighting: 'tamid_morning' | 'midday' | 'tamid_afternoon' | 'twilight'
  kohenGadolGarments: KohenGadolGarmentMode
  kohenGadolSpot: KohenGadolPoseSpot
  kalpiLotteryVisible: boolean
  crimsonThread: 'none' | 'red' | 'white'
  holyOfHoliesIncense: boolean
  showBullOfferings: boolean
}

interface StageText {
  title: string
  subtitle: string
  narration: string
  garmentBadge?: string
  citations: readonly TorahCitation[]
}

export interface SequenceStage {
  id: string
  durationSec: number
  cameraAmos: { pos: Vec3; target: Vec3; fov?: number }
  sceneState: Omit<SequenceSceneState, 'active' | 'sequenceId' | 'stageIndex'>
  en: StageText
  he: StageText
}

export interface AvodahSequence {
  id: SequenceId
  en: { title: string; subtitle: string; overview: string }
  he: { title: string; subtitle: string; overview: string }
  stages: readonly SequenceStage[]
}

// A complete snapshot per stage allows arbitrary seeking without retaining
// the previous stage's offerings, smoke or garment changes.
const ordinary: SequenceStage['sceneState'] = {
  lighting: 'tamid_morning',
  kohenGadolGarments: 'bigdei_zahav',
  kohenGadolSpot: 'default_heichal',
  kalpiLotteryVisible: false,
  crimsonThread: 'none',
  holyOfHoliesIncense: false,
  showBullOfferings: false,
}

export const DEFAULT_SEQUENCE_STATE: SequenceSceneState = {
  active: false, sequenceId: null, stageIndex: 0, ...ordinary,
}

const white = { ...ordinary, kohenGadolGarments: 'bigdei_lavan' } as const
const camera = (pos: Vec3, target: Vec3, fov: number) => ({ pos, target, fov })
const cite = (work: string, ref: string, note: string): TorahCitation => ({ work, ref, note })
const yoma = (ref: string, note: string) => cite('Mishnah Yoma', ref, note)
const yomaHe = (ref: string, note: string) => cite('משנה יומא', ref, note)
const tamid = (ref: string, note: string) => cite('Mishnah Tamid', ref, note)
const tamidHe = (ref: string, note: string) => cite('משנה תמיד', ref, note)
const order = (note: string) => cite('Rambam, Hilchos Avodas Yom HaKippurim', '4:1', note)
const orderHe = (note: string) => cite('רמב״ם הלכות עבודת יום הכיפורים', 'ד, א', note)
const daily = (ref: string, note: string) => cite('Rambam, Hilchos Temidin UMusafin', ref, note)
const dailyHe = (ref: string, note: string) => cite('רמב״ם הלכות תמידין ומוספין', ref, note)

export const YOM_KIPPUR_SEQUENCE: AvodahSequence = {
  id: 'yom_kippur',
  en: {
    title: 'Yom Kippur · Seder HaAvodah',
    subtitle: 'Five immersions and ten sanctifications',
    overview: 'Follow the Kohen Gadol as he changes between gold and white. Ten scenes trace the order in Yoma and the Rambam, with the Ark shown as in the First Temple.',
  },
  he: {
    title: 'סדר עבודת יום הכיפורים',
    subtitle: 'חמש טבילות ועשרה קידושי ידיים ורגליים',
    overview: 'בעשרה מעמדים נלווה את הכהן הגדול בחילופי בגדי הזהב והלבן, על פי מסכת יומא וסדר העבודה שברמב״ם. הארון מוצג כבימי הבית הראשון.',
  },
  stages: [
    {
      id: 'morning_tamid', durationSec: 10,
      cameraAmos: camera([23, 26, 16], [1, 14, 2], 56),
      sceneState: { ...ordinary, kohenGadolSpot: 'mizbeach_top' },
      en: {
        title: 'The morning Tamid', subtitle: 'First immersion', garmentBadge: 'Bigdei Zahav',
        narration: 'After immersing, the Kohen Gadol dons eight garments and sanctifies his hands and feet. He begins the daily offering, burns incense and tends the lamps.',
        citations: [yoma('3:3–5', 'The first immersion and morning service.'), order('The day begins with the regular morning rites.')],
      },
      he: {
        title: 'תמיד של שחר', subtitle: 'טבילה ראשונה', garmentBadge: 'בגדי זהב',
        narration: 'הכהן הגדול טובל, לובש שמונה בגדים ומקדש את ידיו ורגליו. הוא מתחיל בעבודת התמיד, מקטיר קטורת ומיטיב את הנרות.',
        citations: [yomaHe('ג, ג–ה', 'הטבילה הראשונה ועבודת הבוקר.'), orderHe('תחילת היום כסדר עבודת השחר בכל יום.')],
      },
    },
    {
      id: 'white_linen', durationSec: 9,
      cameraAmos: camera([-28.8, 8.6, -5.4], [-32.4, 6.3, -15.5], 43),
      sceneState: { ...white, kohenGadolSpot: 'ulam_steps' },
      en: {
        title: 'Four garments of linen', subtitle: 'Second immersion', garmentBadge: 'Bigdei Lavan',
        narration: 'He sanctifies his hands and feet, removes the gold garments and immerses. Now dressed in a linen tunic, breeches, sash and turban, he sanctifies again.',
        citations: [cite('Vayikra', '16:4', 'The four linen garments.'), yoma('3:6–7', 'Changing into the morning linen garments.')],
      },
      he: {
        title: 'ארבעה בגדי בד', subtitle: 'טבילה שנייה', garmentBadge: 'בגדי לבן',
        narration: 'הכהן הגדול מקדש ידיים ורגליים, פושט בגדי זהב וטובל. הוא לובש כתונת, מכנסיים, אבנט ומצנפת של בד ושב ומקדש ידיים ורגליים.',
        citations: [cite('ויקרא', 'טז, ד', 'ארבעת בגדי הבד.'), yomaHe('ג, ו–ז', 'לבישת בגדי הלבן של שחרית.')],
      },
    },
    {
      id: 'first_viduy', durationSec: 10,
      cameraAmos: camera([-19, 11, 11], [-30, 6, -2], 59),
      sceneState: { ...white, kohenGadolSpot: 'azarah_bull', showBullOfferings: true },
      en: {
        title: 'The first Viduy', subtitle: 'Between the Ulam and the altar', garmentBadge: 'Bigdei Lavan',
        narration: 'The Kohen Gadol lays both hands on his bull and confesses for himself and his household. The people respond with a blessing.',
        citations: [cite('Vayikra', '16:6', 'Atonement for himself and his household.'), yoma('3:8', 'The bull’s position and the first confession.')],
      },
      he: {
        title: 'וידוי ראשון על הפר', subtitle: 'בין האולם למזבח', garmentBadge: 'בגדי לבן',
        narration: 'הכהן הגדול סומך את שתי ידיו על ראש פרו ומתוודה עליו בעדו ובעד ביתו. העם עונה ״ברוך שם כבוד מלכותו לעולם ועד״.',
        citations: [cite('ויקרא', 'טז, ו', 'כפרה בעדו ובעד ביתו.'), yomaHe('ג, ח', 'מקום הפר ונוסח הווידוי הראשון.')],
      },
    },
    {
      id: 'goat_lottery', durationSec: 12,
      cameraAmos: camera([18.6, 8.1, -21.6], [25, 5.7, -25.9], 48),
      sceneState: { ...white, kohenGadolSpot: 'lottery_north', kalpiLotteryVisible: true, crimsonThread: 'red', showBullOfferings: true },
      en: {
        title: 'The two lots', subtitle: 'East of the altar, to the north', garmentBadge: 'Bigdei Lavan',
        narration: 'He draws two gold lots from the Kalpi, one for Hashem and one for Azazel. A crimson strip marks the goat to be sent away. He returns to the bull to confess for the priests.',
        citations: [yoma('3:9–4:2', 'The lots, the crimson strip and the second confession.'), cite('Bavli Yoma', '39a', 'Rava describes a wooden box. The lots were gold.')],
      },
      he: {
        title: 'הגרלת שני השעירים', subtitle: 'במזרח העזרה, לצפון המזבח', garmentBadge: 'בגדי לבן',
        narration: 'הכהן הגדול מעלה מן הקלפי שני גורלות זהב, אחד לה׳ ואחד לעזאזל. הוא קושר לשון של זהורית בראש השעיר המשתלח וחוזר להתוודות על הפר גם בעד הכהנים.',
        citations: [yomaHe('ג, ט–ד, ב', 'הגורלות, לשון הזהורית והווידוי השני.'), cite('בבלי יומא', 'לט ע״א', 'לדברי רבא הקלפי הייתה של עץ. הגורלות היו של זהב.')],
      },
    },
    {
      id: 'inner_ketores', durationSec: 12,
      cameraAmos: camera([-116.6, 13.5, 4.5], [-122.5, 10.8, 0.1], 49),
      sceneState: { ...white, lighting: 'midday', kohenGadolSpot: 'kodesh_hakodashim', holyOfHoliesIncense: true, crimsonThread: 'red' },
      en: {
        title: 'Incense within the veil', subtitle: 'Kodesh HaKodashim', garmentBadge: 'Bigdei Lavan',
        narration: 'After the bull is slaughtered, he carries coals and finely ground incense inside. He sets the pan between the poles of the Ark and places the incense on the coals. A cloud fills the room.',
        citations: [cite('Vayikra', '16:12–13', 'The cloud covers the Kapores.'), yoma('4:3, 5:1–2', 'After the Ark was removed, the pan rested on the Foundation Stone.')],
      },
      he: {
        title: 'הקטרת הקטורת לפנים ולפנים', subtitle: 'קודש הקודשים', garmentBadge: 'בגדי לבן',
        narration: 'לאחר שחיטת הפר נכנס הכהן הגדול ובידיו מחתת גחלים וכף קטורת דקה מן הדקה. הוא מניח את המחתה בין בדי הארון ונותן את הקטורת על הגחלים. הבית מתמלא עשן.',
        citations: [cite('ויקרא', 'טז, יב–יג', 'ענן הקטורת מכסה את הכפורת.'), yomaHe('ד, ג וכן ה, א–ב', 'משניטל הארון הניח את המחתה על אבן השתייה.')],
      },
    },
    {
      id: 'hazaos', durationSec: 12,
      cameraAmos: camera([-101, 13.2, -4.4], [-110, 11.6, 0], 52),
      sceneState: { ...white, lighting: 'midday', kohenGadolSpot: 'paroches_sprinkle', crimsonThread: 'red' },
      en: {
        title: 'The Haza’os', subtitle: 'Inside, before the Paroches, then at the golden altar', garmentBadge: 'Bigdei Lavan',
        narration: 'First with the bull’s blood and then the goat’s, he sprinkles once upward and seven times downward inside. He repeats the sets toward the curtain, then applies the mixed blood to the golden altar.',
        citations: [yoma('5:3–6', 'Separate sprinklings, mixing and applications to the altar.'), cite('Vayikra', '16:14–19', 'Atonement for the inner sanctuary, Tent and altar.')],
      },
      he: {
        title: 'הזאות הדם', subtitle: 'לפנים, כנגד הפרוכת ועל מזבח הזהב', garmentBadge: 'בגדי לבן',
        narration: 'תחילה מדם הפר ואחר כך מדם השעיר מזה הכהן הגדול אחת למעלה ושבע למטה בקודש הקודשים. הוא חוזר על ההזאות כנגד הפרוכת ונותן מן הדמים המעורבים על מזבח הזהב.',
        citations: [yomaHe('ה, ג–ו', 'ההזאות בנפרד, עירוב הדמים והמתנות על המזבח.'), cite('ויקרא', 'טז, יד–יט', 'כפרת הקודש, אוהל מועד והמזבח.')],
      },
    },
    {
      id: 'azazel', durationSec: 11,
      cameraAmos: camera([-21.5, 11.5, 6.5], [-46, 10.6, 0.4], 60),
      sceneState: { ...white, lighting: 'midday', kohenGadolSpot: 'ulam_steps', crimsonThread: 'white' },
      en: {
        title: 'The goat sent to Azazel', subtitle: 'The crimson strip turns white', garmentBadge: 'Bigdei Lavan',
        narration: 'After confessing for Israel, he entrusts the goat to its escort. Rabbi Yishmael relates that a second strip at the Sanctuary entrance turned white when the goat reached the wilderness.',
        citations: [yoma('6:2–3, 8', 'The confession, the escort and the sign at the entrance.'), cite('Yeshayahu', '1:18', 'Scarlet sins becoming white as snow.')],
      },
      he: {
        title: 'שילוח השעיר לעזאזל', subtitle: 'לשון הזהורית מלבינה', garmentBadge: 'בגדי לבן',
        narration: 'הכהן הגדול מתוודה על עוונות ישראל ומוסר את השעיר לאיש עתי. רבי ישמעאל מספר שכשהגיע השעיר למדבר הלבינה לשון של זהורית שנקשרה בפתח ההיכל.',
        citations: [yomaHe('ו, ב–ג, ח', 'הווידוי, מסירת השעיר והסימן בפתח ההיכל.'), cite('ישעיהו', 'א, יח', 'החטאים המשולים לשני ילבינו כשלג.')],
      },
    },
    {
      id: 'torah_musaf', durationSec: 12,
      cameraAmos: camera([-22, 26, 20], [0, 14, 0], 56),
      sceneState: { ...ordinary, lighting: 'tamid_afternoon', kohenGadolSpot: 'mizbeach_top' },
      en: {
        title: 'Torah reading and Musaf', subtitle: 'Third immersion', garmentBadge: 'Bigdei Zahav',
        narration: 'After reading the Torah he immerses and dons the eight garments again. In the Rambam’s order he offers the outer goat of Musaf, the two rams and the sacrificial portions, then the afternoon Tamid.',
        citations: [yoma('7:1–4', 'The reading and different views on the timing of Musaf.'), order('The afternoon Tamid precedes retrieval of the vessels.')],
      },
      he: {
        title: 'קריאת התורה וקרבנות המוסף', subtitle: 'טבילה שלישית', garmentBadge: 'בגדי זהב',
        narration: 'לאחר קריאת התורה טובל הכהן הגדול וחוזר לשמונת בגדי הזהב. לפי סדר הרמב״ם הוא מקריב את שעיר המוסף החיצון, את אילו ואת איל העם, מקטיר את האימורים ומקריב תמיד של בין הערביים.',
        citations: [yomaHe('ז, א–ד', 'קריאת התורה והמחלוקת בזמני קרבנות המוסף.'), orderHe('תמיד של בין הערביים קודם להוצאת הכלים.')],
      },
    },
    {
      id: 'kaf_machtah', durationSec: 9,
      cameraAmos: camera([-117.4, 12.8, -4.1], [-122.6, 10.6, 0], 51),
      sceneState: { ...white, lighting: 'tamid_afternoon', kohenGadolSpot: 'kodesh_hakodashim' },
      en: {
        title: 'Retrieving the Kaf and Machtah', subtitle: 'Fourth immersion', garmentBadge: 'Bigdei Lavan',
        narration: 'In fresh white linen, the Kohen Gadol enters the innermost room once more. He carries out the incense spoon and the pan that held the glowing coals.',
        citations: [yoma('7:4–5', 'The final entry in white.'), order('He retrieves both vessels before the last change of garments.')],
      },
      he: {
        title: 'הוצאת הכף והמחתה', subtitle: 'טבילה רביעית', garmentBadge: 'בגדי לבן',
        narration: 'בבגדי לבן של בין הערביים נכנס הכהן הגדול פעם אחרונה לקודש הקודשים. הוא מוציא את כף הקטורת ואת המחתה שבה הכניס את הגחלים.',
        citations: [yomaHe('ז, ד–ה', 'הכניסה האחרונה בבגדי לבן.'), orderHe('שני הכלים מוצאים לפני החלפת הבגדים האחרונה לעבודה.')],
      },
    },
    {
      id: 'evening_lamps', durationSec: 11,
      cameraAmos: camera([-89, 14, 6.9], [-96, 11, 3.1], 63),
      sceneState: { ...ordinary, lighting: 'twilight' },
      en: {
        title: 'Evening incense and lamps', subtitle: 'Fifth immersion and the joyful escort', garmentBadge: 'Bigdei Zahav',
        narration: 'Back in gold, he burns the evening incense and lights the Menorah. He sanctifies his hands and feet, changes into his own clothes and is escorted home in joy.',
        citations: [yoma('7:4–5', 'The last rites and the celebration on returning safely.'), order('The evening incense and lamps complete the service.')],
      },
      he: {
        title: 'קטורת והדלקת הנרות', subtitle: 'טבילה חמישית וליווי בשמחה', garmentBadge: 'בגדי זהב',
        narration: 'בבגדי זהב מקטיר הכהן הגדול קטורת של בין הערביים ומדליק את הנרות. הוא מקדש ידיים ורגליים, לובש את בגדי עצמו והעם מלווה אותו לביתו בשמחה.',
        citations: [yomaHe('ז, ד–ה', 'סיום העבודה ויום טוב שעשה בצאתו בשלום מן הקודש.'), orderHe('הקטורת והדלקת הנרות חותמות את העבודה.')],
      },
    },
  ],
}

export const TAMID_SEQUENCE: AvodahSequence = {
  id: 'tamid',
  en: {
    title: 'Korban Tamid · morning service',
    subtitle: 'From the first coals to the song of the day',
    overview: 'Visit eight stations of the morning service. The view at the basin revisits the washing required before each priest begins his service.',
  },
  he: {
    title: 'סדר תמיד של שחר',
    subtitle: 'מתרומת הדשן ועד לשיר של יום',
    overview: 'שמונה תחנות בעבודת הבוקר במקדש. בתחנת הכיור נשוב אל קידוש הידיים והרגליים שכל כהן מקדים לעבודתו.',
  },
  stages: [
    {
      id: 'terumas_hadeshen', durationSec: 10,
      cameraAmos: camera([14, 6.9, 38.8], [8.7, 4.85, 36.1], 46),
      sceneState: { ...ordinary, lighting: 'twilight' },
      en: {
        title: 'Terumas HaDeshen', subtitle: 'Before dawn',
        narration: 'After washing at the basin, the priest chosen by lot takes a pan of spent coals from the altar. He deposits them beside the ramp. His fellow priests gather the remaining ash toward the mound.',
        citations: [tamid('1:4–2:2', 'The first shovelful and the mound of ash.'), daily('2:10–12', 'Removing a portion of ash begins the daily service.')],
      },
      he: {
        title: 'תרומת הדשן', subtitle: 'לפני עלות השחר',
        narration: 'לאחר שקידש ידיים ורגליים חותה הכהן שזכה בפיס מן הגחלים המאוכלות ומניחן לצד הכבש. חבריו גורפים את שאר הדשן אל התפוח.',
        citations: [tamidHe('א, ד–ב, ב', 'חתיית התרומה וצבירת הדשן על התפוח.'), dailyHe('ב, י–יב', 'תרומת הדשן פותחת את עבודת היום.')],
      },
    },
    {
      id: 'maarachos', durationSec: 10,
      cameraAmos: camera([18, 37, 19], [0, 13, 0], 59),
      sceneState: { ...ordinary, lighting: 'twilight' },
      en: {
        title: 'Three fires on the altar', subtitle: 'Arranging the Ma’arachos',
        narration: 'The priests lay wood for the main fire. A second stack supplies glowing coals for the incense. The third keeps fire burning continually on the altar.',
        citations: [tamid('2:3–5', 'The choice of wood and the first two arrangements.'), daily('2:4–9', 'The three daily fires and their purposes.')],
      },
      he: {
        title: 'שלוש מערכות האש', subtitle: 'סידור העצים על המזבח',
        narration: 'הכהנים מסדרים עצים למערכה הגדולה. מן המערכה השנייה נוטלים גחלים לקטורת, והשלישית לקיום אש התמיד על המזבח.',
        citations: [tamidHe('ב, ג–ה', 'בחירת העצים וסידור שתי המערכות הראשונות.'), dailyHe('ב, ד–ט', 'שלוש המערכות שבכל יום ותפקידה של כל אחת.')],
      },
    },
    {
      id: 'kiddush_yadayim_veraglayim', durationSec: 9,
      cameraAmos: camera([-22, 9.5, 14], [-28.4, 5.8, 7], 48),
      sceneState: { ...ordinary },
      en: {
        title: 'Kiddush Yadayim VeRaglayim', subtitle: 'Twelve spouts at the copper Kiyor',
        narration: 'Before serving, each priest bends while standing and places each hand on the foot beneath it. Hands and feet are washed together. Ben Katin’s twelve spouts let twelve priests wash at once.',
        citations: [tamid('1:4, 2:1', 'Washing precedes work at the altar.'), yoma('3:10', 'Ben Katin expanded the two taps to twelve.'), cite('Bavli Zevachim', '19b', 'The standing posture at the basin.')],
      },
      he: {
        title: 'קידוש ידיים ורגליים', subtitle: 'שנים עשר דדים לכיור הנחושת',
        narration: 'לפני עבודתו שוחה כל כהן בעמידה, מניח יד ימין על רגל ימין ויד שמאל על רגל שמאל ומקדש אותן יחד. בזכות שנים עשר הדדים שהתקין בן קטין יכולים שנים עשר כהנים לקדש כאחת.',
        citations: [tamidHe('א, ד וכן ב, א', 'מקדשים לפני העבודה במזבח.'), yomaHe('ג, י', 'בן קטין התקין שנים עשר דדים במקום שניים.'), cite('בבלי זבחים', 'יט ע״ב', 'אופן העמידה בשעת הקידוש.')],
      },
    },
    {
      id: 'shechitah', durationSec: 11,
      cameraAmos: camera([-4.2, 7.7, -18.5], [0.3, 5, -23.5], 48),
      sceneState: { ...ordinary },
      en: {
        title: 'Shechitah north of the altar', subtitle: 'The whole eastern sky has grown light',
        narration: 'Once dawn is confirmed, the morning lamb is brought to the northern rings. The slaughter area has 24 rings, hooks on short posts called Nanasim, and eight marble tables for rinsing.',
        citations: [tamid('3:2–5, 4:1–2', 'The dawn signal, the golden cup of water for the lamb and the morning offering.'), cite('Mishnah Middos', '3:5', 'The rings and hooks.'), cite('Mishnah Shekalim', '6:4', 'Eight marble tables.')],
      },
      he: {
        title: 'שחיטת התמיד בצפון המזבח', subtitle: 'האיר פני כל המזרח',
        narration: 'משנודע שהאיר המזרח מביאים את כבש התמיד לטבעות שבצפון. בבית המטבחיים עשרים וארבע טבעות, אונקליות על גבי ננסים ושמונה שולחנות שיש להדחה.',
        citations: [tamidHe('ג, ב–ה וכן ד, א–ב', 'בדיקת אור השחר, השקיית הכבש בכוס של זהב ושחיטת תמיד של שחר.'), cite('משנה מדות', 'ג, ה', 'הטבעות והאונקליות.'), cite('משנה שקלים', 'ו, ד', 'שמונת שולחנות השיש.')],
      },
    },
    {
      id: 'hatavas_haneiros', durationSec: 11,
      cameraAmos: camera([-105, 13.7, 3.9], [-97.6, 10.9, 4], 64),
      sceneState: { ...ordinary },
      en: {
        title: 'Tending the lamps', subtitle: 'The Menorah and the inner altar',
        narration: 'One priest clears the golden altar. Another tends the Menorah, cleaning the lamps and preparing oil and wicks. The tending of five lamps is separated from that of the remaining two.',
        citations: [tamid('3:9, 6:1', 'The inner altar and two visits to the lamps.'), daily('3:10–12, 6:1–4', 'Cleaning the lamps and the order of the morning rites.')],
      },
      he: {
        title: 'הטבת הנרות ודישון המזבח הפנימי', subtitle: 'המנורה ומזבח הזהב בהיכל',
        narration: 'כהן אחד מדשן את מזבח הזהב וחברו מיטיב את נרות המנורה, מנקה אותם ומכין שמן ופתילות. מפסיקים בין הטבת חמישה נרות להטבת שני הנרות הנותרים.',
        citations: [tamidHe('ג, ט וכן ו, א', 'דישון המזבח ושתי הכניסות להטבת הנרות.'), dailyHe('ג, י–יב וכן ו, א–ד', 'ניקוי הנרות וסדר עבודת השחר.')],
      },
    },
    {
      id: 'haktaras_haketores', durationSec: 10,
      cameraAmos: camera([-99, 12.8, -3.4], [-94.6, 11.3, 0], 48),
      sceneState: { ...ordinary },
      en: {
        title: 'The morning Ketores', subtitle: 'The Magrefah sounds outside',
        narration: 'The signal between the Ulam and the altar calls the priests and Levites to their stations. Inside the Heichal, one priest spreads the coals. When instructed, the next offers the incense.',
        citations: [tamid('5:6, 6:2–3', 'The signal, coals and incense.'), daily('3:1–9', 'The twice-daily incense service.')],
      },
      he: {
        title: 'הקטרת קטורת של שחר', subtitle: 'קול המגרפה נשמע בעזרה',
        narration: 'קול המגרפה בין האולם למזבח קורא לכהנים וללויים למקומותיהם. בהיכל מרדד כהן אחד את הגחלים על המזבח, וכשניתנת הרשות מקטיר חברו את הקטורת.',
        citations: [tamidHe('ה, ו וכן ו, ב–ג', 'קול המגרפה, הגחלים והקטורת.'), dailyHe('ג, א–ט', 'סדר הקטורת פעמיים ביום.')],
      },
    },
    {
      id: 'birchas_kohanim', durationSec: 9,
      cameraAmos: camera([-33, 11.8, 0], [-48, 10.5, 0], 48),
      sceneState: { ...ordinary },
      en: {
        title: 'Birchas Kohanim', subtitle: 'On the steps of the Ulam',
        narration: 'The priests stand on the steps and raise their hands above their heads. In the Temple they recite the three verses of the priestly blessing as a single blessing.',
        citations: [cite('Bamidbar', '6:22–27', 'The blessing given to Aharon and his sons.'), tamid('7:2', 'The position and manner of blessing in the Temple.')],
      },
      he: {
        title: 'ברכת כהנים', subtitle: 'על מעלות האולם',
        narration: 'הכהנים עומדים על המעלות ונושאים את כפיהם למעלה מראשיהם. במקדש אומרים את שלושת הפסוקים של ברכת כהנים כברכה אחת.',
        citations: [cite('במדבר', 'ו, כב–כז', 'הברכה שנמסרה לאהרן ולבניו.'), tamidHe('ז, ב', 'מקום הברכה ואופן נשיאת הכפיים במקדש.')],
      },
    },
    {
      id: 'nisuch_hayayin', durationSec: 12,
      cameraAmos: camera([-17.3, 15.9, 12.7], [-11.7, 13.5, 11.8], 46),
      sceneState: { ...ordinary },
      en: {
        title: 'Wine and the song of the day', subtitle: 'Silver trumpets and the Levites on the Duchan',
        narration: 'Two priests sound silver trumpets. As the wine is poured, the signal is given and the Levites sing the psalm appointed for that day. At each break the trumpets sound and the people bow.',
        citations: [tamid('7:3–4', 'The libation, the pauses and the daily psalms.'), cite('Mishnah Sukkah', '4:9', 'Silver bowls with two fine spouts at the south-western corner.'), cite('Bamidbar', '10:2, 8–10', 'Silver trumpets in the hands of the priests.')],
      },
      he: {
        title: 'ניסוך היין ושיר של יום', subtitle: 'חצוצרות הכסף והלויים על הדוכן',
        narration: 'שני כהנים תוקעים בחצוצרות כסף. עם ניסוך היין ניתן האות והלויים שרים את המזמור המיוחד לאותו יום. בכל פרק תוקעים בחצוצרות והעם משתחווה.',
        citations: [tamidHe('ז, ג–ד', 'הניסוך, הפסקות השירה ומזמורי ימות השבוע.'), cite('משנה סוכה', 'ד, ט', 'ספלי כסף ובהם שני חוטמים דקים בקרן דרומית מערבית.'), cite('במדבר', 'י, ב, ח–י', 'חצוצרות הכסף בידי הכהנים.')],
      },
    },
  ],
}

export const AVODAH_SEQUENCES: Readonly<Record<SequenceId, AvodahSequence>> = {
  yom_kippur: YOM_KIPPUR_SEQUENCE,
  tamid: TAMID_SEQUENCE,
}

type EarlierEra = Exclude<TempleEraId, 'bayis_shlishi'>
type PriestSpot = { pos: Vec3; yaw: number }
const west = -Math.PI / 2
const east = Math.PI / 2
const standing = (x: number, y: number, z = 0, yaw = west): PriestSpot => ({ pos: [x, y, z], yaw })
const { mishkan, bayis_rishon: first, bayis_sheni: second, sacredPoint } = ERA_LAYOUT
const { kohanim, ulam } = second.levels
const gadol = KOHANIM_STATIONS.find(s => s.id === 'gadol')!
const fire = MIZBEACH_HAOLAH.maarachos[0].position

const mishkanSpots = {
  default_heichal: standing(-113.7, 0.04),
  azarah_bull: standing(-71, 0.04, -3),
  lottery_north: standing(-49, 0.04, -10),
  kodesh_hakodashim: standing(mishkan.aron[0] + 2.3, 0.04),
  paroches_sprinkle: standing(mishkan.parochesX + 1.5, 0.04),
  ulam_steps: standing(mishkan.tent.x1 + 2, 0.04, 0, east),
  mizbeach_top: standing(mishkan.altar[0], 3.05, 2.35, Math.PI),
}

const secondTempleSpots = {
  default_heichal: standing(-93.5, ulam + 0.08),
  azarah_bull: standing(-33, kohanim + 0.04, -3),
  lottery_north: standing(8, kohanim + 0.04, -22),
  kodesh_hakodashim: standing(sacredPoint[0] + 2, ulam + 0.08),
  paroches_sprinkle: standing(-110, ulam + 0.08),
  ulam_steps: standing(second.heichalEast + 0.5, ulam, 0, east),
  mizbeach_top: standing(second.altar[0] + 2, kohanim + 9, 13, Math.PI),
}

// Feet rest on the finished meshes in templeEras.ts, including the stone pavement
// and thin gold floors above the structural levels. Yaw is from local +Z.
const priestSpots: Record<TempleEraId, Record<KohenGadolPoseSpot, PriestSpot>> = {
  mishkan: mishkanSpots,
  shiloh: mishkanSpots,
  bayis_rishon: {
    default_heichal: standing(-109, 0.08),
    azarah_bull: standing(-38, 0.06, -3),
    lottery_north: standing(9, 0.06, -18),
    kodesh_hakodashim: standing(sacredPoint[0] + 2.3, 0.08),
    paroches_sprinkle: standing(-112.6, 0.08, -1.4),
    ulam_steps: standing(first.house.x1 + 9, 0.12, 0, east),
    mizbeach_top: standing(first.altar[0], 10.1, 9.2, Math.PI),
  },
  bayis_sheni_ezra: secondTempleSpots,
  bayis_sheni: secondTempleSpots,
  // Keep the existing Avodah cast and its altar-fire bearing for the main scene.
  bayis_shlishi: {
    default_heichal: { pos: gadol.position, yaw: gadol.facing },
    azarah_bull: standing(-30.2 + 1.13, 4, -2.4 + 2.2),
    lottery_north: standing(24.3 + 1.75, 4, -26),
    kodesh_hakodashim: standing(-121.3, 9),
    paroches_sprinkle: standing(-108, 9),
    ulam_steps: standing(-49.62, 9, 0, east),
    mizbeach_top: standing(3.5, MIZBEACH_HAOLAH.topY, 4.5, Math.atan2(fire[0] - 3.5, fire[2] - 4.5)),
  },
}

export function getEraKohenGadolSpotAmos(spot: KohenGadolPoseSpot, era: TempleEraId): PriestSpot {
  return priestSpots[era][spot]
}

/** Where the vessels and offerings of a stage stand. `goat` is the one that is sent to Azazel. */
export type RitePlace = 'immersion' | 'lots' | 'goat' | 'pan' | 'blood' | 'ashes' | 'lamb' | 'lamps' | 'ketores' | 'wine'

const bearing = { southEast: 0.5, southWest: -Math.PI / 4 }
const tentPlaces: Record<RitePlace, PriestSpot> = {
  immersion: standing(-86, 0.04, -11, bearing.southEast),
  lots: standing(mishkanSpots.lottery_north.pos[0] - 1.75, 0.04, mishkanSpots.lottery_north.pos[2]),
  goat: standing(mishkan.tent.x1 + 4.4, 0.04, 2.2, east),
  pan: standing(mishkan.aron[0] + 1.75, 0.05),
  blood: standing(mishkan.parochesX + 2.4, 0.04, 2, 0),
  // Beside the altar on the east (Vayikra 1:16), by the foot of the ramp.
  ashes: standing(mishkan.altar[0] + 2.9, 0.04, 8.6, east),
  lamb: standing(mishkan.altar[0] - 0.6, 0.04, -7.6),
  lamps: standing(-107.4, 0.04, 1.2, 0),
  ketores: standing(mishkanSpots.default_heichal.pos[0] - 0.9, 0.04, 1.9, 0),
  // Clear of the staves of the altar.
  wine: standing(mishkan.altar[0] - 5, 0.04, 5.2, bearing.southWest),
}
const secondTemplePlaces: Record<RitePlace, PriestSpot> = {
  immersion: standing(-40, kohanim + 0.04, -24, bearing.southEast),
  lots: standing(secondTempleSpots.lottery_north.pos[0] - 1.75, kohanim + 0.04, secondTempleSpots.lottery_north.pos[2]),
  // South of the steps. On the other side the laver would hide it.
  goat: standing(-42.5, kohanim + 0.04, 14.6, east),
  pan: standing(sacredPoint[0] + 0.5, ulam + 3 / 24),
  blood: standing(-109.4, ulam + 0.08, 2.4, 0),
  ashes: standing(second.altar[0] + 9.4, kohanim + 0.04, 36, east),
  lamb: standing(second.altar[0], kohanim + 0.04, -23.5),
  lamps: standing(-98.3, ulam + 0.08, 5.1, 0),
  ketores: standing(secondTempleSpots.default_heichal.pos[0] - 1.1, ulam + 0.08, 2, 0),
  wine: standing(second.altar[0] - 11.9, kohanim + 9, 11.9, bearing.southWest),
}
const ritePlaces: Record<TempleEraId, Record<RitePlace, PriestSpot>> = {
  mishkan: tentPlaces,
  shiloh: tentPlaces,
  bayis_rishon: {
    immersion: standing(-38, 0.06, -17, bearing.southEast),
    lots: standing(9 - 1.75, 0.06, -18),
    goat: standing(first.house.x1 + 13, 0.06, 2.2, east),
    pan: standing(sacredPoint[0] + 1.75, 0.09),
    blood: standing(-111.4, 0.08, 1.2, 0),
    ashes: standing(first.altar[0] + 5.7, 0.06, 31, east),
    lamb: standing(first.altar[0], 0.06, -19.6),
    lamps: standing(-93.4, 0.08, 5.1, 0),
    ketores: standing(-110.1, 0.08, 2, 0),
    wine: standing(first.altar[0] - 12, 0.06, 12, bearing.southWest),
  },
  bayis_sheni_ezra: secondTemplePlaces,
  bayis_sheni: secondTemplePlaces,
  bayis_shlishi: {
    immersion: standing(-32.5, 4, -15.5, bearing.southEast),
    lots: standing(24.3, 4, -26),
    goat: standing(-37.6, 4, 1.8, east),
    pan: standing(sacredPoint[0] + 1.75, 9.05),
    blood: standing(-106.8, 9, 2.4, 0),
    // Ten amos from the foot of the ramp and three tefachim from its side. Tamid 1:4.
    ashes: standing(9.4, 4, 36, east),
    lamb: standing(0, 4, -23.5),
    lamps: standing(-100.1, 9, 5.5, 0),
    ketores: standing(gadol.position[0] - 1.1, 9, 2, 0),
    wine: standing(-11.9, MIZBEACH_HAOLAH.topY, 11.9, bearing.southWest),
  },
}

export function getEraRitePlaceAmos(place: RitePlace, era: TempleEraId): PriestSpot {
  return ritePlaces[era][place]
}

/** A view of a rite from a point beside it. Both points turn with the place: +z is the way it faces. */
function viewOf(place: RitePlace, era: TempleEraId, eye: Vec3, look: Vec3, fov: number): SequenceStage['cameraAmos'] {
  const { pos: [x, y, z], yaw } = ritePlaces[era][place]
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)]
  const at = ([a, b, c]: Vec3): Vec3 => [x + a * cos + c * sin, y + b, z - a * sin + c * cos]
  return camera(at(eye), at(look), fov)
}
const immersionView = (era: TempleEraId) => viewOf('immersion', era, [-1.6, 4.6, 10.6], [0.1, 2.3, 0], 43)
const lotteryView = (era: TempleEraId) => {
  const { pos: [x, y, z] } = ritePlaces[era].lots
  // In the court of the tent a Kohen stands to the south-west, so the view is from farther round to the west.
  return isMishkanPlan(era)
    ? camera([x - 6.1, y + 4.2, z + 3.4], [x + 0.7, y + 1.7, z + 0.1], 48)
    : camera([x - 5.7, y + 4.1, z + 4.4], [x + 0.7, y + 1.7, z + 0.1], 48)
}
const ashesView = (era: TempleEraId) => viewOf('ashes', era, [-2.8, 2.9, 4.6], [-0.1, 0.85, -0.7], 46)
const lambView = (era: TempleEraId) => viewOf('lamb', era, [5, 3.7, 4.2], [0, 1, -0.3], 48)

const isMishkanPlan = (era: TempleEraId) => era === 'mishkan' || era === 'shiloh'
const foundationStone: Vec3 = second.stone

// Frame the priest at chest height, except where the object of the rite is on
// the floor. The altar, steps and veil are at different elevations in each era.
function serviceCameras(era: EarlierEra): Record<string, SequenceStage['cameraAmos']> {
  const spots = priestSpots[era]
  const [ax] = ERA_LAYOUT[era].altar
  const [tx, ty, tz] = spots.mizbeach_top.pos
  const [ex, ey] = spots.ulam_steps.pos
  const [hx, hy] = spots.default_heichal.pos
  const [dx, dy] = spots.kodesh_hakodashim.pos
  const [px, py, pz] = spots.paroches_sprinkle.pos
  const [bx, by, bz] = spots.azarah_bull.pos
  const tent = isMishkanPlan(era)
  const sheni = era === 'bayis_sheni' || era === 'bayis_sheni_ezra'
  const [kx, ky, kz] = era === 'bayis_rishon' ? first.sea : ERA_LAYOUT[era].kiyor
  const [mx, mz] = tent ? [-108, 2.9] : sheni ? [-100, 7.5] : [-95, 7.6]
  const reach = tent ? 6 : 11
  const innerTarget: Vec3 = sheni ? foundationStone : [sacredPoint[0], dy + 1.8, 0]
  return {
    morning_tamid: camera([tx + reach, ty + 5, tz + 5], [tx, ty + 1.7, tz], 54),
    white_linen: immersionView(era),
    first_viduy: camera([bx + 2, by + 5, bz + 8], [bx - 1, by + 1.5, bz], 55),
    goat_lottery: lotteryView(era),
    inner_ketores: camera([dx + (tent ? 1.6 : 4), dy + 4, tent ? 3.8 : 5], innerTarget, tent ? 65 : 59),
    hazaos: sheni
      ? camera([-118, ulam + 4.7, -5.5], foundationStone, 60)
      : camera([px + 5, py + 4.6, -3.7], [px, py + 2, pz], 57),
    // In the House of Hordos the wool hangs high in the doorway, so that view stands far back, south of the altar.
    azazel: era === 'bayis_sheni'
      ? camera([-24, 27, 20], [-46.5, 24.6, 0.5], 60)
      : sheni
        ? camera([-31, ulam + 1.8, 21], [-46.5, ulam - 1.2, 5.5], 55)
        : camera([ex + (tent ? 11 : 15), ey + 4.4, 7.5], [ex + 1.5, ey + 1.6, 0.8], 55),
    torah_musaf: camera([tx - reach, ty + 6, tz + 6], [tx, ty + 1, tz], 55),
    kaf_machtah: camera([dx + (tent ? 1.5 : 4), dy + 3.5, tent ? -4 : -5], innerTarget, 62),
    evening_lamps: camera([hx + 5, hy + 4, tent ? 3.5 : 5], [hx - 1, hy + 2, 0], 59),
    terumas_hadeshen: ashesView(era),
    maarachos: camera([ax + reach, ty + reach * 1.7, tz], [ax, ty, 0], 65),
    kiddush_yadayim_veraglayim: era === 'bayis_rishon'
      ? camera([kx + 14, ky + 10, kz + 9], [kx, ky + 5, kz], 51)
      : camera([kx + 4, ky + 4, kz + 5], [kx, ky + 1.5, kz], 47),
    shechitah: lambView(era),
    hatavas_haneiros: camera([mx + 5, hy + 4, tent ? -1 : 3], [mx, hy + (tent ? 1.9 : 1.3), mz], tent ? 54 : 58),
    haktaras_haketores: camera([hx + 3, hy + 4, -3.6], [hx - 2.4, hy + 2, 0], 53),
    // In a court without steps the Kohanim stand beside the doorway, so the view is wider.
    birchas_kohanim: isMishkanPlan(era) ? camera([ex + 13, ey + 4.6, 0], [ex, ey + 2.6, 0], 54) : camera([ex + reach, ey + 3, 0], [ex, ey + 1.8, 0], 54),
    nisuch_hayayin: sheni
      ? viewOf('wine', era, [-3.25, 3.07, 4.4], [0.1, 0.67, 0.1], 46)
      : viewOf('wine', era, [-1.5, 3, tent ? 7.4 : 6.4], [0, tent ? 1.8 : 1, -0.5], tent ? 54 : 48),
  }
}

type StageChange = {
  en: Partial<StageText>
  he: Partial<StageText>
  sceneState?: Partial<SequenceStage['sceneState']>
}
type Changes = Record<string, StageChange>

// Do not project Second Temple installations or the later gold lots into the
// earlier services. Keep the common order, with the source of each change.
const earlierRites: Changes = {
  goat_lottery: {
    en: {
      narration: 'He casts lots over the two goats, one for Hashem and one for Azazel. He returns to his bull to confess for the priests.',
      citations: [cite('Vayikra', '16:7–11', 'The two lots and the bull of the Kohen Gadol.')],
    },
    he: {
      narration: 'הכהן הגדול נותן על שני השעירים גורלות, אחד לה׳ ואחד לעזאזל. הוא חוזר אל פרו ומתוודה בעד הכהנים.',
      citations: [cite('ויקרא', 'טז, ז–יא', 'שני הגורלות ופר הכהן הגדול.')],
    },
  },
  azazel: {
    en: {
      subtitle: 'The confession for Israel',
      narration: 'The Kohen Gadol places both hands on the live goat and confesses the sins of Israel. A designated escort leads the goat into the wilderness.',
      citations: [cite('Vayikra', '16:20–22', 'The confession and the escort.')],
    },
    he: {
      subtitle: 'וידוי על עוונות ישראל',
      narration: 'הכהן הגדול סומך את שתי ידיו על ראש השעיר החי ומתוודה על עוונות ישראל. איש עתי מוליך את השעיר למדבר.',
      citations: [cite('ויקרא', 'טז, כ–כב', 'הווידוי והשילוח ביד איש עתי.')],
    },
  },
  terumas_hadeshen: {
    en: {
      narration: 'Wearing linen, the priest lifts a portion of the ashes left by the burnt offering and sets it beside the altar.',
      citations: [cite('Vayikra', '6:3–4', 'The linen garments and the removal of ashes.')],
    },
    he: {
      narration: 'הכהן לובש בגדי בד, מרים מן הדשן שנותר משרפת העולה ומניחו אצל המזבח.',
      citations: [cite('ויקרא', 'ו, ג–ד', 'בגדי הבד ותרומת הדשן.')],
    },
  },
  shechitah: {
    en: {
      narration: 'At dawn the priests bring the first of the two yearling lambs to the north side of the altar. The second is offered toward evening.',
      citations: [cite('Bamidbar', '28:3–4', 'One lamb each morning and one each afternoon.'), cite('Vayikra', '1:11', 'The north side of the altar.')],
    },
    he: {
      narration: 'עם שחר מביאים הכהנים את הראשון משני הכבשים בני השנה אל צפון המזבח. את השני יקריבו בין הערביים.',
      citations: [cite('במדבר', 'כח, ג–ד', 'כבש אחד בבוקר וכבש שני בין הערביים.'), cite('ויקרא', 'א, יא', 'על ירך המזבח צפונה.')],
    },
  },
  haktaras_haketores: {
    en: {
      subtitle: 'The golden altar before the veil',
      narration: 'As the lamps are tended each morning, fragrant incense burns on the golden altar. The incense is offered again when the lamps are lit toward evening.',
      citations: [cite('Shmos', '30:6–8', 'The place and times of the incense service.')],
    },
    he: {
      subtitle: 'מזבח הזהב לפני הפרוכת',
      narration: 'בכל בוקר בשעת הטבת הנרות מקטירים קטורת סמים על מזבח הזהב. בין הערביים בשעת העלאת הנרות שבים ומקטירים.',
      citations: [cite('שמות', 'ל, ו–ח', 'מקום הקטורת וזמני הקטרתה.')],
    },
  },
}

const mishkanRites: Changes = {
  ...earlierRites,
  morning_tamid: {
    en: { narration: 'After immersing and putting on the eight garments, the Kohen Gadol sanctifies his hands and feet. The morning Tamid opens the day at the 5 × 5 × 3-amah bronze altar.' },
    he: { narration: 'לאחר הטבילה ולבישת שמונת הבגדים מקדש הכהן הגדול ידיים ורגליים. תמיד של שחר פותח את היום על מזבח הנחושת שמידותיו חמש על חמש על שלוש אמות.' },
  },
  first_viduy: {
    en: { subtitle: 'Between the Ohel Moed and the bronze altar' },
    he: { subtitle: 'בין אוהל מועד למזבח הנחושת' },
  },
  inner_ketores: {
    en: {
      subtitle: 'Within the 10 × 10-amah Kodesh HaKodashim',
      narration: 'The Kohen Gadol carries coals and incense beyond the single Paroches. He sets the pan between the poles of the Aron and adds the incense. Its cloud covers the Kapores.',
      citations: [cite('Vayikra', '16:12–13', 'The cloud of incense.'), cite('Shmos', '26:31–34', 'The veil and the Aron.')],
    },
    he: {
      subtitle: 'קודש הקודשים במשכן, עשר על עשר אמות',
      narration: 'הכהן הגדול נושא גחלים וקטורת אל מעבר לפרוכת היחידה. הוא מניח את המחתה בין בדי הארון ונותן את הקטורת על הגחלים. ענן הקטורת מכסה את הכפורת.',
      citations: [cite('ויקרא', 'טז, יב–יג', 'ענן הקטורת.'), cite('שמות', 'כו, לא–לד', 'הפרוכת והארון.')],
    },
  },
  kiddush_yadayim_veraglayim: {
    en: {
      subtitle: 'The copper Kiyor and its stand',
      narration: 'Between the bronze altar and the Ohel Moed, Aharon and his sons wash hands and feet from the Kiyor before entering the Tent or serving at the altar.',
      citations: [cite('Shmos', '30:18–21, 38:8', 'The basin, its stand and the mirrors used for the copper.')],
    },
    he: {
      subtitle: 'כיור הנחושת וכנו',
      narration: 'בין מזבח הנחושת לאוהל מועד רוחצים אהרן ובניו את ידיהם ואת רגליהם מן הכיור לפני הכניסה לאוהל או הגישה לעבודה במזבח.',
      citations: [cite('שמות', 'ל, יח–כא וכן לח, ח', 'הכיור וכנו ומראות הצובאות שמהן נעשו.')],
    },
  },
  hatavas_haneiros: {
    en: { subtitle: 'The Menorah in the 10 × 20-amah Kodesh' },
    he: { subtitle: 'המנורה בקודש שרוחבו עשר אמות ואורכו עשרים' },
  },
  birchas_kohanim: {
    en: {
      subtitle: 'Aharon and his sons',
      narration: 'The priests lift their hands and bless Israel with the three verses entrusted to Aharon and his sons.',
      citations: [cite('Bamidbar', '6:22–27', 'The words of the blessing.'), cite('Vayikra', '9:22', 'Aharon raises his hands.')],
    },
    he: {
      subtitle: 'אהרן ובניו',
      narration: 'הכהנים נושאים את כפיהם ומברכים את ישראל בשלושת הפסוקים שנמסרו לאהרן ולבניו.',
      citations: [cite('במדבר', 'ו, כב–כז', 'נוסח הברכה.'), cite('ויקרא', 'ט, כב', 'אהרן נושא את ידיו.')],
    },
  },
  nisuch_hayayin: {
    en: {
      title: 'The wine libation', subtitle: 'A quarter of a hin',
      narration: 'Along with each lamb of the Tamid come fine flour mixed with oil and a libation of a quarter of a hin of wine.',
      citations: [cite('Shmos', '29:38–42', 'The daily offering at the entrance of the Tent.')],
    },
    he: {
      title: 'ניסוך היין', subtitle: 'רביעית ההין',
      narration: 'עם כל כבש של התמיד מביאים סולת בלולה בשמן ורביעית ההין יין לנסך.',
      citations: [cite('שמות', 'כט, לח–מב', 'עולת התמיד בפתח אוהל מועד.')],
    },
  },
}

const secondTempleRites: Changes = {
  inner_ketores: {
    en: {
      subtitle: 'The golden Machtah on the Even HaShtiyah',
      narration: 'With the Aron hidden, the Kohen Gadol passes between the two curtains and sets the golden Machtah of coals directly on the Even HaShtiyah. He adds the incense and the room fills with smoke.',
      citations: [yoma('4:4, 5:1', 'The golden pan and the two curtains.'), yoma('5:2', 'He places the pan on the stone.'), cite('Bavli Yoma', '52b', 'Yoshiyahu hid the Aron.')],
    },
    he: {
      subtitle: 'מחתת הזהב על אבן השתייה',
      narration: 'משנגנז הארון עובר הכהן הגדול בין שתי הפרוכות ומניח את מחתת הזהב ובה הגחלים ישירות על אבן השתייה. הוא נותן קטורת על הגחלים והבית מתמלא עשן.',
      citations: [yomaHe('ד, ד וכן ה, א', 'מחתת הזהב ושתי הפרוכות.'), yomaHe('ה, ב', 'הנחת המחתה על האבן.'), cite('בבלי יומא', 'נב ע״ב', 'יאשיהו גנז את הארון.')],
    },
  },
  hazaos: {
    sceneState: { kohenGadolSpot: 'kodesh_hakodashim' },
    en: {
      subtitle: 'Returning to the Even HaShtiyah',
      narration: 'With the Aron hidden, the golden Machtah of coals stays where he placed it on the Even HaShtiyah. He returns with the bull’s blood, then the goat’s, sprinkling each once up and seven times down. The curtain and golden altar follow.',
      citations: [yoma('5:2–6', 'The stone, the separate sprinklings and the mixed blood on the altar.')],
    },
    he: {
      subtitle: 'בחזרה אל אבן השתייה',
      narration: 'משנגנז הארון נשארת מחתת הזהב ובה הגחלים במקום שהניח אותה על אבן השתייה. הכהן הגדול חוזר עם דם הפר ואחר כך עם דם השעיר ומזה מכל אחד אחת למעלה ושבע למטה. אחר כך הוא מזה כנגד הפרוכת ונותן על מזבח הזהב.',
      citations: [yomaHe('ה, ב–ו', 'אבן השתייה, ההזאות בנפרד ומתן הדמים המעורבים על המזבח.')],
    },
  },
  kaf_machtah: {
    en: { narration: 'In fresh white linen the Kohen Gadol returns through the double Paroches. He retrieves the incense spoon and lifts the golden Machtah from the Even HaShtiyah.' },
    he: { narration: 'בבגדי לבן של בין הערביים שב הכהן הגדול ועובר בין שתי הפרוכות. הוא מוציא את כף הקטורת ונוטל את מחתת הזהב מעל אבן השתייה.' },
  },
}

const changesByEra: Record<EarlierEra, Changes> = {
  mishkan: mishkanRites,
  shiloh: {
    ...mishkanRites,
    first_viduy: {
      en: { subtitle: 'Between the doorway at Shiloh and the bronze altar' },
      he: { subtitle: 'בין פתח משכן שילה למזבח הנחושת' },
    },
    inner_ketores: {
      en: {
        subtitle: 'Before the Aron HaBris at Shiloh',
        narration: 'Under the curtains spanning Shiloh’s stone walls, the Kohen Gadol passes the Paroches. He sets the pan between the poles of the Aron HaBris. The incense cloud covers the Kapores.',
        citations: [cite('Shmuel I', '3:3', 'The Aron at Shiloh.'), cite('Mishnah Zevachim', '14:6', 'Stone walls under curtains.'), cite('Vayikra', '16:12–13', 'The cloud over the Kapores.')],
      },
      he: {
        subtitle: 'לפני ארון הברית בשילה',
        narration: 'תחת היריעות הפרוסות על כתלי האבן של משכן שילה עובר הכהן הגדול אל מעבר לפרוכת. הוא מניח את המחתה בין בדי ארון הברית וענן הקטורת מכסה את הכפורת.',
        citations: [cite('שמואל א׳', 'ג, ג', 'הארון בשילה.'), cite('משנה זבחים', 'יד, ו', 'בית אבנים ויריעות מלמעלה.'), cite('ויקרא', 'טז, יב–יג', 'הענן שעל הכפורת.')],
      },
    },
    kiddush_yadayim_veraglayim: {
      en: {
        subtitle: 'The Kiyor in the court of Shiloh',
        narration: 'Before approaching the altar or entering the stone sanctuary, the priests wash their hands and feet at the copper Kiyor between the altar and the doorway where Eli sat.',
        citations: [cite('Shmos', '30:18–21', 'The Kiyor and washing before service.'), cite('Shmuel I', '1:9', 'Eli at the doorway.')],
      },
      he: {
        subtitle: 'הכיור בחצר משכן שילה',
        narration: 'לפני הגישה למזבח או הכניסה לבית האבנים רוחצים הכהנים את ידיהם ואת רגליהם בכיור הנחושת שבין המזבח לפתח שבו ישב עלי.',
        citations: [cite('שמות', 'ל, יח–כא', 'הכיור והרחצה לפני העבודה.'), cite('שמואל א׳', 'א, ט', 'עלי ליד הפתח.')],
      },
    },
    birchas_kohanim: {
      en: { ...mishkanRites.birchas_kohanim.en, subtitle: 'At the doorway of Shiloh' },
      he: { ...mishkanRites.birchas_kohanim.he, subtitle: 'בפתח משכן שילה' },
    },
  },
  bayis_rishon: {
    ...earlierRites,
    morning_tamid: {
      en: { narration: 'After his first immersion, the Kohen Gadol puts on the eight garments and sanctifies his hands and feet. The morning Tamid begins at Shlomo’s 20 × 20 × 10-amah bronze altar.' },
      he: { narration: 'לאחר הטבילה הראשונה לובש הכהן הגדול שמונה בגדים ומקדש ידיים ורגליים. עבודת התמיד מתחילה במזבח הנחושת של שלמה שמידותיו עשרים על עשרים על עשר אמות.' },
    },
    inner_ketores: {
      en: {
        subtitle: 'Beneath Shlomo’s ten-amah Cheruvim',
        narration: 'In the Devir, the Aron stands under the wings of the two great Cheruvim. The Kohen Gadol sets the pan between the poles of the Aron and pours the incense over the coals.',
        citations: [cite('Melachim I', '6:23–28, 8:6–7', 'The wings over the Aron.'), yoma('5:1', 'The pan between the poles.')],
      },
      he: {
        subtitle: 'תחת כרובי שלמה שגובהם עשר אמות',
        narration: 'בדביר ניצב הארון תחת כנפי שני הכרובים הגדולים. הכהן הגדול מניח את המחתה בין בדי הארון ונותן את הקטורת על הגחלים.',
        citations: [cite('מלכים א׳', 'ו, כג–כח וכן ח, ו–ז', 'הכנפיים הפרושות על הארון.'), yomaHe('ה, א', 'המחתה בין הבדים.')],
      },
    },
    kiddush_yadayim_veraglayim: {
      en: {
        subtitle: 'Yam Shel Shlomo and the ten lavers',
        narration: 'The great Sea supplied water for the priests to wash. The ten smaller lavers served to rinse the burnt offerings. Each priest sanctifies his hands and feet before service.',
        citations: [cite('Divrei HaYamim II', '4:6', 'Different uses of the Sea and the lavers.'), cite('Shmos', '30:19–21', 'Sanctification before service.')],
      },
      he: {
        subtitle: 'ים שלמה ועשרת הכיורות',
        narration: 'הים הגדול נועד לרחצת הכהנים, ובעשרת הכיורות הדיחו את חלקי העולה. לפני העבודה מקדש כל כהן את ידיו ואת רגליו.',
        citations: [cite('דברי הימים ב׳', 'ד, ו', 'התפקידים השונים של הים והכיורות.'), cite('שמות', 'ל, יט–כא', 'קידוש לפני העבודה.')],
      },
    },
    hatavas_haneiros: {
      en: {
        subtitle: 'The ten Menoros of Shlomo',
        narration: 'Shlomo added ten gold Menoros to Moshe’s Menorah. The Sages disagree whether the lamps were lit on Moshe’s alone or on all of them.',
        citations: [cite('Divrei HaYamim II', '4:7', 'Ten lampstands.'), cite('Bavli Menachos', '99a', 'Which lamps were lit.')],
      },
      he: {
        subtitle: 'עשר המנורות של שלמה',
        narration: 'שלמה הוסיף עשר מנורות זהב על מנורת משה. נחלקו חכמים אם היו מדליקים במנורת משה בלבד או בכולן.',
        citations: [cite('דברי הימים ב׳', 'ד, ז', 'עשר מנורות.'), cite('בבלי מנחות', 'צט ע״א', 'באילו מנורות הדליקו.')],
      },
    },
    birchas_kohanim: {
      en: { subtitle: 'Before the Ulam', narration: 'Facing the people, the priests raise their hands and recite the three verses of Birchas Kohanim as one blessing.' },
      he: { subtitle: 'לפני האולם', narration: 'הכהנים פונים אל העם ונושאים את כפיהם. את שלושת הפסוקים של ברכת כהנים הם אומרים כברכה אחת.' },
    },
  },
  bayis_sheni_ezra: {
    ...earlierRites,
    ...secondTempleRites,
    inner_ketores: {
      en: {
        subtitle: 'The empty Devir of Binyan Olei Bavel',
        narration: 'The returnees rebuilt the House without the Aron. The Kohen Gadol sets the pan of coals on the Even HaShtiyah, three fingerbreadths above the floor, and adds the incense.',
        citations: [yoma('5:2', 'The exposed stone and the pan.'), cite('Bavli Yoma', '21b', 'The Second Temple lacked the Aron.')],
      },
      he: {
        subtitle: 'הדביר הריק בבניין עולי בבל',
        narration: 'עולי בבל בנו את הבית ללא הארון. הכהן הגדול מניח את מחתת הגחלים על אבן השתייה הבולטת שלוש אצבעות מעל הרצפה ונותן את הקטורת על הגחלים.',
        citations: [yomaHe('ה, ב', 'האבן הגלויה והמחתה.'), cite('בבלי יומא', 'כא ע״ב', 'בבית שני חסר הארון.')],
      },
    },
    kiddush_yadayim_veraglayim: {
      en: {
        subtitle: 'The Kiyor of the returning exiles',
        narration: 'Between the Ulam and the altar, each priest sanctifies his hands and feet with water from the Kiyor before beginning the Avodah.',
        citations: [cite('Shmos', '30:18–21', 'Washing before service.'), cite('Mishnah Middos', '3:6', 'The position used for this reconstruction.')],
      },
      he: {
        subtitle: 'הכיור בעזרת עולי בבל',
        narration: 'בין האולם למזבח מקדש כל כהן את ידיו ואת רגליו במי הכיור לפני תחילת העבודה.',
        citations: [cite('שמות', 'ל, יח–כא', 'רחצה לפני העבודה.'), cite('משנה מידות', 'ג, ו', 'מקום הכיור שנבחר לשחזור.')],
      },
    },
    hatavas_haneiros: {
      en: {
        subtitle: 'The Hasmonean Menorah',
        narration: 'The priest tends the lamps each morning. Generations after Zerubavel, the Hasmoneans began with tin-plated iron spits, then made a silver Menorah and finally a golden one.',
        citations: [cite('Shmos', '30:7', 'Tending the lamps.'), cite('Bavli Menachos', '28b', 'The Hasmonean restoration.')],
      },
      he: {
        subtitle: 'מנורת החשמונאים',
        narration: 'הכהן מיטיב את הנרות בכל בוקר. דורות אחרי זרובבל עשו החשמונאים מנורה משפודי ברזל מחופים בדיל, אחר כך מכסף ולבסוף מזהב.',
        citations: [cite('שמות', 'ל, ז', 'הטבת הנרות.'), cite('בבלי מנחות', 'כח ע״ב', 'חידוש המנורה בימי החשמונאים.')],
      },
    },
  },
  bayis_sheni: secondTempleRites,
}

function adaptSequence(sequenceId: SequenceId, era: EarlierEra): AvodahSequence {
  const sequence = AVODAH_SEQUENCES[sequenceId]
  const cameras = serviceCameras(era)
  const temple = TEMPLE_ERA_MAP[era]
  const yomKippur = sequenceId === 'yom_kippur'
  const tentMorning = !yomKippur && isMishkanPlan(era)
  return {
    ...sequence,
    en: {
      ...sequence.en,
      subtitle: tentMorning ? 'From the first coals to the wine libation' : sequence.en.subtitle,
      overview: temple.en.name + ' · ' + (yomKippur ? temple.en.aronStatus : temple.en.laver),
    },
    he: {
      ...sequence.he,
      subtitle: tentMorning ? 'מתרומת הדשן ועד לניסוך היין' : sequence.he.subtitle,
      overview: temple.he.name + ' · ' + (yomKippur ? temple.he.aronStatus : temple.he.laver),
    },
    stages: sequence.stages.map(stage => {
      const change = changesByEra[era][stage.id]
      const sceneState = { ...stage.sceneState, ...change?.sceneState }
      if (era !== 'bayis_sheni') sceneState.crimsonThread = 'none'
      return {
        ...stage, sceneState, cameraAmos: cameras[stage.id],
        en: { ...stage.en, ...change?.en },
        he: { ...stage.he, ...change?.he },
      }
    }),
  }
}

const eraSequences = new Map<string, AvodahSequence>()

export function getSequenceForEra(sequenceId: SequenceId, era: TempleEraId): AvodahSequence {
  if (era === 'bayis_shlishi') return AVODAH_SEQUENCES[sequenceId]
  const key = era + ':' + sequenceId
  const cached = eraSequences.get(key)
  if (cached) return cached
  const sequence = adaptSequence(sequenceId, era)
  eraSequences.set(key, sequence)
  return sequence
}
