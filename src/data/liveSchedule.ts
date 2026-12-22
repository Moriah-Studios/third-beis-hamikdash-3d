/**
 * The Hebrew date and the service of the Beis HaMikdash on Jerusalem time (`Asia/Jerusalem`).
 *
 * This file imports nothing. By default it evaluates wall-clock date/time in `Asia/Jerusalem`
 * and rolls the Hebrew day over at Jerusalem's real seasonal astronomical sunset
 * (31.778°N, 35.235°E), accounting for IST (UTC+2) and IDT (UTC+3) transitions.
 *
 * - Pass `{ timeZone: 'local' }` (or `'local'` to helper functions) only when a caller
 *   explicitly wants synthetic browser-local wall time.
 * - The hours of the schedule are a choice of this model. The sources give the order of the service,
 *   and only a few of its times.
 * - Festivals last the days that they are kept in the Mikdash: one day of Shavuos, and two of Rosh HaShanah.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type LiveTimeZone = 'Asia/Jerusalem' | 'local'

export interface JerusalemWallParts {
  readonly year: number
  /** 1..12 */
  readonly month: number
  /** 1..31 */
  readonly day: number
  /** 0..23 */
  readonly hour: number
  /** 0..59 */
  readonly minute: number
  /** 0..1439 */
  readonly minuteOfDay: number
}

export interface JerusalemSunMinutes {
  /** Minutes since local Jerusalem midnight (`0..1439`). */
  readonly sunrise: number
  /** Minutes since local Jerusalem midnight (`0..1439`). */
  readonly sunset: number
  /** Real `Asia/Jerusalem` UTC offset in minutes on that date (`120` IST, `180` IDT). */
  readonly offsetMinutes: number
}

export type LiveLightingPreset = 'tamid_morning' | 'midday' | 'tamid_afternoon' | 'twilight'

export type LiveLanguage = 'en' | 'he'

/** The same words in English and in Hebrew. The Hebrew never holds a Latin letter. */
export interface LiveText {
  en: string
  he: string
}

/** 0 is Sunday and 6 is Shabbos. */
export type HebrewDayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6

export interface HebrewDate {
  year: number
  /** Counted from Nissan = 1, so Tishrei is 7. In a leap year Adar I is 12 and Adar II is 13. */
  month: number
  day: number
  isLeapYear: boolean
  isShabbos: boolean
  /** True on the 30th and on the 1st of a month. False on 1 Tishrei, which is Rosh HaShanah. */
  isRoshChodesh: boolean
  dayOfWeek: HebrewDayOfWeek
  monthName: LiveText
  /** "5 Teves 5787" and "ה׳ בטבת תשפ״ז" (all 6 UI languages). */
  formatted: Record<'en' | 'he' | 'yi' | 'fr' | 'ru' | 'es', string>
}

export type DailyAvodahSlotId =
  | 'daily_night_watch'
  | 'daily_terumas_hadeshen'
  | 'daily_maarachah_kiyor'
  | 'daily_morning_tamid_slaughter'
  | 'daily_menorah_dishun'
  | 'daily_shema_ketores_payis'
  | 'daily_morning_ketores_eivarim'
  | 'daily_birkas_kohanim_shir'
  | 'daily_midday_korbanos'
  | 'daily_afternoon_tamid_menorah'
  | 'daily_evening_neilah'

export type LiveEventId =
  | 'pesach'
  | 'korban_haomer'
  | 'shavuos'
  | 'tu_bav_eitzim'
  | 'rosh_hashanah'
  | 'hakhel'
  | 'sukkos'
  | 'chanukah_kislev'
  | 'rosh_chodesh'
  | 'shabbos_lechem'
  | 'shalosh_regalim'
  | 'pesach_sheni'
  | 'shemini_atzeres'
  | 'maamad_taanis'
  | 'shekalim_lishkah'

/** Events that are only mentioned beside the main one, in `LiveMikdashMoment.also`. */
export type LiveRelatedEventId = LiveEventId | 'kiddush_hachodesh' | 'yovel'

/** A span of the local clock. Both ends are included. `end` is before `start` when it passes midnight. */
export interface LiveWindow {
  /** "20:00" */
  start: string
  /** "04:29" */
  end: string
  startMinute: number
  endMinute: number
}

export interface DailyAvodahSlot extends LiveWindow {
  id: DailyAvodahSlotId
  /** The light of the slot. In the daily service `LiveMikdashMoment.lighting` is this one. On Yom Kippur and at the events it follows the clock. */
  lighting: LiveLightingPreset
  title: LiveText
  description: LiveText
  source: LiveText
  /** The nearest of the eight stages of the `tamid` sequence, for a player without the eleven slots. */
  fallbackStageIndex: number
  fallbackStageId: string
}

export interface ShirShelYomEntry {
  dayOfWeek: HebrewDayOfWeek
  psalm: number
  /** The number of the psalm in Hebrew letters. */
  psalmHe: string
  day: LiveText
  title: LiveText
}

export interface LiveRelatedEvent {
  eventId: LiveRelatedEventId
  /** Null when no single stage fits the hour. */
  stageId: string | null
  title: LiveText
}

/** One text in each language of the app. */
export type LoaderText = Readonly<Record<'en' | 'he' | 'yi' | 'fr' | 'ru' | 'es', string>>

export type FeaturedFastStoryId = 'asarah_beteves' | 'shivah_asar_betammuz' | 'tishah_beav' | 'tzom_gedalyah'

export interface FeaturedStoryPromo {
  readonly storyId: FeaturedFastStoryId
  readonly group: 'arba_tzomos'
  /** 'today' on the fast day itself (respecting Shabbos postponement); 'upcoming' during the 2-day lead-in window. */
  readonly timing: 'today' | 'upcoming'
  readonly badge: LiveText
  readonly cta: LiveText
  /** The button on the opening screen shows before any language pack has loaded, so all six languages are here. */
  readonly loaderTitle: LoaderText
  readonly loaderSub: LoaderText
}

export type TrumpetBlastCategory =
  | 'weekday'
  | 'erev_shabbos'
  | 'musaf'
  | 'musaf_erev_shabbos'
  | 'sukkos_chol_hamoed'
  | 'sukkos_erev_shabbos'
  | 'erev_pesach'
  | 'erev_pesach_friday'
  | 'erev_pesach_shabbos'

export interface TrumpetBlastSegment {
  readonly id: string
  readonly count: number
  readonly label: LiveText
}

export interface DailyTrumpetSchedule {
  /** Total daily silver trumpet blasts (21–48 per Mishnah Sukkah 5:5 & Klei HaMikdash 7:5–6). */
  readonly total: number
  readonly category: TrumpetBlastCategory
  readonly label: LiveText
  readonly breakdown: readonly TrumpetBlastSegment[]
  readonly source: LiveText
  readonly note: LiveText | null
}

interface LiveMomentBase {
  hebrewDate: HebrewDate
  lighting: LiveLightingPreset
  /** The hours of the activity that is shown. */
  window: LiveWindow
  /** The festival or the service that the activity belongs to. */
  heading: LiveText
  /** What is happening now. */
  title: LiveText
  source: LiveText
  shirShelYom: ShirShelYomEntry
  /** Daily silver trumpet blast count (21–48) and breakdown (Klei HaMikdash 7:5–6; Sukkah 5:5). */
  trumpetSchedule: DailyTrumpetSchedule
  /** The names of the day: Shabbos, Rosh Chodesh and the festivals. Empty on an ordinary weekday. */
  observances: readonly LiveText[]
  /** Other events of the same hour, such as Shabbos during Chanukah. */
  also: readonly LiveRelatedEvent[]
  /** Where the sources limit or qualify what is shown. */
  notes: readonly LiveText[]
  /** A projection only. See `isYovelYear`. */
  isYovelYear: boolean
  /** Calendar-driven seasonal 3D story promotion for the four fast days (and 2-day lead-in, excluding Rosh Hashanah). */
  featuredStory: FeaturedStoryPromo | null
}

export interface LiveEventMoment extends LiveMomentBase {
  kind: 'event'
  eventId: LiveEventId
  stageId: string
}

export interface LiveYomKippurMoment extends LiveMomentBase {
  kind: 'sequence'
  sequenceId: 'yom_kippur'
  stageId: string
  stageIndex: number
}

export interface LiveTamidMoment extends LiveMomentBase {
  kind: 'sequence'
  sequenceId: 'tamid'
  dailySlotId: DailyAvodahSlotId
  description: LiveText
  /** The stage of the eight-stage `tamid` sequence that is nearest to the slot. */
  stageId: string
  stageIndex: number
}

export type LiveMikdashMoment = LiveEventMoment | LiveYomKippurMoment | LiveTamidMoment

// ---------------------------------------------------------------------------
// The fixed Hebrew calendar
// ---------------------------------------------------------------------------

const NISSAN = 1
const IYAR = 2
const SIVAN = 3
const TAMMUZ = 4
const AV = 5
const TISHREI = 7
const CHESHVAN = 8
const KISLEV = 9
const TEVES = 10
const ADAR = 12
const ADAR_II = 13

/** A day has 24 hours of 1080 chalakim. */
const CHALAKIM_PER_HOUR = 1080
const CHALAKIM_PER_DAY = 24 * CHALAKIM_PER_HOUR
/** A lunar month is 29 days, 12 hours and 793 chalakim. */
const MONTH_REMAINDER = 12 * CHALAKIM_PER_HOUR + 793
/** BaHaRaD, the Molad of Tishrei of year 1: Monday, 5 hours and 204 chalakim after the night began. */
const BAHARAD_CHALAKIM = 5 * CHALAKIM_PER_HOUR + 204

const MILLISECONDS_PER_DAY = 86_400_000
/** Hebrew day 1 is 1 Tishrei of year 1. Adding this gives the day counted from 1 January 1970. */
const HEBREW_TO_UNIX_DAY = -2_092_591

const modulo = (value: number, by: number): number => ((value % by) + by) % by

const isLeap = (year: number): boolean => modulo(7 * year + 1, 19) < 7

/**
 * The Hebrew day number of 1 Tishrei: the day of the Molad, moved by the four Dehiyos.
 * Day 0 is a Sunday, so the day number modulo 7 is the day of the week.
 */
export function roshHaShanah(year: number): number {
  const monthsBefore = Math.floor((235 * year - 234) / 19)
  const chalakim = BAHARAD_CHALAKIM + MONTH_REMAINDER * monthsBefore
  let day = 1 + 29 * monthsBefore + Math.floor(chalakim / CHALAKIM_PER_DAY)
  const time = chalakim % CHALAKIM_PER_DAY
  const weekday = day % 7

  const moladZaken = time >= 18 * CHALAKIM_PER_HOUR
  const gatarad = weekday === 2 && !isLeap(year) && time >= 9 * CHALAKIM_PER_HOUR + 204
  const betutakpat = weekday === 1 && isLeap(year - 1) && time >= 15 * CHALAKIM_PER_HOUR + 589
  if (moladZaken || gatarad || betutakpat) day += 1

  // Lo ADU Rosh: never on a Sunday, a Wednesday or a Friday.
  const moved = day % 7
  if (moved === 0 || moved === 3 || moved === 5) day += 1
  return day
}

/** 353, 354 or 355 days in an ordinary year, and 383, 384 or 385 in a leap year. */
const yearLength = (year: number): number => roshHaShanah(year + 1) - roshHaShanah(year)

function monthLength(year: number, month: number): number {
  // Only a Sheleimah year has 30 days in Cheshvan. Only a Chaserah year has 29 in Kislev.
  if (month === CHESHVAN) return yearLength(year) % 10 === 5 ? 30 : 29
  if (month === KISLEV) return yearLength(year) % 10 === 3 ? 29 : 30
  if (month === ADAR) return isLeap(year) ? 30 : 29
  if (month === ADAR_II) return 29
  if (month < TISHREI) return month % 2 === 1 ? 30 : 29
  return month === TEVES ? 29 : 30 // Tishrei and Shevat have 30.
}

const MONTH_NAMES: readonly LiveText[] = [
  { en: 'Nissan', he: 'ניסן' },
  { en: 'Iyar', he: 'אייר' },
  { en: 'Sivan', he: 'סיון' },
  { en: 'Tammuz', he: 'תמוז' },
  { en: 'Av', he: 'אב' },
  { en: 'Elul', he: 'אלול' },
  { en: 'Tishrei', he: 'תשרי' },
  { en: 'Cheshvan', he: 'חשוון' },
  { en: 'Kislev', he: 'כסלו' },
  { en: 'Teves', he: 'טבת' },
  { en: 'Shevat', he: 'שבט' },
  { en: 'Adar', he: 'אדר' },
  { en: 'Adar II', he: 'אדר ב׳' },
]
const ADAR_I_NAME: LiveText = { en: 'Adar I', he: 'אדר א׳' }

const nameOfMonth = (month: number, leapYear: boolean): LiveText =>
  month === ADAR && leapYear ? ADAR_I_NAME : MONTH_NAMES[month - 1]!

const GEMATRIA: readonly (readonly [number, string])[] = [
  [400, 'ת'], [300, 'ש'], [200, 'ר'], [100, 'ק'], [90, 'צ'], [80, 'פ'], [70, 'ע'], [60, 'ס'], [50, 'נ'],
  [40, 'מ'], [30, 'ל'], [20, 'כ'], [10, 'י'], [9, 'ט'], [8, 'ח'], [7, 'ז'], [6, 'ו'], [5, 'ה'], [4, 'ד'],
  [3, 'ג'], [2, 'ב'], [1, 'א'],
]

/** A number from 1 to 999 in Hebrew letters, with a geresh or gershayim. */
function gematria(value: number): string {
  let rest = value
  let letters = ''
  while (rest > 0) {
    // 15 and 16 are written 9 + 6 and 9 + 7.
    if (rest === 15 || rest === 16) {
      letters += rest === 15 ? 'טו' : 'טז'
      break
    }
    const [amount, letter] = GEMATRIA.find(([candidate]) => candidate <= rest)!
    letters += letter
    rest -= amount
  }
  return letters.length === 1 ? `${letters}׳` : `${letters.slice(0, -1)}״${letters.slice(-1)}`
}

/** The thousands are left out, as is usual: 5787 is תשפ״ז. A round thousand is written in words. */
const yearInHebrew = (year: number): string =>
  year % 1000 === 0 ? `${gematria(year / 1000)} אלפים` : gematria(year % 1000)

const EXTRA_MONTH_NAMES: Readonly<Record<'yi' | 'fr' | 'ru' | 'es', readonly string[]>> = {
  yi: ['ניסן', 'אייר', 'סיון', 'תמוז', 'אב', 'אלול', 'תשרי', 'חשוון', 'כסלו', 'טבת', 'שבט', 'אדר', 'אדר ב׳'],
  fr: ['Nissane', 'Iyar', 'Sivane', 'Tamouz', 'Av', 'Éloul', 'Tichri', '’Hechvane', 'Kislev', 'Téveth', 'Chevat', 'Adar', 'Adar II'],
  ru: ['Нисан', 'Ияр', 'Сиван', 'Тамуз', 'Ав', 'Элул', 'Тишрей', 'Хешван', 'Кислев', 'Тевет', 'Шват', 'Адар', 'Адар II'],
  es: ['Nisán', 'Iyar', 'Siván', 'Tamuz', 'Av', 'Elul', 'Tishrei', 'Jeshván', 'Kislev', 'Tevet', 'Shevat', 'Adar', 'Adar II'],
}
const EXTRA_ADAR_I: Readonly<Record<'yi' | 'fr' | 'ru' | 'es', string>> = {
  yi: 'אדר א׳',
  fr: 'Adar I',
  ru: 'Адар I',
  es: 'Adar I',
}

export function formatHebrewDate(
  hd: Pick<HebrewDate, 'year' | 'month' | 'day' | 'isLeapYear'>,
  lang: LiveLanguage | 'yi' | 'fr' | 'ru' | 'es',
): string {
  const month = nameOfMonth(hd.month, hd.isLeapYear)
  if (lang === 'he' || lang === 'yi') {
    const mName = lang === 'yi'
      ? (hd.month === ADAR && hd.isLeapYear ? EXTRA_ADAR_I.yi : EXTRA_MONTH_NAMES.yi[hd.month - 1]!)
      : month.he
    return `${gematria(hd.day)} ב${mName} ${yearInHebrew(hd.year)}`
  }
  if (lang === 'fr' || lang === 'ru' || lang === 'es') {
    const mName = hd.month === ADAR && hd.isLeapYear ? EXTRA_ADAR_I[lang] : EXTRA_MONTH_NAMES[lang][hd.month - 1]!
    return `${hd.day} ${mName} ${hd.year}`
  }
  return `${hd.day} ${month.en} ${hd.year}`
}

/** Jerusalem coordinates (Har HaBayis) and IANA timezone. */
export const JERUSALEM_TZ = 'Asia/Jerusalem'
export const JERUSALEM_LAT = 31.778
export const JERUSALEM_LON = 35.235

/** Fallback sunset minute used only when `timeZone: 'local'` is explicitly requested. */
const SUNSET_MINUTE = 18 * 60

const formatMinute = (minute: number): string => {
  const clamped = ((Math.round(minute) % 1440) + 1440) % 1440
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`
}

let jerusalemFormatter: Intl.DateTimeFormat | null | undefined

function getJerusalemFormatter(): Intl.DateTimeFormat | null {
  if (jerusalemFormatter !== undefined) return jerusalemFormatter
  try {
    jerusalemFormatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: JERUSALEM_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
  } catch {
    jerusalemFormatter = null
  }
  return jerusalemFormatter
}

let cachedWallSec = Number.NaN
let cachedWallParts: JerusalemWallParts | null = null

/** Wall-clock date and time components in `Asia/Jerusalem` for any instant `Date`. */
export function jerusalemWallParts(date: Date): JerusalemWallParts {
  const ms = date.getTime()
  if (Number.isNaN(ms)) throw new RangeError('jerusalemWallParts needs a valid date')
  const sec = Math.floor(ms / 1000)
  if (sec === cachedWallSec && cachedWallParts) return cachedWallParts
  const fmt = getJerusalemFormatter()
  let result: JerusalemWallParts
  if (fmt) {
    const parts = fmt.formatToParts(date)
    const get = (type: Intl.DateTimeFormatPartTypes): number =>
      Number(parts.find(p => p.type === type)?.value ?? 0)
    const year = get('year')
    const month = get('month')
    const day = get('day')
    const rawHour = get('hour')
    const hour = rawHour === 24 ? 0 : rawHour
    const minute = get('minute')
    result = { year, month, day, hour, minute, minuteOfDay: hour * 60 + minute }
  } else {
    // Safe UTC+2 fallback if Intl timezone data is unavailable.
    const shifted = new Date(ms + 120 * 60_000)
    const hour = shifted.getUTCHours()
    const minute = shifted.getUTCMinutes()
    result = {
      year: shifted.getUTCFullYear(),
      month: shifted.getUTCMonth() + 1,
      day: shifted.getUTCDate(),
      hour,
      minute,
      minuteOfDay: hour * 60 + minute,
    }
  }
  cachedWallSec = sec
  cachedWallParts = result
  return result
}

function wallPartsFor(date: Date, timeZone: LiveTimeZone = JERUSALEM_TZ): JerusalemWallParts {
  if (timeZone === 'local') {
    const hour = date.getHours()
    const minute = date.getMinutes()
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      hour,
      minute,
      minuteOfDay: hour * 60 + minute,
    }
  }
  return jerusalemWallParts(date)
}

/** Real UTC offset (in minutes) of `Asia/Jerusalem` on a given Gregorian date (120 IST / 180 IDT). */
export function jerusalemOffsetMinutes(year: number, month: number, day: number): number {
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0))
  const w = jerusalemWallParts(utcNoon)
  const wallAsUtcMs = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, 0)
  return Math.round((wallAsUtcMs - utcNoon.getTime()) / 60_000)
}

/**
 * Astronomical sunrise (Netz) and sunset (Shkiah) in `Asia/Jerusalem` local minutes (`0..1439`)
 * for Har HaBayis (31.778°N, 35.235°E), using NOAA solar position equations.
 */
export function jerusalemSunMinutes(year: number, month: number, day: number): JerusalemSunMinutes {
  const isGregorianLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  const daysInYear = isGregorianLeap ? 366 : 365
  const startOfYear = Date.UTC(year, 0, 1)
  const current = Date.UTC(year, month - 1, day)
  const doy = Math.floor((current - startOfYear) / MILLISECONDS_PER_DAY) + 1

  // Fractional year in radians at solar noon.
  const gamma = ((2 * Math.PI) / daysInYear) * (doy - 1)
  const eqtime = 229.18 * (
    0.000075
    + 0.001868 * Math.cos(gamma)
    - 0.032077 * Math.sin(gamma)
    - 0.014615 * Math.cos(2 * gamma)
    - 0.040849 * Math.sin(2 * gamma)
  )
  const decl = 0.006918
    - 0.399912 * Math.cos(gamma)
    + 0.070257 * Math.sin(gamma)
    - 0.006758 * Math.cos(2 * gamma)
    + 0.000907 * Math.sin(2 * gamma)
    - 0.002697 * Math.cos(3 * gamma)
    + 0.00148 * Math.sin(3 * gamma)

  const latRad = (JERUSALEM_LAT * Math.PI) / 180
  const zenithRad = (90.833 * Math.PI) / 180
  const cosHa = Math.max(-1, Math.min(1, Math.cos(zenithRad) / (Math.cos(latRad) * Math.cos(decl)) - Math.tan(latRad) * Math.tan(decl)))
  const haDeg = (Math.acos(cosHa) * 180) / Math.PI

  const sunriseUtc = 720 - 4 * (JERUSALEM_LON + haDeg) - eqtime
  const sunsetUtc = 720 - 4 * (JERUSALEM_LON - haDeg) - eqtime
  const offsetMinutes = jerusalemOffsetMinutes(year, month, day)

  return {
    sunrise: Math.round(sunriseUtc + offsetMinutes),
    sunset: Math.round(sunsetUtc + offsetMinutes),
    offsetMinutes,
  }
}

/**
 * The integer Hebrew day number of a moment (1 = 1 Tishrei of year 1; `day % 7` is weekday, 0 = Sunday .. 6 = Shabbos).
 * Defaults to `Asia/Jerusalem` wall time and rolls over at real seasonal Jerusalem sunset, unless `rollOverAtSunset` is false.
 */
export function dateToHebrewDay(
  date: Date,
  rollOverAtSunset = true,
  timeZone: LiveTimeZone = JERUSALEM_TZ,
): number {
  if (Number.isNaN(date.getTime())) throw new RangeError('gregorianToHebrew needs a valid date')

  const wall = wallPartsFor(date, timeZone)
  const calendarDay = Date.UTC(wall.year, wall.month - 1, wall.day)
  let hebrewDay = calendarDay / MILLISECONDS_PER_DAY - HEBREW_TO_UNIX_DAY
  const sunsetMinute = timeZone === 'local'
    ? SUNSET_MINUTE
    : jerusalemSunMinutes(wall.year, wall.month, wall.day).sunset
  if (rollOverAtSunset && wall.minuteOfDay >= sunsetMinute) hebrewDay += 1
  if (hebrewDay < 1) throw new RangeError('The date is before the first Hebrew year')
  return hebrewDay
}

/** Converts an integer Hebrew day number (`>= 1`) into its daytime Gregorian calendar date (`YYYY-MM-DD`). */
export function hebrewDayToGregorianParts(hebrewDay: number): {
  readonly year: number
  readonly month: number
  readonly day: number
  readonly iso: string
} {
  if (!Number.isInteger(hebrewDay) || hebrewDay < 1) throw new RangeError('The date is before the first Hebrew year')
  const utc = new Date((hebrewDay + HEBREW_TO_UNIX_DAY) * MILLISECONDS_PER_DAY)
  const year = utc.getUTCFullYear()
  const month = utc.getUTCMonth() + 1
  const day = utc.getUTCDate()
  const iso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  return { year, month, day, iso }
}

/** Converts an integer Hebrew day number (`>= 1`) into a structured `HebrewDate`. */
export function hebrewDayToDate(hebrewDay: number): HebrewDate {
  if (!Number.isInteger(hebrewDay) || hebrewDay < 1) throw new RangeError('The date is before the first Hebrew year')

  let year = Math.max(1, Math.floor(hebrewDay / 365.2468))
  while (roshHaShanah(year + 1) <= hebrewDay) year += 1
  while (roshHaShanah(year) > hebrewDay) year -= 1

  const leapYear = isLeap(year)
  let month = TISHREI
  let day = hebrewDay - roshHaShanah(year) + 1
  for (let length = monthLength(year, month); day > length; length = monthLength(year, month)) {
    day -= length
    month = month === (leapYear ? ADAR_II : ADAR) ? NISSAN : month + 1
  }

  const dayOfWeek = (hebrewDay % 7) as HebrewDayOfWeek
  const parts = { year, month, day, isLeapYear: leapYear }
  return {
    ...parts,
    isShabbos: dayOfWeek === 6,
    isRoshChodesh: day === 30 || (day === 1 && month !== TISHREI),
    dayOfWeek,
    monthName: nameOfMonth(month, leapYear),
    formatted: {
      en: formatHebrewDate(parts, 'en'),
      he: formatHebrewDate(parts, 'he'),
      yi: formatHebrewDate(parts, 'yi'),
      fr: formatHebrewDate(parts, 'fr'),
      ru: formatHebrewDate(parts, 'ru'),
      es: formatHebrewDate(parts, 'es'),
    },
  }
}

/**
 * The Hebrew date of a moment, defaulting to `Asia/Jerusalem` wall time and real seasonal sunset rollover.
 */
export function gregorianToHebrew(
  date: Date,
  rollOverAtSunset = true,
  timeZone: LiveTimeZone = JERUSALEM_TZ,
): HebrewDate {
  return hebrewDayToDate(dateToHebrewDay(date, rollOverAtSunset, timeZone))
}

/** Shemittah falls in 5782 and 5789, so the year after it leaves 1 when divided by 7. */
const isYearAfterShemittah = (year: number): boolean => year % 7 === 1

/**
 * A projection, not a ruling. Yovel is not kept today, and its count is disputed.
 * This takes the view that the fiftieth year is also the first of the next cycle, and so counts 49
 * years. It joins that to the Shemittah years kept today: 5782 is 118 × 49, so 5783 is marked.
 */
export const isYovelYear = (year: number): boolean => year % 49 === 1

// ---------------------------------------------------------------------------
// The clock
// ---------------------------------------------------------------------------

function toMinute(time: string): number {
  const [hour, minute] = time.split(':')
  return Number(hour) * 60 + Number(minute)
}

const span = (start: string, end: string): LiveWindow =>
  ({ start, end, startMinute: toMinute(start), endMinute: toMinute(end) })

const contains = ({ startMinute, endMinute }: LiveWindow, minute: number): boolean =>
  startMinute <= endMinute
    ? minute >= startMinute && minute <= endMinute
    : minute >= startMinute || minute <= endMinute

function lightingAt(minute: number, sun?: Pick<JerusalemSunMinutes, 'sunrise' | 'sunset'>): LiveLightingPreset {
  const sunset = sun?.sunset ?? SUNSET_MINUTE
  const alos = sun ? Math.min(toMinute('04:30'), sun.sunrise - 72) : toMinute('04:30')
  if (minute < alos || minute >= sunset) return 'twilight'
  if (minute < toMinute('09:30')) return 'tamid_morning'
  return minute < toMinute('14:30') ? 'midday' : 'tamid_afternoon'
}

/** The light for the Jerusalem hour of a date (with real seasonal sunrise/sunset). */
export function getLiveLighting(date: Date = new Date(), timeZone: LiveTimeZone = JERUSALEM_TZ): LiveLightingPreset {
  const wall = wallPartsFor(date, timeZone)
  const sun = timeZone === 'local' ? undefined : jerusalemSunMinutes(wall.year, wall.month, wall.day)
  return lightingAt(wall.minuteOfDay, sun)
}

const text = (en: string, he: string): LiveText => ({ en, he })

interface FastDay {
  id: 'asarah_beteves' | 'shivah_asar_betammuz' | 'tishah_beav' | 'tzom_gedalyah'
  title: LiveText
  note: LiveText
  source: LiveText
  postponed: boolean
}

const FAST_DAYS = [
  {
    id: 'asarah_beteves', month: TEVES, day: 10,
    title: text('Asarah BeTeves', 'עשרה בטבת'),
    history: text('The king of Bavel laid siege to Jerusalem.', 'מלך בבל הטיל מצור על ירושלים.'),
  },
  {
    id: 'shivah_asar_betammuz', month: TAMMUZ, day: 17,
    title: text('Shivah Asar BeTammuz', 'שבעה עשר בתמוז'),
    history: text('We recall five calamities, including the breach of Jerusalem’s wall and the loss of the Tamid.',
      'אנו זוכרים חמש פורענויות, ובהן הבקעת חומת ירושלים וביטול התמיד.'),
  },
  {
    id: 'tishah_beav', month: AV, day: 9,
    title: text('Tishah BeAv', 'תשעה באב'),
    history: text('We mourn the destruction of both Batei Mikdash.', 'אנו מתאבלים על חורבן הבית הראשון והבית השני.'),
  },
  {
    id: 'tzom_gedalyah', month: TISHREI, day: 3,
    title: text('Tzom Gedalyah', 'צום גדליה'),
    history: text('We remember Gedalyah ben Achikam and the remnant of Yehudah scattered after his murder.',
      'אנו זוכרים את גדליה בן אחיקם ואת שארית יהודה שהתפזרה לאחר הירצחו.'),
  },
] as const

/** Calendar observance, independent of the hours of fasting and the daily Avodah. */
export function fastDayForDate({ month, day, isShabbos, dayOfWeek }: HebrewDate): FastDay | null {
  const fast = FAST_DAYS.find(f => f.month === month && (
    // In the fixed calendar 10 Teves can fall on Friday but never on Shabbos.
    f.month === TEVES ? day === f.day : (day === f.day && !isShabbos) || (day === f.day + 1 && dayOfWeek === 0)
  ))
  if (!fast) return null
  const postponed = day !== fast.day
  const { id, title, history } = fast
  return {
    id, title, postponed,
    source: text('Zecharyah 8:19 · Rambam, Hilchos Ta’aniyos 5:1–5, 19', 'זכריה ח׳, י״ט · רמב״ם הלכות תעניות ה׳, א׳–ה׳, י״ט'),
    note: text(
      `${title.en}${postponed ? ' (postponed from Shabbos)' : ''} · ${history.en} When the Beis HaMikdash stands in peace, the daily Tamid is offered and the fast becomes a day of joy and gladness (Zecharyah 8:19).`,
      `${title.he}${postponed ? ' (נדחה משבת)' : ''} · ${history.he} כשבית המקדש עומד ויש שלום, מקריבים את קרבן התמיד בכל יום והצום נהפך לששון ולשמחה (זכריה ח׳, י״ט).`,
    ),
  }
}

const FEATURED_STORY_COPY: Readonly<Record<FeaturedFastStoryId, Readonly<Record<'upcoming' | 'today', Omit<FeaturedStoryPromo, 'storyId' | 'group' | 'timing'>>>>> = {
  asarah_beteves: {
    upcoming: {
      badge: text('10 Teves', 'עשרה בטבת'),
      cta: text('10 Teves · Siege of Jerusalem 3D →', 'עשרה בטבת · צפו בסיפור בתלת־ממד ←'),
      loaderTitle: {
        en: 'Watch 10 Teves: The Siege of Jerusalem (3D)',
        he: 'צפו בעשרה בטבת: המצור על ירושלים',
        yi: 'זעט עשרה בטבת: דער מצור אויף ירושלים',
        fr: 'À voir pour le 10 Téveth : le siège de Jérusalem (3D)',
        ru: '10 Тевета: осада Иерусалима (3D)',
        es: 'Vea el 10 de Tevet: el sitio de Jerusalén (3D)',
      },
      loaderSub: {
        en: 'Animated 3D story · Bayis Rishon to Bayis Shlishi',
        he: 'סיפור מונפש בתלת־ממד · מבית ראשון לבית שלישי',
        yi: 'אַן אַנימירטער סיפור · פון בית ראשון ביז בית שלישי',
        fr: 'Récit animé en 3D · de Bayith Richon à Bayith Chlichi',
        ru: 'Анимированный 3D-сюжет · от Бейт Ришон до Бейт Шлиши',
        es: 'Relato animado en 3D · de Bayit Rishón a Bayit Shlishí',
      },
    },
    today: {
      badge: text('Today · 10 Teves', 'היום · עשרה בטבת'),
      cta: text('Today: 10 Teves · Watch 3D Story →', 'היום עשרה בטבת · צפו בסיפור בתלת־ממד ←'),
      loaderTitle: {
        en: 'Today: 10 Teves · The Siege of Jerusalem (3D)',
        he: 'היום עשרה בטבת: המצור על ירושלים',
        yi: 'היינט עשרה בטבת: דער מצור אויף ירושלים',
        fr: 'Aujourd’hui 10 Téveth : le siège de Jérusalem (3D)',
        ru: 'Сегодня 10 Тевета: осада Иерусалима (3D)',
        es: 'Hoy, 10 de Tevet: el sitio de Jerusalén (3D)',
      },
      loaderSub: {
        en: 'The siege of Jerusalem & Zecharyah’s promise',
        he: 'המצור על ירושלים והבטחת זכריה',
        yi: 'דער מצור אויף ירושלים און די הבטחה פון זכריה',
        fr: 'Le siège de Jérusalem et la promesse de Zekharia',
        ru: 'Осада Иерусалима и обещание Зхарьи',
        es: 'El sitio de Jerusalén y la promesa de Zejariá',
      },
    },
  },
  shivah_asar_betammuz: {
    upcoming: {
      badge: text('17 Tammuz', 'י״ז בתמוז'),
      cta: text('17 Tammuz · Breach of the Wall 3D →', 'י״ז בתמוז · צפו בסיפור בתלת־ממד ←'),
      loaderTitle: {
        en: 'Watch 17 Tammuz: The Walls Breached (3D)',
        he: 'צפו בי״ז בתמוז: הבקעת החומה',
        yi: 'זעט שבעה עשר בתמוז: די חומה ווערט דורכגעבראָכן',
        fr: 'À voir pour le 17 Tammouz : la brèche dans la muraille (3D)',
        ru: '17 Тамуза: пролом стены (3D)',
        es: 'Vea el 17 de Tamuz: la brecha en la muralla (3D)',
      },
      loaderSub: {
        en: 'Animated 3D story · From the Luchos to the Tamid',
        he: 'סיפור מונפש בתלת־ממד · מן הלוחות עד התמיד',
        yi: 'אַן אַנימירטער סיפור · פון די לוחות ביזן תמיד',
        fr: 'Récit animé en 3D · des Lou’hoth au Tamid',
        ru: 'Анимированный 3D-сюжет · от Лухот до Тамида',
        es: 'Relato animado en 3D · de las Lujot al Tamid',
      },
    },
    today: {
      badge: text('Today · 17 Tammuz', 'היום · י״ז בתמוז'),
      cta: text('Today: 17 Tammuz · Watch 3D Story →', 'היום י״ז בתמוז · צפו בסיפור בתלת־ממד ←'),
      loaderTitle: {
        en: 'Today: 17 Tammuz · The Walls Breached (3D)',
        he: 'היום י״ז בתמוז: הבקעת החומה',
        yi: 'היינט שבעה עשר בתמוז: די חומה ווערט דורכגעבראָכן',
        fr: 'Aujourd’hui 17 Tammouz : la brèche dans la muraille (3D)',
        ru: 'Сегодня 17 Тамуза: пролом стены (3D)',
        es: 'Hoy, 17 de Tamuz: la brecha en la muralla (3D)',
      },
      loaderSub: {
        en: 'Five calamities & Zecharyah’s promise of joy',
        he: 'חמש הפורענויות והבטחת זכריה לששון',
        yi: 'פינף צרות און די הבטחה פון זכריה אויף ששון',
        fr: 'Cinq calamités et la promesse de joie de Zekharia',
        ru: 'Пять бедствий и обещание радости у Зхарьи',
        es: 'Cinco calamidades y la promesa de alegría de Zejariá',
      },
    },
  },
  tishah_beav: {
    upcoming: {
      badge: text('Tishah BeAv', 'תשעה באב'),
      cta: text('Tishah BeAv · Remember the Mikdash 3D →', 'תשעה באב · צפו בסיפור בתלת־ממד ←'),
      loaderTitle: {
        en: 'Watch Tishah BeAv: Remembering the Mikdash (3D)',
        he: 'צפו בתשעה באב: זכר לחורבן המקדש',
        yi: 'זעט תשעה באב: אַ זכר צום בית המקדש',
        fr: 'À voir pour Ticha BeAv : le souvenir du Mikdach (3D)',
        ru: 'Тиша бе-Ав: память о Микдаше (3D)',
        es: 'Vea Tishá BeAv: el recuerdo del Mikdash (3D)',
      },
      loaderSub: {
        en: 'Animated 3D story · Both Batei Mikdash & rebuilding',
        he: 'סיפור מונפש בתלת־ממד · החורבן והבניין לעתיד',
        yi: 'אַן אַנימירטער סיפור · ביידע חורבנות און דער בנין לעתיד',
        fr: 'Récit animé en 3D · les deux Batei Mikdach et la reconstruction',
        ru: 'Анимированный 3D-сюжет · оба Храма и восстановление',
        es: 'Relato animado en 3D · ambos Batei Mikdash y la reconstrucción',
      },
    },
    today: {
      badge: text('Today · Tishah BeAv', 'היום · תשעה באב'),
      cta: text('Today: Tishah BeAv · Watch 3D Story →', 'היום תשעה באב · צפו בסיפור בתלת־ממד ←'),
      loaderTitle: {
        en: 'Today: Tishah BeAv · Remembering the Mikdash (3D)',
        he: 'היום תשעה באב: זכר לחורבן המקדש',
        yi: 'היינט תשעה באב: אַ זכר צום בית המקדש',
        fr: 'Aujourd’hui Ticha BeAv : le souvenir du Mikdach (3D)',
        ru: 'Сегодня Тиша бе-Ав: память о Микдаше (3D)',
        es: 'Hoy, Tishá BeAv: el recuerdo del Mikdash (3D)',
      },
      loaderSub: {
        en: 'From the burning Sanctuary to Bayis Shlishi',
        he: 'מן השרפה בהיכל ועד בניין בית שלישי',
        yi: 'פונעם שריפה אין היכל ביזן בנין פון בית שלישי',
        fr: 'Du Heikhal en flammes à Bayith Chlichi',
        ru: 'От горящего Эйхала до Бейт Шлиши',
        es: 'Del Heijal en llamas a Bayit Shlishí',
      },
    },
  },
  tzom_gedalyah: {
    upcoming: {
      badge: text('Tzom Gedalyah', 'צום גדליה'),
      cta: text('Tzom Gedalyah · Remnant of Yehudah 3D →', 'צום גדליה · צפו בסיפור בתלת־ממד ←'),
      loaderTitle: {
        en: 'Watch Tzom Gedalyah: Remnant of Yehudah (3D)',
        he: 'צפו בצום גדליה: שארית יהודה',
        yi: 'זעט צום גדליה: די שארית פון יהודה',
        fr: 'À voir pour Tsom Guedalia : le reste de Yéhouda (3D)',
        ru: 'Цом Гедалья: остаток Йеуды (3D)',
        es: 'Vea Tzom Gedalyá: el remanente de Yehudá (3D)',
      },
      loaderSub: {
        en: 'Animated 3D story · Memory & consolation',
        he: 'סיפור מונפש בתלת־ממד · זיכרון ונחמה',
        yi: 'אַן אַנימירטער סיפור · זכרון און נחמה',
        fr: 'Récit animé en 3D · mémoire et consolation',
        ru: 'Анимированный 3D-сюжет · память и утешение',
        es: 'Relato animado en 3D · memoria y consuelo',
      },
    },
    today: {
      badge: text('Today · Tzom Gedalyah', 'היום · צום גדליה'),
      cta: text('Today: Tzom Gedalyah · Watch 3D Story →', 'היום צום גדליה · צפו בסיפור בתלת־ממד ←'),
      loaderTitle: {
        en: 'Today: Tzom Gedalyah · Remnant of Yehudah (3D)',
        he: 'היום צום גדליה: שארית יהודה',
        yi: 'היינט צום גדליה: די שארית פון יהודה',
        fr: 'Aujourd’hui Tsom Guedalia : le reste de Yéhouda (3D)',
        ru: 'Сегодня Цом Гедалья: остаток Йеуды (3D)',
        es: 'Hoy, Tzom Gedalyá: el remanente de Yehudá (3D)',
      },
      loaderSub: {
        en: 'Gedalyah ben Achikam & Zecharyah’s promise',
        he: 'גדליה בן אחיקם והבטחת זכריה',
        yi: 'גדליה בן אחיקם און די הבטחה פון זכריה',
        fr: 'Guedalia ben A’hikam et la promesse de Zekharia',
        ru: 'Гедалья бен Ахикам и обещание Зхарьи',
        es: 'Gedalyá ben Ajikam y la promesa de Zejariá',
      },
    },
  },
}

/**
 * Seasonal 3D story promotion for the four fast days and their 2-day approach window.
 * Keeps `fastDayForDate()` untouched (returning `null` on non-fast neighbor days),
 * and intentionally skips 1–2 Tishrei so Rosh Hashanah stays uncluttered.
 */
export function featuredStoryForDate(hd: HebrewDate): FeaturedStoryPromo | null {
  const { month, day, isShabbos, dayOfWeek } = hd
  let storyId: FeaturedFastStoryId | null = null
  let timing: 'today' | 'upcoming' | null = null

  if (month === TEVES) {
    // 10 Teves can fall on Friday but never on Shabbos in the fixed calendar.
    if (day === 10) { storyId = 'asarah_beteves'; timing = 'today' }
    else if (day === 8 || day === 9) { storyId = 'asarah_beteves'; timing = 'upcoming' }
  } else if (month === TAMMUZ) {
    if ((day === 17 && !isShabbos) || (day === 18 && dayOfWeek === 0)) { storyId = 'shivah_asar_betammuz'; timing = 'today' }
    else if (day === 15 || day === 16 || (day === 17 && isShabbos)) { storyId = 'shivah_asar_betammuz'; timing = 'upcoming' }
  } else if (month === AV) {
    if ((day === 9 && !isShabbos) || (day === 10 && dayOfWeek === 0)) { storyId = 'tishah_beav'; timing = 'today' }
    else if (day === 7 || day === 8 || (day === 9 && isShabbos)) { storyId = 'tishah_beav'; timing = 'upcoming' }
  } else if (month === TISHREI) {
    // Never show a fast promo on 1–2 Tishrei (Rosh Hashanah).
    if ((day === 3 && !isShabbos) || (day === 4 && dayOfWeek === 0)) { storyId = 'tzom_gedalyah'; timing = 'today' }
    else if (day === 3 && isShabbos) { storyId = 'tzom_gedalyah'; timing = 'upcoming' }
  }

  if (!storyId || !timing) return null
  return {
    storyId,
    group: 'arba_tzomos',
    timing,
    ...FEATURED_STORY_COPY[storyId][timing],
  }
}


// ---------------------------------------------------------------------------
// The song of the day
// ---------------------------------------------------------------------------

/** Mishnah Tamid 7:4. The index is the day of the week, from Sunday = 0. */
export const SHIR_SHEL_YOM: readonly ShirShelYomEntry[] = [
  {
    dayOfWeek: 0, psalm: 24, psalmHe: 'כ״ד', day: text('Sunday', 'יום ראשון'),
    title: text('The earth and all that fills it belong to Hashem', 'לה׳ הארץ ומלואה'),
  },
  {
    dayOfWeek: 1, psalm: 48, psalmHe: 'מ״ח', day: text('Monday', 'יום שני'),
    title: text('Great is Hashem and greatly praised, in the city of our G-d', 'גדול ה׳ ומהולל מאוד בעיר אלוקינו'),
  },
  {
    dayOfWeek: 2, psalm: 82, psalmHe: 'פ״ב', day: text('Tuesday', 'יום שלישי'),
    title: text('G-d stands in the Divine assembly', 'אלוקים ניצב בעדת קל'),
  },
  {
    dayOfWeek: 3, psalm: 94, psalmHe: 'צ״ד', day: text('Wednesday', 'יום רביעי'),
    title: text('Hashem is a G-d of retribution', 'קל נקמות ה׳'),
  },
  {
    dayOfWeek: 4, psalm: 81, psalmHe: 'פ״א', day: text('Thursday', 'יום חמישי'),
    title: text('Sing joyously to G-d, our strength', 'הרנינו לאלוקים עוזנו'),
  },
  {
    dayOfWeek: 5, psalm: 93, psalmHe: 'צ״ג', day: text('Friday', 'יום שישי'),
    title: text('Hashem reigns, robed in majesty', 'ה׳ מלך גאות לבש'),
  },
  {
    dayOfWeek: 6, psalm: 92, psalmHe: 'צ״ב', day: text('Shabbos', 'שבת קודש'),
    title: text('A psalm, a song for the day of Shabbos', 'מזמור שיר ליום השבת'),
  },
]

// ---------------------------------------------------------------------------
// The eleven parts of an ordinary day
// ---------------------------------------------------------------------------

export const DAILY_AVODAH_SLOTS: readonly DailyAvodahSlot[] = [
  {
    id: 'daily_night_watch', ...span('20:00', '04:29'), lighting: 'twilight',
    title: text('The night watch', 'שמירת המקדש'),
    description: text(
      'Kohanim keep watch at three posts and Levi’im at twenty-one all night, while the Kohanim of the morning watch sleep in Beis HaMoked. Shortly before dawn on weekdays, two teams of Kohanim carry torches around the Azarah — one walking east and one west — meeting at Lishkas Osei Chavitin and declaring “Shalom, hakol shalom!” (Skipped on Friday night / Shabbos — no torches are carried.)',
      'הכהנים שומרים בשלושה מקומות והלויים בעשרים ואחד כל הלילה, והכהנים שיעבדו בבוקר ישנים בבית המוקד. מעט לפני עלות השחר בימי החול יוצאות שתי כתות של כהנים באבוקות לבדוק את העזרה — אחת הולכת דרך המזרח ואחת דרך המערב — נפגשות בלשכת עושי חביתין ואומרות: ״שלום, הכל שלום!״ (בליל שבת מדלגים על בדיקה זו, ואין נושאים אבוקות.)',
    ),
    source: text('Mishnah Middos 1:1; Rambam, Hilchos Beis HaBechirah 8:1–4, 8:11–12; Mishnah Tamid 1:1–3', 'משנה מדות א, א; רמב״ם הלכות בית הבחירה ח, א–ד, יא–יב; משנה תמיד א, א–ג'),
    fallbackStageIndex: 0, fallbackStageId: 'terumas_hadeshen',
  },
  {
    id: 'daily_terumas_hadeshen', ...span('04:30', '05:14'), lighting: 'twilight',
    title: text('The first lottery and Terumas HaDeshen', 'הפיס הראשון ותרומת הדשן'),
    description: text(
      'The Kohanim who have immersed draw lots. The one chosen washes at the Kiyor, goes up by the light of the altar fire and takes a pan of spent coals.',
      'הכהנים שטבלו מטילים פיס. הזוכה מקדש ידיו ורגליו מן הכיור, עולה לאור המערכה וחותה מן הגחלים המאוכלות.',
    ),
    source: text('Mishnah Tamid 1:2–4; Mishnah Yoma 2:1–2', 'משנה תמיד א, ב–ד; משנה יומא ב, א–ב'),
    fallbackStageIndex: 0, fallbackStageId: 'terumas_hadeshen',
  },
  {
    id: 'daily_maarachah_kiyor', ...span('05:15', '05:44'), lighting: 'tamid_morning',
    title: text('Arranging the Ma’arachah and washing at the Kiyor', 'סידור המערכה וקידוש ידיים ורגליים'),
    description: text(
      'The other Kohanim hurry to wash their hands and feet at the Kiyor. They heap up the ash and lay fresh wood for the fires of the altar.',
      'שאר הכהנים ממהרים לקדש ידיהם ורגליהם מן הכיור. הם מעלים את האפר על התפוח ומסדרים עצים למערכות האש שעל המזבח.',
    ),
    source: text('Mishnah Tamid 2:1–5', 'משנה תמיד ב, א–ה'),
    fallbackStageIndex: 1, fallbackStageId: 'maarachos',
  },
  {
    id: 'daily_morning_tamid_slaughter', ...span('05:45', '06:29'), lighting: 'tamid_morning',
    title: text('“Barkai!”, the great gate and the morning Tamid', '״ברקאי״, פתיחת השער הגדול ותמיד של שחר'),
    description: text(
      'The lookout calls “Barkai!” when the light of day appears. The great gate of the Heichal is opened, and the morning lamb is slaughtered north of the altar.',
      'הצופה מכריז ״ברקאי״ כשמאיר היום. פותחים את השער הגדול של ההיכל, ושוחטים את כבש התמיד בצפון המזבח.',
    ),
    source: text('Mishnah Tamid 3:2, 3:7, 4:1; Mishnah Yoma 3:1', 'משנה תמיד ג, ב; ג, ז; ד, א; משנה יומא ג, א'),
    fallbackStageIndex: 3, fallbackStageId: 'shechitah',
  },
  {
    id: 'daily_menorah_dishun', ...span('06:30', '06:59'), lighting: 'tamid_morning',
    title: text('Hatavas HaNeros and clearing the golden altar', 'הטבת הנרות ודישון המזבח הפנימי'),
    description: text(
      'One Kohen clears the ash from the golden altar. Another tends the Menorah: five lamps first, and the other two on a second visit.',
      'כהן אחד מדשן את מזבח הזהב. כהן אחר מיטיב את נרות המנורה: חמישה נרות תחילה, ושני הנרות הנותרים בכניסה שנייה.',
    ),
    source: text('Mishnah Tamid 3:9, 6:1', 'משנה תמיד ג, ט; ו, א'),
    fallbackStageIndex: 4, fallbackStageId: 'hatavas_haneiros',
  },
  {
    id: 'daily_shema_ketores_payis', ...span('07:00', '07:29'), lighting: 'tamid_morning',
    title: text('Shema in the Lishkas HaGazis and the Ketores lottery', 'קריאת שמע בלשכת הגזית ופיס הקטורת'),
    description: text(
      'The Kohanim gather in the Lishkas HaGazis to read the Ten Commandments and the Shema. Then those who have never offered the Ketores are called to the lottery.',
      'הכהנים מתכנסים בלשכת הגזית וקוראים את עשרת הדברות ואת שמע. אחר כך קוראים לפיס את החדשים לקטורת, שלא זכו בה מעולם.',
    ),
    source: text('Mishnah Tamid 5:1–2', 'משנה תמיד ה, א–ב'),
    fallbackStageIndex: 5, fallbackStageId: 'haktaras_haketores',
  },
  {
    id: 'daily_morning_ketores_eivarim', ...span('07:30', '08:29'), lighting: 'tamid_morning',
    title: text('The morning Ketores, the Eivarim and the Chavitin', 'קטורת של שחר, הקטרת האברים והחביתין'),
    description: text(
      'The sound of the Magrefah calls the Kohanim and Levi’im to their places. The Ketores is offered in the Heichal. On the outer altar come the limbs of the Tamid and the Chavitin of the Kohen Gadol.',
      'קול המגרפה קורא לכהנים וללויים למקומותיהם. הקטורת נקטרת בהיכל, ועל המזבח החיצון עולים אברי התמיד וחביתי כהן גדול.',
    ),
    source: text('Mishnah Tamid 5:6, 6:3, 7:3', 'משנה תמיד ה, ו; ו, ג; ז, ג'),
    fallbackStageIndex: 5, fallbackStageId: 'haktaras_haketores',
  },
  {
    id: 'daily_birkas_kohanim_shir', ...span('08:30', '09:29'), lighting: 'tamid_morning',
    title: text('Birkas Kohanim, the wine and the Shir Shel Yom', 'ברכת כהנים, ניסוך היין ושיר של יום'),
    description: text(
      'The Kohanim bless the people from the steps of the Ulam. As the wine is poured on the altar, the Levi’im sing the psalm of the day.',
      'הכהנים מברכים את העם מעל מעלות האולם. בשעת ניסוך היין על המזבח שרים הלויים את המזמור של אותו יום.',
    ),
    source: text('Mishnah Tamid 7:2–4', 'משנה תמיד ז, ב–ד'),
    fallbackStageIndex: 7, fallbackStageId: 'nisuch_hayayin',
  },
  {
    id: 'daily_midday_korbanos', ...span('09:30', '14:29'), lighting: 'midday',
    title: text('The offerings of the people, and the Sanhedrin', 'קרבנות היחיד וישיבת הסנהדרין'),
    description: text(
      'Between the two Tamid offerings people bring their vows and gifts, as Olos and Shelamim. The Sanhedrin sits in the Lishkas HaGazis.',
      'בין שני התמידים מביאים ישראל את נדריהם ונדבותיהם, עולות ושלמים. הסנהדרין יושבת בלשכת הגזית.',
    ),
    source: text('Rambam, Hilchos Temidin UMusafin 1:3; Bavli Sanhedrin 88b', 'רמב״ם הלכות תמידין ומוספין א, ג; בבלי סנהדרין פח ע״ב'),
    fallbackStageIndex: 3, fallbackStageId: 'shechitah',
  },
  {
    id: 'daily_afternoon_tamid_menorah', ...span('14:30', '17:29'), lighting: 'tamid_afternoon',
    title: text('The afternoon Tamid, the Ketores and lighting the Menorah', 'תמיד של בין הערביים, קטורת והדלקת הנרות'),
    description: text(
      'The afternoon lamb is slaughtered at eight and a half hours of the day and offered at nine and a half. After the Ketores all seven lamps of the Menorah are lit.',
      'תמיד של בין הערביים נשחט בשמונה שעות ומחצה וקרב בתשע ומחצה. אחרי הקטורת מדליקים את כל שבעת נרות המנורה.',
    ),
    source: text('Mishnah Pesachim 5:1; Shemos 30:8', 'משנה פסחים ה, א; שמות ל, ח'),
    fallbackStageIndex: 4, fallbackStageId: 'hatavas_haneiros',
  },
  {
    id: 'daily_evening_neilah', ...span('17:30', '19:59'), lighting: 'twilight',
    title: text('The evening Eivarim and locking the gates', 'הקטרת אברים בערב ונעילת השערים'),
    description: text(
      'The limbs and fats of the day’s offerings go up on the altar, and may burn there all night. The gates of the Mikdash are locked.',
      'אברי קרבנות היום וחלביהם עולים על המזבח, והקטרתם כשרה כל הלילה. נועלים את שערי המקדש.',
    ),
    source: text('Mishnah Berachos 1:1; Mishnah Shekalim 5:1', 'משנה ברכות א, א; משנה שקלים ה, א'),
    fallbackStageIndex: 1, fallbackStageId: 'maarachos',
  },
]

// ---------------------------------------------------------------------------
// Yom Kippur
// ---------------------------------------------------------------------------

interface TimedStage extends LiveWindow {
  stageId: string
  title: LiveText
  source: LiveText
}

const at = (start: string, end: string, stageId: string, title: LiveText, source: LiveText): TimedStage =>
  ({ ...span(start, end), stageId, title, source })

const YOM_KIPPUR_HEADING = text('Yom Kippur · Seder HaAvodah', 'יום הכיפורים · סדר העבודה')

// Reuse the night scenes without changing the numbered daytime Yom Kippur sequence.
const YOM_KIPPUR_NIGHT = [
  {
    ...span('18:00', '23:59'), id: 'daily_night_watch',
    title: text('The Kohen Gadol stays awake through the night', 'הכהן הגדול ער כל הלילה'),
    description: text('The Kohen Gadol studies or listens to readings while the guards keep watch.',
      'הכהן הגדול לומד או שומע את הקריאה בשעה שהשומרים עומדים על משמרתם.'),
  },
  {
    ...span('00:00', '04:29'), id: 'daily_terumas_hadeshen',
    title: text('Terumas HaDeshen at midnight', 'תרומת הדשן בחצות הלילה'),
    description: text('On Yom Kippur the Kohanim begin removing ashes at midnight.',
      'ביום הכיפורים מתחילים בתרומת הדשן בחצות הלילה.'),
  },
] as const

/** `stageIndex` is the place of the stage in the thirteen stages of the `yom_kippur` sequence (index 0 is `oath_of_kohen_gadol`). */
const YOM_KIPPUR_STAGES: readonly (TimedStage & { stageIndex: number })[] = [
  {
    stageIndex: 1,
    ...at('04:30', '07:29', 'morning_tamid',
      text('The first immersion and the morning Tamid', 'הטבילה הראשונה ותמיד של שחר'),
      text('Mishnah Yoma 3:1–4', 'משנה יומא ג, א–ד')),
  },
  {
    stageIndex: 2,
    ...at('07:30', '08:29', 'white_linen',
      text('The second immersion and the garments of white linen', 'הטבילה השנייה ובגדי הלבן'),
      text('Mishnah Yoma 3:6–7', 'משנה יומא ג, ו–ז')),
  },
  {
    stageIndex: 3,
    ...at('08:30', '09:29', 'first_viduy',
      text('Viduy over the bull', 'הווידוי על הפר'),
      text('Mishnah Yoma 3:8', 'משנה יומא ג, ח')),
  },
  {
    stageIndex: 4,
    ...at('09:30', '10:29', 'goat_lottery',
      text('The Goralos over the two goats', 'הגורלות על שני השעירים'),
      text('Mishnah Yoma 3:9, 4:1', 'משנה יומא ג, ט; ד, א')),
  },
  {
    stageIndex: 5,
    ...at('10:30', '10:59', 'inner_ketores',
      text('Entry 1 of 4 · The Ketores in the Kodesh HaKodashim', 'כניסה ראשונה · הקטורת בקודש הקודשים'),
      text('Mishnah Yoma 5:1–2', 'משנה יומא ה, א–ב')),
  },
  {
    stageIndex: 6,
    ...at('11:00', '11:29', 'short_prayer',
      text('Tefillah Ketzarah · The brief prayer in the outer Heichal', 'תפילה קצרה בהיכל החיצון'),
      text('Mishnah Yoma 5:1; Yoma 53b', 'משנה יומא ה, א; יומא נג ע״ב')),
  },
  {
    stageIndex: 7,
    ...at('11:30', '11:59', 'hazaos_par',
      text('Entry 2 of 4 · Sprinkling the blood of the bull', 'כניסה שנייה · הזאות מדם הפר'),
      text('Mishnah Yoma 5:3', 'משנה יומא ה, ג')),
  },
  {
    stageIndex: 8,
    ...at('12:00', '12:29', 'hazaos_sair',
      text('Entry 3 of 4 · Sprinkling the blood of the goat', 'כניסה שלישית · הזאות מדם השעיר'),
      text('Mishnah Yoma 5:4–6', 'משנה יומא ה, ד–ו')),
  },
  {
    stageIndex: 9,
    ...at('12:30', '13:59', 'azazel',
      text('The goat is sent to Azazel', 'שילוח השעיר לעזאזל'),
      text('Mishnah Yoma 6:2–8', 'משנה יומא ו, ב–ח')),
  },
  {
    stageIndex: 10,
    ...at('14:00', '15:29', 'torah_musaf',
      text('The Kohen Gadol reads the Torah, and the Musaf', 'קריאת הכהן הגדול וקרבנות המוסף'),
      text('Mishnah Yoma 7:1–3', 'משנה יומא ז, א–ג')),
  },
  {
    stageIndex: 11,
    ...at('15:30', '16:29', 'retrieve_vessels',
      text('Entry 4 of 4 · Bringing out the Kaf and the Machtah', 'כניסה רביעית · הוצאת הכף והמחתה'),
      text('Mishnah Yoma 7:4', 'משנה יומא ז, ד')),
  },
  {
    stageIndex: 12,
    ...at('16:30', '17:59', 'evening_lamps',
      text('The evening Ketores, the lamps and Ne’ilah', 'קטורת של בין הערביים, הדלקת הנרות ונעילה'),
      text('Mishnah Yoma 7:4; Mishnah Taanis 4:1', 'משנה יומא ז, ד; משנה תענית ד, א')),
  },
]

const YOVEL_NOTE = text(
  'This year is marked as a Yovel by an arithmetic projection only. Yovel is not kept today, and its count is disputed.',
  'השנה מסומנת כשנת יובל לפי חישוב משוער בלבד. אין היובל נוהג בזמן הזה, ומניינו שנוי במחלוקת.',
)

// ---------------------------------------------------------------------------
// Festivals, Rosh Chodesh and Shabbos
// ---------------------------------------------------------------------------

interface LiveEventRule {
  eventId: LiveEventId
  heading: LiveText
  /** Whether the event belongs to this Hebrew day. */
  falls: (hd: HebrewDate) => boolean
  /** Hours that no stage covers are left to the next rule, and in the end to the daily service. */
  stages: readonly TimedStage[]
}

/** The day of Chanukah, 1 to 8, or 0 on any other day. Kislev has 29 days in some years and 30 in others. */
function chanukahDay({ year, month, day }: HebrewDate): number {
  let count = 0
  if (month === KISLEV) count = day - 24
  else if (month === TEVES) count = monthLength(year, KISLEV) - 24 + day
  return count >= 1 && count <= 8 ? count : 0
}

const on = (month: number, first: number, last = first) =>
  (hd: HebrewDate): boolean => hd.month === month && hd.day >= first && hd.day <= last

const isSukkos = on(TISHREI, 15, 21)
const isYomKippur = on(TISHREI, 10)
const isErevPesach = on(NISSAN, 14)

/** 13 Adar (Adar II in a leap year), or the Thursday before when 13 Adar is Shabbos. */
const isTaanisEsther = ({ isLeapYear, month, day, isShabbos, dayOfWeek }: HebrewDate): boolean =>
  month === (isLeapYear ? ADAR_II : ADAR) && ((day === 13 && !isShabbos) || (day === 11 && dayOfWeek === 4))

/** Adar, or Adar II in a leap year: the Adar of the Shekalim. Adar I of a leap year has none of them. */
const isShekalimAdar = ({ isLeapYear, month }: HebrewDate): boolean => month === (isLeapYear ? ADAR_II : ADAR)

/** 1 Adar (Adar II in a leap year): the Beis Din announces the Shekalim. Mishnah Shekalim 1:1. */
const isShekalimAnnouncement = (hd: HebrewDate): boolean => isShekalimAdar(hd) && hd.day === 1

/** 25 Adar (Adar II in a leap year): the money-changers sit in the Mikdash. Mishnah Shekalim 1:3. */
const isShekalimTables = (hd: HebrewDate): boolean => isShekalimAdar(hd) && hd.day === 25

/** 21 Iyar, fifteen days before Shavuos: Pras HaAtzeres, the second of the three times of the Terumas HaLishkah. Mishnah Shekalim 3:1. */
const isPrasHaAtzeres = on(IYAR, 21)

/** 1 Nissan and 1 Tishrei: Pras HaPesach and Pras HaChag, fifteen days before Pesach and before Sukkos. Mishnah Shekalim 3:1. */
const isPrasHaPesachOrHaChag = (hd: HebrewDate): boolean => on(NISSAN, 1)(hd) || on(TISHREI, 1)(hd)

/** Shabbos, and the days of Yom Tov on which the Torah forbids work: the first and the seventh of Pesach, Shavuos, Rosh HaShanah, Yom Kippur, the first of Sukkos and Shemini Atzeres. Vayikra 23. */
export function isHolyDay(date: HebrewDate): boolean {
  const { month, day } = date
  return date.isShabbos
    || (month === NISSAN && (day === 15 || day === 21))
    || (month === SIVAN && day === 6)
    || (month === TISHREI && (day === 1 || day === 2 || day === 10 || day === 15 || day === 22))
}

/** On Erev Pesach the afternoon Tamid comes an hour early, and the Korban Pesach follows it. Pesachim 5:1. */
const EREV_PESACH_TAMID = {
  ...span('13:30', '14:29'),
  description: text(
    'On Erev Pesach the afternoon Tamid is slaughtered at seven and a half hours of the day and offered at eight and a half. When that day is a Friday, it is an hour earlier still. The Korban Pesach follows the Tamid.',
    'בערב פסח נשחט תמיד של בין הערביים בשבע שעות ומחצה וקרב בשמונה ומחצה. חל ערב פסח בערב שבת, מקדימים עוד שעה. הפסח נשחט אחרי התמיד.',
  ),
}

/** When Erev Pesach falls on a Friday, the Tamid is slaughtered at six and a half hours and offered at seven and a half. Pesachim 5:1. */
const EREV_PESACH_TAMID_FRIDAY = {
  ...span('12:30', '13:29'),
  description: text(
    'Erev Pesach falls on a Friday, so the afternoon Tamid is slaughtered at six and a half hours of the day and offered at seven and a half, an hour earlier than on other years. The Korban Pesach follows the Tamid.',
    'ערב פסח חל בערב שבת, ולכן נשחט תמיד של בין הערביים בשש שעות ומחצה וקרב בשבע ומחצה, שעה קודם משאר השנים. הפסח נשחט אחרי התמיד.',
  ),
}

const isErevPesachFriday = (hd: HebrewDate): boolean => isErevPesach(hd) && hd.dayOfWeek === 5

const TRUMPET_SOURCE = text(
  'Mishnah Sukkah 5:5; Bavli Sukkah 53b; Rambam, Hilchos Klei HaMikdash 7:5–6',
  'משנה סוכה ה, ה; בבלי סוכה נג ע״ב; רמב״ם הלכות כלי המקדש ז, ה–ו',
)

const BASE_TRUMPET_SEGMENTS: readonly TrumpetBlastSegment[] = [
  { id: 'gates', count: 3, label: text('Opening of the gates', 'פתיחת השערים') },
  { id: 'morning_tamid', count: 9, label: text('Morning Tamid', 'תמיד של שחר') },
  { id: 'afternoon_tamid', count: 9, label: text('Afternoon Tamid', 'תמיד של בין הערביים') },
]

const MUSAF_TRUMPET_SEGMENT: TrumpetBlastSegment = {
  id: 'musaf', count: 9, label: text('Musaf offering', 'קרבן המוסף'),
}

const EREV_SHABBOS_TRUMPET_SEGMENTS: readonly TrumpetBlastSegment[] = [
  { id: 'erev_shabbos_cease', count: 3, label: text('To stop fieldwork', 'להבטיל את העם ממלאכה') },
  { id: 'erev_shabbos_distinguish', count: 3, label: text('To distinguish Kodesh from Chol', 'להבדיל בין קודש לחול') },
]

const SUKKOS_WATER_TRUMPET_SEGMENTS: readonly TrumpetBlastSegment[] = [
  { id: 'sukkos_upper_gate', count: 3, label: text('Upper Gate (Nikanor)', 'שער העליון') },
  { id: 'sukkos_lower_gate', count: 3, label: text('Lower Gate', 'שער התחתון') },
  { id: 'sukkos_water_drawing', count: 3, label: text('Water drawing from Shiloach', 'מילוי המים מן השילוח') },
  { id: 'sukkos_altar', count: 3, label: text('Over the Mizbeach', 'על גבי המזבח') },
]

const SHABBOS_NO_TORCH_INSPECTION_NOTE = text(
  'On Friday night / Shabbos the pre-dawn two-team torchlit Azarah inspection is skipped, as no torches are carried on Shabbos (Tamid 1:3; Beis HaBechirah 8:11–12).',
  'בליל שבת מדלגים על בדיקת העזרה באבוקות לפני עלות השחר, שאין נושאים אבוקות בשבת (משנה תמיד א, ג; רמב״ם בית הבחירה ח, יא–יב).',
)

function hasMusafOffering(hd: HebrewDate): boolean {
  return hd.isShabbos
    || hd.isRoshChodesh
    || isHolyDay(hd)
    || (hd.month === NISSAN && hd.day >= 16 && hd.day <= 20)
    || (hd.month === TISHREI && hd.day >= 16 && hd.day <= 21)
}

function trumpetScheduleForHebrewDate(hd: HebrewDate): DailyTrumpetSchedule {
  const isFriday = hd.dayOfWeek === 5
  const musaf = hasMusafOffering(hd)
  const sukkosCholHaMoed = hd.month === TISHREI && hd.day >= 16 && hd.day <= 21

  if (isErevPesach(hd)) {
    if (isFriday) {
      const breakdown: readonly TrumpetBlastSegment[] = [
        ...BASE_TRUMPET_SEGMENTS,
        { id: 'pesach_kitos_hallel', count: 27, label: text('Hallel during the three Kitos of Korban Pesach (3 × 9)', 'הלל בשלוש כיתות של קרבן פסח (שלש פעמים תשע)') },
      ]
      return {
        total: 48,
        category: 'erev_pesach_friday',
        label: text('48 blasts · Erev Pesach on Friday (maximum)', 'מ״ח תקיעות · ערב פסח שחל בערב שבת (מרבי)'),
        breakdown,
        source: TRUMPET_SOURCE,
        note: text(
          'Reaches the Mishnaic maximum of 48 blasts (Sukkah 5:5; Klei HaMikdash 7:6). Three sets of 9 blasts accompany Hallel across the three Kitos of Korban Pesach; the Friday Erev Shabbos warning blasts fall within this 48-blast ceiling.',
          'מגיע לשיעור המרבי של ארבעים ושמונה תקיעות (משנה סוכה ה, ה; כלי המקדש ז, ו). שלוש סדרות של תשע תקיעות מלוות את ההלל בשלוש כיתות הפסח, ותקיעות ערב שבת כלולות בגבול זה.',
        ),
      }
    }
    if (hd.isShabbos) {
      const breakdown: readonly TrumpetBlastSegment[] = [
        ...BASE_TRUMPET_SEGMENTS,
        MUSAF_TRUMPET_SEGMENT,
        { id: 'pesach_kitos_hallel', count: 18, label: text('Korban Pesach Hallel (capped at 48 total)', 'הלל בקרבן פסח (עד סך מ״ח תקיעות)') },
      ]
      return {
        total: 48,
        category: 'erev_pesach_shabbos',
        label: text('48 blasts · Erev Pesach on Shabbos (capped)', 'מ״ח תקיעות · ערב פסח שחל בשבת (מרבי)'),
        breakdown,
        source: TRUMPET_SOURCE,
        note: text(
          'Capped at the Mishnaic standard maximum of 48 blasts (Sukkah 5:5). Bavli Sukkah 53b notes Rabbi Yehudah’s view counting 57 blasts when Erev Pesach falls on Shabbos (adding all 3 × 9 blasts for the three Kitos).',
          'מוגבל לשיעור המרבי הרגיל של ארבעים ושמונה תקיעות (משנה סוכה ה, ה). בבבלי סוכה נג ע״ב מובאת דעת רבי יהודה המונה חמישים ושבע תקיעות כשחל ערב פסח בשבת.',
        ),
      }
    }
    const breakdown: readonly TrumpetBlastSegment[] = [
      ...BASE_TRUMPET_SEGMENTS,
      { id: 'pesach_kitos_hallel', count: 9, label: text('Three Kitos of Korban Pesach (3 × 3)', 'שלוש כיתות של קרבן פסח') },
      { id: 'erev_yom_tov_cease', count: 3, label: text('To stop fieldwork (Erev Yom Tov)', 'להבטיל את העם ממלאכה (ערב יום טוב)') },
      { id: 'erev_yom_tov_distinguish', count: 3, label: text('To distinguish Kodesh from Chol', 'להבדיל בין קודש לחול') },
    ]
    return {
      total: 36,
      category: 'erev_pesach',
      label: text('36 blasts · Erev Pesach', 'ל״ו תקיעות · ערב פסח'),
      breakdown,
      source: TRUMPET_SOURCE,
      note: text(
        'Additional Hallel repetitions over the three Kitos of Korban Pesach could bring Erev Pesach to 42–48 blasts (Sukkah 53b; Pesachim 5:7; Klei HaMikdash 7:6).',
        'חזרות נוספות של ההלל על שלוש כיתות קרבן פסח יכולות להעלות את המניין לארבעים ושתיים עד ארבעים ושמונה תקיעות (סוכה נג ע״ב; פסחים ה, ז; כלי המקדש ז, ו).',
      ),
    }
  }

  if (sukkosCholHaMoed && isFriday) {
    const breakdown: readonly TrumpetBlastSegment[] = [
      ...BASE_TRUMPET_SEGMENTS,
      MUSAF_TRUMPET_SEGMENT,
      ...SUKKOS_WATER_TRUMPET_SEGMENTS,
      ...EREV_SHABBOS_TRUMPET_SEGMENTS,
    ]
    return {
      total: 48,
      category: 'sukkos_erev_shabbos',
      label: text('48 blasts · Erev Shabbos of Sukkos (maximum)', 'מ״ח תקיעות · ערב שבת שבתוך החג (מרבי)'),
      breakdown,
      source: TRUMPET_SOURCE,
      note: text(
        'Exact maximum cited in Mishnah Sukkah 5:5: 21 daily + 9 Musaf + 12 water libation + 6 Erev Shabbos = 48 blasts.',
        'המניין המרבי שבמשנה סוכה ה, ה: כ״א של יום חול + ט׳ של מוסף + י״ב של ניסוך המים + ו׳ של ערב שבת = מ״ח תקיעות.',
      ),
    }
  }

  if (sukkosCholHaMoed && !hd.isShabbos) {
    const breakdown: readonly TrumpetBlastSegment[] = [
      ...BASE_TRUMPET_SEGMENTS,
      MUSAF_TRUMPET_SEGMENT,
      ...SUKKOS_WATER_TRUMPET_SEGMENTS,
    ]
    return {
      total: 42,
      category: 'sukkos_chol_hamoed',
      label: text('42 blasts · Chol HaMoed Sukkos', 'מ״ב תקיעות · חול המועד סוכות'),
      breakdown,
      source: TRUMPET_SOURCE,
      note: null,
    }
  }

  if (musaf && isFriday) {
    const breakdown: readonly TrumpetBlastSegment[] = [
      ...BASE_TRUMPET_SEGMENTS,
      MUSAF_TRUMPET_SEGMENT,
      ...EREV_SHABBOS_TRUMPET_SEGMENTS,
    ]
    return {
      total: 36,
      category: 'musaf_erev_shabbos',
      label: text('36 blasts · Musaf & Erev Shabbos', 'ל״ו תקיעות · מוסף וערב שבת'),
      breakdown,
      source: TRUMPET_SOURCE,
      note: text(
        '21 daily + 9 Musaf + 6 Erev Shabbos blasts (even when multiple Musaf offerings coincide, only one set of 9 is sounded — Klei HaMikdash 7:5).',
        'כ״א של יום + ט׳ של מוסף + ו׳ של ערב שבת (אף כשחלים כמה מוספים יחד תוקעים ט׳ תקיעות בלבד — כלי המקדש ז, ה).',
      ),
    }
  }

  if (musaf) {
    const breakdown: readonly TrumpetBlastSegment[] = [
      ...BASE_TRUMPET_SEGMENTS,
      MUSAF_TRUMPET_SEGMENT,
    ]
    return {
      total: 30,
      category: 'musaf',
      label: text('30 blasts · Musaf day', 'ל׳ תקיעות · יום מוסף'),
      breakdown,
      source: TRUMPET_SOURCE,
      note: hd.isShabbos && hd.isRoshChodesh
        ? text(
          'Even when Shabbos and Rosh Chodesh coincide, only one set of 9 Musaf blasts is sounded (Klei HaMikdash 7:5).',
          'גם כששבת וראש חודש חלים יחד תוקעים תשע תקיעות מוסף בלבד (כלי המקדש ז, ה).',
        )
        : sukkosCholHaMoed && hd.isShabbos
          ? text(
            'On Shabbos of Sukkos the water for the libation was drawn on Friday (Sukkah 4:10), so the water-drawing blasts are omitted.',
            'בשבת של סוכות נשאבו המים מערב שבת (משנה סוכה ד, י), ולכן אין תוקעים למילוי המים.',
          )
          : null,
    }
  }

  if (isFriday) {
    const breakdown: readonly TrumpetBlastSegment[] = [
      ...BASE_TRUMPET_SEGMENTS,
      ...EREV_SHABBOS_TRUMPET_SEGMENTS,
    ]
    return {
      total: 27,
      category: 'erev_shabbos',
      label: text('27 blasts · Erev Shabbos', 'כ״ז תקיעות · ערב שבת'),
      breakdown,
      source: TRUMPET_SOURCE,
      note: null,
    }
  }

  return {
    total: 21,
    category: 'weekday',
    label: text('21 blasts · Ordinary weekday', 'כ״א תקיעות · יום חול'),
    breakdown: BASE_TRUMPET_SEGMENTS,
    source: TRUMPET_SOURCE,
    note: null,
  }
}

/**
 * Daily Temple silver trumpet blast schedule (21–48 blasts) per Mishnah Sukkah 5:5,
 * Bavli Sukkah 53b, and Rambam Hilchos Klei HaMikdash 7:5–6.
 * Defaults to `Asia/Jerusalem` wall-clock time and real seasonal Jerusalem sunset rollover.
 */
export function getDailyTrumpetSchedule(
  date: Date = new Date(),
  timeZone: LiveTimeZone = JERUSALEM_TZ,
): DailyTrumpetSchedule {
  return trumpetScheduleForHebrewDate(gregorianToHebrew(date, true, timeZone))
}

/** The early Tamid of Erev Pesach, an hour earlier again when that day is a Friday. */
const erevPesachTamid = (hd: HebrewDate): typeof EREV_PESACH_TAMID => (isErevPesachFriday(hd) ? EREV_PESACH_TAMID_FRIDAY : EREV_PESACH_TAMID)

/** In order of precedence. The first event with a stage for the hour is the one that is shown. */
const EVENT_RULES: readonly LiveEventRule[] = [
  {
    eventId: 'pesach', heading: text('Erev Pesach · Korban Pesach', 'ערב פסח · קרבן פסח'), falls: hd => isErevPesach(hd) && !isErevPesachFriday(hd),
    stages: [
      at('14:30', '15:29', 'pesach_three_groups',
        text('Three groups fill the Azarah', 'שלוש כיתות ממלאות את העזרה'),
        text('Mishnah Pesachim 5:5', 'משנה פסחים ה, ה')),
      at('15:30', '16:14', 'pesach_mizrakim',
        text('Rows of silver and golden bowls', 'שורות של מזרקי כסף וזהב'),
        text('Mishnah Pesachim 5:5–6', 'משנה פסחים ה, ה–ו')),
      at('16:15', '16:59', 'pesach_hallel',
        text('Hallel over every group', 'הלל על כל כת'),
        text('Mishnah Pesachim 5:7', 'משנה פסחים ה, ז')),
      at('17:00', '17:59', 'pesach_maklos',
        text('Hooks and staves', 'אונקליות ומקלות'),
        text('Mishnah Pesachim 5:9', 'משנה פסחים ה, ט')),
    ],
  },
  {
    // On a Friday everything comes an hour earlier, so that the Pesach is roasted before Shabbos. Pesachim 5:1.
    eventId: 'pesach', heading: text('Erev Pesach · Korban Pesach', 'ערב פסח · קרבן פסח'), falls: isErevPesachFriday,
    stages: [
      at('13:30', '14:29', 'pesach_three_groups',
        text('Three groups fill the Azarah', 'שלוש כיתות ממלאות את העזרה'),
        text('Mishnah Pesachim 5:1, 5:5', 'משנה פסחים ה, א; ה, ה')),
      at('14:30', '15:14', 'pesach_mizrakim',
        text('Rows of silver and golden bowls', 'שורות של מזרקי כסף וזהב'),
        text('Mishnah Pesachim 5:5–6', 'משנה פסחים ה, ה–ו')),
      at('15:15', '15:59', 'pesach_hallel',
        text('Hallel over every group', 'הלל על כל כת'),
        text('Mishnah Pesachim 5:7', 'משנה פסחים ה, ז')),
      at('16:00', '16:59', 'pesach_maklos',
        text('Hooks and staves', 'אונקליות ומקלות'),
        text('Mishnah Pesachim 5:9', 'משנה פסחים ה, ט')),
    ],
  },
  {
    eventId: 'korban_haomer', heading: text('16 Nissan · Korban HaOmer', 'ט״ז בניסן · קרבן העומר'), falls: on(NISSAN, 16),
    stages: [
      at('18:00', '05:59', 'omer_night_reaping',
        text('The barley is reaped at night', 'קצירת העומר בלילה'),
        text('Mishnah Menachos 10:3', 'משנה מנחות י, ג')),
      at('06:00', '08:59', 'omer_parching_sieves',
        text('Parching the barley and thirteen sieves', 'קליית השעורים ושלוש עשרה נפה'),
        text('Mishnah Menachos 10:4', 'משנה מנחות י, ד')),
      at('09:00', '11:59', 'omer_tenufah',
        text('The Omer is waved', 'תנופת העומר'),
        text('Vayikra 23:11; Mishnah Menachos 10:4', 'ויקרא כג, יא; משנה מנחות י, ד')),
      at('12:00', '17:59', 'omer_chadash_permitted',
        text('The new grain is permitted', 'היתר החדש'),
        text('Vayikra 23:14; Mishnah Menachos 10:5', 'ויקרא כג, יד; משנה מנחות י, ה')),
    ],
  },
  {
    eventId: 'shavuos', heading: text('Shavuos · Bikkurim and Shtei HaLechem', 'שבועות · ביכורים ושתי הלחם'), falls: on(SIVAN, 6),
    stages: [
      at('06:00', '08:59', 'shavuos_procession',
        text('The procession of Bikkurim', 'העלייה עם הביכורים'),
        text('Mishnah Bikkurim 3:2–4', 'משנה ביכורים ג, ב–ד')),
      at('09:00', '11:59', 'shavuos_mikra_bikkurim',
        text('The declaration over the first fruits', 'מקרא ביכורים'),
        text('Mishnah Bikkurim 3:6', 'משנה ביכורים ג, ו')),
      at('12:00', '14:29', 'shavuos_shtei_halechem',
        text('The two loaves', 'שתי הלחם'),
        text('Vayikra 23:17–20', 'ויקרא כג, יז–כ')),
      at('14:30', '17:59', 'shavuos_new_harvest',
        text('New grain in the Mikdash', 'תבואה חדשה במקדש'),
        text('Mishnah Menachos 10:6', 'משנה מנחות י, ו')),
    ],
  },
  {
    eventId: 'tu_bav_eitzim', heading: text('15 Av · Korban HaEitzim', 'ט״ו באב · קרבן העצים'), falls: on(AV, 15),
    stages: [
      at('06:00', '10:59', 'eitzim_procession',
        text('Families bring wood for the altar', 'המשפחות מביאות עצים למזבח'),
        text('Mishnah Taanis 4:5', 'משנה תענית ד, ה')),
      at('11:00', '14:29', 'eitzim_lishkah',
        text('The wood is checked in the Lishkas HaEitzim', 'בדיקת העצים בלשכת העצים'),
        text('Mishnah Middos 2:5', 'משנה מדות ב, ה')),
      at('14:30', '17:59', 'eitzim_maarachah',
        text('The new wood on the Ma’arachah', 'העצים החדשים על המערכה'),
        text('Mishnah Tamid 2:3; Bavli Taanis 31a', 'משנה תמיד ב, ג; בבלי תענית לא ע״א')),
    ],
  },
  {
    eventId: 'rosh_hashanah', heading: text('Rosh HaShanah', 'ראש השנה'), falls: on(TISHREI, 1, 2),
    stages: [
      at('06:00', '10:59', 'rh_shofar_trumpets',
        text('The shofar between two trumpets', 'השופר ושתי חצוצרות מן הצדדים'),
        text('Mishnah Rosh Hashanah 3:3', 'משנה ראש השנה ג, ג')),
      at('11:00', '14:29', 'rh_musaf_offerings',
        text('The Musaf offerings of the day', 'קרבנות המוסף של היום'),
        text('Bamidbar 29:1–6', 'במדבר כט, א–ו')),
      at('14:30', '17:59', 'rh_malchuyos',
        text('Malchuyos, Zichronos and Shofaros', 'מלכויות, זכרונות ושופרות'),
        text('Mishnah Rosh Hashanah 4:5–6', 'משנה ראש השנה ד, ה–ו')),
    ],
  },
  {
    eventId: 'hakhel', heading: text('Hakhel · The King Reads the Torah', 'הקהל · קריאת המלך'),
    falls: hd => isYearAfterShemittah(hd.year) && on(TISHREI, 16)(hd),
    stages: [
      at('12:00', '12:29', 'hakhel_bimah',
        text('Trumpets call the nation to the wooden platform', 'החצוצרות קוראות לעם אל בימת העץ'),
        text('Mishnah Sotah 7:8', 'משנה סוטה ז, ח')),
      at('12:30', '12:59', 'hakhel_passing_scroll',
        text('The scroll is passed to the king', 'ספר התורה עובר אל המלך'),
        text('Mishnah Sotah 7:8', 'משנה סוטה ז, ח')),
      at('13:00', '13:59', 'hakhel_king_reads',
        text('The king reads Devarim', 'המלך קורא בספר דברים'),
        text('Devarim 31:10–12; Mishnah Sotah 7:8', 'דברים לא, י–יב; משנה סוטה ז, ח')),
      at('14:00', '14:29', 'hakhel_as_at_sinai',
        text('As on the day it was given at Sinai', 'כיום שניתנה בו בסיני'),
        text('Rambam, Hilchos Chagigah 3:6', 'רמב״ם הלכות חגיגה ג, ו')),
    ],
  },
  {
    eventId: 'sukkos', heading: text('Sukkos · Simchas Beis HaSho’evah', 'סוכות · שמחת בית השואבה'), falls: isSukkos,
    stages: [
      at('18:00', '20:59', 'sukkos_lampstands',
        text('The golden lampstands are lit', 'הדלקת מנורות הזהב'),
        text('Mishnah Sukkah 5:2–3', 'משנה סוכה ה, ב–ג')),
      at('21:00', '04:29', 'sukkos_torch_dance',
        text('The torch dance', 'ריקוד האבוקות'),
        text('Mishnah Sukkah 5:4', 'משנה סוכה ה, ד')),
      at('04:30', '05:59', 'sukkos_trumpets',
        text('Trumpets at cock-crow', 'תקיעות בקריאת הגבר'),
        text('Mishnah Sukkah 5:4', 'משנה סוכה ה, ד')),
      at('06:00', '08:29', 'sukkos_shiloach_drawing',
        text('Water is drawn from the Shiloach', 'שאיבת המים מן השילוח'),
        text('Mishnah Sukkah 4:9', 'משנה סוכה ד, ט')),
      at('08:30', '11:59', 'sukkos_nisuch_hamayim',
        text('The libation of water', 'ניסוך המים'),
        text('Mishnah Sukkah 4:9', 'משנה סוכה ד, ט')),
      at('12:00', '17:59', 'sukkos_hoshanos',
        text('Willows round the altar', 'ערבה סביב המזבח'),
        text('Mishnah Sukkah 4:5', 'משנה סוכה ד, ה')),
    ],
  },
  {
    eventId: 'chanukah_kislev', heading: text('Chanukah', 'חנוכה'), falls: hd => chanukahDay(hd) > 0,
    stages: [
      at('06:00', '11:59', 'chanukah_altar_stones',
        text('The defiled stones of the altar are put away', 'גניזת אבני המזבח ששיקצו היוונים'),
        text('Mishnah Middos 1:6; Bavli Avodah Zarah 52b', 'משנה מדות א, ו; בבלי עבודה זרה נב ע״ב')),
      at('12:00', '13:59', 'chanukah_cruse_of_oil',
        text('One cruse with the seal of the Kohen Gadol', 'פך אחד בחותמו של כהן גדול'),
        text('Bavli Shabbos 21b', 'בבלי שבת כא ע״ב')),
      at('14:00', '15:59', 'chanukah_hallel',
        text('Days of Hallel and thanks', 'ימי הלל והודאה'),
        text('Bavli Shabbos 21b', 'בבלי שבת כא ע״ב')),
      at('16:00', '05:59', 'chanukah_menorah_miracle',
        text('The Menorah burns from the one cruse', 'המנורה דולקת מן הפך האחד'),
        text('Bavli Shabbos 21b', 'בבלי שבת כא ע״ב')),
    ],
  },
  {
    // On Shabbos 25 Adar is listed beside the Shabbos service (`RELATED_EVENT_RULES`).
    eventId: 'shekalim_lishkah', heading: text('Shekalim · The money-changers’ tables in the Mikdash', 'שקלים · שולחנות הצרפים במקדש'),
    falls: hd => !hd.isShabbos && isShekalimTables(hd),
    stages: [
      at('07:00', '17:59', 'shekalim_tables',
        text('The money-changers sit in the Mikdash', 'הצרפים יושבים במקדש'),
        text('Mishnah Shekalim 1:1–3', 'משנה שקלים א, א–ג')),
    ],
  },
  {
    eventId: 'shekalim_lishkah', heading: text('Terumas HaLishkah · Pras HaAtzeres', 'תרומת הלשכה · פרס העצרת'),
    falls: isPrasHaAtzeres,
    stages: [
      at('06:00', '17:59', 'shekalim_baskets',
        text('The Shekalim are taken from the Lishkah', 'תורמים את הלשכה מן השקלים'),
        text('Mishnah Shekalim 3:1–2', 'משנה שקלים ג, א–ב')),
    ],
  },
  {
    eventId: 'rosh_chodesh', heading: text('Rosh Chodesh', 'ראש חודש'), falls: hd => hd.isRoshChodesh,
    stages: [
      at('18:00', '04:29', 'rc_night_watch',
        text('The night watch', 'משמר הלילה'),
        text('Mishnah Middos 1:1–2', 'משנה מדות א, א–ב')),
      at('04:30', '05:59', 'rc_inspection',
        text('The round before dawn', 'הבדיקה לפני עלות השחר'),
        text('Mishnah Tamid 1:3', 'משנה תמיד א, ג')),
      at('06:00', '08:59', 'rc_birkas_kohanim',
        text('Birkas Kohanim', 'ברכת כהנים'),
        text('Mishnah Tamid 7:2', 'משנה תמיד ז, ב')),
      at('09:00', '17:59', 'rc_musaf',
        text('Trumpets over the Musaf', 'חצוצרות על קרבן המוסף'),
        text('Bamidbar 10:10, 28:11–15', 'במדבר י, י; כח, יא–טו')),
    ],
  },
  {
    eventId: 'shabbos_lechem', heading: text('Shabbos · Lechem HaPanim', 'שבת · לחם הפנים'), falls: hd => hd.isShabbos,
    stages: [
      // The watches change on Shabbos morning, so the night before belongs to the daily service.
      at('06:00', '07:59', 'shabbos_entering_watch',
        text('The entering watch', 'המשמר הנכנס'),
        text('Mishnah Sukkah 5:8; Bavli Berachos 12a', 'משנה סוכה ה, ח; בבלי ברכות יב ע״א')),
      at('08:00', '11:59', 'shabbos_lechem_exchange',
        text('The Lechem HaPanim is exchanged', 'חילוף לחם הפנים'),
        text('Mishnah Menachos 11:7', 'משנה מנחות יא, ז')),
      at('12:00', '14:29', 'shabbos_bazichim_burning',
        text('The Bazichim of frankincense are burned', 'הקטרת בזיכי הלבונה'),
        text('Vayikra 24:7; Mishnah Menachos 11:7', 'ויקרא כד, ז; משנה מנחות יא, ז')),
      at('14:30', '17:59', 'shabbos_musaf_song',
        text('The song over the Musaf', 'שירת המוסף'),
        text('Bamidbar 28:9–10; Bavli Rosh Hashanah 31a', 'במדבר כח, ט–י; בבלי ראש השנה לא ע״א')),
    ],
  },
]

/** Festivals that have no event of their own, so that their days are not called ordinary. */
const OTHER_FESTIVALS: readonly { name: LiveText; falls: (hd: HebrewDate) => boolean }[] = [
  { name: text('Pesach', 'פסח'), falls: on(NISSAN, 15, 21) },
  { name: YOM_KIPPUR_HEADING, falls: isYomKippur },
  { name: text('Shemini Atzeres', 'שמיני עצרת'), falls: on(TISHREI, 22) },
  { name: text('Pesach Sheni', 'פסח שני'), falls: on(IYAR, 14) },
]

/**
 * Events that come beside the main one on their days. The player has no stages for them, so they are never the
 * main event: `getLiveMikdashMoment` lists them in `also` (with no stage) at every hour of their days, and adds
 * their `note`, which carries the sources. The daily service, or the festival of the hour, stays the main event.
 */
interface LiveRelatedRule {
  eventId: LiveEventId
  heading: LiveText
  note: LiveText
  falls: (hd: HebrewDate) => boolean
  /** The stage of the event that the day belongs to, when the event has one. Absent when no single stage fits. */
  stageId?: string
}

const SHEKALIM_ON_SHABBOS_NOTE = text(
  'The money-changers’ day, 25 Adar, falls on Shabbos, so the Shabbos service is the one shown.',
  'יום ישיבת השולחנים, חמישה ועשרים באדר, חל בשבת, ולכן מוצגת כאן עבודת השבת.',
)

const RELATED_EVENT_RULES: readonly LiveRelatedRule[] = [
  {
    // 16 Nissan (Korban HaOmer), 15 and 17–21 Nissan, Shavuos and the first seven days of Sukkos.
    eventId: 'shalosh_regalim', heading: text('Shalosh Regalim · Pilgrim offerings', 'שלוש רגלים · קרבנות העולים לרגל'),
    note: text(
      'On the three pilgrim festivals every man comes up to the Mikdash and does not come empty-handed: the Olas Re’iyah, the Chagigah and the Shalmei Simchah (Devarim 16:16–17; Mishnah Chagigah 1:1–2).',
      'בשלוש הרגלים כל זכר עולה לרגל ואינו בא בידיים ריקות: עולת ראייה, חגיגה ושלמי שמחה (דברים טז, טז–יז; משנה חגיגה א, א–ב).',
    ),
    falls: hd => on(NISSAN, 15, 21)(hd) || on(SIVAN, 6)(hd) || isSukkos(hd),
  },
  {
    eventId: 'pesach_sheni', heading: text('Pesach Sheni · 14 Iyar', 'פסח שני · י״ד באייר'),
    note: text(
      'Those who could not bring the Korban Pesach in Nissan, because they were impure or far away, slaughter it on the afternoon of 14 Iyar and eat it that night with matzah and maror. Chametz is not forbidden. Hallel is said when it is offered, but not when it is eaten (Bamidbar 9:1–14; Mishnah Pesachim 9:1–3).',
      'מי שלא הקריב את הפסח בניסן מפני טומאה או דרך רחוקה שוחט אותו אחר הצהרים בארבעה עשר באייר ואוכלו באותו לילה על מצות ומרורים. החמץ אינו אסור בבית. אומרים הלל בשעת עשיית הקרבן, ואין אומרים אותו בשעת האכילה (במדבר ט, א–יד; משנה פסחים ט, א–ג).',
    ),
    falls: on(IYAR, 14),
  },
  {
    eventId: 'shemini_atzeres', heading: text('Shemini Atzeres · A festival of its own', 'שמיני עצרת · רגל בפני עצמו'),
    note: text(
      'Shemini Atzeres has its own offering: one bull, one ram, seven lambs and one goat (Bamidbar 29:35–38). The seventy bulls of Sukkos are for the seventy nations, and the one bull is for Israel alone (Bavli Sukkah 55b). In the view of Rabbi Yehoshua, the mention of rain begins on this last festival of Sukkos (Mishnah Taanis 1:1).',
      'לשמיני עצרת קרבן משלו: פר אחד, איל אחד, שבעה כבשים ושעיר חטאת אחד (במדבר כט, לה–לח). שבעים הפרים של חג הם כנגד שבעים האומות, והפר האחד כנגד ישראל לבדם (בבלי סוכה נה ע״ב). לדעת רבי יהושע, הזכרת הגשמים מתחילה ביום טוב האחרון של חג (משנה תענית א, א).',
    ),
    falls: on(TISHREI, 22),
  },
  {
    // The four fasts of Zecharyah 8:19 (with their Shabbos postponement) and Ta’anis Esther.
    eventId: 'maamad_taanis', heading: text('Public fast · Anshei Ma’amad and the fast-day trumpets', 'תענית ציבור · אנשי מעמד וחצוצרות התענית'),
    note: text(
      'In the days of the Mishnah, on a public fast the Anshei Ma’amad of the watch gather and fast, and the Kohanim lift their hands four times in the day (Mishnah Taanis 4:1–3). The curved shofar sounds short and the two silver trumpets sound long, the mirror image of Rosh HaShanah, because the mitzvah of the fast is with the trumpets (Mishnah Rosh Hashanah 3:3–4).',
      'בימי המשנה, בתענית ציבור, אנשי המעמד של המשמר מתכנסים ומתענים, והכהנים נושאים את כפיהם ארבע פעמים ביום (משנה תענית ד, א–ג). שופר של זכרים כפופים נתקע קצר, ושתי החצוצרות נתקעות באמצע ומאריכות, כי מצוות היום בחצוצרות, בהיפוך מראש השנה (משנה ראש השנה ג, ג–ד).',
    ),
    falls: hd => fastDayForDate(hd) !== null || isTaanisEsther(hd),
  },
  {
    // The announcement of the Shekalim and the setting up of the tables in the provinces.
    eventId: 'shekalim_lishkah', heading: text('Shekalim · The announcement of 1 Adar', 'שקלים · השמעה באחד באדר'),
    note: text(
      'On 1 Adar the Beis Din announces that the half-shekel is due, and on 15 Adar the money-changers sit in the provinces. In a leap year the announcement is on 1 Adar II (Mishnah Shekalim 1:1–3; Mishnah Megillah 1:4).',
      'באחד באדר משמיעין על השקלים, ובחמישה עשר בו יושבים השולחנים במדינה. בשנה מעוברת ההשמעה היא באחד באדר שני (משנה שקלים א, א–ג; משנה מגילה א, ד).',
    ),
    falls: isShekalimAnnouncement,
  },
  {
    // Pras HaPesach on 1 Nissan and Pras HaChag on 1 Tishrei. Pras HaAtzeres on 21 Iyar is always a weekday, so it is a main event.
    eventId: 'shekalim_lishkah', heading: text('Terumas HaLishkah · Pras HaPesach and Pras HaChag', 'תרומת הלשכה · פרס הפסח ופרס החג'),
    note: text(
      'Three times in the year the Lishkah is emptied, fifteen days before each of the festivals: Pras HaPesach on 1 Nissan, Pras HaAtzeres on 21 Iyar and Pras HaChag on 1 Tishrei. The new Shekalim are taken for the public offerings (Mishnah Shekalim 3:1–2).',
      'בשלושה פרקים בשנה תורמים את הלשכה, חמישה עשר יום לפני כל רגל: פרס הפסח באחד בניסן, פרס העצרת בעשרים ואחד באייר ופרס החג באחד בתשרי. נוטלים מן השקלים לקרבנות הציבור (משנה שקלים ג, א–ב).',
    ),
    falls: isPrasHaPesachOrHaChag,
    stageId: 'shekalim_vault',
  },
  {
    eventId: 'shekalim_lishkah', heading: text('Shekalim · The money-changers’ tables', 'שקלים · שולחנות הצרפים'), note: SHEKALIM_ON_SHABBOS_NOTE,
    falls: hd => hd.isShabbos && isShekalimTables(hd),
    stageId: 'shekalim_tables',
  },
]

const KIDDUSH_HACHODESH: LiveRelatedEvent = {
  eventId: 'kiddush_hachodesh', stageId: null, title: text('Kiddush HaChodesh', 'קידוש החודש'),
}
const YOVEL: LiveRelatedEvent = {
  eventId: 'yovel', stageId: 'yovel_shofar', title: text('The shofar of Yovel', 'שופר של יובל'),
}

const SUKKOS_DRAWING_STAGE = 'sukkos_shiloach_drawing'

/** Shabbos morning of Sukkos: the water of the libation comes from the barrel filled on Friday, not from the Shiloach. */
const SUKKOS_SHABBOS_BARREL_STAGE = {
  stageId: 'sukkos_shabbos_barrel',
  title: text('The golden barrel of Shabbos', 'חבית הזהב של שבת'),
  source: text('Mishnah Sukkah 4:9–10', 'משנה סוכה ד, ט–י'),
}

/** On these days the Mishnah does not allow what the stage shows. */
function sukkosNote(hd: HebrewDate, stageId: string): LiveText | null {
  const night = stageId === 'sukkos_lampstands' || stageId === 'sukkos_torch_dance' || stageId === 'sukkos_trumpets'
  if (night && (hd.day === 15 || hd.isShabbos)) {
    return text(
      'The flute of the Beis HaSho’evah was not played on Shabbos or on the first day of Yom Tov (Mishnah Sukkah 5:1). On those nights there was no celebration.',
      'החליל של בית השואבה אינו דוחה לא את השבת ולא את יום טוב (משנה סוכה ה, א), ובלילות אלו לא התקיימה השמחה.',
    )
  }
  if (!hd.isShabbos) return null
  if (stageId === 'sukkos_shiloach_drawing') {
    return text(
      'For Shabbos the water was drawn on Friday and kept in a golden barrel (Mishnah Sukkah 4:10).',
      'לשבת היו ממלאים מערב שבת חבית של זהב מן השילוח ומניחים אותה בלשכה (משנה סוכה ד, י).',
    )
  }
  // The seventh day never falls on Shabbos in the fixed calendar.
  return stageId === 'sukkos_hoshanos' && hd.day !== 21
    ? text(
      'The willow was taken on Shabbos only when that was the seventh day (Mishnah Sukkah 4:3).',
      'הערבה דוחה את השבת רק כשחל יום שביעי של ערבה בשבת (משנה סוכה ד, ג).',
    )
    : null
}

// ---------------------------------------------------------------------------
// What is happening now
// ---------------------------------------------------------------------------

const NIGHT_EVENT_STAGE_IDS = new Set([
  'omer_night_reaping',
  'sukkos_lampstands',
  'sukkos_torch_dance',
  'sukkos_trumpets',
  'chanukah_menorah_miracle',
  'rc_night_watch',
])

const HOLY_DAY_NO_PRIVATE_OFFERING_NOTE = text(
  'No private vows or Semichah are brought on Shabbos or Yom Tov (Beitzah 19a; Shabbos 132b); the public sanctuary service is shown instead.',
  'אין מקריבין נדרים ונדבות ואין סומכין בשבת וביום טוב (ביצה יט ע״א; שבת קלב ע״ב); מוצגת כאן עבודת הציבור במקדש.',
)

const isNightEventStage = (stage: TimedStage): boolean =>
  stage.startMinute >= 18 * 60 || stage.startMinute > stage.endMinute || NIGHT_EVENT_STAGE_IDS.has(stage.stageId)

/**
 * The Hebrew date, the light and the service of the Mikdash for `date`.
 * Defaults to `Asia/Jerusalem` wall-clock time and real seasonal Jerusalem sunset rollover.
 */
export function getLiveMikdashMoment(
  date: Date = new Date(),
  options?: { timeZone?: LiveTimeZone },
): LiveMikdashMoment {
  const timeZone = options?.timeZone ?? JERUSALEM_TZ
  const wall = wallPartsFor(date, timeZone)
  const sun = jerusalemSunMinutes(wall.year, wall.month, wall.day)
  const sunsetMinute = timeZone === 'local' ? SUNSET_MINUTE : sun.sunset
  const hebrewDate = gregorianToHebrew(date, true, timeZone)
  const minute = wall.minuteOfDay
  const isAfterSunset = minute >= sunsetMinute
  const alosMinute = timeZone === 'local' ? toMinute('04:30') : Math.min(toMinute('04:30'), sun.sunrise - 72)
  const isNight = minute < alosMinute || isAfterSunset
  const holyDay = isHolyDay(hebrewDate)
  const lighting = lightingAt(minute, timeZone === 'local' ? undefined : sun)

  const today = EVENT_RULES.filter(rule => rule.falls(hebrewDate))
  const fast = fastDayForDate(hebrewDate)
  const notes: LiveText[] = fast ? [fast.note] : []
  const current = today.flatMap(rule => {
    const stage = rule.stages.find(candidate => contains(candidate, minute))
    if (!stage) return []
    // After seasonal sunset, never display daytime festival stages (which end at 17:59).
    if (isAfterSunset && !isNightEventStage(stage)) return []
    // Filter before choosing both the main scene and the secondary links.
    if (rule.eventId === 'sukkos') {
      const restriction = sukkosNote(hebrewDate, stage.stageId)
      if (restriction) {
        notes.push(restriction)
        // On Shabbos the morning drawing from the Shiloach becomes the prepared golden barrel (Mishnah Sukkah 4:9–10).
        if (stage.stageId === SUKKOS_DRAWING_STAGE) {
          return [{ rule, stage: { ...stage, ...SUKKOS_SHABBOS_BARREL_STAGE } }]
        }
        // The other restricted stages show the concurrent Shabbos service. An unknown stage would open the lamp-lighting scene.
        return []
      }
    }
    return [{ rule, stage }]
  })

  const yomKippur = isYomKippur(hebrewDate)
  const erevPesach = isErevPesach(hebrewDate)
  const pesachTamid = erevPesachTamid(hebrewDate)
  const earlyTamid = erevPesach && !isAfterSunset && contains(pesachTamid, minute)
  const yovelYear = isYovelYear(hebrewDate.year)
  const shown = yomKippur || earlyTamid ? undefined : current[0]
  const also: LiveRelatedEvent[] = current
    .filter(candidate => candidate !== shown)
    .map(({ rule, stage }) => ({ eventId: rule.eventId, stageId: stage.stageId, title: rule.heading }))

  for (const related of RELATED_EVENT_RULES) {
    if (!related.falls(hebrewDate)) continue
    also.push({ eventId: related.eventId, stageId: related.stageId ?? null, title: related.heading })
    notes.push(related.note)
  }
  if (hebrewDate.isRoshChodesh && lighting === 'twilight') also.push(KIDDUSH_HACHODESH)
  if (yomKippur && yovelYear) {
    also.push(YOVEL)
    notes.push(YOVEL_NOTE)
  }

  const base = {
    hebrewDate,
    lighting,
    shirShelYom: SHIR_SHEL_YOM[hebrewDate.dayOfWeek]!,
    trumpetSchedule: trumpetScheduleForHebrewDate(hebrewDate),
    observances: [
      ...OTHER_FESTIVALS.filter(festival => festival.falls(hebrewDate)).map(festival => festival.name),
      ...today.map(rule => rule.heading),
    ],
    also,
    notes,
    isYovelYear: yovelYear,
    featuredStory: featuredStoryForDate(hebrewDate),
  }
  const windowOf = ({ start, end, startMinute, endMinute }: LiveWindow): LiveWindow => {
    // What comes before the early Tamid of Erev Pesach ends when that begins.
    const cut = erevPesach && startMinute < pesachTamid.startMinute && endMinute >= pesachTamid.startMinute
    if (!cut) return { start, end, startMinute, endMinute }
    const last = pesachTamid.startMinute - 1
    return span(start, formatMinute(last))
  }

  if (yomKippur) {
    const night = isAfterSunset
      ? YOM_KIPPUR_NIGHT[0]
      : YOM_KIPPUR_NIGHT.find(candidate => contains(candidate, minute))
    if (night) return {
      ...base, kind: 'sequence', sequenceId: 'tamid', dailySlotId: night.id, stageId: night.id,
      stageIndex: DAILY_AVODAH_SLOTS.findIndex(slot => slot.id === night.id),
      window: windowOf(night), heading: YOM_KIPPUR_HEADING, title: night.title, description: night.description,
      source: text('Mishnah Yoma 1:6–8', 'משנה יומא א, ו–ח'),
    }
    const stage = YOM_KIPPUR_STAGES.find(candidate => contains(candidate, minute))!
    return {
      ...base, kind: 'sequence', sequenceId: 'yom_kippur', stageId: stage.stageId, stageIndex: stage.stageIndex,
      window: windowOf(stage), heading: YOM_KIPPUR_HEADING, title: stage.title, source: stage.source,
    }
  }

  if (shown) {
    const { rule, stage } = shown
    return {
      ...base, kind: 'event', eventId: rule.eventId, stageId: stage.stageId,
      window: windowOf(stage), heading: rule.heading, title: stage.title, source: stage.source,
    }
  }

  let remappedHolyDay = false
  let slotIndex = DAILY_AVODAH_SLOTS.findIndex(candidate =>
    earlyTamid ? candidate.id === 'daily_afternoon_tamid_menorah' : contains(candidate, minute))
  if (isAfterSunset) {
    // On Shabbos/Yom Tov after sunset: ALWAYS torchless night watch (never daytime offerings or torch-lit neilah).
    // On weekdays after sunset: keep evening Eivarim & gate-locking only during 17:30–19:59; otherwise night watch.
    const wantNeilah = !holyDay && minute >= toMinute('17:30') && minute < toMinute('20:00')
    const targetId: DailyAvodahSlotId = wantNeilah ? 'daily_evening_neilah' : 'daily_night_watch'
    slotIndex = DAILY_AVODAH_SLOTS.findIndex(candidate => candidate.id === targetId)
  } else if (holyDay && DAILY_AVODAH_SLOTS[slotIndex]?.id === 'daily_midday_korbanos') {
    // Beitzah 19a / Shabbos 132b: no private Korban Yachid or Semichah on Shabbos or Yom Tov (e.g. 15/21 Nissan, 22 Tishrei).
    slotIndex = DAILY_AVODAH_SLOTS.findIndex(candidate => candidate.id === 'daily_birkas_kohanim_shir')
    remappedHolyDay = true
    notes.push(HOLY_DAY_NO_PRIVATE_OFFERING_NOTE)
  }

  const slot = DAILY_AVODAH_SLOTS[slotIndex >= 0 ? slotIndex : 0]!
  if (slot.id === 'daily_night_watch' && hebrewDate.isShabbos) {
    notes.push(SHABBOS_NO_TORCH_INSPECTION_NOTE)
  }
  let rawWindow: LiveWindow = earlyTamid ? pesachTamid : slot
  if (slot.id === 'daily_night_watch' && isAfterSunset && sunsetMinute < rawWindow.startMinute) {
    rawWindow = span(formatMinute(sunsetMinute), rawWindow.end)
  } else if (slot.id === 'daily_afternoon_tamid_menorah' && sunsetMinute <= rawWindow.endMinute) {
    rawWindow = span(rawWindow.start, formatMinute(sunsetMinute - 1))
  }

  return {
    ...base, kind: 'sequence', sequenceId: 'tamid', dailySlotId: slot.id, description: earlyTamid ? pesachTamid.description : slot.description,
    lighting: isNight ? 'twilight' : remappedHolyDay ? lighting : slot.lighting,
    stageId: slot.id, stageIndex: slotIndex >= 0 ? slotIndex : 0,
    window: windowOf(rawWindow), heading: text('The daily Avodah', 'עבודת היום במקדש'), title: slot.title, source: slot.source,
  }
}
