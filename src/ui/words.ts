/**
 * The words of the interface in each language. The opening screen speaks before the interface has loaded, so they have a
 * module of their own. `sourcesView.ts` re-exports `t` for the parts of the interface.
 */
import { UI_STRINGS, baseLang, getLoadedLocale } from '../data/i18n';
import type { BaseLang, Lang } from '../data/i18n';

/** Words for the controls that src/data/i18n.ts does not have: [English, Hebrew]. */
const MORE_WORDS: Readonly<Record<string, readonly [string, string]>> = {
  compareShittos: ['Compare Two Shittos', 'השוואת שתי שיטות'],
  itemShittosTitle: ['Shittos on This Detail', 'שיטות בפרט זה'],
  itemShittosMore: ['Show {0} more shittos on this detail', 'הצגת עוד {0} שיטות בפרט זה'],
  itemShittosCompare: ['Compare', 'השוואה'],
  tourYouAreHere: ['You are here', 'מיקומך כעת'],
  tourNearbyStop: ['Nearest stop', 'תחנה קרובה'],
  tourFacing: ['Facing {0}', 'פונה {0}'],
  tourModeWalking: ['Walking', 'הליכה'],
  tourModeAerial: ['Overview', 'מבט־על'],
  tourModeFilm: ['Cinematic', 'סיור קולנועי'],
  langEn: ['EN', 'אנגלית'],
  tabPlay: ['Play', 'מסלולים'], tabPlayHint: ['Interactive playthroughs and live 3D Tanach & Gemara stories', 'מסלולי חוויה אינטראקטיביים וצפייה בסיפורי תנ״ך וגמרא בתלת־ממד'],
  playPanelIntro: [
    'Walk in 1st-Person or Overhead view (or switch to guided Story mode) — choose any applicable era, wear period/halachic dress, talk with Kohanim, Leviim & pilgrims for directions, play hands-on mini-games, or watch live 3D stories from Tanach & Gemara.',
    'צעד בגוף ראשון או במבט על (או עבור למצב סיפור מונחה) — בחר כל תקופה מתאימה, לבש בגדים הלכתיים או תואמי־תקופה, שוחח עם כהנים, לוויים ועולי רגל להכוונה, התנסה במשימות אינטראקטיביות או צפה בסיפורי תנ״ך וגמרא בתלת־ממד.',
  ],
  storiesSectionTitle: ['Watch Stories from Tanach & Gemara', 'צפייה בסיפורי תנ״ך וגמרא'],
  storiesSectionIntro: [
    'Sit back and watch classic Sanctuary stories unfold live across the 3D eras with animated camera glides and primary citations.',
    'צפה בסיפורי תנ״ך וגמרא מתעוררים לחיים בתלת־ממד על פני התקופות השונות בליווי מקורות.',
  ],
  tabTour: ['Tour', 'סיור'], tabSources: ['Sources', 'מקורות'], tabShittos: ['Shittos', 'שיטות'],
  tabAvodah: ['Avodah', 'עבודה'],
  guide: ['Guide', 'מדריך'], guideLabel: ['Guide to the Beis HaMikdash', 'מדריך בית המקדש'],
  shittosTabHint: ['Compare opinions live in the model', 'השוואת השיטות בדגם'],
  avodahTabHint: ['Yom Kippur and the daily Tamid, stage by stage', 'יום הכיפורים וקרבן התמיד, שלב אחר שלב'],
  walk: ['Walk', 'הליכה'], walkHint: ['Walk at eye level, 1.65 m (F)', 'הליכה בגובה העיניים, 1.65 מ׳ (כ)'],
  exitWalk: ['Exit Walk', 'יציאה מהליכה'],
  chazonIshBadge: ['57.6 cm', 'חזון איש · 57.6 ס״מ'],
  ravMosheBadge: ['Rav Moshe · 54 cm', 'הגר״מ · 54 ס״מ'],
  sourcesRavMosheNote: [
    'Inline prose dimensions reflect the 48 cm amah; live 3D, Measure Tool, Sanctuary Cutaway & Keilim Studio use 54 cm (Rav Moshe Feinstein). Archaeological measurements are unchanged.',
    'מידות במלל המקורות הן לפי אמה של 48 ס״מ; הדגם התלת־ממדי, סרגל המדידה, חתך ההיכל וסטודיו הכלים מציגים 54 ס״מ (הגר״מ פיינשטיין). מידות ארכיאולוגיות אינן משתנות.',
  ],
  walkHelp: ['Walking at eye level · W A S D or arrows to walk · drag to look · Shift faster · F to fly',
    'הליכה בגובה העיניים · חצים או המקשים ׳ ש ד ג להליכה · גררו כדי להביט סביב · מקש ההיסט להאצה · כ לריחוף'],
  movePad: ['Move', 'תנועה'],
  more: ['More controls', 'פקדים נוספים'],
  menu: ['Menu', 'תפריט'],
  hideUi: ['Hide the interface', 'הסתרת הממשק'], showUi: ['Show the interface', 'הצגת הממשק'],
  expandPanel: ['Enlarge the panel', 'הגדלת החלונית'], shrinkPanel: ['Shrink the panel', 'הקטנת החלונית'],
  quality: ['Graphics quality', 'איכות התצוגה'],
  ultra_low: ['Ultra Low (Fast · No People)', 'קל במיוחד (מהיר · ללא דמויות)'],
  low: ['Low', 'נמוכה'], medium: ['Medium', 'בינונית'], high: ['High', 'גבוהה'], ultra: ['Ultra', 'עילית'],
  soundOn: ['Sound On', 'שמע פעיל'], soundOff: ['Sound Off', 'שמע כבוי'],
  soundFailed: ['Sound is not available here', 'השמע אינו זמין במכשיר זה'],
  share: ['Share Link', 'שיתוף קישור'], copied: ['Link copied', 'הקישור הועתק'],
  copyFailed: ['The link could not be copied. It is now in the address bar.', 'לא ניתן להעתיק את הקישור. הוא מופיע בשורת הכתובת.'],
  viewIn3d: ['View in 3D', 'הצגה בתלת־ממד'],
  certaintyKey: ['How certain is it?', 'מידת הוודאות'],
  erasNote: ['Choose an era to explore it in 3D. Every sanctuary is built to the same scale in its own historical setting — Sinai for the Mishkan, the hills of Ephraim for Shiloh, and Har HaBayis for the four Jerusalem Temples. Switching eras keeps your room when viewing inside.',
    'בחרו תקופה לצפייה בתלת־ממד. כל משכן ומקדש בנויים באותו קנה מידה ובסביבתם ההיסטורית — מדבר סיני למשכן, הרי אפרים לשילה והר הבית לארבע תקופות המקדש בירושלים. מעבר בין תקופות שומר על מיקומכם בתוך המבנה.'],
  highlights: ['Highlights', 'עיקרי התקופה'],
  measures: ['Measures and layout', 'מידות ומבנה'],
  footprint: ['Footprint', 'שטח'], sanctuarySize: ['Sanctuary', 'המבנה'], altarSize: ['Altar', 'המזבח'],
  laver: ['Laver', 'הכיור'], aronStatus: ['Aron', 'הארון'], courtyardLayout: ['Courts', 'החצרות'],
  comparison: ['Side-by-Side Comparison', 'השוואה בין התקופות'], topic: ['Topic', 'נושא'],
  loadingComparison: ['Loading the comparison…', 'ההשוואה נטענת…'],
  loadingSources: ['Loading full Torah sources…', 'טוען את המקורות המלאים…'],
  loadingShittos: ['Loading the Shittos…', 'השיטות נטענות…'],
  widen: ['Widen', 'הרחבה'], narrow: ['Narrow', 'צמצום'],
  avodahNote: ['Each sequence moves the camera, the light, the garments and the Kohen Gadol from stage to stage.',
    'בכל שלב משתנים המבט, התאורה, הבגדים ומקומו של הכהן הגדול.'],
  autoPlay: ['Play automatically', 'מעבר אוטומטי'], autoPause: ['Pause', 'השהיה'],
  prevStage: ['Previous stage', 'השלב הקודם'], nextStage: ['Next stage', 'השלב הבא'],
  openSources: ['Sources of this stage', 'מקורות לשלב זה'],
  feedback: ['Feedback', 'משוב'],
  feedbackHint: ['Feedback, issues & suggestions', 'משוב, תקלות והצעות'],
  eraFilter: ['Sources by era', 'מקורות לפי תקופה'],
  scopeCurrent: ['Current Era', 'התקופה הנוכחית'], scopeAll: ['All {0}', 'כל {0} המקורות'],
  backToAllTorah: ['Back to All Torah', 'חזרה לכל מקורות התורה'],
  sourcesTabHint: ['{0} Torah sources + {1} Archaeological Context', '{0} מקורות תורה וחז״ל ועוד {1} ממצאים ארכיאולוגיים'],
  // The number of all the sources stands on the pill of `scopeAll`, so this line gives only those in the list.
  sourceCount: ['Sources shown: {0}', 'מקורות ברשימה: {0}'],
  eraMishkan: ['Mishkan', 'המשכן'], eraShiloh: ['Shiloh', 'שילה'], eraGivon: ['Givon', 'גבעון'], eraRishon: ['Bayis Rishon', 'בית ראשון'],
  eraOleiBavel: ['Olei Bavel', 'עולי בבל'], eraSheni: ['Bayis Sheni', 'בית שני'], eraShlishi: ['Bayis Shlishi', 'בית שלישי'],
  inTheseEras: ['Shown in: {0}', 'מוצג ב: {0}'],
  reportDetail: ['Report an issue or suggestion for this detail', 'דיווח על טעות או הצעה לפרט זה'],
  todayQuickHint: ['Overlay today’s Temple Mount retaining walls & landmarks over the Sanctuary', 'הצגת שכבת הר הבית כיום, הכותל והמצודה מעל המקדש'],
  audioMixerLabel: ['Audio levels', 'עוצמות שמע'],
  audioAmbient: ['Ambient', 'אווירה'],
  audioMusic: ['Music & Choir', 'שירה וכלי נגינה'],
  audioSfx: ['Steps & Foley', 'צעדים וצלילים'],
  audioUi: ['Studio & UI', 'סטודיו וממשק'],
  audioHrtf: ['3D Headphones', 'אוזניות תלת־ממד'],
  exportHint: ['Download 3D model (.glb) — licensed under GNU GPL v3.0', 'הורדת דגם תלת־ממד תחת רישיון ציבורי כללי גנו גירסה 3'],
  gplLicense: ['Licensed under GNU GPL v3.0', 'מופץ תחת רישיון ציבורי כללי גנו גירסה 3'],
  gplLicenseShort: ['GNU GPL v3.0 License', 'רישיון ציבורי כללי גנו גירסה 3'],
  termsOfService: ['Terms of Service', 'תנאי שימוש'],
  privacyPolicy: ['Privacy Policy', 'מדיניות פרטיות'],
  relatedProjectPrompt: ['Enjoying this? You might enjoy', 'נהנים מהסיור? אולי תאהבו גם את'],
  relatedProjectName: ['Nightfall in Yericho', 'לילה ביריחו'],
};

const WORDS: Readonly<Record<BaseLang, Readonly<Record<string, string>>>> = {
  en: { ...UI_STRINGS.en, ...Object.fromEntries(Object.entries(MORE_WORDS).map(([key, pair]) => [key, pair[0]])) },
  he: { ...UI_STRINGS.he, ...Object.fromEntries(Object.entries(MORE_WORDS).map(([key, pair]) => [key, pair[1]])) },
};
for (const [key, [, hebrew]] of Object.entries(MORE_WORDS)) {
  if (/\p{Script=Latin}/u.test(hebrew)) throw new Error(`Latin letters in the Hebrew text of "${key}"`);
}

/** A word or sentence of the interface. `{0}` and `{1}` take the values. An unknown key is a mistake in the code. */
export function t(lang: Lang, key: string, ...values: readonly (string | number)[]): string {
  const text = getLoadedLocale(lang)?.messages[key] ?? WORDS[baseLang(lang)][key];
  if (text === undefined) throw new Error(`No interface text "${key}"`);
  return values.reduce<string>((out, value, i) => out.replace(`{${i}}`, String(value)), text);
}
