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
  | 'sukkos_simchas_beis_hashoevah';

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
        camera: { pos: [-176, -78 + PILGRIM_EYE, 612], target: [-82, -10, 495], fov: 60 },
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
            citation: { en: 'Bechoros 6:1 · Arachin 2:5', he: 'משנה בכורות ו׳, א׳ · ערכין ב׳, ה׳' },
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
        camera: { pos: [-102, -62 + PILGRIM_EYE, 524], target: [-99, -24, 488], fov: 62 },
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
          en: 'Golden dusk settles across Jerusalem as thousands of pilgrims exit with their flayed Pesach lambs slung cleanly over their shoulders, heading to rooftop ovens across the Upper and Lower City to eat the Pesach with Matzah and Maror.',
          he: 'דמדומי ערב זהובים יורדים על ירושלים. רבבות עולי רגל יוצאים עם קרבנות הפסח על כתפיהם אל תנורי הצלייה שבעיר העליונה והתחתונה לסעוד את הפסח על מצות ומרורים.',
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
              en: 'Yes! In the Mikdash the Kohanim lift their hands above their heads, pronounce the Name as written, and the nation responds "Baruch Shem Kevod Malchuso LeOlam VaEd!"',
              he: 'נכון! במקדש אומרים את השם ככתבו, מברכים כברכה אחת ונושאים ידיהם על גבי ראשיהם, והעם עונים ״ברוך שם כבוד מלכותו לעולם ועד״.',
            },
            citation: { en: 'Tamid 7:2 · Sotah 7:6', he: 'משנה תמיד ז׳, ב׳ · סוטה ז׳, ו׳' },
            sourceId: 'duchan',
            badge: { en: 'Birkas Kohanim', he: 'ברכת כהנים במקדש' },
          },
          {
            id: 'three_blessings_amen',
            label: { en: 'Split into three separate verses with Amen after each, hands at shoulder height', he: 'כשלוש ברכות נפרדות עם עניית אמן והידיים כנגד הכתפיים' },
            correct: false,
            feedback: {
              en: 'That is the practice outside the Temple (b’medinah)! Inside the Beis HaMikdash, it is one unbroken blessing with the explicit Name and hands lifted above the head.',
              he: 'זוהי הלכת ברכת כהנים במדינה (בגבולין)! במקדש מברכים אותה כברכה אחת, בשם המפורש, וידיהם על גבי ראשיהם.',
            },
            citation: { en: 'Sotah 7:6', he: 'משנה סוטה ז׳, ו׳' },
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
              en: 'Correct! Bikkurim are brought exclusively from the Seven Species — layered in the basket with barley below, wheat, olives, dates, pomegranates, and grapes crowning the top.',
              he: 'נכון! אין מביאין ביכורים אלא משבעת המינים בלבד, מסודרים בשכבות וענבים ותאנים מעטרים את ראש הטנא.',
            },
            citation: { en: 'Bikkurim 1:3 · Devarim 8:8', he: 'משנה ביכורים א׳, ג׳ · דברים ח׳, ח׳' },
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
        camera: { pos: [-165, -72 + PILGRIM_EYE, 570], target: [-85, -18, 495], fov: 60 },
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
          en: 'You step onto Har HaBayis itself, and the monumental 100-amah marble sanctuary rises ahead. The flute continues playing right up to the Azarah gate.',
          he: 'אתה עולה אל רחבת הר הבית, והיכל השיש בן מאה האמה מתנשא מולך. החליל ממשיך לנגן עד פתח העזרה.',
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
              en: 'Atonement sealed! Emerging radiant like the morning star in Bigdei Zahav, you escort the rejoicing nation home for the Yom Tov feast of Yom Kippur night!',
              he: 'כפרה שלמה! הכהן הגדול יוצא בשלום בבגדי זהב ויום טוב הוא עושה לאוהביו בצאתו בשלום מן הקודש.',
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
    roleBadge: { en: 'Sukkos Joy', he: 'שמחת החג' },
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
        // World-amos overview of the 1-to-1 open-air Shiloach Pool ([-138, -72, 792] m -> [-85, -88, 841] m).
        camera: { pos: [-288, -150, 1650], target: [-177, -184, 1753], fov: 58 },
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
          en: 'Night falls — yet every courtyard in Jerusalem glows as bright as noon from four 50-amah golden lampstands burning in the Ezras Nashim! Chasidim juggle eight flaming torches as countless Levitical instruments resound from the 15 steps.',
          he: 'הלילה יורד — ואין חצר בירושלים שאינה מאירה מאור ארבע מנורות הזהב שגובהן חמישים אמה בעזרת הנשים! חסידים ואנשי מעשה מרקדים בשמונה אבוקות אש ולוויים מנגנים על חמש עשרה המעלות.',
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
  const tent = era === 'mishkan' || era === 'shiloh';
  const first = era === 'bayis_rishon';
  const herod = era === 'bayis_sheni';
  const second = herod || era === 'bayis_sheni_ezra';
  const entrance = era === 'mishkan' ? bi('Entrance of the Ohel Moed', 'פתח אוהל מועד')
    : era === 'shiloh' ? bi('Entrance of the House at Shiloh', 'פתח בית ה׳ בשילה')
    : bi('Entrance of the Heichal', 'פתח ההיכל');
  const court = tent ? bi('Sanctuary courtyard', 'חצר המשכן') : bi('Azarah', 'העזרה');
  const approach = era === 'mishkan' ? bi('Israelite camp at Sinai', 'מחנה ישראל בסיני')
    : era === 'shiloh' ? bi('Hills of Ephraim near Shiloh', 'הרי אפרים סמוך לשילה')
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
        location = era === 'mishkan' ? bi('Back in camp', 'בחזרה במחנה') : era === 'shiloh' ? bi('Within sight of Shiloh', 'בכל הרואה את שילה') : bi('Jerusalem at dusk', 'ירושלים לעת ערב');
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

  const choices = base.choices.map(c => edits[c.id] ? { ...c, ...edits[c.id] } : c);
  const note = getEraStepContext(playthroughId, index, era);
  const step = { ...base, title, location, narrative, prompt, choices, note, summary: note ?? narrative };
  const greeting = narrative === base.narrative ? meta.greeting : narrative;
  const topics = getStationConversation(meta.actorKind, era);
  const interaction = { ...meta, actorName, actionVerb, greeting, prompt, options: choices, topics };
  return { step, interaction, title: journeyTitle, subtitle, completion: { title: spec.completionTitle, summary: completionSummary } };
}
