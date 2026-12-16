/**
 * Live 3D Animated Stories from Tanach & Gemara ("Watch History Unfold").
 *
 * Lazy-loaded strictly on demand when the user chooses a story (0 bytes at startup).
 * Every `he` string is 100% pure Hebrew (zero Latin letters).
 */
import type { Vec3 } from './dimensions';
import type { TempleEraId } from './eras';
import type { TimeOfDay } from '../engine/scene';
import type { GuideId } from '../ui/hud';
import type { StoryId } from './grandeur';
import type { BilingualText } from './playthroughs';

export interface StoryScene {
  readonly id: string;
  readonly era: TempleEraId;
  readonly lighting: TimeOfDay;
  readonly durationSec: number;
  readonly title: BilingualText;
  readonly narration: BilingualText;
  readonly citation: BilingualText;
  readonly sourceId?: string;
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
        title: { en: 'The Annual Ascent to Shiloh', he: 'העלייה לרגל אל משכן שילה' },
        narration: {
          en: 'Year after year, Elkanah and Chanah ascend from Ramasayim to the stone-walled Sanctuary of Shiloh roofed with the Mishkan’s woven tapestries.',
          he: 'מימים ימימה עולים אלקנה וחנה מהר אפרים אל משכן שילה — קירות אבן ומעליהם יריעות המשכן.',
        },
        citation: { en: 'Shmuel I 1:3, 1:9 · Zevachim 118b', he: 'שמואל א׳ א׳, ג׳, ט׳ · זבחים קי״ח ע״ב' },
        glide: [
          { t: 0, pos: [-12, 10, 22], target: [-74, 4, 0], fov: 50 },
          { t: 10, pos: [-38, 6, 12], target: [-85, 4, 0], fov: 52 },
        ],
      },
      {
        id: 'chanah_doorpost',
        era: 'shiloh',
        lighting: 'midday',
        durationSec: 12,
        title: { en: '“Only Her Lips Moved” — Teaching the World How to Pray', he: '״רק שפתיה נעות וקולה לא ישמע״' },
        narration: {
          en: 'Standing before the Heichal while Eli HaKohen sits upon his seat by the doorpost, Chanah pours out her heart in whisper-quiet Amidah — teaching all generations the laws of prayer.',
          he: 'בעומדה לפני היכל ה׳ ועלי הכהן יושב על הכיסא על מזוזת ההיכל, שופכת חנה את ליבה בלחש ומלמדת את כל הדורות הלכות תפילה.',
        },
        citation: { en: 'Shmuel I 1:12–13 · Berachos 31a–b', he: 'שמואל א׳ א׳, י״ב–י״ג · ברכות ל״א ע״א–ע״ב' },
        glide: [
          { t: 0, pos: [-74, 4.5, 11], target: [-98, 4.2, 2], fov: 50 },
          { t: 11, pos: [-86, 4.0, 6], target: [-100, 4.5, 3], fov: 46 },
        ],
      },
      {
        id: 'chanah_blessing',
        era: 'shiloh',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        title: { en: '“Go in Peace — Hashem Grant Your Request”', he: '״לכי לשלום ואלוקי ישראל יתן את שלתך״' },
        narration: {
          en: 'Realizing her profound devotion, Eli blesses her with Ruach HaKodesh. Her face is no longer downcast, and within the year she cradles young Shmuel HaNavi.',
          he: 'בהכירו את עומק תפילתה מברך אותה עלי ברוח הקודש: ״לכי לשלום״ — ופניה לא היו לה עוד, ולתקופת הימים נולד שמואל הנביא.',
        },
        citation: { en: 'Shmuel I 1:17–20', he: 'שמואל א׳ א׳, י״ז–כ׳' },
        glide: [
          { t: 0, pos: [-84, 5, -8], target: [-104, 4.5, 0], fov: 48 },
          { t: 10, pos: [-96, 4.5, -2], target: [-122, 4, 0], fov: 50 },
        ],
      },
      {
        id: 'chanah_shmuel',
        era: 'shiloh',
        lighting: 'twilight',
        durationSec: 11,
        title: { en: '“For This Child I Prayed” — Young Shmuel in the Sanctuary', he: '״אל הנער הזה התפללתי״ — שמואל הנער במשכן' },
        narration: {
          en: 'Chanah returns with three bulls and dedicates young Shmuel to serve Hashem at Shiloh — where the lamp of Hashem glows beside the Aron HaBris.',
          he: 'חנה שבה לשילה ומקדישה את שמואל הנער לשרת את ה׳ במשכן — במקום שנר אלוקים מאיר לצד ארון הברית.',
        },
        citation: { en: 'Shmuel I 1:27–28 · 3:3', he: 'שמואל א׳ א׳, כ״ז–כ״ח · ג׳, ג׳' },
        sourceId: 'aron',
        glide: [
          { t: 0, pos: [-102, 4.2, 2], target: [-122, 3.8, 0], fov: 48 },
          { t: 10, pos: [-48, 16, 36], target: [-98, 5, 0], fov: 48 },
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
        title: { en: 'All Israel Assembles in the Month of Tishrei', he: 'הקהלת כל ישראל בירח האיתנים' },
        narration: {
          en: 'Seven years of silent quarry-cut ashlar and Lebanon cedar culminate in Tishrei. Elders and tribes fill the great Outer Court before the two bronze pillars Yachin and Boaz.',
          he: 'לאחר שבע שנות בנייה בדממה באבן שלמה וארזי לבנון נקהלים זקני ישראל ושבטיו בחצר החיצונה לפני עמודי יכין ובועז.',
        },
        citation: { en: 'Melachim I 8:1–4', he: 'מלכים א׳ ח׳, א׳–ד׳' },
        glide: [
          { t: 0, pos: [110, 32, 65], target: [-55, 14, 0], fov: 46 },
          { t: 10, pos: [45, 16, 26], target: [-62, 16, 0], fov: 50 },
        ],
      },
      {
        id: 'shlomo_aron',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 12,
        title: { en: 'The Aron Enters Beneath the Ten-Amah Cheruvim', he: 'הכנסת ארון הברית תחת כנפי הכרובים' },
        narration: {
          en: 'The Kohanim carry the Aron HaBris between the golden Heichal walls into the cedar-and-gold Devir beneath the outstretched wings of the two colossal Cheruvim — and a radiant Cloud fills the House!',
          he: 'הכהנים נושאים את ארון הברית דרך היכל הזהב אל תוך הדביר תחת כנפי הכרובים הענקיים — וענן כבוד ה׳ ממלא את הבית!',
        },
        citation: { en: 'Melachim I 8:6–11 · Shabbos 30a', he: 'מלכים א׳ ח׳, ו׳–י״א · שבת ל׳ ע״א' },
        sourceId: 'aron',
        glide: [
          { t: 0, pos: [-82, 8, 2], target: [-124, 6, 0], fov: 52 },
          { t: 11, pos: [-112, 7, 1], target: [-124, 6, 0], fov: 48 },
        ],
      },
      {
        id: 'shlomo_prayer',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        title: { en: '“Even the Heavens Cannot Contain You”', he: '״הנה השמים ושמי השמים לא יכלכלוך״' },
        narration: {
          en: 'Standing before the massive twenty-amah bronze Altar beside the Molten Sea on twelve oxen, King Shlomo spreads his palms heavenward, praying that Hashem hear every prayer turned toward this House.',
          he: 'בעומדו לפני מזבח הנחושת העצום וים שלמה שעל שנים עשר הבקר, פורש שלמה כפיו השמימה ומתפלל שישמע ה׳ כל תפילה הפונה אל הבית הזה.',
        },
        citation: { en: 'Melachim I 8:22–30, 8:54', he: 'מלכים א׳ ח׳, כ״ב–ל׳, נ״ד' },
        glide: [
          { t: 0, pos: [20, 14, 34], target: [-30, 12, 0], fov: 52 },
          { t: 11, pos: [-26, 12, 42], target: [-36, 8, 28], fov: 50 },
        ],
      },
      {
        id: 'shlomo_fire',
        era: 'bayis_rishon',
        lighting: 'twilight',
        durationSec: 11,
        title: { en: 'Heavenly Fire Descends & Fourteen Days of Joy', he: 'אש יורדת מן השמים וארבעה עשר ימי שמחה' },
        narration: {
          en: 'Fire descends from Heaven onto the Altar as all Israel bows upon the stone pavement crying “Ki tov, ki le’olam chasdo!” — celebrating seven days of dedication plus the seven days of Sukkos.',
          he: 'אש יורדת מן השמים אל המזבח וכל בני ישראל כורעים על הרצפה ומודים ״כי טוב כי לעולם חסדו״ בשבעת ימי החנוכה ושבעת ימי חג הסוכות.',
        },
        citation: { en: 'Divrei HaYamim II 7:1–3 · Mo’ed Katan 9a', he: 'דברי הימים ב׳ ז׳, א׳–ג׳ · מועד קטן ט׳ ע״א' },
        glide: [
          { t: 0, pos: [26, 18, 28], target: [-13, 12, 0], fov: 48 },
          { t: 10, pos: [90, 44, 72], target: [-45, 16, 0], fov: 46 },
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
        title: { en: 'Miracle 1: The Lot “LaHashem” Always in His Right Hand', he: 'נס ראשון: גורל ״לה׳״ עולה בימינו תמיד' },
        narration: {
          en: 'Throughout all forty years that Shimon HaTzaddik served as Kohen Gadol in the Second Temple, every Yom Kippur the golden lot “LaHashem” miraculously came up in his right hand.',
          he: 'כל ארבעים שנה ששימש שמעון הצדיק ככהן גדול בבית שני היה גורל ״לה׳״ עולה בימינו בכל יום כיפור בלא יוצא מן הכלל.',
        },
        citation: { en: 'Yoma 39a', he: 'יומא ל״ט ע״א' },
        glide: [
          { t: 0, pos: [30, 26, -24], target: [-13, 21, 0], fov: 50 },
          { t: 10, pos: [14, 22, -16], target: [-25, 22, 0], fov: 50 },
        ],
      },
      {
        id: 'shimon_wool',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        title: { en: 'Miracle 2: The Crimson Strip Always Turned Snow-White', he: 'נס שני: לשון של זהורית מלבינה תמיד' },
        narration: {
          en: 'Before the towering Ulam doorway, the crimson wool thread tied for Yom Kippur invariably turned pure white as snow — proclaiming open Divine forgiveness across Israel.',
          he: 'לפני פתח האולם המתנשא הייתה לשון של זהורית הופכת לבנה כשלג מדי שנה — אות גלוי לסליחת עוונותיהם של ישראל.',
        },
        citation: { en: 'Yoma 39a · Yeshayahu 1:18', he: 'יומא ל״ט ע״א · ישעיהו א׳, י״ח' },
        sourceId: 'ulam',
        glide: [
          { t: 0, pos: [-16, 22, 16], target: [-54, 48, 0], fov: 58 },
          { t: 10, pos: [-30, 24, 6], target: [-56, 42, 0], fov: 56 },
        ],
      },
      {
        id: 'shimon_menorah',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        title: { en: 'Miracle 3: The Western Lamp Burned Unceasingly', he: 'נס שלישי: נר מערבי דולק תמיד' },
        narration: {
          en: 'Inside the golden Heichal, though each cup received the exact same half-log of pure olive oil, the Ner HaMa’aravi burned continuously day and night, lighting all the other lamps from its flame.',
          he: 'בתוך ההיכל היה הנר המערבי דולק ברציפות יום ולילה אף שלא נתנו בו שמן יותר משאר הנרות, וממנו היו מדליקים את שאר הנרות.',
        },
        citation: { en: 'Yoma 39a · Shabbos 22b', he: 'יומא ל״ט ע״א · שבת כ״ב ע״ב' },
        sourceId: 'menorah',
        glide: [
          { t: 0, pos: [-78, 25.5, 6], target: [-100, 25, 7], fov: 48 },
          { t: 10, pos: [-88, 25.5, 4], target: [-100, 25.2, 7.5], fov: 44 },
        ],
      },
      {
        id: 'shimon_fire',
        era: 'bayis_sheni_ezra',
        lighting: 'twilight',
        durationSec: 11,
        title: { en: 'Miracle 4: Two Logs Sustained the Great Altar Fire', he: 'נס רביעי: שתי גזירי עצים הספיקו כל היום' },
        narration: {
          en: 'Out on the great Mizbeach, the fire of the Ma’arachah burned so briskly that the Kohanim needed only two logs of wood all day long — and blessing rested in the Omer, Two Loaves, and Lechem HaPanim.',
          he: 'על גבי המזבח בערה אש המערכה בעוצמה עד שלא נזקקו הכהנים אלא לשני גזירי עצים כל היום, וברכה הייתה משולחת בעומר, בשתי הלחם ובלחם הפנים.',
        },
        citation: { en: 'Yoma 39a–b', he: 'יומא ל״ט ע״א–ע״ב' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [14, 34, 24], target: [-13, 26, 0], fov: 48 },
          { t: 10, pos: [60, 42, 48], target: [-25, 22, 0], fov: 46 },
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
        title: { en: 'The Flutes & Gilded Ox Ascend Toward Jerusalem', he: 'החליל והשור שקרניו מצופות זהב עולים לירושלים' },
        narration: {
          en: 'Before Herod’s towering Southern Wall and broad Chuldah Steps, farmers from every district march behind a gilded-horn ox crowned with olive leaves as Jerusalem’s artisans rise in their doorways.',
          he: 'למרגלות הכותל הדרומי והמעלות הרחבות צועדים מביאי הביכורים אחרי השור שקרניו מצופות זהב ועטרת זית בראשו, ואומני ירושלים קמים לברכם לשלום.',
        },
        citation: { en: 'Bikkurim 3:3', he: 'משנה ביכורים ג׳, ג׳' },
        sourceId: 'herodian_retaining_enclosure',
        glide: [
          { t: 0, pos: [-168, -68, 590], target: [-98, -16, 492], fov: 56 },
          { t: 10, pos: [-102, -32, 534], target: [-98, -12, 490], fov: 58 },
        ],
      },
      {
        id: 'agrippas_shoulder',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        title: { en: 'Even King Agrippas Lifts the Basket onto His Shoulder!', he: 'אפילו אגריפס המלך נוטל את הסל על כתפו!' },
        narration: {
          en: 'Upon reaching Har HaBayis, every pilgrim — even King Agrippas himself — lifts his own Bikkurim basket onto his shoulder and walks humbly toward the Azarah beneath the gleaming marble Sanctuary.',
          he: 'בהגיעם אל הר הבית נוטל כל אדם — ואפילו אגריפס המלך בעצמו — את סל הביכורים על כתפו ונכנס בענווה עד שמגיע לעזרה.',
        },
        citation: { en: 'Bikkurim 3:4', he: 'משנה ביכורים ג׳, ד׳' },
        sequence: { id: 'shavuos', stage: 1 },
        glide: [
          { t: 0, pos: [140, 20, 32], target: [-45, 42, 0], fov: 52 },
          { t: 10, pos: [70, 14, 16], target: [-50, 48, 0], fov: 54 },
        ],
      },
      {
        id: 'agrippas_hallel',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        title: { en: '“Aromimcha Hashem Ki Dilisani!”', he: '״ארוממך ה׳ כי דליתני!״' },
        narration: {
          en: 'As the king steps through Sha’ar Nikanor into the Azarah, the Levitical choir on the Duchan bursts into Psalm 30: “I will exalt You, Hashem, for You have lifted me up!”',
          he: 'בהיכנסו בשער ניקנור אל תוך העזרה פוצחים הלוויים בשיר: ״ארוממך ה׳ כי דליתני ולא שימחת אויביי לי!״',
        },
        citation: { en: 'Bikkurim 3:4 · Tehillim 30:2', he: 'משנה ביכורים ג׳, ד׳ · תהילים ל׳, ב׳' },
        sourceId: 'ezras_nashim',
        glide: [
          { t: 0, pos: [44, 18, 12], target: [-18, 28, 0], fov: 52 },
          { t: 10, pos: [14, 21, 16], target: [-13, 24, 0], fov: 52 },
        ],
      },
      {
        id: 'agrippas_tenufah',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        title: { en: 'Tenufah & Mikra Bikkurim at the Southwest Horn', he: 'תנופה ומקרא ביכורים בצד המזבח' },
        narration: {
          en: 'Standing beside the great Altar, the Kohen places his hands beneath the basket and waves it with the pilgrim during “Arami Oved Avi” — then sets it beside the Altar and bows in gratitude.',
          he: 'לצד המזבח מניח הכהן ידו תחת ידי המביא ומניפים יחד בקריאת ״ארמי אובד אבי״, מניח בצד המזבח, משתחווה ויוצא בשמחה.',
        },
        citation: { en: 'Bikkurim 3:6 · Devarim 26:5–10', he: 'משנה ביכורים ג׳, ו׳ · דברים כ״ו, ה׳–י׳' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [-30, 22, 18], target: [-13, 23, 0], fov: 52 },
          { t: 10, pos: [-40, 32, 36], target: [-13, 22, 0], fov: 48 },
        ],
      },
    ],
  },

  rabbi_akiva_promise: {
    id: 'rabbi_akiva_promise',
    title: { en: 'Rabbi Akiva’s Laughter & The Third Temple Promise', he: 'צחוקו של רבי עקיבא והבטחת הבית השלישי' },
    sourceBadge: { en: 'Makkos 24b · Yechezkel 40–47', he: 'מכות כ״ד ע״ב · יחזקאל מ׳–מ״ז' },
    scenes: [
      {
        id: 'akiva_twilight',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        title: { en: 'The Sages Ascend Har HaBayis at Dusk', he: 'התנאים עולים להר הבית לעת ערב' },
        narration: {
          en: 'Rabban Gamliel, Rabbi Elazar ben Azaryah, Rabbi Yehoshua, and Rabbi Akiva walk up to Jerusalem. Remembering the glory of the Sanctuary, the Sages weep — while Rabbi Akiva smiles brightly.',
          he: 'רבן גמליאל, רבי אלעזר בן עזריה, רבי יהושע ורבי עקיבא עולים לירושלים. בזכרם את תפארת המקדש החכמים בוכים — ורבי עקיבא מצחק.',
        },
        citation: { en: 'Makkos 24b', he: 'מכות כ״ד ע״ב' },
        glide: [
          { t: 0, pos: [215, 38, 120], target: [-40, 36, 0], fov: 46 },
          { t: 10, pos: [140, 24, 65], target: [-50, 42, 0], fov: 48 },
        ],
      },
      {
        id: 'akiva_faith',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        title: { en: '“Just as Uriah’s Prophecy Came True, So Shall Zechariah’s!”', he: '״עכשיו שנתקיימה נבואת אוריה — בידוע שנבואת זכריה מתקיימת!״' },
        narration: {
          en: '“Now that the difficult prophecy has been fulfilled, I know with absolute certainty that Zechariah’s joyous prophecy shall be fulfilled!” They replied: “Akiva, you have comforted us! Akiva, you have comforted us!”',
          he: '״עכשיו שנתקיימה נבואתו של אוריה, בידוע שנבואתו של זכריה מתקיימת!״ השיבו לו החכמים: ״עקיבא ניחמתנו, עקיבא ניחמתנו!״',
        },
        citation: { en: 'Makkos 24b · Zechariah 8:4', he: 'מכות כ״ד ע״ב · זכריה ח׳, ד׳' },
        glide: [
          { t: 0, pos: [95, 22, 34], target: [-60, 46, 0], fov: 50 },
          { t: 10, pos: [40, 24, 18], target: [-60, 48, 0], fov: 52 },
        ],
      },
      {
        id: 'akiva_shlishi_dawn',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 12,
        title: { en: 'Dawn Over the Future Third Beis HaMikdash', he: 'שחר מאיר על בית המקדש השלישי' },
        narration: {
          en: 'Morning breaks in golden glory over Yechezkel’s 500 × 500 amah Sanctuary — towering marble gates, the grand Azarah, and the hundred-amah House shining across the Judean hills.',
          he: 'אור השחר זורח בהדר על בית המקדש השלישי שבנבואת יחזקאל — רחבת חמש מאות על חמש מאות אמה, שערים אדירים והיכל בן מאה אמה.',
        },
        citation: { en: 'Yechezkel 40–43 · Rambam, Beis HaBechirah 1:4', he: 'יחזקאל מ׳–מ״ג · רמב״ם בית הבחירה א׳, ד׳' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [330, 88, 165], target: [-45, 28, 0], fov: 44 },
          { t: 11, pos: [210, 44, 72], target: [-55, 36, 0], fov: 46 },
        ],
      },
      {
        id: 'akiva_spring',
        era: 'bayis_shlishi',
        lighting: 'midday',
        durationSec: 11,
        title: { en: 'The Living Spring of Yechezkel 47 Flows Eastward', he: 'המעיין החי של יחזקאל מ״ז יוצא מבית קודש הקודשים' },
        narration: {
          en: 'From beneath the threshold of Kodesh HaKodashim emerges the crystal spring of Yechezkel 47 — trickling past the Altar and East Gate until it widens into a healing river bringing life to the whole world. Bimheirah b’yameinu!',
          he: 'מתחת מפתן קודש הקודשים יוצאים המים החיים שבנבואת יחזקאל מ״ז, חולפים ליד המזבח והשער המזרחי ומתרחבים לנחל מרפא לעולם כולו — במהרה בימינו!',
        },
        citation: { en: 'Yechezkel 47:1–12 · Yoma 77b', he: 'יחזקאל מ״ז, א׳–י״ב · יומא ע״ז ע״ב' },
        sourceId: 'east_spring',
        glide: [
          { t: 0, pos: [48, 14, 16], target: [160, 4, 2], fov: 50 },
          { t: 10, pos: [270, 26, 28], target: [-20, 32, 0], fov: 48 },
        ],
      },
    ],
  },
};
