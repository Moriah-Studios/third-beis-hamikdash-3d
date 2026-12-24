/**
 * Bilingual Local Learning Passport ("Sefer Masa'os") & Offline Classroom Modal.
 *
 * Standalone, lazy-loadable UI module:
 *   - Unified stacking (`z-index: var(--z-modal, 52)`)
 *   - Hidden with `hidden` (`display: none`) + `inert` when closed
 *   - Accessible ARIA dialog with Escape trap, focus loop, and focus restoration
 *   - 100% pure Hebrew (zero Latin `[A-Za-z]` in any Hebrew UI string)
 *   - Clickable quick-launch items for every Era, Vessel, Story, Playthrough & Shittah
 *   - One-click Offline Classroom Pre-Cache with live progress, cancel, clear, export & confirmed reset
 */
import '../styles/passport.css';
import { topDialog } from '../cinematic/flythrough';
import { getAccountSnapshot, resolvePassportMerge, subscribeAccount, type AccountSnapshot } from '../data/accountClient';
import { DATE_LOCALES } from './dateLocales';
import { SHARED_WORDS, accountErrorText } from './accountShared';
import type { TempleEraId } from '../data/eras';
import type { PlaythroughMenuId, StoryId } from '../data/grandeur';
import {
  baseLang,
  getLoadedLocale,
  getLocaleContent,
  getLocalePlaythroughs,
  getLocaleKeliTitle,
  isExtraLang,
  isRtlLang,
} from '../data/i18n';
import type { Lang } from '../data/i18n';
import { SHITTAH_CONTROLS, type ShittahOptions } from '../data/shittos';
import { isNativeApp, saveOrShareFile } from '../platform';
import type { InspectableKliId } from '../builders/keilimInspector';
import {
  PASSPORT_CATALOG,
  exportPassportJson,
  getPassportState,
  getPassportSummary,
  importPassportJson,
  resetPassport,
  subscribePassport,
  type PassportCatalogItem,
  type PassportState,
  type PassportSummary,
} from '../data/progressStore';
import {
  clearOfflineCache,
  detectFilteredOrOfflineNetwork,
  getOfflineCacheStatus,
  precacheForOfflineClassroom,
  setFilteredNetworkMode,
  type FilteredNetworkStatus,
  type OfflineCacheStatus,
  type OfflinePrecacheProgress,
} from '../engine/offlineCache';
import { scrollIntoLocalScrollParent } from './scrollGuard';

/** The names of the Shittos. The other names are in `PASSPORT_CATALOG`. */
const SHITTAH_ITEMS = SHITTAH_CONTROLS.map(({ key, en, he }): PassportCatalogItem<keyof ShittahOptions> => (
  { id: key, en: en.title, he: he.title }
));

// ---------------------------------------------------------------------------
// Public Interfaces
// ---------------------------------------------------------------------------

export interface PassportModalCallbacks {
  readonly onOpenEra?: (eraId: TempleEraId) => void;
  readonly onOpenStory?: (storyId: StoryId) => void;
  readonly onOpenKeilim?: (kliId: InspectableKliId) => void;
  readonly onOpenPlaythrough?: (playthroughId: PlaythroughMenuId) => void;
  readonly onOpenShittah?: (shittahKey: keyof ShittahOptions) => void;
  readonly onFilteredNetworkChange?: (filtered: boolean) => void;
  readonly onClose?: () => void;
}

export interface PassportModalController {
  readonly element: HTMLElement;
  readonly isOpen: boolean;
  open(options?: { focusOffline?: boolean }): void;
  close(): void;
  setLanguage(lang: Lang): void;
  refresh(): void;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Bilingual Copy: [English, Pure Hebrew (ZERO Latin characters)]
// ---------------------------------------------------------------------------

const CHECK_SVG = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 8.5 6.5 12 13 4.5"/></svg>';
const STAR_SVG = '<svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1l1.8 5.2L15 8l-5.2 1.8L8 15l-1.8-5.2L1 8l5.2-1.8z"/></svg>';
const EXPORT_SVG = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v8M4.5 6.5L8 10l3.5-3.5M2.5 12.5v1h11v-1"/></svg>';
const IMPORT_SVG = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 10V2M4.5 5.5L8 2l3.5 3.5M2.5 12.5v1h11v-1"/></svg>';

const WORDS = {
  kicker: ['Sefer Masa’os · Learning Passport', 'ספר מסעות · דרכון למידה'],
  title: ['Learning Passport & Offline Classroom', 'ספר מסעות והכנה לכיתה לא־מקוונת'],
  subtitle: [
    'Track your journey across all seven Sanctuaries, sacred vessels, stories, and halachic opinions — stored privately on this device.',
    'עקבו אחר המסע שלכם בשבע תקופות המקדש, בכלי הקודש, בסיפורים ובשיטות ההלכתיות. ההתקדמות נשמרת באופן פרטי במכשיר זה בלבד.',
  ],
  close: ['Close', 'סגירה'],
  masteryTitle: ['Overall Sefer Masa’os Mastery', 'שליטה כוללת בספר המסעות'],
  rankNovice: ['Oleh Regel · Beginner', 'עולה רגל · מתחיל'],
  rankExplorer: ['Har HaBayis Explorer', 'חוקר הר הבית'],
  rankScholar: ['Beis HaMikdash Scholar', 'תלמיד בית הבחירה'],
  rankMaster: ['Master of the Mikdash', 'בקי במעשה המקדש'],
  statSources: ['Torah Sources Read', 'מקורות שנקראו'],
  statBadges: ['Mitzvah Badges', 'אותות מצווה'],
  statShiurim: ['Shiurim Completed', 'שיעורים שהושלמו'],
  catEras: ['Seven Sanctuaries', 'שבע תקופות המקדש'],
  catKeilim: ['Sacred Vessels', 'כלי המקדש'],
  catStories: ['Animated Stories', 'סיפורי תנ״ך וגמרא'],
  catPlaythroughs: ['Interactive Playthroughs', 'מסלולי חוויה אינטראקטיביים'],
  catShittos: ['Halachic Shittos', 'שיטות ומחלוקות'],
  jumpHint: ['Open', 'פתיחה'],
  doneLabel: ['Completed', 'הושלם'],
  todoLabel: ['Not yet explored', 'טרם נצפה'],
  badgesHeading: ['Earned Mitzvah Badges', 'אותות מצווה שנצברו'],
  badgesEmpty: [
    'Complete steps in any Interactive Playthrough to earn permanent Mitzvah Badges here.',
    'השלימו שלבים במסלולי החוויה האינטראקטיביים כדי לצבור כאן אותות מצווה קבועים.',
  ],
  shiurimHeading: ['Completed 3D Shiurim', 'שיעורי תלת־ממד שהושלמו'],
  shiurimEmpty: [
    'Completed guided 3D Shiurim and quiz scores will appear here automatically.',
    'שיעורי תלת־ממד מודרכים וציוני מבדקים שתשלימו יופיעו כאן באופן אוטומטי.',
  ],
  offlineHeading: ['Offline Classroom & Filtered Network Mode', 'כיתה לא־מקוונת ורשת מסוננת'],
  offlineDesc: [
    'Pre-download the app shell, fonts, textures, and Jerusalem data so the entire classroom can explore smoothly without live internet.',
    'הורידו מראש את קובצי היישום, הגופנים, המרקמים ונתוני ירושלים כדי שהכיתה תוכל ללמוד בצורה חלקה גם ללא חיבור רשת פעיל.',
  ],
  prepareBtn: ['Prepare for Offline Classroom', 'הכנה לכיתה לא־מקוונת'],
  cancelBtn: ['Cancel Download', 'ביטול הורדה'],
  clearCacheBtn: ['Clear Cache', 'ניקוי מטמון'],
  clearCacheConfirmPrompt: [
    'Remove all downloaded offline classroom files from this device?',
    'להסיר את כל קובצי הכיתה הלא־מקוונת שהורדו למכשיר זה?',
  ],
  clearCacheConfirmBtn: ['Yes, Clear Cache', 'כן, נקה מטמון'],
  clearCacheCancelBtn: ['Keep Files', 'ביטול'],
  exportBtn: ['Export Progress', 'ייצוא התקדמות'],
  importBtn: ['Import Progress', 'ייבוא התקדמות'],
  resetBtn: ['Reset Progress', 'איפוס התקדמות'],
  filteredModeBtn: ['Filtered Network Mode', 'מצב רשת מסוננת'],
  filteredModeOn: ['Procedural Terrain: On', 'שטח מקומי (ללא אריחי רשת): פעיל'],
  filteredModeOff: ['Procedural Terrain: Auto', 'שטח מקומי: אוטומטי'],
  pillReady: ['Offline Ready', 'מוכן ללא רשת'],
  pillIncomplete: ['Update Needed', 'נדרש עדכון'],
  pillNotCached: ['Not Pre-Cached', 'טרם נשמר למטמון'],
  pillUnsupported: ['Cache Unavailable', 'מטמון לא זמין'],
  pillOnline: ['Online', 'מחובר לרשת'],
  pillOffline: ['Offline Mode', 'מצב לא־מקוון'],
  pillFiltered: ['Filtered Network Detected', 'זוהתה רשת מסוננת'],
  assetsUnit: ['files', 'קבצים'],
  mbUnit: ['MB', 'מ״ב'],
  kbUnit: ['KB', 'ק״ב'],
  cachedPrefix: ['Last prepared', 'הוכן לאחרונה'],
  cachingNow: ['Preparing classroom files…', 'מכין קובצי כיתה…'],
  cacheDone: ['Classroom offline pack is ready!', 'חבילת הכיתה הלא־מקוונת מוכנה לשימוש!'],
  cachePartial: ['Cached with some skipped files.', 'נשמר במטמון (חלק מן הקבצים דולגו).'],
  cacheCancelled: ['Offline download cancelled.', 'ההורדה הלא־מקוונת בוטלה.'],
  cacheCleared: ['Offline classroom cache cleared.', 'מטמון הכיתה הלא־מקוונת נוקה.'],
  cacheUnsupportedMsg: [
    'This browser context does not support Cache Storage (requires HTTPS or localhost).',
    'דפדפן זה אינו תומך באחסון מטמון לא־מקוון בסביבה הנוכחית.',
  ],
  exportedMsg: ['Progress exported as a local backup file.', 'ההתקדמות יוצאה כקובץ גיבוי מקומי.'],
  exportFallbackMsg: ['Progress backup copied to clipboard.', 'גיבוי ההתקדמות הועתק ללוח.'],
  exportFailedMsg: ['Could not export progress backup on this browser.', 'ייצוא גיבוי ההתקדמות נכשל בדפדפן זה.'],
  importedMsg: ['Progress backup imported and merged.', 'גיבוי ההתקדמות יובא ואוחד בהצלחה.'],
  importInvalidJsonMsg: ['That file is not valid JSON.', 'הקובץ אינו בפורמט נתונים תקין.'],
  importInvalidSchemaMsg: ['That file is not a valid Sefer Masa’os backup.', 'הקובץ אינו גיבוי תקין של ספר המסעות.'],
  importReadErrorMsg: ['Could not read the selected file.', 'לא ניתן לקרוא את הקובץ שנבחר.'],
  resetConfirmPrompt: [
    'Reset all local Sefer Masa’os progress and Mitzvah Badges on this device?',
    'לאפס את כל התקדמות ספר המסעות ואותות המצווה השמורים במכשיר זה?',
  ],
  resetConfirmBtn: ['Yes, Reset All', 'כן, אפס הכול'],
  resetCancelBtn: ['Keep Progress', 'ביטול'],
  resetDoneMsg: ['Learning Passport reset.', 'ספר המסעות אופס.'],
  privacyNote: [
    '100% local on this device · No accounts, no tracking, zero personal data.',
    'שמור מקומית במכשיר זה בלבד · ללא חשבונות, ללא מעקב וללא איסוף מידע אישי.',
  ],
  assetShell: ['App shell', 'מעטפת היישום'],
  assetFont: ['Typography & Hebrew fonts', 'גופנים ועברית'],
  assetTexture: ['Temple textures', 'מרקמי המקדש'],
  assetIcon: ['Application icons', 'סמלי היישום'],
  assetData: ['Jerusalem terrain data', 'נתוני ירושלים'],
  assetScript: ['Application bundle', 'קובצי יישום'],
} as const satisfies Record<string, readonly [string, string]>;

type WordKey = keyof typeof WORDS;

/** What the window says instead of "only on this device" while someone is signed in, because the progress is then also in the account. */
const SIGNED_IN_WORDS = {
  subtitle: {
    en: 'Track your journey across all seven Sanctuaries, sacred vessels, stories, and halachic opinions. Your progress is kept on this device and in your account.',
    he: 'עקבו אחר המסע שלכם בשבע תקופות המקדש, בכלי הקודש, בסיפורים ובשיטות ההלכתיות. ההתקדמות נשמרת במכשיר זה ובחשבון שלכם.',
    yi: 'גייט נאָך אייער נסיעה דורך אַלע זיבן תקופות, די הייליקע כלים, מעשיות און שיטות. דער פּראָגרעס ווערט געהאַלטן אויף דעם מכשיר און אין אייער קאָנטע.',
    fr: 'Suivez votre parcours à travers les sept Sanctuaires, les ustensiles sacrés, les récits et les avis halachiques. Vos progrès sont conservés sur cet appareil et dans votre compte.',
    ru: 'Отмечайте свой путь по семи Храмам, священной утвари, рассказам и галахическим мнениям. Успехи хранятся на этом устройстве и в вашем аккаунте.',
    es: 'Siga su recorrido por los siete Santuarios, los utensilios sagrados, los relatos y las opiniones halájicas. Su progreso se guarda en este dispositivo y en su cuenta.',
  },
  privacyNote: {
    en: 'You are signed in. This progress is kept on this device and synced to your account.',
    he: 'אתם מחוברים לחשבון. ההתקדמות נשמרת במכשיר זה ומסונכרנת עם החשבון שלכם.',
    yi: 'איר זענט אַריין אין קאָנטע. דער פּראָגרעס ווערט געהאַלטן אויף דעם מכשיר און געסינקט מיט אייער קאָנטע.',
    fr: 'Vous êtes connecté. Ces progrès sont conservés sur cet appareil et synchronisés avec votre compte.',
    ru: 'Вы вошли в аккаунт. Эти успехи хранятся на устройстве и синхронизируются с аккаунтом.',
    es: 'Ha iniciado sesión. Este progreso se guarda en este dispositivo y se sincroniza con su cuenta.',
  },
  privacyNotSynced: {
    en: 'You are signed in, but the last sync with your account failed. This progress is kept on this device.',
    he: 'אתם מחוברים לחשבון, אך הסנכרון האחרון נכשל. ההתקדמות נשמרת במכשיר זה.',
    yi: 'איר זענט אַריין אין קאָנטע, אָבער דער לעצטער סינק איז ניט געראָטן. דער פּראָגרעס ווערט געהאַלטן אויף דעם מכשיר.',
    fr: 'Vous êtes connecté, mais la dernière synchronisation a échoué. Ces progrès sont conservés sur cet appareil.',
    ru: 'Вы вошли в аккаунт, но последняя синхронизация не удалась. Эти успехи хранятся на устройстве.',
    es: 'Ha iniciado sesión, pero la última sincronización falló. Este progreso se guarda en este dispositivo.',
  },
  resetConfirmPrompt: {
    en: 'Reset the progress on this device? Your account keeps its own copy and brings it back at the next sync. To leave this device empty, sign out first.',
    he: 'לאפס את ההתקדמות במכשיר זה? בחשבון נשמר עותק, והוא יחזיר אותה בסנכרון הבא. כדי להשאיר את המכשיר ריק, צאו תחילה מן החשבון.',
    yi: 'אויסמעקן דעם פּראָגרעס אויף דעם מכשיר? די קאָנטע האַלט אַ קאָפּיע און ברענגט אים צוריק ביים קומענדיגן סינק. אויב דער מכשיר זאָל בלייבן ליידיג, גייט פריער אַרויס פון דער קאָנטע.',
    fr: 'Réinitialiser les progrès sur cet appareil ? Votre compte garde sa copie et la rétablira à la prochaine synchronisation. Pour laisser cet appareil vide, déconnectez-vous d’abord.',
    ru: 'Сбросить успехи на этом устройстве? В аккаунте остаётся копия, и при следующей синхронизации она вернётся. Чтобы устройство осталось пустым, сначала выйдите из аккаунта.',
    es: '¿Restablecer el progreso en este dispositivo? Su cuenta conserva una copia y la recuperará en la próxima sincronización. Para dejar vacío este dispositivo, cierre primero la sesión.',
  },
} as const satisfies Record<string, Readonly<Record<Lang, string>>>;

/** Pure Hebrew translations for all 28 canonical & era-adapted playthrough badges in `src/data/playthroughs.ts`. */
const MITZVAH_BADGE_HE: Readonly<Record<string, string>> = {
  'Korban Pesach': 'שה תמים לפסח',
  'Entered Tahor': 'טהרה ומורא מקדש',
  'Nesachim Seal': 'חותם נסכים',
  'Laws of Nesachim': 'דיני נסכים',
  'Azarah Hallel': 'הלל בשלוש כיתות',
  'Blood service': 'עבודת הדם',
  'Seder in Yerushalayim': 'ליל הסדר בירושלים',
  'Pesach with the group': 'פסח בחבורה',
  'Kiddush Yadayim': 'קידוש ידיים ורגליים',
  'Terumas HaDeshen': 'תרומת הדשן',
  'Tamid Shel Shachar': 'תמיד של שחר',
  'Ketores HaSamim': 'הקטרת הקטורת',
  'Birkas Kohanim': 'ברכת כהנים במקדש',
  'Seven Species Basket': 'טנא שבעת המינים',
  'Jerusalem Welcome': 'קבלת פנים בירושלים',
  'Honoring the pilgrims': 'כבוד העולים',
  'King Agrippas’s Honor': 'נשיאת הטנא על הכתף',
  'Basket on your shoulder': 'טנא על הכתף',
  'Mikra Bikkurim': 'מקרא ביכורים ולינה',
  'Goral LaHashem': 'גורל לה׳ בימין',
  'Bigdei Lavan': 'בגדי לבן טהורים',
  'Lifnei VeLifnim': 'עבודת לפני ולפנים',
  'Kapparah Sealed': 'לשון של זהורית לבנה',
  'Golden Shiloach Flask': 'צלוחית הזהב מהשילוח',
  'Drawing water in joy': 'שאיבת מים בששון',
  'Sha’ar HaMayim': 'תרועת שער המים',
  'Nisuch HaMayim': 'ניסוך המים במזבח',
  'Simchas Beis HaShoevah': 'שמחת בית השואבה',
  'Levite Night Watch': 'משמר הלילה של הלוויים',
  'Keeper of the Instruments': 'שומר כלי השיר',
  'The Cymbal’s Signal': 'אות הצלצל',
  'Song of the Day': 'שיר היום',
  'Blessing of the Watches': 'ברכת המשמרות',
  'A Table Never Empty': 'שולחן שאינו ריק',
  'Bazichei Levonah': 'בזיכי לבונה',
  'The Warm Bread': 'הלחם החם',
  'Seven Days Apart': 'שבעת ימי הפרשה',
  'Arches Upon Arches': 'קשתות על גבי קשתות',
  'Seven Sprinklings': 'שבע הזאות',
  'The Ashes of Purity': 'אפר הטהרה',
};

// Runtime guard ensuring 100% pure Hebrew (zero Latin letters) across all Hebrew copy.
for (const [key, pair] of Object.entries(WORDS)) {
  if (/[A-Za-z]/.test(pair[1])) {
    throw new Error(`Latin characters found in Hebrew UI copy for "${key}"`);
  }
}
for (const [enBadge, heBadge] of Object.entries(MITZVAH_BADGE_HE)) {
  if (/[A-Za-z]/.test(heBadge)) {
    throw new Error(`Latin characters found in Hebrew badge copy for "${enBadge}"`);
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const ESCAPE_MAP: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function esc(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ESCAPE_MAP[ch] ?? ch);
}

function w(lang: Lang, key: WordKey): string {
  return getLocaleContent(lang)?.passportWords[key] ?? WORDS[key][baseLang(lang) === 'he' ? 1 : 0];
}

/** The copy that depends on whether the progress also goes to an account. */
function accountCopy(lang: Lang, key: 'subtitle' | 'privacyNote' | 'resetConfirmPrompt', snap: AccountSnapshot): string {
  if (snap.status !== 'signed_in' || snap.passportMerge) return w(lang, key);
  if (key === 'privacyNote' && snap.syncStatus === 'error') return SIGNED_IN_WORDS.privacyNotSynced[lang];
  return SIGNED_IN_WORDS[key][lang];
}

/** The parts of the account this window shows. */
const accountViewOf = (snap: AccountSnapshot): string =>
  [snap.status, snap.passportMerge?.localOnly ?? '', snap.syncStatus === 'error'].join('|');

function formatRatio(completed: number, total: number, bare = false): string {
  return bare ? `${completed} / ${total}` : `<span dir="ltr">${completed} / ${total}</span>`;
}

function formatPct(pct: number): string {
  return `<span dir="ltr">${pct}%</span>`;
}

function formatBytes(bytes: number, lang: Lang): string {
  if (bytes <= 0) return `<span dir="ltr">0</span> ${esc(w(lang, 'kbUnit'))}`;
  if (bytes >= 1024 * 1024) {
    const mb = (bytes / (1024 * 1024)).toFixed(1);
    return `<span dir="ltr">${mb}</span> ${esc(w(lang, 'mbUnit'))}`;
  }
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `<span dir="ltr">${kb}</span> ${esc(w(lang, 'kbUnit'))}`;
}

function formatDate(iso: string | null, lang: Lang): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(DATE_LOCALES[lang], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso.slice(0, 10);
  }
}

function formatShortDate(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(DATE_LOCALES[lang], {
      month: 'short',
      day: 'numeric',
    }).format(d);
  } catch {
    return iso.slice(0, 10);
  }
}

const EXTRA_ASSET_LABELS: Readonly<Record<Lang, { audio: string; model: string }>> = {
  en: { audio: 'Temple audio', model: '3D model asset' },
  he: { audio: 'שמע המקדש', model: 'מודל תלת־ממד' },
  yi: { audio: 'קול פון בית המקדש', model: 'דריי־דימענסיע מאָדעל' },
  fr: { audio: 'Audio du Temple', model: 'Modèle 3D' },
  ru: { audio: 'Аудио Храма', model: '3D-модель' },
  es: { audio: 'Audio del Templo', model: 'Modelo 3D' },
};

function formatAssetLabel(url: string, lang: Lang): string {
  if (url.includes('/audio/') || /\.mp3(?:\?|$)/i.test(url)) return EXTRA_ASSET_LABELS[lang].audio;
  if (url.includes('/models/') || /\.glb(?:\?|$)/i.test(url)) return EXTRA_ASSET_LABELS[lang].model;
  if (baseLang(lang) === 'he' || getLocaleContent(lang)) {
    if (url.includes('/textures/')) return w(lang, 'assetTexture');
    if (url.includes('/icons/')) return w(lang, 'assetIcon');
    if (url.includes('/data/')) return w(lang, 'assetData');
    if (/\.(?:woff2?|ttf|otf)(?:\?|$)/i.test(url)) return w(lang, 'assetFont');
    if (/\.(?:js|mjs|css)(?:\?|$)/i.test(url)) return w(lang, 'assetScript');
    return w(lang, 'assetShell');
  }
  try {
    const parsed = new URL(url);
    return parsed.pathname.replace(/^\/+/, '') || '/';
  } catch {
    return url;
  }
}

const extraBadgeMaps = new Map<Lang, Map<string, string>>();
let badgeMapLoading = false;

function localizeBadge(rawBadge: string, lang: Lang): string {
  const extraHit = extraBadgeMaps.get(lang)?.get(rawBadge);
  if (extraHit) return extraHit;
  if (baseLang(lang) === 'he') {
    return MITZVAH_BADGE_HE[rawBadge] ?? rawBadge;
  }
  return rawBadge;
}

function rankKeyForPct(pct: number): WordKey {
  if (pct >= 85) return 'rankMaster';
  if (pct >= 50) return 'rankScholar';
  if (pct >= 20) return 'rankExplorer';
  return 'rankNovice';
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]):not([hidden]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

let modalCounter = 0;

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export function createPassportModal(
  container: HTMLElement,
  callbacks: PassportModalCallbacks = {},
  initialLang: Lang = 'en',
): PassportModalController {
  const uid = `pp-${++modalCounter}`;
  let lang: Lang = initialLang;
  let opened = false;
  let openFrame = 0;
  let returnFocus: HTMLElement | null = null;
  let confirmResetOpen = false;
  let confirmClearCacheOpen = false;
  let feedbackText = '';
  let feedbackTimer = 0;
  let mergeError = '';
  let accountView = accountViewOf(getAccountSnapshot());

  let passportState: PassportState = getPassportState();
  let passportSummary: PassportSummary = getPassportSummary();
  let cacheStatus: OfflineCacheStatus = {
    supported: true,
    cachedCount: 0,
    expectedCount: 0,
    missingCount: 0,
    stale: false,
    lastCachedIso: null,
    bytesEstimate: 0,
    ready: false,
    swActive: false,
  };
  let networkStatus: FilteredNetworkStatus = detectFilteredOrOfflineNetwork();

  let precacheAbort: AbortController | null = null;
  let precacheProgress: OfflinePrecacheProgress | null = null;

  const listeners = new AbortController();
  const { signal } = listeners;

  // Root overlay element (hidden + inert when closed per AGENTS.md)
  const root = document.createElement('div');
  root.className = 'pp-modal';
  root.hidden = true;
  root.inert = true;
  container.appendChild(root);

  const setFeedback = (msg: string): void => {
    feedbackText = msg;
    window.clearTimeout(feedbackTimer);
    if (msg) {
      feedbackTimer = window.setTimeout(() => {
        feedbackText = '';
        const el = root.querySelector<HTMLElement>('[data-pp-feedback]');
        if (el) el.textContent = '';
      }, 6000);
    }
    const el = root.querySelector<HTMLElement>('[data-pp-feedback]');
    if (el) el.textContent = msg;
  };

  const getFocusable = (): HTMLElement[] =>
    Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
      (el) => el.offsetParent !== null && !el.closest('[hidden]'),
    );

  const focusFirst = (): void => {
    const list = getFocusable();
    const first = list[0] ?? root.querySelector<HTMLElement>('.pp-dialog');
    first?.focus({ preventScroll: true });
  };

  const refreshCacheAndNetwork = async (): Promise<void> => {
    networkStatus = detectFilteredOrOfflineNetwork();
    cacheStatus = await getOfflineCacheStatus();
    if (!signal.aborted && opened) {
      updateOfflineSection();
    }
  };

  const updateOfflineProgressDom = (): void => {
    const wrap = root.querySelector<HTMLElement>('[data-pp-progress]');
    const fill = root.querySelector<HTMLElement>('[data-pp-progress-fill]');
    const bar = root.querySelector<HTMLElement>('[data-pp-progress-bar]');
    const counts = root.querySelector<HTMLElement>('[data-pp-progress-counts]');
    const size = root.querySelector<HTMLElement>('[data-pp-progress-size]');
    const urlEl = root.querySelector<HTMLElement>('[data-pp-progress-url]');
    if (!wrap || !fill || !bar || !counts || !size || !urlEl) return;

    if (!precacheProgress) {
      wrap.hidden = true;
      return;
    }

    wrap.hidden = false;
    const pct =
      precacheProgress.total > 0
        ? Math.min(100, Math.round((precacheProgress.completed / precacheProgress.total) * 100))
        : 0;
    fill.style.width = `${pct}%`;
    bar.setAttribute('aria-valuenow', String(pct));
    counts.innerHTML = `${esc(w(lang, 'cachingNow'))} ${formatRatio(
      precacheProgress.completed,
      precacheProgress.total,
    )}`;
    size.innerHTML = formatBytes(precacheProgress.bytesEstimate, lang);
    urlEl.textContent = formatAssetLabel(precacheProgress.currentUrl, lang);
  };

  /** Asked once, when someone signs in on a device that already holds other progress. */
  const renderMergeHtml = (): string => {
    const merge = getAccountSnapshot().passportMerge;
    if (!merge) return '';
    return `
      <section class="pp-confirm-bar" aria-labelledby="${uid}-merge">
        <p id="${uid}-merge">${esc(SHARED_WORDS.mergePrompt[lang].replace('{0}', String(merge.localOnly)))} ${esc(SHARED_WORDS.mergeHint[lang])}</p>
        ${mergeError ? `<p role="alert">${esc(mergeError)}</p>` : ''}
        <div class="pp-confirm-actions">
          <button type="button" class="pp-btn pp-btn-primary" data-pp-action="merge-yes">${esc(SHARED_WORDS.mergeYes[lang])}</button>
          <button type="button" class="pp-btn" data-pp-action="merge-no">${esc(SHARED_WORDS.mergeNo[lang])}</button>
        </div>
      </section>
    `;
  };

  const renderOfflineCardHtml = (): string => {
    const isCaching = precacheAbort !== null;
    // The app holds every file from the start, so there is nothing to download or to clear.
    const inApp = isNativeApp();
    const cachePillClass = inApp
      ? 'is-ready'
      : !cacheStatus.supported
        ? 'is-offline'
        : cacheStatus.ready
          ? 'is-ready'
          : 'is-warn';

    let cachePillText: string;
    if (inApp) {
      cachePillText = esc(w(lang, 'pillReady'));
    } else if (!cacheStatus.supported) {
      cachePillText = esc(w(lang, 'pillUnsupported'));
    } else if (cacheStatus.ready) {
      const dateStr = formatDate(cacheStatus.lastCachedIso, lang);
      const countPart = `<span dir="ltr">${cacheStatus.cachedCount}</span> ${esc(w(lang, 'assetsUnit'))}`;
      const sizePart = cacheStatus.bytesEstimate > 0 ? ` · ${formatBytes(cacheStatus.bytesEstimate, lang)}` : '';
      const datePart = dateStr ? ` · ${esc(w(lang, 'cachedPrefix'))}: ${esc(dateStr)}` : '';
      cachePillText = `${esc(w(lang, 'pillReady'))} · ${countPart}${sizePart}${datePart}`;
    } else if (cacheStatus.cachedCount > 0) {
      const ratioPart = cacheStatus.expectedCount > 0
        ? formatRatio(cacheStatus.cachedCount, cacheStatus.expectedCount)
        : `<span dir="ltr">${cacheStatus.cachedCount}</span>`;
      cachePillText = `${esc(w(lang, 'pillIncomplete'))} · ${ratioPart} ${esc(w(lang, 'assetsUnit'))}`;
    } else {
      cachePillText = esc(w(lang, 'pillNotCached'));
    }

    const netPillClass = networkStatus.offline
      ? 'is-offline'
      : networkStatus.filtered
        ? 'is-warn'
        : 'is-ready';
    const netPillLabel = networkStatus.offline
      ? w(lang, 'pillOffline')
      : networkStatus.filtered
        ? w(lang, 'pillFiltered')
        : w(lang, 'pillOnline');

    const progressPct =
      precacheProgress && precacheProgress.total > 0
        ? Math.min(100, Math.round((precacheProgress.completed / precacheProgress.total) * 100))
        : 0;

    return `
      <section class="pp-offline-card" data-pp-offline aria-label="${esc(w(lang, 'offlineHeading'))}">
        <div class="pp-offline-head">
          <h3>${esc(w(lang, 'offlineHeading'))}</h3>
          <div class="pp-status-pills">
            <span class="pp-pill ${cachePillClass}"><i class="pp-pill-dot" aria-hidden="true"></i>${cachePillText}</span>
            <span class="pp-pill ${netPillClass}"><i class="pp-pill-dot" aria-hidden="true"></i>${esc(netPillLabel)}</span>
          </div>
        </div>
        <p class="pp-offline-desc" ${inApp ? 'hidden' : ''}>${esc(w(lang, 'offlineDesc'))}</p>
        <div class="pp-offline-progress" data-pp-progress ${precacheProgress ? '' : 'hidden'}>
          <div class="pp-progress-meta">
            <span data-pp-progress-counts>${
              precacheProgress
                ? `${esc(w(lang, 'cachingNow'))} ${formatRatio(precacheProgress.completed, precacheProgress.total)}`
                : ''
            }</span>
            <span data-pp-progress-size>${
              precacheProgress ? formatBytes(precacheProgress.bytesEstimate, lang) : ''
            }</span>
          </div>
          <div class="pp-bar pp-bar-sm" data-pp-progress-bar role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progressPct}">
            <i class="pp-bar-fill" data-pp-progress-fill style="width: ${progressPct}%"></i>
          </div>
          <p class="pp-progress-url" data-pp-progress-url>${
            precacheProgress ? esc(formatAssetLabel(precacheProgress.currentUrl, lang)) : ''
          }</p>
        </div>
        <div class="pp-offline-actions">
          ${inApp ? '' : `<button
            type="button"
            class="pp-btn ${isCaching ? 'pp-btn-danger' : 'pp-btn-primary'}"
            data-pp-action="${isCaching ? 'cancel-cache' : 'prepare-cache'}"
            ${!cacheStatus.supported ? 'disabled' : ''}
          >${esc(w(lang, isCaching ? 'cancelBtn' : 'prepareBtn'))}</button>`}
          <button
            type="button"
            class="pp-btn"
            data-pp-action="toggle-filtered"
            aria-pressed="${networkStatus.manualOverride ? 'true' : 'false'}"
          >${esc(w(lang, networkStatus.manualOverride ? 'filteredModeOn' : 'filteredModeOff'))}</button>
          ${inApp ? '' : `<button
            type="button"
            class="pp-btn"
            data-pp-action="clear-cache-ask"
            ${isCaching || cacheStatus.cachedCount === 0 ? 'disabled' : ''}
          >${esc(w(lang, 'clearCacheBtn'))}</button>`}
          <button type="button" class="pp-btn" data-pp-action="export">${EXPORT_SVG}<span>${esc(w(lang, 'exportBtn'))}</span></button>
          <button type="button" class="pp-btn" data-pp-action="import">${IMPORT_SVG}<span>${esc(w(lang, 'importBtn'))}</span></button>
          <button type="button" class="pp-btn pp-btn-danger" data-pp-action="reset-ask">${esc(w(lang, 'resetBtn'))}</button>
          <input type="file" accept="application/json,.json" data-pp-import-file hidden aria-hidden="true" tabindex="-1" />
        </div>
        <div class="pp-confirm-bar" data-pp-confirm-cache ${confirmClearCacheOpen ? '' : 'hidden'}>
          <p>${esc(w(lang, 'clearCacheConfirmPrompt'))}</p>
          <div class="pp-confirm-actions">
            <button type="button" class="pp-btn pp-btn-danger" data-pp-action="clear-cache-confirm">${esc(w(lang, 'clearCacheConfirmBtn'))}</button>
            <button type="button" class="pp-btn" data-pp-action="clear-cache-cancel">${esc(w(lang, 'clearCacheCancelBtn'))}</button>
          </div>
        </div>
        <div class="pp-confirm-bar" data-pp-confirm ${confirmResetOpen ? '' : 'hidden'}>
          <p>${esc(accountCopy(lang, 'resetConfirmPrompt', getAccountSnapshot()))}</p>
          <div class="pp-confirm-actions">
            <button type="button" class="pp-btn pp-btn-danger" data-pp-action="reset-confirm">${esc(w(lang, 'resetConfirmBtn'))}</button>
            <button type="button" class="pp-btn" data-pp-action="reset-cancel">${esc(w(lang, 'resetCancelBtn'))}</button>
          </div>
        </div>
        <p class="pp-feedback" data-pp-feedback role="status" aria-live="polite">${esc(feedbackText)}</p>
        <p class="pp-privacy-note">${esc(accountCopy(lang, 'privacyNote', getAccountSnapshot()))}</p>
      </section>
    `;
  };

  // Capture before replacing either the whole dialog or its independently refreshed offline controls.
  const rememberFocus = (scope: HTMLElement) => {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !scope.contains(active)) return;
    const { ppAction, ppLaunch, ppId } = active.dataset;
    return () => {
      let action = ppAction;
      if (!confirmResetOpen && (action === 'reset-confirm' || action === 'reset-cancel')) action = 'reset-ask';
      if (!confirmClearCacheOpen && (action === 'clear-cache-confirm' || action === 'clear-cache-cancel')) action = 'clear-cache-ask';
      if (action === 'prepare-cache' || action === 'cancel-cache') action = precacheAbort ? 'cancel-cache' : 'prepare-cache';
      const control = getFocusable().find(({ dataset }) => action ? dataset.ppAction === action
        : ppId && dataset.ppLaunch === ppLaunch && dataset.ppId === ppId);
      const target = control ?? root.querySelector<HTMLElement>('h2');
      if (target) {
        scrollIntoLocalScrollParent(target, root, { block: 'nearest', pad: 12 });
        target.focus({ preventScroll: true });
      }
    };
  };

  const updateOfflineSection = (): void => {
    const existing = root.querySelector<HTMLElement>('[data-pp-offline]');
    if (!existing) return;
    const temp = document.createElement('div');
    temp.innerHTML = renderOfflineCardHtml().trim();
    const next = temp.firstElementChild;
    if (next) {
      const restore = rememberFocus(existing);
      existing.replaceWith(next);
      restore?.();
    }
  };

  const renderCategoryCard = (
    titleKey: WordKey,
    category: 'era' | 'keilim' | 'story' | 'playthrough' | 'shittah',
    items: readonly { readonly id: string; readonly en: string; readonly he: string }[],
    completedSet: ReadonlySet<string>,
    clickable: boolean,
    wide = false,
  ): string => {
    const doneCount = items.filter((item) => completedSet.has(item.id)).length;
    const total = items.length;
    const pct = total === 0 ? 0 : Math.round((doneCount / total) * 100);
    const arrow = isRtlLang(lang) ? '←' : '→';
    const localePack = getLoadedLocale(lang);
    const localizedLabel = (item: { readonly id: string; readonly en: string; readonly he: string }): string => {
      if (localePack) {
        if (category === 'era') return localePack.eras[item.id]?.name ?? (baseLang(lang) === 'he' ? item.he : item.en);
        if (category === 'keilim') return getLocaleKeliTitle(lang, item.id) ?? (baseLang(lang) === 'he' ? item.he : item.en);
        if (category === 'story') return localePack.stories[item.id] ?? (baseLang(lang) === 'he' ? item.he : item.en);
        if (category === 'playthrough') return localePack.playthroughs[item.id]?.title ?? (baseLang(lang) === 'he' ? item.he : item.en);
        if (category === 'shittah') return localePack.shittahControls[item.id]?.title ?? (baseLang(lang) === 'he' ? item.he : item.en);
      }
      return baseLang(lang) === 'he' ? item.he : item.en;
    };

    const listHtml = items
      .map((item) => {
        const done = completedSet.has(item.id);
        const label = localizedLabel(item);
        const statusHint = done ? w(lang, 'doneLabel') : w(lang, 'todoLabel');
        if (!clickable) {
          return `
            <li>
              <div class="pp-item-btn is-static ${done ? 'is-done' : ''}" title="${esc(label)}">
                <span class="pp-check" aria-hidden="true">${done ? CHECK_SVG : ''}</span>
                <span class="pp-item-text">${esc(label)}</span>
              </div>
            </li>
          `;
        }
        return `
          <li>
            <button
              type="button"
              class="pp-item-btn ${done ? 'is-done' : ''}"
              data-pp-launch="${category}"
              data-pp-id="${esc(item.id)}"
              aria-label="${esc(`${label} — ${statusHint} — ${w(lang, 'jumpHint')}`)}"
              title="${esc(label)}"
            >
              <span class="pp-check" aria-hidden="true">${done ? CHECK_SVG : ''}</span>
              <span class="pp-item-text">${esc(label)}</span>
              <span class="pp-item-go" aria-hidden="true">${arrow}</span>
            </button>
          </li>
        `;
      })
      .join('');

    return `
      <section class="pp-cat-card ${doneCount === total && total > 0 ? 'is-complete' : ''} ${wide ? 'is-wide' : ''}">
        <div class="pp-cat-head">
          <h3>${esc(w(lang, titleKey))}</h3>
          <span class="pp-cat-count">${formatRatio(doneCount, total)}</span>
        </div>
        <div class="pp-bar pp-bar-sm" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
          <i class="pp-bar-fill" style="width: ${pct}%"></i>
        </div>
        <ul class="pp-item-list">${listHtml}</ul>
      </section>
    `;
  };

  const render = (): void => {
    passportState = getPassportState();
    passportSummary = getPassportSummary();
    networkStatus = detectFilteredOrOfflineNetwork();

    const ensureExtraBadges = (): void => {
      if (!isExtraLang(lang) || extraBadgeMaps.has(lang) || badgeMapLoading || !passportState.mitzvahBadges.length) return;
      const ptPack = getLocalePlaythroughs(lang);
      if (!ptPack) return;
      badgeMapLoading = true;
      void import('../data/playthroughs').then(({ PLAYTHROUGHS }) => {
        const map = new Map<string, string>();
        for (const [ptId, spec] of Object.entries(PLAYTHROUGHS)) {
          const ov = ptPack.playthroughs[ptId];
          if (!ov) continue;
          for (const step of spec.steps) {
            const ovStep = ov.steps[step.id];
            if (!ovStep) continue;
            for (const ch of step.choices) {
              const enBadge = ch.badge?.en;
              const locBadge = ovStep.choices[ch.id]?.badge;
              if (enBadge && locBadge) map.set(enBadge, locBadge);
            }
          }
        }
        extraBadgeMaps.set(lang, map);
        if (opened && !signal.aborted) render();
      }).catch(() => undefined).finally(() => { badgeMapLoading = false; });
    };
    ensureExtraBadges();

    root.lang = lang;
    root.dir = isRtlLang(lang) ? 'rtl' : 'ltr';

    const erasSet = new Set<string>(passportState.erasVisited);
    const keilimSet = new Set<string>(passportState.keilimInspected);
    const storiesSet = new Set<string>(passportState.storiesWatched);
    const playthroughsSet = new Set<string>(passportState.playthroughsCompleted);
    const shittosSet = new Set<string>(passportState.shittosExplored);

    const rankLabel = w(lang, rankKeyForPct(passportSummary.overall.pct));

    const badgesHtml =
      passportState.mitzvahBadges.length > 0
        ? `<div class="pp-badge-wrap">${passportState.mitzvahBadges
            .map((badge) => `<span class="pp-badge-chip">${STAR_SVG}${esc(localizeBadge(badge, lang))}</span>`)
            .join('')}</div>`
        : `<p class="pp-empty">${esc(w(lang, 'badgesEmpty'))}</p>`;

    // A built-in Shiur also has a title in some languages beside English and Hebrew.
    const shiurTitle = (entry: (typeof passportState.shiurimCompleted)[number]): string => {
      const title = (baseLang(lang) === 'he' ? entry.titleHe : entry.titleEn) ?? entry.title;
      return getLocaleContent(lang)?.starterShiurim?.[title] ?? title;
    };
    const shiurimHtml =
      passportState.shiurimCompleted.length > 0
        ? `<ul class="pp-shiur-list">${passportState.shiurimCompleted
            .map(
              (entry) => `
                <li class="pp-shiur-row">
                  <span class="pp-shiur-title">${esc(shiurTitle(entry))}</span>
                  <span class="pp-shiur-meta">
                    ${entry.total > 0 ? `<span class="pp-shiur-score">${formatRatio(entry.score, entry.total)}</span>` : ''}
                    <span>${esc(formatShortDate(entry.dateIso, lang))}</span>
                  </span>
                </li>
              `,
            )
            .join('')}</ul>`
        : `<p class="pp-empty">${esc(w(lang, 'shiurimEmpty'))}</p>`;

    const restore = rememberFocus(root);
    root.innerHTML = `
      <div
        class="pp-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="${uid}-title"
        aria-describedby="${uid}-sub"
        tabindex="-1"
      >
        <header class="pp-head">
          <div class="pp-head-titles">
            <p class="pp-kicker">${esc(w(lang, 'kicker'))}</p>
            <h2 tabindex="-1" id="${uid}-title">${esc(w(lang, 'title')).replace('לא־מקוונת', '<span class="pp-nowrap">לא־מקוונת</span>')}</h2>
            <p id="${uid}-sub" class="pp-subtitle">${esc(accountCopy(lang, 'subtitle', getAccountSnapshot()))}</p>
          </div>
          <button
            type="button"
            class="pp-close"
            data-pp-action="close"
            aria-label="${esc(w(lang, 'close'))}"
            title="${esc(w(lang, 'close'))}"
          >×</button>
        </header>

        <div class="pp-body">
          ${renderMergeHtml()}
          <section class="pp-mastery" aria-label="${esc(w(lang, 'masteryTitle'))}">
            <div class="pp-mastery-top">
              <div class="pp-mastery-label">
                <strong>${esc(w(lang, 'masteryTitle'))}</strong>
                <span class="pp-rank-pill">${esc(rankLabel)}</span>
              </div>
              <div class="pp-mastery-nums">
                <span class="pp-mastery-pct">${formatPct(passportSummary.overall.pct)}</span>
                <span class="pp-mastery-ratio">${formatRatio(
                  passportSummary.overall.completed,
                  passportSummary.overall.total,
                )}</span>
              </div>
            </div>
            <div
              class="pp-bar"
              role="progressbar"
              aria-label="${esc(w(lang, 'masteryTitle'))}"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow="${passportSummary.overall.pct}"
            >
              <i class="pp-bar-fill" style="width: ${passportSummary.overall.pct}%"></i>
            </div>
            <div class="pp-stat-strip">
              <span class="pp-stat-chip">${esc(w(lang, 'statSources'))}: <b dir="ltr">${formatRatio(
                passportSummary.sourcesReadCount,
                passportSummary.sourcesTotalCount,
                true,
              )}</b></span>
              <span class="pp-stat-chip">${esc(w(lang, 'statBadges'))}: <b dir="ltr">${
                passportSummary.mitzvahBadgesCount
              }</b></span>
              <span class="pp-stat-chip">${esc(w(lang, 'statShiurim'))}: <b dir="ltr">${
                passportSummary.shiurimCompletedCount
              }</b></span>
            </div>
          </section>

          <div class="pp-categories">
            ${renderCategoryCard('catEras', 'era', PASSPORT_CATALOG.eras, erasSet, Boolean(callbacks.onOpenEra))}
            ${renderCategoryCard('catKeilim', 'keilim', PASSPORT_CATALOG.keilim, keilimSet, Boolean(callbacks.onOpenKeilim))}
            ${renderCategoryCard('catStories', 'story', PASSPORT_CATALOG.stories, storiesSet, Boolean(callbacks.onOpenStory))}
            ${renderCategoryCard('catPlaythroughs', 'playthrough', PASSPORT_CATALOG.playthroughs, playthroughsSet, Boolean(callbacks.onOpenPlaythrough))}
            ${renderCategoryCard('catShittos', 'shittah', SHITTAH_ITEMS, shittosSet, Boolean(callbacks.onOpenShittah), true)}
          </div>

          <div class="pp-achievements">
            <section class="pp-section-card">
              <h3>${esc(w(lang, 'badgesHeading'))}</h3>
              ${badgesHtml}
            </section>
            <section class="pp-section-card">
              <h3>${esc(w(lang, 'shiurimHeading'))}</h3>
              ${shiurimHtml}
            </section>
          </div>

          ${renderOfflineCardHtml()}
        </div>
      </div>
    `;
    restore?.();
  };

  // -------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------

  const answerMerge = async (choice: 'merge' | 'separate'): Promise<void> => {
    mergeError = '';
    await resolvePassportMerge(choice);
    if (signal.aborted || !opened) return;
    if (getAccountSnapshot().passportMerge) mergeError = accountErrorText(null, lang);
    render();
    if (!mergeError) root.querySelector<HTMLElement>(`#${uid}-title`)?.focus({ preventScroll: true });
  };

  const startPrecache = async (): Promise<void> => {
    if (precacheAbort) return;
    const controller = new AbortController();
    precacheAbort = controller;
    precacheProgress = {
      completed: 0,
      total: 1,
      currentUrl: '',
      bytesEstimate: 0,
      failedCount: 0,
    };
    updateOfflineSection();

    try {
      const result = await precacheForOfflineClassroom({
        manifestUrl: 'offline-manifest.json',
        concurrency: 4,
        signal: controller.signal,
        onProgress: (prog) => {
          precacheProgress = prog;
          updateOfflineProgressDom();
        },
      });
      precacheAbort = null;
      precacheProgress = null;
      cacheStatus = await getOfflineCacheStatus();
      networkStatus = detectFilteredOrOfflineNetwork();

      if (!result.supported) {
        feedbackText = w(lang, 'cacheUnsupportedMsg');
      } else if (result.aborted) {
        feedbackText = w(lang, 'cacheCancelled');
      } else if (result.failedCount > 0) {
        feedbackText = w(lang, 'cachePartial');
      } else {
        feedbackText = w(lang, 'cacheDone');
      }
      updateOfflineSection();
      setFeedback(feedbackText);
    } catch {
      precacheAbort = null;
      precacheProgress = null;
      cacheStatus = await getOfflineCacheStatus();
      feedbackText = w(lang, 'cachePartial');
      updateOfflineSection();
      setFeedback(feedbackText);
    }
  };

  const cancelPrecache = (): void => {
    if (!precacheAbort) return;
    precacheAbort.abort();
  };

  const handleClearCache = async (): Promise<void> => {
    await clearOfflineCache();
    cacheStatus = await getOfflineCacheStatus();
    feedbackText = w(lang, 'cacheCleared');
    updateOfflineSection();
    setFeedback(feedbackText);
  };

  const handleExport = async (): Promise<void> => {
    const json = exportPassportJson();
    try {
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      if (!(await saveOrShareFile(blob, 'mikdash-passport.json', 'application/json'))) throw new Error('The file was not saved');
      setFeedback(w(lang, 'exportedMsg'));
    } catch {
      try {
        await navigator.clipboard.writeText(json);
        setFeedback(w(lang, 'exportFallbackMsg'));
      } catch {
        setFeedback(w(lang, 'exportFailedMsg'));
      }
    }
  };

  const handleToggleFiltered = (): void => {
    const next = !networkStatus.manualOverride;
    setFilteredNetworkMode(next);
    networkStatus = detectFilteredOrOfflineNetwork();
    callbacks.onFilteredNetworkChange?.(networkStatus.shouldUseProceduralFallback);
    updateOfflineSection();
  };

  const open = (options?: { focusOffline?: boolean }): void => {
    if (!opened) {
      const active = document.activeElement;
      returnFocus =
        active instanceof HTMLElement && active !== document.body
          ? active
          : null;
    }
    confirmResetOpen = false;
    confirmClearCacheOpen = false;
    opened = true;
    root.hidden = false;
    root.inert = false;
    render();
    window.cancelAnimationFrame(openFrame);
    openFrame = window.requestAnimationFrame(() => root.classList.add('is-open'));
    if (options?.focusOffline) {
      const offlineCard = root.querySelector<HTMLElement>('[data-pp-offline]');
      if (offlineCard) scrollIntoLocalScrollParent(offlineCard, root, { block: 'center', pad: 12 });
      const prepareBtn = root.querySelector<HTMLElement>('[data-pp-action="prepare-cache"]:not(:disabled), [data-pp-action="cancel-cache"]');
      if (prepareBtn) prepareBtn.focus({ preventScroll: true });
      else focusFirst();
    } else {
      focusFirst();
    }
    void refreshCacheAndNetwork();
  };

  const close = (): void => {
    if (!opened) return;
    opened = false;
    confirmResetOpen = false;
    confirmClearCacheOpen = false;
    window.cancelAnimationFrame(openFrame);
    root.classList.remove('is-open');
    root.hidden = true;
    root.inert = true;
    const back = returnFocus;
    returnFocus = null;
    const launcher = back?.isConnected && !back.closest('[hidden], [inert]') && back.getClientRects().length
      ? back : document.querySelector<HTMLElement>('[data-rail="explore"]');
    launcher?.focus({ preventScroll: true });
    callbacks.onClose?.();
  };

  const handleClick = (event: MouseEvent): void => {
    if (event.target === root) {
      close();
      return;
    }
    const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(
      '[data-pp-action], [data-pp-launch]',
    );
    if (!target) return;

    const action = target.dataset.ppAction;
    if (action) {
      if (action === 'close') close();
      else if (action === 'merge-yes') void answerMerge('merge');
      else if (action === 'merge-no') void answerMerge('separate');
      else if (action === 'prepare-cache') void startPrecache();
      else if (action === 'cancel-cache') cancelPrecache();
      else if (action === 'clear-cache-ask') {
        confirmResetOpen = false;
        confirmClearCacheOpen = true;
        updateOfflineSection();
        root.querySelector<HTMLElement>('[data-pp-action="clear-cache-cancel"]')?.focus({ preventScroll: true });
      } else if (action === 'clear-cache-cancel') {
        closeConfirmPrompt();
      } else if (action === 'clear-cache-confirm') {
        confirmClearCacheOpen = false;
        void handleClearCache();
      }
      else if (action === 'toggle-filtered') handleToggleFiltered();
      else if (action === 'export') void handleExport();
      else if (action === 'import') {
        root.querySelector<HTMLInputElement>('[data-pp-import-file]')?.click();
      }
      else if (action === 'reset-ask') {
        confirmClearCacheOpen = false;
        confirmResetOpen = true;
        updateOfflineSection();
        root.querySelector<HTMLElement>('[data-pp-action="reset-cancel"]')?.focus({ preventScroll: true });
      } else if (action === 'reset-cancel') {
        closeConfirmPrompt();
      } else if (action === 'reset-confirm') {
        confirmResetOpen = false;
        resetPassport();
        feedbackText = w(lang, 'resetDoneMsg');
        render();
        setFeedback(feedbackText);
      }
      return;
    }

    const launch = target.dataset.ppLaunch;
    const id = target.dataset.ppId;
    if (!launch || !id) return;

    close();
    if (launch === 'era') callbacks.onOpenEra?.(id as TempleEraId);
    else if (launch === 'keilim') callbacks.onOpenKeilim?.(id as InspectableKliId);
    else if (launch === 'story') callbacks.onOpenStory?.(id as StoryId);
    else if (launch === 'playthrough') callbacks.onOpenPlaythrough?.(id as PlaythroughMenuId);
    else if (launch === 'shittah') callbacks.onOpenShittah?.(id as keyof ShittahOptions);
  };

  /** Close an open "are you sure" prompt and return to the button that opened it. False when none is open. */
  const closeConfirmPrompt = (): boolean => {
    const trigger = confirmResetOpen ? 'reset-ask' : confirmClearCacheOpen ? 'clear-cache-ask' : null;
    if (!trigger) return false;
    confirmResetOpen = false;
    confirmClearCacheOpen = false;
    updateOfflineSection();
    root.querySelector<HTMLElement>(`[data-pp-action="${trigger}"]`)?.focus({ preventScroll: true });
    return true;
  };

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (!opened || event.defaultPrevented || !root.contains(topDialog() ?? null)) return;
    // Keep native button activation intact, but never bubble shortcuts to the scene.
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!closeConfirmPrompt()) close();
    } else if (event.key === 'Tab') {
      const list = getFocusable();
      const first = list[0], last = list.at(-1);
      const active = document.activeElement;
      if (active === (event.shiftKey ? first : last) || !(active instanceof HTMLElement) || !list.includes(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus({ preventScroll: true });
      }
    }
  };

  const handleImportFile = async (input: HTMLInputElement): Promise<void> => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      const result = importPassportJson(raw);
      if (result.ok) {
        feedbackText = w(lang, 'importedMsg');
        render();
        setFeedback(feedbackText);
      } else {
        setFeedback(w(lang, result.error === 'invalid_json' ? 'importInvalidJsonMsg' : 'importInvalidSchemaMsg'));
      }
    } catch {
      setFeedback(w(lang, 'importReadErrorMsg'));
    }
  };

  root.addEventListener('change', (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.matches('[data-pp-import-file]')) {
      void handleImportFile(target);
    }
  }, { signal });
  root.addEventListener('click', handleClick, { signal });
  root.addEventListener('keydown', handleKeyDown, { signal });
  window.addEventListener('keydown', (event) => {
    if (!root.contains(event.target as Node)) handleKeyDown(event);
  }, { signal, capture: true });

  // Reflect live online/offline changes immediately while open.
  const onConnectivityChange = (): void => {
    networkStatus = detectFilteredOrOfflineNetwork();
    if (opened) updateOfflineSection();
  };
  window.addEventListener('online', onConnectivityChange, { signal });
  window.addEventListener('offline', onConnectivityChange, { signal });

  // Live updates if passport state changes while modal is open.
  const unsubscribePassport = subscribePassport(() => {
    if (opened) render();
  });
  const unsubscribeAccount = subscribeAccount((snap) => {
    const next = accountViewOf(snap);
    if (next === accountView) return;
    accountView = next;
    if (opened) render();
  });

  return {
    element: root,
    get isOpen(): boolean {
      return opened;
    },
    open,
    close,
    setLanguage(nextLang: Lang): void {
      lang = nextLang;
      if (opened) render();
    },
    refresh(): void {
      if (opened) {
        render();
        void refreshCacheAndNetwork();
      }
    },
    dispose(): void {
      precacheAbort?.abort();
      precacheAbort = null;
      unsubscribePassport();
      unsubscribeAccount();
      listeners.abort();
      window.cancelAnimationFrame(openFrame);
      window.clearTimeout(feedbackTimer);
      opened = false;
      root.remove();
    },
  };
}
