/**
 * Deterministic Offline Daily Learning Engine (`Daf Yomi` + `Rambam 3-Perakim` +
 * `Rambam 1-Perek` + `Daily Chumash / Chitas`) & Beis HaMikdash 3D Deep-Link Registry.
 *
 * - 100% offline, synchronous, zero network fetches, zero external calendar dependencies.
 * - Matches standard global schedules (Hebcal / Chabad / Dirshu / Tikkun Korim):
 *   - Daf Yomi (Bavli): 2,711-daf cycle (Cycle 14 epoch 2020-01-05 = Berachos 2; Siyum
 *     2027-06-07 = Niddah 73; Cycle 15 starts 2027-06-08; also handles pre-1975 2,702-daf
 *     Cycles 1-7 with 13-daf Shekalim).
 *   - Rambam 3-Perakim: 339-day cycle from 1984-04-29 (27 Nissan 5744), 4 introduction
 *     days + 1,005 units (83 Hilchos = 1,000 chapters + 5 Order of Prayer units; Chametz
 *     u'Matzah Ch. 8 includes Text of the Haggadah).
 *   - Rambam 1-Perek: 1,017-day cycle from 1984-04-29, 12 introduction days (matching
 *     Hebcal intro splits) + 1,005 units (4 Order of Prayer days with 4-5 combined + 9
 *     Chametz u'Matzah days with Day 9 = Text of the Haggadah).
 *   - Daily Chumash (Chitas): Exact Orach Chaim 428:4 weekly Parashah (all 14 Keviyos,
 *     Diaspora default with optional Israel flag), Badatz Chitas Vezos HaBerachah /
 *     Simchas Torah / Isru Chag transition schedule, and all 427 verified Aliyah spans
 *     across all 54 single and 7 combined double Parashiyos.
 * - Civil date resolution defaults to the caller's `'local'` calendar date for JS `Date`
 *   inputs (preventing evening Diaspora learners from jumping ahead to tomorrow), with
 *   optional `'jerusalem'` / `'Asia/Jerusalem'` override.
 * - Three-tier relevance (`'direct' | 'related' | 'contextual'`): `'direct'` is reserved
 *   strictly for specific daf/chapter/aliyah Sanctuary matches.
 * - All 6 UI languages (`en`, `he`, `yi`, `fr`, `ru`, `es`): 100% pure Hebrew in `he` and
 *   100% pure Yiddish in `yi` (zero Latin `[A-Za-z]` characters), reverent Divine references
 *   only, and 100% verified referential integrity against repository registries.
 */

import type { InspectableKliId } from '../builders/keilimInspector';
import type { TempleEraId } from './eraLayout';
import type { FestivalEventId } from './events';
import type { StoryId } from './grandeur';
import type { Lang } from './i18n';
import {
  hebrewDayToDate,
  jerusalemWallParts,
  roshHaShanah,
  type HebrewDate,
  type LiveTimeZone,
} from './liveSchedule';
import type { DoubleParshaId, FestivalShabbosId, ParshaId, SeferTorahId } from './parshaLinks';
import type { SequenceId } from './sequencesMeta';
import type { ShittahOptions } from './shittahDefaults';

// ---------------------------------------------------------------------------
// Public Types
// ---------------------------------------------------------------------------

export type DailyLearningTrack = 'daf_yomi' | 'rambam_3' | 'rambam_1' | 'chumash';

export const DAILY_LEARNING_TRACKS: readonly DailyLearningTrack[] = [
  'daf_yomi',
  'rambam_3',
  'rambam_1',
  'chumash',
];

export type LocalizedText = Readonly<Record<Lang, string>>;

export interface CivilDate {
  readonly year: number;
  /** 1..12 */
  readonly month: number;
  /** 1..31 */
  readonly day: number;
}

export type DailyDateInput = Date | CivilDate | string;

export type DailyLearningTimeZone = 'local' | 'jerusalem' | LiveTimeZone;

export interface DailyLearningOptions {
  /** Timezone used when `date` is a JS `Date` instance. Defaults to `'local'` so evening Diaspora learners stay on their current civil day. */
  readonly timeZone?: DailyLearningTimeZone;
  /** Eretz Yisrael vs. Diaspora Torah reading schedule for Chumash. Defaults to `false` (standard Diaspora Chitas). */
  readonly israel?: boolean;
}

export type CameraPresetId =
  | 'mount'
  | 'outer'
  | 'court'
  | 'inner'
  | 'altar'
  | 'ramp'
  | 'basin'
  | 'rings'
  | 'ulam'
  | 'heichal'
  | 'menorah'
  | 'table'
  | 'incense'
  | 'curtain'
  | 'ark'
  | 'water'
  | 'west'
  | 'chambers';

export type ShittahKey = keyof ShittahOptions;

export interface DailyLearningAction {
  readonly era: TempleEraId;
  readonly cameraPreset?: CameraPresetId;
  readonly eventId?: FestivalEventId;
  readonly stepId?: string;
  readonly sequenceId?: SequenceId;
  readonly stageId?: string;
  readonly storyId?: StoryId;
  readonly keliId?: InspectableKliId;
  readonly sourceId: string;
  readonly shittahKeys: readonly ShittahKey[];
}

export type HighlightRelevance = 'direct' | 'related' | 'contextual';

export interface DailyLearningHighlight {
  readonly id: string;
  readonly track: DailyLearningTrack;
  readonly citation: LocalizedText;
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  /** `'direct'` for exact daf/chapter/aliyah Mikdash hits; `'related'` for broader Temple-section or parashah fallbacks; `'contextual'` for thematic Torah links. */
  readonly relevance: HighlightRelevance;
  readonly action: DailyLearningAction;
}

export type TalmudSederId = 'zeraim' | 'moed' | 'nashim' | 'nezikin' | 'kodshim' | 'taharos';

export type BavliTractateId =
  | 'berachos'
  | 'shabbos'
  | 'eruvin'
  | 'pesachim'
  | 'shekalim'
  | 'yoma'
  | 'sukkah'
  | 'beitzah'
  | 'rosh_hashanah'
  | 'taanis'
  | 'megillah'
  | 'moed_katan'
  | 'chagigah'
  | 'yevamos'
  | 'kesubos'
  | 'nedarim'
  | 'nazir'
  | 'sotah'
  | 'gittin'
  | 'kiddushin'
  | 'bava_kamma'
  | 'bava_metzia'
  | 'bava_basra'
  | 'sanhedrin'
  | 'makkos'
  | 'shevuos'
  | 'avodah_zarah'
  | 'horayos'
  | 'zevachim'
  | 'menachos'
  | 'chullin'
  | 'bechoros'
  | 'arachin'
  | 'temurah'
  | 'kerisus'
  | 'meilah'
  | 'kinnim'
  | 'tamid'
  | 'middos'
  | 'niddah';

export interface DafYomiReading {
  readonly track: 'daf_yomi';
  readonly date: CivilDate;
  readonly iso: string;
  readonly cycle: number;
  /** 1-indexed day within the cycle (`1..2711`, or `1..2702` for historical Cycles 1-7). */
  readonly dayOfCycle: number;
  readonly totalDaysInCycle: number;
  readonly seder: TalmudSederId;
  readonly tractateId: BavliTractateId;
  readonly tractateName: LocalizedText;
  readonly daf: number;
  readonly dafHe: string;
  readonly citation: LocalizedText;
  readonly highlight: DailyLearningHighlight | null;
}

export type RambamSeferId =
  | 'intro'
  | 'mada'
  | 'ahavah'
  | 'zemanim'
  | 'nashim'
  | 'kedushah'
  | 'haflaah'
  | 'zeraim'
  | 'avodah'
  | 'korbanos'
  | 'taharah'
  | 'nezikin'
  | 'kinyan'
  | 'mishpatim'
  | 'shoftim';

export type RambamHilchosId =
  // Introductory sections
  | 'intro_transmission'
  | 'intro_positive'
  | 'intro_negative'
  | 'intro_overview'
  // 1. Sefer HaMada
  | 'yesodei_hatorah'
  | 'deos'
  | 'talmud_torah'
  | 'avodas_kochavim'
  | 'teshuvah'
  // 2. Sefer Ahavah
  | 'krias_shema'
  | 'tefillah'
  | 'tefillin'
  | 'tzitzis'
  | 'berachos'
  | 'milah'
  | 'order_of_prayer'
  // 3. Sefer Zemanim
  | 'shabbos'
  | 'eruvin'
  | 'shevisas_asor'
  | 'shevisas_yom_tov'
  | 'chametz_umatzah'
  | 'shofar_sukkah_lulav'
  | 'shekalim'
  | 'kiddush_hachodesh'
  | 'taaniyos'
  | 'megillah_chanukah'
  // 4. Sefer Nashim
  | 'ishus'
  | 'gerushin'
  | 'yibbum_chalitzah'
  | 'naarah_besulah'
  | 'sotah'
  // 5. Sefer Kedushah
  | 'issurei_biah'
  | 'maachalos_asuros'
  | 'shechitah'
  // 6. Sefer Hafla'ah
  | 'shevuos'
  | 'nedarim'
  | 'nezirus'
  | 'arachin_vacharamim'
  // 7. Sefer Zeraim
  | 'kilayim'
  | 'matnos_aniyim'
  | 'terumos'
  | 'maaser'
  | 'maaser_sheni'
  | 'bikkurim'
  | 'shemitah_veyovel'
  // 8. Sefer Avodah
  | 'beis_habechirah'
  | 'klei_hamikdash'
  | 'bias_hamikdash'
  | 'issurei_hamizbeach'
  | 'maaseh_hakorbanos'
  | 'temidin_umusafin'
  | 'pesulei_hamukdashin'
  | 'avodas_yom_hakippurim'
  | 'meilah'
  // 9. Sefer Korbanos
  | 'korban_pesach'
  | 'chagigah'
  | 'bechoros'
  | 'shegagos'
  | 'mechusrei_kapparah'
  | 'temurah'
  // 10. Sefer Taharah
  | 'tumas_mes'
  | 'parah_adumah'
  | 'tumas_tzaraas'
  | 'metamei_mishkav'
  | 'shear_avos_hatumos'
  | 'tumas_ochalin'
  | 'keilim'
  | 'mikvaos'
  // 11. Sefer Nezikin
  | 'nizkei_mamon'
  | 'geneivah'
  | 'gezeilah_vaaveidah'
  | 'chovel_umazik'
  | 'rotzeach'
  // 12. Sefer Kinyan
  | 'mechirah'
  | 'zechiyah_umatanah'
  | 'shechenim'
  | 'sheluchin_veshutafin'
  | 'avadim'
  // 13. Sefer Mishpatim
  | 'sechirus'
  | 'sheeilah_ufikadon'
  | 'malveh_veloveh'
  | 'toein_venitan'
  | 'nachalos'
  // 14. Sefer Shoftim
  | 'sanhedrin'
  | 'eidus'
  | 'mamrim'
  | 'aveilus'
  | 'melachim';

export interface RambamChapterSegment {
  readonly seferId: RambamSeferId;
  readonly hilchosId: RambamHilchosId;
  readonly hilchosName: LocalizedText;
  readonly startChapter: number;
  readonly endChapter: number;
  /** True for non-numbered introductory days (Transmission, Positive/Negative Mitzvot, Overview). */
  readonly isIntro?: boolean;
  /** Optional custom chapter/unit label (e.g. `1–45`, `4–5`, `8–9 (Haggadah)`). */
  readonly rangeLabel?: LocalizedText;
}

export interface Rambam3Reading {
  readonly track: 'rambam_3';
  readonly date: CivilDate;
  readonly iso: string;
  readonly cycle: number;
  /** 1-indexed day within the 339-day cycle (`1..339`). */
  readonly dayOfCycle: number;
  readonly totalDaysInCycle: 339;
  readonly isIntroDay: boolean;
  readonly segments: readonly RambamChapterSegment[];
  readonly citation: LocalizedText;
  readonly highlight: DailyLearningHighlight | null;
}

export interface Rambam1Reading {
  readonly track: 'rambam_1';
  readonly date: CivilDate;
  readonly iso: string;
  readonly cycle: number;
  /** 1-indexed day within the 1,017-day cycle (`1..1017`). */
  readonly dayOfCycle: number;
  readonly totalDaysInCycle: 1017;
  readonly isIntroDay: boolean;
  readonly segment: RambamChapterSegment;
  readonly citation: LocalizedText;
  readonly highlight: DailyLearningHighlight | null;
}

export type WeeklyParshaKey = ParshaId | DoubleParshaId;

export type AliyahNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface ChumashSecondaryReading {
  readonly sefer: SeferTorahId;
  readonly seferName: LocalizedText;
  readonly parshaKey: WeeklyParshaKey;
  readonly parshaName: LocalizedText;
  readonly aliyahStart: AliyahNumber;
  readonly aliyahEnd: AliyahNumber;
  readonly aliyahName: LocalizedText;
  readonly versesEn: string;
  readonly versesHe: string;
}

export interface ChumashReading {
  readonly track: 'chumash';
  readonly date: CivilDate;
  readonly iso: string;
  readonly israel: boolean;
  readonly sefer: SeferTorahId;
  readonly seferName: LocalizedText;
  readonly parshaKey: WeeklyParshaKey;
  readonly parshaIds: readonly ParshaId[];
  readonly isDoubleParsha: boolean;
  readonly parshaName: LocalizedText;
  /** Starting Aliyah (`1..7`). Equals `aliyahEnd` on ordinary days; spans multiple aliyos on Simchas Torah & Isru Chag. */
  readonly aliyah: AliyahNumber;
  /** Ending Aliyah (`1..7`, inclusive). */
  readonly aliyahEnd: AliyahNumber;
  readonly aliyahName: LocalizedText;
  /** Standard verse span, e.g. `"49:27–50:20"` or `"33:1–34:12"`. */
  readonly versesEn: string;
  /** Pure Hebrew numeral verse span, e.g. `"מ״ט:כ״ז–נ׳:כ׳"`. */
  readonly versesHe: string;
  /** Present on Simchas Torah when Chitas concludes Vezos HaBerachah and immediately begins Bereishis. */
  readonly secondaryReading?: ChumashSecondaryReading;
  /** Non-null when the upcoming Shabbos has a special Yom Tov or Chol HaMoed reading. */
  readonly festivalShabbos: FestivalShabbosId | null;
  readonly citation: LocalizedText;
  readonly highlight: DailyLearningHighlight | null;
}

export interface DailyLearningDay {
  readonly date: CivilDate;
  readonly iso: string;
  readonly hebrewDate: HebrewDate;
  readonly dafYomi: DafYomiReading;
  readonly rambam3: Rambam3Reading;
  readonly rambam1: Rambam1Reading;
  readonly chumash: ChumashReading;
  /** Active Beis HaMikdash highlights across the 4 tracks, ordered with `'direct'` relevance first. */
  readonly highlights: readonly DailyLearningHighlight[];
}

export interface DailyLearningReport {
  readonly today: DailyLearningDay;
  readonly upcoming: readonly DailyLearningDay[];
}

// ---------------------------------------------------------------------------
// Localized Helper & Track Labels
// ---------------------------------------------------------------------------

const l6 = (
  en: string,
  he: string,
  yi: string,
  fr: string,
  ru: string,
  es: string,
): LocalizedText => ({ en, he, yi, fr, ru, es });

export const TRACK_LABELS: Readonly<Record<DailyLearningTrack, LocalizedText>> = {
  daf_yomi: l6('Daf Yomi', 'דף היומי', 'דף היומי', 'Daf Yomi', 'Даф Йоми', 'Daf Yomi'),
  rambam_3: l6(
    'Rambam (3 Chapters)',
    'רמב״ם (ג׳ פרקים)',
    'רמב״ם (ג׳ פרקים)',
    'Rambam (3 chapitres)',
    'Рамбам (3 главы)',
    'Rambam (3 capítulos)',
  ),
  rambam_1: l6(
    'Rambam (1 Chapter)',
    'רמב״ם (פרק אחד)',
    'רמב״ם (איין פרק)',
    'Rambam (1 chapitre)',
    'Рамбам (1 глава)',
    'Rambam (1 capítulo)',
  ),
  chumash: l6(
    'Daily Chumash (Chitas)',
    'חומש יומי (חת״ת)',
    'טעגליכער חומש (חת״ת)',
    'Houmach quotidien (Hitas)',
    'Ежедневный Хумаш (Хитас)',
    'Jumash diario (Jitas)',
  ),
};

// ---------------------------------------------------------------------------
// Pure Civil Date & Hebrew Gematria Utilities
// ---------------------------------------------------------------------------

const MS_PER_DAY = 86_400_000;
/** Hebrew day 1 is 1 Tishrei of year 1; adding this converts Hebrew day -> Unix epoch day (matches `liveSchedule.ts`). */
const HEBREW_TO_UNIX_DAY = -2_092_591;

const mod = (n: number, m: number): number => ((n % m) + m) % m;

/** Returns today's civil date in `Asia/Jerusalem` (or for any provided `Date`). */
export function getJerusalemCivilDate(date: Date = new Date()): CivilDate {
  const w = jerusalemWallParts(date);
  return { year: w.year, month: w.month, day: w.day };
}

/** Alias matching prompt naming convention for Jerusalem civil date lookup. */
export const getJerusalemDate = getJerusalemCivilDate;

export function formatCivilDateIso(d: CivilDate): string {
  return `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

export function civilDateToEpochDay(d: CivilDate): number {
  return Math.floor(Date.UTC(d.year, d.month - 1, d.day) / MS_PER_DAY);
}

export function epochDayToCivilDate(epochDay: number): CivilDate {
  const utc = new Date(epochDay * MS_PER_DAY);
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

export function addCivilDays(d: CivilDate, deltaDays: number): CivilDate {
  return epochDayToCivilDate(civilDateToEpochDay(d) + deltaDays);
}

export function parseCivilDate(
  input?: DailyDateInput,
  timeZone: DailyLearningTimeZone = 'local',
): CivilDate {
  if (input === undefined) {
    return parseCivilDate(new Date(), timeZone);
  }
  if (typeof input === 'string') {
    const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(input.trim());
    if (!match) {
      throw new RangeError(`Invalid civil date string (expected YYYY-MM-DD): ${input}`);
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    validateCivilDate(year, month, day);
    return { year, month, day };
  }
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      throw new RangeError('Invalid Date passed to dailyLearning');
    }
    if (timeZone === 'jerusalem' || timeZone === 'Asia/Jerusalem') {
      return getJerusalemCivilDate(input);
    }
    return {
      year: input.getFullYear(),
      month: input.getMonth() + 1,
      day: input.getDate(),
    };
  }
  validateCivilDate(input.year, input.month, input.day);
  return { year: input.year, month: input.month, day: input.day };
}

function validateCivilDate(year: number, month: number, day: number): void {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new RangeError(`Civil date components must be integers: ${year}-${month}-${day}`);
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new RangeError(`Out-of-range civil date: ${year}-${month}-${day}`);
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year
    || check.getUTCMonth() + 1 !== month
    || check.getUTCDate() !== day
  ) {
    throw new RangeError(`Non-existent Gregorian calendar date: ${year}-${month}-${day}`);
  }
}

const HE_ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'] as const;
const HE_TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'] as const;
const HE_HUNDREDS = ['', 'ק', 'ר', 'ש', 'ת'] as const;

/** Formats positive integers (`1..999`) in traditional Hebrew gematria, avoiding Divine Name pairs (`15` -> `ט״ו`, `16` -> `ט״ז`). */
export function hebrewNumeral(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 999) {
    throw new RangeError(`hebrewNumeral expects integer 1..999, got ${n}`);
  }
  let rest = n;
  let out = '';
  while (rest >= 400) {
    out += 'ת';
    rest -= 400;
  }
  if (rest >= 100) {
    out += HE_HUNDREDS[Math.floor(rest / 100)];
    rest %= 100;
  }
  if (rest === 15) {
    out += 'טו';
  } else if (rest === 16) {
    out += 'טז';
  } else {
    out += HE_TENS[Math.floor(rest / 10)];
    out += HE_ONES[rest % 10];
  }
  return out.length === 1 ? `${out}׳` : `${out.slice(0, -1)}״${out.slice(-1)}`;
}

/** Converts an ASCII chapter:verse span like `"49:27–50:20"` or `"25:1–16"` to pure Hebrew numerals. */
export function formatVerseRangeHe(span: string): string {
  return span.replace(/\d+/g, (digits) => hebrewNumeral(Number(digits)));
}

function formatChapterRangeHe(start: number, end: number): string {
  return start === end ? hebrewNumeral(start) : `${hebrewNumeral(start)}–${hebrewNumeral(end)}`;
}

// ---------------------------------------------------------------------------
// Track 1: Daf Yomi (Talmud Bavli — 2,711-daf Modern Cycle & Cycles 1-7)
// ---------------------------------------------------------------------------

export interface DafYomiTractateSpec {
  readonly id: BavliTractateId;
  readonly seder: TalmudSederId;
  readonly startDaf: number;
  readonly endDaf: number;
  readonly name: LocalizedText;
}

/**
 * All 40 Bavli Daf Yomi tractates in exact global cycle order (2,711 dafim total).
 * Vilna pagination for the closing Kodshim tractates:
 *   Meilah 2-22 (21 dafim) -> Kinnim 23-25 (3 dafim) -> Tamid 26-33 (8 dafim) -> Middos 34-37 (4 dafim) -> Niddah 2-73 (72 dafim).
 */
export const DAF_YOMI_TRACTATES: readonly DafYomiTractateSpec[] = [
  // Seder Zeraim
  { id: 'berachos', seder: 'zeraim', startDaf: 2, endDaf: 64, name: l6('Berachos', 'ברכות', 'ברכות', 'Berakhoth', 'Брахот', 'Berajot') },
  // Seder Moed
  { id: 'shabbos', seder: 'moed', startDaf: 2, endDaf: 157, name: l6('Shabbos', 'שבת', 'שבת', 'Chabbath', 'Шаббат', 'Shabat') },
  { id: 'eruvin', seder: 'moed', startDaf: 2, endDaf: 105, name: l6('Eruvin', 'עירובין', 'עירובין', 'Érouvin', 'Эрувин', 'Eruvín') },
  { id: 'pesachim', seder: 'moed', startDaf: 2, endDaf: 121, name: l6('Pesachim', 'פסחים', 'פסחים', 'Pessa’him', 'Псахим', 'Pesajim') },
  { id: 'shekalim', seder: 'moed', startDaf: 2, endDaf: 22, name: l6('Shekalim', 'שקלים', 'שקלים', 'Chekalim', 'Шкалим', 'Shekalim') },
  { id: 'yoma', seder: 'moed', startDaf: 2, endDaf: 88, name: l6('Yoma', 'יומא', 'יומא', 'Yoma', 'Йома', 'Yoma') },
  { id: 'sukkah', seder: 'moed', startDaf: 2, endDaf: 56, name: l6('Sukkah', 'סוכה', 'סוכה', 'Soukka', 'Сукка', 'Sucá') },
  { id: 'beitzah', seder: 'moed', startDaf: 2, endDaf: 40, name: l6('Beitzah', 'ביצה', 'ביצה', 'Béitsa', 'Бейца', 'Beitzá') },
  { id: 'rosh_hashanah', seder: 'moed', startDaf: 2, endDaf: 35, name: l6('Rosh Hashanah', 'ראש השנה', 'ראש השנה', 'Roch Hachana', 'Рош а-Шана', 'Rosh Hashaná') },
  { id: 'taanis', seder: 'moed', startDaf: 2, endDaf: 31, name: l6('Taanis', 'תענית', 'תענית', 'Ta’anith', 'Таанит', 'Taanit') },
  { id: 'megillah', seder: 'moed', startDaf: 2, endDaf: 32, name: l6('Megillah', 'מגילה', 'מגילה', 'Méguila', 'Мегила', 'Meguilá') },
  { id: 'moed_katan', seder: 'moed', startDaf: 2, endDaf: 29, name: l6('Moed Katan', 'מועד קטן', 'מועד קטן', 'Mo’ed Katan', 'Моэд Катан', 'Moed Katán') },
  { id: 'chagigah', seder: 'moed', startDaf: 2, endDaf: 27, name: l6('Chagigah', 'חגיגה', 'חגיגה', 'Haguiga', 'Хагига', 'Jaguigá') },
  // Seder Nashim
  { id: 'yevamos', seder: 'nashim', startDaf: 2, endDaf: 122, name: l6('Yevamos', 'יבמות', 'יבמות', 'Yévamoth', 'Йевамот', 'Yevamot') },
  { id: 'kesubos', seder: 'nashim', startDaf: 2, endDaf: 112, name: l6('Kesubos', 'כתובות', 'כתובות', 'Kétouboth', 'Ктубот', 'Ketubot') },
  { id: 'nedarim', seder: 'nashim', startDaf: 2, endDaf: 91, name: l6('Nedarim', 'נדרים', 'נדרים', 'Nédarim', 'Недарим', 'Nedarim') },
  { id: 'nazir', seder: 'nashim', startDaf: 2, endDaf: 66, name: l6('Nazir', 'נזיר', 'נזיר', 'Nazir', 'Назир', 'Nazir') },
  { id: 'sotah', seder: 'nashim', startDaf: 2, endDaf: 49, name: l6('Sotah', 'סוטה', 'סוטה', 'Sota', 'Сота', 'Sotá') },
  { id: 'gittin', seder: 'nashim', startDaf: 2, endDaf: 90, name: l6('Gittin', 'גיטין', 'גיטין', 'Guittin', 'Гитин', 'Guitín') },
  { id: 'kiddushin', seder: 'nashim', startDaf: 2, endDaf: 82, name: l6('Kiddushin', 'קידושין', 'קידושין', 'Kiddouchin', 'Кидушин', 'Kidushín') },
  // Seder Nezikin
  { id: 'bava_kamma', seder: 'nezikin', startDaf: 2, endDaf: 119, name: l6('Bava Kamma', 'בבא קמא', 'בבא קמא', 'Bava Kama', 'Бава Кама', 'Bava Kamá') },
  { id: 'bava_metzia', seder: 'nezikin', startDaf: 2, endDaf: 119, name: l6('Bava Metzia', 'בבא מציעא', 'בבא מציעא', 'Bava Métsia', 'Бава Мециа', 'Bava Metziá') },
  { id: 'bava_basra', seder: 'nezikin', startDaf: 2, endDaf: 176, name: l6('Bava Basra', 'בבא בתרא', 'בבא בתרא', 'Bava Bathra', 'Бава Батра', 'Bava Batrá') },
  { id: 'sanhedrin', seder: 'nezikin', startDaf: 2, endDaf: 113, name: l6('Sanhedrin', 'סנהדרין', 'סנהדרין', 'Sanhédrin', 'Сангедрин', 'Sanedrín') },
  { id: 'makkos', seder: 'nezikin', startDaf: 2, endDaf: 24, name: l6('Makkos', 'מכות', 'מכות', 'Makkoth', 'Макот', 'Makot') },
  { id: 'shevuos', seder: 'nezikin', startDaf: 2, endDaf: 49, name: l6('Shevuos', 'שבועות', 'שבועות', 'Chévou’oth', 'Швуот', 'Shevuot') },
  { id: 'avodah_zarah', seder: 'nezikin', startDaf: 2, endDaf: 76, name: l6('Avodah Zarah', 'עבודה זרה', 'עבודה זרה', 'Avoda Zara', 'Авода Зара', 'Avodá Zará') },
  { id: 'horayos', seder: 'nezikin', startDaf: 2, endDaf: 14, name: l6('Horayos', 'הוריות', 'הוריות', 'Horayoth', 'Орайот', 'Horayot') },
  // Seder Kodshim
  { id: 'zevachim', seder: 'kodshim', startDaf: 2, endDaf: 120, name: l6('Zevachim', 'זבחים', 'זבחים', 'Zéva’him', 'Звахим', 'Zevajim') },
  { id: 'menachos', seder: 'kodshim', startDaf: 2, endDaf: 110, name: l6('Menachos', 'מנחות', 'מנחות', 'Ména’hoth', 'Менахот', 'Menajot') },
  { id: 'chullin', seder: 'kodshim', startDaf: 2, endDaf: 142, name: l6('Chullin', 'חולין', 'חולין', 'Houlin', 'Хулин', 'Julín') },
  { id: 'bechoros', seder: 'kodshim', startDaf: 2, endDaf: 61, name: l6('Bechoros', 'בכורות', 'בכורות', 'Békhoroth', 'Бхорот', 'Bejorot') },
  { id: 'arachin', seder: 'kodshim', startDaf: 2, endDaf: 34, name: l6('Arachin', 'ערכין', 'ערכין', 'Arakhin', 'Арахин', 'Arajín') },
  { id: 'temurah', seder: 'kodshim', startDaf: 2, endDaf: 34, name: l6('Temurah', 'תמורה', 'תמורה', 'Témoura', 'Тмура', 'Temurá') },
  { id: 'kerisus', seder: 'kodshim', startDaf: 2, endDaf: 28, name: l6('Kerisus', 'כריתות', 'כריתות', 'Kérithoth', 'Критот', 'Keritot') },
  { id: 'meilah', seder: 'kodshim', startDaf: 2, endDaf: 22, name: l6('Meilah', 'מעילה', 'מעילה', 'Mé’ila', 'Меила', 'Meilá') },
  { id: 'kinnim', seder: 'kodshim', startDaf: 23, endDaf: 25, name: l6('Kinnim', 'קינים', 'קינים', 'Kinnim', 'Киним', 'Kinim') },
  { id: 'tamid', seder: 'kodshim', startDaf: 26, endDaf: 33, name: l6('Tamid', 'תמיד', 'תמיד', 'Tamid', 'Тамид', 'Tamid') },
  { id: 'middos', seder: 'kodshim', startDaf: 34, endDaf: 37, name: l6('Middos', 'מדות', 'מדות', 'Middoth', 'Мидот', 'Midot') },
  // Seder Taharos
  { id: 'niddah', seder: 'taharos', startDaf: 2, endDaf: 73, name: l6('Niddah', 'נדה', 'נדה', 'Nidda', 'Нида', 'Nidá') },
];

export const DAF_YOMI_CYCLE_DAYS = 2711;
const DAF_YOMI_LEGACY_CYCLE_DAYS = 2702;
/** Cycle 14 Day 1: 2020-01-05 (Berachos 2). */
const DAF_YOMI_CYCLE_14_EPOCH_DAY = civilDateToEpochDay({ year: 2020, month: 1, day: 5 });
/** Cycle 8 Day 1: 1975-06-24 (first 2,711-daf cycle with 22-daf Shekalim). */
const DAF_YOMI_CYCLE_8_EPOCH_DAY = DAF_YOMI_CYCLE_14_EPOCH_DAY - 6 * DAF_YOMI_CYCLE_DAYS;
/** Cycle 1 Day 1: 1923-09-11 (1 Tishrei 5684 — Rabbi Meir Shapiro's inauguration). */
const DAF_YOMI_CYCLE_1_EPOCH_DAY = DAF_YOMI_CYCLE_8_EPOCH_DAY - 7 * DAF_YOMI_LEGACY_CYCLE_DAYS;

function resolveDafYomiPosition(
  dayIndex: number,
  legacyShekalim: boolean,
): { readonly tractate: DafYomiTractateSpec; readonly daf: number } {
  let rem = dayIndex;
  for (const tractate of DAF_YOMI_TRACTATES) {
    const endDaf = legacyShekalim && tractate.id === 'shekalim' ? 13 : tractate.endDaf;
    const len = endDaf - tractate.startDaf + 1;
    if (rem < len) {
      return { tractate, daf: tractate.startDaf + rem };
    }
    rem -= len;
  }
  const last = DAF_YOMI_TRACTATES[DAF_YOMI_TRACTATES.length - 1]!;
  return { tractate: last, daf: last.endDaf };
}

export function getDafYomi(
  date?: DailyDateInput,
  options?: DailyLearningOptions,
): DafYomiReading {
  const civil = parseCivilDate(date, options?.timeZone);
  const epochDay = civilDateToEpochDay(civil);
  const iso = formatCivilDateIso(civil);

  let cycle: number;
  let dayIndex: number;
  let totalDaysInCycle: number;
  let legacyShekalim = false;

  if (epochDay >= DAF_YOMI_CYCLE_8_EPOCH_DAY) {
    const offset = epochDay - DAF_YOMI_CYCLE_14_EPOCH_DAY;
    cycle = 14 + Math.floor(offset / DAF_YOMI_CYCLE_DAYS);
    dayIndex = mod(offset, DAF_YOMI_CYCLE_DAYS);
    totalDaysInCycle = DAF_YOMI_CYCLE_DAYS;
  } else {
    const offset = epochDay - DAF_YOMI_CYCLE_1_EPOCH_DAY;
    cycle = 1 + Math.floor(offset / DAF_YOMI_LEGACY_CYCLE_DAYS);
    dayIndex = mod(offset, DAF_YOMI_LEGACY_CYCLE_DAYS);
    totalDaysInCycle = DAF_YOMI_LEGACY_CYCLE_DAYS;
    legacyShekalim = true;
  }

  const { tractate, daf } = resolveDafYomiPosition(dayIndex, legacyShekalim);
  const dafHe = hebrewNumeral(daf);
  const citation: LocalizedText = {
    en: `${tractate.name.en} ${daf}`,
    he: `${tractate.name.he} ${dafHe}`,
    yi: `${tractate.name.yi} ${dafHe}`,
    fr: `${tractate.name.fr} ${daf}`,
    ru: `${tractate.name.ru} ${daf}`,
    es: `${tractate.name.es} ${daf}`,
  };

  return {
    track: 'daf_yomi',
    date: civil,
    iso,
    cycle,
    dayOfCycle: dayIndex + 1,
    totalDaysInCycle,
    seder: tractate.seder,
    tractateId: tractate.id,
    tractateName: tractate.name,
    daf,
    dafHe,
    citation,
    highlight: resolveDafYomiHighlight(tractate.id, daf, citation),
  };
}

// ---------------------------------------------------------------------------
// Tracks 2 & 3: Daily Rambam (Mishneh Torah — 3 Perakim & 1 Perek)
// ---------------------------------------------------------------------------

export interface RambamSeferSpec {
  readonly id: RambamSeferId;
  readonly name: LocalizedText;
}

export const RAMBAM_SEFARIM: readonly RambamSeferSpec[] = [
  { id: 'intro', name: l6('Introduction', 'הקדמה', 'הקדמה', 'Introduction', 'Введение', 'Introducción') },
  { id: 'mada', name: l6('Sefer HaMada', 'ספר המדע', 'ספר המדע', 'Séfer HaMada', 'Сефер а-Мада', 'Sefer HaMadá') },
  { id: 'ahavah', name: l6('Sefer Ahavah', 'ספר אהבה', 'ספר אהבה', 'Séfer Ahava', 'Сефер Аава', 'Sefer Ahavá') },
  { id: 'zemanim', name: l6('Sefer Zemanim', 'ספר זמנים', 'ספר זמנים', 'Séfer Zémanim', 'Сефер Зманим', 'Sefer Zemanim') },
  { id: 'nashim', name: l6('Sefer Nashim', 'ספר נשים', 'ספר נשים', 'Séfer Nachim', 'Сефер Нашим', 'Sefer Nashim') },
  { id: 'kedushah', name: l6('Sefer Kedushah', 'ספר קדושה', 'ספר קדושה', 'Séfer Kédoucha', 'Сефер Кдуша', 'Sefer Kedushá') },
  { id: 'haflaah', name: l6('Sefer Hafla’ah', 'ספר הפלאה', 'ספר הפלאה', 'Séfer Hafla’a', 'Сефер Афлаа', 'Sefer Haflaá') },
  { id: 'zeraim', name: l6('Sefer Zeraim', 'ספר זרעים', 'ספר זרעים', 'Séfer Zéra’im', 'Сефер Зраим', 'Sefer Zeraim') },
  { id: 'avodah', name: l6('Sefer Avodah', 'ספר עבודה', 'ספר עבודה', 'Séfer Avoda', 'Сефер Авода', 'Sefer Avodá') },
  { id: 'korbanos', name: l6('Sefer Korbanos', 'ספר קרבנות', 'ספר קרבנות', 'Séfer Korbanoth', 'Сефер Корбанот', 'Sefer Korbanot') },
  { id: 'taharah', name: l6('Sefer Taharah', 'ספר טהרה', 'ספר טהרה', 'Séfer Tahara', 'Сефер Таара', 'Sefer Tahará') },
  { id: 'nezikin', name: l6('Sefer Nezikin', 'ספר נזיקין', 'ספר נזיקין', 'Séfer Nézikin', 'Сефер Незикин', 'Sefer Nezikín') },
  { id: 'kinyan', name: l6('Sefer Kinyan', 'ספר קנין', 'ספר קנין', 'Séfer Kinyan', 'Сефер Киньян', 'Sefer Kinián') },
  { id: 'mishpatim', name: l6('Sefer Mishpatim', 'ספר משפטים', 'ספר משפטים', 'Séfer Michpatim', 'Сефер Мишпатим', 'Sefer Mishpatim') },
  { id: 'shoftim', name: l6('Sefer Shoftim', 'ספר שופטים', 'ספר שופטים', 'Séfer Chofetim', 'Сефер Шофтим', 'Sefer Shoftim') },
];

export interface RambamHilchosSpec {
  readonly id: RambamHilchosId;
  readonly seferId: RambamSeferId;
  /** Number of chapters in the 3-chapters-a-day table (sum = 1,005). */
  readonly chapters3: number;
  /** Number of days/chapters in the 1-chapter-a-day table (sum = 1,005). */
  readonly chapters1: number;
  readonly name: LocalizedText;
}

/**
 * All 83 canonical Hilchos of the Mishneh Torah (1,000 chapters) plus Seder HaTefillot (Order of Prayer),
 * with exact Chabad/Hebcal unit counts for both 3-Perakim (Order of Prayer = 5, Chametz u'Matzah = 8 w/ Haggadah)
 * and 1-Perek (Order of Prayer = 4 w/ 4-5 combined, Chametz u'Matzah = 9 w/ Ch. 9 Haggadah).
 */
export const RAMBAM_HILCHOS: readonly RambamHilchosSpec[] = [
  // 1. Sefer HaMada (46)
  { id: 'yesodei_hatorah', seferId: 'mada', chapters3: 10, chapters1: 10, name: l6('Hilchos Yesodei HaTorah', 'הלכות יסודי התורה', 'הלכות יסודי התורה', 'Hilkhot Yéssodéi HaTorah', 'Законы основ Торы (Йесодей а-Тора)', 'Hiljot Iesodei HaTorá') },
  { id: 'deos', seferId: 'mada', chapters3: 7, chapters1: 7, name: l6('Hilchos De’os', 'הלכות דעות', 'הלכות דעות', 'Hilkhot Dé’oth', 'Законы нравов (Деот)', 'Hiljot Deot') },
  { id: 'talmud_torah', seferId: 'mada', chapters3: 7, chapters1: 7, name: l6('Hilchos Talmud Torah', 'הלכות תלמוד תורה', 'הלכות תלמוד תורה', 'Hilkhot Talmoud Torah', 'Законы изучения Торы (Талмуд Тора)', 'Hiljot Talmud Torá') },
  { id: 'avodas_kochavim', seferId: 'mada', chapters3: 12, chapters1: 12, name: l6('Hilchos Avodas Kochavim', 'הלכות עבודה זרה', 'הלכות עבודה זרה', 'Hilkhot Avodath Kokhavim', 'Законы запрета идолопоклонства', 'Hiljot Avodat Kojavim') },
  { id: 'teshuvah', seferId: 'mada', chapters3: 10, chapters1: 10, name: l6('Hilchos Teshuvah', 'הלכות תשובה', 'הלכות תשובה', 'Hilkhot Téchouva', 'Законы раскаяния (Тшува)', 'Hiljot Teshuvá') },
  // 2. Sefer Ahavah (46 + Order of Prayer)
  { id: 'krias_shema', seferId: 'ahavah', chapters3: 4, chapters1: 4, name: l6('Hilchos Krias Shema', 'הלכות קריאת שמע', 'הלכות קריאת שמע', 'Hilkhot Kriath Chéma', 'Законы чтения Шма', 'Hiljot Kriat Shemá') },
  { id: 'tefillah', seferId: 'ahavah', chapters3: 15, chapters1: 15, name: l6('Hilchos Tefillah u’Birkas Kohanim', 'הלכות תפילה וברכת כהנים', 'הלכות תפילה וברכת כהנים', 'Hilkhot Téfila et Birkath Kohanim', 'Законы молитвы и Биркат Коаним', 'Hiljot Tefilá y Birkat Kohanim') },
  { id: 'tefillin', seferId: 'ahavah', chapters3: 10, chapters1: 10, name: l6('Hilchos Tefillin, Mezuzah v’Sefer Torah', 'הלכות תפילין ומזוזה וספר תורה', 'הלכות תפילין ומזוזה וספר תורה', 'Hilkhot Téfilin, Mézouza et Séfer Torah', 'Законы тфилин, мезузы и свитка Торы', 'Hiljot Tefilín, Mezuzá y Sefer Torá') },
  { id: 'tzitzis', seferId: 'ahavah', chapters3: 3, chapters1: 3, name: l6('Hilchos Tzitzis', 'הלכות ציצית', 'הלכות ציצית', 'Hilkhot Tsitsith', 'Законы цицит', 'Hiljot Tzitzit') },
  { id: 'berachos', seferId: 'ahavah', chapters3: 11, chapters1: 11, name: l6('Hilchos Berachos', 'הלכות ברכות', 'הלכות ברכות', 'Hilkhot Bérakhoth', 'Законы благословений (Брахот)', 'Hiljot Berajot') },
  { id: 'milah', seferId: 'ahavah', chapters3: 3, chapters1: 3, name: l6('Hilchos Milah', 'הלכות מילה', 'הלכות מילה', 'Hilkhot Mila', 'Законы обрезания (Мила)', 'Hiljot Milá') },
  { id: 'order_of_prayer', seferId: 'ahavah', chapters3: 5, chapters1: 4, name: l6('Order of Prayer', 'סדר תפילות כל השנה', 'סדר תפילות כל השנה', 'Ordre des prières', 'Порядок молитв (Седер Тфилот)', 'Orden de las plegarias') },
  // 3. Sefer Zemanim (107 + Haggadah day in 1-Perek)
  { id: 'shabbos', seferId: 'zemanim', chapters3: 30, chapters1: 30, name: l6('Hilchos Shabbos', 'הלכות שבת', 'הלכות שבת', 'Hilkhot Chabbath', 'Законы Шаббата', 'Hiljot Shabat') },
  { id: 'eruvin', seferId: 'zemanim', chapters3: 8, chapters1: 8, name: l6('Hilchos Eruvin', 'הלכות עירובין', 'הלכות עירובין', 'Hilkhot Érouvin', 'Законы эрувов (Эрувин)', 'Hiljot Eruvín') },
  { id: 'shevisas_asor', seferId: 'zemanim', chapters3: 3, chapters1: 3, name: l6('Hilchos Shevisas Asor', 'הלכות שביתת עשור', 'הלכות שביתת עשור', 'Hilkhot Chévithath Assor', 'Законы покоя десятого дня (Йом Кипур)', 'Hiljot Shevitat Asor') },
  { id: 'shevisas_yom_tov', seferId: 'zemanim', chapters3: 8, chapters1: 8, name: l6('Hilchos Shevisas Yom Tov', 'הלכות שביתת יום טוב', 'הלכות שביתת יום טוב', 'Hilkhot Chévithath Yom Tov', 'Законы праздников (Йом Тов)', 'Hiljot Shevitat Iom Tov') },
  { id: 'chametz_umatzah', seferId: 'zemanim', chapters3: 8, chapters1: 9, name: l6('Hilchos Chametz u’Matzah', 'הלכות חמץ ומצה', 'הלכות חמץ ומצה', 'Hilkhot Hamets ouMatsa', 'Законы хамеца и мацы', 'Hiljot Jametz uMatzá') },
  { id: 'shofar_sukkah_lulav', seferId: 'zemanim', chapters3: 8, chapters1: 8, name: l6('Hilchos Shofar, Sukkah v’Lulav', 'הלכות שופר וסוכה ולולב', 'הלכות שופר וסוכה ולולב', 'Hilkhot Chofar, Soukka et Loulav', 'Законы шофара, сукки и лулава', 'Hiljot Shofar, Sucá y Lulav') },
  { id: 'shekalim', seferId: 'zemanim', chapters3: 4, chapters1: 4, name: l6('Hilchos Shekalim', 'הלכות שקלים', 'הלכות שקלים', 'Hilkhot Chékalim', 'Законы шекелей (Шкалим)', 'Hiljot Shekalim') },
  { id: 'kiddush_hachodesh', seferId: 'zemanim', chapters3: 19, chapters1: 19, name: l6('Hilchos Kiddush HaChodesh', 'הלכות קידוש החודש', 'הלכות קידוש החודש', 'Hilkhot Kiddouch Ha’Hodech', 'Законы освящения нового месяца', 'Hiljot Kidush HaJodesh') },
  { id: 'taaniyos', seferId: 'zemanim', chapters3: 5, chapters1: 5, name: l6('Hilchos Ta’aniyos', 'הלכות תעניות', 'הלכות תעניות', 'Hilkhot Ta’anioth', 'Законы постов (Таанийот)', 'Hiljot Taaniot') },
  { id: 'megillah_chanukah', seferId: 'zemanim', chapters3: 4, chapters1: 4, name: l6('Hilchos Megillah v’Chanukah', 'הלכות מגילה וחנוכה', 'הלכות מגילה וחנוכה', 'Hilkhot Méguila et Hanouka', 'Законы Мегилы и Хануки', 'Hiljot Meguilá y Janucá') },
  // 4. Sefer Nashim (53)
  { id: 'ishus', seferId: 'nashim', chapters3: 25, chapters1: 25, name: l6('Hilchos Ishus', 'הלכות אישות', 'הלכות אישות', 'Hilkhot Ichouth', 'Законы брака (Ишут)', 'Hiljot Ishut') },
  { id: 'gerushin', seferId: 'nashim', chapters3: 13, chapters1: 13, name: l6('Hilchos Gerushin', 'הלכות גירושין', 'הלכות גירושין', 'Hilkhot Guérouchin', 'Законы развода (Герушин)', 'Hiljot Guerushín') },
  { id: 'yibbum_chalitzah', seferId: 'nashim', chapters3: 8, chapters1: 8, name: l6('Hilchos Yibbum v’Chalitzah', 'הלכות יבום וחליצה', 'הלכות יבום וחליצה', 'Hilkhot Yibboum et Halitsa', 'Законы йибума и халицы', 'Hiljot Ibum y Jalitzá') },
  { id: 'naarah_besulah', seferId: 'nashim', chapters3: 3, chapters1: 3, name: l6('Hilchos Na’arah Besulah', 'הלכות נערה בתולה', 'הלכות נערה בתולה', 'Hilkhot Na’ara Béthoula', 'Законы о девушке (Наара бетула)', 'Hiljot Naará Betulá') },
  { id: 'sotah', seferId: 'nashim', chapters3: 4, chapters1: 4, name: l6('Hilchos Sotah', 'הלכות סוטה', 'הלכות סוטה', 'Hilkhot Sota', 'Законы соты', 'Hiljot Sotá') },
  // 5. Sefer Kedushah (53)
  { id: 'issurei_biah', seferId: 'kedushah', chapters3: 22, chapters1: 22, name: l6('Hilchos Issurei Bi’ah', 'הלכות איסורי ביאה', 'הלכות איסורי ביאה', 'Hilkhot Issouréi Bi’a', 'Законы запретных связей', 'Hiljot Isurei Biá') },
  { id: 'maachalos_asuros', seferId: 'kedushah', chapters3: 17, chapters1: 17, name: l6('Hilchos Ma’achalos Asuros', 'הלכות מאכלות אסורות', 'הלכות מאכלות אסורות', 'Hilkhot Ma’akhaloth Assouroth', 'Законы запрещённой пищи', 'Hiljot Maajalot Asurot') },
  { id: 'shechitah', seferId: 'kedushah', chapters3: 14, chapters1: 14, name: l6('Hilchos Shechitah', 'הלכות שחיטה', 'הלכות שחיטה', 'Hilkhot Ché’hita', 'Законы шхиты', 'Hiljot Shejitá') },
  // 6. Sefer Hafla'ah (43)
  { id: 'shevuos', seferId: 'haflaah', chapters3: 12, chapters1: 12, name: l6('Hilchos Shevuos', 'הלכות שבועות', 'הלכות שבועות', 'Hilkhot Chévou’oth', 'Законы клятв (Швуот)', 'Hiljot Shevuot') },
  { id: 'nedarim', seferId: 'haflaah', chapters3: 13, chapters1: 13, name: l6('Hilchos Nedarim', 'הלכות נדרים', 'הלכות נדרים', 'Hilkhot Nédarim', 'Законы обетов (Недарим)', 'Hiljot Nedarim') },
  { id: 'nezirus', seferId: 'haflaah', chapters3: 10, chapters1: 10, name: l6('Hilchos Nezirus', 'הלכות נזירות', 'הלכות נזירות', 'Hilkhot Nézirouth', 'Законы назорейства (Незирут)', 'Hiljot Nezirut') },
  { id: 'arachin_vacharamim', seferId: 'haflaah', chapters3: 8, chapters1: 8, name: l6('Hilchos Arachin VaCharamim', 'הלכות ערכין וחרמין', 'הלכות ערכין וחרמין', 'Hilkhot Arakhin vaHaramim', 'Законы оценочных обетов и посвящений', 'Hiljot Arajín veJaramim') },
  // 7. Sefer Zeraim (85)
  { id: 'kilayim', seferId: 'zeraim', chapters3: 10, chapters1: 10, name: l6('Hilchos Kilayim', 'הלכות כלאים', 'הלכות כלאים', 'Hilkhot Kilayim', 'Законы смешений (Килаим)', 'Hiljot Kilaim') },
  { id: 'matnos_aniyim', seferId: 'zeraim', chapters3: 10, chapters1: 10, name: l6('Hilchos Matnos Aniyim', 'הלכות מתנות עניים', 'הלכות מתנות עניים', 'Hilkhot Mathnoth Aniyim', 'Законы даров бедным', 'Hiljot Matnot Aniyim') },
  { id: 'terumos', seferId: 'zeraim', chapters3: 15, chapters1: 15, name: l6('Hilchos Terumos', 'הלכות תרומות', 'הלכות תרומות', 'Hilkhot Téroumoth', 'Законы трумот', 'Hiljot Terumot') },
  { id: 'maaser', seferId: 'zeraim', chapters3: 14, chapters1: 14, name: l6('Hilchos Ma’aser', 'הלכות מעשר', 'הלכות מעשר', 'Hilkhot Ma’asser', 'Законы десятин (Маасер)', 'Hiljot Maaser') },
  { id: 'maaser_sheni', seferId: 'zeraim', chapters3: 11, chapters1: 11, name: l6('Hilchos Ma’aser Sheni v’Neta Revai', 'הלכות מעשר שני ונטע רבעי', 'הלכות מעשר שני ונטע רבעי', 'Hilkhot Ma’asser Chéni et Néta Réva’i', 'Законы второй десятины и плодов четвёртого года', 'Hiljot Maaser Shení y Netá Revaí') },
  { id: 'bikkurim', seferId: 'zeraim', chapters3: 12, chapters1: 12, name: l6('Hilchos Bikkurim', 'הלכות ביכורים', 'הלכות ביכורים', 'Hilkhot Bikkourim', 'Законы первинок (Бикурим)', 'Hiljot Bikurim') },
  { id: 'shemitah_veyovel', seferId: 'zeraim', chapters3: 13, chapters1: 13, name: l6('Hilchos Shemitah VeYovel', 'הלכות שמיטה ויובל', 'הלכות שמיטה ויובל', 'Hilkhot Chémita véYovel', 'Законы шмиты и юбилейного года (Йовель)', 'Hiljot Shemitá y Iovel') },
  // 8. Sefer Avodah (95)
  { id: 'beis_habechirah', seferId: 'avodah', chapters3: 8, chapters1: 8, name: l6('Hilchos Beis HaBechirah', 'הלכות בית הבחירה', 'הלכות בית הבחירה', 'Hilkhot Beith HaBé’hira', 'Законы Храма (Бейт а-Бхира)', 'Hiljot Beit HaBejirá') },
  { id: 'klei_hamikdash', seferId: 'avodah', chapters3: 10, chapters1: 10, name: l6('Hilchos Klei HaMikdash', 'הלכות כלי המקדש', 'הלכות כלי המקדש', 'Hilkhot Kléi HaMikdach', 'Законы сосудов Храма (Клей а-Микдаш)', 'Hiljot Klei HaMikdash') },
  { id: 'bias_hamikdash', seferId: 'avodah', chapters3: 9, chapters1: 9, name: l6('Hilchos Bi’as HaMikdash', 'הלכות ביאת המקדש', 'הלכות ביאת המקדש', 'Hilkhot Bi’ath HaMikdach', 'Законы входа в Храм (Биат а-Микдаш)', 'Hiljot Biat HaMikdash') },
  { id: 'issurei_hamizbeach', seferId: 'avodah', chapters3: 7, chapters1: 7, name: l6('Hilchos Issurei HaMizbeach', 'הלכות איסורי המזבח', 'הלכות איסורי המזבח', 'Hilkhot Issouréi HaMizbéa’h', 'Законы запрещённого для Жертвенника', 'Hiljot Isurei HaMizbeaj') },
  { id: 'maaseh_hakorbanos', seferId: 'avodah', chapters3: 19, chapters1: 19, name: l6('Hilchos Ma’aseh HaKorbanos', 'הלכות מעשה הקרבנות', 'הלכות מעשה הקרבנות', 'Hilkhot Ma’assé HaKorbanoth', 'Законы порядка жертвоприношений', 'Hiljot Maasé HaKorbanot') },
  { id: 'temidin_umusafin', seferId: 'avodah', chapters3: 10, chapters1: 10, name: l6('Hilchos Temidin u’Musafin', 'הלכות תמידין ומוספין', 'הלכות תמידין ומוספין', 'Hilkhot Témidin ouMoussafin', 'Законы постоянных и дополнительных жертв', 'Hiljot Temidín uMusafín') },
  { id: 'pesulei_hamukdashin', seferId: 'avodah', chapters3: 19, chapters1: 19, name: l6('Hilchos Pesulei HaMukdashin', 'הלכות פסולי המוקדשין', 'הלכות פסולי המוקדשין', 'Hilkhot Pessouléi HaMoukdashin', 'Законы непригодных жертвоприношений', 'Hiljot Pesulei HaMukdashín') },
  { id: 'avodas_yom_hakippurim', seferId: 'avodah', chapters3: 5, chapters1: 5, name: l6('Hilchos Avodas Yom HaKippurim', 'הלכות עבודת יום הכיפורים', 'הלכות עבודת יום הכיפורים', 'Hilkhot Avodath Yom HaKippourim', 'Законы служения в Йом Кипур', 'Hiljot Avodat Iom HaKipurim') },
  { id: 'meilah', seferId: 'avodah', chapters3: 8, chapters1: 8, name: l6('Hilchos Meilah', 'הלכות מעילה', 'הלכות מעילה', 'Hilkhot Mé’ila', 'Законы незаконного пользования святыней (Меила)', 'Hiljot Meilá') },
  // 9. Sefer Korbanos (45)
  { id: 'korban_pesach', seferId: 'korbanos', chapters3: 10, chapters1: 10, name: l6('Hilchos Korban Pesach', 'הלכות קרבן פסח', 'הלכות קרבן פסח', 'Hilkhot Korban Pessa’h', 'Законы пасхальной жертвы', 'Hiljot Korbán Pesaj') },
  { id: 'chagigah', seferId: 'korbanos', chapters3: 3, chapters1: 3, name: l6('Hilchos Chagigah', 'הלכות חגיגה', 'הלכות חגיגה', 'Hilkhot Haguiga', 'Законы праздничной жертвы (Хагига)', 'Hiljot Jaguigá') },
  { id: 'bechoros', seferId: 'korbanos', chapters3: 8, chapters1: 8, name: l6('Hilchos Bechoros', 'הלכות בכורות', 'הלכות בכורות', 'Hilkhot Békhoroth', 'Законы первенцев (Бхорот)', 'Hiljot Bejorot') },
  { id: 'shegagos', seferId: 'korbanos', chapters3: 15, chapters1: 15, name: l6('Hilchos Shegagos', 'הלכות שגגות', 'הלכות שגגות', 'Hilkhot Chégagoth', 'Законы жертв за неумышленные грехи', 'Hiljot Shegagot') },
  { id: 'mechusrei_kapparah', seferId: 'korbanos', chapters3: 5, chapters1: 5, name: l6('Hilchos Mechusrei Kapparah', 'הלכות מחוסרי כפרה', 'הלכות מחוסרי כפרה', 'Hilkhot Mé’houssréi Kappara', 'Законы нуждающихся в искуплении', 'Hiljot Mejusrei Kapará') },
  { id: 'temurah', seferId: 'korbanos', chapters3: 4, chapters1: 4, name: l6('Hilchos Temurah', 'הלכות תמורה', 'הלכות תמורה', 'Hilkhot Témoura', 'Законы замены жертв (Тмура)', 'Hiljot Temurá') },
  // 10. Sefer Taharah (144)
  { id: 'tumas_mes', seferId: 'taharah', chapters3: 25, chapters1: 25, name: l6('Hilchos Tumas Mes', 'הלכות טומאת מת', 'הלכות טומאת מת', 'Hilkhot Toumath Meth', 'Законы ритуальной нечистоты от умершего', 'Hiljot Tumat Met') },
  { id: 'parah_adumah', seferId: 'taharah', chapters3: 15, chapters1: 15, name: l6('Hilchos Parah Adumah', 'הלכות פרה אדומה', 'הלכות פרה אדומה', 'Hilkhot Para Adouma', 'Законы рыжей коровы (Пара Адума)', 'Hiljot Pará Adumá') },
  { id: 'tumas_tzaraas', seferId: 'taharah', chapters3: 16, chapters1: 16, name: l6('Hilchos Tumas Tzara’as', 'הלכות טומאת צרעת', 'הלכות טומאת צרעת', 'Hilkhot Toumath Tsara’ath', 'Законы нечистоты цараат', 'Hiljot Tumat Tzaraat') },
  { id: 'metamei_mishkav', seferId: 'taharah', chapters3: 13, chapters1: 13, name: l6('Hilchos Metamei Mishkav u’Moshav', 'הלכות מטמאי משכב ומושב', 'הלכות מטמאי משכב ומושב', 'Hilkhot Métaméi Michkav ouMochav', 'Законы оскверняющих ложе и сиденье', 'Hiljot Metamei Mishkav uMoshav') },
  { id: 'shear_avos_hatumos', seferId: 'taharah', chapters3: 20, chapters1: 20, name: l6('Hilchos She’ar Avos HaTumos', 'הלכות שאר אבות הטומאות', 'הלכות שאר אבות הטומאות', 'Hilkhot Ché’ar Avoth HaToumoth', 'Законы прочих источников нечистоты', 'Hiljot Shear Avot HaTumot') },
  { id: 'tumas_ochalin', seferId: 'taharah', chapters3: 16, chapters1: 16, name: l6('Hilchos Tumas Ochalin', 'הלכות טומאת אוכלין', 'הלכות טומאת אוכלין', 'Hilkhot Toumath Okhalin', 'Законы нечистоты пищи', 'Hiljot Tumat Ojalín') },
  { id: 'keilim', seferId: 'taharah', chapters3: 28, chapters1: 28, name: l6('Hilchos Keilim', 'הלכות כלים', 'הלכות כלים', 'Hilkhot Kélim', 'Законы нечистоты сосудов (Келим)', 'Hiljot Kelim') },
  { id: 'mikvaos', seferId: 'taharah', chapters3: 11, chapters1: 11, name: l6('Hilchos Mikva’os', 'הלכות מקואות', 'הלכות מקואות', 'Hilkhot Mikva’oth', 'Законы микв (Микваот)', 'Hiljot Mikvaot') },
  // 11. Sefer Nezikin (62)
  { id: 'nizkei_mamon', seferId: 'nezikin', chapters3: 14, chapters1: 14, name: l6('Hilchos Nizkei Mamon', 'הלכות נזקי ממון', 'הלכות נזקי ממון', 'Hilkhot Nizkéi Mamon', 'Законы имущественного ущерба', 'Hiljot Nizkei Mamón') },
  { id: 'geneivah', seferId: 'nezikin', chapters3: 9, chapters1: 9, name: l6('Hilchos Geneivah', 'הלכות גניבה', 'הלכות גניבה', 'Hilkhot Guénéva', 'Законы воровства (Гнейва)', 'Hiljot Guenevá') },
  { id: 'gezeilah_vaaveidah', seferId: 'nezikin', chapters3: 18, chapters1: 18, name: l6('Hilchos Gezeilah VaAveidah', 'הלכות גזילה ואבידה', 'הלכות גזילה ואבידה', 'Hilkhot Guézéla vaAvéda', 'Законы грабежа и находок', 'Hiljot Guezelá veAvedá') },
  { id: 'chovel_umazik', seferId: 'nezikin', chapters3: 8, chapters1: 8, name: l6('Hilchos Chovel u’Mazik', 'הלכות חובל ומזיק', 'הלכות חובל ומזיק', 'Hilkhot Hovel ouMazik', 'Законы телесных повреждений', 'Hiljot Jovel uMazik') },
  { id: 'rotzeach', seferId: 'nezikin', chapters3: 13, chapters1: 13, name: l6('Hilchos Rotzeach u’Shmiras Nefesh', 'הלכות רוצח ושמירת נפש', 'הלכות רוצח ושמירת נפש', 'Hilkhot Rotséa’h ouChmirath Néfech', 'Законы убийства и сохранения жизни', 'Hiljot Rotzeaj uShmirat Nefesh') },
  // 12. Sefer Kinyan (75)
  { id: 'mechirah', seferId: 'kinyan', chapters3: 30, chapters1: 30, name: l6('Hilchos Mechirah', 'הלכות מכירה', 'הלכות מכירה', 'Hilkhot Mékhira', 'Законы купли-продажи (Мехира)', 'Hiljot Mejira') },
  { id: 'zechiyah_umatanah', seferId: 'kinyan', chapters3: 12, chapters1: 12, name: l6('Hilchos Zechiyah u’Matanah', 'הלכות זכיה ומתנה', 'הלכות זכיה ומתנה', 'Hilkhot Zékhiya ouMatana', 'Законы приобретения и подарков', 'Hiljot Zejiá uMataná') },
  { id: 'shechenim', seferId: 'kinyan', chapters3: 14, chapters1: 14, name: l6('Hilchos Shechenim', 'הלכות שכנים', 'הלכות שכנים', 'Hilkhot Chékhénim', 'Законы соседей (Шхеним)', 'Hiljot Shejenim') },
  { id: 'sheluchin_veshutafin', seferId: 'kinyan', chapters3: 10, chapters1: 10, name: l6('Hilchos Sheluchin v’Shutafin', 'הלכות שלוחין ושותפין', 'הלכות שלוחין ושותפין', 'Hilkhot Chélou’hin véChoutafin', 'Законы посланников и партнёров', 'Hiljot Shelujín veShutafín') },
  { id: 'avadim', seferId: 'kinyan', chapters3: 9, chapters1: 9, name: l6('Hilchos Avadim', 'הלכות עבדים', 'הלכות עבדים', 'Hilkhot Avadim', 'Законы рабов (Авадим)', 'Hiljot Avadim') },
  // 13. Sefer Mishpatim (75)
  { id: 'sechirus', seferId: 'mishpatim', chapters3: 13, chapters1: 13, name: l6('Hilchos Sechirus', 'הלכות שכירות', 'הלכות שכירות', 'Hilkhot Sékhiroth', 'Законы найма (Схирут)', 'Hiljot Sejirut') },
  { id: 'sheeilah_ufikadon', seferId: 'mishpatim', chapters3: 8, chapters1: 8, name: l6('Hilchos She’eilah u’Fikadon', 'הלכות שאלה ופקדון', 'הלכות שאלה ופקדון', 'Hilkhot Ché’éla ouPikadon', 'Законы ссуды и хранения', 'Hiljot Sheelá uFikadón') },
  { id: 'malveh_veloveh', seferId: 'mishpatim', chapters3: 27, chapters1: 27, name: l6('Hilchos Malveh v’Loveh', 'הלכות מלוה ולוה', 'הלכות מלוה ולוה', 'Hilkhot Malvé véLové', 'Законы займов (Малве ве-Лове)', 'Hiljot Malvé veLové') },
  { id: 'toein_venitan', seferId: 'mishpatim', chapters3: 16, chapters1: 16, name: l6('Hilchos To’ein v’Nitan', 'הלכות טוען ונטען', 'הלכות טוען ונטען', 'Hilkhot To’en véNit’an', 'Законы истца и ответчика', 'Hiljot Toén veNitán') },
  { id: 'nachalos', seferId: 'mishpatim', chapters3: 11, chapters1: 11, name: l6('Hilchos Nachalos', 'הלכות נחלות', 'הלכות נחלות', 'Hilkhot Na’haloth', 'Законы наследования (Нахалот)', 'Hiljot Najalot') },
  // 14. Sefer Shoftim (81)
  { id: 'sanhedrin', seferId: 'shoftim', chapters3: 26, chapters1: 26, name: l6('Hilchos Sanhedrin', 'הלכות סנהדרין', 'הלכות סנהדרין', 'Hilkhot Sanhédrin', 'Законы Сангедрина', 'Hiljot Sanedrín') },
  { id: 'eidus', seferId: 'shoftim', chapters3: 22, chapters1: 22, name: l6('Hilchos Eidus', 'הלכות עדות', 'הלכות עדות', 'Hilkhot Édouth', 'Законы свидетельства (Эдут)', 'Hiljot Edut') },
  { id: 'mamrim', seferId: 'shoftim', chapters3: 7, chapters1: 7, name: l6('Hilchos Mamrim', 'הלכות ממרים', 'הלכות ממרים', 'Hilkhot Mamrim', 'Законы непокорных (Мамрим)', 'Hiljot Mamrim') },
  { id: 'aveilus', seferId: 'shoftim', chapters3: 14, chapters1: 14, name: l6('Hilchos Aveilus', 'הלכות אבל', 'הלכות אבל', 'Hilkhot Ével', 'Законы траура (Авелут)', 'Hiljot Avelut') },
  { id: 'melachim', seferId: 'shoftim', chapters3: 12, chapters1: 12, name: l6('Hilchos Melachim u’Milchamoseihem', 'הלכות מלכים ומלחמותיהם', 'הלכות מלכים ומלחמותיהם', 'Hilkhot Mélakhim ouMil’hamothéihem', 'Законы царей и войн (Мелахим)', 'Hiljot Melajim uMiljamoteihem') },
];

export const RAMBAM_3_CYCLE_DAYS = 339;
export const RAMBAM_1_CYCLE_DAYS = 1017;
/** Cycle 1 Day 1: 1984-04-29 (27 Nissan 5744). */
const RAMBAM_EPOCH_DAY = civilDateToEpochDay({ year: 1984, month: 4, day: 29 });

const RAMBAM_3_INTRO_DAYS: readonly RambamChapterSegment[] = [
  {
    seferId: 'intro',
    hilchosId: 'intro_transmission',
    hilchosName: l6('Transmission of the Oral Law', 'מסירת תורה שבעל פה', 'מסירת תורה שבעל פה', 'Transmission de la Torah orale', 'Передача Устной Торы', 'Transmisión de la Torá Oral'),
    startChapter: 1,
    endChapter: 45,
    isIntro: true,
    rangeLabel: l6('1–45', 'א׳–מ״ה', 'א׳–מ״ה', '1–45', '1–45', '1–45'),
  },
  {
    seferId: 'intro',
    hilchosId: 'intro_positive',
    hilchosName: l6('Positive Mitzvos', 'מנין מצוות עשה', 'מנין מצוות עשה', 'Commandements positifs', 'Повелительные заповеди', 'Mitzvot positivas'),
    startChapter: 1,
    endChapter: 248,
    isIntro: true,
    rangeLabel: l6('1–248', 'א׳–רמ״ח', 'א׳–רמ״ח', '1–248', '1–248', '1–248'),
  },
  {
    seferId: 'intro',
    hilchosId: 'intro_negative',
    hilchosName: l6('Negative Mitzvos', 'מנין מצוות לא תעשה', 'מנין מצוות לא תעשה', 'Commandements négatifs', 'Запретительные заповеди', 'Mitzvot negativas'),
    startChapter: 1,
    endChapter: 365,
    isIntro: true,
    rangeLabel: l6('1–365', 'א׳–שס״ה', 'א׳–שס״ה', '1–365', '1–365', '1–365'),
  },
  {
    seferId: 'intro',
    hilchosId: 'intro_overview',
    hilchosName: l6('Overview of Mishneh Torah Contents', 'חלוקת הלכות משנה תורה', 'חלוקת הלכות משנה תורה', 'Aperçu du Michné Torah', 'Обзор структуры Мишне Тора', 'Resumen del Mishné Torá'),
    startChapter: 1,
    endChapter: 14,
    isIntro: true,
    rangeLabel: l6('1:1–14:10', 'א׳:א׳–י״ד:י׳', 'א׳:א׳–י״ד:י׳', '1:1–14:10', '1:1–14:10', '1:1–14:10'),
  },
];

const RAMBAM_1_INTRO_DAYS: readonly RambamChapterSegment[] = [
  { seferId: 'intro', hilchosId: 'intro_transmission', hilchosName: RAMBAM_3_INTRO_DAYS[0]!.hilchosName, startChapter: 1, endChapter: 21, isIntro: true, rangeLabel: l6('1–21', 'א׳–כ״א', 'א׳–כ״א', '1–21', '1–21', '1–21') },
  { seferId: 'intro', hilchosId: 'intro_transmission', hilchosName: RAMBAM_3_INTRO_DAYS[0]!.hilchosName, startChapter: 22, endChapter: 33, isIntro: true, rangeLabel: l6('22–33', 'כ״ב–ל״ג', 'כ״ב–ל״ג', '22–33', '22–33', '22–33') },
  { seferId: 'intro', hilchosId: 'intro_transmission', hilchosName: RAMBAM_3_INTRO_DAYS[0]!.hilchosName, startChapter: 34, endChapter: 45, isIntro: true, rangeLabel: l6('34–45', 'ל״ד–מ״ה', 'ל״ד–מ״ה', '34–45', '34–45', '34–45') },
  { seferId: 'intro', hilchosId: 'intro_positive', hilchosName: RAMBAM_3_INTRO_DAYS[1]!.hilchosName, startChapter: 1, endChapter: 83, isIntro: true, rangeLabel: l6('1–83', 'א׳–פ״ג', 'א׳–פ״ג', '1–83', '1–83', '1–83') },
  { seferId: 'intro', hilchosId: 'intro_positive', hilchosName: RAMBAM_3_INTRO_DAYS[1]!.hilchosName, startChapter: 84, endChapter: 166, isIntro: true, rangeLabel: l6('84–166', 'פ״ד–קס״ו', 'פ״ד–קס״ו', '84–166', '84–166', '84–166') },
  { seferId: 'intro', hilchosId: 'intro_positive', hilchosName: RAMBAM_3_INTRO_DAYS[1]!.hilchosName, startChapter: 167, endChapter: 248, isIntro: true, rangeLabel: l6('167–248', 'קס״ז–רמ״ח', 'קס״ז–רמ״ח', '167–248', '167–248', '167–248') },
  { seferId: 'intro', hilchosId: 'intro_negative', hilchosName: RAMBAM_3_INTRO_DAYS[2]!.hilchosName, startChapter: 1, endChapter: 122, isIntro: true, rangeLabel: l6('1–122', 'א׳–קכ״ב', 'א׳–קכ״ב', '1–122', '1–122', '1–122') },
  { seferId: 'intro', hilchosId: 'intro_negative', hilchosName: RAMBAM_3_INTRO_DAYS[2]!.hilchosName, startChapter: 123, endChapter: 245, isIntro: true, rangeLabel: l6('123–245', 'קכ״ג–רמ״ה', 'קכ״ג–רמ״ה', '123–245', '123–245', '123–245') },
  { seferId: 'intro', hilchosId: 'intro_negative', hilchosName: RAMBAM_3_INTRO_DAYS[2]!.hilchosName, startChapter: 246, endChapter: 365, isIntro: true, rangeLabel: l6('246–365', 'רמ״ו–שס״ה', 'רמ״ו–שס״ה', '246–365', '246–365', '246–365') },
  { seferId: 'intro', hilchosId: 'intro_overview', hilchosName: RAMBAM_3_INTRO_DAYS[3]!.hilchosName, startChapter: 1, endChapter: 4, isIntro: true, rangeLabel: l6('1:1–4:8', 'א׳:א׳–ד׳:ח׳', 'א׳:א׳–ד׳:ח׳', '1:1–4:8', '1:1–4:8', '1:1–4:8') },
  { seferId: 'intro', hilchosId: 'intro_overview', hilchosName: RAMBAM_3_INTRO_DAYS[3]!.hilchosName, startChapter: 5, endChapter: 9, isIntro: true, rangeLabel: l6('5:1–9:9', 'ה׳:א׳–ט׳:ט׳', 'ה׳:א׳–ט׳:ט׳', '5:1–9:9', '5:1–9:9', '5:1–9:9') },
  { seferId: 'intro', hilchosId: 'intro_overview', hilchosName: RAMBAM_3_INTRO_DAYS[3]!.hilchosName, startChapter: 10, endChapter: 14, isIntro: true, rangeLabel: l6('10:1–14:10', 'י׳:א׳–י״ד:י׳', 'י׳:א׳–י״ד:י׳', '10:1–14:10', '10:1–14:10', '10:1–14:10') },
];

const CHAMETZ_HAGGADAH_DAY9_LABEL = l6(
  '— Text of the Haggadah',
  '— נוסח ההגדה',
  '— נוסח ההגדה',
  '— Texte de la Haggada',
  '— Текст Агады',
  '— Texto de la Hagadá',
);

function formatChametzWithHaggadahLabel(startChapter: number, endChapter: number): LocalizedText {
  const numEn = startChapter === endChapter ? `${startChapter}` : `${startChapter}–${endChapter}`;
  const numHe = formatChapterRangeHe(startChapter, endChapter);
  return l6(
    `${numEn} & Text of the Haggadah`,
    `${numHe} ונוסח ההגדה`,
    `${numHe} און נוסח ההגדה`,
    `${numEn} et Texte de la Haggada`,
    `${numEn} и Текст Агады`,
    `${numEn} y Texto de la Hagadá`,
  );
}

interface RambamFlatChapter {
  readonly spec: RambamHilchosSpec;
  readonly chapter: number;
  readonly endChapter: number;
  readonly rangeLabel?: LocalizedText;
}

const RAMBAM_3_FLAT: readonly RambamFlatChapter[] = (() => {
  const out: RambamFlatChapter[] = [];
  for (const spec of RAMBAM_HILCHOS) {
    for (let ch = 1; ch <= spec.chapters3; ch += 1) {
      out.push({ spec, chapter: ch, endChapter: ch });
    }
  }
  return out;
})();

const RAMBAM_1_FLAT: readonly RambamFlatChapter[] = (() => {
  const out: RambamFlatChapter[] = [];
  for (const spec of RAMBAM_HILCHOS) {
    for (let ch = 1; ch <= spec.chapters1; ch += 1) {
      // In 1-chapter-a-day, day 4 of Order of Prayer combines sections 4-5 so Shabbat 1 lands on exact Chabad/Hebcal day.
      const endChapter = spec.id === 'order_of_prayer' && ch === 4 ? 5 : ch;
      const rangeLabel = spec.id === 'chametz_umatzah' && ch === 9 ? CHAMETZ_HAGGADAH_DAY9_LABEL : undefined;
      out.push({ spec, chapter: ch, endChapter, rangeLabel });
    }
  }
  return out;
})();

function formatRambamSegment(seg: RambamChapterSegment, lang: Lang): string {
  const name = seg.hilchosName[lang];
  if (seg.rangeLabel) {
    return `${name} ${seg.rangeLabel[lang]}`;
  }
  if (lang === 'he' || lang === 'yi') {
    return `${name} ${formatChapterRangeHe(seg.startChapter, seg.endChapter)}`;
  }
  return seg.startChapter === seg.endChapter
    ? `${name} ${seg.startChapter}`
    : `${name} ${seg.startChapter}–${seg.endChapter}`;
}

function formatRambamSegments(segments: readonly RambamChapterSegment[]): LocalizedText {
  const join = (lang: Lang) => segments.map((s) => formatRambamSegment(s, lang)).join('; ');
  return {
    en: join('en'),
    he: join('he'),
    yi: join('yi'),
    fr: join('fr'),
    ru: join('ru'),
    es: join('es'),
  };
}

export function getRambam3(
  date?: DailyDateInput,
  options?: DailyLearningOptions,
): Rambam3Reading {
  const civil = parseCivilDate(date, options?.timeZone);
  const epochDay = civilDateToEpochDay(civil);
  const iso = formatCivilDateIso(civil);
  const offset = epochDay - RAMBAM_EPOCH_DAY;
  const cycle = 1 + Math.floor(offset / RAMBAM_3_CYCLE_DAYS);
  const dayIndex = mod(offset, RAMBAM_3_CYCLE_DAYS);

  let segments: RambamChapterSegment[];
  const isIntroDay = dayIndex < 4;

  if (isIntroDay) {
    segments = [RAMBAM_3_INTRO_DAYS[dayIndex]!];
  } else {
    const startIdx = (dayIndex - 4) * 3;
    const raw = RAMBAM_3_FLAT.slice(startIdx, startIdx + 3);
    segments = [];
    for (const item of raw) {
      const prev = segments[segments.length - 1];
      if (prev && prev.hilchosId === item.spec.id) {
        segments[segments.length - 1] = {
          ...prev,
          endChapter: item.endChapter,
        };
      } else {
        segments.push({
          seferId: item.spec.seferId,
          hilchosId: item.spec.id,
          hilchosName: item.spec.name,
          startChapter: item.chapter,
          endChapter: item.endChapter,
        });
      }
    }
    // In 3-chapters-a-day, Hilchos Chametz u'Matzah Ch. 8 concludes with Text of the Haggadah.
    segments = segments.map((seg) => (
      seg.hilchosId === 'chametz_umatzah' && seg.endChapter === 8
        ? { ...seg, rangeLabel: formatChametzWithHaggadahLabel(seg.startChapter, seg.endChapter) }
        : seg
    ));
  }

  const citation = formatRambamSegments(segments);
  const highlight = resolveRambamHighlight('rambam_3', segments, citation);

  return {
    track: 'rambam_3',
    date: civil,
    iso,
    cycle,
    dayOfCycle: dayIndex + 1,
    totalDaysInCycle: 339,
    isIntroDay,
    segments,
    citation,
    highlight,
  };
}

export function getRambam1(
  date?: DailyDateInput,
  options?: DailyLearningOptions,
): Rambam1Reading {
  const civil = parseCivilDate(date, options?.timeZone);
  const epochDay = civilDateToEpochDay(civil);
  const iso = formatCivilDateIso(civil);
  const offset = epochDay - RAMBAM_EPOCH_DAY;
  const cycle = 1 + Math.floor(offset / RAMBAM_1_CYCLE_DAYS);
  const dayIndex = mod(offset, RAMBAM_1_CYCLE_DAYS);

  const isIntroDay = dayIndex < 12;
  let segment: RambamChapterSegment;

  if (isIntroDay) {
    segment = RAMBAM_1_INTRO_DAYS[dayIndex]!;
  } else {
    const item = RAMBAM_1_FLAT[dayIndex - 12]!;
    segment = {
      seferId: item.spec.seferId,
      hilchosId: item.spec.id,
      hilchosName: item.spec.name,
      startChapter: item.chapter,
      endChapter: item.endChapter,
      ...(item.rangeLabel ? { rangeLabel: item.rangeLabel } : {}),
    };
  }

  const citation = formatRambamSegments([segment]);
  const highlight = resolveRambamHighlight('rambam_1', [segment], citation);

  return {
    track: 'rambam_1',
    date: civil,
    iso,
    cycle,
    dayOfCycle: dayIndex + 1,
    totalDaysInCycle: 1017,
    isIntroDay,
    segment,
    citation,
    highlight,
  };
}

// ---------------------------------------------------------------------------
// Track 4: Daily Chumash (Chitas — 54 Single + 7 Double Parashiyos, 427 Aliyos)
// ---------------------------------------------------------------------------

export const SEFER_TORAH_NAMES: Readonly<Record<SeferTorahId, LocalizedText>> = {
  bereishis: l6('Bereishis', 'בראשית', 'בראשית', 'Béréchith', 'Брейшит', 'Bereshit'),
  shemos: l6('Shemos', 'שמות', 'שמות', 'Chémoth', 'Шмот', 'Shemot'),
  vayikra: l6('Vayikra', 'ויקרא', 'ויקרא', 'Vayikra', 'Ваикра', 'Vaikrá'),
  bamidbar: l6('Bamidbar', 'במדבר', 'במדבר', 'Bamidbar', 'Бамидбар', 'Bamidbar'),
  devarim: l6('Devarim', 'דברים', 'דברים', 'Dévarim', 'Дварим', 'Devarim'),
};

export const ALIYAH_NAMES: Readonly<Record<AliyahNumber, LocalizedText>> = {
  1: l6('Rishon (1st Aliyah)', 'ראשון', 'ראשון', 'Richon (1re aliya)', 'Ришон (1-я алия)', 'Rishón (1.ª aliá)'),
  2: l6('Sheini (2nd Aliyah)', 'שני', 'שני', 'Chéni (2e aliya)', 'Шени (2-я алия)', 'Shení (2.ª aliá)'),
  3: l6('Shelishi (3rd Aliyah)', 'שלישי', 'שלישי', 'Chélichi (3e aliya)', 'Шлиши (3-я алия)', 'Shelishí (3.ª aliá)'),
  4: l6('Revi’i (4th Aliyah)', 'רביעי', 'רביעי', 'Révi’i (4e aliya)', 'Ревии (4-я алия)', 'Revií (4.ª aliá)'),
  5: l6('Chamishi (5th Aliyah)', 'חמישי', 'חמישי', 'Hamichi (5e aliya)', 'Хамиши (5-я алия)', 'Jamishí (5.ª aliá)'),
  6: l6('Shishi (6th Aliyah)', 'שישי', 'שישי', 'Chichi (6e aliya)', 'Шиши (6-я алия)', 'Shishí (6.ª aliá)'),
  7: l6('Shevi’i (7th Aliyah)', 'שביעי', 'שביעי', 'Chévi’i (7e aliya)', 'Швии (7-я алия)', 'Shevií (7.ª aliá)'),
};

const ALIYAH_SHORT_NAMES: Readonly<Record<AliyahNumber, LocalizedText>> = {
  1: l6('Rishon', 'ראשון', 'ראשון', 'Richon', 'Ришон', 'Rishón'),
  2: l6('Sheini', 'שני', 'שני', 'Chéni', 'Шени', 'Shení'),
  3: l6('Shelishi', 'שלישי', 'שלישי', 'Chélichi', 'Шлиши', 'Shelishí'),
  4: l6('Revi’i', 'רביעי', 'רביעי', 'Révi’i', 'Ревии', 'Revií'),
  5: l6('Chamishi', 'חמישי', 'חמישי', 'Hamichi', 'Хамиши', 'Jamishí'),
  6: l6('Shishi', 'שישי', 'שישי', 'Chichi', 'Шиши', 'Shishí'),
  7: l6('Shevi’i', 'שביעי', 'שביעי', 'Chévi’i', 'Швии', 'Shevií'),
};

function formatAliyahRangeName(start: AliyahNumber, end: AliyahNumber): LocalizedText {
  if (start === end) return ALIYAH_NAMES[start];
  const s = ALIYAH_SHORT_NAMES[start];
  const e = ALIYAH_SHORT_NAMES[end];
  return l6(
    `${s.en}–${e.en}`,
    `${s.he}–${e.he}`,
    `${s.yi}–${e.yi}`,
    `${s.fr}–${e.fr}`,
    `${s.ru}–${e.ru}`,
    `${s.es}–${e.es}`,
  );
}

function spanAliyahVerses(spec: ParshaAliyosSpec, start: AliyahNumber, end: AliyahNumber): string {
  const firstSpan = spec.aliyos[start - 1]!;
  if (start === end) return firstSpan;
  const lastSpan = spec.aliyos[end - 1]!;
  const [startRef] = firstSpan.split('–');
  const [lastStartRef, lastEndRaw] = lastSpan.split('–');
  const startChap = startRef!.split(':')[0]!;
  const lastStartChap = lastStartRef!.split(':')[0]!;
  const endRef = lastEndRaw!.includes(':')
    ? lastEndRaw!
    : (lastStartChap === startChap ? lastEndRaw! : `${lastStartChap}:${lastEndRaw!}`);
  return `${startRef}–${endRef}`;
}

function formatChumashCitationPart(
  parshaName: LocalizedText,
  aliyahName: LocalizedText,
  seferName: LocalizedText,
  versesEn: string,
  versesHe: string,
): LocalizedText {
  return {
    en: `Parashas ${parshaName.en} · ${aliyahName.en} (${seferName.en} ${versesEn})`,
    he: `פרשת ${parshaName.he} · ${aliyahName.he} (${seferName.he} ${versesHe})`,
    yi: `פרשת ${parshaName.yi} · ${aliyahName.yi} (${seferName.yi} ${versesHe})`,
    fr: `Parachath ${parshaName.fr} · ${aliyahName.fr} (${seferName.fr} ${versesEn})`,
    ru: `Недельная глава ${parshaName.ru} · ${aliyahName.ru} (${seferName.ru} ${versesEn})`,
    es: `Parashat ${parshaName.es} · ${aliyahName.es} (${seferName.es} ${versesEn})`,
  };
}

export interface ParshaAliyosSpec {
  readonly key: WeeklyParshaKey;
  readonly sefer: SeferTorahId;
  readonly parshaIds: readonly ParshaId[];
  readonly name: LocalizedText;
  /** Exact Tikkun Korim / Hebcal 7 Aliyah verse spans (`[1st, 2nd, 3rd, 4th, 5th, 6th, 7th]`). */
  readonly aliyos: readonly [string, string, string, string, string, string, string];
}

const ORDERED_PARSHIOS: readonly ParshaId[] = [
  'bereishis', 'noach', 'lech_lecha', 'vayeira', 'chayei_sarah', 'toldos',
  'vayeitzei', 'vayishlach', 'vayeishev', 'miketz', 'vayigash', 'vayechi',
  'shemos', 'vaera', 'bo', 'beshalach', 'yisro', 'mishpatim',
  'terumah', 'tetzaveh', 'ki_sisa', 'vayakhel', 'pekudei',
  'vayikra', 'tzav', 'shemini', 'tazria', 'metzora', 'acharei_mos',
  'kedoshim', 'emor', 'behar', 'bechukosai',
  'bamidbar', 'naso', 'behaaloscha', 'shelach', 'korach', 'chukas',
  'balak', 'pinchas', 'matos', 'masei',
  'devarim', 'vaeschanan', 'eikev', 'reeh', 'shoftim', 'ki_seitzei',
  'ki_savo', 'nitzavim', 'vayeilech', 'haazinu', 'vezos_haberachah',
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

export const CHUMASH_PARASHIYOS: Readonly<Record<WeeklyParshaKey, ParshaAliyosSpec>> = {
  // --- Sefer Bereishis (12) ---
  bereishis: { key: 'bereishis', sefer: 'bereishis', parshaIds: ['bereishis'], name: l6('Bereishis', 'בראשית', 'בראשית', 'Béréchith', 'Брейшит', 'Bereshit'), aliyos: ['1:1–2:3', '2:4–19', '2:20–3:21', '3:22–4:18', '4:19–22', '4:23–5:24', '5:25–6:8'] },
  noach: { key: 'noach', sefer: 'bereishis', parshaIds: ['noach'], name: l6('Noach', 'נח', 'נח', 'Noa’h', 'Ноах', 'Nóaj'), aliyos: ['6:9–22', '7:1–16', '7:17–8:14', '8:15–9:7', '9:8–17', '9:18–10:32', '11:1–32'] },
  lech_lecha: { key: 'lech_lecha', sefer: 'bereishis', parshaIds: ['lech_lecha'], name: l6('Lech Lecha', 'לך לך', 'לך לך', 'Lekh Lékha', 'Лех Леха', 'Lej Lejá'), aliyos: ['12:1–13', '12:14–13:4', '13:5–18', '14:1–20', '14:21–15:6', '15:7–17:6', '17:7–27'] },
  vayeira: { key: 'vayeira', sefer: 'bereishis', parshaIds: ['vayeira'], name: l6('Vayeira', 'וירא', 'וירא', 'Vayéra', 'Ваера', 'Vaierá'), aliyos: ['18:1–14', '18:15–33', '19:1–20', '19:21–21:4', '21:5–21', '21:22–34', '22:1–24'] },
  chayei_sarah: { key: 'chayei_sarah', sefer: 'bereishis', parshaIds: ['chayei_sarah'], name: l6('Chayei Sarah', 'חיי שרה', 'חיי שרה', 'Hayéi Sara', 'Хаей Сара', 'Jaiei Sará'), aliyos: ['23:1–16', '23:17–24:9', '24:10–26', '24:27–52', '24:53–67', '25:1–11', '25:12–18'] },
  toldos: { key: 'toldos', sefer: 'bereishis', parshaIds: ['toldos'], name: l6('Toldos', 'תולדות', 'תולדות', 'Tolédoth', 'Толдот', 'Toldot'), aliyos: ['25:19–26:5', '26:6–12', '26:13–22', '26:23–29', '26:30–27:27', '27:28–28:4', '28:5–9'] },
  vayeitzei: { key: 'vayeitzei', sefer: 'bereishis', parshaIds: ['vayeitzei'], name: l6('Vayeitzei', 'ויצא', 'ויצא', 'Vayétsé', 'Ваеце', 'Vaietzé'), aliyos: ['28:10–22', '29:1–17', '29:18–30:13', '30:14–27', '30:28–31:16', '31:17–42', '31:43–32:3'] },
  vayishlach: { key: 'vayishlach', sefer: 'bereishis', parshaIds: ['vayishlach'], name: l6('Vayishlach', 'וישלח', 'וישלח', 'Vayichla’h', 'Ваишлах', 'Vaishlaj'), aliyos: ['32:4–13', '32:14–30', '32:31–33:5', '33:6–20', '34:1–35:11', '35:12–36:19', '36:20–43'] },
  vayeishev: { key: 'vayeishev', sefer: 'bereishis', parshaIds: ['vayeishev'], name: l6('Vayeishev', 'וישב', 'וישב', 'Vayéchev', 'Ваешев', 'Vaieshev'), aliyos: ['37:1–11', '37:12–22', '37:23–36', '38:1–30', '39:1–6', '39:7–23', '40:1–23'] },
  miketz: { key: 'miketz', sefer: 'bereishis', parshaIds: ['miketz'], name: l6('Miketz', 'מקץ', 'מקץ', 'Mikéts', 'Микец', 'Miketz'), aliyos: ['41:1–14', '41:15–38', '41:39–52', '41:53–42:18', '42:19–43:15', '43:16–29', '43:30–44:17'] },
  vayigash: { key: 'vayigash', sefer: 'bereishis', parshaIds: ['vayigash'], name: l6('Vayigash', 'ויגש', 'ויגש', 'Vayigach', 'Ваигаш', 'Vaigash'), aliyos: ['44:18–30', '44:31–45:7', '45:8–18', '45:19–27', '45:28–46:27', '46:28–47:10', '47:11–27'] },
  vayechi: { key: 'vayechi', sefer: 'bereishis', parshaIds: ['vayechi'], name: l6('Vayechi', 'ויחי', 'ויחי', 'Vayé’hi', 'Ваехи', 'Vaiejí'), aliyos: ['47:28–48:9', '48:10–16', '48:17–22', '49:1–18', '49:19–26', '49:27–50:20', '50:21–26'] },
  // --- Sefer Shemos (11) ---
  shemos: { key: 'shemos', sefer: 'shemos', parshaIds: ['shemos'], name: l6('Shemos', 'שמות', 'שמות', 'Chémoth', 'Шмот', 'Shemot'), aliyos: ['1:1–17', '1:18–2:10', '2:11–25', '3:1–15', '3:16–4:17', '4:18–31', '5:1–6:1'] },
  vaera: { key: 'vaera', sefer: 'shemos', parshaIds: ['vaera'], name: l6('Va’eira', 'וארא', 'וארא', 'Vaéra', 'Ваэра', 'Vaerá'), aliyos: ['6:2–13', '6:14–28', '6:29–7:7', '7:8–8:6', '8:7–18', '8:19–9:16', '9:17–35'] },
  bo: { key: 'bo', sefer: 'shemos', parshaIds: ['bo'], name: l6('Bo', 'בא', 'בא', 'Bo', 'Бо', 'Bo'), aliyos: ['10:1–11', '10:12–23', '10:24–11:3', '11:4–12:20', '12:21–28', '12:29–51', '13:1–16'] },
  beshalach: { key: 'beshalach', sefer: 'shemos', parshaIds: ['beshalach'], name: l6('Beshalach', 'בשלח', 'בשלח', 'Béchala’h', 'Бешалах', 'Beshalaj'), aliyos: ['13:17–14:8', '14:9–14', '14:15–25', '14:26–15:26', '15:27–16:10', '16:11–36', '17:1–16'] },
  yisro: { key: 'yisro', sefer: 'shemos', parshaIds: ['yisro'], name: l6('Yisro', 'יתרו', 'יתרו', 'Yithro', 'Итро', 'Itró'), aliyos: ['18:1–12', '18:13–23', '18:24–27', '19:1–6', '19:7–19', '19:20–20:14', '20:15–23'] },
  mishpatim: { key: 'mishpatim', sefer: 'shemos', parshaIds: ['mishpatim'], name: l6('Mishpatim', 'משפטים', 'משפטים', 'Michpatim', 'Мишпатим', 'Mishpatim'), aliyos: ['21:1–19', '21:20–22:3', '22:4–26', '22:27–23:5', '23:6–19', '23:20–25', '23:26–24:18'] },
  terumah: { key: 'terumah', sefer: 'shemos', parshaIds: ['terumah'], name: l6('Terumah', 'תרומה', 'תרומה', 'Térouma', 'Трума', 'Terumá'), aliyos: ['25:1–16', '25:17–30', '25:31–26:14', '26:15–30', '26:31–37', '27:1–8', '27:9–19'] },
  tetzaveh: { key: 'tetzaveh', sefer: 'shemos', parshaIds: ['tetzaveh'], name: l6('Tetzaveh', 'תצוה', 'תצוה', 'Tétsavé', 'Тецаве', 'Tetzavé'), aliyos: ['27:20–28:12', '28:13–30', '28:31–43', '29:1–18', '29:19–37', '29:38–46', '30:1–10'] },
  ki_sisa: { key: 'ki_sisa', sefer: 'shemos', parshaIds: ['ki_sisa'], name: l6('Ki Sisa', 'כי תשא', 'כי תשא', 'Ki Tissa', 'Ки Тиса', 'Ki Tisá'), aliyos: ['30:11–31:17', '31:18–33:11', '33:12–16', '33:17–23', '34:1–9', '34:10–26', '34:27–35'] },
  vayakhel: { key: 'vayakhel', sefer: 'shemos', parshaIds: ['vayakhel'], name: l6('Vayakhel', 'ויקהל', 'ויקהל', 'Vayakhel', 'Ваякгель', 'Vaiakel'), aliyos: ['35:1–20', '35:21–29', '35:30–36:7', '36:8–19', '36:20–37:16', '37:17–29', '38:1–20'] },
  pekudei: { key: 'pekudei', sefer: 'shemos', parshaIds: ['pekudei'], name: l6('Pekudei', 'פקודי', 'פקודי', 'Pékoudéi', 'Пкудей', 'Pekudei'), aliyos: ['38:21–39:1', '39:2–21', '39:22–32', '39:33–43', '40:1–16', '40:17–27', '40:28–38'] },
  // --- Sefer Vayikra (10) ---
  vayikra: { key: 'vayikra', sefer: 'vayikra', parshaIds: ['vayikra'], name: l6('Vayikra', 'ויקרא', 'ויקרא', 'Vayikra', 'Ваикра', 'Vaikrá'), aliyos: ['1:1–13', '1:14–2:6', '2:7–16', '3:1–17', '4:1–26', '4:27–5:10', '5:11–26'] },
  tzav: { key: 'tzav', sefer: 'vayikra', parshaIds: ['tzav'], name: l6('Tzav', 'צו', 'צו', 'Tsav', 'Цав', 'Tzav'), aliyos: ['6:1–11', '6:12–7:10', '7:11–38', '8:1–13', '8:14–21', '8:22–29', '8:30–36'] },
  shemini: { key: 'shemini', sefer: 'vayikra', parshaIds: ['shemini'], name: l6('Shemini', 'שמיני', 'שמיני', 'Chémini', 'Шмини', 'Sheminí'), aliyos: ['9:1–16', '9:17–23', '9:24–10:11', '10:12–15', '10:16–20', '11:1–32', '11:33–47'] },
  tazria: { key: 'tazria', sefer: 'vayikra', parshaIds: ['tazria'], name: l6('Tazria', 'תזריע', 'תזריע', 'Tazria', 'Тазриа', 'Tazría'), aliyos: ['12:1–13:5', '13:6–17', '13:18–23', '13:24–28', '13:29–39', '13:40–54', '13:55–59'] },
  metzora: { key: 'metzora', sefer: 'vayikra', parshaIds: ['metzora'], name: l6('Metzora', 'מצורע', 'מצורע', 'Métsora', 'Мецора', 'Metzorá'), aliyos: ['14:1–12', '14:13–20', '14:21–32', '14:33–53', '14:54–15:15', '15:16–28', '15:29–33'] },
  acharei_mos: { key: 'acharei_mos', sefer: 'vayikra', parshaIds: ['acharei_mos'], name: l6('Acharei Mos', 'אחרי מות', 'אחרי מות', 'A’haréi Moth', 'Ахарей Мот', 'Ajarei Mot'), aliyos: ['16:1–17', '16:18–24', '16:25–34', '17:1–7', '17:8–18:5', '18:6–21', '18:22–30'] },
  kedoshim: { key: 'kedoshim', sefer: 'vayikra', parshaIds: ['kedoshim'], name: l6('Kedoshim', 'קדושים', 'קדושים', 'Kédochim', 'Кдошим', 'Kedoshim'), aliyos: ['19:1–14', '19:15–22', '19:23–32', '19:33–37', '20:1–7', '20:8–22', '20:23–27'] },
  emor: { key: 'emor', sefer: 'vayikra', parshaIds: ['emor'], name: l6('Emor', 'אמור', 'אמור', 'Émor', 'Эмор', 'Emor'), aliyos: ['21:1–15', '21:16–22:16', '22:17–33', '23:1–22', '23:23–32', '23:33–44', '24:1–23'] },
  behar: { key: 'behar', sefer: 'vayikra', parshaIds: ['behar'], name: l6('Behar', 'בהר', 'בהר', 'Béhar', 'Беар', 'Behar'), aliyos: ['25:1–13', '25:14–18', '25:19–24', '25:25–28', '25:29–38', '25:39–46', '25:47–26:2'] },
  bechukosai: { key: 'bechukosai', sefer: 'vayikra', parshaIds: ['bechukosai'], name: l6('Bechukosai', 'בחוקותי', 'בחוקותי', 'Bé’houkothai', 'Бехукотай', 'Bejukotai'), aliyos: ['26:3–5', '26:6–9', '26:10–46', '27:1–15', '27:16–21', '27:22–28', '27:29–34'] },
  // --- Sefer Bamidbar (10) ---
  bamidbar: { key: 'bamidbar', sefer: 'bamidbar', parshaIds: ['bamidbar'], name: l6('Bamidbar', 'במדבר', 'במדבר', 'Bamidbar', 'Бамидбар', 'Bamidbar'), aliyos: ['1:1–19', '1:20–54', '2:1–34', '3:1–13', '3:14–39', '3:40–51', '4:1–20'] },
  naso: { key: 'naso', sefer: 'bamidbar', parshaIds: ['naso'], name: l6('Naso', 'נשא', 'נשא', 'Nasso', 'Насо', 'Nasó'), aliyos: ['4:21–37', '4:38–49', '5:1–10', '5:11–6:27', '7:1–41', '7:42–71', '7:72–89'] },
  behaaloscha: { key: 'behaaloscha', sefer: 'bamidbar', parshaIds: ['behaaloscha'], name: l6('Beha’aloscha', 'בהעלותך', 'בהעלותך', 'Béha’alothkha', 'Беаалотха', 'Behaalotejá'), aliyos: ['8:1–14', '8:15–26', '9:1–14', '9:15–10:10', '10:11–34', '10:35–11:29', '11:30–12:16'] },
  shelach: { key: 'shelach', sefer: 'bamidbar', parshaIds: ['shelach'], name: l6('Shelach', 'שלח', 'שלח', 'Chéla’h', 'Шлах', 'Shelaj'), aliyos: ['13:1–20', '13:21–14:7', '14:8–25', '14:26–15:7', '15:8–16', '15:17–26', '15:27–41'] },
  korach: { key: 'korach', sefer: 'bamidbar', parshaIds: ['korach'], name: l6('Korach', 'קרח', 'קרח', 'Kora’h', 'Корах', 'Kóraj'), aliyos: ['16:1–13', '16:14–19', '16:20–17:8', '17:9–15', '17:16–24', '17:25–18:20', '18:21–32'] },
  chukas: { key: 'chukas', sefer: 'bamidbar', parshaIds: ['chukas'], name: l6('Chukas', 'חוקת', 'חוקת', 'Houkath', 'Хукат', 'Jukat'), aliyos: ['19:1–17', '19:18–20:6', '20:7–13', '20:14–21', '20:22–21:9', '21:10–20', '21:21–22:1'] },
  balak: { key: 'balak', sefer: 'bamidbar', parshaIds: ['balak'], name: l6('Balak', 'בלק', 'בלק', 'Balak', 'Балак', 'Balak'), aliyos: ['22:2–12', '22:13–20', '22:21–38', '22:39–23:12', '23:13–26', '23:27–24:13', '24:14–25:9'] },
  pinchas: { key: 'pinchas', sefer: 'bamidbar', parshaIds: ['pinchas'], name: l6('Pinchas', 'פנחס', 'פנחס', 'Pin’has', 'Пинхас', 'Pinjás'), aliyos: ['25:10–26:4', '26:5–51', '26:52–27:5', '27:6–23', '28:1–15', '28:16–29:11', '29:12–30:1'] },
  matos: { key: 'matos', sefer: 'bamidbar', parshaIds: ['matos'], name: l6('Matos', 'מטות', 'מטות', 'Matoth', 'Матот', 'Matot'), aliyos: ['30:2–17', '31:1–12', '31:13–24', '31:25–41', '31:42–54', '32:1–19', '32:20–42'] },
  masei: { key: 'masei', sefer: 'bamidbar', parshaIds: ['masei'], name: l6('Masei', 'מסעי', 'מסעי', 'Mass’éi', 'Масэй', 'Masei'), aliyos: ['33:1–10', '33:11–49', '33:50–34:15', '34:16–29', '35:1–8', '35:9–34', '36:1–13'] },
  // --- Sefer Devarim (11) ---
  devarim: { key: 'devarim', sefer: 'devarim', parshaIds: ['devarim'], name: l6('Devarim', 'דברים', 'דברים', 'Dévarim', 'Дварим', 'Devarim'), aliyos: ['1:1–10', '1:11–21', '1:22–38', '1:39–2:1', '2:2–30', '2:31–3:14', '3:15–22'] },
  vaeschanan: { key: 'vaeschanan', sefer: 'devarim', parshaIds: ['vaeschanan'], name: l6('Va’eschanan', 'ואתחנן', 'ואתחנן', 'Vaéth’hanan', 'Ваэтханан', 'Vaetjanán'), aliyos: ['3:23–4:4', '4:5–40', '4:41–49', '5:1–18', '5:19–6:3', '6:4–25', '7:1–11'] },
  eikev: { key: 'eikev', sefer: 'devarim', parshaIds: ['eikev'], name: l6('Eikev', 'עקב', 'עקב', 'Ékev', 'Экев', 'Ekev'), aliyos: ['7:12–8:10', '8:11–9:3', '9:4–29', '10:1–11', '10:12–11:9', '11:10–21', '11:22–25'] },
  reeh: { key: 'reeh', sefer: 'devarim', parshaIds: ['reeh'], name: l6('Re’eh', 'ראה', 'ראה', 'Ré’é', 'Рээ', 'Reé'), aliyos: ['11:26–12:10', '12:11–28', '12:29–13:19', '14:1–21', '14:22–29', '15:1–18', '15:19–16:17'] },
  shoftim: { key: 'shoftim', sefer: 'devarim', parshaIds: ['shoftim'], name: l6('Shoftim', 'שופטים', 'שופטים', 'Chofetim', 'Шофтим', 'Shoftim'), aliyos: ['16:18–17:13', '17:14–20', '18:1–5', '18:6–13', '18:14–19:13', '19:14–20:9', '20:10–21:9'] },
  ki_seitzei: { key: 'ki_seitzei', sefer: 'devarim', parshaIds: ['ki_seitzei'], name: l6('Ki Seitzei', 'כי תצא', 'כי תצא', 'Ki Tétsé', 'Ки Теце', 'Ki Tetzé'), aliyos: ['21:10–21', '21:22–22:7', '22:8–23:7', '23:8–24', '23:25–24:4', '24:5–13', '24:14–25:19'] },
  ki_savo: { key: 'ki_savo', sefer: 'devarim', parshaIds: ['ki_savo'], name: l6('Ki Savo', 'כי תבוא', 'כי תבוא', 'Ki Tavo', 'Ки Таво', 'Ki Tavó'), aliyos: ['26:1–11', '26:12–15', '26:16–19', '27:1–10', '27:11–28:6', '28:7–69', '29:1–8'] },
  nitzavim: { key: 'nitzavim', sefer: 'devarim', parshaIds: ['nitzavim'], name: l6('Nitzavim', 'נצבים', 'נצבים', 'Nitsavim', 'Ницавим', 'Nitzavim'), aliyos: ['29:9–11', '29:12–14', '29:15–28', '30:1–6', '30:7–10', '30:11–14', '30:15–20'] },
  vayeilech: { key: 'vayeilech', sefer: 'devarim', parshaIds: ['vayeilech'], name: l6('Vayeilech', 'וילך', 'וילך', 'Vayélekh', 'Ваелех', 'Vaielej'), aliyos: ['31:1–3', '31:4–6', '31:7–9', '31:10–13', '31:14–19', '31:20–24', '31:25–30'] },
  haazinu: { key: 'haazinu', sefer: 'devarim', parshaIds: ['haazinu'], name: l6('Ha’azinu', 'האזינו', 'האזינו', 'Ha’azinou', 'Аазину', 'Haazinu'), aliyos: ['32:1–6', '32:7–12', '32:13–18', '32:19–28', '32:29–39', '32:40–43', '32:44–52'] },
  vezos_haberachah: { key: 'vezos_haberachah', sefer: 'devarim', parshaIds: ['vezos_haberachah'], name: l6('Vezos HaBerachah', 'וזאת הברכה', 'וזאת הברכה', 'Vézoth HaBérakha', 'Везот а-Браха', 'Vezot HaBerajá'), aliyos: ['33:1–7', '33:8–12', '33:13–17', '33:18–21', '33:22–26', '33:27–29', '34:1–12'] },
  // --- 7 Combined Double Parashiyos ---
  vayakhel_pekudei: { key: 'vayakhel_pekudei', sefer: 'shemos', parshaIds: ['vayakhel', 'pekudei'], name: l6('Vayakhel–Pekudei', 'ויקהל–פקודי', 'ויקהל–פקודי', 'Vayakhel–Pékoudéi', 'Ваякгель–Пкудей', 'Vaiakel–Pekudei'), aliyos: ['35:1–29', '35:30–37:16', '37:17–29', '38:1–39:1', '39:2–21', '39:22–43', '40:1–38'] },
  tazria_metzora: { key: 'tazria_metzora', sefer: 'vayikra', parshaIds: ['tazria', 'metzora'], name: l6('Tazria–Metzora', 'תזריע–מצורע', 'תזריע–מצורע', 'Tazria–Métsora', 'Тазриа–Мецора', 'Tazría–Metzorá'), aliyos: ['12:1–13:23', '13:24–39', '13:40–54', '13:55–14:20', '14:21–32', '14:33–15:15', '15:16–33'] },
  acharei_mos_kedoshim: { key: 'acharei_mos_kedoshim', sefer: 'vayikra', parshaIds: ['acharei_mos', 'kedoshim'], name: l6('Acharei Mos–Kedoshim', 'אחרי מות–קדושים', 'אחרי מות–קדושים', 'A’haréi Moth–Kédochim', 'Ахарей Мот–Кдошим', 'Ajarei Mot–Kedoshim'), aliyos: ['16:1–24', '16:25–17:7', '17:8–18:21', '18:22–19:14', '19:15–32', '19:33–20:7', '20:8–27'] },
  behar_bechukosai: { key: 'behar_bechukosai', sefer: 'vayikra', parshaIds: ['behar', 'bechukosai'], name: l6('Behar–Bechukosai', 'בהר–בחוקותי', 'בהר–בחוקותי', 'Béhar–Bé’houkothai', 'Беар–Бехукотай', 'Behar–Bejukotai'), aliyos: ['25:1–18', '25:19–28', '25:29–38', '25:39–26:9', '26:10–46', '27:1–15', '27:16–34'] },
  chukas_balak: { key: 'chukas_balak', sefer: 'bamidbar', parshaIds: ['chukas', 'balak'], name: l6('Chukas–Balak', 'חוקת–בלק', 'חוקת–בלק', 'Houkath–Balak', 'Хукат–Балак', 'Jukat–Balak'), aliyos: ['19:1–20:6', '20:7–21', '20:22–21:20', '21:21–22:12', '22:13–38', '22:39–23:26', '23:27–25:9'] },
  matos_masei: { key: 'matos_masei', sefer: 'bamidbar', parshaIds: ['matos', 'masei'], name: l6('Matos–Masei', 'מטות–מסעי', 'מטות–מסעי', 'Matoth–Mass’éi', 'Матот–Масэй', 'Matot–Masei'), aliyos: ['30:2–31:12', '31:13–54', '32:1–19', '32:20–33:49', '33:50–34:15', '34:16–35:8', '35:9–36:13'] },
  nitzavim_vayeilech: { key: 'nitzavim_vayeilech', sefer: 'devarim', parshaIds: ['nitzavim', 'vayeilech'], name: l6('Nitzavim–Vayeilech', 'נצבים–וילך', 'נצבים–וילך', 'Nitsavim–Vayélekh', 'Ницавим–Ваелех', 'Nitzavim–Vaielej'), aliyos: ['29:9–28', '30:1–6', '30:7–14', '30:15–31:6', '31:7–13', '31:14–19', '31:20–30'] },
};

const NISSAN_M = 1;
const SIVAN_M = 3;
const TISHREI_M = 7;

function resolveFestivalShabbosKey(hd: HebrewDate, israel: boolean): FestivalShabbosId | null {
  const { month, day } = hd;
  if (month === TISHREI_M) {
    if (day === 1 || day === 2) return 'rosh_hashanah';
    if (day === 10) return 'yom_kippur';
    if (day === 15 || (day === 16 && !israel)) return 'sukkos';
    if (day >= (israel ? 16 : 17) && day <= 21) return 'sukkos_chol_hamoed';
    if (day === 22) return israel ? 'shemini_atzeres_simchas_torah' : 'shemini_atzeres';
    if (day === 23 && !israel) return 'shemini_atzeres_simchas_torah';
  }
  if (month === NISSAN_M) {
    if (day === 15 || (day === 16 && !israel)) return 'pesach';
    if (day >= (israel ? 16 : 17) && day <= 20) return 'pesach_chol_hamoed';
    if (day === 21) return 'pesach_seventh_day';
    if (day === 22 && !israel) return 'pesach_eighth_day';
  }
  if (month === SIVAN_M) {
    if (day === 6 || (day === 7 && !israel)) return 'shavuos';
  }
  return null;
}

function buildAnnualParshaSchedule(year: number, isLeapYear: boolean, israel: boolean): readonly WeeklyParshaKey[] {
  const rhDay = roshHaShanah(year);
  const nextRhDay = roshHaShanah(year + 1);
  const yearLen = nextRhDay - rhDay;
  const rhDow = rhDay % 7;
  const nextRhDow = nextRhDay % 7;

  const combineVayakhelPekudei = !isLeapYear && !(rhDow === 4 && yearLen === 355);
  const combineTazriaMetzora = !isLeapYear;
  const combineAchareiKedoshim = !isLeapYear;
  const combineBeharBechukosai = !isLeapYear && !(israel && rhDow === 4 && yearLen === 354);
  const combineChukasBalak = !israel && nextRhDow === 6;
  const combineMatosMasei = !(
    (isLeapYear && rhDow === 4)
    || (israel && isLeapYear && ((rhDow === 1 && yearLen === 385) || (rhDow === 2 && yearLen === 384)))
  );
  const combineNitzavimVayeilech = nextRhDow === 4 || nextRhDow === 6;

  const combinedFirsts = new Set<ParshaId>();
  if (combineVayakhelPekudei) combinedFirsts.add('vayakhel');
  if (combineTazriaMetzora) combinedFirsts.add('tazria');
  if (combineAchareiKedoshim) combinedFirsts.add('acharei_mos');
  if (combineBeharBechukosai) combinedFirsts.add('behar');
  if (combineChukasBalak) combinedFirsts.add('chukas');
  if (combineMatosMasei) combinedFirsts.add('matos');
  if (combineNitzavimVayeilech) combinedFirsts.add('nitzavim');

  const lastElulIdx = nextRhDow === 1 || nextRhDow === 2 ? 50 : 51;
  const weeks: WeeklyParshaKey[] = [];

  for (let i = 0; i <= lastElulIdx; i += 1) {
    const first = ORDERED_PARSHIOS[i]!;
    if (combinedFirsts.has(first)) {
      weeks.push(DOUBLE_PARSHA_BY_FIRST[first]!);
      i += 1;
    } else {
      weeks.push(first);
    }
  }
  return weeks;
}

function resolveRegularShabbosParsha(shabbosDay: number, shabbosHd: HebrewDate, israel: boolean): WeeklyParshaKey | null {
  if (resolveFestivalShabbosKey(shabbosHd, israel) !== null) return null;

  const rhDay = roshHaShanah(shabbosHd.year);
  const rhDow = rhDay % 7;

  if (shabbosHd.month === TISHREI_M && shabbosHd.day <= 23) {
    if ((rhDow === 1 || rhDow === 2) && shabbosHd.day <= 7) return 'vayeilech';
    return 'haazinu';
  }

  const weeks = buildAnnualParshaSchedule(shabbosHd.year, shabbosHd.isLeapYear, israel);
  const firstShabbos = rhDay + (6 - rhDow);
  let weekIdx = 0;
  for (let day = firstShabbos; day < shabbosDay; day += 7) {
    const hd = hebrewDayToDate(day);
    if (hd.month === TISHREI_M && hd.day <= 23) continue;
    if (resolveFestivalShabbosKey(hd, israel) !== null) continue;
    weekIdx += 1;
  }
  return weeks[weekIdx] ?? weeks[weeks.length - 1]!;
}

export function getDailyChumash(
  date?: DailyDateInput,
  options?: DailyLearningOptions,
): ChumashReading {
  const civil = parseCivilDate(date, options?.timeZone);
  const israel = options?.israel ?? false;
  const epochDay = civilDateToEpochDay(civil);
  const iso = formatCivilDateIso(civil);
  const hebrewDay = epochDay - HEBREW_TO_UNIX_DAY;
  const hd = hebrewDayToDate(hebrewDay);
  const dow = hebrewDay % 7; // 0 = Sunday .. 6 = Shabbos
  const aliyah = (dow + 1) as AliyahNumber;

  const shabbosDay = hebrewDay + (6 - dow);
  const shabbosHd = hebrewDayToDate(shabbosDay);
  const festivalShabbos = resolveFestivalShabbosKey(shabbosHd, israel);

  let parshaKey: WeeklyParshaKey;
  let aliyahStart: AliyahNumber = aliyah;
  let aliyahEnd: AliyahNumber = aliyah;
  let secondaryReading: ChumashSecondaryReading | undefined;

  // Tishrei Chitas schedule (Badatz Chitas guide pp. 107-108):
  // - After Shabbos Ha'azinu, follow the weekday's aliyah of Vezos HaBerachah across all weeks up to Simchas Torah.
  // - On Simchas Torah (23 Tishrei Diaspora / 22 Tishrei Israel): read Vezos HaBerachah from that weekday's aliyah
  //   through the end (Aliyah 7, 34:12), PLUS Bereishis from 1:1 through that weekday's aliyah when Simchas Torah
  //   falls on Sun-Fri (when Israel Simchas Torah falls on Shabbos, Sunday Isru Chag opens Bereishis Aliyah 1 cleanly).
  // - On Isru Chag (24 Tishrei Diaspora / 23 Tishrei Israel): read Bereishis from 1:1 through that weekday's aliyah.
  const simchasTorahDay = israel ? 22 : 23;
  const isruChagDay = simchasTorahDay + 1;
  const regularThisWeek = resolveRegularShabbosParsha(shabbosDay, shabbosHd, israel);
  if (hd.month === TISHREI_M && hd.day <= simchasTorahDay) {
    if (regularThisWeek === 'vayeilech' || regularThisWeek === 'haazinu') {
      parshaKey = regularThisWeek;
    } else {
      // Probe forward within Tishrei <= simchasTorahDay to see if Ha'azinu / Vayeilech is still upcoming before Simchas Torah.
      let upcomingEarlyTishrei: WeeklyParshaKey | null = null;
      let probe = shabbosDay + 7;
      while (true) {
        const probeHd = hebrewDayToDate(probe);
        if (probeHd.month !== TISHREI_M || probeHd.day > simchasTorahDay) break;
        const r = resolveRegularShabbosParsha(probe, probeHd, israel);
        if (r !== null) {
          upcomingEarlyTishrei = r;
          break;
        }
        probe += 7;
      }
      if (upcomingEarlyTishrei !== null) {
        parshaKey = upcomingEarlyTishrei;
      } else {
        parshaKey = 'vezos_haberachah';
        if (hd.day === simchasTorahDay) {
          aliyahStart = aliyah;
          aliyahEnd = 7;
          if (dow < 6) {
            const berSpec = CHUMASH_PARASHIYOS.bereishis;
            const berEnd: AliyahNumber = aliyah;
            const berVersesEn = spanAliyahVerses(berSpec, 1, berEnd);
            secondaryReading = {
              sefer: berSpec.sefer,
              seferName: SEFER_TORAH_NAMES[berSpec.sefer],
              parshaKey: 'bereishis',
              parshaName: berSpec.name,
              aliyahStart: 1,
              aliyahEnd: berEnd,
              aliyahName: formatAliyahRangeName(1, berEnd),
              versesEn: berVersesEn,
              versesHe: formatVerseRangeHe(berVersesEn),
            };
          }
        }
      }
    }
  } else if (hd.month === TISHREI_M && hd.day === isruChagDay) {
    parshaKey = 'bereishis';
    aliyahStart = 1;
    aliyahEnd = aliyah;
  } else {
    let regular = regularThisWeek;
    // During festival Shabbosos (Pesach, Shavuos), Chitas follows the upcoming regular Shabbos's Parashah.
    let probeShabbos = shabbosDay;
    while (regular === null) {
      probeShabbos += 7;
      regular = resolveRegularShabbosParsha(probeShabbos, hebrewDayToDate(probeShabbos), israel);
    }
    parshaKey = regular;
  }

  const spec = CHUMASH_PARASHIYOS[parshaKey];
  const versesEn = spanAliyahVerses(spec, aliyahStart, aliyahEnd);
  const versesHe = formatVerseRangeHe(versesEn);
  const seferName = SEFER_TORAH_NAMES[spec.sefer];
  const aliyahName = formatAliyahRangeName(aliyahStart, aliyahEnd);

  const primaryCitation = formatChumashCitationPart(spec.name, aliyahName, seferName, versesEn, versesHe);
  const citation: LocalizedText = secondaryReading
    ? (() => {
        const secCitation = formatChumashCitationPart(
          secondaryReading.parshaName,
          secondaryReading.aliyahName,
          secondaryReading.seferName,
          secondaryReading.versesEn,
          secondaryReading.versesHe,
        );
        return {
          en: `${primaryCitation.en}; ${secCitation.en}`,
          he: `${primaryCitation.he}; ${secCitation.he}`,
          yi: `${primaryCitation.yi}; ${secCitation.yi}`,
          fr: `${primaryCitation.fr}; ${secCitation.fr}`,
          ru: `${primaryCitation.ru}; ${secCitation.ru}`,
          es: `${primaryCitation.es}; ${secCitation.es}`,
        };
      })()
    : primaryCitation;

  return {
    track: 'chumash',
    date: civil,
    iso,
    israel,
    sefer: spec.sefer,
    seferName,
    parshaKey,
    parshaIds: spec.parshaIds,
    isDoubleParsha: spec.parshaIds.length > 1,
    parshaName: spec.name,
    aliyah: aliyahStart,
    aliyahEnd,
    aliyahName,
    versesEn,
    versesHe,
    ...(secondaryReading ? { secondaryReading } : {}),
    festivalShabbos,
    citation,
    highlight: resolveChumashHighlight(parshaKey, aliyahStart, aliyahEnd, festivalShabbos, citation),
  };
}

const RELEVANCE_ORDER: Readonly<Record<HighlightRelevance, number>> = {
  direct: 0,
  related: 1,
  contextual: 2,
};

// ---------------------------------------------------------------------------
// Unified Daily Learning Report & Lookahead API
// ---------------------------------------------------------------------------

export function getDailyLearningDay(
  date?: DailyDateInput,
  options?: DailyLearningOptions,
): DailyLearningDay {
  const civil = parseCivilDate(date, options?.timeZone);
  const iso = formatCivilDateIso(civil);
  const epochDay = civilDateToEpochDay(civil);
  const hebrewDate = hebrewDayToDate(epochDay - HEBREW_TO_UNIX_DAY);

  const dafYomi = getDafYomi(civil, options);
  const rambam3 = getRambam3(civil, options);
  const rambam1 = getRambam1(civil, options);
  const chumash = getDailyChumash(civil, options);

  const rawHighlights = [
    dafYomi.highlight,
    rambam3.highlight,
    rambam1.highlight,
    chumash.highlight,
  ].filter((h): h is DailyLearningHighlight => h !== null);

  // Order direct -> related -> contextual while preserving track order within each tier.
  const highlights = [...rawHighlights].sort(
    (a, b) => RELEVANCE_ORDER[a.relevance] - RELEVANCE_ORDER[b.relevance],
  );

  return {
    date: civil,
    iso,
    hebrewDate,
    dafYomi,
    rambam3,
    rambam1,
    chumash,
    highlights,
  };
}

export function getDailyLearningReport(
  date?: DailyDateInput,
  lookaheadDays = 2,
  options?: DailyLearningOptions,
): DailyLearningReport {
  if (!Number.isInteger(lookaheadDays) || lookaheadDays < 0 || lookaheadDays > 30) {
    throw new RangeError(`lookaheadDays must be an integer 0..30, got ${lookaheadDays}`);
  }
  const civil = parseCivilDate(date, options?.timeZone);
  const today = getDailyLearningDay(civil, options);
  const upcoming: DailyLearningDay[] = [];
  for (let delta = 1; delta <= lookaheadDays; delta += 1) {
    upcoming.push(getDailyLearningDay(addCivilDays(civil, delta), options));
  }
  return { today, upcoming };
}

// ---------------------------------------------------------------------------
// Beis HaMikdash 3D Deep-Link Registry — Track 1: Daf Yomi
// ---------------------------------------------------------------------------

export interface DafYomiHighlightRule {
  readonly id: string;
  readonly tractateId: BavliTractateId;
  readonly startDaf: number;
  readonly endDaf: number;
  readonly relevance: HighlightRelevance;
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  readonly action: DailyLearningAction;
}

export const DAF_YOMI_HIGHLIGHT_RULES: readonly DafYomiHighlightRule[] = [
  // === TEMURAH (2–34) — Complete daf-by-daf coverage ===
  {
    id: 'daf_temurah_2_5',
    tractateId: 'temurah',
    startDaf: 2,
    endDaf: 5,
    relevance: 'direct',
    title: l6(
      'Temurah & Sanctity of the Altar vs. Bedek HaBayis',
      'דיני תמורה וקדושת המזבח מול בדק הבית',
      'דיני תמורה און קדושת המזבח קעגן בדק הבית',
      'Témoura : sainteté de l’Autel et Bedek HaBayith',
      'Тмура: святость Жертвенника и Бедек а-Баит',
      'Temurá: santidad del Altar y Bedek HaBait',
    ),
    summary: l6(
      'Consecrated Altar offerings transfer holiness if substituted, unlike animals pledged to Temple upkeep (Bedek HaBayis) at the Hekdesh court.',
      'קדשי מזבח עושים תמורה ושניהם קדושים, בשונה מן המוקדש לבדק הבית הנפדה בבית דין שבהר הבית.',
      'קדשי מזבח מאַכן תמורה און ביידע זיינען קדוש, אַנדערש ווי בדק הבית וואָס ווערט אויסגעלייזט אין בית דין.',
      'Les offrandes de l’Autel transfèrent leur sainteté par substitution, contrairement aux dons dédiés à l’entretien du Temple.',
      'Жертвы, посвящённые Жертвеннику, передают святость при замене, в отличие от пожертвований на содержание Храма.',
      'Las ofrendas del Altar transmiten santidad al sustituirse, a diferencia de las dedicadas al mantenimiento del Templo.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      eventId: 'arachin_bedek_habayis',
      stepId: 'ab_hekdesh_court',
      sourceId: 'arachin_bedek_habayis_rite',
      shittahKeys: ['kodsheiKodashimAltarTop', 'outerAltarHeight'],
    },
  },
  {
    id: 'daf_temurah_6_9',
    tractateId: 'temurah',
    startDaf: 6,
    endDaf: 9,
    relevance: 'direct',
    title: l6(
      'Unblemished Offerings & Inspection for the Mizbeach',
      'בדיקת מומים ואיסור הקדשת בעלי מומים למזבח',
      'בדיקת מומים און איסור מקדיש צו זיין בעלי מומים צום מזבח',
      'Offrandes sans défaut et examen pour le Mizbéa’h',
      'Жертвы без порока и проверка для Жертвенника',
      'Ofrendas sin defecto e inspección para el Mizbeaj',
    ),
    summary: l6(
      'Every offering brought up the southern ramp onto the Mizbeach HaOlah must be whole and unblemished; blemished animals are redeemed.',
      'כל קרבן העולה על מזבח העולה חייב להיות תמים בלא מום, ובעלי מומים נפדים ודמיהם לקרבן כשר.',
      'יעדער קרבן וואָס גייט אַרויף אויפן מזבח העולה מוז זיין תמים אָן אַ מום, און בעלי מומים ווערן אויסגעלייזט.',
      'Toute offrande portée sur l’Autel des holocaustes doit être intacte ; les animaux atteints d’un défaut sont rachetés.',
      'Каждая жертва на Жертвеннике всесожжения должна быть без изъяна; животных с пороком выкупают.',
      'Toda ofrenda sobre el Altar de holocaustos debe carecer de defecto; los animales con defecto son redimidos.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korbanos',
      stageId: 'korban_olah_semichah',
      keliId: 'mizbeach_haolah',
      sourceId: 'korbanos_seder',
      shittahKeys: ['altarYesod', 'altarHornsHollow'],
    },
  },
  {
    id: 'daf_temurah_10_13',
    tractateId: 'temurah',
    startDaf: 10,
    endDaf: 13,
    relevance: 'direct',
    title: l6(
      'Sanctifying Limbs, Offspring & Bedek HaBayis Chests',
      'קדושת איברים, ולד קדשים ותיבות בדק הבית',
      'קדושת איברים, ולד קדשים און די בדק הבית תיבות',
      'Sanctification des membres et coffres de Bedek HaBayith',
      'Освящение частей, приплод и казна Бедек а-Баит',
      'Consagración de miembros y cofres de Bedek HaBait',
    ),
    summary: l6(
      'Distinguishing bodily sanctity of the Altar from monetary consecration directed into the Temple treasury chests for repairs.',
      'הבחנה בין קדושת הגוף למזבח לבין קדושת דמים הנכנסת לתיבות ושופרות בדק הבית.',
      'דער חילוק צווישן קדושת הגוף צום מזבח און קדושת דמים וואָס גייט אין די שופרות פון בדק הבית.',
      'Distinction entre la sainteté corporelle pour l’Autel et la valeur consacrée aux coffres d’entretien du Sanctuaire.',
      'Различие между телесной святостью для Жертвенника и денежным посвящением в сокровищницу ремонта Храма.',
      'Distinción entre la santidad corporal para el Altar y la consagración monetaria a los cofres del Templo.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'arachin_bedek_habayis',
      stepId: 'ab_bedek_teivos',
      keliId: 'thirteen_shofaros',
      sourceId: 'shekalim_terumas_halishkah',
      shittahKeys: ['shofarosBirdChests'],
    },
  },
  {
    id: 'daf_temurah_14_16',
    tractateId: 'temurah',
    startDaf: 14,
    endDaf: 16,
    relevance: 'direct',
    title: l6(
      'Communal Fixed-Time Korbanos & Wine Libations',
      'קרבנות ציבור שקבוע להם זמן ונסכי המזבח',
      'קרבנות ציבור מיט אַ באַשטימטע צייט און נסכים אויפן מזבח',
      'Offrandes communautaires à temps fixe et libations',
      'Общественные жертвы с установленным временем и возлияния',
      'Ofrendas comunitarias de tiempo fijo y libaciones',
    ),
    summary: l6(
      'Communal Tamid and Musaf offerings override Shabbos and Tumah, accompanied by exact flour, oil, and wine libation measures.',
      'קרבנות ציבור כגון תמידין ומוספין דוחים שבת וטומאה וקרבים עם נסכי סולת, שמן ויין במידות הקודש.',
      'קרבנות ציבור ווי תמידין ומוספין זיינען דוחה שבת און טומאה און ווערן מקריב מיט נסכים אין די מידות הקודש.',
      'Les offrandes publiques comme le Tamid et le Moussaf repoussent le Chabbath et sont accompagnées des libations mesurées.',
      'Общественные жертвы Тамид и Мусаф оттесняют Шаббат и сопровождаются точными мерами хлебных и винных возлияний.',
      'Las ofrendas públicas como el Tamid y el Musaf prevalecen sobre Shabat y se acompañan de libaciones medidas.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      eventId: 'nesachim_chosamos',
      stepId: 'nc_minchas_nesachim',
      keliId: 'sacred_measures',
      sourceId: 'nesachim_chosamos_rite',
      shittahKeys: ['sacredLiquidMeasures', 'nisuchSefalimMaterial'],
    },
  },
  {
    id: 'daf_temurah_17_21',
    tractateId: 'temurah',
    startDaf: 17,
    endDaf: 21,
    relevance: 'direct',
    title: l6(
      'Chatas Offerings, North-of-Altar Slaughter & Bechor',
      'דיני חטאות, שחיטה בצפון העזרה ובכור ומעשר',
      'דיני חטאות, שחיטה אין צפון פון עזרה און בכור ומעשר',
      'Offrandes de Hatath au nord de l’Autel et prémices',
      'Жертвы Хатат на севере Азары, первенцы и десятина',
      'Ofrendas Jatat al norte del Altar y primogénitos',
    ),
    summary: l6(
      'Laws of the five Chata’os left to die, Kodshei Kodashim slaughtered at the northern rings, and offspring of Bechor and Ma’aser.',
      'חמש חטאות המתות, שחיטת קדשי קדשים בטבעות שבצפון העזרה, ודיני ולד בכור ומעשר בהמה.',
      'פינף חטאות המתות, שחיטה פון קדשי קדשים ביי די רינגען אין צפון עזרה, און דינים פון בכור ומעשר.',
      'Les cinq Hatath condamnées, l’abattage des Kodchéi Kodachim aux anneaux du nord et les lois du Békhor.',
      'Пять жертв Хатат, заклание святынь высшей степени у северных колец и законы первенцев и десятины скота.',
      'Las cinco Jatat, el degüello de Kodshei Kodashim en los anillos del norte y las leyes de Bejor y Maaser.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'rings',
      sequenceId: 'korban_chatas',
      stageId: 'chatas_1_shechitah',
      sourceId: 'korban_chatas_karnos',
      shittahKeys: ['beisHaMitbachayimGrid'],
    },
  },
  {
    id: 'daf_temurah_22_24',
    tractateId: 'temurah',
    startDaf: 22,
    endDaf: 24,
    relevance: 'direct',
    title: l6(
      'Surplus Korbanos & Kayitz HaMizbeach Shofaros',
      'מותר הקרבנות ושופרות נדבה לקיץ המזבח',
      'מותר הקרבנות און די נדבה־שופרות פאַר קיץ המזבח',
      'Surplus d’offrandes et troncs pour l’Autel',
      'Излишки жертв и шофары для добровольных всесожжений',
      'Excedentes de ofrendas y cofres para el Altar',
    ),
    summary: l6(
      'Surplus Chatas and Asham funds flow into the six freewill Shofar chests in the Azarah for communal Olah offerings (Kayitz HaMizbeach), whereas surplus Pesach funds are dedicated to Shelamim (Shekalim 2:5).',
      'מותר חטאת ואשם נופלים לששת שופרות הנדבה בעזרה לקניית עולות ציבור לקיץ המזבח, ואילו מותר הפסח קרב שלמים (שקלים ב׳, ה׳).',
      'מותר חטאת און אשם פאַלן אַריין אין די זעקס נדבה־שופרות אין עזרה אויף עולות פאַר קיץ המזבח, און מותר פסח גייט צו שלמים (שקלים ב׳, ה׳).',
      'Les excédents de Hatath et d’Acham rejoignent les six troncs du parvis pour les holocaustes publics, tandis que le surplus de Pessa’h est consacré aux Chélamim (Chekalim 2:5).',
      'Остатки средств на Хатат и Ашам поступают в шесть шофаров Азары для общественных всесожжений, тогда как излишек Песаха идёт на жертву Шламим (Шкалим 2:5).',
      'Los fondos sobrantes de Jatat y Asham pasan a los seis cofres del atrio para holocaustos públicos, mientras que el sobrante de Pesaj se destina a Shelamim (Shekalim 2:5).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      sequenceId: 'korban_asham',
      stageId: 'asham_1_shechitah',
      keliId: 'thirteen_shofaros',
      sourceId: 'shekalim_terumas_halishkah',
      shittahKeys: ['shofarosBirdChests'],
    },
  },
  {
    id: 'daf_temurah_25_27',
    tractateId: 'temurah',
    startDaf: 25,
    endDaf: 27,
    relevance: 'direct',
    title: l6(
      'Formulas of Temurah & Sacred Service Vessels',
      'לשונות התמורה וכלי השרת שבעזרה',
      'לשונות פון תמורה און כלי שרת אין עזרה',
      'Formules de substitution et ustensiles du service',
      'Формулы замены и священные сосуды служения',
      'Fórmulas de sustitución y utensilios sagrados',
    ),
    summary: l6(
      'How verbal consecration formulas bind animals to the Altar pyres and how Temple vessels sanctify what enters them.',
      'כיצד חלה התמורה בלשונות ההקדש ועבודת כלי השרת המוקדשים למזבח ולמערכות האש.',
      'ווי אַזוי תמורה איז חל דורך די לשונות פון הקדש און די עבודה פון כלי שרת ביים מזבח.',
      'Comment les formules de consécration lient l’offrande aux bûchers de l’Autel et le rôle des ustensiles sacrés.',
      'Как словесные формулы освящения связывают жертву с кострами Жертвенника и роль священных сосудов.',
      'Cómo las fórmulas verbales consagran la ofrenda al Altar y la función de los utensilios sagrados.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      eventId: 'arachin_bedek_habayis',
      stepId: 'ab_chashaim_keilim',
      keliId: 'mizbeach_haolah',
      sourceId: 'service_vessels_93',
      shittahKeys: ['altarMaarachos'],
    },
  },
  {
    id: 'daf_temurah_28_30',
    tractateId: 'temurah',
    startDaf: 28,
    endDaf: 30,
    relevance: 'direct',
    title: l6(
      'Animals Disqualified From the Mizbeach (Kol HaAsurin)',
      'פרק כל האסורין לגבי המזבח וטהרת הקרבן',
      'פרק כל האסורין אויפן מזבח און ריינקייט פון קרבנות',
      'Animaux interdits sur l’Autel (Kol HaAssourin)',
      'Запрещённые для Жертвенника животные (Коль а-Асурин)',
      'Animales prohibidos sobre el Altar (Kol HaAsurín)',
    ),
    summary: l6(
      'The Torah bars compromised or idol-linked animals from ever ascending the whitewashed stone Altar in the Azarah.',
      'התורה אוסרת להעלות על גבי מזבח האבנים המלובן בעזרה כל בהמה פסולה כגון מוקצה, נעבד, אתנן ומחיר.',
      'די תורה פאַרווערט אַרויפצוברענגען אויפן ווייס־געקאַלכטן שטיינערנעם מזבח פּסולע בהמות ווי מוקצה און נעבד.',
      'La Torah interdit de présenter sur l’Autel de pierres blanchies tout animal disqualifié ou lié à l’idolâtrie.',
      'Тора запрещает возносить на выбеленный каменный Жертвенник животных, осквернённых или связанных с идолопоклонством.',
      'La Torá prohíbe presentar sobre el Altar encalado cualquier animal descalificado o ligado a la idolatría.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korban_olah',
      stageId: 'olah_2_zerikah',
      keliId: 'mizbeach_haolah',
      sourceId: 'mizbeach_haolah',
      shittahKeys: ['altarYesod', 'altarWhitewashCadence'],
    },
  },
  {
    id: 'daf_temurah_31_34',
    tractateId: 'temurah',
    startDaf: 31,
    endDaf: 34,
    relevance: 'direct',
    title: l6(
      'Concluding Temurah — Bedek HaBayis & Beis HaDeshen',
      'סיום תמורה — קדשי בדק הבית ובית הדשן',
      'סיום מסכת תמורה — קדשי בדק הבית און בית הדשן',
      'Fin de Témoura : Bedek HaBayith et Beith HaDéchen',
      'Завершение Тмуры: Бедек а-Баит и Бейт а-Дешен',
      'Conclusión de Temurá: Bedek HaBait y Beit HaDeshen',
    ),
    summary: l6(
      'Final chapter distinguishing Kodshei Mizbeach from Bedek HaBayis and items requiring burning at Beis HaDeshen vs. burial.',
      'פרק אחרון של תמורה: הבחנה בין קדשי מזבח לבדק הבית ודיני הנשרפין בבית הדשן לעומת הנקברין.',
      'דער לעצטער פרק פון תמורה: קדשי מזבח קעגן בדק הבית און דינים פון הנשרפין אין בית הדשן.',
      'Dernier chapitre : distinction entre offrandes de l’Autel et Bedek HaBayith, et objets brûlés au Beith HaDéchen.',
      'Последняя глава: различие между святынями Жертвенника и Бедек а-Баит и сжигание в Бейт а-Дешен.',
      'Último capítulo: distinción entre ofrendas del Altar y Bedek HaBait, y elementos quemados en Beit HaDeshen.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      eventId: 'nesachim_chosamos',
      stepId: 'nc_hotzaas_hadeshen',
      sourceId: 'arachin_bedek_habayis_rite',
      shittahKeys: ['outerAltarHeight', 'terumasHaDeshenGarments'],
    },
  },

  // === KERISUS (2–28) — Complete coverage ===
  {
    id: 'daf_kerisus_2_4',
    tractateId: 'kerisus',
    startDaf: 2,
    endDaf: 4,
    relevance: 'direct',
    title: l6(
      'Thirty-Six Kares Prohibitions & Chatas Blood on the Four Horns',
      'ל״ו כריתות ומתן דם החטאת על ארבע קרנות המזבח',
      'ל״ו כריתות און דאָס שפּרענקען דעם דם חטאת אויף די פיר קרנות',
      'Les 36 interdictions de Karéth et le sang sur les quatre cornes',
      '36 запретов Карет и окропление четырёх рогов Жертвенника',
      'Las 36 prohibiciones de Karet y la sangre en los cuatro cuernos',
    ),
    summary: l6(
      'Unintentional violations of Kares prohibitions are atoned through a Chatas whose blood is applied to the four upper horns of the Altar.',
      'שגגת כריתות מתכפרת בקרבן חטאת שדמה ניתן באצבע על ארבע קרנות המזבח העליונות.',
      'אַ שוגג פון כרת ווערט מכופּר מיט אַ קרבן חטאת וואָס איר בלוט ווערט געגעבן אויף די פיר קרנות המזבח.',
      'Les fautes involontaires passibles de Karéth sont expiées par une Hatath dont le sang est appliqué sur les quatre cornes.',
      'Неумышленные нарушения запретов Карет искупаются жертвой Хатат, кровь которой наносят на четыре рога Жертвенника.',
      'Las transgresiones involuntarias de Karet se expían con un Jatat cuya sangre se aplica en los cuatro cuernos del Altar.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korban_chatas',
      stageId: 'chatas_2_karnos',
      sourceId: 'korban_chatas_karnos',
      shittahKeys: ['altarHornsHollow'],
    },
  },
  {
    id: 'daf_kerisus_5_7',
    tractateId: 'kerisus',
    startDaf: 5,
    endDaf: 7,
    relevance: 'direct',
    title: l6(
      'Shemen HaMishchah & Pitum HaKetores — The Eleven Spices',
      'שמן המשחה ופיטום הקטורת — אחד עשר סממני בית אבטינס',
      'שמן המשחה און פיטום הקטורת — די עלף סממנים פון בית אבטינס',
      'Huile d’onction et encens sacré : les onze aromates',
      'Елей помазания и благовоние Кетóрет: одиннадцать специй',
      'Aceite de unción e incienso Ketóret: las once especias',
    ),
    summary: l6(
      'Kerisus 5b–6b details Moshe’s anointing oil and the exact 368-maneh Pitum HaKetores recipe compounded by Beis Avtinas.',
      'בכריתות ה׳ ע״ב–ו׳ ע״ב מתוארים שמן המשחה של משה ופיטום הקטורת של שס״ח מנה באחד עשר סממנים בבית אבטינס.',
      'אין כריתות ה׳ ע״ב–ו׳ ע״ב ווערן געשילדערט משה רבינוס שמן המשחה און די שס״ח מנה קטורת פון בית אבטינס.',
      'Kérithoth 5b–6b détaille l’huile d’onction de Moïse et la recette exacte de 368 manéh de l’encens préparé par Beith Avtinas.',
      'Критот 5б–6б подробно описывает елей помазания Моше и точную рецептуру 368 мане благовония Кеторет дома Автинас.',
      'Keritot 5b–6b detalla el aceite de unción de Moshé y la receta exacta de 368 mané del incienso de Beit Avtinas.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'incense',
      eventId: 'sacred_craftsmen',
      stepId: 'crafts_spices',
      storyId: 'beis_garmu_avtinas',
      keliId: 'shemen_hamishchah',
      sourceId: 'shemen_hamishchah',
      shittahKeys: ['incenseAltar', 'machtahGoldHue'],
    },
  },
  {
    id: 'daf_kerisus_8_11',
    tractateId: 'kerisus',
    startDaf: 8,
    endDaf: 11,
    relevance: 'direct',
    title: l6(
      'Four Mechusrei Kapparah & Sliding-Scale Oleh VeYored',
      'ארבעה מחוסרי כפרה וקרבן עולה ויורד בשער ניקנור',
      'פיר מחוסרי כפרה און קרבן עולה ויורד ביים שער ניקנור',
      'Les quatre Mé’houssréi Kappara et l’offrande graduée',
      'Четыре категории нуждающихся в искуплении (Мехусрей Капара)',
      'Los cuatro Mejusrei Kapará y la ofrenda graduada',
    ),
    summary: l6(
      'Zav, Zavah, Yoledes, and Metzora complete their purification at Sha’ar Nikanor by bringing bird or animal atonement offerings.',
      'הזב, הזבה, היולדת והמצורע משלימים את טהרתם בשער ניקנור בהבאת קרבנות הכפרה ושופרות הקינים.',
      'דער זב, זבה, יולדת און מצורע פאַרענדיגן זייער טהרה ביים שער ניקנור מיט די קרבנות כפרה.',
      'Le Zav, la Zava, l’accouchée et le Métsora achèvent leur purification à la porte de Nikanor par leurs offrandes.',
      'Зав, зава, роженица и мецора завершают очищение у ворот Никанора, принося искупительные жертвы.',
      'El zav, la zavá, la parturienta y el metzorá completan su purificación en la puerta de Nikanor con sus ofrendas.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      eventId: 'mechusrei_kapparah',
      stepId: 'mk_yoledes',
      sourceId: 'mechusrei_kapparah_rite',
      shittahKeys: ['shofarosBirdChests'],
    },
  },
  {
    id: 'daf_kerisus_12_21',
    tractateId: 'kerisus',
    startDaf: 12,
    endDaf: 21,
    relevance: 'direct',
    title: l6(
      'Asham Talui, Asham Vaday & Northern Azarah Slaughter',
      'אשם תלוי, אשם ודאי ועבודת האשמות בצפון העזרה',
      'אשם תלוי, אשם ודאי און די עבודה פון אשמות אין צפון עזרה',
      'Acham Taloui, Acham Vadaï et service au nord du parvis',
      'Ашам Талуй, Ашам Вадай и служение на севере Азары',
      'Asham Talui, Asham Vadai y servicio al norte del atrio',
    ),
    summary: l6(
      'Guilt offerings for doubtful or definite transgressions are slaughtered in the northern Beis HaMitbachayim and eaten by Kohanim in the Azarah.',
      'קרבנות האשם נשחטים בצפון בית המטבחיים, דמם נזרק בשתי מתנות שהן ארבע ונאכלים לכהנים בעזרה.',
      'קרבנות אשם ווערן געשחטן אין צפון בית המטבחיים און געגעסן דורך כהנים אינעווייניג אין עזרה.',
      'Les offrandes de culpabilité sont abattues au nord du parvis et consommées par les Kohanim dans la Azara.',
      'Повинные жертвы Ашам закалываются на севере Бейт а-Митбахаим и съедаются коэнами внутри Азары.',
      'Las ofrendas de culpa se sacrifican al norte de Beit HaMitbajaim y las consumen los Kohanim en la Azará.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'rings',
      sequenceId: 'korban_asham',
      stageId: 'asham_2_zerikah',
      sourceId: 'korbanos_seder',
      shittahKeys: ['beisHaMitbachayimGrid'],
    },
  },
  {
    id: 'daf_kerisus_22_28',
    tractateId: 'kerisus',
    startDaf: 22,
    endDaf: 28,
    relevance: 'direct',
    title: l6(
      'Bava ben Buta’s Daily Asham Talui & Semichah in the Azarah',
      'אשם תלוי של בבא בן בוטא וסמיכה בעזרה',
      'דער טעגליכער אשם תלוי פון בבא בן בוטא און סמיכה אין עזרה',
      'L’Acham Taloui quotidien de Bava ben Bouta dans la Azara',
      'Ежедневный Ашам Талуй Бавы бен Буты и смиха в Азаре',
      'El Asham Talui diario de Bavá ben Butá y Semijá en la Azará',
    ),
    summary: l6(
      'Kerisus 25a records Bava ben Buta bringing a voluntary Asham Talui every day except the day after Yom Kippur, echoing his famous Azarah devotion.',
      'כריתות כ״ה ע״א מספרת על בבא בן בוטא שהיה מתנדב אשם תלוי בכל יום מלבד מוצאי יום הכיפורים.',
      'כריתות כ״ה ע״א דערציילט וועגן בבא בן בוטא וואָס פלעגט ברענגען אַן אשם תלוי יעדן טאָג אַ חוץ נאָך יום כיפור.',
      'Kérithoth 25a rapporte que Bava ben Bouta offrait un Acham Taloui chaque jour sauf au lendemain de Yom Kippour.',
      'Критот 25а рассказывает о Баве бен Буте, ежедневно приносившем Ашам Талуй, кроме дня после Йом Кипура.',
      'Keritot 25a relata que Bavá ben Butá traía un Asham Talui cada día excepto el día posterior a Iom Kipur.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      storyId: 'bava_ben_buta_semichah',
      sequenceId: 'korban_asham',
      stageId: 'asham_1_shechitah',
      sourceId: 'korbanos_seder',
      shittahKeys: ['kodsheiKodashimAltarTop'],
    },
  },

  // === MEILAH (2–22) — Complete coverage ===
  {
    id: 'daf_meilah_2_7',
    tractateId: 'meilah',
    startDaf: 2,
    endDaf: 7,
    relevance: 'direct',
    title: l6(
      'Meilah in Kodshei Kodashim & Blood Sprinkling Threshold',
      'דיני מעילה בקדשי קדשים וגבול זריקת הדם',
      'דיני מעילה אין קדשי קדשים און דער גרענעץ פון זריקת הדם',
      'Mé’ila dans les Kodchéi Kodachim et aspersion du sang',
      'Меила в святынях высшей степени и окропление кровью',
      'Meilá en Kodshei Kodashim y aspersión de la sangre',
    ),
    summary: l6(
      'Before Zerikah permits meat to the Kohanim, deriving personal benefit from Kodshei Kodashim violates Meilah.',
      'קודם זריקת הדם המתירה את הבשר לכהנים, ההנאה מקדשי קדשים מחייבת קרבן אשם מעילות.',
      'איידער זריקת הדם מאַכט מותר דאָס פלייש פאַר כהנים, איז יעדע הנאה פון קדשי קדשים אַן איסור מעילה.',
      'Avant que l’aspersion du sang ne permette la viande aux Kohanim, tout profit personnel constitue une Mé’ila.',
      'До окропления кровью, разрешающего мясо коэнам, личное пользование святыней нарушает запрет Меила.',
      'Antes de que la aspersión permita la carne a los Kohanim, el beneficio personal infringe las leyes de Meilá.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korbanos',
      stageId: 'korban_olah_zerikah',
      sourceId: 'korbanos_seder',
      shittahKeys: ['kodsheiKodashimAltarTop'],
    },
  },
  {
    id: 'daf_meilah_8_12',
    tractateId: 'meilah',
    startDaf: 8,
    endDaf: 12,
    relevance: 'direct',
    title: l6(
      'Terumas HaDeshen Ash Heap & Subterranean Shitin Vaults',
      'תרומת הדשן, תפוח המזבח ושיתין שמתחת למזבח',
      'תרומת הדשן, דער תפוח אויפן מזבח און די שיתין אונטערן מזבח',
      'Prélèvement des cendres et cavités souterraines des Chitin',
      'Уборка пепла Трумат а-Дешен и подземные каналы Шитин',
      'Retiro de cenizas Terumat HaDeshen y conductos Shitin',
    ),
    summary: l6(
      'Meilah 9a–11b discusses the status of Altar ashes cleared in Terumas HaDeshen and wine libations descending into the Shitin.',
      'במעילה ט׳–י״א נידונים דיני דשן המזבח שבתרומת הדשן ויינות הנסכים היורדים אל השיתין שמתחת למזבח.',
      'אין מעילה ט׳–י״א ווערן באַהאַנדלט די דינים פון דשן המזבח און די נסכים וואָס פליסן אַראָפּ אין די שיתין.',
      'Mé’ila 9–11 examine le statut des cendres prélevées de l’Autel et des libations s’écoulant dans les Chitin.',
      'Меила 9–11 разбирает статус пепла Жертвенника и винных возлияний, стекающих в подземные каналы Шитин.',
      'Meilá 9–11 analiza el estatus de las cenizas del Altar y las libaciones que descienden a los conductos Shitin.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'tamid',
      stageId: 'daily_terumas_hadeshen',
      storyId: 'terumas_hadeshen_payis',
      sourceId: 'shitin_vault',
      shittahKeys: ['terumasHaDeshenGarments', 'nisuchSefalimMaterial'],
    },
  },
  {
    id: 'daf_meilah_13_17',
    tractateId: 'meilah',
    startDaf: 13,
    endDaf: 17,
    relevance: 'direct',
    title: l6(
      'Sanctuary Stones, Timber & Sacred Service Vessels',
      'אבני הבניין, עצי המקדש וכלי השרת המקודשים',
      'שטיינער פונעם בנין, האָלץ און כלי שרת אין בית המקדש',
      'Pierres, bois du Sanctuaire et ustensiles consacrés',
      'Камни, древесина Храма и священные сосуды',
      'Piedras, madera del Santuario y utensilios consagrados',
    ),
    summary: l6(
      'Sanctuary building materials, golden service vessels, and consecrated timber carry strict safeguards against secular misuse.',
      'אבני בית המקדש, עצי המערכה וכלי השרת מוגנים בדיני מעילה חמורים משעת הקדשתם לבדק הבית.',
      'די שטיינער פונעם בית המקדש, האָלץ און כלי שרת זיינען אָפּגעהיט מיט שטרענגע דיני מעילה.',
      'Les pierres du Temple, le bois et les ustensiles en or sont protégés contre tout usage profane par les lois de Mé’ila.',
      'Строительные камни Храма, дрова и золотые сосуды защищены строгими законами о неприкосновенности святынь.',
      'Las piedras del Templo, la madera y los utensilios dorados están resguardados de todo uso profano.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'heichal',
      eventId: 'arachin_bedek_habayis',
      stepId: 'ab_chashaim_keilim',
      keliId: 'ketores_machtah',
      sourceId: 'klei_shareis_ketores_aron',
      shittahKeys: ['sheniAzarahTimber'],
    },
  },
  {
    id: 'daf_meilah_18_22',
    tractateId: 'meilah',
    startDaf: 18,
    endDaf: 22,
    relevance: 'direct',
    title: l6(
      'Temple Treasurers (Gizbarim), Agents & Shekalim Vault',
      'גזברי המקדש, שליחות במעילה ולשכת השקלים',
      'די גזברים פונעם מקדש, שליחות אין מעילה און לשכת השקלים',
      'Trésoriers du Temple (Guizbarim) et chambre des Chekalim',
      'Казначеи Храма (Гизбарим) и хранилище шекелей',
      'Tesoreros del Templo (Guizbarim) y cámara de Shekalim',
    ),
    summary: l6(
      'Concluding Meilah: Temple treasurers safeguarding Hekdesh coins, agents purchasing offerings, and the Shekalim treasury.',
      'סיום מעילה: אחריות גזברי המקדש על כספי ההקדש והשליחים הקונים צורכי ציבור מן הלשכה.',
      'סיום מעילה: די אחריות פון די גזברים אויף די הקדש־געלטער אין דער לשכת השקלים.',
      'Fin de Mé’ila : les trésoriers du Temple veillant sur les fonds sacrés et la chambre des Chekalim.',
      'Завершение Меилы: ответственность храмовых казначеев за средства Эгдеша и казна шекелей.',
      'Conclusión de Meilá: tesoreros del Templo custodiando fondos sagrados y la cámara de Shekalim.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'shekalim_lishkah',
      stepId: 'shekalim_vault',
      keliId: 'thirteen_shofaros',
      sourceId: 'shekalim_terumas_halishkah',
      shittahKeys: ['shofarosBirdChests'],
    },
  },

  // === KINNIM (23–25) — Complete coverage ===
  {
    id: 'daf_kinnim_23_25',
    tractateId: 'kinnim',
    startDaf: 23,
    endDaf: 25,
    relevance: 'direct',
    title: l6(
      'Maseches Kinnim — Bird Offerings Above & Below the Red Line',
      'מסכת קינים — חטאת העוף למטה ועולת העוף למעלה מחוט הסיקרא',
      'מסכת קינים — חטאת העוף אונטערן חוט הסיקרא און עולת העוף אויבן',
      'Traité Kinnim : oiseaux offerts au-dessus et au-dessous du fil rouge',
      'Трактат Киним: жертвы из птиц выше и ниже красной линии',
      'Tratado Kinim: ofrendas de aves sobre y bajo la línea roja',
    ),
    summary: l6(
      'Kinnim resolves intermingled pairs of bird offerings: Chatas HaOf is sprinkled below the Altar’s Chut HaSikra, Olas HaOf above.',
      'מסכת קינים מבררת תערובות קיני עופות: חטאת העוף נעשית למטה מחוט הסיקרא ועולת העוף למעלה ממנו.',
      'מסכת קינים מבררט תערובות פון קינים: חטאת העוף אונטערן חוט הסיקרא און עולת העוף העכער דער ליניע.',
      'Kinnim résout les mélanges d’offrandes d’oiseaux : Hatath sous le fil rouge de l’Autel, Ola au-dessus.',
      'Киним решает задачи смешения птичьих жертв: Хатат совершается ниже красной линии Жертвенника, Ола — выше.',
      'Kinim resuelve mezclas de ofrendas de aves: Jatat bajo la línea roja del Altar y Olá por encima.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korban_olas_haof',
      stageId: 'olas_haof_1_melikah',
      eventId: 'mechusrei_kapparah',
      stepId: 'mk_kinnim_chests',
      keliId: 'mizbeach_haolah',
      sourceId: 'korban_menachos_haof',
      shittahKeys: ['outerAltarHeight', 'shofarosBirdChests'],
    },
  },

  // === TAMID (26–33) — Exact daf-by-daf coverage ===
  {
    id: 'daf_tamid_26_27',
    tractateId: 'tamid',
    startDaf: 26,
    endDaf: 27,
    relevance: 'direct',
    title: l6(
      'Tamid Ch. 1 — Priestly Night Watch in Beis HaMoked',
      'תמיד פרק א׳ — משמרות הכהנים והלויים בבית המוקד',
      'תמיד פרק א׳ — די נאַכט־וואַך פון כהנים און לויים אין בית המוקד',
      'Tamid chap. 1 : veille nocturne au Beith HaMoked',
      'Тамид гл. 1: ночная стража коэнов в Бейт а-Мокед',
      'Tamid cap. 1: guardia nocturna en Beit HaMoked',
    ),
    summary: l6(
      'Kohanim keep watch at three posts including the domed Beis HaMoked hearth chamber while Levi’im stand guard at twenty-one posts.',
      'הכהנים שומרים בשלושה מקומות ובראשם בית המוקד, והלויים שומרים בעשרים ואחד מקומות סביב הר הבית.',
      'די כהנים היטן אין דריי פּלעצער מיטן בית המוקד בראש, און די לויים שטייען אויף איין־און־צוואַנציג וואַך־פּאָסטנס.',
      'Les Kohanim veillent en trois postes dont le Beith HaMoked, tandis que les Léviim gardent vingt et un postes.',
      'Коэны несут стражу на трёх постах, включая Бейт а-Мокед, а левиты — на двадцати одном посту.',
      'Los Kohanim vigilan en tres puestos incluido Beit HaMoked, mientras los Leviim custodian veintiún puestos.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      sequenceId: 'tamid',
      stageId: 'daily_night_watch',
      sourceId: 'moked_mikveh_tunnel',
      shittahKeys: ['beisHaMokedRoof', 'beisHaMokedPishpesh', 'beisHaMokedLambsCorner'],
    },
  },
  {
    id: 'daf_tamid_28',
    tractateId: 'tamid',
    startDaf: 28,
    endDaf: 28,
    relevance: 'direct',
    title: l6(
      'Tamid 28 — Terumas HaDeshen & First Payis Lottery',
      'תמיד כ״ח — תרומת הדשן והפיס הראשון לפני עלות השחר',
      'תמיד כ״ח — תרומת הדשן און דער ערשטער פיס פאַרן באַגינען',
      'Tamid 28 : prélèvement des cendres et premier tirage au sort',
      'Тамид 28: уборка пепла и первый жребий Пайс',
      'Tamid 28: retiro de cenizas y primer sorteo Pais',
    ),
    summary: l6(
      'At cockcrow the Kohen who wins the first Payis washes at the Kiyor and ascends the ramp to clear a silver pan of glowing Altar ashes.',
      'בקריאת הגבר זוכה הכהן בפיס הראשון, מקדש ידיו ורגליו מן הכיור ועולה בכבש לתרום מחתה של דשן.',
      'פאַרן באַגינען געוואונט דער כהן דעם ערשטן פיס, קידש זיך ביים כיור און נעמט אַראָפּ תרומת הדשן.',
      'Au chant du coq, le Kohen désigné par le premier Payis se lave au Kiyor et monte prélever les cendres de l’Autel.',
      'На рассвете коэн, выигравший первый жребий Пайс, омывается у Кийора и поднимается убрать пепел с Жертвенника.',
      'Al alba, el Kohén elegido en el primer sorteo se lava en el Kiyor y sube a retirar las cenizas del Altar.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'tamid',
      stageId: 'daily_terumas_hadeshen',
      storyId: 'terumas_hadeshen_payis',
      sourceId: 'avodah_mizbeach',
      shittahKeys: ['terumasHaDeshenGarments', 'altarMaarachos'],
    },
  },
  {
    id: 'daf_tamid_29',
    tractateId: 'tamid',
    startDaf: 29,
    endDaf: 29,
    relevance: 'direct',
    title: l6(
      'Tamid 29 — Arranging the Altar Wood Pyres (Ma’arachos)',
      'תמיד כ״ט — סידור המערכות והעצים הכשרים על המזבח',
      'תמיד כ״ט — אויסלייגן די מערכות און כשרע האָלץ אויפן מזבח',
      'Tamid 29 : disposition des bûchers de l’Autel',
      'Тамид 29: укладка костров Маарахот на Жертвеннике',
      'Tamid 29: disposición de las piras sobre el Altar',
    ),
    summary: l6(
      'Kohanim arrange the great wood pyre, the secondary Ketores pyre, and the perpetual fire using inspected fig, nut, and pine logs.',
      'הכהנים מסדרים את המערכה הגדולה, מערכת הקטורת ואש התמיד בעצי תאנה, אגוז ועץ שמן בדוקים מתולעים.',
      'די כהנים לייגן אויס די גרויסע מערכה, די קטורת־מערכה און אש התמיד מיט געפּרופטע האָלץ.',
      'Les Kohanim disposent le grand bûcher, celui de l’encens et le feu perpétuel avec du bois vérifié.',
      'Коэны складывают большой костёр, костёр для Кеторет и вечный огонь из проверенных дров.',
      'Los Kohanim disponen la gran pira, la del incienso y el fuego perpetuo con madera inspeccionada.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'tamid',
      stageId: 'daily_maarachah_kiyor',
      keliId: 'mizbeach_haolah',
      sourceId: 'avodah_mizbeach',
      shittahKeys: ['altarMaarachos', 'altarFirewoodSpecies'],
    },
  },
  {
    id: 'daf_tamid_30',
    tractateId: 'tamid',
    startDaf: 30,
    endDaf: 30,
    relevance: 'direct',
    title: l6(
      'Tamid 30 — Opening the Great Heichal Gate & Morning Tamid Slaughter',
      'תמיד ל׳ — פתיחת שער ההיכל הגדול ושחיטת תמיד של שחר',
      'תמיד ל׳ — עפענען דעם גרויסן היכל־טויער און שחיטת התמיד',
      'Tamid 30 : ouverture de la porte du Héikhal et Tamid du matin',
      'Тамид 30: открытие врат Хейхала и утренний Тамид',
      'Tamid 30: apertura de la puerta del Heijal y Tamid matutino',
    ),
    summary: l6(
      'Entering via the northern Pishpesh wicket to unbolt the great Heichal doors whose sound echoed to Jericho, then slaughtering the Tamid.',
      'פתיחת הפשפש הצפוני לפתוח את השער הגדול שקולו נשמע עד יריחו, ושחיטת תמיד של שחר בבית המטבחיים.',
      'עפענען דעם צפונישן פשפש צו עפענען דעם היכל־טויער וועמענס קול מען האָט געהערט ביז יריחו, און שחיטת התמיד.',
      'Entrée par le guichet nord pour ouvrir les grandes portes du Héikhal, puis abattage de l’agneau du Tamid.',
      'Вход через северную калитку Пишпеш для открытия великих врат Хейхала и заклание утреннего Тамида.',
      'Entrada por el postigo norte para abrir las grandes puertas del Heijal y sacrificio del Tamid matutino.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'rings',
      sequenceId: 'tamid',
      stageId: 'daily_morning_tamid_slaughter',
      sourceId: 'beis_hamitbachayim',
      shittahKeys: ['heichalGreatGatePassage', 'beisHaMitbachayimGrid'],
    },
  },
  {
    id: 'daf_tamid_31',
    tractateId: 'tamid',
    startDaf: 31,
    endDaf: 31,
    relevance: 'direct',
    title: l6(
      'Tamid 31 — Trimming the Menorah Lamps & Shema in Lishkas HaGazis',
      'תמיד ל״א — הטבת חמש נרות המנורה וקריאת שמע בלשכת הגזית',
      'תמיד ל״א — הטבת הנרות ביי דער מנורה און קריאת שמע אין לשכת הגזית',
      'Tamid 31 : préparation de la Ménorah et Chéma à la Lichkath HaGazith',
      'Тамид 31: очистка лампад Меноры и чтение Шма в Лишкат а-Газит',
      'Tamid 31: limpieza de la Menorá y Shemá en Lishkat HaGazit',
    ),
    summary: l6(
      'Cleaning the golden incense altar and trimming five lamps of the Menorah, pausing for Shema in Lishkas HaGazis before the final two lamps.',
      'דישון מזבח הזהב והטבת חמש נרות המנורה, ירידה ללשכת הגזית לקריאת שמע וחזרה להטבת שתי הנרות הנותרות.',
      'רייניגן דעם גאָלדענעם מזבח, הטבת פינף נרות פון דער מנורה און קריאת שמע אין לשכת הגזית.',
      'Nettoyage de l’Autel d’or, préparation de cinq lampes de la Ménorah, puis Chéma dans la chambre de pierre de taille.',
      'Очистка золотого жертвенника, подготовка пяти лампад Меноры и чтение Шма в Лишкат а-Газит.',
      'Limpieza del Altar de oro, preparación de cinco lámparas de la Menorá y Shemá en Lishkat HaGazit.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'menorah',
      sequenceId: 'tamid',
      stageId: 'daily_menorah_dishun',
      keliId: 'menorah',
      sourceId: 'avodah_menorah',
      shittahKeys: ['tamidMenorahInterleave', 'nerMaaraviWicks'],
    },
  },
  {
    id: 'daf_tamid_32',
    tractateId: 'tamid',
    startDaf: 32,
    endDaf: 32,
    relevance: 'direct',
    title: l6(
      'Tamid 32 — Ketores Offering in the Heichal & Sound of the Magrefah',
      'תמיד ל״ב — הקטרת הקטורת בהיכל וקול המגרפה',
      'תמיד ל״ב — הקטרת הקטורת אין היכל און דער קול פון דער מגרפה',
      'Tamid 32 : encens dans le Héikhal et son de la Magréfa',
      'Тамид 32: воскурение Кеторет в Хейхале и звук Магрефы',
      'Tamid 32: ofrenda del Ketóret en el Heijal y sonido de la Magrefá',
    ),
    summary: l6(
      'A Kohen chosen in the once-in-a-lifetime Ketores lottery spreads incense on glowing coals inside the Heichal as the Magrefah summons the Levites.',
      'הכהן הזוכה בפיס הקטורת החדש מקטיר על גחלי מזבח הזהב, וזורק את המגרפה בין האולם ולמזבח להשמיע קול.',
      'דער כהן וואָס געוואונט דעם פיס הקטורת מקטיר אויפן גאָלדענעם מזבח און די מגרפה רופט די לויים צום שיר.',
      'Le Kohen tiré au sort offre l’encens sur l’Autel d’or tandis que le son de la Magréfa rassemble les Léviim.',
      'Коэн, выигравший жребий, воскуряет Кеторет на золотом жертвеннике, а звук Магрефы созывает левитов.',
      'El Kohén elegido ofrece el incienso sobre el Altar de oro mientras la Magrefá convoca a los Leviim.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'incense',
      sequenceId: 'tamid',
      stageId: 'daily_morning_ketores_eivarim',
      keliId: 'ketores_machtah',
      sourceId: 'magrefah',
      shittahKeys: ['magrefahForm', 'incenseAltar'],
    },
  },
  {
    id: 'daf_tamid_33',
    tractateId: 'tamid',
    startDaf: 33,
    endDaf: 33,
    relevance: 'direct',
    title: l6(
      'Tamid 33 — Birkas Kohanim, Silver Trumpets & Shir Shel Yom',
      'תמיד ל״ג — ברכת כהנים, חצוצרות הכסף ושיר של יום על הדוכן',
      'תמיד ל״ג — ברכת כהנים, זילבערנע חצוצרות און שיר של יום אויפן דוכן',
      'Tamid 33 : Birkath Kohanim, trompettes d’argent et psaume du jour',
      'Тамид 33: Биркат Коаним, серебряные трубы и псалом дня',
      'Tamid 33: Birkat Kohanim, trompetas de plata y salmo del día',
    ),
    summary: l6(
      'The Kohanim ascend the Ulam steps for Birkas Kohanim, wine is poured in the Sefalim, trumpets sound, and Levi’im sing the daily psalm.',
      'הכהנים עולים על מעלות האולם לברכת כהנים, מנסכים היין, תוקעים בחצוצרות הכסף והלויים אומרים שיר של יום.',
      'די כהנים גייען אַרויף אויף די מעלות האולם פאַר ברכת כהנים, מען בלאָזט חצוצרות און די לויים זינגען שיר של יום.',
      'Les Kohanim bénissent le peuple des marches de l’Oulam, le vin est versé, les trompettes sonnent et les Léviim chantent.',
      'Коэны произносят Биркат Коаним со ступеней Улама, совершается возлияние вина, звучат трубы и хор левитов.',
      'Los Kohanim bendicen desde las gradas del Ulam, se vierte el vino, suenan las trompetas y cantan los Leviim.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'ulam',
      sequenceId: 'tamid',
      stageId: 'daily_birkas_kohanim_shir',
      keliId: 'chatzotzros_instruments',
      sourceId: 'avodah_birchas_kohanim',
      shittahKeys: ['birchasKohanimHeight', 'ikkarShirahFocus'],
    },
  },

  // === MIDDOS (34–37) — Exact daf-by-daf architectural blueprint ===
  {
    id: 'daf_middos_34',
    tractateId: 'middos',
    startDaf: 34,
    endDaf: 34,
    relevance: 'direct',
    title: l6(
      'Middos 34 (Ch. 1) — Har HaBayis Gates & Beis HaMoked',
      'מדות ל״ד (פרק א׳) — שערי הר הבית, השמירה ובית המוקד',
      'מדות ל״ד (פרק א׳) — די טויערן פון הר הבית און בית המוקד',
      'Middoth 34 (chap. 1) : portes du Mont du Temple et Beith HaMoked',
      'Мидот 34 (гл. 1): врата Храмовой горы и Бейт а-Мокед',
      'Midot 34 (cap. 1): puertas del Monte del Templo y Beit HaMoked',
    ),
    summary: l6(
      'Middos Ch. 1 charts the 24 night watches, the five outer gates (Chuldah, Kiponus, Tadi, Shushan), and Beis HaMoked’s four corner rooms.',
      'מדות פרק א׳ ממפה את עשרים וארבע המשמרות, חמשת שערי הר הבית וארבע הלשכות שבבית המוקד.',
      'מדות פרק א׳ שילדערט די כ״ד משמרות, די פינף שערי הר הבית און די פיר לשכות אינעם בית המוקד.',
      'Middoth chap. 1 décrit les 24 postes de garde, les cinq portes du Mont du Temple et les quatre chambres du Beith HaMoked.',
      'Мидот гл. 1 описывает 24 поста стражи, пять врат Храмовой горы и четыре палаты Бейт а-Мокед.',
      'Midot cap. 1 describe las 24 guardias, las cinco puertas del Monte del Templo y las cuatro cámaras de Beit HaMoked.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'mount',
      sourceId: 'har_habayis',
      shittahKeys: ['harHaBayisScale', 'beisHaMokedRoof', 'beisHaMokedLambsCorner'],
    },
  },
  {
    id: 'daf_middos_35',
    tractateId: 'middos',
    startDaf: 35,
    endDaf: 35,
    relevance: 'direct',
    title: l6(
      'Middos 35 (Ch. 2) — 500×500 Mount, Soreg, Chel & 15 Nikanor Steps',
      'מדות ל״ה (פרק ב׳) — הר הבית ת״ק על ת״ק, סורג, חיל וט״ו מעלות',
      'מדות ל״ה (פרק ב׳) — הר הבית ת״ק אויף ת״ק, סורג, חיל און ט״ו מעלות',
      'Middoth 35 (chap. 2) : Mont de 500×500 coudées, Soreg et 15 marches',
      'Мидот 35 (гл. 2): гора 500×500 амот, Сорег, Хейль и 15 ступеней',
      'Midot 35 (cap. 2): Monte de 500×500 amot, Soreg y 15 gradas',
    ),
    summary: l6(
      'Walk the 500×500 amah sacred square, Soreg lattice, 10-amah Chel rampart, Ezras Nashim’s four corner chambers, and 15 semicircular steps.',
      'מדידות הר הבית ת״ק על ת״ק אמה, הסורג והחיל, ארבע לשכות עזרת נשים וחמש עשרה מעלות חצי הגורן.',
      'די מידות פון הר הבית ת״ק אויף ת״ק אמות, סורג, חיל, עזרת נשים און די פופצן האַלב־קיילעכדיגע מעלות.',
      'Le carré sacré de 500×500 coudées, le Soreg, le ’Heil, le Parvis des femmes et les quinze marches semi-circulaires.',
      'Квадрат Храмовой горы 500×500 амот, Сорег, Хейль, Женский двор и пятнадцать полукруглых ступеней Никанора.',
      'El cuadrado de 500×500 amot, el Soreg, el Jeil, el Atrio de las Mujeres y las quince gradas semicirculares.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      sourceId: 'sheni_nikanor_fifteen_steps',
      shittahKeys: ['outerCourt', 'soregMaterial', 'chelGeometry', 'nikanorStepsCurve', 'ezrasNashimGallery'],
    },
  },
  {
    id: 'daf_middos_36',
    tractateId: 'middos',
    startDaf: 36,
    endDaf: 36,
    relevance: 'direct',
    title: l6(
      'Middos 36 (Ch. 3–4) — 32×32 Altar, Lion-Shaped Heichal & 38 Taim',
      'מדות ל״ו (פרקים ג׳–ד׳) — המזבח, ההיכל כדמות ארי ול״ח תאים',
      'מדות ל״ו (פרקים ג׳–ד׳) — דער מזבח, דער היכל ווי אַ לייב און ל״ח תאים',
      'Middoth 36 (chap. 3–4) : Autel 32×32, Héikhal en lion et 38 cellules',
      'Мидот 36 (гл. 3–4): Жертвенник 32×32, Хейхал в форме льва и 38 камер',
      'Midot 36 (caps. 3–4): Altar 32×32, Heijal en forma de león y 38 cámaras',
    ),
    summary: l6(
      'Exact measurements of the 32×32 Altar and ramp, the 12 Ulam steps, the 100-amah lion-shaped Sanctuary facade, and 38 side chambers.',
      'מידות המזבח ל״ב על ל״ב אמה והכבש, י״ב מעלות האולם, ההיכל הרחב מלפניו וצר מלאחריו כדמות ארי ול״ח תאים.',
      'די מידות פונעם מזבח ל״ב אויף ל״ב, י״ב מעלות האולם, דער היכל ווי אַ לייב און די ל״ח זייט־תאים.',
      'Dimensions de l’Autel 32×32, des 12 marches de l’Oulam, du Sanctuaire large devant comme un lion et des 38 cellules.',
      'Размеры Жертвенника 32×32, 12 ступеней Улама, Святилища в форме льва высотой 100 амот и 38 боковых камер.',
      'Medidas del Altar 32×32, 12 gradas del Ulam, el Santuario en forma de león y sus 38 cámaras laterales.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'ulam',
      keliId: 'mizbeach_haolah',
      sourceId: 'sheni_lion_sanctuary',
      shittahKeys: ['lionFootprint', 'taimPlan', 'heichalDoors', 'kolehOrev'],
    },
  },
  {
    id: 'daf_middos_37',
    tractateId: 'middos',
    startDaf: 37,
    endDaf: 37,
    relevance: 'direct',
    title: l6(
      'Middos 37 (Ch. 5) — 187×135 Azarah, Six Chambers & Lishkas HaGazis',
      'מדות ל״ז (פרק ה׳) — העזרה קפ״ז על קל״ה, שש לשכות ולשכת הגזית',
      'מדות ל״ז (פרק ה׳) — די עזרה קפ״ז אויף קל״ה, זעקס לשכות און לשכת הגזית',
      'Middoth 37 (chap. 5) : Azara 187×135, six chambres et Lichkath HaGazith',
      'Мидот 37 (гл. 5): Азара 187×135, шесть палат и Лишкат а-Газит',
      'Midot 37 (cap. 5): Azará 187×135, seis cámaras y Lishkat HaGazit',
    ),
    summary: l6(
      'Completing Maseches Middos: every amah of the 187×135 Azarah, its six functional chambers, and the Great Sanhedrin in Lishkas HaGazis.',
      'חתימת מסכת מדות: פירוט כל אמה בעזרה קפ״ז על קל״ה, שש הלשכות ולשכת הגזית שבה יושבת סנהדרין גדולה.',
      'סיום מסכת מדות: יעדע אמה אין דער עזרה קפ״ז אויף קל״ה, זעקס לשכות און די סנהדרין אין לשכת הגזית.',
      'Conclusion de Middoth : la Azara de 187×135 coudées, ses six chambres et le Grand Sanhédrin à la Lichkath HaGazith.',
      'Завершение Мидот: расчёт Азары 187×135 амот, её шесть палат и Великий Сангедрин в Лишкат а-Газит.',
      'Conclusión de Midot: la Azará de 187×135 amot, sus seis cámaras y el Gran Sanedrín en Lishkat HaGazit.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      storyId: 'sanhedrin_gazis',
      sourceId: 'sheni_azarah_six_chambers',
      shittahKeys: ['sheniChambersOrder', 'sheniAzarahGates', 'gazisPartitionSeating'],
    },
  },

  // === ZEVACHIM (2–120) ===
  {
    id: 'daf_zevachim_2_35',
    tractateId: 'zevachim',
    startDaf: 2,
    endDaf: 35,
    relevance: 'direct',
    title: l6(
      'Zevachim — Lishmah Intention & The Four Essential Blood Services',
      'זבחים — כוונת לשמה וארבע עבודות הדם בעזרה',
      'זבחים — כוונה לשמה און די פיר עבודות הדם אין עזרה',
      'Zéva’him : intention Lichma et les quatre actes du sang',
      'Звахим: намерение Лишма и четыре служения крови',
      'Zevajim: intención Lishmá y los cuatro servicios de la sangre',
    ),
    summary: l6(
      'Shechitah, Kabbalah, Holachah, and Zerikah demand pure Lishmah intent free of Piggul time/place disqualification.',
      'ארבע עבודות הדם — שחיטה, קבלה, הולכה וזריקה — נדרשות בכוונה לשמה ובלא מחשבת פיגול.',
      'די פיר עבודות הדם — שחיטה, קבלה, הולכה און זריקה — דאַרפן זיין לשמה אָן מחשבת פיגול.',
      'L’abattage, la réception, le transport et l’aspersion du sang exigent une intention pure, sans Piggoul.',
      'Заклание, сбор, перенос и окропление кровью требуют чистого намерения Лишма без изъяна Пигуль.',
      'El degüello, recepción, traslado y aspersión requieren intención pura sin descalificación de Pigul.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korbanos',
      stageId: 'korban_olah_zerikah',
      sourceId: 'korbanos_seder',
      shittahKeys: ['kodsheiKodashimAltarTop'],
    },
  },
  {
    id: 'daf_zevachim_36_58',
    tractateId: 'zevachim',
    startDaf: 36,
    endDaf: 58,
    relevance: 'direct',
    title: l6(
      'Eizehu Mekoman (Zevachim Ch. 5) — Sacred Geography of Every Offering',
      'איזהו מקומן של זבחים — מיפוי אזורי השחיטה והזריקה בעזרה',
      'איזהו מקומן של זבחים — די גענויע פּלעצער פון יעדן קרבן אין עזרה',
      'Éizéhou Mékoman : géographie sacrée de chaque offrande',
      'Эйзеу Мекоман: священная география жертвоприношений',
      'Eizehu Mekomán: geografía sagrada de cada ofrenda',
    ),
    summary: l6(
      'Chapter 5 maps every offering’s exact slaughter zone, blood application site, and eating perimeter across the Azarah and Jerusalem.',
      'פרק איזהו מקומן מפרט את מקום שחיטת כל קרבן, מתנות דמיו וגבולות אכילתו בעזרה ובירושלים.',
      'פרק איזהו מקומן גיט אָן דעם גענויען מקום השחיטה, מתנות הדם און מקום האכילה פון יעדן קרבן.',
      'Le chapitre 5 cartographie pour chaque offrande le lieu d’abattage, d’aspersion et de consommation.',
      'Пятая глава указывает точное место заклания, окропления кровью и вкушения каждой жертвы в Азаре и Иерусалиме.',
      'El capítulo 5 traza el lugar exacto de degüello, aspersión y consumo de cada ofrenda en la Azará y Jerusalén.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'rings',
      sequenceId: 'korban_chatas',
      stageId: 'chatas_1_shechitah',
      sourceId: 'korban_chatas_karnos',
      shittahKeys: ['kodsheiKodashimAltarTop', 'beisHaMitbachayimGrid'],
    },
  },
  {
    id: 'daf_zevachim_59_66',
    tractateId: 'zevachim',
    startDaf: 59,
    endDaf: 66,
    relevance: 'direct',
    title: l6(
      'Zevachim 59–66 — Exact Altar Dimensions, Yesod & Red Line',
      'זבחים נ״ט–ס״ו — מידות המזבח, יסוד, סובב וחוט הסיקרא',
      'זבחים נ״ט–ס״ו — די מידות פונעם מזבח, יסוד, סובב און חוט הסיקרא',
      'Zéva’him 59–66 : dimensions exactes de l’Autel et fil rouge',
      'Звахим 59–66: размеры Жертвенника, основание Йесод и красная линия',
      'Zevajim 59–66: medidas exactas del Altar, Iesod y línea roja',
    ),
    summary: l6(
      'Deriving the stepped 32×32 Altar geometry, its 10-amah height, the absent southeast Yesod, and bird offerings at the Chut HaSikra.',
      'בירור מבנה המזבח המדורג ל״ב על ל״ב אמה, גובהו עשר אמות, היעדר היסוד בדרום־מזרח וחטאת ועולת העוף.',
      'דער מבנה פונעם מזבח ל״ב אויף ל״ב, זיין הייך, דער יסוד אָן דרום־מזרח און די עבודת העוף.',
      'Géométrie à degrés de l’Autel 32×32, absence de socle au sud-est et offrandes d’oiseaux au fil rouge.',
      'Ступенчатая геометрия Жертвенника 32×32, отсутствие Йесода на юго-востоке и птичьи жертвы у красной линии.',
      'Geometría escalonada del Altar 32×32, ausencia del Iesod al sureste y ofrendas de aves en la línea roja.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      keliId: 'mizbeach_haolah',
      sourceId: 'mizbeach_haolah',
      shittahKeys: ['altarYesod', 'outerAltarHeight', 'outerAltarFootprintStudy'],
    },
  },
  {
    id: 'daf_zevachim_67_88',
    tractateId: 'zevachim',
    startDaf: 67,
    endDaf: 88,
    relevance: 'direct',
    title: l6(
      'Zevachim 67–88 — Blood Mixtures & Atonement of the Eight Bigdei Kehunah',
      'זבחים ס״ז–פ״ח — תערובות דמים וכפרת שמונה בגדי כהונה',
      'זבחים ס״ז–פ״ח — תערובות דמים און די כפרה פון די אַכט בגדי כהונה',
      'Zéva’him 67–88 : mélanges et expiation des huit habits sacerdotaux',
      'Звахим 67–88: смешение крови и искупление восьми одежд коэна',
      'Zevajim 67–88: mezclas de sangre y expiación de las ocho vestiduras',
    ),
    summary: l6(
      'Zevachim 88b teaches that each of the Kohen Gadol’s eight vestments atones like a sacrifice: Choshen, Ephod, Meil, Tzitz, and more.',
      'זבחים פ״ח ע״ב מלמדת שבגדי כהונה מכפרים כקרבנות — כתונת, מכנסיים, מצנפת, אבנט, חושן, אפוד, מעיל וציץ.',
      'זבחים פ״ח ע״ב לערנט אַז בגדי כהונה זיינען מכפר פּונקט ווי קרבנות — חושן, אפוד, מעיל, ציץ און די אַנדערע.',
      'Zéva’him 88b enseigne que chacun des huit vêtements du Kohen Gadol expie comme une offrande.',
      'Звахим 88б учит, что каждое из восьми облачений первосвященника искупает подобно жертве.',
      'Zevajim 88b enseña que cada una de las ocho vestiduras del Kohén Gadol expía como una ofrenda.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'heichal',
      keliId: 'bigdei_kehunah',
      storyId: 'tzitz_choshen_vestments',
      sourceId: 'bigdei_kehunah_maintenance',
      shittahKeys: ['meilBells', 'tzitzLines', 'choshenTribeOrder'],
    },
  },
  {
    id: 'daf_zevachim_89_106',
    tractateId: 'zevachim',
    startDaf: 89,
    endDaf: 106,
    relevance: 'direct',
    title: l6(
      'Zevachim 89–106 — Precedence of Offerings & Priestly Portions',
      'זבחים פ״ט–ק״ו — תדיר ושאינו תדיר, בישול הקדשים וחלקי הכהנים',
      'זבחים פ״ט–ק״ו — תדיר קודם און די חלקים פון די כהנים',
      'Zéva’him 89–106 : priorité des offrandes et parts des Kohanim',
      'Звахим 89–106: очерёдность жертв и доли коэнов',
      'Zevajim 89–106: precedencia de ofrendas y porciones sacerdotales',
    ),
    summary: l6(
      'Rules determining which offering precedes another on the Altar, copper scouring of sacred pots, and Shelamim priestly gifts.',
      'כללי הקדימה במזבח (תדיר קודם), מריקה ושטיפה של כלי בישול הקדשים ומתנות חזה ושוק לכהנים.',
      'כללי קדימה אויפן מזבח (תדיר קודם), מריקה ושטיפה פון די כלים און די מתנות חזה ושוק.',
      'Règles de préséance des offrandes (Tadir Kodem), purification des marmites sacrées et parts des Kohanim.',
      'Правила очерёдности жертв на Жертвеннике, очистка сосудов для варки и доли коэнов из Шламим.',
      'Reglas de precedencia en el Altar, limpieza de vasijas sagradas y porciones de Shelamim para los Kohanim.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korban_shelamim',
      stageId: 'shelamim_3_tenufah_eating',
      sourceId: 'korban_shelamim_todah',
      shittahKeys: ['altarMaarachos'],
    },
  },
  {
    id: 'daf_zevachim_107_120',
    tractateId: 'zevachim',
    startDaf: 107,
    endDaf: 120,
    relevance: 'direct',
    title: l6(
      'Zevachim Ch. 14 — Mishkan, Gilgal, Shiloh, Nov, Givon & Jerusalem',
      'זבחים פרק י״ד — תחנות המשכן: גלגל, שילה, נוב, גבעון ובית עולמים',
      'זבחים פרק י״ד — די תחנות פונעם משכן: שילה, גבעון און ירושלים',
      'Zéva’him chap. 14 : Michkan, Silo, Guivon et Jérusalem',
      'Звахим гл. 14: Мишкан, Шило, Гивон и Иерусалимский Храм',
      'Zevajim cap. 14: Mishkán, Shiló, Guivón y Jerusalén',
    ),
    summary: l6(
      'The closing chapter traces every Sanctuary era in our 3D timeline — from the Wilderness Mishkan and Shiloh’s stone walls to Givon and eternal Jerusalem.',
      'הפרק החותם של זבחים מתעד את כל תקופות המקדש: המשכן במדבר, בית האבנים בשילה, הבמה הגדולה בגבעון וירושלים לעולם.',
      'דער לעצטער פרק פון זבחים דערציילט וועגן אַלע תקופות: משכן, שילה, גבעון און דאָס אייביגע בית המקדש אין ירושלים.',
      'Le dernier chapitre retrace chaque époque du Sanctuaire : Michkan, Silo en pierre, Guivon et la Jérusalem éternelle.',
      'Заключительная глава прослеживает все эпохи Святилища: Мишкан, каменный Шило, Гивон и вечный Иерусалим.',
      'El capítulo final recorre cada época del Santuario: Mishkán, Shiló, Guivón y la eterna Jerusalén.',
    ),
    action: {
      era: 'shiloh',
      cameraPreset: 'mount',
      storyId: 'shmuel_shiloh_call',
      sourceId: 'shiloh_stone_walls_curtains',
      shittahKeys: [],
    },
  },

  // === MENACHOS (2–110) ===
  {
    id: 'daf_menachos_2_27',
    tractateId: 'menachos',
    startDaf: 2,
    endDaf: 27,
    relevance: 'direct',
    title: l6(
      'Menachos — Fine Flour Offerings, Kemitzah & Southwest Horn Hagashah',
      'מנחות — סדר המנחות, הגשה לקרן דרומית־מערבית וקמיצה',
      'מנחות — סדר המנחות, הגשה ביים דרום־מערב קרן און קמיצה',
      'Ména’hoth : offrandes de farine, Kémitsa et angle sud-ouest',
      'Менахот: хлебные приношения, Кмица и юго-западный угол',
      'Menajot: ofrendas de harina, Kemitzá y esquina suroeste',
    ),
    summary: l6(
      'Every meal offering is brought to the Altar’s southwest horn (Hagashah), its Kometz burned on the pyre, and the remainder eaten in the Azarah.',
      'כל מנחה מוגשת לקרן דרומית־מערבית של המזבח, הקומץ מוקטר באש והשיריים נאכלים לכהנים בעזרה.',
      'יעדע מנחה ווערט צוגעבראַכט צום דרום־מערב קרן פונעם מזבח, דער קומץ ווערט מקטיר און די שיריים עסן די כהנים.',
      'Chaque offrande végétale est présentée à l’angle sud-ouest de l’Autel ; sa poignée est brûlée et le reste consommé.',
      'Хлебное приношение подносят к юго-западному углу Жертвенника, горсть воскуряют, а остаток едят коэны.',
      'Cada ofrenda vegetal se acerca a la esquina suroeste del Altar; el puñado se quema y el resto se consume.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korban_menachos',
      stageId: 'menachos_2_hagashah_kemitzah',
      sourceId: 'korban_menachos_haof',
      shittahKeys: ['altarYesod'],
    },
  },
  {
    id: 'daf_menachos_28_29',
    tractateId: 'menachos',
    startDaf: 28,
    endDaf: 29,
    relevance: 'direct',
    title: l6(
      'Menachos 28–29 — The Hammered Golden Menorah (18 Tefachim)',
      'מנחות כ״ח–כ״ט — מנורת הזהב מקשה אחת, י״ח טפחים וגביעיה',
      'מנחות כ״ח–כ״ט — די גאָלדענע מנורה מקשה אחת און אירע י״ח טפחים',
      'Ména’hoth 28–29 : la Ménorah d’or martelé de 18 téfa’him',
      'Менахот 28–29: цельнокованая золотая Менора (18 тфахим)',
      'Menajot 28–29: la Menorá de oro martillado (18 tefajim)',
    ),
    summary: l6(
      'Classic Gemara on the Menorah’s 18-tefach height, 22 goblets, 11 knobs, 9 blossoms, and emergency non-gold / Hasmonean rulings.',
      'הסוגיה המרכזית במנחות כ״ח–כ״ט על גובה המנורה י״ח טפחים, גביעיה, כפתוריה, פרחיה ודיני מנורה של שאר מיני מתכות.',
      'די צענטראַלע סוגיא וועגן דער מנורהס י״ח טפחים הייך, גביעים, כפתורים, פרחים און דינים בשעת הדחק.',
      'Passage fondamental sur la hauteur de 18 téfa’him de la Ménorah, ses 22 coupes et les règles en temps d’urgence.',
      'Ключевой отрывок о высоте Меноры в 18 тфахим, её чашах, шарах, цветах и законах для чрезвычайных времён.',
      'Pasaje fundamental sobre los 18 tefajim de la Menorá, sus copas, esferas, flores y reglas de emergencia.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'menorah',
      keliId: 'menorah',
      sourceId: 'menorah',
      shittahKeys: ['menorahBranches', 'menorahHeight', 'menorahGoblets', 'menorahEmergency'],
    },
  },
  {
    id: 'daf_menachos_30_44',
    tractateId: 'menachos',
    startDaf: 30,
    endDaf: 44,
    relevance: 'related',
    title: l6(
      'Menachos 30–44 — Techeiles Dye & Sacred Scribal Laws (Tefillin, Mezuzah, Tzitzis)',
      'מנחות ל׳–מ״ד — תכלת החילזון, כתיבת סת״ם וקדושת הבגדים',
      'מנחות ל׳–מ״ד — תכלת, תפילין, מזוזה און ציצית',
      'Ména’hoth 30–44 : teinture de Tékéleth, Téfilin et Tsitsith',
      'Менахот 30–44: нить Тхелет, Тфилин, Мезуза и Цицит',
      'Menajot 30–44: tinte Tejelet, Tefilín, Mezuzá y Tzitzit',
    ),
    summary: l6(
      'HaKometz Rabbah’s classic section on Tefillin, Mezuzah, and Chilazon Techeiles — the same sacred sky-blue dye woven into the Sanctuary Paroches and Kohen Gadol’s Meil.',
      'סוגיות תפילין, מזוזה ותכלת החילזון בפרק הקומץ רבה — אותו צבע תכלת הנארג בפרוכת המקדש ובמעיל הכהן הגדול.',
      'די סוגיות פון תפילין, מזוזה און תכלת — דער זעלבער תכלת־פאַרב פון דער פרוכת און דעם כהן גדולס מעיל.',
      'Section classique sur les Téfilin, la Mézouza et le Tékéleth — la même teinture bleu ciel que le Parokheth et le Mé’il.',
      'Раздел о Тфилин, Мезузе и красителе Тхелет — том же небесно-голубом цвете завесы Парохет и ризы Меиль.',
      'Sección clásica sobre Tefilín, Mezuzá y el Tejelet — el mismo tinte azul celeste del Parójet y el manto Meil.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'heichal',
      keliId: 'bigdei_kehunah',
      sourceId: 'paroches',
      shittahKeys: ['techeilesHue'],
    },
  },
  {
    id: 'daf_menachos_45_62',
    tractateId: 'menachos',
    startDaf: 45,
    endDaf: 62,
    relevance: 'direct',
    title: l6(
      'Menachos 45–62 — Shtei HaLechem, Kohen Gadol’s Chavitin & Minchah Baking',
      'מנחות מ״ה–ס״ב — שתי הלחם, חביתי כהן גדול והכנת המנחות',
      'מנחות מ״ה–ס״ב — שתי הלחם, חביתי כהן גדול און הכנת המנחות',
      'Ména’hoth 45–62 : deux pains de Chavou’oth, Havitin et préparation des Ména’hoth',
      'Менахот 45–62: два хлеба Шавуота, Хавитин первосвященника и Минха',
      'Menajot 45–62: dos panes de Shavuot, Javitín del Kohén Gadol y Menajot',
    ),
    summary: l6(
      'Covers the Shavuos Shtei HaLechem (45b–46b), the Kohen Gadol’s daily twelve baked Chavitin loaves (50b–52b, Lishkas Osei Chavitin), and flour, oil, and baking laws (53–62).',
      'עוסק בשתי הלחם של שבועות (מ״ה–מ״ו), בחביתי כהן גדול האפויים מדי יום בלשכת עושי חביתין (נ׳–נ״ב) ובאפיית המנחות ולישתן.',
      'באַהאַנדלט שתי הלחם (מ״ה–מ״ו), חביתי כהן גדול פון לשכת עושי חביתין (נ׳–נ״ב) און די הלכות פון אָפּבאַקן מנחות.',
      'Traite des deux pains de Chavou’oth (45b–46b), des douze galettes Havitin du Kohen Gadol (50b–52b) et de la préparation des Ména’hoth.',
      'Рассматривает два хлеба Шавуота (45б–46б), ежедневные лепёшки Хавитин первосвященника (50б–52б) и выпекание хлебных приношений.',
      'Abarca los dos panes de Shavuot (45b–46b), los doce panes diarios Javitín del Kohén Gadol (50b–52b) y la preparación de Menajot.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      keliId: 'chavitin_pans',
      sequenceId: 'korban_menachos',
      stageId: 'menachos_1_mixing',
      sourceId: 'sacred_craftsmen_avtinas_garmu',
      shittahKeys: ['pinchasChavitinPlacement'],
    },
  },
  {
    id: 'daf_menachos_63_72',
    tractateId: 'menachos',
    startDaf: 63,
    endDaf: 72,
    relevance: 'direct',
    title: l6(
      'Menachos Ch. 10 (63–72) — Night Harvest & Waving of the Barley Omer',
      'מנחות פרק י׳ — קציר העומר בלילה ותנופתו בעזרה',
      'מנחות פרק י׳ — שניידן דעם עומר ביינאַכט און זיין תנופה אין עזרה',
      'Ména’hoth chap. 10 : moisson nocturne et balancement de l’Omer',
      'Менахот гл. 10: ночная жатва Омера и возношение в Азаре',
      'Menajot cap. 10: siega nocturna del Ómer y mecimiento en la Azará',
    ),
    summary: l6(
      'With joyous cries (“Has the sun set?” “With this sickle?”), emissaries reap the new barley at night, sift it through thirteen sieves, and wave it in the Azarah.',
      'בשמחה גדולה קוצרים שלוחי בית דין את העומר בליל ט״ז בניסן, מנפים בי״ג נפה ומניפים בעזרה להיתר החדש.',
      'מיט גרויס שמחה שניידן שליחי בית דין דעם עומר ביינאַכט, זיפּן עס דורך י״ג זיפּן און טוען תנופה אין עזרה.',
      'Les envoyés moissonnent l’orge nouvelle la nuit, la tamisent treize fois et la balancent dans le parvis.',
      'Посланники суда ночью жнут новый ячмень, просеивают через тринадцать сит и совершают тнуфу в Азаре.',
      'Los emisarios siegan la cebada nueva de noche, la ciernen trece veces y la mecen en el atrio.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      eventId: 'korban_haomer',
      stepId: 'omer_night_reaping',
      storyId: 'omer_night_harvest',
      sourceId: 'korban_menachos_haof',
      shittahKeys: [],
    },
  },
  {
    id: 'daf_menachos_73_83',
    tractateId: 'menachos',
    startDaf: 73,
    endDaf: 83,
    relevance: 'direct',
    title: l6(
      'Menachos 73–83 — Forty-Loaf Korban Todah & Nazir Breads',
      'מנחות ע״ג–פ״ג — ארבעים לחמי התודה ולחמי איל הנזיר',
      'מנחות ע״ג–פ״ג — די פערציג לחמי תודה און לחמי נזיר',
      'Ména’hoth 73–83 : quarante pains de Toda et pains du Nazir',
      'Менахот 73–83: сорок хлебов жертвы Тода и хлебы назорея',
      'Menajot 73–83: cuarenta panes de Todá y panes del Nazir',
    ),
    summary: l6(
      'Details the forty leavened and matzah loaves baked for every Korban Todah thanksgiving feast (77a–83a), alongside the Nazir’s loaves and priestly waving.',
      'מפרט את ארבעים לחמי החמץ והמצה האפויים לכל קרבן תודה (ע״ז–פ״ג) לצד רקיקי איל הנזיר ותנופת הכהן.',
      'שילדערט די פערציג חמץ און מצה ברויטן פון קרבן תודה (ע״ז–פ״ג) צוזאַמען מיט די נזיר־ברויטן.',
      'Détaille les quarante pains de reconnaissance du Korban Toda (77a–83a) ainsi que les pains du Nazir et leur balancement.',
      'Излагает законы сорока хлебов благодарственной жертвы Тода (77а–83а), хлебов назорея и их возношения.',
      'Detalla los cuarenta panes leudados y ázimos del Korbán Todá (77a–83a), los panes del Nazir y su mecimiento.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korban_todah',
      stageId: 'todah_3_loaves_feast',
      sourceId: 'korban_shelamim_todah',
      shittahKeys: ['sacredLiquidMeasures'],
    },
  },
  {
    id: 'daf_menachos_84_93',
    tractateId: 'menachos',
    startDaf: 84,
    endDaf: 93,
    relevance: 'direct',
    title: l6(
      'Menachos 84–93 — Choice Wheat & Oil, Sacred Liquid & Dry Measures (Hin, Log, Issaron)',
      'מנחות פ״ד–צ״ג — סולת, שמן, ומידות היבש והלח במקדש (הין, לוג ועשרון)',
      'מנחות פ״ד–צ״ג — סולת, אויל און די מידות היבש והלח אין מקדש',
      'Ména’hoth 84–93 : blé, huile et mesures sacrées des liquides et farines',
      'Менахот 84–93: отборная пшеница, елей и священные меры жидкостей и сыпучих',
      'Menajot 84–93: trigo, aceite y medidas sagradas de líquidos y harinas',
    ),
    summary: l6(
      'Specifications for the finest flour, oil, and wine, plus the seven golden liquid measures and two dry Issaron vessels used in Minchas Nesachim and Chosamos seals (87a–93b).',
      'מבחר הסולת, השמן והיין ומידות הלח (הין, חצי, שלישית, רביעית ולוג) ושתי מידות היבש לנסכי הקרבנות בלשכת החותמות.',
      'דאָס בעסטע מעל, אויל און וויין, מיט די זיבן מידות הלח און צוויי מידות היבש אין לשכת החותמות.',
      'Qualité du blé, de l’huile et du vin, et spécifications des sept mesures de liquides et des deux mesures sèches pour les libations.',
      'Требования к муке, маслу и вину, а также устройство семи золотых мер жидкостей и двух сухих мер в Лишкат а-Хотамот.',
      'Calidad de harina, aceite y vino, junto con las siete medidas líquidas y dos secas para las libaciones y sellos.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      keliId: 'sacred_measures',
      eventId: 'nesachim_chosamos',
      stepId: 'nc_chosamos',
      sourceId: 'sacred_measures',
      shittahKeys: ['sacredLiquidMeasures'],
    },
  },
  {
    id: 'daf_menachos_94_100',
    tractateId: 'menachos',
    startDaf: 94,
    endDaf: 100,
    relevance: 'direct',
    title: l6(
      'Menachos Ch. 11 (94–100) — Shulchan & Twelve Loaves of Lechem HaPanim',
      'מנחות פרק י״א — השולחן, שנים עשר לחמי הפנים, הסניפים והבזיכין',
      'מנחות פרק י״א — דער שולחן, צוועלף לחם הפנים, סניפים און בזיכין',
      'Ména’hoth chap. 11 : le Choul’han et les douze pains de proposition',
      'Менахот гл. 11: Шулхан и двенадцать Хлебов Предложения',
      'Menajot cap. 11: el Shulján y los doce panes de la Proposición',
    ),
    summary: l6(
      'The classic Machlokes over the Lechem HaPanim shape — Rabbi Yochanan’s rocking boat vs. Rabbi Chanina’s open box (cited by Rashi on Chumash and Rambam) — plus golden Kaneh tubes, Senifim forks, and frankincense bowls.',
      'המחלוקת המפורסמת בצורת לחם הפנים — ספינה רוקדת לרבי יוחנן מול תיבה פתוחה לרבי חנינא (כרש״י בחומש ורמב״ם) — עם קנים, סניפים ובזיכי לבונה.',
      'די באַרימטע מחלוקת וועגן דער פאָרעם פון לחם הפנים — רבי יוחננס שיפל קעגן רבי חנינאס אָפענע קעסטל (ווי רש״י אין חומש און רמב״ם) — מיט קנים, סניפים און בזיכין.',
      'Le débat classique sur la forme des pains — barque selon Rabbi Yo’hanan ou boîte ouverte selon Rabbi ’Hanina (Rachi sur le Houmach et Rambam) — avec les tubes d’or et les coupes d’encens.',
      'Классический спор о форме Хлебов Предложения — лодка по рабби Йоханану или открытый ящик по рабби Ханине (Раши на Хумаш и Рамбам), золотые трубки и чаши ладана.',
      'El célebre debate sobre la forma del pan — barca según Rabí Yojanán o caja abierta según Rabí Janiná (Rashi en el Jumash y Rambam) — junto con tubos de oro y cuencos.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'table',
      keliId: 'shulchan',
      eventId: 'shabbos_lechem',
      stepId: 'shabbos_lechem_exchange',
      sourceId: 'avodah_shulchan',
      shittahKeys: ['lechemShape', 'shulchanDimensions', 'shulchanTubes', 'bazichimPlacement'],
    },
  },
  {
    id: 'daf_menachos_101_110',
    tractateId: 'menachos',
    startDaf: 101,
    endDaf: 110,
    relevance: 'direct',
    title: l6(
      'Menachos 101–110 — Altar Wood Offerings & Vows of Minchah',
      'מנחות ק״א–ק״י — נדבות עצים למזבח ונדרי מנחות',
      'מנחות ק״א–ק״י — נדבות האָלץ פאַרן מזבח און נדרי מנחות',
      'Ména’hoth 101–110 : offrandes de bois pour l’Autel et vœux',
      'Менахот 101–110: пожертвования дров для Жертвенника и обеты',
      'Menajot 101–110: ofrendas de leña para el Altar y votos',
    ),
    summary: l6(
      'Includes the laws of pledging firewood for the Altar pyres and measuring voluntary gold, frankincense, and Minchah pledges.',
      'כולל דיני נדבת עצים למערכות המזבח, נדרי לבונה ונדבת זהב לכלי המקדש.',
      'נעמט אַריין נדבות האָלץ פאַר די מערכות פונעם מזבח און נדבות לבונה און גאָלד.',
      'Lois des offrandes volontaires de bois pour les bûchers de l’Autel, d’encens et d’or.',
      'Законы добровольных приношений дров для костров Жертвенника, ладана и золота.',
      'Leyes de donaciones voluntarias de leña para las piras del Altar, incienso y oro.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      eventId: 'tu_bav_eitzim',
      stepId: 'eitzim_maarachah',
      sourceId: 'mizbeach_haolah',
      shittahKeys: ['altarFirewoodSpecies'],
    },
  },

  // === CHULLIN (Temple-relevant pages) ===
  {
    id: 'daf_chullin_2_26',
    tractateId: 'chullin',
    startDaf: 2,
    endDaf: 26,
    relevance: 'contextual',
    title: l6(
      'Chullin 2–26 — Shechitah, Bird Melikah & Beis HaChalifos',
      'חולין ב׳–כ״ו — שחיטה, מליקת העוף ובית החליפות שבאולם',
      'חולין ב׳–כ״ו — שחיטה, מליקה און דאָס בית החליפות אין אולם',
      'Houlin 2–26 : Ché’hita, Mélika des oiseaux et Beith Ha’Halifoth',
      'Хулин 2–26: Шхита, Мелика птиц и Бейт а-Халифот',
      'Julín 2–26: Shejitá, Meliká de aves y Beit HaJalifot',
    ),
    summary: l6(
      'Contrasts ordinary Shechitah with priestly Melikah of bird offerings and the 24 knife niches of Beis HaChalifos flanking the Ulam.',
      'השוואת שחיטת חולין למליקת העוף במקדש ועשרים וארבעה חלונות סכיני השחיטה בבית החליפות שבאולם.',
      'פאַרגלייך צווישן שחיטת חולין און מליקת העוף, און די כ״ד חלונות פאַר שחיטה־מעסערס אין בית החליפות.',
      'Compare la Ché’hita ordinaire à la Mélika sacerdotale et aux vingt-quatre niches à couteaux du Beith Ha’Halifoth.',
      'Сопоставляет обычную шхиту с меликой птиц в Храме и 24 нишами для ножей в Бейт а-Халифот.',
      'Contrasta la shejitá común con la meliká sacerdotal y los veinticuatro nichos de cuchillos en Beit HaJalifot.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'ulam',
      sequenceId: 'korban_olas_haof',
      stageId: 'olas_haof_1_melikah',
      sourceId: 'ulam',
      shittahKeys: ['beisHaChalifosMode'],
    },
  },
  {
    id: 'daf_chullin_130_142',
    tractateId: 'chullin',
    startDaf: 130,
    endDaf: 142,
    relevance: 'contextual',
    title: l6(
      'Chullin 130–142 — Priestly Gifts (Zeroa, Lechayayim, Keivah & Reishis HaGez)',
      'חולין ק״ל–קמ״ב — מתנות כהונה: זרוע, לחיים, קיבה וראשית הגז',
      'חולין ק״ל–קמ״ב — מתנות כהונה: זרוע, לחיים, קיבה און ראשית הגז',
      'Houlin 130–142 : dons aux Kohanim (Zeroa, mâchoires et première tonte)',
      'Хулин 130–142: дары коэнам (плечо, челюсти и первая стрижка)',
      'Julín 130–142: regalos sacerdotales (brazuelo, quijadas y primera esquila)',
    ),
    summary: l6(
      'Twenty-four priestly gifts sustain the Kohanim inside the Sanctuary, throughout Jerusalem, and across all boundaries of Israel.',
      'עשרים וארבע מתנות כהונה מקיימות את משפחות הכהנים במקדש, בירושלים ובכל גבולות ישראל.',
      'פיר־און־צוואַנציג מתנות כהונה האַלטן אויס די כהנים אין מקדש, אין ירושלים און אין גאַנץ ארץ ישראל.',
      'Vingt-quatre dons sacerdotaux soutiennent les Kohanim dans le Sanctuaire, à Jérusalem et dans tout Israël.',
      'Двадцать четыре дара поддерживают коэнов в Святилище, в Иерусалиме и по всей земле Израиля.',
      'Veinticuatro dones sacerdotales sostienen a los Kohanim en el Santuario, en Jerusalén y en todo Israel.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      sourceId: 'mishmaros_hierarchy',
      shittahKeys: [],
    },
  },

  // === BECHOROS (2–61) — Complete coverage ===
  {
    id: 'daf_bechoros_2_42',
    tractateId: 'bechoros',
    startDaf: 2,
    endDaf: 42,
    relevance: 'direct',
    title: l6(
      'Bechoros Ch. 1–6 (2–42) — Firstborn Animal Offerings & Altar Blemishes',
      'בכורות פרקים א׳–ו׳ — קדושת הבכור, הקרבתו על המזבח ומומי בהמה',
      'בכורות פרקים א׳–ו׳ — קדושת הבכור, הקרבה אויפן מזבח און מומי בכור',
      'Békhoroth chap. 1–6 : offrandes des premiers-nés et défauts de l’Autel',
      'Бхорот гл. 1–6: жертвы первенцев скота и пороки жертвенных животных',
      'Bejorot caps. 1–6: ofrendas de primogénitos y defectos del Altar',
    ),
    summary: l6(
      'Unblemished Bechor animals are offered on the Mizbeach with one blood pouring at the base and eaten by Kohanim inside Jerusalem.',
      'בכור בהמה טהורה תמים קרב על המזבח במתנה אחת כנגד היסוד ובשרו נאכל לכהנים בתוך חומות ירושלים.',
      'בכור בהמה טהורה ווערט מקריב אויפן מזבח מיט איין מתנה ביים יסוד און געגעסן דורך כהנים אין ירושלים.',
      'Le premier-né parfait est offert avec une seule effusion de sang à la base et consommé par les Kohanim à Jérusalem.',
      'Непорочный первенец приносится с одним возлиянием крови к основанию, а его мясо едят коэны в Иерусалиме.',
      'El Bejor sin defecto se ofrece con un derramamiento en la base y lo comen los Kohanim en Jerusalén.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korban_bechor_maaser',
      stageId: 'bechor_1_tithing_shechitah',
      sourceId: 'korbanos_seder',
      shittahKeys: ['altarYesod'],
    },
  },
  {
    id: 'daf_bechoros_43_52',
    tractateId: 'bechoros',
    startDaf: 43,
    endDaf: 52,
    relevance: 'related',
    title: l6(
      'Bechoros Ch. 7–8 (43–52) — Priestly Blemishes & Pidyon HaBen',
      'בכורות פרקים ז׳–ח׳ — מומי כהנים לעבודה ופדיון בכור אדם',
      'בכורות פרקים ז׳–ח׳ — מומי כהנים צו עבודה און פדיון הבן',
      'Békhoroth chap. 7–8 : défauts des Kohanim et rachat du premier-né',
      'Бхорот гл. 7–8: телесные изъяны коэнов и выкуп первенца',
      'Bejorot caps. 7–8: defectos sacerdotales y redención del primogénito',
    ),
    summary: l6(
      'Defines physical qualifications for Kohanim serving in the Azarah (Ch. 7) alongside Pidyon HaBen and firstborn inheritance laws (Ch. 8).',
      'מגדיר את מומי הכהנים הפוסלים לעבודה במקדש (פרק ז׳) לצד הלכות פדיון הבן וירושת הבכור (פרק ח׳).',
      'באַשטימט מומי כהנים פאַר דער עבודה אין מקדש (פרק ז׳) צוזאַמען מיט פדיון הבן (פרק ח׳).',
      'Définit les critères d’aptitude des Kohanim au service (chap. 7) ainsi que le rachat du premier-né (chap. 8).',
      'Определяет требования к пригодности коэнов для служения (гл. 7) наряду с законами выкупа первенца (гл. 8).',
      'Define la aptitud física de los Kohanim para el servicio (cap. 7) junto con la redención del primogénito (cap. 8).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      sourceId: 'mishmaros_hierarchy',
      shittahKeys: [],
    },
  },
  {
    id: 'daf_bechoros_53_61',
    tractateId: 'bechoros',
    startDaf: 53,
    endDaf: 61,
    relevance: 'direct',
    title: l6(
      'Bechoros Ch. 9 (53–61) — Animal Tithe (Ma’aser Behemah) Offered on the Mizbeach',
      'בכורות פרק ט׳ — מעשר בהמה, המנייה בשבט והקרבתו בעזרה',
      'בכורות פרק ט׳ — מעשר בהמה און זיין הקרבה אויפן מזבח',
      'Békhoroth chap. 9 : dîme du bétail (Ma’asser Béhéma) offerte à l’Autel',
      'Бхорот гл. 9: десятина скота (Маасер Беэма) на Жертвеннике',
      'Bejorot cap. 9: diezmo del ganado (Maaser Behemá) en el Altar',
    ),
    summary: l6(
      'Every tenth newborn sheep, goat, or calf passes beneath the shepherd’s red-ochre staff and is offered on the Mizbeach and eaten in Jerusalem.',
      'כל עשירי בצאן ובבקר עובר תחת השבט, נסמן בסיקרא, קרב על המזבח במתנה אחת ונאכל לבעלים בירושלים.',
      'יעדע צענטע בהמה גייט דורך אונטערן שטעקן, ווערט מקריב אויפן מזבח און געגעסן אין ירושלים.',
      'Chaque dixième animal passe sous le bâton marqué d’ocre, est offert sur l’Autel et consommé à Jérusalem.',
      'Каждое десятое животное проходит под посохом, приносится на Жертвеннике и съедается в Иерусалиме.',
      'Cada décimo animal pasa bajo la vara, se ofrece sobre el Altar y se consume en Jerusalén.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korban_bechor_maaser',
      stageId: 'bechor_2_pouring_eating',
      sourceId: 'korbanos_seder',
      shittahKeys: ['altarYesod'],
    },
  },

  // === ARACHIN (2–34) — Complete coverage ===
  {
    id: 'daf_arachin_10_13',
    tractateId: 'arachin',
    startDaf: 10,
    endDaf: 13,
    relevance: 'direct',
    title: l6(
      'Arachin 10–13 — Levitical Choir, Kinnor, Magrefah & Twelve Flute Days',
      'ערכין י׳–י״ג — שירת הלויים, הכינור, המגרפה וי״ב ימי החליל',
      'ערכין י׳–י״ג — דער לוי־כאָר, כינור, מגרפה און י״ב ימי החליל',
      'Arakhin 10–13 : chœur des Léviim, harpe Kinnor et Magréfa',
      'Арахин 10–13: хор левитов, арфа Кинор, Магрефа и флейта',
      'Arajín 10–13: coro de Leviim, arpa Kinor, Magrefá y flauta',
    ),
    summary: l6(
      'Classic passage on the Duchan choir: vocal song vs. instruments (Ikkar Shirah), 7-string Kinnor, 100-sound Magrefah, and 12 flute festivals.',
      'הסוגיה היסודית על שיר הלויים בדוכן: עיקר שירה בפה או בכלי, כינור שבעת הנימים, המגרפה וי״ב ימי החליל.',
      'די יסודותדיגע סוגיא וועגן שיר הלויים אויפן דוכן: עיקר שירה, כינור, מגרפה און די י״ב טעג פונעם חליל.',
      'Passage central sur le chœur du Doukhan : chant vocal ou instrumental, Kinnor à sept cordes, Magréfa et flûte.',
      'Главный текст о хоре левитов на Духане: пение и инструменты, семиструнный Кинор, Магрефа и двенадцать дней флейты.',
      'Pasaje clave sobre el coro del Duján: canto vocal o instrumental, Kinor de siete cuerdas, Magrefá y flauta.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      keliId: 'magrefah',
      sourceId: 'musical_instruments',
      shittahKeys: ['ikkarShirahFocus', 'kinnorStringsEra', 'magrefahForm', 'chalilPlayersIdentity'],
    },
  },
  {
    id: 'daf_arachin_28_34',
    tractateId: 'arachin',
    startDaf: 28,
    endDaf: 34,
    relevance: 'direct',
    title: l6(
      'Arachin 28–34 — Charamim, Consecrated Fields & Yovel Shofar',
      'ערכין כ״ח–ל״ד — חרמים, שדות הקדש ושופר היובל בבית דין',
      'ערכין כ״ח–ל״ד — חרמים, שדות הקדש און דער שופר פונעם יובל',
      'Arakhin 28–34 : dons consacrés et Chofar du Jubilé (Yovel)',
      'Арахин 28–34: посвящённые поля и шофар Юбилейного года (Йовель)',
      'Arajín 28–34: campos consagrados y Shofar del Jubileo (Iovel)',
    ),
    summary: l6(
      'Redeeming consecrated fields according to the Jubilee cycle and proclaiming liberty across Israel by the Sanhedrin’s Yom Kippur Yovel Shofar.',
      'פדיון שדות הקדש לפי שנות היובל ותקיעת שופר היובל בידי הסנהדרין ביום הכיפורים להכרזת דרור בארץ.',
      'אויסלייזן שדות הקדש לויט די יאָרן פון יובל און דער יובל־שופר פון דער סנהדרין יום כיפור.',
      'Rachat des champs consacrés selon le Jubilé et sonnerie du Chofar du Yovel par le Sanhédrin à Yom Kippour.',
      'Выкуп посвящённых полей по счёту Йовеля и трубление Сангедрина в шофар Юбилейного года в Йом Кипур.',
      'Redención de campos consagrados según el Jubileo y toque del Shofar de Iovel por el Sanedrín en Iom Kipur.',
    ),
    action: {
      era: 'bayis_rishon',
      cameraPreset: 'chambers',
      eventId: 'yovel',
      stepId: 'yovel_shofar',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: ['mikdashShofar'],
    },
  },
  {
    id: 'daf_arachin_2_27',
    tractateId: 'arachin',
    startDaf: 2,
    endDaf: 27,
    relevance: 'direct',
    title: l6(
      'Arachin — Valuations (Erchin) & Bedek HaBayis Treasury',
      'ערכין — נדרי ערכים, הערכת בית דין ואוצר בדק הבית',
      'ערכין — נדרי ערכים, שאַצונג פון בית דין און אוצר בדק הבית',
      'Arakhin : évaluations rituelles et trésor de Bedek HaBayith',
      'Арахин: оценочные обеты и казна ремонта Храма',
      'Arajín: tasaciones rituales y tesorería de Bedek HaBait',
    ),
    summary: l6(
      'Torah-fixed personal valuations (Vayikra 27) are assessed by a court and dedicated to the Bedek HaBayis treasury for maintaining the Sanctuary.',
      'נדרי הערכים הקצובים בתורה נגבים על ידי בית דין ומוקדשים לבדק הבית לתחזוקת המקדש וכליו.',
      'די ערכין וואָס די תורה באַשטימט ווערן איינגעמאָנט דורך בית דין פאַר בדק הבית צו אויפהאַלטן דעם מקדש.',
      'Les évaluations fixées par la Torah (Lév. 27) sont perçues par le tribunal pour l’entretien du Sanctuaire.',
      'Установленные Торой оценочные обеты взимаются судом и поступают в казну на содержание Святилища.',
      'Las tasaciones fijadas por la Torá son evaluadas por el tribunal y destinadas al mantenimiento del Santuario.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'arachin_bedek_habayis',
      stepId: 'ab_arachin_vow',
      sourceId: 'arachin_bedek_habayis_rite',
      shittahKeys: [],
    },
  },

  // === KEY MOED, NASHIM, NEZIKIN, ZERAIM & TAHAROS TEMPLE TRACTATES ===
  {
    id: 'daf_yoma_2_36',
    tractateId: 'yoma',
    startDaf: 2,
    endDaf: 36,
    relevance: 'direct',
    title: l6(
      'Yoma Ch. 1–3 — Kohen Gadol Seclusion, Five Immersions & Ben Katin’s Kiyor',
      'יומא פרקים א׳–ג׳ — הפרשת כהן גדול, חמש טבילות וכיור בן קטין',
      'יומא פרקים א׳–ג׳ — הפרשת כהן גדול, פינף טבילות און בן קטינס כיור',
      'Yoma chap. 1–3 : préparation du Kohen Gadol et Kiyor de Ben Katin',
      'Йома гл. 1–3: уединение первосвященника, пять омовений и Кийор',
      'Yoma caps. 1–3: preparación del Kohén Gadol y Kiyor de Ben Katín',
    ),
    summary: l6(
      'Seven days of preparation in Lishkas Parhedrin, the oath of the elders, five immersions, and Ben Katin’s twelve-spigot Kiyor immersion wheel.',
      'שבעת ימי הפרשת הכהן הגדול בלשכת פרהדרין, השבעת הזקנים, חמש טבילות והמוכני של בן קטין בכיור.',
      'די זיבן טעג הפרשה אין לשכת פרהדרין, די שבועה, פינף טבילות און בן קטינס מוכני ביים כיור.',
      'Sept jours de retraite, le serment des anciens, cinq immersions et la roue du Kiyor à douze robinets de Ben Katin.',
      'Семь дней подготовки в Лишкат Парэдрин, клятва, пять омовений и колесо Кийора Бен Катина с 12 кранами.',
      'Siete días de preparación, el juramento, cinco inmersiones y el mecanismo de doce grifos del Kiyor de Ben Katín.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'basin',
      sequenceId: 'yom_kippur',
      stageId: 'oath_of_kohen_gadol',
      storyId: 'ben_katin_kiyor_wheel',
      keliId: 'kiyor',
      sourceId: 'avodah_kiyor',
      shittahKeys: ['kiyorSpigots', 'kiyorMuchni'],
    },
  },
  {
    id: 'daf_yoma_37_50',
    tractateId: 'yoma',
    startDaf: 37,
    endDaf: 50,
    relevance: 'direct',
    title: l6(
      'Yoma 37–50 — Golden Kalpi Lots, Crimson Thread & Shimon HaTzaddik',
      'יומא ל״ז–נ׳ — קלפי הגורלות של יהושע בן גמלא וניסי שמעון הצדיק',
      'יומא ל״ז–נ׳ — די גאָלדענע קלפי הגורלות און די ניסים פון שמעון הצדיק',
      'Yoma 37–50 : urne d’or des lots et miracles de Chimon HaTsaddik',
      'Йома 37–50: золотая урна жребиев и чудеса Шимона а-Цадика',
      'Yoma 37–50: urna dorada de suertes y milagros de Shimón HaTzadik',
    ),
    summary: l6(
      'Yehoshua ben Gamla fashions golden lots for the Kalpi, the lot “LaHashem” rose in Shimon HaTzaddik’s right hand for 40 years, and the crimson wool turned white.',
      'יהושע בן גמלא עשה גורלות של זהב, ארבעים שנה עלה הגורל לה׳ בימינו של שמעון הצדיק ולשון של זהורית הלבינה.',
      'יהושע בן גמלא האָט געמאַכט גאָלדענע גורלות, און ביי שמעון הצדיק איז דער גורל לה׳ אַרויף אין דער רעכטער האַנט.',
      'Les lots d’or de Yéhochoua ben Gamla, les quarante années de miracles de Chimon HaTsaddik et le fil cramoisi blanchi.',
      'Золотые жребии Йеошуа бен Гамлы, сорок лет чудес Шимона а-Цадика и побеление багряной нити.',
      'Las suertes de oro de Iehoshúa ben Gamlá, cuarenta años de milagros de Shimón HaTzadik y el hilo carmesí.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'yom_kippur',
      stageId: 'goat_lottery',
      storyId: 'yehoshua_ben_gamla_kalpi',
      keliId: 'kalpi_goralos',
      sourceId: 'kalpi_goralos',
      shittahKeys: ['yomKippurGoralosMaterial', 'yomKippurUlamCrimsonStrip'],
    },
  },
  {
    id: 'daf_yoma_51_68',
    tractateId: 'yoma',
    startDaf: 51,
    endDaf: 68,
    relevance: 'direct',
    title: l6(
      'Yoma Ch. 5–6 (51–68) — Amah Traksin, Even HaShtiyah & Inner Ketores',
      'יומא פרקים ה׳–ו׳ — אמה טרקסין, אבן השתייה והקטורת בקודש הקודשים',
      'יומא פרקים ה׳–ו׳ — אמה טרקסין, אבן השתייה און קטורת אין קודש הקודשים',
      'Yoma chap. 5–6 : Ama Traksin, Éven HaChtiya et encens intérieur',
      'Йома гл. 5–6: Ама Траксин, Эвен а-Штия и воскурение в Святая Святых',
      'Yoma caps. 5–6: Amá Traksín, Even HaShtiyá e incienso interior',
    ),
    summary: l6(
      'The Kohen Gadol walks between the opposite-folded double Parochos (Amah Traksin) into the Kodesh HaKodashim to set the incense shovel on Even HaShtiyah.',
      'הכהן הגדול עובר בין שתי הפרוכות של אמה טרקסין אל קודש הקודשים ומניח את המחתה על אבן השתייה.',
      'דער כהן גדול גייט דורך צווישן די צוויי פרוכות פון אמה טרקסין אין קודש הקודשים און שטעלט די מחתה אויף אבן השתייה.',
      'Le Kohen Gadol passe entre les deux rideaux repliés (Ama Traksin) pour déposer l’encens sur la pierre Éven HaChtiya.',
      'Первосвященник проходит между двумя завесами Ама Траксин в Святая Святых и ставит кадильницу на Эвен а-Штия.',
      'El Kohén Gadol cruza entre los dos velos plegados (Amá Traksín) hasta el Kódesh HaKodashim sobre Even HaShtiyá.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'ark',
      sequenceId: 'yom_kippur',
      stageId: 'inner_ketores',
      keliId: 'double_paroches',
      sourceId: 'even_hashtiyah',
      shittahKeys: ['sheniParochesCount', 'yomKippurHeichalRoute', 'yomKippurMatzlifArc'],
    },
  },
  {
    id: 'daf_yoma_69_73',
    tractateId: 'yoma',
    startDaf: 69,
    endDaf: 73,
    relevance: 'direct',
    title: l6(
      'Yoma Ch. 7 (69–73) — Bigdei Zahav, Four Yarns, Torah Reading & Urim VeTumim',
      'יומא פרק ז׳ (ס״ט–ע״ג) — בגדי זהב, ארבעת המינים בפרוכת ואורים ותומים',
      'יומא פרק ז׳ — בגדי זהב, אַרבעה מינים אין פרוכת און אורים ותומים',
      'Yoma chap. 7 (69–73) : habits d’or, quatre fils et Ourim véToummim',
      'Йома гл. 7 (69–73): золотые облачения, четыре нити и Урим ве-Тумим',
      'Yoma cap. 7 (69–73): vestiduras doradas, cuatro hilos y Urim veTumim',
    ),
    summary: l6(
      'Yoma 69a–73b details the Kohen Gadol’s Yom Kippur Torah reading in Ezras Nashim, the four natural yarns of the Paroches and vestments, and the laws of the Urim VeTumim.',
      'יומא ס״ט–ע״ג מפרטות את קריאת הכהן הגדול בעזרת נשים, ארבעת המינים הטוויים בפרוכת ובבגדים והלכות אורים ותומים.',
      'יומא ס״ט–ע״ג שילדערט דעם כהן גדולס קריאת התורה, די פיר מינים פאָדעם אין דער פרוכת און די הלכות פון אורים ותומים.',
      'Yoma 69a–73b décrit la lecture du Kohen Gadol, les quatre fils naturels du Parokheth et les lois des Ourim véToummim.',
      'Йома 69а–73б описывает чтение Торы первосвященником, четыре нити завесы и одежд и законы Урим ве-Тумим.',
      'Yoma 69a–73b detalla la lectura del Kohén Gadol, los cuatro hilos naturales del Parójet y las leyes de Urim veTumim.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'heichal',
      sequenceId: 'yom_kippur',
      stageId: 'torah_musaf',
      keliId: 'bigdei_kehunah',
      sourceId: 'urim_vetumim_protocol',
      shittahKeys: ['choshenUrimMode', 'bigdeiLavanGrade', 'yomKippurMusafOrder'],
    },
  },
  {
    id: 'daf_yoma_74_88',
    tractateId: 'yoma',
    startDaf: 74,
    endDaf: 88,
    relevance: 'related',
    title: l6(
      'Yoma Ch. 8 (74–88) — Yom Kippur Afflictions, Teshuvah & Sanctuary Atonement',
      'יומא פרק ח׳ (ע״ד–פ״ח) — חמישה עינויים, תשובה וכפרת היום',
      'יומא פרק ח׳ — חמישה עינויים, תשובה און כפרת יום כיפור',
      'Yoma chap. 8 (74–88) : jeûne de Yom Kippour, Téchouva et pardon',
      'Йома гл. 8 (74–88): пост Йом Кипура, Тшува и искупление дня',
      'Yoma cap. 8 (74–88): ayuno de Iom Kipur, Teshuvá y expiación',
    ),
    summary: l6(
      'Concludes Tractate Yoma with the five afflictions of Yom Kippur and the towering power of Teshuvah joining the Sanctuary’s atonement.',
      'חותם את מסכת יומא בחמשת העינויים ובכוחה העצום של התשובה המצטרפת לעבודת היום הקדוש.',
      'פאַרענדיגט מסכת יומא מיט די פינף עינויים און דעם כוח פון תשובה צוזאַמען מיט עבודת יום כיפור.',
      'Clôt le traité Yoma sur les cinq privations du jeûne et la puissance de la Téchouva unie au service du Sanctuaire.',
      'Завершает трактат Йома законами пяти ограничений поста и силой Тшувы, соединяющейся с храмовым искуплением.',
      'Concluye el tratado Yoma con las cinco aflicciones del ayuno y el poder de la Teshuvá unido al Santuario.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'ark',
      sequenceId: 'yom_kippur',
      stageId: 'white_linen',
      sourceId: 'kodesh_hakodashim',
      shittahKeys: ['bigdeiLavanGrade'],
    },
  },
  {
    id: 'daf_sukkah_42_56',
    tractateId: 'sukkah',
    startDaf: 42,
    endDaf: 56,
    relevance: 'direct',
    title: l6(
      'Sukkah Ch. 4–5 — Nisuch HaMayim, Altar Willows & Simchas Beis HaSho’evah',
      'סוכה פרקים ד׳–ה׳ — ניסוך המים, ערבה במזבח ושמחת בית השואבה',
      'סוכה פרקים ד׳–ה׳ — ניסוך המים, ערבה ביים מזבח און שמחת בית השואבה',
      'Soukka chap. 4–5 : libation d’eau, saules et Sim’hath Beith HaChoéva',
      'Сукка гл. 4–5: возлияние воды, ивы у Жертвенника и Симхат Бейт а-Шоэва',
      'Sucá caps. 4–5: libación de agua, sauces y Simjat Beit HaShoevá',
    ),
    summary: l6(
      'Golden Shiloach water libation into the silver Sefalim, Shabbos golden barrel, willow Altar circuits, and 50-amah lampstands lighting Jerusalem.',
      'ניסוך מי השילוח בספלי הכסף, חבית הזהב של שבת, הקפות המזבח ומנורות הזהב בנות חמישים אמה בעזרת נשים.',
      'ניסוך מי השילוח אין די זילבערנע ספלים, די שבת־חבית, הקפות ארום מזבח און די 50־אמה מנורות.',
      'Libation d’eau du Chiloa’h dans les coupes d’argent, tonneau d’or du Chabbath et candélabres de cinquante coudées.',
      'Возлияние воды из Шилоаха в серебряные чаши, субботний золотой сосуд, обходы и 50-амовые светильники.',
      'Libación del Shiloaj en los cuencos de plata, barril dorado de Shabat y candelabros de cincuenta amot.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'sukkos',
      stepId: 'sukkos_lampstands',
      storyId: 'rabban_gamliel_shohevah',
      keliId: 'shohevah_lampstands',
      sourceId: 'shohevah_lampstands',
      shittahKeys: ['sukkosAravahCircuit', 'sukkosChantFormulas', 'nisuchSefalimMaterial'],
    },
  },
  {
    id: 'daf_pesachim_58_96',
    tractateId: 'pesachim',
    startDaf: 58,
    endDaf: 96,
    relevance: 'direct',
    title: l6(
      'Pesachim Ch. 5–9 — Three Groups, Gold & Silver Mizrakim & Pesach Sheni',
      'פסחים פרקים ה׳–ט׳ — שלוש כיתות, שורת המזרקים ופסח שני',
      'פסחים פרקים ה׳–ט׳ — דריי כיתות, די שורה פון מזרקים און פסח שני',
      'Pessa’him chap. 5–9 : trois groupes, coupes d’or et d’argent, Pessa’h Chéni',
      'Псахим гл. 5–9: три группы, ряды чаш Мизраким и Песах Шени',
      'Pesajim caps. 5–9: tres grupos, cuencos de oro y plata y Pesaj Shení',
    ),
    summary: l6(
      'On Erev Pesach three crowded shifts fill the Azarah while rows of Kohanim pass gold and silver Mizrakim to the Altar to Levite Hallel.',
      'בערב פסח נשחט הפסח בשלוש כיתות בעזרה, כהנים מעבירים מזרקי זהב וכסף בשורה והלויים קוראים את ההלל.',
      'ערב פסח ווערט דער קרבן פסח געשחטן אין דריי כיתות, כהנים גיבן איבער גאָלדענע און זילבערנע מזרקים בשעתן הלל.',
      'À la veille de Pessa’h, trois groupes emplissent le parvis tandis que les Kohanim passent les coupes d’or et d’argent.',
      'В канун Песаха три смены наполняют Азару, ряды коэнов передают золотые и серебряные чаши под пение Алеля.',
      'En víspera de Pesaj tres grupos llenan el atrio mientras los Kohanim pasan cuencos de oro y plata cantando Halel.',
    ),
    action: {
      era: 'bayis_sheni_ezra',
      cameraPreset: 'inner',
      eventId: 'pesach',
      stepId: 'pesach_mizrakim',
      storyId: 'hillel_pesach_shabbos',
      sourceId: 'avodah_mizrak',
      shittahKeys: ['pesachShabbosFlaying', 'pesachDoorsClosing'],
    },
  },
  {
    id: 'daf_shekalim_2_22',
    tractateId: 'shekalim',
    startDaf: 2,
    endDaf: 22,
    relevance: 'direct',
    title: l6(
      'Shekalim — Half-Shekel Tables, Terumas HaLishkah, 13 Shofaros & Hidden Aron',
      'שקלים — שולחני אדר, תרומת הלשכה, י״ג שופרות וגניזת הארון',
      'שקלים — די שולחנים אין אדר, תרומת הלשכה, י״ג שופרות און גניזת הארון',
      'Chekalim : tables du demi-chekel, 13 troncs et Arche cachée',
      'Шкалим: столы полшекеля, 13 шофаров и сокрытый Ковчег',
      'Shekalim: mesas del medio shékel, 13 cofres y el Arca oculta',
    ),
    summary: l6(
      'From Adar 15 moneychangers’ tables and the three-basket Terumas HaLishkah to the 15 Temple officers, 13 prostrations, and the hidden Aron beneath Dir HaEitzim.',
      'משולחנות החלפנים בט״ו באדר ותרומת הלשכה בשלוש קופות, ועד ט״ו הממונים, י״ג השתחוויות וגניזת הארון בדיר העצים.',
      'פון די חלפנים־טישן אין אדר און תרומת הלשכה ביז די ט״ו ממונים, י״ג השתחוויות און גניזת הארון.',
      'Des tables de changeurs d’Adar au prélèvement de la chambre, aux 15 officiers et à l’Arche cachée sous le Dir HaÉtsim.',
      'От столов менял в Адаре и трёх корзин казны до 15 распорядителей, 13 поклонов и сокрытого Ковчега.',
      'Desde las mesas de cambistas en Adar y las tres cestas hasta los 15 oficiales y el Arca oculta bajo Dir HaEtzim.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'shekalim_lishkah',
      stepId: 'shekalim_baskets',
      storyId: 'sefiras_hashekel_vault',
      keliId: 'thirteen_shofaros',
      sourceId: 'shekalim_terumas_halishkah',
      shittahKeys: ['thirteenVsFourteenProstrations', 'aronFateCutaway', 'shofarosBirdChests'],
    },
  },
  {
    id: 'daf_chagigah_2_11',
    tractateId: 'chagigah',
    startDaf: 2,
    endDaf: 11,
    relevance: 'direct',
    title: l6(
      'Chagigah Ch. 1 (2–11) — Three Pilgrimages: Re’iyah, Chagigah & Simchah',
      'חגיגה פרק א׳ — עולת ראייה, שלמי חגיגה ושמחה בשלוש הרגלים',
      'חגיגה פרק א׳ — עולת ראייה, חגיגה און שמחה אויף שלוש רגלים',
      'Haguiga chap. 1 : pèlerinage des trois fêtes, offrandes de présence et joie',
      'Хагига гл. 1: паломничество, жертвы Реия, Хагига и Симха',
      'Jaguigá cap. 1: peregrinaciones, ofrendas de presencia y alegría',
    ),
    summary: l6(
      'Pilgrims ascend to the Azarah for Pesach, Shavuos, and Sukkos bringing Olas Re’iyah, Shalmei Chagigah, and festive peace offerings.',
      'עולי הרגל באים לעזרה בשלוש הרגלים ומביאים עולת ראייה, שלמי חגיגה ושלמי שמחה.',
      'עולי רגלים קומען אויף שלוש רגלים מיט עולת ראייה, שלמי חגיגה און שלמי שמחה.',
      'Les pèlerins montent à la Azara aux trois fêtes avec leurs offrandes de présence, de Haguiga et de joie.',
      'Паломники восходят в Азару на три праздника с жертвами Реия, Хагига и праздничными мирными жертвами.',
      'Los peregrinos ascienden a la Azará en las tres fiestas con ofrendas de presencia, Jaguigá y alegría.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'shalosh_regalim',
      stepId: 'regalim_aliya_reiyah',
      sourceId: 'shalosh_regalim_reiyah',
      shittahKeys: [],
    },
  },
  {
    id: 'daf_chagigah_12_19',
    tractateId: 'chagigah',
    startDaf: 12,
    endDaf: 19,
    relevance: 'related',
    title: l6(
      'Chagigah Ch. 2 (12–19) — Semichah on Yom Tov & Grades of Sacred Purity',
      'חגיגה פרק ב׳ — סמיכה ביום טוב ומעלות הטהרה לקודש',
      'חגיגה פרק ב׳ — סמיכה יום טוב און מדרגות פון טהרה לקודש',
      'Haguiga chap. 2 : Sémikha les jours de fête et degrés de pureté',
      'Хагига гл. 2: Смиха в праздник и ступени святой чистоты',
      'Jaguigá cap. 2: Semijá en festividad y grados de pureza sagrada',
    ),
    summary: l6(
      'Debates Semichah leaning on festival offerings alongside Ma’aseh Merkavah and the heightened purity required for Sanctuary sacrifices.',
      'דן במחלוקת הזוגות בסמיכה ביום טוב לצד מעשה מרכבה ומעלות הטהרה לקדשים.',
      'די מחלוקת פון די זוגות וועגן סמיכה יום טוב און די הויכע מדרגות פון טהרה פאַר קדשים.',
      'Débat des Couples sur la Sémikha des fêtes et degrés supérieurs de pureté requis pour les offrandes.',
      'Спор Пар о возложении рук в праздник и высшие ступени чистоты, требуемые для храмовых жертв.',
      'Debate de las Parejas sobre Semijá festiva y los grados elevados de pureza exigidos para las ofrendas.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      eventId: 'shalosh_regalim',
      stepId: 'regalim_aliya_reiyah',
      sourceId: 'shalosh_regalim_reiyah',
      shittahKeys: [],
    },
  },
  {
    id: 'daf_chagigah_20_27',
    tractateId: 'chagigah',
    startDaf: 20,
    endDaf: 27,
    relevance: 'direct',
    title: l6(
      'Chagigah Ch. 3 (20–27) — Lifting the Golden Shulchan & Immersion of Vessels',
      'חגיגה פרק ג׳ — הגבהת השולחן לעולי רגלים וטבילת כלי המקדש',
      'חגיגה פרק ג׳ — אויפהייבן דעם שולחן פאַר עולי רגלים און טבילת כלים',
      'Haguiga chap. 3 : élévation du Choul’han et immersion des vases',
      'Хагига гл. 3: поднятие золотого Шулхана и окунание сосудов Храма',
      'Jaguigá cap. 3: elevación del Shulján e inmersión de los utensilios',
    ),
    summary: l6(
      'Kohanim lift the golden Shulchan to show pilgrims the miraculous warm Lechem HaPanim, followed by post-festival vessel immersion (Chagigah 26b).',
      'הכהנים מגביהים את השולחן להראות לעולי הרגל את לחם הפנים חם כביום סידורו, ולאחר הרגל מטבילים את כלי המקדש (כ״ו ע״ב).',
      'די כהנים הייבן אויף דעם שולחן צו ווייזן דעם וואַרעמען לחם הפנים און טובלן די כלים נאָך יום טוב.',
      'Les Kohanim soulèvent le Choul’han pour montrer le miracle des pains chauds, puis immergent les vases après la fête (26b).',
      'Коэны поднимают Шулхан, показывая паломникам чудо тёплых хлебов, а после праздника окунают сосуды (26б).',
      'Los Kohanim alzan el Shulján mostrando los panes cálidos y sumergen los vasos tras la festividad (26b).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'table',
      eventId: 'shalosh_regalim',
      stepId: 'regalim_shulchan_lifted',
      keliId: 'shulchan',
      sourceId: 'shalosh_regalim_reiyah',
      shittahKeys: ['lechemShape'],
    },
  },
  {
    id: 'daf_rosh_hashanah_22_35',
    tractateId: 'rosh_hashanah',
    startDaf: 22,
    endDaf: 35,
    relevance: 'direct',
    title: l6(
      'Rosh Hashanah 22–35 — Kiddush HaChodesh & Gold-Rimmed Temple Shofar',
      'ראש השנה כ״ב–ל״ה — קידוש החודש בבית דין ושופר המקדש המצופה זהב',
      'ראש השנה כ״ב–ל״ה — קידוש החודש און דער גאָלד־באַצירטער מקדש־שופר',
      'Roch Hachana 22–35 : sanctification de la lune et Chofar du Temple',
      'Рош а-Шана 22–35: освящение месяца и храмовый шофар в золоте',
      'Rosh Hashaná 22–35: santificación del mes y Shofar del Templo',
    ),
    summary: l6(
      'Examining New Moon witnesses at Beis Ya’azek with moon diagrams and signal beacons, and blowing the gold-mouthed Shofar flanked by silver trumpets.',
      'בדיקת עדי החודש ומשואות ההרים, ותקיעת שופר של יעל פיו מצופה זהב בין שתי חצוצרות כסף במקדש.',
      'בדיקת עדי החודש מיט משואות, און בלאָזן דעם גאָלד־באַצירטן שופר צווישן צוויי זילבערנע חצוצרות אין מקדש.',
      'Examen des témoins de la nouvelle lune, feux de signalisation et Chofar bordé d’or flanqué de deux trompettes d’argent.',
      'Допрос свидетелей новолуния, сигнальные огни и храмовый шофар с золотым мундштуком между серебряными трубами.',
      'Examen de testigos de la luna nueva, antorchas y el Shofar con boquilla de oro flanqueado por trompetas.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      eventId: 'rosh_hashanah',
      stepId: 'rh_shofar_trumpets',
      keliId: 'chatzotzros_instruments',
      sourceId: 'avodah_chatzotzros',
      shittahKeys: ['mikdashShofar'],
    },
  },
  {
    id: 'daf_taanis_23_31',
    tractateId: 'taanis',
    startDaf: 23,
    endDaf: 31,
    relevance: 'direct',
    title: l6(
      'Taanis Ch. 3–4 — Choni HaMe’agel, 24 Ma’amados & Tu B’Av Wood Offering',
      'תענית פרקים ג׳–ד׳ — חוני המעגל, כ״ד משמרות ומעמדות וקרבן עצים',
      'תענית פרקים ג׳–ד׳ — חוני המעגל, כ״ד משמרות ומעמדות און קרבן עצים',
      'Ta’anith chap. 3–4 : Honi, 24 délégations Ma’amadoth et offrande de bois',
      'Таанит гл. 3–4: Хони а-Меагель, 24 Маамадот и приношение дров',
      'Taanit caps. 3–4: Joni HaMeaguel, 24 Maamadot y ofrenda de leña',
    ),
    summary: l6(
      'Israel’s 24 lay Ma’amados stand beside the Kohanim at Sha’ar Nikanor, and nine families bring festive Altar firewood culminating on Tu B’Av.',
      'אנשי עשרים וארבעה מעמדות עומדים על קרבן אחיהם בשער ניקנור, ותשע משפחות מביאות קרבן עצים למערכה עד ט״ו באב.',
      'די כ״ד מעמדות שטייען ביים שער ניקנור, און ניין משפחות ברענגען קרבן עצים צום מזבח ביז ט״ו באב.',
      'Les 24 délégations de Ma’amadoth assistent aux offrandes à la porte de Nikanor, et neuf familles apportent le bois de l’Autel.',
      '24 делегации Маамадот стоят у ворот Никанора, а девять семейств приносят дрова для Жертвенника до Ту бе-Ав.',
      'Las 24 delegaciones Maamadot asisten en la puerta de Nikanor y nueve familias llevan leña al Altar hasta Tu BeAv.',
    ),
    action: {
      era: 'bayis_sheni_ezra',
      cameraPreset: 'inner',
      eventId: 'maamad_taanis',
      stepId: 'maamad_nikanor_stand',
      storyId: 'choni_hameagel_rain',
      sourceId: 'maamados_delegations',
      shittahKeys: ['altarFirewoodSpecies'],
    },
  },
  {
    id: 'daf_nazir_45_66',
    tractateId: 'nazir',
    startDaf: 45,
    endDaf: 66,
    relevance: 'direct',
    title: l6(
      'Nazir — Lishkas HaNezirim, Shaving Beneath the Cauldron & Zeroa Waving',
      'נזיר — לשכת הנזירים, תגלחת תחת הדוד ותנופת הזרוע הבשלה',
      'נזיר — לשכת הנזירים, שערן אונטערן קעסל און תנופת הזרוע',
      'Nazir : chambre des Nazirim, rasage sous le chaudron et offrande',
      'Назир: палата назореев, бритьё под котлом и возношение плеча',
      'Nazir: cámara de los Nazirim, rasurado bajo el caldero y ofrenda',
    ),
    summary: l6(
      'At the southeast corner of Ezras Nashim, the Nazir cooks his Shelamim ram, places his shorn hair beneath the cauldron, and waves the cooked foreleg.',
      'בפינה הדרומית־מזרחית של עזרת נשים מבשל הנזיר את שלמיו, משליך שער ראשו תחת הדוד ומניף את הזרוע הבשלה.',
      'אין דרום־מזרח ווינקל פון עזרת נשים קאָכט דער נזיר זיין איל שלמים און לייגט זיינע האָר אונטערן קעסל.',
      'Dans l’angle sud-est du Parvis des femmes, le Nazir cuit son bélier de Chélamim et place ses cheveux sous le chaudron.',
      'В юго-восточной палате Женского двора назорей варит барана Шламим, бросает волосы под котёл и возносит плечо.',
      'En la esquina sureste del Atrio de las Mujeres, el Nazir cocina su carnero y coloca su cabello bajo el caldero.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'tiglachas_hanazir',
      stepId: 'nazir_hair_beneath_pot',
      sourceId: 'tiglachas_hanazir_rite',
      shittahKeys: [],
    },
  },
  {
    id: 'daf_sotah_2_23',
    tractateId: 'sotah',
    startDaf: 2,
    endDaf: 23,
    relevance: 'direct',
    title: l6(
      'Sotah Ch. 1–3 (2–23) — Sha’ar Nikanor, Kiyor Water & Sanctuary Earth',
      'סוטה פרקים א׳–ג׳ — שער ניקנור, מי הכיור ועפר המשכן',
      'סוטה פרקים א׳–ג׳ — שער ניקנור, מי הכיור און עפר המשכן',
      'Sota chap. 1–3 : porte de Nikanor, eau du Kiyor et terre du Sanctuaire',
      'Сота гл. 1–3: ворота Никанора, вода Кийора и земля Святилища',
      'Sotá caps. 1–3: puerta de Nikanor, agua del Kiyor y tierra sagrada',
    ),
    summary: l6(
      'Details Seder HaSotah at Sha’ar Nikanor using Kiyor water, marble-tile earth from the Heichal floor, and barley Minchas Kena’os.',
      'סדר הסוטה בשער ניקנור ממי הכיור, עפר תחת הטבלה בהיכל ומנחת השעורים להשבת שלום בית.',
      'סדר הסוטה ביים שער ניקנור מיט מי הכיור, ערד פון היכל און מנחת קנאות.',
      'Détaille le rituel de la Sota à Nikanor avec l’eau du Kiyor, la terre du Héikhal et l’offrande d’orge.',
      'Излагает обряд Соты у ворот Никанора с водой Кийора, землёй из-под плиты Хейхала и ячменным приношением.',
      'Detalla el ritual de Sotá en Nikanor con agua del Kiyor, tierra del Heijal y ofrenda de cebada.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      eventId: 'seder_hasotah',
      stepId: 'sotah_kiyor_and_earth',
      storyId: 'helene_golden_nivreshes',
      sourceId: 'seder_hasotah_rite',
      shittahKeys: [],
    },
  },
  {
    id: 'daf_sotah_32_41',
    tractateId: 'sotah',
    startDaf: 32,
    endDaf: 41,
    relevance: 'direct',
    title: l6(
      'Sotah Ch. 7 (32–41) — Birkas Kohanim on the Duchan & King’s Hakhel Reading',
      'סוטה פרק ז׳ (ל״ב–מ״א) — ברכת כהנים על הדוכן ומעמד הקהל (פרשת המלך)',
      'סוטה פרק ז׳ (ל״ב–מ״א) — ברכת כהנים אויפן דוכן און מעמד הקהל',
      'Sota chap. 7 (32–41) : Birkath Kohanim sur le Doukhan et Hakhel royal',
      'Сота гл. 7 (32–41): Биркат Коаним на Духане и царское чтение Акэль',
      'Sotá cap. 7 (32–41): Birkat Kohanim en el Duján y lectura real de Hakhel',
    ),
    summary: l6(
      'Details the Temple’s Birkas Kohanim on the Duchan with the Explicit Name and hands raised overhead (Sotah 38a–40a) and the King’s Hakhel Torah reading in Ezras Nashim (41a).',
      'מפרט את ברכת כהנים במקדש על הדוכן בשם המפורש ובנשיאת כפיים מעל הראש (סוטה ל״ח–מ׳) ומעמד הקהל של המלך אגריפס (מ״א ע״א).',
      'שילדערט ברכת כהנים אויפן דוכן אין מקדש מיטן שם המפורש (סוטה ל״ח–מ׳) און מעמד הקהל פון המלך אגריפס (מ״א ע״א).',
      'Détaille la Birkath Kohanim au Temple sur le Doukhan (38a–40a) ainsi que la lecture royale de Hakhel dans le Parvis des femmes (41a).',
      'Подробно описывает Биркат Коаним в Храме на Духане с воздетыми руками (38а–40а) и чтение Торы царём на собрании Акэль (41а).',
      'Detalla la Birkat Kohanim en el Templo sobre el Duján (38a–40a) y la lectura real de Hakhel en Ezrat Nashim (41a).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'hakhel',
      stepId: 'hakhel_king_reads',
      storyId: 'hakhel_king',
      sourceId: 'hakhel_bimah',
      shittahKeys: ['hakhelBimahLocation', 'birchasKohanimHeight'],
    },
  },
  {
    id: 'daf_sotah_24_49_related',
    tractateId: 'sotah',
    startDaf: 24,
    endDaf: 49,
    relevance: 'related',
    title: l6(
      'Sotah — Sanctuary Purity, Priest of War & Passing of the Temple Miracles',
      'סוטה — קדושת המקדש, משוח מלחמה וזכר ניסי בית המקדש',
      'סוטה — קדושת המקדש, משוח מלחמה און זכר פון די ניסים אין מקדש',
      'Sota : sainteté du Temple, prêtre oint et mémoire des miracles',
      'Сота: святость Храма, помазанный коэн и память о храмовых чудесах',
      'Sotá: santidad del Templo, sacerdote ungido y memoria de los milagros',
    ),
    summary: l6(
      'Includes the anointed war Kohen, Eglah Arufah, and the Mishnah’s moving lament over the cessation of the Urim VeTumim and Temple miracles (48a–49b).',
      'כולל פרשת משוח מלחמה, עגלה ערופה וקינת המשנה על ביטול האורים ותומים, השמיר וניסי המקדש (מ״ח–מ״ט).',
      'נעמט אַריין משוח מלחמה, עגלה ערופה און די משנה וועגן בטל ווערן פון אורים ותומים און די ניסים (מ״ח–מ״ט).',
      'Inclut le prêtre oint pour la guerre et la lamentation de la Michna sur la fin des Ourim véToummim et des miracles (48a–49b).',
      'Охватывает законы помазанного коэна и скорбь Мишны о прекращении Урим ве-Тумим и храмовых чудес (48а–49б).',
      'Incluye al sacerdote ungido y el lamento de la Mishná por el cese de los Urim veTumim y milagros del Templo (48a–49b).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      eventId: 'seder_hasotah',
      stepId: 'sotah_nikanor_stand',
      sourceId: 'seder_hasotah_rite',
      shittahKeys: [],
    },
  },
  {
    id: 'daf_sanhedrin_2_17',
    tractateId: 'sanhedrin',
    startDaf: 2,
    endDaf: 17,
    relevance: 'direct',
    title: l6(
      'Sanhedrin Ch. 1 (2–17) — The Great Court of 71 in Lishkas HaGazis & Three Batei Din',
      'סנהדרין פרק א׳ — סנהדרין גדולה בלשכת הגזית ושלושה בתי דין בהר הבית',
      'סנהדרין פרק א׳ — די סנהדרין גדולה אין לשכת הגזית און די דריי בתי דין',
      'Sanhédrin chap. 1 : la Cour suprême des 71 à la Lichkath HaGazith',
      'Сангедрин гл. 1: Великий суд из 71 мудреца в Лишкат а-Газит',
      'Sanedrín cap. 1: el Gran Tribunal de 71 en Lishkat HaGazit',
    ),
    summary: l6(
      'Seventy-one sages sit in a semicircle in the non-sacred half of Lishkas HaGazis, with courts of 23 at the Har HaBayis and Azarah gates.',
      'שבעים ואחד דיינים יושבים כחצי גורן עגולה בחצייה החול של לשכת הגזית, ושני בתי דין של כ״ג בפתח הר הבית והעזרה.',
      'איין־און־זיבעציג דיינים זיצן אין אַ האַלב־קרייז אין לשכת הגזית, מיט צוויי בתי דין פון כ״ג ביי די טויערן.',
      'Soixante et onze juges siègent en demi-cercle dans la Lichkath HaGazith, appuyés par deux cours de vingt-trois juges.',
      'Семьдесят один судья заседает полукругом в Лишкат а-Газит, а два суда по 23 судьи — у врат Храмовой горы и Азары.',
      'Setenta y un jueces sesionan en semicírculo en Lishkat HaGazit, junto con dos tribunales de veintitrés jueces.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      storyId: 'sanhedrin_gazis',
      eventId: 'sanhedrin_urim',
      stepId: 'sanhedrin_lineage',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: ['gazisPartitionSeating'],
    },
  },
  {
    id: 'daf_sanhedrin_86_89',
    tractateId: 'sanhedrin',
    startDaf: 86,
    endDaf: 89,
    relevance: 'direct',
    title: l6(
      'Sanhedrin 86–89 — Three Har HaBayis Courts & Supreme Rulings From Lishkas HaGazis',
      'סנהדרין פ״ו–פ״ט — שלושת בתי הדין בהר הבית והוראת לשכת הגזית',
      'סנהדרין פ״ו–פ״ט — די דריי בתי דין אויפן הר הבית און לשכת הגזית',
      'Sanhédrin 86–89 : les trois cours du Mont du Temple et la Lichkath HaGazith',
      'Сангедрин 86–89: три суда Храмовой горы и верховные решения Лишкат а-Газит',
      'Sanedrín 86–89: los tres tribunales del Monte y Lishkat HaGazit',
    ),
    summary: l6(
      'Sanhedrin 86b–88b maps the exact three-stage judicial ascent from the Har HaBayis gate to the Azarah gate to the Great Sanhedrin of 71 in Lishkas HaGazis.',
      'סנהדרין פ״ו–פ״ח מפרטות את עליית ההוראה מפתח הר הבית אל פתח העזרה ועד סנהדרין גדולה בלשכת הגזית.',
      'סנהדרין פ״ו–פ״ח באַשרייבט די דריי שטאַפּלען בתי דין אויפן הר הבית ביז לשכת הגזית.',
      'Sanhédrin 86b–88b trace l’ascension judiciaire des portes du Mont jusqu’au Grand Sanhédrin de la Lichkath HaGazith.',
      'Сангедрин 86б–88б описывает три ступени судов на Храмовой горе вплоть до Великого Сангедрина в Лишкат а-Газит.',
      'Sanedrín 86b–88b traza el ascenso judicial de las puertas del Monte hasta el Gran Sanedrín en Lishkat HaGazit.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      storyId: 'sanhedrin_gazis',
      eventId: 'sanhedrin_urim',
      stepId: 'sanhedrin_lineage',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: ['gazisPartitionSeating'],
    },
  },
  {
    id: 'daf_sanhedrin_18_85',
    tractateId: 'sanhedrin',
    startDaf: 18,
    endDaf: 85,
    relevance: 'related',
    title: l6(
      'Sanhedrin 18–85 — Kohen Gadol, King’s Torah Scroll & Judicial Procedure',
      'סנהדרין י״ח–פ״ה — דיני מלך וכהן גדול, ספר התורה וסדרי בית דין',
      'סנהדרין י״ח–פ״ה — דיני מלך, כהן גדול און סדרי סנהדרין',
      'Sanhédrin 18–85 : Kohen Gadol, Séfer Torah royal et procédure judiciaire',
      'Сангедрин 18–85: первосвященник, царский свиток и судопроизводство',
      'Sanedrín 18–85: Kohén Gadol, rollo real y procedimiento judicial',
    ),
    summary: l6(
      'Covers the laws of the Kohen Gadol and King (Ch. 2, including checking the King’s Torah against the Azarah scroll) and the judicial procedures anchored in Lishkas HaGazis.',
      'עוסק בדיני מלך וכהן גדול (פרק ב׳, כולל הגהת ספר המלך מספר העזרה) ובסדרי הדין היוצאים מלשכת הגזית.',
      'באַהאַנדלט דינים פון מלך און כהן גדול (פרק ב׳) און די סדרי בית דין פון לשכת הגזית.',
      'Traite du Kohen Gadol, du roi vérifiant son rouleau sur celui de la Azara (chap. 2) et de la procédure du Sanhédrin.',
      'Охватывает законы царя и первосвященника (гл. 2) и судебный порядок, исходящий из Лишкат а-Газит.',
      'Trata del Kohén Gadol, el rollo real cotejado con el de la Azará (cap. 2) y el procedimiento del Sanedrín.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      storyId: 'sanhedrin_gazis',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: ['gazisPartitionSeating'],
    },
  },
  {
    id: 'daf_horayos_2_14',
    tractateId: 'horayos',
    startDaf: 2,
    endDaf: 14,
    relevance: 'direct',
    title: l6(
      'Horayos — Par He’elem Davar, Anointed Kohen Gadol & Inner Chatas',
      'הוריות — פר העלם דבר של ציבור, כהן משיח וחטאות הפנימיות',
      'הוריות — פר העלם דבר, כהן משיח און די אינערליכע חטאות',
      'Horayoth : taureau d’erreur communautaire et Kohen Gadol oint',
      'Орайот: бык за ошибку общины, помазанный первосвященник и внутренний Хатат',
      'Horayot: toro por error comunitario y Kohén Gadol ungido',
    ),
    summary: l6(
      'When the Great Sanhedrin or Anointed Kohen Gadol errs in a ruling, an inner bull Chatas is sprinkled seven times toward the Paroches and on the Golden Altar.',
      'כאשר שוגגת הסנהדרין או כהן משיח בהוראה, מביאים פר חטאת פנימית שדמו מוזה שבע פעמים כנגד הפרוכת ועל מזבח הזהב.',
      'ווען די סנהדרין אָדער כהן משיח טועה אין אַן הוראה, ברענגט מען אַ פר חטאת פנימית צו דער פרוכת און גאָלדענעם מזבח.',
      'En cas d’erreur du Sanhédrin ou du Kohen Gadol oint, le sang du taureau Hatath est aspergé devant le Parokheth et l’Autel d’or.',
      'При ошибке Сангедрина или помазанного первосвященника кровью быка Хатат кропят семь раз перед завесой и на золотой жертвенник.',
      'Ante un error del Sanedrín o del Kohén Gadol ungido, la sangre del toro Jatat se asperja frente al Parójet y el Altar de oro.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'heichal',
      sequenceId: 'korban_chatas_pnimis',
      stageId: 'pnimis_2_heichal',
      eventId: 'kohen_gadol_investiture',
      stepId: 'kg_anointing',
      sourceId: 'korban_chatas_karnos',
      shittahKeys: ['incenseAltar'],
    },
  },
  {
    id: 'daf_shabbos_21_23',
    tractateId: 'shabbos',
    startDaf: 21,
    endDaf: 23,
    relevance: 'direct',
    title: l6(
      'Shabbos 21–23 — Chanukah Miracle of the Pure Cruse of Oil & Menorah',
      'שבת כ״א–כ״ג — נס פך השמן הטהור וחנוכת המנורה בימי החשמונאים',
      'שבת כ״א–כ״ג — נס פך השמן און חנוכת המנורה דורך די חשמונאים',
      'Chabbath 21–23 : miracle de la fiole d’huile et Ménorah de Hanouka',
      'Шаббат 21–23: чудо кувшина чистого масла и Менора Хануки',
      'Shabat 21–23: milagro de la vasija de aceite puro y Menorá de Janucá',
    ),
    summary: l6(
      'The Chashmonaim purify the Second Temple, discover one sealed cruse of pure olive oil, and kindle the Menorah for eight miraculous days.',
      'החשמונאים מטהרים את בית המקדש השני, מוצאים פך שמן אחד חתום בחותמו של כהן גדול ומדליקים את המנורה שמונה ימים.',
      'די חשמונאים רייניגן דעם צווייטן בית המקדש, געפינען איין פך שמן און צינדן אָן די מנורה אַכט טעג.',
      'Les Hasmonéens purifient le Second Temple, trouvent une fiole d’huile scellée et allument la Ménorah huit jours durant.',
      'Хасмонеи очищают Второй Храм, находят один запечатанный кувшин масла и зажигают Менору на восемь чудесных дней.',
      'Los Jashmonaim purifican el Segundo Templo, hallan una vasija sellada de aceite puro y encienden la Menorá ocho días.',
    ),
    action: {
      era: 'bayis_sheni_ezra',
      cameraPreset: 'menorah',
      eventId: 'chanukah_kislev',
      stepId: 'chanukah_menorah_miracle',
      storyId: 'chanukah_menorah',
      keliId: 'menorah',
      sourceId: 'ezra_hasmonean_menorah',
      shittahKeys: ['menorahEmergency'],
    },
  },
  {
    id: 'daf_shabbos_96_99',
    tractateId: 'shabbos',
    startDaf: 96,
    endDaf: 99,
    relevance: 'direct',
    title: l6(
      'Shabbos 96–99 — Mishkan Boards, Silver Sockets & Covered Wagons',
      'שבת צ״ו–צ״ט — קרשי המשכן, אדני הכסף ועגלות הנשיאים',
      'שבת צ״ו–צ״ט — קרשי המשכן, אדני הכסף און די עגלות הנשיאים',
      'Chabbath 96–99 : planches du Michkan, socles d’argent et chariots',
      'Шаббат 96–99: брусья Мишкана, серебряные подножия и повозки',
      'Shabat 96–99: tablas del Mishkán, basas de plata y carros',
    ),
    summary: l6(
      'Shabbos 98a–99a details the 48 gold-clad acacia Kerashim (uniform vs. tapered), 96 silver sockets, middle bar, and the Levi’im’s wagons.',
      'שבת צ״ח–צ״ט מפרטות את מ״ח קרשי השטים, צ״ו אדני הכסף, הבריח התיכון והעגלות שבהן נשאו הלויים את המשכן.',
      'שבת צ״ח–צ״ט שילדערט די מ״ח קרשים, צ״ו אדני הכסף, דעם בריח התיכון און די וועגענער פון די לויים.',
      'Chabbath 98a–99a décrit les 48 planches d’acacia dorées, les 96 socles d’argent, la barre centrale et les chariots.',
      'Шаббат 98а–99а описывает 48 позолоченных брусьев акации, 96 серебряных подножий и повозки левитов.',
      'Shabat 98a–99a detalla las 48 tablas de acacia doradas, 96 basas de plata, la barra central y los carros.',
    ),
    action: {
      era: 'mishkan',
      cameraPreset: 'heichal',
      storyId: 'mishkan_betzalel',
      sourceId: 'mishkan_kerashim_coverings',
      shittahKeys: ['mishkanKerashim', 'mishkanRoof'],
    },
  },
  {
    id: 'daf_berachos_54_63',
    tractateId: 'berachos',
    startDaf: 54,
    endDaf: 63,
    relevance: 'direct',
    title: l6(
      'Berachos Ch. 9 (54–63) — Mora Mikdash & Reverence on Har HaBayis',
      'ברכות פרק ט׳ — מורא מקדש והכניסה להר הבית ביראה ובלא נעליים',
      'ברכות פרק ט׳ — מורא מקדש און אַריינגיין אויפן הר הבית אָן שיך',
      'Berakhoth chap. 9 : révérence du Sanctuaire (Mora Mikdach)',
      'Брахот гл. 9: трепет перед Святилищем (Мора Микдаш)',
      'Berajot cap. 9: reverencia al Santuario (Morá Mikdash)',
    ),
    summary: l6(
      'Berachos 54a and 61b–62b teach the laws of entering Har HaBayis barefoot, without staff, pouch, or shortcut, in awe of the Shechinah.',
      'ברכות נ״ד ע״א וס״א–ס״ב קובעות את דיני מורא מקדש: אין נכנסים להר הבית במקלו, במנעלו, באפונדתו ובקפנדריא.',
      'ברכות נ״ד ע״א און ס״ב שטעלן פעסט די דינים פון מורא מקדש: ניט אַריינגיין אויפן הר הבית מיט שיך אָדער שטעקן.',
      'Berakhoth 54a et 62b enseignent l’entrée pieds nus sur le Mont du Temple, sans bâton, sacoche ni raccourci.',
      'Брахот 54а и 62б устанавливают законы трепета: не входить на Храмовую гору в обуви, с посохом или сокращая путь.',
      'Berajot 54a y 62b enseñan entrar descalzo al Monte del Templo, sin bastón, bolsa ni tomarlo como atajo.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'mount',
      sourceId: 'mora_mikdash_laws',
      shittahKeys: ['harHaBayisScale'],
    },
  },
  {
    id: 'daf_makkos_2_24',
    tractateId: 'makkos',
    startDaf: 2,
    endDaf: 24,
    relevance: 'contextual',
    title: l6(
      'Makkos — Sanhedrin Courts, Kohen Gadol & Rabbi Akiva’s Third Temple Promise',
      'מכות — ערי מקלט במות הכהן הגדול ושחוקו של רבי עקיבא בהר הבית',
      'מכות — ערי מקלט ביים כהן גדול און רבי עקיבאס געלעכטער אויפן הר הבית',
      'Makkoth : villes de refuge, Kohen Gadol et promesse de Rabbi Akiva',
      'Макот: города-убежища, первосвященник и смех рабби Акивы',
      'Makot: ciudades de refugio, Kohén Gadol y la risa de Rabí Akiva',
    ),
    summary: l6(
      'Makkos links the exile of the accidental slayer to the Kohen Gadol’s lifetime and concludes (24b) with Rabbi Akiva laughing at Mount Moriah in certainty of the Third Temple.',
      'מסכת מכות קושרת את ערי המקלט לחיי הכהן הגדול וחותמת (כ״ד ע״ב) בשחוקו של רבי עקיבא בהבטחת בניין הבית השלישי.',
      'מסכת מכות ענדיגט זיך (כ״ד ע״ב) מיט רבי עקיבאס פריידיגער הבטחה וועגן דעם בנין בית שלישי אויפן הר הבית.',
      'Makkoth s’achève (24b) sur le rire confiant de Rabbi Akiva au Mont Moriah devant la promesse du Troisième Temple.',
      'Макот связывает города-убежища с жизнью первосвященника и завершается (24б) уверенностью рабби Акивы в Третьем Храме.',
      'Makot vincula las ciudades de refugio al Kohén Gadol y concluye (24b) con la certeza de Rabí Akiva en el Tercer Templo.',
    ),
    action: {
      era: 'bayis_shlishi',
      cameraPreset: 'mount',
      storyId: 'rabbi_akiva_promise',
      sourceId: 'har_habayis',
      shittahKeys: ['masterLayout'],
    },
  },
  {
    id: 'daf_niddah_2_73',
    tractateId: 'niddah',
    startDaf: 2,
    endDaf: 73,
    relevance: 'contextual',
    title: l6(
      'Niddah — Ritual Purity Thresholds & Entry Boundaries of the Sanctuary',
      'נדה — גבולות הטהרה והכניסה למחנה שכינה ולחיל המקדש',
      'נדה — גרענעצן פון טהרה און אַריינגיין אין הר הבית און עזרה',
      'Nidda : seuils de pureté rituelle et limites d’accès au Sanctuaire',
      'Нида: границы ритуальной чистоты и входа в Святилище',
      'Nidá: umbrales de pureza ritual y límites de acceso al Santuario',
    ),
    summary: l6(
      'Niddah’s purity laws govern entry into Har HaBayis, the Chel, and the Azarah, culminating the 2,711-daf cycle on Niddah 73.',
      'הלכות טהרה שבמסכת נדה מגדירות את גבולות הכניסה להר הבית, לחיל ולעזרה וחותמות את מחזור הדף היומי.',
      'די הלכות טהרה פון מסכת נדה באַשטימען די גרענעצן אויפן הר הבית און פאַרענדיגן דעם גאַנצן ש״ס.',
      'Les lois de pureté de Nidda régissent l’accès aux parvis du Temple et concluent le cycle des 2 711 pages.',
      'Законы чистоты трактата Нида определяют границы входа в Храм и завершают цикл из 2 711 листов.',
      'Las leyes de pureza de Nidá rigen el acceso a los atrios del Templo y culminan el ciclo de 2.711 páginas.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      sourceId: 'sheni_soreg_chel',
      shittahKeys: ['outerCourt', 'chelGeometry'],
    },
  },
];

function resolveDafYomiHighlight(
  tractateId: BavliTractateId,
  daf: number,
  citation: LocalizedText,
): DailyLearningHighlight | null {
  let best: DafYomiHighlightRule | null = null;
  for (const rule of DAF_YOMI_HIGHLIGHT_RULES) {
    if (rule.tractateId === tractateId && daf >= rule.startDaf && daf <= rule.endDaf) {
      if (!best || RELEVANCE_ORDER[rule.relevance] < RELEVANCE_ORDER[best.relevance]) {
        best = rule;
        if (best.relevance === 'direct') break;
      }
    }
  }
  if (!best) return null;
  return {
    id: best.id,
    track: 'daf_yomi',
    citation,
    title: best.title,
    summary: best.summary,
    relevance: best.relevance,
    action: best.action,
  };
}

// ---------------------------------------------------------------------------
// Beis HaMikdash 3D Deep-Link Registry — Tracks 2 & 3: Daily Rambam
// ---------------------------------------------------------------------------

export interface RambamHighlightRule {
  readonly id: string;
  readonly hilchosId: RambamHilchosId;
  readonly startChapter: number;
  readonly endChapter: number;
  readonly relevance: HighlightRelevance;
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  readonly action: DailyLearningAction;
}

export const RAMBAM_HIGHLIGHT_RULES: readonly RambamHighlightRule[] = [
  // === SEFER AVODAH (100% of all 9 Hilchos) ===
  {
    id: 'rambam_bhb_1',
    hilchosId: 'beis_habechirah',
    startChapter: 1,
    endChapter: 1,
    relevance: 'direct',
    title: l6(
      'Beis HaBechirah Ch. 1 — Mitzvah to Build the Sanctuary & Its Vessels',
      'בית הבחירה פרק א׳ — מצוות בניין בית המקדש וכליו הקדושים',
      'בית הבחירה פרק א׳ — מצוות עשה צו בויען דעם בית המקדש',
      'Beith HaBé’hira chap. 1 : commandement de bâtir le Sanctuaire',
      'Бейт а-Бхира гл. 1: заповедь построить Храм и его сосуды',
      'Beit HaBejirá cap. 1: precepto de construir el Santuario y sus vasos',
    ),
    summary: l6(
      'Rambam opens Sefer Avodah with the positive commandment to build a House for Hashem from whole stones dressed off-site (1:8), sacred gold, and its essential vessels (reserving the iron ban for the Altar and ramp, 1:15).',
      'הרמב״ם פותח את ספר עבודה במצוות עשה לבנות בית לה׳ מאבנים שלמות שסותתו בחוץ (א׳, ח׳), מזהב טהור ועם כליו העיקריים (ואיסור הברזל נוהג במזבח ובכבש, א׳, ט״ו).',
      'דער רמב״ם הייבט אָן ספר עבודה מיט דער מצוה צו בויען אַ בית לה׳ פון שלמותדיגע שטיינער (א׳, ח׳) און זיינע כלים (איסור ברזל איז ביים מזבח און כבש, א׳, ט״ו).',
      'Rambam ouvre le Séfer Avoda par la mitsva de bâtir la Maison d’Hachem en pierres entières taillées hors site (1:8), avec ses ustensiles essentiels (le fer étant interdit pour l’Autel et la rampe, 1:15).',
      'Рамбам открывает Сефер Авода заповедью построить Дом Вс-вышнему из цельных камней, обтёсанных вне Храма (1:8), с главными сосудами (запрет железа относится к Жертвеннику и пандусу, 1:15).',
      'Rambam abre Sefer Avodá con el precepto de edificar la Casa de Hashem con piedras enteras labradas fuera del recinto (1:8) y sus vasos esenciales (prohibiéndose el hierro en el Altar y la rampa, 1:15).',
    ),
    action: {
      era: 'bayis_shlishi',
      cameraPreset: 'mount',
      sourceId: 'building_mikdash_laws',
      shittahKeys: ['masterLayout', 'harHaBayisScale'],
    },
  },
  {
    id: 'rambam_bhb_2',
    hilchosId: 'beis_habechirah',
    startChapter: 2,
    endChapter: 2,
    relevance: 'direct',
    title: l6(
      'Beis HaBechirah Ch. 2 — Immutable Altar Site, 32×32 Dimensions & Kevesh',
      'בית הבחירה פרק ב׳ — מקום המזבח המכוון, מידותיו והכבש',
      'בית הבחירה פרק ב׳ — דער גענויער אָרט פונעם מזבח און זיינע מידות',
      'Beith HaBé’hira chap. 2 : site immuable de l’Autel 32×32 et rampe',
      'Бейт а-Бхира гл. 2: точное место Жертвенника 32×32 и пандус',
      'Beit HaBejirá cap. 2: sitio inmutable del Altar 32×32 y rampa',
    ),
    summary: l6(
      'The Altar stands at the exact spot of Adam, Noach, and the Akeidah — 32×32 amos at its Yesod, with a 32-amah southern ramp and Shitin drains.',
      'מקום המזבח מכוון ביותר במקום עקידת יצחק — ל״ב על ל״ב אמה ביסודו, כבש מדרום ושיתין לנסכים.',
      'דער מקום המזבח איז דער גענויער אָרט פון עקידת יצחק — ל״ב אויף ל״ב אמות מיטן דרומדיגן כבש.',
      'L’Autel s’élève au lieu exact de la ligature d’Isaac, mesurant 32×32 coudées avec sa rampe sud et les Chitin.',
      'Жертвенник стоит точно на месте Акеды, 32×32 амы в основании, с южным пандусом и подземными каналами Шитин.',
      'El Altar se alza en el lugar exacto de la Akedá, de 32×32 amot con su rampa sur y conductos Shitin.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      keliId: 'mizbeach_haolah',
      sourceId: 'mizbeach_haolah',
      shittahKeys: ['altarYesod', 'outerAltarHeight', 'keveshDirection'],
    },
  },
  {
    id: 'rambam_bhb_3',
    hilchosId: 'beis_habechirah',
    startChapter: 3,
    endChapter: 3,
    relevance: 'direct',
    title: l6(
      'Beis HaBechirah Ch. 3 — Menorah, Shulchan, Golden Altar & Kiyor',
      'בית הבחירה פרק ג׳ — המנורה, השולחן, מזבח הזהב והכיור',
      'בית הבחירה פרק ג׳ — די מנורה, שולחן, מזבח הזהב און כיור',
      'Beith HaBé’hira chap. 3 : Ménorah, Choul’han, Autel d’or et Kiyor',
      'Бейт а-Бхира гл. 3: Менора, Шулхан, Золотой жертвенник и Кийор',
      'Beit HaBejirá cap. 3: Menorá, Shulján, Altar de oro y Kiyor',
    ),
    summary: l6(
      'Rambam specifies the straight-branched golden Menorah with inverted goblets, the north-placed Shulchan, the Golden Altar, and the 12-spigot Kiyor.',
      'הרמב״ם מפרט את מנורת הזהב בעלת הקנים הישרים והגביעים ההפוכים, השולחן בצפון, מזבח הקטורת והכיור.',
      'דער רמב״ם שילדערט די גלייך־געצווייגטע מנורה, דעם שולחן אין צפון, דעם גאָלדענעם מזבח און כיור.',
      'Rambam décrit la Ménorah aux branches droites, le Choul’han au nord, l’Autel d’or et le Kiyor à douze robinets.',
      'Рамбам описывает прямоветвистую Менору, Шулхан на севере, Золотой жертвенник и Кийор с двенадцатью кранами.',
      'Rambam detalla la Menorá de brazos rectos, el Shulján al norte, el Altar de oro y el Kiyor de doce grifos.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'menorah',
      keliId: 'menorah',
      sourceId: 'menorah',
      shittahKeys: ['menorahBranches', 'menorahGoblets', 'vesselOrientation'],
    },
  },
  {
    id: 'rambam_bhb_4',
    hilchosId: 'beis_habechirah',
    startChapter: 4,
    endChapter: 4,
    relevance: 'direct',
    title: l6(
      'Beis HaBechirah Ch. 4 — Heichal, Even HaShtiyah (West), Amah Traksin & Nested Taim',
      'בית הבחירה פרק ד׳ — ההיכל, אבן השתייה במערב, אמה טרקסין והתאים',
      'בית הבחירה פרק ד׳ — היכל, אבן השתייה אין מערב, אמה טרקסין און תאים',
      'Beith HaBé’hira chap. 4 : Héikhal, Éven HaChtiya à l’ouest et cellules',
      'Бейт а-Бхира гл. 4: Хейхал, Эвен а-Штия на западе и боковые камеры',
      'Beit HaBejirá cap. 4: Heijal, Even HaShtiyá al oeste y cámaras',
    ),
    summary: l6(
      'Features Rambam’s distinctive architectural readings: Even HaShtiyah at the west of the Devir, double Parochos, and nested concentric Taim chambers.',
      'מכיל את שיטות הרמב״ם הייחודיות: אבן השתייה במערב קודש הקודשים, אמה טרקסין ותאים מוקפים זה בתוך זה.',
      'די באַזונדערע שיטות פונעם רמב״ם: אבן השתייה אין מערב פון קודש הקודשים, אמה טרקסין און די תאים.',
      'Inclut les avis propres au Rambam : Éven HaChtiya à l’ouest du Dévir, double rideau et cellules concentriques.',
      'Содержит особые мнения Рамбама: Эвен а-Штия на западе Двира, двойная завеса и вложенные камеры Таим.',
      'Recoge las opiniones propias del Rambam: Even HaShtiyá al oeste del Devir, doble velo y cámaras anidadas.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'ark',
      sourceId: 'even_hashtiyah_west',
      shittahKeys: ['evenHashtiyah', 'taimPlan', 'lionFootprint'],
    },
  },
  {
    id: 'rambam_bhb_5',
    hilchosId: 'beis_habechirah',
    startChapter: 5,
    endChapter: 5,
    relevance: 'direct',
    title: l6(
      'Beis HaBechirah Ch. 5 — 500×500 Mount, Soreg, Ezras Nashim & Azarah Chambers',
      'בית הבחירה פרק ה׳ — הר הבית, הסורג, עזרת נשים ושש לשכות העזרה',
      'בית הבחירה פרק ה׳ — הר הבית, סורג, עזרת נשים און די לשכות אין עזרה',
      'Beith HaBé’hira chap. 5 : Mont du Temple, Soreg et chambres de la Azara',
      'Бейт а-Бхира гл. 5: Храмовая гора, Сорег и палаты Азары',
      'Beit HaBejirá cap. 5: Monte del Templo, Soreg y cámaras de la Azará',
    ),
    summary: l6(
      'Rambam’s complete outer-to-inner plan of the 500×500 Har HaBayis, Ezras Nashim, Nikanor steps, and his ordering of the six Azarah chambers.',
      'תוכנית הרמב״ם המלאה מהר הבית ועזרת נשים ועד קפ״ז על קל״ה אמות העזרה וסידור שש לשכותיה.',
      'דעם רמב״מס גאַנצער פּלאַן פון הר הבית, עזרת נשים און זיין סדר פון די זעקס לשכות אין עזרה.',
      'Le plan complet du Rambam depuis le Mont du Temple et le Parvis des femmes jusqu’aux six chambres de la Azara.',
      'Полный план Рамбама от Храмовой горы и Женского двора до шести палат Азары.',
      'El plano completo del Rambam desde el Monte del Templo y el Atrio de las Mujeres hasta las seis cámaras.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      sourceId: 'sheni_azarah_six_chambers',
      shittahKeys: ['sheniChambersOrder', 'chelGeometry'],
    },
  },
  {
    id: 'rambam_bhb_6',
    hilchosId: 'beis_habechirah',
    startChapter: 6,
    endChapter: 6,
    relevance: 'direct',
    title: l6(
      'Beis HaBechirah Ch. 6 — Expanding Jerusalem & Eternal Kedushah Rishonah',
      'בית הבחירה פרק ו׳ — תוספת על העיר והעזרות וקדושה ראשונה לעתיד לבוא',
      'בית הבחירה פרק ו׳ — תוספת אויף ירושלים און קדושה ראשונה אויף אייביג',
      'Beith HaBé’hira chap. 6 : extension de Jérusalem et sainteté éternelle',
      'Бейт а-Бхира гл. 6: расширение Иерусалима и вечная святость',
      'Beit HaBejirá cap. 6: expansión de Jerusalén y santidad eterna',
    ),
    summary: l6(
      'Adding to Jerusalem or the Azarah requires King, Prophet, Urim VeTumim, Sanhedrin of 71, and two Todah loaves; Shlomo’s consecration endures forever.',
      'אין מוסיפים על העיר והעזרות אלא במלך, נביא, אורים ותומים וסנהדרין של ע״א, וקדושת שלמה קידשה לשעתה ולעתיד לבוא.',
      'צוצולייגן אויף ירושלים דאַרף מען מלך, נביא, אורים ותומים און סנהדרין, און שלמה המלכס קדושה בלייבט אויף אייביג.',
      'Agrandir Jérusalem exige roi, prophète, Ourim véToummim et Sanhédrin ; la sainteté du Sanctuaire demeure éternelle.',
      'Расширение Иерусалима требует царя, пророка, Урим ве-Тумим и Сангедрина; святость Храма остаётся навеки.',
      'Ampliar Jerusalén exige rey, profeta, Urim veTumim y Sanedrín; la consagración de Shlomó perdura para siempre.',
    ),
    action: {
      era: 'bayis_rishon',
      cameraPreset: 'mount',
      storyId: 'jerusalem_expansion',
      sourceId: 'kedushah_rishonah_eternal',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_bhb_7',
    hilchosId: 'beis_habechirah',
    startChapter: 7,
    endChapter: 7,
    relevance: 'direct',
    title: l6(
      'Beis HaBechirah Ch. 7 — Mora Mikdash, Lo Ta’asun Iti (7:10) & Ten Grades of Kedushah',
      'בית הבחירה פרק ז׳ — מורא מקדש, איסור תבנית המקדש (ז׳, י׳) ועשר קדושות',
      'בית הבחירה פרק ז׳ — מורא מקדש, איסור תבנית המקדש (ז׳, י׳) און צען קדושות',
      'Beith HaBé’hira chap. 7 : révérence du Temple, unicité de ses formes (7:10) et dix degrés',
      'Бейт а-Бхира гл. 7: трепет перед Храмом, запрет копирования форм (7:10) и десять ступеней',
      'Beit HaBejirá cap. 7: reverencia, prohibición de réplicas (7:10) y diez grados de santidad',
    ),
    summary: l6(
      'Codifies Mora Mikdash, the ban on replicating the Sanctuary or its seven-branched Menorah (7:10), and the ten concentric zones of holiness ascending to Kodesh HaKodashim.',
      'מבאר את מצוות מורא מקדש, איסור עשיית תבנית ההיכל והמנורה (ז׳, י׳) ועשר קדושות העולות מארץ ישראל עד קודש הקודשים.',
      'דינים פון מורא מקדש, דער איסור צו מאַכן אַ תבנית פונעם היכל און מנורה (ז׳, י׳) און די צען מדרגות פון קדושה.',
      'Codifie la révérence du Temple, l’interdiction d’en reproduire les formes ou la Ménorah (7:10) et les dix degrés de sainteté.',
      'Излагает трепет перед Храмом, запрет воспроизводить Хейхал и семисвечную Менору (7:10) и десять ступеней святости.',
      'Codifica la reverencia al Templo, la prohibición de replicar el Santuario o la Menorá (7:10) y los diez grados de santidad.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'mount',
      sourceId: 'mora_mikdash_laws',
      shittahKeys: ['kedushahGradesUlamAltar'],
    },
  },
  {
    id: 'rambam_bhb_8',
    hilchosId: 'beis_habechirah',
    startChapter: 8,
    endChapter: 8,
    relevance: 'direct',
    title: l6(
      'Beis HaBechirah Ch. 8 — Twenty-Four Night Watch Posts & Ish Har HaBayis',
      'בית הבחירה פרק ח׳ — מצוות השמירה בכ״ד מקומות ואיש הר הבית',
      'בית הבחירה פרק ח׳ — מצוות שמירת המקדש אין כ״ד ערטער',
      'Beith HaBé’hira chap. 8 : les 24 postes de garde nocturnes',
      'Бейт а-Бхира гл. 8: двадцать четыре поста ночной стражи',
      'Beit HaBejirá cap. 8: los veinticuatro puestos de guardia nocturna',
    ),
    summary: l6(
      'Guarding the Sanctuary is a mitzvah of honor: Kohanim watch at 3 sites — two upper chambers (Beis Avtinas and Beis HaNitzotz) and vaulted Beis HaMoked (8:5) — and Levi’im at 21 posts while the Ish Har HaBayis makes torchlit rounds.',
      'שמירת המקדש היא לכבודו ותפארתו: הכהנים בשלושה מקומות — שתי עליות (בית אבטינס ובית הניצוץ) ובית המוקד (ח׳, ה׳) — והלויים בעשרים ואחד ואיש הר הבית מחזר באבוקות.',
      'שמירת המקדש איז פאַר כבוד: כהנים אין דריי פּלעצער — צוויי עליות (בית אבטינס און בית הניצוץ) און בית המוקד (ח׳, ה׳) — לויים אין כ״א און איש הר הבית גייט אַרום מיט אבוקות.',
      'La garde nocturne honore le Sanctuaire : trois postes de Kohanim — deux chambres hautes (Beith Avtinas et Beith HaNitsots) et le Beith HaMoked (8:5) — vingt et un de Léviim et la ronde aux flambeaux.',
      'Охрана Храма — заповедь почёта: три поста коэнов — две верхние палаты (Бейт Автинас и Бейт а-Ницоц) и Бейт а-Мокед (8:5), — 21 пост левитов и обход с факелами.',
      'La guardia nocturna honra al Santuario: tres puestos de Kohanim — dos cámaras superiores (Beit Avtinás y Beit HaNitzotz) y Beit HaMoked (8:5) — veintiuno de Leviim y ronda con antorchas.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      eventId: 'rosh_chodesh',
      stepId: 'rc_night_watch',
      sourceId: 'avodah_guards',
      shittahKeys: ['beisHaMokedRoof'],
    },
  },
  {
    id: 'rambam_klei_1_2',
    hilchosId: 'klei_hamikdash',
    startChapter: 1,
    endChapter: 2,
    relevance: 'direct',
    title: l6(
      'Klei HaMikdash Ch. 1–2 — Shemen HaMishchah, Eleven Ketores Spices & 93 Vessels',
      'כלי המקדש פרקים א׳–ב׳ — שמן המשחה, פיטום הקטורת וכלי השרת',
      'כלי המקדש פרקים א׳–ב׳ — שמן המשחה, פיטום הקטורת און כלי שרת',
      'Kléi HaMikdach chap. 1–2 : huile d’onction, encens et ustensiles',
      'Клей а-Микдаш гл. 1–2: елей помазания, Кеторет и 93 сосуда',
      'Klei HaMikdash caps. 1–2: aceite de unción, Ketóret y 93 vasos',
    ),
    summary: l6(
      'Compounding the anointing oil and eleven Ketores spices, plus the sanctity of the 93 daily gold and silver service vessels.',
      'מעשה שמן המשחה ופיטום אחד עשר סממני הקטורת, וקדושת תשעים ושלושה כלי השרת מזהב ומכסף.',
      'די הלכות פון שמן המשחה, די עלף סממני הקטורת און די צ״ג גאָלדענע און זילבערנע כלי שרת.',
      'Préparation de l’huile d’onction, des onze aromates de l’encens et des quatre-vingt-treize ustensiles sacrés.',
      'Приготовление елея помазания, одиннадцати специй Кеторет и святость 93 золотых и серебряных сосудов.',
      'Elaboración del aceite de unción, las once especias del Ketóret y los noventa y tres utensilios sagrados.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'incense',
      keliId: 'shemen_hamishchah',
      eventId: 'sacred_craftsmen',
      stepId: 'crafts_spices',
      sourceId: 'klei_shareis_ketores_aron',
      shittahKeys: ['incenseAltar'],
    },
  },
  {
    id: 'rambam_klei_3_4',
    hilchosId: 'klei_hamikdash',
    startChapter: 3,
    endChapter: 4,
    relevance: 'direct',
    title: l6(
      'Klei HaMikdash Ch. 3–4 — Levitical Choir, Gatekeepers & 24 Priestly Mishmaros',
      'כלי המקדש פרקים ג׳–ד׳ — שיר הלויים, השוערים וכ״ד משמרות הכהונה',
      'כלי המקדש פרקים ג׳–ד׳ — שיר הלויים, שוערים און כ״ד משמרות כהונה',
      'Kléi HaMikdach chap. 3–4 : chant des Léviim, portiers et 24 gardes',
      'Клей а-Микдаш гл. 3–4: пение левитов, привратники и 24 череды коэнов',
      'Klei HaMikdash caps. 3–4: coro de Leviim, porteros y 24 turnos sacerdotales',
    ),
    summary: l6(
      'Organizes the Levi’im’s five-year vocal and instrumental training, gatekeeping divisions, and the weekly rotation of the 24 priestly Mishmaros and Batei Av.',
      'חמש שנות לימוד הלויים לשיר ולכלי נגינה, משמרות השוערים וסדר עשרים וארבע משמרות הכהונה ובתי האב.',
      'פינף יאָר הכנה פון די לויים צום שיר, שוערים און די כ״ד וואָכנטליכע משמרות כהונה.',
      'Formation des Léviim au chant et aux instruments, service des portiers et rotation hebdomadaire des vingt-quatre gardes sacerdotales.',
      'Пятилетняя подготовка левитов к пению, служба привратников и еженедельная смена 24 черед коэнов.',
      'Formación de los Leviim para el canto, servicio de porteros y rotación semanal de los 24 turnos sacerdotales.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      keliId: 'chatzotzros_instruments',
      sourceId: 'mishmaros_hierarchy',
      shittahKeys: ['ikkarShirahFocus', 'kinnorStringsEra'],
    },
  },
  {
    id: 'rambam_klei_5_6',
    hilchosId: 'klei_hamikdash',
    startChapter: 5,
    endChapter: 6,
    relevance: 'direct',
    title: l6(
      'Klei HaMikdash Ch. 5–6 — Kohen Gadol Honor & Conduct and the 24 Ma’amados',
      'כלי המקדש פרקים ה׳–ו׳ — כבוד הכהן הגדול, הנהגתו ועשרים וארבעה מעמדות',
      'כלי המקדש פרקים ה׳–ו׳ — כבוד כהן גדול, זיין הנהגה און די כ״ד מעמדות',
      'Kléi HaMikdach chap. 5–6 : honneur du Kohen Gadol et les 24 Ma’amadoth',
      'Клей а-Микдаш гл. 5–6: почёт первосвященника и 24 делегации Маамадот',
      'Klei HaMikdash caps. 5–6: honor del Kohén Gadol y las 24 delegaciones Maamadot',
    ),
    summary: l6(
      'Codifies the Kohen Gadol’s exalted honor, sanctity, and precedence in every Avodah (Ch. 5), alongside the 24 lay Ma’amados who stood by the daily communal offerings (Ch. 6).',
      'מפרט את גדולת הכהן הגדול, הנהגתו וקדימתו בכל עבודה (פרק ה׳), לצד עשרים וארבעה מעמדות ישראל העומדים על קרבן הציבור (פרק ו׳).',
      'שילדערט דעם כבוד און הנהגה פונעם כהן גדול (פרק ה׳), צוזאַמען מיט די כ״ד מעמדות ישראל ביים קרבן ציבור (פרק ו׳).',
      'Codifie l’honneur, la conduite et la préséance du Kohen Gadol (chap. 5), ainsi que les 24 Ma’amadoth assistant aux offrandes communautaires (chap. 6).',
      'Излагает почёт, особый порядок и первенство первосвященника в служении (гл. 5), а также 24 делегации Маамадот при общественных жертвоприношениях (гл. 6).',
      'Codifica el honor, conducta y precedencia del Kohén Gadol (cap. 5), junto con las 24 delegaciones Maamadot presentes en las ofrendas comunitarias (cap. 6).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'heichal',
      sourceId: 'kohen_gadol_special_laws',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_klei_7',
    hilchosId: 'klei_hamikdash',
    startChapter: 7,
    endChapter: 7,
    relevance: 'direct',
    title: l6(
      'Klei HaMikdash Ch. 7 — The Fifteen Permanent Memunim & Temple Administration',
      'כלי המקדש פרק ז׳ — חמישה עשר הממונים (ז׳, א׳), הסגן והגזברים',
      'כלי המקדש פרק ז׳ — די ט״ו ממונים (ז׳, א׳), דער סגן און גזברים',
      'Kléi HaMikdach chap. 7 : les quinze officiers Memounim (7:1) et l’administration',
      'Клей а-Микдаш гл. 7: пятнадцать распорядителей Мемуним (7:1) и казначеи',
      'Klei HaMikdash cap. 7: los quince oficiales Memunim (7:1) y administración',
    ),
    summary: l6(
      'Lists the 15 permanent Temple officers (7:1) — over lots, seals, libations, incense, curtains, and music — alongside the Segan, Katholikin, Amarkalin, and Gizbarin.',
      'מונה את חמישה עשר הממונים הקבועים במקדש (ז׳, א׳) — על הפייסות, החותמות, הנסכים, הקטורת והשיר — לצד הסגן, הקתוליקין והגזברים.',
      'ציילט אויס די ט״ו שטענדיגע ממונים אין מקדש (ז׳, א׳) צוזאַמען מיטן סגן, קתוליקין, אמרכלין און גזברים.',
      'Énumère les quinze officiers permanents du Temple (7:1) — tirages au sort, sceaux, libations, encens et chant — aux côtés du Ségan et des trésoriers.',
      'Перечисляет пятнадцать постоянных храмовых распорядителей (7:1) — по жребиям, печатям, возлияниям, благовониям и пению — наряду с Сеганом и казначеями.',
      'Enumera los quince oficiales permanentes del Templo (7:1) — sorteos, sellos, libaciones, incienso y canto — junto con el Segán y los tesoreros.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      sourceId: 'fifteen_memunim',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_klei_8_10',
    hilchosId: 'klei_hamikdash',
    startChapter: 8,
    endChapter: 10,
    relevance: 'direct',
    title: l6(
      'Klei HaMikdash Ch. 8–10 — Bigdei Kehunah, Choshen, Meil Bells & Urim VeTumim',
      'כלי המקדש פרקים ח׳–י׳ — בגדי כהונה, החושן, פעמוני המעיל ואורים ותומים',
      'כלי המקדש פרקים ח׳–י׳ — בגדי כהונה, חושן, מעיל און אורים ותומים',
      'Kléi HaMikdach chap. 8–10 : habits sacerdotaux, Hochen et Ourim véToummim',
      'Клей а-Микдаш гл. 8–10: облачения коэнов, Хошен, колокольчики и Урим ве-Тумим',
      'Klei HaMikdash caps. 8–10: vestiduras sacerdotales, Joshen y Urim veTumim',
    ),
    summary: l6(
      'Exact construction of the four white Kohen Hedyot garments and eight golden Kohen Gadol vestments — including 72 Meil bells and birth-order Choshen stones.',
      'מעשה ארבעת בגדי כהן הדיוט ושמונה בגדי כהן גדול — כולל שבעים ושניים פעמוני המעיל, אבני החושן והאורים ותומים.',
      'די הלכות פון די פיר בגדי כהן הדיוט און אַכט בגדי כהן גדול — 72 פעמונים אויפן מעיל און דער חושן.',
      'Confection des quatre habits du Kohen ordinaire et des huit du Kohen Gadol : 72 clochettes du Mé’il et pierres du Hochen.',
      'Устройство четырёх одежд простого коэна и восьми одежд первосвященника: 72 колокольчика Меиля и камни Хошена.',
      'Confección de las cuatro vestiduras del Kohén común y las ocho del Kohén Gadol: 72 campanillas y piedras del Joshen.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'heichal',
      keliId: 'bigdei_kehunah',
      storyId: 'tzitz_choshen_vestments',
      sourceId: 'bigdei_kehunah_maintenance',
      shittahKeys: ['meilBells', 'choshenTribeOrder', 'choshenUrimMode', 'tzitzLines'],
    },
  },
  {
    id: 'rambam_bias_1_9',
    hilchosId: 'bias_hamikdash',
    startChapter: 1,
    endChapter: 9,
    relevance: 'direct',
    title: l6(
      'Bi’as HaMikdash — Kiyor Sanctification, Purity & Priestly Qualifications',
      'ביאת המקדש — קידוש ידיים ורגליים בכיור, טהרה ומומי כהנים',
      'ביאת המקדש — קידוש ידים ורגלים ביים כיור און טהרת הכהנים',
      'Bi’ath HaMikdach : ablutions au Kiyor, pureté et aptitude des Kohanim',
      'Биат а-Микдаш: омовение у Кийора, чистота и пригодность коэнов',
      'Biat HaMikdash: abluciones en el Kiyor, pureza y requisitos sacerdotales',
    ),
    summary: l6(
      'No Kohen serves without washing hands and feet at the copper Kiyor, abstaining from wine, and meeting strict purity and unblemished standards.',
      'אין כהן עובד בלא קידוש ידיים ורגליים מן הכיור, הרחקה מיין ושמירת כללי הטהרה והשלמות בעזרה.',
      'קיין כהן טאָר ניט דינען אָן קידוש ידים ורגלים ביים כיור און פולער טהרה אין עזרה.',
      'Aucun Kohen ne sert sans se laver mains et pieds au Kiyor, sans sobriété absolue et sans pureté rituelle.',
      'Ни один коэн не служит без омовения рук и ног у Кийора, трезвости и полной ритуальной чистоты.',
      'Ningún Kohén sirve sin lavarse manos y pies en el Kiyor, sobriedad y estricta pureza ritual.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'basin',
      keliId: 'kiyor',
      storyId: 'ben_katin_kiyor_wheel',
      sourceId: 'avodah_kiyor',
      shittahKeys: ['kiyorSpigots', 'kiyorMuchni'],
    },
  },
  {
    id: 'rambam_issurei_mizbeach_1_7',
    hilchosId: 'issurei_hamizbeach',
    startChapter: 1,
    endChapter: 7,
    relevance: 'direct',
    title: l6(
      'Issurei HaMizbeach — Choice Offerings, Oil, Wine & Altar Firewood',
      'איסורי המזבח — מבחר הקרבנות, יין, סולת, מלח ועצי המערכה',
      'איסורי המזבח — די בעסטע קרבנות, וויין, מעל, זאַלץ און מערכה־האָלץ',
      'Issouréi HaMizbéa’h : choix des offrandes, vin, sel et bois',
      'Исурей а-Мизбеах: отборные жертвы, вино, мука, соль и дрова',
      'Isurei HaMizbeaj: ofrendas selectas, vino, harina, sal y leña',
    ),
    summary: l6(
      'Only the finest unblemished animals, clear olive oil, aged wine, Sodom salt, and worm-free firewood may ascend the Mizbeach.',
      'רק מבחר הבהמות התמימות, שמן זית זך, סולת נקייה, מלח סדומית ועצי מערכה בדוקים מתולעים עולים למזבח.',
      'נאָר די בעסטע תמימדיגע קרבנות, ריינער אויל, זאַלץ און געפּרופטע האָלץ מעגן אַרויף אויפן מזבח.',
      'Seuls les animaux parfaits, l’huile pure, le vin de choix, le sel et le bois vérifié montent sur l’Autel.',
      'Лишь отборные непорочные животные, чистое масло, вино, соль и проверенные дрова восходят на Жертвенник.',
      'Solo animales sin defecto, aceite puro, vino selecto, sal y leña inspeccionada suben al Altar.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      keliId: 'mizbeach_haolah',
      sourceId: 'mizbeach_haolah',
      shittahKeys: ['altarFirewoodSpecies', 'altarMaarachos'],
    },
  },
  {
    id: 'rambam_maaseh_1_11',
    hilchosId: 'maaseh_hakorbanos',
    startChapter: 1,
    endChapter: 11,
    relevance: 'direct',
    title: l6(
      'Ma’aseh HaKorbanos Ch. 1–11 — Animal & Bird Offerings, Blood Rites & Priestly Portions',
      'מעשה הקרבנות פרקים א׳–י״א — סדר העולה, החטאת, העופות, השלמים והתודה',
      'מעשה הקרבנות פרקים א׳–י״א — עולה, חטאת, עופות, אשם און שלמים',
      'Ma’assé HaKorbanoth chap. 1–11 : rites des offrandes animales et d’oiseaux',
      'Маасе а-Корбанот гл. 1–11: порядок жертв скота и птиц',
      'Maasé HaKorbanot caps. 1–11: ritos de ofrendas animales y de aves',
    ),
    summary: l6(
      'Step-by-step halachah of Semichah, northern vs. courtyard Shechitah, bird Melikah (Ch. 6–7), blood sprinkling, flaying at the tables, and priestly portions.',
      'הלכה למעשה בכל שלבי הקרבן: סמיכה, שחיטה, מליקת העוף (פרקים ו׳–ז׳), זריקת דמים, הפשט וניתוח על שולחנות השיש ואכילת הכהנים.',
      'אַלע טריט פון די קרבנות: סמיכה, שחיטה, מליקת העוף (פרקים ו׳–ז׳), זריקת הדם און הפשט וניתוח אויף די טישן.',
      'Halakha pas à pas : Sémikha, abattage, Mélika des oiseaux (chap. 6–7), aspersion du sang, dépeçage et parts sacerdotales.',
      'Пошаговая галаха: Смиха, заклание, мелика птиц (гл. 6–7), окропление кровью, разделка на столах и доли коэнов.',
      'Halajá paso a paso: Semijá, degüello, meliká de aves (caps. 6–7), aspersión, desollado en las mesas y porciones.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'rings',
      sequenceId: 'korbanos',
      stageId: 'korban_olah_semichah',
      sourceId: 'korbanos_seder',
      shittahKeys: ['beisHaMitbachayimGrid', 'kodsheiKodashimAltarTop'],
    },
  },
  {
    id: 'rambam_maaseh_12_19',
    hilchosId: 'maaseh_hakorbanos',
    startChapter: 12,
    endChapter: 19,
    relevance: 'direct',
    title: l6(
      'Ma’aseh HaKorbanos Ch. 12–19 — Menachos, Chavitin, Vows & Bamah Laws',
      'מעשה הקרבנות פרקים י״ב–י״ט — מנחות, חביתין, נדרים ואיסור במות',
      'מעשה הקרבנות פרקים י״ב–י״ט — מנחות, חביתין, נדרים און איסור במות',
      'Ma’assé HaKorbanoth chap. 12–19 : Ména’hoth, Havitin, vœux et Bama',
      'Маасе а-Корбанот гл. 12–19: хлебные приношения, Хавитин, обеты и запрет Бамот',
      'Maasé HaKorbanot caps. 12–19: ofrendas de harina, Javitín, votos y Bamot',
    ),
    summary: l6(
      'Mixing and waving meal offerings (Ch. 12–13), baking the Kohen Gadol’s Chavitin, pledged vows (Ch. 14–17), and the prohibition of offering outside the Sanctuary (Ch. 18–19).',
      'לישת המנחות והגשתן (י״ב–י״ג), אפיית חביתי כהן גדול, נדרים ונדבות (י״ד–י״ז) ואיסור שחוטי חוץ לאחר בניין בית הבחירה (י״ח–י״ט).',
      'מישן און מקריב זיין מנחות (י״ב–י״ג), באַקן חביתי כהן גדול, נדרים ונדבות (י״ד–י״ז) און דער איסור פון שחוטי חוץ (י״ח–י״ט).',
      'Préparation des Ména’hoth (12–13), galettes du Kohen Gadol, offrandes votives (14–17) et interdiction des autels privés (18–19).',
      'Приготовление хлебных приношений (12–13), Хавитин первосвященника, обеты (14–17) и запрет жертв вне Храма (18–19).',
      'Preparación de Menajot (12–13), panes Javitín, ofrendas votivas (14–17) y prohibición de altares privados (18–19).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korban_menachos',
      stageId: 'menachos_1_mixing',
      keliId: 'chavitin_pans',
      sourceId: 'korban_menachos_haof',
      shittahKeys: ['sacredLiquidMeasures'],
    },
  },
  {
    id: 'rambam_temidin_1_6',
    hilchosId: 'temidin_umusafin',
    startChapter: 1,
    endChapter: 6,
    relevance: 'direct',
    title: l6(
      'Temidin u’Musafin Ch. 1–6 — Daily Tamid, Menorah, Ketores & Lechem HaPanim',
      'תמידין ומוספין פרקים א׳–ו׳ — סדר התמיד, המנורה, הקטורת ולחם הפנים',
      'תמידין ומוספין פרקים א׳–ו׳ — סדר התמיד, מנורה, קטורת און לחם הפנים',
      'Témidin chap. 1–6 : Tamid quotidien, Ménorah, encens et pains',
      'Темидин гл. 1–6: ежедневный Тамид, Менора, Кеторет и Хлебы Предложения',
      'Temidín caps. 1–6: Tamid diario, Menorá, Ketóret y panes',
    ),
    summary: l6(
      'Codifies the complete daily Temple rhythm from pre-dawn Terumas HaDeshen and the four Payis lotteries to the Menorah, Ketores, and Shabbos Lechem HaPanim.',
      'קובע את סדר היום המלא במקדש: מתרומת הדשן וארבעת הפייסות עד הטבת הנרות, הקטורת וסידור לחם הפנים בשבת.',
      'דער גאַנצער טעגליכער סדר העבודה אין בית המקדש: תרומת הדשן, די פיר פייסות, מנורה, קטורת און לחם הפנים.',
      'Codifie le rythme quotidien du Temple : prélèvement des cendres, quatre tirages au sort, Ménorah, encens et pains du Chabbath.',
      'Кодифицирует полный дневной распорядок Храма: уборка пепла, четыре жребия, Менора, Кеторет и субботние хлебы.',
      'Codifica el ritmo diario del Templo: retiro de cenizas, cuatro sorteos, Menorá, Ketóret y panes de Shabat.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'heichal',
      sequenceId: 'tamid',
      stageId: 'daily_morning_tamid_slaughter',
      keliId: 'shulchan',
      sourceId: 'avodah_shulchan',
      shittahKeys: ['lechemShape', 'tamidMenorahInterleave', 'nerMaaraviWicks'],
    },
  },
  {
    id: 'rambam_temidin_7_10',
    hilchosId: 'temidin_umusafin',
    startChapter: 7,
    endChapter: 10,
    relevance: 'direct',
    title: l6(
      'Temidin u’Musafin Ch. 7–10 — Festival Musafim, Barley Omer & Shtei HaLechem',
      'תמידין ומוספין פרקים ז׳–י׳ — מוספי הרגלים, קרבן העומר ושתי הלחם',
      'תמידין ומוספין פרקים ז׳–י׳ — מוספים, קרבן העומר און שתי הלחם',
      'Témidin chap. 7–10 : Moussaf des fêtes, Omer et deux pains',
      'Темидин гл. 7–10: праздничные Мусафы, Омер и два хлеба Шавуота',
      'Temidín caps. 7–10: Musaf festivos, Ómer y dos panes de Shavuot',
    ),
    summary: l6(
      'Details Rosh Chodesh, Pesach, Shavuos, Rosh Hashanah, and Sukkos Musaf offerings, the night Omer harvest, and the Shavuos Shtei HaLechem.',
      'מוספי ראשי חודשים ושלוש הרגלים, שבעים פרי סוכות, קציר העומר בליל ט״ז בניסן והנפת שתי הלחם בשבועות.',
      'מוספים פון ראש חודש און ימים טובים, קציר העומר און די שתי הלחם אום שבועות.',
      'Moussaf de Roch ’Hodech et des fêtes, soixante-dix taureaux de Soukkoth, moisson de l’Omer et deux pains.',
      'Жертвы Мусаф в Рош Ходеш и праздники, 70 быков Суккота, жатва Омера и два хлеба Шавуота.',
      'Ofrendas Musaf de Rosh Jódesh y festividades, setenta toros de Sucot, siega del Ómer y dos panes.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      eventId: 'korban_haomer',
      stepId: 'omer_tenufah',
      storyId: 'omer_night_harvest',
      sourceId: 'shemini_atzeres_musaf',
      shittahKeys: ['sukkosAravahCircuit'],
    },
  },
  {
    id: 'rambam_pesulei_1_19',
    hilchosId: 'pesulei_hamukdashin',
    startChapter: 1,
    endChapter: 19,
    relevance: 'direct',
    title: l6(
      'Pesulei HaMukdashin — Blood Validity, Piggul, Nosar & Beis HaDeshen',
      'פסולי המוקדשין — כשרות הדם, פיגול, נותר, טמא ובית הדשן',
      'פסולי המוקדשין — כשרות הדם, פיגול, נותר און שריפת פסולים',
      'Pessouléi HaMoukdashin : validité du sang, Piggoul et Nothar',
      'Псулей а-Мукдашин: годность крови, Пигуль, Нотар и сжигание',
      'Pesulei HaMukdashín: validez de la sangre, Pigul y Notar',
    ),
    summary: l6(
      'Governs every disqualification that can occur during blood service, improper intent (Piggul), leftover flesh (Nosar), and disposal at Beis HaDeshen.',
      'כללי הפסול בעבודות הדם, מחשבת חוץ לזמנו וחוץ למקומו, נותר וטמא ושריפת פסולי קדשים בבית הדשן.',
      'דינים פון פסולים אין עבודות הדם, פיגול, נותר און פאַרברענען פּסולע קדשים אין בית הדשן.',
      'Règles d’invalidation du sang, intentions Piggoul, restes Nothar et incinération au Beith HaDéchen.',
      'Правила негодности при служении крови, Пигуль, Нотар и сжигание негодных святынь в Бейт а-Дешен.',
      'Reglas de invalidación de la sangre, Pigul, Notar y quema de ofrendas descalificadas en Beit HaDeshen.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korbanos',
      stageId: 'korban_olah_zerikah',
      sourceId: 'korbanos_seder',
      shittahKeys: ['kodsheiKodashimAltarTop'],
    },
  },
  {
    id: 'rambam_yk_1_5',
    hilchosId: 'avodas_yom_hakippurim',
    startChapter: 1,
    endChapter: 5,
    relevance: 'direct',
    title: l6(
      'Avodas Yom HaKippurim — The Kohen Gadol’s Five Immersions & Four Entries',
      'עבודת יום הכיפורים — חמש טבילות וארבע כניסות לקודש הקודשים',
      'עבודת יום הכיפורים — פינף טבילות און פיר כניסות אין קודש הקודשים',
      'Avodath Yom HaKippourim : cinq immersions et quatre entrées au Dévir',
      'Аводат Йом а-Кипурим: пять омовений и четыре входа в Святая Святых',
      'Avodat Iom HaKipurim: cinco inmersiones y cuatro entradas al Devir',
    ),
    summary: l6(
      'Complete choreography of Yom Kippur: golden Goralos, white linen vestments, Ketores on Even HaShtiyah, blood sprinklings, and Azazel.',
      'סדר עבודת היום הקדוש: גורלות הזהב, בגדי לבן, הקטרת קטורת על אבן השתייה, הזאות הדם ושעיר לעזאזל.',
      'דער גאַנצער סדר פון יום כיפור: גורלות, בגדי לבן, קטורת אויף אבן השתייה, הזאות און שעיר לעזאזל.',
      'Chorégraphie complète de Yom Kippour : lots d’or, lin blanc, encens sur Éven HaChtiya, aspersions et Azazel.',
      'Полный порядок Йом Кипура: золотые жребии, белые одежды, Кеторет на Эвен а-Штия, окропления и Азазель.',
      'Coreografía completa de Iom Kipur: suertes de oro, lino blanco, Ketóret sobre Even HaShtiyá, aspersiones y Azazel.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'ark',
      sequenceId: 'yom_kippur',
      stageId: 'inner_ketores',
      keliId: 'kalpi_goralos',
      sourceId: 'kodesh_hakodashim',
      shittahKeys: ['yomKippurHeichalRoute', 'yomKippurMusafOrder', 'yomKippurGoldenAltarSprinkling'],
    },
  },
  {
    id: 'rambam_meilah_1_8',
    hilchosId: 'meilah',
    startChapter: 1,
    endChapter: 8,
    relevance: 'direct',
    title: l6(
      'Hilchos Meilah — Safeguarding Sanctuary Property & Bedek HaBayis',
      'הלכות מעילה — קדושת נכסי המקדש ובדק הבית',
      'הלכות מעילה — אָפּהיטן קדושת המקדש און בדק הבית',
      'Hilkhot Mé’ila : protection des biens du Sanctuaire',
      'Законы Меилы: неприкосновенность имущества Храма',
      'Hiljot Meilá: resguardo de los bienes del Santuario',
    ),
    summary: l6(
      'Unintentional secular benefit from Altar offerings, golden vessels, or Bedek HaBayis funds requires restitution plus a fifth and an Asham Meilos.',
      'הנהנה בשוגג מקדשי מזבח, כלי שרת או כספי בדק הבית משלם קרן וחומש ומביא אשם מעילות בעזרה.',
      'ווער עס האָט בשוגג הנאה פון קדשים אָדער בדק הבית צאָלט קרן וחומש און ברענגט אַן אשם מעילות.',
      'Tout profit involontaire tiré des biens du Temple entraîne restitution majorée d’un cinquième et offrande d’Acham.',
      'Неумышленное использование храмового имущества требует возмещения с надбавкой пятой части и жертвы Ашам.',
      'El beneficio involuntario de bienes del Templo exige restitución más un quinto y una ofrenda Asham.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'arachin_bedek_habayis',
      stepId: 'ab_chashaim_keilim',
      sourceId: 'arachin_bedek_habayis_rite',
      shittahKeys: [],
    },
  },

  // === SEFER KORBANOS (100% of all 6 Hilchos) ===
  {
    id: 'rambam_pesach_1_10',
    hilchosId: 'korban_pesach',
    startChapter: 1,
    endChapter: 10,
    relevance: 'direct',
    title: l6(
      'Korban Pesach — Three Azarah Groups, Mizrakim Shurah & Pesach Sheni',
      'הלכות קרבן פסח — שלוש כיתות, שורת המזרקים ופסח שני',
      'הלכות קרבן פסח — דריי כיתות אין עזרה, מזרקים און פסח שני',
      'Korban Pessa’h : trois groupes dans la Azara, coupes et Pessa’h Chéni',
      'Корбан Песах: три смены в Азаре, ряды чаш и Песах Шени',
      'Korbán Pesaj: tres grupos en la Azará, cuencos y Pesaj Shení',
    ),
    summary: l6(
      'Every Jewish family forms a Chaburah, slaughters the Pesach lamb in three packed Azarah shifts, and passes gold and silver Mizrakim in unbroken rows.',
      'בערב פסח נכנסות שלוש כיתות לעזרה, כהנים מעבירים מזרקי זהב וכסף בשורה, ונטמאים משלימים בפסח שני.',
      'ערב פסח קומען אַריין דריי כיתות אין עזרה, כהנים גיבן איבער מזרקים אין אַ שורה, און פסח שני אין אייר.',
      'Trois groupes se succèdent dans le parvis, les Kohanim passent les coupes en chaîne et les absents observent Pessa’h Chéni.',
      'Три смены входят в Азару, коэны передают чаши по цепочке, а нечистые приносят жертву в Песах Шени.',
      'Tres grupos llenan el atrio, los Kohanim pasan los cuencos en cadena y los impedidos cumplen Pesaj Shení.',
    ),
    action: {
      era: 'bayis_sheni_ezra',
      cameraPreset: 'inner',
      eventId: 'pesach',
      stepId: 'pesach_three_groups',
      storyId: 'hillel_pesach_shabbos',
      sourceId: 'avodah_mizrak',
      shittahKeys: ['pesachShabbosFlaying', 'pesachDoorsClosing'],
    },
  },
  {
    id: 'rambam_chagigah_1_2',
    hilchosId: 'chagigah',
    startChapter: 1,
    endChapter: 2,
    relevance: 'direct',
    title: l6(
      'Hilchos Chagigah Ch. 1–2 — Shalosh Regalim Pilgrimage & Joyful Peace Offerings',
      'הלכות חגיגה פרקים א׳–ב׳ — מצוות הראייה, החגיגה והשמחה ברגלים',
      'הלכות חגיגה פרקים א׳–ב׳ — עליה לרגל, עולת ראייה און שלמי שמחה',
      'Hilkhot Haguiga chap. 1–2 : pèlerinage des trois fêtes et joie',
      'Законы Хагиги гл. 1–2: паломничество в три праздника и жертвы радости',
      'Hiljot Jaguigá caps. 1–2: peregrinación en las tres fiestas y alegría',
    ),
    summary: l6(
      'Three positive commandments greet every pilgrim ascending to the Azarah on Pesach, Shavuos, and Sukkos: Re’iyah, Chagigah, and Simchah.',
      'שלוש מצוות עשה מלוות את עולי הרגל בעזרה בשלוש הרגלים: עולת ראייה, שלמי חגיגה ושלמי שמחה.',
      'דריי מצוות עשה פאַר יעדן עולה רגל אין בית המקדש: ראייה, חגיגה און שמחה.',
      'Trois commandements accueillent chaque pèlerin dans la Azara : holocauste de présence, Haguiga et offrande de joie.',
      'Три заповеди сопровождают паломников в Азаре на три праздника: Олат Реия, Хагига и Шламей Симха.',
      'Tres preceptos acompañan al peregrino en la Azará: ofrenda de presencia, Jaguigá y ofrenda de alegría.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'shalosh_regalim',
      stepId: 'regalim_aliya_reiyah',
      sourceId: 'shalosh_regalim_reiyah',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_chagigah_3',
    hilchosId: 'chagigah',
    startChapter: 3,
    endChapter: 3,
    relevance: 'direct',
    title: l6(
      'Hilchos Chagigah Ch. 3 — Hakhel: The King Reads Torah in Ezras Nashim',
      'הלכות חגיגה פרק ג׳ — מעמד הקהל והמלך קורא בתורה בעזרת נשים',
      'הלכות חגיגה פרק ג׳ — מעמד הקהל ווען דער מלך לייענט אין עזרת נשים',
      'Hilkhot Haguiga chap. 3 : Hakhel, le roi lit la Torah',
      'Законы Хагиги гл. 3: собрание Акэль и чтение Торы царём',
      'Hiljot Jaguigá cap. 3: Hakhel, el rey lee la Torá en el atrio',
    ),
    summary: l6(
      'After every Shemitah year on Sukkos, men, women, and children gather around the wooden Bimah as the King reads Devarim as though at Sinai.',
      'במוצאי שביעית בסוכות נקהלים האנשים, הנשים והטף סביב בימת העץ בעזרת נשים לשמוע קריאת המלך כמעמד הר סיני.',
      'מוצאי שמיטה אום סוכות קומען זיך צונויף מענער, פרויען און קינדער ארום דער בימה צו הערן דעם מלך לייענען תורה.',
      'À l’issue de la Chémita, hommes, femmes et enfants s’assemblent autour de l’estrade de bois pour écouter le roi.',
      'После года шмиты в Суккот мужчины, женщины и дети собираются у деревянного помоста слушать чтение царя.',
      'Tras el año sabático en Sucot, hombres, mujeres y niños se reúnen junto a la tarima de madera para oír al rey.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'hakhel',
      stepId: 'hakhel_king_reads',
      storyId: 'hakhel_king',
      sourceId: 'hakhel_bimah',
      shittahKeys: ['hakhelBimahLocation'],
    },
  },
  {
    id: 'rambam_bechoros_1_8',
    hilchosId: 'bechoros',
    startChapter: 1,
    endChapter: 8,
    relevance: 'direct',
    title: l6(
      'Hilchos Bechoros — Firstborn Animal Offerings & Ma’aser Behemah',
      'הלכות בכורות — קרבן הבכור ומעשר בהמה בעזרה',
      'הלכות בכורות — קרבן בכור און מעשר בהמה אין עזרה',
      'Hilkhot Békhoroth : offrandes des premiers-nés et dîme du bétail',
      'Законы Бхорот: жертвы первенцев и десятина скота',
      'Hiljot Bejorot: ofrendas de primogénitos y diezmo del ganado',
    ),
    summary: l6(
      'Laws of the sacred firstborn ox, sheep, and goat offered by the Kohanim, plus the yearly Ma’aser Behemah flock tithing.',
      'דיני בכור בהמה טהורה הקרב על המזבח וניתן לכהנים, ומעשר בהמה הנמנה בשבט וקרב ונאכל בירושלים.',
      'דינים פון בכור בהמה טהורה וואָס ווערט מקריב אויפן מזבח און געגעבן צו כהנים, און מעשר בהמה.',
      'Lois du premier-né offert sur l’Autel pour les Kohanim et de la dîme annuelle du troupeau.',
      'Законы первенцев скота, приносимых на Жертвеннике для коэнов, и ежегодной десятины стада.',
      'Leyes del primogénito ofrecido en el Altar para los Kohanim y el diezmo anual del rebaño.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korban_bechor_maaser',
      stageId: 'bechor_2_pouring_eating',
      sourceId: 'korbanos_seder',
      shittahKeys: ['altarYesod'],
    },
  },
  {
    id: 'rambam_shegagos_1_11',
    hilchosId: 'shegagos',
    startChapter: 1,
    endChapter: 11,
    relevance: 'direct',
    title: l6(
      'Hilchos Shegagos Ch. 1–11 — Chatas, Asham Talui & Sliding-Scale Atonement',
      'הלכות שגגות פרקים א׳–י״א — חטאת קבועה, אשם תלוי וקרבן עולה ויורד',
      'הלכות שגגות פרקים א׳–י״א — חטאת, אשם תלוי און עולה ויורד',
      'Hilkhot Chégagoth chap. 1–11 : Hatath, Acham Taloui et expiation',
      'Законы Шгагот гл. 1–11: Хатат, Ашам Талуй и искупление',
      'Hiljot Shegagot caps. 1–11: Jatat, Asham Talui y expiación',
    ),
    summary: l6(
      'Rambam codifies unintentional Kares sin offerings, doubtful guilt offerings, and the poor person’s sliding-scale bird or flour atonement.',
      'הלכות חטאת קבועה על שגגת כרת, אשם תלוי על ספק וקרבן עולה ויורד המקרב כל אדם לכפרה בעזרה.',
      'הלכות פון חטאת אויף אַ שוגג, אשם תלוי אויף אַ ספק און קרבן עולה ויורד אין עזרה.',
      'Codification des offrandes Hatath, Acham Taloui et de l’offrande graduée selon les moyens.',
      'Законы жертв Хатат за неумышленный грех, Ашам Талуй при сомнении и жертвы по достатку.',
      'Codificación de las ofrendas Jatat, Asham Talui y la ofrenda graduada según los recursos.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korban_chatas',
      stageId: 'chatas_2_karnos',
      sourceId: 'korban_chatas_karnos',
      shittahKeys: ['altarHornsHollow'],
    },
  },
  {
    id: 'rambam_shegagos_12_15',
    hilchosId: 'shegagos',
    startChapter: 12,
    endChapter: 15,
    relevance: 'direct',
    title: l6(
      'Hilchos Shegagos Ch. 12–15 — Par He’elem Davar & Inner Heichal Sprinkling',
      'הלכות שגגות פרקים י״ב–ט״ו — פר העלם דבר של ציבור וכהן משיח',
      'הלכות שגגות פרקים י״ב–ט״ו — פר העלם דבר און פר כהן משיח',
      'Hilkhot Chégagoth chap. 12–15 : taureau d’erreur dans le Héikhal',
      'Законы Шгагот гл. 12–15: бык за ошибку суда и кропление в Хейхале',
      'Hiljot Shegagot caps. 12–15: toro por error del tribunal en el Heijal',
    ),
    summary: l6(
      'Communal error by the Great Sanhedrin or an erroneous ruling by the Anointed Kohen Gadol brings an inner Chatas bull into the Heichal.',
      'הוראה מוטעית של סנהדרין גדולה או כהן משיח מחייבת פר חטאת פנימית שדמו מוזה בהיכל לפני הפרוכת.',
      'ווען די סנהדרין אָדער כהן משיח טועה, ברענגט מען אַ פר חטאת פנימית אינעווייניג אין היכל.',
      'Une erreur du Grand Sanhédrin ou du Kohen Gadol entraîne l’aspersion du sang dans le Héikhal devant le Parokheth.',
      'Ошибка Великого Сангедрина или первосвященника требует внесения крови быка Хатат в Хейхал перед завесой.',
      'Un error del Gran Sanedrín o del Kohén Gadol requiere asperjar sangre en el Heijal frente al Parójet.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'heichal',
      sequenceId: 'korban_chatas_pnimis',
      stageId: 'pnimis_2_heichal',
      sourceId: 'korban_chatas_karnos',
      shittahKeys: ['incenseAltar'],
    },
  },
  {
    id: 'rambam_mechusrei_1_3',
    hilchosId: 'mechusrei_kapparah',
    startChapter: 1,
    endChapter: 3,
    relevance: 'direct',
    title: l6(
      'Mechusrei Kapparah Ch. 1–3 — Yoledes, Zav & Zavah Bird Offerings',
      'מחוסרי כפרה פרקים א׳–ג׳ — קרבנות יולדת, זב וזבה בשופרות הקינים',
      'מחוסרי כפרה פרקים א׳–ג׳ — קרבנות יולדת, זב און זבה',
      'Mé’houssréi Kappara chap. 1–3 : offrandes d’oiseaux et purification',
      'Мехусрей Капара гл. 1–3: птичьи жертвы роженицы, зава и завы',
      'Mejusrei Kapará caps. 1–3: ofrendas de aves y purificación',
    ),
    summary: l6(
      'After immersion and sunset, Yoledes, Zav, and Zavah bring their bird atonement pairs to the Azarah before partaking of sacred foods.',
      'לאחר הטבילה והערב שמש מביאים היולדת, הזב והזבה את קרבנות העוף לעזרה להשלים טהרתם לקדשים.',
      'נאָך דער טבילה ברענגען די יולדת, זב און זבה זייערע עופות־קרבנות צום בית המקדש.',
      'Après l’immersion, l’accouchée, le Zav et la Zava apportent leurs oiseaux au Temple pour accéder aux offrandes.',
      'После омовения роженица, зав и зава приносят пару птиц в Азару для допуска к святыням.',
      'Tras la inmersión, la parturienta, el zav y la zavá llevan sus aves al atrio para acceder a las ofrendas.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      eventId: 'mechusrei_kapparah',
      stepId: 'mk_kinnim_chests',
      sourceId: 'mechusrei_kapparah_rite',
      shittahKeys: ['shofarosBirdChests'],
    },
  },
  {
    id: 'rambam_mechusrei_4_5',
    hilchosId: 'mechusrei_kapparah',
    startChapter: 4,
    endChapter: 5,
    relevance: 'direct',
    title: l6(
      'Mechusrei Kapparah Ch. 4–5 — Taharas HaMetzora at Sha’ar Nikanor',
      'מחוסרי כפרה פרקים ד׳–ה׳ — טהרת המצורע, מתן בהונות ושער ניקנור',
      'מחוסרי כפרה פרקים ד׳–ה׳ — טהרת המצורע ביים שער ניקנור',
      'Mé’houssréi Kappara chap. 4–5 : purification du Métsora à Nikanor',
      'Мехусрей Капара гл. 4–5: очищение Мецоры у ворот Никанора',
      'Mejusrei Kapará caps. 4–5: purificación del Metzorá en Nikanor',
    ),
    summary: l6(
      'On day eight the Metzora stands in the unsanctified gatehouse of Sha’ar Nikanor, extending thumb and toe into the Azarah for Asham blood and oil.',
      'ביום השמיני עומד המצורע בשער ניקנור שלא נתקדש ומכניס ראשו, ידו ורגלו לעזרה למתן דם האשם ושמן הלוג.',
      'אויפן אַכטן טאָג שטייט דער מצורע אין שער ניקנור און שטרעקט אַריין האַנט און פוס פאַר דם האשם און אויל.',
      'Le huitième jour, le Métsora se tient sous la porte de Nikanor et tend pouce et orteil dans la Azara pour le sang et l’huile.',
      'На восьмой день мецора стоит в воротах Никанора, протягивая пальцы в Азару для нанесения крови Ашама и елея.',
      'El octavo día el Metzorá se sitúa en la puerta de Nikanor y extiende pulgar y pie hacia la Azará para sangre y aceite.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      eventId: 'taharas_hametzora',
      stepId: 'metzora_nikanor_behonos',
      storyId: 'nikanor_metzora_threshold',
      sourceId: 'taharas_hametzora_rite',
      shittahKeys: ['metzoraExtraImmersion'],
    },
  },
  {
    id: 'rambam_temurah_1_4',
    hilchosId: 'temurah',
    startChapter: 1,
    endChapter: 4,
    relevance: 'direct',
    title: l6(
      'Hilchos Temurah — Substitution Laws & Sanctity of Consecrated Offerings',
      'הלכות תמורה — איסור ההמרה וקדושת קרבנות המזבח',
      'הלכות תמורה — דער איסור פון בייטן אַ קרבן און זיין קדושה',
      'Hilkhot Témoura : interdiction de substituer une offrande',
      'Законы Тмуры: запрет замены жертвенного животного',
      'Hiljot Temurá: prohibición de sustituir una ofrenda consagrada',
    ),
    summary: l6(
      'Rambam distills the entire tractate of Temurah into four crisp chapters: never exchange a consecrated Altar animal, for both become holy.',
      'הרמב״ם מסכם את כל מסכת תמורה בארבעה פרקים: לא יחליפנו ולא ימיר אותו, והיה הוא ותמורתו יהיה קודש.',
      'דער רמב״ם נעמט צוזאַמען גאַנץ מסכת תמורה אין פיר פרקים: ביידע בהמות ווערן הייליג צום מזבח.',
      'Rambam résume tout le traité Témoura en quatre chapitres : l’animal d’origine et son substitut deviennent tous deux saints.',
      'Рамбам излагает весь трактат Тмура в четырёх главах: при попытке замены оба животных становятся святыми.',
      'Rambam resume todo el tratado Temurá en cuatro capítulos: tanto el animal original como su sustituto quedan consagrados.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      sequenceId: 'korbanos',
      stageId: 'korban_olah_semichah',
      sourceId: 'korbanos_seder',
      shittahKeys: ['altarYesod'],
    },
  },

  // === SEFER TAHARAH ===
  {
    id: 'rambam_parah_1_15',
    hilchosId: 'parah_adumah',
    startChapter: 1,
    endChapter: 15,
    relevance: 'direct',
    title: l6(
      'Hilchos Parah Adumah — Double-Arched Causeway & Mount of Olives Sightline',
      'הלכות פרה אדומה — הכבש הכפול, הר המשחה וראיית פתח ההיכל',
      'הלכות פרה אדומה — די דאָפּלטע בריק צום הר הזיתים און שער ההיכל',
      'Hilkhot Para Adouma : viaduc à doubles arches et Mont des Oliviers',
      'Законы Пара Адума: двухъярусный мост на Масличную гору и вид на Хейхал',
      'Hiljot Pará Adumá: viaducto de arcos dobles y Monte de los Olivos',
    ),
    summary: l6(
      'The Kohen leads the Red Heifer over the double-arched Kidron causeway to Har HaMishchah, gazing over the lowered eastern wall directly into the Heichal portal.',
      'הכהן מוליך את הפרה על כבש הכיפין מעל הקדרון להר המשחה ומכוון ורואה בפתח ההיכל מעל הכותל המזרחי הנמוך.',
      'דער כהן פירט די פרה אדומה איבער דער געוועלבטער בריק צום הר הזיתים און קוקט גלייך אַריין אין היכל.',
      'Le Kohen conduit la Vache rousse sur le viaduc à arches jusqu’au Mont des Oliviers, face au portail du Héikhal.',
      'Коэн ведёт рыжую корову по мосту с двойными арками на Масличную гору, глядя поверх низкой восточной стены в врата Хейхала.',
      'El Kohén conduce la Vaca Roja sobre el viaducto hasta el Monte de los Olivos mirando directo al portal del Heijal.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'mount',
      eventId: 'parah_adumah',
      stepId: 'parah_sightline',
      storyId: 'parah_adumah',
      sourceId: 'parah_adumah_causeway',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_tzaraas_11',
    hilchosId: 'tumas_tzaraas',
    startChapter: 11,
    endChapter: 11,
    relevance: 'direct',
    title: l6(
      'Tumas Tzara’as Ch. 11 — Seven-Day Purification: Two Birds, Cedar, Hyssop & Immersion',
      'הלכות טומאת צרעת פרק י״א — טהרת שבעת הימים: שתי ציפורים, עץ ארז, אזוב ותגלחת',
      'הלכות טומאת צרעת פרק י״א — טהרת שבעת הימים: צוויי פייגל, אַרז, אזוב און טבילה',
      'Toumath Tsara’ath chap. 11 : purification de sept jours — oiseaux, cèdre, hysope et immersion',
      'Законы Цараат гл. 11: семидневное очищение — две птицы, кедр, иссоп, бритьё и омовение',
      'Tumat Tzaraat cap. 11: purificación de siete días — dos aves, cedro, hisopo e inmersión',
    ),
    summary: l6(
      'Chapter 11 details the healed Metzora’s purification: two birds, cedarwood, crimson wool, hyssop, shaving, and first immersion outside the wall before entering the city to count seven days (11:1).',
      'פרק י״א מפרט את סדר טהרת המצורע: שתי ציפורים, עץ ארז, שני תולעת, אזוב, תגלחת וטבילה ראשונה, ולאחר מכן כניסה לפנים מן החומה וספירת שבעת הימים (י״א, א׳).',
      'פרק י״א שילדערט די זיבן־טאָגיגע טהרה פונעם מצורע: צוויי פייגל, אַרז־האָלץ, תולעת שני, אזוב, תגלחת און טבילה.',
      'Le chapitre 11 décrit les sept jours de purification du Métsora : deux oiseaux, bois de cèdre, laine écarlate, hysope, rasage et immersion.',
      'Глава 11 описывает семидневное очищение исцелившегося мецоры: две птицы, кедр, червлёная шерсть, иссоп, бритьё и омовение.',
      'El capítulo 11 detalla los siete días de purificación del Metzorá: dos aves, cedro, lana carmesí, hisopo, rasurado e inmersión.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'taharas_hametzora',
      stepId: 'metzora_tzipporim',
      storyId: 'nikanor_metzora_threshold',
      sourceId: 'taharas_hametzora_rite',
      shittahKeys: ['metzoraExtraImmersion'],
    },
  },
  {
    id: 'rambam_tzaraas_1_16',
    hilchosId: 'tumas_tzaraas',
    startChapter: 1,
    endChapter: 16,
    relevance: 'related',
    title: l6(
      'Tumas Tzara’as — Priestly Examination & Lishkas HaMetzora’im',
      'הלכות טומאת צרעת — ראיית הכהן, ציפורי טהרה ולשכת המצורעים',
      'הלכות טומאת צרעת — בדיקת הכהן און לשכת המצורעים אין עזרת נשים',
      'Toumath Tsara’ath : examen sacerdotal et chambre des Métsora’im',
      'Законы Цараат: осмотр коэна и палата Мецораим',
      'Tumat Tzaraat: examen sacerdotal y cámara de los Metzoraim',
    ),
    summary: l6(
      'Priestly diagnosis of skin, garment, and house afflictions culminates in the cedar-hyssop bird rite and immersion in Lishkas HaMetzora’im.',
      'ראיית הנגעים בידי הכהן מסתיימת בטהרת שתי הציפורים, עץ הארז והאזוב ובטבילה בלשכת המצורעים שבעזרת נשים.',
      'דער כהנס בדיקה ענדיגט זיך מיט צוויי פייגל, אַרז־האָלץ, אזוב און טבילה אין לשכת המצורעים.',
      'Le diagnostic sacerdotal s’achève par le rituel des oiseaux, cèdre et hysope, et l’immersion dans la chambre des Métsora’im.',
      'Осмотр коэна завершается обрядом двух птиц, кедра и иссопа и омовением в Лишкат а-Мецораим.',
      'El diagnóstico sacerdotal concluye con el rito de aves, cedro e hisopo y la inmersión en Lishkat HaMetzoraim.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'taharas_hametzora',
      stepId: 'metzora_tzipporim',
      storyId: 'nikanor_metzora_threshold',
      sourceId: 'taharas_hametzora_rite',
      shittahKeys: ['metzoraExtraImmersion'],
    },
  },
  {
    id: 'rambam_mikvaos_1_11',
    hilchosId: 'mikvaos',
    startChapter: 1,
    endChapter: 11,
    relevance: 'contextual',
    title: l6(
      'Hilchos Mikva’os — Temple Immersion Pools & Subterranean Beis HaTevilah',
      'הלכות מקואות — בית הטבילה שתחת בית המוקד ומקוואות העולים לרגל',
      'הלכות מקואות — דער בית הטבילה אונטערן בית המוקד און מקוואות',
      'Hilkhot Mikva’oth : bains rituels du Temple et Beith HaTévila',
      'Законы Микваот: храмовые миквы и подземный Бейт а-Твила',
      'Hiljot Mikvaot: mikvaot del Templo y Beit HaTevilá subterráneo',
    ),
    summary: l6(
      'Distinguishes natural spring water (Mayim Chayim) from forty-se’ah gathered rainwater Mikva’os — like those serving Kohanim beneath Beis HaMoked, above Sha’ar HaMayim, and along the Ophel pilgrimage steps.',
      'מבחין בין מעיין של מים חיים לבין מקווה מים מכונסים בני ארבעים סאה — כמקוואות הכהנים במנהרת בית הטבילה תחת בית המוקד, על שער המים ובמעלות העופל.',
      'מאַכט דעם חילוק צווישן אַ מעיין פון מים חיים און אַ כשרע מקווה פון מ׳ סאה — ווי די מקוואות אונטערן בית המוקד, אויפן שער המים און אויף די מעלות.',
      'Distingue l’eau de source vive (Mayim ’Hayim) des mikva’oth d’eau de pluie de quarante sé’ah servant les Kohanim sous le Beith HaMoked et sur l’Ophel.',
      'Различает живую родниковую воду (Маим Хаим) и миквы объёмом 40 сеа собранной дождевой воды, служившие коэнам под Бейт а-Мокед и у Водных врат.',
      'Distingue el agua viva de manantial (Mayim Jayim) de las mikvaot de cuarenta seá de agua de lluvia que sirven a los Kohanim bajo Beit HaMoked y en el Ofel.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      sourceId: 'moked_mikveh_tunnel',
      shittahKeys: [],
    },
  },

  // === SEFER HAFLA'AH (including active Nedarim, upcoming Nezirus & Arachin!) ===
  {
    id: 'rambam_nedarim_1_2',
    hilchosId: 'nedarim',
    startChapter: 1,
    endChapter: 2,
    relevance: 'direct',
    title: l6(
      'Hilchos Nedarim Ch. 1–2 — Vows Invoking the Korban, Mizbeach & Heichal',
      'הלכות נדרים פרקים א׳–ב׳ — התפסת נדר בדבר הנדור: כקרבן, כמזבח וכהיכל',
      'הלכות נדרים פרקים א׳–ב׳ — מתפיס זיין אַ נדר ווי אַ קרבן, מזבח אָדער היכל',
      'Hilkhot Nédarim chap. 1–2 : vœux rattachés à l’offrande, à l’Autel et au Héikhal',
      'Законы Недарим гл. 1–2: обеты, связывающие вещи с жертвой и Жертвенником',
      'Hiljot Nedarim caps. 1–2: votos vinculados a la ofrenda, al Altar y al Heijal',
    ),
    summary: l6(
      'Chapters 1–2 define binding vows through Hatfasah — linking an object to “a Korban,” “the Altar,” or “the Heichal” — rooted directly in Sanctuary sanctity.',
      'פרקים א׳–ב׳ מבררים את דיני התפסת הנדר בלשונות ״כקרבן״, ״כמזבח״ ו״כהיכל״ — מתוך קדושת המקדש.',
      'פרקים א׳–ב׳ באַהאַנדלען לשונות פון נדרים ווי ״כקרבן״, ״כמזבח״ און ״כהיכל״ — געבויט אויף קדושת המקדש.',
      'Les chapitres 1–2 fondent la force contraignante des vœux sur la sainteté de l’offrande, de l’Autel et du Héikhal.',
      'Главы 1–2 строят силу обетов на святости жертвы, Жертвенника и Хейхала («как корбан»).',
      'Los capítulos 1–2 fundamentan los votos en la santidad de la ofrenda, el Altar y el Heijal.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      keliId: 'mizbeach_haolah',
      sourceId: 'korbanos_seder',
      shittahKeys: ['altarYesod'],
    },
  },
  {
    id: 'rambam_nedarim_3_13',
    hilchosId: 'nedarim',
    startChapter: 3,
    endChapter: 13,
    relevance: 'related',
    title: l6(
      'Hilchos Nedarim Ch. 3–13 — Scope & Annulment of Sanctuary-Rooted Vows',
      'הלכות נדרים פרקים ג׳–י״ג — פירוש נדרים, התרה והפרה בהשוואה לקדשים',
      'הלכות נדרים פרקים ג׳–י״ג — פירוש נדרים און התרת נדרים',
      'Hilkhot Nédarim chap. 3–13 : portée et annulation des vœux',
      'Законы Недарим гл. 3–13: толкование и разрешение обетов',
      'Hiljot Nedarim caps. 3–13: alcance y anulación de los votos',
    ),
    summary: l6(
      'Expands the laws of vows whose verbal sanctity mirrors consecrated Altar offerings (Ch. 1–2), covering interpretation, sage annulment, and household responsibility.',
      'מרחיב את דיני הנדרים ששורשם בקדושת הקרבן והמזבח (פרקים א׳–ב׳), כולל לשונות בני אדם והתרת נדרים.',
      'ברייטערט אויס די הלכות פון נדרים וואָס שטאַמען פון קדושת קרבן און מזבח (פרקים א׳–ב׳) און התרת נדרים.',
      'Développe les lois des vœux issus de la sainteté des offrandes (chap. 1–2), leur interprétation et leur annulation.',
      'Развивает законы обетов, корнями уходящих в святость жертвоприношения (гл. 1–2), их толкования и отмены.',
      'Desarrolla las leyes de votos arraigados en la santidad sacrificial (caps. 1–2), su interpretación y anulación.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      keliId: 'mizbeach_haolah',
      sourceId: 'korbanos_seder',
      shittahKeys: ['altarYesod'],
    },
  },
  {
    id: 'rambam_nezirus_8',
    hilchosId: 'nezirus',
    startChapter: 8,
    endChapter: 8,
    relevance: 'direct',
    title: l6(
      'Hilchos Nezirus Ch. 8 — Lishkas HaNezirim & Concluding Hair-Shaving Rite',
      'הלכות נזירות פרק ח׳ — לשכת הנזירים, שלושת הקרבנות ותגלחת טהרה',
      'הלכות נזירות פרק ח׳ — לשכת הנזירים, דריי קרבנות און תגלחת הנזיר',
      'Hilkhot Nézirouth chap. 8 : chambre des Nazirim et offrandes de clôture',
      'Законы Незирут гл. 8: палата назореев и обряд завершения обета',
      'Hiljot Nezirut cap. 8: cámara de los Nazirim y ofrendas de conclusión',
    ),
    summary: l6(
      'Chapter 8 details the Nazir’s concluding Temple ritual: bringing Olah, Chatas, and Shelamim to the Azarah and cooking the ram in Lishkas HaNezirim.',
      'פרק ח׳ מפרט את מעמד סיום הנזירות במקדש: הבאת עולה, חטאת ושלמים ובישול האיל בלשכת הנזירים שבעזרת נשים.',
      'פרק ח׳ שילדערט דעם סיום פון נזירות אין מקדש: עולה, חטאת און שלמים און קאָכן דעם איל אין לשכת הנזירים.',
      'Le chapitre 8 décrit le rituel final du Nazir : Ola, Hatath et Chélamim et cuisson du bélier dans la chambre des Nazirim.',
      'Глава 8 описывает завершение обета назорея в Храме: Ола, Хатат, Шламим и варка барана в палате назореев.',
      'El capítulo 8 detalla el rito final del Nazir: Olá, Jatat y Shelamim y cocción del carnero en Lishkat HaNezirim.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'tiglachas_hanazir',
      stepId: 'nazir_three_offerings',
      sourceId: 'tiglachas_hanazir_rite',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_nezirus_1_10',
    hilchosId: 'nezirus',
    startChapter: 1,
    endChapter: 10,
    relevance: 'related',
    title: l6(
      'Hilchos Nezirus — Nazir Vows Leading to Lishkas HaNezirim',
      'הלכות נזירות — קדושת הנזיר המסתיימת בלשכת הנזירים בעזרה',
      'הלכות נזירות — די הלכות פון נזירות און לשכת הנזירים',
      'Hilkhot Nézirouth : lois du vœu de Nazir menant au Sanctuaire',
      'Законы Незирут: законы назорейства, ведущие в палату назореев',
      'Hiljot Nezirut: votos de Nazir que culminan en Lishkat HaNezirim',
    ),
    summary: l6(
      'Governs the vows, grape prohibitions, and corpse-purity laws of the Nazir — all culminating in his offerings and shaving at Lishkas HaNezirim (Ch. 8).',
      'הלכות נדרי הנזירות, איסור היין ושמירת הטהרה המסתיימות בקרבנות ובתגלחת בלשכת הנזירים (פרק ח׳).',
      'הלכות נזירות, איסור וויין און טומאה וואָס ענדיגן זיך מיט קרבנות אין לשכת הנזירים (פרק ח׳).',
      'Régit les vœux, l’abstinence et la pureté du Nazir, culminant dans ses offrandes à la chambre des Nazirim (chap. 8).',
      'Излагает законы обета, воздержания и чистоты назорея, завершающиеся жертвами в палате назореев (гл. 8).',
      'Rige los votos, abstinencia y pureza del Nazir, culminando con sus ofrendas en Lishkat HaNezirim (cap. 8).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'tiglachas_hanazir',
      stepId: 'nazir_three_offerings',
      sourceId: 'tiglachas_hanazir_rite',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_arachin_1_8',
    hilchosId: 'arachin_vacharamim',
    startChapter: 1,
    endChapter: 8,
    relevance: 'direct',
    title: l6(
      'Hilchos Arachin VaCharamim — Temple Upkeep Valuations & Bedek HaBayis',
      'הלכות ערכין וחרמין — שומת בית דין ואוצר בדק הבית',
      'הלכות ערכין וחרמין — שאַצונג פון בית דין און בדק הבית',
      'Hilkhot Arakhin vaHaramim : évaluations et trésor de Bedek HaBayith',
      'Законы Арахин ве-Харамин: оценочные обеты и казна Храма',
      'Hiljot Arajín veJaramim: tasaciones y tesorería del Templo',
    ),
    summary: l6(
      'Pledged valuations, consecrated houses, and fields are appraised by courts and channeled into the Bedek HaBayis treasury for Sanctuary repairs.',
      'נדרי ערכים, הקדש בתים ושדות נישומים בבית דין ומועברים לאוצר בדק הבית לשמירת בניין המקדש וכליו.',
      'ערכין און הקדש־שדות ווערן געשאַצט דורך בית דין און גייען אַריין אין בדק הבית צו פאַרריכטן דעם מקדש.',
      'Les évaluations et biens consacrés sont estimés par le tribunal pour financer l’entretien du Sanctuaire.',
      'Оценочные обеты и посвящённые земли оцениваются судом и направляются в казну ремонта Храма.',
      'Las tasaciones y bienes consagrados son evaluados por el tribunal para el mantenimiento del Santuario.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'arachin_bedek_habayis',
      stepId: 'ab_arachin_vow',
      sourceId: 'arachin_bedek_habayis_rite',
      shittahKeys: [],
    },
  },

  // === SEFER ZERAIM ===
  {
    id: 'rambam_maaser_sheni_1_11',
    hilchosId: 'maaser_sheni',
    startChapter: 1,
    endChapter: 11,
    relevance: 'contextual',
    title: l6(
      'Ma’aser Sheni v’Neta Revai — Eating Sacred Produce Inside Walled Jerusalem',
      'מעשר שני ונטע רבעי — אכילת קדשים בתוך חומות ירושלים',
      'מעשר שני ונטע רבעי — עסן אין ירושלים אינעווייניג פון די מויערן',
      'Ma’asser Chéni : consommer la dîme dans les murs de Jérusalem',
      'Маасер Шени: вкушение второй десятины в стенах Иерусалима',
      'Maaser Shení: consumo sagrado dentro de las murallas de Jerusalén',
    ),
    summary: l6(
      'Second Tithe and fourth-year fruit bring families up to walled Jerusalem to rejoice in holiness before Hashem beside the Beis HaMikdash.',
      'פירות מעשר שני ונטע רבעי מעלים את משפחות ישראל אל תוך חומות ירושלים לשמוח לפני ה׳ בקרבת המקדש.',
      'מעשר שני און נטע רבעי ברענגען אידישע משפחות אַרויף קיין ירושלים זיך צו פרייען לעבן בית המקדש.',
      'La seconde dîme et les fruits de quatrième année réunissent les familles dans Jérusalem près du Sanctuaire.',
      'Вторая десятина и плоды четвёртого года приводят семьи в Иерусалим для трапезы в святости у Храма.',
      'El segundo diezmo y los frutos del cuarto año reúnen a las familias en Jerusalén junto al Santuario.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'mount',
      sourceId: 'ten_laws_jerusalem',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_bikkurim_1_4',
    hilchosId: 'bikkurim',
    startChapter: 1,
    endChapter: 4,
    relevance: 'direct',
    title: l6(
      'Hilchos Bikkurim Ch. 1–4 — Golden-Horned Ox, Flute Procession & Mikra Bikkurim',
      'הלכות ביכורים פרקים א׳–ד׳ — השור, החליל ומקרא ביכורים בעזרה',
      'הלכות ביכורים פרקים א׳–ד׳ — דער אָקס, חליל און מקרא ביכורים',
      'Hilkhot Bikkourim chap. 1–4 : cortège des prémices et récitation à l’Autel',
      'Законы Бикурим гл. 1–4: шествие с первинками и чтение у Жертвенника',
      'Hiljot Bikurim caps. 1–4: procesión de primicias y recitación ante el Altar',
    ),
    summary: l6(
      'Pilgrims march behind the olive-crowned ox and flute players into Jerusalem, shoulder their Seven-Species baskets, and recite Arami Oved Avi before the Altar.',
      'עולי הביכורים צועדים אחר השור והחליל, נושאים טנא שבעת המינים על הכתף וקוראים מקרא ביכורים לפני המזבח.',
      'די עולי ביכורים שפּאַצירן נאָכן שור און חליל, טראָגן דעם טנא אויפן אַקסל און זאָגן מקרא ביכורים ביים מזבח.',
      'Les pèlerins avancent derrière le bœuf aux cornes dorées et récitent le texte des Bikkourim devant l’Autel.',
      'Паломники идут за волом с позолоченными рогами под звуки флейты и читают отрывок Бикурим у Жертвенника.',
      'Los peregrinos marchan tras el buey de cuernos dorados con flautas y recitan ante el Altar.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'altar',
      eventId: 'shavuos',
      stepId: 'shavuos_mikra_bikkurim',
      storyId: 'agrippas_bikkurim',
      sourceId: 'azarah',
      shittahKeys: ['bikkurimBasketTiming'],
    },
  },
  {
    id: 'rambam_bikkurim_5_12',
    hilchosId: 'bikkurim',
    startChapter: 5,
    endChapter: 12,
    relevance: 'related',
    title: l6(
      'Hilchos Bikkurim Ch. 5–12 — Challah, Priestly Gifts & Sustaining the Kohanim',
      'הלכות ביכורים פרקים ה׳–י״ב — חלה, מתנות כהונה ופדיון הבן',
      'הלכות ביכורים פרקים ה׳–י״ב — חלה, מתנות כהונה און פדיון הבן',
      'Hilkhot Bikkourim chap. 5–12 : Halla et dons aux Kohanim',
      'Законы Бикурим гл. 5–12: Хала и дары коэнам',
      'Hiljot Bikurim caps. 5–12: Jalá y dones sacerdotales',
    ),
    summary: l6(
      'Codifies Challah, Zeroa/Lechayayim/Keivah, Reishis HaGez, and Pidyon HaBen — the priestly gifts sustaining the Kohanim who serve in the Sanctuary.',
      'מפרט את מצוות החלה, הזרוע הלחיים והקיבה, ראשית הגז ופדיון הבן — מתנות הכהונה המקיימות את משרתי המקדש.',
      'חלה, זרוע לחיים וקיבה, ראשית הגז און פדיון הבן — די מתנות כהונה וואָס האַלטן אויס די כהנים.',
      'Codifie la Halla et les dons sacerdotaux qui soutiennent les Kohanim attachés au service du Sanctuaire.',
      'Излагает законы Халы и даров, поддерживающих коэнов, служащих в Святилище.',
      'Codifica la Jalá y los dones sacerdotales que sostienen a los Kohanim del Santuario.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      sourceId: 'mishmaros_hierarchy',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_shemitah_10',
    hilchosId: 'shemitah_veyovel',
    startChapter: 10,
    endChapter: 10,
    relevance: 'direct',
    title: l6(
      'Shemitah VeYovel Ch. 10 — Sanhedrin’s First-Temple Yovel Shofar',
      'הלכות שמיטה ויובל פרק י׳ — שופר היובל בבית דין הגדול בימי בית ראשון',
      'הלכות שמיטה ויובל פרק י׳ — דער יובל־שופר אין בית ראשון',
      'Chémita véYovel chap. 10 : Chofar du Jubilé au Premier Temple',
      'Шмита ве-Йовель гл. 10: шофар Юбилейного года в Первом Храме',
      'Shemitá y Iovel cap. 10: Shofar del Jubileo en el Primer Templo',
    ),
    summary: l6(
      'Chapter 10 details the Jubilee Shofar sounded by the Great Sanhedrin on Yom Kippur during the First Temple era (10:8 notes Yovel ceased after the tribes’ exile).',
      'פרק י׳ מתאר את תקיעת שופר היובל בידי הסנהדרין ביום הכיפורים בימי בית ראשון (וב־י׳, ח׳ מבואר שבבית שני לא נהג יובל).',
      'פרק י׳ שילדערט דעם יובל־שופר דורך דער סנהדרין יום כיפור אין בית ראשון (אין בית שני האָט יובל ניט געגאָלטן).',
      'Le chapitre 10 décrit la sonnerie du Chofar du Yovel par le Sanhédrin à l’époque du Premier Temple (10:8).',
      'Глава 10 описывает трубление Сангедрина в шофар Йовеля в эпоху Первого Храма (10:8 отмечает, что во Втором Храме Йовель не действовал).',
      'El capítulo 10 detalla el toque del Shofar de Iovel por el Sanedrín durante el Primer Templo (10:8).',
    ),
    action: {
      era: 'bayis_rishon',
      cameraPreset: 'chambers',
      eventId: 'yovel',
      stepId: 'yovel_shofar',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: ['mikdashShofar'],
    },
  },
  {
    id: 'rambam_shemitah_13',
    hilchosId: 'shemitah_veyovel',
    startChapter: 13,
    endChapter: 13,
    relevance: 'direct',
    title: l6(
      'Shemitah VeYovel Ch. 13 — Cities of the Levi’im & Eternal Dedication to Hashem',
      'הלכות שמיטה ויובל פרק י״ג — ערי הלויים וייעוד שבט לוי למקדש',
      'הלכות שמיטה ויובל פרק י״ג — ערי הלויים און די מדרגה פון שבט לוי',
      'Chémita véYovel chap. 13 : villes lévitiques et consécration de Lévi',
      'Шмита ве-Йовель гл. 13: города левитов и посвящение колена Леви',
      'Shemitá y Iovel cap. 13: ciudades levíticas y consagración de Leví',
    ),
    summary: l6(
      'Closes Sefer Zeraim with the 48 Levite cities and the celebrated declaration that every soul who dedicates itself to Hashem becomes Kodesh Kodashim like the tribe of Levi.',
      'חותם את ספר זרעים במ״ח ערי הלויים ובמעלת שבט לוי וכל איש שנדבה רוחו לעמוד לפני ה׳ לשרתו ולהיות קודש קודשים.',
      'פאַרענדיגט ספר זרעים מיט די 48 ערי הלויים און דעם באַרימטן סיום וועגן שבט לוי און יעדן וואָס גיט זיך איבער צו ה׳.',
      'Clôt le Séfer Zéra’im sur les 48 villes lévitiques et la haute vocation spirituelle de la tribu de Lévi.',
      'Завершает Сефер Зраим законами 48 городов левитов и знаменитыми словами о служении колена Леви и каждого праведника.',
      'Concluye Sefer Zeraim con las 48 ciudades levíticas y la elevada vocación de la tribu de Leví.',
    ),
    action: {
      era: 'bayis_rishon',
      cameraPreset: 'chambers',
      sourceId: 'leviim_roles_training',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_shemitah_1_12',
    hilchosId: 'shemitah_veyovel',
    startChapter: 1,
    endChapter: 12,
    relevance: 'related',
    title: l6(
      'Shemitah VeYovel — Sabbatical Rest & Jubilee Covenant of the Land',
      'הלכות שמיטה ויובל — שבת הארץ, שמיטת כספים ושנת היובל',
      'הלכות שמיטה ויובל — שבת הארץ און דער יובל־שופר',
      'Chémita véYovel : repos sabbatique de la terre et Jubilé',
      'Шмита ве-Йовель: субботний покой земли и Юбилейный год',
      'Shemitá y Iovel: descanso sabático de la tierra y Jubileo',
    ),
    summary: l6(
      'Governs the seven-year Shemitah cycle and the First-Temple Jubilee restoration proclaimed by the Sanhedrin’s Yom Kippur Shofar (Ch. 10).',
      'הלכות שנת השמיטה והיובל שנהג בימי בית ראשון והוכרז בתקיעת שופר הסנהדרין ביום הכיפורים (פרק י׳).',
      'הלכות שמיטה און דער יובל פון בית ראשון מיטן שופר פון דער סנהדרין יום כיפור (פרק י׳).',
      'Régit le cycle sabbatique et le Jubilé proclamé par le Sanhédrin à l’époque du Premier Temple (chap. 10).',
      'Излагает законы Шмиты и Йовеля эпохи Первого Храма, провозглашаемого шофаром Сангедрина (гл. 10).',
      'Rige el ciclo sabático y el Jubileo proclamado por el Sanedrín durante el Primer Templo (cap. 10).',
    ),
    action: {
      era: 'bayis_rishon',
      cameraPreset: 'chambers',
      eventId: 'yovel',
      stepId: 'yovel_shofar',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: ['mikdashShofar'],
    },
  },

  // === SEFER ZEMANIM ===
  {
    id: 'rambam_shevisas_asor_1_3',
    hilchosId: 'shevisas_asor',
    startChapter: 1,
    endChapter: 3,
    relevance: 'contextual',
    title: l6(
      'Shevisas Asor — Day of Atonement & The Sanctuary’s Holiest Hour',
      'הלכות שביתת עשור — קדושת יום הכיפורים ועבודת הכהן הגדול',
      'הלכות שביתת עשור — קדושת יום כיפור און עבודת הכהן הגדול',
      'Chévithath Assor : sainteté de Yom Kippour et service du Sanctuaire',
      'Швитат Асор: святость Йом Кипура и служение в Храме',
      'Shevitat Asor: santidad de Iom Kipur y servicio del Santuario',
    ),
    summary: l6(
      'While Israel fasts and afflicts its soul on 10 Tishrei, the Kohen Gadol enters the Kodesh HaKodashim to secure atonement for the nation.',
      'בעוד כל ישראל מתענים בעשירי בתשרי, נכנס הכהן הגדול לפני ולפנים לכפר על כלל ישראל.',
      'בעת גאַנץ כלל ישראל פאַסט י׳ תשרי, גייט דער כהן גדול אַריין אין קודש הקודשים צו ברענגען כפרה.',
      'Tandis qu’Israël jeûne le 10 Tichri, le Kohen Gadol pénètre dans le Saint des Saints pour obtenir le pardon.',
      'Пока весь Израиль постится 10 Тишрея, первосвященник входит в Святая Святых ради искупления народа.',
      'Mientras Israel ayuna el 10 de Tishrei, el Kohén Gadol entra al Kódesh HaKodashim para obtener expiación.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'ark',
      sequenceId: 'yom_kippur',
      stageId: 'white_linen',
      sourceId: 'kodesh_hakodashim',
      shittahKeys: ['bigdeiLavanGrade'],
    },
  },
  {
    id: 'rambam_chametz_1_9',
    hilchosId: 'chametz_umatzah',
    startChapter: 1,
    endChapter: 9,
    relevance: 'contextual',
    title: l6(
      'Chametz u’Matzah — Erev Pesach, Korban Pesach & Seder Night',
      'הלכות חמץ ומצה — ערב פסח, קרבן הפסח והגדת ליל הסדר',
      'הלכות חמץ ומצה — ערב פסח, קרבן פסח און סדר־נאַכט',
      'Hamets ouMatsa : veille de Pessa’h, offrande pascale et Séder',
      'Хамец у-Маца: канун Песаха, пасхальная жертва и пасхальный Седер',
      'Jametz uMatzá: víspera de Pesaj, cordero pascual y noche del Séder',
    ),
    summary: l6(
      'Preparing Jerusalem for Pesach culminates on 14 Nissan with the Korban Pesach in the Azarah and eating roasted lamb, Matzah, and Maror that evening.',
      'ביעור החמץ בערב פסח מתאחד עם שחיטת קרבן הפסח בעזרה ואכילתו בליל הסדר על מצות ומרורים.',
      'ביעור חמץ ערב פסח פאַרבינדט זיך מיט שחיטת קרבן פסח אין עזרה און דעם סדר־נאַכט אין ירושלים.',
      'La veille de Pessa’h culmine avec l’offrande pascale dans la Azara suivie du repas du Séder à Jérusalem.',
      'Канун Песаха завершается принесением пасхальной жертвы в Азаре и трапезой с мацой и марором в Иерусалиме.',
      'La víspera de Pesaj culmina con la ofrenda pascual en la Azará seguida de la cena del Séder en Jerusalén.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      eventId: 'pesach',
      stepId: 'pesach_hallel',
      sourceId: 'avodah_mizrak',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_shofar_sukkah_1',
    hilchosId: 'shofar_sukkah_lulav',
    startChapter: 1,
    endChapter: 1,
    relevance: 'direct',
    title: l6(
      'Shofar, Sukkah v’Lulav Ch. 1 — Bent Ram’s Shofar (1:1, 1:6) & Temple Shofar Dispute',
      'הלכות שופר וסוכה ולולב פרק א׳ — שופר של איל כפוף (א׳, א׳) וציפוי זהב (א׳, ו׳)',
      'הלכות שופר, סוכה ולולב פרק א׳ — אַ קרומער ווידער־שופר (א׳, א׳) און גאָלד־ציפוי (א׳, ו׳)',
      'Chofar, Soukka et Loulav chap. 1 : Chofar de bélier recourbé (1:1, 1:6)',
      'Шофар, Сукка и Лулав гл. 1: изогнутый бараний шофар (1:1, 1:6)',
      'Shofar, Sucá y Lulav cap. 1: Shofar curvo de carnero (1:1, 1:6)',
    ),
    summary: l6(
      'Rambam (1:1) mandates a bent ram’s horn for Rosh Hashanah (whereas Mishnah Rosh Hashanah 3:3 describes a straight ibex horn in the Temple), and both agree gold may not cover the mouthpiece where lips touch (1:6; Rosh Hashanah 27a).',
      'הרמב״ם פוסק בפרק א׳ (א׳) שופר של איל כפוף לראש השנה — לעומת שופר היעל הפשוט שבמקדש במשנת ראש השנה ג׳, ג׳ — ובשניהם אין מצפים זהב במקום הנחת הפה (א׳, ו׳; ראש השנה כ״ז ע״א).',
      'דער רמב״ם פּסקנט אַ קרומען ווידער־שופר אויף ראש השנה (א׳, א׳) — אַנטקעגן דעם פשוטן יעל־שופר פונעם מקדש אין משנה ר״ה ג׳, ג׳ — און ביידע זיינען מסכים אַז מען טאָר נישט ציפּויען מיט גאָלד ביים אָרט פון מויל (א׳, ו׳; ר״ה כ״ז ע״א).',
      'Rambam (1:1) exige une corne de bélier recourbée (contrairement à la corne droite de bouquetin du Temple dans Michna Roch Hachana 3:3), et tous deux excluent l’or là où reposent les lèvres (1:6 ; Roch Hachana 27a).',
      'Рамбам (1:1) предписывает изогнутый бараний рог (в отличие от прямого храмового рога горного козла в Мишне Рош а-Шана 3:3), но оба исключают золото в месте прикосновения губ (1:6; Рош а-Шана 27а).',
      'Rambam (1:1) prescribe un cuerno curvo de carnero (frente al cuerno recto de cabra montés del Templo en Mishná Rosh Hashaná 3:3), y ambos excluyen el oro donde se apoyan los labios (1:6; Rosh Hashaná 27a).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      eventId: 'rosh_hashanah',
      stepId: 'rh_shofar_trumpets',
      keliId: 'chatzotzros_instruments',
      sourceId: 'avodah_chatzotzros',
      shittahKeys: ['mikdashShofar'],
    },
  },
  {
    id: 'rambam_shofar_sukkah_7_8',
    hilchosId: 'shofar_sukkah_lulav',
    startChapter: 7,
    endChapter: 8,
    relevance: 'direct',
    title: l6(
      'Shofar, Sukkah v’Lulav Ch. 7–8 — Seven-Day Lulav, Aravah & Simchas Beis HaSho’evah',
      'הלכות שופר וסוכה ולולב פרקים ז׳–ח׳ — לולב כל שבעה, ערבה ושמחת בית השואבה',
      'הלכות שופר, סוכה ולולב פרקים ז׳–ח׳ — לולב כל שבעה און בית השואבה',
      'Chofar, Soukka et Loulav chap. 7–8 : Loulav sept jours et Sim’hath Beith HaChoéva',
      'Шофар, Сукка и Лулав гл. 7–8: Лулав семь дней, ива и Симхат Бейт а-Шоэва',
      'Shofar, Sucá y Lulav caps. 7–8: Lulav siete días y Simjat Beit HaShoevá',
    ),
    summary: l6(
      'Chapters 7–8 detail taking the Four Species all seven days in the Mikdash, the willow Altar circuits, and the soaring joy of Simchas Beis HaSho’evah.',
      'פרקים ז׳–ח׳ מפרטים נטילת לולב שבעה ימים במקדש, הקפת המזבח בערבה ושמחת בית השואבה המרוממת.',
      'פרקים ז׳–ח׳ באַשרייבן לולב אַלע זיבן טעג אין מקדש, ערבה ביים מזבח און שמחת בית השואבה.',
      'Les chapitres 7–8 décrivent les Quatre Espèces sept jours au Temple, les tours d’Autel et Sim’hath Beith HaChoéva.',
      'Главы 7–8 описывают Лулав все семь дней в Храме, обходы с ивами вокруг Жертвенника и Симхат Бейт а-Шоэва.',
      'Los capítulos 7–8 detallan las Cuatro Especies siete días en el Templo, circuitos con sauces y Simjat Beit HaShoevá.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'sukkos',
      stepId: 'sukkos_torch_dance',
      storyId: 'rabban_gamliel_shohevah',
      keliId: 'shohevah_lampstands',
      sourceId: 'shohevah_lampstands',
      shittahKeys: ['mikdashShofar', 'sukkosAravahCircuit'],
    },
  },
  {
    id: 'rambam_shofar_sukkah_2_6',
    hilchosId: 'shofar_sukkah_lulav',
    startChapter: 2,
    endChapter: 6,
    relevance: 'related',
    title: l6(
      'Shofar, Sukkah v’Lulav Ch. 2–6 — Festival Shofar & Sukkah Rejoicing in Jerusalem',
      'הלכות שופר וסוכה ולולב פרקים ב׳–ו׳ — מצוות השופר והסוכה ברגל',
      'הלכות שופר, סוכה ולולב פרקים ב׳–ו׳ — שופר און סוכה אום יום טוב',
      'Chofar, Soukka et Loulav chap. 2–6 : lois du Chofar et de la Soukka',
      'Шофар, Сукка и Лулав гл. 2–6: законы шофара и сукки в праздники',
      'Shofar, Sucá y Lulav caps. 2–6: leyes del Shofar y la Sucá festiva',
    ),
    summary: l6(
      'Covers Shofar blasts and building kosher Sukkos for the pilgrimage crowds filling Jerusalem ahead of Simchas Beis HaSho’evah (Ch. 7–8).',
      'הלכות תקיעת שופר ובניין הסוכה להמוני עולי הרגל בירושלים לקראת שמחת בית השואבה (פרקים ז׳–ח׳).',
      'הלכות שופר און סוכה פאַר די עולי רגלים אין ירושלים צו שמחת בית השואבה (פרקים ז׳–ח׳).',
      'Lois du Chofar et de la Soukka pour les pèlerins réunis à Jérusalem autour du Sanctuaire (chap. 7–8).',
      'Законы трубления в шофар и устройства сукки для паломников Иерусалима к Симхат Бейт а-Шоэва (гл. 7–8).',
      'Leyes del Shofar y la Sucá para los peregrinos reunidos en Jerusalén ante Simjat Beit HaShoevá (caps. 7–8).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'sukkos',
      stepId: 'sukkos_torch_dance',
      storyId: 'rabban_gamliel_shohevah',
      keliId: 'shohevah_lampstands',
      sourceId: 'shohevah_lampstands',
      shittahKeys: ['mikdashShofar', 'sukkosAravahCircuit'],
    },
  },
  {
    id: 'rambam_shekalim_1_4',
    hilchosId: 'shekalim',
    startChapter: 1,
    endChapter: 4,
    relevance: 'direct',
    title: l6(
      'Hilchos Shekalim — Annual Half-Shekel, Three Baskets & Thirteen Shofaros',
      'הלכות שקלים — מחצית השקל, תרומת הלשכה ושלושה עשר השופרות',
      'הלכות שקלים — מחצית השקל, תרומת הלשכה און די י״ג שופרות',
      'Hilkhot Chékalim : demi-chekel annuel, trois corbeilles et treize troncs',
      'Законы Шкалим: полшекеля, три корзины и тринадцать шофаров',
      'Hiljot Shekalim: medio shékel anual, tres cestas y trece cofres',
    ),
    summary: l6(
      'Every Jew contributes half a shekel in Adar; three times yearly coins are drawn from the vault to fund communal Tamid and Musaf offerings.',
      'כל ישראל נותנים מחצית השקל באדר, ושלוש פעמים בשנה תורמים את הלשכה לקניית קרבנות הציבור.',
      'יעדער איד גיט מחצית השקל אין אדר, און דריי מאָל אַ יאָר טוט מען תרומת הלשכה פאַר קרבנות ציבור.',
      'Chaque Juif verse un demi-chekel en Adar ; trois fois l’an on prélève les fonds pour les offrandes publiques.',
      'Каждый еврей вносит полшекеля в Адаре; трижды в год из казны изымают средства на общественные жертвы.',
      'Cada judío aporta medio shékel en Adar; tres veces al año se extraen fondos para las ofrendas públicas.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      eventId: 'shekalim_lishkah',
      stepId: 'shekalim_tables',
      storyId: 'sefiras_hashekel_vault',
      keliId: 'thirteen_shofaros',
      sourceId: 'shekalim_terumas_halishkah',
      shittahKeys: ['shofarosBirdChests'],
    },
  },
  {
    id: 'rambam_kiddush_1_5',
    hilchosId: 'kiddush_hachodesh',
    startChapter: 1,
    endChapter: 5,
    relevance: 'direct',
    title: l6(
      'Kiddush HaChodesh Ch. 1–5 — Sanhedrin New Moon Court & Olive-Wood Beacons',
      'הלכות קידוש החודש פרקים א׳–ה׳ — בית דין הגדול, עדות החודש והמשואות',
      'הלכות קידוש החודש פרקים א׳–ה׳ — דער בית דין, עדות החודש און משואות',
      'Kiddouch Ha’Hodech chap. 1–5 : tribunal de la nouvelle lune et signaux de feu',
      'Кидуш а-Ходеш гл. 1–5: суд новолуния и сигнальные костры на вершинах',
      'Kidush HaJodesh caps. 1–5: tribunal de luna nueva y antorchas de señalización',
    ),
    summary: l6(
      'The Great Sanhedrin cross-examines crescent-moon witnesses in Jerusalem, proclaims “Mekudash!”, and sends fire beacons from Har HaMishchah to Babylon.',
      'בית דין הגדול בודק את עדי הלבנה, מכריז ״מקודש!״ ומשיא משואות מהר המשחה עד גולת בבל.',
      'דער בית דין הגדול פּרופט די עדי החודש, רופט אויס ״מקודש!״ און צינדט אָן משואות פון הר הזיתים.',
      'Le Grand Sanhédrin interroge les témoins du croissant lunaire, proclame « Mékoudach ! » et allume les signaux.',
      'Великий Сангедрин допрашивает свидетелей нового месяца, возглашает «Мекудаш!» и зажигает сигнальные огни.',
      'El Gran Sanedrín examina a los testigos de la luna nueva, proclama «¡Mekudash!» y enciende las señales.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      eventId: 'kiddush_hachodesh',
      stepId: 'kh_mekudash',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_kiddush_6_19',
    hilchosId: 'kiddush_hachodesh',
    startChapter: 6,
    endChapter: 19,
    relevance: 'related',
    title: l6(
      'Kiddush HaChodesh Ch. 6–19 — Astronomical Calculations Supporting the Sanhedrin Court',
      'הלכות קידוש החודש פרקים ו׳–י״ט — חשבון המולדות וראיית הלבנה לבית דין',
      'הלכות קידוש החודש פרקים ו׳–י״ט — חשבונות הלבנה פאַרן בית דין הגדול',
      'Kiddouch Ha’Hodech chap. 6–19 : calculs astronomiques du calendrier sacré',
      'Кидуш а-Ходеш гл. 6–19: астрономические расчёты календаря Сангедрина',
      'Kidush HaJodesh caps. 6–19: cálculos astronómicos del calendario del Sanedrín',
    ),
    summary: l6(
      'Mathematical astronomy used by the Great Sanhedrin to verify crescent sightings and fix the calendar of Sanctuary Rosh Chodesh and festival offerings.',
      'חשבונות התכונה שבהם בדקה הסנהדרין את עדי הלבנה וקבעה את מועדי קרבנות המוספין במקדש.',
      'די אסטראָנאָמישע חשבונות מיט וועלכע די סנהדרין האָט געפּרופט די עדי החודש פאַר די מועדים.',
      'Calculs astronomiques employés par le Sanhédrin pour vérifier les témoins et fixer le calendrier des offrandes.',
      'Астрономические расчёты, которыми Сангедрин проверял свидетелей и устанавливал календарь храмовых праздников.',
      'Cálculos astronómicos empleados por el Sanedrín para verificar testigos y fijar el calendario de ofrendas.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      eventId: 'kiddush_hachodesh',
      stepId: 'kh_mekudash',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_taaniyos_1',
    hilchosId: 'taaniyos',
    startChapter: 1,
    endChapter: 1,
    relevance: 'direct',
    title: l6(
      'Hilchos Ta’aniyos Ch. 1 — Silver Trumpets Summoning Prayer in Distress',
      'הלכות תעניות פרק א׳ — תקיעת חצוצרות הכסף במקדש בעת צרה',
      'הלכות תעניות פרק א׳ — זילבערנע חצוצרות בעת צרה אין בית המקדש',
      'Hilkhot Ta’anioth chap. 1 : trompettes d’argent en temps de détresse',
      'Законы Таанийот гл. 1: серебряные трубы в час бедствия',
      'Hiljot Taaniot cap. 1: trompetas de plata en tiempos de aflicción',
    ),
    summary: l6(
      'Chapter 1 codifies the Torah command (Bamidbar 10:9) to sound the silver Chatzotzros trumpets and cry out before Hashem whenever distress befalls Israel.',
      'פרק א׳ קובע את מצוות העשה מהתורה לזעוק ולהריע בחצוצרות הכסף (במדבר י׳, ט׳) על כל צרה שתבוא על הציבור.',
      'פרק א׳ באַפעלט צו שרייען און בלאָזן אין די זילבערנע חצוצרות (במדבר י׳, ט׳) ביי יעדער צרה.',
      'Le chapitre 1 codifie le commandement de sonner des trompettes d’argent (Nombres 10:9) et de prier en temps d’épreuve.',
      'Глава 1 излагает заповедь трубить в серебряные трубы (Бамидбар 10:9) и взывать в молитве при общественном бедствии.',
      'El capítulo 1 codifica el precepto de tocar las trompetas de plata (Bamidbar 10:9) y clamar ante la aflicción.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      eventId: 'maamad_taanis',
      stepId: 'maamad_fast_trumpets',
      sourceId: 'avodah_chatzotzros',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_taaniyos_5',
    hilchosId: 'taaniyos',
    startChapter: 5,
    endChapter: 5,
    relevance: 'direct',
    title: l6(
      'Hilchos Ta’aniyos Ch. 5 — The Four Fasts of the Churban & Remembrance of Jerusalem (5:12)',
      'הלכות תעניות פרק ה׳ — ארבעת צומות החורבן וזכר ירושלים (ה׳, י״ב)',
      'הלכות תעניות פרק ה׳ — די פיר צומות פונעם חורבן און זכר לחורבן (ה׳, י״ב)',
      'Hilkhot Ta’anioth chap. 5 : les quatre jeûnes du Temple et le souvenir de Jérusalem (5:12)',
      'Законы Таанийот гл. 5: четыре поста разрушения Храма и память об Иерусалиме (5:12)',
      'Hiljot Taaniot cap. 5: los cuatro ayunos del Templo y el recuerdo de Jerusalén (5:12)',
    ),
    summary: l6(
      'Chapter 5 codifies the four fasts mourning the siege, breach, and destruction of the Beis HaMikdash, plus the timeless customs remembering Jerusalem (5:12–14).',
      'פרק ה׳ קובע את ארבעת הצומות על המצור, הבקעת העיר וחורבן שני בתי המקדש, ותקנות זכר לחורבן בירושלים (ה׳, י״ב–י״ד).',
      'פרק ה׳ שילדערט די פיר צומות אויפן חורבן בית המקדש און די תקנות פון זכר לחורבן (ה׳, י״ב–י״ד).',
      'Le chapitre 5 codifie les quatre jeûnes du deuil du Temple ainsi que les coutumes perpétuant le souvenir de Jérusalem (5:12).',
      'Глава 5 излагает законы четырёх постов о разрушении Храма и обычаи вечной памяти об Иерусалиме (5:12–14).',
      'El capítulo 5 codifica los cuatro ayunos por la destrucción del Templo y las costumbres en memoria de Jerusalén (5:12).',
    ),
    action: {
      era: 'bayis_rishon',
      cameraPreset: 'mount',
      storyId: 'tishah_beav',
      sourceId: 'tishah_beav_churban',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_taaniyos_2_4',
    hilchosId: 'taaniyos',
    startChapter: 2,
    endChapter: 4,
    relevance: 'related',
    title: l6(
      'Hilchos Ta’aniyos Ch. 2–4 — Public Fast Orders & Shofar/Trumpet Responses',
      'הלכות תעניות פרקים ב׳–ד׳ — סדר התעניות, השופרות ותפילת הציבור',
      'הלכות תעניות פרקים ב׳–ד׳ — סדר התעניות און תפילת הציבור',
      'Hilkhot Ta’anioth chap. 2–4 : ordre des jeûnes publics et prières',
      'Законы Таанийот гл. 2–4: порядок общественных постов и молитв',
      'Hiljot Taaniot caps. 2–4: orden de los ayunos públicos y plegarias',
    ),
    summary: l6(
      'Outlines communal fasts for rain and deliverance, distinguishing Temple trumpet responses from public square Shofar blasts.',
      'מפרט את סדר התעניות על הגשמים והצרות ומבחין בין תקיעות החצוצרות במקדש לשופרות ברחובה של עיר.',
      'שילדערט די תעניות על הגשמים און דעם חילוק צווישן חצוצרות אין מקדש און שופרות אין שטאָט.',
      'Décrit les jeûnes publics pour la pluie et distingue les sonneries de trompettes du Temple des Chofaroth publics.',
      'Описывает общественные посты о дожде и различает храмовые трубы от шофаров на городской площади.',
      'Describe los ayunos públicos por lluvia y distingue las trompetas del Templo de los shofarot en la plaza.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      eventId: 'maamad_taanis',
      stepId: 'maamad_fast_trumpets',
      sourceId: 'maamados_delegations',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_megillah_chanukah_3_4',
    hilchosId: 'megillah_chanukah',
    startChapter: 3,
    endChapter: 4,
    relevance: 'direct',
    title: l6(
      'Megillah v’Chanukah Ch. 3–4 — Rededicating the Second Temple & Menorah Miracle',
      'הלכות מגילה וחנוכה פרקים ג׳–ד׳ — טיהור בית שני ונס המנורה בימי החשמונאים',
      'הלכות מגילה וחנוכה פרקים ג׳–ד׳ — טיהור בית שני און דער נס פון דער מנורה',
      'Méguila et Hanouka chap. 3–4 : purification du Second Temple et Ménorah',
      'Мегила и Ханука гл. 3–4: очищение Второго Храма и чудо Меноры',
      'Meguilá y Janucá caps. 3–4: purificación del Segundo Templo y Menorá',
    ),
    summary: l6(
      'Chapters 3–4 celebrate the Hasmonean victory on 25 Kislev, the rededication of the Mizbeach, and the eight-day miracle of the pure olive oil.',
      'פרקים ג׳–ד׳ חוגגים את ניצחון החשמונאים בכ״ה בכסלו, טיהור המזבח ונס פך השמן במנורת ההיכל.',
      'פרקים ג׳–ד׳ פייערן דעם נצחון פון די חשמונאים כ״ה כסלו און דעם אַכט־טאָגיגן נס פון דער מנורה.',
      'Les chapitres 3–4 célèbrent la victoire des Hasmonéens le 25 Kislev, le nouvel Autel et le miracle de l’huile.',
      'Главы 3–4 посвящены победе Хасмонеев 25 Кислева, обновлению Жертвенника и восьмидневному чуду Меноры.',
      'Los capítulos 3–4 celebran la victoria jashmonea del 25 de Kislev, el nuevo Altar y el milagro de la Menorá.',
    ),
    action: {
      era: 'bayis_sheni_ezra',
      cameraPreset: 'menorah',
      eventId: 'chanukah_kislev',
      stepId: 'chanukah_cruse_of_oil',
      storyId: 'chanukah_menorah',
      keliId: 'menorah',
      sourceId: 'ezra_hasmonean_menorah',
      shittahKeys: ['menorahEmergency'],
    },
  },
  {
    id: 'rambam_megillah_chanukah_1_2',
    hilchosId: 'megillah_chanukah',
    startChapter: 1,
    endChapter: 2,
    relevance: 'related',
    title: l6(
      'Megillah v’Chanukah Ch. 1–2 — Reading Megillas Esther & Walled Jerusalem',
      'הלכות מגילה וחנוכה פרקים א׳–ב׳ — מקרא מגילה וקדושת ירושלים המוקפת חומה',
      'הלכות מגילה וחנוכה פרקים א׳–ב׳ — מגילת אסתר און ירושלים מוקפת חומה',
      'Méguila et Hanouka chap. 1–2 : lecture de la Méguila et Jérusalem fortifiée',
      'Мегила и Ханука гл. 1–2: чтение Мегилы и окружённый стеной Иерусалим',
      'Meguilá y Janucá caps. 1–2: lectura de Meguilá y Jerusalén amurallada',
    ),
    summary: l6(
      'Chapters 1–2 establish Purim reading rules distinguishing walled cities like Jerusalem — celebrating Israel’s deliverance ahead of the Second Temple’s rebuilding.',
      'פרקים א׳–ב׳ קובעים את הלכות קריאת המגילה וייחודה של ירושלים המוקפת חומה ערב השלמת בניין בית שני.',
      'פרקים א׳–ב׳ שטעלן פעסט די הלכות פון מגילה און דעם ייחוס פון ירושלים המוקפת חומה.',
      'Les chapitres 1–2 fixent la lecture de Pourim et le statut des villes fortifiées telle Jérusalem avant l’achèvement du Second Temple.',
      'Главы 1–2 излагают законы чтения Мегилы и особый статус Иерусалима, окружённого стеной со времён Йеошуа.',
      'Los capítulos 1–2 rigen la lectura de Purim y el estatus de ciudades amuralladas como Jerusalén.',
    ),
    action: {
      era: 'bayis_sheni_ezra',
      cameraPreset: 'mount',
      sourceId: 'ten_laws_jerusalem',
      shittahKeys: [],
    },
  },

  // === SEFER NASHIM & SEFER AHAVAH ===
  {
    id: 'rambam_sotah_1_4',
    hilchosId: 'sotah',
    startChapter: 1,
    endChapter: 4,
    relevance: 'direct',
    title: l6(
      'Hilchos Sotah — Sha’ar Nikanor, Kiyor Water & Restoring Shalom Bayis',
      'הלכות סוטה — שער ניקנור, מי הכיור, עפר המשכן ושלום בית',
      'הלכות סוטה — שער ניקנור, מי הכיור און שלום בית',
      'Hilkhot Sota : porte de Nikanor, eau du Kiyor et paix du foyer',
      'Законы Соты: ворота Никанора, вода Кийора и мир в семье',
      'Hiljot Sotá: puerta de Nikanor, agua del Kiyor y paz conyugal',
    ),
    summary: l6(
      'The Great Sanhedrin counsels the couple before the Kohen draws holy water from the Kiyor and sanctuary earth at Sha’ar Nikanor to restore peace.',
      'הסנהדרין מנסה להשיב שלום קודם שהכהן שואב ממי הכיור ומעפר קרקע ההיכל בשער ניקנור למען שלום בית.',
      'די סנהדרין פּרואווט מאַכן שלום איידער דער כהן נעמט מי הכיור און ערד פונעם משכן ביים שער ניקנור.',
      'Le Sanhédrin cherche la réconciliation avant que le Kohen ne puise l’eau du Kiyor et la terre du Sanctuaire.',
      'Сангедрин стремится восстановить мир, прежде чем коэн возьмёт воду из Кийора и землю Святилища у ворот Никанора.',
      'El Sanedrín procura la reconciliación antes de que el Kohén tome agua del Kiyor y tierra del Santuario.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'inner',
      eventId: 'seder_hasotah',
      stepId: 'sotah_nikanor_stand',
      storyId: 'helene_golden_nivreshes',
      sourceId: 'seder_hasotah_rite',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_tefillah_14_15',
    hilchosId: 'tefillah',
    startChapter: 14,
    endChapter: 15,
    relevance: 'direct',
    title: l6(
      'Tefillah Ch. 14–15 — Birkas Kohanim on the Ulam Steps',
      'הלכות תפילה פרקים י״ד–ט״ו — ברכת כהנים על מעלות האולם במקדש',
      'הלכות תפילה פרקים י״ד–ט״ו — ברכת כהנים אויף די מעלות האולם',
      'Téfila chap. 14–15 : Birkath Kohanim sur les marches de l’Oulam',
      'Тфила гл. 14–15: Биркат Коаним на ступенях Улама в Храме',
      'Tefilá caps. 14–15: Birkat Kohanim desde las gradas del Ulam',
    ),
    summary: l6(
      'In the Beis HaMikdash, Kohanim raise their hands above their heads on the Ulam steps, reciting the threefold blessing as one with the Explicit Name.',
      'בבית המקדש נושאים הכהנים כפיהם מעל ראשיהם על מעלות האולם ומברכים את העם ברכה אחת בשם המפורש.',
      'אין בית המקדש הייבן די כהנים די הענט העכערן קאָפּ אויף די מעלות האולם און בענטשן מיטן שם המפורש.',
      'Au Temple, les Kohanim élèvent les mains au-dessus de la tête sur les marches de l’Oulam pour bénir le peuple.',
      'В Храме коэны воздевают руки над головой на ступенях Улама и произносят благословение единым слитным текстом.',
      'En el Templo, los Kohanim alzan las manos sobre la cabeza en las gradas del Ulam para bendecir al pueblo.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'ulam',
      sequenceId: 'tamid',
      stageId: 'daily_birkas_kohanim_shir',
      sourceId: 'avodah_birchas_kohanim',
      shittahKeys: ['birchasKohanimHeight'],
    },
  },

  // === SEFER SHOFTIM (100% of all 5 Hilchos — active Dec 2026 & Jan 2027!) ===
  {
    id: 'rambam_sanhedrin_1',
    hilchosId: 'sanhedrin',
    startChapter: 1,
    endChapter: 1,
    relevance: 'direct',
    title: l6(
      'Hilchos Sanhedrin Ch. 1 — The Great Court of 71 in Lishkas HaGazis & Three Batei Din',
      'הלכות סנהדרין פרק א׳ — בית דין הגדול של ע״א בלשכת הגזית ושלושת בתי הדין',
      'הלכות סנהדרין פרק א׳ — די סנהדרין גדולה אין לשכת הגזית און די דריי בתי דין',
      'Hilkhot Sanhédrin chap. 1 : le Grand Sanhédrin à la Lichkath HaGazith',
      'Законы Сангедрина гл. 1: Великий суд из 71 судьи в Лишкат а-Газит',
      'Hiljot Sanedrín cap. 1: el Gran Tribunal de 71 en Lishkat HaGazit',
    ),
    summary: l6(
      'Three tiered courts preside on Har HaBayis: 23 judges at the Mount entrance, 23 at the Azarah gate, and the Supreme Sanhedrin of 71 in Lishkas HaGazis.',
      'שלושה בתי דין יושבים בהר הבית: כ״ג בפתח הר הבית, כ״ג בפתח העזרה וסנהדרין גדולה של ע״א בלשכת הגזית.',
      'דריי בתי דין זיצן אויפן הר הבית: כ״ג ביים טויער, כ״ג ביי דער עזרה און ע״א אין לשכת הגזית.',
      'Trois tribunaux siègent sur le Mont du Temple : deux cours de 23 juges aux portes et les 71 à la Lichkath HaGazith.',
      'Три суда заседают на Храмовой горе: два по 23 судьи у врат и Великий Сангедрин из 71 мудреца в Лишкат а-Газит.',
      'Tres tribunales sesionan en el Monte del Templo: dos de 23 jueces en las puertas y 71 en Lishkat HaGazit.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      storyId: 'sanhedrin_gazis',
      eventId: 'sanhedrin_urim',
      stepId: 'sanhedrin_lineage',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: ['gazisPartitionSeating'],
    },
  },
  {
    id: 'rambam_sanhedrin_14',
    hilchosId: 'sanhedrin',
    startChapter: 14,
    endChapter: 14,
    relevance: 'direct',
    title: l6(
      'Hilchos Sanhedrin Ch. 14 — Capital Jurisdiction Tied Exclusively to Lishkas HaGazis',
      'הלכות סנהדרין פרק י״ד — דיני נפשות תלויים בישיבת הסנהדרין בלשכת הגזית',
      'הלכות סנהדרין פרק י״ד — דיני נפשות נאָר ווען סנהדרין זיצט אין לשכת הגזית',
      'Hilkhot Sanhédrin chap. 14 : juridiction liée à la Lichkath HaGazith',
      'Законы Сангедрина гл. 14: судебная власть связана с Лишкат а-Газит',
      'Hiljot Sanedrín cap. 14: jurisdicción vinculada a Lishkat HaGazit',
    ),
    summary: l6(
      'Chapter 14:11–13 rules that capital cases may be tried anywhere in Israel only while the Great Sanhedrin is seated in Lishkas HaGazis beside the Altar.',
      'פרק י״ד (י״א–י״ג) פוסק שאין דנים דיני נפשות אלא בזמן שהסנהדרין יושבת במקומה בלשכת הגזית סמוך למזבח.',
      'פרק י״ד פּסקנט אַז דיני נפשות מעג מען דן זיין נאָר ווען די סנהדרין זיצט אין לשכת הגזית לעבן מזבח.',
      'Le chapitre 14 statue que les causes capitales ne se jugent que tant que le Grand Sanhédrin siège à la Lichkath HaGazith.',
      'Глава 14 постановляет, что дела о смертной казни рассматриваются лишь пока Сангедрин заседает в Лишкат а-Газит.',
      'El capítulo 14 dictamina que las causas capitales solo se juzgan mientras el Gran Sanedrín sesiona en Lishkat HaGazit.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      storyId: 'sanhedrin_gazis',
      eventId: 'sanhedrin_urim',
      stepId: 'sanhedrin_lineage',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: ['gazisPartitionSeating'],
    },
  },
  {
    id: 'rambam_sanhedrin_2_26',
    hilchosId: 'sanhedrin',
    startChapter: 2,
    endChapter: 26,
    relevance: 'related',
    title: l6(
      'Hilchos Sanhedrin — Judicial Procedure Anchored in Lishkas HaGazis',
      'הלכות סנהדרין — סדרי המשפט ודייני ישראל הנמשכים מלשכת הגזית',
      'הלכות סנהדרין — סדרי המשפט הנמשכים פון לשכת הגזית',
      'Hilkhot Sanhédrin : procédure judiciaire ancrée dans la Lichkath HaGazith',
      'Законы Сангедрина: судопроизводство, опирающееся на Лишкат а-Газит',
      'Hiljot Sanedrín: procedimiento judicial anclado en Lishkat HaGazit',
    ),
    summary: l6(
      'Codifies judicial qualifications, courtroom procedure, and penalties deriving authority from the Great Sanhedrin seated alongside the Azarah (Ch. 1, 14).',
      'מפרט את תכונות הדיינים, סדרי הדין והעונשים השואבים את סמכותם מהסנהדרין הגדולה בלשכת הגזית (פרקים א׳ וי״ד).',
      'דינים פון דיינים און סדרי משפט וואָס ציען זייער כוח פון דער סנהדרין אין לשכת הגזית (פרקים א׳ וי״ד).',
      'Codifie les qualités des juges et la procédure judiciaire puisant son autorité au Grand Sanhédrin (chap. 1, 14).',
      'Излагает требования к судьям и судебный порядок, основанный на власти Великого Сангедрина у Азары (гл. 1, 14).',
      'Codifica las cualidades de los jueces y el procedimiento judicial emanado del Gran Sanedrín (caps. 1 y 14).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      storyId: 'sanhedrin_gazis',
      eventId: 'sanhedrin_urim',
      stepId: 'sanhedrin_lineage',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: ['gazisPartitionSeating'],
    },
  },
  {
    id: 'rambam_eidus_1_22',
    hilchosId: 'eidus',
    startChapter: 1,
    endChapter: 22,
    relevance: 'related',
    title: l6(
      'Hilchos Eidus — Witness Cross-Examination Before the Har HaBayis Courts',
      'הלכות עדות — דרישה וחקירה של העדים בפני בתי הדין שבהר הבית',
      'הלכות עדות — דרישה וחקירה פון עדים פאַר די בתי דין אויפן הר הבית',
      'Hilkhot Édouth : examen des témoins devant les cours du Mont du Temple',
      'Законы Эдут: допрос свидетелей в судах на Храмовой горе',
      'Hiljot Edut: examen de testigos ante los tribunales del Monte del Templo',
    ),
    summary: l6(
      'Capital and Torah-law testimony is weighed through seven rigorous Chakirot and Bedikot before the courts of 23 and 71 seated alongside the Azarah.',
      'עדות דיני נפשות נבדקת בשבע חקירות ובדיקות מדוקדקות בפני בתי הדין של כ״ג ושל ע״א היושבים בצד העזרה.',
      'עדות אין דיני נפשות ווערט געפּרופט מיט זיבן חקירות פאַר די בתי דין וואָס זיצן ביי דער עזרה.',
      'Les témoignages sont soumis aux sept interrogatoires rigoureux devant les cours de 23 et 71 juges jouxtant la Azara.',
      'Показания свидетелей проверяются семью строгими вопросами перед судами 23 и 71 судей у самой Азары.',
      'Los testimonios pasan por siete rigurosas indagaciones ante los tribunales de 23 y 71 junto a la Azará.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      storyId: 'sanhedrin_gazis',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: ['gazisPartitionSeating'],
    },
  },
  {
    id: 'rambam_mamrim_1',
    hilchosId: 'mamrim',
    startChapter: 1,
    endChapter: 1,
    relevance: 'direct',
    title: l6(
      'Hilchos Mamrim Ch. 1 — Supreme Legislative Seat in Lishkas HaGazis',
      'הלכות ממרים פרק א׳ — מרכז ההוראה העליון בלשכת הגזית ״מן המקום ההוא״',
      'הלכות ממרים פרק א׳ — דער העכסטער בית דין אין לשכת הגזית',
      'Hilkhot Mamrim chap. 1 : autorité suprême de la Lichkath HaGazith',
      'Законы Мамрим гл. 1: верховная власть Сангедрина в Лишкат а-Газит',
      'Hiljot Mamrim cap. 1: autoridad legislativa suprema en Lishkat HaGazit',
    ),
    summary: l6(
      'Chapter 1 opens with the Great Sanhedrin in Lishkas HaGazis as the root of Oral Law: “You shall ascend to the place that Hashem chooses” (Devarim 17:8–11).',
      'פרק א׳ פותח בבית דין הגדול שבלשכת הגזית כעיקר תורה שבעל פה — ״וקמת ועלית אל המקום אשר יבחר ה׳״ (דברים י״ז, ח׳).',
      'פרק א׳ הייבט אָן מיטן בית דין הגדול אין לשכת הגזית אַלס יסוד פון תורה שבעל פה — ״אל המקום אשר יבחר ה׳״.',
      'Le chapitre 1 place le Grand Sanhédrin de la Lichkath HaGazith au cœur de la Loi orale : « Tu monteras au lieu qu’Hachem choisira ».',
      'Глава 1 открывается Великим Сангедрином в Лишкат а-Газит как основой Устной Торы: «Взойди к месту, которое изберёт Вс-вышний».',
      'El capítulo 1 sitúa al Gran Sanedrín de Lishkat HaGazit como raíz de la Ley Oral: «Subirás al lugar que Hashem elija».',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      storyId: 'sanhedrin_gazis',
      eventId: 'sanhedrin_urim',
      stepId: 'sanhedrin_lineage',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: ['gazisPartitionSeating'],
    },
  },
  {
    id: 'rambam_mamrim_3',
    hilchosId: 'mamrim',
    startChapter: 3,
    endChapter: 3,
    relevance: 'direct',
    title: l6(
      'Hilchos Mamrim Ch. 3 — Zaken Mamrei & Three Har HaBayis Courts',
      'הלכות ממרים פרק ג׳ — זקן ממרא ושלושת בתי הדין שבהר הבית',
      'הלכות ממרים פרק ג׳ — זקן ממרא און די דריי בתי דין אויפן הר הבית',
      'Hilkhot Mamrim chap. 3 : l’Ancien rebelle et les trois cours du Mont du Temple',
      'Законы Мамрим гл. 3: непокорный старейшина и три суда Храмовой горы',
      'Hiljot Mamrim cap. 3: el anciano rebelde y los tres tribunales del Monte',
    ),
    summary: l6(
      'Chapter 3:8 details the exact three-court ascent on Har HaBayis to Lishkas HaGazis when resolving a halachic dispute of a Zaken Mamrei.',
      'פרק ג׳ (ח׳) מפרט את שלושת בתי הדין בהר הבית — מפתח הר הבית לפתח העזרה ועד לשכת הגזית — בבירור הלכה.',
      'פרק ג׳ (ח׳) שילדערט די דריי בתי דין אויפן הר הבית ביז לשכת הגזית ביים בירור הלכה.',
      'Le chapitre 3:8 décrit les trois cours successives du Mont du Temple jusqu’à la Lichkath HaGazith.',
      'Глава 3:8 описывает три ступени судов на Храмовой горе вплоть до Лишкат а-Газит при разрешении спора.',
      'El capítulo 3:8 detalla los tres tribunales del Monte del Templo hasta Lishkat HaGazit.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      storyId: 'sanhedrin_gazis',
      eventId: 'sanhedrin_urim',
      stepId: 'sanhedrin_lineage',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: ['gazisPartitionSeating'],
    },
  },
  {
    id: 'rambam_mamrim_2_7',
    hilchosId: 'mamrim',
    startChapter: 2,
    endChapter: 7,
    relevance: 'related',
    title: l6(
      'Hilchos Mamrim — Authority of the Great Court & Honor of Parents',
      'הלכות ממרים — סמכות בית דין הגדול, כיבוד אב ואם ושרשרת המסורה',
      'הלכות ממרים — סמכות בית דין הגדול און כיבוד אב ואם',
      'Hilkhot Mamrim : autorité du Grand Sanhédrin et honneur des parents',
      'Законы Мамрим: полномочия Великого суда и почитание родителей',
      'Hiljot Mamrim: autoridad del Gran Tribunal y honra a los padres',
    ),
    summary: l6(
      'Expands the legislative authority of the Great Sanhedrin in Lishkas HaGazis (Ch. 1–3) alongside honoring parents and upholding Torah tradition.',
      'מרחיב את סמכות בית דין הגדול בלשכת הגזית (פרקים א׳–ג׳) לצד מצוות כיבוד אב ואם ושמירת המסורה.',
      'ברייטערט אויס די סמכות פון דער סנהדרין אין לשכת הגזית (פרקים א׳–ג׳) און כיבוד אב ואם.',
      'Développe l’autorité législative du Grand Sanhédrin de la Lichkath HaGazith (chap. 1–3) et l’honneur des parents.',
      'Развивает законодательную власть Сангедрина в Лишкат а-Газит (гл. 1–3) и заповедь почитания родителей.',
      'Desarrolla la autoridad del Gran Sanedrín de Lishkat HaGazit (caps. 1–3) y la honra a los padres.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      storyId: 'sanhedrin_gazis',
      eventId: 'sanhedrin_urim',
      stepId: 'sanhedrin_lineage',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: ['gazisPartitionSeating'],
    },
  },
  {
    id: 'rambam_aveilus_3',
    hilchosId: 'aveilus',
    startChapter: 3,
    endChapter: 3,
    relevance: 'direct',
    title: l6(
      'Hilchos Aveilus Ch. 3 — Kohen & Kohen Gadol Corpse-Tumah Sanctity Laws',
      'הלכות אבל פרק ג׳ — איסור טומאת מת לכהן הדיוט ולכהן גדול במקדש',
      'הלכות אבל פרק ג׳ — איסור טומאת מת פאַר כהנים און כהן גדול',
      'Hilkhot Ével chap. 3 : pureté sacerdotale des Kohanim et du Kohen Gadol',
      'Законы Авелут гл. 3: запрет ритуальной нечистоты коэнов и первосвященника',
      'Hiljot Avelut cap. 3: leyes de pureza sacerdotal del Kohén y del Kohén Gadol',
    ),
    summary: l6(
      'Chapter 3 codifies the Torah’s strict corpse-Tumah prohibitions for ordinary Kohanim (restricted to seven close relatives) and the Kohen Gadol (exempting only a Meis Mitzvah, 3:8), guarding Sanctuary Avodah.',
      'פרק ג׳ מפרט את איסור טומאת מת לכהן הדיוט (המותר רק לשבעה קרובים) ואיסורו החמור של הכהן הגדול (למעט מת מצווה, ג׳, ח׳), לשמירת קדושת העבודה במקדש.',
      'פרק ג׳ באַהאַנדלט דעם איסור פון טומאת מת פאַר אַ כהן הדיוט און דעם שטרענגן איסור פאַרן כהן גדול (חוץ מת מצווה, ג׳, ח׳) צוליב דער עבודה.',
      'Le chapitre 3 codifie l’interdiction d’impureté rituelle pour les Kohanim et le Kohen Gadol (hormis le Méth Mitsva, 3:8), préservant le service du Temple.',
      'Глава 3 кодифицирует строгие запреты нечистоты от умершего для коэнов и первосвященника (кроме Мет Мицва, 3:8) ради храмового служения.',
      'El capítulo 3 codifica las prohibiciones de impureza ritual para los Kohanim y el Kohén Gadol (excepto Met Mitzvá, 3:8), resguardando el Santuario.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'heichal',
      sourceId: 'kohen_gadol_special_laws',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_aveilus_1_14',
    hilchosId: 'aveilus',
    startChapter: 1,
    endChapter: 14,
    relevance: 'contextual',
    title: l6(
      'Hilchos Aveilus — Priestly Sanctity (Ch. 3) & Rending Garments Over Jerusalem (Ch. 9)',
      'הלכות אבל — קדושת הכהנים (פרק ג׳) וקריעה על חורבן ירושלים והמקדש (פרק ט׳)',
      'הלכות אבל — קדושת כהנים (פרק ג׳) און קריעה אויף ירושלים ובית המקדש (פרק ט׳)',
      'Hilkhot Ével : pureté des Kohanim (chap. 3) et deuil de Jérusalem (chap. 9)',
      'Законы Авелут: чистота коэнов (гл. 3) и скорбь о разрушенном Храме (гл. 9)',
      'Hiljot Avelut: pureza sacerdotal (cap. 3) y duelo por Jerusalén (cap. 9)',
    ),
    summary: l6(
      'Codifies Kohen and Kohen Gadol Tumah restrictions (Ch. 3) and rending garments upon seeing the ruined cities of Judea, Jerusalem, and the Mikdash (Aveilus 9:10; cf. Ta’aniyos 5:16).',
      'מבאר דיני טומאת כהנים וכהן גדול (פרק ג׳) וקריעה על ערי יהודה, ירושלים ובית המקדש בחורבנם (אבל ט׳, י׳; השווה תעניות ה׳, ט״ז).',
      'באַהאַנדלט דיני טומאת כהנים וכהן גדול (פרק ג׳) און קריעה ביים זען ירושלים ובית המקדש בחורבנם (אבל ט׳, י׳; עיין תעניות ה׳, ט״ז).',
      'Codifie les lois d’impureté des Kohanim (chap. 3) et le déchirement des vêtements devant Jérusalem et le Temple en ruines (9:10 ; cf. Ta’anioth 5:16).',
      'Излагает законы чистоты коэнов и первосвященника (гл. 3) и надрыв одежд при виде Иерусалима и Храма в запустении (9:10; ср. Таанийот 5:16).',
      'Codifica las leyes de pureza del Kohén Gadol (cap. 3) y el rasgado de vestiduras ante Jerusalén y el Templo destruidos (9:10; cf. Taaniot 5:16).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'heichal',
      sourceId: 'kohen_gadol_special_laws',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_melachim_1_4',
    hilchosId: 'melachim',
    startChapter: 1,
    endChapter: 4,
    relevance: 'direct',
    title: l6(
      'Melachim Ch. 1–4 — Appointing a King, Building the Mikdash & King’s Torah',
      'הלכות מלכים פרקים א׳–ד׳ — מינוי מלך, מחיית עמלק, בניין הבית וספר המלך',
      'הלכות מלכים פרקים א׳–ד׳ — מינוי מלך, עמלק, בנין בית הבחירה און דעם מלכס ספר תורה',
      'Mélakhim chap. 1–4 : nommer un roi, bâtir le Temple et Séfer Torah royal',
      'Мелахим гл. 1–4: три заповеди царя, строительство Храма и свиток царя',
      'Melajim caps. 1–4: nombrar rey, edificar el Templo y el Sefer Torá real',
    ),
    summary: l6(
      'Rambam opens Melachim (1:1) with Israel’s three national mitzvos in order — appointing a King, blotting out Amalek, and lastly building the Beis HaBechirah — plus the King’s Sefer Torah checked against the Azarah scroll.',
      'שלוש מצוות נצטוו ישראל בכניסתם לארץ על הסדר (א׳, א׳): למנות מלך, להכרית זרע עמלק ולבסוף לבנות בית הבחירה — וכתיבת ספר התורה של המלך המוגה מספר העזרה.',
      'דריי מצוות ביים אַריינגיין אין ארץ ישראל לויטן סדר (א׳, א׳): שטעלן אַ מלך, אויסמעקן עמלק און צום סוף בויען דעם בית הבחירה — און דעם מלכס ספר תורה.',
      'Rambam ouvre Mélakhim (1:1) par les trois mitsvoth nationales dans l’ordre — nommer un roi, effacer Amalek et enfin bâtir le Temple — et le Séfer Torah royal vérifié sur celui de la Azara.',
      'Рамбам открывает Мелахим (1:1) тремя заповедями по порядку — поставить царя, истребить Амалека и наконец построить Храм — и законом о царском свитке Торы.',
      'Rambam abre Melajim (1:1) con los tres preceptos nacionales en orden — nombrar rey, borrar a Amalek y por último edificar el Templo — y el Sefer Torá real revisado con el de la Azará.',
    ),
    action: {
      era: 'bayis_rishon',
      cameraPreset: 'inner',
      storyId: 'parashas_hamelech_torah',
      sourceId: 'building_mikdash_laws',
      shittahKeys: ['seferTorahPosition'],
    },
  },
  {
    id: 'rambam_melachim_5_10',
    hilchosId: 'melachim',
    startChapter: 5,
    endChapter: 10,
    relevance: 'contextual',
    title: l6(
      'Melachim Ch. 5–10 — King Shlomo’s Kingdom, Sacred Camp & Urim VeTumim',
      'הלכות מלכים פרקים ה׳–י׳ — מלכות ישראל, שאילת אורים ותומים וקדושת המחנה',
      'הלכות מלכים פרקים ה׳–י׳ — מלכות ישראל און אורים ותומים',
      'Mélakhim chap. 5–10 : royaume d’Israël et consultation des Ourim',
      'Мелахим гл. 5–10: царство Израиля и вопрошание Урим ве-Тумим',
      'Melajim caps. 5–10: reino de Israel y consulta de los Urim veTumim',
    ),
    summary: l6(
      'An optional war requires the Sanhedrin of 71 and Urim VeTumim inquiry, while the King’s sovereignty serves to uphold Torah and the Sanctuary.',
      'מלחמת רשות נעשית על פי בית דין של ע״א ובשאילת אורים ותומים, וכל מטרת המלכות להעמיד את התורה והמקדש.',
      'אַ מלחמת רשות דאַרף די סנהדרין פון ע״א און אורים ותומים, און די מלכות איז צו שטאַרקן תורה ומקדש.',
      'Toute campagne nécessite le Sanhédrin des 71 et les Ourim véToummim ; la royauté vise l’élévation du Sanctuaire.',
      'Решение о войне принимается Сангедрином и Урим ве-Тумим, а цель царской власти — возвышение Торы и Храма.',
      'El Sanedrín de 71 y los Urim veTumim guían al rey cuya misión es sostener la Torá y el Santuario.',
    ),
    action: {
      era: 'bayis_rishon',
      cameraPreset: 'mount',
      storyId: 'shlomo_dedication',
      sourceId: 'building_mikdash_laws',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_melachim_11_12',
    hilchosId: 'melachim',
    startChapter: 11,
    endChapter: 12,
    relevance: 'direct',
    title: l6(
      'Melachim Ch. 11–12 (Siyum HaRambam) — “He Will Build the Mikdash in Its Place!”',
      'הלכות מלכים פרקים י״א–י״ב (סיום הרמב״ם) — ״ובנה מקדש במקומו!״',
      'הלכות מלכים פרקים י״א–י״ב (סיום הרמב״ם) — ״ובנה מקדש במקומו!״',
      'Mélakhim chap. 11–12 (Siyoum) : « Il bâtira le Sanctuaire en son lieu ! »',
      'Мелахим гл. 11–12 (Сиюм Рамбама): «И построит Храм на его месте!»',
      'Melajim caps. 11–12 (Siyum): «¡Y construirá el Santuario en su lugar!»',
    ),
    summary: l6(
      'Mishneh Torah’s triumphant finale: Melech HaMashiach restores the sacrifices, builds the Third Beis HaMikdash in its place, and fills the earth with knowledge of Hashem.',
      'חתימת משנה תורה: המלך המשיח מחזיר את הקרבנות, בונה מקדש במקומו וממלא את הארץ דעה את ה׳ כמים לים מכסים.',
      'דער הייליגער סיום פונעם רמב״ם: מלך המשיח בויט דעם דריטן בית המקדש אויף זיין אָרט און די וועלט ווערט פול מיט דעת ה׳.',
      'Apogée du Michné Torah : le Roi Machia’h rétablit les offrandes, bâtit le Troisième Temple en son lieu et emplit la terre de connaissance.',
      'Величественный финал Мишне Тора: Царь Машиах восстановит жертвоприношения, воздвигнет Третий Храм на его месте и наполнит мир знанием Вс-вышнего.',
      'Culminación del Mishné Torá: el Rey Mashíaj restaura las ofrendas, edifica el Tercer Templo en su sitio y llena la tierra de conocimiento.',
    ),
    action: {
      era: 'bayis_shlishi',
      cameraPreset: 'mount',
      storyId: 'shechinah_return',
      sourceId: 'building_mikdash_laws',
      shittahKeys: ['masterLayout', 'harHaBayisScale'],
    },
  },

  // === SEFER HAMADA & INTRODUCTION ===
  {
    id: 'rambam_intro_all',
    hilchosId: 'intro_transmission',
    startChapter: 1,
    endChapter: 45,
    relevance: 'contextual',
    title: l6(
      'Mishneh Torah Introduction — Unbroken Chain From Sinai to the Sanhedrin',
      'הקדמת משנה תורה — שלשלת הקבלה מסיני אל סנהדרין בלשכת הגזית',
      'הקדמת משנה תורה — די שלשלת הקבלה פון סיני ביז דער סנהדרין',
      'Introduction du Michné Torah : chaîne de transmission du Sinaï au Sanhédrin',
      'Введение в Мишне Тора: непрерывная цепь передачи от Синая к Сангедрину',
      'Introducción al Mishné Torá: cadena de transmisión del Sinaí al Sanedrín',
    ),
    summary: l6(
      'Rambam traces forty generations of Oral Law transmission from Moshe at Sinai through the Prophets, Men of the Great Assembly, and the Sanhedrin in Lishkas HaGazis.',
      'הרמב״ם מונה ארבעים דורות של מסירת התורה שבעל פה ממשה בסיני דרך הנביאים, אנשי כנסת הגדולה והסנהדרין.',
      'דער רמב״ם רעכנט אויס פערציג דורות פון מסירת התורה פון משה רבינו ביז דער סנהדרין.',
      'Rambam retrace quarante générations de transmission de Moïse au Sinaï jusqu’aux prophètes et au Sanhédrin.',
      'Рамбам прослеживает сорок поколений передачи Устной Торы от Моше на Синае через пророков к Сангедрину.',
      'Rambam traza cuarenta generaciones de transmisión desde Moshé en el Sinaí hasta los profetas y el Sanedrín.',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'chambers',
      storyId: 'sanhedrin_gazis',
      sourceId: 'sanhedrin_lineage_urim_rite',
      shittahKeys: [],
    },
  },
  {
    id: 'rambam_yesodei_1_10',
    hilchosId: 'yesodei_hatorah',
    startChapter: 1,
    endChapter: 10,
    relevance: 'contextual',
    title: l6(
      'Yesodei HaTorah — Foundations of Faith, Prophecy & Sanctity of Hashem’s Name',
      'הלכות יסודי התורה — יסוד היסודות, נבואה וקדושת השם במקדש',
      'הלכות יסודי התורה — אמונה, נבואה און קדושת השם אין בית המקדש',
      'Yéssodéi HaTorah : fondements de la foi, prophétie et sainteté',
      'Йесодей а-Тора: основы веры, пророчество и святость Имени',
      'Iesodei HaTorá: fundamentos de fe, profecía y santidad del Nombre',
    ),
    summary: l6(
      'Opens the Mishneh Torah with knowledge of Hashem, the sanctity of His Names, and prophecy culminating in the Shechinah dwelling between the Keruvim.',
      'פתיחת משנה תורה בידיעת ה׳, קדושת שמותיו והנבואה השורה בין שני הכרובים מעל ארון הברית.',
      'די פתיחה פון משנה תורה מיט ידיעת ה׳, קדושת השם און נבואה צווישן די כרובים.',
      'Ouvre le Michné Torah sur la connaissance d’Hachem, la sainteté des Noms et la prophétie entre les Kéroubim.',
      'Открывает Мишне Тора познанием Вс-вышнего, святостью Имён и пророчеством, пребывавшим меж Крувим.',
      'Abre el Mishné Torá con el conocimiento de Hashem, la santidad del Nombre y la profecía entre los Keruvim.',
    ),
    action: {
      era: 'bayis_shlishi',
      cameraPreset: 'ark',
      keliId: 'aron_habris',
      sourceId: 'even_hashtiyah',
      shittahKeys: ['evenHashtiyah'],
    },
  },
  {
    id: 'rambam_avodas_kochavim_6',
    hilchosId: 'avodas_kochavim',
    startChapter: 6,
    endChapter: 6,
    relevance: 'direct',
    title: l6(
      'Avodas Kochavim Ch. 6 (6:9–10) — Ban on Planting Trees or Wooden Porticos in the Azarah',
      'הלכות עבודה זרה פרק ו׳ (ו׳, ט׳–י׳) — איסור נטיעת אילן ואכסדרת עץ בעזרה ואצל המזבח',
      'הלכות עבודה זרה פרק ו׳ (ו׳, ט׳–י׳) — איסור נטיעת אילן און הילצערנע אכסדרות אין עזרה',
      'Avodath Kokhavim chap. 6 (6:9–10) : interdiction d’arbres ou de portiques de bois dans la Azara',
      'Авода Зара гл. 6 (6:9–10): запрет сажать деревья и ставить деревянные галереи в Азаре',
      'Avodat Kojavim cap. 6 (6:9–10): prohibición de árboles o pórticos de madera en la Azará',
    ),
    summary: l6(
      'Codifies Devarim 16:21 — forbidding planting any tree beside the Altar or anywhere in the Azarah (6:9), and banning wooden porticos in the Azarah (6:10), keeping the Sanctuary courtyard pure stone.',
      'קובע את איסור התורה ״לא תטע לך אשרה כל עץ אצל מזבח ה׳״ — אין נוטעים אילן אצל המזבח או בכל העזרה (ו׳, ט׳) ואין בונים אכסדרות של עץ בעזרה (ו׳, י׳).',
      'פאַרווערט צו פלאַנצן אַ בוים ביים מזבח אָדער אין דער גאַנצער עזרה (ו׳, ט׳) און צו בויען הילצערנע אכסדרות אין עזרה (ו׳, י׳).',
      'Codifie Deutéronome 16:21 : interdiction de planter tout arbre près de l’Autel ou dans la Azara (6:9) et d’y bâtir des portiques de bois (6:10).',
      'Кодифицирует Дварим 16:21: запрет сажать любое дерево у Жертвенника или в Азаре (6:9) и строить деревянные галереи в Азаре (6:10).',
      'Codifica Devarim 16:21: prohibición de plantar árboles junto al Altar o en toda la Azará (6:9) y de construir pórticos de madera en la Azará (6:10).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      sourceId: 'building_mikdash_laws',
      shittahKeys: ['harHaBayisScale'],
    },
  },
  {
    id: 'rambam_avodas_kochavim_1_12',
    hilchosId: 'avodas_kochavim',
    startChapter: 1,
    endChapter: 12,
    relevance: 'contextual',
    title: l6(
      'Avodas Kochavim — Exclusive Service of Hashem & Keeping the Azarah Pure',
      'הלכות עבודה זרה — ייחוד עבודת ה׳ ושמירת טהרת העזרה והמזבח',
      'הלכות עבודה זרה — ריינע עבודת ה׳ אָן אילנות און פסלים אין עזרה',
      'Avodath Kokhavim : culte exclusif d’Hachem et pureté de la Azara',
      'Авода Зара: чистота служения Вс-вышнему и Азары Храма',
      'Avodat Kojavim: servicio exclusivo a Hashem y pureza de la Azará',
    ),
    summary: l6(
      'Safeguards Israel’s pure monotheistic worship of Hashem alone — including barring idolatrous pillars, planted trees, and wooden porticos in the Azarah and beside the Altar (6:6–10).',
      'שומר על טהרת עבודת ה׳ לבדו ומבאר איסור מצבה, איסור נטיעת כל עץ ואכסדרות של עץ בעזרה ובסמוך למזבח (ו׳, ו׳–י׳).',
      'היט אָפּ די ריינע עבודת ה׳, כולל דעם איסור פון מצבה, נטיעת אילן און הילצערנע אכסדרות אין עזרה (ו׳, ו׳–י׳).',
      'Préserve le culte monothéiste exclusif d’Hachem, notamment l’interdiction des stèles, arbres et portiques de bois dans la Azara et près de l’Autel (6:6–10).',
      'Оберегает чистоту единобожия и запрещает возводить стелы, сажать деревья и ставить деревянные галереи в Азаре и у Жертвенника (6:6–10).',
      'Resguarda el culto exclusivo a Hashem, prohibiendo estelas, árboles plantados y pórticos de madera en la Azará y junto al Altar (6:6–10).',
    ),
    action: {
      era: 'bayis_sheni',
      cameraPreset: 'court',
      sourceId: 'building_mikdash_laws',
      shittahKeys: [],
    },
  },
];

function resolveRambamHighlight(
  track: 'rambam_3' | 'rambam_1',
  segments: readonly RambamChapterSegment[],
  citation: LocalizedText,
): DailyLearningHighlight | null {
  let best: RambamHighlightRule | null = null;
  for (const seg of segments) {
    for (const rule of RAMBAM_HIGHLIGHT_RULES) {
      if (
        rule.hilchosId === seg.hilchosId
        && seg.startChapter <= rule.endChapter
        && seg.endChapter >= rule.startChapter
      ) {
        if (!best || RELEVANCE_ORDER[rule.relevance] < RELEVANCE_ORDER[best.relevance]) {
          best = rule;
          if (best.relevance === 'direct') {
            return {
              id: `${track}_${best.id}`,
              track,
              citation,
              title: best.title,
              summary: best.summary,
              relevance: best.relevance,
              action: best.action,
            };
          }
        }
      }
    }
  }
  if (!best) return null;
  return {
    id: `${track}_${best.id}`,
    track,
    citation,
    title: best.title,
    summary: best.summary,
    relevance: best.relevance,
    action: best.action,
  };
}

// ---------------------------------------------------------------------------
// Beis HaMikdash 3D Deep-Link Registry — Track 4: Daily Chumash (Chitas)
// ---------------------------------------------------------------------------

export interface ChumashAliyahRule {
  readonly id: string;
  readonly parshaKey: WeeklyParshaKey;
  readonly aliyos: readonly AliyahNumber[];
  readonly relevance: HighlightRelevance;
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  readonly action: DailyLearningAction;
}

export interface ChumashParshaFallback {
  readonly id: string;
  /** Whole-parashah fallbacks are never marked `'direct'`; `'direct'` is reserved strictly for Aliyah-specific rules. */
  readonly relevance: 'related' | 'contextual';
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  readonly action: DailyLearningAction;
}

export const CHUMASH_ALIYAH_RULES: readonly ChumashAliyahRule[] = [
  // === Sefer Bereishis ===
  {
    id: 'chumash_bereishis_a1_2',
    parshaKey: 'bereishis',
    aliyos: [1, 2],
    relevance: 'contextual',
    title: l6(
      'Even HaShtiyah — The Foundation Stone From Which Creation Unfolded',
      'אבן השתייה — ממנה הושתת העולם ועפר המזבח שממנו נברא אדם',
      'אבן השתייה — פון וואַנען די וועלט איז באַשאַפן געוואָרן',
      'Éven HaChtiya : pierre de fondation de la Création',
      'Эвен а-Штия: камень основания, из которого сотворён мир',
      'Even HaShtiyá: la piedra fundacional de la Creación',
    ),
    summary: l6(
      'Yoma 54b teaches that creation expanded outward from Even HaShtiyah in the Kodesh HaKodashim, and Bereishis Rabbah 14:8 (Rambam, Beis HaBechirah 2:2) teaches that Adam was formed from the earth of the Altar.',
      'יומא נ״ד ע״ב מלמדת שמאבן השתייה שבקודש הקודשים הושתת העולם, ובראשית רבה י״ד, ח׳ (רמב״ם בית הבחירה ב׳, ב׳) שמעפר מקום המזבח נברא אדם הראשון.',
      'יומא נ״ד ע״ב לערנט אַז פון אבן השתייה איז די וועלט באַשאַפן געוואָרן, און בראשית רבה י״ד, ח׳ — אַז אדם הראשון איז באַשאַפן פון עפר המזבח.',
      'Yoma 54b enseigne que le monde fut fondé depuis Éven HaChtiya, et Béréchith Rabba 14:8 (Rambam, Beith HaBé’hira 2:2) qu’Adam fut façonné de la terre de l’Autel.',
      'Йома 54б учит, что мир начал твориться от Эвен а-Штия, а Брейшит Раба 14:8 (Рамбам, Бейт а-Бхира 2:2) — что Адам был создан из праха места Жертвенника.',
      'Yoma 54b enseña que la creación surgió desde Even HaShtiyá, y Bereshit Rabá 14:8 (Rambam, Beit HaBejirá 2:2) que Adam fue formado de la tierra del Altar.',
    ),
    action: { era: 'bayis_shlishi', cameraPreset: 'ark', sourceId: 'even_hashtiyah', shittahKeys: ['evenHashtiyah'] },
  },
  {
    id: 'chumash_noach_a4',
    parshaKey: 'noach',
    aliyos: [4],
    relevance: 'direct',
    title: l6(
      'Noach’s Altar on Mount Moriah After the Flood (Bereishis 8:20)',
      'מזבח נח בהר המוריה בצאתו מן התיבה (בראשית ח׳, כ׳)',
      'נחס מזבח אויפן הר המוריה נאָכן מבול (בראשית ח׳, כ׳)',
      'L’Autel de Noé sur le Mont Moriah après le Déluge',
      'Жертвенник Ноаха на горе Мориа после Потопа',
      'El Altar de Nóaj sobre el Monte Moriá tras el Diluvio',
    ),
    summary: l6(
      'Emerging from the Ark, Noach rebuilt the primeval Altar on Har HaMoriah — the very spot where Adam offered and where the Temple Altar stands forever.',
      'בצאתו מן התיבה בנה נח את המזבח בהר המוריה — במקום שבו הקריב אדם ושבו עומד המזבח לדורות.',
      'אַרויסגייענדיג פון דער תיבה האָט נח אויפגעבויט דעם מזבח אויפן הר המוריה, דער אייביגער מקום המזבח.',
      'À la sortie de l’Arche, Noé rebâtit l’Autel sur le Mont Moriah, site immuable de l’Autel du Temple.',
      'Выйдя из ковчега, Ноах восстановил Жертвенник на горе Мориа — на вечном месте храмового Жертвенника.',
      'Al salir del Arca, Nóaj reconstruyó el Altar en el Monte Moriá, sitio eterno del Altar del Templo.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', keliId: 'mizbeach_haolah', sourceId: 'mizbeach_haolah', shittahKeys: ['altarYesod'] },
  },
  {
    id: 'chumash_vayeira_a7',
    parshaKey: 'vayeira',
    aliyos: [7],
    relevance: 'direct',
    title: l6(
      'Akeidas Yitzchak — Fixing the Eternal Site of the Mizbeach on Moriah',
      'עקידת יצחק — קביעת מקום המזבח המכוון בהר המוריה לדורות',
      'עקידת יצחק — באַשטימען דעם אייביגן מקום המזבח אויפן הר המוריה',
      'Ligature d’Isaac : fixation éternelle du site de l’Autel',
      'Акедат Ицхак: утверждение вечного места Жертвенника на горе Мориа',
      'Akedat Itzjak: consagración eterna del sitio del Altar en Moriá',
    ),
    summary: l6(
      'Avraham binds Yitzchak atop Mount Moriah (Bereishis 22:1–24), establishing the exact immovable site of the Mizbeach HaOlah (Rambam, Beis HaBechirah 2:2).',
      'אברהם עוקד את יצחק על הר המוריה וקורא את המקום ה׳ יראה — ומסורת ביד הכל שזהו מקום המזבח לדורות.',
      'אברהם אבינו בינדט יצחק אויפן הר המוריה — און דאָס איז דער גענויער מקום פונעם מזבח העולה.',
      'Abraham lie Isaac sur le Mont Moriah, fixant à jamais l’emplacement exact de l’Autel des holocaustes.',
      'Авраам возводит Ицхака на горе Мориа, навеки утверждая точное место Жертвенника всесожжения.',
      'Abraham ata a Itzjak en el Monte Moriá, fijando para siempre el emplazamiento exacto del Altar.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', keliId: 'mizbeach_haolah', sourceId: 'mizbeach_haolah', shittahKeys: ['altarYesod'] },
  },
  {
    id: 'chumash_vayeitzei_a1',
    parshaKey: 'vayeitzei',
    aliyos: [1],
    relevance: 'direct',
    title: l6(
      'Yaakov’s Dream on Mount Moriah — “This Is None Other Than the House of Hashem!”',
      'חלום יעקב בהר המוריה — ״מה נורא המקום הזה וזה שער השמים״',
      'יעקב אבינוס חלום אויפן הר המוריה — ״וזה שער השמים״',
      'Songe de Jacob au Mont Moriah : « C’est ici la porte des cieux »',
      'Сон Яакова на горе Мориа: «Здесь врата небес и Дом Вс-вышнего»',
      'Sueño de Yaakov en el Monte Moriá: «Esta es la puerta del cielo»',
    ),
    summary: l6(
      'Sleeping upon the stones of Mount Moriah, Yaakov beholds the heavenly ladder aligned directly above the future Beis HaMikdash and vows to make it a House of Hashem.',
      'בישנו על אבני הר המוריה רואה יעקב את הסולם המכוון כנגד מקדש של מעלה ונודר להקים בו בית לה׳.',
      'אויף די שטיינער פון הר המוריה זעט יעקב אבינו דעם לייטער קעגן בית המקדש של מעלה.',
      'Sur le Mont Moriah, Jacob voit l’échelle alignée avec le Sanctuaire céleste et fait le vœu d’y fonder la Maison d’Hachem.',
      'На камнях горы Мориа Яаков видит лестницу прямо над будущим Храмом и даёт обет возвести здесь Дом Вс-вышнего.',
      'Sobre el Monte Moriá, Yaakov contempla la escalera alineada con el Santuario celestial y promete erigir la Casa de Hashem.',
    ),
    action: { era: 'bayis_shlishi', cameraPreset: 'mount', sourceId: 'har_habayis', shittahKeys: ['harHaBayisScale'] },
  },
  {
    id: 'chumash_vayechi_a6',
    parshaKey: 'vayechi',
    aliyos: [6],
    relevance: 'direct',
    title: l6(
      '“Binyamin Ze’ev Yitraf” — The Mizbeach & Sanctuary in Binyamin’s Portion',
      '״בנימין זאב יטרף״ — המזבח ובית המקדש בחלקו של בנימין (רש״י וזבחים נ״ג ע״ב)',
      '״בנימין זאב יטרף״ — דער מזבח און בית המקדש אין בנימינס חלק',
      '« Benjamin est un loup » : l’Autel et le Sanctuaire dans sa part',
      '«Биньямин — волк хищный»: Жертвенник и Храм в наделе Биньямина',
      '«Binyamín es lobo rapaz»: el Altar y el Santuario en su porción',
    ),
    summary: l6(
      'Bereishis 49:27 opens Shishi of Vayechi: Rashi and Zevachim 53b–54a explain that the Altar, Heichal, and daily Tamid offerings stand within Binyamin’s tribal territory.',
      'בראשית מ״ט, כ״ז פותח את עליית שישי בויחי: רש״י וזבחים נ״ג–נ״ד מבארים שבחלק בנימין בנוי בית המקדש והמזבח אוכל את התמידים בבוקר ולערב.',
      'בראשית מ״ט, כ״ז הייבט אָן שישי פון ויחי: רש״י און זבחים נ״ג–נ״ד דערקלערן אַז דער מזבח און תמידים זיינען אין בנימינס חלק.',
      'Genèse 49:27 ouvre la sixième aliya : Rachi et Zéva’him 53b expliquent que l’Autel et le Tamid matin et soir se dressent dans la part de Benjamin.',
      'Брейшит 49:27 открывает шестую алию: Раши и Звахим 53б объясняют, что Жертвенник и ежедневный Тамид находятся в наделе Биньямина.',
      'Bereshit 49:27 abre la sexta aliá: Rashi y Zevajim 53b explican que el Altar y el Tamid diario se alzan en la porción de Binyamín.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', keliId: 'mizbeach_haolah', sourceId: 'mizbeach_haolah', shittahKeys: ['altarYesod', 'outerAltarHeight'] },
  },

  // === Sefer Shemos ===
  {
    id: 'chumash_bo_a4_6',
    parshaKey: 'bo',
    aliyos: [4, 5, 6],
    relevance: 'direct',
    title: l6(
      'Korban Pesach — The First National Offering & Three Azarah Shifts',
      'קרבן פסח — המצווה הראשונה לעם ישראל ושחיטתו בעזרה בשלוש כיתות',
      'קרבן פסח — דער ערשטער קרבן פון כלל ישראל און די דריי כיתות אין עזרה',
      'Korban Pessa’h : première offrande nationale et trois groupes du Temple',
      'Корбан Песах: первая жертва народа и три смены в Азаре',
      'Korbán Pesaj: la primera ofrenda nacional y los tres grupos en la Azará',
    ),
    summary: l6(
      'Shemos 12 inaugurates the Paschal lamb, carried forward in the Beis HaMikdash with three crowded Azarah shifts, gold and silver Mizrakim, and Hallel.',
      'שמות י״ב מייסד את קרבן הפסח, הנשחט לדורות בעזרת המקדש בשלוש כיתות, במזרקי זהב וכסף ובשירת ההלל.',
      'שמות י״ב שטעלט איין דעם קרבן פסח וואָס ווערט מקריב אין בית המקדש אין דריי כיתות מיט הלל.',
      'Exode 12 institue l’agneau pascal, perpétué au Temple par trois groupes successifs, des coupes d’or et le Hallel.',
      'Шмот 12 устанавливает пасхальную жертву, приносимую в Храме тремя сменами при пении Алеля.',
      'Shemot 12 instituye el cordero pascual, continuado en el Templo por tres grupos con cuencos de oro y Halel.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'inner', eventId: 'pesach', stepId: 'pesach_three_groups', sourceId: 'avodah_mizrak', shittahKeys: ['pesachDoorsClosing'] },
  },
  {
    id: 'chumash_beshalach_a4',
    parshaKey: 'beshalach',
    aliyos: [4],
    relevance: 'direct',
    title: l6(
      'Shiras HaYam — “The Sanctuary, O Hashem, That Your Hands Established!”',
      'שירת הים — ״מקדש ה׳ כוננו ידיך״ (שמות ט״ו, י״ז)',
      'שירת הים — ״מקדש ה׳ כוננו ידיך״ (שמות ט״ו, י״ז)',
      'Cantique de la Mer : « Le Sanctuaire que Tes mains ont fondé ! »',
      'Песнь на море: «Святилище, которое утвердили руки Твои!»',
      'Cántico del Mar: «¡El Santuario que Tus manos establecieron!»',
    ),
    summary: l6(
      'At the Sea of Reeds Israel sings directly toward the summit of the Exodus: the Beis HaMikdash planted on Mount Moriah.',
      'על ים סוף נישאת שירת ישראל היישר אל תכלית יציאת מצרים — נטיעת בית המקדש בהר המוריה.',
      'ביים ים סוף זינגט כלל ישראל גלייך וועגן דעם תכלית פון יציאת מצרים — דאָס בית המקדש אויפן הר המוריה.',
      'Au bord de la mer Rouge, le chant d’Israël culmine dans la vision du Sanctuaire établi sur le Mont Moriah.',
      'У моря Израиль воспевает конечную цель Исхода — Святилище, утверждённое на горе Мориа.',
      'Junto al Mar Rojo, el cántico de Israel culmina en la visión del Santuario erigido sobre el Monte Moriá.',
    ),
    action: { era: 'bayis_rishon', cameraPreset: 'mount', storyId: 'shlomo_dedication', sourceId: 'shlomo_dedication', shittahKeys: [] },
  },
  {
    id: 'chumash_yisro_a7',
    parshaKey: 'yisro',
    aliyos: [7],
    relevance: 'direct',
    title: l6(
      'Unhewn Altar Stones & Smooth Kevesh Ramp (Shemos 20:22–23)',
      'מזבח אבנים שלמות בלא ברזל וכבש חלק בלא מעלות (שמות כ׳, כ״ב–כ״ג)',
      'גאַנצע שטיינער אָן אייזן אויפן מזבח און אַ גלאַטער כבש אָן טרעפּ',
      'Pierres intactes sans fer et rampe lisse de l’Autel',
      'Цельные камни без железа и гладкий пандус Жертвенника',
      'Piedras sin labrar con hierro y rampa lisa del Altar',
    ),
    summary: l6(
      'Immediately after the Ten Commandments, the Torah mandates unhewn Altar stones untouched by iron and a gentle Kevesh ramp rather than stairs.',
      'מיד לאחר עשרת הדברות מצווה התורה על אבני מזבח שלמות שלא הונף עליהן ברזל ועל כבש חלק בלא מעלות.',
      'גלייך נאָך עשרת הדברות באַפעלט די תורה גאַנצע שטיינער אָן אייזן און אַ גלאַטן כבש צום מזבח.',
      'Aussitôt après les Dix Paroles, la Torah prescrit des pierres intactes sans fer et une rampe douce sans marches.',
      'Сразу после Десяти заповедей Тора предписывает цельные камни без железа и пологий пандус вместо ступеней.',
      'Tras los Diez Mandamientos, la Torá ordena piedras sin hierro y una rampa suave en lugar de escalones.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'ramp', keliId: 'mizbeach_haolah', sourceId: 'kevesh', shittahKeys: ['keveshDirection'] },
  },
  {
    id: 'chumash_mishpatim_a5',
    parshaKey: 'mishpatim',
    aliyos: [5],
    relevance: 'direct',
    title: l6(
      'Three Pilgrimage Festivals & First Fruits (Shemos 23:14–19)',
      'שלוש רגלים וראשית ביכורי אדמתך בית ה׳ (שמות כ״ג, י״ד–י״ט)',
      'שלוש רגלים און ראשית ביכורים אין בית המקדש (שמות כ״ג, י״ד–י״ט)',
      'Les trois fêtes de pèlerinage et les prémices à la Maison d’Hachem',
      'Три праздника паломничества и первые плоды в Дом Вс-вышнего',
      'Las tres fiestas de peregrinación y las primicias en la Casa de Hashem',
    ),
    summary: l6(
      'Three times a year Israel gathers in Jerusalem for Pesach, Shavuos, and Sukkos, bringing the choicest first fruits to the Sanctuary.',
      'שלוש פעמים בשנה עולים ישראל לרגל לירושלים ומביאים את ראשית ביכורי אדמתם לבית ה׳.',
      'דריי מאָל אַ יאָר קומען אידן עולה רגל זיין קיין ירושלים און ברענגען ביכורים צום בית המקדש.',
      'Trois fois par an Israël monte à Jérusalem pour les fêtes et apporte les prémices de la terre au Sanctuaire.',
      'Трижды в год Израиль совершает паломничество в Иерусалим и приносит первые плоды в Святилище.',
      'Tres veces al año Israel sube a Jerusalén para las fiestas y lleva sus primicias al Santuario.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'court', eventId: 'shalosh_regalim', stepId: 'regalim_aliya_reiyah', sourceId: 'shalosh_regalim_reiyah', shittahKeys: [] },
  },
  // --- PARASHAS TERUMAH: ALL 7 ALIYOS ---
  {
    id: 'chumash_terumah_a1',
    parshaKey: 'terumah',
    aliyos: [1],
    relevance: 'direct',
    title: l6(
      'Terumah Rishon — “Make Me a Sanctuary” & The Aron HaBris',
      'תרומה ראשון — ״ועשו לי מקדש״ וארון הברית המצופה זהב מבית ומחוץ',
      'תרומה ראשון — ״ועשו לי מקדש״ און דער גאָלדענער ארון הברית',
      'Térouma Richon : « Ils Me feront un Sanctuaire » et l’Arche d’Alliance',
      'Трума Ришон: «Сделайте Мне Святилище» и Ковчег Завета',
      'Terumá Rishón: «Me harán un Santuario» y el Arca del Pacto',
    ),
    summary: l6(
      'Shemos 25:1–16 calls for freewill donations and specifies the triple-nested gold-and-acacia Aron HaBris with its Zer crown and permanent carrying poles.',
      'שמות כ״ה, א׳–ט״ז פותח בתרומת המשכן ובמעשה ארון הברית, זר הזהב והבדים שאינם סרים מטבעותיו.',
      'שמות כ״ה, א׳–ט״ז הייבט אָן מיט נדבת המשכן און דעם ארון הברית מיט זיין גאָלדענער קרוין און בדים.',
      'Exode 25:1–16 appelle aux offrandes et décrit l’Arche d’acacia revêtue d’or, sa couronne et ses barres permanentes.',
      'Шмот 25:1–16 открывает сбор даров и описывает Ковчег из акации и золота с венцом и невынимаемыми шестами.',
      'Shemot 25:1–16 convoca las ofrendas y describe el Arca de acacia revestida de oro, su corona y sus varas.',
    ),
    action: { era: 'mishkan', cameraPreset: 'ark', keliId: 'aron_habris', sourceId: 'aron_habris', shittahKeys: ['aronPoles', 'aronZerCrown', 'mishkanTwoAronos'] },
  },
  {
    id: 'chumash_terumah_a2',
    parshaKey: 'terumah',
    aliyos: [2],
    relevance: 'direct',
    title: l6(
      'Terumah Sheini — Kapores Keruvim & Shulchan of the Twelve Loaves',
      'תרומה שני — הכפורת, שני הכרובים ושולחן לחם הפנים',
      'תרומה שני — די כפורת מיט די כרובים און דער שולחן לחם הפנים',
      'Térouma Chéni : Kapporeth, Kéroubim et Table des pains',
      'Трума Шени: крышка Капорет с Крувим и Стол Хлебов Предложения',
      'Terumá Shení: Kapóret, Keruvim y Mesa de los Panes',
    ),
    summary: l6(
      'Hammered-gold Keruvim shelter the Kapores with arching wings, followed by the golden Shulchan holding the twelve perpetual Lechem HaPanim loaves.',
      'שני כרובי זהב מקשה סוככים בכנפיהם על הכפורת, ושולחן עצי השטים המצופה זהב לשנים עשר לחמי הפנים.',
      'די צוויי גאָלדענע כרובים אויף דער כפורת, און דער שולחן פאַר די צוועלף לחם הפנים.',
      'Les Kéroubim d’or martelé déploient leurs ailes sur la Kapporeth, suivis de la Table des douze pains.',
      'Чеканные золотые Крувим простирают крылья над Капорет, а далее описан Шулхан для двенадцати хлебов.',
      'Los Keruvim de oro martillado cubren el Kapóret con sus alas, seguidos del Shulján de los doce panes.',
    ),
    action: { era: 'mishkan', cameraPreset: 'table', keliId: 'shulchan', sourceId: 'shulchan', shittahKeys: ['cheruvimFacing', 'lechemShape', 'shulchanMisgeres'] },
  },
  {
    id: 'chumash_terumah_a3',
    parshaKey: 'terumah',
    aliyos: [3],
    relevance: 'direct',
    title: l6(
      'Terumah Shelishi — Hammered-Gold Menorah & Four Mishkan Coverings',
      'תרומה שלישי — מנורת הזהב מקשה אחת וארבעת כיסויי המשכן',
      'תרומה שלישי — די גאָלדענע מנורה מקשה און די פיר כיסויים פונעם משכן',
      'Térouma Chélichi : Ménorah d’or pur et quatre tentures du Michkan',
      'Трума Шлиши: цельнокованая Менора и четыре покрова Мишкана',
      'Terumá Shelishí: Menorá de oro puro y cuatro cubiertas del Mishkán',
    ),
    summary: l6(
      'One talent of pure gold hammered into the seven-branched Menorah, followed by the woven four-yarn Yeri’os, goat-hair curtains, and ram/tachash skins.',
      'כיכר זהב טהור נעשית מקשה למנורה בת שבעת הקנים, ולאחריה יריעות המשכן, יריעות העזים ומכסה האילים והתחשים.',
      'אַ ככר גאָלד אויסגעקלאַפּט אין דער מנורה, און די יריעות פון שש, תכלת, ארגמן ותולעת שני איבערן משכן.',
      'Un talent d’or pur martelé en Ménorah à sept branches, suivi des tentures aux quatre fils et des peaux du toit.',
      'Талант чистого золота, выкованный в семисвечную Менору, и полотнища с четырьмя покровами шатра.',
      'Un talento de oro puro martillado en la Menorá, seguido de los tapices de cuatro hilos y cubiertas del techo.',
    ),
    action: { era: 'mishkan', cameraPreset: 'menorah', keliId: 'menorah', sourceId: 'menorah', shittahKeys: ['menorahBranches', 'menorahBase', 'mishkanRoof'] },
  },
  {
    id: 'chumash_terumah_a4',
    parshaKey: 'terumah',
    aliyos: [4],
    relevance: 'direct',
    title: l6(
      'Terumah Revi’i — 48 Gold-Clad Acacia Kerashim & 96 Silver Sockets',
      'תרומה רביעי — ארבעים ושמונה קרשי עצי שטים ותשעים ושישה אדני כסף',
      'תרומה רביעי — מ״ח קרשי עצי שטים און צ״ו אדני כסף',
      'Térouma Révi’i : 48 planches d’acacia dorées et 96 socles d’argent',
      'Трума Ревии: 48 позолоченных брусьев акации и 96 серебряных подножий',
      'Terumá Revií: 48 tablas de acacia doradas y 96 basas de plata',
    ),
    summary: l6(
      'Ten-amah upright acacia boards plated in gold stand in ninety-six talent-weight silver sockets, locked by five gilded acacia bars (Shemos 26:26).',
      'קרשי עצי שטים בגובה עשר אמות מצופים זהב עומדים בצ״ו אדני כסף ואחוזים בחמישה בריחי עצי שטים ובבריח התיכון.',
      'מ״ח גאָלד־באַדעקטע קרשים פון עצי שטים שטייען אין צ״ו זילבערנע אדנים, פאַרבונדן מיטן בריח התיכון.',
      'Quarante-huit planches d’acacia hautes de dix coudées, posées dans quatre-vingt-seize socles d’argent et reliées par cinq barres d’acacia dorées.',
      'Сорок восемь десятиамовых позолоченных брусьев акации в девяноста шести серебряных подножиях, скреплённых пятью засовами из акации.',
      'Cuarenta y ocho tablas de acacia doradas de diez amot sobre noventa y seis basas de plata unidas por cinco barras de acacia.',
    ),
    action: { era: 'mishkan', cameraPreset: 'heichal', storyId: 'mishkan_betzalel', sourceId: 'mishkan_kerashim_coverings', shittahKeys: ['mishkanKerashim', 'mishkanCornerKetzoos'] },
  },
  {
    id: 'chumash_terumah_a5',
    parshaKey: 'terumah',
    aliyos: [5],
    relevance: 'direct',
    title: l6(
      'Terumah Chamishi — The Paroches Dividing Kodesh From Kodesh HaKodashim',
      'תרומה חמישי — הפרוכת המבדילה בין הקודש ובין קודש הקודשים ומסך הפתח',
      'תרומה חמישי — די פרוכת צווישן קודש און קודש הקודשים און דער מסך',
      'Térouma Hamichi : le Parokheth et le voile d’entrée de la Tente',
      'Трума Хамиши: завеса Парохет и завеса входа в Шатёр',
      'Terumá Jamishí: el Parójet divisorio y la cortina de entrada',
    ),
    summary: l6(
      'Woven of four matte natural yarns (Techeiles, Argaman, Tola’as Shani, Shesh — zero gold thread) with lion on one face and eagle on the other (Yoma 72b).',
      'פרוכת מארבעה חוטי טבע (תכלת, ארגמן, תולעת שני ושש, בלא חוטי זהב) ועליה אריה מצד אחד ונשר מצד שני.',
      'די פרוכת געוועבט פון פיר נאַטירליכע פאָדעם (אָן גאָלד) מיט אַ לייב אויף איין זייט און אַן אָדלער אויף דער צווייטער.',
      'Tissée des quatre fils naturels (sans fil d’or), avec un lion d’un côté et un aigle de l’autre (Rachi, Yoma 72b).',
      'Соткана из четырёх натуральных нитей (без золотой нити) с изображением льва с одной стороны и орла с другой.',
      'Tejida con los cuatro hilos naturales (sin hilo de oro), con un león en una cara y un águila en la otra.',
    ),
    action: { era: 'mishkan', cameraPreset: 'curtain', sourceId: 'paroches', shittahKeys: ['parochesThickness', 'mishkanMasachPattern'] },
  },
  {
    id: 'chumash_terumah_a6',
    parshaKey: 'terumah',
    aliyos: [6],
    relevance: 'direct',
    title: l6(
      'Terumah Shishi — The Bronze-Clad Altar of the Mishkan',
      'תרומה שישי — מזבח הנחושת של המשכן, ארבע קרנותיו ומכבר הרשת',
      'תרומה שישי — דער קופּערנער מזבח פונעם משכן מיט זיינע פיר קרנות',
      'Térouma Chichi : l’Autel d’airain du Michkan et son treillis',
      'Трума Шиши: медный Жертвенник Мишкана, рога и решётка',
      'Terumá Shishí: el Altar de bronce del Mishkán y su enrejado',
    ),
    summary: l6(
      'A hollow five-by-five amah bronze-plated acacia Altar filled with earth at every encampment, ringed by the copper Michbar lattice.',
      'מזבח חלול חמש על חמש אמות מעצי שטים מצופה נחושת, ממולא אדמה בכל חניה ומוקף במכבר רשת הנחושת.',
      'דער 5־אויף־5 קופּערנער מזבח אָנגעפילט מיט ערד ביי יעדער חניה, אַרומגענומען מיטן מכבר.',
      'Autel creux de 5×5 coudées en acacia recouvert d’airain, rempli de terre à chaque campement et ceint du treillis.',
      'Полый медный Жертвенник 5×5 амот, наполняемый землёй на каждой стоянке, окружённый медной решёткой Михбар.',
      'Altar hueco de 5×5 amot de acacia recubierto de bronce, lleno de tierra en cada campamento y rodeado de la red.',
    ),
    action: { era: 'mishkan', cameraPreset: 'altar', keliId: 'mishkan_bronze_altar', sourceId: 'mishkan_bronze_altar', shittahKeys: ['mishkanAltarHeight', 'mishkanMichbar'] },
  },
  {
    id: 'chumash_terumah_a7',
    parshaKey: 'terumah',
    aliyos: [7],
    relevance: 'direct',
    title: l6(
      'Terumah Shevi’i — 100×50 Courtyard Linen Hangings & Sixty Pillars',
      'תרומה שביעי — חצר המשכן ק׳ על נ׳ אמה, קלעי השש ושישים העמודים',
      'תרומה שביעי — דער חצר המשכן ק׳ אויף נ׳ אמות און די זעכציג זיילן',
      'Térouma Chévi’i : parvis de 100×50 coudées et soixante piliers',
      'Трума Швии: двор Мишкана 100×50 амот и шестьдесят столбов',
      'Terumá Shevií: atrio de 100×50 amot y sesenta pilares',
    ),
    summary: l6(
      'Sixty pillars set in copper sockets with silver hooks support five-amah linen curtains framing the 100×50 amah wilderness courtyard.',
      'שישים עמודים באדני נחושת ווים של כסף נושאים קלעי שש בגובה חמש אמות סביב חצר המשכן.',
      'זעכציג זיילן אין קופּערנע אדנים האַלטן די לייוונט־פאָרהענגען ארום דעם 100־אויף־50 חצר.',
      'Soixante piliers sur socles d’airain soutiennent les tentures de lin de cinq coudées autour du parvis 100×50.',
      'Шестьдесят столбов в медных подножиях держат льняные завесы высотой пять амот вокруг двора 100×50.',
      'Sesenta pilares en basas de bronce sostienen las cortinas de lino de cinco amot alrededor del atrio de 100×50.',
    ),
    action: { era: 'mishkan', cameraPreset: 'court', sourceId: 'mishkan_courtyard_pillars', shittahKeys: ['mishkanCourtyardMasach', 'mishkanKlaimWeave'] },
  },
  // --- PARASHAS TETZAVEH: ALL 7 ALIYOS ---
  {
    id: 'chumash_tetzaveh_a1',
    parshaKey: 'tetzaveh',
    aliyos: [1],
    relevance: 'direct',
    title: l6(
      'Tetzaveh Rishon — Pure Crushed Olive Oil, Ner Tamid & Golden Ephod',
      'תצוה ראשון — שמן זית זך כתית למאור, בגדי הכהונה והאפוד',
      'תצוה ראשון — ריינער איילבירט־אויל פאַר דער מנורה און דער אפוד',
      'Tétsavé Richon : huile pure de la Ménorah et Éphod d’or',
      'Тецаве Ришон: чистое масло Меноры и золотой Эфод',
      'Tetzavé Rishón: aceite puro para la Menorá y el Efod dorado',
    ),
    summary: l6(
      'Opens with pure beaten olive oil for the perpetual lamp and the golden Ephod with two Shoham shoulder stones engraved with all twelve tribes.',
      'פותח בשמן זית זך למנורה ובמעשה האפוד ואבני השוהם על הכתפיים חרוטות בשמות שנים עשר השבטים.',
      'הייבט אָן מיט ריינעם אויל פאַר דער מנורה און דעם אפוד מיט די צוויי אבני שוהם אויף די אַקסלען.',
      'Ouvre sur l’huile d’olive pure pour la Ménorah et l’Éphod portant les douze noms des tribus sur deux pierres de Choham.',
      'Открывается чистым елеем для Меноры и Эфодом с двумя камнями Шоам на плечах с именами двенадцати колен.',
      'Abre con aceite puro para la Menorá y el Efod con las dos piedras de Shóham grabadas con las doce tribus.',
    ),
    action: { era: 'mishkan', cameraPreset: 'menorah', keliId: 'bigdei_kehunah', sourceId: 'ephod', shittahKeys: ['ephodSilhouette', 'nerMaaraviWicks'] },
  },
  {
    id: 'chumash_tetzaveh_a2',
    parshaKey: 'tetzaveh',
    aliyos: [2],
    relevance: 'direct',
    title: l6(
      'Tetzaveh Sheini — Choshen Mishpat, Twelve Gems & Urim VeTumim',
      'תצוה שני — חושן המשפט, שנים עשר אבני החן והאורים ותומים',
      'תצוה שני — דער חושן המשפט, די צוועלף שטיינער און אורים ותומים',
      'Tétsavé Chéni : Hochen Michpat, douze gemmes et Ourim véToummim',
      'Тецаве Шени: нагрудник Хошен, двенадцать камней и Урим ве-Тумим',
      'Tetzavé Shení: Joshen Mishpat, doce gemas y Urim veTumim',
    ),
    summary: l6(
      'Four rows of three precious stones engraved via the Shamir carry the twelve tribes over the Kohen Gadol’s heart, illuminated by the Urim VeTumim.',
      'ארבעה טורים של שנים עשר אבנים חקוקות בשמות השבטים נישאות על לב אהרן עם האורים ותומים.',
      'פיר שורות מיט צוועלף טייערע שטיינער איבערן כהן גדולס האַרץ מיט די הייליגע אורים ותומים.',
      'Quatre rangées de douze pierres précieuses gravées reposent sur le cœur du Kohen Gadol avec les Ourim véToummim.',
      'Четыре ряда из двенадцати драгоценных камней с именами колен на груди первосвященника вместе с Урим ве-Тумим.',
      'Cuatro filas de doce piedras preciosas grabadas sobre el corazón del Kohén Gadol junto a los Urim veTumim.',
    ),
    action: { era: 'mishkan', cameraPreset: 'heichal', keliId: 'bigdei_kehunah', sourceId: 'choshen_mishpat', shittahKeys: ['choshenTribeOrder', 'choshenUrimMode', 'choshenPouchCutaway'] },
  },
  {
    id: 'chumash_tetzaveh_a3',
    parshaKey: 'tetzaveh',
    aliyos: [3],
    relevance: 'direct',
    title: l6(
      'Tetzaveh Shelishi — Techeiles Meil Bells, Golden Tzitz & Four White Vestments',
      'תצוה שלישי — מעיל התכלת ופעמוניו, ציץ הזהב וארבעת בגדי כהן הדיוט',
      'תצוה שלישי — דער תכלת־מעיל מיט פעמונים, גאָלדענער ציץ און בגדי כהן הדיוט',
      'Tétsavé Chélichi : robe Mé’il à clochettes, Tsits d’or et quatre habits',
      'Тецаве Шлиши: голубой Меиль с колокольчиками, золотой Циц и белые одежды',
      'Tetzavé Shelishí: manto Meil con campanillas, Tzitz de oro y vestiduras',
    ),
    summary: l6(
      'The sky-blue Meil hemmed with golden bells and woven pomegranates, the pure-gold Tzitz inscribed “Kodesh LaHashem,” and the four white Kohen Hedyot garments.',
      'מעיל התכלת עטור פעמוני זהב ורימונים, ציץ הזהב ״קודש לה׳״ וארבעת בגדי הלבן של כהן הדיוט.',
      'דער מעיל פון תכלת מיט גאָלדענע גלעקעלאַך און רימונים, דער ציץ ״קודש לה׳״ און די בגדי לבן.',
      'La robe bleue ornée de clochettes d’or et grenades, le bandeau d’or Tsits et les quatre vêtements blancs.',
      'Голубая риза Меиль с золотыми колокольчиками и гранатами, золотой венец Циц и четыре белых облачения.',
      'El manto azul con campanillas de oro y granadas, la lámina Tzitz y las cuatro vestiduras blancas.',
    ),
    action: { era: 'mishkan', cameraPreset: 'heichal', keliId: 'bigdei_kehunah', sourceId: 'tzitz', shittahKeys: ['meilBells', 'meilCut', 'tzitzLines', 'kohenHedyotAvnet'] },
  },
  {
    id: 'chumash_tetzaveh_a4_5',
    parshaKey: 'tetzaveh',
    aliyos: [4, 5],
    relevance: 'direct',
    title: l6(
      'Tetzaveh Revi’i–Chamishi — Seven Days of Milu’im Priestly Investiture',
      'תצוה רביעי–חמישי — שבעת ימי המילואים וחינוך אהרן ובניו לכהונה',
      'תצוה רביעי–חמישי — די זיבן ימי המילואים און חינוך הכהנים',
      'Tétsavé Révi’i–Hamichi : sept jours d’investiture des Kohanim',
      'Тецаве Ревии–Хамиши: семь дней посвящения Аарона и сыновей',
      'Tetzavé Revií–Jamishí: siete días de investidura sacerdotal',
    ),
    summary: l6(
      'Moshe vests, anoints, and consecrates Aharon and his sons for seven days at the entrance of Ohel Moed, inaugurating the eternal priesthood.',
      'משה מלביש ומושח את אהרן ובניו ומקריב את איל המילואים שבעת ימים בפתח אוהל מועד לחינוך הכהונה.',
      'משה רבינו טוט אָן און זאַלבט אהרן מיט זיינע זין שבעת ימי המילואים ביים פתח אוהל מועד.',
      'Moïse revêt et oint Aaron et ses fils durant sept jours à l’entrée de la Tente d’Assignation.',
      'Моше облачает и помазывает Аарона и его сыновей в течение семи дней у входа в Шатёр Откровения.',
      'Moshé viste y unge a Aharón y a sus hijos durante siete días a la entrada de Ohel Moed.',
    ),
    action: { era: 'mishkan', cameraPreset: 'altar', eventId: 'kohen_gadol_investiture', stepId: 'kg_chinuch', sourceId: 'kohen_gadol_investiture_rite', shittahKeys: [] },
  },
  {
    id: 'chumash_tetzaveh_a6',
    parshaKey: 'tetzaveh',
    aliyos: [6],
    relevance: 'direct',
    title: l6(
      'Tetzaveh Shishi — The Perpetual Morning & Afternoon Tamid Offerings',
      'תצוה שישי — מצוות שני כבשי התמיד בכל יום בבוקר ובין הערביים',
      'תצוה שישי — די צוויי טעגליכע קרבנות תמיד אין דער פרי און ביינאַכט',
      'Tétsavé Chichi : les deux agneaux quotidiens du Tamid',
      'Тецаве Шиши: ежедневные утренние и послеполуденные жертвы Тамид',
      'Tetzavé Shishí: las dos ofrendas diarias del Tamid',
    ),
    summary: l6(
      'Two yearling lambs offered daily — one at dawn, one in the afternoon — anchor the unbroken heartbeat of the Beis HaMikdash.',
      'שני כבשים בני שנה ליום תמיד — אחד בבוקר ואחד בין הערביים — קובעים את פעימת הלב היומית של המקדש.',
      'צוויי קרבנות תמיד יעדן טאָג — איינס אין דער פרי און איינס בין הערביים — זיינען דער יסוד פון דער עבודה.',
      'Deux agneaux offerts chaque jour, matin et après-midi, forment le battement quotidien du Sanctuaire.',
      'Два ягнёнка ежедневно — утром и после полудня — образуют непрерывный ритм служения в Храме.',
      'Dos corderos diarios — mañana y tarde — sostienen el latido ininterrumpido del Santuario.',
    ),
    action: { era: 'mishkan', cameraPreset: 'altar', sequenceId: 'tamid', stageId: 'daily_morning_tamid_slaughter', sourceId: 'avodah_mizbeach', shittahKeys: ['altarMaarachos'] },
  },
  {
    id: 'chumash_tetzaveh_a7',
    parshaKey: 'tetzaveh',
    aliyos: [7],
    relevance: 'direct',
    title: l6(
      'Tetzaveh Shevi’i — The Golden Incense Altar (Mizbeach HaZahav)',
      'תצוה שביעי — מזבח הזהב הפנימי להקטרת הקטורת בבוקר ובין הערביים',
      'תצוה שביעי — דער אינערליכער גאָלדענער מזבח פאַר קטורת',
      'Tétsavé Chévi’i : l’Autel d’or intérieur pour l’encens',
      'Тецаве Швии: Золотой жертвенник воскурения в Хейхале',
      'Tetzavé Shevií: el Altar dorado del incienso en el Heijal',
    ),
    summary: l6(
      'Standing in the Heichal directly before the Paroches, the one-by-one-by-two amah golden incense altar bears morning and afternoon Ketores.',
      'עומד בהיכל לפני הפרוכת, אמה על אמה וגובהו אמתיים, ועליו מקטירים קטורת סמים בבוקר ובין הערביים.',
      'שטייט אין היכל פאַר דער פרוכת, איין אמה אויף איין אמה און צוויי אמות הויך, פאַרן טעגליכן קטורת.',
      'Placé dans le Héikhal face au Parokheth, l’Autel d’or reçoit l’encens parfumé chaque matin et après-midi.',
      'Стоящий в Хейхале перед завесой Золотой жертвенник принимает благовоние Кеторет утром и вечером.',
      'Ubicado en el Heijal frente al Parójet, el Altar de oro recibe el incienso fragante mañana y tarde.',
    ),
    action: { era: 'mishkan', cameraPreset: 'incense', keliId: 'mizbeach_hazahav', sourceId: 'mizbeach_hazahav', shittahKeys: ['incenseAltar'] },
  },
  // --- KI SISA, VAYAKHEL, PEKUDEI & VAYAKHEL-PEKUDEI ---
  {
    id: 'chumash_ki_sisa_a1',
    parshaKey: 'ki_sisa',
    aliyos: [1],
    relevance: 'direct',
    title: l6(
      'Ki Sisa Rishon — Half-Shekel, Copper Kiyor, Anointing Oil, Ketores & Betzalel',
      'כי תשא ראשון — מחצית השקל, הכיור, שמן המשחה, הקטורת ובצלאל',
      'כי תשא ראשון — מחצית השקל, כיור, שמן המשחה, קטורת און בצלאל',
      'Ki Tissa Richon : demi-chekel, Kiyor, huile, encens et Betsalel',
      'Ки Тиса Ришон: полшекеля, Кийор, елей, Кеторет и Бецалель',
      'Ki Tisá Rishón: medio shékel, Kiyor, aceite, Ketóret y Betzalel',
    ),
    summary: l6(
      'A single powerhouse Aliyah (Shemos 30:11–31:17) spans the Half-Shekel census, copper Kiyor, Shemen HaMishchah, 11 Ketores spices, and appointing Betzalel.',
      'עלייה עשירה המאחדת מחצית השקל, כיור הנחושת, שמן המשחה, פיטום הקטורת ומינוי בצלאל ואהליאב.',
      'איין גוואַלדיגע עליה מיט מחצית השקל, כיור, שמן המשחה, קטורת און דער מינוי פון בצלאל.',
      'Une seule aliya réunit le demi-chekel, le Kiyor d’airain, l’huile d’onction, l’encens et la nomination de Betsalel.',
      'Одна алия объединяет полшекеля, медный Кийор, елей помазания, Кеторет и назначение мастера Бецалеля.',
      'Una sola aliá reúne el medio shékel, el Kiyor de bronce, aceite de unción, Ketóret y el nombramiento de Betzalel.',
    ),
    action: { era: 'mishkan', cameraPreset: 'basin', keliId: 'kiyor', storyId: 'mishkan_betzalel', eventId: 'shekalim_lishkah', sourceId: 'shemen_hamishchah', shittahKeys: ['kiyorPedestalShape', 'kiyorSpigots'] },
  },
  {
    id: 'chumash_ki_sisa_a5_6',
    parshaKey: 'ki_sisa',
    aliyos: [5, 6],
    relevance: 'direct',
    title: l6(
      'Ki Sisa Chamishi–Shishi — Second Tablets & Three Pilgrimage Festivals',
      'כי תשא חמישי–שישי — הלוחות השניים, י״ג מידות ושלוש הרגלים',
      'כי תשא חמישי–שישי — די צווייטע לוחות און שלוש רגלים',
      'Ki Tissa Hamichi–Chichi : Secondes Tables et trois pèlerinages',
      'Ки Тиса Хамиши–Шиши: Вторые Скрижали и три праздника паломничества',
      'Ki Tisá Jamishí–Shishí: Segundas Tablas y tres peregrinaciones',
    ),
    summary: l6(
      'Hashem reveals the Thirteen Attributes of Mercy as Moshe carves the Second Tablets destined for the Aron HaBris and renews the Shalosh Regalim covenant.',
      'הקב״ה מגלה י״ג מידות רחמים בחקיקת הלוחות השניים שיישמרו בארון הברית ומחדש את מצוות שלוש הרגלים.',
      'ה׳ אנטפּלעקט די י״ג מידות ביי די צווייטע לוחות וואָס וועלן ליגן אין ארון הברית, און שלוש רגלים.',
      'Hachem révèle les Treize Attributs tandis que Moïse taille les Secondes Tables destinées à l’Arche et renouvelle les fêtes.',
      'Вс-вышний открывает Тринадцать качеств милосердия при высекании Вторых Скрижалей для Ковчега и обновляет заповедь праздников.',
      'Hashem revela los Trece Atributos al tallar las Segundas Tablas para el Arca y renueva las fiestas de peregrinación.',
    ),
    action: { era: 'mishkan', cameraPreset: 'ark', keliId: 'aron_habris', eventId: 'shalosh_regalim', sourceId: 'aron_habris', shittahKeys: [] },
  },
  {
    id: 'chumash_vayakhel_a3_5',
    parshaKey: 'vayakhel',
    aliyos: [3, 4, 5],
    relevance: 'direct',
    title: l6(
      'Vayakhel — Betzalel Crafts the Mishkan, Aron & Golden Shulchan',
      'ויקהל — מלאכת בצלאל ואהליאב: יריעות המשכן, הקרשים, הארון והשולחן',
      'ויקהל — בצלאלס מלאכה: דער משכן, קרשים, ארון און שולחן',
      'Vayakhel : Betsalel façonne le Michkan, l’Arche et le Choul’han',
      'Ваякгель: Бецалель создаёт Мишкан, Ковчег и золотой Шулхан',
      'Vaiakel: Betzalel construye el Mishkán, el Arca y el Shulján',
    ),
    summary: l6(
      'Master craftsman Betzalel and the wise-hearted artisans execute every board, tapestry, Ark, and Table with overflowing donations from the nation.',
      'בצלאל וחכמי הלב מבצעים בדיוק מופלא את היריעות, הקרשים, הארון והשולחן מנדבת הלב השופעת של ישראל.',
      'בצלאל און די חכמי לב בויען דעם משכן, ארון און שולחן מיט די ברייטהאַרציגע נדבות פון כלל ישראל.',
      'Betsalel et les artisans au cœur sage réalisent tentures, planches, Arche et Table grâce à l’abondance des dons.',
      'Мастер Бецалель и мудрые сердцем искусники изготавливают покровы, брусья, Ковчег и Шулхан из щедрых даров народа.',
      'Betzalel y los artesanos sabios ejecutan tapices, tablas, Arca y Mesa gracias a la generosidad desbordante del pueblo.',
    ),
    action: { era: 'mishkan', cameraPreset: 'heichal', storyId: 'mishkan_betzalel', keliId: 'aron_habris', sourceId: 'mishkan_kerashim_coverings', shittahKeys: ['mishkanKerashim'] },
  },
  {
    id: 'chumash_vayakhel_a6_7',
    parshaKey: 'vayakhel',
    aliyos: [6, 7],
    relevance: 'direct',
    title: l6(
      'Vayakhel Shishi–Shevi’i — Menorah, Incense Altar, Bronze Altar & Mirrors Kiyor',
      'ויקהל שישי–שביעי — המנורה, מזבח הזהב, מזבח הנחושת וכיור ממראות הצובאות',
      'ויקהל שישי–שביעי — מנורה, מזבח הזהב, מזבח הנחושת און כיור',
      'Vayakhel Chichi–Chévi’i : Ménorah, Autels et Kiyor des miroirs',
      'Ваякгель Шиши–Швии: Менора, Жертвенники и Кийор из зеркал женщин',
      'Vaiakel Shishí–Shevií: Menorá, Altares y Kiyor de los espejos',
    ),
    summary: l6(
      'Betzalel completes the Menorah, Golden Altar, Bronze Altar, and fashions the copper Kiyor from the copper mirrors cherished by Israel’s righteous women (Shemos 38:8).',
      'בצלאל משלים את המנורה, מזבח הזהב ומזבח הנחושת, ועושה את הכיור ממראות הנחושת של הנשים הצדקניות.',
      'בצלאל פאַרענדיגט די מנורה, מזבחות און מאַכט דעם כיור פון די קופּערנע שפּיגלען פון די אידישע פרויען.',
      'Betsalel achève la Ménorah, les Autels et façonne le Kiyor à partir des miroirs d’airain des femmes vertueuses.',
      'Бецалель завершает Менору и жертвенники и отливает Кийор из медных зеркал праведных женщин Израиля.',
      'Betzalel culmina la Menorá, los Altares y forja el Kiyor con los espejos de cobre de las mujeres justas.',
    ),
    action: { era: 'mishkan', cameraPreset: 'basin', keliId: 'kiyor', sourceId: 'kiyor', shittahKeys: ['kiyorPedestalShape', 'mishkanAltarHeight'] },
  },
  {
    id: 'chumash_pekudei_a2_3',
    parshaKey: 'pekudei',
    aliyos: [2, 3],
    relevance: 'direct',
    title: l6(
      'Pekudei Sheini–Shelishi — Crafting the Eight Bigdei Kehunah',
      'פקודי שני–שלישי — עשיית האפוד, החושן, המעיל, הציץ ובגדי השרד',
      'פקודי שני–שלישי — מאַכן דעם אפוד, חושן, מעיל און ציץ',
      'Pékoudéi Chéni–Chélichi : confection des huit vêtements sacerdotaux',
      'Пкудей Шени–Шлиши: изготовление восьми священных одежд',
      'Pekudei Shení–Shelishí: confección de las ocho vestiduras sagradas',
    ),
    summary: l6(
      'Gold leaf is hammered into fine threads spun together with Techeiles, Argaman, Tola’as Shani, and linen to weave the Ephod, Choshen, Meil, and Tzitz.',
      'רוקעים את פחי הזהב לקצץ פתילים לשזור בתכלת, בארגמן, בתולעת שני ובשש לבגדי הכהן הגדול.',
      'מען קלאַפּט גאָלדענע בלעטער אין פאָדעם צוזאַמען מיט תכלת, ארגמן ותולעת שני פאַר בגדי כהן גדול.',
      'Des feuilles d’or martelées sont filées avec les quatre textiles sacrés pour tisser l’Éphod, le Hochen et le Mé’il.',
      'Золотые листы расковывают в нити и ткут вместе с четырьмя священными пряжами для Эфода, Хошена и Меиля.',
      'Se baten láminas de oro en hilos finos tejidos con los cuatro textiles para el Efod, el Joshen y el Meil.',
    ),
    action: { era: 'mishkan', cameraPreset: 'heichal', keliId: 'bigdei_kehunah', sourceId: 'kohen_gadol', shittahKeys: ['meilBells', 'choshenTribeOrder'] },
  },
  {
    id: 'chumash_pekudei_a5_7',
    parshaKey: 'pekudei',
    aliyos: [5, 6, 7],
    relevance: 'direct',
    title: l6(
      'Pekudei Chamishi–Shevi’i — Erecting the Mishkan on 1 Nissan & Cloud of Glory',
      'פקודי חמישי–שביעי — הקמת המשכן בא׳ בניסן והשראת ענן הכבוד',
      'פקודי חמישי–שביעי — אויפשטעלן דעם משכן א׳ ניסן און ענן הכבוד',
      'Pékoudéi Hamichi–Chévi’i : érection du Michkan le 1er Nissan',
      'Пкудей Хамиши–Швии: воздвижение Мишкана 1 Нисана и Облако Славы',
      'Pekudei Jamishí–Shevií: erección del Mishkán el 1 de Nisán y la Nube',
    ),
    summary: l6(
      'On 1 Nissan Moshe erects the Mishkan, arranges the Aron, Shulchan, Menorah, and Golden Altar, and the Shechinah Cloud fills Ohel Moed.',
      'בא׳ בניסן מקים משה את המשכן, מסדר את הארון, השולחן, המנורה ומזבח הזהב וכבוד ה׳ מלא את המשכן.',
      'א׳ ניסן שטעלט משה רבינו אויף דעם משכן מיט אַלע כלים, און כבוד ה׳ פילט אָן דעם אוהל מועד.',
      'Le 1er Nissan, Moïse dresse le Michkan, installe chaque ustensile sacré et la Nuée de Gloire remplit la Tente.',
      '1 Нисана Моше воздвигает Мишкан, расставляет священные сосуды, и Облако Славы наполняет Шатёр Откровения.',
      'El 1 de Nisán Moshé erige el Mishkán, dispone los utensilios sagrados y la Nube de Gloria llena Ohel Moed.',
    ),
    action: { era: 'mishkan', cameraPreset: 'mount', storyId: 'mishkan_betzalel', sourceId: 'mishkan_kerashim_coverings', shittahKeys: ['mishkanRoof'] },
  },
  {
    id: 'chumash_vp_a2_4',
    parshaKey: 'vayakhel_pekudei',
    aliyos: [2, 3, 4],
    relevance: 'direct',
    title: l6(
      'Vayakhel–Pekudei — Betzalel Constructs Every Mishkan Vessel & Courtyard',
      'ויקהל–פקודי — בצלאל בונה את המשכן, הארון, המנורה, השולחן והמזבחות',
      'ויקהל–פקודי — בצלאל בויט דעם משכן, ארון, מנורה, שולחן און מזבחות',
      'Vayakhel–Pékoudéi : Betsalel construit le Michkan et ses ustensiles',
      'Ваякгель–Пкудей: Бецалель создаёт Мишкан и все священные сосуды',
      'Vaiakel–Pekudei: Betzalel construye el Mishkán y sus utensilios',
    ),
    summary: l6(
      'In combined non-leap years, Aliyos 2–4 sweep through Betzalel’s complete construction of the Aron, Shulchan, Menorah, Incense Altar, Bronze Altar, and Kiyor.',
      'בעליות ב׳–ד׳ של ויקהל–פקודי נשלמת מלאכת המשכן וכל כליו: ארון, שולחן, מנורה, מזבח הזהב, מזבח הנחושת והכיור.',
      'אין ויקהל–פקודי עליות ב׳–ד׳ פאַרענדיגט בצלאל אַלע כלי המשכן: ארון, שולחן, מנורה, מזבחות און כיור.',
      'Dans les années simples, les aliyoth 2–4 embrassent la réalisation complète de tous les ustensiles du Michkan.',
      'В невисокосные годы алии 2–4 охватывают изготовление всех сосудов Мишкана — от Ковчега до Кийора.',
      'En años regulares, las aliot 2–4 abarcan la construcción íntegra de todos los utensilios del Mishkán.',
    ),
    action: { era: 'mishkan', cameraPreset: 'heichal', storyId: 'mishkan_betzalel', keliId: 'menorah', sourceId: 'mishkan_kerashim_coverings', shittahKeys: ['mishkanKerashim', 'menorahBranches'] },
  },
  {
    id: 'chumash_vp_a5_7',
    parshaKey: 'vayakhel_pekudei',
    aliyos: [5, 6, 7],
    relevance: 'direct',
    title: l6(
      'Vayakhel–Pekudei — Bigdei Kehunah & Erecting the Mishkan on 1 Nissan',
      'ויקהל–פקודי — בגדי הכהונה, ברכת משה והקמת המשכן בא׳ בניסן',
      'ויקהל–פקודי — בגדי כהונה, משהס ברכה און הקמת המשכן א׳ ניסן',
      'Vayakhel–Pékoudéi : vêtements sacerdotaux et érection du Michkan',
      'Ваякгель–Пкудей: одежды коэнов и воздвижение Мишкана 1 Нисана',
      'Vaiakel–Pekudei: vestiduras sacerdotales y erección del Mishkán',
    ),
    summary: l6(
      'Completing the Choshen, Ephod, Meil, and Tzitz, Moshe blesses the artisans and erects the Mishkan on 1 Nissan as the Cloud of Glory descends.',
      'השלמת בגדי הכהונה, ברכת משה לעושי המלאכה והקמת המשכן בא׳ בניסן בהשראת השכינה.',
      'פאַרענדיגן בגדי כהונה, משה רבינוס ברכה און אויפשטעלן דעם משכן א׳ ניסן מיטן ענן הכבוד.',
      'Achèvement des habits sacerdotaux, bénédiction de Moïse et érection du Michkan sous la Nuée de Gloire.',
      'Завершение священных одежд, благословение Моше и воздвижение Мишкана 1 Нисана под Облаком Славы.',
      'Conclusión de las vestiduras, bendición de Moshé y erección del Mishkán bajo la Nube de Gloria.',
    ),
    action: { era: 'mishkan', cameraPreset: 'mount', keliId: 'bigdei_kehunah', storyId: 'mishkan_betzalel', sourceId: 'kohen_gadol', shittahKeys: ['choshenTribeOrder'] },
  },

  // === Sefer Vayikra ===
  {
    id: 'chumash_vayikra_a1',
    parshaKey: 'vayikra',
    aliyos: [1],
    relevance: 'direct',
    title: l6(
      'Vayikra Rishon — Korban Olah: Semichah, Northern Slaughter & Zerikah',
      'ויקרא ראשון — קרבן העולה: סמיכה, שחיטה בצפון וזריקה סביב המזבח',
      'ויקרא ראשון — קרבן עולה: סמיכה, שחיטה אין צפון און זריקה',
      'Vayikra Richon : l’holocauste (Ola), Sémikha et aspersion',
      'Ваикра Ришон: всесожжение Ола, Смиха и окропление Жертвенника',
      'Vaikrá Rishón: holocausto Olá, Semijá y aspersión en el Altar',
    ),
    summary: l6(
      'Toras Kohanim opens with the wholly ascended Olah offering — Semichah, slaughter north of the Altar, two-corner four-wall Zerikah, and complete burning.',
      'תורת כהנים פותחת בקרבן העולה הכליל לה׳: סמיכה, שחיטה בצפון המזבח, זריקה בשתי מתנות והקטרת כל איבריה.',
      'תורת כהנים הייבט אָן מיט קרבן עולה: סמיכה, שחיטה אין צפון, זריקה און הקטרה אויפן מזבח.',
      'Le Lévitique s’ouvre sur l’Ola, entièrement consumée pour Hachem après la Sémikha et l’aspersion du sang.',
      'Книга Ваикра открывается жертвой Ола: возложение рук Смиха, заклание на севере и полное вознесение на огне.',
      'Vaikrá abre con la ofrenda Olá: imposición de manos, degüello al norte y combustión total en el Altar.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', sequenceId: 'korban_olah', stageId: 'olah_1_semichah', sourceId: 'korbanos_seder', shittahKeys: ['kodsheiKodashimAltarTop'] },
  },
  {
    id: 'chumash_vayikra_a2_3',
    parshaKey: 'vayikra',
    aliyos: [2, 3],
    relevance: 'direct',
    title: l6(
      'Vayikra Sheini–Shelishi — Bird Offerings & Five Types of Menachos',
      'ויקרא שני–שלישי — עולת העוף, מליקה וחמשת מיני המנחות',
      'ויקרא שני–שלישי — עולת העוף און די פינף מינים מנחות',
      'Vayikra Chéni–Chélichi : holocauste d’oiseau et offrandes de farine',
      'Ваикра Шени–Шлиши: птичье всесожжение и пять видов хлебных приношений',
      'Vaikrá Shení–Shelishí: ofrenda de aves y cinco tipos de Menajot',
    ),
    summary: l6(
      'Every Jew’s offering is equally beloved — from fine-flour Menachos salted with the covenant of salt to the poor person’s turtledove Olas HaOf.',
      'אחד המרבה ואחד הממעיט: עולת העוף הנמלקת בראש המזבח וחמשת מיני המנחות הנקמצות במלח ברית עולם.',
      'עולת העוף אויפן מזבח און די פינף מינים מנחות מיט אויל, לבונה און זאַלץ.',
      'L’offrande d’oiseau et les cinq offrandes de farine fine, assaisonnées du sel de l’alliance, sont également chères à Hachem.',
      'Птичье всесожжение и пять видов хлебных приношений с солью завета равно дороги Вс-вышнему.',
      'La ofrenda de ave y las cinco ofrendas de harina con sal del pacto son igualmente preciadas ante Hashem.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', sequenceId: 'korban_menachos', stageId: 'menachos_1_mixing', sourceId: 'korban_menachos_haof', shittahKeys: [] },
  },
  {
    id: 'chumash_vayikra_a4',
    parshaKey: 'vayikra',
    aliyos: [4],
    relevance: 'direct',
    title: l6(
      'Vayikra Revi’i — Korban Shelamim: Peace Shared Between Altar, Kohanim & Owner',
      'ויקרא רביעי — קרבן השלמים המביא שלום למזבח, לכהנים ולבעלים',
      'ויקרא רביעי — קרבן שלמים וואָס ברענגט שלום פאַרן מזבח, כהנים און בעלים',
      'Vayikra Révi’i : Chélamim, offrande de paix partagée à Jérusalem',
      'Ваикра Ревии: мирная жертва Шламим — трапеза мира в Иерусалиме',
      'Vaikrá Revií: Shelamim, ofrenda de paz compartida en Jerusalén',
    ),
    summary: l6(
      'Shelamim brings peace to all: its Emurim ascend the Altar, breast and thigh go to the Kohanim, and the family feasts together in Jerusalem.',
      'השלמים משימים שלום בעולם: האימורים למזבח, חזה ושוק לכהנים והבשר נאכל למשפחה בשמחה בירושלים.',
      'שלמים מאַכט שלום: אימורים אויפן מזבח, חזה ושוק פאַר די כהנים און די משפחה עסט בשמחה אין ירושלים.',
      'Le Chélamim unit tous les convives : graisses sur l’Autel, parts aux Kohanim et repas festif familial à Jérusalem.',
      'Шламим дарит мир всем: тук возносится на Жертвенник, доля даётся коэнам, а семья пирует в Иерусалиме.',
      'Shelamim une a todos: partes al Altar, porciones a los Kohanim y banquete familiar alegre en Jerusalén.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', sequenceId: 'korban_shelamim', stageId: 'shelamim_1_shechitah', sourceId: 'korban_shelamim_todah', shittahKeys: [] },
  },
  {
    id: 'chumash_vayikra_a5_6',
    parshaKey: 'vayikra',
    aliyos: [5, 6],
    relevance: 'direct',
    title: l6(
      'Vayikra Chamishi–Shishi — Inner Chatas Pnimis & Four-Horn Chatas',
      'ויקרא חמישי–שישי — חטאות הפנימיות בהיכל וחטאת ארבע הקרנות',
      'ויקרא חמישי–שישי — חטאת פנימית אין היכל און חטאת אויף די פיר קרנות',
      'Vayikra Hamichi–Chichi : Hatath intérieure et quatre cornes',
      'Ваикра Хамиши–Шиши: внутренний Хатат в Хейхале и четыре рога',
      'Vaikrá Jamishí–Shishí: Jatat interior y los cuatro cuernos',
    ),
    summary: l6(
      'Blood of the Kohen Mashiach and communal bulls is sprinkled seven times before the Paroches and on the Golden Altar; individual Chatas blood crowns the outer four horns.',
      'דם פר כהן משיח ופר העלם דבר מוזה בהיכל כנגד הפרוכת ומזבח הזהב, וחטאת יחיד ניתנת על ארבע קרנות המזבח החיצון.',
      'דם פר כהן משיח שפּרענקט מען אין היכל פאַר דער פרוכת, און חטאת יחיד אויף די פיר קרנות פונעם אויסערן מזבח.',
      'Le sang du taureau communautaire est aspergé dans le Héikhal, tandis que la Hatath individuelle marque les quatre cornes.',
      'Кровь общественного быка кропят в Хейхале перед завесой, а кровь личного Хатата наносят на четыре рога внешнего Жертвенника.',
      'La sangre del toro comunitario se asperja en el Heijal y la del Jatat individual en los cuatro cuernos del Altar.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'heichal', sequenceId: 'korban_chatas_pnimis', stageId: 'pnimis_2_heichal', sourceId: 'korban_chatas_karnos', shittahKeys: ['altarHornsHollow'] },
  },
  {
    id: 'chumash_vayikra_a7',
    parshaKey: 'vayikra',
    aliyos: [7],
    relevance: 'direct',
    title: l6(
      'Vayikra Shevi’i — Asham Meilos & Asham Gezeilos Guilt Offerings',
      'ויקרא שביעי — אשם מעילות ואשם גזילות בעזרת המקדש',
      'ויקרא שביעי — אשם מעילות און אשם גזילות אין עזרה',
      'Vayikra Chévi’i : offrandes de culpabilité Acham Mé’iloth et Guézéloth',
      'Ваикра Швии: повинные жертвы Ашам Меилот и Ашам Гзейлот',
      'Vaikrá Shevií: ofrendas de culpa Asham Meilot y Guezelot',
    ),
    summary: l6(
      'Concludes Vayikra with Asham rams atoning for unintentional sacrilege (Meilah) and sworn monetary wrongs after full restitution.',
      'חותם את פרשת ויקרא באיל האשם המכפר על מעילה בקדשים ועל שבועת הפיקדון לאחר השבת הגזילה.',
      'ענדיגט פרשת ויקרא מיטן איל אשם אויף מעילה אין קדשים און נאָכן אומקערן גזילה.',
      'Conclut Vayikra par le bélier Acham expiant la Mé’ila et les torts financiers après restitution complète.',
      'Завершает главу Ваикра жертвой Ашам за Меилу и имущественные нарушения после полного возмещения.',
      'Concluye Vaikrá con el carnero Asham por Meilá y faltas patrimoniales tras la restitución íntegra.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'rings', sequenceId: 'korban_asham', stageId: 'asham_1_shechitah', sourceId: 'korbanos_seder', shittahKeys: ['beisHaMitbachayimGrid'] },
  },
  // --- TZAV & SHEMINI ---
  {
    id: 'chumash_tzav_a1',
    parshaKey: 'tzav',
    aliyos: [1],
    relevance: 'direct',
    title: l6(
      'Tzav Rishon — Terumas HaDeshen & “A Perpetual Fire Shall Burn on the Altar”',
      'צו ראשון — תרומת הדשן ו״אש תמיד תוקד על המזבח לא תכבה״',
      'צו ראשון — תרומת הדשן און ״אש תמיד תוקד על המזבח לא תכבה״',
      'Tsav Richon : prélèvement des cendres et feu perpétuel de l’Autel',
      'Цав Ришон: уборка пепла и вечный огонь на Жертвеннике',
      'Tzav Rishón: retiro de cenizas y fuego perpetuo sobre el Altar',
    ),
    summary: l6(
      'Every morning opens with the Kohen clearing Terumas HaDeshen in linen vestments and feeding the perpetual heavenly fire on the Mizbeach.',
      'כל בוקר נפתח בתרומת הדשן בבגדי לבן ובהזנת אש התמיד שאינה כבה לעולם מעל המזבח.',
      'יעדער אינדערפרי הייבט זיך אָן מיט תרומת הדשן און דעם אש תמיד וואָס לעשט זיך קיינמאָל ניט אויס.',
      'Chaque matin débute par le prélèvement des cendres et l’entretien du feu perpétuel sur l’Autel.',
      'Каждое утро начинается с уборки пепла и поддержания вечного огня, неугасимо пылающего на Жертвеннике.',
      'Cada mañana comienza retirando las cenizas y avivando el fuego perpetuo sobre el Altar.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', sequenceId: 'tamid', stageId: 'daily_terumas_hadeshen', storyId: 'terumas_hadeshen_payis', sourceId: 'avodah_mizbeach', shittahKeys: ['terumasHaDeshenGarments', 'altarMaarachos'] },
  },
  {
    id: 'chumash_tzav_a2_3',
    parshaKey: 'tzav',
    aliyos: [2, 3],
    relevance: 'direct',
    title: l6(
      'Tzav Sheini–Shelishi — Kohen Gadol’s Chavitin & Forty-Loaf Korban Todah',
      'צו שני–שלישי — חביתי כהן גדול וארבעים לחמי קרבן התודה',
      'צו שני–שלישי — חביתי כהן גדול און די פערציג לחמי תודה',
      'Tsav Chéni–Chélichi : Havitin du Kohen Gadol et quarante pains de Toda',
      'Цав Шени–Шлиши: Хавитин первосвященника и сорок хлебов Тоды',
      'Tzav Shení–Shelishí: Javitín del Kohén Gadol y cuarenta panes de Todá',
    ),
    summary: l6(
      'Daily twelve-loaf Chavitin offered half at dawn and half at dusk, followed by the thanksgiving Todah banquet with forty matzah and chametz loaves.',
      'מנחת חביתי כהן גדול מחציתה בבוקר ומחציתה בערב, וסעודת קרבן התודה בארבעים לחמי חמץ ומצה.',
      'חביתי כהן גדול האַלב אין דער פרי און האַלב פאַרנאַכט, און קרבן תודה מיט פערציג ברויטן.',
      'Les douze galettes quotidiennes du Kohen Gadol, puis le festin de reconnaissance Toda et ses quarante pains.',
      'Ежедневные хлебы Хавитин первосвященника и благодарственная жертва Тода с сорока хлебами.',
      'Los panes diarios Javitín del Kohén Gadol y el banquete de gratitud Todá con sus cuarenta panes.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', sequenceId: 'korban_todah', stageId: 'todah_3_loaves_feast', keliId: 'chavitin_pans', sourceId: 'korban_shelamim_todah', shittahKeys: ['pinchasChavitinPlacement'] },
  },
  {
    id: 'chumash_tzav_a4_7',
    parshaKey: 'tzav',
    aliyos: [4, 5, 6, 7],
    relevance: 'direct',
    title: l6(
      'Tzav Revi’i–Shevi’i — Seven Days of Milu’im Consecration at Ohel Moed',
      'צו רביעי–שביעי — שבעת ימי המילואים ומשיחת אהרן ובניו במשכן',
      'צו רביעי–שביעי — די זיבן ימי המילואים ביים אוהל מועד',
      'Tsav Révi’i–Chévi’i : sept jours d’investiture à la Tente d’Assignation',
      'Цав Ревии–Швии: семь дней освящения Мишкана и коэнов',
      'Tzav Revií–Shevií: siete días de consagración en Ohel Moed',
    ),
    summary: l6(
      'Before the entire assembly Moshe anoints the Mishkan vessels with Shemen HaMishchah and installs Aharon and his sons through seven days of Milu’im.',
      'לעיני כל העדה מושח משה את כלי המשכן בשמן המשחה ומחנך את אהרן ובניו שבעת ימי המילואים.',
      'פאַרן גאַנצן פאָלק זאַלבט משה די כלי המשכן מיט שמן המשחה און מחנך אהרן ובניו שבעת ימים.',
      'Devant toute l’assemblée, Moïse oint les ustensiles du Michkan et consacre Aaron et ses fils sept jours durant.',
      'Перед всей общиной Моше помазывает сосуды Мишкана елеем и посвящает Аарона и его сыновей в течение семи дней.',
      'Ante toda la congregación, Moshé unge los utensilios del Mishkán y consagra a Aharón y sus hijos siete días.',
    ),
    action: { era: 'mishkan', cameraPreset: 'altar', eventId: 'kohen_gadol_investiture', stepId: 'kg_anointing', keliId: 'shemen_hamishchah', sourceId: 'kohen_gadol_investiture_rite', shittahKeys: [] },
  },
  {
    id: 'chumash_shemini_a1_2',
    parshaKey: 'shemini',
    aliyos: [1, 2],
    relevance: 'direct',
    title: l6(
      'Shemini Rishon–Sheini — The Eighth Day: Aharon’s Inaugural Offerings & Blessing',
      'שמיני ראשון–שני — היום השמיני, קרבנות אהרן, ברכת העם וגילוי כבוד ה׳',
      'שמיני ראשון–שני — יום השמיני, אהרנס ערשטע קרבנות און ברכת העם',
      'Chémini Richon–Chéni : le Huitième Jour, offrandes d’Aaron et Gloire divine',
      'Шмини Ришон–Шени: Восьмой день, первые жертвы Аарона и явление Славы',
      'Sheminí Rishón–Shení: el Octavo Día, ofrendas de Aharón y Gloria divina',
    ),
    summary: l6(
      'On 1 Nissan (Vayikra 9:1–23), Aharon offers his inaugural sacrifices, lifts his hands to bless Israel, and enters Ohel Moed with Moshe as the Glory of Hashem appears to the nation.',
      'בא׳ בניסן (ויקרא ט׳, א׳–כ״ג) מקריב אהרן את קרבנותיו הראשונים, נושא כפיו לעם ונכנס עם משה לאוהל מועד בגילוי כבוד ה׳.',
      'א׳ ניסן (ויקרא ט׳, א׳–כ״ג) מקריב אהרן זיינע ערשטע קרבנות, בענטשט דאָס פאָלק און כבוד ה׳ באַווייזט זיך.',
      'Le 1er Nissan (Lév. 9:1–23), Aaron offre ses premiers sacrifices, bénit le peuple et entre avec Moïse tandis que la Gloire apparaît.',
      '1 Нисана (Ваикра 9:1–23) Аарон приносит первые жертвы, благословляет народ и входит с Моше в Шатёр при явлении Славы Вс-вышнего.',
      'El 1 de Nisán (Vaikrá 9:1–23), Aharón presenta sus primeras ofrendas, bendice al pueblo y entra con Moshé al revelarse la Gloria.',
    ),
    action: { era: 'mishkan', cameraPreset: 'altar', storyId: 'mishkan_eighth_day', sourceId: 'mishkan_bronze_altar', shittahKeys: ['mishkanAltarHeight'] },
  },
  {
    id: 'chumash_shemini_a3',
    parshaKey: 'shemini',
    aliyos: [3],
    relevance: 'direct',
    title: l6(
      'Shemini Shelishi — Heavenly Fire (9:24), Nadav & Avihu & Silence of Aharon',
      'שמיני שלישי — ירידת אש מן השמים (ט׳, כ״ד), נדב ואביהוא ושתיקת אהרן',
      'שמיני שלישי — הימלישע פייער (ט׳, כ״ד), נדב ואביהוא און ״וידום אהרן״',
      'Chémini Chélichi : feu céleste (9:24), Nadav, Avihou et silence d’Aaron',
      'Шмини Шлиши: небесный огонь (9:24), Надав и Авиу и молчание Аарона',
      'Sheminí Shelishí: fuego celestial (9:24), Nadav, Avihú y el silencio de Aharón',
    ),
    summary: l6(
      'Opens with heavenly fire consuming the Altar offerings amid joyous song (Vayikra 9:24), followed by Nadav and Avihu’s unauthorized incense, Aharon’s awe-filled silence, and the ban on serving after wine.',
      'פותחת בירידת האש מן השמים האוכלת את העולה על המזבח (ט׳, כ״ד), ובהמשך אש זרה של נדב ואביהוא, שתיקת אהרן ואיסור שתויי יין.',
      'הייבט אָן מיטן הימלישן פייער אויפן מזבח (ט׳, כ״ד), נאָכדעם נדב ואביהוא, ״וידום אהרן״ און איסור שתויי יין.',
      'S’ouvre sur le feu céleste consumant l’offrande (Lév. 9:24), suivi de Nadav et Avihou, du silence d’Aaron et de l’interdiction du vin avant le service.',
      'Открывается нисхождением небесного огня на Жертвенник (9:24), за чем следуют гибель Надава и Авиу, молчание Аарона и запрет вина перед служением.',
      'Abre con el fuego celestial sobre el Altar (Vaikrá 9:24), seguido de Nadav y Avihú, el silencio de Aharón y la prohibición de vino al servir.',
    ),
    action: { era: 'mishkan', cameraPreset: 'heichal', storyId: 'nadav_avihu_silence', keliId: 'ketores_machtah', sourceId: 'avodah_ketores', shittahKeys: [] },
  },
  {
    id: 'chumash_shemini_a4_5',
    parshaKey: 'shemini',
    aliyos: [4, 5],
    relevance: 'direct',
    title: l6(
      'Shemini Revi’i–Chamishi — Eating Priestly Portions & Aharon’s Onen Ruling',
      'שמיני רביעי–חמישי — אכילת המנחה והחטאת בעזרה ודין אונן בקדשים',
      'שמיני רביעי–חמישי — עסן מנחה וחטאת אין עזרה און דין אונן',
      'Chémini Révi’i–Hamichi : parts sacerdotales et loi du Kohen endeuillé (Onen)',
      'Шмини Ревии–Хамиши: вкушение долей коэнов и закон Онена о жертвах',
      'Sheminí Revií–Jamishí: porciones sacerdotales y fallo de Aharón sobre el Onén',
    ),
    summary: l6(
      'Moshe instructs Aharon, Elazar, and Isamar on eating the Minchah and Shelamim portions in the sacred courtyard, and accepts Aharon’s halachic insight on burning the Rosh Chodesh Chatas while an Onen.',
      'משה מדריך את אהרן, אלעזר ואיתמר באכילת המנחה והחזה והשוק במקום קדוש, ומודה לאהרן בדין חטאת ראש חודש לאונן.',
      'משה לערנט אהרן מיט זיינע זין דינים פון אכילת קדשים און איז מודה צו אהרן וועגן דער חטאת ראש חודש פאַר אַן אונן.',
      'Moïse précise l’endroit où consommer la Min’ha et les parts, et approuve la décision d’Aaron concernant le Hatath du néoménie pour un Onen.',
      'Моше наставляет Аарона, Эльазара и Итамара о вкушении Минхи и соглашается с решением Аарона о жертве Хатат в день траура.',
      'Moshé instruye sobre el consumo de la Minjá en el atrio y acepta el fallo de Aharón respecto a la Jatat de Rosh Jódesh en duelo.',
    ),
    action: { era: 'mishkan', cameraPreset: 'altar', storyId: 'nadav_avihu_silence', sourceId: 'korbanos_seder', shittahKeys: [] },
  },
  // --- TAZRIA, METZORA, ACHAREI MOS, EMOR, BEHAR, BECHUKOSAI ---
  {
    id: 'chumash_metzora_a1_3',
    parshaKey: 'metzora',
    aliyos: [1, 2, 3],
    relevance: 'direct',
    title: l6(
      'Metzora Rishon–Shelishi — Birds, Cedar, Hyssop & Sha’ar Nikanor Purification',
      'מצורע ראשון–שלישי — שתי הציפורים, אשם מצורע ומתן בהונות בשער ניקנור',
      'מצורע ראשון–שלישי — צוויי פייגל, אשם מצורע און שער ניקנור',
      'Métsora Richon–Chélichi : oiseaux, cèdre, hysope et porte de Nikanor',
      'Мецора Ришон–Шлиши: две птицы, кедр, иссоп и ворота Никанора',
      'Metzorá Rishón–Shelishí: aves, cedro, hisopo y puerta de Nikanor',
    ),
    summary: l6(
      'The healed Metzora undergoes the two-bird cedar-and-hyssop rite outside the camp and completes day-eight Asham blood and oil application at Sha’ar Nikanor.',
      'המצורע הנרפא מיטהר בשתי ציפורים, עץ ארז ואזוב ומשלים ביום השמיני מתן דם האשם והשמן בשער ניקנור.',
      'דער מצורע רייניגט זיך מיט צוויי פייגל און אזוב און פאַרענדיגט זיין טהרה ביים שער ניקנור.',
      'Le Métsora guéri accomplit le rite des oiseaux puis reçoit le sang de l’Acham et l’huile à la porte de Nikanor.',
      'Исцелившийся мецора проходит обряд двух птиц и завершает очищение кровью Ашама и елеем у ворот Никанора.',
      'El Metzorá curado realiza el rito de las aves y completa su purificación con sangre y aceite en Nikanor.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'inner', eventId: 'taharas_hametzora', stepId: 'metzora_nikanor_behonos', storyId: 'nikanor_metzora_threshold', sourceId: 'taharas_hametzora_rite', shittahKeys: ['metzoraExtraImmersion'] },
  },
  {
    id: 'chumash_metzora_a5_7',
    parshaKey: 'metzora',
    aliyos: [5, 6, 7],
    relevance: 'direct',
    title: l6(
      'Metzora Chamishi–Shevi’i — Zav & Zavah Bird Offerings at the Azarah',
      'מצורע חמישי–שביעי — טהרת הזב והזבה וקרבנות העוף בעזרה',
      'מצורע חמישי–שביעי — טהרת זב און זבה מיט זייערע עופות־קרבנות',
      'Métsora Hamichi–Chévi’i : offrandes d’oiseaux du Zav et de la Zava',
      'Мецора Хамиши–Швии: очистительные жертвы зава и завы',
      'Metzorá Jamishí–Shevií: ofrendas de aves del zav y la zavá',
    ),
    summary: l6(
      'After seven clean days — with natural spring water (Mayim Chayim) required specifically for the Zav and a standard Mikveh for the Zavah (Mikva’os 1:5) — each brings two turtledoves or pigeons to Ohel Moed.',
      'לאחר שבעת ימי נקיים — בטבילת מים חיים לזב ובמקווה כשר לזבה (מקואות א׳, ה׳) — מביא כל אחד שתי תורים או בני יונה אל פתח אוהל מועד.',
      'נאָך זיבן ריינע טעג — מיט מים חיים פאַרן זב און אַ כשרע מקווה פאַר דער זבה (מקואות א׳, ה׳) — ברענגט יעדער צוויי טויבן צום אוהל מועד.',
      'Après sept jours purs — immersion en eau vive pour le Zav uniquement et mikvé ordinaire pour la Zava (Mikva’oth 1:5) — chacun offre deux tourterelles ou colombes.',
      'После семи чистых дней — с погружением в живую родниковую воду только для зава и в обычную микву для завы (Микваот 1:5) — каждый приносит двух горлиц или голубей.',
      'Tras siete días puros — con agua de manantial únicamente para el zav y mikvé regular para la zavá (Mikvaot 1:5) — cada uno lleva dos tórtolas o pichones a Ohel Moed.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'inner', eventId: 'mechusrei_kapparah', stepId: 'mk_zav_zavah', sourceId: 'mechusrei_kapparah_rite', shittahKeys: ['shofarosBirdChests'] },
  },
  {
    id: 'chumash_tm_a1',
    parshaKey: 'tazria_metzora',
    aliyos: [1],
    relevance: 'direct',
    title: l6(
      'Tazria–Metzora Rishon — Yoledes Offering & Priestly Tzara’as Diagnosis',
      'תזריע–מצורע ראשון — קרבן היולדת וראיית נגעים בידי הכהן',
      'תזריע–מצורע ראשון — קרבן יולדת און בדיקת נגעים דורך אַ כהן',
      'Tazria–Métsora Richon : offrande de l’accouchée et examen sacerdotal',
      'Тазриа–Мецора Ришон: жертва роженицы и осмотр коэна',
      'Tazría–Metzorá Rishón: ofrenda de la parturienta y examen sacerdotal',
    ),
    summary: l6(
      'Opens combined Tazria–Metzora (Vayikra 12:1–13:23) with the new mother’s Olah and bird Chatas at Ohel Moed and the Kohen’s halachic examination of Tzara’as.',
      'פותחת את תזריע–מצורע (ויקרא י״ב, א׳–י״ג, כ״ג) בקרבן עולה וחטאת העוף של היולדת ובדיקת הנגעים בידי הכהן.',
      'הייבט אָן תזריע–מצורע מיטן קרבן יולדת און דער בדיקת נגעים דורך אַ כהן.',
      'Ouvre Tazria–Métsora (Lév. 12:1–13:23) par l’offrande de la jeune mère et le diagnostic sacerdotal.',
      'Открывает Тазриа–Мецора (Ваикра 12:1–13:23) жертвой роженицы и осмотром коэна.',
      'Abre Tazría–Metzorá (Vaikrá 12:1–13:23) con la ofrenda de la parturienta y el examen del Kohén.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'inner', eventId: 'mechusrei_kapparah', stepId: 'mk_yoledes', sourceId: 'mechusrei_kapparah_rite', shittahKeys: ['shofarosBirdChests'] },
  },
  {
    id: 'chumash_tm_a4_5',
    parshaKey: 'tazria_metzora',
    aliyos: [4, 5],
    relevance: 'direct',
    title: l6(
      'Tazria–Metzora Revi’i–Chamishi — Taharas HaMetzora at Sha’ar Nikanor',
      'תזריע–מצורע רביעי–חמישי — טהרת המצורע וקרבנותיו בשער ניקנור',
      'תזריע–מצורע רביעי–חמישי — טהרת המצורע ביים שער ניקנור',
      'Tazria–Métsora Révi’i–Hamichi : purification du Métsora à Nikanor',
      'Тазриа–Мецора Ревии–Хамиши: очищение Мецоры у ворот Никанора',
      'Tazría–Metzorá Revií–Jamishí: purificación del Metzorá en Nikanor',
    ),
    summary: l6(
      'Aliyos 4–5 (Vayikra 13:55–14:32) cover the healed Metzora’s two-bird, cedar, crimson wool, and hyssop rite plus the day-eight Asham and sliding-scale offerings at Sha’ar Nikanor.',
      'עליות ד׳–ה׳ (י״ג, נ״ה–י״ד, ל״ב) כוללות את טהרת המצורע בשתי הציפורים, עץ ארז ואזוב, אשם מצורע וקרבנות הדל בשער ניקנור.',
      'עליות ד׳–ה׳ (י״ג, נ״ה–י״ד, ל״ב) שילדערן טהרת המצורע מיט צוויי פייגל, אַרז, אזוב און דעם טקס ביים שער ניקנור.',
      'Les aliyoth 4–5 (13:55–14:32) couvrent le rite des oiseaux, cèdre et hysope ainsi que l’offrande du Métsora à Nikanor.',
      'Алии 4–5 (13:55–14:32) охватывают обряд двух птиц, кедра и иссопа и очищение Мецоры у ворот Никанора.',
      'Las aliot 4–5 (13:55–14:32) abarcan el rito de aves, cedro e hisopo y las ofrendas del Metzorá en Nikanor.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'inner', eventId: 'taharas_hametzora', stepId: 'metzora_nikanor_behonos', storyId: 'nikanor_metzora_threshold', sourceId: 'taharas_hametzora_rite', shittahKeys: ['metzoraExtraImmersion'] },
  },
  {
    id: 'chumash_tm_a6',
    parshaKey: 'tazria_metzora',
    aliyos: [6],
    relevance: 'direct',
    title: l6(
      'Tazria–Metzora Shishi — House Tzara’as & Zav Spring-Water Bird Offerings',
      'תזריע–מצורע שישי — נגעי בתים וטהרת הזב במים חיים ובשתי תורים',
      'תזריע–מצורע שישי — נגעי בתים און טהרת הזב מיט מים חיים און טויבן',
      'Tazria–Métsora Chichi : maisons atteintes et purification en eau vive du Zav',
      'Тазриа–Мецора Шиши: цараат домов и очищение зава в родниковой воде',
      'Tazría–Metzorá Shishí: casas afectadas y purificación en agua viva del zav',
    ),
    summary: l6(
      'Shishi (Vayikra 14:33–15:15) pairs priestly house-Tzara’as purification with the Zav’s immersion in spring water (Mayim Chayim) and two bird atonement offerings.',
      'עליית שישי (י״ד, ל״ג–ט״ו, ט״ו) מחברת את טהרת הבית עם טבילת הזב במים חיים והבאת שתי תורים או בני יונה לעזרה.',
      'שישי (י״ד, ל״ג–ט״ו, ט״ו) פאַרבינדט נגעי בתים מיטן זבס טבילה אין מים חיים און זיינע עופות־קרבנות.',
      'La sixième aliya (14:33–15:15) unit la purification des maisons à l’immersion du Zav en eau vive et ses deux oiseaux.',
      'Шестая алия (14:33–15:15) объединяет очищение домов с омовением зава в живой родниковой воде и жертвой двух птиц.',
      'La sexta aliá (14:33–15:15) une la purificación de las casas con la inmersión del zav en agua de manantial y sus dos aves.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'inner', eventId: 'mechusrei_kapparah', stepId: 'mk_zav_zavah', sourceId: 'mechusrei_kapparah_rite', shittahKeys: ['shofarosBirdChests'] },
  },
  {
    id: 'chumash_tm_a7',
    parshaKey: 'tazria_metzora',
    aliyos: [7],
    relevance: 'direct',
    title: l6(
      'Tazria–Metzora Shevi’i — Zavah Bird Offerings & Sanctuary Purity Guardrails',
      'תזריע–מצורע שביעי — קרבנות העוף של הזבה ושמירת טהרת המשכן',
      'תזריע–מצורע שביעי — קרבנות העוף פון דער זבה און טהרת המשכן',
      'Tazria–Métsora Chévi’i : offrandes d’oiseaux de la Zava et pureté du Sanctuaire',
      'Тазриа–Мецора Швии: птичьи жертвы завы и чистота Святилища',
      'Tazría–Metzorá Shevií: ofrendas de aves de la zavá y pureza del Santuario',
    ),
    summary: l6(
      'Concludes combined Tazria–Metzora (Vayikra 15:16–33) with the Zavah’s Mikveh immersion and two bird atonement offerings, warning Israel to guard the Mishkan from Tumah.',
      'חותמת את פרשת תזריע–מצורע (ט״ו, ט״ז–ל״ג) בטבילת הזבה במקווה ובקרבנות העוף שלה, ובאזהרה ״והזרתם את בני ישראל מטומאתם״ לשמירת המשכן.',
      'פאַרענדיגט תזריע–מצורע (ט״ו, ט״ז–ל״ג) מיט דער זבהס מקווה־טבילה, אירע עופות־קרבנות און היטן די טהרה פונעם משכן.',
      'Clôt Tazria–Métsora (15:16–33) par l’immersion de la Zava au mikvé et ses deux oiseaux, rappelant de préserver la pureté du Michkan.',
      'Завершает Тазриа–Мецора (15:16–33) омовением завы в микве и её птичьими жертвами с предостережением хранить чистоту Мишкана.',
      'Concluye Tazría–Metzorá (15:16–33) con la inmersión de la zavá en mikvé y sus ofrendas de aves, resguardando la pureza del Mishkán.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'inner', eventId: 'mechusrei_kapparah', stepId: 'mk_zav_zavah', sourceId: 'mechusrei_kapparah_rite', shittahKeys: ['shofarosBirdChests'] },
  },
  {
    id: 'chumash_acharei_a1_3',
    parshaKey: 'acharei_mos',
    aliyos: [1, 2, 3],
    relevance: 'direct',
    title: l6(
      'Acharei Mos Rishon–Shelishi — Complete Yom Kippur Avodah in Kodesh HaKodashim',
      'אחרי מות ראשון–שלישי — סדר עבודת יום הכיפורים בקודש הקודשים',
      'אחרי מות ראשון–שלישי — דער גאַנצער סדר עבודת יום כיפור',
      'A’haréi Moth Richon–Chélichi : service de Yom Kippour au Saint des Saints',
      'Ахарей Мот Ришон–Шлиши: служение Йом Кипура в Святая Святых',
      'Ajarei Mot Rishón–Shelishí: servicio de Iom Kipur en el Kódesh HaKodashim',
    ),
    summary: l6(
      'Vayikra 16 prescribes the Kohen Gadol’s white linen vestments, lottery over the two goats, incense cloud before the Kapores, and atonement blood sprinklings.',
      'ויקרא ט״ז מצווה על בגדי הלבן של הכהן הגדול, הגרלת שני השעירים, ענן הקטורת בקודש הקודשים והזאות הדם.',
      'ויקרא ט״ז שילדערט בגדי לבן, די גורלות, ענן הקטורת אין קודש הקודשים און די הזאות.',
      'Lévitique 16 prescrit les habits de lin blanc, le tirage des boucs, la nuée d’encens et les aspersions de sang.',
      'Ваикра 16 предписывает белые льняные одежды, жребий двух козлов, облако Кеторет и окропления в Святая Святых.',
      'Vaikrá 16 prescribe las vestiduras de lino blanco, el sorteo de los machos cabríos, el incienso y las aspersiones.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'ark', sequenceId: 'yom_kippur', stageId: 'inner_ketores', keliId: 'kalpi_goralos', sourceId: 'kodesh_hakodashim', shittahKeys: ['yomKippurHeichalRoute', 'bigdeiLavanGrade'] },
  },
  {
    id: 'chumash_amk_a1_2',
    parshaKey: 'acharei_mos_kedoshim',
    aliyos: [1, 2],
    relevance: 'direct',
    title: l6(
      'Acharei Mos–Kedoshim Rishon–Sheini — Yom Kippur Avodah & Azazel',
      'אחרי מות–קדושים ראשון–שני — עבודת הכהן הגדול ביום הכיפורים',
      'אחרי מות–קדושים ראשון–שני — עבודת יום כיפור אין קודש הקודשים',
      'A’haréi Moth–Kédochim Richon–Chéni : service de Yom Kippour',
      'Ахарей Мот–Кдошим Ришон–Шени: служение Йом Кипура и Азазель',
      'Ajarei Mot–Kedoshim Rishón–Shení: servicio de Iom Kipur y Azazel',
    ),
    summary: l6(
      'In combined years, Aliyos 1–2 cover the entire Vayikra 16 Yom Kippur liturgy from goat lottery and inner Ketores to dispatching the Azazel goat.',
      'בשנים פשוטות כוללות עליות א׳–ב׳ את כל עבודת יום הכיפורים מגורל השעירים וקטורת הפנים ועד שילוח לעזאזל.',
      'אין פשוטע יאָרן נעמען עליות א׳–ב׳ אַריין דעם גאַנצן סדר עבודת יום כיפור ביז שעיר לעזאזל.',
      'Dans les années simples, les deux premières aliyoth couvrent tout le service de Yom Kippour jusqu’à Azazel.',
      'В невисокосные годы первые две алии охватывают всё служение Йом Кипура — от жребия до Азазеля.',
      'En años regulares, las dos primeras aliot abarcan toda la liturgia de Iom Kipur hasta Azazel.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'ark', sequenceId: 'yom_kippur', stageId: 'goat_lottery', keliId: 'kalpi_goralos', sourceId: 'kodesh_hakodashim', shittahKeys: ['yomKippurGoralosMaterial'] },
  },
  {
    id: 'chumash_amk_a4_7',
    parshaKey: 'acharei_mos_kedoshim',
    aliyos: [4, 5, 6, 7],
    relevance: 'direct',
    title: l6(
      'Acharei Mos–Kedoshim — “Revere My Sanctuary” (Mora Mikdash)',
      'אחרי מות–קדושים — ״ומקדשי תיראו״ ומצוות מורא מקדש',
      'אחרי מות–קדושים — ״ומקדשי תיראו״ און מורא מקדש',
      'A’haréi Moth–Kédochim : « Vous craindrez Mon Sanctuaire »',
      'Ахарей Мот–Кдошим: «И Святилища Моего трепещите»',
      'Ajarei Mot–Kedoshim: «Y Mi Santuario reverenciaréis»',
    ),
    summary: l6(
      'The Kedoshim half of the combined reading crowns holiness with Shabbos and eternal reverence for the Beis HaMikdash (Vayikra 19:30).',
      'חלק קדושים שבפרשה המחוברת מחבר את השבת למצוות מורא מקדש הנצחית (ויקרא י״ט, ל׳).',
      'דער טייל פון קדושים פאַרבינדט שבת מיט דער אייביגער מצוה פון מורא מקדש.',
      'La section Kédochim relie le Chabbath à la révérence éternelle envers le Sanctuaire (Lév. 19:30).',
      'Раздел Кдошим соединяет святость Шаббата с вечным трепетом перед Храмом (Ваикра 19:30).',
      'La sección Kedoshim une el Shabat con la reverencia eterna hacia el Santuario (Vaikrá 19:30).',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'mount', sourceId: 'mora_mikdash_laws', shittahKeys: [] },
  },
  {
    id: 'chumash_bb_a6_7',
    parshaKey: 'behar_bechukosai',
    aliyos: [6, 7],
    relevance: 'direct',
    title: l6(
      'Behar–Bechukosai Shishi–Shevi’i — Arachin Valuations & Bedek HaBayis',
      'בהר–בחוקותי שישי–שביעי — פרשת ערכין, שדות הקדש ובדק הבית',
      'בהר–בחוקותי שישי–שביעי — ערכין, שדות הקדש און בדק הבית',
      'Béhar–Bé’houkothai Chichi–Chévi’i : évaluations Arakhin et Bedek HaBayith',
      'Беар–Бехукотай Шиши–Швии: обеты Арахин и казна Храма',
      'Behar–Bejukotai Shishí–Shevií: tasaciones Arajín y tesorería del Templo',
    ),
    summary: l6(
      'The concluding Aliyos of combined Behar–Bechukosai cover Vayikra 27: personal valuations, consecrated property, and animal tithes for the Sanctuary.',
      'העליות החותמות של בהר–בחוקותי עוסקות בויקרא כ״ז: נדרי ערכין, שדות הקדש ומעשר בהמה למקדש.',
      'די לעצטע עליות פון בהר–בחוקותי באַהאַנדלען ערכין, הקדש און מעשר בהמה פאַרן בית המקדש.',
      'Les dernières aliyoth de Béhar–Bé’houkothai couvrent Lévitique 27 : évaluations, biens consacrés et dîme du bétail.',
      'Заключительные алии Беар–Бехукотай охватывают Ваикра 27: оценочные обеты и десятину скота.',
      'Las últimas aliot de Behar–Bejukotai abarcan Vaikrá 27: tasaciones, bienes consagrados y diezmo del ganado.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'court', eventId: 'arachin_bedek_habayis', stepId: 'ab_arachin_vow', sourceId: 'arachin_bedek_habayis_rite', shittahKeys: [] },
  },
  {
    id: 'chumash_emor_a4',
    parshaKey: 'emor',
    aliyos: [4],
    relevance: 'direct',
    title: l6(
      'Emor Revi’i — Pesach, Barley Omer & Shavuos Shtei HaLechem',
      'אמור רביעי — חג הפסח, תנופת העומר ושתי הלחם בחג השבועות',
      'אמור רביעי — פסח, קרבן העומר און שתי הלחם אום שבועות',
      'Émor Révi’i : Pessa’h, Omer d’orge et deux pains de Chavou’oth',
      'Эмор Ревии: Песах, возношение Омера и два хлеба Шавуота',
      'Emor Revií: Pesaj, mecimiento del Ómer y dos panes de Shavuot',
    ),
    summary: l6(
      'Vayikra 23:1–22 commands the spring barley Omer wave-offering on 16 Nissan and the two leavened wheat loaves of Shtei HaLechem fifty days later on Shavuos.',
      'ויקרא כ״ג, א׳–כ״ב מצווה על הנפת עומר השעורים בט״ז בניסן ועל שתי הלחם מחיטים חדשות בחג השבועות.',
      'ויקרא כ״ג באַפעלט תנופת העומר ט״ז ניסן און שתי הלחם פון נייע ווייץ פופציג טעג שפּעטער אום שבועות.',
      'Lévitique 23:1–22 ordonne le balancement de l’Omer d’orge le 16 Nissan et les deux pains de blé de Chavou’oth.',
      'Ваикра 23:1–22 предписывает возношение Омера 16 Нисана и два квасных пшеничных хлеба в Шавуот.',
      'Vaikrá 23:1–22 ordena el mecimiento del Ómer el 16 de Nisán y los dos panes leudados en Shavuot.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', eventId: 'korban_haomer', stepId: 'omer_tenufah', storyId: 'omer_night_harvest', sourceId: 'korban_menachos_haof', shittahKeys: [] },
  },
  {
    id: 'chumash_emor_a5_6',
    parshaKey: 'emor',
    aliyos: [5, 6],
    relevance: 'direct',
    title: l6(
      'Emor Chamishi–Shishi — Rosh Hashanah, Yom Kippur, Sukkos & Shemini Atzeres',
      'אמור חמישי–שישי — ראש השנה, יום הכיפורים, ארבעת המינים ושמיני עצרת',
      'אמור חמישי–שישי — ראש השנה, יום כיפור, סוכות און שמיני עצרת',
      'Émor Hamichi–Chichi : fêtes de Tichri, Quatre Espèces et Chemini Atséreth',
      'Эмор Хамиши–Шиши: праздники Тишрея, Четыре вида и Шмини Ацерет',
      'Emor Jamishí–Shishí: fiestas de Tishrei, Cuatro Especies y Sheminí Atzéret',
    ),
    summary: l6(
      'All the Tishrei festivals in the Mikdash: gold-rimmed Shofar, Yom Kippur, seven-day Lulav rejoicing before Hashem, and Shemini Atzeres.',
      'מועדי תשרי במקדש: שופר ראש השנה, עבודת יום הכיפורים, שמחת לולב כל שבעה לפני ה׳ ושמיני עצרת.',
      'די ימים טובים פון תשרי אין בית המקדש: שופר, יום כיפור, לולב כל שבעה און שמיני עצרת.',
      'Les fêtes de Tichri au Temple : Chofar d’or, Yom Kippour, Loulav durant sept jours et Chemini Atséreth.',
      'Праздники Тишрея в Храме: шофар, Йом Кипур, радость с Лулавом семь дней и Шмини Ацерет.',
      'Las fiestas de Tishrei en el Templo: Shofar, Iom Kipur, regocijo del Lulav siete días y Sheminí Atzéret.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'court', eventId: 'sukkos', stepId: 'sukkos_hoshanos', storyId: 'rabban_gamliel_shohevah', sourceId: 'shohevah_lampstands', shittahKeys: ['sukkosAravahCircuit', 'mikdashShofar'] },
  },
  {
    id: 'chumash_emor_a7',
    parshaKey: 'emor',
    aliyos: [7],
    relevance: 'direct',
    title: l6(
      'Emor Shevi’i — Perpetual Menorah Lamps & Twelve Loaves of Lechem HaPanim',
      'אמור שביעי — העלאת נר תמיד במנורה ושנים עשר לחמי הפנים על השולחן',
      'אמור שביעי — נר תמיד אויף דער מנורה און צוועלף לחם הפנים אויפן שולחן',
      'Émor Chévi’i : flamme perpétuelle de la Ménorah et douze pains',
      'Эмор Швии: вечный свет Меноры и двенадцать Хлебов Предложения',
      'Emor Shevií: lámpara perpetua de la Menorá y doce panes',
    ),
    summary: l6(
      'Vayikra 24:1–9 commands Aaron to kindle the Menorah lamps from evening to morning and arrange twelve two-issaron Lechem HaPanim loaves every Shabbos with pure frankincense.',
      'ויקרא כ״ד, א׳–ט׳ מצווה על עריכת נרות המנורה ועל סידור שתי מערכות לחם הפנים עם לבונה זכה בכל שבת.',
      'ויקרא כ״ד באַפעלט אָנצוצינדן די מנורה און אויסלייגן די צוועלף לחם הפנים מיט לבונה יעדן שבת.',
      'Lévitique 24:1–9 prescrit l’allumage quotidien de la Ménorah et les douze pains renouvelés chaque Chabbath.',
      'Ваикра 24:1–9 предписывает зажигание Меноры и выкладку двенадцати Хлебов Предложения каждый Шаббат.',
      'Vaikrá 24:1–9 ordena encender la Menorá y disponer los doce panes de la Proposición cada Shabat.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'table', eventId: 'shabbos_lechem', stepId: 'shabbos_lechem_exchange', keliId: 'shulchan', sourceId: 'avodah_shulchan', shittahKeys: ['lechemShape', 'bazichimPlacement'] },
  },

  // === Sefer Bamidbar ===
  {
    id: 'chumash_bamidbar_a3_5',
    parshaKey: 'bamidbar',
    aliyos: [3, 4, 5],
    relevance: 'direct',
    title: l6(
      'Bamidbar Shelishi–Chamishi — Four Tribal Degalim & Levite Encampment',
      'במדבר שלישי–חמישי — ארבעת דגלי ישראל ומחנה הלויים סביב המשכן',
      'במדבר שלישי–חמישי — די פיר דגלים און מחנה לויה ארום דעם משכן',
      'Bamidbar Chélichi–Hamichi : les quatre bannières et le camp des Léviim',
      'Бамидбар Шлиши–Хамиши: четыре знамени колен и стан левитов',
      'Bamidbar Shelishí–Jamishí: cuatro estandartes y campamento levita',
    ),
    summary: l6(
      'The Levite clans of Gershon, Kehas, and Merari guard the Mishkan’s four sides while Israel’s four tribal Degalim encamp 2,000 amos beyond.',
      'משפחות גרשון, קהת ומררי שומרות סביב המשכן, וארבעת דגלי ישראל חונים מנגד בארבע רוחות העולם.',
      'די לויים פון גרשון, קהת און מררי לאַגערן ארום דעם משכן, און די פיר דגלים 2,000 אמות ווייטער.',
      'Les clans lévites gardent les quatre côtés du Michkan tandis que les quatre bannières d’Israël campent alentour.',
      'Роды левитов окружают Мишкан со всех сторон, а четыре знамени двенадцати колен располагаются на расстоянии 2000 амот.',
      'Los clanes levitas custodian el Mishkán y los cuatro estandartes de Israel acampan a 2.000 amot.',
    ),
    action: { era: 'mishkan', cameraPreset: 'mount', sourceId: 'mishkan_courtyard_pillars', shittahKeys: ['mishkanDegalim'] },
  },
  {
    id: 'chumash_naso_a4',
    parshaKey: 'naso',
    aliyos: [4],
    relevance: 'direct',
    title: l6(
      'Naso Revi’i — Seder HaSotah, Lishkas HaNezirim & Birkas Kohanim',
      'נשא רביעי — פרשת סוטה, נזיר וברכת כהנים המשולשת',
      'נשא רביעי — סדר הסוטה, נזיר און ברכת כהנים',
      'Nasso Révi’i : Sota, Nazir et bénédiction sacerdotale',
      'Насо Ревии: обряд Соты, назорей и благословение коэнов',
      'Nasó Revií: Sotá, Nazir y bendición sacerdotal',
    ),
    summary: l6(
      'Bamidbar 5:11–6:27 unites three vivid Sanctuary ceremonies: the Sotah water test at Nikanor, the Nazir’s offerings, and the threefold Priestly Blessing.',
      'במדבר ה׳–ו׳ מאחד שלושה מעמדות מרכזיים במקדש: סדר הסוטה, תגלחת הנזיר וברכת כהנים המשולשת.',
      'במדבר ה׳–ו׳ פאַרבינדט דריי מעמדים אין בית המקדש: סוטה, נזיר און ברכת כהנים.',
      'Nombres 5–6 réunit le rituel de la Sota à Nikanor, la clôture du Nazir et la Birkath Kohanim.',
      'Бамидбар 5–6 объединяет обряд Соты у ворот Никанора, обет назорея и тройное Биркат Коаним.',
      'Bamidbar 5–6 reúne el rito de Sotá en Nikanor, el voto de Nazir y la triple Birkat Kohanim.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'inner', eventId: 'seder_hasotah', stepId: 'sotah_kiyor_and_earth', sourceId: 'seder_hasotah_rite', shittahKeys: ['birchasKohanimHeight'] },
  },
  {
    id: 'chumash_naso_a5_7',
    parshaKey: 'naso',
    aliyos: [5, 6, 7],
    relevance: 'direct',
    title: l6(
      'Naso Chamishi–Shevi’i — The Twelve Nesi’im & Six Covered Wagons',
      'נשא חמישי–שביעי — חנוכת המזבח: שנים עשר הנשיאים ושש עגלות הצב',
      'נשא חמישי–שביעי — די צוועלף נשיאים און די זעקס עגלות צב',
      'Nasso Hamichi–Chévi’i : douze princes et six chariots couverts',
      'Насо Хамиши–Швии: двенадцать глав колен и шесть крытых повозок',
      'Nasó Jamishí–Shevií: los doce príncipes y seis carros cubiertos',
    ),
    summary: l6(
      'Over twelve festive days each tribal Nasi brings identical silver bowls, golden incense ladles, and offerings to dedicate the Mishkan Altar.',
      'במשך שנים עשר ימים מביא כל נשיא שבט קערת כסף, כף זהב מלאה קטורת וקרבנות לחנוכת המזבח.',
      'צוועלף טעג נאָכאַנאַנד ברענגט יעדער נשיא זילבערנע שיסלען, גאָלדענע לעפל מיט קטורת און קרבנות.',
      'Douze jours durant, chaque prince de tribu apporte bassins d’argent, cuillers d’or et offrandes pour dédier l’Autel.',
      'Двенадцать дней каждый глава колена приносит серебряные чаши, золотые ложки с Кеторет и жертвы для освящения Жертвенника.',
      'Durante doce días cada líder tribal ofrece cuencos de plata, cucharas de oro y ofrendas para dedicar el Altar.',
    ),
    action: { era: 'mishkan', cameraPreset: 'court', storyId: 'mishkan_nesiim', sourceId: 'mishkan_nesiim_wagons', shittahKeys: [] },
  },
  {
    id: 'chumash_behaaloscha_a1_2',
    parshaKey: 'behaaloscha',
    aliyos: [1, 2],
    relevance: 'direct',
    title: l6(
      'Beha’aloscha Rishon–Sheini — Kindling the Menorah & Consecrating the Levi’im',
      'בהעלותך ראשון–שני — הדלקת נרות המנורה וטהרת הלויים לעבודתם',
      'בהעלותך ראשון–שני — אָנצינדן די מנורה און טהרת הלויים',
      'Béha’alothkha Richon–Chéni : allumage de la Ménorah et Léviim',
      'Беаалотха Ришон–Шени: зажигание Меноры и посвящение левитов',
      'Behaalotejá Rishón–Shení: encendido de la Menorá y consagración levita',
    ),
    summary: l6(
      'Aharon kindles the seven lamps facing the central shaft (Ner Ma’aravi), followed by the purification and wave-consecration of the entire tribe of Levi.',
      'אהרן מעלה את שבעת נרות המנורה אל מול פני המנורה, ולאחר מכן מטהרים ומניפים את שבט לוי לעבודת הקודש.',
      'אהרן צינדט אָן די זיבן ליכט פון דער מנורה צום מיטלסטן שטאַם, און שבט לוי ווערט מקודש צו דער עבודה.',
      'Aaron allume les sept lampes tournées vers le fût central, suivi de la consécration solennelle des Léviim.',
      'Аарон зажигает семь лампад, обращённых к центральному стволу, а затем посвящает колено Леви на служение.',
      'Aharón enciende las siete lámparas hacia el eje central y consagra solemnemente a la tribu de Leví.',
    ),
    action: { era: 'mishkan', cameraPreset: 'menorah', keliId: 'menorah', sourceId: 'avodah_menorah', shittahKeys: ['nerMaaraviWicks', 'menorahBranches'] },
  },
  {
    id: 'chumash_behaaloscha_a3',
    parshaKey: 'behaaloscha',
    aliyos: [3],
    relevance: 'direct',
    title: l6(
      'Beha’aloscha Shelishi — “Lamah Nigara!” The Birth of Pesach Sheni',
      'בהעלותך שלישי — ״למה נגרע!״ וייסוד קרבן פסח שני בי״ד באייר',
      'בהעלותך שלישי — ״למה נגרע!״ און דער קרבן פסח שני',
      'Béha’alothkha Chélichi : « Pourquoi serions-nous privés ? » — Pessa’h Chéni',
      'Беаалотха Шлиши: «Почему нам быть лишёнными?» — Песах Шени',
      'Behaalotejá Shelishí: «¿Por qué habremos de quedar privados?» — Pesaj Shení',
    ),
    summary: l6(
      'Moved by those yearning to bring the Pesach offering despite impurity, Hashem gifts Israel a second chance on 14 Iyar: Pesach Sheni.',
      'בעקבות זעקת הטמאים ״למה נגרע לבלתי הקריב את קרבן ה׳״, מעניקה התורה את קרבן פסח שני בי״ד באייר.',
      'צוליב דעם געשריי ״למה נגרע״ גיט דער אייבישטער אַ צווייטע געלעגנהייט י״ד אייר — פסח שני.',
      'Touché par leur ardent désir d’offrir Pessa’h, Hachem accorde à Israël une seconde chance le 14 Iyar : Pessa’h Chéni.',
      'В ответ на горячее стремление принести жертву Вс-вышний дарует Песах Шени 14 Ияра — второй шанс.',
      'Ante el clamor de quienes anhelaban traer la ofrenda, Hashem concede una segunda oportunidad el 14 de Iyar: Pesaj Shení.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', eventId: 'pesach_sheni', stepId: 'psheni_lamah_nigara', sourceId: 'pesach_sheni_rite', shittahKeys: [] },
  },
  {
    id: 'chumash_behaaloscha_a4',
    parshaKey: 'behaaloscha',
    aliyos: [4],
    relevance: 'direct',
    title: l6(
      'Beha’aloscha Revi’i — Two Hammered Silver Chatzotzros Trumpets (Bamidbar 10:1–10)',
      'בהעלותך רביעי — שתי חצוצרות הכסף מקשה לתקיעות המקדש והמועדים',
      'בהעלותך רביעי — די צוויי זילבערנע חצוצרות פאַר די כהנים',
      'Béha’alothkha Révi’i : les deux trompettes d’argent des Kohanim',
      'Беаалотха Ревии: две чеканные серебряные трубы коэнов',
      'Behaalotejá Revií: las dos trompetas de plata de los Kohanim',
    ),
    summary: l6(
      'Sounded strictly by the Kohanim (Bamidbar 10:8) over daily sacrifices, Rosh Chodesh, festivals, and journeys of the wilderness camp.',
      'תוקעים בהן בני אהרן הכהנים בלבד (במדבר י׳, ח׳) על העולות, שלמים, ראשי חודשים, מועדים ומסעות המחנה.',
      'נאָר די כהנים בלאָזן אין די זילבערנע חצוצרות (במדבר י׳, ח׳) ביי די קרבנות, ראש חודש און ימים טובים.',
      'Sonnées exclusivement par les Kohanim (Nombres 10:8) sur les sacrifices, néoménies, fêtes et marches du camp.',
      'В них трубят исключительно коэны (Бамидбар 10:8) над жертвами, в новомесячья, праздники и при движении стана.',
      'Tocadas únicamente por los Kohanim (Bamidbar 10:8) sobre los sacrificios, novilunios, fiestas y marchas.',
    ),
    action: { era: 'mishkan', cameraPreset: 'court', keliId: 'chatzotzros_instruments', sourceId: 'avodah_chatzotzros', shittahKeys: [] },
  },
  {
    id: 'chumash_behaaloscha_a6_7',
    parshaKey: 'behaaloscha',
    aliyos: [6, 7],
    relevance: 'direct',
    title: l6(
      'Beha’aloscha Shishi–Shevi’i — Seventy Elders & Miriam at Ohel Moed',
      'בהעלותך שישי–שביעי — שבעים הזקנים, אלדד ומידד ומרים בפתח אוהל מועד',
      'בהעלותך שישי–שביעי — שבעים זקנים, אלדד ומידד און מרים ביים אוהל מועד',
      'Béha’alothkha Chichi–Chévi’i : les 70 Anciens et Myriam à la Tente',
      'Беаалотха Шиши–Швии: семьдесят старейшин и Мирьям у Шатра Откровения',
      'Behaalotejá Shishí–Shevií: los setenta ancianos y Miryam en Ohel Moed',
    ),
    summary: l6(
      'Seventy elders receive prophetic spirit around Ohel Moed — the blueprint of the Great Sanhedrin — followed by Miriam, Aharon, and Moshe summoned before the Cloud.',
      'אצילת הרוח על שבעים הזקנים סביב אוהל מועד — יסוד הסנהדרין הגדולה — וקריאת מרים, אהרן ומשה אל עמוד הענן.',
      'שבעים זקנים באַקומען נבואה ארום אוהל מועד — דער יסוד פון דער סנהדרין — און מרים מיט אהרן ביים אוהל מועד.',
      'Soixante-dix anciens reçoivent l’esprit prophétique autour de la Tente — modèle du Sanhédrin — puis l’épisode de Myriam.',
      'Семьдесят старейшин обретают пророческий дух у Шатра — прообраз Сангедрина, — затем следует призыв Мирьям и Аарона.',
      'Setenta ancianos reciben espíritu profético junto a Ohel Moed — modelo del Sanedrín — seguido del episodio de Miryam.',
    ),
    action: { era: 'mishkan', cameraPreset: 'heichal', storyId: 'eldad_meidad_elders', sourceId: 'sanhedrin_lineage_urim_rite', shittahKeys: [] },
  },
  {
    id: 'chumash_shelach_a5',
    parshaKey: 'shelach',
    aliyos: [5],
    relevance: 'direct',
    title: l6(
      'Shelach Chamishi — Minchas Nesachim: Flour, Oil & Wine Libations',
      'שלח חמישי — פרשת מנחת הנסכים: סולת בלולה בשמן וניסוך היין',
      'שלח חמישי — מנחת נסכים: מעל, אויל און וויין אויפן מזבח',
      'Chéla’h Hamichi : offrandes de farine, d’huile et libations de vin',
      'Шлах Хамиши: Минхат Несахим — мука, елей и возлияние вина',
      'Shelaj Jamishí: ofrendas de harina, aceite y libaciones de vino',
    ),
    summary: l6(
      'Bamidbar 15:8–16 establishes the exact issaron and hin measures of fine flour, olive oil, and wine accompanying every Olah and Shelamim.',
      'במדבר ט״ו, ח׳–ט״ז קובע את מידות העשרון וההין של הסולת, השמן והיין המלווים כל עולה ושלמים במקדש.',
      'במדבר ט״ו באַשטימט די גענויע מידות פון מעל, אויל און וויין פאַר יעדער עולה און שלמים.',
      'Nombres 15:8–16 fixe les mesures exactes de farine, d’huile et de vin accompagnant chaque Ola et Chélamim.',
      'Бамидбар 15:8–16 устанавливает точные меры муки, масла и вина к каждой жертве Ола и Шламим.',
      'Bamidbar 15:8–16 establece las medidas exactas de harina, aceite y vino para cada Olá y Shelamim.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', eventId: 'nesachim_chosamos', stepId: 'nc_minchas_nesachim', keliId: 'sacred_measures', sourceId: 'nesachim_chosamos_rite', shittahKeys: ['sacredLiquidMeasures'] },
  },
  {
    id: 'chumash_korach_a1_4',
    parshaKey: 'korach',
    aliyos: [1, 2, 3, 4],
    relevance: 'direct',
    title: l6(
      'Korach Rishon–Revi’i — 250 Censers & Aharon Stopping the Plague With Ketores',
      'קרח ראשון–רביעי — ר״נ מחתות ועצירת המגפה בקטורת אהרן',
      'קרח ראשון–רביעי — 250 מחתות און אהרן שטעלט אָפּ די מגפה מיט קטורת',
      'Kora’h Richon–Révi’i : 250 encensoirs et Aaron arrêtant le fléau',
      'Корах Ришон–Ревии: 250 кадильниц и Аарон, остановивший мор Кеторет',
      'Kóraj Rishón–Revií: 250 incensarios y Aharón deteniendo la plaga',
    ),
    summary: l6(
      'After the 250 copper censers are hammered into Altar plating, Aharon rushes into the camp with live Ketores coals to halt the plague between the living and the dead.',
      'מחתות הנחושת רוקעו ציפוי למזבח, ואהרן רץ בתוך הקהל במחתת הקטורת לעמוד בין המתים ובין החיים ולעצור המגפה.',
      'די קופּערנע מחתות ווערן אַ ציפוי אויפן מזבח, און אהרן לויפט מיטן קטורת אָפּצושטעלן די מגפה.',
      'Les 250 encensoirs revêtent l’Autel, puis Aaron court avec l’encens brûlant entre les vivants et les morts.',
      'Из 250 кадильниц делают покрытие Жертвенника, а Аарон бежит с благовонием Кеторет и останавливает мор.',
      'Los 250 incensarios revisten el Altar y Aharón corre con incienso encendido deteniendo la plaga.',
    ),
    action: { era: 'mishkan', cameraPreset: 'altar', storyId: 'korach_censers', keliId: 'ketores_machtah', sourceId: 'avodah_ketores', shittahKeys: [] },
  },
  {
    id: 'chumash_korach_a5_6',
    parshaKey: 'korach',
    aliyos: [5, 6],
    relevance: 'direct',
    title: l6(
      'Korach Chamishi–Shishi — Aharon’s Blossoming Almond Staff in the Devir',
      'קרח חמישי–שישי — מטה אהרן הפורח שקדים והנחתו לפני העדות',
      'קרח חמישי–שישי — מטה אהרן וואָס בליט מיט מאַנדלען פאַרן ארון',
      'Kora’h Hamichi–Chichi : le bâton fleuri d’Aaron devant l’Arche',
      'Корах Хамиши–Шиши: расцветший миндалём посох Аарона у Ковчега',
      'Kóraj Jamishí–Shishí: la vara florecida de Aharón ante el Arca',
    ),
    summary: l6(
      'Overnight Aharon’s wooden staff sprouts buds, blossoms, and ripe almonds inside Ohel Moed — preserved forever beside the Aron HaBris.',
      'בן לילה מוציא מטה אהרן פרח, ציץ ושקדים גמולים בתוך אוהל מועד ונשמר לדורות לפני ארון העדות.',
      'איבערנאַכט צעבליט זיך מטה אהרן מיט מאַנדלען אין אוהל מועד און בלייבט לעבן ארון הברית.',
      'En une nuit, le bâton d’Aaron fleurit et porte des amandes mûres, conservé à jamais devant l’Arche.',
      'За одну ночь посох Аарона расцветает и приносит спелый миндаль, оставаясь навеки перед Ковчегом.',
      'En una noche la vara de Aharón florece con almendras maduras y se conserva ante el Arca del Pacto.',
    ),
    action: { era: 'mishkan', cameraPreset: 'ark', storyId: 'mateh_aharon', keliId: 'aron_habris', sourceId: 'aron_habris', shittahKeys: [] },
  },
  {
    id: 'chumash_chukas_a1_2',
    parshaKey: 'chukas',
    aliyos: [1, 2],
    relevance: 'direct',
    title: l6(
      'Chukas Rishon–Sheini — Parah Adumah: Red Heifer on the Mount of Olives',
      'חוקת ראשון–שני — פרה אדומה תמימה, כבש הכיפין והר המשחה',
      'חוקת ראשון–שני — פרה אדומה, די בריק און הר הזיתים',
      'Houkath Richon–Chéni : la Vache rousse sur le Mont des Oliviers',
      'Хукат Ришон–Шени: Рыжая корова на Масличной горе',
      'Jukat Rishón–Shení: la Vaca Roja sobre el Monte de los Olivos',
    ),
    summary: l6(
      'Bamidbar 19 commands the unblemished Red Heifer burned with cedar, hyssop, and crimson wool opposite the Sanctuary entrance to purify from corpse Tumah.',
      'במדבר י״ט מצווה על שריפת הפרה האדומה התמימה בארז, אזוב ושני תולעת נכח פני אוהל מועד להזאת מי חטאת.',
      'במדבר י״ט באַפעלט די פרה אדומה מיט אַרז, אזוב און שני תולעת אַנטקעגן דעם פתח פונעם היכל.',
      'Nombres 19 ordonne la Vache rousse brûlée avec cèdre, hysope et laine écarlate face au portail du Sanctuaire.',
      'Бамидбар 19 предписывает сожжение Рыжей коровы с кедром, иссопом и червлёной шерстью напротив входа в Храм.',
      'Bamidbar 19 ordena quemar la Vaca Roja con cedro, hisopo y lana escarlata frente a la entrada del Santuario.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'mount', eventId: 'parah_adumah', stepId: 'parah_pyre', storyId: 'parah_adumah', sourceId: 'parah_adumah_causeway', shittahKeys: [] },
  },
  {
    id: 'chumash_cb_a1',
    parshaKey: 'chukas_balak',
    aliyos: [1],
    relevance: 'direct',
    title: l6(
      'Chukas–Balak Rishon — Parah Adumah & Purification Waters',
      'חוקת–בלק ראשון — חוקת פרה אדומה ומי חטאת',
      'חוקת–בלק ראשון — פרה אדומה און מי חטאת',
      'Houkath–Balak Richon : la Vache rousse et les eaux de purification',
      'Хукат–Балак Ришон: Рыжая корова и воды очищения',
      'Jukat–Balak Rishón: la Vaca Roja y las aguas de purificación',
    ),
    summary: l6(
      'First Aliyah of combined Chukas–Balak covers the entire Parah Adumah ritual performed opposite the Sanctuary portal.',
      'עליית ראשון של חוקת–בלק מקיפה את כל פרשת פרה אדומה הנעשית בהר המשחה נכח פתח ההיכל.',
      'ראשון פון חוקת–בלק נעמט אַריין די גאַנצע פרשה פון פרה אדומה אויפן הר הזיתים.',
      'La première aliya de Houkath–Balak couvre tout le rituel de la Vache rousse face au portail du Temple.',
      'Первая алия главы Хукат–Балак охватывает весь обряд Рыжей коровы напротив врат Святилища.',
      'La primera aliá de Jukat–Balak abarca todo el rito de la Vaca Roja frente al portal del Santuario.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'mount', eventId: 'parah_adumah', stepId: 'parah_causeway', storyId: 'parah_adumah', sourceId: 'parah_adumah_causeway', shittahKeys: [] },
  },
  {
    id: 'chumash_pinchas_a3_4',
    parshaKey: 'pinchas',
    aliyos: [3, 4],
    relevance: 'direct',
    title: l6(
      'Pinchas Shelishi–Revi’i — The Daughters of Tzelofchad at Ohel Moed',
      'פנחס שלישי–רביעי — בנות צלפחד עומדות לפני משה בפתח אוהל מועד',
      'פנחס שלישי–רביעי — בנות צלפחד ביים פתח אוהל מועד',
      'Pin’has Chélichi–Révi’i : les filles de Tselof’had devant la Tente',
      'Пинхас Шлиши–Ревии: дочери Цлофхада у входа в Шатёр Откровения',
      'Pinjás Shelishí–Revií: las hijas de Tzelofjad ante Ohel Moed',
    ),
    summary: l6(
      'Mahlah, Noah, Hoglah, Milcah, and Tirzah stand before Moshe, Elazar, and the elders at Ohel Moed, winning the eternal Torah law of daughters’ inheritance.',
      'חמש בנות צלפחד ניצבות לפני משה, אלעזר והנשיאים בפתח אוהל מועד ומביאות לדורות את פרשת הנחלות.',
      'די פינף טעכטער פון צלפחד שטייען פאַר משה און אלעזר ביים אוהל מועד און זוכה צו פרשת נחלות.',
      'Les cinq filles de Tselof’had se présentent devant Moïse et Éléazar à la Tente et obtiennent la loi d’héritage.',
      'Пять дочерей Цлофхада предстают перед Моше и Элазаром у Шатра Откровения, утверждая закон о наследии.',
      'Las cinco hijas de Tzelofjad se presentan ante Moshé y Elazar en Ohel Moed obteniendo la ley hereditaria.',
    ),
    action: { era: 'mishkan', cameraPreset: 'court', storyId: 'tzelofchad_daughters', sourceId: 'mishkan_courtyard_pillars', shittahKeys: [] },
  },
  {
    id: 'chumash_pinchas_a5_7',
    parshaKey: 'pinchas',
    aliyos: [5, 6, 7],
    relevance: 'direct',
    title: l6(
      'Pinchas Chamishi–Shevi’i — Daily Tamid & Full Year of Shabbos & Festival Musafim',
      'פנחס חמישי–שביעי — התמיד, מוספי שבת וראש חודש וכל מוספי המועדים',
      'פנחס חמישי–שביעי — קרבן התמיד און אַלע מוספים פון גאַנצן יאָר',
      'Pin’has Hamichi–Chévi’i : Tamid quotidien et Moussaf de toute l’année',
      'Пинхас Хамиши–Швии: ежедневный Тамид и Мусафы всех праздников года',
      'Pinjás Jamishí–Shevií: Tamid diario y ofrendas Musaf de todo el año',
    ),
    summary: l6(
      'Bamidbar 28–29 details every communal Altar offering across the calendar — daily Tamid, Shabbos, Rosh Chodesh, Pesach, Shavuos, Rosh Hashanah, Yom Kippur, 70 Sukkos bulls, and Shemini Atzeres.',
      'במדבר כ״ח–כ״ט מפרט את כל קרבנות הציבור לאורך השנה: התמיד, שבת, ראש חודש, הרגלים, שבעים פרי סוכות ושמיני עצרת.',
      'במדבר כ״ח–כ״ט רעכנט אויס אַלע קרבנות ציבור פונעם יאָר: תמיד, שבת, ראש חודש, 70 פרים פון סוכות און שמיני עצרת.',
      'Nombres 28–29 énumère toutes les offrandes communautaires : Tamid, Chabbath, néoménies, soixante-dix taureaux et Chemini Atséreth.',
      'Бамидбар 28–29 перечисляет все общественные жертвы года: Тамид, Шаббат, Рош Ходеш, 70 быков Суккота и Шмини Ацерет.',
      'Bamidbar 28–29 detalla todas las ofrendas públicas del año: Tamid, Shabat, Rosh Jódesh, 70 toros y Sheminí Atzéret.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', sequenceId: 'tamid', stageId: 'daily_morning_tamid_slaughter', eventId: 'shemini_atzeres', sourceId: 'shemini_atzeres_musaf', shittahKeys: ['altarMaarachos'] },
  },

  // === Sefer Devarim ===
  {
    id: 'chumash_reeh_a1_2',
    parshaKey: 'reeh',
    aliyos: [1, 2],
    relevance: 'direct',
    title: l6(
      'Re’eh Rishon–Sheini — “Seek Out the Place That Hashem Shall Choose!”',
      'ראה ראשון–שני — ״לשכנו תדרשו ובאת שמה״: ייחוד בית הבחירה בירושלים',
      'ראה ראשון–שני — ״המקום אשר יבחר ה׳״: איין בית המקדש אין ירושלים',
      'Ré’é Richon–Chéni : « Vous rechercherez le Lieu qu’Hachem choisira »',
      'Рээ Ришон–Шени: «Ищите Место, которое изберёт Вс-вышний»',
      'Reé Rishón–Shení: «Buscaréis el Lugar que Hashem eligiere»',
    ),
    summary: l6(
      'Devarim 12 centralizes all sacrifices forever at Mount Moriah in Jerusalem — banning private altars once the Beis HaBechirah is built.',
      'דברים י״ב מייחד את כל הקרבנות לעולם בהר המוריה בירושלים ואוסר כל במה מרגע שנבנה בית הבחירה.',
      'דברים י״ב באַשטימט אַז אַלע קרבנות ווערן געבראַכט נאָר אויפן הר המוריה אין ירושלים.',
      'Deutéronome 12 centralise à jamais tous les sacrifices sur le Mont Moriah et abolit tout autel privé.',
      'Дварим 12 навеки сосредоточивает все жертвоприношения на горе Мориа в Иерусалиме, запрещая частные жертвенники.',
      'Devarim 12 centraliza para siempre todas las ofrendas en el Monte Moriá y prohíbe altares privados.',
    ),
    action: { era: 'bayis_rishon', cameraPreset: 'mount', storyId: 'david_aravnah', sourceId: 'building_mikdash_laws', shittahKeys: [] },
  },
  {
    id: 'chumash_reeh_a7',
    parshaKey: 'reeh',
    aliyos: [7],
    relevance: 'direct',
    title: l6(
      'Re’eh Shevi’i — Shalosh Regalim Pilgrimage & Rejoicing Before Hashem',
      'ראה שביעי — שלוש פעמים בשנה יראה כל זכורך ושמחת בחגך',
      'ראה שביעי — שלוש רגלים און ״ושמחת בחגך״ אין ירושלים',
      'Ré’é Chévi’i : pèlerinage des trois fêtes et joie devant Hachem',
      'Рээ Швии: паломничество трижды в год и радость в праздники',
      'Reé Shevií: peregrinación en las tres fiestas y alegría ante Hashem',
    ),
    summary: l6(
      'Devarim 16 gathers all Israel three times each year in the chosen city for Pesach, Shavuos, and Sukkos.',
      'דברים ט״ז מקבץ את כל ישראל שלוש פעמים בשנה בעיר הבחירה לחג הפסח, השבועות והסוכות.',
      'דברים ט״ז רופט גאַנץ כלל ישראל דריי מאָל אַ יאָר קיין ירושלים אויף פסח, שבועות און סוכות.',
      'Deutéronome 16 rassemble tout Israël trois fois par an à Jérusalem pour Pessa’h, Chavou’oth et Soukkoth.',
      'Дварим 16 собирает весь Израиль трижды в год в избранном городе на Песах, Шавуот и Суккот.',
      'Devarim 16 congrega a todo Israel tres veces al año en Jerusalén para Pesaj, Shavuot y Sucot.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'court', eventId: 'shalosh_regalim', stepId: 'regalim_simchas_chag', sourceId: 'shalosh_regalim_reiyah', shittahKeys: [] },
  },
  {
    id: 'chumash_shoftim_a1',
    parshaKey: 'shoftim',
    aliyos: [1],
    relevance: 'direct',
    title: l6(
      'Shoftim Rishon — The Supreme Sanhedrin in Lishkas HaGazis (Devarim 17:8–11)',
      'שופטים ראשון — בית דין הגדול בלשכת הגזית ואיסור נטיעת אשרה במקדש',
      'שופטים ראשון — די סנהדרין אין לשכת הגזית און איסור ביימער אויפן הר הבית',
      'Chofetim Richon : le Grand Sanhédrin et l’interdiction des arbres',
      'Шофтим Ришон: Великий Сангедрин в Лишкат а-Газит и запрет деревьев',
      'Shoftim Rishón: el Gran Sanedrín en Lishkat HaGazit y prohibición de árboles',
    ),
    summary: l6(
      'Forbids planting any tree beside Hashem’s Altar (Devarim 16:21) and establishes the Great Sanhedrin’s seat in Lishkas HaGazis.',
      'אוסר נטיעת כל עץ אצל מזבח ה׳ (דברים ט״ז, כ״א) ומייסד את סמכות בית דין הגדול שבלשכת הגזית.',
      'פאַרווערט צו פלאַנצן ביימער אויפן הר הבית און שטעלט איין די סנהדרין אין לשכת הגזית.',
      'Interdit de planter tout arbre près de l’Autel et établit la juridiction suprême du Sanhédrin.',
      'Запрещает сажать деревья у Жертвенника и устанавливает верховный суд Сангедрина в Лишкат а-Газит.',
      'Prohíbe plantar árboles junto al Altar y establece la autoridad suprema del Sanedrín en Lishkat HaGazit.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'chambers', storyId: 'sanhedrin_gazis', sourceId: 'sanhedrin_lineage_urim_rite', shittahKeys: ['gazisPartitionSeating'] },
  },
  {
    id: 'chumash_shoftim_a2',
    parshaKey: 'shoftim',
    aliyos: [2],
    relevance: 'direct',
    title: l6(
      'Shoftim Sheini — Parashas HaMelech & The King’s Sefer Torah',
      'שופטים שני — פרשת המלך וכתיבת ספר תורה שני המוגה מספר העזרה',
      'שופטים שני — פרשת המלך און דעם מלכס ספר תורה',
      'Chofetim Chéni : lois du roi et son Séfer Torah vérifié au Temple',
      'Шофтим Шени: законы царя и царский свиток Торы из Азары',
      'Shoftim Shení: leyes del rey y su Sefer Torá cotejado en la Azará',
    ),
    summary: l6(
      'Israel’s King writes a personal Sefer Torah checked against the master scroll kept in the Azarah and carries it everywhere to govern in humility.',
      'מלך ישראל כותב לעצמו ספר תורה מוגה מן הספר שבעזרה ונושאו עמו להנהיג את העם בענווה ויראת ה׳.',
      'דער מלך ישראל שרייבט אַ ספר תורה מוגה פונעם ספר אין עזרה און טראָגט עס מיט זיך תמיד.',
      'Le roi d’Israël écrit son propre Séfer Torah vérifié sur celui de la Azara et le garde toujours auprès de lui.',
      'Царь Израиля переписывает свой свиток Торы со свитка Азары и носит его с собой для праведного правления.',
      'El rey de Israel escribe su propio Sefer Torá cotejado con el de la Azará y lo lleva consigo siempre.',
    ),
    action: { era: 'bayis_rishon', cameraPreset: 'inner', storyId: 'parashas_hamelech_torah', sourceId: 'aron_habris', shittahKeys: ['seferTorahPosition'] },
  },
  {
    id: 'chumash_ki_savo_a1',
    parshaKey: 'ki_savo',
    aliyos: [1],
    relevance: 'direct',
    title: l6(
      'Ki Savo Rishon — Bikkurim Basket & Reciting Arami Oved Avi at the Altar',
      'כי תבוא ראשון — הבאת טנא הביכורים ומקרא ״ארמי אובד אבי״ לפני המזבח',
      'כי תבוא ראשון — דער טנא ביכורים און מקרא ביכורים ביים מזבח',
      'Ki Tavo Richon : corbeille des Bikkourim et déclaration devant l’Autel',
      'Ки Таво Ришон: корзина Бикурим и чтение перед Жертвенником',
      'Ki Tavó Rishón: cesta de Bikurim y declaración ante el Altar',
    ),
    summary: l6(
      'Devarim 26:1–11 portrays every farmer — even King Agrippas — carrying his first-fruits basket on his shoulder into the Azarah and thanking Hashem before the Mizbeach.',
      'דברים כ״ו, א׳–י״א מתאר את עולי הביכורים — ואף אגריפס המלך — נושאים את הטנא על כתפם אל לפני המזבח.',
      'דברים כ״ו שילדערט ווי יעדער איד — אַפילו אגריפס המלך — טראָגט דעם טנא ביכורים אויפן אַקסל צום מזבח.',
      'Deutéronome 26:1–11 décrit chaque pèlerin — même le roi Agrippa — portant sa corbeille sur l’épaule jusqu’à l’Autel.',
      'Дварим 26:1–11 описывает каждого еврея — даже царя Агриппу — несущего корзину с первинками к Жертвеннику.',
      'Devarim 26:1–11 muestra a cada israelita — incluso al rey Agripas — llevando su cesta al hombro ante el Altar.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', eventId: 'shavuos', stepId: 'shavuos_mikra_bikkurim', storyId: 'agrippas_bikkurim', sourceId: 'azarah', shittahKeys: ['bikkurimBasketTiming'] },
  },
  {
    id: 'chumash_vayeilech_a4',
    parshaKey: 'vayeilech',
    aliyos: [4],
    relevance: 'direct',
    title: l6(
      'Vayeilech Revi’i — Mitzvas Hakhel: Gathering the Entire Nation in the Mikdash',
      'וילך רביעי — מצוות הקהל: האנשים והנשים והטף סביב בימת המלך',
      'וילך רביעי — מצוות הקהל אין בית המקדש',
      'Vayélekh Révi’i : Hakhel, rassemblement de toute la nation au Temple',
      'Ваелех Ревии: заповедь Акэль — всенародное собрание в Храме',
      'Vaielej Revií: Hakhel, asamblea nacional en el Santuario',
    ),
    summary: l6(
      'Devarim 31:10–13 commands Hakhel every seventh Sukkos in the Beis HaMikdash, where the King reads Torah to men, women, and children.',
      'דברים ל״א, י׳–י״ג מצווה להקהיל את העם במוצאי שביעית במקדש לשמוע את קריאת המלך על בימת העץ.',
      'דברים ל״א באַפעלט צונויפצוזאַמלען גאַנץ כלל ישראל אום סוכות מוצאי שמיטה צו הערן דעם מלכס קריאה.',
      'Deutéronome 31:10–13 ordonne le rassemblement de Hakhel au Temple où le roi lit la Torah devant tout Israël.',
      'Дварим 31:10–13 повелевает раз в семь лет в Суккот собрать весь народ в Храме для чтения Торы царём.',
      'Devarim 31:10–13 ordena congregar a todo el pueblo en el Templo tras el año sabático para escuchar al rey.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'court', eventId: 'hakhel', stepId: 'hakhel_king_reads', storyId: 'hakhel_king', sourceId: 'hakhel_bimah', shittahKeys: ['hakhelBimahLocation'] },
  },
  {
    id: 'chumash_nv_a5',
    parshaKey: 'nitzavim_vayeilech',
    aliyos: [5],
    relevance: 'direct',
    title: l6(
      'Nitzavim–Vayeilech Chamishi — Hakhel Assembly in the Beis HaMikdash',
      'נצבים–וילך חמישי — מעמד הקהל וקריאת המלך במקדש',
      'נצבים–וילך חמישי — מעמד הקהל אין בית המקדש',
      'Nitsavim–Vayélekh Hamichi : le rassemblement de Hakhel au Temple',
      'Ницавим–Ваелех Хамиши: собрание Акэль в Бейт а-Микдаш',
      'Nitzavim–Vaielej Jamishí: asamblea de Hakhel en el Templo',
    ),
    summary: l6(
      'In combined years, Aliyah 5 brings the Hakhel command: assembling men, women, and children around the King’s wooden Bimah on Sukkos.',
      'בעליית חמישי של נצבים–וילך נקראת מצוות הקהל: התכנסות כל ישראל סביב בימת המלך בסוכות.',
      'אין חמישי פון נצבים–וילך לייענט מען די מצוה פון הקהל ארום דעם מלכס בימה אין בית המקדש.',
      'La cinquième aliya proclame Hakhel : hommes, femmes et enfants réunis autour de l’estrade royale à Soukkoth.',
      'Пятая алия возвещает заповедь Акэль: собрание всего народа вокруг царского помоста в Суккот.',
      'La quinta aliá proclama Hakhel: todo el pueblo reunido junto a la tarima real en Sucot.',
    ),
    action: { era: 'bayis_sheni', cameraPreset: 'court', eventId: 'hakhel', stepId: 'hakhel_bimah', storyId: 'hakhel_king', sourceId: 'hakhel_bimah', shittahKeys: ['hakhelBimahLocation'] },
  },
  {
    id: 'chumash_vezos_a2',
    parshaKey: 'vezos_haberachah',
    aliyos: [2],
    relevance: 'direct',
    title: l6(
      'Vezos HaBerachah Sheini — Levi’s Ketores & Binyamin’s Beloved Sanctuary',
      'וזאת הברכה שני — ״ישימו קטורה באפך״ ו״בין כתפיו שכן״ בחלק בנימין',
      'וזאת הברכה שני — לויס קטורת און ״בין כתפיו שכן״ אין בנימינס חלק',
      'Vézoth HaBérakha Chéni : encens de Lévi et Sanctuaire de Benjamin',
      'Везот а-Браха Шени: Кеторет Леви и Святилище в уделе Биньямина',
      'Vezot HaBerajá Shení: incienso de Leví y Santuario en Binyamín',
    ),
    summary: l6(
      'Devarim 33:8–12 blesses Levi with the Urim VeTumim, Ketores, and Olah, and blesses Binyamin: “The Beloved of Hashem dwells securely between his shoulders!”',
      'דברים ל״ג, ח׳–י״ב מברך את לוי באורים ותומים וקטורת ואת בנימין ״ידיד ה׳ ישכון לבטח עליו... ובין כתפיו שכן״.',
      'דברים ל״ג בענטשט לוי מיט אורים ותומים און קטורת, און בנימין — אַז די שכינה רוט צווישן זיינע אַקסלען.',
      'Deutéronome 33:8–12 bénit Lévi par l’encens et les Ourim, et Benjamin sur les épaules duquel réside la Chékhina.',
      'Дварим 33:8–12 благословляет Леви служением Кеторет и Урим ве-Тумим, а Биньямина — пребыванием Шхины в его уделе.',
      'Devarim 33:8–12 bendice a Leví con el incienso y los Urim, y a Binyamín con la morada de la Shejiná.',
    ),
    action: { era: 'bayis_shlishi', cameraPreset: 'ark', keliId: 'aron_habris', sourceId: 'even_hashtiyah', shittahKeys: ['evenHashtiyah'] },
  },
];

/**
 * Curated 6-language Sanctuary connections for every one of the 54 single Parashiyos,
 * used whenever an Aliyah does not match a finer-grained Aliyah-specific override above.
 */
export const CHUMASH_PARASHAH_FALLBACKS: Readonly<Record<ParshaId, ChumashParshaFallback>> = {
  // --- Bereishis (12) ---
  bereishis: {
    id: 'chumash_p_bereishis',
    relevance: 'contextual',
    title: l6('Even HaShtiyah — Foundation Stone of Creation', 'אבן השתייה — ממנה הושתת העולם', 'אבן השתייה — דער גרונטשטיין פון דער וועלט', 'Éven HaChtiya : pierre fondatrice du monde', 'Эвен а-Штия: камень основания мира', 'Even HaShtiyá: piedra fundacional del mundo'),
    summary: l6('Creation unfolded from Even HaShtiyah in the Kodesh HaKodashim, and Adam offered the first sacrifice on Mount Moriah.', 'מאבן השתייה שבקודש הקודשים הושתת העולם, ומעפר מקום המזבח נברא אדם הראשון.', 'פון אבן השתייה איז די וועלט באַשאַפן געוואָרן און אדם האָט מקריב געווען אויפן הר המוריה.', 'La Création se déploya depuis Éven HaChtiya au Saint des Saints.', 'Сотворение мира развернулось от Эвен а-Штия в Святая Святых.', 'La Creación se desplegó desde Even HaShtiyá en el Kódesh HaKodashim.'),
    action: { era: 'bayis_shlishi', cameraPreset: 'ark', sourceId: 'even_hashtiyah', shittahKeys: ['evenHashtiyah'] },
  },
  noach: {
    id: 'chumash_p_noach',
    relevance: 'contextual',
    title: l6('Noach’s Altar on Mount Moriah', 'מזבח נח בהר המוריה', 'נחס מזבח אויפן הר המוריה', 'L’Autel de Noé au Mont Moriah', 'Жертвенник Ноаха на горе Мориа', 'El Altar de Nóaj en el Monte Moriá'),
    summary: l6('After the Flood, Noach rebuilt the primeval Altar on Har HaMoriah where Israel’s Sanctuary endures forever.', 'אחר המבול בנה נח מחדש את המזבח בהר המוריה, במקום המכוון לדורות.', 'נאָכן מבול האָט נח אויפגעבויט דעם מזבח אויפן הר המוריה.', 'Après le Déluge, Noé rebâtit l’Autel sur le Mont Moriah.', 'После Потопа Ноах восстановил Жертвенник на горе Мориа.', 'Tras el Diluvio, Nóaj reconstruyó el Altar en el Monte Moriá.'),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', keliId: 'mizbeach_haolah', sourceId: 'mizbeach_haolah', shittahKeys: [] },
  },
  lech_lecha: {
    id: 'chumash_p_lech_lecha',
    relevance: 'contextual',
    title: l6('Malki-Tzedek in Shalem — Dawn of Jerusalem’s Priesthood', 'מלכי־צדק מלך שלם — ראשית הכהונה בירושלים', 'מלכי־צדק אין שלם — אָנהייב פון כהונה אין ירושלים', 'Malki-Tsédek à Chalem : aube du sacerdoce à Jérusalem', 'Малки-Цедек в Шалеме: истоки священства в Иерусалиме', 'Malki-Tzedek en Shalem: albor del sacerdocio en Jerusalén'),
    summary: l6('Malki-Tzedek brought forth bread and wine as priest in Shalem (Jerusalem), foreshadowing Lechem HaPanim and wine libations.', 'מלכי־צדק הוציא לחם ויין בכהונה בירושלים — רמז ללחם הפנים ולנסכים.', 'מלכי־צדק האָט אַרויסגעבראַכט ברויט און וויין אין ירושלים — אַ רמז צו לחם הפנים און נסכים.', 'Malki-Tsédek offrit pain et vin à Jérusalem, prélude aux pains de proposition et libations.', 'Малки-Цедек вынес хлеб и вино в Иерусалиме — прообраз Хлебов Предложения и возлияний.', 'Malki-Tzedek ofreció pan y vino en Jerusalén, preludio del pan y las libaciones.'),
    action: { era: 'bayis_shlishi', cameraPreset: 'mount', sourceId: 'har_habayis', shittahKeys: [] },
  },
  vayeira: {
    id: 'chumash_p_vayeira',
    relevance: 'related',
    title: l6('Har HaMoriah — Site of the Akeidah & Eternal Altar', 'הר המוריה — מקום העקידה ומזבח העולה לדורות', 'הר המוריה — דער אָרט פון דער עקידה און דעם מזבח', 'Mont Moriah : site de la Akéda et de l’Autel', 'Гора Мориа: место Акеды и вечного Жертвенника', 'Monte Moriá: sitio de la Akedá y del Altar eterno'),
    summary: l6('Avraham’s ascent to Mount Moriah in Parashas Vayeira fixes the eternal location of the Mizbeach HaOlah.', 'עליית אברהם ויצחק אל הר המוריה קובעת את מקום המזבח המכוון ביותר.', 'אברהם און יצחק אויפן הר המוריה באַשטימען דעם אייביגן מקום המזבח.', 'L’ascension d’Abraham au Mont Moriah fixe l’emplacement éternel de l’Autel.', 'Восхождение Авраама на гору Мориа навсегда закрепляет место Жертвенника.', 'El ascenso de Abraham al Monte Moriá fija para siempre el lugar del Altar.'),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', keliId: 'mizbeach_haolah', sourceId: 'mizbeach_haolah', shittahKeys: ['altarYesod'] },
  },
  chayei_sarah: {
    id: 'chumash_p_chayei_sarah',
    relevance: 'contextual',
    title: l6('Sarah’s Tent — The Three Miracles Mirrored in the Sanctuary', 'אוהל שרה — נר דלוק, ברכה בעיסה וענן קשור מעל האוהל', 'שרה אמנוס געצעלט — נר, ברכה בעיסה און ענן הכבוד', 'La tente de Sara : trois miracles reflétés dans le Sanctuaire', 'Шатёр Сары: три чуда, отражённые в Святилище', 'La tienda de Sará: tres milagros reflejados en el Santuario'),
    summary: l6('The cloud over Sarah’s tent, week-long candle, and blessed dough parallel the Shechinah Cloud, Ner Ma’aravi, and Lechem HaPanim.', 'ענן הכבוד, נר הדלוק משבת לשבת וברכה בעיסה באוהל שרה הם דוגמת הענן, הנר המערבי ולחם הפנים.', 'די דריי ניסים אין שרהס אוהל זיינען ווי ענן הכבוד, נר מערבי און לחם הפנים אין בית המקדש.', 'La nuée, la flamme continue et la pâte bénie de la tente de Sara préfigurent la Ménorah et les pains du Temple.', 'Облако, неугасимая свеча и благословение в тесте Сары — прообраз Меноры и Хлебов Предложения.', 'La nube, la vela perpetua y la masa bendecida de Sará reflejan la Menorá y los panes del Templo.'),
    action: { era: 'bayis_sheni', cameraPreset: 'heichal', keliId: 'menorah', sourceId: 'menorah', shittahKeys: ['nerMaaraviWicks'] },
  },
  toldos: {
    id: 'chumash_p_toldos',
    relevance: 'contextual',
    title: l6('“The Fragrance of My Son” — Scent of the Sanctuary’s Ketores', '״ריח בני כריח שדה״ — ניחוח קטורת המקדש ובגדי הכהונה', '״ריח בני״ — דער ריח פונעם קטורת אין בית המקדש', '« Le parfum de mon fils » : l’encens du Sanctuaire', '«Аромат сына моего»: благоухание храмового Кеторет', '«La fragancia de mi hijo»: aroma del incienso del Santuario'),
    summary: l6('Chazal link Yitzchak’s blessing of Yaakov’s fragrance to the sacred Ketores incense and priestly service ascending from Jerusalem.', 'חז״ל דורשים את ריח בגדי יעקב כניחוח קטורת הסמים העולה ממזבח הזהב במקדש.', 'חז״ל לערנען אַז דער ריח פון יעקבס בגדים איז אַ רמז צום קטורת אין בית המקדש.', 'Les Sages relient le parfum des vêtements de Jacob à l’encens du Sanctuaire.', 'Мудрецы связывают благоухание одежд Яакова с ароматом Кеторет в Святилище.', 'Los Sabios vinculan la fragancia de Yaakov con el incienso del Santuario.'),
    action: { era: 'bayis_sheni', cameraPreset: 'incense', keliId: 'ketores_machtah', sourceId: 'avodah_ketores', shittahKeys: [] },
  },
  vayeitzei: {
    id: 'chumash_p_vayeitzei',
    relevance: 'related',
    title: l6('Yaakov’s Ladder & Gate of Heaven on Har HaMoriah', 'סולם יעקב ושער השמים בהר המוריה', 'יעקבס לייטער און שער השמים אויפן הר המוריה', 'L’échelle de Jacob et la Porte des cieux au Mont Moriah', 'Лестница Яакова и Врата небес на горе Мориа', 'La escalera de Yaakov y la Puerta del cielo en Moriá'),
    summary: l6('Yaakov’s prophetic vision on Mount Moriah reveals the alignment between the earthly Beis HaMikdash and the Heavenly Sanctuary.', 'חלום הסולם בהר המוריה מגלה את הכיוון המדויק שבין בית המקדש של מטה למקדש של מעלה.', 'דער חלום אויפן הר המוריה ווייזט די פאַרבינדונג צווישן בית המקדש של מטה און של מעלה.', 'La vision de Jacob au Mont Moriah révèle l’axe reliant le Sanctuaire terrestre au Sanctuaire céleste.', 'Видение Яакова на горе Мориа раскрывает духовную ось между земным и Небесным Храмами.', 'La visión de Yaakov en el Monte Moriá revela el eje entre el Santuario terrenal y el celestial.'),
    action: { era: 'bayis_shlishi', cameraPreset: 'mount', sourceId: 'har_habayis', shittahKeys: [] },
  },
  vayishlach: {
    id: 'chumash_p_vayishlach',
    relevance: 'contextual',
    title: l6('Twelve Tribes of Israel — Engraved on the Choshen & Ephod', 'שנים עשר שבטי ישראל — חרוטים על אבני החושן והאפוד', 'צוועלף שבטים — אויסגעקריצט אויפן חושן און אפוד', 'Les douze tribus d’Israël gravées sur le Hochen et l’Éphod', 'Двенадцать колен Израиля на камнях Хошена и Эфода', 'Las doce tribus de Israel grabadas en el Joshen y el Efod'),
    summary: l6('With Binyamin’s birth the twelve tribes stand complete — carried forever on the Kohen Gadol’s twelve Choshen gems.', 'בלידת בנימין נשלם מניין שנים עשר השבטים החקוקים על אבני החושן שעל לב הכהן הגדול.', 'מיט בנימינס געבורט ווערן די י״ב שבטים שלם — איינגעקריצט אויפן כהן גדולס חושן.', 'Avec la naissance de Benjamin, les douze tribus sont au complet, gravées sur le pectoral du Kohen Gadol.', 'С рождением Биньямина число двенадцати колен исполняется — они запечатлены на камнях Хошена.', 'Con el nacimiento de Binyamín se completan las doce tribus grabadas en el Joshen del Kohén Gadol.'),
    action: { era: 'bayis_sheni', cameraPreset: 'heichal', keliId: 'bigdei_kehunah', sourceId: 'choshen_mishpat', shittahKeys: ['choshenTribeOrder'] },
  },
  vayeishev: {
    id: 'chumash_p_vayeishev',
    relevance: 'contextual',
    title: l6('Yosef’s Striped Tunic & The Splendor of Bigdei Kehunah', 'כתונת הפסים ופאר בגדי הכהונה', 'יוספס כתונת פסים און די שיינקייט פון בגדי כהונה', 'La tunique de Joseph et la splendeur des habits sacerdotaux', 'Одежда Йосефа и величие облачений коэнов', 'La túnica de Iosef y el esplendor de las vestiduras sacerdotales'),
    summary: l6('Yosef’s fine linen tunic and Chanukah falling in the season of Vayeishev illuminate the Sanctuary’s garments and Menorah.', 'כתונת הפסים וזמן ימי החנוכה הסמוכים לפרשת וישב מאירים את תפארת בגדי הכהונה והמנורה.', 'פרשת וישב לעבן חנוכה באַלייכט די שיינקייט פון בגדי כהונה און די מנורה.', 'La tunique de fin lin et la saison de Hanouka relient Vayéchev aux vêtements sacerdotaux et à la Ménorah.', 'Тонкое льняное одеяние и пора Хануки связывают Ваешев с храмовыми облачениями и Менорой.', 'La túnica de lino y la temporada de Janucá vinculan Vaieshev con las vestiduras y la Menorá.'),
    action: { era: 'bayis_sheni_ezra', cameraPreset: 'menorah', storyId: 'chanukah_menorah', keliId: 'menorah', sourceId: 'ezra_hasmonean_menorah', shittahKeys: [] },
  },
  miketz: {
    id: 'chumash_p_miketz',
    relevance: 'contextual',
    title: l6('Miketz & Chanukah — Kindling the Hasmonean Menorah', 'מקץ וחנוכה — הדלקת המנורה וטיהור בית המקדש השני', 'מקץ און חנוכה — אָנצינדן די מנורה אין בית שני', 'Mikéts et Hanouka : allumage de la Ménorah au Second Temple', 'Микец и Ханука: зажигание Меноры во Втором Храме', 'Miketz y Janucá: encendido de la Menorá en el Segundo Templo'),
    summary: l6('Read during Chanukah, Miketz echoes the illumination of the seven-branched Menorah when the Chashmonaim purified the Second Temple.', 'פרשת מקץ הנקראת בחנוכה מאירה את נס פך השמן וטיהור המקדש בידי החשמונאים.', 'פרשת מקץ אין די טעג פון חנוכה דערמאָנט דעם נס פון דער מנורה אין בית שני.', 'Lue pendant Hanouka, Mikéts fait écho au miracle de la Ménorah purifiée par les Hasmonéens.', 'Читаемая в Хануку глава Микец перекликается с чудом Меноры во Втором Храме.', 'Leída en Janucá, Miketz evoca el milagro de la Menorá purificada por los Jashmonaim.'),
    action: { era: 'bayis_sheni_ezra', cameraPreset: 'menorah', eventId: 'chanukah_kislev', stepId: 'chanukah_menorah_miracle', storyId: 'chanukah_menorah', sourceId: 'ezra_hasmonean_menorah', shittahKeys: ['menorahEmergency'] },
  },
  vayigash: {
    id: 'chumash_p_vayigash',
    relevance: 'contextual',
    title: l6('Yosef & Binyamin Weep Over the Two Destroyed Sanctuaries (Megillah 16b)', 'בכי יוסף ובנימין על שני המקדשים שעתידים להיחרב (מגילה ט״ז ע״ב)', 'יוסף און בנימין וויינען אויף די צוויי חורבנות (מגילה ט״ז ע״ב)', 'Joseph et Benjamin pleurent les deux Temples (Méguila 16b)', 'Йосеф и Биньямин плачут о двух Храмах (Мегила 16б)', 'Iosef y Binyamín lloran por los dos Templos (Meguilá 16b)'),
    summary: l6('Megillah 16b explains that Yosef wept on Binyamin’s neck for the two Jerusalem Temples, and Binyamin wept for the Mishkan of Shiloh in Yosef’s portion.', 'מגילה ט״ז ע״ב מבארת שיוסף בכה על שני המקדשים שבחלק בנימין ובנימין בכה על משכן שילה שבחלק יוסף.', 'מגילה ט״ז ע״ב זאָגט אַז יוסף האָט געוויינט אויף די בתי מקדש אין בנימינס חלק און בנימין — אויף משכן שילה.', 'Joseph pleure les deux Temples dans la part de Benjamin, et Benjamin pleure le sanctuaire de Silo.', 'Йосеф плачет о двух Храмах в уделе Биньямина, а Биньямин — о Мишкане в Шило в уделе Йосефа.', 'Iosef llora por los dos Templos en Binyamín, y Binyamín por el Santuario de Shiló en Iosef.'),
    action: { era: 'shiloh', cameraPreset: 'mount', storyId: 'shiloh_aron_capture', sourceId: 'shiloh_stone_walls_curtains', shittahKeys: [] },
  },
  vayechi: {
    id: 'chumash_p_vayechi',
    relevance: 'related',
    title: l6('Yaakov’s Blessings — Yehudah’s Royalty & Binyamin’s Sanctuary', 'ברכות יעקב — מלכות יהודה ובית המקדש בחלק בנימין', 'יעקבס ברכות — מלכות יהודה און דאָס בית המקדש אין בנימינס חלק', 'Bénédictions de Jacob : royauté de Juda et Temple de Benjamin', 'Благословения Яакова: царство Йеуды и Храм в наделе Биньямина', 'Bendiciones de Yaakov: realeza de Yehudá y Santuario en Binyamín'),
    summary: l6('Yaakov’s deathbed blessings foretell David’s Jerusalem kingship in Yehudah and the Beis HaMikdash Altar standing in Binyamin’s portion.', 'ברכות יעקב מבשרות את מלכות בית דוד מיהודה ואת בניין המקדש והמזבח בחלקו של בנימין.', 'יעקב אבינוס ברכות זאָגן אָן מלכות בית דוד און דעם בית המקדש אין בנימינס חלק.', 'Les bénédictions de Jacob annoncent la royauté de David et l’Autel du Temple dans le territoire de Benjamin.', 'Благословения Яакова предвещают царство Давида и храмовый Жертвенник в наделе Биньямина.', 'Las bendiciones de Yaakov profetizan el reinado de David y el Altar del Templo en Binyamín.'),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', keliId: 'mizbeach_haolah', sourceId: 'mizbeach_haolah', shittahKeys: ['altarYesod'] },
  },
  // --- Shemos (11) ---
  shemos: {
    id: 'chumash_p_shemos',
    relevance: 'contextual',
    title: l6('The Burning Bush — Fire That Never Consumes on the Altar', 'הסנה הבוער ואיננו אוכל — רמז לאש התמיד במזבח', 'דער ברענענדיגער סנה — אַ רמז צום אש תמיד אויפן מזבח', 'Le Buisson ardent : image du feu perpétuel de l’Autel', 'Неопалимая купина: прообраз вечного огня Жертвенника', 'La zarza ardiente: preludio del fuego perpetuo del Altar'),
    summary: l6('The unconsumed fire at Mount Sinai foreshadows the miraculous perpetual fire resting upon the Mishkan’s acacia Altar without scorching its wood.', 'האש הבוערת בסנה ואיננה אוכלת מרמזת לאש התמיד שעל מזבח העצי שטים שאינה שורפת את העץ.', 'דאָס פייער אינעם סנה וואָס פאַרברענט ניט איז ווי דער אש תמיד אויפן מזבח פונעם משכן.', 'Le feu qui ne consume pas le buisson annonce le feu sacré reposant sur l’Autel d’acacia sans le brûler.', 'Неопаляющий огонь куста предвещает чудесный огонь на Жертвеннике из акации.', 'El fuego que no consume la zarza anuncia el fuego sagrado sobre el Altar de acacia.'),
    action: { era: 'mishkan', cameraPreset: 'altar', keliId: 'mishkan_bronze_altar', sourceId: 'mishkan_bronze_altar', shittahKeys: [] },
  },
  vaera: {
    id: 'chumash_p_vaera',
    relevance: 'contextual',
    title: l6('Aharon’s Staff & The Priestly Lineage of Kehas', 'מטה אהרן ויחוס משפחת הכהונה והלוייה', 'מטה אהרן און דער יחוס פון כהונה און לויה', 'Le bâton d’Aaron et la lignée sacerdotale de Kéhath', 'Посох Аарона и священнический род Кеата', 'La vara de Aharón y el linaje sacerdotal de Kehat'),
    summary: l6('Shemos 6 traces the genealogy of Levi, Kehas, Amram, Aharon, and Pinchas — the eternal guardians of the Sanctuary.', 'שמות ו׳ מפרט את יחוס שבט לוי, אהרן ופנחס — שומרי המקדש ועובדיו לדורות.', 'שמות ו׳ גיט אָן דעם יחוס פון שבט לוי, אהרן און פנחס — די משרתים אין בית המקדש.', 'Exode 6 retrace la lignée de Lévi, Aaron et Pin’has, gardiens éternels du Sanctuaire.', 'Шмот 6 прослеживает родословную Леви, Аарона и Пинхаса — вечных служителей Святилища.', 'Shemot 6 traza el linaje de Leví, Aharón y Pinjás, guardianes eternos del Santuario.'),
    action: { era: 'mishkan', cameraPreset: 'ark', storyId: 'mateh_aharon', sourceId: 'leviim_roles_training', shittahKeys: [] },
  },
  bo: {
    id: 'chumash_p_bo',
    relevance: 'related',
    title: l6('Kiddush HaChodesh & Korban Pesach', 'קידוש החודש וקרבן הפסח בעזרה', 'קידוש החודש און קרבן פסח אין עזרה', 'Kiddouch Ha’Hodech et Korban Pessa’h', 'Кидуш а-Ходеш и пасхальная жертва Корбан Песах', 'Kidush HaJodesh y Korbán Pesaj'),
    summary: l6('Parashas Bo introduces the very first mitzvah given to Israel — sanctifying the New Moon — alongside the Korban Pesach.', 'פרשת בא פותחת במצווה הראשונה לישראל — קידוש החודש — ובקרבן הפסח לדורות.', 'פרשת בא הייבט אָן מיט קידוש החודש און קרבן פסח.', 'Parachath Bo inaugure la sanctification du mois et l’offrande pascale.', 'Глава Бо вводит первую заповедь — освящение нового месяца — и пасхальную жертву.', 'Parashat Bo inaugura la santificación del mes y la ofrenda pascual.'),
    action: { era: 'bayis_sheni', cameraPreset: 'inner', eventId: 'pesach', stepId: 'pesach_three_groups', sourceId: 'avodah_mizrak', shittahKeys: [] },
  },
  beshalach: {
    id: 'chumash_p_beshalach',
    relevance: 'related',
    title: l6('Shiras HaYam & Earthenware Jar of Manna Preserved Before the Aron', 'שירת הים וצלוחית המן של חרס השמורה לפני הארון', 'שירת הים און די ערדענע צלוחית המן פאַרן ארון הברית', 'Cantique de la Mer et cruche de manne en terre cuite devant l’Arche', 'Песнь на море и глиняный сосуд с манной перед Ковчегом', 'Cántico del Mar y vasija de barro con maná ante el Arca'),
    summary: l6('Singing of “the Sanctuary Your hands established,” Israel also fills an earthenware Omer jar of Manna (Rashi, Shemos 16:33) preserved before the Aron HaBris.', 'לצד שירת ״מקדש ה׳ כוננו ידיך״ נשמרת צלוחית של חרס מלאה עומר מן (רש״י שמות ט״ז, ל״ג) לדורות לפני ארון העדות.', 'לעבן שירת הים ווערט באַהאַלטן אַן ערדענע פלעשל (צלוחית של חרס, רש״י שמות ט״ז, ל״ג) מיט מן פאַרן ארון הברית.', 'Aux côtés du Cantique de la Mer, une cruche en terre cuite remplie de manne (Rachi, Ex. 16:33) est conservée devant l’Arche.', 'Наряду с Песнью о Храме, глиняный сосуд с омером манны (Раши, Шмот 16:33) хранится перед Ковчегом Завета.', 'Junto al Cántico del Templo, una vasija de barro con un ómer de maná (Rashi, Shemot 16:33) se conserva ante el Arca.'),
    action: { era: 'bayis_rishon', cameraPreset: 'ark', keliId: 'aron_habris', sourceId: 'aron_habris', shittahKeys: [] },
  },
  yisro: {
    id: 'chumash_p_yisro',
    relevance: 'related',
    title: l6('Sinai Tablets & Unhewn Altar Stones', 'לוחות הברית, אבני המזבח השלמות והכבש', 'לוחות הברית, גאַנצע שטיינער פונעם מזבח און דער כבש', 'Tables du Sinaï et Autel de pierres intactes', 'Скрижали Синая и Жертвенник из цельных камней', 'Tablas del Sinaí y Altar de piedras intactas'),
    summary: l6('The Two Tablets given at Sinai rest inside the Aron HaBris, followed immediately by the laws of the unhewn stone Altar and smooth Kevesh.', 'לוחות העדות שניתנו בסיני נשמרים בארון הברית, ומיד אחריהם ציווי מזבח האבנים השלמות והכבש.', 'די לוחות פון הר סיני ליגן אין ארון הברית, און גלייך דערנאָך די הלכות פונעם מזבח און כבש.', 'Les Tables du Sinaï reposent dans l’Arche, suivies aussitôt des lois de l’Autel de pierres intactes et de la rampe.', 'Скрижали Синая хранятся в Ковчеге, а следом идут законы Жертвенника из цельных камней и пандуса.', 'Las Tablas del Sinaí reposan en el Arca, seguidas por las leyes del Altar de piedras intactas y la rampa.'),
    action: { era: 'bayis_sheni', cameraPreset: 'ramp', keliId: 'mizbeach_haolah', sourceId: 'kevesh', shittahKeys: ['keveshDirection'] },
  },
  mishpatim: {
    id: 'chumash_p_mishpatim',
    relevance: 'related',
    title: l6('Shalosh Regalim, Bikkurim & Sanhedrin Beside the Altar', 'שלוש רגלים, ביכורים וסנהדרין סמוך למזבח', 'שלוש רגלים, ביכורים און סנהדרין לעבן מזבח', 'Trois pèlerinages, prémices et Sanhédrin près de l’Autel', 'Три паломничества, первинки и Сангедрин у Жертвенника', 'Tres peregrinaciones, primicias y Sanedrín junto al Altar'),
    summary: l6('Mishpatim seats the Supreme Sanhedrin beside the Altar (Rashi, Shemos 21:1) and commands the three pilgrimage festivals and Bikkurim.', 'משפטים מושיבה את הסנהדרין אצל המזבח (רש״י שמות כ״א, א׳) ומצווה על שלוש הרגלים וראשית הביכורים.', 'משפטים זעצט די סנהדרין לעבן מזבח (רש״י שמות כ״א, א׳) און באַפעלט שלוש רגלים און ביכורים.', 'Michpatim place le Sanhédrin à côté de l’Autel (Rachi, Ex. 21:1) et prescrit les trois pèlerinages et les Bikkourim.', 'Мишпатим располагает Сангедрин рядом с Жертвенником (Раши, Шмот 21:1) и предписывает три праздника и Бикурим.', 'Mishpatim ubica al Sanedrín junto al Altar (Rashi, Shemot 21:1) y prescribe las tres fiestas y los Bikurim.'),
    action: { era: 'bayis_sheni', cameraPreset: 'chambers', storyId: 'sanhedrin_gazis', sourceId: 'sanhedrin_lineage_urim_rite', shittahKeys: [] },
  },
  terumah: {
    id: 'chumash_p_terumah',
    relevance: 'related',
    title: l6('Blueprint of the Mishkan & Sacred Vessels', 'תבנית המשכן וכלי הקודש', 'דער פּלאַן פונעם משכן און די הייליגע כלים', 'Plan du Michkan et des ustensiles sacrés', 'План Мишкана и священных сосудов', 'Plano del Mishkán y sus utensilios sagrados'),
    summary: l6('Every cubit of the Aron, Shulchan, Menorah, Kerashim, Paroches, Bronze Altar, and Courtyard is revealed directly at Sinai.', 'כל אמה בארון, בשולחן, במנורה, בקרשים, בפרוכת ובמזבח הנחושת נמסרת בתבנית ההר.', 'יעדע אמה פונעם ארון, שולחן, מנורה, קרשים, פרוכת און מזבח ווערט אָנגעזאָגט אין פרשת תרומה.', 'Chaque coudée de l’Arche, du Choul’han, de la Ménorah, des planches et de l’Autel est révélée au Sinaï.', 'Каждый локоть Ковчега, Шулхана, Меноры, брусьев и Жертвенника дан на горе Синай.', 'Cada amá del Arca, Shulján, Menorá, tablas y Altar se revela en el Sinaí.'),
    action: { era: 'mishkan', cameraPreset: 'heichal', keliId: 'aron_habris', sourceId: 'aron_habris', shittahKeys: ['aronPoles', 'menorahBranches'] },
  },
  tetzaveh: {
    id: 'chumash_p_tetzaveh',
    relevance: 'related',
    title: l6('Bigdei Kehunah, Daily Tamid & Golden Incense Altar', 'בגדי כהונה, קרבן התמיד ומזבח הזהב', 'בגדי כהונה, קרבן התמיד און מזבח הזהב', 'Habits sacerdotaux, Tamid et Autel d’or', 'Облачения коэнов, Тамид и Золотой жертвенник', 'Vestiduras sacerdotales, Tamid y Altar de oro'),
    summary: l6('Tetzaveh crafts the eight garments of glory and splendor, inaugurates Aharon, and commands the daily Tamid and golden incense altar.', 'תצוה מפרטת את שמונה בגדי הכבוד והתפארת, ימי המילואים, התמיד ומזבח הזהב.', 'תצוה שילדערט בגדי כהונה, ימי המילואים, תמיד און דעם גאָלדענעם מזבח.', 'Tétsavé détaille les huit vêtements sacerdotaux, l’investiture d’Aaron, le Tamid et l’Autel d’or.', 'Тецаве описывает восемь облачений, посвящение Аарона, Тамид и Золотой жертвенник.', 'Tetzavé detalla las ocho vestiduras, la investidura de Aharón, el Tamid y el Altar de oro.'),
    action: { era: 'mishkan', cameraPreset: 'heichal', keliId: 'bigdei_kehunah', sourceId: 'kohen_gadol', shittahKeys: ['meilBells', 'choshenTribeOrder'] },
  },
  ki_sisa: {
    id: 'chumash_p_ki_sisa',
    relevance: 'related',
    title: l6('Half-Shekel, Copper Kiyor, Ketores & Second Tablets', 'מחצית השקל, כיור הנחושת, פיטום הקטורת והלוחות השניים', 'מחצית השקל, כיור, קטורת און די צווייטע לוחות', 'Demi-chekel, Kiyor, encens et Secondes Tables', 'Полшекеля, Кийор, Кеторет и Вторые Скрижали', 'Medio shékel, Kiyor, Ketóret y Segundas Tablas'),
    summary: l6('Ki Sisa pairs the Sanctuary’s cleansing Kiyor, anointing oil, and incense formula with atonement and the Second Tablets.', 'כי תשא מחברת את הכיור, שמן המשחה והקטורת עם כפרת יום הכיפורים והלוחות השניים.', 'כי תשא פאַרבינדט דעם כיור, שמן המשחה און קטורת מיט די צווייטע לוחות.', 'Ki Tissa associe le Kiyor, l’huile d’onction et l’encens au pardon et aux Secondes Tables.', 'Ки Тиса соединяет Кийор, елей и Кеторет с прощением и Вторыми Скрижалями.', 'Ki Tisá une el Kiyor, el aceite y el incienso con el perdón y las Segundas Tablas.'),
    action: { era: 'mishkan', cameraPreset: 'basin', keliId: 'kiyor', sourceId: 'shemen_hamishchah', shittahKeys: ['kiyorSpigots'] },
  },
  vayakhel: {
    id: 'chumash_p_vayakhel',
    relevance: 'related',
    title: l6('Betzalel & Oholiav Build the Mishkan & Its Vessels', 'בצלאל ואהליאב בונים את המשכן וכליו', 'בצלאל און אהליאב בויען דעם משכן און אַלע כלים', 'Betsalel et Oholiav bâtissent le Michkan et ses vases', 'Бецалель и Оолиав строят Мишкан и его сосуды', 'Betzalel y Oholiav construyen el Mishkán y sus vasos'),
    summary: l6('Israel brings such generous donations that Moshe halts the collection while Betzalel crafts the Sanctuary and its golden vessels.', 'ישראל מנדבים בשפע עצום ובצלאל ואהליאב בונים את המשכן וכלי הזהב והנחושת.', 'כלל ישראל ברענגט נדבות בשפע און בצלאל בויט דעם גאַנצן משכן.', 'Les offrandes affluent avec abondance tandis que Betsalel réalise le Michkan et ses ustensiles.', 'Народ приносит дары в изобилии, а Бецалель изготавливает Мишкан и его священные сосуды.', 'El pueblo dona con abundancia mientras Betzalel fabrica el Mishkán y sus vasos.'),
    action: { era: 'mishkan', cameraPreset: 'heichal', storyId: 'mishkan_betzalel', sourceId: 'mishkan_kerashim_coverings', shittahKeys: ['mishkanKerashim'] },
  },
  pekudei: {
    id: 'chumash_p_pekudei',
    relevance: 'related',
    title: l6('Full Accounting, Bigdei Kehunah & Erecting the Mishkan', 'חשבון מלאכת המשכן, בגדי כהונה והשראת השכינה בא׳ בניסן', 'דער חשבון פונעם משכן, בגדי כהונה און א׳ ניסן', 'Compte rendu du Michkan, habits et Nuée de Gloire', 'Отчёт о дарах, облачения и воздвижение Мишкана', 'Rendición de cuentas, vestiduras y erección del Mishkán'),
    summary: l6('Moshe gives a transparent accounting of every gold, silver, and copper talent and raises the Mishkan on 1 Nissan.', 'משה מוסר חשבון מדויק של כל הזהב, הכסף והנחושת ומקים את המשכן בא׳ בניסן.', 'משה גיט אַ גענויעם חשבון און שטעלט אויף דעם משכן א׳ ניסן.', 'Moïse rend un compte précis de chaque métal et dresse le Michkan le 1er Nissan.', 'Моше даёт точный отчёт о каждом таланте металла и воздвигает Мишкан 1 Нисана.', 'Moshé presenta cuentas exactas de cada metal y erige el Mishkán el 1 de Nisán.'),
    action: { era: 'mishkan', cameraPreset: 'mount', storyId: 'mishkan_betzalel', keliId: 'bigdei_kehunah', sourceId: 'mishkan_kerashim_coverings', shittahKeys: [] },
  },
  // --- Vayikra (10) ---
  vayikra: {
    id: 'chumash_p_vayikra',
    relevance: 'related',
    title: l6('Seder HaKorbanos — Olah, Minchah, Shelamim, Chatas & Asham', 'סדר הקרבנות — עולה, מנחה, שלמים, חטאת ואשם', 'סדר הקרבנות — עולה, מנחה, שלמים, חטאת און אשם', 'Sédèr HaKorbanoth : Ola, Min’ha, Chélamim, Hatath et Acham', 'Седер а-Корбанот: Ола, Минха, Шламим, Хатат и Ашам', 'Seder HaKorbanot: Olá, Minjá, Shelamim, Jatat y Asham'),
    summary: l6('All five fundamental categories of Sanctuary offerings unfold in Parashas Vayikra, drawing humanity near to Hashem.', 'חמשת סוגי הקרבנות המרכזיים נפרשים בפרשת ויקרא ומקרבים את האדם אל ה׳.', 'אַלע פינף יסודותדיגע מיני קרבנות ווערן דערקלערט אין פרשת ויקרא.', 'Les cinq catégories fondamentales d’offrandes se déploient dans Vayikra pour rapprocher l’homme d’Hachem.', 'Пять основных видов жертвоприношений раскрываются в главе Ваикра, приближая человека к Вс-вышнему.', 'Las cinco categorías fundamentales de ofrendas se despliegan en Vaikrá acercando al ser humano a Hashem.'),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', sequenceId: 'korbanos', stageId: 'korban_olah_semichah', sourceId: 'korbanos_seder', shittahKeys: [] },
  },
  tzav: {
    id: 'chumash_p_tzav',
    relevance: 'related',
    title: l6('Perpetual Altar Fire, Chavitin, Todah & Milu’im', 'אש תמיד על המזבח, חביתין, תודה וימי המילואים', 'אש תמיד אויפן מזבח, חביתין, תודה און מילואים', 'Feu perpétuel, Havitin, Toda et investiture', 'Вечный огонь, Хавитин, Тода и дни посвящения', 'Fuego perpetuo, Javitín, Todá e investidura'),
    summary: l6('Priestly procedures for Terumas HaDeshen, the perpetual Altar fire, Kohen Gadol Chavitin, Todah loaves, and Milu’im.', 'הלכות הכהנים בתרומת הדשן, אש התמיד, חביתין, לחמי תודה ושבעת ימי המילואים.', 'די כהנים־הלכות פון תרומת הדשן, אש תמיד, חביתין, תודה און מילואים.', 'Rites sacerdotaux des cendres, du feu perpétuel, des galettes Havitin, de Toda et de l’investiture.', 'Законы коэнов: уборка пепла, вечный огонь, Хавитин, Тода и семь дней посвящения.', 'Ritos sacerdotales de cenizas, fuego perpetuo, Javitín, Todá y siete días de investidura.'),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', sequenceId: 'tamid', stageId: 'daily_terumas_hadeshen', sourceId: 'avodah_mizbeach', shittahKeys: ['altarMaarachos'] },
  },
  shemini: {
    id: 'chumash_p_shemini',
    relevance: 'related',
    title: l6('Yom HaShemini — Dedication of the Mishkan & Heavenly Fire', 'היום השמיני — חנוכת המשכן וירידת אש מן השמים', 'יום השמיני — חנוכת המשכן און הימלישע פייער', 'Le Huitième Jour : inauguration du Michkan et feu céleste', 'Восьмой день: освящение Мишкана и небесный огонь', 'El Octavo Día: dedicación del Mishkán y fuego celestial'),
    summary: l6('Heavenly fire descends onto the Bronze Altar on 1 Nissan, paired with the sobering awe of Nadav and Avihu and purity laws.', 'אש מן השמים יורדת על המזבח בא׳ בניסן לצד יראת הקודש של נדב ואביהוא ודיני טהרה.', 'הימלישע פייער קומט אַראָפּ א׳ ניסן צוזאַמען מיטן מוסר פון נדב ואביהוא.', 'Le feu céleste descend sur l’Autel le 1er Nissan, accompagné de la crainte sacrée et des lois de pureté.', 'Небесный огонь сходит на Жертвенник 1 Нисана вместе с трепетом святости и законами чистоты.', 'Fuego celestial desciende al Altar el 1 de Nisán junto al temor sagrado y las leyes de pureza.'),
    action: { era: 'mishkan', cameraPreset: 'altar', storyId: 'mishkan_eighth_day', sourceId: 'mishkan_bronze_altar', shittahKeys: [] },
  },
  tazria: {
    id: 'chumash_p_tazria',
    relevance: 'related',
    title: l6('Yoledes Offering & Priestly Tzara’as Examination', 'קרבן יולדת וראיית נגעים בידי הכהן', 'קרבן יולדת און בדיקת נגעים דורך אַ כהן', 'Offrande de l’accouchée et examen sacerdotal', 'Жертва роженицы и осмотр коэна при Цараат', 'Ofrenda de la parturienta y examen sacerdotal'),
    summary: l6('New mothers bring an Olah and bird Chatas to the Azarah, and only a Kohen may pronounce on Tzara’as blemishes.', 'היולדת מביאה עולה וחטאת העוף לעזרה, ורק הכהן מכריע בדיני הנגעים והטהרה.', 'די יולדת ברענגט עולה וחטאת העוף אין עזרה, און נאָר אַ כהן פּסקנט אויף נגעים.', 'La jeune mère apporte Ola et Hatath au Temple et seul le Kohen statue sur la pureté.', 'Роженица приносит Олу и Хатат в Азару, и лишь коэн выносит решение о чистоте.', 'La parturienta lleva Olá y Jatat al atrio y solo el Kohén dictamina sobre la pureza.'),
    action: { era: 'bayis_sheni', cameraPreset: 'inner', eventId: 'mechusrei_kapparah', stepId: 'mk_yoledes', sourceId: 'mechusrei_kapparah_rite', shittahKeys: [] },
  },
  metzora: {
    id: 'chumash_p_metzora',
    relevance: 'related',
    title: l6('Taharas HaMetzora at Sha’ar Nikanor', 'טהרת המצורע ולשכת המצורעים בשער ניקנור', 'טהרת המצורע ביים שער ניקנור', 'Purification du Métsora à la porte de Nikanor', 'Очищение Мецоры у ворот Никанора', 'Purificación del Metzorá en la puerta de Nikanor'),
    summary: l6('Covers the purification birds, Lishkas HaMetzora’im immersion, and Asham blood and oil rite at Sha’ar Nikanor.', 'טהרת המצורע בציפורים, טבילה בלשכת המצורעים ומתן הדם והשמן בשער ניקנור.', 'טהרת המצורע מיט פייגל, לשכת המצורעים און מתן דם און אויל ביים שער ניקנור.', 'Rite des oiseaux, immersion dans la chambre des Métsora’im et cérémonie à Nikanor.', 'Обряд птиц, омовение в палате Мецораим и завершение очищения у ворот Никанора.', 'Rito de aves, inmersión en Lishkat HaMetzoraim y ceremonia en la puerta de Nikanor.'),
    action: { era: 'bayis_sheni', cameraPreset: 'inner', eventId: 'taharas_hametzora', stepId: 'metzora_nikanor_behonos', storyId: 'nikanor_metzora_threshold', sourceId: 'taharas_hametzora_rite', shittahKeys: ['metzoraExtraImmersion'] },
  },
  acharei_mos: {
    id: 'chumash_p_acharei_mos',
    relevance: 'related',
    title: l6('Avodas Yom HaKippurim in the Kodesh HaKodashim', 'עבודת יום הכיפורים בקודש הקודשים', 'עבודת יום כיפור אין קודש הקודשים', 'Avodath Yom HaKippourim au Saint des Saints', 'Служение Йом Кипура в Святая Святых', 'Avodat Iom HaKipurim en el Kódesh HaKodashim'),
    summary: l6('The Kohen Gadol enters the innermost Sanctuary on 10 Tishrei in pure white linen to atone for all Israel.', 'הכהן הגדול נכנס לפני ולפנים בעשירי בתשרי בבגדי לבן לכפר על כל ישראל.', 'דער כהן גדול גייט אַריין אין קודש הקודשים י׳ תשרי אין בגדי לבן.', 'Le Kohen Gadol pénètre en lin blanc dans le Saint des Saints le 10 Tichri.', 'Первосвященник входит в белом льне в Святая Святых 10 Тишрея.', 'El Kohén Gadol entra en lino blanco al Kódesh HaKodashim el 10 de Tishrei.'),
    action: { era: 'bayis_sheni', cameraPreset: 'ark', sequenceId: 'yom_kippur', stageId: 'inner_ketores', sourceId: 'kodesh_hakodashim', shittahKeys: ['yomKippurHeichalRoute'] },
  },
  kedoshim: {
    id: 'chumash_p_kedoshim',
    relevance: 'related',
    title: l6('“Revere My Sanctuary” — Mora Mikdash (Vayikra 19:30)', '״ומקדשי תיראו״ — מצוות מורא מקדש (ויקרא י״ט, ל׳)', '״ומקדשי תיראו״ — מצוות מורא מקדש (ויקרא י״ט, ל׳)', '« Vous craindrez Mon Sanctuaire » : Mora Mikdach', '«И Святилища Моего трепещите»: заповедь Мора Микдаш', '«Y Mi Santuario reverenciaréis»: precepto de Morá Mikdash'),
    summary: l6('Vayikra 19:30 pairs Shabbos with eternal reverence for Har HaBayis — entering barefoot in awe of the Shechinah.', 'ויקרא י״ט, ל׳ סומך שמירת שבת למורא מקדש — כניסה להר הבית ביראה ובלא מנעלים.', 'ויקרא י״ט, ל׳ פאַרבינדט שמירת שבת מיט מורא מקדש אויפן הר הבית.', 'Lévitique 19:30 associe le Chabbath à la révérence éternelle envers le Mont du Temple.', 'Ваикра 19:30 соединяет Шаббат с вечным трепетом перед Храмовой горой.', 'Vaikrá 19:30 une el Shabat con la reverencia eterna hacia el Monte del Templo.'),
    action: { era: 'bayis_sheni', cameraPreset: 'mount', sourceId: 'mora_mikdash_laws', shittahKeys: [] },
  },
  emor: {
    id: 'chumash_p_emor',
    relevance: 'related',
    title: l6('Priestly Sanctity, Festival Calendar, Menorah & Lechem HaPanim', 'קדושת הכהנים, מועדי ה׳, המנורה ולחם הפנים', 'קדושת כהנים, מועדים, מנורה און לחם הפנים', 'Sainteté sacerdotale, fêtes, Ménorah et pains de proposition', 'Святость коэнов, праздники, Менора и Хлебы Предложения', 'Santidad sacerdotal, festividades, Menorá y panes'),
    summary: l6('Emor weaves together the sanctity of Kohanim, the entire festival cycle of the Mikdash, the perpetual Menorah, and weekly Lechem HaPanim.', 'אמור משלבת קדושת הכהונה, מועדי המקדש, המנורה וסידור לחם הפנים בשבת.', 'אמור פאַרבינדט קדושת כהונה, ימים טובים, מנורה און לחם הפנים.', 'Émor unit la sainteté des Kohanim, le cycle des fêtes, la Ménorah et les douze pains.', 'Эмор объединяет святость коэнов, годовой цикл праздников, Менору и Хлебы Предложения.', 'Emor entrelaza la santidad sacerdotal, el ciclo festivo, la Menorá y los panes semanales.'),
    action: { era: 'bayis_sheni', cameraPreset: 'table', eventId: 'shabbos_lechem', keliId: 'shulchan', sourceId: 'avodah_shulchan', shittahKeys: ['lechemShape'] },
  },
  behar: {
    id: 'chumash_p_behar',
    relevance: 'related',
    title: l6('The Yovel Shofar Proclaiming Liberty From the Sanhedrin', 'שופר היובל בבית דין הגדול ״וקראתם דרור בארץ״', 'דער יובל־שופר פון דער סנהדרין', 'Le Chofar du Jubilé proclamant la liberté depuis le Sanhédrin', 'Шофар Юбилейного года в Великом Сангедрине', 'El Shofar del Jubileo proclamando libertad desde el Sanedrín'),
    summary: l6('On Yom Kippur of the fiftieth year the Great Sanhedrin sounds the Yovel Shofar, proclaiming freedom across the Land of Israel.', 'ביום הכיפורים של שנת החמישים תוקעת הסנהדרין בשופר היובל ומכריזה דרור לכל יושבי הארץ.', 'יום כיפור פונעם פופציגסטן יאָר בלאָזט די סנהדרין דעם יובל־שופר.', 'À Yom Kippour de la cinquantième année, le Sanhédrin sonne le Chofar du Yovel proclamant la liberté.', 'В Йом Кипур пятидесятого года Сангедрин трубит в шофар Йовеля, провозглашая свободу по всей Земле.', 'En Iom Kipur del quincuagésimo año el Sanedrín toca el Shofar de Iovel proclamando libertad.'),
    action: { era: 'bayis_rishon', cameraPreset: 'chambers', eventId: 'yovel', stepId: 'yovel_shofar', sourceId: 'sanhedrin_lineage_urim_rite', shittahKeys: ['mikdashShofar'] },
  },
  bechukosai: {
    id: 'chumash_p_bechukosai',
    relevance: 'related',
    title: l6('“I Will Place My Mishkan Among You” & Arachin Valuations', '״ונתתי משכני בתוככם״ ונדרי ערכין לבדק הבית', '״ונתתי משכני בתוככם״ און ערכין פאַר בדק הבית', '« J’établirai Ma demeure parmi vous » et évaluations Arakhin', '«И поставлю Обитель Мою среди вас» и обеты Арахин', '«Pondré Mi Morada en medio de vosotros» y tasaciones Arajín'),
    summary: l6('Promises the Shechinah dwelling in Israel’s midst and closes Sefer Vayikra with Arachin vows dedicated to Bedek HaBayis.', 'מבטיחה את השראת השכינה בתוך ישראל וחותמת את ספר ויקרא בנדרי ערכין לבדק הבית.', 'זאָגט צו השראת השכינה און ענדיגט ספר ויקרא מיט ערכין פאַר בדק הבית.', 'Promet la présence de la Chékhina et clôt le Lévitique sur les vœux Arakhin pour le Temple.', 'Обещает пребывание Шхины среди Израиля и завершает книгу Ваикра обетами Арахин для Храма.', 'Promete la morada de la Shejiná y concluye Vaikrá con votos Arajín para el Templo.'),
    action: { era: 'bayis_sheni', cameraPreset: 'court', eventId: 'arachin_bedek_habayis', stepId: 'ab_arachin_vow', sourceId: 'arachin_bedek_habayis_rite', shittahKeys: [] },
  },
  // --- Bamidbar (10) ---
  bamidbar: {
    id: 'chumash_p_bamidbar',
    relevance: 'related',
    title: l6('Encampment of Israel & Levitical Watch Around the Mishkan', 'מחנה ישראל, ארבעת הדגלים ומשמרות הלויים סביב המשכן', 'מחנה ישראל און משמרות הלויים ארום דעם משכן', 'Camp d’Israël et garde lévitique autour du Michkan', 'Стан Израиля и стража левитов вокруг Мишкана', 'Campamento de Israel y guardia levita en torno al Mishkán'),
    summary: l6('Twelve tribes arrayed around Ohel Moed in four Degalim while the Levite clans transport and guard every board, tapestry, and sacred vessel.', 'שנים עשר השבטים חונים סביב אוהל מועד ובני לוי נושאים ושומרים את המשכן וכליו.', 'די צוועלף שבטים לאַגערן ארום אוהל מועד און די לויים היטן דעם משכן.', 'Les douze tribus entourent la Tente tandis que les Léviim portent et gardent chaque ustensile.', 'Двенадцать колен стоят вокруг Шатра Откровения, а левиты несут и охраняют Мишкан.', 'Las doce tribus rodean Ohel Moed mientras los Leviim portan y custodian el Mishkán.'),
    action: { era: 'mishkan', cameraPreset: 'mount', sourceId: 'mishkan_courtyard_pillars', shittahKeys: ['mishkanDegalim'] },
  },
  naso: {
    id: 'chumash_p_naso',
    relevance: 'related',
    title: l6('Sotah, Nazir, Birkas Kohanim & The Twelve Nesi’im', 'סוטה, נזיר, ברכת כהנים וחנוכת המזבח של שנים עשר הנשיאים', 'סוטה, נזיר, ברכת כהנים און די צוועלף נשיאים', 'Sota, Nazir, Birkath Kohanim et les douze princes', 'Сота, Назир, Биркат Коаним и дары двенадцати глав колен', 'Sotá, Nazir, Birkat Kohanim y los doce príncipes'),
    summary: l6('Naso brings together the Sotah and Nazir rites, Birkas Kohanim, and the twelve-day Altar dedication by the tribal Nesi’im.', 'נשא מאחדת את סדר הסוטה והנזיר, ברכת כהנים וחנוכת המזבח בקרבנות הנשיאים.', 'נשא פאַרבינדט סוטה, נזיר, ברכת כהנים און קרבנות הנשיאים.', 'Nasso réunit les rites de Sota et Nazir, la Birkath Kohanim et l’inauguration de l’Autel.', 'Насо объединяет обряды Соты и назорея, Биркат Коаним и освящение Жертвенника главами колен.', 'Nasó reúne los ritos de Sotá y Nazir, Birkat Kohanim y la dedicación del Altar por los príncipes.'),
    action: { era: 'mishkan', cameraPreset: 'court', storyId: 'mishkan_nesiim', sourceId: 'mishkan_nesiim_wagons', shittahKeys: [] },
  },
  behaaloscha: {
    id: 'chumash_p_behaaloscha',
    relevance: 'related',
    title: l6('Kindling the Menorah, Pesach Sheni & Silver Trumpets', 'העלאת נרות המנורה, פסח שני וחצוצרות הכסף', 'אָנצינדן די מנורה, פסח שני און זילבערנע חצוצרות', 'Allumage de la Ménorah, Pessa’h Chéni et trompettes d’argent', 'Зажигание Меноры, Песах Шени и серебряные трубы', 'Encendido de la Menorá, Pesaj Shení y trompetas de plata'),
    summary: l6('Beha’aloscha illuminates Aharon’s Menorah, inaugurates Pesach Sheni, commands the Kohanim’s silver trumpets, and gathers the seventy elders.', 'בהעלותך מאירה את מנורת אהרן, מייסדת את פסח שני, מצווה על חצוצרות הכסף ואוצלת רוח על שבעים הזקנים.', 'בהעלותך באַלייכט די מנורה, פסח שני, זילבערנע חצוצרות און די שבעים זקנים.', 'Béha’alothkha éclaire la Ménorah, institue Pessa’h Chéni, les trompettes d’argent et les soixante-dix anciens.', 'Беаалотха освещает Менору, вводит Песах Шени, серебряные трубы и семьдесят старейшин.', 'Behaalotejá ilumina la Menorá, instituye Pesaj Shení, las trompetas de plata y los setenta ancianos.'),
    action: { era: 'mishkan', cameraPreset: 'menorah', keliId: 'menorah', sourceId: 'avodah_menorah', shittahKeys: ['nerMaaraviWicks'] },
  },
  shelach: {
    id: 'chumash_p_shelach',
    relevance: 'related',
    title: l6('Minchas Nesachim, Techeiles & Tishah BeAv’s Origin', 'מנחת הנסכים, תכלת הציצית ומקור בכיית תשעה באב', 'מנחת נסכים, תכלת און דער אָנהייב פון תשעה באב', 'Libations Nésakhim, Tékéleth et origine du 9 Av', 'Возлияния Несахим, Тхелет и исток Девятого ава', 'Libaciones Nesajim, Tejelet y origen de Tishá BeAv'),
    summary: l6('Shelach teaches the flour and wine libations of every Altar sacrifice, Techeiles dye, and the night of 9 Av fixed for tears until the Third Temple.', 'שלח מלמדת את מנחת הנסכים, פתיל התכלת וליל ט׳ באב שנקבע לבכייה עד בניין הבית השלישי.', 'שלח לערנט מנחת נסכים, תכלת און די נאַכט פון תשעה באב ביזן דריטן בית המקדש.', 'Chéla’h enseigne les libations, le fil de Tékéleth et la nuit du 9 Av jusqu’au Troisième Temple.', 'Шлах учит о возлияниях, нити Тхелет и ночи 9 Ава до возведения Третьего Храма.', 'Shelaj enseña las libaciones, el hilo de Tejelet y la noche del 9 de Av hasta el Tercer Templo.'),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', eventId: 'nesachim_chosamos', keliId: 'sacred_measures', sourceId: 'nesachim_chosamos_rite', shittahKeys: ['techeilesHue', 'sacredLiquidMeasures'] },
  },
  korach: {
    id: 'chumash_p_korach',
    relevance: 'related',
    title: l6('250 Censers, Ketores & Aharon’s Blossoming Almond Staff', 'ר״נ המחתות, הקטורת ומטה אהרן הפורח שקדים', '250 מחתות, קטורת און מטה אהרן', '250 encensoirs, encens et bâton fleuri d’Aaron', '250 кадильниц, Кеторет и расцветший посох Аарона', '250 incensarios, Ketóret y la vara florecida de Aharón'),
    summary: l6('Hashem confirms Aharon’s eternal priesthood through the life-saving Ketores, the blossoming almond staff, and the 24 priestly gifts.', 'ה׳ מקיים את כהונת אהרן לדורות בקטורת עוצרת המגפה, במטה השקדים הפורח ובכ״ד מתנות כהונה.', 'ה׳ באַשטעטיגט אהרנס כהונה מיטן קטורת, מטה אהרן און די כ״ד מתנות כהונה.', 'Hachem confirme le sacerdoce d’Aaron par l’encens salvateur, le bâton d’amandier et les vingt-quatre dons.', 'Вс-вышний утверждает священство Аарона спасительным Кеторет, расцветшим посохом и 24 дарами.', 'Hashem confirma el sacerdocio de Aharón con el Ketóret salvador, la vara florecida y los 24 dones.'),
    action: { era: 'mishkan', cameraPreset: 'altar', storyId: 'korach_censers', sourceId: 'avodah_ketores', shittahKeys: [] },
  },
  chukas: {
    id: 'chumash_p_chukas',
    relevance: 'related',
    title: l6('Parah Adumah — The Red Heifer & Causeway to the Mount of Olives', 'פרה אדומה — הכבש הכפול והשריפה בהר המשחה', 'פרה אדומה — די בריק און הר הזיתים', 'Para Adouma : la Vache rousse et le viaduc vers le Mont des Oliviers', 'Пара Адума: Рыжая корова и мост на Масличную гору', 'Pará Adumá: la Vaca Roja y el viaducto al Monte de los Olivos'),
    summary: l6('The supra-rational statute of the Red Heifer purifies Israel to enter the Beis HaMikdash in holiness.', 'חוקת הפרה האדומה מטהרת את ישראל מטומאת מת לכניסה אל מקדש ה׳ בקדושה.', 'די חוקה פון פרה אדומה רייניגט אידן צו מעגן אַריינגיין אין בית המקדש.', 'Le statut de la Vache rousse purifie Israël pour entrer dans le Sanctuaire en sainteté.', 'Закон Рыжей коровы очищает Израиль для входа в Святилище в чистоте.', 'El estatuto de la Vaca Roja purifica a Israel para ingresar en santidad al Santuario.'),
    action: { era: 'bayis_sheni', cameraPreset: 'mount', eventId: 'parah_adumah', storyId: 'parah_adumah', sourceId: 'parah_adumah_causeway', shittahKeys: [] },
  },
  balak: {
    id: 'chumash_p_balak',
    relevance: 'contextual',
    title: l6('“How Goodly Are Your Tents, O Yaakov” — Sanctuaries of Israel', '״מה טובו אהליך יעקב משכנותיך ישראל״ — משכן שילה ובית עולמים', '״מה טובו אהליך יעקב״ — משכן שילה און בית המקדש', '« Qu’elles sont belles tes tentes, Jacob » : les Sanctuaires d’Israël', '«Как прекрасны шатры твои, Яаков»: Святилища Израиля', '«Cuán bellas son tus tiendas, Yaakov»: los Santuarios de Israel'),
    summary: l6('Rashi on Bamidbar 24:5 interprets “Your tents (Ohalecha), O Yaakov” as the Mishkan of Shiloh and the eternal Beis HaMikdash in Jerusalem.', 'רש״י על במדבר כ״ד, ה׳ מפרש ״אהליך יעקב״ על משכן שילה ובית עולמים בירושלים.', 'רש״י אויף במדבר כ״ד, ה׳ טייטשט ״אהליך יעקב״ אויף משכן שילה און בית המקדש אין ירושלים.', 'Rachi sur Nombres 24:5 interprète « tes tentes (Ohalékha), Jacob » comme le sanctuaire de Silo et le Temple éternel.', 'Раши к Бамидбар 24:5 толкует слова «шатры твои, Яаков» как Мишкан в Шило и вечный Иерусалимский Храм.', 'Rashi sobre Bamidbar 24:5 interpreta «tus tiendas, Yaakov» como el Santuario de Shiló y el Templo eterno.'),
    action: { era: 'shiloh', cameraPreset: 'mount', sourceId: 'shiloh_stone_walls_curtains', shittahKeys: [] },
  },
  pinchas: {
    id: 'chumash_p_pinchas',
    relevance: 'related',
    title: l6('Covenant of Priesthood, Tzelofchad’s Daughters & Festival Musafim', 'ברית כהונת עולם, בנות צלפחד ומוספי כל השנה', 'ברית כהונת עולם, בנות צלפחד און אַלע מוספים', 'Alliance sacerdotale, filles de Tselof’had et offrandes Moussaf', 'Завет священства, дочери Цлофхада и праздничные Мусафы', 'Pacto sacerdotal, hijas de Tzelofjad y ofrendas Musaf'),
    summary: l6('Pinchas receives the eternal covenant of Kehunah, Tzelofchad’s daughters stand at Ohel Moed, and chapters 28–29 map every Tamid and Musaf offering.', 'פנחס זוכה לברית כהונת עולם, בנות צלפחד ניצבות בפתח אוהל מועד ופרקים כ״ח–כ״ט מפרטים כל תמיד ומוסף.', 'פנחס באַקומט ברית כהונת עולם, בנות צלפחד ביים אוהל מועד און אַלע מוספים פונעם יאָר.', 'Pin’has reçoit l’alliance éternelle du sacerdoce et les chapitres 28–29 détaillent chaque Tamid et Moussaf.', 'Пинхас удостаивается вечного завета священства, а главы 28–29 излагают все жертвы Тамид и Мусаф.', 'Pinjás recibe el pacto eterno del sacerdocio y los capítulos 28–29 detallan cada Tamid y Musaf.'),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', sequenceId: 'tamid', stageId: 'daily_morning_tamid_slaughter', sourceId: 'shemini_atzeres_musaf', shittahKeys: [] },
  },
  matos: {
    id: 'chumash_p_matos',
    relevance: 'contextual',
    title: l6('Vows, Sacred Trumpets & Gold Dedicated to Ohel Moed', 'נדרים, חצוצרות התרועה וזהב הלוחמים שהובא לאוהל מועד', 'נדרים, חצוצרות און דאָס גאָלד געבראַכט צום אוהל מועד', 'Vœux, trompettes sacrées et or offert à la Tente d’Assignation', 'Обеты, священные трубы и золото, принесённое в Шатёр Откровения', 'Votos, trompetas sagradas y oro dedicado a Ohel Moed'),
    summary: l6('Pinchas carries the sacred vessels and silver trumpets (Bamidbar 31:6), and the returning captains dedicate 16,750 shekels of gold to Ohel Moed.', 'פנחס נושא את כלי הקודש וחצוצרות התרועה, ושרי האלפים מביאים זהב לזיכרון לפני ה׳ באוהל מועד.', 'פנחס טראָגט כלי הקודש און חצוצרות, און די פירער ברענגען גאָלד צום אוהל מועד.', 'Pin’has porte les ustensiles sacrés et les trompettes, et les officiers consacrent l’or à la Tente d’Assignation.', 'Пинхас несёт священные сосуды и трубы, а военачальники приносят золото на память перед Вс-вышним в Шатёр.', 'Pinjás porta los utensilios sagrados y trompetas, y los oficiales dedican oro a Ohel Moed.'),
    action: { era: 'mishkan', cameraPreset: 'court', keliId: 'chatzotzros_instruments', sourceId: 'avodah_chatzotzros', shittahKeys: [] },
  },
  masei: {
    id: 'chumash_p_masei',
    relevance: 'contextual',
    title: l6('42 Mishkan Encampments, Levite Cities & Kohen Gadol’s Refuge Law', 'מ״ב מסעות המשכן, ערי הלויים ודין ערי המקלט במות כהן גדול', 'מ״ב מסעות פונעם משכן, ערי הלויים און ערי מקלט', '42 étapes du Michkan, villes lévitiques et villes de refuge', '42 стоянки Мишкана, города левитов и города-убежища', '42 campamentos del Mishkán, ciudades levíticas y de refugio'),
    summary: l6('Across 42 journeys the Mishkan traveled in Israel’s heart, culminating in the 48 Levite cities and cities of refuge tied to the Kohen Gadol.', 'במ״ב מסעות נסע המשכן בלב ישראל, עד ערי הלויים וערי המקלט התלויות בחיי הכהן הגדול.', 'איבער 42 מסעות איז דער משכן געגאַנגען מיט אידן ביז די 48 שטעט פון די לויים.', 'À travers 42 étapes le Michkan guide Israël jusqu’aux 48 villes lévitiques et villes de refuge.', 'Через 42 перехода Мишкан ведёт Израиль к 48 городам левитов и городам-убежищам.', 'A lo largo de 42 etapas el Mishkán acompaña a Israel hasta las 48 ciudades levíticas y de refugio.'),
    action: { era: 'mishkan', cameraPreset: 'mount', sourceId: 'leviim_roles_training', shittahKeys: [] },
  },
  // --- Devarim (11) ---
  devarim: {
    id: 'chumash_p_devarim',
    relevance: 'contextual',
    title: l6('Shabbos Chazon — Prophetic Vision of the Third Beis HaMikdash', 'שבת חזון — ״ציון במשפט תפדה״ וראיית הבית השלישי', 'שבת חזון — די נבואה פונעם דריטן בית המקדש', 'Chabbath Hazon : vision prophétique du Troisième Temple', 'Шаббат Хазон: пророческое видение Третьего Храма', 'Shabat Jazón: visión profética del Tercer Templo'),
    summary: l6('Always read before Tishah BeAv, Shabbos Chazon reveals a glimpse of the Third Beis HaMikdash awaiting Israel’s Teshuvah.', 'פרשת דברים הנקראת בשבת חזון לפני ט׳ באב פותחת פתח למראה הבית השלישי העתיד להיבנות.', 'שבת חזון פאַר תשעה באב ווייזט אַ בליק אויפן דריטן בית המקדש.', 'Toujours lue avant le 9 Av, Chabbath Hazon laisse entrevoir la splendeur du Troisième Temple.', 'Читаемый перед Девятым ава Шаббат Хазон открывает видение грядущего Третьего Храма.', 'Siempre leída antes de Tishá BeAv, Shabat Jazón vislumbra el esplendor del Tercer Templo.'),
    action: { era: 'bayis_shlishi', cameraPreset: 'mount', storyId: 'tishah_beav', sourceId: 'tishah_beav_churban', shittahKeys: ['masterLayout'] },
  },
  vaeschanan: {
    id: 'chumash_p_vaeschanan',
    relevance: 'contextual',
    title: l6('“That Good Mountain and the Lebanon” — Har HaMoriah & The Beis HaMikdash', '״ההר הטוב הזה והלבנון״ — ירושלים ובית המקדש (ספרי ורש״י)', '״ההר הטוב הזה והלבנון״ — ירושלים און בית המקדש', '« Cette belle montagne et le Liban » : Jérusalem et le Temple', '«Эта добрая гора и Леванон»: Иерусалим и Храм', '«Esa buena montaña y el Líbano»: Jerusalén y el Templo'),
    summary: l6('Moshe yearns to behold “the Lebanon” — which Sifrei and Rashi explain as the Beis HaMikdash that whitens (Malbin) Israel’s sins.', 'משה מתפלל לראות את ״הלבנון״ — זה בית המקדש המלבין עוונותיהם של ישראל (רש״י דברים ג׳, כ״ה).', 'משה בעט צו זען דעם ״לבנון״ — דאָס בית המקדש וואָס מאַכט ווייס די עבירות פון אידן.', 'Moïse prie pour voir « le Liban » : selon Rachi, le Temple qui blanchit les fautes d’Israël.', 'Моше молится увидеть «Леванон» — по Раши, Храм, обеляющий грехи Израиля.', 'Moshé ruega contemplar «el Líbano»: según Rashi, el Templo que blanquea las faltas de Israel.'),
    action: { era: 'bayis_shlishi', cameraPreset: 'mount', sourceId: 'har_habayis', shittahKeys: [] },
  },
  eikev: {
    id: 'chumash_p_eikev',
    relevance: 'contextual',
    title: l6('Acacia Ark for the Second Tablets & Seven Species of Bikkurim', 'ארון עצי השטים ללוחות השניים ושבעת מיני הביכורים', 'ארון עצי שטים פאַר די צווייטע לוחות און שבעת המינים', 'Arche des Secondes Tables et sept espèces des Bikkourim', 'Ковчег для Вторых Скрижалей и семь плодов Бикурим', 'Arca de las Segundas Tablas y siete especies de Bikurim'),
    summary: l6('Devarim 10 recounts placing the Second Tablets inside the acacia Ark, alongside the Seven Species brought as Bikkurim to Jerusalem.', 'דברים י׳ מתאר הנחת הלוחות השניים בארון, ולצדו שבח ארץ שבעת המינים המובאים לביכורים.', 'דברים י׳ דערציילט וועגן ארון הברית און די שבעת המינים וואָס מען ברענגט פאַר ביכורים.', 'Deutéronome 10 rappelle les Secondes Tables placées dans l’Arche ainsi que les sept espèces des Bikkourim.', 'Дварим 10 рассказывает о помещении Вторых Скрижалей в Ковчег и семи плодах Бикурим.', 'Devarim 10 relata la colocación de las Segundas Tablas en el Arca y las siete especies de Bikurim.'),
    action: { era: 'mishkan', cameraPreset: 'ark', keliId: 'aron_habris', sourceId: 'aron_habris', shittahKeys: ['mishkanTwoAronos'] },
  },
  reeh: {
    id: 'chumash_p_reeh',
    relevance: 'related',
    title: l6('The Chosen Sanctuary & Three Pilgrimage Festivals', 'המקום אשר יבחר ה׳ ומצוות שלוש הרגלים', 'המקום אשר יבחר ה׳ און שלוש רגלים', 'Le Lieu choisi par Hachem et les trois pèlerinages', 'Избранное Место и три праздника паломничества', 'El Lugar elegido por Hashem y las tres peregrinaciones'),
    summary: l6('Re’eh establishes the exclusive sanctity of Jerusalem’s Temple Mount and the joyful pilgrimage festivals.', 'ראה מייחדת את קדושת הר הבית בירושלים ומצווה על השמחה בשלוש הרגלים.', 'ראה באַשטימט די איינציגע קדושה פון ירושלים און די שמחה פון שלוש רגלים.', 'Ré’é consacre l’unicité du Mont du Temple à Jérusalem et la joie des trois pèlerinages.', 'Рээ утверждает единственность Храмовой горы в Иерусалиме и радость паломнических праздников.', 'Reé consagra la exclusividad del Monte del Templo en Jerusalén y la alegría de las tres fiestas.'),
    action: { era: 'bayis_sheni', cameraPreset: 'court', eventId: 'shalosh_regalim', sourceId: 'shalosh_regalim_reiyah', shittahKeys: [] },
  },
  shoftim: {
    id: 'chumash_p_shoftim',
    relevance: 'related',
    title: l6('Sanhedrin of 71 in Lishkas HaGazis & The King’s Sefer Torah', 'סנהדרין גדולה בלשכת הגזית וספר התורה של המלך', 'סנהדרין אין לשכת הגזית און דעם מלכס ספר תורה', 'Grand Sanhédrin à la Lichkath HaGazith et Séfer Torah royal', 'Великий Сангедрин в Лишкат а-Газит и царский свиток Торы', 'Gran Sanedrín en Lishkat HaGazit y Sefer Torá real'),
    summary: l6('Shoftim establishes the supreme court in Lishkas HaGazis, bars planting trees on Har HaBayis, and guides Israel’s King and Kohanim.', 'שופטים מייסדת את הסנהדרין בלשכת הגזית, אוסרת נטיעת עץ במקדש ומדריכה את המלך והכהנים.', 'שופטים שטעלט איין די סנהדרין אין לשכת הגזית, פאַרווערט ביימער אויפן הר הבית און פירט דעם מלך.', 'Chofetim fonde le Sanhédrin de la Lichkath HaGazith, interdit les arbres près de l’Autel et guide le roi.', 'Шофтим учреждает Сангедрин в Лишкат а-Газит, запрещает деревья у Жертвенника и наставляет царя.', 'Shoftim funda el Sanedrín en Lishkat HaGazit, prohíbe árboles junto al Altar y guía al rey.'),
    action: { era: 'bayis_sheni', cameraPreset: 'chambers', storyId: 'sanhedrin_gazis', sourceId: 'sanhedrin_lineage_urim_rite', shittahKeys: ['gazisPartitionSeating'] },
  },
  ki_seitzei: {
    id: 'chumash_p_ki_seitzei',
    relevance: 'contextual',
    title: l6('Fulfilling Sanctuary Vows & Keeping the Camp Holy', 'בל תאחר בנדרי הקרבנות וקדושת המחנה', 'בל תאחר ביי נדרי קרבנות און קדושת המחנה', 'Accomplir les vœux au Temple et préserver la sainteté du camp', 'Исполнение обетов в Храме и святость стана', 'Cumplir los votos del Santuario y mantener santo el campamento'),
    summary: l6('Devarim 23:22–24 commands prompt fulfillment of pledged offerings within three festivals and bars disqualified vows from Hashem’s House.', 'דברים כ״ג מצווה על קיום נדרי הקרבנות בתוך שלוש רגלים ואיסור הבאת פסולי מזבח לבית ה׳.', 'דברים כ״ג באַפעלט צו ברענגען נדרי קרבנות אָן אָפּלייגן אין בית המקדש.', 'Deutéronome 23 ordonne d’accomplir promptement les offrandes promises et protège la sainteté de l’Autel.', 'Дварим 23 предписывает своевременно исполнять обеты в Храме и оберегать святость Жертвенника.', 'Devarim 23 ordena cumplir puntualmente las ofrendas prometidas y resguarda la santidad del Altar.'),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', sequenceId: 'korban_olah', stageId: 'olah_1_semichah', sourceId: 'korbanos_seder', shittahKeys: [] },
  },
  ki_savo: {
    id: 'chumash_p_ki_savo',
    relevance: 'related',
    title: l6('Bikkurim Procession & Unhewn Stone Altar', 'תהלוכת הביכורים, מקרא ביכורים ומזבח אבנים שלמות', 'עליית ביכורים און דער מזבח פון גאַנצע שטיינער', 'Cortège des Bikkourim et Autel de pierres intactes', 'Шествие Бикурим и Жертвенник из цельных камней', 'Procesión de Bikurim y Altar de piedras intactas'),
    summary: l6('Ki Savo opens with joyous Bikkurim ascending to the Azarah and commands erecting an unhewn-stone Altar upon entering the Land.', 'כי תבוא פותחת בשמחת הביכורים העולים לעזרה ובבניית מזבח אבנים שלמות בכניסה לארץ.', 'כי תבוא הייבט אָן מיט שמחת הביכורים אין עזרה און דעם מזבח פון שלמותדיגע שטיינער.', 'Ki Tavo s’ouvre sur la joie des Bikkourim montant à la Azara et l’Autel de pierres intactes.', 'Ки Таво открывается радостью Бикурим в Азаре и возведением Жертвенника из цельных камней.', 'Ki Tavó abre con la alegría de los Bikurim en la Azará y el Altar de piedras sin labrar.'),
    action: { era: 'bayis_sheni', cameraPreset: 'altar', eventId: 'shavuos', stepId: 'shavuos_mikra_bikkurim', storyId: 'agrippas_bikkurim', sourceId: 'azarah', shittahKeys: ['bikkurimBasketTiming'] },
  },
  nitzavim: {
    id: 'chumash_p_nitzavim',
    relevance: 'contextual',
    title: l6('Ingathering of Exiles & Return of the Shechinah', 'קיבוץ גלויות, תשובה והשבת השכינה לבית השלישי', 'קיבוץ גלויות און השראת השכינה אין דריטן בית המקדש', 'Rassemblement des exilés et retour de la Chékhina', 'Собирание изгнанников и возвращение Шхины в Третий Храм', 'Reunión de los exiliados y retorno de la Shejiná'),
    summary: l6('Devarim 30 promises that even from the farthest horizon Hashem will gather Israel back to the Land and the rebuilt Third Beis HaMikdash.', 'דברים ל׳ מבטיח כי מקצה השמים יקבצנו ה׳ וישיבנו לארץ ישראל ולבית המקדש השלישי.', 'דברים ל׳ זאָגט צו אַז ה׳ וועט אונדז צונויפקלייבן פון עק וועלט צום דריטן בית המקדש.', 'Deutéronome 30 promet le rassemblement d’Israël jusqu’au Troisième Temple reconstruit.', 'Дварим 30 обещает собирание Израиля с краёв земли к возрождённому Третьему Храму.', 'Devarim 30 promete reunir a Israel desde los confines del cielo hacia el Tercer Templo reconstruido.'),
    action: { era: 'bayis_shlishi', cameraPreset: 'mount', storyId: 'kibbutz_galuyos_birkas_kohanim', sourceId: 'har_habayis', shittahKeys: ['masterLayout'] },
  },
  vayeilech: {
    id: 'chumash_p_vayeilech',
    relevance: 'related',
    title: l6('Hakhel & Placing Moshe’s Sefer Torah Beside the Aron', 'מצוות הקהל והנחת ספר התורה מצד ארון הברית', 'מצוות הקהל און לייגן דעם ספר תורה לעבן ארון הברית', 'Hakhel et dépôt du Séfer Torah à côté de l’Arche', 'Акэль и помещение свитка Торы рядом с Ковчегом', 'Hakhel y colocación del Sefer Torá junto al Arca'),
    summary: l6('Vayeilech pairs the septennial Hakhel assembly in the Mikdash with placing Moshe’s scroll beside (or inside) the Aron HaBris.', 'וילך מאחדת את מעמד הקהל במקדש עם הנחת ספר התורה שכתב משה מצד ארון הברית.', 'וילך פאַרבינדט מעמד הקהל מיט משהס ספר תורה לעבן ארון הברית.', 'Vayélekh unit le rassemblement de Hakhel au dépôt du rouleau de Moïse auprès de l’Arche.', 'Ваелех объединяет собрание Акэль с помещением свитка Моше у Ковчега Завета.', 'Vaielej une la asamblea de Hakhel con la colocación del rollo de Moshé junto al Arca.'),
    action: { era: 'bayis_sheni', cameraPreset: 'court', eventId: 'hakhel', storyId: 'hakhel_king', sourceId: 'hakhel_bimah', shittahKeys: ['hakhelBimahLocation', 'seferTorahPosition'] },
  },
  haazinu: {
    id: 'chumash_p_haazinu',
    relevance: 'related',
    title: l6('Shiras Ha’azinu — Sung by the Levi’im Over Six Shabbos Musafim', 'שירת האזינו — שירת הלויים על הדוכן במוספי השבת (ראש השנה ל״א ע״א)', 'שירת האזינו — דאָס געזאַנג פון די לויים אום שבת ביים מוסף', 'Cantique Ha’azinou : chanté par les Léviim lors du Moussaf du Chabbath', 'Песнь Аазину: песнопение левитов на субботнем Мусафе', 'Cántico Haazinu: entonado por los Leviim en el Musaf de Shabat'),
    summary: l6('Rosh Hashanah 31a records that the Levi’im sang Ha’azinu in six weekly sections (HaZiv Lach) on the Duchan during every Shabbos Musaf.', 'ראש השנה ל״א ע״א מלמדת שהלויים שרו את שירת האזינו על הדוכן בשישה חלקים (הזי״ו ל״ך) במוספי השבת.', 'ראש השנה ל״א ע״א דערציילט אַז די לויים האָבן געזונגען האזינו אין זעקס טיילן ביים שבת־מוסף.', 'Roch Hachana 31a rapporte que les Léviim chantaient Ha’azinou en six sections lors du Moussaf du Chabbath.', 'Рош а-Шана 31а сообщает, что левиты пели Аазину шестью частями на Духане во время субботнего Мусафа.', 'Rosh Hashaná 31a relata que los Leviim cantaban Haazinu en seis secciones en el Musaf de Shabat.'),
    action: { era: 'bayis_sheni', cameraPreset: 'inner', keliId: 'chatzotzros_instruments', sourceId: 'leviim_choir', shittahKeys: ['ikkarShirahFocus'] },
  },
  vezos_haberachah: {
    id: 'chumash_p_vezos_haberachah',
    relevance: 'related',
    title: l6('Blessings of Levi & Binyamin — Eternal Sanctuary Service', 'ברכת לוי ובנימין — עבודת הקטורת והשראת השכינה במקדש', 'די ברכות פון לוי און בנימין — קטורת און שכינה אין בית המקדש', 'Bénédictions de Lévi et Benjamin : encens et présence divine', 'Благословения Леви и Биньямина: Кеторет и обитель Шхины', 'Bendiciones de Leví y Binyamín: Ketóret y morada de la Shejiná'),
    summary: l6('Moshe’s final blessings crown Levi with the Ketores and Altar service and Binyamin with the Shechinah dwelling between his shoulders.', 'ברכות משה האחרונות מכתירות את לוי בקטורת ועולה ואת בנימין בהשראת השכינה בין כתפיו.', 'משה רבינוס לעצטע ברכות קרוינען לוי מיטן קטורת און בנימין מיטן בית המקדש.', 'Les dernières bénédictions de Moïse couronnent Lévi par l’encens et Benjamin par la demeure de la Chékhina.', 'Прощальные благословения Моше венчают Леви служением Кеторет, а Биньямина — пребыванием Шхины.', 'Las bendiciones finales de Moshé coronan a Leví con el Ketóret y a Binyamín con la Shejiná.'),
    action: { era: 'bayis_shlishi', cameraPreset: 'ark', keliId: 'aron_habris', sourceId: 'even_hashtiyah', shittahKeys: ['evenHashtiyah'] },
  },
};

/**
 * First Aliyah number (1..7) where the second Parashah predominates in each combined double Parashah,
 * derived directly from the 7 Tikkun Korim / Hebcal verse spans in `CHUMASH_PARASHIYOS`.
 */
const DOUBLE_PARSHA_SECOND_HALF_START: Readonly<Record<DoubleParshaId, AliyahNumber>> = {
  vayakhel_pekudei: 4,      // A4 = 38:1–39:1 enters Pekudei (38:21); A5–7 are pure Pekudei
  tazria_metzora: 4,        // A4 = 13:55–14:20 is predominantly Metzora (14:1–20); A5–7 are pure Metzora
  acharei_mos_kedoshim: 4,  // A4 = 18:22–19:14 is predominantly Kedoshim (19:1–14); A5–7 are pure Kedoshim
  behar_bechukosai: 5,      // A4 = 25:39–26:9 is mostly Behar (19 vs 7 vv); A5–7 are pure Bechukosai
  chukas_balak: 5,          // A4 = 21:21–22:12 is mostly Chukas (15 vs 11 vv); A5–7 are pure Balak
  matos_masei: 4,           // A4 = 32:20–33:49 is predominantly Masei (49 vs 23 vv); A5–7 are pure Masei
  nitzavim_vayeilech: 4,    // A4 = 30:15–31:6 enters Vayeilech (31:1–6); A5–7 are pure Vayeilech
};

function resolveChumashHighlight(
  parshaKey: WeeklyParshaKey,
  aliyahStart: AliyahNumber,
  aliyahEnd: AliyahNumber,
  _festivalShabbos: FestivalShabbosId | null,
  citation: LocalizedText,
): DailyLearningHighlight {
  let bestRule: ChumashAliyahRule | null = null;
  for (const rule of CHUMASH_ALIYAH_RULES) {
    if (rule.parshaKey !== parshaKey) continue;
    let matchesRange = false;
    for (let a = aliyahStart; a <= aliyahEnd; a += 1) {
      if (rule.aliyos.includes(a as AliyahNumber)) {
        matchesRange = true;
        break;
      }
    }
    if (!matchesRange) continue;
    if (!bestRule || RELEVANCE_ORDER[rule.relevance] < RELEVANCE_ORDER[bestRule.relevance]) {
      bestRule = rule;
      if (bestRule.relevance === 'direct') break;
    }
  }
  if (bestRule) {
    return {
      id: bestRule.id,
      track: 'chumash',
      citation,
      title: bestRule.title,
      summary: bestRule.summary,
      relevance: bestRule.relevance,
      action: bestRule.action,
    };
  }
  const spec = CHUMASH_PARASHIYOS[parshaKey];
  const fallbackParsha: ParshaId = spec.parshaIds.length > 1
    && aliyahStart >= DOUBLE_PARSHA_SECOND_HALF_START[parshaKey as DoubleParshaId]
    ? spec.parshaIds[1]!
    : spec.parshaIds[0]!;
  const fallback = CHUMASH_PARASHAH_FALLBACKS[fallbackParsha];
  const suffix = aliyahStart === aliyahEnd ? `a${aliyahStart}` : `a${aliyahStart}_${aliyahEnd}`;
  return {
    id: `${fallback.id}_${suffix}`,
    track: 'chumash',
    citation,
    title: fallback.title,
    summary: fallback.summary,
    relevance: fallback.relevance,
    action: fallback.action,
  };
}
