/**
 * Five more vessels for the Keilim Studio: the Magrefah, the thirteen Shofaros, the Kalpi with its lots, the
 * lampstands of Simchas Beis HaSho'evah and the sacred measures.
 *
 * The module stands on its own. `keilimInspector.ts` hands `buildExtraServiceVessel` its two callbacks and adds the
 * returned `root` to the studio pivot. Each registered object is a group named `kli-part-<id>` at the origin of the
 * vessel, in metres. Its child `kli-solids` holds the solid meshes, batched by material. Flames hang beside the
 * solids, so that the material isolation of the studio leaves their shaders alone.
 *
 * Zero PointLights. Every `he` string is pure Hebrew.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AMAH, type Vec3 } from '../data/dimensions';
import type { MaterialLibrary } from '../materials/textures';
import { createMenorahFlame, seededRandom, type AnimatedEffect } from '../materials/shaders';
import type { InspectableKliMeta, KliPartInfo } from './keilimInspector';
import { around, at, box, chasedGold, frame, mesh, oval, ring, rod, tone, tube, turned } from './sacredVessels';

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export const EXTRA_SERVICE_KEILIM_IDS = [
  'magrefah',
  'thirteen_shofaros',
  'kalpi_goralos',
  'shohevah_lampstands',
  'sacred_measures',
  'shemen_hamishchah',
] as const;

export type ExtraServiceKliId = (typeof EXTRA_SERVICE_KEILIM_IDS)[number];

/** The card of a vessel, in the shape that the studio uses for its own. */
export type ExtraServiceKliMeta = Omit<InspectableKliMeta, 'id'> & { readonly id: ExtraServiceKliId };

export const EXTRA_SERVICE_KEILIM_META: Record<ExtraServiceKliId, ExtraServiceKliMeta> = {
  magrefah: {
    id: 'magrefah',
    sourceId: 'magrefah',
    title: { en: 'Magrefah · Ten-Pipe Temple Signal', he: 'המגרפה' },
    shortTitle: { en: 'Magrefah', he: 'המגרפה' },
    subtitle: {
      en: 'Ten pipes with ten openings each, for a hundred kinds of song',
      he: 'עשרה קנים ובכל קנה עשרה נקבים, מאה מיני זמר',
    },
    measure: {
      en: '1 amah wide · 1 amah high · 48 × 48 cm (studio scale 2:1)',
      he: 'אמה על אמה · 48 × 48 ס״מ (מוגדל בתצוגה פי 2)',
    },
    summary: {
      en: 'A Kohen threw the Magrefah down between the Ulam and the altar, and no one in Yerushalayim could hear his friend over the sound (Tamid 5:6). It was heard as far as Yericho (Tamid 3:8). Shmuel taught that it had ten openings, each giving ten kinds of song. The inner works shown here are a reconstruction.',
      he: 'כהן היה זורק את המגרפה בין האולם ולמזבח, ואין אדם שומע קול חברו בירושלים מקולה (תמיד ה׳, ו׳). ביריחו היו שומעים את קולה (תמיד ג׳, ח׳). לדברי שמואל היו בה עשרה נקבים, וכל אחד מוציא עשרה מיני זמר. המבנה הפנימי בדגם משוחזר.',
    },
    citation: {
      en: 'Tamid 3:8, 5:6 · Arachin 10b–11a · Rashi there',
      he: 'תמיד ג׳, ח׳; ה׳, ו׳ · ערכין י׳ ע״ב–י״א ע״א · רש״י שם',
    },
  },
  thirteen_shofaros: {
    id: 'thirteen_shofaros',
    sourceId: 'har_thirteen_shofaros',
    title: { en: 'Thirteen Shofaros · Treasury Chests', he: 'שלושה עשר שופרות' },
    shortTitle: { en: 'Thirteen Shofaros', he: 'י״ג שופרות' },
    subtitle: {
      en: 'Curved collection chests, narrow above and wide below',
      he: 'תיבות עקומות כמין שופר, צרות מלמעלה ורחבות מלמטה',
    },
    measure: {
      en: '13 chests · each about 2¼ amos high in the model · 1.1 m',
      he: 'שלוש עשרה תיבות · גובה כל תיבה בדגם כ־2¼ אמות · 1.1 מ׳',
    },
    summary: {
      en: 'Thirteen chests shaped like a shofar stood in the Mikdash, each marked with its purpose. Coins dropped in easily through the narrow mouth and could not easily be taken out. This one is marked Taklin Chadatin and holds the half-shekalim of the current year.',
      he: 'שלוש עשרה תיבות כמין שופר עמדו במקדש, ועל כל אחת כתוב ייעודה. המטבעות נכנסו בקלות דרך הפה הצר ולא היה אפשר לקחתן בנחת. על תיבה זו כתוב תקלין חדתין ובה מחציות השקל של השנה.',
    },
    citation: {
      en: 'Shekalim 6:1, 6:5 · Yerushalmi Shekalim 6:1 · Rambam, Shekalim 2:1–3',
      he: 'שקלים ו׳, א׳, ה׳ · ירושלמי שקלים ו׳, א׳ · רמב״ם הלכות שקלים ב׳, א׳–ג׳',
    },
  },
  kalpi_goralos: {
    id: 'kalpi_goralos',
    sourceId: 'kalpi_goralos',
    title: { en: 'Kalpi & the Yom Kippur Goralos', he: 'הקלפי ושני הגורלות' },
    shortTitle: { en: 'Kalpi & Goralos', he: 'הקלפי והגורלות' },
    subtitle: {
      en: 'A wooden urn for two hands, with the golden lots of Ben Gamla',
      he: 'קלפי של עץ לשתי ידיים ובה גורלות הזהב של בן גמלא',
    },
    measure: {
      en: 'Opening about 2 tefachim across · urn about 30 cm high (studio scale 3:1)',
      he: 'רוחב הפתח כ־2 טפחים · גובה הקלפי כ־30 ס״מ (מוגדל בתצוגה פי 3)',
    },
    summary: {
      en: 'The Kohen Gadol stirred the Kalpi and brought up one lot in each hand. The lots were of boxwood until Ben Gamla made them of gold (Yoma 3:9). The Kalpi itself stayed a plain wooden vessel, because the Torah spares the money of Yisrael, and it held only two hands so that he could not choose a lot by touch (Yoma 39a).',
      he: 'הכהן הגדול טרף בקלפי והעלה גורל בכל יד. הגורלות היו של אשכרוע עד שעשאם בן גמלא של זהב (יומא ג׳, ט׳). הקלפי עצמה הייתה של עץ ושל חול, שהתורה חסה על ממונם של ישראל, ולא החזיקה אלא שתי ידיים כדי שלא יתכוון וייטול (יומא ל״ט ע״א).',
    },
    citation: {
      en: 'Vayikra 16:7–10 · Yoma 3:9, 4:1–2, 37a, 39a · Rambam, Avodas Yom HaKippurim 3:1–3',
      he: 'ויקרא ט״ז, ז׳–י׳ · יומא ג׳, ט׳; ד׳, א׳–ב׳; ל״ז ע״א; ל״ט ע״א · רמב״ם עבודת יום הכיפורים ג׳, א׳–ג׳',
    },
  },
  shohevah_lampstands: {
    id: 'shohevah_lampstands',
    sourceId: 'shohevah_lampstands',
    title: { en: 'Golden Lampstands of Simchas Beis HaSho’evah', he: 'מנורות שמחת בית השואבה' },
    shortTitle: { en: 'Sho’evah Lampstands', he: 'מנורות השואבה' },
    subtitle: {
      en: 'Fifty amos of gold with four ladders, four bowls and 120 log of oil',
      he: 'חמישים אמה של זהב, ארבעה סולמות, ארבעה ספלים ומאה ועשרים לוג שמן',
    },
    measure: {
      en: '50 amos high · 24 m (studio scale 1:10)',
      he: 'גובה 50 אמה · 24 מ׳ (מוקטן בתצוגה פי 10)',
    },
    summary: {
      en: 'On the nights of Sukkos young Kohanim climbed the ladders with jugs of thirty log and filled the four golden bowls. Worn trousers and sashes of the Kohanim became the wicks, and every courtyard in Yerushalayim was lit by them. The bowls and the jug are enlarged here so that they can be seen.',
      he: 'בלילות חג הסוכות עלו פרחי כהונה בסולמות ובידיהם כדים של שלושים לוג ומילאו את ארבעת ספלי הזהב. מבלאי מכנסי הכהנים והמייניהם נעשו הפתילות, ולא הייתה חצר בירושלים שאינה מאירה. הספלים והכד הוגדלו בדגם כדי שייראו.',
    },
    citation: {
      en: 'Sukkah 5:2–3, 52b–53a',
      he: 'סוכה ה׳, ב׳–ג׳; נ״ב ע״ב–נ״ג ע״א',
    },
  },
  sacred_measures: {
    id: 'sacred_measures',
    sourceId: 'sacred_measures',
    title: { en: 'Sacred Measures · Issaron, Log & Hin', he: 'כלי המידות · עשרון, לוג והין' },
    shortTitle: { en: 'Sacred Measures', he: 'כלי המידות' },
    subtitle: {
      en: 'Two dry and seven separate liquid measures (Tanna Kamma & Rambam)',
      he: 'שתי מידות יבש ושבע מידות לח נפרדות (תנא קמא והרמב״ם)',
    },
    measure: {
      en: 'Hin 12 log · 4.15 L · Issaron 2.49 L (studio scale 2:1)',
      he: 'ההין 12 לוג · 4.15 ליטר · העשרון 2.49 ליטר (מוגדל בתצוגה פי 2)',
    },
    summary: {
      en: 'The Issaron and half Issaron measured flour, and seven separate unmarked liquid vessels from the Hin to the Revi’is measured wine, oil and water, following the Tanna Kamma and Rambam (Klei HaMikdash 1:16–19). Rabbi Elazar bar Tzadok holds an alternative view of marks inside a single Hin instead of separate fractional vessels; the two views are not blended. All volumes are in true proportion.',
      he: 'בעשרון ובחצי העשרון מדדו סולת, ובשבע מידות לח נפרדות ללא שנתות מן ההין ועד הרביעית מדדו יין, שמן ומים, כדעת תנא קמא והרמב״ם (כלי המקדש א׳, ט״ז–י״ט). רבי אלעזר בר צדוק חולק וסובר ששנתות היו בהין אחד במקום כלים נפרדים לחלקי ההין, ושתי הדעות אינן מעורבות בדגם. כל הנפחים ביחס מדויק זה לזה.',
    },
    citation: {
      en: 'Menachos 9:1–3 · Bamidbar 15:4–10 · Rambam, Klei HaMikdash 1:16–19',
      he: 'מנחות ט׳, א׳–ג׳ · במדבר ט״ו, ד׳–י׳ · רמב״ם כלי המקדש א׳, ט״ז–י״ט',
    },
  },
  shemen_hamishchah: {
    id: 'shemen_hamishchah',
    sourceId: 'shemen_hamishchah',
    title: { en: 'Shemen HaMishchah · Sacred Anointing Oil', he: 'שמן המשחה וצלוחית המשחה' },
    shortTitle: { en: 'Anointing Oil', he: 'שמן המשחה' },
    subtitle: {
      en: 'Four measured spices, one Hin of olive oil, cauldron & golden flask',
      he: 'ארבעה סממנים שקולים, הין שמן זית, יורה וצלוחית זהב',
    },
    measure: {
      en: '500 Mor · 500 Kinamon · 250 Kaneh Bosem · 500 Kiddah · 1 Hin oil',
      he: '500 מור · 500 קינמון · 250 קנה בושם · 500 קידה · הין שמן זית',
    },
    summary: {
      en: 'Made once by Moshe Rabbeinu in the wilderness and concealed beside the Ark by King Yoshiyahu, the sacred anointing oil combined four exact spice measures steeped in water with one Hin (12 log) of pure olive oil. The Kohen Gadol was anointed with a Chi-shaped mark on the forehead and between the eyebrows; a Davidic king was anointed in a crown-circle upon the head beside a spring.',
      he: 'נעשה פעם אחת בידי משה רבנו במדבר ונגנז עם הארון בימי יאשיהו המלך. ארבעת הסממנים נשלקו במים ועליהם יצק הין שלם (12 לוג) של שמן זית טהור. כהן גדול נמשח בצורת האות כף יוונית בין ריסי עיניו ועל ראשו, ומלך מבית דוד נמשח כמין נזר על ראשו על יד המעיין.',
    },
    citation: {
      en: 'Shemos 30:22–33 · Kerisos 5a–b · Horayos 12a · Rambam, Klei HaMikdash 1:1–11',
      he: 'שמות ל׳, כ״ב–ל״ג · כריתות ה׳ ע״א–ע״ב · הוריות י״ב ע״א · רמב״ם כלי המקדש א׳, א׳–י״א',
    },
  },
};

/** The parts of each vessel in the order of the studio list. */
export const EXTRA_SERVICE_PARTS: Readonly<Record<ExtraServiceKliId, readonly KliPartInfo[]>> = {
  magrefah: [
    {
      id: 'magrefah_handle',
      name: { en: 'Wooden Handle', he: 'קת העץ' },
      measure: { en: 'About 1¼ amos in the model', he: 'בדגם כ־1¼ אמות' },
      detail: {
        en: 'The Baraisa describes the Magrefah as an amah across and an amah high, with a handle coming out of it. Rashi likens the Magrefah to a spoon. The wood and the length are choices of the model.',
        he: 'בברייתא שנינו שהמגרפה אמה וגבוהה אמה וקתה יוצאת ממנה. רש״י מדמה אותה לכף. העץ ואורך הקת הם בחירות הדגם.',
      },
      citation: { en: 'Arachin 11a · Rashi, 10b', he: 'ערכין י״א ע״א · רש״י י׳ ע״ב' },
      explodeOffset: [0.42, 0.08, 0],
    },
    {
      id: 'magrefah_windchest',
      name: { en: 'Resonator Wind-Chest', he: 'תיבת התהודה' },
      measure: { en: '1 amah wide · 48 cm', he: 'רוחב אמה · 48 ס״מ' },
      detail: {
        en: 'A hollow bronze body carries the ten pipes. Rashi explains that a pipe stood in each of the ten openings. The sources do not describe the chest itself, so its form, decorative studs, and end rosette are a reconstruction.',
        he: 'גוף נחושת חלול נושא את עשרת הקנים. רש״י מפרש שבכל אחד מעשרת הנקבים היה קנה. צורת התיבה לא פורשה במקורות, וצורתה, המסמרים המעוטרים והשושנה שבקצה משוחזרים להמחשה.',
      },
      citation: { en: 'Arachin 10b–11a · Rashi there', he: 'ערכין י׳ ע״ב–י״א ע״א · רש״י שם' },
      explodeOffset: [0, 0, 0],
      xrayShell: true,
    },
    {
      id: 'magrefah_airways',
      name: { en: 'Internal Baffle & Airways', he: 'מחיצות ותעלות האוויר' },
      measure: { en: '10 separate air chambers', he: '10 תאי אוויר נפרדים' },
      detail: {
        en: 'Cedar partitions divide the chest into ten chambers, one under each pipe, and a thin bronze tongue closes each one. This is a suggestion of how one blow could sound every pipe. It has no explicit source.',
        he: 'מחיצות ארז מחלקות את התיבה לעשרה תאים, תא תחת כל קנה, ולשונית נחושת דקה בכל תא. זו הצעה כיצד מכה אחת משמיעה את כל הקנים, ואין לה מקור מפורש.',
      },
      citation: { en: 'Reconstruction after Arachin 11a', he: 'שחזור על פי ערכין י״א ע״א' },
      explodeOffset: [0, 0.02, 0.56],
    },
    {
      id: 'magrefah_pipes',
      name: { en: 'Ten Graduated Bronze Pipes', he: 'עשרת קני הנחושת' },
      measure: { en: '10 pipes × 10 openings = 100 kinds of song', he: '10 קנים, 10 נקבים בכל קנה, 100 מיני זמר' },
      detail: {
        en: 'Rashi explains that every pipe had ten openings and each opening gave its own kind of song, a hundred in all. The Baraisa speaks of a thousand, and Rav Nachman bar Yitzchak calls that number an exaggeration. The graduated pipe lengths, collars, and base studs are a reconstruction.',
        he: 'רש״י מפרש שבכל קנה היו עשרה נקבים ובכל נקב מין זמר, ונמצאת כולה מוציאה מאה מיני זמר. בברייתא שנינו אלף, ורב נחמן בר יצחק אומר שמניין זה הוא גוזמא. אורכי הקנים המדורגים, הטבעות והמסמרים בבסיסם משוחזרים להמחשה.',
      },
      citation: { en: 'Arachin 11a · Rashi there · Tamid 3:8', he: 'ערכין י״א ע״א · רש״י שם · תמיד ג׳, ח׳' },
      explodeOffset: [0, 0.46, 0],
    },
  ],
  thirteen_shofaros: [
    {
      id: 'shofar_horn',
      name: { en: 'Curved Narrow-Neck Horn', he: 'גוף השופר העקום' },
      measure: { en: 'Mouth about 8 cm · base about 40 cm wide', he: 'רוחב הפה כ־8 ס״מ · רוחב התחתית כ־40 ס״מ' },
      detail: {
        en: 'The Yerushalmi teaches that the chests were curved, narrow above and wide below because of cheats. The Rambam explains that money could be dropped in but not easily taken out. The sources describe their curved, narrow-necked shape and dedicated treasury designations (Shekalim 6:1, 5; Rambam, Shekalim 2:1–4) without specifying their material or ornament; the bronze horn, gold bands, and decorative foliage are illustrative.',
        he: 'בירושלמי שנינו שהשופרות היו עקומות, צרות מלמעלן ורחבות מלמטן מפני הרמאין. הרמב״ם מסביר שכך ישליכו לתוכן ולא יהיה אפשר לקחת מהן בנחת. המקורות מתארים את צורתם העקומה וצרת הפה ואת ייעודי התרומה של כל שופר (שקלים ו׳, א׳, ה׳; רמב״ם שקלים ב׳, א׳–ד׳) בלי לפרש את חומרם או עיטוריהם; הנחושת, פסי הזהב ועיטורי העלים להמחשה.',
      },
      citation: { en: 'Yerushalmi Shekalim 6:1 · Rambam, Shekalim 2:1', he: 'ירושלמי שקלים ו׳, א׳ · רמב״ם שקלים ב׳, א׳' },
      explodeOffset: [0, 0.74, 0],
      xrayShell: true,
    },
    {
      id: 'shofar_baffle',
      name: { en: 'Anti-Tampering Inner Collar', he: 'צווארון פנימי נגד נטילה' },
      measure: { en: 'Opening about 4 cm', he: 'רוחב הפתח כ־4 ס״מ' },
      detail: {
        en: 'An inner funnel narrows the neck once more, so that a coin slides down but a hand cannot follow. The sources describe only the narrow curved form. This extra collar is a suggestion of the model.',
        he: 'משפך פנימי מצר את הצוואר פעם נוספת, כך שהמטבע מחליק פנימה והיד אינה יכולה לבוא אחריו. במקורות מפורשת רק הצורה העקומה והצרה. הצווארון הוא הצעת הדגם.',
      },
      citation: { en: 'Reconstruction after Yerushalmi Shekalim 6:1', he: 'שחזור על פי ירושלמי שקלים ו׳, א׳' },
      explodeOffset: [0.46, 0.3, 0.3],
    },
    {
      id: 'shofar_coins',
      name: { en: 'Heap of Silver Half-Shekalim', he: 'ערימת מחציות השקל' },
      measure: { en: 'Coins enlarged for clarity', he: 'המטבעות מוגדלים להמחשה' },
      detail: {
        en: 'Every man gave a half-shekel each year for the communal offerings. The first chest took the shekalim of the current year and the second took those still owed from the year before. The coins are shown without an image.',
        he: 'כל איש נתן מחצית השקל בשנה לקורבנות הציבור. התיבה הראשונה לשקלי שנה זו, והשנייה לשקלי השנה שעברה. המטבעות מוצגים בלי דמות.',
      },
      citation: { en: 'Shemos 30:13 · Shekalim 6:5 · Rambam, Shekalim 2:2', he: 'שמות ל׳, י״ג · שקלים ו׳, ה׳ · רמב״ם שקלים ב׳, ב׳' },
      explodeOffset: [0, 0.2, 0],
    },
    {
      id: 'shofar_plaque',
      name: { en: 'Inscribed Plaque · Taklin Chadatin', he: 'לוח הכתובת · תקלין חדתין' },
      measure: { en: 'New shekalim', he: 'שקלי השנה' },
      detail: {
        en: 'The chests were marked New Shekalim, Old Shekalim, Bird Offerings, Young Doves for an Olah, Wood, Frankincense and Gold for the Kapores. Six more were for voluntary gifts. The riveted metal plaque frame shown here is a reconstruction.',
        he: 'על השופרות היה כתוב תקלין חדתין, תקלין עתיקין, קינין, גוזלי עולה, עצים, לבונה וזהב לכפורת. שישה נוספים היו לנדבה. מסגרת הלוח המתכתית והמסמרים המוצגים כאן הם שחזור להמחשה.',
      },
      citation: { en: 'Shekalim 6:5 · Rambam, Shekalim 2:3', he: 'שקלים ו׳, ה׳ · רמב״ם שקלים ב׳, ג׳' },
      explodeOffset: [0, 0.04, 0.5],
    },
    {
      id: 'shofar_base',
      name: { en: 'Sealed Vault Base', he: 'הבסיס הסגור' },
      measure: { en: 'About 1 amah square · 50 cm', he: 'כאמה על אמה · 50 ס״מ' },
      detail: {
        en: 'A cedar chest with bronze straps closes the wide end of the horn. The Rambam writes that the shekalim were gathered in one of the chambers of the Mikdash. The straps and the lock are details of the model.',
        he: 'תיבת ארז מחושקת נחושת סוגרת את הקצה הרחב. הרמב״ם כותב שהשקלים התקבצו באחת מלשכות המקדש. החישוקים והמנעול הם פרטי הדגם.',
      },
      citation: { en: 'Rambam, Shekalim 2:1–4', he: 'רמב״ם שקלים ב׳, א׳–ד׳' },
      explodeOffset: [0, 0, 0],
    },
    {
      id: 'shofar_row',
      name: { en: 'The Other Twelve Chests', he: 'שנים עשר השופרות האחרים' },
      measure: { en: 'Shown at about one third of the size', he: 'מוצגים בכשליש הגודל' },
      detail: {
        en: 'A small row completes the number of thirteen. The order in which the chests stood is not recorded.',
        he: 'שורה מוקטנת משלימה את המניין לשלושה עשר. סדר עמידתם של השופרות לא נמסר.',
      },
      citation: { en: 'Shekalim 6:1, 6:5', he: 'שקלים ו׳, א׳, ה׳' },
      explodeOffset: [0, 0, -0.62],
    },
  ],
  kalpi_goralos: [
    {
      id: 'kalpi_urn',
      name: { en: 'Outer Wooden Kalpi', he: 'הקלפי של עץ' },
      measure: { en: 'About 30 cm high in the model', he: 'בדגם גובה כ־30 ס״מ' },
      detail: {
        en: 'Rava teaches that the Kalpi was of wood and was not sacred. Sacred vessels are not made of wood, and the Gemara explains that silver or gold was not used because the Torah spares the money of Yisrael. The turned form and carved bands are choices of the model.',
        he: 'אמר רבא שהקלפי הייתה של עץ ושל חול. כלי שרת אינם נעשים מעץ, ולא עשאוה של כסף או של זהב מפני שהתורה חסה על ממונם של ישראל. הצורה החרוטה ופסי העיטור הם בחירות הדגם.',
      },
      citation: { en: 'Yoma 39a · Rambam, Avodas Yom HaKippurim 3:1', he: 'יומא ל״ט ע״א · רמב״ם עבודת יום הכיפורים ג׳, א׳' },
      explodeOffset: [-0.805, 0, -0.10],
      xrayShell: true,
    },
    {
      id: 'kalpi_chamber',
      name: { en: 'Smooth Inner Chamber', he: 'התא הפנימי החלק' },
      measure: { en: 'Room for two hands', he: 'מחזיק שתי ידיים' },
      detail: {
        en: 'The lots are stirred here before they are drawn. The size matters, because in a narrow space he cannot feel the writing and choose the lot for Hashem with his right hand. The separate lining is a choice of the model.',
        he: 'כאן טורפים את הגורלות לפני העלאתם. המידה הצרה נחוצה, שלא ימשש את הכתב ויתכוון להעלות את של השם בימינו. הציפוי הנפרד הוא בחירת הדגם.',
      },
      citation: { en: 'Yoma 4:1, 39a', he: 'יומא ד׳, א׳; ל״ט ע״א' },
      explodeOffset: [0, 0, 0],
      xrayShell: true,
    },
    {
      id: 'kalpi_collar',
      name: { en: 'Calibrated Throat Collar', he: 'צוואר הפתח המדוד' },
      measure: { en: 'About 2 × 1⅓ tefachim · 16 × 11 cm', he: 'כ־2 × 1⅓ טפחים · 16 × 11 ס״מ' },
      detail: {
        en: 'The opening fits two hands side by side and no more. The Kohen Gadol put in both hands at once and raised one lot in each. Like the urn, the Kalpi was unsanctified wood; the turned rim molding and guide marks are illustrative.',
        he: 'הפתח מחזיק שתי ידיים זו לצד זו ולא יותר. הכהן הגדול הכניס את שתי ידיו כאחת והעלה גורל בכל יד. כשאר הקלפי, העץ הוא של חול; עיצוב השפה וסימני הכיוון להמחשה.',
      },
      citation: { en: 'Yoma 39a · Rambam, Avodas Yom HaKippurim 3:1, 3:3', he: 'יומא ל״ט ע״א · רמב״ם עבודת יום הכיפורים ג׳, א׳, ג׳' },
      explodeOffset: [-0.72, 0.36, -0.1],
    },
    {
      id: 'golden_goralos',
      name: { en: 'Twin Golden Lots of Ben Gamla', he: 'שני גורלות הזהב של בן גמלא' },
      measure: { en: 'Two equal plates · about 7.5 × 4.8 cm', he: 'שני לוחות שווים · כ־7.5 × 4.8 ס״מ' },
      detail: {
        en: 'One is inscribed for Hashem and the other for Azazel. They must match in size and in material. Ben Gamla replaced the boxwood lots with gold and was praised for it. The Divine Name is abbreviated here; the plate dimensions and raised border lip are illustrative.',
        he: 'על האחד כתוב לשם ועל האחר לעזאזל. עליהם להיות שווים בגודל ובחומר. בן גמלא עשאם של זהב במקום אשכרוע והיו מזכירים אותו לשבח. השם נכתב כאן בקיצור; מידות הלוחות והשפה הבולטת להמחשה.',
      },
      citation: { en: 'Vayikra 16:8 · Yoma 3:9, 4:1, 37a', he: 'ויקרא ט״ז, ח׳ · יומא ג׳, ט׳; ד׳, א׳; ל״ז ע״א' },
      explodeOffset: [0, 0.82, 0],
    },
    {
      id: 'boxwood_goralos',
      name: { en: 'Earlier Boxwood Lots (Eshkero’a)', he: 'גורלות האשכרוע הראשונים' },
      measure: { en: 'The same size as the golden pair', he: 'במידת גורלות הזהב' },
      detail: {
        en: 'Before Ben Gamla the lots were of boxwood. The Gemara derives from the Torah that any material is valid, including olive wood, walnut and boxwood. The display cradle and border molding are illustrative.',
        he: 'לפני בן גמלא היו הגורלות של אשכרוע. הגמרא לומדת מן הכתוב שהם כשרים מכל דבר, ומרבה זית, אגוז ואשכרוע. מעמד התצוגה ומסגרת הלוח להמחשה.',
      },
      citation: { en: 'Yoma 3:9, 37a', he: 'יומא ג׳, ט׳; ל״ז ע״א' },
      explodeOffset: [0.42, 0, 0.12],
    },
    {
      id: 'crimson_wool',
      name: { en: 'Crimson Wool (Lashon shel Zehoris)', he: 'לשון של זהורית' },
      measure: { en: 'A strip of dyed wool', he: 'רצועת צמר צבוע' },
      detail: {
        en: 'After the draw he tied a tongue of crimson wool to the head of the goat that was sent away, and another marked the goat for slaughter at the place of its slaughter. It lies over a studio display rail beside the Kalpi here and was not a part of it.',
        he: 'לאחר ההגרלה קשר לשון של זהורית בראש השעיר המשתלח, ולנשחט כנגד בית שחיטתו. בדגם היא מונחת על מתלה תצוגה לצד הקלפי ואינה חלק ממנה.',
      },
      citation: { en: 'Yoma 4:2, 6:8', he: 'יומא ד׳, ב׳; ו׳, ח׳' },
      explodeOffset: [0.12, 0, 0.5],
    },
  ],
  shohevah_lampstands: [
    {
      id: 'shohevah_shaft',
      name: { en: 'Towering Golden Shaft', he: 'קנה הזהב הגבוה' },
      measure: { en: '50 amos · 24 m', he: '50 אמה · 24 מ׳' },
      detail: {
        en: 'The Gemara gives the height as fifty amos. The light reached every courtyard in Yerushalayim, and a woman could sort wheat by it. The base, the knops and the four arms are a reconstruction.',
        he: 'בגמרא שנינו שגובהה של מנורה חמישים אמה. אורה הגיע לכל חצר בירושלים, ואישה הייתה בוררת חיטים לאורה. הבסיס, הכפתורים וארבע הזרועות משוחזרים.',
      },
      citation: { en: 'Sukkah 5:2–3, 52b–53a', he: 'סוכה ה׳, ב׳–ג׳; נ״ב ע״ב–נ״ג ע״א' },
      explodeOffset: [0, 0, 0],
    },
    {
      id: 'shohevah_ladders',
      name: { en: 'Four Climbing Ladders', he: 'ארבעת הסולמות' },
      measure: { en: 'One for each bowl', he: 'סולם לכל ספל' },
      detail: {
        en: 'Each lampstand had four ladders. The Gemara praises the young Kohanim, who carried heavy jugs up steep ladders. The material of the ladders is not stated, and the model shows them in gold.',
        he: 'ארבעה סולמות היו לכל מנורה. הגמרא משבחת את פרחי הכהונה שנשאו כדים כבדים בסולמות זקופים. חומר הסולמות לא פורש, ובדגם הם של זהב.',
      },
      citation: { en: 'Sukkah 5:2, 52b', he: 'סוכה ה׳, ב׳; נ״ב ע״ב' },
      explodeOffset: [-0.92, 0, 0],
    },
    {
      id: 'shohevah_bowls',
      name: { en: 'Four Crowning Golden Bowls (Sefalim)', he: 'ארבעת ספלי הזהב' },
      measure: { en: '30 log each · about 10 L · 120 log in all', he: '30 לוג לכל ספל · כ־10 ליטר · 120 לוג בסך הכול' },
      detail: {
        en: 'Four golden bowls stood at the top of each lampstand. At true scale a bowl of thirty log would be hard to see here, so the model enlarges them. Their chased fluting and wick lips are illustrative.',
        he: 'ארבעה ספלים של זהב היו בראשה של כל מנורה. בקנה המידה של המנורה קשה לראות ספל של שלושים לוג, ולכן הוגדלו הספלים בדגם. החריצים והשפתיים לפתילות להמחשה.',
      },
      citation: { en: 'Sukkah 5:2, 52b', he: 'סוכה ה׳, ב׳; נ״ב ע״ב' },
      explodeOffset: [0, 0.3, 0],
      xrayShell: true,
    },
    {
      id: 'shohevah_oil_wicks',
      name: { en: 'Oil, Linen Wicks & Flames', he: 'השמן, הפתילות והלהבות' },
      measure: { en: '4 wicks · 120 log of oil', he: '4 פתילות · 120 לוג שמן' },
      detail: {
        en: 'The wicks were torn from worn trousers and sashes of the Kohanim, so that holy garments went on to serve the joy of the festival.',
        he: 'מבלאי מכנסי הכהנים ומהמייניהם היו מפקיעים פתילות ובהן היו מדליקים, וכך שימשו בגדי הקודש לשמחת החג.',
      },
      citation: { en: 'Sukkah 5:3 · Rambam, Klei HaMikdash 8:6', he: 'סוכה ה׳, ג׳ · רמב״ם כלי המקדש ח׳, ו׳' },
      explodeOffset: [0, 0.78, 0],
    },
    {
      id: 'shohevah_pitcher',
      name: { en: 'Thirty-Log Oil Jug', he: 'כד שמן של שלושים לוג' },
      measure: { en: '30 log · about 10 L (enlarged)', he: '30 לוג · כ־10 ליטר (מוגדל)' },
      detail: {
        en: 'The Gemara asks whether 120 log was the total or the content of each jug, and answers that each of the four young Kohanim carried thirty log. The gold of the jug is a choice of the model.',
        he: 'הגמרא שואלת אם מאה ועשרים לוג הם הסך הכול או שיעור כל כד, ומשיבה שכל אחד מארבעת הילדים נשא שלושים לוג. הזהב של הכד הוא בחירת הדגם.',
      },
      citation: { en: 'Sukkah 52b', he: 'סוכה נ״ב ע״ב' },
      explodeOffset: [0.3, 0, 0.4],
    },
  ],
  sacred_measures: [
    {
      id: 'hin_vessel',
      name: { en: 'Hin · Moshe’s Whole Liquid Measure', he: 'ההין · מידת הלח השלמה' },
      measure: { en: '12 log · 4.15 L', he: '12 לוג · 4.15 ליטר' },
      detail: {
        en: 'Following Tanna Kamma and Rambam (Klei HaMikdash 1:17–18), the Hin is an unmarked whole vessel preserved from the days of Moshe, who used it for the oil of anointing. Nothing in the regular service needed a whole Hin. (Rabbi Elazar bar Tzadok holds an alternative view with internal marks instead of separate ½, ⅓ and ¼ Hin vessels.) Liquid measures were anointed inside and outside. The exterior bands, fluting, and handles are illustrative while the internal volume is in true proportion.',
        he: 'כדעת תנא קמא והרמב״ם (כלי המקדש א׳, י״ז–י״ח), ההין הוא כלי שלם ללא שנתות שנשמר במקדש מימי משה, שמדד בו שמן לשמן המשחה, ואין בעבודה הקבועה דבר הנמדד בהין שלם. (רבי אלעזר בר צדוק חולק וסובר שהיו בו שנתות במקום כלי חצי, שליש ורבע ההין.) מידות הלח נמשחו מבפנים ומבחוץ. העיטורים החיצוניים והידיות להמחשה, והנפח הפנימי ביחס מדויק.',
      },
      citation: { en: 'Menachos 9:2 · Rambam, Klei HaMikdash 1:17–19', he: 'מנחות ט׳, ב׳ · רמב״ם כלי המקדש א׳, י״ז–י״ט' },
      explodeOffset: [0, 0.08, 0],
    },
    {
      id: 'liquid_set',
      name: { en: 'Six Smaller Liquid Measures', he: 'שש מידות הלח הקטנות' },
      measure: {
        en: '½, ⅓ and ¼ Hin · Log 346 ml · ½ Log · Revi’is 86 ml',
        he: 'חצי, שליש ורבע ההין · לוג 346 מ״ל · חצי לוג · רביעית 86 מ״ל',
      },
      detail: {
        en: 'In the first view of the Mishnah these are separate vessels and the Hin has no marks. The Log measured oil for the meal offerings, the half Log oil for each lamp of the Menorah, and the Revi’is oil for the Chavitin. Exterior moldings and handles are illustrative while every internal volume is in true proportion.',
        he: 'לתנא קמא במשנה אלו כלים נפרדים ואין שנתות בהין. בלוג מדדו שמן למנחות, בחצי הלוג שמן לכל נר מנרות המנורה, וברביעית שמן לחביתין. העיטורים החיצוניים והידיות להמחשה, וכל הנפחים הפנימיים ביחס מדויק.',
      },
      citation: { en: 'Menachos 9:2–3 · Rambam, Klei HaMikdash 1:17–18', he: 'מנחות ט׳, ב׳–ג׳ · רמב״ם כלי המקדש א׳, י״ז–י״ח' },
      explodeOffset: [-0.26, 0.1, 0.22],
    },
    {
      id: 'dry_set',
      name: { en: 'Issaron & Half Issaron with Fine Flour', he: 'העשרון וחצי העשרון' },
      measure: { en: '2.49 L and 1.24 L', he: '2.49 ליטר ו־1.24 ליטר' },
      detail: {
        en: 'The Issaron measured flour for all the meal offerings. The half Issaron divided the daily Chavitin of the Kohen Gadol, half in the morning and half in the afternoon. Dry measures were anointed only inside. The exterior bands and handles are illustrative while internal dry volumes remain in exact proportion.',
        he: 'בעשרון מדדו סולת לכל המנחות. בחצי העשרון חילקו את חביתי כהן גדול, מחצה בבוקר ומחצה בין הערביים. מידות היבש נמשחו מבפנים בלבד. העיטורים החיצוניים והידיות להמחשה, והנפחים הפנימיים מדויקים.',
      },
      citation: { en: 'Menachos 9:1 · Rambam, Klei HaMikdash 1:16, 1:19', he: 'מנחות ט׳, א׳ · רמב״ם כלי המקדש א׳, ט״ז, י״ט' },
      explodeOffset: [0.26, 0.1, 0.22],
    },
    {
      id: 'measure_plinth',
      name: { en: 'Marble Measuring Table', he: 'שולחן השיש של המידות' },
      measure: { en: 'About 2 amos wide', he: 'רוחב כשתי אמות' },
      detail: {
        en: 'A level marble top keeps each vessel true while it is filled. The table is an arrangement of the model and not a vessel named in the sources.',
        he: 'משטח שיש ישר שומר על כל כלי מאוזן בשעת המילוי. השולחן הוא סידור של הדגם ואינו כלי הנזכר במקורות.',
      },
      citation: { en: 'Display stand', he: 'מעמד לתצוגה' },
      explodeOffset: [0, 0, 0],
    },
  ],
  shemen_hamishchah: [
    {
      id: 'anointing_flask',
      name: { en: 'Golden Anointing Flask (Tzlachis)', he: 'צלוחית שמן המשחה' },
      measure: { en: '12 log original volume · miraculous preservation', he: 'נפח מקורי 12 לוג · נשמר בנס לדורות' },
      detail: {
        en: 'The flask holding Moshe’s Shemen HaMishchah. Though used to anoint the Mishkan, its vessels, Aharon, his sons, and the kings of Yehudah, all twelve log miraculously remained full until King Yoshiyahu concealed it beside the Aron. The sources do not specify the flask’s material or profile; the cylindrical golden form shown here is a reconstruction.',
        he: 'הצלוחית ובה שמן המשחה שעשה משה. אף שנמשחו בו המשכן וכליו, אהרן ובניו ומלכי יהודה, נשאר ההין שלם בנס עד שגנזו יאשיהו המלך אצל הארון. חומר הצלוחית וצורתה לא פורשו במקורות, והצורה הגלילית המוזהבת המוצגת כאן היא שחזור להמחשה.',
      },
      citation: { en: 'Kerisos 5b · Beis HaBechirah 4:1 · Klei HaMikdash 1:1', he: 'כריתות ה׳ ע״ב · בית הבחירה ד׳, א׳ · כלי המקדש א׳, א׳' },
      explodeOffset: [0, 0.36, 0.28],
      xrayShell: true,
    },
    {
      id: 'decanting_cauldron',
      name: { en: 'Bronze Decanting Cauldron (Yoreh)', he: 'יורת השליקה והמזיגה' },
      measure: { en: 'Holds steeped spices & 1 Hin of olive oil', he: 'מכילה את הסממנים השלוקים והין שמן זית' },
      detail: {
        en: 'Per the Rambam (Klei HaMikdash 1:2) and Kerisos 5a, Moshe steeped the four pounded spices in water until they absorbed moisture, poured the olive oil over them, boiled until the water evaporated, and decanted the fragrant anointing oil. The bronze cauldron silhouette and tripod stand are illustrative.',
        he: 'לדברי הרמב״ם (כלי המקדש א׳, ב׳) וכריתות ה׳ ע״א, שלק משה את ארבעת הסממנים השחוקים במים, יצק עליהם הין שמן זית, בישל עד שנתאדו המים ושפך את שמן המשחה הבושם. צורת היורה וכן התלת־רגל להמחשה.',
      },
      citation: { en: 'Kerisos 5a · Rambam, Klei HaMikdash 1:2', he: 'כריתות ה׳ ע״א · רמב״ם כלי המקדש א׳, ב׳' },
      explodeOffset: [0, 0.28, -0.26],
    },
    {
      id: 'hin_oil_amphora',
      name: { en: 'One-Hin Pure Olive Oil Amphora', he: 'כד ההין של שמן זית' },
      measure: { en: '1 Hin = 12 log · ~4.15 L', he: 'הין אחד = 12 לוג · כ־4.15 ליטר' },
      detail: {
        en: 'A full Hin of pure olive oil (Shemen Zayis, Shemos 30:24; Klei HaMikdash 1:2) was poured over the steeped spices. The same Hin vessel remained preserved in the Mikdash from the days of Moshe. The amphora shape shown here is illustrative.',
        he: 'הין שלם של שמן זית (שמות ל׳, כ״ד; כלי המקדש א׳, ב׳) נוצק על הסממנים השלוקים. כלי ההין עצמו נשמר במקדש מימי משה רבנו. צורת הכד המוצגת כאן להמחשה.',
      },
      citation: { en: 'Shemos 30:24 · Menachos 9:2 · Klei HaMikdash 1:2', he: 'שמות ל׳, כ״ד · מנחות ט׳, ב׳ · כלי המקדש א׳, ב׳' },
      explodeOffset: [-0.34, 0.14, 0.14],
    },
    {
      id: 'spice_vessels',
      name: { en: 'Four Measured Spice Vessels', he: 'ארבעת כלי הסממנים השקולים' },
      measure: { en: '500 Mor · 500 Kinamon · 250 Kaneh Bosem · 500 Kiddah', he: '500 מור · 500 קינמון · 250 קנה בושם · 500 קידה' },
      detail: {
        en: 'The four exact Torah weights (Shemos 30:23–24): 500 shekalim of Mor (myrrh), 500 of Kinamon (cinnamon, weighed in two halves of 250), 250 of Kaneh Bosem, and 500 of Kiddah (cassia) — totaling 1,750 shekalim. The four display bowls are illustrative studio containers.',
        he: 'ארבעת המשקלים המדויקים שבתורה (שמות ל׳, כ״ג–כ״ד): 500 שקל מור, 500 שקל קינמון (שקול בשני חצאים של 250), 250 שקל קנה בושם, ו־500 שקל קידה — סך הכול 1,750 שקל. ארבע הקעריות הן כלי תצוגה להמחשה.',
      },
      citation: { en: 'Shemos 30:23–24 · Kerisos 5a · Klei HaMikdash 1:2', he: 'שמות ל׳, כ״ג–כ״ד · כריתות ה׳ ע״א · כלי המקדש א׳, ב׳' },
      explodeOffset: [0.34, 0.12, 0.16],
    },
    {
      id: 'anointing_diagram',
      name: { en: 'Anointing Patterns · Chi & Crown Circle', he: 'סדר המשיחה · אות כף ונזר' },
      measure: { en: 'Kohen Gadol (Chi) vs. Davidic King (Crown)', he: 'כהן גדול (כף) לעומת מלך בית דוד (נזר)' },
      detail: {
        en: 'The Kohen Gadol was anointed with oil poured on his head and drawn in a Chi-shaped mark (like the Greek letter chi) on his forehead between the eyebrows (Klei HaMikdash 1:9). A Davidic king was anointed in a crown-circle around his head beside a spring (Klei HaMikdash 1:10–11).',
        he: 'הכהן הגדול נמשח ביציקה על ראשו ובמשיחה בין ריסי עיניו בצורת האות כף יוונית (כלי המקדש א׳, ט׳). מלך מבית דוד נמשח כמין נזר סביב ראשו על יד המעיין (כלי המקדש א׳, י׳–י״א).',
      },
      citation: { en: 'Horayos 12a · Rambam, Klei HaMikdash 1:9–11', he: 'הוריות י״ב ע״א · רמב״ם כלי המקדש א׳, ט׳–י״א' },
      explodeOffset: [0, 0.16, 0.44],
    },
    {
      id: 'anointing_table',
      name: { en: 'Stepped Marble Preparation Plinth', he: 'שולחן השיש להכנת השמן' },
      measure: { en: 'Display arrangement', he: 'מעמד לתצוגה' },
      detail: {
        en: 'A two-tier marble plinth framing the golden flask, bronze cauldron, Hin oil amphora, and four measured spice vessels together for close study.',
        he: 'במת שיש דו־מפלסית המציגה יחד את צלוחית הזהב, יורת הברונזה, כד ההין וארבעת כלי הסממנים לעיון מקרוב.',
      },
      citation: { en: 'Display stand', he: 'מעמד לתצוגה' },
      explodeOffset: [0, 0, 0],
    },
  ],
};

// ---------------------------------------------------------------------------
// Workbench
// ---------------------------------------------------------------------------

export type RegisterExtraPart = (info: KliPartInfo, object: THREE.Object3D) => void;

export interface ExtraServiceVessel {
  /** Holds every registered part. Add it to the studio pivot. */
  root: THREE.Group;
  /** Footprint of the studio plinth and scale of the camera presets, in metres. */
  radius: number;
  height: number;
  defaultCamera: readonly [number, number, number];
  defaultTarget: readonly [number, number, number];
  /** Frees the source materials, textures and instance buffers that only this vessel uses. Call it when the vessel closes. */
  disposeExtras?: () => void;
}

type Framing = Pick<ExtraServiceVessel, 'radius' | 'defaultCamera' | 'defaultTarget'>;

interface Bench {
  readonly m: MaterialLibrary;
  readonly gold: THREE.MeshStandardMaterial;
  /** The solids of a part, in the unit of the vessel. */
  solids(id: string): THREE.Group;
  std(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial;
  /** The cedar of the library in another colour, with a plain grain. */
  wood(name: string, color: number): THREE.MeshStandardMaterial;
  /** Letters that look cut into the surface behind them. Null where there is no canvas. */
  letters(text: string, aspect: number, ink?: string): THREE.MeshStandardMaterial | null;
  instanced(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, places: readonly THREE.Matrix4[]): THREE.InstancedMesh;
  /** A flame at a place given in the unit of the vessel. It belongs to the part and moves with it. */
  flame(id: string, place: Vec3, scale: number, seed: number, lean: readonly [number, number]): void;
}

const tau = Math.PI * 2;
const sides = [-1, 1] as const;
const origin: Vec3 = [0, 0, 0];
const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

export const LETTER_FONT = '"Frank Ruhl Libre Variable", "Frank Ruhl Libre", "David Libre", "Noto Serif Hebrew", "Times New Roman", serif';

/**
 * Keep the UVs of small turned pieces inside one plank panel of the cedar texture, away from its carved frame and seams.
 * They run there and back, so that the grain meets itself around a turned body.
 */
function clearGrain(g: THREE.BufferGeometry): void {
  const uv = g.getAttribute('uv');
  const swing = (x: number) => 1 - Math.abs(1 - THREE.MathUtils.euclideanModulo(x, 2));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.058 + 0.134 * swing(uv.getX(i) * 2), 0.07 + 0.36 * swing(uv.getY(i)));
}

/** Draw one batch for each material of a part. Instanced meshes stay as they are. */
function batchSolids(solids: THREE.Group): void {
  solids.updateMatrixWorld(true);
  const home = solids.matrixWorld.clone().invert();
  const batches = new Map<THREE.Material, { parts: THREE.BufferGeometry[]; noXray: boolean }[]>();
  const kept: THREE.Object3D[] = [];
  const spent = new Set<THREE.BufferGeometry>();
  solids.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const local = new THREE.Matrix4().multiplyMatrices(home, node.matrixWorld);
    if (node instanceof THREE.InstancedMesh) {
      local.decompose(node.position, node.quaternion, node.scale);
      kept.push(node);
      return;
    }
    const material = node.material as THREE.MeshStandardMaterial;
    const source = node.geometry as THREE.BufferGeometry;
    const g = source.clone().applyMatrix4(local);
    spent.add(source);
    if (material.userData.clearGrain) clearGrain(g);
    if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
    // A material with vertex colours turns black on a geometry that has none.
    if (material.vertexColors && !g.getAttribute('color')) tone(g, () => 1);
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv' && !(name === 'color' && material.vertexColors)) g.deleteAttribute(name);
    }
    const noXray = Boolean(node.userData.noXray);
    const list = batches.get(material) ?? [];
    batches.set(material, list);
    const batch = list.find((b) => b.noXray === noXray);
    if (batch) batch.parts.push(g);
    else list.push({ parts: [g], noXray });
  });
  solids.clear();
  for (const g of spent) g.dispose();
  for (const [material, list] of batches) {
    for (const { parts, noXray } of list) {
      const batch = new THREE.Mesh(mergeGeometries(parts), material);
      for (const g of parts) g.dispose();
      batch.name = material.name || 'solid';
      batch.receiveShadow = true;
      if (noXray) batch.userData.noXray = true;
      solids.add(batch);
    }
  }
  if (kept.length) solids.add(...kept);
}

/** Surfaces from rows and columns of points with their own normals. The winding follows the normals. */
class Skin {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly indices: number[] = [];

  sheet(rows: number, cols: number, point: (row: number, col: number, p: THREE.Vector3, n: THREE.Vector3) => void): this {
    const base = this.positions.length / 3;
    const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
    const points: THREE.Vector3[] = [];
    const normals: THREE.Vector3[] = [];
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        point(i, j, p, n);
        n.normalize();
        points.push(p.clone());
        normals.push(n.clone());
        this.positions.push(p.x, p.y, p.z);
        this.normals.push(n.x, n.y, n.z);
        this.uvs.push(j / cols, i / rows);
      }
    }
    const [ab, ac] = [new THREE.Vector3(), new THREE.Vector3()];
    const face = (a: number, b: number, c: number): void => {
      const cross = ab.subVectors(points[b]!, points[a]!).cross(ac.subVectors(points[c]!, points[a]!));
      if (cross.lengthSq() < 1e-20) return;
      const facing = cross.dot(normals[a]!) + cross.dot(normals[b]!) + cross.dot(normals[c]!);
      this.indices.push(base + a, base + (facing > 0 ? b : c), base + (facing > 0 ? c : b));
    };
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const a = i * (cols + 1) + j;
        const b = a + cols + 1;
        face(a, b, a + 1);
        face(b, b + 1, a + 1);
      }
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setIndex(this.indices);
    return g;
  }
}

/** A hollow body along a curve in the XY plane, with a wall between the two radii and a lip at each end. */
function hollowSweep(
  curve: THREE.Curve<THREE.Vector3>,
  [from, to]: readonly [from: number, to: number],
  [steps, segments]: readonly [number, number],
  outer: (f: number) => number,
  inner: (f: number) => number,
): THREE.BufferGeometry {
  const length = curve.getLength();
  const stations = Array.from({ length: steps + 1 }, (_, i) => {
    const f = from + ((to - from) * i) / steps;
    const tangent = curve.getTangentAt(f);
    return { f, center: curve.getPointAt(f), tangent, across: new THREE.Vector3(-tangent.y, tangent.x, 0) };
  });
  const radial = new THREE.Vector3();
  const aim = (i: number, j: number) => {
    const a = (tau * j) / segments;
    return radial.copy(stations[i]!.across).multiplyScalar(Math.cos(a)).setZ(Math.sin(a));
  };
  const skin = new Skin();
  for (const [radius, sign] of [[outer, 1], [inner, -1]] as const) {
    skin.sheet(steps, segments, (i, j, p, n) => {
      const { f, center, tangent } = stations[i]!;
      const slope = (radius(Math.min(1, f + 0.004)) - radius(Math.max(0, f - 0.004))) / (0.008 * length);
      p.copy(center).addScaledVector(aim(i, j), radius(f));
      n.copy(aim(i, j)).addScaledVector(tangent, -slope).multiplyScalar(sign);
    });
  }
  for (const [i, sign] of [[0, -1], [steps, 1]] as const) {
    const { f, center, tangent } = stations[i]!;
    skin.sheet(1, segments, (row, j, p, n) => {
      p.copy(center).addScaledVector(aim(i, j), row ? outer(f) : inner(f));
      n.copy(tangent).multiplyScalar(sign);
    });
  }
  return skin.build();
}

/** A ring around a curve in the XY plane. */
function band(parent: THREE.Group, mat: THREE.Material, curve: THREE.Curve<THREE.Vector3>, f: number, r: number, wire: number): void {
  const hoop = mesh(parent, mat, new THREE.TorusGeometry(r, wire, 8, 40), curve.getPointAt(f).toArray());
  hoop.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(f));
}

/** A straight pipe along Y with real openings through the wall, one above the other on the side of +Z. */
function borePipe([rOut, rIn]: readonly [number, number], [y0, y1]: readonly [number, number], holes: readonly number[], hole: number, pitch: number): THREE.BufferGeometry {
  const half = hole * 1.75;
  const alpha = half / rOut;
  const skin = new Skin();
  /** `s` is the distance from the front line along the outer wall. */
  const put = (r: number, s: number, y: number, p: THREE.Vector3) => p.set(r * Math.sin(s / rOut), y, r * Math.cos(s / rOut));
  const wall = (r: number, from: number, to: number, bottom: number, top: number, cols: number) =>
    skin.sheet(1, cols, (i, j, p, n) => {
      const s = (from + ((to - from) * j) / cols) * rOut;
      put(r, s, i ? top : bottom, p);
      n.set(p.x, 0, p.z).multiplyScalar(r === rOut ? 1 : -1);
    });
  const [first, last] = [holes[0]! - pitch / 2, holes.at(-1)! + pitch / 2];
  for (const r of [rOut, rIn]) {
    wall(r, alpha, tau - alpha, y0, y1, 22);
    wall(r, -alpha, alpha, y0, first, 4);
    wall(r, -alpha, alpha, last, y1, 4);
    for (const y of holes) {
      skin.sheet(2, 16, (i, j, p, n) => {
        const [c, s] = [Math.cos((tau * j) / 16), Math.sin((tau * j) / 16)];
        const square = Math.max(Math.abs(c), Math.abs(s));
        put(r, THREE.MathUtils.lerp(hole * c, (half * c) / square, i / 2), y + THREE.MathUtils.lerp(hole * s, (pitch * s) / (2 * square), i / 2), p);
        n.set(p.x, 0, p.z).multiplyScalar(r === rOut ? 1 : -1);
      });
    }
  }
  for (const y of holes) {
    skin.sheet(1, 16, (i, j, p, n) => {
      const [c, s] = [Math.cos((tau * j) / 16), Math.sin((tau * j) / 16)];
      put(i ? rIn : rOut, hole * c, y + hole * s, p);
      n.set(-c, -s, 0);
    });
  }
  for (const [y, sign] of [[y0, -1], [y1, 1]] as const) {
    skin.sheet(1, 28, (i, j, p, n) => {
      put(i ? rOut : rIn, (tau * rOut * j) / 28, y, p);
      n.set(0, sign, 0);
    });
  }
  return skin.build();
}

/** The profile of a vessel with a wall: up the outside, over the lip and down the inside. */
const walled = (outside: readonly (readonly [number, number])[], wall: number, floor: number): (readonly [number, number])[] => {
  const inside = outside
    .filter(([r, y]) => r > wall && y > floor)
    .map(([r, y]) => [r - wall, y] as const)
    .reverse();
  return [[0, outside[0]![1]], ...outside, ...inside, [Math.max(0.001, inside.at(-1)![0] * 0.94), floor], [0, floor]];
};

function createBench(id: ExtraServiceKliId, m: MaterialLibrary, unit: number, addEffect: (effect: AnimatedEffect) => void) {
  const root = new THREE.Group();
  root.name = `kli-extra-${id}`;
  const shells = new Map<string, { shell: THREE.Group; solids: THREE.Group }>();
  const owned: { dispose(): void }[] = [];
  let closed = false;

  const own = <T extends { dispose(): void }>(item: T): T => {
    owned.push(item);
    return item;
  };
  const shellOf = (part: string) => {
    let entry = shells.get(part);
    if (!entry) {
      const shell = new THREE.Group();
      shell.name = `kli-part-${part}`;
      const solids = new THREE.Group();
      solids.name = 'kli-solids';
      solids.scale.setScalar(unit);
      shell.add(solids);
      root.add(shell);
      entry = { shell, solids };
      shells.set(part, entry);
    }
    return entry;
  };
  const std = (params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    const mat = own(new THREE.MeshStandardMaterial(params));
    mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
    return mat;
  };

  const bench: Bench = {
    m,
    gold: chasedGold(m),
    solids: (part) => shellOf(part).solids,
    std,
    wood(name, color) {
      const mat = own(m.lebanonCedar.clone());
      mat.name = name;
      // Material.clone drops the shader patch of the library.
      mat.onBeforeCompile = m.lebanonCedar.onBeforeCompile;
      mat.customProgramCacheKey = m.lebanonCedar.customProgramCacheKey;
      mat.color.set(color);
      mat.userData = { ...mat.userData, clearGrain: true };
      mat.defines = { ...mat.defines, TB_NO_POINT_LIGHTS: '' };
      return mat;
    },
    letters(text, aspect, ink = '#2b1404') {
      if (typeof document === 'undefined') return null;
      const canvas = document.createElement('canvas');
      canvas.height = 192;
      canvas.width = Math.round(192 * aspect);
      const map = own(new THREE.CanvasTexture(canvas));
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      const draw = (): void => {
        const c = canvas.getContext('2d');
        if (!c || closed) return;
        c.clearRect(0, 0, canvas.width, canvas.height);
        c.direction = 'rtl';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = `700 138px ${LETTER_FONT}`;
        // Light on the lower edge and shade in the cut make the letters look engraved.
        for (const [color, shift] of [['rgba(255, 236, 190, 0.75)', 5], [ink, 0]] as const) {
          c.fillStyle = color;
          c.fillText(text, canvas.width / 2 + shift * 0.6, canvas.height * 0.54 + shift, canvas.width * 0.92);
        }
        map.needsUpdate = true;
      };
      draw();
      // Draw again once the Hebrew font of the page has arrived.
      document.fonts?.load(`700 138px ${LETTER_FONT}`, text).then(draw, () => undefined);
      return std({
        name: 'Engraved letters', map, transparent: true, depthWrite: false, roughness: 0.62, metalness: 0.1,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
    },
    instanced(parent, geometry, material, places) {
      const many = own(new THREE.InstancedMesh(geometry, material, places.length));
      places.forEach((place, i) => many.setMatrixAt(i, place));
      many.computeBoundingBox();
      many.computeBoundingSphere();
      many.receiveShadow = true;
      parent.add(many);
      return many;
    },
    flame(part, place, scale, seed, lean) {
      const fx = createMenorahFlame(scale, { seed, light: false, lean: [lean[0], lean[1]] });
      fx.object.position.set(...place).multiplyScalar(unit);
      shellOf(part).shell.add(fx.object);
      addEffect(fx);
    },
  };

  return {
    bench,
    /** Batch the parts and hand them over in the order of the catalog. */
    finish(registerPart: RegisterExtraPart, framing: Framing): ExtraServiceVessel {
      const infos = EXTRA_SERVICE_PARTS[id];
      if (shells.size !== infos.length) throw new Error(`Parts of ${id} do not match its catalog`);
      const bounds = new THREE.Box3();
      for (const info of infos) {
        const entry = shells.get(info.id);
        if (!entry) throw new Error(`Missing part ${info.id} of ${id}`);
        batchSolids(entry.solids);
        bounds.expandByObject(entry.solids);
      }
      for (const info of infos) registerPart(info, shells.get(info.id)!.shell);
      return {
        root,
        ...framing,
        height: bounds.max.y,
        disposeExtras: () => {
          closed = true;
          for (const item of owned.splice(0)) item.dispose();
        },
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Magrefah. Tamid 5:6, Arachin 10b–11a. One unit is an amah.
// ---------------------------------------------------------------------------

function buildMagrefah({ m, gold, solids, std, wood }: Bench): Framing {
  const bronze = m.corinthianBronze;
  const cedar = wood('Cedar', 0xffffff);
  const pale = wood('Pale cedar', 0xffd9a0);
  const reed = std({ name: 'Reed bronze', color: 0xd99a4a, metalness: 0.85, roughness: 0.34 });
  const [width, depth, bottom, top, wall] = [1, 0.32, 0.07, 0.36, 0.026];
  const slots = Array.from({ length: 10 }, (_, i) => (i - 4.5) * 0.0925);
  const boreOf = (i: number) => 0.0375 - i * 0.00115;

  // Wind-chest: a hollow body on four feet, with a socket for each pipe.
  const chest = solids('magrefah_windchest');
  box(chest, bronze, [0, bottom + wall / 2, 0], [width, wall, depth], 0.008);
  frame(chest, bronze, (bottom + top) / 2, width, depth, top - bottom, wall);
  const lid = new THREE.Shape([
    new THREE.Vector2(-width / 2 - 0.014, -depth / 2 - 0.014),
    new THREE.Vector2(width / 2 + 0.014, -depth / 2 - 0.014),
    new THREE.Vector2(width / 2 + 0.014, depth / 2 + 0.014),
    new THREE.Vector2(-width / 2 - 0.014, depth / 2 + 0.014),
  ]);
  slots.forEach((x, i) => lid.holes.push(new THREE.Path().absarc(x, 0, boreOf(i) - 0.007, 0, tau, true)));
  const lidShape = new THREE.ExtrudeGeometry(lid, { depth: 0.026, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 20 });
  mesh(chest, bronze, lidShape.rotateX(-Math.PI / 2), [0, top - 0.006, 0]);
  for (const y of [bottom + 0.02, top - 0.032]) frame(chest, gold, y, width + 0.022, depth + 0.022, 0.017, 0.015);
  slots.forEach((x, i) => {
    const r = boreOf(i);
    turned(chest, gold, [x, top + 0.02, 0], [[r + 0.001, 0], [r + 0.013, 0], [r + 0.013, 0.012], [r + 0.006, 0.02], [r + 0.009, 0.03], [r + 0.001, 0.032], [r + 0.001, 0]], 28);
    // A lozenge and two studs under each pipe, on both long sides.
    for (const s of sides) {
      const z = (s * depth) / 2;
      box(chest, gold, [x, 0.21, z], [0.05, 0.05, 0.012], 0.004).rotation.z = Math.PI / 4;
      oval(chest, bronze, [x, 0.21, z + s * 0.006], [0.015, 0.015, 0.009], 12);
      for (const y of [0.143, 0.277]) oval(chest, gold, [x, y, z], [0.0085, 0.0085, 0.008], 10);
    }
  });
  // A rosette closes the far end. The handle leaves the other, as on a shovel or a spoon.
  const face = at(chest, [-width / 2, 0.21, 0]);
  face.rotation.y = -Math.PI / 2;
  ring(face, gold, [0, 0, 0.004], 0.082, 0.008, 'z', 8, 36);
  for (let k = 0; k < 8; k++) {
    const a = (k * tau) / 8;
    oval(face, gold, [Math.cos(a) * 0.043, Math.sin(a) * 0.043, 0.002], [0.023, 0.012, 0.009], 12).rotation.z = a;
  }
  oval(face, gold, [0, 0, 0.004], [0.017, 0.017, 0.012], 14);
  for (const s of sides) {
    for (const z of sides) {
      turned(chest, bronze, [s * (width / 2 - 0.075), 0, z * (depth / 2 - 0.06)],
        [[0, 0], [0.038, 0], [0.042, 0.012], [0.026, 0.03], [0.03, 0.052], [0.046, 0.072], [0, 0.078]], 24);
    }
  }
  // Socket of the handle, open into the chest.
  const tilt = 0.16 - Math.PI / 2;
  const back = at(chest, [width / 2, 0.215, 0]);
  back.rotation.z = tilt;
  turned(back, bronze, [0, -0.012, 0], [[0.046, 0], [0.082, 0], [0.08, 0.018], [0.061, 0.034], [0.057, 0.11], [0.065, 0.122], [0.063, 0.14], [0.046, 0.14], [0.046, 0]], 32);
  ring(back, gold, [0, 0.062, 0], 0.06, 0.006, 'y', 8, 32);

  // Airways: a tray with a chamber, a throat and a tongue for each pipe.
  const air = solids('magrefah_airways');
  const inside = [width - 2 * wall - 0.012, depth - 2 * wall - 0.012] as const;
  const floor = bottom + wall + 0.004;
  box(air, cedar, [0, floor + 0.007, 0], [inside[0], 0.014, inside[1]], 0.003);
  for (let i = 0; i <= 10; i++) {
    box(air, pale, [THREE.MathUtils.clamp((i - 5) * 0.0925, -inside[0] / 2 + 0.004, inside[0] / 2 - 0.004), floor + 0.11, 0.012], [0.0075, 0.192, inside[1] - 0.032], 0.002);
  }
  // The sloped baffle turns the air from the handle up into the pipes.
  box(air, cedar, [0, floor + 0.088, -0.048], [inside[0], 0.011, 0.17], 0.003).rotation.x = 0.82;
  box(air, cedar, [0, floor + 0.11, inside[1] / 2 - 0.007], [inside[0], 0.192, 0.01], 0.003);
  slots.forEach((x, i) => {
    const r = boreOf(i) - 0.008;
    turned(air, reed, [x, floor + 0.166, 0.004], [[r * 0.42, 0], [r * 0.6, 0], [r, 0.042], [r, 0.052], [r * 0.8, 0.052], [r * 0.42, 0.008], [r * 0.42, 0]], 24);
    box(air, reed, [x, floor + 0.142, 0.012], [0.026, 0.003, 0.09], 0.001).rotation.x = -0.2;
    rod(air, reed, [x, floor + 0.135, -0.03], [x, floor + 0.16, -0.03], 0.0035, 0.0035, 8);
  });

  // Ten pipes, each with ten openings through the wall.
  const pipes = solids('magrefah_pipes');
  slots.forEach((x, i) => {
    const r = boreOf(i);
    const height = 0.64 - i * 0.026;
    const pipe = at(pipes, [x, top + 0.012, 0]);
    const pitch = (height - 0.175) / 10;
    const holes = Array.from({ length: 10 }, (_, k) => 0.125 + (k + 0.5) * pitch);
    mesh(pipe, bronze, borePipe([r, r - 0.0065], [0, height - 0.012], holes, 0.0085, pitch));
    turned(pipe, gold, [0, height - 0.03, 0], [[r, 0], [r + 0.006, 0.003], [r + 0.004, 0.012], [r + 0.011, 0.027], [r + 0.008, 0.032], [r - 0.003, 0.032], [r - 0.0065, 0.018], [r - 0.0065, 0.004], [r, 0]], 30);
    ring(pipe, gold, [0, 0.052, 0], r + 0.001, 0.004, 'y', 8, 30);
    ring(pipe, gold, [0, 0.108, 0], r + 0.001, 0.003, 'y', 8, 30);
    for (const y of holes) ring(pipe, gold, [0, y, r], 0.0105, 0.0019, 'z', 5, 16);
    // A row of studs round the foot. They are closed, so the openings stay ten.
    around(pipe, 10, (node) => oval(node, gold, [0, 0.08, r], [0.0055, 0.0085, 0.004], 8));
  });
  // Two braces tie the row together behind the openings.
  for (const y of [0.16, 0.3]) box(pipes, gold, [0, top + y, -0.044], [0.94, 0.014, 0.007], 0.002);

  // Handle, socketed at the back like that of a rake.
  const handle = solids('magrefah_handle');
  const grip = at(handle, [width / 2, 0.215, 0]);
  grip.rotation.z = tilt;
  turned(grip, cedar, [0, 0, 0], [[0, 0], [0.043, 0], [0.043, 0.13], [0.036, 0.17], [0.033, 0.5], [0.037, 0.76], [0.031, 0.84], [0.034, 1.02], [0.044, 1.1], [0.04, 1.145], [0, 1.16]], 32);
  for (const y of [0.165, 0.83, 1.05]) ring(grip, gold, [0, y, 0], y === 0.165 ? 0.037 : 0.033, 0.005, 'y', 8, 32);
  for (let k = 0; k < 9; k++) ring(grip, pale, [0, 0.87 + k * 0.018, 0], 0.0325, 0.0055, 'y', 6, 28);
  turned(grip, gold, [0, 1.12, 0], [[0, 0], [0.041, 0], [0.045, 0.014], [0.03, 0.03], [0.034, 0.045], [0, 0.066]], 28);

  // Put the middle of the whole length on the axis of the turntable.
  for (const part of [chest, air, pipes, handle]) for (const piece of part.children) piece.position.x -= 0.5;

  return { radius: 1.28, defaultCamera: [0.95, 1.3, 2.6], defaultTarget: [0.02, 0.42, 0] };
}

// ---------------------------------------------------------------------------
// Thirteen Shofaros. Shekalim 6:5. One unit is an amah.
// ---------------------------------------------------------------------------

const HORN = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 0.32, 0),
  new THREE.Vector3(0, 0.74, 0),
  new THREE.Vector3(0.025, 1.16, 0),
  new THREE.Vector3(0.13, 1.56, 0),
  new THREE.Vector3(0.34, 1.9, 0),
  new THREE.Vector3(0.6, 2.14, 0),
]);
/** Wide below and narrow above, with a small flare at the mouth. */
const hornRadius = (f: number) => 0.066 + 0.35 * (1 - f) ** 1.5 + 0.02 * smooth(0.9, 1, f);

function buildThirteenShofaros({ m, gold, solids, std, wood, letters, instanced }: Bench): Framing {
  const bronze = m.corinthianBronze;
  const silver = m.silverVessel;
  const cedar = wood('Cedar', 0xffffff);
  const iron = std({ name: 'Lock', color: 0x2a231d, metalness: 0.5, roughness: 0.6 });
  const wall = 0.02;
  const deck = 0.3;

  // Horn, with the ridges of a shofar towards the mouth.
  const horn = solids('shofar_horn');
  const ridged = (f: number) => hornRadius(f) * (1 + 0.016 * Math.sin(f * 92) * smooth(0.42, 0.6, f) * (1 - smooth(0.9, 0.96, f)));
  mesh(horn, bronze, hollowSweep(HORN, [0, 1], [68, 32], ridged, (f) => hornRadius(f) - wall));
  for (const [f, wire] of [[0.012, 0.024], [0.05, 0.011], [0.3, 0.013], [0.335, 0.008], [0.4, 0.008], [0.435, 0.013], [0.91, 0.011], [0.995, 0.013]] as const) {
    band(horn, gold, HORN, f, hornRadius(f) + wire * 0.35, wire);
  }
  // A wreath of leaves between the two middle bands.
  for (let k = 0; k < 20; k++) {
    const a = (k * tau) / 20;
    const f = 0.3675;
    const [center, tangent] = [HORN.getPointAt(f), HORN.getTangentAt(f)];
    const out = new THREE.Vector3(-tangent.y, tangent.x, 0).multiplyScalar(Math.cos(a)).setZ(Math.sin(a));
    const leaf = oval(horn, gold, center.addScaledVector(out, hornRadius(f) + 0.002).toArray(), [0.017, 0.038, 0.009], 12);
    leaf.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(tangent, out), tangent, out));
    leaf.rotateZ(k % 2 ? 0.5 : -0.5);
  }

  // Collar inside the neck: coins slide down, and a hand cannot follow.
  const collar = solids('shofar_baffle');
  const throat = (f: number) => THREE.MathUtils.lerp(0.053, hornRadius(0.66) - wall - 0.004, smooth(0.44, 0.66, f));
  mesh(collar, gold, hollowSweep(HORN, [0.44, 0.66], [28, 40], (f) => throat(f) + 0.0005, (f) => throat(f) - 0.009));
  band(collar, gold, HORN, 0.442, 0.054, 0.007);
  band(collar, bronze, HORN, 0.655, hornRadius(0.66) - wall - 0.012, 0.009);
  for (let k = 0; k < 8; k++) {
    const a = (k * tau) / 8;
    const spine = [0.45, 0.5, 0.56, 0.62].map((f): Vec3 => {
      const t = HORN.getTangentAt(f);
      return HORN.getPointAt(f).addScaledVector(new THREE.Vector3(-t.y, t.x, 0).multiplyScalar(Math.cos(a)).setZ(Math.sin(a)), throat(f) + 0.003).toArray();
    });
    tube(collar, bronze, spine, 0.0055, 12);
  }

  // Coins: a mound of silver with the top layers as separate pieces.
  const hoard = solids('shofar_coins');
  const heap = (r: number) => 0.5 * Math.max(0, 1 - (r / 0.385) ** 1.35);
  turned(hoard, silver, [0, deck + 0.016, 0], [[0, 0], [0.385, 0], ...Array.from({ length: 9 }, (_, i): [number, number] => {
    const r = 0.375 * (1 - (i + 0.5) / 9);
    return [r, heap(r) * 0.94];
  }), [0, heap(0) * 0.94]], 40);
  const coin = new THREE.LatheGeometry(
    [[0, 0], [0.037, 0], [0.04, 0.0025], [0.04, 0.0075], [0.037, 0.01], [0.033, 0.0082], [0.0185, 0.0082], [0.0165, 0.0104], [0, 0.0104]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
  const random = seededRandom(613);
  const places: THREE.Matrix4[] = [];
  const pose = new THREE.Object3D();
  for (let i = 0; i < 330; i++) {
    const r = 0.345 * Math.sqrt((i + 0.5) / 330);
    const a = i * 2.39996 + random() * 0.5;
    const slope = (heap(r + 0.004) - heap(Math.max(0, r - 0.004))) / 0.008;
    pose.position.set(r * Math.cos(a), deck + 0.016 + heap(r) * 0.94 + random() * 0.012, r * Math.sin(a));
    pose.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(-slope * Math.cos(a) + (random() - 0.5) * 0.7, 1, -slope * Math.sin(a) + (random() - 0.5) * 0.7).normalize());
    pose.rotateY(random() * tau);
    pose.updateMatrix();
    places.push(pose.matrix.clone());
  }
  // Three coins on their way down.
  for (const [x, y, z, tilt] of [[0.012, 0.98, 0.02, 1.1], [-0.05, 0.9, -0.03, 0.5], [0.06, 0.865, 0.04, -0.8]] as const) {
    pose.position.set(x, y, z);
    pose.rotation.set(tilt, tilt * 2, tilt * 0.6);
    pose.updateMatrix();
    places.push(pose.matrix.clone());
  }
  instanced(hoard, coin, silver, places);

  // Base: a hollow cedar chest with bronze straps, studs and a lock at the side.
  const base = solids('shofar_base');
  const size = 1.02;
  box(base, cedar, [0, 0.045, 0], [size + 0.07, 0.05, size + 0.07], 0.014);
  frame(base, cedar, 0.165, size, size, 0.21, 0.045);
  box(base, cedar, [0, deck - 0.014, 0], [size + 0.05, 0.028, size + 0.05], 0.01);
  turned(base, gold, [0, deck, 0], [[0.43, 0], [0.485, 0], [0.48, 0.016], [0.456, 0.03], [0.434, 0.03], [0.43, 0]], 56);
  for (const i of sides) {
    for (const j of sides) {
      turned(base, bronze, [i * (size / 2 - 0.05), 0, j * (size / 2 - 0.05)], [[0, 0], [0.055, 0], [0.06, 0.01], [0.04, 0.024], [0, 0.026]], 24);
      box(base, bronze, [(i * size) / 2, 0.165, (j * size) / 2], [0.05, 0.212, 0.05], 0.008);
      for (const y of [0.1, 0.23]) {
        oval(base, gold, [(i * size) / 2, y, j * (size / 2 + 0.026)], [0.011, 0.011, 0.007], 10);
        oval(base, gold, [i * (size / 2 + 0.026), y, (j * size) / 2], [0.007, 0.011, 0.011], 10);
      }
    }
  }
  frame(base, bronze, 0.082, size + 0.012, size + 0.012, 0.022, 0.012);
  frame(base, bronze, 0.25, size + 0.012, size + 0.012, 0.022, 0.012);
  const lock = at(base, [size / 2 + 0.012, 0.165, 0]);
  box(lock, bronze, [0.01, 0, 0], [0.03, 0.12, 0.15], 0.01);
  box(lock, gold, [0.021, 0.01, 0], [0.02, 0.06, 0.075], 0.008);
  box(lock, iron, [0.032, 0.004, 0], [0.002, 0.024, 0.008]);
  oval(lock, iron, [0.032, 0.02, 0], [0.002, 0.009, 0.009], 14);
  for (const s of sides) box(lock, bronze, [0.004, 0, s * 0.2], [0.016, 0.03, 0.26], 0.005);

  // Plaque on the face of the chest.
  const plaque = solids('shofar_plaque');
  const plate = at(plaque, [0, 0.166, size / 2 + 0.013]);
  box(plate, gold, [0, 0, 0.006], [0.78, 0.146, 0.016], 0.006);
  for (const s of sides) {
    box(plate, bronze, [0, s * 0.066, 0.015], [0.78, 0.01, 0.01], 0.003);
    box(plate, bronze, [s * 0.385, 0, 0.015], [0.01, 0.142, 0.01], 0.003);
    for (const j of sides) oval(plate, bronze, [s * 0.355, j * 0.042, 0.015], [0.011, 0.011, 0.008], 12);
  }
  const words = letters('תקלין חדתין', 5);
  if (words) mesh(plate, words, new THREE.PlaneGeometry(0.62, 0.124), [0, 0, 0.0155]);

  // The other twelve, at a third of the size, six on each side.
  const row = solids('shofar_row');
  const small = hollowSweep(HORN, [0, 1], [16, 12], hornRadius, (f) => hornRadius(f) - 0.03);
  for (let i = 0; i < 12; i++) {
    const one = at(row, [(i < 6 ? -1 : 1) * (i % 2 ? 1.5 : 1.06), 0, (Math.floor((i % 6) / 2) - 1) * 0.52]);
    one.scale.setScalar(0.34);
    box(one, cedar, [0, 0.16, 0], [0.96, 0.3, 0.96], 0.02);
    frame(one, bronze, 0.25, 0.98, 0.98, 0.04, 0.02);
    box(one, gold, [0, 0.14, 0.485], [0.66, 0.13, 0.02], 0.006);
    mesh(one, bronze, small.clone());
    for (const [f, wire] of [[0.02, 0.03], [0.4, 0.018], [0.99, 0.02]] as const) band(one, gold, HORN, f, hornRadius(f), wire);
  }
  small.dispose();

  return { radius: 1.0, defaultCamera: [1.1, 1.35, 2.5], defaultTarget: [0, 0.48, 0] };
}

// ---------------------------------------------------------------------------
// Kalpi and Goralos. Yoma 3:9, 4:1, 39a. One unit is an amah.
// ---------------------------------------------------------------------------

const LOT: Vec3 = [0.156, 0.1, 0.015];

function buildKalpi({ gold, solids, std, wood, letters }: Bench): Framing {
  const walnut = wood('Kalpi wood', 0xd9a877);
  const boxwood = wood('Boxwood', 0xfff0c0);
  const dark = wood('Dark wood', 0x7a5136);
  const wool = std({ name: 'Crimson wool', color: 0xa30d18, roughness: 1, vertexColors: true });
  /** The Kalpi is an oval: two hands wide and little more than one hand deep. */
  const oblong = (part: string) => {
    const g = at(solids(part), origin);
    g.scale.z = 0.68;
    return g;
  };

  // Outer urn, with turned ribs and a carved belt.
  const urn = oblong('kalpi_urn');
  const outside: [number, number][] = [
    [0.17, 0], [0.186, 0.006], [0.188, 0.022], [0.172, 0.034], [0.15, 0.046], [0.146, 0.06], [0.16, 0.072], [0.205, 0.096],
    [0.25, 0.15], [0.276, 0.215], [0.284, 0.28], [0.28, 0.335], [0.262, 0.395], [0.236, 0.44], [0.214, 0.47], [0.206, 0.49], [0.21, 0.508], [0.214, 0.52],
  ];
  turned(urn, walnut, origin, walled(outside, 0.02, 0.085), 72);
  for (const [r, y, w] of [[0.271, 0.2, 0.0055], [0.283, 0.235, 0.0075], [0.2835, 0.325, 0.0075], [0.274, 0.362, 0.0055], [0.21, 0.482, 0.006], [0.15, 0.054, 0.006]] as const) {
    ring(urn, dark, [0, y, 0], r, w, 'y', 10, 72);
  }
  around(urn, 24, (node) => {
    oval(node, boxwood, [0, 0.28, 0.283], [0.014, 0.03, 0.006], 12);
    oval(node, dark, [0.037, 0.28, 0.281], [0.005, 0.005, 0.005], 8);
  });
  around(urn, 36, (node) => {
    tube(node, dark, [[0, 0.1, 0.212], [0, 0.135, 0.243], [0, 0.18, 0.267]], 0.0038, 6);
  });

  // Smooth chamber. Its walls leave no corner in which the two lots could lie apart.
  const chamber = oblong('kalpi_chamber');
  turned(chamber, boxwood, origin, walled(
    [[0.12, 0.092], [0.17, 0.1], [0.212, 0.142], [0.24, 0.21], [0.25, 0.28], [0.242, 0.34], [0.222, 0.4], [0.196, 0.446], [0.183, 0.478], [0.182, 0.52]], 0.009, 0.106), 64);
  for (const [r, y] of [[0.242, 0.215], [0.244, 0.335]] as const) ring(chamber, walnut, [0, y, 0], r, 0.003, 'y', 8, 64);

  // Collar: the opening itself, with marks for the place of each hand.
  const collar = oblong('kalpi_collar');
  turned(collar, dark, origin, [
    [0.174, 0.505], [0.18, 0.522], [0.226, 0.522], [0.238, 0.53], [0.242, 0.545], [0.232, 0.558], [0.224, 0.574], [0.23, 0.59],
    [0.222, 0.606], [0.2, 0.614], [0.18, 0.608], [0.1695, 0.59], [0.167, 0.56], [0.167, 0.505], [0.174, 0.505],
  ], 72);
  ring(collar, boxwood, [0, 0.5455, 0], 0.2425, 0.0035, 'y', 8, 72);
  ring(collar, boxwood, [0, 0.611, 0], 0.2, 0.004, 'y', 8, 72);
  around(collar, 16, (node) => oval(node, boxwood, [0, 0.574, 0.224], [0.011, 0.006, 0.004], 10));
  for (const s of sides) box(collar, boxwood, [0, 0.607, s * 0.1935], [0.006, 0.014, 0.05], 0.002);

  // One lot: a plate with a raised edge and its word on both faces.
  const lot = (parent: THREE.Group, plate: THREE.Material, edge: THREE.Material, word: THREE.Material | null, p: Vec3, tilt: number, turn = 0) => {
    const one = at(parent, p);
    one.rotation.set(tilt, turn, 0);
    const [w, h, d] = LOT;
    box(one, plate, [0, h / 2, 0], [w, h, d], 0.003);
    for (const s of sides) {
      const face = at(one, [0, h / 2, (s * d) / 2]);
      if (s < 0) face.rotation.y = Math.PI;
      for (const e of sides) {
        box(face, edge, [0, e * (h / 2 - 0.0055), 0.001], [w - 0.004, 0.005, 0.005], 0.0015);
        box(face, edge, [e * (w / 2 - 0.0055), 0, 0.001], [0.005, h - 0.004, 0.005], 0.0015);
      }
      if (word) mesh(face, word, new THREE.PlaneGeometry(w * 0.82, (w * 0.82) / 1.9), [0, 0, 0.0006]);
    }
  };
  const words = [letters('לה׳', 1.9), letters('לעזאזל', 1.9)] as const;
  const burnt = [letters('לה׳', 1.9, '#3a1d08'), letters('לעזאזל', 1.9, '#3a1d08')] as const;

  // The golden pair inside, leaning on the wall of the chamber.
  const golden = solids('golden_goralos');
  for (const i of [0, 1] as const) lot(golden, gold, gold, words[i]!, [i ? -0.086 : 0.086, 0.117, 0.028], -0.34, i ? 0.1 : -0.1);

  // The boxwood pair on a cedar rest in front.
  const early = solids('boxwood_goralos');
  box(early, dark, [0.36, 0.014, 0.17], [0.39, 0.028, 0.145], 0.008);
  box(early, walnut, [0.36, 0.034, 0.192], [0.36, 0.014, 0.018], 0.004);
  box(early, walnut, [0.36, 0.056, 0.128], [0.36, 0.056, 0.016], 0.004);
  for (const i of [0, 1] as const) lot(early, boxwood, walnut, burnt[i]!, [0.36 + (i ? -0.089 : 0.089), 0.03, 0.17], -0.36);

  // Crimson wool over a low rail: ten soft strands, wrapped in the middle and loose at the ends.
  const strip = solids('crimson_wool');
  const rail = at(strip, [-0.36, 0, 0.27]);
  rail.rotation.y = 0.42;
  box(rail, dark, [0, 0.012, 0], [0.3, 0.024, 0.15], 0.007);
  for (const s of sides) turned(rail, walnut, [s * 0.125, 0.02, 0], [[0, 0], [0.018, 0], [0.018, 0.01], [0.009, 0.022], [0.012, 0.09], [0.009, 0.165], [0.016, 0.18], [0.016, 0.2], [0, 0.214]], 20);
  rod(rail, walnut, [-0.125, 0.205, 0], [0.125, 0.205, 0], 0.0085, 0.0085, 16);
  const random = seededRandom(39);
  for (let i = 0; i < 30; i++) {
    const x = (i - 14.5) * 0.0044;
    const lift = (i % 3) * 0.0032;
    const stray = () => (random() - 0.5) * 0.009;
    const yarn = tube(rail, wool, [
      [x * 1.5 + stray(), 0.029 + lift, 0.112 + random() * 0.03],
      [x * 1.35 + stray(), 0.031 + lift, 0.07],
      [x * 1.05 + stray(), 0.085, 0.029 + lift],
      [x * 0.92, 0.16, 0.0165 + lift],
      [x * 0.95, 0.2165 + lift, 0],
      [x * 0.95, 0.165, -0.0155 - lift],
      [x * 1.1 + stray(), 0.1, -0.019 - lift],
      [x * 1.25 + stray(), 0.052 + random() * 0.026, -0.02],
    ], 0.0046, 56);
    // Twisted yarn: light and dark run round each strand.
    const shade = 0.72 + random() * 0.28;
    const spot = yarn.geometry.getAttribute('position');
    const colors = new Float32Array(spot.count * 3);
    for (let k = 0; k < spot.count; k++) {
      const ply = shade * (0.74 + 0.26 * Math.sin((k % 9) * (tau / 8) * 2 + Math.floor(k / 9) * 1.9));
      colors.set([ply, ply, ply], k * 3);
    }
    yarn.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  for (const [y, z] of [[0.118, 0.026], [0.126, 0.025], [0.134, 0.024]] as const) {
    const tie = ring(rail, wool, [0, y, z], 0.056, 0.0048, 'y', 8, 40);
    tie.scale.set(1.16, 0.26, 1);
  }

  return { radius: 1.18, defaultCamera: [0.75, 1.42, 2.25], defaultTarget: [0.02, 0.4, 0.06] };
}

// ---------------------------------------------------------------------------
// Lampstand of Simchas Beis HaSho'evah. Sukkah 5:2–3, 52b. One unit is an amah at a tenth of its size.
// ---------------------------------------------------------------------------

function buildShohevahLampstand({ gold, solids, std, flame }: Bench): Framing {
  const oil = std({ name: 'Olive oil', color: 0xc07a12, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.82, emissive: 0x4a2600, emissiveIntensity: 0.3 });
  const linen = std({ name: 'Twisted linen', color: 0xffffff, roughness: 0.95, vertexColors: true });
  /** The four bowls stand a little off the axes, so that none hides another from the first view. */
  const bearings = [0, 1, 2, 3].map((i) => 0.97 + (i * Math.PI) / 2);
  const turnTo = (parent: THREE.Group, a: number): THREE.Group => {
    const node = at(parent, origin);
    node.rotation.y = a;
    return node;
  };
  const reach = 5.1;
  const seat = 45.6;

  // Shaft: a stepped foot, a fluted column with knops and flowers, and four arms.
  const shaft = solids('shohevah_shaft');
  turned(shaft, gold, origin, [[0, 0], [5.3, 0], [5.4, 0.25], [5.3, 0.75], [4.7, 0.95], [4.6, 1.5], [4.2, 1.75], [3.1, 2.1], [2.95, 2.6], [2.45, 3], [1.75, 4.2], [1.35, 6], [1.3, 6.6], [0, 6.6]], 72);
  for (const [r, y, w] of [[5.36, 0.5, 0.14], [4.66, 1.2, 0.12], [3.05, 2.35, 0.14], [1.4, 5.9, 0.16]] as const) ring(shaft, gold, [0, y, 0], r, w, 'y', 10, 72);
  around(shaft, 24, (node) => oval(node, gold, [0, 1.94, 3.6], [0.34, 0.1, 0.42], 12));
  turned(shaft, gold, origin, [[0, 6.5], [1.12, 6.5], [1.02, 14], [0.94, 24], [0.86, 34], [0.8, 43], [0, 43]], 72, 12);
  for (const [i, y] of [10.5, 19, 27.5, 36].entries()) {
    const r = 1.14 - i * 0.075;
    turned(shaft, gold, [0, y, 0], [[0, 0], [r, 0], [r + 0.34, 0.2], [r + 0.16, 0.42], [r + 0.5, 0.95], [r + 0.5, 1.35], [r + 0.16, 1.85], [r + 0.34, 2.08], [r, 2.28], [0, 2.28]], 48);
    around(shaft, 12, (node) => {
      const petal = oval(node, gold, [0, y + 2.75, r + 0.16], [0.21, 0.62, 0.11], 12);
      petal.rotation.x = 0.36;
      oval(node, gold, [0, y + 1.15, r + 0.5], [0.16, 0.24, 0.1], 10);
    });
  }
  turned(shaft, gold, [0, 42, 0], [[0, 0], [0.82, 0], [1.2, 0.35], [1, 0.7], [1.5, 1.5], [1.62, 2.1], [1.2, 2.7], [0.6, 3.2], [0.7, 3.7], [0.42, 4.2], [0.5, 4.8], [0.2, 5.6], [0, 6]], 48);
  for (const a of bearings) {
    const arm = turnTo(shaft, a);
    tube(arm, gold, [[0, 42.4, 0.9], [0, 41.7, 2.3], [0, 42.2, 4.1], [0, 44, reach], [0, seat, reach]], 0.33, 40);
    tube(arm, gold, [[0, 39.4, 0.8], [0, 39.8, 1.9], [0, 41.4, 2.7]], 0.17, 20);
    for (const [y, z, r] of [[41.78, 2.5, 0.5], [42.95, 4.68, 0.48]] as const) oval(arm, gold, [0, y, z], [r, r, r], 18);
    turned(arm, gold, [0, seat - 1.1, reach], [[0, 0], [0.4, 0], [0.62, 0.3], [0.42, 0.6], [0.8, 1], [0.9, 1.14], [0, 1.14]], 32);
  }

  // Bowls: hollow, each with a lip on the outer side for its wick.
  const bowls = solids('shohevah_bowls');
  const bowlOutside: [number, number][] = [[0.8, 0], [0.95, 0.1], [0.72, 0.34], [1, 0.62], [1.62, 1], [2.12, 1.65], [2.36, 2.5], [2.4, 3.25], [2.56, 3.6], [2.6, 3.85]];
  const oilProfile: [number, number][] = [[0, 0.72], [0.86, 0.74], [1.46, 1.08], [1.95, 1.7], [2.19, 2.5], [2.21, 2.9], [0, 2.9]];
  const wicks = solids('shohevah_oil_wicks');
  bearings.forEach((a, i) => {
    const bowl = at(turnTo(bowls, a), [0, seat, reach]);
    turned(bowl, gold, origin, walled(bowlOutside, 0.15, 0.68), 56);
    for (const [r, y, w] of [[2.37, 2.6, 0.08], [2.42, 3.28, 0.07], [2.54, 3.84, 0.1]] as const) ring(bowl, gold, [0, y, 0], r, w, 'y', 10, 56);
    around(bowl, 16, (node) => {
      tube(node, gold, [[0, 0.72, 1.12], [0, 1.05, 1.7], [0, 1.68, 2.15], [0, 2.4, 2.37]], 0.07, 10);
      oval(node, gold, [0, 2.95, 2.4], [0.2, 0.24, 0.08], 10);
    });
    for (const s of sides) box(bowl, gold, [s * 0.36, 4.02, 2.52], [0.13, 0.36, 0.5], 0.05);

    // Oil almost to the rim, and a wick of three twisted strands.
    const lamp = at(turnTo(wicks, a), [0, seat, reach]);
    turned(lamp, oil, origin, oilProfile, 48);
    const path = new THREE.CatmullRomCurve3([[0, 1.05, -0.5], [0, 1.7, 0.75], [0, 3.15, 1.75], [0, 4.1, 2.38], [0, 4.55, 2.85], [0, 5, 2.96]].map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    for (let k = 0; k < 3; k++) {
      const strand = new THREE.CatmullRomCurve3(Array.from({ length: 49 }, (_, j) => {
        const f = j / 48;
        const turn = f * 26 + (k * tau) / 3;
        const t = path.getTangentAt(f);
        return path.getPointAt(f)
          .add(new THREE.Vector3(Math.cos(turn) * 0.15, 0, 0))
          .addScaledVector(new THREE.Vector3(0, t.z, -t.y), Math.sin(turn) * 0.15);
      }));
      const rope = new THREE.TubeGeometry(strand, 110, 0.15, 8);
      const height = rope.getAttribute('position');
      const colors = new Float32Array(height.count * 3);
      for (let j = 0; j < height.count; j++) {
        const pale = 1 - 0.95 * smooth(4.45, 4.85, height.getY(j));
        colors.set([0.9 * pale, 0.8 * pale, 0.62 * pale], j * 3);
      }
      rope.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      mesh(lamp, linen, rope);
    }
    const z = reach + 2.96;
    flame('shohevah_oil_wicks', [Math.sin(a) * z, seat + 4.85, Math.cos(a) * z], 1.3, i + 3, [Math.sin(a) * 0.1, Math.cos(a) * 0.1]);
  });

  // Ladders: each leans from the pavement to the lip of its bowl.
  const ladders = solids('shohevah_ladders');
  for (const a of bearings) {
    const ladder = turnTo(ladders, a);
    const [foot, head] = [new THREE.Vector3(0, 0.1, 12.6), new THREE.Vector3(0, seat + 3.4, reach + 2.85)];
    for (const s of sides) {
      rod(ladder, gold, [s * 0.86, foot.y, foot.z], [s * 0.74, head.y + 1.6, head.z - 0.25], 0.17, 0.14, 10);
      oval(ladder, gold, [s * 0.74, head.y + 1.7, head.z - 0.27], [0.24, 0.28, 0.24], 12);
      oval(ladder, gold, [s * 0.86, 0.14, foot.z], [0.3, 0.14, 0.36], 12);
    }
    for (let k = 1; k < 43; k++) {
      const p = foot.clone().lerp(head, k / 43);
      const half = THREE.MathUtils.lerp(0.86, 0.74, k / 43);
      rod(ladder, gold, [-half, p.y, p.z], [half, p.y, p.z], 0.09, 0.09, 8);
    }
  }

  // The jug that a young Kohen has set down.
  const jug = at(solids('shohevah_pitcher'), [3.6, 0, 10.4]);
  jug.rotation.y = -0.5;
  turned(jug, gold, origin, walled([[1.05, 0], [1.2, 0.1], [1.15, 0.32], [0.86, 0.5], [1.1, 0.8], [1.66, 1.5], [1.9, 2.4], [1.78, 3.2], [1.3, 4], [0.86, 4.5], [0.76, 4.95], [0.84, 5.4], [1.06, 5.75], [1.1, 5.9]], 0.11, 0.62), 56);
  for (const [r, y, w] of [[1.87, 2.02, 0.06], [1.89, 2.75, 0.06], [0.8, 4.75, 0.08], [1.08, 5.88, 0.07], [0.88, 0.5, 0.07]] as const) ring(jug, gold, [0, y, 0], r, w, 'y', 10, 48);
  around(jug, 14, (node) => oval(node, gold, [0, 2.38, 1.88], [0.24, 0.27, 0.07], 12));
  tube(jug, gold, [[-1.0, 5.6, 0], [-1.75, 5.75, 0], [-2.35, 4.9, 0], [-2.25, 3.8, 0], [-1.62, 3.3, 0]], 0.19, 36);
  oval(jug, gold, [-1.8, 5.85, 0], [0.25, 0.2, 0.25], 12);
  mesh(jug, gold, hollowSweep(
    new THREE.CatmullRomCurve3([new THREE.Vector3(0.86, 4.9, 0), new THREE.Vector3(1.3, 5.3, 0), new THREE.Vector3(1.95, 5.95, 0)]),
    [0, 1], [14, 24], (f) => 0.42 - 0.16 * f, (f) => 0.34 - 0.15 * f));
  turned(jug, oil, origin, [[0, 0.64], [0.9, 0.7], [1.5, 1.5], [1.76, 2.4], [1.64, 3.2], [1.2, 3.95], [0, 3.95]], 40);

  return { radius: 1.08, defaultCamera: [2.35, 2.25, 3.95], defaultTarget: [0, 1.2, 0] };
}

// ---------------------------------------------------------------------------
// Sacred measures. Menachos 9:1–3. One unit is an amah, and the vessels are drawn in centimetres.
// ---------------------------------------------------------------------------

const CM = 0.01 / AMAH;
/** A Revi'is of 86.4 cm³ goes with the amah of 48 cm. A Log is four, a Hin is twelve Log, and an Issaron holds 43.2 eggs. */
const LOG_CM3 = 345.6;
const HIN_CM3 = 12 * LOG_CM3;
const ISSARON_CM3 = 7.2 * LOG_CM3;
const HIN_RADIUS = 7.6;

/** Inner radius and depth of a straight vessel of this volume, in the proportions of the pattern. */
const gauge = (volume: number, pattern: number, patternRadius: number) => {
  const r = patternRadius * Math.cbrt(volume / pattern);
  return { r, h: volume / (Math.PI * r * r) };
};

function buildSacredMeasures({ m, gold, solids, std }: Bench): Framing {
  const silver = m.silverVessel;
  const bronze = m.corinthianBronze;
  const flour = std({ name: 'Fine flour', color: 0xfbf3e2, roughness: 1 });
  const deck = 0.2;

  // Table: two steps of marble with a raised round for the Hin.
  const plinth = solids('measure_plinth');
  box(plinth, m.avneiShish, [0, 0.035, 0.02], [1.98, 0.07, 0.84], 0.012);
  box(plinth, m.avneiKachal, [0, 0.1, 0.02], [1.84, 0.07, 0.7], 0.012);
  box(plinth, m.avneiShish, [0, 0.166, 0.02], [1.94, deck - 0.132, 0.8], 0.014);
  frame(plinth, gold, 0.1, 1.855, 0.715, 0.014, 0.012);
  turned(plinth, m.avneiKachal, [0, deck - 0.004, -0.1], [[0, 0], [0.255, 0], [0.26, 0.012], [0.245, 0.026], [0.21, 0.034], [0, 0.034]], 64);

  const stand = (part: string, x: number, z: number, y = deck + 0.001): THREE.Group => {
    const g = at(solids(part), [x, y, z]);
    g.scale.setScalar(CM);
    return g;
  };
  /** A straight wall keeps the marks true. Only the outside carries ornament. The floor of the bore is at y = 1. */
  const vessel = (g: THREE.Group, mat: THREE.Material, { r, h }: { r: number; h: number }, wall: number) => {
    const [R, top] = [r + wall, 1 + h];
    turned(g, mat, origin, [
      [0, 0], [R * 0.93, 0], [R + wall * 1.6, 0.15], [R + wall * 1.6, 0.75], [R + wall * 0.4, 1.1], [R, 1.5], [R, top - 1.1],
      [R + wall * 0.9, top - 0.55], [R + wall * 1.1, top - 0.15], [R + wall * 0.5, top], [r + wall * 0.2, top], [r, top - 0.12], [r, 1], [0, 1],
    ], 48);
    ring(g, gold, [0, top - 0.5, 0], R + wall * 0.95, wall * 0.42, 'y', 8, 48);
    ring(g, gold, [0, 0.45, 0], R + wall * 1.6, wall * 0.4, 'y', 8, 48);
    return { R, top };
  };
  const ear = (g: THREE.Group, mat: THREE.Material, R: number, h: number, turn: number, gauge_: number) => {
    const node = at(g, origin);
    node.rotation.y = turn;
    tube(node, mat, [[0, 1 + h * 0.8, R - 0.1], [0, 1 + h * 0.88, R + h * 0.14], [0, 1 + h * 0.68, R + h * 0.24], [0, 1 + h * 0.42, R + h * 0.15], [0, 1 + h * 0.34, R - 0.05]], gauge_, 32);
    for (const y of [0.8, 0.34]) oval(node, mat, [0, 1 + h * y, R + 0.02], [gauge_ * 2, gauge_ * 2.2, gauge_ * 0.9], 14);
  };

  // Hin.
  const hinSize = gauge(HIN_CM3, HIN_CM3, HIN_RADIUS);
  const lift = deck + 0.032; // Just clear of the round, whose top is at deck + 0.03.
  const hin = stand('hin_vessel', 0, -0.1, lift);
  const { R, top } = vessel(hin, silver, hinSize, 0.5);
  for (const y of [4.2, 4.9, top - 3.6, top - 2.9]) ring(hin, gold, [0, y, 0], R + 0.02, 0.13, 'y', 6, 48);
  around(hin, 18, (node) => {
    tube(node, silver, [[0, 5.6, R], [0, 9.5, R + 0.22], [0, 14, R + 0.22], [0, top - 4.5, R]], 0.2, 14);
    oval(node, gold, [0, top - 4.5, R + 0.02], [0.5, 0.72, 0.24], 12);
    oval(node, gold, [0, 5.6, R + 0.02], [0.34, 0.46, 0.2], 10);
  });
  // Two handles in line with the wall, clear of the first view.
  for (const turn of [-0.86, Math.PI - 0.86]) ear(hin, gold, R, hinSize.h, turn, 0.42);

  // Following Tanna Kamma & Rambam (Menachos 9:2; Klei HaMikdash 1:17–18), the Hin is an unmarked whole vessel
  // preserved from Moshe's Shemen HaMishchah, paired with six separate smaller liquid vessels (never blended with
  // Rabbi Elazar bar Tzadok's internal graduation marks).

  // Half, third and quarter of a Hin behind; Log, half Log and Revi'is in front.
  const smaller: readonly (readonly [logs: number, x: number, z: number])[] = [
    [6, -0.43, -0.13], [4, -0.675, -0.13], [3, -0.885, -0.13], [1, -0.4, 0.235], [0.5, -0.585, 0.235], [0.25, -0.74, 0.235],
  ];
  for (const [logs, x, z] of smaller) {
    const size = gauge(logs * LOG_CM3, HIN_CM3, HIN_RADIUS);
    const wall = 0.22 + 0.04 * logs ** 0.6;
    const g = stand('liquid_set', x, z);
    const cup = vessel(g, silver, size, wall);
    ear(g, gold, cup.R, size.h, Math.PI * 0.72, 0.13 + 0.05 * Math.sqrt(logs));
    ring(g, gold, [0, 1 + size.h * 0.5, 0], cup.R + 0.02, 0.05 + 0.02 * Math.sqrt(logs), 'y', 6, 40);
    around(g, 12, (node) => oval(node, silver, [0, 1 + size.h * 0.26, cup.R], [cup.R * 0.12, size.h * 0.13, wall * 0.45], 12));
  }

  // Issaron and half Issaron, filled level with flour.
  for (const [volume, x, z] of [[ISSARON_CM3, 0.48, -0.1], [ISSARON_CM3 / 2, 0.82, 0.06]] as const) {
    const size = gauge(volume, ISSARON_CM3, 8.9);
    const g = stand('dry_set', x, z);
    const tub = vessel(g, bronze, size, 0.46);
    for (const s of [0, Math.PI]) ear(g, gold, tub.R, size.h, s + 1.1, 0.3);
    around(g, 20, (node) => oval(node, gold, [0, 1 + size.h * 0.46, tub.R], [0.62, size.h * 0.2, 0.2], 12));
    for (const y of [0.2, 0.72]) ring(g, gold, [0, 1 + size.h * y, 0], tub.R + 0.02, 0.13, 'y', 6, 44);
    const crest = 1 + size.h;
    const surface = new Skin().sheet(14, 48, (i, j, p, n) => {
      const [r, a] = [(size.r - 0.04) * (i / 14), (tau * j) / 48];
      const soft = (q: number) => crest - 0.14 + 0.09 * Math.sin(q * 0.9 + 1) * Math.cos(a * 3 + q) * (q / size.r);
      p.set(r * Math.cos(a), soft(r), r * Math.sin(a));
      n.set(-Math.cos(a) * (soft(r + 0.05) - soft(r)) * 20, 1, -Math.sin(a) * (soft(r + 0.05) - soft(r)) * 20);
    });
    mesh(g, flour, surface.build());
    turned(g, flour, origin, [[0, 1.02], [size.r - 0.04, 1.02], [size.r - 0.04, crest - 0.17]], 40);
  }

  return { radius: 1.2, defaultCamera: [1.2, 1.5, 2.35], defaultTarget: [0, 0.32, 0] };
}

// ---------------------------------------------------------------------------
// Shemen HaMishchah (Klei HaMikdash 1:1–11; Beis HaBechirah 4:1)
// ---------------------------------------------------------------------------

function buildShemenHaMishchah({ m, gold, solids, std, letters }: Bench): Framing {
  const silver = m.silverVessel;
  const bronze = m.corinthianBronze;
  const oil = std({
    name: 'Anointing oil',
    color: 0xdca52a,
    roughness: 0.12,
    metalness: 0.08,
    transparent: true,
    opacity: 0.86,
  });
  const spiceColors = [0x6e3b1f, 0x8f4c24, 0xa87d3c, 0x5c3e26] as const;
  const deck = 0.2;

  // 1. Stepped marble preparation plinth
  const plinth = solids('anointing_table');
  box(plinth, m.avneiShish, [0, 0.035, 0.02], [2.18, 0.07, 1.24], 0.012);
  box(plinth, m.avneiKachal, [0, 0.1, 0.02], [2.04, 0.07, 1.1], 0.012);
  box(plinth, m.avneiShish, [0, 0.166, 0.02], [2.12, deck - 0.132, 1.18], 0.014);
  frame(plinth, gold, 0.1, 2.05, 1.11, 0.014, 0.012);

  // 2. Bronze decanting cauldron (Yoreh) at center back
  const cauldron = solids('decanting_cauldron');
  const cx = 0;
  const cz = -0.24;
  turned(
    cauldron,
    bronze,
    [cx, deck, cz],
    [
      [0, 0], [0.2, 0], [0.215, 0.03], [0.17, 0.06],
      [0.275, 0.17], [0.295, 0.33], [0.26, 0.42], [0.295, 0.46],
      [0.275, 0.48], [0.24, 0.46], [0.25, 0.33], [0.23, 0.17],
      [0.16, 0.08], [0, 0.08],
    ],
    44,
  );
  ring(cauldron, gold, [cx, deck + 0.33, cz], 0.297, 0.013, 'y', 6, 44);
  ring(cauldron, gold, [cx, deck + 0.46, cz], 0.295, 0.014, 'y', 6, 44);
  for (const s of sides) {
    const h = at(cauldron, [cx + s * 0.285, deck + 0.33, cz]);
    tube(h, gold, [[0, 0.05, 0], [s * 0.075, 0.02, 0], [s * 0.075, -0.075, 0], [0, -0.095, 0]], 0.015, 18);
  }
  // Golden steeped oil surface inside the cauldron
  turned(cauldron, oil, [cx, deck, cz], [[0, 0.34], [0.246, 0.34], [0.246, 0.36], [0, 0.36]], 36);

  // 3. Golden cylindrical-necked flask (Tzlachis Shemen HaMishchah) in foreground center
  const flask = solids('anointing_flask');
  const fx = 0;
  const fz = 0.24;
  turned(
    flask,
    gold,
    [fx, deck, fz],
    [
      [0, 0], [0.115, 0], [0.125, 0.028], [0.095, 0.058],
      [0.15, 0.13], [0.155, 0.25], [0.118, 0.33], [0.062, 0.39],
      [0.058, 0.56], [0.072, 0.585], [0.07, 0.605], [0.048, 0.605],
      [0.048, 0.39], [0, 0.39],
    ],
    44,
  );
  // Domed stopper & collar rings
  turned(
    flask,
    gold,
    [fx, deck + 0.6, fz],
    [[0, 0], [0.052, 0], [0.05, 0.032], [0.026, 0.058], [0.032, 0.082], [0, 0.098]],
    28,
  );
  for (const ry of [0.14, 0.26, 0.4, 0.56]) {
    const r = ry < 0.3 ? 0.157 : 0.064;
    ring(flask, silver, [fx, deck + ry, fz], r, 0.01, 'y', 6, 36);
  }
  for (const s of sides) {
    const h = at(flask, [fx + s * 0.058, deck + 0.44, fz]);
    tube(h, gold, [[0, 0.06, 0], [s * 0.082, 0.03, 0], [s * 0.1, -0.09, 0], [s * 0.088, -0.19, 0]], 0.012, 18);
  }
  // Inner oil core visible in X-Ray mode
  turned(flask, oil, [fx, deck + 0.05, fz], [[0, 0], [0.114, 0], [0.124, 0.18], [0.044, 0.33], [0, 0.33]], 28);

  // 4. One-Hin olive oil amphora (left side)
  const amphora = solids('hin_oil_amphora');
  const ax = -0.68;
  const az = -0.02;
  turned(
    amphora,
    silver,
    [ax, deck, az],
    [
      [0, 0], [0.135, 0], [0.145, 0.03], [0.115, 0.065],
      [0.19, 0.17], [0.205, 0.32], [0.155, 0.44], [0.085, 0.52],
      [0.088, 0.6], [0.118, 0.64], [0.102, 0.655], [0.072, 0.6],
      [0.07, 0.51], [0, 0.51],
    ],
    44,
  );
  ring(amphora, gold, [ax, deck + 0.25, az], 0.208, 0.012, 'y', 6, 40);
  ring(amphora, gold, [ax, deck + 0.52, az], 0.09, 0.012, 'y', 6, 36);
  for (const s of sides) {
    const h = at(amphora, [ax, deck + 0.56, az]);
    tube(h, gold, [[s * 0.086, 0.01, 0], [s * 0.22, -0.04, 0], [s * 0.23, -0.22, 0], [s * 0.18, -0.32, 0]], 0.014, 20);
  }
  const hinInk = letters('הין', 1.8, '#8a6216');
  if (hinInk) {
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.095), hinInk);
    plaque.position.set(ax, deck + 0.31, az + 0.212);
    amphora.add(plaque);
  }

  // 5. Four measured spice vessels (Mor 500, Kinamon 500, Kaneh Bosem 250, Kiddah 500)
  const spices = solids('spice_vessels');
  const specs: readonly { label: string; x: number; z: number; scale: number; color: number }[] = [
    { label: 'מור', x: 0.5, z: -0.2, scale: 1.0, color: spiceColors[0] },
    { label: 'קינמון', x: 0.84, z: -0.2, scale: 1.0, color: spiceColors[1] },
    { label: 'קנה בושם', x: 0.5, z: 0.18, scale: 0.79, color: spiceColors[2] },
    { label: 'קידה', x: 0.84, z: 0.18, scale: 1.0, color: spiceColors[3] },
  ];
  for (const sp of specs) {
    const sc = sp.scale;
    const spiceMat = std({ name: `Spice ${sp.label}`, color: sp.color, roughness: 0.96 });
    turned(
      spices,
      bronze,
      [sp.x, deck, sp.z],
      [
        [0, 0], [0.095 * sc, 0], [0.115 * sc, 0.05 * sc],
        [0.12 * sc, 0.2 * sc], [0.132 * sc, 0.23 * sc], [0.114 * sc, 0.235 * sc],
        [0.104 * sc, 0.19 * sc], [0, 0.19 * sc],
      ],
      32,
    );
    ring(spices, gold, [sp.x, deck + 0.19 * sc, sp.z], 0.122 * sc, 0.008, 'y', 5, 32);
    // Heaped spice mound inside each measured bowl
    turned(
      spices,
      spiceMat,
      [sp.x, deck + 0.19 * sc, sp.z],
      [[0, 0], [0.102 * sc, 0], [0.08 * sc, 0.036 * sc], [0.038 * sc, 0.068 * sc], [0, 0.082 * sc]],
      24,
    );
    const spInk = letters(sp.label, 2.2, '#f5d982');
    if (spInk) {
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.072), spInk);
      plaque.position.set(sp.x, deck + 0.044, sp.z + 0.13 * sc + 0.014);
      plaque.rotation.x = -0.35;
      spices.add(plaque);
    }
  }

  // 6. Anointing pattern plaques: Kohen Gadol Chi (כ) vs. Davidic King crown circle
  const diag = solids('anointing_diagram');
  const pz = 0.48;
  // Left plaque: Kohen Gadol Chi-shaped forehead mark
  const chiPlaque = at(diag, [-0.34, deck, pz]);
  box(chiPlaque, m.avneiKachal, [0, 0.012, 0], [0.26, 0.024, 0.14], 0.006);
  frame(chiPlaque, gold, 0.014, 0.25, 0.13, 0.024, 0.008);
  rod(chiPlaque, gold, [-0.042, 0.027, -0.036], [0.042, 0.027, 0.036], 0.008, 0.008, 10);
  rod(chiPlaque, gold, [0.042, 0.027, -0.036], [-0.042, 0.027, 0.036], 0.008, 0.008, 10);
  const chiInk = letters('כהן גדול', 2.4, '#8a6216');
  if (chiInk) {
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.052), chiInk);
    label.position.set(0, 0.003, 0.102);
    label.rotation.x = -Math.PI / 2;
    chiPlaque.add(label);
  }
  // Right plaque: Davidic King crown-circle mark
  const crownPlaque = at(diag, [0.34, deck, pz]);
  box(crownPlaque, m.avneiKachal, [0, 0.012, 0], [0.26, 0.024, 0.14], 0.006);
  frame(crownPlaque, gold, 0.014, 0.25, 0.13, 0.024, 0.008);
  ring(crownPlaque, gold, [0, 0.027, 0], 0.04, 0.008, 'y', 8, 28);
  const kingInk = letters('מלך', 1.6, '#8a6216');
  if (kingInk) {
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.052), kingInk);
    label.position.set(0, 0.003, 0.102);
    label.rotation.x = -Math.PI / 2;
    crownPlaque.add(label);
  }

  return { radius: 1.32, defaultCamera: [0.65, 1.54, 2.52], defaultTarget: [0.02, 0.34, 0.02] };
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

/** Metres for one unit of each builder, with the scale of the studio. */
const VESSELS: Readonly<Record<ExtraServiceKliId, readonly [unit: number, build: (bench: Bench) => Framing]>> = {
  magrefah: [AMAH * 2, buildMagrefah],
  thirteen_shofaros: [AMAH, buildThirteenShofaros],
  kalpi_goralos: [AMAH * 3, buildKalpi],
  shohevah_lampstands: [AMAH * 0.1, buildShohevahLampstand],
  sacred_measures: [AMAH * 2, buildSacredMeasures],
  shemen_hamishchah: [AMAH * 2, buildShemenHaMishchah],
};

export function buildExtraServiceVessel(
  id: ExtraServiceKliId,
  materials: MaterialLibrary,
  registerPart: RegisterExtraPart,
  addEffect: (effect: AnimatedEffect) => void,
): ExtraServiceVessel {
  const [unit, build] = VESSELS[id];
  const { bench, finish } = createBench(id, materials, unit, addEffect);
  return finish(registerPart, build(bench));
}
