/**
 * Nine more live 3D stories of the early eras: the Mishkan, Shiloh, the First Temple and the return from Bavel.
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
          { t: 11, pos: [-19, 6.0, 12], target: [-34.5, 2.3, 0], fov: 50 },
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
          en: 'Moshe tells Betzalel to make an Aron, vessels and a Mishkan. Betzalel asks: “A person builds a house and then brings vessels into it. Where shall I put the vessels that I make?” With Oholiav he shows Moshe the Yerios, woven of techeiles, argaman, tola’as shani and linen, with no gold thread.',
          he: 'משה אומר לבצלאל לעשות ארון, כלים ומשכן. שואל בצלאל: ״מנהגו של עולם, אדם בונה בית ואחר כך מכניס לתוכו כלים״. הוא ואהליאב מראים למשה את היריעות, מעשה חושב של תכלת, ארגמן, תולעת שני ושש, בלי חוטי זהב.',
        },
        citation: { en: 'Shemos 35:30–35 · 36:8 · Berachos 55a · Yoma 72b', he: 'שמות ל״ה, ל׳–ל״ה · ל״ו, ח׳ · ברכות נ״ה ע״א · יומא ע״ב ע״ב' },
        sourceId: 'mishkan_roof_drapery',
        glide: [
          { t: 0, pos: [-64, 7.0, 6], target: [-70, 2.5, -9], fov: 50 },
          { t: 11, pos: [-67.5, 5.0, 1.5], target: [-70.5, 2.5, -9.6], fov: 48 },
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
          { t: 11, pos: [-91, 7.4, 21], target: [-106, 4.0, 8.2], fov: 52 },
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
        sourceId: 'mishkan_tent_roof',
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
          { t: 11, pos: [-70, 8.2, 13], target: [-92, 3.0, 0], fov: 48 },
        ],
      },
      {
        id: 'eighth_avodah',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 14,
        audioCue: 'ketores_hush',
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
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: 'Aharon Raises His Hands and Blesses the People', he: '״וישא אהרן את ידיו אל העם ויברכם״' },
        narration: {
          en: 'When the offerings are complete, Aharon raises his hands toward the people and blesses them. He and Moshe enter Ohel Moed. They come out and bless the people together: “May the Shechinah rest upon the work of your hands.”',
          he: 'בסיום הקורבנות נושא אהרן את ידיו אל העם ומברכם. אחר כך נכנסים משה ואהרן אל אוהל מועד, יוצאים ומברכים יחד את העם: ״יהי רצון שתשרה שכינה במעשה ידיכם״.',
        },
        citation: { en: 'Vayikra 9:22–23 · Rashi 9:23', he: 'ויקרא ט׳, כ״ב–כ״ג · רש״י ט׳, כ״ג' },
        sourceId: 'avodah_birchas_kohanim',
        glide: [
          { t: 0, pos: [-77, 7.2, 11], target: [-95, 4.0, 0], fov: 50 },
          { t: 11, pos: [-81, 5.8, 6], target: [-95, 3.4, 0], fov: 46 },
        ],
      },
      {
        id: 'eighth_fire',
        era: 'mishkan',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'celestial_fire',
        title: { en: 'Fire Comes Forth From Before Hashem', he: '״ותצא אש מלפני ה׳״' },
        narration: {
          en: 'Fire comes forth from before Hashem and consumes the offerings on the altar. All the people see it, sing out and fall on their faces. The cloud covers Ohel Moed, and the glory of Hashem fills the Mishkan.',
          he: 'אש יוצאת מלפני ה׳ ואוכלת את הקורבנות שעל המזבח. ״וירא כל העם וירונו ויפלו על פניהם״. הענן מכסה את אוהל מועד, וכבוד ה׳ מלא את המשכן.',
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
    sourceBadge: { en: 'Vayikra 10:1–7 · Zevachim 115b', he: 'ויקרא י׳, א׳–ז׳ · זבחים קט״ו ע״ב' },
    scenes: [
      {
        id: 'nadav_pans',
        era: 'mishkan',
        lighting: 'tamid_morning',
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
          { t: 0, pos: [-80, 6.0, 10.5], target: [-94.5, 3.0, 0], fov: 50 },
          { t: 11, pos: [-85, 4.8, 8], target: [-95, 2.9, 0], fov: 48 },
        ],
      },
      {
        id: 'nadav_fire',
        era: 'mishkan',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'celestial_fire',
        title: { en: '“Through Those Near to Me I Will Be Sanctified”', he: '״בקרוביי אקדש״' },
        narration: {
          en: 'Fire comes forth from before Hashem, and Nadav and Avihu die before Hashem. Moshe turns to Aharon: “This is what Hashem spoke: Through those near to Me I will be sanctified.” He tells his brother that the House has been made holy through those closest to Hashem.',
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
          { t: 0, pos: [-71.5, 5.6, -0.6], target: [-86, 2.9, 0.4], fov: 48 },
          { t: 11, pos: [-75.5, 4.7, 0.6], target: [-86.4, 2.8, 0.6], fov: 46 },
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
          en: 'Moshe calls Mishael and Elzafan, the sons of Uziel, the uncle of Aharon. These Levi’im carry Nadav and Avihu out of the camp in their linen tunics, which the fire had not burned. Moshe says: “Your brothers, the whole House of Israel, shall weep for the burning.”',
          he: 'משה קורא אל מישאל ואל אלצפן, בני עוזיאל דוד אהרן. הלוויים נושאים את נדב ואביהוא בכותנותיהם אל מחוץ למחנה, והכותנות לא נשרפו. אומר משה: ״ואחיכם כל בית ישראל יבכו את השריפה אשר שרף ה׳״.',
        },
        citation: { en: 'Vayikra 10:4–7 · Rashi 10:5', he: 'ויקרא י׳, ד׳–ז׳ · רש״י י׳, ה׳' },
        sourceId: 'mishkan_courtyard_pillars',
        glide: [
          { t: 0, pos: [-78, 8.0, -15.5], target: [-61.5, 2.3, 0], fov: 52 },
          { t: 11, pos: [-71, 6.8, -16], target: [-55, 2.4, -3.5], fov: 50 },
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
          en: 'On the day that the Mishkan is set up, the twelve Nesi’im bring six covered wagons and twelve oxen: one wagon for every two Nesi’im and an ox for each. They had waited too long to give to the building of the Mishkan, so now they hurry to be first.',
          he: 'ביום הקמת המשכן מביאים שנים עשר הנשיאים שש עגלות צב ושנים עשר בקר, עגלה על שני הנשיאים ושור לאחד. במלאכת המשכן התעכבו מלהתנדב, ועתה הם מזדרזים להביא תחילה.',
        },
        citation: { en: 'Bamidbar 7:1–3 · Rashi 7:3', he: 'במדבר ז׳, א׳–ג׳ · רש״י ז׳, ג׳' },
        sourceId: 'mishkan_nesiim_wagons',
        glide: [
          { t: 0, pos: [18, 18, 33], target: [-14, 2, 0], fov: 56 },
          { t: 12, pos: [-3, 14, 32], target: [-26, 2.4, 0], fov: 54 },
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
          { t: 11, pos: [-12, 7.6, -22], target: [-31, 2.4, -2], fov: 54 },
        ],
      },
      {
        id: 'nesiim_nachshon',
        era: 'mishkan',
        lighting: 'tamid_afternoon',
        durationSec: 12,
        audioCue: 'levitical_choir',
        title: { en: 'Nachshon ben Aminadav Brings the First Offering', he: 'נחשון בן עמינדב מקריב ביום הראשון' },
        narration: {
          en: 'One Nasi comes each day for twelve days. On the first day Nachshon ben Aminadav of Yehudah brings a silver dish and a silver basin, both full of fine flour mixed with oil, and a golden spoon full of Ketores. Every Nasi after him brings the same gift.',
          he: 'שנים עשר יום בא בכל יום נשיא אחד. ביום הראשון מביא נחשון בן עמינדב למטה יהודה קערת כסף ומזרק כסף, ״שניהם מלאים סולת בלולה בשמן״, וכף זהב ״מלאה קטורת״. כל הנשיאים אחריו מביאים קורבן כמותו.',
        },
        citation: { en: 'Bamidbar 7:11–17', he: 'במדבר ז׳, י״א–י״ז' },
        sourceId: 'mishkan_nesiim_wagons',
        glide: [
          { t: 0, pos: [-76, 6.4, 10], target: [-92, 2.8, 0], fov: 48 },
          { t: 11, pos: [-84, 4.6, 4.8], target: [-95, 2.8, -0.4], fov: 46 },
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
          en: 'After the offerings of the Nesi’im, the Torah tells how Moshe would come into Ohel Moed to speak with Hashem. He would hear the Voice speaking to him from above the Kapores that covers the Aron, from between the two Cheruvim.',
          he: 'אחרי קורבנות הנשיאים מספרת התורה כיצד היה משה בא אל אוהל מועד לדבר עם ה׳. ״וישמע את הקול מדבר אליו מעל הכפורת אשר על ארון העדות מבין שני הכרובים״.',
        },
        citation: { en: 'Bamidbar 7:89 · Rashi 7:89', he: 'במדבר ז׳, פ״ט · רש״י ז׳, פ״ט' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [-99.8, 4.6, 2.8], target: [-105, 2.6, -0.6], fov: 53 },
          { t: 11, pos: [-102, 3.6, 1.5], target: [-109, 3, 0], fov: 48 },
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
          { t: 11, pos: [-82.5, 4.8, -3.4], target: [-94.8, 2.5, -5.6], fov: 52 },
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
          { t: 11, pos: [-85.5, 4.4, 1.4], target: [-95.2, 2.8, 3.9], fov: 46 },
        ],
      },
      {
        id: 'shmuel_hineni',
        era: 'shiloh',
        lighting: 'twilight',
        durationSec: 12,
        audioCue: 'geulah_chorus',
        title: { en: '“Speak, Hashem, for Your Servant Listens”', he: '״דבר ה׳ כי שומע עבדך״' },
        narration: {
          en: 'Eli teaches Shmuel to answer: “Speak, Hashem, for Your servant listens.” The call comes again, “Shmuel, Shmuel!” and he answers: “Speak, for Your servant listens.” He receives a hard prophecy about the house of Eli. In the morning he tells Eli everything, and Eli says: “He is Hashem.”',
          he: 'עלי מלמד את שמואל להשיב: ״דבר ה׳ כי שומע עבדך״. שוב באה הקריאה: ״שמואל, שמואל״, והוא עונה: ״דבר כי שומע עבדך״. נאמרת לו נבואה קשה על בית עלי. בבוקר הוא מגיד לעלי את כל הדברים, ועלי אומר: ״ה׳ הוא, הטוב בעיניו יעשה״.',
        },
        citation: { en: 'Shmuel I 3:9–18 · Rashi 3:10', he: 'שמואל א׳ ג׳, ט׳–י״ח · רש״י ג׳, י׳' },
        sourceId: 'shiloh_stone_walls_curtains',
        glide: [
          { t: 0, pos: [-80.5, 6.0, -14.5], target: [-94, 3.2, -9], fov: 50 },
          { t: 11, pos: [-84.5, 4.8, -13.5], target: [-94.2, 3.0, -9.2], fov: 48 },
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
          { t: 0, pos: [-53, 12, -18], target: [-76, 2.4, 0], fov: 52 },
          { t: 11, pos: [-63, 9, -15], target: [-80, 2.6, 0], fov: 50 },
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
          { t: 10, pos: [0, 6.0, 14], target: [-13, 2.2, 0], fov: 48 },
        ],
      },
      {
        id: 'aravnah_purchase',
        era: 'bayis_rishon',
        lighting: 'midday',
        hideTemple: true,
        durationSec: 12,
        audioCue: 'bikkurim_flute',
        title: { en: '“I Will Not Bring Offerings That Cost Me Nothing”', he: '״ולא אעלה לה׳ אלוקי עולות חינם״' },
        narration: {
          en: 'Aravnah offers the floor, the oxen and the wood as a gift. David insists on paying the full price. Shmuel records fifty silver shekels and Divrei HaYamim six hundred gold shekels. The Gemara explains that he collected fifty from each of the twelve tribes.',
          he: 'ארוונה מציע את הגורן, את הבקר ואת העצים במתנה, ודוד עומד על תשלום מלא. בשמואל נאמרו חמישים שקלי כסף ובדברי הימים שש מאות שקלי זהב. הגמרא מיישבת שגבה חמישים מכל שבט.',
        },
        citation: { en: 'Shmuel II 24:21–24 · Divrei HaYamim I 21:22–25 · Zevachim 116b', he: 'שמואל ב׳ כ״ד, כ״א–כ״ד · דברי הימים א׳ כ״א, כ״ב–כ״ה · זבחים קט״ז ע״ב' },
        sourceId: 'goren_aravnah',
        glide: [
          { t: 0, pos: [-2, 5.8, 13], target: [-13, 2.4, 0], fov: 46 },
          { t: 11, pos: [-7.5, 4.8, 9.5], target: [-13, 2.6, 0], fov: 44 },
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
          { t: 11, pos: [16, 9.0, 24], target: [-11, 7.0, 0], fov: 54 },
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
          { t: 0, pos: [16, 5.5, -22], target: [-20, 4.2, -6], fov: 54 },
          { t: 11, pos: [22, 8, -25], target: [-20, 6, -6], fov: 54 },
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
          { t: 11, pos: [-30, 6.8, -27], target: [-47, 3.4, -20.5], fov: 50 },
        ],
      },
      {
        id: 'shamir_cleave',
        era: 'bayis_rishon',
        lighting: 'midday',
        durationSec: 12,
        audioCue: 'ketores_hush',
        title: { en: 'The Shamir Splits the Great Stones', he: 'השמיר מבקע את האבנים' },
        narration: {
          en: 'Shlomo asks the Sages how to cut stone without iron. They tell him of the Shamir, a creature the size of a barley grain, which Moshe used for the stones of the Ephod. It is kept in tufts of wool in a lead tube. Rabbi Yehudah teaches that the stones of the House were cut with it. Rabbi Nechemyah holds that they were dressed outside and then brought in.',
          he: 'שואל שלמה את החכמים כיצד יחתוך אבן בלי ברזל. הם מספרים לו על השמיר, ברייה כשעורה שהביא משה לאבני האפוד. כורכים אותו בספוגים של צמר ומניחים אותו בכלי של עופרת. לדעת רבי יהודה בו נחתכו אבני הבית, ולדעת רבי נחמיה סיתתו אותן מבחוץ והכניסו אותן.',
        },
        citation: { en: 'Gittin 68a · Sotah 48b', he: 'גיטין ס״ח ע״א · סוטה מ״ח ע״ב' },
        sourceId: 'jerusalem_limestone',
        glide: [
          { t: 0, pos: [58, 6.8, -5], target: [46, 2.4, -16], fov: 50 },
          { t: 11, pos: [51.5, 4.4, -10], target: [46, 2.2, -16], fov: 44 },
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
          en: 'Inside the Heichal the stone walls are panelled with cedar, until no stone can be seen. Craftsmen then cover the cedar with sheets of gold, so that no bare wood remains. Ten golden Menoros and ten golden Shulchanos stand with those that Moshe made.',
          he: 'בתוך ההיכל מצופים קירות האבן בארז, ״הכול ארז, אין אבן נראה״. אחר כך מכסים האומנים את הארז ביריעות זהב, ולא נשאר עץ גלוי. עשר מנורות זהב ועשרה שולחנות עומדים עם המנורה והשולחן שעשה משה.',
        },
        citation: { en: 'Melachim I 6:15–22 · Divrei HaYamim II 4:7–8 · Menachos 98b–99a', he: 'מלכים א׳ ו׳, ט״ו–כ״ב · דברי הימים ב׳ ד׳, ז׳–ח׳ · מנחות צ״ח ע״ב–צ״ט ע״א' },
        sourceId: 'rishon_ten_menoros_shulchanos',
        glide: [
          { t: 0, pos: [-76, 6.2, 2.8], target: [-95, 3.6, -0.6], fov: 56 },
          { t: 11, pos: [-77.5, 5.0, -1.8], target: [-97, 3.8, 0.6], fov: 56 },
        ],
      },
      {
        id: 'shamir_covenant',
        era: 'bayis_rishon',
        lighting: 'tamid_afternoon',
        durationSec: 13,
        audioCue: 'geulah_chorus',
        title: { en: '“If You Walk in My Statutes”', he: '״אם תלך בחוקותיי״' },
        narration: {
          en: 'During the building, the word of Hashem comes to Shlomo: “If you walk in My statutes… I will dwell among the children of Israel.” After seven years the House stands complete, sixty amos long, twenty wide and thirty high. Before its dedication, the king prays in front of Yachin and Boaz.',
          he: 'בימי הבנייה בא דבר ה׳ אל שלמה: ״אם תלך בחוקותיי… ושכנתי בתוך בני ישראל״. אחרי שבע שנים עומד הבית על מכונו: שישים אמה אורכו, עשרים רוחבו ושלושים קומתו. לפני חנוכתו מתפלל המלך מול יכין ובועז.',
        },
        citation: { en: 'Melachim I 6:2, 6:11–13, 6:38 · 7:21', he: 'מלכים א׳ ו׳, ב׳, י״א–י״ג, ל״ח · ז׳, כ״א' },
        sourceId: 'rishon_yachin_boaz',
        glide: [
          { t: 0, pos: [-26.5, 8.6, 5], target: [-50, 8.5, 0], fov: 60 },
          { t: 12, pos: [-29, 6.8, 2], target: [-50, 7.6, 0], fov: 60 },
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
          { t: 0, pos: [19, 8, -14], target: [5, 3, 0], fov: 50 },
          { t: 11, pos: [14, 6, -7], target: [3.5, 3.2, 0], fov: 46 },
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
          en: 'In the Devir, beneath the wings of Shlomo’s Cheruvim, the Aron is lifted by its poles, which are never removed. The jar of Man, the anointing oil and the flowering staff of Aharon are hidden together with it.',
          he: 'בדביר, מתחת כנפי הכרובים שעשה שלמה, נישא הארון בבדיו, אשר ״לא יסורו ממנו״. יחד עמו נגנזים צנצנת המן, שמן המשחה ומקלו של אהרן בשקדיו ופרחיו.',
        },
        citation: { en: 'Yoma 52b · Shemos 25:15 · Rambam, Beis HaBechirah 4:1', he: 'יומא נ״ב ע״ב · שמות כ״ה, ט״ו · רמב״ם בית הבחירה ד׳, א׳' },
        sourceId: 'aron_habris',
        glide: [
          { t: 0, pos: [-114.2, 6.2, 7.4], target: [-124.2, 3.4, 0], fov: 64 },
          { t: 11, pos: [-116.8, 5.4, 7.0], target: [-124.0, 3.2, 0], fov: 60 },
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
        sourceId: 'sheni_empty_devir',
        glide: [
          { t: 0, pos: [-117.2, 9.6, 6.2], target: [-123.0, 1.8, 0], fov: 64 },
          { t: 11, pos: [-118.4, 8.8, 5.2], target: [-125.2, 1.2, 0], fov: 62 },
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
        sourceId: 'even_hashtiyah',
        glide: [
          { t: 0, pos: [-116.8, 27.2, -7.2], target: [-122, 22.8, 0], fov: 55 },
          { t: 11, pos: [-120.5, 25.4, -6.0], target: [-122.8, 22.2, 0], fov: 52 },
        ],
      },
    ],
  },

  ezra_foundation: {
    id: 'ezra_foundation',
    title: { en: 'Weeping & Shouting at the Second Temple Foundation', he: 'בכי הזקנים ותרועת השמחה ביסוד הבית השני' },
    sourceBadge: { en: 'Ezra 3:1–13 · Chaggai 2:3–9', he: 'עזרא ג׳, א׳–י״ג · חגי ב׳, ג׳–ט׳' },
    scenes: [
      {
        id: 'ezra_altar',
        era: 'bayis_sheni_ezra',
        lighting: 'tamid_morning',
        durationSec: 12,
        audioCue: 'celestial_fire',
        title: { en: 'The Altar Is Rebuilt on Its Place', he: '״ויכינו המזבח על מכונתיו״' },
        narration: {
          en: 'In Tishrei those who returned from Bavel gather in Yerushalayim as one. Yehoshua ben Yehotzadak the Kohen Gadol, called Yeshua in Ezra, and Zerubavel build the altar on its exact place and renew the daily offerings. The Heichal has not yet been founded. The House behind the altar shows what will rise.',
          he: 'בחודש השביעי נאספים עולי בבל ״כאיש אחד אל ירושלים״. יהושע בן יהוצדק הכהן הגדול, הנקרא בעזרא ישוע, וזרובבל בונים את המזבח במקומו המכוון ומחדשים את קורבנות התמיד. היכל ה׳ עוד לא יוסד, והבית הנראה מאחורי המזבח מראה את אשר ייבנה.',
        },
        citation: { en: 'Ezra 3:1–6 · Zevachim 62a', he: 'עזרא ג׳, א׳–ו׳ · זבחים ס״ב ע״א' },
        sourceId: 'ezra_altar_expansion',
        glide: [
          { t: 0, pos: [21, 22, -16], target: [0, 20, 1], fov: 52 },
          { t: 11, pos: [13.5, 21.5, -11], target: [-1, 20.2, 1], fov: 50 },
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
          { t: 0, pos: [2.6, 22.0, -2.2], target: [19.5, 15.0, -6.5], fov: 60 },
          { t: 6, pos: [2.3, 22.4, 1.2], target: [20.0, 15.0, 2.5], fov: 64 },
          { t: 11, pos: [2.6, 22.0, 4.6], target: [19.5, 15.0, 11.0], fov: 60 },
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
          { t: 0, pos: [19.5, 20.6, 5.5], target: [8.2, 16.2, -3.2], fov: 56 },
          { t: 11, pos: [22.5, 37, 26], target: [-48, 42, 0], fov: 58 },
        ],
      },
    ],
  },
} satisfies Record<string, TanachStorySpec>;
