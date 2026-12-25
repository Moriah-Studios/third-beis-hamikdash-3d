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
  | 'sukkos_simchas_beis_hashoevah'
  | 'levi_duchan_watch'
  | 'shabbos_watch_lechem'
  | 'parah_adumah_kohen';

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
  {
    id: 'levi_duchan_watch',
    en: {
      title: 'Levite on the Duchan & Night Watch',
      subtitle: 'Keep the night watch, take your instrument, wait for the cymbal & sing the psalm of the day',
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
      subtitle: 'Receive the blessing of the watches, change the loaves hand beside hand & share the warm bread',
      badge: '4 Steps · Kohen',
    },
    he: {
      title: 'חילופי משמרות בשבת ולחם הפנים',
      subtitle: 'קבלת ברכת המשמרות, סידור הלחם בלי רגע ריק, הקטרת הלבונה וחלוקת הלחם החם',
      badge: '4 שלבים · כהן',
    },
  },
  {
    id: 'parah_adumah_kohen',
    en: {
      title: 'Kohen of the Parah Adumah',
      subtitle: 'Prepare in Beis HaEven, cross the arched causeway, sprinkle seven times & divide the ashes',
      badge: '4 Steps · Kohen',
    },
    he: {
      title: 'כהן השורף את הפרה האדומה',
      subtitle: 'הכנה בלשכת בית האבן, הוצאת הפרה על הקשתות, שבע הזאות כנגד ההיכל וחלוקת האפר',
      badge: '4 שלבים · כהן',
    },
  },
];

export const STORY_GROUPS = [
  { id: 'mishkan_shiloh', en: 'Mishkan & Shiloh', he: 'המשכן ושילה' },
  { id: 'givon', en: 'Givon', he: 'גבעון' },
  { id: 'bayis_rishon', en: 'First Temple', he: 'בית ראשון' },
  { id: 'bayis_sheni_ezra', en: 'Return, Ezra & Hasmonean', he: 'שיבת ציון, עזרא וחשמונאים' },
  { id: 'bayis_sheni', en: 'Herodian', he: 'ימי הורדוס' },
  { id: 'third_temple', en: 'Third Temple', he: 'בית שלישי' },
  { id: 'arba_tzomos', en: 'Four Fast Days', he: 'ארבעת הצומות' },
] as const;
export type StoryGroupId = typeof STORY_GROUPS[number]['id'];

export type StoryId =
  | 'mishkan_betzalel'
  | 'mishkan_eighth_day'
  | 'nadav_avihu_silence'
  | 'mishkan_nesiim'
  | 'eldad_meidad_elders'
  | 'miriam_ohel_moed'
  | 'korach_censers'
  | 'mateh_aharon'
  | 'tzelofchad_daughters'
  | 'yehoshua_shiloh_lots'
  | 'chanah_shiloh'
  | 'shmuel_shiloh_call'
  | 'shiloh_aron_capture'
  | 'david_nov_lechem'
  | 'david_aron_jerusalem'
  | 'david_aravnah'
  | 'shmuel_david_blueprint'
  | 'shlomo_givon_dream'
  | 'rishon_shamir_build'
  | 'shlomo_dedication'
  | 'parashas_hamelech_torah'
  | 'jerusalem_expansion'
  | 'urim_vetumim_inquiry'
  | 'yehoyada_yoash'
  | 'zechariah_azarah'
  | 'uziyahu_ketores'
  | 'yeshayahu_heichal_vision'
  | 'chizkiyahu_great_pesach'
  | 'chizkiyahu_sancheriv'
  | 'yoshiyahu_sefer_torah'
  | 'yoshiyahu_aron'
  | 'yirmiyahu_gate_sermon'
  | 'yechezkel_shechinah_ten_stages'
  | 'tzidkiyahu_escape'
  | 'ezra_foundation'
  | 'ezra_water_gate_torah'
  | 'shimon_alexander'
  | 'shimon_hatzaddik'
  | 'chanukah_menorah'
  | 'yochanan_bas_kol'
  | 'esrog_nisuch'
  | 'choni_hameagel_rain'
  | 'nikanor_doors'
  | 'ben_katin_kiyor_wheel'
  | 'terumas_hadeshen_payis'
  | 'beis_garmu_avtinas'
  | 'omer_night_harvest'
  | 'ten_miracles_mikdash'
  | 'nikanor_metzora_threshold'
  | 'tzitz_choshen_vestments'
  | 'sefiras_hashekel_vault'
  | 'dir_haeitzim_aron'
  | 'sanhedrin_gazis'
  | 'parah_adumah'
  | 'hillel_pesach_shabbos'
  | 'hillel_simchas_hashoevah'
  | 'bava_ben_buta_semichah'
  | 'hakhel_king'
  | 'agrippas_bikkurim'
  | 'helene_golden_nivreshes'
  | 'ben_kamtzar_yishmael_pabi'
  | 'rabbi_yishmael_lifnai'
  | 'yehoshua_ben_gamla_kalpi'
  | 'nakdimon_twelve_cisterns'
  | 'rabban_gamliel_shohevah'
  | 'kamtza_bar_kamtza'
  | 'yochanan_ben_zakkai_doors'
  | 'rabbi_akiva_promise'
  | 'yechezkel_measuring_reed'
  | 'shechinah_return'
  | 'nasi_shabbos_gate_yechezkel'
  | 'yechezkel_healing_river'
  | 'kibbutz_galuyos_birkas_kohanim'
  | 'asarah_beteves'
  | 'shivah_asar_betammuz'
  | 'tishah_beav'
  | 'tzom_gedalyah';

export const STORY_ID_ALIASES: Readonly<Record<string, StoryId>> = {
  chashmonaim_altar_stones: 'chanukah_menorah',
};

export interface StoryMenuItem {
  readonly id: StoryId;
  readonly group: StoryGroupId;
  readonly en: { readonly title: string; readonly subtitle: string; readonly badge: string };
  readonly he: { readonly title: string; readonly subtitle: string; readonly badge: string };
}

/** Lightweight menu cards for watching live 3D Tanach & Gemara stories; full scene data lazy-loads on click. */
export const STORY_MENU: readonly StoryMenuItem[] = [
  {
    id: 'mishkan_betzalel',
    group: 'mishkan_shiloh',
    en: {
      title: 'Building the Mishkan & Betzalel’s Craftsmanship',
      subtitle: 'Israel gives more than enough, Betzalel weaves the Yerios, the Kerashim rise & the Cloud of Glory fills the Mishkan',
      badge: 'Shemos 35–40 · Berachos 55a · 4 Scenes',
    },
    he: {
      title: 'בניין המשכן וחכמת בצלאל',
      subtitle: 'העם מביא די והותר, בצלאל אורג את היריעות, הקרשים מוקמים וכבוד ה׳ מלא את המשכן',
      badge: 'שמות ל״ה–מ׳ · ברכות נ״ה ע״א · 4 סצנות',
    },
  },
  {
    id: 'mishkan_eighth_day',
    group: 'mishkan_shiloh',
    en: {
      title: 'The Eighth Day of the Mishkan — Aharon’s Blessing & Fire From Heaven',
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
    id: 'nadav_avihu_silence',
    group: 'mishkan_shiloh',
    en: {
      title: 'Nadav & Avihu and the Silence of Aharon',
      subtitle: 'Aharon loses two sons on the day of his joy, accepts the judgment in silence & all Israel mourns with him',
      badge: 'Vayikra 10 · 4 Scenes',
    },
    he: {
      title: 'נדב ואביהוא ושתיקת אהרן',
      subtitle: 'ביום שמחתו מאבד אהרן שני בנים, מקבל את הדין בשתיקה, וכל בית ישראל בוכים עמו',
      badge: 'ויקרא י׳ · 4 סצנות',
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
    id: 'eldad_meidad_elders',
    group: 'mishkan_shiloh',
    en: {
      title: 'Eldad, Meidad & the Seventy Elders at Ohel Moed',
      subtitle: 'Seventy elders receive prophecy from the spirit upon Moshe, two more prophesy in the camp & Moshe wishes it for all Israel',
      badge: 'Bamidbar 11 · 4 Scenes',
    },
    he: {
      title: 'אלדד ומידד ושבעים הזקנים באוהל מועד',
      subtitle: 'שבעים הזקנים מתנבאים מן הרוח אשר על משה, אלדד ומידד מתנבאים במחנה, ומשה מאחל זאת לכל עם ה׳',
      badge: 'במדבר י״א · 4 סצנות',
    },
  },
  {
    id: 'miriam_ohel_moed',
    group: 'mishkan_shiloh',
    en: {
      title: 'Miriam, Aharon & Moshe Summoned to Ohel Moed',
      subtitle: 'The pillar of cloud stands at the Tent, Moshe prays five words for his sister & all Israel waits seven days for her',
      badge: 'Bamidbar 12 · Sotah 9b · 4 Scenes',
    },
    he: {
      title: 'מרים, אהרן ומשה בפתח אוהל מועד',
      subtitle: 'עמוד הענן עומד בפתח האוהל, משה מתפלל חמש מילים על אחותו, וכל ישראל ממתינים לה שבעה ימים',
      badge: 'במדבר י״ב · סוטה ט׳ ע״ב · 4 סצנות',
    },
  },
  {
    id: 'korach_censers',
    group: 'mishkan_shiloh',
    en: {
      title: 'Korach’s 250 Censers & Aharon Stopping the Plague',
      subtitle: 'Two hundred and fifty men bring Ketores at Ohel Moed, their pans cover the altar & Aharon stands between the living and the dead',
      badge: 'Bamidbar 16–17 · 4 Scenes',
    },
    he: {
      title: 'מחתות קורח ואהרן עוצר את המגפה',
      subtitle: 'מאתיים וחמישים איש מקריבים קטורת, מחתותיהם נעשות ציפוי למזבח ואהרן עומד בין המתים ובין החיים',
      badge: 'במדבר ט״ז–י״ז · 4 סצנות',
    },
  },
  {
    id: 'mateh_aharon',
    group: 'mishkan_shiloh',
    en: {
      title: 'Aharon’s Blossoming Almond Staff',
      subtitle: 'Twelve staves lie before the Aron overnight, Aharon’s alone bears blossoms and almonds & it is kept there as a sign',
      badge: 'Bamidbar 17 · Yoma 52b · 4 Scenes',
    },
    he: {
      title: 'מטה אהרן הפורח',
      subtitle: 'שנים עשר מטות מונחים לפני הארון, רק מטה אהרן מוציא פרחים ושקדים, והוא נשמר שם לאות',
      badge: 'במדבר י״ז · יומא נ״ב · 4 סצנות',
    },
  },
  {
    id: 'tzelofchad_daughters',
    group: 'mishkan_shiloh',
    en: {
      title: 'The Daughters of Tzelofchad at Ohel Moed',
      subtitle: 'Five sisters ask for their father’s portion in the Land, Hashem affirms their words & the law of inheritance is taught',
      badge: 'Bamidbar 27 · Bava Basra 119a–b · 4 Scenes',
    },
    he: {
      title: 'בנות צלפחד בפתח אוהל מועד',
      subtitle: 'חמש אחיות מבקשות את נחלת אביהן בארץ, ה׳ מאשר את דבריהן, ופרשת נחלות נכתבת על ידן',
      badge: 'במדבר כ״ז · בבא בתרא קי״ט ע״א–ע״ב · 4 סצנות',
    },
  },
  {
    id: 'yehoshua_shiloh_lots',
    group: 'mishkan_shiloh',
    en: {
      title: 'Yehoshua & Elazar Dividing Eretz Yisrael at Shiloh',
      subtitle: 'Ohel Moed is set up at Shiloh, surveyors write the Land in a scroll & seven tribes receive their portions by lot',
      badge: 'Yehoshua 18 · Bava Basra 122a · 4 Scenes',
    },
    he: {
      title: 'יהושע ואלעזר מחלקים את הארץ בגורל בשילה',
      subtitle: 'אוהל מועד מוקם בשילה, שליחי השבטים כותבים את הארץ בספר, ושבעה שבטים מקבלים את נחלתם בגורל',
      badge: 'יהושע י״ח · בבא בתרא קכ״ב · 4 סצנות',
    },
  },
  {
    id: 'chanah_shiloh',
    group: 'mishkan_shiloh',
    en: {
      title: 'Chanah’s Silent Prayer at Shiloh',
      subtitle: 'Elkanah & Chanah ascend to Shiloh; Eli HaKohen watches by the doorpost as silent Amidah is taught to Israel',
      badge: 'Shmuel I 1 · Berachos 31a · 4 Scenes',
    },
    he: {
      title: 'תפילת חנה בשילה ועלי הכהן',
      subtitle: 'עליית אלקנה וחנה לשילה, תפילת הלחש לפני ההיכל וברכת עלי הכהן ליד המזוזה',
      badge: 'שמואל א׳ א׳ · ברכות ל״א ע״א · 4 סצנות',
    },
  },
  {
    id: 'shmuel_shiloh_call',
    group: 'mishkan_shiloh',
    en: {
      title: 'Shmuel Hears the Call of Hashem at Shiloh',
      subtitle: 'Three times young Shmuel runs to Eli in the night, until he learns to answer Hashem & becomes a prophet to all Israel',
      badge: 'Shmuel I 3 · 4 Scenes',
    },
    he: {
      title: 'שמואל הנער שומע את קריאת ה׳ בשילה',
      subtitle: 'שלוש פעמים רץ שמואל אל עלי בלילה, עד שהוא לומד לענות לה׳ ונעשה נביא לכל ישראל',
      badge: 'שמואל א׳ ג׳ · 4 סצנות',
    },
  },
  {
    id: 'shiloh_aron_capture',
    group: 'mishkan_shiloh',
    en: {
      title: 'Capture of the Aron & Eli’s Fall at Shiloh',
      subtitle: 'The Aron leaves for battle, aged Eli waits by the road for news & the 369 years of Shiloh come to an end',
      badge: 'Shmuel I 4 · 4 Scenes',
    },
    he: {
      title: 'שביית ארון הברית ונפילת עלי בשילה',
      subtitle: 'הארון יוצא למערכה, עלי הזקן מצפה לשמועה יד הדרך, ומסתיימות שלוש מאות שישים ותשע שנות שילה',
      badge: 'שמואל א׳ ד׳ · 4 סצנות',
    },
  },
  {
    id: 'david_nov_lechem',
    group: 'mishkan_shiloh',
    en: {
      title: 'David & Achimelech’s Lechem HaPanim at Nov',
      subtitle: 'Fleeing and starving, David receives holy bread because saving a life comes first & takes the sword of Goliath',
      badge: 'Shmuel I 21 · 4 Scenes',
    },
    he: {
      title: 'דוד ואחימלך — לחם הפנים בנוב עיר הכהנים',
      subtitle: 'דוד הבורח והרעב מקבל לחם קודש מפני פיקוח נפש ונוטל את חרב גוליית',
      badge: 'שמואל א׳ כ״א · 4 סצנות',
    },
  },
  {
    id: 'david_aron_jerusalem',
    group: 'bayis_rishon',
    en: {
      title: 'King David Bringing the Aron to Jerusalem',
      subtitle: 'The Levi’im carry the Aron on their shoulders, David dances before Hashem in plain linen & the Aron rests in the tent he pitched',
      badge: 'Shmuel II 6 · 4 Scenes',
    },
    he: {
      title: 'דוד המלך מעלה את ארון הברית לירושלים',
      subtitle: 'הלוויים נושאים את הארון בכתף, דוד מכרכר בכל עוז לפני ה׳ באפוד בד, והארון מוצג באוהל שנטה לו',
      badge: 'שמואל ב׳ ו׳ · 4 סצנות',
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
    id: 'shmuel_david_blueprint',
    group: 'bayis_rishon',
    en: {
      title: 'Shmuel & David: The Prophetic Blueprint of the Sanctuary',
      subtitle: 'Shmuel and David find the place of the House, David gives Shlomo the written plan & golden lines show its measures on the hilltop',
      badge: 'Zevachim 54b · Divrei HaYamim I 28 · 4 Scenes',
    },
    he: {
      title: 'שמואל ודוד — תבנית בית המקדש ברוח הקודש',
      subtitle: 'שמואל ודוד מוצאים את מקום המקדש, דוד מוסר לשלמה את התבנית הכתובה, וקווי זהב מראים את מידות הבית',
      badge: 'זבחים נ״ד · דברי הימים א׳ כ״ח · 4 סצנות',
    },
  },
  {
    id: 'shlomo_givon_dream',
    group: 'givon',
    en: {
      title: 'Shlomo’s Dream of Wisdom at Givon',
      subtitle: 'A thousand Olos on Betzalel’s Altar, a night dream in which Shlomo asks only for an understanding heart & a return to Jerusalem',
      badge: 'Melachim I 3 · Divrei HaYamim II 1 · 4 Scenes',
    },
    he: {
      title: 'חלום שלמה המלך בגבעון — לב שומע',
      subtitle: 'אלף עולות על מזבח בצלאל, חלום בלילה שבו מבקש שלמה רק לב שומע, והשיבה לירושלים',
      badge: 'מלכים א׳ ג׳ · דברי הימים ב׳ א׳ · 4 סצנות',
    },
  },
  {
    id: 'rishon_shamir_build',
    group: 'bayis_rishon',
    en: {
      title: 'Building the First Temple With the Shamir',
      subtitle: 'No iron tool is heard in the House, the tiny Shamir splits the great stones & gold covers every cedar wall',
      badge: 'Melachim I 6 · 4 Scenes',
    },
    he: {
      title: 'בניין הבית הראשון והשמיר',
      subtitle: 'כלי ברזל לא נשמע בבית, השמיר הזעיר מבקע את האבנים הגדולות, וזהב מכסה את קירות הארז',
      badge: 'מלכים א׳ ו׳ · 4 סצנות',
    },
  },
  {
    id: 'shlomo_dedication',
    group: 'bayis_rishon',
    en: {
      title: 'King Shlomo’s Dedication of the First Temple',
      subtitle: 'The Aron enters between the golden Cheruvim, the Cloud of Glory fills the Heichal & fire descends from Heaven',
      badge: 'Melachim I 8 · Mo’ed Katan 9a · 4 Scenes',
    },
    he: {
      title: 'חנוכת הבית הראשון בימי שלמה המלך',
      subtitle: 'הכנסת ארון הברית אל תחת כנפי הכרובים, ענן הכבוד הממלא את ההיכל וירידת האש מן השמיים',
      badge: 'מלכים א׳ ח׳ · מועד קטן ט׳ ע״א · 4 סצנות',
    },
  },
  {
    id: 'parashas_hamelech_torah',
    group: 'bayis_rishon',
    en: {
      title: 'Parashas HaMelech & the King’s Sefer Torah',
      subtitle: 'The king writes a Sefer Torah of his own, carries it on his arm & reads it every day to keep his heart humble',
      badge: 'Devarim 17 · Sanhedrin 21b–22a · 4 Scenes',
    },
    he: {
      title: 'פרשת המלך וספר התורה של המלך',
      subtitle: 'המלך כותב ספר תורה לעצמו, תולה אותו בזרועו וקורא בו כל ימי חייו, ״לבלתי רום לבבו מאחיו״',
      badge: 'דברים י״ז · סנהדרין כ״א ע״ב–כ״ב ע״א · 4 סצנות',
    },
  },
  {
    id: 'jerusalem_expansion',
    group: 'bayis_rishon',
    en: {
      title: 'Ceremonial Expansion of Jerusalem & the Azarah',
      subtitle: 'King, Prophet, Urim veTumim & Sanhedrin of 71 sanctify the new boundary with two Todah loaves and Tehillim 30',
      badge: 'Shevuos 14a–15b · 3 Scenes',
    },
    he: {
      title: 'הוספה על ירושלים ועל העזרות',
      subtitle: 'המלך, הנביא, האורים ותומים וסנהדרין של שבעים ואחד מקדשים את הגבול החדש בשתי תודות ובתהילים ל׳',
      badge: 'שבועות י״ד–ט״ו · 3 סצנות',
    },
  },
  {
    id: 'urim_vetumim_inquiry',
    group: 'bayis_rishon',
    en: {
      title: 'Consulting the Urim veTumim',
      subtitle: 'Facing the Aron at the Ulam threshold, the Kohen Gadol reads the glowing Choshen letters for the nation’s need',
      badge: 'Yoma 73a–b · 3 Scenes',
    },
    he: {
      title: 'השאלה באורים ותומים',
      subtitle: 'הכהן הגדול עומד מול הארון בפתח האולם וקורא את תשובת אותיות החושן המוארות לצרכי הציבור',
      badge: 'יומא ע״ג · 3 סצנות',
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
    id: 'zechariah_azarah',
    group: 'bayis_rishon',
    en: {
      title: 'Zechariah ben Yehoyada in the Azarah',
      subtitle: 'A prophet rebukes the king and the people, a kindness is forgotten & the Sages teach the weight of innocent blood',
      badge: 'Divrei HaYamim II 24 · Gittin 57b · Yerushalmi Ta’anis 4:5 · 4 Scenes',
    },
    he: {
      title: 'זכריה בן יהוידע בעזרת בית ראשון',
      subtitle: 'נביא מוכיח את המלך ואת העם, חסד נשכח, וחכמים מלמדים את חומרתו של דם נקי',
      badge: 'דברי הימים ב׳ כ״ד · גיטין נ״ז ע״ב · ירושלמי תענית ד׳, ה׳ · 4 סצנות',
    },
  },
  {
    id: 'uziyahu_ketores',
    group: 'bayis_rishon',
    en: {
      title: 'Uziyahu’s Ketores & Tzara’as in the Heichal',
      subtitle: 'A proud king enters to burn the Ketores, eighty Kohanim stand before him & tzara’as appears on his forehead',
      badge: 'Divrei HaYamim II 26 · 4 Scenes',
    },
    he: {
      title: 'עוזיהו המלך — הקטורת והצרעת בהיכל',
      subtitle: 'מלך גאה נכנס להקטיר קטורת, שמונים כהנים עומדים מולו, והצרעת זורחת במצחו',
      badge: 'דברי הימים ב׳ כ״ו · 4 סצנות',
    },
  },
  {
    id: 'yeshayahu_heichal_vision',
    group: 'bayis_rishon',
    en: {
      title: 'Yeshayahu’s Vision in the Heichal',
      subtitle: 'Light and smoke fill the golden Heichal, a glowing coal purifies his lips & Yeshayahu answers “Here I am; send me!”',
      badge: 'Yeshayahu 6 · 4 Scenes',
    },
    he: {
      title: 'חזון ישעיהו הנביא בהיכל',
      subtitle: 'אור ועשן ממלאים את היכל הזהב, גחלת מן המזבח מטהרת את שפתיו וישעיהו עונה ״הנני שלחני״',
      badge: 'ישעיהו ו׳ · 4 סצנות',
    },
  },
  {
    id: 'chizkiyahu_great_pesach',
    group: 'bayis_rishon',
    en: {
      title: 'Chizkiyahu’s Great Pesach & Cleansing the Temple',
      subtitle: 'The closed doors are opened, the House is cleansed in sixteen days & all Israel is called to fourteen days of joy',
      badge: 'Divrei HaYamim II 29–30 · 4 Scenes',
    },
    he: {
      title: 'טיהור המקדש והפסח הגדול של חזקיהו',
      subtitle: 'הדלתות הסגורות נפתחות, הבית מיטהר בשישה עשר יום, וכל ישראל נקראים לארבעה עשר ימי שמחה',
      badge: 'דברי הימים ב׳ כ״ט–ל׳ · 4 סצנות',
    },
  },
  {
    id: 'chizkiyahu_sancheriv',
    group: 'bayis_rishon',
    en: {
      title: 'Chizkiyahu Spreading Sancheriv’s Letter Before Hashem',
      subtitle: 'With Ashur at the gates the king prays in the House of Hashem, Yeshayahu brings the answer & the siege ends in one night',
      badge: 'Melachim II 19 · 4 Scenes',
    },
    he: {
      title: 'חזקיהו פורש את איגרת סנחריב לפני ה׳',
      subtitle: 'אשור צר על ירושלים, המלך מתפלל בבית ה׳, ישעיהו מביא את התשובה והמצור נגמר בלילה אחד',
      badge: 'מלכים ב׳ י״ט · 4 סצנות',
    },
  },
  {
    id: 'yoshiyahu_sefer_torah',
    group: 'bayis_rishon',
    en: {
      title: 'Yoshiyahu Finding the Sefer Torah in the Temple',
      subtitle: 'Faithful workers repair the House, Chilkiah finds the Sefer Torah of Moshe & the whole people renew the covenant',
      badge: 'Melachim II 22–23 · Yoma 52b · 4 Scenes',
    },
    he: {
      title: 'מציאת ספר התורה בימי יאשיהו המלך',
      subtitle: 'עושי המלאכה מחזקים את הבית באמונה, חלקיהו מוצא את ספר התורה של משה, וכל העם עומד בברית',
      badge: 'מלכים ב׳ כ״ב–כ״ג · יומא נ״ב · 4 סצנות',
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
      subtitle: 'הארון נגנז במטמוניות העמוקות שהכין שלמה, ואבן השתייה נשארת במקומו של הארון בבית שני',
      badge: 'יומא נ״ב–נ״ג · 4 סצנות',
    },
  },
  {
    id: 'yirmiyahu_gate_sermon',
    group: 'bayis_rishon',
    en: {
      title: 'Yirmiyahu’s Temple Gate Sermon (“Heichal Hashem!”)',
      subtitle: 'The prophet calls for justice and recalls Shiloh, angry priests and prophets seize him & the princes and Achikam ben Shaphan protect him',
      badge: 'Yirmiyahu 7, 26 · 4 Scenes',
    },
    he: {
      title: 'נאום ירמיהו בשער המקדש — ״היכל ה׳ המה״',
      subtitle: 'הנביא תובע משפט ומזכיר את שילה, נתפס בידי כהנים ונביאים, והשרים ואחיקם בן שפן מגינים עליו',
      badge: 'ירמיהו ז׳, כ״ו · 4 סצנות',
    },
  },
  {
    id: 'yechezkel_shechinah_ten_stages',
    group: 'bayis_rishon',
    en: {
      title: 'Yechezkel’s Vision of the Shechinah Departing in Ten Stages',
      subtitle: 'Golden light leaves the Kapores slowly, stage after stage & waits on Har HaZeisim for Israel to return',
      badge: 'Rosh Hashanah 31a · Yechezkel 9–11 · 4 Scenes',
    },
    he: {
      title: 'עשר מסעות השכינה — חזון יחזקאל',
      subtitle: 'אור זהוב נפרד מן הכפורת לאט, מסע אחר מסע, וממתין על הר הזיתים לתשובתם של ישראל',
      badge: 'ראש השנה ל״א · יחזקאל ט׳–י״א · 4 סצנות',
    },
  },
  {
    id: 'tzidkiyahu_escape',
    group: 'bayis_rishon',
    en: {
      title: 'King Tzidkiyahu’s Night Escape & Me’aras Tzidkiyahu',
      subtitle: 'The Ninth of Tammuz breach, the Gate Between the Two Walls by the King’s Garden, the hidden cave & the deer at Arvos Yericho',
      badge: 'Melachim II 25 · Yirmiyahu 39, 52 · Nechemyah 3 · Rashi · 4 Scenes',
    },
    he: {
      title: 'בריחת צדקיהו המלך בלילה ומערת צדקיהו',
      subtitle: 'הבקעת העיר בתשעה בתמוז, שער בין החומותיים אשר על גן המלך, המערה הנסתרת והצבי בערבות יריחו',
      badge: 'מלכים ב׳ כ״ה · ירמיהו ל״ט, נ״ב · נחמיה ג׳ · רש״י · 4 סצנות',
    },
  },
  {
    id: 'ezra_foundation',
    group: 'bayis_sheni_ezra',
    en: {
      title: 'Weeping & Shouting at the Second Temple Foundation',
      subtitle: 'Those who returned from Bavel rebuild the altar and lay the foundation of the Heichal, and elders weep while the people shout for joy',
      badge: 'Ezra 3 · 4 Scenes',
    },
    he: {
      title: 'בכי הזקנים ותרועת השמחה ביסוד הבית השני',
      subtitle: 'עולי בבל בונים את המזבח ומייסדים את ההיכל, והזקנים בוכים בשעה שהעם מריע בשמחה',
      badge: 'עזרא ג׳ · 4 סצנות',
    },
  },
  {
    id: 'ezra_water_gate_torah',
    group: 'bayis_sheni_ezra',
    en: {
      title: 'Ezra HaSofer’s Public Torah Reading at the Water Gate',
      subtitle: 'Ezra reads the Torah from a wooden tower on Rosh Hashanah, tears turn to joy & Sukkos fill the courtyards of Yerushalayim',
      badge: 'Nechemyah 8 · Megillah 3a · 4 Scenes',
    },
    he: {
      title: 'קריאת התורה של עזרא הסופר לפני שער המים',
      subtitle: 'עזרא קורא בתורה על מגדל עץ בראש השנה, הבכי נהפך לשמחה, וסוכות ממלאות את חצרות ירושלים',
      badge: 'נחמיה ח׳ · מגילה ג׳ · 4 סצנות',
    },
  },
  {
    id: 'shimon_alexander',
    group: 'bayis_sheni_ezra',
    en: {
      title: 'Shimon HaTzaddik & Alexander the Great',
      subtitle: 'The Kohen Gadol walks all night by torchlight, Alexander steps down from his chariot and bows & the House is saved',
      badge: 'Yoma 69a · Megillas Ta’anis · 4 Scenes',
    },
    he: {
      title: 'שמעון הצדיק ואלכסנדר מוקדון',
      subtitle: 'הכהן הגדול הולך כל הלילה לאור אבוקות, אלכסנדר יורד ממרכבתו ומשתחווה, והבית ניצל',
      badge: 'יומא ס״ט ע״א · מגילת תענית · 4 סצנות',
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
      subtitle: 'Defiled Altar stones stored in Beis HaMoked, a new whole-stone Altar whitened without iron, an iron-spit Menorah & one sealed cruse burning eight days',
      badge: 'Middos 1:6, 3:4 · Avodah Zarah 52b · Shabbos 21b · Menachos 28b · 7 Scenes',
    },
    he: {
      title: 'טיהור המקדש בידי החשמונאים ונס פך השמן',
      subtitle: 'גניזת אבני המזבח בבית המוקד, בניין מזבח אבנים שלמות בלא ברזל, הדלקת מנורת שפודי הברזל מפך חתום אחד ונס שמונת ימי החנוכה',
      badge: 'מדות א׳, ו׳; ג׳, ד׳ · עבודה זרה נ״ב ע״ב · שבת כ״א ע״ב · מנחות כ״ח ע״ב · 7 סצנות',
    },
  },
  {
    id: 'yochanan_bas_kol',
    group: 'bayis_sheni_ezra',
    en: {
      title: 'Yochanan Kohen Gadol & the Bas Kol From Kodesh HaKodashim',
      subtitle: 'A voice in Aramaic tells the Kohen Gadol of a distant victory & the hour he marks proves exact',
      badge: 'Sotah 33a · 4 Scenes',
    },
    he: {
      title: 'יוחנן כהן גדול ובת הקול מקודש הקודשים',
      subtitle: 'בת קול בלשון ארמי מבשרת לכהן גדול על ניצחון רחוק, והשעה שצוינה מתבררת כמדויקת',
      badge: 'סוטה ל״ג · 4 סצנות',
    },
  },
  {
    id: 'esrog_nisuch',
    group: 'bayis_sheni_ezra',
    en: {
      title: 'The Rain of Esrogim — Water Libation on Sukkos',
      subtitle: 'A Tzeduki Kohen pours the Shiloach water onto his feet at the Altar — and all Israel pelts him with esrogim',
      badge: 'Sukkah 4:9 · 48b · Tosefta 3:16 · 6 Scenes',
    },
    he: {
      title: 'ניסוך המים וגשם האתרוגים בסוכות',
      subtitle: 'כהן צדוקי שופך את מי השילוח על רגליו בראש המזבח — וכל העם רוגמים אותו באתרוגיהם',
      badge: 'סוכה ד׳, ט׳ · מ״ח ע״ב · תוספתא ג׳, ט״ז · 6 סצנות',
    },
  },
  {
    id: 'choni_hameagel_rain',
    group: 'bayis_sheni_ezra',
    en: {
      title: 'Choni HaMe’agel & the Rain Prayer',
      subtitle: 'When no rain falls he draws a circle, stands inside it and pleads like a son before his father until the rain comes',
      badge: 'Ta’anis 23a · 4 Scenes',
    },
    he: {
      title: 'חוני המעגל ותפילת הגשמים',
      subtitle: 'כשאין יורדים גשמים הוא עג עוגה, עומד בתוכה ומתחנן כבן לפני אביו עד שיורדים גשמי ברכה',
      badge: 'תענית כ״ג · 4 סצנות',
    },
  },
  {
    id: 'nikanor_doors',
    group: 'bayis_sheni',
    en: {
      title: 'The Miracle of Nikanor’s Bronze Doors',
      subtitle: 'Brought from Alexandria, rescued from the storm at Akko harbor & shining like pure gold atop the fifteen steps',
      badge: 'Yoma 38a · 4 Scenes',
    },
    he: {
      title: 'נס דלתות ניקנור',
      subtitle: 'דלתות הנחושת מאלכסנדריה שניצלו מן הסערה בים, עלו בנמל עכו וזהרו כזהב בראש חמש עשרה המעלות',
      badge: 'יומא ל״ח · 4 סצנות',
    },
  },
  {
    id: 'ben_katin_kiyor_wheel',
    group: 'bayis_sheni',
    en: {
      title: 'Ben Katin’s Twelve-Spigot Kiyor & Immersion Wheel',
      subtitle: 'Twelve Kohanim wash at once, and a wooden wheel lowers the Kiyor at dusk so that its water stays fit',
      badge: 'Yoma 37a · 4 Scenes',
    },
    he: {
      title: 'שנים עשר דדי הכיור והמוכני של בן קטין',
      subtitle: 'שנים עשר כהנים מקדשים ידיהם ורגליהם בבת אחת, וגלגל של עץ מוריד את הכיור עם חשכה כדי שלא ייפסלו מימיו',
      badge: 'יומא ל״ז · 4 סצנות',
    },
  },
  {
    id: 'terumas_hadeshen_payis',
    group: 'bayis_sheni',
    en: {
      title: 'The Terumas HaDeshen Race & the Payis in Lishkas HaGazis',
      subtitle: 'Kohanim race up the Kevesh before dawn, one falls & breaks his leg, and Beis Din has the Payis decide instead',
      badge: 'Yoma 2:1–2 · 4 Scenes',
    },
    he: {
      title: 'תרומת הדשן וייסוד הפיס בלשכת הגזית',
      subtitle: 'כהנים רצים בכבש לפני עלות השחר, אחד נופל ונשברת רגלו, ובית דין מתקינים שלא יתרמו אלא בפיס',
      badge: 'יומא ב׳, א׳–ב׳ · 4 סצנות',
    },
  },
  {
    id: 'beis_garmu_avtinas',
    group: 'bayis_sheni',
    en: {
      title: 'Beis Garmu & Beis Avtinas: Sacred Craft',
      subtitle: 'Loaves that do not break, smoke that rises straight as a rod & two families who stay above suspicion',
      badge: 'Yoma 38a · 4 Scenes',
    },
    he: {
      title: 'בית גרמו ובית אבטינס — אומני הקודש',
      subtitle: 'לחם שאינו נשבר, עשן שעולה כמקל ושתי משפחות הנקיות מה׳ ומישראל',
      badge: 'יומא ל״ח · 4 סצנות',
    },
  },
  {
    id: 'omer_night_harvest',
    group: 'bayis_sheni',
    en: {
      title: 'The Omer Night Harvest & Shtei HaLechem',
      subtitle: 'Barley is cut at night, sifted through thirteen sieves and offered, and fifty days later two loaves are waved',
      badge: 'Menachos 65a, 76b · 4 Scenes',
    },
    he: {
      title: 'קציר העומר בלילה ושתי הלחם',
      subtitle: 'השעורים נקצרות בלילה ומנופות בשלוש עשרה נפה, וכעבור חמישים יום מניפים את שתי הלחם',
      badge: 'מנחות ס״ה, ע״ו · 4 סצנות',
    },
  },
  {
    id: 'ten_miracles_mikdash',
    group: 'bayis_sheni',
    en: {
      title: 'The Ten Open Miracles of the Beis HaMikdash',
      subtitle: 'Smoke that the wind cannot scatter, fire that rain cannot put out & room for everyone to bow',
      badge: 'Avos 5:5 · Yoma 21a–b · 4 Scenes',
    },
    he: {
      title: 'עשרה ניסים שנעשו לאבותינו בבית המקדש',
      subtitle: 'עשן שהרוח אינה מפזרת, אש שהגשמים אינם מכבים, ומקום לכל אדם להשתחוות',
      badge: 'אבות ה׳, ה׳ · יומא כ״א · 4 סצנות',
    },
  },
  {
    id: 'nikanor_metzora_threshold',
    group: 'bayis_sheni',
    en: {
      title: 'Sha’ar Nikanor & the Threshold of Purification',
      subtitle: 'A healed metzora climbs the fifteen steps, stands in the gate while the Kohen stands inside & returns to his family',
      badge: 'Negaim 14 · Sotah 7a · 4 Scenes',
    },
    he: {
      title: 'שער ניקנור וסף טהרת המצורע',
      subtitle: 'המצורע שנרפא עולה בחמש עשרה המעלות, עומד בשער והכהן מבפנים, וחוזר טהור אל משפחתו',
      badge: 'נגעים י״ד · סוטה ז׳ · 4 סצנות',
    },
  },
  {
    id: 'tzitz_choshen_vestments',
    group: 'bayis_sheni',
    en: {
      title: 'The Tzitz & Choshen: Eight Golden Vestments',
      subtitle: 'Eight garments that atone, twelve tribal stones over the heart, a golden plate on the forehead & bells on the Me’il',
      badge: 'Shemos 28 · Zevachim 88b · 4 Scenes',
    },
    he: {
      title: 'הציץ והחושן — שמונה בגדי זהב של הכהן הגדול',
      subtitle: 'שמונה בגדים המכפרים, שתים עשרה אבני השבטים על הלב, ציץ הזהב על המצח ופעמוני המעיל',
      badge: 'שמות כ״ח · זבחים פ״ח · 4 סצנות',
    },
  },
  {
    id: 'sefiras_hashekel_vault',
    group: 'bayis_sheni',
    en: {
      title: 'Sefiras HaShekel & Terumas HaLishkah',
      subtitle: 'The call goes out in Adar, three baskets are filled for Jews near and far & every giver has an equal share in the Tamid',
      badge: 'Shekalim 1, 3 · Shemos 30 · 4 Scenes',
    },
    he: {
      title: 'מחצית השקל ותרומת הלשכה',
      subtitle: 'באדר משמיעים על השקלים, שלוש קופות נתרמות בשם הקרובים והרחוקים, ולכולם חלק שווה בקורבן התמיד',
      badge: 'שקלים א׳, ג׳ · שמות ל׳ · 4 סצנות',
    },
  },
  {
    id: 'dir_haeitzim_aron',
    group: 'bayis_sheni',
    en: {
      title: 'The Raised Flagstone in Lishkas Dir HaEitzim',
      subtitle: 'A Kohen sorting wood for the Altar notices one unusual floor stone & the place of the hidden Aron stays a secret',
      badge: 'Shekalim 6:1–2 · 4 Scenes',
    },
    he: {
      title: 'האבן המשונה בלשכת דיר העצים',
      subtitle: 'כהן הבודק עצים למערכה מבחין באבן משונה ברצפה, וסוד מקומו של הארון הגנוז נשמר',
      badge: 'שקלים ו׳, א׳–ב׳ · 4 סצנות',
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
      badge: 'פרה ג׳, ו׳–ט׳ · 4 סצנות',
    },
  },
  {
    id: 'hillel_pesach_shabbos',
    group: 'bayis_sheni',
    en: {
      title: 'Hillel & the Korban Pesach on Shabbos',
      subtitle: 'Erev Pesach falls on Shabbos, Hillel brings three proofs & the people of Israel carry their knives in the lambs’ wool',
      badge: 'Pesachim 66a–b · Tosefta 4 · 4 Scenes',
    },
    he: {
      title: 'הלל הזקן וקרבן פסח הדוחה שבת',
      subtitle: 'ערב פסח חל בשבת, הלל מביא שלוש ראיות, וישראל תוחבים את הסכין בצמר הטלה',
      badge: 'פסחים ס״ו · תוספתא ד׳ · 4 סצנות',
    },
  },
  {
    id: 'hillel_simchas_hashoevah',
    group: 'bayis_sheni',
    en: {
      title: 'Hillel’s Simchas Beis HaSho’evah: “If I Am Here, All Are Here!”',
      subtitle: 'Four golden lampstands light the night, torches circle the court & Hillel teaches where the heart leads the feet',
      badge: 'Sukkah 53a · 4 Scenes',
    },
    he: {
      title: 'הלל הזקן בשמחת בית השואבה — ״אם אני כאן הכל כאן״',
      subtitle: 'ארבע מנורות זהב מאירות את הלילה, אבוקות סובבות בעזרה, והלל מלמד לאן הרגליים מוליכות את האוהב',
      badge: 'סוכה נ״ג · 4 סצנות',
    },
  },
  {
    id: 'bava_ben_buta_semichah',
    group: 'bayis_sheni',
    en: {
      title: 'Bava ben Buta’s 3,000 Sheep & Goats & Semichah on Yom Tov',
      subtitle: 'An elder of Beis Shammai brings a great flock up to the House of Hashem & the halachah is set like Beis Hillel',
      badge: 'Beitzah 20a–b · Chagigah 16b · 4 Scenes',
    },
    he: {
      title: 'בבא בן בוטא — שלושת אלפים צאן וסמיכה ביום טוב',
      subtitle: 'זקן מתלמידי שמאי מעלה צאן רב אל בית ה׳, והלכה נקבעת כבית הלל',
      badge: 'ביצה כ׳ · חגיגה ט״ז ע״ב · 4 סצנות',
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
      subtitle: 'המלך נוטל את הטנא על כתפו בהר הבית ועולה בעזרה עד המזבח לקרוא מקרא ביכורים',
      badge: 'ביכורים ג׳, ד׳ · 4 סצנות',
    },
  },
  {
    id: 'helene_golden_nivreshes',
    group: 'bayis_sheni',
    en: {
      title: 'Helene HaMalkah’s Golden Nivreshes & Sotah Tablet',
      subtitle: 'A golden Nivreshes flashes at sunrise to mark the time of Krias Shema & a golden tablet holds Parashas Sotah',
      badge: 'Yoma 37a–b · 4 Scenes',
    },
    he: {
      title: 'נברשת הזהב וטבלת סוטה של הילני המלכה',
      subtitle: 'נברשת זהב שניצוצותיה מודיעים על זמן קריאת שמע, וטבלה של זהב שפרשת סוטה כתובה עליה',
      badge: 'יומא ל״ז · 4 סצנות',
    },
  },
  {
    id: 'ben_kamtzar_yishmael_pabi',
    group: 'bayis_sheni',
    en: {
      title: 'Ben Kamtzar & Yishmael ben Pabi',
      subtitle: 'Four pens write one word, a costly tunic is given to the public & the Sages teach whose memory is for a blessing',
      badge: 'Yoma 35b, 38a–b · Pesachim 57a · 4 Scenes',
    },
    he: {
      title: 'בן קמצר וישמעאל בן פאבי',
      subtitle: 'ארבעה קולמוסים כותבים תיבה אחת, כתונת יקרה נמסרת לציבור, וחכמים מלמדים: ״זכר צדיק לברכה״',
      badge: 'יומא ל״ה ע״ב, ל״ח · פסחים נ״ז ע״א · 4 סצנות',
    },
  },
  {
    id: 'rabbi_yishmael_lifnai',
    group: 'bayis_sheni',
    en: {
      title: 'Rabbi Yishmael ben Elisha Entering Lifnai VeLifnim',
      subtitle: 'Ketores and golden light in Kodesh HaKodashim & a prayer that mercy prevail for Israel',
      badge: 'Berachos 7a · 4 Scenes',
    },
    he: {
      title: 'רבי ישמעאל בן אלישע — ״ישמעאל בני ברכני״',
      subtitle: 'קטורת ואור זהוב בקודש הקודשים, ותפילה שיגברו הרחמים על ישראל',
      badge: 'ברכות ז׳ · 4 סצנות',
    },
  },
  {
    id: 'yehoshua_ben_gamla_kalpi',
    group: 'bayis_sheni',
    en: {
      title: 'Yehoshua ben Gamla’s Golden Kalpi Lots',
      subtitle: 'Golden lots replace the boxwood ones for Yom Kippur, and teachers are placed in every town so that Torah is not forgotten',
      badge: 'Yoma 37a · 4 Scenes',
    },
    he: {
      title: 'גורלות הזהב בקלפי של יהושע בן גמלא',
      subtitle: 'גורלות של זהב במקום גורלות אשכרוע ליום הכיפורים, ומלמדי תינוקות בכל עיר כדי שלא תשתכח תורה מישראל',
      badge: 'יומא ל״ז · 4 סצנות',
    },
  },
  {
    id: 'nakdimon_twelve_cisterns',
    group: 'bayis_sheni',
    en: {
      title: 'Nakdimon ben Gurion & the Twelve Water Cisterns',
      subtitle: 'He borrows water for the festival pilgrims, prays in the Beis HaMikdash, and rain falls before the sun breaks through',
      badge: 'Ta’anis 19b–20a · Avos deRabbi Nosson 6 · 4 Scenes',
    },
    he: {
      title: 'נקדימון בן גוריון ושנים־עשר מעיינות המים',
      subtitle: 'הוא לווה מים לעולי הרגל ומתפלל בבית המקדש, הגשמים יורדים והחמה זורחת בעבורו',
      badge: 'תענית י״ט–כ׳ · אבות דרבי נתן ו׳ · 4 סצנות',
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
    id: 'kamtza_bar_kamtza',
    group: 'bayis_sheni',
    en: {
      title: 'Kamtza & Bar Kamtza’s Blemished Offering',
      subtitle: 'A hidden blemish in the emperor’s calf, a painful debate beside Lishkas HaGazis & a call to love every fellow Jew',
      badge: 'Gittin 55b–56a · Yoma 9b · 4 Scenes',
    },
    he: {
      title: 'קמצא ובר קמצא — קרבן בעל מום',
      subtitle: 'מום נסתר בעגל הקיסר, הכרעה קשה סמוך ללשכת הגזית וקריאה לאהבת ישראל',
      badge: 'גיטין נ״ה–נ״ו · יומא ט׳ ע״ב · 4 סצנות',
    },
  },
  {
    id: 'yochanan_ben_zakkai_doors',
    group: 'bayis_sheni',
    en: {
      title: 'Rabban Yochanan ben Zakkai & the Doors Opening Themselves',
      subtitle: 'The Heichal’s doors swing open in warning, a Sage asks for Yavneh & Torah carries Israel to the Third House',
      badge: 'Yoma 39b · Gittin 56 · 4 Scenes',
    },
    he: {
      title: 'רבן יוחנן בן זכאי — דלתות ההיכל שנפתחו מאליהן',
      subtitle: 'דלתות ההיכל נפתחות לאות אזהרה, רבן יוחנן מבקש את יבנה, והתורה מוליכה את ישראל אל הבית השלישי',
      badge: 'יומא ל״ט · גיטין נ״ו · 4 סצנות',
    },
  },
  {
    id: 'rabbi_akiva_promise',
    group: 'third_temple',
    en: {
      title: 'Rabbi Akiva’s Laughter & The Third Temple Promise',
      subtitle: 'From the fox on the ruined mount of Makkos 24b to Yechezkel’s 500×500 amah Third Temple & its living spring',
      badge: 'Makkos 24b · 4 Scenes',
    },
    he: {
      title: 'צחוקו של רבי עקיבא והבטחת הבית השלישי',
      subtitle: 'מהשועל היוצא מבית קודש הקודשים במכות כ״ד ע״ב אל הבטחת הנביאים והמקדש העתיד',
      badge: 'מכות כ״ד ע״ב · 4 סצנות',
    },
  },
  {
    id: 'yechezkel_measuring_reed',
    group: 'third_temple',
    en: {
      title: 'Yechezkel’s Vision of the Measuring Guide & Six-Amah Reed',
      subtitle: 'A guide of light measures the gates, chambers and inner court & Yechezkel writes the design before Israel’s eyes',
      badge: 'Yechezkel 40–43 · 4 Scenes',
    },
    he: {
      title: 'חזון יחזקאל — המודד וקנה המידה של שש אמות',
      subtitle: 'מודד של אור מודד את השערים, התאים והחצר הפנימית, ויחזקאל כותב את צורת הבית לעיני ישראל',
      badge: 'יחזקאל מ׳–מ״ג · 4 סצנות',
    },
  },
  {
    id: 'shechinah_return',
    group: 'third_temple',
    en: {
      title: 'The Return of the Shechinah & The Sealed Eastern Gate',
      subtitle: 'Yechezkel’s prophecy fulfilled — the Glory of Hashem returns from the east, fills the Third House, and the gate facing east stays shut',
      badge: 'Yechezkel 43–44 · 4 Scenes',
    },
    he: {
      title: 'שוב כבוד ה׳ אל הבית השלישי והשער הסגור',
      subtitle: 'נבואת יחזקאל מתקיימת — כבוד ה׳ שב מדרך הקדים, ממלא את הבית השלישי, והשער הפונה קדים נשאר סגור',
      badge: 'יחזקאל מ״ג–מ״ד · 4 סצנות',
    },
  },
  {
    id: 'nasi_shabbos_gate_yechezkel',
    group: 'third_temple',
    en: {
      title: 'The Nasi’s Shabbos & Rosh Chodesh Gate Offering',
      subtitle: 'The inner eastern gate opens on Shabbos and Rosh Chodesh, the Nasi bows at its threshold & the people cross from north to south',
      badge: 'Yechezkel 46 · 4 Scenes',
    },
    he: {
      title: 'השער הפנימי ועולת הנשיא בשבת ובראש חודש',
      subtitle: 'השער המזרחי הפנימי נפתח בשבת ובראש חודש, הנשיא משתחווה על מפתנו, והעם עוברים מצפון לדרום',
      badge: 'יחזקאל מ״ו · 4 סצנות',
    },
  },
  {
    id: 'yechezkel_healing_river',
    group: 'third_temple',
    en: {
      title: 'The River of Healing Flowing to the Dead Sea',
      subtitle: 'A thread of water from beneath the threshold becomes a great river, fruit trees line its banks & the Salt Sea is healed',
      badge: 'Yechezkel 47 · 4 Scenes',
    },
    he: {
      title: 'נהר המרפא היוצא מן המקדש אל ים המלח',
      subtitle: 'חוט של מים מתחת מפתן הבית נעשה נחל גדול, עצי פרי על שתי גדותיו וים המלח נרפא',
      badge: 'יחזקאל מ״ז · 4 סצנות',
    },
  },
  {
    id: 'kibbutz_galuyos_birkas_kohanim',
    group: 'third_temple',
    en: {
      title: 'Kibbutz Galuyos & The Eternal Birkas Kohanim',
      subtitle: 'Israel gathers from every corner of the earth, the Kohanim bless the people from the Ulam steps & the House of prayer stands in light',
      badge: 'Bamidbar 6 · Yeshayahu 56 · 4 Scenes',
    },
    he: {
      title: 'קיבוץ גלויות וברכת כהנים הנצחית',
      subtitle: 'ישראל מתקבצים מארבע כנפות הארץ, הכהנים מברכים את העם ממעלות האולם, ובית התפילה עומד באור',
      badge: 'במדבר ו׳ · ישעיהו נ״ו · 4 סצנות',
    },
  },
  {
    id: 'asarah_beteves',
    group: 'arba_tzomos',
    en: {
      title: 'Tenth of Teves: The Siege of Jerusalem',
      subtitle: 'Shofar alarm, Yirmiyahu’s call to teshuvah, the enduring Tamid, the Broad Wall & Zecharyah’s joy',
      badge: 'Melachim II 25 · 6 Scenes',
    },
    he: {
      title: 'עשרה בטבת — המצור על ירושלים',
      subtitle: 'תקיעת הצופים, קריאת ירמיהו לתשובה, התמיד הנמשך, החומה הרחבה ושמחת זכריה',
      badge: 'מלכים ב׳ כ״ה · 6 סצנות',
    },
  },
  {
    id: 'shivah_asar_betammuz',
    group: 'arba_tzomos',
    en: {
      title: 'Seventeenth of Tammuz: The Walls Are Breached',
      subtitle: 'The Luchos and their fragments rest together, the wall is breached, the Tamid ceases & the gates open again',
      badge: 'Taanis 4:6 · 4 Scenes',
    },
    he: {
      title: 'שבעה עשר בתמוז — הובקעה העיר',
      subtitle: 'הלוחות ושבריהם מונחים יחד, החומה נפרצת, התמיד בטל והשערים נפתחים מחדש',
      badge: 'תענית ד׳, ו׳ · 4 סצנות',
    },
  },
  {
    id: 'tishah_beav',
    group: 'arba_tzomos',
    en: {
      title: 'Tishah BeAv: Two Destructions and an Unbroken Promise',
      subtitle: 'Smoke over Shlomo’s House, the keys returned to Heaven, the enduring Kotel & the joy of Jerusalem',
      badge: 'Taanis 29a–30b · 4 Scenes',
    },
    he: {
      title: 'תשעה באב — שני החורבנות והבטחה שלא פסקה',
      subtitle: 'עשן מעל בית שלמה, המפתחות המושבים לשמים, הכותל העומד על תילו ושמחת ירושלים',
      badge: 'תענית כ״ט–ל׳ · 4 סצנות',
    },
  },
  {
    id: 'tzom_gedalyah',
    group: 'arba_tzomos',
    en: {
      title: 'Tzom Gedalyah: The Last Ember and the Return to Zion',
      subtitle: 'Pilgrims bring Minchah to a ruined mount, the last ember goes out & the returning exiles light the altar again',
      badge: 'Yirmiyahu 40–41 · Ezra 3 · 4 Scenes',
    },
    he: {
      title: 'צום גדליה — הגחלת האחרונה ושיבת ציון',
      subtitle: 'עולים נושאים מנחה אל ההר החרב, הגחלת האחרונה כבתה ושבי ציון מחדשים את אש המזבח',
      badge: 'ירמיהו מ׳–מ״א · עזרא ג׳ · 4 סצנות',
    },
  },
];

export interface GlideWaypointAmos {
  /** Elapsed seconds from start of the glide. */
  readonly t: number;
  readonly pos: Vec3;
  readonly target: Vec3;
  readonly fov: number;
  /** The place is on the surveyed Mount of today or before it, which keeps its size. All other places grow with the amah. */
  readonly surveyed?: boolean;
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

/**
 * Pilgrim's Ascent eye-level glides, all in amos. Every `pos.y` is the walkable floor under that point plus
 * `PILGRIM_EYE`, measured against the same ground the walker uses (`groundElevationAt` / `WalkGround.floor` in
 * `flythrough.ts`): the Double Huldah tunnel treads, the 6-amah Ezras Nashim deck, the 15 Maalos and the Azarah.
 * The routes keep to places a walker can stand (gates, stair lanes and bays, not through walls or the centre pier).
 * Each route was checked along its whole Catmull-Rom curve (as `playGlide` in `flythrough.ts` plays it): at least 1.4 m (2.92 amos)
 * above the floor everywhere, and clear of walls, piers and tunnel vaults. Re-check after any change to a floor or a gate.
 */
const pilgrimsAscentWaypoints = (era: TempleEraId, existingPlatformOn = true): readonly GlideWaypointAmos[] => {
  if (era === 'bayis_sheni') {
    // 22-second eye-level ascent: Southern Steps (y -48 → -25) → east bay of the Double Huldah Gate (hall at y -25.4, then one
    // even climb of 12° to the esplanade at y 0.035) → across Har HaBayis → through the south gate of Ezras Nashim
    // (floor 6) → the 15 Maalos up to the Azarah (floor 16) → Bein HaUlam VeLaMizbeach looking up the 100-amah Heichal.
    return [
      { t: 0, pos: [-92.4, -44.85, 575], target: [-93.6, -15.1, 525], fov: 62 },
      { t: 0.35, pos: [-92.7, -42.24, 562], target: [-93.9, -12, 512], fov: 62 },
      { t: 0.59, pos: [-92.9, -41.11, 553], target: [-94.1, -12, 503], fov: 62 },
      { t: 0.7, pos: [-93, -39.59, 549], target: [-94.2, -12, 499], fov: 62 },
      { t: 0.81, pos: [-93.1, -37.52, 545], target: [-94.3, -12, 495], fov: 62 },
      { t: 1, pos: [-93.3, -34.4, 538], target: [-94.5, -12, 488], fov: 62 },
      { t: 1.21, pos: [-93.5, -30.25, 530], target: [-94.7, -10.5, 480], fov: 62 },
      { t: 1.48, pos: [-93.7, -25.07, 520], target: [-94.9, -8.4, 470], fov: 62 },
      { t: 1.63, pos: [-93.8, -21.96, 514.5], target: [-95.1, -5.2, 464.5], fov: 62 },
      { t: 1.8, pos: [-94, -21.96, 508], target: [-95.2, -9.2, 458], fov: 61 },
      { t: 2.02, pos: [-94.2, -21.96, 500], target: [-95.4, -6.1, 450], fov: 61 },
      { t: 2.34, pos: [-94.5, -21.96, 488], target: [-95.7, -2.9, 438], fov: 61 },
      { t: 2.55, pos: [-94.7, -20.54, 480], target: [-95.9, -2.9, 430], fov: 61 },
      { t: 2.82, pos: [-94.9, -18.42, 470], target: [-96.1, 0.3, 420], fov: 61 },
      { t: 3.23, pos: [-95.3, -15.25, 455], target: [-96.5, 3.5, 405], fov: 61 },
      { t: 3.63, pos: [-95.6, -12.07, 440], target: [-96.9, 6.6, 390], fov: 61 },
      { t: 4.03, pos: [-96, -8.89, 425], target: [-97.2, 8.7, 375], fov: 61 },
      { t: 4.44, pos: [-96.4, -5.71, 410], target: [-97.6, 9.5, 360], fov: 61 },
      { t: 4.84, pos: [-96.7, -2.54, 395], target: [-98, 9.5, 345], fov: 61 },
      { t: 5.24, pos: [-97.1, 0.63, 380], target: [-98.3, 9.5, 330], fov: 61 },
      { t: 5.51, pos: [-97.4, 2.75, 370], target: [-98.6, 9.5, 320], fov: 61 },
      { t: 5.67, pos: [-97.5, 3.48, 364], target: [-98.7, 9.5, 314], fov: 60 },
      { t: 5.84, pos: [-97.6, 3.48, 358], target: [-98.9, 9.5, 308], fov: 60 },
      { t: 6.07, pos: [-93.3, 3.48, 349.3], target: [-41, 10, 326], fov: 59 },
      { t: 6.89, pos: [-67, 3.48, 326], target: [-15, 10, 301], fov: 58 },
      { t: 7.57, pos: [-37.9, 3.48, 323.9], target: [6, 10, 280], fov: 58 },
      { t: 11.44, pos: [83.3, 3.48, 206], target: [122, 10, 166], fov: 58 },
      { t: 11.76, pos: [95.8, 3.48, 202.2], target: [132, 10, 156], fov: 58 },
      { t: 12.3, pos: [112, 3.48, 186.1], target: [144, 10, 137], fov: 57 },
      { t: 12.62, pos: [114.7, 3.48, 173.3], target: [148, 10, 125], fov: 57 },
      { t: 13.49, pos: [140, 3.48, 145.7], target: [166, 10, 94], fov: 57 },
      { t: 14.38, pos: [156.4, 3.48, 112.6], target: [170, 12, 65], fov: 56 },
      { t: 14.7, pos: [164, 3.48, 101.7], target: [170, 12, 51], fov: 56 },
      { t: 15.01, pos: [169.9, 3.48, 90.1], target: [170, 12, 37], fov: 56 },
      { t: 15.37, pos: [178.9, 3.48, 78], target: [170, 12, 21], fov: 56 },
      { t: 15.51, pos: [173.8, 3.49, 75.8], target: [170, 12, 17], fov: 56 },
      { t: 15.6, pos: [173, 3.49, 72.1], target: [170, 12, 13], fov: 56 },
      { t: 15.74, pos: [170, 5.54, 67.4], target: [167, 15, 9], fov: 56 },
      { t: 17.02, pos: [169.6, 5.98, 11.6], target: [118, 16, 0], fov: 56 },
      { t: 17.12, pos: [167, 8.54, 8.6], target: [112, 16, 0], fov: 56 },
      { t: 17.26, pos: [166.7, 8.8, 2.7], target: [108, 16, 0], fov: 56 },
      { t: 17.3, pos: [165.3, 9.48, 1.3], target: [106, 16, 0], fov: 56 },
      { t: 17.35, pos: [163.9, 9.48, 0], target: [104, 16, 0], fov: 56 },
      { t: 18.77, pos: [101.9, 9.48, 0], target: [42, 16, 0], fov: 57 },
      { t: 19.5, pos: [69.9, 9.48, 0], target: [15, 24, -6], fov: 58 },
      { t: 19.86, pos: [53.9, 9.48, 0], target: [3, 26, -18], fov: 58 },
      { t: 20.04, pos: [45.9, 9.48, 0], target: [-5, 26, -18], fov: 58 },
      { t: 20.13, pos: [41.9, 9.6, 0], target: [-9, 26, -18], fov: 58 },
      { t: 20.26, pos: [37.9, 13.42, 0], target: [-15, 26, -18], fov: 58 },
      { t: 20.32, pos: [35.9, 15.42, 0], target: [-17, 26, -18], fov: 59 },
      { t: 20.38, pos: [33.9, 16.94, 0], target: [-19, 26, -18], fov: 59 },
      { t: 20.42, pos: [31.9, 16.94, 0], target: [-21, 26, -18], fov: 59 },
      { t: 20.7, pos: [21.1, 16.98, -3], target: [-30, 26, -13], fov: 59 },
      { t: 20.92, pos: [13.1, 17.8, -7.9], target: [-30, 27, -3], fov: 59 },
      { t: 21.07, pos: [8.9, 19.48, -12.1], target: [-33, 29, 2], fov: 60 },
      { t: 21.25, pos: [3.2, 19.48, -17.8], target: [-36, 33, 2], fov: 60 },
      { t: 21.38, pos: [-2.7, 19.48, -18], target: [-38, 36, 2], fov: 60 },
      { t: 22.01, pos: [-30, 19.48, -17.3], target: [-47, 57, 1], fov: 61 },
      { t: 22.5, pos: [-33, 19.48, 3], target: [-51, 66, 0], fov: 62 },
    ];
  }
  if (era === 'bayis_rishon') {
    // Kidron stairway up to the terrace (y -3.5), the Har HaBayis court (y 0) and round the Mizbeach to the Ulam.
    return [
      { t: 0, pos: [380, -77.92, -38.5], target: [333, -34, -36], fov: 60 },
      { t: 0.36, pos: [373, -72.51, -35.5], target: [325, -29, -36], fov: 60 },
      { t: 4.05, pos: [281, -1.4, -35.5], target: [253, 9, -5], fov: 58 },
      { t: 4.12, pos: [279, -0.06, -35.5], target: [251, 10, -5], fov: 58 },
      { t: 4.19, pos: [277, -0.06, -35.5], target: [249, 10, -5], fov: 58 },
      { t: 4.49, pos: [269, -0.06, -37.7], target: [239, 10, -5], fov: 58 },
      { t: 4.87, pos: [266.3, -0.06, -26.8], target: [227, 10, -5], fov: 58 },
      { t: 5.43, pos: [263, -0.06, -10.2], target: [209, 10, -5], fov: 58 },
      { t: 5.66, pos: [262.3, 0.16, -7.3], target: [203, 10, -5], fov: 58 },
      { t: 5.99, pos: [253.3, 3.44, -5], target: [193, 11, -5], fov: 58 },
      { t: 6.18, pos: [247.3, 3.44, -5], target: [187, 10, -5], fov: 58 },
      { t: 9.16, pos: [153.8, 3.44, -3.8], target: [100, 10, 7], fov: 57 },
      { t: 9.86, pos: [137.5, 3.44, 10], target: [78, 10, 7], fov: 56 },
      { t: 10.8, pos: [109.2, 3.44, 7.6], target: [48, 10, 7], fov: 56 },
      { t: 13.27, pos: [32.4, 3.47, 5.4], target: [-23, 10, -11], fov: 57 },
      { t: 13.52, pos: [24.9, 3.5, 4], target: [-26, 10, -6], fov: 57 },
      { t: 13.65, pos: [20.9, 3.5, 4], target: [-26, 10, -2], fov: 57 },
      { t: 14.03, pos: [10.1, 3.5, 1.1], target: [-34, 10, 6], fov: 57 },
      { t: 14.35, pos: [3, 3.5, -6], target: [-37, 10, 7], fov: 57 },
      { t: 14.54, pos: [-1.2, 3.5, -10.2], target: [-39, 10, 6], fov: 57 },
      { t: 14.66, pos: [-4.9, 3.5, -11], target: [-42, 11, 6], fov: 57 },
      { t: 15.34, pos: [-26, 3.5, -10.1], target: [-59, 18, 2], fov: 58 },
      { t: 15.72, pos: [-28.7, 3.5, 0.7], target: [-66, 21, 0], fov: 58 },
      { t: 16, pos: [-35, 3.5, 7], target: [-68, 22, 0], fov: 58 },
    ];
  }
  if (era === 'bayis_sheni_ezra') {
    // Kidron stairway, the court (y 0), the Ezras Nashim deck (floor 6) and the 15 Maalos to the Azarah (floor 16).
    return [
      { t: 0, pos: [374, -73.28, -38.5], target: [327, -29, -42], fov: 60 },
      { t: 0.36, pos: [367, -67.87, -41.5], target: [319, -24, -42], fov: 60 },
      { t: 3.76, pos: [281, -1.4, -41.5], target: [248, 10, -6], fov: 58 },
      { t: 3.83, pos: [279, -0.06, -41.5], target: [246, 11, -6], fov: 58 },
      { t: 3.89, pos: [277, -0.06, -41.5], target: [244, 10, -6], fov: 58 },
      { t: 4.34, pos: [265.9, -0.06, -34.4], target: [238, 10, -4], fov: 58 },
      { t: 4.77, pos: [261, -0.06, -22.5], target: [231, 10, 0], fov: 58 },
      { t: 5.08, pos: [261, -0.06, -12.5], target: [221, 10, 0], fov: 58 },
      { t: 5.28, pos: [259.6, 0.76, -7.1], target: [215, 10, 0], fov: 58 },
      { t: 5.34, pos: [258.2, 1.4, -5.7], target: [213, 10, 0], fov: 58 },
      { t: 5.47, pos: [254.2, 3.16, -5.5], target: [209, 10, 0], fov: 58 },
      { t: 5.6, pos: [250.2, 3.46, -5.5], target: [203, 10, 0], fov: 58 },
      { t: 6.04, pos: [237.3, 3.48, -8.2], target: [191, 10, 0], fov: 58 },
      { t: 6.2, pos: [238, 3.48, -6.3], target: [185, 10, 0], fov: 58 },
      { t: 6.48, pos: [237.5, 3.48, 0], target: [177, 10, 0], fov: 58 },
      { t: 7.54, pos: [203.5, 3.48, 0], target: [143, 16, 0], fov: 57 },
      { t: 8.55, pos: [171.5, 4.93, 0], target: [113, 16, 2], fov: 57 },
      { t: 8.78, pos: [165.5, 9.48, 0], target: [106, 17, 5], fov: 57 },
      { t: 8.9, pos: [161.5, 9.48, 0], target: [102, 16, 5], fov: 57 },
      { t: 10.46, pos: [112.5, 9.48, 2.5], target: [55, 16, 3], fov: 56 },
      { t: 11.38, pos: [85.6, 9.48, 3.7], target: [28, 23, 0], fov: 56 },
      { t: 12.23, pos: [58.8, 9.48, 3], target: [7, 26, -13], fov: 57 },
      { t: 12.66, pos: [45, 9.48, 3], target: [-5, 26, -18], fov: 58 },
      { t: 12.79, pos: [41, 9.48, 3], target: [-9, 26, -18], fov: 58 },
      { t: 12.88, pos: [38, 12.44, 3], target: [-12, 26, -18], fov: 58 },
      { t: 12.94, pos: [36, 14.44, 3], target: [-14, 26, -18], fov: 58 },
      { t: 12.98, pos: [34.8, 15.44, 3], target: [-16, 26, -18], fov: 58 },
      { t: 13.07, pos: [32.8, 16.94, 3], target: [-18, 26, -18], fov: 58 },
      { t: 13.15, pos: [31.2, 16.94, 2.2], target: [-20, 26, -18], fov: 58 },
      { t: 13.22, pos: [29.7, 16.94, 0.7], target: [-22, 26, -18], fov: 58 },
      { t: 13.29, pos: [28, 16.98, 0], target: [-24, 27, -18], fov: 58 },
      { t: 13.35, pos: [26, 16.98, 0], target: [-28, 26, -18], fov: 58 },
      { t: 13.79, pos: [15.8, 17.01, -9], target: [-31, 26, -5], fov: 58 },
      { t: 13.98, pos: [11, 18.91, -12], target: [-33, 27, 1], fov: 58 },
      { t: 14.17, pos: [5.9, 19.48, -14.1], target: [-36, 29, 3], fov: 59 },
      { t: 14.29, pos: [3.1, 19.48, -16.9], target: [-37, 30, 2], fov: 59 },
      { t: 14.42, pos: [-0.5, 19.48, -18], target: [-38, 31, 2], fov: 59 },
      { t: 14.6, pos: [-6.5, 19.48, -18], target: [-40, 33, 2], fov: 59 },
      { t: 15.35, pos: [-29.8, 19.48, -16.2], target: [-48, 43, 1], fov: 59 },
      { t: 16, pos: [-34, 19.48, 3], target: [-51, 48, 0], fov: 60 },
    ];
  }
  if (existingPlatformOn) {
    // Bayis Shlishi seated on today's existing Herodian platform:
    // Southern Steps → east bay of the open Double Huldah Tunnel (hall at y -28.9, then one climb of 12° to the exit at y -3.5) →
    // Herodian esplanade → straight through Outer South Gate (x=0, z=250→200) → Inner South Gate (x=0, z=100→50) →
    // Bein HaUlam VeLaMizbeach gazing straight up the 100-amah Sanctuary!
    // The steps, the tunnel and the esplanade keep their surveyed size at every amah. The gates of the Temple grow with it.
    return [
      { t: 0, pos: [-93.3, -46.05, 582], target: [-94.5, -19.4, 532], fov: 62, surveyed: true },
      { t: 0.31, pos: [-93.5, -44.65, 574], target: [-94.7, -16.3, 524], fov: 62, surveyed: true },
      { t: 0.55, pos: [-93.7, -42.79, 568], target: [-94.9, -15.4, 518], fov: 62, surveyed: true },
      { t: 0.79, pos: [-93.8, -40.56, 562], target: [-95, -15.4, 512], fov: 62, surveyed: true },
      { t: 1.26, pos: [-94.1, -36.56, 550], target: [-95.3, -15.4, 500], fov: 62, surveyed: true },
      { t: 1.65, pos: [-94.4, -33, 540], target: [-95.6, -15.4, 490], fov: 62, surveyed: true },
      { t: 2.04, pos: [-94.6, -29.44, 530], target: [-95.8, -15.4, 480], fov: 62, surveyed: true },
      { t: 2.4, pos: [-94.8, -26.32, 521], target: [-96, -15.4, 471], fov: 62, surveyed: true },
      { t: 2.59, pos: [-94.9, -25.43, 516], target: [-96.2, -15.4, 466], fov: 62, surveyed: true },
      { t: 2.75, pos: [-95, -25.43, 512], target: [-96.3, -19.4, 462], fov: 62, surveyed: true },
      { t: 3.03, pos: [-95.2, -25.43, 505], target: [-96.4, -19.4, 455], fov: 61, surveyed: true },
      { t: 3.62, pos: [-95.6, -25.43, 490], target: [-96.8, -16.6, 440], fov: 61, surveyed: true },
      { t: 4.4, pos: [-96.1, -25.43, 470], target: [-97.3, -13.4, 420], fov: 61, surveyed: true },
      { t: 4.99, pos: [-96.4, -25.43, 455], target: [-97.6, -10.2, 405], fov: 61, surveyed: true },
      { t: 5.31, pos: [-96.6, -25.08, 447], target: [-97.8, -7, 397], fov: 61, surveyed: true },
      { t: 5.78, pos: [-96.9, -22.59, 435], target: [-98.1, -3.9, 385], fov: 61, surveyed: true },
      { t: 6.37, pos: [-97.3, -19.39, 420], target: [-98.5, -0.7, 370], fov: 61, surveyed: true },
      { t: 6.96, pos: [-97.6, -16.19, 405], target: [-98.9, 2.8, 355], fov: 61, surveyed: true },
      { t: 7.55, pos: [-98, -13.01, 390], target: [-99.2, 4.9, 340], fov: 61, surveyed: true },
      { t: 8.14, pos: [-98.4, -9.86, 375], target: [-99.6, 5.9, 325], fov: 61, surveyed: true },
      { t: 8.72, pos: [-98.7, -6.71, 360], target: [-100, 5.9, 310], fov: 61, surveyed: true },
      { t: 9.31, pos: [-99.1, -3.21, 345], target: [-100.3, 5.9, 295], fov: 61, surveyed: true },
      { t: 9.71, pos: [-99.4, -1.11, 335], target: [-100.6, 5.9, 285], fov: 61, surveyed: true },
      { t: 9.98, pos: [-99.5, -0.06, 328], target: [-100.7, 5.9, 278], fov: 60, surveyed: true },
      { t: 10.06, pos: [-99.6, -0.06, 326], target: [-100.8, 5.9, 276], fov: 60, surveyed: true },
      { t: 10.37, pos: [-97, -0.06, 319], target: [-60, 7, 290], fov: 59, surveyed: true },
      { t: 10.8, pos: [-88, -0.06, 314], target: [-36, 7, 284], fov: 58, surveyed: true },
      { t: 13.53, pos: [-40, -0.06, 268], target: [1, 9, 226], fov: 57 },
      { t: 15.23, pos: [1, -0.06, 263.9], target: [0, 10, 204], fov: 56 },
      { t: 15.82, pos: [1, 3.44, 247.9], target: [0, 10, 188], fov: 56 },
      { t: 20.91, pos: [0, 4.41, 106.3], target: [-5, 14, 49], fov: 59 },
      { t: 21.07, pos: [0, 6.33, 102.3], target: [-8, 14, 48], fov: 59 },
      { t: 21.22, pos: [0, 7.44, 98.3], target: [-11, 14, 45], fov: 59 },
      { t: 23.04, pos: [-3.3, 7.44, 49.7], target: [-31, 25, 3], fov: 62 },
      { t: 23.39, pos: [-11.3, 7.44, 44.7], target: [-35, 33, 3], fov: 62 },
      { t: 23.6, pos: [-13, 7.44, 39.5], target: [-38, 38, 2], fov: 63 },
      { t: 24.09, pos: [-16, 7.44, 26.7], target: [-44, 50, 1], fov: 63 },
      { t: 24.24, pos: [-16, 7.44, 22.7], target: [-46, 53, 1], fov: 63 },
      { t: 24.37, pos: [-18.3, 7.44, 19.7], target: [-47, 56, 1], fov: 63 },
      { t: 24.58, pos: [-20.5, 7.44, 14.5], target: [-49, 59, 0], fov: 64 },
      { t: 25, pos: [-25, 7.44, 4.4], target: [-50, 62, 0], fov: 64 },
    ];
  }
  // Bayis Shlishi (classic standalone 500×500 terrace):
  // South Pilgrim Staircase → straight through Outer South Gate (x=0, z=250→200) → Inner South Gate (x=0, z=100→50) → Heichal!
  return [
    { t: 0, pos: [0, -65.79, 444], target: [0, -37, 388], fov: 62 },
    { t: 6.78, pos: [0, -0.36, 280], target: [-1, 10, 221], fov: 57 },
    { t: 7.22, pos: [-1, -0.06, 269], target: [-1, 10, 209], fov: 57 },
    { t: 7.85, pos: [-1, 1.99, 253], target: [0, 10, 197], fov: 56 },
    { t: 7.93, pos: [-1, 2.99, 251], target: [0, 10, 195], fov: 56 },
    { t: 8.16, pos: [-1, 3.44, 245], target: [0, 10, 189], fov: 56 },
    { t: 9.55, pos: [-1, 3.44, 209], target: [0, 10, 153], fov: 57 },
    { t: 9.72, pos: [0, 3.44, 209.2], target: [0, 10, 147], fov: 57 },
    { t: 13.72, pos: [0, 4.91, 105.2], target: [-6, 14, 47], fov: 59 },
    { t: 13.89, pos: [0, 6.91, 101.2], target: [-11, 14, 45], fov: 60 },
    { t: 13.97, pos: [0, 7.44, 99.2], target: [-12, 14, 44], fov: 60 },
    { t: 15.81, pos: [-1.3, 7.44, 51.7], target: [-26, 18, 5], fov: 62 },
    { t: 16.18, pos: [-9.2, 7.44, 46.8], target: [-30, 25, 4], fov: 62 },
    { t: 16.41, pos: [-12, 7.44, 41.9], target: [-33, 30, 3], fov: 62 },
    { t: 16.94, pos: [-15, 7.44, 29.1], target: [-41, 44, 2], fov: 63 },
    { t: 17.32, pos: [-17.7, 7.44, 20.3], target: [-46, 54, 1], fov: 63 },
    { t: 17.85, pos: [-24, 7.44, 8.9], target: [-50, 62, 0], fov: 64 },
    { t: 18, pos: [-24, 7.44, 5], target: [-50, 62, 0], fov: 64 },
  ];
};

const kotelToSanctuaryWaypoints = (): readonly GlideWaypointAmos[] => [
  // 14-second emotional reveal: Kotel prayer-plaza eye level (1.65 m above the excavated plaza at y = -27.5 amos / -13.2 m)
  // looking up the Herodian courses → rising past the western parapet → pulling up & back to reveal the gleaming
  // 100-amah Sanctuary directly above the retaining wall!
  { t: 0, pos: [-382, -24.06, 272], target: [-334, 3.4, 268], fov: 60 },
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
    switchFromEras: ['mishkan', 'shiloh', 'givon'],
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
    switchFromEras: ['mishkan', 'shiloh', 'givon', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni'],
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
    switchFromEras: ['mishkan', 'shiloh', 'givon', 'bayis_rishon', 'bayis_sheni_ezra'],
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
    switchFromEras: ['mishkan', 'shiloh', 'givon', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_shlishi'],
    lighting: 'tamid_afternoon',
    cameraByEra: () => ({
      // On a low tread of the Southern Steps, which has the same height in amos at every size of the amah. The hillside has not.
      pos: [-156, -42 + PILGRIM_EYE, 546],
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
    switchFromEras: ['mishkan', 'shiloh', 'givon'],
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
    switchFromEras: ['mishkan', 'shiloh', 'givon'],
    lighting: 'tamid_morning',
    cameraByEra: (era) => {
      if (era === 'bayis_sheni') {
        return { pos: [288, 16, 6], target: [-54, 42, 0], fov: 50 };
      }
      if (era === 'bayis_rishon') {
        return { pos: [118, 10, 5], target: [-68, 18, 0], fov: 52 };
      }
      return { pos: [228, 14, 0], target: [-52, 44, 0], fov: 50 };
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
    switchFromEras: ['mishkan', 'shiloh', 'givon'],
    lighting: 'twilight',
    sequence: { id: 'sukkos', stage: 1 },
  },
];
