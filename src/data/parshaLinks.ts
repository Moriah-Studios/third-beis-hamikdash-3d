/**
 * Pure-TypeScript Parshas HaShavua calculator & curated "This Week in the Mikdash" 3D spotlights.
 *
 * Reuses the fixed Hebrew calendar engine in `./liveSchedule` (Molad + four Dehiyos, zero external
 * dependencies) to compute the upcoming Shabbos reading across all 14 Hebrew calendar year types
 * (Keviyos), supporting both Eretz Yisrael (`israel: true`) and the Diaspora (`israel: false`),
 * all seven combinable double parshios (Orach Chaim 428:4), and every Yom Tov or Shabbos Chol
 * HaMoed reading that falls on Shabbos.
 *
 * Every `he` string is 100% pure Hebrew (zero Latin letters), and every `sourceId` resolves to an
 * entry in `SOURCE_ENTRIES` (`src/data/sources.ts`).
 */
import type { InspectableKliId } from '../builders/keilimInspector';
import type { TempleEraId } from './eras';
import type { StoryId } from './grandeur';
import {
  dateToHebrewDay,
  hebrewDayToDate,
  hebrewDayToGregorianParts,
  roshHaShanah,
  type HebrewDate,
  type LiveText,
} from './liveSchedule';
import type { PlaythroughId } from './playthroughs';
import type { SequenceId } from './sequences';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type BilingualText = LiveText;

export type SeferTorahId = 'bereishis' | 'shemos' | 'vayikra' | 'bamidbar' | 'devarim';

export type ParshaId =
  // Bereishis (12)
  | 'bereishis'
  | 'noach'
  | 'lech_lecha'
  | 'vayeira'
  | 'chayei_sarah'
  | 'toldos'
  | 'vayeitzei'
  | 'vayishlach'
  | 'vayeishev'
  | 'miketz'
  | 'vayigash'
  | 'vayechi'
  // Shemos (11)
  | 'shemos'
  | 'vaera'
  | 'bo'
  | 'beshalach'
  | 'yisro'
  | 'mishpatim'
  | 'terumah'
  | 'tetzaveh'
  | 'ki_sisa'
  | 'vayakhel'
  | 'pekudei'
  // Vayikra (10)
  | 'vayikra'
  | 'tzav'
  | 'shemini'
  | 'tazria'
  | 'metzora'
  | 'acharei_mos'
  | 'kedoshim'
  | 'emor'
  | 'behar'
  | 'bechukosai'
  // Bamidbar (10)
  | 'bamidbar'
  | 'naso'
  | 'behaaloscha'
  | 'shelach'
  | 'korach'
  | 'chukas'
  | 'balak'
  | 'pinchas'
  | 'matos'
  | 'masei'
  // Devarim (11)
  | 'devarim'
  | 'vaeschanan'
  | 'eikev'
  | 'reeh'
  | 'shoftim'
  | 'ki_seitzei'
  | 'ki_savo'
  | 'nitzavim'
  | 'vayeilech'
  | 'haazinu'
  | 'vezos_haberachah';

export type DoubleParshaId =
  | 'vayakhel_pekudei'
  | 'tazria_metzora'
  | 'acharei_mos_kedoshim'
  | 'behar_bechukosai'
  | 'chukas_balak'
  | 'matos_masei'
  | 'nitzavim_vayeilech';

export type FestivalShabbosId =
  | 'pesach'
  | 'pesach_chol_hamoed'
  | 'pesach_seventh_day'
  | 'pesach_eighth_day'
  | 'shavuos'
  | 'rosh_hashanah'
  | 'yom_kippur'
  | 'sukkos'
  | 'sukkos_chol_hamoed'
  | 'shemini_atzeres'
  | 'shemini_atzeres_simchas_torah';

export type ParshaSpotlightId = ParshaId | DoubleParshaId | FestivalShabbosId;

export type ParshaReadingKind = 'parsha' | 'double_parsha' | 'yom_tov' | 'chol_hamoed';

export type ParshaSpotlightAction =
  | { readonly kind: 'keilim'; readonly vesselId: InspectableKliId }
  | { readonly kind: 'story'; readonly storyId: StoryId }
  | { readonly kind: 'sequence'; readonly sequenceId: SequenceId; readonly stageId?: string }
  | { readonly kind: 'playthrough'; readonly playthroughId: PlaythroughId }
  | {
      readonly kind: 'camera';
      readonly pos: [number, number, number];
      readonly target: [number, number, number];
      readonly fov?: number;
    };

export interface ParshaSpotlightSpec {
  readonly id: ParshaSpotlightId;
  readonly kind: ParshaReadingKind;
  readonly sefer?: SeferTorahId;
  /** Full display label of the reading, e.g. "Parshas Terumah" / "פרשת תרומה" or "Yom Kippur" / "יום הכיפורים". */
  readonly parshaName: BilingualText;
  /** Compact reading name for HUD chips, e.g. "Terumah" / "תרומה". */
  readonly shortName: BilingualText;
  /** Spotlight headline connecting the reading to the 3D Sanctuary. */
  readonly title: BilingualText;
  /** Concise 1–2 sentence Torah & Chazal connection to the Mikdash. */
  readonly summary: BilingualText;
  /** Primary Tanach / Mishnah / Gemara / Rambam source reference. */
  readonly citation: BilingualText;
  /** Action CTA button label for launching the 3D spotlight. */
  readonly actionLabel: BilingualText;
  /** Target Sanctuary era to display when launching the spotlight. */
  readonly era: TempleEraId;
  /** Validated ID in `SOURCE_ENTRIES` (`src/data/sources.ts`). */
  readonly sourceId: string;
  /** Optional 3D capability action (Keilim Studio, Story, Avodah Sequence, Playthrough, or Camera). */
  readonly action?: ParshaSpotlightAction;
}

export interface ParshaSpotlightOptions {
  /** True for Eretz Yisrael schedule, false for Diaspora. Defaults to `isDefaultIsraelTimezone()`. */
  readonly israel?: boolean;
  /** Advance Hebrew day at 18:00 local time (so Motza'ei Shabbos shows the new week). Defaults to `true`. */
  readonly rollOverAtSunset?: boolean;
}

export interface WeeklyParshaSpotlight extends ParshaSpotlightSpec {
  /** Whether this reading was computed for Eretz Yisrael (true) or the Diaspora (false). */
  readonly israel: boolean;
  /** True when two weekly parshios are combined on this Shabbos. */
  readonly isDoubleParsha: boolean;
  /** True when a Yom Tov or Shabbos Chol HaMoed reading replaces the regular weekly parshah. */
  readonly isSpecialReading: boolean;
  /** True when Eretz Yisrael and the Diaspora read different parshios on this Shabbos. */
  readonly differsByLocation: boolean;
  /** Underlying standard parshah ID(s) read on this Shabbos (empty on Yom Tov / Chol HaMoed, except Israel Simchas Torah). */
  readonly parshaIds: readonly ParshaId[];
  /** Structured Hebrew calendar date of the upcoming Shabbos. */
  readonly hebrewDate: HebrewDate;
  /** Daytime Gregorian Saturday date (`YYYY-MM-DD`) of the upcoming Shabbos. */
  readonly shabbosDate: {
    readonly year: number;
    readonly month: number;
    readonly day: number;
    readonly iso: string;
  };
}

// ---------------------------------------------------------------------------
// Ordered Parshah Cycle & Curated 3D Mikdash Spotlights
// ---------------------------------------------------------------------------

export const ORDERED_PARSHIOS: readonly ParshaId[] = [
  // Bereishis
  'bereishis',
  'noach',
  'lech_lecha',
  'vayeira',
  'chayei_sarah',
  'toldos',
  'vayeitzei',
  'vayishlach',
  'vayeishev',
  'miketz',
  'vayigash',
  'vayechi',
  // Shemos
  'shemos',
  'vaera',
  'bo',
  'beshalach',
  'yisro',
  'mishpatim',
  'terumah',
  'tetzaveh',
  'ki_sisa',
  'vayakhel',
  'pekudei',
  // Vayikra
  'vayikra',
  'tzav',
  'shemini',
  'tazria',
  'metzora',
  'acharei_mos',
  'kedoshim',
  'emor',
  'behar',
  'bechukosai',
  // Bamidbar
  'bamidbar',
  'naso',
  'behaaloscha',
  'shelach',
  'korach',
  'chukas',
  'balak',
  'pinchas',
  'matos',
  'masei',
  // Devarim
  'devarim',
  'vaeschanan',
  'eikev',
  'reeh',
  'shoftim',
  'ki_seitzei',
  'ki_savo',
  'nitzavim',
  'vayeilech',
  'haazinu',
  'vezos_haberachah',
];

const DOUBLE_PARSHA_BY_FIRST: Readonly<Partial<Record<ParshaId, DoubleParshaId>>> = {
  vayakhel: 'vayakhel_pekudei',
  tazria: 'tazria_metzora',
  acharei_mos: 'acharei_mos_kedoshim',
  behar: 'behar_bechukosai',
  chukas: 'chukas_balak',
  matos: 'matos_masei',
  nitzavim: 'nitzavim_vayeilech',
};

const txt = (en: string, he: string): BilingualText => ({ en, he });

const cam = (
  pos: [number, number, number],
  target: [number, number, number],
  fov = 55,
): ParshaSpotlightAction => ({ kind: 'camera', pos, target, fov });

export const PARSHA_SPOTLIGHTS: Readonly<Record<ParshaSpotlightId, ParshaSpotlightSpec>> = {
  // =========================================================================
  // Sefer Bereishis (12)
  // =========================================================================
  bereishis: {
    id: 'bereishis',
    kind: 'parsha',
    sefer: 'bereishis',
    parshaName: txt('Parshas Bereishis', 'פרשת בראשית'),
    shortName: txt('Bereishis', 'בראשית'),
    title: txt('Even HaShtiyah — The Foundation Stone of Creation', 'אבן השתייה — ממנה הושתת העולם'),
    summary: txt(
      'Creation unfolded outward from Even HaShtiyah in the Kodesh HaKodashim, and Adam HaRishon was formed from the earth of the Altar site where he offered the world’s first sacrifice.',
      'ממנה הושתת העולם כולו בלב קודש הקודשים, ומעפר מקום המזבח בהר המוריה נברא אדם הראשון והקריב עליו את קרבנו הראשון.',
    ),
    citation: txt('Bereishis 1:1 · Yoma 54b · Rambam, Beis HaBechirah 2:2', 'בראשית א׳, א׳ · יומא נ״ד ע״ב · רמב״ם בית הבחירה ב׳, ב׳'),
    actionLabel: txt('View Even HaShtiyah', 'אל אבן השתייה'),
    era: 'bayis_shlishi',
    sourceId: 'even_hashtiyah',
    action: cam([-120, 11.25, 2.9], [-123.6, 10.1, 1.35], 38),
  },

  noach: {
    id: 'noach',
    kind: 'parsha',
    sefer: 'bereishis',
    parshaName: txt('Parshas Noach', 'פרשת נח'),
    shortName: txt('Noach', 'נח'),
    title: txt('Noach Rebuilds the Primeval Altar on Mount Moriah', 'מזבח נח בהר המוריה לאחר המבול'),
    summary: txt(
      'Emerging from the Ark, Noach rebuilt the primeval Altar on Har HaMoriah — the exact place where Adam had offered before the Flood and where Israel offers forever.',
      'בצאתו מן התיבה בנה נח מחדש את המזבח בהר המוריה — באותו מקום שבו הקריב אדם הראשון ושבו מקריבים ישראל לדורות.',
    ),
    citation: txt('Bereishis 8:20 · Rambam, Beis HaBechirah 2:2', 'בראשית ח׳, כ׳ · רמב״ם בית הבחירה ב׳, ב׳'),
    actionLabel: txt('Inspect Mizbeach in 3D Studio', 'בחינת המזבח בתלת־ממד'),
    era: 'bayis_shlishi',
    sourceId: 'mizbeach_haolah',
    action: { kind: 'keilim', vesselId: 'mizbeach_haolah' },
  },

  lech_lecha: {
    id: 'lech_lecha',
    kind: 'parsha',
    sefer: 'bereishis',
    parshaName: txt('Parshas Lech Lecha', 'פרשת לך לך'),
    shortName: txt('Lech Lecha', 'לך לך'),
    title: txt('Malki-Tzedek in Shalem — The Dawn of Jerusalem’s Priesthood', 'מלכי־צדק מלך שלם — ראשית כהונה בירושלים'),
    summary: txt(
      'Malki-Tzedek, King of Shalem, brought forth bread and wine as a priest of G-d Most High at Jerusalem — foreshadowing the Temple priesthood, showbread, and wine libations on Har HaBayis.',
      'מלכי־צדק מלך שלם הוציא לחם ויין בכהונת אל עליון בירושלים — רמז לעבודת הכהנים, לחם הפנים וניסוך היין בהר הבית.',
    ),
    citation: txt('Bereishis 14:18 · Nedarim 32b · Bereishis Rabbah 43:6', 'בראשית י״ד, י״ח · נדרים ל״ב ע״ב · בראשית רבה מ״ג, ו׳'),
    actionLabel: txt('Explore Har HaBayis', 'סיור בהר הבית'),
    era: 'bayis_shlishi',
    sourceId: 'har_habayis',
    action: cam([330, 140, 230], [-45, 25, 0], 50),
  },

  vayeira: {
    id: 'vayeira',
    kind: 'parsha',
    sefer: 'bereishis',
    parshaName: txt('Parshas Vayeira', 'פרשת וירא'),
    shortName: txt('Vayeira', 'וירא'),
    title: txt('Akeidas Yitzchak — Fixing the Site of the Mizbeach Forever', 'עקידת יצחק — מקום המזבח המכוון ביותר'),
    summary: txt(
      'Avraham bound Yitzchak atop Har HaMoriah and named the summit Hashem Yir’eh, fixing the immutable spot of the Mizbeach HaOlah for every Temple generation.',
      'אברהם אבינו עקד את יצחק בראש הר המוריה וקרא את שם המקום ה׳ יראה — ומסורת ביד הכל שזהו מקום מזבח העולה לדורות עולם.',
    ),
    citation: txt('Bereishis 22:2, 22:14 · Rambam, Beis HaBechirah 2:1–2', 'בראשית כ״ב, ב׳, י״ד · רמב״ם בית הבחירה ב׳, א׳–ב׳'),
    actionLabel: txt('Behold the Mizbeach on Moriah', 'מבט אל המזבח בהר המוריה'),
    era: 'bayis_sheni',
    sourceId: 'mizbeach_haolah',
    action: cam([18, 38, 52], [-13, 26, 0], 55),
  },

  chayei_sarah: {
    id: 'chayei_sarah',
    kind: 'parsha',
    sefer: 'bereishis',
    parshaName: txt('Parshas Chayei Sarah', 'פרשת חיי שרה'),
    shortName: txt('Chayei Sarah', 'חיי שרה'),
    title: txt('The Unquenched Lamp & Blessed Bread — From Sarah’s Tent to the Heichal', 'נר הדולק משבת לשבת — מאוהל שרה אל היכל המקדש'),
    summary: txt(
      'The cloud above Sarah’s tent, the lamp burning from Shabbos to Shabbos, and the blessing in the dough prefigured the Western Lamp of the Menorah and the miraculous Lechem HaPanim under Shimon HaTzaddik.',
      'הענן הקשור על האוהל, הנר הדולק מערב שבת לערב שבת והברכה בעיסה באוהלי שרה ורבקה מרמזים לנר המערבי ולברכת לחם הפנים בימי שמעון הצדיק.',
    ),
    citation: txt('Bereishis 24:67 · Rashi · Yoma 39a', 'בראשית כ״ד, ס״ז · רש״י · יומא ל״ט ע״א'),
    actionLabel: txt('Watch Shimon HaTzaddik’s Miracles', 'צפייה בניסי שמעון הצדיק'),
    era: 'bayis_sheni_ezra',
    sourceId: 'menorah',
    action: { kind: 'story', storyId: 'shimon_hatzaddik' },
  },

  toldos: {
    id: 'toldos',
    kind: 'parsha',
    sefer: 'bereishis',
    parshaName: txt('Parshas Toldos', 'פרשת תולדות'),
    shortName: txt('Toldos', 'תולדות'),
    title: txt('Yitzchak’s Afternoon Prayer & the Tamid Shel Bein HaArbayim', 'תפילת המנחה של יצחק ותמיד של בין הערביים'),
    summary: txt(
      'Yitzchak instituted Tefillas Minchah toward evening on the mountain of Hashem, corresponding directly to the afternoon Tamid offering and kindling of the Menorah.',
      'יצחק אבינו תיקן תפילת מנחה לפנות ערב בהר ה׳ — כנגד תמיד של בין הערביים, קטורת הערב והדלקת נרות המנורה.',
    ),
    citation: txt('Bereishis 24:63 · Berachos 26b · Pesachim 88a', 'בראשית כ״ד, ס״ג · ברכות כ״ו ע״ב · פסחים פ״ח ע״א'),
    actionLabel: txt('Experience Afternoon Tamid', 'עבודת תמיד של בין הערביים'),
    era: 'bayis_sheni',
    sourceId: 'avodah_mizbeach',
    action: { kind: 'sequence', sequenceId: 'tamid', stageId: 'daily_afternoon_tamid_menorah' },
  },

  vayeitzei: {
    id: 'vayeitzei',
    kind: 'parsha',
    sefer: 'bereishis',
    parshaName: txt('Parshas Vayeitzei', 'פרשת ויצא'),
    shortName: txt('Vayeitzei', 'ויצא'),
    title: txt('Yaakov’s Ladder — “This Is None Other Than the House of G-d!”', 'סולם יעקב — ״אין זה כי אם בית אלוקים וזה שער השמיים״'),
    summary: txt(
      'Resting his head upon the stones of Har HaMoriah that fused into Even HaShtiyah, Yaakov beheld angels ascending above the Sanctuary site and called it Beis Elokim and the Gate of Heaven.',
      'בשכבו בהר המוריה על האבנים שנעשו לאבן אחת היא אבן השתייה, ראה יעקב את הסולם המוצב במקום המקדש וקרא לו בית אלוקים ושער השמיים.',
    ),
    citation: txt('Bereishis 28:11–17 · Chullin 91b · Pesachim 88a', 'בראשית כ״ח, י״א–י״ז · חולין צ״א ע״ב · פסחים פ״ח ע״א'),
    actionLabel: txt('Stand Before Even HaShtiyah', 'מבט אל אבן השתייה בדביר'),
    era: 'bayis_sheni',
    sourceId: 'sheni_empty_devir',
    action: cam([-116.5, 26.2, 2.8], [-124, 22.205, 0], 54),
  },

  vayishlach: {
    id: 'vayishlach',
    kind: 'parsha',
    sefer: 'bereishis',
    parshaName: txt('Parshas Vayishlach', 'פרשת וישלח'),
    shortName: txt('Vayishlach', 'וישלח'),
    title: txt('Yaakov’s Altar at Beit El — Fulfilling Sacred Vows to the House', 'מזבח יעקב בבית אל — שלמות הנדרים לבית ה׳'),
    summary: txt(
      'Returning whole in body, wealth, and Torah, Yaakov ascended to Beit El to build an altar and fulfill his vow — prefiguring his descendants’ pilgrimage vows offered upon the great bronze Altar.',
      'בשובו שלם בגופו, בממונו ובתורתו עלה יעקב לבית אל לבנות מזבח ולשלם את נדרו — דוגמת נדרי ישראל ונדבותיהם שעלו על המזבח במקדש.',
    ),
    citation: txt('Bereishis 33:18–20, 35:1–7 · Shabbos 33b', 'בראשית ל״ג, י״ח–כ׳; ל״ה, א׳–ז׳ · שבת ל״ג ע״ב'),
    actionLabel: txt('View Shlomo’s Bronze Altar', 'מבט אל מזבח הנחושת'),
    era: 'bayis_rishon',
    sourceId: 'rishon_bronze_altar',
    action: cam([18, 18, 28], [-13, 6, 2], 55),
  },

  vayeishev: {
    id: 'vayeishev',
    kind: 'parsha',
    sefer: 'bereishis',
    parshaName: txt('Parshas Vayeishev', 'פרשת וישב'),
    shortName: txt('Vayeishev', 'וישב'),
    title: txt('Light Prepared Before Darkness — From Yosef’s Descent to the Hasmonean Menorah', 'הכנת האור קודם החושך — מירידת יוסף אל נס פך השמן'),
    summary: txt(
      'Read on the threshold of Chanukah, Vayeishev shows Hashem planting redemption before exile begins — answered in the Second Temple when one sealed cruse of pure oil rekindled the Menorah.',
      'בקריאת פרשת וישב בימי חנוכה מתגלה כיצד הקדים הקב״ה רפואה לגלות — כשם שבטיהור ההיכל נמצא פך אחד חתום בחותמו של כהן גדול והאיר שמונה ימים.',
    ),
    citation: txt('Bereishis 37:2 · Bereishis Rabbah 85:1 · Shabbos 21b', 'בראשית ל״ז, ב׳ · בראשית רבה פ״ה, א׳ · שבת כ״א ע״ב'),
    actionLabel: txt('Watch the Chanukah Menorah Story', 'סיפור מנורת החשמונאים'),
    era: 'bayis_sheni_ezra',
    sourceId: 'ezra_hasmonean_menorah',
    action: { kind: 'story', storyId: 'chanukah_menorah' },
  },

  miketz: {
    id: 'miketz',
    kind: 'parsha',
    sefer: 'bereishis',
    parshaName: txt('Parshas Miketz', 'פרשת מקץ'),
    shortName: txt('Miketz', 'מקץ'),
    title: txt('Shabbos Chanukah — Seven Lamps Burning in the Rededicated Heichal', 'שבת חנוכה — הדלקת המנורה הטהורה בהיכל'),
    summary: txt(
      'Read nearly every year on Shabbos Chanukah, Miketz sees Yosef raised from the dungeon into royal linen as the Hasmonean Kohanim restore the golden Menorah from iron spits back to pure gold.',
      'פרשת מקץ הנקראת בשבת חנוכה מפגישה את עליית יוסף מן הבור בבגדי שש עם חנוכת ההיכל בידי החשמונאים, שהעלו את המנורה משפודי ברזל עד לזהב טהור.',
    ),
    citation: txt('Bereishis 41:42 · Shabbos 21b · Rosh Hashanah 24b', 'בראשית מ״א, מ״ב · שבת כ״א ע״ב · ראש השנה כ״ד ע״ב'),
    actionLabel: txt('Watch the Chanukah Miracle', 'צפייה בנס חנוכה בהיכל'),
    era: 'bayis_sheni_ezra',
    sourceId: 'menorah',
    action: { kind: 'story', storyId: 'chanukah_menorah' },
  },

  vayigash: {
    id: 'vayigash',
    kind: 'parsha',
    sefer: 'bereishis',
    parshaName: txt('Parshas Vayigash', 'פרשת ויגש'),
    shortName: txt('Vayigash', 'ויגש'),
    title: txt('Yosef & Binyamin Weep for Mishkan Shiloh and the Two Temples', 'בכיית יוסף ובנימין על משכן שילה ושני בתי המקדש'),
    summary: txt(
      'Chazal teach that Yosef wept upon Binyamin’s neck for the two Temples destined to stand in Binyamin’s portion, while Binyamin wept upon Yosef’s neck for Mishkan Shiloh in Yosef’s heritage.',
      'חז״ל מלמדים שיוסף בכה על צווארי בנימין על שני מקדשות שעתידים להיות בחלקו ולהיחרב, ובנימין בכה על צווארי יוסף על משכן שילה שעתיד לעמוד בחלקו.',
    ),
    citation: txt('Bereishis 45:14 · Megillah 16b · Zevachim 118b', 'בראשית מ״ה, י״ד · מגילה ט״ז ע״ב · זבחים קי״ח ע״ב'),
    actionLabel: txt('Visit Mishkan Shiloh', 'ביקור במשכן שילה'),
    era: 'shiloh',
    sourceId: 'shiloh_stone_walls_curtains',
    action: cam([-88, 17, 27], [-113, 6, 3], 53),
  },

  vayechi: {
    id: 'vayechi',
    kind: 'parsha',
    sefer: 'bereishis',
    parshaName: txt('Parshas Vayechi', 'פרשת ויחי'),
    shortName: txt('Vayechi', 'ויחי'),
    title: txt('Binyamin’s Blessing — Morning & Evening Tamid in His Portion', 'ברכת בנימין — תמיד של שחר ותמיד של בין הערביים בחלקו'),
    summary: txt(
      'Yaakov’s blessing over Binyamin — “in the morning he consumes the prey and at evening divides the spoil” — is rendered by Onkelos as the Kohanim offering the morning and afternoon Tamid in Binyamin’s Sanctuary portion.',
      'ברכת יעקב לבנימין — ״בבוקר יאכל עד ולערב יחלק שלל״ — מתורגמת באונקלוס על אחוזת המקדש בחלקו של בנימין, שבה מקריבים הכהנים תמיד בשחר ובין הערביים.',
    ),
    citation: txt('Bereishis 49:27 · Targum Onkelos · Zevachim 53b–54b', 'בראשית מ״ט, כ״ז · תרגום אונקלוס · זבחים נ״ג ע״ב–נ״ד ע״ב'),
    actionLabel: txt('Witness the Morning Tamid', 'צפייה בתמיד של שחר'),
    era: 'bayis_sheni',
    sourceId: 'avodah_mizbeach',
    action: { kind: 'sequence', sequenceId: 'tamid', stageId: 'daily_morning_tamid_slaughter' },
  },

  // =========================================================================
  // Sefer Shemos (11)
  // =========================================================================
  shemos: {
    id: 'shemos',
    kind: 'parsha',
    sefer: 'shemos',
    parshaName: txt('Parshas Shemos', 'פרשת שמות'),
    shortName: txt('Shemos', 'שמות'),
    title: txt('“Remove Your Shoes — It Is Holy Ground”: Ascending Har HaBayis in Awe', '״של נעליך מעל רגליך״ — מורא הר הבית'),
    summary: txt(
      'Moshe removing his shoes before the burning bush on Horeb establishes the enduring reverence of Mora Mikdash — entering Har HaBayis barefoot beyond the Soreg and Chel.',
      'ציווי ה׳ למשה להסיר את נעליו על אדמת הקודש בסנה מהווה יסוד להלכת מורא מקדש — שאין נכנסים להר הבית במנעל ואבק שעל הרגליים.',
    ),
    citation: txt('Shemos 3:5 · Berachos 9:5 · Rambam, Beis HaBechirah 7:2', 'שמות ג׳, ה׳ · ברכות ט׳, ה׳ · רמב״ם בית הבחירה ז׳, ב׳'),
    actionLabel: txt('Approach the Soreg & Chel', 'אל הסורג והחיל בהר הבית'),
    era: 'bayis_sheni',
    sourceId: 'sheni_soreg_chel',
    action: cam([195, 5.5, 8], [176, 1.6, -2], 50),
  },

  vaera: {
    id: 'vaera',
    kind: 'parsha',
    sefer: 'shemos',
    parshaName: txt('Parshas Va’era', 'פרשת וארא'),
    shortName: txt('Va’era', 'וארא'),
    title: txt('“I Will Be to You G-d” — The Cloud of Glory Dwelling Among Israel', '״ולקחתי אתכם לי לעם״ — השראת השכינה במחנה ישראל'),
    summary: txt(
      'The culminating promise of the Exodus — “I will take you to Myself as a people and be to you G-d” — reaches its fulfillment when the Divine Presence rests visibly upon the Mishkan.',
      'תכלית הבטחת הגאולה בפרשה — ״ולקחתי אתכם לי לעם והייתי לכם לאלוקים״ — נשלמת לפי הרמב״ן בהשראת השכינה הגלויה בענן הכבוד על המשכן.',
    ),
    citation: txt('Shemos 6:7 · Shemos 29:45–46 · Ramban on Shemos 25:1', 'שמות ו׳, ז׳; כ״ט, מ״ה–מ״ו · רמב״ן ריש תרומה'),
    actionLabel: txt('Behold the Cloud Over the Mishkan', 'ענן הכבוד על המשכן'),
    era: 'mishkan',
    sourceId: 'mishkan_courtyard_pillars',
    action: cam([-52, 8, 44], [-114, 24, -2], 62),
  },

  bo: {
    id: 'bo',
    kind: 'parsha',
    sefer: 'shemos',
    parshaName: txt('Parshas Bo', 'פרשת בא'),
    shortName: txt('Bo', 'בא'),
    title: txt('Korban Pesach — Three Singing Assemblies in the Azarah', 'קרבן פסח — שלוש כיתות והלל בעזרה'),
    summary: txt(
      'Parshas Bo inaugurates Kiddush HaChodesh and the Korban Pesach — fulfilled in Jerusalem as three successive groups filled the Azarah, rows of Kohanim passed golden bowls, and Hallel echoed.',
      'פרשת בא מצווה על קידוש החודש ועל קרבן הפסח — שנשחט בעזרה בשלוש כיתות, שורות כהנים מעבירות מזרקי כסף וזהב והלויים קוראים את ההלל.',
    ),
    citation: txt('Shemos 12:2–6 · Mishnah Pesachim 5:5–7', 'שמות י״ב, ב׳–ו׳ · משנה פסחים ה׳, ה׳–ז׳'),
    actionLabel: txt('Play Erev Pesach Pilgrim Journey', 'מסע עולה רגל בערב פסח'),
    era: 'bayis_sheni',
    sourceId: 'avodah_mizrak',
    action: { kind: 'playthrough', playthroughId: 'oleh_regel_pesach' },
  },

  beshalach: {
    id: 'beshalach',
    kind: 'parsha',
    sefer: 'shemos',
    parshaName: txt('Parshas Beshalach', 'פרשת בשלח'),
    shortName: txt('Beshalach', 'בשלח'),
    title: txt('Shiras HaYam — “The Sanctuary, O Lord, Which Your Hands Established”', 'שירת הים — ״מקדש ה׳ כוננו ידיך״ וצנצנת המן'),
    summary: txt(
      'At the Sea Israel sang straight toward the future Sanctuary on Mount Moriah, and in the wilderness Aharon stored a flask of Manna beside the Aron HaBris for all generations to behold.',
      'בשירת הים שרו ישראל אל תכלית היציאה ממצרים — ״תביאמו ותטעמו בהר נחלתך, מקדש ה׳ כוננו ידיך״ — ואהרן הניח את צנצנת המן לפני ארון העדות לדורות.',
    ),
    citation: txt('Shemos 15:17, 16:33–34 · Kesubos 5a · Yoma 52b', 'שמות ט״ו, י״ז; ט״ז, ל״ג–ל״ד · כתובות ה׳ ע״א · יומא נ״ב ע״ב'),
    actionLabel: txt('Watch Shlomo’s Temple Dedication', 'חנוכת בית המקדש הראשון'),
    era: 'bayis_rishon',
    sourceId: 'aron_habris',
    action: { kind: 'story', storyId: 'shlomo_dedication' },
  },

  yisro: {
    id: 'yisro',
    kind: 'parsha',
    sefer: 'shemos',
    parshaName: txt('Parshas Yisro', 'פרשת יתרו'),
    shortName: txt('Yisro', 'יתרו'),
    title: txt('Whole Stones & the Ramp — An Altar Untouched by Iron', 'מזבח אבנים שלמות וכבש בלא מעלות'),
    summary: txt(
      'Immediately after Mattan Torah, Hashem commands an Altar of whole stones untouched by iron — for the Altar lengthens human life while the sword shortens it — ascended by a smooth southern ramp.',
      'מיד לאחר מתן תורה נצטוו ישראל לבנות את המזבח מאבנים שלמות שלא הונף עליהן ברזל — כי המזבח נברא להאריך ימיו של אדם — ולעלות אליו בכבש ולא במעלות.',
    ),
    citation: txt('Shemos 20:21–23 · Mishnah Middos 3:4', 'שמות כ׳, כ״א–כ״ג · משנה מדות ג׳, ד׳'),
    actionLabel: txt('View the Kevesh & Whole-Stone Altar', 'מבט אל הכבש ואבני המזבח'),
    era: 'bayis_shlishi',
    sourceId: 'altar_whitewash_sid',
    action: cam([-29, 23, 46], [0, 8.5, 29], 58),
  },

  mishpatim: {
    id: 'mishpatim',
    kind: 'parsha',
    sefer: 'shemos',
    parshaName: txt('Parshas Mishpatim', 'פרשת משפטים'),
    shortName: txt('Mishpatim', 'משפטים'),
    title: txt('Lishkas HaGazis — The Great Sanhedrin Seated Beside the Altar', 'לשכת הגזית — סנהדרין גדולה בצד המזבח'),
    summary: txt(
      'Juxtaposing civil justice right after the Altar laws teaches that the Sanhedrin sits beside the Sanctuary in the Chamber of Hewn Stone, while Mishpatim also commands the three annual Regalim.',
      'סמיכות המשפטים למזבח מלמדת שתשים סנהדרין אצל המזבח בלשכת הגזית — חציה בקודש וחציה בחול — ובסוף הפרשה מצווה התורה על שלוש הרגלים והבאת הביכורים בית ה׳.',
    ),
    citation: txt('Shemos 21:1, 23:14–19 · Rashi · Sanhedrin 88b · Yoma 25a', 'שמות כ״א, א׳; כ״ג, י״ד–י״ט · רש״י · סנהדרין פ״ח ע״ב · יומא כ״ה ע״א'),
    actionLabel: txt('View Lishkas HaGazis', 'מבט אל לשכת הגזית בעזרה'),
    era: 'bayis_sheni',
    sourceId: 'sheni_azarah_six_chambers',
    action: cam([-90, 46, 52], [-116, 22, 61], 55),
  },

  terumah: {
    id: 'terumah',
    kind: 'parsha',
    sefer: 'shemos',
    parshaName: txt('Parshas Terumah', 'פרשת תרומה'),
    shortName: txt('Terumah', 'תרומה'),
    title: txt('“Make Me a Sanctuary” — The Aron, Kapores, Shulchan & Menorah', '״ועשו לי מקדש״ — ארון הברית, הכפורת, השולחן והמנורה'),
    summary: txt(
      'Parshas Terumah unveils the divine blueprint of the Sanctuary: the triple-nested Aron HaBris crowned by two beaten-gold Cheruvim (its carrying poles debated by Rashi and Ramban), the Shulchan with its Zer Zahav crown (Ba’al HaTurim), and the one-piece golden Menorah (Rabbeinu Bachya; Sefer HaChinuch #95–109).',
      'פרשת תרומה פורשת את תוכנית הקודש האלוקית: ארון הברית המשולש והכרובים מקשה זהב (מחלוקת רש״י ורמב״ן בכיוון הבדים), שולחן לחם הפנים וזר הזהב (בעל הטורים) ומנורת הזהב (רבנו בחיי; ספר החינוך צ״ה–ק״ט).',
    ),
    citation: txt('Shemos 25:8–40 · Yoma 72b · Menachos 98b · Sefer HaChinuch #95–109 · Semag Positive #163–175', 'שמות כ״ה, ח׳–מ׳ · יומא ע״ב ע״ב · מנחות צ״ח ע״ב · ספר החינוך צ״ה–ק״ט · סמ״ג עשין קס״ג–קע״ה'),
    actionLabel: txt('Inspect Aron HaBris in 3D Studio', 'בחינת ארון הברית בתלת־ממד'),
    era: 'mishkan',
    sourceId: 'aron_badim_orientation',
    action: { kind: 'keilim', vesselId: 'aron_habris' },
  },

  tetzaveh: {
    id: 'tetzaveh',
    kind: 'parsha',
    sefer: 'shemos',
    parshaName: txt('Parshas Tetzaveh', 'פרשת תצוה'),
    shortName: txt('Tetzaveh', 'תצוה'),
    title: txt('Pure Olive Oil, Eight Golden Garments & the Golden Incense Altar', 'שמן זית זך, בגדי כהונה ומזבח הקטורת'),
    summary: txt(
      'Tetzaveh commands pure crushed olive oil for the Ner Tamid, vests Aharon in the eight Bigdei Zahav bearing the twelve-stone Choshen, and crowns the inner Heichal with the Mizbeach HaZahav.',
      'בפרשת תצוה מצטווים ישראל על שמן זית זך לנר תמיד, על שמונת בגדי הזהב של הכהן הגדול ואבני החושן, ועל מזבח הזהב הפנימי להקטרת הקטורת בהיכל.',
    ),
    citation: txt('Shemos 27:20–21, 28:2–43, 30:1–10 · Ba’al HaTurim · Rabbeinu Bachya · Sforno', 'שמות כ״ז, כ׳–כ״א; כ״ח, ב׳–מ״ג; ל׳, א׳–י׳ · בעל הטורים · רבנו בחיי · ספורנו'),
    actionLabel: txt('Inspect Golden Incense Altar in 3D', 'בחינת מזבח הזהב בתלת־ממד'),
    era: 'bayis_shlishi',
    sourceId: 'kohen_gadol',
    action: { kind: 'keilim', vesselId: 'mizbeach_hazahav' },
  },

  ki_sisa: {
    id: 'ki_sisa',
    kind: 'parsha',
    sefer: 'shemos',
    parshaName: txt('Parshas Ki Sisa', 'פרשת כי תשא'),
    shortName: txt('Ki Sisa', 'כי תשא'),
    title: txt('Machatzis HaShekel, the Copper Kiyor & the Eleven-Spice Ketores', 'מחצית השקל, הכיור וכנו וסממני הקטורת'),
    summary: txt(
      'Ki Sisa establishes the half-shekel funding every communal sacrifice, the copper Kiyor where Kohanim sanctify hands and feet before serving, the Ketores blend, and the second Luchos.',
      'פרשת כי תשא מייסדת את מחצית השקל לקרבנות הציבור, את כיור הנחושת לקידוש ידיים ורגליים קודם העבודה, את פיטום הקטורת ואת לוחות העדות השניים.',
    ),
    citation: txt('Shemos 30:12–38 · Mishnah Shekalim 1:1 · Yoma 37a', 'שמות ל׳, י״ב–ל״ח · משנה שקלים א׳, א׳ · יומא ל״ז ע״א'),
    actionLabel: txt('Inspect the Kiyor in 3D Studio', 'בחינת הכיור בתלת־ממד'),
    era: 'mishkan',
    sourceId: 'kiyor',
    action: { kind: 'keilim', vesselId: 'kiyor' },
  },

  vayakhel: {
    id: 'vayakhel',
    kind: 'parsha',
    sefer: 'shemos',
    parshaName: txt('Parshas Vayakhel', 'פרשת ויקהל'),
    shortName: txt('Vayakhel', 'ויקהל'),
    title: txt('Betzalel Crafts the Mishkan — Tapestries, Kerashim & Sacred Vessels', 'מלאכת בצלאל — יריעות המשכן, הקרשים וכלי הקודש'),
    summary: txt(
      'Opening with Shabbos — teaching that building the Sanctuary never overrides Shabbos — Betzalel crafts the forty-eight Kerashim (an even amah thick per Rashi and R’ Nechemyah, or narrowing upward per R’ Yehudah) and spreads four coverings over a flat roof (the Netziv raises the goat hair a tefach above the linen).',
      'לאחר אזהרת השבת המלמדת שאין מלאכת המשכן דוחה שבת, בונה בצלאל את ארבעים ושמונה הקרשים (עובי שווה לפי רש״י ורבי נחמיה, או כלים והולכים לפי רבי יהודה) ואת ארבעת הכיסויים על גג שטוח (הנצי״ב מגביה את יריעות העזים טפח מעל השש).',
    ),
    citation: txt('Shemos 35:1–3, 37:1–29 · Shabbos 98b · Rashi on Shemos 26:5 · Ha’amek Davar on Shemos 26:7', 'שמות ל״ה, א׳–ג׳; ל״ז, א׳–כ״ט · שבת צ״ח ע״ב · רש״י על שמות כ״ו, ה׳ · העמק דבר על שמות כ״ו, ז׳'),
    actionLabel: txt('Inspect the Shulchan in 3D Studio', 'בחינת השולחן בתלת־ממד'),
    era: 'mishkan',
    sourceId: 'mishkan_kerashim_taper',
    action: { kind: 'keilim', vesselId: 'shulchan' },
  },

  pekudei: {
    id: 'pekudei',
    kind: 'parsha',
    sefer: 'shemos',
    parshaName: txt('Parshas Pekudei', 'פרשת פקודי'),
    shortName: txt('Pekudei', 'פקודי'),
    title: txt('Rosh Chodesh Nissan — Raising the Mishkan & the Cloud of Glory', 'הקמת המשכן בראש חודש ניסן והשראת כבוד ה׳'),
    summary: txt(
      'After an exact public accounting of every talent of gold, silver, and copper, Moshe erects the Mishkan on 1 Nissan, kindles the lamps, and Kavod Hashem fills the Tent of Meeting.',
      'לאחר חשבון מדויק של כל כיכרות הזהב, הכסף והנחושת מקים משה את המשכן באחד בניסן, עורך את כליו, וענן ה׳ מכסה את אוהל מועד וכבוד ה׳ מלא את המשכן.',
    ),
    citation: txt('Shemos 38:21–31, 40:17–38', 'שמות ל״ח, כ״א–ל״א; מ׳, י״ז–ל״ח'),
    actionLabel: txt('Explore the Completed Mishkan', 'סיור במשכן לאחר הקמתו'),
    era: 'mishkan',
    sourceId: 'mishkan_courtyard_pillars',
    action: cam([2, 27, 60], [-95, 6, -2], 52),
  },

  // =========================================================================
  // Sefer Vayikra (10)
  // =========================================================================
  vayikra: {
    id: 'vayikra',
    kind: 'parsha',
    sefer: 'vayikra',
    parshaName: txt('Parshas Vayikra', 'פרשת ויקרא'),
    shortName: txt('Vayikra', 'ויקרא'),
    title: txt('Toras Kohanim — Offerings Drawing Every Soul Close at the Mizbeach', 'תורת כהנים — עבודת הקרבנות על מזבח העולה'),
    summary: txt(
      'Calling lovingly to Moshe from between the Cheruvim, Hashem teaches the laws of Olah, Minchah, Shelamim, and Chatas — through which Kohanim and Israel draw near around the outer Altar.',
      'בקריאה של חיבה מבין שני הכרובים מוסר ה׳ למשה את סדר העולה, המנחה, השלמים והחטאת — העבודה המקרבת כל נפש מישראל לפני המזבח בעזרה.',
    ),
    citation: txt('Vayikra 1:1–9 · Rashi · Mishnah Zevachim 5:1–8', 'ויקרא א׳, א׳–ט׳ · רש״י · משנה זבחים ה׳, א׳–ח׳'),
    actionLabel: txt('Watch the Order of the Offerings from Semichah', 'צפייה בסדר הקרבנות החל בסמיכה'),
    era: 'bayis_sheni',
    sourceId: 'mizbeach_haolah',
    action: { kind: 'sequence', sequenceId: 'korbanos', stageId: 'korban_olah_semichah' },
  },

  tzav: {
    id: 'tzav',
    kind: 'parsha',
    sefer: 'vayikra',
    parshaName: txt('Parshas Tzav', 'פרשת צו'),
    shortName: txt('Tzav', 'צו'),
    title: txt('Terumas HaDeshen & the Eternal Flame Upon the Altar', 'תרומת הדשן — ״אש תמיד תוקד על המזבח לא תכבה״'),
    summary: txt(
      'Every dawn before daybreak, the Kohen who won the first lottery washed at the Kiyor and ascended the Altar by firelight to lift a glowing pan of ashes beside the constant flame.',
      'בכל שחר קודם אור היום עולה הכהן שזכה בפיס הראשון לאור המערכה, חותה במחתת כסף מן הגחלים המאוכלות ומניח את תרומת הדשן במזרחו של כבש.',
    ),
    citation: txt('Vayikra 6:2–6 · Mishnah Tamid 1:2–4 · Yoma 2:1', 'ויקרא ו׳, ב׳–ו׳ · משנה תמיד א׳, ב׳–ד׳ · יומא ב׳, א׳'),
    actionLabel: txt('Experience Terumas HaDeshen at Dawn', 'מעמד תרומת הדשן עם שחר'),
    era: 'bayis_sheni',
    sourceId: 'avodah_mizbeach',
    action: { kind: 'sequence', sequenceId: 'tamid', stageId: 'daily_terumas_hadeshen' },
  },

  shemini: {
    id: 'shemini',
    kind: 'parsha',
    sefer: 'vayikra',
    parshaName: txt('Parshas Shemini', 'פרשת שמיני'),
    shortName: txt('Shemini', 'שמיני'),
    title: txt('The Eighth Day of Milu’im — Heavenly Fire Descends Upon the Altar', 'יום השמיני למילואים — ירידת האש מן השמיים על המזבח'),
    summary: txt(
      'On the eighth day of consecration, Moshe and Aharon blessed the people and heavenly fire descended to consume the offerings upon the bronze Altar as all Israel sang and bowed in awe.',
      'ביום השמיני למילואים בירכו משה ואהרן את העם, וכבוד ה׳ נראה אל כל העם ויצאה אש מלפני ה׳ ותאכל על המזבח את העולה.',
    ),
    citation: txt('Vayikra 9:22–24 · Toras Kohanim · Zevachim 115b', 'ויקרא ט׳, כ״ב–כ״ד · תורת כהנים · זבחים קט״ו ע״ב'),
    actionLabel: txt('View the Mishkan Bronze Altar', 'אל מזבח הנחושת במשכן'),
    era: 'mishkan',
    sourceId: 'mishkan_bronze_altar',
    action: cam([-44, 7, 16], [-66, 2.5, -1], 55),
  },

  tazria: {
    id: 'tazria',
    kind: 'parsha',
    sefer: 'vayikra',
    parshaName: txt('Parshas Tazria', 'פרשת תזריע'),
    shortName: txt('Tazria', 'תזריע'),
    title: txt('At the Threshold of Sha’ar Nikanor — New Life & Purification Offerings', 'בשערי ניקנור — קרבן היולדת בפתח אוהל מועד'),
    summary: txt(
      'Upon completing her purification days after childbirth, a mother ascended the fifteen semicircular steps to Sha’ar Nikanor so her Olah and Chatas could be offered upon the Altar.',
      'במלאת ימי טהרתה עולה היולדת אל פתח העזרה בשער ניקנור, מעל חמש עשרה המעלות, ועומדת שם בשעה שהכהנים מקריבים את עולתה וחטאתה.',
    ),
    citation: txt('Vayikra 12:6–8 · Mishnah Sotah 1:5 · Middos 2:3', 'ויקרא י״ב, ו׳–ח׳ · משנה סוטה א׳, ה׳ · מדות ב׳, ג׳'),
    actionLabel: txt('View the Fifteen Steps to Nikanor', 'אל מעלות שער ניקנור'),
    era: 'bayis_sheni',
    sourceId: 'sheni_nikanor_fifteen_steps',
    action: cam([60, 17, 9], [29, 15, 0], 55),
  },

  metzora: {
    id: 'metzora',
    kind: 'parsha',
    sefer: 'vayikra',
    parshaName: txt('Parshas Metzora', 'פרשת מצורע'),
    shortName: txt('Metzora', 'מצורע'),
    title: txt('Sha’ar Nikanor & Lishkas HaMetzora’im — Re-entering the Sacred Camp', 'שער ניקנור ולשכת המצורעים — השיבה אל מחנה השכינה'),
    summary: txt(
      'After immersing in the northwest chamber of Ezras Nashim, the healed Metzora stood within the unlatched doorway of Sha’ar Nikanor extending his hands into the Azarah for the blood and oil rites.',
      'לאחר טבילתו בלשכת המצורעים שבעזרת הנשים עומד המיטהר בחלל שער ניקנור, שלא נתקדש כעזרה, ומכניס ידיו פנימה למתן הדם והשמן.',
    ),
    citation: txt('Vayikra 14:11–18 · Mishnah Negaim 14:8 · Middos 2:5 · Pesachim 85b', 'ויקרא י״ד, י״א–י״ח · משנה נגעים י״ד, ח׳ · מדות ב׳, ה׳ · פסחים פ״ה ע״ב'),
    actionLabel: txt('Explore Ezras Nashim & Nikanor', 'מבט אל עזרת הנשים ושער ניקנור'),
    era: 'bayis_sheni',
    sourceId: 'sheni_ezras_nashim',
    action: cam([75, 14, 0], [30, 14.5, 0], 55),
  },

  acharei_mos: {
    id: 'acharei_mos',
    kind: 'parsha',
    sefer: 'vayikra',
    parshaName: txt('Parshas Acharei Mos', 'פרשת אחרי מות'),
    shortName: txt('Acharei Mos', 'אחרי מות'),
    title: txt('Seder HaAvodah — The Kohen Gadol Enters the Kodesh HaKodashim', 'סדר עבודת יום הכיפורים — הכהן הגדול בקודש הקודשים'),
    summary: txt(
      'Vested in four garments of pure white linen, the Kohen Gadol passes through the double Parochos of Amah Traksin into the Kodesh HaKodashim to place the Ketores upon Even HaShtiyah.',
      'לבוש ארבעה בגדי לבן נכנס הכהן הגדול בין שתי הפרוכות של אמה טרקסין אל קודש הקודשים, ומניח את המחתה והקטורת על אבן השתייה.',
    ),
    citation: txt('Vayikra 16:2–34 · Mishnah Yoma 5:1–4', 'ויקרא ט״ז, ב׳–ל״ד · משנה יומא ה׳, א׳–ד׳'),
    actionLabel: txt('Experience Inner Ketores of Yom Kippur', 'הכניסה לקודש הקודשים ביום הכיפורים'),
    era: 'bayis_sheni',
    sourceId: 'kodesh_hakodashim',
    action: { kind: 'sequence', sequenceId: 'yom_kippur', stageId: 'inner_ketores' },
  },

  kedoshim: {
    id: 'kedoshim',
    kind: 'parsha',
    sefer: 'vayikra',
    parshaName: txt('Parshas Kedoshim', 'פרשת קדושים'),
    shortName: txt('Kedoshim', 'קדושים'),
    title: txt('“You Shall Revere My Sanctuary” — Eternal Awe at the Temple Gates', '״ומקדשי תיראו״ — מורא מקדש לדורות עולם'),
    summary: txt(
      'Kedoshim pairs keeping Shabbos with Mora Mikdash — teaching that reverence for the Temple gates and courts stays binding forever because the Shechinah never departs from Har HaBayis.',
      'פרשת קדושים מחברת שמירת שבת עם מורא מקדש — ״את שבתותי תשמורו ומקדשי תיראו״ — ומלמדת שקדושת המקדש ומוראו עומדים לעולם.',
    ),
    citation: txt('Vayikra 19:30 · Yevamos 6b · Sforno · Sefer HaChinuch #254, #388 · Rambam, Beis HaBechirah 7:1, 7:7', 'ויקרא י״ט, ל׳ · יבמות ו׳ ע״ב · ספורנו · ספר החינוך רנ״ד, שפ״ח · רמב״ם בית הבחירה ז׳, א׳, ז׳'),
    actionLabel: txt('Approach the Eastern Outer Gate', 'אל שער החצר החיצונה'),
    era: 'bayis_shlishi',
    sourceId: 'chinuch_mikdash_mitzvos',
    action: cam([286, 15, 12], [248, 10, 0], 50),
  },

  emor: {
    id: 'emor',
    kind: 'parsha',
    sefer: 'vayikra',
    parshaName: txt('Parshas Emor', 'פרשת אמור'),
    shortName: txt('Emor', 'אמור'),
    title: txt('The Sacred Festivals, Nightly Menorah & Twelve Loaves of Lechem HaPanim', 'מועדי ה׳, נר תמיד ושנים עשר חלות לחם הפנים'),
    summary: txt(
      'Emor sets forth priestly sanctity, the cycle of festivals including the Omer, Shtei HaLechem, and seven-day Temple Lulav, and concludes with kindling the Menorah and exchanging the warm Lechem HaPanim every Shabbos.',
      'פרשת אמור פורשת את קדושת הכהנים ואת פרשת המועדים — העומר, שתי הלחם ונטילת לולב שבעה במקדש — וחותמת בהדלקת המנורה ובסידור לחם הפנים החם בכל שבת.',
    ),
    citation: txt('Vayikra 23:1–44, 24:1–9 · Mishnah Menachos 11:7', 'ויקרא כ״ג, א׳–מ״ד; כ״ד, א׳–ט׳ · משנה מנחות י״א, ז׳'),
    actionLabel: txt('Inspect the Shulchan & Showbread in 3D', 'בחינת השולחן ולחם הפנים'),
    era: 'bayis_shlishi',
    sourceId: 'avodah_shulchan',
    action: { kind: 'keilim', vesselId: 'shulchan' },
  },

  behar: {
    id: 'behar',
    kind: 'parsha',
    sefer: 'vayikra',
    parshaName: txt('Parshas Behar', 'פרשת בהר'),
    shortName: txt('Behar', 'בהר'),
    title: txt('The Shofar of Yovel — Proclaiming Liberty from the Temple Courts', 'שופר של יובל — קריאת דרור מבית דין הגדול במקדש'),
    summary: txt(
      'Every fiftieth year on Yom Kippur, the Great Sanhedrin sounded the wild-goat Shofar of Yovel flanked by silver trumpets in the Mikdash, freeing servants and returning ancestral fields.',
      'ביום הכיפורים של שנת החמישים היו בית דין הגדול תוקעים בשופר של יובל במקדש וחצוצרות מן הצדדים, לקדש את השנה ולקרוא דרור בארץ.',
    ),
    citation: txt('Vayikra 25:8–10 · Mishnah Rosh Hashanah 3:3–5 · Rambam, Shemittah VeYovel 10:10', 'ויקרא כ״ה, ח׳–י׳ · משנה ראש השנה ג׳, ג׳–ה׳ · רמב״ם שמיטה ויובל י׳, י׳'),
    actionLabel: txt('View the Azarah & Priestly Instruments', 'מבט אל העזרה וכלי הקודש'),
    era: 'bayis_sheni',
    sourceId: 'musical_instruments',
    action: cam([18, 38, 52], [-13, 26, 0], 55),
  },

  bechukosai: {
    id: 'bechukosai',
    kind: 'parsha',
    sefer: 'vayikra',
    parshaName: txt('Parshas Bechukosai', 'פרשת בחוקותי'),
    shortName: txt('Bechukosai', 'בחוקותי'),
    title: txt('“I Will Set My Sanctuary in Your Midst” & Vows for Bedek HaBayis', '״ונתתי משכני בתוככם״ — ערכים והקדשות לבדק הבית'),
    summary: txt(
      'Hashem promises that His Sanctuary will abide forever in Israel’s midst, and the closing chapter of Vayikra details Arachin valuations dedicated to Bedek HaBayis — echoed when King Yoash and Yehoyada restored the First Temple.',
      'ה׳ מבטיח ״ונתתי משכני בתוככם״, וחותם את ספר ויקרא בפרשת ערכים והקדשות לבדק הבית — כפי שחידשו יהוידע הכהן הגדול ויואש המלך בבית הראשון.',
    ),
    citation: txt('Vayikra 26:11–12, 27:1–28 · Melachim II 12:5–17', 'ויקרא כ״ו, י״א–י״ב; כ״ז, א׳–כ״ח · מלכים ב׳ י״ב, ה׳–י״ז'),
    actionLabel: txt('Watch Yehoyada & King Yoash in the Azarah', 'צפייה ביהוידע ויואש במקדש'),
    era: 'bayis_rishon',
    sourceId: 'rishon_sanctuary_yatzia',
    action: { kind: 'story', storyId: 'yehoyada_yoash' },
  },

  // =========================================================================
  // Sefer Bamidbar (10)
  // =========================================================================
  bamidbar: {
    id: 'bamidbar',
    kind: 'parsha',
    sefer: 'bamidbar',
    parshaName: txt('Parshas Bamidbar', 'פרשת במדבר'),
    shortName: txt('Bamidbar', 'במדבר'),
    title: txt('Four Bannered Camps & the Levitical Watch Around the Sanctuary', 'מחנה הלויים וארבעת הדגלים — שמירת המקדש סביב'),
    summary: txt(
      'Encamped in concentric rings around the Tent of Meeting, Moshe, Aharon, and the three Levitical clans established the eternal honor guard of twenty-four night-watch posts around the Beis HaMikdash.',
      'חניית שבטי ישראל בארבעה דגלים ומחנה הלויים סביב למשכן הם היסוד למצוות שמירת המקדש בעשרים וארבעה משמרות של כהנים ולויים.',
    ),
    citation: txt('Bamidbar 1:50–53, 2:2, 3:23–38 · Mishnah Middos 1:1', 'במדבר א׳, נ׳–נ״ג; ב׳, ב׳; ג׳, כ״ג–ל״ח · משנה מדות א׳, א׳'),
    actionLabel: txt('Survey the Camp Around the Mishkan', 'תצפית על מחנה הלויים והמשכן'),
    era: 'mishkan',
    sourceId: 'avodah_guards',
    action: cam([70, 46, 120], [-80, 0, 10], 55),
  },

  naso: {
    id: 'naso',
    kind: 'parsha',
    sefer: 'bamidbar',
    parshaName: txt('Parshas Naso', 'פרשת נשא'),
    shortName: txt('Naso', 'נשא'),
    title: txt('Birkas Kohanim on the Ulam Steps & the Voice Between the Cheruvim', 'ברכת כהנים על מעלות האולם והקול מבין הכרובים'),
    summary: txt(
      'Parshas Naso bestows the threefold Priestly Blessing — recited daily as one continuous blessing with the Ineffable Name from the Ulam steps — followed by the twelve Nesi’im dedicating the Altar.',
      'בפרשת נשא ניתנה ברכת כהנים המשולשת — שנאמרה במקדש מעל מעלות האולם כברכה אחת ובשם המפורש — וחנוכת המזבח בידי שנים עשר הנשיאים.',
    ),
    citation: txt('Bamidbar 6:22–27, 7:89 · Mishnah Sotah 7:6 · Tamid 7:2', 'במדבר ו׳, כ״ב–כ״ז; ז׳, פ״ט · משנה סוטה ז׳, ו׳ · תמיד ז׳, ב׳'),
    actionLabel: txt('Witness Birkas Kohanim & Shir Shel Yom', 'ברכת כהנים ושיר של יום'),
    era: 'bayis_sheni',
    sourceId: 'avodah_birchas_kohanim',
    action: { kind: 'sequence', sequenceId: 'tamid', stageId: 'daily_birkas_kohanim_shir' },
  },

  behaaloscha: {
    id: 'behaaloscha',
    kind: 'parsha',
    sefer: 'bamidbar',
    parshaName: txt('Parshas Beha’aloscha', 'פרשת בהעלותך'),
    shortName: txt('Beha’aloscha', 'בהעלותך'),
    title: txt('Kindling the Beaten-Gold Menorah & Hammered Silver Chatzotzros', '״בהעלותך את הנרות״ — מנורת המקשה וחצוצרות הכסף'),
    summary: txt(
      'Aharon kindles the seven lamps facing the central stem of the one-piece golden Menorah, and Moshe hammers two silver trumpets sounded by Kohanim over every communal Olah and festival offering.',
      'אהרן מעלה את שבעת הנרות אל מול פני המנורה העשויה מקשה זהב מכיכר אחת, ומשה עושה שתי חצוצרות כסף לתקיעה על העולות וזבחי השלמים.',
    ),
    citation: txt('Bamidbar 8:1–4, 10:1–10 · Menachos 28b–29a · Ramban & Sforno on Shmos 25:31 · Tamid 7:3', 'במדבר ח׳, א׳–ד׳; י׳, א׳–י׳ · מנחות כ״ח ע״ב–כ״ט ע״א · רמב״ן וספורנו על שמות כ״ה, ל״א · תמיד ז׳, ג׳'),
    actionLabel: txt('Inspect the Menorah in 3D Studio', 'בחינת המנורה בתלת־ממד'),
    era: 'bayis_shlishi',
    sourceId: 'menorah',
    action: { kind: 'keilim', vesselId: 'menorah' },
  },

  shelach: {
    id: 'shelach',
    kind: 'parsha',
    sefer: 'bamidbar',
    parshaName: txt('Parshas Shelach', 'פרשת שלח'),
    shortName: txt('Shelach', 'שלח'),
    title: txt('Wine Libations on the Altar, Challah & the Techeiles Thread', 'ניסוך היין על המזבח ופתיל התכלת'),
    summary: txt(
      'Reassuring Israel after the spies that they will indeed enter the Land, Shelach commands the flour-and-oil Menachos and wine Nesachim poured into the Altar’s silver bowls while the Levi’im sing.',
      'לאחר חטא המרגלים מבשרת פרשת נסכים על הביאה לארץ — שבה מלווה כל עולה ושלמים בניסוך יין אל ספלי הכסף שבראש המזבח לקול שירת הלויים.',
    ),
    citation: txt('Bamidbar 15:1–16, 15:38 · Mishnah Sukkah 4:9 · Tamid 7:3', 'במדבר ט״ו, א׳–ט״ז, ל״ח · משנה סוכה ד׳, ט׳ · תמיד ז׳, ג׳'),
    actionLabel: txt('Experience Wine Libation & Levitical Song', 'ניסוך היין ושירת הלויים'),
    era: 'bayis_sheni',
    sourceId: 'avodah_mizbeach',
    action: { kind: 'sequence', sequenceId: 'tamid', stageId: 'daily_birkas_kohanim_shir' },
  },

  korach: {
    id: 'korach',
    kind: 'parsha',
    sefer: 'bamidbar',
    parshaName: txt('Parshas Korach', 'פרשת קרח'),
    shortName: txt('Korach', 'קרח'),
    title: txt('Aharon’s Blossoming Staff Beside the Aron & the Priestly Watch', 'מטה אהרן הפורח לפני העדות ושמירת הקודש'),
    summary: txt(
      'Miraculously sprouting blossoms and ripe almonds overnight, Aharon’s staff was placed permanently beside the Aron HaBris, sealing the covenant of Kohanim and Levi’im guarding the Sanctuary.',
      'מטה אהרן שהוציא פרח וגמל שקדים בלילה אחד הונח למשמרת לפני ארון העדות, וחתם את ברית הכהונה ושמירת המשכן והמזבח בידי אהרן ובני לוי.',
    ),
    citation: txt('Bamidbar 17:23–25, 18:1–7 · Yoma 52b', 'במדבר י״ז, כ״ג–כ״ה; י״ח, א׳–ז׳ · יומא נ״ב ע״ב'),
    actionLabel: txt('Inspect Aron & Mateh Aharon in 3D', 'בחינת הארון ומטה אהרן בתלת־ממד'),
    era: 'mishkan',
    sourceId: 'aron_habris',
    action: { kind: 'keilim', vesselId: 'aron_habris' },
  },

  chukas: {
    id: 'chukas',
    kind: 'parsha',
    sefer: 'bamidbar',
    parshaName: txt('Parshas Chukas', 'פרשת חוקת'),
    shortName: txt('Chukas', 'חוקת'),
    title: txt('Parah Adumah — Sightline from the Mount of Olives Into the Heichal', 'פרה אדומה — מהר המשחה אל פתח ההיכל'),
    summary: txt(
      'Crossing a double-arched causeway to the Mount of Olives, the Kohen burned the Red Heifer and sprinkled its blood while sighting straight over the lower Eastern Gate into the open doorway of the Heichal.',
      'על כבש כיפין שעל גבי כיפין יצא הכהן להר המשחה, והזה מדם הפרה האדומה כשהוא מתכוון ורואה מעל שער המזרח הנמוך ישירות אל פתחו של היכל.',
    ),
    citation: txt('Bamidbar 19:1–9 · Mishnah Parah 3:1–9 · Rash mi’Shantz · Bartenura · Tiferes Yisrael · Middos 2:4', 'במדבר י״ט, א׳–ט׳ · משנה פרה ג׳, א׳–ט׳ · ר״ש משאנץ · רע״ב · תפארת ישראל · מדות ב׳, ד׳'),
    actionLabel: txt('Sight the Eastern Heichal Facade', 'מבט אל חזית ההיכל ממזרח'),
    era: 'bayis_sheni',
    sourceId: 'parah_beis_haeven',
    action: cam([10, 70, 40], [-52, 48, 0], 55),
  },

  balak: {
    id: 'balak',
    kind: 'parsha',
    sefer: 'bamidbar',
    parshaName: txt('Parshas Balak', 'פרשת בלק'),
    shortName: txt('Balak', 'בלק'),
    title: txt('“How Goodly Are Your Tents, O Yaakov, Your Sanctuaries, O Yisrael!”', '״מה טובו אוהליך יעקב משכנותיך ישראל״'),
    summary: txt(
      'Beholding Israel’s aligned tents radiating around the Mishkan, Bilam uttered the verse that opens every morning’s prayer — praising the Sanctuary both in its standing glory and in its eternal holiness.',
      'בראות בלעם את אוהלי ישראל פרוסים סביב המשכן נהפכה קללתו לברכת ״מה טובו אוהליך יעקב משכנותיך ישראל״ — על בתי המקדש ביישובם ועל קדושתם הנצחית.',
    ),
    citation: txt('Bamidbar 24:5 · Sanhedrin 105b · Bava Basra 60a', 'במדבר כ״ד, ה׳ · סנהדרין ק״ה ע״ב · בבא בתרא ס׳ ע״א'),
    actionLabel: txt('View the Mishkan Courtyard & Tent', 'מבט אל חצר המשכן ואוהל מועד'),
    era: 'mishkan',
    sourceId: 'mishkan_courtyard_pillars',
    action: cam([-10, 16, 48], [-95, 3, 0], 55),
  },

  pinchas: {
    id: 'pinchas',
    kind: 'parsha',
    sefer: 'bamidbar',
    parshaName: txt('Parshas Pinchas', 'פרשת פנחס'),
    shortName: txt('Pinchas', 'פנחס'),
    title: txt('Parshas HaKorbanos — The Complete Daily Tamid & Festival Musaf Calendar', 'פרשת הקרבנות — סדר התמידים ומוספי כל השנה'),
    summary: txt(
      'Parshas Pinchas charts the entire annual heartbeat of the Beis HaMikdash: the morning and afternoon Tamid lambs and the communal Musaf offerings of Shabbos, Rosh Chodesh, and every Yom Tov.',
      'פרשת פנחס מתווה את לוח העבודה השלם של בית המקדש — שני כבשי התמיד בכל יום, ומוספי שבת, ראש חודש, פסח, שבועות, ראש השנה, יום הכיפורים ושבעים פרי החג.',
    ),
    citation: txt('Bamidbar 28:1–29:39 · Mishnah Tamid 5:6–7:3', 'במדבר כ״ח, א׳–כ״ט, ל״ט · משנה תמיד ה׳, ו׳–ז׳, ג׳'),
    actionLabel: txt('Follow the Daily Ketores & Tamid', 'קטורת השחר והקטרת התמיד'),
    era: 'bayis_sheni',
    sourceId: 'avodah_mizbeach',
    action: { kind: 'sequence', sequenceId: 'tamid', stageId: 'daily_morning_ketores_eivarim' },
  },

  matos: {
    id: 'matos',
    kind: 'parsha',
    sefer: 'bamidbar',
    parshaName: txt('Parshas Matos', 'פרשת מטות'),
    shortName: txt('Matos', 'מטות'),
    title: txt('Sacred Vows & Offerings Prepared in the Temple Courts', 'נדרי הקדש וזבחי שלמים בחצרות בית ה׳'),
    summary: txt(
      'Opening with the sanctity of one’s word in sacrificial vows and pledges, Matos concludes with golden vessels brought before Hashem in the Tent of Meeting as an enduring memorial of gratitude.',
      'פרשת מטות פותחת בקדושת הדיבור בנדרי קרבן והקדש לבית ה׳, וחותמת בקרבן הזהב וכלי המעשה שהביאו שרי הצבא אל אוהל מועד לזכרון לפני ה׳.',
    ),
    citation: txt('Bamidbar 30:2–3, 31:50–54 · Yechezkel 46:21–24', 'במדבר ל׳, ב׳–ג׳; ל״א, נ׳–נ״ד · יחזקאל מ״ו, כ״א–כ״ד'),
    actionLabel: txt('View the Outer Cooking Courts', 'אל החצרות הקטורות לבשר הקדשים'),
    era: 'bayis_shlishi',
    sourceId: 'corner_kitchens',
    action: cam([199, 46, 193], [229, 3, 224], 55),
  },

  masei: {
    id: 'masei',
    kind: 'parsha',
    sefer: 'bamidbar',
    parshaName: txt('Parshas Masei', 'פרשת מסעי'),
    shortName: txt('Masei', 'מסעי'),
    title: txt('Forty-Two Journeys With the Mishkan & the Anointed Kohen Gadol', 'מ״ב מסעות המשכן וכהן הגדול המשוח בשמן המשחה'),
    summary: txt(
      'Tracing Israel’s forty-two journeys carrying the Mishkan to the threshold of the Land, Masei links the Cities of Refuge directly to the life and atoning prayer of the anointed Kohen Gadol.',
      'בסיום ארבעים ושניים מסעות המשכן אל גבול הארץ קושרת פרשת מסעי את ערי המקלט לכהונתו ולתפילתו המכפרת של הכהן הגדול אשר משח אותו בשמן הקודש.',
    ),
    citation: txt('Bamidbar 33:1–2, 35:25–28 · Mishnah Makkos 2:6 · Makkos 11a', 'במדבר ל״ג, א׳–ב׳; ל״ה, כ״ה–כ״ח · משנה מכות ב׳, ו׳ · מכות י״א ע״א'),
    actionLabel: txt('Behold the Kohen Gadol in Bigdei Zahav', 'אל הכהן הגדול בבגדי זהב'),
    era: 'bayis_shlishi',
    sourceId: 'kohen_gadol',
    action: cam([-97.2, 12.5, 3.2], [-93.6, 11.95, 0], 49),
  },

  // =========================================================================
  // Sefer Devarim (11)
  // =========================================================================
  devarim: {
    id: 'devarim',
    kind: 'parsha',
    sefer: 'devarim',
    parshaName: txt('Parshas Devarim', 'פרשת דברים'),
    shortName: txt('Devarim', 'דברים'),
    title: txt('Shabbos Chazon — Vision of the Third Beis HaMikdash & Rabbi Akiva’s Promise', 'שבת חזון — ראיית הבית השלישי והבטחת רבי עקיבא'),
    summary: txt(
      'Always read on Shabbos Chazon before Tishah B’Av, Parshas Devarim pairs mourning with unshakeable hope — as taught on Har HaBayis when Rabbi Akiva smiled because the prophecies of rebuilding are certain.',
      'בשבת חזון שלפני תשעה באב מאירה ההבטחה הנבואית של בניין ירושלים — כצחוקו של רבי עקיבא בהר הבית שידע כי כשם שנתקיימה נבואת אוריה כך תתקיים נבואת זכריה.',
    ),
    citation: txt('Devarim 1:1 · Yeshayahu 1:27 · Makkos 24b', 'דברים א׳, א׳ · ישעיהו א׳, כ״ז · מכות כ״ד ע״ב'),
    actionLabel: txt('Watch Rabbi Akiva’s Promise on Har HaBayis', 'צפייה בסיפור רבי עקיבא והמקדש העתיד'),
    era: 'bayis_sheni',
    sourceId: 'har_habayis',
    action: { kind: 'story', storyId: 'rabbi_akiva_promise' },
  },

  vaeschanan: {
    id: 'vaeschanan',
    kind: 'parsha',
    sefer: 'devarim',
    parshaName: txt('Parshas Va’eschanan', 'פרשת ואתחנן'),
    shortName: txt('Va’eschanan', 'ואתחנן'),
    title: txt('Shabbos Nachamu — “That Goodly Mountain and the Levanon”', 'שבת נחמו — ״ההר הטוב הזה והלבנון״'),
    summary: txt(
      'Read on Shabbos Nachamu right after Tishah B’Av, Va’eschanan opens with Moshe’s yearning to behold “that goodly mountain, Jerusalem, and the Levanon” — the Beis HaMikdash that whitens Israel’s sins.',
      'בשבת נחמו מבקש משה רבנו לראות את ״ההר הטוב הזה והלבנון״ — הם ירושלים ובית המקדש הנקרא לבנון על שם שמלבין עוונותיהם של ישראל.',
    ),
    citation: txt('Devarim 3:25 · Sifrei Devarim 28 · Yoma 39b', 'דברים ג׳, כ״ה · ספרי דברים כ״ח · יומא ל״ט ע״ב'),
    actionLabel: txt('Behold the Third Beis HaMikdash', 'תצפית על בית המקדש השלישי'),
    era: 'bayis_shlishi',
    sourceId: 'sanctuary_facade',
    action: cam([330, 140, 230], [-45, 25, 0], 50),
  },

  eikev: {
    id: 'eikev',
    kind: 'parsha',
    sefer: 'devarim',
    parshaName: txt('Parshas Eikev', 'פרשת עקב'),
    shortName: txt('Eikev', 'עקב'),
    title: txt('The Second Luchos Inside the Aron & the Land Under Hashem’s Gaze', 'לוחות השניים בארון הברית ועיני ה׳ מראשית השנה'),
    summary: txt(
      'Moshe recounts carving the second stone Luchos and placing them inside the wooden Aron, where both whole tablets and shattered fragments rested together inside the Kodesh HaKodashim.',
      'משה רבנו מתאר את פסילת הלוחות השניים והנחתם בארון העץ — ומכאן למדו חז״ל שלוחות ושברי לוחות מונחים יחד בארון בקודש הקודשים.',
    ),
    citation: txt('Devarim 10:1–5, 11:12 · Bava Basra 14b', 'דברים י׳, א׳–ה׳; י״א, י״ב · בבא בתרא י״ד ע״ב'),
    actionLabel: txt('Open X-Ray Aron Studio', 'בחינת הארון והלוחות בתלת־ממד'),
    era: 'bayis_rishon',
    sourceId: 'aron_habris',
    action: { kind: 'keilim', vesselId: 'aron_habris' },
  },

  reeh: {
    id: 'reeh',
    kind: 'parsha',
    sefer: 'devarim',
    parshaName: txt('Parshas Re’eh', 'פרשת ראה'),
    shortName: txt('Re’eh', 'ראה'),
    title: txt('“The Place That Hashem Shall Choose” — From Shiloh to Eternal Jerusalem', '״המקום אשר יבחר ה׳״ — מנחלת מנוחה אל נחלת עולם'),
    summary: txt(
      'Repeating “the place that Hashem your G-d shall choose” across its laws, Re’eh leads Israel from the resting period of Shiloh to the irrevocable inheritance of the First Temple in Jerusalem.',
      'שבע עשרה פעמים חוזרת בפרשה הבחירה ב״מקום אשר יבחר ה׳״ — המעבר מימי המנוחה בשילה אל הנחלה הנצחית בירושלים שמאחריה אין היתר במות לעולם.',
    ),
    citation: txt('Devarim 12:5–14, 16:1–17 · Mishnah Zevachim 14:4–8', 'דברים י״ב, ה׳–י״ד; ט״ז, א׳–י״ז · משנה זבחים י״ד, ד׳–ח׳'),
    actionLabel: txt('Explore Shlomo’s First Temple', 'סיור בבית המקדש הראשון'),
    era: 'bayis_rishon',
    sourceId: 'yachin_boaz',
    action: cam([62, 38, 66], [-58, 9, 2], 50),
  },

  shoftim: {
    id: 'shoftim',
    kind: 'parsha',
    sefer: 'devarim',
    parshaName: txt('Parshas Shoftim', 'פרשת שופטים'),
    shortName: txt('Shoftim', 'שופטים'),
    title: txt('Ascending to Lishkas HaGazis — Torah Instruction From the Sanctuary', '״וקמת ועלית אל המקום״ — הוראת הסנהדרין בלשכת הגזית'),
    summary: txt(
      'When a complex judgment exceeded a town’s court, judges ascended to Har HaBayis and finally to the seventy-one elders of the Great Sanhedrin seated in Lishkas HaGazis beside the Azarah.',
      'בכל דבר משפט מופלא עולים מבית דין שבעיר אל שני בתי הדין שבהר הבית ומשם אל שבעים ואחד הזקנים היושבים בלשכת הגזית, שממנה יוצאת תורה לכל ישראל.',
    ),
    citation: txt('Devarim 17:8–11 · Mishnah Sanhedrin 11:2 · Sanhedrin 86b–88b', 'דברים י״ז, ח׳–י״א · משנה סנהדרין י״א, ב׳ · סנהדרין פ״ו ע״ב–פ״ח ע״ב'),
    actionLabel: txt('Visit Lishkas HaGazis in the Azarah', 'אל לשכת הגזית בצפון העזרה'),
    era: 'bayis_sheni',
    sourceId: 'sheni_azarah_six_chambers',
    action: cam([-90, 46, 52], [-116, 22, 61], 55),
  },

  ki_seitzei: {
    id: 'ki_seitzei',
    kind: 'parsha',
    sefer: 'devarim',
    parshaName: txt('Parshas Ki Seitzei', 'פרשת כי תצא'),
    shortName: txt('Ki Seitzei', 'כי תצא'),
    title: txt('The Three Ascending Camps of Holiness & Fulfilling Temple Vows', '״והיה מחניך קדוש״ — שלוש מחנות קדושה בירושלים'),
    summary: txt(
      'Ki Seitzei’s command “your camp shall be holy” underpins the graduated sanctity of Jerusalem, Har HaBayis, and the Azarah, while warning not to delay bringing vowed offerings over three Regalim.',
      'מצוות ״והיה מחניך קדוש״ היא יסוד מדרגות הקדושה ממחנה ישראל בירושלים, דרך מחנה לוויה בהר הבית ועד מחנה שכינה מן העזרה ולפנים, לצד מצוות הבאת הנדרים ברגל.',
    ),
    citation: txt('Devarim 23:15, 23:22–24 · Mishnah Keilim 1:6–9 · Rosh Hashanah 4a', 'דברים כ״ג, ט״ו, כ״ב–כ״ד · משנה כלים א׳, ו׳–ט׳ · ראש השנה ד׳ ע״א'),
    actionLabel: txt('Inspect the Soreg & Sacred Boundaries', 'גבולות הקדושה בסורג ובחיל'),
    era: 'bayis_sheni',
    sourceId: 'sheni_soreg_chel',
    action: cam([193, 10, 22], [172, 2, 10], 55),
  },

  ki_savo: {
    id: 'ki_savo',
    kind: 'parsha',
    sefer: 'devarim',
    parshaName: txt('Parshas Ki Savo', 'פרשת כי תבוא'),
    shortName: txt('Ki Savo', 'כי תבוא'),
    title: txt('Mikra Bikkurim — First-Fruit Processions to the Mizbeach', 'מקרא ביכורים — תהלוכת הביכורים אל המזבח בעזרה'),
    summary: txt(
      'Ascending to flutes behind an ox with gilded horns, every farmer — even King Agrippas — shouldered his basket of Seven Species onto Har HaBayis, waved it with the Kohen, and recited Mikra Bikkurim.',
      'לקול החליל ומאחורי השור שקרניו מצופות זהב עולים מביאי הביכורים לירושלים; בהגיעם להר הבית אפילו אגריפס המלך נוטל הסל על כתפו ונכנס לעזרה לקרוא מקרא ביכורים.',
    ),
    citation: txt('Devarim 26:1–11 · Mishnah Bikkurim 3:2–6', 'דברים כ״ו, א׳–י״א · משנה ביכורים ג׳, ב׳–ו׳'),
    actionLabel: txt('Play the Bikkurim Journey', 'מסע הבאת הביכורים במקדש'),
    era: 'bayis_sheni',
    sourceId: 'azarah',
    action: { kind: 'playthrough', playthroughId: 'bikkurim_shavuos' },
  },

  nitzavim: {
    id: 'nitzavim',
    kind: 'parsha',
    sefer: 'devarim',
    parshaName: txt('Parshas Nitzavim', 'פרשת נצבים'),
    shortName: txt('Nitzavim', 'נצבים'),
    title: txt('“Standing All Together Before Hashem” — Miraculous Unity in the Courts', '״אתם נצבים היום כולכם״ — עומדים צפופים ומשתחווים רווחים'),
    summary: txt(
      'Nitzavim’s covenant uniting every rank of Israel before Hashem came alive in the Temple courts, where multitudes stood pressed together yet found spacious room when bowing in unison, and promises final ingathering.',
      'ברית הערבות של ״אתם נצבים היום כולכם לפני ה׳״ התממשה בעזרה, שבה עמדו כל ישראל צפופים והשתחוו רווחים — ומבטיחה את קיבוץ הגלויות השלם לציון.',
    ),
    citation: txt('Devarim 29:9–14, 30:3–5 · Mishnah Avos 5:5', 'דברים כ״ט, ט׳–י״ד; ל׳, ג׳–ה׳ · משנה אבות ה׳, ה׳'),
    actionLabel: txt('Survey the Gathering Courts', 'מבט אל עזרת הנשים והעזרה'),
    era: 'bayis_sheni',
    sourceId: 'azarah',
    action: cam([150, 62, 60], [88, 6, -4], 58),
  },

  vayeilech: {
    id: 'vayeilech',
    kind: 'parsha',
    sefer: 'devarim',
    parshaName: txt('Parshas Vayeilech', 'פרשת וילך'),
    shortName: txt('Vayeilech', 'וילך'),
    title: txt('Mitzvas Hakhel — The King Reads the Torah in Ezras Nashim', 'מצוות הקהל — קריאת המלך על בימת העץ בעזרה'),
    summary: txt(
      'At the close of every Shemittah year on Sukkos, golden trumpets summoned men, women, and children around a wooden platform in Ezras Nashim as the Sefer Torah passed to the King, who read Devarim as at Sinai.',
      'במוצאי שביעית בחג הסוכות נקהלים האנשים, הנשים והטף סביב בימת עץ בעזרת הנשים; ספר התורה עובר מיד חזן הכנסת עד כהן גדול ואל המלך הקורא כמעמד הר סיני.',
    ),
    citation: txt('Devarim 31:10–13, 31:26 · Mishnah Sotah 7:8 · Rambam, Chagigah 3:1–6', 'דברים ל״א, י׳–י״ג, כ״ו · משנה סוטה ז׳, ח׳ · רמב״ם חגיגה ג׳, א׳–ו׳'),
    actionLabel: txt('View Ezras Nashim Court of Hakhel', 'מבט אל עזרת הנשים מקום הקהל'),
    era: 'bayis_sheni',
    sourceId: 'sheni_ezras_nashim',
    action: cam([147, 114, 35], [95, 6, 0], 55),
  },

  haazinu: {
    id: 'haazinu',
    kind: 'parsha',
    sefer: 'devarim',
    parshaName: txt('Parshas Ha’azinu', 'פרשת האזינו'),
    shortName: txt('Ha’azinu', 'האזינו'),
    title: txt('Shiras Ha’azinu on the Duchan — The Six-Cycle Shabbos Musaf Song', 'שירת האזינו על דוכן הלויים — שירת מוסף השבת'),
    summary: txt(
      'Divided by the mnemonic HaZYV LaKh into six weekly cycles, Shiras Ha’azinu was sung by the Levitical choir standing on the Duchan over the Shabbos Musaf offering to the blast of priestly trumpets.',
      'שירת האזינו נחלקה לשישה סדרים בסימן הזי״ו ל״ך, והלויים היו שרים אותה על הדוכן בשעת ניסוך היין של קרבן מוסף השבת בלוויית נבלים, כינורות וחצוצרות.',
    ),
    citation: txt('Devarim 32:1–43 · Rosh Hashanah 31a · Mishnah Tamid 7:3–4', 'דברים ל״ב, א׳–מ״ג · ראש השנה ל״א ע״א · משנה תמיד ז׳, ג׳–ד׳'),
    actionLabel: txt('Stand Before the Levitical Duchan', 'מבט אל דוכן הלויים'),
    era: 'bayis_shlishi',
    sourceId: 'duchan',
    action: cam([17, 12, -25], [35, 6, -13], 50),
  },

  vezos_haberachah: {
    id: 'vezos_haberachah',
    kind: 'parsha',
    sefer: 'devarim',
    parshaName: txt('Parshas Vezos HaBerachah', 'פרשת וזאת הברכה'),
    shortName: txt('Vezos HaBerachah', 'וזאת הברכה'),
    title: txt('Levi’s Ketores & Binyamin’s Sanctuary — “He Dwells Between His Shoulders”', 'קטורת לוי ונחלת בנימין — ״ובין כתפיו שכן״'),
    summary: txt(
      'Moshe seals the Torah blessing Levi with the Ketores and burnt-offering service, and blessing Binyamin that the Divine Presence will dwell forever “between his shoulders” in the Kodesh HaKodashim.',
      'משה רבנו חותם את התורה בברכת שבט לוי — ״ישימו קטורה באפך וכליל על מזבחך״ — ובברכת בנימין שעל כתפי נחלתו שוכן קודש הקודשים וכרובי הקודש.',
    ),
    citation: txt('Devarim 33:10, 33:12 · Zevachim 54b', 'דברים ל״ג, י׳, י״ב · זבחים נ״ד ע״ב'),
    actionLabel: txt('Inspect Solomon’s Cheruvim in 3D', 'בחינת כרובי הקודש בתלת־ממד'),
    era: 'bayis_shlishi',
    sourceId: 'solomon_cheruvim',
    action: { kind: 'keilim', vesselId: 'solomon_cheruvim' },
  },

  // =========================================================================
  // The 7 Combined Double Parshios (Orach Chaim 428:4)
  // =========================================================================
  vayakhel_pekudei: {
    id: 'vayakhel_pekudei',
    kind: 'double_parsha',
    sefer: 'shemos',
    parshaName: txt('Parshas Vayakhel–Pekudei', 'פרשת ויקהל–פקודי'),
    shortName: txt('Vayakhel–Pekudei', 'ויקהל–פקודי'),
    title: txt('Crafting, Accounting & Raising the Mishkan — Glory Fills the Tent', 'בניין המשכן, מניין פקודיו והשראת השכינה באוהל מועד'),
    summary: txt(
      'Betzalel and the wise-hearted artisans craft every board, curtain, and golden vessel (Vayakhel), render full accounting of the sacred metals, and erect the Mishkan on 1 Nissan as the Cloud of Glory descends (Pekudei).',
      'בצלאל וחכמי הלב בונים את הקרשים, היריעות וכלי הזהב (ויקהל), מוסרים חשבון שלם של מתכות הקודש, ומקימים את המשכן באחד בניסן כשיורד ענן הכבוד (פקודי).',
    ),
    citation: txt('Shemos 35:10–40:38 · Yoma 72b', 'שמות ל״ה, י׳–מ׳, ל״ח · יומא ע״ב ע״ב'),
    actionLabel: txt('Inspect Aron HaBris in 3D Studio', 'בחינת ארון הברית בתלת־ממד'),
    era: 'mishkan',
    sourceId: 'mishkan_kerashim_coverings',
    action: { kind: 'keilim', vesselId: 'aron_habris' },
  },

  tazria_metzora: {
    id: 'tazria_metzora',
    kind: 'double_parsha',
    sefer: 'vayikra',
    parshaName: txt('Parshas Tazria–Metzora', 'פרשת תזריע–מצורע'),
    shortName: txt('Tazria–Metzora', 'תזריע–מצורע'),
    title: txt('The Gleaming Bronze Doors of Sha’ar Nikanor — Gateway of Purification', 'דלתות הנחושת של שער ניקנור — שער המיטהרים'),
    summary: txt(
      'Left unplated in gold because of their miracles and so healed Metzora’im and mothers after childbirth could stand in their un-consecrated gateway facing the Altar, Nikanor’s bronze doors welcomed every purified soul back.',
      'דלתות הנחושת המזהירות של שער ניקנור לא קודשו כעזרה, כדי שיעמדו בחללן היולדת והמצורע המיטהר בשעת מתן דם האשם וכפרתם לפני ה׳.',
    ),
    citation: txt('Vayikra 12:6–8, 14:11–18 · Mishnah Middos 2:3 · Yoma 38a · Sotah 1:5', 'ויקרא י״ב, ו׳–ח׳; י״ד, י״א–י״ח · משנה מדות ב׳, ג׳ · יומא ל״ח ע״א · סוטה א׳, ה׳'),
    actionLabel: txt('Approach Sha’ar Nikanor', 'אל מעלות ודלתות שער ניקנור'),
    era: 'bayis_sheni',
    sourceId: 'east_gate_bronze_doors',
    action: cam([60, 17, 9], [29, 15, 0], 55),
  },

  acharei_mos_kedoshim: {
    id: 'acharei_mos_kedoshim',
    kind: 'double_parsha',
    sefer: 'vayikra',
    parshaName: txt('Parshas Acharei Mos–Kedoshim', 'פרשת אחרי מות–קדושים'),
    shortName: txt('Acharei Mos–Kedoshim', 'אחרי מות–קדושים'),
    title: txt('From the Kodesh HaKodashim on Yom Kippur to Daily Mora Mikdash', 'מקודש הקודשים ביום הכיפורים אל ״ומקדשי תיראו״ בכל יום'),
    summary: txt(
      'Uniting the Kohen Gadol’s four white-linen entries into the Kodesh HaKodashim on Yom Kippur (Acharei Mos) with every Jew’s enduring reverence for the Sanctuary (Kedoshim), both parshios radiate holiness outward from Even HaShtiyah.',
      'חיבור הפרשיות מאחד את כניסת הכהן הגדול בבגדי לבן לקודש הקודשים ביום הכיפורים (אחרי מות) עם מצוות ״ומקדשי תיראו״ וקדושת החיים של כל ישראל (קדושים).',
    ),
    citation: txt('Vayikra 16:2–34, 19:2, 19:30 · Mishnah Yoma 5:1–4', 'ויקרא ט״ז, ב׳–ל״ד; י״ט, ב׳, ל׳ · משנה יומא ה׳, א׳–ד׳'),
    actionLabel: txt('Enter Yom Kippur Avodah Sequence', 'סדר עבודת יום הכיפורים בקודש הקודשים'),
    era: 'bayis_sheni',
    sourceId: 'kodesh_hakodashim',
    action: { kind: 'sequence', sequenceId: 'yom_kippur', stageId: 'inner_ketores' },
  },

  behar_bechukosai: {
    id: 'behar_bechukosai',
    kind: 'double_parsha',
    sefer: 'vayikra',
    parshaName: txt('Parshas Behar–Bechukosai', 'פרשת בהר–בחוקותי'),
    shortName: txt('Behar–Bechukosai', 'בהר–בחוקותי'),
    title: txt('The Shofar of Yovel, “My Sanctuary in Your Midst” & Bedek HaBayis', 'שופר היובל, ״ונתתי משכני בתוככם״ והקדשות בדק הבית'),
    summary: txt(
      'From the Sanhedrin sounding the Yovel Shofar in the Temple courts (Behar) to the covenant “I will set My Sanctuary in your midst” and valuations funding Bedek HaBayis (Bechukosai), these readings anchor redemption in the House.',
      'משופר היובל הנתקע בבית דין הגדול במקדש (בהר) ועד הבטחת ״ונתתי משכני בתוככם״ ונדרי ערכים לבדק הבית (בחוקותי) — שתי הפרשיות קושרות את גאולת הארץ לבית ה׳.',
    ),
    citation: txt('Vayikra 25:9, 26:11–12, 27:1–28 · Melachim II 12:5–17', 'ויקרא כ״ה, ט׳; כ״ו, י״א–י״ב; כ״ז, א׳–כ״ח · מלכים ב׳ י״ב, ה׳–י״ז'),
    actionLabel: txt('Watch King Yoash & Bedek HaBayis Story', 'סיפור יהוידע ויואש וחידוש הבית'),
    era: 'bayis_rishon',
    sourceId: 'rishon_sanctuary_yatzia',
    action: { kind: 'story', storyId: 'yehoyada_yoash' },
  },

  chukas_balak: {
    id: 'chukas_balak',
    kind: 'double_parsha',
    sefer: 'bamidbar',
    parshaName: txt('Parshas Chukas–Balak', 'פרשת חוקת–בלק'),
    shortName: txt('Chukas–Balak', 'חוקת–בלק'),
    title: txt('Purity Facing the Heichal & “How Goodly Are Your Sanctuaries!”', 'פרה אדומה מול פתח ההיכל וברכת ״משכנותיך ישראל״'),
    summary: txt(
      'Chukas establishes the Red Heifer rite sighted straight from the Mount of Olives into the Heichal doors to purify Israel for the Temple, while Balak crowns the Sanctuary with “How goodly are your tents, O Yaakov, your Mishkanos, O Yisrael!”',
      'פרשת חוקת פותחת את טהרת ישראל להיכנס למקדש במראה פרה אדומה מול פתח ההיכל, ופרשת בלק חותמת בברכת הנצח ״מה טובו אוהליך יעקב משכנותיך ישראל״.',
    ),
    citation: txt('Bamidbar 19:1–9, 24:5 · Mishnah Middos 2:4 · Sanhedrin 105b', 'במדבר י״ט, א׳–ט׳; כ״ד, ה׳ · משנה מדות ב׳, ד׳ · סנהדרין ק״ה ע״ב'),
    actionLabel: txt('View the Eastern Heichal Sightline', 'תצפית אל חזית ההיכל ממזרח'),
    era: 'bayis_sheni',
    sourceId: 'sanctuary_facade',
    action: cam([10, 70, 40], [-52, 48, 0], 55),
  },

  matos_masei: {
    id: 'matos_masei',
    kind: 'double_parsha',
    sefer: 'bamidbar',
    parshaName: txt('Parshas Matos–Masei', 'פרשת מטות–מסעי'),
    shortName: txt('Matos–Masei', 'מטות–מסעי'),
    title: txt('Sacred Temple Vows, Forty-Two Journeys & the Anointed Kohen Gadol', 'נדרי הקדש, מסעות המשכן וכהונת כהן הגדול המשוח'),
    summary: txt(
      'Read during the Three Weeks, Matos–Masei unites sacrificial vows and golden memorial vessels offered at the Sanctuary with the forty-two Mishkan journeys leading into Eretz Yisrael and the atoning office of the Kohen Gadol.',
      'בקריאתן בימי בין המצרים מחברות מטות–מסעי את נדרי המזבח וכלי הזהב שהובאו לאוהל מועד עם ארבעים ושניים מסעות המשכן אל הארץ ועם כפרת הכהן הגדול המשוח.',
    ),
    citation: txt('Bamidbar 30:2–3, 33:1–2, 35:25 · Mishnah Makkos 2:6', 'במדבר ל׳, ב׳–ג׳; ל״ג, א׳–ב׳; ל״ה, כ״ה · משנה מכות ב׳, ו׳'),
    actionLabel: txt('Behold the Kohen Gadol in the Heichal', 'מבט אל הכהן הגדול בהיכל'),
    era: 'bayis_shlishi',
    sourceId: 'kohen_gadol',
    action: cam([-97.2, 12.5, 3.2], [-93.6, 11.95, 0], 49),
  },

  nitzavim_vayeilech: {
    id: 'nitzavim_vayeilech',
    kind: 'double_parsha',
    sefer: 'devarim',
    parshaName: txt('Parshas Nitzavim–Vayeilech', 'פרשת נצבים–וילך'),
    shortName: txt('Nitzavim–Vayeilech', 'נצבים–וילך'),
    title: txt('Covenant Unity & Hakhel — The King Reads Torah in the Temple Courts', 'ברית ״אתם נצבים״ ומעמד הקהל בעזרת המקדש'),
    summary: txt(
      'Standing united before Hashem on the threshold of Rosh Hashanah (Nitzavim), all Israel — men, women, and children — gathers in Ezras Nashim for Hakhel to hear the King read the Torah as on the day of Sinai (Vayeilech).',
      'ערב ראש השנה מתאחדים כל ישראל בברית ״אתם נצבים״ עם מעמד הקהל בפרשת וילך — שבו מתכנסים אנשים, נשים וטף בעזרת הנשים לשמוע מפי המלך את ספר התורה.',
    ),
    citation: txt('Devarim 29:9, 31:10–13 · Mishnah Sotah 7:8', 'דברים כ״ט, ט׳; ל״א, י׳–י״ג · משנה סוטה ז׳, ח׳'),
    actionLabel: txt('Explore Ezras Nashim Court of Hakhel', 'מבט אל עזרת הנשים מקום הקהל'),
    era: 'bayis_sheni',
    sourceId: 'sheni_ezras_nashim',
    action: cam([147, 114, 35], [95, 6, 0], 55),
  },

  // =========================================================================
  // Yom Tov & Shabbos Chol HaMoed Readings
  // =========================================================================
  pesach: {
    id: 'pesach',
    kind: 'yom_tov',
    parshaName: txt('Pesach (First Day)', 'יום טוב ראשון של פסח'),
    shortName: txt('Pesach', 'חג הפסח'),
    title: txt('Festival of Freedom — Pilgrim Multitudes & Hallel in the Azarah', 'חג המצות — המוני עולי הרגלים וקריאת ההלל במקדש'),
    summary: txt(
      'Following Erev Pesach’s three singing assemblies offering the Korban Pesach, Jerusalem’s courtyards overflowed with pilgrims ascending the Huldah Steps for the festival Musaf and joyous holiday offerings.',
      'בעקבות הקרבת הפסח בשלוש כיתות וקול ההלל בעזרה עולים כל ישראל בשערי חולדה אל הר הבית לתפילת החג, קרבנות המוסף ושמחת הרגל לפני ה׳.',
    ),
    citation: txt('Shemos 12:21–51 · Bamidbar 28:16–25 · Mishnah Pesachim 5:5–7', 'שמות י״ב, כ״א–נ״א · במדבר כ״ח, ט״ז–כ״ה · משנה פסחים ה׳, ה׳–ז׳'),
    actionLabel: txt('Walk the Pesach Pilgrim Playthrough', 'מסע עולה רגל בחג הפסח'),
    era: 'bayis_sheni',
    sourceId: 'avodah_mizrak',
    action: { kind: 'playthrough', playthroughId: 'oleh_regel_pesach' },
  },

  pesach_chol_hamoed: {
    id: 'pesach_chol_hamoed',
    kind: 'chol_hamoed',
    parshaName: txt('Shabbos Chol HaMoed Pesach', 'שבת חול המועד פסח'),
    shortName: txt('Chol HaMoed Pesach', 'חוה״מ פסח'),
    title: txt('Three Pilgrimages & the Waving of the New Barley Omer', 'עלייה לרגל ותנופת העומר בעזרה'),
    summary: txt(
      'Reading the Thirteen Attributes of Mercy and the command to appear thrice yearly before Hashem, Shabbos Chol HaMoed Pesach celebrates the newly waved barley Omer permitting the spring harvest across Israel.',
      'בקריאת שלוש עשרה מידות הרחמים ומצוות העלייה לרגל בשבת חול המועד פסח, שרויה ירושלים בשמחת קרבן העומר שהתיר את התבואה החדשה ובריבוי שלמי החגיגה.',
    ),
    citation: txt('Shemos 33:12–34:26 · Vayikra 23:10–14 · Mishnah Menachos 10:3–5', 'שמות ל״ג, י״ב–ל״ד, כ״ו · ויקרא כ״ג, י׳–י״ד · משנה מנחות י׳, ג׳–ה׳'),
    actionLabel: txt('Walk the Pesach Pilgrim Playthrough', 'מסע עולה רגל בפסח'),
    era: 'bayis_sheni',
    sourceId: 'har_habayis',
    action: { kind: 'playthrough', playthroughId: 'oleh_regel_pesach' },
  },

  pesach_seventh_day: {
    id: 'pesach_seventh_day',
    kind: 'yom_tov',
    parshaName: txt('Seventh Day of Pesach', 'שביעי של פסח'),
    shortName: txt('7th Day of Pesach', 'שביעי של פסח'),
    title: txt('Splitting of the Sea — “Plant Them on the Mount of Your Inheritance!”', 'קריעת ים סוף — ״תביאמו ותטעמו בהר נחלתך״'),
    summary: txt(
      'On Shevi’i Shel Pesach Israel reads Shiras HaYam — where the redemption from Egypt points directly toward its summit: “The Sanctuary, O Lord, which Your hands established!”',
      'בקריאת שירת הים בשביעי של פסח נישאת שירת הגאולה ממצרים ישירות אל פסגת ייעודה בהר המוריה — ״מכון לשבתך פעלת ה׳, מקדש אדנ־י כוננו ידיך״.',
    ),
    citation: txt('Shemos 13:17–15:26 · Kesubos 5a', 'שמות י״ג, י״ז–ט״ו, כ״ו · כתובות ה׳ ע״א'),
    actionLabel: txt('Watch Shlomo’s Temple Dedication', 'חנוכת בית המקדש הראשון'),
    era: 'bayis_rishon',
    sourceId: 'rishon_sanctuary_yatzia',
    action: { kind: 'story', storyId: 'shlomo_dedication' },
  },

  pesach_eighth_day: {
    id: 'pesach_eighth_day',
    kind: 'yom_tov',
    parshaName: txt('Eighth Day of Pesach', 'אחרון של פסח'),
    shortName: txt('Acharon Shel Pesach', 'אחרון של פסח'),
    title: txt('Acharon Shel Pesach — Pilgrimage Joy & Dawning Vision of the Third Temple', 'אחרון של פסח — מצוות הראייה ואור הגאולה העתידה'),
    summary: txt(
      'In the Diaspora, Acharon Shel Pesach pairs the Torah’s pilgrimage command (“none shall appear before Hashem empty-handed”) with Yeshayahu’s Messianic prophecy and the living waters of the future Sanctuary.',
      'בשבת אחרון של פסח בחוץ לארץ מתלכדת קריאת ״כל הבכור״ ומצוות השמחה בשלוש הרגלים עם הפטרת הגאולה העתידה של ישעיהו ומעיין הישועה של הבית השלישי.',
    ),
    citation: txt('Devarim 15:19–16:17 · Yeshayahu 10:32–12:6 · Yechezkel 47:1–12', 'דברים ט״ו, י״ט–ט״ז, י״ז · ישעיהו י׳, ל״ב–י״ב, ו׳ · יחזקאל מ״ז, א׳–י״ב'),
    actionLabel: txt('Explore the Third Beis HaMikdash', 'סיור בבית המקדש השלישי'),
    era: 'bayis_shlishi',
    sourceId: 'prophetic_spring',
    action: cam([330, 140, 230], [-45, 25, 0], 50),
  },

  shavuos: {
    id: 'shavuos',
    kind: 'yom_tov',
    parshaName: txt('Shavuos', 'חג השבועות'),
    shortName: txt('Shavuos', 'שבועות'),
    title: txt('Shtei HaLechem & First Fruits — New Wheat Harvest in the Sanctuary', 'שתי הלחם וראשי הביכורים בעזרת המקדש'),
    summary: txt(
      'Shavuos uniquely brought leavened bread onto the Azarah floor — the two wheat loaves of Shtei HaLechem waved beside two peace-offering lambs — opening the joyous season of Bikkurim baskets ascending to Jerusalem.',
      'בחג השבועות מניפים הכהנים בעזרה את שתי הלחם מחיטים חדשות חמץ עם שני כבשי עצרת — המתירים את החדש במקדש ופותחים את עונת עליית הביכורים לירושלים.',
    ),
    citation: txt('Vayikra 23:15–21 · Devarim 16:9–12 · Mishnah Menachos 10:6 · Bikkurim 1:6', 'ויקרא כ״ג, ט״ו–כ״א · דברים ט״ז, ט׳–י״ב · משנה מנחות י׳, ו׳ · ביכורים א׳, ו׳'),
    actionLabel: txt('Watch King Agrippas’s Bikkurim Story', 'סיפור אגריפס המלך וטנא הביכורים'),
    era: 'bayis_sheni',
    sourceId: 'azarah',
    action: { kind: 'story', storyId: 'agrippas_bikkurim' },
  },

  rosh_hashanah: {
    id: 'rosh_hashanah',
    kind: 'yom_tov',
    parshaName: txt('Rosh HaShanah', 'ראש השנה'),
    shortName: txt('Rosh HaShanah', 'ראש השנה'),
    title: txt('The Gold-Rimmed Shofar Between Silver Trumpets in the Mikdash', 'שופר של ראש השנה פיו מצופה זהב ושתי חצוצרות מן הצדדים'),
    summary: txt(
      'Even when Rosh HaShanah fell on Shabbos, the Shofar was sounded inside the Beis HaMikdash — a straight wild-goat horn plated with gold at the mouthpiece, flanked by two silver trumpets while the Shofar blast ran longer.',
      'אף כשחל ראש השנה בשבת היו תוקעים במקדש בשופר של יעל פשוט ופיו מצופה זהב, ושתי חצוצרות מן הצדדים — השופר מאריך והחצוצרות מקצרות, שמצוות היום בשופר.',
    ),
    citation: txt('Bamidbar 29:1–6 · Mishnah Rosh Hashanah 3:3, 4:1', 'במדבר כ״ט, א׳–ו׳ · משנה ראש השנה ג׳, ג׳; ד׳, א׳'),
    actionLabel: txt('Behold the Azarah & Priestly Trumpets', 'מבט אל העזרה ומקום התקיעות'),
    era: 'bayis_sheni',
    sourceId: 'musical_instruments',
    action: cam([18, 38, 52], [-13, 26, 0], 55),
  },

  yom_kippur: {
    id: 'yom_kippur',
    kind: 'yom_tov',
    parshaName: txt('Yom Kippur', 'יום הכיפורים'),
    shortName: txt('Yom Kippur', 'יום הכיפורים'),
    title: txt('One Day, One Person, One Innermost Chamber — Avodas Yom HaKippurim', 'אחת בשנה בקודש הקודשים — עבודת הכהן הגדול ביום הכיפורים'),
    summary: txt(
      'Through five immersions, golden Goralos over the two goats, four entries in pure white linen into the Kodesh HaKodashim, and ten pronunciations of Hashem’s Name, the Kohen Gadol secured atonement as the crimson wool turned white.',
      'בחמש טבילות, הגרלת שני השעירים, ארבע כניסות בבגדי לבן לקודש הקודשים ועשר הזכרות השם המפורש עבד הכהן הגדול את עבודת היום הקדוש עד שהלבין לשון של זהורית.',
    ),
    citation: txt('Vayikra 16:1–34 · Mishnah Yoma 3:1–7:4', 'ויקרא ט״ז, א׳–ל״ד · משנה יומא ג׳, א׳–ז׳, ד׳'),
    actionLabel: txt('Walk in the Kohen Gadol’s Footsteps', 'התנסות בעבודת הכהן הגדול'),
    era: 'bayis_sheni',
    sourceId: 'kodesh_hakodashim',
    action: { kind: 'playthrough', playthroughId: 'yom_kippur_kohen_gadol' },
  },

  sukkos: {
    id: 'sukkos',
    kind: 'yom_tov',
    parshaName: txt('Sukkos (First Day)', 'יום טוב ראשון של סוכות'),
    shortName: txt('Sukkos', 'חג הסוכות'),
    title: txt('Nisuch HaMayim, Willows Around the Altar & Seven-Day Lulav', 'ניסוך המים, זקיפת הערבה סביב המזבח ונטילת לולב במקדש'),
    summary: txt(
      'In the Beis HaMikdash the Four Species were rejoiced with before Hashem all seven days, tall willows bowed over the Altar horns, and living water from the Shiloach was poured beside the morning wine libation.',
      'במקדש היו נוטלים את ארבעת המינים לפני ה׳ כל שבעה, זוקפים מורביות של ערבה סביב המזבח ומנסכים את מי השילוח עם יין התמיד בספלי הכסף.',
    ),
    citation: txt('Vayikra 23:39–43 · Mishnah Sukkah 3:12, 4:5, 4:9', 'ויקרא כ״ג, ל״ט–מ״ג · משנה סוכה ג׳, י״ב; ד׳, ה׳, ט׳'),
    actionLabel: txt('Watch the Water Libation Story', 'צפייה בסיפור ניסוך המים בסוכות'),
    era: 'bayis_sheni',
    sourceId: 'mizbeach_haolah',
    action: { kind: 'story', storyId: 'esrog_nisuch' },
  },

  sukkos_chol_hamoed: {
    id: 'sukkos_chol_hamoed',
    kind: 'chol_hamoed',
    parshaName: txt('Shabbos Chol HaMoed Sukkos', 'שבת חול המועד סוכות'),
    shortName: txt('Chol HaMoed Sukkos', 'חוה״מ סוכות'),
    title: txt('The Golden Barrel of Shiloach Water & Simchas Beis HaSho’evah', 'חבית הזהב מן השילוח ושמחת בית השואבה'),
    summary: txt(
      'For Shabbos of Sukkos, water was drawn on Friday from the Shiloach into an unconsecrated golden barrel and poured on the Altar morning after morning alongside the seventy festival bulls, while weeknights blazed with Simchas Beis HaSho’evah.',
      'לשבת חול המועד סוכות מילאו מערב שבת חבית של זהב מן השילוח לניסוך המים עם פרי החג, ובלילות החול האירו ארבע מנורות הזהב של שמחת בית השואבה את כל ירושלים.',
    ),
    citation: txt('Bamidbar 29:12–34 · Mishnah Sukkah 4:9–10, 5:1–4', 'במדבר כ״ט, י״ב–ל״ד · משנה סוכה ד׳, ט׳–י׳; ה׳, א׳–ד׳'),
    actionLabel: txt('Play the Sukkos Water & Torch Journey', 'מסע שאיבת המים ושמחת בית השואבה'),
    era: 'bayis_sheni',
    sourceId: 'sheni_ezras_nashim',
    action: { kind: 'playthrough', playthroughId: 'sukkos_simchas_beis_hashoevah' },
  },

  shemini_atzeres: {
    id: 'shemini_atzeres',
    kind: 'yom_tov',
    parshaName: txt('Shemini Atzeres', 'שמיני עצרת'),
    shortName: txt('Shemini Atzeres', 'שמיני עצרת'),
    title: txt('“Hard Is Your Departure for Me” — The Single Bull of Intimate Love', '״קשה עלי פרידתכם״ — פר אחד ואיל אחד בשמיני עצרת'),
    summary: txt(
      'After seventy bulls offered across Sukkos on behalf of the seventy nations, Shemini Atzeres gathers Israel alone with Hashem around a single bull and single ram — like a King asking His beloved children to linger one extra day.',
      'לאחר שבעים פרי החג שקרבו כנגד שבעים אומות העולם, עוצר הקב״ה את ישראל לבדם לסעודה אינטימית של פר אחד ואיל אחד — כמלך האומר לבניו: קשה עלי פרידתכם.',
    ),
    citation: txt('Bamidbar 29:35–38 · Sukkah 55b · Rashi on Vayikra 23:36', 'במדבר כ״ט, ל״ה–ל״ח · סוכה נ״ה ע״ב · רש״י ויקרא כ״ג, ל״ו'),
    actionLabel: txt('Behold the Mizbeach of Shemini Atzeres', 'מבט אל המזבח בעזרה'),
    era: 'bayis_sheni',
    sourceId: 'mizbeach_haolah',
    action: cam([18, 38, 52], [-13, 26, 0], 55),
  },

  shemini_atzeres_simchas_torah: {
    id: 'shemini_atzeres_simchas_torah',
    kind: 'yom_tov',
    sefer: 'devarim',
    parshaName: txt('Shemini Atzeres & Simchas Torah', 'שמיני עצרת ושמחת תורה'),
    shortName: txt('Simchas Torah', 'שמחת תורה'),
    title: txt('Completing & Restarting the Torah Above Even HaShtiyah', 'סיום התורה בוזאת הברכה ופתיחת בראשית מעל אבן השתייה'),
    summary: txt(
      'In Eretz Yisrael, Shemini Atzeres and Simchas Torah unite the intimate single-bull festival sacrifice with completing Vezos HaBerachah and restarting Bereishis — joining the Aron HaBris and Even HaShtiyah from which creation began.',
      'בארץ ישראל מתאחדים בשמיני עצרת קרבן האהבה של פר אחד עם שמחת תורה — חתימת התורה בברכת לוי ובנימין ופתיחת מעשה בראשית מעל אבן השתייה וארון הברית.',
    ),
    citation: txt('Devarim 33:10–12 · Bamidbar 29:35–38 · Sukkah 55b · Yoma 54b', 'דברים ל״ג, י׳–י״ב · במדבר כ״ט, ל״ה–ל״ח · סוכה נ״ה ע״ב · יומא נ״ד ע״ב'),
    actionLabel: txt('Inspect Aron HaBris in 3D Studio', 'בחינת ארון הברית בתלת־ממד'),
    era: 'bayis_shlishi',
    sourceId: 'even_hashtiyah',
    action: { kind: 'keilim', vesselId: 'aron_habris' },
  },
};

// ---------------------------------------------------------------------------
// Calendar Calculation Engine (Orach Chaim 428:4 across all 14 Keviyos)
// ---------------------------------------------------------------------------

const NISSAN = 1;
const SIVAN = 3;
const TISHREI = 7;

interface ResolvedReading {
  readonly id: ParshaSpotlightId;
  readonly parshaIds: readonly ParshaId[];
}

/**
 * Returns true when the runtime environment's default IANA timezone is `Asia/Jerusalem`
 * (or legacy alias `Asia/Tel_Aviv`), auto-selecting the Eretz Yisrael Torah reading schedule.
 */
export function isDefaultIsraelTimezone(): boolean {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz === 'Asia/Jerusalem' || tz === 'Asia/Tel_Aviv';
  } catch {
    return false;
  }
}

/**
 * Checks whether a Shabbos (`hd.dayOfWeek === 6`) falls on a Yom Tov or Chol HaMoed day whose
 * special festival Torah reading replaces the weekly parshah cycle.
 */
function resolveFestivalShabbos(hd: HebrewDate, israel: boolean): ResolvedReading | null {
  const { month, day } = hd;

  if (month === TISHREI) {
    if (day === 1 || day === 2) return { id: 'rosh_hashanah', parshaIds: [] };
    if (day === 10) return { id: 'yom_kippur', parshaIds: [] };
    if (day === 15 || (day === 16 && !israel)) return { id: 'sukkos', parshaIds: [] };
    if (day >= (israel ? 16 : 17) && day <= 21) return { id: 'sukkos_chol_hamoed', parshaIds: [] };
    if (day === 22) {
      return israel
        ? { id: 'shemini_atzeres_simchas_torah', parshaIds: ['vezos_haberachah'] }
        : { id: 'shemini_atzeres', parshaIds: [] };
    }
    if (day === 23 && !israel) {
      return { id: 'shemini_atzeres_simchas_torah', parshaIds: ['vezos_haberachah'] };
    }
  }

  if (month === NISSAN) {
    if (day === 15 || (day === 16 && !israel)) return { id: 'pesach', parshaIds: [] };
    if (day >= (israel ? 16 : 17) && day <= 20) return { id: 'pesach_chol_hamoed', parshaIds: [] };
    if (day === 21) return { id: 'pesach_seventh_day', parshaIds: [] };
    if (day === 22 && !israel) return { id: 'pesach_eighth_day', parshaIds: [] };
  }

  if (month === SIVAN) {
    if (day === 6 || (day === 7 && !israel)) return { id: 'shavuos', parshaIds: [] };
  }

  return null;
}

/**
 * Builds the exact ordered sequence of weekly parshah readings from Shabbos Bereishis through the
 * final Shabbos of Elul for Hebrew year `year` under Eretz Yisrael or Diaspora rules (Orach Chaim 428:4).
 */
function buildAnnualParshaWeeks(year: number, isLeapYear: boolean, israel: boolean): readonly ResolvedReading[] {
  const rhDay = roshHaShanah(year);
  const nextRhDay = roshHaShanah(year + 1);
  const yearLen = nextRhDay - rhDay;
  const rhDow = rhDay % 7;
  const nextRhDow = nextRhDay % 7;

  // 1. Vayakhel–Pekudei: combined in all regular years except Heh-Sheleimah-Alef (Thu, 355 days).
  const combineVayakhelPekudei = !isLeapYear && !(rhDow === 4 && yearLen === 355);
  // 2–3. Tazria–Metzora & Acharei Mos–Kedoshim: combined in all regular years, separate in all leap years.
  const combineTazriaMetzora = !isLeapYear;
  const combineAchareiKedoshim = !isLeapYear;
  // 4. Behar–Bechukosai: combined in all regular years except Heh-Kesidran-Zayin (Thu, 354 days) in Eretz Yisrael.
  const combineBeharBechukosai = !isLeapYear && !(israel && rhDow === 4 && yearLen === 354);
  // 5. Chukas–Balak: combined in Diaspora whenever 6 Sivan is Friday (equivalently next Rosh Hashanah is Shabbos).
  const combineChukasBalak = !israel && nextRhDow === 6;
  // 6. Matos–Masei: combined except in leap years starting Thursday (Heh-Chaserah-Alef & Heh-Sheleimah-Gimmel),
  //    and in Eretz Yisrael also separate in leap years Beis-Sheleimah-Heh (Mon, 385) and Gimmel-Kesidran-Zayin (Tue, 384).
  const combineMatosMasei = !(
    (isLeapYear && rhDow === 4)
    || (israel && isLeapYear && ((rhDow === 1 && yearLen === 385) || (rhDow === 2 && yearLen === 384)))
  );
  // 7. Nitzavim–Vayeilech: combined whenever the upcoming Rosh Hashanah falls on Thursday or Shabbos.
  const combineNitzavimVayeilech = nextRhDow === 4 || nextRhDow === 6;

  const combinedFirsts = new Set<ParshaId>();
  if (combineVayakhelPekudei) combinedFirsts.add('vayakhel');
  if (combineTazriaMetzora) combinedFirsts.add('tazria');
  if (combineAchareiKedoshim) combinedFirsts.add('acharei_mos');
  if (combineBeharBechukosai) combinedFirsts.add('behar');
  if (combineChukasBalak) combinedFirsts.add('chukas');
  if (combineMatosMasei) combinedFirsts.add('matos');
  if (combineNitzavimVayeilech) combinedFirsts.add('nitzavim');

  // Index 50 = 'nitzavim', index 51 = 'vayeilech'
  const lastElulParshaIndex = nextRhDow === 1 || nextRhDow === 2 ? 50 : 51;
  const weeks: ResolvedReading[] = [];

  for (let i = 0; i <= lastElulParshaIndex; i += 1) {
    const first = ORDERED_PARSHIOS[i]!;
    if (combinedFirsts.has(first)) {
      const second = ORDERED_PARSHIOS[i + 1]!;
      const doubleId = DOUBLE_PARSHA_BY_FIRST[first]!;
      weeks.push({ id: doubleId, parshaIds: [first, second] });
      i += 1;
    } else {
      weeks.push({ id: first, parshaIds: [first] });
    }
  }

  return weeks;
}

/** Resolves the exact reading for a Shabbos Hebrew day number (`shabbosDay % 7 === 6`). */
function resolveShabbosReading(shabbosDay: number, shabbosHd: HebrewDate, israel: boolean): ResolvedReading {
  const festival = resolveFestivalShabbos(shabbosHd, israel);
  if (festival) return festival;

  const rhDay = roshHaShanah(shabbosHd.year);
  const rhDow = rhDay % 7;

  // Early Tishrei Shabbosos prior to Simchas Torah (1..23 Tishrei):
  if (shabbosHd.month === TISHREI && shabbosHd.day <= 23) {
    if ((rhDow === 1 || rhDow === 2) && shabbosHd.day <= 7) {
      return { id: 'vayeilech', parshaIds: ['vayeilech'] };
    }
    return { id: 'haazinu', parshaIds: ['haazinu'] };
  }

  // Regular weekly cycle starting on the first Shabbos after 22 Tishrei (Shabbos Bereishis):
  const weeks = buildAnnualParshaWeeks(shabbosHd.year, shabbosHd.isLeapYear, israel);
  const firstShabbosOfYear = rhDay + (6 - rhDow);
  let weekIdx = 0;

  for (let day = firstShabbosOfYear; day < shabbosDay; day += 7) {
    const hd = hebrewDayToDate(day);
    if (hd.month === TISHREI && hd.day <= 23) continue;
    if (resolveFestivalShabbos(hd, israel) !== null) continue;
    weekIdx += 1;
  }

  return weeks[weekIdx] ?? weeks[weeks.length - 1]!;
}

/**
 * Computes the upcoming Shabbos's *Parshas HaShavua* (or Shabbos Yom Tov / Chol HaMoed reading)
 * and returns its curated bilingual 3D Mikdash spotlight.
 *
 * - On Friday night (from 18:00 local time) through Saturday afternoon (before 18:00), returns
 *   that current Shabbos.
 * - On Motza'ei Shabbos (Saturday from 18:00 local time, unless `rollOverAtSunset: false`) through
 *   Friday afternoon, returns the upcoming Shabbos.
 */
export function getWeeklyParshaSpotlight(
  date: Date = new Date(),
  options?: ParshaSpotlightOptions,
): WeeklyParshaSpotlight {
  const israel = options?.israel ?? isDefaultIsraelTimezone();
  const rollOverAtSunset = options?.rollOverAtSunset ?? true;

  const currentHebrewDay = dateToHebrewDay(date, rollOverAtSunset);
  const currentDow = currentHebrewDay % 7;
  const shabbosHebrewDay = currentHebrewDay + (6 - currentDow);
  const hebrewDate = hebrewDayToDate(shabbosHebrewDay);
  const shabbosDate = hebrewDayToGregorianParts(shabbosHebrewDay);

  const chosen = resolveShabbosReading(shabbosHebrewDay, hebrewDate, israel);
  const counterpart = resolveShabbosReading(shabbosHebrewDay, hebrewDate, !israel);
  const spec = PARSHA_SPOTLIGHTS[chosen.id];

  return {
    ...spec,
    israel,
    isDoubleParsha: spec.kind === 'double_parsha',
    isSpecialReading: spec.kind === 'yom_tov' || spec.kind === 'chol_hamoed',
    differsByLocation: chosen.id !== counterpart.id,
    parshaIds: chosen.parshaIds,
    hebrewDate,
    shabbosDate,
  };
}
