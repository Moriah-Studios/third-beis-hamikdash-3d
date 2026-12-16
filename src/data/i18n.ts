import { AMAH, HAR_HABAYIS, FLYTHROUGH_CHAPTERS, POI_LIST } from './dimensions'
import type { FestivalEventId } from './events'
import { SOURCE_ENTRIES, SOURCE_MAP } from './sources'
import type { SourceCategory, SourceSubDetail, TorahCitation } from './sources'

export type Lang = 'en' | 'he'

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
  garments: 'כהנים ובגדי כהונה', avodah: 'עבודת המקדש',
}

/**
 * The festivals and gatherings of src/data/events.ts, in the order of the drawer: the year from Nissan, then
 * what comes every week, every month or rarely. That file loads on demand, with all their titles, so the start
 * of the app knows only these ids.
 */
export const FESTIVAL_IDS = [
  'pesach', 'korban_haomer', 'shavuos', 'tu_bav_eitzim', 'rosh_hashanah', 'sukkos', 'hakhel', 'yovel',
  'chanukah_kislev', 'chanukas_habayis', 'shabbos_lechem', 'rosh_chodesh', 'kiddush_hachodesh', 'parah_adumah',
] as const satisfies readonly FestivalEventId[]

const side = HAR_HABAYIS.size
// Keep the two messages together so that adding a control requires both languages.
// Numeric replacement slots can be interpolated without introducing Latin text.
const messages: Record<string, readonly [string, string]> = {
  tabEras: ['6 Eras', 'שש תקופות'],
  todayTitle: ['Today’s Mount Overlay', 'הר הבית היום'],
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
  vrUnavailable: ['WebXR VR requires a VR headset browser such as Meta Quest or Vision Pro.',
    'לצפייה במציאות מדומה יש לפתוח את האתר בדפדפן של משקפי מציאות מדומה, כגון מטא קווסט או ויז׳ן פרו.'],
  erasTitle: ['Six Eras on One Ground', 'שש תקופות במקום אחד'],
  erasTabHint: ['Mishkan, Shiloh, Bayis Rishon, Bayis Sheni before and after Herod, and Bayis Shlishi',
    'המשכן, שילה, בית ראשון, בית שני בבניין עולי בבל ובבניין הורדוס ובית שלישי'],
  inEveryEra: ['Shown in all six eras', 'מוצג בכל שש התקופות'],
  title: ['The Third Beis HaMikdash', 'בית המקדש השלישי'],
  brandHebrew: ['בֵּית הַמִּקְדָּשׁ הַשְּׁלִישִׁי', 'בֵּית הַמִּקְדָּשׁ הַשְּׁלִישִׁי'],
  appLabel: ['Three-dimensional view of the Beis HaMikdash', 'מראה בית המקדש בתלת־ממד'],
  description: ['A cinematic three-dimensional view of the Third Beis HaMikdash.', 'סיור מצולם בדגם תלת־ממדי של בית המקדש השלישי.'],
  scale: [`1 Amah = ${AMAH} m · ${side} × ${side} Amos`, `אמה אחת = ${AMAH} מ׳ · ${side} × ${side} אמות`],
  aweSectionTitle: ['Awe & Grandeur', 'עוצמה וקנה מידה'],
  scaleRefToggle: ['Scale Reference', 'קנה מידה להשוואה'],
  scaleRefHint: [
    'Show 15-story height ruler, 1.75 m human silhouette and 100 m football field',
    'הצגת מד גובה בן 15 קומות, דמות אדם ומגרש כדורגל להשוואה',
  ],
  existingPlatformToggle: ['On Today’s Platform', 'על הר הבית הקיים'],
  existingPlatformHint: [
    'Seat the Third Beis HaMikdash directly inside today’s existing Kotel, Huldah Steps and Herodian retaining walls',
    'הצבת בית המקדש השלישי בתוך הכותל המערבי, שערי חולדה וכתלי התמך הקיימים היום',
  ],
  playthroughSectionTitle: ['Interactive Mini Playthroughs', 'מסלולי חוויה אינטראקטיביים'],
  tourStopsHeading: ['Landmarks & Courts', 'נקודות עניין ועזרות'],
  scaleReeds: [`1 Amah = ${AMAH} m · 500 × 500 reeds`, `אמה אחת = ${AMAH} מ׳ · 500 × 500 קנים`],
  amos: ['amos', 'אמות'], metres: ['m', 'מ׳'], seconds: ['seconds', 'שניות'],
  lighting: ['Lighting preset', 'תאורה'],
  auto: ['Film light (auto)', 'תאורה לפי הסרט'],
  tamid_morning: ['Morning Tamid', 'תמיד של שחר'],
  midday: ['Midday', 'צהריים'],
  tamid_afternoon: ['Afternoon Tamid', 'תמיד של בין הערביים'],
  twilight: ['Twilight', 'דמדומים'],
  cameraMode: ['Camera mode', 'מצב המצלמה'],
  film: ['Film', 'סרט'], explore: ['Explore', 'סיור חופשי'],
  inspector: ['Inspector', 'מדריך'], sources: ['Sources', 'מקורות'],
  shittos: ['Shittos', 'שיטות'], avodah: ['Avodah', 'עבודת המקדש'],
  export: ['Export .glb', 'ייצוא הדגם'], hud: ['HUD', 'תצוגה'],
  language: ['Language', 'שפה'], english: ['English', 'אנגלית'], hebrew: ['עברית', 'עברית'],
  inspectorHint: ['Tour and points of interest (I)', 'סיור ונקודות עניין (ן)'],
  sourcesHint: ['Torah sources for every detail (S in the film, / at any time)', 'מקורות לכל פרט (ד בסרט, מקש / בכל עת)'],
  hudHint: ['Change display (H)', 'שינוי תצוגה (י)'],
  help: ['Click any detail for its Torah sources · drag to look · scroll to zoom · W A S D move · Q E down and up · Shift faster',
    'לחצו על פרט לעיון במקורות · גררו כדי להביט סביב · גללו לשינוי המרחק · תנועה במקשים ׳ ש ד ג · ירידה ועלייה במקשים / ק · מקש ההיסט להאצה'],
  shortcuts: ['Space play or pause · ← → seek 5 seconds · C camera · H display · I inspector · / search · Esc close',
    'רווח להפעלה או להשהיה · חצים לדילוג של 5 שניות · ב למצלמה · י לתצוגה · ן למדריך · / לחיפוש · מקש הביטול לסגירה'],
  clickHint: ['Click any structure, vessel, or Kohen for Torah sources', 'לחצו על מבנה, כלי או כהן לעיון במקורות'],
  tipHint: ['Click for Torah sources', 'לחצו לעיון במקורות'],
  play: ['Play', 'הפעלה'], pause: ['Pause', 'השהיה'], prev: ['Prev', 'הקודם'], next: ['Next', 'הבא'],
  filmTime: ['Film time', 'זמן הסרט'], chapters: ['Chapters', 'פרקים'],
  inspectorTitle: ['Torah Sources & Vessel Inspector', 'מקורות ועיון בכלי המקדש'],
  inspectorLabel: ['Torah sources and vessel inspector', 'מקורות ועיון בכלי המקדש'],
  closeInspector: ['Close inspector', 'סגירת המדריך'], inspectorLists: ['Inspector lists', 'רשימות המדריך'],
  tour: ['Tour & POIs', 'סיור ונקודות עניין'], allSources: ['All Sources', 'כל המקורות'],
  backTour: ['← Tour & POIs', '→ סיור ונקודות עניין'], backSources: ['← All Sources', '→ כל המקורות'],
  viewFullSources: ['View Full Torah Sources →', 'לעיון בכל המקורות ←'],
  searchPlaceholder: ['Search details, sefarim or Hebrew…', 'חיפוש לפי פרט, ספר או מראה מקום…'],
  searchLabel: ['Search the sources', 'חיפוש במקורות'],
  category: ['Category', 'נושא'], all: ['All', 'הכול'],
  architecture: ['Architecture', SOURCE_CATEGORY_HE.architecture], materials: ['Materials & Colors', SOURCE_CATEGORY_HE.materials],
  vessels: ['Sacred Vessels', SOURCE_CATEGORY_HE.vessels], garments: ['Garments & Kohanim', SOURCE_CATEGORY_HE.garments],
  source: ['source', 'מקור'], sourcePlural: ['sources', 'מקורות'], detail: ['detail', 'פרט'], details: ['details', 'פרטים'],
  sourceCount: ['{0} of {1} entries', '{0} מתוך {1} ערכים'],
  noResults: ['Nothing matches. Try another spelling, or choose All.', 'לא נמצאו תוצאות. נסו כתיב אחר או בחרו ״הכול״.'],
  dimensions: ['Dimensions', 'מידות'], flyToDetail: ['Fly Camera to Detail', 'התמקדות בפרט'],
  primarySources: ['Primary Torah Sources', 'מקורות עיקריים'],
  granularDetails: ['Granular Details', 'פרטי המבנה והכלים'],
  detailsSources: ['Details & Their Sources', 'פרטים ומקורותיהם'],
  reconciliation: ['Halachic Reconciliation & Reconstruction Note', 'יישוב המקורות והערות לשחזור'],
  halachicReconciliation: ['Halachic Reconciliation', 'יישוב השיטות בהלכה'],
  expandAll: ['Expand all', 'פתיחת הכול'], collapseAll: ['Collapse all', 'סגירת הכול'],
  exporting: ['Building the .glb model…', 'הכנת הדגם לייצוא…'],
  exported: ['Saved third-beis-hamikdash.glb ({0} MB)', 'הדגם נשמר ({0} מגה־בתים)'],
  exportFailed: ['Export failed', 'ייצוא הדגם נכשל'],
  loading: ['Preparing the view…', 'הכנת התצוגה…'],
  loadingMountain: ['Raising the mountain and the sky…', 'יצירת ההר והשמיים…'],
  loadingMaterials: ['Preparing stone, gold and linen…', 'הכנת האבן, הזהב והפשתן…'],
  loadingHouse: ['Building the House…', 'בניית בית המקדש…'],
  loadingVessels: ['Setting the sacred vessels…', 'הצבת כלי הקודש…'],
  loadingKohanim: ['The Kohanim take their places…', 'הכהנים נעמדים במקומותיהם…'],
  loadingLight: ['Lighting the morning…', 'אור השחר עולה…'],
  loadingFailed: ['The view could not load', 'טעינת התצוגה נכשלה'],
  shittosTitle: ['Compare Shittos', 'השוואת שיטות'],
  shittosHint: ['Compare interpretations in the model', 'השוואת פירושים בדגם'],
  presets: ['Presets', 'שיטות להשוואה'], custom: ['Custom', 'בחירה אישית'],
  shittosNote: ['Each preset combines sources for study. Individual choices are explained below.', 'כל תצוגה משלבת מקורות לצורך הלימוד. להלן המקור לכל בחירה.'],
  individualOptions: ['Individual options', 'בחירה לפי נושא'], reset: ['Reset', 'איפוס'],
  resetDefaults: ['Restore defaults', 'חזרה לברירת המחדל'], viewDifference: ['View Difference', 'הצגת ההבדל'],
  close: ['Close', 'סגירה'], back: ['Back', 'חזרה'], selected: ['Selected', 'נבחר'],
  avodahTitle: ['Seder HaAvodah', 'סדר העבודה'], chooseSequence: ['Choose a sequence', 'בחירת סדר עבודה'],
  yom_kippur: ['Yom Kippur', 'יום הכיפורים'], tamid: ['Korban Tamid', 'קרבן התמיד'],
  tabGuided: ['Avodah & Events', 'עבודה ומועדים'],
  tabGuidedHint: ['The daily Avodah, Yom Kippur, the festivals and the national gatherings, stage by stage',
    'העבודה בכל יום, יום הכיפורים, המועדים ומעמדי העם, שלב אחר שלב'],
  listDaily: ['Daily Avodah', 'עבודת היום'], listFestivals: ['Festivals & Gatherings', 'מועדים ומעמדות'],
  festivalsTitle: ['Festivals & National Gatherings', 'מועדים ומעמדות העם'],
  dailyNote: ['The eleven stages of an ordinary day, from the night watch to the closing of the gates.',
    'אחד עשר שלבים של יום רגיל, משמירת הלילה ועד נעילת השערים.'],
  festivalsNote: ['Yom Kippur and fourteen other ceremonies in the era in view. The notes say what the sources record for that era.',
    'יום הכיפורים ועוד ארבעה עשר מעמדות בתקופה המוצגת. ההערות מציינות מה ידוע מן המקורות באותה תקופה.'],
  loadingEvents: ['Loading the ceremonies…', 'המעמדות נטענים…'],
  live: ['Live Now', 'עכשיו במקדש'],
  liveReturn: ['Click to return to what happens now', 'לחצו כדי לחזור למה שקורה עכשיו'],
  liveShir: ['Shir Shel Yom, {0}: Tehillim {1} · {2}', 'שיר של יום, {0}: תהלים {1} · {2}'],
  liveHours: ['From {0} to {1}', 'מן השעה {0} עד {1}'],
  startEvent: ['Start event', 'הצגת המעמד'], exitEvent: ['Exit Event', 'יציאה מן המעמד'],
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
export const UI_STRINGS: Record<Lang, Record<string, string>> = { en: strings(0), he: strings(1) }

const size = (...amos: number[]) => amos.join(' × ') + ' אמות · ' +
  amos.map(n => Number((n * AMAH).toFixed(4))).join(' × ') + ' מ׳'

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
  water: card('מים מתחת למפתן', 'רוחב התעלה במוצאה 0.6 אמה · 0.288 מ׳', 'המים עוברים מדרום למזבח וזורמים מזרחה אל הנחל.', 'יחזקאל מז, א–יב'),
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

// The source catalog owns the bibliographic references. Translate its work
// names and folio suffixes once, and supply a Hebrew note for each citation.
const works: Record<string, string> = {
  'Shmuel I': 'שמואל א׳', Chaggai: 'חגי', 'Rashi on Ezra': 'רש״י על עזרא',
  'Mishnah Zevachim': 'משנה זבחים', 'Bavli Megillah': 'בבלי מגילה',
  'Bavli Rosh Hashanah': 'בבלי ראש השנה', 'Bavli Avodah Zarah': 'בבלי עבודה זרה',
  'Josephus, Antiquities': 'יוסף בן מתתיהו, קדמוניות היהודים',
  'Bavli Eruvin': 'בבלי עירובין',
  Yechezkel: 'יחזקאל', Shmos: 'שמות', Vayikra: 'ויקרא', Bamidbar: 'במדבר', Devarim: 'דברים', Ezra: 'עזרא',
  'Melachim I': 'מלכים א׳', 'Divrei HaYamim I': 'דברי הימים א׳', 'Divrei HaYamim II': 'דברי הימים ב׳',
  'Mishnah Middos': 'משנה מדות', 'Mishnah Tamid': 'משנה תמיד', 'Mishnah Yoma': 'משנה יומא',
  'Mishnah Shekalim': 'משנה שקלים', 'Mishnah Menachos': 'משנה מנחות', 'Mishnah Avos': 'משנה אבות',
  'Mishnah Pesachim': 'משנה פסחים', 'Mishnah Arachin': 'משנה ערכין', 'Mishnah Rosh Hashanah': 'משנה ראש השנה',
  'Bavli Yoma': 'בבלי יומא', 'Bavli Chullin': 'בבלי חולין', 'Bavli Menachos': 'בבלי מנחות',
  'Bavli Sukkah': 'בבלי סוכה', 'Bavli Bava Basra': 'בבלי בבא בתרא', 'Bavli Zevachim': 'בבלי זבחים',
  'Bavli Arachin': 'בבלי ערכין', 'Bavli Shabbos': 'בבלי שבת', 'Bavli Kerisos': 'בבלי כריתות', 'Bavli Sotah': 'בבלי סוטה',
  'Rambam, Hilchos Beis HaBechirah': 'רמב״ם הלכות בית הבחירה',
  'Rambam, Hilchos Klei HaMikdash': 'רמב״ם הלכות כלי המקדש',
  'Rambam, Hilchos Bi’as HaMikdash': 'רמב״ם הלכות ביאת המקדש',
  'Rambam, Hilchos Tzitzis': 'רמב״ם הלכות ציצית',
  'Rambam, Hilchos Temidin UMusafin': 'רמב״ם הלכות תמידין ומוספין',
  'Rambam, Hilchos Tefillah UNesias Kapayim': 'רמב״ם הלכות תפילה ונשיאת כפים',
  'Rambam, Peirush HaMishnayos, Menachos': 'רמב״ם פירוש המשנה למנחות',
  'Rashi on Yechezkel': 'רש״י על יחזקאל', 'Radak on Yechezkel': 'רד״ק על יחזקאל',
  'Malbim on Yechezkel': 'מלבי״ם על יחזקאל', 'Metzudas David on Yechezkel': 'מצודת דוד על יחזקאל',
  'Tosefos Yom Tov on Mishnah Shekalim': 'תוספות יום טוב על משנה שקלים',
  'Septuagint, Ezekiel': 'התרגום היווני ליחזקאל', 'Shmos Rabbah': 'שמות רבה', 'Vayikra Rabbah': 'ויקרא רבה',
  'Rashi on Shmos': 'רש״י על שמות', 'Rabbeinu Bachya on Shmos': 'רבנו בחיי על שמות',
  'Likkutei Sichos': 'ליקוטי שיחות',
}

interface DetailText {
  label: string
  notes: string[]
  dimension?: string
}

interface SourceText {
  summary: string
  notes: string[]
  reconciliation?: string
  dimension?: string
  details?: DetailText[]
}

const part = (label: string, notes: string[], dimension?: string): DetailText => ({ label, notes, dimension })
const breeches = part('מכנסי בד', ['המכנסיים מכסים את הגוף מן המותניים ועד הירכיים.', 'גזרת המכנסיים שווה בכהן גדול ובכהן הדיוט.'])
const tunic = part('כתונת תשבץ', ['כתונת אהרן עשויה שש, וגם לבניו נעשות כותנות.', 'האריג משובץ, שולי הכתונת עד העקב והשרוולים עד פס היד.'])
const sash = part('אבנט מעשה רוקם', ['האבנט רקום בשש, בתכלת, בארגמן ובתולעת שני.', 'אבנט הכהן ההדיוט דומה לאבנט הכהן הגדול בבגדי זהב.'])

const texts: Record<string, SourceText> = {
  mishkan_courtyard_pillars: {
    dimension: '100 על 50 אמה · 60 עמודים · מסך באורך 20 אמה',
    summary: 'קלעי שש משזר תלויים על עמודים שאדניהם נחושת, וויהם וחשוקיהם כסף. במזרח משתרעות שתי כתפות בנות חמש עשרה אמה משני צדי המסך הרקום.',
    notes: [
      'עשרים עמודים בכל אחד מן הצדדים הארוכים ועשרה במערב.',
      'במזרח שלושה עמודים לכל כתף וארבעה למסך השער.',
    ],
  },
  mishkan_kerashim_coverings: {
    dimension: '30 על 10 על 10 אמות · 48 קרשים · 96 אדני כסף',
    summary: 'הקרשים והבריחים עשויים עצי שיטים מצופים זהב. מעליהם יריעות מעשה חושב ובהן כרובים, יריעות עזים, עורות אילים מאדמים ומכסה עורות תחשים.',
    notes: [
      'חמישים קרסי זהב מחברים את שתי חוברות המשכן וחמישים קרסי נחושת את יריעות העזים.',
      'עשרים קרשים בכל צד ארוך ושמונה במערב, ולכל קרש שני אדני כסף. הבריח התיכון עובר מן הקצה אל הקצה.',
    ],
  },
  mishkan_bronze_altar: {
    dimension: '5 על 5 על 3 אמות · ארבע קרנות',
    summary: 'ארבע קרנות עולות מגוף המזבח העשוי עצי שיטים מצופים נחושת. מכבר של רשת נחושת נתון תחת הכרכוב, ובטבעות הנחושת עוברים בדי עץ מצופים נחושת.',
    notes: [
      'המזבח חלול ונישא בשני בדים. הרשת מגיעה עד חצי המזבח.',
      'רבי יהודה קורא שלוש אמות כפשוטן. רבי יוסי מונה אותן מעל הסובב.',
      'העלייה למזבח בכבש שמדרום לו.',
    ],
    reconciliation: 'כבש העפר ממחיש כיצד עלה הכהן בלי מדרגות. במקור מפורש כיוון העלייה אך לא החומר שממנו נעשה הכבש.',
  },
  shiloh_stone_walls_curtains: {
    dimension: 'בדגם 30 על 10 אמות',
    summary: 'בשילה באו כתלי אבן במקום קרשי המשכן הניידים. יריעות המשכן ויריעות העזים כיסו את הבית מלמעלה בלא תקרה.',
    notes: [
      'בית אבנים מלמטה ויריעות מלמעלה בלא תקרה.',
      'כך מובן מדוע שילה נקראת במקרא גם בית וגם משכן.',
      'על בית האבנים בשילה פרשו את יריעות המשכן.',
      'יריעות מעשה חושב ויריעות עזים במשכן.',
    ],
    reconciliation: 'סיתות האבנים ומידות הכתלים הם השלמה בדגם על פי תבנית המשכן.',
  },
  shiloh_doorpost_eli: {
    dimension: '369 שנה בשילה',
    summary: 'עלי ישב על הכיסא ליד מזוזת ההיכל בשעת תפילת חנה. בסיפור קריאת שמואל נזכר ארון האלוהים בהיכל ובהמשך מסופר ששמואל פתח את דלתות הבית.',
    notes: [
      'מושב עלי ותפילתה החרישית של חנה.',
      'הנר, הארון ופתיחת הדלתות בבוקר.',
      'מניין שנות שילה הוא שלוש מאות שישים ותשע.',
    ],
    reconciliation: 'הפתח נזכר במקרא. מזוזות האבן ומשקוף העץ ממחישים דרך בנייה אפשרית.',
  },
  shiloh_kodashim_kalim: {
    dimension: 'החצר בדגם 100 על 50 אמה',
    summary: 'קודשי קודשים נאכלו לפנים מן הקלעים. קודשים קלים ומעשר שני נאכלו גם מחוץ לחצר בכל מקום שממנו נראתה שילה.',
    notes: [
      'שני התחומים לאכילת הקודשים.',
      'המשנה והדיון במי שרואה רק מקצת משילה.',
      'בשילה בכל הרואה ובירושלים לפנים מן החומה.',
      'מידות חצר המשכן במדבר.',
    ],
    reconciliation: 'חומת האבן ומידותיה ממחישות את החצר. אין לקבוע את גבול האכילה להלכה על פי המראה בדגם.',
  },
  rishon_sanctuary_yatzia: {
    dimension: '60 על 20 על 30 אמה · עומק האולם 10 אמות ורוחבו 20',
    summary: 'רוחב היציע גדל מחמש אמות לשש ולשבע ככל שכותל הבית נסוג פנימה. המגרעות נושאות את קורות הארז של שלוש הקומות בלי לאחוז בקירות הבית.',
    notes: [
      'האולם נמשך על פני רוחב הבית. גובה כל קומה ביציע חמש אמות.',
      'בחצר הפנימית שלושה טורי גזית וטור כרותות ארזים.',
    ],
  },
  rishon_ten_menoros_shulchanos: {
    dimension: '10 מנורות · 10 שולחנות · חמש מכל צד',
    summary: 'שלמה הוסיף בהיכל עשר מנורות זהב ועשרה שולחנות זהב. בדברי הימים מתואר סידורם של שני המינים, חמישה מימין וחמישה משמאל.',
    notes: [
      'המנורות עומדות לפני הדביר, ובצדן נזכר שולחן לחם הפנים.',
      'הכתוב מונה עשר מנורות ועשרה שולחנות ומזכיר את שולחנות הזהב ללחם הפנים.',
      'הגמרא מונה מימין ומשמאל לכלי משה, כך שכל השולחנות בצפון וכל המנורות בדרום.',
    ],
    reconciliation: 'בדגם נראות שתי קבוצות של חמישה מכל מין. עוד נחלקו חכמים באילו מנורות הדליקו ועל אילו שולחנות סידרו את הלחם.',
  },
  rishon_yam_shel_shlomo: {
    dimension: 'קוטר 10 אמות · גובה 5 אמות · 12 בקר של נחושת',
    summary: 'שפת ים הנחושת עשויה כפרח שושן. מתחתיו ארבע קבוצות של שלושה בקר, פניהם לארבע רוחות השמים ואחוריהם פנימה.',
    notes: [
      'קו שלושים אמה סובב את הים ועובי דופנו טפח.',
      'הסוגיה דנה ביחס שבין ההיקף לקוטר ובצורת הים לפי מידת הקיבול שלו.',
      'הים נועד לרחצת הכהנים.',
    ],
  },
  rishon_ten_mechonot: {
    dimension: 'כל מכונה 4 על 4 על 3 אמות · ארבעה גלגלים',
    summary: 'כל מכונת נחושת נושאת כיור על ארבעה אופנים יצוקים. אריות, בקר וכרובים מעטרים את המסגרות שבין השלבים. חמש מכונות מצפון לבית וחמש מדרום.',
    notes: [
      'החישוקים, החישורים ושאר חלקי האופנים נעשו ביציקה. לכל המכונות תבנית אחת.',
      'כל כיור הכיל ארבעים בת. הים עמד בדרום מזרח.',
    ],
  },
  rishon_bronze_altar: {
    dimension: '20 על 20 על 10 אמות',
    summary: 'בדברי הימים מתואר מזבח נחושת רבוע לפני הבית. מידת רוחבו כפולה ממידת גובהו.',
    notes: [
      'עשרים אמה אורכו, עשרים רוחבו ועשר קומתו.',
      'הגמרא דנה באש בימי שלמה ובהרחבת המזבח לדרום ולמערב בימי בני הגולה.',
      'רבי יוסי מבחין בין מקום המערכה הקדום בן עשרים האמה לבין הבסיס הרחב ממנו.',
    ],
    reconciliation: 'לפי רבי יוסי הוספת ארבע אמות בדרום ובמערב הרחיבה את הבסיס מעשרים ושמונה אמה לשלושים ושתיים.',
  },
  ezra_sixty_sanctuary: {
    dimension: 'גובה 60 אמה ורוחב 60 אמה',
    summary: 'בצו כורש שבספר עזרא נקבעו לבית שישים אמה לגובה ושישים לרוחב. חגי שואל את מי שראו את הבית הראשון כיצד נראה להם הבית לעומת כבודו הראשון.',
    notes: [
      'הצו מפרט את גובה הבית ואת רוחבו.',
      'הנביא פונה למי שראו את הבית בכבודו הראשון.',
      'עולי בבל שילבו בבניין שלמה פרטים המפורשים ביחזקאל.',
      'חידוש הבניין בידי הורדוס בדורות הבאים.',
      'בהיעדר הארון הונחה המחתה על אבן השתייה.',
    ],
    reconciliation: 'החזית בדגם נקבעה על פי הצו. שתי המידות אינן מלמדות שהרצפה הייתה ריבועית ואינן קובעות את תוואי העזרות הקדומות.',
  },
  ezra_stone_timber_courses: {
    dimension: '3 נדבכי אבן ונדבך עץ אחד',
    summary: 'פסי ארז אופקיים מפרידים בין קבוצות של שלושה נדבכי אבן גיר ירושלמית בגוון חם. בספר עזרא מסופר על הבאת ארזים מן הלבנון דרך הים ליפו.',
    notes: [
      'שלושה נדבכי אבן ונדבך של עץ חדש.',
      'רש״י מפרש את אבן הגלל כשיש וממקם את העץ החדש בפנים.',
      'הבונים הזמינו עצי ארזים מן הלבנון.',
    ],
    reconciliation: 'בדגם נבחרו אבן גיר ופסי ארז חשופים להמחשת סדר הנדבכים. לפי רש״י כותל העץ היה בפנים.',
  },
  ezra_altar_expansion: {
    dimension: 'מ־28 על 28 ל־32 על 32 אמה',
    summary: 'עולי בבל חידשו את הקרבנות על המזבח עוד בטרם נוסד הבית. רבי יוסי מתאר תוספת של ארבע אמות בדרום ובמערב. כבש עולה מדרום למזבח האבנים המסויד.',
    notes: [
      'ישוע וזרובבל חידשו את עולות הבוקר והערב.',
      'רבי יוסי מבחין בין בסיס המזבח הקדום למקום המערכה. המשנה מתארת גם את סיוד המזבח.',
      'בני הגולה הוסיפו רצועה בצורת האות היוונית גמא משני צדדים.',
      'מידות המזבח ומקומו נמסרו במסורת.',
    ],
    reconciliation: 'לפי רבי יוסי הריבוע הקדום של עשרים אמה הוא מקום המערכה. אורך כל צלע בבסיס המורחב שלושים ושתיים אמה.',
  },
  ezra_hasmonean_menorah: {
    dimension: 'שבעה נרות · שלושה שלבים',
    summary: 'חכמים מספרים על שפודי ברזל שחיפו בבדיל. כשהעשירו החשמונאים עשו מנורה של כסף, וכששבו והעשירו עשו מנורה של זהב טהור.',
    notes: [
      'המחלוקת על החומרים הכשרים למנורה.',
      'חכמים מתארים ברזל מחופה בדיל, אחר כך כסף ולבסוף זהב.',
      'מסורת מקבילה בדיון על עשיית כלים בתבנית כלי המקדש.',
      'בתורה מפורשים זהב טהור ושבעה נרות.',
    ],
    reconciliation: 'חידוש זה היה בימי החשמונאים, דורות אחרי זרובבל. הבדיל שימש ציפוי לברזל.',
  },
  herod_vs_ezra_renovation: {
    dimension: 'גובה ורוחב · מ־60 על 60 ל־100 על 100 אמה',
    summary: 'בוני הורדוס החליפו את חזית האבן והעץ. נדבכים בולטים ושקועים של שיש, כוחל ומרמרא נראו כגלי הים. הסטיו המלכותי השתרע לאורך צדו הדרומי של המתחם המורחב.',
    notes: [
      'בצו הקדום שישים אמה לגובה ולרוחב.',
      'גובה הבית המאוחר מאה אמה ורוחב חזיתו מאה אמה.',
      'בניין הורדוס ועצתו של בבא בן בוטא.',
      'לפי אחת הלשונות נזכרים שלושה מיני אבן ומראה הנדבכים כגלי הים.',
      'הכנת החומרים מראש, הכשרת הכהנים למלאכה והסטיו המלכותי.',
      'מקריבים אף על פי שאין בית.',
    ],
    reconciliation: 'השחזור מניח שהעבודה נמשכה בעת חידוש הבית. ההיתר להקריב לבדו אינו מוכיח שהעבודה התקיימה בכל יום ללא הפסקה.',
  },
  sheni_soreg_chel: {
    dimension: 'גובה הסורג 10 טפחים · רוחב החיל 10 אמות · 12 מעלות',
    summary: 'לפנים מן הסורג עולות שתים עשרה מעלות בחיל. רום כל מעלה ושלחה חצי אמה. סבכת האבן המנוקבת היא שחזור.',
    notes: [
      'המשנה מזכירה שלוש עשרה פרצות בסורג ושלוש עשרה השתחוויות שתיקנו לאחר שגדרו אותן.',
      'הרמב״ם מתאר את החיל כחומה שגובהה עשר אמות.',
    ],
    reconciliation: 'בדגם שתים עשרה מעלות של חצי אמה מגביהות את העזרה בשש אמות מעל הריצוף שמסביבה.',
  },
  sheni_ezras_nashim: {
    dimension: '135 על 135 אמה · ארבע לשכות של 40 על 40 אמה',
    summary: 'ארבע לשכות בלא תקרה היו בעזרה. לשכת הנזירים בדרום מזרח, לשכת העצים בצפון מזרח, לשכת המצורעים בצפון מערב ובית שמנים בדרום מערב. הנשים צפו בשמחה מן הגזוזטרה.',
    notes: [
      'המשנה מונה את מידות הלשכות ושימושיהן. אבא שאול מזהה את הלשכה ששמרו בה יין ושמן.',
      'בתיקון הגדול בשמחת בית השואבה ישבו הנשים למעלה והאנשים למטה.',
    ],
  },
  sheni_nikanor_fifteen_steps: {
    dimension: '15 מעלות מעוגלות · רוחב השער 10 אמות וגובהו 20',
    summary: 'חמש עשרה מעלות כחצי גורן עגולה עולות אל שער הנחושת, כנגד חמישה עשר שירי המעלות שבתהילים. כאן ניגנו הלויים בשמחת בית השואבה.',
    notes: [
      'המעלות מחברות את עזרת נשים לעזרת ישראל. כלי השיר נשמרו מתחת לעזרת ישראל.',
      'דלתות ניקנור ניצלו בסערה בדרכן מאלכסנדריה. לפי דעה אחת הצטיינה נחושתן בברק מיוחד.',
      'הלויים עמדו בכלי שיר על חמש עשרה המעלות.',
      'מידות השער עשר על עשרים אמה ונחושתו דמתה לזהב.',
    ],
  },
  sheni_azarah_six_chambers: {
    dimension: 'שלוש בצפון ושלוש בדרום',
    summary: 'בצפון היו לשכת המלח, לשכת הפרווה למליחת העורות ולשכת המדיחין להדחת הקרביים. בדרום היו לשכת העץ, לשכת הגולה ולשכת הגזית שבה ישבה הסנהדרין הגדולה.',
    notes: [
      'הכהן הגדול טבל על גג לשכת הפרווה. בלשכת הגולה שאבו מים מן הבור.',
      'הרמב״ם מחליף את הרוחות ומושיב את הסנהדרין בחלק החול של לשכת הגזית.',
    ],
    reconciliation: 'בדגם לשכת הגזית חוצה את גבול העזרה כדי להמחיש את חלוקתה לקודש ולחול.',
  },
  sheni_lion_sanctuary: {
    dimension: 'גובה 100 אמה · רוחב החזית 100 אמה ורוחב החלק האחורי 70',
    summary: 'האולם בולט חמש עשרה אמה מכל צד של גוף הבית. במבט מלמעלה החזית הרחבה והחלק האחורי הצר מזכירים ארי שרחב מלפניו וצר מאחוריו.',
    notes: [
      'המשנה מפרטת את מרכיבי גובה הבית ומדמה את צורתו לארי.',
      'מידות הבית מבחינות בין גוף ההיכל לאולם הרחב ממנו.',
      'נדבכי השיש הבולטים והשקועים נראו כגלי הים.',
    ],
  },
  sheni_empty_devir: {
    dimension: '20 על 20 אמה · האבן גבוהה 3 אצבעות',
    summary: 'מעבר לשתי הפרוכות לא עמד ארון בבית שני. ביום הכיפורים הניח הכהן הגדול את מחתת הזהב ובה גחלים על אבן השתייה, שבלטה שלוש אצבעות מעל הרצפה.',
    notes: [
      'במחתת הזהב שבה חתה את הגחלים גם הכניס אותן לקודש הקודשים.',
      'משניטל הארון הניח את המחתה על האבן.',
      'לפי המסורת המובאת בגמרא יאשיהו המלך גנז את הארון.',
      'הרמב״ם מתאר את מקום הגניזה ומבאר מדוע הפרידה אמה בין שתי הפרוכות.',
    ],
  },
  har_habayis: {
    dimension: size(500, 500),
    summary: 'הר הבית מוקף חומה ומרובע מכל צדדיו. שני השערים שבמזרח מכוונים אל המזבח ואל פתח הבית.',
    notes: ['מדידת ארבע הרוחות מבדילה בין קודש לחול. בפסוקים חוזרת מידת הקנה.', 'למקדש מוקצה ריבוע של חמש מאות על חמש מאות ומגרש סביבו.', 'הר הבית חמש מאות אמה על חמש מאות אמה.', 'הרמב״ם מתאר את החומה ואת הכיפין שתחת ההר.', 'הרבי מליובאוויטש מיישב בין רש״י (סוכה מא ע״א — המקדש יורד בנוי מן השמיים) לרמב״ם (מלכים יא, א — מלך המשיח בונה ומעמיד את דלתותיו ושעריו), ומציין את מאמר חז״ל (מגילה כט ע״א) על בתי הכנסת שבחוץ לארץ שייקבעו בארץ ישראל ואת השכינה שלא זזה מכותל המערבי.'],
    reconciliation: 'בדגם היסודי נבחרו מידות המשנה. חמש מאות קנים בני שש אמות הם שלושת אלפים אמה. המגרש והכיפין התת־קרקעיים אינם מוצגים.',
  },
  outer_wall: {
    dimension: 'עובי וגובה ' + size(6, 6),
    summary: 'מידת קנה אחד קובעת הן את עובי החומה הן את גובהה מעל הרצפה.',
    notes: ['קנה המידה בן שש אמות, ורוחב הבניין וקומתו קנה אחד.', 'הרוחב הוא עובי החומה, והאמה בת שישה טפחים.', 'רד״ק מבאר את גובהה של החומה המקיפה את ההר.'],
    reconciliation: 'נדבכי התמך שמתחת למפלס החצר, המגדלים, אבני הכיסוי והשיניים שבמרומי החומה הם פרטי שחזור.',
  },
  outer_gates: {
    dimension: 'כל שער ' + size(50, 25),
    summary: 'אל כל אחד משלושת השערים עולות שבע מעלות. למעבר המרכזי שלושה תאים מכל צד.',
    notes: ['הנביא מודד את שער המזרח מן הסף ועד האולם.', 'בשערי הצפון והדרום חוזרות מידות השער ונמנות שבע מעלות.', 'בדיון על השערים במערב מפנה המחבר לצורת הבית, סימן יב.'],
    details: [
      part('ששת תאי השער', ['שלושה תאים מכאן ושלושה מכאן. כל תא קנה על קנה וביניהם חמש אמות.'], size(6, 6)),
      part('אילים, תימורות וחלונות', ['תימורות על פני האילים וחלונות אטומות סביב לשער.']),
      part('המעבר וגג השער', ['רוחב הפתח עשר אמות. שיעור שישים האמה בפסוק יד לא הוחל בדגם על הגג.', 'גובה הפתח מבוסס על מידת השערים הרגילה בבית שני.'], size(10, 20)),
      part('השער הסגור והנשיא', ['לאחר כניסת כבוד ה׳ נשאר השער סגור. הנשיא בא דרך האולם לאכול לחם ושב באותה דרך.', 'הנשיא מזוהה עם מלך המשיח.', 'רש״י דן בכניסה מן הצד ומביא גם פירוש שלפיו הנשיא הוא הכהן הגדול.']),
    ],
    reconciliation: 'מספר המעלות במזרח נלמד מן השערים האחרים. השער פתוח לצורך הצילום. הקשתות, העיטורים וגובה הגג הם בחירות של בוני הדגם.',
  },
  east_gate_bronze_doors: {
    summary: 'דלתות נחושת בעלות טבעות משיכה פתוחות בשני שערי המזרח. לדלתות הצפון והדרום מראה של זהב.',
    notes: ['דלתות ניקנור יוצאות מכלל השערים שצופו בזהב.', 'מסופר על המסע מאלכסנדריה ועל הברק המיוחד של הנחושת.', 'שער העזרה שבמזרח מזוהה עם שער ניקנור שדלתותיו נחושת.'],
    reconciliation: 'דלתות ניקנור בבית שני שימשו השראה לשני שערי המזרח בדגם.',
  },
  outer_court_ritzpah: {
    dimension: 'בין השערים ' + size(100),
    summary: 'ריצוף אבן מחבר בין השערים. בשולי החצר ניצבות הלשכות על רצפה מוגבהת מעט.',
    notes: ['הרצפה התחתונה נמשכת לצד השערים, והמרחק לחצר הפנימית מאה אמה.', 'מידה זו חוזרת בין השערים המכוונים זה כנגד זה.', 'העזרה מרוצפת באבנים גדולות.'],
    reconciliation: 'הגבהה של עשירית האמה ופסים בגוני כחול ואפור מסמנים את נתיבי הגישה.',
  },
  outer_lishkos: {
    dimension: 'מגרש לכל לשכה ' + size(28, 26),
    summary: 'בכל אחת משלוש הרוחות חמש לשכות מימין לשער וחמש משמאלו.',
    notes: ['שלושים לשכות בנויות על הרצפה בצדי השערים.', 'רש״י מפרש שהלשכות עומדות על גבי גזוזטרה מוגבהת.', 'רד״ק דן בריצוף הקרקע ובאפשרות של רצפה על עמודים.'],
    reconciliation: 'בדגם נבחרה רצפה נמוכה. שטח הלשכות, ששת עמודי החזית, קורות הארז ועיטורי הגג נועדו להמחשה.',
  },
  corner_kitchens: {
    dimension: 'כל חצר ' + size(40, 30),
    summary: 'בכל פינה חצר בישול פתוחה. מתחת לטורי האבן נראים מוקדי אש ומעליהם כלי בישול.',
    notes: ['ארבע חצרות שוות במידותיהן ובהן מבשלים את זבח העם.', 'מדובר בחלקי השלמים שמותר להוציא מן העזרה.', 'דיני אכילת זבח השלמים וזמנו.'],
    reconciliation: 'צורת הסירים, פתחי הקשת וכיוון הצלע הארוכה משוערים.',
  },
  inner_gates: {
    dimension: size(50, 25) + ' · הפרש גובה ' + size(4),
    summary: 'שמונה מעלות של חצי אמה מובילות אל כל שער פנימי. אולמות השערים פונים לחצר החיצונה.',
    notes: ['תיאור השער הדרומי, תאיו, חלונותיו, תימורותיו ושמונה מעלותיו.', 'גם במזרח ובצפון עולים בשמונה מעלות.', 'רום המעלה הרגילה במקדש חצי אמה.'],
    reconciliation: 'עומק כל מעלה בדגם אמה אחת. מתחת למעבר המזרחי הושאר מקום לזרם המים.',
  },
  north_inner_gate_porch: {
    dimension: 'מידות השולחן ' + size(1.5, 1.5, 1),
    summary: 'במעבר הצפוני שתי קבוצות של ארבעה שולחנות אבן, בנפרד משולחנות השיש שליד המזבח.',
    notes: ['לשכה להדחת העולה, ארבעה שולחנות באולם וארבעה מחוצה לו.', 'ארבעה שולחנות גזית לכלים ושפתיים באורך טפח.'],
    details: [
      part('לשכת ההדחה', ['כאן מדיחים את העולה. בדגם מוקמה הלשכה ממזרח למעבר הצפוני.']),
      part('שמונה ווים ומוטות תלייה', ['השפתיים הומחשו כווים, ארבעה בכל כותל.'], 'אורך כל וו טפח · 0.08 מ׳'),
    ],
    reconciliation: 'בדגם כל שמונת השולחנות תחת קורת השער ומידותיהם שוות. היחס בין שתי קבוצות השולחנות שבפסוקים טעון בירור.',
  },
  azarah: {
    dimension: size(100, 100),
    summary: 'העזרה ריבועית והמזבח לפני הבית. מרכז העזרה שמתחת למזבח הוא נקודת המוצא למדידות בדגם.',
    notes: ['הנביא מודד מאה אמה לכל צד ומציין את מקום המזבח.', 'בבית שני הייתה העזרה בת מאה שמונים ושבע על מאה שלושים וחמש אמות, ובצפונה מקום העבודה.'],
    reconciliation: 'מידות החצר על פי הנבואה. מרכוז המזבח, הקשתות, התימורות ועיטורי הריצוף משלימים את השחזור.',
  },
  kohanim_chambers: {
    dimension: 'כל לשכה ' + size(24, 9),
    summary: 'שתי לשכות סמוך לשערי הצפון והמזרח מיועדות לשומרי משמרת הבית ולשומרי משמרת המזבח.',
    notes: ['הלשכה שפניה דרומה מיועדת לשומרי משמרת הבית.', 'הלשכה שפניה צפונה מיועדת לבני צדוק שומרי משמרת המזבח.'],
    reconciliation: 'פתח הלשכה המזרחית בדגם פונה מערבה אל החצר, אף שבפסוק נאמר צפונה. מדף הכלים הוצב ליד הלשכה הצפונית להמחשה.',
  },
  lishkos_hakodesh: {
    dimension: 'שטח כל אגף ' + size(100, 50),
    summary: 'משני צדי הבית שלוש קומות של לשכות הנסוגות זו מעל זו לצד מהלך של עשר אמות. בגלריות העליונות אין עמודים נפרדים.',
    notes: ['מידות המגרש, האתיקים זה מול זה, המהלך והלשכות העליונות הקצרות.', 'לשלוש הקומות אין עמודים כעמודי החצרות.', 'בלשכות אוכלים ומניחים קודשי קודשים ומחליפים בגדי כהונה.'],
    reconciliation: 'גובה קומה של שמונה אמות, נסיגה של שתי אמות וסדר החלונות והפתחים נבחרו לצורך הדגם.',
  },
  priestly_kitchens: {
    dimension: 'שטח כל מטבח בדגם ' + size(40, 30),
    summary: 'מאחורי לשכות הקודש הוצבו מטבחים לכהנים, בנפרד מארבע חצרות הבישול של העם.',
    notes: ['במערב מבשלים אשם וחטאת ואופים מנחה כדי שלא להוציאם לחצר החיצונה.', 'בלשכות הצפון והדרום אוכלים ומניחים קודשי קודשים.'],
    reconciliation: 'המטבח הנוסף ומידותיו הושלמו על דרך ההקבלה בין שני האגפים. הארובות נועדו להמחשה.',
  },
  duchan: {
    dimension: 'כל אגף ' + size(14, 6, 1.5),
    summary: 'משני צדי המעבר המזרחי במות אבן. אל כל אחת עולים בשלוש מעלות של חצי אמה.',
    notes: ['רבי אליעזר בן יעקב מתאר מעלה של אמה ומעליה דוכן ובו שלוש מעלות.', 'בשעת הניסוך ניתן האות לשירת הלויים.', 'המשוררים עומדים על הדוכן.'],
    reconciliation: 'הדוכן חולק לשני אגפים לצורך מעבר המצלמה. המעלה הנוספת בת האמה הושמטה.',
  },
  ulam_steps: {
    dimension: 'שתים עשרה מעלות · יחד ' + size(5),
    summary: 'שתים עשרה מעלות רחבות מוליכות מרצפת העזרה אל מפלס האולם, כהמשך לעלייה ההדרגתית בהר המוריה.',
    notes: ['בנוסח המסורה נזכרות מעלות בלי ציון מספרן.', 'בבית שני היו שתים עשרה מעלות, רום כל אחת חצי אמה.', 'הרמב״ם פוסק שתים עשרה מעלות אל האולם כחלק מעליית עשרים ושתיים האמות.', 'רש״י מפרש שהיו שתים עשרה מעלות.', 'בליקוטי שיחות (חלק כט, ראה) מבאר הרבי שהעלייה במעלות ההר מבטאת דרגות קדושה הולכות ומתעלות.', 'בתרגום היווני נמנות עשר מעלות (זמין כאפשרות בחלון השיטות).'],
    reconciliation: 'ברירת המחדל בדגם היא שתים עשרה מעלות כדברי הרמב״ם, רש״י ומשנת מדות; מניין עשר המעלות זמין להשוואה בשיטות.',
  },
  sanctuary_facade: {
    dimension: size(100, 100),
    summary: 'חזית הבית רחבה מחלקו האחורי. מעל הפתח המוזהב בולטות חמש אמלתראות זו מעל זו.',
    notes: ['מידות של מאה אמה לבית ולחזית המזרחית.', 'גובה מאה אמה וחזית רחבה ההולכת וצרה מאחור.', 'פירוט מידותיו של הבית השני לגובה ולרוחב.'],
    details: [
      part('חמש אמלתראות', ['כל קורה עודפת על קודמתה אמה מכל צד.', 'בין הקורות נדבכי אבן, ורוחב הפתח עשרים אמה.'], 'בדגם 16–24 אמות · 7.68–11.52 מ׳'),
      part('המזוזות המצופות ועמודי החזית', ['הכתוב מזכיר עץ, תימורות וחלונות באולם. הקשתות האטומות, הסבכות ועיטורי הפרחים הם תוספות.']),
    ],
    reconciliation: 'מידות הקורות הותאמו לפתח ברוחב ארבע עשרה אמות. גוני הארז, פסי הזהב וסידור החלונות משוערים.',
  },
  yachin_boaz: {
    dimension: 'גובה העמוד 18 אמות · 8.64 מ׳ · היקף 12 אמות · 5.76 מ׳ · כותרת 5 אמות · 2.4 מ׳',
    summary: 'המביט מתוך הבית מזרחה רואה את יכין לימינו בדרום ואת בועז לשמאלו בצפון.',
    notes: ['עמוד אחד לכל אחד משני אילי האולם.', 'רש״י משווה את העמודים ליכין ובועז שבבית ראשון.', 'רד״ק מבחין בין העמודים לאילי האולם.', 'עמודי נחושת וכותרותיהם, שבכות, רימונים, שושנים ושמות העמודים.', 'שמות העמוד הימני והעמוד השמאלי.'],
    reconciliation: 'השמות והעיטורים שאובים ממקדש שלמה. החריצים, הבסיסים ומיקומם המדויק של העמודים משוערים.',
  },
  golden_vine: {
    dimension: 'בדגם ' + size(13, 0.8, 3),
    summary: 'זמורות זהב מטפסות על כלונסאות ונושאות עלים ואשכולות מעל פתח ההיכל.',
    notes: ['התורמים הוסיפו לגפן הזהב עלים, גרגרים ואשכולות.', 'דיון במספר הכהנים שנדרשו לפינוי הגפן.'],
    reconciliation: 'צורת הסבכה, פיתולי הזמורות ומספר האשכולות מבוססים על דמיון האמן.',
  },
  roof_kalai_orev: {
    dimension: 'מעקה ' + size(3) + ' · כלה עורב אמה אחת · 0.48 מ׳',
    summary: 'מעקה ושתי שורות של חודים בגוון זהב מקיפים את שפת הגג.',
    notes: ['המשנה כוללת את המעקה ואת כלה עורב בחשבון הגובה ומביאה את שיטת רבי יהודה.', 'ברזל חד בגובה אמה מונע מן העופות לנוח על הגג.', 'נדבת ברזל עשויה לשמש לכלה עורב.'],
    reconciliation: 'החודים מתוארים במקורות כברזל. שתי השורות והגוון הזהוב הם בחירה אמנותית.',
  },
  ulam: {
    dimension: 'רוחב ועומק ' + size(20, 11),
    summary: 'האולם נמצא בין העמודים לדלתות ההיכל. משני צדי המעבר ניצבים שולחנות ללחם הפנים.',
    notes: ['מידות האילים, הכתפות והאולם בנוסח המסורה.', 'גם במניין אורך הבית השני עומק האולם אחת עשרה אמה.', 'האולם וכתליו בחשבון רוחב הבית.', 'גובה הפתח ארבעים אמה והחזית פתוחה.'],
    reconciliation: 'בדגם הופחתו שתי כתפות של שלוש אמות מעשרים אמה ונשאר פתח של ארבע עשרה. במשנה מדות ג, ז רוחב הפתח עשרים אמה.',
  },
  heichal_doors: {
    dimension: 'הפתח ' + size(10, 20),
    summary: 'ארבע כנפי דלתות מצופות זהב פתוחות בעובי הפתח ולאורך הכותל. עליהן כרובים, תימורות וטבעות משיכה.',
    notes: ['רוחב הפתח, כנפי הדלתות המתקפלות ועיטורים כעיטורי הקיר.', 'במקדש שלמה נחרתו עיטורים על דלתות עץ וצופו בזהב.', 'ארבע הדלתות ומקום פתיחתן, ולדעת רבי יהודה הן מתקפלות.', 'שני זוגות של דלתות לפתח ברוחב עשר ובגובה עשרים אמה.'],
    reconciliation: 'מסגרות הארז, הבליטות והידיות עוצבו לצורך הדגם. בפתח הדביר מוצגת פרוכת.',
  },
  heichal: {
    dimension: size(40, 20, 40),
    summary: 'בהיכל מצופה הזהב עומדת המנורה בדרום והשולחן בצפון. מזבח הקטורת משוך מעט מזרחה.',
    notes: ['מידות רצפת ההיכל ועיטורי הקירות.', 'אורך ההיכל במקדש שלמה, פיתוחי הקירות ורצפת הזהב.', 'גובה חלל ההיכל בבית שני ארבעים אמה.', 'מקומם של שלושת כלי ההיכל זה ביחס לזה.'],
    reconciliation: 'חלוקת הרצפה, הכרכובים המוזהבים ושקעי התקרה הם פרטי עיצוב.',
  },
  clerestory_windows: {
    dimension: 'עשרה פתחים, כל אחד ' + size(3, 8),
    summary: 'חמישה חלונות גבוהים בכל צד מתרחבים מן הפנים כלפי חוץ.',
    notes: ['חלונות בבית ובאולם.', 'חלונות בית שלמה נקראים שקופים אטומים.', 'החלונות צרים מבפנים ורחבים מבחוץ, שהאור יוצא מן המקדש.', 'אין המקדש זקוק לאור מבחוץ כבית רגיל.'],
    reconciliation: 'מספר החלונות, גובהם, תמיכות האבן ואלומות האור נבחרו לצורך הצילום.',
  },
  paroches: {
    dimension: 'עובי המחיצה ' + size(2) + ' · רוחב הפתח ' + size(6),
    summary: 'יריעות הפרוכת משני עברי המחיצה אסופות לצדדים ומאפשרות מבט אל הדביר.',
    notes: ['פרוכת מעשה חושב ובה כרובים, משלושה מיני צמר צבוע ושש, מבדילה בין הקודש לקודש הקודשים.', 'האיל בן שתי אמות והפתח ברוחב שש אמות.', 'פתחי הפרוכות היו בקצוות מנוגדים וביניהן מעבר.', 'הספק במקומה של אמה טרקסין הוביל לתליית שתי פרוכות בבית שני.', 'מעשה הפרוכות ומניינן במקדש.', 'ביאור המונח מעשה חושב.'],
    reconciliation: 'המעבר המרכזי בן ארבע האמות והקשירה לצדדים נועדו לסיור. בימי בית שני עברו בין הפרוכות מן הצד. במשכן נתלתה הפרוכת על עמודי שיטים.',
  },
  kodesh_hakodashim: {
    dimension: size(20, 20, 20),
    summary: 'אורך הדביר כרוחבו. גובהו וציפוי הזהב שבו נלמדו מבית שלמה.',
    notes: ['הנביא מזהה את קודש הקודשים ומודד עשרים אמה לכל צד.', 'שלוש מידות הדביר וציפוי הזהב בבית שלמה.', 'מקום הארון על האבן ומסורת גניזתו.'],
    reconciliation: 'חלוקת הקירות והתקרה להמחשה. המבט פנימה בסיור אינו מתאר היתר כניסה.',
  },
  even_hashtiyah: {
    dimension: 'שלוש אצבעות · שמינית האמה · 0.06 מ׳ מעל הרצפה',
    summary: 'אבן נמוכה בולטת מן הרצפה ועליה הארון. שטחה בדגם שתיים וחצי אמות על ארבע אמות.',
    notes: ['משניטל הארון נראתה האבן, גבוהה שלוש אצבעות מן הארץ.', 'דיון בשם האבן ובמסורת שממנה הושתת העולם.', 'הארון היה מונח על אבן במערב קודש הקודשים.'],
    reconciliation: 'בדגם האבן והארון במרכז החדר. צורת האבן ומיקומה המדויק משוערים.',
  },
  taim_side_chambers: {
    dimension: 'רוחב התאים 4, 5, 6 אמות · 1.92, 2.4, 2.88 מ׳',
    summary: 'בכל אחת משלוש הקומות חמישה תאים בצפון, חמישה בדרום ואחד במערב. סך הכול שלושים ושלושה. הכותל הולך וצר והתאים מתרחבים.',
    notes: ['כותל בן שש אמות ותא בן ארבע אמות, התרחבות התאים ומונח בן חמש אמות.', 'רש״י מונה אחד עשר תאים בקומה ומשווה לשלושים ושמונה בבית שני.', 'שלוש קומות ואופן הישענות הקורות על הקיר.', 'מניין התאים בבית שני והמעברים ביניהם.'],
    details: [
      part('מגרעות ומדרגות הקיר', ['בבית שלמה עלה רוחב היציע מחמש אמות לשש ולשבע.']),
      part('לולים', ['בבית שלמה עלו בלולים מקומה לקומה. גרם המדרגות הפנימי אינו מוצג.']),
      part('המונח לצד התאים', ['שטח פנוי ופתחי התאים בצפון ובדרום.'], size(5)),
    ],
    reconciliation: 'גובה כל קומה שבע אמות ואורך תא צדדי שתים עשרה אמה בדגם. עובי המחיצות הוקטן מחמש אמות בחשבון רש״י לשתיים.',
  },
  gizrah: {
    dimension: 'מרווח ' + size(20),
    summary: 'שטח מרוצף מפריד בין יסודות הבית מאחור לבין הבניין המערבי.',
    notes: ['מרווח של עשרים אמה ומידות מצטברות של מאה אמה במערב.', 'רש״י מזהה את הגזרה עם הבית הגבוה ואת הבניין הנמוך עם התאים סביבו.'],
    reconciliation: 'בדגם מכונה המרווח ״הגזרה״ על דרך הפירוש. רוחבו הוא ההפרש בין מאה אמה לרוחב הבניין המערבי.',
  },
  binyan_achorai: {
    dimension: 'מבחוץ ' + size(80, 100) + ' · מבפנים ' + size(70, 90),
    summary: 'כתלים בעובי חמש אמות מקיפים את הבניין. במערב הוא חולק יסוד עם החומה החיצונה.',
    notes: ['שבעים ותשעים אמה וכותל בן חמש אמות, ולאחריהן מידות של מאה אמה.', 'רד״ק דן באפשרות שהמידות הן של חלקי הבית העליונים.', 'מלבי״ם מבחין בחשבון בין הבית, התאים וההיקף.'],
    reconciliation: 'בניין נפרד מאחור הוא אחת מדרכי הפירוש. המסד, הפתח המזרחי, המעלות, החלונות והגג הושלמו בדגם.',
  },
  prophetic_spring: {
    dimension: POI_HE.water!.dimension,
    summary: 'מים בוקעים מתחת לצדו הדרומי של מפתן הבית, עוברים מדרום למזבח וזורמים מזרחה.',
    notes: ['מוצא המים, מהלכם מדרום ומראם מחוץ לשער המזרחי.', 'הנחל הולך ומעמיק ומביא חיים ורפואה למרחקים.', 'חז״ל דנים בזרם היוצא מן הבית ובעומק המים ההולך וגדל.'],
    reconciliation: 'התעלה, המעבר הסמוי מתחת לכבש, תוואי הקדרון וגוון המים הם שחזור. ניקוז המזבח נפרד מן המעיין.',
  },
  marble_wave_wall: {
    dimension: 'עומק התבליט 0.08 אמה · 0.0384 מ׳',
    summary: 'נדבכים בולטים ושקועים מחזירים את האור כגלי הים. בדגם שולבו שיש ירקרק, כוחלא כחלחלה ומרמרא בהירה.',
    notes: ['אבני הבית שבנה הורדוס ומראה הגלים.', 'גרסאות שונות בשמות האבנים, נדבכים לסירוגין וההחלטה להשאיר את האבנים גלויות.'],
    reconciliation: 'ההפרש בין נדבכים סמוכים בחזית הוא 0.16 אמה בדגם. זיהוי האבנים וגוניהן המדויקים מסופקים.',
  },
  jerusalem_limestone: {
    summary: 'גושי אבן בהירים וגדולים יוצרים את מסד המבנה, החומות והשערים. שוליהם מסותתים כמקובל בבנייה הירושלמית הקדומה.',
    notes: ['אבנים גדולות ויקרות ואבני גזית ליסוד הבית.', 'הכנת האבן הושלמה בטרם הגיעה אל הבית.', 'אבנים גדולות, סיתות מחוץ למקום הבנייה וריצוף העזרה.'],
    reconciliation: 'גוון אבן הגיר וצורת הסיתות נבחרו להמחשה. לאבני המזבח דינים מיוחדים.',
  },
  pure_gold_relief: {
    summary: 'כרובים ותימורות חוזרים על קירות ההיכל ועל דלתותיו. הזהב מדגיש גם את הכרכובים, הרצפה ושקעי התקרה.',
    notes: ['בין הכרובים תימורות, ולכרובים פני אדם ופני כפיר.', 'פיתוחי עץ, פרחים וציפוי זהב בקירות וברצפה.', 'זהב פרוויים במקדש שלמה.', 'סוגי זהב שונים וגונו האדמדם של זהב פרוויים.'],
    reconciliation: 'הגוון החם בדגם משוער. השמות זהב טהור וזהב פרוויים אינם קובעים גוון מדויק או דרגת טוהר במונחי ימינו.',
  },
  corinthian_bronze: {
    summary: 'דלתות המזרח, עמודי האולם והכיור חולקים גוון חם של נחושת מלוטשת.',
    notes: ['ברק נחושתן של דלתות ניקנור דמה לזהב.', 'שני כלי נחושת מוצהבת שטיבם יקר כזהב.', 'הכיור וכנו נעשו ממראות הצובאות.', 'שני עמודי שלמה נעשו נחושת.'],
    reconciliation: '״ארד קורינתי״ הוא כינוי לגוון בדגם. אין ראיה שכל הכלים נעשו מאותה סגסוגת.',
  },
  lebanon_cedar: {
    summary: 'קורות ולוחות בגוון ארז מקיפים את תקרת האולם. במקורות מובחנים עצי השיטים של הכלים מעצי השמן של הכרובים הגדולים.',
    notes: ['ארזים הובאו מן הלבנון.', 'קורות ארז, חיפוי פנימי ופיתוחי עץ.', 'הכתוב מזכיר חיפוי עץ ליד החלונות בלי לזהות את מינו.'],
    details: [
      part('עצי שיטים', ['עצי שיטים לארון ולשולחן.', 'גם מזבח הקטורת עשוי עצי שיטים.']),
      part('עצי שמן', ['כרובי שלמה נעשו מעצי שמן וצופו זהב.']),
    ],
    reconciliation: 'גווני העצים משוערים. בחלק מהכלים ניכר רק ציפוי הזהב והעץ שתחתיו מוסתר.',
  },
  altar_whitewash_sid: {
    summary: 'שכבה בהירה רצופה מכסה את המזבח ואת הכבש, וחוט הסיקרא האדום בולט על רקעה.',
    notes: ['איסור בניית מזבח מאבני גזית והנפת חרב על אבניו.', 'במזבח שבהר עיבל נדרשות אבנים שלמות שלא הונף עליהן ברזל.', 'אבנים שלמות למזבח ולכבש והלבנה לקראת פסח וסוכות.', 'דין אבנים פגומות, מגע ברזל והלבנה פעמיים בשנה.', 'הסיד הוא מחומרי בניין המזבח.'],
    reconciliation: 'מרקם הטיח ובהירותו בתאורה משתנה נבחרו להמחשה.',
  },
  four_sacred_dyes: {
    summary: 'בפרוכת וברקמה משולבים שלושה מיני צמר צבוע עם פשתן בהיר. השם שש מציין גם את שזירת החוט.',
    notes: ['שלושת הצבעים והשש נמנים בתרומת המשכן.', 'אריגתם ביריעות ובפרוכת מעשה חושב.', 'ביאור חומרי הגלם, הצביעה, שזירת החוטים ודרכי האריגה.'],
    details: [
      part('תכלת', ['התכלת דומה לים והים דומה לרקיע.', 'גוון הרקיע בטהרתו.']),
      part('ארגמן', ['הרמב״ם מתאר צמר צבוע אדום. בדגם נבחר גוון סגול.']),
      part('תולעת שני', ['צמר הצבוע בצבע שמקורו בתולעת.']),
      part('שש', ['השש הוא פשתן, וכל חוט שזור משישה חוטים.']),
    ],
    reconciliation: 'הגוונים בדגם משוערים. מראה החוטים משתנה לפי האריגה, האור והצל.',
  },
  silver: {
    summary: 'לשולחן שממערב לכבש, למזרקים ולחצוצרות הכהנים ברק כסוף.',
    notes: ['שתי חצוצרות כסף עשויות מקשה.', 'שולחן הכסף מיועד לכלי שרת.', 'בכלי התמיד נמנים כלי זהב וכסף.'],
    reconciliation: 'הגוון ומידת הליטוש נבחרו לצורך ההמחשה.',
  },
  aron_habris: {
    dimension: size(2.5, 1.5, 1.5),
    summary: 'הארון מונח על האבן תחת שני זוגות כנפיים. אורכו מצפון לדרום ובדיו ממזרח למערב.',
    notes: ['מידות הארון, הכפורת, הבדים, העדות ושני הכרובים.', 'בצלאל עושה את הארון ואת כל חלקיו.', 'אורך הארון לרוחב הבית.', 'מקום הארון ומטמוניות עמוקות ועקלקלות שבנה שלמה מתחת לבית, ששם גנז יאשיהו את הארון והכלים.', 'מקום הארון אינו מן המידה: עשר אמות נותרו לכל צד בתוך דביר בן עשרים אמה.', 'בליקוטי שיחות (חלקים טז וכא) מבאר הרבי שנס מקום הארון ומטמוניות שלמה מלמדים שקדושת הארון לא נפסקה והוא יתגלה בשלמותו בבית השלישי.'],
    details: [
      part('ארון עצי שיטים', ['הארון מצופה זהב טהור מבית ומחוץ.']),
      part('זר זהב', ['זר זהב מקיף את הארון.']),
      part('ארבע טבעות ושני בדים', ['טבעות זהב יצוקות נושאות את הבדים המצופים זהב, שאסור להסירם.', 'הבדים בולטים ודוחקים בפרוכת.'], 'אורך כל בד בדגם ' + size(6)),
      part('כפורת זהב טהור', ['אורכה ורוחבה כמידות הארון.', 'חז״ל לומדים שעובי הכפורת טפח.'], size(2.5, 1.5) + ' · עובי טפח · 0.08 מ׳'),
      part('שני כרובי הכפורת', ['הכרובים מקשה משני קצות הכפורת, פניהם איש אל אחיו וכנפיהם סוככות עליה.']),
      part('שני לוחות הברית', ['משה מניח את הלוחות בארון.', 'אורך כל לוח ורוחבו שישה טפחים ועוביו שלושה.'], size(1, 1, 0.5)),
      part('ספר התורה', ['ספר התורה מונח מצד ארון הברית.', 'נחלקו אם הונח בפנים או על דף בולט מבחוץ. בדגם הוא לצד הלוחות בפנים.']),
      part('צנצנת המן', ['עומר מן נשמר לדורות לפני העדות.', 'הצנצנת נמנית עם הדברים שנגנזו עם הארון.']),
      part('מטה אהרן', ['המטה שפרח נשמר לפני העדות.', 'גם המטה נגנז עם הארון.']),
    ],
    reconciliation: 'השחזור מצרף מסורות מתקופות שונות. הלוחות והספר בארון הסגור, ואילו הצנצנת והמטה לצידו. מקומם המדויק להמחשה בלבד.',
  },
  solomon_cheruvim: {
    dimension: 'גובה ומוטת כנפיים 10 אמות · 4.8 מ׳ · כל כנף 5 אמות · 2.4 מ׳',
    summary: 'שני כרובים מעצי שמן מצופים זהב ממלאים את רוחב הדביר. כנפיהם הפנימיות נוגעות זו בזו והחיצוניות בקירות.',
    notes: ['עצי השמן, הציפוי, מידות הכרובים ופרישת הכנפיים מכותל לכותל.', 'הארון הובא אל מתחת לכנפיהם.', 'דיון כיצד נמצאה בגוף החדר מידה הן לכנפיים הן לגופי הכרובים.'],
    reconciliation: 'כרובים אלה עומדים בפני עצמם, נוסף על כרובי הכפורת. תווי הפנים, הנוצות והתנוחה משוערים.',
  },
  menorah: {
    dimension: 'גובה 18 טפחים · ' + size(3) + ' · רוחב בדגם ' + size(3.9),
    summary: 'בדרום ההיכל עולים מן הקנה המרכזי שלושה זוגות קנים. שבעת הנרות ערוכים מצפון לדרום.',
    notes: ['מקשה אחת של זהב, קנים, עיטורים, נרות וכלים.', 'עשיית המנורה וכליה.', 'מחלוקת אם המנורה מונחת מצפון לדרום או ממזרח למערב.', 'גובה המנורה, סדר העיטורים ומניינם.', 'מידות חלקי המנורה, אופן העמדתה מצפון לדרום וכיווני הנרות.', 'בליקוטי שיחות (חלק כא, תרומה, עמ׳ 164–171) מוכיח הרבי מציור הרמב״ם למנחות ג, ז ומרש״י שקני המנורה עולים באלכסון ישר, גביעיה הפוכים ומחודדים להאיר החוצה, ובסיסה על שלוש רגליים.'],
    details: [
      part('ירך וקנה', ['למנורה שלוש רגליים וגובהה שמונה עשר טפחים.']),
      part('שישה קנים צדדיים', ['בציור הרמב״ם הקנים עולים באלכסון. זוויתם ומרחקם בדגם משוערים.']),
      part('עשרים ושניים גביעים משוקדים', ['שלושה בכל קנה צדדי וארבעה בקנה האמצעי.', 'פי הגביע רחב ותחתיתו צרה.']),
      part('אחד עשר כפתורים', ['חמישה בקנה האמצעי, ובהם שלוש נקודות הפיצול, ואחד בכל קנה צדדי.']),
      part('תשעה פרחים', ['שלושה בקנה האמצעי ובירך ושישה בקנים הצדדיים.']),
      part('שבעה נרות והנר המערבי', ['ששת הנרות פונים אל האמצעי והוא פונה למערב בסידור זה.']),
      part('אבן של שלוש מעלות', ['עליה עומד הכהן בשעת הטבת הנרות.', 'האבן וכלי המנורה מונחים לפניה.']),
      part('מלקחיים ומחתות', ['הכלים עשויים זהב טהור.', 'כלים אלה אינם בכלל משקל כיכר הזהב של המנורה.']),
      part('כוז של זהב', ['כלי דמוי קיתון המשמש לדישון הנרות ומונח על המעלה.']),
    ],
    reconciliation: 'צורת הרגליים והעיטורים, אורך הכלים ותנועת הלהבות הם פרטי המחשה.',
  },
  shulchan: {
    dimension: size(2, 1, 1.5),
    summary: 'שולחן לחם הפנים עומד בצפון ההיכל ואורכו ממזרח למערב. עליו שתי מערכות של שש חלות.',
    notes: ['מידות השולחן, עצי השיטים, הציפוי, המסגרת, הטבעות, הבדים והכלים.', 'שתים עשרה חלות בשתי מערכות, לבונה והחלפת הלחם בכל שבת.', 'כיוון השולחן, הסניפים, הקנים ושולחנות הכניסה.'],
    details: [
      part('מסגרת וזר זהב', ['מסגרת ברוחב טפח וזר זהב סביבה, טבעות ובדים.']),
      part('ארבעה סניפים', ['תומכות זהב מפוצלות, שתיים לכל מערכה.', 'הסניפים עומדים על גבי הקרקע בצד השולחן ותומכים בקנים ובחלות.']),
      part('עשרים ושמונה קנים חלולים', ['ארבעה עשר חצאי קנים למערכה. בכל אחד מארבעת הרווחים התחתונים שלושה ובעליון שניים.']),
      part('שתים עשרה חלות כפופות', ['אורך החלה עשרה טפחים ורוחבה חמישה לפני הכיפוף.', 'נחלקו אם כמין תיבה פרוצה או כספינה רוקדת. בדגם נבחרה צורת תיבה.', 'קצות הלחם העודפים על מידת השולחן נכפפים כלפי מעלה.'], 'לפני הכיפוף 0.8 × 0.4 מ׳ · בדגם 0.432 × 0.48 × 0.16 מ׳'),
      part('שני בזיכי לבונה', ['לצד כל מערכה בזיך לבונה זכה.']),
    ],
    reconciliation: 'עובי החלות ומרקמן משוערים. הקנים מוצגים במקומם. פירוקם והחזרתם מתוארים ברמב״ם הלכות תמידין ומוספין ה, יא.',
  },
  mizbeach_hazahav: {
    dimension: size(1, 1, 2),
    summary: 'מזבח הזהב הריבועי ניצב בין השולחן למנורה ומשוך בדגם ארבע אמות מזרחה.',
    notes: ['עצי שיטים, ציפוי זהב, קרנות, זר, טבעות ובדים וסדר הקטורת.', 'מזבח הקטורת משוך כלפי חוץ ביחס לשאר הכלים.', 'המזבח בין המנורה לשולחן וקרוב מהם לפתח.', 'יחזקאל מתאר מזבח עץ בגובה שלוש אמות ובאורך שתי אמות וקורא לו שולחן.'],
    details: [
      part('ארבע קרנות וזר זהב', ['קרנותיו ממנו, זר זהב סביבו וטבעות מתחת לזר לנשיאת הבדים.']),
      part('גחלים וקטורת', ['תחילה צוברים ומרדדים את הגחלים ואחר כך מקטירים את הקטורת.']),
    ],
    reconciliation: 'בדגם היסודי מידות המזבח כספר שמות. זיהויו של מזבח העץ הגדול שביחזקאל טעון בירור.',
  },
  mizbeach_haolah: {
    dimension: 'רוחב המפלסים 32, 30, 28 אמות · 15.36, 14.4, 13.44 מ׳',
    summary: 'המזבח צר בשתי כניסות עד מקום המערכה. גובה ראש המזבח חמישים ושלושה טפחים ועם הקרנות חמישים ושמונה.',
    notes: ['מקומו הקבוע של המזבח והקשר בין מזבח עולי הגולה למזבח העתיד.', 'מפלסי המזבח, ההראל, הקרנות ומידות האמה.', 'רוחב המפלסים, מקום הילוך הכהנים ומקום המערכה בן עשרים וארבע אמות.', 'הבחנה בין אמות של חמישה ושל שישה טפחים ופירוט הגבהים.', 'אש מן השמיים שרבצה כארי על המזבח (יומא כא ע״ב; ליקוטי שיחות צו) וקביעותו המוחלטת של מקום המזבח לכל הדורות (בית הבחירה ב, א–ב).'],
    details: [
      part('היסוד', ['מקיף את כל הצפון והמערב ונמשך אמה בדרום ואמה במזרח.'], 'גובה 5 טפחים · 0.4 מ׳'),
      part('הסובב', ['לאחר העלייה השנייה נכנס המזבח פנימה ונוצר הסובב.'], 'גובה 35 טפחים · 2.8 מ׳'),
      part('חוט הסיקרא', ['קו אדום בחצי גובה המזבח מבדיל בין דמים עליונים לדמים תחתונים.'], 'גובה 29 טפחים · 2.32 מ׳'),
      part('מקום המערכה והילוך הכהנים', ['לאחר ניכוי מקום הקרנות והילוך הכהנים נותרות עשרים וארבע אמות למערכה.'], 'גובה 53 טפחים · 4.24 מ׳'),
      part('ארבע קרנות חלולות', ['כל קרן אמה על אמה וגובהה חמישה טפחים.'], '0.48 × 0.48 × 0.4 מ׳'),
      part('שלוש מערכות אש', ['מחלוקת במניין המערכות בכל יום.', 'מערכה גדולה, מערכה לגחלי הקטורת ומערכה לקיום האש.']),
      part('תפוח הדשן', ['צוברים את האפר על גבי התפוח שבאמצע המזבח.'], 'בדגם ' + size(5, 5, 1.8)),
      part('עמוד העשן', ['מניסי המקדש שהרוח לא ניצחה את עמוד העשן.', 'העשן עשוי לנטות עם הרוח בלי להתפזר.']),
      part('הנקבים והשיתין בדרום מערב', ['שני נקבים, נתיב ניקוז ופתח גישה מלמטה.', 'הדמים זורמים לאמה ומשם לנחל קדרון. בדגם נראים הפתחים בלבד.']),
    ],
    reconciliation: 'הרוחב לפי האמות השלמות שבמשנה. בחשבון הרמב״ם הרוחב מעל היסוד שלושים אמה ושני טפחים, ומעל הסובב עשרים ושמונה אמה וארבעה טפחים. הגובה לפי חשבונו בטפחים.',
  },
  kevesh: {
    dimension: 'ההיטל האופקי בדגם ' + size(32, 16),
    summary: 'שיפוע רצוף מוביל אל ראש המזבח. שני כבשים קטנים מסתעפים ממנו ליסוד ולסובב.',
    notes: ['אסור לעלות במעלות אל המזבח.', 'הכבש בדרום, מידותיו והרבובה שבמערבו.', 'עליית הכבש, החלק הבולט, שני הכבשים הקטנים והשולחנות.'],
    details: [
      part('כבש היסוד וכבש הסובב', ['שני הכבשים הקטנים וההפרדה מן המזבח.', 'אחד פונה ליסוד ואחד לסובב.']),
      part('הרבובה', ['גומחה במערב הכבש שבה מניחים חטאות העוף שנפסלו.']),
      part('שני שולחנות במערב הכבש', ['על של שיש מניחים איברים ועל של כסף כלי שרת.'], 'כל שולחן ' + size(2, 1, 1.5)),
    ],
    reconciliation: 'אורך ההיטל בדגם שלושים ושתיים אמות. הרמב״ם מונה שלושים אמות על הארץ. המרווח בן 0.04 אמה וזוויות הכבשים נבחרו להמחשה.',
  },
  kiyor: {
    dimension: 'קוטר וגובה ' + size(4, 2),
    summary: 'כיור נחושת עומד בין האולם למזבח, משוך לדרום. סביבו שנים עשר דדים.',
    notes: ['כיור נחושת על כנו ובו מים לקידוש ידיים ורגליים קודם העבודה.', 'הכיור וכנו נעשו ממראות הצובאות.', 'הכיור בין האולם למזבח בדרום.', 'שנים עשר כהנים מקדשים כאחד ויש למנוע פסול לינה במים.'],
    details: [
      part('כן הכיור', ['הכן עשוי נחושת. צורתו המעוגלת בדגם היא עיטור.'], 'קוטר וגובה ' + size(3, 1)),
      part('שנים עשר דדים', ['בן קטין התקין שנים עשר דדים במקום שניים. ראשי האריות והמרווחים השווים משוערים.']),
      part('מוכני', ['גלגל המשמש לשיקוע הכיור.', 'שיקוע הכיור או אספקת מים באופן המונע פסול לינה.'], 'קוטר הגלגל בדגם ' + size(3.5)),
    ],
    reconciliation: 'מידות הכיור, אגן האבן, תנועת הגלגל וזרמי המים ממחישים את העבודה. מערכת המים מוצגת בחלקה.',
  },
  beis_hamitbachayim: {
    summary: 'מצפון למזבח ארבע שורות של שש טבעות, שמונה שולחנות שיש ושמונה עמודים נמוכים.',
    notes: ['טבעות, ננסים, רבועות ארז, אונקליות ברזל ושולחנות שיש.', 'מקומם של מתקנים אלו בעבודת התמיד.', 'חלוקת שטחי העבודה בצפון ומניין שמונת השולחנות.'],
    details: [
      part('עשרים וארבע טבעות', ['המשנה מונה שש שורות של ארבע או ארבע של שש. בדגם נבחר הסדר השני.']),
      part('שמונה ננסים ואונקליות', ['עמודים נמוכים שבראשם רבועות ארז ושלוש שורות של ווים.'], 'גובה הננסים בדגם ' + size(4)),
      part('שמונה שולחנות הדחה', ['שמונה שולחנות שיש להדחת הקרביים.'], 'כל שולחן ' + size(2, 1.5, 1.5)),
    ],
    reconciliation: 'המרווחים, גון הנחושת של הטבעות והפרדת השולחנות והעמודים לשורות הותאמו לעזרה שבדגם.',
  },
  ulam_tables: {
    dimension: 'כל שולחן ' + size(2, 1, 1.5),
    summary: 'על שולחן שיש מניחים את לחם הפנים בכניסתו ועל שולחן זהב ביציאתו, שמעלים בקודש ואין מורידים.',
    notes: ['הלחם שירד מעל שולחן של זהב מונח על שולחן זהב אחר.', 'שני שולחנות אלו בכלל שלושה עשר שולחנות המקדש.', 'שניהם עומדים באולם על פתח הבית.', 'החלפת המערכות והנחת הלחם על שולחן הזהב.'],
    reconciliation: 'בדגם שולחן השיש בצפון מערב ושולחן הזהב בדרום מזרח. מיקומם המדויק ומידותיהם השוות משוערים.',
  },
  service_vessels_93: {
    summary: 'על ארבעה מדפי ארז שמונים ושמונה כלים. שני מזרקי כסף, מזרק זהב קטן ושתי מחתות זהב על שולחן הכסף משלימים לתשעים ושלושה.',
    notes: ['מן הלשכה הוציאו תשעים ושלושה כלי כסף וזהב.', 'המתכות הכשרות לכלי שרת והידור בעשייתם מזהב.'],
    details: [
      part('מזרקים', ['בעבודת הפסח היו מזרקי כסף וזהב בלי שוליים שטוחים. בדגם נוספו להם מעמדים.']),
      part('מחתות וכפות', ['כלי הקטורת ומחתות כסף וזהב לגחלים. מבחר הכלים שעל המדף משוער.']),
      part('מגרפה וכלי שיר', ['המגרפה משמיעה אות בין האולם למזבח.', 'כינור, נבל וחצוצרות נמנים בכלי השיר. הם והשופרות מחוץ למניין המוצג.']),
    ],
    reconciliation: 'חלוקת הכלים בין המדפים לשולחן, סוגיהם ומידותיהם נועדו להמחשה. הכלים שבידי הכהנים מייצגים זמנים אחרים בעבודה.',
  },
  magrefah: {
    dimension: 'בדגם ' + size(2, 1, 0.6),
    summary: 'בין האולם למזבח מונח כלי בגוון נחושת בעל עשרה קנים וידית עץ.',
    notes: ['קול המגרפה מזעיק את הכהנים והלויים לתפקידיהם.', 'מסורות על כלי בעל עשרה נקבים המפיק קולות רבים.'],
    reconciliation: 'הצורה המשוערת משלבת את תיאור האות עם מסורת כלי הנגינה. המגרפה שביד הכהן ליד האש משמשת למלאכה אחרת.',
  },
  musical_instruments: {
    summary: 'שישה כינורות ושני נבלים מלווים את שתי חצוצרות הכסף. בקצה כל אגף מונח שופר כפוף.',
    notes: ['הלויים משוררים ומנגנים בעת העלאת הארון.', 'הבחנה בין השירה, הליווי בכלים ותקיעת הכהנים.'],
    details: [
      part('כינור ונבל', ['דיני מניין הכלים והלויים. בדגם מוצג מבחר מן ההרכב.']),
      part('שני שופרות', ['שופרות וחצוצרות משמשים במועדים מיוחדים. מקום הנחתם נבחר להמחשה.']),
      part('שתי חצוצרות', ['הכהנים תוקעים בחצוצרות כסף עשויות מקשה.']),
    ],
    reconciliation: 'מספר המיתרים ופסי הזהב בשופרות הם בחירות עיצוב. המוזיקה המלווה את הסרט בת זמננו.',
  },
  kohen_gadol: {
    summary: 'הכהן הגדול עומד ופניו מערבה מול מזבח הזהב, לבוש בשמונת בגדי הכהונה של עבודת השנה.',
    notes: ['בגדי קודש לכבוד ולתפארת, אומניהם וחומריהם.', 'תיאור עשיית בגדי הכהונה.', 'ארבעת הבגדים ושמונת הבגדים ומעשה החוטים.', 'הבחנה בין בגדי כהן הדיוט, בגדי זהב ובגדי לבן של יום הכיפורים.'],
    details: [
      breeches, tunic, sash,
      part('מצנפת', ['המצנפת עשויה שש.', 'מקום המצנפת בסדר לבישת הבגדים.']),
      part('מעיל', ['מעיל כליל תכלת שבשוליו פעמוני זהב ורימונים צבעוניים.']),
      part('אפוד', ['שתי אבני שוהם על הכתפות ושישה שמות שבטים על כל אבן.']),
      part('חושן משפט', ['חושן ריבועי כפול ובו אבני מילואים, קשור מעל הלב.']),
      part('ציץ', ['ציץ זהב טהור ופתיל תכלת. בדגם נראית הכתובת ״קדש לה׳״.']),
    ],
    reconciliation: 'בעבודת הפנים ביום הכיפורים לובש הכהן בגדי בד כמתואר בספר ויקרא טז, ד. כאן נראית הכתונת מעל המעיל ומתחתיו, והמכנסיים מכוסים.',
  },
  choshen_mishpat: {
    dimension: 'זרת על זרת · חצי אמה על חצי אמה · 0.24 × 0.24 מ׳',
    summary: 'בחושן הכפול ארבעה טורים של שלוש אבנים במשבצות זהב. סדר האבנים בכל טור לפי ספר שמות.',
    notes: ['מידות החושן, טורי האבנים, פיתוחי החותם, השרשרות, הטבעות ופתילי התכלת.', 'חוטי הזהב, השיבוץ, שמות השבטים ותליית החושן. ראובן בראש ובנימין בסוף.', 'חריטת שם אחד על כל אבן.', 'שיוך האבנים לשבטים בארבעת הטורים.', 'סדר השמות והאותיות הנוספות החקוקות באבנים.'],
    details: [
      ['אודם', 'ראובן'], ['פטדה', 'שמעון'], ['ברקת', 'לוי'],
      ['נופך', 'יהודה'], ['ספיר', 'יששכר'], ['יהלום', 'זבולון'],
      ['לשם', 'דן'], ['שבו', 'נפתלי'], ['אחלמה', 'גד'],
      ['תרשיש', 'אשר'], ['שוהם', 'יוסף'], ['ישפה', 'בנימין'],
    ].map(([stone, tribe], i) => part(`טור ${Math.floor(i / 3) + 1}, אבן ${i % 3 + 1} · ${stone} · ${tribe}`, [
      `אבן ${stone} נזכרת במקום ה${['ראשון', 'שני', 'שלישי'][i % 3]} בטור זה.`,
      `על אבן ${stone} חקוק שמו של ${tribe} לפי סדר זה.`,
    ])),
    reconciliation: 'שמות האבנים וסדרן על פי הכתוב. זיהוי המינרלים, צבעם וליטושם משוערים. שמות השבטים מובאים ללימוד גם כשאין החריתה ניכרת בדגם.',
  },
  ephod: {
    summary: 'האפוד מכסה את הגב. על שתי כתפותיו אבני שוהם במשבצות, ושרשרות זהב ופתילי תכלת מחברים אליו את החושן.',
    notes: ['מעשה חושב, שישה שמות על כל אבן וחיבור החושן.', 'ריקוע הזהב וקיצוץ הפתילים לשילוב באריגה.', 'אריגת האפוד, הכתפות, הטבעות, הפתילים ואופן הלבישה.'],
    reconciliation: 'גונן הכהה של האבנים ומרקם האריג משוערים. חלוקת השמות בין אבני הכתפות שונה מזו שבאבני החושן.',
  },
  tzitz: {
    dimension: 'רוחב שתי אצבעות · 0.04 מ׳',
    summary: 'פתילי תכלת מחזיקים טס זהב קמור על המצח. בדגם נכתב ״קדש לה׳״ בשורה אחת ובקיצור השם.',
    notes: ['הזהב, הכתובת, מקום הציץ על המצח ופתיל התכלת.', 'רוחב שתי אצבעות, כתיבה בשתי שורות ועדות ראייה על שורה אחת.', 'אותיות בולטות, פתילים וכשרות הכתיבה בשורה אחת.'],
    reconciliation: 'קיצור השם, צורת האותיות, המסגרת ומראה התבליט נבחרו לצורך התצוגה.',
  },
  meil: {
    summary: 'בשולי המעיל שכולו תכלת תלויים לסירוגין פעמוני זהב ורימוני תכלת, ארגמן ותולעת שני.',
    notes: ['פי המעיל הארוג, הרימונים משלושת הצבעים וקול הפעמונים.', 'פעמון ורימון לסירוגין סביב שולי המעיל.', 'כנגד מניין שבעים ושניים מוסר רבי דוסא בשם רבי יהודה מניין שלושים ושישה.', 'למעיל אין שרוולים. שלושים ושישה פעמונים בכל צד, ובסך הכול שבעים ושניים.'],
    reconciliation: 'יש להבחין בין מספר הפעמונים למספר העיטורים הכולל. לכל פעמון רימון אחד, ולכן שלושים ושישה זוגות כוללים שבעים ושניים עיטורים.',
  },
  kohen_hedyot: {
    summary: 'עשרים וחמישה כהנים הדיוטות בדגם משרתים יחפים בבגדי פשתן ובאבנט רקום בצבעים.',
    notes: ['כתנות, אבנטים, מגבעות ומכנסי בד לבני אהרן.', 'מניין ארבעת הבגדים וחובת העבודה בבגדי כהונה.', 'רגלי הכהן נוגעות ישירות ברצפה המקודשת.'],
    details: [
      breeches, tunic,
      part('מגבעת', ['המגבעות עשויות שש.', 'דרך כריכת המגבעת שונה מכריכת מצנפת הכהן הגדול.']),
      sash,
    ],
    reconciliation: 'הגובה, תווי הפנים, הזקן, הפאות, קפלי הבגדים והתנוחות משוערים. המכנסיים מכוסים בכתונת.',
  },
  leviim_choir: {
    summary: 'שמונה לויים מנגנים בכלי מיתר בשני אגפי הדוכן ושני לויים נוספים שומרים בחצר החיצונה.',
    notes: ['לויים המשמשים בשירה ובנגינה.', 'המקור בתורה לשירה כעבודת המקדש.', 'האות לשירה ומזמורי ימות השבוע.', 'תפקידי השוערים, המשוררים והמנגנים, ולפחות שנים עשר משוררים.'],
    reconciliation: 'שמונת המנגנים ממחישים את הליווי בלבד. מניין המשוררים המלא אינו מוצג. הבגדים ועיטוריהם משוערים.',
  },
  avodah_ketores: {
    summary: 'הכהן הגדול אוחז מחתה מעל מזבח הזהב. עשן דק עולה מן הגחלים בשעת הקטרת הקטורת.',
    notes: ['הקטורת בשחר ובין הערביים סמוכה לעבודת הנרות.', 'רידוד הגחלים, פרישת העם והקטרת הקטורת.', 'סממני הקטורת וחלוקת המנה היומית.', 'הכלים, הגחלים, פינוי המקום וההוראה לכהן הגדול בשעת ההקטרה.'],
    reconciliation: 'תנועת המחתה מרכזת פעולות עוקבות. הכהנים ליד המנורה והשולחן מייצגים רגעים אחרים בעבודה.',
  },
  avodah_menorah: {
    summary: 'הכהן מושיט מלקחיים אל הפתילה ומחזיק בידו השנייה פך שמן קטן.',
    notes: ['שמן זית זך כתית למאור ועריכת הנרות בידי אהרן ובניו.', 'הטבת הבוקר והעלאת הנרות בין הערביים בקשר לעבודת הקטורת.', 'הטבת הנרות נעשית בשלבים.', 'שיעור השמן, החלפת פתילות, ניקוי והדלקה.'],
    reconciliation: 'הלהבות הדולקות יחד והתנועה הרצופה ממחישות את העבודה. הכהן עומד בדגם על הרצפה לצד אבן המעלות.',
  },
  avodah_shulchan: {
    summary: 'הכהן מחזיק בזיך לבונה סמוך לשולחן שבצפון ההיכל, זכר להחלפת הלחם בשבת.',
    notes: ['בכל שבת עורכים לחם חדש ולבונה זכה.', 'קבוצות הכהנים מכניסות ומוציאות את הלחם ואת הבזיכים.', 'תיאום החלפת המערכות וחלוקת הלחם.'],
    reconciliation: 'כהן אחד מייצג את קבוצת העובדים. הבזיך שבידו מובא להמחשה לצד השולחן הערוך.',
  },
  avodah_mizbeach: {
    summary: 'שלושה כהנים מטפלים בעצים ובגחלים. המערכה הגדולה במזרח, גחלי הקטורת בדרום מערב ואש הקיום בצפון מערב.',
    notes: ['תמיד של שחר ותמיד של בין הערביים.', 'הוספת עצים בבוקר ושמירת אש תמיד.', 'גריפת האפר, הכנת העצים וסידור המערכות.', 'מחלוקת במניין המערכות בכל יום.', 'שלוש מערכות בכל יום. מקום השלישית אינו קבוע.'],
    reconciliation: 'מקום המערכה השלישית, גודל האש, הניצוצות ושלוש הפעולות המוצגות יחד נבחרו לצילום.',
  },
  avodah_ramp: {
    summary: 'ארבעה כהנים עולים בכבש. שניים נושאים מזרקי זהב ושניים עולים בידיים פנויות.',
    notes: ['מקום הכבש בדרום המזבח.', 'עליות למזבח במהלך העבודה.', 'עלייה מדרום בשיפוע ללא מדרגות.'],
    reconciliation: 'תנועות ההליכה והכלים שבידי הכהנים ממחישים את העלייה בלי לקבוע סדר תהלוכה.',
  },
  avodah_mizrak: {
    summary: 'זוגות כהנים נושאים מזרקים ליד שולחנות הצפון, בשער הצפוני, בעזרה וליד שולחנות הכבש.',
    notes: ['המזרקים נמנים עם כלי המזבח.', 'בקורבן פסח הכהנים מקבלים ומעבירים מזרקי כסף וזהב.', 'הכנת מזרקי זהב למקדש.'],
    reconciliation: 'שמונת הכהנים מדגימים הולכת כלים בשתי ידיים. סדר עבודת הפסח המלא אינו מוצג.',
  },
  avodah_kiyor: {
    summary: 'שני כהנים מתכופפים בעמידה לצד הכיור. כל אחד מניח יד ימין על רגל ימין ויד שמאל על רגל שמאל ומקדש אותן כאחת.',
    notes: ['רחיצת ידיים ורגליים לפני הכניסה או הגישה לעבודה.', 'תנוחת הידיים והרגליים וחובת העמידה.', 'הכהן שוחה בעמידה ומקדש את שתי ידיו ושתי רגליו כאחת.'],
  },
  avodah_birchas_kohanim: {
    summary: 'שני כהנים עומדים על מעלות האולם ופניהם מזרחה, וידיהם נשואות מעל ראשיהם.',
    notes: ['נוסח הברכה שנמסרה לאהרן ולבניו.', 'מקום הברכה על מעלות האולם וגובה נשיאת הידיים.', 'הבדלים בין הברכה במקדש לברכה במדינה.', 'ברכת המקדש לאחר תמיד של שחר ואופן נשיאת הכפיים.'],
    reconciliation: 'שני הכהנים מייצגים את ציבור המברכים. פישוק האצבעות והתנועות הקלות נועדו להמחשה.',
  },
  avodah_chatzotzros: {
    summary: 'לפני הלויים עומדים שני כהנים בחצוצרות כסף, זכר לאות הניתן בשעת ניסוך היין.',
    notes: ['מצוות התקיעה בחצוצרות על הקורבנות בידי הכהנים.', 'שני התוקעים, הניסוך, האות והשירה.', 'מניין התקיעות לתמיד של שחר ולתמיד של בין הערביים.', 'תקיעת הכהנים ושירת הלויים במועדים ובראשי חודשים.'],
    reconciliation: 'מקומם ליד הדוכן ופנייתם מערבה ממחישים את הקשר בין התוקעים למנגנים.',
  },
  avodah_guards: {
    summary: 'שני כהנים עומדים בכניסה המזרחית ושני לויים בצפון החצר החיצונה. עמידתם מזכירה את שמירת המקדש לכבוד הבית.',
    notes: ['שלושה מקומות שמירה לכהנים ועשרים ואחד ללויים.', 'משמרות הכהנים בלילה.', 'טעם השמירה, זמנה ועשרים וארבעה מקומותיה.', 'תפקיד השוערים מסור אף הוא ללויים.'],
    reconciliation: 'ארבע הדמויות הנראות ביום ממחישות את התפקידים. משמרות הלילה אינן מוצגות במלואן.',
  },
}

function citationsHe(id: string, citations: readonly TorahCitation[], notes: string[]): TorahCitation[] {
  if (citations.length !== notes.length) throw new Error('Citation count mismatch for ' + id)
  return citations.map(({ work, ref }, i) => {
    if (!Object.hasOwn(works, work)) throw new Error('Missing Hebrew work name for ' + work)
    return { work: works[work]!, ref: ref.replaceAll('a', ' ע״א').replaceAll('b', ' ע״ב'), note: notes[i]! }
  })
}

function detailHe(id: string, original: SourceSubDetail, text: DetailText) {
  if (!!original.dimension !== !!text.dimension) throw new Error('Detail dimension mismatch for ' + id)
  return { label: text.label, dimension: text.dimension, citations: citationsHe(id, original.citations, text.notes) }
}

export const SOURCE_ENTRIES_HE: Record<string, LocalizedSourceEntry> = Object.fromEntries(
  SOURCE_ENTRIES.map(({ id, titleHe, citations, subDetails, dimension, reconciliation }) => {
    const text = texts[id]
    if (!text || text.details?.length !== subDetails?.length || !!text.dimension !== !!dimension ||
        !!text.reconciliation !== !!reconciliation) throw new Error('Incomplete Hebrew source for ' + id)
    return [id, {
      title: titleHe,
      dimension: text.dimension,
      summary: text.summary,
      citations: citationsHe(id, citations, text.notes),
      subDetails: subDetails?.map((d, i) => detailHe(id, d, text.details![i]!)),
      reconciliation: text.reconciliation,
    }]
  }),
)

export function getLocalizedSource(id: string, lang: Lang): LocalizedSourceEntry {
  if (!Object.hasOwn(SOURCE_MAP, id)) throw new RangeError('Unknown source ' + id)
  if (lang === 'he') return SOURCE_ENTRIES_HE[id]!
  const { titleEn: title, dimension, summary, citations, subDetails, reconciliation } = SOURCE_MAP[id]!
  return { title, dimension, summary, citations, subDetails, reconciliation }
}

// The blueprint uses string IDs. Check its full key sets and all nested display
// strings at module initialization, before any card can render in the wrong language.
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
verifyHebrew(SOURCE_ENTRIES_HE, Object.keys(texts))
verifyHebrew(UI_STRINGS.he, Object.keys(UI_STRINGS.en))
