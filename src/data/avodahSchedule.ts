/**
 * The Avodah of the day on a 24-hour solar clock of Jerusalem, `[0, 24)`.
 * Deterministic and free of the DOM. Used by the sky, the HUD and the stations of the Kohanim.
 *
 * Sources: Tamid 1–7; Shemos 30:7–8; Bamidbar 28:4; Vayikra 6:2; Middos 1:1–2;
 * Pesachim 58a; Zevachim 56a; Megillah 20b; Menachos 86b.
 */
import type { Activity } from './dimensions';
import type { TimeOfDay } from '../engine/scene';

export type AvodahWindowId = 'night_watch' | 'tamid_morning' | 'midday_korbanos' | 'tamid_afternoon' | 'evening_lamps';

export interface AvodahWindowMeta {
  id: AvodahWindowId;
  /** Inclusive start, in solar hours. The night window starts at 19 and wraps past midnight to `endHour`. */
  startHour: number;
  /** Exclusive end, in solar hours. */
  endHour: number;
  defaultHour: number;
  preset: TimeOfDay;
  isNight: boolean;
  en: { label: string; active: string };
  he: { label: string; active: string };
  source: string;
  /** Activities performed in this window. */
  activities: readonly Activity[];
}

export const AVODAH_WINDOWS: readonly AvodahWindowMeta[] = [
  {
    id: 'tamid_morning', startHour: 5.5, endHour: 9, defaultHour: 6.5, preset: 'tamid_morning', isNight: false,
    en: { label: 'Morning Tamid', active: 'Tamid • Ketores • Menorah • Birchas Kohanim • Shir' },
    he: { label: 'תמיד של שחר', active: 'תמיד • קטורת • מנורה • ברכת כהנים • שיר הלוויים' },
    source: 'Tamid 3–7 • Shemos 30:7',
    activities: ['altar_fire', 'ascending_ramp', 'kiyor_washing', 'carrying_mizrak', 'incense_offering', 'menorah_tending', 'birchas_kohanim', 'trumpet_blowing', 'levite_harp', 'gate_guard'],
  },
  {
    id: 'midday_korbanos', startHour: 9, endHour: 14.5, defaultHour: 12, preset: 'midday', isNight: false,
    en: { label: 'Midday Offerings', active: 'Korbanos • Mizbeach • Kiyor • Shulchan' },
    he: { label: 'קרבנות היום', active: 'נדרים ונדבות • מזבח • כיור • שולחן' },
    source: 'Pesachim 58a • Zevachim 56a',
    activities: ['altar_fire', 'ascending_ramp', 'kiyor_washing', 'carrying_mizrak', 'shulchan_service', 'gate_guard'],
  },
  {
    id: 'tamid_afternoon', startHour: 14.5, endHour: 17.25, defaultHour: 15.5, preset: 'tamid_afternoon', isNight: false,
    en: { label: 'Afternoon Tamid', active: 'Tamid HaArbayim • Ketores • Shir' },
    he: { label: 'תמיד של בין הערביים', active: 'תמיד • קטורת • שיר הלוויים' },
    source: 'Bamidbar 28:4 • Pesachim 58a • Tamid 7:3',
    activities: ['altar_fire', 'ascending_ramp', 'kiyor_washing', 'carrying_mizrak', 'incense_offering', 'trumpet_blowing', 'levite_harp', 'gate_guard'],
  },
  {
    id: 'evening_lamps', startHour: 17.25, endHour: 19, defaultHour: 18, preset: 'twilight', isNight: false,
    en: { label: 'Evening Lamps', active: 'Menorah Lighting • Altar Limbs • Gate Closing' },
    he: { label: 'הדלקת המנורה', active: 'הטבת והדלקת המנורה • אברים על המזבח • נעילת שערים' },
    source: 'Shemos 30:8 • Menachos 86b • Tamid 1:1',
    activities: ['menorah_tending', 'altar_fire', 'ascending_ramp', 'kiyor_washing', 'gate_guard'],
  },
  {
    id: 'night_watch', startHour: 19, endHour: 5.5, defaultHour: 21.5, preset: 'twilight', isNight: true,
    en: { label: 'Night Watch', active: '24 Guard Posts • Altar Embers All Night' },
    he: { label: 'משמרות הלילה', active: 'עשרים וארבעה מקומות שמירה • איברים ופדרים כל הלילה' },
    source: 'Vayikra 6:2 • Middos 1:1–2 • Megillah 20b',
    activities: ['gate_guard', 'altar_fire', 'ascending_ramp'],
  },
];

/** Wrap any number of hours into `[0, 24)`. Not a number gives 0. */
export function normalizeSolarHour(hour: number): number {
  if (!Number.isFinite(hour)) return 0;
  const wrapped = ((hour % 24) + 24) % 24;
  return wrapped >= 24 ? 0 : wrapped;
}

export function avodahWindowForHour(hour: number): AvodahWindowMeta {
  const h = normalizeSolarHour(hour);
  for (const window of AVODAH_WINDOWS) {
    if (window.id === 'night_watch') continue;
    if (h >= window.startHour && h < window.endHour) return window;
  }
  return AVODAH_WINDOWS[AVODAH_WINDOWS.length - 1]!;
}

export function isActivityActiveAtHour(activity: Activity, hour: number): boolean {
  return avodahWindowForHour(hour).activities.includes(activity);
}

const PRESET_HOURS: Record<TimeOfDay, number> = {
  tamid_morning: 6.5,
  midday: 12,
  tamid_afternoon: 15.5,
  twilight: 18.25,
};

export function hourForTimeOfDay(preset: TimeOfDay): number {
  return PRESET_HOURS[preset];
}

/** The nearest preset of the sky at or before this hour: the dark hours before dawn belong to `twilight`. */
export function timeOfDayForHour(hour: number): TimeOfDay {
  const h = normalizeSolarHour(hour);
  if (h < 5.5 || h >= 17.25) return 'twilight';
  if (h < 9) return 'tamid_morning';
  if (h < 14.5) return 'midday';
  return 'tamid_afternoon';
}

/** `"06:30"`. Rounds to the minute, and 23:59.5 and later is shown as 00:00. */
export function formatSolarHour(hour: number): string {
  const total = Math.round(normalizeSolarHour(hour) * 60) % 1440;
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
