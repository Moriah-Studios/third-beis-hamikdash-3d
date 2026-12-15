import type { Vec3 } from './dimensions'

export type ShittahPresetId = 'rambam_yechezkel' | 'rashi_middos' | 'tosefos_yom_tov' | 'gra_chazon_ish'

export interface ShittahOptions {
  menorahBranches: 'straight' | 'curved'
  keveshDirection: 'south' | 'east'
  ulamSteps: 10 | 12
  incenseAltar: 'shmos_1x1x2' | 'yechezkel_2x2x3'
  outerCourt: 'yechezkel_open' | 'soreg_chel'
  meilBells: 'rambam_72' | 'rashi_36'
  harHaBayisScale: 'amos_500' | 'kanim_500'
}

export const DEFAULT_SHITTAH: ShittahOptions = {
  menorahBranches: 'straight',
  keveshDirection: 'south',
  ulamSteps: 10,
  incenseAltar: 'shmos_1x1x2',
  outerCourt: 'yechezkel_open',
  meilBells: 'rambam_72',
  harHaBayisScale: 'amos_500',
}

interface PresetText {
  name: string
  summary: string
  citations: readonly string[]
}

export interface ShittahPreset {
  id: ShittahPresetId
  options: ShittahOptions
  en: PresetText
  he: PresetText
}

// Each preset is a study comparison. Its names identify starting points, not
// rulings by the named authors on all seven independent questions.
export const SHITTAH_PRESETS: readonly ShittahPreset[] = [
  {
    id: 'rambam_yechezkel',
    options: { ...DEFAULT_SHITTAH },
    en: {
      name: 'Rambam and Yechezkel',
      summary: 'The prophetic court with the Rambam’s straight branches and 72 bells. The ten steps follow the Greek reading.',
      citations: ['Yechezkel 40:47–49', 'Rambam, Commentary to Menachos 3:7', 'Rambam, Hilchos Klei HaMikdash 9:4'],
    },
    he: {
      name: 'הרמב״ם ויחזקאל',
      summary: 'חצר המקדש שבחזון יחזקאל, קני מנורה ישרים ושבעים ושניים פעמונים כדברי הרמב״ם. מניין המעלות על פי תרגום השבעים.',
      citations: ['יחזקאל מ, מז–מט', 'רמב״ם פירוש המשנה למנחות ג, ז', 'רמב״ם הלכות כלי המקדש ט, ד'],
    },
  },
  {
    id: 'rashi_middos',
    options: { ...DEFAULT_SHITTAH, ulamSteps: 12, outerCourt: 'soreg_chel', meilBells: 'rashi_36' },
    en: {
      name: 'Rashi and Middos',
      summary: 'Follow Rashi up twelve steps and compare the Soreg and Chel in Middos. The 36 bells follow Rabbi Dosa’s separate report.',
      citations: ['Rashi on Yechezkel 40:49', 'Mishnah Middos 2:3, 3:6', 'Zevachim 88b'],
    },
    he: {
      name: 'רש״י ומשנה מדות',
      summary: 'שתים עשרה מעלות כפירוש רש״י, וסורג וחיל כמתואר במשנה. מניין שלושים ושישה פעמונים מבוסס על עדות רבי דוסא.',
      citations: ['רש״י על יחזקאל מ, מט', 'משנה מדות ב, ג וכן ג, ו', 'בבלי זבחים פח ע״ב'],
    },
  },
  {
    id: 'tosefos_yom_tov',
    options: { ...DEFAULT_SHITTAH, ulamSteps: 12, incenseAltar: 'yechezkel_2x2x3', keveshDirection: 'east' },
    en: {
      name: 'Tosefos Yom Tov · Tzuras HaBayis',
      summary: 'Compare the vision with Middos. The eastern ascent and larger altar explore possible readings of the verses independently of the commentary.',
      citations: ['Tosefos Yom Tov on Shekalim 6:3, citing Tzuras HaBayis §12', 'Yechezkel 41:22, 43:17'],
    },
    he: {
      name: 'תוספות יום טוב (צורת הבית)',
      summary: 'השוואת החזון למשנת מדות. הכבש המזרחי והמזבח הגדול מוצגים כאפשרויות בקריאת הפסוקים ואין לייחסם לבעל תוספות יום טוב.',
      citations: ['תוספות יום טוב על שקלים ו, ג בשם צורת הבית סימן יב', 'יחזקאל מא, כב וכן מג, יז'],
    },
  },
  {
    id: 'gra_chazon_ish',
    options: { ...DEFAULT_SHITTAH, menorahBranches: 'curved', harHaBayisScale: 'kanim_500' },
    en: {
      name: 'Gra and Chazon Ish · study of measures',
      summary: 'Compare reeds with amos at the same metric conversion. The enlarged boundary and curved branches are independent illustrations, without attribution to either scholar.',
      citations: ['Gra on Yechezkel 43:11 · comparing the Temples', 'Chazon Ish, Orach Chaim 39 · measures', 'Yechezkel 40:5, 42:15–20', 'Maaseh Choshev, ch. 7'],
    },
    he: {
      name: 'הגר״א וחזון איש · עיון במידות',
      summary: 'השוואת קנים לאמות לפי אותו שיעור אמה. הרחבת הגבול וקני המנורה המעוגלים נועדו לעיון ואין לייחסם לגר״א או לחזון איש.',
      citations: ['הגר״א על יחזקאל מג, יא · היחס בין בתי המקדש', 'חזון איש אורח חיים סימן לט · שיעורים', 'יחזקאל מ, ה וכן מב, טו–כ', 'מעשה חושב פרק ז'],
    },
  },
]

interface ChoiceText {
  label: string
  description: string
  citation: string
}

interface ControlText {
  title: string
  optionA: ChoiceText
  optionB: ChoiceText
}

export type ShittahControl = {
  [K in keyof ShittahOptions]: {
    key: K
    values: readonly [ShittahOptions[K], ShittahOptions[K]]
    focusAmos: { pos: Vec3; target: Vec3; fov?: number }
    en: ControlText
    he: ControlText
  }
}[keyof ShittahOptions]

const choice = (label: string, description: string, citation: string): ChoiceText => ({ label, description, citation })

export const SHITTAH_CONTROLS: readonly ShittahControl[] = [
  {
    key: 'menorahBranches', values: ['straight', 'curved'],
    focusAmos: { pos: [-104.3, 11.4, 7.1], target: [-99, 10.8, 7.5], fov: 46 },
    en: {
      title: 'Menorah branches',
      optionA: choice('Straight', 'Three pairs rise diagonally to the height of the central lamp.', 'Rashi on Shmos 25:32 · Rambam, Commentary to Menachos 3:7'),
      optionB: choice('Curved', 'Each pair forms an arc on either side of the shaft.', 'Maaseh Choshev, ch. 7 · Ibn Ezra, short commentary on Shmos 25:38'),
    },
    he: {
      title: 'קני המנורה',
      optionA: choice('ישרים', 'שלושה זוגות קנים עולים באלכסון עד גובה הנר האמצעי.', 'רש״י על שמות כה, לב · רמב״ם פירוש המשנה למנחות ג, ז'),
      optionB: choice('מעוגלים', 'כל זוג קנים יוצר קשת משני צדי הקנה האמצעי.', 'מעשה חושב פרק ז · אבן עזרא בפירוש הקצר לשמות כה, לח'),
    },
  },
  {
    key: 'keveshDirection', values: ['south', 'east'],
    focusAmos: { pos: [47, 48, 47], target: [11, 8, 11], fov: 60 },
    en: {
      title: 'Altar ramp',
      optionA: choice('South', 'Ascend from the south and turn right to face east.', 'Mishnah Middos 3:3 · Zevachim 62b · Rashi on Yechezkel 43:17'),
      optionB: choice('East', 'A literal illustration of the eastward ascent in the verse. The Sages read east as the direction of the turn.', 'Yechezkel 43:17 · Zevachim 62b'),
    },
    he: {
      title: 'כיוון כבש המזבח',
      optionA: choice('דרום', 'עולים מדרום ופונים לימין, למזרח.', 'משנה מדות ג, ג · בבלי זבחים סב ע״ב · רש״י על יחזקאל מג, יז'),
      optionB: choice('מזרח', 'המחשת לשון הפסוק ״ומעלֹתהו פנות קדים״. חז״ל פירשו שמדובר בכיוון הפנייה בראש הכבש.', 'יחזקאל מג, יז · בבלי זבחים סב ע״ב'),
    },
  },
  {
    key: 'ulamSteps', values: [10, 12],
    focusAmos: { pos: [-26, 14, -12], target: [-45, 8, 0], fov: 55 },
    en: {
      title: 'Steps to the Ulam',
      optionA: choice('10 steps', 'The Greek version counts ten. The Hebrew verse gives no number.', 'Septuagint, Ezekiel 40:49 · Yechezkel 40:49'),
      optionB: choice('12 steps', 'Rashi counts twelve, as in the earlier Temple.', 'Rashi on Yechezkel 40:49 · Mishnah Middos 3:6'),
    },
    he: {
      title: 'מעלות האולם',
      optionA: choice('עשר מעלות', 'בתרגום השבעים נמנו עשר מעלות. בנוסח המסורה לא נזכר מניינן.', 'תרגום השבעים ליחזקאל מ, מט · יחזקאל מ, מט'),
      optionB: choice('שתים עשרה מעלות', 'רש״י מונה שתים עשרה מעלות, כמתואר במשנה לגבי בית שני.', 'רש״י על יחזקאל מ, מט · משנה מדות ג, ו'),
    },
  },
  {
    key: 'incenseAltar', values: ['shmos_1x1x2', 'yechezkel_2x2x3'],
    focusAmos: { pos: [-99.6, 12.1, -3.5], target: [-95, 10.6, 0], fov: 46 },
    en: {
      title: 'Incense altar',
      optionA: choice('1 × 1 × 2 amos', 'A square of acacia clad in gold, two amos high.', 'Shmos 30:1–5 · Rambam, Hilchos Beis HaBechirah 3:17'),
      optionB: choice('2 × 2 × 3 amos', 'Yechezkel measures a wooden altar two amos long and three high. The square plan and identification are inferred.', 'Yechezkel 41:22 · Berachos 55a'),
    },
    he: {
      title: 'מזבח הקטורת',
      optionA: choice('1 × 1 × 2 אמות', 'מזבח ריבועי מעצי שיטים בציפוי זהב, גובהו שתי אמות.', 'שמות ל, א–ה · רמב״ם הלכות בית הבחירה ג, יז'),
      optionB: choice('2 × 2 × 3 אמות', 'יחזקאל מתאר מזבח עץ שאורכו שתי אמות וגובהו שלוש. צורת הריבוע וזיהויו עם מזבח הקטורת הם השערות.', 'יחזקאל מא, כב · בבלי ברכות נה ע״א'),
    },
  },
  {
    key: 'outerCourt', values: ['yechezkel_open', 'soreg_chel'],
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
    // The legacy value rashi_36 selects the count reported by Rabbi Dosa.
    key: 'meilBells', values: ['rambam_72', 'rashi_36'],
    focusAmos: { pos: [-94.6, 10.1, 2.4], target: [-93.6, 10, 0], fov: 37 },
    en: {
      title: 'Bells on the Me’il',
      optionA: choice('72 bells', 'Thirty-six bells hang on each side, alternating with pomegranates.', 'Rambam, Hilchos Klei HaMikdash 9:3–4 · Zevachim 88b'),
      optionB: choice('36 bells', 'Rabbi Dosa reports eighteen on each side in the name of Rabbi Yehudah.', 'Zevachim 88b · Shmos 39:25–26'),
    },
    he: {
      title: 'פעמוני המעיל',
      optionA: choice('שבעים ושניים', 'שלושים ושישה פעמונים מכל צד, פעמון ורימון לסירוגין.', 'רמב״ם הלכות כלי המקדש ט, ג–ד · בבלי זבחים פח ע״ב'),
      optionB: choice('שלושים ושישה', 'רבי דוסא בשם רבי יהודה מונה שמונה עשר פעמונים מכל צד.', 'בבלי זבחים פח ע״ב · שמות לט, כה–כו'),
    },
  },
  {
    key: 'harHaBayisScale', values: ['amos_500', 'kanim_500'],
    focusAmos: { pos: [1780, 2830, 810], target: [0, 18, 0], fov: 72 },
    en: {
      title: 'Boundary of Har HaBayis',
      optionA: choice('500 amos', 'The square in Middos measures 240 m on a side at the model scale.', 'Mishnah Middos 2:1 · Rambam, Hilchos Beis HaBechirah 5:1'),
      optionB: choice('500 reeds', 'Reading each reed as six amos gives a boundary of 3,000 amos or 1,440 m per side.', 'Yechezkel 40:5, 42:15–20 · Malbim on Yechezkel 45:2'),
    },
    he: {
      title: 'גבולות הר הבית',
      optionA: choice('חמש מאות אמות', 'לפי המשנה הר הבית ריבועי ואורך כל צלע לפי קנה המידה שבדגם הוא 240 מ׳.', 'משנה מדות ב, א · רמב״ם הלכות בית הבחירה ה, א'),
      optionB: choice('חמש מאות קנים', 'אם בכל קנה שש אמות, אורך כל צלע הוא 3,000 אמות, שהן 1,440 מ׳.', 'יחזקאל מ, ה וכן מב, טו–כ · מלבי״ם על יחזקאל מה, ב'),
    },
  },
]
