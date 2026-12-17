/**
 * Curated "Awe & Scale" moments and Pilgrim's Ascent eye-level camera glides,
 * designed to convey the colossal human-scale grandeur of the Beis HaMikdash.
 *
 * Every coordinate is in amos (+X east, -Z north, +Y up, 1 amah = 0.48 m).
 * Every `he` string is 100% pure Hebrew (zero Latin letters).
 */
import type { Vec3 } from './dimensions';
import type { TempleEraId } from './eras';
import type { TimeOfDay } from '../engine/scene';
import type { GuideId } from '../ui/hud';

export type AweMomentId =
  | 'pilgrims_ascent'
  | 'third_on_existing_platform'
  | 'kotel_to_sanctuary'
  | 'southern_wall_scale'
  | 'ulam_doorway_awe'
  | 'sunrise_shushan'
  | 'yom_kippur_prostration'
  | 'simchas_torchlight';

export type PlaythroughMenuId =
  | 'oleh_regel_pesach'
  | 'kohen_morning_payis'
  | 'bikkurim_shavuos'
  | 'yom_kippur_kohen_gadol'
  | 'sukkos_simchas_beis_hashoevah';

export interface PlaythroughMenuItem {
  readonly id: PlaythroughMenuId;
  readonly en: { readonly title: string; readonly subtitle: string; readonly badge: string };
  readonly he: { readonly title: string; readonly subtitle: string; readonly badge: string };
}

/** Lightweight menu cards for the Tour drawer; full step data & interactive UI lazy-load on first click. */
export const PLAYTHROUGH_MENU: readonly PlaythroughMenuItem[] = [
  {
    id: 'oleh_regel_pesach',
    en: {
      title: 'Oleh Regel on Erev Pesach',
      subtitle: 'Acquire your Korban Pesach, ascend the Chuldah Steps, buy Nesachim seals & stand in the Azarah',
      badge: '5 Steps · Pilgrim',
    },
    he: {
      title: 'עולה רגל בערב פסח',
      subtitle: 'בחירת קרבן פסח תמים, עלייה במעלות חולדה, רכישת חותמות נסכים והקרבה בעזרה',
      badge: '5 שלבים · עולה רגל',
    },
  },
  {
    id: 'kohen_morning_payis',
    en: {
      title: 'Kohen on Watch: The Morning Payis',
      subtitle: 'Wash at the Kiyor, win the Payis lottery, clear Terumas HaDeshen & offer Ketores in the Heichal',
      badge: '5 Steps · Kohen',
    },
    he: {
      title: 'כהן במשמר — הפיס השחרי',
      subtitle: 'קידוש ידיים ורגליים בכיור, זכייה בפיס, תרומת הדשן והקטרת הקטורת בהיכל הזהב',
      badge: '5 שלבים · כהן',
    },
  },
  {
    id: 'bikkurim_shavuos',
    en: {
      title: 'Bringing Bikkurim on Shavuos',
      subtitle: 'Select the Seven Species, march behind the gilded ox & recite Arami Oved Avi at the Mizbeach',
      badge: '4 Steps · Bikkurim',
    },
    he: {
      title: 'עליית הביכורים בשבועות',
      subtitle: 'בחירת שבעת המינים, תהלוכת השור והחליל, נשיאת הטנא על הכתף ומקרא ביכורים',
      badge: '4 שלבים · ביכורים',
    },
  },
  {
    id: 'yom_kippur_kohen_gadol',
    en: {
      title: 'Yom Kippur: In the Kohen Gadol’s Footsteps',
      subtitle: 'Draw the golden Goralos, vest in Bigdei Lavan, enter the Kodesh HaKodashim & see the crimson wool',
      badge: '4 Steps · Kohen Gadol',
    },
    he: {
      title: 'יום הכיפורים — בעקבות הכהן הגדול',
      subtitle: 'הטלת הגורלות, לבישת בגדי לבן, הכניסה לקודש הקודשים ולשון של זהורית המלבינה',
      badge: '4 שלבים · כהן גדול',
    },
  },
  {
    id: 'sukkos_simchas_beis_hashoevah',
    en: {
      title: 'Sukkos: Water Drawing & Torch Dance',
      subtitle: 'Fill the golden flask at Shiloach, enter Sha’ar HaMayim to trumpets & join the 50-amah lamps',
      badge: '4 Steps · Sukkos',
    },
    he: {
      title: 'סוכות — שמחת בית השואבה וניסוך המים',
      subtitle: 'שאיבה בצלוחית הזהב מהשילוח, כניסה בשער המים לתרועת חצוצרות וריקוד האבוקות בלילה',
      badge: '4 שלבים · שמחת החג',
    },
  },
];

export const STORY_GROUPS = [
  { id: 'mishkan_shiloh', en: 'Mishkan & Shiloh', he: 'המשכן ושילה' },
  { id: 'bayis_rishon', en: 'First Temple', he: 'בית ראשון' },
  { id: 'bayis_sheni_ezra', en: 'Ezra', he: 'ימי עזרא' },
  { id: 'bayis_sheni', en: 'Herodian', he: 'ימי הורדוס' },
  { id: 'third_temple', en: 'Third Temple', he: 'בית שלישי' },
] as const;
export type StoryGroupId = typeof STORY_GROUPS[number]['id'];

export type StoryId =
  | 'mishkan_eighth_day'
  | 'mishkan_nesiim'
  | 'chanah_shiloh'
  | 'david_aravnah'
  | 'shlomo_dedication'
  | 'yehoyada_yoash'
  | 'yoshiyahu_aron'
  | 'ezra_foundation'
  | 'shimon_hatzaddik'
  | 'chanukah_menorah'
  | 'nikanor_doors'
  | 'sanhedrin_gazis'
  | 'parah_adumah'
  | 'hakhel_king'
  | 'agrippas_bikkurim'
  | 'esrog_nisuch'
  | 'rabban_gamliel_shohevah'
  | 'rabbi_akiva_promise'
  | 'shechinah_return';

export interface StoryMenuItem {
  readonly id: StoryId;
  readonly group: StoryGroupId;
  readonly en: { readonly title: string; readonly subtitle: string; readonly badge: string };
  readonly he: { readonly title: string; readonly subtitle: string; readonly badge: string };
}

/** Lightweight menu cards for watching live 3D Tanach & Gemara stories; full scene data lazy-loads on click. */
export const STORY_MENU: readonly StoryMenuItem[] = [
  {
    id: 'mishkan_eighth_day',
    group: 'mishkan_shiloh',
    en: {
      title: 'The Eighth Day of the Mishkan',
      subtitle: 'Aharon begins his service, blesses the people for the first time & fire comes forth from before Hashem',
      badge: 'Vayikra 9 · 4 Scenes',
    },
    he: {
      title: 'שמיני למילואים — ברכת אהרן ואש מן השמיים',
      subtitle: 'אהרן מתחיל בעבודה ומברך את העם בפעם הראשונה, ואש יוצאת מלפני ה׳ אל המזבח',
      badge: 'ויקרא ט׳ · 4 סצנות',
    },
  },
  {
    id: 'mishkan_nesiim',
    group: 'mishkan_shiloh',
    en: {
      title: 'The Twelve Nesi’im & Six Covered Wagons',
      subtitle: 'Twelve princes bring wagons, oxen and silver vessels & Moshe hears the Voice from above the Kapores',
      badge: 'Bamidbar 7 · 4 Scenes',
    },
    he: {
      title: 'קורבנות הנשיאים ועגלות הצב במשכן',
      subtitle: 'שנים עשר הנשיאים מביאים עגלות, בקר וכלי כסף, ומשה שומע את הקול מעל הכפורת',
      badge: 'במדבר ז׳ · 4 סצנות',
    },
  },
  {
    id: 'chanah_shiloh',
    group: 'mishkan_shiloh',
    en: {
      title: 'Chanah’s Silent Prayer at Shiloh',
      subtitle: 'Elkanah & Chanah ascend to Shiloh; Eli HaKohen watches by the doorpost as silent Amidah is taught to Israel',
      badge: 'Shmuel I · 4 Scenes',
    },
    he: {
      title: 'תפילת חנה בשילה ועלי הכהן',
      subtitle: 'עליית אלקנה וחנה לשילה, תפילת הלחש לפני ההיכל וברכת עלי הכהן ליד המזוזה',
      badge: 'שמואל א׳ · 4 סצנות',
    },
  },
  {
    id: 'david_aravnah',
    group: 'bayis_rishon',
    en: {
      title: 'King David Purchases Goren Aravnah',
      subtitle: 'David pays for the threshing floor on Har HaMoriah, builds an altar & is answered with fire from Heaven',
      badge: 'Shmuel II 24 · 4 Scenes',
    },
    he: {
      title: 'דוד המלך קונה את גורן ארוונה היבוסי',
      subtitle: 'דוד קונה במחיר מלא את הגורן שבהר המוריה, בונה מזבח ונענה באש מן השמיים',
      badge: 'שמואל ב׳ כ״ד · 4 סצנות',
    },
  },
  {
    id: 'shlomo_dedication',
    group: 'bayis_rishon',
    en: {
      title: 'King Solomon’s Dedication of the First Temple',
      subtitle: 'The Aron enters between the golden Cheruvim, the Cloud of Glory fills the Heichal & fire descends from Heaven',
      badge: 'Melachim I · 4 Scenes',
    },
    he: {
      title: 'חנוכת הבית הראשון בימי שלמה המלך',
      subtitle: 'הכנסת ארון הברית אל תחת כנפי הכרובים, ענן הכבוד הממלא את ההיכל וירידת האש מן השמיים',
      badge: 'מלכים א׳ · 4 סצנות',
    },
  },
  {
    id: 'yehoyada_yoash',
    group: 'bayis_rishon',
    en: {
      title: 'Crowning Seven-Year-Old King Yoash in the Azarah',
      subtitle: 'Hidden six years inside the First Temple, Yehoyada HaKohen Gadol crowns young Yoash beside the royal pillar to trumpets',
      badge: 'Melachim II 11–12 · 4 Scenes',
    },
    he: {
      title: 'המלכת יואש בן שבע בעזרת הבית הראשון',
      subtitle: 'לאחר שש שנים שבהן הוחבא במקדש ממליך יהוידע הכהן הגדול את יואש הנער על העמוד בחצוצרות',
      badge: 'מלכים ב׳ י״א–י״ב · 4 סצנות',
    },
  },
  {
    id: 'yoshiyahu_aron',
    group: 'bayis_rishon',
    en: {
      title: 'King Yoshiyahu Conceals the Aron HaBris',
      subtitle: 'The Aron is hidden in the deep passages that Shlomo prepared & the Even HaShtiyah remains in its place',
      badge: 'Yoma 52b–53b · 4 Scenes',
    },
    he: {
      title: 'גניזת ארון הברית בידי יאשיהו המלך',
      subtitle: 'הארון נגנז במטמוניות העמוקות שהכין שלמה, ואבן השתייה נשארת במקומו בבית שני',
      badge: 'יומא נ״ב–נ״ג · 4 סצנות',
    },
  },
  {
    id: 'ezra_foundation',
    group: 'bayis_sheni_ezra',
    en: {
      title: 'Weeping & Shouting at the Second Temple Foundation',
      subtitle: 'Those who returned from Bavel rebuild the altar, and elders weep while the people shout for joy',
      badge: 'Ezra 3 · 4 Scenes',
    },
    he: {
      title: 'בכי הזקנים ותרועת השמחה ביסוד הבית השני',
      subtitle: 'עולי בבל בונים את המזבח ומייסדים את ההיכל, והזקנים בוכים בשעה שהעם מריע בשמחה',
      badge: 'עזרא ג׳ · 4 סצנות',
    },
  },
  {
    id: 'shimon_hatzaddik',
    group: 'bayis_sheni_ezra',
    en: {
      title: 'Shimon HaTzaddik’s Forty Years of Miracles',
      subtitle: 'The western Menorah lamp burns unquenched, the Lot of Hashem rises in his right hand & the crimson wool turns white',
      badge: 'Yoma 39a–b · 4 Scenes',
    },
    he: {
      title: 'ארבעים שנות הניסים של שמעון הצדיק',
      subtitle: 'נר מערבי הדולק תמיד, גורל השם העולה בימין ולשון של זהורית המלבינה ביום הכיפורים',
      badge: 'יומא ל״ט · 4 סצנות',
    },
  },
  {
    id: 'chanukah_menorah',
    group: 'bayis_sheni_ezra',
    en: {
      title: 'The Chashmonaim Purify the Temple & The Oil Miracle',
      subtitle: 'Defiled stones stored away in Beis HaMoked, an iron-spit Menorah kindled with one sealed cruse that burns eight full days',
      badge: 'Shabbos 21b · Middos 1:6 · 4 Scenes',
    },
    he: {
      title: 'טיהור המקדש בידי החשמונאים ונס פך השמן',
      subtitle: 'גניזת אבני המזבח בבית המוקד, הדלקת מנורת שפודי הברזל מפך חתום אחד ונס שמונת ימי החנוכה',
      badge: 'שבת כ״א ע״ב · מדות א׳, ו׳ · 4 סצנות',
    },
  },
  {
    id: 'nikanor_doors',
    group: 'bayis_sheni',
    en: {
      title: 'The Miracle of Nikanor’s Bronze Doors',
      subtitle: 'Forged in Alexandria, rescued from the storm at Akko harbor & shining like pure gold atop the fifteen steps',
      badge: 'Yoma 38a · 4 Scenes',
    },
    he: {
      title: 'נס דלתות ניקנור',
      subtitle: 'דלתות הנחושת מאלכסנדריה שניצלו מן הסערה בים, עלו בנמל עכו והזהיבו בראש חמש עשרה המעלות',
      badge: 'יומא ל״ח · 4 סצנות',
    },
  },
  {
    id: 'sanhedrin_gazis',
    group: 'bayis_sheni',
    en: {
      title: 'The Sanhedrin of Seventy-One in Lishkas HaGazis',
      subtitle: 'Halachic questions ascend past two Courts of 23 to the Great Sanhedrin seated in a semicircle in the Chamber of Hewn Stone',
      badge: 'Sanhedrin 88b · 4 Scenes',
    },
    he: {
      title: 'הסנהדרין הגדולה בלשכת הגזית',
      subtitle: 'שאלות ההלכה עולות משני בתי הדין של עשרים ושלושה אל חצי הגורן העגולה בלשכת הגזית',
      badge: 'סנהדרין פ״ח · 4 סצנות',
    },
  },
  {
    id: 'parah_adumah',
    group: 'bayis_sheni',
    en: {
      title: 'The Parah Adumah Procession Across the Eastern Causeway',
      subtitle: 'The red heifer leaves Sha’ar Shushan across the double-arched Kidron bridge to Har HaZeisim — facing straight into the Heichal',
      badge: 'Parah 3:6–9 · 4 Scenes',
    },
    he: {
      title: 'תהלוכת הפרה האדומה משער המזרח להר הזיתים',
      subtitle: 'הפרה האדומה יוצאת משער שושן על כבש הכיפין להר הזיתים — בהתכוונות מול פתחו של היכל',
      badge: 'פרה ג׳ · 4 סצנות',
    },
  },
  {
    id: 'hakhel_king',
    group: 'bayis_sheni',
    en: {
      title: 'Hakhel — The King Reads the Torah in Ezras Nashim',
      subtitle: 'Every seventh Sukkos men, women & children fill Ezras Nashim as the Sefer Torah passes hand to hand up to the wooden Bimah',
      badge: 'Sotah 7:8 · 4 Scenes',
    },
    he: {
      title: 'מעמד הקהל — קריאת המלך בתורה בעזרת נשים',
      subtitle: 'במוצאי שביעית נקהלים אנשים, נשים וטף בעזרת נשים וספר התורה עובר מיד ליד אל המלך על בימת העץ',
      badge: 'סוטה ז׳, ח׳ · 4 סצנות',
    },
  },
  {
    id: 'agrippas_bikkurim',
    group: 'bayis_sheni',
    en: {
      title: 'King Agrippas Carries His Bikkurim Basket',
      subtitle: 'Even the King lifts his own fruit basket onto his shoulder at Har HaBayis & walks through the Azarah to the Mizbeach',
      badge: 'Bikkurim 3:4 · 4 Scenes',
    },
    he: {
      title: 'אגריפס המלך נושא טנא ביכורים על כתפו',
      subtitle: 'המלך יורד ממרכבתו בהר הבית, נוטל את הטנא בעצמו ועולה בעזרה עד המזבח לקרוא מקרא ביכורים',
      badge: 'ביכורים ג׳, ד׳ · 4 סצנות',
    },
  },
  {
    id: 'esrog_nisuch',
    group: 'bayis_sheni',
    en: {
      title: 'The Rain of Esrogim — Water Libation on Sukkos',
      subtitle: 'A Sadducee Kohen Gadol pours the Shiloach water onto his feet at the Altar — and all Israel pelts him with esrogim',
      badge: 'Sukkah 4:9 · 48b · Tosefta 3:16',
    },
    he: {
      title: 'ניסוך המים וגשם האתרוגים בסוכות',
      subtitle: 'כהן גדול צדוקי שופך את מי השילוח על רגליו בראש המזבח — וכל העם רוגמים אותו באתרוגיהם',
      badge: 'סוכה ד׳, ט׳ · מ״ח ע״ב · תוספתא ג׳, ט״ז',
    },
  },
  {
    id: 'rabban_gamliel_shohevah',
    group: 'bayis_sheni',
    en: {
      title: 'Rabban Shimon ben Gamliel & The Eight Torches',
      subtitle: '50-amah golden lampstands blaze over Jerusalem as Rabban Shimon ben Gamliel juggles eight flaming torches in Ezras Nashim',
      badge: 'Sukkah 51a–53a · 4 Scenes',
    },
    he: {
      title: 'רבן שמעון בן גמליאל ושמונה אבוקות של אור',
      subtitle: 'מנורות הזהב מאירות את ירושלים ורבן שמעון בן גמליאל מלהטט בשמונה אבוקות של אור בעזרת נשים',
      badge: 'סוכה נ״א–נ״ג · 4 סצנות',
    },
  },
  {
    id: 'rabbi_akiva_promise',
    group: 'third_temple',
    en: {
      title: 'Rabbi Akiva Laughs on Har HaBayis',
      subtitle: 'From the fox on the ruined mount of Makkos 24b to Ezekiel’s 500×500 amah Third Temple & its living spring',
      badge: 'Makkos 24b · 4 Scenes',
    },
    he: {
      title: 'צחוקו של רבי עקיבא והבטחת הבית השלישי',
      subtitle: 'מהשועל היוצא מבית קודש הקודשים במכות כ״ד ע״ב אל הבטחת הנביאים והמקדש העתיד',
      badge: 'מכות כ״ד ע״ב · 4 סצנות',
    },
  },
  {
    id: 'shechinah_return',
    group: 'third_temple',
    en: {
      title: 'The Return of the Shechinah & The Sealed Eastern Gate',
      subtitle: 'Yechezkel’s prophecy fulfilled — the Glory of Hashem returns from the east, fills the Third House & seals the Eastern Gate forever',
      badge: 'Yechezkel 43–44 · 4 Scenes',
    },
    he: {
      title: 'שוב כבוד ה׳ אל הבית השלישי והשער הסגור',
      subtitle: 'נבואת יחזקאל מתקיימת — כבוד ה׳ שב מדרך הקדים, ממלא את הבית השלישי והשער המזרחי נסגר לעולם',
      badge: 'יחזקאל מ״ג–מ״ד · 4 סצנות',
    },
  },
];

export interface GlideWaypointAmos {
  /** Elapsed seconds from start of the glide. */
  readonly t: number;
  readonly pos: Vec3;
  readonly target: Vec3;
  readonly fov: number;
}

export interface AweMomentSpec {
  readonly id: AweMomentId;
  readonly en: {
    readonly title: string;
    readonly subtitle: string;
    readonly badge: string;
  };
  readonly he: {
    readonly title: string;
    readonly subtitle: string;
    readonly badge: string;
  };
  /** Optional era switch if the current era cannot display this moment meaningfully. */
  readonly preferredEra?: TempleEraId;
  /** Era switch only when current era is one of these (e.g. tent eras for stone walls). */
  readonly switchFromEras?: readonly TempleEraId[];
  readonly lighting: TimeOfDay;
  /** Static dramatic eye-level camera (for single-shot awe views). */
  readonly cameraByEra?: (era: TempleEraId) => { pos: Vec3; target: Vec3; fov: number };
  /** Animated multi-waypoint eye-level glide (Pilgrim's Ascent). */
  readonly glideByEra?: (era: TempleEraId, existingPlatformOn?: boolean) => readonly GlideWaypointAmos[];
  /** Optional guided Avodah / Festival sequence to launch at a specific stage. */
  readonly sequence?: { readonly id: GuideId; readonly stage: number };
  /** Seat Bayis Shlishi directly on today's existing Herodian retaining platform (Kotel, Huldah Steps, Wilson's Arch). */
  readonly existingPlatform?: boolean;
}

/** Human eye height in amos (1.65 m / 0.48 = 3.44 amos). */
export const PILGRIM_EYE = 3.44;

const pilgrimsAscentWaypoints = (era: TempleEraId, existingPlatformOn = true): readonly GlideWaypointAmos[] => {
  if (era === 'bayis_sheni') {
    // 22-second eye-level ascent through the open Double Huldah Gate tunnel → Herodian esplanade →
    // East Gate of Ezras Nashim → Nikanor Gate → Bein HaUlam VeLaMizbeach looking straight up the 100-amah Heichal!
    return [
      { t: 0, pos: [-100.3, -86.5 + PILGRIM_EYE, 574], target: [-99.2, -32, 512], fov: 62 },
      { t: 3.5, pos: [-99.1, -69.5 + PILGRIM_EYE, 520], target: [-97.8, -58, 455], fov: 60 },
      { t: 7.5, pos: [-96.8, -32 + PILGRIM_EYE, 425], target: [-95.2, -6, 358], fov: 58 },
      { t: 11, pos: [-94.6, PILGRIM_EYE, 342], target: [-30, 36, 120], fov: 58 },
      { t: 14.5, pos: [148, PILGRIM_EYE, 145], target: [120, 22, 0], fov: 56 },
      { t: 17.5, pos: [152, PILGRIM_EYE, 0], target: [-45, 36, 0], fov: 56 },
      { t: 20, pos: [42, 12 + PILGRIM_EYE, 4], target: [-51, 52, 0], fov: 58 },
      { t: 22.5, pos: [-32, 16 + PILGRIM_EYE, 5], target: [-51, 66, 0], fov: 62 },
    ];
  }
  if (era === 'bayis_rishon') {
    return [
      { t: 0, pos: [380, -76 + PILGRIM_EYE, -37], target: [250, -10, -20], fov: 60 },
      { t: 5, pos: [264, -3.5 + PILGRIM_EYE, 0], target: [85, 16, 0], fov: 58 },
      { t: 11, pos: [110, PILGRIM_EYE, 8], target: [-55, 22, 0], fov: 56 },
      { t: 16, pos: [-34, PILGRIM_EYE, 8], target: [-68, 22, 0], fov: 58 },
    ];
  }
  if (era === 'bayis_sheni_ezra') {
    return [
      { t: 0, pos: [375, -76 + PILGRIM_EYE, -37], target: [250, -8, -18], fov: 60 },
      { t: 5, pos: [238, PILGRIM_EYE, 0], target: [160, 14, 0], fov: 58 },
      { t: 11, pos: [85, 6 + PILGRIM_EYE, 4], target: [-51, 38, 0], fov: 56 },
      { t: 16, pos: [-32, 16 + PILGRIM_EYE, 5], target: [-51, 48, 0], fov: 60 },
    ];
  }
  if (existingPlatformOn) {
    // Bayis Shlishi seated on today's existing Herodian platform:
    // Foot of Double Huldah Steps → open Double Huldah Tunnel → exit onto Herodian esplanade →
    // straight through Outer South Gate (x=0, z=250→200) → straight through Inner South Gate (x=0, z=100→50) →
    // curve past Mizbeach to Bein HaUlam VeLaMizbeach gazing straight up the 100-amah Sanctuary!
    return [
      { t: 0, pos: [-100.6, -90.5 + PILGRIM_EYE, 582], target: [-99.2, -26, 512], fov: 62 },
      { t: 3.5, pos: [-99.1, -42.5 + PILGRIM_EYE, 518], target: [-97.4, -32, 446], fov: 60 },
      { t: 7, pos: [-97.1, -29.5 + PILGRIM_EYE, 438], target: [-95.4, -14, 366], fov: 58 },
      { t: 10, pos: [-95.2, -14.5 + PILGRIM_EYE, 362], target: [-94.2, 2, 318], fov: 58 },
      { t: 12.5, pos: [-94.3, -3.5 + PILGRIM_EYE, 320], target: [-18, 34, 180], fov: 58 },
      { t: 15.5, pos: [0, -3.5 + PILGRIM_EYE, 266], target: [0, 16, 175], fov: 56 },
      { t: 18, pos: [0, PILGRIM_EYE, 212], target: [0, 26, 80], fov: 56 },
      { t: 20.5, pos: [0, 4 + PILGRIM_EYE, 78], target: [-16, 36, 0], fov: 58 },
      { t: 23, pos: [-24, 4 + PILGRIM_EYE, 16], target: [-50, 56, 0], fov: 62 },
      { t: 25, pos: [-24, 4 + PILGRIM_EYE, 5], target: [-50, 62, 0], fov: 64 },
    ];
  }
  // Bayis Shlishi (classic standalone 500×500 terrace):
  // South Pilgrim Staircase → straight through Outer South Gate (x=0, z=250→200) → Inner South Gate (x=0, z=100→50) → Heichal!
  return [
    { t: 0, pos: [0, -72.5 + PILGRIM_EYE, 442], target: [0, -4, 250], fov: 62 },
    { t: 4.5, pos: [0, -3.5 + PILGRIM_EYE, 272], target: [0, 18, 180], fov: 58 },
    { t: 8.5, pos: [0, PILGRIM_EYE, 210], target: [0, 28, 70], fov: 56 },
    { t: 12.5, pos: [0, 4 + PILGRIM_EYE, 76], target: [-18, 38, 0], fov: 58 },
    { t: 16, pos: [-24, 4 + PILGRIM_EYE, 14], target: [-50, 56, 0], fov: 62 },
    { t: 18, pos: [-24, 4 + PILGRIM_EYE, 5], target: [-50, 62, 0], fov: 64 },
  ];
};

const kotelToSanctuaryWaypoints = (): readonly GlideWaypointAmos[] => [
  // 14-second emotional reveal: Kotel prayer-plaza eye level (~1.7 m above plaza at y = -39.2 amos) looking up the Herodian courses
  // → rising past the western parapet → pulling up & back to reveal the gleaming 100-amah Sanctuary directly above the retaining wall!
  { t: 0, pos: [-382, -35.5, 272], target: [-334, -8, 268], fov: 60 },
  { t: 4.5, pos: [-405, -2, 290], target: [-235, 32, 165], fov: 58 },
  { t: 9.5, pos: [-475, 96, 355], target: [-90, 42, 15], fov: 54 },
  { t: 14, pos: [-525, 168, 425], target: [-80, 34, 10], fov: 50 },
];

export const AWE_MOMENTS: readonly AweMomentSpec[] = [
  {
    id: 'pilgrims_ascent',
    en: {
      title: 'Pilgrim’s Ascent',
      subtitle: 'Eye-level climb from the Southern Steps through Sha’arei Chuldah into the shadow of the 100-amah Heichal',
      badge: '1.65 m Eye Level',
    },
    he: {
      title: 'עליית עולה הרגל',
      subtitle: 'עלייה בגובה העין ממדרגות הדרום דרך שערי חולדה אל תוך הר הבית ומבט מעלה אל ההיכל שגובהו מאה אמה',
      badge: 'בגובה העין',
    },
    preferredEra: 'bayis_sheni',
    switchFromEras: ['mishkan', 'shiloh'],
    lighting: 'tamid_afternoon',
    glideByEra: pilgrimsAscentWaypoints,
  },
  {
    id: 'third_on_existing_platform',
    en: {
      title: 'Third Temple on Today’s Existing Platform',
      subtitle: 'See how the 500×500 amah Third Beis HaMikdash fits directly inside today’s Kotel, Huldah Steps & Herodian walls',
      badge: 'What Will Be',
    },
    he: {
      title: 'המקדש השלישי על הר הבית הקיים',
      subtitle: 'כיצד משתלב בית המקדש השלישי (500 על 500 אמה) בתוך הכותל המערבי, שערי חולדה וכתלי התמך הקיימים',
      badge: 'העתיד לבוא',
    },
    preferredEra: 'bayis_shlishi',
    switchFromEras: ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
    existingPlatform: true,
    lighting: 'tamid_afternoon',
    cameraByEra: () => ({
      pos: [-560, 260, 760],
      target: [-20, 26, 20],
      fov: 48,
    }),
  },
  {
    id: 'kotel_to_sanctuary',
    en: {
      title: 'Kotel Today → Sanctuary Above',
      subtitle: '14s glide from Kotel prayer-plaza eye level up past the Herodian courses to reveal the Sanctuary above',
      badge: 'Kotel to Heichal',
    },
    he: {
      title: 'מהכותל המערבי אל ההיכל שמעליו',
      subtitle: 'מעוף מרחבת הכותל המערבי בגובה העין כלפי מעלה לאורך הנדבכים ההרודיאניים עד לחשיפת בית המקדש שמעל כתלי התמך',
      badge: 'מהכותל להיכל',
    },
    preferredEra: 'bayis_sheni',
    switchFromEras: ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni_ezra'],
    existingPlatform: true,
    lighting: 'tamid_afternoon',
    glideByEra: kotelToSanctuaryWaypoints,
  },
  {
    id: 'southern_wall_scale',
    en: {
      title: 'Foot of the 15-Story Southern Wall',
      subtitle: 'Stand at human height beneath Herod’s 45 m retaining wall, Chuldah Gates and Royal Stoa',
      badge: '45 m Sheer Stone',
    },
    he: {
      title: 'למרגלות הכותל הדרומי',
      subtitle: 'מבט בגובה אדם למרגלות קיר התמך בן ארבעים וחמישה המטרים, שערי חולדה והסטיו המלכותי',
      badge: 'גובה 45 מ׳',
    },
    preferredEra: 'bayis_sheni',
    switchFromEras: ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_shlishi'],
    lighting: 'tamid_afternoon',
    cameraByEra: () => ({
      pos: [-182, -78 + PILGRIM_EYE, 616],
      target: [-76, 12, 495],
      fov: 62,
    }),
  },
  {
    id: 'ulam_doorway_awe',
    en: {
      title: 'Before the 40-Amah Ulam Doorway',
      subtitle: 'Human eye level on the Azarah pavement looking straight up the 48 m marble-and-gold facade',
      badge: '100 Amos High',
    },
    he: {
      title: 'לפני פתח האולם',
      subtitle: 'בגובה העין מרצפת העזרה כלפי חזית השיש והזהב המתנשאת לגובה מאה אמה',
      badge: 'גובה 100 אמה',
    },
    preferredEra: 'bayis_shlishi',
    switchFromEras: ['mishkan', 'shiloh'],
    lighting: 'tamid_afternoon',
    cameraByEra: (era) => {
      if (era === 'bayis_sheni') {
        // Bein HaUlam VeLaMizbeach: clear of the altar, looking straight up the 12 steps & 100-amah marble facade
        return { pos: [-31, 16 + PILGRIM_EYE, 6], target: [-51, 68, 0], fov: 64 };
      }
      if (era === 'bayis_sheni_ezra') {
        return { pos: [-31, 16 + PILGRIM_EYE, 6], target: [-51, 50, 0], fov: 62 };
      }
      if (era === 'bayis_rishon') {
        return { pos: [-34, PILGRIM_EYE, 8], target: [-68, 22, 0], fov: 60 };
      }
      // Bayis Shlishi: standing in Bein HaUlam VeLaMizbeach past the Mizbeach (x < -16), gazing straight up the 100-amah Ulam!
      return { pos: [-22, 4 + PILGRIM_EYE, 5], target: [-50, 56, 0], fov: 66 };
    },
  },
  {
    id: 'sunrise_shushan',
    en: {
      title: 'Dawn Through the Eastern Gates',
      subtitle: 'Morning sun slicing from Har HaZeisim straight through the eastern gates into the Heichal',
      badge: 'Sunrise Axis',
    },
    he: {
      title: 'שחר מבעד לשערי המזרח',
      subtitle: 'קרני שחרית מהר הזיתים החודרות בקו ישר מבעד לשערי המזרח אל פתח ההיכל',
      badge: 'ציר הזריחה',
    },
    preferredEra: 'bayis_sheni',
    switchFromEras: ['mishkan', 'shiloh'],
    lighting: 'tamid_morning',
    cameraByEra: (era) => {
      if (era === 'bayis_sheni') {
        return { pos: [288, 16, 6], target: [-54, 42, 0], fov: 50 };
      }
      if (era === 'bayis_rishon') {
        return { pos: [118, 10, 5], target: [-68, 18, 0], fov: 52 };
      }
      return { pos: [228, 14, 5], target: [-52, 44, 0], fov: 50 };
    },
  },
  {
    id: 'yom_kippur_prostration',
    en: {
      title: 'Yom Kippur · Thousands Prostrating',
      subtitle: 'The entire congregation falls upon their faces at the Name of Hashem in the Azarah',
      badge: 'Yom Kippur',
    },
    he: {
      title: 'יום הכיפורים · כורעים ומשתחווים',
      subtitle: 'המוני העם והכהנים כורעים ומשתחווים בעזרה בשמיעת השם המפורש',
      badge: 'יום הכיפורים',
    },
    lighting: 'midday',
    sequence: { id: 'yom_kippur', stage: 2 },
  },
  {
    id: 'simchas_torchlight',
    en: {
      title: 'Simchas Beis HaSho’evah by Torchlight',
      subtitle: 'Four 50-amah golden lampstands illuminating every courtyard in Jerusalem at night',
      badge: 'Night Splendor',
    },
    he: {
      title: 'שמחת בית השואבה לאור המנורות',
      subtitle: 'ארבע מנורות זהב בגובה חמישים אמה המאירות כל חצר וחצר בירושלים בלילה',
      badge: 'אור הלילה',
    },
    preferredEra: 'bayis_sheni',
    switchFromEras: ['mishkan', 'shiloh'],
    lighting: 'twilight',
    sequence: { id: 'sukkos', stage: 1 },
  },
];
