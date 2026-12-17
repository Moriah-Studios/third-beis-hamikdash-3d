import type { Lang } from './i18n';

export type HalachicUnit = 'amah' | 'amah_5' | 'kaneh' | 'tefach' | 'etzba' | 'zeres' | 'meter';
export type Measure = number | { readonly v: number; readonly unit: HalachicUnit };
export type AmahStandardId = 'rav_chaim_naeh' | 'chazon_ish';

export const BASE_AMAH_METERS = 0.48;
export const SCALE_PIVOT_AMOS = [-124, 0, 0] as const;
export const SCALE_PIVOT_METERS = [-59.52, 0, 0] as const;

export const AMAH_STANDARDS = {
  rav_chaim_naeh: { meters: BASE_AMAH_METERS, label: { en: 'Rav Chaim Naeh (48 cm)', he: 'שיעור רבי חיים נאה (48 ס״מ)' } },
  chazon_ish: { meters: 0.576, label: { en: 'Chazon Ish (57.6 cm)', he: 'שיעור חזון איש (57.6 ס״מ)' } },
} as const satisfies Record<AmahStandardId, { meters: number; label: Record<Lang, string> }>;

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
const numberFormat = {
  en: new Intl.NumberFormat('en', { maximumFractionDigits: 2 }),
  he: new Intl.NumberFormat('he', { maximumFractionDigits: 2 }),
};

export function formatMeasure(
  amos: number,
  { displayUnit, amahStandard, lang }: { displayUnit: 'amos' | 'meters' | 'feet'; amahStandard: AmahStandardId; lang: Lang },
): string {
  if (!Number.isFinite(amos)) return '—';
  const meters = amos * AMAH_STANDARDS[amahStandard].meters;
  const value = displayUnit === 'amos' ? amos : displayUnit === 'meters' ? meters : meters * FEET_PER_METER;
  return `${numberFormat[lang].format(value)} ${DISPLAY_LABELS[displayUnit][lang]}`;
}
