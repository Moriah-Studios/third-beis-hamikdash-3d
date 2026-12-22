/**
 * Three built-in Shiurim. Each has four stops and mixes multiple-choice questions with
 * "Find It in 3D!" tap challenges.
 *
 * Every `sourceId` and `targetSourceIds` entry is a key of `SOURCE_ENTRIES`. Cameras follow the
 * source views, including the Sheni Azarah highlight for the shared outer altar source.
 * Every `he` string is pure Hebrew.
 */
import { ERA_LAYOUT } from './eras';
import type { ShiurLesson } from './lessonSchema';

export const MIDDOS_INTRO: ShiurLesson = {
  v: 1,
  id: 'middos_intro',
  title: { en: 'Introduction to Maseches Middos', he: 'מבוא למסכת מידות' },
  author: 'Third Beis HaMikdash 3D',
  description: {
    en: 'Walk through Bayis Sheni from the Soreg to the Heichal, following the measurements that Mishnah Middos teaches.',
    he: 'מהלך בבית שני מן הסורג עד ההיכל, לפי המידות ששנו חכמים במסכת מידות.',
  },
  stops: [
    {
      title: { en: 'Har HaBayis and the Soreg', he: 'הר הבית והסורג' },
      note: {
        en: 'Har HaBayis is a square of five hundred by five hundred amos (Middos 2:1). Inside the wall stood the Soreg, a lattice ten tefachim high. Beyond it lay the Chel, ten amos wide, with twelve steps. The nearer one came to the Heichal, the greater the sanctity (Bartenura on Keilim 1:6–9; Sefer HaChinuch #388; Aruch HaShulchan Ha’Asid, Siman 10–11, 14).',
        he: 'הר הבית הוא ריבוע של חמש מאות אמה על חמש מאות אמה (מידות ב, א). מבפנים לחומה עמד הסורג, סבכה גבוהה עשרה טפחים. לפנים ממנו היה החיל, רחב עשר אמות, ובו שתים עשרה מעלות. ככל שמתקרבים להיכל, קדושת המקום גדלה (רע״ב על כלים א, ו–ט; ספר החינוך מצווה שפ״ח; ערוך השולחן העתיד, סימן י׳–י״א, י״ד).',
      },
      era: 'bayis_sheni',
      cameraAmos: { pos: [193, 10, 22], target: [172, 2, 10], fov: 55 },
      kedushahOverlay: true,
      sourceId: 'sheni_soreg_chel',
      challenge: {
        kind: 'mc',
        prompt: { en: 'How high was the Soreg that surrounded the Chel?', he: 'מה היה גובהו של הסורג המקיף את החיל?' },
        choices: [
          { en: 'Ten amos', he: 'עשר אמות' },
          { en: 'Ten tefachim', he: 'עשרה טפחים' },
          { en: 'Three amos', he: 'שלוש אמות' },
          { en: 'Forty tefachim', he: 'ארבעים טפחים' },
        ],
        correctIndex: 1,
        explanation: {
          en: 'Middos 2:3 teaches that the Soreg was ten tefachim high. It marked the edge of the Chel, whose sanctity is greater than that of Har HaBayis.',
          he: 'במסכת מידות (ב, ג) שנינו שהסורג גבוה עשרה טפחים. הוא סימן את גבול החיל, שקדושתו גדולה מקדושת הר הבית.',
        },
        sourceId: 'sheni_soreg_chel',
      },
    },
    {
      title: { en: 'Shaar Nikanor and the Fifteen Steps', he: 'שער ניקנור וחמש עשרה המעלות' },
      note: {
        en: 'Fifteen steps, shaped like half of a round threshing floor, rise from Ezras Nashim to the bronze Shaar Nikanor. They match the fifteen Shir HaMa’alos in Tehillim. The Levi’im stood on them with their instruments at Simchas Beis HaShoevah (Middos 2:5, Sukkah 51b).',
        he: 'חמש עשרה מעלות, כחצי גורן עגולה, עולות מעזרת נשים אל שער ניקנור העשוי נחושת. הן כנגד חמישה עשר שירי המעלות שבתהילים. עליהן עמדו הלויים בכלי שיר בשמחת בית השואבה (מידות ב, ה; סוכה נא ע״ב).',
      },
      era: 'bayis_sheni',
      cameraAmos: { pos: [60, 17, 9], target: [29, 15, 0], fov: 55 },
      sourceId: 'sheni_nikanor_fifteen_steps',
      challenge: {
        kind: 'find3d',
        prompt: { en: 'Click the fifteen curved steps that lead up to Shaar Nikanor.', he: 'לחצו על חמש עשרה המעלות העגולות העולות אל שער ניקנור.' },
        targetSourceIds: ['sheni_nikanor_fifteen_steps'],
        hint: { en: 'They rise from Ezras Nashim, on the eastern side of the Azarah.', he: 'הן עולות מעזרת נשים, בצדה המזרחי של העזרה.' },
        explanation: {
          en: 'These are the fifteen steps of Middos 2:5. The Levi’im sang one Shir HaMa’alos on each of them.',
          he: 'אלו חמש עשרה המעלות שבמסכת מידות (ב, ה). הלויים אמרו שיר המעלות על כל אחת מהן.',
        },
      },
    },
    {
      title: { en: 'The Mizbeach HaOlah and the Kevesh', he: 'מזבח העולה והכבש' },
      note: {
        en: 'The Mizbeach was thirty-two amos square at its base and narrowed by setbacks to the Sovev and then to the place of the Ma’arachah (Middos 3:1). The Kevesh, the ramp on the south side, was thirty-two amos long and sixteen wide (Middos 3:3). West of the Kevesh stood the marble and silver tables (Shekalim 6:4), and Yechezkel 43:13–17 maps the prophetic tiers up to the 24×24 Ariel hearth.',
        he: 'המזבח היה שלושים ושתים אמה על שלושים ושתים אמה בבסיסו, ומשם נסוג בהדרגה אל הסובב ואל מקום המערכה (מידות ג, א). הכבש, בדרום המזבח, ארכו שלושים ושתים אמה ורחבו שש עשרה (מידות ג, ג). ממערב לכבש עמדו שולחנות השיש והכסף (שקלים ו, ד), ויחזקאל מ״ג, י״ג–י״ז מתאר את מדרגות המזבח עד אריאל בן עשרים וארבע על עשרים וארבע.',
      },
      era: 'bayis_sheni',
      cameraAmos: { pos: [18, 38, 52], target: [-13, ERA_LAYOUT.bayis_sheni.altarTopY, 0], fov: 55 },
      sourceId: 'mizbeach_haolah',
      challenge: {
        kind: 'mc',
        prompt: { en: 'How long was the Kevesh, the ramp to the Mizbeach?', he: 'מה היה אורכו של הכבש העולה אל המזבח?' },
        choices: [
          { en: 'Sixteen amos', he: 'שש עשרה אמה' },
          { en: 'Fifty amos', he: 'חמישים אמה' },
          { en: 'Thirty-two amos', he: 'שלושים ושתים אמה' },
          { en: 'Twelve amos', he: 'שתים עשרה אמה' },
        ],
        correctIndex: 2,
        explanation: {
          en: 'Middos 3:3: the Kevesh stood on the south of the Mizbeach, thirty-two amos long and sixteen wide. It had no steps, as the Torah says, “Do not go up by steps to My altar” (Shmos 20:23).',
          he: 'מידות ג, ג: הכבש היה בדרום המזבח, ארכו שלושים ושתים אמה ורחבו שש עשרה. לא היו בו מעלות, שנאמר ״ולא תעלה במעלות על מזבחי״ (שמות כ, כג).',
        },
        sourceId: 'kevesh',
      },
    },
    {
      title: { en: 'The Heichal and the Ulam', he: 'ההיכל והאולם' },
      note: {
        en: 'Herod’s sanctuary was a hundred amos high, a hundred wide at the front and seventy at the rear. The Ulam projected fifteen amos beyond the House on each side (Middos 4:6–7). Inside the Heichal, forty amos long and twenty wide, stood the Menorah, the Shulchan and the golden Mizbeach.',
        he: 'היכל הורדוס היה גבוה מאה אמה, רחב מאה אמה בחזיתו ושבעים אמה מאחור. האולם בלט חמש עשרה אמה מכל צד של גוף הבית (מידות ד, ו–ז). בתוך ההיכל, שאורכו ארבעים אמה ורחבו עשרים, עמדו המנורה, השולחן ומזבח הזהב.',
      },
      era: 'bayis_sheni',
      cameraAmos: { pos: [-1, 147, 144], target: [-96, 60, 0], fov: 55 },
      sourceId: 'sheni_lion_sanctuary',
      challenge: {
        kind: 'find3d',
        prompt: { en: 'Click the House itself, the Heichal with the Ulam before it.', he: 'לחצו על הבית עצמו, ההיכל והאולם שלפניו.' },
        targetSourceIds: ['sheni_lion_sanctuary', 'heichal', 'ulam'],
        hint: { en: 'Look west, beyond the Mizbeach and the Kiyor.', he: 'הביטו מערבה, מעבר למזבח ולכיור.' },
        explanation: {
          en: 'The House stands at the western end of the Azarah. It is broad at the front, where the Ulam projects, and narrow at the rear.',
          he: 'הבית עומד בקצה המערבי של העזרה. הוא רחב בחזיתו, שם בולט האולם, וצר מאחור.',
        },
      },
    },
  ],
};

export const KEILIM_HALACHAH: ShiurLesson = {
  v: 1,
  id: 'keilim_halachah',
  title: { en: 'Sacred Vessels and Their Halachos', he: 'כלי המקדש והלכותיהם' },
  author: 'Third Beis HaMikdash 3D',
  description: {
    en: 'Inspect the Aron, the Menorah, the Shulchan and the Kiyor in the Keilim Studio, and learn the measures and rules behind each.',
    he: 'עיינו בארון, במנורה, בשולחן ובכיור בסטודיו כלי המקדש, ולמדו את המידות והדינים של כל אחד מהם.',
  },
  stops: [
    {
      title: { en: 'Aron HaBris', he: 'ארון הברית' },
      note: {
        en: 'Betzalel made the Aron two and a half amos long, one and a half wide and one and a half high (Shmos 25:10). It was three chests nested one inside another: two of gold around one of wood (Yoma 72b). Rishonim (Rashi & Ramban, Menachos 98b; Ba’al HaTurim; Sefer HaChinuch #95–109; Semag Positive #163–175) expound its golden crown (Zer Zahav) and permanent carrying poles (Badim). Open it in the Keilim Studio to see each layer.',
        he: 'בצלאל עשה את הארון באורך אמתיים וחצי, ברוחב אמה וחצי ובגובה אמה וחצי (שמות כה, י). שלושה ארונות היו זה בתוך זה, שניים של זהב ובאמצע אחד של עץ (יומא עב ע״ב). הראשונים (רש״י ורמב״ן, מנחות צח ע״ב; בעל הטורים; ספר החינוך מצוות צ״ה–ק״ט; סמ״ג עשין קס״ג–קע״ה) מבארים את זר הזהב ואת בדיו הקבועים. פתחו את הארון בסטודיו כלי המקדש כדי לראות כל שכבה.',
      },
      era: 'bayis_shlishi',
      cameraAmos: { pos: [-118.6, 13, 3.3], target: [-124, 11.6, 0], fov: 46 },
      keilimId: 'aron_habris',
      kedushahOverlay: true,
      sourceId: 'aron_habris',
      challenge: {
        kind: 'mc',
        prompt: { en: 'How many chests made up the Aron HaBris?', he: 'כמה ארונות היו בארון הברית?' },
        choices: [
          { en: 'One', he: 'אחד' },
          { en: 'Two', he: 'שניים' },
          { en: 'Three', he: 'שלושה' },
          { en: 'Four', he: 'ארבעה' },
        ],
        correctIndex: 2,
        explanation: {
          en: 'Yoma 72b teaches that Betzalel made three: gold outside, wood in the middle and gold inside. So the wood was covered with gold within and without, as the Torah says (Shmos 25:11).',
          he: 'במסכת יומא (עב ע״ב) שנינו שבצלאל עשה שלושה ארונות: של זהב מבחוץ, של עץ באמצע ושל זהב מבפנים. כך נתכסה העץ בזהב מבית ומחוץ, כמו שנאמר בתורה (שמות כה, יא).',
        },
        sourceId: 'aron_habris',
      },
    },
    {
      title: { en: 'The Menorah', he: 'המנורה' },
      note: {
        en: 'The Menorah was one piece of hammered gold with seven lamps (Shmos 25:31–37). It stood on the south side of the Heichal and the Shulchan on the north (Bava Basra 25b). In the Rambam’s view its branches are straight, as in this model.',
        he: 'המנורה הייתה מקשה אחת של זהב טהור, ועליה שבעה נרות (שמות כה, לא–לז). היא עמדה בדרום ההיכל והשולחן בצפונו (בבא בתרא כה ע״ב). לדעת הרמב״ם קני המנורה ישרים, כבדגם הזה.',
      },
      era: 'bayis_shlishi',
      cameraAmos: { pos: [-94.6, 12.8, 3.5], target: [-99, 11.7, 6.5], fov: 48 },
      keilimId: 'menorah',
      shittah: { menorahBranches: 'straight' },
      sourceId: 'menorah',
      challenge: {
        kind: 'find3d',
        prompt: { en: 'Find the Menorah in the Heichal and click it.', he: 'מצאו את המנורה שבהיכל ולחצו עליה.' },
        targetSourceIds: ['menorah', 'avodah_menorah'],
        hint: { en: 'It stands by the south wall, on your left as you face west.', he: 'היא עומדת ליד הכותל הדרומי, משמאלכם כשפניכם למערב.' },
        explanation: {
          en: 'The Menorah stood on the south side, opposite the Shulchan on the north (Bava Basra 25b).',
          he: 'המנורה עמדה בצד הדרומי, מול השולחן שבצפון (בבא בתרא כה ע״ב).',
        },
      },
    },
    {
      title: { en: 'The Shulchan and the Lechem HaPanim', he: 'השולחן ולחם הפנים' },
      note: {
        en: 'The Shulchan was two amos long, one wide and one and a half high (Shmos 25:23). On it lay twelve loaves of Lechem HaPanim in two stacks of six. They were replaced every Shabbos (Vayikra 24:5–8).',
        he: 'השולחן היה באורך שתי אמות, ברוחב אמה ובגובה אמה וחצי (שמות כה, כג). עליו הונחו שתים עשרה חלות לחם הפנים בשתי מערכות של שש. מחליפים אותן בכל שבת (ויקרא כד, ה–ח).',
      },
      era: 'bayis_shlishi',
      cameraAmos: { pos: [-95, 13.3, -3.5], target: [-99, 12, -7], fov: 49 },
      keilimId: 'shulchan',
      sourceId: 'shulchan',
      challenge: {
        kind: 'mc',
        prompt: { en: 'How many loaves of Lechem HaPanim lay on the Shulchan?', he: 'כמה חלות של לחם הפנים הונחו על השולחן?' },
        choices: [
          { en: 'Seven', he: 'שבע' },
          { en: 'Ten', he: 'עשר' },
          { en: 'Twelve', he: 'שתים עשרה' },
          { en: 'Twenty-four', he: 'עשרים וארבע' },
        ],
        correctIndex: 2,
        explanation: {
          en: 'The Torah commands twelve loaves, in two stacks of six (Vayikra 24:5–6). They match the twelve tribes.',
          he: 'התורה מצווה לשים שתים עשרה חלות, בשתי מערכות של שש (ויקרא כד, ה–ו). הן כנגד שנים עשר השבטים.',
        },
        sourceId: 'shulchan',
      },
    },
    {
      title: { en: 'The Kiyor', he: 'הכיור' },
      note: {
        en: 'The Kiyor stood between the Ulam and the Mizbeach, a little to the south (Middos 3:6). The Kohanim sanctified their hands and feet from it before each service (Shmos 30:18–21). Ben Katin gave it twelve spouts where it had two, so that many Kohanim could wash at once (Yoma 3:10).',
        he: 'הכיור עמד בין האולם למזבח, משוך מעט לדרום (מידות ג, ו). הכהנים קידשו ממנו ידיים ורגליים לפני כל עבודה (שמות ל, יח–כא). בתחילה היו לכיור שני דדים בלבד. בן קטין התקין בו שנים עשר דדים כדי שכהנים רבים יוכלו לקדש ידיים ורגליים בבת אחת (יומא ג, י).',
      },
      era: 'bayis_shlishi',
      cameraAmos: { pos: [-16, 10, 23], target: [-24, 5.7, 16], fov: 46 },
      keilimId: 'kiyor',
      sourceId: 'kiyor',
      challenge: {
        kind: 'find3d',
        prompt: { en: 'Click the Kiyor, the copper basin between the Ulam and the Mizbeach.', he: 'לחצו על הכיור, כלי הנחושת שבין האולם למזבח.' },
        targetSourceIds: ['kiyor', 'avodah_kiyor'],
        hint: { en: 'Look just south of the line from the Mizbeach to the Ulam.', he: 'חפשו מעט מדרום לקו שבין המזבח לאולם.' },
        explanation: {
          en: 'The Kiyor stood between the Ulam and the Mizbeach, shifted a little to the south, so that the Kohanim could wash on their way to the service (Middos 3:6).',
          he: 'הכיור עמד בין האולם למזבח, משוך מעט לדרום, כדי שהכהנים יקדשו ידיים ורגליים בדרכם אל העבודה (מידות ג, ו).',
        },
      },
    },
  ],
};

export const THREE_TEMPLES: ShiurLesson = {
  v: 1,
  id: 'three_temples',
  title: { en: 'Three Sanctuaries Compared', he: 'שלושה מקדשות: השוואה' },
  author: 'Third Beis HaMikdash 3D',
  description: {
    en: 'Travel from the Mishkan in the desert to the House of Shlomo, the House of Herod and the House of Yechezkel’s vision, and compare what changed.',
    he: 'מסע מן המשכן שבמדבר אל בית שלמה, אל בית הורדוס ואל בית חזון יחזקאל, והשוואה בין מה ששונה בכל אחד מהם.',
  },
  stops: [
    {
      title: { en: 'The Mishkan in the Desert', he: 'המשכן במדבר' },
      note: {
        en: 'The Mishkan was thirty amos long and ten wide and high. It was built of forty-eight gold-covered boards on silver sockets (Shmos 26:15–30), and four coverings were spread over it. Compare the boards of R’ Nechemyah and Rashi (an even amah thick) with those of R’ Yehudah (narrowing upward), and the goat hair lying on the linen (Rashi) with the goat hair a tefach above it (Netziv). It stood in a courtyard of a hundred by fifty amos and could be carried through the desert.',
        he: 'המשכן היה באורך שלושים אמה, ברוחב עשר אמות ובגובה עשר. הוא נבנה מארבעים ושמונה קרשים מצופי זהב על אדני כסף (שמות כו, טו–ל), וארבעה כיסויים נפרשו מעליו. השוו בין הקרשים של רבי נחמיה ורש״י (עובי אמה שווה) לקרשים של רבי יהודה (כלים והולכים), ובין יריעות העזים המונחות על השש (רש״י) ליריעות העזים הגבוהות ממנו טפח (נצי״ב). הוא עמד בחצר שאורכה מאה אמה ורחבה חמישים, ואפשר היה לשאת אותו במדבר.',
      },
      era: 'mishkan',
      cameraAmos: { pos: [-93, 16, 22], target: [-113, 7, 5], fov: 55 },
      sourceId: 'mishkan_kerashim_coverings',
      challenge: {
        kind: 'mc',
        prompt: { en: 'How many coverings were spread over the boards of the Mishkan?', he: 'כמה כיסויים נפרשו על קרשי המשכן?' },
        choices: [
          { en: 'Two', he: 'שניים' },
          { en: 'Three', he: 'שלושה' },
          { en: 'Four', he: 'ארבעה' },
          { en: 'Five', he: 'חמישה' },
        ],
        correctIndex: 2,
        explanation: {
          en: 'There were four: the woven Yeri’os with Cheruvim, the Yeri’os Izim of goat hair, the covering of red-dyed ram skins and the covering of Tachash skins (Shmos 26:1–14).',
          he: 'היו ארבעה: יריעות מעשה חושב ובהן כרובים, יריעות העזים, מכסה עורות אילים מאדמים ומכסה עורות תחשים (שמות כו, א–יד).',
        },
        sourceId: 'mishkan_kerashim_coverings',
      },
    },
    {
      title: { en: 'The House of Shlomo', he: 'בית שלמה' },
      note: {
        en: 'Shlomo’s House was sixty amos long, twenty wide and thirty high (Melachim I 6:2), with side chambers around it. In the court stood the Yam Shel Shlomo, a bronze basin ten amos across and five high that rested on twelve oxen (Melachim I 7:23–25).',
        he: 'בית שלמה היה באורך שישים אמה, ברוחב עשרים ובגובה שלושים (מלכים א ו, ב), ויציע מקיף אותו. בחצר עמד ים של שלמה, גיגית נחושת ברוחב עשר אמות ובגובה חמש, שעמדה על שנים עשר בקר (מלכים א ז, כג–כה).',
      },
      era: 'bayis_rishon',
      cameraAmos: { pos: [-23, 9, 56], target: [-38, 5, 46], fov: 55 },
      sourceId: 'rishon_yam_shel_shlomo',
      challenge: {
        kind: 'find3d',
        prompt: { en: 'Click the Yam Shel Shlomo, the great bronze basin on twelve oxen.', he: 'לחצו על ים של שלמה, הגיגית הגדולה העומדת על שנים עשר בקר.' },
        targetSourceIds: ['rishon_yam_shel_shlomo'],
        hint: { en: 'Look south of the Heichal, in the court.', he: 'חפשו מדרום להיכל, בחצר.' },
        explanation: {
          en: 'The Yam stood on the southeast of the House, on twelve bronze oxen that faced the four directions in groups of three (Melachim I 7:25, 7:39).',
          he: 'הים עמד בדרום מזרח הבית, על שנים עשר בקר נחושת ששלושה מהם פונים לכל אחת מארבע הרוחות (מלכים א ז, כה; ז, לט).',
        },
      },
    },
    {
      title: { en: 'The House of Herod', he: 'בית הורדוס' },
      note: {
        en: 'Herod rebuilt the Heichal a hundred amos high, a hundred wide at the front and seventy at the rear (Middos 4:6–7). In Bayis Sheni the Kodesh HaKodashim held no Aron. The Kohen Gadol set the pan of incense on the Even HaShtiyah (Yoma 5:2).',
        he: 'הורדוס בנה את ההיכל מחדש בגובה מאה אמה, ברוחב מאה אמה בחזית ושבעים אמה מאחור (מידות ד, ו–ז). בבית שני לא היה ארון בקודש הקודשים. הכהן הגדול הניח את מחתת הקטורת על אבן השתייה (יומא ה, ב).',
      },
      era: 'bayis_sheni',
      cameraAmos: { pos: [-1, 147, 144], target: [-96, 60, 0], fov: 55 },
      sourceId: 'sheni_lion_sanctuary',
      challenge: {
        kind: 'mc',
        prompt: { en: 'The sanctuary of Bayis Sheni was broad in front and narrow behind. Which animal did the Sages compare it to?', he: 'ההיכל של בית שני היה רחב מלפנים וצר מאחור. לאיזה בעל חיים השוו אותו חכמים?' },
        choices: [
          { en: 'An ox', he: 'שור' },
          { en: 'A lion', he: 'ארי' },
          { en: 'An eagle', he: 'נשר' },
          { en: 'A dove', he: 'יונה' },
        ],
        correctIndex: 1,
        explanation: {
          en: 'Middos 4:7 compares it to a lion: the Ulam projected fifteen amos on each side, so the House was broad in front and narrow behind, as a lion is.',
          he: 'במסכת מידות (ד, ז) הושווה ההיכל לארי: האולם בלט חמש עשרה אמה מכל צד, ולכן הבית היה רחב מלפנים וצר מאחור, כארי.',
        },
        sourceId: 'sheni_lion_sanctuary',
      },
    },
    {
      title: { en: 'The House of Yechezkel’s Vision', he: 'בית חזון יחזקאל' },
      note: {
        en: 'Yechezkel saw the future House in his vision (Yechezkel 40–48), including the prophetic altar tiers up to the 24×24 Ariel hearth (Yechezkel 43:13–17). The Rambam teaches that Melech HaMoshiach will build the Beis HaMikdash in its place (Hilchos Melachim 11:1; Sefer HaChinuch #95). In the vision, water flows out from beneath the threshold of the House toward the east (Yechezkel 47:1).',
        he: 'יחזקאל ראה בחזונו את הבית העתידי (יחזקאל מ–מח), ובו מדרגות המזבח עד אריאל בן עשרים וארבע על עשרים וארבע (יחזקאל מ״ג, י״ג–י״ז). הרמב״ם מלמד שמלך המשיח יבנה את בית המקדש במקומו (הלכות מלכים יא, א; ספר החינוך צ״ה). בחזון יוצאים מים מתחת למפתן הבית קדימה, לצד מזרח (יחזקאל מז, א).',
      },
      era: 'bayis_shlishi',
      cameraAmos: { pos: [-30, 21, 30], target: [-24, 4, 18], fov: 68 },
      sourceId: 'prophetic_spring',
      challenge: {
        kind: 'find3d',
        prompt: { en: 'Click the water that flows out from beneath the threshold of the House.', he: 'לחצו על המים היוצאים מתחת למפתן הבית.' },
        targetSourceIds: ['prophetic_spring'],
        hint: { en: 'Look beneath the threshold on the south side of the House, near the Mizbeach.', he: 'חפשו מתחת למפתן, בדרום הבית, סמוך למזבח.' },
        explanation: {
          en: 'The water flows eastward from beneath the threshold, on the south side of the Mizbeach, and grows into a river that heals the waters it reaches (Yechezkel 47:1–9).',
          he: 'המים יוצאים קדימה מתחת למפתן, מדרום למזבח, והופכים לנחל גדול שמרפא את המים שהוא מגיע אליהם (יחזקאל מז, א–ט).',
        },
      },
    },
  ],
};

export const STARTER_SHIURIM: readonly ShiurLesson[] = [MIDDOS_INTRO, KEILIM_HALACHAH, THREE_TEMPLES];

export const getStarterShiur = (id: string): ShiurLesson | undefined => STARTER_SHIURIM.find((lesson) => lesson.id === id);
