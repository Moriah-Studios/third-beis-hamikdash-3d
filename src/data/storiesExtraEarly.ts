/**
 * Live 3D stories of the early eras: the Mishkan, Shiloh, the First Temple and the return from Bavel.
 *
 * Loaded on demand together with `stories.ts`. It holds data only, and all its imports are types.
 * Every coordinate is in amos (+X east, -Z north, +Y up) and uses ERA_LAYOUT of the same era.
 * Every `he` string is 100% pure Hebrew (zero Latin letters).
 */
import type { TanachStorySpec } from './stories';

export const EARLY_EXTRA_STORIES = {
  mishkan_betzalel: {
    id: 'mishkan_betzalel',
    title: { en: 'Building the Mishkan & Betzalel’s Craftsmanship', he: 'בניין המשכן וחכמת בצלאל' },
    sourceBadge: { en: 'Shemos 35:30–36:38 · 40:17–38 · Berachos 55a', he: 'שמות ל״ה, ל׳–ל״ו, ל״ח · מ׳, י״ז–ל״ח · ברכות נ״ה ע״א' },
    scenes: [
      {
        id: 'betzalel_gifts',
        era: 'mishkan',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'bikkurim_flute',
        title: { en: '“Too Much!” — The Gifts Overflow', he: '״מרבים העם להביא״ — התרומה הגדושה' },
        narration: {
          en: 'Morning after morning the people bring gold, techeiles, argaman, tola’as shani, fine linen and acacia wood. The craftsmen come to Moshe and say: “The people are bringing more than enough.” Moshe has it announced throughout the camp that the giving is to stop.',
          he: 'בוקר אחר בוקר מביא העם נדבות: זהב, תכלת וארגמן ותולעת שני, שש ועצי שיטים. אומרים החכמים למשה: ״מרבים העם להביא מדי העבודה״. משה מצווה להעביר קול במחנה, ״וייכלא העם מהביא״.',
        },
        citation: { en: 'Shemos 36:3–7 · 35:21–29', he: 'שמות ל״ו, ג׳–ז׳ · ל״ה, כ״א–כ״ט' },
        sourceId: 'four_sacred_dyes',
        glide: [
          { t: 0, pos: [-14, 8.2, 18], target: [-33, 2.2, 0], fov: 52 },
          { t: 9, pos: [-26.5, 5.2, 3.5], target: [-37.7, 2.7, -0.2], fov: 46 },
        ],
      },
      {
        id: 'betzalel_wisdom',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'shiloh_whisper',
        title: { en: 'Betzalel’s Wisdom — First the House, Then the Vessels', he: 'חכמת בצלאל — תחילה הבית ואחר כך הכלים' },
        narration: {
          en: 'Moshe tells Betzalel to make an Aron, vessels and a Mishkan. Betzalel asks: “A person builds a house and then brings vessels into it. Where shall I put the vessels that I make?” With Oholiav he shows Moshe the Yerios, ma’aseh choshev (skilled tapestry weave) of techeiles, argaman, tola’as shani and linen, with no gold thread.',
          he: 'משה אומר לבצלאל לעשות ארון, כלים ומשכן. שואל בצלאל: ״מנהגו של עולם, אדם בונה בית ואחר כך מכניס לתוכו כלים. היכן אכניס כלים שאני עושה?״ הוא ואהליאב מראים למשה את היריעות, מעשה חושב של תכלת, ארגמן, תולעת שני ושש, בלי חוטי זהב.',
        },
        citation: { en: 'Shemos 35:30–35 · 36:8 · Berachos 55a · Yoma 71b–72b', he: 'שמות ל״ה, ל׳–ל״ה · ל״ו, ח׳ · ברכות נ״ה ע״א · יומא ע״א ע״ב–ע״ב ע״ב' },
        sourceId: 'mishkan_roof_drapery',
        glide: [
          { t: 0, pos: [-64, 7.0, 6], target: [-70, 2.5, -9], fov: 50 },
          { t: 9, pos: [-68.4, 5.9, 4.9], target: [-68.4, 2.8, -11], fov: 46 },
        ],
      },
      {
        id: 'betzalel_kerashim',
        era: 'mishkan',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: 'The Forty-Eight Kerashim Stand Upright', he: 'הקמת ארבעים ושמונה הקרשים' },
        narration: {
          en: 'The builders bring Moshe the silver sockets, the gilded boards and their bars, but no one can raise the Mishkan. Hashem tells Moshe to set his hands to the work, and the Mishkan rises as if by itself. Forty-eight Kerashim stand, each on two silver sockets.',
          he: 'האומנים מביאים אל משה את אדני הכסף, את הקרשים המצופים זהב ואת הבריחים, ואיש אינו יכול להקים את המשכן. אומר ה׳ למשה: עסוק אתה בידך. המשכן נזקף וקם מאליו, וארבעים ושמונה קרשים עומדים, שני אדנים תחת כל קרש.',
        },
        citation: { en: 'Shemos 36:20–34 · 40:17–19 · Rashi 39:33 · Shabbos 99a', he: 'שמות ל״ו, כ׳–ל״ד · מ׳, י״ז–י״ט · רש״י ל״ט, ל״ג · שבת צ״ט ע״א' },
        sourceId: 'mishkan_kerashim_coverings',
        glide: [
          { t: 0, pos: [-88, 9.5, 22], target: [-107, 4.0, 8.2], fov: 54 },
          { t: 9, pos: [-98, 5.3, 13.3], target: [-110, 2.8, 9.4], fov: 46 },
        ],
      },
      {
        id: 'betzalel_cloud',
        era: 'mishkan',
        lighting: 'twilight',
        durationSec: 13,
        audioCue: 'geulah_chorus',
        title: { en: 'The Cloud of Glory Fills the Mishkan', he: '״וכבוד ה׳ מלא את המשכן״' },
        narration: {
          en: 'Moshe completes the work. The cloud covers Ohel Moed and the glory of Hashem fills the Mishkan, so that even Moshe cannot enter. By day the cloud of Hashem rests on the Mishkan, and by night there is fire in it, before the eyes of all Israel.',
          he: 'ויכל משה את המלאכה. הענן מכסה את אוהל מועד, וכבוד ה׳ מלא את המשכן, עד שגם משה אינו יכול לבוא אליו. ״כי ענן ה׳ על המשכן יומם, ואש תהיה לילה בו, לעיני כל בית ישראל בכל מסעיהם״.',
        },
        citation: { en: 'Shemos 40:33–38', he: 'שמות מ׳, ל״ג–ל״ח' },
        sourceId: 'mishkan_kerashim_coverings',
        glide: [
          { t: 0, pos: [-30, 10, 17], target: [-88, 6.0, 0], fov: 54 },
          { t: 12, pos: [-24, 13.5, 21], target: [-92, 8.0, 0], fov: 54 },
        ],
      },
    ],
  },

  mishkan_eighth_day: {
    id: 'mishkan_eighth_day',
    title: { en: 'The Eighth Day of the Mishkan', he: 'שמיני למילואים — ברכת אהרן ואש מן השמיים' },
    sourceBadge: { en: 'Vayikra 9:1–24 · Shemos 40:34–38', he: 'ויקרא ט׳, א׳–כ״ד · שמות מ׳, ל״ד–ל״ח' },
    scenes: [
      {
        id: 'eighth_tribes',
        era: 'mishkan',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'shofar_fanfare',
        title: { en: 'The Whole Congregation Stands Before Hashem', he: 'כל העדה עומדת לפני ה׳' },
        narration: {
          en: 'For seven days Moshe has performed the service of the Mishkan. On the eighth day, the first of Nissan, he calls Aharon, his sons and the elders of Israel. The whole congregation draws near to Ohel Moed, for he tells them: “Today Hashem appears to you.”',
          he: 'שבעת ימי המילואים שימש משה בעבודת המשכן. ביום השמיני, באחד בניסן, הוא קורא לאהרן, לבניו ולזקני ישראל. כל העדה מתקרבת אל אוהל מועד ועומדת לפני ה׳, כי אמר להם: ״היום ה׳ נראה אליכם״.',
        },
        citation: { en: 'Vayikra 9:1–5 · Shemos 40:17 · Shabbos 87b', he: 'ויקרא ט׳, א׳–ה׳ · שמות מ׳, י״ז · שבת פ״ז ע״ב' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-44, 13, 21], target: [-86, 3.2, 0], fov: 52 },
          { t: 9, pos: [-83.8, 5.3, 5.9], target: [-94, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'eighth_avodah',
        era: 'mishkan',
        lighting: 'tamid_morning',
        durationSec: 14,
        audioCue: 'shiloh_whisper',
        title: { en: '“Approach the Altar” — Aharon’s First Avodah', he: '״קרב אל המזבח״ — עבודתו הראשונה של אהרן' },
        narration: {
          en: 'Aharon is humble and afraid to approach. Moshe tells him: “Why are you shy? For this you were chosen!” Aharon then goes up to the bronze altar. He brings his own offerings first and then those of the people, while his sons hand him the blood.',
          he: 'אהרן בוש וירא לגשת אל המזבח. אומר לו משה: ״למה אתה בוש? לכך נבחרת!״ אז עולה אהרן אל מזבח הנחושת, מקריב תחילה את קורבנותיו ואחריהם את קורבנות העם, ובניו ממציאים אליו את הדם.',
        },
        citation: { en: 'Vayikra 9:7–21 · Rashi 9:7', he: 'ויקרא ט׳, ז׳–כ״א · רש״י ט׳, ז׳' },
        sourceId: 'mishkan_bronze_altar',
        glide: [
          { t: 0, pos: [-52, 7.8, 22], target: [-70, 2.4, 2.0], fov: 56 },
          { t: 4, pos: [-58, 7.0, 21], target: [-69, 2.4, 4.0], fov: 54 },
          { t: 13, pos: [-49, 6.4, 16], target: [-58.5, 3.0, 4], fov: 48 },
        ],
      },
      {
        id: 'eighth_blessing',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: 'Aharon Raises His Hands and Blesses the People', he: '״וישא אהרן את ידיו אל העם ויברכם״' },
        narration: {
          en: 'When the offerings are complete, Aharon raises his hands toward the people and blesses them. He and Moshe enter Ohel Moed. They come out and bless the people together: “May the Shechinah rest upon the work of your hands.”',
          he: 'בסיום הקורבנות נושא אהרן את ידיו אל העם ומברכם. אחר כך נכנסים משה ואהרן אל אוהל מועד, יוצאים ומברכים יחד את העם: ״יהי רצון שתשרה שכינה במעשה ידיכם״.',
        },
        citation: { en: 'Vayikra 9:22–23 · Rashi 9:23', he: 'ויקרא ט׳, כ״ב–כ״ג · רש״י ט׳, כ״ג' },
        sourceId: 'mishkan_kerashim_coverings',
        glide: [
          { t: 0, pos: [-77, 7.2, 11], target: [-95, 4.0, 0], fov: 50 },
          { t: 11, pos: [-81, 5.8, 6], target: [-95, 3.4, 0], fov: 46 },
        ],
      },
      {
        id: 'eighth_fire',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'celestial_fire',
        title: { en: 'Fire Comes Forth From Before Hashem', he: '״ותצא אש מלפני ה׳״' },
        narration: {
          en: 'Fire comes forth from before Hashem and consumes the offerings on the altar. All the people see it, sing out and fall on their faces. The cloud covers Ohel Moed, and the glory of Hashem fills the Mishkan.',
          he: 'אש יוצאת מלפני ה׳ ואוכלת את הקורבנות שעל המזבח. ״וירא כל העם וירנו ויפלו על פניהם״. הענן מכסה את אוהל מועד, וכבוד ה׳ מלא את המשכן.',
        },
        citation: { en: 'Vayikra 9:23–24 · Shemos 40:34–38', he: 'ויקרא ט׳, כ״ג–כ״ד · שמות מ׳, ל״ד–ל״ח' },
        sourceId: 'mishkan_bronze_altar',
        glide: [
          { t: 0, pos: [-41.5, 8.0, 20], target: [-70, 4.5, 0], fov: 54 },
          { t: 11, pos: [-36, 11.5, 21], target: [-74, 7.0, 0], fov: 54 },
        ],
      },
    ],
  },

  nadav_avihu_silence: {
    id: 'nadav_avihu_silence',
    title: { en: 'Nadav & Avihu and the Silence of Aharon', he: 'נדב ואביהוא ושתיקת אהרן' },
    sourceBadge: { en: 'Vayikra 10:1–11 · Zevachim 115b', he: 'ויקרא י׳, א׳–י״א · זבחים קט״ו ע״ב' },
    scenes: [
      {
        id: 'nadav_pans',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: 'An Incense Offering That Was Not Commanded', he: '״אשר לא ציווה אותם״' },
        narration: {
          en: 'It is still the eighth day, and fire from before Hashem has just consumed the offerings. Nadav and Avihu, the sons of Aharon, each take a fire-pan, put fire and Ketores in it and draw near to Ohel Moed. They bring before Hashem a strange fire that He had not commanded them.',
          he: 'עדיין היום השמיני, ואש מלפני ה׳ אכלה זה עתה את הקורבנות. נדב ואביהוא בני אהרן לוקחים איש מחתתו, נותנים בהן אש וקטורת וקרבים אל אוהל מועד. ״ויקריבו לפני ה׳ אש זרה אשר לא ציווה אותם״.',
        },
        citation: { en: 'Vayikra 9:24–10:1', he: 'ויקרא ט׳, כ״ד–י׳, א׳' },
        sourceId: 'avodah_ketores',
        glide: [
          { t: 0, pos: [-113.7, 8.5, -0.2], target: [-92.7, 3.8, 2], fov: 54 },
          { t: 9, pos: [-104.5, 5.3, 0.8], target: [-92.7, 2.8, 2], fov: 46 },
        ],
      },
      {
        id: 'nadav_fire',
        era: 'mishkan',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'celestial_fire',
        title: { en: '“Through Those Near to Me I Will Be Sanctified”', he: '״בקרוביי אקדש״' },
        narration: {
          en: 'Fire comes forth from before Hashem, and Nadav and Avihu die before Hashem. Moshe turns to Aharon: “This is what Hashem spoke: Through those near to Me I will be sanctified, and before all the people I will be honored.” He tells his brother that the House has been made holy through those closest to Hashem.',
          he: '״ותצא אש מלפני ה׳״, ונדב ואביהוא מתים לפני ה׳. משה פונה אל אהרן: ״הוא אשר דיבר ה׳ לאמור, בקרוביי אקדש ועל פני כל העם אכבד״. כך הוא מנחם את אחיו: הבית נתקדש במיודעיו של המקום.',
        },
        citation: { en: 'Vayikra 10:2–3 · Rashi 10:3 · Vayikra Rabbah 12:2', he: 'ויקרא י׳, ב׳–ג׳ · רש״י י׳, ג׳ · ויקרא רבה י״ב, ב׳' },
        sourceId: 'mishkan_kerashim_coverings',
        glide: [
          { t: 0, pos: [-72, 7.8, 0.6], target: [-91, 3.4, 0], fov: 52 },
          { t: 11, pos: [-75.5, 6.8, -0.4], target: [-92, 3.4, 0], fov: 50 },
        ],
      },
      {
        id: 'nadav_aharon_still',
        era: 'mishkan',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'shiloh_whisper',
        title: { en: 'Vayidom Aharon — “And Aharon Was Silent”', he: '״וידום אהרן״' },
        narration: {
          en: 'Aharon is silent and accepts the judgment of Hashem. The Sages teach that he was rewarded for his silence: Hashem spoke to him alone and gave him the command that Kohanim may not serve after drinking wine. Elazar and Isamar, his remaining sons, stand behind him.',
          he: 'אהרן שותק ומקבל עליו את הדין. ״קיבל שכר על שתיקתו״: הדיבור התייחד עמו, ונאמרה לו לבדו פרשת שתויי יין. מאחוריו עומדים אלעזר ואיתמר, בניו הנותרים.',
        },
        citation: { en: 'Vayikra 10:3, 10:8–11 · Rashi 10:3 · Zevachim 115b', he: 'ויקרא י׳, ג׳, ח׳–י״א · רש״י י׳, ג׳ · זבחים קט״ו ע״ב' },
        sourceId: 'kohen_gadol',
        glide: [
          { t: 0, pos: [-91, 6.6, -14], target: [-84, 2.8, 1], fov: 50 },
          { t: 9, pos: [-94, 5.3, -4.9], target: [-83.8, 2.8, 1], fov: 46 },
        ],
      },
      {
        id: 'nadav_mishael',
        era: 'mishkan',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'ruin_wind',
        title: { en: 'Mishael and Elzafan Carry Their Cousins Out', he: 'מישאל ואלצפן נושאים את אחיהם' },
        narration: {
          en: 'Moshe calls Mishael and Elzafan, the sons of Uziel, the uncle of Aharon. These Levi’im carry Nadav and Avihu out of the camp in their linen tunics, which the fire had not burned. Moshe says: “Your brothers, the whole House of Israel, shall weep for the burning which Hashem has burned.”',
          he: 'משה קורא אל מישאל ואל אלצפן, בני עוזיאל דוד אהרן. הלוויים נושאים את נדב ואביהוא בכותנותיהם אל מחוץ למחנה, והכותנות לא נשרפו. אומר משה: ״ואחיכם כל בית ישראל יבכו את השריפה אשר שרף ה׳״.',
        },
        citation: { en: 'Vayikra 10:4–7 · Rashi 10:5', he: 'ויקרא י׳, ד׳–ז׳ · רש״י י׳, ה׳' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-66, 6.4, -15.8], target: [-62, 2.3, -5], fov: 50 },
          { t: 9, pos: [-50.5, 5.4, -14.8], target: [-45.5, 2.4, -5.5], fov: 50 },
        ],
      },
    ],
  },

  mishkan_nesiim: {
    id: 'mishkan_nesiim',
    title: { en: 'The Twelve Nesi’im & Six Covered Wagons', he: 'קורבנות הנשיאים ועגלות הצב במשכן' },
    sourceBadge: { en: 'Bamidbar 7:1–89', he: 'במדבר ז׳, א׳–פ״ט' },
    scenes: [
      {
        id: 'nesiim_wagons',
        era: 'mishkan',
        lighting: 'tamid_morning',
        durationSec: 13,
        audioCue: 'bikkurim_flute',
        title: { en: 'Six Covered Wagons Arrive at the Mishkan', he: 'שש עגלות צב ושנים עשר בקר' },
        narration: {
          en: 'On that same first of Nissan when the Mishkan is set up, beginning a twelve-day dedication through 12 Nissan, the twelve Nesi’im bring six covered wagons and twelve oxen: one wagon for every two Nesi’im and an ox for each. They had waited too long to give to the building of the Mishkan, so now they hurry to be first.',
          he: 'באותו יום א׳ בניסן שבו הוקם המשכן, לפתיחת שנים עשר ימי החנוכה עד י״ב בניסן, מביאים שנים עשר הנשיאים שש עגלות צב ושנים עשר בקר, עגלה על שני הנשיאים ושור לאחד. במלאכת המשכן התעכבו מלהתנדב, ועתה הם מזדרזים להביא תחילה.',
        },
        citation: { en: 'Bamidbar 7:1–3 · Rashi 7:3', he: 'במדבר ז׳, א׳–ג׳ · רש״י ז׳, ג׳' },
        sourceId: 'mishkan_nesiim_wagons',
        glide: [
          { t: 0, pos: [18, 18, 33], target: [-14, 2, 0], fov: 56 },
          { t: 10, pos: [-6.6, 6.3, -15.5], target: [-19.7, 2.8, -3.7], fov: 46 },
        ],
      },
      {
        id: 'nesiim_leviyim',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'shofar_fanfare',
        title: { en: 'Gershon, Merari and Kehas Receive Their Tasks', he: 'איש כפי עבודתו — גרשון, מררי וקהת' },
        narration: {
          en: 'Moshe gives two wagons to the family of Gershon for the curtains, and four to the family of Merari for the boards, pillars and sockets. The family of Kehas receives none. They carry the Aron and the other holy vessels on their shoulders.',
          he: 'משה נותן שתי עגלות לבני גרשון, הנושאים את היריעות, וארבע לבני מררי, הנושאים את הקרשים, העמודים והאדנים. ״ולבני קהת לא נתן, כי עבודת הקודש עליהם, בכתף ישאו״.',
        },
        citation: { en: 'Bamidbar 7:4–9', he: 'במדבר ז׳, ד׳–ט׳' },
        sourceId: 'mishkan_nesiim_wagons',
        glide: [
          { t: 0, pos: [-8, 9.0, 27], target: [-31, 2.4, 4], fov: 54 },
          { t: 10, pos: [3.6, 8.4, -25.5], target: [-19.6, 2.8, -4.7], fov: 46 },
        ],
      },
      {
        id: 'nesiim_nachshon',
        era: 'mishkan',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'bikkurim_flute',
        title: { en: 'Nachshon ben Aminadav Brings the First Offering', he: 'נחשון בן עמינדב מקריב ביום הראשון' },
        narration: {
          en: 'One Nasi comes each day for twelve days. On the first day Nachshon ben Aminadav of Yehudah brings a silver dish and a silver basin, both full of fine flour mixed with oil, and a golden spoon full of Ketores. Every Nasi after him brings the same gift.',
          he: 'שנים עשר יום בא בכל יום נשיא אחד. ביום הראשון מביא נחשון בן עמינדב למטה יהודה קערת כסף ומזרק כסף, ״שניהם מלאים סולת בלולה בשמן״, וכף זהב ״מלאה קטורת״. כל הנשיאים אחריו מביאים קורבן כמותו.',
        },
        citation: { en: 'Bamidbar 7:11–17', he: 'במדבר ז׳, י״א–י״ז' },
        sourceId: 'mishkan_nesiim_wagons',
        glide: [
          { t: 0, pos: [-37, 7.2, 11], target: [-55, 2.8, 0], fov: 50 },
          { t: 9, pos: [-57.3, 5.3, 10.8], target: [-52.5, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'nesiim_voice',
        era: 'mishkan',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: 'The Voice From Between the Two Cheruvim', he: '״וישמע את הקול מדבר אליו״' },
        narration: {
          en: 'After the offerings of the Nesi’im, the Torah tells how Moshe would come into Ohel Moed, standing outside the Paroches, to speak with Hashem. He would hear the Voice speaking to him from above the Kapores that covers the Aron, from between the two Cheruvim.',
          he: 'אחרי קורבנות הנשיאים מספרת התורה כיצד היה משה בא אל אוהל מועד, עומד מחוץ לפרוכת, לדבר עם ה׳. ״וישמע את הקול מדבר אליו מעל הכפורת אשר על ארון העדות מבין שני הכרובים״.',
        },
        citation: { en: 'Bamidbar 7:89 · Rashi 7:89', he: 'במדבר ז׳, פ״ט · רש״י ז׳, פ״ט' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [-100.2, 3.4, 2.2], target: [-114, 2.9, -0.2], fov: 54 },
          { t: 9, pos: [-101.4, 3.3, 1.7], target: [-117, 3, -0.2], fov: 52 },
        ],
      },
    ],
  },

  eldad_meidad_elders: {
    id: 'eldad_meidad_elders',
    title: { en: 'Eldad, Meidad & the Seventy Elders at Ohel Moed', he: 'אלדד ומידד ושבעים הזקנים באוהל מועד' },
    sourceBadge: { en: 'Bamidbar 11:16–30 · Sanhedrin 17a', he: 'במדבר י״א, ט״ז–ל׳ · סנהדרין י״ז ע״א' },
    // Rashi gives the image of the lamp at Bamidbar 11:17. “V’lo yasafu” (11:25) has two readings, so the English does not translate it.
    scenes: [
      {
        id: 'eldad_seventy_gather',
        era: 'mishkan',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'Seventy Elders Around the Tent', he: '״ויעמד אותם סביבות האוהל״' },
        narration: {
          en: 'Moshe has told Hashem that he cannot carry the whole people alone. Hashem tells him to gather seventy elders who will share the burden with him. Moshe brings them to Ohel Moed and stands them around the Tent.',
          he: 'משה אומר לפני ה׳: ״לא אוכל אנוכי לבדי לשאת את כל העם הזה״. ה׳ מצווה אותו לאסוף שבעים איש מזקני ישראל, ״ונשאו איתך במשא העם״. משה מביא אותם אל אוהל מועד, ״ויעמד אותם סביבות האוהל״.',
        },
        citation: { en: 'Bamidbar 11:14–17, 11:24', he: 'במדבר י״א, י״ד–י״ז, כ״ד' },
        sourceId: 'mishkan_kerashim_coverings',
        glide: [
          { t: 0, pos: [-76, 18, -23], target: [-109, 2.5, -1], fov: 56 },
          { t: 8, pos: [-82.8, 5.3, -1.2], target: [-94.5, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'eldad_cloud_prophecy',
        era: 'mishkan',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'One Lamp Lights Another', he: '״ויאצל מן הרוח אשר עליו״' },
        narration: {
          en: 'Hashem descends in the Cloud and speaks to Moshe. He places some of the spirit that is on Moshe upon the seventy elders, and they prophesy (v’lo yasafu). Rashi compares Moshe to a lamp from which other lamps are lit: its own light is not lessened at all.',
          he: '״וירד ה׳ בענן וידבר אליו, ויאצל מן הרוח אשר עליו וייתן על שבעים איש הזקנים״. כנוח עליהם הרוח הם מתנבאים, ״ולא יספו״. רש״י ממשיל את משה לנר שמדליקים ממנו נרות הרבה, ואורו אינו חסר כלום.',
        },
        citation: { en: 'Bamidbar 11:17, 11:25 · Rashi 11:17', he: 'במדבר י״א, י״ז, כ״ה · רש״י י״א, י״ז' },
        sourceId: 'mishkan_roof_drapery',
        glide: [
          { t: 0, pos: [-76, 17, 22], target: [-110, 6.2, 0], fov: 56 },
          { t: 8, pos: [-84.3, 5.3, 5.9], target: [-94.5, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'eldad_camp_report',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'Two Prophets Inside the Camp', he: '״אלדד ומידד מתנבאים במחנה״' },
        narration: {
          en: 'Eldad and Meidad have stayed in the camp. The Gemara says that they felt unworthy of such greatness. Now they are prophesying there, and a young man runs to tell Moshe. Yehoshua bin Nun, who serves Moshe, says: “My lord Moshe, restrain them!”',
          he: 'אלדד ומידד נשארו במחנה. הגמרא מביאה שאמרו: ״אין אנו ראויים לאותה גדולה״. עתה הם מתנבאים שם, ״וירץ הנער ויגד למשה״. יהושע בן נון, משרת משה, אומר: ״אדוני משה, כלאם״.',
        },
        citation: { en: 'Bamidbar 11:26–28 · Sanhedrin 17a', he: 'במדבר י״א, כ״ו–כ״ח · סנהדרין י״ז ע״א' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-1.6, 4.6, -1.8], target: [2, 2.4, -9.4], fov: 50 },
          { t: 8, pos: [-12.5, 4.6, 8], target: [-21.5, 2.3, -0.5], fov: 48 },
        ],
      },
      {
        id: 'eldad_moshe_humility',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: '“Would That All the People Were Prophets”', he: '״ומי ייתן כל עם ה׳ נביאים״' },
        narration: {
          en: 'Moshe answers Yehoshua: “Are you zealous for my sake? Would that all of Hashem’s people were prophets, that Hashem would place His spirit upon them!” He is glad that others have received prophecy. Then Moshe and the elders return to the camp.',
          he: 'משה משיב ליהושע: ״המקנא אתה לי? ומי ייתן כל עם ה׳ נביאים, כי ייתן ה׳ את רוחו עליהם״. הוא שמח שגם אחרים זכו לנבואה. ״וייאסף משה אל המחנה, הוא וזקני ישראל״.',
        },
        citation: { en: 'Bamidbar 11:29–30', he: 'במדבר י״א, כ״ט–ל׳' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-9, 7.8, -7.5], target: [-29, 2.3, 0], fov: 54 },
          { t: 8, pos: [-6.5, 5.7, 3.6], target: [-20.2, 2.8, -0.9], fov: 46 },
        ],
      },
    ],
  },

  miriam_ohel_moed: {
    id: 'miriam_ohel_moed',
    title: { en: 'Miriam, Aharon & Moshe Summoned to Ohel Moed', he: 'מרים, אהרן ומשה בפתח אוהל מועד' },
    sourceBadge: { en: 'Bamidbar 12:1–15 · Sotah 9b', he: 'במדבר י״ב, א׳–ט״ו · סוטה ט׳ ע״ב' },
    // “Very humble” (anav me’od) is the Torah’s own statement in 12:3, not part of the words spoken from the Cloud in 12:6–8.
    scenes: [
      {
        id: 'miriam_sudden_call',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“Go Out, the Three of You”', he: '״צאו שלושתכם אל אוהל מועד״' },
        narration: {
          en: 'Miriam and Aharon have spoken about Moshe, and Hashem has heard it. The Torah says that Moshe was very humble, more than any person on earth. Suddenly Hashem tells all three of them to go out to Ohel Moed, and they go.',
          he: 'מרים ואהרן דיברו במשה, ״וישמע ה׳״. התורה מעידה: ״והאיש משה עָנָו מאוד מכל האדם אשר על פני האדמה״. ״ויאמר ה׳ פתאום אל משה ואל אהרן ואל מרים: צאו שלושתכם אל אוהל מועד, ויצאו שלושתם״.',
        },
        citation: { en: 'Bamidbar 12:1–4', he: 'במדבר י״ב, א׳–ד׳' },
        sourceId: 'mishkan_kerashim_coverings',
        glide: [
          { t: 0, pos: [-68, 7.6, -12.5], target: [-89, 2.6, 0], fov: 52 },
          { t: 8, pos: [-96.8, 5.3, -7.9], target: [-88, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'miriam_pillar_cloud',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Pillar of Cloud at the Entrance', he: '״פה אל פה אדבר בו״' },
        narration: {
          en: 'Hashem descends in a pillar of cloud at the entrance of the Tent and calls Aharon and Miriam forward. Other prophets see a vision or a dream. “Not so is My servant Moshe,” Hashem says. “In all My house he is trusted. Mouth to mouth I speak with him.”',
          he: '״וירד ה׳ בעמוד ענן ויעמוד פתח האוהל, ויקרא אהרן ומרים ויצאו שניהם״. לשאר הנביאים ה׳ מתוודע במראה ובחלום. ״לא כן עבדי משה, בכל ביתי נאמן הוא. פה אל פה אדבר בו״.',
        },
        citation: { en: 'Bamidbar 12:5–8', he: 'במדבר י״ב, ה׳–ח׳' },
        sourceId: 'mishkan_roof_drapery',
        glide: [
          { t: 0, pos: [-66, 5.6, -3.5], target: [-93.5, 4.6, 0], fov: 54 },
          { t: 8, pos: [-77.5, 4.1, -6], target: [-91, 4.8, 0], fov: 54 },
        ],
      },
      {
        id: 'miriam_keil_na',
        era: 'mishkan',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“Please, Keil, Heal Her Now”', he: '״א־ל נא רפא נא לה״' },
        narration: {
          en: 'The cloud leaves the Tent, and Miriam is stricken with tzaraas. Aharon pleads with Moshe for their sister. Moshe cries out to Hashem in five short words: “Keil na refa na lah”, please heal her now. The Gemara learns from him that a prayer may be very short.',
          he: 'הענן סר מעל האוהל, ומרים מצורעת כשלג. אהרן מתחנן לפני משה על אחותם. ״ויצעק משה אל ה׳ לֵאמֹר: א־ל נא רפא נא לה״, חמש מילים בלבד. הגמרא מביאה את תפילתו כדוגמה לתפילה קצרה.',
        },
        citation: { en: 'Bamidbar 12:9–13 · Berachos 34a', he: 'במדבר י״ב, ט׳–י״ג · ברכות ל״ד ע״א' },
        sourceId: 'mishkan_kerashim_coverings',
        glide: [
          { t: 0, pos: [-73.5, 6.4, -10.5], target: [-88, 2.5, 0], fov: 50 },
          { t: 10, pos: [-77, 5, -8.5], target: [-88, 2.5, 0], fov: 46 },
        ],
      },
      {
        id: 'miriam_seven_days',
        era: 'mishkan',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'All Israel Waits for Miriam', he: '״והעם לא נסע עד היאסף מרים״' },
        narration: {
          en: 'Miriam stays outside the camp for seven days, and the whole people does not travel until she returns. The Mishnah explains why she receives this honor. She once waited by the river to watch over her baby brother Moshe, and now all Israel waits for her.',
          he: '״ותיסגר מרים מחוץ למחנה שבעת ימים, והעם לא נסע עד היאסף מרים״. המשנה מבארת את הכבוד הזה במידה כנגד מידה: מרים המתינה למשה שעה אחת על שפת היאור, ״לפיכך נתעכבו לה ישראל שבעה ימים במדבר״.',
        },
        citation: { en: 'Bamidbar 12:14–15 · Shemos 2:4 · Sotah 9b', he: 'במדבר י״ב, י״ד–ט״ו · שמות ב׳, ד׳ · סוטה ט׳ ע״ב' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-9.2, 13.6, 20], target: [5.5, 3.9, -5.5], fov: 54 },
          { t: 8, pos: [-3.3, 5.4, 2.4], target: [5.5, 2.8, -5.5], fov: 46 },
        ],
      },
    ],
  },

  korach_censers: {
    id: 'korach_censers',
    title: { en: 'Korach’s 250 Censers & Aharon Stopping the Plague', he: 'מחתות קורח ואהרן עוצר את המגפה' },
    sourceBadge: { en: 'Bamidbar 16–17 · Sanhedrin 110a', he: 'במדבר ט״ז–י״ז · סנהדרין ק״י ע״א' },
    scenes: [
      {
        id: 'korach_250_censers',
        era: 'mishkan',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“Each Man His Pan” — 250 Fire-Pans at Ohel Moed', he: '״איש מחתתו״ — מאתיים וחמישים מחתות' },
        narration: {
          en: 'Korach has gathered the people against Moshe and Aharon and disputes the Kehunah. In the morning two hundred and fifty men stand at the entrance of Ohel Moed, each with fire and Ketores in his bronze pan, and Aharon stands with his own. Hashem will show whom He has chosen.',
          he: 'קורח מקהיל את העדה על משה ועל אהרן וחולק על הכהונה. בבוקר עומדים מאתיים וחמישים איש בפתח אוהל מועד, איש מחתתו בידו ועליה אש וקטורת, ואהרן עומד ומחתתו בידו. ״בוקר ויודע ה׳ את אשר לו ואת הקדוש״.',
        },
        citation: { en: 'Bamidbar 16:1–7, 16:16–19', he: 'במדבר ט״ז, א׳–ז׳, ט״ז–י״ט' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-52, 9.5, 22], target: [-80, 2.2, 0], fov: 54 },
          { t: 8, pos: [-69.2, 6.8, 13], target: [-85, 2.8, -1.2], fov: 46 },
        ],
      },
      {
        id: 'korach_bronze_plating',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Fire-Pans Become a Covering for the Altar', he: '״ריקועי פחים ציפוי למזבח״' },
        narration: {
          en: 'Fire from Hashem had consumed the two hundred and fifty men, and their pans had become holy. Hashem commanded that Elazar, the son of Aharon, gather them. They are beaten into thin sheets to cover the bronze Mizbeach, as a sign that only the children of Aharon may offer Ketores before Hashem.',
          he: 'אש יצאה מאת ה׳ ואכלה את מאתיים וחמישים האיש, ומחתותיהם נתקדשו. על פי ציווי ה׳ אוסף אלעזר בן אהרן הכהן את מחתות הנחושת, ומרקעים אותן ציפוי למזבח, ״זיכרון לבני ישראל, למען אשר לא יקרב איש זר״ להקטיר קטורת לפני ה׳.',
        },
        citation: { en: 'Bamidbar 16:35, 17:1–5', he: 'במדבר ט״ז, ל״ה · י״ז, א׳–ה׳' },
        sourceId: 'mishkan_bronze_altar',
        glide: [
          { t: 0, pos: [-42.5, 6.4, 1.5], target: [-56, 2, 0], fov: 50 },
          { t: 8, pos: [-40.3, 5.7, 10.9], target: [-52.5, 2.8, 3.8], fov: 46 },
        ],
      },
      {
        id: 'korach_aharon_runs',
        era: 'mishkan',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Aharon Stands Between the Living and the Dead', he: '״ויעמוד בין המתים ובין החיים״' },
        narration: {
          en: 'The people complain again, and a plague breaks out among them. Moshe tells Aharon to take a fire-pan with fire from the Mizbeach, put Ketores on it and hurry to the people. Aharon runs into the midst of the congregation and stands between the dead and the living, and the plague stops.',
          he: 'העם שב ומלין, והנגף מתחיל בעם. משה אומר לאהרן לקחת את המחתה, לתת עליה אש מעל המזבח, לשים קטורת ולמהר אל העדה. ״וירץ אל תוך הקהל״, ״ויעמוד בין המתים ובין החיים ותיעצר המגפה״.',
        },
        citation: { en: 'Bamidbar 17:6–13 · Shabbos 89a', he: 'במדבר י״ז, ו׳–י״ג · שבת פ״ט ע״א' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-5, 7.5, 8], target: [-22, 2, 0.5], fov: 52 },
          { t: 8, pos: [-4.9, 5.6, 0.1], target: [-18, 2.8, -1.3], fov: 46 },
        ],
      },
      {
        id: 'korach_peace_returns',
        era: 'mishkan',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Aharon Returns to Moshe', he: '״וישב אהרן אל משה״' },
        narration: {
          en: 'The plague has stopped, and Aharon returns to Moshe at the entrance of Ohel Moed. The same Ketores that the people had feared has saved them. The Sages teach: whoever keeps a dispute alive transgresses “he shall not be like Korach and his congregation.”',
          he: 'המגפה נעצרה, ואהרן שב אל משה אל פתח אוהל מועד. אותה קטורת שהעם ירא ממנה היא שהצילה אותו. ומכאן למדו חכמים שאין מחזיקים במחלוקת: ״ולא יהיה כקורח וכעדתו״.',
        },
        citation: { en: 'Bamidbar 17:5, 17:15 · Sanhedrin 110a · Rashi 17:13', he: 'במדבר י״ז, ה׳, ט״ו · סנהדרין ק״י ע״א · רש״י י״ז, י״ג' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-74, 6.2, -10], target: [-89.5, 2.8, 0], fov: 50 },
          { t: 10, pos: [-78.5, 5.2, -7.5], target: [-89.5, 2.8, 0], fov: 48 },
        ],
      },
    ],
  },

  mateh_aharon: {
    id: 'mateh_aharon',
    title: { en: 'Aharon’s Blossoming Almond Staff', he: 'מטה אהרן הפורח' },
    sourceBadge: { en: 'Bamidbar 17:16–26 · Yoma 52b', he: 'במדבר י״ז, ט״ז–כ״ו · יומא נ״ב ע״ב' },
    // Inside the Devir the camera keeps west of the Paroches (x <= -120.3) and inside the boards (|z| <= 4).
    scenes: [
      {
        id: 'mateh_twelve_staves',
        era: 'mishkan',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Twelve Staves Before the Aron', he: 'שנים עשר מטות לפני העדות' },
        narration: {
          en: 'Hashem tells Moshe to take a staff from the prince of each tribe and to write each name on it, with the name of Aharon on the staff of Levi. Moshe lays them before Hashem in the Ohel HaEidus. He places the staff of Aharon in the middle, so that no one can say it blossomed because it lay nearer.',
          he: 'ה׳ מצווה את משה לקחת מטה מכל נשיא ולכתוב עליו את שמו, ואת שם אהרן על מטה לוי. משה מניח את המטות לפני ה׳ באוהל העדות, ״ומטה אהרן בתוך מטותם״. הוא הניחו באמצע, שלא יאמרו: מפני שהניחו בצד השכינה פרח.',
        },
        citation: { en: 'Bamidbar 17:16–22 · Rashi 17:21', he: 'במדבר י״ז, ט״ז–כ״ב · רש״י י״ז, כ״א' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [-120.6, 4.8, -4], target: [-121.6, 1.5, 0.5], fov: 66 },
          { t: 8, pos: [-120.6, 4.3, -3.7], target: [-121.5, 1.6, 0.2], fov: 62 },
        ],
      },
      {
        id: 'mateh_blossoms',
        era: 'mishkan',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Blossoms, Buds and Ripe Almonds', he: '״ויוצא פרח ויצץ ציץ ויגמול שקדים״' },
        narration: {
          en: 'The next day Moshe comes into the Ohel HaEidus, and the staff of Aharon has blossomed. It has brought out flowers, formed buds and borne ripe almonds in a single night. Rashi explains why almonds: the almond tree blossoms before all other fruit trees, and Hashem is swift to answer one who disputes the Kehunah.',
          he: '״ויהי ממחרת ויבוא משה אל אוהל העדות, והנה פרח מטה אהרן לבית לוי״. בלילה אחד הוציא המטה פרח, ציץ ושקדים. רש״י מפרש: השקד ממהר להפריח מכל הפירות, ואף המעורר על הכהונה פורענותו ממהרת לבוא.',
        },
        citation: { en: 'Bamidbar 17:23 · Rashi 17:23', he: 'במדבר י״ז, כ״ג · רש״י י״ז, כ״ג' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [-120.6, 4.8, 4], target: [-121.6, 1.5, -0.5], fov: 66 },
          { t: 8, pos: [-120.6, 4, 3.6], target: [-121.5, 1.4, -0.2], fov: 60 },
        ],
      },
      {
        id: 'mateh_princes_behold',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'Each Prince Takes Back His Own Staff', he: '״ויראו ויקחו איש מטהו״' },
        narration: {
          en: 'Moshe brings all the staves out from before Hashem to the people of Israel. Everyone sees that eleven tribes have bare wood and that the staff of Aharon is covered with blossoms and almonds. Each prince looks for his own staff and takes it back.',
          he: '״ויוצא משה את כל המטות מלפני ה׳ אל כל בני ישראל״. הכול רואים: מטות הנשיאים עץ יבש, ומטה אהרן מלא פרחים ושקדים. כל נשיא מכיר את מטהו ונוטלו: ״ויראו ויקחו איש מטהו״.',
        },
        citation: { en: 'Bamidbar 17:24', he: 'במדבר י״ז, כ״ד' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-20, 7.2, -16], target: [-32, 2.3, 0], fov: 54 },
          { t: 8, pos: [-8.6, 10.5, -6.1], target: [-24.4, 2.8, -1], fov: 46 },
        ],
      },
      {
        id: 'mateh_eternal_keepsake',
        era: 'mishkan',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Kept as a Sign Before the Aron', he: '״למשמרת לאות״' },
        narration: {
          en: 'Hashem tells Moshe to return the staff of Aharon to its place before the Aron (HaEidus), to be kept as a sign. The Gemara lists what stood with the Aron: the jar of manna, the flask of Shemen HaMishchah, and the staff of Aharon with its almonds and blossoms. All of them were later hidden together with the Aron.',
          he: 'ה׳ מצווה: ״השב את מטה אהרן לפני העדות למשמרת לאות״. הגמרא מונה את שהיה עם הארון: צנצנת המן, צלוחית שמן המשחה ומקלו של אהרן, שקדיו ופרחיו. משנגנז הארון, נגנזו כולם עמו.',
        },
        citation: { en: 'Bamidbar 17:25–26 · Yoma 52b', he: 'במדבר י״ז, כ״ה–כ״ו · יומא נ״ב ע״ב' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [-120.6, 3.8, -1.8], target: [-121.6, 1, 2.4], fov: 58 },
          { t: 8, pos: [-120.6, 3, -0.8], target: [-121.4, 1.3, 1.8], fov: 54 },
        ],
      },
    ],
  },

  tzelofchad_daughters: {
    id: 'tzelofchad_daughters',
    title: { en: 'The Daughters of Tzelofchad at Ohel Moed', he: 'בנות צלפחד בפתח אוהל מועד' },
    sourceBadge: { en: 'Bamidbar 27:1–11 · Bava Basra 119a–b', he: 'במדבר כ״ז, א׳–י״א · בבא בתרא קי״ט ע״א–ע״ב' },
    // Fortieth year: Aharon has passed away and Elazar is Kohen Gadol. The second sister is Noa (נעה), not Noach.
    scenes: [
      {
        id: 'tzelofchad_five_sisters',
        era: 'mishkan',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'Five Sisters Come Forward', he: '״ותקרבנה בנות צלפחד״' },
        narration: {
          en: 'It is the fortieth year in the wilderness, and the Land is soon to be divided. Machlah, Noa, Choglah, Milkah and Tirtzah, the daughters of Tzelofchad, come forward. They stand before Moshe, Elazar HaKohen, the Nesi’im and the whole congregation.',
          he: 'שנת הארבעים במדבר, והארץ עומדת להתחלק. ״ותקרבנה בנות צלפחד״: מחלה, נעה, חוגלה, מלכה ותרצה. הן עומדות ״לפני משה ולפני אלעזר הכהן ולפני הנשיאים וכל העדה, פתח אוהל מועד״.',
        },
        citation: { en: 'Bamidbar 27:1–2', he: 'במדבר כ״ז, א׳–ב׳' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-19.5, 4.8, 11], target: [-19.5, 2.2, 0], fov: 50 },
          { t: 8, pos: [-21, 4.2, 8.6], target: [-18, 2.2, 0], fov: 50 },
        ],
      },
      {
        id: 'tzelofchad_plea',
        era: 'mishkan',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“Give Us a Portion”', he: '״תנה לנו אחוזה״' },
        narration: {
          en: 'The sisters say: “Why should our father’s name be lost to his family because he had no son? Give us a portion among our father’s brothers.” The Gemara calls them wise, learned and righteous. Rashi adds that they loved the Land of Israel, as their ancestor Yosef did.',
          he: 'הן אומרות: ״למה ייגרע שם אבינו מתוך משפחתו כי אין לו בן? תנה לנו אחוזה בתוך אחי אבינו״. אומרת הגמרא: ״חכמניות הן, דרשניות הן, צדקניות הן״. ורש״י מוסיף שחיבבו את הארץ, כיוסף אביהם.',
        },
        citation: { en: 'Bamidbar 27:3–4 · Bava Basra 119b · Rashi 27:1', he: 'במדבר כ״ז, ג׳–ד׳ · בבא בתרא קי״ט ע״ב · רש״י כ״ז, א׳' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-8, 10.5, -17], target: [-22, 2.6, -0.8], fov: 50 },
          { t: 8, pos: [-13.8, 7.2, -12], target: [-21.9, 2.8, -0.8], fov: 46 },
        ],
      },
      {
        id: 'tzelofchad_before_hashem',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'celestial_fire',
        title: { en: '“The Daughters of Tzelofchad Speak Justly”', he: '״כן בנות צלפחד דוברות״' },
        narration: {
          en: 'Moshe does not decide the case himself. He brings it before Hashem at Ohel Moed. Hashem answers: “The daughters of Tzelofchad speak justly. Give them a portion among their father’s brothers, and transfer their father’s inheritance to them.”',
          he: 'משה אינו פוסק מעצמו: ״ויקרב משה את משפטן לפני ה׳״. וה׳ משיב: ״כן בנות צלפחד דוברות, נתון תיתן להם אחוזת נחלה בתוך אחי אביהם, והעברת את נחלת אביהן להן״.',
        },
        citation: { en: 'Bamidbar 27:5–7', he: 'במדבר כ״ז, ה׳–ז׳' },
        sourceId: 'mishkan_kerashim_coverings',
        glide: [
          { t: 0, pos: [-110.7, 9, -4.1], target: [-94.3, 3.8, 0], fov: 54 },
          { t: 8, pos: [-105.5, 5.3, 3.6], target: [-94.3, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'tzelofchad_eternal_law',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'A Law Written Through Their Merit', he: '״לחוקת משפט״' },
        narration: {
          en: 'Moshe teaches the people the law of inheritance: when a man leaves no son, his daughter inherits. The Gemara says that this passage should have been written through Moshe. The daughters of Tzelofchad merited that it was written through them.',
          he: 'משה מלמד את ישראל את פרשת נחלות: ״איש כי ימות ובן אין לו, והעברתם את נחלתו לבתו״. אומרת הגמרא: ראויה הייתה פרשת נחלות להיכתב על ידי משה, ״אלא שזכו בנות צלפחד ונכתבה על ידן״.',
        },
        citation: { en: 'Bamidbar 27:8–11 · Bava Basra 119a', he: 'במדבר כ״ז, ח׳–י״א · בבא בתרא קי״ט ע״א' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-9.5, 9.6, -16.5], target: [-22, 2.6, -0.8], fov: 50 },
          { t: 8, pos: [-15, 6.6, -10.1], target: [-21.7, 2.8, -0.8], fov: 46 },
        ],
      },
    ],
  },

  yehoshua_shiloh_lots: {
    id: 'yehoshua_shiloh_lots',
    title: { en: 'Yehoshua & Elazar Dividing Eretz Yisrael at Shiloh', he: 'יהושע ואלעזר מחלקים את הארץ בגורל בשילה' },
    sourceBadge: { en: 'Yehoshua 18:1–10 · Bava Basra 122a', he: 'יהושע י״ח, א׳–י׳ · בבא בתרא קכ״ב ע״א' },
    // Yehoshua 18:10 names Yehoshua as casting the lots. In Bava Basra 122a Elazar draws from the two urns and Yehoshua stands before him. The text keeps both.
    scenes: [
      {
        id: 'yehoshua_erects_shiloh',
        era: 'shiloh',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'Ohel Moed Stands at Shiloh', he: '״וישכינו שם את אוהל מועד״' },
        narration: {
          en: 'All Israel assembles at Shiloh and sets up Ohel Moed there. Seven tribes have not yet received their portions. Yehoshua asks them how long they will delay, and tells them to choose three men from each tribe to walk through the Land and write it down.',
          he: '״וייקהלו כל עדת בני ישראל שילה, וישכינו שם את אוהל מועד״. שבעה שבטים עוד לא קיבלו את נחלתם. יהושע שואל: ״עד אנה אתם מתרפים לבוא לרשת את הארץ״, ומצווה לבחור שלושה אנשים לשבט, שיתהלכו בארץ ויכתבו אותה.',
        },
        citation: { en: 'Yehoshua 18:1–6', he: 'יהושע י״ח, א׳–ו׳' },
        sourceId: 'shiloh_stone_walls_curtains',
        glide: [
          { t: 0, pos: [-46, 11, -17], target: [-68, 2.6, 0], fov: 54 },
          { t: 8, pos: [-63.8, 5.3, -5.9], target: [-74, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'yehoshua_survey_scrolls',
        era: 'shiloh',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'The Land Written in a Scroll', he: '״ויכתבוה לערים לשבעה חלקים על ספר״' },
        narration: {
          en: 'The men walk through the Land and write down its cities in a scroll, divided into seven portions. With three men from each of the seven tribes, there are twenty-one of them. They return to Yehoshua at the camp in Shiloh and lay the scroll before him.',
          he: '״וילכו האנשים ויעברו בארץ, ויכתבוה לערים לשבעה חלקים על ספר״. שלושה אנשים לכל אחד משבעת השבטים, עשרים ואחד בסך הכול. ״ויבואו אל יהושע אל המחנה שילה״, והספר בידם.',
        },
        citation: { en: 'Yehoshua 18:4, 18:8–9', he: 'יהושע י״ח, ד׳, ח׳–ט׳' },
        sourceId: 'shiloh_kodashim_kalim',
        glide: [
          { t: 0, pos: [-61, 6.6, -10], target: [-72, 2.4, 0], fov: 50 },
          { t: 10, pos: [-62.5, 5.8, -9.2], target: [-72, 2.4, 0], fov: 50 },
        ],
      },
      {
        id: 'yehoshua_urim_lots',
        era: 'shiloh',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Lots and the Urim VeTumim', he: '״וישלך להם יהושע גורל בשילה״' },
        narration: {
          en: 'Yehoshua casts lots for the tribes before Hashem. The Gemara describes how the Land was divided: Elazar wears the Urim VeTumim, and two urns stand before him, one for the tribes and one for the borders. He announces each tribe and its portion by ruach hakodesh, and then the same lots come up in his hand.',
          he: '״וישלך להם יהושע גורל בשילה לפני ה׳״. הגמרא מתארת את חלוקת הארץ: אלעזר מלובש אורים ותומים, ולפניו קלפי של שבטים וקלפי של תחומים. הוא מכוון ברוח הקודש ואומר איזה שבט עולה ואיזה תחום עולה עמו, ואחר כך אותם הגורלות עולים בידו.',
        },
        citation: { en: 'Yehoshua 18:10 · Bava Basra 122a', he: 'יהושע י״ח, י׳ · בבא בתרא קכ״ב ע״א' },
        sourceId: 'choshen_mishpat',
        glide: [
          { t: 0, pos: [-64, 7.6, -12.5], target: [-83, 2.5, -3.2], fov: 54 },
          { t: 8, pos: [-72.3, 5.4, 3], target: [-81.1, 2.8, -4.9], fov: 46 },
        ],
      },
      {
        id: 'yehoshua_tribes_inherit',
        era: 'shiloh',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'Seven Tribes Receive Their Portions', he: '״ויכלו מחלק את הארץ״' },
        narration: {
          en: 'Binyamin, Shimon, Zevulun, Yissachar, Asher, Naftali and Dan receive their portions. Elazar HaKohen, Yehoshua and the heads of the tribes complete the division by lot at Shiloh, before Hashem, at the entrance of Ohel Moed.',
          he: 'בנימין, שמעון, זבולון, יששכר, אשר, נפתלי ודן מקבלים את נחלותיהם. אלעזר הכהן, יהושע וראשי האבות משלימים את החלוקה ״בגורל בשילה לפני ה׳, פתח אוהל מועד, ויכלו מחלק את הארץ״.',
        },
        citation: { en: 'Yehoshua 18:10–11, 19:1–51', he: 'יהושע י״ח, י׳–י״א · י״ט, א׳–נ״א' },
        sourceId: 'shiloh_kodashim_kalim',
        glide: [
          { t: 0, pos: [-62, 5.8, -10], target: [-72, 2.5, 0], fov: 48 },
          { t: 8, pos: [-66.7, 5.3, -7.9], target: [-75.5, 2.8, 0], fov: 46 },
        ],
      },
    ],
  },

  shmuel_shiloh_call: {
    id: 'shmuel_shiloh_call',
    title: { en: 'Shmuel Hears the Call of Hashem at Shiloh', he: 'שמואל הנער שומע את קריאת ה׳ בשילה' },
    sourceBadge: { en: 'Shmuel I 3:1–21 · Kiddushin 78b', he: 'שמואל א׳ ג׳, א׳–כ״א · קידושין ע״ח ע״ב' },
    // Shmuel lies in the court of the Levi’im, never inside the Kodesh (Kiddushin 78b; Radak on Shmuel I 3:3).
    scenes: [
      {
        id: 'shmuel_lamp',
        era: 'shiloh',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'shiloh_whisper',
        title: { en: 'Before the Lamp of G-d Goes Out', he: '״ונר אלוקים טרם יכבה״' },
        narration: {
          en: 'Night lies over Shiloh, and the word of Hashem is rare in those days. The lamps of the Menorah still burn in the Heichal, where the Aron stands. Young Shmuel lies in his own place outside, in the court of the Levi’im, for one does not sit or lie down in the Heichal.',
          he: 'לילה בשילה, ״ודבר ה׳ היה יקר בימים ההם״. נרות המנורה עוד דולקים בהיכל, אשר שם ארון ה׳. שמואל הנער שוכב במקומו שבחוץ, בעזרת הלוויים, שהרי אין יושבים ואין שוכבים בהיכל.',
        },
        citation: { en: 'Shmuel I 3:1–3 · Kiddushin 78b · Radak 3:3', he: 'שמואל א׳ ג׳, א׳–ג׳ · קידושין ע״ח ע״ב · רד״ק ג׳, ג׳' },
        sourceId: 'menorah',
        glide: [
          { t: 0, pos: [-78.5, 6.2, -2.6], target: [-94.5, 2.8, -5.4], fov: 54 },
          { t: 9, pos: [-88, 5.4, -10.2], target: [-95.9, -0.1, -11], fov: 46 },
        ],
      },
      {
        id: 'shmuel_three_calls',
        era: 'shiloh',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: '“Here I Am, for You Called Me”', he: '״הנני כי קראת לי״' },
        narration: {
          en: 'Hashem calls to Shmuel. He thinks that it is Eli, runs to him and says: “Here I am, for you called me.” Eli answers: “I did not call. Lie down again.” This happens three times, and then Eli understands that Hashem is calling the boy.',
          he: 'ה׳ קורא אל שמואל, והוא סבור שעלי קורא לו. הוא רץ אליו ואומר: ״הנני כי קראת לי״. עלי משיב: ״לא קראתי, שוב שכב״. כך אירע שלוש פעמים, ״ויבן עלי כי ה׳ קורא לנער״.',
        },
        citation: { en: 'Shmuel I 3:4–8', he: 'שמואל א׳ ג׳, ד׳–ח׳' },
        sourceId: 'shiloh_doorpost_eli',
        glide: [
          { t: 0, pos: [-80.5, 5.4, 0.8], target: [-95, 2.8, 3.8], fov: 48 },
          { t: 11, pos: [-83.8, 4.4, 0.9], target: [-94.8, 2.2, 3.9], fov: 50 },
        ],
      },
      {
        id: 'shmuel_hineni',
        era: 'shiloh',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: '“Speak, Hashem, for Your Servant Listens”', he: '״דבר ה׳ כי שומע עבדך״' },
        narration: {
          en: 'Eli teaches Shmuel to answer: “Speak, Hashem, for Your servant listens.” The call comes again, “Shmuel, Shmuel!” — repeated in endearment, as Rashi notes — and he answers: “Speak, for Your servant listens.” He receives a hard prophecy about the house of Eli. In the morning he tells Eli everything, and Eli says: “He is Hashem; let Him do what is good in His eyes.”',
          he: 'עלי מלמד את שמואל להשיב: ״דבר ה׳ כי שומע עבדך״. שוב באה הקריאה: ״שמואל, שמואל״, לשון חיבה כדברי רש״י, והוא עונה: ״דבר כי שומע עבדך״. נאמרת לו נבואה קשה על בית עלי. בבוקר הוא מגיד לעלי את כל הדברים, ועלי אומר: ״ה׳ הוא, הטוב בעיניו יעשה״.',
        },
        citation: { en: 'Shmuel I 3:9–18 · Rashi 3:10', he: 'שמואל א׳ ג׳, ט׳–י״ח · רש״י ג׳, י׳' },
        sourceId: 'shiloh_stone_walls_curtains',
        glide: [
          { t: 0, pos: [-80.5, 6.0, -14.5], target: [-94, 3.2, -9], fov: 50 },
          { t: 9, pos: [-86.5, 4.4, -15], target: [-94.3, 2.3, -10.8], fov: 44 },
        ],
      },
      {
        id: 'shmuel_prophet',
        era: 'shiloh',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: 'From Dan to Be’er Sheva', he: '״מדן ועד באר שבע״' },
        narration: {
          en: 'Shmuel grows, Hashem is with him, and not one of his words goes unfulfilled. All Israel, from Dan to Be’er Sheva, knows that he is a faithful prophet of Hashem. Hashem appears again at Shiloh, and the word of Shmuel comes to all Israel.',
          he: '״ויגדל שמואל, וה׳ היה עמו, ולא הפיל מכל דבריו ארצה״. כל ישראל, ״מדן ועד באר שבע״, יודעים כי נאמן שמואל לנביא לה׳. ה׳ מוסיף להיראות בשילה, ודבר שמואל מגיע לכל ישראל.',
        },
        citation: { en: 'Shmuel I 3:19–4:1', he: 'שמואל א׳ ג׳, י״ט–ד׳, א׳' },
        sourceId: 'shiloh_kodashim_kalim',
        glide: [
          { t: 0, pos: [-34, 11.5, -17], target: [-47, 2.4, 0], fov: 54 },
          { t: 9, pos: [-43.3, 5.3, -5.9], target: [-53.5, 2.8, 0], fov: 46 },
        ],
      },
    ],
  },

  shiloh_aron_capture: {
    id: 'shiloh_aron_capture',
    title: { en: 'Capture of the Aron & Eli’s Fall at Shiloh', he: 'שביית ארון הברית ונפילת עלי בשילה' },
    sourceBadge: { en: 'Shmuel I 4:1–18 · Zevachim 118b', he: 'שמואל א׳ ד׳, א׳–י״ח · זבחים קי״ח ע״ב' },
    // Eli’s permanent inner-doorpost seat stands at [-95.25, 0, 5.15]; for Shmuel I 4:13, 4:18 his seat is placed outside the east gate at [-36.5, 0, 5.5].
    scenes: [
      {
        id: 'shiloh_aron_taken',
        era: 'shiloh',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: 'The Aron Is Taken From Shiloh', he: '״נקחה אלינו משילה את ארון ברית ה׳״' },
        narration: {
          en: 'After a defeat at Even HaEzer, the elders of Israel say: “Let us take the Aron of the covenant of Hashem from Shiloh, that it may come among us and save us.” The covered Aron is carried out on its poles through the courtyard. Chofni and Pinchas, the sons of Eli, go with it.',
          he: 'אחרי המפלה באבן העזר אומרים זקני ישראל: ״נקחה אלינו משילה את ארון ברית ה׳, ויבוא בקרבנו ויושיענו״. הארון המכוסה נישא בבדיו דרך החצר, ועימו שני בני עלי, חפני ופינחס.',
        },
        citation: { en: 'Shmuel I 4:1–4', he: 'שמואל א׳ ד׳, א׳–ד׳' },
        sourceId: 'shiloh_stone_walls_curtains',
        glide: [
          { t: 0, pos: [-62, 8.5, -13], target: [-80, 2.6, 0], fov: 52 },
          { t: 10, pos: [-66, 6, -10.5], target: [-74, 2.6, 0], fov: 50 },
        ],
      },
      {
        id: 'shiloh_eli_waits',
        era: 'shiloh',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'Eli Waits Beside the Road', he: '״כי היה ליבו חרד על ארון האלוקים״' },
        narration: {
          en: 'Eli HaKohen is ninety-eight years old and can no longer see. He sits on his chair beside the road outside the gate, waiting for news from the battle, “for his heart trembled for the Aron of Hashem.”',
          he: 'עלי הכהן ״בן תשעים ושמונה שנה, ועיניו קמה ולא יכול לראות״. הוא יושב על הכיסא יד הדרך בשער ומצפה לשמועה מן המערכה, ״כי היה ליבו חרד על ארון האלוקים״.',
        },
        citation: { en: 'Shmuel I 4:13, 4:15', he: 'שמואל א׳ ד׳, י״ג, ט״ו' },
        sourceId: 'shiloh_doorpost_eli',
        glide: [
          { t: 0, pos: [-25, 5.4, 1.0], target: [-36.5, 2.5, 5.5], fov: 50 },
          { t: 8, pos: [-29.5, 4.2, 3], target: [-35.2, 2.9, 5], fov: 46 },
        ],
      },
      {
        id: 'shiloh_runner_news',
        era: 'shiloh',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: 'The Runner From the Battle', he: '״וירץ איש בנימין מהמערכה״' },
        narration: {
          en: 'A man of Binyamin runs from the battle and reaches Shiloh that same day, his clothes torn and earth on his head. He tells Eli that Israel has fled, that Chofni and Pinchas have died and that the Aron has been taken. At the mention of the Aron, Eli falls from his chair and passes away. He had judged Israel for forty years.',
          he: 'איש בנימין רץ מן המערכה ומגיע לשילה ביום ההוא, ״ומדיו קרועים ואדמה על ראשו״. הוא מספר לעלי שנס ישראל, שמתו חפני ופינחס ושנלקח הארון. כשהוא מזכיר את הארון נופל עלי מעל הכיסא ונפטר, ״והוא שפט את ישראל ארבעים שנה״.',
        },
        citation: { en: 'Shmuel I 4:12–18', he: 'שמואל א׳ ד׳, י״ב–י״ח' },
        sourceId: 'shiloh_doorpost_eli',
        glide: [
          { t: 0, pos: [-22, 5.6, -0.5], target: [-33, 2.5, 5.5], fov: 52 },
          { t: 8, pos: [-23.7, 5.7, -4.6], target: [-35, 2.7, 5.5], fov: 46 },
        ],
      },
      {
        id: 'shiloh_quiet_stone',
        era: 'shiloh',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: 'Shiloh Falls Silent', he: '״לכו נא אל מקומי אשר בשילו״' },
        narration: {
          en: 'The Mishkan stood at Shiloh for 369 years, with walls of stone and the woven Yerios above. After Eli’s death Shiloh was destroyed, and the Mishkan moved to Nov. Yirmeyahu later sends the people to look at Shiloh and learn: a holy place does not protect those who will not mend their ways. “Mend your ways and your deeds.”',
          he: 'שלוש מאות שישים ותשע שנים עמד המשכן בשילה, אבנים מלמטה ויריעות מלמעלה. אחרי מות עלי חרבה שילה, והמשכן עבר לנוב. ברבות הימים אומר ירמיהו לעם ללכת אל שילה וללמוד: אין המקום הקדוש מגן על מי שאינו שב. ״היטיבו דרכיכם ומעלליכם״.',
        },
        citation: { en: 'Zevachim 118b · Yirmeyahu 7:3–14', he: 'זבחים קי״ח ע״ב · ירמיהו ז׳, ג׳–י״ד' },
        sourceId: 'shiloh_stone_walls_curtains',
        glide: [
          { t: 0, pos: [-21, 6.2, -5.5], target: [-36.5, 2.5, 5.0], fov: 52 },
          { t: 10, pos: [-10, 12.0, -14], target: [-50, 3.8, 2.0], fov: 56 },
        ],
      },
    ],
  },

  david_nov_lechem: {
    id: 'david_nov_lechem',
    title: { en: 'David & Achimelech’s Lechem HaPanim at Nov', he: 'דוד ואחימלך — לחם הפנים בנוב עיר הכהנים' },
    sourceBadge: { en: 'Shmuel I 21:2–11 · Menachos 95b–96a', he: 'שמואל א׳ כ״א, ב׳–י״א · מנחות צ״ה ע״ב–צ״ו ע״א' },
    // Nov was a portable tent sanctuary in the hills of Binyamin (Zevachim 118b); staged in the Givon portable Ohel Moed model (no Sinai camps/wagons, no Aron, no cloud; Givon ambient staff hidden).
    scenes: [
      {
        id: 'nov_david_arrives',
        era: 'givon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'David Comes to Nov Alone', he: '״מדוע אתה לבדך״' },
        narration: {
          en: 'After Shiloh, the Mishkan stood as a tent sanctuary at Nov, the city of Kohanim. David is fleeing from King Shaul and arrives alone and hungry. Achimelech HaKohen comes trembling out to meet him: “Why are you alone?”',
          he: 'אחרי שילה עמד המשכן כמשכן אוהל בנוב, עיר הכהנים. דוד בורח מפני שאול ומגיע לבדו, רעב ועייף. ״ויחרד אחימלך לקראת דוד, ויאמר לו: מדוע אתה לבדך ואיש אין איתך״.',
        },
        citation: { en: 'Shmuel I 21:2–3, 22:19 · Zevachim 118b', he: 'שמואל א׳ כ״א, ב׳–ג׳; כ״ב, י״ט · זבחים קי״ח ע״ב' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-23, 6.2, -9.5], target: [-34.5, 2.4, 0], fov: 50 },
          { t: 8, pos: [-11.1, 5.3, -7.9], target: [-19.9, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'nov_warm_loaves',
        era: 'givon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Bread Still Warm After a Week', he: '״לשום לחם חום ביום הילקחו״' },
        narration: {
          en: 'Every Shabbos the twelve loaves of the Lechem HaPanim are taken from the golden Shulchan, and fresh loaves take their place at once. By a miracle, the old loaves are still as warm as on the day they were set out. They are holy, and only Kohanim eat them.',
          he: 'בכל שבת מסלקים את שנים עשר לחמי הפנים מן השולחן הטהור, ומיד נותנים לחם חדש במקומם. נס היה בלחם הפנים: ״סילוקו כסידורו״, והוא עודנו חם כביום שנערך. לחם קודש הוא, ורק הכהנים אוכלים אותו.',
        },
        citation: { en: 'Shmuel I 21:7 · Vayikra 24:5–9 · Menachos 95b–96b · Yoma 21a', he: 'שמואל א׳ כ״א, ז׳ · ויקרא כ״ד, ה׳–ט׳ · מנחות צ״ה ע״ב–צ״ו ע״ב · יומא כ״א ע״א' },
        sourceId: 'avodah_shulchan',
        glide: [
          { t: 0, pos: [-99.4, 4.6, 1.8], target: [-103.6, 2.2, -2.6], fov: 56 },
          { t: 10, pos: [-105.6, 4.0, 1.4], target: [-103.0, 1.8, -3.0], fov: 52 },
        ],
      },
      {
        id: 'nov_pikuach_nefesh',
        era: 'givon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Five Loaves to Save a Life', he: '״חמישה לחם תנה בידי״' },
        narration: {
          en: 'David asks for five loaves, but there is no bread except the Lechem HaPanim. The Gemara explains that David’s life was in danger from hunger. Pikuach nefesh, saving a life, overrides the prohibition, so Achimelech gives him the holy bread.',
          he: 'דוד מבקש: ״חמישה לחם תנה בידי או הנמצא״, אך אין שם לחם אלא לחם הפנים. הגמרא מבארת שדוד היה מסוכן מרעב. פיקוח נפש דוחה את האיסור, ״וייתן לו הכהן קודש״.',
        },
        citation: { en: 'Shmuel I 21:4–7 · Menachos 95b–96a · Yoma 83a', he: 'שמואל א׳ כ״א, ד׳–ז׳ · מנחות צ״ה ע״ב–צ״ו ע״א · יומא פ״ג ע״א' },
        sourceId: 'lechem_hapanim',
        glide: [
          { t: 0, pos: [-4.5, 8.4, -14], target: [-21, 2.6, 0], fov: 50 },
          { t: 8, pos: [-11.6, 5.3, -7.9], target: [-20.4, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'nov_sword_ephod',
        era: 'givon',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: '“There Is None Like It; Give It to Me”', he: '״אין כמוה, תננה לי״' },
        narration: {
          en: 'David asks whether there is a spear or a sword at hand. Achimelech answers that the sword of Goliath, whom David struck down in the Valley of Elah, is there, wrapped in a cloth behind the Ephod. David says: “There is none like it; give it to me.” He takes it and continues his flight that same day.',
          he: 'דוד שואל אם יש שם חנית או חרב. אחימלך משיב: ״חרב גוליית הפלשתי אשר הכית בעמק האלה, הנה היא לוטה בשמלה אחרי האפוד״. אומר דוד: ״אין כמוה, תננה לי״. הוא נוטל אותה וממשיך בבריחתו ביום ההוא.',
        },
        citation: { en: 'Shmuel I 21:9–11', he: 'שמואל א׳ כ״א, ט׳–י״א' },
        sourceId: 'ephod',
        glide: [
          { t: 0, pos: [-9.5, 5.4, -6.2], target: [-20.6, 2.4, 1.8], fov: 48 },
          { t: 10, pos: [-13.2, 4.4, -4.4], target: [-20.6, 2.4, 1.8], fov: 44 },
        ],
      },
    ],
  },

  shlomo_givon_dream: {
    id: 'shlomo_givon_dream',
    title: { en: 'Shlomo’s Dream of Wisdom at Givon', he: 'חלום שלמה המלך בגבעון — לב שומע' },
    sourceBadge: { en: 'Melachim I 3:4–15 · Divrei HaYamim II 1:3–13', he: 'מלכים א׳ ג׳, ד׳–ט״ו · דברי הימים ב׳ א׳, ג׳–י״ג' },
    // Scenes 1–3 take place at Givon; Scene 4 moves to Jerusalem before the Aron (Divrei HaYamim II 1:4).
    scenes: [
      {
        id: 'givon_thousand_olos',
        era: 'givon',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'A Thousand Olos at the Great Bamah', he: '״אלף עולות יעלה שלמה״' },
        narration: {
          en: 'Young King Shlomo goes up to the great Bamah at Givon, in the hills near Jerusalem. Moshe’s Ohel Moed and Betzalel’s bronze Altar stand there. Shlomo brings a thousand Olos upon the Altar.',
          he: 'שלמה המלך הצעיר עולה לגבעון, ״כי היא הבמה הגדולה״. שם עומדים אוהל מועד שעשה משה ומזבח הנחושת שעשה בצלאל. ״אלף עולות יעלה שלמה על המזבח ההוא״.',
        },
        citation: { en: 'Melachim I 3:4 · Divrei HaYamim II 1:3–6', he: 'מלכים א׳ ג׳, ד׳ · דברי הימים ב׳ א׳, ג׳–ו׳' },
        sourceId: 'givon_bamah_gedolah',
        glide: [
          { t: 0, pos: [-55, 7.8, -15], target: [-56, 2.6, 0.5], fov: 54 },
          { t: 8, pos: [-54, 5.2, -7.2], target: [-53, 2.4, 1], fov: 46 },
        ],
      },
      {
        id: 'givon_lev_shomea',
        era: 'givon',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“Ask What I Shall Give You”', he: '״ונתת לעבדך לב שומע״' },
        narration: {
          en: 'That night Hashem appears to Shlomo in a dream and says: “Ask what I shall give you.” Shlomo does not ask for long life, for wealth or for victory over his enemies. He asks for a “lev shomea”, an understanding heart, to judge the people and to tell good from evil.',
          he: 'בלילה ההוא נראה ה׳ אל שלמה בחלום ואומר לו: ״שאל מה אתן לך״. שלמה אינו מבקש אורך ימים, עושר או ניצחון על אויביו. הוא מבקש: ״ונתת לעבדך לב שומע לשפוט את עמך, להבין בין טוב לרע״.',
        },
        citation: { en: 'Melachim I 3:5–9, 3:11 · Divrei HaYamim II 1:7–10', he: 'מלכים א׳ ג׳, ה׳–ט׳, י״א · דברי הימים ב׳ א׳, ז׳–י׳' },
        sourceId: 'givon_bamah_gedolah',
        glide: [
          { t: 0, pos: [-20.5, 5.6, -12.5], target: [-15.0, 2.5, -5.0], fov: 50 },
          { t: 10, pos: [-19.0, 4.5, -10.0], target: [-15.0, 2.5, -5.0], fov: 46 },
        ],
      },
      {
        id: 'givon_wisdom_granted',
        era: 'givon',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'Wisdom, and Also What He Did Not Ask For', he: '״הנה נתתי לך לב חכם ונבון״' },
        narration: {
          en: 'Shlomo’s request is good in the eyes of Hashem. Hashem gives him a wise and discerning heart, like no one before him or after him. Hashem also gives him what he did not ask for: wealth and honor. Long life is promised to him if he walks in the ways of Hashem, as David his father did.',
          he: '״וייטב הדבר״ בעיני ה׳. הוא אומר לשלמה: ״הנה נתתי לך לב חכם ונבון, אשר כמוך לא היה לפניך ואחריך לא יקום כמוך״. ועוד הוא מוסיף לו: ״וגם אשר לא שאלת נתתי לך, גם עושר גם כבוד״. ואם ילך בדרכי ה׳ כדוד אביו, יאריך ימים.',
        },
        citation: { en: 'Melachim I 3:10–14 · Divrei HaYamim II 1:11–12', he: 'מלכים א׳ ג׳, י׳–י״ד · דברי הימים ב׳ א׳, י״א–י״ב' },
        sourceId: 'givon_bamah_gedolah',
        glide: [
          { t: 0, pos: [-21.0, 5.2, -12.2], target: [-15.5, 2.5, -5.0], fov: 48 },
          { t: 8, pos: [-24.9, 4.8, -8.1], target: [-15.2, 2.6, -5.0], fov: 46 },
        ],
      },
      {
        id: 'givon_dawn_builder',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        hideTemple: true,
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'Shlomo Awakes, Ready to Build', he: '״וייקץ שלמה והנה חלום״' },
        narration: {
          en: 'Shlomo awakes and understands that the dream was true. He returns to Jerusalem and stands before the Aron of Hashem, which David had brought up there. He offers Olos and Shelamim and makes a feast for all his servants. In the fourth year of his reign he will begin to build the House of Hashem.',
          he: '״וייקץ שלמה והנה חלום״, והוא מבין שחלום אמת הוא. הוא שב לירושלים ועומד לפני ארון ברית ה׳, שהעלה דוד לשם. הוא מעלה עולות, עושה שלמים ועורך משתה לכל עבדיו. בשנה הרביעית למלכותו יתחיל לבנות את בית ה׳.',
        },
        citation: { en: 'Melachim I 3:15 with Rashi, 6:1 · Divrei HaYamim II 1:4, 1:13', he: 'מלכים א׳ ג׳, ט״ו ורש״י שם; ו׳, א׳ · דברי הימים ב׳ א׳, ד׳, י״ג' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [2, 6.8, 15], target: [-14, 2.6, 0], fov: 54 },
          { t: 8, pos: [-21.3, 5.1, 9.9], target: [-16.5, 2.6, -0.8], fov: 46 },
        ],
      },
    ],
  },

  david_aron_jerusalem: {
    id: 'david_aron_jerusalem',
    title: { en: 'King David Bringing the Aron to Jerusalem', he: 'דוד המלך מעלה את ארון הברית לירושלים' },
    sourceBadge: { en: 'Shmuel II 6:12–19 · Divrei HaYamim I 15–16 · Sotah 35a–b', he: 'שמואל ב׳ ו׳, י״ב–י״ט · דברי הימים א׳ ט״ו–ט״ז · סוטה ל״ה ע״א–ע״ב' },
    // The bare hilltop of the model stands in for the City of David, which lies south of Har HaMoriah. The procession goes west along z = 0 to the tent at [-18, 0, 0].
    // All actors and cameras stay west of x = 23 because the court wall of Bayis Rishon still blocks at x = 25 when the Temple is hidden.
    scenes: [
      {
        id: 'david_levite_shoulders',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        hideTemple: true,
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'On Their Shoulders, With the Poles', he: '״בכתפם במוטות עליהם״' },
        narration: {
          en: 'The first time, the Aron was placed on an ox-drawn cart, and Uzzah died when he took hold of it. David now gathers the Kohanim and the Levi’im and tells them to prepare themselves. Dressed in white linen, the Levi’im lift the Aron by its Badim and carry it on their shoulders, as Moshe commanded.',
          he: 'בפעם הראשונה הוסע הארון על עגלה, ועוזה מת כשאחז בו. עתה אוסף דוד את הכהנים ואת הלוויים ומצווה עליהם להתקדש. הלוויים, לבושים בגדי בוץ לבנים, נושאים את הארון בבדיו על כתפיהם, ״כאשר ציווה משה כדבר ה׳״.',
        },
        citation: { en: 'Divrei HaYamim I 15:2, 15:11–15, 15:27 · Shmuel II 6:3–7 · Sotah 35a', he: 'דברי הימים א׳ ט״ו, ב׳, י״א–ט״ו, כ״ז · שמואל ב׳ ו׳, ג׳–ז׳ · סוטה ל״ה ע״א' },
        sourceId: 'aron_badim_orientation',
        glide: [
          { t: 0, pos: [1, 6.4, 15], target: [14, 2.2, 0], fov: 54 },
          { t: 10, pos: [3, 5, 11.5], target: [12.5, 2.4, 0], fov: 50 },
        ],
      },
      {
        id: 'david_six_paces',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        hideTemple: true,
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'An Offering Every Six Paces', he: '״כי צעדו נושאי ארון ה׳ שישה צעדים״' },
        narration: {
          en: 'When the bearers have gone six paces, David offers an ox and a fattened calf. In the Gemara, Rav Chisda explains that this was done at every six paces along the way. The Kohanim sound the trumpets, and the Levi’im sound shofaros and cymbals and play harps and lyres.',
          he: 'כשצעדו נושאי הארון שישה צעדים זובח דוד שור ומריא. בגמרא מבאר רב חסדא שכך עשו על כל שישה צעדים לאורך הדרך. הכהנים תוקעים בחצוצרות, והלוויים משמיעים קול בשופר ובמצלתיים ומנגנים בנבלים ובכינורות.',
        },
        citation: { en: 'Shmuel II 6:13 · Divrei HaYamim I 15:24–28 · Sotah 35b', he: 'שמואל ב׳ ו׳, י״ג · דברי הימים א׳ ט״ו, כ״ד–כ״ח · סוטה ל״ה ע״ב' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [6, 7.4, -15.5], target: [13, 2.0, 2.5], fov: 54 },
          { t: 8, pos: [-5.6, 6, -9.1], target: [8.4, 2.8, -1], fov: 46 },
        ],
      },
      {
        id: 'david_linen_dance',
        era: 'bayis_rishon',
        lighting: 'midday',
        hideTemple: true,
        durationSec: 11,
        audioCue: 'bikkurim_flute',
        title: { en: 'David Dances With All His Might', he: '״ודוד מכרכר בכל עוז לפני ה׳״' },
        narration: {
          en: 'King David wears a simple linen ephod. He leaps and dances before Hashem with all his might and gives no thought to his own honor. All Israel brings up the Aron with shouts of joy and the sound of the shofar.',
          he: 'דוד המלך חגור אפוד בד פשוט. הוא מפזז ומכרכר בכל עוז לפני ה׳ ואינו חושש לכבוד עצמו. ״ודוד וכל בית ישראל מעלים את ארון ה׳ בתרועה ובקול שופר״.',
        },
        citation: { en: 'Shmuel II 6:14–16, 6:21–22 · Divrei HaYamim I 15:27–29', he: 'שמואל ב׳ ו׳, י״ד–ט״ז, כ״א–כ״ב · דברי הימים א׳ ט״ו, כ״ז–כ״ט' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [-1, 5.6, 15], target: [4, 2, 0], fov: 52 },
          { t: 8, pos: [0, 4.7, 5.6], target: [3.3, 2.7, -0.8], fov: 50 },
        ],
      },
      {
        id: 'david_tent_zion',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        hideTemple: true,
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'The Aron Rests in the Tent of David', he: '״בתוך האוהל אשר נטה לו דוד״' },
        narration: {
          en: 'The Aron is set in its place inside the tent that David pitched for it in the City of David. David brings offerings and blesses the people in the Name of Hashem. He gives every man and woman a loaf of bread, an eshpar and an ashishah. The Gemara explains these as a portion of meat and a cake of fine flour.',
          he: 'הארון מוצג במקומו בתוך האוהל שנטה לו דוד בעיר דוד. דוד מעלה עולות ושלמים ומברך את העם בשם ה׳. הוא מחלק לכל איש ואישה ״חלת לחם אחת ואשפר אחד ואשישה אחת״. בגמרא מבואר שאשפר הוא חלק מן הפר, ואשישה עשויה מן האיפה.',
        },
        citation: { en: 'Shmuel II 6:17–19 · Divrei HaYamim I 16:1–3 · Pesachim 36b', he: 'שמואל ב׳ ו׳, י״ז–י״ט · דברי הימים א׳ ט״ז, א׳–ג׳ · פסחים ל״ו ע״ב' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [6, 8, 18], target: [-14, 3, 0], fov: 54 },
          { t: 8, pos: [-1.4, 5.6, -2.2], target: [-14.6, 2.8, -0.8], fov: 46 },
        ],
      },
    ],
  },

  david_aravnah: {
    id: 'david_aravnah',
    title: { en: 'King David Purchases Goren Aravnah', he: 'דוד המלך קונה את גורן ארוונה היבוסי' },
    sourceBadge: { en: 'Shmuel II 24:18–25 · Divrei HaYamim I 21:18–22:1', he: 'שמואל ב׳ כ״ד, י״ח–כ״ה · דברי הימים א׳ כ״א, י״ח–כ״ב, א׳' },
    // The threshing floor lies where the altar of Shlomo later stands, round [-13, 0, 0].
    scenes: [
      {
        id: 'aravnah_floor',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        hideTemple: true,
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: 'King David Comes Up to the Threshing Floor', he: 'דוד המלך עולה אל הגורן' },
        narration: {
          en: 'A plague has struck Israel after the counting of the people. Gad HaNavi tells King David to build an altar on the threshing floor of Aravnah the Yevusi. Aravnah is threshing wheat on Har HaMoriah when he sees the king coming, and he bows to the ground.',
          he: 'מגפה פרצה בישראל אחרי מניין העם. גד הנביא אומר לדוד להקים מזבח בגורן ארוונה היבוסי שבהר המוריה. ארוונה דש חיטים, רואה את המלך הבא אליו ומשתחווה לו ארצה.',
        },
        citation: { en: 'Shmuel II 24:15–20 · Divrei HaYamim I 21:18–21', he: 'שמואל ב׳ כ״ד, ט״ו–כ׳ · דברי הימים א׳ כ״א, י״ח–כ״א' },
        sourceId: 'goren_aravnah',
        glide: [
          { t: 0, pos: [10, 9.0, 23], target: [-11, 1.8, 0], fov: 50 },
          { t: 8, pos: [-5.6, 5.4, 9.5], target: [-12.5, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'aravnah_purchase',
        era: 'bayis_rishon',
        lighting: 'midday',
        hideTemple: true,
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: '“I Will Not Bring Offerings That Cost Me Nothing”', he: '״ולא אעלה לה׳ אלוקי עולות חינם״' },
        narration: {
          en: 'Aravnah offers the floor, the oxen and the wood as a gift. David insists on paying the full price. Shmuel records fifty silver shekels and Divrei HaYamim six hundred gold shekels. The Gemara explains that he collected fifty from each of the twelve tribes.',
          he: 'ארוונה מציע את הגורן, את הבקר ואת העצים במתנה, ודוד עומד על תשלום מלא. בשמואל נאמרו חמישים שקלי כסף ובדברי הימים שש מאות שקלי זהב. הגמרא מיישבת שגבה חמישים מכל שבט.',
        },
        citation: { en: 'Shmuel II 24:21–24 · Divrei HaYamim I 21:22–25 · Zevachim 116b', he: 'שמואל ב׳ כ״ד, כ״א–כ״ד · דברי הימים א׳ כ״א, כ״ב–כ״ה · זבחים קט״ז ע״ב' },
        sourceId: 'goren_aravnah',
        glide: [
          { t: 0, pos: [-2, 5.8, -13], target: [-13, 2.4, 0], fov: 46 },
          { t: 11, pos: [-7.5, 4.8, -9.5], target: [-13, 2.6, 0], fov: 44 },
        ],
      },
      {
        id: 'aravnah_fire',
        era: 'bayis_rishon',
        lighting: 'twilight',
        hideTemple: true,
        durationSec: 12,
        audioCue: 'celestial_fire',
        title: { en: 'Fire From Heaven Answers David', he: '״ויענהו באש מן השמיים על מזבח העולה״' },
        narration: {
          en: 'David builds an altar, brings offerings and calls to Hashem. Fire from Heaven answers him on the altar, and the plague stops. David declares: “This is the House of Hashem, and this is the altar for the offerings of Israel.”',
          he: 'דוד בונה מזבח, מעלה עולות ושלמים וקורא אל ה׳. הוא נענה באש מן השמיים, והמגפה נעצרת. ואומר דוד: ״זה הוא בית ה׳ האלוקים וזה מזבח לעולה לישראל״.',
        },
        citation: { en: 'Divrei HaYamim I 21:26–22:1 · Shmuel II 24:25', he: 'דברי הימים א׳ כ״א, כ״ו–כ״ב, א׳ · שמואל ב׳ כ״ד, כ״ה' },
        sourceId: 'goren_aravnah',
        glide: [
          { t: 0, pos: [13, 7.0, 19], target: [-12, 6.0, 0], fov: 54 },
          { t: 9, pos: [6.9, 2.6, -1.5], target: [-7.2, -0.3, 0], fov: 46 },
        ],
      },
      {
        id: 'aravnah_temple',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: 'On This Place Shlomo Builds the House', he: 'במקום הזה בונה שלמה את הבית' },
        narration: {
          en: 'Shlomo builds the First Beis HaMikdash on Har HaMoriah, at the place that his father David prepared. The place of the altar never changes. Here Avraham bound Yitzchak, and here Noach, Kayin, Hevel and Adam brought their offerings.',
          he: 'שלמה בונה את בית המקדש הראשון בהר המוריה, במקום שהכין דוד אביו. מקום המזבח מכוון ביותר ואין משנים אותו לעולם. כאן עקד אברהם את יצחק, וכאן הקריבו נח, קין והבל ואדם הראשון.',
        },
        citation: { en: 'Divrei HaYamim II 3:1 · Rambam, Beis HaBechirah 2:1–2', he: 'דברי הימים ב׳ ג׳, א׳ · רמב״ם בית הבחירה ב׳, א׳–ב׳' },
        sourceId: 'goren_aravnah',
        glide: [
          { t: 0, pos: [20, 14.5, -28], target: [-30, 6.5, -2], fov: 56 },
          { t: 9, pos: [1.3, 6.3, -10.8], target: [6.1, 3.8, 0], fov: 46 },
        ],
      },
    ],
  },

  shmuel_david_blueprint: {
    id: 'shmuel_david_blueprint',
    title: { en: 'Shmuel & David: The Prophetic Blueprint of the Sanctuary', he: 'שמואל ודוד — תבנית בית המקדש ברוח הקודש' },
    sourceBadge: { en: 'Zevachim 54b · Divrei HaYamim I 28:11–19 · Rashi Zevachim 54b', he: 'זבחים נ״ד ע״ב · דברי הימים א׳ כ״ח, י״א–י״ט · רש״י זבחים נ״ד ע״ב' },
    // Zevachim 54b places Shmuel and David at Ramah, before David was king and long before he bought the Goren. Scene 1 is staged on the hilltop that they identified.
    // Midrash Shmuel 15:3 is the source for “Megillas Beis HaMikdash”. The verses say only that the plan was in writing.
    // The golden outlines and the dawn are artistic. The blessing was said before the leaders of Israel in Yerushalayim (Divrei HaYamim I 28:1).
    // `hideTemple` hides only the visuals. The colliders of the court stay, so every camera stands west of x = 23 and clear of the altar.
    scenes: [
      {
        id: 'blueprint_ramah_survey',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        hideTemple: true,
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Years Earlier — Ramah: Searching for the Place', he: 'שנים קודם לכן ברמה — ״יושבין ברמה ועוסקין בנויו של עולם״' },
        narration: {
          en: 'Years before David is king, he studies with Shmuel HaNavi at Ramah, and they search for the place of the Beis HaMikdash. The Torah says, “you shall go up to the place.” In Sefer Yehoshua they see that the border in Binyamin’s portion only goes up. “This is its place.” We show them here on the hilltop that they found.',
          he: 'שנים לפני שמלך, עוסק דוד בתורה עם שמואל הנביא ברמה, ושניהם מבקשים את מקום המקדש. בתורה כתוב: ״וקמת ועלית אל המקום״. הם מביאים את ספר יהושע ורואים שבגבול בנימין כתוב ״ועלה״ ולא כתוב ״וירד״. אמרו: ״שמע מינה, הכא הוא מקומו״. כאן הם מוצגים על ראש ההר שמצאו.',
        },
        citation: { en: 'Zevachim 54b · Shmuel I 19:18–19 · Devarim 17:8 · Yehoshua 15:8, 18:16 · Devarim 33:12', he: 'זבחים נ״ד ע״ב · שמואל א׳ י״ט, י״ח–י״ט · דברים י״ז, ח׳ · יהושע ט״ו, ח׳; י״ח, ט״ז · דברים ל״ג, י״ב' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [15, 7.2, -6.5], target: [4, 2.2, 0.3], fov: 54 },
          { t: 8, pos: [-0.7, 5.2, -9.2], target: [4.1, 2.7, 1.6], fov: 46 },
        ],
      },
      {
        id: 'blueprint_david_to_shlomo',
        era: 'bayis_rishon',
        lighting: 'midday',
        hideTemple: true,
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“All in Writing, From the Hand of Hashem”', he: '״הכול בכתב מיד ה׳ עליי השכיל״' },
        narration: {
          en: 'King David gives his son Shlomo the written plan of the House: the Ulam, its chambers and treasuries, the inner rooms and the place of the Kapores. The plan includes the golden Keruvim, which the verse calls the Merkavah. The Midrash tells of a Megillas Beis HaMikdash, handed down from Moshe to Yehoshua, to the elders and to the prophets, and from them to David, who passed it to Shlomo.',
          he: 'דוד המלך נותן לשלמה בנו ״את תבנית האולם ואת בתיו וגנזכיו ועליותיו וחדריו הפנימים ובית הכפורת״, וגם את ״תבנית המרכבה הכרובים זהב״. במדרש מסופר על ״מגילת בית המקדש״ שנמסרה ממשה ליהושע, לזקנים ולנביאים, ומהם לדוד, ודוד מסרה לשלמה.',
        },
        citation: { en: 'Divrei HaYamim I 28:11–19 · Midrash Shmuel 15:3', he: 'דברי הימים א׳ כ״ח, י״א–י״ט · מדרש שמואל ט״ו, ג׳' },
        sourceId: 'rishon_sanctuary_yatzia',
        glide: [
          { t: 0, pos: [8, 6.6, -14.5], target: [0, 2.3, 0], fov: 52 },
          { t: 10, pos: [4.5, 5, -10.5], target: [0, 2.5, 0], fov: 48 },
        ],
      },
      {
        id: 'blueprint_golden_outline',
        era: 'bayis_rishon',
        lighting: 'twilight',
        hideTemple: true,
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'The Measures of the House Rise in Gold', he: '״ותבנית כל אשר היה ברוח עמו״' },
        narration: {
          en: 'Golden lines rise over the bare stone to show what the plan describes. The House is sixty amos long and twenty wide, forty for the Heichal and twenty for the Devir. The Ulam stands before it, and the Mizbeach stands in the court. David and Shlomo look over every measure. The lines are our picture, and nothing has been built yet.',
          he: 'קווים של זהב עולים מעל הסלע ומראים את מה שכתוב בתבנית. הבית שישים אמה אורכו ועשרים רוחבו: ארבעים להיכל ועשרים לדביר. האולם על פני ההיכל, והמזבח בחצר. דוד ושלמה מתבוננים בכל מידה ומידה. הקווים הם המחשה שלנו, ועדיין לא נבנה דבר.',
        },
        citation: { en: 'Divrei HaYamim I 28:11–12 · Melachim I 6:2–3, 6:17–20 · Divrei HaYamim II 4:1', he: 'דברי הימים א׳ כ״ח, י״א–י״ב · מלכים א׳ ו׳, ב׳–ג׳, י״ז–כ׳ · דברי הימים ב׳ ד׳, א׳' },
        sourceId: 'rishon_sanctuary_yatzia',
        glide: [
          { t: 0, pos: [-15.7, 13.4, 28.1], target: [4, 3.7, 6.2], fov: 54 },
          { t: 8, pos: [-6.2, 5.1, 12.1], target: [4, 2.6, 6.2], fov: 46 },
        ],
      },
      {
        id: 'blueprint_chazak_vematz',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        hideTemple: true,
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: '“Be Strong and of Good Courage, and Do It”', he: '״חזק ואמץ ועשה״' },
        narration: {
          en: 'Before the leaders of Israel, King David blesses his young son: “Be strong and of good courage, and do it. Do not fear and do not be dismayed, for Hashem is with you.” Hashem will not leave him until all the work of the House of Hashem is finished. The sun rises over Har HaMoriah, where Shlomo will build.',
          he: 'לעיני ראשי ישראל מחזק דוד המלך את שלמה בנו: ״חזק ואמץ ועשה, אל תירא ואל תיחת, כי ה׳ אלוקים אלוקיי עמך, לא ירפך ולא יעזבך עד לכלות כל מלאכת עבודת בית ה׳״. השמש זורחת על הר המוריה, ושם יבנה שלמה את הבית.',
        },
        citation: { en: 'Divrei HaYamim I 28:1, 28:8–10, 28:20', he: 'דברי הימים א׳ כ״ח, א׳, ח׳–י׳, כ׳' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [20, 11, -22], target: [-4, 3.8, 0], fov: 58 },
          { t: 8, pos: [-3.6, 4.9, -7.9], target: [2.4, 2.7, 0.3], fov: 46 },
        ],
      },
    ],
  },

  rishon_shamir_build: {
    id: 'rishon_shamir_build',
    title: { en: 'Building the First Temple With the Shamir', he: 'בניין הבית הראשון והשמיר' },
    sourceBadge: { en: 'Melachim I 6:1–38 · Gittin 68a · Sotah 48b', he: 'מלכים א׳ ו׳, א׳–ל״ח · גיטין ס״ח ע״א · סוטה מ״ח ע״ב' },
    scenes: [
      {
        id: 'shamir_silence',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        hideTemple: true,
        durationSec: 12,
        audioCue: 'shiloh_whisper',
        title: { en: 'No Iron Tool Is Heard in the House', he: '״כל כלי ברזל לא נשמע בבית בהיבנותו״' },
        narration: {
          en: 'In the fourth year of his reign King Shlomo begins to build the House of Hashem. Whole stones arrive already prepared, and the builders set them with ropes and wooden rollers. No hammer, axe or any iron tool is heard in the House while it is being built.',
          he: 'בשנה הרביעית למלכותו מתחיל שלמה המלך לבנות את בית ה׳. אבנים שלמות מובאות מוכנות, והבונים מניחים אותן בחבלים ובגלילי עץ. ״ומקבות והגרזן כל כלי ברזל לא נשמע בבית בהיבנותו״.',
        },
        citation: { en: 'Melachim I 6:1, 6:7', he: 'מלכים א׳ ו׳, א׳, ז׳' },
        sourceId: 'jerusalem_limestone',
        glide: [
          { t: 0, pos: [-26, 8.6, -31], target: [-46.5, 3.4, -20.5], fov: 52 },
          { t: 9, pos: [-44.8, 5.3, -28.8], target: [-40, 2.8, -18], fov: 46 },
        ],
      },
      {
        id: 'shamir_cleave',
        era: 'bayis_rishon',
        lighting: 'midday',
        hideTemple: true,
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: 'The Shamir Splits the Great Stones', he: 'השמיר מבקע את האבנים' },
        narration: {
          en: 'Shlomo asks the Sages how to cut stone without iron. They tell him of the Shamir, a creature the size of a barley grain, which Moshe used for the stones of the Ephod. It is kept in tufts of wool in a lead tube packed with barley bran. Rabbi Yehudah teaches that the stones of the House were cut with it. Rabbi Nechemyah holds that they were dressed outside with iron saws and then brought in.',
          he: 'שואל שלמה את החכמים כיצד יחתוך אבן בלי ברזל. הם מספרים לו על השמיר, ברייה כשעורה שהביא משה לאבני האפוד. כורכים אותו בספוגים של צמר ומניחים אותו בגובתא של עופרת המלאה סובין של שעורים. לדעת רבי יהודה בו נחתכו אבני הבית, ולדעת רבי נחמיה סיתתו אותן מבחוץ במסורים של ברזל והכניסו אותן.',
        },
        citation: { en: 'Gittin 68a · Sotah 48b', he: 'גיטין ס״ח ע״א · סוטה מ״ח ע״ב' },
        sourceId: 'jerusalem_limestone',
        glide: [
          { t: 0, pos: [58, 6.8, -5], target: [46, 2.4, -16], fov: 50 },
          { t: 9, pos: [45.7, 5.3, -8], target: [43.2, 2.8, -19.5], fov: 46 },
        ],
      },
      {
        id: 'shamir_gold_cedar',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: 'Cedar Overlaid With Gold', he: '״ויצף את כל הבית זהב״' },
        narration: {
          en: 'Inside the Heichal the stone walls are panelled with cedar, until no stone can be seen. Craftsmen then cover the cedar with sheets of gold, so that no bare wood remains. Here the completed gilded hall illustrates the work as ten golden Menoros and ten golden Shulchanos stand with those that Moshe made.',
          he: 'בתוך ההיכל מצופים קירות האבן בארז, ״הכול ארז, אין אבן נראה״. אחר כך מכסים האומנים את הארז ביריעות זהב, ולא נשאר עץ גלוי. ההיכל המוזהב מוצג כאן כהמחשה למלאכה, עם עשר מנורות הזהב ועשרת השולחנות העומדים עם המנורה והשולחן שעשה משה.',
        },
        citation: { en: 'Melachim I 6:15–22 · Divrei HaYamim II 4:7–8 · Menachos 98b–99a', he: 'מלכים א׳ ו׳, ט״ו–כ״ב · דברי הימים ב׳ ד׳, ז׳–ח׳ · מנחות צ״ח ע״ב–צ״ט ע״א' },
        sourceId: 'pure_gold_relief',
        glide: [
          { t: 0, pos: [-75.5, 5.2, 0], target: [-92, 4.2, 6.0], fov: 56 },
          { t: 9, pos: [-83.3, 5.4, -6.6], target: [-95, 2.8, -7.8], fov: 46 },
        ],
      },
      {
        id: 'shamir_covenant',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 13,
        audioCue: 'geulah_chorus',
        title: { en: '“If You Walk in My Statutes”', he: '״אם תלך בחוקותיי״' },
        narration: {
          en: 'During the building, the word of Hashem comes to Shlomo: “If you walk in My statutes… I will dwell among the children of Israel.” After seven years the House stands complete, sixty amos long, twenty wide and thirty high. In this scene we picture the king giving thanks before Yachin and Boaz as the work concludes.',
          he: 'בימי הבנייה בא דבר ה׳ אל שלמה: ״אם תלך בחוקותיי… ושכנתי בתוך בני ישראל״. אחרי שבע שנים עומד הבית על מכונו: שישים אמה אורכו, עשרים רוחבו ושלושים קומתו. כאן מוצג המלך מודה לה׳ מול יכין ובועז עם תום הבנייה.',
        },
        citation: { en: 'Melachim I 6:2, 6:11–13, 6:38 · 7:21', he: 'מלכים א׳ ו׳, ב׳, י״א–י״ג, ל״ח · ז׳, כ״א' },
        sourceId: 'rishon_yachin_boaz',
        glide: [
          { t: 0, pos: [-4.4, 13.6, 21.9], target: [15.3, 3.9, 0], fov: 54 },
          { t: 10, pos: [5.1, 5.3, 5.9], target: [15.3, 2.8, 0], fov: 46 },
        ],
      },
    ],
  },

  parashas_hamelech_torah: {
    id: 'parashas_hamelech_torah',
    title: { en: 'Parashas HaMelech & the King’s Sefer Torah', he: 'פרשת המלך וספר התורה של המלך' },
    sourceBadge: { en: 'Devarim 17:18–20 · Sanhedrin 21b–22a · Rambam, Melachim 3:1', he: 'דברים י״ז, י״ח–כ׳ · סנהדרין כ״א ע״ב–כ״ב ע״א · רמב״ם מלכים ג׳, א׳' },
    // The sources do not say where the king writes or reads his scroll. Scenes 1, 2 and 4 are staged in Ezras Yisrael (x 14..25) south of the Duchan.
    // The scroll on the arm “like an amulet” is in Sanhedrin 21b. Rambam, Melachim 3:1 says only that it never leaves him.
    // Scene 3 stands at x = -24, west of the altar ramp (x -18..-8, z 12.04..44).
    scenes: [
      {
        id: 'melech_copying_scroll',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The King Writes a Torah of His Own', he: '״וכתב לו את משנה התורה הזאת״' },
        narration: {
          en: '“When he sits upon the throne of his kingdom, he shall write for himself this copy of the Torah.” A new king writes a Sefer Torah for himself, even if his fathers left him one. Scribes work beside him. His scroll is corrected from the Sefer Torah of the Azarah, under the Beis Din of seventy-one. The writing is shown here in Ezras Yisrael.',
          he: '״והיה כשבתו על כסא ממלכתו, וכתב לו את משנה התורה הזאת על ספר״. המלך כותב לו ספר תורה לעצמו, ״יתר על הספר שהניחו לו אבותיו״, והסופרים עובדים לצידו. מגיהים את ספרו ״מספר העזרה, על פי בית דין של שבעים ואחד״. הכתיבה מוצגת כאן בעזרת ישראל.',
        },
        citation: { en: 'Devarim 17:18 · Sanhedrin 21b · Rambam, Melachim 3:1', he: 'דברים י״ז, י״ח · סנהדרין כ״א ע״ב · רמב״ם הלכות מלכים ג׳, א׳' },
        sourceId: 'rishon_sanctuary_yatzia',
        glide: [
          { t: 0, pos: [23.5, 6.2, 33.5], target: [18.5, 2.2, 26], fov: 54 },
          { t: 8, pos: [22.9, 5.3, 37.3], target: [18.1, 2.8, 26.6], fov: 46 },
        ],
      },
      {
        id: 'melech_arm_torah',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: 'A Small Scroll on the King’s Arm', he: '״עושה אותה כמין קמיע ותולה בזרועו״' },
        narration: {
          en: 'The Gemara learns from the verse that the king has two Sifrei Torah. One stays in his treasury. The other goes out and comes in with him. He makes it like an amulet and hangs it on his arm, as the verse says: “I have set Hashem before me always.”',
          he: 'מן הפסוק ״משנה התורה״ לומדת הגמרא שלמלך שתי תורות: ״אחת שיוצאה ונכנסת עמו, ואחת שמונחת לו בבית גנזיו״. אותה שיוצאה ונכנסת עמו ״עושה אותה כמין קמיע ותולה בזרועו, שנאמר: שויתי ה׳ לנגדי תמיד״.',
        },
        citation: { en: 'Sanhedrin 21b–22a · Tehillim 16:8', he: 'סנהדרין כ״א ע״ב–כ״ב ע״א · תהילים ט״ז, ח׳' },
        sourceId: 'rishon_sanctuary_yatzia',
        glide: [
          { t: 0, pos: [22.5, 6.2, 33], target: [18, 2.4, 26], fov: 52 },
          { t: 8, pos: [7.8, 5.4, 32.5], target: [18, 2.8, 26.6], fov: 46 },
        ],
      },
      {
        id: 'melech_humble_reading',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“So That His Heart Not Grow Haughty”', he: '״לבלתי רום לבבו מאחיו״' },
        narration: {
          en: 'Facing the pillars Yachin and Boaz, the king reads quietly from his scroll. It is with him when he goes to war, when he sits in judgment and when he eats, and he reads it all the days of his life. He learns to fear Hashem and to keep His Torah, “so that his heart not grow haughty over his brothers.”',
          he: 'מול העמודים יכין ובועז קורא המלך בשקט בספר התורה שלו. ״יוצא למלחמה, מוציאה עמו… יושב בדין, היא עמו. מיסב, היא כנגדו״. ״וקרא בו כל ימי חייו, למען ילמד ליראה את ה׳… לבלתי רום לבבו מאחיו״.',
        },
        citation: { en: 'Devarim 17:19–20 · Mishnah Sanhedrin 2:4', he: 'דברים י״ז, י״ט–כ׳ · משנה סנהדרין ב׳, ד׳' },
        sourceId: 'rishon_yachin_boaz',
        glide: [
          { t: 0, pos: [6.4, 13.6, -2], target: [15.5, 3.8, -30], fov: 54 },
          { t: 8, pos: [8.6, 5.3, -20.4], target: [15.5, 2.8, -30], fov: 46 },
        ],
      },
      {
        id: 'melech_royal_pillar',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'The King Stands by the Pillar', he: '״עומד על העמוד כמשפט״' },
        narration: {
          en: 'In the Beis HaMikdash the king has a set place to stand, by the pillar. Kings of Yehudah stand there across the generations — Yoash when crowned, and Yoshiyahu when renewing the covenant. Here the king stands with his scroll before the elders and the people. The Torah promises long days to a king who keeps it, “he and his sons, in the midst of Israel.”',
          he: 'במקדש יש למלך מקום קבוע לעמוד בו. מלכי יהודה יעמדו שם לדורות — יואש בהמלכתו ויאשיהו בחידוש הברית. כאן עומד המלך עם ספרו לפני הזקנים והעם, ״למען יאריך ימים על ממלכתו, הוא ובניו, בקרב ישראל״.',
        },
        citation: { en: 'Melachim II 11:14, 23:3 · Devarim 17:20', he: 'מלכים ב׳ י״א, י״ד; כ״ג, ג׳ · דברים י״ז, כ׳' },
        sourceId: 'rishon_yachin_boaz',
        glide: [
          { t: 0, pos: [23.5, 8.8, 41], target: [16, 2.8, 27], fov: 56 },
          { t: 8, pos: [23.1, 6.6, 39], target: [14.6, 3.6, 27.4], fov: 46 },
        ],
      },
    ],
  },

  yoshiyahu_sefer_torah: {
    id: 'yoshiyahu_sefer_torah',
    title: { en: 'Yoshiyahu Finding the Sefer Torah in the Temple', he: 'מציאת ספר התורה בימי יאשיהו המלך' },
    sourceBadge: { en: 'Melachim II 22–23 · Yoma 52b', he: 'מלכים ב׳ כ״ב–כ״ג · יומא נ״ב ע״ב' },
    // Tanach does not say where Shaphan read to the king. The model stages scenes 1–4 around Ezras Yisrael (x 14..25) clear of the Duchan.
    scenes: [
      {
        id: 'yoshiyahu_repairs',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'They Work in Complete Faithfulness', he: '״כי באמונה הם עושים״' },
        narration: {
          en: 'In the eighteenth year of King Yoshiyahu, the House of Hashem is repaired. The silver that the people brought is given to the carpenters, builders and masons, who buy timber and hewn stone. No accounting is made with them, because they work in complete faithfulness.',
          he: 'בשנת שמונה עשרה למלך יאשיהו מחזקים את בדק בית ה׳. הכסף שהביא העם ניתן לחרשים, לבונים ולגודרים, לקנות עצים ואבני מחצב. ״אך לא יחושב איתם הכסף הניתן על ידם, כי באמונה הם עושים״.',
        },
        citation: { en: 'Melachim II 22:3–7 · Divrei HaYamim II 34:8–13', he: 'מלכים ב׳ כ״ב, ג׳–ז׳ · דברי הימים ב׳ ל״ד, ח׳–י״ג' },
        sourceId: 'rishon_sanctuary_yatzia',
        glide: [
          { t: 0, pos: [20.8, 7.8, -17.8], target: [19.4, 2.2, -27], fov: 56 },
          { t: 8, pos: [19.8, 4.9, -20.6], target: [19.6, 2, -27], fov: 56 },
        ],
      },
      {
        id: 'yoshiyahu_scroll_found',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: '“I Have Found the Sefer Torah”', he: '״ספר התורה מצאתי בבית ה׳״' },
        narration: {
          en: 'While the silver is being brought out, Chilkiah the Kohen Gadol finds the Sefer Torah given through Moshe inside the House and brings it out to the courtyard. In it stands the warning: “Hashem will lead you and your king into exile.” Chilkiah tells Shaphan the scribe, “I have found the Sefer Torah in the House of Hashem,” and hands it to him.',
          he: 'בעת הוצאת הכסף מוצא חלקיהו הכהן הגדול את ספר תורת ה׳ ביד משה בבית ומביאו לחצר, ובו הפסוק המרעיד: ״יולך ה׳ אותך ואת מלכך אשר תקים עליך״. הוא אומר לשפן הסופר: ״ספר התורה מצאתי בבית ה׳״, ונותן את הספר בידו.',
        },
        citation: { en: 'Melachim II 22:8 · Divrei HaYamim II 34:14–15 · Devarim 28:36 · Yoma 52b', he: 'מלכים ב׳ כ״ב, ח׳ · דברי הימים ב׳ ל״ד, י״ד–ט״ו · דברים כ״ח, ל״ו · יומא נ״ב ע״ב' },
        sourceId: 'rishon_sanctuary_yatzia',
        glide: [
          { t: 0, pos: [15, 5.6, -18], target: [14.6, 2.4, -24], fov: 52 },
          { t: 10, pos: [15, 4.6, -20], target: [14.6, 2.5, -24], fov: 48 },
        ],
      },
      {
        id: 'yoshiyahu_rends_garment',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: 'The King Tears His Garments', he: '״ויקרע את בגדיו״' },
        narration: {
          en: 'Shaphan reads the scroll to King Yoshiyahu, shown here in Ezras Yisrael. When the young king hears the words of the Torah, he weeps and tears his garments. Afterwards he sends Chilkiah, Shaphan and others to ask the word of Hashem from Chuldah the prophetess. She answers that because his heart is soft and humble, the evil will not come in his days.',
          he: 'שפן קורא את הספר לפני המלך יאשיהו, וכאן מוצג המעמד בעזרת ישראל. כשמוע המלך הצעיר את דברי התורה הוא בוכה וקורע את בגדיו. לאחרי כן הוא שולח את חלקיהו, את שפן ואת חבריהם לדרוש את ה׳ מפי חולדה הנביאה, והיא משיבה: ״יען רך לבבך ותיכנע מפני ה׳״, לא תבוא הרעה בימיו.',
        },
        citation: { en: 'Melachim II 22:10–20 · Divrei HaYamim II 34:18–28', he: 'מלכים ב׳ כ״ב, י׳–כ׳ · דברי הימים ב׳ ל״ד, י״ח–כ״ח' },
        sourceId: 'rishon_yachin_boaz',
        glide: [
          { t: 0, pos: [10.4, 8, -9], target: [17, 2.3, 0], fov: 50 },
          { t: 8, pos: [9.8, 4.5, -1.6], target: [17.4, 2.5, 0.4], fov: 48 },
        ],
      },
      {
        id: 'yoshiyahu_covenant_pillar',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'The Whole People Enter the Covenant', he: '״ויעמוד כל העם בברית״' },
        narration: {
          en: 'The king goes up to the House of Hashem with the elders, the Kohanim, the prophets and all the people, young and old. Standing by the pillar, he reads to them all the words of the Book of the Covenant. He promises to follow Hashem with all his heart and soul, and the whole people enter the covenant.',
          he: 'המלך עולה אל בית ה׳ עם הזקנים, הכהנים, הנביאים וכל העם, ״למקטון ועד גדול״. הוא עומד על העמוד וקורא באוזניהם את כל דברי ספר הברית, וכורת ברית ״ללכת אחר ה׳… בכל לב ובכל נפש״. ״ויעמוד כל העם בברית״.',
        },
        citation: { en: 'Melachim II 23:1–3 · Divrei HaYamim II 34:29–32', he: 'מלכים ב׳ כ״ג, א׳–ג׳ · דברי הימים ב׳ ל״ד, כ״ט–ל״ב' },
        sourceId: 'rishon_yachin_boaz',
        glide: [
          { t: 0, pos: [23.5, 9.5, 41], target: [15.5, 3, 27], fov: 60 },
          { t: 8, pos: [24.5, 7.4, 32.8], target: [14.5, 3.7, 27], fov: 46 },
        ],
      },
    ],
  },

  yoshiyahu_aron: {
    id: 'yoshiyahu_aron',
    title: { en: 'King Yoshiyahu Conceals the Aron HaBris', he: 'גניזת ארון הברית בידי יאשיהו המלך' },
    sourceBadge: { en: 'Divrei HaYamim II 35:3 · Yoma 52b–53b', he: 'דברי הימים ב׳ ל״ה, ג׳ · יומא נ״ב ע״ב–נ״ג ע״ב' },
    scenes: [
      {
        id: 'yoshiyahu_decree',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'shofar_fanfare',
        title: { en: '“Place the Holy Aron in the House That Shlomo Built”', he: '״תנו את ארון הקודש בבית אשר בנה שלמה״' },
        narration: {
          en: 'King Yoshiyahu reads in the Torah that Israel and its king will be led into exile. He fears that the Aron will be taken to Bavel too. He commands the Levi’im: “Place the holy Aron in the House that Shlomo built. You need no longer carry it on your shoulders.”',
          he: 'יאשיהו המלך רואה את הכתוב: ״יולך ה׳ אותך ואת מלכך״, וחושש שהארון יגלה לבבל עם ישראל. הוא מצווה את הלוויים: ״תנו את ארון הקודש בבית אשר בנה שלמה, אין לכם משא בכתף״.',
        },
        citation: { en: 'Divrei HaYamim II 35:3 · Devarim 28:36 · Yoma 52b', he: 'דברי הימים ב׳ ל״ה, ג׳ · דברים כ״ח, ל״ו · יומא נ״ב ע״ב' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [29, 5.2, 1.6], target: [15.4, 2.6, 0], fov: 50 },
          { t: 9, pos: [24.8, 4.7, 0.4], target: [15.4, 2.4, 0], fov: 46 },
        ],
      },
      {
        id: 'yoshiyahu_lift',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: 'The Aron Is Lifted From Beneath the Cheruvim', he: 'נשיאת הארון מתחת כנפי הכרובים' },
        narration: {
          en: 'In the Devir, beneath the wings of Shlomo’s Cheruvim, pure Kohanim enter to lift the Aron by its poles (which are never removed) and carry it out to the Levi’im, per the order of entry for the Kodesh HaKodashim. The jar of Man, the anointing oil and the flowering staff of Aharon are hidden together with it.',
          he: 'בדביר, מתחת כנפי הכרובים שעשה שלמה, נכנסים כהנים טהורים לשאת את הארון בבדיו, אשר ״לא יסורו ממנו״, ולהוציאו ללוויים לפי סדר הכניסה לקודש הקודשים. יחד עמו נגנזים צנצנת המן, שמן המשחה ומקלו של אהרן בשקדיו ופרחיו.',
        },
        citation: { en: 'Yoma 52b · Shemos 25:15 · Eruvin 105a · Rambam, Beis HaBechirah 4:1, 7:22', he: 'יומא נ״ב ע״ב · שמות כ״ה, ט״ו · עירובין ק״ה ע״א · רמב״ם בית הבחירה ד׳, א׳; ז׳, כ״ב' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [-132.5, 13, -3.2], target: [-121.4, 3.9, 1.7], fov: 54 },
          { t: 9, pos: [-132.3, 8.2, 0.6], target: [-121.4, 2.8, 1.7], fov: 46 },
        ],
      },
      {
        id: 'yoshiyahu_descent',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: 'Down Into the Deep and Winding Passages', he: '״במטמוניות עמוקות ועקלקלות״' },
        narration: {
          en: 'When Shlomo built the House, he knew that it would one day be destroyed. Deep beneath it he prepared a hidden place with winding passages. The Rambam writes that Yoshiyahu hid the Aron there. Another view in the Gemara holds that it was exiled to Bavel.',
          he: 'כשבנה שלמה את הבית ידע שסופו להיחרב, ובנה בו מקום לגנוז את הארון ״למטה במטמוניות עמוקות ועקלקלות״. כתב הרמב״ם שיאשיהו ציווה וגנזו שם. לדעה אחרת בגמרא גלה הארון לבבל.',
        },
        citation: { en: 'Rambam, Beis HaBechirah 4:1 · Yoma 53b', he: 'רמב״ם בית הבחירה ד׳, א׳ · יומא נ״ג ע״ב' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [-117.2, 9.6, 6.2], target: [-123.0, 1.8, 0], fov: 64 },
          { t: 9, pos: [-124.6, 11.4, -7.5], target: [-120.5, 4.4, 1.7], fov: 46 },
        ],
      },
      {
        id: 'yoshiyahu_stone',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'shiloh_whisper',
        title: { en: 'The Even HaShtiyah in the Second Temple', he: 'אבן השתייה בבית שני' },
        narration: {
          en: 'In the Second Temple the Kodesh HaKodashim has no Aron. The Even HaShtiyah remains there from the days of the early prophets, three fingerbreadths above the floor. On Yom Kippur the Kohen Gadol sets the pan of Ketores upon it.',
          he: 'בבית שני אין ארון בקודש הקודשים. ״אבן הייתה שם מימות נביאים ראשונים, ושתייה הייתה נקראת״, גבוהה מן הארץ שלוש אצבעות. עליה מניח הכהן הגדול ביום הכיפורים את מחתת הקטורת.',
        },
        citation: { en: 'Mishnah Yoma 5:2 · Yoma 53b', he: 'משנה יומא ה׳, ב׳ · יומא נ״ג ע״ב' },
        sourceId: 'sheni_empty_devir',
        glide: [
          { t: 0, pos: [-116.8, 27.2, -7.2], target: [-122, 22.8, 0], fov: 55 },
          { t: 9, pos: [-130.8, 25.4, -7.3], target: [-122, 23.9, 0.7], fov: 46 },
        ],
      },
    ],
  },

  yirmiyahu_gate_sermon: {
    id: 'yirmiyahu_gate_sermon',
    title: { en: 'Yirmiyahu’s Temple Gate Sermon (“Heichal Hashem!”)', he: 'נאום ירמיהו בשער המקדש — ״היכל ה׳ המה״' },
    sourceBadge: { en: 'Yirmiyahu 7:1–15, 26:1–24', he: 'ירמיהו ז׳, א׳–ט״ו; כ״ו, א׳–כ״ד' },
    // Scene 4 stages the tribunal outside the Inner East Gate in the Great Court (x 29..36, floor 0.03), where judges may sit (Yoma 25a).
    scenes: [
      {
        id: 'yirmiyahu_gate_call',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: '“Do Not Trust in Deceitful Words”', he: '״אל תבטחו לכם אל דברי השקר״' },
        narration: {
          en: 'People come through the gate to bow before Hashem. Yirmiyahu stands at the gate and calls: “Improve your ways and your deeds. Do not trust in deceitful words, saying: The Temple of Hashem, the Temple of Hashem, the Temple of Hashem are these!”',
          he: 'העם באים בשער להשתחוות לה׳, וירמיהו עומד בשער בית ה׳ וקורא: ״היטיבו דרכיכם ומעלליכם… אל תבטחו לכם אל דברי השקר לאמר: היכל ה׳, היכל ה׳, היכל ה׳ המה!״',
        },
        citation: { en: 'Yirmiyahu 7:1–4', he: 'ירמיהו ז׳, א׳–ד׳' },
        sourceId: 'east_gate_bronze_doors',
        glide: [
          { t: 0, pos: [42, 8.5, 5], target: [24, 2.8, 0], fov: 52 },
          { t: 10, pos: [38, 6.6, 3.4], target: [24, 2.8, 0], fov: 48 },
        ],
      },
      {
        id: 'yirmiyahu_shiloh_warning',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: '“Go Now to My Place That Was in Shiloh”', he: '״לכו נא אל מקומי אשר בשילה״' },
        narration: {
          en: 'Yirmiyahu pleads for justice between one person and another, and for the stranger, the orphan and the widow. Then Hashem will let the people dwell in this place. He points north: “Go now to My place that was in Shiloh, where I first caused My Name to dwell, and see what I did to it.”',
          he: 'ירמיהו מבקש לעשות משפט בין איש לרעהו ולא לעשוק גר, יתום ואלמנה, ואז ישכין ה׳ את העם במקום הזה. הוא מצביע צפונה: ״כי לכו נא אל מקומי אשר בשילה, אשר שיכנתי שמי שם בראשונה, וראו את אשר עשיתי לו״.',
        },
        citation: { en: 'Yirmiyahu 7:5–14', he: 'ירמיהו ז׳, ה׳–י״ד' },
        sourceId: 'shiloh_stone_walls_curtains',
        glide: [
          { t: 0, pos: [40, 7.8, -4], target: [24, 2.8, 0], fov: 52 },
          { t: 10, pos: [36, 6.4, -3], target: [24, 2.9, 0], fov: 48 },
        ],
      },
      {
        id: 'yirmiyahu_confronted',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: 'They Seize the Prophet', he: '״ויתפשו אותו… לאמר מות תמות״' },
        narration: {
          en: 'At the start of King Yehoyakim’s reign, as Yirmiyahu concludes this warning in the court that this House may become like Shiloh, the priests, the false prophets and the people seize him and say that he must die. He answers: “I am in your hands. But know that Hashem truly sent me to you.”',
          he: 'בראשית ממלכת יהויקים, כאשר משלים ירמיהו את אזהרתו בחצר בית ה׳ שהבית הזה עלול להיות כשילה, תופסים אותו הכהנים, נביאי השקר והעם ואומרים: ״מות תמות״. הוא משיב: ״ואני הנני בידכם… כי באמת שלחני ה׳ אליכם״.',
        },
        citation: { en: 'Yirmiyahu 26:1–15', he: 'ירמיהו כ״ו, א׳–ט״ו' },
        sourceId: 'east_gate_bronze_doors',
        glide: [
          { t: 0, pos: [28.5, 5.3, 2.2], target: [17.6, 2.6, 0], fov: 50 },
          { t: 8, pos: [24.6, 4.7, 1.8], target: [17.6, 2.6, 0], fov: 50 },
        ],
      },
      {
        id: 'yirmiyahu_princes_shield',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Achikam ben Shaphan Protects Him', he: '״אך יד אחיקם בן שפן הייתה את ירמיהו״' },
        narration: {
          en: 'The princes of Yehudah come up to the entrance of the New Gate outside the inner court and sit to judge the case. They say: “This man does not deserve death, for he spoke to us in the name of Hashem.” Elders recall that Michah gave a warning like this, and King Chizkiyahu did not harm him but prayed to Hashem. Achikam ben Shaphan protects Yirmiyahu.',
          he: 'שרי יהודה עולים אל פתח שער ה׳ החדש שמחוץ לעזרה ויושבים לשפוט, ואומרים: ״אין לאיש הזה משפט מוות, כי בשם ה׳ דיבר אלינו״. הזקנים מזכירים שגם מיכה המורשתי ניבא כך, וחזקיהו המלך לא פגע בו אלא ירא את ה׳ וחילה את פניו. ״אך יד אחיקם בן שפן הייתה את ירמיהו״.',
        },
        citation: { en: 'Yirmiyahu 26:10, 16–24 · Michah 3:12', he: 'ירמיהו כ״ו, י׳, ט״ז–כ״ד · מיכה ג׳, י״ב' },
        sourceId: 'east_gate_bronze_doors',
        glide: [
          { t: 0, pos: [41, 8.2, 11], target: [31, 2.5, 0], fov: 54 },
          { t: 8, pos: [37.6, 6.6, 8.4], target: [31.6, 2.4, 0], fov: 52 },
        ],
      },
    ],
  },

  yechezkel_shechinah_ten_stages: {
    id: 'yechezkel_shechinah_ten_stages',
    title: { en: 'Yechezkel’s Vision of the Shechinah Departing in Ten Stages', he: 'עשר מסעות השכינה — חזון יחזקאל' },
    sourceBadge: { en: 'Rosh Hashanah 31a · Yechezkel 9–11 · Eichah Rabbah', he: 'ראש השנה ל״א ע״א · יחזקאל ט׳–י״א · איכה רבה' },
    // Only golden light is shown, never a figure. The camera keeps ahead of it in the first scene, so the light comes towards the viewer.
    // Rosh Hashanah 31a and Eichah Rabbah (Pesichta 25) list the ten stages in different orders. The eastern gate is in Yechezkel 10:19
    // and Eichah Rabbah, and the three and a half years are in Eichah Rabbah only.
    scenes: [
      {
        id: 'shechinah_keruv_threshold',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'From the Kapores to the Threshold', he: 'מן הכפורת אל מפתן הבית' },
        narration: {
          en: 'In Bavel, Yechezkel is shown the House in a prophetic vision, appearing here with its Cheruvim. The Sages teach that the Shechinah left it in ten stages. The glory of Hashem rises from above the Kapores to the Keruv, from one Keruv to the second Keruv, and from the Keruv to the threshold of the House. Here it is shown only as golden light.',
          he: 'יחזקאל הנביא רואה בבבל במראה הנבואה את בית המקדש על כרוביו. ״עשר מסעות נסעה שכינה״: מן הכפורת אל הכרוב, מכרוב לכרוב, ומן הכרוב אל מפתן הבית. ״וירם כבוד ה׳ מעל הכרוב על מפתן הבית״. כאן מוצג הדבר באור זהוב בלבד.',
        },
        citation: { en: 'Rosh Hashanah 31a · Yechezkel 8:3, 9:3, 10:4', he: 'ראש השנה ל״א ע״א · יחזקאל ח׳, ג׳; ט׳, ג׳; י׳, ד׳' },
        sourceId: 'solomon_cheruvim',
        glide: [
          { t: 0, pos: [-79, 6.2, 1.5], target: [-110, 5.4, 0], fov: 58 },
          { t: 10, pos: [-55, 6.8, 2.4], target: [-74, 6, 0], fov: 56 },
        ],
      },
      {
        id: 'shechinah_altar_court',
        era: 'bayis_rishon',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: 'From the Threshold to the Court and the Altar', he: 'ממפתן לחצר, ומחצר למזבח' },
        narration: {
          en: 'From the threshold the light goes out to the court, “and the court was filled with the brightness of the glory of Hashem.” From the court it moves to the stone Altar (called “the bronze Altar” in Yechezkel 9:2, inheriting Moshe’s altar’s name). At every stage it lingers, as if waiting for Israel to return.',
          he: 'מן המפתן יוצא האור אל החצר, ״והחצר מלאה את נוגה כבוד ה׳״, ומן החצר אל המזבח (הנקרא ביחזקאל ט׳, ב׳ ״מזבח הנחושת״ על שם מזבח משה). בכל מסע ומסע הוא מתעכב, כביכול ממתין לישראל שישובו.',
        },
        citation: { en: 'Rosh Hashanah 31a · Yechezkel 9:2, 10:4, 18', he: 'ראש השנה ל״א ע״א · יחזקאל ט׳, ב׳; י׳, ד׳, י״ח' },
        sourceId: 'rishon_bronze_altar',
        glide: [
          { t: 0, pos: [-22, 13, 34], target: [-46, 10, 0], fov: 56 },
          { t: 10, pos: [6, 20, 36], target: [-14, 15, 0], fov: 56 },
        ],
      },
      {
        id: 'shechinah_east_gate_wall',
        era: 'bayis_rishon',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'The Roof, the Wall and the Eastern Gate', he: 'הגג, החומה ושער בית ה׳ הקדמוני' },
        narration: {
          en: 'The Gemara continues: from the Altar to the roof, from the roof to the wall, and from the wall to the city. Yechezkel also sees the glory stand at the entrance of the eastern gate of the House. Stage after stage it leaves slowly, as one who does not want to go.',
          he: 'ממשיכה הגמרא: ״וממזבח לגג, ומגג לחומה, ומחומה לעיר״. יחזקאל רואה את הכבוד עומד גם ב״פתח שער בית ה׳ הקדמוני״. מסע אחר מסע, לאט לאט, כמי שאינו רוצה להיפרד.',
        },
        citation: { en: 'Rosh Hashanah 31a · Yechezkel 10:19 · Eichah Rabbah, Pesichta 25', he: 'ראש השנה ל״א ע״א · יחזקאל י׳, י״ט · איכה רבה, פתיחתא כ״ה' },
        sourceId: 'outer_wall',
        glide: [
          { t: 0, pos: [112, 38, -58], target: [-10, 20, 0], fov: 58 },
          { t: 10, pos: [118, 30, -42], target: [45, 16, 0], fov: 58 },
        ],
      },
      {
        id: 'shechinah_har_hazeisim',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: '“Return, O Straying Children!”', he: '״שובו בנים שובבים!״' },
        narration: {
          en: 'The glory of Hashem stands on the mountain east of the city, Har HaZeisim. Rabbi Yonasan teaches that the Shechinah waited there for three and a half years, hoping that Israel would return, while a heavenly voice called: “Return, O straying children!” The tenth journey continues from the mountain to the wilderness and ascends to its place. Yechezkel later sees the glory return from the east to the Third House. May it be soon, in our days!',
          he: '״ויעל כבוד ה׳ מעל תוך העיר, ויעמוד על ההר אשר מקדם לעיר״, הוא הר הזיתים. אמר רבי יונתן: שלוש שנים ומחצה ישבה שם השכינה, סבורה שמא ישראל יעשו תשובה, ובת קול מכרזת: ״שובו בנים שובבים!״ והמסע העשירי ממשיך מן ההר למדבר ועולה למקומו. ועתיד הכבוד לשוב מדרך הקדים אל הבית השלישי, במהרה בימינו, אמן!',
        },
        citation: { en: 'Yechezkel 11:23, 43:1–5 · Yirmiyahu 3:14 · Hoshea 5:15 · Eichah Rabbah, Pesichta 25', he: 'יחזקאל י״א, כ״ג; מ״ג, א׳–ה׳ · ירמיהו ג׳, י״ד · הושע ה׳, ט״ו · איכה רבה, פתיחתא כ״ה' },
        sourceId: 'har_habayis',
        glide: [
          { t: 0, pos: [95, 22, -26], target: [1640, 190, 0], fov: 56 },
          { t: 11, pos: [110, 28, -20], target: [1640, 195, 0], fov: 54 },
        ],
      },
    ],
  },

  zechariah_azarah: {
    id: 'zechariah_azarah',
    title: { en: 'Zechariah ben Yehoyada in the Azarah', he: 'זכריה בן יהוידע בעזרת בית ראשון' },
    sourceBadge: { en: 'Divrei HaYamim II 24:17–22 · Gittin 57b · Yerushalmi Ta’anis 4:5', he: 'דברי הימים ב׳ כ״ד, י״ז–כ״ב · גיטין נ״ז ע״ב · ירושלמי תענית ד׳, ה׳' },
    // The killing is told in one plain sentence and never shown: only a folded white priestly tunic and avnet lie on the stones.
    scenes: [
      {
        id: 'zechariah_stands_high',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: 'A Prophet Stands Above the People', he: '״ויעמוד מעל לעם״' },
        narration: {
          en: 'After Yehoyada HaKohen passes away, the officers of Yehudah win over King Yoash, and they leave the House of Hashem for idols. A spirit of prophecy comes upon Zechariah, the son of Yehoyada — Kohen, prophet and judge. He stands above the people and cries: “Why do you transgress the commandments of Hashem and will not succeed?”',
          he: 'אחרי מות יהוידע הכהן באים שרי יהודה אל המלך יואש והוא שומע להם, ״ויעזבו את בית ה׳״ ויעבדו אלילים. רוח נבואה לובשת את זכריה בן יהוידע — כהן, נביא ודיין — ״ויעמוד מעל לעם״. הוא קורא: ״למה אתם עוברים את מצוות ה׳ ולא תצליחו?״',
        },
        citation: { en: 'Divrei HaYamim II 24:17–20', he: 'דברי הימים ב׳ כ״ד, י״ז–כ׳' },
        sourceId: 'rishon_sanctuary_yatzia',
        glide: [
          { t: 0, pos: [15.5, 7.2, 13], target: [15, 2.8, 0], fov: 58 },
          { t: 10, pos: [15.5, 5.4, 9.5], target: [14.5, 2.8, 0], fov: 54 },
        ],
      },
      {
        id: 'zechariah_tense_court',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'shiloh_whisper',
        title: { en: 'The Kindness of Yehoyada Is Forgotten', he: '״ולא זכר יואש המלך החסד״' },
        narration: {
          en: 'The court falls silent. The officers conspire against Zechariah, and the king gives his word to them. As a child, Yoash was hidden in this House and crowned in this court by Yehoyada, Zechariah’s father. Now the king does not remember that kindness.',
          he: 'דממה יורדת על העזרה. השרים קושרים על זכריה, והמלך מסכים עימם. כאן, בבית הזה, הוחבא יואש בילדותו, וכאן המליך אותו יהוידע, אביו של זכריה. ״ולא זכר יואש המלך החסד אשר עשה יהוידע אביו עימו״.',
        },
        citation: { en: 'Divrei HaYamim II 24:21–22, 22:11–23:11', he: 'דברי הימים ב׳ כ״ד, כ״א–כ״ב; כ״ב, י״א–כ״ג, י״א' },
        sourceId: 'rishon_sanctuary_yatzia',
        glide: [
          { t: 0, pos: [8, 7.4, -12], target: [16, 2.5, 0], fov: 58 },
          { t: 8, pos: [6.4, 4.9, -6.8], target: [14, 3, 0.2], fov: 48 },
        ],
      },
      {
        id: 'zechariah_solemn_dusk',
        era: 'bayis_rishon',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: '“May Hashem See and Require It”', he: '״ירא ה׳ וידרוש״' },
        narration: {
          en: 'At the king’s command, on a day that was both Shabbos and Yom Kippur, Zechariah is killed in the court of the House of Hashem. His last words are: “May Hashem see and require it.” Evening comes over the quiet stones. A folded white priestly tunic and avnet are all that we show.',
          he: 'במצוות המלך, ביום שבת ויום הכיפורים, נהרג זכריה בחצר בית ה׳. ״וּכְמוֹתוֹ (ובשעת מותו) אמר: ירא ה׳ וידרוש״. הערב יורד על אבני הרצפה הדוממות. רק כתונת לבנה ואבנט מקופלים מוצגים כאן.',
        },
        citation: { en: 'Divrei HaYamim II 24:21–22 · Yerushalmi Ta’anis 4:5', he: 'דברי הימים ב׳ כ״ד, כ״א–כ״ב · ירושלמי תענית ד׳, ה׳' },
        sourceId: 'rishon_sanctuary_yatzia',
        glide: [
          { t: 0, pos: [16, 6.8, 9.5], target: [11.5, 1.3, 0], fov: 52 },
          { t: 10, pos: [15.5, 4.8, 7.0], target: [11.5, 1.0, 0], fov: 48 },
        ],
      },
      {
        id: 'zechariah_teshuvah_lesson',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Court Does Not Forget', he: 'דמו של זכריה וכוחה של תשובה' },
        narration: {
          en: 'The Gemara teaches that the blood of Zechariah did not rest in the Azarah until the destruction of the First Temple. Even Nevuzaradan, who destroyed it, was shaken by the weight of innocent blood, and he was moved to teshuvah, fleeing and converting. The story calls us to listen to rebuke, to remember kindness and to return to Hashem.',
          he: 'הגמרא מלמדת שדמו של זכריה לא נח בעזרה עד חורבן הבית הראשון. אפילו נבוזראדן, שהחריב את הבית, הזדעזע מחומרתו של דם נקי והרהר בתשובה, נמלט ונתגייר. הסיפור קורא לנו לשמוע תוכחה, לזכור חסד ולשוב אל ה׳.',
        },
        citation: { en: 'Gittin 57b · Sanhedrin 96b', he: 'גיטין נ״ז ע״ב · סנהדרין צ״ו ע״ב' },
        sourceId: 'rishon_sanctuary_yatzia',
        glide: [
          { t: 0, pos: [24, 10.5, -18], target: [10, 3.2, 0], fov: 60 },
          { t: 8, pos: [4.9, 5.3, -9.1], target: [16.1, 2.8, -5.5], fov: 46 },
        ],
      },
    ],
  },

  uziyahu_ketores: {
    id: 'uziyahu_ketores',
    title: { en: 'Uziyahu’s Ketores & Tzara’as in the Heichal', he: 'עוזיהו המלך — הקטורת והצרעת בהיכל' },
    sourceBadge: { en: 'Divrei HaYamim II 26:16–21 · Rashi Melachim II 15:5', he: 'דברי הימים ב׳ כ״ו, ט״ז–כ״א · רש״י מלכים ב׳ ט״ו, ה׳' },
    // The king faces west, so the camera of the third scene frames the golden altar (-96) and the king (-93) from the north-west.
    scenes: [
      {
        id: 'uziyahu_proud_approach',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'His Heart Was Lifted in Pride', he: '״וכחזקתו גבה ליבו״' },
        narration: {
          en: 'King Uziyahu of Yehudah has won wars, built towers and become famous far away. When he is strong, his heart becomes proud to his destruction. With an incense pan in his hand he walks past Yachin and Boaz to enter the Heichal and burn the Ketores himself, a service that belongs only to the Kohanim.',
          he: 'עוזיהו מלך יהודה ניצח במלחמות, בנה מגדלים, ושמו יצא למרחוק. ״וכחזקתו גבה ליבו עד להשחית״. מחתה בידו, והוא עובר בין יכין לבועז כדי להיכנס אל ההיכל ולהקטיר את הקטורת בעצמו, עבודה המסורה לכהנים בלבד.',
        },
        citation: { en: 'Divrei HaYamim II 26:6–16', he: 'דברי הימים ב׳ כ״ו, ו׳–ט״ז' },
        sourceId: 'rishon_yachin_boaz',
        glide: [
          { t: 0, pos: [-85.9, 13.6, 0], target: [-56.5, 3.9, 0], fov: 54 },
          { t: 8, pos: [-67.7, 5.4, 3.6], target: [-56.5, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'uziyahu_eighty_kohanim',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Eighty Kohanim Stand Before the King', he: '״לא לך עוזיהו להקטיר לה׳״' },
        narration: {
          en: 'Azaryahu, the Kohen Gadol, goes in after the king, and with him eighty brave Kohanim of Hashem. They stand up to Uziyahu and say: “It is not for you, Uziyahu, to burn incense to Hashem, but for the Kohanim, the sons of Aharon, who are sanctified for it. Leave the Mikdash, for you have trespassed!”',
          he: 'עזריהו הכהן הגדול בא אחרי המלך, ״ועימו כהנים לה׳ שמונים בני חיל״. הם עומדים מולו ואומרים: ״לא לך עוזיהו להקטיר לה׳, כי לכהנים בני אהרן המקודשים להקטיר. צא מן המקדש כי מעלת״.',
        },
        citation: { en: 'Divrei HaYamim II 26:17–18 · Bamidbar 17:5', he: 'דברי הימים ב׳ כ״ו, י״ז–י״ח · במדבר י״ז, ה׳' },
        sourceId: 'heichal',
        glide: [
          { t: 0, pos: [-75.5, 6.2, 7.2], target: [-82.5, 2.6, 0], fov: 58 },
          { t: 8, pos: [-97.8, 5.4, 7.9], target: [-89, 2.9, 0], fov: 46 },
        ],
      },
      {
        id: 'uziyahu_forehead_sign',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'celestial_fire',
        title: { en: 'Tzara’as on the King’s Forehead', he: '״והצרעת זרחה במצחו״' },
        narration: {
          en: 'Uziyahu becomes angry at the Kohanim, with the incense pan still in his hand. At that moment, in the House of Hashem beside the golden altar of the Ketores, tzara’as breaks out on his forehead. Azaryahu and all the Kohanim turn to him, and behold, he is struck with tzara’as on his forehead.',
          he: '״ויזעף עוזיהו, ובידו מקטרת להקטיר״. בעודו כועס על הכהנים, בבית ה׳ אצל מזבח הקטורת, ״והצרעת זרחה במצחו״. עזריהו וכל הכהנים פונים אליו, ״והנה הוא מצורע במצחו״.',
        },
        citation: { en: 'Divrei HaYamim II 26:19–20 · Rashi, Melachim II 15:5', he: 'דברי הימים ב׳ כ״ו, י״ט–כ׳ · רש״י, מלכים ב׳ ט״ו, ה׳' },
        sourceId: 'mizbeach_hazahav',
        glide: [
          { t: 0, pos: [-99, 4.8, -4.6], target: [-93.5, 2.6, 0], fov: 56 },
          { t: 10, pos: [-96.8, 3.8, -2.4], target: [-93, 3.1, 0], fov: 46 },
        ],
      },
      {
        id: 'uziyahu_hasty_exit',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: 'The King Hurries Out', he: '״וגם הוא נדחף לצאת״' },
        narration: {
          en: 'The Kohanim hurry the king out of the Mikdash, and he himself rushes to leave, because Hashem has struck him. He remains a metzora until the day of his death and lives in a separate house (Beis HaChofshis), while his son Yosam leads the people. Even a king must respect the boundary of the Kehunah.',
          he: 'הכהנים ממהרים להוציא את המלך מן המקדש, ״וגם הוא נדחף לצאת כי ניגעו ה׳״. עד יום מותו הוא מצורע ויושב ״בית החופשית״, ויותם בנו שופט את העם. גם מלך חייב לכבד את גבולות הכהונה.',
        },
        citation: { en: 'Divrei HaYamim II 26:20–21 · Melachim II 15:5', he: 'דברי הימים ב׳ כ״ו, כ׳–כ״א · מלכים ב׳ ט״ו, ה׳' },
        sourceId: 'rishon_bronze_altar',
        glide: [
          { t: 0, pos: [-29.5, 7.2, -13], target: [-36, 2.6, 0], fov: 54 },
          { t: 10, pos: [-33.5, 6.2, -16], target: [-31.5, 2.6, 0], fov: 54 },
        ],
      },
    ],
  },

  yeshayahu_heichal_vision: {
    id: 'yeshayahu_heichal_vision',
    title: { en: 'Yeshayahu’s Vision in the Heichal', he: 'חזון ישעיהו הנביא בהיכל' },
    sourceBadge: { en: 'Yeshayahu 6:1–8 · Yevamos 49b', he: 'ישעיהו ו׳, א׳–ח׳ · יבמות מ״ט ע״ב' },
    // The whole story is a prophetic vision, not a physical entry into the Heichal. The Seraphim appear only as light and smoke.
    scenes: [
      {
        id: 'yeshayahu_year_uziyahu',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'celestial_fire',
        title: { en: 'In the Year of King Uziyahu’s Death', he: '״בשנת מות המלך עוזיהו״' },
        narration: {
          en: 'In the year of King Uziyahu’s death, Yeshayahu is shown the Heichal in a prophetic vision. Rashi explains that this was the year the king was struck with tzara’as. Light fills the gilded hall, and His radiance fills the Sanctuary. Yeshayahu stands in awe, facing the golden altar and the Paroches.',
          he: '״בשנת מות המלך עוזיהו״ נראה ההיכל לישעיהו במראה הנבואה. רש״י מפרש שזו השנה שבה נצטרע המלך. אור ממלא את ההיכל המצופה זהב, וכבוד ה׳ ממלא את הבית, ״ושוליו מלאים את ההיכל״. ישעיהו עומד ביראה, ופניו אל מזבח הזהב ואל הפרוכת.',
        },
        citation: { en: 'Yeshayahu 6:1 with Rashi · Yevamos 49b', he: 'ישעיהו ו׳, א׳ ורש״י שם · יבמות מ״ט ע״ב' },
        sourceId: 'heichal',
        glide: [
          { t: 0, pos: [-71.2, 6.2, 2.0], target: [-92, 3.4, 0], fov: 50 },
          { t: 11, pos: [-72.0, 5.8, 2.0], target: [-92, 3.6, 0], fov: 50 },
        ],
      },
      {
        id: 'yeshayahu_kadosh_smoke',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: '“Kadosh, Kadosh, Kadosh”', he: '״קדוש, קדוש, קדוש״' },
        narration: {
          en: 'Yeshayahu hears the Seraphim call to one another: “Kadosh, Kadosh, Kadosh… the whole earth is full of His glory.” “The posts of the threshold shook at the sound of the calling, and the House filled with smoke.” We show this only through light and smoke.',
          he: 'ישעיהו שומע את השרפים קוראים זה אל זה: ״קדוש, קדוש, קדוש… מלוא כל הארץ כבודו״. ״וינועו אמות הסיפים מקול הקורא, והבית יימלא עשן״. כאן מוצג המראה באור ובעשן בלבד.',
        },
        citation: { en: 'Yeshayahu 6:2–4', he: 'ישעיהו ו׳, ב׳–ד׳' },
        sourceId: 'mizbeach_hazahav',
        glide: [
          { t: 0, pos: [-70.8, 5.2, -3.2], target: [-89, 3.2, 0], fov: 58 },
          { t: 11, pos: [-70.2, 5.2, -3.2], target: [-86, 2.8, 0], fov: 62 },
        ],
      },
      {
        id: 'yeshayahu_glowing_coal',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'The Glowing Coal From the Altar', he: '״ובידו רצפה… מעל המזבח״' },
        narration: {
          en: 'Yeshayahu says: “I am a man of unclean lips, and I dwell among a people of unclean lips.” In the vision, a glowing coal taken with tongs from the outer altar in the Azarah (per Rashi) enters and touches his mouth, and he is told: “Your iniquity is removed, and your sin is atoned for.” Now he is ready for his mission.',
          he: 'ישעיהו אומר: ״איש טמא שפתיים אנוכי, ובתוך עם טמא שפתיים אנוכי יושב״. במראה הנבואה מובאת רצפה, גחלת לוהטת שניטלה במלקחיים מעל המזבח שבעזרה (כדברי רש״י), ונכנסת אל פיו, ונאמר לו: ״וסר עוונך וחטאתך תכופר״. עתה הוא מוכן לשליחותו.',
        },
        citation: { en: 'Yeshayahu 6:5–7 with Rashi', he: 'ישעיהו ו׳, ה׳–ז׳ ורש״י שם' },
        sourceId: 'rishon_bronze_altar',
        glide: [
          { t: 0, pos: [-83.5, 4.4, 9.1], target: [-81, 2.8, 0], fov: 66 },
          { t: 11, pos: [-84.5, 4.0, 7.6], target: [-82, 2.9, 0], fov: 62 },
        ],
      },
      {
        id: 'yeshayahu_hineni',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: '“Here I Am; Send Me!”', he: '״הנני שלחני״' },
        narration: {
          en: 'Yeshayahu hears the call: “Whom shall I send, and who will go for us?” He answers at once: “Hineni, shlacheni!” — “Here I am; send me!” Around him stand the ten golden Menoros and ten golden Shulchanos that Shlomo made, with those of Moshe between them.',
          he: 'ישעיהו שומע את הקריאה: ״את מי אשלח ומי ילך לנו״, ומיד הוא עונה: ״הנני שלחני״. סביבו עומדים עשר מנורות הזהב ועשרת שולחנות הזהב שעשה שלמה, ושל משה ביניהם.',
        },
        citation: { en: 'Yeshayahu 6:8 · Divrei HaYamim II 4:7–8 · Menachos 98b–99a', he: 'ישעיהו ו׳, ח׳ · דברי הימים ב׳ ד׳, ז׳–ח׳ · מנחות צ״ח ע״ב–צ״ט ע״א' },
        sourceId: 'rishon_ten_menoros_shulchanos',
        glide: [
          { t: 0, pos: [-112.2, 8.2, 0.8], target: [-95, 2.8, 0], fov: 68 },
          { t: 8, pos: [-93.6, 5.4, 1.2], target: [-81.9, 2.8, 0], fov: 46 },
        ],
      },
    ],
  },

  chizkiyahu_sancheriv: {
    id: 'chizkiyahu_sancheriv',
    title: { en: 'Chizkiyahu Spreading Sancheriv’s Letter Before Hashem', he: 'חזקיהו פורש את איגרת סנחריב לפני ה׳' },
    sourceBadge: { en: 'Melachim II 19 · Yeshayahu 37 · Sanhedrin 94a–95b · Pesachim 117a', he: 'מלכים ב׳ י״ט · ישעיהו ל״ז · סנהדרין צ״ד ע״א–צ״ה ע״ב · פסחים קי״ז ע״א' },
    scenes: [
      {
        id: 'chizkiyahu_scroll',
        era: 'bayis_rishon',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ruin_wind',
        title: { en: 'King Chizkiyahu Goes Up to the House of Hashem', he: 'חזקיהו עולה אל בית ה׳' },
        narration: {
          en: 'Sancheriv, king of Ashur, has captured the fortified cities of Yehudah and now threatens Jerusalem. His messengers bring King Chizkiyahu a mocking letter: “Do not let your G-d in whom you trust deceive you.” Chizkiyahu reads it, rents his clothes and puts on sackcloth, and goes up to the House of Hashem with the letter in his hands.',
          he: 'סנחריב מלך אשור תפס את ערי יהודה הבצורות, ועתה הוא מאיים על ירושלים. שליחיו מביאים לחזקיהו איגרת של חירופים: ״אל ישיאך אלוקיך אשר אתה בוטח בו״. חזקיהו קורא אותה, קורע בגדיו ומתכסה בשק, ועולה אל בית ה׳ והאיגרת בידיו.',
        },
        citation: { en: 'Melachim II 18:13, 19:1, 19:9–14 · Yeshayahu 37:1, 37:9–14', he: 'מלכים ב׳ י״ח, י״ג; י״ט, א׳, ט׳–י״ד · ישעיהו ל״ז, א׳, ט׳–י״ד' },
        sourceId: 'rishon_yachin_boaz',
        glide: [
          { t: 0, pos: [-2, 15.6, 31.1], target: [15.9, 3.8, 0], fov: 54 },
          { t: 8, pos: [5.3, 5.8, 9.6], target: [15.9, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'chizkiyahu_spread_letter',
        era: 'bayis_rishon',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'He Spreads the Letter Before Hashem', he: '״ויפרשהו חזקיהו לפני ה׳״' },
        narration: {
          en: 'Chizkiyahu spreads the letter out before Hashem and prays: “Incline Your ear, Hashem, and hear. Open Your eyes, Hashem, and see. And now, Hashem our G-d, save us from his hand, so that all the kingdoms of the earth may know that You alone are Hashem.”',
          he: 'חזקיהו פורש את האיגרת לפני ה׳ ומתפלל: ״הטה ה׳ אוזנך ושמע, פקח ה׳ עיניך וראה״. הוא מבקש: ״ועתה ה׳ אלוקינו הושיענו נא מידו, ויידעו כל ממלכות הארץ כי אתה ה׳ אלוקים לבדך״.',
        },
        citation: { en: 'Melachim II 19:14–19 · Yeshayahu 37:14–20', he: 'מלכים ב׳ י״ט, י״ד–י״ט · ישעיהו ל״ז, י״ד–כ׳' },
        sourceId: 'rishon_yachin_boaz',
        glide: [
          { t: 0, pos: [-3.6, 13.6, 21.9], target: [16.1, 3.9, 0], fov: 54 },
          { t: 8, pos: [5.9, 5.3, 5.9], target: [16.1, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'chizkiyahu_yeshayahu',
        era: 'bayis_rishon',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'The Answer Through Yeshayahu', he: '״וגנותי על העיר הזאת להושיעה״' },
        narration: {
          en: 'The answer of Hashem comes to Chizkiyahu through the prophet Yeshayahu ben Amotz: the king of Ashur “shall not come into this city, and he shall not shoot an arrow there. I will shield this city to save it, for My sake and for the sake of David My servant.”',
          he: 'תשובת ה׳ באה אל חזקיהו ביד ישעיהו בן אמוץ הנביא: מלך אשור ״לא יבוא אל העיר הזאת ולא יורה שם חץ״. ״וגנותי על העיר הזאת להושיעה, למעני ולמען דוד עבדי״.',
        },
        citation: { en: 'Melachim II 19:20–34 · Yeshayahu 37:21–35', he: 'מלכים ב׳ י״ט, כ׳–ל״ד · ישעיהו ל״ז, כ״א–ל״ה' },
        sourceId: 'rishon_yachin_boaz',
        glide: [
          { t: 0, pos: [23.5, 7.6, -15], target: [16.5, 2.5, 0], fov: 58 },
          { t: 10, pos: [22.5, 6.2, -12], target: [16.5, 2.5, 0], fov: 54 },
        ],
      },
      {
        id: 'chizkiyahu_deliverance',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: 'Jerusalem Is Saved in One Night', he: '״ויהי בלילה ההוא״' },
        narration: {
          en: 'On the night of Pesach, “an angel of Hashem went out and struck the camp of Ashur,” and in the morning the siege is over. Sancheriv returns to Nineveh. The Gemara counts Chizkiyahu and his companions among those who said Hallel, when Sancheriv stood against them. The people gather in Ezras Yisrael and give thanks.',
          he: 'בליל פסח, ״ויהי בלילה ההוא ויצא מלאך ה׳ ויך במחנה אשור״. בבוקר אין עוד מצור, וסנחריב שב לנינוה. הגמרא מונה את חזקיהו וסיעתו עם אומרי ההלל, ״כשעמד עליהם סנחריב״. העם מתאסף בעזרת ישראל ומודה לה׳.',
        },
        citation: { en: 'Melachim II 19:35–36 · Sanhedrin 95b · Pesachim 117a', he: 'מלכים ב׳ י״ט, ל״ה–ל״ו · סנהדרין צ״ה ע״ב · פסחים קי״ז ע״א' },
        sourceId: 'broad_wall',
        glide: [
          { t: 0, pos: [24, 14, -28], target: [14, 3.2, 0], fov: 64 },
          { t: 9, pos: [4.2, 5.3, -5], target: [15.4, 2.8, -1.3], fov: 46 },
        ],
      },
    ],
  },

  chizkiyahu_great_pesach: {
    id: 'chizkiyahu_great_pesach',
    title: { en: 'Chizkiyahu’s Great Pesach & Cleansing the Temple', he: 'טיהור המקדש והפסח הגדול של חזקיהו' },
    sourceBadge: { en: 'Divrei HaYamim II 29–30 · Sanhedrin 12a–b', he: 'דברי הימים ב׳ כ״ט–ל׳ · סנהדרין י״ב ע״א–ע״ב' },
    // Only Kohanim entered the House to purify it, and the Levi’im carried out what they removed (Divrei HaYamim II 29:16).
    // The trumpets belong to the Kohanim, and the harps, lyres and cymbals to the Levi’im (29:25–26).
    scenes: [
      {
        id: 'chizkiyahu_open_doors',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'The Doors Are Opened Again', he: '״פתח את דלתות בית ה׳ ויחזקם״' },
        narration: {
          en: 'King Achaz had shut the doors of the House of Hashem. In the first month of the first year of his reign, his son Chizkiyahu opens them and repairs them. He gathers the Kohanim and the Levi’im and says: “Sanctify yourselves now, and sanctify the House of Hashem.”',
          he: 'המלך אחז סגר את דלתות בית ה׳. בשנה הראשונה למלכותו, בחודש הראשון, חזקיהו בנו ״פתח את דלתות בית ה׳ ויחזקם״. הוא אוסף את הכהנים ואת הלוויים ואומר: ״עתה התקדשו, וקדשו את בית ה׳״.',
        },
        citation: { en: 'Divrei HaYamim II 28:24, 29:3–11', he: 'דברי הימים ב׳ כ״ח, כ״ד; כ״ט, ג׳–י״א' },
        sourceId: 'heichal_doors',
        glide: [
          { t: 0, pos: [-5.2, 13.6, -21.9], target: [14.5, 3.9, 0], fov: 54 },
          { t: 8, pos: [4.3, 5.4, -5.9], target: [14.5, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'chizkiyahu_cleanse_house',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Sixteen Days of Cleansing', he: '״וביום שישה עשר לחודש הראשון כילו״' },
        narration: {
          en: 'The work takes sixteen days. The Kohanim go into the House to purify it and bring everything impure out to the court, and the Levi’im carry it away to Nachal Kidron. They cleanse the Altar, the Shulchan and all their vessels, and they restore the vessels that Achaz had cast aside. The scene is set beside Yam Shel Shlomo.',
          he: 'שישה עשר יום נמשכת המלאכה. הכהנים באים אל פנים הבית לטהר ומוציאים את הטומאה לחצר, והלוויים נושאים אותה אל נחל קדרון. הם מטהרים את המזבח, את השולחן ואת כל כליהם, ומתקינים את הכלים שהזניח אחז. המעמד מוצג ליד ים של שלמה.',
        },
        citation: { en: 'Divrei HaYamim II 29:12–19', he: 'דברי הימים ב׳ כ״ט, י״ב–י״ט' },
        sourceId: 'rishon_yam_shel_shlomo',
        glide: [
          { t: 0, pos: [-24, 8, 22], target: [-34, 3.4, 36], fov: 56 },
          { t: 10, pos: [-26, 6.2, 21.5], target: [-32.5, 3.1, 35], fov: 56 },
        ],
      },
      {
        id: 'chizkiyahu_runners_iyar',
        era: 'bayis_rishon',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'bikkurim_flute',
        title: { en: 'Letters to All Israel', he: '״וילכו הרצים באיגרות״' },
        narration: {
          en: 'Not enough Kohanim have sanctified themselves, and the people have not yet gathered. So the king and the assembly decide to keep the Pesach in the second month. The Gemara discusses how Chizkiyahu adjusted the calendar that year. Runners carry his letters from Be’er Sheva to Dan: “Return to Hashem!” Some mock them, but others humble themselves and come to Jerusalem.',
          he: 'הכהנים לא התקדשו די הצורך והעם עוד לא נאסף, ולכן נועצים המלך והקהל לעשות את הפסח בחודש השני. הגמרא דנה בעיבור השנה של חזקיהו. הרצים יוצאים באיגרות המלך ״מבאר שבע ועד דן״: ״בני ישראל, שובו אל ה׳״. יש הלועגים להם, ויש הנכנעים ובאים לירושלים.',
        },
        citation: { en: 'Divrei HaYamim II 30:1–12 · Sanhedrin 12a–b', he: 'דברי הימים ב׳ ל׳, א׳–י״ב · סנהדרין י״ב ע״א–ע״ב' },
        sourceId: 'pesach_sheni_rite',
        glide: [
          { t: 0, pos: [52, 10.5, 14], target: [26, 2.8, -1], fov: 50 },
          { t: 8, pos: [44.2, 7.1, 10], target: [24.2, 2.8, -1.5], fov: 46 },
        ],
      },
      {
        id: 'chizkiyahu_fourteen_days',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: 'Seven Days Become Fourteen', he: '״ותהי שמחה גדולה בירושלים״' },
        narration: {
          en: 'For seven days the people keep the festival with great joy. The Levi’im play harps, lyres and cymbals on the Duchan, and the Kohanim sound the trumpets. Then the whole assembly decides to celebrate seven days more. “There was great joy in Jerusalem, for since the days of Shlomo there had been nothing like this in Jerusalem.”',
          he: 'שבעת ימים חוגג העם בשמחה גדולה. הלוויים מנגנים בנבלים, בכינורות ובמצלתיים על הדוכן, והכהנים תוקעים בחצוצרות. אז נועצים כל הקהל ״לעשות שבעת ימים אחרים״. ״ותהי שמחה גדולה בירושלים, כי מימי שלמה בן דוד מלך ישראל לא כזאת בירושלים״.',
        },
        citation: { en: 'Divrei HaYamim II 29:25–26, 30:21–27', he: 'דברי הימים ב׳ כ״ט, כ״ה–כ״ו; ל׳, כ״א–כ״ז' },
        sourceId: 'musical_instruments',
        glide: [
          { t: 0, pos: [24, 14, -28], target: [14, 3.2, 0], fov: 64 },
          { t: 9, pos: [4.3, 5.4, -5.9], target: [14.5, 2.8, 0], fov: 46 },
        ],
      },
    ],
  },

  ezra_foundation: {
    id: 'ezra_foundation',
    title: { en: 'Weeping & Shouting at the Second Temple Foundation', he: 'בכי הזקנים ותרועת השמחה ביסוד הבית השני' },
    sourceBadge: { en: 'Ezra 3:1–13 · Chaggai 2:1–9', he: 'עזרא ג׳, א׳–י״ג · חגי ב׳, א׳–ט׳' },
    scenes: [
      {
        id: 'ezra_altar',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: 'The Altar Is Rebuilt on Its Place', he: '״ויכינו המזבח על מכונתיו״' },
        narration: {
          en: 'In Tishrei those who returned from Bavel gather in Yerushalayim as one. Yehoshua ben Yehotzadak the Kohen Gadol, called Yeshua in Ezra, and Zerubavel build the altar on its exact place and renew the daily offerings. The Heichal has not yet been founded. The House behind the altar shows what will rise.',
          he: 'בחודש השביעי נאספים עולי בבל ״כאיש אחד אל ירושלים״. יהושע בן יהוצדק הכהן הגדול, הנקרא בעזרא ישוע, וזרובבל בונים את המזבח במקומו המכוון ומחדשים את קורבנות התמיד. היכל ה׳ עוד לא יוסד, והבית הנראה מאחורי המזבח מראה את אשר ייבנה.',
        },
        citation: { en: 'Ezra 3:1–6 · Zevachim 62a', he: 'עזרא ג׳, א׳–ו׳ · זבחים ס״ב ע״א' },
        sourceId: 'ezra_altar_expansion',
        glide: [
          { t: 0, pos: [24, 31, -18], target: [-6, 23, 0], fov: 56 },
          { t: 9, pos: [13.5, 19.6, -12], target: [7.4, 17.3, 0.2], fov: 52 },
        ],
      },
      {
        id: 'ezra_trumpets',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'shofar_fanfare',
        title: { en: 'Trumpets and Cymbals at the Foundation', he: 'חצוצרות ומצלתיים ביסוד ההיכל' },
        narration: {
          en: 'In the second month of the second year, the builders lay the foundation of the Heichal. The Kohanim stand in their garments with trumpets, and the Levi’im, the sons of Asaf, with cymbals. They sing: “For He is good, for His kindness to Israel is forever.”',
          he: 'בשנה השנית לבואם, בחודש השני, מייסדים הבונים את היכל ה׳. הכהנים עומדים מלובשים בחצוצרות והלוויים בני אסף במצלתיים, ועונים בהלל ובהודות: ״כי טוב כי לעולם חסדו על ישראל״.',
        },
        citation: { en: 'Ezra 3:8–11', he: 'עזרא ג׳, ח׳–י״א' },
        sourceId: 'ezra_foundation_tears_joy',
        glide: [
          { t: 0, pos: [23.5, 24, 23], target: [5, 18.5, 2], fov: 56 },
          { t: 11, pos: [19.5, 20.5, 13], target: [6.5, 18.2, 4], fov: 52 },
        ],
      },
      {
        id: 'ezra_tears_joy',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: 'Weeping and Joy Heard as One Sound', he: 'קול הבכי וקול השמחה מתערבים יחד' },
        narration: {
          en: 'Many elders who saw the First House weep aloud when this House is founded. Many others raise their voices in shouts of joy. The people cannot tell the sound of the joyful shouting from the sound of the weeping, and the sound is heard far away.',
          he: 'רבים מן הזקנים שראו את הבית הראשון בוכים בקול גדול, ורבים מרימים קול בתרועת שמחה. ״ואין העם מכירים קול תרועת השמחה לקול בכי העם״, והקול נשמע עד למרחוק.',
        },
        citation: { en: 'Ezra 3:12–13', he: 'עזרא ג׳, י״ב–י״ג' },
        sourceId: 'ezra_foundation_tears_joy',
        glide: [
          { t: 0, pos: [4.2, 22.0, -2.2], target: [19.5, 15.0, -4.0], fov: 64 },
          { t: 9, pos: [4.6, 19.7, -11.8], target: [17.7, 16.3, 0], fov: 46 },
        ],
      },
      {
        id: 'ezra_chaggai',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: '“Greater Shall Be the Glory of This Last House”', he: '״גדול יהיה כבוד הבית הזה האחרון״' },
        narration: {
          en: 'Years later, when the work has begun again, Chaggai HaNavi asks: “Who among you saw this House in its first glory?” He strengthens the people and promises in the name of Hashem: “Greater shall be the glory of this last House than the first, and in this place I will give peace.”',
          he: 'שנים אחר כך, כשהתחדשה המלאכה, שואל חגי הנביא: ״מי בכם הנשאר אשר ראה את הבית הזה בכבודו הראשון?״ הוא מחזק את העם ומבטיח בשם ה׳: ״גדול יהיה כבוד הבית הזה האחרון מן הראשון, ובמקום הזה אתן שלום״.',
        },
        citation: { en: 'Chaggai 2:1–9 · Bava Basra 3a–b', he: 'חגי ב׳, א׳–ט׳ · בבא בתרא ג׳ ע״א–ע״ב' },
        sourceId: 'ezra_sixty_sanctuary',
        glide: [
          { t: 0, pos: [19.5, 19.2, 8.5], target: [13.5, 16.6, -2.0], fov: 58 },
          { t: 11, pos: [22.5, 37, 26], target: [-48, 42, 0], fov: 58 },
        ],
      },
    ],
  },

  shimon_alexander: {
    id: 'shimon_alexander',
    title: { en: 'Shimon HaTzaddik & Alexander the Great', he: 'שמעון הצדיק ואלכסנדר מוקדון' },
    sourceBadge: { en: 'Yoma 69a (25 Teves) · Megillas Ta’anis (21 Kislev)', he: 'יומא ס״ט ע״א (כ״ה בטבת) · מגילת תענית (כ״א בכסלו)' },
    // Yoma 69a places the meeting at Antipatris. The model stages it on the eastern esplanade, and the narration says so.
    // The boys named Alexander and the visit to the House come from Sefer Yosippon, not from Yoma 69a.
    scenes: [
      {
        id: 'shimon_alex_march',
        era: 'bayis_sheni_ezra',
        lighting: 'twilight',
        durationSec: 11,
        audioCue: 'ketores_hush',
        title: { en: 'Torches Through the Night', he: 'אבוקות של אור כל הלילה' },
        narration: {
          en: 'The Kutim have asked Alexander of Macedon for permission to destroy the House of Hashem. Shimon HaTzaddik puts on the Bigdei Kehunah and goes out to meet him with leaders of Israel, “with blazing torches in their hands,” walking all night until dawn. The Gemara places this journey on the road to Antipatris; here it is shown on the eastern approach to Har HaBayis.',
          he: 'הכותים מבקשים מאלכסנדר מוקדון רשות להחריב את בית אלוקינו. שמעון הצדיק לובש בגדי כהונה ויוצא לקראתו עם יקירי ישראל, ״ואבוקות של אור בידיהם״. כל הלילה הם הולכים, עד שעלה עמוד השחר. לפי הגמרא הלכו בדרך לאנטיפטרס, וכאן מוצג המסע ברחבה שממזרח להר הבית.',
        },
        citation: { en: 'Yoma 69a', he: 'יומא ס״ט ע״א' },
        sourceId: 'bigdei_kehunah_maintenance',
        glide: [
          { t: 0, pos: [231, 6.5, 13], target: [206, 2.4, 0], fov: 52 },
          { t: 8, pos: [218.5, 4.4, 5.4], target: [207.5, 2.7, -0.4], fov: 46 },
        ],
      },
      {
        id: 'shimon_alex_bows',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'shofar_fanfare',
        title: { en: 'Alexander Steps Down From His Chariot', he: '״ירד ממרכבתו והשתחווה לפניו״' },
        narration: {
          en: 'The sun rises as the two groups meet. When Alexander sees Shimon HaTzaddik, he steps down from his chariot and bows before him. The Gemara places this meeting at Antipatris. Here it is shown on the eastern approach to Har HaBayis.',
          he: 'עם זריחת החמה נפגשים אלו באלו. כיוון שרואה אלכסנדר את שמעון הצדיק, הוא יורד ממרכבתו ומשתחווה לפניו. לפי הגמרא אירעה הפגישה באנטיפטרס, וכאן היא מוצגת ברחבה שממזרח למקדש.',
        },
        citation: { en: 'Yoma 69a', he: 'יומא ס״ט ע״א' },
        sourceId: 'kohen_gadol',
        glide: [
          { t: 0, pos: [220, 8.8, -26], target: [211, 2.2, 0], fov: 58 },
          { t: 8, pos: [216.4, 3.8, -7.9], target: [207.6, 1.2, 0], fov: 46 },
        ],
      },
      {
        id: 'shimon_alex_vision',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 11,
        audioCue: 'levitical_choir',
        title: { en: '“His Likeness Wins My Battles Before Me”', he: '״דמות דיוקנו של זה מנצחת לפניי״' },
        narration: {
          en: 'The officers ask: “Should a great king like you bow to this Jew?” Alexander answers that the likeness of this man goes before him and wins his battles. He asks Shimon HaTzaddik why he has come, and hears that the House they want to destroy is where Israel prays for you and for your kingdom, that it not be destroyed — will they mislead you to destroy it?',
          he: 'שואלים אותו: ״מלך שכמותך ישתחווה ליהודי זה?״ ומשיב אלכסנדר: ״דמות דיוקנו של זה מנצחת לפניי בבית מלחמתי״. הוא שואל למה באו, ומשיבים לו: בית שמתפללים בו עליך ועל מלכותך שלא תיחרב, יתעוך להחריבו?',
        },
        citation: { en: 'Yoma 69a', he: 'יומא ס״ט ע״א' },
        sourceId: 'kohen_gadol',
        glide: [
          { t: 0, pos: [236, 8.2, -15], target: [214, 2.8, 0.5], fov: 54 },
          { t: 8, pos: [218.2, 5.7, -11.3], target: [210, 2.8, 0], fov: 46 },
        ],
      },
      {
        id: 'shimon_alex_peace',
        era: 'bayis_sheni_ezra',
        lighting: 'midday',
        durationSec: 11,
        audioCue: 'geulah_chorus',
        title: { en: 'The House Stands in Peace', he: 'הבית עומד בשלום' },
        narration: {
          en: 'The plan to destroy the House is cancelled, and the day is recorded in Megillas Ta’anis as a day of joy. Sefer Yosippon tells that Alexander came to see the House and asked for a statue of himself there. The Kohen Gadol refused, and promised that the boys born to the Kohanim that year would be named Alexander.',
          he: 'העצה להחריב את הבית בטלה, והיום נקבע במגילת תענית ליום שמחה. בספר יוסיפון מסופר שאלכסנדר בא לראות את הבית וביקש להעמיד בו את צלמו. הכהן הגדול סירב, והבטיח שכל הבנים שייוולדו לכהנים באותה שנה ייקראו אלכסנדר על שמו.',
        },
        citation: { en: 'Yoma 69a · Megillas Ta’anis · Sefer Yosippon · Keilim 1:8', he: 'יומא ס״ט ע״א · מגילת תענית · ספר יוסיפון · כלים א׳, ח׳' },
        sourceId: 'sheni_soreg_chel',
        glide: [
          { t: 0, pos: [217, 7.2, -16], target: [198, 3.0, 0], fov: 56 },
          { t: 8, pos: [206.2, 5.4, -5.9], target: [196, 2.8, 0], fov: 46 },
        ],
      },
    ],
  },
} satisfies Record<string, TanachStorySpec>;
