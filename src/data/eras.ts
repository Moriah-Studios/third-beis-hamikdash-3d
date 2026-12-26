/**
 * Seven sanctuaries, including Givon and both phases of Bayis Sheni.
 *
 * Coordinates follow `data/dimensions.ts`: amos, +X east, -Z north, +Y up, Even HaShtiyah at x = -124.
 * Every `he` string is pure Hebrew. Numbers are digits, units are Hebrew words (אמה, מ׳), and every
 * chapter or verse reference is written in Hebrew numerals (see `gem`).
 *
 * Where the sources give no measurement, the cell says so. `ERA_LAYOUT` lists the values that the
 * builder and the camera poses share, so the two cannot drift apart. It is in `eraLayout.ts`, which loads without these words.
 */

import { KIYOR } from './dimensions'
import { ERA_FILM_SECONDS, ERA_LAYOUT, type TempleEraId } from './eraLayout'

export * from './eraLayout'

/**
 * The slope on the south of the bronze altar in the three early eras, in amos, by the reading of its height. The models, the walk surfaces
 * and the specs all use it. It starts at the south wall of the altar and falls evenly to the ground of the court. `half` is half of the
 * width that one can walk on. Its edges are flush: no source gives this ramp a curb.
 */
export const EARLY_RAMP = {
  wall: ERA_LAYOUT.mishkan.altar[2] + 2.5, foot: 0.04,
  short: { half: 1.4, run: 9, top: 3 },
  tall: { half: 1.5, run: 18, top: 9 },
} as const

/**
 * The middle of the seat of Eli HaKohen at Shiloh, in amos. It stands outside the court, beside the south doorpost of its eastern gate, and faces
 * the road on the east. The model, the walk surface, the spec, the cameras and every story that seats him use it. He sits `back` behind the middle,
 * with his feet on the stone base at `foot`.
 */
export const SHILOH_ELI_SEAT = { x: ERA_LAYOUT.shiloh.courtyard.x1 + 3.5, z: 6.5, foot: 0.34, back: 0.2 } as const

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
export function gem(n: number): string {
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
export const hv = (chapter: number, from: number, to?: number): string =>
  `${gem(chapter)}:${gem(from)}${to === undefined ? '' : `–${gem(to)}`}`
/** Mishnah reference: `mm(2, 5)` is פרק ב׳ משנה ה׳. */
export const mm = (chapter: number, mishnah: number): string => `פרק ${gem(chapter)} משנה ${gem(mishnah)}`
/** Gemara page: `daf(21, 'b')` is כ״א ע״ב. */
export const daf = (page: number, side: 'a' | 'b'): string => `${gem(page)} ${side === 'a' ? 'ע״א' : 'ע״ב'}`

// ---------------------------------------------------------------------------
// The seven eras
// ---------------------------------------------------------------------------

const MISHKAN: TempleEraSpec = {
  id: 'mishkan',
  en: {
    name: 'Mishkan',
    subtitle: 'The Tabernacle in the Wilderness',
    period: 'Erected on 1 Nissan 2449 in the wilderness. The portable Mishkan later stood at Gilgal before the move to Shiloh.',
    footprint: 'Courtyard 100 × 50 amos (48 × 24 m), closed by 5-amah linen hangings on 60 pillars. The Tent stands in its western half.',
    sanctuarySize: 'Ohel Moed 30 × 10 × 10 amos (14.4 × 4.8 × 4.8 m): Kodesh 20 × 10 and Kodesh HaKodashim 10 × 10. 48 gold-plated boards stand in 96 silver sockets, each 1 amah high, under four coverings.',
    altarSize: 'Mizbeach HaNechoshes 5 × 5 × 3 amos (2.4 × 2.4 × 1.44 m): bronze-clad acacia, four horns, a bronze Machbar lattice and an earth ramp.',
    laver: 'The copper Kiyor and its base stand just south of the line from the altar to the Tent. The Torah gives no size (Shemos 30:18 with Rashi).',
    aronStatus: 'The Aron with its Kapores and two hammered-gold Cheruvim stands in the Kodesh HaKodashim behind the Paroches.',
    courtyardLayout: 'One open courtyard. The east gate is a 20-amah Masach (10 amos out by default per Baraisa d’Meleches HaMishkan ch. 5, or in-line rolled overhead via Shittos); the altar and Kiyor stand between the gate and the Tent. The Levi’im camp close round the court, and the four tribal Degalim camp 2,000 amos beyond.',
    summary: 'A portable sanctuary of boards, curtains and hangings. Every part is carried by the Levi’im. Gold-plated acacia forms the frame beneath layers of cloth and skins. The cloud stands above it by day, and the fire by night.',
    citations: [
      { work: 'Shemos', ref: '26:1–37', note: 'Yeri’os, Izim, skin coverings, boards, sockets, bars, Paroches and Masach' },
      { work: 'Shemos', ref: '27:1–19', note: 'Altar of 5 × 5 × 3 amos; courtyard 100 × 50 amos with hangings 5 amos high' },
      { work: 'Shemos', ref: '25:10–40, 30:1–10', note: 'Aron, Kapores, Shulchan, Menorah and golden altar' },
      { work: 'Shemos', ref: '30:17–21, 38:8', note: 'Kiyor and Kano of copper from the mirrors of the women' },
      { work: 'Shabbos', ref: '98a–b', note: 'The middle bar runs the length of the boards; five bars in each wall' },
      { work: 'Bamidbar', ref: '3:23–38, 9:15–16', note: 'The camp of the Levi’im on the four sides; the cloud by day and the look of fire by night' },
    ],
  },
  he: {
    name: 'המשכן',
    subtitle: 'משכן עדות במדבר',
    period: 'הוקם במדבר בא׳ בניסן בשנת 2449. אחר כך עמד בגלגל עד המעבר לשילה.',
    footprint: 'חצר 100 על 50 אמה (48 על 24 מ׳), מוקפת קלעי שש בגובה 5 אמות על 60 עמודים. האוהל עומד בחציה המערבי.',
    sanctuarySize: 'אוהל מועד 30 על 10 על 10 אמות (14.4 על 4.8 על 4.8 מ׳): קודש 20 על 10 וקודש הקדשים 10 על 10. 48 קרשי עצי שטים מצופים זהב עומדים ב־96 אדני כסף בגובה אמה, ומעליהם ארבעה כיסויים.',
    altarSize: 'מזבח הנחושת 5 על 5 על 3 אמות (2.4 על 2.4 על 1.44 מ׳): עצי שטים מצופים נחושת, ארבע קרנות, מכבר רשת נחושת וכבש עפר.',
    laver: 'כיור הנחושת וכנו עומדים בין המזבח לאוהל, משוכים מעט דרומה. התורה אינה מפרטת מידות (שמות ל׳:י״ח ורש״י שם).',
    aronStatus: 'ארון העדות, הכפורת ושני כרובי זהב מקשה עומדים בקודש הקדשים מאחורי הפרוכת.',
    courtyardLayout: 'חצר אחת פתוחה. שער החצר במזרח הוא מסך של 20 אמה (עשר אמות מזרחה כברירת מחדל לפי ברייתא דמלאכת המשכן פרק ה׳, או בקו הקלעים ומגולגל למעלה בבחירת השיטות); המזבח והכיור עומדים בין השער לאוהל. מחנה לוויה מקיף את החצר וארבעת הדגלים חונים בריחוק אלפיים אמה.',
    summary: 'מקדש נייד של קרשים, יריעות וקלעים שהלוויים נושאים. עצי שיטים מצופים זהב נושאים את שכבות האריג והעורות. הענן עומד מעליו ביום והאש בלילה.',
    citations: [
      { work: 'שמות', ref: hv(26, 1, 37), note: 'יריעות, עזים, מכסי עורות, קרשים, אדנים, בריחים, פרוכת ומסך' },
      { work: 'שמות', ref: hv(27, 1, 19), note: 'מזבח 5 על 5 על 3 אמות; חצר 100 על 50 אמה וקלעים בגובה 5 אמות' },
      { work: 'שמות', ref: `${hv(25, 10, 40)}, ${hv(30, 1, 10)}`, note: 'ארון, כפורת, שולחן, מנורה ומזבח הזהב' },
      { work: 'שמות', ref: `${hv(30, 17, 21)}, ${hv(38, 8)}`, note: 'כיור וכנו מנחושת, ממראות הצובאות' },
      { work: 'שבת', ref: daf(98, 'a') + '–' + daf(98, 'b'), note: 'הבריח התיכון עובר בכל הקרשים; חמישה בריחים בכל כותל' },
      { work: 'במדבר', ref: `${hv(3, 23, 38)}, ${hv(9, 15, 16)}`, note: 'מחנה לוויה בארבע הרוחות; הענן ביום ומראה האש בלילה' },
    ],
  },
  overviewCameraAmos: { pos: [2, 27, 60], target: [-95, 6, -2], fov: 52 },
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
        detail: '48 gold-plated boards, each 10 amos high and 1.5 wide, stand in 96 silver sockets, two under each board. Four gold-plated bars pass through golden rings in an upper and a lower line. The middle bar runs inside the boards from end to end, so only its tips show. In full view the coverings conceal the outer walls and bars; open Sanctuary Cutaway to inspect them exposed.',
        citation: 'Shemos 26:15–30, with Rashi • Shabbos 98b',
      },
      he: {
        label: 'הקרשים, האדנים והבריחים',
        detail: '48 קרשים מצופי זהב, כל אחד בגובה 10 אמות וברוחב אמה וחצי, עומדים ב־96 אדני כסף, שניים תחת כל קרש. ארבעה בריחים מצופי זהב עוברים בטבעות הזהב בשורה עליונה ובשורה תחתונה. הבריח התיכון עובר בתוך הקרשים מקצה אל קצה, ורק ראשיו נראים. בתצוגה המלאה הכיסויים מסתירים את הקרשים והבריחים מבחוץ; פתחו את חתך ההיכל כדי לראותם חשופים.',
        citation: `שמות ${hv(26, 15, 30)} ורש״י שם • שבת ${daf(98, 'b')}`,
      },
      cameraAmos: { pos: [-88, 6.5, 18], target: [-110, 4.2, 3.5], fov: 55 },
    },
    {
      id: 'mishkan-coverings',
      en: {
        label: 'The four coverings',
        detail: 'From the inside outwards: the Yeri’os HaMishkan with their woven Cheruvim, the Yeri’os Izim of goat hair, the red-dyed ram skins and the many-coloured Tachash skins. In full view all four layers drape symmetrically at full length, with the goat hair hanging one amah lower on both sides to the top of the silver sockets and trailing on the ground at the back. Open Sanctuary Cutaway (4 Coverings) to roll back the south curtains and step back the skins to inspect each layer.',
        citation: 'Shemos 26:1–14, with Rashi • Shabbos 28a',
      },
      he: {
        label: 'ארבעת הכיסויים',
        detail: 'מבפנים החוצה: יריעות המשכן ובהן כרובים ארוגים, יריעות העזים, עורות אילים מאדמים ועורות תחשים בגוונים רבים. בתצוגה המלאה כל ארבע השכבות תלויות בסימטריה ובאורך מלא — יריעות העזים יורדות אמה אחת נמוך יותר משני הצדדים עד ראש אדני הכסף ונגררות מאחור עד הארץ. במבט חתך ההיכל (4 הכיסויים) היריעות הדרומיות גלולות והעורות מוסטים במדרגות כדי לחשוף כל שכבה.',
        citation: `שמות ${hv(26, 1, 14)} ורש״י שם • שבת ${daf(28, 'a')}`,
      },
      cameraAmos: { pos: [-150, 18, 14], target: [-131.6, 6.5, 1], fov: 55 },
    },
    {
      id: 'mishkan-kodesh',
      en: {
        label: 'Through the Masach',
        detail: 'Past the Masach on its five pillars, the Menorah stands on the south, the Shulchan on the north and the golden altar slightly east of both. The woven Cheruvim of the Yeri’os show overhead.',
        citation: 'Shemos 26:36–37, 25:23–40, 30:1–10 • Yoma 33b',
      },
      he: {
        label: 'דרך המסך',
        detail: 'מעבר למסך ולחמשת עמודיו עומדים המנורה בדרום, השולחן בצפון ומזבח הזהב מעט מזרחה מהם. הכרובים הארוגים ביריעות נראים מלמעלה.',
        citation: `שמות ${hv(26, 36, 37)}, ${hv(25, 23, 40)}, ${hv(30, 1, 10)} • יומא ${daf(33, 'b')}`,
      },
      cameraAmos: { pos: [-99.3, 5, 1.6], target: [ERA_LAYOUT.mishkan.vesselsX, 2.4, 0], fov: 60 },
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
      cameraAmos: { pos: [-119.4, 4.2, 1.4], target: [-124, 1.9, -0.1], fov: 60 },
    },
    {
      id: 'mishkan-altar-kiyor',
      en: {
        label: 'Altar and Kiyor',
        detail: 'The bronze altar of 5 × 5 × 3 amos has four horns and a lattice below its ledge. An earth ramp rises on the south. The copper Kiyor stands slightly south of the line from the altar to the Tent.',
        citation: 'Shemos 27:1–8, 30:18–21 • Zevachim 62a',
      },
      he: {
        label: 'המזבח והכיור',
        detail: 'מזבח הנחושת, 5 על 5 על 3 אמות, יש לו ארבע קרנות ורשת מתחת לכרכוב. כבש עפר עולה בדרום. כיור הנחושת עומד בין המזבח לאוהל, משוך מעט דרומה.',
        citation: `שמות ${hv(27, 1, 8)}, ${hv(30, 18, 21)} • זבחים ${daf(62, 'a')}`,
      },
      cameraAmos: { pos: [-44, 7, 16], target: [-68, 2.5, 1.9], fov: 55 },
    },
    {
      id: 'mishkan-cloud',
      en: {
        label: 'The cloud and the fire',
        detail: 'The cloud covers the Mishkan by day, and from evening until morning it has the look of fire. In the model it stands above the Kodesh HaKodashim. Set the light to Twilight to see the fire.',
        citation: 'Shemos 40:34–38 • Bamidbar 9:15–16',
      },
      he: {
        label: 'הענן והאש',
        detail: 'הענן מכסה את המשכן ביום, ומן הערב עד הבוקר הוא כמראה אש. בדגם הוא עומד מעל קודש הקדשים. כדי לראות את האש יש לבחור בתאורת דמדומים.',
        citation: `שמות ${hv(40, 34, 38)} • במדבר ${hv(9, 15, 16)}`,
      },
      cameraAmos: { pos: [-52, 8, 44], target: [-114, 24, -2], fov: 62 },
    },
    {
      id: 'mishkan-camp',
      en: {
        label: 'The camps of Levi and Yisrael',
        detail: 'The families of Levi camp close round the court: Gershon on the west, Kehas on the south, Merari on the north, and Moshe, Aharon and his sons on the east under Levi’s tri-color Barekes banner (white, black and red). Beyond a broad 2,000-amah open gap (Rashi, Bamidbar 2:2) stand the four tribal Degalim, three tribes per side under proportioned standards matching each tribe’s Choshen stone (including Binyamin’s 12-color Yashfeh): Yehudah east, Reuven south, Ephraim west and Dan north. Switch between Bamidbar Rabbah 2:7 woven emblems and Rashi’s solid dyed cloths in Shittos. The tent shapes, counts and banner heights are a reconstruction.',
        citation: 'Bamidbar 2:1–34, 3:23–38 • Rashi on Bamidbar 2:2 • Bamidbar Rabbah 2:7',
      },
      he: {
        label: 'מחנה לוויה ומחנה ישראל',
        detail: 'משפחות הלוויים חונות סמוך לחצר: גרשון במערב, קהת בדרום, מררי בצפון ומשה, אהרן ובניו במזרח תחת דגל לוי בן שלושת הצבעים (אבן ברקת: לבן, שחור ואדום). מעבר למרווח פתוח של אלפיים אמה (רש״י, במדבר ב, ב) חונים ארבעת הדגלים, שלושה שבטים בכל צד תחת דגליהם המידתיים בצבעי אבני החושן (כולל ישפה של בנימין בשנים עשר צבעים): יהודה במזרח, ראובן בדרום, אפרים במערב ודן בצפון. ניתן לעבור בשיטות בין סמלי במדבר רבה ב, ז לבין המפות הצבועות בלבד לפי רש״י. צורת האוהלים, מספרם וגובה הדגלים הם שחזור.',
        citation: `במדבר ${hv(2, 1, 34)}, ${hv(3, 23, 38)} • רש״י על במדבר ${hv(2, 2)} • במדבר רבה ${hv(2, 7)}`,
      },
      cameraAmos: { pos: [2050, 2950, 2450], target: [-89, 0, 0], fov: 60 },
    },
  ],
}

const shiloh = ERA_LAYOUT.shiloh
const ezra = ERA_LAYOUT.bayis_sheni_ezra

const SHILOH: TempleEraSpec = {
  id: 'shiloh',
  en: {
    name: 'Mishkan Shiloh',
    subtitle: 'Beis Avanim · a stone house under the Yeri’os',
    period: '369 years, from the move out of Gilgal until the days of Eli HaKohen',
    footprint: 'The model retains the Mishkan’s 100 × 50-amah court and surrounds it with a low stone wall.',
    sanctuarySize: 'The 30 × 10-amah plan follows the Mishkan. Dressed stone replaces the gilded Kerashim. Woven curtains and goat hair span the walls without a wood or stone ceiling.',
    altarSize: 'Shown as a hollow bronze altar filled with stones, following Rabbi Nasan, with a ramp of stone. Rabbi Eliezer ben Yaakov says that the altar was of stone. The model uses the Mishkan’s 5 × 5 × 3 amos.',
    laver: 'The copper Kiyor stands slightly south of the line from the altar to the sanctuary entrance.',
    aronStatus: 'The Aron HaBris stands behind the Paroches, under the curtains of the Mishkan.',
    courtyardLayout: 'One court with an eastern gate. Kodshei Kodashim were eaten “inside the hangings”, and Kodashim Kalim and Maaser Sheni wherever Shiloh was in sight.',
    summary: 'Channah prayed near the doorway where Eli sat. Inside, the Menorah, Shulchan and Mizbeach HaZahav stand beneath the woven canopy. In the model, terraced hills with vineyards, olive groves and a village surround the court.',
    citations: [
      { work: 'Shmuel I', ref: '1:9–13, 3:3, 4:4', note: 'Eli at the doorpost, Channah’s prayer and the Aron at Shiloh' },
      { work: 'Zevachim', ref: '112b, 118a–b', note: 'Stone walls, curtains, the limit of sight and 369 years' },
      { work: 'Megillah', ref: '10a', note: 'Eating within sight of Shiloh' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '1:2', note: 'The move from Gilgal and the sanctuary without a ceiling' },
      { work: 'Zevachim', ref: '61b', note: 'Stone and bronze accounts of the altar' },
    ],
  },
  he: {
    name: 'משכן שילה',
    subtitle: 'בית אבנים ויריעות המשכן מעליו',
    period: '369 שנה, מן המעבר מגלגל ועד ימי עלי הכהן',
    footprint: 'בדגם חצר במידות חצר המשכן, 100 על 50 אמה, וסביבה חומת אבן נמוכה.',
    sanctuarySize: 'אורך הבית בדגם 30 אמה ורוחבו 10 אמות כמידות המשכן. אבני גזית באו במקום הקרשים מצופי הזהב. יריעות המשכן ויריעות העזים נפרשו מעל הכתלים ללא תקרת עץ או אבן.',
    altarSize: 'לשיטת רבי נתן היה המזבח של נחושת, חלול ומלא אבנים, וכך הוא בדגם, עם כבש אבן. לדברי רבי אליעזר בן יעקב היה המזבח של אבנים. מידותיו בדגם כמידות מזבח המשכן, 5 על 5 על 3 אמות.',
    laver: 'כיור הנחושת עומד בין המזבח לפתח ההיכל, משוך מעט דרומה.',
    aronStatus: 'ארון הברית ניצב מעבר לפרוכת, תחת יריעות המשכן.',
    courtyardLayout: 'חצר אחת ושערה במזרח. קודשי קודשים נאכלו לפנים מן הקלעים, וקודשים קלים ומעשר שני בכל מקום שממנו נראתה שילה.',
    summary: 'חנה התפללה ליד הפתח שבו ישב עלי. בתוך הבית עומדים המנורה, השולחן ומזבח הזהב תחת היריעות. בדגם מקיפים את החצר הרים מדורגים ובהם כרמים, עצי זית וכפר.',
    citations: [
      { work: 'שמואל א׳', ref: 'א׳:ט׳–י״ג, ג׳:ג׳, ד׳:ד׳', note: 'עלי ליד המזוזה, תפילת חנה והארון בשילה' },
      { work: 'זבחים', ref: 'קי״ב ע״ב, קי״ח ע״א–ע״ב', note: 'בית אבנים, יריעות, דין כל הרואה ומניין שנות שילה' },
      { work: 'מגילה', ref: 'י׳ ע״א', note: 'אכילה בכל הרואה' },
      { work: 'רמב״ם הלכות בית הבחירה', ref: 'א׳:ב׳', note: 'המעבר מגלגל ובניין הבית בלא תקרה' },
      { work: 'זבחים', ref: 'ס״א ע״ב', note: 'המחלוקת על מזבח האבן ומזבח הנחושת' },
    ],
  },
  overviewCameraAmos: { pos: [2, 30, 62], target: [-95, 5, -4], fov: 52 },
  highlights: [
    {
      id: 'shiloh-walls',
      en: { label: 'Stone beneath the curtains', detail: 'A fixed house of dressed stone, without a ceiling of wood or stone. The Yeri’os of the Mishkan and the goat hair are stretched over it on cords. In the model the goat hair is drawn back to the west, so that the woven Cheruvim show.', citation: 'Mishnah Zevachim 14:6 · Zevachim 118a · Beis HaBechirah 1:2' },
      he: { label: 'אבנים מתחת ליריעות', detail: 'בית קבוע של אבני גזית, בלי תקרה של עץ או אבן. יריעות המשכן ויריעות העזים מתוחות מעליו על מיתרים. בדגם יריעות העזים מוסטות מערבה, כדי שהכרובים הארוגים ייראו.', citation: 'משנה זבחים י״ד:ו׳ · זבחים קי״ח ע״א · בית הבחירה א׳:ב׳' },
      cameraAmos: { pos: [-88, 17, 27], target: [-113, 6, 3], fov: 53 },
    },
    {
      id: 'shiloh-doorpost',
      en: { label: 'Eli at the doorpost', detail: 'As Channah prayed silently, Eli watched her lips from his seat beside the doorpost of the Heichal. The model sets his seat outside the court, by the doorpost of its gate.', citation: 'Shmuel I 1:9–13' },
      he: { label: 'עלי על מזוזת ההיכל', detail: 'חנה דיברה על לבה ועלי הביט בשפתיה ממושבו ליד מזוזת ההיכל. בדגם הכיסא עומד מחוץ לחצר, ליד מזוזת השער שלה.', citation: 'שמואל א׳ א׳:ט׳–י״ג' },
      cameraAmos: { pos: [-25, 5, -3.5], target: [SHILOH_ELI_SEAT.x - 0.5, 3, SHILOH_ELI_SEAT.z - 1], fov: 52 },
    },
    {
      id: 'shiloh-court',
      en: { label: 'Within sight of Shiloh', detail: 'The priests ate Kodshei Kodashim inside the court. Beyond the wall, the rule for Kodashim Kalim depended on the view back to Shiloh.', citation: 'Mishnah Zevachim 14:6 · Zevachim 118a' },
      he: { label: 'בכל הרואה', detail: 'הכהנים אכלו קודשי קודשים בחצר. מחוץ לחצר הותרה אכילת קודשים קלים בכל מקום שממנו נראתה שילה.', citation: 'משנה זבחים י״ד:ו׳ · זבחים קי״ח ע״א' },
      cameraAmos: { pos: [-28, 24, -35], target: shiloh.kiyor, fov: 59 },
    },
    {
      id: 'shiloh-vessels',
      en: { label: 'The vessels of the Mishkan', detail: 'Walls of stone take the place of the golden boards. The Menorah, the Shulchan, the golden altar and the Paroches are those of the Mishkan, with only the woven Yeri’os overhead.', citation: 'Shemos 26:35, 40:22–27 · Zevachim 118a' },
      he: { label: 'כלי המשכן', detail: 'כותלי אבן באו במקום קרשי הזהב. המנורה, השולחן, מזבח הזהב והפרוכת הם של המשכן, ומעליהם רק היריעות הארוגות.', citation: 'שמות כ״ו:ל״ה, מ׳:כ״ב–כ״ז · זבחים קי״ח ע״א' },
      cameraAmos: { pos: [-101.2, 4.8, 0.5], target: [shiloh.vesselsX, 2.4, 0], fov: 62 },
    },
    {
      id: 'shiloh-aron',
      en: { label: 'The Aron at Shiloh', detail: 'The account of Shmuel’s call places the Aron in the sanctuary. Later it was carried out of Shiloh.', citation: 'Shmuel I 3:3, 4:4' },
      he: { label: 'הארון בשילה', detail: 'בסיפור קריאת שמואל נאמר שארון האלוקים היה בהיכל. לימים הוציאו את הארון משילה.', citation: 'שמואל א׳ ג׳:ג׳, ד׳:ד׳' },
      cameraAmos: { pos: [-120, 3.4, 1.3], target: [shiloh.aron[0], 1.8, 0], fov: 58 },
    },
    {
      id: 'shiloh-hills',
      en: { label: 'The hills round Shiloh', detail: 'Shiloh lies north of Beis El. The verses tell of its vineyards, and of the daughters of Shiloh who went out to dance. The terraces, the olive groves and the village in the model are a reconstruction.', citation: 'Shoftim 21:19–21' },
      he: { label: 'ההרים סביב שילה', detail: 'שילה שוכנת מצפון לבית אל. הפסוקים מספרים על כרמיה ועל בנות שילה שיצאו לחול במחולות. המדרגות, עצי הזית והכפר שבדגם הם שחזור.', citation: 'שופטים כ״א:י״ט–כ״א' },
      cameraAmos: { pos: [-40, 34, 96], target: [-210, 12, -30], fov: 58 },
    },
  ],
}

const GIVON: TempleEraSpec = {
  id: 'givon',
  en: {
    ...MISHKAN.en,
    name: 'Bamah Gedolah · Givon',
    subtitle: 'Moshe’s tent and Betzalel’s altar in the hills of Binyamin',
    period: '44 years after 13 at Nov · about 881–837 BCE in the traditional chronology',
    footprint: 'Linen hangings enclose a court of 100 × 50 amos.',
    courtyardLayout: 'In the years of Nov and Givon, private altars were permitted. Kodashim Kalim could be eaten in all the towns of Israel.',
    aronStatus: 'The inner room is empty. David brought the Aron to a tent in Ir David, Jerusalem.',
    summary: 'Tzadok and his fellow Kohanim offer the Tamid here. Heiman and Yedusun lead the music. Shlomo comes here to offer a thousand Olos and asks for an understanding heart.',
    citations: [
      { work: 'Melachim I', ref: '3:4–15', note: 'Shlomo’s offerings and dream' },
      { work: 'Divrei HaYamim II', ref: '1:3–6', note: 'Tent and bronze altar at Givon, Aron in Jerusalem' },
      { work: 'Divrei HaYamim I', ref: '16:37–42, 21:29', note: 'Tzadok and the daily service' },
      { work: 'Mishnah Zevachim', ref: '14:7', note: 'Private altars permitted' },
      { work: 'Zevachim', ref: '118b', note: '57 years together · Yerushalmi Megillah 1, end, divides them into 13 and 44' },
    ],
  },
  he: {
    ...MISHKAN.he,
    name: 'הבמה הגדולה · גבעון',
    subtitle: 'אוהל משה ומזבח בצלאל בהרי בנימין',
    period: '44 שנה לאחר 13 שנה בנוב · בערך 881–837 לפני הספירה לפי מניין חז״ל',
    footprint: 'קלעי שש מקיפים חצר של 100 על 50 אמה.',
    courtyardLayout: 'בימי נוב וגבעון הותרו הבמות. קודשים קלים נאכלו בכל ערי ישראל.',
    aronStatus: 'קודש הקודשים ריק. דוד העלה את הארון לאוהל בעיר דוד בירושלים.',
    summary: 'צדוק ואחיו הכהנים מקריבים כאן את התמיד. הימן וידותון מנצחים על השיר. שלמה בא לכאן להעלות אלף עולות ומבקש לב שומע.',
    citations: [
      { work: 'מלכים א׳', ref: 'ג׳, ד׳–ט״ו', note: 'קרבנות שלמה וחלומו' },
      { work: 'דברי הימים ב׳', ref: 'א׳, ג׳–ו׳', note: 'האוהל ומזבח הנחושת בגבעון והארון בירושלים' },
      { work: 'דברי הימים א׳', ref: 'ט״ז, ל״ז–מ״ב; כ״א, כ״ט', note: 'צדוק ועבודת התמיד' },
      { work: 'משנה זבחים', ref: 'י״ד, ז׳', note: 'היתר הבמות' },
      { work: 'זבחים', ref: 'קי״ח ע״ב', note: '57 שנה יחד · בירושלמי מגילה סוף פרק א׳ נחלקו לשלוש עשרה ולארבעים וארבע' },
    ],
  },
  overviewCameraAmos: { pos: [-12, 42, 75], target: [-89, 3, 4], fov: 49 },
  highlights: [
    {
      id: 'givon-tent', cameraAmos: { pos: [-78, 14, -25], target: [-112, 5, 0], fov: 48 },
      en: { label: 'Moshe’s Ohel Moed', detail: 'Gilded boards stand in silver sockets under the four coverings.', citation: 'Shemos 26 · Divrei HaYamim II 1:3' },
      he: { label: 'אוהל מועד של משה', detail: 'קרשים מצופי זהב עומדים באדני כסף מתחת לארבעה כיסויים.', citation: 'שמות כ״ו · דברי הימים ב׳ א׳, ג׳' },
    },
    {
      id: 'givon-altar', cameraAmos: { pos: [-46, 9, -12], target: [-59, 2, 0], fov: 51 },
      en: { label: 'Betzalel’s altar', detail: 'A hollow bronze-clad frame filled with earth. The fire burns continually.', citation: 'Shemos 27:1–8 · Divrei HaYamim II 1:5' },
      he: { label: 'מזבח בצלאל', detail: 'המזבח חלול, מצופה נחושת ומלא אדמה. אש תמיד תוקד עליו.', citation: 'שמות כ״ז, א׳–ח׳ · דברי הימים ב׳ א׳, ה׳' },
    },
    {
      id: 'givon-song', cameraAmos: { pos: [-55, 5, -14], target: [-47, 2, -14], fov: 60 },
      en: { label: 'Tzadok and the musicians', detail: 'The Levi’im accompany the song. The Kohanim sound silver trumpets.', citation: 'Divrei HaYamim I 16:39–42 · Bamidbar 10:8' },
      he: { label: 'צדוק והמשוררים', detail: 'הלויים מלווים את השיר והכהנים תוקעים בחצוצרות כסף.', citation: 'דברי הימים א׳ ט״ז, ל״ט–מ״ב · במדבר י׳, ח׳' },
    },
    {
      id: 'givon-kodesh', cameraAmos: { pos: [-104, 4.4, 0], target: [-112, 2, 0], fov: 60 },
      en: { label: 'The Kodesh', detail: 'The Menorah stands south, the Shulchan north, and the incense altar between them, a little to the east.', citation: 'Shemos 26:35 · Yoma 33b' },
      he: { label: 'הקודש', detail: 'המנורה בדרום, השולחן בצפון ומזבח הקטורת ביניהם, משוך מעט למזרח.', citation: 'שמות כ״ו, ל״ה · יומא ל״ג ע״ב' },
    },
    {
      id: 'givon-empty', cameraAmos: { pos: [-120.3, 3.6, 0.7], target: [-126, 2.7, -1], fov: 73 },
      en: { label: 'Why is the inner room empty?', detail: 'David brought the Aron to Jerusalem. The public altar remained at Givon while private altars were permitted.', citation: 'Divrei HaYamim II 1:4 · Mishnah Zevachim 14:7' },
      he: { label: 'מדוע קודש הקודשים ריק?', detail: 'דוד העלה את הארון לירושלים. במת הציבור נותרה בגבעון בימי היתר הבמות.', citation: 'דברי הימים ב׳ א׳, ד׳ · משנה זבחים י״ד, ז׳' },
    },
    {
      id: 'givon-pool', cameraAmos: { pos: [-94, 20, 146], target: [-120, -11, 119], fov: 60 },
      en: { label: 'Great Pool · Archaeological Context', detail: 'A spiral stair descends through the limestone at el-Jib. Its position relative to the Mishkan is illustrative.', citation: 'J. Pritchard · 1956–1962' },
      he: { label: 'הבריכה הגדולה · הקשר ארכאולוגי', detail: 'גרם מדרגות לולייני יורד בסלע הגיר באל־ג׳יב. מיקומו ביחס למשכן הוא להמחשה.', citation: 'ג׳ פריצ׳רד · 1956–1962' },
    },
  ],
}

const first = ERA_LAYOUT.bayis_rishon
const RISHON: TempleEraSpec = {
  id: 'bayis_rishon',
  en: {
    name: 'Bayis Rishon',
    subtitle: 'King Solomon’s First Beis HaMikdash',
    period: 'Begun in 2928; it stood 410 years until the 9th of Av 3338 (Yoma 9a)',
    footprint: 'The Tanach gives no size for the courts. It names an inner court of three rows of hewn stone and a row of cedar beams, and a great court around it. The model borrows the later 187 × 135 amos plan only for scale.',
    sanctuarySize: 'House 60 × 20 × 30 amos (28.8 × 9.6 × 14.4 m): Heichal 40, Devir 20 × 20 × 20. The Ulam is 20 wide and 10 deep.',
    altarSize: 'An altar of whole unhewn stones, 28 × 28 amos at its base and 10 high (13.4 × 13.4 × 4.8 m). It steps in to a Mekom HaMa’arachah of 20 × 20, the measure in Divrei HaYamim (Rabbi Yose, Middos 3:1).',
    laver: 'The Yam Shel Shlomo, 10 amos across and 5 high, rests on 12 bronze oxen; ten wheeled Mechonos with basins stand beside it.',
    aronStatus: 'The Aron stands under the wings of two Cheruvim of olive wood, each 10 amos high, that Solomon made.',
    courtyardLayout: 'Inner and great courts walled in dressed stone and cedar beams. Five Mechonos stand on the right of the House and five on the left; the Yam is south-east.',
    summary: 'A house of stone, cedar and gold with Yachin and Boaz before the Ulam. Shlomo adds ten Menoros and ten Shulchanos to those of Moshe, and three storeys of Yatzi’a wrap the sides and rear.',
    citations: [
      { work: 'I Melachim', ref: '6:1–38', note: 'House 60 × 20 × 30, Ulam, Yatzi’a of 5, 6 and 7 amos, Devir 20 × 20 × 20, Cheruvim' },
      { work: 'I Melachim', ref: '7:15–51', note: 'Yachin and Boaz, the Yam, ten Mechonos, ten Menoros and ten Shulchanos' },
      { work: 'II Divrei HaYamim', ref: '3:1–4:22', note: 'Parallel account; the altar of 20 × 20 × 10 amos, measured at the place of the pyre' },
      { work: 'Mishnah Middos', ref: '3:1', note: 'Rabbi Yose: the first altar was 28 × 28 at its base and stepped in to a pyre of 20 × 20' },
      { work: 'Zevachim', ref: '59a, 61b', note: 'Shlomo’s altar of stone and its 28 × 28 amos' },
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
    altarSize: 'מזבח של אבנים שלמות, 28 על 28 אמה ביסודו וגובהו 10 אמות (13.4 על 13.4 על 4.8 מ׳). הוא כונס ועולה עד מקום המערכה, 20 על 20 אמה, כמידה שבדברי הימים (רבי יוסי, מידות ג׳:א׳).',
    laver: 'ים שלמה, רחבו 10 אמות וגובהו 5, עומד על 12 בקר נחושת; לצדו עשר מכונות על גלגלים ועליהן כיורות.',
    aronStatus: 'הארון עומד תחת כנפי שני כרובי עץ שמן שעשה שלמה, גובה כל אחד 10 אמות.',
    courtyardLayout: 'חצר פנימית וחצר גדולה מוקפות חומה של גזית וכרתות ארזים. חמש מכונות מימין לבית וחמש משמאלו; הים בדרום־מזרח.',
    summary: 'בית של אבן, ארז וזהב ולפניו יכין ובעז. שלמה מוסיף עשר מנורות ועשרה שולחנות על כלי משה, ושלוש קומות של יציע מקיפות את הצדדים ואת האחור.',
    citations: [
      { work: 'מלכים א', ref: hv(6, 1, 38), note: 'הבית 60 על 20 על 30, אולם, יציע של 5, 6 ו־7 אמות, דביר 20 על 20 על 20, כרובים' },
      { work: 'מלכים א', ref: hv(7, 15, 51), note: 'יכין ובעז, הים, עשר מכונות, עשר מנורות ועשרה שולחנות' },
      { work: 'דברי הימים ב', ref: `${hv(3, 1)}–${hv(4, 22)}`, note: 'סיפור מקביל; המזבח 20 על 20 על 10 אמות, לפי מידת מקום המערכה' },
      { work: 'משנה מידות', ref: hv(3, 1), note: 'רבי יוסי: מתחילה היה המזבח 28 על 28 אמה ביסודו, וכונס ועולה עד מקום מערכה של 20 על 20' },
      { work: 'זבחים', ref: `${daf(59, 'a')}, ${daf(61, 'b')}`, note: 'מזבח האבנים של שלמה ומידתו 28 על 28 אמה' },
      { work: 'ירמיהו', ref: hv(52, 20, 23), note: 'גובה העמודים 18 אמה והיקפם 12 אמה' },
      { work: 'עירובין', ref: daf(14, 'a'), note: 'קיבול הים בשני הסיפורים' },
    ],
  },
  overviewCameraAmos: { pos: [62, 38, 66], target: [-58, 9, 2], fov: 50 },
  highlights: [
    {
      id: 'rishon-yachin-boaz',
      en: {
        label: 'Yachin and Boaz',
        detail: 'Two bronze pillars, 18 amos high and 12 round, stand before the Ulam, Yachin on the right and Boaz on the left. Each carries a 5-amah capital that opens like a lily, with a net, seven braided chains and 200 pomegranates in two rows.',
        citation: 'I Melachim 7:15–22, 7:42 • Yirmiyahu 52:21',
      },
      he: {
        label: 'יכין ובעז',
        detail: 'שני עמודי נחושת, גובה כל אחד 18 אמה והיקפו 12, עומדים לפני האולם, יכין מימין ובעז משמאל. על כל עמוד כותרת של 5 אמות הנפתחת כשושן, ובה שבכה, שבע שרשרות ו־200 רמונים בשני טורים.',
        citation: `מלכים א ${hv(7, 15, 22)}, ${hv(7, 42)} • ירמיהו ${hv(52, 21)}`,
      },
      cameraAmos: { pos: [-20, 16, 38], target: [-55, 14, 0], fov: 55 },
    },
    {
      id: 'rishon-yam',
      en: {
        label: 'Yam Shel Shlomo',
        detail: 'The Yam measures 10 amos across. Its lower three amos are square and its upper two are round. Two rows of Peka’im encircle it below the lily-shaped brim. It rests on twelve oxen in four groups of three that face north, west, south and east. Their hindquarters face inward.',
        citation: 'I Melachim 7:23–26 • II Divrei HaYamim 4:2–5 • Eruvin 14b',
      },
      he: {
        label: 'ים שלמה',
        detail: 'רוחב הים המוצק עשר אמות. שלוש אמותיו התחתונות מרובעות ושתיים העליונות עגולות. שפתו כפרח שושן ומתחתיה שני טורי פקעים. הוא עומד על שנים עשר בקר בארבע חבורות של שלושה הפונים צפונה, מערבה, דרומה ומזרחה, ואחוריהם פנימה.',
        citation: `מלכים א ${hv(7, 23, 26)} • דברי הימים ב ${hv(4, 2, 5)} • עירובין ${daf(14, 'b')}`,
      },
      cameraAmos: { pos: [-23, 9, 56], target: [-38, 5, 46], fov: 55 },
    },
    {
      id: 'rishon-altar',
      en: {
        label: 'The altar of Shlomo',
        detail: 'The altar of whole unhewn stones took the place of the bronze altar. Its base is 28 × 28 amos. It steps in through a Sovev of 26 × 26 and a tier of 24 × 24 to a Mekom HaMa’arachah of 20 × 20, and it is 10 amos high with its horns. The smoke rises straight up. A smooth ramp without steps rises from the south.',
        citation: 'II Divrei HaYamim 4:1 and Rashi • Middos 3:1 • Zevachim 59a, 61b • Beis HaBechirah 1:13–14',
      },
      he: {
        label: 'מזבח שלמה',
        detail: 'מזבח של אבנים שלמות נעשה תחת מזבח הנחושת. יסודו 28 על 28 אמה, והוא כונס ועולה דרך סובב של 26 על 26 ומקום הקרנות של 24 על 24 עד מקום המערכה, 20 על 20 אמה. גובהו עם הקרנות 10 אמות. העשן עולה ישר, וכבש חלק בלי מעלות עולה מן הדרום.',
        citation: `דברי הימים ב ${hv(4, 1)} ורש״י שם • מידות ${hv(3, 1)} • זבחים ${daf(59, 'a')}, ${daf(61, 'b')} • בית הבחירה ${hv(1, 13, 14)}`,
      },
      cameraAmos: { pos: [18, 18, 28], target: [-13, 6, 2], fov: 55 },
    },
    {
      id: 'rishon-mechonos',
      en: {
        label: 'The ten Mechonos',
        detail: 'Ten stands of 4 × 4 × 3 amos on bronze wheels each carry a basin of 40 bath. Lions, oxen and Cheruvim stand on their panels. Five are on the right of the House and five on the left.',
        citation: 'I Melachim 7:27–39 • II Divrei HaYamim 4:6',
      },
      he: {
        label: 'עשר המכונות',
        detail: 'עשר מכונות של 4 על 4 על 3 אמות על אופני נחושת, וכל אחת נושאת כיור של 40 בת. על מסגרותיהן אריות, בקר וכרובים. חמש מימין לבית וחמש משמאלו.',
        citation: `מלכים א ${hv(7, 27, 39)} • דברי הימים ב ${hv(4, 6)}`,
      },
      cameraAmos: { pos: [-28, 9, 34], target: [-48, 3, 28], fov: 55 },
    },
    {
      id: 'rishon-heichal',
      en: {
        label: 'Shlomo’s ten Menoros and ten Shulchanos',
        detail: 'In the western half of the Heichal, all eleven Menoros stand in the south and all eleven Shulchanos in the north. Shlomo placed five on each side of Moshe’s Menorah and five on each side of his Shulchan.',
        citation: 'I Melachim 7:48–49 • II Divrei HaYamim 4:7–8 • Menachos 98b–99a',
      },
      he: {
        label: 'עשר מנורות ועשרה שולחנות של שלמה',
        detail: 'בחציו המערבי של ההיכל עומדות כל אחת עשרה המנורות בדרום וכל אחד עשר השולחנות בצפון. חמש מנורות מכל צד של מנורת משה וחמישה שולחנות מכל צד של שולחנו.',
        citation: `מלכים א ${hv(7, 48, 49)} • דברי הימים ב ${hv(4, 7, 8)} • מנחות ${daf(98, 'b')}–${daf(99, 'a')}`,
      },
      cameraAmos: { pos: [-76, 9, 3], target: [first.vesselsX, 3, 0], fov: 62 },
    },
    {
      id: 'rishon-cheruvim',
      en: {
        label: 'Solomon’s Cheruvim',
        detail: 'Two olive-wood Cheruvim, each 10 amos high and gold-plated, span the 20 amos of the Devir. Their outer wings touch the walls, and their inner wings meet in the middle above the Aron. They stand upright and face the House.',
        citation: 'I Melachim 6:23–28, 8:6–7 • II Divrei HaYamim 3:10–13',
      },
      he: {
        label: 'כרובי שלמה',
        detail: 'שני כרובי עץ שמן מצופי זהב, גובה כל אחד 10 אמות, ממלאים את 20 אמות הדביר. כנפיהם החיצוניות נוגעות בקירות והפנימיות נפגשות באמצע מעל הארון. הם עומדים על רגליהם ופניהם לבית.',
        citation: `מלכים א ${hv(6, 23, 28)}, ${hv(8, 6, 7)} • דברי הימים ב ${hv(3, 10, 13)}`,
      },
      cameraAmos: { pos: [-114.2, 6.2, 0], target: [-126, 6.9, 0], fov: 70 },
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
      cameraAmos: { pos: [-42, 39, -59], target: [-92, 13, -11], fov: 55 },
    },
    {
      id: 'rishon-courts',
      en: {
        label: 'The gates of the courts',
        detail: 'Three rows of dressed stone and a row of cedar beams wall in each court, and the doors of the gates are plated with bronze. Pots, shovels and bowls of burnished bronze stand by the altar. The volutes on the piers follow stones from the days of the kings of Yehudah.',
        citation: 'I Melachim 6:36, 7:12, 7:45 • II Divrei HaYamim 4:9, 4:16',
      },
      he: {
        label: 'שערי החצרות',
        detail: 'שלושה טורי גזית וטור כרתות ארזים מקיפים כל חצר, ודלתות השערים מצופות נחושת. ליד המזבח סירות, יעים ומזרקות של נחושת ממורט. הכותרות שעל האומנות נעשו כדוגמת אבנים מימי מלכי יהודה.',
        citation: `מלכים א ${hv(6, 36)}, ${hv(7, 12)}, ${hv(7, 45)} • דברי הימים ב ${hv(4, 9)}, ${hv(4, 16)}`,
      },
      cameraAmos: { pos: [112, 15, 22], target: [70, 4, -4], fov: 52 },
    },
  ],
}

const EZRA: TempleEraSpec = {
  id: 'bayis_sheni_ezra',
  en: {
    name: 'Bayis Sheni · Pre-Herod (Binyan Olei Bavel)',
    subtitle: 'Zerubavel, Ezra and the return from Bavel',
    period: 'From the return to Jerusalem through the Hasmoneans, before Herod rebuilt the House. The model uses a schematic span of about 400 years. Avodah Zarah 9a counts 317 years before the Herodian dynasty.',
    footprint: 'The model borrows the later court sizes of 187 × 135 and 135 × 135 amos, and the 500 × 500 amos of the Mishnah for Har HaBayis. The extent of the early enclosure is uncertain.',
    sanctuarySize: 'The decree in Ezra gives 60 amos of height and 60 of breadth (28.8 × 28.8 m). The outer walls are of unbroken stone. The course of new timber for every three of great stones lines the inside.',
    altarSize: 'The returnees extended the earlier 28 × 28-amah base to 32 × 32. The hearth rises 53 tefachim above the court and the horns reach 58 tefachim. The ramp is on the south.',
    laver: 'A simple Kiyor stands south of the axis between the altar and the Ulam.',
    aronStatus: 'The Devir already lacked the Aron. The Even HaShtiyah rose three fingerbreadths above the floor.',
    courtyardLayout: 'Plain walls enclose the Azarah and Ezras Nashim. A wall of field stones with five simple gates encloses Har HaBayis, and the Soreg is of wood. Herod’s retaining walls, Royal Stoa and marble colonnades are not there yet.',
    summary: 'The returnees restored the daily offerings before laying the foundations of the House. The model combines the early building with the later Hasmonean restoration of the golden Menorah.',
    citations: [
      { work: 'Ezra', ref: '3:2–7, 6:3–4', note: 'Offerings, cedar from Lebanon, dimensions and masonry' },
      { work: 'Chaggai', ref: '2:3', note: 'Memories of the glory of the First House' },
      { work: 'Rashi on Ezra', ref: '6:4', note: 'The course of new wood was on the inside, as Shlomo had made it' },
      { work: 'Rambam, Hilchos Beis HaBechirah', ref: '1:4, 1:9, 2:3–4', note: 'The returnees used the earlier plan and elements of Yechezkel’s vision; no wood stands out in the Azarah' },
      { work: 'Zevachim', ref: '61b', note: 'The extension of the altar to the south and west' },
      { work: 'Yoma', ref: '5:2', note: 'The stone in the absence of the Aron' },
      { work: 'Menachos', ref: '28b', note: 'The Hasmonean Menorah' },
    ],
  },
  he: {
    name: 'בית שני · בנין עולי בבל',
    subtitle: 'זרובבל, עזרא ושיבת ציון',
    period: 'משיבת ציון ועד תום ימי החשמונאים, לפני חידוש הבית בידי הורדוס. בדגם הוקצו לתקופה כ־400 שנה. לפי מניין השנים בעבודה זרה ט׳ ע״א עברו 317 שנים עד מלכות בית הורדוס.',
    footprint: 'העזרות בדגם בנויות לפי המידות המאוחרות, 187 על 135 אמה ו־135 על 135 אמה, והר הבית לפי המשנה, 500 על 500 אמה. היקף המתחם הקדום אינו ידוע בוודאות.',
    sanctuarySize: 'בצו המובא בספר עזרא גובה הבית 60 אמה ורוחבו 60 אמה (28.8 על 28.8 מ׳). הכתלים מבחוץ אבן רצופה. נדבך העץ החדש שלכל שלושה נדבכי אבנים גדולות נתון מבפנים.',
    altarSize: 'עולי בבל הרחיבו את בסיס המזבח מ־28 על 28 אמה ל־32 על 32 אמה. גובה גג המזבח 53 טפחים מעל העזרה וגובה הקרנות עד 58 טפחים. הכבש מדרום.',
    laver: 'כיור פשוט עומד בין האולם למזבח, משוך מעט דרומה.',
    aronStatus: 'כבר בימי עולי בבל לא היה ארון בדביר. אבן השתייה בלטה שלוש אצבעות מעל הרצפה.',
    courtyardLayout: 'כתלים פשוטים מקיפים את העזרה ואת עזרת הנשים. חומה של אבני שדה ובה חמישה שערים פשוטים מקיפה את הר הבית, והסורג עשוי עץ. חומות התמך, הסטיו המלכותי ושדרות עמודי השיש של הורדוס טרם נבנו.',
    summary: 'עולי בבל חידשו את הקרבת התמיד עוד בטרם נוסד הבית. בדגם מוצגת במבנה הקדום גם מנורת הזהב שחידשו החשמונאים בדורות מאוחרים יותר.',
    citations: [
      { work: 'עזרא', ref: 'ג׳:ב׳–ז׳, ו׳:ג׳–ד׳', note: 'הקרבנות, ארזי הלבנון, מידות הבית ונדבכיו' },
      { work: 'חגי', ref: 'ב׳:ג׳', note: 'זיכרון כבודו של הבית הראשון' },
      { work: 'רש״י על עזרא', ref: 'ו׳:ד׳', note: 'נדבך העץ החדש היה מבפנים, כמו שעשה שלמה' },
      { work: 'רמב״ם הלכות בית הבחירה', ref: 'א׳:ד׳, א׳:ט׳, ב׳:ג׳–ד׳', note: 'עולי בבל שילבו בתבנית הבית הראשון פרטים מחזון יחזקאל; אין עץ בולט בעזרה' },
      { work: 'זבחים', ref: 'ס״א ע״ב', note: 'הרחבת המזבח לדרום ולמערב' },
      { work: 'יומא', ref: 'ה׳:ב׳', note: 'אבן השתייה בהיעדר הארון' },
      { work: 'מנחות', ref: 'כ״ח ע״ב', note: 'מנורת החשמונאים' },
    ],
  },
  overviewCameraAmos: { pos: [267, 145, 201], target: [-18, 22, 0], fov: 53 },
  highlights: [
    {
      id: 'ezra-sixty',
      en: { label: 'Before and after Herod', detail: 'Compare the height and front width of the two models. The pre-Herod House measures 60 × 60 amos and the post-Herod House 100 × 100.', citation: 'Ezra 6:3 · Middos 4:6–7 · Bava Basra 3b–4a' },
      he: { label: 'לפני חידוש הבית ואחריו', detail: 'השוו את גובה הבית ואת רוחב חזיתו בשני הדגמים. בבניין עולי בבל 60 על 60 אמה ובבניין הורדוס 100 על 100 אמה.', citation: 'עזרא ו׳:ג׳ · מידות ד׳:ו׳–ז׳ · בבא בתרא ג׳ ע״ב–ד׳ ע״א' },
      cameraAmos: { pos: [-4, 43, -52], target: [ezra.heichalEast - 2, 45, -3], fov: 56 },
    },
    {
      id: 'ezra-timber',
      en: { label: 'Stone outside, cedar within', detail: 'The walls toward the Azarah are of unbroken stone, where a recessed string-course marks every three courses of great stones. The course of new cedar from Lebanon lined the inside, as in the House of Shlomo. No wood may stand out in the Azarah.', citation: 'Ezra 3:7, 6:4 and Rashi · Beis HaBechirah 1:9' },
      he: { label: 'אבן מבחוץ וארז מבפנים', detail: 'הכתלים הפונים לעזרה עשויים אבן רצופה, ופס אבן שקוע מסמן כל שלושה נדבכי אבנים גדולות. נדבך הארז החדש מן הלבנון היה מבפנים, כמו שעשה שלמה. אין בונין עץ בולט בעזרה.', citation: 'עזרא ג׳:ז׳, ו׳:ד׳ ורש״י שם · בית הבחירה א׳:ט׳' },
      cameraAmos: { pos: [-31, 40, 53], target: [-72, 42, 30], fov: 51 },
    },
    {
      id: 'ezra-altar',
      en: { label: 'The altar comes first', detail: 'The returnees offered the Tamid before the House was built. They added four amos along the south and west of the altar.', citation: 'Ezra 3:2–6 · Middos 3:1 · Zevachim 61b' },
      he: { label: 'המזבח תחילה', detail: 'עולי בבל הקריבו את התמיד עוד בטרם נבנה הבית. הם הוסיפו למזבח ארבע אמות מדרום וארבע אמות ממערב.', citation: 'עזרא ג׳:ב׳–ו׳ · מידות ג׳:א׳ · זבחים ס״א ע״ב' },
      cameraAmos: { pos: [13, 48, 38], target: ezra.altar, fov: 59 },
    },
    {
      id: 'ezra-menorah',
      en: { label: 'The Hasmonean Menorah', detail: 'The Sages recount how the Hasmoneans began with iron spits plated in tin. As funds grew, they made a silver Menorah and finally one of gold.', citation: 'Menachos 28b · Rosh Hashanah 24b' },
      he: { label: 'מנורת החשמונאים', detail: 'לדברי חכמים, החשמונאים עשו תחילה מנורה משפודי ברזל מצופים בדיל. כשהעשירו עשו מנורת כסף ולבסוף מנורת זהב.', citation: 'מנחות כ״ח ע״ב · ראש השנה כ״ד ע״ב' },
      cameraAmos: { pos: [-94, 26, 0.5], target: [-100, 24, 6.5], fov: 50 },
    },
    {
      id: 'ezra-stone',
      en: { label: 'The empty Devir', detail: 'On Yom Kippur the Kohen Gadol set the pan of coals on the exposed Even HaShtiyah.', citation: 'Yoma 5:2' },
      he: { label: 'הדביר הריק', detail: 'ביום הכיפורים הניח הכהן הגדול את מחתת הגחלים על אבן השתייה הגלויה.', citation: 'יומא ה׳:ב׳' },
      cameraAmos: { pos: [-117, 26, -3], target: ezra.stone, fov: 48 },
    },
    {
      id: 'ezra-mount',
      en: { label: 'Har HaBayis before Herod', detail: 'A wall of field stones and dressed piers encloses 500 × 500 amos. It has the five gates of the Mishnah, with a picture of Shushan over the eastern one. Burned stones still lie in heaps by the wall, like those that Nechemyah mentions in the city.', citation: 'Middos 1:3, 2:1 · Nechemyah 3:34' },
      he: { label: 'הר הבית לפני הורדוס', detail: 'חומה של אבני שדה ואומנות גזית מקיפה 500 על 500 אמה. בה חמשת השערים שבמשנה, וצורת שושן על השער המזרחי. ליד החומה עוד מונחות ערימות של אבנים שרופות, כמו אלה שמזכיר נחמיה בעיר.', citation: 'מידות א׳:ג׳, ב׳:א׳ · נחמיה ג׳:ל״ד' },
      cameraAmos: { pos: [292, 20, 34], target: [238, 11, 0], fov: 52 },
    },
  ],
}

const second = ERA_LAYOUT.bayis_sheni
const SHENI: TempleEraSpec = {
  id: 'bayis_sheni',
  en: {
    name: 'Bayis Sheni · Post-Herod (Binyan Hordos)',
    subtitle: 'Herod’s Second Beis HaMikdash',
    period: 'From Herod’s rebuilding to the destruction in 3828. Yoma 9a counts 420 years for both phases together.',
    footprint: 'Herod’s retaining enclosure (~488 × 280 m) surrounds the delineated sacred 500 × 500 amah Har HaBayis (240 × 240 m), with the Royal Stoa, Double & Triple Chuldah Gates, Robinson’s Arch, Wilson’s Arch and the Antonia at the north-west corner. The Azarah is 187 × 135 amos and Ezras Nashim 135 × 135.',
    sanctuarySize: 'Heichal 100 amos wide in front, 70 behind and 100 high (48 × 33.6 × 48 m): broad in front and narrow behind, like a lion. Interior Heichal 40 × 20 × 40 amos; Kodesh HaKodashim 20 × 20.',
    altarSize: 'Mizbeach HaOlah 32 × 32 amos at the base (15.4 m), with a 24 × 24 amah pile. The hearth rises 53 tefachim above the court and the horns reach 58 tefachim. Its Kevesh on the south is 32 × 16 amos.',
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
      { work: 'Josephus', ref: 'War 5.5.2, 5.5.8; Antiquities 15.11.5', note: 'The stoas, the warning stones, the Antonia and the Royal Stoa' },
    ],
  },
  he: {
    name: 'בית שני · בנין הורדוס',
    subtitle: 'בית המקדש שבנה הורדוס',
    period: 'מחידוש הבית בידי הורדוס ועד החורבן בשנת 3828. מניין 420 השנים ביומא ט׳ ע״א כולל את שתי התקופות.',
    footprint: 'כתלי התמך של הורדוס (כ־488 על 280 מ׳) מקיפים את ריבוע הר הבית המקודש המסומן של 500 על 500 אמה (240 על 240 מ׳), ובהם הסטיו המלכותי, שערי חולדה הכפול והמשולש, קשת רובינסון, קשת וילסון ומצודת אנטוניה בצפון־מערב. העזרה 187 על 135 אמה ועזרת נשים 135 על 135.',
    sanctuarySize: 'ההיכל רחב 100 אמה בחזית, 70 מאחור וגבוה 100 (48 על 33.6 על 48 מ׳): רחב מלפנים וצר מאחור, כמין ארי. פנים ההיכל 40 על 20 על 40 אמה; קודש הקדשים 20 על 20.',
    altarSize: 'מזבח העולה 32 על 32 אמה בבסיסו (15.4 מ׳), ומקום המערכה 24 על 24 אמה. גובה גג המזבח 53 טפחים מעל העזרה וגובה הקרנות עד 58 טפחים. הכבש בדרום 32 על 16 אמה.',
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
      { work: 'יוסף בן מתתיהו', ref: 'מלחמת היהודים ה׳, ה׳, ב׳ ו־ח׳; קדמוניות היהודים ט״ו, י״א, ה׳', note: 'שדרות העמודים, אבני האזהרה, אנטוניה והסטיו המלכותי' },
    ],
  },
  overviewCameraAmos: { pos: [390, 265, 580], target: [-40, 12, 85], fov: 50 },
  highlights: [
    {
      id: 'sheni-chuldah',
      en: {
        label: 'Sha’arei Chuldah & Southern Wall',
        detail: 'Pilgrims climbed the broad southern steps to the Double Gate (west) and Triple Gate (east) in Herod’s southern retaining wall, ascending through vaulted tunnels beneath the Royal Stoa onto Har HaBayis — aligned 1-to-1 with today’s Huldah Gates.',
        citation: 'Mishnah Middos 1:3, 2:2',
      },
      he: {
        label: 'שערי חולדה והכותל הדרומי',
        detail: 'עולי הרגל עלו במדרגות הרחבות אל השער הכפול במערב והשער המשולש במזרח שבכותל התמך הדרומי של הורדוס, ומהם עלו במעברים מקומרים תחת הסטיו המלכותי אל הר הבית — בחפיפה מלאה לשערי חולדה כיום.',
        citation: `משנה מידות ${mm(1, 3)}, ${mm(2, 2)}`,
      },
      cameraAmos: { pos: [-20, -18, 728], target: [-25, -34, 510], fov: 52 },
    },
    {
      id: 'sheni-soreg',
      en: {
        label: 'Soreg and Chel',
        detail: 'A lattice fence ten handbreadths high, with thirteen breaches, circles the courts. Stones beside the breaches warn in Greek that no foreigner may go further. Inside runs the Chel, 10 amos wide, with twelve steps of half an amah.',
        citation: 'Middos 2:3 • Josephus, War 5.5.2',
      },
      he: {
        label: 'הסורג והחיל',
        detail: 'גדר סורג בגובה עשרה טפחים, ובה שלוש עשרה פרצות, מקיפה את העזרות. אבנים ליד הפרצות מזהירות ביוונית שנכרי לא ייכנס פנימה. לפנים ממנה החיל, רחבו 10 אמות, ובו שתים עשרה מעלות של חצי אמה.',
        citation: `משנה מידות ${mm(2, 3)} • יוסף בן מתתיהו, מלחמת היהודים ה׳, ה׳, ב׳`,
      },
      cameraAmos: { pos: [195, 5.5, 8], target: [176, 1.6, -2], fov: 50 },
    },
    {
      id: 'sheni-nashim',
      en: {
        label: 'Ezras Nashim',
        detail: 'The women’s court is 135 × 135 amos with an unroofed chamber of 40 × 40 in each corner: Nezirim in the south-east, Etzim in the north-east, Metzora’im in the north-west and Beis Shemaniya in the south-west. The gallery round the wall is the Tikun Gadol, for the women at the Simchas Beis HaSho’evah.',
        citation: 'Middos 2:5 • Sukkah 51b',
      },
      he: {
        label: 'עזרת נשים',
        detail: 'עזרת נשים 135 על 135 אמה ובכל פינה לשכה בלא קירוי, 40 על 40: הנזירים בדרום־מזרח, העצים בצפון־מזרח, המצורעים בצפון־מערב ובית שמניה בדרום־מערב. הגזוזטרה סביב הקיר היא התיקון הגדול, לנשים בשמחת בית השואבה.',
        citation: `משנה מידות ${mm(2, 5)} • סוכה ${daf(51, 'b')}`,
      },
      cameraAmos: { pos: [150, 62, 60], target: [88, 6, -4], fov: 58 },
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
        detail: 'The Azarah is 187 × 135 amos. The whitewashed altar stands in the Court of the Priests, with its 32-amah ramp on the south. Six chambers line its north and south walls toward the east. Lishkas HaGazis stands half within the wall and half outside, with a door to the Azarah and a door to the Cheil.',
        citation: 'Middos 3:1–4, 5:1–4 • Yoma 25a',
      },
      he: {
        label: 'העזרה והמזבח',
        detail: 'העזרה 187 על 135 אמה. המזבח המסוייד עומד בעזרת כהנים וכבשו, 32 אמה, בדרום. שש לשכות לאורך הכותל הצפוני והדרומי לצד מזרח. לשכת הגזית עומדת חציה בתוך הכותל וחציה מחוצה לו, ולה פתח לעזרה ופתח לחיל.',
        citation: `משנה מידות ${mm(3, 1)}–${mm(3, 4)}, ${mm(5, 1)}–${mm(5, 4)} • יומא ${daf(25, 'a')}`,
      },
      cameraAmos: { pos: [18, 38, 52], target: [-13, second.altarTopY, 0], fov: 55 },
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
      cameraAmos: { pos: [-31, 24, 30], target: [-40, 19.5, 6], fov: 55 },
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
        detail: 'The Heichal is 100 amos wide at the front and 70 at the back, and 100 high. Marble courses in three colours clothe it. Around its parapet runs a strip of iron one amah high, sharp as a sword.',
        citation: 'Middos 4:6–7 • Sukkah 51b',
      },
      he: {
        label: 'ההיכל כמין ארי',
        detail: 'ההיכל רחב 100 אמה מלפנים, 70 מאחור וגבוה 100. נדבכי שיש בשלושה גוונים מכסים אותו, וכלה עורב, טס של ברזל חד כסיף, גובהו אמה, סביב המעקה.',
        citation: `משנה מידות ${mm(4, 6)}–${mm(4, 7)} • סוכה ${daf(51, 'b')}`,
      },
      cameraAmos: { pos: [-1, 147, 144], target: [-96, 60, 0], fov: 55 },
    },
    {
      id: 'sheni-taim',
      en: {
        label: 'The 38 Ta’im',
        detail: 'Each side has five chambers on each of three levels. The west has three below, three in the middle and two above. The Mesibah rises westward along the north, turns south, then east to the Aliyah. In the south, Beis Horadas HaMayim, 3 amos wide, carried down the water of the roof. The spacing of the steps, the sizes of the openings, and the gutter and pipe are reconstructed.',
        citation: 'Middos 4:3–7',
      },
      he: {
        label: 'שלושים ושמונה התאים',
        detail: 'בצפון ובדרום חמישה תאים בכל אחת משלוש הקומות. במערב שלושה למטה, שלושה באמצע ושניים למעלה. המסיבה עולה לאורך הצפון מערבה, פונה דרומה ואחר כך מזרחה אל פתח העלייה. בדרום בית הורדת המים, ברוחב שלוש אמות, מוריד את מי הגג. מרווחי המדרגות, מידות הפתחים, התעלה והצינור משוחזרים.',
        citation: `משנה מידות ${mm(4, 3)}–${mm(4, 7)}`,
      },
      cameraAmos: { pos: [-74.5, 25.5, -19.4], target: [-95, 24.8, -19.5], fov: 67 },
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
      cameraAmos: { pos: [-58, 27.6, 0], target: [-100, 25.2, 0], fov: 44 },
    },
    {
      id: 'sheni-amah-traksin',
      en: {
        label: 'Amah Traksin · Between the Two Parochos',
        detail: 'Stand inside the 1-amah (48 cm) corridor between the two opposite-folded Parochos: the outer curtain pinned open at the south, the inner at the north. On Yom Kippur the Kohen Gadol walked north down this hushed aisle to reach the 3-etzba (6 cm) Even HaShtiyah — the innermost point of a sanctuary rising 14 m above the southern Huldah passages and ringed by the surviving Istanbul Soreg stele.',
        citation: 'Yoma 5:1–2, 51b–52b · Middos 2:3, 4:7',
      },
      he: {
        label: 'אמה טרקסין · בין שתי הפרוכות',
        detail: 'עמידה בתוך המעבר הצר בן אמה אחת (48 ס״מ) שבין שתי הפרוכות הפרופות זו כנגד זו: החיצונה פתוחה בדרום והפנימית בצפון. ביום הכיפורים צעד הכהן הגדול צפונה לאורך פרוזדור זה אל אבן השתייה הבולטת שלוש אצבעות (6 ס״מ) — לב המקדש המתנשא כ־14 מ׳ מעל מנהרות שערי חולדה ומוקף בגדר הסורג שעליה ניצבה כתובת הסורג המקורית השמורה באיסטנבול.',
        citation: `משנה יומא ${mm(5, 1)}–${mm(5, 2)}, ${daf(51, 'b')}–${daf(52, 'b')} · משנה מידות ${mm(2, 3)}, ${mm(4, 7)}`,
      },
      cameraAmos: { pos: [-113.5, 25.5, 8.8], target: [-113.5, 24.8, -7.5], fov: 58 },
    },
    {
      id: 'sheni-kodesh-hakodashim',
      en: {
        label: 'The empty Kodesh HaKodashim',
        detail: 'There is no Aron. The Even HaShtiyah, three finger-breadths (6 cm) high, marks the place where the Aron stood beyond the opposite-folded double Parochos.',
        citation: 'Yoma 5:2, 53b',
      },
      he: {
        label: 'קודש הקדשים הריק',
        detail: 'אין ארון. אבן השתיה, גבוהה שלוש אצבעות (6 ס״מ), מסמנת את המקום שבו עמד הארון מעבר לשתי הפרוכות הפרופות זו כנגד זו.',
        citation: `משנה יומא ${mm(5, 2)}, ${daf(53, 'b')}`,
      },
      cameraAmos: { pos: [-116.5, 26.2, 2.8], target: ERA_LAYOUT.bayis_sheni.stone, fov: 54 },
    },
    {
      id: 'sheni-stoa',
      en: {
        label: 'The Royal Stoa',
        detail: 'Along the southern wall stand 162 Corinthian columns in four rows. The central nave is one and a half times as wide and twice as high as each side aisle. The fourth row is engaged in the southern wall. These proportions follow Josephus as archaeological context.',
        citation: 'Josephus, Antiquities 15.11.5',
      },
      he: {
        label: 'הסטיו המלכותי',
        detail: 'לאורך הכותל הדרומי עומדים 162 עמודים קורינתיים בארבע שורות. רוחב השדרה האמצעית פי אחד וחצי מרוחב כל שדרה צדדית וגובהה כפול. השורה הרביעית משוקעת בכותל הדרומי. זהו רקע ארכאולוגי על פי יוסף בן מתתיהו.',
        citation: 'יוסף בן מתתיהו, קדמוניות היהודים ט״ו, י״א, ה׳',
      },
      cameraAmos: { pos: [118.1, 7.5, 482.8], target: [-61.8, 9.5, 487.2], fov: 58 },
    },
    {
      id: 'sheni-antonia',
      en: {
        label: 'The Antonia',
        detail: 'A fort guards the north-west corner of Herod’s expanded enclosure from a rock of 50 amos faced with smooth stone. Three of its towers are 50 amos high; the south-eastern tower is 70 high and overlooks the whole precinct.',
        citation: 'Josephus, War 5.5.8',
      },
      he: {
        label: 'מצודת אנטוניה',
        detail: 'המצודה ניצבת בפינה הצפון־מערבית של מתחם הורדוס על סלע של 50 אמה המחופה אבנים חלקות. שלושה ממגדליה גבוהים 50 אמה, והמגדל הדרום־מזרחי גבוה 70 אמה וצופה על כל המתחם.',
        citation: 'יוסף בן מתתיהו, מלחמת היהודים ה׳, ה׳, ח׳',
      },
      cameraAmos: { pos: [-190, 75, -360], target: [-318, 28, -534], fov: 55 },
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
    summary: 'The building described by Yechezkel, drawn to the full detail of this project and directly comparable at true 1:1 scale with all five earlier Sanctuaries.',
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
    summary: 'הבית שתיאר יחזקאל, מצויר בפירוט המלא של פרויקט זה וניתן להשוואה ישירה באותו קנה מידה עם חמש התקופות הקודמות.',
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
        detail: 'Two bronze columns flank the approach to the Ulam. Twelve steps rise six amos to the House floor.',
        citation: 'Yechezkel 40:48–49 • Rashi on 40:49 • I Melachim 7:21',
      },
      he: {
        label: 'האולם ושני העמודים',
        detail: 'שני עמודי נחושת עומדים משני צדי הגישה אל האולם. שתים עשרה מעלות עולות שש אמות עד רצפת האולם.',
        citation: `יחזקאל ${hv(40, 48, 49)} • רש״י שם, ${hv(40, 49)} • מלכים א ${hv(7, 21)}`,
      },
      cameraAmos: { pos: [-42, 11, 0], target: [-62, 17, 0], fov: 55 },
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
      cameraAmos: { pos: [-98.7, 13.5, 2.9], target: [-98.5, 12.8, 6.5], fov: 55 },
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
      cameraAmos: { pos: [-118.8, 13.3, 0], target: [-124, 12.6, 0], fov: 55 },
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

export const TEMPLE_ERAS: readonly TempleEraSpec[] = [MISHKAN, SHILOH, GIVON, RISHON, EZRA, SHENI, SHLISHI]

export const TEMPLE_ERA_MAP: Readonly<Record<TempleEraId, TempleEraSpec>> = {
  mishkan: MISHKAN,
  shiloh: SHILOH,
  givon: GIVON,
  bayis_rishon: RISHON,
  bayis_sheni_ezra: EZRA,
  bayis_sheni: SHENI,
  bayis_shlishi: SHLISHI,
}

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
const { kohanim } = second.levels
const [stoneX] = ERA_LAYOUT.sacredPoint

export const ERA_FILMS: Readonly<Record<FilmEra, EraFilmSpec>> = {
  mishkan: {
    era: 'mishkan', duration: ERA_FILM_SECONDS.mishkan,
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
      shot(29, [-93, 4.5, 1], [tent.vesselsX, 2, 0], 59, 'midday', true),
      shot(33, [-102, 3.7, 1], [tent.incenseX, 1.8, 0], 65, 'midday'),
      shot(37, [-112, 4, -0.9], [-116, 1.7, 0], 59, 'midday'),
      shot(39, [tent.parochesX + 1, 4, 0], [stoneX, 1.9, 0], 53, 'midday'),
      shot(45, [-121.1, 2.6, 0.45], [stoneX, 1.9, 0], 61, 'midday'),
    ],
    chapters: [
      chapter('mishkan-camp', 0, 6,
        caption('The Mishkan in the wilderness', 'The Levi’im camp round the court, between it and the tribes.', 'A court of 100 × 50 amos', 'Bamidbar 2:2, 3:23–38 · Shemos 27:18'),
        caption('המשכן במדבר', 'הלוויים חונים סביב החצר, בינה ובין מחנות השבטים.', 'חצר של 100 על 50 אמה', 'במדבר ב׳:ב׳, ג׳:כ״ג–ל״ח · שמות כ״ז:י״ח')),
      chapter('mishkan-gate', 6, 13,
        caption('Through the eastern Masach', 'Four pillars carry the embroidered screen among the linen hangings.', '20-amah screen · 60 pillars in all', 'Shemos 27:9–19'),
        caption('מסך שער החצר', 'ארבעה עמודים נושאים את המסך הרקום בין קלעי השש.', 'מסך באורך 20 אמה · 60 עמודים בחצר', 'שמות כ״ז:ט׳–י״ט')),
      chapter('mishkan-altar', 13, 22,
        caption('The bronze altar and Kiyor', 'The copper basin stands between the altar and the Tent.', 'Altar 5 × 5 × 3 amos', 'Shemos 27:1–8, 30:18 · Zevachim 59b'),
        caption('מזבח הנחושת והכיור', 'כיור הנחושת עומד בין המזבח לאוהל מועד.', 'מזבח של 5 על 5 על 3 אמות', 'שמות כ״ז:א׳–ח׳, ל׳:י״ח · זבחים נ״ט ע״ב')),
      chapter('mishkan-boards', 22, 29,
        caption('Gold over acacia', 'Woven Cheruvim, goat hair, red ram skins and Tachash cover the Tent.', '48 boards · 96 sockets · four layers', 'Shemos 26:1–30'),
        caption('קרשי שיטים מצופים זהב', 'יריעות כרובים, יריעות עזים, עורות אילים מאדמים ותחשים מכסים את האוהל.', '48 קרשים · 96 אדנים · ארבע שכבות', 'שמות כ״ו:א׳–ל׳')),
      chapter('mishkan-kodesh', 29, 39,
        caption('Inside the Ohel Moed', 'The Menorah faces the Shulchan. The golden altar stands before the veil.', 'Kodesh 20 × 10 amos', 'Shemos 26:33–35, 30:6'),
        caption('בתוך אוהל מועד', 'המנורה מול השולחן ומזבח הזהב לפני הפרוכת.', 'הקודש 20 על 10 אמות', 'שמות כ״ו:ל״ג–ל״ה, ל׳:ו׳')),
      chapter('mishkan-aron', 39, 45,
        caption('Before the Aron', 'Two golden Cheruvim spread their wings over the Kapores.', 'Kodesh HaKodashim 10 × 10 amos', 'Shemos 25:10–22, 26:33'),
        caption('לפני ארון העדות', 'שני כרובי זהב פורשים כנפיים על הכפורת.', 'קודש הקודשים 10 על 10 אמות', 'שמות כ״ה:י׳–כ״ב, כ״ו:ל״ג')),
    ],
  },
  shiloh: {
    era: 'shiloh', duration: ERA_FILM_SECONDS.shiloh,
    keys: [
      shot(0, [-9, 56, -68], [-90, 3, 0], 51),
      shot(6, [-27, 28, -24], [-98, 4, 0], 59),
      shot(7, [-45, 9, -9], shiloh.altar, 58, 'tamid_morning', true),
      shot(11, [-55, 7, -11], [-61, 2, 0], 56),
      shot(15, [-73, 5, -7], shiloh.kiyor, 50),
      shot(16, [-20, 6, -6], [SHILOH_ELI_SEAT.x, 3, SHILOH_ELI_SEAT.z - 2], 53, 'midday', true),
      shot(22, [-26, 4.4, 0], [SHILOH_ELI_SEAT.x, 2.6, SHILOH_ELI_SEAT.z - 0.5], 50, 'midday'),
      shot(23, [-89, 11, 19], [-107, 6, 4], 55, 'midday', true),
      shot(27, [-104, 16, 23], [-114, 7, 4], 56, 'midday'),
      shot(30, [-117, 19, 16], [-117, 9, 1], 56, 'midday'),
      shot(31, [-101, 4, 0], [shiloh.incenseX, 2, 0], 64, 'midday', true),
      shot(35, [-104, 3.7, -1], [shiloh.vesselsX, 2, shiloh.menorahZ], 57, 'midday'),
      shot(38, [-111, 3.6, -1], [-116, 1.9, 0], 59, 'midday'),
      shot(39, [-120, 4, -2], [stoneX, 1.9, 0], 57, 'tamid_afternoon', true),
      shot(45, [-121, 2.6, 0.5], [stoneX, 1.9, 0], 60, 'tamid_afternoon'),
    ],
    chapters: [
      chapter('shiloh-sight', 0, 7,
        caption('In sight of Shiloh', 'Pilgrims could eat Kodashim Kalim wherever they could see Shiloh.', '369 years at Shiloh', 'Zevachim 118a–b · Megillah 10a'),
        caption('בכל הרואה', 'עולי הרגל אכלו קודשים קלים בכל מקום שממנו ראו את שילה.', '369 שנה בשילה', 'זבחים קי״ח ע״א–ע״ב · מגילה י׳ ע״א')),
      chapter('shiloh-altar', 7, 16,
        caption('The altar and copper Kiyor', 'Rabbi Nasan describes a bronze altar filled with stones.', 'Shown at 5 × 5 × 3 amos', 'Zevachim 61b · Shemos 27:1, 30:18'),
        caption('המזבח וכיור הנחושת', 'רבי נתן מתאר מזבח נחושת חלול ומלא אבנים.', 'בדגם 5 על 5 על 3 אמות', 'זבחים ס״א ע״ב · שמות כ״ז:א׳, ל׳:י״ח')),
      chapter('shiloh-eli', 16, 23,
        caption('Eli at the doorpost', 'Channah’s lips moved as she prayed in silence.', 'The seat is shown by the gate of the court', 'Shmuel I 1:9–13'),
        caption('עלי על מזוזת ההיכל', 'שפתיה של חנה נעו בתפילה וקולה לא נשמע.', 'בדגם הכיסא ליד שער החצר', 'שמואל א׳ א׳:ט׳–י״ג')),
      chapter('shiloh-canopy', 23, 31,
        caption('A house beneath curtains', 'Woven cloth and goat hair stretch across the stone walls without a ceiling.', '30 × 10 amos in the model', 'Zevachim 118a · Beis HaBechirah 1:2'),
        caption('בית מתחת ליריעות', 'יריעות המשכן ויריעות העזים פרוסות על כתלי האבן ללא תקרה.', 'בדגם 30 על 10 אמות', 'זבחים קי״ח ע״א · בית הבחירה א׳:ב׳')),
      chapter('shiloh-vessels', 31, 39,
        caption('The vessels of the Mishkan', 'The Menorah faces the Shulchan. The golden altar stands before the Paroches.', 'Kodesh shown at 20 × 10 amos', 'Shemos 26:35, 30:6'),
        caption('כלי המשכן', 'המנורה מול השולחן ומזבח הזהב לפני הפרוכת.', 'הקודש בדגם 20 על 10 אמות', 'שמות כ״ו:ל״ה, ל׳:ו׳')),
      chapter('shiloh-devir', 39, 45,
        caption('The Aron HaBris', 'The Aron was here when Shmuel first heard the call.', 'Inner room shown at 10 × 10 amos', 'Shmuel I 3:3–4'),
        caption('ארון הברית', 'כאן היה הארון כששמע שמואל לראשונה את הקריאה.', 'קודש הקודשים בדגם 10 על 10 אמות', 'שמואל א׳ ג׳:ג׳–ד׳')),
    ],
  },
  givon: {
    era: 'givon', duration: ERA_FILM_SECONDS.givon,
    keys: [
      shot(0, [-12, 42, 75], [-89, 3, 4], 49),
      shot(7, [-41, 28, 63], [-95, 3, 0], 52),
      shot(8, [-46, 9, -12], [-59, 2, 0], 51, 'tamid_morning', true),
      shot(15, [-49, 6, -6], [-59, 2, 0], 52),
      shot(16, [-56, 5, -12], [-47, 2, -14], 57, 'midday', true),
      shot(22, [-54, 4, -16], [-47, 2, -14], 58, 'midday'),
      shot(23, [-78, 14, -25], [-112, 5, 0], 48, 'midday', true),
      shot(30, [-87, 6, -4], [-103, 4, 0], 59, 'midday'),
      shot(31, [-102, 5, 1], [-112, 2, 0], 58, 'midday', true),
      shot(38, [-105, 4, -0.6], [-112, 2, 0], 65, 'midday'),
      shot(39, [-120.3, 3.6, 0.7], [-126, 2.7, -1], 73, 'midday', true),
      shot(45, [-122, 4, -1], [-127, 3, 1], 70, 'midday'),
    ],
    chapters: [0, 1, 2, 0, 3, 4].map((index, i) => {
      const h = GIVON.highlights[index]!
      const times = [0, 8, 16, 23, 31, 39, 45]
      const dim = ['100 × 50', '5 × 5 × 3', '100 × 50', '30 × 10', '20 × 10', '10 × 10'][i]!
      return chapter(i ? h.id : 'givon-hill', times[i]!, times[i + 1]!,
        caption(i ? h.en.label : GIVON.en.name, i ? h.en.detail : GIVON.en.subtitle, dim, h.en.citation),
        caption(i ? h.he.label : GIVON.he.name, i ? h.he.detail : GIVON.he.subtitle, dim, h.he.citation))
    }),
  },
  bayis_rishon: {
    era: 'bayis_rishon', duration: ERA_FILM_SECONDS.bayis_rishon,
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
      shot(36, [-78, 6, 0], [first.incenseX, 2, 0], 63, 'midday'),
      shot(41, [-99, 5.5, 0], [first.vesselsX, 2, 0], 65, 'tamid_afternoon'),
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
        caption('Yam Shel Shlomo', 'Twelve bronze oxen bear the Sea. Ten wheeled Mechonos carry the lavers.', '10 amos across · 5 high', 'I Melachim 7:23–39'),
        caption('ים שלמה', 'שנים עשר בקר נושאים את הים ועשר מכונות על אופנים נושאות את הכיורות.', 'קוטר 10 אמות · גובה 5 אמות', 'מלכים א׳ ז׳:כ״ג–ל״ט')),
      chapter('rishon-altar', 17, 24,
        caption('The great altar of Shlomo', 'Whole unhewn stones step in from the Yesod to the place of the pyre.', 'Base 28 × 28 · pyre 20 × 20 · 10 amos high', 'II Divrei HaYamim 4:1 · Middos 3:1 · Zevachim 59a, 61b'),
        caption('המזבח הגדול של שלמה', 'אבנים שלמות כונסות ועולות מן היסוד עד מקום המערכה.', 'יסוד 28 על 28 · מערכה 20 על 20 · גובה 10 אמות', 'דברי הימים ב׳ ד׳:א׳ · מידות ג׳:א׳ · זבחים נ״ט ע״א, ס״א ע״ב')),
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
  bayis_sheni_ezra: {
    era: 'bayis_sheni_ezra', duration: ERA_FILM_SECONDS.bayis_sheni_ezra,
    keys: [
      shot(0, [303, 162, 210], [-12, 19, 0], 53),
      shot(7, [184, 83, 56], [14, 17, 0], 58),
      shot(8, [138, 56, -22], [67, 9, 0], 62, 'tamid_morning', true),
      shot(12, [81, 37, -14], [ezra.nashim.x0, 15, 0], 58),
      shot(15, [45, 20, 0], [ezra.azarah.x1, 18, 0], 61),
      shot(16, [14, 49, 42], ezra.altar, 60, 'midday', true),
      shot(20, [-8, 40, 35], [-15, 21, 4], 62, 'midday'),
      shot(23, [-27, 29, 30], ezra.kiyor, 55, 'midday'),
      shot(24, [33, 55, -15], [ezra.heichalEast, 49, 0], 51, 'midday', true),
      shot(28, [5, 58, 24], [ezra.heichalEast, 48, 0], 65, 'midday'),
      shot(31, [-16, 44, 45], [ezra.heichalEast, 47, 19], 57, 'midday'),
      shot(34, [-44, 39, 49], [-68, 38, 30], 54, 'midday'),
      shot(35, [-83, 28, 0], [-100, 24, 2], 63, 'tamid_afternoon', true),
      shot(39, [-92, 26, 0], [-100, 24, 6.5], 53, 'tamid_afternoon'),
      shot(42, [-97, 25, 2.2], [-100, 24, 6.5], 56, 'tamid_afternoon'),
      shot(43, [-116, 27, -3], ezra.stone, 50, 'tamid_afternoon', true),
      shot(49, [-120, 24.5, 1], ezra.stone, 52, 'tamid_afternoon'),
      shot(50, [48, 93, -95], [-77, 32, 0], 52, 'twilight', true),
      shot(55, [171, 134, -187], [-38, 20, 0], 55, 'twilight'),
    ],
    chapters: [
      chapter('ezra-return', 0, 8,
        caption('Binyan Olei Bavel', 'Zerubavel and the returnees rebuild in Jerusalem.', 'The early Second Temple', 'Ezra 3:8 · Beis HaBechirah 1:4'),
        caption('בניין עולי בבל', 'זרובבל ושבי ציון שבים לבנות בירושלים.', 'ראשית ימי בית שני', 'עזרא ג׳:ח׳ · בית הבחירה א׳:ד׳')),
      chapter('ezra-courts', 8, 16,
        caption('The eastern approach', 'The model borrows the later court plan for the walk from Ezras Nashim to the Azarah.', 'Two walled courts', 'Middos 2:5, 5:1'),
        caption('הגישה ממזרח', 'הדרך מעזרת נשים לעזרה מוצגת לפי תכנית העזרות המאוחרת.', 'שתי חצרות מוקפות חומה', 'מידות ב׳:ה׳, ה׳:א׳')),
      chapter('ezra-mizbeach', 16, 24,
        caption('The Tamid resumes', 'The returnees built the altar before laying the foundations of the House.', '32 × 32 amos after enlargement', 'Ezra 3:2–6 · Zevachim 61b'),
        caption('חידוש התמיד', 'עולי בבל בנו את המזבח עוד בטרם הניחו את יסודות הבית.', 'לאחר ההרחבה 32 על 32 אמה', 'עזרא ג׳:ב׳–ו׳ · זבחים ס״א ע״ב')),
      chapter('ezra-masonry', 24, 35,
        caption('Stone and cedar', 'The outer walls are unbroken stone. The course of new cedar lines the inside.', '60 amos high and 60 wide', 'Ezra 3:7, 6:3–4 and Rashi · Beis HaBechirah 1:9'),
        caption('אבן וארז', 'הכתלים מבחוץ אבן רצופה, ונדבך הארז החדש נתון מבפנים.', 'גובה 60 אמה ורוחב 60 אמה', 'עזרא ג׳:ז׳, ו׳:ג׳–ד׳ ורש״י שם · בית הבחירה א׳:ט׳')),
      chapter('ezra-lamps', 35, 43,
        caption('The Hasmonean restoration', 'Tin-plated iron gave way to silver and finally to gold.', 'Seven lamps', 'Menachos 28b · Rosh Hashanah 24b'),
        caption('חידוש המנורה בימי החשמונאים', 'תחילה ברזל מצופה בדיל, אחר כך כסף ולבסוף זהב.', 'שבעה נרות', 'מנחות כ״ח ע״ב · ראש השנה כ״ד ע״ב')),
      chapter('ezra-devir', 43, 50,
        caption('The Even HaShtiyah', 'In the absence of the Aron the Kohen Gadol sets the pan on the stone.', 'Three fingerbreadths above the floor', 'Yoma 5:2'),
        caption('אבן השתייה', 'בהיעדר הארון מניח הכהן הגדול את המחתה על האבן.', 'שלוש אצבעות מעל הרצפה', 'יומא ה׳:ב׳')),
      chapter('ezra-twilight', 50, 55,
        caption('Before Herod', 'The marble facade and Royal Stoa belong to the later rebuilding.', '60 × 60 amos here, later 100 × 100', 'Ezra 6:3 · Middos 4:6–7 · Bava Basra 4a'),
        caption('לפני הורדוס', 'חזית השיש והסטיו המלכותי נוספו בימי הורדוס.', 'כאן 60 על 60 אמה ולימים 100 על 100', 'עזרא ו׳:ג׳ · מידות ד׳:ו׳–ז׳ · בבא בתרא ד׳ ע״א')),
    ],
  },
  bayis_sheni: {
    era: 'bayis_sheni', duration: ERA_FILM_SECONDS.bayis_sheni,
    keys: [
      shot(0, [480, 275, 560], [-30, 20, 60], 54),
      shot(7, [243, 114, 71], [21, 20, 0], 58),
      shot(8, [194, 8, 18], [second.soreg.x1, 1, 10], 55, 'tamid_morning', true),
      shot(11, [182, 11, 5], [168, 5, 0], 61),
      shot(12, [144, 126, 29], [95, 6, 0], 64, 'tamid_morning', true),
      shot(17, [95, 69, 4], [61, 6, 0], 69),
      shot(19, [71, 19, 8], [30, 15, 0], 54),
      shot(23, [42, 16, 0], [second.nashim.x0, 18, 0], 61),
      shot(25, [24, 22, 0], [-18, second.altarTopY, 0], 60),
      // The folded bronze doors leave a narrow slit along the centre line.
      shot(26, [18, 26, 0], [-13, 24, 0], 62, 'midday'),
      shot(27, [62, 92, 112], [8, 18, 58], 56, 'midday', true),
      shot(30, [38, 66, 96], [8, 18, 62], 54, 'midday'),
      shot(31, [10, 54, 45], [-13, 23, 0], 54, 'midday', true),
      shot(35, [-25, 24, 28], [-35, kohanim + 2, 16.5], 51, 'midday'),
      shot(36, [8, 104, -96], [-84, 65, 0], 56, 'midday', true),
      shot(39, [4, 64, -36], [second.heichalEast, 59, 0], 69, 'midday'),
      shot(40, [-32, 21, 0], [-47, 22, 0], 62, 'midday', true),
      shot(43, [-54, 30, 0], [-73, 31, 0], 57, 'midday'),
      shot(46, [-76, 29, 0], [-99, 25, 0], 56, 'midday'),
      shot(50, [-89, 27, 1], [-100, 24, 0], 70, 'tamid_afternoon'),
      shot(53, [-103, 27, 1], [-114, 26, 0], 59, 'tamid_afternoon'),
      shot(56, [-116, 26, -2.5], second.stone, 52, 'tamid_afternoon', true),
      shot(59.5, [-120, 24.5, 1], second.stone, 53, 'tamid_afternoon'),
      shot(60, [100, 148, 205], [-63, 47, 0], 47, 'twilight', true),
      shot(65, [375, 255, 545], [-30, 18, 70], 56, 'twilight'),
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

// ---------------------------------------------------------------------------
// Cross-era spatial location preservation (stay in Heichal, Devir, Azarah, etc.)
// ---------------------------------------------------------------------------

export type SanctuaryZone =
  | 'devir'
  | 'heichal'
  | 'ulam'
  | 'kiyor'
  | 'altar_azarah'
  | 'outer_court'
  | 'overview'

interface EraZoneGeometry {
  readonly devirX0: number
  readonly parochesX: number
  readonly heichalEast: number
  readonly houseEast: number
  readonly houseHalfW: number
  readonly floor: number
  readonly ceil: number
  readonly courtyardFloor: number
  readonly kiyor: readonly [number, number, number]
  readonly altar: readonly [number, number, number]
  readonly altarHalfFoot: number
  readonly altarMidH: number
  readonly altarTopY: number
  readonly outerCourtAnchor: readonly [number, number, number]
  readonly azarahX1: number
  readonly azarahHalfW: number
}

const ERA_ZONE_GEOM: Record<TempleEraId, EraZoneGeometry> = {
  mishkan: {
    devirX0: -129, parochesX: -119, heichalEast: -99, houseEast: -99, houseHalfW: 5, floor: 0, ceil: 10,
    courtyardFloor: 0,
    kiyor: ERA_LAYOUT.mishkan.kiyor, altar: ERA_LAYOUT.mishkan.altar,
    altarHalfFoot: 2.5, altarMidH: 1.5, altarTopY: 3,
    outerCourtAnchor: [-39, 1.5, 0], azarahX1: -39, azarahHalfW: 26,
  },
  shiloh: {
    devirX0: -129, parochesX: -119, heichalEast: -99, houseEast: -99, houseHalfW: 5, floor: 0, ceil: 10,
    courtyardFloor: 0,
    kiyor: ERA_LAYOUT.shiloh.kiyor, altar: ERA_LAYOUT.shiloh.altar,
    altarHalfFoot: 2.5, altarMidH: 1.5, altarTopY: 3,
    outerCourtAnchor: [-39, 1.5, 0], azarahX1: -39, azarahHalfW: 26,
  },
  givon: {
    devirX0: -129, parochesX: -119, heichalEast: -99, houseEast: -99, houseHalfW: 5, floor: 0, ceil: 10,
    courtyardFloor: 0, kiyor: ERA_LAYOUT.givon.kiyor, altar: ERA_LAYOUT.givon.altar,
    altarHalfFoot: 2.5, altarMidH: 1.5, altarTopY: 3,
    outerCourtAnchor: [-39, 1.5, 0], azarahX1: -39, azarahHalfW: 26,
  },
  bayis_rishon: {
    devirX0: -140, parochesX: -114, heichalEast: -68, houseEast: -56, houseHalfW: 10, floor: 0, ceil: 30,
    courtyardFloor: 0,
    kiyor: ERA_LAYOUT.bayis_rishon.sea, altar: ERA_LAYOUT.bayis_rishon.altar,
    altarHalfFoot: 14, altarMidH: 5, altarTopY: 10,
    outerCourtAnchor: [55, 2, 0], azarahX1: 25, azarahHalfW: 68,
  },
  bayis_sheni_ezra: {
    devirX0: -140, parochesX: -114, heichalEast: -68, houseEast: -51, houseHalfW: 10, floor: 22, ceil: 52,
    courtyardFloor: 16,
    kiyor: ERA_LAYOUT.bayis_sheni_ezra.kiyor, altar: ERA_LAYOUT.bayis_sheni_ezra.altar,
    altarHalfFoot: 16, altarMidH: 4.8, altarTopY: 25.7,
    outerCourtAnchor: [95, 8, 0], azarahX1: 25, azarahHalfW: 68,
  },
  bayis_sheni: {
    devirX0: -140, parochesX: -113, heichalEast: -68, houseEast: -51, houseHalfW: 10, floor: 22, ceil: 62,
    courtyardFloor: 16,
    kiyor: ERA_LAYOUT.bayis_sheni.kiyor, altar: ERA_LAYOUT.bayis_sheni.altar,
    altarHalfFoot: 16, altarMidH: 4.8, altarTopY: 25.7,
    outerCourtAnchor: [95, 8, 0], azarahX1: 25, azarahHalfW: 68,
  },
  bayis_shlishi: {
    devirX0: -142, parochesX: -114, heichalEast: -68, houseEast: -50, houseHalfW: 10, floor: 10, ceil: 50,
    courtyardFloor: 4,
    kiyor: KIYOR.position, altar: ERA_LAYOUT.bayis_shlishi.altar,
    altarHalfFoot: 16, altarMidH: 4.8, altarTopY: 13.7,
    outerCourtAnchor: [115, 2, 0], azarahX1: 50, azarahHalfW: 52,
  },
}

const ERA_ZONE_HIGHLIGHTS: Record<TempleEraId, Record<Exclude<SanctuaryZone, 'overview'>, string | EraCamera>> = {
  mishkan: {
    devir: 'mishkan-aron',
    heichal: 'mishkan-kodesh',
    ulam: 'mishkan-boards',
    kiyor: 'mishkan-altar-kiyor',
    altar_azarah: 'mishkan-altar-kiyor',
    outer_court: 'mishkan-courtyard',
  },
  shiloh: {
    devir: 'shiloh-aron',
    heichal: 'shiloh-vessels',
    ulam: { pos: [-87, 5, 5], target: [shiloh.doorpostX, 4, 1], fov: 58 },
    kiyor: 'shiloh-court',
    altar_azarah: 'shiloh-court',
    outer_court: 'shiloh-walls',
  },
  givon: {
    devir: 'givon-empty', heichal: 'givon-kodesh', ulam: 'givon-tent', kiyor: 'givon-altar',
    altar_azarah: 'givon-altar', outer_court: 'givon-song',
  },
  bayis_rishon: {
    devir: 'rishon-cheruvim',
    heichal: 'rishon-heichal',
    ulam: 'rishon-yachin-boaz',
    kiyor: 'rishon-yam',
    altar_azarah: 'rishon-altar',
    outer_court: 'rishon-courts',
  },
  bayis_sheni_ezra: {
    devir: 'ezra-stone',
    heichal: 'ezra-menorah',
    ulam: 'ezra-sixty',
    kiyor: 'ezra-altar',
    altar_azarah: 'ezra-altar',
    outer_court: 'ezra-mount',
  },
  bayis_sheni: {
    devir: 'sheni-kodesh-hakodashim',
    heichal: 'sheni-heichal',
    ulam: 'sheni-facade',
    kiyor: 'sheni-kiyor',
    altar_azarah: 'sheni-azarah',
    outer_court: 'sheni-nashim',
  },
  bayis_shlishi: {
    devir: 'shlishi-aron',
    heichal: 'shlishi-heichal',
    ulam: 'shlishi-ulam',
    kiyor: { pos: [-26, 13, 24], target: KIYOR.position, fov: 54 },
    altar_azarah: 'shlishi-azarah',
    outer_court: { pos: [148, 34, 44], target: [20, 12, 0], fov: 54 },
  },
}

const dist3 = (a: readonly [number, number, number], b: readonly [number, number, number]): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** Classify which sanctuary room/zone the viewer is currently inspecting or standing in (coordinates in amos). */
export function classifyEraZone(
  era: TempleEraId,
  camAmos: readonly [number, number, number],
  targetAmos: readonly [number, number, number],
): SanctuaryZone {
  const g = ERA_ZONE_GEOM[era]
  const [cx, cy, cz] = camAmos
  const [tx, ty, tz] = targetAmos
  const viewDist = dist3(camAmos, targetAmos)

  const inDevir = (x: number, y: number, z: number): boolean =>
    x >= g.devirX0 - 3 && x <= g.parochesX + 1.5 && Math.abs(z) <= g.houseHalfW + 2 && y >= g.floor - 2 && y <= g.ceil + 2
  if ((inDevir(cx, cy, cz) || inDevir(tx, ty, tz)) && viewDist < 42 && cx <= g.parochesX + 18 && cy <= g.ceil + 4) {
    return 'devir'
  }

  const inHeichal = (x: number, y: number, z: number): boolean =>
    x >= g.parochesX - 1 && x <= g.heichalEast + 2 && Math.abs(z) <= g.houseHalfW + 2 && y >= g.floor - 2 && y <= g.ceil + 2
  if ((inHeichal(cx, cy, cz) || inHeichal(tx, ty, tz)) && viewDist < 65 && cx <= g.houseEast + 24 && Math.abs(cz) <= 24 && cy <= g.ceil + 6) {
    return 'heichal'
  }

  if (
    cx >= g.houseEast - 14 && cx <= g.houseEast + 42
    && Math.abs(cz) <= 34
    && cy >= g.floor - 10 && cy <= g.ceil + 18
    && viewDist < 72
  ) {
    if (dist3(targetAmos, g.kiyor) < 20 && dist3(camAmos, g.kiyor) < 48) return 'kiyor'
    return 'ulam'
  }

  if (dist3(targetAmos, g.kiyor) < 22 && dist3(camAmos, g.kiyor) < 55) {
    return 'kiyor'
  }

  if (
    cx >= g.devirX0 - 30 && cx <= g.azarahX1 + 35
    && Math.abs(cz) <= g.azarahHalfW + 18
    && cy <= g.floor + 58
    && viewDist < 120
  ) {
    return 'altar_azarah'
  }

  if (
    cx >= -215 && cx <= 230
    && Math.abs(cz) <= 170
    && cy <= g.floor + 82
    && viewDist < 175
  ) {
    return 'outer_court'
  }

  return 'overview'
}

/** Return the matching camera in `toEra` so switching eras preserves the user's current sanctuary room/zone. */
export function cameraForEraZone(toEra: TempleEraId, zone: SanctuaryZone): EraCamera {
  const spec = TEMPLE_ERA_MAP[toEra]
  if (zone === 'overview') return spec.overviewCameraAmos
  const entry = ERA_ZONE_HIGHLIGHTS[toEra][zone]
  if (typeof entry !== 'string') return entry
  return spec.highlights.find((h) => h.id === entry)?.cameraAmos ?? spec.overviewCameraAmos
}

export type EraFocalLandmark = 'devir' | 'heichal' | 'ulam' | 'kiyor' | 'altar' | 'outer_court' | 'overview'

const clampVal = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

function focalAnchorFor(era: TempleEraId, landmark: EraFocalLandmark): readonly [number, number, number] {
  const g = ERA_ZONE_GEOM[era]
  switch (landmark) {
    case 'devir': return [-124, g.floor + 2, 0]
    case 'heichal': return [(g.parochesX + g.heichalEast) / 2, g.floor + 2.5, 0]
    case 'ulam': return [g.houseEast, g.floor + 3, 0]
    case 'kiyor': return [g.kiyor[0], g.kiyor[1] + 2, g.kiyor[2]]
    case 'altar': return [g.altar[0], g.altar[1] + g.altarMidH, g.altar[2]]
    case 'outer_court': return g.outerCourtAnchor
    case 'overview': return [(g.devirX0 + g.azarahX1) / 2, g.courtyardFloor + 4, 0]
  }
}

/** Identify which semantic Temple landmark the camera is focused on in `era`, and whether the camera is inside a Sanctuary room. */
export function detectFocalLandmark(
  era: TempleEraId,
  camAmos: readonly [number, number, number],
  targetAmos: readonly [number, number, number],
): { readonly landmark: EraFocalLandmark; readonly insideRoom: boolean } {
  const g = ERA_ZONE_GEOM[era]
  const [cx, cy, cz] = camAmos
  const viewDist = dist3(camAmos, targetAmos)

  const camInDevir = cx >= g.devirX0 - 1.5 && cx <= g.parochesX + 1 && Math.abs(cz) <= g.houseHalfW + 1 && cy >= g.floor - 1 && cy <= g.ceil + 1
  if (camInDevir && viewDist < 42) return { landmark: 'devir', insideRoom: true }

  const camInHeichal = cx >= g.parochesX - 1 && cx <= g.heichalEast + 1.5 && Math.abs(cz) <= g.houseHalfW + 1 && cy >= g.floor - 1 && cy <= g.ceil + 1
  if (camInHeichal && viewDist < 65) return { landmark: 'heichal', insideRoom: true }

  if (viewDist > 165) return { landmark: 'overview', insideRoom: false }

  const candidates: readonly EraFocalLandmark[] = ['altar', 'kiyor', 'ulam', 'heichal', 'devir', 'outer_court']
  let best: EraFocalLandmark = 'overview'
  let bestDist = 110
  for (const key of candidates) {
    const d = dist3(targetAmos, focalAnchorFor(era, key))
    if (d < bestDist) {
      bestDist = d
      best = key
    }
  }
  return { landmark: best, insideRoom: false }
}

/**
 * Remap the viewer's exact camera pose (distance, azimuth, elevation, target offset, and FOV)
 * from `fromEra` to `toEra` relative to the focal landmark in view (e.g., jumping from one era's
 * Mizbeiach, Kiyor, Heichal, Devir, or overview straight to the next era's matching landmark).
 */
export function remapCameraAcrossEras(
  fromEra: TempleEraId,
  toEra: TempleEraId,
  camAmos: readonly [number, number, number],
  targetAmos: readonly [number, number, number],
  fov?: number,
): EraCamera & { readonly focal: EraFocalLandmark } {
  const { landmark, insideRoom } = detectFocalLandmark(fromEra, camAmos, targetAmos)
  const oldAnchor = focalAnchorFor(fromEra, landmark)
  const newAnchor = focalAnchorFor(toEra, landmark)
  const nextG = ERA_ZONE_GEOM[toEra]

  const camOffset: [number, number, number] = [
    camAmos[0] - oldAnchor[0],
    camAmos[1] - oldAnchor[1],
    camAmos[2] - oldAnchor[2],
  ]
  const tgtOffset: [number, number, number] = [
    targetAmos[0] - oldAnchor[0],
    targetAmos[1] - oldAnchor[1],
    targetAmos[2] - oldAnchor[2],
  ]

  let pos: [number, number, number] = [
    newAnchor[0] + camOffset[0],
    newAnchor[1] + camOffset[1],
    newAnchor[2] + camOffset[2],
  ]
  let target: [number, number, number] = [
    newAnchor[0] + tgtOffset[0],
    newAnchor[1] + tgtOffset[1],
    newAnchor[2] + tgtOffset[2],
  ]

  if (insideRoom && (landmark === 'devir' || landmark === 'heichal')) {
    const xMin = (landmark === 'devir' ? nextG.devirX0 : nextG.parochesX) + 1.2
    const xMax = (landmark === 'devir' ? nextG.parochesX : nextG.heichalEast) - 1.2
    const zMax = Math.max(1.5, nextG.houseHalfW - 1.2)
    const yMin = nextG.floor + 1.2
    const yMax = Math.max(yMin + 1, nextG.ceil - 1.2)
    pos = [clampVal(pos[0], xMin, xMax), clampVal(pos[1], yMin, yMax), clampVal(pos[2], -zMax, zMax)]
    target = [clampVal(target[0], xMin, xMax), clampVal(target[1], yMin, yMax), clampVal(target[2], -zMax, zMax)]
    // Prevent collapsed camera/target if both hit the same room wall.
    if (dist3(pos, target) < 1.5) {
      pos = [Math.min(xMax, target[0] + 4), clampVal(target[1] + 0.5, yMin, yMax), target[2]]
    }
  } else {
    // Keep exterior cameras above the new era's ground / courtyard level.
    const inCourt = pos[0] >= nextG.devirX0 - 10 && pos[0] <= nextG.azarahX1 + 8 && Math.abs(pos[2]) <= nextG.azarahHalfW + 8
    const minGroundY = (inCourt ? nextG.courtyardFloor : 0) + 1.2
    if (pos[1] < minGroundY) pos[1] = minGroundY

    // If jumping from a smaller altar close-up (e.g. Mishkan 5×5) to a larger altar (e.g. 32×32),
    // push outward along the exact same viewing ray so the camera never lands inside solid stone.
    const [ax, , az] = nextG.altar
    const clearFoot = nextG.altarHalfFoot + 2.5
    if (Math.abs(pos[0] - ax) < clearFoot && Math.abs(pos[2] - az) < clearFoot && pos[1] < nextG.altarTopY + 2.2) {
      const rx = pos[0] - target[0]
      const ry = pos[1] - target[1]
      const rz = pos[2] - target[2]
      const horiz = Math.hypot(rx, rz)
      const neededHoriz = nextG.altarHalfFoot + 4.5
      if (horiz > 0.1) {
        const scale = Math.max(1, neededHoriz / horiz)
        pos = [
          target[0] + rx * scale,
          Math.max(minGroundY, target[1] + ry * scale),
          target[2] + rz * scale,
        ]
      } else {
        pos[1] = Math.max(pos[1], nextG.altarTopY + 5)
      }
    }
  }

  return fov !== undefined ? { pos, target, fov, focal: landmark } : { pos, target, focal: landmark }
}

/** Return a walkable eye-level spot `[x, z]` and look direction for preserving walking location across eras. */
export function walkSpotForEraZone(toEra: TempleEraId, zone: SanctuaryZone): { pos: readonly [number, number]; look: readonly [number, number, number] } | null {
  const g = ERA_ZONE_GEOM[toEra]
  if (zone === 'devir') {
    return { pos: [g.parochesX - 3.5, 0], look: [-124, g.floor + 2.5, 0] }
  }
  if (zone === 'heichal') {
    const midX = (g.parochesX + g.heichalEast) / 2
    return { pos: [midX + 6, 0], look: [g.parochesX, g.floor + 4, 0] }
  }
  if (zone === 'ulam') {
    return { pos: [g.houseEast + 8, 0], look: [g.houseEast - 12, g.floor + 6, 0] }
  }
  if (zone === 'kiyor') {
    return { pos: [g.kiyor[0] + 8, g.kiyor[2] + 6], look: g.kiyor }
  }
  if (zone === 'altar_azarah') {
    return { pos: [g.altar[0] + 22, 6], look: g.altar }
  }
  return null
}
