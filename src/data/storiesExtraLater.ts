/**
 * Additional Live 3D Animated Stories — Second & Third Beis HaMikdash, Bayis Rishon Rites & the Four Fast Days.
 *
 * Coordinates are in amos (+X east, -X west, -Z north, +Z south, +Y up; 1 amah = 0.48 m),
 * verified against `src/builders/templeEras.ts` (Bayis Sheni), `src/data/herodianMount.ts`,
 * and `src/data/dimensions.ts` (Bayis Shlishi).
 *
 * Every `he` string is 100% pure Hebrew (zero Latin letters).
 */
import type { TanachStorySpec } from './stories';

export const LATER_EXTRA_STORIES = {
  nikanor_doors: {
    id: 'nikanor_doors',
    title: {
      en: 'The Miracle of Nikanor’s Bronze Doors',
      he: 'נס דלתות ניקנור',
    },
    sourceBadge: {
      en: 'Yoma 38a · Middos 2:3 · Beis HaBechirah 5:4–5',
      he: 'יומא ל״ח ע״א · מדות ב׳, ג׳ · בית הבחירה ה׳, ד׳–ה׳',
    },
    scenes: [
      {
        id: 'nikanor_harbor',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'ruin_wind',
        title: {
          en: 'From Alexandria’s Storm to the Harbor of Akko',
          he: 'מן הסערה באלכסנדריה אל נמלה של עכו',
        },
        narration: {
          en: 'Sailing from Alexandria with two monumental bronze doors for the Beis HaMikdash, Nikanor faces a furious tempest. Sailors heave one door into the sea; when they reach for the second, Nikanor clings to it crying, “Throw me in with it!” Instantly the sea calms — and upon docking at Akko, the lost door rises miraculously from beneath the ship’s hull.',
          he: 'בהפליגו מאלכסנדריה של מצרים עם שתי דלתות נחושת אדירות למקדש פורצת סערה עזה בים. המלחים מטילים דלת אחת לים, וכשהם מבקשים להטיל את חברתה כורך ניקנור עצמו בה וקורא: ״הטילוני עמה!״ מיד נח הים מזעפו — ובהגיעם לנמל עכו שבה הדלת האבודה ועולה בנס מתחת לספינה.',
        },
        citation: {
          en: 'Yoma 38a · Mishnah Yoma 3:10',
          he: 'יומא ל״ח ע״א · משנה יומא ג׳, י׳',
        },
        sourceId: 'sheni_nikanor_doors',
        glide: [
          { t: 0, pos: [204, 8.8, 22], target: [230, 3.2, 0], fov: 52 },
          { t: 11, pos: [188, 9.2, 18], target: [212, 3.5, 0], fov: 50 },
        ],
      },
      {
        id: 'nikanor_hoist',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: {
          en: 'Hoisting the Twin Doors Atop the Fifteen Steps',
          he: 'העלאת הדלתות בראש חמש עשרה המעלות',
        },
        narration: {
          en: 'Escorted up to Jerusalem with trumpets and song, both burnished bronze leaves are carried across Ezras Nashim and hoisted up the fifteen semicircular steps to crown the ten-by-twenty-amah Upper Gate dividing Ezras Nashim from Ezras Yisrael.',
          he: 'בתרועה ובשמחה מעלים את שתי דלתות הנחושת לירושלים, נושאים אותן בעזרת נשים ומציבים אותן בראש חמש עשרה המעלות העגולות שבשער העליון — הפתח שגובהו עשרים אמה ורוחבו עשר בין עזרת נשים לעזרת ישראל.',
        },
        citation: {
          en: 'Mishnah Middos 2:3, 2:5–6 · Yoma 38a',
          he: 'משנה מדות ב׳, ג׳, ה׳–ו׳ · יומא ל״ח ע״א',
        },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [69, 17.8, -19], target: [29, 19.6, 0], fov: 62 },
          { t: 10, pos: [61, 19.8, -13], target: [28, 22.0, 0], fov: 60 },
        ],
      },
      {
        id: 'nikanor_sages',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: {
          en: 'Why the Sages Left Them Unplated in Bronze',
          he: 'מדוע הותירו חכמים את דלתות ניקנור בנחושתן',
        },
        narration: {
          en: 'When every other gate of the Azarah was later replaced with pure gold, the Sages ruled that Nikanor’s doors must stay unchanged — both in eternal tribute to the open miracle wrought for them at sea, and because their fine Corinthian bronze shone with a splendor rivaling gold.',
          he: 'כשנשתנו כל שאר שערי העזרה להיות של זהב פסקו חכמים שלא להחליף את דלתות ניקנור — הן מפני שנעשה בהן נס גלוי בים, והן מפני שנחושתן המובחרת מצהיבה ומאירה כשל זהב.',
        },
        citation: {
          en: 'Mishnah Middos 2:3 · Yoma 38a · Rambam, Beis HaBechirah 5:4–5',
          he: 'משנה מדות ב׳, ג׳ · יומא ל״ח ע״א · רמב״ם בית הבחירה ה׳, ד׳–ה׳',
        },
        sourceId: 'corinthian_bronze',
        glide: [
          { t: 0, pos: [6, 19.2, 11], target: [21, 17.8, 0], fov: 50 },
          { t: 10, pos: [5, 19.0, -10], target: [21, 18.0, 0], fov: 50 },
        ],
      },
      {
        id: 'nikanor_gleam',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: {
          en: '“Remembered With Praise” — A Bronze Glow Like Gold Across the Courts',
          he: '״מזכירים אותו לשבח״ — זוהר הנחושת כזהב מול ההיכל',
        },
        narration: {
          en: 'Flanked by its two side wickets and framing the sunlit Azarah, Mizbeach, and towering Heichal beyond, Sha’ar Nikanor gleams for every generation of pilgrims — fulfilling the Mishnah’s eternal tribute: “Miracles were done for Nikanor’s doors, and he was remembered with praise!”',
          he: 'בין שני הפשפשין שמימינו ומשמאלו מאיר שער ניקנור אל מול העזרה, המזבח וההיכל המתנשא מעבר לו — וכך קבעה המשנה זיכרון עולם: ״ניקנור נעשו ניסים לדלתותיו, והיו מזכירים אותו לשבח!״',
        },
        citation: {
          en: 'Mishnah Yoma 3:10 · Yoma 38a · Rambam, Beis HaBechirah 5:5',
          he: 'משנה יומא ג׳, י׳ · יומא ל״ח ע״א · רמב״ם בית הבחירה ה׳, ה׳',
        },
        sourceId: 'sheni_nikanor_doors',
        glide: [
          { t: 0, pos: [62, 17.5, 10], target: [30, 15.5, 0], fov: 52 },
          { t: 10, pos: [46, 17.8, 4], target: [24, 19.0, 0], fov: 52 },
        ],
      },
    ],
  },

  sanhedrin_gazis: {
    id: 'sanhedrin_gazis',
    title: {
      en: 'The Sanhedrin of Seventy-One in Lishkas HaGazis',
      he: 'הסנהדרין הגדולה בלשכת הגזית',
    },
    sourceBadge: {
      en: 'Sanhedrin 4:3–4, 11:2, 86b–88b · Middos 5:4',
      he: 'סנהדרין ד׳, ג׳–ד׳; י״א, ב׳; פ״ו–פ״ח · מדות ה׳, ד׳',
    },
    scenes: [
      {
        id: 'gazis_ascent',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: {
          en: 'Three Ascending Courts Across Har HaBayis',
          he: 'שלושה בתי דין עולים מהר הבית אל העזרה',
        },
        narration: {
          en: 'Whenever a difficult halachic question arises in any town in Israel, the local sage ascends to Jerusalem — first to the Court of Twenty-Three at the entrance of Har HaBayis, then to the second Court of Twenty-Three at the gate of the Azarah, and if still unresolved, onward to the Great Sanhedrin of Seventy-One.',
          he: 'כשמתעוררת שאלת הלכה חמורה בעיר מערי ישראל עולה החכם לירושלים — תחילה אל בית הדין של עשרים ושלושה בפתח הר הבית, אחר כך אל בית הדין של עשרים ושלושה בפתח העזרה, ואם לא שמעו הלכה ברורה עולים אל הסנהדרין הגדולה.',
        },
        citation: {
          en: 'Mishnah Sanhedrin 11:2 · Sanhedrin 86b, 88b · Rambam, Mamrim 1:4',
          he: 'משנה סנהדרין י״א, ב׳ · סנהדרין פ״ו ע״ב, פ״ח ע״ב · רמב״ם ממרים א׳, ד׳',
        },
        sourceId: 'har_courts_23',
        glide: [
          { t: 0, pos: [193, 10.6, -41.5], target: [211, 1.2, -22], fov: 54 },
          { t: 10, pos: [160, 12.0, -24], target: [132, 10.5, -6], fov: 52 },
        ],
      },
      {
        id: 'gazis_semicircle',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: {
          en: '“Like Half a Round Threshing Floor” in Lishkas HaGazis',
          he: '״כחצי גורן עגולה״ בלשכת הגזית',
        },
        narration: {
          en: 'Straddling the southern Azarah wall — half on holy ground and half on non-holy ground, since only kings of the House of David may sit in the Azarah — Lishkas HaGazis seats the seventy-one elders in a grand semicircle so every judge sees his fellows, with two scribes recording arguments and three rows of scholars seated before them.',
          he: 'לשכת הגזית בנויה חציה בקודש וחציה בחול, שאין ישיבה בעזרה אלא למלכי בית דוד בלבד. בחציה שבחול יושבים שבעים ואחד הזקנים כחצי גורן עגולה כדי שיראו זה את זה, ולפניהם שני סופרי הדיינים ושלוש שורות של תלמידי חכמים.',
        },
        citation: {
          en: 'Mishnah Sanhedrin 4:3–4 · Yoma 25a · Sanhedrin 88b',
          he: 'משנה סנהדרין ד׳, ג׳–ד׳ · יומא כ״ה ע״א · סנהדרין פ״ח ע״ב',
        },
        sourceId: 'har_sanhedrin_71',
        glide: [
          { t: 0, pos: [6.5, 27.6, 56.8], target: [13, 15.0, 69.4], fov: 66 },
          { t: 11, pos: [19.5, 26.8, 56.8], target: [13, 15.2, 69.8], fov: 64 },
        ],
      },
      {
        id: 'gazis_lineage',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: {
          en: 'Judging the Priesthood — Dressed in White for the Avodah',
          he: 'בדיקת הכהונה — לובש לבנים ונכנס לעבוד עם אחיו',
        },
        narration: {
          en: 'Here too the Great Sanhedrin examines the lineage and fitness of Kohanim. A Kohen confirmed pure and unblemished wraps himself in radiant white linen, steps across the boundary into the Azarah to serve beside his brothers, and celebrates a festive day crying: “Blessed be the Omnipresent that no blemish was found in the seed of Aharon!”',
          he: 'כאן ישבה הסנהדרין הגדולה ודנה את הכהונה. כהן שלא נמצא בו פסול לובש לבנים ומתעטף לבנים, נכנס אל העזרה ומשמש עם אחיו הכהנים — ויום טוב היו עושים ואומרים: ״ברוך המקום שלא נמצא פסול בזרעו של אהרן הכהן!״',
        },
        citation: {
          en: 'Mishnah Middos 5:4 · Kiddushin 76b',
          he: 'משנה מדות ה׳, ד׳ · קידושין ע״ו ע״ב',
        },
        sourceId: 'sheni_azarah_six_chambers',
        glide: [
          { t: 0, pos: [19, 21.8, 61], target: [13, 18.2, 69.5], fov: 54 },
          { t: 10, pos: [21, 22.4, 60.5], target: [14, 18.0, 64.0], fov: 54 },
        ],
      },
      {
        id: 'gazis_torah',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: {
          en: '“From Tziyon Shall Go Forth Torah”',
          he: '״כי מציון תצא תורה ודבר ה׳ מירושלים״',
        },
        narration: {
          en: 'Seated from the morning Tamid until the afternoon Tamid directly beside the Altar and Sanctuary, the Sanhedrin takes its vote and sends forth clear, unified Torah law to every community — keeping all of Israel bound together in one living Halachah.',
          he: 'מישיבתם מתמיד של שחר עד תמיד של בין הערביים בצד המזבח וההיכל מכריעים חכמי הסנהדרין את הדין ומוציאים הוראה ברורה אחת לכל ישראל — לקיים את הנאמר ״כי מציון תצא תורה ודבר ה׳ מירושלים״.',
        },
        citation: {
          en: 'Sanhedrin 88b · Devarim 17:8–11 · Yeshayahu 2:3',
          he: 'סנהדרין פ״ח ע״ב · דברים י״ז, ח׳–י״א · ישעיהו ב׳, ג׳',
        },
        sourceId: 'har_sanhedrin_71',
        glide: [
          { t: 0, pos: [15, 25.0, 60.5], target: [13, 18.5, 68], fov: 56 },
          { t: 10, pos: [7, 26.0, 61], target: [13, 18.5, 73], fov: 54 },
        ],
      },
    ],
  },

  parah_adumah: {
    id: 'parah_adumah',
    title: {
      en: 'The Parah Adumah Procession Across the Eastern Causeway',
      he: 'תהלוכת הפרה האדומה משער המזרח להר הזיתים',
    },
    sourceBadge: {
      en: 'Bamidbar 19:1–10 · Parah 3:6–11 · Middos 1:3, 2:4',
      he: 'במדבר י״ט, א׳–י׳ · פרה ג׳, ו׳–י״א · מדות א׳, ג׳; ב׳, ד׳',
    },
    scenes: [
      {
        id: 'parah_heifer',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: {
          en: 'The Unblemished Red Heifer Approaches Sha’ar Shushan',
          he: 'הפרה האדומה התמימה יוצאת אל שער שושן',
        },
        narration: {
          en: 'After seven days of stringent purification, the Kohen Gadol dressed in white linen prepares to lead the wholly red, unblemished heifer — upon which no yoke has ever rested — across the eastern esplanade toward Sha’ar Shushan, crowned with the carved relief of Shushan HaBirah.',
          he: 'לאחר שבעת ימי הפרשה וטהרה מוביל הכהן הגדול בבגדי לבן את הפרה האדומה התמימה — אשר אין בה מום ואשר לא עלה עליה עול — אל שער המזרח שעליו חקוקה צורת שושן הבירה.',
        },
        citation: {
          en: 'Bamidbar 19:2–3 · Mishnah Middos 1:3 · Parah 3:1, 3:7',
          he: 'במדבר י״ט, ב׳–ג׳ · משנה מדות א׳, ג׳ · פרה ג׳, א׳, ז׳',
        },
        sourceId: 'sheni_shushan_gate',
        glide: [
          { t: 0, pos: [231, 7.0, 16.5], target: [257, 3.6, 0.2], fov: 52 },
          { t: 10, pos: [246, 6.8, 12.5], target: [270, 5.0, 0], fov: 52 },
        ],
      },
      {
        id: 'parah_causeway',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'bikkurim_flute',
        title: {
          en: 'Arches Upon Arches Across the Kidron Valley',
          he: 'כבש כיפין על גבי כיפין מעל נחל קדרון',
        },
        narration: {
          en: 'From Sha’ar Shushan stretches a towering stone causeway built of arches upon arches, each arch centered over a solid pier below so no hidden grave in the valley can convey impurity upward. The elders of Israel walk ahead on foot as the Kohen, the heifer, and all their helpers cross toward Har HaMishchah.',
          he: 'משער שושן נמתח כבש אבן אדיר להר המשחה — כיפין על גבי כיפין וכיפה כנגד האוטם מפני קבר התהום שבעמק. זקני ישראל מקדימים ברגליהם אל ההר, והכהן השורף, הפרה וכל מסעדיה צועדים מזרחה על פני הכבש.',
        },
        citation: {
          en: 'Mishnah Parah 3:6–7 · Middos 1:3 · Rambam, Parah Adumah 3:1',
          he: 'משנה פרה ג׳, ו׳–ז׳ · מדות א׳, ג׳ · רמב״ם פרה אדומה ג׳, א׳',
        },
        sourceId: 'parah_adumah_causeway',
        glide: [
          { t: 0, pos: [312, 8.0, 52], target: [294, -15.5, 0], fov: 56 },
          { t: 11, pos: [364, 9.0, 50], target: [326, -14.5, 0], fov: 56 },
        ],
      },
      {
        id: 'parah_sightline',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'shiloh_whisper',
        title: {
          en: 'Over the Low Eastern Wall Straight Into the Heichal Doorway',
          he: 'מעל כותל המזרח הנמוך אל פתחו של היכל',
        },
        narration: {
          en: 'Every wall of Har HaBayis rose high except the eastern wall, deliberately built low so that the Kohen standing on Har HaMishchah facing west could gaze straight over it, through the aligned eastern gates, directly into the doorway of the Heichal while sprinkling the blood seven times toward Kodesh HaKodashim.',
          he: 'כל הכתלים שהיו שם היו גבוהים חוץ מכותל המזרחי, כדי שיעמוד הכהן השורף את הפרה בראש הר המשחה ופניו למערב, יתכוון ויראה מעל הכותל הנמוך ודרך השערים את פתחו של היכל ויזה מן הדם שבע פעמים כנגד בית קודש הקודשים.',
        },
        citation: {
          en: 'Bamidbar 19:4 · Mishnah Middos 2:4 · Parah 3:9 · Yoma 16a',
          he: 'במדבר י״ט, ד׳ · משנה מדות ב׳, ד׳ · פרה ג׳, ט׳ · יומא ט״ז ע״א',
        },
        sourceId: 'heichal',
        glide: [
          { t: 0, pos: [1015, 6.7, 5], target: [1005, 4.2, 0], fov: 46 },
          { t: 7, pos: [1011, 5.7, 2.5], target: [1002, 4.7, 0], fov: 49 },
          { t: 11, pos: [1006.8, 5.4, 1.1], target: [-70, 27, 0], fov: 42 },
        ],
      },
      {
        id: 'parah_ashes',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'celestial_fire',
        title: {
          en: 'Cedar, Hyssop & Crimson Wool — Ashes Divided in Three',
          he: 'עץ ארז, אזוב ושני תולעת — וחלוקת האפר לשלושה חלקים',
        },
        narration: {
          en: 'Cedar wood, hyssop, and scarlet wool are cast into the blazing tower of timber. Once burned, the ashes are beaten, sifted, and divided into three portions — for the Chel, for Har HaMishchah, and for all twenty-four priestly watches — purifying Israel until the tenth red heifer is prepared by Melech HaMashiach.',
          he: 'עץ ארז, אזוב ושני תולעת מושלכים אל תוך מערכת האש, ולאחר השריפה חובטים, כוברים וחולקים את האפר לשלושה חלקים — לחיל, להר המשחה ולכל המשמרות — לטהר את ישראל עד שיעשה המלך המשיח את הפרה העשירית.',
        },
        citation: {
          en: 'Bamidbar 19:5–10 · Mishnah Parah 3:8–11 · Rambam, Parah Adumah 3:3–4',
          he: 'במדבר י״ט, ה׳–י׳ · משנה פרה ג׳, ח׳–י״א · רמב״ם פרה אדומה ג׳, ג׳–ד׳',
        },
        sourceId: 'kohen_gadol',
        glide: [
          { t: 0, pos: [1018, 11, -12], target: [1007, 4, 0], fov: 50 },
          { t: 10, pos: [1017, 7.5, 7], target: [1009, 3.5, 1.5], fov: 54 },
        ],
      },
    ],
  },

  hakhel_king: {
    id: 'hakhel_king',
    title: {
      en: 'Hakhel — The King Reads the Torah in Ezras Nashim',
      he: 'מעמד הקהל — קריאת המלך בתורה בעזרת נשים',
    },
    sourceBadge: {
      en: 'Devarim 31:10–13 · Sotah 7:8, 41a–b · Rambam, Hilchos Chagigah 3:1–6',
      he: 'דברים ל״א, י׳–י״ג · סוטה ז׳, ח׳; מ״א ע״א–ע״ב · רמב״ם הלכות חגיגה ג׳, א׳–ו׳',
    },
    scenes: [
      {
        id: 'hakhel_galleries',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: {
          en: 'Men, Women & Children Fill Ezras Nashim',
          he: 'האנשים, הנשים והטף ממלאים את עזרת נשים',
        },
        narration: {
          en: 'At the close of the first festival day of Sukkos following the Shemittah year, trumpets ring throughout Jerusalem. A tall wooden Bimah rises in the center of Ezras Nashim as men, women, and even little children fill the courtyard and galleries — brought so reward is given to those who carry them.',
          he: 'במוצאי יום טוב הראשון של סוכות שבמוצאי שביעית תוקעים בחצוצרות בכל ירושלים ומעמידים בימה גדולה של עץ באמצע עזרת נשים. אנשים, נשים ואף טף ממלאים את הרחבה והגזוזטרות — כדי ליתן שכר למביאיהם.',
        },
        citation: {
          en: 'Devarim 31:10–12 · Mishnah Sotah 7:8 · Chagigah 3a',
          he: 'דברים ל״א, י׳–י״ב · משנה סוטה ז׳, ח׳ · חגיגה ג׳ ע״א',
        },
        sourceId: 'hakhel_bimah',
        glide: [
          { t: 0, pos: [128, 22.0, 25], target: [95.5, 9.2, 0], fov: 54 },
          { t: 10, pos: [118, 16.5, 22], target: [95.5, 9.5, 0], fov: 52 },
        ],
      },
      {
        id: 'hakhel_relay',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: {
          en: 'The Sefer Torah Passes From Hand to Hand',
          he: 'ספר התורה עובר מיד ליד ברוב כבוד והדר',
        },
        narration: {
          en: 'To glorify the Torah through many honored hands, the synagogue attendant takes the Sefer Torah and hands it to the head of the synagogue; he gives it to the Segan, the Segan gives it to the Kohen Gadol, and the Kohen Gadol presents it to the King, who stands in reverence to receive it.',
          he: 'כדי להדר את ספר התורה ברוב בני אדם נוטל חזן הכנסת ספר תורה ונותנו לראש הכנסת, ראש הכנסת נותנו לסגן, הסגן לכהן גדול וכהן גדול נותנו למלך — והמלך עומד ומקבלו ביראת כבוד.',
        },
        citation: {
          en: 'Mishnah Sotah 7:8 · Rambam, Hilchos Chagigah 3:4',
          he: 'משנה סוטה ז׳, ח׳ · רמב״ם הלכות חגיגה ג׳, ד׳',
        },
        sourceId: 'hakhel_bimah',
        glide: [
          { t: 0, pos: [110, 14.0, 14], target: [95.5, 11.2, 0], fov: 46 },
          { t: 10, pos: [105, 13.6, 10], target: [95.5, 11.6, 0], fov: 44 },
        ],
      },
      {
        id: 'hakhel_brother',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'shiloh_whisper',
        title: {
          en: '“Do Not Fear, Agrippas — You Are Our Brother!”',
          he: '״אל תתירא אגריפס — אחינו אתה, אחינו אתה!״',
        },
        narration: {
          en: 'Though permitted to sit, King Agrippas stands to read from Devarim — from “Eleh HaDevarim” and Shema through the tithes, the king’s passage, and the blessings and curses — earning the Sages’ praise. When he reaches “You may not set a foreigner over you,” tears stream from his eyes, and the multitude calls out: “You are our brother, you are our brother!”',
          he: 'אף שהמלך רשאי לשבת, אגריפס המלך עומד וקורא בפרשיות ספר דברים — ושבחוהו חכמים. כשהגיע לפסוק ״לא תוכל לתת עליך איש נכרי״ זלגו עיניו דמעות, וקראו לעומתו: ״אל תתירא אגריפס, אחינו אתה, אחינו אתה!״',
        },
        citation: {
          en: 'Mishnah Sotah 7:8 · Sotah 41a–b · Rambam, Chagigah 3:3–4',
          he: 'משנה סוטה ז׳, ח׳ · סוטה מ״א ע״א–ע״ב · רמב״ם הלכות חגיגה ג׳, ג׳–ד׳',
        },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [106, 14.8, -9], target: [95.5, 12.4, 0], fov: 44 },
          { t: 11, pos: [104, 14.4, 7], target: [95.5, 12.4, 0], fov: 42 },
        ],
      },
      {
        id: 'hakhel_trumpets',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: {
          en: 'Eight Blessings & Silver Trumpets — As at Mount Sinai',
          he: 'שמונה ברכות וחצוצרות כסף — כיום שניתנה תורה בסיני',
        },
        narration: {
          en: 'The King recites eight blessings — over the Torah, Avodah, thanksgiving, forgiveness, the Mikdash, Israel, the Kohanim, and prayer. As silver trumpets echo across Ezras Nashim, every listener hears the Torah with awe and trembling joy as if standing anew at Mount Sinai.',
          he: 'לאחר הקריאה מברך המלך שמונה ברכות — על התורה, העבודה, ההודיה, המחילה, המקדש, ישראל, הכהנים והתפילה. לקול חצוצרות הכסף מקשיב כל העם באימה ויראה וגילה ברעדה, כאילו מפי הגבורה הוא שומע כיום שניתנה תורה בסיני.',
        },
        citation: {
          en: 'Mishnah Sotah 7:8 · Rambam, Hilchos Chagigah 3:4–6 · Devarim 31:12–13',
          he: 'משנה סוטה ז׳, ח׳ · רמב״ם הלכות חגיגה ג׳, ד׳–ו׳ · דברים ל״א, י״ב–י״ג',
        },
        sourceId: 'avodah_chatzotzros',
        glide: [
          { t: 0, pos: [60, 16, 11], target: [36, 10, 0], fov: 52 },
          { t: 10, pos: [51, 12, -5], target: [37, 10, 0], fov: 55 },
        ],
      },
    ],
  },

  shechinah_return: {
    id: 'shechinah_return',
    title: {
      en: 'The Return of the Shechinah & The Sealed Eastern Gate',
      he: 'שוב כבוד ה׳ אל הבית השלישי והשער הסגור',
    },
    sourceBadge: {
      en: 'Yechezkel 43:1–12 · 44:1–3 · Rambam, Melachim 11:1',
      he: 'יחזקאל מ״ג, א׳–י״ב · מ״ד, א׳–ג׳ · רמב״ם מלכים י״א, א׳',
    },
    scenes: [
      {
        id: 'shechinah_east',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 14,
        audioCue: 'geulah_chorus',
        title: {
          en: '“Behold, the Glory of the G-d of Israel Came From the East!”',
          he: '״והנה כבוד אלוקי ישראל בא מדרך הקדים!״',
        },
        narration: {
          en: 'Led to the grand Eastern Gate of the Future Sanctuary, Yechezkel beholds the Glory of Hashem approaching from the east — His voice like the thunder of mighty waters, and the entire earth shining with His radiant Presence.',
          he: 'בהולכתו אל השער הפונה דרך הקדים רואה יחזקאל את כבוד אלוקי ישראל בא מן המזרח — וקולו כקול מים רבים, והארץ האירה מכבודו.',
        },
        citation: {
          en: 'Yechezkel 43:1–3',
          he: 'יחזקאל מ״ג, א׳–ג׳',
        },
        sourceId: 'outer_gates',
        glide: [
          { t: 0, pos: [410, 32, 22], target: [261, 14, 0], fov: 52 },
          { t: 5, pos: [355, 24, 14], target: [261, 11.5, 0], fov: 52 },
          { t: 10, pos: [308, 16, 5], target: [261, 9.8, 0], fov: 53 },
          { t: 14, pos: [281, 11, 0], target: [261, 8.8, 0], fov: 54 },
        ],
      },
      {
        id: 'shechinah_enters',
        era: 'bayis_shlishi',
        lighting: 'midday',
        durationSec: 16,
        audioCue: 'celestial_fire',
        title: {
          en: 'The Glory of Hashem Fills the Third Beis HaMikdash',
          he: 'כבוד ה׳ ממלא את בית המקדש השלישי',
        },
        narration: {
          en: 'Passing through the Eastern Gates into the hundred-amah House, the Glory of Hashem fills the entire Third Sanctuary. A voice calls out from within: “This is the place of My throne and the place of the soles of My feet, where I shall dwell among the Children of Israel forever!”',
          he: 'כבוד ה׳ בא אל הבית דרך השער הפונה קדים וממלא את הבית השלישי כולו, וקול נשמע מתוך הבית: ״את מקום כסאי ואת מקום כפות רגליי אשר אשכון שם בתוך בני ישראל לעולם!״',
        },
        citation: {
          en: 'Yechezkel 43:4–7, 43:10–12',
          he: 'יחזקאל מ״ג, ד׳–ז׳, י׳–י״ב',
        },
        sourceId: 'sanctuary_facade',
        glide: [
          { t: 0, pos: [281, 11, 0], target: [261, 8.8, 0], fov: 54 },
          { t: 2.4, pos: [222, 10, 0], target: [203, 9.3, 0], fov: 56 },
          { t: 4.3, pos: [182, 13, 0], target: [158, 11, 0], fov: 54 },
          { t: 6, pos: [124, 15, 0], target: [105, 13.8, 0], fov: 54 },
          { t: 8.1, pos: [71, 15, 0], target: [53, 14.3, 0], fov: 56 },
          { t: 10.1, pos: [30, 22, 0], target: [7, 23, 0], fov: 56 },
          { t: 11.4, pos: [-1, 24, 0], target: [-28, 22, 0], fov: 55 },
          { t: 12.8, pos: [-46, 21, 0], target: [-65, 18.6, 0], fov: 54 },
          { t: 15.5, pos: [-77, 20, 0], target: [-90, 20.8, 0], fov: 58 },
        ],
      },
      {
        id: 'shechinah_sealed',
        era: 'bayis_shlishi',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: {
          en: '“This Gate Shall Be Shut — It Shall Not Be Opened”',
          he: '״השער הזה סגור יהיה — לא ייפתח!״',
        },
        narration: {
          en: 'Returning to the outer Eastern Gate of the Sanctuary, Yechezkel sees its monumental bronze doors closed fast. Hashem declares: “This gate shall remain shut; no man shall enter by it, because Hashem, the G-d of Israel, has entered through it — therefore it shall remain shut forever!”',
          he: 'בשובו אל שער המקדש החיצון הפונה קדים רואה יחזקאל את דלתות הנחושת האדירות סגורות, וה׳ אומר לו: ״השער הזה סגור יהיה, לא ייפתח ואיש לא יבוא בו — כי ה׳ אלוקי ישראל בא בו, והיה סגור!״',
        },
        citation: {
          en: 'Yechezkel 44:1–2 · Rashi & Radak on Yechezkel 44:2',
          he: 'יחזקאל מ״ד, א׳–ב׳ · רש״י ורד״ק שם',
        },
        sourceId: 'east_gate_bronze_doors',
        glide: [
          { t: 0, pos: [266, 9.4, 3.5], target: [248, 9.0, 0], fov: 48 },
          { t: 10, pos: [265, 10.0, -3.5], target: [248, 9.5, 0], fov: 48 },
        ],
      },
      {
        id: 'shechinah_nasi',
        era: 'bayis_shlishi',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: {
          en: 'The Nasi in the Gate Vestibule — “Hashem Shammah!”',
          he: 'הנשיא באולם השער — ״ה׳ שמה״ לעולם',
        },
        narration: {
          en: 'Yet the Nasi — whom Radak identifies with King Mashiach — enters through the gate’s western vestibule to sit and partake of sacred bread before Hashem and departs by that same way, while the rebuilt Sanctuary stands in eternal peace and the city’s name from that day onward is “Hashem Shammah — Hashem is There!”',
          he: 'רק הנשיא — שלדברי הרד״ק הוא המלך המשיח — נכנס דרך אולם השער המערבי לשבת ולאכול לחם לפני ה׳ ומדרכו יצא, וכל ישראל מתכנסים בשלום נצח בהר הבית השלישי ושם העיר מיום ההוא ״ה׳ שמה״!',
        },
        citation: {
          en: 'Yechezkel 44:3, 48:35 · Radak on 44:3 · Rambam, Melachim 11:1',
          he: 'יחזקאל מ״ד, ג׳; מ״ח, ל״ה · רד״ק שם · רמב״ם מלכים י״א, א׳',
        },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [176, 8.6, 15], target: [200, 4.2, 0], fov: 52 },
          { t: 10, pos: [162, 14.2, 24], target: [204, 6.4, 0], fov: 54 },
        ],
      },
    ],
  },

  asarah_beteves: {
    id: 'asarah_beteves',
    title: { en: 'Tenth of Teves: The Siege of Jerusalem', he: 'עשרה בטבת — המצור על ירושלים' },
    sourceBadge: {
      en: 'Melachim II 25:1–3 · Yirmiyahu 7:2 · Yechezkel 24:1–2 · Zecharyah 8:19',
      he: 'מלכים ב׳ כ״ה, א׳–ג׳ · ירמיהו ז׳, ב׳ · יחזקאל כ״ד, א׳–ב׳ · זכריה ח׳, י״ט',
    },
    scenes: [
      {
        id: 'teves_siege_rings',
        era: 'bayis_rishon',
        lighting: 'twilight',
        durationSec: 13,
        audioCue: 'shofar_fanfare',
        title: { en: 'Siegeworks Close Around Jerusalem', he: '״ויבנו עליה דיק סביב״' },
        narration: {
          en: 'On the tenth of Teves, in the ninth year of King Tzidkiyahu, Nevuchadnetzar encamps against Jerusalem and builds a dayek — earthworks and timber stakes — all around her. Yechezkel teaches the duty of a watchman: seeing the sword approach, he blows the shofar to warn the people. Across Nachal Kidron the watchfires glow as the alarm echoes from the rampart, calling every heart to awaken.',
          he: 'בעשרה בטבת, בשנת תשע לצדקיהו המלך, חונה נבוכדנאצר על ירושלים ובונה עליה דיק סביב — סוללות עפר וכלונסאות עץ. יחזקאל מלמד את חובת הצופה: בראותו את החרב באה הוא תוקע בשופר להזהיר את העם. מעבר לנחל קדרון בוערות מדורות המצור וקול השופר מהדהד מן החומה לעורר את הלבבות.',
        },
        citation: { en: 'Melachim II 25:1 · Yechezkel 33:3–6 · Rambam, Taaniyos 5:1', he: 'מלכים ב׳ כ״ה, א׳ · יחזקאל ל״ג, ג׳–ו׳ · רמב״ם תעניות ה׳, א׳' },
        sourceId: 'asarah_beteves_siege',
        glide: [
          { t: 0, pos: [223, 12.5, 38], target: [264, 2.2, 10], fov: 54 },
          { t: 12, pos: [229, 19.5, 30], target: [430, -34, -2], fov: 52 },
        ],
      },
      {
        id: 'teves_yirmiyahu_teshuvah',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 13,
        audioCue: 'ketores_hush',
        title: { en: '“Stand in the Gate of the House of Hashem”', he: '״עמוד בשער בית ה׳״ — קריאת ירמיהו לתשובה' },
        narration: {
          en: 'Standing at the eastern gate of the House of Hashem, Yirmiyahu HaNavi calls out to King Tzidkiyahu’s emissaries and the people of Yehudah: trust not in stones alone, but mend your ways and deeds. Rambam teaches that this is the very heart of every fast day — to awaken our hearts and open the paths of teshuvah.',
          he: 'בשער המזרחי של בית ה׳ עומד ירמיהו הנביא וקורא אל שלוחי המלך צדקיהו ואל יושבי יהודה: אל תבטחו באבנים בלבד, כי אם היטיבו דרכיכם ומעלליכם. הרמב״ם מלמד שזו תכלית כל תעניות הציבור — לעורר את הלבבות ולפתוח דרכי התשובה.',
        },
        citation: { en: 'Yirmiyahu 7:2–4 · 21:1–2 · 26:2 · Rambam, Taaniyos 5:1–2', he: 'ירמיהו ז׳, ב׳–ד׳ · כ״א, א׳–ב׳ · כ״ו, ב׳ · רמב״ם תעניות ה׳, א׳–ב׳' },
        sourceId: 'asarah_beteves_siege',
        glide: [
          { t: 0, pos: [124, 10.5, 22], target: [94, 2.2, 0], fov: 54 },
          { t: 12, pos: [115, 7.6, 14], target: [94, 2.0, 0], fov: 52 },
        ],
      },
      {
        id: 'teves_yechezkel_day',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 13,
        audioCue: 'ketores_hush',
        title: { en: '“Write the Name of the Day, This Very Day”', he: '״כתוב לך את שם היום, את עצם היום הזה״' },
        narration: {
          en: 'On the tenth of Teves — “b’etzem hayom hazeh,” the exact phrase the Torah uses for Yom Kippur — Hashem tells Yechezkel in distant Bavel to record the very day the king of Bavel leaned upon Jerusalem. Beyond the eastern wall the dark siege smoke already climbs, yet inside the Azarah the Kohanim still ascend the Kevesh and keep the Tamid burning.',
          he: 'בעשרה בטבת — ״בעצם היום הזה״, כלשון התורה ביום הכיפורים — מצווה ה׳ את יחזקאל הרחק בבבל לכתוב את היום שבו סמך מלך בבל אל ירושלים. מעבר לחומה המזרחית כבר עולה עשן המצור, אך בתוך העזרה ממשיכים הכהנים לעלות בכבש ולקיים את אש התמיד.',
        },
        citation: { en: 'Yechezkel 24:1–2 · Vayikra 6:5–6 · Avudraham', he: 'יחזקאל כ״ד, א׳–ב׳ · ויקרא ו׳, ה׳–ו׳ · אבודרהם' },
        sourceId: 'asarah_beteves_siege',
        glide: [
          { t: 0, pos: [-34, 18.5, 33], target: [10, 7.0, 2], fov: 54 },
          { t: 12, pos: [-24, 15.5, 28], target: [16, 6.5, 0], fov: 52 },
        ],
      },
      {
        id: 'teves_water_ration',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 13,
        audioCue: 'ruin_wind',
        title: { en: 'Water and Bread Under Siege', he: 'מים ולחם במידה' },
        narration: {
          en: 'The siege tightens south of the Ophel and the City of David. King Chizkiyahu had brought the waters of Gichon inside the city walls, so every jar drawn from the cistern sustains life. Barley loaves grow scarce until “there was no bread for the people of the land,” yet the defenders share what remains and hold their posts.',
          he: 'המצור מתהדק מדרום לעופל ולעיר דוד. חזקיהו המלך הביא את מי הגיחון אל תוך חומות העיר, ועתה כל כד מים הנשאב מן הבור מחיה נפשות. לחם השעורים הולך ואוזל עד ש״לא היה לחם לעם הארץ״, אך המגינים מחלקים את הנותר ואינם עוזבים את משמרתם.',
        },
        citation: { en: 'Melachim II 25:2–3 · 20:20 · Divrei HaYamim II 32:30', he: 'מלכים ב׳ כ״ה, ב׳–ג׳ · כ׳, כ׳ · דברי הימים ב׳ ל״ב, ל׳' },
        sourceId: 'asarah_beteves_siege',
        glide: [
          { t: 0, pos: [-16, 10.5, 202], target: [8, 2.2, 226], fov: 54 },
          { t: 12, pos: [-20, 17, 200], target: [6, -3, 275], fov: 54 },
        ],
      },
      {
        id: 'teves_broad_wall_watch',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 13,
        audioCue: 'ruin_wind',
        title: { en: 'Holding Chizkiyahu’s Broad Wall', he: 'שמירת החומה הרחבה בימי המצור' },
        narration: {
          en: 'Across the Western Hill, Chizkiyahu’s Broad Wall — seven meters thick of massive fieldstone — shields the homes of the Mishneh quarter. Watchmen with shofars and braziers keep vigil atop the stone courses while the Babylonian siege line burns across the ridges beyond the valley.',
          he: 'בגבעה המערבית מגנה החומה הרחבה שבנה חזקיהו — חומת אבן אדירה בעובי שבעה מטרים — על בתי שכונת המשנה. צופים בשופרות ובמחתות אש עומדים על משמרתם בראש נדבכי החומה, בעוד קווי המצור הבבליים בוערים ברכסים שמעבר לגיא.',
        },
        citation: { en: 'Yeshayahu 22:10 · Divrei HaYamim II 32:5 · Melachim II 25:1–2', he: 'ישעיהו כ״ב, י׳ · דברי הימים ב׳ ל״ב, ה׳ · מלכים ב׳ כ״ה, א׳–ב׳' },
        sourceId: 'broad_wall',
        glide: [
          { t: 0, pos: [-728, -10, 492], target: [-828, -21, 456], fov: 54 },
          { t: 13, pos: [-792, -4, 488], target: [-888, -6, 405], fov: 54 },
        ],
      },
      {
        id: 'teves_zechariah_joy',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: 'The Fast of the Tenth Month Becomes Joy', he: '״וצום העשירי… לששון ולשמחה״' },
        narration: {
          en: 'Golden sunrise crowns the Third Beis HaMikdash. Silver trumpets and Levi’im lyres welcome a world in which Zecharyah’s promise comes true: the fast of the tenth month “shall become joy and gladness and cheerful festivals” — concluding with the eternal charge to “love truth and peace.”',
          he: 'זריחת שחר מוזהבת מאירה את בית המקדש השלישי. חצוצרות כסף וכינורות הלוויים מקבלים את פני היום שבו מתקיימת הבטחת זכריה: צום העשירי ״יהיה לבית יהודה לששון ולשמחה ולמועדים טובים״ — ובסיום הנבואה הצו הנצחי: ״והאמת והשלום אהבו״.',
        },
        citation: { en: 'Zecharyah 8:19 · Rosh Hashanah 18b · Rambam, Taaniyos 5:19', he: 'זכריה ח׳, י״ט · ראש השנה י״ח ע״ב · רמב״ם תעניות ה׳, י״ט' },
        sourceId: 'arba_tzomos_zechariah',
        glide: [
          { t: 0, pos: [176, 15.5, 38], target: [122, 3.8, 0], fov: 58 },
          { t: 12, pos: [158, 12.0, 26], target: [118, 5.5, 0], fov: 56 },
        ],
      },
    ],
  },

  shivah_asar_betammuz: {
    id: 'shivah_asar_betammuz',
    title: { en: 'Seventeenth of Tammuz: The Walls Are Breached', he: 'שבעה עשר בתמוז — הובקעה העיר' },
    sourceBadge: {
      en: 'Taanis 4:6 · 28b · Yerushalmi Taanis 4:5 · Sotah 49b · Zecharyah 8:19',
      he: 'תענית ד׳, ו׳ · כ״ח ע״ב · ירושלמי תענית ד׳, ה׳ · סוטה מ״ט ע״ב · זכריה ח׳, י״ט',
    },
    scenes: [
      {
        id: 'tammuz_luchos',
        era: 'mishkan',
        lighting: 'twilight',
        durationSec: 13,
        audioCue: 'ketores_hush',
        title: { en: 'Whole Luchos and Broken Luchos, Together', he: '״לוחות ושברי לוחות מונחות בארון״' },
        narration: {
          en: 'The first sorrow of the seventeenth of Tammuz is the breaking of the first Luchos. Nothing holy was thrown away. The whole second Luchos and the fragments of the first rest together in the Aron HaBris, and the Gemara learns from this to honor an elder who has forgotten his learning. They are drawn here beside the Aron so that you can see them. In truth they lie inside it.',
          he: 'הצרה הראשונה של שבעה עשר בתמוז היא שבירת הלוחות הראשונים. דבר שבקדושה לא הושלך. הלוחות השניים השלמים ושברי הראשונים מונחים יחד בארון הברית, ומכאן למדה הגמרא לכבד זקן ששכח את תלמודו. כאן הם מצוירים לצד הארון כדי שנוכל לראותם, ובאמת הם מונחים בתוכו.',
        },
        citation: { en: 'Mishnah Taanis 4:6 · Berachos 8b · Bava Basra 14a–b', he: 'משנה תענית ד׳, ו׳ · ברכות ח׳ ע״ב · בבא בתרא י״ד ע״א–ע״ב' },
        sourceId: 'shivah_asar_betammuz_breach',
        glide: [
          { t: 0, pos: [-120.3, 4.5, 3], target: [-122.9, 1.5, -1.2], fov: 66 },
          { t: 12, pos: [-120.4, 3.8, 1], target: [-121.8, 1.1, -3], fov: 58 },
        ],
      },
      {
        id: 'tammuz_wall_breach',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 13,
        audioCue: 'ruin_wind',
        title: { en: 'The Wall of the City Is Breached', he: '״והובקעה העיר״' },
        narration: {
          en: 'In the days of the First Temple the city was breached on the ninth of Tammuz. In the days of the Second it was breached on the seventeenth, and that is the date we keep. The Yerushalmi explains that in such trouble the count of the days itself became confused. Smoke drifts beyond the northern rampart, and the defenders stand fast around Har HaBayis.',
          he: 'בבית ראשון הובקעה העיר בתשעה בתמוז, ובבית שני בשבעה עשר בו, וזה היום שנקבע לצום. הירושלמי מסביר שמרוב הצרות התקלקל אף חשבון הימים. עשן עולה מעבר לחומה הצפונית, והמגינים עומדים על משמרתם סביב הר הבית.',
        },
        citation: { en: 'Yirmiyahu 52:6–7 · Taanis 28b · Yerushalmi Taanis 4:5', he: 'ירמיהו נ״ב, ו׳–ז׳ · תענית כ״ח ע״ב · ירושלמי תענית ד׳, ה׳' },
        sourceId: 'shivah_asar_betammuz_breach',
        glide: [
          { t: 0, pos: [24, 44, -420], target: [60, 8, -562], fov: 56 },
          { t: 12, pos: [44, 48, -448], target: [62, 2, -568], fov: 54 },
        ],
      },
      {
        id: 'tammuz_tamid_ceases',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 13,
        audioCue: 'ketores_hush',
        title: { en: 'The Daily Tamid Ceases', he: '״ובטל התמיד״' },
        narration: {
          en: 'For generations a lamb was offered every morning and every afternoon. Sotah 49b tells of an earlier siege, when baskets were let down from the wall to bring lambs for the Tamid. Now the baskets hang empty and no lamb remains. The Kohanim bow in silence beside the Mizbeach. The Mishnah does not say in which era the Tamid ceased on this day, and Rambam places it in the First Temple.',
          he: 'דורות על דורות הקריבו כבש בכל בוקר ובכל בין הערביים. במסכת סוטה מסופר על מצור קודם, שבו שלשלו קופות מן החומה כדי להעלות כבשים לתמיד. עתה הקופות תלויות ריקות ואין עוד כבש. הכהנים כורעים בדממה ליד המזבח. המשנה אינה מפרשת באיזה בית בטל התמיד ביום זה, והרמב״ם כותב שהיה זה בבית ראשון.',
        },
        citation: { en: 'Mishnah Taanis 4:6 · Sotah 49b · Rambam, Taaniyos 5:2', he: 'משנה תענית ד׳, ו׳ · סוטה מ״ט ע״ב · רמב״ם הלכות תעניות ה׳, ב׳' },
        sourceId: 'shivah_asar_betammuz_breach',
        glide: [
          { t: 0, pos: [16, 21, -2], target: [6, 18.5, -18], fov: 54 },
          { t: 12, pos: [15, 22, -6], target: [9, 26, -50], fov: 54 },
        ],
      },
      {
        id: 'tammuz_fourth_joy',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: 'Open Gates, and a Tamid That Never Ceases', he: '״צום הרביעי… לששון ולשמחה״' },
        narration: {
          en: 'The gates of the Third Beis HaMikdash stand wide open, and no one comes to break through them. “The fast of the fourth month shall become joy and gladness.” The Levi’im sing over the morning Tamid, which will not cease again.',
          he: 'שערי בית המקדש השלישי פתוחים לרווחה, ואין פורץ ואין צר. ״צום הרביעי יהיה לבית יהודה לששון ולשמחה״. הלוויים שרים על תמיד של שחר, שלא ייבטל עוד.',
        },
        citation: { en: 'Zecharyah 8:19 · Yeshayahu 60:11', he: 'זכריה ח׳, י״ט · ישעיהו ס׳, י״א' },
        sourceId: 'arba_tzomos_zechariah',
        glide: [
          { t: 0, pos: [184, 11, 0], target: [110, 11, 0], fov: 54 },
          { t: 11, pos: [158, 11.5, 0], target: [60, 16, 0], fov: 52 },
        ],
      },
    ],
  },

  tishah_beav: {
    id: 'tishah_beav',
    title: { en: 'Tishah BeAv: Two Destructions and an Unbroken Promise', he: 'תשעה באב — שני החורבנות והבטחה שלא פסקה' },
    sourceBadge: {
      en: 'Melachim II 25:8–9 · Taanis 29a, 30b · Shemos Rabbah 2:2 · Zecharyah 8:19',
      he: 'מלכים ב׳ כ״ה, ח׳–ט׳ · תענית כ״ט ע״א, ל׳ ע״ב · שמות רבה ב׳, ב׳ · זכריה ח׳, י״ט',
    },
    scenes: [
      {
        id: 'av_first_temple_dusk',
        era: 'bayis_rishon',
        lighting: 'twilight',
        durationSec: 13,
        audioCue: 'ruin_wind',
        title: { en: 'Toward Evening on the Ninth of Av', he: 'תשעה באב סמוך לחשכה' },
        narration: {
          en: 'The enemy entered the Heichal on the seventh of Av. Toward evening on the ninth they set it alight, and it burned through the whole of the tenth. Smoke rises over the House that Shlomo built. The Aron HaBris is not taken: on the view recorded in Yoma, King Yoshiyahu had hidden it in its place deep below.',
          he: 'בשבעה באב נכנסו אויבים להיכל, ובתשעה באב סמוך לחשכה הציתו בו את האור, והיה דולק כל יום העשירי. עשן עולה מעל הבית שבנה שלמה. ארון הברית לא נפל בידם: לפי הדעה המובאת ביומא גנזו יאשיהו המלך במקומו, עמוק מתחת לבית.',
        },
        citation: { en: 'Melachim II 25:8–9 · Yirmiyahu 52:12–13 · Taanis 29a · Yoma 52b–54a', he: 'מלכים ב׳ כ״ה, ח׳–ט׳ · ירמיהו נ״ב, י״ב–י״ג · תענית כ״ט ע״א · יומא נ״ב ע״ב–נ״ד ע״א' },
        sourceId: 'tishah_beav_churban',
        glide: [
          { t: 0, pos: [66, 17, 36], target: [-20, 12, 2], fov: 54 },
          { t: 12, pos: [76, 32, 52], target: [-66, 30, 0], fov: 54 },
        ],
      },
      {
        id: 'av_keys_heavenward',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 14,
        audioCue: 'shiloh_whisper',
        title: { en: 'The Keys Are Returned to Heaven', he: '״יהיו מפתחות מסורות לך״' },
        narration: {
          en: 'Young Kohanim climb to the roof of the Heichal with its keys in their hands. “Master of the Universe, since we did not merit to be faithful stewards, let the keys be returned to You!” They cast the keys toward Heaven. Taanis 29a tells this of the First Temple. Avos deRabbi Nosson tells of Kohanim who did the same when the Second was lost, and that is the House shown here.',
          he: 'פרחי כהונה עולים לגג ההיכל ומפתחותיו בידיהם. ״ריבונו של עולם, הואיל ולא זכינו להיות גזברים נאמנים, יהיו מפתחות מסורות לך!״ והם זורקים אותם כלפי מעלה. במסכת תענית נאמר הדבר על הבית הראשון. באבות דרבי נתן מסופר על כהנים שעשו כן בחורבן הבית השני, והוא הבית הנראה כאן.',
        },
        citation: { en: 'Taanis 29a · Avos deRabbi Nosson 4', he: 'תענית כ״ט ע״א · אבות דרבי נתן פרק ד׳' },
        sourceId: 'tishah_beav_churban',
        glide: [
          { t: 0, pos: [-43.5, 122.0, 13.5], target: [-60.5, 113.8, -0.5], fov: 54 },
          { t: 5, pos: [-45.5, 123.0, 10.5], target: [-61.0, 115.6, -1.0], fov: 54 },
          { t: 13, pos: [-43.0, 125.0, 7.5], target: [-62.0, 123.5, 0.0], fov: 56 },
        ],
      },
      {
        id: 'av_kotel_endures',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 13,
        audioCue: 'shiloh_whisper',
        title: { en: 'The Western Wall Endures', he: '״אין השכינה זזה מכותל המערבי״' },
        narration: {
          en: '“The Shechinah has never departed from the Western Wall.” Great stones from the destruction lie fallen on the street below the wall, where excavators uncovered them. The wall itself still stands, and Jews have come to pray toward it in every generation.',
          he: '״לעולם אין השכינה זזה מכותל המערבי״. אבנים גדולות מן החורבן מוטלות על הרחוב שלרגלי הכותל, במקום שבו חשפו אותן החופרים. הכותל עצמו עומד על תילו, ויהודים באים להתפלל לפניו בכל דור ודור.',
        },
        citation: { en: 'Shemos Rabbah 2:2 · Rambam, Beis HaBechirah 6:16', he: 'שמות רבה ב׳, ב׳ · רמב״ם הלכות בית הבחירה ו׳, ט״ז' },
        sourceId: 'tishah_beav_churban',
        glide: [
          { t: 0, pos: [-355.5, -34.0, 302.5], target: [-339, -46.5, 323], fov: 56 },
          { t: 12, pos: [-352.0, -35.5, 311.5], target: [-339, -45.5, 331], fov: 56 },
        ],
      },
      {
        id: 'av_fifth_joy',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: 'Those Who Mourned Her See Her Joy', he: '״זוכה ורואה בשמחתה״' },
        narration: {
          en: '“Whoever mourns for Jerusalem merits to see her joy.” Golden light spreads over the eternal Third Beis HaMikdash, and the fast of the fifth month has become a festival. The grandchildren of the mourners dance in its courts.',
          he: '״כל המתאבל על ירושלים זוכה ורואה בשמחתה״. אור של זהב נפרש על בית המקדש השלישי הנצחי, וצום החמישי נהפך למועד. נכדיהם של האבלים רוקדים בחצרותיו.',
        },
        citation: { en: 'Taanis 30b · Zecharyah 8:19 · Yeshayahu 66:10', he: 'תענית ל׳ ע״ב · זכריה ח׳, י״ט · ישעיהו ס״ו, י׳' },
        sourceId: 'arba_tzomos_zechariah',
        glide: [
          { t: 0, pos: [186, 33, 58], target: [138, 1.5, 10], fov: 56 },
          { t: 11, pos: [184, 44, 34], target: [60, 31, 0], fov: 54 },
        ],
      },
    ],
  },

  tzom_gedalyah: {
    id: 'tzom_gedalyah',
    title: { en: 'Tzom Gedalyah: The Last Ember and Ezra’s Return', he: 'צום גדליה — הגחלת האחרונה ושיבת ציון' },
    sourceBadge: {
      en: 'Melachim II 25:22–26 · Yirmiyahu 40–41 · Rosh Hashanah 18b · Ezra 3:1–6',
      he: 'מלכים ב׳ כ״ה, כ״ב–כ״ו · ירמיהו מ׳–מ״א · ראש השנה י״ח ע״ב · עזרא ג׳, א׳–ו׳',
    },
    scenes: [
      {
        id: 'gedalyah_pilgrims',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        hideTemple: true,
        durationSec: 14,
        audioCue: 'ruin_wind',
        title: { en: 'A Remnant Gathers, and Pilgrims Set Out', he: '״ומנחה ולבונה בידם״' },
        narration: {
          en: 'After the destruction Gedalyah ben Achikam gathers the remnant of Yehudah at Mitzpah. “Dwell in the land,” he tells them, and they bring in wine and summer fruit in plenty. Meanwhile, eighty mourners set out from Shechem, Shiloh and Shomron with Minchah and Levonah in their hands for the House of Hashem, unaware of the tragedy about to strike Mitzpah. This view shows the ruined mount they hoped to reach.',
          he: 'אחרי החורבן מקבץ גדליה בן אחיקם את שארית יהודה במצפה. ״שבו בארץ״, הוא אומר להם, והם אוספים יין וקיץ הרבה מאוד. בינתיים יוצאים שמונים אבלים משכם, משילה ומשומרון, ״ומנחה ולבונה בידם להביא בית ה׳״, בלא לדעת את האסון העומד לפקוד את מצפה. כאן נראה ההר החרב שאליו ביקשו להגיע.',
        },
        citation: { en: 'Yirmiyahu 40:7–12 · 41:4–5', he: 'ירמיהו מ׳, ז׳–י״ב · מ״א, ד׳–ה׳' },
        sourceId: 'tzom_gedalyah_remnant',
        glide: [
          { t: 0, pos: [17, 6, -2], target: [6.5, 2.4, -21], fov: 54 },
          { t: 13, pos: [22, 7.5, 8], target: [-8, 2.6, -8], fov: 54 },
        ],
      },
      {
        id: 'gedalyah_ember_out',
        era: 'bayis_rishon',
        lighting: 'twilight',
        hideTemple: true,
        durationSec: 13,
        audioCue: 'ruin_wind',
        title: { en: 'The Last Ember Goes Out', he: 'הגחלת האחרונה כבתה' },
        narration: {
          en: 'On the third of Tishrei Gedalyah is murdered at Mitzpah by Yishmael ben Nesanyah, and the remnant flees to Egypt in fear. Rambam says that the last ember of Israel was put out. We fast for him because “the death of the righteous is equal to the burning of the House of our G-d.”',
          he: 'בשלושה בתשרי נרצח גדליה במצפה בידי ישמעאל בן נתניה, והשארית בורחת מפחד למצרים. הרמב״ם כותב שבכך כבתה גחלתם האחרונה של ישראל. אנו צמים עליו, ״ללמדך ששקולה מיתתן של צדיקים כשריפת בית אלוקינו״.',
        },
        citation: { en: 'Yirmiyahu 41:1–3 · Rosh Hashanah 18b · Rambam, Taaniyos 5:2', he: 'ירמיהו מ״א, א׳–ג׳ · ראש השנה י״ח ע״ב · רמב״ם הלכות תעניות ה׳, ב׳' },
        sourceId: 'tzom_gedalyah_remnant',
        glide: [
          { t: 0, pos: [20.5, 8.2, 10.5], target: [6.5, 0.2, 0.0], fov: 54 },
          { t: 12, pos: [16.5, 6.4, 7.8], target: [7.0, 0.4, -0.4], fov: 50 },
        ],
      },
      {
        id: 'gedalyah_ezra_altar',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 13,
        audioCue: 'celestial_fire',
        title: { en: 'In the Seventh Month the Fire Returns', he: '״ויכינו המזבח על מכונותיו״' },
        narration: {
          en: 'Bavel’s seventy years of rule come to an end, and the exiles return. In Tishrei, the very month of Gedalyah’s death, they gather in Jerusalem as one. Yeshua ben Yotzadak and Zerubavel set the Mizbeach on its exact foundations, and the Tamid is offered again morning and afternoon. The ember burns once more. The House was not yet founded; you see it here as it would later stand.',
          he: 'מלאו לבבל שבעים שנה, והגולים שבים. בחודש תשרי, החודש שבו נהרג גדליה, הם נאספים ״כאיש אחד אל ירושלים״. ישוע בן יוצדק וזרובבל מכינים את המזבח על מכונותיו, ושוב מקריבים את התמיד בבוקר ובערב. הגחלת שבה לבעור. היכל ה׳ עוד לא יוסד אז, וכאן הוא נראה כפי שעמד לאחר מכן.',
        },
        citation: { en: 'Ezra 3:1–6 · Yirmiyahu 29:10', he: 'עזרא ג׳, א׳–ו׳ · ירמיהו כ״ט, י׳' },
        sourceId: 'tzom_gedalyah_remnant',
        glide: [
          { t: 0, pos: [11, 25, 43], target: [-8, 20, 22], fov: 54 },
          { t: 12, pos: [13, 28, 36], target: [-8, 20.5, 11], fov: 56 },
        ],
      },
      {
        id: 'gedalyah_seventh_joy',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: '“Love Truth and Peace”', he: '״והאמת והשלום אהבו״' },
        narration: {
          en: '“The fast of the seventh month shall become joy and gladness.” Gedalyah tried to hold a broken people together in peace. Zecharyah ends his promise with the same charge: “Love truth and peace.” At the southern gate of the Third Beis HaMikdash, all Israel comes in together.',
          he: '״וצום השביעי יהיה לבית יהודה לששון ולשמחה״. גדליה ביקש לאחד בשלום עם שבור, וזכריה חותם את הבטחתו באותה בקשה: ״והאמת והשלום אהבו״. בשער הדרום של בית המקדש השלישי נכנסים כל ישראל יחד.',
        },
        citation: { en: 'Zecharyah 8:19 · Yechezkel 40:24–28', he: 'זכריה ח׳, י״ט · יחזקאל מ׳, כ״ד–כ״ח' },
        sourceId: 'arba_tzomos_zechariah',
        glide: [
          { t: 0, pos: [16, 15, 158], target: [0, 7, 118], fov: 54 },
          { t: 11, pos: [3, 13, 150], target: [0, 18, 70], fov: 54 },
        ],
      },
    ],
  },

  jerusalem_expansion: {
    id: 'jerusalem_expansion',
    title: {
      en: 'Ceremonial Expansion of Jerusalem & the Azarah',
      he: 'הוספה על ירושלים ועל העזרות',
    },
    sourceBadge: {
      en: 'Shevuos 14a–15b · Rambam, Beis HaBechirah 6:10–13',
      he: 'שבועות י״ד ע״א–ט״ו ע״ב · רמב״ם בית הבחירה ו׳, י׳–י״ג',
    },
    scenes: [
      {
        id: 'expansion_assembly',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'shofar_fanfare',
        title: {
          en: 'King, Prophet, Urim veTumim & Sanhedrin of Seventy-One',
          he: 'המלך, הנביא, האורים ותומים וסנהדרין של שבעים ואחד',
        },
        narration: {
          en: 'Neither the walls of Jerusalem nor the courtyards of the Beis HaMikdash may ever be enlarged by royal decree alone. As Rambam codifies from Shevuos, every expansion requires a King, a Prophet, the Kohen Gadol wearing the Urim veTumim, and the Great Sanhedrin of Seventy-One gathered together before the Sanctuary.',
          he: 'אין מוסיפין על העיר ירושלים ולא על עזרות המקדש אלא על פי מלך, נביא, אורים ותומים וסנהדרין של שבעים ואחד זקנים — כולן נאספים כאחד לפני ההיכל לקדש את התחום החדש בהסכמה שלמה.',
        },
        citation: {
          en: 'Mishnah Shevuos 2:2 · Shevuos 14a–15b · Rambam, Beis HaBechirah 6:10–11',
          he: 'משנה שבועות ב׳, ב׳ · שבועות י״ד ע״א–ט״ו ע״ב · רמב״ם בית הבחירה ו׳, י׳–י״א',
        },
        sourceId: 'jerusalem_expansion_rite',
        glide: [
          { t: 0, pos: [64, 11.5, 19], target: [34, 3.2, -1], fov: 52 },
          { t: 11, pos: [56, 7.6, 14], target: [38, 2.8, 0], fov: 48 },
        ],
      },
      {
        id: 'expansion_todah_procession',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: {
          en: 'Two Loaves of Todah Along the New Boundary',
          he: 'שתי חלות תודה מהלכות על הגבול החדש',
        },
        narration: {
          en: 'Walking along the newly staked perimeter, Kohanim bear two loaves of thanksgiving (Todah) in solemn procession behind the Sanhedrin. As Shevuos 15b explains, the inner loaf closer to the Sanctuary is carried aloft and eaten at the boundary to seal its sanctity, while the outer trailing loaf is burned upon completion.',
          he: 'בצעידה איטית לאורך התחום החדש נושאים הכהנים שתי חלות של תודה מאחורי הסנהדרין: הפנימית הקרובה למקדש נישאת ברום ונאכלת בגבול לקדש את המקום, והחיצונית ההולכת מאחריה נשרפת בסיום המעמד.',
        },
        citation: {
          en: 'Shevuos 15a–b · Rambam, Beis HaBechirah 6:12',
          he: 'שבועות ט״ו ע״א–ע״ב · רמב״ם בית הבחירה ו׳, י״ב',
        },
        sourceId: 'jerusalem_expansion_rite',
        glide: [
          { t: 0, pos: [58, 7.8, 52], target: [48, 2.5, 34], fov: 50 },
          { t: 11, pos: [68, 7.2, 46], target: [54, 2.5, 35], fov: 48 },
        ],
      },
      {
        id: 'expansion_tehillim_corner',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: {
          en: '“Mizmor Shir Chanukas HaBayis” at Every Corner',
          he: '״מזמור שיר חנוכת הבית״ בקרן העזרה',
        },
        narration: {
          en: 'Halting at the corner of the outer court, the Levitical choir lifts cedar lyres and harps while Kohanim sound silver trumpets. Reciting Tehillim 30 — “Mizmor Shir Chanukas HaBayis” — and Tehillim 91, they consecrate every stone and angle forever.',
          he: 'בקרן החצר החיצונית עומדים הלויים בכינורות ובנבלים והכהנים בחצוצרות כסף. הם אומרים מזמור שיר חנוכת הבית לדוד (תהילים ל׳) ויושב בסתר עליון (תהילים צ״א), ומקדשים את הקרן ואת כל האבנים לדורות עולם.',
        },
        citation: {
          en: 'Shevuos 15b · Rambam, Beis HaBechirah 6:12–13 · Tehillim 30 & 91',
          he: 'שבועות ט״ו ע״ב · רמב״ם בית הבחירה ו׳, י״ב–י״ג · תהילים ל׳, צ״א',
        },
        sourceId: 'jerusalem_expansion_rite',
        glide: [
          { t: 0, pos: [54, 8.8, 78], target: [29, 3.2, 60], fov: 52 },
          { t: 11, pos: [48, 7.2, 72], target: [30, 3.0, 58], fov: 50 },
        ],
      },
    ],
  },

  urim_vetumim_inquiry: {
    id: 'urim_vetumim_inquiry',
    title: {
      en: 'Consulting the Urim veTumim',
      he: 'השאלה באורים ותומים',
    },
    sourceBadge: {
      en: 'Yoma 73a–b · Rambam, Klei HaMikdash 10:10–13',
      he: 'יומא ע״ג ע״א–ע״ב · רמב״ם כלי המקדש י׳, י׳–י״ג',
    },
    scenes: [
      {
        id: 'urim_approach',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: {
          en: 'Only for King, Av Beis Din, or the Nation’s Need',
          he: 'שואלין בהם רק למלך, לאב בית דין ולצרכי ציבור',
        },
        narration: {
          en: 'During the First Temple era — while the Shechinah dwelled visibly within the Devir — the Urim veTumim could never be consulted for a private affair. Only a King, an Av Beis Din, or one upon whom the entire community depended approached the Kohen Gadol at the Ulam threshold.',
          he: 'בימי הבית הראשון — בעת ששרתה השכינה בדביר — לא היו שואלין באורים ותומים להדיוט. רק למלך, לאב בית דין או למי שהציבור תלוי בו היו באים ביראת כבוד לפני הכהן הגדול שבפתח האולם.',
        },
        citation: {
          en: 'Mishnah Yoma 7:5 · Yoma 21b, 73a · Rambam, Klei HaMikdash 10:12',
          he: 'משנה יומא ז׳, ה׳ · יומא כ״א ע״ב, ע״ג ע״א · רמב״ם כלי המקדש י׳, י״ב',
        },
        sourceId: 'urim_vetumim_protocol',
        glide: [
          { t: 0, pos: [-46, 5.2, 6.2], target: [-64, 3.0, 0], fov: 50 },
          { t: 10, pos: [-51, 4.4, 4.2], target: [-64.5, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'urim_question',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'shiloh_whisper',
        title: {
          en: 'Facing Westward — One Quiet Question at a Time',
          he: 'פניו כלפי השכינה — שאלה אחת בלחש',
        },
        narration: {
          en: 'Robed in all eight Bigdei Zahav, the Kohen Gadol stands facing westward toward the Aron and the Shechinah. The King or Av Beis Din stands humbly behind him — never facing him as an equal — and whispers one single question softly, like a person praying alone before his Creator.',
          he: 'הכהן הגדול לבוש שמונה בגדי זהב עומד ופניו למערב כנגד השכינה והארון. המלך או אב בית הדין עומד בענווה מאחוריו ושואל בקול נמוך — כאדם המתפלל בינו לבין עצמו — שאלה אחת בלבד בכל פעם.',
        },
        citation: {
          en: 'Yoma 73a–b · Rambam, Klei HaMikdash 10:11–13',
          he: 'יומא ע״ג ע״א–ע״ב · רמב״ם כלי המקדש י׳, י״א–י״ג',
        },
        sourceId: 'urim_vetumim_protocol',
        glide: [
          { t: 0, pos: [-60.5, 3.8, -5.6], target: [-64.5, 2.6, 0], fov: 48 },
          { t: 11, pos: [-62.4, 3.4, -4.0], target: [-64.8, 2.7, 0], fov: 46 },
        ],
      },
      {
        id: 'urim_letters_answer',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'celestial_fire',
        title: {
          en: 'The Choshen Stones Protrude & Glow With the Answer',
          he: 'אותיות החושן בולטות ומאירות את התשובה',
        },
        narration: {
          en: 'Engraved upon the twelve Choshen gemstones are the names of the twelve tribes, Avraham, Yitzchak, Yaakov, and Shivtei Yeshurun — containing every letter of the Alef-Beis. Enveloped by Ruach HaKodesh, the Kohen Gadol gazes downward as the chosen letters subtly protrude and shimmer with warm golden light, spelling out the Divine counsel.',
          he: 'על שתים עשרה אבני החושן חקוקים שמות השבטים, אברהם, יצחק, יעקב ושבטי ישורון — ובהם כל אותיות האלף־בית. ברוח הקודש מביט הכהן הגדול בחושן, ורואה את האותיות הנבחרות בולטות ומאירות בזוהר זהב עדין ומצטרפות לתשובה.',
        },
        citation: {
          en: 'Shemos 28:30 · Yoma 73b · Rambam, Klei HaMikdash 10:11',
          he: 'שמות כ״ח, ל׳ · יומא ע״ג ע״ב · רמב״ם כלי המקדש י׳, י״א',
        },
        sourceId: 'choshen_mishpat',
        glide: [
          { t: 0, pos: [-71.2, 3.1, 1.5], target: [-65.2, 2.65, 0], fov: 38 },
          { t: 11, pos: [-69.0, 2.95, -1.2], target: [-65.2, 2.65, 0], fov: 38 },
        ],
      },
    ],
  },
} satisfies Record<string, TanachStorySpec>;
