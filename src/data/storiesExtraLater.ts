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
  ezra_water_gate_torah: {
    id: 'ezra_water_gate_torah',
    title: { en: 'Ezra HaSofer’s Public Torah Reading at the Water Gate', he: 'קריאת התורה של עזרא הסופר לפני שער המים' },
    sourceBadge: { en: 'Nechemyah 8:1–18 · Megillah 3a, 31b · Bava Kamma 82a', he: 'נחמיה ח׳, א׳–י״ח · מגילה ג׳ ע״א, ל״א ע״ב · בבא קמא פ״ב ע״א' },
    // The place is discussed in Yoma 69b: Rabbi Eliezer ben Yaakov learns from this verse that the reading is on Har HaBayis, and Rav Chisda says in Ezras Nashim.
    // The story follows Har HaBayis and stands on the open esplanade in the southeast, round [150, 0, 110], outside the Soreg and the Chel.
    // Nechemyah 8:15–16: the branches were cut on the hills outside and brought in. Nothing is planted on Har HaBayis.
    scenes: [
      {
        id: 'ezra_wooden_tower',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'Ezra Stands on the Wooden Tower', he: '״ויעמוד עזרא הסופר על מגדל עץ״' },
        narration: {
          en: 'It is the first of Tishrei, Rosh Hashanah. The whole people gathers as one in the square before the Water Gate and asks Ezra to bring the Torah of Moshe. He stands on a wooden tower made for this day. Men, women and all who can understand listen to him from first light until midday.',
          he: 'באחד לחודש השביעי, ראש השנה, נאספים כל העם ״כאיש אחד אל הרחוב אשר לפני שער המים״ ומבקשים מעזרא להביא את ספר תורת משה. הוא עומד על מגדל עץ ״אשר עשו לדבר״, וקורא ״מן האור עד מחצית היום, נגד האנשים והנשים והמבינים״.',
        },
        citation: { en: 'Nechemyah 8:1–4 · Yoma 69b', he: 'נחמיה ח׳, א׳–ד׳ · יומא ס״ט ע״ב' },
        sourceId: 'hakhel_bimah',
        glide: [
          { t: 0, pos: [171, 10, 132], target: [150, 4.6, 110], fov: 54 },
          { t: 8, pos: [160.2, 9.1, 115.9], target: [150, 6.5, 110], fov: 46 },
        ],
      },
      {
        id: 'ezra_amen_translation',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: '“Amen, Amen!”', he: '״ויענו כל העם אמן אמן״' },
        narration: {
          en: 'Ezra opens the Sefer Torah before everyone’s eyes, and the whole people stands. He blesses Hashem, and they answer “Amen, Amen!” with raised hands and bow to the ground. The Levi’im help the people understand. The Gemara explains that “clearly” in this verse means the Targum, the translation into Aramaic.',
          he: '״ויפתח עזרא הספר לעיני כל העם… וכפתחו עמדו כל העם״. עזרא מברך את ה׳, וכל העם עונים ״אמן אמן״ במועל ידיהם, קדים ומשתחווים. הלוויים מבינים את העם לתורה. ״ויקראו בספר… מפורש״, ודורשת הגמרא: ״מפורש, זה תרגום״.',
        },
        citation: { en: 'Nechemyah 8:5–8 · Megillah 3a', he: 'נחמיה ח׳, ה׳–ח׳ · מגילה ג׳ ע״א' },
        sourceId: 'hakhel_bimah',
        glide: [
          { t: 0, pos: [178, 9.4, 115], target: [150, 5, 110], fov: 52 },
          { t: 8, pos: [156.9, 9.1, 119.5], target: [150, 6.5, 110], fov: 46 },
        ],
      },
      {
        id: 'ezra_chedvas_hashem',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: '“The Joy of Hashem Is Your Strength”', he: '״כי חדוות ה׳ היא מעוזכם״' },
        narration: {
          en: 'The people weep when they hear the words of the Torah. Nechemyah, Ezra and the Levi’im comfort them: “This day is holy to Hashem. Do not mourn and do not weep.” They are to eat and drink well, and to send portions to anyone who has nothing prepared, “for the joy of Hashem is your strength.”',
          he: 'העם בוכים כשומעם את דברי התורה. נחמיה, עזרא והלוויים מנחמים אותם: ״היום קדוש הוא לה׳ אלוקיכם, אל תתאבלו ואל תבכו״. ״אכלו משמנים ושתו ממתקים, ושלחו מנות לאין נכון לו… ואל תיעצבו, כי חדוות ה׳ היא מעוזכם״.',
        },
        citation: { en: 'Nechemyah 8:9–12', he: 'נחמיה ח׳, ט׳–י״ב' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [166, 8.6, 91], target: [153, 3.6, 110], fov: 54 },
          { t: 10, pos: [161.5, 7, 96], target: [152, 4, 110], fov: 50 },
        ],
      },
      {
        id: 'ezra_sukkos_booths',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'bikkurim_flute',
        title: { en: 'Sukkos in Every Courtyard', he: '״ויעשו להם סוכות״' },
        narration: {
          en: 'On the second day they learn the mitzvah of Sukkos in the Torah. The people go out to the hills and bring branches of olive, oil-tree, myrtle, palm and leafy trees. As Sukkos arrives, they build Sukkos on their roofs, in their yards, in the courts of the House of Hashem and in the square of the Water Gate. There had been nothing like it since Yehoshua bin Nun.',
          he: 'ביום השני הם מוצאים כתוב בתורה את מצוות הסוכה. ״צאו ההר והביאו עלי זית ועלי עץ שמן ועלי הדס ועלי תמרים ועלי עץ עבות״. בהגיע חג הסוכות הם עושים סוכות על הגגות, בחצרות, ״ובחצרות בית האלוקים וברחוב שער המים״. ״כי לא עשו מימי ישוע בן נון כן… ותהי שמחה גדולה מאוד״.',
        },
        citation: { en: 'Nechemyah 8:13–18 · Sukkah 12a · Arachin 32b', he: 'נחמיה ח׳, י״ג–י״ח · סוכה י״ב ע״א · ערכין ל״ב ע״ב' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [170, 9.2, 110], target: [150, 2.4, 110], fov: 52 },
          { t: 8, pos: [155.7, 7.2, 103.2], target: [150, 2.8, 116], fov: 46 },
        ],
      },
    ],
  },

  chashmonaim_altar_stones: {
    id: 'chashmonaim_altar_stones',
    title: { en: 'The Chashmonaim & the Stored Altar Stones', he: 'החשמונאים ואבני המזבח בבית המוקד' },
    sourceBadge: { en: 'Mishnah Middos 1:6 · Avodah Zarah 52b · Rambam, Beis HaBechirah 1:14–16', he: 'משנה מדות א׳, ו׳ · עבודה זרה נ״ב ע״ב · רמב״ם בית הבחירה א׳, י״ד–ט״ז' },
    // Middos 1:6: the stones lay in the northeast chamber of Beis HaMoked. Scene 2 frames them inside a vaulted northeast chamber alcove beside the northern Azarah wall.
    // Megillas Ta’anis, 25 Kislev: the Chashmonaim built the Altar and whitewashed it with lime. The gloss on 23 Marcheshvan speaks of stones put away until Eliyahu comes.
    scenes: [
      {
        id: 'chashmonaim_stone_council',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'What Should Be Done With the Stones?', he: '״היכי נעביד?״' },
        narration: {
          en: 'The Greek kings have defiled the stones of the Mizbeach. The Chashmonaim ask what can be done. If they break the stones, the stones will not be whole, as the Torah requires for the Mizbeach. If they cut them, iron will be lifted over them, which the Torah forbids. And stones that served Hashem should not be put to ordinary use.',
          he: 'מלכי יוון שיקצו את אבני המזבח, ובני חשמונאי דנים מה לעשות בהן. אם ישברו אותן, לא יהיו עוד ״אבנים שלמות״ כפי שאמרה תורה. אם ינסרו אותן, יעברו על ״לא תניף עליהם ברזל״. ואבנים ששימשו לגבוה, אין זה מן הראוי שישתמש בהן הדיוט.',
        },
        citation: { en: 'Avodah Zarah 52b · Devarim 27:5–6', he: 'עבודה זרה נ״ב ע״ב · דברים כ״ז, ה׳–ו׳' },
        sourceId: 'sheni_beis_hamoked',
        glide: [
          { t: 0, pos: [-47, 22.8, -54], target: [-33, 17.8, -40], fov: 54 },
          { t: 8, pos: [-39.7, 21.3, -45.9], target: [-29.5, 18.8, -40], fov: 46 },
        ],
      },
      {
        id: 'chashmonaim_moked_storage',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Stored in the Northeast Chamber', he: '״בה גנזו בני חשמונאי את אבני המזבח״' },
        narration: {
          en: 'Beis HaMoked has four small chambers. In the northeast chamber the Chashmonaim put away the stones of the Mizbeach with honor and care. Megillas Ta’anis also tells of stones kept aside until Eliyahu comes and testifies whether they are tamei or tahor. (The Ezra model does not build Beis HaMoked, because its place then is not recorded. The chamber here is a stage set.)',
          he: 'ארבע לשכות היו בבית המוקד. ״מזרחית צפונית, בה גנזו בני חשמונאי את אבני המזבח ששיקצום מלכי יוון״. במגילת תענית מסופר גם על אבנים שהונחו בכבוד ״עד שיבוא אליהו ויעיד עליהם אם טמאות ואם טהורות״. (בדגם של בית עזרא בית המוקד אינו בנוי, כי מקומו אז לא נתפרש. הלשכה שלפנינו היא תפאורה.)',
        },
        citation: { en: 'Mishnah Middos 1:6 · Avodah Zarah 52b · Megillas Ta’anis, 23 Marcheshvan', he: 'משנה מדות א׳, ו׳ · עבודה זרה נ״ב ע״ב · מגילת תענית, כ״ג במרחשוון' },
        sourceId: 'sheni_beis_hamoked',
        glide: [
          { t: 0, pos: [-57, 22.6, -39.5], target: [-72, 17.8, -52], fov: 54 },
          { t: 10, pos: [-61, 20.8, -43], target: [-72, 18, -52], fov: 52 },
        ],
      },
      {
        id: 'chashmonaim_new_whole_stones',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'Whole Stones, Untouched by Iron', he: '״אבנים שלמות שלא הונף עליהן ברזל״' },
        narration: {
          en: 'New stones are dug from deep, untouched soil. The Kohanim check each one, because a chip or the touch of iron makes it unfit. The Mishnah explains: iron was made to shorten a person’s life, and the Mizbeach was made to lengthen it. What shortens should not be lifted over what lengthens.',
          he: 'חופרים ״למטה מן הבתולה״ ומביאים אבנים חדשות ושלמות. הכהנים בודקים כל אבן, שהרי הברזל פוסל בנגיעה, ופגימה פוסלת. ״הברזל נברא לקצר ימיו של אדם, והמזבח נברא להאריך ימיו של אדם. אינו בדין שיונף המקצר על המאריך״.',
        },
        citation: { en: 'Mishnah Middos 3:4 · Devarim 27:5–6 · Rambam, Beis HaBechirah 1:14–16', he: 'משנה מדות ג׳, ד׳ · דברים כ״ז, ה׳–ו׳ · רמב״ם הלכות בית הבחירה א׳, י״ד–ט״ז' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [18.5, 22.8, 31], target: [5.2, 18, 20], fov: 54 },
          { t: 8, pos: [-1.4, 20.3, 26], target: [8.9, 18.8, 20], fov: 46 },
        ],
      },
      {
        id: 'chashmonaim_whitewash_tamid',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'White With Lime and Ready for the Tamid', he: '״ובנו את המזבח ושדוהו בשיד״' },
        narration: {
          en: 'The Chashmonaim enter the Sanctuary courtyard, build the Mizbeach, and whiten it with lime. The Mishnah teaches that no iron trowel may be used for this, so that iron will not touch a stone and make it unfit. A cloth is used instead. Now the Mizbeach is pure, and the morning Tamid is offered on it again.',
          he: 'בית חשמונאי נכנסים לעזרה, ״ובנו את המזבח ושדוהו בשיד״. את הסיד מורחים במפה ולא ״בכפיס של ברזל, שמא ייגע וייפסל״. המזבח עומד בטהרתו, ותמיד של שחר קרב עליו שוב.',
        },
        citation: { en: 'Megillas Ta’anis, 25 Kislev · Mishnah Middos 3:4', he: 'מגילת תענית, כ״ה בכסלו · משנה מדות ג׳, ד׳' },
        sourceId: 'avodah_mizbeach',
        glide: [
          { t: 0, pos: [19, 22.6, 24], target: [4, 18.4, 13], fov: 54 },
          { t: 8, pos: [-0.8, 22.6, 22], target: [6, 18.8, 12.7], fov: 46 },
        ],
      },
    ],
  },

  nikanor_doors: {
    id: 'nikanor_doors',
    title: {
      en: 'The Miracle of Nikanor’s Bronze Doors',
      he: 'נס דלתות ניקנור',
    },
    sourceBadge: {
      en: 'Yoma 38a · Middos 2:3 · Beis HaBechirah 5:5',
      he: 'יומא ל״ח ע״א · מדות ב׳, ג׳ · בית הבחירה ה׳, ה׳',
    },
    scenes: [
      {
        id: 'nikanor_harbor',
        era: 'bayis_sheni',
        hideTemple: true,
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'ruin_wind',
        title: {
          en: 'From Alexandria’s Storm to the Harbor of Akko',
          he: 'מן הסערה באלכסנדריה אל נמלה של עכו',
        },
        narration: {
          en: 'Nikanor is bringing two bronze doors from Alexandria for the Beis HaMikdash. A storm rises, and the sailors throw one door into the sea. When they come for the second, he holds on to it: “Throw me in with it!” At once the sea grows calm. At the harbor of Akko the lost door comes up from beneath the ship.',
          he: 'ניקנור מביא מאלכסנדריה דלתות נחושת לבית המקדש. עמד עליהם נחשול שבים לטובעם, ונטלו אחת מהן והטילוה לים. ביקשו להטיל את חברתה, עמד הוא וכרכה: ״הטילוני עמה!״ מיד נח הים מזעפו. כיוון שהגיעו לנמלה של עכו הייתה הדלת מבצבצת ויוצאת מתחת דופני הספינה.',
        },
        citation: {
          en: 'Yoma 38a · Mishnah Yoma 3:10',
          he: 'יומא ל״ח ע״א · משנה יומא ג׳, י׳',
        },
        sourceId: 'sheni_nikanor_doors',
        glide: [
          { t: 0, pos: [26, 117.5, 34], target: [0, 107.5, 0], fov: 54 },
          { t: 9, pos: [2.5, 108, 14.3], target: [0, 105.4, 2.8], fov: 46 },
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
          en: 'The two doors are brought up to Jerusalem, carried through Ezras Nashim and raised at the top of the fifteen round steps. There they close the upper gate, ten amos wide and twenty amos high, between Ezras Nashim and Ezras Yisrael.',
          he: 'שתי הדלתות מועלות לירושלים, נישאות דרך עזרת נשים ומוקמות בראש חמש עשרה המעלות המוקפות. שם הן סוגרות את השער העליון, שרוחבו עשר אמות וגובהו עשרים, בין עזרת נשים לעזרת ישראל.',
        },
        citation: {
          en: 'Mishnah Middos 2:3, 2:5–6 · Yoma 38a',
          he: 'משנה מדות ב׳, ג׳, ה׳–ו׳ · יומא ל״ח ע״א',
        },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [69, 17.8, -19], target: [29, 19.6, 0], fov: 62 },
          { t: 8, pos: [44, 17.5, -8], target: [28, 19.5, 0], fov: 62 },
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
          en: 'Later all the gates of the Azarah are changed to gold, except for Sha’ar Nikanor. Its doors stay as they are, because a miracle was done for them. Some say that it is because their bronze shines like gold.',
          he: 'כל השערים שהיו שם נשתנו להיות של זהב, חוץ משער ניקנור. דלתותיו נשארו כמות שהן, מפני שנעשה בהן נס. ויש אומרים: מפני שנחושתן מצהיבה כזהב.',
        },
        citation: {
          en: 'Mishnah Middos 2:3 · Yoma 38a · Rambam, Beis HaBechirah 5:5',
          he: 'משנה מדות ב׳, ג׳ · יומא ל״ח ע״א · רמב״ם בית הבחירה ה׳, ה׳',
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
          en: 'The afternoon sun falls on the bronze doors. Two small doors stand at the sides of the gate, and through it one sees the Azarah, the Mizbeach and the Heichal. The Mishnah says: “Miracles were done for the doors of Nikanor, and he was remembered with praise.”',
          he: 'שמש אחר הצהריים מאירה את דלתות הנחושת. שני פשפשים לשער, אחד מימינו ואחד משמאלו, ומבעד לו נראים העזרה, המזבח וההיכל. אומרת המשנה: ״ניקנור נעשו ניסים לדלתותיו, והיו מזכירין אותו לשבח״.',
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

  yochanan_bas_kol: {
    id: 'yochanan_bas_kol',
    title: {
      en: 'Yochanan Kohen Gadol & the Bas Kol From Kodesh HaKodashim',
      he: 'יוחנן כהן גדול ובת הקול מקודש הקודשים',
    },
    sourceBadge: { en: 'Sotah 33a · Tosefta Sotah 13:5', he: 'סוטה ל״ג ע״א · תוספתא סוטה י״ג, ה׳' },
    // Chazal say that the voice came from Kodesh HaKodashim. They do not name the day. These scenes show Yom Kippur, when the Kohen Gadol enters.
    // Yochanan Hyrcanus served in the Hasmonean era (~134–104 BCE), before Herod’s renovation, so all four scenes use `bayis_sheni_ezra`.
    // The recording of the hour is in the Tosefta and the Yerushalmi (Sotah 9:13). No one writes on Yom Kippur, so the narration puts the writing after the fast.
    scenes: [
      {
        id: 'yochanan_enters_kodesh',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'In White Linen Through the Heichal', he: 'בבגדי לבן בתוך ההיכל' },
        narration: {
          en: 'Yochanan Kohen Gadol walks west through the golden Heichal in plain white linen. The pan of glowing coals is in his right hand and the ladle of Ketores is in his left. The young men of Israel have gone out to battle at Antiochia, and no news of them has come.',
          he: 'יוחנן כהן גדול מהלך מערבה בהיכל הזהב בבגדי לבן של בד. המחתה ובה גחלים לוחשות בימינו, וכף הקטורת בשמאלו. נערי ישראל יצאו להילחם באנטוכיא, ועדיין לא באה מהם שמועה.',
        },
        citation: { en: 'Vayikra 16:4, 16:12 · Mishnah Yoma 5:1 · Yerushalmi Sotah 9:13', he: 'ויקרא ט״ז, ד׳, י״ב · משנה יומא ה׳, א׳ · ירושלמי סוטה ט׳, י״ג' },
        sourceId: 'heichal',
        glide: [
          { t: 0, pos: [-106.6, 31.7, -8.8], target: [-108, 25.9, 5.2], fov: 54 },
          { t: 8, pos: [-110.5, 27.4, -6.3], target: [-108, 24.8, 5.2], fov: 46 },
        ],
      },
      {
        id: 'yochanan_traksin_hush',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Ketores in the Hush of the Devir', he: '״ונתמלא כל הבית כולו עשן״' },
        narration: {
          en: 'He has passed between the two curtains. The Aron was hidden away long ago, and only the Even HaShtiyah stands here, three fingers above the floor. Yochanan heaps the Ketores on the coals, and the fragrant smoke fills the whole chamber. No other person is in the House.',
          he: 'הוא עבר בין שתי הפרוכות. הארון נגנז זה מכבר, וכאן רק אבן השתייה, גבוהה מן הארץ שלוש אצבעות. יוחנן צובר את הקטורת על גבי הגחלים, והבית כולו מתמלא עשן ריחני. ״וכל אדם לא יהיה באוהל מועד בבואו לכפר בקודש״.',
        },
        citation: { en: 'Mishnah Yoma 5:1–2 · Vayikra 16:13, 16:17', he: 'משנה יומא ה׳, א׳–ב׳ · ויקרא ט״ז, י״ג, י״ז' },
        sourceId: 'sheni_empty_devir',
        glide: [
          { t: 0, pos: [-128.2, 25.8, 5.2], target: [-123.0, 23.4, 0], fov: 54 },
          { t: 10, pos: [-126.4, 24.9, 3.8], target: [-123.0, 23.4, 0], fov: 48 },
        ],
      },
      {
        id: 'yochanan_bas_kol_voice',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“The Young Men Have Won!”', he: '״נצחו טלייא!״' },
        narration: {
          en: 'Out of the silence of Kodesh HaKodashim, Yochanan hears a Bas Kol. It speaks in Aramaic, the language of the people: “Nitzchu talyaya d’azlu l’agacha krava l’Antiochia” — the young men who went to wage war at Antiochia have won! The golden light here is only a sign of the voice that he heard.',
          he: 'מתוך הדממה שומע יוחנן כהן גדול בת קול מבית קודש הקודשים, והיא מדברת בלשון ארמי, לשון העם: ״נצחו טלייא דאזלו לאגחא קרבא לאנטוכיא״ — ניצחו הנערים שהלכו לערוך מלחמה באנטוכיא! האור הזהוב הנראה כאן אינו אלא סימן לקול ששמע.',
        },
        citation: { en: 'Sotah 33a', he: 'סוטה ל״ג ע״א' },
        sourceId: 'sheni_empty_devir',
        glide: [
          { t: 0, pos: [-130.4, 26.6, -5.4], target: [-122.4, 24.6, 0], fov: 54 },
          { t: 10, pos: [-128.8, 25.6, -3.8], target: [-122.4, 24.8, 0], fov: 48 },
        ],
      },
      {
        id: 'yochanan_records_hour',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Very Same Hour', he: '״ואותה שעה הייתה שנצחו״' },
        narration: {
          en: 'Back in the Azarah, Yochanan tells the Kohanim what he heard, and they mark the sun and remember the day and the hour without writing on the holy fast. After Yom Kippur ends, the record is written down. When word arrives from far-off Antiochia, they compare the two. The victory came at that very hour.',
          he: 'בצאתו אל העזרה מספר יוחנן לכהנים את אשר שמע, והם שמים לב לשמש ומציינים בזיכרונם את היום ואת השעה בלי לכתוב ביום הכיפורים. במוצאי הצום נכתב הדבר. וכשבאה השמועה מאנטוכיא הרחוקה, ״וכיוונו, ואותה שעה הייתה שנצחו״.',
        },
        citation: { en: 'Tosefta Sotah 13:5 · Yerushalmi Sotah 9:13 · Sotah 33a', he: 'תוספתא סוטה י״ג, ה׳ · ירושלמי סוטה ט׳, י״ג · סוטה ל״ג ע״א' },
        sourceId: 'ulam_steps',
        glide: [
          { t: 0, pos: [-36.5, 23.4, -18], target: [-32.5, 18.2, 0], fov: 54 },
          { t: 10, pos: [-33.5, 21.6, -13], target: [-32.5, 18.2, 0], fov: 50 },
        ],
      },
    ],
  },

  terumas_hadeshen_payis: {
    id: 'terumas_hadeshen_payis',
    title: { en: 'The Terumas HaDeshen Race & Birth of the Payis Lottery', he: 'תרומת הדשן וייסוד הפיס בלשכת הגזית' },
    sourceBadge: { en: 'Mishnah Yoma 2:1–2 · Yoma 23a', he: 'משנה יומא ב׳, א׳–ב׳ · יומא כ״ג ע״א' },
    // The Payis was held in Lishkas HaGazis itself (Yoma 25a). The circle is staged on the floor of Ezras Yisrael beside the chamber, where the camera has room.
    scenes: [
      {
        id: 'payis_predawn_race',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Race Up the Kevesh', he: '״רצין ועולין בכבש״' },
        narration: {
          en: 'It is still before dawn. At first, any Kohen who wishes to remove the ashes from the Mizbeach may do so. When many come, they run up the Kevesh, the ramp that is thirty-two amos long. The first to come within four amos of the top wins the mitzvah.',
          he: 'עוד לפני עלות השחר. בראשונה כל כהן שרוצה לתרום את המזבח תורם. וכשהם מרובים הם רצים ועולים בכבש, שאורכו שלושים ושתיים אמה. ״כל הקודם את חברו בארבע אמות זכה״.',
        },
        citation: { en: 'Mishnah Yoma 2:1 · Yoma 22a · Middos 3:3', he: 'משנה יומא ב׳, א׳ · יומא כ״ב ע״א · מדות ג׳, ג׳' },
        sourceId: 'kevesh',
        glide: [
          { t: 0, pos: [-6.5, 29, 13], target: [-12.5, 20.5, 34], fov: 54 },
          { t: 9, pos: [-4.2, 27.8, 12.2], target: [-13.2, 25, 20.5], fov: 52 },
        ],
      },
      {
        id: 'payis_ramp_slip',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: 'A Fall on the Ramp', he: '״ונשברה רגלו״' },
        narration: {
          en: 'One morning two Kohanim run up the Kevesh side by side. One pushes the other, who falls and breaks his leg. The others stop and hurry to help him. Beis Din sees that this race puts people in danger, and they decide that love of the mitzvah needs an orderly way.',
          he: 'פעם אחת היו שניים שווים, רצים ועולים בכבש. דחף אחד מהם את חברו, והוא נפל ונשברה רגלו. אחיו הכהנים עוצרים וממהרים לעזור לו. ״וכיוון שראו בית דין שבאין לידי סכנה״, הם קובעים שגם חביבות המצווה צריכה סדר.',
        },
        citation: { en: 'Mishnah Yoma 2:2 · Yoma 23a', he: 'משנה יומא ב׳, ב׳ · יומא כ״ג ע״א' },
        sourceId: 'avodah_mizbeach',
        glide: [
          { t: 0, pos: [8, 30, 52], target: [-13, 20, 34], fov: 56 },
          { t: 8, pos: [-4.2, 24.3, 27.6], target: [-13, 21.8, 35.5], fov: 46 },
        ],
      },
      {
        id: 'payis_gazis_circle',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'One Finger Each, in a Circle', he: '״הצביעו״ — הפיס בלשכת הגזית' },
        narration: {
          en: 'From now on only the Payis decides who removes the ashes. The Kohanim stand in a circle at Lishkas HaGazis (shown just outside its doorway on Ezras Yisrael for clear visibility), and each puts out a finger. The Memuneh lifts the turban of one Kohen to mark the start. He counts the fingers, because Jews are not counted directly, and the Kohen at whom the agreed number ends has won.',
          he: 'מעתה אין תורמים את המזבח אלא בפיס. הכהנים עומדים בעיגול בלשכת הגזית (ומוצגים כאן על רצפת עזרת ישראל שלפני פתח הלשכה כדי שיראה המעמד היטב) וכל אחד מוציא אצבע. הממונה נוטל את מצנפתו של אחד מהם, וממנו מתחיל המניין. הוא מונה אצבעות, כי אסור למנות את ישראל, ומי שהמניין כלה בו זכה.',
        },
        citation: { en: 'Mishnah Yoma 2:1–2 · Yoma 22b, 25a', he: 'משנה יומא ב׳, א׳–ב׳ · יומא כ״ב ע״ב, כ״ה ע״א' },
        sourceId: 'har_sanhedrin_71',
        glide: [
          { t: 0, pos: [12, 21, 41], target: [20.5, 15.2, 51], fov: 54 },
          { t: 10, pos: [14.5, 19.5, 43.5], target: [20.5, 15, 51], fov: 50 },
        ],
      },
      {
        id: 'payis_peaceful_service',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'One Kohen Goes Up in Peace', he: 'כהן אחד עולה בנחת' },
        narration: {
          en: 'Now one Kohen goes up the Kevesh, without haste. With the silver Machtah he scoops from the inner coals on the Mizbeach that have burned through. He comes down, walks to the east of the ramp and sets the coals on the floor, three tefachim from the ramp.',
          he: 'עתה עולה כהן אחד בכבש, בנחת. במחתת הכסף הוא חותה ״מן המאוכלות הפנימיות״, הגחלים שנתאכלו בלב האש על המזבח. הוא יורד, הולך למזרחו של הכבש וצובר את הגחלים על הרצפה, ״רחוק מן הכבש שלושה טפחים״.',
        },
        citation: { en: 'Mishnah Tamid 1:4 · Vayikra 6:3', he: 'משנה תמיד א׳, ד׳ · ויקרא ו׳, ג׳' },
        sourceId: 'avodah_mizbeach',
        glide: [
          { t: 0, pos: [8, 28, 38], target: [-10.5, 22, 26], fov: 54 },
          { t: 8, pos: [-3.6, 28.7, 10], target: [-10.5, 26.2, 19.5], fov: 46 },
        ],
      },
    ],
  },

  helene_golden_nivreshes: {
    id: 'helene_golden_nivreshes',
    title: { en: 'Helene HaMalkah’s Golden Nivreshes & Sotah Tablet', he: 'נברשת הזהב וטבלת סוטה של הילני המלכה' },
    sourceBadge: { en: 'Mishnah Yoma 3:10 · Yoma 37a–b · Tosefta Sotah 2:1', he: 'משנה יומא ג׳, י׳ · יומא ל״ז ע״א–ע״ב · תוספתא סוטה ב׳, א׳' },
    scenes: [
      {
        id: 'helene_hoist_disc',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'bikkurim_flute',
        title: { en: 'A Gift of Gold From Queen Helene', he: '״נברשת של זהב על פתחו של היכל״' },
        narration: {
          en: 'Queen Helene of Adiabene and her son King Monbaz give generously to the Beis HaMikdash. Today the craftsmen raise her gift with ropes on golden chains: a golden Nivreshes, to hang above the entrance of the Heichal. Here it is shown high on the eastern front, where it faces the rising sun.',
          he: 'הילני מלכת חדייב ובנה מונבז המלך מרבים לתת למקדש. היום מעלים האומנים בחבלים ובשלשלאות זהב את מתנתה: נברשת של זהב על פתחו של היכל. כאן היא נראית גבוה בחזית המזרחית, מול השמש העולה.',
        },
        citation: { en: 'Mishnah Yoma 3:10 · Yoma 37a–b', he: 'משנה יומא ג׳, י׳ · יומא ל״ז ע״א–ע״ב' },
        sourceId: 'sheni_lion_sanctuary',
        glide: [
          { t: 0, pos: [-18, 34, 24], target: [-49.5, 42, 0], fov: 56 },
          { t: 10, pos: [-28, 44, 14], target: [-49.5, 51.5, 0], fov: 50 },
        ],
      },
      {
        id: 'helene_sunrise_flash',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'celestial_fire',
        title: { en: 'The Sparks That Tell the Time of Shema', he: '״ניצוצות יוצאין ממנה״' },
        narration: {
          en: 'The sun rises in the east, and its light strikes the golden Nivreshes. Sparks of light flash out from it, and everyone knows that the time for Krias Shema has come. Abaye explains that this sign was for the rest of the people of Jerusalem.',
          he: 'השמש זורחת במזרח ואורה פוגע בנברשת הזהב. ״בשעה שהחמה זורחת ניצוצות יוצאין ממנה, והכול יודעין שהגיע זמן קריאת שמע״. אביי מבאר שהסימן היה לשאר העם שבירושלים.',
        },
        citation: { en: 'Yoma 37b', he: 'יומא ל״ז ע״ב' },
        sourceId: 'sheni_lion_sanctuary',
        glide: [
          { t: 0, pos: [-13, 46, 15], target: [-49.5, 52, 0], fov: 50 },
          { t: 8, pos: [-17, 34, 12], target: [-49.5, 44, 0], fov: 56 },
        ],
      },
      {
        id: 'helene_sotah_tablet',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Golden Tablet of Parashas Sotah', he: '״טבלא של זהב שפרשת סוטה כתובה עליה״' },
        narration: {
          en: 'Helene’s second gift is a golden tablet with Parashas Sotah written on it. Reish Lakish says that it was written in alef-beis, which Rashi explains as the first letters of the words. A Kohen can look at the tablet and write the scroll, and there is no need to bring a Sefer Torah each time.',
          he: 'מתנתה השנייה של הילני היא טבלה של זהב שפרשת סוטה כתובה עליה. ריש לקיש אומר שהייתה כתובה באל״ף בי״ת, ורש״י מפרש: ראשי התיבות. הכהן ״רואה וכותב כמה שכתוב בטבלא״, ואין צורך להביא ספר תורה בכל פעם.',
        },
        citation: { en: 'Mishnah Yoma 3:10 · Yoma 37b, Rashi · Tosefta Sotah 2:1 · Bamidbar 5:23', he: 'משנה יומא ג׳, י׳ · יומא ל״ז ע״ב ורש״י · תוספתא סוטה ב׳, א׳ · במדבר ה׳, כ״ג' },
        sourceId: 'ulam',
        glide: [
          { t: 0, pos: [-53.5, 27.8, 0.5], target: [-56.5, 24.2, -4.5], fov: 54 },
          { t: 10, pos: [-53, 26.6, -4.5], target: [-56.5, 24.4, -4.5], fov: 48 },
        ],
      },
      {
        id: 'helene_remembered_good',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'Remembered With Praise', he: 'זכורים לשבח' },
        narration: {
          en: 'Here Queen Helene is shown in Ezras Nashim. She looks west, past Sha’ar Nikanor, toward the Azarah and the golden Nivreshes on the front of the House. The Mishnah names Helene and Monbaz beside Ben Katin and Nikanor, all of whom gave to the Beis HaMikdash and are remembered with praise.',
          he: 'כאן נראית הילני המלכה בעזרת נשים. היא מביטה מערבה, מעבר לשער ניקנור, אל העזרה ואל נברשת הזהב שבחזית הבית. המשנה מונה את הילני ואת מונבז עם בן קטין ועם ניקנור, שכולם הידרו את בית המקדש וזכרם לשבח.',
        },
        citation: { en: 'Mishnah Yoma 3:10 · Yoma 37a–38a', he: 'משנה יומא ג׳, י׳ · יומא ל״ז ע״א–ל״ח ע״א' },
        sourceId: 'sheni_nikanor_doors',
        glide: [
          { t: 0, pos: [110, 27, 12], target: [40, 22, 0], fov: 54 },
          { t: 10, pos: [86, 26, 7], target: [42, 19, 0], fov: 54 },
        ],
      },
    ],
  },

  ben_katin_kiyor_wheel: {
    id: 'ben_katin_kiyor_wheel',
    title: { en: 'Ben Katin’s Twelve-Spigot Kiyor & Immersion Wheel', he: 'שנים עשר דדי הכיור והמוכני של בן קטין' },
    sourceBadge: { en: 'Mishnah Yoma 3:10 · Yoma 37a · Zevachim 20a', he: 'משנה יומא ג׳, י׳ · יומא ל״ז ע״א · זבחים כ׳ ע״א' },
    // The scenes follow Abaye (Yoma 37a): the Muchni is a wheel that lowers the Kiyor into the water. The Rambam (Beis HaBechirah 3:18) describes a vessel, not holy, that always holds water.
    scenes: [
      {
        id: 'katin_twelve_spigots',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'bikkurim_flute',
        title: { en: 'Twelve Spigots Instead of Two', he: '״שנים עשר דד לכיור״' },
        narration: {
          en: 'The bronze Kiyor used to have only two spigots. Ben Katin made twelve. Now all twelve Kohanim who are busy with the morning Tamid can sanctify their hands and feet at the same time, right hand on right foot and left hand on left foot.',
          he: 'לכיור הנחושת היו רק שני דדים, ובן קטין עשה לו שנים עשר. עתה יכולים שנים עשר הכהנים העסוקים בתמיד לקדש ידיהם ורגליהם בבת אחת, יד ימין על רגל ימין ויד שמאל על רגל שמאל.',
        },
        citation: { en: 'Mishnah Yoma 3:10 · Yoma 37a · Zevachim 19b', he: 'משנה יומא ג׳, י׳ · יומא ל״ז ע״א · זבחים י״ט ע״ב' },
        sourceId: 'kiyor',
        glide: [
          { t: 0, pos: [-25, 23, 26], target: [-35, 17.8, 16.5], fov: 54 },
          { t: 10, pos: [-28, 21, 23.5], target: [-35, 17.8, 16.5], fov: 50 },
        ],
      },
      {
        id: 'katin_linah_problem',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'Water That May Not Stay Overnight', he: '״שלא יהיו מימיו נפסלין בלינה״' },
        narration: {
          en: 'The Kiyor is a holy vessel, and its water becomes holy with it. If that water stays in the vessel overnight, it becomes unfit through linah. The Kohanim talk it over beside the Kiyor, and Ben Katin shows them his plan for a wooden wheel, the Muchni.',
          he: 'הכיור הוא כלי שרת, ומימיו מתקדשים בו. אם ילונו בו המים לילה ייפסלו בלינה. הכהנים מתייעצים ליד הכיור, ובן קטין מראה להם את תוכניתו: גלגל של עץ, הוא המוכני.',
        },
        citation: { en: 'Mishnah Yoma 3:10 · Zevachim 20a', he: 'משנה יומא ג׳, י׳ · זבחים כ׳ ע״א' },
        sourceId: 'kiyor',
        glide: [
          { t: 0, pos: [-33.8, 36.5, -11.2], target: [-31, 19.8, 15], fov: 54 },
          { t: 8, pos: [-28.7, 24.1, 4.3], target: [-31, 18.8, 15], fov: 46 },
        ],
      },
      {
        id: 'katin_muchni_dusk',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Wheel Lowers the Kiyor', he: 'המוכני מוריד את הכיור' },
        narration: {
          en: 'At dusk the Kohanim turn the wheel, and the Kiyor sinks slowly into its cistern. This follows Abaye, who explains the Muchni as a wheel that lowered the Kiyor. Its water joins the water below, so it does not become unfit overnight.',
          he: 'עם חשכה מסובבים הכהנים את הגלגל, והכיור יורד לאיטו אל הבור. כך מפרש אביי את המוכני: ״גלגלא דהוה משקעא ליה״ — גלגל שהיה משקע אותו. מימיו מתחברים אל המים שבבור, ואינם נפסלים בלינה.',
        },
        citation: { en: 'Yoma 37a, Rashi · Rambam, Beis HaBechirah 3:18, gives another description', he: 'יומא ל״ז ע״א ורש״י · ותיאור אחר ברמב״ם בית הבחירה ג׳, י״ח' },
        sourceId: 'kiyor',
        glide: [
          { t: 0, pos: [-43, 23.2, 26.5], target: [-35, 18.2, 16.5], fov: 54 },
          { t: 10, pos: [-39.5, 21.4, 24.5], target: [-35, 18.0, 16.5], fov: 50 },
        ],
      },
      {
        id: 'katin_dawn_raise',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Sound Heard as Far as Jericho', he: '״מיריחו היו שומעין״' },
        narration: {
          en: 'Before the morning Avodah the wheel turns again and raises the Kiyor back to its place. When the Kohanim hear the sound of the wood, they know that the time has come. The Mishnah tells that this sound was heard as far away as Jericho.',
          he: 'לפני עבודת הבוקר שב הגלגל ומסתובב ומעלה את הכיור למקומו. כשהכהנים שומעים את קול העץ הם יודעים שהגיעה השעה. ובמשנה שנינו: ״מיריחו היו שומעין קול העץ שעשה בן קטין מוכני לכיור״.',
        },
        citation: { en: 'Mishnah Tamid 1:4, 3:8', he: 'משנה תמיד א׳, ד׳, ג׳, ח׳' },
        sourceId: 'kiyor',
        glide: [
          { t: 0, pos: [-27.5, 23.0, 26.0], target: [-35, 18.0, 16.5], fov: 54 },
          { t: 10, pos: [-26.5, 24.0, 27.5], target: [-35, 18.5, 16.5], fov: 56 },
        ],
      },
    ],
  },

  yehoshua_ben_gamla_kalpi: {
    id: 'yehoshua_ben_gamla_kalpi',
    title: { en: 'Yehoshua ben Gamla’s Golden Kalpi Lots', he: 'גורלות הזהב בקלפי של יהושע בן גמלא' },
    sourceBadge: { en: 'Mishnah Yoma 3:9 · Yoma 37a · Bava Basra 21a', he: 'משנה יומא ג׳, ט׳ · יומא ל״ז ע״א · בבא בתרא כ״א ע״א' },
    // The Mishnah says only “Ben Gamla”. The Bartenura there names him as Yehoshua ben Gamla, who made the lots when he became Kohen Gadol.
    scenes: [
      {
        id: 'gamla_boxwood_lots',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Two Lots of Boxwood', he: '״של אשכרוע היו״' },
        narration: {
          en: 'In the east of the Azarah, north of the Mizbeach, stands a wooden urn, the Kalpi. Inside it are the two lots of Yom Kippur. In the days of Shimon HaTzaddik, and even after the Temple was rebuilt in Herod’s day, they remained plain boxwood, called eshkeroa.',
          he: 'במזרח העזרה, מצפון למזבח, עומדת הקלפי, כלי של עץ, ובה שני הגורלות של יום הכיפורים. בימי שמעון הצדיק, ואף לאחר שנבנה ההיכל בימי הורדוס, היו הגורלות עשויים עץ פשוט: ״של אשכרוע היו״.',
        },
        citation: { en: 'Mishnah Yoma 3:9 · Yoma 37a, 39a', he: 'משנה יומא ג׳, ט׳ · יומא ל״ז ע״א, ל״ט ע״א' },
        sourceId: 'kalpi_goralos',
        glide: [
          { t: 0, pos: [11.1, 29.6, 10.8], target: [8, 19.9, -18.5], fov: 54 },
          { t: 8, pos: [12.8, 21.4, -7.7], target: [8, 18.8, -18.5], fov: 46 },
        ],
      },
      {
        id: 'gamla_golden_lots',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'Ben Gamla Makes Them of Gold', he: '״ועשאן בן גמלא של זהב״' },
        narration: {
          en: 'When Yehoshua ben Gamla becomes Kohen Gadol, he has two new lots made of gold to honor the Avodah of Yom Kippur. One says “LaHashem” and the other “LaAzazel”. The Mishnah says that he was remembered with praise.',
          he: 'כשנתמנה יהושע בן גמלא לכהן גדול הוא עושה שני גורלות חדשים של זהב, לכבוד עבודת יום הכיפורים. על האחד כתוב ״לה׳״ ועל האחר ״לעזאזל״. ״והיו מזכירין אותו לשבח״.',
        },
        citation: { en: 'Mishnah Yoma 3:9, Bartenura · Yoma 37a', he: 'משנה יומא ג׳, ט׳ וברטנורא · יומא ל״ז ע״א' },
        sourceId: 'kalpi_goralos',
        glide: [
          { t: 0, pos: [13.0, 22.5, -6.5], target: [8.0, 18.2, -18.0], fov: 54 },
          { t: 10, pos: [10.7, 20.6, -11.7], target: [8.0, 18.6, -18.3], fov: 50 },
        ],
      },
      {
        id: 'gamla_yom_kippur_draw',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Both Hands Into the Kalpi', he: '״טרף בקלפי והעלה שני גורלות״' },
        narration: {
          en: 'On Yom Kippur the Kohen Gadol, in Bigdei Lavan, stands before the two goats. The Segan is at his right and the Rosh Beis Av at his left. He stirs the Kalpi so that he cannot choose, and quickly brings up both lots together, one in each hand.',
          he: 'ביום הכיפורים עומד הכהן הגדול בבגדי לבן לפני שני השעירים, הסגן מימינו וראש בית אב משמאלו. הוא טורף בקלפי, כדי שלא יתכוון לבחור, ומעלה את שני הגורלות יחד, אחד בכל יד.',
        },
        citation: { en: 'Mishnah Yoma 3:9, 4:1 · Yoma 39a', he: 'משנה יומא ג׳, ט׳, ד׳, א׳ · יומא ל״ט ע״א' },
        sourceId: 'kalpi_goralos',
        glide: [
          { t: 0, pos: [16.0, 23.5, -7.0], target: [8.0, 18, -17.5], fov: 54 },
          { t: 10, pos: [13.3, 21, -10.5], target: [8.0, 18.4, -18.1], fov: 50 },
        ],
      },
      {
        id: 'gamla_torah_schools',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'A Teacher for Every Child', he: '״זכור אותו האיש לטוב״' },
        narration: {
          en: 'The Gemara praises Yehoshua ben Gamla even more for the children. He had teachers placed in every province and every town, and children began at age six or seven. Without him, Torah would have been forgotten from Israel. Here the teachers and children are shown in Ezras Nashim.',
          he: 'שבח גדול עוד יותר נאמר עליו בזכות הילדים: ״זכור אותו האיש לטוב, ויהושע בן גמלא שמו, שאלמלא הוא נשתכחה תורה מישראל״. הוא תיקן שיושיבו מלמדי תינוקות בכל מדינה ובכל עיר, מגיל שש או שבע. כאן הם נראים בעזרת נשים.',
        },
        citation: { en: 'Bava Basra 21a', he: 'בבא בתרא כ״א ע״א' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [91, 14.5, 31], target: [78, 7.8, 18.5], fov: 54 },
          { t: 10, pos: [85.5, 11.2, 27], target: [78, 8, 18.5], fov: 52 },
        ],
      },
    ],
  },

  beis_garmu_avtinas: {
    id: 'beis_garmu_avtinas',
    title: { en: 'Beis Garmu & Beis Avtinas: Sacred Craft', he: 'בית גרמו ובית אבטינס — אומני הקודש' },
    sourceBadge: { en: 'Mishnah Yoma 3:11 · Yoma 38a', he: 'משנה יומא ג׳, י״א · יומא ל״ח ע״א' },
    // Middos 1:6 puts the chamber of the Lechem HaPanim makers in Beis HaMoked. The oven is staged on the southern floor of the Azarah, where the camera has room.
    // Yoma 38a: both families came back when their pay was doubled (“כפלו להם שכרן ובאו”). They did not refuse it.
    scenes: [
      {
        id: 'garmu_lechem_bakery',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'The Bread of Beis Garmu', he: 'מעשה לחם הפנים של בית גרמו' },
        narration: {
          en: 'Beis Garmu bake the Lechem HaPanim, shown here on the southern side of the Azarah. Each loaf has an open shape with raised sides. Others can bake it, but only Beis Garmu know how to take it out of the oven without breaking it, and their bread does not grow moldy.',
          he: 'בית גרמו אופים את לחם הפנים, וכאן הם נראים בדרום העזרה. כל לחם עשוי כתיבה פרוצה, ודפנותיו זקופות. אחרים יודעים לאפות כמותם, אך רק בית גרמו יודעים לרדות את הלחם מן התנור בלי שיישבר. ״הללו אין פיתן מתעפשת״.',
        },
        citation: { en: 'Yoma 38a · Mishnah Yoma 3:11, Bartenura · Menachos 94a–b', he: 'יומא ל״ח ע״א · משנה יומא ג׳, י״א וברטנורא · מנחות צ״ד ע״א–ע״ב' },
        sourceId: 'lechem_hapanim',
        glide: [
          { t: 0, pos: [-1, 22.5, 53], target: [10.4, 17.8, 44.6], fov: 54 },
          { t: 8, pos: [-1.8, 21.7, 36.9], target: [8.7, 18.8, 46.3], fov: 46 },
        ],
      },
      {
        id: 'avtinas_ketores_chamber',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Smoke That Rises Straight as a Rod', he: '״מתמר ועולה כמקל״' },
        narration: {
          en: 'In their upper chamber above the Water Gate, Beis Avtinas grind and blend the eleven spices of the Ketores. They also know the herb called ma’aleh ashan, which makes smoke rise. With it, the smoke goes up straight as a rod and does not scatter to the sides.',
          he: 'בעליית בית אבטינס שמעל שער המים שוחקים ומפטמים את אחד עשר סממני הקטורת. הם מכירים גם את העשב ״מעלה עשן״, ובזכותו עשן הקטורת ״מתמר ועולה כמקל״, ואינו מתפזר לכאן ולכאן.',
        },
        citation: { en: 'Yoma 19a, 38a · Krisos 6a', he: 'יומא י״ט ע״א, ל״ח ע״א · כריתות ו׳ ע״א' },
        sourceId: 'sacred_craftsmen_avtinas_garmu',
        glide: [
          { t: 0, pos: [-20, 42.8, 43.5], target: [-19, 39.8, 64], fov: 46 },
          { t: 10, pos: [-20.2, 41.2, 49.5], target: [-18.9, 39.8, 64], fov: 46 },
        ],
      },
      {
        id: 'artisans_return_humility',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'Why They Would Not Teach', he: '״מה ראיתם שלא ללמד?״' },
        narration: {
          en: 'The Sages bring craftsmen from Alexandria, but they cannot match the work. The Sages double the pay, and both families return. Asked why they will not teach, an elder of Beis Avtinas answers: “Our fathers knew that this House will be destroyed. An unworthy person might learn the craft and use it for avodah zarah.”',
          he: 'חכמים מביאים אומנים מאלכסנדריה, ואלה אינם מצליחים כמותם. ״כפלו להם שכרן ובאו״, ושתי המשפחות חוזרות למקומן. ״מה ראיתם שלא ללמד?״ ומשיב זקן מבית אבטינס: יודעים היו בבית אבא שבית זה עתיד ליחרב, ״שמא ילמוד אדם שאינו מהוגן״ וישתמש בכך לעבודה זרה.',
        },
        citation: { en: 'Yoma 38a · Mishnah Yoma 3:11', he: 'יומא ל״ח ע״א · משנה יומא ג׳, י״א' },
        sourceId: 'sacred_craftsmen_avtinas_garmu',
        glide: [
          { t: 0, pos: [16.5, 23, 56.5], target: [8.3, 17.8, 48.5], fov: 54 },
          { t: 10, pos: [14.5, 21, 53.8], target: [8.3, 17.8, 48.5], fov: 52 },
        ],
      },
      {
        id: 'artisans_pure_children',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'Clean Before Hashem and Israel', he: '״והייתם נקיים מה׳ ומישראל״' },
        narration: {
          en: 'For this both families are praised. Fine bread was never found in the hands of Beis Garmu’s children, so that nobody would say they ate from the Lechem HaPanim. No bride of Beis Avtinas wore perfume, so that nobody would suspect her of using the Ketores.',
          he: 'ועל דבר זה מזכירים אותם לשבח: ״מעולם לא נמצאת פת נקיה ביד בניהם״ של בית גרמו, שלא יאמרו שהם ניזונים מלחם הפנים. ומעולם לא יצאה כלה מבושמת מבית אבטינס, שלא יאמרו שהיא מתבשמת מן הקטורת.',
        },
        citation: { en: 'Yoma 38a · Bamidbar 32:22', he: 'יומא ל״ח ע״א · במדבר ל״ב, כ״ב' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [86, 13.5, -3.5], target: [78, 7.8, -18], fov: 54 },
          { t: 10, pos: [81.8, 10.8, -8], target: [78, 7.8, -18], fov: 52 },
        ],
      },
    ],
  },

  ben_kamtzar_yishmael_pabi: {
    id: 'ben_kamtzar_yishmael_pabi',
    title: { en: 'Ben Kamtzar & Yishmael ben Pabi', he: 'בן קמצר וישמעאל בן פאבי' },
    sourceBadge: { en: 'Mishnah Yoma 3:11 · Yoma 35b, 38a–b · Pesachim 57a', he: 'משנה יומא ג׳, י״א · יומא ל״ה ע״ב, ל״ח ע״א–ע״ב · פסחים נ״ז ע״א' },
    // Pesachim 57a: the Azarah itself called for Yishmael ben Pabi to come in and serve. The lament “אוי לי” about his household is Abba Shaul ben Batnis’s.
    scenes: [
      {
        id: 'kamtzar_four_quills',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Four Pens, One Word', he: 'ארבעה קולמוסים בין אצבעותיו' },
        narration: {
          en: 'Ben Kamtzar holds four reed pens between his fingers and writes a word of four letters all at once. The Bartenura explains that he wrote the four-letter Name this way. He would not teach his skill to others. When the Sages asked him why, he had no answer.',
          he: 'בן קמצר נוטל ארבעה קולמוסים בין אצבעותיו, וכותב תיבה של ארבע אותיות בבת אחת. הברטנורא מפרש שכך כתב את השם בן ארבע האותיות. הוא לא רצה ללמד את מעשה הכתב. אמרו לו ״מה ראית שלא ללמד?״, ולא מצא תשובה לדבריו.',
        },
        citation: { en: 'Mishnah Yoma 3:11, Bartenura · Yoma 38b', he: 'משנה יומא ג׳, י״א וברטנורא · יומא ל״ח ע״ב' },
        sourceId: 'sheni_nikanor_doors',
        glide: [
          { t: 0, pos: [110.2, 10.4, -17.2], target: [112.0, 8.1, -22.2], fov: 50 },
          { t: 8, pos: [109.5, 10.2, -11.2], target: [112, 8.7, -22.9], fov: 46 },
        ],
      },
      {
        id: 'pabi_avodah_integrity',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'A Tunic Given to the Public', he: 'כתונת של מאה מנה' },
        narration: {
          en: 'The mother of Yishmael ben Pabi made him a tunic worth a hundred maneh. He wore it for individual service (avodas yachid) and transferred it to the public. The Azarah itself called for him to enter and serve. Yet Abba Shaul ben Batnis laments over his household, whose servants beat the people with sticks.',
          he: 'אמו של ישמעאל בן פאבי עשתה לו כתונת של מאה מנה. הוא עבד בה עבודת יחיד ומסרה לציבור. העזרה עצמה צווחה: ״שאו שערים ראשיכם ויכנס ישמעאל בן פאבי״. ועם זאת קונן אבא שאול בן בטנית על ביתו: ״אוי לי מאגרופן״, כי עבדיהם חובטים את העם במקלות.',
        },
        citation: { en: 'Yoma 35b · Pesachim 57a', he: 'יומא ל״ה ע״ב · פסחים נ״ז ע״א' },
        sourceId: 'bigdei_kehunah_maintenance',
        glide: [
          { t: 0, pos: [21.0, 18.6, 43.2], target: [20.0, 16.0, 34.2], fov: 52 },
          { t: 8, pos: [23.3, 18.8, 46.6], target: [18.5, 16.3, 35.8], fov: 46 },
        ],
      },
      {
        id: 'sages_measure_legacy',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'Two Lists in the Mishnah', he: 'אלו לשבח ואלו לגנאי' },
        narration: {
          en: 'Here the Sages gather facing Sha’ar Nikanor and study two lists. Ben Gamla, Ben Katin, Monbaz, Helene and Nikanor gave to the Beis HaMikdash and are praised. The second list names those who would not teach. The Gemara says that the others found an answer, but Ben Kamtzar did not.',
          he: 'כאן נראים חכמים מתאספים מול שער ניקנור ולומדים שתי רשימות. בן גמלא, בן קטין, מונבז, הילני וניקנור הידרו את המקדש ונזכרים לשבח. ״ואלו לגנאי״: אלה שלא רצו ללמד. ״כולן מצאו תשובה לדבריהם, בן קמצר לא מצא תשובה לדבריו״.',
        },
        citation: { en: 'Mishnah Yoma 3:9–11 · Yoma 38a–b', he: 'משנה יומא ג׳, ט׳–י״א · יומא ל״ח ע״א–ע״ב' },
        sourceId: 'sheni_nikanor_doors',
        glide: [
          { t: 0, pos: [50.5, 11.0, -3.5], target: [53.5, 8.2, -12.5], fov: 52 },
          { t: 10, pos: [48.5, 10.2, -7.0], target: [53.8, 8.0, -12.0], fov: 48 },
        ],
      },
      {
        id: 'zecher_tzaddik_livrachah',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'The Memory of the Righteous', he: '״זכר צדיק לברכה״' },
        narration: {
          en: 'Afternoon light comes through Sha’ar Nikanor and falls on the fifteen round steps. Of those who gave to honor the Beis HaMikdash, the Mishnah says: “Zecher tzaddik livrachah”, the memory of the righteous is for a blessing. Whoever mentions a tzaddik should bless him.',
          he: 'אור אחר הצהריים בוקע משער ניקנור ונופל על חמש עשרה המעלות העגולות. על הראשונים, שנתנו והידרו, נאמר במשנה: ״זכר צדיק לברכה״. וכל המזכיר את הצדיק נותן לו ברכה.',
        },
        citation: { en: 'Mishnah Yoma 3:11 · Yoma 37a, 38b · Mishlei 10:7', he: 'משנה יומא ג׳, י״א · יומא ל״ז ע״א, ל״ח ע״ב · משלי י׳, ז׳' },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [56, 13.5, 14], target: [33, 12.5, 0], fov: 52 },
          { t: 8, pos: [32.7, 12.8, 11.6], target: [39.6, 10.2, 2], fov: 46 },
        ],
      },
    ],
  },

  nakdimon_twelve_cisterns: {
    id: 'nakdimon_twelve_cisterns',
    title: { en: 'Nakdimon ben Gurion & the Twelve Water Cisterns', he: 'נקדימון בן גוריון ושנים־עשר מעיינות המים' },
    sourceBadge: { en: 'Ta’anis 19b–20a · Avos deRabbi Nosson 6', he: 'תענית י״ט ע״ב–כ׳ ע״א · אבות דרבי נתן ו׳' },
    // The Gemara does not say where the twelve cisterns were. They are staged south of the Soreg on Har HaBayis (z = 120).
    scenes: [
      {
        id: 'nakdimon_parched_pilgrims',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'bikkurim_flute',
        title: { en: 'Water for the Olei Regel', he: '״הלויני שתים עשרה מעיינות מים״' },
        narration: {
          en: 'All Israel comes up to Jerusalem for the festival, and there is no water to drink. Nakdimon ben Gurion goes to a Roman official (hegmon) and borrows twelve cisterns of water for the pilgrims. He promises to return twelve cisterns of water by a set day, or to pay twelve talents of silver.',
          he: 'כל ישראל עולים לרגל לירושלים, ואין להם מים לשתות. נקדימון בן גוריון הולך אצל הגמון רומי ולווה ממנו ״שתים עשרה מעיינות מים״ לעולי הרגל. הוא מתחייב להשיב לו מים כנגדם עד יום קבוע, או לשלם שתים עשרה כיכר כסף.',
        },
        citation: { en: 'Ta’anis 19b', he: 'תענית י״ט ע״ב' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [109, 10.5, 146], target: [100, 2, 121], fov: 54 },
          { t: 10, pos: [104, 7.2, 140], target: [100, 2.2, 122], fov: 54 },
        ],
      },
      {
        id: 'nakdimon_creditor_deadline',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“I Still Have Time Today”', he: '״עדיין יש לי שהות ביום״' },
        narration: {
          en: 'The day arrives, and no rain has fallen. In the morning, at noon and again in the afternoon the Roman official demands his water or his silver. Each time Nakdimon answers that the day is not over. The official laughs: “All year there was no rain, and now it will rain?”',
          he: 'הגיע הזמן, ולא ירדו גשמים. בשחרית, בצהריים ובמנחה תובע ההגמון את המים או את הכסף, ונקדימון משיב: ״עדיין יש לי שהות ביום״. ההגמון לועג לו: ״כל השנה כולה לא ירדו גשמים, ועכשיו ירדו גשמים?!״',
        },
        citation: { en: 'Ta’anis 19b–20a', he: 'תענית י״ט ע״ב–כ׳ ע״א' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [91, 8, 140], target: [100.5, 2.2, 127.5], fov: 54 },
          { t: 10, pos: [95, 5.8, 136], target: [100.5, 2.4, 127.5], fov: 50 },
        ],
      },
      {
        id: 'nakdimon_mikdash_prayer',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“For Your Honor I Did It”', he: '״אלא לכבודך עשיתי״' },
        narration: {
          en: 'Nakdimon enters the Beis HaMikdash in sorrow, wraps himself and prays. Here he is shown in Ezras Nashim. “Master of the Universe, it is known before You that I did not do this for my own honor or for my father’s house, but for Your honor, so that the pilgrims would have water!”',
          he: 'נקדימון נכנס לבית המקדש כשהוא עצוב, מתעטף ועומד בתפילה. כאן הוא נראה בעזרת נשים. ״רבונו של עולם! גלוי וידוע לפניך שלא לכבודי עשיתי, ולא לכבוד בית אבא עשיתי, אלא לכבודך עשיתי, שיהו מים מצויין לעולי רגלים״.',
        },
        citation: { en: 'Ta’anis 20a', he: 'תענית כ׳ ע״א' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [75, 13, 11], target: [94.7, 8.6, 13.9], fov: 50 },
          { t: 8, pos: [82.9, 10.3, 12.7], target: [94.7, 8.8, 13.9], fov: 46 },
        ],
      },
      {
        id: 'nakdimon_rain_and_sun',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'Rain, and Then the Sun', he: '״נתפזרו העבים וזרחה החמה״' },
        narration: {
          en: 'At once rain falls, and the twelve cisterns fill and overflow. The official claims that the sun has already set and the rain is his. Nakdimon goes back into the Beis HaMikdash and prays again. The clouds part and the sun shines: the day is not over. For this he is called Nakdimon — because the sun broke through for him.',
          he: 'מיד יורדים גשמים, עד שנתמלאו שתים עשרה המעיינות והותירו. ההגמון טוען: כבר שקעה חמה, והגשמים ברשותי ירדו. נקדימון חוזר ונכנס לבית המקדש ומתפלל שוב. ״מיד נתפזרו העבים וזרחה החמה״. לכן נקרא שמו נקדימון, ״שנקדרה חמה בעבורו״.',
        },
        citation: { en: 'Ta’anis 20a · Avos deRabbi Nosson 6', he: 'תענית כ׳ ע״א · אבות דרבי נתן ו׳' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [115, 12.5, 144], target: [100, 3, 122], fov: 54 },
          { t: 10, pos: [108, 8.8, 139], target: [100, 3.6, 122], fov: 54 },
        ],
      },
    ],
  },

  omer_night_harvest: {
    id: 'omer_night_harvest',
    title: { en: 'The Omer Night Harvest & Shtei HaLechem', he: 'קציר העומר בלילה ושתי הלחם' },
    sourceBadge: { en: 'Mishnah Menachos 10:3–4 · Menachos 65a–b, 76b · Avos 5:5', he: 'משנה מנחות י׳, ג׳–ד׳ · מנחות ס״ה ע״א–ע״ב, ע״ו ע״ב · אבות ה׳, ה׳' },
    // Tosefta Menachos 10 puts the barley field outside Jerusalem (`FESTIVAL_SITES.field = [524, -130.2, 25]` in the Kidron valley).
    // Mishnah Menachos 5:6 and Rambam, Temidin 7:12: the Omer is waved east of the Mizbeach, then brought near the southwest corner. Scene 3 shows the eastern tenufah waving.
    // The engine has no separate night preset. Night scenes use `twilight`.
    scenes: [
      {
        id: 'omer_kidron_reaping',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: '“Shall I Reap?” “Reap!”', he: '״אקצור?״ ״קצור!״' },
        narration: {
          en: 'It is the night after the first day of Pesach. Crowds from the nearby towns gather at a barley field in the Kidron valley outside Jerusalem to reap three se’ah. “Has the sun set?” “Yes!” “With this sickle?” “Yes!” “In this basket?” “Yes!” On Shabbos he also asks, “On this Shabbos?” “Yes!” “Shall I reap?” “Reap!” Each question is asked three times.',
          he: 'מוצאי יום טוב הראשון של פסח. בני העיירות הסמוכות מתכנסים אצל שדה שעורים בנחל קדרון שמחוץ לירושלים לקצור שלוש סאין. ״בא השמש?״ ״הין!״ ״מגל זו?״ ״הין!״ ״קופה זו?״ ״הין!״ ובשבת שואל גם: ״שבת זו?״ ״הין!״ ״אקצור?״ ״קצור!״ שלוש פעמים על כל דבר ודבר.',
        },
        citation: { en: 'Mishnah Menachos 10:1, 10:3 · Menachos 65a · Tosefta Menachos 10', he: 'משנה מנחות י׳, א׳, ג׳ · מנחות ס״ה ע״א · תוספתא מנחות י׳' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [536, -118.0, 11], target: [524, -128.0, 25], fov: 54 },
          { t: 8, pos: [536.4, -123.9, 33.7], target: [523.1, -127.4, 21.8], fov: 46 },
        ],
      },
      {
        id: 'omer_thirteen_sieves',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Thirteen Sieves, One Issaron', he: '״מנופה בשלוש עשרה נפה״' },
        narration: {
          en: 'The same night the barley is brought to the Azarah. It is roasted in a pan full of holes, so that the fire reaches every grain, and spread out for the wind to blow through it. It is coarsely ground and then sifted through thirteen sieves, until one issaron of fine barley flour is left for the Omer.',
          he: 'באותו לילה מביאים את השעורים לעזרה וקולים אותן באבוב מנוקב, ״כדי שיהא האור שולט בכולו״. שוטחים אותן בעזרה והרוח מנשבת בהן, וטוחנים אותן בריחיים של גרוסות. מן הקמח מוציאים עשרון אחד, ״שהוא מנופה בשלוש עשרה נפה״.',
        },
        citation: { en: 'Mishnah Menachos 10:4 · Menachos 76b', he: 'משנה מנחות י׳, ד׳ · מנחות ע״ו ע״ב' },
        sourceId: 'sacred_measures',
        glide: [
          { t: 0, pos: [-30, 22.2, 46], target: [-34, 18, 33.5], fov: 54 },
          { t: 10, pos: [-27, 20.4, 42], target: [-34, 18.2, 33.5], fov: 52 },
        ],
      },
      {
        id: 'omer_tenufah_waving',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'The New Grain Is Permitted', he: '״משקרב העומר הותר החדש מיד״' },
        narration: {
          en: 'The Kohen mixes the flour with oil and adds levonah. He waves the Omer east of the Mizbeach, shown here, forward and back, up and down. Then he brings it to touch the southwest corner (hagashah) and burns the kometz on the Mizbeach. Now all Israel may eat from the new grain.',
          he: 'הכהן בולל את הקמח בשמן ונותן עליו לבונה. הוא מניף את העומר במזרח המזבח, כפי שנראה כאן, ״מוליך ומביא, מעלה ומוריד״. אחר כך הוא מגיש אותו לקרן דרומית מערבית של המזבח, קומץ ומקטיר. ״משקרב העומר הותר החדש מיד״.',
        },
        citation: { en: 'Mishnah Menachos 5:6, 10:4–5 · Menachos 68a–b · Rambam, Temidin 7:12', he: 'משנה מנחות ה׳, ו׳; י׳, ד׳–ה׳ · מנחות ס״ח ע״א–ע״ב · רמב״ם הלכות תמידין ומוספין ז׳, י״ב' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [16, 22.5, 22], target: [6, 18.2, 14], fov: 54 },
          { t: 10, pos: [13, 20.8, 19], target: [6, 18.4, 14], fov: 52 },
        ],
      },
      {
        id: 'omer_shtei_halechem',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'Fifty Days Later, Two Loaves', he: '״לחם תנופה שתיים״' },
        narration: {
          en: 'Israel counts seven weeks from the Omer, and on the fiftieth day comes Shavuos. Two loaves of new wheat, baked as chametz, are waved together with two lambs, a communal peace offering. The Mishnah counts this among the ten miracles: no disqualification was ever found in the Omer or in the Shtei HaLechem.',
          he: 'ישראל סופרים שבעה שבועות מן העומר, וביום החמישים חל חג השבועות. ״ממושבותיכם תביאו לחם תנופה שתיים… חמץ תאפינה״. מניפים את שתי הלחם עם שני כבשי עצרת, שלמי ציבור. ואחד מעשרת הניסים הוא ש״לא נמצא פסול בעומר ובשתי הלחם״.',
        },
        citation: { en: 'Vayikra 23:15–20 · Mishnah Menachos 5:6 · Avos 5:5', he: 'ויקרא כ״ג, ט״ו–כ׳ · משנה מנחות ה׳, ו׳ · אבות ה׳, ה׳' },
        sourceId: 'korban_shelamim_todah',
        glide: [
          { t: 0, pos: [-0.2, 29.6, -7.2], target: [8.9, 19.8, 20.8], fov: 54 },
          { t: 8, pos: [8.9, 21.3, 9], target: [8.9, 18.8, 20.8], fov: 46 },
        ],
      },
    ],
  },

  ten_miracles_mikdash: {
    id: 'ten_miracles_mikdash',
    title: { en: 'The Ten Open Miracles of the Beis HaMikdash', he: 'עשרה ניסים שנעשו לאבותינו בבית המקדש' },
    sourceBadge: { en: 'Mishnah Avos 5:5 · Yoma 21a–b', he: 'משנה אבות ה׳, ה׳ · יומא כ״א ע״א–ע״ב' },
    // Yoma 21b: the smoke could lean and sway like a palm tree, but it never scattered.
    // Yoma 21b also counts the Shechinah among five things that the Second Temple lacked, or had in a lesser way. The narration does not describe it as fully present in this era.
    // The crowd bows in the Azarah. Ezras Nashim is used here because the camera has room.
    scenes: [
      {
        id: 'miracle_straight_smoke',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Wind Did Not Win', he: '״ולא נצחה הרוח את עמוד העשן״' },
        narration: {
          en: 'The Mishnah lists ten miracles that were done for our fathers in the Beis HaMikdash. This is one of them: the wind never overcame the pillar of smoke that rose from the Mizbeach. The Gemara explains that it could sway like a palm tree, but it never scattered.',
          he: '״עשרה ניסים נעשו לאבותינו בבית המקדש״. אחד מהם הוא ש״לא נצחה הרוח את עמוד העשן״ העולה מן המזבח. הגמרא מפרשת שהעשן הולך ובא כדקל, אבל אינו מתפזר.',
        },
        citation: { en: 'Mishnah Avos 5:5 · Yoma 21a–b', he: 'משנה אבות ה׳, ה׳ · יומא כ״א ע״א–ע״ב' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [8, 22, 44], target: [-13, 25, 0], fov: 60 },
          { t: 10, pos: [7, 21, 37], target: [-13, 30, 0], fov: 62 },
        ],
      },
      {
        id: 'miracle_rain_altar_fire',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Rain Did Not Put Out the Fire', he: '״ולא כבו גשמים אש של עצי המערכה״' },
        narration: {
          en: 'The Mizbeach stands under the open sky. Rain falls on the courtyard, on the Kohanim and on the woodpile itself. Yet the rain never put out the fire of the wood on the Mizbeach.',
          he: 'המזבח עומד במקום מגולה, תחת כיפת השמים. הגשם יורד על העזרה, על הכהנים ועל עצי המערכה עצמם. ואף על פי כן, ״מעולם לא כבו גשמים אש של עצי המערכה״.',
        },
        citation: { en: 'Mishnah Avos 5:5, Bartenura · Yoma 21a', he: 'משנה אבות ה׳, ה׳ וברטנורא · יומא כ״א ע״א' },
        sourceId: 'avodah_mizbeach',
        glide: [
          { t: 0, pos: [22, 30, -29], target: [-6, 22, 0], fov: 58 },
          { t: 10, pos: [18, 28, -24], target: [-7, 22.5, 1], fov: 58 },
        ],
      },
      {
        id: 'miracle_standing_prostrating',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'Crowded Standing, Roomy Bowing', he: '״עומדים צפופים ומשתחווים רווחים״' },
        narration: {
          en: 'On the festivals the people stand pressed together. But when they bow down, there is room for everyone. Rashi explains that four amos open up between one person and the next, so that nobody hears his neighbor’s confession and nobody is shamed. The crowd is shown here in Ezras Nashim.',
          he: 'ברגל עומדים ישראל צפופים ודחוקים זה אצל זה. וכשהם משתחווים, יש מקום לכולם. רש״י מפרש שהמקום מרחיב עד שיש ביניהם ארבע אמות, ״שלא ישמע איש וידוי של חבירו, שלא יכלם״. כאן נראה הקהל בעזרת נשים.',
        },
        citation: { en: 'Mishnah Avos 5:5 · Yoma 21a, Rashi', he: 'משנה אבות ה׳, ה׳ · יומא כ״א ע״א, רש״י' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [98, 28, 34], target: [68, 6.5, 4], fov: 58 },
          { t: 8, pos: [60.1, 11.3, 18.6], target: [70.3, 8.8, 12.7], fov: 46 },
        ],
      },
      {
        id: 'miracle_spotless_azarah',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'No Fly and No Spoiled Meat', he: '״ולא נראה זבוב בבית המטבחיים״' },
        narration: {
          en: 'North of the Mizbeach is Beis HaMitbachayim, where the korbanos are prepared on marble tables in the heat of the day. No fly was ever seen there, and the holy meat never spoiled. Whoever came to serve Hashem in His House could see these miracles.',
          he: 'מצפון למזבח נמצא בית המטבחיים, ושם מכינים את הקורבנות על שולחנות של שיש בחום היום. ״ולא הסריח בשר הקודש מעולם, ולא נראה זבוב בבית המטבחיים״. כל הבא לעבוד את ה׳ בביתו היה יכול לראות את הניסים האלה.',
        },
        citation: { en: 'Mishnah Avos 5:5 · Yoma 21a · Mishnah Middos 3:5', he: 'משנה אבות ה׳, ה׳ · יומא כ״א ע״א · משנה מדות ג׳, ה׳' },
        sourceId: 'beis_hamitbachayim',
        glide: [
          { t: 0, pos: [4, 22, -46], target: [-6, 17.5, -34], fov: 54 },
          { t: 10, pos: [0, 20.5, -42], target: [-6, 17.5, -34], fov: 52 },
        ],
      },
    ],
  },

  choni_hameagel_rain: {
    id: 'choni_hameagel_rain',
    title: { en: 'Choni HaMe’agel & the Rain Prayer', he: 'חוני המעגל ותפילת הגשמים' },
    sourceBadge: { en: 'Mishnah Ta’anis 3:8 · Ta’anis 23a', he: 'משנה תענית ג׳, ח׳ · תענית כ״ג ע״א' },
    // Choni HaMe’agel & Shimon ben Shetach lived in the Hasmonean era (~65 BCE), before Herod’s Temple renovation, so all four scenes use `bayis_sheni_ezra`.
    // The sources do not say where Choni drew his circle. It is staged on Har HaBayis south of the Soreg. The people ascend to Har HaBayis & Azarah for the par hoda’ah after the rain (Ta’anis 23a).
    scenes: [
      {
        id: 'choni_adar_drought',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'Adar, and Still No Rain', he: '״יצא רוב אדר ולא ירדו גשמים״' },
        narration: {
          en: 'Most of Adar has passed, and no rain has fallen. The people ask Choni HaMe’agel to pray. He is so sure of an answer that he tells them to bring in their clay Pesach ovens, so that the rain will not ruin them. He prays, but no rain comes. The prayer is shown south of the Soreg on Har HaBayis.',
          he: '״פעם אחת יצא רוב אדר ולא ירדו גשמים״. אומרים לחוני המעגל: ״התפלל שירדו גשמים״. הוא בטוח שייענה, ואומר להם: ״צאו והכניסו תנורי פסחים, בשביל שלא יימוקו״. הוא מתפלל, והגשמים אינם יורדים. המעמד מוצג כאן בדרום הר הבית שמחוץ לסורג.',
        },
        citation: { en: 'Mishnah Ta’anis 3:8 · Ta’anis 23a', he: 'משנה תענית ג׳, ח׳ · תענית כ״ג ע״א' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [80, 10.5, 132], target: [85, 2.2, 112], fov: 54 },
          { t: 8, pos: [73.4, 5.3, 113.3], target: [85.1, 2.8, 112.1], fov: 46 },
        ],
      },
      {
        id: 'choni_chalk_circle',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'He Draws a Circle and Stands Inside', he: '״עג עוגה ועמד בתוכה״' },
        narration: {
          en: 'Choni draws a circle and stands inside it. “Master of the Universe, Your children have turned to me, because I am like a member of Your household. I swear by Your great Name that I will not move from here until You have mercy on Your children.”',
          he: 'חוני ״עג עוגה ועמד בתוכה״, ואומר: ״רבונו של עולם, בניך שמו פניהם עליי, שאני כבן בית לפניך. נשבע אני בשמך הגדול שאיני זז מכאן עד שתרחם על בניך״.',
        },
        citation: { en: 'Mishnah Ta’anis 3:8 · Ta’anis 23a', he: 'משנה תענית ג׳, ח׳ · תענית כ״ג ע״א' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [74, 9.8, 122], target: [85, 2, 112], fov: 52 },
          { t: 10, pos: [77, 7.6, 119], target: [85, 2.2, 112], fov: 48 },
        ],
      },
      {
        id: 'choni_rain_of_blessing',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'Rain of Goodwill, Blessing and Generosity', he: '״גשמי רצון, ברכה ונדבה״' },
        narration: {
          en: 'A few drops fall. “This is not what I asked for, but rain to fill cisterns, ditches and caves.” Then it pours down in fury. “This is not what I asked for, but rain of goodwill, blessing and generosity.” Now the rain falls as it should.',
          he: '״התחילו גשמים מנטפין״. אומר חוני: ״לא כך שאלתי, אלא גשמי בורות, שיחין ומערות״. מתחילים הגשמים לירד בזעף. ״לא כך שאלתי, אלא גשמי רצון, ברכה ונדבה״. עכשיו הם יורדים כתיקונם.',
        },
        citation: { en: 'Mishnah Ta’anis 3:8 · Ta’anis 23a', he: 'משנה תענית ג׳, ח׳ · תענית כ״ג ע״א' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [71, 10.5, 124], target: [85, 2.8, 112], fov: 54 },
          { t: 8, pos: [73.4, 5.3, 110.8], target: [85.1, 2.8, 112.1], fov: 46 },
        ],
      },
      {
        id: 'choni_thanksgiving_mount',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'A Bull of Thanks on Har HaBayis', he: '״הביאו לי פר הודאה״' },
        narration: {
          en: 'The rain does not stop, and the people go up to Har HaBayis because of it. Choni asks for a bull of thanksgiving. He leans both hands on it and prays that the rain will end. The clouds scatter and the sun shines. Shimon ben Shetach sends him word: “If you were not Choni, I would put you under a ban. But what can I do? You are like a son who begs his father, and his father does what he asks.”',
          he: 'הגשמים אינם פוסקים, והעם עולה מפניהם להר הבית. חוני מבקש: ״הביאו לי פר הודאה״. הוא סומך עליו את שתי ידיו ומתפלל שייפסקו הגשמים. העבים מתפזרים והחמה זורחת. שולח לו שמעון בן שטח: ״אלמלא חוני אתה, גוזרני עליך נידוי. אבל מה אעשה לך, שאתה מתחטא לפני המקום ועושה לך רצונך, כבן שמתחטא על אביו ועושה לו רצונו״.',
        },
        citation: { en: 'Mishnah Ta’anis 3:8 · Ta’anis 23a (Rashi) · Mishlei 23:25', he: 'משנה תענית ג׳, ח׳ · תענית כ״ג ע״א ורש״י · משלי כ״ג, כ״ה' },
        sourceId: 'azarah',
        glide: [
          { t: 0, pos: [21, 21.8, 12.5], target: [10.6, 17.6, 0], fov: 54 },
          { t: 10, pos: [19.5, 20.4, 9.5], target: [10.2, 17.8, 0], fov: 50 },
        ],
      },
    ],
  },

  nikanor_metzora_threshold: {
    id: 'nikanor_metzora_threshold',
    title: { en: 'Sha’ar Nikanor & the Threshold of Purification', he: 'שער ניקנור וסף טהרת המצורע' },
    sourceBadge: { en: 'Mishnah Negaim 14:8–10 · Sotah 7a · Middos 2:5 · Rambam, Mechusrei Kapparah 1:2–4', he: 'משנה נגעים י״ד, ח׳–י׳ · סוטה ז׳ ע״א · מידות ב׳, ה׳ · רמב״ם מחוסרי כפרה א׳, ב׳–ד׳' },
    // Pesachim 85b gives the reason that Sha’ar Nikanor was not sanctified. The order of the rite is in Rambam, Mechusrei Kapparah 4:1–2.
    // Rabbi Yehudah (Negaim 14:8) does not require the immersion on the eighth day. The scene follows the first opinion.
    // The family meeting in scene 4 is an artistic addition.
    scenes: [
      {
        id: 'metzora_chamber_exit',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Eighth Day Begins', he: '״טבל בלשכת המצורעים״' },
        narration: {
          en: 'He has counted seven days, shaved and immersed. On the eighth day he immerses once more (his third immersion overall), in Lishkas HaMetzora’im, the open chamber in the northwest corner of Ezras Nashim. Now he comes out in clean clothes, on his way to Sha’ar Nikanor.',
          he: 'המיטהר ספר שבעה ימים, גילח וטבל. ביום השמיני הוא טובל פעם נוספת (טבילה שלישית בסך הכול) בלשכת המצורעים, הלשכה הצפונית מערבית של עזרת הנשים, שאינה מקורה. עכשיו הוא יוצא בבגדים נקיים, בדרכו אל שער ניקנור.',
        },
        citation: { en: 'Mishnah Negaim 14:8 · Middos 2:5 · Rambam, Mechusrei Kapparah 4:1', he: 'משנה נגעים י״ד, ח׳ · מידות ב׳, ה׳ · רמב״ם הלכות מחוסרי כפרה ד׳, א׳' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [43, 13.5, -16.5], target: [48, 8.4, -28.0], fov: 56 },
          { t: 10, pos: [45, 11.2, -18.5], target: [48, 8.0, -24.5], fov: 52 },
        ],
      },
      {
        id: 'metzora_fifteen_steps',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'Up the Fifteen Steps', he: '״ששם מטהרין את המצורעין״' },
        narration: {
          en: 'Fifteen steps, rounded like half a threshing floor, lead from Ezras Nashim up to Sha’ar Nikanor. He is healed and pure, but until his offerings are brought his atonement is incomplete, and he may not enter the Azarah. He stands at this gate, where the Kohanim also purify women after childbirth.',
          he: 'חמש עשרה מעלות ״מוקפות כחצי גורן עגולה״ עולות מעזרת הנשים אל שער ניקנור. המיטהר כבר נרפא וטבל, אבל הוא ״מחוסר כפרה״ עד שיביא את קורבנותיו, ואינו נכנס לעזרה. הוא עומד בשער זה, ״ששם… מטהרין את היולדות ומטהרין את המצורעין״.',
        },
        citation: { en: 'Middos 2:5 · Sotah 7a · Rambam, Mechusrei Kapparah 1:1, 4:2', he: 'מידות ב׳, ה׳ · סוטה ז׳ ע״א · רמב״ם הלכות מחוסרי כפרה א׳, א׳; ד׳, ב׳' },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [61, 14, -14], target: [41, 9.5, -2], fov: 56 },
          { t: 10, pos: [57.5, 13, -11], target: [38.5, 11, -1], fov: 52 },
        ],
      },
      {
        id: 'metzora_nikanor_rite',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'He Stands in the Gate, the Kohen Stands Inside', he: '״הכהן מבפנים והמצורע מבחוץ״' },
        narration: {
          en: 'Sha’ar Nikanor was not given the holiness of the Azarah, so that he can stand there and reach inside. He puts in his head, and the Kohen places blood of the Asham on his right ear. He puts in his hand, for the right thumb, and his foot, for the right big toe. Then oil from the log is placed on the same spots.',
          he: '״מפני מה לא נתקדשה שער ניקנור? מפני שמצורעין עומדין שם ומכניסין בהונות ידם״. ״הכניס ראשו, ונתן על תנוך אוזנו. ידו, ונתן על בוהן ידו. רגלו, ונתן על בוהן רגלו״. תחילה נותן הכהן מדם האשם, ואחר כך נותן מלוג השמן ״על מקום דם האשם״.',
        },
        citation: { en: 'Vayikra 14:14–18 · Mishnah Negaim 14:8–10 · Pesachim 85b · Rambam, Mechusrei Kapparah 4:2', he: 'ויקרא י״ד, י״ד–י״ח · משנה נגעים י״ד, ח׳–י׳ · פסחים פ״ה ע״ב · רמב״ם הלכות מחוסרי כפרה ד׳, ב׳' },
        sourceId: 'taharas_hametzora_rite',
        glide: [
          { t: 0, pos: [-2.1, 30.1, 5.8], target: [25.4, 17.3, 0], fov: 54 },
          { t: 8, pos: [15.2, 18.8, 5.9], target: [25.4, 16.3, 0], fov: 46 },
        ],
      },
      {
        id: 'metzora_restored_family',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'Home Among His People', he: '״וכיפר עליו הכהן וטהר״' },
        narration: {
          en: 'While he was a metzora he had to sit alone, outside the camp. Now his offerings have been brought, the Kohen has atoned for him, and he is pure. He goes down into Ezras Nashim, where his family and friends are waiting for him.',
          he: 'כל ימי נגעו נאמר עליו: ״בדד יישב, מחוץ למחנה מושבו״. עכשיו הובאו קורבנותיו, ״וכיפר עליו הכהן וטהר״. הוא יורד אל עזרת הנשים, ושם מחכים לו בני משפחתו וחבריו.',
        },
        citation: { en: 'Vayikra 13:46, 14:20', he: 'ויקרא י״ג, מ״ו; י״ד, כ׳' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [79, 13, 29], target: [64.5, 8, 18], fov: 54 },
          { t: 10, pos: [75, 11, 26], target: [64.5, 8.2, 18], fov: 50 },
        ],
      },
    ],
  },

  tzitz_choshen_vestments: {
    id: 'tzitz_choshen_vestments',
    title: { en: 'The Tzitz & Choshen: Eight Golden Vestments', he: 'הציץ והחושן — שמונה בגדי זהב של הכהן הגדול' },
    sourceBadge: { en: 'Shemos 28:1–39 · Yoma 71b–73b · Zevachim 88b · Rambam, Klei HaMikdash 8–10', he: 'שמות כ״ח, א׳–ל״ט · יומא ע״א ע״ב–ע״ג ע״ב · זבחים פ״ח ע״ב · רמב״ם כלי המקדש ח׳–י׳' },
    // In the Second House the Urim veTumim completed the eight garments, but they were not consulted (Rambam, Klei HaMikdash 10:10).
    // Zevachim 88b: 72 bells, or 36 according to Rabbi Dosa in the name of Rabbi Yehudah. The model follows the Me’il setting.
    // Scene 4 stands on the Ulam steps. At x = -44 the tread is at y = 20.5, not at the Azarah floor.
    scenes: [
      {
        id: 'vestments_eight_garments',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Eight Garments, Each One Atones', he: '״אף בגדי כהונה מכפרין״' },
        narration: {
          en: 'Kohanim lay out the eight garments of the Kohen Gadol: tunic, trousers, sash, turban, Me’il, Ephod, Choshen and Tzitz. The Torah places the garments next to the offerings, and the Gemara explains why. Just as offerings atone, so do the garments. The turban, which is worn high, atones for haughtiness.',
          he: 'הכהנים מכינים את שמונת הבגדים של הכהן הגדול: כתונת, מכנסיים, אבנט, מצנפת, מעיל, אפוד, חושן וציץ. התורה סמכה את פרשת הבגדים לפרשת הקורבנות: ״מה קורבנות מכפרין, אף בגדי כהונה מכפרין״. על המצנפת הניתנת בראש אומרת הגמרא: ״יבוא דבר שבגובה, ויכפר על גובה״.',
        },
        citation: { en: 'Shemos 28:4 · Mishnah Yoma 7:5 · Zevachim 88b', he: 'שמות כ״ח, ד׳ · משנה יומא ז׳, ה׳ · זבחים פ״ח ע״ב' },
        sourceId: 'kohen_gadol',
        glide: [
          { t: 0, pos: [17, 22.6, 41], target: [7.8, 18, 34.3], fov: 54 },
          { t: 10, pos: [14.5, 20.9, 38.5], target: [7.8, 18.1, 34.3], fov: 50 },
        ],
      },
      {
        id: 'vestments_choshen_ephod',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Names of the Tribes Over His Heart', he: '״ונשא אהרן את שמות בני ישראל״' },
        narration: {
          en: 'Twelve stones are set in gold on the Choshen, in four rows of three. Each one is engraved with the name of a tribe. Two Shoham stones on the shoulders of the Ephod carry the names again, six on each stone. In the Second Temple, the Urim veTumim remained inside the Choshen to complete the eight garments, but were no longer consulted (Rambam, Klei HaMikdash 10:10).',
          he: 'שתים עשרה אבנים קבועות בחושן במשבצות זהב, ״ארבעה טורים אבן״, ועל כל אבן חקוק שם של שבט. על כתפות האפוד שתי אבני שוהם, ״שישה משמותם על האבן האחת״, ושישה על השנייה. בבית שני נכללו האורים והתומים בחושן כדי להשלים את שמונת הבגדים, אך לא היו נשאלין בהם (רמב״ם כלי המקדש י׳, י׳).',
        },
        citation: { en: 'Shemos 28:9–12, 28:17–21, 28:29 · Rambam, Klei HaMikdash 9:6–9, 10:10', he: 'שמות כ״ח, ט׳–י״ב, י״ז–כ״א, כ״ט · רמב״ם הלכות כלי המקדש ט׳, ו׳–ט׳; י׳, י׳' },
        sourceId: 'choshen_mishpat',
        glide: [
          { t: 0, pos: [15, 20.6, 37], target: [8.2, 18.3, 34.3], fov: 48 },
          { t: 10, pos: [13.2, 19.8, 35.8], target: [8.1, 18.65, 34.2], fov: 48 },
        ],
      },
      {
        id: 'vestments_tzitz_forehead',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“Kodesh LaHashem”', he: '״קדש לה׳״' },
        narration: {
          en: 'The Tzitz is a plate of pure gold, two fingers wide, that reaches from ear to ear. The words “Kodesh LaHashem” stand out on it in raised letters. Three cords of techeiles tie it behind his head and over the Mitznefes (Rashi). The Rambam describes a single cord through its two ends. It rests on the forehead of the Kohen Gadol and atones for brazenness.',
          he: '״ועשית ציץ זהב טהור״. הציץ הוא ״כמין טס של זהב, ורוחב שתי אצבעות, ומוקף מאוזן לאוזן״. אותיותיו בולטות. לפי רש״י הוא קשור בשלושה פתילי תכלת, והרמב״ם מתאר פתיל אחד העובר בשני קצותיו. ״והיה על מצח אהרן״, ״וציץ מכפר על עזות פנים״.',
        },
        citation: { en: 'Shemos 28:36–38 · Rashi on Shemos 28:37 (three cords) · Shabbos 63b · Zevachim 88b · Rambam, Klei HaMikdash 9:1–2 (one cord)', he: 'שמות כ״ח, ל״ו–ל״ח · רש״י על שמות כ״ח, ל״ז (שלושה פתילים) · שבת ס״ג ע״ב · זבחים פ״ח ע״ב · רמב״ם הלכות כלי המקדש ט׳, א׳–ב׳ (פתיל אחד)' },
        sourceId: 'tzitz',
        glide: [
          { t: 0, pos: [15, 20.9, 31.5], target: [8, 19, 34], fov: 44 },
          { t: 10, pos: [12.2, 20, 32.8], target: [8, 19.2, 34], fov: 40 },
        ],
      },
      {
        id: 'vestments_meil_bells',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Sound of the Golden Bells', he: '״ונשמע קולו בבואו אל הקודש״' },
        narration: {
          en: 'The Kohen Gadol goes up the steps of the Ulam in the Me’il, which is all techeiles. Golden bells and pomegranates of techeiles, argaman, and crimson wool hang along its hem. The Gemara counts seventy-two bells, and Rabbi Dosa says thirty-six. Their sound is heard as he comes to the Kodesh, and it atones for the sound of lashon hara.',
          he: 'הכהן הגדול עולה במעלות האולם במעיל שכולו תכלת. בשוליו תלויים פעמוני זהב ורימונים של תכלת, ארגמן ותולעת שני. לדעת חכמים שבעים ושניים פעמונים, ולדעת רבי דוסא שלושים ושישה. ״ונשמע קולו בבואו אל הקודש״, ו״יבוא דבר שבקול, ויכפר על מעשה הקול״.',
        },
        citation: { en: 'Shemos 28:31–35 · Zevachim 88b · Rambam, Klei HaMikdash 9:3–4', he: 'שמות כ״ח, ל״א–ל״ה · זבחים פ״ח ע״ב · רמב״ם הלכות כלי המקדש ט׳, ג׳–ד׳' },
        sourceId: 'meil',
        glide: [
          { t: 0, pos: [-33, 25.6, 10.5], target: [-44, 22, 0], fov: 54 },
          { t: 8, pos: [-37.7, 24.8, -5], target: [-42.5, 22.3, 5.8], fov: 46 },
        ],
      },
    ],
  },

  sefiras_hashekel_vault: {
    id: 'sefiras_hashekel_vault',
    title: { en: 'Sefiras HaShekel & Terumas HaLishkah', he: 'מחצית השקל ותרומת הלשכה' },
    sourceBadge: { en: 'Mishnah Shekalim 1:1–3, 3:1–4, 6:5 · Rambam, Shekalim 1:9, 2:1–10', he: 'משנה שקלים א׳, א׳–ג׳, ג׳, א׳–ד׳, ו׳, ה׳ · רמב״ם שקלים א׳, ט׳; ב׳, א׳–י׳' },
    // Mishnah Shekalim 1:1, 1:3: the call is on 1 Adar, the tables open in the towns on 15 Adar and in the Mikdash on 25 Adar.
    // The sources do not say where the tables or the chamber of the Shekalim stood. They are staged in Ezras Nashim and in the south of the Azarah.
    // Scenes 2 and 3 stand at z = 51, south of the foot of the Kevesh. At z = 42 the ramp covers the floor.
    // The Mishnah does not say that the one who takes the Terumah is a Kohen. He is shown as one.
    scenes: [
      {
        id: 'shekel_adar_proclamation',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'The Call for the Half-Shekel', he: '״באחד באדר משמיעין על השקלים״' },
        narration: {
          en: 'On the first of Adar the call goes out for the half-shekel. On the fifteenth the money changers sit at their tables in the towns, and on the twenty-fifth they sit in the Mikdash, shown here in Ezras Nashim. Thirteen chests shaped like a shofar stand in the Mikdash. One is marked for this year’s shekalim and one for last year’s.',
          he: '״באחד באדר משמיעין על השקלים״. ״בחמישה עשר בו שולחנות היו יושבין במדינה. בעשרים וחמישה ישבו במקדש״, וכאן הם מוצגים בעזרת הנשים. ״שלושה עשר שופרות היו במקדש״: על אחד כתוב ״תקלין חדתין״, לשקלי שנה זו, ועל אחד ״תקלין עתיקין״, לשקלי השנה שעברה.',
        },
        citation: { en: 'Mishnah Shekalim 1:1, 1:3, 6:5 · Rambam, Shekalim 1:9, 2:2', he: 'משנה שקלים א׳, א׳, ג׳; ו׳, ה׳ · רמב״ם הלכות שקלים א׳, ט׳; ב׳, ב׳' },
        sourceId: 'adar_shulchanim',
        glide: [
          { t: 0, pos: [75, 15.5, -26.6], target: [95, 8.6, -20], fov: 52 },
          { t: 8, pos: [83.8, 11.3, -23.7], target: [95, 8.8, -20.1], fov: 46 },
        ],
      },
      {
        id: 'shekel_pocketless_entry',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Nowhere to Hide a Coin', he: '״והייתם נקיים מה׳ ומישראל״' },
        narration: {
          en: 'Three times a year coins are taken from the chamber of the shekalim. The one who goes in may not wear a garment with a fold, shoes, sandals, tefillin or an amulet. If he later grew poor or rich, people might say he sinned against the chamber or took from it. A person must be clear in the eyes of people, as he must be before Hashem.',
          he: '״בשלושה פרקים בשנה תורמין את הלשכה״. ״אין התורם נכנס לא בפרגוד חפות, ולא במנעל, ולא בסנדל, ולא בתפילין, ולא בקמיע״, שמא יעני ויאמרו ״מעוון הלשכה העני״, או שמא יעשיר ויאמרו: ״מתרומת הלשכה העשיר״. ״לפי שאדם צריך לצאת ידי הבריות כדרך שצריך לצאת ידי המקום, שנאמר: והייתם נקיים מה׳ ומישראל״.',
        },
        citation: { en: 'Mishnah Shekalim 3:1–2 · Bamidbar 32:22 · Rambam, Shekalim 2:10', he: 'משנה שקלים ג׳, א׳–ב׳ · במדבר ל״ב, כ״ב · רמב״ם הלכות שקלים ב׳, י׳' },
        sourceId: 'shekalim_terumas_halishkah',
        glide: [
          { t: 0, pos: [-1, 22.8, 46.5], target: [-15.5, 17.8, 50.8], fov: 54 },
          { t: 10, pos: [-4.5, 20.8, 47.5], target: [-15.5, 17.9, 50.8], fov: 50 },
        ],
      },
      {
        id: 'shekel_alef_beis_gimmel',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Alef, Beis, Gimmel', he: '״תרום, תרום, תרום״' },
        narration: {
          en: '“Shall I take?” he asks, and they answer three times: “Take!” He fills three baskets of three se’ah each, marked Alef, Beis and Gimmel, covering the first two with leather mats while leaving the third open. The first is for Eretz Yisrael, the second for the cities around it, and the third for Bavel, Madai and the distant lands. He also has in mind the coins that have not yet arrived.',
          he: '״אתרום?״ ״תרום, תרום, תרום!״ ״בשלוש קופות של שלוש שלוש סאין תורמין את הלשכה, וכתוב בהן אלף בית גימל״. מכסים את שתי הראשונות בקטבליות של עור ואת השלישית מניחים מגולה. הראשונה ״לשם ארץ ישראל״, השנייה ״לשם כרכים המקיפין לה״, והשלישית ״לשם בבל ולשם מדי ולשם מדינות הרחוקות״. הוא מתכוון גם על השקלים שעדיין לא הגיעו ללשכה.',
        },
        citation: { en: 'Mishnah Shekalim 3:2–4 · Rambam, Shekalim 2:5–9', he: 'משנה שקלים ג׳, ב׳–ד׳ · רמב״ם הלכות שקלים ב׳, ה׳–ט׳' },
        sourceId: 'shekalim_terumas_halishkah',
        glide: [
          { t: 0, pos: [-3, 22.6, 53.2], target: [-15.8, 17.4, 50.5], fov: 52 },
          { t: 10, pos: [-6.5, 20.6, 52.2], target: [-15.8, 17.5, 50.8], fov: 48 },
        ],
      },
      {
        id: 'shekel_equal_tamid',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'Every Jew Has an Equal Share', he: '״העשיר לא ירבה והדל לא ימעיט״' },
        narration: {
          en: 'The coins from the chamber buy the Tamid, the Musaf offerings and their libations, offered every morning and every afternoon for all Israel. “The rich shall not give more, and the poor shall not give less, than half a shekel.” Every one who gives has the same share in the daily offering (the coin bowl shown here is an emblem of that shared fund).',
          he: '״התרומה, מה היו עושין בה? לוקחין בה תמידין ומוספין ונסכיהם״. ״את הכבש האחד תעשה בבוקר, ואת הכבש השני תעשה בין הערביים״. ״העשיר לא ירבה והדל לא ימעיט ממחצית השקל״, ולכל הנותנים חלק שווה בקורבן התמיד (קערת השקלים שלפנינו אינה אלא סמל לקופה המשותפת).',
        },
        citation: { en: 'Shemos 30:15 · Bamidbar 28:4 · Mishnah Shekalim 4:1', he: 'שמות ל׳, ט״ו · במדבר כ״ח, ד׳ · משנה שקלים ד׳, א׳' },
        sourceId: 'avodah_mizbeach',
        glide: [
          { t: 0, pos: [10, 22.8, -34], target: [-3, 17.2, -23], fov: 56 },
          { t: 8, pos: [-13.3, 21.8, -30.7], target: [0.4, 18.8, -26.3], fov: 46 },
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
        audioCue: 'ketores_hush',
        title: {
          en: 'Three Ascending Courts Across Har HaBayis',
          he: 'שלושה בתי דין עולים מהר הבית אל העזרה',
        },
        narration: {
          en: 'A hard question of halachah comes up in a town of Israel, and the court there cannot settle it. Its sages go up to Yerushalayim. They ask the court at the entrance of Har HaBayis, then the court at the entrance of the Azarah. If neither knows, all of them go to the Great Sanhedrin in Lishkas HaGazis.',
          he: 'נולד ספק בהלכה באחת מערי ישראל, ובית הדין שבעיר אינו יודע להכריע. עולים חכמיו לירושלים. שואלים את בית הדין שעל פתח הר הבית, ומשם את בית הדין שעל פתח העזרה. אם לא שמעו, באים כולם אל בית הדין הגדול שבלשכת הגזית.',
        },
        citation: {
          en: 'Mishnah Sanhedrin 11:2 · Sanhedrin 86b, 88b · Rambam, Mamrim 1:4',
          he: 'משנה סנהדרין י״א, ב׳ · סנהדרין פ״ו ע״ב, פ״ח ע״ב · רמב״ם ממרים א׳, ד׳',
        },
        sourceId: 'har_courts_23',
        glide: [
          { t: 0, pos: [193, 10.6, -41.5], target: [211, 1.2, -22], fov: 54 },
          { t: 5, pos: [140, 46, -6], target: [62, 8, 8], fov: 56 },
          { t: 10, pos: [71.5, 17, 25], target: [57, 7.4, 14], fov: 54 },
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
          en: 'Lishkas HaGazis stands half on holy ground and half on ordinary ground. Only kings of the House of David may sit in the Azarah, so the Sanhedrin sits in the ordinary half. The seventy-one elders form a half circle so that they can see one another. Two scribes stand before them, and three rows of students sit facing them.',
          he: 'לשכת הגזית בנויה חציה בקודש וחציה בחול. אין ישיבה בעזרה אלא למלכי בית דוד בלבד, ולכן הסנהדרין יושבת בחציה שבחול. שבעים ואחד הזקנים יושבים כחצי גורן עגולה, כדי שיהיו רואים זה את זה. שני סופרי הדיינים עומדים לפניהם, ושלוש שורות של תלמידי חכמים יושבות מולם.',
        },
        citation: {
          en: 'Mishnah Sanhedrin 4:3–4 · Yoma 25a · Sanhedrin 88b',
          he: 'משנה סנהדרין ד׳, ג׳–ד׳ · יומא כ״ה ע״א · סנהדרין פ״ח ע״ב',
        },
        sourceId: 'har_sanhedrin_71',
        glide: [
          { t: 0, pos: [6.5, 27.6, 56.8], target: [13, 15.0, 69.4], fov: 66 },
          { t: 9, pos: [20, 27, 65.6], target: [11.4, 18.4, 70.6], fov: 50 },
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
          en: 'Here the Sanhedrin also judges the Kohanim. A Kohen in whom a disqualification is found dresses in black and leaves. A Kohen who is found fit dresses in white and goes in to serve with his brothers. They would make a day of rejoicing and say: “Blessed is HaMakom, for no disqualification was found in the offspring of Aharon.”',
          he: 'כאן יושבת הסנהדרין ודנה את הכהונה. כהן שנמצא בו פסול לובש שחורים, מתעטף שחורים ויוצא לו. וכהן שלא נמצא בו פסול לובש לבנים, נכנס ומשמש עם אחיו הכהנים. ויום טוב היו עושים, וכך היו אומרים: ״ברוך המקום ברוך הוא, שלא נמצא פסול בזרעו של אהרן״.',
        },
        citation: {
          en: 'Mishnah Middos 5:4 · Kiddushin 76b',
          he: 'משנה מדות ה׳, ד׳ · קידושין ע״ו ע״ב',
        },
        sourceId: 'har_sanhedrin_71',
        glide: [
          { t: 0, pos: [19, 21.8, 61], target: [13, 18.2, 69.5], fov: 54 },
          { t: 8, pos: [20.8, 23.4, 73.4], target: [11.8, 18.6, 69.2], fov: 50 },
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
          en: 'The Sanhedrin sits from the morning Tamid until the afternoon Tamid, and the question is asked before them. If they have received an answer, they give it. If not, they take a vote and follow the majority. From here the halachah goes out to all Israel: “For from Tzion shall Torah go forth.”',
          he: 'הסנהדרין יושבת מתמיד של שחר ועד תמיד של בין הערביים, והשאלה נשאלת בפניהם. אם שמעו — אמרו להם. ואם לאו — עומדים למניין והולכים אחר הרוב. מכאן הלכה יוצאת ורווחת בישראל: ״כי מציון תצא תורה״.',
        },
        citation: {
          en: 'Sanhedrin 88b · Devarim 17:8–11 · Yeshayahu 2:3',
          he: 'סנהדרין פ״ח ע״ב · דברים י״ז, ח׳–י״א · ישעיהו ב׳, ג׳',
        },
        sourceId: 'har_sanhedrin_71',
        glide: [
          { t: 0, pos: [8.6, 23.8, 61.2], target: [13, 18.4, 70], fov: 60 },
          { t: 8, pos: [20.6, 23.6, 66], target: [11, 18.4, 72], fov: 50 },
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
          en: 'The Kohen who will burn the red heifer has been set apart for seven days and sprinkled with ashes from earlier heifers. Now he comes in white linen to the eastern gate, on which Shushan HaBirah is carved. The heifer is completely red, has no blemish, and has never carried a yoke.',
          he: 'שבעת ימים מפרישים את הכהן השורף את הפרה מביתו, ומזים עליו מאפר הפרות הראשונות. עתה הוא בא בבגדי לבן אל השער המזרחי, שעליו שושן הבירה צורה. הפרה אדומה תמימה, אין בה מום ולא עלה עליה עול.',
        },
        citation: {
          en: 'Bamidbar 19:2–3 · Mishnah Middos 1:3 · Parah 3:1, 3:7',
          he: 'במדבר י״ט, ב׳–ג׳ · משנה מדות א׳, ג׳ · פרה ג׳, א׳, ז׳',
        },
        sourceId: 'sheni_shushan_gate',
        glide: [
          { t: 0, pos: [302.2, 13.6, 11.6], target: [275.3, 3.8, -0.4], fov: 54 },
          { t: 8, pos: [284.1, 5.3, 7.5], target: [275.3, 2.8, -0.4], fov: 46 },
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
          en: 'A causeway leads from the eastern gate to Har HaMishchah. It is built of arches upon arches, each arch standing over a solid pier, so that the tumah of a hidden grave below cannot reach those who cross. The elders of Israel walk ahead. The Kohen, the heifer and all who help him come after them.',
          he: 'כבש עשוי מהר הבית להר המשחה: כיפין על גבי כיפין, וכיפה כנגד האוטם, מפני קבר התהום — שלא תגיע טומאה מלמטה אל העוברים עליו. זקני ישראל מקדימים ברגליהם להר המשחה, והכהן, הפרה וכל מסעדיה יוצאים אחריהם.',
        },
        citation: {
          en: 'Mishnah Parah 3:6–7 · Middos 1:3 · Rambam, Parah Adumah 3:1',
          he: 'משנה פרה ג׳, ו׳–ז׳ · מדות א׳, ג׳ · רמב״ם פרה אדומה ג׳, א׳',
        },
        sourceId: 'parah_adumah_causeway',
        glide: [
          { t: 0, pos: [318, 8.0, 52], target: [300, -15.5, 0], fov: 56 },
          { t: 10, pos: [344.5, 5.5, 5.5], target: [334.3, 2.9, -0.4], fov: 46 },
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
          en: 'All the walls of Har HaBayis are high except the eastern one. It was built lower so that the Kohen on Har HaMishchah could look over it. He faces west, sees the entrance of the Heichal, and sprinkles the blood toward it seven times from the palm of his hand.',
          he: 'כל הכתלים שהיו שם היו גבוהים, חוץ מכותל המזרחי. הוא נבנה נמוך, כדי שיוכל הכהן העומד בראש הר המשחה לראות מעליו. פניו למערב, הוא מתכוון ורואה את פתחו של היכל, ומזה מכפו מן הדם שבע פעמים כנגדו.',
        },
        citation: {
          en: 'Bamidbar 19:4 · Mishnah Middos 2:4 · Parah 3:9, 4:1 · Yoma 16a',
          he: 'במדבר י״ט, ד׳ · משנה מדות ב׳, ד׳ · פרה ג׳, ט׳; ד׳, א׳ · יומא ט״ז ע״א',
        },
        sourceId: 'heichal',
        glide: [
          { t: 0, pos: [1015, 6.7, 5], target: [1005, 4.2, 0], fov: 46 },
          { t: 9, pos: [1010.2, 5.7, 3], target: [965, 7.5, -2.4], fov: 43 },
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
          en: 'Cedar wood, hyssop and scarlet wool are thrown into the fire. Afterward the ashes are pounded, sifted and divided into three parts: one for the Chel, one for Har HaMishchah, and one for all the watches of Kohanim. Nine red heifers were prepared from Moshe until the Churban. Melech HaMashiach will prepare the tenth.',
          he: 'עץ ארז, אזוב ושני תולעת מושלכים אל תוך שריפת הפרה. לאחר מכן חובטים את האפר, כוברים אותו וחולקים אותו לשלושה חלקים: אחד ניתן בחיל, אחד בהר המשחה ואחד מתחלק לכל המשמרות. תשע פרות אדומות נעשו ממשה רבנו ועד החורבן, והעשירית יעשה המלך המשיח.',
        },
        citation: {
          en: 'Bamidbar 19:5–10 · Mishnah Parah 3:8–11 · Rambam, Parah Adumah 3:3–4',
          he: 'במדבר י״ט, ה׳–י׳ · משנה פרה ג׳, ח׳–י״א · רמב״ם פרה אדומה ג׳, ג׳–ד׳',
        },
        sourceId: 'parah_adumah_causeway',
        glide: [
          { t: 0, pos: [1003.7, 15.5, 25.3], target: [1012.8, 5.8, -2.7], fov: 54 },
          { t: 8, pos: [1005.9, 7.3, 6.8], target: [1012.8, 4.8, -2.7], fov: 46 },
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
          en: 'The first day of Sukkos after a Shemittah year has ended, and trumpets sound through Yerushalayim to gather the people. A wooden Bimah stands in the middle of Ezras Nashim. The men come to learn and the women come to listen. And why do the little children come? To give reward to those who bring them.',
          he: 'במוצאי יום טוב הראשון של חג, במוצאי שביעית, תוקעים בחצוצרות בכל ירושלים כדי להקהיל את העם. בימה של עץ עומדת באמצע עזרת נשים. האנשים באים ללמוד והנשים באות לשמוע. והטף למה באים? כדי ליתן שכר למביאיהם.',
        },
        citation: {
          en: 'Devarim 31:10–12 · Mishnah Sotah 7:8 · Chagigah 3a',
          he: 'דברים ל״א, י׳–י״ב · משנה סוטה ז׳, ח׳ · חגיגה ג׳ ע״א',
        },
        sourceId: 'hakhel_bimah',
        glide: [
          { t: 0, pos: [128, 22.5, 16.5], target: [95.5, 9.2, 0], fov: 54 },
          { t: 10, pos: [116, 15.5, 13.5], target: [95.5, 9.5, 0], fov: 52 },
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
          en: 'The Torah passes through many hands, to honor it before the people. The attendant of the synagogue gives it to the head of the synagogue. He gives it to the Segan, and the Segan gives it to the Kohen Gadol. The Kohen Gadol gives it to the king, and the king stands to receive it.',
          he: 'ספר התורה עובר מיד ליד, כדי להדרו ברוב בני אדם. חזן הכנסת נוטל את הספר ונותנו לראש הכנסת. ראש הכנסת נותנו לסגן, והסגן נותנו לכהן הגדול. הכהן הגדול נותנו למלך, והמלך עומד ומקבלו.',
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
          en: 'The king is allowed to sit, but Agrippas stands to read, and the Sages praise him. He reads from Devarim until he comes to the words, “You may not set over you a foreigner.” Tears run from his eyes. The people call out: “Do not fear, Agrippas! You are our brother, you are our brother!” The Gemara sharply condemns this flattery.',
          he: 'המלך רשאי לשבת, אבל אגריפס המלך עומד וקורא, ושבחוהו חכמים. הוא קורא מתחילת ״אלה הדברים״, וכשהוא מגיע ל״לא תוכל לתת עליך איש נכרי״ זולגות עיניו דמעות. אומרים לו: ״אל תתיירא אגריפס, אחינו אתה, אחינו אתה, אחינו אתה!״ והגמרא מגנה מאוד את החנופה הזאת.',
        },
        citation: {
          en: 'Devarim 17:15 · Mishnah Sotah 7:8 · Sotah 41a–b · Rambam, Chagigah 3:3–4',
          he: 'דברים י״ז, ט״ו · משנה סוטה ז׳, ח׳ · סוטה מ״א ע״א–ע״ב · רמב״ם הלכות חגיגה ג׳, ג׳–ד׳',
        },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [83.5, 13.8, -7.5], target: [95.0, 12.2, 0], fov: 42 },
          { t: 11, pos: [84.5, 13.4, 6.0], target: [95.0, 12.0, 0], fov: 40 },
        ],
      },
      {
        id: 'hakhel_trumpets',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: {
          en: 'Eight Blessings & Silver Trumpets — As at Mount Sinai',
          he: 'שמונה ברכות וחצוצרות כסף — כיום שניתנה תורה בסיני',
        },
        narration: {
          en: 'After the reading the king blesses the Torah and adds seven more blessings: for the Avodah, for thanksgiving, for the festivals, for the Mikdash, for Israel, for the Kohanim, and a closing prayer. Everyone must listen with awe and trembling joy, as on the day the Torah was given at Sinai.',
          he: 'לאחר הקריאה מברך המלך על התורה ומוסיף שבע ברכות: על העבודה, על ההודאה, על הרגלים, על המקדש, על ישראל, על הכהנים ועל שאר התפילה. חייבים הכול להקשיב באימה ויראה וגילה ברעדה, כיום שניתנה בו תורה בסיני.',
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
          en: 'Yechezkel is brought to the gate that faces east. The Glory of the G-d of Israel comes from the east. Its voice is like the sound of many waters, and the earth shines with His Glory.',
          he: 'יחזקאל מובא אל השער הפונה דרך הקדים. והנה כבוד אלוקי ישראל בא מדרך הקדים, וקולו כקול מים רבים, והארץ האירה מכבודו.',
        },
        citation: {
          en: 'Yechezkel 43:1–3',
          he: 'יחזקאל מ״ג, א׳–ג׳',
        },
        sourceId: 'outer_gates',
        glide: [
          { t: 0, pos: [455, 34, 65], target: [320, 18, 0], fov: 54 },
          { t: 5, pos: [365, 24, 34], target: [280, 12, 0], fov: 54 },
          { t: 10, pos: [308, 16, 10], target: [261, 9.8, 0], fov: 54 },
          { t: 14, pos: [281, 11, 0], target: [261, 8.8, 0], fov: 54 },
        ],
      },
      {
        id: 'shechinah_enters',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 16,
        audioCue: 'celestial_fire',
        title: {
          en: 'The Glory of Hashem Fills the Third Beis HaMikdash',
          he: 'כבוד ה׳ ממלא את בית המקדש השלישי',
        },
        narration: {
          en: 'The Glory of Hashem comes into the House through the gate that faces east, and it fills the House. Yechezkel hears a voice speak to him from within: “This is the place of My throne and the place of the soles of My feet, where I will dwell among the Children of Israel forever.”',
          he: 'כבוד ה׳ בא אל הבית דרך השער אשר פניו דרך הקדים, והנה מלא כבוד ה׳ הבית. ויחזקאל שומע קול מדבר אליו מן הבית: ״את מקום כסאי ואת מקום כפות רגלי אשר אשכן שם בתוך בני ישראל לעולם״.',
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
          en: 'Yechezkel is brought back to the outer gate that faces east, and it is shut. Hashem says: “This gate shall stay shut. No one shall come in through it, for Hashem, the G-d of Israel, has come in through it.” The scene follows the Malbim: this is the eastern gate of the outer courtyard. The Mishnah, the Rambam and Rashi explain it as the small southern door of the Heichal.',
          he: 'יחזקאל מושב אל שער המקדש החיצון הפונה קדים, והוא סגור. ואמר לו ה׳: ״השער הזה סגור יהיה, לא ייפתח ואיש לא יבוא בו, כי ה׳ אלוקי ישראל בא בו״. הסצנה מעוצבת לפי המלבי״ם, שזהו שער המזרח של החצר החיצונה. ולפי המשנה, הרמב״ם ורש״י זהו הפשפש הדרומי של ההיכל.',
        },
        citation: {
          en: 'Yechezkel 44:1–2 · Malbim there · Middos 4:2 · Rambam, Beis HaBechirah 4:6 · Rashi on Yechezkel 44:2 · Radak on Yechezkel 44:1',
          he: 'יחזקאל מ״ד, א׳–ב׳ · מלבי״ם שם · מידות ד׳, ב׳ · רמב״ם, בית הבחירה ד׳, ו׳ · רש״י על יחזקאל מ״ד, ב׳ · רד״ק על יחזקאל מ״ד, א׳',
        },
        sourceId: 'outer_gates',
        glide: [
          { t: 0, pos: [255.9, 10, 24.1], target: [259, 0.3, -5.2], fov: 54 },
          { t: 8, pos: [254.2, 1.8, 5.6], target: [259, -0.7, -5.2], fov: 46 },
        ],
      },
      {
        id: 'shechinah_nasi',
        era: 'bayis_shlishi',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: {
          en: 'The Nasi in the Gate Vestibule — “Hashem Shammah!” Forever',
          he: 'הנשיא באולם השער — ״ה׳ שמה״ לעולם',
        },
        narration: {
          en: 'The Nasi, who the Radak says is Melech HaMashiach, comes in through the hall of that gate and sits there to eat bread before Hashem. This festive meal is outside the Inner Courtyard, like the bread eaten with a Shelamim. He goes out the same way. From that day the name of the city is “Hashem Shammah” — Hashem is there.',
          he: 'הנשיא, שהוא לדברי הרד״ק המלך המשיח, נכנס דרך אולם השער ויושב שם לאכול לחם לפני ה׳. זו סעודת מצווה מחוץ לחצר הפנימית, כלחם הנאכל עם השלמים. ומדרכו הוא יוצא. ושם העיר מיום: ״ה׳ שמה״.',
        },
        citation: {
          en: 'Yechezkel 44:3, 48:35 · Radak on 44:3 · Rambam, Melachim 11:1',
          he: 'יחזקאל מ״ד, ג׳; מ״ח, ל״ה · רד״ק שם · רמב״ם מלכים י״א, א׳',
        },
        sourceId: 'outer_gates',
        glide: [
          { t: 0, pos: [189, 5.2, 6.5], target: [205.5, 2.5, -1.6], fov: 46 },
          { t: 8, pos: [195, 4.7, 2], target: [206.2, 2.2, -1.6], fov: 46 },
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
          he: 'בעשרה בטבת, בשנת תשע לצדקיהו המלך, חונה נבוכדנאצר על ירושלים ובונה עליה דייק סביב — סוללות עפר וכלונסאות עץ. יחזקאל מלמד את חובת הצופה: בראותו את החרב באה הוא תוקע בשופר להזהיר את העם. מעבר לנחל קדרון בוערות מדורות המצור וקול השופר מהדהד מן החומה לעורר את הלבבות.',
        },
        citation: { en: 'Melachim II 25:1 · Yechezkel 33:3–6 · Rambam, Taaniyos 5:1', he: 'מלכים ב׳ כ״ה, א׳ · יחזקאל ל״ג, ג׳–ו׳ · רמב״ם תעניות ה׳, א׳' },
        sourceId: 'asarah_beteves_siege',
        glide: [
          { t: 0, pos: [223, 12.5, 38], target: [264, 2.2, 10], fov: 54 },
          { t: 10, pos: [258, 9.5, 18.4], target: [247.8, 7, 12.5], fov: 46 },
        ],
      },
      {
        id: 'teves_yirmiyahu_teshuvah',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 13,
        audioCue: 'ruin_wind',
        title: { en: '“Stand in the Gate of the House of Hashem”', he: '״עמוד בשער בית ה׳״ — קריאת ירמיהו לתשובה' },
        narration: {
          en: 'Echoing the call he once sounded at the eastern gate of the House of Hashem in the days of Yehoyakim, Yirmiyahu HaNavi addresses King Tzidkiyahu’s emissaries and the people of Yehudah: trust not in stones alone, but mend your ways and deeds. Rambam teaches that this is the very heart of every fast day — to awaken our hearts and open the paths of teshuvah.',
          he: 'בהדהוד קריאתו בשער המזרחי של בית ה׳ בימי יהויקים, פונה ירמיהו הנביא אל שלוחי המלך צדקיהו ואל יושבי יהודה: אל תבטחו באבנים בלבד, כי אם היטיבו דרכיכם ומעלליכם. הרמב״ם מלמד שזו תכלית כל תעניות הציבור — לעורר את הלבבות ולפתוח דרכי התשובה.',
        },
        citation: { en: 'Yirmiyahu 7:2–4 · 21:1–2 · 26:2 · Rambam, Taaniyos 5:1–2', he: 'ירמיהו ז׳, ב׳–ד׳ · כ״א, א׳–ב׳ · כ״ו, ב׳ · רמב״ם תעניות ה׳, א׳–ב׳' },
        sourceId: 'asarah_beteves_siege',
        glide: [
          { t: 0, pos: [124, 10.5, 22], target: [94, 2.2, 0], fov: 54 },
          { t: 10, pos: [102.4, 5.5, 8.2], target: [95.5, 3, -1.3], fov: 46 },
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
          { t: 10, pos: [-18.2, 13.3, 13.8], target: [-9.6, 9.5, 21.5], fov: 46 },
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
          en: 'As the siege begins on Har HaBayis above the Ophel and the City of David, every jar drawn from the rainwater cistern (bor) sustains life. In the months that followed, tightening toward Tammuz, barley loaves grew scarce until “there was no bread for the people of the land,” yet the defenders shared what remained and held their posts.',
          he: 'בהתהדק המצור בהר הבית שמעל העופל ועיר דוד, כל כד מים הנשאב מבור המים מחיה נפשות. בחודשים שלאחר מכן, בהתקרב תמוז, הלך לחם השעורים ואזל עד ש״לא היה לחם לעם הארץ״, אך המגינים חלקו את הנותר ולא עזבו את משמרתם.',
        },
        citation: { en: 'Melachim II 25:2–3 · 20:20 · Divrei HaYamim II 32:30', he: 'מלכים ב׳ כ״ה, ב׳–ג׳ · כ׳, כ׳ · דברי הימים ב׳ ל״ב, ל׳' },
        sourceId: 'asarah_beteves_siege',
        glide: [
          // From the east side of the court, high enough to see the siege bank over the south wall and the roofs of the Ophel.
          { t: 0, pos: [40, 18.5, 192], target: [5, 2, 232], fov: 50 },
          { t: 10, pos: [35, 19, 196], target: [2, 3.5, 232], fov: 42 },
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
          en: 'Across the Western Hill, Chizkiyahu’s Broad Wall — seven meters thick of massive fieldstone — shields the homes of the Mishneh quarter. Watchmen with shofars beside glowing braziers keep vigil atop the stone courses while the Babylonian siege line burns across the ridges beyond the valley.',
          he: 'בגבעה המערבית מגנה החומה הרחבה שבנה חזקיהו — חומת אבן אדירה בעובי שבעה מטרים — על בתי שכונת המשנה. צופים בשופרות לצד מחתות אש בוערות עומדים על משמרתם בראש נדבכי החומה, בעוד קווי המצור הבבליים בוערים ברכסים שמעבר לגיא.',
        },
        citation: { en: 'Yeshayahu 22:10 · Divrei HaYamim II 32:5 · Melachim II 25:1–2', he: 'ישעיהו כ״ב, י׳ · דברי הימים ב׳ ל״ב, ה׳ · מלכים ב׳ כ״ה, א׳–ב׳' },
        sourceId: 'broad_wall',
        glide: [
          { t: 0, pos: [-790, 11, 478], target: [-838, 8, 458], fov: 52 },
          { t: 12, pos: [-847.5, 14.7, 450.4], target: [-850, 12.2, 462], fov: 46 },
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
          { t: 9, pos: [136.9, 5.3, 14.9], target: [125.7, 2.8, 11.3], fov: 46 },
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
          en: 'The first sorrow of the seventeenth of Tammuz is the breaking of the first Luchos. Months later, once the Mishkan was erected and the second Luchos given, nothing holy was thrown away: the whole second Luchos and the fragments of the first rested together in the Aron HaBris, and the Gemara learns from this to honor an elder who has forgotten his learning. They are drawn here beside the Aron so that you can see them. In truth they lie inside it.',
          he: 'הצרה הראשונה של שבעה עשר בתמוז היא שבירת הלוחות הראשונים. חודשים לאחר מכן, משהוקם המשכן וניתנו הלוחות השניים, דבר שבקדושה לא הושלך: הלוחות השניים השלמים ושברי הראשונים הונחו יחד בארון הברית, ומכאן למדה הגמרא לכבד זקן ששכח את תלמודו. כאן הם מצוירים לצד הארון כדי שנוכל לראותם, ובאמת הם מונחים בתוכו.',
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
          en: 'In the days of the First Temple the city was breached on the ninth of Tammuz. In the days of the Second it was breached on the seventeenth, and that is the date we keep. The Yerushalmi explains that in such trouble the count of the days itself became confused. On this day we also recall Apostomos’s burning of the Torah and the profanation of the Heichal, left undepicted. Smoke drifts beyond the northern rampart, and the defenders stand fast around Har HaBayis.',
          he: 'בבית ראשון הובקעה העיר בתשעה בתמוז, ובבית שני בשבעה עשר בו, וזה היום שנקבע לצום. הירושלמי מסביר שמרוב הצרות התקלקל אף חשבון הימים. ביום זה אנו זוכרים גם את שריפת התורה בידי אפוסטמוס ואת העמדת הצלם בהיכל, שאינן מתוארות כאן בציור. עשן עולה מעבר לחומה הצפונית, והמגינים עומדים על משמרתם סביב הר הבית.',
        },
        citation: { en: 'Yirmiyahu 52:6–7 · Taanis 28b · Yerushalmi Taanis 4:5', he: 'ירמיהו נ״ב, ו׳–ז׳ · תענית כ״ח ע״ב · ירושלמי תענית ד׳, ה׳' },
        sourceId: 'shivah_asar_betammuz_breach',
        glide: [
          { t: 0, pos: [14, 27.5, -462], target: [52, 20, -480], fov: 54 },
          { t: 10, pos: [40, 27, -464], target: [52, 22, -476], fov: 54 },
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
          en: 'For generations a lamb was offered every morning and every afternoon. Sotah 49b tells of an earlier Hasmonean siege (before Herod’s rebuilding), when baskets were let down from the wall to bring lambs for the Tamid. Now the baskets hang empty and no lamb remains. The Kohanim bow in silence beside the Mizbeach. The Mishnah does not say in which era the Tamid ceased on this day, and Rambam places it in the First Temple.',
          he: 'דורות על דורות הקריבו כבש בכל בוקר ובכל בין הערביים. במסכת סוטה מסופר על מצור קודם בימי בית שני, עוד לפני בניין הורדוס, שבו שלשלו קופות מן החומה כדי להעלות כבשים לתמיד. עתה הקופות תלויות ריקות ואין עוד כבש. הכהנים כורעים בדממה ליד המזבח. המשנה אינה מפרשת באיזה בית בטל התמיד ביום זה, והרמב״ם כותב שהיה זה בבית ראשון.',
        },
        citation: { en: 'Mishnah Taanis 4:6 · Sotah 49b · Rambam, Taaniyos 5:2', he: 'משנה תענית ד׳, ו׳ · סוטה מ״ט ע״ב · רמב״ם הלכות תעניות ה׳, ב׳' },
        sourceId: 'shivah_asar_betammuz_breach',
        glide: [
          { t: 0, pos: [14, 22, -2], target: [2, 18.5, -20], fov: 56 },
          { t: 10, pos: [4.3, 20.6, 2.4], target: [8.1, 18.7, -15.2], fov: 46 },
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
          en: 'The north and south gates of the Third Beis HaMikdash stand wide open (and the inner eastern gate opens on Shabbos and Rosh Chodesh), while the outer eastern gate stays sealed in honor of the Shechinah, as Malbim explains Yechezkel 44. No one comes to break through again. “The fast of the fourth month shall become joy and gladness.” The Levi’im and Kohanim proclaim the joy of the restored Tamid.',
          he: 'שערי הצפון והדרום של בית המקדש השלישי פתוחים לרווחה (והשער הפנימי המזרחי נפתח בשבת ובראש חודש), ואילו שער המזרח החיצון נשאר סגור לכבוד השכינה, כפירוש המלבי״ם על יחזקאל מ״ד. אין פורץ ואין צר. ״צום הרביעי יהיה לבית יהודה לששון ולשמחה״. הלוויים והכהנים מבשרים את שמחת התמיד המחודש.',
        },
        citation: { en: 'Zecharyah 8:19 · Yechezkel 44:1–3 · 46:1 · Yeshayahu 60:11', he: 'זכריה ח׳, י״ט · יחזקאל מ״ד, א׳–ג׳ · מ״ו, א׳ · ישעיהו ס׳, י״א' },
        sourceId: 'arba_tzomos_zechariah',
        glide: [
          { t: 0, pos: [176, 9.5, 0], target: [110, 11, 0], fov: 54 },
          { t: 9, pos: [132.7, 5.3, 11.2], target: [121, 2.8, 12.4], fov: 46 },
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
          he: 'בשבעה באב נכנסו אויבים להיכל, ובתשעה באב סמוך לחשכה הציתו בו את הָאוּר (האש), והיה דולק כל יום העשירי. עשן עולה מעל הבית שבנה שלמה. ארון הברית לא נפל בידם: לפי הדעה המובאת ביומא גנזו יאשיהו המלך במקומו, עמוק מתחת לבית.',
        },
        citation: { en: 'Melachim II 25:8–9 · Yirmiyahu 52:12–13 · Taanis 29a · Yoma 52b–54a', he: 'מלכים ב׳ כ״ה, ח׳–ט׳ · ירמיהו נ״ב, י״ב–י״ג · תענית כ״ט ע״א · יומא נ״ב ע״ב–נ״ד ע״א' },
        sourceId: 'tishah_beav_churban',
        glide: [
          { t: 0, pos: [-48.7, 10.9, -13.2], target: [-40.4, 3.8, 15.8], fov: 54 },
          { t: 10, pos: [-49.3, 4.2, 7.8], target: [-40.4, 2.7, 15.8], fov: 46 },
        ],
      },
      {
        id: 'av_keys_heavenward',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 14,
        audioCue: 'ketores_hush',
        title: { en: 'The Keys Are Returned to Heaven', he: '״יהיו מפתחות מסורות לך״' },
        narration: {
          en: 'Young Kohanim climb to the roof of the Heichal with its keys in their hands. “Master of the Universe, since we did not merit to be faithful stewards, let the keys be returned to You!” They cast the keys toward Heaven. Taanis 29a tells this of the First Temple. Avos deRabbi Nosson tells of Kohanim who did the same when the Second was lost, and that is the House shown here.',
          he: 'פרחי כהונה עולים לגג ההיכל ומפתחותיו בידיהם. ״ריבונו של עולם, הואיל ולא זכינו להיות גזברים נאמנים, יהיו מפתחות מסורות לך!״ והם זורקים אותם כלפי מעלה. במסכת תענית נאמר הדבר על הבית הראשון. באבות דרבי נתן מסופר על כהנים שעשו כן בחורבן הבית השני, והוא הבית הנראה כאן.',
        },
        citation: { en: 'Taanis 29a · Avos deRabbi Nosson 4', he: 'תענית כ״ט ע״א · אבות דרבי נתן פרק ד׳' },
        sourceId: 'tishah_beav_churban',
        glide: [
          { t: 0, pos: [-43.5, 122.0, 13.5], target: [-60.5, 113.8, -0.5], fov: 54 },
          { t: 10, pos: [-46.9, 118.1, 3.3], target: [-57.1, 114.6, 0], fov: 46 },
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
          en: '“The Shechinah has never departed from the Western Wall.” This close view focuses on the enduring lower Herodian retaining courses and reconstructs the paved street below, where great stones from the destruction lie fallen as excavators later uncovered them. Jews have come to pray toward this wall in every generation.',
          he: '״לעולם אין השכינה זזה מכותל המערבי״. מבט קרוב זה מתמקד בנדבכים ההרודיאניים התחתונים ששרדו ומשחזר את הרחוב המרוצף שלרגליהם, שעליו מוטלות אבנים גדולות מן החורבן כפי שחשפו אותן החופרים. יהודים באים להתפלל לפני הכותל הזה בכל דור ודור.',
        },
        citation: { en: 'Shemos Rabbah 2:2 · Rambam, Beis HaBechirah 6:16', he: 'שמות רבה ב׳, ב׳ · רמב״ם הלכות בית הבחירה ו׳, ט״ז' },
        sourceId: 'tishah_beav_churban',
        glide: [
          { t: 0, pos: [-355.5, -30, 302.5], target: [-339, -42, 323], fov: 56 },
          { t: 10, pos: [-337.7, -38.9, 305.5], target: [-337.7, -40.4, 317.7], fov: 46 },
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
          { t: 9, pos: [173.2, 5.3, 15.6], target: [162, 2.8, 12], fov: 46 },
        ],
      },
    ],
  },

  tzom_gedalyah: {
    id: 'tzom_gedalyah',
    title: { en: 'Tzom Gedalyah: The Last Ember and the Return to Zion', he: 'צום גדליה — הגחלת האחרונה ושיבת ציון' },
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
          { t: 0, pos: [19, 7, 2], target: [0, 2.2, -16], fov: 54 },
          { t: 10, pos: [13.5, 5.4, 6.8], target: [8.7, 2.9, -4], fov: 46 },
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
          en: 'On the third of Tishrei Gedalyah is murdered at Mitzpah by Yishmael ben Nesanyah, and the remnant flees to Egypt in fear. Rambam says that the last ember of Israel was put out. We fast for him because “the death of the righteous is equal to the burning of the House of our G-d.” The murder took place at Mitzpah; this dying hearth on the ruined mount pictures Rambam’s metaphor.',
          he: 'בשלושה בתשרי נרצח גדליה במצפה בידי ישמעאל בן נתניה, והשארית בורחת מפחד למצרים. הרמב״ם כותב שבכך כבתה גחלתם האחרונה של ישראל. אנו צמים עליו, ״ללמדך ששקולה מיתתן של צדיקים כשריפת בית אלוקינו״. הרצח אירע במצפה; המדורה הכבה על ההר החרב ממחישה את משל הרמב״ם.',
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
          he: 'מלאו לבבל שבעים שנה, והגולים שבים. בחודש תשרי, החודש שבו נהרג גדליה, הם נאספים ״כאיש אחד אל ירושלים״. ישוע בן יוצדק וזרובבל מכינים את המזבח על מכונותיו, ושוב מקריבים את התמיד בבוקר ובין הערביים. הגחלת שבה לבעור. היכל ה׳ עוד לא יוסד אז, וכאן הוא נראה כפי שעמד לאחר מכן.',
        },
        citation: { en: 'Ezra 3:1–6 · Yirmiyahu 29:10', he: 'עזרא ג׳, א׳–ו׳ · ירמיהו כ״ט, י׳' },
        sourceId: 'tzom_gedalyah_remnant',
        glide: [
          { t: 0, pos: [24, 30, 52], target: [2, 18, 20], fov: 58 },
          { t: 10, pos: [17.8, 19.6, 9.6], target: [8, 17.2, 19.4], fov: 50 },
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
          en: '“The fast of the seventh month shall become joy and gladness.” Gedalyah tried to hold a broken people together in peace. Zecharyah ends his promise with the same charge: “Love truth and peace.” At the inner southern gate of the Third Beis HaMikdash, all Israel comes in together.',
          he: '״וצום השביעי יהיה לבית יהודה לששון ולשמחה״. גדליה ביקש לאחד בשלום עם שבור, וזכריה חותם את הבטחתו באותה בקשה: ״והאמת והשלום אהבו״. בשער הפנימי הדרומי של בית המקדש השלישי נכנסים כל ישראל יחד.',
        },
        citation: { en: 'Zecharyah 8:19 · Yechezkel 40:24–28', he: 'זכריה ח׳, י״ט · יחזקאל מ׳, כ״ד–כ״ח' },
        sourceId: 'arba_tzomos_zechariah',
        glide: [
          { t: 0, pos: [16, 15, 158], target: [0, 7, 118], fov: 54 },
          { t: 9, pos: [-8.6, 5.3, 125.8], target: [-8.6, 2.8, 114], fov: 46 },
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
          en: 'A king cannot enlarge Yerushalayim or the Azarah by his own order. It takes a king, a prophet, the Kohen Gadol with the Urim VeTumim, and the Sanhedrin of seventy-one. For the city, two loaves of a Todah are brought. For the Azarah, the remainder of a Minchah is used.',
          he: 'אין מוסיפים על העיר ועל העזרות על פי המלך לבדו, אלא על פי מלך ונביא, ובאורים ותומים, ועל פי סנהדרין של שבעים ואחד זקנים. להוספה על ירושלים מביאים שתי חלות של תודה, ולהוספה על העזרה — שיירי מנחה.',
        },
        citation: {
          en: 'Mishnah Shevuos 2:2 · Shevuos 14a–15b · Rambam, Beis HaBechirah 6:10–11',
          he: 'משנה שבועות ב׳, ב׳ · שבועות י״ד ע״א–ט״ו ע״ב · רמב״ם בית הבחירה ו׳, י׳–י״א',
        },
        sourceId: 'jerusalem_expansion_rite',
        glide: [
          { t: 0, pos: [64, 11.5, 19], target: [34, 3.2, -1], fov: 52 },
          { t: 9, pos: [49.6, 5.7, 1.9], target: [36.1, 2.8, -2.5], fov: 46 },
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
          en: 'Two chametz loaves of a Todah are carried along the new boundary, one behind the other, and the Sanhedrin walks after them. At the end the inner loaf is eaten and the outer loaf is burned. The Gemara says that both were done by the word of a prophet.',
          he: 'שתי חלות חמץ של תודה נישאות לאורך התחום החדש זו אחר זו, ובית הדין מהלך אחריהן. בסוף המעמד הפנימית נאכלת והחיצונה נשרפת. ואמרו בגמרא: על פי נביא נאכלת, ועל פי נביא נשרפת.',
        },
        citation: {
          en: 'Shevuos 15b · Rambam, Beis HaBechirah 6:12',
          he: 'שבועות ט״ו ע״ב · רמב״ם בית הבחירה ו׳, י״ב',
        },
        sourceId: 'jerusalem_expansion_rite',
        glide: [
          { t: 0, pos: [56, 9.5, 56], target: [50, 2.2, 35], fov: 54 },
          { t: 9, pos: [70.2, 5.3, 40.1], target: [59, 2.8, 36.5], fov: 46 },
        ],
      },
      {
        id: 'expansion_tehillim_corner',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: {
          en: '“Mizmor Shir Chanukas HaBayis” at Every Corner of the New Wall',
          he: '״מזמור שיר חנוכת הבית״ בכל פינה של התחום החדש',
        },
        narration: {
          en: 'They stop at every corner and at every great stone. The Levi’im play lyres, harps and cymbals, and the Kohanim sound silver trumpets. They say Tehillim 30, “A song for the dedication of the House,” and Tehillim 91. This boundary is drawn inside the Great Court only to show the order of the procession.',
          he: 'על כל פינה ופינה ועל כל אבן גדולה הם עומדים. הלויים מנגנים בכינורות, בנבלים ובמצלתיים, והכהנים מריעים בחצוצרות כסף. אומרים ״מזמור שיר חנוכת הבית לדוד״ (תהילים ל׳) ו״יושב בסתר עליון״ (תהילים צ״א). התחום מסומן כאן בתוך החצר הגדולה, רק להמחשת סדר התהלוכה.',
        },
        citation: {
          en: 'Shevuos 15b · Rambam, Beis HaBechirah 6:12–13 · Tehillim 30 & 91',
          he: 'שבועות ט״ו ע״ב · רמב״ם בית הבחירה ו׳, י״ב–י״ג · תהילים ל׳, צ״א',
        },
        sourceId: 'jerusalem_expansion_rite',
        glide: [
          { t: 0, pos: [56, 9.0, 84], target: [31, 3.0, 68], fov: 52 },
          { t: 9, pos: [38, 5.3, 74.1], target: [35.6, 2.8, 62.6], fov: 46 },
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
      en: 'Yoma 73a–b · Rambam, Klei HaMikdash 10:10–12',
      he: 'יומא ע״ג ע״א–ע״ב · רמב״ם כלי המקדש י׳, י׳–י״ב',
    },
    scenes: [
      {
        id: 'urim_approach',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: {
          en: 'Only for King, Beis Din (Sanhedrin), or the Nation’s Need',
          he: 'שואלין בהם רק למלך, לבית דין (סנהדרין) ולצרכי ציבור',
        },
        narration: {
          en: 'In the days of the First Temple, no one asks the Urim VeTumim about a private matter. Only the king, the Beis Din, or someone on whom the whole community depends may ask. The king comes with reverence to the Kohen Gadol, who stands facing the Aron.',
          he: 'בימי הבית הראשון אין שואלים באורים ותומים להדיוט, אלא למלך, לבית דין או למי שצורך הציבור בו. המלך בא ביראת כבוד אל הכהן הגדול, העומד ופניו כלפי הארון.',
        },
        citation: {
          en: 'Mishnah Yoma 7:5 · Yoma 21b, 73a · Rambam, Klei HaMikdash 10:12',
          he: 'משנה יומא ז׳, ה׳ · יומא כ״א ע״ב, ע״ג ע״א · רמב״ם כלי המקדש י׳, י״ב',
        },
        sourceId: 'urim_vetumim_protocol',
        glide: [
          { t: 0, pos: [-7.7, 16.6, 15.8], target: [15.1, 3.9, -0.7], fov: 54 },
          { t: 8, pos: [3.9, 5.4, 2.9], target: [15.1, 2.8, -0.7], fov: 46 },
        ],
      },
      {
        id: 'urim_question',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'shiloh_whisper',
        title: {
          en: 'Facing Westward — One Quiet Question at a Time',
          he: 'פניו כלפי השכינה — שאלה אחת בלחש',
        },
        narration: {
          en: 'The Kohen Gadol wears all eight of his garments. The king stands behind him, facing his back. He asks one question at a time. He does not ask it aloud, and he does not only think it. He asks quietly, like a person praying alone before Hashem.',
          he: 'הכהן הגדול לבוש בשמונה בגדיו, והמלך עומד מאחוריו, ופניו לאחורי הכהן. אין שואלים שני דברים כאחת. אין השואל שואל בקול רם, ואף אינו מהרהר בליבו בלבד, אלא בקול נמוך, כמי שמתפלל בינו לבין עצמו.',
        },
        citation: {
          en: 'Yoma 73a–b · Rambam, Klei HaMikdash 10:11–12',
          he: 'יומא ע״ג ע״א–ע״ב · רמב״ם כלי המקדש י׳, י״א–י״ב',
        },
        sourceId: 'urim_vetumim_protocol',
        glide: [
          { t: 0, pos: [21.5, 3.8, -7.2], target: [14.5, 2.6, 0], fov: 50 },
          { t: 11, pos: [19.8, 3.4, -6.2], target: [14.3, 2.6, 0], fov: 48 },
        ],
      },
      {
        id: 'urim_letters_answer',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: {
          en: 'The Choshen Stones Protrude & Glow With the Answer',
          he: 'אותיות החושן בולטות ומאירות את התשובה',
        },
        narration: {
          en: 'On the stones of the Choshen are the names of the twelve tribes, with Avraham, Yitzchak, Yaakov and Shivtei Yeshurun, so that every letter of the Alef-Beis is there. The Rambam writes Shivtei Yah. Through Ruach HaKodesh the Kohen Gadol sees letters stand out from the stones, and he joins them into the answer.',
          he: 'על אבני החושן חקוקים שמות שנים עשר השבטים, ועימהם אברהם, יצחק, יעקב ושבטי ישורון, כדי שיהיו שם כל אותיות האלף־בית. והרמב״ם כתב: שבטי י־ה. ברוח הקודש רואה הכהן הגדול את האותיות בולטות כנגדו מן האבנים, ומצרף אותן לתשובה.',
        },
        citation: {
          en: 'Shemos 28:30 · Yoma 73b · Rambam, Klei HaMikdash 10:11',
          he: 'שמות כ״ח, ל׳ · יומא ע״ג ע״ב · רמב״ם כלי המקדש י׳, י״א',
        },
        sourceId: 'choshen_mishpat',
        glide: [
          { t: 0, pos: [6.8, 3.1, 1.8], target: [12.5, 2.65, 0], fov: 42 },
          { t: 11, pos: [7.8, 2.95, -2.0], target: [12.5, 2.65, 0], fov: 42 },
        ],
      },
    ],
  },

  hillel_pesach_shabbos: {
    id: 'hillel_pesach_shabbos',
    title: {
      en: 'Hillel & the Korban Pesach on Shabbos',
      he: 'הלל הזקן וקרבן פסח הדוחה שבת',
    },
    sourceBadge: {
      en: 'Pesachim 66a–b · Tosefta Pesachim 4:13–14',
      he: 'פסחים ס״ו ע״א–ע״ב · תוספתא פסחים ד׳, י״ג–י״ד',
    },
    scenes: [
      {
        id: 'hillel_shabbos_question',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: {
          en: 'Erev Pesach Falls on Shabbos',
          he: 'ארבעה עשר בניסן שחל להיות בשבת',
        },
        narration: {
          en: 'The fourteenth of Nisan falls on Shabbos. Below the fifteen steps, pilgrims wait with their lambs while the elders of B’nei Beseira search their memory. The halachah has slipped from them: does the Korban Pesach override Shabbos or not? Someone speaks up: “There is a man who came up from Bavel, Hillel the Babylonian, who served the two greats of the generation, Shemayah and Avtalyon.”',
          he: 'ארבעה עשר בניסן חל להיות בשבת. למרגלות חמש עשרה המעלות ממתינים עולי הרגל עם כבשיהם, וזקני בני בתירה מתלבטים, כי נעלמה מהם ההלכה: האם פסח דוחה את השבת או לא? אמרו להם: ״אדם אחד יש שעלה מבבל, והלל הבבלי שמו, ששימש שני גדולי הדור, שמעיה ואבטליון״.',
        },
        citation: {
          en: 'Pesachim 66a · Middos 2:5',
          he: 'פסחים ס״ו ע״א · מדות ב׳, ה׳',
        },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [86, 13.4, 16], target: [60, 8.4, 0], fov: 54 },
          { t: 8, pos: [58, 11.6, 11.3], target: [58, 8.8, -2], fov: 46 },
        ],
      },
      {
        id: 'hillel_three_proofs',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: {
          en: '“In Its Appointed Time” — Even on Shabbos',
          he: '״במועדו״ — ואפילו בשבת',
        },
        narration: {
          en: 'Standing before the elders, for only kings of the House of David may sit in the Azarah, Hillel gives three proofs. Gezeirah shavah: the Torah says “in its appointed time” of the Tamid and of the Pesach alike. Kal va’chomer: the Tamid carries no kares penalty yet overrides Shabbos; Pesach, which does, surely overrides it. Hekeish: both are communal offerings. Yet they refute each proof until he declares: “Thus have I heard from Shemayah and Avtalyon!”',
          he: 'הלל עומד לפני הזקנים, שאין ישיבה בעזרה אלא למלכי בית דוד בלבד, ומביא את ראיותיו. גזירה שווה: נאמר ״במועדו״ בתמיד ונאמר ״במועדו״ בפסח, והתמיד דוחה את השבת. קל וחומר: תמיד שאין בו כרת דוחה את השבת, פסח שיש בו כרת לא כל שכן. והיקש: זה קרבן ציבור וזה קרבן ציבור. אך הם משיבים על כל ראיה עד שהוא מכריז: ״כך שמעתי מפי שמעיה ואבטליון!״',
        },
        citation: {
          en: 'Pesachim 66a · Yerushalmi Pesachim 6:1 · Tosefta Pesachim 4:13 · Yoma 25a',
          he: 'פסחים ס״ו ע״א · ירושלמי פסחים ו׳, א׳ · תוספתא פסחים ד׳, י״ג · יומא כ״ה ע״א',
        },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [7.5, 24, 12], target: [20.5, 15.2, 0], fov: 50 },
          { t: 10, pos: [9, 22.4, 8.5], target: [20.5, 15.2, 0], fov: 46 },
        ],
      },
      {
        id: 'hillel_knife_fleece',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: {
          en: '“They Are the Children of Prophets”',
          he: '״אם אין נביאים הן — בני נביאים הן״',
        },
        narration: {
          en: 'What of those who forgot to bring a knife before Shabbos? Hillel answers that he once heard this halachah and has forgotten it. “Leave it to Israel — if they are not prophets, they are the children of prophets!” And the people know what to do: whoever brings a lamb tucks the knife in its wool, and whoever brings a kid sets it between its horns. Hillel sees it and remembers what his teachers taught.',
          he: 'ומי ששכח ולא הביא סכין מערב שבת, מה יעשה? הלל משיב: ״הלכה זו שמעתי ושכחתי, אלא הנח להן לישראל — אם אין נביאים הן, בני נביאים הן!״ ואכן, מי שפסחו טלה תוחב את הסכין בצמרו, ומי שפסחו גדי תוחבו בין קרניו. ראה הלל את המעשה ונזכר בהלכה שקיבל מרבותיו.',
        },
        citation: {
          en: 'Pesachim 66a–b · Tosefta Pesachim 4:14',
          he: 'פסחים ס״ו ע״א–ע״ב · תוספתא פסחים ד׳, י״ד',
        },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [76, 13.4, 12], target: [59, 7.4, 0], fov: 50 },
          { t: 8, pos: [66.7, 11.4, 2.1], target: [55.5, 8.8, -1.5], fov: 46 },
        ],
      },
      {
        id: 'hillel_crowned_nasi',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: {
          en: 'B’nei Beseira Appoint Hillel Nasi',
          he: 'בני בתירה ממנים את הלל לנשיא',
        },
        narration: {
          en: 'The elders of B’nei Beseira give up their own honor for the truth of the Torah and appoint Hillel Nasi over them. Silver trumpets sound, rows of Kohanim pass the silver and gold bezichin bowls from hand to hand, and the Levi’im sing Hallel as all Israel brings the Korban Pesach in its time.',
          he: 'זקני בני בתירה מוותרים על כבודם למען אמיתה של תורה וממנים את הלל לנשיא עליהם. חצוצרות הכסף תוקעות, שורות הכהנים מעבירות את הבזיכים מיד ליד, והלויים קוראים את ההלל, וכל ישראל מקריבים את הפסח במועדו.',
        },
        citation: {
          en: 'Pesachim 66a · Tosefta Pesachim 4:14 · Mishnah Pesachim 5:5–7',
          he: 'פסחים ס״ו ע״א · תוספתא פסחים ד׳, י״ד · משנה פסחים ה׳, ה׳–ז׳',
        },
        sourceId: 'beis_hamitbachayim',
        glide: [
          { t: 0, pos: [35, 19.5, 7], target: [14, 15.4, 0], fov: 50 },
          { t: 8, pos: [36.1, 19.2, -3.1], target: [22, 16.3, -1.6], fov: 46 },
        ],
      },
    ],
  },

  hillel_simchas_hashoevah: {
    id: 'hillel_simchas_hashoevah',
    title: {
      en: 'Hillel’s Simchas Beis HaSho’evah: “If I Am Here, All Are Here!”',
      he: 'הלל הזקן בשמחת בית השואבה — ״אם אני כאן הכל כאן״',
    },
    sourceBadge: { en: 'Sukkah 53a · Avos 2:6', he: 'סוכה נ״ג ע״א · אבות ב׳, ו׳' },
    // Rashi (Sukkah 53a) explains that Hillel speaks in the name of Hashem. Tosafos quote Rashi and also bring the Yerushalmi's reading.
    scenes: [
      {
        id: 'hillel_lamps_glow',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'bikkurim_flute',
        title: { en: 'Every Courtyard in Jerusalem Is Lit', he: '״לא הייתה חצר בירושלים שאינה מאירה״' },
        narration: {
          en: 'It is a night of Sukkos in Ezras Nashim. Golden lampstands, each fifty amos high, burn above the court, and no courtyard in Jerusalem is without their light. Below them, pious men and men of good deeds dance with torches in their hands.',
          he: 'ליל חג הסוכות בעזרת נשים. מנורות של זהב, גובה כל אחת חמישים אמה, דולקות מעל העזרה, ״ולא הייתה חצר בירושלים שאינה מאירה מאור בית השואבה״. למטה מרקדים חסידים ואנשי מעשה באבוקות של אור שבידיהם.',
        },
        citation: { en: 'Mishnah Sukkah 5:2–4 · Sukkah 51a–b, 52b', he: 'משנה סוכה ה׳, ב׳–ד׳ · סוכה נ״א ע״א–ע״ב, נ״ב ע״ב' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [152, 28, 10], target: [95, 28, 0], fov: 76 },
          { t: 10.5, pos: [86, 11.3, -3.4], target: [88.4, 8.8, 8.1], fov: 46 },
        ],
      },
      {
        id: 'hillel_im_ani_kan',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: '“If I Am Here, Everyone Is Here”', he: '״אם אני כאן הכל כאן״' },
        narration: {
          en: 'Hillel HaZaken rejoices before the fifteen steps and says: “If I am here, everyone is here; and if I am not here, who is here?” Rashi explains that he speaks in the name of Hashem: as long as the Shechinah rests in this House, its honor endures and everyone comes to it.',
          he: 'הלל הזקן שמח לפני חמש עשרה המעלות ואומר: ״אם אני כאן הכל כאן, ואם איני כאן מי כאן?״ פירש רש״י שהוא דורש בשמו של הקדוש ברוך הוא: כל זמן שהשכינה שורה בבית הזה כבודו קיים, והכל באים לשם.',
        },
        citation: { en: 'Sukkah 53a · Rashi and Tosafos there', he: 'סוכה נ״ג ע״א · רש״י ותוספות שם' },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [74, 13.4, 12.8], target: [56, 8.8, 0], fov: 50 },
          { t: 8, pos: [67, 11.7, 8.8], target: [58.5, 8.8, -2.8], fov: 46 },
        ],
      },
      {
        id: 'hillel_heart_feet',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“There My Feet Carry Me”', he: '״שם רגליי מוליכות אותי״' },
        narration: {
          en: 'The torch-bearers stop to listen as Hillel says: “To the place that I love, there my feet carry me.” He goes on in the name of Hashem: “If you come to My House, I will come to your house,” as the Torah says: “In every place where I have My Name mentioned, I will come to you and bless you.”',
          he: 'נושאי האבוקות עומדים להקשיב, והלל אומר: ״למקום שאני אוהב, שם רגליי מוליכות אותי. אם תבוא אל ביתי, אני אבוא אל ביתך״, שנאמר: ״בכל המקום אשר אזכיר את שמי אבוא אליך וברכתיך״.',
        },
        citation: { en: 'Sukkah 53a · Shemos 20:21', he: 'סוכה נ״ג ע״א · שמות כ׳, כ״א' },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [98.8, 21.6, -9.4], target: [63.6, 9.8, -1.9], fov: 54 },
          { t: 8, pos: [77.9, 11.7, -0.4], target: [63.6, 8.8, -1.9], fov: 46 },
        ],
      },
      {
        id: 'hillel_levite_songs',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: 'The Levi’im Sing on the Fifteen Steps', he: 'שירת הלויים על חמש עשרה המעלות' },
        narration: {
          en: 'The Levi’im stand on the fifteen steps, which correspond to the fifteen Songs of Ascent in Tehillim. They play harps, lyres, cymbals and instruments without number, and the flute of Beis HaSho’evah sounds with them. “Whoever has not seen the joy of Beis HaSho’evah has never seen joy in his life.”',
          he: 'הלויים עומדים על חמש עשרה המעלות, כנגד חמש עשרה שיר המעלות שבתהילים, ״בכינורות ובנבלים ובמצלתיים… ובכלי שיר בלא מספר״, ועמם החליל של בית השואבה. ״מי שלא ראה שמחת בית השואבה לא ראה שמחה מימיו״.',
        },
        citation: { en: 'Mishnah Sukkah 5:1, 5:4 · Sukkah 50b–51b · Middos 2:5', he: 'משנה סוכה ה׳, א׳, ד׳ · סוכה נ׳ ע״ב–נ״א ע״ב · מדות ב׳, ה׳' },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [74, 16, 11], target: [42, 11.5, 0], fov: 54 },
          { t: 9, pos: [69.7, 16.6, 18.2], target: [47.1, 11.1, -2.1], fov: 46 },
        ],
      },
    ],
  },

  bava_ben_buta_semichah: {
    id: 'bava_ben_buta_semichah',
    title: {
      en: 'Bava ben Buta’s 3,000 Sheep & Semichah on Yom Tov',
      he: 'בבא בן בוטא — שלושת אלפים צאן וסמיכה ביום טוב',
    },
    sourceBadge: { en: 'Beitzah 20a–b · Chagigah 16b', he: 'ביצה כ׳ ע״א–ע״ב · חגיגה ט״ז ע״ב' },
    // The Bavli (Beitzah 20a–b) says “all the sheep of Kedar in Jerusalem” and places them in the Azarah.
    // The number 3,000, the check for blemishes and the place on Har HaBayis come from the Yerushalmi (Beitzah 2:4, Chagigah 2:3).
    scenes: [
      {
        id: 'bava_debate_yom_tov',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'May One Lean on an Offering on Yom Tov?', he: 'האם סומכים ביום טוב?' },
        narration: {
          en: 'It is Yom Tov in Ezras Yisrael. The disciples of Beis Shammai and Beis Hillel stand and debate: may a person lean his hands on his festival offering today? Beis Shammai say no, and Beis Hillel say yes. It is a question that the leaders of each generation have debated since the first of the Zugos.',
          he: 'יום טוב בעזרת ישראל. תלמידי בית שמאי ותלמידי בית הלל עומדים ודנים: האם מותר לאדם לסמוך היום את ידיו על קרבן החג שלו? בית שמאי אוסרים ובית הלל מתירים. במחלוקת זו נחלקו גדולי כל דור ודור מימי הזוג הראשון.',
        },
        citation: { en: 'Beitzah 20a · Mishnah Chagigah 2:2 · Chagigah 16a–b', he: 'ביצה כ׳ ע״א · משנה חגיגה ב׳, ב׳ · חגיגה ט״ז ע״א–ע״ב' },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [6, 23, 9], target: [20.5, 15.4, 0], fov: 54 },
          { t: 10, pos: [8, 21.2, 5], target: [20.5, 15.4, 0], fov: 48 },
        ],
      },
      {
        id: 'bava_three_thousand',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'Three Thousand Sheep and Goats of Kedar', he: '״שלושת אלפים צאן מצאן קדר״' },
        narration: {
          en: 'Beis Shammai are about to have the law set their way. But one of their own elders, Bava ben Buta, knows that the halachah follows Beis Hillel. He sends for three thousand sheep and goats of Kedar, checks them for blemishes and brings them up to Har HaBayis. “Whoever wishes to lay hands,” he calls, “come and lay hands!”',
          he: 'בית שמאי מבקשים לקבוע הלכה כמותם. אך אחד מזקני תלמידי שמאי, בבא בן בוטא, יודע שהלכה כבית הלל. הוא שולח ומביא שלושת אלפים צאן מצאן קדר, בודק אותם ממומים ומעלה אותם אל הר הבית, וקורא: ״כל מי שרוצה לסמוך, יבוא ויסמוך!״',
        },
        citation: { en: 'Beitzah 20a–b · Yerushalmi Beitzah 2:4, Chagigah 2:3', he: 'ביצה כ׳ ע״א–ע״ב · ירושלמי ביצה ב׳, ד׳, חגיגה ב׳, ג׳' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [242, 16, 26], target: [208, 2.5, 0], fov: 56 },
          { t: 9, pos: [199.7, 5.3, -1.2], target: [188, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'bava_hillel_semichah',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Leaning Both Hands on the Offering', he: '״יבוא ויסמוך״' },
        narration: {
          en: 'One after another, the owners step into the northern part of the court. An Israelite may enter Ezras Kohanim for this mitzvah. Each one leans both hands on the head of his offering. That day the halachah was set like Beis Hillel, and no one there raised any objection.',
          he: 'בזה אחר זה נכנסים הבעלים אל צפון העזרה, שכן מותר לישראל להיכנס לעזרת כהנים לצורך הסמיכה. כל אחד סומך את שתי ידיו על ראש קרבנו. ״ואותו היום גברה ידן של בית הלל וקבעו הלכה כמותן, ולא היה שם אדם שערער בדבר כלום״.',
        },
        citation: { en: 'Beitzah 20b · Chagigah 16b · Keilim 1:8', he: 'ביצה כ׳ ע״ב · חגיגה ט״ז ע״ב · כלים א׳, ח׳' },
        sourceId: 'beis_hamitbachayim',
        glide: [
          { t: 0, pos: [12, 22, -31], target: [1.5, 17.4, -24], fov: 52 },
          { t: 10, pos: [9, 20.4, -27], target: [1.5, 17.4, -24], fov: 48 },
        ],
      },
      {
        id: 'bava_shalmei_simchah',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'Rejoicing Together Before Hashem', he: '״ושמחת בחגך״' },
        narration: {
          en: 'By the fifteen steps below Sha’ar Nikanor, families, scholars and Kohanim share the joy of Yom Tov and their Shalmei Simchah. Bava ben Buta belonged to one school, yet he stood up for the ruling he knew to be true. The two schools still treated each other with love and friendship, as it says: “Love truth and peace.”',
          he: 'לפני חמש עשרה המעלות שלמטה משער ניקנור שמחים יחד משפחות, חכמים וכהנים בשמחת יום טוב ובשלמי שמחה. בבא בן בוטא היה מתלמידי שמאי, ועמד על ההלכה שידע שהיא אמת. ובית שמאי ובית הלל נהגו חיבה וריעות זה בזה, לקיים מה שנאמר: ״והאמת והשלום אהבו״.',
        },
        citation: { en: 'Devarim 16:14 · Pesachim 109a · Yevamos 14b · Zechariah 8:19', he: 'דברים ט״ז, י״ד · פסחים ק״ט ע״א · יבמות י״ד ע״ב · זכריה ח׳, י״ט' },
        sourceId: 'sheni_nikanor_fifteen_steps',
        glide: [
          { t: 0, pos: [74, 14, 7], target: [44, 10.5, 0], fov: 54 },
          { t: 8, pos: [67.7, 11.3, 1.2], target: [56, 8.8, 0], fov: 46 },
        ],
      },
    ],
  },

  rabbi_yishmael_lifnai: {
    id: 'rabbi_yishmael_lifnai',
    title: {
      en: 'Rabbi Yishmael ben Elisha Entering Lifnai VeLifnim',
      he: 'רבי ישמעאל בן אלישע — ״ישמעאל בני ברכני״',
    },
    sourceBadge: { en: 'Berachos 7a · Yoma 5:1', he: 'ברכות ז׳ ע״א · משנה יומא ה׳, א׳' },
    // Nothing of Hashem is depicted or described here. The scenes show only light, and the narration gives only the words that were spoken.
    scenes: [
      {
        id: 'yishmael_white_linen',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'White Linen on Yom Kippur', he: '״כתונת בד קודש ילבש״' },
        narration: {
          en: 'It is Yom Kippur. Rabbi Yishmael ben Elisha walks through the golden Heichal in plain white linen, carrying the glowing coals and the Ketores. Before him hang the two curtains, one amah apart. The outer one is folded open at the south, and the inner one at the north.',
          he: 'יום הכיפורים. רבי ישמעאל בן אלישע מהלך בהיכל הזהב בבגדי לבן של בד, ובידיו מחתת הגחלים וכף הקטורת. לפניו שתי הפרוכות וביניהן אמה: ״החיצונה הייתה פרופה מן הדרום, והפנימית מן הצפון״.',
        },
        citation: { en: 'Vayikra 16:4 · Mishnah Yoma 5:1', he: 'ויקרא ט״ז, ד׳ · משנה יומא ה׳, א׳' },
        sourceId: 'kohen_gadol',
        glide: [
          { t: 0, pos: [-91, 27.4, -3.6], target: [-102.5, 24.3, 0], fov: 54 },
          { t: 8, pos: [-110.5, 27.4, -6.3], target: [-108, 24.8, 5.2], fov: 46 },
        ],
      },
      {
        id: 'yishmael_ketores_devir',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Golden Pan on the Even HaShtiyah', he: 'המחתה על אבן השתייה' },
        narration: {
          en: '“Once I went in to offer Ketores Lifnai VeLifnim,” Rabbi Yishmael relates. He sets the golden pan on the Even HaShtiyah and heaps the fragrant Ketores on its coals. Outside, all Israel waits and prays.',
          he: '״פעם אחת״, מספר רבי ישמעאל בן אלישע, ״נכנסתי להקטיר קטורת לפני ולפנים״. הוא מניח את מחתת הזהב על אבן השתייה וצובר את הקטורת הריחנית על גבי הגחלים. ובחוץ כל ישראל עומדים ומתפללים.',
        },
        citation: { en: 'Berachos 7a · Mishnah Yoma 4:4, 5:1–2', he: 'ברכות ז׳ ע״א · משנה יומא ד׳, ד׳, ה׳, א׳–ב׳' },
        sourceId: 'sheni_empty_devir',
        glide: [
          { t: 0, pos: [-130.6, 27, 5.8], target: [-122.6, 23.6, 0], fov: 54 },
          { t: 10, pos: [-128.6, 25, 4], target: [-122.6, 23.6, 0], fov: 48 },
        ],
      },
      {
        id: 'yishmael_barcheni',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“Yishmael, My Son, Bless Me!”', he: '״ישמעאל בני, ברכני!״' },
        narration: {
          en: 'A still, golden light fills Kodesh HaKodashim. We show light and nothing more, for no picture can show what is holy beyond all form. And Rabbi Yishmael is told: “Yishmael, My son, bless Me!”',
          he: 'אור זהוב ושקט ממלא את קודש הקודשים. אין אנו מראים אלא אור בלבד, ״כי לא ראיתם כל תמונה״. ונאמר לו לרבי ישמעאל: ״ישמעאל בני, ברכני!״',
        },
        citation: { en: 'Berachos 7a · Devarim 4:15', he: 'ברכות ז׳ ע״א · דברים ד׳, ט״ו' },
        sourceId: 'sheni_empty_devir',
        glide: [
          { t: 0, pos: [-117, 25.4, -6.4], target: [-123.6, 25, 0], fov: 54 },
          { t: 8, pos: [-131.9, 27.4, -5.9], target: [-121.7, 24.8, 0], fov: 46 },
        ],
      },
      {
        id: 'yishmael_mercy_blessing',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: '“May Your Mercy Conquer Your Anger”', he: '״שיכבשו רחמיך את כעסך״' },
        narration: {
          en: 'With his head bowed, Rabbi Yishmael answers: “May it be Your will that Your mercy conquer Your anger, that Your mercy prevail over Your attributes, that You deal with Your children with the measure of mercy, and that You go beyond the letter of the law for them.” The Gemara learns from this never to take any person’s blessing lightly.',
          he: 'בראש מורכן משיב רבי ישמעאל: ״יהי רצון מלפניך שיכבשו רחמיך את כעסך, ויגולו רחמיך על מידותיך, ותתנהג עם בניך במידת הרחמים, ותיכנס להם לפנים משורת הדין״. ״וקא משמע לן, שלא תהא ברכת הדיוט קלה בעיניך״.',
        },
        citation: { en: 'Berachos 7a', he: 'ברכות ז׳ ע״א' },
        sourceId: 'sheni_empty_devir',
        glide: [
          { t: 0, pos: [-128.4, 24.9, 3.4], target: [-122, 24.4, 0], fov: 48 },
          { t: 11, pos: [-131, 27.2, 6], target: [-122.4, 24.8, 0], fov: 56 },
        ],
      },
    ],
  },

  kamtza_bar_kamtza: {
    id: 'kamtza_bar_kamtza',
    title: {
      en: 'Kamtza & Bar Kamtza’s Blemished Offering',
      he: 'קמצא ובר קמצא — קרבן בעל מום',
    },
    sourceBadge: {
      en: 'Gittin 55b–56a · Yoma 9b',
      he: 'גיטין נ״ה ע״ב–נ״ו ע״א · יומא ט׳ ע״ב',
    },
    scenes: [
      {
        id: 'kamtza_blemish_found',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: {
          en: 'A Hidden Blemish in the Emperor’s Calf',
          he: 'מום נסתר בעגל ששלח הקיסר',
        },
        narration: {
          en: 'Shamed at a feast while the Sages present stayed silent, Bar Kamtza tells the Roman emperor that the Jews have rebelled. To test them, the emperor sends a fine calf as an offering, and on the way Bar Kamtza wounds it. The Kohanim who inspect it stop in alarm. There is a tiny blemish in the upper lip, and some say in the eye, which disqualifies it here though Rome would not count it a flaw.',
          he: 'בר קמצא הושפל בסעודה וחכמים שישבו שם לא מחו, והוא הלך ואמר לקיסר רומי שהיהודים מרדו בו. לבחון אותם שלח הקיסר בידו עגל משובח לקרבן, ובדרך הטיל בו בר קמצא מום. הכהנים הבודקים נעצרים בחרדה: מום קטן בניב שפתיים, ויש אומרים בדוקין שבעין — מקום שלנו הוא מום ולהם אינו מום.',
        },
        citation: {
          en: 'Gittin 55b–56a',
          he: 'גיטין נ״ה ע״ב–נ״ו ע״א',
        },
        sourceId: 'beis_hamitbachayim',
        glide: [
          { t: 0, pos: [-21.6, 30.3, -31.7], target: [11.3, 18.5, -17.1], fov: 54 },
          { t: 8, pos: [0.6, 20.4, -26.7], target: [11.3, 17.5, -17.1], fov: 46 },
        ],
      },
      {
        id: 'kamtza_sages_dilemma',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: {
          en: 'Peace With Rome or the Law of the Altar?',
          he: 'שלום מלכות או דין המזבח',
        },
        narration: {
          en: 'Beside Lishkas HaGazis the Sages weigh a painful choice. Most are ready to offer the calf for the sake of peace with the kingdom. Rabbi Zechariah ben Avkulas objects: “People will say that blemished animals may be offered on the Altar.”',
          he: 'סמוך ללשכת הגזית שוקלים חכמים הכרעה קשה. סברו חכמים להקריב את העגל משום שלום מלכות. אמר להם רבי זכריה בן אבקולס: ״יאמרו, בעלי מומין קרבים לגבי מזבח!״',
        },
        citation: {
          en: 'Gittin 56a',
          he: 'גיטין נ״ו ע״א',
        },
        sourceId: 'sheni_azarah_six_chambers',
        glide: [
          { t: 0, pos: [6, 23, 40], target: [20.5, 15.2, 50], fov: 52 },
          { t: 8, pos: [22.8, 18.8, 39.2], target: [18, 16.3, 50], fov: 46 },
        ],
      },
      {
        id: 'kamtza_zechariah_pause',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: {
          en: 'Rabbi Zechariah ben Avkulas Holds Back',
          he: 'ענוותנותו של רבי זכריה בן אבקולס',
        },
        narration: {
          en: 'Some propose to stop the informer by force, so that he cannot return to Rome. Rabbi Zechariah holds back again: “People will say that one who blemishes an offering is put to death.” The calf is not offered, the informer is not stopped, and the shadows lengthen. Rabbi Yochanan later said that this humility of Rabbi Zechariah ben Avkulas destroyed our House, burned our Sanctuary, and exiled us from our land.',
          he: 'יש שסברו לעצור את המלשין בכוח, שלא ילך ויאמר למלכות. שוב נמנע רבי זכריה: ״יאמרו, מטיל מום בקדשים ייהרג!״ העגל לא הוקרב, המלשין לא נעצר, והצללים מתארכים בעזרה. אמר רבי יוחנן: ענוותנותו של רבי זכריה בן אבקולס החריבה את ביתנו, שרפה את היכלנו והגליתנו מארצנו.',
        },
        citation: {
          en: 'Gittin 56a',
          he: 'גיטין נ״ו ע״א',
        },
        sourceId: 'sheni_azarah_six_chambers',
        glide: [
          { t: 0, pos: [8, 23.6, 43.5], target: [20.8, 15.4, 49.5], fov: 48 },
          { t: 8, pos: [19.6, 18.8, 35.7], target: [22, 16.3, 47.2], fov: 46 },
        ],
      },
      {
        id: 'kamtza_ahavas_yisrael',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: {
          en: 'What Hatred Broke, Love Can Mend',
          he: 'מה שהחריבה השנאה תבנה האהבה',
        },
        narration: {
          en: 'Why was the Second House destroyed, when its people studied Torah, kept the mitzvos and did acts of kindness? Because there was baseless hatred among them, says the Gemara. That teaches us how to repair it. At the Soreg, in the last light on the golden facade, Jews stand together as one, for love of every fellow Jew brings the House closer.',
          he: 'מקדש שני, שהיו עוסקים בתורה ובמצוות ובגמילות חסדים, מפני מה חרב? מפני שהייתה בו שנאת חינם. מכאן נלמד גם דרך התיקון. ליד הסורג, באור אחרון על חזית הזהב, עומדים יהודים יחד כאיש אחד, שאהבת כל אחד מישראל מקרבת את בניין הבית.',
        },
        citation: {
          en: 'Yoma 9b · Vayikra 19:18',
          he: 'יומא ט׳ ע״ב · ויקרא י״ט, י״ח',
        },
        sourceId: 'sheni_soreg_chel',
        glide: [
          { t: 0, pos: [214, 7.4, 15], target: [190, 3.2, 0], fov: 52 },
          { t: 8, pos: [206, 7.8, 5.6], target: [186.5, 6, 0], fov: 52 },
        ],
      },
    ],
  },

  dir_haeitzim_aron: {
    id: 'dir_haeitzim_aron',
    title: {
      en: 'The Raised Flagstone in Lishkas Dir HaEitzim',
      he: 'האבן המשונה בלשכת דיר העצים',
    },
    sourceBadge: {
      en: 'Mishnah Shekalim 6:1–2 · Yoma 53b–54a',
      he: 'משנה שקלים ו׳, א׳–ב׳ · יומא נ״ג ע״ב–נ״ד ע״א',
    },
    scenes: [
      {
        id: 'dir_sorting_wood',
        era: 'bayis_sheni',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: {
          en: 'A Quiet Service in the Chamber of Wood',
          he: 'עבודה שקטה בלשכת העצים',
        },
        narration: {
          en: 'In the open northeast chamber of Ezras Nashim, a Kohen whose blemish keeps him from serving at the Altar still has a share in its fire. He sits checking logs of fig, walnut and oil-tree one by one, for wood with a worm in it may not go up on the Altar.',
          he: 'בלשכה הצפונית המזרחית של עזרת נשים, הפתוחה אל השמים, יושב כהן בעל מום. אף שאינו עובד על גבי המזבח, יש לו חלק באש שעליו: הוא בודק גזרי תאנה, אגוז ועץ שמן בזה אחר זה, שכל עץ שנמצא בו תולעת פסול מעל גבי המזבח.',
        },
        citation: {
          en: 'Mishnah Middos 2:5 · Tamid 2:3 · Shekalim 6:2',
          he: 'משנה מדות ב׳, ה׳ · תמיד ב׳, ג׳ · שקלים ו׳, ב׳',
        },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [131.5, 13.2, -45.5], target: [143, 7.6, -37.2], fov: 52 },
          { t: 10, pos: [134.2, 11.2, -43.5], target: [143, 7.6, -37.2], fov: 52 },
        ],
      },
      {
        id: 'dir_raised_tile',
        era: 'bayis_sheni',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: {
          en: 'One Stone Unlike the Others',
          he: '״ראה הרצפה שהיא משונה מחברותיה״',
        },
        narration: {
          en: 'As he works, the Kohen’s eye falls on the floor. One flagstone is not like its neighbors. The family of Rabban Gamliel and the family of Rabbi Chananyah, deputy of the Kohanim, would bow an extra time facing this chamber, for they had a tradition from their fathers that the Aron is hidden there.',
          he: 'תוך כדי מלאכתו נופל מבטו של הכהן על הרצפה, והנה אבן אחת משונה מחברותיה. של בית רבן גמליאל ושל בית רבי חנניה סגן הכהנים היו משתחווים השתחוויה נוספת כנגד דיר העצים, שכן מסורת בידם מאבותיהם ששם הארון נגנז.',
        },
        citation: {
          en: 'Mishnah Shekalim 6:1–2 · Yoma 54a',
          he: 'משנה שקלים ו׳, א׳–ב׳ · יומא נ״ד ע״א',
        },
        sourceId: 'sheni_ezras_nashim',
        glide: [
          { t: 0, pos: [148, 14.2, -31.0], target: [143, 6.5, -37.2], fov: 50 },
          { t: 8, pos: [154.1, 10.1, -35.5], target: [142.3, 8.6, -36.8], fov: 46 },
        ],
      },
      {
        id: 'dir_silent_secret',
        era: 'bayis_sheni',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: {
          en: 'The Secret He Did Not Finish Telling',
          he: '״לא הספיק לגמור את הדבר״',
        },
        narration: {
          en: 'He turns to tell his fellow Kohen what he has seen. Before he can finish the sentence, his soul departs, and the stone keeps its secret. Then they knew for certain that the Aron was hidden there. The golden seam you see here is only a sign of that hidden holiness.',
          he: 'הוא פונה לספר לחברו הכהן מה ראה. לא הספיק לגמור את הדבר עד שיצאה נשמתו, והאבן שמרה את סודה. וידעו בייחוד ששם הארון נגנז. קו הזהב הנראה כאן אינו אלא סימן לקדושה הנסתרת.',
        },
        citation: {
          en: 'Mishnah Shekalim 6:2 · Yoma 54a',
          he: 'משנה שקלים ו׳, ב׳ · יומא נ״ד ע״א',
        },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [154, 11.6, -43.5], target: [145.5, 7.4, -36.0], fov: 50 },
          { t: 10, pos: [152.8, 10.8, -42.6], target: [145.5, 7.4, -36.0], fov: 50 },
        ],
      },
      {
        id: 'dir_hidden_matmoniyos',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: {
          en: 'In Deep and Winding Vaults',
          he: '״במטמוניות עמוקות ועקלקלות״',
        },
        narration: {
          en: 'Where is the Aron? One view in the Gemara says it was taken to Bavel, one that it lies hidden in its own place, and one that it is beneath this chamber of wood. Rambam writes that when Shlomo built the House, knowing it would one day be destroyed, he prepared a place below to hide the Aron, in deep and winding vaults. King Yoshiyahu had it hidden there. We await the day it will be revealed.',
          he: 'היכן הארון? יש בגמרא מי שאומר שגלה לבבל, מי שאומר שבמקומו נגנז, ומי שאומר שהוא גנוז בלשכת דיר העצים. וכתב הרמב״ם: בעת שבנה שלמה את הבית וידע שסופו ליחרב, בנה בו מקום לגנוז בו הארון למטה במטמוניות עמוקות ועקלקלות, ויאשיהו המלך ציווה וגנזו שם. ואנו מצפים ליום שבו ייגלה.',
        },
        citation: {
          en: 'Rambam, Beis HaBechirah 4:1 · Yoma 53b–54a',
          he: 'רמב״ם הלכות בית הבחירה ד׳, א׳ · יומא נ״ג ע״ב–נ״ד ע״א',
        },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [153, 26, -47], target: [143, 7, -37.2], fov: 52 },
          { t: 9, pos: [158, 42, -32], target: [33.8, 20.4, -12.2], fov: 58 },
        ],
      },
    ],
  },

  yochanan_ben_zakkai_doors: {
    id: 'yochanan_ben_zakkai_doors',
    title: {
      en: 'Rabban Yochanan ben Zakkai & the Doors Opening Themselves',
      he: 'רבן יוחנן בן זכאי — דלתות ההיכל שנפתחו מאליהן',
    },
    sourceBadge: { en: 'Yoma 39b · Zechariah 11:1 · Gittin 56a–b · Rosh Hashanah 31a–b', he: 'יומא ל״ט ע״ב · זכריה י״א, א׳ · גיטין נ״ו ע״א–ע״ב · ראש השנה ל״א ע״א–ע״ב' },
    // Gittin 56a: his disciples carried him out of Jerusalem in a wooden bier to Vespasian's camp outside the walls.
    scenes: [
      {
        id: 'rybz_doors_open',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: 'The Doors Open on Their Own', he: '״והיו דלתות ההיכל נפתחות מאליהן״' },
        narration: {
          en: 'In the last forty years before the destruction, the signs change. The lot for Hashem no longer comes up in the right hand, and the western lamp no longer stays lit. The great doors of the Heichal are locked in the evening, yet they swing open with no one touching them, and the Kohanim on watch tremble.',
          he: 'ארבעים שנה קודם חורבן הבית משתנים הסימנים: ״לא היה גורל עולה בימין… ולא היה נר מערבי דולק, והיו דלתות ההיכל נפתחות מאליהן״. נועלים את הדלתות הגדולות מבערב, והן נפתחות ואין יד נוגעת בהן, והכהנים השומרים חרדים.',
        },
        citation: { en: 'Yoma 39b · Yerushalmi Yoma 6:3', he: 'יומא ל״ט ע״ב · ירושלמי יומא ו׳, ג׳' },
        sourceId: 'heichal_doors',
        glide: [
          { t: 0, pos: [-45.5, 25.5, 4.2], target: [-68, 28, 0], fov: 58 },
          { t: 10, pos: [-41, 26.2, 1.5], target: [-65, 27.5, 0], fov: 54 },
        ],
      },
      {
        id: 'rybz_heichal_rebuke',
        era: 'bayis_sheni',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“Heichal, Heichal, Why Do You Frighten Yourself?”', he: '״היכל, היכל, מפני מה אתה מבעית עצמך?״' },
        narration: {
          en: 'Rabban Yochanan ben Zakkai faces the open doorway and rebukes it: “Heichal, Heichal, why do you frighten yourself? I know that your end is to be destroyed. Zechariah ben Iddo has already prophesied about you: ‘Open your doors, Lebanon, and let fire consume your cedars.’”',
          he: 'רבן יוחנן בן זכאי עומד מול הפתח הפתוח וגוער בו: ״היכל, היכל, מפני מה אתה מבעית עצמך? יודע אני בך שסופך עתיד ליחרב, וכבר נתנבא עליך זכריה בן עדוא: ׳פתח לבנון דלתיך ותאכל אש בארזיך׳״.',
        },
        citation: { en: 'Yoma 39b · Zechariah 11:1', he: 'יומא ל״ט ע״ב · זכריה י״א, א׳' },
        sourceId: 'heichal_doors',
        glide: [
          { t: 0, pos: [-36, 23.5, 6.2], target: [-56, 25.2, 0], fov: 54 },
          { t: 8, pos: [-37.2, 23.2, 2.6], target: [-50, 22.8, -0.6], fov: 54 },
        ],
      },
      {
        id: 'rybz_yavneh_request',
        era: 'bayis_sheni',
        hideTemple: true,
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: '“Give Me Yavneh and Its Sages”', he: '״תן לי יבנה וחכמיה״' },
        narration: {
          en: 'Years later Jerusalem is under Roman siege. Carried out of the city in a wooden bier by his disciples Rabbi Eliezer and Rabbi Yehoshua, Rabban Yochanan ben Zakkai reaches the camp of Vespasian outside the walls. The Roman commander lets him make a request. He asks for what will keep Israel alive: “Give me Yavneh and its Sages.”',
          he: 'שנים אחר כך ירושלים נתונה במצור. רבן יוחנן בן זכאי יוצא מן העיר בארון של עץ בעזרת תלמידיו, רבי אליעזר ורבי יהושע, ומגיע למחנה אספסיאנוס שמחוץ לחומות. המצביא הרומי מניח לו לבקש בקשה, והוא מבקש את הדבר שיקיים את ישראל: ״תן לי יבנה וחכמיה״.',
        },
        citation: { en: 'Gittin 56a–b', he: 'גיטין נ״ו ע״א–ע״ב' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [199.4, 6.2, 13.5], target: [199.6, 2.4, 0], fov: 50 },
          { t: 8, pos: [198, 4.8, 10], target: [199.6, 2.4, 0], fov: 48 },
        ],
      },
      {
        id: 'rybz_torah_rebuilds',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: '“For Torah Shall Go Forth From Zion”', he: '״כי מציון תצא תורה״' },
        narration: {
          en: 'The Torah saved at Yavneh went with Israel through every exile. Here the morning rises over the Third Beis HaMikdash, and Sages learn Torah again before the House. “For Torah will go out from Zion, and the word of Hashem from Jerusalem.” May we see it soon, in our days!',
          he: 'התורה שניצלה ביבנה הלכה עם ישראל בכל גלויותיו. וכאן זורח הבוקר על בית המקדש השלישי, והחכמים שבים ולומדים לפני הבית. ״כי מציון תצא תורה ודבר ה׳ מירושלים״. במהרה בימינו, אמן!',
        },
        citation: { en: 'Rosh Hashanah 31a–b · Yeshayahu 2:2–3', he: 'ראש השנה ל״א ע״א–ע״ב · ישעיהו ב׳, ב׳–ג׳' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [180, 16, 14], target: [152, 4, 0], fov: 54 },
          { t: 9, pos: [147.2, 5.3, 15.7], target: [156, 2.8, 7.8], fov: 46 },
        ],
      },
    ],
  },

  yechezkel_measuring_reed: {
    id: 'yechezkel_measuring_reed',
    title: {
      en: 'Yechezkel’s Vision of the Measuring Guide & Six-Amah Reed',
      he: 'חזון יחזקאל — קנה המידה של שש אמות',
    },
    sourceBadge: {
      en: 'Yechezkel 40–43 · Tanchuma Tzav 14',
      he: 'יחזקאל מ׳–מ״ג · מדרש תנחומא צו י״ד',
    },
    scenes: [
      {
        id: 'yechezkel_six_amah_reed',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'celestial_fire',
        title: {
          en: 'A Cord of Flax and a Reed of Six Amos',
          he: '״ופתיל פשתים בידו וקנה המידה״',
        },
        narration: {
          en: 'In the twenty-fifth year of the exile, Yechezkel is brought in a vision to Eretz Yisrael and set on a very high mountain. At the gate he sees one who shines like bronze, with a cord of flax and a measuring reed of six amos, each an amah and a tefach. We show him only as light. He measures the wall: one reed thick and one reed high.',
          he: 'בעשרים וחמש שנה לגלות מובא יחזקאל במראות אלוקים אל ארץ ישראל ומונח אל הר גבוה מאוד. בשער הוא רואה ״איש מראהו כמראה נחושת, ופתיל פשתים בידו וקנה המידה״ — שש אמות באמה וטפח. כאן הוא מיוצג באור בלבד. והוא מודד את רוחב הבניין קנה אחד, וקומה קנה אחד.',
        },
        citation: {
          en: 'Yechezkel 40:1–5',
          he: 'יחזקאל מ׳, א׳–ה׳',
        },
        sourceId: 'outer_wall',
        glide: [
          { t: 0, pos: [269, 2.6, -11.5], target: [257.5, -1.0, 0.5], fov: 54 },
          { t: 8, pos: [249.6, 3, -3.6], target: [261, -0.7, -2.4], fov: 46 },
        ],
      },
      {
        id: 'yechezkel_gate_chambers',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: {
          en: 'Three Chambers on This Side, Three on That',
          he: '״שלושה מפה ושלושה מפה״',
        },
        narration: {
          en: 'The measuring goes on through the eastern gatehouse, fifty amos long and twenty-five wide. Three guard chambers stand on each side, all of one measure, each one reed long and one reed wide. Palm trees are carved on the pilasters. Every detail is told to a prophet in exile, because the House will be built.',
          he: 'המדידה נמשכת אל תוך שער הקדים, חמישים אמה אורכו ועשרים וחמש אמה רוחבו. שלושה תאים מכאן ושלושה מכאן, מידה אחת לשלושתם, קנה אחד אורך וקנה אחד רוחב, ״ואל איל תמרים״. כל פרט נאמר לנביא בגולה, כי עתיד הבית להיבנות.',
        },
        citation: {
          en: 'Yechezkel 40:6–16',
          he: 'יחזקאל מ׳, ו׳–ט״ז',
        },
        sourceId: 'outer_gates',
        glide: [
          { t: 0, pos: [181.1, 13.5, 3.7], target: [209.9, 3.8, -2.4], fov: 54 },
          { t: 8, pos: [199.7, 5.3, 3.5], target: [209.9, 2.8, -2.4], fov: 46 },
        ],
      },
      {
        id: 'yechezkel_inner_court',
        era: 'bayis_shlishi',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: {
          en: 'A Hundred by a Hundred, and the Altar Before the House',
          he: '״מאה אמה אורך ורוחב מאה אמה מרובעת״',
        },
        narration: {
          en: 'Eight steps lead up through the inner gate to the court, a hundred amos long and a hundred wide, a perfect square, with the Altar standing before the House. Beyond it, twelve steps of half an amah each rise to the Ulam, as shown in this model.',
          he: 'שמונה מעלות עולות דרך השער הפנימי אל החצר, מאה אמה אורך ומאה אמה רוחב, מרובעת, ״והמזבח לפני הבית״. מעבר לו עולות אל האולם שתים עשרה מעלות של חצי אמה, כפי שהן מוצגות בדגם זה.',
        },
        citation: {
          en: 'Yechezkel 40:28–49 · Rambam, Beis HaBechirah 6:4',
          he: 'יחזקאל מ׳, כ״ח–מ״ט · רמב״ם הלכות בית הבחירה ו׳, ד׳',
        },
        sourceId: 'azarah',
        glide: [
          { t: 0, pos: [19.2, 17.5, -12.8], target: [43, 7.8, 4.5], fov: 54 },
          { t: 8, pos: [36.1, 9.3, -5], target: [43, 6.8, 4.5], fov: 46 },
        ],
      },
      {
        id: 'yechezkel_write_design',
        era: 'bayis_shlishi',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: {
          en: '“Write It Before Their Eyes”',
          he: '״וכתוב לעיניהם״',
        },
        narration: {
          en: '“Tell the House of Israel of the House… and write it before their eyes.” Yechezkel asked: they are in exile, can they build it? Hashem answered: because My children are in exile, shall the building of My House stand idle? Let them study the form of the House, and I will count it as if they were building it. The great square before you is that study, and we await the House itself.',
          he: '״הגד את בית ישראל את הבית… וכתוב לעיניהם״. שאל יחזקאל: והלוא הם בגולה, וכי יכולים הם לבנות? אמר לו הקב״ה: ובשביל שבני נתונים בגולה יהא בניין ביתי בטל? יתעסקו בצורת הבית, ואני מעלה עליהם כאילו הם עוסקים בבניינו. הריבוע הגדול שלפניכם הוא הלימוד הזה, ואנו מצפים לבית עצמו.',
        },
        citation: {
          en: 'Yechezkel 42:15–20, 43:10–11 · Midrash Tanchuma, Tzav 14',
          he: 'יחזקאל מ״ב, ט״ו–כ׳; מ״ג, י׳–י״א · מדרש תנחומא צו י״ד',
        },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [27.2, 17.5, -17], target: [41.9, 7.8, 8.4], fov: 54 },
          { t: 9, pos: [39.5, 9.3, -3.1], target: [41.9, 6.7, 8.4], fov: 46 },
        ],
      },
    ],
  },

  yechezkel_healing_river: {
    id: 'yechezkel_healing_river',
    title: { en: 'The River of Healing Flowing to the Dead Sea', he: 'נהר המרפא היוצא מן המקדש אל ים המלח' },
    sourceBadge: { en: 'Yechezkel 47:1–12 · Yoma 77b–78a', he: 'יחזקאל מ״ז, א׳–י״ב · יומא ע״ז ע״ב–ע״ח ע״א' },
    // The cameras follow the built-in stream. WATER_PATH gives its place, but outside the mount the river lies on the terrain,
    // about 55 to 125 amos below the court, so the targets there use the terrain height.
    scenes: [
      {
        id: 'river_threshold_trickle',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Water From Beneath the Threshold', he: '״מים יוצאים מתחת מפתן הבית״' },
        narration: {
          en: 'Yechezkel is brought back to the entrance of the House and sees water coming out from beneath the threshold, toward the east. The Gemara says that it leaves the Kodesh HaKodashim as thin as the horns of a locust, and at the Ulam it is still only as wide as a thread (widened slightly in the model for visibility). From there it runs down the southern side of the Ulam steps.',
          he: 'יחזקאל מושב אל פתח הבית, ״והנה מים יוצאים מתחת מפתן הבית קדימה״. הגמרא אומרת שביציאתו מבית קודש הקודשים דומה המעיין לקרני חגבים, ובאולם הוא עדיין דק כחוט של ערב (בדגם הורחב האפיק מעט כדי שייראה). משם הוא יורד בצד הדרומי של מעלות האולם.',
        },
        citation: { en: 'Yechezkel 47:1 · Yoma 77b–78a', he: 'יחזקאל מ״ז, א׳ · יומא ע״ז ע״ב–ע״ח ע״א' },
        sourceId: 'prophetic_spring',
        glide: [
          { t: 0, pos: [-27.1, 23.5, 9.6], target: [-54, 13.8, -2.4], fov: 54 },
          { t: 8, pos: [-45.2, 15.3, 5.5], target: [-54, 12.7, -2.4], fov: 46 },
        ],
      },
      {
        id: 'river_ankle_to_waist',
        era: 'bayis_shlishi',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'Ankles, Knees, Waist', he: '״מי אפסים… מים ברכיים… מי מותניים״' },
        narration: {
          en: 'The stream passes south of the Altar and flows out beyond the gate into the eastern valley. There the guide measures intervals of a thousand amos (compressed here to four stations): the water reaches Yechezkel’s ankles, then knees, then waist, and finally becomes a river no one can cross.',
          he: 'הנחל עובר מדרום למזבח ויוצא מחוץ לשער אל העמק שבמזרח. שם מודד האיש אלף אמה אחר אלף אמה (ממוחשות כאן בארבע תחנות מקוצרות): המים מגיעים עד הקרסוליים, ״מי אפסים״, אחר כך עד הברכיים, עד המותניים, ולבסוף ״נחל אשר לא אוכל לעבור״.',
        },
        citation: { en: 'Yechezkel 47:1–5', he: 'יחזקאל מ״ז, א׳–ה׳' },
        sourceId: 'prophetic_spring',
        glide: [
          { t: 0, pos: [312, -52, -10], target: [340, -72, 10], fov: 54 },
          { t: 10.5, pos: [367, -78.1, 3.1], target: [356.8, -80.7, 9], fov: 46 },
        ],
      },
      {
        id: 'river_healing_orchards',
        era: 'bayis_shlishi',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'bikkurim_flute',
        title: { en: 'Fruit for Food and Leaves for Healing', he: '״והיה פריו למאכל ועלהו לתרופה״' },
        narration: {
          en: 'Outside Har HaBayis, in the valley to the east, trees of every fruit grow on both banks. No tree is planted on the mount itself. Their leaves do not wither, and they bear new fruit every month, “because their waters come out of the Mikdash.” The fruit is for food and the leaves are for healing.',
          he: 'מחוץ להר הבית, בעמק שבמזרח, גדלים על שתי גדות הנחל עצי מאכל לרוב. בהר הבית עצמו אין נוטעים כל אילן. ״לא ייבול עלהו ולא ייתום פריו, לחודשיו יבכר, כי מימיו מן המקדש המה יוצאים, והיה פריו למאכל ועלהו לתרופה״.',
        },
        citation: { en: 'Yechezkel 47:7, 12 · Devarim 16:21', he: 'יחזקאל מ״ז, ז׳, י״ב · דברים ט״ז, כ״א' },
        sourceId: 'prophetic_spring',
        glide: [
          { t: 0, pos: [398, -56, 50], target: [340, -70, 13], fov: 54 },
          { t: 10, pos: [346, -44, 44], target: [300, -57, 11], fov: 54 },
        ],
      },
      {
        id: 'river_dead_sea_healed',
        era: 'bayis_shlishi',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: 'The Salt Sea Is Healed', he: '״ונרפאו המים״' },
        narration: {
          en: 'Before us lies the green eastern valley where the river begins its journey, with glints of life along its channel. In Yechezkel’s prophecy it flows onward beyond the horizon to the Salt Sea, whose waters are healed — teeming with fish, with fishermen spreading their nets beside Ein Gedi. May we see it soon, in our days!',
          he: 'לפנינו נפרש העמק הירוק שבמזרח שבו מתחיל הנחל את דרכו, וניצוצות חיים שטים באפיקו. בנבואת יחזקאל ממשיך הנחל מעבר לאופק אל ים המלח, ״ונרפאו המים״ — ״וחי כל אשר יבוא שמה הנחל״, והדגה רבה מאוד, ודייגים יפרשו את רשתותיהם ליד עין גדי. במהרה בימינו, אמן!',
        },
        citation: { en: 'Yechezkel 47:8–10', he: 'יחזקאל מ״ז, ח׳–י׳' },
        sourceId: 'prophetic_spring',
        glide: [
          { t: 0, pos: [232, 58, -6], target: [330, -30, 10], fov: 56 },
          { t: 11, pos: [262, 58, 2], target: [440, -78, 26], fov: 58 },
        ],
      },
    ],
  },

  nasi_shabbos_gate_yechezkel: {
    id: 'nasi_shabbos_gate_yechezkel',
    title: { en: 'The Nasi’s Shabbos & Rosh Chodesh Gate Offering', he: 'השער הפנימי ועולת הנשיא בשבת ובראש חודש' },
    sourceBadge: { en: 'Yechezkel 46:1–12 · Radak · Metzudos · Malbim on Yechezkel 46', he: 'יחזקאל מ״ו, א׳–י״ב · רד״ק · מצודות · מלבי״ם על יחזקאל מ״ו' },
    // This is the inner eastern gate, whose passage runs from x = 100 to x = 50. The outer eastern gate stays shut always (Yechezkel 44:1–2 as Malbim explains it).
    // Yechezkel 46:12: on a weekday the gate also opens when the Nasi brings a free-will offering, and it is shut after he leaves.
    // Yechezkel 46:4 lists six lambs and a ram, and Bamidbar 28:9 lists two lambs. The narration calls the offering “the Nasi’s Olah” and not Mussaf.
    // Yechezkel 46:9 speaks of the Moadim. In scenes 1 and 3 the camera and its sightline stay inside the passage (|z| < 4.25).
    scenes: [
      {
        id: 'nasi_weekday_shut_gate',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Six Days the Gate Is Shut', he: '״יהיה סגור ששת ימי המעשה״' },
        narration: {
          en: 'We stand inside the eastern gate of the inner court, before its closed doors. Yechezkel is told that this gate shall be shut on the six working days, and shall be opened on Shabbos and on Rosh Chodesh. If the Nasi brings a free-will offering on a weekday, the gate is opened for him and shut again when he leaves.',
          he: 'אנו עומדים בתוך השער המזרחי של החצר הפנימית, מול דלתותיו הסגורות. ״שער החצר הפנימית הפונה קדים יהיה סגור ששת ימי המעשה, וביום השבת ייפתח, וביום החודש ייפתח״. ואם יעשה הנשיא נדבה ביום חול, פותחים לו את השער, וסוגרים אותו אחרי צאתו.',
        },
        citation: { en: 'Yechezkel 46:1, 46:12', he: 'יחזקאל מ״ו, א׳, י״ב' },
        sourceId: 'inner_gates',
        glide: [
          { t: 0, pos: [88, 9.6, 2.5], target: [54, 9, 0], fov: 52 },
          { t: 8, pos: [66.8, 9.4, -3.6], target: [58, 6.8, 4.2], fov: 46 },
        ],
      },
      {
        id: 'nasi_shabbos_east_open',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'On Shabbos the Gate Opens', he: '״וביום השבת ייפתח״' },
        narration: {
          en: 'On Shabbos and on Rosh Chodesh the gate stands open, and it is not shut until evening. The Nasi comes in from outside through the vestibule of the gate and stands beside the gatepost while the Kohanim bring his offerings. The people also bow before Hashem, at the entrance of this gate.',
          he: 'בשבת ובראש חודש השער פתוח, ״והשער לא ייסגר עד הערב״. ״ובא הנשיא דרך אולם השער מחוץ, ועמד על מזוזת השער״, והכהנים עושים את קורבנותיו. ״והשתחוו עם הארץ פתח השער ההוא, בשבתות ובחודשים, לפני ה׳״.',
        },
        citation: { en: 'Yechezkel 46:1–3', he: 'יחזקאל מ״ו, א׳–ג׳' },
        sourceId: 'inner_gates',
        glide: [
          { t: 0, pos: [25, 9.8, -3], target: [51, 7.2, 0], fov: 54 },
          { t: 8, pos: [38.8, 9.3, -4.8], target: [50.6, 6.8, -3.6], fov: 46 },
        ],
      },
      {
        id: 'nasi_threshold_offering',
        era: 'bayis_shlishi',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'The Nasi Bows at the Threshold', he: '״והשתחווה על מפתן השער״' },
        narration: {
          en: 'We look west from the gate toward the Mizbeach. On Shabbos we see the Nasi’s Olah of six unblemished lambs and an unblemished ram (on Rosh Chodesh a young bull is added). The Kohanim bring his Olah and his Shelamim, and the Nasi bows at the threshold of the gate.',
          he: 'אנו מביטים מן השער מערבה אל המזבח. בשבת אנו רואים את עולת הנשיא — שישה כבשים תמימים ואיל תמים (ובראש חודש נוסף פר בן בקר). הכהנים עושים ״את עולתו ואת שלמיו״, והנשיא משתחווה על מפתן השער.',
        },
        citation: { en: 'Yechezkel 46:2, 46:4–7', he: 'יחזקאל מ״ו, ב׳, ד׳–ז׳' },
        sourceId: 'mizbeach_haolah',
        glide: [
          { t: 0, pos: [66, 9.4, 3], target: [36, 7, 0], fov: 56 },
          { t: 8, pos: [63.8, 6.6, 0.3], target: [49.5, 3.7, -1.2], fov: 46 },
        ],
      },
      {
        id: 'nasi_north_south_pilgrims',
        era: 'bayis_shlishi',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'In by the North, Out by the South', he: '״הבא דרך שער צפון… יצא דרך שער נגב״' },
        narration: {
          en: 'On the Moadim the people come barefoot, in Yom Tov dress, to bow before Hashem. Whoever enters by the north gate goes out by the south gate, and whoever enters by the south goes out by the north. No one turns back through the gate by which he came. The Nasi walks among them, coming and going with the people.',
          he: 'במועדים באים העם להשתחוות לפני ה׳, יחפים ובבגדי יום טוב. ״הבא דרך שער צפון להשתחוות, יצא דרך שער נגב, והבא דרך שער נגב, יצא דרך שער צפונה״. ״לא ישוב דרך השער אשר בא בו, כי נכחו יצא״. ״והנשיא בתוכם, בבואם יבוא ובצאתם יצאו״.',
        },
        citation: { en: 'Yechezkel 46:9–10 · Mishnah Berachos 9:5', he: 'יחזקאל מ״ו, ט׳–י׳ · משנה ברכות ט׳, ה׳' },
        sourceId: 'outer_gates',
        glide: [
          { t: 0, pos: [176, 17, 34], target: [140, 2.5, 0], fov: 60 },
          { t: 8, pos: [142.9, 5.3, 21.3], target: [136, 2.8, 11.7], fov: 46 },
        ],
      },
    ],
  },

  kibbutz_galuyos_birkas_kohanim: {
    id: 'kibbutz_galuyos_birkas_kohanim',
    title: { en: 'Kibbutz Galuyos & The Eternal Birkas Kohanim', he: 'קיבוץ גלויות וברכת כהנים הנצחית' },
    sourceBadge: { en: 'Bamidbar 6:22–27 · Yeshayahu 2:2–3, 56:7 · Tamid 7:2 · Rambam, Melachim 12', he: 'במדבר ו׳, כ״ב–כ״ז · ישעיהו ב׳, ב׳–ג׳; נ״ו, ז׳ · תמיד ז׳, ב׳ · רמב״ם מלכים י״ב' },
    // The outer eastern gate stays shut (Yechezkel 44:1–2 as Malbim explains it), so the people enter by the north and south gates (46:9) and cross the eastern court.
    // The ingathering itself is in Rambam, Melachim 11:1. Chapter 12 describes the days that follow it.
    // Tamid 7:2: in the Mikdash the Kohanim stand on the steps of the Ulam, raise their hands above their heads and say one blessing.
    // Scene 3 looks east from behind the Kohanim, so their raised hands are not shown from the front (Chagigah 16a).
    scenes: [
      {
        id: 'kibbutz_global_arrival',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'bikkurim_flute',
        title: { en: 'From Every Corner of the Earth', he: '״ומקבץ נדחי ישראל״' },
        narration: {
          en: 'Families arrive from every corner of the earth. They come barefoot and in Yom Tov dress, in by the north and south gates and across the wide eastern court, with children beside their parents. Mashiach has built the Mikdash and gathers the dispersed of Israel, and they say: “Come, let us go up to the mountain of Hashem, to the House of the G-d of Yaakov.”',
          he: 'משפחות באות מארבע כנפות הארץ, יחפות ובבגדי יום טוב, והילדים לצד הוריהם. הן נכנסות בשערי הצפון והדרום וחוצות את החצר המזרחית הרחבה. המלך המשיח ״בונה המקדש ומקבץ נדחי ישראל״, והכול אומרים: ״לכו ונעלה אל הר ה׳, אל בית אלוקי יעקב״.',
        },
        citation: { en: 'Yeshayahu 2:2–3, 27:13 · Yechezkel 46:9 · Rambam, Melachim 11:1, 12:5', he: 'ישעיהו ב׳, ב׳–ג׳; כ״ז, י״ג · יחזקאל מ״ו, ט׳ · רמב״ם הלכות מלכים י״א, א׳; י״ב, ה׳' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [127, 11, 0], target: [154, 2, 0], fov: 58 },
          { t: 9, pos: [133, 5.6, 0], target: [152, 2.4, 0], fov: 56 },
        ],
      },
      {
        id: 'kibbutz_kohanim_duchan',
        era: 'bayis_shlishi',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: 'The Kohanim Go Up to the Ulam', he: '״באו ועמדו על מעלות האולם״' },
        narration: {
          en: 'The morning Avodah is done. Barefoot and in white linen, the Kohanim go up the twelve steps of the Ulam. In the Mikdash these steps are their Duchan, the place from which they bless the people. They stand in rows before the golden entrance, with their faces toward the people.',
          he: 'עבודת הבוקר נשלמה. הכהנים, יחפים ובבגדי לבן, עולים בשתים עשרה המעלות של האולם. ״באו ועמדו על מעלות האולם״: במקדש אלה הן מקום הדוכן, ומהן מברכים את העם. הם עומדים שורות שורות לפני הפתח, ופניהם כלפי העם.',
        },
        citation: { en: 'Mishnah Tamid 7:2 · Rambam, Beis HaBechirah 6:4 · Sotah 38a', he: 'משנה תמיד ז׳, ב׳ · רמב״ם הלכות בית הבחירה ו׳, ד׳ · סוטה ל״ח ע״א' },
        sourceId: 'ulam_steps',
        glide: [
          { t: 0, pos: [-21, 8.4, 9], target: [-46, 11.5, 0], fov: 56 },
          { t: 9, pos: [-34.3, 14.8, 3], target: [-45.5, 12.3, -0.6], fov: 46 },
        ],
      },
      {
        id: 'kibbutz_birkas_kohanim',
        era: 'bayis_shlishi',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: '“May Hashem Bless You and Guard You”', he: '״יברכך ה׳ וישמרך״' },
        narration: {
          en: 'We stand behind the Kohanim and look east over the Azarah. They raise their hands above their heads, as is done in the Mikdash, and say the three verses as one blessing. The people listen with heads bowed. “They shall place My Name upon the children of Israel, and I will bless them.”',
          he: 'אנו עומדים מאחורי הכהנים ומביטים מזרחה אל העזרה. הם נושאים את ידיהם ״על גבי ראשיהן״, כדרך שעושים במקדש, ואומרים את שלושת הפסוקים ״ברכה אחת״. העם מקשיבים בראש מורכן. ״ושמו את שמי על בני ישראל, ואני אברכם״.',
        },
        citation: { en: 'Bamidbar 6:22–27 · Sotah 38a · Mishnah Tamid 7:2', he: 'במדבר ו׳, כ״ב–כ״ז · סוטה ל״ח ע״א · משנה תמיד ז׳, ב׳' },
        sourceId: 'avodah_birchas_kohanim',
        glide: [
          { t: 0, pos: [-19, 23.6, -0.6], target: [-48.4, 13.8, -0.6], fov: 54 },
          { t: 9, pos: [-37.2, 15.3, 3], target: [-48.4, 12.8, -0.6], fov: 46 },
        ],
      },
      {
        id: 'kibbutz_house_of_prayer',
        era: 'bayis_shlishi',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: '“A House of Prayer for All the Peoples”', he: '״כי ביתי בית תפילה ייקרא לכל העמים״' },
        narration: {
          en: 'The view rises over the courts, and the House stands golden in the afternoon light. “For My House shall be called a house of prayer for all the peoples.” The next verse calls Hashem the One “Who gathers the dispersed of Israel.” From the Mishkan to the Third Beis HaMikdash, every story here leads to this House. May we see it soon, in our days, Amen!',
          he: 'המבט עולה מעל החצרות, והבית עומד זהוב באור אחר הצהריים. ״כי ביתי בית תפילה ייקרא לכל העמים״, ובפסוק הבא: ״נאום ה׳ אלוקים, מקבץ נדחי ישראל״. מן המשכן ועד בית המקדש השלישי, כל הסיפורים כאן מובילים אל הבית הזה. במהרה בימינו, אמן!',
        },
        citation: { en: 'Yeshayahu 56:7–8 · Rambam, Melachim 11:1, 11:4, 12:5', he: 'ישעיהו נ״ו, ז׳–ח׳ · רמב״ם הלכות מלכים י״א, א׳, ד׳; י״ב, ה׳' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [48, 31, 24], target: [-40, 20, 0], fov: 54 },
          { t: 11.5, pos: [-37.3, 15.3, -0.6], target: [-48.5, 12.8, -4.2], fov: 46 },
        ],
      },
    ],
  },

  tzidkiyahu_escape: {
    id: 'tzidkiyahu_escape',
    title: {
      en: 'King Tzidkiyahu’s Night Escape & Me’aras Tzidkiyahu',
      he: 'בריחת צדקיהו המלך בלילה ומערת צדקיהו',
    },
    sourceBadge: {
      en: 'Melachim II 25:3–5 · Yirmiyahu 39:2–5, 52:6–8 · Nechemyah 3:15 · Rashi 25:4',
      he: 'מלכים ב׳ כ״ה, ג׳–ה׳ · ירמיהו ל״ט, ב׳–ה׳; נ״ב, ו׳–ח׳ · נחמיה ג׳, ט״ו · רש״י כ״ה, ד׳',
    },
    scenes: [
      {
        id: 'tzidkiyahu_breach_night',
        era: 'bayis_rishon',
        lighting: 'twilight',
        surveyedCamera: true,
        durationSec: 13,
        audioCue: 'ruin_wind',
        title: {
          en: 'Nightfall on the Ninth of Tammuz — The Wall Is Breached',
          he: 'ליל תשעה בתמוז — הובקעה העיר',
        },
        narration: {
          en: 'On the ninth of Tammuz in the eleventh year of King Tzidkiyahu, famine grips Jerusalem and the outer wall is breached. Beyond the eastern walls Babylonian watchfires burn across the ridge. In the Ophel Royal Quarter courtyard below Har HaBayis, King Tzidkiyahu gathers his royal guards as night falls, preparing to slip out toward the Aravah.',
          he: 'בתשעה בתמוז בשנת אחת עשרה לצדקיהו המלך כבד הרעב בירושלים והובקעה חומת העיר. מעבר לחומות המזרח בוערות מדורות מחנה בבל על הרכס. בחצר הרובע המלכותי שבעופל, מחוץ להר הבית, אוסף צדקיהו המלך את אנשי המלחמה עם רדת הלילה, ויוצא בדרכו אל הערבה.',
        },
        citation: {
          en: 'Melachim II 25:3–4 · Yirmiyahu 39:2–4 · 52:6–7',
          he: 'מלכים ב׳ כ״ה, ג׳–ד׳ · ירמיהו ל״ט, ב׳–ד׳ · נ״ב, ו׳–ז׳',
        },
        sourceId: 'tzidkiyahu_escape_cave',
        glide: [
          { t: 0, pos: [72, -40.2, 347], target: [97.4, -45.5, 329.6], fov: 55 },
          { t: 11, pos: [78, -42.4, 341], target: [98.0, -45.2, 329.2], fov: 52 },
        ],
      },
      {
        id: 'tzidkiyahu_two_walls_gate',
        era: 'bayis_rishon',
        lighting: 'twilight',
        surveyedCamera: true,
        durationSec: 13,
        audioCue: 'ketores_hush',
        title: {
          en: 'The Gate Between the Two Walls by the King’s Garden',
          he: '״דרך שער בין החומותיים אשר על גן המלך״',
        },
        narration: {
          en: 'Under cover of darkness, King Tzidkiyahu and his retinue slip through Sha’ar Bein HaChomosayim — the Gate Between the Two Walls beside Gan HaMelech, the terraced King’s Garden near the southern tip of the City of David and Berechas HaShiloach. Shielding their oil lamps in silence, they leave the besieged city behind.',
          he: 'באישון לילה חומקים צדקיהו המלך ואנשיו דרך שער בין החומותיים אשר על גן המלך — הגן המדורג שבדרום עיר דוד, סמוך לבריכת השילוח. כשהם מצניעים את נרות השמן בדממה, הם יוצאים מן העיר הנצורה.',
        },
        citation: {
          en: 'Melachim II 25:4 · Yirmiyahu 39:4, 52:7 · Nechemyah 3:15',
          he: 'מלכים ב׳ כ״ה, ד׳ · ירמיהו ל״ט, ד׳; נ״ב, ז׳ · נחמיה ג׳, ט״ו',
        },
        sourceId: 'tzidkiyahu_escape_cave',
        glide: [
          { t: 0, pos: [166.8, -130.8, 1400.2], target: [119.0, -141.2, 1374.4], fov: 56 },
          { t: 11, pos: [155.0, -132.8, 1394.4], target: [126.0, -140.2, 1372.6], fov: 52 },
        ],
      },
      {
        id: 'tzidkiyahu_cave_passage',
        era: 'bayis_rishon',
        lighting: 'twilight',
        hideTemple: true,
        durationSec: 13,
        audioCue: 'ketores_hush',
        title: {
          en: 'Me’aras Tzidkiyahu — The Subterranean Cave to Jericho',
          he: 'מערת צדקיהו — המערה התת־קרקעית עד ערבות יריחו',
        },
        narration: {
          en: 'Rashi on Melachim II 25:4 teaches that a subterranean cave extended from Tzidkiyahu’s house all the way to Arvos Yericho. Because the verses do not describe the cave’s interior, this dry torchlit limestone passage is an illustrative 3D reconstruction — distinct from Chizkiyahu’s water tunnel (~701 BCE) and, in Archaeological Context, from the multi-period quarry beneath the northern Old City.',
          he: 'רש״י על מלכים ב׳ כ״ה, ד׳ מלמד כי מערה תת־קרקעית נמשכה מביתו של צדקיהו עד ערבות יריחו. מאחר שהמקראות אינם מתארים את פנים המערה, מעבר אבן הגיר היבש והמואר בלפידים הוא שחזור המחשה בתלת־ממד — מובחן מנקבת המים של חזקיהו (סביב 701 לפנה״ס), ובהקשר ארכאולוגי גם ממחצבת צפון העיר העתיקה ששימשה בתקופות רבות.',
        },
        citation: {
          en: 'Rashi on Melachim II 25:4 · Yirmiyahu 39:4, 52:7',
          he: 'רש״י על מלכים ב׳ כ״ה, ד׳ · ירמיהו ל״ט, ד׳; נ״ב, ז׳',
        },
        sourceId: 'tzidkiyahu_escape_cave',
        glide: [
          { t: 0, pos: [12, 3.8, 1.8], target: [-6, 2.7, -0.2], fov: 54 },
          { t: 11, pos: [32, 3.7, 1.5], target: [14, 2.7, 0.0], fov: 52 },
        ],
      },
      {
        id: 'tzidkiyahu_arvos_yericho',
        era: 'bayis_rishon',
        lighting: 'twilight',
        hideTemple: true,
        durationSec: 14,
        audioCue: 'ruin_wind',
        title: {
          en: 'The Deer Above the Cave at Arvos Yericho',
          he: 'הצבי מעל פי המערה בערבות יריחו',
        },
        narration: {
          en: 'At the rocky desert escarpment of Arvos Yericho, Rashi explains that Hashem sent a deer running across the hillside directly above the cave. Babylonian soldiers chased the deer right to the cave mouth just as King Tzidkiyahu stepped out into the moonlight, fulfilling Yechezkel’s prophecy — and recalling the lament applied to him in R. Yosef Kara’s second commentary on Eichah: “The breath of our nostrils, the anointed of Hashem, was caught in their pits.”',
          he: 'במצוקי המדבר של ערבות יריחו מבאר רש״י כי הקב״ה זימן צבי שרץ על פני הגבעה בדיוק מעל המערה. חיילי בבל רדפו אחר הצבי והגיעו אל פי המערה בדיוק כשיצא צדקיהו המלך אל אור הירח, לקיים את נבואת יחזקאל — וברוח פירושו השני של רבי יוסף קרא על איכה: ״רוח אפינו משיח ה׳ נלכד בשחיתותם״.',
        },
        citation: {
          en: 'Melachim II 25:5 · Rashi 25:4 · Yechezkel 12:12–13 · Eichah 4:20 (R. Yosef Kara)',
          he: 'מלכים ב׳ כ״ה, ה׳ · רש״י כ״ה, ד׳ · יחזקאל י״ב, י״ב–י״ג · איכה ד׳, כ׳ (ר׳ יוסף קרא)',
        },
        sourceId: 'tzidkiyahu_escape_cave',
        glide: [
          { t: 0, pos: [10, 13.0, 51], target: [-4.0, 6.2, -4.4], fov: 59 },
          { t: 12, pos: [8.5, 12.6, 45], target: [-4.2, 6.1, -4.2], fov: 57 },
        ],
      },
    ],
  },
} satisfies Record<string, TanachStorySpec>;
