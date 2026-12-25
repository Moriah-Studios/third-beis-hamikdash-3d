/**
 * Interactive Mini Playthroughs ("Walk in Their Footsteps") inside the 3D Beis HaMikdash.
 *
 * Lazy-loaded strictly on demand when the user starts a journey so zero bytes are added to initial startup.
 * Every scenario places the user at eye level with authentic halachic choices, immediate Mishnah / Gemara /
 * Rambam feedback, earned mitzvah badges, live lighting/era transitions, and clickable Torah source links.
 *
 * Every `he` string is 100% pure Hebrew (zero Latin letters).
 */
import type { Vec3 } from './dimensions';
import type { TempleEraId } from './eras';
import type { TimeOfDay } from '../engine/scene';
import type { GuideId } from '../ui/hud';
import { PILGRIM_EYE } from './grandeur';
import type { ShittahOptions } from './shittos';
import { STEP_INTERACTIONS, getEraStepContext, getStationConversation } from './playthroughWorldData';

export type PlaythroughId =
  | 'oleh_regel_pesach'
  | 'kohen_morning_payis'
  | 'bikkurim_shavuos'
  | 'yom_kippur_kohen_gadol'
  | 'sukkos_simchas_beis_hashoevah'
  | 'levi_duchan_watch'
  | 'shabbos_watch_lechem'
  | 'parah_adumah_kohen';

export interface BilingualText {
  readonly en: string;
  readonly he: string;
}

export interface PlaythroughChoice {
  readonly id: string;
  readonly label: BilingualText;
  /** True for the halachically valid / ideal path that advances the journey. */
  readonly correct: boolean;
  readonly feedback: BilingualText;
  readonly citation: BilingualText;
  /** Optional Torah Source Library ID to open when the user clicks "Read Source". */
  readonly sourceId?: string;
  /** Optional mitzvah/inventory badge awarded upon choosing this valid step. */
  readonly badge?: BilingualText;
}

export interface PlaythroughStep {
  readonly id: string;
  readonly title: BilingualText;
  readonly location: BilingualText;
  readonly narrative: BilingualText;
  readonly prompt: BilingualText;
  readonly lighting: TimeOfDay;
  /** Eye-level camera in world amos (+X east, -Z north, +Y up). */
  readonly camera: { readonly pos: Vec3; readonly target: Vec3; readonly fov: number };
  /** Optional festival/avodah sequence to stage live 3D actors & props during this step. */
  readonly sequence?: { readonly id: GuideId; readonly stage: number };
  readonly choices: readonly PlaythroughChoice[];
}

export interface PlaythroughSpec {
  readonly id: PlaythroughId;
  readonly era: TempleEraId;
  /** Enable existing Herodian platform underneath Bayis Shlishi when relevant. */
  readonly existingPlatform?: boolean;
  readonly title: BilingualText;
  readonly subtitle: BilingualText;
  readonly roleBadge: BilingualText;
  readonly completionTitle: BilingualText;
  readonly completionSummary: BilingualText;
  readonly steps: readonly PlaythroughStep[];
}

/** Lightweight card metadata exported alongside full specs (or mirrored in tour drawer). */
export interface PlaythroughSummary {
  readonly id: PlaythroughId;
  readonly en: { readonly title: string; readonly subtitle: string; readonly badge: string };
  readonly he: { readonly title: string; readonly subtitle: string; readonly badge: string };
}

export const PLAYTHROUGH_SUMMARIES: readonly PlaythroughSummary[] = [
  {
    id: 'oleh_regel_pesach',
    en: {
      title: 'Oleh Regel on Erev Pesach',
      subtitle: 'Choose a lamb, study the Nesachim seals and bring the Pesach with your group',
      badge: '5 Steps · Pilgrim',
    },
    he: {
      title: 'עולה רגל בערב פסח',
      subtitle: 'בחירת שה תמים, לימוד על חותמות הנסכים והבאת הפסח בחבורה',
      badge: '5 שלבים · עולה רגל',
    },
  },
  {
    id: 'kohen_morning_payis',
    en: {
      title: 'Kohen on Watch: The Morning Payis',
      subtitle: 'Cast the first Payis, sanctify hands and feet and offer Ketores',
      badge: '5 Steps · Kohen',
    },
    he: {
      title: 'כהן במשמר — הפיס השחרי',
      subtitle: 'עריכת הפיס הראשון, קידוש ידיים ורגליים והקטרת הקטורת',
      badge: '5 שלבים · כהן',
    },
  },
  {
    id: 'bikkurim_shavuos',
    en: {
      title: 'Bringing Bikkurim on Shavuos',
      subtitle: 'Select the Seven Species, march behind the gilded ox & recite Arami Oved Avi before the Mizbeach',
      badge: '4 Steps · Farmer',
    },
    he: {
      title: 'עליית הביכורים בשבועות',
      subtitle: 'בחירת שבעת המינים, תהלוכת השור והחליל, נשיאת הטנא על הכתף ומקרא ביכורים',
      badge: '4 שלבים · מביא ביכורים',
    },
  },
  {
    id: 'yom_kippur_kohen_gadol',
    en: {
      title: 'Yom Kippur: In the Kohen Gadol’s Footsteps',
      subtitle: 'Change into white linen, draw the lots and study the sign of the crimson thread',
      badge: '4 Steps · Kohen Gadol',
    },
    he: {
      title: 'יום הכיפורים — בעקבות הכהן הגדול',
      subtitle: 'לבישת בגדי לבן, הטלת הגורלות ולימוד על סימן לשון הזהורית',
      badge: '4 שלבים · כהן גדול',
    },
  },
  {
    id: 'sukkos_simchas_beis_hashoevah',
    en: {
      title: 'Sukkos: Water Drawing & Torch Dance',
      subtitle: 'Follow the golden flask from Shiloach and celebrate the water drawing',
      badge: '4 Steps · Festival',
    },
    he: {
      title: 'סוכות — שמחת בית השואבה וניסוך המים',
      subtitle: 'ליווי צלוחית הזהב מן השילוח ושמחת בית השואבה',
      badge: '4 שלבים · שמחת החג',
    },
  },
  {
    id: 'levi_duchan_watch',
    en: {
      title: 'Levite on the Duchan & Night Watch',
      subtitle: 'Keep the night watch, take your instrument, wait for the cymbal and sing the psalm of the day',
      badge: '4 Steps · Levi',
    },
    he: {
      title: 'לוי על הדוכן ובמשמר הלילה',
      subtitle: 'שמירת משמר הלילה, נטילת כלי השיר, המתנה לצלצל ושירת שיר של יום',
      badge: '4 שלבים · לוי',
    },
  },
  {
    id: 'shabbos_watch_lechem',
    en: {
      title: 'Shabbos Watch Changeover & Lechem HaPanim',
      subtitle: 'Receive the blessing of the leaving watch, change the bread without a gap and share the warm loaves',
      badge: '4 Steps · Kohen',
    },
    he: {
      title: 'חילופי משמרות בשבת ולחם הפנים',
      subtitle: 'קבלת ברכת המשמר היוצא, סידור הלחם בלי רגע ריק וחלוקת הלחם החם',
      badge: '4 שלבים · כהן',
    },
  },
  {
    id: 'parah_adumah_kohen',
    en: {
      title: 'Kohen of the Parah Adumah',
      subtitle: 'Stay apart seven days, lead the red heifer over the causeway, sprinkle seven times and divide the ashes',
      badge: '4 Steps · Kohen',
    },
    he: {
      title: 'כהן השורף את הפרה האדומה',
      subtitle: 'שבעת ימי הפרשה, הוצאת הפרה על הכבש, שבע הזאות וחלוקת האפר',
      badge: '4 שלבים · כהן',
    },
  },
];

export const PLAYTHROUGHS: Record<PlaythroughId, PlaythroughSpec> = {
  oleh_regel_pesach: {
    id: 'oleh_regel_pesach',
    era: 'bayis_sheni',
    title: { en: 'Oleh Regel on Erev Pesach', he: 'עולה רגל בערב פסח' },
    subtitle: {
      en: 'Journey from the Jerusalem hills to the packed Azarah with your chaburah’s Korban Pesach',
      he: 'מסע מעמק האופל אל תוך העזרה ההומה עם קרבן הפסח של חבורתך',
    },
    roleBadge: { en: 'Oleh Regel', he: 'עולה רגל' },
    completionTitle: { en: 'Chag Pesach Kasher VeSameach!', he: 'חג פסח כשר ושמח!' },
    completionSummary: {
      en: 'You inspected an unblemished Pesach lamb, ascended through the Chuldah Gates, acquired your Nesachim seal, stood in the Azarah as the Leviim sang Hallel, and carried your roasted Korban Pesach back to your Jerusalem chaburah.',
      he: 'בדקת שה תמים, עלית בשערי חולדה, רכשת חותם נסכים, עמדת בכת העזרה לקול שירת ההלל של הלוויים, ונשאת את קרבן הפסח אל חבורתך בירושלים.',
    },
    steps: [
      {
        id: 'pesach_acquire',
        title: { en: 'Acquire the Korban Pesach', he: 'רכישת קרבן הפסח ובדיקתו' },
        location: { en: 'Ophel Market Beneath the Southern Wall', he: 'רחבת העולים למרגלות הכותל הדרומי' },
        narrative: {
          en: 'It is 14 Nissan. Tens of thousands of pilgrims fill the Ophel road beneath Herod’s 45-meter Southern Wall. Before ascending, you must select a valid Korban Pesach for your chaburah.',
          he: 'י״ד בניסן. רבבות עולי רגל ממלאים את מעלה האופל למרגלות הכותל הדרומי. לפני העלייה להר עליך לבחור שה כשר לקרבן הפסח של חבורתך.',
        },
        prompt: { en: 'Which animal do you acquire for your Korban Pesach?', he: 'איזה קרבן תבחר לקרבן הפסח?' },
        lighting: 'midday',
        camera: { pos: [-176, -64 + PILGRIM_EYE, 612], target: [-82, -10, 495], fov: 60 },
        choices: [
          {
            id: 'lamb_valid',
            label: { en: 'Unblemished male lamb in its first year', he: 'כבש זכר תמים בן שנתו' },
            correct: true,
            feedback: {
              en: 'Kashrus confirmed! A Korban Pesach must be a male sheep or goat within its first year, free of any blemish (mum).',
              he: 'כשר למהדרין! קרבן פסח חייב להיות שה זכר — מן הכבשים או מן העזים — תמים ובן שנתו.',
            },
            citation: { en: 'Shemos 12:5 · Rambam, Korban Pesach 1:1', he: 'שמות י״ב, ה׳ · רמב״ם הל׳ קרבן פסח א׳, א׳' },
            sourceId: 'har_habayis',
            badge: { en: 'Korban Pesach', he: 'שה תמים לפסח' },
          },
          {
            id: 'ram_two_years',
            label: { en: 'A full-grown two-year-old ram', he: 'איל בוגר בן שנתיים' },
            correct: false,
            feedback: {
              en: 'Invalid for Pesach! Once a sheep passes its first year (365 days), it is an ayil and cannot be brought as a Korban Pesach.',
              he: 'פסול לקרבן פסח! שה שעברה עליו שנתו הראשונה אינו כשר לפסח אלא תמים בן שנה בלבד.',
            },
            citation: { en: 'Parah 1:3 · Rambam, Korban Pesach 1:1', he: 'משנה פרה א׳, ג׳ · רמב״ם קרבן פסח א׳, א׳' },
          },
          {
            id: 'eyelid_nick',
            label: { en: 'A one-year lamb with a tiny nick in its eyelid', he: 'כבש בן שנה עם חתך זעיר בריס העין' },
            correct: false,
            feedback: {
              en: 'Disqualified (Ba’al Mum)! Even a subtle split in the eyelid renders an animal unfit for the Altar; Kohanim inspect every korban for 4 days.',
              he: 'בעל מום ופסול למזבח! אפילו פגימה קלה בריס העין פוסלת, ולכן בודקים את הקרבן ארבעה ימים קודם שחיטה.',
            },
            citation: { en: 'Bechoros 6:2 · Arachin 2:5', he: 'משנה בכורות ו׳, ב׳ · ערכין ב׳, ה׳' },
          },
        ],
      },
      {
        id: 'pesach_chuldah',
        title: { en: 'Purification & Ascent via Sha’arei Chuldah', he: 'טבילה ועלייה בשערי חולדה' },
        location: { en: 'Southern Steps & Double Chuldah Gate', he: 'המעלות הדרומיות ושער חולדה הכפול' },
        narrative: {
          en: 'You stand on the alternating broad and narrow Southern Steps before the towering Double Gate. Mikva’os line the plaza below.',
          he: 'אתה ניצב על המעלות הדרומיות לפני שער חולדה הכפול, כשלמרגלותיך מקוואות הטהרה לעולי הרגל.',
        },
        prompt: { en: 'How do you prepare and enter Har HaBayis?', he: 'כיצד תיכנס להר הבית בקדושה ובכבוד?' },
        lighting: 'midday',
        camera: { pos: [-102, -31 + PILGRIM_EYE, 524], target: [-99, -24, 488], fov: 62 },
        choices: [
          {
            id: 'enter_right_clean',
            label: { en: 'Immerse, remove shoes & money-belt, enter the right-hand gate', he: 'טבילה, הסרת מנעלים ופונדא, וכניסה בפתח הימני' },
            correct: true,
            feedback: {
              en: 'Exact halachah! One may not enter Har HaBayis with walking-staff, shoes, money-belt, or dust on the feet — and all who enter turn to the right (except mourners and the excommunicated, who circle left so all may comfort them).',
              he: 'כהלכה! אין נכנסין להר הבית במקל, במנעל, בפונדא ובאבק שעל רגליו — וכל הנכנסין להר הבית נכנסין דרך ימין ומקיפין ויוצאין דרך שמאל.',
            },
            citation: { en: 'Berachos 9:5 · Middos 2:2', he: 'משנה ברכות ט׳, ה׳ · מידות ב׳, ב׳' },
            sourceId: 'har_habayis',
            badge: { en: 'Entered Tahor', he: 'טהרה ומורא מקדש' },
          },
          {
            id: 'shortcut_left',
            label: { en: 'Keep your travel sandals on and take the shorter left tunnel', he: 'להישאר בסנדלי הדרך ולהיכנס בפתח השמאלי הקצר' },
            correct: false,
            feedback: {
              en: 'Not permitted! Shoes and shortcuts (kapandaria) are forbidden on Har HaBayis, and the left path is reserved for mourners receiving comfort.',
              he: 'אסור! אין נכנסין במנעל ואין עושין את הר הבית קפנדריא, ודרך שמאל מיוחדת לאבלים כדי שיאמרו להם השוכן בבית הזה ינחמך.',
            },
            citation: { en: 'Berachos 9:5 · Middos 2:2', he: 'משנה ברכות ט׳, ה׳ · מידות ב׳, ב׳' },
          },
        ],
      },
      {
        id: 'pesach_chosamos',
        title: { en: 'Machatzis HaShekel & Nesachim Tokens', he: 'מחצית השקל ולשכת החותמות' },
        location: { en: 'Har HaBayis Esplanade & Royal Stoa', he: 'רחבת הר הבית והסטיו המלכותי' },
        narrative: {
          en: 'Emerging from the vaulted Chuldah passage onto the sunlit esplanade, you pass the money-changers and approach the officer over the Chosamos (Nesachim seals) for your accompanying Chagigah offering.',
          he: 'בעלותך מן המעבר המקורה אל רחבת הר הבית שטופת השמש, אתה עובר ליד השולחנים וניגש אל הממונה על החותמות עבור נסכי החגיגה.',
        },
        prompt: { en: 'How do you obtain the wine, flour, and oil for your Nesachim?', he: 'כיצד רוכשים את נסכי היין, הסולת והשמן במקדש?' },
        lighting: 'tamid_afternoon',
        camera: { pos: [-78, PILGRIM_EYE + 2, 315], target: [-45, 28, 40], fov: 56 },
        choices: [
          {
            id: 'buy_seal',
            label: { en: 'Pay the treasurer for a stamped seal (Chosam), then redeem it from the drink-steward', he: 'משלמים לממונה על החותמות, מקבלים חותם ופודים אותו אצל הממונה על הנסכים' },
            correct: true,
            feedback: {
              en: 'Spot on! Yochanan ben Pinchas issued four stamped seals (Egel, Zachar, Gedi, Chotei) which pilgrims redeemed with Achiyah for exact measured flour, oil, and wine.',
              he: 'מדויק! ארבעה חותמות היו במקדש (עגל, זכר, גדי, חוטא) — משלמים ליוחנן בן פינחס, מקבלים חותם ומקבלים לפיו את הנסכים מאחיה.',
            },
            citation: { en: 'Shekalim 5:3–4', he: 'משנה שקלים ה׳, ג׳–ד׳' },
            sourceId: 'har_habayis',
            badge: { en: 'Nesachim Seal', he: 'חותם נסכים' },
          },
          {
            id: 'bring_jugs',
            label: { en: 'Bring uninspected wine jugs directly from your hometown', he: 'להביא כדי יין רגילים ישירות מן הכפר' },
            correct: false,
            feedback: {
              en: 'Risky! Temple nesachim required strict taharah and exact Temple measurements; the Chosamos system guaranteed every pilgrim pure, validated libations.',
              he: 'נסכי המקדש חייבים בטהרה מוחלטת ובמידות המקדש המדויקות — לשם כך תיקנו את מערכת החותמות.',
            },
            citation: { en: 'Shekalim 5:4 · Menachos 8:6', he: 'משנה שקלים ה׳, ד׳ · מנחות ח׳, ו׳' },
          },
        ],
      },
      {
        id: 'pesach_azarah',
        title: { en: 'The Three Shifts (Shalosh Kitos) & Hallel', he: 'שלוש כיתות בעזרה ושירת ההלל' },
        location: { en: 'Inside the Azarah Before the Mizbeach', he: 'בתוך העזרה לפני המזבח' },
        narrative: {
          en: 'The afternoon Tamid has just been offered early! The Azarah packs tightly with the first shift, the great bronze gates lock shut, silver trumpets sound Tekiah–Teruah–Tekiah, and the Leviim begin singing Hallel as rows of Kohanim line up holding silver and gold mizrakim.',
          he: 'תמיד של בין הערביים כבר הוקרב מוקדם! העזרה מתמלאת בכת הראשונה, שערי העזרה ננעלים, החצוצרות מריעות תקיעה–תרועה–תקיעה, והלוויים פוצחים בהלל מול שורות הכהנים האוחזים במזרקי כסף וזהב.',
        },
        prompt: { en: 'Why do the Kohanim’s mizrakim (blood basins) have pointed bottoms?', he: 'מדוע למזרקי הכהנים אין תחתית שטוחה (אין להם שוליים)?' },
        lighting: 'tamid_afternoon',
        camera: { pos: [14, 16 + PILGRIM_EYE, 24], target: [-38, 36, 0], fov: 58 },
        sequence: { id: 'pesach', stage: 0 },
        choices: [
          {
            id: 'pointed_bottom',
            label: { en: 'So no Kohen can set a basin down and allow the blood to congeal', he: 'שלא יוכל הכהן להניחם על הרצפה ויקרש הדם' },
            correct: true,
            feedback: {
              en: 'Precisely! The Kohanim pass each pointed mizrak hand-to-hand straight to the Altar, receive an empty one back, and dash the blood against the Yesod in one unbroken chain.',
              he: 'בדיוק! המזרקים מחודדים בתחתיתם כדי שלא יניחום ויקרש הדם; הכהנים מעבירים מזרק מלא ומחזירים ריקן בשרשרת חיה עד המזבח.',
            },
            citation: { en: 'Pesachim 5:5–7', he: 'משנה פסחים ה׳, ה׳–ז׳' },
            sourceId: 'mizbeach_haolah',
            badge: { en: 'Azarah Hallel', he: 'הלל בשלוש כיתות' },
          },
          {
            id: 'faster_stack',
            label: { en: 'So they can be stacked neatly on the marble tables', he: 'כדי שניתן יהיה לערום אותם על שולחנות השיש' },
            correct: false,
            feedback: {
              en: 'The exact opposite! Pointed bottoms deliberately prevent setting them down on tables or pavement so the blood stays liquid until thrown upon the Altar base.',
              he: 'להפך! הצורה המחודדת נועדה למנוע במכוון הנחה על גבי שולחן או רצפה, כדי שהדם יישאר נוזלי עד הזריקה ליסוד.',
            },
            citation: { en: 'Pesachim 5:5', he: 'משנה פסחים ה׳, ה׳' },
          },
        ],
      },
      {
        id: 'pesach_chaburah',
        title: { en: 'Carrying the Pesach to Your Chaburah', he: 'נשיאת קרבן הפסח אל החבורה' },
        location: { en: 'Leaving Har HaBayis at Twilight', he: 'יציאה מהר הבית לעת ערב' },
        narrative: {
          en: 'Golden dusk settles across Jerusalem as thousands of pilgrims exit with their flayed Pesach lambs slung cleanly over their shoulders, heading to the clay ovens in the courtyards of the Upper and Lower City to roast the Pesach and eat it with Matzah and Maror.',
          he: 'דמדומי ערב זהובים יורדים על ירושלים. רבבות עולי רגל יוצאים עם קרבנות הפסח על כתפיהם אל תנורי החרס שבחצרות העיר העליונה והתחתונה, לצלות את הפסח ולאכלו על מצות ומרורים.',
        },
        prompt: { en: 'How must the Korban Pesach be prepared tonight?', he: 'כיצד יש להכין את קרבן הפסח הלילה?' },
        lighting: 'twilight',
        camera: { pos: [-190, 42, 340], target: [-25, 22, 10], fov: 50 },
        choices: [
          {
            id: 'roast_pomegranate',
            label: { en: 'Roasted whole on a pomegranate-wood spit, without breaking a bone', he: 'צלי אש שלם על שפוד של עץ רימון, מבלי לשבור בו עצם' },
            correct: true,
            feedback: {
              en: 'Completed! Roasted whole on a pomegranate spit (which exudes no moisture), eaten inside the walls of Jerusalem with Matzah and Maror before midnight.',
              he: 'נשלם כהלכה! צלי אש על שפוד של רימון שאינו מוציא מים, נאכל בתוך חומות ירושלים עם מצה ומרור עד חצות.',
            },
            citation: { en: 'Pesachim 7:1 · Shemos 12:8–9, 46', he: 'משנה פסחים ז׳, א׳ · שמות י״ב, ח׳–ט׳, מ״ו' },
            sourceId: 'har_habayis',
            badge: { en: 'Seder in Yerushalayim', he: 'ליל הסדר בירושלים' },
          },
          {
            id: 'boil_pot',
            label: { en: 'Boiled gently in a copper cauldron with herbs', he: 'מבושל במים בסיר נחושת עם תבלינים' },
            correct: false,
            feedback: {
              en: 'Forbidden! "Al tochlu mimenu na u’vashel mevushal bamayim, ki im tzli esh" — it may only be roasted over open fire, never boiled in water.',
              he: 'אסור מן התורה! ״אל תאכלו ממנו נא ובשל מבושל במים כי אם צלי אש״.',
            },
            citation: { en: 'Shemos 12:9 · Pesachim 7:1', he: 'שמות י״ב, ט׳ · משנה פסחים ז׳, א׳' },
          },
        ],
      },
    ],
  },

  kohen_morning_payis: {
    id: 'kohen_morning_payis',
    era: 'bayis_shlishi',
    title: { en: 'Kohen on Watch: The Morning Payis', he: 'כהן במשמר — הפיס השחרי' },
    subtitle: {
      en: 'Step into the dawn shift of the Kohanim from the first Payis and the Kiyor to the Golden Incense Altar',
      he: 'הצטרף אל משמרת הכהנים משעת השחר, מן הפיס הראשון ומן הכיור ועד מזבח הזהב שבהיכל',
    },
    roleBadge: { en: 'Kohen on Watch', he: 'כהן במשמר' },
    completionTitle: { en: 'Morning Avodah Complete!', he: 'עבודת השחרית נשלמה!' },
    completionSummary: {
      en: 'You won the first Payis, sanctified your hands and feet at the Kiyor, took the silver Machtah up the ramp for Terumas HaDeshen, offered the once-in-a-lifetime Ketores inside the gilded Heichal, and blessed Israel from the Ulam steps.',
      he: 'זכית בפיס הראשון, קידשת ידיים ורגליים בכיור, נטלת את מחתת הכסף ועלית בכבש לתרומת הדשן, זכית בהקטרת הקטורת החד־פעמית בהיכל הזהב וברכת את ישראל ממעלות האולם.',
    },
    steps: [
      {
        id: 'kohen_payis',
        title: { en: 'The First Payis at Lishkas HaGazis', he: 'הפיס הראשון בלשכת הגזית' },
        location: { en: 'Azarah, by Lishkas HaGazis', he: 'העזרה — סמוך ללשכת הגזית' },
        narrative: {
          en: 'Before the first light touches Har HaZeisim, the Memuneh knocks at the chamber and bids the Kohanim immerse. The Kohanim who have immersed gather by Lishkas HaGazis and form a circle to cast the First Payis for Terumas HaDeshen. The Memuneh removes one Kohen’s turban to mark the start and announces a high number.',
          he: 'טרם עלות השחר הממונה מקיש על הפתח ומורה לכהנים לטבול. הכהנים שטבלו מתקבצים סמוך ללשכת הגזית ועומדים במעגל לעריכת הפיס הראשון לתרומת הדשן. הממונה נוטל מצנפת מאחד הכהנים לסימן ומכריז על מספר גדול.',
        },
        prompt: { en: 'How do the Kohanim participate in the Payis count?', he: 'כיצד משתתפים הכהנים במניין הפיס?' },
        lighting: 'twilight',
        camera: { pos: [34, 4 + PILGRIM_EYE, 32], target: [8, 12, 0], fov: 56 },
        choices: [
          {
            id: 'extend_one_finger',
            label: { en: 'Extend one finger (never counting people directly)', he: 'מוציאים אצבע אחת (שאין מונין את ישראל לגולגולתם)' },
            correct: true,
            feedback: {
              en: 'You won the Payis! Because counting Jews directly is forbidden, each Kohen extends one finger. Before you may take the silver shovel (machtah) and ascend the ramp, you must first go to the Kiyor and sanctify your hands and feet.',
              he: 'זכית בפיס! שאין מונין את ישראל אלא דרך אצבעותיהם. קודם שתיטול את מחתת הכסף ותעלה בכבש עליך ללכת אל הכיור ולקדש ידיים ורגליים.',
            },
            citation: { en: 'Yoma 22b, 25a · Tamid 1:2, 1:4', he: 'יומא כ״ב ע״ב, כ״ה ע״א · משנה תמיד א׳, ב׳–ד׳' },
            sourceId: 'mizbeach_haolah',
            badge: { en: 'Terumas HaDeshen', he: 'תרומת הדשן' },
          },
          {
            id: 'two_fingers',
            label: { en: 'Extend two fingers to double your chances of winning', he: 'להוציא שתי אצבעות כדי להכפיל את הסיכוי לזכות' },
            correct: false,
            feedback: {
              en: 'Only one finger! Though a sick Kohen might show two fingers, only one is counted so nobody can manipulate the sacred lottery.',
              he: 'מוציאין אחת בלבד! ואם הוציא חולה שתיים אין מונין לו אלא אחת, כדי לשמור על טוהר הפיס.',
            },
            citation: { en: 'Yoma 23a', he: 'יומא כ״ג ע״א' },
          },
        ],
      },
      {
        id: 'kohen_kiyor',
        title: { en: 'Sanctifying Hands & Feet at the Kiyor', he: 'קידוש ידיים ורגליים בכיור' },
        location: { en: 'Between the Ulam and the Mizbeach', he: 'בין האולם ולמזבח — ליד הכיור' },
        narrative: {
          en: 'The Payis fell to you. Dressed in your four white linen Bigdei Kehunah, you hurry to the copper Kiyor raised from its cistern by Ben Katin’s wheel (Muchni). Only after you sanctify your hands and feet may you take the silver Machtah and ascend the ramp for Terumas HaDeshen.',
          he: 'הפיס נפל עליך. לבוש בארבעת בגדי הכהונה הלבנים אתה ממהר אל כיור הנחושת שהועלה מן הבור במוכני של בן קטין. רק לאחר שתקדש ידיים ורגליים תיטול את מחתת הכסף ותעלה בכבש לתרומת הדשן.',
        },
        prompt: { en: 'How does a Kohen sanctify hands and feet at the Kiyor?', he: 'כיצד מקדש הכהן את ידיו ורגליו מן הכיור?' },
        lighting: 'twilight',
        camera: { pos: [-16, 4 + PILGRIM_EYE, 24], target: [-25, 6, 15], fov: 56 },
        choices: [
          {
            id: 'right_hand_right_foot',
            label: { en: 'Place right hand over right foot and left hand over left foot simultaneously under the spout', he: 'מניח ידו הימנית על רגלו הימנית וידו השמאלית על רגלו השמאלית ומקדש יחד מן הדד' },
            correct: true,
            feedback: {
              en: 'Exact Mishnah & Gemara! By washing right hand + right foot and left hand + left foot together from the flowing spouts, hands and feet are sanctified in one seamless act. Now you take the silver shovel (machtah) and ascend the ramp for Terumas HaDeshen.',
              he: 'מדויק! מניח ידו הימנית על גבי רגלו הימנית וידו השמאלית על גבי רגלו השמאלית ומקדש את שתיהן כאחת ממי הכיור. עתה אתה נוטל את מחתת הכסף ועולה בכבש לתרומת הדשן.',
            },
            citation: { en: 'Zevachim 19b · Tamid 1:4 · Rambam, Bias HaMikdash 5:16', he: 'זבחים י״ט ע״ב · משנה תמיד א׳, ד׳ · רמב״ם ביאת המקדש ה׳, ט״ז' },
            sourceId: 'kiyor',
            badge: { en: 'Kiddush Yadayim', he: 'קידוש ידיים ורגליים' },
          },
          {
            id: 'sit_wash',
            label: { en: 'Sit on a marble bench and dip your hands directly into the basin', he: 'לשבת על ספסל שיש ולטבול את הידיים בתוך אגן הכיור' },
            correct: false,
            feedback: {
              en: 'Invalid! Avodah and sanctification must be performed standing, using water flowing out of the Kiyor’s spouts — never sitting or dipping directly into the basin.',
              he: 'פסול! אין מקדשין אלא בעמידה ומן המים היוצאים מן הדדים, ואין יושבין בעזרה.',
            },
            citation: { en: 'Zevachim 19b · Yoma 25a', he: 'זבחים י״ט ע״ב · יומא כ״ה ע״א' },
          },
        ],
      },
      {
        id: 'kohen_tamid',
        title: { en: 'The Morning Sun & Opening the Great Gate', he: 'האיר פני כל המזרח ופתיחת השער הגדול' },
        location: { en: 'Bein HaUlam VeLaMizbeach', he: 'בין האולם ולמזבח' },
        narrative: {
          en: 'The lookout cries from the roof: "Barkai!" ("Daybreak shines!"). "Has it reached Chevron?" "Yes!" At once, Kohanim go to unlock the towering Great Gate of the Heichal — whose booming creak can be heard all the way to Jericho!',
          he: 'הצופה קורא מן הגג: ״ברקאי!״ — ״האיר פני כל המזרח עד שבחברון?״ — ״הן!״ מיד ניגשים הכהנים לפתוח את השער הגדול של ההיכל, שקול פתיחתו נשמע עד יריחו.',
        },
        prompt: { en: 'What exact moment signals the shochet to slaughter the morning Tamid?', he: 'מהו האות המדויק לשוחט לשחוט את תמיד של שחר?' },
        lighting: 'tamid_morning',
        camera: { pos: [-22, 4 + PILGRIM_EYE, 6], target: [-50, 48, 0], fov: 62 },
        choices: [
          {
            id: 'gate_sound',
            label: { en: 'The moment the Great Gate of the Heichal swings open', he: 'מיד כשנשמע קול פתיחת השער הגדול של ההיכל' },
            correct: true,
            feedback: {
              en: 'Exact Mishnah! The shochet stands ready at the rings north of the Mizbeach and does not slaughter until he hears the Great Heichal Gate open.',
              he: 'מדויק! אין השוחט שוחט עד שישמע קול שער הגדול שנפתח — ואז שוחטים את תמיד של שחר בבית המטבחיים שבצפון.',
            },
            citation: { en: 'Tamid 3:7–8', he: 'משנה תמיד ג׳, ז׳–ח׳' },
            sourceId: 'ulam',
            badge: { en: 'Tamid Shel Shachar', he: 'תמיד של שחר' },
          },
          {
            id: 'midnight_slaughter',
            label: { en: 'At midnight before the lookout checks the eastern sky', he: 'בחצות הלילה לפני בדיקת השחר' },
            correct: false,
            feedback: {
              en: 'Too early! Any Tamid slaughtered before true daybreak ("He’ir pnei kol hamizrach") is invalid.',
              he: 'מוקדם מדי! תמיד שנשחט קודם שעלה עמוד השחר פסול.',
            },
            citation: { en: 'Yoma 28a · Tamid 3:2', he: 'יומא כ״ח ע״א · משנה תמיד ג׳, ב׳' },
          },
        ],
      },
      {
        id: 'kohen_ketores',
        title: { en: 'Chadashim LaKetores — Once in a Lifetime!', he: 'חדשים לקטורת — זכות של פעם בחיים!' },
        location: { en: 'Inside the Gilded Heichal Before Mizbeach HaZahav', he: 'בתוך ההיכל לפני מזבח הזהב' },
        narrative: {
          en: 'The Memuneh calls out: "Chadashim laKetores bo’u ve’hafisu!" — ONLY Kohanim who have never offered the Ketores before may enter the Third Payis, because offering it brings blessing and wealth. You win! Now you stand inside the golden Heichal holding the brimming golden bazach.',
          he: 'הממונה מכריז: ״חדשים לקטורת בואו והפיסו!״ — רק כהנים שמעולם לא הקטירו קטורת זוכים להשתתף. זכית! אתה ניצב בהיכל המצופה זהב ובידך בזך הקטורת.',
        },
        prompt: { en: 'What must happen right before you pour the Ketores onto the golden coals?', he: 'מה חייב להתרחש רגע לפני שפיכת הקטורת על הגחלים?' },
        lighting: 'tamid_morning',
        camera: { pos: [-78, 13 + PILGRIM_EYE, 2.5], target: [-101, 15.5, 0], fov: 56 },
        choices: [
          {
            id: 'wait_haktiru',
            label: { en: 'Everyone clears Bein HaUlam VeLaMizbeach; wait for the Memuneh’s call "Haktiru!"', he: 'כולם פורשים מבין האולם ולמזבח וממתינים לקריאת הממונה ״הקטירו!״' },
            correct: true,
            feedback: {
              en: 'Sublime! Standing completely alone inside the golden Heichal as silence falls over the Azarah, you hear "Haktiru!", pour the eleven fragrant spices onto the glowing coals, bow, and exit slowly!',
              he: 'נשגב! בדממה מוחלטת בהיכל הזהב לאחר שפרשו כולם מבין האולם ולמזבח, הממונה קורא ״הקטירו!״ — ענן הקטורת עולה, אתה משתחווה ויוצא.',
            },
            citation: { en: 'Tamid 6:3 · Yoma 26a · Kelim 1:9', he: 'משנה תמיד ו׳, ג׳ · יומא כ״ו ע״א · כלים א׳, ט׳' },
            sourceId: 'mizbeach_hazahav',
            badge: { en: 'Ketores HaSamim', he: 'הקטרת הקטורת' },
          },
          {
            id: 'offer_with_crowd',
            label: { en: 'Invite the other Kohanim into the Heichal to watch closely', he: 'להזמין את שאר הכהנים להיכנס להיכל לצפות מקרוב' },
            correct: false,
            feedback: {
              en: 'Not allowed! During Ketores, all Kohanim must withdraw even from Bein HaUlam VeLaMizbeach ("Vechol adam lo yihyeh b’Ohel Moed").',
              he: 'אסור! בשעת הקטרת הקטורת פורשין כולם אפילו מבין האולם ולמזבח.',
            },
            citation: { en: 'Kelim 1:9 · Tamid 6:3', he: 'משנה כלים א׳, ט׳ · תמיד ו׳, ג׳' },
          },
        ],
      },
      {
        id: 'kohen_birkas',
        title: { en: 'Birkas Kohanim & Shir Shel Yom', he: 'ברכת כהנים ושיר של יום' },
        location: { en: 'The Twelve Steps of the Ulam', he: 'שתים עשרה המעלות שלפני האולם' },
        narrative: {
          en: 'Stepping out onto the broad steps of the Ulam beside your brother Kohanim, you raise your hands over the bowed crowd in the Azarah as the Leviim ready their harps, lyres, and cymbals on the Duchan.',
          he: 'בעומדך על מעלות האולם לצד אחיך הכהנים, אתה נושא את כפיך מול הקהל בעזרה בעוד הלוויים מכינים את הנבלים, הכינורות והצלצל על הדוכן.',
        },
        prompt: { en: 'How is Birkas Kohanim pronounced in the Beis HaMikdash?', he: 'כיצד נאמרת ברכת כהנים במקדש?' },
        lighting: 'tamid_morning',
        camera: { pos: [-38, 12 + PILGRIM_EYE, 0], target: [25, 10, 0], fov: 58 },
        choices: [
          {
            id: 'shem_meforash_one',
            label: { en: 'As one continuous blessing with the explicit Name (Shem HaMeforash), hands raised above the head', he: 'כברכה אחת בשם המפורש ובנשיאת כפיים מעל הראש' },
            correct: true,
            feedback: {
              en: 'Yes! In the Mikdash the Kohanim lift their hands above their heads, and give one blessing. The Mishnah describes the Name as written. After Shimon HaTzaddik the Kohanim no longer said it (Yoma 39b). The people respond “Baruch Shem Kevod Malchuso LeOlam VaEd” (Rashi, Sotah 40b), or “Baruch Hashem Elokim Elokei Yisrael min haolam ve’ad haolam” (Rambam, Tefillah 14:9).',
              he: 'נכון! במקדש מברכים הכהנים ברכה אחת ונושאים ידיהם על גבי ראשיהם. המשנה מתארת את אמירת השם ככתבו. לאחר שמעון הצדיק שוב לא אמרוהו הכהנים (יומא ל״ט ע״ב). העם עונים ״ברוך שם כבוד מלכותו לעולם ועד״ (רש״י, סוטה מ׳ ע״ב), או ״ברוך ה׳ אלוקים אלוקי ישראל מן העולם ועד העולם״ (רמב״ם, תפילה י״ד, ט׳).',
            },
            citation: { en: 'Tamid 7:2 · Sotah 7:6 · Yoma 39b · Rashi on Sotah 40b · Rambam, Tefillah 14:9–10', he: 'משנה תמיד ז׳, ב׳ · סוטה ז׳, ו׳ · יומא ל״ט ע״ב · רש״י על סוטה מ׳ ע״ב · רמב״ם הלכות תפילה י״ד, ט׳–י׳' },
            sourceId: 'duchan',
            badge: { en: 'Birkas Kohanim', he: 'ברכת כהנים במקדש' },
          },
          {
            id: 'three_blessings_amen',
            label: { en: 'Split into three separate verses with Amen after each, hands at shoulder height', he: 'כשלוש ברכות נפרדות עם עניית אמן והידיים כנגד הכתפיים' },
            correct: false,
            feedback: {
              en: 'That is the practice outside the Temple (b’medinah)! Inside the Beis HaMikdash, it is one unbroken blessing with hands lifted above the head — and the Mishnah describes the Name as written, though after Shimon HaTzaddik the Kohanim no longer pronounced it (Yoma 39b).',
              he: 'זוהי הלכת ברכת כהנים במדינה (בגבולין)! במקדש מברכים אותה כברכה אחת וידיהם על גבי ראשיהם — והמשנה מתארת את אמירת השם ככתבו, אם כי לאחר שמעון הצדיק שוב לא אמרוהו הכהנים (יומא ל״ט ע״ב).',
            },
            citation: { en: 'Sotah 7:6 · Yoma 39b', he: 'משנה סוטה ז׳, ו׳ · יומא ל״ט ע״ב' },
          },
        ],
      },
    ],
  },

  bikkurim_shavuos: {
    id: 'bikkurim_shavuos',
    era: 'bayis_sheni',
    title: { en: 'Bringing Bikkurim on Shavuos', he: 'עליית הביכורים בשבועות' },
    subtitle: {
      en: 'March behind the gilded ox and flutes into Jerusalem to offer your first fruits at the Mizbeach',
      he: 'צעד אחרי השור מצופה הזהב והחלילים אל ירושלים להביא ביכוריך אל המזבח',
    },
    roleBadge: { en: 'Bikkurim Pilgrim', he: 'מביא ביכורים' },
    completionTitle: { en: 'Bikkurim Accepted with Joy!', he: 'ביכוריך נתקבלו בשמחה!' },
    completionSummary: {
      en: 'You gathered the Seven Species of Eretz Yisrael, marched with music into Jerusalem, lifted your basket onto your shoulder on Har HaBayis, waved it with the Kohen, and recited Arami Oved Avi before Hashem.',
      he: 'ליקטת משבעת המינים, צעדת בקול חליל אל ירושלים, נשאת את הטנא על כתפך בהר הבית, הנפת עם הכהן וקראת ״ארמי אובד אבי״ לפני המזבח.',
    },
    steps: [
      {
        id: 'bikkurim_species',
        title: { en: 'Gathering Your Bikkurim Basket', he: 'בחירת פירות הביכורים לטנא' },
        location: { en: 'Approaching Jerusalem from the South', he: 'במבואות ירושלים מדרום' },
        narrative: {
          en: 'When the first fig, grape cluster, or pomegranate ripened in your orchard, you tied a reed around it declaring "Harei eilu bikkurim!" Now you pack your basket for the ascent to Jerusalem.',
          he: 'כשבכרה התאנה, האשכול או הרימון בכרמך, כרכת עליהם גמי ואמרת ״הרי אלו ביכורים״. כעת אתה עורך את הטנא לעלייה לרגל.',
        },
        prompt: { en: 'Which produce is valid for the mitzvah of Bikkurim?', he: 'מאילו פירות מביאים ביכורים למקדש?' },
        lighting: 'tamid_morning',
        camera: { pos: [-260, 48, 420], target: [-25, 16, 40], fov: 50 },
        choices: [
          {
            id: 'seven_species',
            label: { en: 'Strictly the Seven Species of Eretz Yisrael (wheat, barley, grapes, figs, pomegranates, olives, dates)', he: 'משבעת המינים שנשתבחה בהם ארץ ישראל בלבד' },
            correct: true,
            feedback: {
              en: 'Correct! Bikkurim are brought exclusively from the Seven Species — and the best way is to bring each kind in a basket of its own. When they share one basket, they are layered: barley at the bottom, then wheat, olives, dates, pomegranates and figs on top, with clusters of grapes around the figs on the outside.',
              he: 'נכון! אין מביאין ביכורים אלא משבעת המינים, ומצווה מן המובחר להביא כל מין בכלי בפני עצמו. הביאם בכלי אחד, מסדרם בשכבות: שעורים מלמטה, ועליהן חיטים, זיתים, תמרים ורימונים, ותאנים למעלה, ומקיף לתאנים אשכולות ענבים מבחוץ.',
            },
            citation: { en: 'Bikkurim 1:3 · Devarim 8:8 · Rambam, Bikkurim 3:7', he: 'משנה ביכורים א׳, ג׳ · דברים ח׳, ח׳ · רמב״ם הלכות ביכורים ג׳, ז׳' },
            sourceId: 'har_habayis',
            badge: { en: 'Seven Species Basket', he: 'טנא שבעת המינים' },
          },
          {
            id: 'apples_melons',
            label: { en: 'Sweet apples, melons, and almonds from your valley orchard', he: 'תפוחים, אבטיחים ושקדים מן הבוסתן' },
            correct: false,
            feedback: {
              en: 'Not valid for Bikkurim! Only the Seven Species enumerated in Devarim 8:8 qualify for the mitzvah of Bikkurim.',
              he: 'אינם חייבים בביכורים! אין מביאין ביכורים אלא משבעת המינים שבתורה בלבד.',
            },
            citation: { en: 'Bikkurim 1:3', he: 'משנה ביכורים א׳, ג׳' },
          },
        ],
      },
      {
        id: 'bikkurim_procession',
        title: { en: 'The Flute & Gilded Ox Procession', he: 'החליל והשור שקרניו מצופות זהב' },
        location: { en: 'Entering Jerusalem Below the Southern Wall', he: 'הכניסה לירושלים למרגלות הכותל הדרומי' },
        narrative: {
          en: 'The ox walks ahead of your town’s procession with its horns overlaid in gold and an olive-branch crown upon its head, while a flute plays all the way to Har HaBayis. Jerusalem’s craftsmen stand in their doorways.',
          he: 'השור הולך לפניכם, קרניו מצופות זהב ועטרת של זית בראשו, והחליל מכה לפניכם עד הגיעכם להר הבית. בעלי האומנויות בירושלים מביטים בכם.',
        },
        prompt: { en: 'How do Jerusalem’s artisans greet the Bikkurim pilgrims?', he: 'כיצד מקבלים בעלי האומנויות שבירושלים את מביאי הביכורים?' },
        lighting: 'midday',
        camera: { pos: [-165, -48.5 + PILGRIM_EYE, 570], target: [-85, -18, 495], fov: 60 },
        choices: [
          {
            id: 'artisans_rise',
            label: { en: 'They pause their work, stand in honor, and call out "Our brothers, welcome in peace!"', he: 'עומדים מפניכם ושואלים בשלומכם: ״אחינו אנשי מקום פלוני, באתם לשלום!״' },
            correct: true,
            feedback: {
              en: 'Beloved is a mitzvah in its hour! Although artisans are normally exempt from rising even for Torah sages while working, they rise to honor pilgrims bringing Bikkurim.',
              he: 'חביבה מצווה בשעתה! אף שאין בעלי אומנויות רשאים לעמוד מפני תלמידי חכמים בשעת מלאכתם, מפני מביאי ביכורים הם עומדים ומברכים אותם לשלום.',
            },
            citation: { en: 'Bikkurim 3:3 · Kiddushin 33a', he: 'משנה ביכורים ג׳, ג׳ · קידושין ל״ג ע״א' },
            sourceId: 'har_habayis',
            badge: { en: 'Jerusalem Welcome', he: 'קבלת פנים בירושלים' },
          },
          {
            id: 'remain_seated',
            label: { en: 'They stay seated at their benches so their work is uninterrupted', he: 'נשארים ישובים במלאכתם בלא להפסיק' },
            correct: false,
            feedback: {
              en: 'No — the Mishnah marvels that all Jerusalem’s craftsmen rise from their work to greet the Bikkurim procession with joy!',
              he: 'לא — המשנה מדגישה שכל בעלי אומנויות שבירושלים עומדין מפניהם ושואלין בשלומם.',
            },
            citation: { en: 'Bikkurim 3:3', he: 'משנה ביכורים ג׳, ג׳' },
          },
        ],
      },
      {
        id: 'bikkurim_shoulder',
        title: { en: 'Lifting the Basket onto Your Shoulder', he: 'נשיאת הטנא על הכתף' },
        location: { en: 'Crossing Har HaBayis Toward the Azarah', he: 'חציית הר הבית לעבר העזרה' },
        narrative: {
          en: 'You step onto Har HaBayis itself, and the monumental 100-amah marble sanctuary rises ahead. The flute played before you until you reached Har HaBayis. Here it stops (Bikkurim 3:4), and each person carries his own basket to the Azarah.',
          he: 'אתה עולה אל רחבת הר הבית, והיכל השיש בן מאה האמה מתנשא מולך. החליל היכה לפניך עד שהגעת להר הבית. כאן הוא פוסק (ביכורים ג׳, ד׳), וכל אחד נושא את סלו אל העזרה.',
        },
        prompt: { en: 'Who carries the Bikkurim basket across Har HaBayis?', he: 'מי נושא את סל הביכורים מרגע ההגעה להר הבית?' },
        lighting: 'midday',
        camera: { pos: [70, 6 + PILGRIM_EYE, 3], target: [-51, 56, 0], fov: 58 },
        sequence: { id: 'shavuos', stage: 0 },
        choices: [
          {
            id: 'own_shoulder',
            label: { en: 'You lift it onto your own shoulder — as even King Agrippas himself did!', he: 'אתה נושא אותו בעצמך על כתפך — שאפילו אגריפס המלך נטל את הסל על כתפו!' },
            correct: true,
            feedback: {
              en: 'What humility and majesty! Even King Agrippas lifted the basket onto his own shoulder and walked into the Azarah as the Leviim sang "Aromimcha Hashem ki dilisani!"',
              he: 'הוד וענווה! אפילו אגריפס המלך נוטל את הסל על כתפו ונכנס עד שמגיע לעזרה, והלוויים שרים ״ארוממך ה׳ כי דליתני״.',
            },
            citation: { en: 'Bikkurim 3:4', he: 'משנה ביכורים ג׳, ד׳' },
            sourceId: 'har_habayis',
            badge: { en: 'King Agrippas’s Honor', he: 'נשיאת הטנא על הכתף' },
          },
          {
            id: 'hand_to_servant',
            label: { en: 'Hand it to a Levite porter at the outer gate', he: 'למסור את הסל לשליח בשער החיצון' },
            correct: false,
            feedback: {
              en: 'No! Every Israelite — from humble farmer to the king himself — carries his own basket on his shoulder from Har HaBayis right into the Azarah.',
              he: 'לא! כל אדם — ואפילו המלך בעצמו — נוטל את הסל על כתפו מהר הבית ועד לעזרה.',
            },
            citation: { en: 'Bikkurim 3:4', he: 'משנה ביכורים ג׳, ד׳' },
          },
        ],
      },
      {
        id: 'bikkurim_tenufah',
        title: { en: 'Tenufah & Reciting Arami Oved Avi', he: 'תנופה ומקרא ביכורים לפני המזבח' },
        location: { en: 'Southwest Corner of the Mizbeach', he: 'קרן דרומית־מערבית של המזבח' },
        narrative: {
          en: 'Standing beside the great Mizbeach, the Kohen places his hands beneath your hands holding the basket’s rim. Together you wave it (tenufah) in all directions as you recite the thanksgiving of Jewish history.',
          he: 'לצד המזבח הגדול מניח הכהן את ידיו תחת ידיך האוחזות בשפת הסל. יחד אתם מניפים אותו לכל רוחות השמים בעודך קורא את פרשת הביכורים.',
        },
        prompt: { en: 'Where do you set your basket after finishing Mikra Bikkurim?', he: 'היכן מניחים את הטנא בסיום מקרא ביכורים?' },
        lighting: 'tamid_afternoon',
        camera: { pos: [-31, 16 + PILGRIM_EYE, 14], target: [-6, 22, 0], fov: 56 },
        choices: [
          {
            id: 'place_beside_altar',
            label: { en: 'Set it beside the southwest side of the Mizbeach, bow (hishtachavayah), and stay overnight in Jerusalem', he: 'מניח בצד המזבח, משתחווה ויוצא — ולן לילה בירושלים' },
            correct: true,
            feedback: {
              en: 'Complete! You set the basket by the Altar, bow before Hashem, and fulfill the mitzvah of Linah (remaining in Jerusalem overnight before returning home the next morning).',
              he: 'נשלם בשמחה! מניח בצד המזבח, משתחווה ויוצא, ומקיים מצוות לינה בירושלים לפני השיבה לביתך למחרת.',
            },
            citation: { en: 'Bikkurim 2:4, 3:6 · Devarim 26:10', he: 'משנה ביכורים ב׳, ד׳; ג׳, ו׳ · דברים כ״ו, י׳' },
            sourceId: 'mizbeach_haolah',
            badge: { en: 'Mikra Bikkurim', he: 'מקרא ביכורים ולינה' },
          },
          {
            id: 'leave_immediately',
            label: { en: 'Take the fruit back home with you right away', he: 'לקחת את הפירות חזרה לביתך מיד' },
            correct: false,
            feedback: {
              en: 'No — Bikkurim are one of the 24 Priestly Gifts eaten in taharah in Jerusalem by the Kohanim of the watch, and the pilgrim stays overnight (Linah)!',
              he: 'לא — הביכורים ניתנים לאנשי משמר הכהנים ונאכלים בטהרה בירושלים, והמביא חייב בלינה.',
            },
            citation: { en: 'Bikkurim 2:4, 3:12', he: 'משנה ביכורים ב׳, ד׳; ג׳, י״ב' },
          },
        ],
      },
    ],
  },

  yom_kippur_kohen_gadol: {
    id: 'yom_kippur_kohen_gadol',
    era: 'bayis_sheni',
    title: { en: 'Yom Kippur: In the Kohen Gadol’s Footsteps', he: 'יום הכיפורים — בעקבות הכהן הגדול' },
    subtitle: {
      en: 'Experience the awe of the holiest day in the holiest place on Earth',
      he: 'חווה את אימת היום הקדוש ביותר במקום הקדוש ביותר בתבל',
    },
    roleBadge: { en: 'Kohen Gadol', he: 'כהן גדול' },
    completionTitle: { en: 'Atonement Sealed — "Tzedekah & Joy!"', he: 'אשרי עין ראתה כל אלה!' },
    completionSummary: {
      en: 'You immersed and changed into pure white Bigdei Lavan, confessed over your bull, drew the golden Goralos, entered the Kodesh HaKodashim alone with the Ketores cloud over the Even HaShtiyah, and emerged to see the crimson strip turn snow-white.',
      he: 'טבלת ולבשת בגדי לבן, התוודית על פרך, הטלת את הגורלות, נכנסת לבדך אל קודש הקודשים עם ענן הקטורת על אבן השתייה, ויצאת בשלום לראות את לשון הזהורית מלבינה כשלג.',
    },
    steps: [
      {
        id: 'yk_bigdei_lavan',
        title: { en: 'From Bigdei Zahav to Pure White Linen', he: 'מבגדי זהב לבגדי לבן' },
        location: { en: 'Bein HaUlam VeLaMizbeach', he: 'בין האולם ולמזבח' },
        narrative: {
          en: 'The morning Tamid is done. Before the two goats are brought, you immerse behind a linen curtain and remove all eight royal Golden Garments — even the Choshen and Tzitz — dressing only in the four simple white linen Bigdei Lavan. Then you lay both hands on your bull and make the first Viduy for yourself and your household.',
          he: 'עבודת התמיד של שחר נשלמה. לפני שמביאים את שני השעירים אתה טובל מאחורי סדין של בוץ, פושט את שמונת בגדי הזהב ולובש ארבעה בגדי לבן פשוטים בלבד. אחר כך אתה סומך את שתי ידיך על פרך ומתוודה עליו בעדך ובעד ביתך.',
        },
        prompt: { en: 'Why does the Kohen Gadol NEVER wear gold inside the Kodesh HaKodashim?', he: 'מדוע אין הכהן הגדול נכנס לקודש הקודשים בבגדי זהב?' },
        lighting: 'tamid_morning',
        camera: { pos: [-29, 16 + PILGRIM_EYE, 6], target: [-51, 56, 0], fov: 62 },
        choices: [
          {
            id: 'no_prosecutor',
            label: { en: '"Ein kateigor na’aseh saneigor" — gold recalls the Golden Calf and cannot serve as defender inside', he: '״אין קטיגור נעשה סניגור״ — שאין הזהב מזכיר עון העגל לפני ולפנים' },
            correct: true,
            feedback: {
              en: 'Profound truth! Inside the Kodesh HaKodashim the Kohen Gadol stands like a humble servant in pure white linen, never wearing gold that could recall the sin of the Golden Calf.',
              he: 'עומק עצום! לפני ולפנים נכנס הכהן הגדול בענווה בבגדי לבן טהורים, שלא יזכיר הזהב את חטא העגל.',
            },
            citation: { en: 'Vayikra 16:4 · Rosh Hashanah 26a · Yoma 3:6, 3:8', he: 'ויקרא ט״ז, ד׳ · ראש השנה כ״ו ע״א · משנה יומא ג׳, ו׳; ג׳, ח׳' },
            sourceId: 'kohen_gadol',
            badge: { en: 'Bigdei Lavan', he: 'בגדי לבן טהורים' },
          },
          {
            id: 'too_heavy',
            label: { en: 'Simply because the golden garments are too heavy to walk in', he: 'רק מפני שבגדי הזהב כבדים להליכה' },
            correct: false,
            feedback: {
              en: 'The Kohen Gadol wears Bigdei Zahav all day long for the outer services! Inside the Holy of Holies it is specifically because "a prosecutor (gold) cannot become a defender."',
              he: 'בגדי הזהב נלבשים כל היום בעבודות החוץ! הטעם לבגדי לבן לפני ולפנים הוא ״אין קטיגור נעשה סניגור״.',
            },
            citation: { en: 'Rosh Hashanah 26a', he: 'ראש השנה כ״ו ע״א' },
          },
        ],
      },
      {
        id: 'yk_goralos',
        title: { en: 'Drawing the Two Golden Lots (Goralos)', he: 'הגרלת שני השעירים בקלפי' },
        location: { en: 'East of the Azarah Near Sha’ar Nikanor', he: 'מזרח העזרה סמוך לשער ניקנור' },
        narrative: {
          en: 'Now, in your white linen and after the first Viduy, two identical goats stand before you — one to your right, one to your left. You shake the wooden Kalpi (urn) and plunge both hands in at once to draw the two golden lots: "LaHashem" and "LaAzazel".',
          he: 'עתה, לבוש בגדי לבן ולאחר הוידוי הראשון, שני שעירים שווים במראה, בקומה ובדמים עומדים לימינך ולשמאלך. אתה טורף בקלפי ומעלה בשתי ידיך כאחת את שני הגורלות: ״לה׳״ ו״לעזאזל״.',
        },
        prompt: { en: 'When the lot "LaHashem" comes up in your right hand, what does the Segan announce?', he: 'כשעולה הגורל ״לה׳״ בימינך, מה אומר הסגן?' },
        lighting: 'tamid_morning',
        camera: { pos: [14.5, 16 + PILGRIM_EYE, -14], target: [6.25, 16 + 2.5, -22], fov: 56 },
        sequence: { id: 'yom_kippur', stage: 4 },
        choices: [
          {
            id: 'raise_right_hand',
            label: { en: '"My master Kohen Gadol, raise your right hand high!" — a joyful omen for Israel', he: '״אישי כהן גדול, הגבה ימינך!״ — סימן טוב לישראל' },
            correct: true,
            feedback: {
              en: 'A wondrous omen! During the 40 years of Shimon HaTzaddik, the lot "LaHashem" miraculously came up in the right hand every single year.',
              he: 'סימן ברכה! כל ארבעים שנה ששימש שמעון הצדיק היה גורל ״לה׳״ עולה בימינו תמיד.',
            },
            citation: { en: 'Yoma 4:1 · Yoma 39a', he: 'משנה יומא ד׳, א׳ · יומא ל״ט ע״א' },
            sourceId: 'azarah',
            badge: { en: 'Goral LaHashem', he: 'גורל לה׳ בימין' },
          },
          {
            id: 'whisper_silently',
            label: { en: 'Keep the result secret until sunset', he: 'לשמור את תוצאת הגורל בסוד עד הערב' },
            correct: false,
            feedback: {
              en: 'No! The Kohen Gadol places the lots on the goats’ heads, proclaims "LaHashem Chatas!" aloud, and all the Kohanim and people prostrate themselves!',
              he: 'לא! הכהן הגדול מניח את הגורלות על ראשי השעירים וקורא בקול ״לה׳ חטאת״, והעם כורעים ומשתחווים.',
            },
            citation: { en: 'Yoma 4:1–2', he: 'משנה יומא ד׳, א׳–ב׳' },
          },
        ],
      },
      {
        id: 'yk_devir',
        title: { en: 'Entering the Kodesh HaKodashim', he: 'לפני ולפנים — קודש הקודשים' },
        location: { en: 'Inside the Kodesh HaKodashim at the Even HaShtiyah', he: 'קודש הקודשים — לפני אבן השתייה' },
        narrative: {
          en: 'Holding the glowing golden shovel of coals in your right hand and the ladle of twice-ground Ketores in your left, you pass between the two Parochos curtains into the hushed chamber where the Even HaShtiyah rests.',
          he: 'מחתת גחלים לוחשות בימינך וכף הקטורת הדקה מן הדקה בשמאלך. אתה עובר בין שתי הפרוכות אל הדממה הקדושה של קודש הקודשים, אל מול אבן השתייה.',
        },
        prompt: { en: 'How do you exit the Kodesh HaKodashim after the room fills with incense cloud?', he: 'כיצד יוצא הכהן הגדול מקודש הקודשים לאחר שהתמלא הבית עשן?' },
        lighting: 'midday',
        camera: { pos: [-116.5, 22.08 + PILGRIM_EYE, 3.2], target: [-124, 22.8, 0], fov: 54 },
        sequence: { id: 'yom_kippur', stage: 5 },
        choices: [
          {
            id: 'back_out_short_prayer',
            label: { en: 'Walk backwards facing the Holy, then offer a brief prayer in the Heichal so Israel is not terrified', he: 'יוצא ופניו לקודש והולך לאחוריו, ומתפלל תפילה קצרה בהיכל שלא להבעית את ישראל' },
            correct: true,
            feedback: {
              en: 'Breathtaking reverence! You back out without turning your back on the Shechinah, pause briefly in the outer Heichal to pray for a year of rain, dew, and peace, and emerge safely!',
              he: 'יראת רוממות! יוצא לאחוריו ופניו אל הקודש, מתפלל תפילה קצרה בהיכל לשנת גשמים, טל ושלום, ויוצא לשמחת כל ישראל.',
            },
            citation: { en: 'Yoma 5:1 · Yoma 53b', he: 'משנה יומא ה׳, א׳ · יומא נ״ג ע״ב' },
            sourceId: 'even_hashtiyah',
            badge: { en: 'Lifnei VeLifnim', he: 'עבודת לפני ולפנים' },
          },
          {
            id: 'long_prayer_inside',
            label: { en: 'Remain inside the Kodesh HaKodashim for an hour praying at length', he: 'להישאר שעה ארוכה בתוך קודש הקודשים בתפילה ממושכת' },
            correct: false,
            feedback: {
              en: 'Never! The Mishnah warns that he must NOT prolong his prayer lest the anxious nation outside fear he died inside the Holy of Holies.',
              he: 'לא! המשנה מדגישה שלא היה מאריך בתפילתו כדי שלא להבעית את ישראל הממתינים בחוץ.',
            },
            citation: { en: 'Yoma 5:1', he: 'משנה יומא ה׳, א׳' },
          },
        ],
      },
      {
        id: 'yk_crimson_wool',
        title: { en: 'The Crimson Thread Turns Snow-White', he: 'לשון של זהורית מלבינה כשלג' },
        location: { en: 'Before the Towering Ulam Doorway', he: 'לפני פתח האולם המתנשא' },
        narrative: {
          en: 'As word reaches the Temple that the Azazel goat has reached the wilderness cliff, all eyes turn upward to the crimson wool strip tied at the Ulam entrance — and in a flash of wonder, it turns pure white!',
          he: 'בהגיע הבשורה שהגיע השעיר למדבר, נושאים ההמונים עיניהם אל לשון הזהורית הקשורה בפתח האולם — ולעיני כל העם היא הופכת לבנה כשלג!',
        },
        prompt: { en: 'Which verse of Yeshayahu is fulfilled before the nation’s eyes?', he: 'איזה פסוק מישעיהו מתקיים לעיני כל העם?' },
        lighting: 'tamid_afternoon',
        camera: { pos: [-36, 16 + PILGRIM_EYE, 16], target: [-50, 34, 4], fov: 60 },
        sequence: { id: 'yom_kippur', stage: 9 },
        choices: [
          {
            id: 'yeshayahu_white',
            label: { en: '"Though your sins be as scarlet, they shall become white as snow" (Yeshayahu 1:18)', he: '״אם יהיו חטאיכם כשנים כשלג ילבינו״ (ישעיהו א׳, י״ח)' },
            correct: true,
            feedback: {
              en: 'Atonement sealed! In your own clothes you leave in peace, and the people escort you home. You make a feast for your friends, because you came out of the Sanctuary in peace.',
              he: 'כפרה שלמה! בבגדי עצמך אתה יוצא בשלום, והעם מלווים אותך עד ביתך. יום טוב אתה עושה לאוהביך, על שיצאת בשלום מן הקודש.',
            },
            citation: { en: 'Yoma 6:8, 7:4 · Yeshayahu 1:18', he: 'משנה יומא ו׳, ח׳; ז׳, ד׳ · ישעיהו א׳, י״ח' },
            sourceId: 'ulam',
            badge: { en: 'Kapparah Sealed', he: 'לשון של זהורית לבנה' },
          },
          {
            id: 'no_sign',
            label: { en: 'The thread remains unchanged as a purely decorative banner', he: 'הלשון אינה משתנה ומשמשת לקישוט בלבד' },
            correct: false,
            feedback: {
              en: 'No — its miraculous whitening was the open sign of Divine forgiveness described in Yoma 6:8!',
              he: 'לא — הלבנת לשון הזהורית הייתה האות הגלוי לכפרת עוונותיהם של ישראל (משנה יומא ו׳, ח׳).',
            },
            citation: { en: 'Yoma 6:8', he: 'משנה יומא ו׳, ח׳' },
          },
        ],
      },
    ],
  },

  sukkos_simchas_beis_hashoevah: {
    id: 'sukkos_simchas_beis_hashoevah',
    era: 'bayis_sheni',
    title: { en: 'Sukkos: Water Drawing & Torch Dance', he: 'סוכות — שמחת בית השואבה וניסוך המים' },
    subtitle: {
      en: 'Draw living water from the Shiloach Spring, pour Nisuch HaMayim, and celebrate under 50-amah golden lamps',
      he: 'שאב מים חיים מהשילוח, נסך על קרן המזבח ושמח תחת המנורות בנות חמישים האמה',
    },
    roleBadge: { en: 'Kohen of the Water Drawing', he: 'הכהן השואב' },
    completionTitle: { en: 'Pure Simchas Beis HaShoevah!', he: 'מי שלא ראה שמחת בית השואבה לא ראה שמחה מימיו!' },
    completionSummary: {
      en: 'You drew three luggin of Shiloach spring water in the golden flask, entered Sha’ar HaMayim to triple trumpet blasts, witnessed Nisuch HaMayim at the SW horn, and danced under the blazing golden lampstands of Ezras Nashim.',
      he: 'שאבת שלשה לוגים ממעיין השילוח בצלוחית הזהב, נכנסת בשער המים לתרועת החצוצרות, השתתפת בניסוך המים ובשמחת האבוקות בעזרת הנשים.',
    },
    steps: [
      {
        id: 'sukkos_shiloach',
        title: { en: 'Drawing Water from the Shiloach Spring', he: 'שאיבת המים ממעיין השילוח' },
        location: { en: 'Southern Valley Descending Toward Shiloach', he: 'הירידה מן העיר התחתונה אל מעיין השילוח' },
        narrative: {
          en: 'At dawn on Sukkos, a joyful throng descends south from the Temple down the City of David ridge to the living spring of Shiloach, carrying a shining golden flask (tzelochis shel zahav).',
          he: 'עם שחר של חג הסוכות יורד קהל גדול מעיר דוד אל מעיין השילוח וביד הכהן צלוחית של זהב מבהיקה.',
        },
        prompt: { en: 'How much living water does the golden flask hold?', he: 'מהו שיעור המים שמחזיקה צלוחית הזהב?' },
        lighting: 'tamid_morning',
        // World-amos overview of the 1-to-1 open-air Shiloach Pool ([-138, -92.7, 792] m -> [-85, -109, 841] m).
        camera: { pos: [-288, -193.1, 1650], target: [-177, -227.1, 1753], fov: 58 },
        choices: [
          {
            id: 'three_luggin',
            label: { en: 'Three luggin (~1 liter) drawn directly from the flowing Shiloach spring', he: 'שלשה לוגים מים חיים שנשאבו ישירות ממעיין השילוח' },
            correct: true,
            feedback: {
              en: 'Exact Mishnah! A golden flask holding three luggin is filled from the Shiloach and carried triumphantly up to the Temple.',
              he: 'מדויק! צלוחית של זהב מחזקת שלשה לוגים הייתה ממלא מן השילוח ועולה בשירה אל המקדש.',
            },
            citation: { en: 'Sukkah 4:9', he: 'משנה סוכה ד׳, ט׳' },
            sourceId: 'har_habayis',
            badge: { en: 'Golden Shiloach Flask', he: 'צלוחית הזהב מהשילוח' },
          },
          {
            id: 'rainwater_cistern',
            label: { en: 'Stored rainwater scooped from a courtyard cistern', he: 'מי גשמים עומדים מתוך בור בעזרה' },
            correct: false,
            feedback: {
              en: 'No! The special joy of Nisuch HaMayim on Sukkos draws fresh, living spring water specifically from the Shiloach below Jerusalem.',
              he: 'לא! מצוות שאיבת המים היא ממעיין השילוח החי שבתחתית עיר דוד.',
            },
            citation: { en: 'Sukkah 4:9', he: 'משנה סוכה ד׳, ט׳' },
          },
        ],
      },
      {
        id: 'sukkos_water_gate',
        title: { en: 'Entering Sha’ar HaMayim to Trumpet Blasts', he: 'כניסה בשער המים לתרועת חצוצרות' },
        location: { en: 'South Wall of the Azarah — Sha’ar HaMayim', he: 'הכותל הדרומי של העזרה — שער המים' },
        narrative: {
          en: 'As the golden flask reaches Sha’ar HaMayim on the south side of the Azarah, the Kohanim lift their silver trumpets and blast Tekiah–Teruah–Tekiah!',
          he: 'בהגיע צלוחית הזהב אל שער המים שבדרום העזרה, מריעים הכהנים בחצוצרות הכסף: תקיעה, תרועה ותקיעה!',
        },
        prompt: { en: 'Which verse gives Simchas Beis HaShoevah its name?', he: 'איזה פסוק מקנה לשמחת בית השואבה את שמה?' },
        lighting: 'tamid_morning',
        camera: { pos: [2, 16 + PILGRIM_EYE, 54], target: [-18, 16 + 2.8, 58], fov: 58 },
        sequence: { id: 'sukkos', stage: 7 },
        choices: [
          {
            id: 'ushavtem_mayim',
            label: { en: '"Ush’avtem mayim besason mi’ma’aynei hayeshuah" — drawing Ruach HaKodesh with joy!', he: '״ושאבתם מים בששון ממעיני הישועה״ — שמשם שואבים רוח הקודש!' },
            correct: true,
            feedback: {
              en: 'Yes! The Yerushalmi explains that from the transcendent joy of this water drawing, the righteous drew Ruach HaKodesh itself!',
              he: 'נכון! הירושלמי מבאר שנקראת בית השואבה מפני שמתוך השמחה העצומה שואבים שם רוח הקודש.',
            },
            citation: { en: 'Yeshayahu 12:3 · Yerushalmi Sukkah 5:1', he: 'ישעיהו י״ב, ג׳ · ירושלמי סוכה ה׳, א׳' },
            sourceId: 'azarah',
            badge: { en: 'Sha’ar HaMayim', he: 'תרועת שער המים' },
          },
          {
            id: 'water_washing',
            label: { en: 'It refers only to washing the courtyard floor', he: 'הכוונה לשטיפת רצפת העזרה בלבד' },
            correct: false,
            feedback: {
              en: 'Much deeper! It is named for drawing the Sukkos libation water in supreme joy — "Ush’avtem mayim besason!"',
              he: 'עמוק הרבה יותר! היא נקראת על שם שאיבת המים לניסוך בשמחה עצומה — ״ושאבתם מים בששון״.',
            },
            citation: { en: 'Sukkah 4:9 · Yerushalmi Sukkah 5:1', he: 'משנה סוכה ד׳, ט׳ · ירושלמי סוכה ה׳, א׳' },
          },
        ],
      },
      {
        id: 'sukkos_nisuch',
        title: { en: 'Nisuch HaMayim at the Southwest Horn', he: 'ניסוך המים בקרן דרומית־מערבית' },
        location: { en: 'Top of the Great Mizbeach', he: 'ראש המזבח הגדול' },
        narrative: {
          en: 'You climb the ramp and turn left to the southwest corner of the Mizbeach, where two gleaming silver bowls (sefalim) stand — the eastern for wine, the western (with a narrower spout so both finish together!) for water.',
          he: 'אתה עולה בכבש ופונה לשמאל אל הקרן הדרומית־מערבית, שם קבועים שני ספלים של כסף — המזרחי ליין והמערבי (שחוטמו דק כדי שיכלו כאחת) למים.',
        },
        prompt: { en: 'What do the crowd in the Azarah cry out to the Kohen pouring the water?', he: 'מה קוראים ההמונים בעזרה אל הכהן המנסך את המים?' },
        lighting: 'midday',
        camera: { pos: [-26, 22 + PILGRIM_EYE, 24], target: [-6, 25, 4], fov: 56 },
        choices: [
          {
            id: 'hagbah_yadecha',
            label: { en: '"Hagbah yadecha!" ("Raise your hand high!") so all see the water enter the silver bowl', he: '״הגבה ידך!״ — כדי שיראו כל העם שהמים נשפכים לתוך הספל' },
            correct: true,
            feedback: {
              en: 'Exact Mishnah! Once a Sadducee Kohen poured the water onto his feet instead, and the people pelted him with their esrogim — ever after, every Kohen raises his hands high for all to see!',
              he: 'מדויק! פעם אחת ניסך צדוקי על גבי רגליו ורגמוהו כל העם באתרוגיהן, ומאז קוראין למנסך ״הגבה ידך!״.',
            },
            citation: { en: 'Sukkah 4:9', he: 'משנה סוכה ד׳, ט׳' },
            sourceId: 'mizbeach_haolah',
            badge: { en: 'Nisuch HaMayim', he: 'ניסוך המים במזבח' },
          },
          {
            id: 'pour_in_secret',
            label: { en: 'Pour it quietly behind a curtain out of view', he: 'לנסך בחשאי מאחורי מסך' },
            correct: false,
            feedback: {
              en: 'The exact opposite! Because Nisuch HaMayim is a Torah oral tradition (Halachah LeMoshe MiSinai), it was poured publicly with raised hands!',
              he: 'להפך! כיוון שניסוך המים הוא הלכה למשה מסיני, עשוהו בגלוי ובהגבהת ידיים לעיני כל העם.',
            },
            citation: { en: 'Sukkah 4:9', he: 'משנה סוכה ד׳, ט׳' },
          },
        ],
      },
      {
        id: 'sukkos_torchlight',
        title: { en: 'All-Night Torchlight Under the 50-Amah Menoros', he: 'ליל השמחה לאור המנורות בנות חמישים האמה' },
        location: { en: 'Ezras Nashim & the 15 Semi-Circular Steps', he: 'עזרת הנשים וחמש עשרה המעלות' },
        narrative: {
          en: 'Night falls — yet every courtyard in Jerusalem glows as bright as noon from the 50-amah golden lampstands burning in the Ezras Nashim! The Mishnah gives four golden bowls and four ladders to each lampstand. It does not give the number of lampstands, and the model shows four. Chasidim juggle eight flaming torches as countless Levitical instruments resound from the 15 steps.',
          he: 'הלילה יורד — ואין חצר בירושלים שאינה מאירה מאור מנורות הזהב שגובהן חמישים אמה בעזרת הנשים! במשנה נזכרים ארבעה ספלים של זהב וארבעה סולמות לכל מנורה. מספר המנורות אינו מפורש, ובדגם מוצגות ארבע. חסידים ואנשי מעשה מרקדים בשמונה אבוקות אש ולוויים מנגנים על חמש עשרה המעלות.',
        },
        prompt: { en: 'What did the Sages declare about Simchas Beis HaShoevah?', he: 'מה העידו חכמינו על שמחת בית השואבה?' },
        lighting: 'twilight',
        camera: { pos: [115, 6 + PILGRIM_EYE, 38], target: [76, 36, 0], fov: 60 },
        sequence: { id: 'sukkos', stage: 1 },
        choices: [
          {
            id: 'never_saw_joy',
            label: { en: '"Whoever has never seen Simchas Beis HaShoevah has never seen true joy in his life!"', he: '״מי שלא ראה שמחת בית השואבה לא ראה שמחה מימיו!״' },
            correct: true,
            feedback: {
              en: 'Chag Sameach! From dusk till dawn the dancing, torches, and Shir HaMa’alos continued — until the two Kohanim blew trumpets at the Upper Gate as dawn broke over Har HaZeisim!',
              he: 'חג שמח! השמחה, האבוקות ושיר המעלות נמשכו עד עלות השחר, עת תקעו שני הכהנים בשער העליון מול הר הזיתים.',
            },
            citation: { en: 'Sukkah 5:1–4', he: 'משנה סוכה ה׳, א׳–ד׳' },
            sourceId: 'sheni_ezras_nashim',
            badge: { en: 'Simchas Beis HaShoevah', he: 'שמחת בית השואבה' },
          },
          {
            id: 'ended_at_dusk',
            label: { en: 'It was a brief 10-minute ceremony right after sunset', he: 'היה זה טקס קצר בן עשר דקות בלבד עם שקיעה' },
            correct: false,
            feedback: {
              en: 'Not at all! "Lo ra’inu sheinah b’eineinu" — they celebrated joyfully all night long without sleeping until the morning Tamid!',
              he: 'כלל לא! ״לא ראינו שינה בעינינו״ — השמחה נמשכה כל הלילה עד קריאת הגבר ותמיד של שחר.',
            },
            citation: { en: 'Sukkah 53a · Sukkah 5:4', he: 'סוכה נ״ג ע״א · משנה סוכה ה׳, ד׳' },
          },
        ],
      },
    ],
  },
  levi_duchan_watch: {
    id: 'levi_duchan_watch',
    era: 'bayis_sheni',
    title: { en: 'Levite on the Duchan & Night Watch', he: 'לוי על הדוכן ובמשמר הלילה' },
    subtitle: {
      en: 'Keep the night watch, take your instrument, wait for the cymbal and sing the psalm of the day',
      he: 'שמירת משמר הלילה, נטילת כלי השיר, המתנה לצלצל ושירת שיר של יום',
    },
    roleBadge: { en: 'Levi', he: 'לוי' },
    completionTitle: { en: 'Chazak U’Baruch, Levi!', he: 'חזק וברוך, לוי!' },
    completionSummary: {
      en: 'You kept the night watch and answered the officer with peace, took your instrument from the Levi’im’s stores, waited on the Duchan for the cymbal without stepping into the Kohanim’s court, and sang the psalm of the day.',
      he: 'שמרת את משמר הלילה והשבת בשלום לממונה, נטלת את כלי השיר מאוצרות הלוויים, המתנת על הדוכן לצלצל בלי להיכנס לעזרת הכהנים, ושרת את שיר היום.',
    },
    steps: [
      {
        id: 'levi_night_watch',
        title: { en: 'Night watch at the outer gate', he: 'משמר הלילה בשער החיצון' },
        location: { en: 'Outer gate of Har HaBayis', he: 'שער חיצון של הר הבית' },
        narrative: {
          en: 'Before dawn you stand at your post, one of the twenty-one places where the Levi’im keep watch. Three more places are kept by Kohanim. The officer of the Mount makes his rounds with burning torches before him and now he reaches you.',
          he: 'לפני עלות השחר אתה עומד במשמרתך, אחד מעשרים ואחד מקומות שהלוויים שומרים בהם. שלושה מקומות נוספים שומרים הכהנים. ממונה ההר עובר בין המשמרות ואבוקות דולקות לפניו, וכעת הוא מגיע אליך.',
        },
        prompt: { en: 'The officer of the Mount reaches your post. What do you do?', he: 'ממונה ההר מגיע אל משמרתך. מה תעשה?' },
        lighting: 'twilight',
        camera: { pos: [196, 0.04 + PILGRIM_EYE, 6], target: [176, 2.8, 0], fov: 60 },
        sequence: { id: 'tamid', stage: 0 },
        choices: [
          {
            id: 'stand_shalom',
            label: { en: 'Stand at your post and answer: “Shalom alecha!”', he: 'לעמוד במשמרתך ולענות: ״שלום עליך!״' },
            correct: true,
            feedback: {
              en: 'Right. A guard who stands at his post answers with peace and the officer goes on. If the officer finds a guard asleep he strikes him with his staff, and he may set the man’s garments on fire.',
              he: 'נכון. שומר העומד על משמרתו משיב בשלום והממונה ממשיך הלאה. מי שנמצא ישן, מכים אותו במקלו ורשאים לשרוף את בגדיו.',
            },
            citation: { en: 'Middos 1:1–2 · Tamid 1:1', he: 'משנה מידות א׳, א׳–ב׳ · תמיד א׳, א׳' },
            sourceId: 'har_watch_24_posts',
            badge: { en: 'Levite Night Watch', he: 'משמר הלילה של הלוויים' },
          },
          {
            id: 'sit_rest',
            label: { en: 'Sit down on the step and nod to him', he: 'לשבת על המדרגה ולהנהן אליו' },
            correct: false,
            feedback: {
              en: 'No. A guard on watch does not sit and does not sleep. The Mishnah says that a sleeping guard is struck and his garments may be burned.',
              he: 'לא. שומר במשמרתו אינו יושב ואינו ישן. במשנה נאמר שהישן מוכים אותו ואפשר לשרוף את בגדיו.',
            },
            citation: { en: 'Middos 1:2', he: 'משנה מידות א׳, ב׳' },
          },
          {
            id: 'leave_post',
            label: { en: 'Leave your post and go inside to warm yourself by the fire', he: 'לעזוב את משמרתך ולהיכנס פנימה להתחמם ליד האש' },
            correct: false,
            feedback: {
              en: 'No. The Levi’im guard from outside and keep their appointed place. The inner places of watch belong to the Kohanim, and a Levi does not leave his post.',
              he: 'לא. הלוויים שומרים מבחוץ ועומדים במקומם הקבוע. מקומות השמירה הפנימיים הם של הכהנים, ולוי אינו עוזב את משמרתו.',
            },
            citation: { en: 'Bamidbar 18:2–4 · Tamid 1:1', he: 'במדבר י״ח, ב׳–ד׳ · משנה תמיד א׳, א׳' },
          },
        ],
      },
      {
        id: 'levi_instrument_vaults',
        title: { en: 'The Levite instrument stores', he: 'אוצרות כלי השיר של הלוויים' },
        location: { en: 'Vaults beneath Ezras Yisrael, opening into Ezras Nashim', he: 'לשכות מתחת לעזרת ישראל הפתוחות אל עזרת נשים' },
        narrative: {
          en: 'Before the morning service the Levi’im take their instruments from the chambers under Ezras Yisrael, which open toward Ezras Nashim. Each Levi takes the kinnor, the nevel or the cymbals that match his place in the choir.',
          he: 'לפני עבודת הבוקר נוטלים הלוויים את כלי השיר מן הלשכות שתחת עזרת ישראל, הפתוחות אל עזרת נשים. כל לוי נוטל כינור, נבל או מצלתיים לפי מקומו במקהלה.',
        },
        prompt: { en: 'What is the smallest number of Levi’im who may stand on the Duchan to sing?', he: 'מהו המספר הקטן ביותר של לוויים שרשאים לעמוד על הדוכן לשיר?' },
        lighting: 'tamid_morning',
        camera: { pos: [126, 6 + PILGRIM_EYE, 26], target: [76, 8.8, 0], fov: 60 },
        choices: [
          {
            id: 'twelve',
            label: { en: 'Twelve', he: 'שנים עשר' },
            correct: true,
            feedback: {
              en: 'Right. Not fewer than twelve Levi’im stand on the Duchan. With them are at least two nevalim, at least nine kinnoros and one cymbal.',
              he: 'נכון. לא פחות משנים עשר לוויים עומדים על הדוכן. עמם לא פחות משני נבלים, תשעה כינורות וצלצל אחד.',
            },
            citation: { en: 'Middos 2:6 · Arachin 2:3–6 (10a–b)', he: 'משנה מידות ב׳, ו׳ · ערכין ב׳, ג׳–ו׳ (י׳ ע״א–ע״ב)' },
            sourceId: 'leviim_instrument_vaults',
            badge: { en: 'Keeper of the Instruments', he: 'שומר כלי השיר' },
          },
          {
            id: 'three_families',
            label: { en: 'Three, one for each family of the Levi’im', he: 'שלושה, אחד לכל משפחה מבני לוי' },
            correct: false,
            feedback: {
              en: 'No. The Levi’im have three families, but the Mishnah sets the least number of singers at twelve.',
              he: 'לא. ללוויים שלוש משפחות, אך המשנה קובעת שהמספר הקטן ביותר של המשוררים הוא שנים עשר.',
            },
            citation: { en: 'Arachin 2:6', he: 'משנה ערכין ב׳, ו׳' },
          },
          {
            id: 'twenty_four',
            label: { en: 'Twenty-four, one for each watch of the Kohanim', he: 'עשרים וארבעה, אחד לכל משמר של הכהנים' },
            correct: false,
            feedback: {
              en: 'No. The twenty-four watches are of Kohanim. The Mishnah sets the least number of Levi’im on the Duchan at twelve.',
              he: 'לא. עשרים וארבעה המשמרות הם של כהנים. המשנה קובעת שלא יפחתו משנים עשר לוויים על הדוכן.',
            },
            citation: { en: 'Arachin 2:6 · Taanis 27a', he: 'משנה ערכין ב׳, ו׳ · תענית כ״ז ע״א' },
          },
        ],
      },
      {
        id: 'levi_segan_sudar',
        title: { en: 'The Segan’s cloths and the cymbal', he: 'סודרי הסגן והצלצל' },
        location: { en: 'The Duchan, at the edge of the Kohanim’s court', he: 'הדוכן, בקצה עזרת הכהנים' },
        narrative: {
          en: 'Today is Monday. The Tamid lamb is on the altar and the Kohen stands at the corner with the wine. You wait among the Levi’im. The Segan lifts the cloths in his hands, Ben Arza strikes the cymbal and the song begins.',
          he: 'היום יום שני. כבש התמיד על המזבח והכהן עומד בקרן עם היין. אתה ממתין בין הלוויים. הסגן מניף בסודרים שבידיו, בן ארזא מצלצל בצלצל והשיר מתחיל.',
        },
        prompt: { en: 'Where do you stand, and when do you begin to sing?', he: 'היכן תעמוד, ומתי תתחיל לשיר?' },
        lighting: 'tamid_morning',
        camera: { pos: [30, 16 + PILGRIM_EYE, 10], target: [12, 18.8, 0], fov: 58 },
        sequence: { id: 'tamid', stage: 7 },
        choices: [
          {
            id: 'wait_cymbal',
            label: { en: 'Stay on the Duchan, never step into the Kohanim’s court, and begin only at the sound of the cymbal', he: 'לעמוד על הדוכן, לא לעבור אל עזרת הכהנים, ולהתחיל רק בקול הצלצל' },
            correct: true,
            feedback: {
              en: 'Right. The Levi stands on the Duchan and does not cross into the place of the Kohanim. The song begins at the cymbal, as the wine is poured on the altar.',
              he: 'נכון. הלוי עומד על הדוכן ואינו עובר אל מקום הכהנים. השיר מתחיל בקול הצלצל, בשעה שמנסכים את היין על המזבח.',
            },
            citation: { en: 'Tamid 7:3 · Arachin 11a', he: 'משנה תמיד ז׳, ג׳ · ערכין י״א ע״א' },
            sourceId: 'duchan',
            badge: { en: 'The Cymbal’s Signal', he: 'אות הצלצל' },
          },
          {
            id: 'step_to_altar',
            label: { en: 'Step forward toward the altar to see the pouring more closely', he: 'להתקדם אל המזבח כדי לראות את הניסוך מקרוב' },
            correct: false,
            feedback: {
              en: 'No. The court of the Kohanim is holier than the place of the Levi’im. A Levi serves from the Duchan and does not come in to the altar.',
              he: 'לא. עזרת הכהנים קדושה ממקום הלוויים. הלוי עובד מן הדוכן ואינו נכנס אל המזבח.',
            },
            citation: { en: 'Kelim 1:8 · Tamid 7:3', he: 'משנה כלים א׳, ח׳ · תמיד ז׳, ג׳' },
          },
          {
            id: 'sing_early',
            label: { en: 'Start to sing as soon as the wine is carried up', he: 'להתחיל לשיר מיד כשהיין עולה' },
            correct: false,
            feedback: {
              en: 'No. The song waits for the signal. The Segan lifts the cloths, the cymbal sounds, and only then do the Levi’im sing.',
              he: 'לא. השיר ממתין לאות. הסגן מניף בסודרים, הצלצל מצלצל ורק אז שרים הלוויים.',
            },
            citation: { en: 'Tamid 7:3', he: 'משנה תמיד ז׳, ג׳' },
          },
          {
            id: 'help_gatekeepers',
            label: { en: 'Leave the singers and help the gatekeepers close the doors', he: 'לעזוב את המשוררים ולסייע לשוערים להגיף את הדלתות' },
            correct: false,
            feedback: {
              en: 'No. A singer does not do the work of a gatekeeper. Rabbi Yehoshua ben Chananya went to help Rabbi Yochanan ben Gudgeda close the doors, and was told: “My son, go back. You are of the singers and not of the gatekeepers.”',
              he: 'לא. משורר אינו עושה את עבודת השוער. רבי יהושע בן חנניה הלך לסייע לרבי יוחנן בן גודגדא בהגפת הדלתות, ונאמר לו: ״בני, חזור לאחוריך, שאתה מן המשוררים ולא מן השוערים״.',
            },
            citation: { en: 'Arachin 11b', he: 'ערכין י״א ע״ב' },
          },
        ],
      },
      {
        id: 'levi_shir_shel_yom',
        title: { en: 'Shir Shel Yom on the Duchan', he: 'שיר של יום על הדוכן' },
        location: { en: 'The Duchan', he: 'הדוכן' },
        narrative: {
          en: 'The cymbal sounds. You lift your voice and your kinnor with the choir in the psalm of the day. At every pause the Kohanim blow the silver trumpets and the people bow down.',
          he: 'הצלצל מצלצל. אתה מרים את קולך ואת הכינור עם המקהלה בשיר של יום. בכל הפסקה תוקעים הכהנים בחצוצרות הכסף והעם משתחוים.',
        },
        prompt: { en: 'Which psalm do the Levi’im sing at the Tamid on Monday?', he: 'איזה שיר אומרים הלוויים על התמיד ביום שני?' },
        lighting: 'tamid_morning',
        camera: { pos: [30, 16 + PILGRIM_EYE, -10], target: [12, 18.8, 0], fov: 58 },
        sequence: { id: 'tamid', stage: 7 },
        choices: [
          {
            id: 'gadol_hashem',
            label: { en: 'Tehillim 48: “Gadol Hashem u’mehulal me’od”', he: 'תהילים מ״ח: ״גדול ה׳ ומהולל מאד״' },
            correct: true,
            feedback: {
              en: 'Right. On the second day of the week the Levi’im sang “Great is Hashem and highly praised”, for on that day He divided His world and ruled over it.',
              he: 'נכון. ביום השני בשבוע היו הלוויים אומרים ״גדול ה׳ ומהולל מאד״, שבו חילק את עולמו ומלך עליו.',
            },
            citation: { en: 'Tamid 7:4 · Rosh Hashanah 31a', he: 'משנה תמיד ז׳, ד׳ · ראש השנה ל״א ע״א' },
            sourceId: 'leviim_choir',
            badge: { en: 'Song of the Day', he: 'שיר היום' },
          },
          {
            id: 'shir_shabbos',
            label: { en: 'Tehillim 92: “Mizmor shir le’yom ha’Shabbos”', he: 'תהילים צ״ב: ״מזמור שיר ליום השבת״' },
            correct: false,
            feedback: {
              en: 'No. That psalm is sung on Shabbos. On Monday the Levi’im sing Tehillim 48.',
              he: 'לא. שיר זה נאמר בשבת. ביום שני אומרים הלוויים את תהילים מ״ח.',
            },
            citation: { en: 'Tamid 7:4', he: 'משנה תמיד ז׳, ד׳' },
          },
          {
            id: 'lahashem_haaretz',
            label: { en: 'Tehillim 24: “La’Hashem ha’aretz u’meloah”', he: 'תהילים כ״ד: ״לה׳ הארץ ומלואה״' },
            correct: false,
            feedback: {
              en: 'No. That psalm is sung on the first day of the week. On Monday the Levi’im sing Tehillim 48.',
              he: 'לא. שיר זה נאמר ביום הראשון בשבוע. ביום שני אומרים הלוויים את תהילים מ״ח.',
            },
            citation: { en: 'Tamid 7:4 · Rosh Hashanah 31a', he: 'משנה תמיד ז׳, ד׳ · ראש השנה ל״א ע״א' },
          },
        ],
      },
    ],
  },
  shabbos_watch_lechem: {
    id: 'shabbos_watch_lechem',
    era: 'bayis_sheni',
    title: { en: 'Shabbos Watch Changeover & Lechem HaPanim', he: 'חילופי משמרות בשבת ולחם הפנים' },
    subtitle: {
      en: 'Receive the blessing of the leaving watch, change the bread without a gap, burn the frankincense and share the warm loaves',
      he: 'קבלת ברכת המשמר היוצא, סידור הלחם בלי רגע ריק, הקטרת הלבונה וחלוקת הלחם החם',
    },
    roleBadge: { en: 'Kohen of the entering watch', he: 'כהן ממשמר נכנס' },
    completionTitle: { en: 'Shabbos Shalom, Mishmar!', he: 'שבת שלום, משמר!' },
    completionSummary: {
      en: 'You received the blessing of the leaving watch, helped to change the twelve loaves hand beside hand, set the old loaves on the golden table while the frankincense went up on the altar, and shared the warm bread with your brothers.',
      he: 'קיבלת את ברכת המשמר היוצא, סייעת בהחלפת שתים עשרה החלות יד אצל יד, הנחת את הלחם הישן על שולחן הזהב בשעה שהלבונה עלתה על המזבח, וחלקת את הלחם החם עם אחיך.',
    },
    steps: [
      {
        id: 'shab_blessing',
        title: { en: 'The blessing of the watches', he: 'ברכת המשמרות' },
        location: { en: 'Azarah, Shabbos morning', he: 'העזרה, בבוקר שבת' },
        narrative: {
          en: 'It is Shabbos morning and your watch of Kohanim comes in for its week. The watch that is leaving gathers with you before the service, and they bless you as the watches change places.',
          he: 'בוקר שבת, ומשמר הכהנים שלך נכנס לשבוע עבודתו. המשמר היוצא מתכנס עמכם לפני העבודה ומברך אתכם בשעת חילוף המשמרות.',
        },
        prompt: { en: 'What do the watches say to one another as they change places?', he: 'מה אומרים המשמרות זה לזה בשעת החילוף?' },
        lighting: 'tamid_morning',
        camera: { pos: [18, 16 + PILGRIM_EYE, 44], target: [2, 18.8, 36], fov: 58 },
        sequence: { id: 'shabbos_lechem', stage: 0 },
        choices: [
          {
            id: 'blessing_watches',
            label: { en: 'Receive the blessing: “May He Who has made His name dwell in this House make love, brotherhood, peace and friendship dwell among you,” and answer Amen', he: 'לקבל את הברכה: ״מי ששכן שמו בבית הזה הוא ישכין ביניכם אהבה ואחוה ושלום ורעות״, ולענות אמן' },
            correct: true,
            feedback: {
              en: 'Right. This is the blessing that the Gemara records for the change of the watches. They do not pass one another in silence.',
              he: 'נכון. זו הברכה שהגמרא מוסרת בשעת חילוף המשמרות. הם אינם חולפים זה על פני זה בשתיקה.',
            },
            citation: { en: 'Berachos 12a · Sukkah 56b', he: 'ברכות י״ב ע״א · סוכה נ״ו ע״ב' },
            sourceId: 'mishmaros_hierarchy',
            badge: { en: 'Blessing of the Watches', he: 'ברכת המשמרות' },
          },
          {
            id: 'birkas_kohanim',
            label: { en: 'Say Birkas Kohanim, “Yevarechecha Hashem,” over the leaving watch', he: 'לומר ברכת כהנים, ״יברכך ה׳״, על המשמר היוצא' },
            correct: false,
            feedback: {
              en: 'No. Birkas Kohanim is said by the Kohanim over the people. The watches have a blessing of their own for the change.',
              he: 'לא. ברכת כהנים נאמרת בידי הכהנים על העם. למשמרות יש ברכה משלהן לשעת החילוף.',
            },
            citation: { en: 'Bamidbar 6:22–27 · Berachos 12a', he: 'במדבר ו׳, כ״ב–כ״ז · ברכות י״ב ע״א' },
          },
          {
            id: 'silent_pass',
            label: { en: 'Pass the leaving watch in silence so as not to delay the service', he: 'לעבור על פני המשמר היוצא בשתיקה כדי לא לעכב את העבודה' },
            correct: false,
            feedback: {
              en: 'No. The Sages record a fixed blessing between the watches, said before the service and not instead of it.',
              he: 'לא. חכמים מסרו ברכה קבועה בין המשמרות, שאומרים אותה לפני העבודה ואינה דוחה אותה.',
            },
            citation: { en: 'Berachos 12a · Sukkah 56b', he: 'ברכות י״ב ע״א · סוכה נ״ו ע״ב' },
          },
        ],
      },
      {
        id: 'shab_swap',
        title: { en: 'One hand takes, one hand sets', he: 'זו נוטלת וזו מניחה' },
        location: { en: 'Heichal, before the Shulchan', he: 'ההיכל, לפני השולחן' },
        narrative: {
          en: 'The new loaves wait on the marble table in the Ulam. Eight Kohanim go in to the Heichal: four to take off the old loaves and four to set down the new. The golden Shulchan must never stand bare, so the old loaves are lifted as the new are put down.',
          he: 'הלחם החדש ממתין על שולחן השיש באולם. שמונה כהנים נכנסים להיכל: ארבעה נוטלים את הלחם הישן וארבעה מניחים את החדש. שולחן הזהב אינו נשאר ריק לרגע, ולכן מסלקים את הישן בשעה שמסדרים את החדש.',
        },
        prompt: { en: 'How do the Kohanim change the loaves so that the table is never empty?', he: 'כיצד מחליפים הכהנים את הלחם כך שהשולחן לא יישאר ריק?' },
        lighting: 'tamid_morning',
        camera: { pos: [-85, 22 + PILGRIM_EYE, 4.5], target: [-95.5, 24.5, -0.5], fov: 58 },
        sequence: { id: 'shabbos_lechem', stage: 1 },
        choices: [
          {
            id: 'eight_hands',
            label: { en: 'Four Kohanim lift the old loaves while four set down the new, hand beside hand', he: 'ארבעה כהנים נוטלים את הישנות וארבעה מניחים את החדשות, יד אצל יד' },
            correct: true,
            feedback: {
              en: 'Right. The old loaves are lifted as the new are set down, so that “before Me always” is kept and the table never stands bare.',
              he: 'נכון. מסלקים את הישנות בשעה שמסדרים את החדשות, כדי לקיים ״לפני תמיד״ ושהשולחן לא יישאר ריק.',
            },
            citation: { en: 'Menachos 11:7 · Rambam, Temidin uMusafin 5', he: 'משנה מנחות י״א, ז׳ · רמב״ם הל׳ תמידין ומוספין ה׳' },
            sourceId: 'avodah_shulchan',
            badge: { en: 'A Table Never Empty', he: 'שולחן שאינו ריק' },
          },
          {
            id: 'clear_table_first',
            label: { en: 'Clear the whole table first, then lay all twelve new loaves', he: 'לפנות את כל השולחן תחילה ואחר כך לסדר את שתים עשרה החלות החדשות' },
            correct: false,
            feedback: {
              en: 'No. The Shulchan is not left bare, not even for a moment. The Mishnah has the new loaves set down as the old are lifted.',
              he: 'לא. השולחן אינו נשאר ריק, אפילו לרגע. במשנה מסדרים את החדשות בשעה שמסלקים את הישנות.',
            },
            citation: { en: 'Menachos 11:7 · Vayikra 24:8', he: 'משנה מנחות י״א, ז׳ · ויקרא כ״ד, ח׳' },
          },
          {
            id: 'one_kohen_alone',
            label: { en: 'Send one Kohen alone to change the loaves one at a time', he: 'לשלוח כהן אחד לבדו להחליף את החלות אחת אחת' },
            correct: false,
            feedback: {
              en: 'No. The Mishnah describes eight Kohanim, four to take and four to set down, working together at the table.',
              he: 'לא. במשנה מתוארים שמונה כהנים, ארבעה נוטלים וארבעה מניחים, והם פועלים יחד ליד השולחן.',
            },
            citation: { en: 'Menachos 11:7', he: 'משנה מנחות י״א, ז׳' },
          },
        ],
      },
      {
        id: 'shab_bazichim',
        title: { en: 'Frankincense on the altar, old loaves on the golden table', he: 'לבונה על המזבח והחלות הישנות על שולחן הזהב' },
        location: { en: 'Ulam and the altar of the Olah', he: 'האולם ומזבח העולה' },
        narrative: {
          en: 'The old loaves come out of the Heichal with the two bowls of frankincense. In the Ulam stand two tables, one of marble and one of gold. The new bread waits on the marble table, and the old bread is set on the golden one. Then the frankincense is burned on the altar.',
          he: 'הלחם הישן יוצא מן ההיכל עם שני בזיכי הלבונה. באולם עומדים שני שולחנות, אחד של שיש ואחד של זהב. הלחם החדש ממתין על שולחן השיש, והלחם הישן מונח על שולחן הזהב. אחר כך מקטירים את הלבונה על המזבח.',
        },
        prompt: { en: 'Where do you set the old loaves as they come out?', he: 'היכן תניח את הלחם הישן כשהוא יוצא?' },
        lighting: 'midday',
        camera: { pos: [-48, 20 + PILGRIM_EYE, 0], target: [10, 20, 0], fov: 58 },
        sequence: { id: 'shabbos_lechem', stage: 2 },
        choices: [
          {
            id: 'golden_table',
            label: { en: 'On the golden table', he: 'על שולחן הזהב' },
            correct: true,
            feedback: {
              en: 'Right. We raise in holiness and never lower. The new bread enters on the marble table and the old bread leaves on the golden one. Then the two bowls of frankincense are burned and the bread may be eaten.',
              he: 'נכון. מעלין בקודש ואין מורידין. הלחם החדש נכנס על שולחן השיש והישן יוצא על שולחן הזהב. אחר כך מקטירים את שני הבזיכים ומותר לאכול את הלחם.',
            },
            citation: { en: 'Shekalim 6:4 · Menachos 11:7 · Vayikra 24:7', he: 'משנה שקלים ו׳, ד׳ · מנחות י״א, ז׳ · ויקרא כ״ד, ז׳' },
            sourceId: 'ulam_tables',
            badge: { en: 'Bazichei Levonah', he: 'בזיכי לבונה' },
          },
          {
            id: 'marble_table',
            label: { en: 'On the marble table, beside the new loaves', he: 'על שולחן השיש, ליד החלות החדשות' },
            correct: false,
            feedback: {
              en: 'No. The marble table is for the new bread coming in. Holiness goes up and never down, so the old bread leaves on the golden table.',
              he: 'לא. שולחן השיש הוא ללחם החדש הנכנס. מעלין בקודש ואין מורידין, ולכן הלחם הישן יוצא על שולחן הזהב.',
            },
            citation: { en: 'Shekalim 6:4 · Menachos 99b', he: 'משנה שקלים ו׳, ד׳ · מנחות צ״ט ע״ב' },
          },
          {
            id: 'on_floor',
            label: { en: 'Straight on the floor beside the door, until the bowls are burned', he: 'ישר על הרצפה ליד הפתח עד שיקטירו את הבזיכים' },
            correct: false,
            feedback: {
              en: 'No. The holy bread is not set on the floor. The old loaves are laid on a table, the golden one, and are eaten only after the frankincense is burned.',
              he: 'לא. לחם הקודש אינו מונח על הרצפה. את הישנות מניחים על שולחן, והוא שולחן הזהב, ואוכלים אותן רק אחר הקטרת הלבונה.',
            },
            citation: { en: 'Menachos 11:7', he: 'משנה מנחות י״א, ז׳' },
          },
        ],
      },
      {
        id: 'shab_share',
        title: { en: 'The warm bread', he: 'הלחם החם' },
        location: { en: 'Azarah, near the Heichal', he: 'העזרה, סמוך להיכל' },
        narrative: {
          en: 'After the frankincense is burned the twelve loaves are divided in the holy place. The loaves were laid a week ago, yet they are as warm as on the day they were baked.',
          he: 'אחרי הקטרת הלבונה מחלקים את שתים עשרה החלות במקום קדוש. הלחם נערך לפני שבוע, ובכל זאת הוא חם כביום שנאפה.',
        },
        prompt: { en: 'How are the twelve loaves divided between the two watches?', he: 'כיצד מתחלקות שתים עשרה החלות בין שני המשמרות?' },
        lighting: 'midday',
        camera: { pos: [-26, 16 + PILGRIM_EYE, 23], target: [-35, 18.8, 16.5], fov: 58 },
        sequence: { id: 'shabbos_lechem', stage: 2 },
        choices: [
          {
            id: 'six_and_six',
            label: { en: 'Six for the coming watch and six for the leaving watch', he: 'שש למשמר הנכנס ושש למשמר היוצא' },
            correct: true,
            feedback: {
              en: 'Right. By the first view in the Mishnah each watch takes six loaves. Rabbi Yehudah divides them seven for the watch that comes in and five for the watch that goes out. And the bread is as warm as when it was baked, one of the miracles of the House.',
              he: 'נכון. לפי הדעה הראשונה במשנה כל משמר נוטל שש חלות. רבי יהודה אומר: הנכנס נוטל שבע והיוצא חמש. והלחם חם כביום שנאפה, מניסי המקדש.',
            },
            citation: { en: 'Sukkah 5:8 · Yoma 21a', he: 'משנה סוכה ה׳, ח׳ · יומא כ״א ע״א' },
            sourceId: 'lechem_hapanim',
            badge: { en: 'The Warm Bread', he: 'הלחם החם' },
          },
          {
            id: 'all_to_kohen_gadol',
            label: { en: 'All twelve go to the Kohen Gadol', he: 'כל שתים עשרה החלות לכהן הגדול' },
            correct: false,
            feedback: {
              en: 'No. The loaves are shared among the Kohanim of the two watches who stand in the service.',
              he: 'לא. את הלחם חולקים כהני שני המשמרות העומדים בעבודה.',
            },
            citation: { en: 'Sukkah 5:8', he: 'משנה סוכה ה׳, ח׳' },
          },
          {
            id: 'ten_and_two',
            label: { en: 'Ten for the coming watch and two for the leaving watch', he: 'עשר למשמר הנכנס ושתיים למשמר היוצא' },
            correct: false,
            feedback: {
              en: 'Not on an ordinary Shabbos. Ten and two is the division when a single day separates Yom Tov from Shabbos: the watch whose regular week it is takes ten loaves, and the one that stays over takes two. On the other Shabbosos the first view gives six to each watch, and Rabbi Yehudah gives seven and five.',
              he: 'לא בשבת רגילה. עשר ושתיים היא החלוקה כשיום אחד מפסיק בין יום טוב לשבת: ״משמר שזמנו קבוע, היה נוטל עשר חלות, והמתעכב נוטל שתים״. בשאר ימות השנה נותנת הדעה הראשונה שש לכל משמר, ורבי יהודה נותן שבע וחמש.',
            },
            citation: { en: 'Sukkah 5:8', he: 'משנה סוכה ה׳, ח׳' },
          },
        ],
      },
    ],
  },
  parah_adumah_kohen: {
    id: 'parah_adumah_kohen',
    era: 'bayis_sheni',
    title: { en: 'Kohen of the Parah Adumah', he: 'כהן השורף את הפרה האדומה' },
    subtitle: {
      en: 'Prepare in Beis HaEven, lead the red heifer over the causeway, sprinkle seven times toward the Heichal and divide the ashes',
      he: 'הכנה בלשכת בית האבן, הוצאת הפרה על הכבש, שבע הזאות כנגד פתח ההיכל וחלוקת האפר',
    },
    roleBadge: { en: 'Kohen of the Parah', he: 'כהן הפרה' },
    completionTitle: { en: 'The ashes are ready!', he: 'האפר מוכן!' },
    completionSummary: {
      en: 'You stayed apart for seven days, led the red heifer out over the arches, sprinkled from her blood seven times toward the Sanctuary, cast cedar, hyssop and crimson wool into the fire, and set the ashes aside for the purification of Israel.',
      he: 'פרשת שבעה ימים, הוצאת את הפרה האדומה על הקשתות, הזית מדמה שבע פעמים כנגד המקדש, השלכת ארז, אזוב ושני תולעת אל השריפה, והנחת את האפר לטהרת ישראל.',
    },
    steps: [
      {
        id: 'parah_beis_haeven',
        title: { en: 'Seven days apart in Beis HaEven', he: 'שבעת ימי הפרשה בלשכת בית האבן' },
        location: { en: 'Lishkas Beis HaEven, northeast of the Sanctuary', he: 'לשכת בית האבן, בצפון־מזרח המקדש' },
        narrative: {
          en: 'For seven days before the burning the Kohen who will burn the heifer is kept apart from his house, in a chamber in the northeast of the Sanctuary. He is sprinkled with the water of purification. On the morning of the burning the Sages have him come as a tevul yom, one who has immersed and awaits nightfall, to answer the Sadducees.',
          he: 'שבעה ימים לפני השריפה מפרישים את הכהן השורף את הפרה מביתו אל לשכה בצפון־מזרח המקדש. מזים עליו ממי החטאת. בבוקר השריפה מביאים אותו חכמים כטבול יום, מי שטבל וממתין לערב, כדי להשיב על הצדוקים.',
        },
        prompt: { en: 'How does the Kohen come to the burning on the morning of the service?', he: 'כיצד בא הכהן אל השריפה בבוקר העבודה?' },
        lighting: 'tamid_morning',
        camera: { pos: [14.5, 16 + PILGRIM_EYE, -14], target: [6.25, 18.5, -22], fov: 56 },
        choices: [
          {
            id: 'tevul_yom',
            label: { en: 'As a tevul yom who has immersed, in order to answer the Sadducees', he: 'כטבול יום שטבל, כדי להוציא מלבם של הצדוקים' },
            correct: true,
            feedback: {
              en: 'Right. The Sages let one who had only immersed that day burn the heifer, against the Sadducees who said that only one who is fully pure after nightfall may do it.',
              he: 'נכון. חכמים השרו על הפרה כהן שטבל באותו היום בלבד, כנגד הצדוקים שאמרו שרק מי שנטהר לגמרי אחר ערב השמש רשאי לעשותה.',
            },
            citation: { en: 'Parah 3:1, 3:7', he: 'משנה פרה ג׳, א׳; ג׳, ז׳' },
            sourceId: 'parah_beis_haeven',
            badge: { en: 'Seven Days Apart', he: 'שבעת ימי הפרשה' },
          },
          {
            id: 'wait_nightfall',
            label: { en: 'Only after nightfall, so that he is fully pure', he: 'רק אחר שקיעת החמה, כדי שיהיה טהור לגמרי' },
            correct: false,
            feedback: {
              en: 'No. That was the view of the Sadducees. The Sages deliberately had a tevul yom do the service to refute them.',
              he: 'לא. זו הייתה דעת הצדוקים. חכמים העמידו בכוונה טבול יום לעבודה כדי להוציא את מלבם.',
            },
            citation: { en: 'Parah 3:7', he: 'משנה פרה ג׳, ז׳' },
          },
          {
            id: 'skip_immersion',
            label: { en: 'Without immersion, because the work is done outside the Sanctuary', he: 'בלי טבילה, כי העבודה נעשית מחוץ למקדש' },
            correct: false,
            feedback: {
              en: 'No. He stays apart seven days, is sprinkled and immerses before the burning. The heifer is prepared in the greatest purity.',
              he: 'לא. הוא פרוש שבעה ימים, מוזה וטובל לפני השריפה. הפרה נעשית בטהרה גמורה.',
            },
            citation: { en: 'Parah 3:1', he: 'משנה פרה ג׳, א׳' },
          },
        ],
      },
      {
        id: 'parah_causeway',
        title: { en: 'The arched causeway', he: 'הכבש הבנוי קשתות' },
        location: { en: 'The causeway east of the Mount', he: 'הכבש היוצא מן ההר מזרחה' },
        narrative: {
          en: 'You lead the red heifer, which has never borne a yoke, out of the Mount by the eastern gate. Ahead lies a causeway over the Kidron valley, built on arches that rest on arches. The Sages built it so that no hidden grave could lie beneath the path of the heifer and the Kohanim.',
          he: 'אתה מוביל את הפרה האדומה, שלא עלה עליה עול, אל מחוץ להר בשער המזרחי. לפניך כבש מעל נחל קדרון, בנוי קשת על גבי קשת. חכמים בנו אותו כדי שלא יהיה קבר סתום תחת דרכם של הפרה והכהנים.',
        },
        prompt: { en: 'Why is the causeway built with arches upon arches?', he: 'מדוע הכבש בנוי קשת על גבי קשת?' },
        lighting: 'tamid_morning',
        camera: { pos: [262, 3.44, 6], target: [330, 2.8, 0], fov: 58 },
        sequence: { id: 'parah_adumah', stage: 0 },
        choices: [
          {
            id: 'arches_hidden_grave',
            label: { en: 'So that no hidden grave lies beneath the path of the heifer', he: 'כדי שלא יהיה קבר התהום תחת דרכה של הפרה' },
            correct: true,
            feedback: {
              en: 'Right. The open space under the arches removes the worry of a grave in the depths, so the Kohanim and the heifer stay pure on the way to Har HaMishchah.',
              he: 'נכון. החלל הפתוח שתחת הקשתות מסיר את החשש לקבר התהום, והכהנים והפרה נשארים טהורים בדרכם אל הר המשחה.',
            },
            citation: { en: 'Parah 3:6', he: 'משנה פרה ג׳, ו׳' },
            sourceId: 'parah_adumah_causeway',
            badge: { en: 'Arches Upon Arches', he: 'קשתות על גבי קשתות' },
          },
          {
            id: 'flood_road',
            label: { en: 'To lift the road above the flood of the stream', he: 'כדי להגביה את הדרך מעל שטף הנחל' },
            correct: false,
            feedback: {
              en: 'No. The Mishnah gives a different reason: the fear of a grave in the depths.',
              he: 'לא. המשנה נותנת טעם אחר: החשש לקבר התהום.',
            },
            citation: { en: 'Parah 3:6', he: 'משנה פרה ג׳, ו׳' },
          },
          {
            id: 'wide_road',
            label: { en: 'To make the road wide for the crowd of pilgrims', he: 'כדי לרחב את הדרך להמון העולים' },
            correct: false,
            feedback: {
              en: 'No. Pilgrims are not the reason. The arches are for purity, so that no grave lies hidden below.',
              he: 'לא. אין זה בשביל העולים. הקשתות הן לטהרה, שלא יהיה קבר סתום תחתיהן.',
            },
            citation: { en: 'Parah 3:6', he: 'משנה פרה ג׳, ו׳' },
          },
        ],
      },
      {
        id: 'parah_sightline',
        title: { en: 'Seven sprinklings toward the Heichal', he: 'שבע הזאות כנגד פתח ההיכל' },
        location: { en: 'Har HaMishchah, on the line of the eastern gate', he: 'הר המשחה, בקו השער המזרחי' },
        narrative: {
          en: 'On Har HaMishchah the heifer is slaughtered. The Kohen stands so that he sees the doorway of the Heichal straight before him over the low eastern wall. He dips his finger in the blood and sprinkles seven times toward the Kodesh HaKodashim.',
          he: 'בהר המשחה שוחטים את הפרה. הכהן עומד כך שהוא רואה את פתח ההיכל ישר לפניו מעל החומה הנמוכה שבמזרח. הוא טובל את אצבעו בדם ומזה שבע פעמים כנגד קודש הקודשים.',
        },
        prompt: { en: 'Toward what does the Kohen face as he sprinkles the blood?', he: 'אל מה פונה הכהן בשעה שהוא מזה מן הדם?' },
        lighting: 'tamid_morning',
        camera: { pos: [270, 3.44, -2], target: [150, 2.8, 0], fov: 58 },
        sequence: { id: 'parah_adumah', stage: 1 },
        choices: [
          {
            id: 'face_heichal',
            label: { en: 'Straight toward the doorway of the Heichal', he: 'ישר אל פתח ההיכל' },
            correct: true,
            feedback: {
              en: 'Right. “Toward the front of the Ohel Moed” means that his eyes are on the entrance of the Sanctuary as he sprinkles seven times.',
              he: 'נכון. ״אל נכח פני אוהל מועד״ משמעו שעיניו אל פתח המקדש בשעה שהוא מזה שבע פעמים.',
            },
            citation: { en: 'Bamidbar 19:4 · Parah 3:9', he: 'במדבר י״ט, ד׳ · משנה פרה ג׳, ט׳' },
            sourceId: 'sheni_shushan_gate',
            badge: { en: 'Seven Sprinklings', he: 'שבע הזאות' },
          },
          {
            id: 'face_olives',
            label: { en: 'Toward the slope of the Mount of Olives, away from the Sanctuary', he: 'אל מורד הר הזיתים, בגבו למקדש' },
            correct: false,
            feedback: {
              en: 'No. He faces the Sanctuary and not away from it. The verse says toward the front of the Ohel Moed.',
              he: 'לא. הוא פונה אל המקדש ולא מפניו. הפסוק אומר אל נכח פני אוהל מועד.',
            },
            citation: { en: 'Bamidbar 19:4', he: 'במדבר י״ט, ד׳' },
          },
          {
            id: 'face_altar',
            label: { en: 'Toward the outer altar, as with other sin offerings', he: 'אל המזבח החיצון, כבשאר החטאות' },
            correct: false,
            feedback: {
              en: 'No. The blood of the red heifer is not sprinkled on the altar. It is sprinkled seven times toward the entrance of the Sanctuary.',
              he: 'לא. דם הפרה האדומה אינו מוזה על המזבח. מזים ממנו שבע פעמים כנגד פתח המקדש.',
            },
            citation: { en: 'Bamidbar 19:4 · Parah 3:9', he: 'במדבר י״ט, ד׳ · משנה פרה ג׳, ט׳' },
          },
        ],
      },
      {
        id: 'parah_ashes',
        title: { en: 'Cedar, hyssop, crimson wool and the ashes', he: 'עץ ארז, אזוב, שני תולעת והאפר' },
        location: { en: 'The pyre on Har HaMishchah', he: 'המדורה בהר המשחה' },
        narrative: {
          en: 'The heifer burns whole before the Kohen’s eyes. He takes cedar wood, hyssop and crimson wool and casts them into the fire. When the burning is complete the ashes are beaten, sifted and divided.',
          he: 'הפרה נשרפת כולה לעיני הכהן. הוא נוטל עץ ארז, אזוב ושני תולעת ומשליך אל תוך השריפה. כשהשריפה נגמרת חובטים את האפר, כוברים אותו ומחלקים אותו.',
        },
        prompt: { en: 'How are the ashes divided?', he: 'כיצד מחלקים את האפר?' },
        lighting: 'tamid_afternoon',
        camera: { pos: [262, 3.44, 6], target: [330, 2.8, 0], fov: 58 },
        sequence: { id: 'parah_adumah', stage: 3 },
        choices: [
          {
            id: 'three_portions',
            label: { en: 'Into three portions: on the Chel, on Har HaMishchah and among the watches of the Kohanim', he: 'לשלושה חלקים: אחד בחיל, אחד בהר המשחה ואחד לכל המשמרות' },
            correct: true,
            feedback: {
              en: 'Right. One portion is kept on the Chel for the generations, one on Har HaMishchah to sprinkle on Israel, and one is shared among the watches, who sanctify the water with it.',
              he: 'נכון. חלק אחד מוצנע בחיל למשמרת לדורות, אחד בהר המשחה להזיית ישראל, ואחד מתחלק לכל המשמרות, והכהנים מקדשים בו את המים.',
            },
            citation: { en: 'Bamidbar 19:6, 19:9 · Parah 3:10–11', he: 'במדבר י״ט, ו׳, ט׳ · משנה פרה ג׳, י׳–י״א' },
            sourceId: 'parah_adumah_causeway',
            badge: { en: 'The Ashes of Purity', he: 'אפר הטהרה' },
          },
          {
            id: 'one_jar',
            label: { en: 'All of it in one jar, laid in the Heichal', he: 'הכול בכד אחד, מונח בהיכל' },
            correct: false,
            feedback: {
              en: 'No. The ashes are kept for the water of purification outside the Sanctuary, and they are not stored in the Heichal.',
              he: 'לא. את האפר שומרים למי נדה מחוץ למקדש, ואין מניחים אותו בהיכל.',
            },
            citation: { en: 'Bamidbar 19:9 · Parah 3:11', he: 'במדבר י״ט, ט׳ · משנה פרה ג׳, י״א' },
          },
          {
            id: 'scatter_kidron',
            label: { en: 'Scatter it in the stream so that nothing remains', he: 'לפזר אותו בנחל כדי שלא יישאר דבר' },
            correct: false,
            feedback: {
              en: 'No. The ashes are not thrown away. They are kept for the congregation of Israel as water of purification.',
              he: 'לא. את האפר אין משליכים. שומרים אותו לעדת בני ישראל למי נדה.',
            },
            citation: { en: 'Bamidbar 19:9', he: 'במדבר י״ט, ט׳' },
          },
        ],
      },
    ],
  },
};

const bi = (en: string, he: string): BilingualText => ({ en, he });

/** Preserve the authored sequence, choice identities and scoring. Only presentation varies. */
export function resolvePlaythroughStep(
  playthroughId: PlaythroughId, stepId: string, era: TempleEraId,
  shittah: Partial<ShittahOptions> = {},
) {
  const spec = PLAYTHROUGHS[playthroughId];
  const index = spec.steps.findIndex(s => s.id === stepId);
  const base = spec.steps[index];
  if (!base) throw new RangeError(`Unknown step ${playthroughId}/${stepId}`);
  const meta = STEP_INTERACTIONS[playthroughId][index]!;
  let { title, location, narrative, prompt } = base;
  let { actorName, actionVerb } = meta;
  let { completionSummary, subtitle } = spec;
  let journeyTitle = spec.title;
  const edits: Record<string, Partial<Omit<PlaythroughChoice, 'id' | 'correct'>>> = {};
  const tent = era === 'mishkan' || era === 'shiloh' || era === 'givon';
  const first = era === 'bayis_rishon';
  const herod = era === 'bayis_sheni';
  const second = herod || era === 'bayis_sheni_ezra';
  const entrance = era === 'mishkan' || era === 'givon' ? bi('Entrance of the Ohel Moed', 'פתח אוהל מועד')
    : era === 'shiloh' ? bi('Entrance of the House at Shiloh', 'פתח בית ה׳ בשילה')
    : bi('Entrance of the Heichal', 'פתח ההיכל');
  const court = tent ? bi('Sanctuary courtyard', 'חצר המשכן') : bi('Azarah', 'העזרה');
  const approach = era === 'mishkan' ? bi('Israelite camp at Sinai', 'מחנה ישראל בסיני')
    : era === 'shiloh' ? bi('Hills of Ephraim near Shiloh', 'הרי אפרים סמוך לשילה')
    : era === 'givon' ? bi('Hills of Binyamin near Givon', 'הרי בנימין סמוך לגבעון')
    : first ? bi('Ascent to Shlomo’s House', 'העלייה לבית שלמה')
    : second ? bi('Ascent to the rebuilt House', 'העלייה לבית שנבנה מחדש')
    : bi('Approach to the outer court', 'בדרך לחצר החיצונה');

  if (playthroughId === 'kohen_morning_payis' && !herod) {
    const vessel = first ? bi('Yam Shel Shlomo', 'ים שלמה') : bi('Kiyor', 'הכיור');
    subtitle = bi(`From the first Payis and the ${vessel.en} to the golden altar`, `מן הפיס הראשון ומן ${vessel.he} אל מזבח הזהב`);
    completionSummary = bi(`You studied the first Payis, sanctified hands and feet at the ${vessel.en}, took the Machtah for Terumas HaDeshen, studied the morning Tamid, offered Ketores and blessed Israel.`,
      `למדת על הפיס הראשון, קידשת ידיים ורגליים במי ${vessel.he}, נטלת את המחתה לתרומת הדשן, למדת על תמיד של שחר, הקטרת קטורת ובירכת את ישראל.`);
    switch (stepId) {
      case 'kohen_kiyor':
        actorName = vessel;
        location = court;
        if (first) {
          title = bi('Sanctification at Yam Shel Shlomo', 'קידוש ידיים ורגליים בים שלמה');
          narrative = bi('The Payis fell to you. Twelve bronze oxen carry Yam Shel Shlomo. The Kohanim wash from the Sea. The ten wheeled basins serve to rinse the offerings. Only after washing do you take the Machtah for Terumas HaDeshen.',
            'הפיס נפל עליך. שנים עשר בקר נחושת נושאים את ים שלמה. הכהנים רוחצים ממימיו ובעשרת הכיורים שעל המכונות רוחצים את מעשה העולה. רק לאחר הרחיצה נוטלים את המחתה לתרומת הדשן.');
          prompt = bi('How do you sanctify hands and feet with water from Yam Shel Shlomo?', 'כיצד מקדשים ידיים ורגליים במי ים שלמה?');
          const citation = bi('Melachim I 7:23–26 · Divrei HaYamim II 4:6 · Zevachim 19b', 'מלכים א׳ ז׳, כ״ג–כ״ו · דברי הימים ב׳ ד׳, ו׳ · זבחים י״ט ע״ב');
          edits.right_hand_right_foot = { citation, sourceId: 'rishon_yam_shel_shlomo',
            label: bi('Stand and wash each hand with the corresponding foot from Yam Shel Shlomo', 'לעמוד ולקדש כל יד עם הרגל שבאותו צד במי ים שלמה'),
            feedback: bi('The Sea supplies the water. Place right hand on right foot and left hand on left foot together. Then take the Machtah for Terumas HaDeshen.', 'המים באים מן הים. מניחים יד ימין על רגל ימין ויד שמאל על רגל שמאל כאחת. אחר כך נוטלים את המחתה לתרומת הדשן.') };
          edits.sit_wash = { citation, label: bi('Sit beside Yam Shel Shlomo and wash only your hands', 'לשבת ליד ים שלמה ולרחוץ ידיים בלבד'),
            feedback: bi('Stand for the service and sanctify both hands and feet.', 'יש לעמוד בשעת העבודה ולקדש גם ידיים וגם רגליים.') };
        } else {
          narrative = tent || second
            ? bi('After the Payis, water flows from the two spouts of the copper Kiyor. Stand barefoot and sanctify your hands and feet before you take the Machtah for Terumas HaDeshen.', 'לאחר הפיס זורמים מים משני ברזי כיור הנחושת. עמוד יחף וקדש ידיים ורגליים לפני שתיטול את המחתה לתרומת הדשן.')
            : bi('After the Payis you approach the Kiyor to sanctify hands and feet in flowing water before you take the Machtah for Terumas HaDeshen.', 'לאחר הפיס אתה ניגש לכיור לקדש ידיים ורגליים במים הזורמים ממנו לפני שתיטול את המחתה לתרומת הדשן.');
          edits.sit_wash = { label: bi('Sit and dip your hands in the basin', 'לשבת ולטבול את הידיים בכיור') };
        }
        break;
      case 'kohen_payis':
        if (tent || first) {
          title = bi('The first Payis for Terumas HaDeshen', 'הפיס הראשון לתרומת הדשן');
          location = court;
          narrative = bi('The first task is to lift ashes from the altar. The Kohanim who have immersed cast the first Payis, and only the winner then sanctifies his hands and feet. Study how the Mishnah assigns this service by lot (Tamid 1:2, 1:4 · Yoma 2:1–2).',
            'תחילה תורמים מן הדשן שעל המזבח. הכהנים שטבלו מטילים פיס ראשון, ורק הזוכה מקדש אחר כך ידיים ורגליים. למד כיצד מחלקים עבודה זו בפיס לפי המשנה בתמיד א׳, ב׳ וד׳ וביומא ב׳, א׳–ב׳.');
          prompt = bi('How does the Mishnah count the participants?', 'כיצד מונים את המשתתפים לפי המשנה?');
          edits.extend_one_finger = { feedback: bi(`The officer counts fingers to avoid counting people directly. The winner then goes to the ${vessel.en} to sanctify hands and feet.`, `הממונה מונה אצבעות כדי שלא למנות את האנשים עצמם. הזוכה הולך אחר כך אל ${vessel.he} לקדש ידיים ורגליים.`) };
        }
        break;
      case 'kohen_tamid':
        title = bi('Daybreak and the morning Tamid', 'עלות השחר ותמיד של שחר');
        actorName = bi('Kohen watching for dawn', 'כהן הצופה לזריחה');
        location = entrance;
        narrative = bi('Light spreads over the eastern sky. The Kohanim prepare the morning offering at the open entrance to the Sanctuary.', 'האור מתפשט במזרח. הכהנים מכינים את תמיד של שחר מול פתח המקדש הפתוח.');
        prompt = bi('When may the morning Tamid be slaughtered?', 'מתי אפשר לשחוט את תמיד של שחר?');
        edits.gate_sound = { label: bi('After daybreak, with the Sanctuary entrance open', 'לאחר עלות השחר כשפתח המקדש פתוח'),
          feedback: bi('Wait for daylight and the opening of the Sanctuary.', 'ממתינים לאור היום ולפתיחת המקדש.'),
          citation: bi('Shemos 29:38–42 · Tamid 3:2, 7', 'שמות כ״ט, ל״ח–מ״ב · תמיד ג׳, ב׳, ז׳'), sourceId: undefined };
        break;
      case 'kohen_ketores':
        if (tent || first) {
          title = bi('Morning Ketores', 'קטורת של שחר');
          location = bi('Golden altar', 'מזבח הזהב');
          narrative = bi('You stand before the golden altar with fragrant incense. Tamid 6:3 describes the signal to begin.', 'אתה עומד לפני מזבח הזהב ובידך קטורת סמים. המשנה בתמיד ו׳, ג׳ מתארת את האות להתחלה.');
          edits.wait_haktiru = { label: bi('Wait for everyone to withdraw and for the call “Haktiru!”', 'להמתין עד שיפרשו כולם ויקראו ״הקטירו״'),
            feedback: bi('Alone at the altar, spread the incense over the coals, bow and withdraw.', 'לבדך ליד המזבח פזר את הקטורת על הגחלים, השתחווה וצא.') };
          edits.offer_with_crowd = { label: bi('Invite the other Kohanim to stay', 'להזמין את שאר הכהנים להישאר'),
            feedback: bi('The other Kohanim withdraw before the incense is offered.', 'שאר הכהנים פורשים לפני ההקטרה.') };
        }
        break;
      case 'kohen_birkas':
        location = entrance;
        actorName = bi('Fellow Kohanim', 'אחיך הכהנים');
        narrative = bi('You face the people and lift your hands to bless Israel, as Aharon did (Vayikra 9:22).', 'אתה פונה אל העם ונושא את כפיך לברך את ישראל כמעשה אהרן (ויקרא ט׳, כ״ב).');
        edits.shem_meforash_one = { sourceId: undefined };
    }
  }

  if (playthroughId === 'yom_kippur_kohen_gadol') {
    const place = second ? bi('Even HaShtiyah', 'אבן השתייה') : bi('Aron HaBris', 'ארון הברית');
    const route = tent ? bi('Pass the single Paroches hanging on four pillars.', 'עבור מבעד לפרוכת האחת התלויה על ארבעה עמודים.')
      : first ? bi('Pass through the gilded olivewood doors of the Devir and beyond the Paroches.', 'עבור בדלתות הדביר העשויות עצי שמן ומצופות זהב ואל מעבר לפרוכת.')
      : second ? bi('Enter the Amah Traksin through the southern fold of the outer Paroches. Walk north to the opening of the inner Paroches.', 'היכנס לאמה טרקסין בקפל הדרומי של הפרוכת החיצונה ולך צפונה עד לפתח הפרוכת הפנימית.')
      : shittah.paroches === 'offset' ? bi('Pass the two offset Parochos, outer open south and inner open north.', 'עבור בין שתי הפרוכות, החיצונה פתוחה בדרום והפנימית בצפון.')
      : bi('Pass through the doorway where the curtains are drawn apart.', 'עבור בפתח שהפרוכות מוסתות לצדדיו.');
    const reference = tent ? bi('Vayikra 16:12–13 · Shemos 26:31–34', 'ויקרא ט״ז, י״ב–י״ג · שמות כ״ו, ל״א–ל״ד')
      : first ? bi('Melachim I 6:31–32 · Divrei HaYamim II 3:14', 'מלכים א׳ ו׳, ל״א–ל״ב · דברי הימים ב׳ ג׳, י״ד')
      : second ? bi('Yoma 5:1–2', 'יומא ה׳, א׳–ב׳')
      : shittah.paroches === 'offset' ? bi('Malbim on Yechezkel 41:3', 'מלבי״ם על יחזקאל מ״א, ג׳')
      : bi('Yechezkel 41:3 · Rashi', 'יחזקאל מ״א, ג׳ · רש״י');
    completionSummary = bi(`You learned why the Kohen Gadol changes into linen, drew the lots and offered Ketores by the ${place.en}. You studied the sign of the crimson thread.`,
      `למדת מדוע הכהן הגדול מחליף לבגדי לבן, העלית גורלות והקטרת קטורת ליד ${place.he}. למדת על סימן לשון הזהורית.`);
    if (era === 'givon') {
      completionSummary = bi('You studied the linen garments, the lots, the inner incense service and the sign of the crimson thread. At Givon the inner chamber was empty.',
        'למדת על בגדי הלבן, הגורלות, הקטרת הקטורת לפני ולפנים וסימן לשון הזהורית. בגבעון היה קודש הקודשים ריק.');
    }
    switch (stepId) {
      case 'yk_goralos':
        if (!herod) {
          title = actionVerb = bi('Draw the two lots', 'העלאת שני הגורלות');
          location = court;
          actorName = bi('Two goats before Hashem', 'שני השעירים לפני ה׳');
          narrative = bi('One lot is for Hashem and one for Azazel (Vayikra 16:7–10). The Kohen Gadol already wears the linen garments and has confessed over his bull. Follow the drawing described in Yoma 4:1.', 'גורל אחד לה׳ וגורל אחד לעזאזל (ויקרא ט״ז, ז׳–י׳). הכהן הגדול כבר לבוש בגדי לבן והתוודה על פרו. למד את סדר ההגרלה במשנה ביומא ד׳, א׳.');
          prompt = bi('In the Mishnah, what does the Segan say when the lot for Hashem rises in the right hand?', 'לפי המשנה, מה אומר הסגן כשגורל לה׳ עולה בימין?');
        }
        break;
      case 'yk_bigdei_lavan':
        actorName = title = bi('Immersion and white linen', 'טבילה ובגדי לבן');
        location = entrance;
        narrative = bi('After the morning Tamid the Kohen Gadol bathes and puts on the linen tunic, breeches, sash and turban (Vayikra 16:4). He confesses over his bull first, and only afterward are the two goats brought for the lots (Yoma 3:6–4:1).', 'אחר התמיד של שחר הכהן הגדול טובל ולובש כתונת בד, מכנסי בד, אבנט בד ומצנפת בד (ויקרא ט״ז, ד׳). הוא מתוודה תחילה על פרו, ורק אחר כך מביאים את שני השעירים להגרלה (יומא ג׳, ו׳ – ד׳, א׳).');
        break;
      case 'yk_devir': {
        location = place;
        title = bi(`Entering the Kodesh HaKodashim · ${place.en}`, `כניסה לקודש הקודשים · ${place.he}`);
        const pan = second ? bi('Set the pan on the Even HaShtiyah and place the incense on the coals.', 'הנח את המחתה על אבן השתייה ותן את הקטורת על הגחלים.')
          : bi('Set the pan between the staves of the Aron HaBris. The incense cloud covers the Kapores.', 'הנח את המחתה בין בדי ארון הברית. ענן הקטורת מכסה את הכפורת.');
        narrative = bi(`${route.en} ${pan.en}`, `${route.he} ${pan.he}`);
        prompt = bi(`As the cloud rises by the ${place.en}, how do you leave?`, `כשעולה הענן ליד ${place.he}, כיצד תצא?`);
        const citation = second ? reference : bi(`${reference.en} · Yoma 5:1`, `${reference.he} · יומא ה׳, א׳`);
        edits.back_out_short_prayer = { citation, sourceId: second ? 'even_hashtiyah' : 'aron_habris',
          label: bi('Back out facing the Holy, then pray briefly outside the inner chamber', 'לצאת לאחור כשפניך לקודש ולהתפלל תפילה קצרה בחוץ'),
          feedback: bi('Retrace your path with reverence. Keep the prayer short so Israel will not worry.', 'חזור בדרך כניסתך ביראה וקצר בתפילה כדי שלא להדאיג את ישראל.') };
        edits.long_prayer_inside = { citation };
        if (era === 'givon') {
          title = actionVerb = bi('Study the inner service', 'לימוד עבודת פנים');
          location = bi('Givon · The empty inner chamber', 'גבעון · קודש הקודשים הריק');
          narrative = bi('David had taken the Aron to his tent in Ir David. Here we study the law of the Ketores in Vayikra 16:12–13 and the Kohen Gadol’s departure described in Yoma 5:1.',
            'דוד העלה את הארון לאוהלו בעיר דוד. כאן לומדים את דין הקטורת בויקרא ט״ז, י״ב–י״ג ואת סדר יציאת הכהן הגדול במשנה יומא ה׳, א׳.');
          prompt = bi('How does the Kohen Gadol leave the inner chamber?', 'כיצד יוצא הכהן הגדול מקודש הקודשים?');
          edits.back_out_short_prayer = { ...edits.back_out_short_prayer, sourceId: 'givon_empty_devir' };
        }
        break;
      }
      case 'yk_crimson_wool':
        title = actorName = bi('The sign of the crimson thread', 'סימן לשון הזהורית');
        location = entrance;
        actionVerb = bi('Study the sign', 'למד על הסימן');
        narrative = bi('In Yoma 6:8 Rabbi Yishmael recalls a Second Temple sign. When the goat reached the wilderness, crimson wool at the Heichal entrance would turn white.', 'במשנה ביומא ו׳, ח׳ רבי ישמעאל מספר על סימן בימי בית שני. כשהגיע השעיר למדבר הייתה לשון זהורית שבפתח ההיכל מלבינה.');
        prompt = bi('Which verse does Rabbi Yishmael cite for this sign?', 'איזה פסוק מביא רבי ישמעאל לסימן זה?');
        edits.yeshayahu_white = { sourceId: undefined, feedback: bi('The change from scarlet to white conveys the promise of forgiveness.', 'המעבר משני ללבן מבטא את הבטחת הסליחה.') };
    }
  }

  if (playthroughId === 'oleh_regel_pesach' && !herod) {
    subtitle = bi('Bring a Korban Pesach with your group', 'הבא קרבן פסח עם חבורתך');
    completionSummary = bi(`From the ${approach.en} you brought an unblemished lamb, studied the seals and the blood service, and returned to roast the Pesach with your group.`,
      `יצאת מאזור ${approach.he}, הבאת שה תמים, למדת על החותמות ועל עבודת הדם וחזרת לצלות את הפסח עם חבורתך.`);
    switch (stepId) {
      case 'pesach_acquire':
        location = approach;
        narrative = bi('It is the fourteenth of Nissan. Your group is counting on you to inspect the flock and select its Pesach offering.', 'היום י״ד בניסן. בני החבורה סומכים עליך שתבדוק את הצאן ותבחר שה לפסח.');
        edits.lamb_valid = { sourceId: undefined };
        break;
      case 'pesach_chuldah':
        title = bi('Approaching in purity', 'כניסה בטהרה');
        location = tent ? bi('Eastern courtyard screen', 'מסך שער החצר במזרח') : bi('Entrance to Har HaBayis', 'הכניסה להר הבית');
        narrative = bi('Pause at the entrance. Prepare to join the people bringing the Pesach in purity.', 'עצור בפתח והתכונן להצטרף למביאי הפסח בטהרה.');
        edits.shortcut_left = { label: bi('Take a shortcut through the holy precinct', 'לקצר את הדרך דרך מקום הקודש'),
          feedback: bi('Respect the sanctity of the place as you approach.', 'יש לגשת ביראת כבוד למקום הקודש.') };
        if (tent) {
          prompt = bi('How should you approach the courtyard?', 'כיצד ניגשים אל החצר?');
          edits.enter_right_clean = { label: bi('Approach in purity through the eastern entrance', 'לגשת בטהרה דרך הפתח המזרחי'),
            feedback: bi('The screen marks the court entrance. Purity matters when bringing the Pesach.', 'המסך מציין את פתח החצר. יש להקפיד על טהרה בהבאת הפסח.'),
            citation: bi('Shemos 27:13–16 · Bamidbar 9:6–11', 'שמות כ״ז, י״ג–ט״ז · במדבר ט׳, ו׳–י״א'), sourceId: undefined };
        }
        break;
      case 'pesach_chosamos':
        title = actorName = bi('Nesachim seals in the Mishnah', 'חותמות הנסכים במשנה');
        actionVerb = bi('Study the seals', 'למד על החותמות');
        location = tent ? court : bi('Har HaBayis', 'הר הבית');
        narrative = bi('The Pesach itself requires no Nesachim. Compare the Temple system for offerings that require flour, oil and wine (Shekalim 5:3–4).',
          'הפסח עצמו אינו טעון נסכים. עיין בסדר הנהוג במקדש לקרבנות הטעונים סולת, שמן ויין (שקלים ה׳, ג׳–ד׳).');
        prompt = bi('How does a pilgrim obtain Nesachim in the Mishnah?', 'כיצד מקבלים נסכים לפי המשנה?');
        edits.buy_seal = { sourceId: undefined, badge: bi('Laws of Nesachim', 'דיני נסכים'),
          feedback: bi('One officer issued a seal against payment. Another exchanged it for the measured ingredients.', 'ממונה אחד מסר חותם תמורת התשלום וממונה אחר נתן כנגדו את הנסכים במידה.') };
        break;
      case 'pesach_azarah':
        title = bi('Passing the blood to the altar', 'העברת הדם למזבח');
        location = court;
        narrative = bi('Study the rows of Kohanim in Pesachim 5:5–6. A full basin passes toward the altar and an empty one comes back.', 'למד על שורות הכהנים בפסחים ה׳, ה׳–ו׳. מזרק מלא עובר לעבר המזבח ומזרק ריק חוזר.');
        edits.pointed_bottom = { badge: bi('Blood service', 'עבודת הדם') };
        break;
      case 'pesach_chaburah':
        location = era === 'mishkan' ? bi('Back in camp', 'בחזרה במחנה') : era === 'shiloh' ? bi('Within sight of Shiloh', 'בכל הרואה את שילה') : era === 'givon' ? bi('In the towns of Israel', 'בערי ישראל') : bi('Jerusalem at dusk', 'ירושלים לעת ערב');
        narrative = bi('Your group gathers at dusk. The matzah and maror are ready. How will you prepare the meat?', 'עם ערב מתכנסת החבורה. המצה והמרור מוכנים. כיצד תכינו את הבשר?');
        edits.roast_pomegranate = { sourceId: era === 'shiloh' ? 'shiloh_kodashim_kalim' : undefined, badge: bi('Pesach with the group', 'פסח בחבורה'),
          feedback: bi('Roast over fire and eat with matzah and maror. Take care to leave the bones whole.', 'צולים באש ואוכלים עם מצה ומרור. נזהרים שלא לשבור עצם.') };
    }
  }

  if (playthroughId === 'bikkurim_shavuos' && !herod) {
    subtitle = bi('Carry the first fruits to the altar', 'הבא את ראשית הפרי אל המזבח');
    completionSummary = bi(`You brought first fruits from the Seven Species via the ${approach.en}, carried the basket yourself and waved it with the Kohen.`,
      `הבאת ביכורים משבעת המינים דרך ${approach.he}, נשאת בעצמך את הטנא והנפת אותו עם הכהן.`);
    switch (stepId) {
      case 'bikkurim_species':
        location = approach;
        narrative = bi('In your orchard you tied a reed around the first ripe fig and declared it Bikkurim. Now fill the basket for the journey.', 'במטע כרכת גמי סביב התאנה הראשונה שביכרה ואמרת ״הרי אלו ביכורים״. כעת מלא את הטנא לקראת הדרך.');
        edits.seven_species = { sourceId: undefined };
        break;
      case 'bikkurim_procession':
        title = bi('Welcoming the procession', 'קבלת פני מביאי הביכורים');
        location = approach;
        actorName = bi('Artisan beside the procession', 'בעל מלאכה לצד השיירה');
        narrative = bi('Your companions approach together with their baskets. Bikkurim 3:3 describes the welcome given to such pilgrims.', 'חבריך מתקרבים יחד וטנאיהם בידיהם. המשנה בביכורים ג׳, ג׳ מספרת כיצד קיבלו את פניהם.');
        prompt = bi('How do the artisans greet the pilgrims in the Mishnah?', 'כיצד מקבלים בעלי המלאכה את פני העולים לפי המשנה?');
        edits.artisans_rise = { badge: bi('Honoring the pilgrims', 'כבוד העולים'), sourceId: undefined };
        edits.remain_seated = { feedback: bi('They rise from their work in honor of those bringing Bikkurim.', 'הם קמים ממלאכתם לכבוד מביאי הביכורים.') };
        break;
      case 'bikkurim_shoulder':
        location = court;
        actorName = bi('Courtyard entrance', 'פתח החצר');
        actionVerb = bi('Lift the basket', 'הרם את הטנא');
        narrative = bi('The entrance is near. Your basket is heavy with the first fruits of your land.', 'הפתח קרוב. הטנא כבד מראשית פרי אדמתך.');
        prompt = bi('Who carries the basket into the courtyard?', 'מי נושא את הטנא אל החצר?');
        edits.own_shoulder = { label: bi('Carry it on your own shoulder', 'לשאת אותו על כתפך'), sourceId: undefined,
          badge: bi('Basket on your shoulder', 'טנא על הכתף'), feedback: bi('The pilgrim personally carries the basket in, even a king.', 'מביא הביכורים נושא בעצמו את הטנא, אפילו הוא מלך.') };
        edits.hand_to_servant = { feedback: bi('Honor the mitzvah by carrying the basket yourself.', 'כבד את המצווה ונשא את הטנא בעצמך.') };
        break;
      case 'bikkurim_tenufah':
        edits.place_beside_altar = { label: bi('Set it beside the altar and bow before Hashem', 'להניחו ליד המזבח ולהשתחוות לפני ה׳'),
          feedback: bi('After the declaration, place the basket beside the altar and bow.', 'לאחר הקריאה הנח את הטנא לצד המזבח והשתחווה.') };
        edits.leave_immediately = { feedback: bi('The fruits are a gift to the Kohanim.', 'הביכורים הם מתנה לכהנים.') };
    }
  }

  if (playthroughId === 'sukkos_simchas_beis_hashoevah' && !herod) {
    journeyTitle = bi('Sukkos · Water drawing and song', 'סוכות · שאיבת המים ושירה');
    const steps = second || (!first && shittah.ezrasNashim === 'included');
    subtitle = bi('From the Shiloach to the joy of the festival', 'מן השילוח לשמחת החג');
    completionSummary = bi('You followed the water from the Shiloach to the altar and joined the joy of Sukkos in song.', 'ליווית את המים מן השילוח למזבח והצטרפת בשירה לשמחת הסוכות.');
    if (stepId === 'sukkos_water_gate') {
      title = bi('Bringing the water in joy', 'הבאת המים בשמחה');
      location = court;
      actorName = bi('Water carriers', 'נושאי המים');
      actionVerb = bi('Follow the flask', 'לווה את הצלוחית');
      narrative = bi('The golden flask comes up from the Shiloach. Recall the verse about drawing water with joy.', 'צלוחית הזהב עולה מן השילוח. היזכר בפסוק על שאיבת מים בששון.');
      edits.ushavtem_mayim = { badge: bi('Drawing water in joy', 'שאיבת מים בששון') };
    } else if (stepId === 'sukkos_nisuch') {
      narrative = bi('Follow the Kohen to the southwest corner in the account of Sukkah 4:9. The western bowl receives water and the eastern one wine.', 'עקוב אחר הכהן בקרן הדרומית מערבית לפי המשנה בסוכה ד׳, ט׳. לספל המערבי מנסכים מים ולמזרחי יין.');
      edits.hagbah_yadecha = { feedback: bi('The raised hand lets the people see the water poured into the bowl.', 'כשהיד מורמת העם רואה את ניסוך המים לספל.') };
    } else if (stepId === 'sukkos_torchlight') {
      title = bi('Music and the joy of Sukkos', 'שירה ושמחת הסוכות');
      location = first ? bi('Levite platform east of the altar', 'דוכן הלוויים ממזרח למזבח')
        : steps ? bi('Ezras Nashim · fifteen steps', 'עזרת נשים · חמש עשרה מעלות') : bi('Outer court', 'החצר החיצונה');
      actorName = bi('Leviim in song', 'הלוויים בשירה');
      actionVerb = bi('Listen to the music', 'האזן לנגינה');
      narrative = first ? bi('At the dedication of Shlomo’s House the Leviim stood east of the altar. Cymbals, harps, lyres and trumpets sounded as one (Divrei HaYamim II 5:12–13).', 'בחנוכת בית שלמה עמדו הלוויים ממזרח למזבח. המצלתיים, הנבלים, הכינורות והחצוצרות השמיעו קול אחד (דברי הימים ב׳ ה׳, י״ב–י״ג).')
        : bi('Hear the music of the festival. The Mishnah recalls the extraordinary joy of Simchas Beis HaShoevah.', 'הקשב לנגינת החג. המשנה מספרת על השמחה המיוחדת של שמחת בית השואבה.');
      edits.never_saw_joy = { sourceId: steps ? 'sheni_ezras_nashim' : undefined,
        feedback: bi('The Sages describe the celebration as a measure of true joy.', 'חכמים תיארו שמחה זו כאמת מידה לשמחה אמיתית.') };
    }
  }

  if (playthroughId === 'levi_duchan_watch') {
    // The Mishnah places the vaults below Ezras Yisrael, opening into Ezras Nashim, so only the Second Temple (and a Third Temple that builds it) can say so.
    const nashim = second || (!tent && !first && shittah.ezrasNashim === 'included');
    const stand = bi('Levite stand east of the altar', 'דוכן הלוויים ממזרח למזבח');
    switch (stepId) {
      case 'levi_night_watch':
        if (tent) {
          title = bi('Night watch around the Sanctuary', 'משמר הלילה סביב המקדש');
          location = era === 'mishkan' || era === 'givon' ? bi('Levite camp around the Ohel Moed', 'מחנה הלוויים סביב אוהל מועד') : bi('Levite watch around the House at Shiloh', 'משמר הלוויים סביב בית ה׳ בשילה');
          narrative = bi('At night the Levi’im camp around the Sanctuary and guard it so that no stranger comes near. The Mishnah tells that in the Temple an officer walks from watch to watch, and this scene shows it. Now he reaches you.',
            'בלילה חונים הלוויים סביב המקדש ושומרים עליו שלא יקרב זר. המשנה מספרת שבמקדש עובר ממונה ממשמר למשמר, והמעמד מציג זאת. וכעת הוא מגיע אליך.');
          prompt = bi('The officer reaches your post. What do you do?', 'הממונה מגיע אל משמרתך. מה תעשה?');
          edits.stand_shalom = { sourceId: undefined, citation: bi('Bamidbar 1:53 · Middos 1:2', 'במדבר א׳, נ״ג · משנה מידות א׳, ב׳') };
        } else if (!first) {
          actorName = bi('Ish Har HaBayis', 'איש הר הבית');
        }
        break;
      case 'levi_instrument_vaults':
        if (tent) {
          location = bi('Levite quarters beside the Sanctuary', 'מקום הלוויים לצד המקדש');
          narrative = bi('The Levi’im keep their instruments in their quarters beside the Sanctuary. Before the service each Levi takes the kinnor, the nevel or the cymbals that match his place in the choir.',
            'הלוויים שומרים את כלי השיר במקומם לצד המקדש. לפני העבודה נוטל כל לוי כינור, נבל או מצלתיים לפי מקומו במקהלה.');
          prompt = bi('In the Mishnah, what is the smallest number of Levi’im who sing together?', 'לפי המשנה, מהו המספר הקטן ביותר של לוויים השרים יחד?');
          edits.twelve = { sourceId: 'musical_instruments', citation: bi('Arachin 2:6', 'משנה ערכין ב׳, ו׳'),
            feedback: bi('Right. The Mishnah sets the least number at twelve Levi’im, with at least two nevalim, nine kinnoros and one cymbal. The Torah does not give the number for the Tent, so this is shown for teaching.',
              'נכון. המשנה קובעת שהמספר הקטן ביותר הוא שנים עשר לוויים, ועמהם לפחות שני נבלים, תשעה כינורות וצלצל אחד. התורה אינה מפרטת את המספר למשכן, ולכן המעמד מוצג לשם לימוד.') };
        } else if (first) {
          location = bi('Levite chambers beside the courts', 'לשכות הלוויים לצד החצרות');
          narrative = bi('Shlomo made kinnoros and nevalim for the singers. Before the morning service the Levi’im take their instruments from the chambers beside the courts. Each Levi takes the kinnor, the nevel or the cymbals that match his place in the choir.',
            'שלמה עשה כינורות ונבלים לשרים. לפני עבודת הבוקר נוטלים הלוויים את כלי השיר מן הלשכות שלצד החצרות. כל לוי נוטל כינור, נבל או מצלתיים לפי מקומו במקהלה.');
          edits.twelve = { sourceId: 'musical_instruments' };
        } else if (!nashim) {
          location = bi('Vaults beneath the inner courts', 'לשכות מתחת לעזרות הפנימיות');
          narrative = bi('Before the morning service the Levi’im take their instruments from the chambers beneath the inner courts. Each Levi takes the kinnor, the nevel or the cymbals that match his place in the choir.',
            'לפני עבודת הבוקר נוטלים הלוויים את כלי השיר מן הלשכות שתחת העזרות הפנימיות. כל לוי נוטל כינור, נבל או מצלתיים לפי מקומו במקהלה.');
        } else if (second) {
          edits.twelve = { sourceId: 'sheni_levite_vaults' };
        }
        break;
      case 'levi_segan_sudar':
        if (tent || first) {
          // Ben Arza and the Segan are the Mishnah's record of the Second Temple.
          title = bi('The officer’s cloths and the cymbal', 'סודרי הממונה והצלצל');
          location = stand;
          narrative = bi('Today is Monday. The Tamid lamb is on the altar and the Kohen stands at the corner with the wine. You wait among the Levi’im at the stand. The officer lifts the cloths, the cymbal sounds and the song begins.',
            'היום יום שני. כבש התמיד על המזבח והכהן עומד בקרן עם היין. אתה ממתין בין הלוויים בדוכן. הממונה מניף בסודרים, הצלצל מצלצל והשיר מתחיל.');
          actorName = bi('The officer with the cloths', 'הממונה והסודרים');
          edits.sing_early = { feedback: bi('No. The song waits for the signal. The officer lifts the cloths, the cymbal sounds, and only then do the Levi’im sing.',
            'לא. השיר ממתין לאות. הממונה מניף בסודרים, הצלצל מצלצל ורק אז שרים הלוויים.') };
        }
        if (tent) {
          edits.wait_cymbal = { sourceId: undefined, citation: bi('Bamidbar 18:3 · Tamid 7:3', 'במדבר י״ח, ג׳ · משנה תמיד ז׳, ג׳'),
            label: bi('Stay at the stand, never go in to the altar, and begin only at the sound of the cymbal', 'לעמוד בדוכן, לא להיכנס אל המזבח, ולהתחיל רק בקול הצלצל'),
            feedback: bi('Right. The Levi stands at his place and does not come near the vessels of the Sanctuary and the altar. The song begins at the cymbal, as the wine is poured on the altar.',
              'נכון. הלוי עומד במקומו ואינו קרב אל כלי הקודש ואל המזבח. השיר מתחיל בקול הצלצל, בשעה שמנסכים את היין על המזבח.') };
          edits.step_to_altar = { citation: bi('Bamidbar 18:3', 'במדבר י״ח, ג׳'),
            feedback: bi('No. The Torah says that the Levi’im shall not come near the vessels of the Sanctuary and the altar. A Levi serves from his place.',
              'לא. התורה אומרת שהלוויים לא יקרבו אל כלי הקודש ואל המזבח. הלוי עובד ממקומו.') };
          edits.sing_early = { ...edits.sing_early, citation: bi('Tamid 7:3', 'משנה תמיד ז׳, ג׳') };
        }
        break;
      case 'levi_shir_shel_yom':
        if (tent || first) location = stand;
        break;
    }
  }

  if (playthroughId === 'shabbos_watch_lechem') {
    switch (stepId) {
      case 'shab_blessing':
        location = bi(`${court.en}, Shabbos morning`, `${court.he}, בבוקר שבת`);
        break;
      case 'shab_swap':
        if (tent) {
          location = era === 'mishkan' || era === 'givon' ? bi('Inside the Tent, before the Shulchan', 'בתוך האוהל, לפני השולחן') : bi('Inside the House at Shiloh, before the Shulchan', 'בתוך בית ה׳ בשילה, לפני השולחן');
          narrative = bi('Eight Kohanim go in: four to take off the old loaves and four to set down the new. The Shulchan must never stand bare, so the old loaves are lifted as the new are put down.',
            'שמונה כהנים נכנסים: ארבעה נוטלים את הלחם הישן וארבעה מניחים את החדש. השולחן אינו נשאר ריק לרגע, ולכן מסלקים את הישן בשעה שמסדרים את החדש.');
        }
        break;
      case 'shab_bazichim':
        if (tent) {
          title = bi('Frankincense on the altar and the old loaves', 'לבונה על המזבח והחלות הישנות');
          location = bi('Sanctuary courtyard and altar', 'חצר המשכן והמזבח');
          actorName = bi('Kohanim with the old loaves', 'הכהנים עם הלחם הישן');
          narrative = bi('The old loaves come out with the two bowls of frankincense. The loaves are laid on a pure table at the entrance and the frankincense is burned on the altar. Only then may the bread be eaten.',
            'הלחם הישן יוצא עם שני בזיכי הלבונה. מניחים את הלחם על שולחן טהור בפתח ומקטירים את הלבונה על המזבח. רק אחר כך מותר לאכול את הלחם.');
          edits.golden_table = { sourceId: undefined, citation: bi('Vayikra 24:7–9', 'ויקרא כ״ד, ז׳–ט׳'),
            label: bi('On a pure table, and then burn the frankincense on the altar', 'על שולחן טהור, ואחר כך להקטיר את הלבונה על המזבח'),
            feedback: bi('Right. The old loaves are laid on a pure table, the frankincense is burned on the altar, and then the bread is eaten. The golden and marble tables of the Mishnah belong to the Second Temple.',
              'נכון. מניחים את הלחם הישן על שולחן טהור, מקטירים את הלבונה על המזבח ואחר כך אוכלים את הלחם. שולחן הזהב ושולחן השיש שבמשנה הם של בית שני.') };
          edits.on_floor = { citation: bi('Vayikra 24:7–9', 'ויקרא כ״ד, ז׳–ט׳'),
            feedback: bi('No. The holy bread is not set on the floor. The old loaves are laid on a pure table and are eaten only after the frankincense is burned.',
              'לא. לחם הקודש אינו מונח על הרצפה. את הישנות מניחים על שולחן טהור, ואוכלים אותן רק אחר הקטרת הלבונה.') };
          edits.marble_table = { citation: bi('Vayikra 24:7–9 · Menachos 11:7', 'ויקרא כ״ד, ז׳–ט׳ · משנה מנחות י״א, ז׳'),
            label: bi('Eat the loaves at once, before the frankincense is burned', 'לאכול את הלחם מיד, לפני שמקטירים את הלבונה'),
            feedback: bi('No. The frankincense is burned first, and only then is the bread eaten.', 'לא. תחילה מקטירים את הלבונה, ורק אחר כך אוכלים את הלחם.') };
        }
        break;
      case 'shab_share':
        if (tent) {
          location = court;
          narrative = bi('After the frankincense is burned the loaves are for Aharon and his sons, and they eat them in a holy place. How the twelve loaves were shared between the watches here is not told.',
            'אחרי הקטרת הלבונה הלחם לאהרן ולבניו, והם אוכלים אותו במקום קדוש. כיצד חולקו שתים עשרה החלות בין המשמרות כאן לא נאמר.');
          edits.six_and_six = { citation: bi('Vayikra 24:9 · Sukkah 5:8', 'ויקרא כ״ד, ט׳ · משנה סוכה ה׳, ח׳'),
            feedback: bi('Right, as the Mishnah records it for the Temple: by the first view each watch takes six loaves, and Rabbi Yehudah says seven and five. The Torah gives the bread to Aharon and his sons.',
              'נכון, כפי שהמשנה מוסרת על המקדש: לפי הדעה הראשונה כל משמר נוטל שש חלות, ורבי יהודה אומר שבע וחמש. התורה נותנת את הלחם לאהרן ולבניו.') };
        }
        break;
    }
  }

  if (playthroughId === 'parah_adumah_kohen') {
    const front = era === 'mishkan' || era === 'givon' ? bi('the Ohel Moed', 'אוהל מועד') : bi('the House at Shiloh', 'בית ה׳ בשילה');
    // Elazar served in the wilderness. No source tells of a heifer at Shiloh, so there the scene is shown for teaching.
    const sinai = era === 'mishkan';
    const subjEn = sinai ? 'Elazar the Kohen' : 'The Kohen';
    const subjHe = sinai ? 'אלעזר הכהן' : 'הכהן';
    const objEn = sinai ? 'Elazar' : 'the Kohen';
    const objHe = sinai ? 'אלעזר' : 'הכהן';
    const study = era === 'givon'
      ? bi('This illustrates the Torah’s wilderness account. The scene at Givon is for study. ', 'התורה מתארת את המעשה במדבר. המעמד בגבעון מוצג לשם לימוד. ')
      : era === 'shiloh'
      ? bi('Shown for teaching: no source tells of a red heifer burned at Shiloh, and the Torah describes it in the wilderness. ', 'לשם לימוד: אין מקור המספר על פרה אדומה שנשרפה בשילה, והתורה מתארת אותה במדבר. ')
      : bi('', '');
    if (tent) {
      subtitle = bi('Prepare in purity, lead the red heifer out of the camp, sprinkle seven times toward the Sanctuary and set the ashes aside',
        'הכנה בטהרה, הוצאת הפרה האדומה אל מחוץ למחנה, שבע הזאות כנגד המקדש והנחת האפר');
      completionSummary = bi(`You kept yourself pure, led the red heifer out of the camp, sprinkled from her blood seven times toward the front of ${front.en}, cast cedar, hyssop and crimson wool into the fire, and set the ashes aside for the purification of Israel.`,
        `שמרת על טהרתך, הוצאת את הפרה האדומה אל מחוץ למחנה, הזית מדמה שבע פעמים אל נכח פני ${front.he}, השלכת ארז, אזוב ושני תולעת אל השריפה, והנחת את האפר לטהרת ישראל.`);
    }
    switch (stepId) {
      case 'parah_beis_haeven':
        if (tent) {
          title = bi('Apart and pure for the service', 'פרוש וטהור לעבודה');
          actorName = bi('Kohanim of the camp', 'כהני המחנה');
          location = bi('Apart, within the camp', 'פרוש, בתוך המחנה');
          narrative = bi(`${study.en}${subjEn} is chosen to bring the red heifer. He keeps himself pure for the service. After the burning he must wash his clothes and bathe in water, and he is unclean until evening.`,
            `${study.he}${subjHe} נבחר להביא את הפרה האדומה. הוא שומר על טהרתו לקראת העבודה. אחר השריפה עליו לכבס את בגדיו ולרחוץ במים, והוא טמא עד הערב.`);
          prompt = bi('What does the Torah say of the Kohen who serves with the heifer?', 'מה אומרת התורה על הכהן העובד בפרה?');
          const cite = bi('Bamidbar 19:7–8', 'במדבר י״ט, ז׳–ח׳');
          edits.tevul_yom = { sourceId: undefined, citation: cite,
            label: bi('He serves in purity, and after the burning he washes his clothes and bathes in water', 'הוא עובד בטהרה, ואחר השריפה הוא מכבס את בגדיו ורוחץ במים'),
            feedback: bi('Right. The Kohen who burns the heifer washes his clothes and bathes his flesh in water, and he is unclean until evening. The seven days apart and the tevul yom are the Mishnah’s order for the Second Temple.',
              'נכון. הכהן השורף את הפרה מכבס את בגדיו ורוחץ את בשרו במים, והוא טמא עד הערב. שבעת ימי ההפרשה וטבול היום הם סדר המשנה לבית שני.') };
          edits.wait_nightfall = { citation: cite,
            label: bi('He may serve only after nightfall', 'הוא רשאי לעבוד רק אחר שקיעת החמה'),
            feedback: bi('No. The verse speaks of washing and bathing after the burning, and of uncleanness until evening.', 'לא. הפסוק מדבר על כיבוס ורחיצה אחר השריפה ועל טומאה עד הערב.') };
          edits.skip_immersion = { citation: cite,
            label: bi('He needs no care, because the work is outside the camp', 'אין צורך בזהירות, כי העבודה מחוץ למחנה'),
            feedback: bi('No. The Kohen keeps purity for the sake of the heifer and washes after the work.', 'לא. הכהן שומר על טהרה לשם הפרה ורוחץ אחר העבודה.') };
        }
        break;
      case 'parah_causeway':
        if (tent) {
          title = bi('Out of the camp', 'אל מחוץ למחנה');
          location = bi('East of the camp', 'ממזרח למחנה');
          narrative = bi('You lead the red heifer, which has never borne a yoke, out of the camp. There is no causeway here. The Torah says only to take her outside the camp to a clean place.',
            'אתה מוביל את הפרה האדומה, שלא עלה עליה עול, אל מחוץ למחנה. אין כאן כבש. התורה אומרת רק להוציא אותה אל מחוץ למחנה אל מקום טהור.');
          prompt = bi('Where is the red heifer led?', 'לאן מוליכים את הפרה האדומה?');
          const cite = bi('Bamidbar 19:3, 19:9', 'במדבר י״ט, ג׳, ט׳');
          edits.arches_hidden_grave = { sourceId: undefined, citation: cite,
            label: bi('Out of the camp, to a clean place', 'אל מחוץ למחנה, אל מקום טהור'),
            feedback: bi(`Right. ${subjEn} takes the heifer outside the camp, and she is burned before his eyes.`, `נכון. ${subjHe} מוציא את הפרה אל מחוץ למחנה והיא נשרפת לעיניו.`) };
          edits.flood_road = { citation: cite,
            label: bi('Into the courtyard of the Sanctuary', 'אל חצר המקדש'),
            feedback: bi('No. The red heifer is not slaughtered in the courtyard. She is taken out of the camp.', 'לא. את הפרה האדומה אין שוחטים בחצר המקדש. מוציאים אותה אל מחוץ למחנה.') };
          edits.wide_road = { citation: cite,
            label: bi('Across a bridge on arches', 'על גשר בנוי קשתות'),
            feedback: bi('No. There is no bridge here. The Torah says only to take her outside the camp.', 'לא. אין כאן גשר. התורה אומרת רק להוציא אותה אל מחוץ למחנה.') };
        }
        break;
      case 'parah_sightline':
        if (tent) {
          title = bi(`Seven sprinklings toward ${front.en}`, `שבע הזאות אל נכח פני ${front.he}`);
          location = bi('East of the camp, facing the Sanctuary', 'ממזרח למחנה, מול המקדש');
          narrative = bi(`Outside the camp the heifer is slaughtered before ${objEn}. He dips his finger in the blood and sprinkles from it seven times toward the front of ${front.en}.`,
            `מחוץ למחנה שוחטים את הפרה לפני ${objHe}. הוא טובל את אצבעו בדם ומזה ממנו שבע פעמים אל נכח פני ${front.he}.`);
          edits.face_heichal = { sourceId: undefined, label: bi(`Toward the front of ${front.en}`, `אל נכח פני ${front.he}`) };
          edits.face_olives = { label: bi('Away from the Sanctuary, toward the camp', 'בגבו למקדש, אל המחנה') };
        }
        break;
      case 'parah_ashes':
        if (tent) {
          location = bi('The pyre outside the camp', 'המדורה מחוץ למחנה');
          narrative = bi(`The heifer burns whole before ${objEn}. He takes cedar wood, hyssop and crimson wool and casts them into the fire. When the burning is complete a pure man gathers the ashes.`,
            `הפרה נשרפת כולה לפני ${objHe}. הוא נוטל עץ ארז, אזוב ושני תולעת ומשליך אל תוך השריפה. כשהשריפה נגמרת איש טהור אוסף את האפר.`);
          prompt = bi('What is done with the ashes?', 'מה עושים באפר?');
          edits.one_jar = { citation: bi('Bamidbar 19:9', 'במדבר י״ט, ט׳'),
            label: bi('All of it in one jar, laid inside the Sanctuary', 'הכול בכד אחד, מונח בתוך המקדש'),
            feedback: bi('No. The ashes are laid outside the camp in a clean place. They are not stored inside the Sanctuary.', 'לא. את האפר מניחים מחוץ למחנה במקום טהור, ואין מאחסנים אותו בתוך המקדש.') };
          edits.scatter_kidron = { label: bi('Scatter it in a stream so that nothing remains', 'לפזר אותו במים זורמים כדי שלא יישאר דבר') };
          edits.three_portions = { sourceId: undefined, citation: bi('Bamidbar 19:6, 19:9', 'במדבר י״ט, ו׳, ט׳'),
            label: bi('Gathered by a pure man and laid outside the camp in a clean place', 'נאסף בידי איש טהור ומונח מחוץ למחנה במקום טהור'),
            feedback: bi('Right. A pure man gathers the ashes and lays them outside the camp in a clean place, to be kept for the water of purification.',
              'נכון. איש טהור אוסף את האפר ומניחו מחוץ למחנה במקום טהור, והוא נשמר למי נדה.') };
        }
        break;
    }
  }

  const choices = base.choices.map(c => edits[c.id] ? { ...c, ...edits[c.id] } : c);
  const note = getEraStepContext(playthroughId, index, era);
  const step = { ...base, title, location, narrative, prompt, choices, note, summary: note ?? narrative };
  const greeting = narrative === base.narrative ? meta.greeting : narrative;
  const topics = getStationConversation(meta.actorKind, era, { specId: playthroughId, stepIdx: index });
  const interaction = { ...meta, actorName, actionVerb, greeting, prompt, options: choices, topics };
  return { step, interaction, title: journeyTitle, subtitle, completion: { title: spec.completionTitle, summary: completionSummary } };
}
