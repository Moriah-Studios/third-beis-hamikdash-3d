/**
 * The Avodah of the day on a 24-hour solar clock of Jerusalem, `[0, 24)`.
 * Deterministic and free of the DOM. Used by the sky, the HUD and the stations of the Kohanim.
 *
 * Sources: Tamid 1–7; Shemos 30:7–8; Bamidbar 28:4; Vayikra 6:2; Middos 1:1–2;
 * Pesachim 58a; Zevachim 56a; Megillah 20b; Menachos 86b.
 */
import type { Activity } from './dimensions';
import type { TimeOfDay } from '../engine/scene';
import type { TempleEraId } from './eras';
import type { DailyAvodahSlotId } from './liveSchedule';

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

export function avodahWindowForHour(hour: number, sunsetHour?: number): AvodahWindowMeta {
  const h = normalizeSolarHour(hour);
  if (sunsetHour !== undefined && Number.isFinite(sunsetHour) && h >= sunsetHour) {
    return AVODAH_WINDOWS[AVODAH_WINDOWS.length - 1]!;
  }
  for (const window of AVODAH_WINDOWS) {
    if (window.id === 'night_watch') continue;
    if (h >= window.startHour && h < window.endHour) return window;
  }
  return AVODAH_WINDOWS[AVODAH_WINDOWS.length - 1]!;
}

export function isActivityActiveAtHour(activity: Activity, hour: number, sunsetHour?: number): boolean {
  return avodahWindowForHour(hour, sunsetHour).activities.includes(activity);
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

// ---------------------------------------------------------------------------
// The living Avodah of free roam
// ---------------------------------------------------------------------------

/**
 * A part of the day that has a living cast in `../builders/livingAvodah.ts`. The eleven slots of the live schedule,
 * and the lighting of the lamps at evening, which only free roam shows on its own. Shemos 30:8.
 */
export type AmbientAvodahSlotId = DailyAvodahSlotId | 'daily_evening_lamps';

export interface AmbientAvodahSlotMeta {
  id: AmbientAvodahSlotId;
  /** Inclusive start, in solar hours. The last slot starts at 19 and wraps past midnight to `endHour`. */
  startHour: number;
  /** Exclusive end, in solar hours. */
  endHour: number;
}

/**
 * Which living cast walks the courts at each hour of free roam. The morning window of `AVODAH_WINDOWS` is split in two:
 * first the lamb of the Tamid and its blood (Tamid 3–4), then the Ketores and the limbs (Tamid 5:4–6:3).
 */
export const AMBIENT_AVODAH_SLOTS: readonly AmbientAvodahSlotMeta[] = [
  { id: 'daily_morning_tamid_slaughter', startHour: 5.5, endHour: 7.25 },
  { id: 'daily_morning_ketores_eivarim', startHour: 7.25, endHour: 9 },
  { id: 'daily_midday_korbanos', startHour: 9, endHour: 14.5 },
  { id: 'daily_afternoon_tamid_menorah', startHour: 14.5, endHour: 17.25 },
  { id: 'daily_evening_lamps', startHour: 17.25, endHour: 19 },
  // The gates are shut, the Kohanim go round with torches and the fire of Beis HaMoked burns. Tamid 1:1, 1:3.
  // Free roam shows the night watch (it has its own hearth in the model); `daily_evening_neilah` mimes a fire that only the sequence player has.
  { id: 'daily_night_watch', startHour: 19, endHour: 5.5 },
];

/** The living cast of free roam at this hour (respecting seasonal sunset and Shabbos/Yom Tov guardrails). */
export function dailyAvodahSlotForHour(hour: number, sunsetHour?: number, holyDay = false): AmbientAvodahSlotId {
  const h = normalizeSolarHour(hour);
  if (sunsetHour !== undefined && Number.isFinite(sunsetHour) && h >= sunsetHour) {
    return 'daily_night_watch';
  }
  for (const slot of AMBIENT_AVODAH_SLOTS) {
    if (slot.startHour < slot.endHour && h >= slot.startHour && h < slot.endHour) {
      // Beitzah 19a / Shabbos 132b: no private Korban Yachid or Semichah on Shabbos or Yom Tov.
      if (holyDay && slot.id === 'daily_midday_korbanos') return 'daily_birkas_kohanim_shir';
      return slot.id;
    }
  }
  return 'daily_night_watch';
}

const RAMP_STATIONS = ['ramp-0', 'ramp-1', 'ramp-2', 'ramp-3'] as const;

/**
 * The men of the model (ids of `KOHANIM_STATIONS`, and their doubles in the earlier eras) who make way while the living
 * cast of a slot is shown, so that no two men stand in one place and no service is done twice.
 * - The ramp of an earlier era is too narrow for its own men and the cast, as in the sequence player (`MAKE_WAY`).
 *   The ramp of the Third House is wide enough for both.
 * - One Kohen offers the Ketores, the one whom the lot chose (Yoma 2:4, Tamid 6:3), so the Kohen of the model at the golden altar steps aside.
 * - The six living Kohanim on the Ulam steps replace the two static blessing stations (`blessing--1`, `blessing-1`) during Birkas Kohanim (Tamid 7:2).
 * - One Kohen lights the lamps at evening (Shemos 30:8), so the Kohen of the model at the Menorah steps aside.
 * - Before the Heichal doors open (daily_night_watch, daily_terumas_hadeshen, daily_maarachah_kiyor) and after lockup (daily_evening_neilah),
 *   the Sanctuary is locked and empty (Middos 1:1–2; Tamid 1:1–4, 3:6), so lights, bread, and gadol step aside.
 */
export function ambientSupersededStations(slot: AmbientAvodahSlotId, era: TempleEraId): readonly string[] {
  const earlier = era !== 'bayis_shlishi';
  const tent = era === 'mishkan' || era === 'shiloh' || era === 'givon';
  switch (slot) {
    case 'daily_night_watch':
    case 'daily_terumas_hadeshen':
      return ['lights', 'bread', 'gadol'];
    case 'daily_maarachah_kiyor':
      return tent ? ['lights', 'bread', 'gadol', 'watch-fire'] : ['lights', 'bread', 'gadol'];
    case 'daily_shema_ketores_payis':
      return era === 'bayis_sheni' ? ['north-1'] : [];
    case 'daily_morning_ketores_eivarim':
      return earlier ? ['gadol', ...RAMP_STATIONS] : ['gadol'];
    case 'daily_birkas_kohanim_shir':
      return ['blessing--1', 'blessing-1'];
    case 'daily_afternoon_tamid_menorah':
      return earlier ? RAMP_STATIONS : [];
    case 'daily_evening_neilah':
      return earlier
        ? ['lights', 'bread', 'gadol', ...RAMP_STATIONS, ...(tent ? ['watch-fire'] : [])]
        : ['lights', 'bread', 'gadol'];
    case 'daily_evening_lamps':
      return earlier ? ['lights', ...RAMP_STATIONS] : ['lights'];
    case 'daily_midday_korbanos':
      return earlier ? ['north-1'] : [];
    default:
      return [];
  }
}
