/**
 * Feedback, issue and suggestion reporter.
 *
 * The visitor writes a report and presses one button. The page sends it to the
 * site's own feedback endpoint (`/api/feedback`, or `VITE_FEEDBACK_ENDPOINT`),
 * which files the public report (title, details, Torah source, 3D context) and
 * routes any optional name and email privately to the site owner alone. The
 * visitor sees only a thank-you. When the endpoint is not reachable from the
 * host, the public report can be copied as plain Markdown instead (without
 * private contact details, screenshots or logs).
 *
 * Every word is written once for each language. In Hebrew no Latin letter is
 * shown in the interface or written into the report text. The only Latin text
 * is data that cannot be translated: the link back to the view, the browser
 * string and the technical id of a source.
 */

import type { PresentDayMode } from '../builders/presentDayMount';
import type { LightingChoice } from '../cinematic/flythrough';
import {
  baseLang, getLoadedLocale, getLocaleContent, getLocaleKeliName, getLocaleMisc, getLocalePlaythroughs, isRtlLang, type Lang as AppLang,
} from '../data/i18n';
import type { FestivalEventSpec } from '../data/events';
import type { LiveMikdashMoment } from '../data/liveSchedule';
import type { AvodahSequence } from '../data/sequences';
import type { AvodahRealismMode } from '../data/sequencesMeta';
import { AMAH_STANDARDS, type AmahStandardId } from '../data/units';
import { consoleSnapshot } from '../engine/consoleCapture';
import { makeScreenshot, type FeedbackScreenshot } from './feedbackScreenshot';
import { guideTitle, liveMomentTitle } from './hud';
import type { KedushahZone } from './minimap';
import type { PlaythroughPlayMode } from './playthroughOverlay';
import { apiFetch } from '../platform';
import { scrollIntoLocalScrollParent } from './scrollGuard';
import { VISUAL_CONTEXT_LENSES, type VisualContextLensState } from './sourcesView';
import { t } from './words';

export type FeedbackCategory = 'torah' | 'visual' | 'bug' | 'suggestion';

type Point = readonly [number, number, number];

/** What the scene shows, as plain facts. The dialog writes them in the language of the page: see `describeScene`. */
export interface FeedbackScene {
  readonly location: { readonly at: KedushahZone; readonly lookingAt: KedushahZone };
  readonly cameraAmos: { readonly position: Point; readonly look: Point; readonly fov: number };
  readonly cameraMeters: { readonly position: Point; readonly look: Point };
  readonly navigationMode: {
    readonly by: 'vr' | 'studio' | 'story' | 'playthrough' | 'tour' | 'film' | 'walk' | 'explore';
    readonly playthroughMode?: PlaythroughPlayMode;
    readonly cutaway: boolean;
    readonly classroom: boolean;
  };
  readonly activeActivity: {
    readonly story?: { readonly id: string; readonly storyTitle: string; readonly sceneCountLabel: string; readonly sceneTitle: string } | null;
    readonly playthrough?: { readonly id: string; readonly title: string; readonly stepLabel: string; readonly stationName: string } | null;
    readonly tour?: { readonly id: string; readonly tourTitle: string; readonly stopTitle: string } | null;
    readonly kli?: { readonly id: string; readonly shortTitle: Readonly<Record<'en' | 'he', string>> } | null;
    /** The hour that the calendar gives, and whether the scene shows it. */
    readonly live?: { readonly moment: LiveMikdashMoment; readonly following: boolean } | null;
  };
  /** The open sequence or festival, and the number of its stage from 0. */
  readonly sequence?: { readonly guide: AvodahSequence | FestivalEventSpec; readonly stage: number } | null;
  readonly lighting: { readonly hour: number; readonly choice: LightingChoice; readonly night: boolean; readonly liveClock: boolean };
  readonly amahStandard: AmahStandardId;
  readonly overlays: {
    readonly today: PresentDayMode;
    /** 0..1 */
    readonly todayOpacity: number;
    /** Text keys of `t()`: the switches that are on, and those that the viewer turned off. */
    readonly on: readonly string[];
    readonly off: readonly string[];
    readonly realism: AvodahRealismMode | null;
    readonly lenses: VisualContextLensState;
  };
}

export interface FeedbackContext {
  /** A link that opens the exact camera view and scene. */
  shareUrl: string;
  era: string;
  eraId?: string;
  location?: string;
  cameraAmos?: string;
  cameraMeters?: string;
  navigationMode?: string;
  activeActivity?: string;
  lighting?: string;
  amahStandard?: string;
  shittahSummary: string;
  shittahParam?: string;
  sequenceSummary: string;
  overlays?: string;
  quality: string;
  renderer?: string;
  appVersion?: string;
  pageUrl?: string;
  timestamp?: string;
  lang: AppLang;
  sourceId?: string | null;
  sourceTitle?: string | null;
  /** When it is given, the dialog writes the text fields of the same names from it. The Unreal HUD sends only text. */
  scene?: FeedbackScene;
}

type Lang = FeedbackContext['lang'];

// ---------------------------------------------------------------------------
// Words: [English, Hebrew]
// ---------------------------------------------------------------------------

const WORDS = {
  heading: ['Feedback, Issues & Suggestions', 'משוב, דיווח על תקלות והצעות'],
  kicker: ['Third Beis HaMikdash', 'בית המקדש השלישי'],
  lede: [
    'Help us make the model more accurate and more beautiful. Your report goes straight to the team. No account is needed.',
    'עזרו לנו לדייק את הדגם ולשפר אותו. הדיווח מגיע ישירות אל הצוות, ואין צורך בחשבון.',
  ],
  close: ['Close', 'סגירה'],
  type: ['Type of report', 'סוג הפנייה'],
  torah: ['Torah / Halachic Accuracy', 'דיוק תורני והלכתי'],
  visual: ['3D Visual / Realism', 'נראות ומודל תלת־ממד'],
  bug: ['Bug / Performance', 'תקלה או ביצועים'],
  suggestion: ['Feature Suggestion', 'הצעה לשיפור ורעיון'],
  torahHint: [
    'A measure, source, shittah or halachic detail that looks wrong or is missing.',
    'מידה, מקור, שיטה או פרט הלכתי שנראים שגויים או חסרים.',
  ],
  visualHint: [
    'Materials, lighting, proportions or anything that does not look real.',
    'חומרים, תאורה, יחסים או כל דבר שאינו נראה מציאותי.',
  ],
  bugHint: [
    'Something broken, slow or not working on your device.',
    'משהו שבור, איטי או שאינו פועל במכשיר שלכם.',
  ],
  suggestionHint: [
    'An idea for a new view, source, shittah or feature.',
    'רעיון לתצוגה, למקור, לשיטה או ליכולת חדשה.',
  ],
  shortTitle: ['Short title', 'כותרת קצרה'],
  required: ['required', 'חובה'],
  titlePlaceholder: ['In one line: what is this about?', 'בשורה אחת: על מה הפנייה?'],
  titleError: ['Please add a short title.', 'נא להוסיף כותרת קצרה.'],
  details: ['Details', 'פרטים'],
  detailsPlaceholder: ['What did you see, and what did you expect to see?', 'מה ראיתם, ומה ציפיתם לראות?'],
  source: ['Torah source (mareh makom)', 'מראה מקום'],
  optional: ['optional', 'לא חובה'],
  sourcePlaceholder: ['For example: Rambam, Hilchos Beis HaBechirah 1:5', 'לדוגמה: רמב״ם, הלכות בית הבחירה א, ה'],
  sourceFeatured: ['Most helpful for this type of report', 'הכי מועיל בסוג פנייה זה'],
  regarding: ['About this detail', 'בנוגע לפרט'],
  removeSubject: ['Remove', 'הסרה'],
  attach: ['Include current 3D view link, device & version info', 'צירוף קישור לזווית המצלמה הנוכחית ופרטי מכשיר וגרסה'],
  privateFiles: ['Private attachments · Admins only', 'קבצים פרטיים · למנהלים בלבד'],
  captureView: ['Capture current 3D view', 'צילום התצוגה התלת־ממדית הנוכחית'],
  uploadImage: ['Upload image', 'העלאת תמונה'],
  pasteHint: ['You can also paste a screenshot here. Check for personal information before sending.', 'אפשר גם להדביק כאן צילום מסך. לפני השליחה בדקו שאין בו מידע אישי.'],
  imagePreview: ['Attached screenshot', 'צילום המסך המצורף'],
  removeImage: ['Remove screenshot', 'הסרת צילום המסך'],
  kb: ['KB', 'ק״ב'],
  imageBusy: ['Preparing screenshot…', 'צילום המסך בהכנה…'],
  imageError: ['Could not attach this image. Choose a PNG, JPEG or WebP file.', 'לא ניתן לצרף את התמונה. בחרו קובץ תמונה מסוג פנג, ג׳ייפג או ווב־פי.'],
  captureError: ['Could not capture the view. Upload or paste a screenshot instead.', 'לא ניתן לצלם את התצוגה. אפשר להעלות או להדביק צילום מסך.'],
  includeConsole: ['Include private browser console log (entries: {0}) — visible to admins only', 'צירוף יומן הדפדפן הפרטי (רשומות: {0}) — למנהלים בלבד'],
  previewConsole: ['Review console log', 'עיון ביומן הדפדפן'],
  emptyConsole: ['No entries to send.', 'אין רשומות לשליחה.'],
  filesFailed: ['Your report was sent, but the private attachments could not be saved.', 'הדיווח נשלח אך שמירת הקבצים הפרטיים נכשלה.'],
  attached: ['Attached', 'מצורף'],
  nothingAttached: ['Nothing will be attached.', 'לא יצורף דבר.'],
  viewLink: ['Camera view link', 'קישור לזווית המצלמה'],
  location: ['Location', 'מיקום'],
  mode: ['Mode', 'מצב'],
  camera: ['Camera', 'מצלמה'],
  lighting: ['Lighting', 'תאורה'],
  activity: ['Active', 'פעיל'],
  amah: ['Amah', 'שיעור אמה'],
  overlays: ['Overlays', 'שכבות'],
  era: ['Era', 'תקופה'],
  shittah: ['Shittah', 'שיטה'],
  sequence: ['Sequence', 'סדר עבודה'],
  quality: ['Quality', 'איכות'],
  version: ['Version', 'גרסה'],
  device: ['Device', 'מכשיר'],
  renderer: ['Renderer', 'מנוע תצוגה'],
  detail: ['Detail', 'פרט'],
  language: ['Language', 'שפה'],
  languageName: ['English', 'עברית'],
  submit: ['Send Feedback', 'שליחת משוב'],
  sending: ['Sending...', 'שולח...'],
  copy: ['Copy Report', 'העתקת הדיווח'],
  privateHeading: ['Private contact — sent only to the site owner', 'פרטי קשר — נשלחים בפרטיות אך ורק למנהל האתר'],
  privateSub: [
    'Never published with your report. Leave blank to stay completely anonymous.',
    'אינם מתפרסמים לעולם יחד עם הדיווח. אפשר להשאיר ריק כדי להישאר בעילום שם.',
  ],
  name: ['Your name', 'שם'],
  namePlaceholder: ['Optional', 'לא חובה'],
  email: ['Your email address', 'כתובת דואר אלקטרוני'],
  emailPlaceholder: ['Optional (for reply)', 'לא חובה — רק אם תרצו לקבל מענה'],
  emailError: ['Please enter a valid email address.', 'נא להזין כתובת דואר אלקטרוני תקינה.'],
  privacyNotice: [
    'Public feedback: the title and details below may be visible publicly — please do not put personal information in them. Your optional name and email below go privately only to the site owner.',
    'משוב פומבי: הכותרת והפרטים שלמטה עשויים להיות גלויים לציבור — נא לא לכלול בהם מידע אישי. השם וכתובת הדואר האלקטרוני שלמטה נשלחים בפרטיות אך ורק למנהל האתר.',
  ],
  note: [
    'Title & details may be listed publicly; optional name & email are sent privately only to the site owner.',
    'הכותרת והפרטים עשויים להתפרסם; השם וכתובת הדואר האלקטרוני נשלחים בפרטיות אך ורק למנהל האתר.',
  ],
  copied: ['Copied to clipboard', 'הדיווח הועתק ללוח'],
  copyFailed: ['Copying is not available here. Please select the text of your report and copy it by hand.', 'ההעתקה אינה זמינה כאן. אפשר לסמן את הטקסט של הדיווח ולהעתיק אותו ידנית.'],
  unavailable: [
    'Direct submission isn’t available from this host yet — you can copy your formatted report below.',
    'שליחה ישירה אינה זמינה משרת זה כעת — ניתן להעתיק את הדיווח המלא למטה.',
  ],
  rateLimited: [
    'Too many reports were sent from this connection. Please wait a few minutes, or copy your report below.',
    'נשלחו יותר מדי דיווחים מהחיבור הזה. נא להמתין כמה דקות, או להעתיק את הדיווח למטה.',
  ],
  sendFailed: [
    'We could not send your report right now. Please try again in a moment, or copy your report below.',
    'לא הצלחנו לשלוח את הדיווח כעת. נא לנסות שוב בעוד רגע, או להעתיק את הדיווח למטה.',
  ],
  thanksTitle: ['Thank you! Your feedback has been received.', 'תודה! המשוב שלך התקבל.'],
  thanksBody: [
    'Every report helps make the model more accurate. We read each one with care.',
    'כל דיווח עוזר לדייק את הדגם. אנו קוראים כל דיווח בעיון.',
  ],
  thanksContactNotDelivered: [
    'Your feedback was saved, but your private contact details could not be delivered — please contact us directly if you need a reply.',
    'המשוב שלך נשמר, אך לא ניתן היה להעביר את פרטי הקשר הפרטיים — אם נדרש מענה, נא ליצור קשר ישירות.',
  ],
  done: ['Done', 'סגירה'],
  // Report text
  rTitle: ['Title', 'כותרת'],
  rCategory: ['Category', 'סוג הפנייה'],
  rDescription: ['Description', 'תיאור'],
  rSource: ['Torah source (mareh makom)', 'מראה מקום'],
  rDetail: ['Detail', 'פרט'],
  rView: ['3D view', 'זווית התלת־ממד'],
  rViewOpen: ['Open this exact view', 'פתיחת הזווית המדויקת'],
  rContext: ['Scene & Reproducibility', 'מצב התצוגה ונתוני שחזור'],
  rLocation: ['Location', 'מיקום במקדש'],
  rMode: ['Navigation mode', 'מצב ניווט'],
  rActivity: ['Active experience', 'פעילות נוכחית'],
  rCameraAmos: ['Camera (amos)', 'מצלמה (באמות)'],
  rCameraMeters: ['Camera (meters)', 'מצלמה (במטרים)'],
  rLighting: ['Time & lighting', 'שעה ותאורה'],
  rAmah: ['Amah standard', 'שיעור אמה'],
  rShittahParam: ['Shittah query', 'פרמטר שיטות'],
  rOverlays: ['Active overlays', 'שכבות ומצבים פעילים'],
  rPageUrl: ['Page URL', 'כתובת הדף'],
  rTimestamp: ['Timestamp (UTC)', 'חותמת זמן'],
  rTech: ['Device & Version', 'מכשיר וגרסה'],
  rVersion: ['App version', 'גרסת האפליקציה'],
  rDevice: ['Device', 'מכשיר'],
  rRenderer: ['Renderer', 'מנוע תצוגה'],
  rScreen: ['Screen', 'מסך'],
  rViewport: ['Viewport', 'גודל החלון'],
  rBrowser: ['Browser', 'דפדפן'],
  rNone: ['No description was written.', 'לא נכתב תיאור.'],
  tagTorah: ['Torah accuracy', 'דיוק תורני'],
  tagVisual: ['Visual', 'נראות'],
  tagBug: ['Bug', 'תקלה'],
  tagSuggestion: ['Suggestion', 'הצעה'],
} as const satisfies Record<string, readonly [string, string]>;

type Key = keyof typeof WORDS;

for (const [key, pair] of Object.entries(WORDS)) {
  if (/\p{Script=Latin}/u.test(pair[1])) throw new Error(`Latin letters in the Hebrew text of "${key}"`);
}

const word = (lang: Lang, key: Key): string =>
  getLocaleContent(lang)?.feedbackWords[key] ?? WORDS[key][isRtlLang(lang) ? 1 : 0];

export { word as feedbackWord };

// ---------------------------------------------------------------------------
// The scene in words
// ---------------------------------------------------------------------------

interface SceneWords {
  readonly eraId: string;
  readonly level: string;
  readonly lookingAt: string;
  readonly story: string;
  readonly playthrough: string;
  readonly playthroughModes: Readonly<Record<PlaythroughPlayMode, string>>;
  readonly following: string;
  readonly notFollowing: string;
  readonly night: string;
  readonly liveClock: string;
  readonly off: string;
  readonly position: string;
  readonly look: string;
  readonly fov: string;
}

const SCENE_WORDS: Readonly<Record<Lang, SceneWords>> = {
  en: {
    eraId: 'Era ID', level: 'Level {0}', lookingAt: '{0} → looking at {1}', story: '3D Story Theater', playthrough: 'Playthrough',
    playthroughModes: { first_person: '1st Person', overhead: 'Overhead', story: 'Story' },
    following: 'scene follows it', notFollowing: 'scene does not follow it', night: 'Night', liveClock: 'Live Jerusalem clock', off: 'off',
    position: 'pos', look: 'look', fov: 'fov',
  },
  he: {
    eraId: 'מזהה התקופה', level: 'מדרגה {0}', lookingAt: '{0}, במבט אל {1}', story: 'תיאטרון סיפור בתלת־ממד', playthrough: 'מסלול חוויה',
    playthroughModes: { first_person: 'גוף ראשון', overhead: 'מבט על', story: 'סיפור' },
    following: 'התצוגה לפי השעה', notFollowing: 'התצוגה אינה לפי השעה', night: 'לילה', liveClock: 'לפי השעון בירושלים', off: 'כבוי',
    position: 'עמדה', look: 'מבט', fov: 'זווית ראייה',
  },
  yi: {
    eraId: 'צייכן פון דער תקופה', level: 'מדרגה {0}', lookingAt: '{0}, מיט אַ בליק אויף {1}', story: '3־די סיפור־טעאַטער', playthrough: 'מיני־רייזע',
    playthroughModes: { first_person: 'פערזענליך', overhead: 'פון אויבן', story: 'סיפור' },
    following: 'די סצענע גייט לויט דער שעה', notFollowing: 'די סצענע גייט נישט לויט דער שעה', night: 'נאַכט', liveClock: 'לויטן זייגער אין ירושלים', off: 'אויסגעלאָשן',
    position: 'אָרט', look: 'בליק', fov: 'זעווינקל',
  },
  fr: {
    eraId: 'Identifiant de l’époque', level: 'Niveau {0}', lookingAt: '{0} → regard vers {1}', story: 'Théâtre de récits 3D', playthrough: 'Mini-parcours',
    playthroughModes: { first_person: '1re pers.', overhead: 'Survol', story: 'Récit' },
    following: 'la scène suit l’heure', notFollowing: 'la scène ne suit pas l’heure', night: 'Nuit', liveClock: 'Horloge de Jérusalem en direct', off: 'désactivé',
    position: 'position', look: 'regard', fov: 'champ',
  },
  ru: {
    eraId: 'Код эпохи', level: 'Уровень {0}', lookingAt: '{0} → взгляд: {1}', story: '3D-театр сюжетов', playthrough: 'Мини-сценарий',
    playthroughModes: { first_person: 'От 1-го лица', overhead: 'Сверху', story: 'История' },
    following: 'сцена следует этому часу', notFollowing: 'сцена не следует этому часу', night: 'Ночь', liveClock: 'Текущее время Иерусалима', off: 'выкл.',
    position: 'позиция', look: 'взгляд', fov: 'угол обзора',
  },
  es: {
    eraId: 'Identificador de la época', level: 'Nivel {0}', lookingAt: '{0} → mirando hacia {1}', story: 'Teatro de relatos en 3D', playthrough: 'Mini recorrido',
    playthroughModes: { first_person: '1.ª persona', overhead: 'Vista aérea', story: 'Relato' },
    following: 'la escena sigue esta hora', notFollowing: 'la escena no sigue esta hora', night: 'Noche', liveClock: 'Reloj de Jerusalén en vivo', off: 'desactivado',
    position: 'posición', look: 'mirada', fov: 'campo de visión',
  },
};

for (const lang of ['he', 'yi'] as const) {
  if (/\p{Script=Latin}/u.test(JSON.stringify(Object.values(SCENE_WORDS[lang]).map((v) => (typeof v === 'string' ? v : Object.values(v)))))) {
    throw new Error(`Latin letters in the scene words of "${lang}"`);
  }
}

const AMAH_IDS = Object.keys(AMAH_STANDARDS) as AmahStandardId[];

const amahName = (lang: Lang, id: AmahStandardId): string => {
  const options = getLoadedLocale(lang)?.shittahControls.amahStandard?.options;
  const local = Array.isArray(options)
    ? (options as readonly string[])[AMAH_IDS.indexOf(id)]
    : (options as Readonly<Record<string, string>> | undefined)?.[id];
  return local ?? AMAH_STANDARDS[id].label[baseLang(lang)];
};

/** "Live: 14 Teves 5787 · Morning Tamid (scene follows it)", in the language of the page. */
export function describeLive(live: { readonly moment: LiveMikdashMoment; readonly following: boolean }, lang: Lang): string {
  const words = SCENE_WORDS[lang];
  const { moment, following } = live;
  return `${t(lang, 'timeLive')}: ${moment.hebrewDate.formatted[lang]} · ${liveMomentTitle(moment, lang)} (${following ? words.following : words.notFollowing})`;
}

/**
 * The facts of the scene as text. In Hebrew and Yiddish a title that has no translation is left out rather than shown in Latin
 * letters: the link to the view still names it.
 */
export function describeScene(scene: FeedbackScene, lang: Lang): Required<Pick<FeedbackContext,
  'location' | 'cameraAmos' | 'cameraMeters' | 'navigationMode' | 'activeActivity' | 'sequenceSummary' | 'lighting' | 'amahStandard' | 'overlays'>> {
  const words = SCENE_WORDS[lang];
  const eff = baseLang(lang);
  const rtl = isRtlLang(lang);
  const pure = (text: string | undefined): string => (text && !(rtl && /\p{Script=Latin}/u.test(text)) ? text : '');
  const join = (parts: readonly (string | undefined)[], between = ' · '): string => parts.map(pure).filter(Boolean).join(between);
  /** The id tells the team which one it was. It is Latin data, so a Hebrew page goes without it. */
  const id = (text: string): string => (rtl ? '' : ` (${text})`);
  // An isolate keeps the signs and the order of the numbers inside Hebrew text.
  const numbers = (values: Point | readonly [number], digits: number): string => {
    const list = values.map((n) => String(Math.round(n * 10 ** digits) / 10 ** digits)).join(', ');
    const text = values.length > 1 ? `(${list})` : `${list}°`;
    return rtl ? `\u2066${text}\u2069` : text;
  };
  const zoneName = (zone: KedushahZone): string => getLocaleContent(lang)?.minimapZones[zone.id]?.name ?? zone[eff].name;

  const { location, cameraAmos, cameraMeters, navigationMode: mode, activeActivity: active, sequence, lighting, overlays } = scene;
  const { at, lookingAt } = location;
  const ptUi = getLocalePlaythroughs(lang)?.ptUi;
  const ptMode = mode.playthroughMode && ({
    first_person: ptUi?.modeFp, overhead: ptUi?.modeOh, story: ptUi?.modeStory,
  }[mode.playthroughMode] ?? words.playthroughModes[mode.playthroughMode]);
  const by = {
    vr: () => t(lang, 'vr'),
    studio: () => t(lang, 'keilimStudio'),
    story: () => getLocaleMisc(lang)?.storyTheaterLabel ?? words.story,
    playthrough: () => words.playthrough + (ptMode ? ` (${ptMode})` : ''),
    tour: () => t(lang, 'guidedTour'),
    film: () => t(lang, 'film'),
    walk: () => t(lang, 'walk'),
    explore: () => t(lang, 'explore'),
  }[mode.by]();

  const { story, playthrough, tour, kli, live } = active;
  const hour = ((lighting.hour % 24) + 24) % 24;
  const two = (n: number): string => String(Math.floor(n)).padStart(2, '0');
  return {
    location: at.id === lookingAt.id
      ? `${zoneName(at)} (${words.level.replace('{0}', String(at.level))})`
      : words.lookingAt.replace('{0}', () => zoneName(at)).replace('{1}', () => zoneName(lookingAt)),
    cameraAmos: `${words.position} ${numbers(cameraAmos.position, 1)} · ${words.look} ${numbers(cameraAmos.look, 1)} · ${words.fov} ${numbers([cameraAmos.fov], 1)}`,
    cameraMeters: `${words.position} ${numbers(cameraMeters.position, 2)} · ${words.look} ${numbers(cameraMeters.look, 2)}`,
    navigationMode: join([by, mode.cutaway ? t(lang, 'sanctuaryCutaway') : '', mode.classroom ? t(lang, 'classroomMode') : '']),
    activeActivity: join([
      story ? join([story.storyTitle, story.sceneCountLabel, story.sceneTitle]) + id(story.id) : '',
      playthrough ? join([playthrough.title, playthrough.stepLabel, playthrough.stationName]) + id(playthrough.id) : '',
      tour ? join([tour.tourTitle, tour.stopTitle]) + id(tour.id) : '',
      kli ? join([getLocaleKeliName(lang, kli.id) ?? kli.shortTitle[eff]]) + id(kli.id) : '',
      live ? describeLive(live, lang) : '',
    ], ' | '),
    sequenceSummary: sequence ? join([guideTitle(sequence.guide, lang), t(lang, 'stageOf', sequence.stage + 1, sequence.guide.stages.length)]) : '',
    lighting: join([
      `${two(hour)}:${two((hour % 1) * 60)}`, t(lang, lighting.choice), lighting.night ? words.night : '', lighting.liveClock ? words.liveClock : '',
    ]),
    amahStandard: amahName(lang, scene.amahStandard),
    overlays: join([
      overlays.today === 'off' ? '' : `${t(lang, 'todayTitle')}: ${t(lang, overlays.today === 'overlay' ? 'todayOverlay' : 'todayOnly')}${
        overlays.today === 'overlay' ? ` ${Math.round(overlays.todayOpacity * 100)}%` : ''}`,
      ...overlays.on.map((key) => t(lang, key)),
      ...overlays.off.map((key) => `${t(lang, key)}: ${words.off}`),
      overlays.realism ? `${t(lang, 'realismLabel')}: ${t(lang, overlays.realism === 'classroom' ? 'realismClassroom' : 'realismRealistic')}` : '',
      ...VISUAL_CONTEXT_LENSES.filter(({ key }) => overlays.lenses[key]).map(({ labelKey }) => t(lang, labelKey)),
    ], ', '),
  };
}

/** The snapshot that the preview, the copied report and the sent report share, with the scene in the language of the page. */
const inWords = (context: FeedbackContext, lang: Lang): FeedbackContext => {
  const { scene, amahStandard: amah } = context;
  // The Unreal HUD gives the id of the amah and no scene.
  const named = AMAH_IDS.find((id) => id === amah);
  return { ...context, lang, ...(named ? { amahStandard: amahName(lang, named) } : {}), ...(scene ? describeScene(scene, lang) : {}) };
};

// ---------------------------------------------------------------------------
// The picture of the scene
// ---------------------------------------------------------------------------

/** Above this a pixel is part of a picture. Encoders and tone mapping leave a lost frame at 0 or 1. */
const BLACK_MAX = 2;

/**
 * True when RGBA pixels hold no picture: a lost or unpainted drawing buffer reads back as transparent or as pure black.
 * A dark night scene has a sky and lamps, so some pixel is brighter.
 */
export function isBlankFrame(rgba: ArrayLike<number>): boolean {
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3]! > 0 && Math.max(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!) > BLACK_MAX) return false;
  }
  return true;
}

/** Refuse a frame without a picture. It reads the canvas in the same task as the render, before the browser clears the buffer. */
export const paintedFrame = (view: () => HTMLCanvasElement) => (): HTMLCanvasElement => {
  const canvas = view();
  const probe = document.createElement('canvas');
  probe.width = 64;
  probe.height = 64;
  const ctx = probe.getContext('2d', { willReadFrequently: true });
  if (!ctx || !canvas.width || !canvas.height) throw new Error('view_unavailable');
  ctx.drawImage(canvas, 0, 0, probe.width, probe.height);
  if (isBlankFrame(ctx.getImageData(0, 0, probe.width, probe.height).data)) throw new Error('blank_view');
  return canvas;
};

const CATEGORIES: readonly { id: FeedbackCategory; label: Key; hint: Key; tag: Key }[] = [
  { id: 'torah', label: 'torah', hint: 'torahHint', tag: 'tagTorah' },
  { id: 'visual', label: 'visual', hint: 'visualHint', tag: 'tagVisual' },
  { id: 'bug', label: 'bug', hint: 'bugHint', tag: 'tagBug' },
  { id: 'suggestion', label: 'suggestion', hint: 'suggestionHint', tag: 'tagSuggestion' },
];

/** Categories in which the source field is the most useful one. */
const SOURCE_FEATURED: readonly FeedbackCategory[] = ['torah', 'suggestion'];

/** Where the report goes. A separate host can be set at build time. */
const ENDPOINT = (import.meta.env.VITE_FEEDBACK_ENDPOINT as string | undefined) || '/api/feedback';
/** A slow or silent endpoint ends here, and the visitor is offered the copy instead. */
const SEND_TIMEOUT_MS = 15000;
const MAX_TITLE = 120;
const MAX_DETAILS = 4000;
const MAX_SOURCE = 300;
const MAX_LINK = 1500;
const MAX_AGENT = 220;
const MAX_FIELD = 300;
const MAX_VERSION = 64;
const MAX_NAME = 120;
const MAX_EMAIL = 254;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface DeviceSnapshot {
  appVersion: string;
  device: string;
  browser: string;
  userAgent: string;
  screen: string;
  viewport: string;
}

/** Build-time version (`v1.20.2 (abc1234)`) injected by Vite from `changelog.ts` + git short SHA. */
export function resolveAppVersion(): string {
  const ver = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__.trim() : '';
  const commit = typeof __APP_COMMIT__ === 'string' ? __APP_COMMIT__.trim() : '';
  if (!ver && !commit) return 'dev';
  if (!ver) return commit;
  return commit ? `v${ver} (${commit})` : `v${ver}`;
}

/** Collect concise, privacy-respecting device, OS, browser, screen, and viewport metadata. */
export function collectDeviceSnapshot(): DeviceSnapshot {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const win = typeof window !== 'undefined' ? window : undefined;
  const ua = nav?.userAgent ?? '';
  const uaData = nav as (Navigator & {
    userAgentData?: { platform?: string; mobile?: boolean; brands?: { brand: string; version: string }[] };
    deviceMemory?: number;
  }) | undefined;

  const touch = Boolean(
    (nav && nav.maxTouchPoints > 0)
    || (win && typeof win.matchMedia === 'function' && win.matchMedia('(pointer: coarse)').matches),
  );

  // OS detection
  let os = 'Unknown OS';
  const rawPlat = uaData?.userAgentData?.platform || nav?.platform || '';
  if (/iPhone|iPod/i.test(ua)) os = 'iOS';
  else if (/iPad/i.test(ua) || (/Mac/i.test(rawPlat) && touch)) os = 'iPadOS';
  else if (/Android/i.test(ua)) {
    const m = ua.match(/Android\s+([\d.]+)/i);
    os = m ? `Android ${m[1]}` : 'Android';
  } else if (/CrOS/i.test(ua)) os = 'ChromeOS';
  else if (/Windows/i.test(ua) || /Win/i.test(rawPlat)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua) || /Mac/i.test(rawPlat)) os = 'macOS';
  else if (/Linux/i.test(ua) || /Linux/i.test(rawPlat)) os = 'Linux';
  else if (rawPlat) os = rawPlat;

  // Form factor
  const isMobile = Boolean(uaData?.userAgentData?.mobile) || /Mobi|iPhone|iPod|Android.*Mobile/i.test(ua);
  const isTablet = !isMobile && (/iPad|Tablet|Android/i.test(ua) || os === 'iPadOS');
  const form = isMobile ? 'Mobile' : isTablet ? 'Tablet' : 'Desktop';

  // Browser summary
  let browser = '';
  const brands = uaData?.userAgentData?.brands?.filter((b) => !/Not.?A|Chromium/i.test(b.brand));
  if (brands && brands.length) {
    browser = `${brands[0]!.brand} ${brands[0]!.version}`;
  } else {
    const matchers: readonly [RegExp, string][] = [
      [/Edg(?:A|iOS)?\/([\d.]+)/, 'Edge'],
      [/OPR\/([\d.]+)/, 'Opera'],
      [/FxiOS\/([\d.]+)/, 'Firefox'],
      [/Firefox\/([\d.]+)/, 'Firefox'],
      [/CriOS\/([\d.]+)/, 'Chrome'],
      [/Chrome\/([\d.]+)/, 'Chrome'],
      [/Version\/([\d.]+).*Safari/, 'Safari'],
      [/Safari\/([\d.]+)/, 'Safari'],
    ];
    for (const [re, label] of matchers) {
      const m = ua.match(re);
      if (m?.[1]) {
        browser = `${label} ${m[1].split('.').slice(0, 2).join('.')}`;
        break;
      }
    }
  }
  if (!browser) browser = 'Unknown browser';

  const dpr = win && Number.isFinite(win.devicePixelRatio) ? Math.round(win.devicePixelRatio * 100) / 100 : 1;
  const viewport = win ? `${win.innerWidth}×${win.innerHeight}` : '';
  const screen = win?.screen ? `${win.screen.width}×${win.screen.height} @${dpr}x` : '';
  const mem = typeof uaData?.deviceMemory === 'number' && uaData.deviceMemory > 0 ? `${uaData.deviceMemory}GB` : '';
  const cores = typeof nav?.hardwareConcurrency === 'number' && nav.hardwareConcurrency > 0 ? `${nav.hardwareConcurrency}c` : '';

  const deviceParts = [os, form, touch ? 'Touch' : '', browser, screen, mem || cores].filter(Boolean);
  return {
    appVersion: oneLine(resolveAppVersion(), MAX_VERSION),
    device: oneLine(deviceParts.join(' · '), MAX_FIELD),
    browser: oneLine(browser, 80),
    userAgent: oneLine(ua, MAX_AGENT),
    screen: oneLine(screen, 48),
    viewport: oneLine(viewport, 40),
  };
}

const ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

/** Text without control characters, with plain line ends. */
const clean = (text: string): string =>
  text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
/** One line, no longer than `max` characters, and never cut inside a surrogate pair. */
const oneLine = (text: string, max: number): string => cut(clean(text).replace(/\s+/g, ' ').trim(), max);
const cut = (text: string, max: number): string =>
  (text.length <= max ? text : text.slice(0, max).replace(/[\uD800-\uDBFF]$/, '').trimEnd() + '…');
const code = (text: string): string => `\`${text.replace(/`/g, "'")}\``;

let instances = 0;

type Status = { kind: 'ok' | 'error'; key: Key } | null;

/** The honeypot field is for bots only, so it is never part of the keyboard loop. */
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href], summary';

export class FeedbackModal {
  readonly element: HTMLElement;
  private readonly getContext: () => FeedbackContext;
  private readonly uid = `fb${++instances}`;
  private listeners = new AbortController();
  private lang: Lang = 'en';
  private opened = false;
  private rendered = false;
  private category: FeedbackCategory = 'torah';
  private values = { title: '', details: '', source: '', name: '', email: '' };
  private sending = false;
  private sent = false;
  private contactNotDelivered = false;
  private attach = true;
  private consoleLines: string[] = [];
  private includeConsole = true;
  private screenshot: FeedbackScreenshot | null = null;
  private processing = false;
  private imageJob = 0;
  private filesNotDelivered = false;
  private readonly captureView?: () => HTMLCanvasElement;
  private snapshot: FeedbackContext | null = null;
  /** The device, screen, browser, and app version snapshot when the dialog was opened. */
  private deviceInfo: DeviceSnapshot = collectDeviceSnapshot();
  private subject: { id: string; title: string } | null = null;
  private titleMissing = false;
  private emailInvalid = false;
  private status: Status = null;
  private statusTimer = 0;
  private openFrame = 0;
  private returnFocus: HTMLElement | null = null;
  /** The `data-ref` of the button that opened the window, to find it again after the interface was drawn anew. */
  private returnRef = '';

  constructor(getContext: () => FeedbackContext, captureView?: () => HTMLCanvasElement) {
    this.captureView = captureView;
    this.getContext = getContext;
    this.element = document.createElement('div');
    this.element.className = 'fb-modal';
    this.element.hidden = true;
    this.element.inert = true;
    const { signal } = this.listeners;
    this.element.addEventListener('click', (event) => {
      // The backdrop is the element itself, outside of the dialog.
      if (event.target === this.element) this.close();
    }, { signal });
    this.element.addEventListener('keydown', (event) => this.onKey(event), { signal });
    window.addEventListener('paste', event => {
      if (!this.opened || this.sent || this.sending || !event.clipboardData) return;
      // Clicking non-focusable dialog text can make the body the paste target.
      if (event.target !== document.body && !this.element.contains(event.target as Node | null)) return;
      // Some editors put both text and a rendered bitmap on the clipboard.
      const tag = (event.target as HTMLElement | null)?.tagName;
      if ((tag === 'INPUT' || tag === 'TEXTAREA') && event.clipboardData.getData('text/plain')) return;
      const file = event.clipboardData.files[0];
      if (file) {
        event.preventDefault();
        void this.attachImage(file);
      } else if (event.clipboardData.types.includes('text/html') && !event.clipboardData.types.includes('text/plain')) {
        event.preventDefault();
        this.node('imageError').textContent = word(this.lang, 'imageError');
      }
    }, { signal });
    // If the focus has left the dialog (a click on plain text), the dialog still holds the keyboard.
    window.addEventListener('keydown', (event) => {
      if (!this.opened || this.element.contains(event.target as Node | null)) return;
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        this.close();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        this.focusFirst();
      }
    }, { signal, capture: true });
  }

  setLanguage(lang: Lang): void {
    if (lang === this.lang && this.rendered) return;
    this.lang = lang;
    if (!this.opened) {
      this.rendered = false;
      return;
    }
    // The link stays that of the moment the window was opened. The words come anew.
    const link = this.snapshot?.shareUrl;
    this.snapshot = { ...inWords(this.getContext(), lang), ...(link ? { shareUrl: link } : {}) };
    const field = (document.activeElement as HTMLElement | null)?.getAttribute?.('name');
    this.render();
    if (field) this.element.querySelector<HTMLElement>(`[name="${field}"]`)?.focus({ preventScroll: true });
  }

  /** `from`: the `data-ref` of the button that opened the window. A click with a mouse leaves no focus on it to find it by. */
  open(prefill: { category?: FeedbackCategory; sourceId?: string; sourceTitle?: string; from?: string } = {}): void {
    const context = this.getContext();
    this.lang = context.lang;
    this.snapshot = inWords(context, context.lang);
    // The preview and submission share this immutable snapshot, even if more messages arrive.
    this.consoleLines = consoleSnapshot();
    this.filesNotDelivered = false;
    this.deviceInfo = collectDeviceSnapshot();
    if (context.appVersion?.trim()) this.deviceInfo.appVersion = oneLine(context.appVersion, MAX_VERSION);
    if (prefill.category) this.category = prefill.category;
    this.subject = prefill.sourceId ? { id: prefill.sourceId, title: prefill.sourceTitle ?? '' }
      : context.sourceId ? { id: context.sourceId, title: context.sourceTitle ?? '' } : null;
    this.titleMissing = false;
    this.emailInvalid = false;
    // A report that was sent starts over. One that failed keeps the visitor's words.
    this.sent = false;
    this.contactNotDelivered = false;
    this.setStatus(null);
    this.render();
    if (!this.opened) {
      const active = document.activeElement;
      this.returnFocus = active instanceof HTMLElement && active !== document.body && active.isConnected ? active : null;
      this.returnRef = prefill.from ?? this.returnFocus?.dataset.ref ?? '';
    }
    this.opened = true;
    this.element.hidden = false;
    this.element.inert = false;
    window.cancelAnimationFrame(this.openFrame);
    this.openFrame = window.requestAnimationFrame(() => this.element.classList.add('is-open'));
    this.focusFirst();
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    window.cancelAnimationFrame(this.openFrame);
    window.clearTimeout(this.statusTimer);
    this.element.classList.remove('is-open');
    this.element.hidden = true;
    this.element.inert = true;
    // Keep the last completed screenshot with the other unsent draft fields.
    this.cancelImageJob();
    this.consoleLines = [];
    this.element.replaceChildren();
    this.rendered = false;
    const isVisible = (el: HTMLElement | null): el is HTMLElement =>
      !!el && el.isConnected && el !== document.body && el.getClientRects().length > 0
      && !el.closest('[hidden], [inert]') && getComputedStyle(el).visibility !== 'hidden';
    const back = this.returnFocus;
    this.returnFocus = null;
    const find = (name: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-ref="${name}"]`);
    // Turning a phone swaps the button of the dock for the one of the rail.
    const launchers = ['feedbackRail', 'feedbackDock'];
    const twins = launchers.includes(this.returnRef) ? launchers : [];
    [find(this.returnRef), back, ...[...twins, 'feedback'].map(find), document.querySelector<HTMLElement>('[data-rail="settings"]'), ...launchers.map(find)]
      .find(isVisible)?.focus({ preventScroll: true });
  }

  isOpen(): boolean {
    return this.opened;
  }

  dispose(): void {
    this.listeners.abort();
    window.cancelAnimationFrame(this.openFrame);
    window.clearTimeout(this.statusTimer);
    this.opened = false;
    this.clearAttachments();
    this.element.remove();
  }

  // ------------------------------------------------------------------------
  // Markup
  // ------------------------------------------------------------------------

  private render(): void {
    const { lang, uid } = this;
    const w = (key: Key): string => escapeHtml(word(lang, key));
    const featured = SOURCE_FEATURED.includes(this.category);
    this.element.lang = lang;
    this.element.dir = isRtlLang(lang) ? 'rtl' : 'ltr';
    const head = `
  <header class="fb-head">
    <div>
      <p class="fb-kicker">${w('kicker')}</p>
      <h2 id="${uid}-heading">${w('heading')}</h2>
    </div>
    <button type="button" class="fb-close" data-fb="close" title="${w('close')}" aria-label="${w('close')}">
      <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg>
    </button>
  </header>`;
    if (this.sent) {
      this.element.innerHTML = `
<section class="fb-dialog" role="dialog" aria-modal="true" aria-labelledby="${uid}-heading" aria-describedby="${uid}-thanks" tabindex="-1">${head}
  <div class="fb-thanks" id="${uid}-thanks" role="status">
    <svg class="fb-thanks-mark" viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path d="m15 25 6 6 12-14"/></svg>
    <p class="fb-thanks-title">${w('thanksTitle')}</p>
    <p class="fb-thanks-body">${w('thanksBody')}</p>
    ${this.contactNotDelivered ? `<p class="fb-contact-warn" role="alert">${w('thanksContactNotDelivered')}</p>` : ''}
    ${this.filesNotDelivered ? `<p class="fb-contact-warn" role="alert">${w('filesFailed')}</p>` : ''}
    <button type="button" class="fb-button fb-primary" data-fb="done">${w('done')}</button>
  </div>
</section>`;
      this.rendered = true;
      this.element.querySelector('[data-fb="close"]')!.addEventListener('click', () => this.close());
      this.element.querySelector('[data-fb="done"]')!.addEventListener('click', () => this.close());
      return;
    }
    this.element.innerHTML = `
<section class="fb-dialog" role="dialog" aria-modal="true" aria-labelledby="${uid}-heading" aria-describedby="${uid}-lede" tabindex="-1">${head}
  <form class="fb-form" novalidate>
    <div class="fb-fields">
    <p class="fb-lede" id="${uid}-lede">${w('lede')}</p>

    <fieldset class="fb-types">
      <legend>${w('type')}</legend>
      <div class="fb-pills">${CATEGORIES.map(({ id, label }) => `
        <label class="fb-pill"><input type="radio" name="category" value="${id}"${id === this.category ? ' checked' : ''} /><span>${w(label)}</span></label>`).join('')}
      </div>
      <p class="fb-hint" data-fb="hint" aria-live="polite"></p>
    </fieldset>

    <div class="fb-field" data-fb="titleField">
      <label for="${uid}-title">${w('shortTitle')} <small>${w('required')}</small></label>
      <input id="${uid}-title" name="title" type="text" dir="${this.inputDir('title')}" maxlength="${MAX_TITLE}" autocomplete="off"
        placeholder="${w('titlePlaceholder')}" value="${escapeHtml(this.values.title)}"
        aria-describedby="${uid}-title-error" aria-required="true" />
      <p class="fb-error" id="${uid}-title-error" data-fb="titleError" role="alert"></p>
    </div>

    <div class="fb-field">
      <label for="${uid}-details">${w('details')} <small>${w('optional')}</small></label>
      <textarea id="${uid}-details" name="details" dir="${this.inputDir('details')}" rows="5" placeholder="${w('detailsPlaceholder')}">${escapeHtml(this.values.details)}</textarea>
    </div>

    <div class="fb-field fb-source${featured ? ' is-featured' : ''}" data-fb="sourceField">
      <label for="${uid}-source">${w('source')} <small>${w('optional')}</small>
        <span class="fb-featured" data-fb="featured"${featured ? '' : ' hidden'}>${w('sourceFeatured')}</span></label>
      <input id="${uid}-source" name="source" type="text" dir="${this.inputDir('source')}" maxlength="${MAX_SOURCE}" autocomplete="off"
        placeholder="${w('sourcePlaceholder')}" value="${escapeHtml(this.values.source)}" />
    </div>

    <fieldset class="fb-private-box fb-files" data-fb="files">
      <legend>${w('privateFiles')}</legend>
      <div class="fb-image-actions">
        <button type="button" class="fb-button" data-fb="capture">${w('captureView')}</button>
        <button type="button" class="fb-button" data-fb="upload">${w('uploadImage')}</button>
        <input hidden type="file" name="image" accept="image/png,image/jpeg,image/webp" aria-label="${w('uploadImage')}" />
      </div>
      <p class="fb-private-sub">${w('pasteHint')}</p>
      <div class="fb-image" data-fb="image" hidden>
        <img alt="${w('imagePreview')}" />
        <button type="button" class="fb-button" data-fb="remove">${w('removeImage')}</button>
      </div>
      <p class="fb-image-status" data-fb="imageStatus" role="status"></p>
      <p class="fb-error" data-fb="imageError" role="alert"></p>
      <label class="fb-check"><input type="checkbox" name="includeConsole"${this.includeConsole ? ' checked' : ''} />
        <span>${w('includeConsole').replace('{0}', String(this.consoleLines.length))}</span></label>
      <details class="fb-log">
        <summary>${w('previewConsole')}</summary>
        <pre dir="ltr" tabindex="0" data-fb="logs"></pre>
      </details>
    </fieldset>

    <fieldset class="fb-private-box">
      <legend>
        <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.2"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>
        <span>${w('privateHeading')}</span>
      </legend>
      <p class="fb-private-sub">${w('privateSub')}</p>
      <div class="fb-private-grid">
        <div class="fb-field">
          <label for="${uid}-name">${w('name')} <small>${w('optional')}</small></label>
          <input id="${uid}-name" name="name" type="text" dir="${this.inputDir('name')}" maxlength="${MAX_NAME}" autocomplete="name"
            placeholder="${w('namePlaceholder')}" value="${escapeHtml(this.values.name)}" />
        </div>
        <div class="fb-field" data-fb="emailField">
          <label for="${uid}-email">${w('email')} <small>${w('optional')}</small></label>
          <input id="${uid}-email" name="email" type="email" dir="${this.inputDir('email')}" maxlength="${MAX_EMAIL}" autocomplete="email" inputmode="email"
            placeholder="${w('emailPlaceholder')}" value="${escapeHtml(this.values.email)}"
            aria-describedby="${uid}-email-error" />
          <p class="fb-error" id="${uid}-email-error" data-fb="emailError" role="alert"></p>
        </div>
      </div>
    </fieldset>

    <div class="fb-hp" aria-hidden="true">
      <input name="website" type="text" tabindex="-1" autocomplete="off" />
    </div>

    <p class="fb-subject" data-fb="subject" hidden></p>

    <div class="fb-attach">
      <label class="fb-check"><input type="checkbox" name="attach"${this.attach ? ' checked' : ''} /><span>${w('attach')}</span></label>
      <p class="fb-preview" data-fb="preview"></p>
    </div>

    <textarea class="fb-copy-fallback" data-fb="fallback" readonly hidden aria-label="${w('copy')}"></textarea>
    <p class="fb-privacy" role="note">${w('privacyNotice')} <span class="fb-legal-links"><a href="/privacy" target="_blank" rel="noopener">${escapeHtml(getLoadedLocale(this.lang)?.messages.privacyPolicy ?? (this.lang === 'he' ? 'מדיניות פרטיות' : 'Privacy Policy'))}</a> · <a href="/terms" target="_blank" rel="noopener">${escapeHtml(getLoadedLocale(this.lang)?.messages.termsOfService ?? (this.lang === 'he' ? 'תנאי שימוש' : 'Terms of Service'))}</a></span></p>
    </div>
    <p class="fb-status" data-fb="status" role="status" aria-live="polite"></p>
    <div class="fb-actions">
      <button type="submit" class="fb-button fb-primary" data-fb="submit"></button>
      <button type="button" class="fb-button fb-secondary" data-fb="copy">${w('copy')}</button>
    </div>
  </form>
</section>`;
    this.rendered = true;
    this.bind();
    this.node('logs').textContent = this.consoleLines.join('\n') || word(lang, 'emptyConsole');
    this.syncImage();
    this.syncCategory();
    this.syncSubject();
    this.syncPreview();
    this.syncTitle();
    this.syncEmail();
    this.syncSending();
    this.syncStatus();
  }

  private bind(): void {
    const form = this.element.querySelector('form')!;
    const picker = this.field('image');
    this.node('upload').addEventListener('click', () => picker.click());
    picker.addEventListener('change', () => {
      const file = picker.files?.[0];
      picker.value = '';
      if (file) void this.attachImage(file);
    });
    const capture = this.captureView;
    if (capture) this.node('capture').addEventListener('click', () => void this.attachImage(capture));
    else this.node('capture').hidden = true; // The standalone Unreal HUD has no browser canvas.
    this.node('remove').addEventListener('click', () => {
      this.cancelImageJob();
      this.screenshot = null;
      this.node('imageError').textContent = '';
      this.syncImage();
      this.syncSending();
      const back = this.node(capture ? 'capture' : 'upload');
      back.focus({ preventScroll: true });
      scrollIntoLocalScrollParent(back, this.element, { block: 'nearest', pad: 8 });
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.submit();
    });
    form.addEventListener('input', (event) => {
      const target = event.target as HTMLInputElement | HTMLTextAreaElement;
      if (target.name === 'title' || target.name === 'details' || target.name === 'source' || target.name === 'name' || target.name === 'email') {
        this.values[target.name] = target.value;
        target.dir = this.inputDir(target.name);
        if (target.name === 'title' && this.titleMissing && target.value.trim()) {
          this.titleMissing = false;
          this.syncTitle();
        }
        if (target.name === 'email' && this.emailInvalid) {
          const trimmed = target.value.trim();
          if (!trimmed || EMAIL_RE.test(trimmed)) {
            this.emailInvalid = false;
            this.syncEmail();
          }
        }
      }
    });
    form.addEventListener('change', (event) => {
      const target = event.target as HTMLInputElement;
      if (target.name === 'category') {
        this.category = target.value as FeedbackCategory;
        this.syncCategory();
      } else if (target.name === 'includeConsole') {
        this.includeConsole = target.checked;
      } else if (target.name === 'attach') {
        this.attach = target.checked;
        // Turning off diagnostics also opts out of console sharing. Never silently opt back in.
        if (!this.attach) this.field('includeConsole').checked = this.includeConsole = false;
        this.syncPreview();
      }
    });
    this.element.querySelector('[data-fb="close"]')!.addEventListener('click', () => this.close());
    this.element.querySelector('[data-fb="copy"]')!.addEventListener('click', () => void this.copy());
    this.element.querySelector('[data-fb="subject"]')!.addEventListener('click', (event) => {
      if (!(event.target as Element).closest('button')) return;
      this.subject = null;
      this.syncSubject();
      this.syncPreview();
    });
  }

  /** Use RTL/LTR for empty placeholders so Hebrew hints do not fall back to LTR under dir="auto". */
  private inputDir(name: 'title' | 'details' | 'source' | 'name' | 'email'): 'auto' | 'rtl' | 'ltr' {
    const hasValue = this.values[name].trim().length > 0;
    if (name === 'email') return hasValue ? 'ltr' : (isRtlLang(this.lang) ? 'rtl' : 'ltr');
    return hasValue ? 'auto' : (isRtlLang(this.lang) ? 'rtl' : 'ltr');
  }

  private field(name: string): HTMLInputElement {
    return this.element.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
  }

  /** The title field on desktop, or the dialog container on touch so the on-screen keyboard does not obscure the form. */
  private focusFirst(): void {
    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    const target = isCoarse
      ? (this.element.querySelector<HTMLElement>('[data-fb="done"]') ?? this.element.querySelector<HTMLElement>('.fb-dialog'))
      : (this.element.querySelector<HTMLElement>('[name="title"]') ?? this.element.querySelector<HTMLElement>('[data-fb="done"]'));
    target?.focus({ preventScroll: true });
  }

  private node(name: string): HTMLElement {
    return this.element.querySelector<HTMLElement>(`[data-fb="${name}"]`)!;
  }

  private syncCategory(): void {
    const { lang, category } = this;
    const entry = CATEGORIES.find((c) => c.id === category)!;
    this.node('hint').textContent = word(lang, entry.hint);
    const featured = SOURCE_FEATURED.includes(category);
    this.node('sourceField').classList.toggle('is-featured', featured);
    this.node('featured').hidden = !featured;
  }

  /** The detail that the report is about: the one the viewer chose, with the title in the language of the page. */
  private subjectNow(): { id: string; title: string } | null {
    const { subject, snapshot } = this;
    if (!subject) return null;
    const title = snapshot?.sourceId === subject.id && snapshot.sourceTitle ? snapshot.sourceTitle : subject.title;
    // A title in the wrong language would put Latin letters on a Hebrew page.
    return { id: subject.id, title: isRtlLang(this.lang) && /\p{Script=Latin}/u.test(title) ? '' : title };
  }

  private syncSubject(): void {
    const node = this.node('subject');
    const subject = this.subjectNow();
    node.hidden = !subject;
    if (!subject) return;
    const { lang } = this;
    node.innerHTML = `<span><b>${escapeHtml(word(lang, 'regarding'))}</b> ${escapeHtml(subject.title || '·')}</span>
      <button type="button" class="fb-link">${escapeHtml(word(lang, 'removeSubject'))}</button>`;
  }

  /** What would be attached, written in the language of the page. */
  private attachments(): [string, string][] {
    const { snapshot, lang } = this;
    if (!snapshot) return [];
    const rows: [Key, string | undefined][] = [
      ['era', snapshot.era],
      ['location', snapshot.location],
      ['mode', snapshot.navigationMode],
      ['activity', snapshot.activeActivity],
      ['lighting', snapshot.lighting],
      ['amah', snapshot.amahStandard],
      ['shittah', snapshot.shittahSummary],
      ['sequence', snapshot.sequenceSummary],
      ['overlays', snapshot.overlays],
      ['quality', snapshot.quality],
    ];
    return rows.filter(([, value]) => Boolean(value?.trim())).map(([key, value]) => [word(lang, key), oneLine(value!, MAX_FIELD)]);
  }

  /** Names everything that `payload` puts into `context`. Keep the two in step. */
  private syncPreview(): void {
    const node = this.node('preview');
    const { lang, snapshot, deviceInfo } = this;
    if (!this.attach) {
      node.textContent = '';
      return;
    }
    const subject = this.subjectNow();
    const items = [[word(lang, 'viewLink'), ''] as [string, string], ...this.attachments(),
      // Its words are in the language of the page, so it follows the direction of the page.
      ...(snapshot?.scene && snapshot.cameraAmos ? [[word(lang, 'camera'), snapshot.cameraAmos] as [string, string]] : []),
      ...(subject ? [[word(lang, 'detail'), oneLine(subject.title, MAX_FIELD)] as [string, string]] : []),
      [word(lang, 'language'), word(lang, 'languageName')] as [string, string]];
    const techChips: [Key, string][] = [
      ...(snapshot?.cameraAmos && !snapshot.scene ? [['camera', oneLine(snapshot.cameraAmos, MAX_FIELD)] as [Key, string]] : []),
      ['version', deviceInfo.appVersion],
      ['device', deviceInfo.device],
      ...(snapshot?.renderer ? [['renderer', oneLine(snapshot.renderer, MAX_FIELD)] as [Key, string]] : []),
      ['rViewport', deviceInfo.viewport],
    ];
    node.innerHTML = `<b>${escapeHtml(word(lang, 'attached'))}:</b> ${items.map(([label, value]) =>
      `<span class="fb-chip"><i>${escapeHtml(label)}</i>${value ? ` ${escapeHtml(value)}` : ''}</span>`).join('')}${techChips
      .filter(([, value]) => Boolean(value))
      .map(([key, value]) => `<span class="fb-chip"><i>${escapeHtml(word(lang, key))}</i> <span dir="ltr">${escapeHtml(value)}</span></span>`)
      .join('')}`;
  }

  private cancelImageJob(): void {
    this.imageJob++;
    this.processing = false;
  }

  private clearAttachments(): void {
    this.cancelImageJob();
    this.screenshot = null;
    this.consoleLines = [];
  }

  private async attachImage(source: File | (() => HTMLCanvasElement)): Promise<void> {
    if (this.sending) return;
    const job = ++this.imageJob;
    this.processing = true;
    this.node('imageError').textContent = '';
    this.syncImage();
    this.syncSending();
    try {
      const shot = await makeScreenshot(typeof source === 'function' ? paintedFrame(source) : source);
      if (job !== this.imageJob) return;
      this.screenshot = shot;
    } catch {
      if (job !== this.imageJob) return;
      this.node('imageError').textContent = word(this.lang, typeof source === 'function' ? 'captureError' : 'imageError');
    }
    this.processing = false;
    this.syncImage();
    this.syncSending();
    // A paste may originate in the title field, far from the preview. Keep keyboard focus.
    const error = this.node('imageError');
    scrollIntoLocalScrollParent(error.textContent ? error : this.node('image'), this.element, { block: 'nearest', pad: 30 });
  }

  private syncImage(): void {
    const shot = this.screenshot;
    const preview = this.node('image');
    const image = preview.querySelector('img')!;
    preview.hidden = !shot;
    if (shot) image.src = `data:${shot.mime};base64,${shot.data}`;
    else image.removeAttribute('src');
    this.node('imageStatus').textContent = this.processing ? word(this.lang, 'imageBusy') : shot
      ? `\u2066${shot.width} × ${shot.height}\u2069 · ${Math.ceil(shot.bytes / 1024)} ${word(this.lang, 'kb')}`
      : '';
  }

  private syncTitle(): void {
    const input = this.field('title');
    input.setAttribute('aria-invalid', String(this.titleMissing));
    this.node('titleField').classList.toggle('has-error', this.titleMissing);
    this.node('titleError').textContent = this.titleMissing ? word(this.lang, 'titleError') : '';
  }

  private syncEmail(): void {
    const input = this.field('email');
    input.setAttribute('aria-invalid', String(this.emailInvalid));
    this.node('emailField').classList.toggle('has-error', this.emailInvalid);
    this.node('emailError').textContent = this.emailInvalid ? word(this.lang, 'emailError') : '';
  }

  private setStatus(status: Status, forMs = 0): void {
    this.status = status;
    window.clearTimeout(this.statusTimer);
    if (!this.rendered) return;
    this.syncStatus();
    if (status && forMs > 0) this.statusTimer = window.setTimeout(() => this.setStatus(null), forMs);
  }

  private syncStatus(): void {
    const node = this.element.querySelector<HTMLElement>('[data-fb="status"]');
    if (!node) return;
    node.textContent = this.status ? word(this.lang, this.status.key) : '';
    node.dataset.kind = this.status?.kind ?? '';
    // When sending is not possible, the copy button is the way forward.
    this.element.querySelector('[data-fb="copy"]')?.classList.toggle('is-nudged', this.status?.kind === 'error' && this.status.key !== 'copyFailed');
  }

  private syncSending(): void {
    const button = this.element.querySelector<HTMLButtonElement>('[data-fb="submit"]');
    if (!button) return;
    (this.node('files') as HTMLFieldSetElement).disabled = this.sending;
    this.field('attach').disabled = this.sending;
    button.disabled = this.sending || this.processing;
    button.setAttribute('aria-busy', String(this.sending));
    button.textContent = word(this.lang, this.sending ? 'sending' : 'submit');
  }

  // ------------------------------------------------------------------------
  // Report
  // ------------------------------------------------------------------------

  /** The Markdown of the report, for the copy button. */
  private body(): string {
    const { lang } = this;
    const w = (key: Key): string => word(lang, key);
    const entry = CATEGORIES.find((c) => c.id === this.category)!;
    const description = clean(this.values.details).trim();
    const source = oneLine(this.values.source, MAX_SOURCE);
    const subject = this.subjectNow();
    const snapshot = this.snapshot;
    const lines: string[] = [`### ${w('rCategory')}`, w(entry.label), '', `### ${w('rDescription')}`, description || w('rNone')];
    if (source) lines.push('', `### ${w('rSource')}`, source);
    if (subject) lines.push('', `### ${w('rDetail')}`, `${subject.title ? `${oneLine(subject.title, MAX_FIELD)} ` : ''}(${code(subject.id)})`);
    if (this.attach && snapshot) {
      lines.push('', `### ${w('rView')}`, `${w('rViewOpen')}:`, cut(snapshot.shareUrl, MAX_LINK));
    }
    if (this.attach && snapshot) {
      const scene = this.attachments();
      const reproExtras: string[] = [
        ...(snapshot.eraId ? [`- ${SCENE_WORDS[lang].eraId}: ${code(oneLine(snapshot.eraId, 64))}`] : []),
        ...(snapshot.cameraAmos ? [`- ${w('rCameraAmos')}: ${code(oneLine(snapshot.cameraAmos, MAX_FIELD))}`] : []),
        ...(snapshot.cameraMeters ? [`- ${w('rCameraMeters')}: ${code(oneLine(snapshot.cameraMeters, MAX_FIELD))}`] : []),
        ...(snapshot.shittahParam ? [`- ${w('rShittahParam')}: ${code(oneLine(snapshot.shittahParam, MAX_FIELD))}`] : []),
        ...(snapshot.pageUrl ? [`- ${w('rPageUrl')}: ${cut(snapshot.pageUrl, MAX_LINK)}`] : []),
        ...(snapshot.timestamp ? [`- ${w('rTimestamp')}: ${code(oneLine(snapshot.timestamp, 40))}`] : []),
      ];
      if (scene.length || reproExtras.length) {
        lines.push('', `### ${w('rContext')}`, ...scene.map(([label, value]) => `- ${label}: ${value}`), ...reproExtras);
      }
      const { deviceInfo } = this;
      const techLines = [
        `- ${w('rVersion')}: ${code(deviceInfo.appVersion)}`,
        `- ${w('rDevice')}: ${code(deviceInfo.device)}`,
        ...(snapshot.renderer ? [`- ${w('rRenderer')}: ${code(oneLine(snapshot.renderer, MAX_FIELD))}`] : []),
        ...(deviceInfo.screen ? [`- ${w('rScreen')}: ${code(deviceInfo.screen)}`] : []),
        `- ${w('rViewport')}: ${code(deviceInfo.viewport)}`,
        `- ${w('rBrowser')}: ${code(deviceInfo.userAgent || deviceInfo.browser)}`,
      ];
      lines.push('', `### ${w('rTech')}`, ...techLines);
    }
    return lines.join('\n');
  }

  private heading(): string {
    const entry = CATEGORIES.find((c) => c.id === this.category)!;
    return `[${word(this.lang, entry.tag)}] ${oneLine(this.values.title, MAX_TITLE)}`;
  }

  private titleOk(): boolean {
    if (this.values.title.trim()) return true;
    this.titleMissing = true;
    this.syncTitle();
    const field = this.field('title');
    scrollIntoLocalScrollParent(field, this.element, { block: 'nearest', pad: 12 });
    field.focus({ preventScroll: true });
    return false;
  }

  private emailOk(): boolean {
    const email = oneLine(this.values.email, MAX_EMAIL);
    if (!email || EMAIL_RE.test(email)) return true;
    this.emailInvalid = true;
    this.syncEmail();
    const field = this.field('email');
    scrollIntoLocalScrollParent(field, this.element, { block: 'nearest', pad: 12 });
    field.focus({ preventScroll: true });
    return false;
  }

  /** What the endpoint receives. The honeypot field is sent as it is, so that the endpoint can spot bots. */
  private payload(): Record<string, unknown> {
    const { snapshot } = this;
    const subject = this.subjectNow();
    const text = (value: string, max: number): string => cut(clean(value).trim(), max);
    const name = oneLine(this.values.name, MAX_NAME);
    const email = oneLine(this.values.email, MAX_EMAIL);
    const data: Record<string, unknown> = {
      title: oneLine(this.values.title, MAX_TITLE),
      details: text(this.values.details, MAX_DETAILS),
      category: this.category,
      torahSource: oneLine(this.values.source, MAX_SOURCE),
      ...(name ? { name } : {}),
      ...(email ? { email } : {}),
      website: this.field('website').value,
      ...(this.screenshot ? { screenshot: { mime: this.screenshot.mime, data: this.screenshot.data } } : {}),
      ...(this.includeConsole && this.consoleLines.length ? { consoleLogs: this.consoleLines.join('\n') } : {}),
    };
    if (this.attach && snapshot) {
      const { deviceInfo } = this;
      data.context = {
        shareUrl: cut(snapshot.shareUrl, MAX_LINK),
        era: oneLine(snapshot.era, MAX_FIELD),
        ...(snapshot.eraId ? { eraId: oneLine(snapshot.eraId, 64) } : {}),
        ...(snapshot.location ? { location: oneLine(snapshot.location, MAX_FIELD) } : {}),
        ...(snapshot.cameraAmos ? { cameraAmos: oneLine(snapshot.cameraAmos, MAX_FIELD) } : {}),
        ...(snapshot.cameraMeters ? { cameraMeters: oneLine(snapshot.cameraMeters, MAX_FIELD) } : {}),
        ...(snapshot.navigationMode ? { navigationMode: oneLine(snapshot.navigationMode, 120) } : {}),
        ...(snapshot.activeActivity ? { activeActivity: oneLine(snapshot.activeActivity, MAX_FIELD) } : {}),
        ...(snapshot.lighting ? { lighting: oneLine(snapshot.lighting, 160) } : {}),
        ...(snapshot.amahStandard ? { amahStandard: oneLine(snapshot.amahStandard, 80) } : {}),
        shittahSummary: oneLine(snapshot.shittahSummary, MAX_FIELD),
        ...(snapshot.shittahParam ? { shittahParam: oneLine(snapshot.shittahParam, MAX_FIELD) } : {}),
        sequenceSummary: oneLine(snapshot.sequenceSummary, MAX_FIELD),
        ...(snapshot.overlays ? { overlays: oneLine(snapshot.overlays, MAX_FIELD) } : {}),
        quality: oneLine(snapshot.quality, MAX_FIELD),
        lang: this.lang,
        ...(subject ? { sourceId: subject.id, sourceTitle: oneLine(subject.title, MAX_FIELD) } : {}),
        appVersion: deviceInfo.appVersion,
        device: deviceInfo.device,
        ...(snapshot.renderer ? { renderer: oneLine(snapshot.renderer, MAX_FIELD) } : {}),
        browser: deviceInfo.browser,
        userAgent: deviceInfo.userAgent,
        screen: deviceInfo.screen,
        viewport: deviceInfo.viewport,
        ...(snapshot.pageUrl ? { pageUrl: cut(snapshot.pageUrl, MAX_LINK) } : {}),
        ...(snapshot.timestamp ? { timestamp: oneLine(snapshot.timestamp, 40) } : {}),
      };
    }
    return data;
  }

  private async submit(): Promise<void> {
    if (this.sending || this.processing || !this.titleOk() || !this.emailOk()) return;
    this.sending = true;
    this.setStatus(null);
    this.syncSending();
    const outcome = await this.post(this.payload());
    this.sending = false;
    if (outcome === 'ok' || outcome === 'ok_no_contact') {
      this.values = { title: '', details: '', source: '', name: '', email: '' };
      this.emailInvalid = false;
      this.clearAttachments();
      this.sent = true;
      this.contactNotDelivered = outcome === 'ok_no_contact';
      this.setStatus(null);
      if (this.opened) {
        this.render();
        this.focusFirst();
      }
      return;
    }
    // The words of the visitor stay, so that nothing is lost.
    this.setStatus({ kind: 'error', key: outcome === 'rate' ? 'rateLimited' : outcome === 'failed' ? 'sendFailed' : 'unavailable' });
    this.syncSending();
  }

  /** `unavailable`: no endpoint on this host or no network. `rate`: too many reports. `failed`: the endpoint had a problem. */
  private async post(data: Record<string, unknown>): Promise<'ok' | 'ok_no_contact' | 'unavailable' | 'rate' | 'failed'> {
    const abort = new AbortController();
    const timer = window.setTimeout(() => abort.abort(), SEND_TIMEOUT_MS);
    try {
      const response = await apiFetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: abort.signal,
      });
      if (response.status === 429) return 'rate';
      // 403: the endpoint does not accept reports from this host, such as a preview.
      if ([403, 404, 405, 501, 503].includes(response.status)) return 'unavailable';
      const reply = (await response.json().catch(() => null)) as { ok?: unknown; contactDelivered?: unknown; attachmentsDelivered?: unknown } | null;
      if (response.ok && reply?.ok === true) {
        this.filesNotDelivered = Boolean(data.screenshot || data.consoleLogs) && reply.attachmentsDelivered !== true;
        return reply.contactDelivered === false ? 'ok_no_contact' : 'ok';
      }
      // A page that is not a JSON answer comes from a host without the endpoint.
      return reply ? 'failed' : 'unavailable';
    } catch {
      return 'unavailable';
    } finally {
      window.clearTimeout(timer);
    }
  }

  private async copy(): Promise<void> {
    if (!this.titleOk()) return;
    const text = `# ${this.heading()}\n\n${this.body()}\n`;
    const button = this.node('copy');
    const done = await copyText(text, button);
    const fallback = this.element.querySelector<HTMLTextAreaElement>('[data-fb="fallback"]');
    if (fallback) {
      fallback.hidden = done;
      if (!done) {
        fallback.value = text;
        fallback.focus({ preventScroll: true });
        fallback.select();
      }
    }
    this.setStatus(done ? { kind: 'ok', key: 'copied' } : { kind: 'error', key: 'copyFailed' }, done ? 4000 : 8000);
  }

  // ------------------------------------------------------------------------
  // Keyboard
  // ------------------------------------------------------------------------

  private onKey(event: KeyboardEvent): void {
    // The film, the walker and the shortcuts of the interface stay out of the dialog.
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = [...this.element.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(node =>
      !node.closest('[hidden], .fb-hp') && !node.matches(':disabled'));
    if (!items.length) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active?.matches('.fb-dialog') || !this.element.contains(active))) {
      event.preventDefault();
      last.focus({ preventScroll: true });
      scrollIntoLocalScrollParent(last, this.element, { block: 'nearest' });
    } else if (!event.shiftKey && (active === last || !this.element.contains(active))) {
      event.preventDefault();
      first.focus({ preventScroll: true });
      scrollIntoLocalScrollParent(first, this.element, { block: 'nearest' });
    }
  }
}

/** The clipboard, or a hidden field when the page may not use the clipboard. */
async function copyText(text: string, returnTo: HTMLElement): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the older way.
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
  document.body.appendChild(area);
  area.focus({ preventScroll: true });
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  returnTo.focus({ preventScroll: true });
  return ok;
}
