/**
 * Live 3D Animated Stories from Tanach & Gemara ("Watch History Unfold").
 *
 * Lazy-loaded strictly on demand when the user chooses a story (0 bytes at startup).
 * Every `he` string is 100% pure Hebrew (zero Latin letters).
 */
import { EARLY_EXTRA_STORIES } from './storiesExtraEarly';
import { LATER_EXTRA_STORIES } from './storiesExtraLater';
import type { Vec3 } from './dimensions';
import { ERA_LAYOUT, type TempleEraId } from './eras';
import type { TimeOfDay } from '../engine/scene';
import type { GuideId } from '../ui/hud';
import { STORY_ID_ALIASES, type StoryId } from './grandeur';
export { STORY_ID_ALIASES };
import type { BilingualText } from './playthroughs';
import type { StoryAudioCue } from '../engine/playthroughSfx';

const { altarTopY } = ERA_LAYOUT.bayis_sheni;

export interface StoryScene {
  readonly id: string;
  readonly era: TempleEraId;
  readonly lighting: TimeOfDay;
  readonly durationSec: number;
  readonly audioCue: StoryAudioCue;
  readonly title: BilingualText;
  readonly narration: BilingualText;
  readonly citation: BilingualText;
  readonly sourceId?: string;
  /** Hide the standing Sanctuary (e.g. post-Churban ruined Har HaBayis in Makkos 24b). */
  readonly hideTemple?: boolean;
  /** The cast, props and glide use surveyed ground (fixed 48 cm amos), independent of the Temple scale. */
  readonly surveyedCamera?: boolean;
  /** Optional festival/avodah sequence to animate live 3D actors during this scene. */
  readonly sequence?: { readonly id: GuideId; readonly stage: number };
  /** Animated camera glide in world amos from start pose to end pose. */
  readonly glide: readonly { readonly t: number; readonly pos: Vec3; readonly target: Vec3; readonly fov: number }[];
}

export interface TanachStorySpec {
  readonly id: StoryId;
  readonly title: BilingualText;
  readonly sourceBadge: BilingualText;
  readonly scenes: readonly StoryScene[];
}

export const TANACH_STORIES: Record<StoryId, TanachStorySpec> = {
  ...EARLY_EXTRA_STORIES,
  ...LATER_EXTRA_STORIES,
  chanah_shiloh: {
    id: 'chanah_shiloh',
    title: { en: 'Chanah’s Silent Prayer at Shiloh', he: 'תפילת חנה בשילה ועלי הכהן' },
    sourceBadge: { en: 'Shmuel I 1 · Berachos 31a', he: 'שמואל א׳ א׳ · ברכות ל״א ע״א' },
    scenes: [
      {
        id: 'chanah_approach',
        era: 'shiloh',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'The Annual Ascent to Shiloh', he: 'העלייה לרגל אל משכן שילה' },
        narration: {
          en: 'Year after year Elkanah goes up from Ramasayim with his family to bow before Hashem at Shiloh. The Sanctuary there has walls of stone, and the woven Yerios of the Mishkan are its roof. Chanah has no children, and her heart is heavy.',
          he: 'מדי שנה בשנה עולה אלקנה עם ביתו מן הרמתיים להשתחוות לה׳ בשילה. כותלי המשכן שם אבנים מלמטה, ויריעות המשכן פרוסות עליו מלמעלה. לחנה אין ילדים, וליבה מר לה.',
        },
        citation: {
          en: 'Shmuel I 1:3–8 · Zevachim 118a',
          he: 'שמואל א׳ א׳, ג׳–ח׳ · זבחים קי״ח ע״א',
        },
        sourceId: 'shiloh_kodashim_kalim',
        glide: [
          { t: 0, pos: [-12, 7.2, 14], target: [-32, 2.2, 3.8], fov: 54 },
          { t: 9.5, pos: [-38.2, 5.4, 3.2], target: [-50, 3, 0.2], fov: 50 },
        ],
      },
      {
        id: 'chanah_doorpost',
        era: 'shiloh',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'shiloh_whisper',
        title: { en: '“Only Her Lips Moved” — Teaching the World How to Pray', he: '״רק שפתיה נעות וקולה לא ישמע״' },
        narration: {
          en: 'Chanah stands and prays before Hashem while Eli HaKohen sits on his chair by the doorpost. Her lips move, but her voice is not heard. The Gemara learns from her how every Jew should pray: with the heart, with the lips, and quietly.',
          he: 'חנה עומדת ומתפללת לפני ה׳, ועלי הכהן יושב על הכיסא על מזוזת היכל ה׳. רק שפתיה נעות וקולה לא יישמע. מכאן למדו בגמרא כיצד מתפלל כל אדם מישראל: יכוון את ליבו, יחתוך בשפתיו, ולא יגביה את קולו.',
        },
        citation: { en: 'Shmuel I 1:12–13 · Berachos 31a–b', he: 'שמואל א׳ א׳, י״ב–י״ג · ברכות ל״א ע״א–ע״ב' },
        sourceId: 'shiloh_doorpost_eli',
        glide: [
          { t: 0, pos: [-19, 5.6, 10], target: [-34, 2.8, 3.5], fov: 50 },
          { t: 11, pos: [-23.5, 4.5, 8.6], target: [-34, 2.8, 4.2], fov: 48 },
        ],
      },
      {
        id: 'chanah_blessing',
        era: 'shiloh',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“Go in Peace — May the G-d of Israel Grant Your Request”', he: '״לכי לשלום ואלוקי ישראל יתן את שֵׁלָתֵךְ״' },
        narration: {
          en: 'Eli thinks that she is drunk. Chanah answers: “I have poured out my soul before Hashem.” Then Eli blesses her: “Go in peace, and may the G-d of Israel grant your request.” Her face is no longer sad, and before a year has passed Shmuel is born.',
          he: 'עלי חושב אותה לשיכורה, וחנה משיבה: ״ואשפוך את נפשי לפני ה׳״. אז מברך אותה עלי: ״לכי לשלום, ואלוקי ישראל ייתן את שֵׁלָתֵךְ״. ופניה לא היו לה עוד, ולתקופות הימים נולד שמואל.',
        },
        citation: {
          en: 'Shmuel I 1:13–20',
          he: 'שמואל א׳ א׳, י״ג–כ׳',
        },
        sourceId: 'shiloh_doorpost_eli',
        glide: [
          { t: 0, pos: [-21, 4.8, -4], target: [-32, 2.8, 4.8], fov: 46 },
          { t: 10, pos: [-25, 4.4, -2.6], target: [-32, 3, 5], fov: 46 },
        ],
      },
      {
        id: 'chanah_shmuel',
        era: 'shiloh',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: '“For This Child I Prayed” — Young Shmuel in the Sanctuary', he: '״אל הנער הזה התפללתי״ — שמואל הנער במשכן' },
        narration: {
          en: 'When young Shmuel is weaned, Chanah and Elkanah return to Shiloh with three bulls, an ephah of flour, and a skin of wine, dedicating him to serve Hashem at the Sanctuary: “For this child I prayed, and Hashem has granted my request.”',
          he: 'משנגמל שמואל שבים חנה ואלקנה לשילה עם שלושה פרים, איפת קמח ונבל יין, ומקדישים אותו לשרת את ה׳ במשכן: ״אל הנער הזה התפללתי, ויתן ה׳ לי את שאלתי״.',
        },
        citation: { en: 'Shmuel I 1:24–28', he: 'שמואל א׳ א׳, כ״ד–כ״ח' },
        sourceId: 'shiloh_kodashim_kalim',
        glide: [
          { t: 0, pos: [-80, 5.6, 10], target: [-92, 2.6, -2.2], fov: 54 },
          { t: 10, pos: [-82, 6.2, -10], target: [-93, 2.8, -2.0], fov: 54 },
        ],
      },
    ],
  },

  shlomo_dedication: {
    id: 'shlomo_dedication',
    title: { en: 'King Shlomo’s Dedication of the First Temple', he: 'חנוכת בית המקדש הראשון בידי שלמה המלך' },
    sourceBadge: { en: 'Melachim I 8 · Mo’ed Katan 9a', he: 'מלכים א׳ ח׳ · מועד קטן ט׳ ע״א' },
    scenes: [
      {
        id: 'shlomo_assemble',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'All Israel Assembles in the Month of Tishrei', he: 'הקהלת כל ישראל בירח האיתנים' },
        narration: {
          en: 'The building of the House took seven years. In Tishrei, eleven months after it was finished, King Shlomo gathers all Israel to dedicate it. The elders and the tribes fill the Azarah before the two bronze pillars, Yachin and Boaz.',
          he: 'שבע שנים נמשכה בניית הבית. בירח האיתנים, אחד עשר חודש לאחר שנשלמה, מקהיל שלמה המלך את כל ישראל לחנוך אותו. הזקנים והשבטים ממלאים את העזרה לפני שני עמודי הנחושת, יכין ובועז.',
        },
        citation: { en: 'Melachim I 6:38, 8:1–4', he: 'מלכים א׳ ו׳, ל״ח · ח׳, א׳–ד׳' },
        sourceId: 'rishon_sanctuary_yatzia',
        glide: [
          { t: 0, pos: [22, 10.5, 22], target: [4, 5.0, 0], fov: 52 },
          { t: 8, pos: [3.2, 9, 14], target: [10.6, 4.4, 0], fov: 48 },
        ],
      },
      {
        id: 'shlomo_aron',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: 'The Aron Enters Beneath the Ten-Amah Cheruvim', he: 'הכנסת ארון הברית תחת כנפי הכרובים' },
        narration: {
          en: 'The Kohanim carry the Aron HaBris through the golden Heichal and into the Devir. They set it down under the wings of the two great Cheruvim, each of them ten amos high. When they come out, a cloud fills the House, for the glory of Hashem fills it.',
          he: 'הכהנים נושאים את ארון הברית דרך היכל הזהב אל הדביר, ומניחים אותו תחת כנפי שני הכרובים הגדולים, שקומת כל אחד מהם עשר אמות. בצאתם מן הקודש מלא הענן את הבית, כי מלא כבוד ה׳ את בית ה׳.',
        },
        citation: { en: 'Melachim I 8:6–11 · Yoma 54a · Menachos 98b', he: 'מלכים א׳ ח׳, ו׳–י״א · יומא נ״ד ע״א · מנחות צ״ח ע״ב' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [-94, 5.8, 3.6], target: [-107, 2.8, 0], fov: 50 },
          { t: 9, pos: [-108, 5.4, 0], target: [-113.5, 3.4, 0], fov: 54 },
        ],
      },
      {
        id: 'shlomo_prayer',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: '“Even the Heavens Cannot Contain You”', he: '״הנה השמיים ושמי השמיים לא יכלכלוך״' },
        narration: {
          en: 'Shlomo stands before the great stone Altar and spreads his hands toward heaven: “Even the heavens cannot contain You, and how much less this House!” He asks that Hashem hear every prayer that is said toward this place. Yam Shel Shlomo stands on its twelve oxen southwest of the Altar.',
          he: 'שלמה עומד לפני מזבח האבנים הגדול ופורש כפיו השמיימה: ״הנה השמיים ושמי השמיים לא יכלכלוך, אף כי הבית הזה אשר בניתי!״ הוא מבקש שישמע ה׳ כל תפילה שיתפללו אל המקום הזה. ים שלמה עומד על שנים עשר הבקר מדרום־מערב למזבח.',
        },
        citation: {
          en: 'Melachim I 7:39, 8:22–30',
          he: 'מלכים א׳ ז׳, ל״ט · ח׳, כ״ב–ל׳',
        },
        sourceId: 'rishon_bronze_altar',
        glide: [
          { t: 0, pos: [21, 8.8, 16], target: [-2, 4.8, 0], fov: 50 },
          { t: 9, pos: [3.2, 9, 14], target: [10.6, 4.4, 0], fov: 46 },
        ],
      },
      {
        id: 'shlomo_fire',
        era: 'bayis_rishon',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'celestial_fire',
        title: { en: 'Heavenly Fire Descends & Fourteen Days of Joy', he: 'אש יורדת מן השמיים וארבעה עשר ימי שמחה' },
        narration: {
          en: 'Fire comes down from Heaven onto the Altar. All Israel sees it, bows to the stone floor and gives thanks: “Ki tov, ki le’olam chasdo!” They rejoice for seven days of dedication and seven days of Sukkos. They ate even on Yom Kippur that year, and a heavenly voice told them: “All of you are destined for the World to Come.”',
          he: 'אש יורדת מן השמיים על המזבח. כל בני ישראל רואים, כורעים אפיים ארצה על הרצפה ומודים: ״כי טוב, כי לעולם חסדו״. שבעה ימים הם שמחים בחנוכת הבית ושבעה ימים בחג הסוכות. אותה שנה אכלו אף ביום הכיפורים, ויצאה בת קול ואמרה להם: ״כולכם מזומנים לחיי העולם הבא״.',
        },
        citation: { en: 'Divrei HaYamim II 7:1–3 · Mo’ed Katan 9a', he: 'דברי הימים ב׳ ז׳, א׳–ג׳ · מועד קטן ט׳ ע״א' },
        sourceId: 'rishon_bronze_altar',
        glide: [
          { t: 0, pos: [28, 12.5, 25], target: [-1, 3.6, 1.5], fov: 56 },
          { t: 10, pos: [25, 14.5, 26], target: [-4, 5.4, 1.0], fov: 56 },
        ],
      },
    ],
  },

  shimon_hatzaddik: {
    id: 'shimon_hatzaddik',
    title: { en: 'Shimon HaTzaddik’s Forty Years of Miracles', he: 'ארבעים שנות הניסים של שמעון הצדיק' },
    sourceBadge: { en: 'Yoma 39a–b · Avos 1:2', he: 'יומא ל״ט ע״א–ע״ב · אבות א׳, ב׳' },
    scenes: [
      {
        id: 'shimon_goral',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Miracle 1: The Lot “LaHashem” Always in His Right Hand', he: 'נס ראשון: גורל ״לה׳״ עולה בימינו תמיד' },
        narration: {
          en: 'In all the forty years that Shimon HaTzaddik serves as Kohen Gadol, the lot marked “LaHashem” comes up in his right hand every Yom Kippur. He stands in Bigdei Lavan before the two goats and lifts both lots from the urn. They are plain boxwood. The golden lots came later, with Ben Gamla.',
          he: 'כל ארבעים השנה ששימש שמעון הצדיק בכהונה גדולה היה גורל ״לה׳״ עולה בימינו בכל יום כיפור. הוא עומד בבגדי לבן לפני שני השעירים ומעלה מן הקלפי את שני הגורלות. גורלות של אשכרוע היו, ורק אחר כך עשה בן גמלא גורלות של זהב.',
        },
        citation: { en: 'Yoma 37a, 39a', he: 'יומא ל״ז ע״א, ל״ט ע״א' },
        sourceId: 'kalpi_goralos',
        glide: [
          { t: 0, pos: [5.0, 20.2, -26.5], target: [8.3, 18.0, -15.0], fov: 46 },
          { t: 8, pos: [-0.5, 21.3, -20.9], target: [9.7, 18.8, -15], fov: 46 },
        ],
      },
      {
        id: 'shimon_wool',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'Miracle 2: The Crimson Strip Always Turned Snow-White', he: 'נס שני: לשון של זהורית מלבינה תמיד' },
        narration: {
          en: 'On Yom Kippur a strip of crimson wool hangs at the entrance of the Ulam. In all the years of Shimon HaTzaddik it turns white, and the people know that they have been forgiven: “If your sins are like crimson, they shall become white as snow.”',
          he: 'ביום הכיפורים תלויה לשון של זהורית על פתח האולם. כל ימי שמעון הצדיק היא מלבינה, והעם יודעים שנתכפר להם: ״אם יהיו חטאיכם כשנים, כשלג ילבינו״.',
        },
        citation: { en: 'Yoma 39a, 67a–68b · Yeshayahu 1:18', he: 'יומא ל״ט ע״א, ס״ז ע״א–ס״ח ע״ב · ישעיהו א׳, י״ח' },
        sourceId: 'ulam',
        glide: [
          { t: 0, pos: [-29.5, 20.6, -7.5], target: [-40, 22.2, -0.6], fov: 56 },
          { t: 8, pos: [-31.5, 20.2, 4.2], target: [-42.5, 22.6, -0.8], fov: 56 },
        ],
      },
      {
        id: 'shimon_menorah',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Miracle 3: The Western Lamp Burned Unceasingly', he: 'נס שלישי: נר מערבי דולק תמיד' },
        narration: {
          en: 'Every lamp of the Menorah receives the same half-log of oil. Yet the western lamp still burns when the others have gone out. From it the Kohen lights the others, and he cleans it last of all. The Gemara calls it a testimony to all the world that the Shechinah rests in Israel.',
          he: 'כל נרות המנורה מקבלים מידה אחת של שמן, חצי לוג לכל נר. ובכל זאת נר מערבי עודנו דולק כשכבו חבריו. ממנו מדליק הכהן את השאר, ובו הוא מסיים. על כך אומרת הגמרא: ״עדות היא לבאי עולם שהשכינה שורה בישראל״.',
        },
        citation: { en: 'Yoma 39a · Shabbos 22b', he: 'יומא ל״ט ע״א · שבת כ״ב ע״ב' },
        sourceId: 'menorah',
        glide: [
          { t: 0, pos: [-87, 25.9, 3], target: [-99, 24.9, 5.8], fov: 48 },
          { t: 8, pos: [-101.8, 26.6, 3.4], target: [-98.9, 24.8, 6.1], fov: 50 },
        ],
      },
      {
        id: 'shimon_fire',
        era: 'bayis_sheni_ezra',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'celestial_fire',
        title: { en: 'Miracle 4: Two Logs Sustained the Great Altar Fire', he: 'נס רביעי: שני גזירי עצים הספיקו כל היום' },
        narration: {
          en: 'The Kohanim arrange the fire on the Mizbeach and add the two logs that the mitzvah requires. The fire stays strong all day, and they need no more wood. A blessing also rests on the Omer, the Two Loaves and the Lechem HaPanim: a Kohen eats a piece the size of an olive and is satisfied.',
          he: 'הכהנים מסדרים את המערכה על המזבח ומוסיפים שני גזירי עצים כדי לקיים מצוות עצים. האש מתגברת כל היום כולו, ואין הם צריכים להביא עוד. גם בעומר, בשתי הלחם ובלחם הפנים הברכה משתלחת: כהן שמגיעו כזית אוכלו ושבע.',
        },
        citation: {
          en: 'Yoma 39a',
          he: 'יומא ל״ט ע״א',
        },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [18, 25.0, 35], target: [-11, 16.5, 11], fov: 56 },
          { t: 9, pos: [8.5, 24.6, 31.5], target: [-6, 20.8, 14], fov: 50 },
        ],
      },
    ],
  },

  agrippas_bikkurim: {
    id: 'agrippas_bikkurim',
    title: { en: 'King Agrippas Carrying His Bikkurim Basket', he: 'אגריפס המלך נושא טנא ביכורים על כתפו' },
    sourceBadge: { en: 'Bikkurim 3:3–8 · Sotah 41a', he: 'ביכורים ג׳, ג׳–ח׳ · סוטה מ״א ע״א' },
    scenes: [
      {
        id: 'agrippas_steps',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'bikkurim_flute',
        title: { en: 'The Flute & Gilded Ox Ascend Toward Jerusalem', he: 'החליל והשור שקרניו מצופות זהב עולים לירושלים' },
        narration: {
          en: 'Farmers from every district come up to Jerusalem with their first fruits. A flute plays before them, and an ox walks ahead, its horns covered with gold and a wreath of olive on its head. The craftsmen of the city rise and greet them: “Our brothers, you have come in peace!” Here they reach the broad southern steps.',
          he: 'מביאי הביכורים עולים לירושלים מכל המעמדות. החליל מכה לפניהם, והשור הולך לפניהם, קרניו מצופות זהב ועטרת של זית בראשו. בעלי האומנויות שבעיר עומדים מפניהם ושואלים בשלומם: ״אחינו, באתם לשלום!״ כאן הם מגיעים אל המעלות הרחבות שבדרום.',
        },
        citation: { en: 'Bikkurim 3:3', he: 'משנה ביכורים ג׳, ג׳' },
        sourceId: 'herodian_retaining_enclosure',
        glide: [
          { t: 0, pos: [-66, -34.3, 549], target: [-97, -40, 541.5], fov: 54 },
          { t: 8, pos: [-80, -35.5, 548], target: [-98, -36.5, 534.5], fov: 48 },
        ],
      },
      {
        id: 'agrippas_shoulder',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'bikkurim_flute',
        title: { en: 'Even King Agrippas Lifts the Basket onto His Shoulder!', he: 'אפילו אגריפס המלך נוטל את הסל על כתפו!' },
        narration: {
          en: 'The flute plays before them until they reach Har HaBayis. There everyone lifts his own basket onto his shoulder. The Mishnah says: “Even King Agrippas takes the basket on his shoulder and goes in until he reaches the Azarah.”',
          he: 'החליל מכה לפניהם עד שמגיעים להר הבית. שם נוטל כל אחד את סלו על כתפו. אומרת המשנה: ״אפילו אגריפס המלך נוטל הסל על כתפו ונכנס, עד שמגיע לעזרה״.',
        },
        citation: { en: 'Bikkurim 3:4', he: 'משנה ביכורים ג׳, ד׳' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [44.2, 19.6, 19.3], target: [68, 9.8, 2], fov: 54 },
          { t: 8, pos: [56.8, 11.3, 5.6], target: [68, 8.8, 2], fov: 46 },
        ],
      },
      {
        id: 'agrippas_hallel',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: '“Aromimcha Hashem Ki Dilisani!”', he: '״ארוממך ה׳ כי דליתני!״' },
        narration: {
          en: 'The king comes through Sha’ar Nikanor into the Azarah with the basket on his shoulder. At that moment the Levi’im on the Duchan begin to sing: “I will exalt You, Hashem, for You have raised me up, and have not let my enemies rejoice over me.”',
          he: 'המלך נכנס בשער ניקנור אל העזרה והסל על כתפו. באותה שעה פותחים הלוויים שעל הדוכן בשיר: ״ארוממך ה׳ כי דיליתני, ולא שימחת אויביי לי״.',
        },
        citation: { en: 'Bikkurim 3:4 · Tehillim 30:2', he: 'משנה ביכורים ג׳, ד׳ · תהילים ל׳, ב׳' },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [4, 21, 2], target: [19, 16.8, 1.4], fov: 52 },
          { t: 8, pos: [6, 18.9, -1.6], target: [15.2, 15.9, 1.4], fov: 46 },
        ],
      },
      {
        id: 'agrippas_tenufah',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'bikkurim_flute',
        title: { en: 'Tenufah & Mikra Bikkurim at the Southwest Corner', he: 'תנופה ומקרא ביכורים בצד המזבח' },
        narration: {
          en: 'The king begins the passage of thanks with the basket still on his shoulder. At “Arami oved avi” he takes it down and holds it by its rim. The Kohen puts his hands beneath it, and together they wave it. The king finishes, sets the basket beside the Mizbeach at its southwest corner, bows and goes out.',
          he: 'המלך פותח ב״הגדתי היום״ ועוד הסל על כתפו. הגיע ל״ארמי אובד אבי״ — מוריד את הסל מעל כתפו ואוחזו בשפתותיו, והכהן מניח ידו תחתיו ומניפו. הוא גומר את כל הפרשה, מניח את הסל בצד המזבח בקרן דרומית־מערבית, משתחווה ויוצא.',
        },
        citation: { en: 'Bikkurim 3:6 · Devarim 26:5–10', he: 'משנה ביכורים ג׳, ו׳ · דברים כ״ו, ה׳–י׳' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [-36.5, 22.8, 37.5], target: [-24.5, 19.8, 17.5], fov: 54 },
          { t: 8, pos: [-29, 21.3, 31.4], target: [-24.2, 18.8, 20.6], fov: 46 },
        ],
      },
    ],
  },

  rabbi_akiva_promise: {
    id: 'rabbi_akiva_promise',
    title: { en: 'Rabbi Akiva’s Laughter & The Third Temple Promise', he: 'צחוקו של רבי עקיבא והבטחת הבית השלישי' },
    sourceBadge: { en: 'Makkos 24b · Michah 3:12 · Zechariah 8:4–5 · Yechezkel 40–47', he: 'מכות כ״ד ע״ב · מיכה ג׳, י״ב · זכריה ח׳, ד׳–ה׳ · יחזקאל מ׳–מ״ז' },
    scenes: [
      {
        id: 'akiva_twilight',
        era: 'bayis_sheni',
        lighting: 'twilight',
        hideTemple: true,
        durationSec: 13,
        audioCue: 'ruin_wind',
        title: { en: 'A Fox Walks Out of the Ruined Kodesh HaKodashim', he: 'שועל יוצא מבית קודש הקודשים החרב' },
        narration: {
          en: 'Rabban Gamliel, Rabbi Elazar ben Azaryah, Rabbi Yehoshua and Rabbi Akiva climb the ruined Har HaBayis. A fox walks out of the stones of Kodesh HaKodashim — and the three Sages weep, while Rabbi Akiva smiles toward the eastern sky. “Akiva, why do you laugh?!” “Why do you weep?” “The place of which it is written, ‘the stranger who draws near shall die’ — and now foxes walk in it. Shall we not weep?!”',
          he: 'רבן גמליאל, רבי אלעזר בן עזריה ורבי יהושע עולים עם רבי עקיבא להר הבית החרב. שועל יוצא מבין אבני קודש הקודשים — והשלושה בוכים, ורבי עקיבא מחייך אל שמי המזרח. ״עקיבא, מפני מה אתה מצחק?!״ ״ואתם, מפני מה אתם בוכים?״ ״מקום שכתוב בו ׳והזר הקרב יומת׳ ועכשיו שועלים הלכו בו — ולא נבכה?!״',
        },
        citation: { en: 'Makkos 24b · Michah 3:12', he: 'מכות כ״ד ע״ב · מיכה ג׳, י״ב' },
        sourceId: 'tishah_beav_churban',
        glide: [
          { t: 0, pos: [-77, 8.5, 28], target: [-112, 1.8, 1.0], fov: 54 },
          { t: 5.5, pos: [-98, 7.6, 106], target: [-112, 2.4, 70], fov: 52 },
          { t: 9, pos: [-97.5, 6, 88], target: [-112, 2.8, 85], fov: 48 },
          { t: 12.5, pos: [-106, 4.4, 77], target: [-112.4, 3.2, 87], fov: 50 },
        ],
      },
      {
        id: 'akiva_faith',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        hideTemple: true,
        durationSec: 30,
        audioCue: 'ruin_wind',
        title: { en: '“Just as Uriah’s Prophecy Came True, So Shall Zechariah’s!”', he: '״עכשיו שנתקיימה נבואת אוריה — בידוע שנבואת זכריה מתקיימת!״' },
        narration: {
          en: '“That is why I laugh,” says Rabbi Akiva. Uriah foretold the ruin (Michah 3:12); Zechariah foretold the comfort (8:4–5). Maharsha: Yeshayahu 8:2 pairs the two as witnesses, so once Uriah’s words came true, Zechariah’s are certain. But the Sages believed that too — and still wept. The Lubavitcher Rebbe (Likkutei Sichos vol. 19, Shabbos Nachamu; vol. 9, Va’eschanan III) adds why Rabbi Akiva laughed right then. Scripture made Zechariah’s prophecy depend on Uriah’s, “Zion shall be plowed like a field.” Nobody plows a field to ruin it: plowing is the first active step of planting a far greater harvest. So the Churban is not only a sign of later comfort. It is part of the preparation of the eternal Third Beis HaMikdash. Hence the double comfort of Shabbos Nachamu: “Akiva, nichamtanu! Akiva, nichamtanu!”',
          he: '״לכך אני מצחק״, אומר רבי עקיבא. אוריה ניבא את החורבן (מיכה ג׳, י״ב); זכריה ניבא את הנחמה (ח׳, ד׳–ה׳). המהרש״א: ישעיהו ח׳, ב׳ קושר את שניהם כעדים, ולכן משנתקיימו דברי אוריה, דברי זכריה ודאיים. אך גם החכמים האמינו בכך, ובכל זאת בכו. הרבי מליובאוויטש (לקוטי שיחות חלק י״ט, שבת נחמו; חלק ט׳, ואתחנן ג׳) מוסיף מדוע צחק רבי עקיבא דווקא באותה שעה: הכתוב תלה את נבואת זכריה בנבואת אוריה, ״ציון שדה תחרש״. אין חורשים שדה כדי להשחיתו, שהחרישה היא הצעד הראשון והפעיל בזריעת יבול גדול בהרבה. לכן החורבן אינו רק סימן לנחמה שתבוא, אלא חלק מן ההכנה לבית המקדש השלישי הנצחי, וכנגד זה כפל הנחמה של שבת נחמו: ״עקיבא, נחמתנו! עקיבא, נחמתנו!״',
        },
        citation: { en: 'Makkos 24b · Michah 3:12 · Zechariah 8:4–5 · Likkutei Sichos vol. 19 & 9', he: 'מכות כ״ד ע״ב · מיכה ג׳, י״ב · זכריה ח׳, ד׳–ה׳ · לקוטי שיחות חי״ט וחט׳' },
        sourceId: 'tishah_beav_churban',
        glide: [
          { t: 0, pos: [-137, 7.6, 25], target: [-114, 2.2, 2.0], fov: 56 },
          { t: 6, pos: [-138, 9, 64], target: [-114, 2.4, 12], fov: 54 },
          { t: 13, pos: [-130, 8.4, 109], target: [-115.5, 2.6, 74], fov: 52 },
          { t: 22, pos: [-122.7, 5.8, 99.4], target: [-113.8, 2.8, 87.2], fov: 46 },
        ],
      },
      {
        id: 'akiva_shlishi_dawn',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 15,
        audioCue: 'geulah_chorus',
        title: { en: 'Zechariah 8:4–5 Fulfilled at Dawn in the Third Beis HaMikdash', he: 'נבואת זכריה מתקיימת: שחר בבית המקדש השלישי' },
        narration: {
          en: 'Morning breaks over Yechezkel’s 500 × 500 amah Sanctuary, and Zechariah’s promise stands before us: “old men and old women sit in the open plazas, each with a staff in hand for great age — and the plazas are full of boys and girls playing.” Families ascend barefoot as two Kohanim sound the silver Chatzotzros to greet the dawn, beneath the hundred-amah House shining in gold and marble.',
          he: 'אור השחר זורח על בית המקדש השלישי שבנבואת יחזקאל — רחבה של חמש מאות על חמש מאות אמה, וההבטחה של זכריה לנגד עינינו: ״עוד ישבו זקנים וזקנות ברחובות ירושלם ואיש משענתו בידו מרב ימים, ורחובות העיר ימלאו ילדים וילדות משחקים ברחובותיה״. משפחות עולות יחפות, שני כהנים תוקעים בחצוצרות הכסף לקראת הבוקר, וההיכל בן מאה האמה זוהר בזהב ובשיש.',
        },
        citation: { en: 'Zechariah 8:4–5 · Yechezkel 40–43 · Bamidbar 10:2', he: 'זכריה ח׳, ד׳–ה׳ · יחזקאל מ׳–מ״ג · במדבר י׳, ב׳' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [209, 6.5, 31], target: [170, 7, 14], fov: 54 },
          { t: 11, pos: [187.5, 4.6, 27.5], target: [171.5, 2.2, 17], fov: 50 },
        ],
      },
      {
        id: 'akiva_spring',
        era: 'bayis_shlishi',
        lighting: 'midday',
        durationSec: 15,
        audioCue: 'geulah_chorus',
        title: { en: 'The Living Spring Flows Out Beyond the East Gate', he: 'המעיין החי יוצא מעבר לשער המזרח' },
        narration: {
          en: 'Originating in Kodesh HaKodashim (Yoma 77b), the spring of Yechezkel 47 emerges beneath the threshold of the House (Yechezkel 47:1) and flows past the Altar and, as Metzudas David explains, out by the east gate. Beyond the gate — outside Har HaBayis, where no tree may be planted within (Devarim 16:21) — the stream widens into a healing river, and fruit trees line both of its banks, bearing new fruit every month, their leaves for healing (Yechezkel 47:12). Bimheirah b’yameinu!',
          he: 'ממקורו שבקודש הקודשים (יומא ע״ז ע״ב) יוצא המעיין שבנבואת יחזקאל מ״ז מתחת למפתן הבית (יחזקאל מ״ז, א׳), חולף ליד המזבח ויוצא דרך שער המזרח, כפירוש המצודת דוד. מעבר לשער — מחוץ להר הבית, שאין נוטעים בו אילן כלל (דברים ט״ז, כ״א) — הנחל מתרחב לנהר מרפא, ועל שתי גדותיו עצי מאכל, ״לחדשיו יבכר… והיה פריו למאכל ועלהו לתרופה״ (יחזקאל מ״ז, י״ב). במהרה בימינו!',
        },
        citation: { en: 'Yechezkel 47:1–12 · Metzudas David there · Yoma 77b · Devarim 16:21', he: 'יחזקאל מ״ז, א׳–י״ב · מצודת דוד שם · יומא ע״ז ע״ב · דברים ט״ז, כ״א' },
        sourceId: 'prophetic_spring',
        glide: [
          { t: 0, pos: [412, 26, 98], target: [316, -34, 14], fov: 56 },
          { t: 7, pos: [374, 20, 68], target: [298, -28, 12], fov: 56 },
          { t: 14, pos: [298, 10, 20], target: [262, -2, 2], fov: 54 },
        ],
      },
    ],
  },

  esrog_nisuch: {
    id: 'esrog_nisuch',
    title: {
      en: 'The Esrogim of Sukkos — Nisuch HaMayim',
      he: 'אתרוגי הסוכות — מעשה הצדוקי בניסוך המים',
    },
    sourceBadge: {
      en: 'Mishnah Sukkah 4:9 · Sukkah 48b · Tosefta Sukkah 3:16',
      he: 'משנה סוכה ד׳, ט׳ · סוכה מ״ח ע״ב · תוספתא סוכה ג׳, ט״ז',
    },
    scenes: [
      {
        id: 'esrog_water_gate',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'shofar_fanfare',
        title: { en: 'Three Blasts at the Water Gate', he: 'תקיעה, תרועה ותקיעה בשער המים' },
        narration: {
          en: 'On Sukkos morning a Kohen brings three log of water from the Shiloach in a golden flask. At Sha’ar HaMayim the silver trumpets sound Tekiah, Teruah, Tekiah. In Ezras Yisrael the pilgrims greet him, lulav in the right hand and esrog in the left.',
          he: 'בבוקר של סוכות מביא כהן מן השילוח צלוחית של זהב ובה שלושה לוגין של מים. כשהוא מגיע לשער המים תוקעים בחצוצרות הכסף תקיעה, תרועה ותקיעה. בעזרת ישראל מקבלים את פניו עולי הרגל, לולב בימין ואתרוג בשמאל.',
        },
        citation: { en: 'Mishnah Sukkah 4:9 · Sukkah 37b, 48a–b · Bamidbar 10:8 · Yeshayahu 12:3', he: 'משנה סוכה ד׳, ט׳ · סוכה ל״ז ע״ב, מ״ח ע״א–ע״ב · במדבר י׳, ח׳ · ישעיהו י״ב, ג׳' },
        sourceId: 'ezra_sixty_sanctuary',
        glide: [
          { t: 0, pos: [-17, 19.5, 55], target: [-20, 18.6, 67], fov: 50 },
          { t: 5, pos: [-25, 20.3, 53], target: [-19.3, 18.3, 61], fov: 45 },
          { t: 12, pos: [-28, 21.2, 48], target: [-15.7, 18, 51], fov: 42 },
        ],
      },
      {
        id: 'esrog_kevesh_ascent',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'shiloh_whisper',
        title: { en: 'A Left Turn at the Top of the Kevesh', he: 'בראש הכבש פונים שמאלה' },
        narration: {
          en: 'At the top of the southern ramp the Kohanim usually turn right. Water and wine are two of three exceptions. They turn left, west to the silver bowls. Water goes in the western bowl. The eastern outlet is wider so the thicker wine drains just as fast.',
          he: 'בראש הכבש הדרומי פונים בדרך כלל ימינה. ניסוך המים וניסוך היין הם שניים משלושת היוצאים מן הכלל. הכהנים פונים שמאלה, מערבה, אל ספלי הכסף. המערבי למים והמזרחי ליין. נקב היין רחב יותר כי היין סמיך, וכך שניהם כלים בבת אחת.',
        },
        citation: { en: 'Mishnah Sukkah 4:9 · Zevachim 62b, 64a · Sukkah 48b with Rashi', he: 'משנה סוכה ד׳, ט׳ · זבחים ס״ב ע״ב, ס״ד ע״א · סוכה מ״ח ע״ב ורש״י שם' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [-28, 21, 36], target: [-16, 19.8, 41], fov: 50 },
          { t: 5, pos: [-28, 26, 28], target: [-16.5, 23.8, 26], fov: 45 },
          { t: 8.7, pos: [-24, 31, 23], target: [-17.5, 26.4, 14], fov: 48 },
          { t: 12, pos: [-28, 29, 18], target: [-23.9, 26.1, 11.6], fov: 42 },
        ],
      },
      {
        id: 'esrog_feet_pour',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 13,
        audioCue: 'ketores_hush',
        title: { en: 'The Water Falls at His Feet', he: 'הצדוקי מנסך על גבי רגליו' },
        narration: {
          en: 'The wine is ready. But the Kohen holding the water is a Tzeduki. He rejects the tradition of the water libation handed down to Moshe at Sinai. He turns away from the western bowl, lowers the golden flask and pours the water over his own feet.',
          he: 'היין מוכן לניסוך. אבל הכהן שבידו המים הוא צדוקי, ואינו מודה בניסוך המים, הלכה למשה מסיני. הוא פונה מן הספל המערבי, מוריד את צלוחית הזהב ושופך את המים על גבי רגליו.',
        },
        citation: { en: 'Sukkah 48b with Rashi · Tosefta Sukkah 3:16 · Rambam, Temidin UMusafin 10:6–8', he: 'סוכה מ״ח ע״ב ורש״י שם · תוספתא סוכה ג׳, ט״ז · רמב״ם, תמידין ומוספין י׳, ו׳–ח׳' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [-29.4, 29.3, 17.4], target: [-23.6, altarTopY + 1.8, 11.2], fov: 42 },
          { t: 4.5, pos: [-30.9, 28.55, 15.2], target: [-24.12, altarTopY + 1.68, 11.18], fov: 42 },
          { t: 8, pos: [-31.2, 27.85, 14.15], target: [-24.28, altarTopY + 1.52, 11.14], fov: 44 },
          { t: 9.6, pos: [-26.6, 30.8, 18.7], target: [-18.5, 25.6, 14.2], fov: 49 },
          { t: 11.4, pos: [-2, 26, 32], target: [16, 17, 37], fov: 56 },
          { t: 13, pos: [10.2, 17.4, 40], target: [17, 15.7, 39], fov: 55 },
        ],
      },
      {
        id: 'esrog_pelted',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 13,
        audioCue: 'shofar_fanfare',
        title: { en: 'A Volley of Esrogim', he: 'ורגמוהו כל העם באתרוגיהם' },
        narration: {
          en: 'The people pelt him with their esrogim. A horn of the Mizbeach is chipped that day. Rashi explains that stones thrown at the Kohen caused the damage. Which horn? The Gemara does not say. Here we show the southwest horn beside the bowls.',
          he: 'כל העם רוגמים אותו באתרוגיהם. באותו היום נפגמה קרן המזבח. רש״י מפרש שהפגם נגרם מאבנים שזרקו בכהן. איזו קרן נפגמה? הגמרא אינה מפרשת. כאן מוצגת הקרן הדרומית־מערבית, ליד הספלים.',
        },
        citation: { en: 'Mishnah Sukkah 4:9 · Sukkah 48b with Rashi · Tosefta Sukkah 3:16', he: 'משנה סוכה ד׳, ט׳ · סוכה מ״ח ע״ב ורש״י שם · תוספתא סוכה ג׳, ט״ז' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [10.2, 17.4, 40], target: [17, 15.7, 39], fov: 55 },
          { t: 1.5, pos: [7, 22, 48], target: [14.5, 17.7, 38], fov: 60 },
          { t: 3, pos: [-11, 34, 35], target: [-11, 28, 20], fov: 62 },
          { t: 4.8, pos: [-31, 29, 18.5], target: [-25.4, 26, 12.5], fov: 48 },
          { t: 6.4, pos: [-29.7, 28.4, 13.6], target: [-23.5, 26, 10], fov: 43 },
          { t: 13, pos: [-30, 28.2, 8], target: [-24, 26, 11], fov: 52 },
        ],
      },
      {
        id: 'esrog_salt_horn',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: 'A Lump of Salt for the Honor of the Mizbeach', he: 'בול של מלח לכבוד המזבח' },
        narration: {
          en: 'The Avodah stops. A nick in the stone deep enough to catch a fingernail disqualifies the Mizbeach. They fit a lump of salt into the chip so the altar will look whole. It remains unfit for service until repaired with whole, unhewn stone.',
          he: 'העבודה נפסקת. אפילו פגימה באבן שחוגרת בה הציפורן פוסלת את המזבח. מכניסים בול של מלח למקום הפגימה לכבוד המזבח, כדי שלא ייראה פגום. המזבח עדיין פסול לעבודה עד שיתקנוהו באבנים שלמות שלא הונף עליהן ברזל.',
        },
        citation: { en: 'Sukkah 48b–49a · Chullin 18a · Zevachim 59a · Middos 3:4', he: 'סוכה מ״ח ע״ב–מ״ט ע״א · חולין י״ח ע״א · זבחים נ״ט ע״א · מידות ג׳, ד׳' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [-31.1, 29.1, 9.1], target: [-25.9, 26.81, 13.1], fov: 47 },
          { t: 2.5, pos: [-31.35, 28.55, 9.3], target: [-25.9, 26.66, 13.17], fov: 44 },
          { t: 6, pos: [-30.6, 28.7, 16.2], target: [-25.7, 26.45, 13.1], fov: 53 },
          { t: 12, pos: [-27.3, 28.6, 19.9], target: [-25.7, 26.26, 13.1], fov: 43 },
        ],
      },
      {
        id: 'esrog_hagbah_yadecha',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 13,
        audioCue: 'levitical_choir',
        title: { en: '“Hagbah Yadecha!” — Raise Your Hand!', he: '״הגבה ידך!״' },
        narration: {
          en: 'Another Sukkos. The Mizbeach is whole again. From then on the people call to the Kohen with the water, “Hagbah Yadecha!” Raise your hand! Now everyone can see the water enter its bowl. Water and wine drain together into the Shitin. “With joy you shall draw water.”',
          he: 'בסוכות אחר, המזבח שוב שלם. מאז אותו מעשה קוראים לכהן המנסך את המים ״הגבה ידך!״ עכשיו הכול רואים את המים יורדים לתוך הספל. המים והיין כלים בבת אחת ויורדים לשיתין. ״ושאבתם מים בששון ממעיני הישועה״.',
        },
        citation: { en: 'Mishnah Sukkah 4:9 · Sukkah 48b–49a · Rambam, Temidin UMusafin 10:6–8 · Yeshayahu 12:3', he: 'משנה סוכה ד׳, ט׳ · סוכה מ״ח ע״ב–מ״ט ע״א · רמב״ם, תמידין ומוספין י׳, ו׳–ח׳ · ישעיהו י״ב, ג׳' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [-28.8, 27.8, 18.6], target: [-23.7, 26.8, 11.5], fov: 44 },
          { t: 3, pos: [-24, 28.45, 19.3], target: [-23.7, 26.24, 11.55], fov: 50 },
          { t: 7, pos: [-21.2, 29.2, 19.6], target: [-23.75, 26.17, 11.6], fov: 47 },
          { t: 10, pos: [-25.8, 31, 20.5], target: [-23.6, 26.15, 11.4], fov: 44 },
          { t: 13, pos: [-35, 34.8, 11], target: [-18.4, 25.4, 16], fov: 50 },
        ],
      },
    ],
  },

  yehoyada_yoash: {
    id: 'yehoyada_yoash',
    title: { en: 'Crowning Seven-Year-Old King Yoash in the Azarah', he: 'המלכת יואש בן שבע בעזרת הבית הראשון' },
    sourceBadge: { en: 'Melachim II 11–12 · Divrei HaYamim II 22–24', he: 'מלכים ב׳ י״א–י״ב · דברי הימים ב׳ כ״ב–כ״ד' },
    scenes: [
      {
        id: 'yoash_hidden',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'Six Years Hidden Inside the House of Hashem', he: 'שש שנים במחבוא בבית ה׳' },
        narration: {
          en: 'Asalyah has killed the royal family of Yehudah. Yehosheva, the wife of Yehoyada the Kohen, saves one baby, her brother’s son Yoash. For six years they hide him in the House of Hashem. Rashi explains that it was in the upper chamber of Kodesh HaKodashim. The boy is the last of the House of David.',
          he: 'עתליה איבדה את כל זרע הממלכה. יהושבע, אשת יהוידע הכהן, מצילה תינוק אחד, את יואש בן אחיה. שש שנים הם מחביאים אותו בבית ה׳. מפרש רש״י: בעליית בית קודש הקודשים. הילד הוא הנצר האחרון לבית דוד.',
        },
        citation: {
          en: 'Melachim II 11:1–3 with Rashi · Divrei HaYamim II 22:10–12',
          he: 'מלכים ב׳ י״א, א׳–ג׳ ורש״י · דברי הימים ב׳ כ״ב, י׳–י״ב',
        },
        sourceId: 'rishon_sanctuary_yatzia',
        glide: [
          { t: 0, pos: [-118.2, 25.0, 4.4], target: [-126.2, 22.8, -0.8], fov: 52 },
          { t: 8, pos: [-120.4, 24.0, 2.8], target: [-126.2, 22.6, -0.8], fov: 46 },
        ],
      },
      {
        id: 'yoash_guards',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'King David’s Spears & Shields Surround the Azarah', he: 'חניתות ושלטי דוד המלך מקיפים את העזרה' },
        narration: {
          en: 'In the seventh year Yehoyada shows the king’s son to the officers. On Shabbos he gives them the spears and shields of King David that are kept in the House of Hashem. The Levi’im stand with weapons in hand from the right side of the House to the left, by the Altar and by the House, all around the king.',
          he: 'בשנה השביעית מראה יהוידע לשרי המאות את בן המלך. בשבת הוא נותן להם את החניתות ואת השלטים אשר לדוד המלך, השמורים בבית ה׳. הלוויים עומדים איש וכליו בידו מכתף הבית הימנית עד כתף הבית השמאלית, למזבח ולבית, על המלך סביב.',
        },
        citation: {
          en: 'Melachim II 11:4–11 · Divrei HaYamim II 23:7–10',
          he: 'מלכים ב׳ י״א, ד׳–י״א · דברי הימים ב׳ כ״ג, ז׳–י׳',
        },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [24, 11.0, 22], target: [2.0, 2.8, 0], fov: 54 },
          { t: 10, pos: [20, 10.0, -20], target: [2.0, 2.8, 0], fov: 54 },
        ],
      },
      {
        id: 'yoash_crowned',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: '“Yechi HaMelech!” — Crown & Torah Placed on Yoash', he: '״יחי המלך!״ — הנזר והעדות על ראש יואש' },
        narration: {
          en: 'Yehoyada brings out the king’s son, places on him the crown and the Eidus, the Torah, and anoints him. The people clap their hands and call: “Long live the king!” Seven years old, Yoash stands by the pillar, as is the custom of kings, while the trumpets sound and all the people rejoice.',
          he: 'יהוידע מוציא את בן המלך, נותן עליו את הנזר ואת העדות, היא התורה, ומושח אותו. העם מכים כף וקוראים: ״יחי המלך!״ בן שבע שנים עומד יואש על העמוד כמשפט המלכים, תוקעים בחצוצרות, וכל עם הארץ שמח.',
        },
        citation: { en: 'Melachim II 11:12–14 · Avodah Zarah 44a · Sanhedrin 21b', he: 'מלכים ב׳ י״א, י״ב–י״ד · עבודה זרה מ״ד ע״א · סנהדרין כ״א ע״ב' },
        sourceId: 'musical_instruments',
        glide: [
          { t: 0, pos: [24.1, 7.6, 3.2], target: [14.7, 3.7, -1], fov: 54 },
          { t: 9, pos: [23.2, 4.5, -0.1], target: [14.7, 2.7, -1], fov: 46 },
        ],
      },
      {
        id: 'yoash_chest',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'bikkurim_flute',
        title: { en: 'The Bored Wooden Chest Beside the Altar', he: 'ארון העץ המנוקב לצד המזבח לבדק הבית' },
        narration: {
          en: 'Yoash wants to repair the House that sheltered him, but in the twenty-third year of his reign its breaches are still open. Yehoyada takes a chest, bores a hole in its lid and sets it beside the Altar, on the right as one enters the House. The people bring their silver with joy, and it pays the craftsmen who repair the House.',
          he: 'יואש רוצה לחזק את הבית שבו הוסתר, אך בשנת עשרים ושלוש למלכו עדיין לא תוקן בדק הבית. יהוידע לוקח ארון אחד, נוקב חור בדלתו ונותן אותו אצל המזבח, מימין לנכנס לבית ה׳. העם מביאים את כספם בשמחה, ובו משלמים לעושי המלאכה המחזקים את הבית.',
        },
        citation: { en: 'Melachim II 12:7, 12:10–13 · Divrei HaYamim II 24:8–11', he: 'מלכים ב׳ י״ב, ז׳, י׳–י״ג · דברי הימים ב׳ כ״ד, ח׳–י״א' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [10.5, 7.4, 1.5], target: [17, 2.2, -4], fov: 52 },
          { t: 8, pos: [9.6, 4.8, -2.6], target: [16, 2.1, -5.2], fov: 50 },
        ],
      },
    ],
  },

  rabban_gamliel_shohevah: {
    id: 'rabban_gamliel_shohevah',
    title: { en: 'Rabban Shimon ben Gamliel & The Eight Torches', he: 'רבן שמעון בן גמליאל ושמונה אבוקות של אור' },
    sourceBadge: { en: 'Mishnah Sukkah 5:1–4 · Sukkah 51a–53a', he: 'משנה סוכה ה׳, א׳–ד׳ · סוכה נ״א–נ״ג' },
    scenes: [
      {
        id: 'shohevah_lamps',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'celestial_fire',
        title: { en: 'Four Fifty-Amah Golden Lampstands Illuminate Jerusalem', he: 'ארבע מנורות זהב בנות חמישים אמה מאירות את ירושלים' },
        narration: {
          en: 'As the first day of Sukkos ends, the Kohanim go down to Ezras Nashim. Each golden lampstand is fifty amos high, with four golden bowls at its top and four ladders. Four young Kohanim climb up with jars that hold a hundred and twenty log of oil together. No courtyard in Jerusalem is left without its light.',
          he: 'במוצאי יום טוב הראשון של חג יורדים לעזרת נשים. גובהה של כל מנורת זהב חמישים אמה, ארבעה ספלים של זהב בראשה וארבעה סולמות לה. ארבעה ילדים מפרחי כהונה עולים ובידיהם כדים של שמן, מאה ועשרים לוג בין כולם. לא הייתה חצר בירושלים שאינה מאירה מאור בית השואבה.',
        },
        citation: { en: 'Mishnah Sukkah 5:2–3 · Sukkah 52b–53a', he: 'משנה סוכה ה׳, ב׳–ג׳ · סוכה נ״ב ע״ב–נ״ג ע״א' },
        sourceId: 'shohevah_lampstands',
        glide: [
          { t: 0, pos: [128, 28, 42], target: [76, 32, 0], fov: 66 },
          { t: 11.5, pos: [90.7, 10.9, -12.8], target: [85.8, 8.4, -1.8], fov: 46 },
        ],
      },
      {
        id: 'shohevah_torches',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: 'Eight Flaming Torches — Never Touching One Another', he: 'שמונה אבוקות של אור — ואינן נוגעות זו בזו' },
        narration: {
          en: 'Pious men and men of deeds dance with torches in their hands and sing praises to Hashem. Rabban Shimon ben Gamliel takes eight burning torches. He throws one and catches one, and no torch touches another. When he bows, he presses his two thumbs into the floor, bends down, kisses the floor and rises. This is called kidah.',
          he: 'חסידים ואנשי מעשה מרקדים באבוקות של אור שבידיהם ואומרים שירות ותושבחות. רבן שמעון בן גמליאל נוטל שמונה אבוקות של אור, זורק אחת ונוטל אחת, ואין נוגעות זו בזו. וכשהוא משתחווה נועץ שני גודליו בארץ, שוחה, נושק את הרצפה וזוקף. וזו היא קידה.',
        },
        citation: { en: 'Mishnah Sukkah 5:4 · Sukkah 53a', he: 'משנה סוכה ה׳, ד׳ · סוכה נ״ג ע״א' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [95.0, 11.4, 16.0], target: [77.5, 10.2, 0], fov: 50 },
          { t: 9, pos: [87.7, 11.4, -3], target: [76, 8.8, -4.3], fov: 46 },
        ],
      },
      {
        id: 'shohevah_steps',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'The Fifteen Shir HaMa’alos on the Semicircular Steps', he: 'חמש עשרה שיר המעלות על חמש עשרה המדרגות' },
        narration: {
          en: 'The Levi’im stand on the fifteen steps that go down from Ezras Yisrael to Ezras Nashim. The steps correspond to the fifteen Songs of Ascent in Tehillim. With harps, lyres, cymbals and instruments without number they sing through the night, while Kohanim stand among them with the trumpets.',
          he: 'הלוויים עומדים על חמש עשרה המעלות היורדות מעזרת ישראל לעזרת נשים, כנגד חמישה עשר שיר המעלות שבתהלים. בכינורות, בנבלים, במצלתיים ובכלי שיר בלא מספר הם אומרים שירה כל הלילה, ועמהם כהנים בחצוצרות.',
        },
        citation: { en: 'Mishnah Sukkah 5:4 · Middos 2:5', he: 'משנה סוכה ה׳, ד׳ · מדות ב׳, ה׳' },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [66, 13.8, 16], target: [37, 9.0, 0], fov: 50 },
          { t: 8, pos: [46.8, 12.3, -11.2], target: [35.1, 9.8, -9.9], fov: 46 },
        ],
      },
      {
        id: 'shohevah_dawn',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: '“Our Eyes Are Unto Hashem!” — Dawn Trumpets at the East Gate', he: '״אנו לי־ה ולי־ה עינינו!״ — תקיעות השחר בשער המזרח' },
        narration: {
          en: 'When the rooster crows, two Kohanim at the upper gate sound Tekiah, Teruah, Tekiah. They sound again on the tenth step and again in the court, and walk on to the gate that leads out to the east. There they turn to the west and say: “Our fathers in this place turned their backs to the Heichal. But we are to Hashem, and to Hashem are our eyes.”',
          he: 'קרא הגבר — שני כהנים שבשער העליון תוקעים ומריעים ותוקעים. הגיעו למעלה עשירית — תקעו והריעו ותקעו, הגיעו לעזרה — תקעו והריעו ותקעו, עד שמגיעים לשער היוצא מזרחה. שם הופכים פניהם למערב ואומרים: ״אבותינו שהיו במקום הזה, אחוריהם אל היכל ה׳, ואנו לי־ה, ולי־ה עינינו״.',
        },
        citation: { en: 'Mishnah Sukkah 5:4 · Yechezkel 8:16', he: 'משנה סוכה ה׳, ד׳ · יחזקאל ח׳, ט״ז' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [144, 11.4, 11], target: [160, 8.8, 0], fov: 50 },
          { t: 10, pos: [148, 12.2, 8], target: [60, 14.0, 0], fov: 54 },
        ],
      },
    ],
  },

  chanukah_menorah: {
    id: 'chanukah_menorah',
    title: { en: 'Chashmonaim Purify the Temple & Oil Miracle', he: 'טיהור המקדש בידי החשמונאים ונס פך השמן' },
    sourceBadge: { en: 'Middos 1:6, 3:4 · Avodah Zarah 52b · Shabbos 21b · Menachos 28b', he: 'מדות א׳, ו׳; ג׳, ד׳ · עבודה זרה נ״ב ע״ב · שבת כ״א ע״ב · מנחות כ״ח ע״ב' },
    // Middos 1:6: the stones lay in the northeast chamber of Beis HaMoked. Scene 2 frames them inside a vaulted northeast chamber alcove beside the northern Azarah wall.
    // Megillas Ta’anis, 25 Kislev: the Chashmonaim built the Altar and whitewashed it with lime. The gloss on 23 Marcheshvan speaks of stones put away until Eliyahu comes.
    scenes: [
      {
        id: 'chashmonaim_stone_council',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'What Should Be Done With the Stones?', he: '״היכי נעביד?״' },
        narration: {
          en: 'The Greek kings have defiled the stones of the Mizbeach. The Chashmonaim ask what can be done. If they break the stones, the stones will not be whole, as the Torah requires for the Mizbeach. If they cut them, iron will be lifted over them, which the Torah forbids. And stones that served Hashem should not be put to ordinary use.',
          he: 'מלכי יוון שיקצו את אבני המזבח, ובני חשמונאי דנים מה לעשות בהן. אם ישברו אותן, לא יהיו עוד ״אבנים שלמות״ כפי שאמרה תורה. אם ינסרו אותן, יעברו על ״לא תניף עליהם ברזל״. ואבנים ששימשו לגבוה, אין זה מן הראוי שישתמש בהן הדיוט.',
        },
        citation: { en: 'Avodah Zarah 52b · Devarim 27:5–6', he: 'עבודה זרה נ״ב ע״ב · דברים כ״ז, ה׳–ו׳' },
        sourceId: 'sheni_beis_hamoked',
        glide: [
          { t: 0, pos: [-47, 22.8, -54], target: [-33, 17.8, -40], fov: 54 },
          { t: 8, pos: [-39.7, 21.3, -45.9], target: [-29.5, 18.8, -40], fov: 46 },
        ],
      },
      {
        id: 'chashmonaim_moked_storage',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Stored in the Northeast Chamber', he: '״בה גנזו בני חשמונאי את אבני המזבח״' },
        narration: {
          en: 'Beis HaMoked has four small chambers. In the northeast chamber the Chashmonaim put away the stones of the Mizbeach with honor and care. Megillas Ta’anis also tells of stones kept aside until Eliyahu comes and testifies whether they are tamei or tahor. (The Ezra model does not build Beis HaMoked, because its place then is not recorded. The chamber here is a stage set.)',
          he: 'ארבע לשכות היו בבית המוקד. ״מזרחית צפונית, בה גנזו בני חשמונאי את אבני המזבח ששיקצום מלכי יוון״. במגילת תענית מסופר גם על אבנים שהונחו בכבוד ״עד שיבוא אליהו ויעיד עליהם אם טמאות ואם טהורות״. (בדגם של בית עזרא בית המוקד אינו בנוי, כי מקומו אז לא נתפרש. הלשכה שלפנינו היא תפאורה.)',
        },
        citation: { en: 'Mishnah Middos 1:6 · Avodah Zarah 52b · Megillas Ta’anis, 23 Marcheshvan', he: 'משנה מדות א׳, ו׳ · עבודה זרה נ״ב ע״ב · מגילת תענית, כ״ג במרחשוון' },
        sourceId: 'sheni_beis_hamoked',
        glide: [
          { t: 0, pos: [-57, 22.6, -39.5], target: [-72, 17.8, -52], fov: 54 },
          { t: 10, pos: [-61, 20.8, -43], target: [-72, 18, -52], fov: 52 },
        ],
      },
      {
        id: 'chashmonaim_new_whole_stones',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'Whole Stones, Untouched by Iron', he: '״אבנים שלמות שלא הונף עליהן ברזל״' },
        narration: {
          en: 'New stones are dug from deep, untouched soil. The Kohanim check each one, because a chip or the touch of iron makes it unfit. The Mishnah explains: iron was made to shorten a person’s life, and the Mizbeach was made to lengthen it. What shortens should not be lifted over what lengthens.',
          he: 'חופרים ״למטה מן הבתולה״ ומביאים אבנים חדשות ושלמות. הכהנים בודקים כל אבן, שהרי הברזל פוסל בנגיעה, ופגימה פוסלת. ״הברזל נברא לקצר ימיו של אדם, והמזבח נברא להאריך ימיו של אדם. אינו בדין שיונף המקצר על המאריך״.',
        },
        citation: { en: 'Mishnah Middos 3:4 · Devarim 27:5–6 · Rambam, Beis HaBechirah 1:14–16', he: 'משנה מדות ג׳, ד׳ · דברים כ״ז, ה׳–ו׳ · רמב״ם הלכות בית הבחירה א׳, י״ד–ט״ז' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [18.5, 22.8, 31], target: [5.2, 18, 20], fov: 54 },
          { t: 8, pos: [-1.4, 20.3, 26], target: [8.9, 18.8, 20], fov: 46 },
        ],
      },
      {
        id: 'chashmonaim_whitewash_tamid',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'White With Lime and Ready for the Tamid', he: '״ובנו את המזבח ושדוהו בשיד״' },
        narration: {
          en: 'The Chashmonaim enter the Sanctuary courtyard, build the Mizbeach, and whiten it with lime. The Mishnah teaches that no iron trowel may be used for this, so that iron will not touch a stone and make it unfit. A cloth is used instead. Now the Mizbeach is pure, and the morning Tamid is offered on it again.',
          he: 'בית חשמונאי נכנסים לעזרה, ״ובנו את המזבח ושדוהו בשיד״. את הסיד מורחים במפה ולא ״בכפיס של ברזל, שמא ייגע וייפסל״. המזבח עומד בטהרתו, ותמיד של שחר קרב עליו שוב.',
        },
        citation: { en: 'Megillas Ta’anis, 25 Kislev · Mishnah Middos 3:4', he: 'מגילת תענית, כ״ה בכסלו · משנה מדות ג׳, ד׳' },
        sourceId: 'avodah_mizbeach',
        glide: [
          { t: 0, pos: [19, 22.6, 24], target: [4, 18.4, 13], fov: 54 },
          { t: 8, pos: [-0.8, 22.6, 22], target: [6, 18.8, 12.7], fov: 46 },
        ],
      },
      {
        id: 'chanukah_cruse',
        era: 'bayis_sheni_ezra',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: 'Seven Iron Spits & One Cruse Bearing the Kohen Gadol’s Seal', he: 'שבעה שפודין של ברזל ופך אחד חתום בחותמו של כהן גדול' },
        narration: {
          en: 'The golden Menorah is gone. The Chashmonaim make a Menorah from seven iron spits, overlaid with tin. They search the Heichal for oil, and all of it has been touched by the Greeks. Then they find one jar that still bears the seal of the Kohen Gadol.',
          he: 'מנורת הזהב איננה. בני חשמונאי עושים מנורה משבעה שיפודים של ברזל וחיפו אותם בבדיל. הם מחפשים שמן בהיכל, וכל השמנים נטמאו. ואז הם מוצאים פך אחד של שמן שהיה מונח בחותמו של כהן גדול.',
        },
        citation: { en: 'Shabbos 21b · Rosh Hashanah 24b · Menachos 28b', he: 'שבת כ״א ע״ב · ראש השנה כ״ד ע״ב · מנחות כ״ח ע״ב' },
        sourceId: 'ezra_hasmonean_menorah',
        glide: [
          { t: 0, pos: [-85, 25.8, 1.5], target: [-97.8, 24.4, 5.2], fov: 48 },
          { t: 11, pos: [-90, 25.0, 2.2], target: [-98.2, 24.2, 5.6], fov: 44 },
        ],
      },
      {
        id: 'chanukah_kindling',
        era: 'bayis_sheni_ezra',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'celestial_fire',
        title: { en: 'One Day’s Oil Burns Miraculously for Eight Days', he: 'שמן ליום אחד מאיר בנס שמונה ימים' },
        narration: {
          en: 'The jar holds oil for one day. A Kohen pours it into the seven lamps and lights them, and a miracle happens. The lamps burn for eight days.',
          he: 'אין בפך אלא שמן להדליק יום אחד. כהן יוצק ממנו לשבעת הנרות ומדליק אותם, ונעשה נס. מן הפך הזה מדליקים שמונה ימים.',
        },
        citation: { en: 'Shabbos 21b · Rambam Hilchos Megillah VeChanukah 3:2', he: 'שבת כ״א ע״ב · רמב״ם הלכות מגילה וחנוכה ג׳, ב׳' },
        sourceId: 'ezra_hasmonean_menorah',
        glide: [
          { t: 0, pos: [-112, 31.1, -2.7], target: [-96.7, 25.9, 4.7], fov: 54 },
          { t: 8, pos: [-108.4, 27.4, 5.9], target: [-96.7, 24.8, 4.7], fov: 46 },
        ],
      },
      {
        id: 'chanukah_hallel',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'Eight Days of Hallel & Thanksgiving for All Generations', he: 'שמונת ימי הלל והודאה לכל הדורות' },
        narration: {
          en: 'In those eight days the people press new, pure oil. In the Azarah the Kohanim, the Levi’im and all Israel sing Hallel and thank Hashem. The next year the Sages establish these eight days as days of Hallel and thanksgiving, for all generations.',
          he: 'באותם שמונה ימים כותשים זיתים ומוציאים מהם שמן טהור. בעזרה אומרים הכהנים, הלוויים וכל ישראל הלל ומודים לה׳. לשנה אחרת קבעום ועשאום ימים טובים בהלל ובהודאה, לדורות עולם.',
        },
        citation: { en: 'Shabbos 21b · Rambam Hilchos Megillah VeChanukah 3:3', he: 'שבת כ״א ע״ב · רמב״ם הלכות מגילה וחנוכה ג׳, ג׳' },
        sourceId: 'leviim_choir',
        glide: [
          { t: 0, pos: [22, 22.8, 18], target: [11, 19.0, 0], fov: 52 },
          { t: 10, pos: [22, 23.5, -14], target: [11, 19.2, 0], fov: 52 },
        ],
      },
    ],
  },
};

/** Use one declaration for the camera and the complete cast, including instanced crowds and effects. */
export const SURVEYED_STORY_SCENES: ReadonlySet<string> = new Set(
  Object.values(TANACH_STORIES).flatMap(({ scenes }) => scenes.filter(s => s.surveyedCamera).map(s => s.id)),
);

/** Resolve any canonical or legacy story ID (e.g. `?story=chashmonaim_altar_stones` → `'chanukah_menorah'`). */
export function resolveStoryId(id: string | null | undefined): StoryId | null {
  if (!id) return null;
  const canonical = STORY_ID_ALIASES[id] ?? id;
  return Object.hasOwn(TANACH_STORIES, canonical) ? (canonical as StoryId) : null;
}

/** Look up a Tanach/Gemara story spec by canonical or aliased ID. */
export function getTanachStory(id: string | null | undefined): TanachStorySpec | undefined {
  const resolved = resolveStoryId(id);
  return resolved ? TANACH_STORIES[resolved] : undefined;
}
