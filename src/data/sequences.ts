import type { Vec3 } from './dimensions'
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
      cameraAmos: camera([-37, 12, -5], [-48, 10, 0], 43),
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
      cameraAmos: camera([34, 13, -8], [23, 6, -24], 60),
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
      cameraAmos: camera([-116.3, 13.7, 4.7], [-122.8, 11, 0], 53),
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
      cameraAmos: camera([-32, 15, 1], [-49, 14, 0], 60),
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
      cameraAmos: camera([15, 22, 12], [3, 13.7, 1], 50),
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
      cameraAmos: camera([19, 23, -18], [0, 5, -29], 63),
      sceneState: { ...ordinary },
      en: {
        title: 'Shechitah north of the altar', subtitle: 'The whole eastern sky has grown light',
        narration: 'Once dawn is confirmed, the morning lamb is brought to the northern rings. The slaughter area has 24 rings, hooks on short posts called Nanasim, and eight marble tables for rinsing.',
        citations: [tamid('3:2–5, 4:1–2', 'The dawn signal and the morning offering.'), cite('Mishnah Middos', '3:5', 'The rings and hooks.'), cite('Mishnah Shekalim', '6:4', 'Eight marble tables.')],
      },
      he: {
        title: 'שחיטת התמיד בצפון המזבח', subtitle: 'האיר פני כל המזרח',
        narration: 'משנודע שהאיר המזרח מביאים את כבש התמיד לטבעות שבצפון. בבית המטבחיים עשרים וארבע טבעות, אונקליות על גבי ננסים ושמונה שולחנות שיש להדחה.',
        citations: [tamidHe('ג, ב–ה וכן ד, א–ב', 'בדיקת אור השחר ושחיטת תמיד של שחר.'), cite('משנה מדות', 'ג, ה', 'הטבעות והאונקליות.'), cite('משנה שקלים', 'ו, ד', 'שמונת שולחנות השיש.')],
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
      cameraAmos: camera([16, 13, -23], [33, 7, -11], 57),
      sceneState: { ...ordinary },
      en: {
        title: 'Wine and the song of the day', subtitle: 'Silver trumpets and the Levites on the Duchan',
        narration: 'Two priests sound silver trumpets. As the wine is poured, the signal is given and the Levites sing the psalm appointed for that day. At each break the trumpets sound and the people bow.',
        citations: [tamid('7:3–4', 'The libation, the pauses and the daily psalms.'), cite('Bamidbar', '10:2, 8–10', 'Silver trumpets in the hands of the priests.')],
      },
      he: {
        title: 'ניסוך היין ושיר של יום', subtitle: 'חצוצרות הכסף והלויים על הדוכן',
        narration: 'שני כהנים תוקעים בחצוצרות כסף. עם ניסוך היין ניתן האות והלויים שרים את המזמור המיוחד לאותו יום. בכל פרק תוקעים בחצוצרות והעם משתחווה.',
        citations: [tamidHe('ז, ג–ד', 'הניסוך, הפסקות השירה ומזמורי ימות השבוע.'), cite('במדבר', 'י, ב, ח–י', 'חצוצרות הכסף בידי הכהנים.')],
      },
    },
  ],
}

export const AVODAH_SEQUENCES: Readonly<Record<SequenceId, AvodahSequence>> = {
  yom_kippur: YOM_KIPPUR_SEQUENCE,
  tamid: TAMID_SEQUENCE,
}
