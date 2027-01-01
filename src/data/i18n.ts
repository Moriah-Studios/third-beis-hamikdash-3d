import { AMAH, HAR_HABAYIS, FLYTHROUGH_CHAPTERS, POI_LIST } from './dimensions'
import type { TempleEraId } from './eras'
import type { FestivalEventId } from './events'
import type { LocalePack } from './locales/fr'
import type {
  LocaleAvodahPack,
  LocaleBystanderText,
  LocaleContentPack,
  LocaleEventOverlay,
  LocaleParshaOverlay,
  LocalePlaythroughPack,
  LocaleSourceEntry,
  LocaleStoryOverlay,
  LocaleTourOverlay,
} from './locales/types'
import type { BilingualText } from './playthroughs'
import type { BystanderDirection, JourneyBystander } from './playthroughWorldData'
import { SOURCE_IDS, loadedSources } from './sourceIds'
import type { SourceCategory, TorahCitation } from './sourcesIndex'

export type Lang = 'en' | 'he' | 'yi' | 'fr' | 'ru' | 'es'
export type BaseLang = 'en' | 'he'
export type ExtraLang = Exclude<Lang, BaseLang>
export type { LocalePack }

export const SUPPORTED_LANGS: readonly Lang[] = ['en', 'he', 'yi', 'fr', 'ru', 'es']

export const isRtlLang = (lang: Lang): boolean => lang === 'he' || lang === 'yi'

export const isExtraLang = (lang: Lang): lang is ExtraLang => lang !== 'en' && lang !== 'he'

export const baseLang = (lang: Lang): BaseLang => (isRtlLang(lang) ? 'he' : 'en')

export const isLang = (value: string | null | undefined): value is Lang =>
  value === 'en' || value === 'he' || value === 'yi' || value === 'fr' || value === 'ru' || value === 'es'

export const LANG_LABELS: Readonly<Record<Lang, { readonly short: string; readonly native: string }>> = {
  en: { short: 'EN', native: 'English' },
  he: { short: 'עברית', native: 'עברית' },
  yi: { short: 'אידיש', native: 'אידיש' },
  fr: { short: 'FR', native: 'Français' },
  ru: { short: 'RU', native: 'Русский' },
  es: { short: 'ES', native: 'Español' },
}

export function detectBrowserLang(): Lang {
  if (typeof navigator === 'undefined') return 'en'
  const candidates = navigator.languages?.length ? navigator.languages : (navigator.language ? [navigator.language] : [])
  for (const raw of candidates) {
    const primary = raw.toLowerCase().split(/[-_]/)[0]
    if (primary === 'en') return 'en'
    if (primary === 'he' || primary === 'iw') return 'he'
    if (primary === 'yi' || primary === 'ji') return 'yi'
    if (primary === 'fr') return 'fr'
    if (primary === 'ru') return 'ru'
    if (primary === 'es') return 'es'
  }
  return 'en'
}

export interface LocalizedChapter {
  title: string
  subtitle?: string
  dimension: string
  citation: string
}

export interface LocalizedSourceEntry {
  title: string
  dimension?: string
  summary: string
  citations: readonly TorahCitation[]
  subDetails?: readonly {
    label: string
    dimension?: string
    citations: readonly TorahCitation[]
  }[]
  reconciliation?: string
}

export const SOURCE_CATEGORY_HE: Record<SourceCategory, string> = {
  architecture: 'מבנה הבית', materials: 'חומרים וגוונים', vessels: 'כלי המקדש',
  garments: 'כהנים ובגדי כהונה', avodah: 'עבודת המקדש', archaeology: 'הקשר ארכאולוגי',
}

/**
 * The festivals and gatherings of src/data/events.ts, in the order of the drawer: the year from Nissan, then
 * what comes every week, every month or rarely. That file loads on demand, with all their titles, so the start
 * of the app knows only these ids.
 */
export const FESTIVAL_IDS = [
  'pesach', 'shalosh_regalim', 'korban_haomer', 'pesach_sheni', 'shavuos', 'tu_bav_eitzim', 'rosh_hashanah', 'sukkos',
  'shemini_atzeres', 'hakhel', 'yovel', 'chanukah_kislev', 'chanukas_habayis', 'shabbos_lechem', 'rosh_chodesh',
  'kiddush_hachodesh', 'maamad_taanis', 'parah_adumah', 'taharas_hametzora', 'tiglachas_hanazir', 'seder_hasotah',
  'mechusrei_kapparah', 'nesachim_chosamos', 'shekalim_lishkah', 'arachin_bedek_habayis', 'sacred_craftsmen',
  'kohen_gadol_investiture', 'sanhedrin_urim',
] as const satisfies readonly FestivalEventId[]

const side = HAR_HABAYIS.size
// Keep the two messages together so that adding a control requires both languages.
// Numeric replacement slots can be interpolated without introducing Latin text.
const messages: Record<string, readonly [string, string]> = {
  thisWeek: ['This Week: {0}', 'השבוע: {0}'],
  featuredPromoLabel: ['Featured 3D story', 'סיפור מומלץ בתלת־ממד'],
  featuredPromoDismiss: ['Dismiss featured story banner', 'הסתרת התראת הסיפור המומלץ'],
  featuredPromoUpcoming: ['Approaching', 'מתקרב'],
  featuredPromoToday: ['Today', 'היום'],
  nightHintDesktop: ['Night view · Switch to Day', 'מבט לילה · מעבר ליום'],
  nightHintShort: ['Switch to Day', 'מעבר ליום'],
  nightHintTooltip: ['Showing live Jerusalem night. Switch to daylight.', 'מוצג לילה בירושלים בשידור חי. לחצו למעבר לאור יום.'],
  nightHintManualTooltip: ['Currently viewing night or twilight. Switch to daylight.', 'כעת מוצג לילה או דמדומים. לחצו למעבר לאור יום.'],
  guidedTour: ['Guided Tour (Read-Aloud)', 'סיור מודרך בהקראה'],
  classroomMode: ['Classroom / Shiur Mode', 'מצב כיתה ושיעור'],
  printSheet: ['Print Source Sheet', 'הדפסת מראי מקומות'],
  kedushahZones: ['Kedushah Zones', 'תחומי הקדושה'],
  broadWallToggle: ['Broad Wall & Western Hill (Bayis Rishon)', 'החומה הרחבה והגבעה המערבית (בית ראשון)'],
  broadWallHint: [
    'Chizkiyahu’s 7 m Broad Wall & Mishneh quarter (Archaeological Context)',
    'החומה הרחבה מימי חזקיהו ורובע המשנה (רקע ארכיאולוגי)',
  ],
  walkthroughReplay: ['Interface Walkthrough', 'מדריך הממשק'],
  whatsNew: ['What’s New', 'מה חדש'],
  whatsNewHint: ['What each version added', 'מה נוסף בכל גרסה'],
  whatsNewLede: ['The main additions to the model and the app, newest first.', 'עיקרי החידושים בדגם וביישום, מן החדש אל הישן.'],
  whatsNewVersion: ['Version {0}', 'גרסה {0}'],
  walkthroughSkip: ['Skip', 'דלג'],
  walkthroughNext: ['Next', 'הבא'],
  walkthroughFinish: ['Start Exploring', 'התחל לסייר'],
  walkthroughStep: ['Step {0} of {1}', 'שלב {0} מתוך {1}'],
  walkthroughExploreTitle: ['Explore Freely', 'סיור חופשי'],
  walkthroughExploreBody: [
    'Drag to orbit, and scroll or pinch to zoom. Select any building to read its Torah sources, or choose Walk to step inside the courts.',
    'גררו כדי להסתובב סביב המקדש, וגללו או צבטו כדי להתקרב. בחרו בכל מבנה כדי לקרוא את מקורותיו בתורה, או בחרו בהליכה כדי להיכנס אל העזרות.',
  ],
  walkthroughErasTitle: ['{0} Historical Eras & {1} Shittos', '{0} תקופות היסטוריות ו־{1} שיטות'],
  walkthroughErasBody: [
    'Travel from the Mishkan to Bayis Shlishi, and switch between the sourced opinions of Rambam, Rashi, R’ Yehudah, Yechezkel and others.',
    'עברו מן המשכן ועד בית שלישי, והחליפו בין השיטות שבמקורות: רמב״ם, רש״י, רבי יהודה, נבואת יחזקאל ועוד.',
  ],
  walkthroughAvodahTitle: ['Living Avodah, Korbanos & 3D Stories', 'עבודה, קרבנות וסיפורים'],
  walkthroughAvodahBody: [
    'Follow the daily Avodah and Seder HaKorbanos in Classroom or Realistic view. Watch {0} animated stories, take a guided tour, or play a part yourself.',
    'עקבו אחר עבודת היום וסדר הקרבנות, בתצוגה לימודית או מציאותית. צפו ב־{0} סיפורים מונפשים, צאו לסיור מודרך או השתתפו בעצמכם.',
  ],
  walkthroughCutawayTitle: ['Cutaways, Kedushah & Present-Day Overlay', 'חתכים, קדושה והר הבית כיום'],
  walkthroughCutawayBody: [
    'Open the cutaway of the Sanctuary and the 100-amah Beis Dilfa, see the laws of each Kedushah zone as you move, or compare with Jerusalem today.',
    'פתחו את חתך ההיכל ובית דלפא בגובה מאה אמה, ראו את דיני כל תחום קדושה תוך כדי תנועה, או השוו לירושלים של היום.',
  ],
  learningPassport: ['Learning Passport & Offline', 'דרכון לימוד ושימוש ללא רשת'],
  shiurBuilder: ['Custom Tours & Shiurim', 'סיורים ושיעורים אישיים'],
  accountSignIn: ['Sign In', 'כניסה'],
  accountTitle: ['My Account', 'החשבון שלי'],
  saveCurrentView: ['Save Current View', 'שמירת המבט הנוכחי'],
  saveShittahPreset: ['Save Current Shittos', 'שמירת השיטות הנוכחיות'],
  myShittahPresets: ['My Saved Shittah Presets', 'ערכות השיטות השמורות שלי'],
  bookmarkSource: ['Save Source Note', 'שמירת מקור והערה'],
  bookmarkedSource: ['Saved Source', 'מקור שמור'],
  viewSavedToast: ['Current view saved to your account.', 'המבט הנוכחי נשמר בחשבון שלכם.'],
  shittahSavedToast: ['Shittah preset saved to your account.', 'ערכת השיטות נשמרה בחשבון שלכם.'],
  emailVerifiedToast: ['Email address verified. Share links are now enabled.', 'כתובת הדוא״ל אומתה. קישורי שיתוף פעילים כעת.'],
  emailVerifyFailedToast: ['This verification link is invalid or expired.', 'קישור האימות אינו תקין או שפג תוקפו.'],
  sharedTourNotFound: ['This shared tour link is invalid or no longer active.', 'קישור הסיור המשותף אינו תקין או שאינו פעיל עוד.'],
  studyFailed: ['Could not load this activity. Please try again.', 'טעינת הפעילות נכשלה. נסו שוב.'],
  tabEras: ['7 Eras', 'שבע תקופות'],
  todayTitle: ['Present-Day Structures Overlay', 'שכבת מבני הר הבית כיום'],
  todayOff: ['Off', 'כבוי'],
  todayOverlay: ['Overlay', 'שכבה משולבת'],
  todayOnly: ['Today Only', 'היום בלבד'],
  todayOpacity: ['Opacity', 'אטימות'],
  kotel: ['Kotel HaMa’aravi', 'הכותל המערבי'],
  'even-hashtiyah': ['Even HaShtiyah alignment', 'מקומה של אבן השתייה'],
  huldah: ['Southern Huldah Steps & Robinson’s Arch', 'מדרגות חולדה וקשת רובינסון'],
  'golden-gate': ['Sha’ar HaRachamim', 'שער הרחמים'],
  'mount-comparison': ['500 × 500 vs. today’s platform', 'ריבוע של 500 × 500 אמה לעומת המתחם כיום'],
  vr: ['VR', 'מציאות מדומה'],
  vrHint: ['Enter virtual reality', 'כניסה למציאות מדומה'],
  copyViewLink: ['Copy View Link', 'העתק קישור תצוגה'],
  copyViewLinkHint: ['Copy a link that reopens this exact era, hour, language, amah standard and camera view',
    'העתקת קישור שפותח בדיוק את התקופה, השעה, השפה, שיעור האמה והמצלמה שבתצוגה'],
  viewLinkCopied: ['View link copied', 'קישור התצוגה הועתק'],
  viewLinkFailed: ['Copying is blocked here. The view link is now in the address bar.',
    'ההעתקה חסומה כאן. קישור התצוגה מופיע בשורת הכתובת.'],
  appsVr: ['Apps & VR', 'יישומים ומציאות מדומה'],
  appsVrHint: ['Native apps, VR headsets and engine packs', 'יישומים מותקנים, משקפי מציאות מדומה וחבילות למנועי תלת־ממד'],
  appsLede: ['Take the Beis HaMikdash beyond the browser. Every download comes from the permanent releases page.',
    'קחו את בית המקדש אל מחוץ לדפדפן. כל ההורדות מגיעות מדף ההוצאות הקבוע.'],
  appsQuestTitle: ['Meta Quest standalone VR', 'מציאות מדומה עצמאית במשקפי מטא קווסט'],
  appsQuestBody: ['Native Unity 6 OpenXR app, as an online build and an offline classroom build that needs no network.',
    'יישום מקורי במנוע יוניטי 6 עם התקן הפתוח למציאות מדומה, בגרסה מקוונת ובגרסה לכיתה שאינה זקוקה לרשת.'],
  appsQuestTip: ['Instant option: open mikdash.app in Quest Browser and press VR. Nothing to install.',
    'אפשרות מיידית: פותחים את האתר בדפדפן של משקפי קווסט ולוחצים על מציאות מדומה. אין צורך להתקין דבר.'],
  appsAndroidTitle: ['Android phones & tablets', 'טלפונים וטאבלטים באנדרואיד'],
  appsAndroidBody: ['Native Unity app (APK). Download it from the releases page and open the file to install.',
    'יישום מקורי במנוע יוניטי. מורידים מדף ההוצאות ופותחים את הקובץ כדי להתקין.'],
  appsDesktopTitle: ['Windows, macOS & PC VR', 'מחשבים שולחניים ומציאות מדומה למחשב'],
  appsDesktopBody: ['Desktop builds from Unity, and a drop-in Unreal Engine 5.4 / 5.5 plugin under the MIT license. The plugin loads the desktop-hd pack. Use a headset through Quest Link or SteamVR.',
    'גרסאות למחשבים שולחניים במנוע יוניטי, ותוסף מוכן להטמעה במנוע אנריאל 5.4 ו־5.5 ברישיון חופשי. התוסף טוען את חבילת הנכסים באיכות גבוהה למחשב. אפשר להשתמש במשקפים דרך קישור קווסט או דרך סטים־וי־אר.'],
  appsGodotTitle: ['Godot 4.3+ open-source 3D engine', 'מנוע תלת־ממד פתוח – גרסה 4.3 ומעלה'],
  appsGodotBody: ['Open-source modular pack and plugin. Download the godot pack, which imports with no extra extensions.',
    'חבילה ותוסף מודולריים בקוד פתוח. מורידים את החבילה המותאמת למנוע הפתוח, והיא נטענת ללא הרחבות נוספות.'],
  appsDownload: ['Download', 'הורדה'],
  appsGuide: ['Setup guide', 'מדריך התקנה'],
  appsReleases: ['All releases', 'כל ההוצאות'],
  measureTool: ['Measure', 'מדידה'],
  measureHint: ['Measure the distance between two points in the scene', 'מדידת המרחק בין שתי נקודות בסצנה'],
  measureFirst: ['Choose the first point', 'בחרו את הנקודה הראשונה'],
  measureSecond: ['Choose the second point', 'בחרו את הנקודה השנייה'],
  measureTotal: ['Distance', 'מרחק כולל'],
  measureHorizontal: ['Horizontal (ΔXZ)', 'אופקי'],
  measureVertical: ['Vertical (ΔY)', 'אנכי'],
  measureAmos: ['amos', 'אמות'],
  measureMeters: ['m', 'מ׳'],
  measureStandard: ['Amah = {0} cm', 'האמה = {0} ס״מ'],
  measureNew: ['New measurement', 'מדידה חדשה'],
  measureEnd: ['Close ruler', 'סגירת המדידה'],
  vrUnavailable: ['WebXR VR requires a VR headset browser such as Meta Quest or Vision Pro.',
    'לצפייה במציאות מדומה יש לפתוח את האתר בדפדפן של משקפי מציאות מדומה, כגון מטא קווסט או ויז׳ן פרו.'],
  vrRequiresWebgl: ['WebXR VR requires WebGL2. Switch Renderer to WebGL2 in Settings first.',
    'מציאות מדומה פועלת רק במצב הגרפיקה הרגיל. החליפו בהגדרות תחילה.'],
  erasTitle: ['Seven Sanctuaries Through History', 'שבע תקופות המקדש'],
  erasTabHint: ['Mishkan, Shiloh, Givon, Bayis Rishon, Bayis Sheni before and after Herod, and Bayis Shlishi',
    'המשכן, שילה, גבעון, בית ראשון, בית שני בבניין עולי בבל ובבניין הורדוס ובית שלישי'],
  inEveryEra: ['Shown in all seven eras', 'מוצג בכל שבע התקופות'],
  title: ['The Third Beis HaMikdash', 'בית המקדש השלישי'],
  presentOnlyTitle: ['Har HaBayis Today', 'הר הבית היום'],
  brandHebrew: ['בֵּית הַמִּקְדָּשׁ הַשְּׁלִישִׁי', 'בֵּית הַמִּקְדָּשׁ הַשְּׁלִישִׁי'],
  betaBadge: ['BETA', 'בטא'],
  betaBadgeTitle: [
    'Beta release — active architectural, halachic, and visual development',
    'גרסת בטא — בפיתוח אדריכלי, הלכתי וחזותי שוטף',
  ],
  stagingBadge: ['STAGING', 'בדיקות'],
  stagingBadgeTitle: [
    'Staging preview build — pre-release testing environment',
    'סביבת בדיקות — גרסת תצוגה מקדימה לפני פרסום',
  ],
  appLabel: ['Three-dimensional view of the Beis HaMikdash', 'מראה בית המקדש בתלת־ממד'],
  description: ['A cinematic three-dimensional view of the Third Beis HaMikdash.', 'סיור מצולם בדגם תלת־ממדי של בית המקדש השלישי.'],
  scale: [`1 Amah = ${AMAH} m · ${side} × ${side} Amos`, `אמה אחת = ${AMAH} מ׳ · ${side} × ${side} אמות`],
  aweSectionTitle: ['Awe & Grandeur', 'עוצמה וקנה מידה'],
  scaleRefToggle: ['Scale Reference', 'קנה מידה להשוואה'],
  scaleRefHint: [
    'Show 15-story height ruler, 1.75 m human silhouette and 100 m football field',
    'הצגת מד גובה בן 15 קומות, דמות אדם ומגרש כדורגל להשוואה',
  ],
  existingPlatformToggle: ['Built on Today’s Kotel Platform', 'בית שלישי על רחבת הכותל הקיימת'],
  existingPlatformNote: ['Sets Bayis Shlishi onto today’s Kotel retaining walls & modern city', 'מציב את בית שלישי על כתלי הכותל והעיר של ימינו'],
  todayOverlayNote: ['Compare or ghost present-day structures over any Temple era', 'השוואה או שקיפות של מבני ההר כיום מעל כל תקופה'],
  existingPlatformHint: [
    'Show the Third Beis HaMikdash on today’s existing Kotel & Herodian retaining walls with modern Jerusalem (turn off to hide both)',
    'הצגת בית המקדש השלישי על הכותל המערבי וכתלי התמך הקיימים עם ירושלים של היום (כבה להסתרת שניהם)',
  ],
  matmoniyos: ['Matmoniyos · Hidden Ark', 'מטמוניות · גניזת הארון'],
  matmoniyosSub: [
    'Subterranean vault beneath Even HaShtiyah',
    'מערת שלמה תחת אבן השתייה',
  ],
  sanctuaryCutaway: ['Sanctuary Cutaway', 'חתך ההיכל'],
  sanctuaryCutawayHint: [
    'Lift the Sanctuary roof to trace the Amah Traksin Z-path, 4 Yom Kippur entries and the Chuldah rise and tunnel section',
    'הרמת גג ההיכל לצפייה במסלול אמה טרקסין, 4 הכניסות ביום הכיפורים והעלייה וחתך המנהרה בשערי חולדה',
  ],
  keilimStudio: ['Keilim 3D Studio', 'סטודיו כלי המקדש'],
  keilimStudioHint: [
    'Inspect the Aron, Menorah, Shulchan, Kiyor & Altars up close with Exploded View, X-Ray & Cutaway slices',
    'עיון מקרוב בארון, במנורה, בשולחן, בכיור ובמזבחות עם פירוק חלקים, שיקוף וחתך תלת־ממדי',
  ],
  inspectKli3d: ['Inspect & Explode in 3D', 'חקירה ופירוק בתלת־ממד'],
  resetFilters: ['Reset filters', 'איפוס סינון'],
  moreSettings: ['Settings & tools', 'הגדרות וכלים'],
  settingsGroupView: ['Display & Lighting', 'תצוגה ותאורה'],
  settingsGroupAudio: ['Sound & Voices', 'שמע וקולות'],
  settingsGroupStudy: ['Study & Classroom', 'לימוד וכיתה'],
  settingsGroupTools: ['Tools & About', 'כלים ומידע'],
  railExplore: ['Explore', 'סיור'],
  railShittos: ['Shittos', 'שיטות'],
  railAvodah: ['Avodah', 'עבודה'],
  railViews: ['Views', 'תצוגות'],
  railSources: ['Sources', 'מקורות'],
  railSettings: ['Settings', 'הגדרות'],
  railNavLabel: ['Navigation', 'ניווט ראשי'],
  shittosPresetsTab: ['Presets', 'תבניות'],
  shittosGranularTab: ['Granular', 'פירוט'],
  viewsTitle: ['Views & Overlays', 'תצוגות ושכבות'],
  viewsNote: ['Cutaways, Keilim 3D Studio, present-day Temple Mount comparison, Kedushah zones, and research lenses.',
    'חתכי מבנה, אולפן הכלים בתלת־ממד, השוואה להר הבית כיום, מעלות הקדושה ועדשות מחקר.'],
  viewsGroupStructure: ['Structure & Inspection', 'מבנה וחקר'],
  viewsGroupOverlays: ['Present-Day, Kedushah & Scale', 'ימינו, קדושה ומדידה'],
  settingsTitle: ['Settings', 'הגדרות'],
  settingsNote: ['Jerusalem solar time, sound mixer, display quality, language, classroom tools, and exports.',
    'שעת ירושלים, שמע, איכות תצוגה, שפה, כלי שיעור וייצוא.'],
  soundQuickHint: ['Toggle sound (M)', 'הפעלה או השתקה של השמע'],
  reloadPage: ['Reload', 'טעינה מחדש'],
  trySafeMode: ['Try Safe Mode', 'נסו מצב בטוח'],
  webglContextHelp: [
    'Your browser could not start 3D graphics (WebGL 2). Close other 3D tabs, enable Graphics/Hardware Acceleration in browser settings, or restart your browser.',
    'הדפדפן לא הצליח להפעיל גרפיקה תלת־ממדית. סגרו לשוניות תלת־ממד אחרות, הפעילו האצת חומרה בהגדרות הדפדפן או הפעילו מחדש את הדפדפן.',
  ],
  playthroughSectionTitle: ['Interactive Mini Playthroughs', 'מסלולי חוויה אינטראקטיביים'],
  tourStopsHeading: ['Landmarks & Courts', 'נקודות עניין ועזרות'],
  scaleReeds: [`1 Amah = ${AMAH} m · 500 × 500 reeds`, `אמה אחת = ${AMAH} מ׳ · 500 × 500 קנים`],
  amos: ['amos', 'אמות'], metres: ['m', 'מ׳'], seconds: ['seconds', 'שניות'],
  lighting: ['Lighting preset', 'תאורה'],
  auto: ['Film light (auto)', 'תאורה לפי הסרט'],
  timeOfDay: ['Time of day in Jerusalem', 'שעה ביום בירושלים'],
  timeLive: ['Live', 'חי'],
  timeLiveHint: ['Follow the present hour in Jerusalem', 'מעקב אחר השעה בירושלים עכשיו'],
  timeTimelapse: ['Timelapse', 'רצף יום'],
  timeTimelapseHint: ['Play a continuous dawn-to-night solar sweep', 'הרצת מהלך השמש משחר ועד לילה'],
  tamid_morning: ['Morning Tamid', 'תמיד של שחר'],
  midday: ['Midday', 'צהריים'],
  tamid_afternoon: ['Afternoon Tamid', 'תמיד של בין הערביים'],
  twilight: ['Twilight', 'דמדומים'],
  cameraMode: ['Camera mode', 'מצב המצלמה'],
  film: ['Film', 'סרט'], explore: ['Explore', 'סיור חופשי'],
  inspector: ['Inspector', 'מדריך'], sources: ['Sources', 'מקורות'],
  shittos: ['Shittos', 'שיטות'], avodah: ['Avodah', 'עבודת המקדש'],
  export: ['Export .glb (GPL v3)', 'ייצוא הדגם (רישיון גנו 3)'], hud: ['HUD', 'תצוגה'],
  language: ['Language', 'שפה'], langLabel: ['Language', 'שפה'], english: ['English', 'אנגלית'], hebrew: ['עברית', 'עברית'],
  inspectorHint: ['Tour and points of interest (I)', 'סיור ונקודות עניין (ן)'],
  sourcesHint: ['Torah sources for every detail (S in the film, / at any time)', 'מקורות לכל פרט (ד בסרט, מקש נקודה לחיפוש בכל עת)'],
  hudHint: ['Change display (H)', 'שינוי תצוגה (י)'],
  help: ['Select any detail for its Torah sources · drag to look · scroll to zoom · W A S D move · Q E down and up · Shift faster',
    'בחרו פרט לעיון במקורות · גררו כדי להביט סביב · גללו לשינוי המרחק · תנועה וגובה במקשי צד שמאל · מקש ההיסט להאצה'],
  shortcuts: ['Space play or pause · ← → seek 5 seconds · C camera · H display · I inspector · / search · ? shortcuts · Esc close',
    'רווח להפעלה או להשהיה · חצים לדילוג של 5 שניות · ב למצלמה · י לתצוגה · ן למדריך · נקודה לחיפוש · סימן שאלה לקיצורים · מקש הביטול לסגירה'],
  shortcutsTitle: ['Keyboard Shortcuts', 'קיצורי מקלדת'],
  shortcutsHint: ['View keyboard shortcuts (?)', 'הצגת קיצורי מקלדת (?)'],
  shortcutsLede: ['Quick keys while exploring the model. Shortcuts pause while typing or inside a story.',
    'מקשי קיצור בזמן הסיור בדגם. הקיצורים מושהים בעת הקלדה או בתוך סיפור.'],
  shortcutsGroupNav: ['Navigation & Camera', 'ניווט ומצלמה'],
  shortcutsGroupModes: ['Panels & Display', 'חלוניות ותצוגה'],
  shortcutsGroupPlayback: ['Playback & Audio', 'נגינה ושמע'],
  shortcutsGroupDialogs: ['Search & Dialogs', 'חיפוש וחלונות'],
  shortcutsGroupPlaythrough: ['Interactive Playthroughs', 'מסלולי חוויה'],
  scCamera: ['Toggle Film / Explore camera', 'מעבר בין מצלמת סרט לסיור חופשי'],
  scWalk: ['Toggle Walk mode', 'הפעלה או יציאה מהליכה'],
  scInteract: ['Interact / examine (in Playthrough)', 'פעולה או בדיקה (במסלול חוויה)'],
  scGreet: ['Greet (in Playthrough)', 'ברכת שלום (במסלול חוויה)'],
  scBow: ['Bow (in Playthrough)', 'קידה (במסלול חוויה)'],
  scAskWay: ['Ask the way (in Playthrough)', 'שאילת דרך (במסלול חוויה)'],
  scMove: ['Move forward, left, back, right', 'תנועה קדימה, שמאלה, אחורה וימינה'],
  scElev: ['Move down / up (in Explore)', 'ירידה או עלייה בגובה (בסיור חופשי)'],
  scSprint: ['Move faster', 'תנועה מהירה'],
  scSeek: ['Seek film 5 s / Prev or Next stage', 'דילוג 5 שניות בסרט או מעבר בין שלבים'],
  scPlay: ['Play / Pause film or sequence', 'הפעלה או השהיה של הסרט או סדר העבודה'],
  scMute: ['Mute / Unmute audio', 'השתקה או הפעלה של השמע'],
  soundSettings: ['Sound settings', 'הגדרות שמע'],
  scInspector: ['Toggle Tour & Inspector drawer', 'פתיחה או סגירה של חלונית הסיור והמדריך'],
  scSources: ['Toggle Sources tab (L anytime, S in Film)', 'פתיחה או סגירה של לשונית המקורות (ל בכל עת, ד בסרט)'],
  scHud: ['Cycle HUD display mode', 'שינוי מצב התצוגה'],
  scSearch: ['Open global search (Command Palette)', 'פתיחת חיפוש מהיר'],
  scHelp: ['Open Keyboard Shortcuts', 'פתיחת חלון קיצורי המקלדת'],
  scClose: ['Close drawer, menu, cutaway or modal', 'סגירת חלונית, תפריט, חתך או חלון'],
  scKeySpace: ['Space', 'רווח'],
  scKeyShift: ['Shift', 'מקש ההיסט'],
  scKeyEsc: ['Esc', 'ביטול'],
  scKeyNoteHe: ['On a Hebrew keyboard, the physical letter keys still work for camera, display and walking.',
    'במקלדת עברית מקשי האותיות הפיזיים ממשיכים לפעול למצלמה, לתצוגה ולהליכה.'],
  clickHint: ['Select any structure, vessel, or Kohen for Torah sources', 'בחרו מבנה, כלי או כהן לעיון במקורות'],
  tipHint: ['Select for Torah sources', 'בחרו לעיון במקורות'],
  play: ['Play', 'הפעלה'], pause: ['Pause', 'השהיה'], prev: ['Prev', 'הקודם'], next: ['Next', 'הבא'],
  filmTime: ['Film time', 'זמן הסרט'], chapters: ['Chapters', 'פרקים'],
  inspectorTitle: ['Torah Sources & Vessel Inspector', 'מקורות ועיון בכלי המקדש'],
  inspectorLabel: ['Torah sources and vessel inspector', 'מקורות ועיון בכלי המקדש'],
  closeInspector: ['Close inspector', 'סגירת המדריך'], inspectorLists: ['Inspector lists', 'רשימות המדריך'],
  tour: ['Tour & POIs', 'סיור ונקודות עניין'], allSources: ['All Sources', 'כל המקורות'],
  backTour: ['← Tour & POIs', '→ סיור ונקודות עניין'], backSources: ['← All Sources', '→ כל המקורות'],
  viewFullSources: ['View Full Torah Sources →', 'לעיון בכל המקורות ←'],
  searchOpen: ['Search', 'חיפוש'],
  searchOpenHint: [
    'Search stories, ceremonies, Keilim, Shittos & sources (/ or Ctrl+K)',
    'חיפוש סיפורים, מעמדות, כלים, שיטות ומקורות (/)',
  ],
  searchPlaceholder: [
    'Search stories, ceremonies, Keilim, Shittos & sources…',
    'חיפוש סיפורים, מעמדות, כלים, שיטות ומקורות…',
  ],
  searchNoResults: ['No matching Temple topics found', 'לא נמצאו נושאי מקדש תואמים'],
  searchLoading: ['Loading Temple index…', 'טוען מפתח המקדש…'],
  searchCatAll: ['All', 'הכל'],
  searchCatStories: ['Stories', 'סיפורים'],
  searchCatCeremonies: ['Ceremonies', 'מעמדות'],
  searchCatKeilim: ['Keilim', 'כלים'],
  searchCatShittos: ['Shittos', 'שיטות'],
  searchCatKorbanos: ['Korbanos', 'קרבנות'],
  searchCatPlaythroughs: ['Play', 'חוויות'],
  searchCatEras: ['Eras', 'תקופות'],
  searchCatSources: ['Sources', 'מקורות'],
  searchCatTools: ['Tools & Views', 'כלים ותצוגות'],
  searchShortcutHint: [
    'Up/Down navigate · Enter open · Esc close',
    'חיצים לניווט · כניסה לפתיחה · בריחה לסגירה',
  ],
  searchLabel: ['Search the sources', 'חיפוש במקורות'],
  category: ['Category', 'נושא'], all: ['All', 'הכול'],
  architecture: ['Architecture', SOURCE_CATEGORY_HE.architecture], materials: ['Materials & Colors', SOURCE_CATEGORY_HE.materials],
  vessels: ['Sacred Vessels', SOURCE_CATEGORY_HE.vessels], garments: ['Garments & Kohanim', SOURCE_CATEGORY_HE.garments],
  source: ['source', 'מקור'], sourcePlural: ['sources', 'מקורות'], detail: ['detail', 'פרט'], details: ['details', 'פרטים'],
  sourceCount: ['{0} of {1} entries', '{0} מתוך {1} ערכים'],
  noResults: ['Nothing matches. Try another spelling, or choose All.', 'לא נמצאו תוצאות. נסו כתיב אחר או בחרו ״הכול״.'],
  dimensions: ['Dimensions', 'מידות'], flyToDetail: ['Fly Camera to Detail', 'התמקדות בפרט'],
  primarySources: ['Primary Torah Sources', 'מקורות עיקריים'],
  archaeology: ['Archaeological Context', SOURCE_CATEGORY_HE.archaeology],
  allTorah: ['All Torah', 'כל מקורות התורה'],
  archaeologySources: ['Archaeological & Primary Context', 'מקורות ארכאולוגיים והקשר תורני'],
  archaeologyNote: ['Archaeological Context — Excavated finds shown as historical context alongside the model. Primary Torah and Chazal measurements always govern the architecture.',
    'הקשר ארכאולוגי — ממצאים ארכאולוגיים המוצגים כרקע היסטורי לצד הדגם. מידות התורה וחז״ל הן הקובעות תמיד את המבנה.'],
  sourcesChazonIshNote: ['Inline prose dimensions reflect the 48 cm amah; live 3D, Measure Tool, Sanctuary Cutaway & Keilim Studio use 57.6 cm (Chazon Ish). Archaeological measurements are unchanged.',
    'המידות בטקסט המקורות הן לפי אמה של 48 ס״מ; הדגם התלת־ממדי, כלי המדידה, חתך ההיכל ומעבדת הכלים מוצגים לפי חזון איש (57.6 ס״מ). מידות ארכיאולוגיות אינן משתנות.'],
  torahCategories: ['Torah and Chazal sources', 'מקורות התורה וחז״ל'],
  granularDetails: ['Granular Details', 'פרטי המבנה והכלים'],
  detailsSources: ['Details & Their Sources', 'פרטים ומקורותיהם'],
  reconciliation: ['Halachic Reconciliation & Reconstruction Note', 'יישוב המקורות והערות לשחזור'],
  sourceEnglishOnlyNotice: ['Summary shown in English', 'התקציר מוצג באנגלית'],
  halachicReconciliation: ['Halachic Reconciliation', 'יישוב השיטות בהלכה'],
  expandAll: ['Expand all', 'פתיחת הכול'], collapseAll: ['Collapse all', 'סגירת הכול'],
  exporting: ['Building the .glb model…', 'הכנת הדגם לייצוא…'],
  exported: ['Saved third-beis-hamikdash.glb ({0} MB · GNU GPL v3.0)', 'הדגם נשמר ({0} מגה־בתים · רישיון גנו 3)'],
  exportFailed: ['Export failed', 'ייצוא הדגם נכשל'],
  loading: ['Doing a mitzvah…', 'מקיימים מצווה…'],
  loadingMountain: ['Adding a stone to Har HaBayis…', 'מוסיפים אבן להר הבית…'],
  loadingMaterials: ['Preparing stone, gold, and linen…', 'מכינים את האבן, הזהב והפשתן…'],
  loadingHouse: ['Building the Beis HaMikdash…', 'בונים את בית המקדש…'],
  loadingVessels: ['Setting the sacred Keilim…', 'מציבים את כלי הקודש…'],
  loadingKohanim: ['The Kohanim take their places…', 'הכהנים נעמדים במקומותיהם…'],
  loadingLight: ['Kindling the morning light…', 'מאירים את אור השחר…'],
  loadingStory: ['Loading 3D story…', 'טוען סיפור בתלת־ממד…'],
  loadingFailed: ['The view could not load', 'טעינת התצוגה נכשלה'],
  qualityUltraLow: ['Ultra Low (Fast · No People)', 'קל במיוחד (מהיר · ללא דמויות)'],
  showKohanimToggle: ['Kohanim & Levi\'im', 'כהנים ולויים'],
  showOtherPeopleToggle: ['Other People & Visitors', 'מבקרים ועולי רגל'],
  overheardVoicesToggle: ['Overheard Voices', 'קולות מהסביבה'],
  overheardVoicesHint: ['Show floating speech bubbles from nearby Kohanim & pilgrims', 'הצגת בועות דיבור מכהנים ועולי רגל קרובים'],
  listenIn: ['Listen In', 'האזנה מקרוב'],
  listenInHint: ['Hear the 3 Batei Din and the people around you, in English', 'האזינו לשלושת בתי הדין ולאנשים שסביבכם, באנגלית'],
  immersiveUiToggle: ['Minimal Interface', 'תצוגה נקייה'],
  welcomeExploreToast: ['Drag to explore · Select any structure or person · ? for shortcuts', 'גררו לסיור · בחרו מבנה או דמות · סימן שאלה לקיצורים'],
  cardMore: ['Details', 'פרטים'],
  cardLess: ['Less', 'מזער'],
  personArchetypeBadge: ['Representative Halachic Figure', 'דמות הלכתית מייצגת'],
  personFollow: ['Walk With Them', 'צעד עמו'],
  personFollowing: ['Stop Following', 'עצור מעקב'],
  personReadAloud: ['Read Aloud', 'הקרא'],
  personStopReading: ['Stop Reading', 'עצור הקראה'],
  personFullSource: ['Full Torah Source', 'מקור מלא בתורה'],
  personClose: ['Close character card', 'סגור כרטיס דמות'],
  personDoingNow: ['Now:', 'כעת:'],
  loaderSlowHint: ['Taking a while to load? Switch to Ultra-Low mode (faster, no people).', 'הטעינה אורכת זמן רב? עברו למצב קל במיוחד (מהיר יותר, ללא דמויות).'],
  loaderSlowBtn: ['Switch to Ultra-Low', 'מעבר למצב קל במיוחד'],
  shittahExpandAll: ['Expand all', 'פתיחת הכול'],
  shittahCollapseAll: ['Collapse all', 'צמצום הכול'],
  shittahPresetPrimary: ['Primary Blueprints', 'תבניות יסוד'],
  shittahPresetCommentators: ['Commentators', 'מפרשי המקרא'],
  shittahPresetComparisons: ['Study Comparisons', 'השוואות לעיון'],
  updateReady: ['New version ready — tap to refresh', 'גרסה חדשה מוכנה — לחצו לרענון'],
  updateReadyClick: ['New version ready — click to refresh', 'גרסה חדשה מוכנה — לחצו לרענון'],
  refreshNow: ['Refresh', 'רענון'],
  audioMaster: ['Master', 'ראשי'],
  soundAutoplayBlocked: ['Enable Sound again to allow browser audio playback', 'הפעילו שוב את השמע כדי לאפשר השמעה בדפדפן'],
  offlineClassroomBtn: ['Offline Classroom', 'כיתה לא־מקוונת'],
  walkMenuBtn: ['Panels', 'תפריט'],
  archCrossStudio: ['3D Finds Studio', 'סטודיו ממצאים'],
  archCrossSources: ['Archaeology Sources', 'מקורות ארכאולוגיה'],
  rendererLabel: ['Renderer', 'מנוע תצוגה'],
  rendererWebgl: ['WebGL (Standard)', 'תצוגה רגילה'],
  rendererWebgpu: ['WebGPU (Beta)', 'מנוע גרפי מתקדם (בטא)'],
  rendererWebgpuUnsupported: ['WebGPU is not supported in this browser', 'מנוע גרפי מתקדם אינו נתמך בדפדפן זה'],
  shittosTitle: ['Compare Shittos', 'השוואת שיטות'],
  shittosHint: ['Compare interpretations in the model', 'השוואת פירושים בדגם'],
  presets: ['Presets', 'שיטות להשוואה'], custom: ['Custom', 'בחירה אישית'],
  shittosNote: ['Each preset combines sources for study. Individual choices are explained below.', 'כל תצוגה משלבת מקורות לצורך הלימוד. להלן המקור לכל בחירה.'],
  shittosRelevant: ['Relevant to {0} ({1})', 'רלוונטי {0} ({1})'],
  shittosOthers: ['Other Eras ({0})', 'תקופות אחרות ({0})'],
  // The name of each era on a pill, and after "Relevant to", where the Hebrew preposition joins the name.
  shittosEra_mishkan: ['Mishkan', 'המשכן'], shittosFor_mishkan: ['the Mishkan', 'למשכן'],
  shittosEra_givon: ['Bamah Gedolah · Givon', 'הבמה הגדולה · גבעון'], shittosFor_givon: ['Givon', 'לגבעון'],
  shittosEra_shiloh: ['Mishkan Shiloh', 'משכן שילה'], shittosFor_shiloh: ['Mishkan Shiloh', 'למשכן שילה'],
  shittosEra_bayis_rishon: ['Bayis Rishon', 'בית ראשון'], shittosFor_bayis_rishon: ['Bayis Rishon', 'לבית ראשון'],
  shittosEra_bayis_sheni_ezra: ['Bayis Sheni · Ezra', 'בית שני · עזרא'], shittosFor_bayis_sheni_ezra: ['Bayis Sheni · Ezra', 'לבית שני · עזרא'],
  shittosEra_bayis_sheni: ['Bayis Sheni', 'בית שני'], shittosFor_bayis_sheni: ['Bayis Sheni', 'לבית שני'],
  shittosEra_bayis_shlishi: ['Bayis Shlishi', 'בית שלישי'], shittosFor_bayis_shlishi: ['Bayis Shlishi', 'לבית שלישי'],
  reset: ['Reset', 'איפוס'],
  resetDefaults: ['Restore defaults', 'חזרה לברירת המחדל'], viewDifference: ['View Difference', 'הצגת ההבדל'],
  compareShittos: ['Compare Shittos', 'השוואת שיטות'],
  compareShittosHint: ['Compare two commentary presets side by side with a 3D translucent overlay', 'השוואת שתי שיטות פרשנים זו מול זו בשכבה שקופה בתלת־ממד'],
  compareTitle: ['Shittah Visual Compare', 'השוואת שיטות בתלת־ממד'],
  compareBaseLabel: ['Solid Model', 'דגם מוצק'],
  compareGhostLabel: ['Ghost Overlay', 'שכבה שקופה'],
  compareSwap: ['Swap opinions', 'החלפת השיטות'],
  compareOpacity: ['Overlay opacity', 'שקיפות השכבה'],
  compareDiffCount: ['differences', 'הבדלים'],
  compareIdentical: ['Both presets agree on every modelled reading.', 'שתי השיטות שוות בכל הפרטים המודגמים.'],
  compareGhostBadge: ['3D', 'תלת־ממד'],
  compareCollapse: ['Toggle details', 'הצגה או הסתרה של הפירוט'],
  compareClose: ['Exit compare', 'סגירת ההשוואה'],
  visualContextHeading: ['Visual Context & Lenses', 'עדשות והקשר חזותי'],
  lensSubterranean: ['Subterranean X-Ray', 'רנטגן תת־קרקעי'],
  lensSubterraneanHint: ['Reveal Mount Moriah bedrock contours, cisterns, subterranean caves, and hydrology paths', 'חשיפת קווי הסלע של הר המוריה, בורות המים, המערות ונתיבי המים'],
  lensCertainty: ['Certainty Lens', 'עדשת ודאות המקור'],
  lensCertaintyHint: ['Color-code scene geometry by explicit source, calculation, interpretation, reconstruction, or excavated find', 'צביעת המבנה לפי מקור מפורש, חישוב, שיטה הלכתית, שחזור או ממצא שנחשף בחפירה'],
  lensSightlines: ['Sightlines & Viewshed', 'קווי ראייה ותצפית'],
  lensSightlinesHint: ['Visualize Shiloh’s Bechol HaRo’eh viewshed, Parah Adumah axis, and Degalim orientation rays', 'הצגת תחום הראייה בשילה, ציר פרה אדומה וכיווני הדגלים'],
  lensEraGhost: ['Era Footprint Ghost', 'השוואת תקופות'],
  lensEraGhostHint: ['Overlay translucent footprints of any Temple era aligned on Even HaShtiyah', 'שכבה שקופה של מידות כל תקופה מעוגנת על אבן השתייה'],
  lensFindPins: ['Findspot Pins', 'סיכות ממצאים'],
  lensFindPinsHint: ['Display interactive archaeological findspot markers with links to sources and Studio replicas', 'הצגת סיכות ממצאים ארכאולוגיים לחיצות המקושרות למקורות ולמעבדת הכלים'],
  lensHorizonCompass: ['Horizon Compass', 'מצפן אופק'],
  lensHorizonCompassHint: ['Show era-aware landmark bearings along the Jerusalem, Shiloh, or Desert horizon', 'הצגת סרגל כיווני הרים ואתרים מותאם לתקופה המוצגת'],
  lensStratigraphy: ['Masonry Stratigraphy', 'שלבי בנייה ורבדים'],
  lensStratigraphyHint: ['Highlight pre-Herodian, Herodian, and First Temple/Nehemiah masonry seams along the retaining walls', 'סימון תפרי הבנייה מתקופות חשמונאים, הורדוס ובית ראשון לאורך כתלי התמך'],
  lensStationsJourney: ['Mishkan & Ark Journey', 'מסע המשכן והארון'],
  lensStationsJourneyHint: ['Explore the nine historical stations from Sinai through Shiloh to Jerusalem', 'ציר זמן אינטראקטיבי של תשע התחנות מסיני ועד ירושלים'],
  close: ['Close', 'סגירה'], back: ['Back', 'חזרה'], selected: ['Selected', 'נבחר'],
  avodahTitle: ['Seder HaAvodah', 'סדר העבודה'], chooseSequence: ['Choose a sequence', 'בחירת סדר עבודה'],
  yom_kippur: ['Yom Kippur', 'יום הכיפורים'], tamid: ['Korban Tamid', 'קרבן התמיד'],
  korbanos: ['Order of the Offerings', 'סדר הקרבנות'],
  korbanosListNote: ['Ten scenes of the offerings: where each is slaughtered, how its blood is given, and who eats it.',
    'עשרה מעמדים של הקרבנות: היכן כל קרבן נשחט, כיצד ניתן דמו ומי אוכל אותו.'],
  korbanIndividualTitle: ['Individual Korbanos', 'סדר לכל קרבן בפני עצמו'],
  korbanIndividualNote: ['Step-by-step sequence for each Korban family — from Semichah and slaughter to Zerikah, burning, and eating.',
    'רצף מודרך לכל מין קרבן בפני עצמו — מסמיכה ושחיטה ועד זריקת הדם, הקטרה ואכילה.'],
  realismLabel: ['Avodah Detail', 'רמת פירוט בעבודה'],
  realismClassroom: ['Classroom', 'כיתה'],
  realismClassroomHint: ['Clean halachic markers & vessels', 'סימונים הלכתיים נקיים וכלים'],
  realismRealistic: ['Realistic', 'מציאותי'],
  realismRealisticHint: ['Animated Zerikas HaDam, altar marks & Eivarim', 'זריקת דם מונפשת, סימני המזבח ואיברים'],
  korbanClassLabel: ['Halachic classification', 'סיווג הלכתי'],
  korbanViewsLabel: ['Camera views', 'זוויות צפייה'],
  korbanViewSemichah: ['Semichah & Rings', 'סמיכה וטבעות'],
  korbanViewShechitah: ['Shechitah & Kabbalah', 'שחיטה וקבלה'],
  korbanViewFlaying: ['Flaying (Hooks)', 'הפשט (אונקליות)'],
  korbanViewWashing: ['Cutting & Washing', 'ניתוח והדחה'],
  korbanViewSalting: ['Salting (Kevesh)', 'מליחה (כבש)'],
  korbanViewAltar: ['Placing on Fire', 'הקטרה על המערכה'],
  kodshei_kodashim: ['Kodshei Kodashim', 'קדשי קדשים'],
  kodashim_kalim: ['Kodashim Kalim', 'קדשים קלים'],
  tabGuided: ['Avodah & Events', 'עבודה ומועדים'],
  tabGuidedHint: ['The daily Avodah, Yom Kippur, the festivals and the national gatherings, stage by stage',
    'העבודה בכל יום, יום הכיפורים, המועדים ומעמדי העם, שלב אחר שלב'],
  listDaily: ['Daily Avodah', 'עבודת היום'], listFestivals: ['Festivals & Gatherings', 'מועדים ומעמדות'],
  festivalsTitle: ['Festivals & National Gatherings', 'מועדים ומעמדות העם'],
  dailyNote: ['The eleven stages of an ordinary day, from the night watch to the closing of the gates.',
    'אחד עשר שלבים של יום רגיל, משמירת הלילה ועד נעילת השערים.'],
  festivalsNote: ['Yom Kippur and {0} other ceremonies in the era in view. The notes say what the sources record for that era.',
    'יום הכיפורים ועוד {0} מעמדות בתקופה המוצגת. ההערות מציינות מה ידוע מן המקורות באותה תקופה.'],
  festCatAnnual: ['Annual Festivals (Moadim)', 'מועדי השנה'],
  festCatWeekly: ['Weekly, Monthly & Altar Services', 'שבת, ראש חודש וסדר המזבח'],
  festCatPersonal: ['Personal & Purification Rites', 'טהרה ונדרי יחיד'],
  festCatNational: ['National, Treasury & Priestly Ceremonies', 'מעמדות העם, האוצר והכהונה'],
  stageVoice: ['Voice', 'הקראה'],
  stageVoiceStop: ['Stop voice', 'עצירת הקראה'],
  stageLabels: ['Labels', 'תוויות'],
  stageFactsWho: ['Who', 'מי'],
  stageFactsWhere: ['Where', 'היכן'],
  stageFactsRule: ['Key Law', 'עיקר הדין'],
  stageStepsTitle: ['Step by Step', 'שלבי המעמד'],
  stageShittosTitle: ['Shittos for This Rite', 'שיטות למעמד זה'],
  loadingEvents: ['Loading the ceremonies…', 'המעמדות נטענים…'],
  live: ['Live Now', 'עכשיו במקדש'],
  liveReturn: ['Return to live time', 'חזרה לזמן הנוכחי'],
  liveShir: ['Shir Shel Yom, {0}: Tehillim {1} · {2}', 'שיר של יום, {0}: תהלים {1} · {2}'],
  liveHours: ['From {0} to {1}', 'מן השעה {0} עד {1}'],
  startEvent: ['Start event', 'הצגת המעמד'], exitEvent: ['Exit Event', 'יציאה מן המעמד'],
  viewEventInEra: ['View in {0}', 'הצגה ב{0}'],
  eventNotInEra: ['This ceremony belongs to the Jerusalem Temple eras and is not staged here.', 'מעמד זה שייך לתקופות בית המקדש בירושלים ואינו מוצג בתקופה זו.'],
  eventStages: ['Overview and {0} stages', 'סקירה ו־{0} שלבים'],
  eventFailed: ['The event could not load. Check the connection and try again.', 'טעינת המעמד נכשלה. בדקו את החיבור ונסו שוב.'],

  startSequence: ['Start sequence', 'תחילת סדר העבודה'], exitSequence: ['Exit Sequence', 'יציאה מסדר העבודה'],
  stageShowDetails: ['Details', 'פרטים'], stageHideDetails: ['Hide', 'הסתר'],
  replay: ['Replay', 'הפעלה חוזרת'], restart: ['Restart', 'מהתחלה'], stages: ['Stages', 'שלבים'],
  stage: ['Stage', 'שלב'], of: ['of', 'מתוך'], stageOf: ['Stage {0} of {1}', 'שלב {0} מתוך {1}'],
  bigdei_zahav: ['Bigdei Zahav', 'בגדי זהב'], bigdei_lavan: ['Bigdei Lavan', 'בגדי לבן'],
  mount: ['Dawn', 'שחר'], outer: ['East Gate', 'שער המזרח'], court: ['Outer Court', 'החצר החיצונה'],
  inner: ['Azarah', 'העזרה'], altar: ['Altar', 'המזבח'], basin: ['Basin', 'הכיור'],
  rings: ['North Azarah', 'צפון העזרה'], ulam: ['Ulam', 'האולם'], heichal: ['Heichal', 'ההיכל'],
  menorah: ['Menorah', 'המנורה'], incense: ['Kohen Gadol', 'כהן גדול'], table: ['Shulchan', 'השולחן'],
  ark: ['Ark', 'הארון'], doors: ['Doors', 'הדלתות'], water: ['Water', 'המים'], skyline: ['Twilight', 'דמדומים'],
}

const strings = (index: 0 | 1) => Object.fromEntries(Object.entries(messages).map(([key, pair]) => [key, pair[index]]))
export const UI_STRINGS: Record<BaseLang, Record<string, string>> = { en: strings(0), he: strings(1) }

interface RuntimeLocalePack extends Omit<LocalePack, 'shittahControls'> {
  readonly shittahControls: Readonly<Record<string, { readonly title: string; readonly options: readonly string[] | Readonly<Record<string, string>> }>>
}
const loadedLocales: Partial<Record<ExtraLang, RuntimeLocalePack>> = {}
const localePromises: Partial<Record<ExtraLang, Promise<void>>> = {}

type LocaleSourcesMap = Readonly<Record<string, LocaleSourceEntry>>
type LocaleToursMap = Readonly<Record<string, LocaleTourOverlay>>
type LocaleStoriesMap = Readonly<Record<string, LocaleStoryOverlay>>
type LocaleEventsMap = Readonly<Record<string, LocaleEventOverlay>>
type LocaleParshaMap = Readonly<Record<string, LocaleParshaOverlay>>

const localeContents: Partial<Record<ExtraLang, LocaleContentPack>> = {}
const localeSources: Partial<Record<ExtraLang, LocaleSourcesMap>> = {}
const localeTours: Partial<Record<ExtraLang, LocaleToursMap>> = {}
const localePlaythroughs: Partial<Record<ExtraLang, LocalePlaythroughPack>> = {}
const localeAvodah: Partial<Record<ExtraLang, LocaleAvodahPack>> = {}
const localeStories: Partial<Record<ExtraLang, LocaleStoriesMap>> = {}
const localeEvents: Partial<Record<ExtraLang, LocaleEventsMap>> = {}
const localeParsha: Partial<Record<ExtraLang, LocaleParshaMap>> = {}

const localeSourcesPromises: Partial<Record<ExtraLang, Promise<void>>> = {}
const localeToursPromises: Partial<Record<ExtraLang, Promise<void>>> = {}
const localePlaythroughsPromises: Partial<Record<ExtraLang, Promise<void>>> = {}
const localeAvodahPromises: Partial<Record<ExtraLang, Promise<void>>> = {}
const localeStoriesPromises: Partial<Record<ExtraLang, Promise<void>>> = {}
const localeEventsPromises: Partial<Record<ExtraLang, Promise<void>>> = {}
const localeParshaPromises: Partial<Record<ExtraLang, Promise<void>>> = {}

const extraOf = (lang: Lang): ExtraLang | null => (isExtraLang(lang) ? lang : null)

export const areLocaleSourcesLoaded = (lang: Lang): boolean => {
  const extra = extraOf(lang)
  return extra !== null && Boolean(localeSources[extra])
}
export const getLocaleContent = (lang: Lang): LocaleContentPack | null => {
  const extra = extraOf(lang)
  return extra ? (localeContents[extra] ?? null) : null
}
export const getLocaleChapter = (lang: Lang, id: string) => getLocaleContent(lang)?.chapters[id]
export const getLocalePoi = (lang: Lang, id: string) => getLocaleContent(lang)?.pois[id]
export const getLocaleEra = (lang: Lang, id: string) => getLocaleContent(lang)?.eras[id]
export const getLocaleCertainty = (lang: Lang, level: string) => getLocaleContent(lang)?.certaintyMeta[level]
export const getLocaleKedushahLevel = (lang: Lang, id: string) => getLocaleContent(lang)?.kedushahLevels[id]
export const getLocaleKedushahRole = (lang: Lang, role: string) => getLocaleContent(lang)?.kedushahRoles[role]
export const getLocalePracticeLabel = (lang: Lang, practice: string) => getLocaleContent(lang)?.practiceLabels[practice]
export const getLocaleSourceTitle = (lang: Lang, id: string) => getLocaleContent(lang)?.sourceTitles[id]
/** The short name of a sacred vessel, or of a shelf of the Keilim Studio, in Yiddish, French, Russian or Spanish. */
export const getLocaleKeliName = (lang: Lang, id: string) => getLocaleContent(lang)?.keilimNames[id]
/**
 * The full name of a sacred vessel in those languages: the title of its source card, or else its short name.
 * The Keilim Studio, the Visitor Passport and the Shiur builder all name a vessel with this.
 */
export function getLocaleKeliTitle(lang: Lang, id: string): string | undefined {
  const title = getLocaleSourceTitle(lang, id)
  // The studio and the passport mark excavated finds themselves, so the title need not end with it.
  const context = ` · ${getLocaleKeliName(lang, 'archaeology')}`
  return title?.endsWith(context) ? title.slice(0, -context.length) : title ?? getLocaleKeliName(lang, id)
}
export const getLocaleChangelog = (lang: Lang, version: string) => getLocaleContent(lang)?.changelog[version]
export const getLocaleMisc = (lang: Lang) => getLocaleContent(lang)?.miscUi
export const getLocaleSources = (lang: Lang): LocaleSourcesMap | null => {
  const extra = extraOf(lang)
  return extra ? (localeSources[extra] ?? null) : null
}
export const getLocaleTours = (lang: Lang): LocaleToursMap | null => {
  const extra = extraOf(lang)
  return extra ? (localeTours[extra] ?? null) : null
}
export const getLocalePlaythroughs = (lang: Lang): LocalePlaythroughPack | null => {
  const extra = extraOf(lang)
  return extra ? (localePlaythroughs[extra] ?? null) : null
}
export const getLocaleAvodah = (lang: Lang): LocaleAvodahPack | null => {
  const extra = extraOf(lang)
  return extra ? (localeAvodah[extra] ?? null) : null
}
export const getLocaleStories = (lang: Lang): LocaleStoriesMap | null => {
  const extra = extraOf(lang)
  return extra ? (localeStories[extra] ?? null) : null
}
export const getLocaleEvents = (lang: Lang): LocaleEventsMap | null => {
  const extra = extraOf(lang)
  return extra ? (localeEvents[extra] ?? null) : null
}
export const getLocaleParsha = (lang: Lang): LocaleParshaMap | null => {
  const extra = extraOf(lang)
  return extra ? (localeParsha[extra] ?? null) : null
}

function loadByExtraLang<T>(
  lang: Lang,
  cache: Partial<Record<ExtraLang, T>>,
  promises: Partial<Record<ExtraLang, Promise<void>>>,
  loader: (extra: ExtraLang) => Promise<T>,
): Promise<void> {
  const extra = extraOf(lang)
  if (!extra || cache[extra]) return Promise.resolve()
  const existing = promises[extra]
  if (existing) return existing
  const task = loader(extra)
    .then((mod) => { cache[extra] = mod })
    .catch((err: unknown) => {
      delete promises[extra]
      throw err
    })
  promises[extra] = task
  return task
}

export const ensureLocaleSources = (lang: Lang): Promise<void> =>
  loadByExtraLang(lang, localeSources, localeSourcesPromises, (extra) => {
    switch (extra) {
      case 'yi': return import('./locales/yiSources').then((m) => m.LOCALE_SOURCES)
      case 'fr': return import('./locales/frSources').then((m) => m.LOCALE_SOURCES)
      case 'ru': return import('./locales/ruSources').then((m) => m.LOCALE_SOURCES)
      case 'es': return import('./locales/esSources').then((m) => m.LOCALE_SOURCES)
    }
  })

export const ensureLocaleTours = (lang: Lang): Promise<void> =>
  loadByExtraLang(lang, localeTours, localeToursPromises, (extra) => {
    switch (extra) {
      case 'yi': return import('./locales/yiTours').then((m) => m.LOCALE_TOURS)
      case 'fr': return import('./locales/frTours').then((m) => m.LOCALE_TOURS)
      case 'ru': return import('./locales/ruTours').then((m) => m.LOCALE_TOURS)
      case 'es': return import('./locales/esTours').then((m) => m.LOCALE_TOURS)
    }
  })

export const ensureLocalePlaythroughs = (lang: Lang): Promise<void> =>
  loadByExtraLang(lang, localePlaythroughs, localePlaythroughsPromises, (extra) => {
    switch (extra) {
      case 'yi': return import('./locales/yiPlaythroughs').then((m) => m.LOCALE_PLAYTHROUGHS)
      case 'fr': return import('./locales/frPlaythroughs').then((m) => m.LOCALE_PLAYTHROUGHS)
      case 'ru': return import('./locales/ruPlaythroughs').then((m) => m.LOCALE_PLAYTHROUGHS)
      case 'es': return import('./locales/esPlaythroughs').then((m) => m.LOCALE_PLAYTHROUGHS)
    }
  })

export const ensureLocaleAvodah = (lang: Lang): Promise<void> =>
  loadByExtraLang(lang, localeAvodah, localeAvodahPromises, (extra) => {
    switch (extra) {
      case 'yi': return import('./locales/yiAvodah').then((m) => m.LOCALE_AVODAH)
      case 'fr': return import('./locales/frAvodah').then((m) => m.LOCALE_AVODAH)
      case 'ru': return import('./locales/ruAvodah').then((m) => m.LOCALE_AVODAH)
      case 'es': return import('./locales/esAvodah').then((m) => m.LOCALE_AVODAH)
    }
  })

export const ensureLocaleStories = (lang: Lang): Promise<void> =>
  loadByExtraLang(lang, localeStories, localeStoriesPromises, (extra) => {
    switch (extra) {
      case 'yi': return import('./locales/yiStories').then((m) => m.LOCALE_STORIES)
      case 'fr': return import('./locales/frStories').then((m) => m.LOCALE_STORIES)
      case 'ru': return import('./locales/ruStories').then((m) => m.LOCALE_STORIES)
      case 'es': return import('./locales/esStories').then((m) => m.LOCALE_STORIES)
    }
  })

export const ensureLocaleEvents = (lang: Lang): Promise<void> =>
  loadByExtraLang(lang, localeEvents, localeEventsPromises, (extra) => {
    switch (extra) {
      case 'yi': return import('./locales/yiEvents').then((m) => m.LOCALE_EVENTS)
      case 'fr': return import('./locales/frEvents').then((m) => m.LOCALE_EVENTS)
      case 'ru': return import('./locales/ruEvents').then((m) => m.LOCALE_EVENTS)
      case 'es': return import('./locales/esEvents').then((m) => m.LOCALE_EVENTS)
    }
  })

export const ensureLocaleParsha = (lang: Lang): Promise<void> =>
  loadByExtraLang(lang, localeParsha, localeParshaPromises, (extra) => {
    switch (extra) {
      case 'yi': return import('./locales/yiParsha').then((m) => m.LOCALE_PARSHA)
      case 'fr': return import('./locales/frParsha').then((m) => m.LOCALE_PARSHA)
      case 'ru': return import('./locales/ruParsha').then((m) => m.LOCALE_PARSHA)
      case 'es': return import('./locales/esParsha').then((m) => m.LOCALE_PARSHA)
    }
  })

// Backwards-compatible Yiddish aliases for existing callers and Pass #125 tests
export const areYiSourcesLoaded = (): boolean => areLocaleSourcesLoaded('yi')
export const getYiContent = (lang: Lang): LocaleContentPack | null => (lang === 'yi' ? (localeContents.yi ?? null) : null)
export const getYiChapter = (lang: Lang, id: string) => (lang === 'yi' ? getLocaleChapter('yi', id) : undefined)
export const getYiPoi = (lang: Lang, id: string) => (lang === 'yi' ? getLocalePoi('yi', id) : undefined)
export const getYiEra = (lang: Lang, id: string) => (lang === 'yi' ? getLocaleEra('yi', id) : undefined)
export const getYiCertainty = (lang: Lang, level: string) => (lang === 'yi' ? getLocaleCertainty('yi', level) : undefined)
export const getYiKedushahLevel = (lang: Lang, id: string) => (lang === 'yi' ? getLocaleKedushahLevel('yi', id) : undefined)
export const getYiKedushahRole = (lang: Lang, role: string) => (lang === 'yi' ? getLocaleKedushahRole('yi', role) : undefined)
export const getYiPracticeLabel = (lang: Lang, practice: string) => (lang === 'yi' ? getLocalePracticeLabel('yi', practice) : undefined)
export const getYiSourceTitle = (lang: Lang, id: string) => (lang === 'yi' ? getLocaleSourceTitle('yi', id) : undefined)
export const getYiChangelog = (lang: Lang, version: string) => (lang === 'yi' ? getLocaleChangelog('yi', version) : undefined)
export const getYiMisc = (lang: Lang) => (lang === 'yi' ? getLocaleMisc('yi') : undefined)
export const getYiTours = (lang: Lang): LocaleToursMap | null => (lang === 'yi' ? getLocaleTours('yi') : null)
export const getYiPlaythroughs = (lang: Lang): LocalePlaythroughPack | null => (lang === 'yi' ? getLocalePlaythroughs('yi') : null)
export const getYiAvodah = (lang: Lang): LocaleAvodahPack | null => (lang === 'yi' ? getLocaleAvodah('yi') : null)
export const getYiStories = (lang: Lang): LocaleStoriesMap | null => (lang === 'yi' ? getLocaleStories('yi') : null)
export const getYiEvents = (lang: Lang): LocaleEventsMap | null => (lang === 'yi' ? getLocaleEvents('yi') : null)
export const getYiParsha = (lang: Lang): LocaleParshaMap | null => (lang === 'yi' ? getLocaleParsha('yi') : null)
export const ensureYiSources = (): Promise<void> => ensureLocaleSources('yi')
export const ensureYiTours = (): Promise<void> => ensureLocaleTours('yi')
export const ensureYiPlaythroughs = (): Promise<void> => ensureLocalePlaythroughs('yi')
export const ensureYiAvodah = (): Promise<void> => ensureLocaleAvodah('yi')
export const ensureYiStories = (): Promise<void> => ensureLocaleStories('yi')
export const ensureYiEvents = (): Promise<void> => ensureLocaleEvents('yi')
export const ensureYiParsha = (): Promise<void> => ensureLocaleParsha('yi')

export const isLocalePackLoaded = (lang: Lang): boolean =>
  lang === 'en' || lang === 'he' || Boolean(loadedLocales[lang] && localeContents[lang])

export const getLoadedLocale = (lang: Lang): RuntimeLocalePack | null =>
  lang === 'en' || lang === 'he' ? null : (loadedLocales[lang] ?? null)

export async function ensureLocalePack(lang: Lang): Promise<void> {
  if (lang === 'en' || lang === 'he') return
  if (loadedLocales[lang] && localeContents[lang]) return
  if (localePromises[lang]) return localePromises[lang]
  const loadPack = (): Promise<RuntimeLocalePack> => {
    switch (lang) {
      case 'yi': return import('./locales/yi').then((m) => m.LOCALE_YI)
      case 'fr': return import('./locales/fr').then((m) => m.LOCALE_FR)
      case 'ru': return import('./locales/ru').then((m) => m.LOCALE_RU)
      case 'es': return import('./locales/es').then((m) => m.LOCALE_ES)
    }
  }
  const loadContent = (): Promise<LocaleContentPack> => {
    switch (lang) {
      case 'yi': return import('./locales/yiContent').then((m) => m.LOCALE_CONTENT)
      case 'fr': return import('./locales/frContent').then((m) => m.LOCALE_CONTENT)
      case 'ru': return import('./locales/ruContent').then((m) => m.LOCALE_CONTENT)
      case 'es': return import('./locales/esContent').then((m) => m.LOCALE_CONTENT)
    }
  }
  const task = Promise.all([
    loadedLocales[lang] ? Promise.resolve(null) : loadPack(),
    localeContents[lang] ? Promise.resolve(null) : loadContent(),
  ]).then(([packMod, contentMod]) => {
    if (packMod) loadedLocales[lang] = packMod
    if (contentMod) localeContents[lang] = contentMod
  }).finally(() => {
    delete localePromises[lang]
  })
  localePromises[lang] = task
  return task
}

export function t(lang: Lang, key: string, ...values: readonly (string | number)[]): string {
  const localized = getLoadedLocale(lang)?.messages[key]
  const text = localized ?? UI_STRINGS[baseLang(lang)][key]
  if (text === undefined) throw new Error(`No interface text "${key}"`)
  return values.reduce<string>((out, value, i) => out.replace(`{${i}}`, String(value)), text)
}

export function localizeSourceCategory(lang: Lang, cat: SourceCategory): string {
  const localized = getLoadedLocale(lang)?.sourceCategories[cat]
  if (localized) return localized
  return baseLang(lang) === 'he' ? SOURCE_CATEGORY_HE[cat] : (UI_STRINGS.en[cat] ?? cat)
}

export function localizeEraName(
  lang: Lang,
  era: { readonly id: string; readonly en: { readonly name: string }; readonly he: { readonly name: string } },
): string {
  return getLoadedLocale(lang)?.eras[era.id]?.name ?? era[baseLang(lang)].name
}

export function localizeEraSubtitle(
  lang: Lang,
  era: { readonly id: string; readonly en: { readonly subtitle: string }; readonly he: { readonly subtitle: string } },
): string {
  return getLoadedLocale(lang)?.eras[era.id]?.subtitle ?? era[baseLang(lang)].subtitle
}

export function localizeShittahZone(
  lang: Lang,
  zone: {
    readonly id: keyof LocalePack['shittahZones']
    readonly en: { readonly title: string; readonly subtitle: string }
    readonly he: { readonly title: string; readonly subtitle: string }
  },
): { readonly title: string; readonly subtitle: string } {
  return getLoadedLocale(lang)?.shittahZones[zone.id] ?? zone[baseLang(lang)]
}

export function localizeShittahPreset(
  lang: Lang,
  preset: {
    readonly id: string
    readonly en: { readonly name: string; readonly summary: string; readonly citations: readonly string[] }
    readonly he: { readonly name: string; readonly summary: string; readonly citations: readonly string[] }
  },
): { readonly name: string; readonly summary: string; readonly citations: readonly string[] } {
  const fallback = preset[baseLang(lang)]
  const pack = getLoadedLocale(lang)?.shittahPresets[preset.id]
  if (!pack) return fallback
  return { name: pack.name, summary: pack.summary, citations: fallback.citations }
}

interface ShittahChoiceLike {
  readonly label: string
  readonly description: string
  readonly citation: string
}

export function localizeShittahControl(
  lang: Lang,
  control: {
    readonly key: string
    readonly values?: readonly (string | number | boolean)[]
    readonly en: { readonly title: string; readonly optionA: ShittahChoiceLike; readonly optionB: ShittahChoiceLike; readonly optionC?: ShittahChoiceLike; readonly optionD?: ShittahChoiceLike }
    readonly he: { readonly title: string; readonly optionA: ShittahChoiceLike; readonly optionB: ShittahChoiceLike; readonly optionC?: ShittahChoiceLike; readonly optionD?: ShittahChoiceLike }
  },
): { readonly title: string; readonly options: readonly ShittahChoiceLike[] } {
  const base = control[baseLang(lang)]
  const baseOptions: ShittahChoiceLike[] = [base.optionA, base.optionB]
  if (base.optionC) baseOptions.push(base.optionC)
  if (base.optionD) baseOptions.push(base.optionD)
  const pack = getLoadedLocale(lang)?.shittahControls[control.key]
  const locSummaries = getLocaleContent(lang)?.shittahSummaries[control.key]
  if (!pack && !locSummaries) return { title: base.title, options: baseOptions }
  return {
    title: pack?.title ?? base.title,
    options: baseOptions.map((opt, idx) => {
      const valueKey = control.values?.[idx] !== undefined ? String(control.values[idx]) : ''
      const label = pack
        ? (Array.isArray(pack.options)
            ? pack.options[idx]
            : (pack.options as Readonly<Record<string, string>>)[valueKey])
        : undefined
      return {
        label: label ?? opt.label,
        description: locSummaries?.[idx] ?? opt.description,
        citation: opt.citation,
      }
    }),
  }
}

export function localizeStoryTitle(lang: Lang, id: string, fallback: string): string {
  return getLoadedLocale(lang)?.stories[id] ?? fallback
}

export function localizeFestivalTitle(lang: Lang, id: string, fallback: string): string {
  return getLoadedLocale(lang)?.festivals[id] ?? fallback
}

export function localizeGuidedTourTitle(lang: Lang, id: string, fallback: string): string {
  return getLoadedLocale(lang)?.guidedTours[id] ?? fallback
}

export function localizePlaythrough<T extends { readonly title: string; readonly subtitle: string }>(
  lang: Lang,
  id: string,
  fallback: T,
): T {
  const pack = getLoadedLocale(lang)?.playthroughs[id]
  return pack ? { ...fallback, title: pack.title, subtitle: pack.subtitle } : fallback
}

/** What one bystander shows and says in one language. `spokenLang` is the language of the text itself, for the narrator. */
export interface LocalizedBystander extends LocaleBystanderText {
  readonly verb: string
  readonly spokenLang: Lang
}

const BYSTANDER_VERBS = {
  inspect: { en: 'Inspect', he: 'עיין בכתובת' },
  speak: { en: 'Speak with', he: 'שוחח עם' },
} as const

/** The verb of the interact prompt: the tactile action if there is one, or a verb that fits the kind. */
export function bystanderVerb(bystander: JourneyBystander): BilingualText {
  return bystander.tactileAction?.label ?? (bystander.kind === 'tablet' ? BYSTANDER_VERBS.inspect : BYSTANDER_VERBS.speak)
}

/** Text of a playthrough bystander. The locale pack comes first. Hebrew stands in for Yiddish, and English for the others, only while it loads. */
export function localizeBystander(bystander: JourneyBystander, lang: Lang, era: TempleEraId): LocalizedBystander {
  const eff = baseLang(lang)
  const { name, role, speech, citation, ambientCallout, tactileAction } = bystander
  const pack = getLocalePlaythroughs(lang)
  const entry = pack?.bystanders[bystander.id]
  const own: LocaleBystanderText = {
    name: name[eff],
    role: role[eff],
    speech: speech[eff],
    citation: citation[eff],
    ambientCallout: ambientCallout?.[eff],
    tactileLabel: tactileAction?.label[eff],
    tactileResult: tactileAction?.result[eff],
  }
  if (!pack || !entry) return { ...own, verb: bystanderVerb(bystander)[eff], spokenLang: eff }
  const text = { ...own, ...entry, ...entry.eras?.[era] }
  return {
    name: text.name,
    role: text.role,
    speech: text.speech,
    citation: text.citation,
    // A bystander may have no callout or action in this era, though its entry has one for another era.
    ambientCallout: ambientCallout && text.ambientCallout,
    tactileLabel: tactileAction && text.tactileLabel,
    tactileResult: tactileAction && text.tactileResult,
    verb: (tactileAction && text.tactileLabel) ?? (bystander.kind === 'tablet' ? pack.ptUi.verbInspect : pack.ptUi.verbSpeak),
    spokenLang: lang,
  }
}

/** The live directions of a bystander. `name` and `verb` are those of the next station, already in `lang`. */
export function localizeBystanderDirection(dir: BystanderDirection, lang: Lang, name: string, verb: string): string {
  const words = getLocalePlaythroughs(lang)?.bystanderDirections
  return words ? words.line(words.compass[dir.compass], dir.distM, name, verb, words.tips[dir.tip]) : dir[baseLang(lang)]
}

export function localizeKorbanStageTitle(lang: Lang, id: string, fallback: string): string {
  return getLoadedLocale(lang)?.korbanos[id] ?? fallback
}

const ltrTuple = (values: readonly number[]) => `\u2066${values.join('\u00A0×\u00A0')}\u2069`
const size = (...amos: number[]) =>
  `${ltrTuple(amos)}\u00A0אמות · ${ltrTuple(amos.map(n => Number((n * AMAH).toFixed(4))))}\u00A0מ׳`

type LocalizedPoi = Required<LocalizedChapter>
const card = (title: string, dimension: string, subtitle: string, citation: string): LocalizedPoi =>
  ({ title, dimension, subtitle, citation })

export const POI_HE: Record<string, LocalizedPoi> = {
  mount: card('הר הבית', size(500, 500), 'חומה מקיפה את ההר מארבע רוחותיו. אורך כל צלע חמש מאות אמה.', 'משנה מדות ב, א · יחזקאל מ, ה וכן מה, ב'),
  outer: card('שער הקדים', size(50, 25) + ' · שבע מעלות', 'שבע מעלות עולות אל הרצפה. השער הסגור שבנבואה נפתח בדגם לצורך הסיור.', 'יחזקאל מ, ו–טז, כב וכן מד, א–ג'),
  court: card('החצר החיצונה', 'עומק החצר ' + size(100), 'שלושים לשכות מקיפות את הרצפה. בארבע הפינות חצרות לבישול הקודשים.', 'יחזקאל מ, יז–יט וכן מו, כא–כד'),
  inner: card('העזרה', size(100, 100), 'שמונה מעלות נוספות מובילות אל החצר הריבועית שלפני הבית.', 'יחזקאל מ, כח–לז, מז'),
  altar: card('מזבח העולה', 'היסוד ' + size(32, 32) + ' · גובה משטח האש 53 טפחים', 'מעל חוט הסיקרא בוערות שלוש מערכות אש ועמוד העשן עולה מן המערכה הגדולה.', 'יחזקאל מג, יג–יז · משנה מדות ג, א–ג · משנה אבות ה, ה'),
  ramp: card('כבש המזבח', size(32, 16), 'הכהנים עולים בשיפוע רצוף מדרום לצפון אל ראש המזבח.', 'שמות כ, כג · משנה מדות ג, ג · רמב״ם הלכות בית הבחירה ב, יג–טו'),
  basin: card('הכיור', 'קוטר הכיור ' + size(4) + ' · שנים עשר דדים', 'בין האולם למזבח, משוך כלפי דרום, עומד כיור הנחושת לקידוש ידיים ורגליים.', 'שמות ל, יח–כא · משנה יומא ג, י · משנה מדות ג, ו'),
  rings: card('בית המטבחיים', 'גובה הננסים בדגם ' + size(4), 'מצפון למזבח קבועות עשרים וארבע טבעות ולצידן שמונה שולחנות ושמונה ננסים.', 'משנה מדות ג, ה · משנה תמיד ג, ה · משנה שקלים ו, ד'),
  ulam: card('האולם', 'החזית ' + size(100, 100), 'שני עמודי נחושת ניצבים משני צדי הדרך אל דלתות ההיכל.', 'יחזקאל מ, מח–מט · משנה מדות ד, ו · מלכים א׳ ז, כא'),
  heichal: card('ההיכל', size(40, 20, 40), 'כרובים ותימורות מעטרים את הדלתות. אור חודר מבעד לחלונות הגבוהים.', 'יחזקאל מא, א–ב, טז–כו · משנה מדות ד, א · מלכים א׳ ו, ד'),
  menorah: card('מנורת הזהב', 'גובהה 18 טפחים · ' + size(3), 'שישה קנים יוצאים מן הקנה האמצעי. שבעת הנרות ערוכים מצפון לדרום.', 'שמות כה, לא–מ · בבלי מנחות כח ע״ב–כט ע״א · רמב״ם הלכות בית הבחירה ג, א–יב'),
  table: card('שולחן לחם הפנים', size(2, 1, 1.5), 'על השולחן שבצפון ההיכל שתי מערכות של שש חלות כל אחת.', 'שמות כה, כג–ל · ויקרא כד, ה–ט · משנה מנחות יא, ה–ז'),
  incense: card('מזבח הקטורת', size(1, 1, 2), 'מזבח הזהב ניצב בין המנורה לשולחן, משוך מעט מזרחה לעבר הפתח.', 'שמות ל, א–י · בבלי יומא לג ע״ב · רמב״ם הלכות בית הבחירה ג, יז'),
  curtain: card('הפרוכת', 'הפתח ' + size(6, 20), 'תכלת, ארגמן, תולעת שני ושש נטוו בפרוכת. בדגם היא מוסתת לצדדים כדי לאפשר מבט פנימה.', 'שמות כו, לא–לג · יחזקאל מא, ג · בבלי יומא נב ע״ב'),
  ark: card('קודש הקודשים', size(20, 20, 20) + ' · הארון ' + size(2.5, 1.5, 1.5), 'בדגם זה מונח ארון הברית על אבן השתייה, תחת כנפי הכרובים.', 'שמות כה, י–כב · משנה יומא ה, ב · רמב״ם הלכות בית הבחירה ד, א'),
  water: card('מים מתחת למפתן', 'רוחב התעלה במוצאה 0.6\u00A0אמה · 0.288\u00A0מ׳', 'המים עוברים מדרום למזבח וזורמים מזרחה אל הנחל.', 'יחזקאל מז, א–יב'),
  west: card('הבניין המערבי', size(80, 100), 'חצר פתוחה מפרידה בין אחורי הבית לבניין שבמערב.', 'יחזקאל מא, יב–טו'),
  chambers: card('לשכות הקודש', 'כל אגף ' + size(100, 50) + ' · שלוש קומות', 'לשכות בנות שלוש קומות משני צדי הבית משמשות את הכהנים לאכילת קודשי קודשים.', 'יחזקאל מב, א–יד וכן מו, יט–כ'),
}

export const CHAPTER_HE: Record<string, LocalizedChapter> = {
  mount: card('שחר מעל הר הזיתים', POI_HE.mount!.dimension, 'מעבר לנחל קדרון נוגעות קרני השמש הראשונות בהר הבית.', 'יחזקאל מג, א–ה וכן מה, ב · משנה מדות ב, א · רמב״ם הלכות בית הבחירה ה, א'),
  outer: { ...POI_HE.outer, citation: 'יחזקאל מ, ה–טז, כב וכן מד, א–ג · משנה מדות ב, ג · בבלי יומא לח ע״א' },
  court: { ...POI_HE.court, citation: 'יחזקאל מ, יז–יט, כג, כז וכן מו, כא–כד · רד״ק על יחזקאל מ, יז' },
  inner: { ...POI_HE.inner, citation: 'יחזקאל מ, כח–לז, מד–מז · משנה מדות ב, ו · משנה תמיד ז, ג' },
  altar: card('אש וכבש', POI_HE.altar!.dimension, 'הכהנים עולים בכבש מדרום ועמוד העשן מיתמר מעל המזבח.', 'יחזקאל מג, יג–יז · משנה מדות ג, א–ד · משנה תמיד ב, א–ה · משנה אבות ה, ה'),
  basin: card('קידוש ידיים ורגליים', POI_HE.basin!.dimension, 'לפני גישתם לעבודה מקדשים הכהנים את ידיהם ואת רגליהם ממי הכיור.', 'שמות ל, יח–כא וכן לח, ח · משנה מדות ג, ו · בבלי יומא לז ע״א · בבלי זבחים יט ע״ב'),
  rings: { ...POI_HE.rings, citation: POI_HE.rings!.citation + ' · רמב״ם הלכות בית הבחירה ה, יד' },
  ulam: { ...POI_HE.ulam, citation: 'יחזקאל מ, מח–מט · מלכים א׳ ז, טו–כב · משנה מדות ג, ו–ח · משנה תמיד ז, ב' },
  heichal: { ...POI_HE.heichal, citation: 'יחזקאל מא, א–ב, טז–כה · מלכים א׳ ו, ד, כט–לה · משנה מדות ד, א' },
  menorah: { ...POI_HE.menorah, citation: POI_HE.menorah!.citation + ' · משנה תמיד ג, ט' },
  incense: card('קטורת בהיכל', POI_HE.incense!.dimension, 'הכהן הגדול בשמונת בגדי הזהב מקטיר קטורת על המזבח שלפני הפרוכת.', 'שמות כח, ב–לט וכן ל, א–י · משנה תמיד ו, ב–ג · רמב״ם הלכות כלי המקדש ח, א–ג'),
  table: POI_HE.table!,
  ark: card('לפנים מן הפרוכת', POI_HE.ark!.dimension, 'מבעד לפרוכת נראה בדגם ארון הברית תחת כנפיים פרושות. אורך הדביר, רוחבו וגובהו שווים.', 'יחזקאל מא, ג–ד · שמות כה, י–כב · מלכים א׳ ו, כ–כח · בבלי יומא נג ע״ב'),
  doors: card('דלתות ההיכל', 'מידות הפתח ' + size(10, 20), 'לכל דלת שתי כנפיים מתקפלות. מכאן הדרך פונה מזרחה, בחזרה לעזרה.', 'יחזקאל מא, כג–כו · מלכים א׳ ו, לא–לה · משנה מדות ד, א'),
  water: { ...POI_HE.water, citation: 'יחזקאל מז, א–יב · בבלי יומא עז ע״ב–עח ע״א · משנה מדות ב, ו' },
  skyline: card('הבית בין הערביים', POI_HE.mount!.dimension, 'עם רדת הערב על ירושלים נגלים הבית וחצרותיו במלואם.', 'יחזקאל מג, י–יב וכן מה, ב · משנה מדות ד, ו–ז · בבלי סוכה נא ע״ב'),
}


let heSources: Record<string, LocalizedSourceEntry> | null = null
let heSourcesPromise: Promise<void> | null = null

export const areHebrewSourcesLoaded = (): boolean => heSources !== null

export function ensureHebrewSources(): Promise<void> {
  if (heSources) return Promise.resolve()
  return (heSourcesPromise ??= import('./sourcesHe')
    .then((mod) => {
      heSources = mod.SOURCE_ENTRIES_HE
    })
    .catch((err: unknown) => {
      heSourcesPromise = null
      throw err
    }))
}

export function isSourceSummaryEnglishFallback(id: string, lang: Lang): boolean {
  if (lang === 'en' || lang === 'he' || lang === 'yi') return false;
  if (!SOURCE_IDS.has(id)) return false;
  const entry = loadedSources.full?.SOURCE_MAP[id];
  if (!entry) return false;
  const loc = getLocaleSources(lang)?.[id];
  return !loc || loc.summary.trim() === entry.summary.trim();
}

/** The text of a locale pack over a Hebrew or English entry. Keep the citation references in the same order. */
function overlaySource(loc: LocaleSourceEntry, base: Omit<LocalizedSourceEntry, 'title'>): LocalizedSourceEntry {
  return {
    title: loc.title,
    dimension: loc.dimension ?? base.dimension,
    summary: loc.summary,
    citations: loc.citationNotes
      ? base.citations.map((c, i) => ({ ...c, ...loc.citationNotes![i], ref: c.ref }))
      : base.citations,
    subDetails: base.subDetails && loc.subDetails
      ? base.subDetails.map((sd, i) => ({
          ...sd,
          label: loc.subDetails![i]?.label ?? sd.label,
          dimension: loc.subDetails![i]?.dimension ?? sd.dimension,
        }))
      : base.subDetails,
    reconciliation: loc.reconciliation ?? base.reconciliation,
  }
}

export function getLocalizedSource(id: string, lang: Lang): LocalizedSourceEntry {
  if (!SOURCE_IDS.has(id)) throw new RangeError('Unknown source ' + id)
  const effective = baseLang(lang)
  const loc = getLocaleSources(lang)?.[id]
  const locTitle = getLocaleSourceTitle(lang, id)
  if (effective === 'he' && heSources && Object.hasOwn(heSources, id)) {
    const heEntry = heSources[id]!
    if (loc) return overlaySource(loc, heEntry)
    if (locTitle) return { ...heEntry, title: locTitle }
    return heEntry
  }
  const entry = loadedSources.full?.SOURCE_MAP[id]
  if (entry) {
    const base = (effective === 'he' && entry.hebrew) || entry
    // The pack comes before the inline Hebrew. Otherwise Yiddish would show Hebrew.
    if (loc) return overlaySource(loc, base)
    const { dimension, summary, citations, subDetails, reconciliation } = base
    return {
      title: locTitle ?? (effective === 'he' ? entry.titleHe : entry.titleEn),
      dimension, summary, citations, subDetails, reconciliation,
    }
  }
  // Whoever shows a source has the index, which came with the interface.
  const meta = loadedSources.index![id]!
  return {
    title: locTitle ?? (effective === 'he' ? meta.titleHe : meta.titleEn),
    summary: '',
    citations: [],
  }
}

// The blueprint uses string IDs. Check its static Hebrew tables at module initialization,
// before any card can render in the wrong language.
function verifyHebrew(entries: Record<string, unknown>, ids: readonly string[]) {
  if (ids.length !== Object.keys(entries).length || ids.some(id => !Object.hasOwn(entries, id))) {
    throw new Error('Hebrew catalog keys do not match')
  }
  function check(value: unknown): void {
    if (typeof value === 'string' && (!value.trim() || /\p{Script=Latin}/u.test(value))) {
      throw new Error('Invalid Hebrew display text: ' + value)
    }
    if (value && typeof value === 'object') Object.values(value).forEach(check)
  }
  check(entries)
}
verifyHebrew(CHAPTER_HE, FLYTHROUGH_CHAPTERS.map(c => c.id))
verifyHebrew(POI_HE, POI_LIST.map(p => p.id))
verifyHebrew(UI_STRINGS.he, Object.keys(UI_STRINGS.en))
