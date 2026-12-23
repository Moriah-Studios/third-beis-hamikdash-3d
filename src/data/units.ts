import { baseLang } from './i18n';
import type { BaseLang, Lang } from './i18n';

export type HalachicUnit = 'amah' | 'amah_5' | 'kaneh' | 'tefach' | 'etzba' | 'zeres' | 'meter';
export type Measure = number | { readonly v: number; readonly unit: HalachicUnit };
export type AmahStandardId = 'rav_chaim_naeh' | 'rav_moshe_54' | 'chazon_ish';

export const BASE_AMAH_METERS = 0.48;
export const SCALE_PIVOT_AMOS = [-124, 0, 0] as const;
export const SCALE_PIVOT_METERS = [-59.52, 0, 0] as const;
/** The Even HaShtiyah line: the one Temple x (in amos) that stays in place at every length of the amah. */
export const SACRED_POINT_X = SCALE_PIVOT_AMOS[0];

/**
 * Where a Temple point, in canonical amos, is drawn in the world, in metres.
 * `scale` is `temples.scale` (amah length / 48 cm); `main.ts` sets `temples.position.x = SACRED_POINT_X · AMAH · (1 − scale)`.
 * Exact inverse: `worldMetersToTempleAmos`.
 */
export function templeAmosToWorldMeters(x: number, y: number, z: number, scale = 1): [number, number, number] {
  const unit = BASE_AMAH_METERS * scale;
  return [BASE_AMAH_METERS * SACRED_POINT_X * (1 - scale) + x * unit, y * unit, z * unit];
}

/** A world point, in metres, in the canonical amos of the Temple drawn at `scale`. Inverse of `templeAmosToWorldMeters`. */
export function worldMetersToTempleAmos(wx: number, wy: number, wz: number, scale = 1): [number, number, number] {
  const unit = BASE_AMAH_METERS * scale;
  return [(wx - BASE_AMAH_METERS * SACRED_POINT_X * (1 - scale)) / unit, wy / unit, wz / unit];
}

/**
 * Convert a StoryScene camera glide waypoint into world metres.
 * Scenes staged in unscaled real-world terrain groups (`surveyedCamera: true`) stay pinned at `BASE_AMAH_METERS`
 * across all Amah standards (48 / 54 / 57.6 cm), matching `Staging.surveyed()`.
 */
export function storyGlideToWorldMeters(
  point: readonly [number, number, number],
  scale = 1,
  surveyedCamera = false,
): [number, number, number] {
  if (surveyedCamera) {
    return [point[0] * BASE_AMAH_METERS, point[1] * BASE_AMAH_METERS, point[2] * BASE_AMAH_METERS];
  }
  return templeAmosToWorldMeters(point[0], point[1], point[2], scale);
}

export const AMAH_STANDARDS = {
  rav_chaim_naeh: { meters: BASE_AMAH_METERS, label: { en: 'Rav Chaim Naeh (48 cm)', he: 'שיעור רבי חיים נאה (48 ס״מ)' } },
  rav_moshe_54: { meters: 0.54, label: { en: 'Rav Moshe Feinstein (54 cm)', he: 'שיעור הגר״מ פיינשטיין (54 ס״מ)' } },
  chazon_ish: { meters: 0.576, label: { en: 'Chazon Ish (57.6 cm)', he: 'שיעור חזון איש (57.6 ס״מ)' } },
} as const satisfies Record<AmahStandardId, { meters: number; label: Record<BaseLang, string> }>;

const UNIT_AMOS = {
  amah: 1,
  amah_5: 5 / 6, // Keilim 17:9–10
  kaneh: 6, // Yechezkel 40:5
  tefach: 1 / 6,
  etzba: 1 / 24,
  zeres: 1 / 2,
} as const satisfies Record<Exclude<HalachicUnit, 'meter'>, number>;

export function toCanonicalAmos(
  measure: Measure,
  amahMeters = BASE_AMAH_METERS,
  defaultUnit: HalachicUnit = 'amah',
): number {
  const value = typeof measure === 'number' ? measure : measure.v;
  const unit = typeof measure === 'number' ? defaultUnit : measure.unit;
  return unit === 'meter' ? value / amahMeters : value * UNIT_AMOS[unit];
}

const FEET_PER_METER = 1 / 0.3048;
const DISPLAY_LABELS = {
  amos: { en: 'amos', he: 'אמות' },
  meters: { en: 'm', he: 'מ׳' },
  feet: { en: 'ft', he: 'רגל' },
} as const;
const numberFormat: Record<Lang, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en', { maximumFractionDigits: 2 }),
  he: new Intl.NumberFormat('he', { maximumFractionDigits: 2 }),
  yi: new Intl.NumberFormat('yi', { maximumFractionDigits: 2 }),
  fr: new Intl.NumberFormat('fr', { maximumFractionDigits: 2 }),
  ru: new Intl.NumberFormat('ru', { maximumFractionDigits: 2 }),
  es: new Intl.NumberFormat('es', { maximumFractionDigits: 2 }),
};

export function formatMeasure(
  amos: number,
  { displayUnit, amahStandard, lang }: { displayUnit: 'amos' | 'meters' | 'feet'; amahStandard: AmahStandardId; lang: Lang },
): string {
  if (!Number.isFinite(amos)) return '—';
  const meters = amos * AMAH_STANDARDS[amahStandard].meters;
  const value = displayUnit === 'amos' ? amos : displayUnit === 'meters' ? meters : meters * FEET_PER_METER;
  return `${numberFormat[lang].format(value)} ${DISPLAY_LABELS[displayUnit][baseLang(lang)]}`;
}

export const HALACHIC_UNIT_RE = /(?:amos|amah|tefach|etzba|אמות|אמה|טפח|אצבע)/i;
export const HALACHIC_METRIC_RE = /(?<![A-Za-z\u0590-\u05FF\d.])([~≈]|כ־)?(\d+(?:\.\d+)?(?:\s*(?:×|על|–|-|\/|,)\s*\d+(?:\.\d+)?)*)(\s*)(cm|ס״מ|ס"מ|מ׳|מ'|m)(?![A-Za-z\u0590-\u05FF³²])/g;

function roundHalachicMetric(value: number, factor: number, unit: string): string {
  const scaled = value * factor;
  const isMeters = unit === 'm' || unit === 'מ׳' || unit === "מ'";
  if (!isMeters) {
    return String(Math.round(scaled * 10) / 10);
  }
  const precision = scaled < 1 ? 1000 : scaled < 10 ? 100 : 10;
  return String(Math.round(scaled * precision) / precision);
}

export interface FormatHalachicMetricOptions {
  /** Never rescale physical archaeological measurements. */
  readonly isArchaeology?: boolean;
  /** When true (e.g. mixed vessel cards), require a halachic unit cue (amos/amah/tefach/אמות/אמה/טפח). */
  readonly requireHalachicUnit?: boolean;
}

/**
 * Rescale halachic metric values inside prose/dimension strings and report whether any value changed.
 * Leaves `rav_chaim_naeh` (48 cm), archaeological entries, approximate physical dimensions (`~`/`≈`/`כ־`),
 * amah counts, and non-metric citations untouched.
 */
export function scaleHalachicMetric(
  text: string,
  amahStandard: AmahStandardId,
  options: FormatHalachicMetricOptions = {},
): { text: string; didScale: boolean } {
  const factor = AMAH_STANDARDS[amahStandard].meters / BASE_AMAH_METERS;
  if (factor === 1 || options.isArchaeology || (options.requireHalachicUnit && !HALACHIC_UNIT_RE.test(text))) {
    return { text, didScale: false };
  }
  let didScale = false;
  const scaled = text.replace(HALACHIC_METRIC_RE, (match, approx: string | undefined, nums: string, space: string, unit: string) => {
    if (approx) return match;
    didScale = true;
    const scaledNums = nums.replace(/\d+(?:\.\d+)?/g, (n) => roundHalachicMetric(Number(n), factor, unit));
    return `${scaledNums}${space}${unit}`;
  });
  return { text: scaled, didScale };
}

/**
 * Rescale halachic metric numbers (`m`, `cm`, `מ׳`, `מ'`, `ס״מ`, `ס"מ`) for the active amah standard.
 * Returns `text` unchanged for `rav_chaim_naeh` (48 cm) or archaeological measurements.
 */
export function formatHalachicMetric(
  text: string,
  amahStandard: AmahStandardId,
  options: FormatHalachicMetricOptions = {},
): string {
  return scaleHalachicMetric(text, amahStandard, options).text;
}
