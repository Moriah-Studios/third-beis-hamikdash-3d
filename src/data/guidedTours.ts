/**
 * Six hands-free guided tours: a first visit, the sacred vessels, one day of the service, Maseches Middos, the vision of
 * Yechezkel, and the seven sanctuaries in their order.
 *
 * Each stop names its era, so its coordinates and its facts agree. Only `six_eras_evolution` moves from era to era:
 *  - `first_visit` is in Bayis Sheni, where Middos describes the southern gates, Ezras Nashim and the fifteen steps.
 *    Its Kodesh HaKodashim has no Aron.
 *  - `sacred_vessels` and `day_in_mikdash` are in Bayis Shlishi, where the model shows the Aron in its place.
 *  - `maseches_middos` is in Bayis Sheni, and `yechezkel_reed` is in Bayis Shlishi.
 *
 * Camera poses come from the tables that the app already uses (era highlights, source cards, stages of the Tamid).
 * They are read here rather than copied, so a change of the model moves the tours with it. The named
 * constants below are the only poses of this file.
 *
 * `full` and `simple` are read aloud, so they hold no references. Those are in `citation`. Every `he` is pure Hebrew.
 * Lazy-loaded with `ui/guidedTourBar.ts`. Keep the import of keilimInspector a type, or the tours carry its 3D code.
 */
import type { InspectableKliId } from '../builders/keilimInspector';
import { estimateNarrationMs } from '../engine/narrator';
import type { TimeOfDay } from '../engine/scene';
import { TEMPLE_ERA_MAP, type EraCamera, type TempleEraId } from './eras';
import type { FestivalEventId } from './events';
import { baseLang } from './i18n';
import type { Lang } from './i18n';
import type { BilingualText } from './playthroughs';
import { getSequenceForEra, type SequenceId } from './sequences';
import { SOURCE_MAP } from './sourcesIndex';
import { AMAH_STANDARDS, type AmahStandardId } from './units';

export type GuidedTourId =
  | 'first_visit' | 'sacred_vessels' | 'day_in_mikdash'
  | 'maseches_middos' | 'yechezkel_reed' | 'six_eras_evolution';
export type DocumentaryMovieId =
  | 'movie_express' | 'movie_seven_sanctuaries' | 'movie_avodah_yomtov';
export type GuidedTourOrMovieId = GuidedTourId | DocumentaryMovieId;
/** `full` is the standard caption. `simple` is the Quick Read for ages 6 to 11. */
export type TourTextLevel = 'full' | 'simple';

export interface GuidedTourShot {
  /** Part of the narration, from 0 to 1, at which the camera flies here. The first shot is at 0. See `shotForChunk`. */
  readonly at: number;
  /** In amos. */
  readonly camera: EraCamera;
}

export interface GuidedTourStop {
  readonly id: string;
  readonly era: TempleEraId;
  readonly lighting: TimeOfDay;
  readonly title: BilingualText;
  readonly full: BilingualText;
  readonly simple: BilingualText;
  readonly citation: BilingualText;
  /** An id in SOURCE_ENTRIES. */
  readonly sourceId: string;
  readonly shots: readonly GuidedTourShot[];
  /** The vessel of this stop, for the Keilim Studio. */
  readonly vesselId?: InspectableKliId;
  /** A stage of the service or festival to show. It is an id, because the order of the stages may change. */
  readonly sequence?: { readonly id: SequenceId | FestivalEventId; readonly stage: string };
}

export interface GuidedTour<Id extends GuidedTourOrMovieId = GuidedTourOrMovieId> {
  readonly id: Id;
  readonly title: BilingualText;
  readonly subtitle: BilingualText;
  readonly stops: readonly GuidedTourStop[];
  /** When `'movie'`, launches in continuous Documentary Cinema Mode with letterbox framing & chapter title cards. */
  readonly kind?: 'tour' | 'movie';
  /** Curated headline runtime in minutes for documentary films. */
  readonly approxMinutes?: number;
}

export interface DocumentaryMovie extends GuidedTour<DocumentaryMovieId> {
  readonly kind: 'movie';
  readonly approxMinutes: number;
}

// ---------------------------------------------------------------------------
// Camera poses
// ---------------------------------------------------------------------------

/** The pose of an era highlight in src/data/eras.ts. */
function highlight(era: TempleEraId, id: string): EraCamera {
  const found = TEMPLE_ERA_MAP[era].highlights.find((item) => item.id === id);
  if (!found) throw new Error(`Guided tour: no highlight ${id} in ${era}`);
  return found.cameraAmos;
}

/** The pose of a source card. Cards without an era of their own are in the coordinates of Bayis Shlishi. */
function card(id: string): EraCamera {
  const found = SOURCE_MAP[id];
  if (!found?.focusAmos) throw new Error(`Guided tour: no view for source ${id}`);
  return found.focusAmos;
}

const shots = (first: EraCamera, ...later: readonly (readonly [number, EraCamera])[]): readonly GuidedTourShot[] =>
  [{ at: 0, camera: first }, ...later.map(([at, camera]) => ({ at, camera }))];

/** A stage of the service in Bayis Shlishi, with its own light and pose. */
function service(id: SequenceId, stage: string, ...later: readonly (readonly [number, EraCamera])[]): Pick<GuidedTourStop, 'era' | 'lighting' | 'sequence' | 'shots'> {
  const era = 'bayis_shlishi';
  const found = getSequenceForEra(id, era).stages.find((item) => item.id === stage);
  if (!found) throw new Error(`Guided tour: no stage ${stage}`);
  return {
    era,
    lighting: found.sceneState.lighting,
    sequence: { id, stage },
    shots: shots(found.cameraAmos, ...later),
  };
}

/** In open air above the southern wall, on the way from the gates of Chuldah to the courts. */
const OVER_THE_SOUTH_WALL: EraCamera = { pos: [150, 120, 330], target: [70, 4, 40], fov: 52 };

/** Inside the Heichal of Bayis Shlishi. Pulled back and widened so the Kohen's head clears the top bar and the base clears the tour bar. */
const MENORAH_FROM_THE_WEST: EraCamera = { pos: [-105.0, 13.7, 2.3], target: [-99, 12.1, 6.5], fov: 55 };

/** Wide view inside the Devir of Bayis Shlishi (east wall x = -114, south wall z = +10) so both 10-amah Cheruvim heads clear the top bar and the Aron poles clear the tour bar. */
const ARON_IN_DEVIR: EraCamera = { pos: [-114.6, 14.3, 9.0], target: [-124, 14.6, 0], fov: 72 };

/** Wide exterior view of the Bayis Sheni Ulam facade so the full 100-amah crest clears the top bar. */
const ULAM_FACADE_WIDE: EraCamera = { pos: [48, 72, 62], target: [-52, 68, 0], fov: 60 };

/**
 * Centered on the machtah Kohen at [9.4, 4, 37.75] and the ash heap at [9.4, 4, 36.0] from the Tamid camera position
 * so he stays fully inside 390×844 portrait phones without cropping off the left edge.
 */
const TERUMAS_HADESHEN_VIEW: EraCamera = { pos: [18.0, 6.1, 40.0], target: [9.4, 6.0, 37.0], fov: 60 };

// Views for the tours of Middos and Yechezkel. Each is clear in WalkGround, in both amah standards.

/** The Azarah of Bayis Sheni from the south-east: the altar, and the gates of the northern wall. */
const AZARAH_NORTH_GATES: EraCamera = { pos: [20, 60, 30], target: [-35, 26, -51], fov: 58 };

/** Over Ezras Nashim: the fifteen steps, the gate of Nikanor, and the Azarah above them. */
const NIKANOR_LEVELS: EraCamera = { pos: [96, 40, 40], target: [31, 18, 6], fov: 50 };

/** North of the altar of Bayis Sheni: the rings, the short pillars and the marble tables. */
const SHENI_RINGS: EraCamera = { pos: [6, 35, -18], target: [-13, 17, -29], fov: 61 };

/** Between the altar and the Ulam of Bayis Sheni: the Kiyor and the ramp. */
const SHENI_RAMP: EraCamera = { pos: [-42, 35, 46], target: [-13, 20.5, 29], fov: 58 };

/** The whole Azarah of Bayis Sheni from above Nikanor, with the chambers on both sides. */
const SHENI_AZARAH_ABOVE: EraCamera = { pos: [60, 150, 0], target: [-60, 20, 0], fov: 60 };

/** The chambers of the eastern Azarah of Bayis Sheni. The order of their names follows the Shittah panel. */
const SHENI_NORTH_CHAMBERS: EraCamera = { pos: [0, 48, -22], target: [3, 26, -53], fov: 62 };
const SHENI_SOUTH_CHAMBERS: EraCamera = { pos: [0, 48, 22], target: [3, 26, 53], fov: 62 };

/** The stream of Yechezkel: across the outer court, out below the eastern gate, and down into the valley. */
const SPRING_IN_THE_COURT: EraCamera = { pos: [60, 40, 50], target: [170, 2, 0], fov: 58 };
const SPRING_AT_THE_GATE: EraCamera = { pos: [330, 40, 60], target: [248, 4, 0], fov: 50 };
const SPRING_IN_THE_VALLEY: EraCamera = { pos: [225, 45, 40], target: [420, -20, 0], fov: 55 };

const SHENI = { era: 'bayis_sheni', lighting: 'midday' } as const;
const SHLISHI = { era: 'bayis_shlishi', lighting: 'midday' } as const;

// ---------------------------------------------------------------------------
// 1. First visit
// ---------------------------------------------------------------------------

const FIRST_VISIT: GuidedTour<GuidedTourId> = {
  id: 'first_visit',
  title: { en: 'First Visit: Har HaBayis to the Devir', he: 'ביקור ראשון: מהר הבית אל הדביר' },
  subtitle: {
    en: 'Walk in from the southern gates of Bayis Sheni to the Kodesh HaKodashim.',
    he: 'מסלול בבית שני, מן השערים הדרומיים ועד קודש הקדשים.',
  },
  stops: [
    {
      ...SHENI,
      id: 'visit_overview',
      title: { en: 'Har HaBayis', he: 'הר הבית' },
      full: {
        en: 'Welcome to Har HaBayis, the Temple Mount in Yerushalayim. This is the Second Beis HaMikdash after Herod rebuilt it, the House that Mishnah Middos describes amah by amah. In this model an amah is about forty-eight centimetres. The sacred Mount is a square, five hundred amos on each side. Most of its open space lies in the south. The next largest part is in the east, then the north, and the smallest is in the west. Look how the holiness rises step by step. First comes the Mount itself, and then the Chel. After it come the women’s court, the court of Yisrael and the court of the Kohanim. Last come the Heichal and the Kodesh HaKodashim. We will follow that same road, from the southern gates to the innermost room. The tall white building is the House. It is wide in front and narrow behind, and the Mishnah compares it to a lion.',
        he: 'ברוכים הבאים אל הר הבית בירושלים. לפנינו בית המקדש השני אחרי שבנאו הורדוס מחדש, הבית שמסכת מידות מתארת אמה אחר אמה. בדגם הזה האמה היא כארבעים ושמונה סנטימטרים. הר הבית המקודש הוא ריבוע של חמש מאות אמה על חמש מאות אמה. רוב השטח הפתוח נמצא בדרום. אחריו בגודלו המזרח, אחר כך הצפון, והקטן מכולם הוא המערב. שימו לב כיצד הקדושה עולה ממדרגה למדרגה. תחילה הר הבית עצמו, ואחריו החיל. אחר כך עזרת נשים, עזרת ישראל ועזרת כהנים. ולבסוף ההיכל וקודש הקדשים. בדרך הזאת נלך גם אנחנו, מן השערים שבדרום ועד החדר הפנימי ביותר. הבניין הלבן הגבוה הוא הבית. הוא רחב מלפניו וצר מאחוריו, והמשנה מדמה אותו לארי.',
      },
      simple: {
        en: 'Welcome! This is Har HaBayis, the mountain where the Beis HaMikdash stood. The tall white building is Hashem’s House. It is wide in front and narrow in back, like a lion. We will start at the gates and go all the way to the holiest room. Are you ready?',
        he: 'ברוכים הבאים! זה הר הבית, ההר שעליו עמד בית המקדש. הבניין הלבן והגבוה הוא ביתו של ה׳. הוא רחב מלפנים וצר מאחור, כמו אריה. נתחיל בשערים ונגיע עד החדר הקדוש ביותר. מוכנים?',
      },
      citation: {
        en: 'Mishnah Middos 2:1, 4:7 · Mishnah Keilim 1:8–9 · Beis HaBechirah 5:1',
        he: 'משנה מידות ב׳, א׳; ד׳, ז׳ · משנה כלים א׳, ח׳–ט׳ · הלכות בית הבחירה ה׳, א׳',
      },
      sourceId: 'har_habayis',
      shots: shots(TEMPLE_ERA_MAP.bayis_sheni.overviewCameraAmos, [0.72, highlight('bayis_sheni', 'sheni-lion')]),
    },
    {
      ...SHENI,
      id: 'visit_southern_gates',
      title: { en: 'The Southern Steps and the Outer Court', he: 'המעלות הדרומיות ורחבת הר הבית' },
      full: {
        en: 'Pilgrims climbed these broad southern steps to the two gates of Chuldah. Vaulted passages led them up, under the southern wall, and out onto the Mount. Before they came they put aside their staff, their shoes and their money belt, and they cleaned the dust from their feet. No one may use this mountain as a short cut. Everyone came in on the right, walked around, and went out on the left. Only a person in distress went the other way, and people would ask him why. If he said, I am a mourner, they answered: May the One who dwells in this House comfort you. Now rise with us above the wall. Around the courts runs the Soreg, a lattice fence ten handbreadths high. Inside it lies the Chel, ten amos wide. Twelve low steps, each half an amah high, lead up to the courts.',
        he: 'עולי הרגל עלו במעלות הרחבות האלה אל שני שערי חולדה. מעברים מקומרים הובילו אותם כלפי מעלה, תחת הכותל הדרומי, אל הר הבית. קודם שנכנסו הניחו את מקלם, את מנעליהם ואת חגורת כספם, וניקו את האבק שעל רגליהם. אין עושים את הר הבית קפנדריא, דרך קיצור. כל הנכנסים נכנסו דרך ימין, הקיפו ויצאו דרך שמאל. רק מי שאירע לו דבר הלך לצד השני, ושאלו אותו: מה לך מקיף לשמאל? אם אמר: שאני אבל, השיבו לו: השוכן בבית הזה ינחמך. עכשיו נתרומם מעל החומה. סביב העזרות עובר הסורג, גדר של סבכה בגובה עשרה טפחים. לפנים ממנו החיל, ורוחבו עשר אמות. שתים עשרה מעלות נמוכות, חצי אמה כל אחת, עולות אל העזרות.',
      },
      simple: {
        en: 'People came here from every part of the land. They climbed these wide steps and went in through the gates of Chuldah. They took off their shoes, because this is a holy place. Everyone walked in on the right side. If someone was sad and walked the other way, people stopped to comfort him.',
        he: 'אנשים באו לכאן מכל הארץ. הם עלו במדרגות הרחבות ונכנסו בשערי חולדה. הם חלצו את הנעליים, כי המקום הזה קדוש. כולם נכנסו מצד ימין. אם מישהו היה עצוב והלך בצד השני, עצרו וניחמו אותו.',
      },
      citation: {
        en: 'Mishnah Middos 1:3, 2:2–3 · Mishnah Berachos 9:5 · Beis HaBechirah 7:2–3',
        he: 'משנה מידות א׳, ג׳; ב׳, ב׳–ג׳ · משנה ברכות ט׳, ה׳ · הלכות בית הבחירה ז׳, ב׳–ג׳',
      },
      sourceId: 'sheni_soreg_chel',
      shots: shots(highlight('bayis_sheni', 'sheni-chuldah'), [0.62, OVER_THE_SOUTH_WALL]),
    },
    {
      ...SHENI,
      id: 'visit_ezras_nashim',
      title: { en: 'Ezras Nashim and the Steps of Nikanor', he: 'עזרת נשים ומעלות שער ניקנור' },
      full: {
        en: 'This is the Ezras Nashim, an open court of one hundred and thirty-five amos on each side. In each corner stands a chamber without a roof. One served the Nezirim, one held the wood for the altar, one served people who had been healed of tzaraas, and one stored wine and oil. A gallery was built around the court for the Simchas Beis HaShoevah on Sukkos, with the women above and the men below. Golden lamps burned here on those nights, and the Mishnah says that every courtyard in Yerushalayim was lit by them. Now look west. Fifteen curved steps, shaped like half a round threshing floor, climb to the gate of Nikanor. They match the fifteen songs of Shir HaMa’alos in Tehillim, and the Levi’im stood on them with their instruments and sang. The other gates were covered with gold. The doors of Nikanor stayed bronze, because a miracle was done with them. Some say it was because their bronze shone like gold.',
        he: 'זוהי עזרת נשים, חצר פתוחה של מאה שלושים וחמש אמה על מאה שלושים וחמש אמה. בכל פינה לשכה בלא תקרה. אחת לנזירים, אחת לעצי המערכה, אחת למצורעים שנרפאו, ואחת ליין ולשמן. גזוזטרה הקיפה את העזרה לשמחת בית השואבה בסוכות, הנשים מלמעלה והאנשים מלמטה. מנורות של זהב דלקו כאן באותם לילות, ולא הייתה חצר בירושלים שאינה מאירה מאור בית השואבה. עכשיו הביטו מערבה. חמש עשרה מעלות מעוגלות, כחצי גורן עגולה, עולות אל שער ניקנור. הן כנגד חמישה עשר שירי המעלות שבתהילים, והלויים עמדו עליהן בכלי שיר ואמרו שירה. שאר השערים צופו זהב. דלתות ניקנור נשארו של נחושת, מפני שנעשה בהן נס. ויש אומרים, מפני שנחושתן הבהיקה כזהב.',
      },
      simple: {
        en: 'This big open court is the Ezras Nashim. On Sukkos there was a great celebration here at night, with music, dancing and giant golden lamps. Their light shone over all of Yerushalayim. Can you count the steps? There are fifteen, and the Levi’im stood on them and sang to Hashem.',
        he: 'החצר הגדולה הזאת היא עזרת נשים. בסוכות הייתה כאן שמחה גדולה בלילות, עם נגינה, ריקודים ומנורות זהב ענקיות. האור שלהן האיר את כל ירושלים. אפשר לספור את המדרגות? יש חמש עשרה, והלויים עמדו עליהן ושרו לה׳.',
      },
      citation: {
        en: 'Mishnah Middos 2:3, 2:5–6 · Mishnah Sukkah 5:2–4 · Yoma 38a',
        he: 'משנה מידות ב׳, ג׳; ב׳, ה׳–ו׳ · משנה סוכה ה׳, ב׳–ד׳ · יומא ל״ח ע״א',
      },
      sourceId: 'sheni_nikanor_fifteen_steps',
      shots: shots(highlight('bayis_sheni', 'sheni-nashim'), [0.5, highlight('bayis_sheni', 'sheni-nikanor')]),
    },
    {
      ...SHENI,
      id: 'visit_mizbeach',
      title: { en: 'Mizbeach HaOlah', he: 'מזבח העולה' },
      full: {
        en: 'Through the gate we reach the Azarah and the great outer altar, the Mizbeach HaOlah. Its base is thirty-two amos on each side, more than fifteen metres. A ramp rises to it from the south, because the Torah forbids going up by steps. The stones were dug whole from untouched ground, and no iron was raised over them. The Mishnah explains why. Iron was made to shorten a person’s life, and the altar was made to lengthen it. It is not right to lift the one that shortens over the one that lengthens. The altar was whitened twice a year, once for Pesach and once for Sukkos. A red line runs around its middle, to separate the place of the upper blood from the place of the lower blood. The fire on top must never go out. Between the altar and the House stands the Kiyor, where the Kohanim wash their hands and feet before they serve. From there, twelve steps lead up to the Ulam.',
        he: 'מן השער אנו נכנסים אל העזרה, אל המזבח החיצון הגדול, מזבח העולה. יסודו שלושים ושתיים אמה על שלושים ושתיים אמה, יותר מחמישה עשר מטרים לכל צד. כבש עולה אליו מן הדרום, כי התורה אסרה לעלות אליו במעלות. אבניו נחפרו שלמות מקרקע בתולה, ולא הונף עליהן ברזל. המשנה מבארת את הטעם. הברזל נברא לקצר ימיו של אדם, והמזבח נברא להאריך ימיו של אדם. אינו בדין שיונף המקצר על המאריך. פעמיים בשנה סיידו את המזבח, אחת בפסח ואחת בחג. חוט של סיקרא חוגרו באמצע, להבדיל בין הדמים העליונים לדמים התחתונים. האש שעליו לא תכבה לעולם. בין המזבח לבית עומד הכיור, ובו הכהנים מקדשים ידיהם ורגליהם לפני העבודה. משם עולות שתים עשרה מעלות אל האולם.',
      },
      simple: {
        en: 'This is the great Mizbeach, the altar. It is as wide as a big house. The Kohanim walk up a ramp and not up steps. A fire burns on top all day and all night. No iron tool ever touched these stones, because iron is used to hurt, and the Mizbeach brings peace and life.',
        he: 'זה המזבח הגדול. הוא רחב כמו בית גדול. הכהנים עולים אליו בכבש ולא במדרגות. אש בוערת עליו כל היום וכל הלילה. שום כלי ברזל לא נגע באבנים האלה, כי הברזל פוגע, והמזבח מביא שלום וחיים.',
      },
      citation: {
        en: 'Shemos 20:22–23 · Vayikra 6:6 · Mishnah Middos 3:1–6',
        he: 'שמות כ׳, כ״ב–כ״ג · ויקרא ו׳, ו׳ · משנה מידות ג׳, א׳–ו׳',
      },
      sourceId: 'mizbeach_haolah',
      shots: shots(highlight('bayis_sheni', 'sheni-azarah'), [0.8, highlight('bayis_sheni', 'sheni-kiyor')]),
      vesselId: 'mizbeach_haolah',
    },
    {
      ...SHENI,
      id: 'visit_ulam_heichal',
      title: { en: 'The Ulam and the Heichal', he: 'האולם וההיכל' },
      full: {
        en: 'The front of the House rises one hundred amos. The doorway of the Ulam, the entrance hall, is forty amos high and twenty wide. Five great beams span the top, each one longer than the beam below it. A golden vine stood at the door of the Heichal. Whoever gave a leaf, a grape or a cluster of gold brought it, and it was hung there. Each morning the great gate was opened, and the Mishnah says that its sound was heard as far as Yericho. Now we look into the Heichal. It is forty amos long, twenty wide and forty high. On the left, in the south, stands the golden Menorah. On the right, in the north, stands the Shulchan with the Lechem HaPanim. Between them, a little closer to the door, is the golden altar for the Ketores. Only Kohanim come in here, and only to serve. At the far end hang the curtains, and behind them is the Kodesh HaKodashim.',
        he: 'חזית הבית מתנשאת למאה אמה. פתח האולם, מבוא הבית, גבוה ארבעים אמה ורחב עשרים. חמש מלתראות מעליו, וכל אחת ארוכה מזו שתחתיה. גפן של זהב עמדה על פתח ההיכל. כל מי שהתנדב עלה, גרגיר או אשכול של זהב, הביא ותלו בה. בכל בוקר פתחו את השער הגדול, והמשנה אומרת שקולו נשמע עד יריחו. עכשיו אנו מביטים אל תוך ההיכל. אורכו ארבעים אמה, רוחבו עשרים וגובהו ארבעים. משמאל, בדרום, עומדת מנורת הזהב. מימין, בצפון, עומד השולחן ועליו לחם הפנים. ביניהם, קרוב יותר אל הפתח, מזבח הזהב לקטורת. רק כהנים נכנסים לכאן, ורק לעבודה. בקצה תלויות הפרוכות, ומאחוריהן קודש הקדשים.',
      },
      simple: {
        en: 'Look how tall the doorway is! Inside is the Heichal, a room shining with gold. On the left is the Menorah. On the right is the Shulchan with its special bread. In the middle is the small golden altar for sweet-smelling Ketores. Only Kohanim may go in, to serve Hashem.',
        he: 'ראו כמה הפתח גבוה! בפנים נמצא ההיכל, חדר מבריק מזהב. משמאל המנורה. מימין השולחן עם הלחם המיוחד. באמצע מזבח הזהב הקטן לקטורת הריחנית. רק הכהנים נכנסים לשם, לעבוד את ה׳.',
      },
      citation: {
        en: 'Mishnah Middos 3:7–8, 4:1, 4:6–7 · Mishnah Tamid 3:8 · Yoma 33b',
        he: 'משנה מידות ג׳, ז׳–ח׳; ד׳, א׳; ד׳, ו׳–ז׳ · משנה תמיד ג׳, ח׳ · יומא ל״ג ע״ב',
      },
      sourceId: 'sheni_lion_sanctuary',
      shots: shots(ULAM_FACADE_WIDE, [0.38, highlight('bayis_sheni', 'sheni-heichal')]),
    },
    {
      ...SHENI,
      id: 'visit_kodesh_hakodashim',
      title: { en: 'Kodesh HaKodashim', he: 'קודש הקדשים' },
      full: {
        en: 'This is a place that one person entered, on one day of the year. In the Second Beis HaMikdash two curtains hung here, one amah apart. The outer curtain was folded open at the south, and the inner one at the north. On Yom Kippur the Kohen Gadol walked between them with the Ketores and came into the Kodesh HaKodashim. The room is twenty amos long and twenty amos wide. There was no Aron in this House. Our sages teach that King Yoshiyahu had hidden it away. What remained was the Even HaShtiyah, the Foundation Stone, three fingerbreadths above the floor. The Kohen Gadol set the pan of coals on the stone and put the Ketores on it, and the whole room filled with smoke. Then he went out and said a prayer. He kept it short, so that the people waiting for him would not be afraid. Here our walk ends, in silence. May we see the House rebuilt, speedily in our days, with the Aron back in its place.',
        he: 'זהו מקום שרק אדם אחד נכנס אליו, ביום אחד בשנה. בבית שני היו תלויות כאן שתי פרוכות, ואמה אחת ביניהן. החיצונה הייתה פרופה מן הדרום, והפנימית מן הצפון. ביום הכיפורים הלך הכהן הגדול ביניהן עם הקטורת ונכנס אל קודש הקדשים. אורך החדר עשרים אמה ורוחבו עשרים אמה. ארון לא היה בבית הזה. חכמינו מלמדים שיאשיהו המלך גנז אותו. מה שנשאר היה אבן השתייה, גבוהה מן הארץ שלוש אצבעות. הכהן הגדול הניח את המחתה עם הגחלים על האבן, נתן עליה את הקטורת, וכל הבית כולו התמלא עשן. אחר כך יצא והתפלל תפילה קצרה. הוא לא האריך בה, שלא להבעית את ישראל. כאן מסתיים מסלולנו, בשתיקה. יהי רצון שנראה את הבית בבניינו במהרה בימינו, והארון שב אל מקומו.',
      },
      simple: {
        en: 'This is the holiest place in the whole world. Only the Kohen Gadol went in, and only on Yom Kippur. Long ago the Aron stood on this stone. In the Second Beis HaMikdash it was hidden away, and only the stone was left. We pray that Hashem will build the Beis HaMikdash again very soon. Thank you for walking with us!',
        he: 'זה המקום הקדוש ביותר בכל העולם. רק הכהן הגדול נכנס לכאן, ורק ביום הכיפורים. לפני שנים רבות עמד הארון על האבן הזאת. בבית שני הארון היה גנוז, ורק האבן נשארה. אנחנו מתפללים שה׳ יבנה שוב את בית המקדש בקרוב ממש. תודה שהלכתם איתנו!',
      },
      citation: {
        en: 'Vayikra 16:12–13 · Mishnah Yoma 5:1–2 · Yoma 52b · Beis HaBechirah 4:1–2',
        he: 'ויקרא ט״ז, י״ב–י״ג · משנה יומא ה׳, א׳–ב׳ · יומא נ״ב ע״ב · הלכות בית הבחירה ד׳, א׳–ב׳',
      },
      sourceId: 'sheni_empty_devir',
      shots: shots(
        highlight('bayis_sheni', 'sheni-amah-traksin'),
        [0.32, highlight('bayis_sheni', 'sheni-kodesh-hakodashim')],
      ),
    },
  ],
};

// ---------------------------------------------------------------------------
// 2. The sacred vessels
// ---------------------------------------------------------------------------

const SACRED_VESSELS: GuidedTour<GuidedTourId> = {
  id: 'sacred_vessels',
  title: { en: 'Meet the Sacred Vessels', he: 'הכירו את כלי המקדש' },
  subtitle: {
    en: 'Six vessels, from the Aron HaBris out to the great altar.',
    he: 'שישה כלים, מארון הברית ועד המזבח הגדול.',
  },
  stops: [
    {
      ...SHLISHI,
      id: 'vessel_aron',
      title: { en: 'Aron HaBris', he: 'ארון הברית' },
      full: {
        en: 'We begin in the innermost room, with the Aron HaBris. In this model it rests on the Even HaShtiyah, in its place in the Kodesh HaKodashim. The Torah gives its size: two and a half amos long, one and a half wide and one and a half high. Betzalel made three boxes, one inside the other. The middle box is acacia wood, and the outer and inner boxes are pure gold. Inside lie the Luchos, the whole ones together with the broken ones. On top is the Kapores, a cover of pure gold. From its two ends rise the Cheruvim, with their wings spread above it and their faces turned to one another. From between them Hashem spoke with Moshe. The poles stay in their rings and are never taken out. Our sages handed down a wonder about this place. The room is twenty amos wide, and from each side of the Aron to the wall they measured ten full amos. The Aron took up no space at all.',
        he: 'אנו מתחילים בחדר הפנימי ביותר, בארון הברית. בדגם הזה הוא מונח על אבן השתייה, במקומו שבקודש הקדשים. התורה מפרשת את מידותיו: אמתיים וחצי אורכו, אמה וחצי רוחבו ואמה וחצי קומתו. שלושה ארונות עשה בצלאל, זה בתוך זה. האמצעי של עצי שיטים, והחיצון והפנימי של זהב טהור. בתוכו מונחים הלוחות, השלמים יחד עם שברי הראשונים. עליו הכפורת, מכסה של זהב טהור. משני קצותיה עולים הכרובים, כנפיהם פרושות למעלה ופניהם איש אל אחיו. מביניהם דיבר ה׳ עם משה. הבדים נשארים בטבעות, ואין מסירים אותם לעולם. פלא אחד מסרו לנו חכמים על המקום הזה. רוחב החדר עשרים אמה, ומכל צד של הארון עד הכותל מדדו עשר אמות שלמות. מקום הארון אינו מן המידה.',
      },
      simple: {
        en: 'This is the Aron, the holiest vessel of all. It is a wooden box covered with gold inside and out. The Luchos that Hashem gave to Moshe are kept inside. On top are two golden Cheruvim with their wings spread wide. And here is a wonder: the Aron stood in the room, but it took up no space!',
        he: 'זה הארון, הכלי הקדוש ביותר. הוא תיבה של עץ, מצופה זהב מבפנים ומבחוץ. בתוכו שמורים הלוחות שנתן ה׳ למשה. למעלה שני כרובים מזהב, וכנפיהם פרושות. ויש כאן פלא: הארון עמד בחדר, אבל לא תפס שום מקום!',
      },
      citation: {
        en: 'Shemos 25:10–22 · Yoma 21a, 72b · Bava Basra 14a–b',
        he: 'שמות כ״ה, י׳–כ״ב · יומא כ״א ע״א, ע״ב ע״ב · בבא בתרא י״ד ע״א–ע״ב',
      },
      sourceId: 'aron_habris',
      shots: shots(ARON_IN_DEVIR, [0.62, highlight('bayis_shlishi', 'shlishi-aron')]),
      vesselId: 'aron_habris',
    },
    {
      ...SHLISHI,
      id: 'vessel_menorah',
      title: { en: 'The Menorah', he: 'המנורה' },
      full: {
        en: 'On the south side of the Heichal stands the Menorah. It is eighteen handbreadths high, which is three amos, and the whole of it was beaten from one solid piece of pure gold. Nothing was joined on. Six branches rise from the centre stem, three on each side. The model shows them straight and slanting, as in the drawing of the Rambam. If you count the decorations you will find twenty-two goblets, eleven knobs and nine flowers. Our sages say that Moshe found the Menorah hard to picture, until Hashem showed him a Menorah of fire. The seven lamps burn pure olive oil. Each lamp receives half a log, enough to last through the longest night of winter. The flames on both sides turn toward the lamp in the middle. In front of the Menorah lies a stone with three steps. The Kohen stands on it to reach the lamps, and he rests the oil and the tools on it while he works.',
        he: 'בצד דרום של ההיכל עומדת המנורה. גובהה שמונה עשר טפחים, שהם שלוש אמות, וכולה מקשה אחת של זהב טהור. שום חלק לא חובר אליה מבחוץ. שישה קנים יוצאים מן הקנה האמצעי, שלושה מכל צד. בדגם הם ישרים ואלכסוניים, כמו בציור של הרמב״ם. אם תמנו את העיטורים תמצאו עשרים ושניים גביעים, אחד עשר כפתורים ותשעה פרחים. חכמינו אומרים שהתקשה משה במעשה המנורה, עד שהראה לו הקדוש ברוך הוא מנורה של אש. שבעת הנרות דולקים בשמן זית זך. בכל נר נותנים חצי לוג, שיעור המספיק גם ללילה הארוך ביותר בחורף. הלהבות שבצדדים פונות אל הנר האמצעי. לפני המנורה אבן ובה שלוש מעלות. הכהן עומד עליה כדי להגיע אל הנרות, ומניח עליה את השמן ואת הכלים בזמן עבודתו.',
      },
      simple: {
        en: 'Here is the golden Menorah. It was made from one big piece of gold, and nothing was glued on. Count the lamps: one, two, three, four, five, six, seven! The Kohen climbs three little steps to reach them. He fills them with pure olive oil, and they shine all through the night.',
        he: 'הנה מנורת הזהב. היא נעשתה מגוש זהב אחד גדול, ושום חלק לא הודבק. נספור את הנרות: אחד, שניים, שלושה, ארבעה, חמישה, שישה, שבעה! הכהן עולה שלוש מדרגות קטנות כדי להגיע אליהם. הוא ממלא אותם בשמן זית זך, והם מאירים כל הלילה.',
      },
      citation: {
        en: 'Shemos 25:31–40 · Menachos 28b–29a, 89a · Beis HaBechirah 3:1–11',
        he: 'שמות כ״ה, ל״א–מ׳ · מנחות כ״ח ע״ב–כ״ט ע״א, פ״ט ע״א · הלכות בית הבחירה ג׳, א׳–י״א',
      },
      sourceId: 'menorah',
      shots: shots(MENORAH_FROM_THE_WEST, [0.6, highlight('bayis_shlishi', 'shlishi-heichal')]),
      vesselId: 'menorah',
    },
    {
      ...SHLISHI,
      id: 'vessel_shulchan',
      title: { en: 'The Shulchan and the Lechem HaPanim', he: 'השולחן ולחם הפנים' },
      full: {
        en: 'Across from the Menorah, on the north side, stands the Shulchan. It is a table of acacia wood covered with pure gold, two amos long, one amah wide and one and a half high, with a golden rim around it. On it lie the twelve loaves of the Lechem HaPanim, in two stacks of six. Golden supports hold the stacks, and half-pipes of gold lie between the loaves so that air can pass through. With the bread are two bowls of pure frankincense. Every Shabbos new loaves take the place of the old. One group of Kohanim draws the old bread away while another slides the new bread in, so that the table is never empty before Hashem. When the pilgrims came for Yom Tov, the Kohanim lifted the table and showed them the bread. See how dear you are to Hashem, they said. After a whole week, the loaves were as fresh as on the day they were set down.',
        he: 'מול המנורה, בצד צפון, עומד השולחן. הוא עשוי עצי שיטים מצופים זהב טהור, אורכו אמתיים, רוחבו אמה וקומתו אמה וחצי, וזר זהב לו סביב. עליו שתים עשרה חלות של לחם הפנים, בשתי מערכות של שש. סניפים של זהב תומכים במערכות, וחצאי קנים של זהב מונחים בין החלות כדי שתעבור ביניהן הרוח. עם הלחם שני בזיכים של לבונה זכה. בכל שבת באות חלות חדשות במקום הישנות. כהנים אלה מושכים את הלחם הישן ואלה מניחים את החדש, כדי שיהיה לחם לפני ה׳ תמיד. כשעלו ישראל לרגל הגביהו הכהנים את השולחן והראו להם את הלחם. ראו חיבתכם לפני המקום, אמרו להם. אחרי שבוע שלם היה הלחם טרי כביום שהונח.',
      },
      simple: {
        en: 'This golden table is the Shulchan. Twelve special loaves of bread lie on it, the same number as the tribes of Yisrael. The Kohanim bring new loaves every Shabbos. Hashem made a miracle here. After a whole week, the old bread was still fresh, as if it had just been baked!',
        he: 'השולחן הזה עשוי עץ ומצופה זהב. עליו שתים עשרה חלות מיוחדות, כמספר שבטי ישראל. בכל שבת הכהנים מביאים חלות חדשות. ה׳ עשה כאן נס. אחרי שבוע שלם הלחם הישן עוד היה טרי, כאילו עכשיו נאפה!',
      },
      citation: {
        en: 'Shemos 25:23–30 · Vayikra 24:5–9 · Mishnah Menachos 11:5–7 · Chagigah 26b',
        he: 'שמות כ״ה, כ״ג–ל׳ · ויקרא כ״ד, ה׳–ט׳ · משנה מנחות י״א, ה׳–ז׳ · חגיגה כ״ו ע״ב',
      },
      sourceId: 'shulchan',
      shots: shots(card('shulchan')),
      vesselId: 'shulchan',
    },
    {
      ...SHLISHI,
      id: 'vessel_mizbeach_hazahav',
      title: { en: 'Mizbeach HaZahav', he: 'מזבח הזהב' },
      full: {
        en: 'Between the Menorah and the Shulchan, a little toward the door, stands the Mizbeach HaZahav, the golden altar. It is one amah long, one amah wide and two amos high. It is made of acacia wood and covered with pure gold on its top, its sides and its four horns, with a golden rim around it. No animal is offered here. This altar is for the Ketores, a blend of eleven spices. It is offered twice each day, in the morning when the lamps are cleaned, and in the afternoon when they are lit. One Kohen spreads glowing coals over the top. Another pours the Ketores on them, and a straight column of fragrant smoke goes up. This service was so precious that they held a lottery for it among Kohanim who had never done it before. Once a year, on Yom Kippur, the Kohen Gadol places blood on the four horns to atone for Yisrael. The Torah calls this altar holy of holies to Hashem.',
        he: 'בין המנורה לשולחן, משוך מעט כלפי הפתח, עומד מזבח הזהב. אורכו אמה, רוחבו אמה וקומתו אמתיים. הוא עשוי עצי שיטים ומצופה זהב טהור, גגו וקירותיו וארבע קרנותיו, וזר זהב לו סביב. אין מקריבים עליו בעלי חיים. המזבח הזה הוא לקטורת, תערובת של אחד עשר סממנים. מקטירים אותה פעמיים ביום, בבוקר כשמיטיבים את הנרות, ובין הערביים כשמדליקים אותם. כהן אחד מרדד גחלים לוחשות על גג המזבח. חברו נותן עליהן את הקטורת, ועמוד של עשן ריחני עולה ישר. כל כך חביבה העבודה הזאת, שהטילו עליה פיס בין הכהנים שלא זכו בה מימיהם. פעם אחת בשנה, ביום הכיפורים, נותן הכהן הגדול מן הדם על ארבע הקרנות לכפר על ישראל. התורה קוראת למזבח הזה קודש קדשים לה׳.',
      },
      simple: {
        en: 'This small golden altar is only for Ketores. Ketores is a mix of eleven spices that smells wonderful. A Kohen puts it on hot coals, and sweet smoke goes straight up. He does this every morning and every afternoon. Every Kohen hoped that his turn would come!',
        he: 'המזבח הקטן הזה מצופה זהב, והוא רק לקטורת. הקטורת היא תערובת של אחד עשר בשמים, וריחה נפלא. הכהן שם אותה על גחלים חמות, ועשן ריחני עולה ישר למעלה. כך עושים בכל בוקר ובכל אחר הצהריים. כל כהן קיווה שיגיע תורו!',
      },
      citation: {
        en: 'Shemos 30:1–10 · Kerisos 6a · Yoma 26a, 33b · Mishnah Tamid 5:2, 6:2–3',
        he: 'שמות ל׳, א׳–י׳ · כריתות ו׳ ע״א · יומא כ״ו ע״א, ל״ג ע״ב · משנה תמיד ה׳, ב׳; ו׳, ב׳–ג׳',
      },
      sourceId: 'mizbeach_hazahav',
      shots: shots(card('mizbeach_hazahav'), [0.5, card('avodah_ketores')]),
      vesselId: 'mizbeach_hazahav',
    },
    {
      ...SHLISHI,
      id: 'vessel_kiyor',
      title: { en: 'The Kiyor', he: 'הכיור' },
      full: {
        en: 'We come out into the court. Between the Ulam and the altar, set a little to the south, stands the Kiyor. It is a copper basin on a copper base. Before every service the Kohanim wash their hands and their feet here. The right hand rests on the right foot and the left hand on the left foot, and they wash them together. The Torah warns that a Kohen who serves without washing puts his life in danger. The first Kiyor was made from the mirrors of the women of Yisrael. Rashi tells us that Moshe did not want to use them. Hashem said to him: Accept them, for these are dearer to Me than all the rest. With those mirrors the women had given their husbands hope in Mitzrayim. Later, Ben Katin made twelve spouts, so that twelve Kohanim could wash at once. He also made a wheel that lowered the basin into a well each night, to keep its water fit for the morning.',
        he: 'אנו יוצאים אל העזרה. בין האולם למזבח, משוך מעט כלפי הדרום, עומד הכיור. הוא אגן של נחושת על כן של נחושת. לפני כל עבודה מקדשים כאן הכהנים את ידיהם ואת רגליהם. יד ימין מונחת על רגל ימין ויד שמאל על רגל שמאל, ורוחצים אותן יחד. התורה מזהירה שכהן העובד בלא רחיצה מתחייב בנפשו. הכיור הראשון נעשה ממראות הצובאות, מראותיהן של בנות ישראל. רש״י מספר שמשה לא רצה לקבלן. אמר לו הקדוש ברוך הוא: קבל, כי אלו חביבין עלי מן הכל. במראות האלה נתנו הנשים תקווה לבעליהן במצרים. ברבות הימים עשה בן קטין שנים עשר דדים, כדי ששנים עשר כהנים יקדשו כאחד. הוא עשה גם מוכני, גלגל ששיקע את הכיור בבור בכל לילה, כדי שלא ייפסלו מימיו.',
      },
      simple: {
        en: 'This is the Kiyor, a big copper basin. The Kohanim wash their hands and feet here before they serve Hashem. It has twelve spouts, so twelve Kohanim can wash together. The very first Kiyor was made from the mirrors of the Jewish women in the desert, and Hashem loved their gift.',
        he: 'זה הכיור, אגן גדול מנחושת. הכהנים רוחצים בו ידיים ורגליים לפני שהם עובדים את ה׳. יש לו שנים עשר ברזים, ולכן שנים עשר כהנים יכולים לרחוץ יחד. הכיור הראשון נעשה מן המראות של נשות ישראל במדבר, וה׳ אהב את המתנה שלהן.',
      },
      citation: {
        en: 'Shemos 30:17–21 · Shemos 38:8 with Rashi · Mishnah Yoma 3:10 · Zevachim 19b',
        he: 'שמות ל׳, י״ז–כ״א · שמות ל״ח, ח׳ וברש״י · משנה יומא ג׳, י׳ · זבחים י״ט ע״ב',
      },
      sourceId: 'kiyor',
      shots: shots(card('kiyor'), [0.22, card('avodah_kiyor')], [0.78, card('kiyor')]),
      vesselId: 'kiyor',
    },
    {
      ...SHLISHI,
      id: 'vessel_mizbeach_haolah',
      title: { en: 'Mizbeach HaOlah', he: 'מזבח העולה' },
      full: {
        en: 'The last vessel on our tour is also the largest. The Mizbeach HaOlah stands under the open sky in the middle of the Azarah. Its base is thirty-two amos on each side, and with its four horns it rises fifty-eight handbreadths. It is built in tiers. At the bottom is the Yesod, the foundation. Above it runs the Sovev, the ledge on which the Kohanim walk. The great ramp, the Kevesh, comes up from the south. Two narrow ramps branch off it, one to the foundation and one to the ledge. Three fires are arranged on top. One is the great fire for the offerings, one gives coals for the Ketores, and one makes sure that the flame never dies. The Rambam writes that the place of this altar is exact and may never be moved. Here Avraham bound Yitzchak. Here Noach built his altar when he came out of the ark, and here Adam brought his offering. When the altar is built again, it will stand on this very spot.',
        he: 'הכלי האחרון במסלול הוא גם הגדול מכולם. מזבח העולה עומד תחת כיפת השמיים באמצע העזרה. יסודו שלושים ושתיים אמה לכל צד, ועם ארבע קרנותיו הוא מתנשא לגובה חמישים ושמונה טפחים. הוא בנוי מדרגות מדרגות. למטה היסוד. מעליו הסובב, שעליו הכהנים מהלכים. הכבש הגדול עולה מן הדרום. שני כבשים קטנים יוצאים ממנו, אחד אל היסוד ואחד אל הסובב. שלוש מערכות של אש ערוכות בראשו. אחת היא המערכה הגדולה לקרבנות, מן השנייה נוטלים גחלים לקטורת, והשלישית לקיום האש. הרמב״ם כותב שהמזבח מקומו מכוון ביותר, ואין משנים אותו ממקומו לעולם. כאן עקד אברהם את יצחק. כאן בנה נח מזבח כשיצא מן התיבה, וכאן הקריב אדם הראשון. כשייבנה המזבח שוב, הוא יעמוד במקום הזה ממש.',
      },
      simple: {
        en: 'This is the biggest vessel of all, the great Mizbeach. It stands outside, under the sky. The Kohanim walk up the long ramp to reach the fire. This spot is very special. Avraham and Yitzchak stood right here long ago. One day soon, the Mizbeach will be built again in the very same place!',
        he: 'זה הכלי הגדול מכולם, המזבח הגדול. הוא עומד בחוץ, תחת השמיים. הכהנים עולים בכבש הארוך כדי להגיע אל האש. המקום הזה מיוחד מאוד. אברהם ויצחק עמדו בדיוק כאן לפני שנים רבות. בקרוב ייבנה המזבח שוב, באותו המקום ממש!',
      },
      citation: {
        en: 'Yechezkel 43:13–17 · Mishnah Middos 3:1–3 · Beis HaBechirah 2:1–14 · Temidin UMusafin 2:4',
        he: 'יחזקאל מ״ג, י״ג–י״ז · משנה מידות ג׳, א׳–ג׳ · הלכות בית הבחירה ב׳, א׳–י״ד · הלכות תמידין ומוספין ב׳, ד׳',
      },
      sourceId: 'mizbeach_haolah',
      shots: shots(card('mizbeach_haolah'), [0.34, card('kevesh')], [0.72, highlight('bayis_shlishi', 'shlishi-azarah')]),
      vesselId: 'mizbeach_haolah',
    },
  ],
};

// ---------------------------------------------------------------------------
// 3. A day in the Beis HaMikdash
// ---------------------------------------------------------------------------

const DAY_IN_MIKDASH: GuidedTour<GuidedTourId> = {
  id: 'day_in_mikdash',
  title: { en: 'A Day in the Beis HaMikdash', he: 'יום אחד בבית המקדש' },
  subtitle: {
    en: 'Follow the service from before dawn until the night watch.',
    he: 'סדר העבודה מלפני עלות השחר ועד שמירת הלילה.',
  },
  stops: [
    {
      ...service('tamid', 'daily_terumas_hadeshen'),
      shots: shots(TERUMAS_HADESHEN_VIEW),
      id: 'day_terumas_hadeshen',
      title: { en: 'Before Dawn: Terumas HaDeshen', he: 'לפני עלות השחר: תרומת הדשן' },
      full: {
        en: 'It is still dark, and the day of the Mikdash has already begun. The Kohanim who wish to clear the ashes rise early and immerse before the officer comes. Once they used to race each other up the ramp for this honour. After one Kohen was pushed and broke his leg, the court set up a lottery instead. The one who is chosen washes at the Kiyor and goes up alone. He carries no lamp. He walks by the light of the altar fire. With a silver pan he takes burnt coals from the inner part of the fire, comes down the ramp, and sets them on the floor at its east side. This is Terumas HaDeshen, the first service of the day. Then his brothers run to wash and to lay fresh wood. The day begins with ashes, and every Kohen longs for the honour.',
        he: 'עדיין חושך, ויומו של המקדש כבר התחיל. הכהנים הרוצים לתרום את הדשן משכימים וטובלים עד שלא יבוא הממונה. בתחילה היו רצים זה מול זה בכבש כדי לזכות. פעם אחת דחף אחד את חברו ונשברה רגלו, ובית דין התקינו שיהיו מטילים פיס. מי שזכה מקדש ידיו ורגליו מן הכיור ועולה לבדו. אין בידו נר. הוא הולך לאור המערכה. במחתה של כסף הוא חותה מן הגחלים המאוכלות הפנימיות, יורד בכבש ונותן אותן על הרצפה במזרחו. זוהי תרומת הדשן, העבודה הראשונה של היום. אחר כך רצים אחיו הכהנים לקדש ולסדר עצים חדשים. היום נפתח באפר, וכל כהן משתוקק לזכות בו.',
      },
      simple: {
        en: 'Shh, it is still night! The Kohanim are already awake. They hold a lottery to see who will do the first job. The winner walks up the ramp all alone, by the light of the fire. He scoops up some ashes with a silver pan. Even cleaning up is a great honour in Hashem’s House.',
        he: 'ששש, עדיין לילה! הכהנים כבר ערים. הם עורכים הגרלה, מי יעשה את העבודה הראשונה. הזוכה עולה בכבש לבדו, לאור האש. הוא אוסף מעט אפר במחתה של כסף. גם ניקיון הוא כבוד גדול בביתו של ה׳.',
      },
      citation: {
        en: 'Vayikra 6:3 · Mishnah Yoma 2:1–2 · Mishnah Tamid 1:2–4, 2:1',
        he: 'ויקרא ו׳, ג׳ · משנה יומא ב׳, א׳–ב׳ · משנה תמיד א׳, ב׳–ד׳; ב׳, א׳',
      },
      sourceId: 'avodah_ramp',
    },
    {
      ...service('tamid', 'daily_morning_tamid_slaughter'),
      id: 'day_morning_tamid',
      title: { en: 'Sunrise: the Morning Tamid', he: 'עם אור היום: תמיד של שחר' },
      full: {
        en: 'The officer sends a Kohen to look at the sky. When the light appears he calls out: Barkai! The morning is shining. Matya ben Shmuel taught that they ask him whether the whole east is lit, as far as Chevron, and he answers yes. Now they bring the lamb of the morning Tamid. It has been checked for any blemish, and they give it water from a golden cup. The great gate of the Heichal swings open, and only at that sound is the lamb slaughtered, at the rings on the north side of the altar. A Kohen catches the blood in a holy vessel and brings it to the altar. The Torah commands two lambs each day, one in the morning and one in the afternoon. They belong to the whole of Yisrael, and the half-shekel of every Jew has a share in them. Men of Yisrael stand beside the offering, on behalf of the entire nation.',
        he: 'הממונה שולח כהן לראות את השמיים. כשהאיר היום הוא מכריז: ברקאי! מתיא בן שמואל לימד ששואלים אותו אם האיר פני כל המזרח עד שבחברון, והוא אומר הן. עכשיו מביאים את הכבש של תמיד של שחר. ביקרו אותו ממום, ומשקים אותו בכוס של זהב. השער הגדול של ההיכל נפתח, ורק כששומעים את קולו שוחטים את הכבש, בטבעות שבצפון המזבח. כהן מקבל את הדם בכלי שרת ומוליך אותו אל המזבח. התורה ציוותה על שני כבשים בכל יום, אחד בבוקר ואחד בין הערביים. הם קרבנות של כל ישראל, ולכל יהודי חלק בהם במחצית השקל שנתן. אנשי מעמד מישראל עומדים על הקרבן, בשם העם כולו.',
      },
      simple: {
        en: 'A Kohen looks at the sky and calls: Barkai! It is morning! Now the first offering of the day begins. It is a lamb, and it is called the Tamid, which means always, because it is brought every single day. It belongs to all the Jewish people together, and everyone has a share in it.',
        he: 'כהן מביט בשמיים וקורא: ברקאי! הגיע הבוקר! עכשיו מתחיל הקרבן הראשון של היום. זה כבש, והוא נקרא תמיד, כי מביאים אותו בכל יום ויום. הוא שייך לכל עם ישראל יחד, ולכל אחד יש בו חלק.',
      },
      citation: {
        en: 'Bamidbar 28:3–8 · Mishnah Tamid 3:2–7, 4:1 · Mishnah Yoma 3:1 · Mishnah Taanis 4:2',
        he: 'במדבר כ״ח, ג׳–ח׳ · משנה תמיד ג׳, ב׳–ז׳; ד׳, א׳ · משנה יומא ג׳, א׳ · משנה תענית ד׳, ב׳',
      },
      sourceId: 'beis_hamitbachayim',
    },
    {
      ...service('tamid', 'daily_menorah_dishun'),
      id: 'day_menorah',
      title: { en: 'In the Heichal: Tending the Menorah', he: 'בהיכל: הטבת הנרות' },
      full: {
        en: 'While the Tamid is being prepared, two Kohanim go into the Heichal. One of them clears the ashes of the golden altar, gathering them by hand into a golden basket called the Teni. The other goes to the Menorah with a golden jug, the Kuz. He takes out the old wicks and oil, cleans each lamp, and puts in fresh wicks and pure olive oil. He does not finish all seven at once. He tends five lamps, and the last two wait until he comes in a second time. The Torah asks for the purest oil, from olives that were crushed for the light. One lamp was a sign for the whole world. It had the same measure of oil as the others, yet from it he lit the rest, and with it he finished. Our sages call this a testimony that the Shechinah rests among Yisrael.',
        he: 'בזמן שמכינים את התמיד נכנסים שני כהנים אל ההיכל. אחד מהם מדשן את מזבח הזהב, וחופן את האפר בידיו אל הטני, סל של זהב. חברו ניגש אל המנורה ובידו הכוז, כד של זהב. הוא מוציא את הפתילות ואת השמן הישן, מנקה כל נר, ונותן פתילות חדשות ושמן זית זך. אין הוא מיטיב את כל השבעה בבת אחת. תחילה הוא מיטיב חמישה נרות, והשניים האחרונים ממתינים לכניסתו השנייה. התורה מבקשת את השמן הזך ביותר, כתית למאור. נר אחד היה אות לכל באי עולם. נתנו בו שמן כמידת חבריו, וממנו היה מדליק ובו היה מסיים. חכמינו אומרים שזו עדות שהשכינה שורה בישראל.',
      },
      simple: {
        en: 'Two Kohanim go into the golden room. One cleans the ashes from the little golden altar. The other takes care of the Menorah. He takes out the old wicks, wipes each lamp, and pours in fresh olive oil. One lamp had a miracle. It kept on burning, to show that Hashem is with us.',
        he: 'שני כהנים נכנסים אל החדר המצופה זהב. אחד מנקה את האפר ממזבח הזהב הקטן. השני מטפל במנורה. הוא מוציא את הפתילות הישנות, מנקה כל נר ויוצק שמן זית חדש. בנר אחד היה נס. הוא המשיך לדלוק, כדי להראות שה׳ איתנו.',
      },
      citation: {
        en: 'Shemos 27:20–21 · Mishnah Tamid 3:6, 3:9, 6:1 · Shabbos 22b',
        he: 'שמות כ״ז, כ׳–כ״א · משנה תמיד ג׳, ו׳; ג׳, ט׳; ו׳, א׳ · שבת כ״ב ע״ב',
      },
      sourceId: 'avodah_menorah',
    },
    {
      ...service('tamid', 'daily_morning_ketores_eivarim'),
      id: 'day_ketores',
      title: { en: 'The Ketores', he: 'הקטורת' },
      full: {
        en: 'A lottery has been held for the Ketores, and the officer called out: Let those who have never offered the Ketores come and draw lots. On the way to the Heichal a Kohen throws down the Magrefah, a great shovel, between the Ulam and the altar. The Mishnah says that it rang so loudly that people in Yerushalayim could not hear one another speak. Every Kohen who hears it knows that his brothers are going in to bow, and he runs to join them. Every Levi knows that his brothers are going in to sing, and he runs too. Inside, one Kohen spreads the coals over the golden altar, bows and leaves. The people move back from the space between the Ulam and the altar. One Kohen stays inside, alone with the cloud of Ketores, and waits for the officer’s word. Then he offers it, bows and goes out.',
        he: 'הפיס על הקטורת כבר הוטל, והממונה קרא: חדשים לקטורת, בואו והפיסו. בדרך אל ההיכל זורק כהן את המגרפה, יעה גדול, בין האולם למזבח. המשנה אומרת שאין אדם שומע קול חברו בירושלים מקול המגרפה. כל כהן השומע את קולה יודע שאחיו הכהנים נכנסים להשתחוות, והוא רץ ובא. וכל לוי יודע שאחיו הלויים נכנסים לדבר בשיר, וגם הוא רץ ובא. בפנים מרדד כהן אחד את הגחלים על מזבח הזהב, משתחווה ויוצא. העם פורשים מבין האולם ולמזבח. כהן אחד נשאר בפנים, לבדו עם ענן הקטורת, וממתין לדברו של הממונה. אז הוא מקטיר, משתחווה ויוצא.',
      },
      simple: {
        en: 'Clang! A Kohen throws down the Magrefah, a big shovel, and its ringing fills Yerushalayim. Now everyone runs to his place. One Kohen goes into the golden room all by himself. He puts the Ketores on the coals, and a sweet cloud rises up to Hashem.',
        he: 'איזה צלצול! כהן זורק את המגרפה, יעה גדול, והקול ממלא את ירושלים. עכשיו כולם רצים, כל אחד למקומו. כהן אחד נשאר לבדו בחדר המצופה זהב. הוא שם את הקטורת על הגחלים, וענן ריחני עולה אל ה׳.',
      },
      citation: {
        en: 'Shemos 30:7–8 · Mishnah Tamid 5:2, 5:6, 6:2–3',
        he: 'שמות ל׳, ז׳–ח׳ · משנה תמיד ה׳, ב׳; ה׳, ו׳; ו׳, ב׳–ג׳',
      },
      sourceId: 'avodah_ketores',
    },
    {
      ...service('tamid', 'daily_birkas_kohanim_shir', [0.25, card('leviim_choir')]),
      id: 'day_shir',
      title: { en: 'The Blessing and the Song of the Day', he: 'ברכת כהנים ושיר של יום' },
      full: {
        en: 'The Kohanim stand on the steps of the Ulam and raise their hands above their heads. They bless the people with the three verses of Birkas Kohanim, and in the Mikdash they say it as one blessing. Then comes the wine. Two Kohanim sound silver trumpets. As the wine is poured on the altar the Segan waves a cloth, Ben Arza strikes the cymbal, and the Levi’im begin to sing. At each pause in the song the trumpets sound, and all the people bow down. Each day of the week has its own psalm. On Sunday they sing: The earth and all that fills it belong to Hashem. On Shabbos they sing: A psalm, a song for the day of Shabbos. The Mishnah calls it a song for the time to come, for the day that will be entirely Shabbos. We still say these same psalms at the end of the morning prayers.',
        he: 'הכהנים עומדים על מעלות האולם ונושאים את כפיהם על גבי ראשיהם. הם מברכים את העם בשלושת הפסוקים של ברכת כהנים, ובמקדש אומרים אותה ברכה אחת. אחר כך בא ניסוך היין. שני כהנים תוקעים בחצוצרות של כסף. כשהיין נשפך על המזבח מניף הסגן בסודר, בן ארזא מקיש בצלצל, והלויים פותחים בשיר. בכל הפסקה בשיר תוקעים, וכל העם משתחווים. לכל יום בשבוע מזמור משלו. ביום ראשון הם אומרים: לה׳ הארץ ומלואה. בשבת הם אומרים: מזמור שיר ליום השבת. המשנה קוראת לו מזמור שיר לעתיד לבוא, ליום שכולו שבת. את המזמורים האלה אנו אומרים עד היום בסוף תפילת שחרית.',
      },
      simple: {
        en: 'The Kohanim lift their hands and bless all of Yisrael. Then the trumpets sound and the Levi’im sing. Every day of the week has its own song from Tehillim. When the music stops for a moment, everyone bows down to Hashem. We still say these songs in our prayers today!',
        he: 'הכהנים מרימים את ידיהם ומברכים את כל ישראל. אחר כך נשמעות החצוצרות, והלויים שרים. לכל יום בשבוע יש שיר משלו מספר תהילים. כשהנגינה נעצרת לרגע, כולם משתחווים לה׳. גם היום אנחנו אומרים את השירים האלה בתפילה!',
      },
      citation: {
        en: 'Bamidbar 6:22–27 · Mishnah Tamid 7:2–4',
        he: 'במדבר ו׳, כ״ב–כ״ז · משנה תמיד ז׳, ב׳–ד׳',
      },
      sourceId: 'leviim_choir',
    },
    {
      ...service('korbanos', 'korban_olah_semichah'),
      id: 'day_seder_hakorbanos',
      title: { en: 'Order of the Offerings (Seder HaKorbanos)', he: 'סדר הקרבנות' },
      full: {
        en: 'Between the morning and afternoon offerings, watch how an Olah is brought. The owner leans both hands on its head and confesses. The animal is slaughtered immediately afterward, north of the altar. A Kohen receives the blood in a Mizrak and carries it to the altar.',
        he: 'בין תמיד של שחר לתמיד של בין הערביים נראה כיצד מקריבים עולה. הבעלים סומך את שתי ידיו על ראש הבהמה ומתוודה. מיד לאחר הסמיכה שוחטים אותה מצפון למזבח. כהן מקבל את הדם במזרק ומוליך אותו למזבח.',
      },
      simple: {
        en: 'Look north of the altar. The man bringing an Olah leans both hands on the animal’s head. This is called Semichah. Can you see the bowl the Kohen holds? It is called a Mizrak.',
        he: 'הביטו מצפון למזבח. מי שמביא עולה סומך את שתי ידיו על ראש הבהמה. זוהי סמיכה. רואים את הכלי שבידי הכהן? שמו מזרק.',
      },
      citation: { en: 'Vayikra 1:3–5, 11 · Mishnah Zevachim 5:4', he: 'ויקרא א׳, ג׳–ה׳, י״א · משנה זבחים ה׳, ד׳' },
      sourceId: 'korbanos_seder',
    },
    {
      ...service('tamid', 'daily_afternoon_tamid_menorah'),
      id: 'day_evening_tamid',
      title: { en: 'Afternoon: the Second Tamid', he: 'בין הערביים: התמיד השני' },
      full: {
        en: 'All day long people have brought their own offerings. Now the sun is moving west, and it is time for the second lamb, the Tamid of the afternoon. On an ordinary day it is slaughtered at eight and a half hours of the day and offered at nine and a half. The order of the morning returns, with the blood, the Ketores, the wine and the song. As a rule, only the Pesach offering may follow this Tamid, so it closes the offerings of the day. Then the Kohen lights the seven lamps of the Menorah. The Torah says that they burn from evening until morning. Our prayers keep the same times. The sages set Shacharis against the Tamid of the morning and Minchah against the Tamid of the afternoon. When we stand in prayer, we stand where this service stood.',
        he: 'כל היום הביאו אנשים את קרבנותיהם. עכשיו השמש נוטה מערבה, והגיעה שעתו של הכבש השני, תמיד של בין הערביים. ביום רגיל הוא נשחט בשמונה שעות ומחצה וקרב בתשע ומחצה. סדר הבוקר חוזר, הדם והקטורת, היין והשיר. הכלל הוא שאין מקריבים אחרי התמיד הזה אלא קרבן פסח, והוא החותם את קרבנות היום. אחר כך מדליק הכהן את שבעת הנרות של המנורה. התורה אומרת שהם דולקים מערב עד בוקר. גם התפילות שלנו שומרות על הזמנים האלה. תפילת שחרית תיקנו חכמים כנגד תמיד של שחר, ותפילת מנחה כנגד תמיד של בין הערביים. כשאנו עומדים בתפילה, היא לנו במקום העבודה הזאת.',
      },
      simple: {
        en: 'It is afternoon, and the Kohanim bring the second lamb of the day. They offer the Ketores again. Then a Kohen lights all seven lamps of the Menorah, and they glow until the morning. When we say Minchah in the afternoon, we remember this time in the Beis HaMikdash.',
        he: 'הגיע אחר הצהריים, והכהנים מביאים את הכבש השני של היום. הם מקטירים שוב את הקטורת. אחר כך מדליק הכהן את כל שבעת הנרות במנורה, והם מאירים עד הבוקר. כשאנחנו מתפללים מנחה, אנחנו זוכרים את השעה הזאת בבית המקדש.',
      },
      citation: {
        en: 'Shemos 27:21, 30:8 · Mishnah Pesachim 5:1 · Berachos 26b · Temidin UMusafin 1:3',
        he: 'שמות כ״ז, כ״א; ל׳, ח׳ · משנה פסחים ה׳, א׳ · ברכות כ״ו ע״ב · הלכות תמידין ומוספין א׳, ג׳',
      },
      sourceId: 'avodah_mizbeach',
    },
    {
      ...service('tamid', 'daily_night_watch'),
      id: 'day_night_watch',
      title: { en: 'Night: the Guards of the Mikdash', he: 'לילה: שמירת המקדש' },
      full: {
        en: 'The gates are locked and the courts are quiet. On the altar the last parts of the offerings may burn until morning. All night the Beis HaMikdash is guarded at twenty-four posts. Kohanim watch at three of them and Levi’im at twenty-one. The House does not need guards to keep it safe. The Rambam explains that they are there for its honour. A palace with guards is not like a palace without them. The officer of Har HaBayis goes from post to post with torches before him, and each guard stands and greets him: Shalom to you. In the Beis HaMoked a fire keeps the Kohanim warm, and the elders sleep with the keys of the Azarah in their care. Before dawn the Kohanim will walk around the court with two torches. When they meet they will say: Shalom, all is at peace. And the day of the Mikdash will begin again. May we see it soon, with our own eyes.',
        he: 'השערים נעולים והעזרות שקטות. על המזבח יכולים האברים האחרונים של הקרבנות לבעור עד הבוקר. כל הלילה שומרים על בית המקדש בעשרים וארבעה מקומות. הכהנים שומרים בשלושה מהם והלויים בעשרים ואחד. אין השמירה מפני אויבים או לסטים. הרמב״ם מבאר שהיא לכבודו של הבית. אינו דומה פלטרין שיש עליו שומרים לפלטרין שאין עליו שומרים. איש הר הבית מחזר על כל משמר ומשמר ואבוקות דולקות לפניו, וכל שומר עומד ואומר לו: שלום עליך. בבית המוקד מחממת מדורה את הכהנים, והזקנים ישנים שם ומפתחות העזרה בידם. לפני עלות השחר יקיפו הכהנים את העזרה בשתי אבוקות. כשייפגשו יאמרו: שלום, הכל שלום. ויומו של המקדש יתחיל שוב. יהי רצון שנזכה לראותו בקרוב, בעינינו ממש.',
      },
      simple: {
        en: 'Now it is night, and the gates are closed. Guards stand in twenty-four places all around. They are not afraid of robbers. They stand here to give honour to Hashem’s House, like guards at the palace of a king. When they meet they say: Shalom, all is well. Good night, Beis HaMikdash. We hope to see you soon!',
        he: 'עכשיו לילה, והשערים סגורים. שומרים עומדים בעשרים וארבעה מקומות מסביב. הם לא פוחדים מגנבים. הם עומדים כאן לכבוד ביתו של ה׳, כמו שומרים בארמון של מלך. כשהם נפגשים הם אומרים: שלום, הכל שלום. לילה טוב, בית המקדש. אנחנו מקווים לראות אותך בקרוב!',
      },
      citation: {
        en: 'Mishnah Middos 1:1–2, 1:8–9 · Mishnah Tamid 1:1, 1:3 · Beis HaBechirah 8:1–10',
        he: 'משנה מידות א׳, א׳–ב׳; א׳, ח׳–ט׳ · משנה תמיד א׳, א׳; א׳, ג׳ · הלכות בית הבחירה ח׳, א׳–י׳',
      },
      sourceId: 'avodah_guards',
    },
  ],
};

// ---------------------------------------------------------------------------
// 4. Maseches Middos
// ---------------------------------------------------------------------------

const MASECHES_MIDDOS: GuidedTour<GuidedTourId> = {
  id: 'maseches_middos',
  title: { en: 'Maseches Middos Chapters 1–5 · Gate-by-Gate', he: 'מסכת מדות פרקים א׳–ה׳ · שער אחר שער' },
  subtitle: {
    en: 'The Mishnah’s own walk through Bayis Sheni, from the night watches to Lishkas HaGazis.',
    he: 'דרכה של המשנה בבית שני, ממשמרות הלילה ועד לשכת הגזית.',
  },
  stops: [
    {
      era: 'bayis_sheni',
      lighting: 'tamid_morning',
      id: 'middos_watches_gates',
      title: { en: 'The Night Watches and the Five Gates of Har HaBayis', he: 'משמרות הלילה וחמשת שערי הר הבית' },
      full: {
        en: 'Maseches Middos means the tractate of measurements. Yet it does not open with a number. It opens with people who stay awake. Kohanim kept watch in three places, in Beis Avtinas, in Beis HaNitzotz and in Beis HaMoked. Levi’im kept watch in twenty-one more. They stood at the gates and the corners of the Mount, at the gates and the corners of the Azarah, by two of its chambers, and behind the House. The officer of Har HaBayis made his rounds with torches before him, and every guard stood and greeted him: Shalom to you. Now first light is on the walls. The Mishnah counts five gates of Har HaBayis. The two gates of Chuldah in the south served for coming in and for going out. Kiponus was in the west. Tadi was in the north, and the Mishnah says that it was not used. On the eastern gate was a picture of Shushan, the capital. Through that gate went the Kohen who burned the red heifer, the heifer itself, and all who helped him, on their way to the Mount of Olives.',
        he: 'מסכת מדות היא מסכת המידות והשיעורים. אבל היא אינה פותחת במספר. היא פותחת באנשים שנשארים ערים. הכהנים שמרו בשלושה מקומות, בבית אבטינס, בבית הניצוץ ובבית המוקד. הלויים שמרו בעשרים ואחד מקומות נוספים. הם עמדו על שערי הר הבית ועל פינותיו, על שערי העזרה ועל פינותיה, על שתיים מן הלשכות ומאחורי הבית. איש הר הבית היה מחזר ואבוקות דולקות לפניו, וכל שומר עמד ואמר לו: שלום עליך. עכשיו האור הראשון עולה על החומות. המשנה מונה חמישה שערים להר הבית. שני שערי חולדה בדרום שימשו לכניסה וליציאה. שער קיפונוס היה במערב. שער טדי היה בצפון, והמשנה אומרת שלא היה משמש כלום. על השער המזרחי הייתה צורת שושן הבירה. בו יצאו הכהן השורף את הפרה האדומה, הפרה עצמה וכל מסעדיה, בדרכם אל הר המשחה.',
      },
      simple: {
        en: 'All night long, guards stood around the Beis HaMikdash. They stood in twenty-four places. An officer walked around with torches, and each guard said to him: Shalom to you! The mountain had five gates. Most people came in through the two big gates in the south, called the gates of Chuldah. The gate in the east had a picture of the city of Shushan on it.',
        he: 'כל הלילה עמדו שומרים מסביב לבית המקדש. הם עמדו בעשרים וארבעה מקומות. ממונה עבר ביניהם עם אבוקות, וכל שומר אמר לו: שלום עליך! להר הבית היו חמישה שערים. רוב האנשים נכנסו בשני השערים הגדולים בדרום, שערי חולדה. על השער במזרח הייתה תמונה של העיר שושן.',
      },
      citation: {
        en: 'Mishnah Middos 1:1–3 · Mishnah Tamid 1:1 · Beis HaBechirah 8:1–10',
        he: 'משנה מדות א׳, א׳–ג׳ · משנה תמיד א׳, א׳ · הלכות בית הבחירה ח׳, א׳–י׳',
      },
      sourceId: 'har_watch_24_posts',
      shots: shots(
        TEMPLE_ERA_MAP.bayis_sheni.overviewCameraAmos,
        [0.56, highlight('bayis_sheni', 'sheni-chuldah')],
        [0.78, card('sheni_shushan_gate')],
      ),
    },
    {
      ...SHENI,
      id: 'middos_moked',
      title: { en: 'Beis HaMoked and the Seven Gates of the Azarah', he: 'בית המוקד ושבעת שערי העזרה' },
      full: {
        en: 'Seven gates led into the Azarah, three in the north, three in the south and one in the east. In the south were the Gate of Kindling, the Gate of the Firstborn and the Water Gate. In the east was the gate of Nikanor. In the north were the Gate of the Spark, the Gate of the Korban and the gate of Beis HaMoked. Here is Beis HaMoked itself, the House of the Hearth, a large domed hall. Four small rooms opened into it. Two stood on holy ground and two on ordinary ground, and a line of stones showed where one ended and the other began. In one room the Chashmonaim had stored the altar stones that the Greek kings defiled. Stone ledges ran around the hall. The elders of the family on duty slept on them, with the keys of the Azarah in their care. The young Kohanim slept on the ground, each on his own bedding. In the floor was a marble tablet with a ring. When it was time to lock up, they lifted the tablet by its ring and took the keys from the chain beneath it. A Kohen locked the gates from inside, and a Levi slept outside.',
        he: 'שבעה שערים היו בעזרה, שלושה בצפון, שלושה בדרום ואחד במזרח. בדרום היו שער הדלק, שער הבכורות ושער המים. במזרח היה שער ניקנור. בצפון היו שער הניצוץ, שער הקרבן ושער בית המוקד. לפנינו בית המוקד עצמו, בית גדול ועליו כיפה. ארבע לשכות קטנות היו פתוחות אליו. שתיים מהן בקודש ושתיים בחול, וראשי פספסין הבדילו בין הקודש לחול. באחת הלשכות גנזו בני חשמונאי את אבני המזבח ששיקצו מלכי יוון. רובדים של אבן הקיפו את הבית. זקני בית האב ישנו עליהם ומפתחות העזרה בידם. הכהנים הצעירים ישנו על הארץ, כל אחד וכסתו. ברצפה הייתה טבלה של שיש וטבעת קבועה בה. כשהגיע זמן הנעילה, הגביהו את הטבלה בטבעת ונטלו את המפתחות מן השלשלת שתחתיה. הכהן נעל מבפנים, ובן לוי ישן מבחוץ.',
      },
      simple: {
        en: 'Do you see the round dome? This is Beis HaMoked, the house of the warm fire. Kohanim walked barefoot on cold stone floors, so they came here to get warm. At night they slept here. The keys of the Beis HaMikdash were hidden in the floor, under a marble tablet with a ring. Seven gates led into the holy court.',
        he: 'רואים את הכיפה העגולה? זה בית המוקד, הבית של האש החמה. הכהנים הלכו יחפים על רצפת אבן קרה, ולכן באו לכאן להתחמם. בלילה הם ישנו כאן. מפתחות המקדש היו מוסתרים ברצפה, מתחת לטבלת שיש עם טבעת. שבעה שערים הובילו אל העזרה הקדושה.',
      },
      citation: {
        en: 'Mishnah Middos 1:4–9 · Mishnah Tamid 1:1 · Beis HaBechirah 5:10',
        he: 'משנה מדות א׳, ד׳–ט׳ · משנה תמיד א׳, א׳ · הלכות בית הבחירה ה׳, י׳',
      },
      sourceId: 'sheni_beis_hamoked',
      shots: shots(SHENI_AZARAH_ABOVE, [0.2, AZARAH_NORTH_GATES], [0.34, card('sheni_beis_hamoked')]),
    },
    {
      ...SHENI,
      id: 'middos_soreg_nashim',
      title: { en: 'The Soreg, the Chel and the Four Corner Chambers', he: 'הסורג, החיל וארבע הלשכות שבמקצועות' },
      full: {
        en: 'Inside the Mount stood the Soreg, a lattice fence ten handbreadths high. The Greek kings broke through it in thirteen places. The breaches were closed again, and thirteen bows were instituted facing them. So a place of harm became a place of thanks. Inside the Soreg lay the Chel, ten amos wide, and twelve steps, each half an amah high and half an amah deep. Above them is the Ezras Nashim, one hundred and thirty-five amos on each side. It has an open chamber in every corner, forty amos by forty. In the southeast, the Nezirim cooked their peace offerings, cut their hair and put it under the pot. In the northeast, Kohanim who had a blemish searched the wood for the altar. Any piece with a worm in it was unfit. In the northwest was the chamber of the metzora’im. About the southwest, Rabbi Eliezer ben Yaakov said: I have forgotten what it was used for. Abba Shaul remembered. Wine and oil were kept there, and it was called the House of Oils. The Mishnah keeps even that moment of forgetting, because it wants to tell us only what is true.',
        he: 'לפנים מן הר הבית היה הסורג, גדר של סבכה בגובה עשרה טפחים. מלכי יוון פרצו בו שלוש עשרה פרצות. חזרו וגדרו אותן, וגזרו כנגדן שלוש עשרה השתחוויות. כך נעשה מקום הפגיעה למקום של הודיה. לפנים מן הסורג היה החיל, עשר אמות, ושתים עשרה מעלות, רום כל מעלה חצי אמה ושלחה חצי אמה. מעליהן עזרת נשים, מאה שלושים וחמש אמה על מאה שלושים וחמש. בארבעת מקצועותיה ארבע לשכות פתוחות לשמיים, של ארבעים ארבעים אמה. בדרומית מזרחית בישלו הנזירים את שלמיהם, גילחו את שערם ושילחו תחת הדוד. במזרחית צפונית בדקו כהנים בעלי מומים את העצים למזבח. כל עץ שנמצא בו תולעת היה פסול. בצפונית מערבית הייתה לשכת המצורעים. על המערבית דרומית אמר רבי אליעזר בן יעקב: שכחתי מה הייתה משמשת. אבא שאול זכר. שם נתנו יין ושמן, והיא נקראה לשכת בית שמניא. גם את רגע השכחה שמרה לנו המשנה, כי אין היא רוצה לספר אלא אמת.',
      },
      simple: {
        en: 'This low fence is called the Soreg. Enemies once broke thirteen holes in it. The Jewish people fixed every hole, and they bowed down to thank Hashem. Past the fence is a huge court with a room in each corner. In one room Kohanim checked every piece of wood. If they found even one little worm, the wood could not go on the Mizbeach.',
        he: 'הגדר הנמוכה הזאת נקראת סורג. פעם אויבים פרצו בה שלושה עשר פתחים. עם ישראל תיקן את כולם, והשתחווה להודות לה׳. אחרי הגדר יש חצר ענקית עם חדר בכל פינה. באחד החדרים בדקו הכהנים כל עץ ועץ. אם מצאו אפילו תולעת קטנה אחת, העץ לא עלה על המזבח.',
      },
      citation: {
        en: 'Mishnah Middos 2:1–5 · Beis HaBechirah 5:3, 5:7–8',
        he: 'משנה מדות ב׳, א׳–ה׳ · הלכות בית הבחירה ה׳, ג׳; ה׳, ז׳–ח׳',
      },
      sourceId: 'sheni_ezras_nashim',
      shots: shots(card('sheni_soreg_chel'), [0.3, card('sheni_ezras_nashim')], [0.78, highlight('bayis_sheni', 'sheni-nashim')]),
    },
    {
      ...SHENI,
      id: 'middos_nikanor_levels',
      title: { en: 'Fifteen Steps, Sha’ar Nikanor and the Levels of the Azarah', he: 'חמש עשרה מעלות, שער ניקנור ומפלסי העזרה' },
      full: {
        en: 'Fifteen steps go up from Ezras Nashim. The Mishnah says that they were not straight. They were round, like half a threshing floor. They match the fifteen songs of ascent in Tehillim, and the Levi’im stood on them and sang. Beside the steps, low doors open into chambers beneath the court of Yisrael. There the Levi’im kept their harps, lyres, cymbals and all their instruments. At the top stands the gate of Nikanor. Every gate there was changed to gold except this one. Two small rooms stood beside it. In one, Pinchas kept the garments of the Kohanim. In the other, the daily griddle offering of the Kohen Gadol was made. Past the gate lies the court of Yisrael, one hundred and thirty-five amos long and only eleven wide. Next comes the court of the Kohanim, of the same size. Rabbi Eliezer ben Yaakov says that it stood two and a half amos higher, with the platform of the Levi’im on the way up. So a person who walked west was always climbing. From the pavement of the Mount to the floor of the House he rose twenty-two amos.',
        he: 'חמש עשרה מעלות עולות מעזרת נשים. המשנה אומרת שלא היו טרוטות, ישרות, אלא מוקפות כחצי גורן עגולה. הן כנגד חמש עשרה שירי המעלות שבתהילים, ועליהן היו הלויים אומרים בשיר. ליד המעלות נפתחים פתחים נמוכים אל לשכות שמתחת לעזרת ישראל. שם נתנו הלויים כינורות ונבלים ומצלתיים וכל כלי שיר. למעלה עומד שער ניקנור. כל השערים שהיו שם נשתנו להיות של זהב, חוץ ממנו. שתי לשכות היו לו. באחת שמר פינחס המלביש את בגדי הכהונה. בשנייה עשו את חביתי הכהן הגדול שבכל יום. לפנים מן השער עזרת ישראל, אורכה מאה שלושים וחמש אמה ורוחבה אחת עשרה בלבד. אחריה עזרת הכהנים, באותה המידה. רבי אליעזר בן יעקב אומר שהייתה גבוהה ממנה שתי אמות ומחצה, והדוכן של הלויים בדרך העלייה. כך ההולך מערבה היה תמיד עולה. מרצפת הר הבית ועד רצפת ההיכל עלה עשרים ושתיים אמה.',
      },
      simple: {
        en: 'Fifteen round steps go up to the gate of Nikanor. The Levi’im stood on them and sang songs to Hashem. Look for the little doors next to the steps. That is where the Levi’im kept their harps and cymbals! Every part of the Beis HaMikdash is higher than the part before it. Coming closer to Hashem means going up.',
        he: 'חמש עשרה מדרגות עגולות עולות אל שער ניקנור. הלויים עמדו עליהן ושרו לה׳. חפשו את הדלתות הקטנות ליד המדרגות. שם שמרו הלויים את הכינורות ואת המצלתיים! כל חלק בבית המקדש גבוה יותר מהחלק שלפניו. להתקרב אל ה׳ פירושו לעלות.',
      },
      citation: {
        en: 'Mishnah Middos 1:4, 2:3, 2:5–6 · Tehillim 120–134 · Beis HaBechirah 6:1–5',
        he: 'משנה מדות א׳, ד׳; ב׳, ג׳; ב׳, ה׳–ו׳ · תהילים ק״כ–קל״ד · הלכות בית הבחירה ו׳, א׳–ה׳',
      },
      sourceId: 'sheni_nikanor_fifteen_steps',
      shots: shots(
        highlight('bayis_sheni', 'sheni-nikanor'),
        [0.22, card('sheni_levite_vaults')],
        [0.38, card('sheni_nikanor_chambers')],
        [0.62, NIKANOR_LEVELS],
      ),
    },
    {
      ...SHENI,
      id: 'middos_altar_rings',
      title: { en: 'The Stepped Altar, the Ramp, the Rings and the Marble Tables', he: 'המזבח המדורג, הכבש, הטבעות ושולחנות השיש' },
      full: {
        en: 'The Mishnah builds the altar for us from the ground up. It is thirty-two amos by thirty-two. Go up one amah and in one amah, and that is the Yesod, the base. Go up five and in one, and that is the Sovev, the ledge on which the Kohanim walk. The horns and the path of the Kohanim take one amah more on each side, and so the place of the fire is twenty-four by twenty-four. The ramp on the south is thirty-two amos long and sixteen wide. Its stones and the stones of the altar came from the valley of Beis Kerem. The workers dug below untouched soil and brought up whole stones, and no iron ever touched them. At the southwest corner were two small holes, like two thin nostrils. Through them the blood went down to the channel and out to the Kidron valley. Now look to the north of the altar. Rings set in the floor held the animals for slaughter. Beside them stand eight short stone pillars, each with a block of cedar and rows of iron hooks. Between the pillars are tables of marble. Here the offerings were hung, skinned and washed. Everything has its place, and every place has its measure.',
        he: 'המשנה בונה לפנינו את המזבח מן הארץ ומעלה. הוא שלושים ושתיים על שלושים ושתיים אמה. עלה אמה וכנס אמה, זה היסוד. עלה חמש וכנס אמה, זה הסובב, שעליו מהלכים הכהנים. מקום הקרנות ומקום הילוך רגלי הכהנים נוטלים עוד אמה אמה מכל צד, ונמצא מקום המערכה עשרים וארבע על עשרים וארבע. הכבש בדרום, אורכו שלושים ושתיים אמה ורוחבו שש עשרה. אבני הכבש ואבני המזבח באו מבקעת בית כרם. חפרו למטה מן הבתולה והביאו משם אבנים שלמות, שלא הונף עליהן ברזל. בקרן דרומית מערבית היו שני נקבים כמין שני חוטמין דקין. בהם ירדו הדמים אל האמה ויצאו לנחל קדרון. עכשיו הביטו צפונה מן המזבח. טבעות קבועות ברצפה, ועליהן שחטו את הקודשים. לידן שמונה עמודים נמוכים, ועליהם רביעים של ארז ושורות של אונקליות ברזל. בין העמודים שולחנות של שיש. כאן תלו את הקרבנות, הפשיטו והדיחו. לכל דבר יש מקום, ולכל מקום יש מידה.',
      },
      simple: {
        en: 'The great Mizbeach is built like giant steps, and each level is smaller than the one below. The Kohanim walk up a long ramp. The stones were dug from deep in the ground, and no iron tool ever touched them. On the other side, see the rings in the floor and the marble tables? That is where the Kohanim got each korban ready for Hashem.',
        he: 'המזבח הגדול בנוי כמו מדרגות ענק, וכל קומה קטנה מזו שמתחתיה. הכהנים עולים בכבש ארוך. את האבנים חפרו מעומק האדמה, ושום כלי ברזל לא נגע בהן. ובצד השני, רואים את הטבעות שברצפה ואת שולחנות השיש? שם הכינו הכהנים כל קרבן לה׳.',
      },
      citation: {
        en: 'Mishnah Middos 3:1–8 · Mishnah Tamid 3:5 · Beis HaBechirah 2:5–16, 5:13–14',
        he: 'משנה מדות ג׳, א׳–ח׳ · משנה תמיד ג׳, ה׳ · הלכות בית הבחירה ב׳, ה׳–ט״ז; ה׳, י״ג–י״ד',
      },
      sourceId: 'beis_hamitbachayim',
      shots: shots(highlight('bayis_sheni', 'sheni-azarah'), [0.33, SHENI_RAMP], [0.66, SHENI_RINGS]),
      vesselId: 'mizbeach_haolah',
    },
    {
      ...SHENI,
      id: 'middos_ulam_taim',
      title: { en: 'The Ulam, the Great Doors, the Thirty-Eight Ta’im and the Mesibah', he: 'האולם, הדלתות הגדולות, שלושים ושמונה התאים והמסיבה' },
      full: {
        en: 'Twelve steps climb to the Ulam. Its doorway is forty amos high and twenty wide, under five carved beams. Within it is the doorway of the Heichal, twenty amos high and ten wide. It had four doors, two inside and two outside, and the whole House was covered with gold except behind the doors. On each side of the great gate was a small one. The small gate in the south was never entered by anyone. Each morning a Kohen took the key, went in by the small northern gate and through a cell, and opened the great gate from within. Around the House were thirty-eight small rooms, called Ta’im. There were fifteen in the north, fifteen in the south and eight in the west, on three storeys. A winding way called the Mesibah climbed along the northern side, went on along the west and then along the south, and reached the upper storey. From there, craftsmen were let down into the Kodesh HaKodashim in closed boxes, so that their eyes would not feast on the holy place. The House was one hundred amos long and one hundred high. The Mishnah says that it was narrow behind and wide in front, and that it was like a lion.',
        he: 'שתים עשרה מעלות עולות אל האולם. פתחו גבוה ארבעים אמה ורחב עשרים, ועליו חמש מלתראות. לפנים ממנו פתח ההיכל, גובהו עשרים אמה ורוחבו עשר. ארבע דלתות היו לו, שתיים בפנים ושתיים בחוץ, וכל הבית היה טוח בזהב חוץ מאחר הדלתות. שני פשפשים היו לשער הגדול, אחד בצפון ואחד בדרום. בשל דרום לא נכנס בו אדם מעולם. בכל בוקר נטל הכהן את המפתח, נכנס בפשפש הצפוני ודרך התא, ופתח את השער הגדול מבפנים. סביב הבית היו שלושים ושמונה תאים. חמישה עשר בצפון, חמישה עשר בדרום ושמונה במערב, בשלוש קומות. דרך עולה ששמה מסיבה טיפסה לאורך צד הצפון, המשיכה לאורך המערב ואחר כך לאורך הדרום, והגיעה אל העלייה. משם שלשלו את האומנים אל קודש הקדשים בתיבות סגורות, כדי שלא יזונו עיניהם מבית קודש הקדשים. הבית היה מאה אמה באורך ומאה אמה ברום. המשנה אומרת שהיה צר מאחוריו ורחב מלפניו, ודומה לארי.',
      },
      simple: {
        en: 'What a tall doorway! Behind it are giant golden doors. Every morning a Kohen took the key, went in by a small side gate and opened the big doors from inside. Thirty-eight little rooms are built around the House, in three rows, one above the other. The whole building is wide in front and narrow in back, just like a lion.',
        he: 'איזה פתח גבוה! מאחוריו דלתות זהב ענקיות. בכל בוקר לקח כהן את המפתח, נכנס בשער צדדי קטן ופתח את הדלתות הגדולות מבפנים. שלושים ושמונה חדרים קטנים בנויים סביב הבית, בשלוש שורות, זו מעל זו. הבניין כולו רחב מלפנים וצר מאחור, בדיוק כמו אריה.',
      },
      citation: {
        en: 'Mishnah Middos 3:6–7, 4:1–7 · Yechezkel 44:2 · Beis HaBechirah 4:3–13',
        he: 'משנה מדות ג׳, ו׳–ז׳; ד׳, א׳–ז׳ · יחזקאל מ״ד, ב׳ · הלכות בית הבחירה ד׳, ג׳–י״ג',
      },
      sourceId: 'sheni_lion_sanctuary',
      shots: shots(
        highlight('bayis_sheni', 'sheni-facade'),
        [0.14, highlight('bayis_sheni', 'sheni-heichal')],
        [0.44, highlight('bayis_sheni', 'sheni-taim')],
        [0.84, highlight('bayis_sheni', 'sheni-lion')],
      ),
    },
    {
      ...SHENI,
      id: 'middos_six_chambers',
      title: { en: 'The Six Chambers of the Azarah and Lishkas HaGazis', he: 'שש לשכות העזרה ולשכת הגזית' },
      full: {
        en: 'The whole Azarah was one hundred and eighty-seven amos long and one hundred and thirty-five wide. Six chambers stood in it, three in the north and three in the south. This is the order of our Mishnah. The Rambam reads the two sides the other way round. In the Chamber of Salt they kept salt for the offerings. In the Chamber of Parvah they salted the hides, and on its roof was the mikveh of the Kohen Gadol on Yom Kippur. In the Chamber of Rinsing they washed the inner parts of the offerings. Across the court was the Chamber of Wood. Beside it was the Chamber of the Golah, with a well and a wheel that gave water to the whole Azarah. And there was Lishkas HaGazis, the Chamber of Hewn Stone, where the Great Sanhedrin sat and judged the Kehunah. If a Kohen was found unfit, he dressed in black and went away. If he was found fit, he dressed in white and went in to serve with his brothers. On that day they made a celebration and said: Blessed is He who chose Aharon and his sons to stand and serve before Hashem. With those words of joy, Maseches Middos ends.',
        he: 'כל העזרה הייתה מאה שמונים ושבע אמה באורך ומאה שלושים וחמש ברוחב. שש לשכות היו בה, שלוש בצפון ושלוש בדרום. כך הוא הסדר במשנה שלפנינו. הרמב״ם גורס את שני הצדדים להפך. בלשכת המלח נתנו מלח לקרבן. בלשכת הפרווה מלחו את עורות הקודשים, ועל גגה היה בית הטבילה לכהן הגדול ביום הכיפורים. בלשכת המדיחין הדיחו את קרבי הקודשים. מן הצד השני הייתה לשכת העץ. לידה לשכת הגולה, ובה בור וגלגל, ומשם סיפקו מים לכל העזרה. ושם לשכת הגזית, שבה ישבה הסנהדרין הגדולה ודנה את הכהונה. כהן שנמצא בו פסול לבש שחורים והלך לו. כהן שלא נמצא בו פסול לבש לבנים, ונכנס ושימש עם אחיו הכהנים. יום טוב היו עושים, וכך היו אומרים: ברוך הוא שבחר באהרן ובבניו לעמוד לשרת לפני ה׳. בדברי השמחה האלה נחתמת מסכת מדות.',
      },
      simple: {
        en: 'Six special rooms stand around this court. One was for salt, one was for wood, and one had a deep well with a big wheel to pull up water. In the Chamber of Hewn Stone sat the Sanhedrin, the wisest judges of the Jewish people. When a new Kohen was ready to serve, he put on white clothes, and everyone was happy and thanked Hashem. Yasher koach! You have finished a whole masechta!',
        he: 'שש לשכות מיוחדות עומדות סביב העזרה. אחת למלח, אחת לעצים, ובאחת יש בור עמוק וגלגל גדול להעלות מים. בלשכת הגזית ישבה הסנהדרין, הדיינים החכמים ביותר בעם ישראל. כשכהן חדש היה מוכן לעבודה הוא לבש בגדים לבנים, וכולם שמחו והודו לה׳. יישר כוח! סיימתם מסכת שלמה!',
      },
      citation: {
        en: 'Mishnah Middos 5:1–4 · Yoma 25a · Beis HaBechirah 5:17',
        he: 'משנה מדות ה׳, א׳–ד׳ · יומא כ״ה ע״א · הלכות בית הבחירה ה׳, י״ז',
      },
      sourceId: 'sheni_azarah_six_chambers',
      shots: shots(SHENI_AZARAH_ABOVE, [0.25, SHENI_NORTH_CHAMBERS], [0.45, SHENI_SOUTH_CHAMBERS]),
    },
  ],
};

// ---------------------------------------------------------------------------
// 5. The measuring reed of Yechezkel
// ---------------------------------------------------------------------------

const YECHEZKEL_REED: GuidedTour<GuidedTourId> = {
  id: 'yechezkel_reed',
  title: { en: 'Yechezkel 40–48 · The Six-Amah Measuring Reed', he: 'חזון יחזקאל מ׳–מ״ח · קנה המידה' },
  subtitle: {
    en: 'Follow the prophet through the future Beis HaMikdash, from the eastern gate to the living spring.',
    he: 'בעקבות הנביא בבית המקדש העתיד, משער המזרח ועד המעיין החי.',
  },
  stops: [
    {
      ...SHLISHI,
      id: 'reed_east_gate',
      title: { en: 'The Eastern Gatehouse and the Outer Court', he: 'שער המזרח והחצר החיצונה' },
      full: {
        en: 'It is the fourteenth year after Yerushalayim fell. Yechezkel is in exile in Bavel. In a vision, Hashem brings him to the Land of Yisrael and sets him on a very high mountain. A man stands at the gate, and his look is like the look of copper. In his hand are a cord of linen and a measuring reed. The reed is six amos long, and each of these amos has an extra handbreadth. He tells the prophet: Look with your eyes, listen with your ears, and set your heart to all that I show you. First he measures the wall, one reed thick and one reed high. Then he goes up the steps of the eastern gate. It is fifty amos long and twenty-five wide, with three guardrooms on one side and three on the other, and palms are carved on its posts. Inside lies the outer court, with thirty chambers along its pavement. The gates in the north and in the south have the same measure, and seven steps lead up to them. From each outer gate to the inner gate that faces it are one hundred amos. A city lay in ruins, and Hashem was already showing its House, amah by amah.',
        he: 'זו השנה הארבע עשרה אחרי שהוכתה ירושלים. יחזקאל בגלות בבל. במראות אלוקים מביא אותו ה׳ אל ארץ ישראל, ומניח אותו על הר גבוה מאוד. איש עומד בשער, ומראהו כמראה נחושת. בידו פתיל פשתים וקנה המידה. אורך הקנה שש אמות, וכל אמה יתרה בטפח. הוא אומר לנביא: ראה בעיניך ובאוזניך שמע, ושים לבך לכל אשר אני מראה אותך. תחילה הוא מודד את החומה, קנה אחד רוחבה וקנה אחד קומתה. אחר כך הוא עולה במעלות שער המזרח. אורכו חמישים אמה ורוחבו עשרים וחמש, שלושה תאים מפה ושלושה מפה, ותימורים על איליו. לפנים משתרעת החצר החיצונה, ושלושים לשכות אל הרצפה שלה. לשער הצפון ולשער הדרום אותה המידה, ושבע מעלות עולות אליהם. מכל שער חיצון אל השער הפנימי שכנגדו מאה אמה. העיר עמדה בחורבנה, וה׳ כבר הראה את ביתה, אמה אחר אמה.',
      },
      simple: {
        en: 'The prophet Yechezkel lived far away in Bavel, after the first Beis HaMikdash was destroyed. Hashem showed him the Beis HaMikdash of the future! A man with a long measuring reed led him from place to place and measured everything. First came this big gate in the east. Inside is a wide court with thirty rooms around it.',
        he: 'הנביא יחזקאל חי רחוק בבבל, אחרי שבית המקדש הראשון נחרב. ה׳ הראה לו את בית המקדש של העתיד! איש עם קנה מידה ארוך הוביל אותו ממקום למקום ומדד הכול. ראשון היה השער הגדול הזה במזרח. בפנים יש חצר רחבה ושלושים חדרים סביבה.',
      },
      citation: {
        en: 'Yechezkel 40:1–27 with Rashi and Radak',
        he: 'יחזקאל מ׳, א׳–כ״ז, רש״י ורד״ק שם',
      },
      sourceId: 'outer_gates',
      shots: shots(highlight('bayis_shlishi', 'shlishi-skyline'), [0.44, card('outer_gates')], [0.7, card('outer_court_ritzpah')]),
    },
    {
      ...SHLISHI,
      id: 'reed_inner_gates',
      title: { en: 'The Inner Gates, the Eight Stone Tables and the Four Corner Courts', he: 'השערים הפנימיים, שמונת שולחנות האבן וארבע חצרות המקצוע' },
      full: {
        en: 'The man leads Yechezkel inward, to the gates of the inner court. They have the same measure as the outer gates, but here eight steps go up, one more than before. At the northern gate is a room where the burnt offering is washed. Tables stand here, four on this side and four on that side, eight tables in all, and the offerings are slaughtered on them. The prophet also sees tables of hewn stone, an amah and a half long and wide and one amah high, where the tools are laid. Hooks a handbreadth long are fixed all around. Beside the inner gates are chambers for the Kohanim, some for those who guard the House and some for those who guard the altar. Then the man measures the inner court itself. It is a perfect square, one hundred amos by one hundred, and the altar stands before the House. Later in his vision Yechezkel is shown four more courts, one in each corner of the outer court. Each is forty amos by thirty, with hearths all around. There the offerings of the people are cooked, so that everyone who comes will have a place at the meal.',
        he: 'האיש מוביל את יחזקאל פנימה, אל שערי החצר הפנימית. מידתם כמידת השערים החיצונים, אבל כאן עולות שמונה מעלות, אחת יותר מקודם. בשער הצפון לשכה, ושם ידיחו את העולה. כאן עומדים שולחנות, ארבעה מפה וארבעה מפה, שמונה שולחנות, ועליהם ישחטו. הנביא רואה גם שולחנות של אבני גזית, אמה וחצי אורכם ורוחבם ואמה אחת גובהם, ועליהם מניחים את הכלים. ווים של טפח קבועים סביב. ליד השערים הפנימיים לשכות לכהנים, אלו לשומרי משמרת הבית ואלו לשומרי משמרת המזבח. אחר כך מודד האיש את החצר הפנימית עצמה. היא ריבוע שלם, מאה אמה על מאה אמה, והמזבח לפני הבית. בהמשך החזון רואה יחזקאל עוד ארבע חצרות, אחת בכל מקצוע של החצר החיצונה. כל אחת ארבעים אמה על שלושים, ומקומות אש סביב. שם יבשלו את זבח העם, כדי שלכל הבאים יהיה מקום בסעודה.',
      },
      simple: {
        en: 'Now we go up eight steps to the inner gates. In the northern gate stand eight stone tables, where the Kohanim prepare the korbanos. Inside is a square court with the Mizbeach in the middle, in front of Hashem’s House. And in each corner of the big outer court there is a giant kitchen! There they cook food for the families who come.',
        he: 'עכשיו עולים שמונה מעלות אל השערים הפנימיים. בשער הצפוני עומדים שמונה שולחנות אבן, ושם הכהנים מכינים את הקרבנות. בפנים יש חצר מרובעת והמזבח באמצעה, לפני ביתו של ה׳. ובכל פינה של החצר החיצונה הגדולה יש מטבח ענק! שם מבשלים אוכל למשפחות שבאות.',
      },
      citation: {
        en: 'Yechezkel 40:28–47, 46:21–24 with Rashi',
        he: 'יחזקאל מ׳, כ״ח–מ״ז; מ״ו, כ״א–כ״ד, רש״י שם',
      },
      sourceId: 'north_inner_gate_porch',
      shots: shots(
        card('inner_gates'),
        [0.17, card('north_inner_gate_porch')],
        [0.6, card('azarah')],
        [0.77, card('corner_kitchens')],
      ),
    },
    {
      ...SHLISHI,
      id: 'reed_ulam_heichal',
      title: { en: 'The Ulam, the Twelve Steps and the Golden Walls', he: 'האולם, שתים עשרה המעלות וקירות הזהב' },
      full: {
        en: 'Now they reach the House itself. The verse says that steps go up to the Ulam, but it does not say how many. Rashi counts twelve, as in the Mishnah, and so there are twelve in this model. Two columns stand beside the posts, as Yachin and Boaz stood in the House of Shlomo. The Ulam is twenty amos long and eleven wide. Beyond it is the doorway of the Heichal, ten amos wide, and then the Heichal itself, forty amos by twenty. Around the House rise the side chambers, on three levels. Each level is wider than the one below, because the wall steps back to hold its beams. Look at the walls inside. From the floor to above the doorway the prophet sees carved Keruvim and palms, a palm between one Keruv and the next. Every Keruv has two faces, the face of a person toward the palm on one side and the face of a young lion toward the palm on the other. In the House of Shlomo the wood was covered with gold, so that none of it was left bare. The model follows that here, and the carvings shine in gold on every side.',
        he: 'עכשיו הם מגיעים אל הבית עצמו. הפסוק אומר שמעלות עולות אל האולם, ואינו אומר כמה. רש״י מונה שתים עשרה, כמו במשנה, ולכן יש בדגם שתים עשרה מעלות. שני עמודים עומדים אל האילים, כמו יכין ובועז בבית שלמה. אורך האולם עשרים אמה ורוחבו אחת עשרה. לפנים ממנו פתח ההיכל, רוחבו עשר אמות, ואחריו ההיכל עצמו, ארבעים אמה על עשרים. סביב הבית עולות הצלעות, בשלוש קומות. כל קומה רחבה מזו שתחתיה, כי הקיר נסוג לאחוז את הקורות. הביטו בקירות מבפנים. מן הארץ ועד מעל הפתח רואה הנביא כרובים ותימורים עשויים, ותימורה בין כרוב לכרוב. שניים פנים לכל כרוב, פני אדם אל התימורה מפה ופני כפיר אל התימורה מפה. בבית שלמה צופה העץ כולו זהב, ולא נשאר ממנו דבר גלוי. הדגם הולך כאן בדרך הזאת, והפיתוחים מאירים בזהב מכל צד.',
      },
      simple: {
        en: 'We climb twelve wide steps to the House of Hashem. Two great pillars stand at the front. Inside, the walls shine with gold. Can you find the carvings of palm trees? Between the palms are Keruvim, and each one has two faces, the face of a person and the face of a young lion. Yechezkel saw all this long ago, and one day we will see it too.',
        he: 'עולים שתים עשרה מעלות רחבות אל ביתו של ה׳. שני עמודים גדולים עומדים מלפנים. בפנים הקירות מבריקים בזהב. אפשר למצוא את הפיתוחים של עצי התמר? בין התמרים יש כרובים, ולכל כרוב שני פנים, פני אדם ופני אריה צעיר. יחזקאל ראה את כל זה לפני שנים רבות, ויום אחד נראה זאת גם אנחנו.',
      },
      citation: {
        en: 'Yechezkel 40:48–41:20 with Rashi · Melachim I 6:21–22 · Mishnah Middos 3:6',
        he: 'יחזקאל מ׳, מ״ח – מ״א, כ׳, רש״י שם · מלכים א׳ ו׳, כ״א–כ״ב · משנה מדות ג׳, ו׳',
      },
      sourceId: 'heichal',
      shots: shots(
        card('ulam_steps'),
        [0.17, card('ulam')],
        [0.32, card('heichal')],
        [0.56, card('two_faced_cheruvim')],
      ),
    },
    {
      ...SHLISHI,
      id: 'reed_incense_altar',
      title: { en: 'The Golden Incense Altar and the Kodesh HaKodashim', he: 'מזבח הקטורת המצופה זהב וקודש הקדשים' },
      full: {
        en: 'Before the Kodesh HaKodashim the prophet sees an altar. The verse calls it an altar of wood, three amos high and two amos long. Is there bare wood inside the Heichal? The Gemara and the commentators teach us how to read the verse. The altar has a core of wood, and it is wholly covered with pure gold. This is the altar of the Ketores, the incense. You can choose between two measures of it in this model, the measure of Yechezkel and the smaller measure of the Torah, one amah square and two amos high. The same verse begins with an altar and ends with a table. This is the table that is before Hashem, the man says. Our Sages ask why, and they answer. While the Beis HaMikdash stands, the altar atones for a person. Now a person’s table atones for him, when he shares his bread with guests. Beyond the curtain is a room of twenty amos by twenty. The man says only a few words about it: This is the Kodesh HaKodashim. In our model the Aron rests there, beneath the wings of the Keruvim. On all the earth there is no holier place.',
        he: 'לפני קודש הקדשים רואה הנביא מזבח. הפסוק קורא לו מזבח עץ, שלוש אמות גובהו ושתי אמות אורכו. האם יש עץ גלוי בתוך ההיכל? הגמרא והמפרשים מלמדים אותנו לקרוא את הפסוק. תוכו של המזבח עץ, וכולו מצופה זהב טהור. זה מזבח הקטורת. בדגם אפשר לבחור בין שתי מידות שלו, מידת יחזקאל והמידה הקטנה ממנה שבתורה, אמה על אמה וגובהו שתי אמות. אותו פסוק פותח במזבח ומסיים בשולחן. זה השולחן אשר לפני ה׳, אומר האיש. חכמינו שואלים מדוע, ומשיבים. בזמן שבית המקדש קיים, מזבח מכפר על אדם. עכשיו שולחנו של אדם מכפר עליו, כשהוא חולק את לחמו עם אורחים. מאחורי הפרוכת חדר של עשרים אמה על עשרים אמה. האיש אומר עליו מילים ספורות: זה קודש הקדשים. בדגם שלנו נח שם הארון, תחת כנפי הכרובים. בכל הארץ אין מקום קדוש ממנו.',
      },
      simple: {
        en: 'This altar is made of wood on the inside, and pure gold covers all of it. Here the Kohen burns the sweet-smelling Ketores. Our Sages say that your table at home can be like an altar too, when you share your food with guests! Behind the curtain is the holiest room in the world, the Kodesh HaKodashim. There rests the Aron.',
        he: 'המזבח הזה עשוי עץ מבפנים, וזהב טהור מכסה את כולו. כאן מקטיר הכהן את הקטורת הריחנית. חכמינו אומרים שגם השולחן בבית שלכם יכול להיות כמו מזבח, כשאתם חולקים את האוכל עם אורחים! מאחורי הפרוכת נמצא החדר הקדוש ביותר בעולם, קודש הקדשים. שם נח הארון.',
      },
      citation: {
        en: 'Yechezkel 41:4, 41:21–26 with Radak and Malbim · Chagigah 27a · Shemos 30:1–3 · Beis HaBechirah 1:12, 3:17',
        he: 'יחזקאל מ״א, ד׳; מ״א, כ״א–כ״ו, רד״ק ומלבי״ם שם · חגיגה כ״ז ע״א · שמות ל׳, א׳–ג׳ · הלכות בית הבחירה א׳, י״ב; ג׳, י״ז',
      },
      sourceId: 'mizbeach_hazahav',
      shots: shots(card('mizbeach_hazahav'), [0.76, card('kodesh_hakodashim')]),
      vesselId: 'mizbeach_hazahav',
    },
    {
      ...SHLISHI,
      id: 'reed_lishkos_hakodesh',
      title: { en: 'Lishkos HaKodesh and the Western Building', he: 'לשכות הקודש והבניין המערבי' },
      full: {
        en: 'The man brings Yechezkel out again, to the sacred chambers beside the House. They face one another across a walk ten amos wide. They are built in three storeys, and the highest rooms are the narrowest, because the galleries take up part of their width. The verse adds that they have no pillars like the pillars of the courts. What are these rooms for? Here the Kohanim who come close to Hashem eat the most holy offerings. Here they lay the meal offering, the sin offering and the guilt offering. And here they leave the garments in which they served. Before they go out to the people they put on other clothes, for the garments of the service are holy. Behind the House, in the west, stands a large building. It is seventy amos by ninety, and its walls are five amos thick. Some commentators see it as a separate building, as it is in this model, and others count it with the House. Last of all, the man measures all four sides from outside. The wall around them was made to divide between the holy and the ordinary. It shows each person who comes where the holy ground begins.',
        he: 'האיש מוציא את יחזקאל אל לשכות הקודש שליד הבית. הן עומדות זו מול זו, וביניהן מהלך של עשר אמות. הן בנויות בשלוש קומות, והלשכות העליונות קצרות מכולן, כי האתיקים נוטלים חלק מרוחבן. הפסוק מוסיף שאין להן עמודים כעמודי החצרות. למה משמשות הלשכות? כאן יאכלו הכהנים הקרובים לה׳ את קודשי הקודשים. כאן יניחו את המנחה, את החטאת ואת האשם. וכאן יניחו את הבגדים ששירתו בהם. לפני שיצאו אל העם ילבשו בגדים אחרים, כי בגדי השרת קודש הם. מאחורי הבית, במערב, עומד בניין גדול. הוא שבעים אמה על תשעים, ועובי קירותיו חמש אמות. יש מפרשים הרואים בו בניין נפרד, כמו בדגם שלנו, ויש המונים אותו עם הבית. בסוף מודד האיש את ארבע הרוחות מבחוץ. החומה סביב נעשתה להבדיל בין הקודש לחול. היא מראה לכל הבא היכן מתחיל המקום הקדוש.',
      },
      simple: {
        en: 'These tall buildings are the holy chambers of the Kohanim. They have three floors, and the top floor is the smallest. Here the Kohanim eat the holy food and keep their special clothes. When they go out to the people, they change into other clothes. The man with the reed measures all four sides. The wall shows everyone where the holy place begins.',
        he: 'הבניינים הגבוהים האלה הם לשכות הקודש של הכהנים. יש להם שלוש קומות, והקומה העליונה היא הקטנה ביותר. כאן אוכלים הכהנים את המאכלים הקדושים ושומרים את הבגדים המיוחדים. כשהם יוצאים אל העם הם מחליפים בגדים. האיש עם הקנה מודד את כל ארבעת הצדדים. החומה מראה לכולם היכן מתחיל המקום הקדוש.',
      },
      citation: {
        en: 'Yechezkel 41:12–15, 42:1–20 with Rashi and the Gra',
        he: 'יחזקאל מ״א, י״ב–ט״ו; מ״ב, א׳–כ׳, רש״י והגר״א שם',
      },
      sourceId: 'lishkos_hakodesh',
      shots: shots(card('lishkos_hakodesh'), [0.58, card('binyan_achorai')], [0.8, card('har_habayis')]),
    },
    {
      ...SHLISHI,
      lighting: 'tamid_morning',
      id: 'reed_kavod_altar',
      title: { en: 'The Return of the Glory of Hashem and the Altar', he: 'שיבת כבוד ה׳ והמזבח' },
      full: {
        en: 'Years before, Yechezkel had seen the Glory of Hashem leave the first House and stop on the mountain to the east. Now he is brought back to the gate that faces east. The Glory of the G-d of Yisrael is coming from the way of the east. Its voice is like the voice of great waters, and the earth shines with it. It enters by this same gate, and the Glory of Hashem fills the House. A voice says: This is the place where I will dwell among the Children of Yisrael forever. Then Hashem tells Yechezkel to teach the people the form of the House and all its laws. Our Sages say that when we study its plan, Hashem counts it as if we were busy building it. Now comes the altar. It rises in tiers, and each is narrower than the one below. The place of the fire is called Ariel. The verse measures twelve amos, and our Sages explain that this is from the middle to each side, twenty-four in all. For seven days the altar is made holy. And from the eighth day on, says Hashem, the offerings will be brought, and I will accept you with favour.',
        he: 'שנים קודם לכן ראה יחזקאל את כבוד ה׳ עולה מן הבית הראשון ועומד על ההר שממזרח. עכשיו מוליכים אותו שוב אל השער הפונה קדימה. כבוד אלוקי ישראל בא מדרך הקדים. קולו כקול מים רבים, והארץ האירה מכבודו. הוא בא דרך השער הזה, וכבוד ה׳ ממלא את הבית. קול אומר: זה המקום אשר אשכון שם בתוך בני ישראל לעולם. אז מצווה ה׳ את יחזקאל ללמד את העם את צורת הבית ואת כל תורותיו. חכמינו אומרים שכאשר אנו לומדים את צורת הבית, מעלה עלינו הקב״ה כאילו אנו עוסקים בבניינו. ועכשיו המזבח. הוא עולה מדרגות מדרגות, וכל אחת צרה מזו שתחתיה. מקום האש נקרא אריאל. הפסוק מודד שתים עשרה אמות, וחכמינו מבארים שמן האמצע הוא מודד לכל רוח, ובסך הכול עשרים וארבע. שבעה ימים יחנכו את המזבח. ומן היום השמיני והלאה, אומר ה׳, יעשו הכהנים את הקרבנות, ורציתי אתכם.',
      },
      simple: {
        en: 'This is the most exciting moment in the whole vision! The Glory of Hashem comes back through the gate in the east. Its sound is like rushing water, and the whole earth shines. Hashem says: Here I will live among the Children of Yisrael forever. And when we learn about the Beis HaMikdash, Hashem counts it as if we are helping to build it!',
        he: 'זה הרגע המרגש ביותר בכל החזון! כבוד ה׳ חוזר דרך השער שבמזרח. קולו כמו קול של מים רבים, וכל הארץ מאירה. ה׳ אומר: כאן אשכון בתוך בני ישראל לעולם. וכשאנחנו לומדים על בית המקדש, ה׳ מחשיב לנו כאילו אנחנו עוזרים לבנות אותו!',
      },
      citation: {
        en: 'Yechezkel 11:23, 43:1–27 · Midrash Tanchuma, Tzav 14 · Mishnah Middos 3:1',
        he: 'יחזקאל י״א, כ״ג; מ״ג, א׳–כ״ז · מדרש תנחומא, צו י״ד · משנה מדות ג׳, א׳',
      },
      sourceId: 'yechezkel_altar_tiers',
      shots: shots(card('outer_gates'), [0.3, card('sanctuary_facade')], [0.6, card('mizbeach_haolah')]),
      vesselId: 'mizbeach_haolah',
    },
    {
      ...SHLISHI,
      id: 'reed_spring',
      title: { en: 'The Spring That Flows East to the Dead Sea', he: 'המעיין היוצא מזרחה אל ים המלח' },
      full: {
        en: 'The last thing we follow is not a wall but water. Yechezkel comes back to the door of the House, and a thin stream is flowing from under the threshold. It runs eastward and passes south of the altar. Follow it across the outer court and out beside the eastern gate. The man walks on with a line in his hand. He measures one thousand amos, and the water comes to the ankles. He measures another thousand, and it comes to the knees. Another thousand, and it comes to the waist. Another thousand, and it is a river that no one can cross on foot. Yet no other stream has joined it. It grew by itself, from the holy place. Trees rise on both its banks. Their leaves do not wither and their fruit does not end. The water goes down to the Aravah and reaches the Dead Sea, and the salt sea is healed. Fishermen will stand from Ein Gedi onward and spread their nets. The fruit of the trees will be food, and their leaves will be for healing. So the vision that began with a measuring reed ends with a blessing that no one can measure. May we see it soon.',
        he: 'הדבר האחרון שאחריו נלך איננו קיר אלא מים. יחזקאל שב אל פתח הבית, ומים דקים יוצאים מתחת למפתן. הם זורמים קדימה, ועוברים מדרום למזבח. נלך אחריהם דרך החצר החיצונה, והחוצה ליד שער המזרח. האיש ממשיך וקו בידו. הוא מודד אלף אמה, והמים מגיעים עד הקרסוליים. עוד אלף, והם מגיעים עד הברכיים. עוד אלף, והם מגיעים עד המותניים. עוד אלף, והנה נחל אשר לא ייעבר ברגל. ושום נחל אחר לא נשפך אליו. הוא גדל מעצמו, מן המקום הקדוש. עצים עולים על שפתו מזה ומזה. עלם לא ייבול ופריים לא ייתום. המים יורדים אל הערבה ובאים אל ים המלח, ומי הים המלוחים נרפאים. דייגים יעמדו מעין גדי והלאה ויפרשו את רשתותיהם. פרי העצים יהיה למאכל, ועליהם לתרופה. כך החזון שהתחיל בקנה של מידה מסתיים בברכה שאין לה מידה. יהי רצון שנזכה לראותה בקרוב.',
      },
      simple: {
        en: 'A tiny stream comes out from under the door of the Beis HaMikdash. It flows past the Mizbeach, through the gate and down the valley. The farther it goes, the deeper it gets, until it is a great river! Fruit trees grow on both sides. It flows all the way to the Dead Sea, and then even that salty sea is full of fish. May we see it soon!',
        he: 'זרם קטן יוצא מתחת לדלת של בית המקדש. הוא זורם ליד המזבח, דרך השער ואל העמק. ככל שהוא מתקדם הוא נעשה עמוק יותר, עד שהוא נהר גדול! עצי פרי גדלים משני צדדיו. הוא מגיע עד ים המלח, ואז גם הים המלוח הזה מלא דגים. יהי רצון שנראה זאת בקרוב!',
      },
      citation: {
        en: 'Yechezkel 47:1–12 with Rashi · Yoma 77b–78a',
        he: 'יחזקאל מ״ז, א׳–י״ב, רש״י שם · יומא ע״ז ע״ב–ע״ח ע״א',
      },
      sourceId: 'prophetic_spring',
      shots: shots(
        card('prophetic_spring'),
        [0.2, SPRING_IN_THE_COURT],
        [0.28, SPRING_AT_THE_GATE],
        [0.55, SPRING_IN_THE_VALLEY],
      ),
    },
  ],
};

// ---------------------------------------------------------------------------
// 6. Six sanctuaries. The only tour that moves from era to era.
// ---------------------------------------------------------------------------

const SIX_ERAS_EVOLUTION: GuidedTour<GuidedTourId> = {
  id: 'six_eras_evolution',
  title: { en: 'Seven Sanctuaries Across History · Mishkan to Bayis Shlishi', he: 'שבעה מקדשים לאורך הדורות · מהמשכן עד בית שלישי' },
  subtitle: {
    en: 'One promise in seven eras, from the tent in the wilderness to the House that Yechezkel saw.',
    he: 'הבטחה אחת בשבע תקופות, מן האוהל שבמדבר ועד הבית שראה יחזקאל.',
  },
  stops: [
    {
      era: 'mishkan',
      lighting: 'midday',
      id: 'evolution_mishkan',
      title: { en: 'The Mishkan in the Wilderness', he: 'המשכן במדבר' },
      full: {
        en: 'Our journey through time begins in the sand. Yisrael has just come out of Mitzrayim, and Hashem says: Let them make Me a sanctuary, and I will dwell among them. The people bring so much gold, silver, copper and wool that Moshe has to tell them to stop. Betzalel and Oholiav build a House that can travel. Forty-eight tall boards, covered with gold, stand in ninety-six silver sockets. Woven curtains lie over them, then goat hair, and then skins. A fence of white linen goes around the court, one hundred amos by fifty. Inside stand the Menorah, the Shulchan and the golden altar. Behind the Paroches rests the Aron with the Luchos. All of it was finished and set up on the first of Nissan, in the second year after the Exodus. Then the cloud covered the tent, and the Glory of Hashem filled the Mishkan. When the cloud rose, the Levi’im took everything apart and carried it on. Keep this plan in mind, the court, the Kodesh and the Kodesh HaKodashim. We will meet it again at every stop.',
        he: 'המסע שלנו בזמן מתחיל בחול. ישראל יצאו זה עתה ממצרים, וה׳ אומר: ועשו לי מקדש ושכנתי בתוכם. העם מביא זהב, כסף, נחושת וצמר, כל כך הרבה, עד שמשה צריך לומר להם לחדול. בצלאל ואהליאב בונים בית שאפשר לשאת בדרך. ארבעים ושמונה קרשים גבוהים מצופים זהב עומדים בתשעים ושישה אדני כסף. יריעות ארוגות פרושות עליהם, ומעליהן יריעות עזים, ומעליהן עורות. קלעים של שש לבן מקיפים את החצר, מאה אמה על חמישים. בפנים עומדים המנורה, השולחן ומזבח הזהב. מאחורי הפרוכת נח הארון ובו הלוחות. הכול הושלם והוקם באחד בניסן, בשנה השנית לצאתם ממצרים. אז כיסה הענן את האוהל, וכבוד ה׳ מלא את המשכן. כשנעלה הענן פירקו הלויים הכול ונשאו אותו הלאה. זכרו את התבנית הזאת, החצר, הקודש וקודש הקדשים. נפגוש אותה שוב בכל תחנה.',
      },
      simple: {
        en: 'Our trip through time starts in the desert! Hashem told the Jewish people to build Him a special tent, the Mishkan. It had golden walls and beautiful woven curtains. Hashem’s cloud rested on it. When the cloud went up, it was time to travel. The Levi’im took the whole Mishkan apart and carried it to the next place.',
        he: 'המסע שלנו בזמן מתחיל במדבר! ה׳ ציווה את עם ישראל לבנות לו אוהל מיוחד, המשכן. היו לו קירות זהב ויריעות ארוגות ויפות. הענן של ה׳ נח עליו. כשהענן עלה, הגיע הזמן לנסוע. הלויים פירקו את כל המשכן ונשאו אותו אל המקום הבא.',
      },
      citation: {
        en: 'Shemos 25:8, 26:15–30, 27:9–19, 36:5–7, 40:17–38 · Bamidbar 4:1–33',
        he: 'שמות כ״ה, ח׳; כ״ו, ט״ו–ל׳; כ״ז, ט׳–י״ט; ל״ו, ה׳–ז׳; מ׳, י״ז–ל״ח · במדבר ד׳, א׳–ל״ג',
      },
      sourceId: 'mishkan_kerashim_coverings',
      shots: shots(
        TEMPLE_ERA_MAP.mishkan.overviewCameraAmos,
        [0.32, highlight('mishkan', 'mishkan-boards')],
        [0.5, highlight('mishkan', 'mishkan-kodesh')],
        [0.7, highlight('mishkan', 'mishkan-cloud')],
      ),
    },
    {
      era: 'shiloh',
      lighting: 'midday',
      id: 'evolution_shiloh',
      title: { en: 'Mishkan Shiloh: Stone Walls and a Tent Roof', he: 'משכן שילה: קירות אבן וגג של יריעות' },
      full: {
        en: 'Yisrael has entered the Land. For fourteen years the Mishkan stood at Gilgal, while the Land was conquered and divided. Then it came here, to Shiloh in the hills of Ephraim. Look what has changed. The boards are gone, and walls of stone have taken their place. But there is no solid roof. The curtains of the Mishkan are still spread on top. That is why Scripture calls Shiloh both a house and a tent. It stood for three hundred and sixty-nine years. Families came up here for the festivals. Here Channah stood and prayed for a child. Her lips moved and her voice was not heard, and our Sages learned from her how we should pray. Eli the Kohen sat on his chair by the doorpost and blessed her. Her son Shmuel grew up in this place, and here, at night, Hashem called him by his name. The time of Shiloh ended in sorrow. The Aron was taken out to battle, and the Plishtim captured it. It came back to Yisrael, but never to Shiloh. The people were still waiting for a lasting home.',
        he: 'ישראל נכנסו לארץ. ארבע עשרה שנה עמד המשכן בגלגל, כל זמן שכבשו וחילקו. אחר כך בא לכאן, לשילה שבהרי אפרים. הביטו מה השתנה. הקרשים אינם, ובמקומם קירות של אבן. אבל אין תקרה. היריעות של המשכן עדיין פרושות מלמעלה. לכן קורא הכתוב לשילה גם בית וגם אוהל. הוא עמד שלוש מאות שישים ותשע שנה. משפחות עלו לכאן לרגל. כאן עמדה חנה והתפללה על ילד. שפתיה נעו וקולה לא נשמע, וחכמינו למדו ממנה כיצד להתפלל. עלי הכהן ישב על הכיסא על מזוזת ההיכל, ובירך אותה. בנה שמואל גדל במקום הזה, וכאן, בלילה, קרא לו ה׳ בשמו. ימי שילה נגמרו בצער. הארון הוצא למלחמה, והפלשתים לקחו אותו. הוא חזר לישראל, אבל לא לשילה. העם עדיין חיכה לבית של קבע.',
      },
      simple: {
        en: 'Now we are in the Land of Israel, in a town called Shiloh. The Mishkan has stone walls now, and its roof is still made of curtains. It stood here for three hundred and sixty-nine years! Channah came here and prayed quietly for a baby. Hashem listened, and she had a son. He was the prophet Shmuel.',
        he: 'עכשיו אנחנו בארץ ישראל, במקום ששמו שילה. למשכן יש קירות אבן, והגג עדיין עשוי יריעות. הוא עמד כאן שלוש מאות שישים ותשע שנה! חנה באה לכאן והתפללה בשקט על תינוק. ה׳ שמע את תפילתה, ונולד לה בן. הוא היה שמואל הנביא.',
      },
      citation: {
        en: 'Shmuel I 1–4 · Mishnah Zevachim 14:5–6 · Zevachim 118a–b · Berachos 31a · Beis HaBechirah 1:2',
        he: 'שמואל א׳ פרקים א׳–ד׳ · משנה זבחים י״ד, ה׳–ו׳ · זבחים קי״ח ע״א–ע״ב · ברכות ל״א ע״א · הלכות בית הבחירה א׳, ב׳',
      },
      sourceId: 'shiloh_stone_walls_curtains',
      shots: shots(
        TEMPLE_ERA_MAP.shiloh.overviewCameraAmos,
        [0.18, highlight('shiloh', 'shiloh-walls')],
        [0.5, highlight('shiloh', 'shiloh-doorpost')],
        [0.8, highlight('shiloh', 'shiloh-hills')],
      ),
    },
    {
      era: 'givon', lighting: 'midday', id: 'evolution_givon',
      title: { en: 'Givon and the empty inner room', he: 'גבעון וקודש הקודשים הריק' },
      full: {
        en: 'From Shiloh the Mishkan moved to Nov, then to Givon. Here Tzadok and the Kohanim offered the Tamid on Betzalel’s bronze altar. Look behind the Paroches. The Aron was in Jerusalem, in the tent David had prepared for it. Here at Givon Shlomo asked for a heart that could listen.',
        he: 'משילה עבר המשכן לנוב ומשם לגבעון. כאן הקריבו צדוק והכהנים את התמיד על מזבח הנחושת של בצלאל. הביטו מעבר לפרוכת. הארון היה בירושלים באוהל שהכין לו דוד. כאן בגבעון ביקש שלמה לב שומע.',
      },
      simple: { en: 'The tent and altar were here at Givon. David took the Aron to Jerusalem.', he: 'האוהל והמזבח היו כאן בגבעון. דוד העלה את הארון לירושלים.' },
      citation: { en: 'Divrei HaYamim II 1:3–6 · Melachim I 3:9', he: 'דברי הימים ב׳ א׳, ג׳–ו׳ · מלכים א׳ ג׳, ט׳' },
      sourceId: 'givon_bamah_gedolah',
      shots: shots(TEMPLE_ERA_MAP.givon.overviewCameraAmos, [0.24, highlight('givon', 'givon-altar')], [0.6, highlight('givon', 'givon-empty')]),
    },
    {
      era: 'bayis_rishon',
      lighting: 'midday',
      id: 'evolution_rishon',
      title: { en: 'Bayis Rishon: King Shlomo’s Beis HaMikdash', he: 'בית ראשון: בית המקדש של שלמה המלך' },
      full: {
        en: 'At last, a House that does not travel. David bought this mountain, the threshing floor of Aravnah, and prepared everything. His son Shlomo began to build in the fourth year of his reign, four hundred and eighty years after Yisrael left Mitzrayim. The stones came ready from the quarry, and no hammer or iron tool was heard in the House while it was built. Seven years later it was complete. It is sixty amos long, twenty wide and thirty high. Two copper pillars, Yachin and Boaz, stand at the front. In the court is the great Sea, a huge basin on twelve copper oxen. Inside, ten golden Menoros and ten golden tables stood beside the Menorah and the Shulchan of Moshe. The walls are covered with gold, over carvings of Keruvim, palms and flowers. In the Devir two tall Keruvim spread their wings over the Aron. When the Kohanim came out, the cloud filled the House, as it once filled the Mishkan. Shlomo prayed that Hashem would hear every prayer offered toward this place, even the prayer of a stranger from a distant land. The House stood for four hundred and ten years.',
        he: 'סוף סוף, בית שאינו נודד. דוד קנה את ההר הזה, גורן ארוונה, והכין את הכול. שלמה בנו התחיל לבנות בשנה הרביעית למלכותו, ארבע מאות ושמונים שנה אחרי שיצאו ישראל ממצרים. האבנים באו מוכנות מן המחצב, ומקבות וכל כלי ברזל לא נשמעו בבית בהיבנותו. אחרי שבע שנים נשלם. אורכו שישים אמה, רוחבו עשרים וגובהו שלושים. שני עמודי נחושת, יכין ובועז, עומדים מלפניו. בחצר ניצב הים, כיור עצום על שנים עשר בקר של נחושת. בפנים עמדו עשר מנורות זהב ועשרה שולחנות זהב לצד המנורה והשולחן של משה. הקירות מצופים זהב, על פיתוחי כרובים, תימורות וציצים. בדביר פורשים שני כרובים גבוהים את כנפיהם על הארון. כשיצאו הכהנים מילא הענן את הבית, כמו שמילא פעם את המשכן. שלמה התפלל שה׳ ישמע כל תפילה אל המקום הזה, גם תפילתו של נוכרי מארץ רחוקה. הבית עמד ארבע מאות ועשר שנים.',
      },
      simple: {
        en: 'King Shlomo built the first Beis HaMikdash, here in Yerushalayim. It took seven years. The stones were made ready far away, so it was quiet here, with no banging of iron tools. Can you see the two big copper pillars? They have names, Yachin and Boaz! Shlomo asked Hashem to listen to everyone who prays toward this place.',
        he: 'שלמה המלך בנה את בית המקדש הראשון, כאן בירושלים. זה לקח שבע שנים. את האבנים הכינו במקום רחוק, ולכן היה כאן שקט, בלי דפיקות של כלי ברזל. רואים את שני עמודי הנחושת הגדולים? יש להם שמות, יכין ובועז! שלמה ביקש מה׳ לשמוע כל מי שמתפלל אל המקום הזה.',
      },
      citation: {
        en: 'Melachim I 6–8 · Divrei HaYamim II 3:1, 4:7–8 · Menachos 98b–99a · Yoma 9a',
        he: 'מלכים א׳ פרקים ו׳–ח׳ · דברי הימים ב׳ ג׳, א׳; ד׳, ז׳–ח׳ · מנחות צ״ח ע״ב–צ״ט ע״א · יומא ט׳ ע״א',
      },
      sourceId: 'rishon_sanctuary_yatzia',
      shots: shots(
        TEMPLE_ERA_MAP.bayis_rishon.overviewCameraAmos,
        [0.36, highlight('bayis_rishon', 'rishon-yachin-boaz')],
        [0.5, highlight('bayis_rishon', 'rishon-heichal')],
        [0.66, highlight('bayis_rishon', 'rishon-cheruvim')],
      ),
    },
    {
      era: 'bayis_sheni_ezra',
      lighting: 'tamid_morning',
      id: 'evolution_ezra',
      title: { en: 'Bayis Sheni: The Return from Bavel', he: 'בית שני: שיבת ציון מבבל' },
      full: {
        en: 'The first House was burned, and Yisrael went into exile in Bavel. Seventy years of ruin passed. Then Koresh, king of Persia, let the people go home and build. Those who returned were few, and their neighbours were hostile. So they did the most urgent thing first. Before there was a House they built the altar on its place, and the fire of the daily offering burned again. Then they laid the foundation of the House. The young shouted for joy. The old, who had seen the first House, wept aloud. The verse says that no one could tell the sound of the joy from the sound of the weeping. Enemies stopped the work, and the prophets Chaggai and Zecharyah called on the people to begin again. The House was finished in Adar, in the sixth year of King Daryavesh. The decree of Koresh speaks of sixty amos in height, and it tells of courses of great stones with a course of timber. Inside, the Devir was empty. The Aron was no longer there, only the Even HaShtiyah, the foundation stone. It was a humbler House. But the lamps were lit, and Yisrael was home.',
        he: 'הבית הראשון נשרף, וישראל גלו לבבל. שבעים שנות חורבן עברו. אז הרשה כורש מלך פרס לעם לשוב ולבנות. השבים היו מעטים, ושכניהם היו עוינים. לכן עשו תחילה את הדחוף ביותר. עוד לפני שהיה בית בנו את המזבח על מכונתו, ואש התמיד בערה שוב. אחר כך הניחו את יסוד הבית. הצעירים הריעו בשמחה. הזקנים, שראו את הבית הראשון, בכו בקול גדול. הכתוב אומר שאין העם מכירים קול תרועת השמחה לקול בכי העם. אויבים עצרו את המלאכה, והנביאים חגי וזכריה קראו לעם להתחיל מחדש. הבית נשלם בחודש אדר, בשנה השישית לדריוש המלך. פקודת כורש מדברת על שישים אמה גובה, ועל נדבכים של אבן גדולה ונדבך של עץ. בפנים היה הדביר ריק. הארון לא היה שם עוד, אלא אבן השתייה בלבד. זה היה בית צנוע יותר. אבל הנרות דלקו, וישראל שבו הביתה.',
      },
      simple: {
        en: 'After seventy sad years, the Jewish people came home from Bavel. First of all they built the Mizbeach again. Then they started to build the second Beis HaMikdash. The young people shouted for joy. The old people cried, because they remembered the first one. It was not as grand as before. But the Menorah was shining again in Yerushalayim!',
        he: 'אחרי שבעים שנים עצובות חזר עם ישראל הביתה מבבל. קודם כול הם בנו שוב את המזבח. אחר כך התחילו לבנות את בית המקדש השני. הצעירים צעקו משמחה. הזקנים בכו, כי הם זכרו את הבית הראשון. הוא לא היה מפואר כמו קודם. אבל המנורה שוב האירה בירושלים!',
      },
      citation: {
        en: 'Ezra 1:1–4, 3:2–13, 5:1–2, 6:3–15 · Chaggai 1–2 · Mishnah Yoma 5:2',
        he: 'עזרא א׳, א׳–ד׳; ג׳, ב׳–י״ג; ה׳, א׳–ב׳; ו׳, ג׳–ט״ו · חגי פרקים א׳–ב׳ · משנה יומא ה׳, ב׳',
      },
      sourceId: 'ezra_foundation_tears_joy',
      shots: shots(
        TEMPLE_ERA_MAP.bayis_sheni_ezra.overviewCameraAmos,
        [0.2, highlight('bayis_sheni_ezra', 'ezra-altar')],
        [0.4, card('ezra_foundation_tears_joy')],
        [0.82, highlight('bayis_sheni_ezra', 'ezra-stone')],
      ),
    },
    {
      era: 'bayis_sheni',
      lighting: 'midday',
      id: 'evolution_herod',
      title: { en: 'Bayis Sheni after Herod: The House of Maseches Middos', he: 'בית שני אחרי הורדוס: הבית של מסכת מדות' },
      full: {
        en: 'Hundreds of years have passed, and the same House now looks like this. Herod was a harsh king, and he had put many of the Sages to death. Afterwards he asked Bava ben Buta, a Sage who was left, how he could make amends. The answer was that he had put out the light of the world, so let him go and work for the light of the world. And so he rebuilt the Beis HaMikdash. The front now rises one hundred amos. Its courses of coloured marble go in and out. The king wanted to cover them with gold, and the Sages told him to leave them, because they looked like the waves of the sea. Our Sages say: Whoever has not seen the building of Herod has never seen a beautiful building. This is the House that Maseches Middos measures for us, with its gates, its fifteen steps and its great altar. From all over the world people came up to it on the festivals. And yet the Devir was still empty. In all, the second House stood for four hundred and twenty years. Our Sages teach that it was destroyed because of baseless hatred. So we know what can help to bring it back.',
        he: 'מאות שנים עברו, ואותו הבית נראה עכשיו כך. הורדוס היה מלך אכזר, והוא הרג רבים מן החכמים. אחר כך שאל את בבא בן בוטא, חכם שנותר, מה תקנתו. התשובה הייתה: הוא כיבה אורו של עולם, ילך ויעסוק באורו של עולם. וכך בנה מחדש את בית המקדש. חזיתו מתנשאת עכשיו למאה אמה. נדבכי השיש הצבעוני יוצאים ונכנסים. המלך ביקש לצפותם בזהב, והחכמים אמרו לו להניח להם, כי הם נראים כגלי הים. חכמינו אומרים: מי שלא ראה בניין הורדוס, לא ראה בניין נאה מימיו. זה הבית שמסכת מדות מודדת לנו, על שעריו, חמש עשרה מעלותיו ומזבחו הגדול. מכל העולם עלו אליו לרגל. ובכל זאת עדיין היה הדביר ריק. בסך הכול עמד הבית השני ארבע מאות ועשרים שנה. חכמינו מלמדים שחרב בעוון שנאת חינם. כך אנו יודעים מה יכול לעזור להשיב אותו.',
      },
      simple: {
        en: 'King Herod rebuilt the second Beis HaMikdash and made it huge. Its marble stones looked like waves in the sea. Our Sages said it was the most beautiful building anyone could see! People came from all over the world. But it was destroyed, because people did not love each other. When we are kind to one another, we help to bring the Beis HaMikdash back.',
        he: 'המלך הורדוס בנה מחדש את בית המקדש השני, והבית היה ענק. אבני השיש שלו נראו כמו גלים בים. חכמינו אמרו שלא היה בניין יפה ממנו! אנשים באו מכל העולם. אבל הבית נחרב, כי אנשים לא אהבו זה את זה. כשאנחנו טובים זה לזה, אנחנו עוזרים להשיב את בית המקדש.',
      },
      citation: {
        en: 'Bava Basra 3b–4a · Sukkah 51b · Mishnah Middos 4:6–7 · Yoma 9a–b, 21b',
        he: 'בבא בתרא ג׳ ע״ב–ד׳ ע״א · סוכה נ״א ע״ב · משנה מדות ד׳, ו׳–ז׳ · יומא ט׳ ע״א–ע״ב, כ״א ע״ב',
      },
      sourceId: 'herod_vs_ezra_renovation',
      shots: shots(
        TEMPLE_ERA_MAP.bayis_sheni.overviewCameraAmos,
        [0.34, ULAM_FACADE_WIDE],
        [0.62, highlight('bayis_sheni', 'sheni-nikanor')],
        [0.8, highlight('bayis_sheni', 'sheni-lion')],
      ),
    },
    {
      ...SHLISHI,
      lighting: 'tamid_morning',
      id: 'evolution_shlishi',
      title: { en: 'Bayis Shlishi: The Future Beis HaMikdash', he: 'בית שלישי: בית המקדש העתיד' },
      full: {
        en: 'Our last stop has not happened yet. This is the House that Yechezkel saw in Bavel, while the first one lay in ruins. Every gate and every court has its measure, and the man with the reed told him to make it all known to Yisrael. The Mishkan is here, in the same court, Kodesh and Kodesh HaKodashim. The stone of Shiloh is here, and the two pillars of Shlomo, and the waves of marble that the Sages loved. The Aron is in its place again. The Rambam writes that King Moshiach will build the Beis HaMikdash and gather the scattered of Yisrael. Rashi writes that it will be revealed already built, and will come from Heaven. Later teachers explain how both words can be true. The prophet Yeshayahu says that this House will be called a house of prayer for all the nations. Six sanctuaries, one road, one promise. In the wilderness Hashem said: I will dwell among them. To Yechezkel He said: I will dwell there among the Children of Yisrael forever. May it be rebuilt speedily, in our days.',
        he: 'התחנה האחרונה שלנו עדיין לא הייתה. זה הבית שראה יחזקאל בבבל, כשהבית הראשון עמד בחורבנו. לכל שער ולכל חצר יש מידה, והאיש עם הקנה אמר לו להגיד את הכול לבית ישראל. המשכן נמצא כאן, באותה תבנית של חצר, קודש וקודש הקדשים. האבן של שילה נמצאת כאן, ושני העמודים של שלמה, וגלי השיש שאהבו החכמים. הארון שוב במקומו. הרמב״ם כותב שהמלך המשיח יבנה את המקדש ויקבץ נידחי ישראל. רש״י כותב שהמקדש ייגלה בנוי ומשוכלל, ויבוא מן השמיים. מורי הדורות ביארו כיצד שני הדברים אמת. ישעיהו הנביא אומר שהבית הזה ייקרא בית תפילה לכל העמים. שישה מקדשים, דרך אחת, הבטחה אחת. במדבר אמר ה׳: ושכנתי בתוכם. ליחזקאל אמר: אשר אשכון שם בתוך בני ישראל לעולם. יהי רצון שייבנה במהרה בימינו.',
      },
      simple: {
        en: 'This is the Beis HaMikdash of the future! The prophet Yechezkel saw it in a vision. It has something from every stop on our trip. It has a holy court like the Mishkan, stone walls like Shiloh, and two tall pillars like King Shlomo’s House. People from all the nations will come here to pray. We ask Hashem every day: Please build it soon!',
        he: 'זה בית המקדש של העתיד! יחזקאל הנביא ראה אותו בחזון. יש בו משהו מכל תחנה במסע שלנו. יש בו חצר קדושה כמו במשכן, קירות אבן כמו בשילה, ושני עמודים גבוהים כמו בבית של שלמה המלך. אנשים מכל העמים יבואו לכאן להתפלל. בכל יום אנחנו מבקשים מה׳: בנה אותו בקרוב!',
      },
      citation: {
        en: 'Yechezkel 40–48 · Yeshayahu 56:7 · Melachim UMilchamos 11:1 · Rashi, Sukkah 41a · Likkutei Sichos 11, 18',
        he: 'יחזקאל פרקים מ׳–מ״ח · ישעיהו נ״ו, ז׳ · הלכות מלכים ומלחמות י״א, א׳ · רש״י סוכה מ״א ע״א · ליקוטי שיחות י״א, י״ח',
      },
      sourceId: 'har_habayis',
      shots: shots(
        TEMPLE_ERA_MAP.bayis_shlishi.overviewCameraAmos,
        [0.22, card('sanctuary_facade')],
        [0.4, card('kodesh_hakodashim')],
        [0.66, highlight('bayis_shlishi', 'shlishi-skyline')],
      ),
    },
  ],
};

// ---------------------------------------------------------------------------
// Continuous Guided Documentary Films ("Watch the Movie" Cinema Mode)
// ---------------------------------------------------------------------------

/** Golden sunset panorama sweeping high across Har HaBayis & Jerusalem for the Express Documentary finale. */
const SHENI_PANORAMA_FINALE: EraCamera = { pos: [265, 118, 220], target: [-62, 26, 0], fov: 56 };
/** Golden dusk glow inside Ezras Nashim looking up at the 15 semicircular steps & Nikanor Gate. */
const SIMCHAS_NASHIM_TWILIGHT: EraCamera = { pos: [116, 26, 46], target: [42, 16, 0], fov: 56 };

const MOVIE_EXPRESS: DocumentaryMovie = {
  id: 'movie_express',
  kind: 'movie',
  approxMinutes: 3,
  title: { en: 'Express Documentary', he: 'סרט תיעודי קצר' },
  subtitle: {
    en: 'Continuous sweeping highlights from Har HaBayis to Kodesh HaKodashim and a panoramic finale.',
    he: 'מסע קולנועי רציף מהר הבית אל קודש הקדשים ועד מבט פנורמי חותם.',
  },
  stops: [
    {
      ...SHENI,
      lighting: 'tamid_morning',
      id: 'mexp_har_habayis',
      title: { en: 'Har HaBayis & the Royal Stoa', he: 'הר הבית והסטיו המלכותי' },
      full: {
        en: 'Welcome to Har HaBayis in Yerushalayim. Rising above the southern steps stands the Royal Stoa with its rows of Corinthian columns and carved cedar coffers, opening onto the vast stone precinct surrounding the sacred Mount.',
        he: 'ברוכים הבאים אל הר הבית בירושלים. מעל המעלות הדרומיות מתנשא הסטיו המלכותי על שורות עמודיו הקורינתיים ותקרת הארז השקועה, ונפתח אל רחבת האבן המקיפה את הר הקודש.',
      },
      simple: {
        en: 'Welcome to Har HaBayis in Yerushalayim! Walk with us from the grand southern portico right toward the Beis HaMikdash.',
        he: 'ברוכים הבאים אל הר הבית בירושלים! בואו נצעד מן הסטיו הדרומי המפואר אל לב בית המקדש.',
      },
      citation: {
        en: 'Mishnah Middos 2:1–2 · Beis HaBechirah 5:1',
        he: 'משנה מדות ב׳, א׳–ב׳ · הלכות בית הבחירה ה׳, א׳',
      },
      sourceId: 'har_habayis',
      shots: shots(
        TEMPLE_ERA_MAP.bayis_sheni.overviewCameraAmos,
        [0.52, highlight('bayis_sheni', 'sheni-stoa')],
      ),
    },
    {
      ...SHENI,
      id: 'mexp_ezras_nashim',
      title: { en: 'Ezras Nashim', he: 'עזרת נשים' },
      full: {
        en: 'Beyond the Soreg lattice and twelve steps lies Ezras Nashim, one hundred and thirty-five amos square, framed by four open corner chambers—including Lishkas HaEtzim, where Kohanim inspect altar firewood log by log.',
        he: 'מעבר לסורג ושתים עשרה המעלות נפתחת עזרת נשים, מאה שלושים וחמש אמה על מאה שלושים וחמש אמה, וארבע לשכות פתוחות בפינותיה — ובהן לשכת העצים שבה הכהנים בודקים את עצי המערכה.',
      },
      simple: {
        en: 'This great open square is Ezras Nashim, surrounded by four corner rooms and balconies overlooking the court.',
        he: 'הרחבה הגדולה הזאת היא עזרת נשים, ובה ארבע לשכות פינה וגזוזטרה סביב.',
      },
      citation: {
        en: 'Mishnah Middos 2:3, 2:5 · Beis HaBechirah 5:7–9',
        he: 'משנה מדות ב׳, ג׳, ה׳ · הלכות בית הבחירה ה׳, ז׳–ט׳',
      },
      sourceId: 'sheni_ezras_nashim',
      shots: shots(
        highlight('bayis_sheni', 'sheni-soreg'),
        [0.48, highlight('bayis_sheni', 'sheni-nashim')],
      ),
    },
    {
      ...SHENI,
      id: 'mexp_nikanor',
      title: { en: 'The Fifteen Steps & Nikanor Gate', he: 'חמש עשרה המעלות ושער ניקנור' },
      full: {
        en: 'Fifteen semicircular steps ascend like half a threshing floor to the gleaming Corinthian-bronze doors of Nikanor Gate, where the Levi’im stood with harps, lyres, and song corresponding to the fifteen Shir HaMa’alos.',
        he: 'חמש עשרה מעלות מעוגלות כחצי גורן עגולה עולות אל דלתות הנחושת המבהיקות של שער ניקנור, ששם עמדו הלויים בכינורות, בנבלים ובשירה כנגד חמש עשרה שיר המעלות.',
      },
      simple: {
        en: 'Fifteen curved steps lead up to Nikanor’s shining bronze doors, where the Levi’im sang and played music.',
        he: 'חמש עשרה מדרגות מעוגלות עולות אל דלתות הנחושת של שער ניקנור, שם ניגנו ושרו הלויים.',
      },
      citation: {
        en: 'Mishnah Middos 2:5–6 · Yoma 38a',
        he: 'משנה מדות ב׳, ה׳–ו׳ · יומא ל״ח ע״א',
      },
      sourceId: 'sheni_nikanor_fifteen_steps',
      shots: shots(
        NIKANOR_LEVELS,
        [0.52, highlight('bayis_sheni', 'sheni-nikanor')],
      ),
    },
    {
      ...SHENI,
      id: 'mexp_mizbeach',
      title: { en: 'Mizbeach HaOlah', he: 'מזבח העולה' },
      full: {
        en: 'In the heart of the Azarah rises the great outer altar of unhewn whitewashed stone, thirty-two amos across, approached by its flush southern ramp with the perpetual pyre burning skyward and the bronze Kiyor gleaming beside it.',
        he: 'בלב העזרה מתנשא מזבח העולה מאבנים שלמות ומסוידות, שלושים ושתיים אמה רוחבו, וכבש חלק עולה אליו מדרום כשאש התמיד בוערת בראשו והכיור מבהיק לצידו.',
      },
      simple: {
        en: 'Here stands the huge white Mizbeach made of whole stones untouched by iron, with its ramp and burning fire.',
        he: 'כאן ניצב המזבח הלבן הגדול מאבנים שלמות בלי ברזל, עם הכבש והאש הדולקת.',
      },
      citation: {
        en: 'Shemos 20:22–23 · Mishnah Middos 3:1–6',
        he: 'שמות כ׳, כ״ב–כ״ג · משנה מדות ג׳, א׳–ו׳',
      },
      sourceId: 'mizbeach_haolah',
      vesselId: 'mizbeach_haolah',
      shots: shots(
        highlight('bayis_sheni', 'sheni-azarah'),
        [0.55, highlight('bayis_sheni', 'sheni-kiyor')],
      ),
    },
    {
      ...SHENI,
      id: 'mexp_ulam',
      title: { en: 'The Monumental Ulam', he: 'חזית האולם המפוארת' },
      full: {
        en: 'Twelve broad steps climb to the hundred-amah marble facade of the Ulam. Five graduated beams crown its towering forty-amah portal, while golden grape clusters shimmer over the Sanctuary doorway.',
        he: 'שתים עשרה מעלות עולות אל חזית השיש בת מאה האמה של האולם. חמש מלתראות מכתירות את פתחו הגבוה ארבעים אמה, ואשכולות גפן של זהב נוצצים מעל פתח ההיכל.',
      },
      simple: {
        en: 'Twelve steps lead up to the grand forty-amah doorway crowned with carved beams and a golden vine.',
        he: 'שתים עשרה מעלות עולות אל הפתח הגבוה ארבעים אמה, מעוטר במלתראות ובגפן של זהב.',
      },
      citation: {
        en: 'Mishnah Middos 3:6–8, 4:6–7',
        he: 'משנה מדות ג׳, ו׳–ח׳; ד׳, ו׳–ז׳',
      },
      sourceId: 'ulam',
      shots: shots(
        ULAM_FACADE_WIDE,
        [0.55, highlight('bayis_sheni', 'sheni-facade')],
      ),
    },
    {
      ...SHENI,
      id: 'mexp_heichal',
      title: { en: 'Inside the Golden Heichal', he: 'בתוך ההיכל המצופה זהב' },
      full: {
        en: 'Sunlight slants through the portal into the gilded Heichal. South stands the seven-branched golden Menorah, north stands the Shulchan of the twelve Lechem HaPanim, and between them fragrant Ketores rises from the golden incense altar.',
        he: 'קרני השמש חודרות אל ההיכל המצופה זהב. בדרום עומדת מנורת הזהב בעלת שבעת הנרות, בצפון השולחן ושתים עשרה חלות לחם הפנים, וביניהם עולה קטורת ריחנית מעל מזבח הזהב.',
      },
      simple: {
        en: 'Step inside the shining golden Heichal to see the Menorah, the Shulchan of bread, and the golden incense altar.',
        he: 'היכנסו אל ההיכל המוזהב וראו את המנורה, את השולחן עם הלחם ואת מזבח הקטורת.',
      },
      citation: {
        en: 'Mishnah Tamid 3:8–9 · Yoma 33b · Beis HaBechirah 3:1–16',
        he: 'משנה תמיד ג׳, ח׳–ט׳ · יומא ל״ג ע״ב · הלכות בית הבחירה ג׳, א׳–ט״ז',
      },
      sourceId: 'heichal',
      vesselId: 'menorah',
      shots: shots(
        highlight('bayis_sheni', 'sheni-heichal'),
        [0.55, highlight('bayis_sheni', 'sheni-amah-traksin')],
      ),
    },
    {
      ...SHENI,
      id: 'mexp_devir',
      title: { en: 'Kodesh HaKodashim', he: 'קודש הקדשים' },
      full: {
        en: 'Beyond the opposite-folded double Parochos of Amah Traksin lies the silent twenty-by-twenty-amah Devir. In the Second Beis HaMikdash only the Even HaShtiyah rose three fingerbreadths from the golden floor, visited once a year by the Kohen Gadol on Yom Kippur.',
        he: 'מעבר לשתי הפרוכות של אמה טרקסין שוכן הדביר הדומם, עשרים על עשרים אמה. בבית שני ניצבה בו אבן השתייה בלבד, שלוש אצבעות מעל רצפת הזהב, ואליה נכנס הכהן הגדול אחת בשנה ביום הכיפורים.',
      },
      simple: {
        en: 'Behind the two curtains is the holiest room of all, where the Foundation Stone rested in stillness.',
        he: 'מאחורי שתי הפרוכות נמצא החדר הקדוש ביותר, ובו אבן השתייה בדממה.',
      },
      citation: {
        en: 'Mishnah Yoma 5:1–2 · Beis HaBechirah 4:1–2',
        he: 'משנה יומא ה׳, א׳–ב׳ · הלכות בית הבחירה ד׳, א׳–ב׳',
      },
      sourceId: 'sheni_empty_devir',
      shots: shots(
        highlight('bayis_sheni', 'sheni-kodesh-hakodashim'),
      ),
    },
    {
      ...SHENI,
      lighting: 'twilight',
      id: 'mexp_finale',
      title: { en: 'Jerusalem at Twilight · Panoramic Finale', he: 'ירושלים בין הערביים · מבט חותם' },
      full: {
        en: 'As twilight warms the hills of Yerushalayim, the limestone courts and golden facade glow above the Kidron and Tyropoeon valleys. May we merit to see the House rebuilt speedily in our days.',
        he: 'עם דמדומי הערב מעל הרי ירושלים זוהרים העזרות והחזית המוזהבת מעל גיאיות קדרון והגיא. יהי רצון שנזכה לראות את הבית בבניינו במהרה בימינו.',
      },
      simple: {
        en: 'Look out over Yerushalayim in the warm evening glow. We pray to see the Beis HaMikdash rebuilt very soon!',
        he: 'הביטו על ירושלים באור הערב החמים. אנו מתפללים לראות את בית המקדש בנוי במהרה בימינו!',
      },
      citation: {
        en: 'Tehillim 122:1–9 · Yechezkel 43:7',
        he: 'תהלים קכ״ב, א׳–ט׳ · יחזקאל מ״ג, ז׳',
      },
      sourceId: 'har_habayis',
      shots: shots(
        highlight('bayis_sheni', 'sheni-lion'),
        [0.45, SHENI_PANORAMA_FINALE],
      ),
    },
  ],
};

const MOVIE_SEVEN_SANCTUARIES: DocumentaryMovie = {
  id: 'movie_seven_sanctuaries',
  kind: 'movie',
  approxMinutes: 3,
  title: { en: 'Seven Sanctuaries Through History', he: 'שבעה מקדשים לאורך הדורות' },
  subtitle: {
    en: 'A continuous chronological documentary across all seven sanctuaries from Sinai to the prophetic future.',
    he: 'סרט תיעודי כרונולוגי רציף על פני שבעת המקדשים, ממדבר סיני ועד חזון העתיד.',
  },
  stops: [
    {
      era: 'mishkan',
      lighting: 'tamid_morning',
      id: 'm7_mishkan',
      title: { en: 'The Mishkan in the Wilderness', he: 'המשכן במדבר סיני' },
      full: {
        en: 'Our story opens at the foot of Mount Sinai with the Mishkan. Surrounded by a linen courtyard of one hundred by fifty amos, forty-eight gilded acacia boards stood under woven four-yarn tapestries and goat-hair curtains. Here the Aron, Menorah, Shulchan, and altars traveled at the center of the twelve tribes, guided by the pillar of cloud by day and fire by night.',
        he: 'מסענו נפתח לרגלי הר סיני במשכן במדבר. בתוך חצר קלעים של מאה על חמישים אמה עמדו ארבעים ושמונה קרשי שיטים מצופים זהב תחת יריעות המשכן ויריעות העזים. כאן שכן הארון עם המנורה, השולחן והמזבחות בלב מחנה שנים עשר השבטים, בהנהגת עמוד הענן יומם ועמוד האש לילה.',
      },
      simple: {
        en: 'First came the Mishkan in the desert—a traveling sanctuary of gold-covered boards and woven curtains right in the middle of the Jewish camp.',
        he: 'תחילה היה המשכן במדבר — מקדש נייד מקרשים מצופי זהב ויריעות ארוגות בלב מחנה ישראל.',
      },
      citation: {
        en: 'Shemos 25:8, 26–27, 40:34–38',
        he: 'שמות כ״ה, ח׳; פרקים כ״ו–כ״ז; מ׳, ל״ד–ל״ח',
      },
      sourceId: 'mishkan_kerashim_coverings',
      shots: shots(
        TEMPLE_ERA_MAP.mishkan.overviewCameraAmos,
        [0.42, highlight('mishkan', 'mishkan-kodesh')],
        [0.72, highlight('mishkan', 'mishkan-aron')],
      ),
    },
    {
      era: 'shiloh',
      lighting: 'midday',
      id: 'm7_shiloh',
      title: { en: 'Mishkan Shiloh', he: 'משכן שילה' },
      full: {
        en: 'After entering Eretz Yisrael, the Sanctuary rested for three hundred and sixty-nine years in the hills of Shiloh. Solid stone walls replaced the desert boards below while the sacred woven curtains still formed its roof above. At its doorpost sat Eli the Kohen, and here Chanah poured out her silent prayer that taught all generations how to speak to Hashem.',
        he: 'לאחר הכניסה לארץ ישראל שכן המקדש שלוש מאות שישים ותשע שנים בהרי שילה. אבנים בנויות החליפו את הקרשים מלמטה בעוד היריעות הקדושות שימשו תקרה מלמעלה. על מזוזת ההיכל ישב עלי הכהן, וכאן שפכה חנה את תפילתה השקטה שלימדה את הדורות כיצד מתפללים לפני ה׳.',
      },
      simple: {
        en: 'In Shiloh, stone walls held up the Mishkan’s woven curtains for three hundred and sixty-nine years, and Chanah prayed here for her son Shmuel.',
        he: 'בשילה עמדו קירות אבן מתחת ליריעות המשכן במשך שלוש מאות שישים ותשע שנים, וכאן התפללה חנה.',
      },
      citation: {
        en: 'Shmuel I 1:9–17 · Mishnah Zevachim 14:6 · Zevachim 118b',
        he: 'שמואל א׳ א׳, ט׳–י״ז · משנה זבחים י״ד, ו׳ · זבחים קי״ח ע״ב',
      },
      sourceId: 'shiloh_stone_walls_curtains',
      shots: shots(
        TEMPLE_ERA_MAP.shiloh.overviewCameraAmos,
        [0.45, highlight('shiloh', 'shiloh-doorpost')],
        [0.74, highlight('shiloh', 'shiloh-vessels')],
      ),
    },
    {
      era: 'givon',
      lighting: 'midday',
      id: 'm7_givon',
      title: { en: 'The Great Bamah at Givon', he: 'הבמה הגדולה בגבעון' },
      full: {
        en: 'Between Shiloh and Yerushalayim stood the Great Bamah of Nov and Givon. Moshe’s Tent and copper altar stood upon the limestone ridge under Tzadok the Kohen, while the Aron rested in Ir David. Here young King Shlomo offered a thousand elevation offerings and asked Hashem not for riches or conquest, but for a listening heart of wisdom.',
        he: 'בין שילה לירושלים עמדה הבמה הגדולה בנוב ובגבעון. אהל מועד ומזבח הנחושת של משה ניצבו על הרמה בהנהגת צדוק הכהן, בעוד הארון שכן בעיר דוד. כאן העלה שלמה המלך אלף עולות וביקש מה׳ לב שומע וחכמה לשפוט את עמו.',
      },
      simple: {
        en: 'At Givon stood Moshe’s Tent and bronze altar. Here King Shlomo asked Hashem for wisdom to lead the people well.',
        he: 'בגבעון עמדו אהל מועד ומזבח הנחושת, וכאן ביקש שלמה המלך מה׳ חכמה.',
      },
      citation: {
        en: 'Melachim I 3:4–12 · Divrei HaYamim II 1:3–6 · Zevachim 118b',
        he: 'מלכים א׳ ג׳, ד׳–י״ב · דברי הימים ב׳ א׳, ג׳–ו׳ · זבחים קי״ח ע״ב',
      },
      sourceId: 'givon_bamah_gedolah',
      shots: shots(
        TEMPLE_ERA_MAP.givon.overviewCameraAmos,
        [0.46, highlight('givon', 'givon-altar')],
        [0.76, highlight('givon', 'givon-empty')],
      ),
    },
    {
      era: 'bayis_rishon',
      lighting: 'midday',
      id: 'm7_rishon',
      title: { en: 'Bayis Rishon of King Shlomo', he: 'בית ראשון שבנה שלמה המלך' },
      full: {
        en: 'On Mount Moriah, King Shlomo built the permanent House in seven quiet years without the sound of iron tools. Flanking copper pillars Yachin and Boaz framed the porch; ten new golden Menoros and ten golden Shulchanos joined those of Moshe inside the carved gold-plated Heichal, lit through splayed Shkufim Atumim windows, while ten-amah olivewood Cheruvim sheltered the Aron in the Devir.',
        he: 'על הר המוריה בנה שלמה המלך את הבית הקבוע בשבע שנות שקט בלא קול כלי ברזל. עמודי הנחושת יכין ובועז עיטרו את הפתח; עשר מנורות זהב ועשרה שולחנות זהב הצטרפו לכלי משה בהיכל המוזהב המואר בחלונות שקופים אטומים, ושני כרובי עץ שמן בני עשר אמות פרשו כנפיהם על הארון בדביר.',
      },
      simple: {
        en: 'King Shlomo built the First Beis HaMikdash in Yerushalayim with copper pillars Yachin and Boaz, golden carved walls, and giant golden Cheruvim.',
        he: 'שלמה המלך בנה בירושלים את הבית הראשון, עם יכין ובועז, קירות זהב וכרובים גדולים.',
      },
      citation: {
        en: 'Melachim I 6–8 · Divrei HaYamim II 3–4 · Menachos 98b–99a',
        he: 'מלכים א׳ פרקים ו׳–ח׳ · דברי הימים ב׳ פרקים ג׳–ד׳ · מנחות צ״ח ע״ב–צ״ט ע״א',
      },
      sourceId: 'rishon_sanctuary_yatzia',
      shots: shots(
        TEMPLE_ERA_MAP.bayis_rishon.overviewCameraAmos,
        [0.36, highlight('bayis_rishon', 'rishon-yachin-boaz')],
        [0.62, highlight('bayis_rishon', 'rishon-heichal')],
        [0.82, highlight('bayis_rishon', 'rishon-cheruvim')],
      ),
    },
    {
      era: 'bayis_sheni_ezra',
      lighting: 'tamid_morning',
      id: 'm7_ezra',
      title: { en: 'Ezra & the Return from Bavel', he: 'בית שני בימי עזרא ושיבת ציון' },
      full: {
        en: 'Fifty-two years after the destruction, upon Cyrus’s proclamation, the returning exiles rebuilt the altar first and laid the foundations of the Second House amid mingled tears of elders and shouts of youth. Encouraged by Chaggai and Zecharyah, they completed the sixty-amah House of stone and cedar timber courses seventy years after destruction, lighting the Menorah anew even as the Devir held only the Even HaShtiyah.',
        he: 'חמישים ושתיים שנה לאחר החורבן, בעקבות הכרזת כורש, הקימו שבי ציון תחילה את המזבח וייסדו את הבית השני בקול בכי הזקנים ותרועת הצעירים. בעידוד חגי וזכריה השלימו שבעים שנה לחורבן בית בן שישים אמה מאבן ונדבכי עץ, והמנורה שבה להאיר אף שהדביר נותר ריק זולת אבן השתייה.',
      },
      simple: {
        en: 'Returning from Bavel upon Cyrus’s proclamation, the Jewish people rebuilt the altar first and completed a simpler Second House seventy years after destruction, where the Menorah shone once again.',
        he: 'בשובם מבבל בעקבות הכרזת כורש בנו ישראל תחילה את המזבח, ושבעים שנה לחורבן השלימו את הבית השני והמנורה שבה להאיר.',
      },
      citation: {
        en: 'Ezra 3:2–13, 6:3–15 · Chaggai 1–2 · Mishnah Yoma 5:2',
        he: 'עזרא ג׳, ב׳–י״ג; ו׳, ג׳–ט״ו · חגי א׳–ב׳ · משנה יומא ה׳, ב׳',
      },
      sourceId: 'ezra_foundation_tears_joy',
      shots: shots(
        TEMPLE_ERA_MAP.bayis_sheni_ezra.overviewCameraAmos,
        [0.45, highlight('bayis_sheni_ezra', 'ezra-altar')],
        [0.75, highlight('bayis_sheni_ezra', 'ezra-stone')],
      ),
    },
    {
      era: 'bayis_sheni',
      lighting: 'midday',
      id: 'm7_sheni',
      title: { en: 'Herod’s Renovation & Maseches Middos', he: 'בניין הורדוס ומסכת מדות' },
      full: {
        en: 'Guided by Bava ben Buta, Herod expanded the Mount and rebuilt the Sanctuary to a hundred amos in undulating courses of coloured marble that resembled sea waves. Our Sages declared that one who never saw this building never saw true architectural splendour—framed by the Royal Stoa, Ezras Nashim, Nikanor’s fifteen steps, and the courts measured in Maseches Middos.',
        he: 'בעצת בבא בן בוטא הרחיב הורדוס את ההר ובנה את ההיכל לגובה מאה אמה בנדבכי שיש צבעוני כגלי הים. חז״ל אמרו שמי שלא ראה בניין הורדוס לא ראה בניין נאה מימיו — עם הסטיו המלכותי, עזרת נשים, חמש עשרה המעלות והעזרות של מסכת מדות.',
      },
      simple: {
        en: 'Herod rebuilt the Second Beis HaMikdash in shimmering sea-wave marble and giant colonnades, welcoming pilgrims from everywhere.',
        he: 'הורדוס בנה מחדש את בית שני בשיש נוצץ כגלי הים ובאכסדראות עצומות, ועולי רגל נהרו אליו מכל העולם.',
      },
      citation: {
        en: 'Bava Basra 3b–4a · Sukkah 51b · Mishnah Middos 4:6–7',
        he: 'בבא בתרא ג׳ ע״ב–ד׳ ע״א · סוכה נ״א ע״ב · משנה מדות ד׳, ו׳–ז׳',
      },
      sourceId: 'herod_vs_ezra_renovation',
      shots: shots(
        TEMPLE_ERA_MAP.bayis_sheni.overviewCameraAmos,
        [0.36, ULAM_FACADE_WIDE],
        [0.68, highlight('bayis_sheni', 'sheni-nikanor')],
      ),
    },
    {
      ...SHLISHI,
      lighting: 'tamid_morning',
      id: 'm7_shlishi',
      title: { en: 'Bayis Shlishi of Yechezkel', he: 'בית שלישי בחזון יחזקאל' },
      full: {
        en: 'Our journey culminates in the promised Third Beis HaMikdash shown to Yechezkel: symmetrical monumental gates, elevated courts, the living spring issuing from beneath the threshold, and the Aron HaBris restored to Kodesh HaKodashim—a House of prayer for all nations, where Hashem promises to dwell among Israel forever.',
        he: 'מסענו נחתם בבית המקדש השלישי העתיד שנגלה ליחזקאל: שערים מפוארים, עזרות סדורות, מעיין המים היוצא מתחת מפתן הבית, וארון הברית השב אל קודש הקדשים — בית תפילה לכל העמים שבו ישכון ה׳ בתוך בני ישראל לעולם.',
      },
      simple: {
        en: 'Last is the future Third Beis HaMikdash seen by Yechezkel, with the Aron back in place and a House of prayer for the whole world.',
        he: 'ולבסוף בית המקדש השלישי של העתיד בחזון יחזקאל, עם הארון במקומו ובית תפילה לכל העמים.',
      },
      citation: {
        en: 'Yechezkel 40–48 · Yeshayahu 56:7 · Beis HaBechirah 1:4',
        he: 'יחזקאל פרקים מ׳–מ״ח · ישעיהו נ״ו, ז׳ · הלכות בית הבחירה א׳, ד׳',
      },
      sourceId: 'har_habayis',
      shots: shots(
        TEMPLE_ERA_MAP.bayis_shlishi.overviewCameraAmos,
        [0.36, card('sanctuary_facade')],
        [0.64, ARON_IN_DEVIR],
        [0.84, highlight('bayis_shlishi', 'shlishi-skyline')],
      ),
    },
  ],
};

const MOVIE_AVODAH_YOMTOV: DocumentaryMovie = {
  id: 'movie_avodah_yomtov',
  kind: 'movie',
  approxMinutes: 2,
  title: { en: 'Daily Avodah & Yom Tov', he: 'סדר העבודה ומועדי השנה' },
  subtitle: {
    en: 'From the morning Tamid and Birkas Kohanim to Simchas Beis HaSho’evah and Yom Kippur.',
    he: 'מתמיד של שחר וברכת כהנים ועד שמחת בית השואבה ועבודת יום הכיפורים.',
  },
  stops: [
    {
      ...service('tamid', 'daily_morning_tamid_slaughter', [0.58, card('mizbeach_haolah')]),
      id: 'may_tamid',
      title: { en: 'Sunrise · The Morning Tamid', he: 'עלות השחר · תמיד של שחר' },
      full: {
        en: 'As dawn illuminates the eastern horizon toward Chevron, the lookout cries Barkai! The massive Heichal doors swing wide with a sound heard as far as Yericho, and the morning Tamid lamb is offered north of the altar on behalf of all Israel—funded equally by every person’s half-shekel.',
        he: 'כשהאור מאיר את כל פני המזרח עד חברון קורא הצופה: ברקאי! שערי ההיכל הגדולים נפתחים בקול הנשמע עד יריחו, ותמיד של שחר קרב בצפון המזבח בעד כלל ישראל, מתרומת מחצית השקל של כל איש ואיש.',
      },
      simple: {
        en: 'At sunrise the great doors open and the Kohanim offer the morning Tamid lamb, shared by every single Jewish person.',
        he: 'בזריחת השמש נפתחים השערים הגדולים והכהנים מקריבים את תמיד של שחר בעד כל עם ישראל.',
      },
      citation: {
        en: 'Bamidbar 28:1–8 · Mishnah Tamid 3:2, 3:7–4:1',
        he: 'במדבר כ״ח, א׳–ח׳ · משנה תמיד ג׳, ב׳, ז׳–ד׳, א׳',
      },
      sourceId: 'beis_hamitbachayim',
    },
    {
      ...service('tamid', 'daily_birkas_kohanim_shir', [0.55, highlight('bayis_shlishi', 'shlishi-ulam')]),
      id: 'may_birkas',
      title: { en: 'Birkas Kohanim & Song of the Day', he: 'ברכת כהנים ושיר של יום' },
      full: {
        en: 'After the Ketores cloud rises inside the Heichal, the Kohanim gather upon the twelve Ulam steps and raise their hands to bless Israel as one unified blessing. Silver trumpets sound, wine libations pour upon the altar, and the Levi’im lift their voices in the psalm of the day while the entire court bows in reverence.',
        he: 'לאחר עליית ענן הקטורת בהיכל נעמדים הכהנים על מעלות האולם ונושאים כפיהם לברך את ישראל בברכה אחת. חצוצרות הכסף תוקעות, היין מתנסך על המזבח, והלויים פוצחים בשיר של יום כשהקהל כולו משתחווה ביראת כבוד.',
      },
      simple: {
        en: 'The Kohanim lift their hands on the steps to bless everyone, silver trumpets ring out, and the Levi’im sing the song of the day.',
        he: 'הכהנים מרימים ידיהם על המעלות לברך את העם, החצוצרות תוקעות והלויים שרים את שיר של יום.',
      },
      citation: {
        en: 'Bamidbar 6:22–27 · Mishnah Tamid 7:2–4',
        he: 'במדבר ו׳, כ״ב–כ״ז · משנה תמיד ז׳, ב׳–ד׳',
      },
      sourceId: 'leviim_choir',
    },
    {
      ...SHENI,
      lighting: 'twilight',
      id: 'may_simchas',
      title: { en: 'Sukkos Night · Simchas Beis HaSho’evah', he: 'לילי סוכות · שמחת בית השואבה' },
      full: {
        en: 'On the nights of Sukkos, Ezras Nashim blazed with four towering golden lampstands whose light illuminated every courtyard in Yerushalayim. Sages and pious elders danced with flaming torches while countless Levi’im played harps, flutes, and cymbals on the fifteen steps until dawn broke for the water drawing from the Shiloach.',
        he: 'בלילי חג הסוכות בערה עזרת נשים מאור ארבע מנורות זהב אדירות שהאירו כל חצר בירושלים. חסידים ואנשי מעשה רקדו באבוקות של אור, ולויים לאין מספר ניגנו בכינורות, בחלילים ובמצלתיים על חמש עשרה המעלות עד ניסוך המים מן השילוח.',
      },
      simple: {
        en: 'On Sukkos nights giant golden lamps lit up all of Yerushalayim while elders danced with torches and Levi’im filled the night with music.',
        he: 'בלילות סוכות האירו מנורות זהב ענקיות את כל ירושלים, וחכמים רקדו באבוקות לצלילי שירת הלויים.',
      },
      citation: {
        en: 'Mishnah Sukkah 5:1–4 · Sukkah 51a–53a',
        he: 'משנה סוכה ה׳, א׳–ד׳ · סוכה נ״א ע״א–נ״ג ע״א',
      },
      sourceId: 'sheni_nikanor_fifteen_steps',
      sequence: { id: 'sukkos', stage: 'sukkos_torch_dance' },
      shots: shots(
        SIMCHAS_NASHIM_TWILIGHT,
        [0.52, { pos: [148, 36, 48], target: [86, 26, 0], fov: 62 }],
      ),
    },
    {
      era: 'bayis_sheni',
      lighting: 'midday',
      id: 'may_yom_kippur',
      title: { en: 'Yom Kippur · Entering Kodesh HaKodashim', he: 'יום הכיפורים · עבודת לפנים ולפנים' },
      full: {
        en: 'On the holiest day of the year, dressed in pure white linen Bigdei Lavan, the Kohen Gadol walks alone through the silent Heichal and between the double curtains of Amah Traksin. Carrying glowing coals and finely ground Ketores, he fills Kodesh HaKodashim with a cloud of fragrant smoke over the Even HaShtiyah and emerges with a brief prayer for peace, abundance, and atonement for all Israel.',
        he: 'ביום הקדוש בשנה, עטוי בגדי לבן טהורים, צועד הכהן הגדול לבדו בהיכל הדומם ובין שתי הפרוכות של אמה טרקסין. ובידיו מחתת גחלים וקטורת דקה מן הדקה, הוא ממלא את קודש הקדשים בענן עשן ריחני מעל אבן השתייה ויוצא בתפילה קצרה לשלום, לברכה ולכפרה לכל ישראל.',
      },
      simple: {
        en: 'On Yom Kippur the Kohen Gadol wears simple white linen and enters the holiest room alone with sweet-smelling Ketores to pray for all Israel.',
        he: 'ביום הכיפורים לובש הכהן הגדול בגדי לבן ונכנס לבדו אל קודש הקדשים עם הקטורת להתפלל בעד כל ישראל.',
      },
      citation: {
        en: 'Vayikra 16:12–17 · Mishnah Yoma 5:1–2 · Yoma 52b–53b',
        he: 'ויקרא ט״ז, י״ב–י״ז · משנה יומא ה׳, א׳–ב׳ · יומא נ״ב ע״ב–נ״ג ע״ב',
      },
      sourceId: 'sheni_empty_devir',
      sequence: { id: 'yom_kippur', stage: 'inner_ketores' },
      shots: shots(
        highlight('bayis_sheni', 'sheni-amah-traksin'),
        [0.48, highlight('bayis_sheni', 'sheni-kodesh-hakodashim')],
      ),
    },
  ],
};

export const GUIDED_TOURS: readonly GuidedTour<GuidedTourId>[] = [
  FIRST_VISIT, SACRED_VESSELS, DAY_IN_MIKDASH, MASECHES_MIDDOS, YECHEZKEL_REED, SIX_ERAS_EVOLUTION,
];

export const DOCUMENTARY_MOVIES: readonly DocumentaryMovie[] = [
  MOVIE_EXPRESS, MOVIE_SEVEN_SANCTUARIES, MOVIE_AVODAH_YOMTOV,
];

export const GUIDED_TOUR_MAP: Readonly<Record<GuidedTourId, GuidedTour<GuidedTourId>>> = {
  first_visit: FIRST_VISIT,
  sacred_vessels: SACRED_VESSELS,
  day_in_mikdash: DAY_IN_MIKDASH,
  maseches_middos: MASECHES_MIDDOS,
  yechezkel_reed: YECHEZKEL_REED,
  six_eras_evolution: SIX_ERAS_EVOLUTION,
};

export const DOCUMENTARY_MOVIE_MAP: Readonly<Record<DocumentaryMovieId, DocumentaryMovie>> = {
  movie_express: MOVIE_EXPRESS,
  movie_seven_sanctuaries: MOVIE_SEVEN_SANCTUARIES,
  movie_avodah_yomtov: MOVIE_AVODAH_YOMTOV,
};

export function isDocumentaryMovieId(id: string): id is DocumentaryMovieId {
  return Object.hasOwn(DOCUMENTARY_MOVIE_MAP, id);
}

export function getTourOrMovie(id: GuidedTourOrMovieId): GuidedTour {
  return isDocumentaryMovieId(id) ? DOCUMENTARY_MOVIE_MAP[id] : GUIDED_TOUR_MAP[id];
}

/** The pause between the end of the narration and the next stop, to look at the view. */
export const TOUR_DWELL_MS = 4000;

/**
 * The shot that belongs to a chunk of the narration. Quick Read has only two or three chunks, so `at` is rounded to a
 * chunk: the first chunk keeps the first shot, and the last chunk always shows the last one.
 */
export function shotForChunk(shots: readonly GuidedTourShot[], index: number, total: number): number {
  let found = 0;
  shots.forEach(({ at }, i) => {
    if (i > 0 && index >= Math.min(total - 1, Math.max(i, Math.round(at * total)))) found = i;
  });
  return found;
}

/** Replaces Rav Chaim Naeh prose measurements (48 cm, 15.36 m) with the active Amah standard. */
export function formatGuidedTourText(
  text: string,
  lang: Lang,
  amahStandard: AmahStandardId = 'rav_chaim_naeh',
): string {
  if (amahStandard === 'rav_chaim_naeh') return text;
  const cm = AMAH_STANDARDS[amahStandard].meters * 100;
  const cmStr = Number.isInteger(cm) ? String(cm) : cm.toFixed(1);
  // Mizbeach HaOlah base is 32 amos; floor to 1 decimal so "more than X" stays strictly accurate (18.432 → 18.4).
  const mizbeachM = Math.floor(32 * AMAH_STANDARDS[amahStandard].meters * 10) / 10;
  const mStr = Number.isInteger(mizbeachM) ? String(mizbeachM) : mizbeachM.toFixed(1);
  return text
    .replace(
      baseLang(lang) === 'he' ? 'כארבעים ושמונה סנטימטרים' : 'about forty-eight centimetres',
      baseLang(lang) === 'he' ? `כ־${cmStr} סנטימטרים` : `about ${cmStr} centimetres`,
    )
    .replace(
      baseLang(lang) === 'he' ? 'יותר מחמישה עשר מטרים לכל צד' : 'more than fifteen metres',
      baseLang(lang) === 'he' ? `יותר מ־${mStr} מטרים לכל צד` : `more than ${mStr} metres`,
    );
}

/** The length of a tour without the hands of the viewer, in milliseconds. */
export function guidedTourMs(
  tour: GuidedTour,
  lang: Lang,
  level: TourTextLevel,
  rate = 1,
  amahStandard: AmahStandardId = 'rav_chaim_naeh',
): number {
  return tour.stops.reduce(
    (sum, stop) => sum + estimateNarrationMs(formatGuidedTourText(stop[level][baseLang(lang)], lang, amahStandard), lang, rate) + TOUR_DWELL_MS,
    0,
  );
}
