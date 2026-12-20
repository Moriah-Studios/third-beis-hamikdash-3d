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
import type { StoryId } from './grandeur';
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
          en: 'Year after year, Elkanah and Chanah ascend from Ramasayim to the stone-walled Sanctuary of Shiloh roofed with the Mishkan’s woven tapestries.',
          he: 'מימים ימימה עולים אלקנה וחנה מהר אפרים אל משכן שילה — קירות אבן ומעליהם יריעות המשכן.',
        },
        citation: { en: 'Shmuel I 1:3, 1:9 · Zevachim 118b', he: 'שמואל א׳ א׳, ג׳, ט׳ · זבחים קי״ח ע״ב' },
        sourceId: 'shiloh_kodashim_kalim',
        glide: [
          { t: 0, pos: [-14, 6.2, 17], target: [-32, 2.2, 5], fov: 50 },
          { t: 10, pos: [-32, 6.0, 4], target: [-54, 3.0, 3], fov: 50 },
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
          en: 'Standing before the Heichal while Eli HaKohen sits upon his seat by the doorpost, Chanah pours out her heart in whisper-quiet Amidah — teaching all generations the laws of prayer.',
          he: 'בעומדה לפני היכל ה׳ ועלי הכהן יושב על הכיסא על מזוזת ההיכל, שופכת חנה את ליבה בלחש ומלמדת את כל הדורות הלכות תפילה.',
        },
        citation: { en: 'Shmuel I 1:12–13 · Berachos 31a–b', he: 'שמואל א׳ א׳, י״ב–י״ג · ברכות ל״א ע״א–ע״ב' },
        sourceId: 'shiloh_doorpost_eli',
        glide: [
          { t: 0, pos: [-78, 4.8, 10], target: [-93, 3.4, 2.5], fov: 48 },
          { t: 11, pos: [-84, 4.2, 7.5], target: [-94, 3.2, 3.0], fov: 46 },
        ],
      },
      {
        id: 'chanah_blessing',
        era: 'shiloh',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“Go in Peace — Hashem Grant Your Request”', he: '״לכי לשלום ואלוקי ישראל יתן את שלתך״' },
        narration: {
          en: 'Realizing her profound devotion, Eli blesses her with Ruach HaKodesh. Her face is no longer downcast, and within the year she cradles young Shmuel HaNavi.',
          he: 'בהכירו את עומק תפילתה מברך אותה עלי ברוח הקודש: ״לכי לשלום״ — ופניה לא היו לה עוד, ולתקופת הימים נולד שמואל הנביא.',
        },
        citation: { en: 'Shmuel I 1:17–20', he: 'שמואל א׳ א׳, י״ז–כ׳' },
        sourceId: 'shiloh_doorpost_eli',
        glide: [
          { t: 0, pos: [-82, 4.6, -6], target: [-93, 3.2, 2.0], fov: 46 },
          { t: 10, pos: [-86, 4.2, -3], target: [-95, 3.4, 2.0], fov: 46 },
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
          en: 'Chanah returns with three bulls and dedicates young Shmuel to serve Hashem at Shiloh. The Ner Elokim burns on the Menorah in the Kodesh. Beyond the Paroches, the Aron HaBris stands in the Devir.',
          he: 'חנה שבה לשילה ומקדישה את שמואל הנער לשרת את ה׳ במשכן. נר אלוקים דולק במנורה שבקודש. מעבר לפרוכת עומד ארון הברית בדביר.',
        },
        citation: { en: 'Shmuel I 1:27–28 · 3:3', he: 'שמואל א׳ א׳, כ״ז–כ״ח · ג׳, ג׳' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [-80, 5.2, 10], target: [-92, 2.8, 1.0], fov: 48 },
          { t: 10, pos: [-82, 6.5, -10], target: [-93, 3.0, 0.5], fov: 48 },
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
          en: 'Seven years of silent quarry-cut ashlar and Lebanon cedar culminate in Tishrei. Elders and tribes fill the great Outer Court before the two bronze pillars Yachin and Boaz.',
          he: 'לאחר שבע שנות בנייה בדממה באבן שלמה וארזי לבנון נקהלים זקני ישראל ושבטיו בחצר החיצונה לפני עמודי יכין ובועז.',
        },
        citation: { en: 'Melachim I 8:1–4', he: 'מלכים א׳ ח׳, א׳–ד׳' },
        sourceId: 'rishon_sanctuary_yatzia',
        glide: [
          { t: 0, pos: [22, 10.5, 22], target: [4, 5.0, 0], fov: 52 },
          { t: 10, pos: [20, 9.5, 16], target: [-10, 6.5, 0], fov: 52 },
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
          en: 'The Kohanim carry the Aron HaBris between the golden Heichal walls into the cedar-and-gold Devir beneath the outstretched wings of the two colossal Cheruvim — and a radiant Cloud fills the House!',
          he: 'הכהנים נושאים את ארון הברית דרך היכל הזהב אל תוך הדביר תחת כנפי הכרובים הענקיים — וענן כבוד ה׳ ממלא את הבית!',
        },
        citation: { en: 'Melachim I 8:6–11 · Shabbos 30a', he: 'מלכים א׳ ח׳, ו׳–י״א · שבת ל׳ ע״א' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [-90, 6.2, 2.8], target: [-101, 2.6, 0], fov: 50 },
          { t: 11, pos: [-110, 5.4, 0.8], target: [-122.5, 3.2, 0], fov: 48 },
        ],
      },
      {
        id: 'shlomo_prayer',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: '“Even the Heavens Cannot Contain You”', he: '״הנה השמים ושמי השמים לא יכלכלוך״' },
        narration: {
          en: 'Standing before the massive twenty-amah bronze Altar beside the Molten Sea on twelve oxen, King Shlomo spreads his palms heavenward, praying that Hashem hear every prayer turned toward this House.',
          he: 'בעומדו לפני מזבח הנחושת העצום וים שלמה שעל שנים עשר הבקר, פורש שלמה כפיו השמימה ומתפלל שישמע ה׳ כל תפילה הפונה אל הבית הזה.',
        },
        citation: { en: 'Melachim I 8:22–30, 8:54', he: 'מלכים א׳ ח׳, כ״ב–ל׳, נ״ד' },
        sourceId: 'rishon_bronze_altar',
        glide: [
          { t: 0, pos: [21, 8.8, 16], target: [-2, 4.8, 0], fov: 50 },
          { t: 11, pos: [17, 8.2, -16], target: [-6, 5.8, 0], fov: 50 },
        ],
      },
      {
        id: 'shlomo_fire',
        era: 'bayis_rishon',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'celestial_fire',
        title: { en: 'Heavenly Fire Descends & Fourteen Days of Joy', he: 'אש יורדת מן השמים וארבעה עשר ימי שמחה' },
        narration: {
          en: 'Fire descends from Heaven onto the Altar as all Israel bows upon the stone pavement crying “Ki tov, ki le’olam chasdo!” — celebrating seven days of dedication plus the seven days of Sukkos.',
          he: 'אש יורדת מן השמים אל המזבח וכל בני ישראל כורעים על הרצפה ומודים ״כי טוב כי לעולם חסדו״ בשבעת ימי החנוכה ושבעת ימי חג הסוכות.',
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
        audioCue: 'shofar_fanfare',
        title: { en: 'Miracle 1: The Lot “LaHashem” Always in His Right Hand', he: 'נס ראשון: גורל ״לה׳״ עולה בימינו תמיד' },
        narration: {
          en: 'Throughout all forty years that Shimon HaTzaddik served as Kohen Gadol in the Second Temple, every Yom Kippur, as he stood in his white linen garments (Bigdei Lavan) at the goat lottery, the plain boxwood lot (eshkeroa) “LaHashem” miraculously came up in his right hand. Golden lots came only later, with Ben Gamla.',
          he: 'כל ארבעים שנה ששימש שמעון הצדיק ככהן גדול בבית שני, בכל יום כיפור, בשעה שעמד בבגדי לבן להטיל גורלות על השעירים, היה גורל ״לה׳״ — גורל פשוט של אשכרוע — עולה בימינו בלא יוצא מן הכלל. גורלות של זהב נעשו רק אחר כך, בימי בן גמלא.',
        },
        citation: { en: 'Yoma 37a, 39a', he: 'יומא ל״ז ע״א, ל״ט ע״א' },
        sourceId: 'kalpi_goralos',
        glide: [
          { t: 0, pos: [3.2, 20.2, -26.5], target: [6.5, 18.0, -15.0], fov: 46 },
          { t: 10, pos: [1.8, 19.6, -27.5], target: [6.5, 18.0, -15.0], fov: 46 },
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
          en: 'Before the towering Ulam doorway, the crimson wool thread tied for Yom Kippur invariably turned pure white as snow — proclaiming open Divine forgiveness across Israel.',
          he: 'לפני פתח האולם המתנשא הייתה לשון של זהורית הופכת לבנה כשלג מדי שנה — אות גלוי לסליחת עוונותיהם של ישראל.',
        },
        citation: { en: 'Yoma 39a · Yeshayahu 1:18', he: 'יומא ל״ט ע״א · ישעיהו א׳, י״ח' },
        sourceId: 'ulam',
        glide: [
          { t: 0, pos: [-30.5, 20.5, -13], target: [-43, 25.8, 0], fov: 54 },
          { t: 10, pos: [-32.0, 20.0, -9], target: [-43, 25.8, 0], fov: 52 },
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
          en: 'Inside the golden Heichal, though each cup received the exact same half-log of pure olive oil, the Ner HaMa’aravi burned continuously day and night, lighting all the other lamps from its flame.',
          he: 'בתוך ההיכל היה הנר המערבי דולק ברציפות יום ולילה אף שלא נתנו בו שמן יותר משאר הנרות, וממנו היו מדליקים את שאר הנרות.',
        },
        citation: { en: 'Yoma 39a · Shabbos 22b', he: 'יומא ל״ט ע״א · שבת כ״ב ע״ב' },
        sourceId: 'menorah',
        glide: [
          { t: 0, pos: [-86.5, 25.7, 7.6], target: [-99, 24.9, 6.8], fov: 48 },
          { t: 10, pos: [-90.5, 25.3, 6.8], target: [-99.2, 25.0, 7.1], fov: 45 },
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
          en: 'Once the Kohanim arranged the morning fire on the Mizbeach and added the two required logs, the fire needed no further wood that day — and blessing rested in the Omer, Two Loaves, and Lechem HaPanim.',
          he: 'לאחר שסידרו הכהנים את המערכה בבוקר והוסיפו את שני גזירי העצים כמצוותם, לא נזקקו עוד לעצים כל אותו היום, וברכה הייתה משולחת בעומר, בשתי הלחם ובלחם הפנים.',
        },
        citation: { en: 'Yoma 39a–b', he: 'יומא ל״ט ע״א–ע״ב' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [18, 25.0, 35], target: [-11, 16.5, 11], fov: 56 },
          { t: 10, pos: [12, 24.5, 31], target: [-11, 17.5, 8], fov: 54 },
        ],
      },
    ],
  },

  agrippas_bikkurim: {
    id: 'agrippas_bikkurim',
    title: { en: 'King Agrippas Carrying His Bikkurim Basket', he: 'אגריפס המלך נושא טנא ביכורים על כתפו' },
    sourceBadge: { en: 'Bikkurim 3:3–6 · Sotah 41a', he: 'ביכורים ג׳, ג׳–ו׳ · סוטה מ״א ע״א' },
    scenes: [
      {
        id: 'agrippas_steps',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'bikkurim_flute',
        title: { en: 'The Flutes & Gilded Ox Ascend Toward Jerusalem', he: 'החליל והשור שקרניו מצופות זהב עולים לירושלים' },
        narration: {
          en: 'Before Herod’s towering Southern Wall and broad Chuldah Steps, farmers from every district march behind a gilded-horn ox crowned with olive leaves as Jerusalem’s artisans rise in their doorways.',
          he: 'למרגלות הכותל הדרומי והמעלות הרחבות צועדים מביאי הביכורים אחרי השור שקרניו מצופות זהב ועטרת זית בראשו, ואומני ירושלים קמים לברכם לשלום.',
        },
        citation: { en: 'Bikkurim 3:3', he: 'משנה ביכורים ג׳, ג׳' },
        sourceId: 'herodian_retaining_enclosure',
        glide: [
          { t: 0, pos: [-84, -77, 540], target: [-98, -94.0, 566], fov: 50 },
          { t: 10, pos: [-85, -77, 536], target: [-98, -93.5, 560], fov: 50 },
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
          en: 'Upon reaching Har HaBayis, every pilgrim — even King Agrippas himself — lifts his own Bikkurim basket onto his shoulder and walks humbly toward the Azarah beneath the gleaming marble Sanctuary.',
          he: 'בהגיעם אל הר הבית נוטל כל אדם — ואפילו אגריפס המלך בעצמו — את סל הביכורים על כתפו ונכנס בענווה עד שמגיע לעזרה.',
        },
        citation: { en: 'Bikkurim 3:4', he: 'משנה ביכורים ג׳, ד׳' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [110, 11.5, 16], target: [86, 7.2, 4], fov: 50 },
          { t: 10, pos: [82, 11.0, 14], target: [54, 10.0, 2], fov: 52 },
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
          en: 'As the king steps through Sha’ar Nikanor into the Azarah, the Levitical choir on the Duchan bursts into Psalm 30: “I will exalt You, Hashem, for You have lifted me up!”',
          he: 'בהיכנסו בשער ניקנור אל תוך העזרה פוצחים הלוויים בשיר: ״ארוממך ה׳ כי דליתני ולא שימחת אויביי לי!״',
        },
        citation: { en: 'Bikkurim 3:4 · Tehillim 30:2', he: 'משנה ביכורים ג׳, ד׳ · תהילים ל׳, ב׳' },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [4, 21.0, 16], target: [20, 18.2, 1], fov: 52 },
          { t: 10, pos: [6, 20.5, 12], target: [16, 18.5, 1], fov: 50 },
        ],
      },
      {
        id: 'agrippas_tenufah',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'Tenufah & Mikra Bikkurim at the Southwest Horn', he: 'תנופה ומקרא ביכורים בצד המזבח' },
        narration: {
          en: 'Standing beside the great Altar, the Kohen places his hands beneath the basket and waves it with the pilgrim during “Arami Oved Avi” — then sets it beside the Altar and bows in gratitude.',
          he: 'לצד המזבח מניח הכהן ידו תחת ידי המביא ומניפים יחד בקריאת ״ארמי אובד אבי״, מניח בצד המזבח, משתחווה ויוצא בשמחה.',
        },
        citation: { en: 'Bikkurim 3:6 · Devarim 26:5–10', he: 'משנה ביכורים ג׳, ו׳ · דברים כ״ו, ה׳–י׳' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [-36.5, 22.8, 37.5], target: [-24.5, 19.8, 17.5], fov: 54 },
          { t: 10, pos: [-34.5, 23.4, 34.5], target: [-24.0, 20.2, 16.5], fov: 53 },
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
        sourceId: 'sheni_empty_devir',
        glide: [
          { t: 0, pos: [-47, 8.5, 28], target: [-82, 1.8, 1.0], fov: 54 },
          { t: 5.5, pos: [-51, 7.5, 23], target: [-83, 1.5, 1.0], fov: 52 },
          { t: 12, pos: [-54, 7.0, 20], target: [-76, 1.8, 1.0], fov: 52 },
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
          { t: 0, pos: [-92, 8.0, 21], target: [-74, -0.8, 4.6], fov: 48 },
          { t: 14, pos: [-89, 7.2, 18.5], target: [-74, -0.6, 4.2], fov: 46 },
          { t: 29, pos: [-86, 6.8, 17], target: [-72, 0.2, 3.5], fov: 46 },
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
          { t: 0, pos: [214, 3.2, 16], target: [176, 2.8, 16], fov: 46 },
          { t: 6, pos: [210, 9, 30], target: [150, 9, 14], fov: 52 },
          { t: 14, pos: [204, 14, 40], target: [-40, 30, 6], fov: 62 },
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
          en: 'From beneath the threshold of Kodesh HaKodashim the spring of Yechezkel 47 flows past the Altar and out beneath the Outer East Gate. Beyond the gate — outside Har HaBayis, where no tree may be planted within (Devarim 16:21) — the stream widens into a healing river, and fruit trees line both of its banks, bearing new fruit every month, their leaves for healing (Yechezkel 47:12). Bimheirah b’yameinu!',
          he: 'מתחת למפתן קודש הקודשים יוצא המעיין שבנבואת יחזקאל מ״ז, חולף ליד המזבח ויוצא מתחת לשער המזרח החיצון. מעבר לשער — מחוץ להר הבית, שאין נוטעים בו אילן כלל (דברים ט״ז, כ״א) — הנחל מתרחב לנהר מרפא, ועל שתי גדותיו עצי מאכל, ״לחדשיו יבכר… והיה פריו למאכל ועלהו לתרופה״ (יחזקאל מ״ז, י״ב). במהרה בימינו!',
        },
        citation: { en: 'Yechezkel 47:1–12 · Yoma 77b · Devarim 16:21', he: 'יחזקאל מ״ז, א׳–י״ב · יומא ע״ז ע״ב · דברים ט״ז, כ״א' },
        sourceId: 'prophetic_spring',
        glide: [
          { t: 0, pos: [412, 26, 98], target: [316, -34, 14], fov: 56 },
          { t: 7, pos: [374, 20, 68], target: [298, -28, 12], fov: 56 },
          { t: 14, pos: [316, 12, 28], target: [224, 6, 4], fov: 56 },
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
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'The Golden Flask from Shiloach', he: 'צלוחית הזהב ממעיין השילוח בשער המים' },
        narration: {
          en: 'On Sukkos morning, the joyous procession ascends from the Shiloach spring carrying a gleaming three-log golden flask of living water. Entering Sha’ar HaMayim on the south side of the Azarah, Kohanim sound Tekiah–Teruah–Tekiah on silver trumpets as pilgrims lift their lulavim and golden esrogim.',
          he: 'בבוקר חג הסוכות עולה התהלוכה השמחה ממעיין השילוח עם צלוחית זהב המכילה שלושה לוגים של מים חיים. עם הכניסה בשער המים שבדרום העזרה תוקעים הכהנים בחצוצרות הכסף תקיעה, תרועה ותקיעה וההמונים מניפים לולבים ואתרוגים.',
        },
        citation: { en: 'Mishnah Sukkah 4:9 · Yeshayahu 12:3', he: 'משנה סוכה ד׳, ט׳ · ישעיהו י״ב, ג׳' },
        sourceId: 'shiloach_pilgrimage',
        glide: [
          { t: 0, pos: [-34, 21.5, 45], target: [-19, 18.5, 57], fov: 52 },
          { t: 10, pos: [-32, 20.5, 41], target: [-16, 18.5, 51], fov: 50 },
        ],
      },
      {
        id: 'esrog_feet_pour',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: '“Raise Your Hands!” — The Sadducee’s Defiance', he: '״הגבה ידך!״ — הצדוקי מנסך על גבי רגליו' },
        narration: {
          en: 'Atop the southwest corner of the Mizbeach stand the two silver bowls (sefalim) for wine and water. Because a Sadducee Kohen Gadol rejected the Oral Law of Nisuch HaMayim (Halachah LeMoshe MiSinai), he deliberately tilts the golden flask downward and pours the sacred water onto his own feet instead of into the silver funnel!',
          he: 'בקרן הדרומית־מערבית של המזבח קבועים שני ספלי הכסף ליין ולמים. כהן גדול צדוקי שכפר בהלכה למשה מסיני של ניסוך המים מטה במכוון את צלוחית הזהב כלפי מטה ושופך את המים המקודשים על גבי רגליו במקום אל תוך הספל!',
        },
        citation: { en: 'Mishnah Sukkah 4:9 · Sukkah 48b · Tosefta Sukkah 3:16', he: 'משנה סוכה ד׳, ט׳ · סוכה מ״ח ע״ב · תוספתא סוכה ג׳, ט״ז' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [-35.5, 29.5, 22.5], target: [-24.5, altarTopY + 1.2, 11.5], fov: 46 },
          { t: 11, pos: [-32.0, 28.2, 20.5], target: [-24.6, altarTopY + 0.8, 11.4], fov: 42 },
        ],
      },
      {
        id: 'esrog_pelted',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'shofar_fanfare',
        title: { en: 'A Storm of Esrogim in the Azarah', he: 'גשם של אתרוגים בעזרה — פגימת קרן המזבח' },
        narration: {
          en: 'Instantly the assembled pilgrims in the Azarah cry out in righteous outrage and pelt the rebellious Kohen Gadol with their golden esrogim! Bright citrons arc through the sunlit courtyard onto the southwest corner of the Altar — so fiercely that the corner horn (keren) of the Mizbeach is chipped that very day.',
          he: 'מיד זועקים כל עולי הרגל הנאספים בעזרה ורוגמים את הכהן הגדול הצדוקי באתרוגיהם! אתרוגים זהובים עפים בקשתות צפופות לעבר הקרן הדרומית־מערבית של המזבח — ובעוצמת הרגימה נפגמה באותו היום קרן המזבח.',
        },
        citation: { en: 'Mishnah Sukkah 4:9 · Sukkah 48b', he: 'משנה סוכה ד׳, ט׳ · סוכה מ״ח ע״ב' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [-46.5, 29.5, 42.5], target: [-28.0, 19.0, 18.0], fov: 58 },
          { t: 6, pos: [-41.0, 30.5, 31.5], target: [-25.5, altarTopY - 1.0, 13.5], fov: 54 },
          { t: 11, pos: [-35.5, 29.0, 24.5], target: [-25.0, altarTopY + 0.5, 12.5], fov: 50 },
        ],
      },
      {
        id: 'esrog_salt_horn',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: 'The Lump of Salt & The Cry “Hagbah Yadecha!”', he: 'בול של מלח בקרן המזבח והקריאה ״הגבה ידך!״' },
        narration: {
          en: 'Because an altar stone chipped enough to catch a fingernail is invalid, they press a glistening block of Sodom salt into the damaged southwest horn — not to validate it for sacrifice, but out of honor for the Mizbeach so it never stands visibly blemished. After the altar is repaired, at each Sukkos Israel cries to the officiating Kohen: “Raise your hands!”',
          he: 'מאחר שאבן מזבח שנפגמה כדי חגירת ציפורן פסולה, מביאים בול של מלח סדומית ומהדקים אותו בקרן הדרומית־מערבית — לא כדי להכשירו לעבודה אלא מפני כבוד המזבח שלא ייראה פגום. לאחר תיקון המזבח קוראים כל ישראל למנסך: ״הגבה ידך!״',
        },
        citation: { en: 'Sukkah 48b · Chullin 18a · Mishnah Sukkah 4:9', he: 'סוכה מ״ח ע״ב · חולין י״ח ע״א · משנה סוכה ד׳, ט׳' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [-32.5, 27.6, 19.5], target: [-26.2, altarTopY + 0.7, 13.4], fov: 42 },
          { t: 11, pos: [-38.5, 26.8, 27.5], target: [-25.2, altarTopY - 0.6, 13.8], fov: 50 },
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
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'Six Years Hidden Inside the House of Hashem', he: 'שש שנים במחבוא בבית ה׳' },
        narration: {
          en: 'Rescued as an infant from wicked Athaliah by his aunt Yehosheva and Yehoyada HaKohen Gadol, the last surviving heir of the House of David grows up secretly for six years within the chambers of the First Temple.',
          he: 'יהושבע ויהוידע הכהן הגדול מצילים את יואש התינוק מיד עתליה, ובמשך שש שנים גדל שריד בית דוד בסתר בחדרי בית המקדש הראשון.',
        },
        citation: { en: 'Melachim II 11:2–3 · Divrei HaYamim II 22:11–12', he: 'מלכים ב׳ י״א, ב׳–ג׳ · דברי הימים ב׳ כ״ב, י״א–י״ב' },
        sourceId: 'kohen_gadol',
        glide: [
          { t: 0, pos: [-20, 6.2, -16], target: [-33, 3.0, -9], fov: 46 },
          { t: 10, pos: [-24, 5.4, -12], target: [-35, 2.8, -8], fov: 44 },
        ],
      },
      {
        id: 'yoash_guards',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'King David’s Spears & Shields Surround the Azarah', he: 'חניתות ושלטי דוד המלך מקיפים את העזרה' },
        narration: {
          en: 'In the seventh year on Shabbos, Yehoyada brings out King David’s spears and gilded shields stored in the Sanctuary and stations the incoming and outgoing divisions of Levi’im in a protective arc from the right wing of the House to the left, encircling the Altar.',
          he: 'בשנה השביעית ביום השבת מוציא יהוידע את החניתות ואת שלטי דוד המלך מבית ה׳ ומעמיד את משמרות הלוויים סביב העזרה והמזבח מכתף הבית הימנית עד כתף הבית השמאלית.',
        },
        citation: { en: 'Melachim II 11:9–11 · Divrei HaYamim II 23:9–10', he: 'מלכים ב׳ י״א, ט׳–י״א · דברי הימים ב׳ כ״ג, ט׳–י׳' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [24, 10.2, 20], target: [-2, 3.2, 0], fov: 52 },
          { t: 10, pos: [18, 8.8, -16], target: [-6, 3.4, 0], fov: 50 },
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
          en: 'Yehoyada leads seven-year-old Yoash beside the royal pillar in the Azarah, sets the golden crown and Sefer Torah upon him, and anoints him king. Trumpets ring out as the people clap their hands and roar: “Long live the King!”',
          he: 'יהוידע מוציא את יואש בן השבע אל העמוד שבעזרה, נותן עליו את הנזר ואת העדות ומושח אותו למלך — והחצוצרות תוקעות וכל העם מכים כף וקוראים: ״יחי המלך!״',
        },
        citation: { en: 'Melachim II 11:12–14 · Avodah Zarah 44a', he: 'מלכים ב׳ י״א, י״ב–י״ד · עבודה זרה מ״ד ע״א' },
        sourceId: 'musical_instruments',
        glide: [
          { t: 0, pos: [16, 7.2, 13], target: [4, 2.8, 0], fov: 46 },
          { t: 11, pos: [12, 6.2, -10], target: [4, 3.0, 0], fov: 44 },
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
          en: 'Remembering the Sanctuary that sheltered him, King Yoash places a wooden chest with a hole bored in its lid beside the right side of the Altar. All Judah joyfully streams into the courtyard, filling the chest with silver to repair every breach of the First Temple.',
          he: 'בזכרו את המקדש שהגן עליו, מציב המלך יואש ארון עץ שנקוב חור בדלתו מימין למזבח — וכל יהודה באים בשמחה וממלאים אותו כסף לחיזוק בדק הבית.',
        },
        citation: { en: 'Melachim II 12:10–13 · Divrei HaYamim II 24:8–11', he: 'מלכים ב׳ י״ב, י׳–י״ג · דברי הימים ב׳ כ״ד, ח׳–י״א' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [18, 6.8, 18], target: [2, 2.4, 8], fov: 48 },
          { t: 10, pos: [12, 5.8, 15], target: [2, 2.2, 8], fov: 44 },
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
          en: 'At the close of the first festival day of Sukkos, four young Kohanim ascend the four ladders of each towering golden lampstand in Ezras Nashim with 30 log of pure oil each — 120 log per lampstand (480 log across all four lampstands and their sixteen golden bowls) — until not a single courtyard in Jerusalem remains unlit!',
          he: 'במוצאי יום טוב הראשון של סוכות עולים ארבעה מפרחי כהונה בסולמות של כל אחת מארבע מנורות הזהב הענקיות בעזרת נשים, ובידי כל אחד שלושים לוג שמן — מאה ועשרים לוג לכל מנורה (ארבע מאות ושמונים לוג בארבע המנורות ובשישה עשר הספלים) — ולא הייתה חצר בירושלים שלא הייתה מאירה מאור בית השואבה!',
        },
        citation: { en: 'Mishnah Sukkah 5:2–3 · Sukkah 52b–53a', he: 'משנה סוכה ה׳, ב׳–ג׳ · סוכה נ״ב ע״ב–נ״ג ע״א' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [112, 18.0, 26], target: [76, 15.0, 0], fov: 56 },
          { t: 11, pos: [96, 14.5, 22], target: [74, 13.5, 0], fov: 52 },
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
          en: 'Pious sages and men of deeds dance before the lampstands with blazing torches and songs of praise. Rabban Shimon ben Gamliel tosses eight burning torches aloft simultaneously — throwing one and catching one so they never touch each other or the ground!',
          he: 'חסידים ואנשי מעשה מרקדים לפני המנורות באבוקות של אור ובדברי שירות ותשבחות, ורבן שמעון בן גמליאל מלהטט בשמונה אבוקות של אור — זורק אחת ונוטל אחת ואינן נוגעות זו בזו!',
        },
        citation: { en: 'Mishnah Sukkah 5:4 · Sukkah 53a', he: 'משנה סוכה ה׳, ד׳ · סוכה נ״ג ע״א' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [95.0, 11.4, 16.0], target: [77.5, 10.2, 0], fov: 50 },
          { t: 11, pos: [92.5, 11.0, -14.5], target: [77.5, 10.2, 0], fov: 50 },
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
          en: 'Countless Levi’im stand upon the fifteen semicircular steps descending from Sha’ar Nikanor into Ezras Nashim — corresponding to the fifteen Songs of Ascent in Tehillim — playing harps, lyres, cymbals, and trumpets through the night.',
          he: 'לוויים בכינורות ובנבלים ובמצלתיים ובחצוצרות ובכלי שיר בלא מספר עומדים על חמש עשרה המעלות היורדות משער ניקנור לעזרת נשים, כנגד חמש עשרה שיר המעלות שבתהילים.',
        },
        citation: { en: 'Mishnah Sukkah 5:4 · Middos 2:5', he: 'משנה סוכה ה׳, ד׳ · מדות ב׳, ה׳' },
        sourceId: 'musical_instruments',
        glide: [
          { t: 0, pos: [66, 13.8, 16], target: [37, 9.0, 0], fov: 50 },
          { t: 10, pos: [60, 14.5, -14], target: [37, 9.2, 0], fov: 48 },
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
          en: 'At cockcrow two Kohanim sound Tekiah–Teruah–Tekiah at Nikanor Gate, on the tenth step, and in the court, marching to the East Gate. Turning back west toward the Heichal they proclaim: “Our ancestors turned their backs on this House, but we are to Hashem and to Hashem are our eyes!”',
          he: 'הגיעו לקריאת הגבר תוקעים ומריעים ותוקעים שני כהנים בחצוצרות בשער ניקנור, במעלה העשירית ובעזרה עד שער המזרח, פונים מערבה אל ההיכל ואומרים: ״אנו לי־ה ולי־ה עינינו!״',
        },
        citation: { en: 'Mishnah Sukkah 5:4 · Yechezkel 8:16', he: 'משנה סוכה ה׳, ד׳ · יחזקאל ח׳, ט״ז' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [116, 11.2, 12], target: [96, 8.8, 0], fov: 48 },
          { t: 10, pos: [108, 12.2, 10], target: [54, 13.5, 0], fov: 52 },
        ],
      },
    ],
  },

  chanukah_menorah: {
    id: 'chanukah_menorah',
    title: { en: 'Chashmonaim Purify the Temple & Oil Miracle', he: 'טיהור המקדש בידי החשמונאים ונס פך השמן' },
    sourceBadge: { en: 'Shabbos 21b · Middos 1:6 · Menachos 28b', he: 'שבת כ״א ע״ב · מדות א׳, ו׳ · מנחות כ״ח ע״ב' },
    scenes: [
      {
        id: 'chanukah_stones',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'Storing the Defiled Altar Stones in Beis HaMoked', he: 'גניזת אבני המזבח ששיקצו מלכי יוון' },
        narration: {
          en: 'Entering the liberated Temple Mount on the 25th of Kislev, the Chashmonaim dismantle the stones of the outer Altar defiled by the Greeks and store them respectfully in the northeast chamber of Beis HaMoked — until the prophet Eliyahu arrives — while rebuilding a pure new Mizbeach.',
          he: 'בכ״ה בכסלו נכנסים החשמונאים אל העזרה, מפרקים את אבני המזבח ששיקצו מלכי יוון וגונזים אותן בלשכה שבבית המוקד עד שיבוא אליהו — ובונים מזבח חדש ואבנים שלמות.',
        },
        citation: { en: 'Mishnah Middos 1:6 · Avodah Zarah 52b', he: 'משנה מדות א׳, ו׳ · עבודה זרה נ״ב ע״ב' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [-8, 22.0, -20], target: [-24, 18.2, -31], fov: 50 },
          { t: 10, pos: [-14, 20.8, -22], target: [-26, 17.8, -32], fov: 46 },
        ],
      },
      {
        id: 'chanukah_cruse',
        era: 'bayis_sheni_ezra',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: 'Seven Iron Spits & One Sealed Cruse of Pure Oil', he: 'שבעה שפודין של ברזל ופך אחד חתום בחותמו של כהן גדול' },
        narration: {
          en: 'With the golden Menorah plundered, the Chashmonaim fashion a seven-branched Menorah from iron spits overlaid with tin. Searching the darkened Heichal, they uncover a single untouched cruse of pure olive oil still bearing the intact seal of the Kohen Gadol.',
          he: 'משנבזזה מנורת הזהב עושים החשמונאים מנורה משבעה שפודין של ברזל ומחפים אותם בבדיל — ובדקו בהיכל ומצאו פך אחד של שמן טהור המונח בחותמו של כהן גדול.',
        },
        citation: { en: 'Shabbos 21b · Rosh Hashanah 24b · Menachos 28b', he: 'שבת כ״א ע״ב · ראש השנה כ״ד ע״ב · מנחות כ״ח ע״ב' },
        sourceId: 'menorah',
        glide: [
          { t: 0, pos: [-85, 25.8, 2.5], target: [-98, 24.4, 6.8], fov: 46 },
          { t: 11, pos: [-90, 25.0, 2.8], target: [-99, 24.2, 7.2], fov: 42 },
        ],
      },
      {
        id: 'chanukah_kindling',
        era: 'bayis_sheni_ezra',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'celestial_fire',
        title: { en: 'One Day’s Oil Burns Brightly Through the Night', he: 'שמן ליום אחד מאיר בנס שמונה ימים' },
        narration: {
          en: 'The solitary cruse holds barely enough oil for a single night’s kindling — yet as the Kohen pours and lights the seven lamps, a miracle unfolds inside the Sanctuary: the flames burn steadily day after day without diminishing.',
          he: 'לא היה בפך אלא להדליק יום אחד בלבד — אך משמדליק הכהן את שבעת הנרות מתרחש נס גלוי בהיכל, והאש מאירה בעוז יום אחר יום בלא להחסיר.',
        },
        citation: { en: 'Shabbos 21b · Rambam Hilchos Chanukah 3:2', he: 'שבת כ״א ע״ב · רמב״ם הלכות חנוכה ג׳, ב׳' },
        sourceId: 'menorah',
        glide: [
          { t: 0, pos: [-90.5, 24.5, 8.6], target: [-98.2, 24.2, 5.6], fov: 50 },
          { t: 10, pos: [-88.5, 25.0, 7.6], target: [-98.2, 24.2, 5.6], fov: 50 },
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
          en: 'For eight full days the miraculous lamps endure until fresh pure olive oil is pressed and brought to Jerusalem. Out in the Azarah, Kohanim, Levi’im, and all Israel raise joyful Hallel and thanksgiving — establishing the eight days of Chanukah forever.',
          he: 'שמונה ימים תמימים דולקת המנורה בנס עד שכותשים ומביאים שמן זית זך חדש — ובעזרה פוצחים הכהנים, הלוויים וכל ישראל בהלל והודאה וקובעים לשנה אחרת שמונת ימי חנוכה לדורות.',
        },
        citation: { en: 'Shabbos 21b · Rambam Hilchos Chanukah 3:3', he: 'שבת כ״א ע״ב · רמב״ם הלכות חנוכה ג׳, ג׳' },
        sourceId: 'avodah_mizbeach',
        glide: [
          { t: 0, pos: [22, 22.8, 18], target: [11, 19.0, 0], fov: 52 },
          { t: 10, pos: [22, 23.5, -14], target: [11, 19.2, 0], fov: 52 },
        ],
      },
    ],
  },
};
