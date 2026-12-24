/**
 * The table that sets the seven sanctuaries side by side. Only the era list of the Sources drawer reads it, and it loads when that table is
 * first shown. Nothing in `eras.ts` imports this file: a re-export there would put these rows back into the first download.
 */

import { daf, gem, hv, mm } from './eras'
import type { TempleEraId } from './eras'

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
  [mishkan, shiloh, bayis_rishon, bayis_sheni_ezra, bayis_sheni, bayis_shlishi]: readonly [Cell, Cell, Cell, Cell, Cell, Cell],
  source: Cell,
): ComparisonRow => ({
  key,
  enLabel,
  heLabel,
  values: { mishkan, shiloh,
    givon: key === 'kodesh-hakodashim' ? { en: 'Empty. The Aron is in David’s tent in Jerusalem.', he: 'ריק. הארון באוהל דוד בירושלים.' }
      : key === 'outer-court' ? { en: 'Private altars were permitted for certain offerings.', he: 'הותרו הבמות לקרבנות מסוימים.' }
      : key === 'roof' ? { en: 'Four coverings of woven yarn, goat hair, red ram skins and tachash', he: 'ארבעה כיסויים של יריעות מעשה חושב, שיער עיזים, עורות אילים מאדמים ותחש' }
      : key === 'sources' ? { en: 'II Divrei HaYamim 1:3–6 · Zevachim 14:7', he: 'דברי הימים ב׳ א׳, ג׳–ו׳ · זבחים י״ד, ז׳' }
      : mishkan, bayis_rishon, bayis_sheni_ezra, bayis_sheni, bayis_shlishi },
  source,
})

export const ERA_COMPARISON_ROWS: readonly ComparisonRow[] = [
  row(
    'footprint',
    'Precinct footprint',
    'שטח המתחם',
    [
      { en: 'Courtyard 100 × 50 amos (48 × 24 m)', he: 'חצר 100 על 50 אמה (48 על 24 מ׳)' },
      { en: 'Stone enclosure shown at 100 × 50 amos', he: 'חומת אבן בהיקף חצר של 100 על 50 אמה בדגם' },
      { en: 'No size is given in the Tanach. An inner court of hewn stone and cedar, and a great court around it', he: 'אין מידה במקרא. חצר פנימית של גזית וארז, וחצר גדולה סביבה' },
      { en: 'Early boundaries uncertain. The model uses the later court sizes and a plain wall round 500 × 500 amos', he: 'הגבולות הקדומים אינם ברורים. בדגם מידות העזרות המאוחרות וחומה פשוטה סביב 500 על 500 אמה' },
      { en: 'Har HaBayis 500 × 500 amos (240 m); Azarah 187 × 135; Ezras Nashim 135 × 135', he: 'הר הבית 500 על 500 אמה (240 מ׳); עזרה 187 על 135; עזרת נשים 135 על 135' },
      { en: 'Har HaBayis 500 × 500 amos (240 m); inner court 100 × 100', he: 'הר הבית 500 על 500 אמה (240 מ׳); עזרה פנימית 100 על 100' },
    ],
    {
      en: 'Shemos 27:9–18 • I Melachim 6:36, 7:12 • Middos 2:1, 2:5, 5:1 • Yechezkel 42:20, 40:47 • Zevachim 14:6',
      he: `שמות ${hv(27, 9, 18)} • מלכים א ${hv(6, 36)}, ${hv(7, 12)} • משנה מידות ${mm(2, 1)}, ${mm(2, 5)}, ${mm(5, 1)} • יחזקאל ${hv(42, 20)}, ${hv(40, 47)} • זבחים י״ד:ו׳`,
    },
  ),
  row(
    'sanctuary-size',
    'Sanctuary: interior and height',
    'המבנה: פנים וגובה',
    [
      { en: '30 × 10 × 10 amos: Kodesh 20 × 10, Kodesh HaKodashim 10 × 10', he: '30 על 10 על 10 אמות: קודש 20 על 10, קודש הקדשים 10 על 10' },
      { en: '30 × 10 × 10 amos on the Mishkan plan, with stone walls', he: '30 על 10 על 10 אמות לפי תבנית המשכן, בכתלי אבן' },
      { en: '60 × 20 × 30 amos: Heichal 40, Devir 20 × 20 × 20; Ulam 20 wide, 10 deep', he: '60 על 20 על 30 אמה: היכל 40, דביר 20 על 20 על 20; אולם רחב 20 ועמוק 10' },
      { en: '60 × 60 amos in height and breadth, following the decree of Koresh', he: 'גובה 60 אמה ורוחב 60 אמה לפי צו כורש' },
      { en: '100 × 100 × 100 amos, broad in front (100) and narrow behind (70); Heichal inside 40 × 20 × 40', he: '100 על 100 על 100 אמה, רחב מלפנים (100) וצר מאחור (70); פנים ההיכל 40 על 20 על 40' },
      { en: '100 amos east to west, 100 high; Heichal 40 × 20; Kodesh HaKodashim 20 × 20 × 20', he: '100 אמה ממזרח למערב וגובה 100; היכל 40 על 20; קודש הקדשים 20 על 20 על 20' },
    ],
    {
      en: 'Shemos 26:15–33 • I Melachim 6:2–3, 6:16–20 • Middos 4:6–7 • Yechezkel 41:1–4, 41:13 • Zevachim 118a • Ezra 6:3',
      he: `שמות ${hv(26, 15, 33)} • מלכים א ${hv(6, 2, 3)}, ${hv(6, 16, 20)} • משנה מידות ${mm(4, 6)}–${mm(4, 7)} • יחזקאל ${hv(41, 1, 4)}, ${hv(41, 13)} • זבחים קי״ח ע״א • עזרא ו׳:ג׳`,
    },
  ),
  row(
    'entrance',
    'Entrance and pillars',
    'הפתח והעמודים',
    [
      { en: 'Masach on five acacia pillars in bronze sockets', he: 'מסך על חמישה עמודי שטים באדני נחושת' },
      { en: 'Eli sat beside the doorpost. Wooden lintel on stone jambs in the model', he: 'עלי ישב ליד המזוזה. בדגם משקוף עץ על מזוזות אבן' },
      { en: 'Yachin and Boaz, 18 amos high with 5-amah capitals, before the Ulam', he: 'יכין ובעז, גובה 18 אמה וכותרות של 5 אמות, לפני האולם' },
      { en: 'Plain stone entrance with interior cedar framing. Dimensions unknown', he: 'פתח אבן פשוט וחיפוי ארז פנימי. מידותיו אינן ידועות' },
      { en: 'Ulam doorway 40 × 20 amos under five beams (Maltaros); golden vine', he: 'פתח האולם 40 על 20 אמה ומעליו חמש מלתראות; גפן של זהב' },
      { en: 'Ulam with two columns beside it; Yachin and Boaz drawn in this model', he: 'אולם ושני עמודים לצדו; בדגם מצוירים יכין ובעז' },
    ],
    {
      en: 'Shemos 26:36–37 • I Melachim 7:15–22 • Middos 3:7–8 • Yechezkel 40:48–49 • Shmuel I 1:9 • Ezra 6:4',
      he: `שמות ${hv(26, 36, 37)} • מלכים א ${hv(7, 15, 22)} • משנה מידות ${mm(3, 7)}–${mm(3, 8)} • יחזקאל ${hv(40, 48, 49)} • שמואל א׳ א׳:ט׳ • עזרא ו׳:ד׳`,
    },
  ),
  row(
    'outer-court',
    'Outer court and Ezras Nashim',
    'חצר חיצונה ועזרת נשים',
    [
      { en: 'No separate court. The courtyard has one gate, a 20-amah Masach on the east', he: 'אין חצר נפרדת. לחצר שער אחד, מסך של 20 אמה במזרח' },
      { en: 'One court. Kodashim Kalim could be eaten within sight of Shiloh', he: 'חצר אחת. קודשים קלים נאכלו בכל הרואה' },
      { en: 'Inner court and great court. No women’s court is described', he: 'חצר פנימית וחצר גדולה. עזרת נשים אינה מתוארת' },
      { en: 'Walled Ezras Nashim shown before the addition of the Royal Stoa', he: 'עזרת נשים מוקפת חומה בדגם, לפני בניית הסטיו המלכותי' },
      { en: 'Ezras Nashim 135 × 135 amos, four unroofed chambers of 40 × 40, fifteen curved steps to Nikanor; Ezras Yisrael and Ezras Kohanim 11 amos each', he: 'עזרת נשים 135 על 135 אמה, ארבע לשכות בלא קירוי של 40 על 40, חמש עשרה מעלות מעוגלות לניקנור; עזרת ישראל ועזרת כהנים 11 אמות כל אחת' },
      { en: 'Outer court with thirty chambers; four corner courts of 40 × 30 amos', he: 'חצר חיצונה ובה שלושים לשכות; ארבע חצרות בפינות של 40 על 30 אמה' },
    ],
    {
      en: 'Shemos 27:13–16 • II Divrei HaYamim 4:9 • Middos 2:5–6 • Yechezkel 40:17–19, 46:21–22 • Megillah 10a • Josephus, Antiquities 15.11.5',
      he: `שמות ${hv(27, 13, 16)} • דברי הימים ב ${hv(4, 9)} • משנה מידות ${mm(2, 5)}–${mm(2, 6)} • יחזקאל ${hv(40, 17, 19)}, ${hv(46, 21, 22)} • מגילה י׳ ע״א • יוסף בן מתתיהו, קדמוניות היהודים ט״ו, י״א, ה׳`,
    },
  ),
  row(
    'altar',
    'Outer altar (Mizbeach)',
    'המזבח החיצון',
    [
      { en: '5 × 5 × 3 amos of acacia clad in bronze; four horns; Machbar lattice; earth ramp', he: '5 על 5 על 3 אמות מעצי שטים מצופים נחושת; ארבע קרנות; מכבר; כבש עפר' },
      { en: '5 × 5 × 3 amos in the model. Bronze filled with stones according to Rabbi Nasan', he: 'בדגם 5 על 5 על 3 אמות. מזבח נחושת מלא אבנים לשיטת רבי נתן' },
      { en: 'Whole unhewn stones: 28 × 28 Yesod stepping via 26 × 26 Sovev and 24 × 24 Keranos to a 20 × 20 hearth, 10 amos high (Rabbi Yose)', he: 'אבני שלמות: יסוד 28 על 28, סובב 26 על 26, קרנות 24 על 24, מקום המערכה 20 על 20 וגובה 10 אמות (רבי יוסי)' },
      { en: 'Whitewashed stone, enlarged from 28 × 28 to 32 × 32 amos, ramp to the south', he: 'אבנים מסוידות, הרחבה מ־28 על 28 ל־32 על 32 אמה וכבש מדרום' },
      { en: '32 × 32 amos at the base, about 10 amos high, 24 × 24 pile; whitewashed uncut stone; Kevesh 32 × 16', he: '32 על 32 אמה בבסיס, גובה כ־10 אמות, מערכה 24 על 24; אבני שלמות מסוידות; כבש 32 על 16' },
      { en: '32 × 32 amos at the base, about 8.8 amos high, on the Middos plan; Kevesh 32 × 16', he: '32 על 32 אמה בבסיס, גובה כ־8.8 אמות, לפי תכנית המשנה; כבש 32 על 16' },
    ],
    {
      en: 'Shemos 27:1–8 • Zevachim 59a, 61b, 62a • II Divrei HaYamim 4:1 (Rashi) • Middos 3:1–4 • Zevachim 54a • Beis HaBechirah 1:13–14 • Ezra 3:2–3',
      he: `שמות ${hv(27, 1, 8)} • זבחים ${daf(59, 'a')}, ס״א ע״ב, ${daf(62, 'a')} • דברי הימים ב ${hv(4, 1)} (רש״י) • משנה מידות ${mm(3, 1)}–${mm(3, 4)} • זבחים ${daf(54, 'a')} • בית הבחירה א׳:י״ג–י״ד • עזרא ג׳:ב׳–ג׳`,
    },
  ),
  row(
    'laver',
    'Laver (Kiyor, Yam Shel Shlomo)',
    'הכיור והים',
    [
      { en: 'Copper Kiyor and Kano; no size is given', he: 'כיור וכנו מנחושת; אין מידה' },
      { en: 'Copper Kiyor between the altar and the doorway', he: 'כיור נחושת בין המזבח לפתח' },
      { en: 'Yam Shel Shlomo, 10 amos across, 5 high, on 12 oxen; ten wheeled Mechonos of 4 × 4 × 3 amos', he: 'ים שלמה, רחבו 10 אמות, גובהו 5, על 12 בקר; עשר מכונות על גלגלים 4 על 4 על 3 אמות' },
      { en: 'Plain Kiyor shown south of the centre line', he: 'בדגם כיור פשוט משוך דרומה' },
      { en: 'Kiyor with twelve spigots by Ben Katin; a Muchni lowers it into water', he: 'כיור של שנים עשר דדים מעשה בן קטין; מוכני מוריד אותו אל המים' },
      { en: 'Kiyor with twelve spigots, between the Ulam and the altar', he: 'כיור של שנים עשר דדים בין האולם למזבח' },
    ],
    {
      en: 'Shemos 30:18–21 • I Melachim 7:23–39 • Middos 3:6 • Yoma 3:10 • Beis HaBechirah 1:6',
      he: `שמות ${hv(30, 18, 21)} • מלכים א ${hv(7, 23, 39)} • משנה מידות ${mm(3, 6)} • משנה יומא ${mm(3, 10)} • בית הבחירה א׳:ו׳`,
    },
  ),
  row(
    'menoros-shulchanos',
    'Menoros and Shulchanos',
    'מנורות ושולחנות',
    [
      { en: 'One Menorah of seven lamps, one Shulchan with twelve loaves, one golden altar', he: 'מנורה אחת של שבעה נרות, שולחן אחד ושתים עשרה חלות, ומזבח זהב' },
      { en: 'The Mishkan’s Menorah, Shulchan and golden altar', he: 'מנורת המשכן, השולחן ומזבח הזהב' },
      { en: 'Shlomo added ten Menoros and ten Shulchanos. The Menorah and Shulchan of Moshe stand in the middle, with five on each side', he: 'שלמה הוסיף עשר מנורות ועשרה שולחנות. מנורת משה ושולחנו באמצע, וחמישה מכל צד' },
      { en: 'One table and one golden altar. The Hasmonean Menorah progressed from tin-plated iron to silver to gold', he: 'שולחן אחד ומזבח זהב אחד. מנורת החשמונאים נעשתה מברזל מצופה בדיל, אחר כך מכסף ולבסוף מזהב' },
      { en: 'One Menorah, one Shulchan and one golden altar', he: 'מנורה אחת, שולחן אחד ומזבח זהב' },
      { en: 'One Menorah of six straight branches, one Shulchan and one golden altar', he: 'מנורה אחת של ששה קנים ישרים, שולחן אחד ומזבח זהב' },
    ],
    {
      en: 'Shemos 25:23–40, 30:1–10 • I Melachim 7:48–49 • II Divrei HaYamim 4:7–8 • Menachos 98b–99a • Middos 4:1 • Menachos 28b',
      he: `שמות ${hv(25, 23, 40)}, ${hv(30, 1, 10)} • מלכים א ${hv(7, 48, 49)} • דברי הימים ב ${hv(4, 7, 8)} • מנחות ${daf(98, 'b')}–${daf(99, 'a')} • משנה מידות ${mm(4, 1)} • מנחות כ״ח ע״ב`,
    },
  ),
  row(
    'kodesh-hakodashim',
    'Kodesh HaKodashim (Aron and Cheruvim)',
    'קודש הקדשים (ארון וכרובים)',
    [
      { en: 'Aron 2.5 × 1.5 × 1.5 amos with Kapores and two golden Cheruvim, behind a Paroches on four pillars', he: 'ארון אמתיים וחצי על אמה וחצי על אמה וחצי עם כפורת ושני כרובי זהב, מאחורי פרוכת על ארבעה עמודים' },
      { en: 'Aron behind the Paroches in the stone sanctuary', he: 'ארון מעבר לפרוכת בבית האבנים' },
      { en: '20 × 20 × 20 amos, gold-plated. Aron under two 10-amah Cheruvim of olive wood', he: '20 על 20 על 20 אמה, מצופה זהב. ארון תחת שני כרובי עץ שמן של 10 אמות' },
      { en: 'No Aron. The Even HaShtiyah rose three fingerbreadths above the floor', he: 'אין ארון. אבן השתייה בולטת שלוש אצבעות מעל הרצפה' },
      { en: 'Empty. Only the Even HaShtiyah, three finger-breadths high; two Paroches hang before it', he: 'ריק. רק אבן השתיה, גבוהה שלוש אצבעות; שתי פרוכות תלויות לפניה' },
      { en: 'Aron on the Even HaShtiyah in this reconstruction; 20 × 20 × 20 amos', he: 'ארון על אבן השתיה בשחזור זה; 20 על 20 על 20 אמה' },
    ],
    {
      en: 'Shemos 25:10–22 • I Melachim 6:19–28, 8:6–7 • Yoma 5:2, 21b, 52b • Yechezkel 41:4 • Shmuel I 3:3',
      he: `שמות ${hv(25, 10, 22)} • מלכים א ${hv(6, 19, 28)}, ${hv(8, 6, 7)} • יומא ${mm(5, 2)}, ${daf(21, 'b')}, ${daf(52, 'b')} • יחזקאל ${hv(41, 4)} • שמואל א׳ ג׳:ג׳`,
    },
  ),
  row(
    'side-chambers',
    'Side chambers (Ta’im, Yatzi’a)',
    'תאים ויציע',
    [
      { en: 'None. The wall is a row of boards', he: 'אין. הכותל הוא שורת קרשים' },
      { en: 'No side chambers specified for Shiloh', he: 'לא פורטו תאים בשילה' },
      { en: 'Yatzi’a in three storeys, each 5 amos high, 5, 6 and 7 amos wide, on ledges of the wall', he: 'יציע בשלוש קומות, גובה כל אחת 5 אמות ורחבן 5, 6 ו־7 אמות, על מגרעות בקיר' },
      { en: 'The early chamber count is unknown', he: 'מניין התאים בבניין הקדום אינו ידוע' },
      { en: '38 Ta’im: 15 north, 15 south and 8 west, in three storeys', he: '38 תאים: 15 בצפון, 15 בדרום ו־8 במערב, בשלוש קומות' },
      { en: '33 Ta’im: three storeys of 11 rooms each, 4, 5 and 6 amos wide', he: '33 תאים: שלוש קומות של 11 חדרים כל אחת, ברוחב 4, 5 ו־6 אמות' },
    ],
    {
      en: 'I Melachim 6:5–10 • Middos 4:3–4 • Yechezkel 41:5–11 • Beis HaBechirah 1:2, 1:4',
      he: `מלכים א ${hv(6, 5, 10)} • משנה מידות ${mm(4, 3)}–${mm(4, 4)} • יחזקאל ${hv(41, 5, 11)} • בית הבחירה א׳:ב׳, ד׳`,
    },
  ),
  row(
    'roof',
    'Roof and coverings',
    'גג וכיסויים',
    [
      { en: 'Four coverings: Yeri’os with Cheruvim, goat-hair Izim, red ram skins, Tachash', he: 'ארבעה כיסויים: יריעות עם כרובים, יריעות עזים, עורות אילים מאדמים ותחשים' },
      { en: 'Woven Yeri’os and goat hair over stone walls, without a rigid ceiling', he: 'יריעות המשכן ויריעות עזים מעל כתלי אבן ללא תקרה' },
      { en: 'Cedar beams and boards over the House', he: 'קורות ולוחות ארז על הבית' },
      { en: 'Roof details uncertain. Three stone exterior courses with cedar as interior paneling and framing (Rashi on Ezra 6:4; Beis HaBechirah 1:9)', he: 'פרטי הגג אינם ידועים. שלושה נדבכי אבן מבחוץ ונדבך הארז לחיפוי ולמסגור פנימי בלבד (רש״י על עזרא ו׳:ד׳; בית הבחירה א׳:ט׳)' },
      { en: 'The Koleh Orev crowns the 3-amah parapet with a continuous strip of wrought iron, one amah high and sharp as a sword', he: 'מעקה של שלוש אמות וסביבו כלה עורב, טס רצוף של ברזל חד כסיף בגובה אמה' },
      { en: 'The parapet and continuous iron Koleh Orev follow the Second Temple model', he: 'מעקה וכלה עורב מטס ברזל רצוף כדגם הבית השני' },
    ],
    {
      en: 'Shemos 26:1–14 • I Melachim 6:9 • Middos 4:6 • Beis HaBechirah 1:9, 4:3 • Zevachim 118a • Ezra 6:4 (Rashi)',
      he: `שמות ${hv(26, 1, 14)} • מלכים א ${hv(6, 9)} • משנה מידות ${mm(4, 6)} • בית הבחירה א׳:ט׳, ד׳:ג׳ • זבחים קי״ח ע״א • עזרא ו׳:ד׳ (רש״י)`,
    },
  ),
  row(
    'sources',
    'Primary Torah sources',
    'מקורות עיקריים',
    [
      { en: 'Shemos 25–31, 35–40; Rashi; Ramban; Shabbos 98', he: `שמות ${gem(25)}–${gem(31)}, ${gem(35)}–${gem(40)}; רש״י; רמב״ן; שבת צ״ח` },
      { en: 'Shmuel I 1–4, Zevachim 112b and 118a–b, Megillah 10a', he: 'שמואל א׳ א׳–ד׳, זבחים קי״ב ע״ב וקי״ח ע״א–ע״ב, מגילה י׳ ע״א' },
      { en: 'I Melachim 6–8; II Divrei HaYamim 3–4; Yirmiyahu 52', he: `מלכים א ${gem(6)}–${gem(8)}; דברי הימים ב ${gem(3)}–${gem(4)}; ירמיהו ${gem(52)}` },
      { en: 'Ezra 3 and 6, Chaggai 2:3, Zevachim 61b, Menachos 28b', he: 'עזרא ג׳ ו־ו׳, חגי ב׳:ג׳, זבחים ס״א ע״ב, מנחות כ״ח ע״ב' },
      { en: 'Mishnah Middos 1–5; Mishnah Yoma 3 and 5; Rambam, Hilchos Beis HaBechirah', he: `משנה מידות ${gem(1)}–${gem(5)}; משנה יומא ${gem(3)} ו־${gem(5)}; רמב״ם הלכות בית הבחירה` },
      { en: 'Yechezkel 40–48; Middos 4:6–7; Rambam, Hilchos Beis HaBechirah', he: `יחזקאל ${gem(40)}–${gem(48)}; משנה מידות ${mm(4, 6)}–${mm(4, 7)}; רמב״ם הלכות בית הבחירה` },
    ],
    {
      en: 'See the citations of each era',
      he: 'ראו את המקורות של כל תקופה',
    },
  ),
]
