/**
 * Local Learning Passport ("Sefer Masa'os") state & persistence store.
 *
 * Strictly client-side (`localStorage` under `mikdash-passport-v1`), zero backend,
 * zero PII, and resilient when storage is unavailable or full.
 *
 * Every tracked catalog count is derived dynamically from the canonical data modules
 * (eras, stories, playthroughs, shittos, keilim, sources) without pulling heavy 3D
 * builders or lazy playthrough chunks into the initial startup bundle.
 */
import { TEMPLE_ERAS, type TempleEraId } from './eras';
import { PLAYTHROUGH_MENU, STORY_ID_ALIASES, STORY_MENU, type PlaythroughMenuId, type StoryId } from './grandeur';
import type { PlaythroughId } from './playthroughs';
import { SHITTAH_KEYS, type ShittahOptions } from './shittahDefaults';
import { SOURCE_LIBRARY, SOURCE_MAP } from './sourcesIndex';
import type { InspectableKliId } from '../builders/keilimInspector';

// ---------------------------------------------------------------------------
// Storage Key & Public Types
// ---------------------------------------------------------------------------

export const PASSPORT_STORAGE_KEY = 'mikdash-passport-v1';

export type ShittahControlKey = keyof ShittahOptions;

export interface ShiurCompletionEntry {
  /** The id of a built-in Shiur, or `link:<hash>` for one that came from a link. */
  readonly id: string;
  readonly title: string;
  readonly titleEn?: string;
  readonly titleHe?: string;
  readonly score: number;
  readonly total: number;
  readonly dateIso: string;
}

export interface PassportState {
  readonly version: 1;
  readonly updatedAtIso: string | null;
  readonly erasVisited: readonly TempleEraId[];
  readonly keilimInspected: readonly string[];
  readonly playthroughsCompleted: readonly string[];
  readonly mitzvahBadges: readonly string[];
  readonly storiesWatched: readonly StoryId[];
  readonly shittosExplored: readonly string[];
  readonly sourcesRead: readonly string[];
  readonly shiurimCompleted: readonly ShiurCompletionEntry[];
}

export interface CategoryProgress {
  readonly completed: number;
  readonly total: number;
  readonly pct: number;
}

export interface PassportSummary {
  readonly eras: CategoryProgress;
  readonly keilim: CategoryProgress;
  readonly stories: CategoryProgress;
  readonly playthroughs: CategoryProgress;
  readonly shittos: CategoryProgress;
  readonly overall: CategoryProgress;
  readonly sourcesReadCount: number;
  readonly sourcesTotalCount: number;
  readonly mitzvahBadgesCount: number;
  readonly shiurimCompletedCount: number;
}

export type PassportListener = (state: PassportState, summary: PassportSummary) => void;

export type BadgeInput = string | { readonly en: string; readonly he?: string };

export interface PassportCatalogItem<Id extends string = string> {
  readonly id: Id;
  readonly en: string;
  readonly he: string;
}

// ---------------------------------------------------------------------------
// Dynamic Catalog Sync (compile-time verified against canonical modules)
// ---------------------------------------------------------------------------

const ERA_ID_SET: ReadonlySet<string> = new Set(TEMPLE_ERAS.map((e) => e.id));
const STORY_ID_SET: ReadonlySet<string> = new Set(STORY_MENU.map((s) => s.id));

// Compile-time guarantee that PLAYTHROUGH_MENU stays 1:1 with PlaythroughId in playthroughs.ts.
const PLAYTHROUGH_ID_MAP: Record<PlaythroughId, true> = {
  oleh_regel_pesach: true,
  kohen_morning_payis: true,
  bikkurim_shavuos: true,
  yom_kippur_kohen_gadol: true,
  sukkos_simchas_beis_hashoevah: true,
  levi_duchan_watch: true,
  shabbos_watch_lechem: true,
  parah_adumah_kohen: true,
};
const _assertMenuMatchesPlaythroughs: readonly PlaythroughId[] = PLAYTHROUGH_MENU.map((p) => p.id);
void _assertMenuMatchesPlaythroughs;

// Compile-time guarantee that vessel IDs stay 1:1 with InspectableKliId in keilimInspector.ts
// without eagerly importing Three.js or builder geometry into the startup bundle.
const KEILIM_ID_ORDER: Record<InspectableKliId, true> = {
  aron_habris: true,
  solomon_cheruvim: true,
  menorah: true,
  shulchan: true,
  mizbeach_hazahav: true,
  kiyor: true,
  mizbeach_haolah: true,
  yam_shel_shlomo: true,
  bigdei_kehunah: true,
  chatzotzros_instruments: true,
  ketores_machtah: true,
  solomon_mechonah: true,
  mishkan_bronze_altar: true,
  yachin_boaz: true,
  nisuch_sefalim: true,
  double_paroches: true,
  magrefah: true,
  thirteen_shofaros: true,
  kalpi_goralos: true,
  shohevah_lampstands: true,
  sacred_measures: true,
  lechem_defusim: true,
  avtinas_machtesh: true,
  chavitin_pans: true,
  soreg_warning_stone: true,
  shiloach_inscription: true,
  beqa_weight: true,
  tyropoeon_gold_bell: true,
  trumpeting_stone_studio: true,
  magdala_stone_studio: true,
  upper_city_menorah_graffito: true,
  ketef_hinnom_scrolls: true,
  mishkan_yarns_specimen_tray: true,
  lb_copper_mirror: true,
  qeiyafa_limestone_shrine: true,
  shiloh_ceramic_pomegranate: true,
  shiloh_collared_rim_pithos: true,
  shiloh_limestone_altar_horn: true,
  tmsp_immer_yedayah_bullae: true,
  first_temple_weights_set: true,
  armon_hanatziv_capital: true,
  givati_ivory_plaque: true,
  mattityahu_antigonus_coin: true,
  yehud_yrslm_stamp_handles: true,
  daka_leyah_seal: true,
  qorban_chalk_vessel: true,
  kelei_even_studio: true,
  great_revolt_shekel_set: true,
  ophel_herodian_sundial: true,
  nikanor_ossuary: true,
  givon_jar_handle: true,
  simon_builder_ossuary: true,
  first_temple_officials_bullae: true,
  theodotus_inscription: true,
  shemen_hamishchah: true,
};

export const PASSPORT_ERA_IDS: readonly TempleEraId[] = TEMPLE_ERAS.map((e) => e.id);
export const PASSPORT_KEILIM_IDS: readonly InspectableKliId[] = Object.keys(
  KEILIM_ID_ORDER,
) as InspectableKliId[];
export const PASSPORT_STORY_IDS: readonly StoryId[] = STORY_MENU.map((s) => s.id);
export const PASSPORT_PLAYTHROUGH_IDS: readonly PlaythroughMenuId[] = PLAYTHROUGH_MENU.map(
  (p) => p.id,
);
export const PASSPORT_SHITTAH_KEYS: readonly ShittahControlKey[] = SHITTAH_KEYS;

const KEILIM_ID_SET: ReadonlySet<string> = new Set(PASSPORT_KEILIM_IDS);
const PLAYTHROUGH_ID_SET: ReadonlySet<string> = new Set(Object.keys(PLAYTHROUGH_ID_MAP));
const SHITTAH_KEY_SET: ReadonlySet<string> = new Set(PASSPORT_SHITTAH_KEYS);

const KEILIM_FALLBACK_LABELS: Readonly<Record<InspectableKliId, { readonly en: string; readonly he: string }>> = {
  aron_habris: { en: 'Aron HaBris', he: 'ארון הברית' },
  solomon_cheruvim: { en: 'Solomon’s Cheruvim', he: 'כרובי שלמה' },
  menorah: { en: 'Menorah', he: 'המנורה' },
  shulchan: { en: 'Shulchan & Lechem HaPanim', he: 'שולחן לחם הפנים' },
  mizbeach_hazahav: { en: 'Mizbeach HaZahav', he: 'מזבח הזהב' },
  kiyor: { en: 'Kiyor & Muchni', he: 'הכיור והמוכני' },
  mizbeach_haolah: { en: 'Mizbeach HaOlah', he: 'מזבח העולה' },
  yam_shel_shlomo: { en: 'Yam shel Shlomo', he: 'ים של שלמה' },
  bigdei_kehunah: { en: 'Bigdei Kehunah', he: 'בגדי כהונה' },
  chatzotzros_instruments: { en: 'Chatzotzros & Instruments', he: 'חצוצרות וכלי שיר' },
  ketores_machtah: { en: 'Machtah, Kaf & Mezarek', he: 'מחתה, כף ומזרק' },
  solomon_mechonah: { en: 'Wheeled Mechonah', he: 'המכונה והכיור' },
  mishkan_bronze_altar: { en: 'Mishkan Altar', he: 'מזבח המשכן' },
  yachin_boaz: { en: 'Yachin & Boaz', he: 'יכין ובועז' },
  nisuch_sefalim: { en: 'Sefalim & Shitin', he: 'ספלי הניסוך והשיתין' },
  double_paroches: { en: 'Double Paroches', he: 'שתי הפרוכות' },
  magrefah: { en: 'Magrefah', he: 'המגרפה' },
  thirteen_shofaros: { en: 'Thirteen Shofaros', he: 'שלושה עשר שופרות' },
  kalpi_goralos: { en: 'Kalpi & Goralos', he: 'הקלפי והגורלות' },
  shohevah_lampstands: { en: 'Sho’evah Lampstands', he: 'מנורות השואבה' },
  sacred_measures: { en: 'Sacred Measures', he: 'כלי המידות' },
  lechem_defusim: { en: 'Bread Molds', he: 'דפוסי הלחם' },
  avtinas_machtesh: { en: 'Avtinas Mortar', he: 'מכתשת בית אבטינס' },
  chavitin_pans: { en: 'Machavat & Marcheshet', he: 'מחבת ומרחשת' },
  soreg_warning_stone: { en: 'Soreg Warning Stone', he: 'אבן האזהרה של הסורג' },
  shiloach_inscription: { en: 'Shiloach Inscription', he: 'כתובת השילוח' },
  beqa_weight: { en: 'Beqa Weight', he: 'משקולת בקע' },
  tyropoeon_gold_bell: { en: 'Gold Bell', he: 'פעמון הזהב' },
  magdala_stone_studio: { en: 'Magdala Stone Replica', he: 'העתק אבן מגדל' },
  trumpeting_stone_studio: { en: 'Place of Trumpeting Stone', he: 'אבן בית התקיעה' },
  upper_city_menorah_graffito: { en: 'Upper City Menorah Graffito', he: 'חריטת המנורה מן הרובע היהודי' },
  ketef_hinnom_scrolls: { en: 'Ketef Hinnom Silver Scrolls', he: 'גלילי הכסף מכתף הינום' },
  mishkan_yarns_specimen_tray: { en: 'Sacred Dyes Specimen Tray', he: 'מגש דגימות צבעי המשכן' },
  lb_copper_mirror: { en: 'Bronze Hand Mirror', he: 'מראת נחושת וארד' },
  qeiyafa_limestone_shrine: { en: 'Khirbet Qeiyafa Shrine', he: 'תיבת האבן מחירבת קייפה' },
  shiloh_ceramic_pomegranate: { en: 'Tel Shiloh Pomegranate', he: 'רימון חרס מתל שילה' },
  shiloh_collared_rim_pithos: { en: 'Collared-Rim Pithos', he: 'פיטס שפת הצווארון' },
  shiloh_limestone_altar_horn: { en: 'Shiloh Altar Horn', he: 'קרן מזבח שילה' },
  tmsp_immer_yedayah_bullae: { en: 'Priestly Course Bullae', he: 'בולות משמרות כהונה' },
  first_temple_weights_set: { en: 'Judean Stone Weights', he: 'משקולות אבן יהודאיות' },
  armon_hanatziv_capital: { en: 'Proto-Aeolic Capital', he: 'כותרת תימורה' },
  givati_ivory_plaque: { en: 'Givati Ivory Plaque', he: 'לוחית שנהב מגבעתי' },
  mattityahu_antigonus_coin: { en: 'Antigonus Menorah Coin', he: 'פרוטת אנטיגונוס' },
  yehud_yrslm_stamp_handles: { en: 'Yehud & Yrslm Handles', he: 'ידיות יהד וירשלם' },
  daka_leyah_seal: { en: 'Daka LeYah Purity Seal', he: 'חותם דכא ליה' },
  qorban_chalk_vessel: { en: 'Qorban Chalk Vessel', he: 'כלי אבן קרבן' },
  kelei_even_studio: { en: 'Jerusalem Stone Vessels', he: 'כלי אבן קירטון' },
  great_revolt_shekel_set: { en: 'Great Revolt Shekels', he: 'שקלי המרד הגדול' },
  ophel_herodian_sundial: { en: 'Ophel Herodian Sundial', he: 'שעון השמש מן העופל' },
  nikanor_ossuary: { en: 'Nikanor Ossuary', he: 'גלוסקמת ניקנור' },
  givon_jar_handle: { en: 'Givon Jar Handle', he: 'ידית מגבעון' },
  simon_builder_ossuary: { en: 'Simon’s Ossuary', he: 'גלוסקמת שמעון' },
  first_temple_officials_bullae: { en: 'Officials’ Bullae', he: 'בולות השרים' },
  theodotus_inscription: { en: 'Theodotus Plaque', he: 'לוח תיאודוטוס' },
  shemen_hamishchah: { en: 'Anointing Oil (Shemen HaMishchah)', he: 'שמן המשחה' },
};

/** The names in the passport. Those of the Shittos are in passportModal.ts, because their words load with that window. */
export const PASSPORT_CATALOG = {
  eras: TEMPLE_ERAS.map(
    (era): PassportCatalogItem<TempleEraId> => ({
      id: era.id,
      en: era.en.name,
      he: era.he.name,
    }),
  ),
  keilim: PASSPORT_KEILIM_IDS.map((id): PassportCatalogItem<InspectableKliId> => {
    const src = SOURCE_MAP[id];
    const fallback = KEILIM_FALLBACK_LABELS[id];
    return {
      id,
      en: src?.titleEn ?? fallback.en,
      he: src?.titleHe ?? fallback.he,
    };
  }),
  stories: STORY_MENU.map(
    (story): PassportCatalogItem<StoryId> => ({
      id: story.id,
      en: story.en.title,
      he: story.he.title,
    }),
  ),
  playthroughs: PLAYTHROUGH_MENU.map(
    (pt): PassportCatalogItem<PlaythroughMenuId> => ({
      id: pt.id,
      en: pt.en.title,
      he: pt.he.title,
    }),
  ),
} as const;

// ---------------------------------------------------------------------------
// Internal State & Safe Persistence
// ---------------------------------------------------------------------------

interface MutablePassportState {
  version: 1;
  updatedAtIso: string | null;
  erasVisited: TempleEraId[];
  keilimInspected: string[];
  playthroughsCompleted: string[];
  mitzvahBadges: string[];
  storiesWatched: StoryId[];
  shittosExplored: string[];
  sourcesRead: string[];
  shiurimCompleted: ShiurCompletionEntry[];
}

function createEmptyState(): MutablePassportState {
  return {
    version: 1,
    updatedAtIso: null,
    erasVisited: [],
    keilimInspected: [],
    playthroughsCompleted: [],
    mitzvahBadges: [],
    storiesWatched: [],
    shittosExplored: [],
    sourcesRead: [],
    shiurimCompleted: [],
  };
}

function safeGetStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function dedupeStrings(raw: unknown, allowed?: ReadonlySet<string>): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    if (allowed && !allowed.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

const MAX_SHIURIM = 50;
const MAX_SHIUR_ID = 64;
const MAX_SHIUR_TITLE = 120;

/** Trim and cut to `max` characters, never inside a surrogate pair. */
function shortText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max).replace(/[\uD800-\uDBFF]$/, '').trimEnd() : '';
}

/** An ISO date that can be shown, or the present moment. */
function shiurDate(value: unknown): string {
  const text = shortText(value, 40);
  return text && Number.isFinite(Date.parse(text)) ? text : new Date().toISOString();
}

/**
 * Passport id of a Shiur that came from a link. It is made from the content alone, because the id
 * inside a link is free text and could name a built-in Shiur.
 */
export function sharedShiurId(content: string): string {
  let hash = 2166136261;
  for (let i = 0; i < content.length; i++) hash = Math.imul(hash ^ content.charCodeAt(i), 16777619);
  return `link:${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

/** Keep at most `MAX_SHIURIM`. The oldest Shiurim from links leave first, so that links cannot push out built-in ones. */
function capShiurim(entries: ShiurCompletionEntry[]): ShiurCompletionEntry[] {
  while (entries.length > MAX_SHIURIM) {
    const at = entries.findIndex(({ id }) => id.startsWith('link:'));
    entries.splice(Math.max(0, at), 1);
  }
  return entries;
}

function sanitizeShiurim(raw: unknown): ShiurCompletionEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: ShiurCompletionEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = shortText(rec.id, MAX_SHIUR_ID);
    const title = shortText(rec.title, MAX_SHIUR_TITLE);
    const titleEn = shortText(rec.titleEn, MAX_SHIUR_TITLE);
    const titleHe = shortText(rec.titleHe, MAX_SHIUR_TITLE);
    const score = typeof rec.score === 'number' && Number.isFinite(rec.score) ? Math.max(0, Math.round(rec.score)) : 0;
    const total = typeof rec.total === 'number' && Number.isFinite(rec.total) ? Math.max(0, Math.round(rec.total)) : 0;
    const dateIso = shiurDate(rec.dateIso);
    if (!id || !title || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      title,
      ...(titleEn ? { titleEn } : {}),
      ...(titleHe ? { titleHe } : {}),
      score: total > 0 ? Math.min(score, total) : score,
      total,
      dateIso,
    });
  }
  return capShiurim(out);
}

function parsePersistedState(raw: string | null): MutablePassportState {
  if (!raw) return createEmptyState();
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== 'object') return createEmptyState();
    return {
      version: 1,
      updatedAtIso: typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : null,
      erasVisited: dedupeStrings(parsed.erasVisited, ERA_ID_SET) as TempleEraId[],
      keilimInspected: dedupeStrings(parsed.keilimInspected, KEILIM_ID_SET),
      playthroughsCompleted: dedupeStrings(parsed.playthroughsCompleted, PLAYTHROUGH_ID_SET),
      mitzvahBadges: dedupeStrings(parsed.mitzvahBadges),
      storiesWatched: dedupeStrings(
        Array.isArray(parsed.storiesWatched)
          ? parsed.storiesWatched.map((id) => (typeof id === 'string' ? (STORY_ID_ALIASES[id] ?? id) : id))
          : parsed.storiesWatched,
        STORY_ID_SET,
      ) as StoryId[],
      shittosExplored: dedupeStrings(parsed.shittosExplored, SHITTAH_KEY_SET),
      sourcesRead: dedupeStrings(parsed.sourcesRead),
      shiurimCompleted: sanitizeShiurim(parsed.shiurimCompleted),
    };
  } catch {
    return createEmptyState();
  }
}

let state: MutablePassportState = loadFromStorage();
const listeners = new Set<PassportListener>();
let storageListenerAttached = false;

function loadFromStorage(): MutablePassportState {
  const storage = safeGetStorage();
  if (!storage) return createEmptyState();
  try {
    return parsePersistedState(storage.getItem(PASSPORT_STORAGE_KEY));
  } catch {
    return createEmptyState();
  }
}

function saveToStorage(): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    storage.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota / private-browsing storage errors gracefully.
  }
}

function snapshotState(): PassportState {
  return {
    version: 1,
    updatedAtIso: state.updatedAtIso,
    erasVisited: [...state.erasVisited],
    keilimInspected: [...state.keilimInspected],
    playthroughsCompleted: [...state.playthroughsCompleted],
    mitzvahBadges: [...state.mitzvahBadges],
    storiesWatched: [...state.storiesWatched],
    shittosExplored: [...state.shittosExplored],
    sourcesRead: [...state.sourcesRead],
    shiurimCompleted: state.shiurimCompleted.map((entry) => ({ ...entry })),
  };
}

function notifyListeners(): void {
  if (listeners.size === 0) return;
  const snap = snapshotState();
  const summary = computeSummary(snap);
  for (const fn of listeners) {
    try {
      fn(snap, summary);
    } catch {
      // Never let one subscriber break others.
    }
  }
}

function commitChange(): void {
  state.updatedAtIso = new Date().toISOString();
  saveToStorage();
  notifyListeners();
}

function ensureCrossTabSync(): void {
  if (storageListenerAttached || typeof window === 'undefined') return;
  storageListenerAttached = true;
  try {
    window.addEventListener('storage', (event) => {
      if (event.key !== PASSPORT_STORAGE_KEY) return;
      state = parsePersistedState(event.newValue);
      notifyListeners();
    });
  } catch {
    // Non-browser environment.
  }
}

function computeCategory(completed: number, total: number): CategoryProgress {
  const safeTotal = Math.max(0, total);
  const safeCompleted = Math.min(Math.max(0, completed), safeTotal);
  const pct = safeTotal === 0 ? 0 : Math.round((safeCompleted / safeTotal) * 100);
  return { completed: safeCompleted, total: safeTotal, pct };
}

function computeSummary(snap: PassportState): PassportSummary {
  const eras = computeCategory(
    snap.erasVisited.filter((id) => ERA_ID_SET.has(id)).length,
    PASSPORT_ERA_IDS.length,
  );
  const keilim = computeCategory(
    snap.keilimInspected.filter((id) => KEILIM_ID_SET.has(id)).length,
    PASSPORT_KEILIM_IDS.length,
  );
  const stories = computeCategory(
    snap.storiesWatched.filter((id) => STORY_ID_SET.has(id)).length,
    PASSPORT_STORY_IDS.length,
  );
  const playthroughs = computeCategory(
    snap.playthroughsCompleted.filter((id) => PLAYTHROUGH_ID_SET.has(id)).length,
    PASSPORT_PLAYTHROUGH_IDS.length,
  );
  const shittos = computeCategory(
    snap.shittosExplored.filter((key) => SHITTAH_KEY_SET.has(key)).length,
    PASSPORT_SHITTAH_KEYS.length,
  );

  const overallCompleted =
    eras.completed +
    keilim.completed +
    stories.completed +
    playthroughs.completed +
    shittos.completed;
  const overallTotal =
    eras.total + keilim.total + stories.total + playthroughs.total + shittos.total;

  return {
    eras,
    keilim,
    stories,
    playthroughs,
    shittos,
    overall: computeCategory(overallCompleted, overallTotal),
    sourcesReadCount: snap.sourcesRead.length,
    sourcesTotalCount: SOURCE_LIBRARY.length,
    mitzvahBadgesCount: snap.mitzvahBadges.length,
    shiurimCompletedCount: snap.shiurimCompleted.length,
  };
}

function normalizeBadge(badge: BadgeInput): string {
  return (typeof badge === 'string' ? badge : badge.en).trim();
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Return a clean, immutable snapshot of the student's local learning passport. */
export function getPassportState(): PassportState {
  return snapshotState();
}

/** Record that the learner visited one of the 6 Temple eras. */
export function recordEraVisited(id: TempleEraId): boolean {
  if (!ERA_ID_SET.has(id) || state.erasVisited.includes(id)) return false;
  state.erasVisited.push(id);
  commitChange();
  return true;
}

/** Record that the learner inspected a sacred vessel in Keilim 3D Studio. */
export function recordKeliInspected(id: InspectableKliId | string): boolean {
  const clean = id.trim();
  if (!clean || !KEILIM_ID_SET.has(clean) || state.keilimInspected.includes(clean)) return false;
  state.keilimInspected.push(clean);
  commitChange();
  return true;
}

/** Record an individual mitzvah badge earned during a playthrough. */
export function recordMitzvahBadge(badge: BadgeInput): boolean {
  const label = normalizeBadge(badge);
  if (!label || state.mitzvahBadges.includes(label)) return false;
  state.mitzvahBadges.push(label);
  commitChange();
  return true;
}

/** Record a completed Interactive Playthrough along with any earned mitzvah badges. */
export function recordPlaythroughCompleted(
  id: PlaythroughId | string,
  badges?: readonly BadgeInput[],
): boolean {
  const clean = id.trim();
  let changed = false;

  if (clean && PLAYTHROUGH_ID_SET.has(clean) && !state.playthroughsCompleted.includes(clean)) {
    state.playthroughsCompleted.push(clean);
    changed = true;
  }

  if (badges && badges.length > 0) {
    for (const rawBadge of badges) {
      const label = normalizeBadge(rawBadge);
      if (label && !state.mitzvahBadges.includes(label)) {
        state.mitzvahBadges.push(label);
        changed = true;
      }
    }
  }

  if (changed) commitChange();
  return changed;
}

/** Record that the learner watched one of the animated Tanach & Gemara stories. */
export function recordStoryWatched(id: StoryId): boolean {
  if (!STORY_ID_SET.has(id) || state.storiesWatched.includes(id)) return false;
  state.storiesWatched.push(id);
  commitChange();
  return true;
}

/** Record that the learner explored one of the 13 halachic Shittah controls. */
export function recordShittahExplored(key: ShittahControlKey | string): boolean {
  const clean = key.trim();
  if (!clean || !SHITTAH_KEY_SET.has(clean) || state.shittosExplored.includes(clean)) return false;
  state.shittosExplored.push(clean);
  commitChange();
  return true;
}

/** Record that the learner opened a Torah source entry (by canonical sourceId). */
export function recordSourceRead(sourceId: string): boolean {
  const clean = sourceId.trim();
  if (!clean || state.sourcesRead.includes(clean)) return false;
  state.sourcesRead.push(clean);
  commitChange();
  return true;
}

/** Record completion of a 3D Shiur / curriculum module (updates existing entry keeping best score). */
export function recordShiurCompleted(entry: ShiurCompletionEntry): boolean {
  const id = shortText(entry.id, MAX_SHIUR_ID);
  const title = shortText(entry.title, MAX_SHIUR_TITLE);
  const titleEn = shortText(entry.titleEn, MAX_SHIUR_TITLE);
  const titleHe = shortText(entry.titleHe, MAX_SHIUR_TITLE);
  if (!id || !title) return false;

  const total = Math.max(0, Math.round(Number.isFinite(entry.total) ? entry.total : 0));
  const rawScore = Math.max(0, Math.round(Number.isFinite(entry.score) ? entry.score : 0));
  const score = total > 0 ? Math.min(rawScore, total) : rawScore;
  const dateIso = shiurDate(entry.dateIso);

  const existingIdx = state.shiurimCompleted.findIndex((s) => s.id === id);
  if (existingIdx >= 0) {
    const prev = state.shiurimCompleted[existingIdx]!;
    const bestScore = Math.max(prev.score, score);
    const bestTotal = Math.max(prev.total, total);
    const nextTitleEn = titleEn || prev.titleEn;
    const nextTitleHe = titleHe || prev.titleHe;
    state.shiurimCompleted[existingIdx] = {
      id,
      title,
      ...(nextTitleEn ? { titleEn: nextTitleEn } : {}),
      ...(nextTitleHe ? { titleHe: nextTitleHe } : {}),
      score: bestTotal > 0 ? Math.min(bestScore, bestTotal) : bestScore,
      total: bestTotal,
      dateIso,
    };
  } else {
    state.shiurimCompleted.push({
      id,
      title,
      ...(titleEn ? { titleEn } : {}),
      ...(titleHe ? { titleHe } : {}),
      score,
      total,
      dateIso,
    });
    capShiurim(state.shiurimCompleted);
  }

  commitChange();
  return true;
}

/** Compute live per-category and overall mastery progress counts. */
export function getPassportSummary(): PassportSummary {
  return computeSummary(state);
}

/** Export the passport as pretty-printed, PII-free JSON for backup or teacher review. */
export function exportPassportJson(): string {
  const snap = snapshotState();
  const summary = computeSummary(snap);
  return JSON.stringify(
    {
      schema: 'mikdash-passport-v1',
      exportedAtIso: new Date().toISOString(),
      summary,
      progress: snap,
    },
    null,
    2,
  );
}

export type ImportPassportResult =
  | { readonly ok: true; readonly importedCount: number }
  | { readonly ok: false; readonly error: 'invalid_json' | 'invalid_schema' };

const MAX_IMPORT_BYTES = 1_000_000;
const MAX_IMPORTED_BADGES = 120;
const MAX_BADGE_LEN = 120;
const MAX_SOURCE_ID_LEN = 80;
const PROGRESS_ARRAY_KEYS = [
  'erasVisited',
  'keilimInspected',
  'playthroughsCompleted',
  'mitzvahBadges',
  'storiesWatched',
  'shittosExplored',
  'sourcesRead',
  'shiurimCompleted',
] as const;

function sanitizeBoundedStrings(raw: unknown, maxLen: number, maxCount: number, allowed?: ReadonlySet<string>): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (out.length >= maxCount) break;
    const clean = shortText(item, maxLen);
    if (!clean || seen.has(clean)) continue;
    if (allowed && !allowed.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

function mergeUnique<T extends string>(existing: T[], incoming: readonly T[]): void {
  const seen = new Set<string>(existing);
  for (const item of incoming) {
    if (seen.has(item)) continue;
    seen.add(item);
    existing.push(item);
  }
}

/**
 * Strictly validate and safely merge a JSON backup exported by `exportPassportJson()`
 * (or a raw persisted `mikdash-passport-v1` state object).
 * Rejects malformed JSON, unknown schemas, oversized payloads, and non-canonical IDs.
 */
export function importPassportJson(raw: string): ImportPassportResult {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'invalid_schema' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalid_json' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'invalid_schema' };
  }
  const envelope = parsed as Record<string, unknown>;
  const hasSchema = Object.prototype.hasOwnProperty.call(envelope, 'schema');
  if (hasSchema && envelope.schema !== PASSPORT_STORAGE_KEY) {
    return { ok: false, error: 'invalid_schema' };
  }

  let body: Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(envelope, 'progress')) {
    const prog = envelope.progress;
    if (!prog || typeof prog !== 'object' || Array.isArray(prog)) {
      return { ok: false, error: 'invalid_schema' };
    }
    body = prog as Record<string, unknown>;
  } else {
    body = envelope;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'version') && body.version !== 1) {
    return { ok: false, error: 'invalid_schema' };
  }
  const hasRecognizedArray = PROGRESS_ARRAY_KEYS.some(
    (key) => Object.prototype.hasOwnProperty.call(body, key) && Array.isArray(body[key]),
  );
  if (!hasRecognizedArray) {
    return { ok: false, error: 'invalid_schema' };
  }

  const erasVisited = dedupeStrings(body.erasVisited, ERA_ID_SET) as TempleEraId[];
  const keilimInspected = dedupeStrings(body.keilimInspected, KEILIM_ID_SET);
  const playthroughsCompleted = dedupeStrings(body.playthroughsCompleted, PLAYTHROUGH_ID_SET);
  const mitzvahBadges = sanitizeBoundedStrings(body.mitzvahBadges, MAX_BADGE_LEN, MAX_IMPORTED_BADGES);
  const storiesWatched = dedupeStrings(body.storiesWatched, STORY_ID_SET) as StoryId[];
  const shittosExplored = dedupeStrings(body.shittosExplored, SHITTAH_KEY_SET);
  const validSources = sanitizeBoundedStrings(body.sourcesRead, MAX_SOURCE_ID_LEN, SOURCE_LIBRARY.length)
    .filter((id) => Object.prototype.hasOwnProperty.call(SOURCE_MAP, id));
  const shiurimCompleted = sanitizeShiurim(body.shiurimCompleted);

  mergeUnique(state.erasVisited, erasVisited);
  mergeUnique(state.keilimInspected, keilimInspected);
  mergeUnique(state.playthroughsCompleted, playthroughsCompleted);
  mergeUnique(state.mitzvahBadges, mitzvahBadges);
  mergeUnique(state.storiesWatched, storiesWatched);
  mergeUnique(state.shittosExplored, shittosExplored);
  mergeUnique(state.sourcesRead, validSources);

  for (const entry of shiurimCompleted) {
    const existingIdx = state.shiurimCompleted.findIndex((s) => s.id === entry.id);
    if (existingIdx >= 0) {
      const prev = state.shiurimCompleted[existingIdx]!;
      const bestTotal = Math.max(prev.total, entry.total);
      const bestScore = Math.max(prev.score, entry.score);
      state.shiurimCompleted[existingIdx] = {
        id: prev.id,
        title: entry.title || prev.title,
        ...(entry.titleEn || prev.titleEn ? { titleEn: entry.titleEn || prev.titleEn } : {}),
        ...(entry.titleHe || prev.titleHe ? { titleHe: entry.titleHe || prev.titleHe } : {}),
        score: bestTotal > 0 ? Math.min(bestScore, bestTotal) : bestScore,
        total: bestTotal,
        dateIso: Date.parse(entry.dateIso) >= Date.parse(prev.dateIso) ? entry.dateIso : prev.dateIso,
      };
    } else {
      state.shiurimCompleted.push(entry);
    }
  }
  capShiurim(state.shiurimCompleted);

  commitChange();
  const importedCount =
    erasVisited.length +
    keilimInspected.length +
    playthroughsCompleted.length +
    mitzvahBadges.length +
    storiesWatched.length +
    shittosExplored.length +
    validSources.length +
    shiurimCompleted.length;
  return { ok: true, importedCount };
}

let applyingRemoteMerge = false;

/** True while `mergePassportState` is notifying listeners, so cloud sync does not echo back a redundant PUT. */
export function isApplyingRemoteMerge(): boolean {
  return applyingRemoteMerge;
}

/**
 * Union-merge a remote synced passport snapshot into local state without losing local progress.
 * Returns true if local state gained at least one new entry or improved Shiur score.
 */
export function mergePassportState(remote: Partial<PassportState> | null | undefined): boolean {
  if (!remote || typeof remote !== 'object') return false;
  const eras = dedupeStrings(remote.erasVisited, ERA_ID_SET) as TempleEraId[];
  const keilim = dedupeStrings(remote.keilimInspected, KEILIM_ID_SET);
  const playthroughs = dedupeStrings(remote.playthroughsCompleted, PLAYTHROUGH_ID_SET);
  const badges = sanitizeBoundedStrings(remote.mitzvahBadges, MAX_BADGE_LEN, MAX_IMPORTED_BADGES);
  const stories = dedupeStrings(remote.storiesWatched, STORY_ID_SET) as StoryId[];
  const shittos = dedupeStrings(remote.shittosExplored, SHITTAH_KEY_SET);
  const sources = sanitizeBoundedStrings(remote.sourcesRead, MAX_SOURCE_ID_LEN, SOURCE_LIBRARY.length)
    .filter((id) => Object.prototype.hasOwnProperty.call(SOURCE_MAP, id));
  const shiurim = sanitizeShiurim(remote.shiurimCompleted);

  const before = snapshotState();
  const prevLen =
    before.erasVisited.length + before.keilimInspected.length + before.playthroughsCompleted.length +
    before.mitzvahBadges.length + before.storiesWatched.length + before.shittosExplored.length +
    before.sourcesRead.length + before.shiurimCompleted.length;

  mergeUnique(state.erasVisited, eras);
  mergeUnique(state.keilimInspected, keilim);
  mergeUnique(state.playthroughsCompleted, playthroughs);
  mergeUnique(state.mitzvahBadges, badges);
  mergeUnique(state.storiesWatched, stories);
  mergeUnique(state.shittosExplored, shittos);
  mergeUnique(state.sourcesRead, sources);

  let shiurChanged = false;
  for (const entry of shiurim) {
    const existingIdx = state.shiurimCompleted.findIndex((s) => s.id === entry.id);
    if (existingIdx >= 0) {
      const prev = state.shiurimCompleted[existingIdx]!;
      const bestTotal = Math.max(prev.total, entry.total);
      const bestScore = Math.max(prev.score, entry.score);
      const clampedScore = bestTotal > 0 ? Math.min(bestScore, bestTotal) : bestScore;
      const nextDate = Date.parse(entry.dateIso) >= Date.parse(prev.dateIso) ? entry.dateIso : prev.dateIso;
      if (clampedScore !== prev.score || bestTotal !== prev.total || nextDate !== prev.dateIso) {
        shiurChanged = true;
      }
      state.shiurimCompleted[existingIdx] = {
        id: prev.id,
        title: entry.title || prev.title,
        ...(entry.titleEn || prev.titleEn ? { titleEn: entry.titleEn || prev.titleEn } : {}),
        ...(entry.titleHe || prev.titleHe ? { titleHe: entry.titleHe || prev.titleHe } : {}),
        score: clampedScore,
        total: bestTotal,
        dateIso: nextDate,
      };
    } else {
      state.shiurimCompleted.push(entry);
      shiurChanged = true;
    }
  }
  capShiurim(state.shiurimCompleted);

  const afterLen =
    state.erasVisited.length + state.keilimInspected.length + state.playthroughsCompleted.length +
    state.mitzvahBadges.length + state.storiesWatched.length + state.shittosExplored.length +
    state.sourcesRead.length + state.shiurimCompleted.length;
  const changed = afterLen !== prevLen || shiurChanged;
  if (changed) {
    applyingRemoteMerge = true;
    try {
      commitChange();
    } finally {
      applyingRemoteMerge = false;
    }
  }
  return changed;
}

/** Clear all local learning passport data and notify listeners. */
export function resetPassport(): void {
  state = createEmptyState();
  const storage = safeGetStorage();
  if (storage) {
    try {
      storage.removeItem(PASSPORT_STORAGE_KEY);
    } catch {
      // Ignore storage errors gracefully.
    }
  }
  notifyListeners();
}

/** Subscribe to any local or cross-tab passport update. Returns an unsubscribe callback. */
export function subscribePassport(fn: PassportListener): () => void {
  ensureCrossTabSync();
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
