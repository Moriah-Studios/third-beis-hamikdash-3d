/**
 * Four-era comparison data: Mishkan, Bayis Rishon, Bayis Sheni, Bayis Shlishi.
 *
 * Coordinates follow `data/dimensions.ts`: amos, +X east, -Z north, +Y up, Even HaShtiyah at x = -124.
 * Every `he` string is pure Hebrew. Numbers are digits, units are Hebrew words (אמה, מ׳), and every
 * chapter or verse reference is written in Hebrew numerals (see `gem`).
 *
 * Where the sources give no measurement, the cell says so. `ERA_LAYOUT` lists the values that the
 * builder and the camera poses share, so the two cannot drift apart.
 */

export type TempleEraId = 'mishkan' | 'bayis_rishon' | 'bayis_sheni' | 'bayis_shlishi'

export interface EraCitation {
  work: string
  ref: string
  note: string
}

export interface EraCamera {
  pos: readonly [number, number, number]
  target: readonly [number, number, number]
  fov?: number
}

export interface EraHighlight {
  id: string
  en: { label: string; detail: string; citation: string }
  he: { label: string; detail: string; citation: string }
  cameraAmos: EraCamera
}

export interface EraText {
  name: string
  subtitle: string
  period: string
  footprint: string
  sanctuarySize: string
  altarSize: string
  laver: string
  aronStatus: string
  courtyardLayout: string
  summary: string
  citations: readonly EraCitation[]
}

export interface TempleEraSpec {
  id: TempleEraId
  en: EraText
  he: EraText
  overviewCameraAmos: EraCamera
  highlights: readonly EraHighlight[]
}

// ---------------------------------------------------------------------------
// Hebrew numerals, so that no Latin digit appears inside a reference
// ---------------------------------------------------------------------------

const ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט']
const TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ']
const HUNDREDS = ['', 'ק', 'ר', 'ש', 'ת']

/** 1..499 as a Hebrew numeral with geresh or gershayim. 15 and 16 avoid the divine names. */
function gem(n: number): string {
  let rest = n
  let letters = HUNDREDS[Math.floor(rest / 100)] ?? ''
  rest %= 100
  if (rest === 15) letters += 'טו'
  else if (rest === 16) letters += 'טז'
  else {
    letters += TENS[Math.floor(rest / 10)] ?? ''
    letters += ONES[rest % 10] ?? ''
  }
  return letters.length === 1 ? `${letters}׳` : `${letters.slice(0, -1)}״${letters.slice(-1)}`
}

/** Chapter and verse range: `hv(26, 1, 37)` is כ״ו:א׳–ל״ז. */
const hv = (chapter: number, from: number, to?: number): string =>
  `${gem(chapter)}:${gem(from)}${to === undefined ? '' : `–${gem(to)}`}`
/** Mishnah reference: `mm(2, 5)` is פרק ב׳ משנה ה׳. */
const mm = (chapter: number, mishnah: number): string => `פרק ${gem(chapter)} משנה ${gem(mishnah)}`
/** Gemara page: `daf(21, 'b')` is כ״א ע״ב. */
const daf = (page: number, side: 'a' | 'b'): string => `${gem(page)} ${side === 'a' ? 'ע״א' : 'ע״ב'}`

// ---------------------------------------------------------------------------
// Shared layout. One table feeds both the 3D builder and the camera poses.
// ---------------------------------------------------------------------------

export const ERA_LAYOUT = {
  /** Even HaShtiyah and the Aron stand at the same place in every era. */
  sacredPoint: [-124, 0, 0],
  mishkan: {
    courtyard: { x0: -139, x1: -39, z0: -25, z1: 25 },
    tent: { x0: -129, x1: -99, halfWidth: 5, height: 10 },
    parochesX: -119,
    aron: [-124, 0, 0],
    altar: [-59, 0, 0],
    kiyor: [-80, 0, 0],
  },
  bayis_rishon: {
    innerCourt: { x0: -162, x1: 25, z0: -67.5, z1: 67.5 },
    outerCourt: { x0: -205, x1: 85, z0: -105, z1: 105 },
    house: { x0: -140, x1: -68, halfWidth: 16, height: 30 },
    altar: [-13, 0, 0],
    sea: [-38, 0, 46],
    pillarX: -55.5,
  },
  bayis_sheni: {
    levels: { chel: 0, nashim: 6, yisrael: 13.5, kohanim: 16, ulam: 22 },
    azarah: { x0: -162, x1: 25, halfWidth: 67.5 },
    nashim: { x0: 28, x1: 163, halfWidth: 67.5 },
    altar: [-13, 16, 0],
    kiyor: [-34.5, 16, 7],
    heichalEast: -51,
    soreg: { x0: -175, x1: 176, halfWidth: 80.5 },
  },
  bayis_shlishi: {
    azarahLevel: 4,
    altar: [0, 4, 0],
    houseEast: -50,
  },
} as const

// ---------------------------------------------------------------------------
// The four eras
// ---------------------------------------------------------------------------

const MISHKAN: TempleEraSpec = {
  id: 'mishkan',
  en: {
    name: 'Mishkan',
    subtitle: 'The Tabernacle in the Wilderness',
    period: 'Erected on 1 Nissan 2449; it served in the Wilderness, Gilgal, Shiloh, Nov and Givon until the First Temple',
    footprint: 'Courtyard 100 × 50 amos (48 × 24 m), closed by 5-amah linen hangings on 60 pillars. The Tent stands in its western half.',
    sanctuarySize: 'Ohel Moed 30 × 10 × 10 amos (14.4 × 4.8 × 4.8 m): Kodesh 20 × 10 and Kodesh HaKodashim 10 × 10. 48 gold-plated boards stand in 96 silver sockets under four coverings.',
    altarSize: 'Mizbeach HaNechoshes 5 × 5 × 3 amos (2.4 × 2.4 × 1.44 m): bronze-clad acacia, four horns, a bronze Machbar lattice and an earth ramp.',
    laver: 'A copper Kiyor with its Kano between the altar and the Tent. The Torah gives no size (Shemos 30:18).',
    aronStatus: 'The Aron with its Kapores and two hammered-gold Cheruvim stands in the Kodesh HaKodashim behind the Paroches.',
    courtyardLayout: 'One open courtyard. The east gate is a 20-amah Masach; the altar and Kiyor stand between the gate and the Tent.',
    summary: 'A portable sanctuary of boards, curtains and hangings. Every part is carried by the Levites. Gold-plated acacia forms the frame beneath layers of cloth and skins.',
    citations: [
      { work: 'Shemos', ref: '26:1–37', note: 'Yeri’os, Izim, skin coverings, boards, sockets, bars, Paroches and Masach' },
      { work: 'Shemos', ref: '27:1–19', note: 'Altar of 5 × 5 × 3 amos; courtyard 100 × 50 amos with hangings 5 amos high' },
      { work: 'Shemos', ref: '25:10–40, 30:1–10', note: 'Aron, Kapores, Shulchan, Menorah and golden altar' },
      { work: 'Shemos', ref: '30:17–21, 38:8', note: 'Kiyor and Kano of copper from the mirrors of the women' },
      { work: 'Shabbos', ref: '98a–b', note: 'The middle bar runs the length of the boards; five bars in each wall' },
    ],
  },
  he: {
    name: 'המשכן',
    subtitle: 'משכן עדות במדבר',
    period: 'הוקם בא׳ בניסן בשנת 2449; שימש במדבר, בגלגל, בשילה, בנוב ובגבעון עד בניין בית ראשון',
    footprint: 'חצר 100 על 50 אמה (48 על 24 מ׳), מוקפת קלעי שש בגובה 5 אמות על 60 עמודים. האוהל עומד בחציה המערבי.',
    sanctuarySize: 'אוהל מועד 30 על 10 על 10 אמות (14.4 על 4.8 על 4.8 מ׳): קודש 20 על 10 וקודש הקדשים 10 על 10. 48 קרשי עצי שטים מצופים זהב עומדים ב־96 אדני כסף, ומעליהם ארבעה כיסויים.',
    altarSize: 'מזבח הנחושת 5 על 5 על 3 אמות (2.4 על 2.4 על 1.44 מ׳): עצי שטים מצופים נחושת, ארבע קרנות, מכבר רשת נחושת וכבש עפר.',
    laver: 'כיור נחושת וכנו בין המזבח לאוהל. התורה אינה מפרטת מידות (שמות ל׳:י״ח).',
    aronStatus: 'ארון העדות, הכפורת ושני כרובי זהב מקשה עומדים בקודש הקדשים מאחורי הפרוכת.',
    courtyardLayout: 'חצר אחת פתוחה. שער החצר במזרח הוא מסך של 20 אמה; המזבח והכיור עומדים בין השער לאוהל.',
    summary: 'מקדש נייד של קרשים, יריעות וקלעים שהלוויים נושאים. עצי שיטים מצופים זהב נושאים את שכבות האריג והעורות.',
    citations: [
      { work: 'שמות', ref: hv(26, 1, 37), note: 'יריעות, עזים, מכסי עורות, קרשים, אדנים, בריחים, פרוכת ומסך' },
      { work: 'שמות', ref: hv(27, 1, 19), note: 'מזבח 5 על 5 על 3 אמות; חצר 100 על 50 אמה וקלעים בגובה 5 אמות' },
      { work: 'שמות', ref: `${hv(25, 10, 40)}, ${hv(30, 1, 10)}`, note: 'ארון, כפורת, שולחן, מנורה ומזבח הזהב' },
      { work: 'שמות', ref: `${hv(30, 17, 21)}, ${hv(38, 8)}`, note: 'כיור וכנו מנחושת, ממראות הצובאות' },
      { work: 'שבת', ref: daf(98, 'a') + '–' + daf(98, 'b'), note: 'הבריח התיכון עובר בכל הקרשים; חמישה בריחים בכל כותל' },
    ],
  },
  overviewCameraAmos: { pos: [-12, 38, 66], target: [-92, 2, 0], fov: 52 },
  highlights: [
    {
      id: 'mishkan-courtyard',
      en: {
        label: 'Courtyard and hangings',
        detail: 'Sixty pillars in bronze sockets carry 5-amah linen hangings round a courtyard of 100 × 50 amos. Silver hooks hold the hangings, and slanted cords run to bronze pegs.',
        citation: 'Shemos 27:9–19',
      },
      he: {
        label: 'החצר והקלעים',
        detail: 'שישים עמודים באדני נחושת נושאים קלעי שש בגובה 5 אמות סביב חצר של 100 על 50 אמה. ווי הכסף אוחזים את הקלעים, ומיתרים משופעים נמשכים אל יתדות הנחושת.',
        citation: `שמות ${hv(27, 9, 19)}`,
      },
      cameraAmos: { pos: [-10, 16, 48], target: [-95, 3, 0], fov: 55 },
    },
    {
      id: 'mishkan-boards',
      en: {
        label: 'Boards, sockets and bars',
        detail: '48 gold-plated boards, each 10 amos high and 1.5 wide, stand in 96 silver sockets. Gold-plated acacia bars pass through golden rings, and the middle bar runs the whole length.',
        citation: 'Shemos 26:15–30 • Shabbos 98b',
      },
      he: {
        label: 'הקרשים, האדנים והבריחים',
        detail: '48 קרשים מצופי זהב, כל אחד בגובה 10 אמות וברוחב אמה וחצי, עומדים ב־96 אדני כסף. בריחי שיטים מצופים זהב עוברים בטבעות הזהב, והבריח התיכון עובר לכל האורך.',
        citation: `שמות ${hv(26, 15, 30)} • שבת ${daf(98, 'b')}`,
      },
      cameraAmos: { pos: [-100, 7, 20], target: [-112, 4.5, 6], fov: 55 },
    },
    {
      id: 'mishkan-coverings',
      en: {
        label: 'The four coverings',
        detail: 'From the inside outwards: the woven Yeri’os with Cheruvim, the goat-hair Izim, the red ram skins and the Tachash skins. The rear is drawn back in steps so that every layer shows.',
        citation: 'Shemos 26:1–14',
      },
      he: {
        label: 'ארבעת הכיסויים',
        detail: 'מבפנים החוצה: יריעות התכלת והארגמן עם הכרובים, יריעות העזים, עורות אילים מאדמים ועורות תחשים. בצד המערבי הכיסויים מוסטים במדרגות כדי שכל שכבה תיראה.',
        citation: `שמות ${hv(26, 1, 14)}`,
      },
      cameraAmos: { pos: [-150, 18, 14], target: [-131.6, 6.5, 1], fov: 55 },
    },
    {
      id: 'mishkan-kodesh',
      en: {
        label: 'Through the Masach',
        detail: 'The Masach is drawn aside on five pillars. Inside stand the Menorah on the south, the Shulchan on the north and the golden altar before the Paroches.',
        citation: 'Shemos 26:36–37, 25:23–40, 30:1–10',
      },
      he: {
        label: 'דרך המסך',
        detail: 'המסך מוסט על חמשת העמודים. בפנים עומדות המנורה בדרום, השולחן בצפון ומזבח הזהב לפני הפרוכת.',
        citation: `שמות ${hv(26, 36, 37)}, ${hv(25, 23, 40)}, ${hv(30, 1, 10)}`,
      },
      cameraAmos: { pos: [-92, 5, 1.6], target: [-112, 3.5, 1.0], fov: 58 },
    },
    {
      id: 'mishkan-aron',
      en: {
        label: 'Aron and Cheruvim',
        detail: 'Behind the Paroches stands the Aron of 2.5 × 1.5 × 1.5 amos. The Kapores lies on it, and two golden Cheruvim face each other above it.',
        citation: 'Shemos 25:10–22, 26:31–33',
      },
      he: {
        label: 'הארון והכרובים',
        detail: 'מאחורי הפרוכת עומד הארון, אורכו אמתיים וחצי ורחבו וגובהו אמה וחצי. הכפורת מונחת עליו, ושני כרובי זהב עומדים מעליו ופניהם איש אל אחיו.',
        citation: `שמות ${hv(25, 10, 22)}, ${hv(26, 31, 33)}`,
      },
      cameraAmos: { pos: [-110, 5, 0.4], target: [-124, 2.6, 0], fov: 55 },
    },
    {
      id: 'mishkan-altar-kiyor',
      en: {
        label: 'Altar and Kiyor',
        detail: 'The bronze altar of 5 × 5 × 3 amos has four horns and a lattice below its ledge. An earth ramp rises on the south. The copper Kiyor stands between the altar and the Tent.',
        citation: 'Shemos 27:1–8, 30:18–21 • Zevachim 62a',
      },
      he: {
        label: 'המזבח והכיור',
        detail: 'מזבח הנחושת, 5 על 5 על 3 אמות, יש לו ארבע קרנות ורשת מתחת לכרכוב. כבש עפר עולה בדרום. כיור הנחושת עומד בין המזבח לאוהל.',
        citation: `שמות ${hv(27, 1, 8)}, ${hv(30, 18, 21)} • זבחים ${daf(62, 'a')}`,
      },
      cameraAmos: { pos: [-44, 7, 16], target: [-66, 2.5, -1], fov: 55 },
    },
  ],
}

const RISHON: TempleEraSpec = {
  id: 'bayis_rishon',
  en: {
    name: 'Bayis Rishon',
    subtitle: 'King Solomon’s First Beis HaMikdash',
    period: 'Begun in 2928; it stood 410 years until the 9th of Av 3338 (Yoma 9a)',
    footprint: 'The Tanach gives no size for the courts. It names an inner court of three rows of hewn stone and a row of cedar beams, and a great court around it. The model borrows the later 187 × 135 amos plan only for scale.',
    sanctuarySize: 'House 60 × 20 × 30 amos (28.8 × 9.6 × 14.4 m): Heichal 40, Devir 20 × 20 × 20. The Ulam is 20 wide and 10 deep.',
    altarSize: 'Bronze altar 20 × 20 × 10 amos (9.6 × 9.6 × 4.8 m), made for the king’s great offerings.',
    laver: 'The Yam Shel Shlomo, 10 amos across and 5 high, rests on 12 bronze oxen; ten wheeled Mechonos with basins stand beside it.',
    aronStatus: 'The Aron stands under the wings of two Cheruvim of olive wood, each 10 amos high, that Solomon made.',
    courtyardLayout: 'Inner and great courts walled in dressed stone and cedar beams. Five Mechonos stand on the right of the House and five on the left; the Yam is south-east.',
    summary: 'A house of stone, cedar and gold with Yachin and Boaz before the Ulam. Ten Menoros and ten Shulchanos fill the Heichal, and three storeys of Yatzi’a wrap the sides and rear.',
    citations: [
      { work: 'I Melachim', ref: '6:1–38', note: 'House 60 × 20 × 30, Ulam, Yatzi’a of 5, 6 and 7 amos, Devir 20 × 20 × 20, Cheruvim' },
      { work: 'I Melachim', ref: '7:15–51', note: 'Yachin and Boaz, the Yam, ten Mechonos, ten Menoros and ten Shulchanos' },
      { work: 'II Divrei HaYamim', ref: '3:1–4:22', note: 'Parallel account; the bronze altar of 20 × 20 × 10 amos' },
      { work: 'Yirmiyahu', ref: '52:20–23', note: 'The pillars are 18 amos high and 12 amos round' },
      { work: 'Eruvin', ref: '14a', note: 'The capacity of the Yam in the two accounts' },
    ],
  },
  he: {
    name: 'בית ראשון',
    subtitle: 'בית המקדש של שלמה המלך',
    period: 'החל בשנת 2928; עמד 410 שנה עד ט׳ באב 3338 (יומא ט׳ ע״א)',
    footprint: 'המקרא אינו נותן מידות לחצרות. הוא מזכיר חצר פנימית של שלושה טורי גזית וטור כרתות ארזים, וחצר גדולה סביב. הדגם משתמש בתכנית 187 על 135 אמה של בית שני רק לקנה מידה.',
    sanctuarySize: 'הבית 60 על 20 על 30 אמה (28.8 על 9.6 על 14.4 מ׳): ההיכל 40 והדביר 20 על 20 על 20. האולם רחבו 20 ואורכו 10.',
    altarSize: 'מזבח הנחושת 20 על 20 על 10 אמות (9.6 על 9.6 על 4.8 מ׳), שנעשה לקרבנות הגדולים של המלך.',
    laver: 'ים שלמה, רחבו 10 אמות וגובהו 5, עומד על 12 בקר נחושת; לצדו עשר מכונות על גלגלים ועליהן כיורות.',
    aronStatus: 'הארון עומד תחת כנפי שני כרובי עץ שמן שעשה שלמה, גובה כל אחד 10 אמות.',
    courtyardLayout: 'חצר פנימית וחצר גדולה מוקפות חומה של גזית וכרתות ארזים. חמש מכונות מימין לבית וחמש משמאלו; הים בדרום־מזרח.',
    summary: 'בית של אבן, ארז וזהב ולפניו יכין ובעז. עשר מנורות ועשרה שולחנות ממלאים את ההיכל, ושלוש קומות של יציע מקיפות את הצדדים ואת האחור.',
    citations: [
      { work: 'מלכים א', ref: hv(6, 1, 38), note: 'הבית 60 על 20 על 30, אולם, יציע של 5, 6 ו־7 אמות, דביר 20 על 20 על 20, כרובים' },
      { work: 'מלכים א', ref: hv(7, 15, 51), note: 'יכין ובעז, הים, עשר מכונות, עשר מנורות ועשרה שולחנות' },
      { work: 'דברי הימים ב', ref: `${hv(3, 1)}–${hv(4, 22)}`, note: 'סיפור מקביל; מזבח הנחושת 20 על 20 על 10 אמות' },
      { work: 'ירמיהו', ref: hv(52, 20, 23), note: 'גובה העמודים 18 אמה והיקפם 12 אמה' },
      { work: 'עירובין', ref: daf(14, 'a'), note: 'קיבול הים בשני הסיפורים' },
    ],
  },
  overviewCameraAmos: { pos: [70, 90, 140], target: [-95, 33, 0], fov: 52 },
  highlights: [
    {
      id: 'rishon-yachin-boaz',
      en: {
        label: 'Yachin and Boaz',
        detail: 'Two bronze pillars, 18 amos high and 12 round, stand before the Ulam. Each carries a 5-amah capital with lily work, network and rows of pomegranates.',
        citation: 'I Melachim 7:15–22 • Yirmiyahu 52:21',
      },
      he: {
        label: 'יכין ובעז',
        detail: 'שני עמודי נחושת, גובה כל אחד 18 אמה והיקפו 12, עומדים לפני האולם. על כל עמוד כותרת של 5 אמות, מעשה שושן, שבכה וטורי רמונים.',
        citation: `מלכים א ${hv(7, 15, 22)} • ירמיהו ${hv(52, 21)}`,
      },
      cameraAmos: { pos: [-20, 16, 38], target: [-55, 14, 0], fov: 55 },
    },
    {
      id: 'rishon-yam',
      en: {
        label: 'Yam Shel Shlomo',
        detail: 'The molten sea, 10 amos across and 5 high, rests on twelve oxen in four groups of three that face north, west, south and east. Their hindquarters face inward.',
        citation: 'I Melachim 7:23–26 • II Divrei HaYamim 4:2–5',
      },
      he: {
        label: 'ים שלמה',
        detail: 'הים המוצק, רחבו 10 אמות וגובהו 5, עומד על שנים עשר בקר בארבע חבורות של שלושה הפונים צפונה, מערבה, דרומה ומזרחה. אחוריהם פנימה.',
        citation: `מלכים א ${hv(7, 23, 26)} • דברי הימים ב ${hv(4, 2, 5)}`,
      },
      cameraAmos: { pos: [-10, 11, 66], target: [-38, 5, 46], fov: 55 },
    },
    {
      id: 'rishon-altar',
      en: {
        label: 'The bronze altar',
        detail: 'The altar of 20 × 20 × 10 amos stands in the inner court, with a fire on top and smoke rising straight up. A long ramp rises from the south.',
        citation: 'II Divrei HaYamim 4:1 • I Melachim 8:64',
      },
      he: {
        label: 'מזבח הנחושת',
        detail: 'המזבח, 20 על 20 על 10 אמות, עומד בחצר הפנימית, ועליו אש ועשן העולה ישר. כבש ארוך עולה מן הדרום.',
        citation: `דברי הימים ב ${hv(4, 1)} • מלכים א ${hv(8, 64)}`,
      },
      cameraAmos: { pos: [18, 18, 28], target: [-13, 6, 2], fov: 55 },
    },
    {
      id: 'rishon-mechonos',
      en: {
        label: 'The ten Mechonos',
        detail: 'Ten stands of 4 × 4 × 3 amos, with bronze wheels and paneled sides, each carry a basin of 40 bath. Five stand on the right of the House and five on the left.',
        citation: 'I Melachim 7:27–39 • II Divrei HaYamim 4:6',
      },
      he: {
        label: 'עשר המכונות',
        detail: 'עשר מכונות של 4 על 4 על 3 אמות, עם אופני נחושת ומסגרות מלוחות, נושאות כל אחת כיור של 40 בת. חמש מימין לבית וחמש משמאלו.',
        citation: `מלכים א ${hv(7, 27, 39)} • דברי הימים ב ${hv(4, 6)}`,
      },
      cameraAmos: { pos: [-22, 9, 44], target: [-70, 3, 28], fov: 55 },
    },
    {
      id: 'rishon-heichal',
      en: {
        label: 'Ten Menoros and ten Shulchanos',
        detail: 'The model shows five of each vessel along each wall. Menachos places the Menoros to the south and the Shulchanos to the north.',
        citation: 'I Melachim 7:48–49 • II Divrei HaYamim 4:7–8 • Menachos 98b',
      },
      he: {
        label: 'עשר מנורות ועשרה שולחנות',
        detail: 'בדגם חמישה מכל מין לאורך כל קיר. לפי הגמרא במנחות כל המנורות בדרום וכל השולחנות בצפון.',
        citation: `מלכים א ${hv(7, 48, 49)} • דברי הימים ב ${hv(4, 7, 8)} • מנחות ${daf(98, 'b')}`,
      },
      cameraAmos: { pos: [-64, 9, 2.5], target: [-100, 8, 6], fov: 58 },
    },
    {
      id: 'rishon-cheruvim',
      en: {
        label: 'Solomon’s Cheruvim',
        detail: 'Two olive-wood Cheruvim, each 10 amos high and gold-plated, span the 20 amos of the Devir. Their outer wings touch the walls, and their inner wings meet in the middle above the Aron.',
        citation: 'I Melachim 6:23–28, 8:6–7',
      },
      he: {
        label: 'כרובי שלמה',
        detail: 'שני כרובי עץ שמן מצופי זהב, גובה כל אחד 10 אמות, ממלאים את 20 אמות הדביר. כנפיהם החיצוניות נוגעות בקירות והפנימיות נפגשות באמצע מעל הארון.',
        citation: `מלכים א ${hv(6, 23, 28)}, ${hv(8, 6, 7)}`,
      },
      cameraAmos: { pos: [-117, 8, 0], target: [-127, 6, 0], fov: 60 },
    },
    {
      id: 'rishon-yatzia',
      en: {
        label: 'The Yatzi’a chambers',
        detail: 'Three storeys of side chambers, each 5 amos high and 5, 6 and 7 amos wide, rest on ledges of the wall. High windows light the Heichal above them.',
        citation: 'I Melachim 6:4–10',
      },
      he: {
        label: 'חדרי היציע',
        detail: 'שלוש קומות של חדרי צלעות, גובה כל אחת 5 אמות ורחבן 5, 6 ו־7 אמות, נשענות על מגרעות הקיר. חלונות שקופים גבוהים מאירים את ההיכל מעליהן.',
        citation: `מלכים א ${hv(6, 4, 10)}`,
      },
      cameraAmos: { pos: [-80, 18, -50], target: [-100, 8, -21], fov: 55 },
    },
  ],
}

const SHENI: TempleEraSpec = {
  id: 'bayis_sheni',
  en: {
    name: 'Bayis Sheni',
    subtitle: 'Herod’s Second Beis HaMikdash',
    period: 'Dedicated in 3408; it stood 420 years until 3828 (Yoma 9a)',
    footprint: 'Har HaBayis 500 × 500 amos (240 × 240 m). The Azarah is 187 × 135 amos and the Ezras Nashim 135 × 135; a Soreg and a 10-amah Chel surround them.',
    sanctuarySize: 'Heichal 100 amos wide in front, 70 behind and 100 high (48 × 33.6 × 48 m): broad in front and narrow behind, like a lion. Interior Heichal 40 × 20 × 40 amos; Kodesh HaKodashim 20 × 20.',
    altarSize: 'Mizbeach HaOlah 32 × 32 amos at the base (15.4 m), rising about 10 amos, with a 24 × 24 amah pile. Its Kevesh on the south is 32 × 16 amos.',
    laver: 'A Kiyor with twelve spigots, made by Ben Katin, stands between the Ulam and the altar a little to the south, with a Muchni to lower it into water.',
    aronStatus: 'There is no Aron. Only the Even HaShtiyah stands in the Kodesh HaKodashim, three finger-breadths above the floor.',
    courtyardLayout: 'The Soreg, ten handbreadths high, then the 10-amah Chel with twelve steps, then Ezras Nashim with fifteen curved steps to the Nikanor gate and the Azarah.',
    summary: 'The Temple of the Mishnah. A series of rising courts leads from the Soreg to the Heichal. The Azarah holds the whitewashed altar, the Kiyor, the slaughter area and six chambers.',
    citations: [
      { work: 'Middos', ref: '1–5', note: 'Gates, Har HaBayis, Soreg, Chel, courts, altar, Heichal and chambers' },
      { work: 'Middos', ref: '2:3, 2:5–6', note: 'Soreg of 10 handbreadths, Chel of 10 amos, 12 steps; Ezras Nashim, 15 steps and the courts of Yisrael and Kohanim' },
      { work: 'Middos', ref: '4:6–7', note: 'Heichal 100 × 100 × 100; broad in front and narrow behind like a lion' },
      { work: 'Yoma', ref: '5:2, 21b, 52b', note: 'Even HaShtiyah; the five things the Second Temple lacked; the hidden Aron' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '1–6', note: 'The full description of the Second Temple' },
    ],
  },
  he: {
    name: 'בית שני',
    subtitle: 'בית המקדש שבנה הורדוס',
    period: 'נחנך בשנת 3408; עמד 420 שנה עד שנת 3828 (יומא ט׳ ע״א)',
    footprint: 'הר הבית 500 על 500 אמה (240 על 240 מ׳). העזרה 187 על 135 אמה ועזרת נשים 135 על 135; סורג וחיל של 10 אמות מקיפים אותן.',
    sanctuarySize: 'ההיכל רחב 100 אמה בחזית, 70 מאחור וגבוה 100 (48 על 33.6 על 48 מ׳): רחב מלפנים וצר מאחור, כמין ארי. פנים ההיכל 40 על 20 על 40 אמה; קודש הקדשים 20 על 20.',
    altarSize: 'מזבח העולה 32 על 32 אמה בבסיסו (15.4 מ׳), עולה כ־10 אמות, ומקום המערכה 24 על 24 אמה. הכבש בדרום 32 על 16 אמה.',
    laver: 'כיור של שנים עשר דדים, מעשה בן קטין, בין האולם למזבח ומשוך כלפי דרום, ולו מוכני להורידו אל המים.',
    aronStatus: 'אין ארון. רק אבן השתיה עומדת בקודש הקדשים, גבוהה שלוש אצבעות מן הרצפה.',
    courtyardLayout: 'הסורג בגובה עשרה טפחים, אחריו חיל של 10 אמות ובו שתים עשרה מעלות, אחריו עזרת נשים וחמש עשרה מעלות מעוגלות אל שער ניקנור והעזרה.',
    summary: 'המקדש של המשנה. חצרות עולות מובילות מן הסורג אל ההיכל. בעזרה המזבח המסוייד, הכיור, בית המטבחיים ושש לשכות.',
    citations: [
      { work: 'משנה מידות', ref: `${mm(1, 1)}–${mm(5, 4)}`, note: 'שערים, הר הבית, סורג, חיל, עזרות, מזבח, היכל ולשכות' },
      { work: 'משנה מידות', ref: `${mm(2, 3)}, ${mm(2, 5)}–${mm(2, 6)}`, note: 'סורג עשרה טפחים, חיל עשר אמות, שתים עשרה מעלות; עזרת נשים, חמש עשרה מעלות, עזרת ישראל ועזרת כהנים' },
      { work: 'משנה מידות', ref: `${mm(4, 6)}–${mm(4, 7)}`, note: 'ההיכל 100 על 100 על 100; רחב מלפנים וצר מאחור כמין ארי' },
      { work: 'יומא', ref: `${mm(5, 2)}, ${daf(21, 'b')}, ${daf(52, 'b')}`, note: 'אבן שתיה; חמשת הדברים שחסרו בבית שני; הארון שנגנז' },
      { work: 'רמב״ם הלכות בית הבחירה', ref: 'פרקים א׳–ו׳', note: 'תיאור בית שני במלואו' },
    ],
  },
  overviewCameraAmos: { pos: [330, 140, 230], target: [-45, 25, 0], fov: 50 },
  highlights: [
    {
      id: 'sheni-soreg',
      en: {
        label: 'Soreg and Chel',
        detail: 'A lattice fence ten handbreadths high, with thirteen breaches, circles the courts. Inside it runs the Chel, 10 amos wide, with twelve steps of half an amah.',
        citation: 'Middos 2:3',
      },
      he: {
        label: 'הסורג והחיל',
        detail: 'גדר סורג בגובה עשרה טפחים, ובה שלוש עשרה פרצות, מקיפה את העזרות. לפנים ממנה החיל, רחבו 10 אמות, ובו שתים עשרה מעלות של חצי אמה.',
        citation: `משנה מידות ${mm(2, 3)}`,
      },
      cameraAmos: { pos: [212, 18, 50], target: [172, 2, 8], fov: 55 },
    },
    {
      id: 'sheni-nashim',
      en: {
        label: 'Ezras Nashim',
        detail: 'The women’s court is 135 × 135 amos with an unroofed chamber of 40 × 40 in each corner: Nezirim, Etzim, Metzora’im and Shemanim. A gallery runs round the wall.',
        citation: 'Middos 2:5',
      },
      he: {
        label: 'עזרת נשים',
        detail: 'עזרת נשים 135 על 135 אמה ובכל פינה לשכה בלא קירוי, 40 על 40: הנזירים, העצים, המצורעים והשמנים. גזוזטרה מקיפה את הקיר.',
        citation: `משנה מידות ${mm(2, 5)}`,
      },
      cameraAmos: { pos: [196, 50, 70], target: [95, 8, 0], fov: 52 },
    },
    {
      id: 'sheni-nikanor',
      en: {
        label: 'Fifteen steps to Nikanor',
        detail: 'Fifteen curved steps, like half a threshing floor, rise from Ezras Nashim to the bronze Nikanor gate. The Levites sang the fifteen Shir HaMa’alos on them.',
        citation: 'Middos 2:5–6 • Sukkah 51b',
      },
      he: {
        label: 'חמש עשרה מעלות לניקנור',
        detail: 'חמש עשרה מעלות מעוגלות, כמין חצי גורן עגולה, עולות מעזרת נשים אל שער ניקנור שמנחושת. הלוויים אמרו עליהן את חמשה עשר שירי המעלות.',
        citation: `משנה מידות ${mm(2, 5)}–${mm(2, 6)} • סוכה ${daf(51, 'b')}`,
      },
      cameraAmos: { pos: [75, 14, 0], target: [30, 14.5, 0], fov: 55 },
    },
    {
      id: 'sheni-azarah',
      en: {
        label: 'The Azarah and altar',
        detail: 'The Azarah is 187 × 135 amos. The whitewashed altar stands in the Court of the Priests, with its 32-amah ramp on the south. Six chambers line the north and south walls.',
        citation: 'Middos 3:1–4, 5:1–4',
      },
      he: {
        label: 'העזרה והמזבח',
        detail: 'העזרה 187 על 135 אמה. המזבח המסוייד עומד בעזרת כהנים וכבשו, 32 אמה, בדרום. שש לשכות לאורך הכותל הצפוני והדרומי.',
        citation: `משנה מידות ${mm(3, 1)}–${mm(3, 4)}, ${mm(5, 1)}–${mm(5, 4)}`,
      },
      cameraAmos: { pos: [18, 38, 52], target: [-13, 26, 0], fov: 55 },
    },
    {
      id: 'sheni-kiyor',
      en: {
        label: 'Kiyor and steps to the Ulam',
        detail: 'Between the altar and the Ulam stands the Kiyor with twelve spigots. Twelve steps of half an amah rise to the Ulam.',
        citation: 'Middos 3:6 • Yoma 3:10',
      },
      he: {
        label: 'הכיור ומעלות האולם',
        detail: 'בין המזבח לאולם עומד הכיור ובו שנים עשר דדים. שתים עשרה מעלות של חצי אמה עולות אל האולם.',
        citation: `משנה מידות ${mm(3, 6)} • משנה יומא ${mm(3, 10)}`,
      },
      cameraAmos: { pos: [-14, 34, 30], target: [-45, 20, 7], fov: 55 },
    },
    {
      id: 'sheni-facade',
      en: {
        label: 'The Ulam facade',
        detail: 'The Ulam doorway is 40 high and 20 wide. Five beams, each projecting an amah further, span it, with a course of stones between them. A golden vine stands at the Heichal door.',
        citation: 'Middos 3:7–8',
      },
      he: {
        label: 'חזית האולם',
        detail: 'פתח האולם גבוה 40 אמה ורחב 20. חמש מלתראות מעליו, כל אחת עודפת אמה מכל צד, ונדבך של אבנים בין כל אחת לחברתה. גפן של זהב עומדת על פתח ההיכל.',
        citation: `משנה מידות ${mm(3, 7)}–${mm(3, 8)}`,
      },
      cameraAmos: { pos: [10, 70, 40], target: [-52, 48, 0], fov: 55 },
    },
    {
      id: 'sheni-lion',
      en: {
        label: 'The lion-shaped Heichal',
        detail: 'The Heichal is 100 amos wide at the front and 70 at the back, and 100 high. Marble courses in three colours clothe it, and golden spikes crown the roof.',
        citation: 'Middos 4:6–7 • Sukkah 51b',
      },
      he: {
        label: 'ההיכל כמין ארי',
        detail: 'ההיכל רחב 100 אמה מלפנים, 70 מאחור וגבוה 100. נדבכי שיש בשלושה גוונים מכסים אותו, וכלה עורב של זהב מכתיר את הגג.',
        citation: `משנה מידות ${mm(4, 6)}–${mm(4, 7)} • סוכה ${daf(51, 'b')}`,
      },
      cameraAmos: { pos: [-30, 170, 120], target: [-100, 112, -20], fov: 50 },
    },
    {
      id: 'sheni-heichal',
      en: {
        label: 'The Heichal',
        detail: 'The Heichal doorway is 20 high and 10 wide. Inside stand the Menorah on the south, the Shulchan on the north and the golden altar. Two Paroches hang before the Kodesh HaKodashim.',
        citation: 'Middos 4:1–2 • Yoma 5:1',
      },
      he: {
        label: 'ההיכל',
        detail: 'פתח ההיכל גבוה 20 אמה ורחב 10. בפנים עומדים המנורה בדרום, השולחן בצפון ומזבח הזהב. שתי פרוכות תלויות לפני קודש הקדשים.',
        citation: `משנה מידות ${mm(4, 1)}–${mm(4, 2)} • משנה יומא ${mm(5, 1)}`,
      },
      cameraAmos: { pos: [-45, 28, 0], target: [-100, 25, 7], fov: 58 },
    },
    {
      id: 'sheni-kodesh-hakodashim',
      en: {
        label: 'The empty Kodesh HaKodashim',
        detail: 'There is no Aron. The Even HaShtiyah, three finger-breadths high, marks the place where the Aron stood.',
        citation: 'Yoma 5:2, 53b',
      },
      he: {
        label: 'קודש הקדשים הריק',
        detail: 'אין ארון. אבן השתיה, גבוהה שלוש אצבעות, מסמנת את המקום שבו עמד הארון.',
        citation: `משנה יומא ${mm(5, 2)}, ${daf(53, 'b')}`,
      },
      cameraAmos: { pos: [-100, 27, 0.5], target: [-124, 22.2, 0], fov: 58 },
    },
  ],
}

const SHLISHI: TempleEraSpec = {
  id: 'bayis_shlishi',
  en: {
    name: 'Bayis Shlishi',
    subtitle: 'The Third Beis HaMikdash, as reconstructed here',
    period: 'Yet to be built; this reconstruction follows Yechezkel 40–48 with the Mishnah and Rambam',
    footprint: 'Har HaBayis 500 × 500 amos (240 × 240 m). The inner court is 100 × 100 amos, 4 amos above the outer pavement.',
    sanctuarySize: 'House 100 amos from east to west and 100 high (48 m). Heichal 40 × 20 amos; Kodesh HaKodashim 20 × 20 × 20 amos.',
    altarSize: 'Mizbeach HaOlah on the Middos plan: 32 × 32 amos at the base, about 8.8 amos high, with a Kevesh of 32 × 16 amos on the south.',
    laver: 'The Kiyor with twelve spigots stands between the Ulam and the altar, a little to the south.',
    aronStatus: 'The reconstruction shows the Aron on the Even HaShtiyah. The Aron was hidden away in the days of King Yoshiyahu.',
    courtyardLayout: 'A 100-amah inner court, an outer court with thirty chambers, and three gates of 50 × 25 amos on the east, north and south.',
    summary: 'The building described by Yechezkel, drawn to the full detail of this project. The other three eras can be compared with it on the same ground.',
    citations: [
      { work: 'Yechezkel', ref: '40:1–48:35', note: 'Gates, courts, chambers, House, altar and the stream' },
      { work: 'Middos', ref: '3:1–3, 4:6–7', note: 'Altar plan and the 100-amah House' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '1–7', note: 'Rules of the Temple, its vessels and its measures' },
      { work: 'Yoma', ref: '5:2, 52b', note: 'Even HaShtiyah and the hidden Aron' },
      { work: 'Sukkah', ref: '51b', note: 'Marble in three colours' },
    ],
  },
  he: {
    name: 'בית שלישי',
    subtitle: 'בית המקדש השלישי, כפי שהוא משוחזר כאן',
    period: 'עתיד להיבנות; השחזור כאן הולך אחר יחזקאל מ׳–מ״ח עם המשנה והרמב״ם',
    footprint: 'הר הבית 500 על 500 אמה (240 על 240 מ׳). החצר הפנימית 100 על 100 אמה, גבוהה 4 אמות מן הרצפה החיצונה.',
    sanctuarySize: 'הבית 100 אמה ממזרח למערב וגבוה 100 (48 מ׳). ההיכל 40 על 20 אמה; קודש הקדשים 20 על 20 על 20 אמה.',
    altarSize: 'מזבח העולה לפי תכנית המשנה: 32 על 32 אמה בבסיסו, גבוה כ־8.8 אמות, ולו כבש של 32 על 16 אמה בדרום.',
    laver: 'הכיור ובו שנים עשר דדים עומד בין האולם למזבח, משוך כלפי דרום.',
    aronStatus: 'השחזור מציג את הארון על אבן השתיה. הארון נגנז בימי יאשיהו המלך.',
    courtyardLayout: 'עזרה פנימית של 100 אמה, חצר חיצונה ובה שלושים לשכות, ושלושה שערים של 50 על 25 אמה במזרח, בצפון ובדרום.',
    summary: 'הבית שתיאר יחזקאל, מצויר בפירוט המלא של פרויקט זה. אפשר להשוות אליו את שלוש התקופות האחרות על אותה קרקע.',
    citations: [
      { work: 'יחזקאל', ref: `${hv(40, 1)}–${hv(48, 35)}`, note: 'שערים, חצרות, לשכות, בית, מזבח והנחל' },
      { work: 'משנה מידות', ref: `${mm(3, 1)}–${mm(3, 3)}, ${mm(4, 6)}–${mm(4, 7)}`, note: 'תכנית המזבח והבית של 100 אמה' },
      { work: 'רמב״ם הלכות בית הבחירה', ref: 'פרקים א׳–ז׳', note: 'דיני המקדש, כליו ומידותיו' },
      { work: 'יומא', ref: `${mm(5, 2)}, ${daf(52, 'b')}`, note: 'אבן השתיה והארון שנגנז' },
      { work: 'סוכה', ref: daf(51, 'b'), note: 'שיש בשלושה גוונים' },
    ],
  },
  // Poses taken from the validated fly-through route in `dimensions.ts`.
  overviewCameraAmos: { pos: [330, 140, 230], target: [-45, 25, 0], fov: 50 },
  highlights: [
    {
      id: 'shlishi-azarah',
      en: {
        label: 'Inner court and altar',
        detail: 'The altar stands in the middle of the 100-amah court. Priests climb the southern ramp; fire and smoke rise from three piles.',
        citation: 'Yechezkel 40:47, 43:13–17 • Middos 3:1–3',
      },
      he: {
        label: 'העזרה והמזבח',
        detail: 'המזבח עומד באמצע עזרה של 100 אמה. הכהנים עולים בכבש הדרומי; אש ועשן עולים משלוש מערכות.',
        citation: `יחזקאל ${hv(40, 47)}, ${hv(43, 13, 17)} • משנה מידות ${mm(3, 1)}–${mm(3, 3)}`,
      },
      cameraAmos: { pos: [41, 22, 22], target: [0, 11, 6], fov: 55 },
    },
    {
      id: 'shlishi-ulam',
      en: {
        label: 'Ulam and the two pillars',
        detail: 'Two bronze columns flank the approach to the Ulam. Ten steps of half an amah lead to the Heichal doors.',
        citation: 'Yechezkel 40:48–49 • I Melachim 7:21',
      },
      he: {
        label: 'האולם ושני העמודים',
        detail: 'שני עמודי נחושת עומדים משני צדי הגישה אל האולם. עשר מעלות של חצי אמה מובילות אל דלתות ההיכל.',
        citation: `יחזקאל ${hv(40, 48, 49)} • מלכים א ${hv(7, 21)}`,
      },
      cameraAmos: { pos: [-42, 11, 0], target: [-62, 16, 0], fov: 55 },
    },
    {
      id: 'shlishi-heichal',
      en: {
        label: 'The Menorah in the Heichal',
        detail: 'The Menorah of six straight branches stands on the south, the Shulchan on the north and the golden altar between them.',
        citation: 'Yechezkel 41:21–22 • Beis HaBechirah 3:1–17',
      },
      he: {
        label: 'המנורה בהיכל',
        detail: 'מנורת ששה קנים ישרים עומדת בדרום, השולחן בצפון ומזבח הזהב ביניהם.',
        citation: `יחזקאל ${hv(41, 21, 22)} • רמב״ם בית הבחירה פרק ג׳`,
      },
      cameraAmos: { pos: [-98.7, 12.5, 3.9], target: [-98.5, 11.8, 7.5], fov: 55 },
    },
    {
      id: 'shlishi-aron',
      en: {
        label: 'Aron on the Even HaShtiyah',
        detail: 'The twenty-amah room holds the Aron and its Cheruvim on the Foundation Stone, beneath the wings of Solomon’s Cheruvim.',
        citation: 'Yechezkel 41:4 • Yoma 5:2',
      },
      he: {
        label: 'הארון על אבן השתיה',
        detail: 'בחדר של 20 אמה עומדים הארון וכרוביו על אבן השתיה, תחת כנפי כרובי שלמה.',
        citation: `יחזקאל ${hv(41, 4)} • משנה יומא ${mm(5, 2)}`,
      },
      cameraAmos: { pos: [-118.8, 12.3, 0], target: [-124, 11.6, 0], fov: 55 },
    },
    {
      id: 'shlishi-skyline',
      en: {
        label: 'The House at twilight',
        detail: 'The whole precinct comes into view from the south-east: gates, courts, chambers and the House.',
        citation: 'Yechezkel 43:10–12, 48:35',
      },
      he: {
        label: 'הבית בין הערביים',
        detail: 'כל הר הבית נגלה מן הדרום־מזרח: שערים, חצרות, לשכות והבית.',
        citation: `יחזקאל ${hv(43, 10, 12)}, ${hv(48, 35)}`,
      },
      cameraAmos: { pos: [418, 139, 194], target: [42, 30, 20], fov: 50 },
    },
  ],
}

export const TEMPLE_ERAS: readonly TempleEraSpec[] = [MISHKAN, RISHON, SHENI, SHLISHI]

export const TEMPLE_ERA_MAP: Readonly<Record<TempleEraId, TempleEraSpec>> = {
  mishkan: MISHKAN,
  bayis_rishon: RISHON,
  bayis_sheni: SHENI,
  bayis_shlishi: SHLISHI,
}

// ---------------------------------------------------------------------------
// Comparison table
// ---------------------------------------------------------------------------

export interface ComparisonRow {
  key: string
  enLabel: string
  heLabel: string
  values: Record<TempleEraId, { en: string; he: string }>
  source: { en: string; he: string }
}

type Cell = { en: string; he: string }
const row = (
  key: string,
  enLabel: string,
  heLabel: string,
  cells: readonly [Cell, Cell, Cell, Cell],
  source: Cell,
): ComparisonRow => ({
  key,
  enLabel,
  heLabel,
  values: { mishkan: cells[0], bayis_rishon: cells[1], bayis_sheni: cells[2], bayis_shlishi: cells[3] },
  source,
})

export const ERA_COMPARISON_ROWS: readonly ComparisonRow[] = [
  row(
    'footprint',
    'Precinct footprint',
    'שטח המתחם',
    [
      { en: 'Courtyard 100 × 50 amos (48 × 24 m)', he: 'חצר 100 על 50 אמה (48 על 24 מ׳)' },
      { en: 'No size is given in the Tanach. An inner court of hewn stone and cedar, and a great court around it', he: 'אין מידה במקרא. חצר פנימית של גזית וארז, וחצר גדולה סביבה' },
      { en: 'Har HaBayis 500 × 500 amos (240 m); Azarah 187 × 135; Ezras Nashim 135 × 135', he: 'הר הבית 500 על 500 אמה (240 מ׳); עזרה 187 על 135; עזרת נשים 135 על 135' },
      { en: 'Har HaBayis 500 × 500 amos (240 m); inner court 100 × 100', he: 'הר הבית 500 על 500 אמה (240 מ׳); עזרה פנימית 100 על 100' },
    ],
    {
      en: 'Shemos 27:9–18 • I Melachim 6:36, 7:12 • Middos 2:1, 2:5, 5:1 • Yechezkel 42:20, 40:47',
      he: `שמות ${hv(27, 9, 18)} • מלכים א ${hv(6, 36)}, ${hv(7, 12)} • משנה מידות ${mm(2, 1)}, ${mm(2, 5)}, ${mm(5, 1)} • יחזקאל ${hv(42, 20)}, ${hv(40, 47)}`,
    },
  ),
  row(
    'sanctuary-size',
    'Sanctuary: interior and height',
    'המבנה: פנים וגובה',
    [
      { en: '30 × 10 × 10 amos: Kodesh 20 × 10, Kodesh HaKodashim 10 × 10', he: '30 על 10 על 10 אמות: קודש 20 על 10, קודש הקדשים 10 על 10' },
      { en: '60 × 20 × 30 amos: Heichal 40, Devir 20 × 20 × 20; Ulam 20 wide, 10 deep', he: '60 על 20 על 30 אמה: היכל 40, דביר 20 על 20 על 20; אולם רחב 20 ועמוק 10' },
      { en: '100 × 100 × 100 amos, broad in front (100) and narrow behind (70); Heichal inside 40 × 20 × 40', he: '100 על 100 על 100 אמה, רחב מלפנים (100) וצר מאחור (70); פנים ההיכל 40 על 20 על 40' },
      { en: '100 amos east to west, 100 high; Heichal 40 × 20; Kodesh HaKodashim 20 × 20 × 20', he: '100 אמה ממזרח למערב וגובה 100; היכל 40 על 20; קודש הקדשים 20 על 20 על 20' },
    ],
    {
      en: 'Shemos 26:15–33 • I Melachim 6:2–3, 6:16–20 • Middos 4:6–7 • Yechezkel 41:1–4, 41:13',
      he: `שמות ${hv(26, 15, 33)} • מלכים א ${hv(6, 2, 3)}, ${hv(6, 16, 20)} • משנה מידות ${mm(4, 6)}–${mm(4, 7)} • יחזקאל ${hv(41, 1, 4)}, ${hv(41, 13)}`,
    },
  ),
  row(
    'entrance',
    'Entrance and pillars',
    'הפתח והעמודים',
    [
      { en: 'Masach on five acacia pillars in bronze sockets', he: 'מסך על חמישה עמודי שטים באדני נחושת' },
      { en: 'Yachin and Boaz, 18 amos high with 5-amah capitals, before the Ulam', he: 'יכין ובעז, גובה 18 אמה וכותרות של 5 אמות, לפני האולם' },
      { en: 'Ulam doorway 40 × 20 amos under five beams (Maltaros); golden vine', he: 'פתח האולם 40 על 20 אמה ומעליו חמש מלתראות; גפן של זהב' },
      { en: 'Ulam with two columns beside it; Yachin and Boaz drawn in this model', he: 'אולם ושני עמודים לצדו; בדגם מצוירים יכין ובעז' },
    ],
    {
      en: 'Shemos 26:36–37 • I Melachim 7:15–22 • Middos 3:7–8 • Yechezkel 40:48–49',
      he: `שמות ${hv(26, 36, 37)} • מלכים א ${hv(7, 15, 22)} • משנה מידות ${mm(3, 7)}–${mm(3, 8)} • יחזקאל ${hv(40, 48, 49)}`,
    },
  ),
  row(
    'outer-court',
    'Outer court and Ezras Nashim',
    'חצר חיצונה ועזרת נשים',
    [
      { en: 'No separate court. The courtyard has one gate, a 20-amah Masach on the east', he: 'אין חצר נפרדת. לחצר שער אחד, מסך של 20 אמה במזרח' },
      { en: 'Inner court and great court. No women’s court is described', he: 'חצר פנימית וחצר גדולה. עזרת נשים אינה מתוארת' },
      { en: 'Ezras Nashim 135 × 135 amos, four unroofed chambers of 40 × 40, fifteen curved steps to Nikanor; Ezras Yisrael and Ezras Kohanim 11 amos each', he: 'עזרת נשים 135 על 135 אמה, ארבע לשכות בלא קירוי של 40 על 40, חמש עשרה מעלות מעוגלות לניקנור; עזרת ישראל ועזרת כהנים 11 אמות כל אחת' },
      { en: 'Outer court with thirty chambers; four corner courts of 40 × 30 amos', he: 'חצר חיצונה ובה שלושים לשכות; ארבע חצרות בפינות של 40 על 30 אמה' },
    ],
    {
      en: 'Shemos 27:13–16 • II Divrei HaYamim 4:9 • Middos 2:5–6 • Yechezkel 40:17–19, 46:21–22',
      he: `שמות ${hv(27, 13, 16)} • דברי הימים ב ${hv(4, 9)} • משנה מידות ${mm(2, 5)}–${mm(2, 6)} • יחזקאל ${hv(40, 17, 19)}, ${hv(46, 21, 22)}`,
    },
  ),
  row(
    'altar',
    'Outer altar (Mizbeach)',
    'המזבח החיצון',
    [
      { en: '5 × 5 × 3 amos of acacia clad in bronze; four horns; Machbar lattice; earth ramp', he: '5 על 5 על 3 אמות מעצי שטים מצופים נחושת; ארבע קרנות; מכבר; כבש עפר' },
      { en: '20 × 20 × 10 amos of bronze', he: '20 על 20 על 10 אמות מנחושת' },
      { en: '32 × 32 amos at the base, about 10 amos high, 24 × 24 pile; whitewashed uncut stone; Kevesh 32 × 16', he: '32 על 32 אמה בבסיס, גובה כ־10 אמות, מערכה 24 על 24; אבני שלמות מסוידות; כבש 32 על 16' },
      { en: '32 × 32 amos at the base, about 8.8 amos high, on the Middos plan; Kevesh 32 × 16', he: '32 על 32 אמה בבסיס, גובה כ־8.8 אמות, לפי תכנית המשנה; כבש 32 על 16' },
    ],
    {
      en: 'Shemos 27:1–8 • Zevachim 62a • II Divrei HaYamim 4:1 • Middos 3:1–4 • Zevachim 54a',
      he: `שמות ${hv(27, 1, 8)} • זבחים ${daf(62, 'a')} • דברי הימים ב ${hv(4, 1)} • משנה מידות ${mm(3, 1)}–${mm(3, 4)} • זבחים ${daf(54, 'a')}`,
    },
  ),
  row(
    'laver',
    'Laver (Kiyor, Yam Shel Shlomo)',
    'הכיור והים',
    [
      { en: 'Copper Kiyor and Kano; no size is given', he: 'כיור וכנו מנחושת; אין מידה' },
      { en: 'Yam Shel Shlomo, 10 amos across, 5 high, on 12 oxen; ten wheeled Mechonos of 4 × 4 × 3 amos', he: 'ים שלמה, רחבו 10 אמות, גובהו 5, על 12 בקר; עשר מכונות על גלגלים 4 על 4 על 3 אמות' },
      { en: 'Kiyor with twelve spigots by Ben Katin; a Muchni lowers it into water', he: 'כיור של שנים עשר דדים מעשה בן קטין; מוכני מוריד אותו אל המים' },
      { en: 'Kiyor with twelve spigots, between the Ulam and the altar', he: 'כיור של שנים עשר דדים בין האולם למזבח' },
    ],
    {
      en: 'Shemos 30:18–21 • I Melachim 7:23–39 • Middos 3:6 • Yoma 3:10',
      he: `שמות ${hv(30, 18, 21)} • מלכים א ${hv(7, 23, 39)} • משנה מידות ${mm(3, 6)} • משנה יומא ${mm(3, 10)}`,
    },
  ),
  row(
    'menoros-shulchanos',
    'Menoros and Shulchanos',
    'מנורות ושולחנות',
    [
      { en: 'One Menorah of seven lamps, one Shulchan with twelve loaves, one golden altar', he: 'מנורה אחת של שבעה נרות, שולחן אחד ושתים עשרה חלות, ומזבח זהב' },
      { en: 'Ten Menoros (five and five) and ten Shulchanos, with the Menorah and Shulchan of Moshe', he: 'עשר מנורות (חמש וחמש) ועשרה שולחנות, וכן מנורת משה ושולחנו' },
      { en: 'One Menorah, one Shulchan and one golden altar', he: 'מנורה אחת, שולחן אחד ומזבח זהב' },
      { en: 'One Menorah of six straight branches, one Shulchan and one golden altar', he: 'מנורה אחת של ששה קנים ישרים, שולחן אחד ומזבח זהב' },
    ],
    {
      en: 'Shemos 25:23–40, 30:1–10 • I Melachim 7:48–49 • II Divrei HaYamim 4:7–8 • Menachos 98b–99a • Middos 4:1',
      he: `שמות ${hv(25, 23, 40)}, ${hv(30, 1, 10)} • מלכים א ${hv(7, 48, 49)} • דברי הימים ב ${hv(4, 7, 8)} • מנחות ${daf(98, 'b')}–${daf(99, 'a')} • משנה מידות ${mm(4, 1)}`,
    },
  ),
  row(
    'kodesh-hakodashim',
    'Kodesh HaKodashim (Aron and Cheruvim)',
    'קודש הקדשים (ארון וכרובים)',
    [
      { en: 'Aron 2.5 × 1.5 × 1.5 amos with Kapores and two golden Cheruvim, behind a Paroches on four pillars', he: 'ארון אמתיים וחצי על אמה וחצי על אמה וחצי עם כפורת ושני כרובי זהב, מאחורי פרוכת על ארבעה עמודים' },
      { en: '20 × 20 × 20 amos, gold-plated. Aron under two 10-amah Cheruvim of olive wood', he: '20 על 20 על 20 אמה, מצופה זהב. ארון תחת שני כרובי עץ שמן של 10 אמות' },
      { en: 'Empty. Only the Even HaShtiyah, three finger-breadths high; two Paroches hang before it', he: 'ריק. רק אבן השתיה, גבוהה שלוש אצבעות; שתי פרוכות תלויות לפניה' },
      { en: 'Aron on the Even HaShtiyah in this reconstruction; 20 × 20 × 20 amos', he: 'ארון על אבן השתיה בשחזור זה; 20 על 20 על 20 אמה' },
    ],
    {
      en: 'Shemos 25:10–22 • I Melachim 6:19–28, 8:6–7 • Yoma 5:2, 21b, 52b • Yechezkel 41:4',
      he: `שמות ${hv(25, 10, 22)} • מלכים א ${hv(6, 19, 28)}, ${hv(8, 6, 7)} • יומא ${mm(5, 2)}, ${daf(21, 'b')}, ${daf(52, 'b')} • יחזקאל ${hv(41, 4)}`,
    },
  ),
  row(
    'side-chambers',
    'Side chambers (Ta’im, Yatzi’a)',
    'תאים ויציע',
    [
      { en: 'None. The wall is a row of boards', he: 'אין. הכותל הוא שורת קרשים' },
      { en: 'Yatzi’a in three storeys, each 5 amos high, 5, 6 and 7 amos wide, on ledges of the wall', he: 'יציע בשלוש קומות, גובה כל אחת 5 אמות ורחבן 5, 6 ו־7 אמות, על מגרעות בקיר' },
      { en: '38 Ta’im: 15 north, 15 south and 8 west, in three storeys', he: '38 תאים: 15 בצפון, 15 בדרום ו־8 במערב, בשלוש קומות' },
      { en: '33 Ta’im: three storeys of 11 rooms each, 4, 5 and 6 amos wide', he: '33 תאים: שלוש קומות של 11 חדרים כל אחת, ברוחב 4, 5 ו־6 אמות' },
    ],
    {
      en: 'I Melachim 6:5–10 • Middos 4:3–4 • Yechezkel 41:5–11',
      he: `מלכים א ${hv(6, 5, 10)} • משנה מידות ${mm(4, 3)}–${mm(4, 4)} • יחזקאל ${hv(41, 5, 11)}`,
    },
  ),
  row(
    'roof',
    'Roof and coverings',
    'גג וכיסויים',
    [
      { en: 'Four coverings: Yeri’os with Cheruvim, goat-hair Izim, red ram skins, Tachash', he: 'ארבעה כיסויים: יריעות עם כרובים, יריעות עזים, עורות אילים מאדמים ותחשים' },
      { en: 'Cedar beams and boards over the House', he: 'קורות ולוחות ארז על הבית' },
      { en: 'Parapet of 3 amos and golden Kalei Orev spikes of 1 amah', he: 'מעקה של 3 אמות וכלה עורב של זהב בגובה אמה' },
      { en: 'Roof drawn as in the Middos plan, with parapet and spikes', he: 'גג לפי תכנית המשנה, עם מעקה וכלה עורב' },
    ],
    {
      en: 'Shemos 26:1–14 • I Melachim 6:9 • Middos 4:6',
      he: `שמות ${hv(26, 1, 14)} • מלכים א ${hv(6, 9)} • משנה מידות ${mm(4, 6)}`,
    },
  ),
  row(
    'sources',
    'Primary Torah sources',
    'מקורות עיקריים',
    [
      { en: 'Shemos 25–31, 35–40; Rashi; Ramban; Shabbos 98', he: `שמות ${gem(25)}–${gem(31)}, ${gem(35)}–${gem(40)}; רש״י; רמב״ן; שבת צ״ח` },
      { en: 'I Melachim 6–8; II Divrei HaYamim 3–4; Yirmiyahu 52', he: `מלכים א ${gem(6)}–${gem(8)}; דברי הימים ב ${gem(3)}–${gem(4)}; ירמיהו ${gem(52)}` },
      { en: 'Mishnah Middos 1–5; Mishnah Yoma 3 and 5; Rambam, Hilchos Beis HaBechirah', he: `משנה מידות ${gem(1)}–${gem(5)}; משנה יומא ${gem(3)} ו־${gem(5)}; רמב״ם הלכות בית הבחירה` },
      { en: 'Yechezkel 40–48; Middos 4:6–7; Rambam, Hilchos Beis HaBechirah', he: `יחזקאל ${gem(40)}–${gem(48)}; משנה מידות ${mm(4, 6)}–${mm(4, 7)}; רמב״ם הלכות בית הבחירה` },
    ],
    {
      en: 'See the citations of each era',
      he: 'ראו את המקורות של כל תקופה',
    },
  ),
]

// Film coordinates are in amos. A cut starts a new shot without interpolating
// through a roof or racing from an aerial view down to ground level.
type FilmEra = Exclude<TempleEraId, 'bayis_shlishi'>
export interface EraFilmKey extends EraCamera {
  t: number
  lighting?: 'tamid_morning' | 'midday' | 'tamid_afternoon' | 'twilight'
  cut?: boolean
}

interface FilmCaption {
  title: string
  subtitle: string
  dimension: string
  citation: string
}

export interface EraFilmChapter {
  id: string
  start: number
  end: number
  en: FilmCaption
  he: FilmCaption
}

export interface EraFilmSpec {
  era: FilmEra
  duration: number
  keys: readonly EraFilmKey[]
  chapters: readonly EraFilmChapter[]
}

const shot = (
  t: number, pos: EraCamera['pos'], target: EraCamera['target'], fov: number,
  lighting: EraFilmKey['lighting'] = 'tamid_morning', cut = false,
): EraFilmKey => ({ t, pos, target, fov, lighting, cut })
const caption = (title: string, subtitle: string, dimension: string, citation: string): FilmCaption =>
  ({ title, subtitle, dimension, citation })
const chapter = (id: string, start: number, end: number, en: FilmCaption, he: FilmCaption): EraFilmChapter =>
  ({ id, start, end, en, he })

const tent = ERA_LAYOUT.mishkan
const first = ERA_LAYOUT.bayis_rishon
const second = ERA_LAYOUT.bayis_sheni
const { kohanim, ulam } = second.levels
const [stoneX] = ERA_LAYOUT.sacredPoint

export const ERA_FILMS: Readonly<Record<FilmEra, EraFilmSpec>> = {
  mishkan: {
    era: 'mishkan', duration: 45,
    keys: [
      shot(0, [34, 49, 67], [-91, 3, 0], 48),
      shot(6, [-11, 15, 7], [tent.courtyard.x1, 3, 0], 58),
      shot(10, [-34, 3.6, 0], [-58, 3, 0], 63),
      shot(13, [-46, 5, 0], [-59, 2, 0], 55),
      shot(17, [-56, 7, 11], [-60, 2, 0], 53),
      shot(21, [-71, 5, 8], tent.kiyor, 48),
      shot(24, [-91, 13, 21], [-111, 7, 5], 56, 'midday'),
      shot(28, [-103, 17, 18], [-117, 8, 4], 57, 'midday'),
      // The five entrance posts include a central one. Pass one amah south.
      shot(29, [-93, 4.5, 1], [-108, 2, 0], 59, 'midday', true),
      shot(33, [-102, 3.7, 1], [-109, 1.8, 0], 65, 'midday'),
      shot(37, [-112, 4, -0.9], [-116, 1.7, 0], 59, 'midday'),
      shot(39, [tent.parochesX + 1, 4, 0], [stoneX, 1.9, 0], 53, 'midday'),
      shot(45, [-121.1, 2.6, 0.45], [stoneX, 1.9, 0], 61, 'midday'),
    ],
    chapters: [
      chapter('mishkan-camp', 0, 6,
        caption('The Mishkan in the wilderness', 'The tribes camp around the Ohel Moed.', 'A court of 100 × 50 amos', 'Bamidbar 2:2 · Shmos 27:18'),
        caption('המשכן במדבר', 'שבטי ישראל חונים סביב אוהל מועד.', 'חצר של 100 על 50 אמה', 'במדבר ב׳:ב׳ · שמות כ״ז:י״ח')),
      chapter('mishkan-gate', 6, 13,
        caption('Through the eastern Masach', 'Four pillars carry the embroidered screen among the linen hangings.', '20-amah screen · 60 pillars in all', 'Shmos 27:9–19'),
        caption('מסך שער החצר', 'ארבעה עמודים נושאים את המסך הרקום בין קלעי השש.', 'מסך באורך 20 אמה · 60 עמודים בחצר', 'שמות כ״ז:ט׳–י״ט')),
      chapter('mishkan-altar', 13, 22,
        caption('The bronze altar and Kiyor', 'The copper basin stands between the altar and the Tent.', 'Altar 5 × 5 × 3 amos', 'Shmos 27:1–8, 30:18 · Zevachim 59b'),
        caption('מזבח הנחושת והכיור', 'כיור הנחושת עומד בין המזבח לאוהל מועד.', 'מזבח של 5 על 5 על 3 אמות', 'שמות כ״ז:א׳–ח׳, ל׳:י״ח · זבחים נ״ט ע״ב')),
      chapter('mishkan-boards', 22, 29,
        caption('Gold over acacia', 'Woven Cheruvim, goat hair, red ram skins and Tachash cover the Tent.', '48 boards · 96 sockets · four layers', 'Shmos 26:1–30'),
        caption('קרשי שיטים מצופים זהב', 'יריעות כרובים, יריעות עזים, עורות אילים מאדמים ותחשים מכסים את האוהל.', '48 קרשים · 96 אדנים · ארבע שכבות', 'שמות כ״ו:א׳–ל׳')),
      chapter('mishkan-kodesh', 29, 39,
        caption('Inside the Ohel Moed', 'The Menorah faces the Shulchan. The golden altar stands before the veil.', 'Kodesh 20 × 10 amos', 'Shmos 26:33–35, 30:6'),
        caption('בתוך אוהל מועד', 'המנורה מול השולחן ומזבח הזהב לפני הפרוכת.', 'הקודש 20 על 10 אמות', 'שמות כ״ו:ל״ג–ל״ה, ל׳:ו׳')),
      chapter('mishkan-aron', 39, 45,
        caption('Before the Aron', 'Two golden Cheruvim spread their wings over the Kapores.', 'Kodesh HaKodashim 10 × 10 amos', 'Shmos 25:10–22, 26:33'),
        caption('לפני ארון העדות', 'שני כרובי זהב פורשים כנפיים על הכפורת.', 'קודש הקודשים 10 על 10 אמות', 'שמות כ״ה:י׳–כ״ב, כ״ו:ל״ג')),
    ],
  },
  bayis_rishon: {
    era: 'bayis_rishon', duration: 55,
    keys: [
      shot(0, [175, 101, 158], [-63, 6, 0], 52),
      shot(7, [42, 47, 78], [-54, 9, 20], 55),
      shot(8, [-23, 9, 59], [-38, 5, 46], 52, 'tamid_morning', true),
      shot(12, [-25, 7, 41], [first.sea[0], 4, first.sea[2]], 54),
      shot(16, [-25, 10, 29], [-56, 3, 28], 51),
      shot(17, [14, 22, 19], [-13, 7, 0], 52, 'midday', true),
      shot(23, [-7, 17, 20], [first.altar[0], 7, 0], 60, 'midday'),
      shot(24, [-29, 7, 7], [first.pillarX, 13, 0], 56, 'midday', true),
      shot(29, [-49, 6, 0], [first.pillarX, 12, 6], 63, 'midday'),
      shot(32, [-64, 7, 0], [-86, 4, 0], 57, 'midday'),
      shot(36, [-78, 6, 0], [-96, 2, 0], 63, 'midday'),
      shot(41, [-99, 5.5, 0], [-109, 2, 0], 65, 'tamid_afternoon'),
      shot(43, [-112, 5.2, 0], [stoneX, 4, 0], 59, 'tamid_afternoon'),
      shot(47, [-116, 4, 0], [-126, 5, 0], 65, 'tamid_afternoon'),
      shot(49.5, [-119, 3.5, 1], [stoneX, 2.2, 0], 55, 'tamid_afternoon'),
      shot(50, [56, 49, -88], [-74, 11, 0], 49, 'twilight', true),
      shot(55, [138, 88, -135], [-63, 7, 0], 51, 'twilight'),
    ],
    chapters: [
      chapter('rishon-moriah', 0, 8,
        caption('Sunrise on Mount Moriah', 'Shlomo builds the House in Jerusalem.', '60 × 20 × 30 amos', 'II Divrei HaYamim 3:1 · I Melachim 6:2'),
        caption('זריחה בהר המוריה', 'שלמה בונה את בית המקדש בירושלים.', '60 על 20 על 30 אמה', 'דברי הימים ב׳ ג׳:א׳ · מלכים א׳ ו׳:ב׳')),
      chapter('rishon-sea', 8, 17,
        caption('Yam Shel Shlomo', 'Twelve bronze oxen bear the Sea. Ten wheeled Mechonot carry the lavers.', '10 amos across · 5 high', 'I Melachim 7:23–39'),
        caption('ים שלמה', 'שנים עשר בקר נושאים את הים ועשר מכונות על אופנים נושאות את הכיורות.', 'קוטר 10 אמות · גובה 5 אמות', 'מלכים א׳ ז׳:כ״ג–ל״ט')),
      chapter('rishon-altar', 17, 24,
        caption('The great bronze altar', 'A square altar stands in the inner court.', '20 × 20 × 10 amos', 'II Divrei HaYamim 4:1 · Middos 3:1'),
        caption('מזבח הנחושת הגדול', 'מזבח רבוע עומד בחצר הפנימית.', '20 על 20 על 10 אמות', 'דברי הימים ב׳ ד׳:א׳ · מידות ג׳:א׳')),
      chapter('rishon-pillars', 24, 32,
        caption('Yachin and Boaz', 'Bronze pillars with lily capitals flank the Ulam.', '18-amah shafts · 5-amah capitals', 'I Melachim 7:15–22'),
        caption('יכין ובעז', 'עמודי נחושת וכותרות מעשה שושן משני צדי האולם.', 'גובה העמודים 18 אמה והכותרות 5 אמות', 'מלכים א׳ ז׳:ט״ו–כ״ב')),
      chapter('rishon-heichal', 32, 43,
        caption('Gold within the Heichal', 'Shlomo adds ten Menoros and ten Shulchanos.', 'Heichal 40 × 20 amos', 'II Divrei HaYamim 4:7–8 · Menachos 98b'),
        caption('זהב בהיכל', 'שלמה מוסיף עשר מנורות ועשרה שולחנות.', 'היכל 40 על 20 אמה', 'דברי הימים ב׳ ד׳:ז׳–ח׳ · מנחות צ״ח ע״ב')),
      chapter('rishon-devir', 43, 50,
        caption('Under the wings of the Cheruvim', 'The Aron rests beneath two olivewood Cheruvim, each ten amos tall.', 'Devir 20 × 20 × 20 amos', 'I Melachim 6:20–28, 8:6–7'),
        caption('תחת כנפי הכרובים', 'הארון ניצב תחת שני כרובי עץ שמן שגובה כל אחד מהם עשר אמות.', 'דביר 20 על 20 על 20 אמה', 'מלכים א׳ ו׳:כ׳–כ״ח, ח׳:ו׳–ז׳')),
      chapter('rishon-twilight', 50, 55,
        caption('Twilight over Shlomo’s House', 'The Yatzi’a wraps around the House on three sides.', 'Three storeys · 5, 6 and 7 amos wide', 'I Melachim 6:5–10'),
        caption('בין הערביים בבית שלמה', 'היציע מקיף את הבית משלוש רוחותיו.', 'שלוש קומות ברוחב 5, 6 ו־7 אמות', 'מלכים א׳ ו׳:ה׳–י׳')),
    ],
  },
  bayis_sheni: {
    era: 'bayis_sheni', duration: 65,
    keys: [
      shot(0, [430, 230, 318], [-20, 28, 0], 54),
      shot(7, [243, 114, 71], [21, 20, 0], 58),
      shot(8, [194, 8, 18], [second.soreg.x1, 1, 10], 55, 'tamid_morning', true),
      shot(11, [182, 11, 5], [168, 5, 0], 61),
      shot(12, [144, 126, 29], [95, 6, 0], 64, 'tamid_morning', true),
      shot(17, [95, 69, 4], [61, 6, 0], 69),
      shot(19, [71, 19, 8], [30, 15, 0], 54),
      shot(23, [42, 16, 0], [second.nashim.x0, 18, 0], 61),
      shot(25, [24, 22, 0], [-18, 25, 0], 60),
      // The folded bronze doors leave a narrow slit along the centre line.
      shot(26, [18, 26, 0], [-13, 24, 0], 62, 'midday'),
      shot(27, [-36, 127, 99], [-91, 25, 48], 58, 'midday', true),
      shot(30, [-53, 95, 87], [-110, 23, 60], 54, 'midday'),
      shot(31, [10, 54, 45], [-13, 23, 0], 54, 'midday', true),
      shot(35, [-26, 24, 19], [-34.5, kohanim + 2, 7], 51, 'midday'),
      shot(36, [8, 104, -96], [-84, 65, 0], 56, 'midday', true),
      shot(39, [4, 64, -36], [second.heichalEast, 59, 0], 69, 'midday'),
      shot(40, [-32, 21, 0], [-47, 22, 0], 62, 'midday', true),
      shot(43, [-54, 30, 0], [-73, 31, 0], 57, 'midday'),
      shot(46, [-76, 29, 0], [-99, 25, 0], 56, 'midday'),
      shot(50, [-89, 27, 1], [-100, 24, 0], 70, 'tamid_afternoon'),
      shot(53, [-103, 27, 1], [-114, 26, 0], 59, 'tamid_afternoon'),
      shot(56, [-115, 26, 0], [stoneX, ulam + 3 / 24, 0], 52, 'tamid_afternoon'),
      shot(59.5, [-120, 24.5, 1], [stoneX, ulam + 3 / 24, 0], 53, 'tamid_afternoon'),
      shot(60, [100, 148, 205], [-63, 47, 0], 47, 'twilight', true),
      shot(65, [305, 208, 317], [0, 25, 0], 58, 'twilight'),
    ],
    chapters: [
      chapter('sheni-mount', 0, 8,
        caption('Dawn over Herod’s Mount', 'Five gates open onto Har HaBayis.', '500 × 500 amos', 'Middos 1:3, 2:1'),
        caption('שחר בהר הבית בימי הורדוס', 'חמישה שערים נפתחים להר הבית.', '500 על 500 אמה', 'מידות א׳:ג׳, ב׳:א׳')),
      chapter('sheni-nashim', 8, 18,
        caption('From the Soreg to Ezras Nashim', 'Twelve steps cross the Chel. Four open chambers occupy the corners.', 'Court 135 × 135 · chambers 40 × 40 amos', 'Middos 2:3, 2:5'),
        caption('מן הסורג לעזרת נשים', 'שתים עשרה מעלות בחיל וארבע לשכות פתוחות בפינות העזרה.', 'עזרה 135 על 135 אמה · לשכות 40 על 40 אמה', 'מידות ב׳:ג׳, ב׳:ה׳')),
      chapter('sheni-nikanor', 18, 26,
        caption('The fifteen steps', 'Semicircular steps lead to Nikanor’s doors, shown in Corinthian bronze.', '15 rises of half an amah', 'Middos 2:5 · Yoma 38a'),
        caption('חמש עשרה המעלות', 'מעלות כחצי גורן עולות לדלתות ניקנור, המוצגות כאן בנחושת קורינתית.', '15 מעלות בגובה חצי אמה כל אחת', 'מידות ב׳:ה׳ · יומא ל״ח ע״א')),
      chapter('sheni-azarah', 26, 36,
        caption('Six chambers of the Azarah', 'From Lishkas HaGazis to the altar and the twelve spouts of the Kiyor.', 'Court 187 × 135 · altar 32 × 32 amos', 'Middos 3:1, 5:1–4 · Yoma 3:10'),
        caption('שש לשכות העזרה', 'מלשכת הגזית אל המזבח ואל שנים עשר הדדים של הכיור.', 'עזרה 187 על 135 אמה · מזבח 32 על 32 אמה', 'מידות ג׳:א׳, ה׳:א׳–ד׳ · יומא ג׳:י׳')),
      chapter('sheni-ulam', 36, 44,
        caption('Broad as a lion', 'Twelve steps rise to the marble facade of the Ulam.', '100 amos in front · 70 behind', 'Middos 3:6, 4:7 · Sukkah 51b'),
        caption('רחב מלפניו כארי', 'שתים עשרה מעלות עולות לחזית השיש של האולם.', '100 אמה מלפנים ו־70 מאחור', 'מידות ג׳:ו׳, ד׳:ז׳ · סוכה נ״א ע״ב')),
      chapter('sheni-heichal', 44, 53,
        caption('Within the Heichal', 'The golden altar stands east of the Menorah and Shulchan.', '40 × 20 amos', 'Middos 4:7 · Beis HaBechirah 1:7'),
        caption('בתוך ההיכל', 'מזבח הזהב עומד ממזרח למנורה ולשולחן.', '40 על 20 אמה', 'מידות ד׳:ז׳ · הלכות בית הבחירה א׳:ז׳')),
      chapter('sheni-stone', 53, 60,
        caption('The empty Devir', 'Beyond the double Paroches, only the Even HaShtiyah remains.', '3 fingerbreadths above the floor', 'Yoma 5:1–2, 52b'),
        caption('הדביר הריק', 'מעבר לשתי הפרוכות נותרה אבן השתייה לבדה.', 'שלוש אצבעות מעל הרצפה', 'יומא ה׳:א׳–ב׳, נ״ב ע״ב')),
      chapter('sheni-twilight', 60, 65,
        caption('Twilight over Bayis Sheni', 'The last light falls across the courts and the roof of the House.', 'The House rises 100 amos', 'Middos 4:6–7'),
        caption('בין הערביים בבית שני', 'אור אחרון נופל על העזרות ועל גג הבית.', 'גובה הבית 100 אמה', 'מידות ד׳:ו׳–ז׳')),
    ],
  },
}

/** Ease along straight segments to stay inside doorways even at low frame rates. */
export function sampleEraFilm(era: FilmEra, seconds: number): EraFilmKey {
  const { duration, keys } = ERA_FILMS[era]
  const t = Number.isNaN(seconds) ? 0 : Math.max(0, Math.min(duration, seconds))
  const next = keys.findIndex(key => key.t > t)
  if (next < 0) return keys[keys.length - 1]
  const a = keys[next - 1]
  const b = keys[next]
  if (b.cut || t === a.t) return { ...a, t }
  const u = (t - a.t) / (b.t - a.t)
  const ease = u * u * (3 - 2 * u)
  const lerp = (x: number, y: number) => x + (y - x) * ease
  const mix = (x: EraCamera['pos'], y: EraCamera['pos']): EraCamera['pos'] =>
    [lerp(x[0], y[0]), lerp(x[1], y[1]), lerp(x[2], y[2])]
  return { t, pos: mix(a.pos, b.pos), target: mix(a.target, b.target), fov: lerp(a.fov ?? 55, b.fov ?? 55), lighting: a.lighting }
}
