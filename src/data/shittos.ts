import type { Vec3 } from './dimensions'
import { baseLang } from './i18n'
import type { Lang } from './i18n'
import { DEFAULT_SHITTAH, LEGACY_KIYOR_PEDESTAL, registerShittos } from './shittahDefaults'
import type { ShittahOptions, ShittahPresetId } from './shittahDefaults'

export { DEFAULT_SHITTAH, SHITTAH_COUPLINGS, coupledShittah } from './shittahDefaults'
export type { MaasehChoshevWeaveOption, ShittahOptions, ShittahPresetId } from './shittahDefaults'

interface PresetText {
  name: string
  summary: string
  citations: readonly string[]
}

export interface ShittahPreset {
  id: ShittahPresetId
  readonly parent?: ShittahPresetId
  options: ShittahOptions
  en: PresetText
  he: PresetText
}

// Each preset is a study comparison. Its names identify starting points, not
// rulings by the named authors on every independent question. Each summary
// says which readings come from the named commentary.
export const SHITTAH_PRESETS: readonly ShittahPreset[] = [
  {
    id: 'rambam_yechezkel',
    options: { ...DEFAULT_SHITTAH },
    en: {
      name: 'Rambam and Yechezkel',
      summary: 'The prophetic court with Rambam’s straight Menorah branches, 72 Me’il bells, south ramp, partial Yesod, and twelve Ulam steps per Rashi and Hilchos Beis HaBechirah. For the Second House it keeps the plain reading of Middos. The Rambam’s own drawings of it are separate choices.',
      citations: ['Yechezkel 40:47–49', 'Rambam, Commentary to Menachos 3:7', 'Rambam, Hilchos Beis HaBechirah 6:4', 'Rambam, Hilchos Klei HaMikdash 9:4'],
    },
    he: {
      name: 'הרמב״ם ויחזקאל',
      summary: 'חצר המקדש שבחזון יחזקאל, קני מנורה ישרים ושבעים ושנים פעמונים כדברי הרמב״ם, ושתים עשרה מעלות לאולם כדברי רש״י והלכות בית הבחירה. בבית שני נשמר פשט משנת מדות, וציורי הרמב״ם לבית שני הם בחירות נפרדות.',
      citations: ['יחזקאל מ, מז–מט', 'רמב״ם פירוש המשנה למנחות ג, ז', 'רמב״ם הלכות בית הבחירה ו, ד', 'רמב״ם הלכות כלי המקדש ט, ד'],
    },
  },
  {
    id: 'rambam_rebbe',
    parent: 'rambam_yechezkel',
    options: {
      ...DEFAULT_SHITTAH,
      outerCourt: 'soreg_chel',
      ezrasNashim: 'included',
      evenHashtiyah: 'rambam_west',
      taimPlan: 'rambam_nested',
      lionFootprint: 'rambam_taper',
      menorahGoblets: 'inverted_rambam',
      tzitzCords: 'two_cords',
      ephodSilhouette: 'rambam_back_vest',
      chelGeometry: 'rambam_rampart',
      kiyorMuchni: 'rambam_holding_tank',
      evenHaMaalosPlacement: 'compact_plinth',
      pinchasChavitinPlacement: 'nikanor_gatehouse_bays',
      shlishiUlamPortalWidth: 'rambam_20_amos',
      maasehChoshevWeave: 'rambam_matched_faces',
    },
    en: {
      name: 'Rambam & The Rebbe · Beis HaBechirah',
      summary: 'Rambam’s Hilchos Beis HaBechirah blueprint as expounded in the Lubavitcher Rebbe’s Likkutei Sichos: straight diagonal Menorah with conical inverted goblets and 3-legged base, 12 Ulam steps, a 20-amah Ulam doorway, Ezras Nashim with 4 unroofed corner chambers and 15 semicircular steps, Soreg & Chel, south Kevesh, partial Yesod, and 72 bells — uniting the Heavenly Temple’s descent with King Moshiach’s earthly completion. The Ezras Nashim is a schematic adaptation, 86 × 135 amos, fitted into the court of Yechezkel’s vision.',
      citations: ['Rambam, Hilchos Beis HaBechirah 1:4, 3:1–12, 4:1, 4:8, 5:1–9, 6:1–4', 'Mishnah Middos 2:5–6 · Sukkah 51b', 'Rambam, Hilchos Melachim 11:1 · Sukkah 41a', 'Likkutei Sichos Vol. 11 p. 181; Vol. 18; Vol. 21 Terumah pp. 164–171; Vol. 29 Re’eh; Vol. 39', 'Kuntres Beis Rabbeinu Sh’b’Bavel (5752) · Megillah 29a'],
    },
    he: {
      name: 'הרמב״ם והרבי · הלכות בית הבחירה',
      summary: 'תבנית הלכות בית הבחירה לרמב״ם על פי ביאורי הרבי מליובאוויטש בליקוטי שיחות: מנורה בקנים ישרים, גביעים הפוכים מחודדים ושלוש רגליים, שתים עשרה מעלות לאולם, פתח אולם רחב עשרים אמה, עזרת נשים ובה ארבע לשכות וט״ו מעלות עגולות, סורג וחיל, כבש בדרום, יסוד חלקי ושבעים ושנים פעמונים — בשילוב ירידת בית המקדש של מעלה עם בנייתו והשלמתו בידי מלך המשיח. עזרת הנשים היא התאמה סכמטית, 86 על 135 אמה, בתוך החצר שבחזון יחזקאל.',
      citations: ['רמב״ם הלכות בית הבחירה א, ד; ג, א–יב; ד, א; ד, ח; ה, א–ט; ו, א–ד', 'משנה מדות ב, ה–ו · בבלי סוכה נא ע״ב', 'רמב״ם הלכות מלכים יא, א · בבלי סוכה מא ע״א', 'ליקוטי שיחות חלק יא עמ׳ 181; חלק יח; חלק כא תרומה עמ׳ 164–171; חלק כט ראה; חלק לט', 'קונטרס בית רבינו שבבבל (תשנ״ב) · בבלי מגילה כט ע״א'],
    },
  },
  {
    id: 'raavad_hasagos',
    parent: 'rambam_yechezkel',
    options: {
      ...DEFAULT_SHITTAH,
      meilCut: 'raavad_unsplit',
      outerAltarHeight: 'rashi_54',
      vesselOrientation: 'east_west',
      argamanHue: 'raavad_purple',
      choshenUrimMode: 'rashi_yeshurun_glow',
      sheniAzarahTimber: 'raavad_wood_panel',
    },
    en: {
      name: 'Ra’avad · Hasagos on Rambam',
      summary: 'Glosses of the Ra’avad on Hilchos Beis HaBechirah and Klei HaMikdash: the Menorah and the Shulchan both along the length of the House, a Me’il without a split, Argaman woven of two species or three colours, and wood allowed outside the court of the Kohanim. For comparison it adds two readings from other sources: Rabbi Yehudah’s Outer Altar measured in amos of six tefachim only (54 tefachim to the hearth, 60 with horns; Keilim 17:10, Menachos 97a–98a), and “Shivtei Yeshurun” (Yoma 73b) with the shining letters that Ramban describes.',
      citations: ['Ra’avad on Hilchos Beis HaBechirah 1:9, 3:12', 'Ra’avad on Hilchos Klei HaMikdash 8:13, 9:2–3', 'Mishnah Keilim 17:10 · Menachos 97a–98a · Yoma 73b · Ramban on Shemos 28:30'],
    },
    he: {
      name: 'הראב״ד · השגות על הרמב״ם',
      summary: 'השגות הראב״ד על הלכות בית הבחירה וכלי המקדש: המנורה והשולחן שניהם לאורך הבית, מעיל שלם שאינו חלוק, ארגמן ארוג משני מינים או משלושה צבעים, ועץ מותר מחוץ לעזרת כוהנים. לשם השוואה נוספו שתי שיטות ממקורות אחרים: גובה המזבח החיצון לפי רבי יהודה באמות בנות שישה טפחים בלבד (54 טפחים עד המערכה, 60 עם הקרנות; משנה כלים יז, י; מנחות צז ע״א–צח ע״א), ו״שבטי ישורון״ (יומא עג ע״ב) באותיות מאירות כפירוש הרמב״ן.',
      citations: ['ראב״ד על הלכות בית הבחירה א, ט; ג, יב', 'ראב״ד על הלכות כלי המקדש ח, יג; ט, ב–ג', 'משנה כלים יז, י · בבלי מנחות צז ע״א–צח ע״א · בבלי יומא עג ע״ב · רמב״ן על שמות כח, ל'],
    },
  },
  {
    id: 'rashi_middos',
    options: {
      ...DEFAULT_SHITTAH, outerCourt: 'soreg_chel', meilBells: 'rashi_36', kolehOrev: 'rashi_plates',
      ritzpah: 'on_columns', westernBuilding: 'open_yard',
      sukkosAravahCircuit: 'rashi_aravah',
      mishkanCourtyardMasach: 'inline_rolled',
      mishkanDegalim: 'rashi_colors',
      mishkanAltarHeight: 'r_yose_10',
      ezrasNashimGallery: 'four_sides',
      soregMaterial: 'wooden_slats',
      altarHornsHollow: 'rashi_solid',
    },
    en: {
      name: 'Rashi and Middos',
      summary: 'Rashi counts twelve steps, keeps the altar ramp in the south, raises the Ritzpah like a gallery and reads the Binyan as the House with its cells. The Soreg comes from Middos and the 36 bells from Rabbi Dosa.',
      citations: ['Rashi on Yechezkel 40:17, 40:49, 41:12, 43:17', 'Mishnah Middos 2:3, 3:6', 'Zevachim 88b'],
    },
    he: {
      name: 'רש״י ומשנה מדות',
      summary: 'רש״י מונה שתים עשרה מעלות, מעמיד את הכבש בדרום, מפרש את הרצפה כעלייה וכגזוזטרא ואת הבניין כבית עם תאיו. הסורג מן המשנה, ושלושים ושישה פעמונים מעדות רבי דוסא.',
      citations: ['רש״י על יחזקאל מ, יז; מ, מט; מא, יב; מג, יז', 'משנה מדות ב, ג וכן ג, ו', 'בבלי זבחים פח ע״ב'],
    },
  },
  {
    id: 'tosefos_yom_tov',
    parent: 'rashi_middos',
    options: { ...DEFAULT_SHITTAH, outerCourt: 'soreg_chel', ezrasNashim: 'included', paroches: 'offset', devirCeiling: 'amos_40', sheniAzarahGates: 'abba_yosi_13', ulamRovadin: 'tyt_four_flights', shlishiUlamPortalWidth: 'rambam_20_amos' },
    en: {
      name: 'Tosefos Yom Tov · Middos',
      summary: 'The measures of Middos in the prophetic plan. The doubt about the Amah Traksin leads to two curtains, the ceiling stands forty amos high, and the doorway of the Ulam is twenty amos wide. The Yesod stays partial on the east and south. The Second House has the thirteen Azarah gates of Abba Yosi ben Chanan.',
      citations: ['Tosefos Yom Tov on Middos 2:1, 3:1, 4:7', 'Mishnah Middos 2:3, 2:6, 3:6–7, 4:6', 'Mishnah Yoma 5:1', 'Mishnah Shekalim 6:3'],
    },
    he: {
      name: 'תוספות יום טוב · מדות',
      summary: 'מידות המשנה בתוך תבנית החזון. מספק אמה טרקסין נתלות שתי פרוכות, התקרה בגובה ארבעים אמה, ופתח האולם רחב עשרים אמה. היסוד אינו שלם במזרח ובדרום. בבית שני שלושה עשר שערי עזרה כדעת אבא יוסי בן חנן.',
      citations: ['תוספות יום טוב על מדות ב, א; ג, א; ד, ז', 'משנה מדות ב, ג; ב, ו; ג, ו–ז; ד, ו', 'משנה יומא ה, א', 'משנה שקלים ו, ג'],
    },
  },
  {
    // The id is kept so that old links still open this preset. It is a study comparison and is not attributed to any authority.
    id: 'gra_chazon_ish',
    parent: 'rambam_yechezkel',
    options: { ...DEFAULT_SHITTAH, harHaBayisScale: 'kanim_500' },
    en: {
      name: 'Study of measures · reeds and amos',
      summary: 'Compare reeds with amos at the same metric conversion: the boundary of Har HaBayis is drawn as 500 reeds of six amos, and every other choice keeps its default reading.',
      citations: ['Yechezkel 40:5, 42:15–20', 'Metzudas David on Yechezkel 42:16', 'Malbim on Yechezkel 42:20'],
    },
    he: {
      name: 'עיון במידות · קנים ואמות',
      summary: 'השוואת קנים לאמות לפי אותו שיעור אמה: גבול הר הבית משורטט כחמש מאות קנים בני שש אמות, ושאר הבחירות נשארות כברירת המחדל.',
      citations: ['יחזקאל מ, ה וכן מב, טו–כ', 'מצודת דוד על יחזקאל מב, טז', 'מלבי״ם על יחזקאל מב, כ'],
    },
  },
  {
    id: 'radak',
    parent: 'rashi_middos',
    options: {
      ...DEFAULT_SHITTAH, keveshDirection: 'east', incenseAltar: 'yechezkel_2x2x3',
      ritzpah: 'on_columns', westernBuilding: 'open_yard',
    },
    en: {
      name: 'Radak',
      summary: 'The ascent of the altar faces east, and Radak allows that it was built as a ramp. He keeps a mount of 500 amos, sees an upper Ritzpah on columns, and identifies Yechezkel’s 2 × 2 × 3 amos wooden-core altar (wholly overlaid with pure gold per Chagigah 27a and Radak) as the inner incense altar. He mentions twelve steps only for the Second Temple.',
      citations: ['Radak on Yechezkel 40:17, 40:49, 41:12, 41:22, 42:16, 43:17', 'Bavli Chagigah 27a'],
    },
    he: {
      name: 'רד״ק',
      summary: 'מעלות המזבח פונות למזרח, ואפשר שהן עשויות ככבש. הר הבית חמש מאות אמה, רצפה עליונה על עמודים, ומזבח 2 × 2 × 3 האמות שביחזקאל (ליבת עץ המצופה כולה זהב טהור לפי חגיגה כז ע״א ורד״ק) הוא מזבח הקטורת הפנימי. שתים עשרה מעלות הוא מזכיר רק לגבי בית שני.',
      citations: ['רד״ק על יחזקאל מ, יז; מ, מט; מא, יב; מא, כב; מב, טז; מג, יז', 'בבלי חגיגה כז ע״א'],
    },
  },
  {
    id: 'metzudos',
    parent: 'rashi_middos',
    options: { ...DEFAULT_SHITTAH, altarYesod: 'all_round', ritzpah: 'on_columns', harHaBayisScale: 'kanim_500', westernBuilding: 'open_yard' },
    en: {
      name: 'Metzudos',
      summary: 'Metzudas David allows that the future Yesod surrounds the whole altar, with the ramp in the south. The Ritzpah stands on columns around the court, and the mount is measured in reeds of six amos.',
      citations: ['Metzudas David on Yechezkel 40:17, 41:12, 42:16, 43:17'],
    },
    he: {
      name: 'מצודות',
      summary: 'לפי מצודת דוד אפשר שהיסוד לעתיד מקיף את כל המזבח, והכבש בדרום. הרצפה נישאת על עמודים סביב החצר, והר הבית נמדד בקנים בני שש אמות.',
      citations: ['מצודת דוד על יחזקאל מ, יז; מא, יב; מב, טז; מג, יז'],
    },
  },
  {
    id: 'malbim',
    parent: 'rashi_middos',
    options: { ...DEFAULT_SHITTAH, incenseAltar: 'yechezkel_2x2x3', harHaBayisScale: 'kanim_500', paroches: 'offset', westernBuilding: 'open_yard', shlishiCourtElevations: 'malbim_step_eilim', shlishiWallFinish: 'malbim_measured_panels' },
    en: {
      name: 'Malbim',
      summary: 'Two curtains hang at the two-amah wall, the outer one open on the south and the inner one on the north. The inner incense altar is 2 × 2 × 3 amos — a wooden core wholly overlaid with pure gold (Chagigah 27a; Malbim) — the Ritzpah lies on the ground and the mount is 3,000 amos on each side. A pair of pillars stands before each flight of steps, and the carved Keruvim reach to above the doorway, with measured shapes higher up.',
      citations: ['Malbim on Yechezkel 40:17, 40:22–49, 41:3, 41:12, 41:16–22, 42:20, 43:17', 'Bavli Chagigah 27a'],
    },
    he: {
      name: 'מלבי״ם',
      summary: 'שתי פרוכות תלויות בכותל שרוחבו שתי אמות, החיצונה פתוחה מן הדרום והפנימית מן הצפון. מזבח הקטורת הפנימי מידתו שתים על שתים על שלוש אמות — ליבת עץ המצופה כולה זהב טהור (חגיגה כז ע״א; מלבי״ם) — הרצפה מונחת על הקרקע, והר הבית 3,000 אמה לכל צד. לפני כל מעלות עומד זוג אילים, והכרובים המגולפים מגיעים עד מעל הפתח, ולמעלה מהם צורות מדודות.',
      citations: ['מלבי״ם על יחזקאל מ, יז; מ, כב–מט; מא, ג; מא, יב; מא, טז–כב; מב, כ; מג, יז', 'בבלי חגיגה כז ע״א'],
    },
  },
  {
    id: 'ramchal_mishkanei_elyon',
    options: {
      ...DEFAULT_SHITTAH, harHaBayisScale: 'kanim_500', outerCourt: 'soreg_chel', ritzpah: 'on_columns',
      westernBuilding: 'open_yard', gateEilim: 'sixty_amos', lishkosHakodesh: 'ramchal_pillars',
      masterLayout: 'ramchal_334x329',
    },
    en: {
      name: 'Ramchal · Mishkanei Elyon',
      summary: 'Ramchal’s plan of the future House: activates the dedicated 334 × 329 amos Mishkanei Elyon master layout (317 × 312 amos outer court) with an 11-amah rear margin behind the House, 50-amah gatehouses flanked by 60-amah Eilim pillars, a raised Ritzpah, a 3,000-amah mount, Soreg and Chel outside the court, a south ramp, and three-storey chambers carried on pillars within their walls, with no separate western building. Readings that he does not discuss keep their defaults.',
      citations: ['Ramchal, Mishkanei Elyon 1:1, 1:3–4, 1:7–9, 2:2, 2:4–5, 3:2, 4:1, 5:1–3', 'Yechezkel 40:9–17, 41:12–15, 42:1–20'],
    },
    he: {
      name: 'רמח״ל · משכני עליון',
      summary: 'תבנית הבית העתיד לפי הרמח״ל: מפעילה את מתאר־העל הייעודי של משכני עליון במידת 334 על 329 אמה (חצר חיצונה 317 על 312 אמה), מרווח אחורי של 11 אמה מאחורי הבית, שערי 50 אמה ולידם עמודי אילים בני 60 אמה, רצפה מוגבהת, הר הבית של 3,000 אמה, סורג וחיל מחוץ לחצר, כבש בדרום ולשכות בנות שלוש קומות הנשענות על עמודים שבעובי הכותל, ללא בניין מערבי נפרד. בעניינים שלא דן בהם נשארת ברירת המחדל.',
      citations: ['רמח״ל, משכני עליון א, א; א, ג–ד; א, ז–ט; ב, ב; ב, ד–ה; ג, ב; ד, א; ה, א–ג', 'יחזקאל מ, ט–יז; מא, יב–טו; מב, א–כ'],
    },
  },
  {
    id: 'tiferes_yisrael',
    parent: 'rashi_middos',
    options: {
      ...DEFAULT_SHITTAH,
      lionFootprint: 'stepped',
      taimPlan: 'row_cells',
      sheniChambersOrder: 'middos',
      sheniAzarahGates: 'middos_7',
      lechemShape: 'rambam_box',
      menorahBase: 'rashi_box',
      shulchanMisgeres: 'rashi_above',
      duchanSteps: 'tanna_kamma',
      ezrasNashimGallery: 'four_sides',
      beisHaMokedRoof: 'flat_terrace',
      nikanorStepsCurve: 'tiferes_full_width',
    },
    en: {
      name: 'Tiferes Yisrael · Yachin u’Boaz & Tzuras Beis HaMikdash',
      summary: 'Follows the stepped 100/70 lion-shaped outline and Middos chamber order with seven Azarah gates, and the fifteen steps across the whole width of Ezras Nashim. The model does not show the form that Tiferes Yisrael gives to the upper storey. The box-shaped Menorah pedestal and the Shulchan rim above the tabletop come from Rashi and Rabbi Yose.',
      citations: ['Tiferes Yisrael, Yachin u’Boaz on Middos 1:4–5, 2:3, 2:5, 4:7, 5:3–4', 'Tzuras Beis HaMikdash', 'Menachos 96b · Rashi on Shemos 25:25, 31'],
    },
    he: {
      name: 'תפארת ישראל · יכין ובועז וצורת בית המקדש',
      summary: 'תבנית צורת הארי המדורגת (100 ו־70 אמה) וסדר הלשכות כמשנת מדות, עם שבעה שערי עזרה וחמש עשרה מעלות לכל רוחב עזרת הנשים. שיטתו בצורת הקומה העליונה אינה מוצגת בדגם. ירך המנורה המרובעת כתיבה ומסגרת השולחן שלמעלה מן הטבלה הן מדברי רש״י ורבי יוסי.',
      citations: ['תפארת ישראל, יכין ובועז על מדות א, ד–ה; ב, ג; ב, ה; ד, ז; ה, ג–ד', 'צורת בית המקדש', 'בבלי מנחות צו ע״ב · רש״י על שמות כה, כה ולא'],
    },
  },
  {
    id: 'rosh_shemayah',
    parent: 'rashi_middos',
    options: {
      ...DEFAULT_SHITTAH,
      lionFootprint: 'stepped',
      taimPlan: 'row_cells',
      sheniAliyahProfile: 'stepped_taim_roof',
      sheniAzarahGates: 'abba_yosi_13',
      sheniChambersOrder: 'middos',
      menorahBase: 'rashi_box',
      duchanSteps: 'tanna_kamma',
      beisHaMokedRoof: 'flat_terrace',
    },
    en: {
      name: 'Rosh & R’ Shemayah · Middos Blueprint',
      summary: 'Follows the stepped 100/70 lion plan, horizontal rows of 38 Ta’im side-cells, and Middos chamber order, paired with the thirteen Azarah gates of Abba Yosi ben Chanan and R’ Shemayah and a box-shaped Menorah pedestal. The Aliyah stands alone above the roofs of the Ta’im, as a reconstruction. The two cedar poles at its door follow R’ Shemayah: inside, with rungs. The Rosh has them outside, with footholds carved in them.',
      citations: ['Rosh & R’ Shemayah on Middos 4:3, 4:5, 4:7, 5:3–4', 'Mishnah Shekalim 6:3', 'Rashi on Shemos 25:31'],
    },
    he: {
      name: 'הרא״ש ור׳ שמעיה · תבנית מדות',
      summary: 'תבנית הארי המדורגת (100 ו־70 אמה), שלושים ושמונה תאים בשורות אופקיות וסדר הלשכות כמשנת מדות, עם שלושה עשר שערי עזרה כדעת אבא יוסי בן חנן ור׳ שמעיה וירך מנורה מרובעת כתיבה. העלייה עומדת לבדה מעל גגות התאים, בדרך שחזור. שני כלונסאות הארז שבפתחה הם כדברי ר׳ שמעיה: מבפנים, ושליבות ביניהם. לדברי הרא״ש הם מבחוץ, וחקוק בהם מקום מעמד רגל.',
      citations: ['רא״ש ור׳ שמעיה על מדות ד, ג; ד, ה; ד, ז; ה, ג–ד', 'משנה שקלים ו, ג', 'רש״י על שמות כה, לא'],
    },
  },
  {
    id: 'ramban_mishkan',
    parent: 'rashi_middos',
    options: {
      ...DEFAULT_SHITTAH,
      mishkanCourtyardMasach: 'inline_rolled',
      mishkanDegalim: 'rashi_colors',
      aronPoles: 'ramban_short',
      // Ramban rejects a robe like a shirt (Shemos 28:31): his has two panels, open in front. This is the nearer of the two cuts.
      meilCut: 'rambam_split',
      choshenUrimMode: 'rashi_yeshurun_glow',
      menorahBase: 'rashi_box',
    },
    en: {
      name: 'Ramban · Chumash & Mishkan Synthesis',
      summary: 'Combines Ramban’s readings: Aron poles along the 2½-amah long sides, and shining letters in the Choshen. Ramban’s Me’il has two panels and opens in front. The model shows the two panels with openings at the sides. The planks of the Mishkan and the Menorah base, a box with three legs, follow Rashi.',
      citations: ['Ramban on Shemos 25:12, 28:30–31', 'Yoma 73b', 'Rashi on Shemos 25:31, 26:17'],
    },
    he: {
      name: 'הרמב״ן · חומש ותבנית המשכן',
      summary: 'משלב את שיטות הרמב״ן: בדי הארון לאורך צלעות האורך (אמתיים וחצי), ואותיות מאירות בחושן. המעיל לפי הרמב״ן בעל שתי כנפיים ופתוח מלפניו, ובדגם מוצגות שתי הכנפיים בפתחים מן הצדדים. קרשי המשכן וירך המנורה, כמין תיבה ושלוש רגליים, כדברי רש״י.',
      citations: ['רמב״ן על שמות כה, יב; כח, ל–לא', 'בבלי יומא עג ע״ב', 'רש״י על שמות כה, לא; כו, יז'],
    },
  },
  {
    id: 'gra_yechezkel',
    parent: 'rambam_yechezkel',
    options: {
      ...DEFAULT_SHITTAH,
      outerCourt: 'yechezkel_open',
      ezrasNashim: 'omitted',
      lionFootprint: 'stepped',
      amahStandard: 'rav_chaim_naeh',
      sheniAzarahGates: 'abba_yosi_13',
      menorahBranches: 'curved',
    },
    en: {
      name: 'Vilna Gaon · Yechezkel 40–48 & Eliyahu Rabbah',
      summary: 'Open outer court without a separate Ezras Nashim, stepped sanctuary plan, standard 48-cm amah measure, curved Menorah branches, and thirteen Azarah gates per Abba Yosi ben Chanan.',
      citations: ['Vilna Gaon (Tzuras HaBayis / Yechezkel 40–48)', 'Mishnah Shekalim 6:3 · Eliyahu Rabbah', 'Yechezkel 40:17–19'],
    },
    he: {
      name: 'הגר״א · יחזקאל מ–מח ואליהו רבה',
      summary: 'חצר חיצונה פתוחה בלא עזרת נשים נפרדת, תבנית מדורגת להיכל, שיעור אמה של 48 ס״מ, קני מנורה מעוגלים ושלושה עשר שערי עזרה כדעת אבא יוסי בן חנן.',
      citations: ['ביאור הגר״א ליחזקאל מ–מח', 'משנה שקלים ו, ג · אליהו רבה', 'יחזקאל מ, יז–יט'],
    },
  },
  {
    id: 'abarbanel_shlishi',
    parent: 'rambam_yechezkel',
    options: {
      ...DEFAULT_SHITTAH,
      ezrasNashim: 'omitted',
      outerCourt: 'yechezkel_open',
      rishonUlamHeight: 'divrei_hayamim_120',
      menorahBranches: 'curved',
    },
    en: {
      name: 'Abarbanel · Yechezkel 40–48',
      summary: 'Open outer court without a separate Ezras Nashim, a 120-amah First Temple Ulam facade, and curved Menorah branches. The Mishkan keeps its default flat roof.',
      citations: ['Abarbanel on Melachim I 6:3 & Yechezkel 40–48', 'Divrei HaYamim II 3:4'],
    },
    he: {
      name: 'אברבנאל · יחזקאל מ–מח',
      summary: 'חצר חיצונה פתוחה בלא עזרת נשים נפרדת, חזית אולם בת 120 אמה בבית ראשון וקני מנורה מעוגלים. במשכן נשאר הגג השטוח שבברירת המחדל.',
      citations: ['אברבנאל על מלכים א ו, ג ויחזקאל מ–מח', 'דברי הימים ב ג, ד'],
    },
  },
]

export const PRIMARY_SHITTAH_PRESETS: readonly ShittahPreset[] = SHITTAH_PRESETS.filter((p) => !p.parent)

export function subShittahPresetsOf(parentId: ShittahPresetId): readonly ShittahPreset[] {
  return SHITTAH_PRESETS.filter((p) => p.parent === parentId)
}

export interface ChoiceText {
  label: string
  description: string
  citation: string
}

interface ControlText {
  title: string
  optionA: ChoiceText
  optionB: ChoiceText
  /** Only where three or more opinions are shown. */
  optionC?: ChoiceText
  /** Only where four opinions are shown. */
  optionD?: ChoiceText
}

export type ShittahZoneId =
  | 'scale_mount'
  | 'courts_gates'
  | 'azarah_altar'
  | 'sanctuary'
  | 'vessels_garments'
  | 'second_temple'
  | 'avodah_rites'

export interface ShittahZone {
  readonly id: ShittahZoneId
  readonly en: { readonly title: string; readonly subtitle: string }
  readonly he: { readonly title: string; readonly subtitle: string }
}

export const SHITTAH_ZONES: readonly ShittahZone[] = [
  {
    id: 'scale_mount',
    en: { title: 'Halachic Scale & Har HaBayis', subtitle: 'Amah measure, Temple Mount boundary, and outer court plan' },
    he: { title: 'שיעור האמה והר הבית', subtitle: 'מידת האמה, גבולות ההר ותבנית החצר החיצונה' },
  },
  {
    id: 'courts_gates',
    en: { title: 'Outer Courts, Gates & Galleries', subtitle: 'Ezras Nashim, Ritzpah, gate pillars, chambers, and western Binyan' },
    he: { title: 'החצרות, השערים והלשכות', subtitle: 'עזרת נשים, הרצפה, עמודי השערים, הלשכות והבניין המערבי' },
  },
  {
    id: 'azarah_altar',
    en: { title: 'Azarah & Outer Altar', subtitle: 'Altar ramp direction and Yesod foundation layout' },
    he: { title: 'העזרה והמזבח החיצון', subtitle: 'כיוון כבש המזבח וצורת יסוד המזבח' },
  },
  {
    id: 'sanctuary',
    en: { title: 'Sanctuary (Ulam, Heichal & Devir)', subtitle: 'Doors, Paroches curtains, Devir height, Even HaShtiyah, and Keruvim' },
    he: { title: 'האולם, ההיכל וקודש הקודשים', subtitle: 'דלתות ההיכל, הפרוכת, גובה הדביר, אבן השתייה והכרובים' },
  },
  {
    id: 'vessels_garments',
    en: { title: 'Sacred Vessels & Bigdei Kehunah', subtitle: 'Menorah, Lechem HaPanim, incense altar, placement, Sefer Torah, and Me’il bells' },
    he: { title: 'כלי המקדש ובגדי כהונה', subtitle: 'המנורה, לחם הפנים, מזבח הקטורת, כיוון הכלים, ספר התורה ופעמוני המעיל' },
  },
  {
    id: 'second_temple',
    en: { title: 'Bayis Sheni Architectural Plans', subtitle: 'Lion-shaped outline, Ta’im cells, Ulam Rovadin, and Azarah chambers' },
    he: { title: 'תבנית בית שני', subtitle: 'צורת הארי, שלושים ושמונה התאים, הרובדים ושש הלשכות' },
  },
  {
    id: 'avodah_rites',
    en: { title: 'Avodah & Festival Rites', subtitle: 'Yom Kippur Musaf order, Mikdash shofar, and Sukkos altar circuit' },
    he: { title: 'סדר העבודה והמועדים', subtitle: 'סדר מוסף יום הכיפורים, שופר המקדש והקפות המזבח בסוכות' },
  },
]

export type ShittahControl = {
  [K in keyof ShittahOptions]: {
    key: K
    readonly zone: ShittahZoneId
    /** The first is the default. `shittahChoices` gives the words of each, in the same order. */
    values: readonly [ShittahOptions[K], ShittahOptions[K], ...ShittahOptions[K][]]
    focusAmos: { pos: Vec3; target: Vec3; fov?: number }
    en: ControlText
    he: ControlText
  }
}[keyof ShittahOptions]

/**
 * Other names that a link may use for a value. `rashi_36` is the stored id of Rabbi Dosa's 36 bells, kept so old links
 * still work. Read a link's value through `resolveShittahValue`.
 */
export const SHITTAH_VALUE_ALIASES: { readonly [K in keyof ShittahOptions]?: Readonly<Record<string, ShittahOptions[K]>> } = {
  meilBells: { r_dosa_36: 'rashi_36' },
  // Tapered planks are Rabbi Yehudah's opinion (Shabbos 98b). An older link names them after the Ramban.
  mishkanKerashim: { ramban_tapered: 'r_yehudah_tapered' },
  // Legacy Kiyor pedestal keys migrate cleanly to the two documented readings in Tosafos, Zevachim 22a.
  kiyorPedestalShape: LEGACY_KIYOR_PEDESTAL,
}

/** The value of `key` that `text` names in a link, by its id or by an alias, or undefined. */
export function resolveShittahValue<K extends keyof ShittahOptions>(key: K, text: string): ShittahOptions[K] | undefined {
  const control = SHITTAH_CONTROLS.find((c) => c.key === key)
  const direct = control?.values.find((v) => String(v) === text) as ShittahOptions[K] | undefined
  if (direct !== undefined) return direct
  const aliases = SHITTAH_VALUE_ALIASES[key] as Readonly<Record<string, ShittahOptions[K]>> | undefined
  return aliases && Object.hasOwn(aliases, text) ? aliases[text] : undefined
}

/** The words for each of `control.values`, in the same order. */
export function shittahChoices(control: ShittahControl, lang: Lang): readonly ChoiceText[] {
  const { optionA, optionB, optionC, optionD } = control[baseLang(lang)]
  const list = [optionA, optionB]
  if (optionC) list.push(optionC)
  if (optionD) list.push(optionD)
  return list
}

/** The words for the reading of this control that `options` holds. */
export function shittahChoice(control: ShittahControl, lang: Lang, options: Readonly<ShittahOptions>): ChoiceText {
  const at = (control.values as readonly unknown[]).indexOf(options[control.key])
  return shittahChoices(control, lang)[at] ?? control[baseLang(lang)].optionA
}

const choice = (label: string, description: string, citation: string): ChoiceText => ({ label, description, citation })

export const SHITTAH_CONTROLS: readonly ShittahControl[] = [
  {
    key: 'lechemShape', zone: 'vessels_garments', values: ['rambam_box', 'rashi_boat'],
    focusAmos: { pos: [-98, 14, -5], target: [-103, 12, -4], fov: 45 },
    en: { title: 'Shape of the showbread', optionA: choice('Open box', 'Rabbi Chanina: like a box open at two sides. Rashi on the Chumash and Rambam explain it this way.', 'Menachos 94b–97a · Rashi on Shemos 25:29 · Rambam, Hilchos Temidin 5:9'), optionB: choice('Rabbi Yochanan · Rocking boat', 'Rabbi Yochanan: like a rocking boat, narrow below and wide above, with two raised ends.', 'Menachos 94b · Rashi there') },
    he: { title: 'צורת לחם הפנים', optionA: choice('תיבה פרוצה', 'רבי חנינא: כמין תיבה פרוצה משתי רוחותיה. כך פירשו רש״י על התורה והרמב״ם.', 'מנחות צד ע״ב–צז ע״א · רש״י על שמות כה, כט · רמב״ם הלכות תמידין ומוספין ה, ט'), optionB: choice('רבי יוחנן · ספינה רוקדת', 'רבי יוחנן: כמין ספינה רוקדת, צרה מלמטה ורחבה מלמעלה, ושני ראשיה גבוהים.', 'מנחות צד ע״ב · רש״י שם') },
  },
  {
    key: 'menorahBranches', zone: 'vessels_garments', values: ['straight', 'curved'],
    focusAmos: { pos: [-104.3, 12.4, 6.1], target: [-99, 11.8, 6.5], fov: 46 },
    en: {
      title: 'Menorah branches',
      optionA: choice('Straight', 'Three pairs rise diagonally to the height of the central lamp.', 'Rashi on Shmos 25:32 · Rambam, Commentary to Menachos 3:7'),
      optionB: choice('Curved', 'Each pair forms an arc on either side of the shaft.', 'Maaseh Choshev, ch. 7 · Ibn Ezra, short commentary on Shmos 25:32, 37'),
    },
    he: {
      title: 'קני המנורה',
      optionA: choice('ישרים', 'שלושה זוגות קנים עולים באלכסון עד גובה הנר האמצעי.', 'רש״י על שמות כה, לב · רמב״ם פירוש המשנה למנחות ג, ז'),
      optionB: choice('מעוגלים', 'כל זוג קנים יוצר קשת משני צדי הקנה האמצעי.', 'מעשה חושב פרק ז · אבן עזרא בפירוש הקצר לשמות כה, לב, לז'),
    },
  },
  {
    key: 'keveshDirection', zone: 'azarah_altar', values: ['south', 'east'],
    focusAmos: { pos: [47, 48, 47], target: [11, 8, 11], fov: 60 },
    en: {
      title: 'Altar ramp',
      optionA: choice('South', 'Ascend from the south and turn right to face east.', 'Mishnah Middos 3:3 · Zevachim 62b · Rashi on Yechezkel 43:17'),
      optionB: choice('East', 'Radak reads the verse as an ascent that faces east and allows that it was a ramp. The Sages read east as the direction of the turn.', 'Yechezkel 43:17 · Radak there · Zevachim 62b'),
    },
    he: {
      title: 'כיוון כבש המזבח',
      optionA: choice('דרום', 'עולים מדרום ופונים לימין, למזרח.', 'משנה מדות ג, ג · בבלי זבחים סב ע״ב · רש״י על יחזקאל מג, יז'),
      optionB: choice('מזרח', 'רד״ק מפרש את ״ומעלתהו פנות קדים״ במעלות הפונות למזרח, ואפשר שהן עשויות ככבש. חז״ל פירשו שמדובר בכיוון הפנייה בראש הכבש.', 'יחזקאל מג, יז · רד״ק שם · בבלי זבחים סב ע״ב'),
    },
  },
  {
    key: 'incenseAltar', zone: 'vessels_garments', values: ['shmos_1x1x2', 'yechezkel_2x2x3'],
    focusAmos: { pos: [-99.6, 13.1, -3.5], target: [-95, 11.6, 0], fov: 46 },
    en: {
      title: 'Incense altar',
      optionA: choice('1 × 1 × 2 amos', 'A square of acacia clad in gold, two amos high.', 'Shmos 30:1–5 · Rambam, Hilchos Beis HaBechirah 3:17'),
      optionB: choice('2 × 2 × 3 amos · Gold-overlaid', 'Yechezkel measures a 2 × 2 × 3 amos wooden-core incense altar wholly overlaid with pure gold. Chagigah 27a explicitly refutes bare exposed wood inside the Heichal, and Radak, Malbim, and Rambam explain that only the interior core is wood beneath full gold plating.', 'Yechezkel 41:22 · Bavli Chagigah 27a · Radak & Malbim on Yechezkel 41:22 · Rambam, Beis HaBechirah 1:18, 3:17 · Berachos 55a'),
    },
    he: {
      title: 'מזבח הקטורת',
      optionA: choice('1 × 1 × 2 אמות', 'מזבח ריבועי מעצי שיטים בציפוי זהב, גובהו שתי אמות.', 'שמות ל, א–ה · רמב״ם הלכות בית הבחירה ג, יז'),
      optionB: choice('2 × 2 × 3 אמות · מצופה זהב', 'יחזקאל מודד מזבח קטורת במידת 2 × 2 × 3 אמות בעל ליבת עץ המצופה כולה זהב טהור. בבלי חגיגה כז ע״א שולל מפורשות עץ חשוף בהיכל (״וכי של עץ היה והלא מצופה זהב היה?״), ורד״ק, מלבי״ם והרמב״ם מבארים שהעץ הוא הליבה הפנימית בלבד מתחת לציפוי הזהב.', 'יחזקאל מא, כב · בבלי חגיגה כז ע״א · רד״ק ומלבי״ם על יחזקאל מא, כב · רמב״ם הלכות בית הבחירה א, יח; ג, יז · בבלי ברכות נה ע״א'),
    },
  },
  {
    key: 'outerCourt', zone: 'scale_mount', values: ['yechezkel_open', 'soreg_chel'],
    focusAmos: { pos: [161, 59, 73], target: [106, 4, 27], fov: 60 },
    en: {
      title: 'Outer court',
      optionA: choice('Open court', 'The pavement extends between the facing gatehouses in the vision.', 'Yechezkel 40:17–19, 23, 27'),
      optionB: choice('Soreg and Chel', 'A lattice ten handbreadths high marks the approach to the ten-amah Chel of the Second Temple.', 'Mishnah Middos 2:3 · Rambam, Hilchos Beis HaBechirah 5:3'),
    },
    he: {
      title: 'החצר החיצונה',
      optionA: choice('חצר פתוחה', 'רצפת החצר נמשכת בין השערים העומדים זה כנגד זה בחזון יחזקאל.', 'יחזקאל מ, יז–יט, כג, כז'),
      optionB: choice('סורג וחיל', 'בבית שני היה גובה הסורג עשרה טפחים ולפנים ממנו חיל ברוחב עשר אמות.', 'משנה מדות ב, ג · רמב״ם הלכות בית הבחירה ה, ג'),
    },
  },
  {
    // The legacy value rashi_36 selects the count reported by Rabbi Dosa. Links may also name it r_dosa_36 (SHITTAH_VALUE_ALIASES).
    key: 'meilBells', zone: 'vessels_garments', values: ['rambam_72', 'rashi_36'],
    focusAmos: { pos: [-94.6, 11.1, 2.4], target: [-93.6, 11, 0], fov: 37 },
    en: {
      title: 'Bells on the Me’il',
      optionA: choice('72 bells', 'Thirty-six bells hang on each side, alternating with pomegranates.', 'Rambam, Hilchos Klei HaMikdash 9:3–4 · Zevachim 88b'),
      optionB: choice('36 bells', 'Rabbi Dosa reports eighteen on each side in the name of Rabbi Yehudah.', 'Zevachim 88b · Shmos 39:25–26'),
    },
    he: {
      title: 'פעמוני המעיל',
      optionA: choice('שבעים ושנים', 'שלושים ושישה פעמונים מכל צד, פעמון ורימון לסירוגין.', 'רמב״ם הלכות כלי המקדש ט, ג–ד · בבלי זבחים פח ע״ב'),
      optionB: choice('שלושים ושישה', 'רבי דוסא בשם רבי יהודה מונה שמונה עשר פעמונים מכל צד.', 'בבלי זבחים פח ע״ב · שמות לט, כה–כו'),
    },
  },
  {
    key: 'harHaBayisScale', zone: 'scale_mount', values: ['amos_500', 'kanim_500'],
    focusAmos: { pos: [1780, 2830, 810], target: [0, 18, 0], fov: 72 },
    en: {
      title: 'Boundary of Har HaBayis',
      optionA: choice('500 amos', 'The square in Middos measures 240 m on a side at the model scale.', 'Mishnah Middos 2:1 · Rambam, Hilchos Beis HaBechirah 5:1 · Radak on Yechezkel 42:16'),
      optionB: choice('500 reeds', 'Reading each reed as six amos gives a boundary of 3,000 amos or 1,440 m per side.', 'Yechezkel 40:5, 42:15–20 · Metzudas David on 42:16 · Malbim on 42:20'),
    },
    he: {
      title: 'גבולות הר הבית',
      optionA: choice('חמש מאות אמות', 'לפי המשנה הר הבית ריבועי ואורך כל צלע לפי קנה המידה שבדגם הוא 240 מ׳.', 'משנה מדות ב, א · רמב״ם הלכות בית הבחירה ה, א · רד״ק על יחזקאל מב, טז'),
      optionB: choice('חמש מאות קנים', 'אם בכל קנה שש אמות, אורך כל צלע הוא 3,000 אמות, שהן 1,440 מ׳.', 'יחזקאל מ, ה וכן מב, טו–כ · מצודת דוד מב, טז · מלבי״ם מב, כ'),
    },
  },
  {
    key: 'altarYesod', zone: 'azarah_altar', values: ['partial', 'all_round'],
    focusAmos: { pos: [31, 12, 27], target: [12, 5.4, 12], fov: 50 },
    en: {
      title: 'Base of the altar',
      optionA: choice('North and west', 'The Yesod runs along the north and west and takes one amah at the corners on the south and east.', 'Mishnah Middos 3:1 · Zevachim 53b'),
      optionB: choice('All around', 'One amah on every side, as Metzudas David allows for the altar in the vision.', 'Yechezkel 43:13, 17 · Metzudas David on 43:17'),
    },
    he: {
      title: 'יסוד המזבח',
      optionA: choice('בצפון ובמערב', 'היסוד מהלך על פני כל הצפון וכל המערב ואוכל אמה אחת בדרום ואמה אחת במזרח.', 'משנה מדות ג, א · בבלי זבחים נג ע״ב'),
      optionB: choice('סביב סביב', 'אמה אחת מכל צד, כאפשרות שמעלה מצודת דוד במזבח שבחזון.', 'יחזקאל מג, יג; מג, יז · מצודת דוד על מג, יז'),
    },
  },
  {
    key: 'ritzpah', zone: 'courts_gates', values: ['on_ground', 'on_columns'],
    focusAmos: { pos: [146, 27, 118], target: [207, 8, 168], fov: 58 },
    en: {
      title: 'Ritzpah before the chambers',
      optionA: choice('On the ground', 'Malbim describes a stone pavement laid on the ground, with the thirty chambers along it. Radak also mentions a lower pavement on the ground.', 'Yechezkel 40:17–18 · Malbim & Radak there'),
      optionB: choice('On columns', 'Rashi, Radak and Metzudas David describe an upper pavement on columns that surrounds the court like a gallery. Its height and the spacing of its columns are reconstructed.', 'Yechezkel 40:17, 42:6 · Rashi, Radak & Metzudas David on 40:17'),
    },
    he: {
      title: 'הרצפה שלפני הלשכות',
      optionA: choice('על הקרקע', 'לפי מלבי״ם הרצפה היא ריצוף אבנים על הקרקע, ושלושים הלשכות לאורכה. גם רד״ק מזכיר רצפה תחתונה על הקרקע.', 'יחזקאל מ, יז–יח · מלבי״ם ורד״ק שם'),
      optionB: choice('על עמודים', 'רש״י, רד״ק ומצודת דוד מפרשים רצפה עליונה על עמודים המקיפה את החצר כגזוזטרה. גובהה והמרווח שבין העמודים הם שחזור.', 'יחזקאל מ, יז; מב, ו · רש״י, רד״ק ומצודת דוד על מ, יז'),
    },
  },
  {
    key: 'cheruvimFacing', zone: 'sanctuary', values: ['facing_each_other', 'facing_house', 'matzdadi'],
    focusAmos: { pos: [-120.6, 13.1, 0.5], target: [-124, 13.05, 0], fov: 40 },
    en: {
      title: 'Faces of the Keruvim on the Kapores',
      optionA: choice('Facing each other', 'The Keruvim face one another (Shemos 25:20), which Bava Basra 99a teaches reflects a time when Israel fulfills Hashem’s will.', 'Shemos 25:20 · Bava Basra 99a'),
      optionB: choice('Facing the House', 'Both Keruvim turn eastward toward the Heichal (II Divrei HaYamim 3:13) — in Bava Basra 99a, either reflecting a time when Israel does not fulfill Hashem’s will or describing Solomon’s freestanding pair.', 'II Divrei HaYamim 3:13 · Bava Basra 99a'),
      optionC: choice('Angled three-quarter (Onkelos)', 'Onkelos reconciles Shemos 25:20 (“facing one another”) and II Divrei HaYamim 3:13 (“facing the House”) by turning the Keruvim in an angled three-quarter glance, like a disciple taking leave of his master.', 'Bava Basra 99a · Onkelos HaGer'),
    },
    he: {
      title: 'פני הכרובים שעל הכפורת',
      optionA: choice('איש אל אחיו', 'בשעה שישראל עושין רצונו של מקום, פני הכרובים איש אל אחיו (שמות כה, כ).', 'שמות כה, כ · בבלי בבא בתרא צט ע״א'),
      optionB: choice('ופניהם לבית', 'שני הכרובים מפנים את פניהם מזרחה אל ההיכל (דברי הימים ב ג, יג) — בבבא בתרא צט ע״א מבואר הדבר בזמן שאין ישראל עושין רצונו של מקום, או בכרובים של שלמה.', 'דברי הימים ב ג, יג · בבלי בבא בתרא צט ע״א'),
      optionC: choice('מצדדין כתלמיד הנפטר מרבו (אונקלוס)', 'אונקלוס מיישב בין ״ופניהם איש אל אחיו״ (שמות כה, כ) לבין ״ופניהם לבית״ (דברי הימים ב ג, יג): הכרובים מפנים פניהם באלכסון כתלמיד הנפטר מרבו.', 'בבא בתרא צט ע״א · אונקלוס הגר'),
    },
  },
  {
    key: 'paroches', zone: 'sanctuary', values: ['drawn', 'offset'],
    focusAmos: { pos: [-97.5, 15.5, 1.5], target: [-113, 17.5, 0], fov: 66 },
    en: {
      title: 'Entrance to the Kodesh HaKodashim',
      optionA: choice('Curtains drawn apart', 'The two-amah wall of the vision has a doorway six amos wide. Its curtains are shown drawn apart, so that the Aron can be seen.', 'Yechezkel 41:3 · Rashi there'),
      optionB: choice('Two offset curtains', 'In the Second Temple no wall was built in place of the one-amah Amah Traksin. Two curtains hung an amah apart, the outer one folded back on the south and the inner one on the north. The model hangs them on the two faces of the vision’s two-amah wall, as Malbim does.', 'Mishnah Yoma 5:1 · Rambam, Hilchos Beis HaBechirah 4:2 · Tosefos Yom Tov on Middos 4:7 · Malbim on Yechezkel 41:3'),
    },
    he: {
      title: 'הכניסה לקודש הקודשים',
      optionA: choice('פרוכות פתוחות לצדדים', 'בכותל שבחזון, שרוחבו שתי אמות, פתח של שש אמות. הפרוכות מוצגות פתוחות כדי שייראה הארון.', 'יחזקאל מא, ג · רש״י שם'),
      optionB: choice('שתי פרוכות זו כנגד זו', 'בבית שני לא נבנה כותל במקום אמה טרקסין, ותלו שתי פרוכות וביניהן אמה. החיצונה פרופה מן הדרום והפנימית מן הצפון. בדגם הן תלויות משני עברי הכותל שבחזון, שרוחבו שתי אמות, כדברי המלבי״ם.', 'משנה יומא ה, א · רמב״ם הלכות בית הבחירה ד, ב · תוספות יום טוב על מדות ד, ז · מלבי״ם על יחזקאל מא, ג'),
    },
  },
  {
    key: 'devirCeiling', zone: 'sanctuary', values: ['amos_20', 'amos_40'],
    focusAmos: { pos: [-115.2, 13.5, -6.5], target: [-125.5, 31, 1.5], fov: 78 },
    en: {
      title: 'Height of the Kodesh HaKodashim',
      optionA: choice('20 amos', 'Shlomo’s Devir was a cube of twenty amos. Yechezkel gives its length and width and no height.', 'Melachim I 6:20 · Yechezkel 41:4'),
      optionB: choice('40 amos', 'In Middos the whole House has one ceiling, forty amos above its floor.', 'Mishnah Middos 4:6 · Rambam, Hilchos Beis HaBechirah 4:3'),
    },
    he: {
      title: 'גובה קודש הקודשים',
      optionA: choice('עשרים אמה', 'הדביר של שלמה היה עשרים על עשרים על עשרים אמה. יחזקאל מוסר אורך ורוחב ואינו מוסר גובה.', 'מלכים א׳ ו, כ · יחזקאל מא, ד'),
      optionB: choice('ארבעים אמה', 'לפי משנת מדות תקרה אחת לכל הבית, בגובה ארבעים אמה מן הרצפה.', 'משנה מדות ד, ו · רמב״ם הלכות בית הבחירה ד, ג'),
    },
  },
  {
    key: 'westernBuilding', zone: 'courts_gates', values: ['binyan', 'open_yard'],
    focusAmos: { pos: [-262, 92, 128], target: [-176, 8, 6], fov: 60 },
    en: {
      title: 'The Binyan in the west',
      optionA: choice('Separate building (Gra · Tosefos Yom Tov · Abarbanel)', 'Vilna Gaon (Biur HaGra), Tosefos Yom Tov (Tzuras HaBayis §§20–21), and Abarbanel read the 70 × 90 amos Binyan as a distinct western building standing beyond the 20-amah Gizrah.', 'Yechezkel 41:12–15 · Gra on Yechezkel 41:12–15 · Tosefos Yom Tov, Tzuras HaBayis §§20–21 · Abarbanel on Yechezkel 41:12–15'),
      optionB: choice('The House and its cells', 'Rashi, Radak, Metzudas David and Malbim read the Binyan as the House itself with its side cells. The court behind it stays open.', 'Rashi, Radak, Metzudas David & Malbim on Yechezkel 41:12'),
    },
    he: {
      title: 'הבניין שבמערב',
      optionA: choice('בניין נפרד (הגר״א · תוספות יום טוב · אברבנאל)', 'ביאור הגר״א, תוספות יום טוב (צורת הבית סימנים כ–כא) ואברבנאל מפרשים את הבניין בן שבעים על תשעים האמה כמבנה מערבי נפרד העומד מעבר לגזרה בת עשרים האמה.', 'יחזקאל מא, יב–טו · ביאור הגר״א ליחזקאל מא, יב–טו · תוספות יום טוב, צורת הבית סימנים כ–כא · אברבנאל על יחזקאל מא, יב–טו'),
      optionB: choice('הבית ותאיו', 'רש״י, רד״ק, מצודת דוד ומלבי״ם מפרשים את הבניין כבית עצמו עם תאיו. החצר שמאחוריו פתוחה.', 'רש״י, רד״ק, מצודת דוד ומלבי״ם על יחזקאל מא, יב'),
    },
  },
  {
    key: 'ezrasNashim', zone: 'courts_gates', values: ['omitted', 'included'],
    focusAmos: { pos: [216, 44, 74], target: [136, 3, 0], fov: 56 },
    en: {
      title: 'Ezras Nashim (Women’s Court)',
      optionA: choice(
        'Yechezkel’s open Outer Court',
        'Yechezkel specifies only the 100 × 100 Azarah and the thirty outer chambers along the Ritzpah, without a separate Ezras Nashim enclosure.',
        'Yechezkel 40:17–47 · Rashi on Yechezkel 40:17 · Rambam, Hilchos Beis HaBechirah 1:4',
      ),
      optionB: choice(
        'Ezras Nashim · 4 Chambers & 15 Steps',
        'Enclosed eastern court with four unroofed corner Lishkos (Nazirites, Wood, Metzora’im, Oils), elevated balcony, and fifteen semicircular Levitical steps ascending to Nikanor Gate. This is a schematic adaptation to fit the court of Yechezkel’s vision: 86 × 135 amos with chambers of 22 × 22, where Middos gives 135 × 135 and 40 × 40.',
        'Mishnah Middos 2:5–6 · Rambam, Hilchos Beis HaBechirah 5:7–9 · Likkutei Sichos Vol. 18',
      ),
    },
    he: {
      title: 'עזרת נשים וט״ו המעלות',
      optionA: choice(
        'חצר חיצונה פתוחה כיחזקאל',
        'בנבואת יחזקאל מפורשות העזרה והלשכות שברצפה החיצונה בלא מחיצת עזרת נשים נפרדת.',
        'יחזקאל מ, יז–מז · רש״י על יחזקאל מ, יז · רמב״ם הלכות בית הבחירה א, ד',
      ),
      optionB: choice(
        'עזרת נשים · ד׳ לשכות וט״ו מעלות',
        'חצר מוקפת חומה במזרח העזרה ובה ארבע לשכות בלא תקרה, גזוזטרה וחמש עשרה מעלות עגולות כחצי גורן העולות לשער המזרחי. זו התאמה סכמטית לחצר שבחזון יחזקאל: 86 על 135 אמה ולשכות של 22 על 22, ואילו במשנה 135 על 135 ולשכות של 40 על 40.',
        'משנה מדות ב, ה–ו · רמב״ם הלכות בית הבחירה ה, ז–ט · ליקוטי שיחות חלק יח',
      ),
    },
  },
  {
    key: 'amahStandard', zone: 'scale_mount', values: ['rav_chaim_naeh', 'rav_moshe_54', 'chazon_ish'],
    focusAmos: { pos: [150, 74, 112], target: [-30, 18, 0], fov: 60 },
    en: {
      title: 'Length of the amah',
      optionA: choice('Rav Chaim Naeh (48 cm)', 'An amah of 48 cm. The thickness of the walls, the height of the rooms and every vessel follow it.', 'Rav Chaim Naeh, Shiurei Torah'),
      optionB: choice('Rav Moshe Feinstein (54 cm)', 'An amah of 21.25 inches (approx. 54 cm, an exact 9/8 ratio to 48 cm), making every measure of the Mikdash one eighth longer while present-day walls, scale figures and eye height stay in metres.', 'Rav Moshe Feinstein, Iggeros Moshe O.C. I:136 & Y.D. III:66'),
      optionC: choice('Chazon Ish (57.6 cm)', 'An amah of 57.6 cm makes every measure of the Mikdash one fifth longer. The walls and the city of today, the scale figures and the height of your eyes stay in metres.', 'Chazon Ish, Shiurin shel Torah'),
    },
    he: {
      title: 'שיעור האמה',
      optionA: choice('שיעור רבי חיים נאה (48 ס״מ)', 'אמה בת 48 ס״מ. עובי הכתלים, גובה החללים וכל הכלים נמדדים לפיה.', 'הרב חיים נאה, שיעורי תורה'),
      optionB: choice('הגר״מ פיינשטיין (54 ס״מ)', 'אמה בת 54 ס״מ (כ־21.25 אינץ׳, יחס מדויק של 9/8 משיעור 48 ס״מ) מאריכה כל מידה במקדש בשמינית. הכתלים והעיר של ימינו, דמויות קנה המידה וגובה העיניים נשארים במטרים.', 'הרב משה פיינשטיין, אגרות משה או״ח ח״א סי׳ קלו ויו״ד ח״ג סי׳ סו'),
      optionC: choice('שיעור חזון איש (57.6 ס״מ)', 'אמה בת 57.6 ס״מ מאריכה כל מידה במקדש בחמישית. הכתלים והעיר של ימינו, דמויות קנה המידה וגובה העיניים נשארים במטרים.', 'חזון איש, שיעורין של תורה'),
    },
  },
  {
    key: 'vesselOrientation', zone: 'vessels_garments', values: ['rambam_mixed', 'east_west', 'north_south'],
    focusAmos: { pos: [-111.2, 16.6, 0], target: [-98, 10.6, 0], fov: 66 },
    en: {
      title: 'Direction of the Menorah and the Shulchan',
      optionA: choice('Rambam · Menorah N–S, Shulchan E–W', 'The lamps face the width of the House, between north and south. The length of the Shulchan follows the length of the House.', 'Rambam, Hilchos Beis HaBechirah 3:12 · Menachos 98b'),
      optionB: choice('Rabbi · East–West', 'Both stand along the length of the House. Rabbi learns the table from the Menorah, whose western lamp burns before Hashem.', 'Menachos 98b'),
      optionC: choice('R’ Elazar b’R’ Shimon · North–South', 'Both stand across the width of the House, from north to south.', 'Menachos 98b–99a'),
    },
    he: {
      title: 'כיוון המנורה והשולחן',
      optionA: choice('רמב״ם · מנורה צפון ודרום, שולחן מזרח ומערב', 'נרות המנורה כנגד רוחב הבית, בין הצפון ובין הדרום. אורך השולחן לאורך הבית.', 'רמב״ם הלכות בית הבחירה ג, יב · בבלי מנחות צח ע״ב'),
      optionB: choice('רבי · מזרח ומערב', 'שניהם עומדים לאורך הבית. רבי למד את השולחן מן המנורה, שנר מערבי שלה לפני ה׳.', 'בבלי מנחות צח ע״ב'),
      optionC: choice('רבי אלעזר ברבי שמעון · צפון ודרום', 'שניהם עומדים לרוחב הבית, מצפון לדרום.', 'בבלי מנחות צח ע״ב–צט ע״א'),
    },
  },
  {
    key: 'seferTorahPosition', zone: 'vessels_garments', values: ['inside_rmeir', 'outside_ryehudah'],
    focusAmos: { pos: [-119.7, 12.9, 1.9], target: [-123.1, 11, 0], fov: 44 },
    en: {
      title: 'Place of the Sefer Torah by the Aron',
      optionA: choice('Rabbi Meir · Inside Aron (6-tefach amah)', 'The Aron is measured in amos of six handbreadths, which leaves room for the Sefer Torah inside, beside the Luchos.', 'Bava Basra 14a · Keilim 17:9–10'),
      optionB: choice('Rabbi Yehudah · External Shelf (5-tefach amah)', 'Vessels are measured in amos of five handbreadths, so the Luchos fill the Aron. The Sefer Torah lies on a ledge that projects from it. The model adds the ledge and keeps the Aron at its drawn size. The side and the form of the ledge are reconstructed.', 'Bava Basra 14a–b · Keilim 17:10 · Devarim 31:26'),
    },
    he: {
      title: 'מקום ספר התורה אצל הארון',
      optionA: choice('רבי מאיר · בתוך הארון (אמה בת שישה טפחים)', 'הארון נמדד באמה בת שישה טפחים, ונשאר בו מקום לספר התורה בצד הלוחות.', 'בבלי בבא בתרא יד ע״א · משנה כלים יז, ט–י'),
      optionB: choice('רבי יהודה · על מדף מבחוץ (אמה בת חמישה טפחים)', 'הכלים נמדדים באמה בת חמישה טפחים, והלוחות ממלאים את הארון. ספר התורה מונח על דף היוצא ממנו. בדגם נוסף המדף, והארון נשאר במידתו. צד המדף וצורתו הם שחזור.', 'בבלי בבא בתרא יד ע״א–ע״ב · משנה כלים יז, י · דברים לא, כו'),
    },
  },
  {
    key: 'thirdTempleCheruvim', zone: 'sanctuary', values: ['included', 'omitted'],
    focusAmos: { pos: [-115.4, 14.4, 0.6], target: [-126, 15.2, 0], fov: 72 },
    en: {
      title: 'Standing Keruvim in the Kodesh HaKodashim',
      optionA: choice('Included (Solomon Precedent)', 'Two Keruvim of olive wood cased in gold, ten amos high, stand over the Aron as Shlomo made them. Yechezkel does not mention them for the future House.', 'Melachim I 6:23–28'),
      optionB: choice('Omitted (Yechezkel Wall Carvings Only)', 'Yechezkel describes only the Keruvim and palms carved on the walls. Those on the Kapores stay in their place.', 'Yechezkel 41:18–20'),
    },
    he: {
      title: 'הכרובים העומדים בקודש הקודשים',
      optionA: choice('כלולים (כבית ראשון)', 'שני כרובי עצי שמן מצופים זהב, גובהם עשר אמות, עומדים מעל הארון כמעשה שלמה. יחזקאל אינו מזכיר אותם בבית העתיד.', 'מלכים א׳ ו, כג–כח'),
      optionB: choice('ללא כרובים עומדים (כיחזקאל מ״א)', 'יחזקאל מתאר רק את הכרובים והתמרים החקוקים בכתלים. הכרובים שעל הכפורת נשארים במקומם.', 'יחזקאל מא, יח–כ'),
    },
  },
  {
    key: 'heichalDoors', zone: 'sanctuary', values: ['tanna_kamma', 'rabbi_yehudah'],
    focusAmos: { pos: [-61, 15, -2.4], target: [-69.5, 14, 5], fov: 62 },
    en: {
      title: 'Doors of the Heichal',
      optionA: choice('Tanna Kamma · four leaves', 'Four leaves of five amos. The outer pair opens into the doorway and covers five of the six amos of the wall’s thickness. The inner pair opens into the House and covers the wall behind it, which was left without gold. The Rambam rules this way.', 'Mishnah Middos 4:1 · Rambam, Commentary to Middos 4:1 · Rambam, Hilchos Beis HaBechirah 4:7'),
      optionB: choice('R’ Yehudah · folding Artzmita', 'All the doors stand within the doorway, and each folds in two: eight half-leaves of two and a half amos. Two folded doors of 2½ amos and a post of half an amah at each end fill the six amos of the wall. The Rambam explains that this view rests on Yechezkel’s “two turning leaves” for each door.', 'Mishnah Middos 4:1 · Rambam, Commentary to Middos 4:1 · Yechezkel 41:24'),
    },
    he: {
      title: 'דלתות ההיכל',
      optionA: choice('תנא קמא · ארבע דלתות', 'ארבע דלתות בנות חמש אמות. החיצונות נפתחות לתוך הפתח ומכסות חמש משש אמות עוביו של הכותל, והפנימיות נפתחות לתוך הבית ומכסות את הכותל שאחריהן, שלא היה טוח בזהב. כן פסק הרמב״ם.', 'משנה מדות ד, א · רמב״ם פירוש המשנה למדות ד, א · רמב״ם הלכות בית הבחירה ד, ז'),
      optionB: choice('רבי יהודה · כמין איצטרמיטה', 'כל הדלתות עומדות בתוך הפתח, וכל אחת נקפלת לשתיים: שמונה חצאי דלתות בני שתי אמות ומחצה. שתי דלתות מקופלות בנות שתי אמות ומחצה וחצי אמה מזוזה מכאן ומכאן ממלאות את שש אמות הכותל. לפי פירוש הרמב״ם הדברים נסמכים על ״שתים מוסבות דלתות״ שבנבואת יחזקאל.', 'משנה מדות ד, א · רמב״ם פירוש המשנה למדות ד, א · יחזקאל מא, כד'),
    },
  },
  {
    key: 'lionFootprint', zone: 'second_temple', values: ['stepped', 'rambam_taper'],
    focusAmos: { pos: [-1, 147, 144], target: [-96, 60, 0], fov: 55 },
    en: {
      title: 'Lion-shaped plan of the Second House',
      optionA: choice('Stepped · 100 and 70 amos', 'The Ulam is 100 amos wide and projects fifteen amos on each side beyond a House of 70 amos, as the Rosh and Tiferes Yisrael read it.', 'Mishnah Middos 4:7 · Rosh and Tiferes Yisrael there'),
      optionB: choice('Rambam · gradual taper', 'The long walls lean in little by little toward the west, so the House is 100 amos wide in the east and narrower behind. The Rambam gives no number for the western width. The 94 amos in the model are a reconstruction: the narrowest width that still holds the rooms and walls he counts.', 'Rambam, Commentary to Middos 4:7 · Rambam, Hilchos Beis HaBechirah 4:5, 4:9'),
    },
    he: {
      title: 'צורת הארי של בית שני',
      optionA: choice('מדורג · מאה ושבעים אמה', 'רוחב האולם מאה אמה, והוא עודף חמש עשרה אמה מכל צד על ההיכל שרוחבו שבעים אמה, כפירוש הרא״ש ותפארת ישראל.', 'משנה מדות ד, ז · הרא״ש ותפארת ישראל שם'),
      optionB: choice('רמב״ם · היצרות הדרגתית', 'הכתלים הארוכים נוטים מעט מעט פנימה לצד מערב, והבית רחב מאה אמה במזרח וצר מאחוריו. הרמב״ם אינו נותן מספר לרוחב המערבי. 94 האמות שבדגם הן שחזור: הרוחב הקטן ביותר שמכיל את החדרים והכתלים שמנה.', 'רמב״ם פירוש המשנה למדות ד, ז · רמב״ם הלכות בית הבחירה ד, ה; ד, ט'),
    },
  },
  {
    key: 'sheniChambersOrder', zone: 'second_temple', values: ['middos', 'rambam'],
    focusAmos: { pos: [60, 150, 0], target: [-60, 20, 0], fov: 60 },
    en: {
      title: 'Six chambers of the Azarah in the Second House',
      optionA: choice('Middos · HaGazis in the south', 'HaMelach, HaParvah and HaMedichin stand in the north. HaEtz, HaGolah and HaGazis stand in the south.', 'Mishnah Middos 5:3–4'),
      optionB: choice('Rambam · HaGazis in the north', 'The Rambam reverses the sides: HaGazis, HaGolah and HaEtz stand in the north toward the east, and HaMelach, HaParvah and HaMedichin in the south. The Sanhedrin sits in the western half of HaGazis, which is unconsecrated.', 'Rambam, Hilchos Beis HaBechirah 5:17 · Rambam, Commentary to Middos 5:3'),
    },
    he: {
      title: 'שש לשכות העזרה בבית שני',
      optionA: choice('משנת מדות · לשכת הגזית בדרום', 'לשכת המלח, לשכת הפרווה ולשכת המדיחין בצפון. לשכת העץ, לשכת הגולה ולשכת הגזית בדרום.', 'משנה מדות ה, ג–ד'),
      optionB: choice('רמב״ם · לשכת הגזית בצפון', 'הרמב״ם מחליף את הצדדים: לשכת הגזית, לשכת הגולה ולשכת העץ בצפון לצד מזרח, ולשכת המלח, לשכת הפרווה ולשכת המדיחין בדרום. הסנהדרין יושבת בחציה המערבי של לשכת הגזית, שהוא חול.', 'רמב״ם הלכות בית הבחירה ה, יז · רמב״ם פירוש המשנה למדות ה, ג'),
    },
  },
  {
    key: 'ulamRovadin', zone: 'second_temple', values: ['stair_landings', 'rambam_wall_bands', 'tyt_four_flights', 'r_yehudah_five'],
    focusAmos: { pos: [-24, 46, 34], target: [-51, 34, 0], fov: 66 },
    en: {
      title: 'The Rovadin of the Ulam in the Second House',
      optionA: choice('Bartenura & Rosh · 3 flights (19 amos)', 'Nine one-amah treads and three broad landings of 3, 3 and 4 amos run nineteen amos across the 22-amah Bein HaUlam LaMizbeach.', 'Mishnah Middos 3:6 · Bartenura · Rosh'),
      optionB: choice('Rambam · uniform steps & wall bands (12 amos)', 'All twelve steps are one amah deep (12-amah run). The Rovadin are horizontal bands projecting from the Ulam walls: one plain amah and a band of three, by turns to the top band of four. Projection depth is reconstructed.', 'Rambam, Commentary to Middos 3:6 · Rambam, Hilchos Beis HaBechirah 4:9, 6:4'),
      optionC: choice('Tosefos Yom Tov & Tiferes Yisrael · 4 flights (21 amos)', 'Reads "amah, amah, and a 3-amah landing" strictly as two narrow treads plus one landing across four flights (3, 3, 3 and 4 amos), running 21 amos and leaving one amah before the Mizbeach.', 'Tosefos Yom Tov & Tiferes Yisrael on Middos 3:6'),
      optionD: choice('R’ Yehudah · 5-amah top landing (22 amos)', 'R’ Yehudah holds the uppermost landing is five amos wide instead of four, giving four flights of 3, 3, 3 and 5 amos that fill the full 22 amos between the Mizbeach and the Ulam.', 'Mishnah Middos 3:6 (R’ Yehudah)'),
    },
    he: {
      title: 'הרובדים ומעלות האולם בבית שני',
      optionA: choice('ברטנורא ורא״ש · שלוש שורות (19 אמה)', 'תשעה שלחים בני אמה ושלושה רובדים רחבים של שלוש, שלוש וארבע אמות — סך הכול תשע עשרה אמה בתוך עשרים ושתיים האמות שבין האולם למזבח.', 'משנה מדות ג, ו · ברטנורא · רא״ש'),
      optionB: choice('רמב״ם · מעלות שוות ורובדים בכותל (12 אמה)', 'שתים עשרה המעלות שוות, רום כל אחת חצי אמה ושלחה אמה. הרובדים הם פסים הבולטים מכותלי האולם: אמה חלקה ורובד של שלוש אמות, וחוזר חלילה עד למעלה, והרובד העליון ארבע אמות. שיעור הבליטה הוא שחזור.', 'רמב״ם פירוש המשנה למדות ג, ו · רמב״ם הלכות בית הבחירה ד, ט; ו, ד'),
      optionC: choice('תוספות יום טוב ותפארת ישראל · ארבע שורות (21 אמה)', 'מפרשים «אמה ואמה ורובד שלוש» כפשוטו: שתי מעלות של אמה ורובד בכל שורה בארבע שורות (שלוש, שלוש, שלוש וארבע אמות) — סך הכול עשרים ואחת אמה, ונותרת אמה אחת לפני המזבח.', 'תוספות יום טוב ותפארת ישראל על מדות ג, ו'),
      optionD: choice('רבי יהודה · רובד עליון של חמש אמות (22 אמה)', 'רבי יהודה אומר שהעליונה «אמה ואמה ורובד חמש» — ארבע שורות עם רובדים של שלוש, שלוש, שלוש וחמש אמות הממלאות את כל עשרים ושתיים האמות שבין האולם למזבח.', 'משנה מדות ג, ו (רבי יהודה)'),
    },
  },
  {
    key: 'gateEilim', zone: 'courts_gates', values: ['gatehouse', 'sixty_amos'],
    focusAmos: { pos: [150, 10, 22], target: [104, 26, 0], fov: 70 },
    en: {
      title: 'Pillars of the gates',
      optionA: choice('Malbim · Within the gatehouse', 'The pillars of each gate stay within the gatehouse, up to its roof of 25 amos. Malbim reads the sixty amos as a length along the wall of the court, not as a height. The row of ornamental pillars that he places along the wall is not drawn.', 'Yechezkel 40:9, 14, 16, 21 · Malbim on 40:14'),
      optionB: choice('Rashi, Metzudas David & Ramchal · Sixty amos high', 'Rashi and Metzudas David explain that the pillars of every gate were sixty amos high. The model shows them as Ramchal describes: two pillars, two amos thick, with palms on them, at the ends of the Ulam of each gate. The outer gates have their Ulam inside and the inner gates outside. The model keeps its lower gatehouses.', 'Yechezkel 40:9, 14, 16 · Rashi & Metzudas David on 40:14 · Ramchal, Mishkanei Elyon 1:4, 2:2'),
    },
    he: {
      title: 'עמודי השערים',
      optionA: choice('מלבי״ם · בתוך בית השער', 'אילי כל שער נשארים בתוך בית השער, עד גגו שגובהו עשרים וחמש אמה. מלבי״ם מפרש את שישים האמה כאורך לאורך כותל החצר ולא כגובה. שורת האילים שעמדו לנוי לאורך הכותל לפי פירושו אינה מצוירת.', 'יחזקאל מ, ט; מ, יד; מ, טז; מ, כא · מלבי״ם על מ, יד'),
      optionB: choice('רש״י, מצודת דוד ורמח״ל · שישים אמה גובה', 'רש״י ומצודת דוד מפרשים שגובה האילים בכל השערים שישים אמה. הדגם מציג אותם כתיאור הרמח״ל: שני עמודים, עוביים שתי אמות ועליהם דקלים, בקצות האולם של כל שער. אולמות השערים החיצונים מבפנים ואולמות הפנימיים מבחוץ. בדגם נשארו בתי השער הנמוכים.', 'יחזקאל מ, ט; מ, יד; מ, טז · רש״י ומצודת דוד על מ, יד · רמח״ל, משכני עליון א, ד; ב, ב'),
    },
  },
  {
    key: 'lishkosHakodesh', zone: 'courts_gates', values: ['two_rows', 'ramchal_pillars', 'malbim_stepped_setbacks'],
    focusAmos: { pos: [-18, 46, -152], target: [-100, 9, -80], fov: 56 },
    en: {
      title: 'Chambers beside the House',
      optionA: choice('Two rows and a walk', 'A row of a hundred amos and a row of fifty stand on each side of a ten-amah walk. The upper storeys step back behind open galleries.', 'Yechezkel 42:1–8'),
      optionB: choice('Ramchal · one block on pillars', 'One block of 100 × 50 amos on each side, three storeys high, five amos from Beis HaChalifos. Three pillars stand in the thickness of each long wall, one at each end and one in the middle, and carry the narrower top storey. He calls these pillars Atikim. The cooking place of the Kohanim is in the north only. The heights, the setback and the size of the pillars are reconstructed.', 'Yechezkel 42:3, 5–6 · Ramchal, Mishkanei Elyon 1:8–10'),
      optionC: choice('Malbim & Gra · Pillarless stepped setbacks', 'Malbim and the Vilna Gaon read Yechezkel 42:1–6 as three-storey pillarless stepped setbacks cantilevered atop the lower chamber roofs without outer colonnade pillars (contrasting with Metzudas David’s terraced rows and Ramchal’s Atikim pillars).', 'Yechezkel 42:1–6 · Malbim on Yechezkel 42:1–6 · Bi’ur HaGra on Yechezkel 42:5–6'),
    },
    he: {
      title: 'הלשכות שבצדי הבית',
      optionA: choice('שתי שורות ומהלך', 'שורה של מאה אמה ושורה של חמישים משני צדי מהלך של עשר אמות. הקומות העליונות נסוגות וגזוזטראות פתוחות לפניהן.', 'יחזקאל מב, א–ח'),
      optionB: choice('רמח״ל · בניין אחד על עמודים', 'בכל צד בניין אחד של מאה על חמישים אמה, בן שלוש קומות, במרחק חמש אמות מבית החליפות. בעובי כל כותל ארוך שלושה עמודים, אחד בכל קצה ואחד באמצע, ועליהם נסמכת הקומה העליונה הצרה. אלה האתיקים לדבריו. מקום הבישול לכהנים בצפון בלבד. הגבהים, שיעור הנסיגה ומידת העמודים הם שחזור.', 'יחזקאל מב, ג; מב, ה–ו · רמח״ל, משכני עליון א, ח–י'),
      optionC: choice('מלבי״ם והגר״א · שלוש קומות נסוגות בלא עמודים', 'המלבי״ם וביאור הגר״א מפרשים ביחזקאל מב, א–ו שלוש קומות נסוגות זו על גבי גגות התחתונות בלא עמודי חוץ (שלא כטורי מצודת דוד ושלא כעמודי האתיקים של הרמח״ל).', 'יחזקאל מב, א–ו · מלבי״ם על יחזקאל מב, א–ו · ביאור הגר״א ליחזקאל מב, ה–ו'),
    },
  },
  {
    key: 'evenHashtiyah', zone: 'sanctuary', values: ['center', 'rambam_west'],
    focusAmos: { pos: [-118.8, 13.6, 2.8], target: [-126.5, 11.4, 0], fov: 58 },
    en: {
      title: 'Place of the Even HaShtiyah and Aron',
      optionA: choice('Center of the Kodesh HaKodashim', 'Places the Foundation Stone, the Aron, the jar of manna and the staff of Aharon at the center of the twenty-amah Devir.', 'Yoma 5:2, 53b · I Melachim 6:20'),
      optionB: choice('Rambam · West of the Kodesh HaKodashim', 'Rambam states that the stone stood “in its western part” without giving a numeric distance. The model reconstructs a shift of five amos west of center, moving the Aron, Solomon’s Cheruvim, the jar and the staff with it while stretching the poles to press the Paroches.', 'Rambam, Hilchos Beis HaBechirah 4:1 · Yoma 54a'),
    },
    he: {
      title: 'מקום אבן השתייה והארון',
      optionA: choice('במרכז קודש הקודשים', 'אבן השתייה, הארון, צנצנת המן ומטה אהרון מוצבים במרכז חלל הדביר שרוחבו עשרים אמה.', 'משנה יומא ה, ב; בבלי יומא נג ע״ב · מלכים א׳ ו, כ'),
      optionB: choice('רמב״ם · במערב קודש הקודשים', 'הרמב״ם כותב שהאבן הייתה במערבו של קודש הקודשים בלי לציין מרחק מספרי. בדגם שוחזרה הזזה של חמש אמות מערבה מן המרכז, ויחד עמה נעים הארון, כרובי שלמה, הצנצנת והמטה, והבדים נמתחים עד הפרוכת.', 'רמב״ם הלכות בית הבחירה ד, א · בבלי יומא נד ע״א'),
    },
  },
  {
    key: 'taimPlan', zone: 'second_temple', values: ['row_cells', 'rambam_nested'],
    focusAmos: { pos: [-78, 92, -62], target: [-106, 36, -24], fov: 56 },
    en: {
      title: 'Plan of the thirty-eight Ta’im in Bayis Sheni',
      optionA: choice('Row of chambers along the House', 'Five rooms run east to west between solid masonry walls, with the five-door chamber on the ground storey.', 'Mishnah Middos 4:3–4'),
      optionB: choice('Rambam · nested parallel spaces & Yetzi’im', 'Five nested parallel spaces per side (6 / 6 / 5 / 3 / 5 = 25 amos) plus three western tiers (3 + 3 + 2 = 8), totalling thirty-eight Ta’im, with the five-door cell on the middle storey above the Mesibah and exterior galleries of 5, 6 and 7 amos. Automatically pairs with Rambam’s tapered lion plan. Wall thickness of 0.8 amah and the passage at x = -100 are reconstructed.', 'Rambam, Hilchos Beis HaBechirah 4:4–6, 4:9–11 · Commentary to Middos 4:2–4'),
    },
    he: {
      title: 'מבנה שלושים ושמונה התאים בבית שני',
      optionA: choice('טור חדרים לאורך הבית', 'חמישה חדרים סדורים ממזרח למערב בין כתלים אטומים, ותא חמש הדלתות נמצא בקומה התחתונה.', 'משנה מדות ד, ג–ד'),
      optionB: choice('רמב״ם · תאים מקבילים ויציעים', 'חמישה חללים מקבילים מכל צד (6, 6, 5, 3 ו־5 אמות) ועוד שלושה טורים במערב (3, 3 ו־2), סך הכול שלושים ושמונה תאים. תא חמש הדלתות עולה לקומה האמצעית שמעל המסיבה, ובחוץ נבנים יציעים ברוחב חמש, שש ושבע אמות. נבחר יחד עם תבנית ההיצרות של הרמב״ם. עובי המחיצות ושער הפשפש הם שחזור.', 'רמב״ם הלכות בית הבחירה ד, ד–ו; ד, ט–יא · פירוש המשנה למדות ד, ב–ד'),
    },
  },
  {
    key: 'sheniAliyahProfile', zone: 'second_temple', values: ['unified_70', 'stepped_taim_roof'],
    focusAmos: { pos: [-172, 126, 128], target: [-101, 64, 0], fov: 54 },
    en: {
      title: 'Upper storey of Bayis Sheni · Aliyah and roofs of the Ta’im',
      optionA: choice('One block · the way up runs inside', 'The outer walls go up to the full height of the House. The way from the Mesibah to the Aliyah runs inside them, as the Rambam describes: the circuit is within the chambers round the Heichal. That the outer walls go up so high is the model’s inference from this. The Rambam’s tapered plan always has this form.', 'Mishnah Middos 4:5–7 · Rambam, Commentary to Middos 4:5'),
      optionB: choice('Aliyah alone above the roofs of the Ta’im', 'One goes over the roofs of the Ta’im to the south door of the Aliyah, between the Kodesh HaKodashim and the Heichal. Within it stand two poles of cedar with rungs, as R’ Shemayah describes. The Aliyah rises alone behind the Ulam. The flat roofs 45 amos above the floor, the 3-amah Ma’akeh round them and the 32-amah width of the Aliyah are a reconstruction. This also selects the stepped plan and the rows of chambers.', 'Mishnah Middos 4:5 · R’ Shemayah there'),
    },
    he: {
      title: 'הקומה העליונה בבית שני · העלייה וגגות התאים',
      optionA: choice('גוף אחד · הדרך עולה מבפנים', 'הכתלים החיצונים עולים עד מלוא גובה הבית. הדרך מן המסיבה אל העלייה עוברת בתוכם, כדברי הרמב״ם שההיקף הוא בתוך התאים המקיפים את ההיכל. גובהם של הכתלים החיצונים הוא מסקנת הדגם מכך. בתבנית ההיצרות של הרמב״ם זו הצורה היחידה.', 'משנה מדות ד, ה–ז · רמב״ם פירוש המשנה למדות ד, ה'),
      optionB: choice('עלייה לבדה מעל גגות התאים', 'הולכים על גגות התאים אל פתח העלייה שבדרום, בין קודש הקדשים ובין ההיכל. לפנים ממנו שני כלונסאות של ארז ושליבות ביניהם, כדברי ר׳ שמעיה. העלייה מתנשאת לבדה מאחורי האולם. הגגות השטוחים בגובה 45 אמה מן הרצפה, המעקה בן שלוש האמות שסביבם ורוחב העלייה, 32 אמה, הם שחזור. הבחירה קובעת גם את התבנית המדורגת ואת טורי החדרים.', 'משנה מדות ד, ה · ר׳ שמעיה שם'),
    },
  },
  {
    key: 'kohenHedyotAvnet', zone: 'vessels_garments', values: ['rambam_shaatnez', 'rashi_linen'],
    focusAmos: { pos: [-94.6, 12.2, 2.4], target: [-93.6, 11.8, 0], fov: 38 },
    en: {
      title: 'Sash (Avnet) of the Kohen Hedyot',
      optionA: choice('Rebbi & Rambam · Sha’atnez (wool & linen)', 'The ordinary Kohen’s avnet is woven of wool dyed Techeiles, Argaman, and Tola’as Shani blended with white linen, identical to the Kohen Gadol’s sash.', 'Yoma 12b (Rebbi) · Rambam, Hilchos Klei HaMikdash 8:1–2, 8:11'),
      optionB: choice('R’ Elazar b’R’ Shimon · Pure linen', 'R’ Elazar b’R’ Shimon holds that the sash of an ordinary Kohen is of linen. The sash that the Kohen Gadol wears through the year contains wool and linen in every opinion.', 'Yoma 12b (R’ Elazar b’R’ Shimon)'),
    },
    he: {
      title: 'אבנט כהן הדיוט',
      optionA: choice('רבי ורמב״ם · שעטנז (צמר ופשתן)', 'אבנט כהן הדיוט ארוג צמר תכלת, ארגמן ותולעת שני עם שש משזר, כאבנט הכהן הגדול.', 'בבלי יומא יב ע״ב (רבי) · רמב״ם הלכות כלי המקדש ח, א–ב; ח, יא'),
      optionB: choice('רבי אלעזר ברבי שמעון · של בוץ', 'רבי אלעזר ברבי שמעון סובר שאבנטו של כהן הדיוט של בוץ. אבנטו של כהן גדול בשאר ימות השנה, לדברי הכול של כלאים.', 'בבלי יומא יב ע״ב (רבי אלעזר ברבי שמעון)'),
    },
  },
  {
    key: 'meilCut', zone: 'vessels_garments', values: ['rambam_split', 'raavad_unsplit'],
    focusAmos: { pos: [-94.6, 11.4, 2.4], target: [-93.6, 11.2, 0], fov: 38 },
    en: {
      title: 'Cut of the Me’il',
      optionA: choice('Rambam · Split into two panels', 'The Me’il has no sleeves and divides into two panels (shnei kenafayim) from the neck down, joined only around the neck. Ramban also gives it two panels, but he opens it down the front. On the hem, Rashi hangs each bell between two pomegranates, as the model shows, while Ramban places the bells inside the hollow pomegranates.', 'Rambam, Hilchos Klei HaMikdash 9:3–4 · Rashi on Shemos 28:33 · Ramban on Shemos 28:31'),
      optionB: choice('Ra’avad · Unsplit robe', 'Ra’avad asks what source Rambam has for dividing the robe. Here it is whole on every side, like the shirt-shaped garment that Rashi describes. The bells stay between the pomegranates, as Rashi explains.', 'Ra’avad on Hilchos Klei HaMikdash 9:3 · Rashi on Shemos 28:4, 28:33'),
    },
    he: {
      title: 'גזרת המעיל',
      optionA: choice('רמב״ם · חלוק לשתי כנפיים', 'אין למעיל בית יד, והוא נחלק לשתי כנפיים מסוף הגרון עד למטה ומחובר רק כנגד הגרון. גם לרמב״ן יש לו שתי כנפיים, אלא שהוא פתוח מלפניו. בשוליו, לפי רש״י כל פעמון תלוי בין שני רימונים, וכך מוצג בדגם. לפי הרמב״ן הפעמונים טמונים בתוך הרימונים החלולים.', 'רמב״ם הלכות כלי המקדש ט, ג–ד · רש״י על שמות כח, לג · רמב״ן על שמות כח, לא'),
      optionB: choice('ראב״ד · מעיל שלם', 'הראב״ד שואל על חלוקת המעיל ברמב״ם: ״וגם זו מנין לו״. כאן המעיל שלם מכל צדדיו, כמין חלוק כדברי רש״י. הפעמונים נשארים בין הרימונים, כפירוש רש״י.', 'ראב״ד על הלכות כלי המקדש ט, ג · רש״י על שמות כח, ד; כח, לג'),
    },
  },
  {
    key: 'tzitzLines', zone: 'vessels_garments', values: ['two_lines', 'one_line'],
    focusAmos: { pos: [-94.5, 13.0, 1.3], target: [-93.6, 12.9, 0], fov: 32 },
    en: {
      title: 'Inscription lines on the Tzitz',
      optionA: choice('Rambam · Two lines, “LaHashem” above “Kodesh”', 'The gold plate is two fingers wide and reaches from ear to ear. Rambam rules that it is written on two lines, “Kodesh” below and “LaHashem” above. If it was written on one line it is valid, and at times it was written so.', 'Shabbos 63b · Sukkah 5a · Rambam, Hilchos Klei HaMikdash 9:1'),
      optionB: choice('Rabbi Eliezer b’R’ Yosi · One line, “Kodesh LaHashem”', 'Rabbi Eliezer b’R’ Yosi testified that he saw the Tzitz in Rome, with “Kodesh LaHashem” written on one line.', 'Shabbos 63b · Sukkah 5a · Shemos 28:36'),
    },
    he: {
      title: 'שורות הכתב שעל הציץ',
      optionA: choice('רמב״ם · שתי שיטין, ״לה׳״ למעלה מ״קודש״', 'טס הזהב רחב שתי אצבעות ומקיף מאוזן לאוזן. הרמב״ם פוסק שכותבים עליו בשתי שיטין, ״קודש״ מלמטה ו״לה׳״ מלמעלה. אם כתבוהו בשיטה אחת כשר, ופעמים כתבוהו כך.', 'בבלי שבת סג ע״ב · בבלי סוכה ה ע״א · רמב״ם הלכות כלי המקדש ט, א'),
      optionB: choice('רבי אליעזר ברבי יוסי · שיטה אחת, ״קודש לה׳״', 'רבי אליעזר ברבי יוסי העיד שראה את הציץ ברומי, וכתוב עליו ״קודש לה׳״ בשיטה אחת.', 'בבלי שבת סג ע״ב · בבלי סוכה ה ע״א · שמות כח, לו'),
    },
  },
  {
    // Legacy option key rashi_54 selects Rabbi Yehudah’s all-six-tefach-amah altar height (Keilim 17:10; Menachos 97a–98a).
    key: 'outerAltarHeight', zone: 'azarah_altar', values: ['rambam_58', 'rashi_54'],
    focusAmos: { pos: [34, 17, 28], target: [4, 11.5, 4], fov: 50 },
    en: {
      title: 'Height of the Outer Altar',
      optionA: choice('Rabbi Meir & Rambam · 53 tefachim to the hearth, 58 with horns', 'Following Rabbi Meir (Mishnah Keilim 17:10; Menachos 97a–98a) and the Rambam, the altar is ten amos high, with five-tefach amos for the Yesod and horns: Yesod 5, Sovev 30, and Makom HaMa’arachah 18 make 53 tefachim to the hearth, and 58 with the 5-tefach horns. Rashi explains this reckoning in the Gemara.', 'Mishnah Keilim 17:10 · Bavli Menachos 97a–98a · Rashi there · Rambam, Hilchos Beis HaBechirah 2:6–8'),
      optionB: choice('Rabbi Yehudah · 54 tefachim to the hearth, 60 with horns', 'Rabbi Yehudah (Mishnah Keilim 17:10; Bavli Menachos 97a–98a) rules that all building and Outer Altar measures used the full six-tefach amah: nine amos (54 tefachim) to the hearth and ten amos (60 tefachim) to the top of the horns. Markers show Rabbi Yehudah’s heights beside Rabbi Meir’s: 54 over 53 at the hearth, and 60 over 58 at the horns.', 'Mishnah Keilim 17:10 · Bavli Menachos 97a–98a · Mishnah Middos 3:1'),
    },
    he: {
      title: 'גובה המזבח החיצון',
      optionA: choice('רבי מאיר ורמב״ם · 53 טפחים עד המערכה, 58 עם הקרנות', 'לפי רבי מאיר (משנה כלים יז, י; בבלי מנחות צז ע״א–צח ע״א) והרמב״ם, גובה המזבח עשר אמות, אלא שאמת היסוד ואמת הקרנות בנות חמישה טפחים: יסוד 5, סובב 30 ומקום המערכה 18 הם 53 טפחים, ועם הקרנות (5) גובה כל המזבח 58 טפחים. רש״י מבאר את החשבון שבגמרא.', 'משנה כלים יז, י · בבלי מנחות צז ע״א–צח ע״א · רש״י שם · רמב״ם הלכות בית הבחירה ב, ו–ח'),
      optionB: choice('רבי יהודה · 54 טפחים עד המערכה, 60 עם הקרנות', 'רבי יהודה (משנה כלים יז, י; בבלי מנחות צז ע״א–צח ע״א) פוסק שכל מידות הבניין והמזבח החיצון נמדדו באמה בת שישה טפחים: תשע אמות (54 טפחים) עד המערכה ועשר אמות (60 טפחים) עד ראש הקרנות. הסימונים מציגים את גבהי רבי יהודה מול רבי מאיר: 54 מול 53 במערכה, ו־60 מול 58 בקרנות.', 'משנה כלים יז, י · בבלי מנחות צז ע״א–צח ע״א · משנה מדות ג, א'),
    },
  },
  {
    key: 'bazichimPlacement', zone: 'vessels_garments', values: ['rambam_beside', 'rashi_atop'],
    focusAmos: { pos: [-96.5, 13.4, -5.1], target: [-99, 12.1, -7], fov: 44 },
    en: {
      title: 'Placement of the Bazichim (frankincense bowls)',
      optionA: choice('Abba Shaul & Rambam · On the table, between the stacks', 'The two bowls stand on the table itself, in the space of two tefachim between the two stacks of bread.', 'Mishnah Menachos 11:5 (Abba Shaul) · Rambam, Hilchos Beis HaBechirah 3:14 · Hilchos Temidin 5:2'),
      optionB: choice('Chachamim · On top of the stacks', 'The Chachamim answer Abba Shaul from the verse “you shall place pure frankincense on each stack”. One bowl rests on the uppermost loaf of each stack.', 'Mishnah Menachos 11:5 · Vayikra 24:7 · Rashi on Menachos 96a'),
    },
    he: {
      title: 'מקום בזיכי הלבונה',
      optionA: choice('אבא שאול ורמב״ם · על השולחן בין המערכות', 'שני הבזיכים עומדים על השולחן עצמו, בריווח שני הטפחים שבין שתי המערכות.', 'משנה מנחות יא, ה (אבא שאול) · רמב״ם הלכות בית הבחירה ג, יד · הלכות תמידין ומוספין ה, ב'),
      optionB: choice('חכמים · על גבי המערכות', 'חכמים השיבו לאבא שאול מן הכתוב ״ונתת על המערכת לבונה זכה״. בזיך אחד מונח על החלה העליונה של כל מערכה.', 'משנה מנחות יא, ה · ויקרא כד, ז · רש״י על מנחות צו ע״א'),
    },
  },
  {
    key: 'heichalVesselDepth', zone: 'vessels_garments', values: ['rambam_third', 'raavad_half'],
    focusAmos: { pos: [-82, 18.5, 0], target: [-96, 11.5, 0], fov: 66 },
    en: {
      title: 'Depth of vessels in the Heichal',
      optionA: choice('Rambam · From a third of the Heichal inward', 'Rambam writes that the Menorah, the Shulchan and the Golden Altar stood “from a third of the Heichal inward”, facing the Paroches, with the altar drawn slightly outward. This describes an area. The model picks one point in it, ~13⅓ amos from the Paroches.', 'Rambam, Hilchos Beis HaBechirah 3:17 · Tosefta Yoma ch. 2'),
      optionB: choice('Baraisa & Rashi · Inner half of the Heichal', 'One Baraisa says that the vessels stood “from half the House inward” and another “from a third”. Rashi explains that both mean the inner twenty amos of the forty-amah Heichal. The model places them at the outer limit of that space, twenty amos from the Paroches.', 'Bavli Menachos 98b · Rashi there'),
    },
    he: {
      title: 'מרחק כלי ההיכל מן הפרוכת',
      optionA: choice('רמב״ם · משליש ההיכל ולפנים', 'הרמב״ם כותב שהמנורה, השולחן ומזבח הזהב היו מונחים ״משליש ההיכל ולפנים״ כנגד הפרוכת, והמזבח משוך מעט כלפי חוץ. לשון זו מתארת שטח. הדגם בוחר בו נקודה אחת, כ־13⅓ אמות מן הפרוכת.', 'רמב״ם הלכות בית הבחירה ג, יז · תוספתא יומא פרק ב'),
      optionB: choice('ברייתא ורש״י · חצי ההיכל הפנימי', 'ברייתא אחת אומרת שהכלים היו מונחים ״מחצי בית ולפנים״ ואחרת ״משליש הבית ולפנים״. רש״י מפרש ששתיהן מכוונות לעשרים האמה הפנימיות של ההיכל, שאורכו ארבעים. בדגם הם עומדים בגבול החיצון של שטח זה, עשרים אמה מן הפרוכת.', 'בבלי מנחות צח ע״ב · רש״י שם'),
    },
  },
  {
    key: 'argamanHue', zone: 'vessels_garments', values: ['rambam_crimson', 'raavad_purple'],
    focusAmos: { pos: [-94.6, 11.9, 2.4], target: [-93.6, 11.6, 0], fov: 38 },
    en: {
      title: 'Hue of Argaman wool',
      optionA: choice('Rambam · Deep red / crimson', 'Rambam describes Argaman as wool dyed red (adom), distinct from the sky-blue Techeiles and scarlet Tola’as Shani.', 'Rambam, Hilchos Klei HaMikdash 8:13'),
      optionB: choice('Ra’avad · Woven of two species or three colours', 'Ra’avad explains the name argaman as woven (arug) of two species (minim) or of three colours. The model shows this mixture as a purple tone.', 'Ra’avad on Hilchos Klei HaMikdash 8:13'),
    },
    he: {
      title: 'גוון הארגמן',
      optionA: choice('רמב״ם · צמר אדום', 'הרמב״ם מפרש שארגמן הוא צמר הצבוע אדום, נפרד מן התכלת ומן תולעת השני.', 'רמב״ם הלכות כלי המקדש ח, יג'),
      optionB: choice('ראב״ד · ארוג משני מינים או משלושה צבעים', 'הראב״ד מפרש ש״ארגמן״ נקרא כך משום שהוא ארוג משני מינים או משלושה צבעים. בדגם התערובת נראית כגוון סגול.', 'ראב״ד על הלכות כלי המקדש ח, יג'),
    },
  },
  {
    key: 'choshenTribeOrder', zone: 'vessels_garments', values: ['rambam_birth_order', 'midrash_leah_first'],
    focusAmos: { pos: [-94.4, 12.2, 1.4], target: [-93.6, 12.0, 0], fov: 32 },
    en: {
      title: 'Order of the tribes on the Choshen',
      optionA: choice('Rambam and Rashi · Birth order', 'Read each row from right to left in the Keilim Studio. In birth order, Dan and Naftali follow Yehudah in the second row. Yissachar ends the third row and Zevulun begins the fourth.', 'Rambam, Hilchos Klei HaMikdash 9:6–7 · Rashi on Shemos 28:10, 21'),
      optionB: choice('Shemos Rabbah · Leah’s sons first', 'The stones stay in their four rows. The names of Leah’s six sons fill the first two rows, ending with Yissachar and Zevulun. Dan, Naftali and Gad fill the third row, and Asher begins the fourth.', 'Shemos 28:17–21 · Shemos Rabbah 38:9'),
    },
    he: {
      title: 'סדר השבטים על אבני החושן',
      optionA: choice('רמב״ם ורש״י · כסדר לידתם', 'בתצוגת הכלים קוראים כל טור מימין לשמאל. לפי סדר הלידה, דן ונפתלי באים אחרי יהודה בטור השני. יששכר חותם את הטור השלישי וזבולן פותח את הרביעי.', 'רמב״ם הלכות כלי המקדש ט, ו–ז · רש״י על שמות כח, י וכא'),
      optionB: choice('שמות רבה · בני לאה תחילה', 'האבנים נשארות במקומן בארבעת הטורים. שמות ששת בני לאה ממלאים את שני הטורים הראשונים, עד יששכר וזבולן. בטור השלישי דן, נפתלי וגד, ואשר פותח את הטור הרביעי.', 'שמות כח, יז–כא · שמות רבה לח, ט'),
    },
  },
  {
    key: 'choshenUrimMode', zone: 'vessels_garments', values: ['rambam_yah_bulging', 'rashi_yeshurun_glow'],
    focusAmos: { pos: [-94.4, 12.2, 1.4], target: [-93.6, 12.0, 0], fov: 32 },
    en: {
      title: 'Choshen engraving & Urim VeTumim',
      optionA: choice('Rambam · “Shivtei Yah” & raised letters', 'Besides the names of the tribes and of Avraham, Yitzchak and Yaakov, the Choshen bears “Shivtei Yah”. The letters of the answer stand out (boltos) from the stones, as Rabbi Yochanan says. Reish Lakish says that they join together (mitztarfos), and Rashi explains both views.', 'Rambam, Hilchos Klei HaMikdash 9:7, 10:11 · Yoma 73b · Rashi there'),
      optionB: choice('Ramban · “Shivtei Yeshurun” & shining letters', 'The Gemara gives the added words as “Shivtei Yeshurun”. Ramban explains that through the holy Names of the Urim the letters shone from the stones to the eyes of the Kohen, and through the Tumim he knew how to join them.', 'Ramban on Shemos 28:30 · Yoma 73b'),
    },
    he: {
      title: 'חקיקת החושן ואותיות האורים ותומים',
      optionA: choice('רמב״ם · ״שבטי יה״ ואותיות בולטות', 'מלבד שמות השבטים ואבות העולם כתוב בחושן ״שבטי יה״. אותיות התשובה בולטות מן האבנים, כדברי רבי יוחנן. ריש לקיש אומר שהן מצטרפות, ורש״י מפרש את שתי הדעות.', 'רמב״ם הלכות כלי המקדש ט, ז; י, יא · בבלי יומא עג ע״ב · רש״י שם'),
      optionB: choice('רמב״ן · ״שבטי ישורון״ ואותיות מאירות', 'בגמרא התיבות הנוספות הן ״שבטי ישורון״. הרמב״ן מפרש שמכוח שמות הקודש של האורים האירו האותיות מן האבנים לעיני הכהן, ומכוח התומים ידע לצרפן.', 'רמב״ן על שמות כח, ל · בבלי יומא עג ע״ב'),
    },
  },
  {
    key: 'menorahEmergency', zone: 'vessels_garments', values: ['gold_mikshah', 'non_gold_hollow', 'wood_r_yose'],
    focusAmos: { pos: [-104.3, 12.4, 6.1], target: [-99, 11.8, 6.5], fov: 46 },
    en: {
      title: 'Menorah material & ornamentation',
      optionA: choice('Beaten gold (mikshah) · Full ornaments', 'Made of one solid talent of beaten gold with 22 goblets, 11 knops, and 9 flowers as commanded for the ideal Mikdash Menorah.', 'Rambam, Hilchos Beis HaBechirah 3:4–5 · Shemos 25:31–36'),
      optionB: choice('Emergency non-gold · Hollow & plain', 'When gold is unavailable (as in the Chashmonaim era), a valid Menorah may be hollow and crafted of tin or other metal without goblets, knops, or flowers.', 'Rambam, Hilchos Beis HaBechirah 3:4–5 · Menachos 28b · Rosh HaShanah 24b'),
      optionC: choice('R’ Yose b’R’ Yehudah · Wooden Menorah in emergency', 'R’ Yose b’R’ Yehudah permits even a Hasmonean emergency wooden Menorah when metal is unavailable — disputed by the Chachamim, who rule metal only (tin-plated iron spits).', 'Bavli Rosh HaShanah 24b · Bavli Menachos 28b (R’ Yose b’R’ Yehudah)'),
    },
    he: {
      title: 'חומר המנורה ועיטוריה',
      optionA: choice('זהב מקשה · בעיטורי גביעים כפתורים ופרחים', 'מנורת זהב טהור עשויה כמקשה אחת ובה עשרים ושנים גביעים, אחד עשר כפתורים ותשעה פרחים.', 'רמב״ם הלכות בית הבחירה ג, ד–ה · שמות כה, לא–לו'),
      optionB: choice('שעת הדחק · מתכת אחרת, חלולה וחלקה', 'כשאין זהב (כבימי החשמונאים) מותר לעשות מנורה חלולה משאר מתכות בלא גביעים, כפתורים ופרחים.', 'רמב״ם הלכות בית הבחירה ג, ד–ה · בבלי מנחות כח ע״ב · בבלי ראש השנה כד ע״ב'),
      optionC: choice('רבי יוסי ברבי יהודה · מנורת עץ בשעת הדחק', 'רבי יוסי ברבי יהודה מכשיר בשעת הדחק אף מנורת עץ של בית חשמונאי כשאין מתכת בנמצא — וחולקים עליו חכמים המצריכים מתכת דווקא (שפודי ברזל מחופים בבדיל).', 'בבלי ראש השנה כד ע״ב · בבלי מנחות כח ע״ב (רבי יוסי ברבי יהודה)'),
    },
  },
  {
    key: 'mishkanKerashim', zone: 'sanctuary', values: ['rashi_uniform', 'r_yehudah_tapered'],
    focusAmos: { pos: [-96, 9, 14], target: [-114, 5, 0], fov: 50 },
    en: {
      title: 'Thickness of the Mishkan planks (Kerashim)',
      optionA: choice('Rashi & R’ Nechemyah · Uniform 1 amah', 'Each upright plank maintains an even one-amah thickness from base to top, forming a flat vertical outer wall.', 'Shabbos 98b (R’ Nechemyah) · Rashi on Shemos 26:5, 26:17'),
      optionB: choice('R’ Yehudah · Tapered to a fingerbreadth', 'Each plank is one amah thick at the base and narrows evenly to one fingerbreadth (etzba) at the top.', 'Shabbos 98b (R’ Yehudah)'),
    },
    he: {
      title: 'עובי קרשי המשכן',
      optionA: choice('רש״י ור׳ נחמיה · אמה אחת שווה', 'כל קרש שומר על עובי אחיד של אמה אחת מתחתיתו ועד ראשו ויוצר כותל אנכי ישר.', 'בבלי שבת צח ע״ב (רבי נחמיה) · רש״י על שמות כו, ה; כו, יז'),
      optionB: choice('ר׳ יהודה · כלים והולכים עד כאצבע', 'עובי כל קרש אמה אחת מלמטה, והוא כלה והולך עד עובי אצבע אחת בראשו.', 'בבלי שבת צח ע״ב (רבי יהודה)'),
    },
  },
  {
    key: 'mishkanRoof', zone: 'sanctuary', values: ['rashi_flat', 'netziv_raised_ohel'],
    focusAmos: { pos: [-92, 16, 18], target: [-114, 8, 0], fov: 52 },
    en: {
      title: 'Layers of the Mishkan roof',
      optionA: choice('Rashi · Goat hair directly on the linen', 'The linen, goat-hair, ram-skin and tachash coverings lie flat, one directly on another, across the ten-amah width.', 'Shemos 26:7–14 · Rashi on 26:12–14 · Shabbos 98b'),
      optionB: choice('Netziv · A tefach of air beneath the goat hair', 'The roof stays flat. The Netziv writes that the goat hair is a tent of its own, not a cover lying on the linen, because no tent is less than a tefach. He suggests poles one tefach wide laid between the two.', 'Netziv, Ha’amek Davar on Shemos 26:7'),
    },
    he: {
      title: 'שכבות גג המשכן',
      optionA: choice('רש״י · יריעות העזים מונחות על יריעות השש', 'יריעות השש, יריעות העזים, עורות האילים ועורות התחשים פרושים בשטוח, זה על גבי זה, על פני עשר האמות.', 'שמות כו, ז–יד · רש״י על כו, יב–יד · בבלי שבת צח ע״ב'),
      optionB: choice('נצי״ב · טפח אוויר תחת יריעות העזים', 'הגג נשאר שטוח. הנצי״ב כותב שיריעות העזים אינן כיסוי המונח על יריעות השש אלא אוהל בפני עצמו, ואין אוהל פחות מטפח. לכן הוא מציע שהניחו ביניהן כלונסאות ברוחב טפח.', 'נצי״ב, העמק דבר על שמות כו, ז'),
    },
  },
  {
    key: 'mishkanCourtyardMasach', zone: 'courts_gates', values: ['baraisa_offset', 'inline_rolled'],
    focusAmos: { pos: [-8, 9, 18], target: [-34, 2.5, 0], fov: 52 },
    en: {
      title: 'Courtyard east entrance screen (Masach)',
      optionA: choice('Baraisa d’Meleches HaMishkan · 10 amos east', 'Stands on its four pillars ten amos east of the courtyard line (derived from Bamidbar 4:26), fully lowered to screen the opening while people enter around either end.', 'Baraisa d’Meleches HaMishkan Ch. 5 · Bamidbar 4:26 · Malbim on Shemos 27:16'),
      optionB: choice('Rashi & Malbim · In-line, rolled above', 'Stands in line with the two fifteen-amah linen hangings on its four pillars, gathered and rolled horizontally along the top crossbar above the opening (or lowered when closed).', 'Shemos 27:16 · Rashi & Malbim there'),
    },
    he: {
      title: 'מיקום מסך שער החצר במשכן',
      optionA: choice('ברייתא דמלאכת המשכן · עשר אמות מזרחה', 'עומד על ארבעת עמודיו עשר אמות מזרחה מקו החצר (נלמד מבמדבר ד, כו), פרוש במלואו לפני הפתח והכניסה משני צדדיו.', 'ברייתא דמלאכת המשכן פרק ה · במדבר ד, כו · מלבי״ם על שמות כז, טז'),
      optionB: choice('רש״י ומלבי״ם · בקו הקלעים, מגולגל למעלה', 'עומד בקו אחד עם שתי כתפות קלעי השש בנות חמש עשרה האמות, מגולגל לרוחב העליון מעל הפתח (או מורד בעת סגירתו).', 'שמות כז, טז · רש״י ומלבי״ם שם'),
    },
  },
  {
    key: 'mishkanDegalim', zone: 'courts_gates', values: ['bamidbar_rabbah_emblems', 'rashi_colors'],
    focusAmos: { pos: [1871, 195, 10], target: [1893, 196.2, 0], fov: 44 },
    en: {
      title: 'Wilderness camp banners (Degalim)',
      optionA: choice('Bamidbar Rabbah 2:7 · Stone colors & emblems', 'Each of the twelve tribal banners and Levi’s tri-color Barekes standard bears its Choshen stone color (including Binyamin’s 12-color Yashfeh) woven with its traditional emblem (lion, sun and moon, ship, mandrakes, Shechem, camp, ox, wolf, wild ox, serpent, deer, olive tree, and Urim v’Tumim).', 'Bamidbar Rabbah 2:7 · Bamidbar 2:2'),
      optionB: choice('Rashi · Solid dyed cloths only', 'Following Rashi on Bamidbar 2:2, each Degel is a pure dyed cloth matching its tribe’s Choshen stone (including Binyamin’s 12-color Yashfeh and Levi’s white, black, and red Barekes) with a woven border and no figures or emblems.', 'Rashi on Bamidbar 2:2 · Bamidbar Rabbah 2:7'),
    },
    he: {
      title: 'דגלי המחנות במדבר',
      optionA: choice('במדבר רבה ב, ז · צבעי האבנים וסמלי השבטים', 'כל אחד משנים עשר דגלי השבטים ודגל לוי בצבע אבן החושן שלו (כולל ישפה של בנימין בשנים עשר צבעים וברקת של לוי לבן שחור ואדום) עם הסמל המצויר עליו.', 'במדבר רבה ב, ז · במדבר ב, ב'),
      optionB: choice('רש״י · מפות צבועות בלבד ללא ציור', 'לפי רש״י על במדבר ב, ב כל דגל הוא מפה צבועה בצבע אבן השבט שבחושן (כולל ישפה של בנימין וברקת של לוי) במסגרת ארוגה ללא ציורים או סמלים.', 'רש״י על במדבר ב, ב · במדבר רבה ב, ז'),
    },
  },
  {
    key: 'aronPoles', zone: 'vessels_garments', values: ['rashi_long', 'ramban_short'],
    focusAmos: { pos: [-119.8, 12.6, 2.2], target: [-123.5, 11.2, 0], fov: 44 },
    en: {
      title: 'Position of the Aron poles (Badim)',
      optionA: choice('Rashi · At the 1½-amah ends, 2½ amos apart', 'The rings are on the two 1½-amah ends and the poles run along them, so the 2½-amah length of the Aron lies between the poles. Two men can then walk between them at each end. In the Temple the poles point east and press on the Paroches.', 'Rashi on Shemos 25:12 · Menachos 98a–b · Rashi there'),
      optionB: choice('Ramban · Along the 2½-amah sides', 'The rings are on the two long sides, so the whole 2½-amah length lies between one ring and the next and the bearers walk in that space. Ramban describes the Aron with its length toward the east and its rings on north and south. The model keeps its length from north to south, so these sides face east and west.', 'Ramban on Shemos 25:12'),
    },
    he: {
      title: 'מקום בדי הארון',
      optionA: choice('רש״י · בצדי הרוחב (אמה וחצי), אמתיים וחצי בין הבדים', 'הטבעות בשני צדי הרוחב של הארון, אמה וחצי כל אחד, והבדים נמשכים לאורכם. אורך הארון, אמתיים וחצי, מפסיק בין בד לבד, ושני בני אדם יכולים להלך ביניהם. במקדש פונים הבדים למזרח ודוחקים בפרוכת.', 'רש״י על שמות כה, יב · בבלי מנחות צח ע״א–ע״ב · רש״י שם'),
      optionB: choice('רמב״ן · לאורך צלעות האורך (אמתיים וחצי)', 'הטבעות בשתי צלעות האורך, וכל אורך הארון, אמתיים וחצי, מפסיק בין טבעת לטבעת, ושם מהלכים הנושאים. הרמב״ן מתאר את אורך הארון למזרח ואת הטבעות בצפון ובדרום. בדגם נשאר אורכו מצפון לדרום, ולכן צלעות אלו פונות למזרח ולמערב.', 'רמב״ן על שמות כה, יב'),
    },
  },
  {
    key: 'menorahBase', zone: 'vessels_garments', values: ['rambam_tripod', 'rashi_box'],
    focusAmos: { pos: [-103.5, 11.6, 5.2], target: [-99, 10.6, 6.5], fov: 42 },
    en: {
      title: 'Shape of the Menorah base (Yerech)',
      optionA: choice('Rambam · Three-legged tripod', 'The central shaft rests on a triangular flared base supported by three curved legs, per Hilchos Beis HaBechirah.', 'Rambam, Hilchos Beis HaBechirah 3:2 · Shemos 25:31'),
      optionB: choice('Rashi · Box with three legs (Yerech)', 'The foot of the Menorah is made like a box, and three legs come out of it downward.', 'Rashi on Shemos 25:31'),
    },
    he: {
      title: 'צורת ירך המנורה (הבסיס)',
      optionA: choice('רמב״ם · תלת־רגל (שלוש רגליים)', 'הקנה המרכזי ניצב על בסיס משולש הנתמך בשלוש רגליים, כדברי הרמב״ם בהלכות בית הבחירה.', 'רמב״ם הלכות בית הבחירה ג, ב · שמות כה, לא'),
      optionB: choice('רש״י · כמין תיבה ושלוש רגליים', 'הירך היא הרגל של מטה, העשויה כמין תיבה, ושלוש רגליים יוצאות הימנה למטה.', 'רש״י על שמות כה, לא'),
    },
  },
  {
    key: 'shulchanMisgeres', zone: 'vessels_garments', values: ['rambam_below', 'rashi_above'],
    focusAmos: { pos: [-96.5, 13.0, -5.3], target: [-99, 11.6, -7], fov: 42 },
    en: {
      title: 'Position of the Shulchan frame (Misgeres)',
      optionA: choice('Chachamim · Below the tabletop', 'The one-tefach frame joins the four legs beneath the tabletop, and the top stays flat. The Chachamim answer R’ Yose with this reading, and Rashi brings it as one of two views.', 'Menachos 96b (Chachamim) · Rashi on Shemos 25:25'),
      optionB: choice('R’ Yose · Above the tabletop', 'The one-tefach frame rises above the table around its edges, like the rim of the tables of princes. Rashi brings this as the other view.', 'Menachos 96b (R’ Yose) · Rashi on Shemos 25:25'),
    },
    he: {
      title: 'מקום מסגרת השולחן',
      optionA: choice('חכמים · מתחת לדף השולחן', 'המסגרת ברוחב טפח מחברת את ארבע הרגליים מתחת לדף, וראש השולחן חלק. כך השיבו חכמים לרבי יוסי, ורש״י מביא זאת כאחת משתי הדעות.', 'בבלי מנחות צו ע״ב (חכמים) · רש״י על שמות כה, כה'),
      optionB: choice('רבי יוסי · מעל דף השולחן', 'המסגרת ברוחב טפח עולה סביב שפת השולחן מלמעלה, כדרך שעושים לשולחנות שרים. רש״י מביא זאת כדעה האחרת.', 'בבלי מנחות צו ע״ב (רבי יוסי) · רש״י על שמות כה, כה'),
    },
  },
  {
    key: 'rishonUlamHeight', zone: 'sanctuary', values: ['melachim_30', 'divrei_hayamim_120'],
    focusAmos: { pos: [-10, 68, 72], target: [-74, 42, 0], fov: 56 },
    en: {
      title: 'Height of the Bayis Rishon Ulam',
      optionA: choice('Melachim I · Flush 30 amos', 'Follows the 30-amah height of the main Sanctuary hall, giving a unified horizontal roofline.', 'Melachim I 6:2–3 · Rashi there'),
      optionB: choice('Divrei HaYamim II · Monumental 120-amah tower', 'Raises the Ulam entrance facade to a monumental 120 amos, as stated in II Divrei HaYamim and explained by Radak, Ralbag, and Metzudos.', 'Divrei HaYamim II 3:4 · Radak, Ralbag & Metzudos there'),
    },
    he: {
      title: 'גובה האולם בבית ראשון',
      optionA: choice('מלכים א · שלושים אמה בגובה הבית', 'האולם עומד בגובה שלושים אמה בשווה עם גג ההיכל והדביר בקו אופקי אחיד.', 'מלכים א ו, ב–ג · רש״י שם'),
      optionB: choice('דברי הימים ב · מגדל בן מאה ועשרים אמה', 'חזית האולם מתנשאת לגובה מאה ועשרים אמה, ככתוב בדברי הימים ב וכביאורי רד״ק, רלב״ג ומצודות.', 'דברי הימים ב ג, ד · רד״ק, רלב״ג ומצודות שם'),
    },
  },
  {
    key: 'sheniAzarahGates', zone: 'second_temple', values: ['middos_7', 'abba_yosi_13'],
    focusAmos: { pos: [52, 130, 88], target: [-56, 20, 0], fov: 62 },
    en: {
      title: 'Number of Azarah gates in Bayis Sheni',
      optionA: choice('Middos & Rambam · 7 Azarah gates', 'Three gates on the north, three on the south, and Nikanor on the east form the seven principal gates of the Azarah.', 'Mishnah Middos 1:4–5, 2:6 · Rambam, Hilchos Beis HaBechirah 5:4–5'),
      optionB: choice('Abba Yosi ben Chanan · 13 Azarah gates', 'Records thirteen gates around the Azarah court, including the two small wickets flanking Nikanor (Middos 2:6), following Shekalim 6:3, R’ Shemayah, Tosefos Yom Tov (Tzuras HaBayis), and R’ Shlomo Sirilio.', 'Mishnah Middos 2:6 · Shekalim 6:3 · R’ Shemayah · Tosefos Yom Tov (Tzuras HaBayis) · R’ Shlomo Sirilio'),
    },
    he: {
      title: 'מספר שערי העזרה בבית שני',
      optionA: choice('משנה מדות ורמב״ם · שבעה שערים', 'שלושה שערים בצפון, שלושה בדרום ושער ניקנור במזרח — שבעת השערים העיקריים של העזרה.', 'משנה מדות א, ד–ה; ב, ו · רמב״ם הלכות בית הבחירה ה, ד–ה'),
      optionB: choice('אבא יוסי בן חנן · שלושה עשר שערים', 'מונה שלושה עשר שערים מסביב לעזרה, ובהם שני פשפשין לצדי שער ניקנור, על פי משנת שקלים וביאורי ר׳ שמעיה, תוספות יום טוב (צורת הבית) ור׳ שלמה סיריליאו.', 'משנה מדות ב, ו · שקלים ו, ג · ר׳ שמעיה · תוספות יום טוב (צורת הבית) · ר׳ שלמה סיריליאו'),
    },
  },
  {
    key: 'masterLayout', zone: 'courts_gates', values: ['yechezkel_500', 'ramchal_334x329'],
    focusAmos: { pos: [220, 175, 220], target: [-20, 10, 0], fov: 56 },
    en: {
      title: 'Third Temple Master Layout',
      optionA: choice('Yechezkel · 500 × 500 square', 'Standard prophetic court envelope of 500 × 500 amos with 100-amah gate spacing, 25-amah gatehouses, and full western yard.', 'Yechezkel 40:5–27, 42:15–20 · Mishnah Middos 2:1, 5:1'),
      optionB: choice('Ramchal · 334 × 329 Mishkanei Elyon', 'Ramchal’s compact 334 × 329 amos envelope enclosing a 317 × 312 amos court, an 11-amah rear margin behind the House, 50-amah gatehouses, and 60-amah Eilim pillars.', 'Ramchal, Mishkanei Elyon 1:1–1:9, 2:2–2:5 · Yechezkel 40:5–27'),
    },
    he: {
      title: 'מתאר־העל של בית שלישי',
      optionA: choice('יחזקאל · ריבוע 500 × 500', 'מתאר החצר הנבואי התקני של 500 על 500 אמה, מרווח של 100 אמה בין השערים, בתי שער בגובה 25 אמה וגזרה מערבית מלאה.', 'יחזקאל מ, ה–כז; מב, טו–כ · משנה מדות ב, א; ה, א'),
      optionB: choice('רמח״ל · 334 × 329 משכני עליון', 'מעטפת החצר של הרמח״ל במידת 334 על 329 אמה המקיפה חצר של 317 על 312 אמה, מרווח אחורי של 11 אמה מאחורי הבית, שערי 50 אמה ועמודי אילים בני 60 אמה.', 'רמח״ל, משכני עליון א, א–ט; ב, ב–ה · יחזקאל מ, ה–כז'),
    },
  },
  {
    key: 'yomKippurMusafOrder', zone: 'avodah_rites', values: ['r_akiva_morning', 'r_eliezer_afternoon'],
    focusAmos: { pos: [-1.5, 18.4, 14], target: [4, 14.6, 3.6], fov: 52 },
    en: {
      title: 'Yom Kippur Musaf Order',
      optionA: choice('R’ Akiva, Rashi & Rambam · Bull & 7 lambs in morning', 'Per R’ Akiva in the Tosefta quoted in the Gemara (Yoma 70a–b), Rashi, and Rambam (Avodas Yom HaKippurim 4:1–2), the Musaf bull and seven lambs accompany the morning Tamid, leaving the outer Musaf goat and two rams for after Torah reading. In the Mishnah (Yoma 7:3) R’ Akiva puts the bull with the afternoon Tamid.', 'Tosefta quoted in Bavli Yoma 70a–b · Rashi there · Rambam, Hilchos Avodas Yom HaKippurim 4:1–2'),
      optionB: choice('R’ Eliezer · Bull & 7 lambs after Torah reading', 'Per R’ Eliezer (Yoma 70a–b), the Musaf bull and seven lambs are postponed until after Torah reading and offered alongside the outer Musaf goat and two rams before the afternoon Tamid.', 'Bavli Yoma 70a–b · Mishnah Yoma 7:3'),
    },
    he: {
      title: 'סדר מוסף יום הכיפורים',
      optionA: choice('רבי עקיבא, רש״י ורמב״ם · פר ושבעה כבשים בשחרית', 'לפי רבי עקיבא בתוספתא המובאת בגמרא (יומא ע ע״א–ע״ב), רש״י והרמב״ם (עבודת יום הכיפורים ד, א–ב), פר המוסף ושבעת הכבשים קרבים עם תמיד של שחר, ושעיר המוסף החיצון ושני האילים קרבים אחר קריאת התורה. במשנה (יומא ז, ג) רבי עקיבא מצרף את הפר לתמיד של בין הערביים.', 'תוספתא המובאת בבבלי יומא ע ע״א–ע״ב · רש״י שם · רמב״ם הלכות עבודת יום הכיפורים ד, א–ב'),
      optionB: choice('רבי אליעזר · פר ושבעה כבשים אחר קריאת התורה', 'לפי רבי אליעזר (יומא ע ע״א–ע״ב), פר המוסף ושבעת הכבשים נדחים לאחר קריאת התורה וקרבים יחד עם שעיר המוסף החיצון ושני האילים קודם תמיד של בין הערביים.', 'בבלי יומא ע ע״א–ע״ב · משנה יומא ז, ג'),
    },
  },
  {
    key: 'mikdashShofar', zone: 'avodah_rites', values: ['mishnah_ibex', 'rambam_ram'],
    focusAmos: { pos: [8, 3, 8.2], target: [-1.2, 2.85, 0.5], fov: 42 },
    en: {
      title: 'Rosh Hashanah Shofar in the Mikdash',
      optionA: choice('Mishnah · Straight ibex horn', 'A straight wild-goat (ibex) horn with gold plating away from the mouthpiece, blown between two silver trumpets.', 'Mishnah Rosh Hashanah 3:3 · Bavli Rosh Hashanah 27a'),
      optionB: choice('Rambam & R’ Yehudah · Bent ram’s horn', 'Following R’ Yehudah and Rambam, a curved ram’s horn blown between the two silver trumpets at the eastern gates.', 'Rambam, Hilchos Shofar 1:1–2 · Mishnah Rosh Hashanah 3:3'),
    },
    he: {
      title: 'שופר ראש השנה במקדש',
      optionA: choice('משנה · קרן יעל פשוטה', 'שופר של יעל פשוט שציפוי הזהב שלו שלא במקום הנחת הפה, נתקע בין שתי חצוצרות כסף.', 'משנה ראש השנה ג, ג · בבלי ראש השנה כז ע״א'),
      optionB: choice('רמב״ם ורבי יהודה · קרן איל כפופה', 'כדעת רבי יהודה והרמב״ם, קרן של איל כפופה הנתקעת בין שתי חצוצרות הכסף בשערי מזרח.', 'רמב״ם הלכות שופר א, א–ב · משנה ראש השנה ג, ג'),
    },
  },
  {
    key: 'sukkosAravahCircuit', zone: 'avodah_rites', values: ['rambam_lulav', 'rashi_aravah'],
    focusAmos: { pos: [40, 30, 46], target: [0, 4, 4], fov: 50 },
    en: {
      title: 'Sukkos Altar Circuit (Hoshanos)',
      optionA: choice('R’ Elazar & Rambam · With Lulavim', 'Following R’ Elazar (Sukkah 43b) and Rambam, the Kohanim circle the altar once daily and seven times on Hoshanah Rabbah carrying the bound Lulav and Esrog.', 'Bavli Sukkah 43b · Mishnah Sukkah 4:5 · Rambam, Hilchos Lulav 7:23'),
      optionB: choice('R’ Chanina & Rav Nachman · With Aravos', 'Following R’ Chanina and Rav Nachman (Sukkah 43b), the Kohanim circle the altar carrying tall willow branches (Aravos) in hand.', 'Bavli Sukkah 43b · Mishnah Sukkah 4:5'),
    },
    he: {
      title: 'הקפות המזבח בסוכות (הושענות)',
      optionA: choice('רבי אלעזר ורמב״ם · בלולבים', 'לדעת רבי אלעזר (סוכה מג ע״ב) והרמב״ם מקיפים הכהנים את המזבח פעם אחת בכל יום ושבע פעמים בהושענא רבה ולולביהם ואתרוגיהם בידיהם.', 'בבלי סוכה מג ע״ב · משנה סוכה ד, ה · רמב״ם הלכות לולב ז, כג'),
      optionB: choice('רבי חנינא ורב נחמן · במורביות ערבה', 'לדעת רבי חנינא ורב נחמן (סוכה מג ע״ב) מקיפים הכהנים את המזבח כשמורביות ערבה גבוהות בידיהם.', 'בבלי סוכה מג ע״ב · משנה סוכה ד, ה'),
    },
  },
  {
    key: 'duchanSteps', zone: 'azarah_altar', values: ['r_eliezer', 'tanna_kamma'],
    focusAmos: { pos: [17, 12, -25], target: [35, 6, -13], fov: 50 },
    en: {
      title: 'Duchan & Ezras Yisrael Boundary',
      optionA: choice('R’ Eliezer ben Yaakov & Rambam · 2½-amah stepped Duchan', 'A one-amah step topped by three half-amah Duchan steps raises Ezras Kohanim 2½ amos above Ezras Yisrael (eastern ascent in Bayis Shlishi).', 'Mishnah Middos 2:6 · Rambam, Hilchos Beis HaBechirah 6:3'),
      optionB: choice('Tanna Kamma & Rosh · Rashei Pisfasin & western-stepped platform', 'Cedar boundary beams (Rashei Pisfasin) divide Ezras Yisrael and Ezras Kohanim on one plane, with a raised Levite Duchan platform ascended from the inner side.', 'Mishnah Middos 2:6 · Rosh & R’ Shemayah there · Tiferes Yisrael'),
    },
    he: {
      title: 'הדוכן וגבול עזרת ישראל וכהנים',
      optionA: choice('רבי אליעזר בן יעקב ורמב״ם · מעלה אמה ושלוש מעלות הדוכן', 'מעלה בת אמה ועליה שלוש מעלות בנות חצי אמה מגביהות את עזרת כהנים שתי אמות וחצי מעל עזרת ישראל.', 'משנה מדות ב, ו · רמב״ם הלכות בית הבחירה ו, ג'),
      optionB: choice('תנא קמא ורא״ש · ראשי פספסין ודוכן נפרד', 'ראשי פספסין של עץ מבדילים בין עזרת ישראל לעזרת כהנים, ודוכן הלויים עומד כבימה מוגבהת שמעלותיה מצידה הפנימי.', 'משנה מדות ב, ו · רא״ש ורבנו שמעיה שם · תפארת ישראל'),
    },
  },
  {
    key: 'mishkanAltarHeight', zone: 'azarah_altar', values: ['r_yehudah_3', 'r_yose_10'],
    focusAmos: { pos: [-44, 9, 14], target: [-59, 4, 0], fov: 54 },
    en: {
      title: 'Mishkan Bronze Altar Height & Karkov',
      optionA: choice('R’ Yehudah · 3 amos high (Karkov at 1½ amos)', 'Following R’ Yehudah (devarim kichsavan, Zevachim 59b), the portable bronze altar stands literally three amos high, with its one-amah Karkov walkway ledge halfway up above the copper Machbar.', 'Shemos 27:1, 5 · Bavli Zevachim 59b–60a · Rashi on Shemos 27:1'),
      optionB: choice('R’ Yose · 10 amos high (Karkov at 6 amos)', 'R’ Yose learns from the inner altar that the height is twice the length, ten amos. The three amos of the verse are measured from the edge of the Karkov upward. Rashi brings both opinions.', 'Bavli Zevachim 59b–60a · Rashi on Shemos 27:1, 5'),
    },
    he: {
      title: 'גובה מזבח הנחושת והכרכוב במשכן',
      optionA: choice('רבי יהודה · שלוש אמות (כרכוב בחצי גובהו)', 'לדעת רבי יהודה (דברים ככתבן, זבחים נט ע״ב), מזבח הנחושת עומד בגובה שלוש אמות כפשוטו, והכרכוב ברוחב אמה מקיף אותו בחצי גובהו מעל המכבר.', 'שמות כז, א, ה · בבלי זבחים נט ע״ב–ס ע״א · רש״י על שמות כז, א'),
      optionB: choice('רבי יוסי · עשר אמות (כרכוב בגובה שש אמות)', 'רבי יוסי לומד מן המזבח הפנימי שגובהו פי שניים כאורכו, הרי עשר אמות. שלוש האמות שבכתוב נמדדות משפת הכרכוב ולמעלה. רש״י מביא את שתי הדעות.', 'בבלי זבחים נט ע״ב–ס ע״א · רש״י על שמות כז, א, ה'),
    },
  },
  {
    key: 'kiyorSpigots', zone: 'vessels_garments', values: ['ben_katin_12', 'original_2'],
    focusAmos: { pos: [-16, 10, 23], target: [-24, 5.7, 16], fov: 46 },
    en: {
      title: 'Kiyor Spigots & Ben Katin’s Muchni',
      optionA: choice('Ben Katin · 12 spigots & Muchni', 'Ben Katin expanded the Kiyor to twelve bronze spigots (Dadim) for twelve Kohanim at once, and built the Muchni to keep its water fit overnight (choose pulley wheel or holding reservoir below).', 'Mishnah Yoma 3:10 · Mishnah Tamid 1:4 · Rambam, Hilchos Beis HaBechirah 3:18 · Bi’as HaMikdash 5:14'),
      optionB: choice('Original Kiyor · 2 spigots, no Muchni', 'Before Ben Katin’s innovation, the bronze Kiyor carried two spigots and had no overnight Muchni mechanism.', 'Mishnah Yoma 3:10 · Bavli Yoma 37a'),
    },
    he: {
      title: 'דדי הכיור והמוכני של בן קטין',
      optionA: choice('בן קטין · שנים עשר דדים ומוכני', 'בן קטין עשה שנים עשר דדים לכיור כדי שיקדשו בו שנים עשר כהנים כאחת, והתקין מוכני לשמור שמימיו לא ייפסלו בלינה (ניתן לבחור להלן גלגל או מכל).', 'משנה יומא ג, י · משנה תמיד א, ד · רמב״ם הלכות בית הבחירה ג, יח · ביאת המקדש ה, יד'),
      optionB: choice('הכיור המקורי · שני דדים ללא מוכני', 'קודם תקנת בן קטין היו לכיור שני דדים בלבד ולא היה לו מוכני.', 'משנה יומא ג, י · בבלי יומא לז ע״א'),
    },
  },
  {
    key: 'menorahHeight', zone: 'vessels_garments', values: ['shmuel_18', 'toras_haolah_17'],
    focusAmos: { pos: [-94.6, 12.8, 3.5], target: [-99, 11.7, 6.5], fov: 48 },
    en: {
      title: 'Menorah Height (18 vs. 17+ Tefachim)',
      optionA: choice('Shmuel & Rambam · 18 tefachim (3 amos)', 'Per Shmuel in the name of an elder (Menachos 28b), Baraisa d’Meleches HaMishkan ch. 10, and Rambam, the Menorah stands eighteen tefachim (three full amos) high.', 'Bavli Menachos 28b · Baraisa d’Meleches HaMishkan ch. 10 · Rambam, Hilchos Beis HaBechirah 3:10'),
      optionB: choice('Toras HaOlah · 17 tefachim + fraction', 'A Midrashic and Kabbalistic tradition cited by Rema (Toras HaOlah 1:17) counts seventeen tefachim and a fraction.', 'Rema, Toras HaOlah 1:17'),
    },
    he: {
      title: 'גובה המנורה (18 מול 17 טפחים ומשהו)',
      optionA: choice('שמואל ורמב״ם · 18 טפחים (3 אמות)', 'לדעת שמואל משמיה דסבא (מנחות כח ע״ב), ברייתא דמלאכת המשכן פרק י והרמב״ם, גובה המנורה שמונה עשר טפחים שהם שלוש אמות שלמות.', 'בבלי מנחות כח ע״ב · ברייתא דמלאכת המשכן פרק י · רמב״ם הלכות בית הבחירה ג, י'),
      optionB: choice('תורת העולה · 17 טפחים ומשהו', 'מסורת מדרשית וקבלית המובאת ברמ״א (תורת העולה א, יז) מונה שבעה עשר טפחים ומשהו.', 'רמ״א תורת העולה א, יז'),
    },
  },
  {
    key: 'ezrasNashimGallery', zone: 'second_temple', values: ['three_sides', 'four_sides'],
    focusAmos: { pos: [84, 34, 42], target: [42, 18, 0], fov: 54 },
    en: {
      title: 'Ezras Nashim G’zuztra Balcony Wrap',
      optionA: choice('Tosefta Sukkah · Three sides (N, E, S)', 'Per Tosefta Sukkah 4:1, the women’s balcony runs along the north, east, and south walls of Ezras Nashim, leaving the western Nikanor wall open above the fifteen steps. Rambam (Beis HaBechirah 5:9) says only that the court was surrounded by a gallery.', 'Tosefta Sukkah 4:1 · Mishnah Middos 2:5'),
      optionB: choice('Rashi & Tiferes Yisrael · Full four-side perimeter', 'Additional western gallery wings flank the Nikanor Gate above the fifteen steps so the balcony surrounds Ezras Nashim on all four sides.', 'Bavli Sukkah 51b · Rashi there · Tiferes Yisrael on Middos 2:5'),
    },
    he: {
      title: 'היקף הגזוזטרה בעזרת נשים',
      optionA: choice('תוספתא סוכה · שלוש רוחות (צפון, מזרח ודרום)', 'על פי תוספתא סוכה ד, א מקיפה הגזוזטרה את עזרת הנשים מצפון, ממזרח ומדרום, וכותל שער ניקנור שבמערב נשאר פתוח מעל חמש עשרה המעלות. הרמב״ם (בית הבחירה ה, ט) כותב רק שהעזרה הייתה מוקפת גזוזטרה.', 'תוספתא סוכה ד, א · משנה מדות ב, ה'),
      optionB: choice('רש״י ותפארת ישראל · ארבע רוחות סביב', 'אגפי גזוזטרה נוספים משני צדי שער ניקנור משלימים היקף מלא בארבע רוחות עזרת הנשים לשמחת בית השואבה.', 'בבלי סוכה נא ע״ב · רש״י שם · תפארת ישראל על מדות ב, ה'),
    },
  },
  {
    key: 'kolehOrev', zone: 'sanctuary', values: ['rambam_blade', 'rashi_plates'],
    focusAmos: { pos: [-37, 124, 32], target: [-54, 110, 27], fov: 38 },
    en: {
      title: 'Koleh Orev on the roof',
      optionA: choice('Rambam · Continuous blade', 'An iron blade one amah high runs around the parapet to keep birds away.', 'Middos 4:6 · Rambam, Beis HaBechirah 4:3'),
      optionB: choice('Rashi · Nail-studded plates', 'Iron plates one amah square carry sharp upright nails across the roof. Their spacing is illustrative.', 'Rashi on Shabbos 90a and Arachin 6a'),
    },
    he: {
      title: 'כלה עורב על הגג',
      optionA: choice('רמב״ם · טס חד ורצוף', 'טס ברזל בגובה אמה, חד כסיף, מקיף את המעקה להרחיק את העופות.', 'מדות ד, ו · רמב״ם הלכות בית הבחירה ד, ג'),
      optionB: choice('רש״י · טסים ומסמרים', 'על הגג טסי ברזל אמה על אמה ובהם מסמרים חדים זקופים. המרווחים להמחשה.', 'רש״י לשבת צ ע״א ולערכין ו ע״א'),
    },
  },
  {
    key: 'herodianMarblePalette', zone: 'second_temple', values: ['rashi', 'rabbeinu_gershom'],
    focusAmos: { pos: [-18, 62, 42], target: [-51, 58, 28], fov: 46 },
    en: {
      title: 'Colours of Herod’s marble',
      optionA: choice('Rashi · Green, white and blue', 'Green Shish, white Marmora and, in the three-stone reading, blue Kachal.', 'Rashi on Sukkah 51b and Bava Basra 4a'),
      optionB: choice('Rabbeinu Gershom · White, mottled and black', 'White Shish, mottled Marmora and, in the three-stone reading, black Kachal.', 'Rabbeinu Gershom on Bava Basra 4a'),
    },
    he: {
      title: 'גווני השיש בבניין הורדוס',
      optionA: choice('רש״י · ירוק, לבן וכחול', 'שישא ירוקה ומרמרא לבנה, ולפי הדעה של שלוש אבנים גם כוחלא כחולה.', 'רש״י לסוכה נא ע״ב ולבבא בתרא ד ע״א'),
      optionB: choice('רבנו גרשום · לבן, מנומר ושחור', 'שישא לבנה ומרמרא מנומרת, ולפי הדעה של שלוש אבנים גם כוחלא שחורה.', 'רבנו גרשום לבבא בתרא ד ע״א'),
    },
  },
  {
    key: 'beisHaMokedRoof', zone: 'second_temple', values: ['kipah_dome', 'flat_terrace'],
    focusAmos: { pos: [-34, 76, -126], target: [-80, 47, -68], fov: 52 },
    en: {
      title: 'Beis HaMoked Roof (Kipah Dome vs. Flat Hall)',
      optionA: choice('Middos & Rambam · Great vaulted stone dome (Kipah)', 'Middos 1:8 and Tamid 1:1 call Beis HaMoked a Kipah — a monumental vaulted stone dome rising over the great hearth hall on the northern Azarah wall.', 'Mishnah Middos 1:8 · Mishnah Tamid 1:1 · Rambam, Hilchos Beis HaBechirah 5:9'),
      optionB: choice('Rosh & Tiferes Yisrael · Flat terrace over interior vault', 'Reads Kipah as a vaulted interior hall crowned externally by a flat ashlar terrace and ten-tefach Ma’akeh parapet matching the adjacent chambers.', 'Rosh & Tiferes Yisrael on Middos 1:8'),
    },
    he: {
      title: 'גג בית המוקד (כיפה מול גג שטוח)',
      optionA: choice('משנה מדות ורמב״ם · כיפת אבן גדולה', 'משנה מדות א, ח ותמיד א, א מתארות את בית המוקד ככיפה ובניין גדול — כיפת אבן מונומנטלית מעל היכל המדורה שבכותל הצפוני.', 'משנה מדות א, ח · משנה תמיד א, א · רמב״ם הלכות בית הבחירה ה, ט'),
      optionB: choice('רא״ש ותפארת ישראל · גג שטוח מעל קמרון פנימי', 'מפרשים את הכיפה כחלל מקומר פנימי שגגו החיצון שטוח ומוקף מעקה אבן בן עשרה טפחים כיתר לשכות העזרה.', 'רא״ש ותפארת ישראל על מדות א, ח'),
    },
  },
  {
    key: 'shulchanTubes', zone: 'vessels_garments', values: ['chachamim_senifim', 'r_yehudah_no_senifim'],
    focusAmos: { pos: [-96, 13.3, -4.1], target: [-99, 12.4, -7], fov: 42 },
    en: {
      title: 'Shulchan Supports (Forked Senifim vs. Misgeres Only)',
      optionA: choice('Chachamim & Rambam · 4 forked Senifim + 28 half-reeds', 'Four forked golden Senifim uprights stand beside the Shulchan to support the twenty-eight split hollow half-reeds separating the twelve loaves.', 'Mishnah Menachos 11:6 · Bavli Menachos 94b, 97a · Rambam, Hilchos Beis HaBechirah 3:15'),
      optionB: choice('R’ Yose · The Misgeres holds the bread (no Senifim)', 'R’ Yose says that there were no Senifim. The frame (Misgeres) of the table held the bread in place.', 'Bavli Menachos 96b (R’ Yose) · Rashi there'),
    },
    he: {
      title: 'תמיכת לחם הפנים בשולחן (סניפים מול מסגרת בלבד)',
      optionA: choice('חכמים ורמב״ם · ארבעה סניפים מפוצלים ו־28 חצאי קנים', 'ארבעה סניפי זהב מפוצלים עומדים בצדי השולחן ונושאים את עשרים ושמונה חצאי הקנים החלולים המפרידים בין החלות.', 'משנה מנחות יא, ו · בבלי מנחות צד ע״ב, צז ע״א · רמב״ם הלכות בית הבחירה ג, טו'),
      optionB: choice('רבי יוסי · המסגרת מעמידה את הלחם (בלא סניפים)', 'רבי יוסי אומר שלא היו שם סניפים, אלא מסגרתו של שולחן מעמידה את הלחם.', 'בבלי מנחות צו ע״ב (רבי יוסי) · רש״י שם'),
    },
  },
  {
    key: 'harHaBayisAlignment', zone: 'scale_mount', values: ['koren_rock', 'radbaz_tiferes', 'goren_south'],
    focusAmos: { pos: [320, 380, 340], target: [-60, 12, 20], fov: 62 },
    en: {
      title: 'Har HaBayis & Even HaShtiyah Alignment',
      optionA: choice('Radbaz & R’ Zalman Koren · Even HaShtiyah beneath the dome', 'Radbaz writes that the stone beneath the dome is the Even HaShtiyah. R’ Zalman Koren works out the 500 × 500 square from that point.', 'Shu”t HaRadbaz II:691 · R’ Zalman Koren, Chatzeros Beis Hashem · Kaftor VaFerach ch. 6'),
      optionB: choice('Middos 2:1 · Study of the largest open space in the south', 'The Mishnah says that the largest open space of Har HaBayis was in the south, then the east, then the north, and the least in the west. This study moves the precinct fourteen amos further north than the first option to make that order easier to see. The size of the shift is illustrative.', 'Mishnah Middos 2:1 · Tiferes Yisrael there'),
      optionC: choice('R’ Shlomo Goren · The Altar on the rock', 'R’ Goren holds that the rock beneath the dome is the place of the Altar, so the Kodesh HaKodashim stood further west. The model places today’s Mount so that the rock lies at the Altar.', 'R’ Shlomo Goren, Har HaBayis (1992)'),
    },
    he: {
      title: 'מיקום המקדש ואבן השתייה בהר הבית',
      optionA: choice('רדב״ז והרב זלמן קורן · אבן השתייה תחת הכיפה', 'הרדב״ז כותב שהאבן שתחת הכיפה היא אבן השתייה. הרב זלמן קורן מחשב מנקודה זו את ריבוע חמש מאות האמות.', 'שו״ת הרדב״ז ח״ב סי׳ תרצא · הרב זלמן קורן, חצרות בית ה׳ · כפתור ופרח פרק ו'),
      optionB: choice('מדות ב, א · הדגמת ״רובו מן הדרום״', 'המשנה אומרת שהשטח הפנוי הרחב ביותר בהר הבית היה מן הדרום, אחריו מן המזרח, אחריו מן הצפון והמועט מן המערב. בהדגמה זו המתחם נמצא ארבע עשרה אמה צפונה יותר מן האפשרות הראשונה, כדי שהסדר ייראה היטב. שיעור ההזזה הוא להמחשה בלבד.', 'משנה מדות ב, א · תפארת ישראל שם'),
      optionC: choice('הרב שלמה גורן · המזבח על הסלע', 'הרב גורן סובר שהסלע שתחת הכיפה הוא מקום המזבח, ולכן קודש הקודשים עמד מערבה ממנו. בדגם מונח הר הבית של ימינו כך שהסלע נמצא במקום המזבח.', 'הרב שלמה גורן, הר הבית (תשנ״ב)'),
    },
  },
  {
    key: 'techeilesHue', zone: 'vessels_garments', values: ['murex_sky', 'radzyn_indigo'],
    focusAmos: { pos: [-94.6, 11.9, 2.4], target: [-93.6, 11.5, 0], fov: 38 },
    en: {
      title: 'Hue of Techeiles Wool',
      optionA: choice('Rav Herzog · Murex Sky / Royal Blue', 'Sunlit sky-blue to royal-blue wool dyed from the Mediterranean Murex trunculus (Argamon Keihei Kotzim), matching the Talmudic comparison of Techeiles to the sea and the sky.', 'Bavli Menachos 43b · Chullin 89a · Rav Yitzchak Isaac HaLevi Herzog, Hebrew Porphyrology'),
      optionB: choice('Radzyner Rebbe · Deep Sea-Indigo', 'Deep, rich sea-indigo wool following the Radzyner Rebbe’s classic monographs on the Chilazon and the dark azure shade of the deep ocean.', 'Radzyner Rebbe, Sefunei Temunei Chol · Pesil Techeiles · Rambam, Hilchos Tzitzis 2:1'),
    },
    he: {
      title: 'גוון צמר התכלת',
      optionA: choice('הרב הרצוג · תכלת שמים (ארגמון קהה קוצים)', 'צמר בגוון כחול־שמים מלכותי המופק מחילזון הארגמון קהה הקוצים, כמאמר חז״ל שהתכלת דומה לים וים דומה לרקיע.', 'בבלי מנחות מג ע״ב · בבלי חולין פט ע״א · הרב יצחק אייזיק הלוי הרצוג'),
      optionB: choice('האדמו״ר מראדזין · תכלת עמוקה (כחול ים כהה)', 'צמר בגוון כחול־אינדיגו עמוק של לב הים, על פי חיבורי האדמו״ר מראדזין בספוני טמוני חול ופתיל תכלת.', 'האדמו״ר מראדזין, ספוני טמוני חול · פתיל תכלת · רמב״ם הלכות ציצית ב, א'),
    },
  },
  {
    key: 'mishkanYeriosSide', zone: 'sanctuary', values: ['rashi_outside', 'r_yehudah_to_sockets'],
    focusAmos: { pos: [-96, 8, 12], target: [-114, 5, 0], fov: 50 },
    en: {
      title: 'How Far Down the Mishkan Curtains Reach',
      optionA: choice('Rashi & R’ Nechemyah · Two amos above the ground', 'The tops of the planks are an amah thick, so eight amos of the woven curtains hang on each side. The sockets and one amah of the planks stay uncovered. The goat hair covers that amah of the planks and leaves the sockets bare.', 'Shabbos 98b · Rashi on Shemos 26:5, 26:13'),
      optionB: choice('R’ Yehudah · Down to the sockets', 'The planks narrow to a fingerbreadth, so nine amos of the woven curtains hang on each side and only the sockets stay uncovered. The goat hair hangs an amah lower and covers the sockets. This measure goes with the tapered planks.', 'Shabbos 98b (R’ Yehudah)'),
    },
    he: {
      title: 'עד היכן יורדות יריעות המשכן',
      optionA: choice('רש״י ורבי נחמיה · שתי אמות מעל הקרקע', 'ראשי הקרשים בעובי אמה, ולכן תלויות שמונה אמות מיריעות השש בכל צד. האדנים ואמה אחת מן הקרשים מגולים. יריעות העזים מכסות את אמת הקרשים והאדנים נשארים מגולים.', 'בבלי שבת צח ע״ב · רש״י על שמות כו, ה; כו, יג'),
      optionB: choice('רבי יהודה · עד האדנים', 'הקרשים כלים עד כאצבע, ולכן תלויות תשע אמות מיריעות השש בכל צד ורק אמת האדנים מגולה. יריעות העזים יורדות אמה נוספת ומכסות את האדנים. מידה זו מתאימה לקרשים הכלים והולכים.', 'בבלי שבת צח ע״ב (רבי יהודה)'),
    },
  },
  {
    key: 'rishonTenVessels', zone: 'vessels_garments', values: ['all_ten_active', 'moshe_only'],
    focusAmos: { pos: [-76, 7, 0], target: [-98, 2, 0], fov: 56 },
    en: {
      title: 'King Shlomo’s Ten Shulchanos & Ten Menoros',
      optionA: choice('R’ Elazar ben Shammua · All ten in use', 'R’ Elazar ben Shammua holds that they arranged the Lechem HaPanim on all the tables that Shlomo made and lit all of his Menoros.', 'Bavli Menachos 99a (R’ Elazar ben Shammua) · Divrei HaYamim II 4:7–8, 4:19–20'),
      optionB: choice('Tanna Kamma & R’ Yose b’R’ Yehudah · Only those of Moshe', 'Shlomo made ten tables and ten Menoros, but they arranged the bread only on the table of Moshe and lit only the Menorah of Moshe.', 'Bavli Menachos 98b–99a · Melachim I 7:48'),
    },
    he: {
      title: 'עשרת השולחנות ועשר המנורות של שלמה',
      optionA: choice('רבי אלעזר בן שמוע · כולם בשימוש', 'לדעת רבי אלעזר בן שמוע היו מסדרים לחם הפנים על כל השולחנות שעשה שלמה ומדליקים בכל המנורות.', 'בבלי מנחות צט ע״א (רבי אלעזר בן שמוע) · דברי הימים ב ד, ז–ח; ד, יט–כ'),
      optionB: choice('תנא קמא ורבי יוסי ברבי יהודה · רק של משה', 'עשרה שולחנות ועשר מנורות עשה שלמה, ולא היו מסדרים אלא על של משה ולא היו מדליקים אלא בשל משה.', 'בבלי מנחות צח ע״ב–צט ע״א · מלכים א ז, מח'),
    },
  },
  {
    key: 'nerMaaraviWicks', zone: 'vessels_garments', values: ['middle_inward', 'westernmost', 'second_east'],
    focusAmos: { pos: [-103.5, 13.0, 5.2], target: [-99, 12.6, 6.5], fov: 40 },
    en: {
      title: 'Ner Maaravi & Menorah Wick Orientation',
      optionA: choice('R’ Elazar b’R’ Shimon & Rambam · Middle Lamp West, Six Inward', 'With the Menorah aligned north–south, the central shaft lamp faces west toward the Kodesh HaKodashim (Ner Maaravi), and the three lamps on either side angle inward toward the central shaft.', 'Bavli Menachos 98b · Bavli Shabbos 22b · Rambam, Hilchos Beis HaBechirah 3:8'),
      optionB: choice('Rebbi · Westernmost Lamp Perpetual', 'With the Menorah aligned east–west, the westernmost lamp at the end nearest the Paroches is the perpetual Ner Maaravi burning before Hashem.', 'Bavli Menachos 98b · Bamidbar 8:2'),
      optionC: choice('Sifra Emor & Rashi on Megillah 21b · Second Lamp from East Perpetual', 'Identifies the miraculous perpetual Ner Maaravi as the second lamp from the eastern end of the Menorah, from which the remaining lamps were kindled. In Megillah 21b this is Rashi’s explanation. The Gemara itself praises the middle lamp.', 'Sifra Emor 13:8 · Rashi on Megillah 21b · Bavli Yoma 39a'),
    },
    he: {
      title: 'נר מערבי וכיוון פתילות המנורה',
      optionA: choice('רבי אלעזר ברבי שמעון ורמב״ם · נר אמצעי למערב וששת הנרות כלפיו', 'כשהמנורה עומדת בין צפון לדרום, הנר האמצעי פונה כלפי מערב אל קודש הקודשים, וששת הנרות שמשני צדדיו פונים כלפי הקנה האמצעי.', 'בבלי מנחות צח ע״ב · בבלי שבת כב ע״ב · רמב״ם הלכות בית הבחירה ג, ח'),
      optionB: choice('רבי · הנר המערבי ביותר תדיר', 'כשהמנורה עומדת ממזרח למערב, הנר המערבי ביותר הסמוך לפרוכת הוא הנר המערבי שדלק בתמידות לפני ה׳.', 'בבלי מנחות צח ע״ב · במדבר ח, ב'),
      optionC: choice('ספרא אמור ורש״י על מגילה כא ע״ב · הנר השני מן המזרח תדיר', 'מזהה את הנר המערבי שדלק בנס כנר השני מן הצד המזרחי של המנורה, וממנו הדליקו את שאר הנרות. במגילה כא ע״ב זהו פירוש רש״י, והגמרא עצמה משבחת את הנר האמצעי.', 'ספרא אמור יג, ח · רש״י על מגילה כא ע״ב · בבלי יומא לט ע״א'),
    },
  },
  {
    key: 'menorahGoblets', zone: 'vessels_garments', values: ['upright', 'inverted_rambam'],
    focusAmos: { pos: [-103.2, 12.6, 5.5], target: [-99, 12.0, 6.5], fov: 38 },
    en: {
      title: 'Orientation of the Menorah Goblets (Gevi’im)',
      optionA: choice('Rashi & Rambam Text · Upright Alexandrian Goblets', 'The twenty-two almond-blossom goblets open upward like tall narrow Alexandrian drinking cups along the central shaft and six branches.', 'Shemos 25:33 · Rashi there · Rambam, Hilchos Beis HaBechirah 3:9'),
      optionB: choice('Rambam Autograph Drawing · Inverted Conical Goblets', 'Follows Rambam’s own manuscript diagram in his Commentary to the Mishnah (expounded in Likkutei Sichos), showing inverted conical triangular goblets with the wider base facing down.', 'Rambam, Peirush HaMishnayos, Menachos 3:7 · Likkutei Sichos Vol. 21 Terumah'),
    },
    he: {
      title: 'כיוון גביעי המנורה',
      optionA: choice('רש״י ולשון הרמב״ם · גביעים זקופים ככוסות אלכסנדריים', 'עשרים ושנים הגביעים המשוקדים פונים כלפי מעלה ככוסות אלכסנדריים ארוכים וקצרים על הקנה המרכזי וששת הקנים.', 'שמות כה, לג · רש״י שם · רמב״ם הלכות בית הבחירה ג, ט'),
      optionB: choice('ציור הרמב״ם בפירוש המשנה · גביעים הפוכים מחודדים', 'על פי כתב יד ציור הרמב״ם בפירוש המשנה (וכמבואר בליקוטי שיחות), הגביעים משולשים והפוכים כשחלקם הרחב פונה כלפי מטה.', 'רמב״ם פירוש המשנה למנחות ג, ז · ליקוטי שיחות חלק כא תרומה'),
    },
  },
  {
    key: 'meilBellsPlacement', zone: 'vessels_garments', values: ['between_pomegranates', 'inside_pomegranates'],
    focusAmos: { pos: [-94.6, 11.1, 2.4], target: [-93.6, 11, 0], fov: 37 },
    en: {
      title: 'Placement of the Me’il Bells & Pomegranates',
      optionA: choice('Rashi, Rashbam & Rambam · Alternating Between Pomegranates', 'Each golden bell hangs visibly along the hem of the Techeiles Me’il directly between two solid woven pomegranates (“a golden bell and a pomegranate”).', 'Shemos 28:33–34 · Rashi & Rashbam there · Rambam, Hilchos Klei HaMikdash 9:4'),
      optionB: choice('Ramban · Enclosed Inside Hollow Pomegranates', 'Reads “between them” (b’socham) as inside: the golden bells hang tucked within hollow woven pomegranates so they chime from inside the fruit around the hem.', 'Ramban on Shemos 28:31, 39:25–26'),
    },
    he: {
      title: 'מיקום פעמוני המעיל ביחס לרימונים',
      optionA: choice('רש״י, רשב״ם ורמב״ם · פעמון ורימון לסירוגין', 'כל פעמון זהב תלוי בגלוי בשולי מעיל התכלת בין שני רימונים ארוגים (״פעמון זהב ורימון״ לסירוגין).', 'שמות כח, לג–לד · רש״י ורשב״ם שם · רמב״ם הלכות כלי המקדש ט, ד'),
      optionB: choice('רמב״ן · הפעמונים בתוך הרימונים החלולים', 'מפרש ״בתוכם״ כפשוטו: פעמוני הזהב נתונים בתוך הרימונים החלולים הארוגים ומצלצלים מתוכם סביב שולי המעיל.', 'רמב״ן על שמות כח, לא; לט, כה–כו'),
    },
  },
  {
    key: 'soregMaterial', zone: 'courts_gates', values: ['limestone_lattice', 'wooden_slats'],
    focusAmos: { pos: [193, 10, 22], target: [172, 2, 10], fov: 55 },
    en: {
      title: 'Soreg Lattice Material (Stone vs. Wooden Slats)',
      optionA: choice('Pierced Limestone Balustrade', 'The Mishnah (Middos 2:3; Beis HaBechirah 5:3) specifies only the 10-tefach height; stone follows Josephus and Second Temple archaeology (while Bartenura & Tiferes Yisrael describe wooden lattice).', 'Height: Mishnah Middos 2:3 · Rambam, Hilchos Beis HaBechirah 5:3 · Stone: Josephus and archaeology'),
      optionB: choice('Bartenura, Tiferes Yisrael & Aruch HaShulchan HaAsid · Wooden Slats', 'Follows Bartenura, Tiferes Yisrael, and Aruch HaShulchan HaAsid reading Soreg (Middos 2:3) as diagonal woven wooden slats (dappei etz) interlaced like a lattice bed-frame.', 'Bartenura & Tiferes Yisrael on Middos 2:3 · Aruch HaShulchan HaAsid, Beis HaBechirah 14:4'),
    },
    he: {
      title: 'חומר הסורג (אבן מגולפת מול דפי עץ)',
      optionA: choice('סורג אבן גיר מגולפת', 'המשנה (מדות ב, ג; בית הבחירה ה, ג) מפרשת רק את הגובה, עשרה טפחים. האבן היא על פי יוספוס והממצא הארכאולוגי מימי בית שני (ואילו ברטנורא ותפארת ישראל מתארים סבכת עץ).', 'הגובה: משנה מדות ב, ג · רמב״ם הלכות בית הבחירה ה, ג · האבן: יוספוס וארכאולוגיה'),
      optionB: choice('ברטנורא, תפארת ישראל וערוך השולחן העתיד · דפי עץ שזורים', 'לפי הברטנורא, תפארת ישראל וערוך השולחן העתיד (מדות ב, ג) היה הסורג עשוי דפי עץ ארוגים באלכסון כמין מיטה מסורגת.', 'ברטנורא ותפארת ישראל על מדות ב, ג · ערוך השולחן העתיד, בית הבחירה יד, ד'),
    },
  },
  {
    key: 'altarMaarachos', zone: 'azarah_altar', values: ['r_yose_three', 'r_meir_four', 'r_yehudah_two'],
    focusAmos: { pos: [17, 25, 16], target: [1, 14, 2], fov: 60 },
    en: {
      title: 'Number of Fires (Ma’arachos) on the Outer Altar',
      optionA: choice('R’ Yose & Rambam · 3 Daily / 4 on Yom Kippur', 'Three daily woodpiles burn on the Outer Altar — the Great Fire for sacrifices, the Ketores coal fire, and the perpetual fire-maintenance pyre — plus a fourth on Yom Kippur.', 'Mishnah Yoma 4:6 · Bavli Yoma 45a · Rambam, Hilchos Temidin 2:4–5'),
      optionB: choice('R’ Meir · 4 Daily / 5 on Yom Kippur', 'Adds a fourth daily woodpile for burning any unconsumed limbs and fats remaining overnight, rising to five fires on Yom Kippur.', 'Mishnah Yoma 4:6 · Bavli Yoma 45a–b'),
      optionC: choice('R’ Yehudah · 2 Daily / 3 on Yom Kippur', 'Counts two daily fires on the altar hearth (the Great Fire and the Ketores coal fire), adding a third fire specifically for the Yom Kippur incense coals.', 'Mishnah Yoma 4:6 · Bavli Yoma 45a'),
    },
    he: {
      title: 'מספר מערכות האש על המזבח החיצון',
      optionA: choice('רבי יוסי ורמב״ם · שלוש מערכות (ארבע ביום הכיפורים)', 'בכל יום סדורות שלוש מערכות על המזבח — המערכה הגדולה, מערכה שנייה של קטורת ומערכה שלישית לקיום האש — וביום הכיפורים נוספת רביעית.', 'משנה יומא ד, ו · בבלי יומא מה ע״א · רמב״ם הלכות תמידין ומוספין ב, ד–ה'),
      optionB: choice('רבי מאיר · ארבע מערכות (חמש ביום הכיפורים)', 'מוסיף מערכה רביעית בכל יום להקטרת איברים ופדרים שלא נתאכלו מבעוד ערב, וביום הכיפורים חמש מערכות.', 'משנה יומא ד, ו · בבלי יומא מה ע״א–ע״ב'),
      optionC: choice('רבי יהודה · שתי מערכות (שלוש ביום הכיפורים)', 'מונה שתי מערכות בכל יום (המערכה הגדולה ומערכת הקטורת), וביום הכיפורים נוספת מערכה שלישית לגחלי קטורת היום.', 'משנה יומא ד, ו · בבלי יומא מה ע״א'),
    },
  },
  {
    key: 'aronFateCutaway', zone: 'sanctuary', values: ['hidden_under_devir', 'exiled_bavel'],
    focusAmos: { pos: [-111.5, -6.4, 11.4], target: [-124, -10.3, 0], fov: 50 },
    en: {
      title: 'Fate of the Aron HaBris in the Subterranean Cutaway',
      optionA: choice('R’ Yehudah ben Lakish & Rambam · Hidden Beneath the Devir', 'King Yoshiyahu concealed the Aron HaBris, the Jar of Manna, Aharon’s flowering staff, and the anointing oil in King Shlomo’s deep subterranean vaults beneath the Kodesh HaKodashim.', 'Bavli Yoma 53b–54a · Rambam, Hilchos Beis HaBechirah 4:1'),
      optionB: choice('R’ Eliezer & R’ Shimon ben Yochai · Exiled to Bavel', 'Holds that the Aron HaBris was carried into exile in Babylonia at the destruction of the First Temple, leaving the subterranean chamber beneath the Devir empty.', 'Bavli Yoma 53b · Yerushalmi Shekalim 6:1'),
    },
    he: {
      title: 'מקום ארון הברית בחתך התת־קרקעי',
      optionA: choice('רבי יהודה בן לקיש ורמב״ם · גנוז מתחת לדביר', 'המלך יאשיהו גנז את ארון הברית עם צנצנת המן, מטה אהרון ושמן המשחה במטמוניות העמוקות והעקלקלות שהכין שלמה מתחת לקודש הקודשים.', 'בבלי יומא נג ע״ב–נד ע״א · רמב״ם הלכות בית הבחירה ד, א'),
      optionB: choice('רבי אליעזר ורבי שמעון בן יוחאי · גלה לבבל', 'סוברים שארון הברית גלה לבבל בחורבן בית ראשון, והחדר התת־קרקעי שמתחת לדביר עומד ריק.', 'בבלי יומא נג ע״ב · ירושלמי שקלים ו, א'),
    },
  },
  {
    key: 'sheniParochesCount', zone: 'second_temple', values: ['double_traksin', 'r_yose_single'],
    focusAmos: { pos: [-96, 28, 3], target: [-113, 30, 0], fov: 62 },
    en: {
      title: 'Bayis Sheni Paroches (Two Offset Curtains vs. Single)',
      optionA: choice('Tanna Kamma & Rambam · Two Offset Curtains (Amah Traksin)', 'Because of the halachic doubt whether the one-amah Traksin wall belonged to the Heichal or the Devir, two curtains hung one amah apart — outer folded back on the south, inner on the north.', 'Mishnah Yoma 5:1 · Bavli Yoma 51b–52b · Rambam, Hilchos Beis HaBechirah 4:2'),
      optionB: choice('R’ Yose · One Single Paroches', 'R’ Yose rules that only a single Paroches separated the Heichal from the Kodesh HaKodashim in the Second Temple, as written “and the Paroches shall divide for you” (Shemos 26:33). It was fastened on the north (Yoma 51b, Rashi), so one entered on the north side.', 'Mishnah Yoma 5:1 · Bavli Yoma 51b · Rashi there · Shemos 26:33'),
    },
    he: {
      title: 'מספר הפרוכות בבית שני (שתיים מול אחת)',
      optionA: choice('תנא קמא ורמב״ם · שתי פרוכות (אמה טרקסין)', 'מפני הספק אם אמה טרקסין קדושתה כלפנים או כלחוץ תלו שתי פרוכות וביניהן אמה — החיצונה פרופה מן הדרום והפנימית מן הצפון.', 'משנה יומא ה, א · בבלי יומא נא ע״ב–נב ע״ב · רמב״ם הלכות בית הבחירה ד, ב'),
      optionB: choice('רבי יוסי · פרוכת אחת בלבד', 'רבי יוסי אומר שלא הייתה שם אלא פרוכת אחת בלבד המבדילה בין ההיכל לקודש הקודשים, שנאמר ״והבדילה הפרוכת לכם״ (שמות כו, לג). היא הייתה פרופה מן הצפון (יומא נא ע״ב, רש״י), ובצד צפון נכנסו.', 'משנה יומא ה, א · בבלי יומא נא ע״ב · רש״י שם · שמות כו, לג'),
    },
  },
  {
    key: 'mishkanRamTachash', zone: 'sanctuary', values: ['two_coverings', 'single_composite'],
    focusAmos: { pos: [-150, 18, 14], target: [-131.6, 6.5, 1], fov: 55 },
    en: {
      title: 'Mishkan Upper Skin Coverings (Ram & Tachash)',
      optionA: choice('R’ Yehudah · Two separate stacked coverings', 'Red-dyed ram skins form a complete lower covering beneath a distinct uppermost covering of many-colored Tachash skins.', 'Bavli Shabbos 28a · Shemos 26:14 · Rashi there'),
      optionB: choice('R’ Nechemyah · Single composite covering', 'Red-dyed ram skins and Tachash skins are joined into one single upper covering — half red ram skins and half Tachash skins.', 'Bavli Shabbos 28a · Shemos 26:14'),
    },
    he: {
      title: 'מכסה עורות האילים והתחשים במשכן',
      optionA: choice('רבי יהודה · שני מכסאות נפרדים זה על גבי זה', 'עורות אילים מאדמים משמשים מכסה שלם תחתון, ומעליו מכסה עליון נפרד של עורות תחשים מרובי גוונים.', 'בבלי שבת כח ע״א · שמות כו, יד · רש״י שם'),
      optionB: choice('רבי נחמיה · מכסה אחד מחובר (חציו אילים וחציו תחשים)', 'עורות האילים המאדמים ועורות התחשים מחוברים למכסה עליון אחד — חציו עורות אילים וחציו עורות תחשים.', 'בבלי שבת כח ע״א · שמות כו, יד'),
    },
  },
  {
    key: 'mishkanKlaimWeave', zone: 'courts_gates', values: ['woven_linen', 'netted_mesh'],
    focusAmos: { pos: [-19, 13, 13], target: [-49, 3, 0], fov: 55 },
    en: {
      title: 'Mishkan Courtyard Hangings (Kela’im Weave)',
      optionA: choice('Abarbanel · Woven linen, all white', 'Warp and weft are all linen, plain white without embroidery, like the sail of a ship.', 'Shemos 27:9 · Abarbanel there'),
      optionB: choice('Rashi · Netted sail-mesh (Nekavim Nekavim)', 'Semi-open netted openwork woven like a ship’s sail (kela sefinah, nekavim nekavim) rather than solid opaque cloth.', 'Shemos 27:9 · Rashi there'),
    },
    he: {
      title: 'אריגת קלעי חצר המשכן',
      optionA: choice('אברבנאל · פשתן ארוג, כולו לבן', 'השתי והערב כולם פשתן, בלי רקמה, אלא לבן כולו כדמות קלע האונייה.', 'שמות כז, ט · אברבנאל שם'),
      optionB: choice('רש״י · מעשה רשת נקבים נקבים (כקלע ספינה)', 'קלעים ארוגים כמין רשת פתוחה למחצה, נקבים נקבים כקלעי הספינה, ולא כאריג אטום.', 'שמות כז, ט · רש״י שם'),
    },
  },
  {
    key: 'yamShelShlomoShape', zone: 'vessels_garments', values: ['square_cylinder', 'full_cylinder'],
    focusAmos: { pos: [-23, 9, 56], target: [-38, 5, 46], fov: 55 },
    en: {
      title: 'Shape of the Yam Shel Shlomo',
      optionA: choice('Rashi & Tosafos · 3-amah square base + 2-amah round top', 'Following Eruvin 14a–b, the lower three amos of the bronze Sea are square and the upper two amos are cylindrical, reconciling its 2,000-bath capacity.', 'Bavli Eruvin 14a–b · Rashi & Tosafos there · I Melachim 7:23–26'),
      optionB: choice('Radak & Ralbag · Full 5-amah circular flared bowl', 'A continuous five-amah circular flared cylindrical bronze basin (ten amos across) resting atop the twelve oxen.', 'I Melachim 7:23–26 · Radak & Ralbag there · II Divrei HaYamim 4:2–5'),
    },
    he: {
      title: 'צורת ים שלמה',
      optionA: choice('רש״י ותוספות · שלוש אמות מרובעות למטה ושתיים עגולות למעלה', 'על פי עירובין יד ע״א–ע״ב, שלוש האמות התחתונות של הים מרובעות ושתיים העליונות עגולות, וכך מתיישב קיבולו של אלפיים בת.', 'בבלי עירובין יד ע״א–ע״ב · רש״י ותוספות שם · מלכים א ז, כג–כו'),
      optionB: choice('רד״ק ורלב״ג · אגן עגול מלא בגובה חמש אמות', 'אגן נחושת עגול ומתרחב לכל חמש אמות גובהו (בקוטר עשר אמות) על גבי שנים עשר הבקר.', 'מלכים א ז, כג–כו · רד״ק ורלב״ג שם · דברי הימים ב ד, ב–ה'),
    },
  },
  {
    key: 'yachinBoazPlacement', zone: 'sanctuary', values: ['before_ulam', 'inside_ulam'],
    focusAmos: { pos: [-20, 16, 38], target: [-55, 14, 0], fov: 55 },
    en: {
      title: 'Placement of Yachin & Boaz Pillars',
      optionA: choice('Malbim · Standing before the Ulam', 'Malbim explains that Shlomo set the pillars before the Ulam and next to it. Two bronze shafts of eighteen amos carry capitals of five amos.', 'Malbim on I Melachim 7:21 · I Melachim 7:15–16'),
      optionB: choice('Rashi, Radak & Metzudas David · Inside the Ulam', 'The pillars stand inside the Ulam. Divrei HaYamim gives thirty-five amos for the two together. Radak explains that half an amah of each eighteen-amah shaft went into its capital, so seventeen and a half amos of each are seen.', 'Rashi & Radak on I Melachim 7:15 · Metzudas David on 7:21 · II Divrei HaYamim 3:15'),
    },
    he: {
      title: 'מיקום עמודי יכין ובעז',
      optionA: choice('מלבי״ם · לפני האולם', 'מלבי״ם מפרש ששלמה הקים את העמודים לפני האולם וסמוך לו. שני עמודי נחושת בני שמונה עשרה אמה נושאים כותרות בנות חמש אמות.', 'מלבי״ם על מלכים א ז, כא · מלכים א ז, טו–טז'),
      optionB: choice('רש״י, רד״ק ומצודת דוד · בתוך האולם', 'העמודים עומדים בתוך האולם. בדברי הימים נאמר שלושים וחמש אמה לשניהם יחד. רד״ק מפרש שחצי אמה מכל עמוד בן שמונה עשרה נכנסה בתוך הכותרת, ולכן נראות מכל אחד שבע עשרה אמה וחצי.', 'רש״י ורד״ק על מלכים א ז, טו · מצודת דוד על ז, כא · דברי הימים ב ג, טו'),
    },
  },
  {
    key: 'shulchanDimensions', zone: 'vessels_garments', values: ['r_meir_12x6', 'r_yehudah_10x5'],
    focusAmos: { pos: [-95, 13.3, -3.5], target: [-99, 12, -7], fov: 49 },
    en: {
      title: 'Shulchan Dimensions (6-Tefach vs. 5-Tefach Amah)',
      optionA: choice('R’ Meir · 12 × 6 tefachim (6-tefach amah)', 'Measured in six-tefach amos: a 12 × 6 tefachim tabletop with a 2-tefach central gap between the two stacks and 2-tefach raised loaf walls.', 'Mishnah Menachos 11:5 · Mishnah Keilim 17:9–10 · Bavli Menachos 96a'),
      optionB: choice('R’ Yehudah · 10 × 5 tefachim (5-tefach amah)', 'Measured in five-tefach vessel amos: a 10 × 5 tefachim tabletop with zero central gap between the stacks and 2½-tefach raised loaf walls.', 'Mishnah Menachos 11:5 · Mishnah Keilim 17:10 · Bavli Menachos 96a'),
    },
    he: {
      title: 'מידות השולחן (אמה בת שישה מול חמישה טפחים)',
      optionA: choice('רבי מאיר · 12 על 6 טפחים (אמה בת שישה טפחים)', 'נמדד באמה בת שישה טפחים: שולחן בן 12 על 6 טפחים, רווח של 2 טפחים בין שתי המערכות ודפנות לחם בגובה 2 טפחים.', 'משנה מנחות יא, ה · משנה כלים יז, ט–י · בבלי מנחות צו ע״א'),
      optionB: choice('רבי יהודה · 10 על 5 טפחים (אמה בת חמישה טפחים)', 'נמדד באמת הכלים בת חמישה טפחים: שולחן בן 10 על 5 טפחים ללא רווח מרכזי בין המערכות ודפנות לחם בגובה 2.5 טפחים.', 'משנה מנחות יא, ה · משנה כלים יז, י · בבלי מנחות צו ע״א'),
    },
  },
  {
    key: 'beisHaMitbachayimGrid', zone: 'azarah_altar', values: ['six_by_four', 'four_by_six'],
    focusAmos: { pos: [19, 23, -18], target: [0, 5, -29], fov: 61 },
    en: {
      title: 'Beis HaMitbachayim Slaughtering Rings Grid',
      optionA: choice('Tanna Kamma · 6 rows × 4 rings (24 total)', 'Six rows of four slaughtering rings fixed in the pavement north of the altar, corresponding to the twenty-four priestly Mishmaros.', 'Mishnah Middos 3:5 · Rambam, Hilchos Beis HaBechirah 5:14'),
      optionB: choice('Yesh Omrim · 4 rows × 6 rings (24 total)', 'Four rows of six slaughtering rings arranged north of the altar, totaling the same twenty-four rings in a transposed grid.', 'Mishnah Middos 3:5 (Yesh Omrim)'),
    },
    he: {
      title: 'סידור טבעות בית המטבחיים',
      optionA: choice('תנא קמא · שישה סדרים של ארבע טבעות (24 טבעות)', 'שישה סדרים ובהם ארבע טבעות שחיטה בכל סדר מצפון למזבח, כנגד עשרים וארבע משמרות הכהונה.', 'משנה מדות ג, ה · רמב״ם הלכות בית הבחירה ה, יד'),
      optionB: choice('יש אומרים · ארבעה סדרים של שש טבעות (24 טבעות)', 'ארבעה סדרים ובהם שש טבעות שחיטה בכל סדר מצפון למזבח — אותן עשרים וארבע טבעות בסידור הפוך.', 'משנה מדות ג, ה (יש אומרים)'),
    },
  },
  {
    key: 'beisHaChalifosMode', zone: 'sanctuary', values: ['active_niches', 'with_genizah'],
    focusAmos: { pos: [-60.5, 12.6, 43.5], target: [-60.5, 11.9, 48], fov: 54 },
    en: {
      title: 'Beis HaChalifos · storage of sacred knives',
      optionA: choice('The 24 Mishmar niches', 'Each priestly watch has a wall niche for its slaughtering knives. Only in Herod’s Temple is Bilgah’s niche sealed.', 'Middos 4:7 · Rashi on Yoma 36a and Sukkah 56a · Sukkah 5:8'),
      optionB: choice('Meleches Shlomo · add a Genizah', 'Meleches Shlomo reads the Rambam as placing damaged knives here too. A closed coffer below the southern niches illustrates their separate storage.', 'Meleches Shlomo on Middos 4:7 · Rambam, Hilchos Klei HaMikdash 1:15'),
    },
    he: {
      title: 'בית החליפות · שמירת סכיני הקודש',
      optionA: choice('24 חלונות למשמרות', 'לכל משמר חלון בכותל לסכיני השחיטה שלו. רק בדגם בית הורדוס חלונה של בלגה סתום.', 'מדות ד, ז · רש״י על יומא לו ע״א וסוכה נו ע״א · סוכה ה, ח'),
      optionB: choice('מלאכת שלמה · גם גניזה', 'בעל מלאכת שלמה מדייק מדברי הרמב״ם שכאן גנזו גם סכינים שנפגמו. תיבה סגורה מתחת לחלונות שבדרום ממחישה את שמירתן בנפרד.', 'מלאכת שלמה על מדות ד, ז · רמב״ם הלכות כלי המקדש א, טו'),
    },
  },
  {
    key: 'roofMaakehHeight', zone: 'sanctuary', values: ['three_plus_one', 'four_excluded'],
    focusAmos: { pos: [-37, 117, 32], target: [-51, 108, 27], fov: 38 },
    en: {
      title: 'Roof Parapet (Ma’akeh) & Kaleh Orev Height',
      optionA: choice('Tanna Kamma & Rambam · 3-amah parapet + 1-amah Kaleh Orev (100 total)', 'A three-amah stone Ma’akeh parapet topped by the one-amah iron Kaleh Orev completes the exact 100-amah height of the Sanctuary.', 'Mishnah Middos 4:6 · Rambam, Hilchos Beis HaBechirah 4:3'),
      optionB: choice('R’ Yehudah · 4-amah parapet + Kaleh Orev above (101 total)', 'R’ Yehudah excludes the iron Kaleh Orev from the 100-amah count and raises the stone parapet to four amos, giving 101 amos overall with the Kaleh Orev.', 'Mishnah Middos 4:6 (R’ Yehudah)'),
    },
    he: {
      title: 'גובה מעקה הגג וכלה עורב',
      optionA: choice('תנא קמא ורמב״ם · מעקה 3 אמות וכלה עורב אמה (סך הכול 100 אמות)', 'מעקה אבן בגובה שלוש אמות ועליו כלה עורב של ברזל בגובה אמה משלימים בדיוק מאה אמות לגובה ההיכל.', 'משנה מדות ד, ו · רמב״ם הלכות בית הבחירה ד, ג'),
      optionB: choice('רבי יהודה · מעקה 4 אמות וכלה עורב מעליו (101 אמות)', 'רבי יהודה מוציא את כלה עורב ממניין מאה האמות ומעמיד את מעקה האבן על ארבע אמות, כך שעם כלה עורב הגובה הכולל הוא מאה ואחת אמות.', 'משנה מדות ד, ו (רבי יהודה)'),
    },
  },
  {
    key: 'herodianMarbleCourses', zone: 'second_temple', values: ['three_stones', 'two_stones'],
    focusAmos: { pos: [-18, 62, 42], target: [-51, 58, 28], fov: 46 },
    en: {
      title: 'Herodian Marble Courses (Three Stones vs. Two)',
      optionA: choice('Ika d’amri · Three stones (Shish, Kachal & Marmora)', 'Alternating recessed and projecting wave courses of Shish, Kachal, and Marmora marble.', 'Bavli Bava Basra 4a · Bavli Sukkah 51b'),
      optionB: choice('Rabbah · Two stones only (Shish & Marmora)', 'Alternating stepped courses of Shish and Marmora alone, omitting the Kachal stone.', 'Bavli Bava Basra 4a (Rabbah) · Bavli Sukkah 51b'),
    },
    he: {
      title: 'נדבכי השיש בבניין הורדוס (שלושה גוונים מול שניים)',
      optionA: choice('איכא דאמרי · שלושה סוגי אבנים (שישא, כוחלא ומרמרא)', 'נדבכים בולטים ושקועים לסירוגין מאבני שיש, כוחל ומרמרא, הנראים כגלי הים.', 'בבלי בבא בתרא ד ע״א · בבלי סוכה נא ע״ב'),
      optionB: choice('רבה · שני סוגי אבנים בלבד (שישא ומרמרא)', 'נדבכים מדורגים מאבני שיש ומרמרא בלבד ללא אבני הכוחל.', 'בבלי בבא בתרא ד ע״א (רבה) · בבלי סוכה נא ע״ב'),
    },
  },
  {
    key: 'nikanorStepsCurve', zone: 'courts_gates', values: ['convex_drum', 'tiferes_full_width'],
    focusAmos: { pos: [142, 16, 12], target: [108, 3, 0], fov: 54 },
    en: {
      title: 'Width of the Fifteen Steps before Nikanor',
      optionA: choice('Mishnah · Half a round threshing floor before the gate', 'Fifteen rounded steps bulge east into Ezras Nashim in front of the gate, like half a round threshing floor.', 'Mishnah Middos 2:5 · Rambam, Commentary there · Rambam, Hilchos Beis HaBechirah 6:2'),
      optionB: choice('Tiferes Yisrael · Across the whole width of the court', 'Tiferes Yisrael holds that the fifteen steps ran along the whole width from north to south, not only before the gate. They still bulge in the middle. Here the half round stays in the middle, and straight steps go on from it along the wall on both sides, up to the corner chambers. The place where the two meet is reconstructed.', 'Tiferes Yisrael (Yachin) on Middos 2:3 and 2:5'),
    },
    he: {
      title: 'רוחב חמש עשרה המעלות שלפני ניקנור',
      optionA: choice('משנה · כחצי גורן עגולה לפני השער', 'חמש עשרה מעלות מוקפות בולטות מזרחה לתוך עזרת הנשים לפני השער, כחצי גורן עגולה.', 'משנה מדות ב, ה · פירוש המשנה לרמב״ם שם · רמב״ם הלכות בית הבחירה ו, ב'),
      optionB: choice('תפארת ישראל · בכל רוחב העזרה', 'לדעת תפארת ישראל היו חמש עשרה המעלות בכל רוחב העזרה מצפון לדרום, ולא רק כנגד הפתח. גם לשיטתו הן בולטות באמצען. כאן חצי העיגול עומד באמצע, ומשני צדדיו נמשכות מעלות ישרות לאורך הכותל עד לשכות הקרן. מקום החיבור ביניהם משוער.', 'תפארת ישראל (יכין) על מדות ב, ג; ב, ה'),
    },
  },
  {
    key: 'tzitzCords', zone: 'vessels_garments', values: ['three_cords', 'two_cords'],
    focusAmos: { pos: [-95.6, 13.65, 0.1], target: [-93.97, 13.53, 0], fov: 21 },
    en: {
      title: 'Techeiles Cords of the Tzitz',
      optionA: choice('Rashi, Mizrachi & Netziv · Three Techeiles cords', 'Two side cords tie the golden forehead plate behind the head, while a third central Techeiles cord arches over the Mitznefes turban.', 'Shemos 28:37 · Rashi there · Mizrachi, Sifsei Chachamim & Netziv · Ra’avad on Hilchos Klei HaMikdash 9:2'),
      optionB: choice('Rambam & Aruch HaShulchan HaAsid · Two side cords only', 'Two Techeiles cords attached at the two ends of the Tzitz tie behind the Kohen Gadol’s head, with no third crown cord.', 'Rambam, Hilchos Klei HaMikdash 9:1–2 · Aruch HaShulchan HaAsid, Klei HaMikdash 19:1–3 · Shemos 28:37'),
    },
    he: {
      title: 'פתילי התכלת של הציץ',
      optionA: choice('רש״י, מזרחי ונצי״ב · שלושה פתילי תכלת', 'שני פתילים קושרים את הציץ משני צדדיו מאחורי העורף, ופתיל תכלת שלישי אמצעי עובר על גבי המצנפת.', 'שמות כח, לז · רש״י שם · מזרחי, שפתי חכמים ונצי״ב · ראב״ד על הלכות כלי המקדש ט, ב'),
      optionB: choice('רמב״ם וערוך השולחן העתיד · שני פתילים בצדדים בלבד', 'שני פתילי תכלת הנקובים בשני קצות הציץ נקשרים מאחורי ראש הכהן הגדול, ללא פתיל אמצעי שלישי.', 'רמב״ם הלכות כלי המקדש ט, א–ב · ערוך השולחן העתיד, כלי המקדש יט, א–ג · שמות כח, לז'),
    },
  },
  {
    key: 'nisuchSefalimMaterial', zone: 'azarah_altar', values: ['silver_bowls', 'plaster_bowls'],
    focusAmos: { pos: [-22, 17.2, 22], target: [-13.5, 13.4, 13.5], fov: 44 },
    en: {
      title: 'Nisuch HaMayim Libation Bowls (Sefalim)',
      optionA: choice('Tanna Kamma & Rambam · Silver libation bowls', 'Two gleaming silver funnel-bowls stand at the southwestern altar corner for the water and wine libations draining to the Shitin.', 'Mishnah Sukkah 4:9 · Rambam, Hilchos Temidin 10:7'),
      optionB: choice('R’ Yehudah · Whitewashed plaster/limestone bowls', 'R’ Yehudah states the two libation bowls were made of whitewashed plaster (sid) that gradually darkened from the wine.', 'Mishnah Sukkah 4:9 (R’ Yehudah) · Bavli Sukkah 48b'),
    },
    he: {
      title: 'חומר ספלי ניסוך המים והיין',
      optionA: choice('תנא קמא ורמב״ם · שני ספלים של כסף', 'שני ספלי כסף מבהיקים ניצבים בקרן דרומית־מערבית של המזבח לניסוך המים והיין היורדים אל השיתין.', 'משנה סוכה ד, ט · רמב״ם הלכות תמידין ומוספין י, ז'),
      optionB: choice('רבי יהודה · ספלי סיד שהשחירו מפני היין', 'רבי יהודה אומר ששני הספלים היו עשויים סיד לבן, אלא שהשחירו פניהם מפני היין.', 'משנה סוכה ד, ט (רבי יהודה) · בבלי סוכה מח ע״ב'),
    },
  },
  {
    key: 'ephodSilhouette', zone: 'vessels_garments', values: ['rashi_apron', 'rambam_back_vest'],
    focusAmos: { pos: [-91, 13.7, -1.6], target: [-93.45, 12.65, 0], fov: 47 },
    en: {
      title: 'Silhouette of the Ephod',
      optionA: choice('Rashi · Curved riding-apron from waist down', 'A woven apron-like garment wrapping the Kohen Gadol’s hips from behind from the waist down, held by the front Cheshev belt and twin shoulder straps.', 'Rashi on Shemos 28:6 · Shemos 28:6–8'),
      optionB: choice('Rambam · Back panel from the armpits to the feet', 'The Ephod is as wide as the back, from shoulder to shoulder, and as long as from opposite the armpits behind down to the feet. Two shoulder straps are sewn onto it.', 'Rambam, Hilchos Klei HaMikdash 9:9'),
    },
    he: {
      title: 'צורת האפוד של הכהן הגדול',
      optionA: choice('רש״י · סינר מעוגל מן המותניים ומטה', 'בגד ארוג כמין סינר רוכבים המקיף את אחורי הכהן הגדול מן המותניים ומטה, אחוז בחשב מלפנים ובשתי כתפות.', 'רש״י על שמות כח, ו · שמות כח, ו–ח'),
      optionB: choice('רמב״ם · מכנגד אצילי הידיים ועד הרגליים', 'רוחב האפוד כרוחב גבו של אדם מכתף לכתף, ואורכו מכנגד אצילי הידיים מאחוריו עד הרגליים. שתי כתפות תפורות עליו.', 'רמב״ם הלכות כלי המקדש ט, ט'),
    },
  },
  {
    key: 'altarHornsHollow', zone: 'azarah_altar', values: ['rambam_hollow', 'rashi_solid'],
    focusAmos: { pos: [21, 18.2, 21], target: [13.5, 13.4, 13.5], fov: 42 },
    en: {
      title: 'Outer Altar Horns (Hollow Boxes vs. Solid Cubes)',
      optionA: choice('Rambam · Hollow open-topped corner horn boxes', 'Four one-by-one-amah square corner horns built hollow and open inside, rising at the four corners of the Outer Altar hearth.', 'Rambam, Hilchos Beis HaBechirah 2:8 · Bavli Zevachim 54b · Mishnah Middos 3:1'),
      optionB: choice('Rashi · Solid stone cubes with narrow vertical bore', 'Four solid one-by-one-amah stone corner cubes cast whole and bored vertically with a narrow central cavity.', 'Rashi on Zevachim 54b · Bavli Zevachim 54b · Mishnah Middos 3:1'),
    },
    he: {
      title: 'קרנות המזבח החיצון (חלולות מול אטומות)',
      optionA: choice('רמב״ם · תיבות קרן חלולות בנות אמה על אמה', 'ארבע קרנות מרובעות בנות אמה על אמה בפינות המזבח, בנויות חלולות ופתוחות מתוכן.', 'רמב״ם הלכות בית הבחירה ב, ח · בבלי זבחים נד ע״ב · משנה מדות ג, א'),
      optionB: choice('רש״י · קוביות אבן אטומות עם נקב אנכי צר', 'ארבע קוביות אבן שלמות ואטומות בנות אמה על אמה, ובהן חלל אנכי צר במרכזן.', 'רש״י על זבחים נד ע״ב · בבלי זבחים נד ע״ב · משנה מדות ג, א'),
    },
  },
  {
    key: 'chelGeometry', zone: 'courts_gates', values: ['terrace_promenade', 'rambam_rampart'],
    focusAmos: { pos: [148, 22, 34], target: [115, 4, 18], fov: 56 },
    en: {
      title: 'Form of the Chel Inside the Soreg',
      optionA: choice('Bartenura & Rosh · 10-amah level stone promenade terrace', 'A level ten-amah-wide paved stone promenade terrace encircling the Azarah wall directly inside the ten-tefach Soreg lattice.', 'Bartenura & Rosh on Middos 2:3 · Mishnah Middos 2:3'),
      optionB: choice('Rambam · 10-amah-high vertical masonry rampart wall', 'A ten-amah-high vertical stone rampart wall standing inside the Soreg surrounding the inner court enclosure.', 'Rambam, Hilchos Beis HaBechirah 5:3 · Mishnah Middos 2:3'),
    },
    he: {
      title: 'צורת החיל שבתוך הסורג',
      optionA: choice('ברטנורא ורא״ש · טיילת אבן מפולסת ברוחב עשר אמות', 'רחבה מרוצפת ומפולסת ברוחב עשר אמות המקיפה את חומת העזרה מיד לפנים מן הסורג.', 'ברטנורא ורא״ש על מדות ב, ג · משנה מדות ב, ג'),
      optionB: choice('רמב״ם · חומה נמוכה בגובה עשר אמות', 'חומת אבן זקופה בגובה עשר אמות העומדת לפנים מן הסורג ומקיפה את העזרה.', 'רמב״ם הלכות בית הבחירה ה, ג · משנה מדות ב, ג'),
    },
  },
  {
    key: 'shkufimAtumimGlazing', zone: 'sanctuary', values: ['open_splayed', 'ralbag_sealed'],
    focusAmos: { pos: [-64, 30, -40], target: [-94, 23, -16], fov: 48 },
    en: {
      title: 'First Temple Clerestory Windows (Shkufim Atumim)',
      optionA: choice('The Sages, Rashi, Radak & Ralbag · Narrow inside, wide outside', 'The windows are open, narrow on the inside and wide on the outside, to show that the House does not need the light of the world.', 'I Melachim 6:4 · Rashi, Radak & Ralbag there · Bavli Menachos 86b'),
      optionB: choice('Metzudas David & Abarbanel · Closed with a clear pane', 'Metzudas David explains that the windows were closed with a clear partition, such as glass, so that one could look through them. Malbim brings the same reading from Abarbanel.', 'Metzudas David on I Melachim 6:4 · Malbim there, citing Abarbanel'),
    },
    he: {
      title: 'חלוני שקופים אטומים בבית ראשון',
      optionA: choice('חז״ל, רש״י, רד״ק ורלב״ג · צרים מבפנים ורחבים מבחוץ', 'החלונות פתוחים, צרים מבפנים ורחבים מבחוץ, להראות שהבית אינו צריך לאור העולם.', 'מלכים א ו, ד · רש״י, רד״ק ורלב״ג שם · בבלי מנחות פו ע״ב'),
      optionB: choice('מצודת דוד ואברבנאל · סתומים במחיצה בהירה', 'מצודת דוד מפרש שהחלונות היו סתומים במחיצה בהירה כזכוכית, כדי להשקיף דרכה אף שהם סתומים. מלבי״ם מביא פירוש זה בשם אברבנאל.', 'מצודת דוד על מלכים א ו, ד · מלבי״ם שם בשם אברבנאל'),
    },
  },
  {
    key: 'mishkanTwoAronos', zone: 'vessels_garments', values: ['single_aron', 'two_aronos'],
    focusAmos: { pos: [-119.4, 4.2, 1.4], target: [-124, 1.9, -0.1], fov: 60 },
    en: {
      title: 'Number of Aronos in the Wilderness (One vs. Two)',
      optionA: choice('Bavli (R’ Meir & R’ Yehudah) · Single Aron in the Devir', 'One single golden Aron HaBris stood in the Mishkan’s Kodesh HaKodashim, housing both the second whole Luchos and the fragments of the first Luchos.', 'Bavli Bava Basra 14a–b · Bavli Berachos 8b'),
      optionB: choice('Yerushalmi (R’ Yehudah ben Lakish) · Two Aronos', 'Two Aronos accompanied Israel in the wilderness: Bezalel’s golden Aron inside the Devir and a second wooden camp-and-battle Aron carrying the broken Luchos.', 'Yerushalmi Shekalim 6:1 · Yerushalmi Sotah 8:3 · Rashi on Devarim 10:1'),
    },
    he: {
      title: 'מספר הארונות במדבר (ארון אחד מול שניים)',
      optionA: choice('בבלי (רבי מאיר ורבי יהודה) · ארון אחד בקודש הקודשים', 'ארון ברית אחד בלבד עמד בקודש הקודשים שבמשכן, ובו הונחו הן הלוחות השלמים והן שברי הלוחות.', 'בבלי בבא בתרא יד ע״א–ע״ב · בבלי ברכות ח ע״ב'),
      optionB: choice('ירושלמי (רבי יהודה בן לקיש) · שני ארונות במדבר', 'שני ארונות היו לישראל במדבר: ארון הזהב של בצלאל בתוך הדביר, וארון עץ שני שהיה יוצא למלחמה ובו שברי הלוחות.', 'ירושלמי שקלים ו, א · ירושלמי סוטה ח, ג · רש״י על דברים י, א'),
    },
  },
  {
    key: 'mishkanMichbar', zone: 'azarah_altar', values: ['rashi_exterior_net', 'chizkuni_interior_grate'],
    focusAmos: { pos: [-51, 5.5, 7.5], target: [-59, 1.6, 0], fov: 50 },
    en: {
      title: 'Mishkan Bronze Altar Michbar (Exterior Mesh vs. Interior Grate)',
      optionA: choice('Rashi · Exterior copper lattice wrapping the lower half', 'A decorative copper-mesh lattice band (Michbar) wrapping the outside of the bronze altar’s lower walls up to its midpoint beneath the Karkov ledge.', 'Shemos 27:4–5 · Rashi there · Bavli Zevachim 62a'),
      optionB: choice('Chizkuni · Interior copper retaining grate inside the shaft', 'A horizontal perforated copper grate set inside the hollow earth-filled shaft of the bronze altar to retain coals and allow ash ventilation.', 'Chizkuni on Shemos 27:4–5 · Shemos 27:4–5'),
    },
    he: {
      title: 'מכבר מזבח הנחושת (רשת חיצונית מול סורג פנימי)',
      optionA: choice('רש״י · רשת נחושת חיצונית סביב חציו התחתון', 'מכבר מעשה רשת נחושת המקיף את דפנות מזבח הנחושת מבחוץ עד חצי גובהו תחת הכרכוב.', 'שמות כז, ד–ה · רש״י שם · בבלי זבחים סב ע״א'),
      optionB: choice('חזקוני · סורג נחושת פנימי בתוך חלל המזבח', 'רשת נחושת מחוררת הקבועה בפנים בתוך חלל מזבח הנחושת הממולא עפר להחזקת הגחלים ולאוורור האפר.', 'חזקוני על שמות כז, ד–ה · שמות כז, ד–ה'),
    },
  },
  {
    key: 'mishkanCornerKetzoos', zone: 'sanctuary', values: ['flush_joinery', 'protruding_elbow'],
    focusAmos: { pos: [-136, 8.5, 13], target: [-129, 5, 5], fov: 46 },
    en: {
      title: 'Mishkan Western Corner Boards (Ketzoos Joinery)',
      optionA: choice('Malbim · Flush outer beveled corner joinery', 'The two western corner boards interlock flush with the north and south walls via beveled joinery so the outer corners remain smooth and rectangular.', 'Malbim on Shemos 26:23–24 · Shemos 26:23–24'),
      optionB: choice('Netziv · Half-amah protruding beveled corner elbows', 'Double-thicknessed beveled corner boards project half an amah outward at the NW and SW corners, clamped externally by heavy gold locking rings.', 'Netziv, Ha’amek Davar on Shemos 26:23–24 · Bavli Shabbos 98b'),
    },
    he: {
      title: 'קרשי המקצועות במערב המשכן',
      optionA: choice('מלבי״ם · חיבור פינה מישורי ומלוטש מבחוץ', 'שני קרשי המקצועות במערב משתלבים בקו ישר עם כתלי הצפון והדרום כך שפינות המשכן החיצוניות חלקות ומרובעות.', 'מלבי״ם על שמות כו, כג–כד · שמות כו, כג–כד'),
      optionB: choice('נצי״ב · מרפקי פינה כפולים הבולטים חצי אמה החוצה', 'קרשי מקצועות כפולי עובי ומשופעים הבולטים חצי אמה החוצה בפינות צפון־מערב ודרום־מערב ואחוזים בטבעות זהב חיצוניות.', 'נצי״ב, העמק דבר על שמות כו, כג–כד · בבלי שבת צח ע״ב'),
    },
  },
  {
    key: 'kiyorMuchni', zone: 'vessels_garments', values: ['rashi_winch_wheel', 'rambam_holding_tank'],
    focusAmos: { pos: [-16, 10, 23], target: [-24, 5.7, 16], fov: 46 },
    en: {
      title: 'Ben Katin’s Muchni Mechanism on the Kiyor',
      optionA: choice('Rashi & Ra’avad · Wheel that lowers the Kiyor into the cistern', 'A wheel with a rope lowered the Kiyor and its water into the cistern of the Azarah every evening, so that the water stayed joined to the cistern and was not disqualified overnight. Rambam himself writes in Hilchos Bi’as HaMikdash that they sank it.', 'Rashi on Yoma 37a · Ra’avad on Hilchos Beis HaBechirah 3:18 · Mishnah Yoma 3:10 · Rambam, Hilchos Bi’as HaMikdash 5:14'),
      optionB: choice('Rambam · Attached non-sacred (Chulin) holding reservoir', 'A large non-sacred (Chulin) holding tank connected beside the Kiyor so water stays valid overnight and continuously refills the sacred basin by morning.', 'Rambam, Hilchos Beis HaBechirah 3:18'),
    },
    he: {
      title: 'מנגנון המוכני שעשה בן קטין לכיור',
      optionA: choice('רש״י וראב״ד · גלגל המשקע את הכיור בבור', 'גלגל וחבל היו משקעים את הכיור ומימיו בבור העזרה בכל ערב, כדי שיהיו מימיו מחוברים ולא ייפסלו בלינה. גם הרמב״ם עצמו כותב בהלכות ביאת המקדש שהיו משקעים אותו.', 'רש״י על יומא לז ע״א · ראב״ד על הלכות בית הבחירה ג, יח · משנה יומא ג, י · רמב״ם הלכות ביאת המקדש ה, יד'),
      optionB: choice('רמב״ם · מאגר חולין מחובר המזין את הכיור', 'כלי קיבול גדול של חולין המחובר לצד הכיור שמימיו אינם נפסלים בלינה והוא ממלא את הכיור המקודש לבוקר.', 'רמב״ם הלכות בית הבחירה ג, יח'),
    },
  },
  {
    key: 'shlishiAvEtz', zone: 'sanctuary', values: ['rashi_interior_beams', 'radak_exterior_cornice'],
    focusAmos: { pos: [-22, 24, 14], target: [-54, 26, 0], fov: 58 },
    en: {
      title: 'Third Temple Ulam Av Etz (Interior Ties vs. Facade Cornice)',
      optionA: choice('Rashi · Interior cedar tie-beams (Klonsa’os) across Ulam', 'Heavy horizontal Lebanon cedar tie-beams (Klonsa’os) spanning between the interior walls of the Ulam to brace its towering stone masonry.', 'Rashi on Yechezkel 41:25 · Mishnah Middos 3:8'),
      optionB: choice('Radak · Exterior carved cedar facade cornice over portal', 'A bold projecting carved cedar architectural cornice crowning the exterior front face of the Ulam above its grand eastern entrance.', 'Radak on Yechezkel 41:25 · Yechezkel 41:25'),
    },
    he: {
      title: 'עב העץ באולם הבית השלישי',
      optionA: choice('רש״י · כלונסות ארז פנימיים המגשרים בין כתלי האולם', 'קורות ארז עבות (כלונסות) המתוחות מבפנים בין כתלי האולם כדי לחזק ולתמוך את הקירות הגבוהים.', 'רש״י על יחזקאל מא, כה · משנה מדות ג, ח'),
      optionB: choice('רד״ק · כרכוב ארז מגולף ובולט בחזית האולם מבחוץ', 'עב עץ מגולף מן הארז הבולט החוצה בחזית פני האולם מעל הפתח המזרחי הגדול.', 'רד״ק על יחזקאל מא, כה · יחזקאל מא, כה'),
    },
  },
  {
    key: 'shlishiWallFinish', zone: 'sanctuary', values: ['gilded_cedar', 'malbim_measured_panels'],
    focusAmos: { pos: [-84, 18, 2], target: [-87, 19, 10], fov: 46 },
    en: {
      title: 'Third Temple Walls: Extent of the Carved Keruvim',
      optionA: choice('Radak · Carved from floor to ceiling, all in gold', 'Gold covers cedar boards on every wall. Radak reads that Keruvim and palms were carved from the ground to the top, and that “above the doorway” speaks only of the eastern wall.', 'Radak on Yechezkel 41:18–20 · Rashi on 41:16 · Bavli Sukkah 5b · Mishnah Middos 4:1'),
      optionB: choice('Malbim · Carved to above the doorway, measured shapes higher up', 'The walls are gold in this reading too: Malbim says the boards were set over the stone so that gold could be laid on them. Keruvim and palms reach from the ground to above the doorway. Higher up, the wall carries measured shapes. Their pattern here is reconstructed.', 'Malbim on Yechezkel 41:16–20 · Yechezkel 41:17, 41:20'),
    },
    he: {
      title: 'כותלי הבית השלישי: עד היכן מגיעים הכרובים',
      optionA: choice('רד״ק · ציורים מן הארץ עד למעלה, והכול זהב', 'זהב מצפה את נסרי הארז בכל הכתלים. לדעת רד״ק הכרובים והתמורות מצוירים מן הארץ עד למעלה, ו״עד מעל הפתח״ נאמר רק בכותל המזרחי.', 'רד״ק על יחזקאל מא, יח–כ · רש״י על מא, טז · בבלי סוכה ה ע״ב · משנה מדות ד, א'),
      optionB: choice('מלבי״ם · כרובים עד מעל הפתח ומידות למעלה מהם', 'גם לשיטה זו הכתלים מצופים זהב: מלבי״ם כותב שחיפו את האבנים בנסרים כדי לטוח עליהם זהב. הכרובים והתמורות מגיעים מן הארץ עד מעל הפתח, ולמעלה מזה הקיר עשוי מידות. צורתן כאן משוערת.', 'מלבי״ם על יחזקאל מא, טז–כ · יחזקאל מא, יז; מא, כ'),
    },
  },
  {
    key: 'altarWhitewashCadence', zone: 'azarah_altar', values: ['twice_yearly', 'weekly_erev_shabbos'],
    focusAmos: { pos: [31, 15, 24], target: [8, 8, 8], fov: 50 },
    en: {
      title: 'Outer Altar Whitewashing Cadence',
      optionA: choice('Tanna Kamma · Twice yearly (before Pesach & Sukkos)', 'Fresh lime whitewash is applied twice each year ahead of Pesach and Sukkos, giving the altar a warm, lightly weathered ivory plaster finish between festivals.', 'Mishnah Middos 3:4 · Rambam, Hilchos Beis HaBechirah 1:16'),
      optionB: choice('Rebbi · Freshly whitewashed every Erev Shabbos', 'Rebbi testifies that the Outer Altar was whitewashed afresh every Friday afternoon with a cloth before Shabbos, keeping its lime surface crisp and brilliantly bright.', 'Mishnah Middos 3:4 (Rebbi)'),
    },
    he: {
      title: 'תדירות סיוד המזבח החיצון בסיד',
      optionA: choice('תנא קמא · פעמיים בשנה (בפסח ובסוכות)', 'מסיידים את המזבח פעמיים בשנה לפני פסח וסוכות, כך שטיח הסיד מקבל גוון שנהב חם ומעודן בין הרגלים.', 'משנה מדות ג, ד · רמב״ם הלכות בית הבחירה א, טז'),
      optionB: choice('רבי · בכל ערב שבת במפה', 'רבי מעיד שהיו מסיידים את המזבח בכל ערב שבת במפה מפני הדמים, והסיד נותר לבן, רענן ומבהיק.', 'משנה מדות ג, ד (רבי)'),
    },
  },
  {
    key: 'nikanorDoorsAlloy', zone: 'second_temple', values: ['corinthian_gold_sheen', 'burnished_copper'],
    focusAmos: { pos: [55, 19, 9], target: [28, 19, 0], fov: 56 },
    en: {
      title: 'Alloy & Sheen of the Nikanor Gate Doors',
      optionA: choice('R’ Eliezer ben Yaakov · Corinthian bronze that shone like gold', 'The doors stayed ungilded because they were of Corinthian bronze (nechoshes kalaniysa), which gleamed like gold.', 'Bavli Yoma 38a (R’ Eliezer ben Yaakov) · Mishnah Middos 2:3'),
      optionB: choice('Tanna Kamma · Bronze left bare because of the miracles', 'All the gates of the Mikdash were changed to gold except those of Nikanor, because miracles were done with them: one door was cast into the sea and came up at the harbour of Akko. Others say that their bronze was bright. The reddish tone is a reconstruction.', 'Bavli Yoma 38a · Mishnah Middos 2:3 · Mishnah Yoma 3:10'),
    },
    he: {
      title: 'סגסוגת וגוון דלתות שער ניקנור',
      optionA: choice('רבי אליעזר בן יעקב · נחושת קלוניתא המאירה כזהב', 'הדלתות לא צופו זהב משום שהיו נחושת קלוניתא, והיא מאירה כשל זהב.', 'בבלי יומא לח ע״א (רבי אליעזר בן יעקב) · משנה מדות ב, ג'),
      optionB: choice('תנא קמא · נחושת שלא צופתה מפני הנסים', 'כל השערים שהיו במקדש נשתנו להיות של זהב חוץ משערי ניקנור, מפני שנעשו בהם נסים: דלת אחת הוטלה לים ועלתה בנמלה של עכו. ויש אומרים מפני שנחושתם מוצהבת. הגוון האדמדם הוא שחזור.', 'בבלי יומא לח ע״א · משנה מדות ב, ג · משנה יומא ג, י'),
    },
  },
  {
    key: 'chelStepsWrap', zone: 'courts_gates', values: ['east_flight_only', 'three_side_wrap'],
    focusAmos: { pos: [202, 26, 60], target: [162, 3, 18], fov: 56 },
    en: {
      title: 'Chel Twelve-Step Ascent to Ezras Nashim',
      optionA: choice('Tosefos Yom Tov & Ezras Kohanim · Single Eastern Flight', 'A single monumental twelve-step stone flight on the east ascends from the Chel terrace to the eastern gate of Ezras Nashim.', 'Mishnah Middos 2:3 · Tosefos Yom Tov, Tzuras HaBayis · Ezras Kohanim on Middos 2:3'),
      optionB: choice('Tiferes Yisrael · Three-Side Wrap (North, East & South)', 'Twelve-step flights wrap continuously around all three sides (north, east, and south) of the Chel terrace rising up to the Ezras Nashim enclosure.', 'Tiferes Yisrael on Middos 2:3 · Mishnah Middos 2:3'),
    },
    he: {
      title: 'פריסת שתים עשרה המעלות שבחיל',
      optionA: choice('תוספות יום טוב ועזרת כהנים · גרם מזרחי אחד בלבד', 'גרם מדרגות מונומנטלי אחד של שתים עשרה מעלות במזרח העולה מן החיל אל שער עזרת הנשים המזרחי.', 'משנה מדות ב, ג · תוספות יום טוב, צורת הבית · עזרת כהנים על מדות ב, ג'),
      optionB: choice('תפארת ישראל · מעלות מקיפות משלוש רוחות (צפון, מזרח ודרום)', 'גרמי שתים עשרה המעלות מקיפים ברציפות את שלוש רוחות החיל — צפון, מזרח ודרום — בעלייה אל חומת עזרת הנשים.', 'תפארת ישראל על מדות ב, ג · משנה מדות ב, ג'),
    },
  },
  {
    key: 'shlishiUlamPortalWidth', zone: 'sanctuary', values: ['radak_14_amos', 'rambam_20_amos'],
    focusAmos: { pos: [-26, 19, 12], target: [-50, 17, 0], fov: 56 },
    en: {
      title: 'Third Temple Ulam Entrance Width',
      optionA: choice('Rashi, Radak & Malbim · 14 amos', 'The Ulam front is twenty amos inside, and its side walls take three amos on the north and three on the south. A doorway of fourteen amos remains. Rashi notes that the doorway of the Second House was wider, twenty amos.', 'Yechezkel 40:48 · Rashi, Radak, Metzudas David & Malbim there'),
      optionB: choice('Middos & Rambam · 20 amos, as in the Second House', 'The doorway of the Ulam in the Second House was twenty amos wide and forty high. This choice gives the future House that same doorway for comparison.', 'Mishnah Middos 3:7 · Rambam, Hilchos Beis HaBechirah 4:8'),
    },
    he: {
      title: 'רוחב פתח האולם בבית השלישי',
      optionA: choice('רש״י, רד״ק ומלבי״ם · ארבע עשרה אמה', 'רוחב האולם מבפנים עשרים אמה, וכתפותיו שלוש אמות מצפון ושלוש אמות מדרום. נשאר פתח של ארבע עשרה אמה. רש״י מעיר שבבית שני היה הפתח רחב יותר, עשרים אמה.', 'יחזקאל מ, מח · רש״י, רד״ק, מצודת דוד ומלבי״ם שם'),
      optionB: choice('מדות ורמב״ם · עשרים אמה כבבית שני', 'פתחו של אולם בבית שני היה רוחבו עשרים אמה וגובהו ארבעים. אפשרות זו נותנת לבית העתיד אותו פתח לשם השוואה.', 'משנה מדות ג, ז · רמב״ם הלכות בית הבחירה ד, ח'),
    },
  },
  {
    key: 'ulamAmaltraos', zone: 'second_temple', values: ['flush_milas_oak', 'projecting_cedar'],
    focusAmos: { pos: [-12, 62, 18], target: [-51, 66, 0], fov: 50 },
    en: {
      title: 'Five Stepped Amaltraos Beams Over Bayis Sheni Ulam',
      optionA: choice('Tiferes Yisrael · Five Flush Recessed Milas Oak Beams', 'Five stepped milas oak lintel beams set flush within the ashlar stone courses above the Ulam portal, each overhanging the beam below by an amah on either end.', 'Mishnah Middos 3:7 · Tiferes Yisrael on Middos 3:7'),
      optionB: choice('Ezras Kohanim & Aruch HaShulchan HaAsid · Projecting Carved Milah Lintels', 'Five finely carved milah lintels stepping proudly outward beyond the facade face above the Ulam doorway.', 'Ezras Kohanim on Middos 3:7 · Aruch HaShulchan HaAsid, Beis HaBechirah 11:13 · Mishnah Middos 3:7'),
    },
    he: {
      title: 'חמש אמלתראות האולם בבית שני',
      optionA: choice('תפארת ישראל · חמש קורות אלון מילא משוקעות בקו הכותל', 'חמש קורות משקוף מדורגות מעץ מילא המשוקעות בקו ישר בתוך נדבכי האבן מעל פתח האולם, וכל קורה עודפת אמה מכאן ואמה מכאן.', 'משנה מדות ג, ז · תפארת ישראל על מדות ג, ז'),
      optionB: choice('עזרת כהנים וערוך השולחן העתיד · קורות מילת מגולפות ובולטות החוצה', 'חמש קורות משקוף מגולפות מעץ מילת הבולטות קדימה ומדורגות מעבר למישור החזית מעל פתח האולם.', 'עזרת כהנים על מדות ג, ז · ערוך השולחן העתיד, בית הבחירה יא, יג · משנה מדות ג, ז'),
    },
  },
  {
    key: 'rishonDevirDoorposts', zone: 'sanctuary', values: ['rashi_chamfered_five', 'ralbag_rectangular'],
    focusAmos: { pos: [-104, 6.5, 2.5], target: [-114, 5.5, 0], fov: 54 },
    en: {
      title: 'First Temple Devir & Heichal Doorposts (Chamishis / Revi’is)',
      optionA: choice('Rashi & Metzudas David · Five-sided at the Devir, four-sided at the Heichal', 'The olivewood doorposts of the Devir have five sides and are not square. The doorposts of the Heichal have four sides, as Targum Yonasan renders.', 'I Melachim 6:31, 33 · Rashi & Metzudas David there · Targum Yonasan on 6:33'),
      optionB: choice('Ralbag & Malbim · The fifth and the fourth doorway', 'Ralbag and Malbim read “fifth” and “fourth” as a count of doorways from the outside: the great court, the court of the Kohanim, the Ulam, the Heichal as the fourth and the Devir as the fifth. The verse then gives the doorposts no special shape, so they are plain and rectangular here.', 'Ralbag & Malbim on I Melachim 6:31, 33'),
    },
    he: {
      title: 'מזוזות פתח הדביר וההיכל בבית ראשון (חמישית ורביעית)',
      optionA: choice('רש״י ומצודת דוד · חמש צלעות בדביר וארבע בהיכל', 'למזוזות עצי השמן של הדביר חמש צלעות ואינן מרובעות. מזוזות ההיכל בנות ארבע צלעות, וכן תרגם יונתן.', 'מלכים א ו, לא; ו, לג · רש״י ומצודת דוד שם · תרגום יונתן על ו, לג'),
      optionB: choice('רלב״ג ומלבי״ם · הפתח החמישי והפתח הרביעי', 'רלב״ג ומלבי״ם מפרשים ״חמישית״ ו״רביעית״ כמניין הפתחים מבחוץ לפנים: החצר הגדולה, חצר הכהנים, האולם, ההיכל שהוא הרביעי והדביר שהוא החמישי. לפי זה הכתוב אינו מתאר צורה מיוחדת למזוזות, ולכן הן כאן פשוטות ומרובעות.', 'רלב״ג ומלבי״ם על מלכים א ו, לא; ו, לג'),
    },
  },
  {
    key: 'aronZerCrown', zone: 'vessels_garments', values: ['rashi_raised_crown', 'flush_lip_band'],
    focusAmos: { pos: [-119.6, 13.1, 2.1], target: [-124, 11.6, 0], fov: 42 },
    en: {
      title: 'Golden Zer Crown Molding of the Aron HaBris',
      optionA: choice('Rashi · Raised Crown Rim Above the Kapores Lid', 'The outer golden box of the Aron rises slightly above the one-tefach Kapores cover, forming a raised golden crown rim (keser Torah) cradling the lid.', 'Shemos 25:11, 17 · Rashi on Shemos 25:11 · Bavli Yoma 72b'),
      optionB: choice('Flush Lip Band · Exterior Crown Molding Level with Box Top', 'A flush exterior golden crown molding encircles the upper rim level with the top edge of the Aron box directly beneath the Kapores cover.', 'Shemos 25:11, 17 · Bavli Yoma 72b'),
    },
    he: {
      title: 'זר הזהב שבראש ארון הברית',
      optionA: choice('רש״י · זר מוגבה העולה מעל הכפורת כעטרה', 'ארון הזהב החיצון עולה מעט למעלה מעובי הכפורת בת הטפח ויוצר שפת עטרה מוזהבת (כתר תורה) המקיפה את הכפורת.', 'שמות כה, יא, יז · רש״י על שמות כה, יא · בבלי יומא עב ע״ב'),
      optionB: choice('זר מישורי · עיטור זהב חיצוני בגובה שפת הארון', 'עיטור זר זהב חיצוני המקיף את שפת הארון העליונה בגובה אחיד מתחת ללוח הכפורת.', 'שמות כה, יא, יז · בבלי יומא עב ע״ב'),
    },
  },
  {
    key: 'evenHaMaalosPlacement', zone: 'vessels_garments', values: ['broad_three_step', 'compact_plinth'],
    focusAmos: { pos: [-94.8, 12.2, 4.2], target: [-99, 10.9, 7.5], fov: 46 },
    en: {
      title: 'Even HaMa’alos (Three-Step Stone Before the Menorah)',
      optionA: choice('Tiferes Yisrael · Broad Freestanding Three-Step Marble Block', 'A broad freestanding three-step carved marble block stands before the Menorah for the Kohen to ascend when trimming and kindling the seven lamps, with space beside him for the oil pitcher and tongs.', 'Mishnah Tamid 3:9 · Tiferes Yisrael on Tamid 3:9'),
      optionB: choice('Aruch HaShulchan HaAsid (after Rambam) · Compact Stepped Stone Plinth', 'A compact monolithic three-step stone plinth hugging closely against the Menorah tripod base within the Heichal lane.', 'Rambam, Hilchos Beis HaBechirah 3:11 · Aruch HaShulchan HaAsid, Beis HaBechirah 11:2 · Mishnah Tamid 3:9'),
    },
    he: {
      title: 'אבן המעלות שלפני המנורה',
      optionA: choice('תפארת ישראל · גוש שיש רחב ועצמאי בעל שלוש מעלות', 'אבן שיש רחבה ועצמאית ובה שלוש מעלות עומדת לפני המנורה, ועליה עולה הכהן להטיב את הנרות ומניח את הכלי והמלקחיים.', 'משנה תמיד ג, ט · תפארת ישראל על תמיד ג, ט'),
      optionB: choice('ערוך השולחן העתיד (בעקבות הרמב״ם) · אבן מעלות מכונסת וצמודה לבסיס', 'אבן מעלות אגודה וצרה בעלת שלוש מדרגות הצמודה אל שלוש רגלי המנורה.', 'רמב״ם הלכות בית הבחירה ג, יא · ערוך השולחן העתיד, בית הבחירה יא, ב · משנה תמיד ג, ט'),
    },
  },
  {
    key: 'kiyorPedestalShape', zone: 'vessels_garments', values: ['open_box_tosafos', 'overturned_pot_tosafos'],
    focusAmos: { pos: [-16, 9.5, 23], target: [-24, 5.2, 16], fov: 46 },
    en: {
      title: 'Shape of the Kiyor Bronze Pedestal (Ken)',
      optionA: choice('Tosafos · Open-Topped Box Stand', 'First reading in Tosafos (Zevachim 22a, cited by Malbim on Shemos 30:18): a hollow open-topped bronze box-frame stand supporting the Kiyor basin above the pavement. Exact profile and dimensions are illustrative.', 'Shemos 30:18 · Tosafos, Zevachim 22a (s.v. Kal VaChomer MiKano) · Malbim on Shemos 30:18'),
      optionB: choice('Tosafos · Overturned Hollow Pot Stand', 'Second reading reported in Tosafos (Zevachim 22a, cited by Malbim on Shemos 30:18): a hollow bronze stand shaped like an overturned pot with its bottom opened to seat the basin, with no extra liquid-catching rim. Exact profile and dimensions are illustrative.', 'Shemos 30:18 · Tosafos, Zevachim 22a (s.v. Kal VaChomer MiKano) · Malbim on Shemos 30:18'),
    },
    he: {
      title: 'צורת כן הנחושת של הכיור',
      optionA: choice('תוספות · כן כתיבה פתוחה מלמעלה', 'פירוש ראשון בתוספות (זבחים כב ע״א, ד״ה קל וחומר מכנו, והובא במלבי״ם על שמות ל, יח): כן נחושת חלול כמין תיבה פתוחה מלמעלה הנושאת את אגן הכיור מעל הרצפה. הצורה המדויקת והמידות להמחשה בלבד.', 'שמות ל, יח · תוספות זבחים כב ע״א ד״ה קל וחומר מכנו · מלבי״ם על שמות ל, יח'),
      optionB: choice('תוספות · כן כקדירה הפוכה ששוליה פתוחים', 'פירוש שני בתוספות (זבחים כב ע״א, ד״ה קל וחומר מכנו, והובא במלבי״ם על שמות ל, יח): כן נחושת חלול כמין קדירה הפוכה ששוליה פתוחים להושיב עליהם את הכיור, ללא שפת קליטה נוספת למים. הצורה המדויקת והמידות להמחשה בלבד.', 'שמות ל, יח · תוספות זבחים כב ע״א ד״ה קל וחומר מכנו · מלבי״ם על שמות ל, יח'),
    },
  },
  {
    key: 'mishkanMasachPattern', zone: 'courts_gates', values: ['rokmah_geometric', 'tricolor_bands'],
    focusAmos: { pos: [-12, 6.5, 8], target: [-34, 2.5, 0], fov: 52 },
    en: {
      title: 'Embroidery Pattern of the Mishkan Courtyard Masach',
      optionA: choice('Malbim · Rokmah Geometric Needlework', 'Fine geometric rokmah needlework embroidered on one face across the twenty-amah eastern courtyard gate screen in Techeiles, Argaman, Tola’as Shani, and twisted linen.', 'Shemos 27:16 · Malbim on Shemos 27:16 · Bavli Yoma 72b'),
      optionB: choice('Netziv · Tri-Color Horizontal Bands with White Shesh Border', 'Bold horizontal bands of Techeiles, Argaman, and Tola’as Shani framed by a crisp white twisted-linen (shesh) border across the twenty-amah screen.', 'Shemos 27:16 · Netziv, Ha’amek Davar on Shemos 27:16'),
    },
    he: {
      title: 'דגם רקמת מסך שער חצר המשכן',
      optionA: choice('מלבי״ם · מעשה רוקם בדגמים גאומטריים', 'רקמת מחט עדינה בדגמים גאומטריים על מסך שער החצר בן עשרים האמה בתכלת, ארגמן, תולעת שני ושש משזר.', 'שמות כז, טז · מלבי״ם על שמות כז, טז · בבלי יומא עב ע״ב'),
      optionB: choice('נצי״ב · פסים אופקיים בשלושה גוונים ומסגרת שש לבנה', 'פסים אופקיים מודגשים של תכלת, ארגמן ותולעת שני במסגרת לבנה בוהקת של שש משזר לאורך עשרים אמות המסך.', 'שמות כז, טז · נצי״ב, העמק דבר על שמות כז, טז'),
    },
  },
  {
    key: 'parochesThickness', zone: 'sanctuary', values: ['literal_tefach', 'leshon_havai_draped'],
    focusAmos: { pos: [-103, 15.5, 2.2], target: [-113, 16.5, 0], fov: 62 },
    en: {
      title: 'Thickness & Drape of the Paroches Curtain',
      optionA: choice('Mishnah Shekalim · Literal One-Tefach Woven Tapestry Wall', 'Woven on seventy-two warp cords of twenty-four strands each to a literal full handbreadth (~8 cm) thickness, hanging as a massive monumental tapestry wall.', 'Mishnah Shekalim 8:5 · Rambam, Hilchos Klei HaMikdash 7:16'),
      optionB: choice('Bavli Chullin (R’ Ami & R’ Yitzchak bar Nachmani) · Leshon Havai Draped Curtain', 'Reads the Mishnah’s “one-tefach thickness” as hyperbolic rabbinic phrasing (leshon havai), depicting a thinner, richly folded woven tapestry curtain.', 'Bavli Chullin 90b · Rashi on Chullin 90b · Mishnah Shekalim 8:5'),
    },
    he: {
      title: 'עובי הפרוכת (טפח ממש מול לשון הבאי)',
      optionA: choice('משנה שקלים · עובי טפח שלם ממש כקיר אריג כבד', 'פרוכת ארוגה על שבעים ושניים נימין בני עשרים וארבעה חוטים בעובי טפח שלם ממש (כשמונה ס״מ), התלויה כמסך אריג כבד ומוצק.', 'משנה שקלים ח, ה · רמב״ם הלכות כלי המקדש ז, טז'),
      optionB: choice('בבלי חולין (רבי אמי ורבי יצחק בר נחמני) · לשון הבאי ופרוכת דקה וקפולה', 'מבארים שעובי הטפח שבמשנה נאמר בלשון הבאי, והפרוכת הייתה אריג דק יותר הנופל בקפלים עשירים.', 'בבלי חולין צ ע״ב · רש״י על חולין צ ע״ב · משנה שקלים ח, ה'),
    },
  },
  {
    key: 'yechezkel47Stream', zone: 'courts_gates', values: ['thread_to_river', 'devir_origin_wide'],
    focusAmos: { pos: [-26, 20, 32], target: [-28, 4.5, 14], fov: 64 },
    en: {
      title: 'Prophetic Spring of Yechezkel 47 (Azarah Flow)',
      optionA: choice('Rashi & Metzudas David · Thread-Thin Trickle Widening Outside', 'Emerges from the Holy of Holies as thin as locust antennae, trickles quietly beneath the Ulam threshold and south of the altar, and only widens into a mighty river outside the gates.', 'Yechezkel 47:1–5 · Bavli Yoma 77b–78a · Rashi & Metzudas David on Yechezkel 47:1–5'),
      optionB: choice('Malbim · Stone-Kerbed Channel Widening from the Ulam Miftan', 'Issues boldly from the Ulam threshold (miftan) along a carved stone-kerbed prophetic spring channel that widens visibly as it courses eastward across the Azarah.', 'Malbim on Yechezkel 47:1–5 · Yechezkel 47:1–5'),
    },
    he: {
      title: 'נחל המים הנבואי של יחזקאל מ״ז בעזרה',
      optionA: choice('רש״י ומצודת דוד · כחוט דק המתגבר בהדרגה מחוץ לשערים', 'המעיין יוצא מבית קודש הקודשים דק כקרני חגבים, זורם בזרם עדין מתחת למפתן האולם ומדרום למזבח, ומתגבר לנחל אדיר רק מחוץ לחצר.', 'יחזקאל מז, א–ה · בבלי יומא עז ע״ב–עח ע״א · רש״י ומצודת דוד על יחזקאל מז, א–ה'),
      optionB: choice('מלבי״ם · תעלת אבן מסותתת המתרחבת מפתח המפתן', 'המעיין נובע בעוצמה מן המפתן באולם לאורך תעלת אבן מסותתת המתרחבת בבירור במרוצתה מזרחה על פני העזרה.', 'מלבי״ם על יחזקאל מז, א–ה · יחזקאל מז, א–ה'),
    },
  },
  {
    key: 'machtahGoldHue', zone: 'vessels_garments', values: ['zahav_yarok_daily', 'zahav_parvayim_yk'],
    focusAmos: { pos: [-91.2, 13.4, -3.2], target: [-95, 11.8, 0], fov: 44 },
    en: {
      title: 'Gold Tone & Capacity of the Machtah (Coal Pan)',
      optionA: choice('Every day · Pale gold', 'Every day he scooped the coals with a silver pan of four kavin and emptied them into a gold pan of three. R’ Menachem says that the gold of every day was pale (yarok).', 'Mishnah Yoma 4:4 · Bavli Yoma 44b–45a · Rambam, Hilchos Avodas Yom HaKippurim 2:5'),
      optionB: choice('Yom Kippur · Red gold (Zahav Parvayim)', 'On Yom Kippur the Kohen Gadol scooped with a gold pan of three kavin and carried the coals in with it. It was light and had a long handle. R’ Menachem says that its gold was red. The Gemara identifies this as Zahav Parvayim, which looks like the blood of bulls.', 'Mishnah Yoma 4:4 · Bavli Yoma 44b–45a · Rambam, Hilchos Avodas Yom HaKippurim 2:5'),
    },
    he: {
      title: 'גוון הזהב ומידת המחתה',
      optionA: choice('בכל יום · זהב ירוק', 'בכל יום היה חותה במחתה של כסף בת ארבעה קבין ומערה לתוך מחתה של זהב בת שלושה. לדברי רבי מנחם היה זהבה של כל יום ירוק.', 'משנה יומא ד, ד · בבלי יומא מד ע״ב–מה ע״א · רמב״ם הלכות עבודת יום הכיפורים ב, ה'),
      optionB: choice('יום הכיפורים · זהב אדום (זהב פרוויים)', 'ביום הכיפורים היה הכהן הגדול חותה במחתה של זהב בת שלושה קבין ובה היה מכניס. היא הייתה קלה וידה ארוכה. לדברי רבי מנחם היה זהבה אדום, ובגמרא זהו זהב פרוויים הדומה לדם הפרים.', 'משנה יומא ד, ד · בבלי יומא מד ע״ב–מה ע״א · רמב״ם הלכות עבודת יום הכיפורים ב, ה'),
    },
  },
  {
    key: 'sheniAzarahTimber', zone: 'second_temple', values: ['rambam_zero_timber', 'raavad_wood_panel'],
    focusAmos: { pos: [74, 36, 44], target: [34, 18, 18], fov: 56 },
    en: {
      title: 'Exposed Timber in the Second Temple Azarah & Chambers',
      optionA: choice('Rambam · Zero Exposed Timber Inside the Azarah', 'Strict halachic ban on wooden porticos or exposed timber anywhere inside the Azarah walls — dressed ashlar stone masonry is used throughout the chambers and balconies.', 'Rambam, Hilchos Beis HaBechirah 1:9 · Devarim 16:21 · Bavli Tamid 28b'),
      optionB: choice('Ra’avad · Wood allowed outside the court of the Kohanim', 'Ra’avad limits the prohibition to wood near the Altar, which means the court of the Kohanim from the gate of Nikanor inward. In Ezras Nashim and on Har HaBayis wood is allowed. He points to the wooden chamber of the Kohen Gadol and to the galleries of Simchas Beis HaShoevah.', 'Ra’avad on Hilchos Beis HaBechirah 1:9 · Mishnah Yoma 1:1 · Bavli Sukkah 51b'),
    },
    he: {
      title: 'בניית עץ גלוי בעזרה ובלשכות בבית שני',
      optionA: choice('רמב״ם · אפס עץ גלוי בתוך כתלי העזרה', 'איסור הלכתי גורף על אכסדראות ועץ גלוי בכל תחומי העזרה — הלשכות והגזוזטראות בנויות אבן גזית בלבד.', 'רמב״ם הלכות בית הבחירה א, ט · דברים טז, כא · בבלי תמיד כח ע״ב'),
      optionB: choice('ראב״ד · עץ מותר מחוץ לעזרת כוהנים', 'הראב״ד מצמצם את האיסור לעץ שאצל המזבח, כלומר עזרת כוהנים משער ניקנור ולפנים. בעזרת נשים ובהר הבית מותר. ראיותיו הן לשכת כהן גדול שהייתה של עץ והגזוזטרה שהקיפו בשמחת בית השואבה.', 'ראב״ד על הלכות בית הבחירה א, ט · משנה יומא א, א · בבלי סוכה נא ע״ב'),
    },
  },
  {
    key: 'sacredLiquidMeasures', zone: 'vessels_garments', values: ['seven_separate', 'single_graduated_hin'],
    focusAmos: { pos: [-15, 7.8, 31], target: [-18, 5.6, 28], fov: 42 },
    en: {
      title: 'Sacred Liquid Libation Measures (Seven Vessels vs. Graduated Hin)',
      optionA: choice('Tanna Kamma & Rambam · Seven Separate Vessels', 'Seven distinct unmarked golden and bronze liquid vessels stood in the Sanctuary: Hin, half-Hin, third-Hin, quarter-Hin, Log, half-Log, and quarter-Log.', 'Mishnah Menachos 9:2 · Rambam, Hilchos Klei HaMikdash 1:17–19'),
      optionB: choice('R’ Elazar bar Tzadok · Single Graduated Hin Vessel', 'One single graduated Hin vessel bore interior calibration marks indicating exact pour levels for bull, ram, and lamb libations.', 'Mishnah Menachos 9:2 (R’ Elazar bar Tzadok) · Bavli Menachos 88a'),
    },
    he: {
      title: 'מידות הלח במקדש (שבעה כלים מול הין משוערת אחת)',
      optionA: choice('תנא קמא ורמב״ם · שבעה כלי מידה נפרדים', 'שבע מידות לח נפרדות היו במקדש מזהב ומנחושת: הין, חצי הין, שלישית ההין, רביעית ההין, לוג, חצי לוג ורביעית הלוג.', 'משנה מנחות ט, ב · רמב״ם הלכות כלי המקדש א, יז–יט'),
      optionB: choice('רבי אלעזר בר צדוק · כלי הין אחד בעל שנתות פנימיות', 'כלי הין אחד בעל שנתות וסימני שיעור מבפנים שימש למדידת הנסכים של פר, איל וכבש.', 'משנה מנחות ט, ב (רבי אלעזר בר צדוק) · בבלי מנחות פח ע״א'),
    },
  },
  {
    key: 'lishkasHaEtzLayout', zone: 'second_temple', values: ['inline_south_row', 'shared_roof_rear'],
    focusAmos: { pos: [-24, 34, 34], target: [-26, 20, 61], fov: 56 },
    en: {
      title: 'Lishkas HaEtz (Parhedrin) Placement Along the Azarah',
      optionA: choice('Order of the Mishnah · In one row', 'The Mishnah lists Lishkas HaEtz, Lishkas HaGolah and Lishkas HaGazis together. This plan sets them side by side in that order along the southern wall. R’ Eliezer ben Yaakov says there that he forgot what Lishkas HaEtz was used for.', 'Mishnah Middos 5:4'),
      optionB: choice('Abba Shaul & Rambam · Behind the other two', 'Lishkas HaEtz was the chamber of the Kohen Gadol. It stood behind the other two chambers, and one roof covered all three at the same height. Rambam places the three in the north; the model keeps them in the south, as in the Mishnah.', 'Mishnah Middos 5:4 (Abba Shaul) · Rambam, Hilchos Beis HaBechirah 5:17'),
    },
    he: {
      title: 'מיקום לשכת העץ (פרהדרין) בכותל העזרה',
      optionA: choice('סדר המשנה · בשורה אחת', 'המשנה מונה יחד את לשכת העץ, לשכת הגולה ולשכת הגזית. בתכנית זו הן עומדות זו בצד זו כסדר הזה לאורך הכותל הדרומי. רבי אליעזר בן יעקב אומר שם ששכח מה הייתה לשכת העץ משמשת.', 'משנה מדות ה, ד'),
      optionB: choice('אבא שאול ורמב״ם · אחורי שתיהן', 'לשכת העץ היא לשכת כהן גדול. היא הייתה אחורי שתי הלשכות האחרות, וגג שלושתן שווה. הרמב״ם מעמיד את שלושתן בצפון, ובדגם הן בדרום כמו במשנה.', 'משנה מדות ה, ד (אבא שאול) · רמב״ם הלכות בית הבחירה ה, יז'),
    },
  },
  {
    key: 'beisHaMokedPishpesh', zone: 'second_temple', values: ['standard_south_gate', 'dawn_wicket_pishpesh'],
    focusAmos: { pos: [-74, 21.5, -42], target: [-78.5, 19.5, -57], fov: 48 },
    en: {
      title: 'Beis HaMoked South Gate Dawn Inspection Wicket (Pishpesh)',
      optionA: choice('Tanna Kamma · Standard Full-Height South Gate', 'The southern doorway of Beis HaMoked opening into the Azarah is a standard full-height double-leaf cedar gate without a separate wicket.', 'Mishnah Middos 1:7 · Mishnah Tamid 1:3'),
      optionB: choice('R’ Yehudah · Inset Bronze Dawn-Inspection Wicket (Pishpesh)', 'The southern gate into the Azarah is fitted with a small inset bronze wicket door (pishpesh) through which the Kohanim entered at dawn to inspect the courtyard vessels.', 'Mishnah Middos 1:7 (R’ Yehudah) · Mishnah Tamid 1:3'),
    },
    he: {
      title: 'פשפש שער בית המוקד הדרומי לבילוש הבוקר',
      optionA: choice('תנא קמא · שער דרומי רגיל במלוא גובהו', 'השער הדרומי של בית המוקד הפתוח לעזרה עשוי דלתות ארז רגילות במלוא גובהן בלא פשפש מיוחד.', 'משנה מדות א, ז · משנה תמיד א, ג'),
      optionB: choice('רבי יהודה · פשפש נחושת קטן לבילוש העזרה בשחר', 'בשער הדרומי הפתוח לעזרה קבוע פשפש קטן מנחושת שדרכו נכנסו הכהנים באשמורת הבוקר לבלוש את העזרה.', 'משנה מדות א, ז (רבי יהודה) · משנה תמיד א, ג'),
    },
  },
  {
    key: 'pinchasChavitinPlacement', zone: 'second_temple', values: ['nashim_west_pavilions', 'nikanor_gatehouse_bays'],
    focusAmos: { pos: [6, 24, 0], target: [21, 17, -13], fov: 58 },
    en: {
      title: 'Pinchas & Osei Chavitin Chambers at Sha’ar Nikanor',
      optionA: choice('Tosefos Yom Tov & Tiferes Yisrael · Pavilions at Ezras Yisrael', 'The chambers of Pinchas HaMalbish (right) and Osei Chavitin (left) stand as projecting pavilions flanking Sha’ar Nikanor on the Azarah side of the wall at the level of Ezras Yisrael.', 'Mishnah Middos 1:4 · Tosefos Yom Tov & Tiferes Yisrael on Middos 1:4'),
      optionB: choice('Aruch HaShulchan HaAsid (after Rambam) · Nikanor Gatehouse Bays', 'Twin recessed vaulted chambers hollowed directly within the thick masonry flanking bays of the Sha’ar Nikanor gatehouse itself.', 'Rambam, Hilchos Beis HaBechirah 5:17 · Aruch HaShulchan HaAsid, Beis HaBechirah 13:18 · Mishnah Middos 1:4'),
    },
    he: {
      title: 'מקום לשכת פנחס ולשכת עושי חביתין בשער ניקנור',
      optionA: choice('תוספות יום טוב ותפארת ישראל · לשכות בולטות בעזרת ישראל', 'לשכת פנחס המלביש מימין ולשכת עושי חביתין משמאל בנויות כלשכות בולטות משני צדי שער ניקנור בצד העזרה במפלס עזרת ישראל.', 'משנה מדות א, ד · תוספות יום טוב ותפארת ישראל על מדות א, ד'),
      optionB: choice('ערוך השולחן העתיד (בעקבות הרמב״ם) · תאים מקומרים בתוך בית השער', 'שני תאים מקומרים השקועים ישירות בתוך עובי קירות בית שער ניקנור מימין ומשמאל לפתח.', 'רמב״ם הלכות בית הבחירה ה, יז · ערוך השולחן העתיד, בית הבחירה יג, יח · משנה מדות א, ד'),
    },
  },
  {
    key: 'gazisPartitionSeating', zone: 'second_temple', values: ['inlaid_marble_line', 'low_masonry_divider'],
    focusAmos: { pos: [13, 28, 48], target: [13, 18.5, 67.5], fov: 54 },
    en: {
      title: 'Lishkas HaGazis Kodesh/Chol Boundary & Sanhedrin Seating',
      optionA: choice('Tiferes Yisrael · Flush Contrasting Marble Floor Line', 'A flush inlaid band of contrasting marble marks the halachic boundary between the sanctified northern half (Kodesh) and the non-sanctified southern half (Chol) where the Sanhedrin sat.', 'Tiferes Yisrael on Middos 5:4 · Bavli Yoma 25a'),
      optionB: choice('Aruch HaShulchan HaAsid · Low Limestone Divider & Semicircular Stone Bench Ring', 'A low carved limestone partition curb physically marks the Kodesh/Chol division, with the seventy-one sages seated along a semicircular stone bench ring in the southern Chol half.', 'Aruch HaShulchan HaAsid, Beis HaBechirah 13:20 · Mishnah Sanhedrin 4:3 · Bavli Yoma 25a'),
    },
    he: {
      title: 'גבול קודש וחול ומושב הסנהדרין בלשכת הגזית',
      optionA: choice('תפארת ישראל · פס שיש מנוגד משוקע ברצפה', 'פס שיש משוקע בגוון מנוגד מסמן בגובה הרצפה את הגבול בין החצי הצפוני המקודש לבין החצי הדרומי של חול שבו ישבה הסנהדרין.', 'תפארת ישראל על מדות ה, ד · בבלי יומא כה ע״א'),
      optionB: choice('ערוך השולחן העתיד · מחיצת אבן נמוכה וספסלי חצי גורן', 'מחיצת אבן גיר נמוכה ומסותתת מפרידה בין קודש לחול, וספסלי אבן בחצי גורן עגולה ערוכים לסנהדרין בחצי הדרומי של חול.', 'ערוך השולחן העתיד, בית הבחירה יג, כ · משנה סנהדרין ד, ג · בבלי יומא כה ע״א'),
    },
  },
  {
    key: 'rishonMechonotProportions', zone: 'vessels_garments', values: ['rashi_stepped_collar', 'ralbag_cubic_frame'],
    focusAmos: { pos: [-28, 9, 34], target: [-48, 3, 28], fov: 55 },
    en: {
      title: 'First Temple Ten Mechonot Stand Proportions',
      optionA: choice('Rashi · Stepped 1½ + 1 + ½ Amah Carriage, Box & Collar', 'Each bronze Mechonah rises in three stepped tiers — a 1½-amah wheeled undercarriage, a 1-amah paneled box adorned with lions, oxen, and palms, and a ½-amah circular collar cradling the laver.', 'I Melachim 7:27–35 · Rashi on I Melachim 7:27, 35'),
      optionB: choice('Ralbag · Full 4 × 4 × 3 Amah Open-Frame Cubic Carriage', 'A full four-by-four-by-three-amah open-frame cubic bronze wheeled carriage supporting the bronze laver basin snugly inside its upper structural rim.', 'I Melachim 7:27–37 · Ralbag on I Melachim 7:27'),
    },
    he: {
      title: 'פרופורציות עשר המכונות בבית ראשון',
      optionA: choice('רש״י · מרכבה מדורגת (אמה וחצי, אמה וחצי אמה)', 'כל מכונת נחושת בנויה בשלוש מדרגות: גלגלים ומרכבה בגובה אמה וחצי, מסגרת לוחות בגובה אמה וכן עגול בגובה חצי אמה לכיור.', 'מלכים א ז, כז–לה · רש״י על מלכים א ז, כז ולה'),
      optionB: choice('רלב״ג · מרכבת מסגרת קובייתית פתוחה (4 × 4 × 3 אמות)', 'מרכבת נחושת קובייתית פתוחה במידת ארבע על ארבע על שלוש אמות הנושאת את אגן הכיור בתוך שפתה העליונה.', 'מלכים א ז, כז–לז · רלב״ג על מלכים א ז, כז'),
    },
  },
  {
    key: 'rishonYatziaStairs', zone: 'sanctuary', values: ['spiral_lulim', 'radak_arubah'],
    focusAmos: { pos: [-46, 28, 44], target: [-88, 12, 14], fov: 54 },
    en: {
      title: 'First Temple Yatzi’a: Climbing between the Storeys (Lulim)',
      optionA: choice('Rashi, Radak & Metzudas David · Winding stairs', 'A lul is a hollow pillar with steps around its inside. The one who climbs goes round and round, from the lowest storey to the middle and from the middle to the third.', 'I Melachim 6:8 · Rashi, Radak & Metzudas David there · Targum Yonasan'),
      optionB: choice('Radak, second explanation · Hatches in the floors', 'Radak adds that lul may mean an opening (arubah) through which they climbed from one storey to the next, as the Sages use the word for an opening from the House to the upper chamber. The ladders in the hatches are reconstructed.', 'Radak on I Melachim 6:8 · Mishnah Middos 4:5'),
    },
    he: {
      title: 'היציע בבית ראשון: העלייה בלולים בין הקומות',
      optionA: choice('רש״י, רד״ק ומצודת דוד · מדרגות מתעגלות', 'לול הוא עמוד חלול עשוי מעלות סביב, והעולה בו עולה דרך היקף, מן התחתונה לתיכונה ומן התיכונה לשלישית.', 'מלכים א ו, ח · רש״י, רד״ק ומצודת דוד שם · תרגום יונתן'),
      optionB: choice('רד״ק בפירוש שני · ארובות בין הקומות', 'רד״ק מוסיף שיש לפרש ״לול״ ארובה, שדרכה היו עולים מזו לזו, ובדברי רבותינו לול הפתוח מבית לעלייה. הסולמות שבארובות משוערים.', 'רד״ק על מלכים א ו, ח · משנה מדות ד, ה'),
    },
  },
  {
    key: 'shlishiCourtElevations', zone: 'courts_gates', values: ['coplanar_rebbe_rambam', 'malbim_step_eilim'],
    focusAmos: { pos: [155, 42, 56], target: [20, 10, 0], fov: 58 },
    en: {
      title: 'Third Temple Stairs: Pillars (Eilim) before the Steps',
      optionA: choice('Rashi & Radak · Stairs without pillars of their own', 'Seven steps rise to each outer gate, eight to each inner gate, and twelve to the Ulam, as in the Second House. The Heichal and the Devir share one floor.', 'Yechezkel 40:22, 40:31 · Rashi & Radak on 40:49 · Mishnah Middos 3:6'),
      optionB: choice('Malbim · A pair of pillars before each flight', 'The steps stay the same. Malbim reads “and its Eilim before them” as two pillars, each one amah by one amah and carved with palms, that stood for beauty before the steps, one on each side. Their height is reconstructed.', 'Malbim on Yechezkel 40:22, 40:26, 40:31, 40:49'),
    },
    he: {
      title: 'מעלות הבית השלישי: אילים לפני המעלות',
      optionA: choice('רש״י ורד״ק · מעלות בלא אילים משלהן', 'שבע מעלות עולות אל כל שער חיצון, שמונה אל כל שער פנימי ושתים עשרה אל האולם כמו בבית שני. להיכל ולדביר רצפה אחת.', 'יחזקאל מ, כב; מ, לא · רש״י ורד״ק על מ, מט · משנה מדות ג, ו'),
      optionB: choice('מלבי״ם · זוג אילים לפני כל גרם מעלות', 'מניין המעלות אינו משתנה. מלבי״ם מפרש ״ואלימיו לפניהם״ בשני אילים, אמה על אמה ותמורים עליהם, שעמדו לנוי לפני המעלות, אחד מפה ואחד מפה. גובהם משוער.', 'מלבי״ם על יחזקאל מ, כב; מ, כו; מ, לא; מ, מט'),
    },
  },
  {
    key: 'kinnorStringsEra', zone: 'vessels_garments', values: ['seven_strings_temple', 'eight_strings_mashiach', 'ten_strings_asor'],
    focusAmos: { pos: [27, 9, 21], target: [35, 7, 16.7], fov: 48 },
    en: {
      title: 'Strings of the Levitical Kinnor (7, 8, or 10 Strings)',
      optionA: choice('Bavli Arachin · Seven-String Kinnor of the First & Second Temples', 'The classic seven-string Levitical Kinnor played on the Duchan during the First and Second Temples, tuned to the seven notes of earthly song.', 'Bavli Arachin 13b (R’ Yehudah) · Tehillim 16:11'),
      optionB: choice('Yemos HaMashiach · Eight-String Kinnor (Al HaSheminis)', 'The Messianic eight-string Kinnor alluded to in “Al HaSheminis” (Tehillim 12:1), expanding the Temple choir’s harmonic range in the Messianic era.', 'Bavli Arachin 13b (R’ Yehudah & Rav Pappa) · Tehillim 12:1'),
      optionC: choice('Olam HaBa · Ten-String Asor / Nevel', 'The ten-string Asor harp of the World to Come (“Alei Asor v’Alei Navel”, Tehillim 92:4), completing the full tenfold celestial harmony.', 'Bavli Arachin 13b (R’ Yehudah) · Tehillim 92:4'),
    },
    he: {
      title: 'מספר נימי כינור הלויים (שבעה, שמונה או עשרה נימין)',
      optionA: choice('בבלי ערכין · כינור של שבעה נימין בימי הבית הראשון והשני', 'כינור הלויים של שבעה נימין שניגנו בו על הדוכן בימי הבית הראשון והשני, כנגד שבעה קולות שירה.', 'בבלי ערכין יג ע״ב (רבי יהודה) · תהלים טז, יא'),
      optionB: choice('ימות המשיח · כינור של שמונה נימין (על השמינית)', 'כינור ימות המשיח בעל שמונה נימין הרמוז בכתוב ״למנצח על השמינית״ (תהלים יב, א).', 'בבלי ערכין יג ע״ב (רבי יהודה ורב פפא) · תהלים יב, א'),
      optionC: choice('לעולם הבא · נבל עשור בן עשרה נימין', 'כינור העשור של העולם הבא בעל עשרה נימין, שנאמר ״עלי עשור ועלי נבל״ (תהלים צב, ד).', 'בבלי ערכין יג ע״ב (רבי יהודה) · תהלים צב, ד'),
    },
  },
  {
    key: 'magrefahForm', zone: 'vessels_garments', values: ['hundred_sound_organ', 'thousand_sound_pipes', 'bronze_percussion_shovel'],
    focusAmos: { pos: [-30, 7, -5], target: [-34, 4.4, -8], fov: 33 },
    en: {
      title: 'Form of the Magrefah Signal Instrument',
      optionA: choice('Shmuel · Ten holes, a hundred sounds', 'Rava bar Shila reports in the name of Shmuel that the Magrefah had ten holes and each gave ten kinds of tone, a hundred in all.', 'Bavli Arachin 10b–11a (Shmuel) · Mishnah Tamid 5:6'),
      optionB: choice('Baraisa · A thousand sounds', 'The Baraisa describes an instrument one amah by one amah whose ten holes each gave a hundred kinds of tone, a thousand in all. Rav Nachman bar Yitzchak calls this number an exaggeration. The hundred pipes shown here are a reconstruction.', 'Bavli Arachin 11a (Baraisa; Rav Nachman bar Yitzchak) · Mishnah Tamid 5:6'),
      optionC: choice('Rashi · Cast-Bronze Percussion Ash Shovel', 'A heavy cast-bronze ash shovel flung between the Ulam and the Outer Altar whose thunderous clang summoned the Kohanim, Levi’im, and Ma’amad.', 'Rashi on Tamid 30b & Arachin 10b · Mishnah Tamid 5:6'),
    },
    he: {
      title: 'צורת המגרפה שבין האולם למזבח',
      optionA: choice('שמואל · עשרה נקבים ומאה מיני זמר', 'רבא בר שילא אומר בשם שמואל שעשרה נקבים היו במגרפה וכל אחד מוציא עשרה מיני זמר, ונמצאת כולה מוציאה מאה מיני זמר.', 'בבלי ערכין י ע״ב–יא ע״א (שמואל) · משנה תמיד ה, ו'),
      optionB: choice('ברייתא · אלף מיני זמר', 'בברייתא שנינו שהיא אמה על אמה, ועשרה נקבים בה שכל אחד מוציא מאה מיני זמר, ונמצאת כולה מוציאה אלף. רב נחמן בר יצחק אומר שהברייתא נקטה לשון גוזמה. מאה הקנים שבדגם הם שחזור.', 'בבלי ערכין יא ע״א (ברייתא; רב נחמן בר יצחק) · משנה תמיד ה, ו'),
      optionC: choice('רש״י · יעה נחושת כבד להשמעת קול', 'כלי גריפה כבד מנחושת שזרקוהו בין האולם למזבח וצלצולו העז הזעיק את הכהנים, הלויים ואנשי המעמד.', 'רש״י על תמיד ל ע״ב ועל ערכין י ע״ב · משנה תמיד ה, ו'),
    },
  },
  {
    key: 'choshenPouchCutaway', zone: 'vessels_garments', values: ['closed_breastplate', 'urim_parchment_peek'],
    focusAmos: { pos: [-95.65, 12.98, 0.18], target: [-93.97, 12.7, 0], fov: 24 },
    en: {
      title: 'Choshen Mishpat Folded Pouch & Concealed Urim v’Tumim',
      optionA: choice('Closed Breastplate · Sealed Double-Square Woven Pouch', 'The Choshen Mishpat hangs as a closed doubled one-by-one-zeres woven square bearing the twelve tribal stones on its face, concealing the Urim v’Tumim inside.', 'Shemos 28:16, 30 · Rashi on Shemos 28:16, 30'),
      optionB: choice('Educational Cutaway · Gold-Edged Urim v’Tumim Scroll Peek', 'An educational cutaway gently parts the folded Choshen pouch to reveal the concealed gold-edged Urim v’Tumim parchment scroll bearing the Shem HaMeforash inside.', 'Rashi & Ramban on Shemos 28:30 · Bavli Yoma 73b'),
    },
    he: {
      title: 'כיס חושן המשפט והאורים ותומים הגנוזים בתוכו',
      optionA: choice('חושן סגור · כפול זרת על זרת ככיס אטום', 'חושן המשפט תלוי כריבוע אריג כפול בן זרת על זרת ועליו שתים עשרה אבני השבטים, כשהאורים ותומים טמונים בתוך כפלו.', 'שמות כח, טז ול · רש״י על שמות כח, טז ול'),
      optionB: choice('חתך לימודי · הצצה אל גוויל האורים ותומים שבכפל החושן', 'חתך לימודי מפשיל מעט את כפל כיס החושן ומגלה בתוכו את גוויל האורים ותומים המעוטר בשולי זהב ובו כתב השם המפורש.', 'רש״י ורמב״ן על שמות כח, ל · בבלי יומא עג ע״ב'),
    },
  },
  {
    key: 'yomKippurGoralosMaterial', zone: 'vessels_garments', values: ['boxwood_early', 'gold_yehoshua_ben_gamla'],
    focusAmos: { pos: [14, 7.5, -10], target: [20, 5.2, -15], fov: 44 },
    en: {
      title: 'Material of the Yom Kippur Lottery Tablets (Goralos)',
      optionA: choice('Earlier Practice · Carved Pale Boxwood (Eshkero’a) Tablets', 'In the earlier Second Temple period, the two Yom Kippur lottery tablets drawn from the wooden Kalpi urn were carved of pale dense boxwood (eshkero’a).', 'Mishnah Yoma 3:9 · Bavli Yoma 37a'),
      optionB: choice('Yehoshua ben Gamla · Pure-Gold Lottery Tablets', 'The Kohen Gadol Yehoshua ben Gamla crafted the two Yom Kippur lottery tablets of gleaming pure gold, earning praise in the Mishnah.', 'Mishnah Yoma 3:9 (Yehoshua ben Gamla) · Rambam, Hilchos Avodas Yom HaKippurim 3:1'),
    },
    he: {
      title: 'חומר שני הגורלות של יום הכיפורים (אשכרוע מול זהב)',
      optionA: choice('בתחילה · גורלות מעץ אשכרוע בהיר ומגולף', 'בתחילה היו שני הגורלות שבתוך הקלפי של עץ עשויים מעץ אשכרוע בהיר וצפוף.', 'משנה יומא ג, ט · בבלי יומא לז ע״א'),
      optionB: choice('יהושע בן גמלא · גורלות מזהב טהור ומבהיק', 'הכהן הגדול יהושע בן גמלא עשה את שני הגורלות של יום הכיפורים מזהב טהור והיו מזכירים אותו לשבח.', 'משנה יומא ג, ט (יהושע בן גמלא) · רמב״ם הלכות עבודת יום הכיפורים ג, א'),
    },
  },
  {
    key: 'yomKippurHeichalRoute', zone: 'avodah_rites', values: ['south_altar_menorah', 'center_altar_shulchan', 'north_shulchan_wall'],
    focusAmos: { pos: [-78, 18, 0], target: [-102, 11.5, 0], fov: 66 },
    en: {
      title: 'Kohen Gadol’s Yom Kippur Path Through the Heichal',
      optionA: choice('R’ Yehudah · South Aisle (Golden Altar–Menorah)', 'On Yom Kippur the Kohen Gadol walks westward through the Heichal along the southern aisle between the Golden Incense Altar and the Menorah to reach the outer Paroches opening on the south. Rabbeinu Chananel has the names the other way round: R’ Meir takes this route, and R’ Yehudah walks between the altar and the Shulchan.', 'Bavli Yoma 51b–52a (R’ Yehudah) · Rabbeinu Chananel there · Mishnah Yoma 5:1'),
      optionB: choice('R’ Meir · Center Aisle (Golden Altar–Shulchan)', 'Walks through the central aisle between the Golden Altar and the Shulchan toward the Paroches, then turns north to the opening on the north side. This route goes with R’ Yose’s single Paroches, which opens on the north.', 'Bavli Yoma 51b–52a (R’ Meir) · Ritva there · Mishnah Yoma 5:1'),
      optionC: choice('R’ Yose · North Aisle (Shulchan–North Wall)', 'Walks between the Shulchan and the northern Heichal wall, straight along the north wall to the opening on the north side, with no turn. This route goes with R’ Yose’s single Paroches, which opens on the north.', 'Bavli Yoma 51b–52a (R’ Yose) · Ritva there · Mishnah Yoma 5:1'),
    },
    he: {
      title: 'נתיב הילוך הכהן הגדול בהיכל ביום הכיפורים',
      optionA: choice('רבי יהודה · בין מזבח הזהב למנורה (בדרום)', 'ביום הכיפורים מהלך הכהן הגדול מערבה בהיכל במסלול הדרומי שבין מזבח הקטורת למנורה, ישירות אל פתח הפרוכת החיצונה שבדרום. רבנו חננאל גורס את השמות בהיפוך: רבי מאיר הולך בנתיב זה, ורבי יהודה בין המזבח לשולחן.', 'בבלי יומא נא ע״ב–נב ע״א (רבי יהודה) · רבנו חננאל שם · משנה יומא ה, א'),
      optionB: choice('רבי מאיר · בין מזבח הזהב לשולחן (באמצע)', 'מהלך במסלול האמצעי שבין מזבח הזהב לשולחן כלפי הפרוכת, ופונה צפונה אל הפתח שבצד צפון. נתיב זה הולך עם הפרוכת האחת של רבי יוסי, שפתחה בצפון.', 'בבלי יומא נא ע״ב–נב ע״א (רבי מאיר) · ריטב״א שם · משנה יומא ה, א'),
      optionC: choice('רבי יוסי · בין השולחן לכותל הצפוני (בצפון)', 'מהלך בין השולחן לכותל ההיכל הצפוני, ישר לאורך הכותל אל הפתח שבצד צפון, בלי לפנות. נתיב זה הולך עם הפרוכת האחת של רבי יוסי, שפתחה בצפון.', 'בבלי יומא נא ע״ב–נב ע״א (רבי יוסי) · ריטב״א שם · משנה יומא ה, א'),
    },
  },
  {
    key: 'yomKippurGoldenAltarSprinkling', zone: 'avodah_rites', values: ['tanna_kamma_circuits', 'r_eliezer_stationary'],
    focusAmos: { pos: [-90.5, 13.8, -3.8], target: [-95, 11.8, 0], fov: 46 },
    en: {
      title: 'Yom Kippur Blood Application on the Golden Altar Horns',
      optionA: choice('Tanna Kamma & Rambam · Walking Around All Four Sides', 'The Kohen Gadol walks around the Golden Incense Altar applying the mixed bull-and-goat blood downward-to-upward on each corner horn in sequence — NE, NW, SW, and SE.', 'Mishnah Yoma 5:5 · Bavli Yoma 58b · Rambam, Hilchos Avodas Yom HaKippurim 4:2'),
      optionB: choice('R’ Eliezer · Standing Stationary in One Spot', 'The Kohen Gadol stands in one place beside the one-amah-square Golden Altar and reaches all four horns from there. In the Mishnah he applies the blood from below upward on every horn except the one right before him, where he goes from above downward so that his garments do not get soiled.', 'Mishnah Yoma 5:5 (R’ Eliezer) · Bavli Yoma 58b–59a (R’ Yehudah’s version)'),
    },
    he: {
      title: 'מתן הדמים על קרנות מזבח הזהב ביום הכיפורים',
      optionA: choice('תנא קמא ורמב״ם · מקיף את ארבע צלעות המזבח', 'הכהן הגדול מקיף את מזבח הקטורת ונותן מן הדמים המעורבים על כל אחת מארבע הקרנות ממטה למעלה לפי הסדר — צפונית־מזרחית, צפונית־מערבית, דרומית־מערבית ודרומית־מזרחית.', 'משנה יומא ה, ה · בבלי יומא נח ע״ב · רמב״ם הלכות עבודת יום הכיפורים ד, ב'),
      optionB: choice('רבי אליעזר · עומד במקומו ומחטא את ארבע הקרנות', 'הכהן הגדול עומד במקומו ליד מזבח הזהב, שהוא אמה על אמה, ומגיע משם לכל ארבע הקרנות. לפי המשנה על כולן הוא נותן מלמטה למעלה, חוץ מזו שלפניו, שעליה הוא נותן מלמעלה למטה כדי שלא יתלכלכו בגדיו.', 'משנה יומא ה, ה (רבי אליעזר) · בבלי יומא נח ע״ב–נט ע״א (כגרסת רבי יהודה)'),
    },
  },
  {
    key: 'yomKippurUlamCrimsonStrip', zone: 'avodah_rites', values: ['r_ishmael_ulam_strip', 'relay_flags_no_strip'],
    focusAmos: { pos: [-26, 36, 12], target: [-51, 34, 0], fov: 56 },
    en: {
      title: 'Yom Kippur Crimson Wool Strip (Lashon Shel Zehoris) at the Ulam',
      optionA: choice('R’ Ishmael · Crimson Wool Strip Tied Across the Ulam Door', 'A strip of crimson wool (lashon shel zehoris) miraculously turned snow-white when the Azazel goat reached the wilderness. Yoma 67a gives the order: at first it was tied outside the Ulam doorway, then inside it, and finally half was tied to the rock and half between the goat’s horns. Mishnah 6:8 speaks of the doorway of the Heichal.', 'Mishnah Yoma 6:8 (R’ Ishmael) · Bavli Yoma 67a, 68b · Yeshayahu 1:18'),
      optionB: choice('Tanna Kamma & R’ Yehudah · Hilltop Relay Flags (No Ulam Strip)', 'No crimson strip hung on the Ulam entrance: hilltop watchmen waved linen cloths (sudarin) in relay from the wilderness cliff back to Jerusalem — or timed a three-mil walk per R’ Yehudah.', 'Mishnah Yoma 6:8 (Tanna Kamma & R’ Yehudah) · Bavli Yoma 68b'),
    },
    he: {
      title: 'לשון של זהורית בפתח האולם ביום הכיפורים',
      optionA: choice('רבי ישמעאל · לשון של זהורית קשורה על פתח האולם', 'לשון של צמר אדום הייתה מלבינה בנס כשהגיע השעיר למדבר. ביומא סז ע״א מובא הסדר: בתחילה קשרו אותה על פתח האולם מבחוץ, אחר כך על פתח האולם מבפנים, ולבסוף קשרו חציה בסלע וחציה בין קרני השעיר. במשנה ו, ח נאמר שהייתה על פתחו של היכל.', 'משנה יומא ו, ח (רבי ישמעאל) · בבלי יומא סז ע״א, סח ע״ב · ישעיהו א, יח'),
      optionB: choice('תנא קמא ורבי יהודה · משואות וסודרין ללא לשון בפתח', 'לא הייתה לשון זהורית קשורה על פתח האולם: צופים עמדו על ראשי ההרים והניפו סודרין זה לזה מן המדבר ועד ירושלים, ולדעת רבי יהודה מדדו כדי הילוך שלושה מילין.', 'משנה יומא ו, ח (תנא קמא ורבי יהודה) · בבלי יומא סח ע״ב'),
    },
  },
  {
    key: 'birchasKohanimHeight', zone: 'avodah_rites', values: ['rambam_below_tzitz', 'r_yehudah_above_tzitz'],
    focusAmos: { pos: [-41, 12.2, -3.5], target: [-48.95, 12.2, -5.5], fov: 44 },
    en: {
      title: 'Height of the Kohen Gadol’s Hands in Birchas Kohanim',
      optionA: choice('Rambam & Aruch HaShulchan · Raised Only Up to the Tzitz', 'During Birchas Kohanim on the Ulam steps, the Kohen Gadol raises his hands only up to the golden Tzitz plate, never lifting his fingers above the engraved Divine Name.', 'Bavli Sotah 38a (Tanna Kamma) · Rambam, Hilchos Tefillah 14:9 · Aruch HaShulchan, O.C. 128'),
      optionB: choice('R’ Yehudah · Raised High Overhead Above the Tzitz', 'Following R’ Yehudah in Sotah 38a, the Kohen Gadol lifts his hands fully overhead even above the golden Tzitz, just as the ordinary Kohanim raise their hands above their heads in the Mikdash.', 'Bavli Sotah 38a (R’ Yehudah) · Vayikra 9:22'),
    },
    he: {
      title: 'גובה נשיאת כפי הכהן הגדול בברכת כהנים',
      optionA: choice('רמב״ם וערוך השולחן · מגביה ידיו עד כנגד הציץ בלבד', 'בברכת כהנים על מעלות האולם מגביה הכהן הגדול את ידיו עד כנגד הציץ בלבד ואינו מרים אותן למעלה משם הקודש החקוק בו.', 'בבלי סוטה לח ע״א (תנא קמא) · רמב״ם הלכות תפילה יד, ט · ערוך השולחן או״ח סימן קכח'),
      optionB: choice('רבי יהודה · מגביה ידיו גבוה למעלה מן הציץ', 'לדעת רבי יהודה בסוטה לח ע״א מגביה הכהן הגדול את ידיו גבוה מעל ראשו ואף למעלה מן הציץ, כשאר הכהנים המגביהים ידיהם מעל ראשיהם במקדש.', 'בבלי סוטה לח ע״א (רבי יהודה) · ויקרא ט, כב'),
    },
  },
  {
    key: 'terumasHaDeshenGarments', zone: 'avodah_rites', values: ['four_bigdei_kehunah', 'two_worn_linen'],
    focusAmos: { pos: [18, 19, 24], target: [2, 13.5, 4], fov: 50 },
    en: {
      title: 'Priestly Garments Worn for Pre-Dawn Terumas HaDeshen',
      optionA: choice('R’ Yochanan & Rambam · All Four Bigdei Kehunah', 'Because Terumas HaDeshen is a full Avodah atop the Outer Altar, the Kohen wears all four Bigdei Kehunah (tunic, trousers, sash, and turban). Rambam adds that these garments are lesser than those worn for the rest of the Avodah. For the Rambam the sash of an ordinary Kohen is embroidered with wool, so the four garments are not all linen.', 'Bavli Yoma 23b–24a (R’ Yochanan) · Vayikra 6:3 · Rambam, Hilchos Temidin UMusafin 2:10 & Klei HaMikdash 8:1'),
      optionB: choice('Reish Lakish · Two Worn Linen Garments (Shechakim)', 'Reading “mido bad u’michnesei bad” strictly, Reish Lakish holds the Kohen lifts the pre-dawn ashes wearing only two worn linen garments (kesones and michnasayim) so the ashes do not soil fresh vestments.', 'Bavli Yoma 23b–24a (Reish Lakish) · Vayikra 6:3 · Rashi on Yoma 23b'),
    },
    he: {
      title: 'בגדי הכהן בהרמת תרומת הדשן באשמורת הבוקר',
      optionA: choice('רבי יוחנן ורמב״ם · ארבעה בגדי כהונה שלמים', 'מאחר שתרומת הדשן היא עבודה גמורה בראש המזבח, לובש הכהן את ארבעת בגדי הכהונה (כתונת, מכנסיים, אבנט ומגבעת). הרמב״ם מוסיף שבגדים אלה פחותים מן הבגדים שמשמשים בהם בשאר העבודות. לדעת הרמב״ם אבנטו של כהן הדיוט רקום בצמר, ולכן אין ארבעת הבגדים כולם של פשתן.', 'בבלי יומא כג ע״ב–כד ע״א (רבי יוחנן) · ויקרא ו, ג · רמב״ם הלכות תמידין ומוספין ב, י וכלי המקדש ח, א'),
      optionB: choice('ריש לקיש · שני בגדי פשתן שחוקים בלבד (כתונת ומכנסיים)', 'לדעת ריש לקיש מלשון הכתוב ״מדו בד ומכנסי בד״ משמש הכהן בתרומת הדשן בשני בגדי בד שחוקים בלבד כדי שלא יתלכלכו הבגדים החדשים באפר.', 'בבלי יומא כג ע״ב–כד ע״א (ריש לקיש) · ויקרא ו, ג · רש״י על יומא כג ע״ב'),
    },
  },
  {
    key: 'bigdeiLavanGrade', zone: 'vessels_garments', values: ['r_meir_pelusin_12', 'chachamim_18_maneh'],
    focusAmos: { pos: [-97.2, 12.5, 3.2], target: [-93.6, 11.95, 0], fov: 49 },
    en: {
      title: 'Weave & Value Grade of the Yom Kippur Bigdei Lavan',
      optionA: choice('R’ Meir · Morning Pelusin (12 Maneh) & Afternoon Indian Linen (800 Zuz)', 'In the morning the Kohen Gadol wears luminous Egyptian Pelusin linen valued at twelve maneh, and in the afternoon finely spun Indian (Hinduin) linen valued at eight hundred zuz (twenty maneh total).', 'Mishnah Yoma 3:7 (R’ Meir) · Bavli Yoma 34b–35a'),
      optionB: choice('Chachamim & Rambam · Royal 18-Maneh Morning & 12-Maneh Afternoon (30 Maneh)', 'The Sages say the morning Bigdei Lavan were worth eighteen maneh and the afternoon set twelve maneh. Rambam (8:3) gives only the total, thirty maneh from public treasury funds.', 'Mishnah Yoma 3:7 (Chachamim) · Rambam, Hilchos Klei HaMikdash 8:3'),
    },
    he: {
      title: 'טיב ושווי בגדי הלבן של יום הכיפורים',
      optionA: choice('רבי מאיר · פילוסין בשחר (12 מנה) והינדוין בערב (800 זוז)', 'בשחרית לובש הכהן הגדול בגדי פשתן מפילוסין שבמצרים בשווי שנים עשר מנה, ובין הערביים בגדי הינדוין עדינים בשווי שמונה מאות זוז — עשרים מנה בסך הכול.', 'משנה יומא ג, ז (רבי מאיר) · בבלי יומא לד ע״ב–לה ע״א'),
      optionB: choice('חכמים ורמב״ם · שמונה עשר מנה בשחר ושנים עשר בערב (30 מנה)', 'לדעת חכמים היו בגדי הלבן של שחרית שווים שמונה עשר מנה ושל בין הערביים שנים עשר מנה. הרמב״ם (ח, ג) כותב רק את הסך הכול, שלושים מנה משל ציבור.', 'משנה יומא ג, ז (חכמים) · רמב״ם הלכות כלי המקדש ח, ג'),
    },
  },
  {
    key: 'hakhelBimahLocation', zone: 'second_temple', values: ['ezras_nashim', 'azarah_court', 'har_habayis_plaza'],
    focusAmos: { pos: [148, 56, 72], target: [76, 12, 0], fov: 58 },
    en: {
      title: 'Location of the Royal Hakhel Wooden Bimah',
      optionA: choice('Rav Chisda & Rambam · In Ezras Nashim', 'Rav Chisda explains that the king could sit because the platform stood in Ezras Nashim. Rambam rules that they brought a great wooden platform, set it up in the middle of Ezras Nashim, and the king went up and sat there. The model shows it in the middle at Hakhel. On other days it stands beside the way to Nikanor.', 'Bavli Sotah 40b–41b (Rav Chisda) · Rambam, Hilchos Chagigah 3:3–4'),
      optionB: choice('Mishnah as worded · In the Azarah', 'The Mishnah says that they made the king a wooden platform “in the Azarah”, and the first opinion of the Baraisa says that they read there. On this plain wording a king of the House of David may sit even in the inner court.', 'Mishnah Sotah 7:8 · Tosefta Sotah 7:8 · Bavli Sotah 40b'),
      optionC: choice('R’ Eliezer ben Yaakov · On Har HaBayis', 'R’ Eliezer ben Yaakov says that they read on Har HaBayis, from the verse “before the plaza that was before the Water Gate” (Nechemyah 8:3).', 'Tosefta Sotah 7:8 · Bavli Sotah 40b–41a'),
    },
    he: {
      title: 'מקום בימת העץ של המלך במעמד הקהל',
      optionA: choice('רב חסדא ורמב״ם · בעזרת הנשים', 'רב חסדא מפרש שהמלך יושב משום שהבימה עמדה בעזרת הנשים. הרמב״ם פוסק שמביאים בימה גדולה של עץ ומעמידים אותה באמצע עזרת הנשים, והמלך עולה ויושב שם. בדגם היא עומדת באמצע בשעת הקהל, ובשאר הימים בצד הדרך לשער ניקנור.', 'בבלי סוטה מ ע״ב–מא ע״ב (רב חסדא) · רמב״ם הלכות חגיגה ג, ג–ד'),
      optionB: choice('לשון המשנה · בתוך העזרה', 'המשנה אומרת שעושים למלך בימה של עץ ״בעזרה״, ולדעה הראשונה בברייתא קוראים בעזרה. לפי הלשון כפשוטה מותר למלך מבית דוד לשבת גם בעזרה הפנימית.', 'משנה סוטה ז, ח · תוספתא סוטה ז, ח · בבלי סוטה מ ע״ב'),
      optionC: choice('רבי אליעזר בן יעקב · בהר הבית', 'רבי אליעזר בן יעקב אומר שקוראים בהר הבית, מן הכתוב ״לפני הרחוב אשר לפני שער המים״ (נחמיה ח, ג).', 'תוספתא סוטה ז, ח · בבלי סוטה מ ע״ב–מא ע״א'),
    },
  },
  {
    key: 'beisHaMokedLambsCorner', zone: 'second_temple', values: ['middos_sw_corner', 'tamid_nw_corner'],
    focusAmos: { pos: [-54, 48, -96], target: [-84, 20, -68], fov: 54 },
    en: {
      title: 'Lishkas HaTlaim (Tamid Lambs Chamber) Corner in Beis HaMoked',
      optionA: choice('Mishnah Middos 1:6 & Rambam · Southwest Corner', 'Follows Mishnah Middos 1:6 and Rambam: the chamber holding at least six inspected blemish-free Tamid lambs stood in the southwest corner of Beis HaMoked.', 'Mishnah Middos 1:6 · Bavli Yoma 17a · Rambam, Hilchos Beis HaBechirah 5:10'),
      optionB: choice('Mishnah Tamid 3:3 · Northwest Corner', 'Follows Mishnah Tamid 3:3 (reconciled in Yoma 17a): places the Tamid Lambs chamber (Lishkas HaTlaim) in the northwest corner of Beis HaMoked.', 'Mishnah Tamid 3:3 · Bavli Yoma 17a'),
    },
    he: {
      title: 'פינת לשכת הטלאים בתוך בית המוקד',
      optionA: choice('משנה מדות א, ו ורמב״ם · בפינה הדרומית־מערבית', 'לפי משנה מדות א, ו והרמב״ם עמדה לשכת הטלאים המבוקרים לתמיד בפינה הדרומית־מערבית של בית המוקד.', 'משנה מדות א, ו · בבלי יומא יז ע״א · רמב״ם הלכות בית הבחירה ה, י'),
      optionB: choice('משנה תמיד ג, ג · בפינה הצפונית־מערבית', 'לפי משנה תמיד ג, ג (ויישוב הגמרא ביומא יז ע״א) עמדה לשכת הטלאים של התמיד בפינה הצפונית־מערבית של בית המוקד.', 'משנה תמיד ג, ג · בבלי יומא יז ע״א'),
    },
  },
  {
    key: 'heichalGreatGatePassage', zone: 'second_temple', values: ['north_pishpesh_inside', 'r_yehudah_wall_thickness'],
    focusAmos: { pos: [-57, 29, 2], target: [-69, 25, -6], fov: 58 },
    en: {
      title: 'Opening the Heichal Great Gate (Inside vs. Wall Passage)',
      optionA: choice('Tanna Kamma & Rambam · Enter Through North Pishpesh Into Heichal', 'At dawn the Kohen unlocks the small northern pishpesh wicket, steps directly into the Heichal interior, walks southward inside the wall, and unbolts the Great Gate from within.', 'Mishnah Middos 4:2 · Mishnah Tamid 3:7 · Rambam, Hilchos Beis HaBechirah 4:6'),
      optionB: choice('R’ Yehudah · Vaulted Passage Hollowed Inside the 6-Amah Wall', 'R’ Yehudah holds the Kohen did not enter the Heichal at all to open the Great Gate — instead he walked inside a vaulted corridor hollowed through the six-amah wall thickness between the outer and inner doors.', 'Mishnah Middos 4:2 (R’ Yehudah) · Mishnah Tamid 3:7'),
    },
    he: {
      title: 'מעבר פתיחת שער ההיכל הגדול (מבפנים מול עובי הכותל)',
      optionA: choice('תנא קמא ורמב״ם · כניסה דרך הפשפש הצפוני אל תוך ההיכל', 'בשחרית פותח הכהן את הפשפש הצפוני הקטן, נכנס אל תוך חלל ההיכל עצמו, מהלך דרומה לפנים מן הפתח ופותח את השער הגדול מבפנים.', 'משנה מדות ד, ב · משנה תמיד ג, ז · רמב״ם הלכות בית הבחירה ד, ו'),
      optionB: choice('רבי יהודה · מעבר מקומר חלול בתוך עובי כותל שש האמות', 'לדעת רבי יהודה לא נכנס הכהן אל ההיכל כלל כדי לפתוח את השער הגדול, אלא הלך בתוך מעבר חלול בעובי כותל שש האמות בין הדלתות החיצונות לפנימיות.', 'משנה מדות ד, ב (רבי יהודה) · משנה תמיד ג, ז'),
    },
  },
  {
    key: 'thirteenVsFourteenProstrations', zone: 'second_temple', values: ['thirteen_standard', 'fourteen_dir_haetzim'],
    focusAmos: { pos: [118, 28, -22], target: [143, 6.5, -47], fov: 54 },
    en: {
      title: 'Thirteen vs. Fourteen Prostrations & Dir HaEtzim Flagstone',
      optionA: choice('Tanna Kamma · Thirteen Standard Prostrations (Opposite Soreg Breaches)', 'Thirteen prostrations were performed around the Azarah opposite the thirteen breaches made by the Greeks in the Soreg and subsequently repaired by Israel.', 'Mishnah Shekalim 6:1 · Mishnah Middos 2:3'),
      optionB: choice('Rabban Gamliel & R’ Chananya Sgan HaKohanim · 14th Prostration at Dir HaEtzim', 'The households of Rabban Gamliel and R’ Chananya Sgan HaKohanim added a fourteenth prostration facing the distinct raised marble flagstone in Dir HaEtzim (NE Ezras Nashim), honoring their tradition of the hidden Aron.', 'Mishnah Shekalim 6:1–2 · Bavli Yoma 54a · Rambam, Hilchos Beis HaBechirah 4:1'),
    },
    he: {
      title: 'שלוש עשרה מול ארבע עשרה השתחוויות וטבלת דיר העצים',
      optionA: choice('תנא קמא · שלוש עשרה השתחוויות כנגד פרצות הסורג', 'שלוש עשרה השתחוויות היו משתחווים סביב העזרה כנגד שלוש עשרה הפרצות שפרצו מלכי יוון בסורג וחזרו ישראל וגדרו אותן.', 'משנה שקלים ו, א · משנה מדות ב, ג'),
      optionB: choice('רבן גמליאל ורבי חנניה סגן הכהנים · השתחוויה ארבע עשרה בדיר העצים', 'של בית רבן גמליאל ושל בית רבי חנניה סגן הכהנים הוסיפו השתחוויה ארבע עשרה כנגד טבלת השיש המוגבהת בדיר העצים (צפון־מזרח עזרת הנשים), על פי מסורתם ששם נגנז הארון.', 'משנה שקלים ו, א–ב · בבלי יומא נד ע״א · רמב״ם הלכות בית הבחירה ד, א'),
    },
  },
  {
    key: 'kodsheiKodashimAltarTop', zone: 'azarah_altar', values: ['floor_north_only', 'whole_altar_top', 'north_half_altar_top'],
    focusAmos: { pos: [34, 28, -24], target: [0, 12, -8], fov: 56 },
    en: {
      title: 'Kodshei Kodashim Slaughtering Zone (North Floor vs. Altar Top)',
      optionA: choice('Tanna Kamma & Rambam · Azarah Floor North of the Altar Only', 'Kodshei Kodashim must be slaughtered strictly on the paved Azarah floor north of the Outer Altar in Beis HaMitbachayim — never atop the altar itself.', 'Mishnah Zevachim 6:1 · Bavli Zevachim 58a–b · Rambam, Hilchos Ma’aseh HaKorbanos 5:2'),
      optionB: choice('R’ Yose · Entire Outer Altar Top Valid as Tzafon', 'R’ Yose holds that the entire top surface of the Outer Altar shares the halachic status of the northern Azarah floor, validating Kodshei Kodashim slaughtered anywhere atop it.', 'Mishnah Zevachim 6:1 (R’ Yose) · Bavli Zevachim 58a–b'),
      optionC: choice('R’ Yose b’R’ Yehudah · Northern Half of the Altar Top Only', 'R’ Yose b’R’ Yehudah validates slaughtering Kodshei Kodashim specifically on the northern half of the Outer Altar top, corresponding to the northern Azarah.', 'Mishnah Zevachim 6:1 (R’ Yose b’R’ Yehudah) · Bavli Zevachim 58a–b'),
    },
    he: {
      title: 'מקום שחיטת קדשי קדשים (רצפת הצפון מול ראש המזבח)',
      optionA: choice('תנא קמא ורמב״ם · על רצפת העזרה מצפון למזבח בלבד', 'קדשי קדשים נשחטים אך ורק על רצפת העזרה מצפון למזבח בבית המטבחיים, ולא בראש המזבח עצמו.', 'משנה זבחים ו, א · בבלי זבחים נח ע״א–ע״ב · רמב״ם הלכות מעשה הקרבנות ה, ב'),
      optionB: choice('רבי יוסי · כל ראש המזבח כשר כצפון', 'רבי יוסי אומר שכל גג המזבח נחשב כצפון העזרה, ולפיכך קדשי קדשים שנשחטו בכל שטח ראש המזבח כשרים.', 'משנה זבחים ו, א (רבי יוסי) · בבלי זבחים נח ע״א–ע״ב'),
      optionC: choice('רבי יוסי ברבי יהודה · מחצית ראש המזבח הצפונית בלבד', 'רבי יוסי ברבי יהודה מכשיר שחיטת קדשי קדשים דווקא במחצית הצפונית של ראש המזבח, כנגד צפון העזרה.', 'משנה זבחים ו, א (רבי יוסי ברבי יהודה) · בבלי זבחים נח ע״א–ע״ב'),
    },
  },
  {
    key: 'ezrasNashimInterior', zone: 'courts_gates', values: ['tiferes_single_portal', 'ezras_kohanim_dual_bays'],
    focusAmos: { pos: [148, 22, -22], target: [174, 4, -55], fov: 54 },
    en: {
      title: 'Interior Layout of the Four Ezras Nashim Corner Chambers',
      optionA: choice('Tiferes Yisrael · Open Single-Portal Corner Chambers', 'Each 40 × 40 corner chamber opens through one broad doorway into Ezras Nashim with an undivided open interior housing central hearths, oil jars, or timber inspection tables.', 'Mishnah Middos 2:5 · Tiferes Yisrael on Middos 2:5'),
      optionB: choice('Ezras Kohanim · Dual-Portal Chambers Divided into Carved Stone Bays', 'Follows Ezras Kohanim on Middos 2:5: each corner chamber features twin portals and carved limestone interior bay partitions separating cooking, storage, and inspection zones.', 'Mishnah Middos 2:5 · Ezras Kohanim on Middos 2:5'),
    },
    he: {
      title: 'חלוקה פנימית של ארבע לשכות עזרת הנשים',
      optionA: choice('תפארת ישראל · לשכות פתוחות בעלות פתח אחד וחלל אחיד', 'כל אחת מארבע לשכות הפינה נפתחת בפתח רחב אחד אל עזרת הנשים, וחללה הפנימי פתוח ואחיד לכירות הבישול, לכדי השמן או לשולחנות תילוע העצים.', 'משנה מדות ב, ה · תפארת ישראל על מדות ב, ה'),
      optionB: choice('עזרת כהנים · לשכות כפולות־פתחים מחולקות לתאי אבן פנימיים', 'לפי פירוש עזרת כהנים על מדות ב, ה כוללת כל לשכת פינה שני פתחים ומחיצות אבן מסותתות המחלקות את פנים הלשכה לתאי עבודה ואחסון נפרדים.', 'משנה מדות ב, ה · עזרת כהנים על מדות ב, ה'),
    },
  },
  {
    key: 'chalilPlayersIdentity', zone: 'avodah_rites', values: ['r_yose_yisraelim', 'r_meir_avdei_kohanim', 'r_chanina_leviim'],
    focusAmos: { pos: [4.2, 20.4, 8], target: [10.5, 17.8, 14.5], fov: 50 },
    en: {
      title: 'Identity of the Festive Chalil (Flute) Players',
      optionA: choice('R’ Yose · Distinguished Yisraelim (Beis HaPegarim & Beis Tziparyah)', 'R’ Yose teaches that the festive Chalil flutes sounded before the Altar on the twelve annual festival days were played by distinguished Yisraelim families — Beis HaPegarim and Beis Tziparyah from Emmaus — who intermarried with the priesthood.', 'Mishnah Arachin 2:4 (R’ Yose) · Bavli Arachin 10a · Rambam, Hilchos Klei HaMikdash 3:3'),
      optionB: choice('R’ Meir · Avdei Kohanim (Servants of the Kohanim)', 'R’ Meir holds that the festive Chalil players standing before the Altar were Avdei Kohanim (household servants of the priestly families).', 'Mishnah Arachin 2:4 (R’ Meir) · Bavli Arachin 10a'),
      optionC: choice('R’ Chanina ben Antigonus · Levi’im Musicians', 'R’ Chanina ben Antigonus maintains that the festive Chalil flutes before the Altar were played exclusively by Levi’im.', 'Mishnah Arachin 2:4 (R’ Chanina ben Antigonus) · Bavli Arachin 10a'),
    },
    he: {
      title: 'זהות מנגני החליל לפני המזבח במועדים',
      optionA: choice('רבי יוסי · ישראלים מיוחסים (בית הפגרים ובית ציפריא)', 'לדעת רבי יוסי מנגני החליל לפני המזבח בשנים עשר ימים בשנה היו משפחות ישראל מיוחסות — בית הפגרים ובית ציפריא מאמאוס — שהיו משיאין לכהונה.', 'משנה ערכין ב, ד (רבי יוסי) · בבלי ערכין י ע״א · רמב״ם הלכות כלי המקדש ג, ג'),
      optionB: choice('רבי מאיר · עבדי כהנים', 'לדעת רבי מאיר מנגני החליל לפני המזבח היו עבדי כהנים.', 'משנה ערכין ב, ד (רבי מאיר) · בבלי ערכין י ע״א'),
      optionC: choice('רבי חנינא בן אנטיגנוס · לויים משוררים', 'לדעת רבי חנינא בן אנטיגנוס מנגני החליל לפני המזבח היו לויים דווקא.', 'משנה ערכין ב, ד (רבי חנינא בן אנטיגנוס) · בבלי ערכין י ע״א'),
    },
  },
  {
    key: 'kedushahGradesUlamAltar', zone: 'azarah_altar', values: ['ten_grades_tanna_kamma', 'eleven_grades_r_yose'],
    focusAmos: { pos: [-22, 16, 22], target: [-36, 7, 0], fov: 56 },
    en: {
      title: 'Sanctity of the Space between the Ulam and the Altar',
      optionA: choice('Tanna Kamma & Rambam · A grade below the Heichal', 'Kohanim with a blemish or with unkempt hair may not enter the space between the Ulam and the Altar. A Kohen who has not washed hands and feet is barred only from the Heichal, a grade higher.', 'Mishnah Keilim 1:9 (Tanna Kamma) · Rambam, Hilchos Beis HaBechirah 7:20–21'),
      optionB: choice('R’ Yose · Equal to the Heichal in five things', 'R’ Yose says that the space is like the Heichal in five things: it is closed to Kohanim who have a blemish, have unkempt hair, drank wine, or have not washed hands and feet, and all withdraw from it during the Ketores. The Rash of Shantz explains that this makes ten grades and not eleven.', 'Mishnah Keilim 1:9 (R’ Yose) · Rash of Shantz there'),
    },
    he: {
      title: 'קדושת בין האולם ולמזבח',
      optionA: choice('תנא קמא ורמב״ם · מדרגה למטה מן ההיכל', 'בעלי מומין ופרועי ראש אינם נכנסים לבין האולם ולמזבח. מי שאינו רחוץ ידיים ורגליים אסור רק בכניסה להיכל, המקודש יותר.', 'משנה כלים א, ט (תנא קמא) · רמב״ם הלכות בית הבחירה ז, כ–כא'),
      optionB: choice('רבי יוסי · שווה להיכל בחמישה דברים', 'רבי יוסי אומר שבחמישה דברים בין האולם ולמזבח שווה להיכל: בעלי מומין, פרועי ראש, שתויי יין ושאינם רחוצים ידיים ורגליים אינם נכנסים לשם, ופורשים משם בשעת ההקטרה. הר״ש משאנץ מבאר שלפי זה המניין הוא עשר קדושות ולא אחת עשרה.', 'משנה כלים א, ט (רבי יוסי) · ר״ש משאנץ שם'),
    },
  },
  {
    key: 'pesachShabbosFlaying', zone: 'avodah_rites', values: ['chachamim_staves', 'r_eliezer_shoulders'],
    focusAmos: { pos: [8, 31, -20], target: [-13, 18, -38], fov: 56 },
    en: {
      title: 'Hanging & Flaying the Korban Pesach on Shabbos',
      optionA: choice('Chachamim · Smooth Peeled Staves Across Shoulders', 'When the iron hooks in Beis HaMitbachayim ran out on Erev Pesach falling on Shabbos, pilgrims rested smooth peeled wooden staves across one another’s shoulders to hang and flay the Korban Pesach.', 'Mishnah Pesachim 5:9 (Chachamim) · Bavli Pesachim 64a · Rambam, Hilchos Korban Pesach 1:14'),
      optionB: choice('R’ Eliezer · Bare Hands Linked on Shoulders (No Staves)', 'R’ Eliezer forbids carrying staves on Shabbos: instead, pairs of pilgrims linked bare hands on each other’s shoulders to hang and flay the Korban Pesach.', 'Mishnah Pesachim 5:9 (R’ Eliezer) · Bavli Pesachim 64a'),
    },
    he: {
      title: 'תלייה והפשטת קרבן פסח בשבת כשאין אונקליות',
      optionA: choice('חכמים · מקלות דקים וחלקים על הכתפיים', 'כשלא היה מקום באונקליות בבית המטבחיים בערב פסח שחל בשבת, הניחו מקלות עץ דקים וחלקים על כתפיהם ותלו והפשיטו את קרבן הפסח.', 'משנה פסחים ה, ט (חכמים) · בבלי פסחים סד ע״א · רמב״ם הלכות קרבן פסח א, יד'),
      optionB: choice('רבי אליעזר · ידיים על כתפי חברו בלא מקלות', 'רבי אליעזר אוסר לטלטל מקלות בשבת: זוגות הניחו ידיהם על כתפי חבריהם ותלו והפשיטו את קרבן הפסח על זרועותיהם.', 'משנה פסחים ה, ט (רבי אליעזר) · בבלי פסחים סד ע״א'),
    },
  },
  {
    key: 'shofarosBirdChests', zone: 'second_temple', values: ['chachamim_kinim_gozlei', 'r_yehudah_both_voluntary'],
    focusAmos: { pos: [121, 14, -37], target: [108, 7, -54], fov: 56 },
    en: {
      title: 'Inscriptions on Shofaros Bird-Offering Chests 3 & 4',
      optionA: choice('Chachamim · Chest 3 “Kinim” & Chest 4 “Gozlei Olah”', 'Chest 3 is inscribed Kinim (obligatory bird pairs — Chatas & Olah) and Chest 4 Gozlei Olah (voluntary burnt-offering pigeons).', 'Mishnah Shekalim 6:5 (Chachamim) · Rambam, Hilchos Shekalim 2:2'),
      optionB: choice('R’ Yehudah · Both Chests Dedicated to Voluntary Olos', 'R’ Yehudah labels both Chest 3 and Chest 4 strictly for voluntary burnt-offering birds (Olos) so mixed funds can never invalidate a Chatas.', 'Mishnah Shekalim 6:5 (R’ Yehudah) · Bavli Menachos 107b · Yerushalmi Shekalim 6:5'),
    },
    he: {
      title: 'כתובות שופרות העופות השלישי והרביעי במקדש',
      optionA: choice('חכמים · שופר ג׳ ״קינים״ ושופר ד׳ ״גוזלי עולה״', 'על השופר השלישי כתוב ״קינים״ (זוגות עופות של חובה) ועל השופר הרביעי כתוב ״גוזלי עולה״ (עופות עולת נדבה).', 'משנה שקלים ו, ה (חכמים) · רמב״ם הלכות שקלים ב, ב'),
      optionB: choice('רבי יהודה · שני השופרות לעולות נדבה בלבד', 'רבי יהודה מייחד את שני השופרות לעולות נדבה בלבד כדי שערבוב מעות לא יפסול חטאת שמתו בעליה.', 'משנה שקלים ו, ה (רבי יהודה) · בבלי מנחות קז ע״ב · ירושלמי שקלים ו, ה'),
    },
  },
  {
    key: 'sukkosChantFormulas', zone: 'avodah_rites', values: ['tanna_kamma_ana_hashem', 'r_yehudah_ani_vaho'],
    focusAmos: { pos: [37, 26, 29], target: [0, 10, 0], fov: 56 },
    en: {
      title: 'Sukkos Aravah Circuit & East Gate Chant Formulas',
      optionA: choice('Tanna Kamma · “Ana Hashem Hoshiah Na”', 'During the Sukkos Aravah circuits around the Outer Altar (seven times on Hoshana Rabbah), the Kohanim chant “Ana Hashem hoshiah na”.', 'Mishnah Sukkah 4:5 (Tanna Kamma) · Tehillim 118:25 · Rambam, Hilchos Lulav 7:23'),
      optionB: choice('R’ Yehudah · “Ani VaHo Hoshiah Na” & “Anu l’Yah”', 'R’ Yehudah records chanting “Ani VaHo hoshiah na” during the altar circuits alongside the East Gate dawn declaration “Anu l’Yah u’l’Yah eineinu”.', 'Mishnah Sukkah 4:5, 5:4 (R’ Yehudah) · Bavli Sukkah 45a, 51b'),
    },
    he: {
      title: 'נוסח קריאות הקפת המזבח ושער המזרח בסוכות',
      optionA: choice('תנא קמא · ״אנא ה׳ הושיעה נא״', 'בהקפות הערבה סביב המזבח בסוכות (ושבע פעמים בהושענא רבה) קוראים הכהנים ״אנא ה׳ הושיעה נא״.', 'משנה סוכה ד, ה (תנא קמא) · תהלים קיח, כה · רמב״ם הלכות לולב ז, כג'),
      optionB: choice('רבי יהודה · ״אני והו הושיעה נא״ ו״אנו לי־ה ולי־ה עינינו״', 'לדעת רבי יהודה קראו בהקפות המזבח ״אני והו הושיעה נא״, בצד ההכרזה בשער המזרח ״אנו לי־ה ולי־ה עינינו״.', 'משנה סוכה ד, ה; ה, ד (רבי יהודה) · בבלי סוכה מה ע״א, נא ע״ב'),
    },
  },
  {
    key: 'metzoraExtraImmersion', zone: 'avodah_rites', values: ['tanna_kamma_extra_tevilah', 'r_yehudah_no_extra'],
    focusAmos: { pos: [74, 24, -22], target: [46, 9, -42], fov: 56 },
    en: {
      title: 'Eighth-Day Metzora Immersion in Lishkas HaMetzora’im',
      optionA: choice('Tanna Kamma & Rambam · Additional Daytime Immersion in NW Chamber', 'The purified Metzora performs an additional daytime immersion in Lishkas HaMetzora’im (NW Ezras Nashim) before standing at Sha’ar Nikanor for the Asham blood and oil applications.', 'Mishnah Negaim 14:8 (Tanna Kamma) · Mishnah Middos 2:5 · Rambam, Hilchos Mechusrei Kapparah 4:2'),
      optionB: choice('R’ Yehudah · No Extra Immersion Beyond Day Seven', 'R’ Yehudah requires no extra eighth-day immersion in Lishkas HaMetzora’im beyond the seventh-day purification immersion.', 'Mishnah Negaim 14:8 (R’ Yehudah) · Tosefta Negaim 8:8'),
    },
    he: {
      title: 'טבילה נוספת למצורע ביום השמיני בלשכת המצורעים',
      optionA: choice('תנא קמא ורמב״ם · טבילה נוספת ביום בלשכת המצורעים', 'המצורע הטהור טובל טבילה נוספת ביום בלשכת המצורעים (בצפון־מערב עזרת הנשים) קודם עמידתו בשער ניקנור.', 'משנה נגעים יד, ח (תנא קמא) · משנה מדות ב, ה · רמב״ם הלכות מחוסרי כפרה ד, ב'),
      optionB: choice('רבי יהודה · אין צורך בטבילה נוספת מעבר ליום השביעי', 'רבי יהודה אינו מצריך טבילה נוספת ביום השמיני מעבר לטבילת היום השביעי.', 'משנה נגעים יד, ח (רבי יהודה) · תוספתא נגעים ח, ח'),
    },
  },
  {
    key: 'bikkurimBasketTiming', zone: 'avodah_rites', values: ['tanna_kamma_on_shoulder', 'r_yehudah_lowered_arami'],
    focusAmos: { pos: [-35, 29.2, 22], target: [-26.5, 22, 13.5], fov: 50 },
    en: {
      title: 'Timing of Lowering the Bikkurim Basket for Tenufah',
      optionA: choice('Tanna Kamma · On the shoulder to the end of the passage', 'The basket stays on the shoulder of the one who brings it from “I declare today” until the whole passage is finished.', 'Mishnah Bikkurim 3:6 (Tanna Kamma) · Devarim 26:3–10'),
      optionB: choice('R’ Yehudah & Rambam · Lowered at “Arami oved avi”', 'At the words “Arami oved avi” the one who brings the basket lowers it from the shoulder and holds it by the rim. The Kohen puts his hand beneath it and waves it, and then the passage is finished.', 'Mishnah Bikkurim 3:6 (R’ Yehudah) · Rambam, Hilchos Bikkurim 3:12'),
    },
    he: {
      title: 'זמן הורדת סל הביכורים מן הכתף לתנופה',
      optionA: choice('תנא קמא · על הכתף עד סוף הפרשה', 'הסל נשאר על כתפו מ״הגדתי היום״ ועד שגומר כל הפרשה.', 'משנה ביכורים ג, ו (תנא קמא) · דברים כו, ג–י'),
      optionB: choice('רבי יהודה ורמב״ם · מורידו ב״ארמי אובד אבי״', 'כשהגיע ל״ארמי אובד אבי״ מוריד את הסל מעל כתפו ואוחזו בשפתותיו, והכהן מניח ידו תחתיו ומניפו. אחר כך קורא וגומר את כל הפרשה.', 'משנה ביכורים ג, ו (רבי יהודה) · רמב״ם הלכות ביכורים ג, יב'),
    },
  },
  {
    key: 'altarFirewoodSpecies', zone: 'azarah_altar', values: ['tanna_kamma_olive_vine', 'r_eliezer_seven_banned'],
    focusAmos: { pos: [17, 25, 16], target: [1, 14, 2], fov: 56 },
    en: {
      title: 'Permitted & Disqualified Firewood Species on the Outer Altar',
      optionA: choice('Tanna Kamma & Rambam · Only Olivewood & Grapevine Banned', 'Only olivewood and grapevine are disqualified from the Outer Altar pyres, favoring clean-burning fig, nut, and oil-pine logs.', 'Mishnah Tamid 2:3 · Bavli Tamid 29a–b (Tanna Kamma) · Rambam, Hilchos Issurei Mizbeach 7:3'),
      optionB: choice('R’ Eliezer · Five Additional Smokier Species Also Barred', 'R’ Eliezer also bars five additional species — oak, palm, carob, sycamore, and hackberry — for burning smokily or slowly.', 'Bavli Tamid 29b (R’ Eliezer) · Mishnah Tamid 2:3'),
    },
    he: {
      title: 'מיני עצי המערכה הכשרים והפסולים למזבח החיצון',
      optionA: choice('תנא קמא ורמב״ם · זית וגפן בלבד פסולים', 'עץ זית וגפן בלבד פסולים למערכות המזבח החיצון, ומעדיפים מורביות של תאנה, אגוז ועץ שמן.', 'משנה תמיד ב, ג · בבלי תמיד כט ע״א–ע״ב (תנא קמא) · רמב״ם הלכות איסורי מזבח ז, ג'),
      optionB: choice('רבי אליעזר · פוסל חמישה מיני עצים נוספים', 'רבי אליעזר פוסל גם חמישה מינים נוספים — אלון, דקל, חרוב, שקמה ומיש — מפני שהם מעלים עשן או בוערים לאט.', 'בבלי תמיד כט ע״ב (רבי אליעזר) · משנה תמיד ב, ג'),
    },
  },
  {
    key: 'ikkarShirahFocus', zone: 'avodah_rites', values: ['bapeh_vocal_primary', 'bichli_instrumental_primary'],
    focusAmos: { pos: [17, 12, -25], target: [35, 6, -13], fov: 50 },
    en: {
      title: 'Primary Essence of Levitical Song (Vocal vs. Instrumental)',
      optionA: choice('Chachamim & Rambam · Vocal Choir Primary (Ikkar Shirah BaPeh)', 'The essential Levitical song is vocal (Ikkar shirah bapeh), foregrounding the choir of at least twelve singing Levi’im on the Duchan.', 'Bavli Arachin 11a · Bavli Sukkah 50b–51a · Rambam, Hilchos Klei HaMikdash 3:3'),
      optionB: choice('R’ Yose b’R’ Yehudah · Instrumental Orchestra Primary (Ikkar Shirah BiChli)', 'The essential Levitical song is instrumental (Ikkar shirah bichli), foregrounding the harp, lyre, and cymbal orchestra on the Duchan.', 'Bavli Arachin 11a · Bavli Sukkah 50b–51a (R’ Yose b’R’ Yehudah)'),
    },
    he: {
      title: 'עיקר שירת הלויים על הדוכן (בפה מול בכלי)',
      optionA: choice('חכמים ורמב״ם · עיקר שירה בפה (מקהלת הלויים בראש)', 'עיקר שירת הלויים הוא בפה, ומקהלת שנים עשר לויים משוררים ומעלה עומדת בקדמת הדוכן.', 'בבלי ערכין יא ע״א · בבלי סוכה נ ע״ב–נא ע״א · רמב״ם הלכות כלי המקדש ג, ג'),
      optionB: choice('רבי יוסי ברבי יהודה · עיקר שירה בכלי (תזמורת הכלים בראש)', 'עיקר שירת הלויים הוא בכלי, ותזמורת הנבלים, הכינורות והצלצל עומדת בקדמת הדוכן.', 'בבלי ערכין יא ע״א · בבלי סוכה נ ע״ב–נא ע״א (רבי יוסי ברבי יהודה)'),
    },
  },
  {
    key: 'outerAltarFootprintStudy', zone: 'azarah_altar', values: ['standard_footprint', 'rav_yosef_alt_footprint'],
    focusAmos: { pos: [54, 48, 48], target: [0, 8, 0], fov: 58 },
    en: {
      title: 'Outer altar · Wood-pile and permitted expansion',
      optionA: choice('Standard Stone Footprint · 28×28 (Rishon) / 32×32 (Shlishi)', 'Shows the canonical stone Outer Altar footprints: 28 × 28 amos in Bayis Rishon and 32 × 32 amos in Bayis Shlishi.', 'Bavli Zevachim 61b–62a · Mishnah Middos 3:1 · Rambam, Hilchos Beis HaBechirah 2:5'),
      optionB: choice('20×20 Ma’arachah and Rav Yosef’s 60×60 limit', 'Overlays the 20 × 20 wood-pile area atop Shlomo’s 28 × 28 stone base in Bayis Rishon and Rav Yosef’s theoretical up-to-60 × 60 expansion outline in Bayis Shlishi.', 'Middos 3:1 · Zevachim 61b with Rashi · Rav Yosef on 62a · II Divrei HaYamim 4:1'),
    },
    he: {
      title: 'עיון במתאר שטח המזבח החיצון (20×20 ושיעור 60×60)',
      optionA: choice('מתאר המזבח המקובל · 28×28 (ראשון) ו־32×32 (שלישי)', 'מציג את מתאר בסיס מזבח האבנים המקובל: 28 על 28 אמות בבית ראשון ו־32 על 32 אמות בבית שלישי.', 'בבלי זבחים סא ע״ב–סב ע״א · משנה מדות ג, א · רמב״ם הלכות בית הבחירה ב, ה'),
      optionB: choice('מקום המערכה · 20×20 (דברי הימים) והרחבת 60×60 לרב יוסף', 'מציג את מקום המערכה של 20 על 20 אמות על בסיס אבן של 28 על 28 אמות בבית ראשון ואת גבול ההרחבה העיונית עד 60 על 60 אמות לדעת רב יוסף בבית שלישי.', 'מדות ג, א · רש״י לזבחים סא ע״ב · רב יוסף שם סב ע״א · דברי הימים ב ד, א'),
    },
  },
  {
    key: 'pesachDoorsClosing', zone: 'avodah_rites', values: ['abaye_miraculous_ninalu', 'rava_manual_noalin'],
    focusAmos: { pos: [55, 19, 9], target: [28, 19, 0], fov: 56 },
    en: {
      title: 'Closing the Azarah Doors for Each Korban Pesach Group',
      optionA: choice('Abaye · Miraculous Self-Closing Doors (Nin’alu)', 'Once the Azarah filled with each Korban Pesach group, the Azarah gates miraculously swung shut on their own (nin’alu).', 'Bavli Pesachim 64b (Abaye) · Mishnah Pesachim 5:5'),
      optionB: choice('Rava · The Doors Were Shut by Hand (No’alin)', 'Reading no’alin, Rava holds that the Azarah doors were shut by hand for each Korban Pesach group.', 'Bavli Pesachim 64b (Rava) · Mishnah Pesachim 5:5 · Rambam, Hilchos Korban Pesach 1:11'),
    },
    he: {
      title: 'נעילת דלתות העזרה לכל כת בקרבן פסח',
      optionA: choice('אביי · ״ננעלו״ — נסגרו מאליהן בנס', 'משנתמלאה העזרה בכל כת של קרבן פסח, נסגרו דלתות העזרה מאליהן דרך נס (״ננעלו״).', 'בבלי פסחים סד ע״ב (אביי) · משנה פסחים ה, ה'),
      optionB: choice('רבא · ״נועלין״ — הדלתות נסגרו בידי אדם', 'רבא גורס ״נועלין״ — את דלתות העזרה סגרו בידיים לכל כת.', 'בבלי פסחים סד ע״ב (רבא) · משנה פסחים ה, ה · רמב״ם הלכות קרבן פסח א, יא'),
    },
  },
  {
    key: 'yomKippurMatzlifArc', zone: 'avodah_rites', values: ['griz_uniform_whip', 'tiferes_high_then_seven'],
    focusAmos: { pos: [-116, 13.8, 3.2], target: [-123.5, 11.4, 0], fov: 54 },
    en: {
      title: 'Yom Kippur Devir Sprinkling Arc (K’Matzlif)',
      optionA: choice('Griz & Minchas Chinuch · Uniform Downward Whip Arc (All 8)', 'Reads k’matzlif (like one cracking a whip) as a uniform downward arc for all eight Yom Kippur Devir sprinklings.', 'Bavli Yoma 53b · Mishnah Yoma 5:3 · Chidushei HaGriz on Yoma 53b · Minchas Chinuch 185'),
      optionB: choice('Tiferes Yisrael · High Initial Flick & 7 Progressively Lower Sprays', 'Depicts a high initial upward flick followed by seven progressively lower sprays stepping along the Devir.', 'Mishnah Yoma 5:3 · Tiferes Yisrael (Yachin) on Yoma 5:3'),
    },
    he: {
      title: 'קשת ההזאות כמצליף בקודש הקודשים ביום הכיפורים',
      optionA: choice('חידושי הגרי״ז ומנחת חינוך · תנועת מצליף אחידה לכל השמונה', 'מפרשים ״כמצליף״ כתנועת הצלפה אחידה כלפי מטה לכל שמונה ההזאות בקודש הקודשים ביום הכיפורים.', 'בבלי יומא נג ע״ב · משנה יומא ה, ג · חידושי הגרי״ז על יומא נג ע״ב · מנחת חינוך מצווה קפה'),
      optionB: choice('תפארת ישראל · הזאה ראשונה גבוהה ואחריה שבע מדורגות', 'מתאר הזאה ראשונה גבוהה כלפי מעלה ואחריה שבע הזאות נמוכות ההולכות ומתקדמות במדורג.', 'משנה יומא ה, ג · תפארת ישראל (יכין) על יומא ה, ג'),
    },
  },
  {
    key: 'tamidMenorahInterleave', zone: 'avodah_rites', values: ['tiferes_five_pause_two', 'griz_tight_ketores_handoff'],
    focusAmos: { pos: [-90.5, 14.5, 4.5], target: [-97, 11.8, 3.2], fov: 56 },
    en: {
      title: 'Morning Hatavas HaNeiros Split & Ketores Interleaving',
      optionA: choice('Tiferes Yisrael · Clean 5 Lamps, Pause for Tamid Blood, Then 2', 'Morning cleaning of five Menorah lamps pauses for the Tamid blood-dashing before tending the final two lamps (Hatavas HaNeiros split).', 'Mishnah Tamid 3:9, 6:1–3 · Tiferes Yisrael on Tamid 3:9, 6:1 · Bavli Yoma 33a–b'),
      optionB: choice('Chidushei HaGriz · Tightly Interleaved Ketores Coal-Pan Handoff', 'Following Chidushei HaGriz, the final two lamps are tightly interleaved with the Ketores incense-coal handoff sequence inside the Heichal.', 'Chidushei HaGriz on Yoma 33a–b · Bavli Yoma 33a–b · Rambam, Hilchos Temidin 3:16–17'),
    },
    he: {
      title: 'שילוב הטבת חמש ושתי נרות המנורה עם הקטורת בשחר',
      optionA: choice('תפארת ישראל · הטבת חמש נרות, הפסקה לזריקת התמיד, ואז שתי נרות', 'הטבת חמש נרות בשחר מפסיקה לזריקת דם התמיד לפני הטבת שתי הנרות הנותרות.', 'משנה תמיד ג, ט; ו, א–ג · תפארת ישראל על תמיד ג, ט ופרק ו, א · בבלי יומא לג ע״א–ע״ב'),
      optionB: choice('חידושי הגרי״ז · שילוב הדוק עם הכנסת הגחלים והקטורת בהיכל', 'לפי חידושי הגרי״ז משתלבת הטבת שתי הנרות האחרונות ברצף הדוק עם הכנסת הגחלים והקטורת בהיכל.', 'חידושי הגרי״ז על יומא לג ע״א–ע״ב · בבלי יומא לג ע״א–ע״ב · רמב״ם הלכות תמידין ומוספין ג, טז–יז'),
    },
  },
  {
    key: 'maasehChoshevWeave', zone: 'sanctuary', values: ['rashi_lion_eagle', 'rambam_matched_faces'],
    focusAmos: { pos: [-122, 16, -1], target: [-113, 17, 0], fov: 67 },
    en: {
      title: 'Ma’aseh Choshev Tapestry Weave (Paroches & Yerios)',
      optionA: choice('Rashi, Gur Aryeh, Mizrachi & Sifsei Chachamim · Lion on One Face, Eagle on the Reverse', 'Woven in four matte yarns (techeiles, argaman, tola’as shani, shesh) without gold thread, bearing two contrasting figures on opposite faces (shnei partzufim) — lion on one side and eagle on the other — unlike ma’aseh rokem, needlework that shows the same figure on both sides (Rashi, Shmos 26:36 & Yoma 72b). On the 3D Paroches the east face shows a lion and the west face an eagle (the Yerios ceiling canopy renders as a single double-sided sheet).', 'Shmos 26:1, 31, 36 · Rashi on Shmos 26:1, 36 & Yoma 72b · Gur Aryeh, Mizrachi & Sifsei Chachamim'),
      optionB: choice('Rambam, Kesef Mishneh, Mishneh LaMelech & Malbim · Same Woven Figure on Both Faces', 'Rambam (naming no specific animal) holds that both ma’aseh rokem and ma’aseh choshev are woven on the loom (ba’arigah): rokem shows its figure on one side only, while choshev displays the same woven figure on both front and back faces (panim ve’achor — illustrated as “lion on one side and lion on the other” by Malbim citing Mishneh LaMelech, with keruvim where the verse specifies keruvim). On the 3D Paroches both faces display the model’s illustrative four-yarn lion weave.', 'Rambam, Hilchos Klei HaMikdash 8:15 · Kesef Mishneh & Mishneh LaMelech · Malbim on Shmos 26:1 · Yerushalmi Shekalim 8:2'),
    },
    he: {
      title: 'אריגת מעשה חושב (הפרוכת ויריעות המשכן)',
      optionA: choice('רש״י, גור אריה, מזרחי ושפתי חכמים · ארי מצד זה ונשר מצד זה', 'אריג בארבעה מינים ללא חוט זהב (תכלת, ארגמן, תולעת שני ושש משזר), ובו שתי צורות שונות משני עבריו (שני פרצופים) — ארי מצד אחד ונשר מצד השני — בשונה ממעשה רוקם שהוא מעשה מחט, שכצורתו מכאן כך צורתו מכאן (רש״י שמות כו, לו ויומא עב ע״ב). בפרוכת בתלת־ממד נראה ארי במזרח ונשר במערב (ויריעות התקרה מוצגות כיריעה דו־צדדית אחת).', 'שמות כו, א, לא ולו · רש״י על שמות כו, א, לו ויומא עב ע״ב · גור אריה, מזרחי ושפתי חכמים'),
      optionB: choice('רמב״ם, כסף משנה, משנה למלך ומלבי״ם · אותה צורה ארוגה משני הצדדים', 'הרמב״ם (בלי לפרש צורת בעל חי מסוימת) פוסק שגם מעשה רוקם וגם מעשה חושב נעשים באריגה: רוקם נראה מצד אחד בלבד, ואילו מעשה חושב מציג אותה צורה משני צדדין פנים ואחור (והמשנה למלך והמלבי״ם מדגימים ״ארי מכאן וארי מכאן״, וצורת כרובים במקום שפירש הכתוב כרובים). בפרוכת בתלת־ממד מציגים שני הצדדים אריג ארי תואם בארבעת המינים כדמות ההמחשה של הדגם.', 'רמב״ם הלכות כלי המקדש ח, טו · כסף משנה ומשנה למלך · מלבי״ם על שמות כו, א · ירושלמי שקלים ח, ב'),
    },
  },
]

registerShittos({
  SHITTAH_CONTROLS, SHITTAH_PRESETS, PRIMARY_SHITTAH_PRESETS, SHITTAH_ZONES,
  subShittahPresetsOf, resolveShittahValue, shittahChoice,
})
