/**
 * Three hands-free guided tours: a first visit, the sacred vessels, and one day of the service.
 *
 * Each tour stays in one era, so its coordinates and its facts agree:
 *  - `first_visit` is in Bayis Sheni, where Middos describes the southern gates, Ezras Nashim and the fifteen steps.
 *    Its Kodesh HaKodashim has no Aron.
 *  - `sacred_vessels` and `day_in_mikdash` are in Bayis Shlishi, where the model shows the Aron in its place.
 *
 * Camera poses come from the tables that the app already uses (era highlights, source cards, stages of the Tamid).
 * They are read here rather than copied, so a change of the model moves the tours with it. Only `OVER_THE_SOUTH_WALL`
 * and `MENORAH_FROM_THE_WEST` are poses of this file.
 *
 * `full` and `simple` are read aloud, so they hold no references. Those are in `citation`. Every `he` is pure Hebrew.
 * Lazy-loaded with `ui/guidedTourBar.ts`. Keep the import of keilimInspector a type, or the tours carry its 3D code.
 */
import type { InspectableKliId } from '../builders/keilimInspector';
import { estimateNarrationMs } from '../engine/narrator';
import type { TimeOfDay } from '../engine/scene';
import { TEMPLE_ERA_MAP, type EraCamera, type TempleEraId } from './eras';
import { baseLang } from './i18n';
import type { Lang } from './i18n';
import type { BilingualText } from './playthroughs';
import { getSequenceForEra, type SequenceId } from './sequences';
import { SOURCE_MAP } from './sourcesIndex';
import { AMAH_STANDARDS, type AmahStandardId } from './units';

export type GuidedTourId = 'first_visit' | 'sacred_vessels' | 'day_in_mikdash';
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
  /** A stage of the service to show. It is an id, because the order of the stages may change. */
  readonly sequence?: { readonly id: SequenceId; readonly stage: string };
}

export interface GuidedTour {
  readonly id: GuidedTourId;
  readonly title: BilingualText;
  readonly subtitle: BilingualText;
  readonly stops: readonly GuidedTourStop[];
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
const MENORAH_FROM_THE_WEST: EraCamera = { pos: [-105.0, 13.7, 3.3], target: [-99, 12.1, 7.5], fov: 55 };

/** Wide view inside the Devir of Bayis Shlishi (east wall x = -114, south wall z = +10) so both 10-amah Cheruvim heads clear the top bar and the Aron poles clear the tour bar. */
const ARON_IN_DEVIR: EraCamera = { pos: [-114.6, 14.3, 9.0], target: [-124, 14.6, 0], fov: 72 };

/** Wide exterior view of the Bayis Sheni Ulam facade so the full 100-amah crest clears the top bar. */
const ULAM_FACADE_WIDE: EraCamera = { pos: [48, 72, 62], target: [-52, 68, 0], fov: 60 };

/**
 * Centered on the machtah Kohen at [9.4, 4, 37.75] and the ash heap at [9.4, 4, 36.0] from the Tamid camera position
 * so he stays fully inside 390×844 portrait phones without cropping off the left edge.
 */
const TERUMAS_HADESHEN_VIEW: EraCamera = { pos: [18.0, 6.1, 40.0], target: [9.4, 6.0, 37.0], fov: 60 };

const SHENI = { era: 'bayis_sheni', lighting: 'midday' } as const;
const SHLISHI = { era: 'bayis_shlishi', lighting: 'midday' } as const;

// ---------------------------------------------------------------------------
// 1. First visit
// ---------------------------------------------------------------------------

const FIRST_VISIT: GuidedTour = {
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

const SACRED_VESSELS: GuidedTour = {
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

const DAY_IN_MIKDASH: GuidedTour = {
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

export const GUIDED_TOURS: readonly GuidedTour[] = [FIRST_VISIT, SACRED_VESSELS, DAY_IN_MIKDASH];

export const GUIDED_TOUR_MAP: Readonly<Record<GuidedTourId, GuidedTour>> = {
  first_visit: FIRST_VISIT,
  sacred_vessels: SACRED_VESSELS,
  day_in_mikdash: DAY_IN_MIKDASH,
};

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
      lang === 'he' ? 'כארבעים ושמונה סנטימטרים' : 'about forty-eight centimetres',
      lang === 'he' ? `כ־${cmStr} סנטימטרים` : `about ${cmStr} centimetres`,
    )
    .replace(
      lang === 'he' ? 'יותר מחמישה עשר מטרים לכל צד' : 'more than fifteen metres',
      lang === 'he' ? `יותר מ־${mStr} מטרים לכל צד` : `more than ${mStr} metres`,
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
