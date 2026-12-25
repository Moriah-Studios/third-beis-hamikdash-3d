import { KIYOR, MIZBEACH_HAOLAH, type Vec3 } from './dimensions'
import { ERA_LAYOUT, TEMPLE_ERA_MAP, type TempleEraId } from './eras'
import { gregorianToHebrew, isHolyDay, type DailyAvodahSlotId } from './liveSchedule'
import {
  getIndividualKorbanSequenceForEra,
  getKorbanosSequenceForEra,
  INDIVIDUAL_KORBAN_SEQUENCES,
  KORBANOS_SEQUENCE,
} from './korbanos'
import { evenHashtiyahDxFor, isIndividualKorbanSequenceId, ORDINARY_SCENE_STATE as ordinary, east, gadol, mishkanSpots, priestSpots, secondTempleSpots, standing } from './sequencesMeta'
import type { PriestSpot, SequenceId, SequenceSceneState } from './sequencesMeta'
import type { ShittahOptions } from './shittos'
import type { TorahCitation } from './sources'

// What the entry of the app needs before any stage is loaded lives in `sequencesMeta.ts`. This module is the whole of it and the stages.
export * from './sequencesMeta'
export type { KorbanStageKind, KorbanSubView } from './korbanos'
// The sequence of the Order of the Offerings is the only reader of these in the interface, and has this module loaded already.
export { getKorbanNote, getKorbanSubViews, INDIVIDUAL_KORBAN_CLASSIFICATION, INDIVIDUAL_KORBAN_SEQUENCES, KORBAN_STAGE_INFO } from './korbanos'


// Honour the same Jerusalem clock and optional liveDate/now preview as the live schedule in main.ts.
const previewParam = typeof location === 'undefined' ? null : new URLSearchParams(location.search);
const preview = previewParam ? (previewParam.get('liveDate') ?? previewParam.get('now')) : null;
const previewStart = preview && /^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)?)?$/.test(preview)
  ? Date.parse(preview.includes('T') ? preview : preview + 'T00:00') : NaN
const previewNow = (): Date => new Date(Number.isFinite(previewStart) ? previewStart + performance.now() : Date.now());
export function inspectionOnShabbos(date = previewNow()): boolean {
  return gregorianToHebrew(date).isShabbos
}
export function isHolyDayNow(date = previewNow()): boolean {
  return isHolyDay(gregorianToHebrew(date))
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
  /** The camera is at a surveyed place, which keeps its metres. All other places grow with the amah. */
  surveyedCamera?: boolean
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
    subtitle: 'Five immersions, ten sanctifications & four inner entries',
    overview: 'Follow the Kohen Gadol as he changes between gold and white. Thirteen scenes trace the order in Yoma and the Rambam — beginning with the Erev Yom Kippur Oath of the Elders and Mishmar, and including all four entries into the Kodesh HaKodashim and the brief prayer outside the veil — with the Ark shown as in the First Temple.',
  },
  he: {
    title: 'סדר עבודת יום הכיפורים',
    subtitle: 'חמש טבילות, עשרה קידושי ידיים ורגליים וארבע כניסות',
    overview: 'בשלושה עשר מעמדים נלווה את הכהן הגדול בחילופי בגדי הזהב והלבן, על פי מסכת יומא וסדר העבודה שברמב״ם — פותחים בשבועת הכהן הגדול וזקני המשמר בערב יום הכיפורים, וכוללים את ארבע הכניסות לקודש הקודשים והתפילה הקצרה בהיכל. הארון מוצג כבימי הבית הראשון.',
  },
  stages: [
    {
      id: 'oath_of_kohen_gadol', durationSec: 12,
      cameraAmos: camera([-26.8, 7.5, -20.6], [-35.0, 6.1, -22.0], 48),
      sceneState: { ...ordinary, lighting: 'twilight', kohenGadolSpot: 'ulam_steps' },
      en: {
        title: 'The oath of the Elders and Mishmar', subtitle: 'Erev Yom Kippur · 7-day Palhedrin seclusion & oath', garmentBadge: 'Bigdei Zahav',
        narration: 'For seven days before Yom Kippur the Kohen Gadol is secluded in Lishkas Palhedrin, sprinkled with Parah Adumah ashes on days three and seven, and kept awake all night reading Iyov, Ezra, Divrei HaYamim, and Daniel. On Erev Yom Kippur the elders of the Beis Din hand him over to the elders of the Kehunah (the Mishmar), who bring him up to the upper chamber of Beis Avtinas and adjure him: “My master the Kohen Gadol, we are emissaries of the Beis Din and you are our emissary and the emissary of the Beis Din; we adjure you by Him Who caused His Name to dwell in this House that you shall not alter anything of all that we have instructed you.” He turns aside and weeps, and they turn aside and weep. (The model stages this indoor scene outside, by the Ulam, so that it can be seen.)',
        citations: [yoma('1:1, 1:5–7', 'Seven-day Palhedrin seclusion, the other Kohen who is prepared to take his place, the upper chamber of Beis Avtinas, oath, weeping, and night readings.'), cite('Bavli Yoma', '47a', 'A substitute was really needed. Rabbi Yishmael ben Kimchis became tamei and his brother served in his place, so their mother saw two Kohanim Gedolim in one day. Seven of her sons served as Kohen Gadol. She said that the beams of her house never saw her hair.'), cite('Rambam, Hilchos Avodas Yom HaKippurim', '1:3, 1:7', 'Parah Adumah sprinkling on days three and seven, and text of the oath.')],
      },
      he: {
        title: 'שבועת הכהן הגדול וזקני המשמר', subtitle: 'ערב יום הכיפורים · פרישת שבעה ימים בלשכת פרהדרין ושבועה', garmentBadge: 'בגדי זהב',
        narration: 'שבעה ימים קודם יום הכיפורים מפרישים את הכהן הגדול ללשכת פרהדרין, מזים עליו ממי אפר פרה אדומה בשלישי ובשביעי, ומשאירים אותו ער בלילה בקריאת איוב, עזרא, דברי הימים ודניאל. בערב יום הכיפורים מסרוהו זקני בית דין לזקני כהונה, והם העלוהו לעליית בית אבטינס והשביעוהו: ״אישי כהן גדול, אנו שלוחי בית דין ואתה שלוחנו ושלוח בית דין; משביעין אנו עליך במי ששכן שמו בבית הזה שלא תשנה דבר מכל מה שאמרנו לך״. הוא פורש ובוכה והן פורשין ובוכין. (במודל מוצג המעמד בחוץ, ליד האולם, כדי שייראה.)',
        citations: [yomaHe('א, א; א, ה–ז', 'פרישת שבעה ימים בלשכת פרהדרין, הכהן האחר שמתקינים תחתיו, עליית בית אבטינס, השבועה, הבכייה וקריאת הלילה.'), cite('בבלי יומא', 'מז ע״א', 'היה בכך צורך ממש. רבי ישמעאל בן קמחית נטמא ואחיו שימש תחתיו, וראתה אמם שני כהנים גדולים ביום אחד. שבעה מבניה שימשו בכהונה גדולה, ואמרה שלא ראו קורות ביתה את שערות ראשה.'), cite('רמב״ם הלכות עבודת יום הכיפורים', 'א, ג; א, ז', 'הזאת אפר פרה בשלישי ובשביעי ונוסח השבועה.')],
      },
    },
    {
      // The live overnight vigil uses the Tamid watch and ash removal before this stage.
      id: 'morning_tamid', durationSec: 10,
      cameraAmos: camera([14.5, 18.5, 12], [3.5, 14.6, 4], 52),
      sceneState: { ...ordinary, kohenGadolSpot: 'mizbeach_top' },
      en: {
        title: 'The morning Tamid', subtitle: 'First immersion', garmentBadge: 'Bigdei Zahav',
        narration: 'After immersing, the Kohen Gadol dons eight garments and sanctifies his hands and feet. He begins the daily offering, burns incense, tends the lamps, and — per R’ Akiva, Rashi, and Rambam (Avodas Yom HaKippurim 4:1) — brings the Musaf bull and seven lambs right after the morning Tamid.',
        citations: [yoma('3:3–5', 'The first immersion and morning service.'), order('Per R’ Akiva and Rambam (4:1), the Musaf bull and seven lambs accompany the morning Tamid.')],
      },
      he: {
        title: 'תמיד של שחר', subtitle: 'טבילה ראשונה', garmentBadge: 'בגדי זהב',
        narration: 'הכהן הגדול טובל, לובש שמונה בגדים ומקדש את ידיו ורגליו. הוא מתחיל בעבודת התמיד, מקטיר קטורת ומיטיב את הנרות, ולדעת רבי עקיבא, רש״י והרמב״ם (עבודת יום הכיפורים ד, א) מקריב את פר המוסף ושבעת הכבשים מיד אחר תמיד של שחר.',
        citations: [yomaHe('ג, ג–ה', 'הטבילה הראשונה ועבודת הבוקר.'), orderHe('לדעת רבי עקיבא והרמב״ם (ד, א) פר המוסף ושבעת הכבשים קרבים בשחרית.')],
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
      cameraAmos: camera([-22.5, 8.6, -9.5], [-30, 5.7, -1.2], 50),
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
        narration: 'He draws two gold lots from the Kalpi, one for Hashem and one for Azazel. A crimson strip is tied on the head of the goat to be sent away, and another at the throat of the goat for Hashem, facing its place of slaughter. He returns to the bull for his second Viduy — confessing for himself, his household, and all the Kohanim — and slaughters it while a Kohen stirs its blood (memares) so it will not congeal. From the altar he rakes coals into a three-kav golden Machtah and scoops a double-handful (Chofinah) of finely ground incense.',
        citations: [yoma('3:9–4:4', 'The lots, crimson strips, second confession, blood stirring, three-kav Machtah, and Chofinah.'), cite('Bavli Yoma', '39a, 43b', 'Rava describes a wooden box with gold lots, and the Kohen stirring the blood.')],
      },
      he: {
        title: 'הגרלת שני השעירים', subtitle: 'במזרח העזרה, לצפון המזבח', garmentBadge: 'בגדי לבן',
        narration: 'הכהן הגדול מעלה מן הקלפי שני גורלות זהב, אחד לה׳ ואחד לעזאזל. הוא קושר לשון של זהורית בראש השעיר המשתלח ולשעיר לה׳ כנגד בית שחיטתו, וחוזר להתוודות וידוי שני על הפר בעדו, בעד ביתו ובעד הכהנים. הוא שוחט את הפר ומוסר את דמו לכהן הממרס בו שלא ייקרש, חותה גחלים במחתת זהב בת שלושה קבין וחופן מלוא חופניו קטורת דקה מן הדקה.',
        citations: [yomaHe('ג, ט–ד, ד', 'הגורלות, לשון הזהורית, הווידוי השני, מירוס הדם, מחתת שלושה קבין והחפינה.'), cite('בבלי יומא', 'לט ע״א; מג ע״ב', 'לדברי רבא הקלפי הייתה של עץ והגורלות של זהב, והממרס בדם.')],
      },
    },
    {
      id: 'inner_ketores', durationSec: 12,
      cameraAmos: camera([-116.6, 14.5, 4.5], [-122.5, 11.8, 0.1], 49),
      sceneState: { ...white, lighting: 'midday', kohenGadolSpot: 'kodesh_hakodashim', holyOfHoliesIncense: true, crimsonThread: 'red' },
      en: {
        title: 'Entry 1 of 4 · Incense within the veil', subtitle: 'First entry into Kodesh HaKodashim', garmentBadge: 'Bigdei Lavan',
        narration: 'Refuting the Tzedukim (who claimed the incense had to be lit outside), he carries the coals and double-handful of finely ground incense into the Kodesh HaKodashim unlit. Only once inside does he set the Machtah between the poles of the Ark and pour the incense upon the coals, filling the room with smoke.',
        citations: [cite('Vayikra', '16:12–13', 'The cloud covers the Kapores.'), yoma('1:5, 4:3, 5:1–2', 'Lighting strictly inside (refuting the Tzedukim); after the Ark was removed, the pan rested on the Even HaShtiyah.')],
      },
      he: {
        title: 'כניסה 1 מתוך 4 · הקטרת הקטורת לפנים ולפנים', subtitle: 'הכניסה הראשונה לקודש הקודשים', garmentBadge: 'בגדי לבן',
        narration: 'לאפוקי מדעת הצדוקים שדרשו להקטיר בחוץ, מכניס הכהן הגדול את הגחלים ומלוא חופניו קטורת דקה מן הדקה אל קודש הקודשים כשהיא לא דולקת. רק לפנים הוא מניח את המחתה בין בדי הארון ונותן את הקטורת על הגחלים, והבית מתמלא עשן.',
        citations: [cite('ויקרא', 'טז, יב–יג', 'ענן הקטורת מכסה את הכפורת.'), yomaHe('א, ה; ד, ג; ה, א–ב', 'הקטרה בפנים בלבד לאפוקי מצדוקים; משניטל הארון הניח את המחתה על אבן השתייה.')],
      },
    },
    {
      id: 'short_prayer', durationSec: 10,
      cameraAmos: camera([-101.5, 14, 4.2], [-108.5, 12.4, 0], 50),
      sceneState: { ...white, lighting: 'midday', kohenGadolSpot: 'paroches_sprinkle', holyOfHoliesIncense: true, crimsonThread: 'red' },
      en: {
        title: 'Tefillah Ketzarah · The Brief Prayer', subtitle: 'In the outer Heichal, east of the Paroches', garmentBadge: 'Bigdei Lavan',
        narration: 'Walking backward out of the Kodesh HaKodashim, the Kohen Gadol pauses in the outer Heichal just east of the Paroches to offer a brief prayer — asking for a year of dew, rain, and peace, and that the prayers of travelers for dry roads not interfere. He cuts it short lest the waiting nation fear he died inside.',
        citations: [yoma('5:1', 'He offered a brief prayer in the outer Sanctuary and did not prolong it lest Israel be terrified.'), cite('Bavli Yoma', '53b', 'The prayer for rain, dew, peace, and against travelers’ prayers.')],
      },
      he: {
        title: 'תפילה קצרה בהיכל', subtitle: 'בבית החיצון, ממזרח לפרוכת', garmentBadge: 'בגדי לבן',
        narration: 'הכהן הגדול יוצא מקודש הקודשים לאחוריו ועומד בהיכל החיצון ממזרח לפרוכת להתפלל תפילה קצרה — לשנת טל, גשם ושלום, ושלא תיכנס לפניך תפילת עוברי דרכים לעניין הגשם. אין הוא מאריך בתפילתו כדי שלא להבעית את ישראל הממתינים בחוץ.',
        citations: [yomaHe('ה, א', 'מתפלל תפילה קצרה בבית החיצון ולא היה מאריך שלא להבעית את ישראל.'), cite('בבלי יומא', 'נג ע״ב', 'נוסח התפילה הקצרה לשנת גשמים, טל ושלום ונגד תפילת עוברי דרכים.')],
      },
    },
    {
      id: 'hazaos_par', durationSec: 14,
      cameraAmos: camera([-116.8, 14, -4.4], [-122.8, 11.6, 0], 51),
      sceneState: { ...white, lighting: 'midday', kohenGadolSpot: 'kodesh_hakodashim', crimsonThread: 'red' },
      en: {
        title: 'Entry 2 of 4 · Bull’s Blood Sprinkling', subtitle: 'Second entry · 1 upward & 7 downward before the Kapores', garmentBadge: 'Bigdei Lavan',
        narration: 'Receiving the bowl of his bull’s blood from the Kohen stirring it outside, the Kohen Gadol enters the Kodesh HaKodashim a second time. Standing between the poles of the Ark, he sprinkles with a whip-like motion (k’matzlif) once upward and seven times downward toward the Kapores, counting each stroke aloud: “One; one and one; one and two…” up to “one and seven.”',
        citations: [yoma('5:3', 'The second entry: k’matzlif, once upward and seven times downward, counted aloud.'), cite('Vayikra', '16:14', 'Sprinkling the bull’s blood eastward before the Kapores.')],
      },
      he: {
        title: 'כניסה 2 מתוך 4 · הזאות מדם הפר', subtitle: 'כניסה שנייה · אחת למעלה ושבע למטה כנגד הכפורת', garmentBadge: 'בגדי לבן',
        narration: 'הכהן הגדול מקבל את מזרק דם הפר מן הכהן הממרס בו בחוץ ונכנס שנית לקודש הקודשים. בעומדו בין בדי הארון הוא מזה כמצליף אחת למעלה ושבע למטה כנגד הכפורת, ומונה בקול: ״אחת; אחת ואחת; אחת ושתיים…״ עד ״אחת ושבע״.',
        citations: [yomaHe('ה, ג', 'הכניסה השנייה: כמצליף, אחת למעלה ושבע למטה ומנייה בקול.'), cite('ויקרא', 'טז, יד', 'הזאת דם הפר קדמה על פני הכפורת.')],
      },
    },
    {
      id: 'hazaos_sair', durationSec: 14,
      cameraAmos: camera([-101, 14.2, -4.4], [-110, 12.6, 0], 52),
      sceneState: { ...white, lighting: 'midday', kohenGadolSpot: 'paroches_sprinkle', crimsonThread: 'red' },
      en: {
        title: 'Entry 3 of 4 · Goat’s Blood & Golden Altar', subtitle: 'Third entry · Inside the Devir, before the Paroches & on the Golden Altar', garmentBadge: 'Bigdei Lavan',
        narration: 'After slaughtering the goat for Hashem, he enters the Kodesh HaKodashim a third time to sprinkle its blood once upward and seven times downward. Emerging into the Heichal, he repeats both sets toward the Paroches, mixes the bull and goat bloods together, applies the mixture to the four horns of the Golden Altar, clears its top surface (teharo shel mizbeach) to sprinkle seven times directly on the gold, and pours the remnant on the western Yesod of the outer altar.',
        citations: [yoma('5:4–6', 'Third entry, Paroches sprinklings, blood mixing, four horns, seven times on the cleared golden top, and western Yesod.'), cite('Vayikra', '16:15–19', 'Atonement for the inner sanctuary, Tent of Meeting, and altar.')],
      },
      he: {
        title: 'כניסה 3 מתוך 4 · הזאות דם השעיר ומזבח הזהב', subtitle: 'כניסה שלישית · בדביר, כנגד הפרוכת ועל מזבח הזהב', garmentBadge: 'בגדי לבן',
        narration: 'לאחר שחיטת השעיר לה׳ נכנס הכהן הגדול פעם שלישית לקודש הקודשים ומזה מדמו אחת למעלה ושבע למטה. בצאתו להיכל הוא חוזר על הזאות הפר והשעיר כנגד הפרוכת, מערב את הדמים, נותן על ארבע קרנות מזבח הזהב, חותה את הגחלים מטהרו של מזבח הזהב ומזה על זהבו שבע פעמים, ושופך את השיריים על יסוד מערבי של המזבח החיצון.',
        citations: [yomaHe('ה, ד–ו', 'כניסה שלישית, הזאות כנגד הפרוכת, עירוב הדמים, ארבע קרנות, שבע על טהרו של מזבח ויסוד מערבי.'), cite('ויקרא', 'טז, טו–יט', 'כפרת הקודש, אוהל מועד והמזבח.')],
      },
    },
    {
      id: 'azazel', durationSec: 11,
      // Low and level with the goat and the Kohen Gadol at its head (x -28.5 to -27.4, y 4, z 1.8 to 2.9), and looking up the flight at the strip on the Ulam doorway.
      cameraAmos: camera([-21, 7, 4.4], [-44, 7.8, 2], 62),
      sceneState: { ...white, lighting: 'midday', kohenGadolSpot: 'ulam_steps', crimsonThread: 'white' },
      en: {
        title: 'The goat sent to Azazel', subtitle: 'The crimson strip turns white', garmentBadge: 'Bigdei Lavan',
        narration: 'After confessing for Israel, he entrusts the goat to its escort. Simultaneously, the Emurim (sacrificial fats) of the bull and goat are placed in a dish for the outer altar while their flesh is carried outside the three camps to be burned at Beis HaDeshen. Rabbi Yishmael relates that a crimson strip at the Sanctuary entrance turned white when the goat reached the wilderness. Yoma 67a gives the order: at first it was tied outside the Ulam doorway, then inside it, and finally half was tied to the rock and half between the goat’s horns.',
        citations: [yoma('6:2–3, 6:7–8', 'The confession, escort, Emurim, burning at Beis HaDeshen, and the crimson strip at the doorway of the Heichal.'), cite('Bavli Yoma', '67a', 'Where the crimson strip was tied: outside the Ulam doorway, then inside it, and finally on the rock and between the goat’s horns.'), cite('Yeshayahu', '1:18', 'Scarlet sins becoming white as snow.')],
      },
      he: {
        title: 'שילוח השעיר לעזאזל', subtitle: 'לשון הזהורית מלבינה', garmentBadge: 'בגדי לבן',
        narration: 'הכהן הגדול מתוודה על עוונות ישראל ומוסר את השעיר לאיש עתי. במקביל מניחים את אימורי הפר והשעיר במגס להקטרה על המזבח החיצון, ומוציאים את בשרם לשריפה בבית הדשן שמחוץ לשלוש מחנות. רבי ישמעאל מספר שכשהגיע השעיר למדבר הלבינה לשון של זהורית שנקשרה בפתח ההיכל. ביומא סז ע״א מובא הסדר: בתחילה קשרו אותה על פתח האולם מבחוץ, אחר כך על פתח האולם מבפנים, ולבסוף קשרו חציה בסלע וחציה בין קרני השעיר.',
        citations: [yomaHe('ו, ב–ג; ו, ז–ח', 'הווידוי, השילוח, האימורים, שריפת בית הדשן ולשון הזהורית שעל פתחו של היכל.'), cite('בבלי יומא', 'סז ע״א', 'מקומות קשירת הלשון: פתח האולם מבחוץ, פתח האולם מבפנים, ולבסוף הסלע וקרני השעיר.'), cite('ישעיהו', 'א, יח', 'החטאים המשולים לשני ילבינו כשלג.')],
      },
    },
    {
      id: 'torah_musaf', durationSec: 12,
      cameraAmos: camera([-1.5, 18.4, 14], [4, 14.6, 3.6], 52),
      sceneState: { ...ordinary, lighting: 'tamid_afternoon', kohenGadolSpot: 'mizbeach_top' },
      en: {
        title: 'Torah reading and Musaf', subtitle: 'Third immersion', garmentBadge: 'Bigdei Zahav',
        narration: 'Holding a Torah scroll, the Kohen Gadol reads Acharei Mos and Ach BeAsor aloud, recites BeAsor (Bamidbar 29:7–11) by heart, and delivers eight blessings. He then immerses and dons the eight gold garments. In the Rambam’s order he offers the outer goat of Musaf, his ram, the people’s ram, the Emurim, and the afternoon Tamid.',
        citations: [yoma('7:1–4', 'Acharei Mos, Ach BeAsor, BeAsor by heart, eight blessings, and Musaf timing.'), order('The afternoon Tamid precedes retrieval of the vessels.')],
      },
      he: {
        title: 'קריאת התורה וקרבנות המוסף', subtitle: 'טבילה שלישית', garmentBadge: 'בגדי זהב',
        narration: 'הכהן הגדול קורא בספר תורה את פרשת אחרי מות ואך בעשור, אומר את פרשת בעשור (במדבר כט, ז–יא) בעל פה, ומברך שמונה ברכות. אחר כך הוא טובל וחוזר לשמונת בגדי הזהב. לפי סדר הרמב״ם הוא מקריב את שעיר המוסף החיצון, את אילו ואת איל העם, מקטיר את האימורים ומקריב תמיד של בין הערביים.',
        citations: [yomaHe('ז, א–ד', 'אחרי מות, אך בעשור, בעשור בעל פה, שמונה ברכות והמחלוקת בזמן המוסף.'), orderHe('תמיד של בין הערביים קודם להוצאת הכלים.')],
      },
    },
    {
      id: 'retrieve_vessels', durationSec: 9,
      cameraAmos: camera([-117.4, 13.8, -4.1], [-122.6, 11.6, 0], 51),
      sceneState: { ...white, lighting: 'tamid_afternoon', kohenGadolSpot: 'kodesh_hakodashim' },
      en: {
        title: 'Entry 4 of 4 · Retrieving the Kaf and Machtah', subtitle: 'Fourth immersion · Final entry into Kodesh HaKodashim', garmentBadge: 'Bigdei Lavan',
        narration: 'In fresh afternoon white linen (Hindi linen worth 800 zuz per R’ Meir, or 12 maneh per Chachamim — lighter than the morning Pelusin linen of 12/18 maneh), the Kohen Gadol enters the innermost room a fourth and final time. He carries out the incense spoon and the golden pan that held the glowing coals.',
        citations: [yoma('3:7, 7:4–5', 'Pelusin morning vs. Hindi afternoon linen, and the final entry in white.'), order('He retrieves both vessels before the last change of garments.')],
      },
      he: {
        title: 'כניסה 4 מתוך 4 · הוצאת הכף והמחתה', subtitle: 'טבילה רביעית · הכניסה האחרונה לקודש הקודשים', garmentBadge: 'בגדי לבן',
        narration: 'בבגדי לבן חדשים של בין הערביים (הנדיין בשמונה מאות זוז לרבי מאיר או שנים עשר מנה לחכמים — קלים מבגדי פלוסין של שחר בשווי שנים עשר או שמונה עשר מנה), נכנס הכהן הגדול בפעם הרביעית והאחרונה לקודש הקודשים. הוא מוציא את כף הקטורת ואת מחתת הזהב שבה הכניס את הגחלים.',
        citations: [yomaHe('ג, ז; ז, ד–ה', 'פלוסין בשחרית והנדיין בין הערביים, והכניסה האחרונה בבגדי לבן.'), orderHe('שני הכלים מוצאים לפני החלפת הבגדים האחרונה לעבודה.')],
      },
    },
    {
      id: 'evening_lamps', durationSec: 11,
      cameraAmos: camera([-89, 15, 6.9], [-96, 12, 3.1], 63),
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

type YomKippurStageId =
  | 'oath_of_kohen_gadol' | 'morning_tamid' | 'white_linen' | 'first_viduy' | 'goat_lottery' | 'inner_ketores' | 'short_prayer'
  | 'hazaos_par' | 'hazaos_sair' | 'azazel' | 'torah_musaf' | 'retrieve_vessels' | 'evening_lamps'
type EarlierEra = Exclude<TempleEraId, 'bayis_shlishi'>
const { mishkan, bayis_rishon: first, bayis_sheni: second, sacredPoint } = ERA_LAYOUT
const { kohanim, ulam } = second.levels
/** Where the vessels and offerings of a stage stand. `goat` is the one that is sent to Azazel. */
export type RitePlace = 'immersion' | 'lots' | 'goat' | 'pan' | 'blood' | 'ashes' | 'lamb' | 'lamps' | 'ketores' | 'wine'
  // The daily service: the round of the watch and its fire, the washing, the wood on the altar, the afternoon lamb, the lottery, the row of
  // Kohanim and those who give the signals below them, the offerings of the people, the lighting of the lamps and the gate.
  | 'watch' | 'hearth' | 'laver' | 'logs' | 'lambLate' | 'payis' | 'blessing' | 'signals' | 'midday' | 'kindling' | 'gate'

const bearing = { southEast: 0.5, southWest: -Math.PI / 4, northWest: -2.3 }
const tentPlaces: Record<RitePlace, PriestSpot> = {
  immersion: standing(-86, 0.04, -11, bearing.southEast),
  lots: standing(mishkanSpots.lottery_north.pos[0] - 1.75, 0.04, mishkanSpots.lottery_north.pos[2]),
  goat: standing(mishkan.tent.x1 + 4.4, 0.04, 2.2, east),
  pan: standing(mishkan.aron[0] + 1.75, 0.04),
  blood: standing(mishkan.parochesX + 2.4, 0.04, 2, 0),
  // Beside the altar on the east (Vayikra 1:16), by the foot of the ramp.
  ashes: standing(mishkan.altar[0] + 2.9, 0.04, 8.6, east),
  lamb: standing(mishkan.altar[0] - 0.6, 0.04, -7.6),
  lamps: standing(mishkan.vesselsX - 1.3, 0.04, 0.35, 0),
  ketores: standing(mishkan.incenseX + 0.6, 0.04, 1.9, 0),
  // Clear of the staves of the altar.
  wine: standing(mishkan.altar[0] - 5, 0.04, 5.2, bearing.southWest),
  // Moshe, Aharon and his sons camped before the gate, on the east. Bamidbar 3:38.
  watch: standing(-29, 0.04, -7.5, 1.95),
  hearth: standing(-34, 0.04, -13, 1.95),
  laver: standing(mishkan.kiyor[0] + 5.6, 0.04, mishkan.kiyor[2] + 2.6, east),
  logs: standing(mishkan.altar[0] - 1.35, 3.05, 1.2, 0.3),
  lambLate: standing(mishkan.altar[0] - 0.6, 0.04, -7.6),
  payis: standing(-73, 0.04, 13.5, 1.2),
  blessing: standing(-92, 0.04, 0, east),
  signals: standing(-84.6, 0.04, -4.8, east),
  midday: standing(-64, 0.04, -14, 1.9),
  kindling: standing(-105.6, 0.04, 1.6, -1.9),
  gate: standing(-44.4, 0.04, 0, east),
}
const secondTemplePlaces: Record<RitePlace, PriestSpot> = {
  immersion: standing(-40, kohanim + 0.04, -24, bearing.southEast),
  lots: standing(secondTempleSpots.lottery_north.pos[0] - 1.75, kohanim + 0.04, secondTempleSpots.lottery_north.pos[2]),
  // South of the steps, on the same side as the Kiyor (-35, 16.5), which is 7.7 amos away.
  goat: standing(-42.5, kohanim + 0.04, 14.6, east),
  pan: standing(sacredPoint[0] + 0.5, ulam + 0.08 + 3 / 24),
  blood: standing(-109.4, ulam + 0.08, 2.4, 0),
  ashes: standing(second.altar[0] + 9.4, kohanim + 0.04, 36, east),
  // The morning lamb at the north-western rings and that of the afternoon at the north-eastern ones. Tamid 4:1.
  lamb: standing(second.altar[0] - 9.6, kohanim + 0.04, -23.5),
  lambLate: standing(second.altar[0] + 9.6, kohanim + 0.04, -23.5),
  lamps: standing(-98.3, ulam + 0.08, 4.4, 0),
  ketores: standing(secondTempleSpots.default_heichal.pos[0] - 1.1, ulam + 0.08, 2, 0),
  wine: standing(second.altar[0] - 11.9, second.altarTopY, 11.9, bearing.southWest),
  watch: standing(-38, kohanim + 0.04, -31, bearing.northWest),
  // In the north-west, where Beis HaMoked stood. Its place in the House of Ezra is not recorded. Middos 1:5-8, Tamid 1:1.
  hearth: standing(-93, kohanim + 0.04, -60.5, 0),
  // South-east of the Kiyor, off its footprint and its washing places, facing it.
  laver: standing(second.kiyor[0] + 2.6, kohanim + 0.04, second.kiyor[2] + 2.9, bearing.northWest),
  logs: standing(second.altar[0] - 10.4, second.altarTopY, 7, 0.3),
  payis: standing(-10, kohanim + 0.04, -48, 1.8),
  // On the top landing of the twelve steps, half an amah each, with the later rows below it. Middos 3:6.
  // The flight stands at x = -51 and its top tread (22) is four amos deep (`secondTempleUlamTopAt`).
  blessing: standing(-48.5, ulam + 0.04, 0, east),
  // Between the foot of the Ulam flight (x = -32) and the altar (west face x = -29), never on the treads. Tamid 7:3.
  signals: standing(-31, kohanim + 0.04, -4.6, east),
  midday: standing(-8, kohanim + 0.04, -46, 1.9),
  kindling: standing(-99.6, ulam + 0.08, 3.4, 0),
  // Inside the gate of Nikanor, below the court of the Kohanim.
  gate: standing(19.4, second.levels.yisrael + 0.04, 0, east),
}
export const ritePlaces: Record<TempleEraId, Record<RitePlace, PriestSpot>> = {
  mishkan: tentPlaces,
  givon: tentPlaces,
  shiloh: {
    ...tentPlaces,
    pan: standing(mishkan.aron[0] + 1.75, 0.06),
    lamps: standing(mishkan.vesselsX - 1.3, 0.06, 0.35, 0),
    ketores: standing(mishkan.incenseX + 0.6, 0.06, 1.9, 0),
    kindling: standing(-105.6, 0.06, 1.6, -1.9),
  },
  bayis_rishon: {
    immersion: standing(-38, 0.06, -17, bearing.southEast),
    lots: standing(9 - 1.75, 0.06, -18),
    goat: standing(first.house.x1 + 13, 0.06, 2.2, east),
    pan: standing(sacredPoint[0] + 1.75, 0.08),
    blood: standing(-111.4, 0.08, 1.2, 0),
    ashes: standing(first.altar[0] + 5.7, 0.06, 31, east),
    lamb: standing(first.altar[0], 0.06, -19.6),
    lamps: standing(first.vesselsX - 0.5, 0.08, 1.4, 0),
    ketores: standing(first.incenseX + 0.4, 0.08, 2, 0),
    wine: standing(first.altar[0] - 15.8, 0.06, 15.8, bearing.southWest),
    watch: standing(-36, 0.06, -34, bearing.northWest),
    hearth: standing(-93, 0.06, -58, 0),
    laver: standing(-22, 0.06, 46, 0.25),
    logs: standing(first.altar[0] - 5.6, 9.05, 6.6, 0.3),
    lambLate: standing(first.altar[0], 0.06, -19.6),
    payis: standing(-16, 0.06, -44, 1.8),
    blessing: standing(-50, 0.06, 0, east),
    signals: standing(-41, 0.06, -4.6, east),
    midday: standing(-8, 0.06, -33, 1.9),
    kindling: standing(first.rowsX[4] + 1.4, 0.08, 4.2, -0.4),
    gate: standing(19, 0.06, 0, east),
  },
  bayis_sheni_ezra: secondTemplePlaces,
  // The round hearth in the middle of the great hall, and the bath of the Kohen Gadol on the roof of Lishkas HaParvah (Middos 5:3).
  // He stands southwest of the bath at (-5, -61.5), behind the linen screen.
  bayis_sheni: {
    ...secondTemplePlaces,
    hearth: standing(-80, kohanim + 0.05, -68.2, 0),
    watch: standing(20, second.levels.yisrael + 0.04, 9, 0),
    immersion: standing(-9, kohanim + 12.84, -58.3, bearing.southEast),
  },
  bayis_shlishi: {
    immersion: standing(-32.5, 4, -15.5, bearing.southEast),
    lots: standing(24.3, 4, -26),
    // East of the foot of the Ulam stair (x = -31), clear of the stair and of the bend of the stream.
    goat: standing(-28.5, 4, 1.8, east),
    pan: standing(sacredPoint[0] + 1.75, 10.08),
    blood: standing(-106.8, 10.08, 2.4, 0),
    // Ten amos from the foot of the ramp and three tefachim from its side. Tamid 1:4.
    ashes: standing(9.4, 4, 36, east),
    lamb: standing(-9.6, 4, -23.5),
    lambLate: standing(9.6, 4, -23.5),
    lamps: standing(-100.1, 10.08, 4.6, 0),
    ketores: standing(gadol.position[0] - 1.1, 10.08, 2, 0),
    wine: standing(-11.9, MIZBEACH_HAOLAH.topY, 11.9, bearing.southWest),
    watch: standing(-25, 4, -28, bearing.northWest),
    // Before the chamber of the Kohanim who keep the watch of the House. Yechezkel 40:44-45.
    hearth: standing(-24, 4, -37, 0),
    // At the west side of the Kiyor, clear of its footprint.
    laver: standing(KIYOR.position[0] - 4.2, 4, KIYOR.position[2], east),
    logs: standing(-9.2, MIZBEACH_HAOLAH.topY, 9.6, 0.3),
    payis: standing(22, 4, -42, 1.8),
    // On the twelve Ulam steps, north and south of the channel of the stream.
    blessing: standing(-48.95, 10, 0, east),
    signals: standing(-28.5, 4, -4.6, east),
    midday: standing(5, 4, -43, 1.9),
    kindling: standing(-99.6, 10.08, 3.4, 0),
    // Between the bronze leaves of the inner eastern gate. The altar is seen through its passage.
    gate: standing(93.2, 4, 0, east),
  },
}

/**
 * Exterior Levite night-watch guard post per Mishnah Middos 1:1–2 ("חמשה על חמשה שערי העזרה מבחוץ")
 * and Rambam, Hilchos Beis HaBechirah 7:6 & 8:6: Levi'im stand guard strictly OUTSIDE the Azarah
 * (while the two patrolling Kohanim groups inspect INSIDE the Azarah at `ritePlaces[era].watch`).
 */
export const leviteWatchPost: Record<TempleEraId, PriestSpot> = {
  mishkan: standing(-26, 0.04, -14, Math.PI * 0.6),
  givon: standing(-26, 0.04, -14, Math.PI * 0.6),
  shiloh: standing(-26, 0.04, -14, Math.PI * 0.6),
  bayis_rishon: standing(46, 0.03, -18, -Math.PI * 0.55),
  bayis_sheni_ezra: standing(74, 6.04, -18, -Math.PI * 0.55),
  bayis_sheni: standing(74, 6.04, -18, -Math.PI * 0.55),
  bayis_shlishi: standing(132, 0.08, -16, -Math.PI * 0.55),
}

export function getLeviteWatchPostAmos(era: TempleEraId): PriestSpot {
  return leviteWatchPost[era]
}

export function getEraRitePlaceAmos(
  place: RitePlace,
  era: TempleEraId,
  evenHashtiyah: ShittahOptions['evenHashtiyah'] = 'center',
): PriestSpot {
  const base = ritePlaces[era][place]
  if (place !== 'pan') return base
  const dx = evenHashtiyahDxFor(era, evenHashtiyah)
  if (!dx) return base
  return { ...base, pos: [base.pos[0] + dx, base.pos[1], base.pos[2]] }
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

const isMishkanPlan = (era: TempleEraId) => era === 'mishkan' || era === 'shiloh' || era === 'givon'
const foundationStone: Vec3 = second.stone

// Frame the priest at chest height, except where the object of the rite is on
// the floor. The altar, steps and veil are at different elevations in each era.
function yomKippurCameras(era: EarlierEra): Record<YomKippurStageId, SequenceStage['cameraAmos']> {
  const spots = priestSpots[era]
  const [tx, ty, tz] = spots.mizbeach_top.pos
  const [ex, ey] = spots.ulam_steps.pos
  const [hx, hy] = spots.default_heichal.pos
  const [dx, dy] = spots.kodesh_hakodashim.pos
  const [px, py, pz] = spots.paroches_sprinkle.pos
  const [bx, by, bz] = spots.azarah_bull.pos
  const tent = isMishkanPlan(era)
  const sheni = era === 'bayis_sheni' || era === 'bayis_sheni_ezra'
  const reach = tent ? 6 : 11
  const innerTarget: Vec3 = sheni ? [foundationStone[0], dy + 2.0, foundationStone[2]] : [sacredPoint[0], dy + 2.0, 0]
  return {
    oath_of_kohen_gadol: tent
      ? camera([-66.0, 3.6, -8.5], [-73.1, 2.2, -10.0], 50)
      : sheni
        ? camera([-29.8, 19.6, -20.5], [-37.1, 18.2, -22.0], 50)
        : camera([-29.8, 3.6, -16.5], [-37.1, 2.2, -18.0], 50),
    morning_tamid: camera([tx + reach, ty + 5, tz + 5], [tx, ty + 1.7, tz], 54),
    white_linen: era === 'bayis_sheni' ? camera([-9.0, 35.1, -53.2], [-4.3, 30.6, -60.6], 54) : immersionView(era),
    // In the Second Temple the bull stands 3 amos from the altar's west face, so the view comes from above the foot of the flight.
    first_viduy: sheni
      ? camera([bx - 3.6, by + 4.8, bz + 8], [bx - 1.2, by + 1.5, bz - 0.5], 55)
      : camera([bx + 2, by + 5, bz + 8], [bx - 1, by + 1.5, bz], 55),
    goat_lottery: lotteryView(era),
    // Devir cameras sit cleanly inside the Devir (x < -114.2) so opposite-folded Bayis Sheni Parochos never block sightlines.
    // Pulled back and aimed slightly higher so the Kohen Gadol's Mitznefes clears the top HUD bar.
    inner_ketores: camera([dx + (tent ? 1.8 : 5.2), dy + 3.9, tent ? 4.2 : 6.2], innerTarget, tent ? 67 : 64),
    short_prayer: sheni
      ? camera([-101.5, ulam + 4.4, 4.2], [-109.5, ulam + 2.4, 0], 54)
      : camera([px + (tent ? 4.5 : 5.5), py + (tent ? 3.8 : 4.2), tent ? 2.8 : 3.2], [px - 0.5, py + 2.0, pz], 54),
    hazaos_par: sheni
      ? camera([-117.5, ulam + 4.5, -5.0], foundationStone, 58)
      : camera([dx + (tent ? 1.6 : 4.2), dy + 3.8, tent ? -3.6 : -4.8], innerTarget, tent ? 64 : 58),
    hazaos_sair: sheni
      ? camera([-103.5, ulam + 4.4, -4.6], [-110.5, ulam + 2.4, 0], 56)
      : camera([px + 5, py + 4.6, -3.7], [px, py + 2, pz], 57),
    // In the House of Hordos the wool hangs high in the doorway, so that view stands far back, south of the altar.
    // The goat and the Kohen Gadol at its head stand south of the flight at z = 14.6 to 15.7 (`goat` and `stationFor`), so both views take them
    // in, together with the wool in the doorway in the House of Hordos, at 16:9 and in portrait.
    azazel: era === 'bayis_sheni'
      ? camera([-48.5, 21.0, 29.5], [-44.0, 21.9, 9.2], 64)
      : sheni
        ? camera([-46, ulam - 1, 26], [-42.5, ulam - 3.8, 13], 58)
        : camera([ex + (tent ? 11 : 15), ey + 4.4, 7.5], [ex + 1.5, ey + 1.6, 0.8], 55),
    torah_musaf: camera([tx - (tent ? 7.5 : 14.5), ty + 7.2, tz + 8.2], [tx, ty + 2.4, tz], 58),
    retrieve_vessels: camera([dx + (tent ? 1.8 : 5.2), dy + 3.7, tent ? -4.4 : -6.2], innerTarget, tent ? 66 : 64),
    // Angle the view from the entrance past the altar toward the lamps.
    evening_lamps: era === 'shiloh'
      ? camera([hx + 3.4, hy + 4.1, 3.9], [hx - 1.6, hy + 2, 0.8], 60)
      : camera([hx + 5, hy + 4, tent ? 3.5 : 5], [hx - 1, hy + 2, 0], 59),
  }
}

/** The views of the daily service. Each place is clear of the walls, the furniture and the people of its era. */
function dailyCameras(era: TempleEraId): Record<DailyAvodahSlotId, SequenceStage['cameraAmos']> {
  const tent = isMishkanPlan(era)
  const third = era === 'bayis_shlishi'
  const sheni = era === 'bayis_sheni' || era === 'bayis_sheni_ezra'
  const [hx, hy] = priestSpots[era].default_heichal.pos
  const [mx, mz] = tent ? [mishkan.vesselsX, mishkan.menorahZ] : sheni || third ? [-100, second.menorahZ] : [first.vesselsX, first.menorahZ]
  const [kx, , kz] = mishkan.kiyor
  const lampsY = hy + (tent ? 1.9 : 1.3)
  return {
    // In the Third House the view looks south-east across both converging torch-bearing guard patrols toward the glowing night altar.
    // Exterior Levite guard post outside the Azarah gates (Mishnah Middos 1:1–2; Rambam Beis HaBechirah 8:6),
    // framed looking west-southwest across the Ish Har HaBayis & guard toward the lit Eastern Gate & Sanctuary.
    daily_night_watch: third ? camera([146.5, 6.4, -22.5], [130.5, 3.6, -14.5], 50)
      : sheni ? camera([86, 11.8, -23.5], [73, 9.0, -17.5], 50)
      : era === 'bayis_rishon' ? camera([58, 5.8, -23.5], [45, 3.0, -17.5], 50)
      : camera([-14, 5.4, -19.5], [-27, 2.8, -13.5], 50),
    // From low down, so that he stays in the picture from his feet to his head while he is on the ramp.
    daily_terumas_hadeshen: tent
      ? viewOf('ashes', era, [-1, 2.4, 6], [3, 2.5, -1], 54)
      : viewOf('ashes', era, [-4, 2.1, 8.6], [3, 2.5, -0.4], 56),
    // From beyond the laver, with the fires of the altar behind it.
    daily_maarachah_kiyor: tent
      ? camera([kx - 7, 5.6, kz + 8.4], [kx + 6, 1.9, kz + 1.2], 47)
      : era === 'bayis_rishon'
        ? camera([-18, 7.4, 59], [-24.6, 3.9, 43], 52)
        : sheni
          ? camera([-44, 28.4, 27], [-28.5, 19.8, 9.5], 47)
          : camera([-36, 15.5, 22.5], [-21, 8.6, 6.8], 48),
    daily_morning_tamid_slaughter: viewOf('lamb', era, [5.6, 4.1, 5.8], [-0.2, 1.4, -0.4], 48),
    daily_menorah_dishun: third
      ? camera([-107.4, 14.6, 2.8], [-97.6, 12.2, 5.2], 62)
      : tent
        ? camera([mx + 6.4, hy + 4.3, -4.1], [mx - 0.4, lampsY + 0.2, mz + 0.2], 59)
        : sheni
          ? camera([mx + 6.4, hy + 4.3, 1.2], [mx - 0.6, lampsY + 0.55, mz], 58)
          : camera([mx + 6.0, hy + 4.3, 2.2], [mx - 0.5, lampsY + 0.3, mz], 58),
    daily_shema_ketores_payis: viewOf('payis', era, [-1.4, 5.4, 9.4], [0.0, 2.0, -0.4], 48),
    daily_morning_ketores_eivarim: third
      ? camera([-99, 13.8, -3.4], [-94.6, 12.3, 0], 48)
      : camera([hx + 3.8, hy + 4.3, -1.2], [hx - 1.5, hy + 2, 0.2], 54),
    daily_birkas_kohanim_shir: tent
      ? viewOf('blessing', era, [6.9, 9.4, 18.4], [1.1, 1.1, 3], 48)
      // In the second Temple the ledge of the altar comes near to the steps, so the eye is above it.
      : sheni
        ? viewOf('blessing', era, [9, 8.4, 20.9], [0.9, -1.2, 2], 50)
        : viewOf('blessing', era, era === 'bayis_rishon' ? [7.6, 8.6, 20.5] : [7.6, 4.8, 22.4], era === 'bayis_rishon' ? [0.6, 1.6, 2] : [0.9, -0.2, 2], 48),
    daily_midday_korbanos: viewOf('midday', era, [-2.4, 4.6, 12], [0.3, 1.7, 0], 48),
    daily_afternoon_tamid_menorah: tent
      ? camera([mx + 6.4, hy + 3.9, -2], [mx - 1.4, hy + 2.4, 2], 54)
      // Both the golden altar and the lamps are in view: from the east in the House of Shlomo, and from the west in the others.
      : era === 'bayis_rishon'
        ? camera([first.incenseX + 6, hy + 5, -3.4], [first.incenseX - 3, hy + 2.2, 3.2], 56)
        : camera([mx - 7.2, hy + 3.9, -2.6], [mx + 2.9, hy + 1.9, 3.4], 46),
    daily_evening_neilah: third
      ? viewOf('gate', era, [-1, 4, 8.8], [0.2, 2.9, 0], 56)
      : viewOf('gate', era, [-1.4, 3.5, 7.4], [0.1, 2.3, 0], 50),
  }
}

const dailyStages = (stages: Record<DailyAvodahSlotId, Omit<SequenceStage, 'id' | 'cameraAmos'>>, cameras: Record<DailyAvodahSlotId, SequenceStage['cameraAmos']>): SequenceStage[] =>
  (Object.keys(stages) as DailyAvodahSlotId[]).map(id => ({ id, cameraAmos: cameras[id], ...stages[id] }))

/** The eleven parts of the day in `liveSchedule.ts`, in the same order. A slot without a stage does not compile. */
const DAILY_STAGES: Record<DailyAvodahSlotId, Omit<SequenceStage, 'id' | 'cameraAmos'>> = {
  daily_night_watch: {
    durationSec: 12, sceneState: { ...ordinary, lighting: 'twilight' },
    en: {
      title: 'The night watch', subtitle: 'Shemiras HaMikdash at twenty-four posts',
      narration: 'Kohanim keep watch at three posts inside and Levi’im at twenty-one posts outside the Azarah. A fire warms the Beis HaMoked, where the elders of the Beis Av sleep with the keys of the Azarah in their charge. Before dawn two groups inspect the Azarah. On weekdays they carry two torches. On Shabbos they use lamps lit in place before Shabbos. At the chamber of the Chavitin they say: “Shalom, hakol shalom.” All is at peace. The Ish Har HaBayis goes round all twenty-four posts with torches before him; if a Levite outside the Azarah gates falls asleep on watch, he taps him with his staff and may singe his cloak, and people ask: “What is that sound in the Courtyard? The voice of a Levite being struck and his garment singed because he fell asleep on his watch!” (On Shabbos the model shows the guards without torches, blows or burning. The Mishnah does not say how the round was made then.)',
      citations: [cite('Mishnah Middos', '1:1–2', 'The twenty-four posts and the officer’s round.'), tamid('1:1', 'The three posts of the Kohanim, the fire and the keys.'), tamid('1:3', 'The two groups with torches, and their greeting.'), cite('Rambam, Hilchos Beis HaBechirah', '8:1–10', 'The laws of the watch.')],
    },
    he: {
      title: 'שמירת המקדש בלילה', subtitle: 'עשרים וארבעה מקומות שמירה',
      narration: 'הכהנים שומרים בשלושה מקומות בפנים והלויים בעשרים ואחד מקומות מחוץ לשערי העזרה. בבית המוקד דולקת מדורה, וזקני בית אב ישנים שם ומפתחות העזרה בידם. לפני עלות השחר בודקים הכהנים את העזרה בשתי כתות. בחול שתי אבוקות בידם ובשבת בודקים לאור נרות שהדליקו מערב שבת. כשהכתות נפגשות בלשכת עושי חביתין הן אומרות: ״שלום, הכל שלום״. איש הר הבית מחזר על כל משמר ומשמר ואבוקות דולקות לפניו; מי מן הלויים שמחוץ לעזרה שנמצא ישן על משמרו, חובטו במקלו ורשות בידו לשרוף את כסותו, והם אומרים: ״מה קול בעזרה? קול בן לוי לוקה ובגדיו נשרפין על שישן לו על משמרו״. (בשבת מציג המודל את השומרים בלי אבוקות, בלי הכאה ובלי שריפה. המשנה אינה מפרשת כיצד היה הסיבוב אז.)',
      citations: [cite('משנה מדות', 'א, א–ב', 'עשרים וארבע המשמרות וסיבובו של איש הר הבית.'), tamidHe('א, א', 'שלושת משמרות הכהנים, המדורה והמפתחות.'), tamidHe('א, ג', 'שתי הכתות באבוקות וברכת השלום.'), cite('רמב״ם הלכות בית הבחירה', 'ח, א–י', 'הלכות שמירת המקדש.')],
    },
  },
  daily_terumas_hadeshen: {
    durationSec: 12, sceneState: { ...ordinary, lighting: 'twilight' },
    en: {
      title: 'The first lottery and Terumas HaDeshen', subtitle: 'Before dawn, by the light of the altar fire',
      narration: 'The Kohanim who have immersed draw lots. The one chosen washes at the Kiyor and goes up the ramp barefoot and alone, with the silver Machtah. He takes the spent coals from the inner part of the fire, comes down and heaps them on the floor, east of the ramp.',
      citations: [tamid('1:2–4', 'The lottery, the silver pan and the place of the coals.'), yoma('2:1–2', 'Why a lottery decides who goes up.'), daily('2:10–12', 'Removing a portion of ash begins the daily service.')],
    },
    he: {
      title: 'הפיס הראשון ותרומת הדשן', subtitle: 'לפני עלות השחר, לאור המערכה',
      narration: 'הכהנים שטבלו מטילים פיס. הזוכה מקדש ידיו ורגליו מן הכיור ועולה בכבש יחף ויחידי, ומחתת הכסף בידו. הוא חותה מן הגחלים המאוכלות הפנימיות, יורד וצובר אותן על הרצפה במזרחו של הכבש.',
      citations: [tamidHe('א, ב–ד', 'הפיס, מחתת הכסף ומקום הגחלים.'), yomaHe('ב, א–ב', 'מדוע התקינו פיס לתרומת הדשן.'), dailyHe('ב, י–יב', 'תרומת הדשן פותחת את עבודת היום.')],
    },
  },
  daily_maarachah_kiyor: {
    durationSec: 13, sceneState: { ...ordinary },
    en: {
      title: 'The Ma’arachah and washing at the Kiyor', subtitle: 'Three fires, two logs and twelve spouts',
      narration: 'Ben Katin’s wheel draws the Kiyor up from its cistern. The other Kohanim hurry to wash, each hand on the foot beneath it. They heap up the ash and lay three fires: the large one, one for the coals of the Ketores and one that keeps the fire alive. One Kohen adds two logs.',
      citations: [tamid('1:4–2:5', 'The sound of the wheel, the washing and the wood.'), yoma('3:10', 'Ben Katin’s twelve spouts and his wheel.'), daily('2:2–9', 'The two logs and the three fires.'), cite('Bavli Zevachim', '19b', 'The standing posture at the basin.')],
    },
    he: {
      title: 'סידור המערכה וקידוש ידיים ורגליים', subtitle: 'שלוש מערכות, שני גזרי עצים ושנים עשר דדים',
      narration: 'המוכני שעשה בן קטין מעלה את הכיור מן הבור. שאר הכהנים ממהרים לקדש, יד ימין על רגל ימין ויד שמאל על רגל שמאל. הם מעלים את האפר על התפוח ומסדרים שלוש מערכות: הגדולה, מערכת הקטורת ומערכת קיום האש. כהן אחד מוסיף שני גזרי עצים.',
      citations: [tamidHe('א, ד–ב, ה', 'קול המוכני, הקידוש וסידור העצים.'), yomaHe('ג, י', 'שנים עשר הדדים והמוכני של בן קטין.'), dailyHe('ב, ב–ט', 'שני הגזרים ושלוש המערכות.'), cite('בבלי זבחים', 'יט ע״ב', 'אופן העמידה בשעת הקידוש.')],
    },
  },
  daily_morning_tamid_slaughter: {
    durationSec: 13, sceneState: { ...ordinary },
    en: {
      title: '“Barkai!” and the morning Tamid', subtitle: 'The great gate of the Heichal opens',
      narration: 'The lookout calls “Barkai!” Matya ben Shmuel’s version asks whether the whole east is light as far as Chevron. The Second Payis assigns thirteen Kohanim to slaughter, receive blood, clean the altar, tend the Menorah, and carry the limbs. The lamb — already inspected for four days in Lishkas HaTela’im — is checked again and drinks from a golden cup. When the great gate is heard opening, it is slaughtered at the north-western rings, and a Kohen dashes its blood on the altar.',
      citations: [tamid('3:1–7, 4:1', 'Second Payis of thirteen Kohanim, dawn call, four-day check, golden cup, gate, and rings.'), yoma('2:3, 3:1', 'The thirteen duties of the Second Payis and the lookout’s call.'), cite('Mishnah Arachin', '2:5', 'Four days of blemish inspection in Lishkas HaTela’im.'), cite('Mishnah Middos', '3:5', 'The rings, the hooks and the marble tables.')],
    },
    he: {
      title: '״ברקאי״ ותמיד של שחר', subtitle: 'פתיחת השער הגדול של ההיכל',
      narration: 'הרואה מכריז ״ברקאי״. לדברי מתיא בן שמואל שואלים אותו אם האיר פני כל המזרח עד שבחברון. הפיס השני מטיל עבודה על שלושה עשר כהנים לשחיטה, קבלה, דישון, מנורה והולכת האברים. הכבש — שנבדק ארבעה ימים מראש בלשכת הטלאים — נבדק שנית ומשקים אותו בכוס של זהב. כשנשמע קול השער הגדול שנפתח, שוחטים אותו בטבעות שבקרן צפונית מערבית וזורקים את דמו על המזבח.',
      citations: [tamidHe('ג, א–ז וכן ד, א', 'הפיס השני, הכרזת השחר, הביקור, כוס הזהב, השער והטבעות.'), yomaHe('ב, ג; ג, א', 'שלושה עשר הכהנים בפיס השני והכרזת הרואה.'), cite('משנה ערכין', 'ב, ה', 'בדיקת מום ארבעה ימים בלשכת הטלאים.'), cite('משנה מדות', 'ג, ה', 'הטבעות, האונקליות ושולחנות השיש.')],
    },
  },
  daily_menorah_dishun: {
    // Ambient Mizbeach HaZahav Ketores plume is suppressed in main.ts during this stage (Tamid 3:6/3:9/6:1: Dishun precedes Ketores).
    durationSec: 12, sceneState: { ...ordinary },
    en: {
      title: 'Hatavas HaNeros and the golden altar', subtitle: 'Five lamps, then two',
      narration: 'One Kohen gathers the ash of the golden altar into the golden Teni. Another clears the old wicks and oil from the lamps of the Menorah into the golden Kuz, and puts in fresh oil and wicks. He tends five lamps before the blood of the Tamid is dashed, and the other two after it — leaving the Ner HaMa’aravi burning to kindle the others. It is the second lamp from the east if the Menorah stands east–west (Rabbi, and Ra’avad), or the central lamp if it stands north–south (R’ Elazar b’R’ Shimon, and Rambam).',
      citations: [tamid('3:6–9, 6:1', 'The four vessels, the inner altar and two visits to the lamps.'), cite('Bavli Yoma', '33a', 'The blood of the Tamid comes between the five lamps and the two.'), cite('Bavli Menachos', '98b', 'Rabbi has the Menorah stand east–west, and R’ Elazar b’R’ Shimon north–south.'), cite('Rambam, Hilchos Beis HaBechirah', '3:12', 'Rules north–south. Ra’avad objects there from the order of the lamps in Tamid.'), daily('3:10–12, 3:17', 'Cleaning the lamps. The Kuz receives the burnt wicks and the leftover oil.')],
    },
    he: {
      title: 'הטבת הנרות ודישון המזבח הפנימי', subtitle: 'חמישה נרות ואחריהם שניים',
      narration: 'כהן אחד חופן את דשן מזבח הזהב אל הטני. חברו מוציא מנרות המנורה את הפתילות והשמן הישנים אל הכוז, ונותן בהם שמן חדש ופתילות חדשות. הטני והכוז הם כלים של זהב. הוא מיטיב חמישה נרות לפני זריקת דם התמיד, ואת שני הנרות הנותרים אחריה — ומשאיר את הנר המערבי דולק כדי להדליק ממנו. זהו הנר השני ממזרח אם המנורה מוצבת מזרח ומערב (רבי, וכן הראב״ד), או הנר האמצעי אם היא מוצבת צפון ודרום (רבי אלעזר ברבי שמעון, וכן פסק הרמב״ם).',
      citations: [tamidHe('ג, ו–ט וכן ו, א', 'ארבעת הכלים, המזבח הפנימי ושתי הכניסות להטבת הנרות.'), cite('בבלי יומא', 'לג ע״א', 'דם התמיד מפסיק בין חמישה נרות לשניים.'), cite('בבלי מנחות', 'צח ע״ב', 'לדעת רבי המנורה מוצבת מזרח ומערב, ולדעת רבי אלעזר ברבי שמעון צפון ודרום.'), cite('רמב״ם, הלכות בית הבחירה', 'ג, יב', 'פוסק צפון ודרום. הראב״ד משיג שם מסדר הנרות במסכת תמיד.'), dailyHe('ג, י–יב; ג, יז', 'ניקוי הנרות והטבתם. הכוז מקבל את הפתילות השרופות ואת שארית השמן.')],
    },
  },
  daily_shema_ketores_payis: {
    durationSec: 13, sceneState: { ...ordinary },
    en: {
      title: 'Shema and the Ketores lottery', subtitle: 'Held in the Lishkas HaGazis, shown here in the court',
      narration: 'The Kohanim say one blessing, the Ten Commandments and Shema. For the lottery they stand in a circle. The officer lifts the turban of one man, and the count begins from him. Each holds out one or two fingers to be counted. The third lottery is for the Ketores and the fourth for the limbs.',
      citations: [tamid('5:1–2', 'The blessings, Shema and the two lotteries.'), yoma('2:1–4', 'The fingers and the four lotteries.'), cite('Bavli Yoma', '22b, 25a', 'The fingers are counted, and the count begins from the man whose turban is lifted.'), daily('4:1–8', 'How the count is made.')],
    },
    he: {
      title: 'קריאת שמע ופיס הקטורת', subtitle: 'בלשכת הגזית. כאן מוצג הפיס בעזרה',
      narration: 'הכהנים מברכים ברכה אחת וקוראים את עשרת הדברות ואת שמע. לפיס הם עומדים בהיקף. הממונה נוטל מצנפת מראשו של אחד מהם, וממנו מתחיל המניין. כל אחד מוציא אצבע אחת או שתיים ועליהן מונים. הפיס השלישי לקטורת והרביעי להעלאת האברים.',
      citations: [tamidHe('ה, א–ב', 'הברכות, קריאת שמע ושני הפיסות.'), yomaHe('ב, א–ד', 'הוצאת האצבעות וארבעת הפיסות.'), cite('בבלי יומא', 'כב ע״ב, כה ע״א', 'מונים אצבעות, והמניין מתחיל במי שניטלה מצנפתו.'), dailyHe('ד, א–ח', 'כיצד מפיסים.')],
    },
  },
  daily_morning_ketores_eivarim: {
    durationSec: 13, sceneState: { ...ordinary },
    en: {
      title: 'The morning Ketores and the Eivarim', subtitle: 'The Magrefah sounds, and the people withdraw',
      narration: 'The Magrefah is thrown down between the Ulam and the altar, and Kohanim and Levi’im run to their places. In the Heichal one Kohen spreads the coals. The people withdraw, and another offers the Ketores. The limbs, salted on the ramp, and the Chavitin follow on the altar fire.',
      citations: [tamid('5:4–6:3', 'The Kaf, the Machtah, the Magrefah and the Ketores.'), tamid('4:3, 7:3', 'The salted limbs and how they are offered.'), daily('3:1–9', 'The twice-daily incense service.'), cite('Vayikra', '6:13–15', 'The Chavitin of the Kohen Gadol.')],
    },
    he: {
      title: 'קטורת של שחר והקטרת האברים', subtitle: 'קול המגרפה נשמע והעם פורש',
      narration: 'זורקים את המגרפה בין האולם למזבח, והכהנים והלויים רצים למקומותיהם. בהיכל מרדד כהן אחד את הגחלים. העם פורש, וחברו מקטיר את הקטורת. אחריה עולים אל אש המזבח האברים, שנמלחו על הכבש, והחביתין.',
      citations: [tamidHe('ה, ד–ו, ג', 'הכף, המחתה, המגרפה והקטורת.'), tamidHe('ד, ג וכן ז, ג', 'מליחת האברים והקטרתם.'), dailyHe('ג, א–ט', 'סדר הקטורת פעמיים ביום.'), cite('ויקרא', 'ו, יג–טו', 'חביתי כהן גדול.')],
    },
  },
  daily_birkas_kohanim_shir: {
    durationSec: 14, sceneState: { ...ordinary },
    en: {
      title: 'Birkas Kohanim, the wine and the Shir Shel Yom', subtitle: 'From the steps of the Ulam to the south-western horn',
      narration: 'The Kohanim raise their hands above their heads and give one blessing. The Mishnah describes the Name as written. After Shimon HaTzaddik the Kohanim no longer said it (Yoma 39b). Silver Chatzotzros sound. When the wine is poured on the altar, the Segan waves his cloths, Ben Arza strikes the cymbal and the Levi’im sing the psalm of the day. They are shown here side by side.',
      citations: [cite('Bamidbar', '6:22–27', 'The blessing given to Aharon and his sons.'), tamid('7:2–4', 'The blessing, the signals, the wine and the daily psalms.'), cite('Bavli Yoma', '39b', 'After Shimon HaTzaddik died, his fellow Kohanim no longer blessed with the Name.'), cite('Rashi on Sotah', '40b', 'The people answer “Baruch Shem Kevod Malchuso LeOlam VaEd”.'), cite('Rambam, Hilchos Tefillah', '14:9–10', 'The people answer “Baruch Hashem Elokim Elokei Yisrael min haolam ve’ad haolam”. After Shimon HaTzaddik died the Kohanim stopped saying the explicit Name, even in the Mikdash.'), cite('Mishnah Shekalim', '5:1', 'Ben Arza is in charge of the cymbal.'), cite('Mishnah Sukkah', '4:9', 'Silver bowls at the south-western corner.')],
    },
    he: {
      title: 'ברכת כהנים, ניסוך היין ושיר של יום', subtitle: 'ממעלות האולם ועד לקרן דרומית מערבית',
      narration: 'הכהנים נושאים את כפיהם על גבי ראשיהם ומברכים ברכה אחת. המשנה מתארת את אמירת השם ככתבו. לאחר שמעון הצדיק שוב לא אמרוהו הכהנים (יומא לט ע״ב). תוקעים בחצוצרות של כסף. בשעת ניסוך היין על המזבח מניף הסגן בסודרים, בן ארזא מקיש בצלצל והלויים שרים את מזמור היום. כאן הם מוצגים זה לצד זה.',
      citations: [cite('במדבר', 'ו, כב–כז', 'הברכה שנמסרה לאהרן ולבניו.'), tamidHe('ז, ב–ד', 'הברכה, האותות, הניסוך ומזמורי הימים.'), cite('בבלי יומא', 'לט ע״ב', 'משמת שמעון הצדיק נמנעו אחיו הכהנים מלברך בשם.'), cite('רש״י על סוטה', 'מ ע״ב', 'העם עונים ״ברוך שם כבוד מלכותו לעולם ועד״.'), cite('רמב״ם הלכות תפילה', 'יד, ט–י', 'העם עונים ״ברוך ה׳ אלוקים אלוקי ישראל מן העולם ועד העולם״. משמת שמעון הצדיק פסקו הכהנים מלומר את השם המפורש, אפילו במקדש.'), cite('משנה שקלים', 'ה, א', 'בן ארזא הממונה על הצלצל.'), cite('משנה סוכה', 'ד, ט', 'ספלי הכסף בקרן דרומית מערבית.')],
    },
  },
  daily_midday_korbanos: {
    durationSec: 13, sceneState: { ...ordinary, lighting: 'midday' },
    en: {
      title: 'The offerings of the people', subtitle: 'Nedarim and Nedavos between the two Tamid offerings',
      narration: 'Pilgrims bring their vows and gifts as Olos and Shelamim, and others bring offerings of atonement. An owner enters Ezras Kohanim only for his Semichah, Shechitah and Tenufah. He leans both hands on the head of his animal, and the Kohen stands ready with a Mizrak. The others who bring offerings wait in Ezras Yisrael. Kohanim carry the blood in Mizrakim, and the marble tables serve for rinsing. The Great Sanhedrin sits in the Lishkas HaGazis.',
      citations: [cite('Vayikra', '1:2–9, 3:1–5, 4:27–31', 'Olos, Shelamim and offerings of atonement.'), daily('1:3', 'Other offerings come between the two of the Tamid.'), cite('Mishnah Middos', '3:5, 5:4', 'The place of slaughter and the Lishkas HaGazis.'), cite('Mishnah Keilim', '1:8', 'A Yisrael enters Ezras Kohanim only for Semichah, Shechitah and Tenufah.')],
    },
    he: {
      title: 'קרבנות היחיד', subtitle: 'נדרים ונדבות בין שני התמידים',
      narration: 'ישראל מביאים את נדריהם ונדבותיהם, עולות ושלמים, ואחרים מביאים חטאות ואשמות. הבעלים נכנס לעזרת כהנים רק לסמיכה, לשחיטה ולתנופה. הוא סומך את שתי ידיו על ראש קרבנו, והכהן עומד מוכן עם המזרק. שאר המביאים ממתינים בעזרת ישראל. הכהנים מוליכים את הדם במזרקים, ועל שולחנות השיש מדיחים את הבשר. הסנהדרין הגדולה יושבת בלשכת הגזית.',
      citations: [cite('ויקרא', 'א, ב–ט; ג, א–ה; ד, כז–לא', 'עולות, שלמים וחטאות.'), dailyHe('א, ג', 'שאר הקרבנות קרבים בין שני התמידים.'), cite('משנה מדות', 'ג, ה וכן ה, ד', 'בית המטבחיים ולשכת הגזית.'), cite('משנה כלים', 'א, ח', 'ישראל נכנס לעזרת כהנים רק לסמיכה, לשחיטה ולתנופה.')],
    },
  },
  daily_afternoon_tamid_menorah: {
    durationSec: 14, sceneState: { ...ordinary, lighting: 'tamid_afternoon' },
    en: {
      title: 'The afternoon Tamid and lighting the Menorah', subtitle: 'Tamid Shel Bein HaArbayim and Hadlakas HaNeros',
      narration: 'The second lamb is slaughtered at eight and a half hours of the day, at the north-eastern rings, and offered at nine and a half. The Ketores is offered again, and all seven lamps of the Menorah are lit to burn until morning. The other half of the Chavitin and the wine go up with trumpets and song.',
      citations: [cite('Mishnah Pesachim', '5:1', 'The hours of the afternoon Tamid.'), tamid('4:1, 7:3', 'The north-eastern rings, and the wine with its signals.'), cite('Shmos', '27:20–21, 30:8', 'The lamps from evening to morning, and the Ketores with them.'), daily('1:3, 3:10–12', 'The afternoon offering and the lamps.')],
    },
    he: {
      title: 'תמיד של בין הערביים והדלקת הנרות', subtitle: 'העלאת שבעת נרות המנורה',
      narration: 'הכבש השני נשחט בשמונה שעות ומחצה, בטבעות שבקרן צפונית מזרחית, וקרב בתשע ומחצה. שבים ומקטירים קטורת ומדליקים את כל שבעת נרות המנורה, שיאירו עד הבוקר. מחציתם השנייה של החביתין והיין עולים בתקיעות ובשיר.',
      citations: [cite('משנה פסחים', 'ה, א', 'שעות התמיד של בין הערביים.'), tamidHe('ד, א וכן ז, ג', 'הטבעות שבצפון מזרח, והניסוך ואותותיו.'), cite('שמות', 'כז, כ–כא וכן ל, ח', 'הנרות מערב עד בוקר והקטורת עמהם.'), dailyHe('א, ג וכן ג, י–יב', 'התמיד השני והנרות.')],
    },
  },
  daily_evening_neilah: {
    durationSec: 13, sceneState: { ...ordinary, lighting: 'twilight' },
    en: {
      title: 'The evening Eivarim and locking the gates', subtitle: 'Ne’ilas HaShe’arim',
      narration: 'The limbs and fats of the day may burn on the altar all night. In the Beis HaMoked a Kohen lifts the marble slab by its ring and takes the keys from their chain. He locks the gates from inside and hangs the keys in their place again, in the charge of the elders of the Beis Av.',
      citations: [cite('Mishnah Middos', '1:8–9', 'The elders, the marble slab, the chain and the keys.'), tamid('1:1', 'The keys are with the elders of the Beis Av.'), cite('Mishnah Berachos', '1:1', 'Limbs and fats may burn until dawn.'), cite('Mishnah Shekalim', '5:1', 'Ben Gever is in charge of locking the gates.')],
    },
    he: {
      title: 'הקטרת אברים בערב ונעילת השערים', subtitle: 'מפתחות העזרה בידי זקני בית אב',
      narration: 'אברי קרבנות היום וחלביהם קרבים על המזבח כל הלילה. בבית המוקד מגביה כהן את טבלת השיש בטבעתה ונוטל את המפתחות מן השלשלת. הוא נועל את השערים מבפנים ומחזיר את המפתחות למקומם, לידי זקני בית אב.',
      citations: [cite('משנה מדות', 'א, ח–ט', 'הזקנים, טבלת השיש, השלשלת והמפתחות.'), tamidHe('א, א', 'המפתחות בידי זקני בית אב.'), cite('משנה ברכות', 'א, א', 'הקטר חלבים ואברים עד שיעלה עמוד השחר.'), cite('משנה שקלים', 'ה, א', 'בן גבר הממונה על נעילת שערים.')],
    },
  },
}

/** The whole day, as it is shown in the Third Beis HaMikdash. The order of the stages is that of `DAILY_AVODAH_SLOTS`. */
export const TAMID_SEQUENCE: AvodahSequence = {
  id: 'tamid',
  en: {
    title: 'The daily Avodah · twenty-four hours',
    subtitle: 'From the night watch to the locking of the gates',
    overview: 'Follow one day of the Beis HaMikdash in eleven scenes. The sources give the order of the service and a few of its hours. The other hours are a choice of this model.',
  },
  he: {
    title: 'עבודת היום במקדש · עשרים וארבע שעות',
    subtitle: 'משמירת הלילה ועד לנעילת השערים',
    overview: 'יום שלם במקדש באחד עשר מעמדים. המקורות מוסרים את סדר העבודה ומקצת משעותיה. שאר השעות נקבעו לצורך הדגם.',
  },
  stages: dailyStages(DAILY_STAGES, dailyCameras('bayis_shlishi')),
}

export const AVODAH_SEQUENCES: Readonly<Record<SequenceId, AvodahSequence>> = {
  yom_kippur: YOM_KIPPUR_SEQUENCE,
  tamid: TAMID_SEQUENCE,
  korbanos: KORBANOS_SEQUENCE,
  ...INDIVIDUAL_KORBAN_SEQUENCES,
}

type StageChange = {
  en: Partial<StageText>
  he: Partial<StageText>
  sceneState?: Partial<SequenceStage['sceneState']>
}
type Changes = Partial<Record<YomKippurStageId, StageChange>>

// Do not project Second Temple installations or the later gold lots into the
// earlier services. Keep the common order, with the source of each change.
const earlierRites: Changes = {
  oath_of_kohen_gadol: {
    en: {
      subtitle: 'Erev Yom Kippur · Shown here from Second Temple law',
      narration: 'In Bayis Sheni, the elders of the Beis Din hand the Kohen Gadol over to the elders of the Kehunah (the Mishmar), who bring him up to the upper chamber of Beis Avtinas and adjure him: “My master the Kohen Gadol, we are emissaries of the Beis Din and you are our emissary and the emissary of the Beis Din; we adjure you by Him Who caused His Name to dwell in this House that you shall not alter anything of all that we have instructed you.” He turns aside and weeps, and they turn aside and weep. (The model stages this indoor scene outside, by the Ulam, so that it can be seen.)',
    },
    he: {
      subtitle: 'ערב יום הכיפורים · מוצג כאן מסדר בית שני',
      narration: 'בבית שני מסרוהו זקני בית דין לזקני כהונה, והם העלוהו לעליית בית אבטינס והשביעוהו: ״אישי כהן גדול, אנו שלוחי בית דין ואתה שלוחנו ושלוח בית דין; משביעין אנו עליך במי ששכן שמו בבית הזה שלא תשנה דבר מכל מה שאמרנו לך״. הוא פורש ובוכה והן פורשין ובוכין. (במודל מוצג המעמד בחוץ, ליד האולם, כדי שייראה.)',
    },
  },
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
}

const secondTempleRites: Changes = {
  inner_ketores: {
    en: {
      subtitle: 'First entry · The golden Machtah on the Even HaShtiyah',
      narration: 'With the Aron hidden, the Kohen Gadol walks north through the 1-amah Amah Traksin between the two opposite-folded curtains and sets the golden Machtah of coals directly on the Even HaShtiyah. He adds the incense and the room fills with smoke.',
      citations: [yoma('4:4, 5:1', 'The golden pan and the two curtains.'), yoma('5:2', 'He places the pan on the stone.'), cite('Bavli Yoma', '52b', 'Yoshiyahu hid the Aron.')],
    },
    he: {
      subtitle: 'כניסה ראשונה · מחתת הזהב על אבן השתייה',
      narration: 'משנגנז הארון צועד הכהן הגדול צפונה באמה טרקסין בין שתי הפרוכות הפרופות זו כנגד זו ומניח את מחתת הזהב ובה הגחלים ישירות על אבן השתייה. הוא נותן קטורת על הגחלים והבית מתמלא עשן.',
      citations: [yomaHe('ד, ד וכן ה, א', 'מחתת הזהב ושתי הפרוכות.'), yomaHe('ה, ב', 'הנחת המחתה על האבן.'), cite('בבלי יומא', 'נב ע״ב', 'יאשיהו גנז את הארון.')],
    },
  },
  hazaos_par: {
    sceneState: { kohenGadolSpot: 'kodesh_hakodashim' },
    en: {
      subtitle: 'Second entry · 1 upward & 7 downward toward the Even HaShtiyah',
      narration: 'With the Aron hidden, the golden Machtah of coals stays glowing upon the Even HaShtiyah. Passing again through the double Parochos with his bull’s blood, he sprinkles once upward and seven times downward toward the place of the Ark.',
      citations: [yoma('5:2–3', 'The stone and the second entry with the bull’s blood.')],
    },
    he: {
      subtitle: 'כניסה שנייה · אחת למעלה ושבע למטה כנגד אבן השתייה',
      narration: 'משנגנז הארון נשארת מחתת הזהב ובה הגחלים לוחשת על אבן השתייה. הכהן הגדול עובר שוב בין שתי הפרוכות עם דם הפר ומזה אחת למעלה ושבע למטה כנגד מקום הארון.',
      citations: [yomaHe('ה, ב–ג', 'אבן השתייה והכניסה השנייה בדם הפר.')],
    },
  },
  hazaos_sair: {
    sceneState: { kohenGadolSpot: 'paroches_sprinkle' },
    en: {
      subtitle: 'Third entry · Inside the Devir, before the outer Paroches & on the Golden Altar',
      narration: 'He enters the Devir a third time to sprinkle the goat’s blood toward the Even HaShtiyah, then stands east of the outer Paroches to repeat both sets toward the veil before mixing the bloods and applying them to the Golden Altar.',
      citations: [yoma('5:4–6', 'The third entry with the goat’s blood, sprinklings before the Paroches, and the mixed blood on the altar.')],
    },
    he: {
      subtitle: 'כניסה שלישית · בדביר, כנגד הפרוכת החיצונה ועל מזבח הזהב',
      narration: 'הוא נכנס לדביר פעם שלישית להזות מדם השעיר כנגד אבן השתייה, ואחר כך עומד ממזרח לפרוכת החיצונה וחוזר על הזאות הפר והשעיר כנגד הפרוכת לפני עירוב הדמים ומתנם על מזבח הזהב.',
      citations: [yomaHe('ה, ד–ו', 'הכניסה השלישית בדם השעיר, ההזאות כנגד הפרוכת ומתן הדמים המעורבים על המזבח.')],
    },
  },
  retrieve_vessels: {
    en: { narration: 'In fresh white linen the Kohen Gadol returns a fourth and final time through the double Parochos. He retrieves the incense spoon and lifts the golden Machtah from the Even HaShtiyah.' },
    he: { narration: 'בבגדי לבן של בין הערביים שב הכהן הגדול בפעם הרביעית והאחרונה ועובר בין שתי הפרוכות. הוא מוציא את כף הקטורת ונוטל את מחתת הזהב מעל אבן השתייה.' },
  },
}

const changesByEra: Record<EarlierEra, Changes> = {
  mishkan: mishkanRites,
  givon: {
    ...mishkanRites,
    inner_ketores: {
      en: { subtitle: 'Study of the inner service', narration: 'The Torah describes the incense service before the Kapores. At Givon the Aron was absent. This scene illustrates the law, without claiming the service took place here.' },
      he: { subtitle: 'לימוד עבודת פנים', narration: 'התורה מתארת את הקטרת הקטורת לפני הכפורת. בגבעון לא היה הארון. המעמד נועד ללימוד הדין ואין בו עדות שכך נהגו כאן.' },
    },
  },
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
  },
  bayis_rishon: {
    ...earlierRites,
    morning_tamid: {
      en: { narration: 'After his first immersion, the Kohen Gadol puts on the eight garments and sanctifies his hands and feet. The morning Tamid begins at Shlomo’s stepped stone altar (28 × 28-amah base rising to the 20 × 20-amah hearth, 10 amos high).' },
      he: { narration: 'לאחר הטבילה הראשונה לובש הכהן הגדול שמונה בגדים ומקדש ידיים ורגליים. עבודת התמיד מתחילה במזבח האבנים של שלמה (יסוד 28 על 28 אמות העולה אל מערכה של 20 על 20 אמות, בגובה עשר אמות).' },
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
  },
  // Bayis Sheni of Herod has the roof bath of the Kohen Gadol over Lishkas HaParvah, which the model builds. Middos 5:3, Yoma 3:3.
  bayis_sheni: {
    ...secondTempleRites,
    white_linen: {
      en: {
        subtitle: 'Second immersion · On the roof of Lishkas HaParvah',
        narration: 'For the second through fifth immersions the Kohen Gadol returns to the roof of Lishkas HaParvah in the northeastern Azarah. A sheet of linen is spread between him and the people. He sanctifies his hands and feet, removes the gold garments and immerses in the bath of the Kohen Gadol. Now dressed in a linen tunic, breeches, sash and turban, he sanctifies again.',
        citations: [cite('Vayikra', '16:4', 'The four linen garments.'), yoma('3:3, 3:6–7', 'The four later immersions are in the Kodesh, over the chamber of HaParvah.'), cite('Mishnah Middos', '5:3', 'The bath of the Kohen Gadol was on the roof of Lishkas HaParvah.')],
      },
      he: {
        subtitle: 'טבילה שנייה · על גג לשכת הפרווה',
        narration: 'מן הטבילה השנייה ועד החמישית טובל הכהן הגדול על גג לשכת הפרווה שבצפון מזרח העזרה. פורשים סדין של בוץ בינו לבין העם. הכהן הגדול מקדש ידיים ורגליים, פושט בגדי זהב וטובל בבית הטבילה שלו. הוא לובש כתונת, מכנסיים, אבנט ומצנפת של בד ושב ומקדש ידיים ורגליים.',
        citations: [cite('ויקרא', 'טז, ד', 'ארבעת בגדי הבד.'), yomaHe('ג, ג וכן ג, ו–ז', 'ארבע הטבילות האחרונות בקודש, על גבי בית הפרווה.'), cite('משנה מדות', 'ה, ג', 'בית הטבילה של הכהן הגדול היה על גג לשכת הפרווה.')],
      },
    },
  },
}

// ---------------------------------------------------------------------------
// The daily service in the earlier eras. The lotteries, the wheel of Ben Katin, the chambers and the
// officers of the Mishnah belong to Bayis Sheni, so the text says what the sources tell about each era.
// ---------------------------------------------------------------------------

type DailyChanges = Partial<Record<DailyAvodahSlotId, StageChange>>

const beforeLotteries: DailyChanges = {
  daily_terumas_hadeshen: {
    en: {
      title: 'Terumas HaDeshen', subtitle: 'Before dawn',
      narration: 'Wearing linen, a Kohen lifts a portion of the ashes that the burnt offering has left on the fire. He sets it on the ground beside the altar.',
      citations: [cite('Vayikra', '6:3–4', 'The linen garments and the removal of ashes.')],
    },
    he: {
      title: 'תרומת הדשן', subtitle: 'לפני עלות השחר',
      narration: 'הכהן לובש בגדי בד ומרים מן הדשן שנותר מן העולה על האש. הוא מניח אותו על הארץ אצל המזבח.',
      citations: [cite('ויקרא', 'ו, ג–ד', 'בגדי הבד ותרומת הדשן.')],
    },
  },
  daily_morning_tamid_slaughter: {
    en: {
      title: 'The morning Tamid', subtitle: 'At dawn, north of the altar',
      narration: 'At dawn the Kohanim bring the first of the two yearling lambs to the north side of the altar. Its blood is received in a Mizrak and dashed on the altar. The second lamb is offered toward evening.',
      citations: [cite('Bamidbar', '28:3–4', 'One lamb each morning and one each afternoon.'), cite('Vayikra', '1:11', 'The north side of the altar.')],
    },
    he: {
      title: 'תמיד של שחר', subtitle: 'עם שחר, בצפון המזבח',
      narration: 'עם שחר מביאים הכהנים את הראשון משני הכבשים בני השנה אל צפון המזבח. את דמו מקבלים במזרק וזורקים על המזבח. את הכבש השני מקריבים בין הערביים.',
      citations: [cite('במדבר', 'כח, ג–ד', 'כבש אחד בבוקר וכבש שני בין הערביים.'), cite('ויקרא', 'א, יא', 'על ירך המזבח צפונה.')],
    },
  },
  daily_menorah_dishun: {
    en: {
      subtitle: 'The lamps are tended every morning',
      narration: 'Each morning a Kohen cleans the lamps and prepares fresh wicks and pure olive oil. The ash of the golden altar is cleared before the Ketores is offered.',
      citations: [cite('Shmos', '27:20–21, 30:7', 'The oil, the lamps and their tending in the morning.')],
    },
    he: {
      subtitle: 'הטבה בכל בוקר',
      narration: 'בכל בוקר מנקה הכהן את הנרות ומכין פתילות חדשות ושמן זית זך. את דשן מזבח הזהב מסלקים לפני הקטרת הקטורת.',
      citations: [cite('שמות', 'כז, כ–כא וכן ל, ז', 'השמן, הנרות והטבתם בבוקר.')],
    },
  },
  daily_morning_ketores_eivarim: {
    en: {
      title: 'The morning Ketores', subtitle: 'The golden altar before the veil',
      narration: 'As the lamps are tended each morning, fragrant Ketores burns on the golden altar. On the outer altar the limbs of the lamb go up salted, and with them half of the Chavitin of the Kohen Gadol.',
      citations: [cite('Shmos', '30:6–8', 'The place and times of the incense service.'), cite('Vayikra', '2:13, 6:13–15', 'The salt of every offering, and the Chavitin.')],
    },
    he: {
      title: 'קטורת של שחר', subtitle: 'מזבח הזהב לפני הפרוכת',
      narration: 'בכל בוקר בשעת הטבת הנרות מקטירים קטורת סמים על מזבח הזהב. על המזבח החיצון עולים אברי הכבש מלוחים, ועמם מחצית החביתין של הכהן הגדול.',
      citations: [cite('שמות', 'ל, ו–ח', 'מקום הקטורת וזמני הקטרתה.'), cite('ויקרא', 'ב, יג וכן ו, יג–טו', 'המלח שעל כל קרבן והחביתין.')],
    },
  },
  daily_afternoon_tamid_menorah: {
    en: {
      narration: 'Toward evening the second lamb is offered with its fine flour, oil and wine. The Ketores burns again before the veil, and the Kohen lights the lamps of the Menorah, to burn from evening until morning.',
      citations: [cite('Bamidbar', '28:4–8', 'The second lamb with its flour and wine.'), cite('Shmos', '27:20–21, 30:8', 'The lamps and the Ketores toward evening.')],
    },
    he: {
      narration: 'בין הערביים מקריבים את הכבש השני עם הסולת, השמן והיין. שבים ומקטירים קטורת לפני הפרוכת, והכהן מעלה את נרות המנורה, שיאירו מערב עד בוקר.',
      citations: [cite('במדבר', 'כח, ד–ח', 'הכבש השני, מנחתו ונסכו.'), cite('שמות', 'כז, כ–כא וכן ל, ח', 'הנרות והקטורת בין הערביים.')],
    },
  },
}

const mishkanDay: DailyChanges = {
  ...beforeLotteries,
  daily_night_watch: {
    en: {
      subtitle: 'The camp around the Mishkan',
      narration: 'Moshe, Aharon and his sons camp before the entrance on the east, and the families of Levi on the other three sides. They keep the watch of the Mishkan, while the fire stays alight on the altar all night. The round with torches illustrates the later custom of the Mishnah.',
      citations: [cite('Bamidbar', '3:23–38, 18:2–5', 'The camps and the charge of the Mishkan.'), cite('Vayikra', '6:2', 'The fire burns all night.'), tamid('1:3', 'The later round with torches.')],
    },
    he: {
      subtitle: 'המחנה סביב המשכן',
      narration: 'משה, אהרן ובניו חונים לפני הפתח במזרח, ומשפחות הלוי בשלוש הרוחות האחרות. הם שומרים את משמרת המשכן, ואש המזבח דולקת כל הלילה. הסיבוב באבוקות ממחיש את המנהג המאוחר שבמשנה.',
      citations: [cite('במדבר', 'ג, כג–לח וכן יח, ב–ה', 'החניות ומשמרת המשכן.'), cite('ויקרא', 'ו, ב', 'האש דולקת כל הלילה.'), tamidHe('א, ג', 'הסיבוב באבוקות בתקופה מאוחרת.')],
    },
  },
  daily_maarachah_kiyor: {
    en: {
      title: 'Wood on the fire and washing at the Kiyor', subtitle: 'The copper Kiyor and its stand',
      narration: 'Every morning the Kohen lays wood on the altar fire, which must not go out. Before they enter the Ohel Moed or come near the altar, Aharon and his sons wash hands and feet from the Kiyor that stands between the two.',
      citations: [cite('Vayikra', '6:5–6', 'Wood every morning, and the constant fire.'), cite('Shmos', '30:18–21, 38:8', 'The basin, its stand and the mirrors used for the copper.')],
    },
    he: {
      title: 'עצים על האש וקידוש ידיים ורגליים', subtitle: 'כיור הנחושת וכנו',
      narration: 'בכל בוקר מבער הכהן עצים על אש המזבח, שאינה כבה. לפני הכניסה לאוהל מועד או הגישה למזבח רוחצים אהרן ובניו את ידיהם ואת רגליהם מן הכיור העומד ביניהם.',
      citations: [cite('ויקרא', 'ו, ה–ו', 'עצים בכל בוקר ואש התמיד.'), cite('שמות', 'ל, יח–כא וכן לח, ח', 'הכיור וכנו ומראות הצובאות שמהן נעשו.')],
    },
  },
  daily_menorah_dishun: {
    en: { ...beforeLotteries.daily_menorah_dishun!.en, subtitle: 'The Menorah in the 10 × 20-amah Kodesh' },
    he: { ...beforeLotteries.daily_menorah_dishun!.he, subtitle: 'המנורה בקודש שרוחבו עשר אמות ואורכו עשרים' },
  },
  daily_shema_ketores_payis: {
    en: {
      title: 'Who offers the Ketores', subtitle: 'The lottery belongs to a later time',
      narration: 'The Torah gives the daily Ketores to Aharon, together with the tending of the lamps. The four daily lotteries were introduced in Bayis Sheni. The circle of Kohanim shown here illustrates that later custom.',
      citations: [cite('Shmos', '30:7–8', 'Aharon offers the Ketores morning and evening.'), yoma('2:1–4', 'The lotteries and the reason for them.')],
    },
    he: {
      title: 'מי מקטיר את הקטורת', subtitle: 'הפיס הונהג בתקופה מאוחרת',
      narration: 'התורה מוסרת לאהרן את קטורת התמיד עם הטבת הנרות. ארבעת הפיסות שבכל יום הותקנו בבית שני. הכהנים העומדים כאן בהיקף ממחישים את המנהג המאוחר.',
      citations: [cite('שמות', 'ל, ז–ח', 'אהרן מקטיר בבוקר ובין הערביים.'), yomaHe('ב, א–ד', 'הפיסות וטעמן.')],
    },
  },
  daily_birkas_kohanim_shir: {
    en: {
      title: 'Birkas Kohanim and the wine', subtitle: 'Aharon and his sons',
      narration: 'The Kohanim lift their hands and bless Israel with three verses. With each lamb of the Tamid come fine flour mixed with oil and a quarter of a hin of wine. The Torah commands silver trumpets over communal offerings. The cloths and the cymbal are signals of the later Beis HaMikdash.',
      citations: [cite('Bamidbar', '6:22–27, 10:8–10', 'The blessing and the silver trumpets.'), cite('Vayikra', '9:22', 'Aharon raises his hands.'), cite('Shmos', '29:38–42', 'The flour and the wine of the daily offering.')],
    },
    he: {
      title: 'ברכת כהנים וניסוך היין', subtitle: 'אהרן ובניו',
      narration: 'הכהנים נושאים את כפיהם ומברכים את ישראל בשלושה פסוקים. עם כל כבש של התמיד מביאים סולת בלולה בשמן ורביעית ההין יין לנסך. התורה מצווה לתקוע בחצוצרות כסף על קרבנות הציבור. הסודרים והצלצל הם אותות של המקדש המאוחר.',
      citations: [cite('במדבר', 'ו, כב–כז וכן י, ח–י', 'הברכה וחצוצרות הכסף.'), cite('ויקרא', 'ט, כב', 'אהרן נושא את ידיו.'), cite('שמות', 'כט, לח–מב', 'הסולת והיין של עולת התמיד.')],
    },
  },
  daily_midday_korbanos: {
    en: {
      subtitle: 'At the entrance of the Ohel Moed',
      narration: 'Israelites bring their Olos and Shelamim to the entrance of the Ohel Moed. The owner leans his hands on the head of the animal. Aharon’s sons receive the blood and dash it round the altar.',
      citations: [cite('Vayikra', '1:2–9, 3:1–5', 'The order of the Olah and the Shelamim.')],
    },
    he: {
      subtitle: 'בפתח אוהל מועד',
      narration: 'ישראל מביאים את עולותיהם ושלמיהם אל פתח אוהל מועד. הבעלים סומך את ידיו על ראש הקרבן. בני אהרן מקבלים את הדם וזורקים אותו על המזבח סביב.',
      citations: [cite('ויקרא', 'א, ב–ט וכן ג, א–ה', 'סדר העולה והשלמים.')],
    },
  },
  daily_evening_neilah: {
    en: {
      title: 'The evening Eivarim and the gate', subtitle: 'The fire burns until morning',
      narration: 'The Olah stays on the altar fire all night until morning. An embroidered Masach of twenty amos closes the gate of the court. The keys that the elders hold here illustrate the later custom of the Beis HaMikdash.',
      citations: [cite('Vayikra', '6:2', 'The Olah on the fire through the night.'), cite('Shmos', '27:16', 'The curtain of the gate.'), cite('Mishnah Middos', '1:8–9', 'The keys in later times.')],
    },
    he: {
      title: 'הקטרת אברים בערב ושער החצר', subtitle: 'האש דולקת עד הבוקר',
      narration: 'העולה נשארת על מוקד המזבח כל הלילה עד הבוקר. מסך רקום בן עשרים אמה סוגר את שער החצר. המפתחות שבידי הזקנים ממחישים את המנהג המאוחר שבמקדש.',
      citations: [cite('ויקרא', 'ו, ב', 'העולה על המוקד כל הלילה.'), cite('שמות', 'כז, טז', 'מסך שער החצר.'), cite('משנה מדות', 'א, ח–ט', 'המפתחות בתקופה מאוחרת.')],
    },
  },
}

const dailyChangesByEra: Record<EarlierEra, DailyChanges> = {
  mishkan: mishkanDay,
  givon: mishkanDay,
  shiloh: {
    ...mishkanDay,
    daily_night_watch: {
      en: {
        subtitle: 'The night at Shiloh',
        narration: 'Eli lies in his place, and the young Shmuel in the precinct of the House of Hashem. The lamp of G-d has not yet gone out. Levi’im keep the watch of the Mishkan. The round with torches illustrates the later custom of the Mishnah.',
        citations: [cite('Shmuel I', '3:2–3', 'Eli and Shmuel at night.'), cite('Bamidbar', '18:2–5', 'The charge of the Mishkan.'), tamid('1:3', 'The later round with torches.')],
      },
      he: {
        subtitle: 'לילה במשכן שילה',
        narration: 'עלי שוכב במקומו, והנער שמואל בתחום היכל ה׳. נר אלוקים טרם יכבה. הלויים שומרים את משמרת המשכן. הסיבוב באבוקות ממחיש את המנהג המאוחר שבמשנה.',
        citations: [cite('שמואל א׳', 'ג, ב–ג', 'עלי ושמואל בלילה.'), cite('במדבר', 'יח, ב–ה', 'משמרת המשכן.'), tamidHe('א, ג', 'הסיבוב באבוקות בתקופה מאוחרת.')],
      },
    },
    daily_maarachah_kiyor: {
      en: {
        title: 'Wood on the fire and washing at the Kiyor', subtitle: 'The Kiyor in the court of Shiloh',
        narration: 'Every morning the Kohen lays wood on the altar fire. Before service the Kohanim wash their hands and feet at the copper Kiyor, between the altar and the doorway where Eli sat.',
        citations: [cite('Vayikra', '6:5–6', 'Wood every morning, and the constant fire.'), cite('Shmos', '30:18–21', 'The Kiyor and washing before service.'), cite('Shmuel I', '1:9', 'Eli at the doorway.')],
      },
      he: {
        title: 'עצים על האש וקידוש ידיים ורגליים', subtitle: 'הכיור בחצר משכן שילה',
        narration: 'בכל בוקר מבער הכהן עצים על אש המזבח. לפני העבודה רוחצים הכהנים את ידיהם ואת רגליהם בכיור הנחושת שבין המזבח לפתח שבו ישב עלי.',
        citations: [cite('ויקרא', 'ו, ה–ו', 'עצים בכל בוקר ואש התמיד.'), cite('שמות', 'ל, יח–כא', 'הכיור והרחצה לפני העבודה.'), cite('שמואל א׳', 'א, ט', 'עלי ליד הפתח.')],
      },
    },
    daily_birkas_kohanim_shir: {
      en: { ...mishkanDay.daily_birkas_kohanim_shir!.en, subtitle: 'At the doorway of Shiloh' },
      he: { ...mishkanDay.daily_birkas_kohanim_shir!.he, subtitle: 'בפתח משכן שילה' },
    },
    daily_midday_korbanos: {
      en: {
        subtitle: 'The yearly visit of Elkanah',
        narration: 'Elkanah goes up from his city each year to bow and to bring offerings at Shiloh, and his family eats of the Shelamim. The owner leans his hands on the head of the animal, and the Kohanim dash its blood on the altar.',
        citations: [cite('Shmuel I', '1:3–5', 'Elkanah and his family at Shiloh.'), cite('Vayikra', '3:1–5', 'The order of the Shelamim.')],
      },
      he: {
        subtitle: 'עלייתו של אלקנה מימים ימימה',
        narration: 'אלקנה עולה מעירו מדי שנה להשתחוות ולזבוח בשילה, ובני ביתו אוכלים מן השלמים. הבעלים סומך את ידיו על ראש הקרבן, והכהנים זורקים את דמו על המזבח.',
        citations: [cite('שמואל א׳', 'א, ג–ה', 'אלקנה וביתו בשילה.'), cite('ויקרא', 'ג, א–ה', 'סדר השלמים.')],
      },
    },
    daily_evening_neilah: {
      en: {
        title: 'The evening Eivarim and the doors of Shiloh', subtitle: 'Shmuel opens the doors in the morning',
        narration: 'The Olah stays on the altar fire all night. The House at Shiloh has doors, which Shmuel opens in the morning. The keys that the elders hold here illustrate the later custom of the Beis HaMikdash.',
        citations: [cite('Vayikra', '6:2', 'The Olah on the fire through the night.'), cite('Shmuel I', '3:15', 'Shmuel opens the doors of the House of Hashem.'), cite('Mishnah Middos', '1:8–9', 'The keys in later times.')],
      },
      he: {
        title: 'הקטרת אברים בערב ודלתות משכן שילה', subtitle: 'שמואל פותח את הדלתות בבוקר',
        narration: 'העולה נשארת על מוקד המזבח כל הלילה. לבית שבשילה יש דלתות, ושמואל פותח אותן בבוקר. המפתחות שבידי הזקנים ממחישים את המנהג המאוחר שבמקדש.',
        citations: [cite('ויקרא', 'ו, ב', 'העולה על המוקד כל הלילה.'), cite('שמואל א׳', 'ג, טו', 'שמואל פותח את דלתות בית ה׳.'), cite('משנה מדות', 'א, ח–ט', 'המפתחות בתקופה מאוחרת.')],
      },
    },
  },
  bayis_rishon: {
    ...beforeLotteries,
    daily_night_watch: {
      en: {
        subtitle: 'The gatekeepers of the Levi’im',
        narration: 'The Levi’im draw lots for the gates on the four sides of the House and stand watch facing watch: six on the east, four on the north, four on the south and others at the stores and on the west. The round with torches illustrates the later custom of the Mishnah.',
        citations: [cite('Divrei HaYamim I', '26:12–18', 'The gates and the number of the watches.'), tamid('1:3', 'The later round with torches.')],
      },
      he: {
        subtitle: 'שוערי הלויים',
        narration: 'הלויים מטילים גורלות על השערים שבארבע רוחות הבית ועומדים משמר לעומת משמר: שישה במזרח, ארבעה בצפון, ארבעה בדרום, והשאר באסופים ובמערב. הסיבוב באבוקות ממחיש את המנהג המאוחר שבמשנה.',
        citations: [cite('דברי הימים א׳', 'כו, יב–יח', 'השערים ומניין המשמרות.'), tamidHe('א, ג', 'הסיבוב באבוקות בתקופה מאוחרת.')],
      },
    },
    daily_maarachah_kiyor: {
      en: {
        title: 'Wood on the fire and washing at the Sea', subtitle: 'Yam Shel Shlomo and the ten lavers',
        narration: 'Every morning wood is laid on the fire of the bronze altar. The great Sea holds the water in which the Kohanim wash, and the ten smaller lavers serve to rinse the burnt offerings.',
        citations: [cite('Vayikra', '6:5–6', 'Wood every morning, and the constant fire.'), cite('Divrei HaYamim II', '4:6', 'Different uses of the Sea and the lavers.'), cite('Shmos', '30:19–21', 'Sanctification before service.')],
      },
      he: {
        title: 'עצים על האש ורחצה מן הים', subtitle: 'ים שלמה ועשרת הכיורות',
        narration: 'בכל בוקר מבערים עצים על אש מזבח הנחושת. הים הגדול נועד לרחצת הכהנים, ובעשרת הכיורות מדיחים את חלקי העולה.',
        citations: [cite('ויקרא', 'ו, ה–ו', 'עצים בכל בוקר ואש התמיד.'), cite('דברי הימים ב׳', 'ד, ו', 'התפקידים השונים של הים והכיורות.'), cite('שמות', 'ל, יט–כא', 'קידוש לפני העבודה.')],
      },
    },
    daily_menorah_dishun: {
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
    daily_shema_ketores_payis: {
      en: {
        title: 'The watch of the day', subtitle: 'The daily lottery belongs to a later time',
        narration: 'David divided the Kohanim into twenty-four watches by lot, and each serves in its turn. The four lotteries of every day were introduced in Bayis Sheni. The circle of Kohanim shown here illustrates that later custom.',
        citations: [cite('Divrei HaYamim I', '24:1–19', 'The twenty-four watches.'), yoma('2:1–4', 'The daily lotteries and the reason for them.')],
      },
      he: {
        title: 'משמר היום', subtitle: 'הפיס שבכל יום הונהג בתקופה מאוחרת',
        narration: 'דוד חילק את הכהנים בגורל לעשרים וארבע משמרות, וכל משמר עובד בתורו. ארבעת הפיסות שבכל יום הותקנו בבית שני. הכהנים העומדים כאן בהיקף ממחישים את המנהג המאוחר.',
        citations: [cite('דברי הימים א׳', 'כד, א–יט', 'עשרים וארבע המשמרות.'), yomaHe('ב, א–ד', 'הפיסות שבכל יום וטעמן.')],
      },
    },
    daily_birkas_kohanim_shir: {
      en: {
        subtitle: 'Before the Ulam',
        narration: 'The Kohanim face the people, raise their hands and say the three verses as one blessing. As the offering goes up, the Kohanim sound trumpets and the Levi’im sing to cymbals, harps and lyres, as David arranged. The Segan’s cloths are a signal known from the later Beis HaMikdash.',
        citations: [cite('Bamidbar', '6:22–27', 'The words of the blessing.'), cite('Divrei HaYamim II', '29:25–28', 'Song and trumpets over the offering.'), tamid('7:2–3', 'One blessing, and the later signals.')],
      },
      he: {
        subtitle: 'לפני האולם',
        narration: 'הכהנים פונים אל העם, נושאים את כפיהם ואומרים את שלושת הפסוקים כברכה אחת. בשעת העולה תוקעים הכהנים בחצוצרות והלויים שרים במצלתיים, בנבלים ובכינורות, כתקנת דוד. הסודרים שביד הסגן הם אות הידוע מן המקדש המאוחר.',
        citations: [cite('במדבר', 'ו, כב–כז', 'נוסח הברכה.'), cite('דברי הימים ב׳', 'כט, כה–כח', 'השיר והחצוצרות על העולה.'), tamidHe('ז, ב–ג', 'ברכה אחת והאותות המאוחרים.')],
      },
    },
    daily_midday_korbanos: {
      en: {
        narration: 'Israel brings Olos and Shelamim to the court of Shlomo’s House. The owner leans his hands on the head of the animal. The Kohanim dash the blood on the altar, and the parts of the Olah are rinsed in the ten lavers.',
        citations: [cite('Vayikra', '1:2–9, 3:1–5', 'The order of the Olah and the Shelamim.'), cite('Divrei HaYamim II', '4:6, 8:12–13', 'The lavers, and the offerings that Shlomo arranged.')],
      },
      he: {
        narration: 'ישראל מביאים עולות ושלמים אל העזרה של בית שלמה. הבעלים סומך את ידיו על ראש הקרבן. הכהנים זורקים את הדם על המזבח, ואת חלקי העולה מדיחים בעשרת הכיורות.',
        citations: [cite('ויקרא', 'א, ב–ט וכן ג, א–ה', 'סדר העולה והשלמים.'), cite('דברי הימים ב׳', 'ד, ו וכן ח, יב–יג', 'הכיורות והקרבנות שתיקן שלמה.')],
      },
    },
    daily_afternoon_tamid_menorah: {
      en: {
        narration: 'Toward evening the second lamb is offered with its flour, oil and wine. “The Menorah of gold and its lamps” are lit “every evening”. The Ketores burns again before the Devir.',
        citations: [cite('Bamidbar', '28:4–8', 'The second lamb with its flour and wine.'), cite('Divrei HaYamim II', '13:11', 'Offerings, Ketores and lamps, evening by evening.'), cite('Shmos', '30:8', 'The Ketores when the lamps are lit.')],
      },
      he: {
        narration: 'בין הערביים מקריבים את הכבש השני עם הסולת, השמן והיין. מעלים את ״מנורת הזהב ונרותיה״ בכל ערב, ושבים ומקטירים קטורת לפני הדביר.',
        citations: [cite('במדבר', 'כח, ד–ח', 'הכבש השני, מנחתו ונסכו.'), cite('דברי הימים ב׳', 'יג, יא', 'העולות, הקטורת והנרות בערב בערב.'), cite('שמות', 'ל, ח', 'הקטורת בשעת העלאת הנרות.')],
      },
    },
    daily_evening_neilah: {
      en: {
        subtitle: 'The gatekeepers hold the key',
        narration: 'The Olah stays on the altar fire all night. The Levi’im who keep the gates lodge around the House of G-d, and they are in charge of the key to open it every morning.',
        citations: [cite('Vayikra', '6:2', 'The Olah on the fire through the night.'), cite('Divrei HaYamim I', '9:23–27', 'The gatekeepers and the key.')],
      },
      he: {
        subtitle: 'השוערים ממונים על המפתח',
        narration: 'העולה נשארת על מוקד המזבח כל הלילה. הלויים השוערים לנים סביבות הבית, והם ממונים על המפתח לפתוח בכל בוקר.',
        citations: [cite('ויקרא', 'ו, ב', 'העולה על המוקד כל הלילה.'), cite('דברי הימים א׳', 'ט, כג–כז', 'השוערים והמפתח.')],
      },
    },
  },
  bayis_sheni_ezra: {
    ...beforeLotteries,
    daily_maarachah_kiyor: {
      en: {
        title: 'Wood on the fire and washing at the Kiyor', subtitle: 'The Kiyor of the returning exiles',
        narration: 'Families bring wood for the altar at fixed times of the year. Between the Ulam and the altar each Kohen washes his hands and feet from the Kiyor. Ben Katin made its twelve spouts and its wheel in a later generation.',
        citations: [cite('Nechemyah', '10:35', 'The families who bring the wood.'), cite('Shmos', '30:18–21', 'Washing before service.'), yoma('3:10', 'What Ben Katin added.')],
      },
      he: {
        title: 'עצים על האש וקידוש ידיים ורגליים', subtitle: 'הכיור בעזרת עולי בבל',
        narration: 'משפחות מביאות עצים למזבח בזמנים קבועים בשנה. בין האולם למזבח מקדש כל כהן את ידיו ואת רגליו מן הכיור. את שנים עשר הדדים ואת המוכני התקין בן קטין בדור מאוחר יותר.',
        citations: [cite('נחמיה', 'י, לה', 'המשפחות המביאות את העצים.'), cite('שמות', 'ל, יח–כא', 'רחצה לפני העבודה.'), yomaHe('ג, י', 'מה שהוסיף בן קטין.')],
      },
    },
    daily_menorah_dishun: {
      en: {
        subtitle: 'The Hasmonean Menorah',
        narration: 'A Kohen tends the lamps each morning. Generations after Zerubavel, the Hasmoneans began with tin-plated iron spits, then made a silver Menorah and finally a golden one.',
        citations: [cite('Shmos', '30:7', 'Tending the lamps.'), cite('Bavli Menachos', '28b', 'The Hasmonean restoration.')],
      },
      he: {
        subtitle: 'מנורת החשמונאים',
        narration: 'הכהן מיטיב את הנרות בכל בוקר. דורות אחרי זרובבל עשו החשמונאים מנורה משפודי ברזל מחופים בדיל, אחר כך מכסף ולבסוף מזהב.',
        citations: [cite('שמות', 'ל, ז', 'הטבת הנרות.'), cite('בבלי מנחות', 'כח ע״ב', 'חידוש המנורה בימי החשמונאים.')],
      },
    },
    daily_shema_ketores_payis: {
      en: {
        title: 'The lottery of the Kohanim', subtitle: 'An enactment of Bayis Sheni',
        narration: 'At first, whoever wished to clear the ashes ran up the ramp. After a Kohen was pushed and broke his leg, the court fixed a lottery. The Kohanim stand in a circle, the officer lifts the turban of one man, and from him he counts the fingers that they hold out.',
      },
      he: {
        title: 'פיס הכהנים', subtitle: 'תקנה של בית שני',
        narration: 'בראשונה כל מי שרצה לתרום את המזבח היה רץ ועולה בכבש. משנדחף כהן ונשברה רגלו התקינו בית דין פיס. הכהנים עומדים בהיקף, הממונה נוטל מצנפת מראשו של אחד מהם, וממנו הוא מונה את האצבעות שהם מוציאים.',
      },
    },
    daily_birkas_kohanim_shir: {
      en: {
        subtitle: 'Trumpets, cymbals and song in the rebuilt House',
        narration: 'The Kohanim raise their hands above their heads and give one blessing. When the returning exiles laid the foundation, Kohanim stood with trumpets and the Levi’im, sons of Asaf, with cymbals. They accompany the wine at the altar. The Segan’s cloths are known from the Mishnah.',
        citations: [cite('Ezra', '3:10–11', 'Trumpets, cymbals and praise.'), tamid('7:2–4', 'The blessing, the signals and the daily psalms.')],
      },
      he: {
        subtitle: 'חצוצרות, מצלתיים ושיר בבית שנבנה מחדש',
        narration: 'הכהנים נושאים את כפיהם על גבי ראשיהם ומברכים ברכה אחת. כשייסדו עולי בבל את ההיכל עמדו הכהנים בחצוצרות והלויים בני אסף במצלתיים. הם מלווים את ניסוך היין במזבח. הסודרים שביד הסגן ידועים מן המשנה.',
        citations: [cite('עזרא', 'ג, י–יא', 'החצוצרות, המצלתיים וההלל.'), tamidHe('ז, ב–ד', 'הברכה, האותות ומזמורי הימים.')],
      },
    },
    daily_midday_korbanos: {
      en: {
        subtitle: 'The gifts of those who returned',
        narration: 'From the day the altar is rebuilt, Israel brings the daily offering and the gifts of all who volunteer. Each owner leans his hands on the head of his animal. Kohanim carry the blood in Mizrakim to the altar.',
        citations: [cite('Ezra', '3:3–5', 'The altar, the Tamid and the gifts of the volunteers.'), cite('Vayikra', '1:2–9, 3:1–5', 'The order of the Olah and the Shelamim.')],
      },
      he: {
        subtitle: 'נדבות עולי בבל',
        narration: 'מיום שנבנה המזבח מחדש מביאים ישראל את עולת התמיד ואת נדבות כל המתנדבים. כל בעלים סומך את ידיו על ראש קרבנו. הכהנים מוליכים את הדם במזרקים אל המזבח.',
        citations: [cite('עזרא', 'ג, ג–ה', 'המזבח, התמיד ונדבת המתנדבים.'), cite('ויקרא', 'א, ב–ט וכן ג, א–ה', 'סדר העולה והשלמים.')],
      },
    },
  },
  bayis_sheni: {},
}

function adaptSequence(sequenceId: 'yom_kippur' | 'tamid', era: EarlierEra): AvodahSequence {
  const sequence = AVODAH_SEQUENCES[sequenceId]
  const temple = TEMPLE_ERA_MAP[era]
  const yomKippur = sequenceId === 'yom_kippur'
  const cameras: Record<string, SequenceStage['cameraAmos']> = yomKippur ? yomKippurCameras(era) : dailyCameras(era)
  const changes: Record<string, StageChange> = yomKippur ? changesByEra[era] : dailyChangesByEra[era]
  return {
    ...sequence,
    en: {
      ...sequence.en,
      overview: temple.en.name + ' · ' + (yomKippur ? temple.en.aronStatus : temple.en.laver),
    },
    he: {
      ...sequence.he,
      overview: temple.he.name + ' · ' + (yomKippur ? temple.he.aronStatus : temple.he.laver),
    },
    stages: sequence.stages.map(stage => {
      const change = changes[stage.id]
      const sceneState = { ...stage.sceneState, ...change?.sceneState }
      if (era !== 'bayis_sheni') sceneState.crimsonThread = 'none'
      return {
        ...stage, sceneState, cameraAmos: cameras[stage.id]!,
        en: { ...stage.en, ...change?.en },
        he: { ...stage.he, ...change?.he },
      }
    }),
  }
}

const eraSequences = new Map<string, AvodahSequence>()

function shiftDevirSequence(
  sequence: AvodahSequence,
  era: TempleEraId,
  evenHashtiyah: ShittahOptions['evenHashtiyah'],
): AvodahSequence {
  const dx = evenHashtiyahDxFor(era, evenHashtiyah)
  if (!dx) return sequence
  const clampDevirX = (x: number): number => Math.min(-115.2, Math.max(-132.5, x))
  return {
    ...sequence,
    stages: sequence.stages.map((stage) => {
      if (stage.sceneState.kohenGadolSpot !== 'kodesh_hakodashim') return stage
      const { pos, target, fov } = stage.cameraAmos
      return {
        ...stage,
        cameraAmos: {
          pos: [clampDevirX(pos[0] + dx), pos[1], pos[2]],
          target: [clampDevirX(target[0] + dx), target[1], target[2]],
          fov,
        },
      }
    }),
  }
}

export function getSequenceForEra(
  sequenceId: SequenceId,
  era: TempleEraId,
  evenHashtiyah: ShittahOptions['evenHashtiyah'] = 'center',
  yomKippurMusafOrder: ShittahOptions['yomKippurMusafOrder'] = 'r_akiva_morning',
): AvodahSequence {
  // Seder HaKorbanos & all 10 dedicated single-Korban sequences carry their own views and era text for all seven eras.
  if (sequenceId === 'korbanos') return getKorbanosSequenceForEra(era)
  if (isIndividualKorbanSequenceId(sequenceId)) return getIndividualKorbanSequenceForEra(sequenceId, era)
  const applyMusafOrder = (seq: AvodahSequence): AvodahSequence => {
    if (sequenceId !== 'yom_kippur' || yomKippurMusafOrder !== 'r_eliezer_afternoon') return seq
    return {
      ...seq,
      stages: seq.stages.map((stage) => {
        if (stage.id === 'morning_tamid') {
          return {
            ...stage,
            en: {
              ...stage.en,
              subtitle: 'First immersion · R’ Eliezer: Musaf bull & 7 lambs postponed to afternoon',
              narration: 'After immersing, the Kohen Gadol dons eight garments and sanctifies his hands and feet. He offers the morning Tamid, burns incense, and tends the lamps; following R’ Eliezer (Yoma 70a–b), the Musaf bull and seven lambs wait until after Torah reading.',
              citations: [yoma('3:3–5', 'The first immersion and morning service.'), cite('Bavli Yoma', '70a–b', 'R’ Eliezer postpones the Musaf bull and seven lambs until after Torah reading.')],
            },
            he: {
              ...stage.he,
              subtitle: 'טבילה ראשונה · שיטת רבי אליעזר: פר ושבעה כבשי מוסף נדחים לאחר קריאת התורה',
              narration: 'הכהן הגדול טובל, לובש שמונה בגדים ומקדש את ידיו ורגליו. הוא מקריב תמיד של שחר, מקטיר קטורת ומיטיב את הנרות; לפי שיטת רבי אליעזר (יומא ע ע״א–ע״ב) פר המוסף ושבעת הכבשים נדחים לאחר קריאת התורה.',
              citations: [yomaHe('ג, ג–ה', 'הטבילה הראשונה ועבודת הבוקר.'), cite('בבלי יומא', 'ע ע״א–ע״ב', 'רבי אליעזר דוחה את פר המוסף ושבעת הכבשים לאחר קריאת התורה.')],
            },
          }
        }
        if (stage.id === 'torah_musaf') {
          return {
            ...stage,
            en: {
              ...stage.en,
              subtitle: 'Third immersion · R’ Eliezer: full Musaf bull, 7 lambs, outer goat & two rams',
              narration: 'Holding a Torah scroll, the Kohen Gadol reads Acharei Mos and Ach BeAsor aloud, recites BeAsor (Bamidbar 29:7–11) by heart, and delivers eight blessings. He then immerses and dons the eight gold garments. In R’ Eliezer’s order (Yoma 70a–b), he now offers the Musaf bull and seven lambs together with the outer Musaf goat, his ram, the people’s ram, the Emurim, and the afternoon Tamid.',
              citations: [yoma('7:1–4', 'Torah reading, eight blessings, and Musaf timing.'), cite('Bavli Yoma', '70a–b', 'R’ Eliezer places the Musaf bull and seven lambs after Torah reading.')],
            },
            he: {
              ...stage.he,
              subtitle: 'טבילה שלישית · שיטת רבי אליעזר: פר המוסף, שבעת הכבשים, השעיר החיצון ושני האילים',
              narration: 'הכהן הגדול קורא בספר תורה את פרשת אחרי מות ואך בעשור, אומר את פרשת בעשור (במדבר כט, ז–יא) בעל פה, ומברך שמונה ברכות. אחר כך הוא טובל וחוזר לשמונת בגדי הזהב. לפי סדר רבי אליעזר (יומא ע ע״א–ע״ב), כעת הוא מקריב את פר המוסף ושבעת הכבשים יחד עם שעיר המוסף החיצון, אילו, איל העם, האימורים ותמיד של בין הערביים.',
              citations: [yomaHe('ז, א–ד', 'קריאת התורה, שמונה ברכות והמחלוקת בזמן המוסף.'), cite('בבלי יומא', 'ע ע״א–ע״ב', 'רבי אליעזר מקריב את פר המוסף ושבעת הכבשים אחר קריאת התורה.')],
            },
          }
        }
        return stage
      }),
    }
  }
  const dx = evenHashtiyahDxFor(era, evenHashtiyah)
  const musafKey = sequenceId === 'yom_kippur' ? `:${yomKippurMusafOrder}` : ''
  if (era === 'bayis_shlishi') {
    if (!dx && yomKippurMusafOrder === 'r_akiva_morning') return AVODAH_SEQUENCES[sequenceId]
    const key = `${era}:${sequenceId}:${evenHashtiyah}${musafKey}`
    let cached = eraSequences.get(key)
    if (!cached) {
      cached = applyMusafOrder(dx ? shiftDevirSequence(AVODAH_SEQUENCES[sequenceId], era, evenHashtiyah) : AVODAH_SEQUENCES[sequenceId])
      eraSequences.set(key, cached)
    }
    return cached
  }
  const key = dx || musafKey ? `${era}:${sequenceId}:${evenHashtiyah}${musafKey}` : `${era}:${sequenceId}`
  const cached = eraSequences.get(key)
  if (cached) return cached
  const base = adaptSequence(sequenceId, era)
  const sequence = applyMusafOrder(dx ? shiftDevirSequence(base, era, evenHashtiyah) : base)
  eraSequences.set(key, sequence)
  return sequence
}
