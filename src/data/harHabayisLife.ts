import type { EraCamera, TempleEraId } from './eras';
import type { SourceEntry } from './sources';

/**
 * Everyday life on Har HaBayis and in the Beis HaMikdash courts: the recurring
 * courts, purifications, circumambulation, donations, wood inspection, Torah
 * study, and 24-post watch that ran alongside the daily Tamid service.
 *
 * Coordinates are in amos (+X east, -X west, -Z north, +Z south, +Y up),
 * anchored to the Third Beis HaMikdash platform (500 × 500 amos) with era
 * adaptation handled by `src/builders/harHabayisLife.ts`.
 */

export type HarHabayisStationId =
  | 'har_hakafah_pilgrims'
  | 'har_sanhedrin_71'
  | 'har_courts_23'
  | 'har_thirteen_shofaros'
  | 'har_wood_chamber'
  | 'har_nazir_chamber'
  | 'har_metzora_nikanor'
  | 'har_sotah_kinnim'
  | 'har_torah_porticoes'
  | 'har_watch_24_posts';

export type StationSchedule = 'daytime' | 'always' | 'night_accent';

export interface HarHabayisStationSpec {
  readonly id: HarHabayisStationId;
  readonly schedule: StationSchedule;
  /**
   * Weekday business only: courts sitting in judgment, donations, wood-worm inspection, and the private offerings
   * of the Nazir, the Metzora and the Sotah. On Shabbos and Yom Tov these stations are hidden, while pilgrims,
   * Torah study, the Sanhedrin gathered at the Cheil, and the 24-post watch stay (`HarHabayisLifeController.setHolyDay`).
   */
  readonly weekdayOnly?: true;
  /** Anchor point on the Third Beis HaMikdash platform, in amos. */
  readonly anchorAmos: readonly [number, number, number];
  /** Eras where this activity is staged (adapted to each era's layout). */
  readonly eras: readonly TempleEraId[];
  /** Clickable Torah source entry (English + pure Hebrew). */
  readonly source: SourceEntry;
}

const ALL_SIX_ERAS: readonly TempleEraId[] = [
  'mishkan',
  'shiloh',
  'bayis_rishon',
  'bayis_sheni_ezra',
  'bayis_sheni',
  'bayis_shlishi',
];

const BUILT_TEMPLES: readonly TempleEraId[] = [
  'bayis_rishon',
  'bayis_sheni_ezra',
  'bayis_sheni',
  'bayis_shlishi',
];

const SECOND_AND_THIRD_TEMPLES: readonly TempleEraId[] = [
  'bayis_sheni_ezra',
  'bayis_sheni',
  'bayis_shlishi',
];

export const HAR_HABAYIS_STATIONS: readonly HarHabayisStationSpec[] = [
  {
    id: 'har_hakafah_pilgrims',
    schedule: 'daytime',
    anchorAmos: [190, 0, 12],
    eras: BUILT_TEMPLES,
    source: {
      id: 'har_hakafah_pilgrims',
      category: 'avodah',
      titleHe: 'הקפת הר הבית · דרך ימין ואבלים',
      titleEn: 'Circumambulation of Har HaBayis & Comforting Mourners',
      dimension: 'Outer Court walkway · Counterclockwise (to the right)',
      summary:
        'All who entered Har HaBayis walked counterclockwise to the right and exited to the left — except a mourner or one under a ban (Menudeh), who walked to the left so that passing visitors would stop and ask what befell him. They blessed the mourner: "May He Who dwells in this House comfort you." They blessed the Menudeh: "May He Who dwells in this House put it in your heart to heed the words of your colleagues, so they will draw you near."',
      citations: [
        {
          work: 'Mishnah Middos',
          ref: '2:2',
          note: 'All who enter Har HaBayis enter to the right, go around, and leave to the left, except one to whom something happened, who walks to the left. The blessing of the Menudeh follows Rabbi Yosi, as the Rambam rules.',
        },
        {
          work: 'Rambam, Hilchos Beis HaBechirah',
          ref: '7:3',
          note: 'The way round to the right, and the blessings for the mourner and the Menudeh.',
        },
      ],
      focusAmos: { pos: [172, 11, 42], target: [184, 1, 4], fov: 46 },
      hebrew: {
        dimension: 'שביל החצר החיצונה · הקפה לימין',
        summary:
          'כל הנכנסים להר הבית נכנסים דרך ימין ומקיפים ויוצאים דרך שמאל, חוץ ממי שאירעו דבר — אבל או מנודה — שמקיף לשמאל כדי שהעוברים ישאלו לשלומו ויברכוהו. לאבל אומרים: השוכן בבית הזה ינחמך. ולמנודה אומרים: השוכן בבית הזה יתן בלבך ותשמע לדברי חבריך ויקרבוך.',
        citations: [
          {
            work: 'משנה מדות',
            ref: 'ב:ב',
            note: 'כל הנכנסים להר הבית נכנסים דרך ימין ומקיפים ויוצאים דרך שמאל, והאבל והמנודה מקיפים לשמאל. ברכת המנודה כדברי רבי יוסי, וכן פסק הרמב״ם.',
          },
          {
            work: 'רמב״ם, הלכות בית הבחירה',
            ref: 'ז:ג',
            note: 'סדר הכניסה וההקפה בהר הבית, והברכות לאבל ולמנודה.',
          },
        ],
      },
    },
  },
  {
    id: 'har_sanhedrin_71',
    schedule: 'daytime',
    anchorAmos: [38, 0, 66],
    eras: SECOND_AND_THIRD_TEMPLES,
    source: {
      id: 'har_sanhedrin_71',
      category: 'avodah',
      titleHe: 'סנהדרין גדולה בלשכת הגזית',
      titleEn: 'Great Sanhedrin of 71 in Lishkas HaGazis (Chamber of Hewn Stone)',
      dimension: '71 judges · Semicircle · 2 scribes · 3 rows of students',
      summary:
        'The Supreme Court of seventy-one elders sat daily in a semicircle inside Lishkas HaGazis from the morning Tamid until the afternoon Tamid, with two scribes recording arguments for acquittal and conviction and three rows of disciples facing the bench.',
      citations: [
        {
          work: 'Mishnah Sanhedrin',
          ref: '4:3–4',
          note: 'The Sanhedrin sat like half a round threshing floor so all judges saw one another, with two scribes before them and three rows of scholars.',
        },
        {
          work: 'Mishnah Middos',
          ref: '5:4',
          note: 'The Great Sanhedrin examined priestly lineage in Lishkas HaGazis. A man found disqualified dressed in black and left. One accepted dressed in white and served with his fellow Kohanim. They made a festival and blessed G-d that no flaw was found in the lineage of Aharon’s descendants and that He chose them to serve in His holy House.',
        },
        {
          work: 'Bavli Sanhedrin',
          ref: '88b',
          note: 'Daily session hours from the morning Tamid through the afternoon Tamid.',
        },
      ],
      focusAmos: { pos: [58, 14, 55], target: [37, 1, 68], fov: 52 },
      hebrew: {
        dimension: 'שבעים ואחד דיינים · חצי גורן עגולה · שני סופרים',
        summary:
          'סנהדרין גדולה של שבעים ואחד זקנים ישבה בכל יום כחצי גורן עגולה בלשכת הגזית מתמיד של שחר עד תמיד של בין הערביים, ולפניהם שני סופרי הדיינים ושלוש שורות של תלמידי חכמים.',
        citations: [
          {
            work: 'משנה סנהדרין',
            ref: 'ד:ג–ד',
            note: 'סנהדרין הייתה כחצי גורן עגולה כדי שיהיו רואים זה את זה, ושני סופרים ושלוש שורות של תלמידים לפניהם.',
          },
          {
            work: 'משנה מדות',
            ref: 'ה:ד',
            note: 'בלשכת הגזית בדקה הסנהדרין הגדולה את ייחוס הכהנים. מי שנמצא בו פסול לבש שחורים ויצא. מי שלא נמצא בו פסול לבש לבנים ושימש עם אחיו הכהנים. עשו יום טוב ובירכו על שלא נמצא פסול בזרעו של אהרן ועל שבחר בהם לעבוד בבית קודשו.',
          },
          {
            work: 'בבלי סנהדרין',
            ref: 'פח ע״ב',
            note: 'זמני ישיבת בתי הדין מתמיד של שחר עד תמיד של בין הערביים.',
          },
        ],
      },
    },
  },
  {
    id: 'har_courts_23',
    schedule: 'daytime',
    weekdayOnly: true,
    anchorAmos: [205.5, 0.1, -28],
    eras: BUILT_TEMPLES,
    source: {
      id: 'har_courts_23',
      category: 'avodah',
      titleHe: 'בתי דין של עשרים ושלושה בפתחי הר הבית והעזרה',
      titleEn: 'Courts of 23 at the Mount & Azarah Gates',
      dimension: '23 judges each · Pesach Har HaBayis & Pesach HaAzarah',
      summary:
        'Two smaller Sanhedrins of twenty-three judges sat every weekday — one at the entrance to Har HaBayis and one at the entrance to the Azarah — hearing halachic inquiries from across the land and referring unresolved questions upward to Lishkas HaGazis.',
      citations: [
        {
          work: 'Mishnah Sanhedrin',
          ref: '11:2',
          note: 'Three courts sat in Jerusalem: one at the entrance to Har HaBayis, one at the entrance to the Azarah, and the Great Sanhedrin in Lishkas HaGazis.',
        },
        {
          work: 'Rambam, Hilchos Mamrim',
          ref: '1:4',
          note: 'How legal questions ascend from local courts to the gate courts and to the Great Court.',
        },
      ],
      focusAmos: { pos: [187, 9, -37], target: [205, 1.4, -28], fov: 48 },
      hebrew: {
        dimension: 'עשרים ושלושה דיינים · פתח הר הבית ופתח העזרה',
        summary:
          'שני בתי דין של עשרים ושלושה דיינים ישבו בכל יום חול — האחד בפתח הר הבית והאחד בפתח העזרה — לברר שאלות הלכה מכל ערי ישראל ולהעלותן לסנהדרין הגדולה.',
        citations: [
          {
            work: 'משנה סנהדרין',
            ref: 'יא:ב',
            note: 'שלושה בתי דינין היו שם: אחד יושב על פתח הר הבית, ואחד על פתח העזרה, ואחד בלשכת הגזית.',
          },
          {
            work: 'רמב״ם, הלכות ממרים',
            ref: 'א:ד',
            note: 'סדר עליית ההוראה מבתי הדין שבשערים אל בית הדין הגדול.',
          },
        ],
      },
    },
  },
  {
    id: 'har_thirteen_shofaros',
    schedule: 'daytime',
    weekdayOnly: true,
    anchorAmos: [156, 0, -46],
    eras: SECOND_AND_THIRD_TEMPLES,
    source: {
      id: 'har_thirteen_shofaros',
      category: 'vessels',
      titleHe: 'שלושה עשר שופרות ולשכת החותמות',
      titleEn: 'Thirteen Shofaros Chests, Moneychangers & Nesachim Tokens',
      dimension: '13 trumpet-shaped chests · Coin & token tables',
      summary:
        'Thirteen narrow-necked donation chests stood in the court for half-shekel dues, bird offerings, wood, frankincense, golden vessels, and voluntary offerings. Nearby, visitors exchanged coins for pure Tyrian shekalim and bought tokens (Chosamos) to redeem wine, fine flour, and oil for libations.',
      citations: [
        {
          work: 'Mishnah Shekalim',
          ref: '6:5',
          note: 'Thirteen trumpet-shaped chests stood in the Temple, each inscribed with its designated offering.',
        },
        {
          work: 'Mishnah Shekalim',
          ref: '5:3–4',
          note: 'Four seals in the Temple: calf, ram, kid, and sinner — visitors paid for a seal and received their exact flour, oil, and wine libations.',
        },
        {
          work: 'Mishnah Shekalim',
          ref: '1:3',
          note: 'On the 25th of Adar, moneychangers set up their tables inside the Temple precincts.',
        },
      ],
      focusAmos: { pos: [169, 10, -19], target: [156, 1, -40], fov: 56 },
      hebrew: {
        dimension: 'שלושה עשר שופרות · שולחנות השקלים והחותמות',
        summary:
          'שלושה עשר שופרות צרים למעלה ורחבים למטה עמדו במקדש לתקלין, לקינים, לעצים, ללבונה, לזהב לכפורת ולנדבות. לצידם ישבו השולחנים להחלפת מחצית השקל וממוני החותמות למסירת נסכים של יין, סולת ושמן.',
        citations: [
          {
            work: 'משנה שקלים',
            ref: 'ו:ה',
            note: 'שלושה עשר שופרות היו במקדש וכתוב עליהם תקלין חדתין, עתיקין, קינין, גוזלי עולה, עצים, לבונה, זהב לכפורת ושישה לנדבה.',
          },
          {
            work: 'משנה שקלים',
            ref: 'ה:ג–ד',
            note: 'ארבע חותמות היו במקדש לקבלת סולת, שמן ויין לנסכים.',
          },
          {
            work: 'משנה שקלים',
            ref: 'א:ג',
            note: 'בעשרים וחמישה באדר ישבו השולחנים במקדש.',
          },
        ],
      },
    },
  },
  {
    id: 'har_wood_chamber',
    schedule: 'daytime',
    weekdayOnly: true,
    anchorAmos: [78, 0, -74],
    eras: SECOND_AND_THIRD_TEMPLES,
    source: {
      id: 'har_wood_chamber',
      category: 'avodah',
      titleHe: 'תילוע העצים בלשכת העצים',
      titleEn: 'Daily Wood Inspection in Lishkas HaEitzim',
      dimension: 'Northeast court chamber · Fig, nut & oil-tree logs',
      summary:
        'Every day, Kohanim with physical disqualifications sat in the Wood Chamber peeling bark and examining every log for woodworms. Any piece with a worm was set aside from the altar pyre, ensuring only pure, unblemished wood burned on the Mizbeiach. They were accustomed to use wood of fig, nut and oil-tree.',
      citations: [
        {
          work: 'Mishnah Middos',
          ref: '2:5',
          note: 'Lishkas HaEitzim: there Kohanim with blemishes inspected the wood for worms, for any wood with a worm is unfit for the altar.',
        },
        {
          work: 'Mishnah Tamid',
          ref: '2:3',
          note: 'All wood is fit for the pyre except olive and vine, but they were accustomed to use branches of fig, nut and oil-tree.',
        },
        {
          work: 'Rambam, Hilchos Issurei Mizbeiach',
          ref: '6:2',
          note: 'Inspection of fresh and dried altar wood before it is brought to the Ma’arachah.',
        },
      ],
      focusAmos: { pos: [85, 9, -58], target: [76.6, 1.4, -74.5], fov: 46 },
      hebrew: {
        dimension: 'לשכת העצים · גזרי תאנה, אגוז ועץ שמן',
        summary:
          'בכל יום ישבו כהנים בעלי מומים בלשכת העצים, קילפו את הקליפות ובדקו כל עץ ועץ מפני תולעים, שכל עץ שנמצאה בו תולעת פסול מעל גבי המזבח. ורגילים היו בעצי תאנה, אגוז ועץ שמן.',
        citations: [
          {
            work: 'משנה מדות',
            ref: 'ב:ה',
            note: 'לשכת העצים ששם כהנים בעלי מומין מתלעים העצים, שכל עץ שנמצא בו תולעת פסול מעל גבי המזבח.',
          },
          {
            work: 'משנה תמיד',
            ref: 'ב:ג',
            note: 'כל העצים כשרים למערכה חוץ משל זית ושל גפן, אבל רגילים היו במורביות של תאנה, של אגוז ושל עץ שמן.',
          },
          {
            work: 'רמב״ם, הלכות איסורי מזבח',
            ref: 'ו:ב',
            note: 'בדיקת עצי המערכה מתולעים קודם העלאתם אל המזבח.',
          },
        ],
      },
    },
  },
  {
    id: 'har_nazir_chamber',
    schedule: 'daytime',
    weekdayOnly: true,
    anchorAmos: [78, 0, 74],
    eras: SECOND_AND_THIRD_TEMPLES,
    source: {
      id: 'har_nazir_chamber',
      category: 'avodah',
      titleHe: 'לשכת הנזירים · בישול השלמים ושילוח השיער',
      titleEn: 'Nazirite Chamber — Boiling the Shelamim & Shaving',
      dimension: 'Southeast court chamber · Hearth & cauldron',
      summary:
        'Upon completing their vow, Nazirites gathered in Lishkas HaNezirim, cooked their peace-offering ram in cauldrons over open hearths, shaved their consecrated hair, and cast it into the fire beneath the pot.',
      citations: [
        {
          work: 'Mishnah Middos',
          ref: '2:5',
          note: 'Lishkas HaNezirim: there Nazirites cooked their Shelamim, shaved their hair, and cast it under the pot.',
        },
        {
          work: 'Bamidbar',
          ref: '6:18',
          note: 'The Nazirite shall shave his consecrated head at the doorway of the Tent of Meeting and place the hair upon the fire under the peace-offering.',
        },
      ],
      focusAmos: { pos: [84, 8, 87], target: [78, 2.2, 74], fov: 44 },
      hebrew: {
        dimension: 'לשכת הנזירים · כירה ודוד',
        summary:
          'במלאת ימי נזירותם באו הנזירים ללשכת הנזירים, בישלו שם את איל השלמים בדודים, גילחו את ראש נזרם ושילחו את השיער אל האש שתחת הדוד.',
        citations: [
          {
            work: 'משנה מדות',
            ref: 'ב:ה',
            note: 'לשכת הנזירים ששם הנזירים מבשלים את שלמיהם ומגלחים את שיערם ומשלחים תחת הדוד.',
          },
          {
            work: 'במדבר',
            ref: 'ו:יח',
            note: 'וגילח הנזיר פתח אהל מועד את ראש נזרו ונתן על האש אשר תחת זבח השלמים.',
          },
        ],
      },
    },
  },
  {
    id: 'har_metzora_nikanor',
    schedule: 'daytime',
    weekdayOnly: true,
    anchorAmos: [50.4, 4, -3],
    eras: ALL_SIX_ERAS,
    source: {
      id: 'har_metzora_nikanor',
      category: 'avodah',
      titleHe: 'טהרת המצורע בשער המזרח',
      titleEn: 'Purification of the Metzora at the Eastern Gate',
      dimension: 'Eastern court entrance · Dam Asham & Log of Olive Oil',
      summary:
        'On the eighth day of purification, a healed Metzora stood outside the eastern entrance of the sanctuary court — the entrance of Ohel Moed in the Mishkan and Shiloh, the Eastern Gate in the First Temple, and Nikanor Gate in the Second Temple — and extended his right ear, right thumb, and right great toe inward so a Kohen standing inside could apply the guilt-offering blood, and then the olive oil that he held in his left palm.',
      citations: [
        {
          work: 'Mishnah Negaim',
          ref: '14:8–10',
          note: 'The Metzora stands at Nikanor Gate and puts his head, right hand and right foot inside. The Kohen applies the blood, and then oil that was poured into the palm.',
        },
        {
          work: 'Vayikra',
          ref: '14:14–18',
          note: 'The Asham blood, and then oil from the Kohen’s left palm (14:15), upon the right ear, thumb, and great toe.',
        },
      ],
      focusAmos: { pos: [46, 8, 1.6], target: [49.7, 6, -3], fov: 44 },
      hebrew: {
        dimension: 'מפתן השער המזרחי · דם האשם ולוג השמן',
        summary:
          'ביום השמיני לטהרתו עמד המצורע בפתח המזרחי של החצר — פתח אהל מועד במשכן ובשילה, השער המזרחי בבית ראשון, ושער ניקנור בבית שני — הכניס ראשו, ידו הימנית ורגלו הימנית פנימה, והכהן שבפנים נתן מדם האשם, ואחר כך מן השמן שבכף ידו השמאלית, על תנוך אזנו, על בהן ידו ועל בהן רגלו.',
        citations: [
          {
            work: 'משנה נגעים',
            ref: 'יד:ח–י',
            note: 'בא ועמד בשער ניקנור, הכניס ראשו וידו ורגלו, והכהן נותן מדם האשם ואחר כך מן השמן שנוצק לתוך הכף.',
          },
          {
            work: 'ויקרא',
            ref: 'יד:יד–יח',
            note: 'מתן דם האשם, ואחריו השמן שעל כף הכהן השמאלית (יד:טו), על תנוך האוזן הימנית ועל בהונות יד ימין ורגל ימין.',
          },
        ],
      },
    },
  },
  {
    id: 'har_sotah_kinnim',
    schedule: 'daytime',
    weekdayOnly: true,
    anchorAmos: [58, 4, -2.9],
    eras: ALL_SIX_ERAS,
    source: {
      id: 'har_sotah_kinnim',
      category: 'avodah',
      titleHe: 'קרבנות היחיד · קינים, תודה ומעמד סוטה',
      titleEn: 'Individual Offerings (Kinnim, Todah) & Sotah at the Gate',
      dimension: 'Eastern Azarah steps · Bird offerings & thanksgiving loaves',
      summary:
        'Throughout every weekday, individuals arrived at the Azarah entrance carrying wicker cages of turtledoves and young pigeons (Kinnim), baskets of forty Todah thanksgiving loaves, and voluntary meal-offerings. The scene also shows a Kohen with the Sotah scroll and earthen water vessel at the Eastern Gate. That rite was rare, and it later ceased (Sotah 9:9).',
      citations: [
        {
          work: 'Mishnah Sotah',
          ref: '1:5, 2:2',
          note: 'The Sotah is brought to the Eastern Gate (Nikanor); the Kohen takes water from the Kiyor in an earthen bowl, and earth from beneath a marble tile in the floor of the Heichal.',
        },
        {
          work: 'Mishnah Sotah',
          ref: '9:9',
          note: 'When adulterers became many the bitter waters ceased, and Rabban Yochanan ben Zakkai ended the rite.',
        },
        {
          work: 'Vayikra',
          ref: '7:12–13',
          note: 'Forty loaves of the Todah thanksgiving offering brought with the peace-offering.',
        },
        {
          work: 'Mishnah Kinnim',
          ref: '1:1',
          note: 'Pairs of turtledoves and young pigeons brought by new mothers and others, one for a Chatas and one for an Olah. The blood of the bird Chatas is applied below the red line of the altar, and that of the bird Olah above it.',
        },
      ],
      focusAmos: { pos: [67, 9, 1.8], target: [54.5, 5.4, -2], fov: 46 },
      hebrew: {
        dimension: 'מעלות שער העזרה · קיני עוף, לחמי תודה ומי סוטה',
        summary:
          'במשך כל שעות היום עלו יחידים אל פתח העזרה כשבידיהם כלובי תורים ובני יונה (קינים), סלי ארבעים לחמי תודה ומנחות נדבה. כאן מוצג גם מעמד השקיית הסוטה בשער המזרחי, שהיה נדיר ולבסוף פסק (סוטה ט:ט).',
        citations: [
          {
            work: 'משנה סוטה',
            ref: 'א:ה, ב:ב',
            note: 'העמדת הסוטה בשער ניקנור, מים מן הכיור בפיילי של חרס, ועפר מתחת לטבלת השיש שבקרקע ההיכל.',
          },
          {
            work: 'משנה סוטה',
            ref: 'ט:ט',
            note: 'משרבו המנאפים פסקו המים המרים, ורבן יוחנן בן זכאי הפסיקן.',
          },
          {
            work: 'ויקרא',
            ref: 'ז:יב–יג',
            note: 'ארבעים לחמי התודה המובאים עם זבח השלמים.',
          },
          {
            work: 'משנה קינים',
            ref: 'א:א',
            note: 'קיני תורים ובני יונה, אחד לחטאת ואחד לעולה. חטאת העוף נעשית למטה מחוט הסיקרא ועולת העוף נעשית למעלה ממנו.',
          },
        ],
      },
    },
  },
  {
    id: 'har_torah_porticoes',
    schedule: 'daytime',
    anchorAmos: [211, 0.1, -106],
    eras: ALL_SIX_ERAS,
    source: {
      id: 'har_torah_porticoes',
      category: 'avodah',
      titleHe: 'שיעורי תורה בסטווים שבהר הבית',
      titleEn: 'Torah Teaching Circles in the Porticoes',
      dimension: 'Outer Court colonnades · Sages & disciples',
      summary:
        'In the shaded colonnades lining Har HaBayis, Sages sat teaching Torah to circles of pilgrims and Jerusalem residents — as Rabban Yochanan ben Zakkai taught in the shadow of the Heichal, turning the outer courts into a vibrant house of study all day long.',
      citations: [
        {
          work: 'Bavli Pesachim',
          ref: '26a',
          note: 'Rabban Yochanan ben Zakkai sat in the shadow of the Heichal and expounded Torah all day long.',
        },
        {
          work: 'Bavli Sanhedrin',
          ref: '11b',
          note: 'Rabban Gamliel sat on a step of Har HaBayis, with Yochanan the scribe standing before him, and sent letters to the communities of Israel.',
        },
      ],
      focusAmos: { pos: [195, 8, -101], target: [211, 1.4, -107], fov: 44 },
      hebrew: {
        dimension: 'סטווי החצר החיצונה · חכמים ותלמידים',
        summary:
          'בצל הסטווים והעמודים שסביב הר הבית ישבו חכמי ישראל ודרשו תורה לרבים כל היום כולו, כרבן יוחנן בן זכאי שהיה יושב בצילו של היכל ודורש כל היום.',
        citations: [
          {
            work: 'בבלי פסחים',
            ref: 'כו ע״א',
            note: 'רבן יוחנן בן זכאי היה יושב בצילו של היכל ודורש כל היום כולו.',
          },
          {
            work: 'בבלי סנהדרין',
            ref: 'יא ע״ב',
            note: 'מעשה ברבן גמליאל שהיה יושב על גב מעלה בהר הבית, ויוחנן הסופר עומד לפניו, ושלח איגרות לקהילות ישראל.',
          },
        ],
      },
    },
  },
  {
    id: 'har_watch_24_posts',
    schedule: 'always',
    anchorAmos: [198.2, 0, -8.8],
    eras: ALL_SIX_ERAS,
    source: {
      id: 'har_watch_24_posts',
      category: 'avodah',
      titleHe: 'שמירת המשכן והמקדש · מחנה הלוויים ועשרים וארבעה משמרות',
      titleEn: 'Sanctuary Watch — Levitical Camp & 24 Temple Mount Posts',
      dimension: 'Levitical camp watch (Mishkan/Shiloh) · 21 Levi’im & 3 Kohanim posts (Temples)',
      summary:
        'As an honor and awe for the Sanctuary, the families of the Levi’im and Kohanim encamped around the Mishkan and Shiloh to guard it (Bamidbar 3:23–38). In the built Temples, Kohanim kept watch at three interior stations and Levi’im stood guard at twenty-one gates and corners around Har HaBayis. By day they guided crowds through the gates; by night the Officer of the Temple Mount patrolled with blazing torches from post to post.',
      citations: [
        {
          work: 'Bamidbar',
          ref: '3:23–38',
          note: 'In the wilderness, the families of Gershon, Kehas, and Merari encamped around the Mishkan on three sides, with Moshe, Aharon, and his sons guarding the east.',
        },
        {
          work: 'Mishnah Middos',
          ref: '1:1–2',
          note: 'Three places where Kohanim keep watch and twenty-one places where Levi’im keep watch; the Ish Har HaBayis makes his rounds with torches.',
        },
        {
          work: 'Rambam, Hilchos Beis HaBechirah',
          ref: '8:1–10',
          note: 'The positive commandment to guard the Sanctuary through the night as a mark of royal reverence.',
        },
      ],
      focusAmos: { pos: [183, 8, -17], target: [199, 2.4, -3], fov: 46 },
      hebrew: {
        dimension: 'שמירת מחנה הלוויים במשכן ובשילה · עשרים ואחד משמרות לוויים ושלושה כהנים במקדש',
        summary:
          'לכבוד ולתפארת לקודש חנו הלוויים והכהנים סביב המשכן ובשילה לשמור את משמרת הקודש (במדבר ג:כג–לח). ובמקדשים הקבועים שמרו הכהנים בשלושה מקומות והלוויים בעשרים ואחד מקומות בשערי הר הבית ופינותיו. ביום שימשו כשוערים והכווינו את העולים, ובלילה חיזר איש הר הבית על כל משמר ומשמר ואבוקות דולקות לפניו.',
        citations: [
          {
            work: 'במדבר',
            ref: 'ג:כג–לח',
            note: 'במדבר חנו בני גרשון, קהת ומררי סביב המשכן משלושה צדדים, ומשה ואהרן ובניו שמרו את המשמרת בקדם מזרחה.',
          },
          {
            work: 'משנה מדות',
            ref: 'א:א–ב',
            note: 'בשלושה מקומות הכהנים שומרים ובכ״א מקומות הלוויים שומרים, ואיש הר הבית מחזר על כל משמר.',
          },
          {
            work: 'רמב״ם, הלכות בית הבחירה',
            ref: 'ח:א–י',
            note: 'מצוות עשה לשמור את המקדש סביב כל הלילה דרך כבוד.',
          },
        ],
      },
    },
  },
];

export const HAR_HABAYIS_SOURCE_ENTRIES: readonly SourceEntry[] = HAR_HABAYIS_STATIONS.map((s) => s.source);

const view = (pos: EraCamera['pos'], target: EraCamera['target'], fov: number): EraCamera => ({ pos, target, fov });

const CAMP_VIEWS = {
  har_metzora_nikanor: view([-44.2, 4.2, 2.2], [-39.4, 2, -2.2], 44),
  har_sotah_kinnim: view([-20, 7, 6], [-33, 1.6, -2], 52),
  har_watch_24_posts: view([-16, 7, 16], [-31, 2, 5], 52),
};

/**
 * Where a guard of `SHENI_WATCH` stands in Herod's court, as [x, y, z, facing]. The list gives two upstairs posts of the
 * Kohanim on the line of the outer wall, and one post of the Levi'im below the terrace that the stairs of Lishkas HaGazis
 * need. So Beis HaNitzotz is watched from the floor behind its ledge, and Beis Avtinas from the clear strip behind the table
 * of the Sammanim (x = -23.5 to -16.5, z = 62.3 to 64.7). The southern terrace is there only when HaGazis is in the south.
 */
export function sheniWatchPost(
  [x, y, z, turn]: readonly [number, number, number, number], gazisInSouth = true,
): readonly [x: number, y: number, z: number, turn: number] {
  if (y > 30) return [x, y, z < 0 ? -64 : 65.7, turn];
  if (gazisInSouth && x === 26 && z > 0) return [x, 6, z, turn];
  return [x, y, z, turn];
}

/**
 * Where to look at each station in the earlier eras. The `focusAmos` of a source belongs to Bayis Shlishi, so without
 * these the app would leave the era in view.
 */
export const HAR_HABAYIS_VIEWS: Readonly<Partial<Record<TempleEraId, Partial<Record<HarHabayisStationId, EraCamera>>>>> = {
  mishkan: { ...CAMP_VIEWS, har_torah_porticoes: view([4, 9, 8], [-8, 1, 18.5], 50) },
  shiloh: { ...CAMP_VIEWS, har_torah_porticoes: view([-4, 9, 12], [-17, 1, 21.5], 50) },
  bayis_rishon: {
    har_hakafah_pilgrims: view([78, 11, 40], [66, 1, 8], 52),
    har_sanhedrin_71: view([-20, 12, -70], [-20, 1, -90], 64),
    har_courts_23: view([48, 9, -37], [58.4, 1.5, -22], 52),
    har_thirteen_shofaros: view([-18, 12, 74], [-28, 1, 94], 60),
    har_wood_chamber: view([62, 10, -64], [56, 1, -80], 50),
    har_nazir_chamber: view([64, 9, 92], [56, 2, 78], 46),
    har_metzora_nikanor: view([20.4, 4.2, 1], [25, 2, -2.4], 44),
    har_sotah_kinnim: view([46, 7, 15], [33, 1.8, 4], 52),
    har_torah_porticoes: view([-108, 10, 72], [-108, 1, 87.5], 66),
    har_watch_24_posts: view([43, 6.5, -3], [31, 2.2, -12], 46),
  },
  bayis_sheni_ezra: {
    har_hakafah_pilgrims: view([212, 11, 46], [192, 1, 14], 50),
    har_sanhedrin_71: view([64, 20, 26], [64, 8, 45], 62),
    har_courts_23: view([210, 9, -37], [220, 1.5, -22], 52),
    har_thirteen_shofaros: view([104, 16, -32], [92, 7, -52], 60),
    har_wood_chamber: view([150, 14, -31], [143.4, 7, -48.5], 50),
    har_nazir_chamber: view([151, 13, 59], [144, 8, 47.4], 48),
    har_metzora_nikanor: view([20.4, 17.6, 0.6], [25, 15.5, -2.9], 44),
    har_sotah_kinnim: view([53, 14, 3], [38, 9, -6], 54),
    har_torah_porticoes: view([125, 13, 12], [140, 7, 18], 46),
    har_watch_24_posts: view([186, 7, 85], [174, 2.4, 75.5], 46),
  },
  bayis_sheni: {
    har_hakafah_pilgrims: view([212, 11, 46], [192, 1, 14], 50),
    har_sanhedrin_71: view([13, 22.6, 58], [13, 17.8, 70], 70),
    har_courts_23: view([202, 9, -37], [211.6, 1.5, -22], 52),
    har_thirteen_shofaros: view([121, 14, -37], [108, 7, -54], 56),
    har_wood_chamber: view([150, 12.5, -36], [141, 7, -48], 52),
    har_nazir_chamber: view([146, 13.5, 53], [138, 7.4, 41], 52),
    har_metzora_nikanor: view([20.4, 17.6, 0.6], [25, 15.5, -2.9], 44),
    har_sotah_kinnim: view([43, 18.5, 5], [29.5, 15, -1.6], 50),
    har_torah_porticoes: view([231.4, 7, -28], [229.8, 1.4, -41], 56),
    har_watch_24_posts: view([188, 8, 71], [174, 2.4, 78.5], 46),
  },
};
