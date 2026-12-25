import type { StoryId } from './grandeur';
import type { BilingualText } from './playthroughs';

export interface StoryCommentary {
  readonly commentator: BilingualText;
  readonly work: BilingualText;
  readonly explanation: BilingualText;
}

const rashi = { en: 'Rashi', he: 'רש״י' };
const ramban = { en: 'Ramban', he: 'רמב״ן' };
const rambam = { en: 'Rambam', he: 'רמב״ם' };
const radak = { en: 'Radak', he: 'רד״ק' };
/** The commentary on Divrei HaYamim printed under Rashi’s name; not by Rashi himself. */
const mefaresh = { en: 'Mefaresh (attributed to Rashi)', he: 'המפרש (המיוחס לרש״י)' };
const malbim = { en: 'Malbim', he: 'מלבי״ם' };
const tosafos = { en: 'Tosafos', he: 'תוספות' };
const bartenura = { en: 'Rabbi Ovadiah of Bartenura', he: 'רבי עובדיה מברטנורא' };
const metzudos = { en: 'Metzudas David', he: 'מצודת דוד' };
const rebbe = { en: 'The Lubavitcher Rebbe', he: 'הרבי מליובאוויטש' };
const raavad = { en: 'Ra’avad', he: 'ראב״ד' };
const aruchHaAsid = { en: 'Aruch HaShulchan Ha’Asid', he: 'ערוך השולחן העתיד' };
const ralbag = { en: 'Ralbag', he: 'רלב״ג' };
const rash = { en: 'Rash mi’Shantz', he: 'ר״ש משאנץ' };
const meiri = { en: 'Meiri', he: 'מאירי' };
const tiferes = { en: 'Tiferes Yisrael', he: 'תפארת ישראל' };
const bavli = { en: 'Talmud Bavli', he: 'תלמוד בבלי' };
const mishnah = { en: 'Mishnah', he: 'משנה' };
const midrashRabbah = { en: 'Midrash Rabbah', he: 'מדרש רבה' };

function commentary(
  commentator: BilingualText,
  work: BilingualText,
  explanation: BilingualText,
): StoryCommentary {
  return { commentator, work, explanation };
}

export const STORY_COMMENTARIES: Record<StoryId, readonly StoryCommentary[]> = {
  mishkan_betzalel: [
    commentary(bavli, { en: 'Berachos 55a · “You were in the shadow of G-d”', he: 'ברכות נ״ה ע״א · בצל א־ל היית' }, {
      en: 'Moshe instructed Betzalel to make the Aron, the vessels, and then the Mishkan, following the order of Parashas Terumah. Betzalel replied that in the way of the world one first builds a house and afterward brings the vessels inside, perceiving that Hashem had commanded the Mishkan first. Moshe marveled: “Perhaps you were in the shadow of G-d (b’tzel Keil hayisa) and knew!”',
      he: 'משה ציווה את בצלאל לעשות ארון, כלים ומשכן כסדר פרשת תרומה. השיב בצלאל שמנהגו של עולם שאדם בונה בית תחילה ואחר כך מכניס לתוכו כלים, והבין שכן ציווה הקב״ה למשה לעשות משכן, ארון וכלים. תמה משה ואמר לו: ״שמא בצל א־ל היית וידעת!״',
    }),
    commentary(rashi, { en: 'Shemos 36:5–7 · Enough and more than enough', he: 'שמות ל״ו, ה׳–ז׳ · דיים והותר' }, {
      en: 'When the craftsmen reported that Israel was bringing far more than the work required, Moshe proclaimed throughout the camp to cease bringing gifts. Rashi explains “dayam v’hoser” (Shemos 36:7): the outpouring of donated gold, yarns, and acacia wood was ample for the entire Mishkan and even left a generous surplus.',
      he: 'כשהודיעו החכמים העושים במלאכה שהעם מרבים להביא מדי העבודה, הכריז משה במחנה לחדול מלהביא עוד נדבה. רש״י מפרש ״דיים והותר״ (שמות ל״ו, ז׳): שפע הנדבות שהביאו ישראל הספיק לכל מלאכת המשכן ועוד הותירו ממנו.',
    }),
    commentary(bavli, { en: 'Shabbos 98b–99a · The boards and silver sockets', he: 'שבת צ״ח ע״ב–צ״ט ע״א · הקרשים ואדני הכסף' }, {
      en: 'The Gemara details the precision of the forty-eight upright acacia boards (Kerashim) — ten amos high, one-and-a-half amos wide, and one amah thick at the base — whose carved twin tenons locked snugly into ninety-six hollow silver sockets (Adanim), joined by four more sockets under the Paroches pillars to form the hundred silver bases cast from Israel’s census silver.',
      he: 'הגמרא מפרטת את דיוקם של ארבעים ושמונה קרשי השיטים — גובהם עשר אמות, רוחבם אמה וחצי ועוביים אמה — שידותיהם החרוצות ננעצו בתוך תשעים ושישה אדני כסף חלולים, ועם ארבעת אדני עמודי הפרוכת השלימו מאה אדנים שנוצקו מכסף הפקודים.',
    }),
    commentary(midrashRabbah, { en: 'Shemos 40:34–35 · Bamidbar Rabbah 12:12–13 · The Cloud of Glory', he: 'שמות מ׳, ל״ד–ל״ה · במדבר רבה י״ב, י״ב–י״ג · ענן הכבוד' }, {
      en: 'Once Betzalel and the artisans completed every board, woven curtain, and golden vessel, Moshe erected the Mishkan on the first of Nissan. Immediately the Anan HaKavod (Cloud of Glory) covered Ohel Moed and Hashem’s glory filled the Sanctuary, sealing human craftsmanship with the visible indwelling of the Shechinah.',
      he: 'משהשלימו בצלאל וחכמי הלב כל קרש, יריעה וכלי והקים משה את המשכן באחד בניסן, כיסה מיד ענן הכבוד את אוהל מועד וכבוד ה׳ מלא את המשכן — וחתם את מעשה ידי ישראל בהשראת השכינה בגלוי.',
    }),
    commentary(ramban, { en: 'Shemos 26:17 · The board tenons and the silver sockets', he: 'שמות כ״ו, י״ז · ידות הקרשים ואדני הכסף' }, {
      en: 'Ramban examines how the two tenons (yados) of each board fit into the hollow silver sockets. He questions the measurement of the cuts described in Rashi and compares it with the Baraisa of Meleches HaMishkan. From that Baraisa he explains “meshulavos” (joined) as pegs on the side of each board that fit into holes in the board next to it.',
      he: 'הרמב״ן מברר כיצד נכנסו שתי ידות כל קרש לתוך חלל אדני הכסף. הוא תמה על שיעור החריצים שבפירוש רש״י ומעיין בלשון הברייתא של מלאכת המשכן. על פי הברייתא הוא מפרש ״משלבות״: שליבה היוצאת מצד הקרש ונכנסת בשליבה נקובה שבקרש שבצידו.',
    }),
  ],
  mishkan_eighth_day: [
    commentary(rashi, { en: 'Vayikra 9:7 · Approach the altar', he: 'ויקרא ט׳, ז׳ · קרב אל המזבח' }, {
      en: 'Aharon was ashamed and afraid to approach the altar. Moshe asked him why he was ashamed and reminded him that this was the very service for which he had been chosen.',
      he: 'אהרן התבייש וירא לגשת אל המזבח. משה שאלו מדוע הוא מתבייש והזכיר לו שלשם עבודה זו נבחר.',
    }),
    commentary({ en: 'Kli Yakar', he: 'כלי יקר' }, { en: 'Vayikra 9:1', he: 'ויקרא ט׳, א׳' }, {
      en: 'Why call it the eighth day when the days of miluim numbered seven? The Kli Yakar reads eight as a sign of holiness beyond the seven days of the created order, fitting for the day on which Hashem revealed His glory.',
      he: 'מדוע נקרא היום שמיני, והלא ימי המילואים היו שבעה? הכלי יקר רואה במספר שמונה רמז לקדושה שלמעלה משבעת ימי הבריאה, הראויה ליום שבו נגלה כבוד ה׳.',
    }),
    commentary(rebbe, { en: 'Likkutei Sichos, Vol. 17, Shemini I', he: 'לקוטי שיחות חלק י״ז, שמיני א׳' }, {
      en: 'The seven days of dedication represent the work a person can do within ordinary human capacities. The eighth day reveals a holiness beyond those limits, and the Mishkan shows how that revelation can dwell within the world prepared for it.',
      he: 'שבעת ימי המילואים מייצגים את העבודה שבכוח האדם לעשות לפי מידתו. ביום השמיני מתגלה קדושה שלמעלה ממידה זו, והמשכן מראה כיצד גילוי זה שורה בתוך העולם שהוכן לקבלו.',
    }),
    commentary(rashi, { en: 'Vayikra 9:23 · “May the Shechinah rest in the work of your hands”', he: 'ויקרא ט׳, כ״ג · ״יהי רצון שתשרה שכינה במעשה ידיכם״' }, {
      en: 'Rashi explains that when Moshe and Aharon saw the Shechinah had not yet descended, Moshe entered Ohel Moed with Aharon to pray for mercy. Stepping forth together, they blessed the people: “May it be His will that the Shechinah rest in the work of your hands” — and immediately fire came forth from before Hashem and all Israel sang out in joy (Vayikra 9:24).',
      he: 'רש״י מפרש שכשראו משה ואהרן שעדיין לא ירדה השכינה, נכנסו יחד לאוהל מועד לבקש רחמים. כשיצאו בירכו את העם: ״יהי רצון שתשרה שכינה במעשה ידיכם״ — ומיד יצאה אש מלפני ה׳, וירא כל העם וירנו ויפלו על פניהם (ויקרא ט׳, כ״ד).',
    }),
  ],
  nadav_avihu_silence: [
    commentary(rashi, { en: 'Vayikra 10:3 · Through those near to Me', he: 'ויקרא י׳, ג׳ · בקרובי אקדש' }, {
      en: 'Rashi explains Moshe’s consoling words to Aharon: Moshe had known from Sinai (“v’nikdash bichvodi,” Shemos 29:43) that the Mishkan would be sanctified through Hashem’s honored ones. He had thought it would be through himself or Aharon; now he recognized that Nadav and Avihu were even greater than them.',
      he: 'רש״י מבאר את דברי התנחומים של משה לאהרן: יודע היה משה מסיני (״ונקדש בכבודי״, שמות כ״ט, מ״ג) שיתקדש הבית במכובדיו של המקום. סבור היה שמדובר בו או באהרן, ועתה ראה שנדב ואביהוא גדולים מהם.',
    }),
    commentary(bavli, { en: 'Zevachim 115b · And Aharon was silent', he: 'זבחים קט״ו ע״ב · וידם אהרן' }, {
      en: 'The Gemara teaches that Aharon’s composed, luminous silence in accepting Hashem’s decree — “Vayidom Aharon” — earned him an immediate and eternal reward: Hashem addressed the next section, Parashas Shesuyei Yayin (Vayikra 10:8–11), directly to Aharon alone, entrusting him personally with guarding priestly sobriety and teaching sacred boundaries.',
      he: 'הגמרא מלמדת ששתיקתו המאירה והשלווה של אהרן בקבלת הדין — ״וידם אהרן״ — זיכתה אותו בשכר מיוחד: נתייחד עמו הדיבור לבדו בפרשת שתויי יין (ויקרא י׳, ח׳–י״א), ונמסרה לו אישית השמירה על צלילות הדעת וההבדלה בין קודש לחול.',
    }),
    commentary(midrashRabbah, { en: 'Vayikra Rabbah 20:10 · Disciplined Avodah', he: 'ויקרא רבה כ׳, י׳ · סדר העבודה כציווי ה׳' }, {
      en: 'Vayikra Rabbah emphasizes why the Torah stresses that Nadav and Avihu brought incense “which Hashem had not commanded them” (Vayikra 10:1). The passage establishes an enduring principle for every generation of Kohanim: true Sanctuary Avodah rests not on spontaneous initiative, however lofty, but on exact fidelity to Hashem’s command.',
      he: 'ויקרא רבה מדגיש מדוע מציינת התורה שנדב ואביהוא הקריבו אש זרה ״אשר לא ציווה אותם״ (ויקרא י׳, א׳). המדרש קובע כלל לדורות לכל הכהנים: עבודת המקדש האמיתית נמדדת בנאמנות מדויקת לציווי ה׳, ולא ביוזמה עצמית נעלה ככל שתהיה.',
    }),
    commentary({ en: 'Ohr HaChaim', he: 'אור החיים' }, { en: 'Vayikra 10:1, 16:1 · Drawing near in love, and a fire that was not commanded', he: 'ויקרא י׳, א׳; ט״ז, א׳ · קרבה באהבה ואש שלא נצטוו עליה' }, {
      en: 'On Vayikra 16:1, Ohr HaChaim describes the deaths of Nadav and Avihu as a drawing near to the supernal light in holy love: although they sensed that they were dying, they did not hold back. On 10:1 he explains what made their fire “strange”: Hashem had not commanded it.',
      he: 'על ויקרא ט״ז, א׳ מתאר אור החיים את מיתת נדב ואביהוא כהתקרבות לפני אור העליון בחיבת הקודש: אף שהיו מרגישים במיתתם, לא נמנעו מלהתקרב. ועל ויקרא י׳, א׳ הוא מפרש במה הייתה האש זרה: שלא ציווה ה׳ אותה.',
    }),
  ],
  mishkan_nesiim: [
    commentary(rashi, { en: 'Bamidbar 7:2 · The leaders of Israel brought', he: 'במדבר ז׳, ב׳ · ויקריבו נשיאי ישראל' }, {
      en: 'At the original collection for the Mishkan, the leaders offered to make up whatever the people left wanting. The people supplied everything needed, so at the dedication the leaders took care to bring their offerings first.',
      he: 'בנדבת המשכן ביקשו הנשיאים להשלים את מה שיחסיר הציבור. העם הביא את כל הדרוש, ולכן בחנוכת המזבח הקדימו הנשיאים להביא את קרבנותיהם.',
    }),
    commentary(ramban, { en: 'Bamidbar 7:3', he: 'במדבר ז׳, ג׳' }, {
      en: 'The leaders saw that the Mishkan’s heavy boards and sockets required wagons, so they supplied transport on their own initiative. The wagons were their joint gift, while each leader gave an ox of his own.',
      he: 'הנשיאים ראו שלקרשי המשכן ולאדניו הכבדים דרושות עגלות, וסיפקו אותן מיוזמתם. את העגלות נתנו בשותפות, וכל נשיא הביא שור משלו.',
    }),
    commentary(rebbe, { en: 'Likkutei Sichos, Vol. 28, Nasso, p. 40', he: 'לקוטי שיחות חלק כ״ח, נשא, עמ׳ מ׳' }, {
      en: 'Why did the leaders share six wagons when they could have brought twelve? The Rebbe explains that the Mishkan teaches that every resource brought into sacred service should be used to its full capacity.',
      he: 'מדוע הביאו הנשיאים שש עגלות בשותפות, כשיכלו להביא שתים עשרה? הרבי מסביר שהמשכן מלמד שיש לנצל במלואו כל דבר המוקדש לעבודת ה׳.',
    }),
    commentary(rashi, { en: 'Bamidbar 7:89 · He heard the voice', he: 'במדבר ז׳, פ״ט · וישמע את הקול' }, {
      en: 'Rashi rejects the thought that the voice was faint. The Torah says “the voice,” meaning the same powerful voice that spoke with Moshe at Sinai. Yet when it reached the doorway it stopped, and it did not go out beyond the Ohel.',
      he: 'רש״י שולל את האפשרות שהיה זה קול נמוך. התורה אומרת ״את הקול״ — הוא הקול שנדבר עם משה בסיני. ואף על פי כן, כשהגיע לפתח היה נפסק ולא יצא אל מחוץ לאוהל.',
    }),
  ],
  eldad_meidad_elders: [
    commentary(rashi, { en: 'Bamidbar 11:16–17, 26 · Sanhedrin 17a · Seventy-two slips and the humility of Eldad and Meidad', he: 'במדבר י״א, ט״ז–י״ז, כ״ו · סנהדרין י״ז ע״א · שבעים ושניים פתקים וענוות אלדד ומידד' }, {
      en: 'When Hashem commanded Moshe to gather seventy elders equally from twelve tribes, a dilemma arose: selecting six from each tribe yielded seventy-two, while five yielded only sixty. Following Sanhedrin 17a (cited by Rashi), Moshe chose six worthy elders per tribe and placed seventy-two slips in an urn — seventy inscribed “Zaken” (Elder) and two left blank — so that whoever drew a blank slip knew Heaven itself had decided. Yet Eldad and Meidad stepped back in deep humility and remained in the camp, declaring, “We are unworthy of such greatness.”',
      he: 'כשציווה ה׳ את משה לאסוף שבעים זקנים בשווה משנים עשר השבטים התעוררה שאלה: שישה מכל שבט עולים לשבעים ושניים, וחמישה אינם אלא שישים. כדברי סנהדרין י״ז ע״א (שמביא רש״י), בחר משה שישה זקנים מכל שבט ונתן בקלפי שבעים ושניים פתקים — על שבעים כתב ״זקן״ ושניים הניח חלקים — כדי שכל העולה בידו פתק חלק יידע שמן השמים היא. ואילו אלדד ומידד פירשו עצמם מתוך ענווה עמוקה ונשארו במחנה באומרם: ״אין אנו ראויים לגדולה זו״.',
    }),
    commentary(rashi, { en: 'Bamidbar 11:17, 25 · “V’lo yasafu” and lighting seventy candles from one flame', he: 'במדבר י״א, י״ז, כ״ה · ״ולא יספו״ והדלקת שבעים נרות מנר אחד' }, {
      en: 'On the verse “they prophesied, v’lo yasafu” (Bamidbar 11:25), Rashi cites both Sifrei — that they did not add to prophesy beyond that day — and Targum Onkelos’s rendering “v’la paskin,” that they did not cease from prophecy. And on Hashem’s promise to draw from the spirit resting upon Moshe and place it upon the seventy elders (11:17), Rashi gives his celebrated parable: Moshe resembled a single bright candle from which seventy candles were kindled — all seventy shone with prophetic light, yet Moshe’s own flame was not diminished in the slightest.',
      he: 'על הפסוק ״ויתנבאו ולא יספו״ (במדבר י״א, כ״ה) מביא רש״י את שני הפירושים: מדברי הספרי — שלא הוסיפו להתנבא מעבר לאותו היום — ואת פירושו של תרגום אונקלוס ״ולא פסקין״, שלא פסקו מנבואתם. ועל הבטחת ה׳ להאציל מן הרוח אשר על משה ולשים על שבעים הזקנים (י״א, י״ז) ממשיל רש״י משל נודע: למה משה דומה? לנר אחד דולק שנדלקו ממנו שבעים נרות — כולם מאירים באור הנבואה, ואורו של הנר הראשון לא חסר מאומה.',
    }),
    commentary(bavli, { en: 'Sanhedrin 17a · Humility rewarded with enduring prophecy', he: 'סנהדרין י״ז ע״א · שכר הענווה — נבואה שלא פסקה' }, {
      en: 'The Gemara teaches that because Eldad and Meidad humbled themselves and withdrew from public honor, they merited enduring prophecy: whereas all the other elders prophesied and ceased, Eldad and Meidad prophesied without ceasing. The Gemara also records three views on what they foretold — that Moshe would pass away and Yehoshua would bring Israel into the Land, the coming of the quail, or the distant war of Gog and Magog — while Rashi notes they received their spirit directly from Heaven rather than through Moshe.',
      he: 'הגמרא מלמדת שבשכר שהשפילו אלדד ומידד את עצמם וברחו מן הכבוד, זכו לנבואה מתמשכת: כל שאר הנביאים נתנבאו ופסקו, ואילו הם נתנבאו ולא פסקו. עוד מביאה הגמרא שלוש דעות במה ניבאו — שמשה ימות ויהושע יכניס את ישראל לארץ, עניין השלו, או מלחמת גוג ומגוג — ורש״י מציין שנאצלה רוחם ישירות מן השמים ולא על ידי משה.',
    }),
    commentary(rashi, { en: 'Bamidbar 11:28–29 · “Would that all Hashem’s people were prophets!”', he: 'במדבר י״א, כ״ח–כ״ט · ״ומי ייתן כל עם ה׳ נביאים!״' }, {
      en: 'Hearing Eldad and Meidad prophesying in the camp, loyal Yehoshua cried out in devotion to his master: “Adoni Moshe, k’la’em!” (“My master Moshe, restrain them!” — which Rashi explains as either confining them or placing the burden of public affairs upon them). Moshe answered without a trace of envy: “Are you zealous for my sake? Mi yiten kol am Hashem nevi’im — would that all of Hashem’s people were prophets!” Here shines the pinnacle of true Torah leadership: never guarding honor for oneself, but longing for every soul in Israel to rise in holiness.',
      he: 'כששמע יהושע הנאמן שאלדד ומידד מתנבאים במחנה, קרא מתוך מסירות לרבו: ״אדוני משה, כלאם!״ (שרש״י מפרש להטיל עליהם צורכי ציבור או להכניסם לכלא). השיב לו משה ללא שמץ של קנאה: ״המקנא אתה לי? ומי ייתן כל עם ה׳ נביאים!״ כאן מתגלה שיאה של מנהיגות אמת בתורה: מנהיג שאינו חרד לכבוד עצמו, אלא שואף שכל אחד מישראל יתעלה בקדושה וברוח הקודש.',
    }),
  ],
  miriam_ohel_moed: [
    commentary({ en: 'Ramban & Rashi', he: 'רמב״ן ורש״י' }, { en: 'Bamidbar 12:3–4 · Summoned suddenly to defend the humblest of all people', he: 'במדבר י״ב, ג׳–ד׳ · קריאת פתאום להגן על כבוד העניו מכל אדם' }, {
      en: 'Ramban explains why the Torah calls Moshe “anav me’od” (exceedingly humble) at this point: he would never answer a quarrel, even one he knew about, so Hashem Himself took up his cause. Rashi explains the word “pis’om” (suddenly): Hashem appeared to them without warning, to show them that Moshe had acted rightly in the matter they spoke about, since the Shechinah was revealed to him constantly and no time was fixed for Hashem’s word.',
      he: 'הרמב״ן מבאר מדוע נאמר כאן ״והאיש משה ענו מאד״: משה לא יענה על ריב לעולם, אף אם ידע, ולכן קינא לו ה׳ בעבור ענוותנותו. רש״י מפרש ״פתאם״: ה׳ נגלה עליהם פתאום, להודיעם שיפה עשה משה בדבר שדיברו עליו, מאחר שהשכינה נגלית עליו תדיר ואין עת קבועה לדיבור.',
    }),
    commentary(rashi, { en: 'Bamidbar 12:6–8 · Yevamos 49b · Clear glass versus veiled glass', he: 'במדבר י״ב, ו׳–ח׳ · יבמות מ״ט ע״ב · אספקלריה המאירה מול אספקלריה שאינה מאירה' }, {
      en: 'From the Pillar of Cloud at the doorway of Ohel Moed, Hashem defined the incomparable stature of Moshe’s prophecy. As Rashi explains alongside Yevamos 49b, every other prophet beholds Hashem’s vision in night dreams, parables, and riddles — peering as through an “aspaklarya she’einah me’irah” (a veiled, dimmed glass). Moshe Rabbeinu alone spoke with Hashem fully awake, “peh el peh” (mouth to mouth), beholding through an “aspaklarya ha’me’irah” (a crystal-clear glass) with total clarity.',
      he: 'מתוך עמוד הענן בפתח אוהל מועד ביאר ה׳ את מעלתה הייחודית של נבואת משה. כפי שמסביר רש״י על פי יבמות מ״ט ע״ב, כל שאר הנביאים חוזים את מראה הנבואה בחלום הלילה, במשלים ובחידות — כמתבוננים דרך ״אספקלריה שאינה מאירה״. ואילו משה רבנו לבדו דיבר עם ה׳ בהקיץ, ״פה אל פה״, והביט דרך ״אספקלריה המאירה״ בבהירות גמורה.',
    }),
    commentary(rashi, { en: 'Bamidbar 12:13 · “Keil na refa na lah” — five words of boundless love', he: 'במדבר י״ב, י״ג · ״א־ל נא רפא נא לה״ — חמש מילים של אהבה עמוקה' }, {
      en: 'Harboring zero resentment, Moshe immediately cried out for his sister in the shortest prayer in the entire Torah — just five Hebrew words: “Keil na refa na lah” (“Please, G-d, heal her now”). Why so brief? Rashi explains that Moshe kept his prayer concise so Israel would not say he prayed at length for his own sister while shortening his prayers for others, nor say his sister lay in distress while he lingered in long speech — yet those five urgent words carried boundless love and mercy.',
      he: 'בלא שמץ של טינה זעק משה מיד לפני ה׳ בתפילה הקצרה ביותר בתורה — חמש מילים בלבד: ״א־ל נא רפא נא לה״. ומדוע קיצר כל כך? רש״י מבאר שמשה קיצר כדי שלא יאמרו ישראל: בשביל אחותו הוא עומד ומאריך בתפילה, ובשבילנו הוא מקצר; וכדי שלא יאמרו: אחותו בצרה והוא עומד ומרבה בדברים — ועם זאת נשאו חמש מילים אלו אהבת אח ורחמים לאין קץ.',
    }),
    commentary({ en: 'Mishnah · Talmud Bavli · Sifrei', he: 'משנה · תלמוד בבלי · ספרי' }, { en: 'Mishnah Sotah 1:9 · Sotah 9b · Sifrei Bamidbar 106 · Rashi 12:15', he: 'משנה סוטה א׳, ט׳ · סוטה ט׳ ע״ב · ספרי במדבר ק״ו · רש״י י״ב, ט״ו' }, {
      en: 'Mishnah Sotah and the Gemara on 9b reveal the generous grace of middah k’neged middah (measure for measure): decades earlier in Egypt, young Miriam waited one single watchful hour beside the Nile to see what would befall baby Moshe (Shemos 2:4). In reward for that one devoted hour, when Miriam was secluded outside the camp, the entire nation paused for seven days — and Sifrei Bamidbar 106 (cited by Rashi on 12:15) enumerates that the Shechinah, the Aron HaBris, the Kohanim, the Levi’im, all Israel, and the Clouds of Glory waited in her honor until she returned healed.',
      he: 'משנת סוטה והגמרא בדף ט׳ ע״ב מאירות את גודל חסדה של הנהגת מידה כנגד מידה: עשרות שנים קודם לכן במצרים המתינה מרים הצעירה שעה אחת בלבד על שפת היאור לדעת מה ייעשה למשה התינוק (שמות ב׳, ד׳). בשכר אותה שעה אחת המתינו לה שבעה ימים — וספרי במדבר ק״ו (המובא ברש״י י״ב, ט״ו) מפרט כי השכינה, ארון הברית, הכהנים, הלויים, כל ישראל וענני הכבוד לא נסעו ממקומם לכבודה עד שנרפאה ושבה.',
    }),
  ],
  korach_censers: [
    commentary(rashi, { en: 'Bamidbar 16:1–7 · The sharpest vessel of all service', he: 'במדבר ט״ז, א׳–ז׳ · החריפה שבכל העבודות' }, {
      en: 'Facing Korach’s challenge to the Kehunah, Moshe answered that Israel has one G-d, one Aron, one Torah, one Mizbeach, and one Kohen Gadol — yet two hundred and fifty contenders demanded the office. Rashi explains why Moshe proposed the test of the Ketores censers: incense is the most beloved of all Temple services yet the sharpest and most awe-filled, containing a lethal power that had just proved its solemnity with Nadav and Avihu.',
      he: 'מול ערעורו של קורח על הכהונה השיב משה כי לישראל א־ל אחד, ארון אחד, תורה אחת, מזבח אחד וכהן גדול אחד — ואילו מאתיים וחמישים איש מבקשים כהונה גדולה. רש״י מבאר מדוע בחר משה במבחן מחתות הקטורת: הקטורת חביבה מכל העבודות אך היא החריפה והנוראה שבהן, וסם המוות נתון בתוכה כפי שהוכח זה עתה בנדב ואביהוא.',
    }),
    commentary(rashi, { en: 'Bamidbar 17:2–3 · Sanctified into plating for the bronze Altar', he: 'במדבר י״ז, ב׳–ג׳ · המחתות שהתקדשו לציפוי המזבח' }, {
      en: 'Rashi explains “ha’chata’im ha’eileh b’nafshosam”: the challengers sinned against their own souls by disputing with Hashem. Their two hundred and fifty bronze censers had been made into service vessels, so ordinary use of them was forbidden. Elazar hammered them into thin plating for the bronze Altar as a reminder, so that people would say: these belonged to those who disputed the Kehunah and were burned.',
      he: 'רש״י מפרש ״החטאים האלה בנפשתם״: שנעשו פושעים בנפשותם, שנחלקו על הקב״ה. מאתיים וחמישים מחתות הנחושת נעשו כלי שרת, ולכן נאסרו בהנאה. אלעזר ריקע אותן לפחים דקים לציפוי מזבח הנחושת לזיכרון, שיאמרו: אלו היו מאותם שנחלקו על הכהונה ונשרפו.',
    }),
    commentary(bavli, { en: 'Shabbos 89a · The secret of Ketores halts the plague', he: 'שבת פ״ט ע״א · סוד הקטורת עוצר את המגפה' }, {
      en: 'The Gemara reveals that when Moshe ascended on high to receive the Torah, every angel befriended him and gave him a gift — even the Angel of Death handed him the secret of the Ketores. Thus when the sudden plague struck the camp, Moshe knew immediately to instruct Aharon to take Altar fire and Ketores and run between the living and the dead, halting the plague (“vatei’atzar ha’mageifah”).',
      he: 'הגמרא מגלה שכאשר עלה משה למרום לקבל את התורה, נעשה לו כל מלאך אוהב ומסר לו מתנה — ואף מלאך המוות מסר לו את סוד הקטורת. לפיכך כשפרצה המגפה במחנה, ידע משה מיד לצוות על אהרן ליטול אש מעל המזבח וקטורת ולרוץ בין המתים ובין החיים, וכך נעצרה המגפה.',
    }),
    commentary(rashi, { en: 'Bamidbar 17:12–13 · Aharon holds back the Angel of Death', he: 'במדבר י״ז, י״ב–י״ג · אהרן עוצר את מלאך המוות' }, {
      en: 'Rashi cites the Sages’ account that Aharon literally seized the Angel of Death and held him back by force. When the Angel declared he was fulfilling Hashem’s decree, Aharon invoked the covenant and pointed to Hashem and Moshe standing at the entrance of Ohel Moed; as Aharon stood steadfastly between the living and the dead and the Ketores rose upward, the plague ceased at once.',
      he: 'רש״י מביא את דברי חז״ל שאהרן אחז במלאך המוות ועצר אותו בעל כורחו. כשטען המלאך שהוא שליח ה׳, הזכיר אהרן את הברית והצביע על הקב״ה ועל משה העומדים בפתח אוהל מועד; ובעוד אהרן עומד איתן בין המתים ובין החיים ועשן הקטורת עולה, פסקה המגפה מיד.',
    }),
  ],
  mateh_aharon: [
    commentary(rashi, { en: 'Bamidbar 17:17–21 · Placed in the exact middle', he: 'במדבר י״ז, י״ז–כ״א · מטה אהרן באמצע המטות' }, {
      en: 'Hashem commanded Moshe to collect twelve wooden staves — one for each tribal prince, with Aharon’s name inscribed for the tribe of Levi — and lay them before the Aron HaEidus. Rashi explains “u’mateh Aharon b’soch matosam”: Moshe positioned Aharon’s staff in the exact middle of the twelve so no one could claim it blossomed simply because it lay closer to the Shechinah.',
      he: 'ה׳ ציווה על משה לאסוף שנים עשר מטות עץ — מטה לכל נשיא שבט, ושם אהרן חקוק על מטה לוי — ולהניחם לפני העדות. רש״י מבאר ״ומטה אהרן בתוך מטותם״: משה הניח את מטה אהרן בדיוק באמצע המטות, כדי שלא יוכלו לומר שפרח רק מפני שהונח קרוב יותר לשכינה.',
    }),
    commentary(rashi, { en: 'Bamidbar 17:23 · Why almonds blossomed in a single night', he: 'במדבר י״ז, כ״ג · מדוע גמל שקדים בלילה אחד' }, {
      en: 'Overnight, Aharon’s dry staff sprouted buds, open blossoms, and ripe almonds all at once. Why almonds (shekedim)? Rashi explains that the almond is the quickest of all fruits to blossom; so too, punishment comes quickly to one who contests the Kehunah, as happened to King Uziyahu.',
      he: 'בן לילה הוציא מטהו היבש של אהרן פרח, ציץ ושקדים גמורים. ולמה דווקא שקדים? רש״י מפרש שהשקד הוא הפרי הממהר להפריח מכל הפירות; אף המעורר על הכהונה, פורענותו ממהרת לבוא, כמו שמצינו בעוזיהו.',
    }),
    commentary(midrashRabbah, { en: 'Bamidbar 17:24 · Bamidbar Rabbah 18:23 · Twelve staves from one beam', he: 'במדבר י״ז, כ״ד · במדבר רבה י״ח, כ״ג · שנים עשר מטות מנסר אחד' }, {
      en: 'Scripture recounts that Moshe brought all twelve staves out before all Israel so each prince could examine them and take back his own dry staff (Bamidbar 17:24). Bamidbar Rabbah 18:23 records the debate over which staff Aharon’s was — Yehudah’s, Moshe’s, or twelve staves cut from a single wooden beam — teaching that no one could claim Aharon’s wood had been fresher or naturally moist.',
      he: 'הכתוב מספר שמשה הוציא את כל שנים עשר המטות לפני כל בני ישראל, וכל נשיא ראה אותם ולקח איש את מטהו היבש (במדבר י״ז, כ״ד). במדבר רבה י״ח, כ״ג מובאת המחלוקת איזה מטה היה של אהרן — של יהודה, של משה, או שנים עשר מטות שחתך משה מנסר עץ אחד — כדי שלא יאמר אדם שמטה אהרן היה לח ורענן מטבעו.',
    }),
    commentary(bavli, { en: 'Yoma 52b · Preserved before the Aron HaBris', he: 'יומא נ״ב ע״ב · שמור לפני ארון הברית' }, {
      en: 'The Gemara records that Mateh Aharon — still miraculously bearing its fresh blossoms and almonds — was preserved forever before the Aron HaBris alongside the Tzintzenes HaMan (jar of Manna) and the flask of Shemen HaMishchah (anointing oil). Generations later, when King Yoshiyahu foresaw the exile, he concealed the Aron together with Mateh Aharon and these sacred keepsakes in the hidden chambers beneath the Temple.',
      he: 'הגמרא מלמדת שמטה אהרן — בעודו נושא בנס את שקדיו ופרחיו — נשמר לדורות לפני ארון הברית לצד צנצנת המן וצלוחית שמן המשחה. דורות לאחר מכן, כשצפה יאשיהו המלך את החורבן, גנז את הארון יחד עם מטה אהרן וכלי הקודש האלה במטמוניות שמתחת למקדש.',
    }),
  ],
  tzelofchad_daughters: [
    commentary(bavli, { en: 'Bava Basra 119b · Wise, learned expounders of Torah, and righteous', he: 'בבא בתרא קי״ט ע״ב · חכמניות הן, דרשניות הן, צדקניות הן' }, {
      en: 'The Gemara honors the five daughters of Tzelofchad — Machlah, Noa, Choglah, Milkah, and Tirtzah — with a celebrated threefold praise: “Chachmaniyos hen, darshaniyos hen, tzidkaniyos hen” (“They are wise, they are learned expounders of Torah, and they are righteous”). They showed wisdom by presenting their question at the exact moment Moshe was teaching the laws of inheritance and yibum; Torah mastery by reasoning directly from Scripture that daughters should inherit when there is no son; and righteousness by marrying only men worthy of their noble stature.',
      he: 'הגמרא משבחת את חמש בנות צלפחד — מחלה, נעה, חוגלה, מלכה ותרצה — בשבח משולש נודע: ״חכמניות הן, דרשניות הן, צדקניות הן״. חכמניות היו שדיברו לפי השעה בדיוק כשעסק משה בדיני נחלות וייבום; דרשניות היו שדרשו בעומק התורה שאם אין בן ראוי שתירש הבת את נחלת אביה; וצדקניות היו שלא נישאו אלא להגונים להן.',
    }),
    commentary(rashi, { en: 'Bamidbar 26:64 · 27:1–4 · Bava Basra 119b · Unwavering love for Eretz Yisrael', he: 'במדבר כ״ו, ס״ד · כ״ז, א׳–ד׳ · בבא בתרא קי״ט ע״ב · חיבתן המופלאה לארץ ישראל' }, {
      en: 'Approaching Moshe, Elazar HaKohen, and the tribal princes at the entrance of Ohel Moed, the sisters asked for a permanent portion in the Land: “Why should our father’s name be withdrawn from his family because he had no son?” Rashi on 26:64 says that the women loved the Land, while the men said, “Let us appoint a leader and return to Egypt.” On 27:1 he links the sisters’ request to their ancestor Yosef, who also loved the Land. Bava Basra 119b adds that they were wise, skilled in interpreting the Torah, and righteous.',
      he: 'האחיות ניגשו אל משה, אלעזר הכהן והנשיאים בפתח אוהל מועד וביקשו אחוזת עולם בארץ: ״למה יגרע שם אבינו מתוך משפחתו כי אין לו בן״. רש״י (כ״ו, ס״ד) מפרש שהנשים היו מחבבות את הארץ, בעוד האנשים אמרו ״נתנה ראש ונשובה מצרימה״; ועל כ״ז, א׳ הוא תולה את בקשתן ביוסף, שחיבב את הארץ. בבא בתרא קי״ט ע״ב מוסיפה שבנות צלפחד חכמניות, דרשניות וצדקניות היו.',
    }),
    commentary(bavli, { en: 'Rashi on Bamidbar 27:5 · Sanhedrin 8a · Bava Basra 119a · Shabbos 32a', he: 'רש״י לבמדבר כ״ז, ה׳ · סנהדרין ח׳ ע״א · בבא בתרא קי״ט ע״א · שבת ל״ב ע״א' }, {
      en: 'Why was the halachah of inheritance hidden from Moshe at that very hour so that he brought their case directly before Hashem? Rashi on Bamidbar 27:5 offers two classic teachings: following Sanhedrin 8a, it was concealed after Moshe had stated “the matter too difficult for you, bring to me” (Devarim 1:17); and following Bava Basra 119a and Shabbos 32a, this worthy Torah chapter was destined to be revealed specifically through the merit of Tzelofchad’s daughters (“merit is brought about through the meritorious”).',
      he: 'מדוע נעלמה הלכת נחלות מעיני משה באותה שעה עד שהקריב את משפטן לפני ה׳? רש״י על במדבר כ״ז, ה׳ מביא שני טעמים: על פי סנהדרין ח׳ ע״א נעלמה ממנו מפני שאמר ״הדבר אשר יקשה מכם תקריבון אליי״ (דברים א׳, י״ז); ועל פי בבא בתרא קי״ט ע״א ושבת ל״ב ע״א ראויה הייתה פרשה זו שתיכתב דווקא על ידי בנות צלפחד, שמגלגלין זכות על ידי זכאי.',
    }),
    commentary(rashi, { en: 'Bamidbar 27:7 · “Justly do the daughters of Tzelofchad speak!”', he: 'במדבר כ״ז, ז׳ · ״כן בנות צלפחד דוברות״ — אשרי אדם שהמקום מודה לדבריו' }, {
      en: 'Hashem answered Moshe with immediate, ringing approval: “Ken b’nos Tzelofchad dovros” — “Justly do the daughters of Tzelofchad speak!” Rashi explains this extraordinary endorsement: “Thus is this very Torah chapter already written before Me on high — happy is the person whose words Hashem Himself affirms!” Their love for Eretz Yisrael and sharp halachic clarity merited an eternal portion of Scripture establishing the laws of inheritance for all generations.',
      he: 'מיד השיב ה׳ למשה בהסכמה מפורשת ונעלה: ״כן בנות צלפחד דוברות!״ רש״י מפרש דברים מרגשים אלו: ״כך כתובה פרשה זו לפניי במרום — יפה תבעו, אשרי אדם שהקב״ה מודה לדבריו!״ אהבתן הטהורה לארץ ישראל ודעתן הצלולה בתורה זיכו אותן לפרשה נצחית בתורה שבכתב הקובעת את סדר הנחלות לדורות.',
    }),
  ],
  yehoshua_shiloh_lots: [
    commentary({ en: 'Rashi & Radak', he: 'רש״י ורד״ק' }, { en: 'Yehoshua 18:1–9 · Erecting Ohel Moed at Shiloh and surveying the seven portions', he: 'יהושע י״ח, א׳–ט׳ · הקמת אוהל מועד בשילה וכתיבת שבעת חלקי הארץ בספר' }, {
      en: 'The whole congregation gathered at Shiloh and set up Ohel Moed. Rashi, citing Zevachim, describes a stone building below with the Yerios as its covering. Radak dates the move from Gilgal to fourteen years after Israel entered the Land: seven of conquest and seven of division. Seven tribes had not yet received their portions, so Yehoshua sent three men from each of them to map the land. Rashi notes (18:4) that the seven portions were not equal; each was fitted to the size of its tribe.',
      he: 'כל עדת בני ישראל נקהלו בשילה והשכינו שם את אוהל מועד. רש״י, על פי זבחים, מפרש שהיה שם בית של אבנים מלמטה ויריעות מלמעלה. הרד״ק מבאר שהיה זה לאחר ארבע עשרה שנה שעמד אוהל מועד בגלגל: שבע שכיבשו ושבע שחילקו. שבעה שבטים עדיין לא נחלו, ויהושע שלח שלושה אנשים מכל שבט לכתוב את הארץ. רש״י (י״ח, ד׳) מעיר ששבעת החלקים לא היו שווים, אלא לרב לפי ריבויו ולמעט לפי מיעוטו.',
    }),
    commentary(bavli, { en: 'Bava Basra 122a · The twin urns and the miracle of the Urim VeTumim', he: 'בבא בתרא קכ״ב ע״א · שתי הקלפיות ונס האורים ותומים' }, {
      en: 'The Gemara recounts the astonishing double miracle of dividing Eretz Yisrael at Shiloh: Elazar HaKohen Gadol, wearing the Urim VeTumim while Yehoshua and all Israel stood before him, announced beforehand by Ruach HaKodesh which parcel belonged to each tribe and then reached into the urn of tribes and the urn of borders — and every single time, the two lots drawn by Elazar matched his declaration exactly!',
      he: 'הגמרא מספרת על הנס הכפול והמופלא של חלוקת ארץ ישראל בשילה: אלעזר הכהן הגדול, מלובש באורים ותומים בעוד יהושע וכל ישראל עומדים לפניו, הכריז מראש ברוח הקודש איזה גבול עולה לאיזה שבט, ומיד טרף בקלפי של שבטים ובקלפי של תחומין — ובכל פעם ופעם תאמו שני הגורלות שעלו ביד אלעזר את דבריו בדיוק גמור!',
    }),
    commentary(rashi, { en: 'Bamidbar 26:55–56 · Bava Basra 122a · Peace among tribes through the sacred lot', he: 'במדבר כ״ו, נ״ה–נ״ו · בבא בתרא קכ״ב ע״א · שלום השבטים על פי הגורל' }, {
      en: 'Rashi explains that the lot was guided by Ruach HaKodesh, and that the lot itself spoke and announced which portion belonged to which tribe. Bava Basra 122a describes the procedure: Elazar wore the Urim VeTumim, and the names of the tribes and the boundaries of the portions were drawn from two urns. Each tribe could accept its portion as coming from Hashem.',
      he: 'רש״י מפרש שהגורל היה על פי רוח הקודש, ושהגורל עצמו היה מדבר ומכריז איזה תחום עולה לאיזה שבט. בבא בתרא קכ״ב ע״א מתארת את הסדר: אלעזר מלובש באורים ותומים, ושמות השבטים ותחומי הארץ עולים משתי קלפיות. כך יכול היה כל שבט לקבל את נחלתו כבאה מאת ה׳.',
    }),
    commentary(radak, { en: 'Yehoshua 19:51 · The heads of the fathers’ houses at the entrance of Ohel Moed', he: 'יהושע י״ט, נ״א · ראשי האבות פתח אוהל מועד' }, {
      en: 'The verse closes the division of the Land: Elazar HaKohen, Yehoshua, and the heads of the fathers’ houses apportioned it by lot in Shiloh, at the entrance of Ohel Moed. Radak explains that these were the heads of the family houses in each tribe. He cites the Sages, who learned from this verse the authority of a court over property: just as fathers bequeath to their children whatever they wish, so leaders may assign property among the people.',
      he: 'הכתוב חותם את חלוקת הארץ: אלעזר הכהן, יהושע וראשי האבות הנחילו אותה בגורל בשילה, פתח אוהל מועד. הרד״ק מפרש שהם ראשי בתי האבות שבכל שבט ושבט. הוא מביא מדברי חז״ל, שסמכו לפסוק זה את הכלל שהפקר בית דין הפקר: מה אבות מנחילים את בניהם כל מה שירצו, אף ראשים מנחילים את העם כל מה שירצו.',
    }),
  ],
  chanah_shiloh: [
    commentary(bavli, { en: 'Berachos 31a · Her voice was not heard', he: 'ברכות ל״א ע״א · וקולה לא יישמע' }, {
      en: 'The Gemara learns many laws of prayer from Chanah. “Only her lips moved” teaches that one who prays should form the words with the lips, and “her voice was not heard” teaches that one should not raise the voice in prayer.',
      he: 'הגמרא לומדת מחנה הלכות רבות בתפילה: ״רק שפתיה נעות״ — מכאן למתפלל שיחתוך בשפתיו; ״וקולה לא ישמע״ — מכאן שאסור להגביה קולו בתפילתו.',
    }),
    commentary(radak, { en: 'Shmuel I 1:17', he: 'שמואל א׳ א׳, י״ז' }, {
      en: 'Radak offers two readings of Eli’s words. They may be a prayer that Hashem grant Chanah’s request, or a prophecy telling her that Hashem would grant it.',
      he: 'הרד״ק מביא שני פירושים לדברי עלי: תפילה שייתן ה׳ את שאלתה, או נבואה שבישרה שה׳ ייתן את שאלתה.',
    }),
    commentary(rebbe, { en: 'Likkutei Sichos, Vol. 19, Rosh HaShanah–Vav Tishrei', he: 'לקוטי שיחות חלק י״ט, ראש השנה–ו׳ תשרי' }, {
      en: 'Chanah’s prayer shows how deeply personal requests can express devotion to Hashem. Her promise to dedicate the child to His service reveals what she meant by pouring out her soul.',
      he: 'תפילת חנה מלמדת שגם בקשה אישית עמוקה יכולה לבטא התמסרות לה׳. נדרה להקדיש את בנה לעבודתו מגלה את משמעות דבריה על שפיכת נפשה לפני ה׳.',
    }),
    commentary({ en: 'Rashi & Radak', he: 'רש״י ורד״ק' }, { en: 'Shmuel I 1:9, 24–28 · Eli’s seat and dedicating young Shmuel', he: 'שמואל א׳ א׳, ט׳, כ״ד–כ״ח · מושב עלי והקדשת שמואל הנער' }, {
      en: 'Eli was sitting beside the doorposts of the Heichal when Chanah came to pray. Rashi explains that he sat on a great chair that day because he had been appointed judge over Israel. Radak likewise explains “al mezuzas” as beside the doorposts, and he cites Sages who discuss who may sit in the Azarah and who taught that Eli was appointed Kohen Gadol on that day. After weaning Shmuel, Chanah brought him to Shiloh with bulls, flour, and wine. Radak explains that part was to be offered and part was for eating and drinking.',
      he: 'עלי ישב סמוך למזוזות ההיכל כשבאה חנה להתפלל. רש״י מפרש שאותו היום ישב על כיסא גדול, שנתמנה שופט על ישראל. אף הרד״ק מפרש ״על מזוזת״ — סמוך למזוזות, ומביא מדברי רבותינו שדנו מי רשאי לשבת בעזרה, ושדרשו שבאותו היום מינוהו כהן גדול. כשגמלה חנה את שמואל הביאה אותו לשילה עם פרים, קמח ויין, והרד״ק מפרש שמהם לזבוח ולהקריב ומהם לאכול ולשתות.',
    }),
  ],
  shmuel_shiloh_call: [
    commentary(rashi, { en: 'Shmuel I 3:3 · Resting in the Ezras Levi’im', he: 'שמואל א׳ ג׳, ג׳ · שוכב בעזרת הלויים' }, {
      en: 'Rashi explains that Shmuel lay in his own place, in the Ezras Levi’im, among the Levi’im who guarded the Sanctuary. He cites Targum Yonasan, which translates: “and Shmuel was lying in the court of the Levi’im.”',
      he: 'רש״י מפרש ששמואל שכב במקומו, בעזרת הלוויים השומרים את בית המקדש. הוא מביא את תרגום יונתן: ״ושמואל שכיב בעזרת לואי״.',
    }),
    commentary(radak, { en: 'Shmuel I 3:3 · How the verse is divided', he: 'שמואל א׳ ג׳, ג׳ · חלוקת הפסוק' }, {
      en: 'Radak joins “in the Heichal of Hashem” to the Lamp of G-d, not to Shmuel’s sleeping place, and shows that the cantillation divides the verse in the same way. The plain wording cannot mean that Shmuel lay in the Heichal, because only kings of the House of David may sit in the Azarah, and lying down there is certainly forbidden. If the verse speaks of the Menorah, he adds, the call came before dawn, while its lamps were still burning.',
      he: 'הרד״ק מחבר את ״בהיכל ה׳״ אל ״ונר אלוקים טרם יכבה״, ולא אל מקום שכיבתו של שמואל, ומראה שגם האתנחתא מחלקת כך את הפסוק. אי אפשר להבין ששמואל שכב בהיכל, שהרי אין ישיבה בעזרה אלא למלכי בית דוד, וכל שכן שכיבה. אם על נרות המנורה אמר הכתוב, הוא מוסיף, הייתה הקריאה קודם עלות השחר, בעוד הנרות דולקים.',
    }),
    commentary(bavli, { en: 'Kiddushin 72b · Yoma 38b · Before the Lamp of G-d went out', he: 'קידושין ע״ב ע״ב · יומא ל״ח ע״ב · ונר אלוקים טרם יכבה' }, {
      en: 'The Gemara reads “the Lamp of G-d had not yet gone out” — literally the Menorah burning through the night until morning (Shemos 27:21; Menachos 86b) — as a timeless sign of continuity in Israel: before the sun of Eli set, the sun of Shmuel HaRamasi was already rising in Shiloh.',
      he: 'הגמרא דורשת את הכתוב ״ונר אלוקים טרם יכבה״ — כפשוטו, אור המנורה הדולקת מערב עד בוקר (שמות כ״ז, כ״א; מנחות פ״ו ע״ב) — כסימן לרציפות ההנהגה בישראל: עד שלא כבתה שמשו של עלי, כבר זרחה שמשו של שמואל הרמתי בשילה.',
    }),
    commentary(metzudos, { en: 'Shmuel I 3:9–19 · None of his words fell to the ground', he: 'שמואל א׳ ג׳, ט׳–י״ט · לא הפיל מכל דבריו ארצה' }, {
      en: 'Eli told Shmuel to answer, “Speak, Hashem, for Your servant listens.” Metzudas David notes that Shmuel left out Hashem’s Name when he answered, because he still thought that it might not be Hashem who was speaking to him. On “lo hipil mi’kol devarav artzah” (3:19) he explains that Hashem did not let even the words Shmuel said on his own, not in prophecy, go unfulfilled.',
      he: 'עלי הורה לשמואל לענות ״דבר ה׳ כי שמע עבדך״. מצודת דוד מעיר ששמואל לא הזכיר את השם בתשובתו, כי חשב שמא עם כל זאת לא ה׳ הוא הדובר בו. על ״ולא הפיל מכל דבריו ארצה״ (ג׳, י״ט) הוא מפרש שאפילו דברים שאמר שמואל מעצמו, לא בנבואה, לא ביטל ה׳ אותם.',
    }),
  ],
  shiloh_aron_capture: [
    commentary(radak, { en: 'Shmuel I 4:4 · Why the Aron did not bring victory', he: 'שמואל א׳ ד׳, ד׳ · מדוע לא הביא הארון ניצחון' }, {
      en: 'Radak explains why the verse calls Hashem “Who dwells upon the Keruvim”: Hashem is close to all who call to Him in truth, and He would have answered them had it not been for their sins. This, he says, is why the verse mentions that Chofni and Pinchas were with the Aron. They, together with the sins of the people who went to battle, brought about the defeat.',
      he: 'הרד״ק מבאר מדוע נאמר כאן ״יושב הכרובים״: להודיע שה׳ קרוב לכל אשר יקראוהו באמת, ולולא העוונות היה נמצא להם. לכן, הוא אומר, הזכיר הכתוב שחפני ופנחס היו עם הארון: הם גרמו את המכשלה, עם עוונות ישראל הבאים למלחמה.',
    }),
    commentary(radak, { en: 'Shmuel I 4:13, 18 · Eli’s heart trembled for the Aron of Hashem', he: 'שמואל א׳ ד׳, י״ג, י״ח · ליבו של עלי חרד על ארון ה׳' }, {
      en: 'The verse says that Eli’s heart trembled for the Aron of Hashem. Radak finds this in the spelling as well: the word read “yad” is written “yach” (struck), because Eli’s heart was striking him in fear for the Aron. When the messenger mentioned that the Aron had been taken, Radak explains, Eli fell backward from the great pain that seized his heart.',
      he: 'הכתוב אומר ״כי היה לבו חרד על ארון האלוקים״. הרד״ק מוצא זאת גם בכתיב: המילה הנקראת ״יד״ נכתבת ״יך״, שהיה ליבו מכה אותו מפחד על הארון. כשהזכיר המבשר את ארון האלוקים, מפרש הרד״ק, נפל עלי לאחוריו מרוב כאב לב שאחזו.',
    }),
    commentary(bavli, { en: 'Zevachim 118b · 369 years at Shiloh, then Nov and Givon', he: 'זבחים קי״ח ע״ב · שלוש מאות שישים ותשע שנות שילה, ואחר כך נוב וגבעון' }, {
      en: 'The Gemara records that the Sanctuary stood at Shiloh for three hundred and sixty-nine years, uniquely built as a stone structure below roofed with the woven Yerios above. Following the capture of the Aron and the passing of Eli HaKohen, Shiloh was destroyed and the sacred service relocated first to Nov and later to Givon for fifty-seven years until King Shlomo erected the permanent Beis HaMikdash in Jerusalem.',
      he: 'הגמרא מלמדת שמשכן שילה עמד שלוש מאות שישים ותשע שנים, ובניינו היה מיוחד במינו — בית אבנים מלמטה ויריעות המשכן פרושות עליו מלמעלה. בעקבות שביית הארון ופטירת עלי הכהן חרבה שילה, ועבודת הקודש עברה תחילה לנוב ולאחר מכן לגבעון במשך חמישים ושבע שנים, עד שבנה שלמה המלך את בית העולמים בירושלים.',
    }),
    commentary(bavli, { en: 'Yoma 52b · Sotah 35a · The Aron carries those who carry it', he: 'יומא נ״ב ע״ב · סוטה ל״ה ע״א · ארון נושא את נושאיו' }, {
      en: 'The Sages teach the enduring miracle of the Aron HaBris: “Aron nosei es nos’av” — the Aron miraculously carried the very Levites who bore its poles (Sotah 35a), and Yoma 52b records both the Aron’s endurance until its concealment and the golden argaz returned alongside it in Shmuel I 6:8. Even during seven months in Philistine captivity, the Aron humbled every idol before it and returned untouched to Israel along its own straight path (Shmuel I 5–6).',
      he: 'חז״ל מלמדים על נסו המתמיד של ארון הברית: ״ארון נושא את נושאיו״ — הארון נשא בנס את הלויים שנשאוהו בכתף (סוטה ל״ה ע״א), ויומא נ״ב ע״ב מתעדת הן את גניזתו לדורות והן את הארגז ששלחו עמו פלשתים (שמואל א׳ ו׳, ח׳). גם בשבעת חודשי השבי בארץ פלשתים הכניע הארון את האלילים לפניו ושב בדרכו הישרה ובטהרתו אל גבול ישראל (שמואל א׳ ה׳–ו׳).',
    }),
  ],
  david_nov_lechem: [
    commentary(bavli, { en: 'Menachos 95b–96a · Shabbos exchange of the warm Lechem HaPanim', he: 'מנחות צ״ה ע״ב–צ״ו ע״א · סילוק לחם הפנים החם בשבת' }, {
      en: 'The Gemara deduces from Achimelech’s words — “the showbread that was removed from before Hashem to place warm bread on the day it was taken” (Shmuel I 21:7) — that David arrived at Nov on Shabbos at the exact hour when the twelve miraculously warm Lechem HaPanim loaves were lifted from the golden Shulchan and replaced with fresh loaves. Because no ordinary weekday bread was baked on Shabbos, only the newly removed consecrated loaves were on hand.',
      he: 'הגמרא מדייקת מדברי אחימלך — ״לחם הפנים המוסרים מלפני ה׳ לשום לחם חום ביום הילקחו״ (שמואל א׳ כ״א, ז׳) — שדוד הגיע אל נוב בשבת, בדיוק בשעה שבה סולקו שתים עשרה חלות לחם הפנים החמות בנס מעל השולחן והוחלפו בחלות חדשות. מפני שלא אפו לחם של חול בשבת, רק לחם הקודש שסולק זה עתה היה מצוי במקום.',
    }),
    commentary(bavli, { en: 'Yoma 83a–b · Menachos 95b–96a · Bulmus and the supreme law of pikuach nefesh', he: 'יומא פ״ג ע״א–ע״ב · מנחות צ״ה ע״ב–צ״ו ע״א · בולמוס ופיקוח נפש הדוחה איסורי קודשים' }, {
      en: 'The Gemara explains the halachic basis permitting Achimelech HaKohen to feed the consecrated Lechem HaPanim — ordinarily restricted strictly to Kohanim — to David, who was from the tribe of Yehudah: David was seized by bulmus, a sudden life-threatening collapse from hunger. Because pikuach nefesh (preserving a human life) overrides every ordinary prohibition of Kodashim, giving him the bread immediately was not merely permitted but a sacred duty.',
      he: 'הגמרא מבססת את ההיתר ההלכתי שאיפשר לאחימלך הכהן לתת את לחם הפנים הקדוש — האסור באכילה לזרים ומיוחד לכהנים בלבד — לדוד בן שבט יהודה: אחזו בולמוס, חולשת רעב המסכנת את החיים. מפני שפיקוח נפש דוחה את כל איסורי הקודשים הרגילים, מסירת הלחם להחיות את נפשו הייתה לא רק מותרת אלא מצווה דחופה.',
    }),
    commentary(rashi, { en: 'Shmuel I 21:5–7 · Bread for a non-Kohen, but not in tumah', he: 'שמואל א׳ כ״א, ה׳–ז׳ · לחם לזרים, אך לא לטמאים' }, {
      en: 'Rashi explains Achimelech’s condition: “With difficulty I can feed it to non-Kohanim, but I cannot feed it to those who are tamei.” David answered that his men were tahor. Rashi adds that once the bread had been removed from the Shulchan and the bazichim had been burned, it was already close to ordinary food, and that David was seized by bulmus and in danger.',
      he: 'רש״י מפרש את תנאו של אחימלך: ״בקושי אני מאכילן לזרים, אך זה אי אפשר שאאכילנו לטמאים״. דוד השיב שכלי הנערים קודש, כלומר טהורים. רש״י מוסיף שמשנסתלק הלחם מעל השולחן והקטירו את הבזיכין, קרוב הוא להיות חולין, ושדוד אחזו בולמוס ומסוכן היה.',
    }),
    commentary(radak, { en: 'Shmuel I 21:9–10 · Goliath’s sword wrapped behind the Ephod', he: 'שמואל א׳ כ״א, ט׳–י׳ · חרב גוליית לוטה בשמלה אחרי האפוד' }, {
      en: 'Radak explains why Goliath’s captured sword was preserved wrapped in a cloth behind the Ephod inside the Sanctuary of Nov: it stood as a quiet memorial of the miraculous salvation Hashem wrought for Israel in the Valley of Elah. Rashi (citing Targum Yonasan) reads “acharei ha’ephod” not as behind the vestment, but as after inquiring through the Ephod — while Doeg HaAdomi looked on inside the court (Shmuel I 21:8; Sanhedrin 93b, 106b).',
      he: 'הרד״ק מבאר מדוע נשמרה חרבו של גוליית לוטה בשמלה מאחורי האפוד במשכן נוב: היא הופקדה שם כזיכרון לתשועה הניסית שעשה ה׳ לישראל בעמק האלה. רש״י (על פי תרגום יונתן) מפרש ״אחרי האפוד״ — לאחר ששאל באפוד — בעוד דואג האדומי עומד ורואה בתוך החצר (שמואל א׳ כ״א, ח׳; סנהדרין צ״ג ע״ב, ק״ו ע״ב).',
    }),
  ],
  david_aron_jerusalem: [
    commentary(bavli, { en: 'Sotah 35a · Divrei HaYamim I 15:13–15 · “Ba’katef yisa’u” — The Aron carries its bearers', he: 'סוטה ל״ה ע״א · דברי הימים א׳ ט״ו, י״ג–ט״ו · ״בכתף ישאו״ — ארון נושא את נושאיו' }, {
      en: 'Why did King David’s first attempt to bring the Aron HaBris to Jerusalem end in tragedy when Uzzah reached out to steady it upon an ox-cart? The Gemara in Sotah 35a explains that placing the Aron on a wagon overlooked the Torah’s explicit command concerning the sons of Kehas: “ba’katef yisa’u” — “they shall carry it upon their shoulders” (Bamidbar 7:9). Even more deeply, Chazal reveal that the sacred Aron never needed mortal support, for “Aron nosei es nos’av” — the Aron itself miraculously carried those who carried it! Correcting the oversight, David sanctified the Kohanim and Levi’im so they bore the golden Aron strictly upon their shoulders with its staves, exactly as Moshe had commanded.',
      he: 'מדוע נכשל ניסיונו הראשון של דוד המלך להעלות את ארון הברית לירושלים כששלח עוזא את ידו לאחוז בו מעל עגלת הבקר? הגמרא בסוטה ל״ה ע״א מבארת שהנחת הארון על עגלה התעלמה מציווי התורה המפורש לבני קהת: ״בכתף ישאו״ (במדבר ז׳, ט׳). ויתר על כן מגלים חז״ל שהארון הקדוש מעולם לא נזקק לתמיכת יד אדם, שכן ״ארון נושא את נושאיו״ — הארון עצמו היה נושא בנס את הלויים הנושאים אותו! משתיקן דוד את הדבר, קידש את הכהנים והלויים ונשאו את ארון הזהב בכתפם במוטות כמצוות משה.',
    }),
    commentary(bavli, { en: 'Sotah 35b · Shmuel II 6:13 · Offerings every six paces and joyous Levitical song', he: 'סוטה ל״ה ע״ב · שמואל ב׳ ו׳, י״ג · קרבנות בכל שישה צעדים ושירת הלויים' }, {
      en: 'Scripture records that once the bearers of the Aron stepped forward six paces, King David sacrificed an ox and a fattened calf (Shmuel II 6:13). Harmonizing this verse with the seven bulls and seven rams of Divrei HaYamim I 15:26, the Gemara in Sotah 35b cites two extraordinary traditions of exuberance: one Sage teaches that David offered an ox and a fattened calf at every single pace and seven bulls and seven rams every six paces, while another explains that every six paces he brought an ox and a fattened calf as harps, lyres, cymbals, and silver trumpets resounded along the entire ascent to Jerusalem.',
      he: 'הכתוב מספר שמשצעדו נושאי ארון ה׳ שישה צעדים, זבח דוד המלך שור ומריא (שמואל ב׳ ו׳, י״ג). ביישוב הכתוב עם שבעת הפרים ושבעת האילים שבדברי הימים א׳ ט״ו, כ״ו, מביאה הגמרא בסוטה ל״ה ע״ב שתי מסורות מופלאות של שמחה והודאה: יש אומרים שדוד הקריב שור ומריא על כל צעד וצעד ושבעה פרים ושבעה אילים על כל שישה צעדים, ויש אומרים שבכל שישה צעדים זבח שור ומריא בעוד כינורות, נבלים, מצלתיים וחצוצרות מלווים בשיר וזמרה את העלייה לירושלים.',
    }),
    commentary({ en: 'Rashi & Radak', he: 'רש״י ורד״ק' }, { en: 'Shmuel II 6:14–22 · The white linen ephod and royal humility before Hashem', he: 'שמואל ב׳ ו׳, י״ד–כ״ב · אפוד הבד וענוות המלך לפני ה׳' }, {
      en: 'Rashi identifies David’s linen ephod as a robe of fine linen. Radak explains David’s answer to Michal: he danced before Hashem because Hashem had honored and chosen him, and it was fitting that he make light of himself for Hashem’s honor. To be lowly before Hashem, Radak writes, “is no disgrace but honor.”',
      he: 'רש״י מפרש את אפוד הבד שחגר דוד כמעיל בוץ. הרד״ק מבאר את תשובת דוד למיכל: הוא רקד לפני ה׳ לפי שה׳ כיבדו ובחר בו, וראוי לו שיקל עצמו לכבודו. על ״והייתי שפל בעיני״ כותב הרד״ק: ״לפניו לכל דבר, ואין זה קלון אלא כבוד״.',
    }),
    commentary(rashi, { en: 'Shmuel II 6:17–19 · The Tent in Zion and festive gifts to every household', he: 'שמואל ב׳ ו׳, י״ז–י״ט · האוהל בציון ומתנות השמחה לכל העם' }, {
      en: 'After setting the Aron in the tent he had pitched for it, David brought Olos and Shelamim, blessed the people in the Name of Hashem, and gave food to every man and woman. Rashi, following Pesachim 36b, explains two rare words in the list: “eshpar” is one-sixth of a bull, and “ashishah” is a cask of wine.',
      he: 'לאחר שהציג את הארון באוהל שנטה לו, הקריב דוד עולות ושלמים, בירך את העם בשם ה׳ וחילק מזון לכל איש ואישה. רש״י, על פי פסחים ל״ו ע״ב, מפרש שתי מילים נדירות ברשימה: ״אשפר״ — אחד משישה בפר, ו״אשישה״ — גרב של יין.',
    }),
  ],
  david_aravnah: [
    commentary(radak, { en: 'Divrei HaYamim I 21:25', he: 'דברי הימים א׳ כ״א, כ״ה' }, {
      en: 'Radak brings the Sages’ account that each of the twelve tribes contributed fifty shekalim. This reconciles the fifty in Shmuel with the six hundred in Divrei HaYamim and makes the purchase a shared act of Israel.',
      he: 'הרד״ק מביא את דברי חז״ל שכל אחד משנים עשר השבטים נתן חמישים שקלים. כך מתיישבים חמישים השקלים שבשמואל עם שש מאות השקלים שבדברי הימים, והקנייה משותפת לכל ישראל.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Beis HaBechirah 2:1–2', he: 'משנה תורה, הלכות בית הבחירה ב׳, א׳–ב׳' }, {
      en: 'Rambam rules that the altar’s site is fixed. He records the tradition that David and Shlomo built on the very place where Avraham bound Yitzchak.',
      he: 'הרמב״ם פוסק שמקומו של המזבח קבוע. הוא מביא את המסורת שדוד ושלמה בנו אותו במקום שבו עקד אברהם את יצחק.',
    }),
    commentary(bavli, { en: 'Zevachim 116b · Fifty silver shekalim and six hundred gold shekalim', he: 'זבחים קט״ז ע״ב · חמישים שקלי כסף ושש מאות שקלי זהב' }, {
      en: 'Zevachim 116b preserves two classic resolutions reconciling Shmuel II 24:24 (fifty silver shekalim) with Divrei HaYamim I 21:25 (six hundred gold shekalim): either David collected fifty shekalim from each of the twelve tribes (600 total), or — per Rabbi Elazar ben Shammua — fifty silver shekalim paid for the oxen, wood, and altar site itself while six hundred gold shekalim purchased the entire Temple Mount site.',
      he: 'זבחים קט״ז ע״ב מביאה שני יישובים למקראות בין שמואל ב׳ כ״ד, כ״ד (חמישים שקלי כסף) לדברי הימים א׳ כ״א, כ״ה (שש מאות שקלי זהב): שגבה דוד חמישים שקלים מכל אחד משנים עשר השבטים, או — כדברי רבי אלעזר בן שמוע — חמישים שקלי כסף תמורת הבקר, העצים ומקום המזבח ושש מאות שקלי זהב תמורת שטח המקדש כולו.',
    }),
    commentary(malbim, { en: 'Divrei HaYamim I 21:28', he: 'דברי הימים א׳ כ״א, כ״ח' }, {
      en: 'Malbim explains how David recognized the site of the future Temple. Fire came down and the plague stopped, and David had been directed to sacrifice at the threshing floor even though the Mishkan and its altar were in Givon.',
      he: 'המלבי״ם מסביר כיצד הכיר דוד את מקום המקדש העתיד. אש ירדה מן השמים והמגפה נעצרה, ודוד נצטווה להקריב בגורן אף שהמשכן והמזבח היו אז בגבעון.',
    }),
  ],
  shmuel_david_blueprint: [
    commentary({ en: 'Talmud Bavli · Rashi', he: 'תלמוד בבלי · רש״י' }, { en: 'Zevachim 54b · “She’hayu yoshvin b’Ramah v’oskin b’noyo shel olam”', he: 'זבחים נ״ד ע״ב · ״שהיו יושבין ברמה ועוסקין בנויו של עולם״' }, {
      en: 'Zevachim 54b and Rashi recount how Shmuel HaNavi and King David sat together in Ramah studying Sefer Yehoshua and Devarim to pinpoint the exact chosen site of the Beis HaMikdash on Har HaMoriah — “she’hayu yoshvin b’Ramah v’oskin b’noyo shel olam” (“they sat in Ramah and occupied themselves with the beauty of the world”). Checking the elevation and tribal borders of Yehudah and Binyamin, they initially considered Ein Eitam before determining that lowering the site slightly fulfilled “u’vein kesefav shachen” (Devarim 33:12), seating the Sanctuary upon Binyamin’s ridge.',
      he: 'בזבחים נ״ד ע״ב וברש״י מתואר כיצד ישבו שמואל הנביא ודוד המלך יחד ברמה ועיינו בספר יהושע ובספר דברים כדי לברר את מקומו המדויק של בית המקדש בהר המוריה — ״שהיו יושבין ברמה ועוסקין בנויו של עולם״. לאחר שבדקו את גובה הארץ ואת גבול יהודה ובנימין, סברו תחילה לבנותו בעין עיטם ולבסוף הכריעו להורידו מעט כדי לקיים ״ובין כתפיו שכן״ (דברים ל״ג, י״ב) בחלקו של בנימין.',
    }),
    commentary({ en: 'Tanach · Midrash Shmuel · Mefaresh (attributed to Rashi) & Radak', he: 'תנ״ך · מדרש שמואל · המפרש (המיוחס לרש״י) ורד״ק' }, { en: 'Divrei HaYamim I 28:11–19 · Midrash Shmuel 15:3 · “Ha’kol b’chsav mi’yad Hashem alai hiskil”', he: 'דברי הימים א׳ כ״ח, י״א–י״ט · מדרש שמואל ט״ו, ג׳ · ״הכול בכתב מיד ה׳ עלי השכיל״' }, {
      en: 'Midrash Shmuel 15:3, Rashi, and Radak on Divrei HaYamim I 28:11–19 explain that King David handed Shlomo the prophetic scroll (Megillas Beis HaMikdash) — “ha’kol b’chsav mi’yad Hashem alai hiskil” (“all in writing from the hand of Hashem upon me, He made me understand”). Transmitted from the prophets to David and from David to Shlomo, this scroll laid out the design of every court, Ulam, Heichal, upper chamber, and treasury — while Divrei HaYamim I 28:14–18 specifies the weights of the gold and silver vessels.',
      he: 'מדרש שמואל (ט״ו, ג׳), רש״י והרד״ק על דברי הימים א׳ כ״ח, י״א–י״ט מבארים שדוד המלך מסר לשלמה את מגילת בית המקדש שניתנה בנבואה — ״הכול בכתב מיד ה׳ עלי השכיל״. מגילה זו נמסרה מן הנביאים לדוד ומדוד לשלמה, ופירטה כל אולם, היכל, עלייה ולשכה — ודברי הימים א׳ כ״ח, י״ד–י״ח מפרט את משקלות כלי הזהב והכסף.',
    }),
    commentary({ en: 'Tanach · Mefaresh (attributed to Rashi) & Metzudas David', he: 'תנ״ך · המפרש (המיוחס לרש״י) ומצודת דוד' }, { en: 'Divrei HaYamim I 28:18 · The golden Merkavah of the Keruvim in the Devir', he: 'דברי הימים א׳ כ״ח, י״ח · תבנית המרכבה — כרובי הזהב הסוככים על הארון בדביר' }, {
      en: 'The commentary attributed to Rashi explains that the golden “Merkavah” in David’s plan means the Keruvim, upon which the Shechinah rides, with their wings spread over the Aron. Metzudas David adds that these Keruvim stood on the floor of the Devir and that they are called a Merkavah because they resembled the living creatures of the prophetic Merkavah.',
      he: 'הפירוש המיוחס לרש״י מבאר ש״תבנית המרכבה״ שמסר דוד הם הכרובים שהשכינה רוכבת עליהם, הפורשים כנפיהם וסוככים על הארון. מצודת דוד מוסיף שהכרובים האלה עמדו על הארץ, ונקראו מרכבה על שם שהיו דומים לחיות המרכבה.',
    }),
    commentary({ en: 'Tanach · Mefaresh (attributed to Rashi) & Metzudas David', he: 'תנ״ך · המפרש (המיוחס לרש״י) ומצודת דוד' }, { en: 'Divrei HaYamim I 28:20 · “Chazak v’ematz va’aseh” — David’s charge to Shlomo', he: 'דברי הימים א׳ כ״ח, כ׳ · ״חזק ואמץ ועשה״ — ברכת דוד לשלמה עד תום מלאכת בית ה׳' }, {
      en: 'The commentary attributed to Rashi links “chazak v’ematz” (be strong and courageous) to Hashem’s promise: Shlomo’s kingship would endure if he stayed firm in keeping the mitzvos. Metzudas David explains “do not fear” as an answer to a practical worry: Shlomo should not think that he would be unable to finish the work, because Hashem would be with him until all of it was complete.',
      he: 'הפירוש המיוחס לרש״י קושר את ״חזק ואמץ״ להבטחת ה׳: מלכות שלמה תתקיים אם יחזק לעשות את המצוות. מצודת דוד מפרש את ״אל תירא״ כתשובה לחשש מעשי: שלא יחשוב שלא יוכל לגמור את הכול, כי ה׳ יהיה עמו עד אשר ישלים את כל המלאכה.',
    }),
  ],
  shlomo_givon_dream: [
    commentary(bavli, { en: 'Zevachim 118b · Fifty-seven years of Nov and Givon', he: 'זבחים קי״ח ע״ב · חמישים ושבע שנות נוב וגבעון' }, {
      en: 'The Gemara calculates that following the destruction of Shiloh, the portable Mishkan stood at Nov and then at Givon for a combined fifty-seven years, during which private bamos were permitted across Israel. At Givon stood the original copper Mizbeach crafted by Betzalel in the wilderness and the Ohel Moed tent, even while the Aron HaBris already rested inside the tent King David had pitched in Jerusalem.',
      he: 'הגמרא מחשבת שלאחר חורבן שילה עמד המשכן בנוב ולאחר מכן בגבעון במשך חמישים ושבע שנים יחד, ובימיהן היו הבמות מותרות בישראל. בגבעון ניצב מזבח הנחושת המקורי שעשה בצלאל במדבר עם אוהל מועד, אף על פי שארון הברית כבר נח בתוך האוהל שנטה לו דוד המלך בירושלים.',
    }),
    commentary({ en: 'Rashi & Radak', he: 'רש״י ורד״ק' }, { en: 'Melachim I 3:5–9 · “A listening heart” (Lev Shomea)', he: 'מלכים א׳ ג׳, ה׳–ט׳ · ״לב שומע״ וענוות ״נער קטון״' }, {
      en: 'Rashi and Radak calculate that Shlomo was twelve years old when he called himself “na’ar katan” (a small lad). Radak explains “lev shomea” as an understanding heart. Rashi explains why the task weighed on him: a large nation has many disputes, and Shlomo feared that he would be answerable before Hashem for any wrong judgment in Israel.',
      he: 'רש״י והרד״ק מחשבים ששלמה היה בן שתים עשרה שנה כשאמר על עצמו ״נער קטן״. הרד״ק מפרש ״לב שומע״ — לב מבין. רש״י מבאר מדוע כבדה עליו המשימה: מתוך שהעם רבים יש להם עסקים רבים ובאים לדין, ושלמה חשש שייענש על כל משפט שאינו כדין בישראל.',
    }),
    commentary(midrashRabbah, { en: 'Shir HaShirim Rabbah 1:9 · Asking for wisdom brings all treasure with it', he: 'שיר השירים רבה א׳, ט׳ · המבקש חכמה זוכה לכל האוצרות עמה' }, {
      en: 'Shir HaShirim Rabbah illustrates why Shlomo’s request so pleased Hashem through a parable of a beloved royal advisor told by his sovereign to ask for any gift. Reasoning that gold and silver soon pass while asking for the king’s own daughter would bring every royal honor and treasure along with her, he asked for the princess; so too Shlomo asked for wisdom alone, knowing that all honor and treasure come with wisdom.',
      he: 'שיר השירים רבה ממשיל את שמחת הקב״ה בבקשתו של שלמה ליועץ חביב שהמלך אמר לו לשאול כל מתנה שירצה. חשב היועץ בליבו שדברי כסף וזהב כלים ואילו אם יבקש את בת המלך עצמה יבואו עמה כל הכבוד והאוצרות, וכך שאל את בת המלך; אף שלמה ביקש חכמה בלבד, ביודעו שכל הכבוד והאוצרות באים עמה.',
    }),
    commentary({ en: 'Rashi & Radak', he: 'רש״י ורד״ק' }, { en: 'Melachim I 3:15 · Standing before the Aron HaBris in Jerusalem', he: 'מלכים א׳ ג׳, ט״ו · עלייה לירושלים לעמוד לפני ארון הברית' }, {
      en: 'Rashi explains how Shlomo knew that the dream was true: when he awoke he heard a bird chirping and understood its language, and a dog barking and understood it too. He made the feast out of joy that the dream was true. Radak explains that Shlomo rejoiced in the good gift Hashem had given him, and so he came to Jerusalem and brought offerings before the Aron.',
      he: 'רש״י מפרש כיצד ידע שלמה שחלומו אמת: כשהקיץ שמע עוף מצפצף והבין לשונו, כלב נובח והבין לשונו. את המשתה עשה משמחת ליבו, שהבין שחלומו אמת. הרד״ק מבאר ששמח במתנה הטובה שנתן לו ה׳, ובא לירושלים והעלה עולות ושלמים לפני ארון ברית ה׳.',
    }),
  ],
  rishon_shamir_build: [
    commentary(bavli, { en: 'Gittin 68a–b · Sotah 48b · The Shamir', he: 'גיטין ס״ח ע״א–ע״ב · סוטה מ״ח ע״ב · השמיר' }, {
      en: 'To build the First Temple without iron tools, King Shlomo sought the barleycorn-sized Shamir created on the eve of the first Shabbos (Avos 5:6). Sotah 48b records how it was kept wrapped in tufts of wool inside a lead vessel packed with barley bran, silently cleaving massive ashlars along marked lines with zero metal contact.',
      he: 'כדי לבנות את הבית הראשון בלא כלי ברזל ביקש שלמה המלך את השמיר, שברייתו כשעורה ונברא בין השמשות (אבות ה׳, ו׳). בסוטה מ״ח ע״ב מתואר שמשמרין אותו כרוך בספוגין של צמר בתוך כלי של עופרת מלא סובין של שעורים, והוא מבקע בדממה אבני גזית עצומות בלא מגע ברזל.',
    }),
    commentary({ en: 'Rashi · Mishnah', he: 'רש״י · משנה' }, { en: 'Melachim I 6:7 · Middos 3:4 · No iron lifted', he: 'מלכים א׳ ו׳, ז׳ · מידות ג׳, ד׳ · בלי כלי ברזל' }, {
      en: 'Rashi explains that the stones were set in the walls just as they had been brought from the mountain, cut by the Shamir and not dressed with iron tools; he notes that this is disputed in Sotah 48b. Mishnah Middos 3:4 gives the reason that iron may not touch the stones of the Altar: iron was created to shorten life and the Altar to lengthen it, and what shortens life should not be lifted against what lengthens it.',
      he: 'רש״י מפרש שהאבנים ניתנו בחומת הבניין כמו שהסיעו אותן מן ההר על ידי השמיר, ולא סיתתו אותן בכלי ברזל; והוא מציין שהדבר שנוי במחלוקת בסוטה מ״ח ע״ב. משנת מידות ג׳, ד׳ נותנת את הטעם שאין ברזל נוגע באבני המזבח: הברזל נברא לקצר ימיו של אדם והמזבח נברא להאריך ימיו, ואינו בדין שיונף המקצר על המאריך.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Beis HaBechirah 1:9 · Melachim I 6:15–22', he: 'משנה תורה, הלכות בית הבחירה א׳, ט׳ · מלכים א׳ ו׳, ט״ו–כ״ב' }, {
      en: 'Rambam rules that no projecting bare wood may ever be built into the Sanctuary structure. Inside Shlomo’s Heichal and Devir, every cedar wall panel and cypress (broshim) floor plank was completely overlaid with pure gold (Melachim I 6:15–22), leaving zero exposed wood anywhere within the inner sanctum.',
      he: 'הרמב״ם פוסק שאין בונין במקדש עץ בולט וגלוי כלל. בהיכל ובדביר של שלמה חופו כל לוחות הארז שעל קירות האבן וקורות הברושים שברצפה בזהב טהור עד תום כל הבית (מלכים א׳ ו׳, ט״ו–כ״ב), ולא נראה שום עץ חשוף בפנים המקדש.',
    }),
    commentary(metzudos, { en: 'Melachim I 6:11–13 · The condition for the Shechinah’s Presence', he: 'מלכים א׳ ו׳, י״א–י״ג · התנאי להשראת השכינה' }, {
      en: 'In the middle of the account of the construction, Hashem speaks to Shlomo about the House he is building. Metzudas David explains the message: however beautiful the building, Hashem will rest His Shechinah in it only if Shlomo follows His statutes. Then He will fulfill His promise to dwell there.',
      he: 'באמצע תיאור הבנייה מדבר ה׳ אל שלמה על הבית שהוא בונה. מצודת דוד מפרש: עם כל יופיו של הבניין, לא ישרה ה׳ בו את שכינתו אלא אם ילך שלמה בחוקותיו; ואז יקיים את הבטחתו להשרות בו את השכינה.',
    }),
  ],
  shlomo_dedication: [
    commentary(rashi, { en: 'Melachim I 8:8 · The ends of the poles', he: 'מלכים א׳ ח׳, ח׳ · ראשי הבדים' }, {
      en: 'Rashi explains that the ends of the Aron’s poles pressed against the curtain and could be discerned from the Kodesh. The curtain concealed the poles themselves, so the verse can say both that they were seen and that they were invisible from outside.',
      he: 'רש״י מסביר שראשי בדי הארון דחקו בפרוכת והיו ניכרים מן הקודש. הפרוכת הסתירה את הבדים עצמם, וכך אפשר לומר גם שנראו וגם שלא נראו החוצה.',
    }),
    commentary(radak, { en: 'Melachim I 8:12 · To dwell in the thick cloud', he: 'מלכים א׳ ח׳, י״ב · לשכון בערפל' }, {
      en: 'Radak relates the cloud seen at the dedication to Hashem’s promise to appear in a cloud above the Kapores. Shlomo therefore understood the cloud as a revelation of Divine glory in the newly dedicated House.',
      he: 'הרד״ק מקשר את ענן החנוכה להבטחת ה׳ להיראות בענן על הכפורת. כך הבין שלמה שהענן מעיד על גילוי כבוד ה׳ בבית שנחנך.',
    }),
    commentary(metzudos, { en: 'Melachim I 8:27–30', he: 'מלכים א׳ ח׳, כ״ז–ל׳' }, {
      en: 'Shlomo asks how a building could contain the One whom even the heavens cannot hold. He asks that Hashem attend to prayers directed toward the House and hear them from heaven.',
      he: 'שלמה שואל כיצד יוכל בית להכיל את מי שאף השמים אינם יכולים להכילו. הוא מבקש שה׳ יפנה אל התפילות הנישאות כלפי הבית וישמע אותן מן השמים.',
    }),
    commentary(ralbag, { en: 'Melachim I 6–7 · Architecture of Solomon’s House', he: 'מלכים א׳ ו׳–ז׳ · מבנה בית שלמה' }, {
      en: 'Ralbag synthesizes Solomon’s complete building plan — the three-tier Yatzi’a ledges, outward-splayed Shkufim Atumim windows, bronze pillars Yachin and Boaz, ten wheeled Mechonot, and the Ulam height divergence with Divrei HaYamim II 3:4.',
      he: 'הרלב״ג מסכם את תכנית בניין שלמה כולה: מגרעות שלוש קומות היציע, חלוני שקופים אטומים, עמודי יכין ובועז, עשר המכונות האופניות ושאלת גובה האולם לעומת דברי הימים ב׳ ג׳, ד׳.',
    }),
    commentary(aruchHaAsid, { en: 'Hilchos Beis HaBechirah, Siman 12–13', he: 'הלכות בית הבחירה, סימן י״ב–י״ג' }, {
      en: 'Aruch HaShulchan Ha’Asid reviews the orientation of the Aron and its ten-amah poles reaching the Paroches inside the newly dedicated Devir.',
      he: 'ערוך השולחן העתיד סוקר את העמדת הארון ובדיו בני עשר האמות המגיעים עד הפרוכת בתוך הדביר שנחנך.',
    }),
  ],
  parashas_hamelech_torah: [
    commentary({ en: 'Rashi · Talmud Bavli', he: 'רש״י · תלמוד בבלי' }, { en: 'Devarim 17:18 · Sanhedrin 21b · “Mishneh haTorah ha’zos” — Two royal Sifrei Torah checked in the Azarah', he: 'דברים י״ז, י״ח · סנהדרין כ״א ע״ב · ״משנה התורה הזאת״ — שני ספרי תורה של המלך המוגהים מספר העזרה' }, {
      en: 'Rashi on Devarim 17:18 and the Gemara in Sanhedrin 21b derive from the wording “mishneh haTorah ha’zos” that a Jewish king writes two Sifrei Torah (beyond any scroll he inherited): one scroll safeguarded in his royal treasury (beis genazav), and a second compact scroll that goes out and comes in with him wherever he turns. Both scrolls are carefully checked and corrected against the authoritative master Sefer Torah preserved inside the Azarah.',
      he: 'רש״י על דברים י״ז, י״ח והגמרא בסנהדרין כ״א ע״ב לומדים מן הלשון ״משנה התורה הזאת״ שמלך ישראל כותב לעצמו שני ספרי תורה (מלבד מה שהניחו לו אבותיו): אחד שמונח בבית גנזיו, וספר תורה קטן שני שנכנס ויוצא עמו לכל מקום. את שני הספרים מגיהים בדיוק מתוך ספר התורה שבעזרה על פי בית דין של שבעים ואחד.',
    }),
    commentary({ en: 'Talmud Bavli · Rambam', he: 'תלמוד בבלי · רמב״ם' }, { en: 'Sanhedrin 21b–22a · Hilchos Melachim 3:1 · Bound upon his arm — “Shivisi Hashem l’negdi samid”', he: 'סנהדרין כ״א ע״ב–כ״ב ע״א · הלכות מלכים ג׳, א׳ · קשור בזרועו כקמיע — ״שויתי ה׳ לנגדי תמיד״' }, {
      en: 'Sanhedrin 21b–22a describes how the king carries his compact Sefer Torah bound respectfully upon his arm like an amulet (k’kamei’a), while Rambam (Hilchos Melachim 3:1) codifies that a king writes a second scroll if he inherited none (or adds one to an inherited scroll) so it accompanies him wherever he goes — in war, in judgment, and at his table — fulfilling “Shivisi Hashem l’negdi samid” (“I have set Hashem before me always,” Tehillim 16:8), leaving it reverently outside only when entering a place unfit for sacred writings.',
      he: 'בסנהדרין כ״א ע״ב–כ״ב ע״א מבואר שהמלך נושא את ספר התורה הקטן כשהוא קשור בזרועו כקמיע (ובספר החינוך תק״ג — בזרוע שמאל כתפילין), ואילו הרמב״ם (הלכות מלכים ג׳, א׳) פוסק שהמלך כותב לעצמו ספר תורה נוסף אם לא הניחו לו אבותיו (או בנוסף על ספר אבותיו), כך שהוא עמו תמיד: יוצא למלחמה והוא עמו, נכנס והוא עמו, יושב בדין והוא עמו, מיסב לאכול והוא כנגדו — לקיים ״שויתי ה׳ לנגדי תמיד״ (תהילים ט״ז, ח׳), ואינו מניחו אלא כשהוא נכנס למקום שאין כבוד לספר תורה להיכנס אליו.',
    }),
    commentary({ en: 'Rashi & Sforno', he: 'רש״י וספורנו' }, { en: 'Devarim 17:18–20 · Daily reading so that he learns to fear Hashem', he: 'דברים י״ז, י״ח–כ׳ · קריאה יומיומית למען ילמד ליראה' }, {
      en: 'The Torah itself gives the purpose of the king’s daily reading: that he learn to fear Hashem, and that his heart not grow haughty over his brothers. Sforno explains how study leads to awe: the Torah teaches the greatness and providence of Hashem, and knowing them brings a person to fear Him. Rashi adds that a king who does this is worthy that his kingship endure. He also learns from King Shaul that even a minor command of a prophet must be kept.',
      he: 'התורה עצמה נותנת את טעם קריאתו היומיומית של המלך: ״למען ילמד ליראה את ה׳ אלוקיו״ ו״לבלתי רום לבבו מאחיו״. הספורנו מבאר כיצד הלימוד מביא ליראה: התורה מורה את גדולתו והשגחתו של ה׳ יתברך, וידיעת זה מחייבת את המורא. רש״י מוסיף שאם עשה כן, כדאי הוא שתתקיים מלכותו; ומשאול הוא לומד שיש לשמור אפילו מצווה קלה של נביא.',
    }),
    commentary({ en: 'Rashi & Radak', he: 'רש״י ורד״ק' }, { en: 'Melachim II 11:14, 23:3 · The king’s dedicated standing place beside the royal pillar in the First Temple', he: 'מלכים ב׳ י״א, י״ד · כ״ג, ג׳ · מקום עמידתו הקבוע של המלך על העמוד בבית ראשון' }, {
      en: 'Scripture notes the king’s standing place at two covenants in the First Temple: the crowning of King Yoash (Melachim II 11:14) and King Yoshiyahu’s renewal of the covenant (23:3). Rashi explains “the pillar” as the place where the king stood in the House of Hashem. Radak explains “on the pillar” as beside it, and cites Targum Yonasan, which refers to a colonnade; there, he says, was a place of honor set aside for the king.',
      he: 'הכתוב מציין את מקום עמידת המלך בשתי בריתות בבית ראשון: המלכת יואש (מלכים ב׳ י״א, י״ד) וחידוש הברית בידי יאשיהו (כ״ג, ג׳). רש״י מפרש ״העמוד״ — מעמד המלך בבית ה׳. הרד״ק מפרש ״על העמוד״ — סמוך לעמוד, ומביא את תרגום יונתן ״על אסטונא״: באותו סטיו היה מקום נכבד לעמוד שם המלך.',
    }),
  ],
  yehoyada_yoash: [
    commentary(rashi, { en: 'Melachim II 11:2 · In the chamber of beds', he: 'מלכים ב׳ י״א, ב׳ · בחדר המטות' }, {
      en: 'Rashi locates Yoash’s hiding place in the upper chamber above the Kodesh HaKodashim. He connects the boy’s concealment in the House with David’s words about being hidden in Hashem’s shelter in a time of danger.',
      he: 'רש״י מזהה את מקום מחבואו של יואש כעליית בית קודש הקודשים. הוא מקשר את הסתרתו בבית ה׳ לדברי דוד על ההצפנה בסוכת ה׳ ביום רעה.',
    }),
    commentary(radak, { en: 'Melachim II 11:12 · The testimony', he: 'מלכים ב׳ י״א, י״ב · ואת העדות' }, {
      en: 'Radak offers royal garments as the plain meaning of the testimony. He also records the Sages’ reading that the crown itself was a witness: it fit those worthy to reign in David’s line.',
      he: 'הרד״ק מפרש על דרך הפשט שהעדות היא בגדי מלכות. הוא מביא גם את דרשת חז״ל שהנזר עצמו העיד על הראוי למלכות בית דוד, שכן הלם את ראשו.',
    }),
    commentary(metzudos, { en: 'Melachim II 11:14 · By the pillar, as was customary', he: 'מלכים ב׳ י״א, י״ד · על העמוד כמשפט' }, {
      en: 'Metzudas David explains that the pillar marked the place where the king customarily stood. When Athaliah entered, she found Yoash already standing in the recognized royal place, with the officers and trumpeters beside him.',
      he: 'מצודת דוד מסביר שהעמוד ציין את מקום עמידתו הקבוע של המלך. כשעתליה נכנסה מצאה את יואש עומד כבר במקום המלכות המוכר, ולידו השרים והמחצצרים.',
    }),
    commentary(
      { en: 'Rashi & Metzudas David', he: 'רש״י ומצודת דוד' },
      { en: 'Melachim II 12:10 · Divrei HaYamim II 24:8 · The Temple repair chest', he: 'מלכים ב׳ י״ב, י׳ · דברי הימים ב׳ כ״ד, ח׳ · ארון תרומות בדק הבית' },
      {
      en: 'Rashi places Yehoyada’s chest in the Azarah, beside the Altar, on the right as people came in. Metzudas David explains that he bored a narrow hole in its lid: money could be dropped in as soon as it was received, but nothing could be taken out without opening the lid. No accounting was asked of the men who paid the craftsmen, because they were known to be faithful and had been chosen for that reason (12:16).',
      he: 'רש״י מפרש שהארון שעשה יהוידע עמד בעזרה, אצל המזבח, מימין ביאת האנשים. מצודת דוד מבאר שניקב נקב צר בדלת הארון: אפשר היה לזרוק דרכו את הכסף מיד בבואו, אך לא להוציא מאומה בלי לפתוח את הדלת. לא עשו חשבון עם האנשים שנתנו את הכסף לעושי המלאכה, כי ידוע היה שעושים באמונה ולכך נבחרו מתחילה (י״ב, ט״ז).',
    },
    ),
  ],
  zechariah_azarah: [
    commentary({ en: 'Mefaresh (attributed to Rashi) & Metzudas David', he: 'המפרש (המיוחס לרש״י) ומצודת דוד' }, { en: 'Divrei HaYamim II 24:17–20 · Fearless rebuke inside the Azarah', he: 'דברי הימים ב׳ כ״ד, י״ז–כ׳ · תוכחת אמת בעזרה בלא מורא' }, {
      en: 'After Yehoyada’s death the princes of Yehudah bowed down to King Yoash. Metzudas David cites the Sages: they treated him as a god because he had lived for six years in the Kodesh HaKodashim and survived. The people then left the House of Hashem, and Yehoyada’s son Zechariah stood on a raised place, so that all would hear, and rebuked them. The commentary attributed to Rashi cites Eichah Rabbah: he was a prince, a Kohen, a prophet, and a son-in-law of the king, and it was Yom Kippur; he was not afraid to speak his prophecy.',
      he: 'לאחר מות יהוידע השתחוו שרי יהודה למלך יואש. מצודת דוד מביא מדברי חז״ל שעשאוהו עבודה זרה, מפני ששהה שש שנים בבית קודשי הקודשים ועודו חי. העם עזבו את בית ה׳, וזכריה בן יהוידע עמד במקום גבוה מכל העם, למען ישמעו כולם, והוכיחם. הפירוש המיוחס לרש״י מביא מאיכה רבה: שר היה, כהן, נביא וחתן המלך, ויום הכיפורים היה — ולא נתיירא מלומר נבואה.',
    }),
    commentary({ en: 'Talmud Yerushalmi · Midrash Rabbah · Talmud Bavli', he: 'תלמוד ירושלמי · מדרש רבה · תלמוד בבלי' }, { en: 'Yerushalmi Ta’anis 4:5 · Eichah Rabbah Pesichta 23 · Gittin 57b · Sanhedrin 96b · Seven transgressions', he: 'ירושלמי תענית ד׳, ה׳ · איכה רבה פתיחתא כ״ג · גיטין נ״ז ע״ב · סנהדרין צ״ו ע״ב · שבע עבירות' }, {
      en: 'Yerushalmi Ta’anis 4:5 and Eichah Rabbah Pesichta 23 list the seven severe transgressions that coincided on that dark day: slaying a Kohen, a prophet, and a judge, shedding innocent blood, defiling the sacred Azarah (timu es ha-Azarah), and violating both Shabbos and Yom Kippur. Chazal preserve this somber reckoning to teach how far ingratitude and silencing honest rebuke can lead.',
      he: 'ירושלמי תענית ד׳, ה׳ ואיכה רבה פתיחתא כ״ג מונים שבע עבירות חמורות שנצטרפו באותו יום נורא: הרגו כהן, נביא ודיין, שפכו דם נקי, טימאו את העזרה, וחיללו גם שבת וגם יום הכיפורים. חז״ל שמרו חשבון נוקב זה ללמד עד להיכן עלולות כפיות טובה והשתקת קול התוכחה להוביל.',
    }),
    commentary(bavli, { en: 'Gittin 57b · Sanhedrin 96b · The seething blood of Zechariah', he: 'גיטין נ״ז ע״ב · סנהדרין צ״ו ע״ב · דמו של זכריה התוסס בעזרה' }, {
      en: 'The Gemara relates the solemn account of Zechariah’s blood simmering upon the Azarah stones for more than two centuries until Nebuzaradan arrived at the destruction of the First Temple and beheld it still seething. Only after tragic slaughter did the blood finally come to rest when Nebuzaradan cried out: “Zechariah, Zechariah! I have destroyed the best of them — do you wish me to destroy them all?” — a sobering call to uphold justice and teshuvah.',
      he: 'הגמרא מביאה את המעשה המרטיט על דמו של זכריה שהוסיף לתסוס על אבני העזרה יותר ממאתיים שנה, עד לבוא נבוזראדן בחורבן הבית הראשון שראה אותו רותח במקומו. לא נח הדם עד שקרא נבוזראדן אחר טבח כבד: ״זכריה, זכריה! טובים שבהם איבדתי — רצונך שאאבד את כולם?״ — אזהרה נוקבת לדורות לשמור על הצדק, הכרת הטוב ותשובה שלמה.',
    }),
    commentary({ en: 'Metzudas David & Mefaresh (attributed to Rashi)', he: 'מצודת דוד והמפרש (המיוחס לרש״י)' }, { en: 'Divrei HaYamim II 24:22 · The stark warning against kefuy tovah (ingratitude)', he: 'דברי הימים ב׳ כ״ד, כ״ב · אזהרה חמורה מפני כפיות טובה' }, {
      en: 'The verse says that King Yoash “did not remember the kindness” of Yehoyada. Metzudas David explains the kindness: Yehoyada had saved him from death and made him king over Israel. The commentary attributed to Rashi explains Zechariah’s last words: he was killed for carrying out Hashem’s mission, so it was right that Hashem should demand his blood. As a thematic reflection, the episode warns against kefuy tovah (ingratitude).',
      he: 'הכתוב אומר ״ולא זכר יואש המלך החסד אשר עשה יהוידע״. מצודת דוד מפרש את החסד: שהצילו מן המיתה והמליכו על ישראל. הפירוש המיוחס לרש״י מבאר את דברי זכריה האחרונים: על שליחותו של מקום נהרג, ומן הדין הוא שידרוש ה׳ את דמו. ובדרך הרהור על העניין: המעשה מזהיר מפני כפיות טובה.',
    }),
  ],
  uziyahu_ketores: [
    commentary(mefaresh, { en: 'Divrei HaYamim II 26:16 · “It is fitting for a king to serve the King of Glory”', he: 'דברי הימים ב׳ כ״ו, ט״ז · ״נאה למלך לשרת למלך הכבוד״' }, {
      en: 'When King Uziyahu became strong, his heart grew proud, and he entered the Heichal to burn the Ketores. The commentary attributed to Rashi gives his reasoning: “It is fitting for a king to serve the King of Glory.” It also explains why the verse uses the word me’ilah (trespass), a term the Torah applies to an unwitting act: he did it unwittingly.',
      he: 'כשחזק המלך עוזיהו גבה ליבו, ונכנס להיכל להקטיר את הקטורת. הפירוש המיוחס לרש״י מביא את טעמו: ״נאה למלך לשרת למלך הכבוד״. עוד הוא מבאר מדוע נקט הכתוב לשון מעילה, לשון שאמרה תורה בשוגג: כי בשגגה עשה.',
    }),
    commentary(metzudos, { en: 'Divrei HaYamim II 26:17–18 · Azaryahu and eighty brave Kohanim', he: 'דברי הימים ב׳ כ״ו, י״ז–י״ח · עזריהו ושמונים כהנים בני חיל' }, {
      en: 'Azaryahu HaKohen and eighty Kohanim, whom the verse calls “men of valor,” went in after the king and told him that burning Ketores was for the consecrated sons of Aharon. Metzudas David explains their words. “It is not for you, Uziyahu” means that it was not permitted to him. “It will bring you no honor” answers the king’s own thought that burning the Ketores would earn him honor from Hashem.',
      he: 'עזריהו הכהן ושמונים כוהנים, ״בני חיל״ בלשון הכתוב, באו אחרי המלך ואמרו לו שההקטרה היא לבני אהרן המקודשים. מצודת דוד מפרש את דבריהם: ״לא לך עזיהו״ — לא הותר לך להקטיר; ״ולא לך לכבוד״ — לא כמו שתחשוב אתה, שיהא לך בהקטרה זו כבוד מה׳.',
    }),
    commentary(rashi, { en: 'Melachim II 15:5 · Nedarim 64b · Seder Olam Rabbah 20 · Rashi, Yeshayahu 6:1, 4', he: 'מלכים ב׳ ט״ו, ה׳ · נדרים ס״ד ע״ב · סדר עולם רבה כ׳ · רש״י ישעיהו ו׳, א׳, ד׳' }, {
      en: 'On Melachim II 15:5 Rashi notes only that Uziyahu was struck for entering the Heichal to burn Ketores, and that a separate house was built for him in the cemetery. His fuller account is on Yeshayahu 6:4: the day Uziyahu stood to burn the Ketores was the day of the great earthquake that Zechariah later recalled (14:5). On 6:1 Rashi explains “the year that King Uziyahu died” as the year he was struck with tzara’as. This fits the Sages’ teaching that a metzora is reckoned as one who has died (Nedarim 64b).',
      he: 'על מלכים ב׳ ט״ו, ה׳ מציין רש״י רק שעוזיהו נוגע על שנכנס להיכל להקטיר, ושעשו לו בית בבית הקברות. פירושו המפורט נמצא על ישעיהו ו׳, ד׳: ביום שעמד עוזיהו להקטיר בהיכל היה הרעש הגדול שהזכיר זכריה (י״ד, ה׳). על ו׳, א׳ הוא מפרש ״בשנת מות המלך עזיהו״ — כשנצטרע, וכמאמר חז״ל שמצורע חשוב כמת (נדרים ס״ד ע״ב).',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Bi’as HaMikdash 9:1 · Klei HaMikdash 4:1', he: 'משנה תורה, הלכות ביאת המקדש ט׳, א׳ · כלי המקדש ד׳, א׳' }, {
      en: 'Rambam rules that only the consecrated descendants of Aharon may perform the Sanctuary Avodah, and any non-Kohen — even a righteous monarch of David’s line — is strictly barred from encroaching on their service. Maintaining the sharp separation between the royal crown (Keser Malchus) and the priestly crown (Keser Kehunah) safeguards Israel’s divinely ordained balance of sacred leadership.',
      he: 'הרמב״ם פוסק כי רק בני אהרן המקודשים רשאים לעבוד את עבודת המקדש, וכל זר — אפילו מלך צדיק מבית דוד — מוזהר שלא להתקרב לעבודתם. ההפרדה הברורה בין כתר מלכות לכתר כהונה מגינה על האיזון המקודש שקבעה התורה בהנהגת עם ישראל.',
    }),
  ],
  yeshayahu_heichal_vision: [
    commentary(rashi, { en: 'Yeshayahu 6:1, 4 · In the year King Uziyahu was stricken', he: 'ישעיהו ו׳, א׳, ד׳ · בשנת מות המלך עוזיהו' }, {
      en: 'Rashi explains that “in the year King Uziyahu died” means when he was struck with tzara’as; the Sages teach that a metzora is reckoned as one who has died (Nedarim 64b). On 6:4 Rashi identifies the shaking of the doorposts with the earthquake in the days of Uziyahu (Zechariah 14:5), which took place on the day he stood in the Heichal to burn the Ketores.',
      he: 'רש״י מפרש ״בשנת מות המלך עזיהו״ — כשנצטרע; וכך שנו חכמים שמצורע חשוב כמת (נדרים ס״ד ע״ב). על פסוק ד׳ מזהה רש״י את תנועת אמות הסיפים עם הרעש שבימי עוזיהו (זכריה י״ד, ה׳), שהיה בו ביום שעמד עוזיהו להקטיר בהיכל.',
    }),
    commentary({ en: 'Radak & Metzudas David', he: 'רד״ק ומצודת דוד' }, { en: 'Yeshayahu 6:3–4 · “Kadosh, Kadosh, Kadosh”', he: 'ישעיהו ו׳, ג׳–ד׳ · ״קדוש, קדוש, קדוש״' }, {
      en: 'Metzudas David and Radak explain the three repetitions of “Kadosh”: Hashem is holy and exalted above three worlds, the world of the angels, the world of the spheres, and this lower world. Metzudas David explains that the doorposts shook from the force of the call. Radak reads the smoke that filled the House as an image of Hashem’s anger at Israel’s sins, as in “then the anger of Hashem will smoke” (Devarim 29:19).',
      he: 'מצודת דוד והרד״ק מפרשים את שלוש פעמי ״קדוש״: ה׳ קדוש ומרומם משלושה עולמות — עולם המלאכים, עולם הגלגלים ועולם השפל הזה. מצודת דוד מבאר שמזוזות הפתח היו נעות מחוזק קול הקריאה. הרד״ק מפרש שהעשן שמילא את הבית היה משל על חרון האף על ישראל, כמו ״אז יעשן אף ה׳״ (דברים כ״ט, י״ט).',
    }),
    commentary(bavli, { en: 'Yevamos 49b · Aspaklarya she’einah me’irah', he: 'יבמות מ״ט ע״ב · אספקלריא שאינה מאירה' }, {
      en: 'The Gemara teaches that all the prophets beheld their visions through a veiled lens (aspaklarya she’einah me’irah), whereas Moshe Rabbeinu alone prophesied through a clear, luminous lens (aspaklarya hame’irah). When Yeshayahu says he “beheld” the sovereign glory in the Heichal, Chazal remind us that prophetic imagery is purely a spiritual parable conveying Divine majesty, utterly devoid of any physical form or likeness.',
      he: 'הגמרא מלמדת שכל הנביאים נסתכלו באספקלריא שאינה מאירה, ואילו משה רבנו לבדו נסתכל באספקלריא המאירה. מכאן מלמדים חז״ל כי מראה נבואתו של ישעיהו בהיכל הוא משל רוחני טהור המבטא את רוממות מלכות ה׳, ורחוק מכל תפיסה של גוף או דמות גשמית.',
    }),
    commentary(rashi, { en: 'Yeshayahu 6:6–8 · Purified by the Altar ember and “Hineni, shlacheni!”', he: 'ישעיהו ו׳, ו׳–ח׳ · טיהור השפתיים ברצפת המזבח ו״הנני שלחני״' }, {
      en: 'Rashi explains that the ember came from the Altar in the Azarah and that the angel, who was himself afraid to take it, lifted it with tongs. It touched Yeshayahu’s mouth to atone for his having called Israel “a people of impure lips,” yet it did not harm him; Rashi learns from this how great the prophets are. Yeshayahu then heard Hashem ask, “Whom shall I send?” and he answered, “Hineni, shlacheni” (Here I am, send me).',
      he: 'רש״י מפרש שהגחלת נלקחה מעל המזבח שבעזרה, ושהמלאך ירא לקחתה אלא במלקחיים. היא נגעה בפי ישעיהו לכפר על שקרא לישראל ״עם טמא שפתים״, ולא הזיקה לו; ומכאן לומד רש״י כמה גדול כוחם של הנביאים. אז שמע ישעיהו את קול ה׳ אומר ״את מי אשלח״, וענה ״הנני שלחני״.',
    }),
  ],
  chizkiyahu_great_pesach: [
    commentary({ en: 'Mefaresh (attributed to Rashi) & Metzudas David', he: 'המפרש (המיוחס לרש״י) ומצודת דוד' }, { en: 'Divrei HaYamim II 29:3–5 · Opening the Temple doors', he: 'דברי הימים ב׳ כ״ט, ג׳–ה׳ · פתיחת דלתות בית ה׳' }, {
      en: 'In the first month of the first year of his reign, Chizkiyahu opened the doors of the House of Hashem and repaired them. Metzudas David explains that his father Achaz had shut them, and that Chizkiyahu now told the Levi’im to immerse, so that they could enter. The commentary attributed to Rashi explains why repairs were needed: Achaz had cut up the vessels of the House.',
      he: 'בחודש הראשון של שנת מלכותו הראשונה פתח חזקיהו את דלתות בית ה׳ וחיזקן. מצודת דוד מפרש שאחז אביו סגרן, ושחזקיהו ציווה עתה את הלוויים להתקדש בטבילה כדי שיוכלו לבוא אל הבית. הפירוש המיוחס לרש״י מבאר מדוע נצרך החיזוק: לפי שאחז קיצץ את כלי בית האלוקים.',
    }),
    commentary({ en: 'Mefaresh (attributed to Rashi) & Radak', he: 'המפרש (המיוחס לרש״י) ורד״ק' }, { en: 'Divrei HaYamim II 29:15–19 · Avodah Zarah 52b · Sixteen days of purification', he: 'דברי הימים ב׳ כ״ט, ט״ו–י״ט · עבודה זרה נ״ב ע״ב · שישה עשר ימי טהרה' }, {
      en: 'The Kohanim and Levi’im began on the first of Nissan, reached the Ulam on the eighth, and finished the House on the sixteenth. The commentary attributed to Rashi explains why it took so long: Achaz had drawn images on all the walls, and it took eight days to remove them. On the vessels that Achaz had discarded (29:19), Radak gives the plain meaning, that they were purified and sanctified to Hashem as before. He also cites the Sages (Avodah Zarah 52b), who explain that those vessels were hidden away and others were sanctified in their place.',
      he: 'הכוהנים והלוויים החלו באחד בניסן, הגיעו לאולם בשמונה בו וסיימו לטהר את הבית בשישה עשר. הפירוש המיוחס לרש״י מבאר מדוע נתעכבו: אחז צייר צלמים על כל הכתלים, ושמונה ימים נדרשו להשחיתם. על הכלים שהזניח אחז (כ״ט, י״ט) מביא הרד״ק את הפשט, שטיהרו אותם והקדישום לה׳ כבתחילה, ואת פירוש חז״ל (עבודה זרה נ״ב ע״ב), שגנזו אותם והקדישו אחרים תחתיהם.',
    }),
    commentary(bavli, { en: 'Sanhedrin 12a–b · Pesachim 56a · Intercalating Nissan to unite all Israel', he: 'סנהדרין י״ב ע״א–ע״ב · פסחים נ״ו ע״א · עיבור ניסן לאיחוד כל ישראל בפסח' }, {
      en: 'Why was Chizkiyahu’s great Pesach kept in the second month? Chazal explain in Sanhedrin 12a–b and Pesachim 56a that Chizkiyahu intercalated Nissan into a second Adar so that impure Kohanim and distant northern tribes would have time to purify themselves and reach Jerusalem together. While noting that declaring an intercalation after Nissan began was irregular, the Sages honor Chizkiyahu’s devotion to uniting the entire nation before Hashem.',
      he: 'מדוע נחוג פסח חזקיהו הגדול בחודש השני? חז״ל מבארים בסנהדרין י״ב ע״א–ע״ב ובפסחים נ״ו ע״א שחזקיהו עיבר את ניסן ועשה אותו אדר שני כדי לאפשר לכהנים הטמאים ולשבטי הצפון הרחוקים להיטהר ולעלות לירושלים יחדיו. אף שהגמרא מציינת שעיבור ניסן לאחר שנכנס החודש לא היה כשורה, מוקירים חכמים את מסירותו לאיחוד האומה כולה לפני ה׳.',
    }),
    commentary({ en: 'Mefaresh (attributed to Rashi) & Radak', he: 'המפרש (המיוחס לרש״י) ורד״ק' }, { en: 'Divrei HaYamim II 30:18–26 · “May the good Hashem grant atonement”', he: 'דברי הימים ב׳ ל׳, י״ח–כ״ו · ״ה׳ הטוב יכפר בעד״ וארבעה עשר ימי שמחה' }, {
      en: 'Many people from Ephraim, Menasheh, Yissachar, and Zevulun ate the Pesach although they had not become tahor. Radak explains that Chizkiyahu prayed that Hashem forgive them, because they had set their hearts to seek Him. The commentary attributed to Rashi explains why there had been no such joy since the days of Shlomo: for years the people had not come up to Yerushalayim for the festivals, and now they could come again.',
      he: 'רבים מאפרים, מנשה, יששכר וזבולון אכלו את הפסח אף שלא הטהרו. הרד״ק מפרש שחזקיהו התפלל עליהם שיכפר להם ה׳, כיוון שהכינו לבבם לדרוש את האלוקים. הפירוש המיוחס לרש״י מבאר מדוע לא הייתה שמחה כזאת מימי שלמה: שנים רבות לא עלו לרגל לירושלים, ועתה הורשו לעלות ושמחו שמחה גדולה.',
    }),
  ],
  chizkiyahu_sancheriv: [
    commentary({ en: 'Tanach · Metzudas David', he: 'תנ״ך · מצודת דוד' }, { en: 'Melachim II 19:14–19 · Spreading the scroll before Hashem', he: 'מלכים ב׳ י״ט, י״ד–י״ט · פרישת האיגרת לפני ה׳' }, {
      en: 'Chizkiyahu took Sancheriv’s letters up to the House of Hashem and spread out each one, as Metzudas David explains. He prayed to Hashem “Who dwells upon the Keruvim,” and Metzudas David hears a plea in these words: how could Hashem give Yerushalayim over, so that the Keruvim would fall into the enemy’s hand? The prayer ends by stating its purpose: “that all the kingdoms of the earth may know that You alone, Hashem, are G-d.”',
      he: 'חזקיהו עלה לבית ה׳ עם ספרי סנחריב, ומצודת דוד מפרש שפרס כל אחד ואחד מהם. הוא התפלל אל ה׳ ״ישב הכרבים״, ומצודת דוד שומע בדבריו תחינה: ואיך תימסר ירושלים, ויבואו הכרובים ביד צר? התפילה מסתיימת בתכליתה: ״וידעו כל ממלכות הארץ כי אתה ה׳ אלוקים לבדך״.',
    }),
    commentary(rashi, { en: 'Yeshayahu 37:21–35 · Shabbos 55a · “The zeal of Hashem will do this”', he: 'ישעיהו ל״ז, כ״א–ל״ה · שבת נ״ה ע״א · ״קנאת ה׳ צבאות תעשה זאת״' }, {
      en: 'Hashem answered Chizkiyahu’s prayer through Yeshayahu: Sancheriv would not enter the city or shoot an arrow there. On “the zeal of Hashem will do this” (37:32) Rashi explains that Hashem would act for the honor of His Name and not because of merit that the people had. The Sages (Shabbos 55a) learn from this verse that the merit of the Avos had by then come to an end.',
      he: 'ה׳ השיב לתפילת חזקיהו ביד ישעיהו: סנחריב לא יבוא אל העיר ולא יורה שם חץ. על ״קנאת ה׳ צבאות תעשה זאת״ (ל״ז, ל״ב) מפרש רש״י שיקנא ה׳ לשמו, ולא מחמת זכות שבידם. מכאן למדו חכמים (שבת נ״ה ע״א) שתמה זכות אבות.',
    }),
    commentary(bavli, { en: 'Sanhedrin 94a–95b · Deliverance on the night of Pesach', he: 'סנהדרין צ״ד ע״א–צ״ה ע״ב · הנס בליל הפסח' }, {
      en: 'The Gemara recounts the miraculous overnight deliverance of Jerusalem on the night of Pesach. While Sancheriv’s vast Assyrian host encamped right outside the walls, King Chizkiyahu and Israel remained steadfast in faith and recited Hallel inside the city — and by morning 185,000 of the besieging host perished by Divine intervention without Israel drawing a single sword (Melachim II 19:35; Sanhedrin 95b).',
      he: 'הגמרא מספרת על ההצלה הניסית של ירושלים בן לילה בליל הפסח. בעוד מחנה אשור העצום חונה סביב חומות העיר, נותרו חזקיהו וישראל איתנים באמונתם ואמרו הלל בתוך ירושלים — ועם שחר מאה שמונים וחמישה אלף מחיל הצר נגפו ביד ה׳ מבלי שישראל שלפו חרב אחת (מלכים ב׳ י״ט, ל״ה; סנהדרין צ״ה ע״ב).',
    }),
    commentary(metzudos, { en: 'Divrei HaYamim II 32:3–8, 20 · Fortification and prayer', he: 'דברי הימים ב׳ ל״ב, ג׳–ח׳, כ׳ · ביצור העיר ותפילה' }, {
      en: 'Metzudas David explains Chizkiyahu’s preparations: he stopped up the springs outside Yerushalayim so that the enemy would find no water and leave, raised the city wall, and built another wall outside it. The same chapter records that Chizkiyahu told the people not to fear, because “with us is Hashem our G-d to help us,” and that he and Yeshayahu prayed and cried out to Heaven.',
      he: 'מצודת דוד מפרש את הכנותיו של חזקיהו: הוא סתם את המעיינות שמחוץ לירושלים שלא ימצא האויב מים לשתות וילך לו, הגביה את החומה ובנה חומה אחרת חוצה לה. באותו פרק מסופר שחזקיהו אמר לעם שלא יירא, כי ״ועמנו ה׳ אלוקינו לעזרנו״, ושהוא וישעיהו התפללו וזעקו השמימה.',
    }),
  ],
  yoshiyahu_sefer_torah: [
    commentary(metzudos, { en: 'Melachim II 22:4–7 · Complete faithfulness of the Temple craftsmen', he: 'מלכים ב׳ כ״ב, ד׳–ז׳ · נאמנותם המוחלטת של עושי מלאכת בדק הבית' }, {
      en: 'King Yoshiyahu had the money brought to the House of Hashem given to those in charge of the work, to pay the carpenters, builders, and masons. “No accounting was made with them… because they act in good faith” (22:7). Metzudas David explains that they were already known to be faithful and had been chosen for that reason.',
      he: 'המלך יאשיהו ציווה למסור את הכסף המובא בית ה׳ לממונים על המלאכה, לשלם לחרשים, לבונים ולגודרים. ״אך לא יחשב אתם הכסף הנתן על ידם כי באמונה הם עשים״ (כ״ב, ז׳). מצודת דוד מפרש שידוע היה שהם עושים באמונה, ולזה נבחרו אלו.',
    }),
    commentary({ en: 'Rashi, Radak & Metzudas David', he: 'רש״י, רד״ק ומצודת דוד' }, { en: 'Melachim II 22:8–11 · Yoma 52b · The Sefer Torah that was found', he: 'מלכים ב׳ כ״ב, ח׳–י״א · יומא נ״ב ע״ב · ספר התורה שנמצא' }, {
      en: 'Rashi and Metzudas David relate that this Sefer Torah had been hidden when Achaz burned the Torah, and Metzudas David suggests that it was the scroll that Moshe wrote. Radak finds this unlikely, because Chizkiyahu taught Torah widely after Achaz; he holds that the Torah was forgotten during the long reign of Menasheh. Radak and Metzudas David cite the Sages that the scroll was found open to “Hashem will lead you and your king… to a nation you have not known” (Devarim 28:36). According to Yoma 52b, this verse led Yoshiyahu to hide the Aron.',
      he: 'רש״י ומצודת דוד מביאים שספר התורה הזה הוטמן כששרף אחז את התורה, ומצודת דוד כותב שייתכן שהוא הספר שכתב משה. הרד״ק מרחיק זאת, שהרי חזקיהו שבא אחריו ריבץ תורה בישראל; לדעתו מנשה, שמלך זמן רב, הוא שהשכיח את התורה. הרד״ק ומצודת דוד מביאים מדברי חז״ל שנמצא הספר גלול בפסוק ״יולך ה׳ אתך ואת מלכך״ (דברים כ״ח, ל״ו). לפי יומא נ״ב ע״ב, פסוק זה הביא את יאשיהו לגנוז את הארון.',
    }),
    commentary(bavli, { en: 'Megillah 14b · Why Yoshiyahu sent to Chuldah the prophetess', he: 'מגילה י״ד ע״ב · מדוע שלח יאשיהו אל חולדה הנביאה' }, {
      en: 'The Gemara asks why King Yoshiyahu dispatched his royal delegation to inquire of Chuldah the prophetess rather than Yirmiyahu, who prophesied in that very generation. Chazal answer that Yirmiyahu had gone to summon back the exiled Ten Tribes, and moreover “nashim rachmaniyos hen” — women are more compassionate — so Yoshiyahu hoped Chuldah would plead fervently for mercy on behalf of Jerusalem and the Sanctuary.',
      he: 'הגמרא שואלת מדוע שלח יאשיהו המלך את משלחת שריו לדרוש את ה׳ מפי חולדה הנביאה ולא מפי ירמיהו הנביא שפעל באותו הדור. חז״ל משיבים שירמיהו הלך להחזיר את עשרת השבטים מגלותם, ועוד ש״נשים רחמניות הן״ — ויאשיהו קיווה שחולדה תבקש רחמים מרובים בעד ירושלים ובעד בית המקדש.',
    }),
    commentary({ en: 'Rashi & Radak', he: 'רש״י ורד״ק' }, { en: 'Melachim II 23:1–3 · Renewing the covenant beside the Sanctuary pillar', he: 'מלכים ב׳ כ״ג, א׳–ג׳ · חידוש הברית על העמוד בבית ה׳' }, {
      en: 'King Yoshiyahu gathered the elders, the Kohanim, the prophets, and all the people, read them the words of the Sefer HaBris, and made a covenant before Hashem. Rashi explains “al ha’amud” (by the pillar) as the king’s standing place in the Beis HaMikdash. Radak notes that Targum Yonasan renders “the prophets” as scribes; the word may also be meant literally, since Yirmiyahu and Tzefanyah prophesied at that time. He explains “all the people stood in the covenant” to mean that they took it on firmly with their mouths and their hearts.',
      he: 'המלך יאשיהו אסף את הזקנים, הכוהנים, הנביאים וכל העם, קרא באוזניהם את דברי ספר הברית וכרת ברית לפני ה׳. רש״י מפרש ״על העמוד״ — מקום מעמד המלך בבית המקדש. הרד״ק מביא שתרגום יונתן תרגם ״הנביאים״ — סופרים, ואפשר לפרש גם כמשמעו, כי ירמיה וצפניה היו נביאים בזמן ההוא. ״ויעמד כל העם בברית״ הוא מפרש: עמדו והתחזקו בפיהם ובלבם בברית.',
    }),
  ],
  yoshiyahu_aron: [
    commentary(rambam, { en: 'Mishneh Torah, Beis HaBechirah 4:1', he: 'משנה תורה, הלכות בית הבחירה ד׳, א׳' }, {
      en: 'Rambam records that Shlomo foresaw the destruction and prepared a hiding place deep beneath the House. Yoshiyahu ordered the Aron concealed in that prepared place, together with Mateh Aharon, Tzintzenes HaMan, and the flask of Shemen HaMishchah (and Yoma 52b adds the fifth item: the golden argaz returned by the Pelishtim in Shmuel I 6:8).',
      he: 'הרמב״ם כותב ששלמה ידע שהבית עתיד להיחרב והכין מקום גניזה עמוק מתחת לבית. יאשיהו ציווה לגנוז שם את הארון עם מטה אהרן, צנצנת המן וצלוחית שמן המשחה (וביומא נ״ב ע״ב נזכר גם הפריט החמישי: הארגז ששלחו פלשתים, שמואל א׳ ו׳, ח׳).',
    }),
    commentary(mefaresh, { en: 'Divrei HaYamim II 35:3', he: 'דברי הימים ב׳ ל״ה, ג׳' }, {
      en: 'The commentary attributed to Rashi gives two explanations. On the plain level, Menasheh and Amon had removed the Aron to set up their idols, so Yoshiyahu ordered it returned to the place Shlomo had built for it. The Sages (Yoma 52b) explain that he told the Levi’im to hide it there. On “you have no burden on the shoulder,” it explains that since the Levi’im had nothing left to carry, they should serve Hashem with song and help the people with their Pesach offerings.',
      he: 'הפירוש המיוחס לרש״י מביא שני ביאורים. לפי פשוטו, מנשה ואמון העבירו את הארון ושמו תחתיו פסיליהם, ולכן ציווה יאשיהו להשיבו למקום אשר בנה שלמה. רבותינו אמרו (יומא נ״ב ע״ב) שאמר ללוויים לגונזו שם. על ״אין לכם משא בכתף״ הוא מפרש שכיוון שאין על הלוויים שום טורח משא, יעבדו את ה׳ בשיר ואת ישראל בשחיטת פסחיהם ובהפשטתם.',
    }),
    commentary(malbim, { en: 'Divrei HaYamim II 35:3', he: 'דברי הימים ב׳ ל״ה, ג׳' }, {
      en: 'Malbim gives the plain meaning, that the Aron had been out of its place in the days of the wicked kings, and the Sages’ view that Yoshiyahu had it hidden because he foresaw the exile. He suggests that the hiding place lay directly below the Aron’s place in the Kodesh HaKodashim. The Levi’im no longer had to carry it as they did in the wilderness, he explains, so their whole task was to serve Hashem and His people in the service of the Mikdash.',
      he: 'המלבי״ם מביא את הפשט, שהארון לא היה במקומו בימי המלכים הרשעים, ואת פירוש חז״ל שיאשיהו ציווה לגונזו מפני שראה שעתידים לגלות. הוא מציע שמקום הגניזה היה מכוון למטה כנגד מקומו של הארון בקודש הקודשים. אין עוד ללוויים משא כמו במדבר, הוא מבאר, וכל עבודתם עתה היא לעבוד את ה׳ ואת עמו בעבודת המקדש.',
    }),
    commentary(rebbe, { en: 'Likkutei Sichos, Vol. 21, Beshalach II', he: 'לקוטי שיחות חלק כ״א, בשלח ב׳' }, {
      en: 'The Rebbe explains why Rambam includes Shlomo’s preparations for hiding the Aron in the laws of building the Temple. The hiding place was built into the House from the start, so even in concealment the Aron remained in a place set aside for it within the Temple. Mishnah Yoma 5:2 adds that in the Second Temple the Even HaShtiyah stood bare three fingerbreadths above the floor, and there the Kohen Gadol set the Yom Kippur incense pan.\n\nArchaeological context from the IAA and Tel Aviv University excavations at Givati Parking Lot. A clay seal impression reads “Nathan-Melech, servant of the king.” The name recalls the royal official mentioned in Melachim II 23:11 in the account of Yoshiyahu’s reforms.',
      he: 'הרבי מבאר מדוע כלל הרמב״ם בהלכות בניין המקדש את הכנת מקום הגניזה בידי שלמה. מקום הגניזה היה חלק מתכנית הבית מראש, ולכן גם בהסתרו נשאר הארון במקום שיועד לו במקדש. משנה יומא ה׳, ב׳ מוסיפה שבבית שני נותרה אבן השתייה גלויה בגובה שלוש אצבעות מעל הרצפה, ועליה הניח הכהן הגדול את מחתת הקטורת ביום הכיפורים.\n\nהקשר ארכאולוגי מחפירות רשות העתיקות ואוניברסיטת תל אביב בחניון גבעתי. על טביעת חותם בטין נכתב ״לנתן מלך עבד המלך״. השם מזכיר את נתן מלך הסריס הנזכר במלכים ב׳ כ״ג, י״א, בתיאור מעשי יאשיהו.',
    }),
  ],
  yirmiyahu_gate_sermon: [
    commentary({ en: 'Rashi, Radak & Metzudas David', he: 'רש״י, רד״ק ומצודת דוד' }, { en: 'Yirmiyahu 7:4 · Why “Heichal Hashem” was repeated three times', he: 'ירמיהו ז׳, ד׳ · מדוע חזרו שלוש פעמים על ״היכל ה׳״' }, {
      en: 'The people told themselves that Hashem would never destroy His Heichal, whatever their sins. Radak, in his father’s name, and Metzudas David explain that they said “Heichal Hashem” three times for the three parts of the House: the Ulam, the Heichal, and the Devir. Rashi, citing Targum Yonasan, refers it to the three times a year when Israel appears before Hashem. Radak (7:2) identifies the gate where Yirmiyahu stood as the eastern gate.',
      he: 'העם אמרו לעצמם שה׳ לא יחריב את היכלו בעבור העוון. הרד״ק בשם אביו ומצודת דוד מפרשים שאמרו שלוש פעמים ״היכל ה׳״ כנגד שלושת חלקי הבית: אולם, היכל ודביר. רש״י, על פי תרגום יונתן, מפרש כנגד שלוש פעמים בשנה שישראל נראים לפני ה׳. הרד״ק (ז׳, ב׳) מפרש שהשער שבו עמד ירמיהו הוא שער המזרח.',
    }),
    commentary({ en: 'Rashi & Radak', he: 'רש״י ורד״ק' }, { en: 'Yirmiyahu 7:12–14 · “Go now to My place which was in Shiloh”', he: 'ירמיהו ז׳, י״ב–י״ד · ״לכו נא אל מקומי אשר בשילה״' }, {
      en: 'Yirmiyahu told the people to go and see what Hashem had done to Shiloh. Rashi notes that this was in the days of Eli. Radak explains the comparison: Hashem destroyed Shiloh, removed His Shechinah from it, and let the Aron go into exile among the Pelishtim. He did not spare His own honor there, since the people were treating Him with contempt, and He would do the same to this House. The people should therefore not trust in false assurances.',
      he: 'ירמיהו אמר לעם ללכת ולראות מה עשה ה׳ לשילה. רש״י מציין שהיה זה בימי עלי. הרד״ק מבאר את ההשוואה: ה׳ החריב את שילה, סילק שכינתו ממנה וגלה הארון אל הפלשתים. לא חשש ה׳ לכבודו, אחר שהיו הם מבזים אותו, וכן יעשה לבית הזה; לפיכך אל יבטחו בדברי שקר.',
    }),
    commentary({ en: 'Tanach · Metzudas David', he: 'תנ״ך · מצודת דוד' }, { en: 'Yirmiyahu 26:8–15 · Fearless prophetic integrity inside the courtyard', he: 'ירמיהו כ״ו, ח׳–ט״ו · יושר נבואי ללא מורא בחצר בית ה׳' }, {
      en: 'The Kohanim, the prophets, and the people seized Yirmiyahu and said that he must die. Metzudas David explains that they suspected him of making up the prophecy himself. Yirmiyahu answered that Hashem had sent him. He told them that he was in their hands and that they could do whatever seemed right to them, but that killing him would bring innocent blood upon them and upon the city.',
      he: 'הכוהנים, הנביאים והעם תפשו את ירמיהו ואמרו שהוא חייב מיתה. מצודת דוד מפרש שחשדוהו שמליבו ניבא את הדבר. ירמיהו השיב שה׳ שלחו. הוא אמר שהוא בידם, ושיעשו לו כטוב וכישר בעיניהם, אך אם ימיתוהו, דם נקי הם נותנים עליהם ועל העיר.',
    }),
    commentary({ en: 'Rashi & Radak', he: 'רש״י ורד״ק' }, { en: 'Yirmiyahu 26:17–24 · Chizkiyahu’s precedent and Achikam ben Shaphan', he: 'ירמיהו כ״ו, י״ז–כ״ד · תקדים חזקיהו המלך והגנת אחיקם בן שפן' }, {
      en: 'Some of the elders reminded the people that Michah had prophesied, “Zion shall be plowed like a field,” and that King Chizkiyahu had not put him to death. Radak calls these elders tzaddikim and explains that Chizkiyahu humbled himself before Hashem. Rashi, following Sifri, explains that other speakers follow: the righteous elders had finished, and wicked men answered that the prophet Uriyahu had been killed, so Yirmiyahu should be killed as well. Achikam ben Shafan protected Yirmiyahu, and he was not put to death.',
      he: 'אנשים מזקני הארץ הזכירו לעם שמיכה ניבא ״ציון שדה תחרש״, והמלך חזקיהו לא המיתו. הרד״ק כותב שהזקנים האלה היו צדיקים, ומפרש שחזקיהו נכנע לפני ה׳. רש״י, על פי הספרי, מבאר שמכאן מדברים אחרים: עד כאן דברי צדיקים, ועמדו רשעים ואמרו שכשם שאוריה נהרג, כך ייהרג ירמיה. יד אחיקם בן שפן הייתה עם ירמיהו, ולא הומת.',
    }),
  ],
  yechezkel_shechinah_ten_stages: [
    commentary(bavli, { en: 'Rosh Hashanah 31a · The ten gradual journeys of the Shechinah', he: 'ראש השנה ל״א ע״א · עשר המסעות ההדרגתיים של השכינה' }, {
      en: 'Rabbi Yochanan traces through Scripture the exact ten gradual journeys by which the Shechinah withdrew from Jerusalem before the destruction: from the Kapores to one Keruv, from the first Keruv to the second Keruv, from the Keruv to the Heichal threshold, from the threshold to the courtyard, from the courtyard to the Altar, from the Altar to the roof, from the roof to the wall, from the wall to the city, from the city to Har HaZeisim, and from Har HaZeisim to the desert — matching the ten exiles of the Sanhedrin. (Although King Yoshiyahu had already concealed the physical Aron years earlier, Yechezkel 9:3 depicts the prophetic vision of the Divine Glory departing from above the Keruvim.)',
      he: 'רבי יוחנן מונה מן המקראות את עשרת המסעות המדויקים שבהם נסתלקה השכינה בהדרגה מירושלים קודם החורבן: מכפורת לכרוב, מכרוב לכרוב, מכרוב למפתן הבית, ממפתן לחצר, מחצר למזבח, ממזבח לגג, מגג לחומה, מחומה לעיר, מעיר להר הזיתים ומהר הזיתים למדבר — כנגד עשר הגלויות של הסנהדרין. (ואף שיאשיהו המלך כבר גנז את הארון קודם לכן, חזון יחזקאל ט׳, ג׳ מראה את הסתלקות כבוד ה׳ מעל הכרובים.)',
    }),
    commentary(midrashRabbah, { en: 'Eichah Rabbah, Pesichta 25 · Three and a half years on Har HaZeisim', he: 'איכה רבה, פתיחתא כ״ה · שלוש שנים ומחצה על הר הזיתים' }, {
      en: 'Eichah Rabbah reveals Hashem’s boundless reluctance to part from His children: upon reaching Har HaZeisim overlooking the Temple Mount, the Shechinah lingered there for three and a half years, calling out in mercy (with parallel midrashic tradition citing three daily calls): “Shuvu banim shovavim!” (“Return, wayward children!”). Only after waiting patiently through those years of tender pleading did the visible Presence finally ascend.',
      he: 'איכה רבה מגלה את צער הפרידה העמוק של הקב״ה מבניו: בהגיעה אל הר הזיתים המשקיף על הר הבית, התעכבה השכינה במקום שלוש שנים ומחצה והייתה קוראת ומכריזה ברחמים: ״שובו בנים שובבים!״ רק לאחר המתנה ארוכה של קריאות רחמים נסתלק הכבוד הגלוי ועלה למקומו.',
    }),
    commentary({ en: 'Rashi, Radak & Metzudas David', he: 'רש״י, רד״ק ומצודת דוד' }, { en: 'Yechezkel 10:4, 18–19 · From the Keruvim to the eastern doorway', he: 'יחזקאל י׳, ד׳, י״ח–י״ט · מן הכרובים אל הפתח המזרחי' }, {
      en: 'Metzudas David explains that the Shechinah rose from the Keruv above the Kapores and came down to the threshold of the Kodesh HaKodashim. Rashi counts the move from that threshold toward the Azarah, by way of the eastern doorway of the Heichal, as the second journey. Radak notes that the Keruvim did not stand on the ground at the doorway but were raised above it, because of the men who had their backs to the Heichal; it was as though those men had pushed the Glory out.',
      he: 'מצודת דוד מפרש שהשכינה נסתלקה מעל הכרוב שעל הכפורת וירדה על מפתן בית קודשי הקודשים. רש״י מונה את המעבר מאותו מפתן לעזרה, דרך פתח ההיכל שבמזרח, כמסע הסילוק השני. הרד״ק מעיר שהכרובים לא עמדו בפתח על הארץ אלא התרוממו מעליה, מפני האנשים שהיו אחוריהם אל ההיכל, וכאילו הם דחקו את הכבוד לצאת.',
    }),
    commentary(bavli, { en: 'Megillah 29a · “Wherever Israel was exiled, the Shechinah went with them”', he: 'מגילה כ״ט ע״א · ״בכל מקום שגלו ישראל שכינה עמהם״' }, {
      en: 'Alongside the ten stages of withdrawal, the Gemara in Megillah 29a proclaims Israel’s enduring consolation: “B’chol makom she’galu Yisrael, Shechinah imahem” — in every place where Israel was exiled, the Shechinah accompanied them. Though the visible Glory departed the Temple Mount, Hashem’s Presence never forsook His people, dwelling beside them in every exile while awaiting the joyous return to Zion.',
      he: 'לצד עשר המסעות של הסתלקות השכינה משמיעה הגמרא במגילה כ״ט ע״א את נחמת הדורות של ישראל: ״בכל מקום שגלו ישראל שכינה עמהם״. אף שהכבוד הגלוי נסתלק מהר הבית, לא עזבה השכינה את בני ישראל מעולם, אלא ליוותה אותם בכל גלות וגלות כשהיא מצפה יחד עמהם לשיבה בשמחה אל ציון.',
    }),
  ],
  tzidkiyahu_escape: [
    commentary(rashi, { en: 'Melachim II 25:4 · The subterranean cave and the deer (paraphrase)', he: 'מלכים ב׳ כ״ה, ד׳ · המערה התת־קרקעית והצבי (תמצית)' }, {
      en: 'Paraphrasing Rashi on Melachim II 25:4: Rashi explains how King Tzidkiyahu slipped past the Babylonian besiegers — a subterranean cave extended from Tzidkiyahu’s house to the plains of Jericho, and he fled through it. Hashem then caused a deer (tzvi) to run along the ground above the cave; the Chaldeans pursued the deer until it reached the cave mouth at the exact moment Tzidkiyahu emerged, and they seized him.',
      he: 'תמצית דברי רש״י על מלכים ב׳ כ״ה, ד׳: רש״י מבאר כיצד יצא צדקיהו המלך מבין צבא בבל הסובב את העיר — מערה נמשכה מביתו של צדקיהו עד ערבות יריחו וברח דרכה. הקב״ה זימן צבי שהלך על גג המערה, הכשדים רדפו אחריו עד שהגיע לפי המערה בדיוק כשיצא צדקיהו, ואז תפסוהו.',
    }),
    commentary({ en: 'Radak & Metzudas David', he: 'רד״ק ומצודת דוד' }, { en: 'Melachim II 25:4 · Nechemyah 3:15 · The Gate Between the Two Walls', he: 'מלכים ב׳ כ״ה, ד׳ · נחמיה ג׳, ט״ו · שער בין החומותיים וגן המלך' }, {
      en: 'Radak and Metzudas David explain that Jerusalem had an inner wall and an outer fortification wall near the royal garden (Gan HaMelech), which Nechemyah 3:15 situates beside the Pool of Shiloach at the southern edge of the City of David. This First Temple escape tradition is distinct from Chizkiyahu’s water tunnel. Academic dating: ~586 BCE for the escape and ~701 BCE for the tunnel. Archaeological Context: the quarry beneath the northern Old City popularly nicknamed “Zedekiah’s Cave” shows multiple periods of quarrying (First Temple, Second Temple/Herodian, and later periods) and is a separate site.',
      he: 'הרד״ק ומצודת דוד מבארים כי לירושלים היו חומה פנימית וחומה חיצונה סמוך לגן המלך, אשר נחמיה ג׳, ט״ו ממקם ליד בריכת השילוח בקצה הדרומי של עיר דוד. מסורת מילוט זו מימי בית ראשון מובחנת מנקבת המים של חזקיהו. התיארוך האקדמי: סביב 586 לפנה״ס למילוט וסביב 701 לפנה״ס לנקבה. הקשר ארכאולוגי: המחצבה שבצפון העיר העתיקה המכונה בלשון העם ״מערת צדקיהו״ משקפת תקופות חציבה רבות (בית ראשון, בית שני והורדוס ותקופות מאוחרות יותר) והיא אתר נפרד.',
    }),
    commentary({ en: 'Yechezkel & Yirmiyahu', he: 'יחזקאל וירמיהו' }, { en: 'Yechezkel 12:12–13 · Yirmiyahu 39:4–5, 52:7–8 · Foretold departure in darkness', he: 'יחזקאל י״ב, י״ב–י״ג · ירמיהו ל״ט, ד׳–ה׳; נ״ב, ז׳–ח׳ · יציאה בעלטה וערבות יריחו' }, {
      en: 'Years before the breach of the Ninth of Tammuz, Yechezkel 12:12–13 foretold that the prince in Jerusalem would depart through a breach in darkness and be caught in Hashem’s net. Yirmiyahu 39:4–5 and 52:7–8 record the fulfillment of that prophecy: the nocturnal exit through the Gate Between the Two Walls by the King’s Garden and the overtaking of King Tzidkiyahu in the plains of Jericho.',
      he: 'שנים קודם הבקעת העיר בתשעה בתמוז ניבא יחזקאל (י״ב, י״ב–י״ג) שהנשיא בירושלים ייצא בחתירה בעלטה ויילקח ברשת ה׳. ספר ירמיהו (ל״ט, ד׳–ה׳; נ״ב, ז׳–ח׳) מתעד את התגשמות הנבואה: היציאה בלילה דרך שער בין החומותיים אשר על גן המלך והשגת צדקיהו המלך בערבות יריחו.',
    }),
    commentary({ en: 'R. Yosef Kara (Second Commentary)', he: 'רבי יוסף קרא (פירוש שני)' }, { en: 'Eichah 4:20 · Lament for the anointed king', he: 'איכה ד׳, כ׳ · קינת משיח ה׳ וכבוד המלך' }, {
      en: 'While Rashi on Eichah 4:20 identifies “The breath of our nostrils, the anointed of Hashem, was caught in their pits” as a lament over King Yoshiyahu, R. Yosef Kara’s second commentary on Eichah 4:20 applies the verse to King Tzidkiyahu’s capture at Arvos Yericho, mourning the fallen Davidic king with dignity.',
      he: 'בעוד רש״י על איכה ד׳, כ׳ מפרש את הפסוק ״רוח אפינו משיח ה׳ נלכד בשחיתותם״ כקינה על יאשיהו המלך, פירושו השני של רבי יוסף קרא על איכה ד׳, כ׳ מסב את המקרא על תפיסת צדקיהו המלך בערבות יריחו, ומבכה את מלך בית דוד בכבוד עמוק.',
    }),
  ],
  jerusalem_expansion: [
    commentary(rashi, { en: 'Shevuos 15b · Two loaves of Todah', he: 'שבועות ט״ו ע״ב · שתי תודות' }, {
      en: 'Rashi explains that the Sanhedrin follows behind the two chametz loaves of Todah along the newly expanded boundary of Jerusalem: on the word of the Prophet, the inner loaf is eaten inside the consecrated perimeter while the outer loaf is burned once the procession concludes.',
      he: 'רש״י מסביר שבית הדין הולך אחר שתי חלות החמץ של תודה לאורך הגבול החדש של ירושלים: על פי הנביא נאכלת החלה הפנימית בתוך התחום המקודש, והחלה החיצונית נשרפת בתום התהלוכה.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Beis HaBechirah 6:10–13', he: 'משנה תורה, הלכות בית הבחירה ו׳, י׳–י״ג' }, {
      en: 'Rambam codifies the full list of requirements for enlarging Jerusalem or the Azarah: a King, a Prophet, the Urim veTumim, the Great Sanhedrin of seventy-one, and Levitical song with lyres, harps, cymbals, and Tehillim 30 at every corner — using two Todah chametz loaves for Jerusalem (6:12) and remnants of a Minchah (sheyarei minchah) for the Azarah (6:13).',
      he: 'הרמב״ם פוסק את כל התנאים להרחבת ירושלים או העזרה: מלך, נביא, אורים ותומים, סנהדרין של שבעים ואחד ושיר לויים בכינורות, בנבלים ובצלצל עם מזמור שיר חנוכת הבית בכל פינה — בשתי חלות חמץ של תודה בירושלים (ו׳, י״ב) ובשיירי מנחה בעזרה (ו׳, י״ג).',
    }),
    commentary(raavad, { en: 'Hasagos on Beis HaBechirah 6:14', he: 'השגות על הלכות בית הבחירה ו׳, י״ד' }, {
      en: 'Ra’avad disputes Rambam on whether the first sanctification (kedushah rishonah) lapsed at the first destruction, analyzing why Ezra’s renewal without a King or Urim veTumim relied upon prophetic authority rather than serving merely as a memorial (zecher).',
      he: 'הראב״ד חולק על הרמב״ם בשאלה אם בטלה קדושה ראשונה בחורבן הבית הראשון, ומבאר את חידוש הקדושה בימי עזרא בלא מלך ובלא אורים ותומים על פי סמכות הנבואה, ולא כזכר בלבד.',
    }),
    commentary(aruchHaAsid, { en: 'Hilchos Beis HaBechirah, Siman 12–13', he: 'הלכות בית הבחירה, סימן י״ב–י״ג' }, {
      en: 'Aruch HaShulchan Ha’Asid synthesizes the order of the procession and clarifies the Halachic difference between enlarging Jerusalem’s walled perimeter and expanding the inner Azarah courts.',
      he: 'ערוך השולחן העתיד מסכם את סדר התהלוכה ומבאר את החילוק ההלכתי בין הוספה על תחומי ירושלים לבין הרחבת העזרות הפנימיות.',
    }),
  ],
  urim_vetumim_inquiry: [
    commentary(rashi, { en: 'Yoma 73b · Clarifying the letters', he: 'יומא ע״ג ע״ב · בירור האותיות' }, {
      en: 'Rashi explains “Urim she’me’irin es divreihem” — clarifying their words — and records the Talmudic dispute over whether the engraved letters bulged outward (boltos) or joined together (mitztarfos) across the twelve Choshen gemstones (which include Avraham, Yitzchak, Yaakov, and “Shivtei Yeshurun” per Yoma 73b, or “Shivtei Yah” per Rambam, Klei HaMikdash 9:7).',
      he: 'רש״י מבאר ״אורים שמאירין את דבריהן״ (מפרשין את דבריהן), ומביא את המחלוקת בגמרא אם אותיות החושן היו בולטות או מצטרפות — ובהן גם אברהם, יצחק, יעקב ו״שבטי ישורון״ לפי יומא ע״ג ע״ב (או ״שבטי י־ה״ לפי רמב״ם, כלי המקדש ט׳, ז׳).',
    }),
    commentary(ramban, { en: 'Shemos 28:30 · The Urim veTumim', he: 'שמות כ״ח, ל׳ · את האורים ואת התומים' }, {
      en: 'Ramban explains the two-fold mystery: “Urim” caused the individual letters on the stones to shine, while “Tumim” granted the Kohen Gadol the clarity of mind to assemble those letters in exact order without error.',
      he: 'הרמב״ן מבאר את כפילות השמות: ״אורים״ מאירים את האותיות הבודדות שבאבנים, ו״תומים״ מעניקים לכהן הגדול ישוב הדעת לצרף את האותיות בסדר המדויק ללא טעות.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Klei HaMikdash 10:10–12 · Sotah 48b', he: 'משנה תורה, הלכות כלי המקדש י׳, י׳–י״ב · סוטה מ״ח ע״ב' }, {
      en: 'Rambam describes the strict courtly etiquette: the Kohen Gadol wears all eight golden garments facing the Aron, the King, the Beis Din (Sanhedrin), or one needed by the community stands behind him asking one quiet question at a time, and the answer emerges solely for public or royal need (ceasing to answer during the Second Temple per Sotah 48b and Yoma 21b).',
      he: 'הרמב״ם מתאר את כללי הכבוד והצניעות: הכהן הגדול לובש שמונה בגדי זהב ופניו אל הארון, המלך, בית הדין (סנהדרין) או מי שהציבור צריך בו עומד מאחוריו ושואל בלחש שאלה אחת בכל פעם, והתשובה ניתנת רק לצרכי מלך או ציבור (ובבית שני לא היו נשאלין בהם, סוטה מ״ח ע״ב ויומא כ״א ע״ב).',
    }),
    commentary(radak, { en: 'Shmuel I 23:9–12 · Consulting the Ephod', he: 'שמואל א׳ כ״ג, ט׳–י״ב · שאילת האפוד' }, {
      en: 'Radak cites the rule that the Sages learned from David’s inquiry about Keilah: one does not ask the Urim VeTumim two questions at once. David asked, “Will they hand me over? Will Shaul come down?” and received an answer only about Shaul’s coming, the question that should have come first. David then asked the other question again, in the right order, and was answered. In an emergency, when there is no time to wait, two questions may be asked together and both are answered.',
      he: 'הרד״ק מביא את הכלל שלמדו חז״ל משאלת דוד בקעילה: אין שואלים באורים ותומים שני דברים כאחד. דוד שאל ״היסגרוני? הירד?״ ונענה רק על ירידת שאול, הדבר הראוי להיות ראשון. אז חזר דוד ושאל כסדר את השאלה האחרת ונענה. אם השעה צריכה לכך ואין שהות להמתין, שואלים על שני דברים ומשיבים על שניהם כאחד.',
    }),
  ],
  ezra_foundation: [
    commentary(rashi, { en: 'Ezra 3:12 · When this House was founded', he: 'עזרא ג׳, י״ב · ביסדו זה הבית' }, {
      en: 'Rashi explains the tears of the elders by what they remembered of the First Temple’s greatness. The same foundation that gave the younger generation reason to shout for joy reminded those elders of what they had lost.',
      he: 'רש״י מסביר את בכי הזקנים בזיכרון גדולתו של הבית הראשון. היסוד שהביא את הצעירים להריע בשמחה הזכיר לזקנים את מה שאבד להם.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Beis HaBechirah 6:15–16', he: 'משנה תורה, הלכות בית הבחירה ו׳, ט״ו–ט״ז' }, {
      en: 'Rambam holds that the sanctity of the Temple site endures through destruction because it rests on the Shechinah. Accordingly, offerings may be brought even before the House is rebuilt, as the restored altar in Ezra’s account illustrates.',
      he: 'הרמב״ם סובר שקדושת מקום המקדש עומדת גם בחורבנו, מפני שיסודה בשכינה. לפיכך מקריבים אף כשאין בית בנוי, כפי שממחיש חידוש העבודה על המזבח בספר עזרא.',
    }),
    commentary(metzudos, { en: 'Chaggai 2:3–4', he: 'חגי ב׳, ג׳–ד׳' }, {
      en: 'Metzudas David explains that Chaggai calls both Temples “this House” because both stand on the same site. Chaggai acknowledges the disparity that troubled the elders and urges the people to keep building, since Hashem will bless them through this House as well.',
      he: 'מצודת דוד מסביר שחגי קורא לשני הבתים ״הבית הזה״ מפני ששניהם עומדים באותו מקום. חגי מכיר בהבדל שהכאיב לזקנים ומעודד את העם להמשיך לבנות, כי ה׳ יברך אותם גם באמצעות הבית הזה.',
    }),
    commentary(bavli, { en: 'Bava Basra 3a · Greater will be the glory of this latter House', he: 'בבא בתרא ג׳ ע״א · גדול יהיה כבוד הבית הזה האחרון' }, {
      en: 'Chaggai promised that the glory of this latter House would be greater than that of the first. The Gemara records two explanations, one that it was greater in its building and one that it stood for more years, and concludes that both came true.',
      he: 'חגי הבטיח שגדול יהיה כבוד הבית הזה האחרון מן הראשון. הגמרא מביאה שני פירושים, האחד בבניין והאחר בשנים, ומסיקה ששניהם נתקיימו.',
    }),
  ],
  ezra_water_gate_torah: [
    commentary({ en: 'Tanach · Rashi & Metzudas David', he: 'תנ״ך · רש״י ומצודת דוד' }, { en: 'Nechemyah 8:1–5 · Gathering before the Water Gate on the first of Tishrei', he: 'נחמיה ח׳, א׳–ה׳ · האסיפה לפני שער המים באחד בתשרי' }, {
      en: 'On Rosh HaShanah the people gathered in the square before the Water Gate “as one person,” which Metzudas David explains to mean that they came as quickly as one person comes. Rashi explains that Ezra read from the beginning of the day, that the wooden tower had been made for this reading, and that everyone saw him open the scroll because he stood above them. When he opened it, “all the people stood,” which Rashi explains here to mean that they fell silent.',
      he: 'בראש השנה נאספו העם אל הרחוב אשר לפני שער המים ״כאיש אחד״, ומצודת דוד מפרש: מהר, כביאת איש אחד. רש״י מפרש שעזרא קרא מתחילת היום, שמגדל העץ נעשה לשם כך, לקרות עליו בספר התורה, ושכולם ראו אותו פותח את הספר מפני שעמד מעל כל העם. ״וכפתחו עמדו כל העם״ — רש״י מפרש שהוא לשון שתיקה.',
    }),
    commentary(bavli, { en: 'Megillah 3a · Nedarim 37b · “Meforash, v’som sechel, va’yavinu ba’mikra”', he: 'מגילה ג׳ ע״א · נדרים ל״ז ע״ב · ״ויקראו בספר בתורת האלוקים מפורש ושום שכל ויבינו במקרא״' }, {
      en: 'Megillah 3a and Nedarim 37b unpack every phrase of Nechemyah 8:8 (“Va’yikre’u va’sefer b’Toras ha’Elokim meforash v’som sechel va’yavinu ba’mikra”). “Va’yikre’u va’sefer b’Toras ha’Elokim” denotes the Written Torah (Mikra); “meforash” identifies the Aramaic Targum clarifying the text for the returning exiles; “v’som sechel” signifies the exact verse divisions (pesukim); and “va’yavinu ba’mikra” signifies the cantillation phrasing (pisuk te’amim) and received reading tradition (masores) that unlock the living meaning of every verse.',
      he: 'במגילה ג׳ ע״א ובנדרים ל״ז ע״ב דורשת הגמרא כל תיבה בפסוק שבנחמיה ח׳, ח׳ (״ויקראו בספר בתורת האלוקים מפורש ושום שכל ויבינו במקרא״): ״ויקראו בספר בתורת האלוקים״ — זה מקרא; ״מפורש״ — זה תרגום המבאר את הכתוב לכל שומע; ״ושום שכל״ — אלו הפסוקים וגבולותיהם; ו״ויבינו במקרא״ — זה פיסוק הטעמים ומסורת הקריאה המדויקת המגלה את עומק הבנת התורה.',
    }),
    commentary({ en: 'Rashi & Metzudas David', he: 'רש״י ומצודת דוד' }, { en: 'Nechemyah 8:9–12 · “Chedvas Hashem hi ma’uzchem” — Turning tears of awe into festival joy', he: 'נחמיה ח׳, ט׳–י״ב · ״כי חדוות ה׳ היא מעוזכם״ — הפיכת דמעות היראה לשמחת יום טוב' }, {
      en: 'Rashi and Metzudas David explain that the people wept because they saw that they had not kept the Torah properly. They were told not to mourn, because the day was holy: it was Rosh HaShanah. Rashi explains “send portions to those who have nothing prepared” as an instruction to provide for the poor. Metzudas David explains “the joy of Hashem is your strength”: the joy of Yom Tov is the joy of a mitzvah, and it will give you strength.',
      he: 'רש״י ומצודת דוד מפרשים שהעם בכו מפני שלא קיימו את התורה כראוי. נאמר להם שלא להתאבל, כי היום קדוש — ראש השנה הוא. ״ושלחו מנות לאין נכון לו״ מפרש רש״י: לעני שאין מזומן לו מאכלו. ״כי חדות ה׳ היא מעזכם״ מפרש מצודת דוד: שמחת יום טוב, שהיא שמחה של מצווה, היא תיתן לכם עוז ותעצומות.',
    }),
    commentary({ en: 'Tanach · Talmud Bavli', he: 'תנ״ך · תלמוד בבלי' }, { en: 'Nechemyah 8:13–18 · Arachin 32b · Nationwide Sukkos joy echoing Yehoshua bin Nun', he: 'נחמיה ח׳, י״ג–י״ח · ערכין ל״ב ע״ב · שמחת חג הסוכות בחצרות ובגגות כבימי יהושע בן נון' }, {
      en: 'Gathering again the very next day to delve deeper into Torah, the elders proclaimed across Jerusalem to bring olive, oil-tree, myrtle, palm, and willow branches and build Sukkos on every rooftop, courtyard, the courts of the House of Hashem, and the Water Gate plaza. Arachin 32b explains why Scripture compares this joyous celebration to the days of Yehoshua bin Nun (analyzing the debate over whether kedushah rishonah lapsed, alongside Yoma 69b recalling Ezra’s prayer that neutralized the urge for idolatry): just as Yehoshua’s generation sanctified Eretz Yisrael anew, Ezra’s generation renewed the Land with fresh commitment and boundless festival joy.',
      he: 'למחרת נאספו ראשי האבות לשוב וללמוד תורה, והכריזו בכל ירושלים להביא עלי זית, עץ שמן, הדס, תמרים וערבות ולבנות סוכות על כל גג, בכל חצר, בחצרות בית המקדש וברחוב שער המים. בערכין ל״ב ע״ב מבוארת ההשוואה לימי יהושע בן נון (במסגרת הדיון אם בטלה קדושה ראשונה, ולצד יומא ס״ט ע״ב על תפילת עזרא לבטל את יצר העבודה הזרה): כשם שבדורו של יהושע נכנסו לארץ וקידשוה בקדושה ראשונה, כך בדור עזרא שבה הארץ והתקדשה במסירות מחודשת ובשמחה גדולה עד מאוד.',
    }),
  ],
  shimon_hatzaddik: [
    commentary(rashi, { en: 'Yoma 39a · The strip of crimson wool', he: 'יומא ל״ט ע״א · לשון של זהורית' }, {
      en: 'Rashi identifies the crimson strip in this passage as dyed wool tied to the head of the goat sent away on Yom Kippur, while Mishnah Yoma 4:2 and 67a–68b record the strip hung at the Ulam doorway. Its turning white signaled forgiveness, echoing Yeshayahu’s prophecy that sins like scarlet would become white as snow.',
      he: 'רש״י מזהה את לשון הזהורית שבסוגיה עם צמר צבוע שנקשר בראש השעיר המשתלח ביום הכיפורים, ואילו במשנה יומא ד׳, ב׳ ובס״ז ע״א–ס״ח ע״ב נזכרת גם הלשון שנתלתה על פתח האולם. הלבנתו סימנה מחילה, כדברי ישעיהו על חטאים כשנים שילבינו כשלג.',
    }),
    commentary(tosafos, { en: 'Shabbos 22b · And with it he concluded', he: 'שבת כ״ב ע״ב · ובה היה מסיים' }, {
      en: 'Tosafos explains that the kohen first kindled the other lamps from the western lamp while its old wick still burned. He then tended the western lamp and rekindled it from the others, so the lighting began and ended with that lamp.',
      he: 'תוספות מסבירים שהכהן הדליק תחילה את שאר הנרות מן הנר המערבי בעוד פתילתו הישנה דולקת. אחר כך היטיב את הנר המערבי והדליקו מן האחרים, וכך ההדלקה נפתחה ונחתמה באותו נר.',
    }),
    commentary({ en: 'Maharsha', he: 'מהרש״א' }, { en: 'Chiddushei Aggados, Yoma 39a · Each kohen received an olive’s bulk', he: 'חידושי אגדות, יומא ל״ט ע״א · וכל כהן שמגיעו כזית' }, {
      en: 'Maharsha distinguishes two blessings in the portions distributed in Shimon HaTzaddik’s time. There was enough for each kohen to receive an olive’s bulk, and that small portion itself could satisfy him or even leave him with some to spare.',
      he: 'המהרש״א מבחין בשתי ברכות במנות שחולקו בימי שמעון הצדיק. היה די לתת לכל כהן כזית, ומנה קטנה זו עצמה יכלה להשביעו ואף להותיר.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Hilchos Tefillah 14:10', he: 'משנה תורה, הלכות תפילה י״ד, י׳' }, {
      en: 'Rambam records what changed when Shimon HaTzaddik died. From then on the Kohanim no longer blessed the people with the Explicit Name, even in the Mikdash, so that a person who was not worthy would not learn it.',
      he: 'הרמב״ם כותב מה השתנה כשמת שמעון הצדיק. מאז פסקו הכהנים מלברך בשם המפורש, אפילו במקדש, כדי שלא ילמד אותו אדם שאינו הגון.',
    }),
  ],
  shimon_alexander: [
    commentary(bavli, { en: 'Yoma 69a · Eis la’asos laHashem — marching forth in Bigdei Kehunah', he: 'יומא ס״ט ע״א · עת לעשות לה׳ — היציאה בבגדי כהונה' }, {
      en: 'When the Kutim persuaded Alexander of Macedon to grant permission to destroy the Beis HaMikdash, Shimon HaTzaddik donned the sacred Bigdei Kehunah and marched out through the night with torch-bearing Kohanim and nobles of Israel to meet the conqueror. Although priestly garments are normally forbidden outside the Sanctuary, the Gemara explains it was permitted under “eis la’asos laHashem” (Tehillim 119:126) to save the House of Hashem.',
      he: 'כשהסיתו הכותים את אלכסנדר מוקדון להחריב את בית המקדש, לבש שמעון הצדיק את בגדי הכהונה ויצא בלילה בראש כהנים ויקירי ירושלים הנושאים אבוקות אור לקראת המלך. אף שבגדי כהונה אסורים מחוץ למקדש, מבאר התלמוד שהותר הדבר משום ״עת לעשות לה׳״ (תהלים קי״ט, קכ״ו) כדי להציל את בית ה׳.',
    }),
    commentary(bavli, { en: 'Yoma 69a · Alexander dismounts and bows at sunrise', he: 'יומא ס״ט ע״א · אלכסנדר יורד ממרכבתו ומשתחווה' }, {
      en: 'As the sun rose and Alexander beheld Shimon HaTzaddik, the mighty conqueror stepped down from his chariot and bowed low before him. To his astonished officers he explained that the very likeness of this elder appeared before him and led him to victory in every battle — whereupon he spared Jerusalem and reversed the decree of the Kutim.',
      he: 'עם זריחת החמה משראה אלכסנדר את שמעון הצדיק, ירד מיד ממרכבתו והשתחווה לפניו ארצה. לשריו הנדהמים השיב כי דמות דיוקנו של זקן זה מופיעה לפניו ומנצחת עבורו בכל מלחמה — ובו במקום חס על ירושלים וביטל את מזימת הכותים.',
    }),
    commentary({ en: 'Talmud Bavli · Megillas Ta’anis', he: 'תלמוד בבלי · מגילת תענית' }, { en: 'Yoma 69a · 25 Teves in the Gemara, 21 Kislev in Megillas Ta’anis · Yom Har Gerizim', he: 'יומא ס״ט ע״א · כ״ה בטבת בגמרא, כ״א בכסלו במגילת תענית · יום הר גריזים' }, {
      en: 'The Gemara in Yoma 69a dates Yom Har Gerizim to the twenty-fifth of Teves, and it tells the story of Shimon HaTzaddik and Alexander to explain the day. Megillas Ta’anis lists Yom Har Gerizim on the twenty-first of Kislev. Both teach that eulogies are not permitted on this day, on which the Kutim’s plan against the Beis HaMikdash was overturned.',
      he: 'הגמרא ביומא ס״ט ע״א קובעת את יום הר גריזים בעשרים וחמישה בטבת, ומספרת את מעשה שמעון הצדיק ואלכסנדר כדי לבאר את היום. במגילת תענית נמנה יום הר גריזים בעשרים ואחד בכסלו. שתיהן מלמדות שאין להספיד ביום זה, שבו נתבטלה מזימת הכותים נגד בית המקדש.',
    }),
    commentary({ en: 'Sefer Yosippon · Mishnah Keilim', he: 'ספר יוסיפון · משנה כלים' }, { en: 'Ch. 10 · Keilim 1:8 · Naming priestly sons Alexander & the Soreg boundary', he: 'פרק י׳ · כלים א׳, ח׳ · קריאת השם אלכסנדר וגבול הסורג' }, {
      en: 'When Alexander sought a lasting tribute in Jerusalem, Shimon HaTzaddik upheld the absolute purity of the Sanctuary against any statue or graven image — and honored the Soreg boundary beyond which non-Jews do not enter (Keilim 1:8) — offering a far greater living honor instead: every priestly son born that year was named Alexander, preserving both peace and the sanctity of the House of Hashem.',
      he: 'כשביקש אלכסנדר להנציח את שמו בירושלים, שמר שמעון הצדיק על טהרת המקדש מכל פסל וצלם — וכן על גבול הסורג שאין נוכרים נכנסים לפנים ממנו (כלים א׳, ח׳) — והציע תמורת זאת כבוד חי וגדול פי כמה: כל בן כהנים שנולד באותה שנה נקרא בשם אלכסנדר, וכך נשמרו הן השלום והן קדושתו הטהורה של בית ה׳.',
    }),
  ],
  chanukah_menorah: [
    commentary(bavli, { en: 'Avodah Zarah 52b · Mishnah Middos 1:6 · Storing the defiled Altar stones in Beis HaMoked', he: 'עבודה זרה נ״ב ע״ב · משנה מדות א׳, ו׳ · גניזת אבני המזבח בבית המוקד' }, {
      en: 'Mishnah Middos 1:6 records that in the northeast chamber of Beis HaMoked the B’nei Chashmonaim stored away the Altar stones defiled by the Greek kings. Applying “u’va’u vah paritzim v’chileluha” (Yechezkel 7:22), Avodah Zarah 52b explains why they neither reused nor broke them: once profaned they could no longer serve for offerings, yet because they had stood in Hashem’s Sanctuary they were placed in honored genizah rather than destroyed or put to ordinary use.',
      he: 'משנה מדות א׳, ו׳ מתארת שבלשכה הצפונית־מזרחית בבית המוקד גנזו בני חשמונאי את אבני המזבח ששיקצו מלכי יוון. הגמרא בעבודה זרה נ״ב ע״ב דורשת ״ובאו בה פריצים וחיללוה״ (יחזקאל ז׳, כ״ב) ומבארת מדוע לא השתמשו בהן שוב ואף לא שברו אותן: משנפסלו אינן כשרות עוד למזבח, אך מפני ששימשו בקודש נגנזו בכבוד ובקדושה ולא ניתנו להדיוט.',
    }),
    commentary({ en: 'Mishnah · Rambam', he: 'משנה · רמב״ם' }, { en: 'Mishnah Middos 3:4 · Rambam, Beis HaBechirah 1:14–17 · Whole stones untouched by iron', he: 'משנה מדות ג׳, ד׳ · רמב״ם, בית הבחירה א׳, י״ד–י״ז · אבנים שלמות שלא הונף עליהן ברזל' }, {
      en: 'Rebuilding the Mizbeach from virgin whole stones quarried from untouched soil or the seabed, the Chashmonaim honored the Torah’s ban on lifting iron over Altar stones: iron shortens life whereas the Altar lengthens it. Even when whitewashing the Altar with lime (Megillas Ta’anis, 25 Kislev), the Kohanim applied it with a linen cloth rather than an iron trowel lest iron touch and disqualify a stone (Middos 3:4; Rambam, Beis HaBechirah 1:14–17).',
      he: 'כשבנו החשמונאים את המזבח מחדש מאבנים שלמות מבתולת הקרקע או מן הים, קיימו בדקדוק שלא להניף ברזל על אבני המזבח: הברזל נברא לקצר ימיו של אדם והמזבח להאריך ימיו. ואף כשסדו את המזבח בסיד (מגילת תענית, כ״ה בכסלו), מרחו אותו במפה ולא בכפיס של ברזל שמא ייגע באבן ויפסול אותה (מדות ג׳, ד׳; רמב״ם, בית הבחירה א׳, י״ד–י״ז).',
    }),
    commentary(bavli, { en: 'Menachos 28b · Rosh Hashanah 24b · Iron-spit Menorah', he: 'מנחות כ״ח ע״ב · ראש השנה כ״ד ע״ב · מנורת שפודי ברזל' }, {
      en: 'The Gemara records that when the Chashmonaim entered the cleansed Heichal after storing the defiled Altar stones in Beis HaMoked (Middos 1:6), they first fashioned a Menorah from seven iron spits overlaid with wood/tin; as they grew wealthier they replaced it with silver, and later with pure gold.',
      he: 'הגמרא מספרת שכשנכנסו החשמונאים להיכל הטהור לאחר גניזת אבני המזבח בבית המוקד (מדות א׳, ו׳), עשו תחילה מנורה של שבעה שפודי ברזל מצופים; משהעשירו עשוה של כסף, וחזרו והעשירו ועשוה של זהב.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Hilchos Megillah VeChanukah 3:1–3', he: 'משנה תורה, הלכות מגילה וחנוכה ג׳, א׳–ג׳' }, {
      en: 'Rambam recounts the decrees against Torah observance, the Chashmonaim’s victory, and the finding of a single flask of pure oil. He records that the Sages established eight days of rejoicing and praise, with lights at the entrances of homes to make the miracle known.',
      he: 'הרמב״ם מספר על הגזרות נגד קיום התורה, על ניצחון החשמונאים ועל מציאת פך אחד של שמן טהור. חכמים קבעו שמונה ימי שמחה והלל ובהם מדליקים בפתחי הבתים כדי להודיע את הנס.',
    }),
    commentary(tosafos, { en: 'Shabbos 21b · With the seal of the Kohen Gadol', he: 'שבת כ״א ע״ב · שהיה מונח בחותמו של כהן גדול' }, {
      en: 'Tosafos asks how a seal alone could exclude impurity through moving the flask, if the decree treating gentiles as zavim already applied. On that assumption, the flask had to have been set in the ground in such a way that they could not have moved it.',
      he: 'תוספות שואלים כיצד חותם לבדו יכול לשלול טומאת היסט, אם כבר חלה הגזרה לדון גויים כזבים. לפי הנחה זו הפך היה מונח בקרקע באופן שלא יכלו להסיטו.',
    }),
    commentary(rebbe, { en: 'Likkutei Sichos, Vol. 25, Chanukah, pp. 237–242', he: 'לקוטי שיחות חלק כ״ה, חנוכה, עמ׳ רל״ז–רמ״ב' }, {
      en: 'The Rebbe explains why the Gemara centers the oil miracle while Al HaNissim recounts the military victory. The victory made it possible to rededicate the House, and the miracle of pure oil expresses the spiritual freedom at the heart of that victory.',
      he: 'הרבי מסביר מדוע הגמרא מעמידה במרכז את נס השמן, ואילו על הנסים מספר על הניצחון במלחמה. הניצחון אפשר את חידוש העבודה במקדש, ונס השמן הטהור מבטא את החירות הרוחנית שעמדה במרכזו.',
    }),
  ],
  nikanor_doors: [
    commentary(rashi, { en: 'Yoma 38a · He embraced it', he: 'יומא ל״ח ע״א · כרכה' }, {
      en: 'The Gemara tells that when the sailors wished to throw the second door into the sea as well, Nikanor embraced it and said, “Throw me in with it,” and the sea grew calm. Rashi explains the word “karchah” as “he embraced it,” and explains that the first door had been thrown overboard to lighten the ship in the storm.',
      he: 'הגמרא מספרת שכשביקשו להטיל לים גם את הדלת השנייה, עמד ניקנור וכרכה ואמר: ״הטילוני עמה״, ונח הים מזעפו. רש״י מפרש ״וכרכה״ — חיבקה, ומבאר שהדלת הראשונה הוטלה לים כדי להקל על הספינה בסערה.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Beis HaBechirah 5:5', he: 'משנה תורה, הלכות בית הבחירה ה׳, ה׳' }, {
      en: 'Rambam records that the eastern gate was called both the Upper Gate and the Gate of Nikanor. Its doors retained their gold-like bronze when the other gates were faced with gold — and Mishnah Middos 2:3 notes an alternative view (“some say”) that they were left ungilded simply because their burnished bronze already shone like gold.',
      he: 'הרמב״ם כותב שהשער המזרחי נקרא גם השער העליון וגם שער ניקנור. דלתותיו נותרו מנחושת הדומה לזהב בעוד שאר השערים חופו בזהב — ומשנה מדות ב׳, ג׳ מביאה אף טעם נוסף (״ויש אומרים״) שהושארו כך מפני שנחושתן צהובה וזהרה כזהב.',
    }),
    commentary(bartenura, { en: 'Yoma 3:10 · Miracles befell his doors', he: 'יומא ג׳, י׳ · נעשו נסים לדלתותיו' }, {
      en: 'Bartenura explains the Mishnah’s reference to miracles by retelling the voyage from Alexandria. When the ship reached the port of Akko, the door that had been thrown overboard emerged from beneath the side of the ship.',
      he: 'רבי עובדיה מברטנורא מפרש את רמז המשנה לנסים באמצעות סיפור ההפלגה מאלכסנדריה. כשהגיעה הספינה לנמל עכו, בצבצה הדלת שהושלכה לים מתחת לדופן הספינה.',
    }),
    commentary(bavli, { en: 'Yoma 38a · Bronze that shone like gold', he: 'יומא ל״ח ע״א · נחושת המאירה כשל זהב' }, {
      en: 'The Gemara gives two reasons why these doors were not replaced with gold like those of the other gates. Miracles had been done with them, and some say that their bronze had a golden color. Rabbi Eliezer ben Yaakov adds that it was refined bronze that shone like gold.',
      he: 'הגמרא מביאה שני טעמים מדוע לא הוחלפו דלתות אלו בדלתות של זהב כשאר השערים. נעשו בהן נסים, ויש אומרים שנחושתן הייתה מוצהבת. רבי אליעזר בן יעקב מוסיף שהייתה זו נחושת מזוקקת שהאירה כשל זהב.',
    }),
  ],
  terumas_hadeshen_payis: [
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Yoma 2:1–2 · Yoma 22a–23a · The predawn race up the 32-amah Kevesh', he: 'משנה יומא ב׳, א׳–ב׳ · יומא כ״ב ע״א–כ״ג ע״א · המרוץ שלפני השחר בכבש המזבח' }, {
      en: 'Mishnah Yoma records that in earlier days, whoever desired to perform Terumas HaDeshen — the opening morning service of lifting a glowing pan of ash from the Mizbeach before dawn — would eagerly ascend and perform it. When multiple Kohanim yearned for the privilege simultaneously, they raced up the thirty-two-amah stone Kevesh ramp, and whichever Kohen entered within the final four amos of the ramp first won the mitzvah; if two arrived neck and neck, the Memuneh called for a count of extended fingers to decide calmly between them.',
      he: 'משנת יומא מספרת שבראשונה כל כהן שרוצה לתרום את המזבח — עבודת הפתיחה של הרמת מחתת הדשן מעל גבי המזבח קודם עלות השחר — היה תורם. כשחפצו כהנים רבים לזכות במצווה יחד, היו רצים ועולים בכבש המזבח שאורכו שלושים ושתיים אמות, וכל הקודם ונכנס בתוך ארבע אמות העליונות של הכבש זכה; ואם הגיעו שניים בשווה, היה הממונה קורא להם להצביע באצבעותיהם כדי להכריע בשקט.',
    }),
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Yoma 2:2 · Yoma 23a · Abolishing the race for peace and safety', he: 'משנה יומא ב׳, ב׳ · יומא כ״ג ע״א · ביטול הריצה למען השלום והבטיחות' }, {
      en: 'One predawn morning, two zealous Kohanim ran abreast up the smooth Kevesh ramp and one pushed the other so that he slipped and broke his leg upon the ramp (and the Gemara in Yoma 23a recounts an even graver breach of priestly brotherhood born of unchecked rivalry). Seeing that racing on the ramp endangered human life and dignity, the Beis Din immediately abolished the race and decreed that Terumas HaDeshen would henceforth be awarded solely by lottery (Payis) — teaching for all generations that even fiery zeal for a mitzvah must always be governed by peace, brotherhood, and safety.',
      he: 'באחד הבקרים לפני השחר אירע שהיו שני כהנים שווים ורצים ועולים בכבש, ודחף אחד מהם את חברו עד שהחליק ונשברה רגלו על גבי הכבש (והגמרא ביומא כ״ג ע״א מזכירה אף פגיעה חמורה עוד יותר שנולדה מתחרות בלתי מרוסנת). משראו בית דין שהדבר בא לידי סכנה, ביטלו מיד את הריצה והתקינו שלא יהיו תורמים את המזבח אלא בפיס — ללמד לדורות שאפילו זריזות והתלהבות למצווה חייבות להישמר תמיד בגבולות השלום, האחווה והבטיחות.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Hilchos Temidim U’Musafim 4:1–2 · How the Payis circle worked', he: 'משנה תורה, הלכות תמידין ומוספין ד׳, א׳–ב׳ · סדר הפיס בלשכת הגזית' }, {
      en: 'Rambam codifies the dignified procedure of the Temple Payis: the Kohanim assembled standing in a circle inside the consecrated half of Lishkas HaGazis, and the Memuneh walked in and removed one Kohen’s linen turban (mitznefes) to mark where the count would begin. Announcing a large number — sixty or a hundred, far exceeding those present — he counted each Kohen’s extended finger around the circle rather than counting Jewish heads directly, so that every sacred task was assigned in serene fairness and mutual respect.',
      he: 'הרמב״ם פוסק את סדרו המכובד של הפיס במקדש: הכהנים היו עומדים ומקיפים בעיגול בחצי המקודש של לשכת הגזית, והממונה בא ונוטל את המצנפת מראשו של אחד מהם כדי לסמן שממנו מתחיל המניין. הממונה היה מכריז מספר גדול — שישים או מאה, הרבה מעל מספר הנוכחים — ומונה את האצבעות המושטות סביב המעגל ולא את הכהנים עצמם, כדי שכל עבודה תיקבע בשלווה, ביושר ובכבוד הדדי.',
    }),
    commentary(mishnah, { en: 'Mishnah Tamid 1:4 · Yoma 2:2–4 · Four daily lotteries for fair participation', he: 'משנה תמיד א׳, ד׳ · יומא ב׳, ב׳–ד׳ · ארבעה פיסות בכל יום לשותפות הוגנת' }, {
      en: 'Following the Beis Din’s enactment, four distinct lotteries (payisos) structured each morning in the Sanctuary: the first for Terumas HaDeshen; the second for thirteen Kohanim who slaughtered the morning Tamid, sprinkled its blood, trimmed the Menorah and inner incense altar, and bore the limbs to the Kevesh; the third reserved exclusively for Kohanim who had never yet offered the Ketores incense (chadashim l’ketores); and the fourth for carrying the limbs up the ramp to the Altar fire — guaranteeing orderly, joyful participation across every priestly family.',
      he: 'בעקבות תקנת בית דין סודרו ארבעה פיסות קבועים בכל בוקר במקדש: הפיס הראשון לתרומת הדשן; השני לשלושה עשר כהנים השוחטים את התמיד, זורקים את דמו, מטיבים את המנורה ואת מזבח הפנימי ומוליכים את האיברים לכבש; השלישי מיוחד לכהנים חדשים שמעולם לא הקטירו קטורת; והרביעי להעלאת האיברים מן הכבש אל המערכה — וכך הובטחה שותפות מסודרת והוגנת לכל בתי האב של הכהונה.',
    }),
  ],
  helene_golden_nivreshes: [
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Yoma 3:10 · Yoma 37a–b · Queen Helene’s golden nivreshes above the Heichal', he: 'משנה יומא ג׳, י׳ · יומא ל״ז ע״א–ע״ב · הנברשת של זהב שתרמה הילני המלכה' }, {
      en: 'Mishnah Yoma remembers Queen Helene of Adiabene with lasting honor: a righteous convert who came to dwell in Jerusalem and generously sustained the city during years of famine alongside her son King Monbaz, she donated a gleaming golden nivreshes (explained by Rashi on Yoma 37b as a candelabrum, depicted in our model as a radiant golden disc) mounted high over the Heichal doorway.',
      he: 'משנת יומא מזכירה לטובה לדורות את הילני המלכה מחדייב: גיורת צדק שעלתה לדור בירושלים ופרנסה ברוחב לב את עניי העיר בשנות בצורת יחד עם בנה מונבז המלך, אשר תרמה נברשת מבהיקה של זהב (שמפרשה רש״י ביומא ל״ז ע״ב כמנורה/כלי מאיר, ומוצגת בדגם כעיגול זהב מבהיק) שנקבעה גבוה על פתחו של ההיכל.',
    }),
    commentary(bavli, { en: 'Yoma 37b · The first rays of sunrise signaling Krias Shema across Jerusalem', he: 'יומא ל״ז ע״ב · קרני החמה הראשונות המבשרות לירושלים את זמן קריאת שמע' }, {
      en: 'The Gemara in Yoma 37b reveals the breathtaking daily marvel of Queen Helene’s golden nivreshes: at the exact instant the morning sun crested the eastern hills of Jerusalem, its first rays struck the burnished gold above the Heichal portal and sent sparkling flashes of light radiating across the city! Seeing those unmistakable golden beams gleam from the Sanctuary mount, every household and scholar in Jerusalem knew immediately that sunrise had arrived and the exact time for reciting Krias Shema was at hand.',
      he: 'הגמרא ביומא ל״ז ע״ב מגלה את הפלא היומיומי המרהיב של נברשת הזהב שתרמה הילני המלכה: ברגע המדויק שבו הנצה החמה מעל הרי מזרח ירושלים, פגעו קרניה הראשונות בזהב הממורק שמעל פתח ההיכל והפיצו ניצוצות מנצנצים על פני העיר כולה! בראותם את ההבהק המוזהב הזה קורן מהר הבית, ידעו מיד כל שכונות ירושלים וחכמיה כי הנצה החמה והגיע זמנה המדויק של קריאת שמע.',
    }),
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Yoma 3:10 · Yoma 37b · The engraved golden tablet of Parashas Sotah', he: 'משנה יומא ג׳, י׳ · יומא ל״ז ע״ב · טבלת הזהב החקוקה בפרשת סוטה' }, {
      en: 'Alongside the golden nivreshes, Queen Helene also donated a burnished golden tablet (tavla shel zahav) engraved clearly with Parashas Sotah (Bamidbar 5:11–31). Yoma 37b explains that while the scribe read and copied from it onto parchment (noting the Gemara’s discussion of alef-beis abbreviations and the partial-scroll rule), this thoughtful gift spared the Sanctuary the recurring effort of taking out a full Sefer Torah each time.',
      he: 'לצד נברשת הזהב תרמה הילני המלכה גם טבלת זהב ממורקת שבה הייתה כתובה וחקוקה פרשת סוטה (במדבר ה׳, י״א–ל״א). ביומא ל״ז ע״ב מבואר שהסופר קרא והעתיק על פיה אל הקלף (תוך דיון הגמרא בסירוגי אלף־בית ובמגילה), וכך נחסכה מן המקדש הטרחה של הוצאת ספר תורה שלם בכל פעם מחדש.',
    }),
    commentary({ en: 'Rambam · Mishnah', he: 'רמב״ם · משנה' }, { en: 'Peirush HaMishnayos, Yoma 3:10 · Beis HaBechirah 3:18, 5:5 · “Elu l’shevach”', he: 'פירוש המשנה, יומא ג׳, י׳ · בית הבחירה ג׳, י״ח; ה׳, ה׳ · ״אלו לשבח״' }, {
      en: '“All these were remembered for praise” (“elu l’shevach”): Mishnah Yoma 3:10 immortalizes Queen Helene, King Monbaz, Ben Katin, and Nikanor together under “The memory of the righteous is for a blessing” (Mishlei 10:7). Rambam honors them in Peirush HaMishnayos Yoma 3:10 and codifies Ben Katin’s Kiyor (Beis HaBechirah 3:18) and Nikanor’s doors (5:5) — proving that sincere generosity for the Sanctuary endures far beyond crowns and dynasties.',
      he: '״אלו לשבח״: משנה יומא ג׳, י׳ מנציחה לעולם לשבח את הילני המלכה, מונבז המלך, בן קטין וניקנור תחת הפסוק ״זכר צדיק לברכה״ (משלי י׳, ז׳). הרמב״ם מפרש את מעשיהם בפירוש המשנה ליומא ג׳, י׳ ופוסק להלכה את כיור בן קטין (בית הבחירה ג׳, י״ח) ואת דלתות ניקנור (ה׳, ה׳) — הוכחה שנדיבות לב כנה למקדש מאריכה ימים מעל כל כתרים וממלכות.',
    }),
  ],
  ben_katin_kiyor_wheel: [
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Yoma 3:10 · Yoma 37a · Twelve spigots for the twelve Kohanim of the Tamid', he: 'משנה יומא ג׳, י׳ · יומא ל״ז ע״א · שנים עשר דדין לשנים עשר כהני התמיד' }, {
      en: 'Originally the bronze Kiyor standing between the Ulam and the Mizbeach had only two spigots (dadim), forcing the morning Kohanim to wait in turn before sanctifying their hands and feet (kiddush yadayim v’raglayim). Ben Katin expanded the Kiyor to twelve spigots so that all twelve Kohanim of the second Payis who required kiddush could wash simultaneously (Tamid 3:1; the thirteenth slaughtered, which requires no kiddush).',
      he: 'בתחילה לא היו לכיור הנחושת העומד בין האולם למזבח אלא שני דדין (ברזים) בלבד, והכהנים נאלצו להמתין זה לזה קודם קידוש ידיים ורגליים. בן קטין התקין לכיור שנים עשר דדין, כדי שכל שנים עשר הכהנים שזכו בפיס השני ונדרשו לקידוש ידיים ורגליים יוכלו לקדש בבת אחת (תמיד ג׳, א׳; והשלושה־עשר שחט, ושחיטה כשרה אף בלא קידוש).',
    }),
    commentary(bavli, { en: 'Zevachim 20a · Yoma 37a · The wooden muchni protecting the Kiyor’s water from linah', he: 'זבחים כ׳ ע״א · יומא ל״ז ע״א · המוכני המגנה על מי הכיור מפסול לינה' }, {
      en: 'Because consecrated water left overnight inside a sacred Sanctuary vessel (kli shareis) becomes halachically invalid through linah (remaining overnight outside the ground), Ben Katin engineered an extraordinary mechanical solution — the muchni, a sturdy wooden pulley wheel and winch suspended over a mikveh/spring-fed cistern (Zevachim 20a; Rambam, Bi’as HaMikdash 5:14). Each evening the Kohanim lowered the entire bronze Kiyor into the cistern so its water connected to the ground-fed pool and remained valid for morning.',
      he: 'מפני שמים קדושים הנשארים לילה שלם בתוך כלי שרת נפסלים מן התורה בפסול לינה, המציא בן קטין פתרון הנדסי מופלא — המוכני, גלגל עץ ומערכת חבלים מעל מקווה/בור מים תת־קרקעי (זבחים כ׳ ע״א; רמב״ם, ביאת המקדש ה׳, י״ד). בכל ערב היו הכהנים משקיעים באמצעות המוכני את הכיור כולו בתוך הבור כדי שיתחברו מימיו למי המקווה ולא ייפסלו בלינה.',
    }),
    commentary(mishnah, { en: 'Mishnah Tamid 3:8 · The sound of the muchni heard all the way to Jericho', he: 'משנה תמיד ג׳, ח׳ · קול העץ שעשה בן קטין נשמע עד יריחו' }, {
      en: 'So deep and resonant was the morning rumble of Ben Katin’s wooden muchni winch as the Kohanim hoisted the great bronze Kiyor back up from its subterranean cistern before dawn that Mishnah Tamid 3:8 counts it among the celebrated Sanctuary sounds audible all the way from Jerusalem to Jericho — joining the creak of the great gate, the notes of the Magrefah, and the Levitical song rising over the Judean hills.',
      he: 'כה עמוק ומהדהד היה קול סיבוב גלגל העץ של בן קטין בשעה שהעלו הכהנים לפנות בוקר את כיור הנחושת הגדול מן הבור, שמשנה תמיד ג׳, ח׳ מונה אותו בין קולות המקדש המופלאים שנשמעו מירושלים ועד יריחו — לצד פתיחת השער הגדול, קול המגרפה ושירת הלויים המהדהדת על הרי יהודה.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Beis HaBechirah 3:18 · Bi’as HaMikdash 5:14 · Yoma 37a', he: 'משנה תורה, הלכות בית הבחירה ג׳, י״ח · ביאת המקדש ה׳, י״ד · יומא ל״ז ע״א' }, {
      en: 'Rambam codifies Ben Katin’s twelve spigots and describes a non-sacred water-supply vessel (muchni) in Beis HaBechirah 3:18, while Yoma 37a (Abaye/Rashi) describes the wooden lowering wheel and Bi’as HaMikdash 5:14 codifies immersing the Kiyor into a mikveh cistern — or refilling it fresh each dawn — to prevent linah invalidation.',
      he: 'הרמב״ם פוסק את שנים עשר הדדין של בן קטין ומתאר כלי אספקה בלתי מקודש (מוכני) בבית הבחירה ג׳, י״ח, בעוד אביי ורש״י ביומא ל״ז ע״א מתארים את גלגל ההורדה של עץ, וביאת המקדש ה׳, י״ד פוסק השקעת הכיור במקווה או החלפת מימיו בבוקר כדי שלא ייפסלו בלינה.',
    }),
  ],
  yehoshua_ben_gamla_kalpi: [
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Yoma 3:9 · Yoma 37a · Replacing boxwood lots with solid gold', he: 'משנה יומא ג׳, ט׳ · יומא ל״ז ע״א · החלפת גורלות האשכרוע בגורלות של זהב' }, {
      en: 'Originally the two Yom Kippur lots placed inside the wooden Kalpi urn were carved of plain boxwood (eshkeroa). Mishnah Yoma 3:9 and Yoma 37a record that Yehoshua ben Gamla fashioned two gleaming lots of solid gold — one inscribed “LaHashem” and the other “LaAzazel” — to honor the majesty of the Yom Kippur service, earning an eternal place among those remembered for praise (“v’hayu mazkirin oso l’shevach”).',
      he: 'בראשונה היו שני גורלות יום הכיפורים שבתוך הקלפי עשויים מעץ אשכרוע פשוט. משנה יומא ג׳, ט׳ ויומא ל״ז ע״א מספרות שיהושע בן גמלא עשה אותם של זהב טהור — על האחד כתוב ״לה׳״ ועל האחד כתוב ״לעזאזל״ — לכבוד עבודת יום הכיפורים, ועל כך היו מזכירין אותו לשבח.',
    }),
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Yoma 4:1 · Yoma 39a · Drawing both lots simultaneously in Bigdei Lavan', he: 'משנה יומא ד׳, א׳ · יומא ל״ט ע״א · העלאת שני הגורלות יחד בבגדי לבן' }, {
      en: 'Standing in spotless white linen vestments (Bigdei Lavan) in the east of the Azarah beside the two identical goats, with the Segan (Deputy High Priest) at his right and the Rosh Beis Av (Head of the Priestly House) at his left, the Kohen Gadol shook the Kalpi urn and drew both golden lots simultaneously — raising his right hand and declaring “LaHashem,” then placing the lots on the goats and declaring “LaHashem chatas” as the congregation answered “Baruch Shem Kevod Malchuso L’Olam Va’ed” (Mishnah Yoma 4:1; Yoma 39a).',
      he: 'בעומדו בבגדי לבן צחורים במזרח העזרה לפני שני השעירים השווים, כשהסגן מימינו וראש בית אב משמאלו, טרף הכהן הגדול את הקלפי והעלה את שני גורלות הזהב בבת אחת — הגביה את ימינו ואמר ״לה׳״, ואחר כך הניחם על השעירים והכריז ״לה׳ חטאת״ לעיני העם העונה ״ברוך שם כבוד מלכותו לעולם ועד״ (משנה יומא ד׳, א׳; יומא ל״ט ע״א).',
    }),
    commentary(bavli, { en: 'Bava Basra 21a · “Remembered for good” — establishing Torah teachers for every child', he: 'בבא בתרא כ״א ע״א · ״זכור אותו האיש לטוב״ — תקנת מלמדי תינוקות בכל עיר ופלך' }, {
      en: '“Zachur oso ha’ish l’tov v’Yehoshua ben Gamla sh’mo” — “Truly remembered for good is that man, Yehoshua ben Gamla by name, for were it not for him, Torah would have been forgotten from Israel!” (Bava Basra 21a). Beyond elevating the Yom Kippur Kalpi with golden lots, Yehoshua ben Gamla enacted the landmark educational ordinance placing Torah teachers for young children (from ages six and seven) in every province and every town across Israel, ensuring every orphan and child without a scholar-father could learn Torah.',
      he: '״זכור אותו האיש לטוב ויהושע בן גמלא שמו, שאלמלא הוא נשתכחה תורה מישראל״ (בבא בתרא כ״א ע״א). מעבר לכבוד שהעניק לקלפי של יום הכיפורים בגורלות הזהב, תיקן יהושע בן גמלא את התקנה הגדולה שהושיבה מלמדי תינוקות בכל מדינה ומדינה ובכל עיר ועיר מגיל שש ושבע, כדי שכל ילד בישראל — גם מי שאין לו אב ללמדו — יזכה לתורה.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Avodas Yom HaKippurim 3:1–2 · Exact halachos of the Kalpi and identical lots', he: 'משנה תורה, הלכות עבודת יום הכיפורים ג׳, א׳–ב׳ · הלכות הקלפי ושוויון שני הגורלות' }, {
      en: 'Rambam codifies the exact legal specifications of the Yom Kippur lottery: the Kalpi was a wooden urn deliberately narrow at its mouth so that the Kohen Gadol’s two hands could reach in only without looking or selecting, and the two lots had to be perfectly equal in size, weight, and material — never one large and one small, or one gold and one silver — guaranteeing complete impartiality before Hashem.',
      he: 'הרמב״ם פוסק את פרטי ההלכה המדויקים של גורל יום הכיפורים: הקלפי הייתה כלי עץ שפתחיה צרים במכוון כך ששתי ידי הכהן הגדול ייכנסו לתוכה מבלי להביט או לברור, ושני הגורלות חייבים להיות שווים לחלוטין בגודלם, במשקלם ובחומרם — לא אחד גדול ואחד קטן ולא אחד של זהב ואחד של כסף — כדי להבטיח הגרלה נקייה לחלוטין לפני ה׳.',
    }),
  ],
  beis_garmu_avtinas: [
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Yoma 3:11 · Yoma 38a · Beis Garmu’s unbroken Lechem HaPanim and return at doubled wages', he: 'משנה יומא ג׳, י״א · יומא ל״ח ע״א · לחם הפנים השלם של בית גרמו וכפל שכרם בשובם' }, {
      en: 'Beis Garmu possessed an unmatched mastery of shaping, baking, and lifting the twelve horn-curved Lechem HaPanim loaves from the Sanctuary oven without ever cracking a single loaf or letting any grow moldy. When the Sages briefly replaced them with skilled bakers from Alexandria whose loaves spoiled, the Sages recalled Beis Garmu and doubled their daily wage (“kaflu lahem secharan u’va’u”), and they returned to their post (Mishnah Yoma 3:11; Yoma 38a).',
      he: 'לבית גרמו הייתה אומנות מופלאה בעריכת שתים עשרה חלות לחם הפנים, באפייתן וברדייתן מן התנור מבלי שתישבר חלה אחת ומבלי שיתעפשו. כשהביאו חכמים אומנים מאלכסנדריה ופתם התעפשה, השיבו את בית גרמו וכפלו להם שכרם ובאו לעבודתם (משנה יומא ג׳, י״א; יומא ל״ח ע״א).',
    }),
    commentary(bavli, { en: 'Yoma 38a · Beis Avtinas compounding the eleven Sammanim with the ma’aleh ashan herb', he: 'יומא ל״ח ע״א · בית אבטינס ופיטום אחד עשר סממני הקטורת עם עשב מעלה עשן' }, {
      en: 'High in the upper chamber of Beis Avtinas above the Water Gate, the family compounded the eleven aromatic Sammanim of the daily Ketores together with their closely guarded knowledge of the ma’aleh ashan (“smoke-raising”) herb so the pillar rose straight as a rod — a precision outside compounders from Alexandria failed to match, prompting the Sages to double their wage from twelve to twenty-four maneh (Rabbi Yehudah: twenty-four to forty-eight) when recalling them.',
      he: 'בעליית בית אבטינס שמעל שער המים היו בני המשפחה מפטמים את אחד עשר סממני הקטורת שבכל יום בצירוף ידיעתם הייחודית בעשב ״מעלה עשן״, כך שעמוד הקטורת עלה זקוף כמקל — אומנות שאומני אלכסנדריה לא הצליחו לחקות, עד שכפלו להם חכמים את שכרם משנים עשר לעשרים וארבעה מנים ליום (רבי יהודה: מעשרים וארבעה לארבעים ושמונה).',
    }),
    commentary(bavli, { en: 'Yoma 38a · Guarding sacred craft from idolatrous misuse outside the Mikdash', he: 'יומא ל״ח ע״א · הטעם לשמירת הסוד מחשש לשימוש פסול לעבודה זרה מחוץ למקדש' }, {
      en: 'At first the Sages reproached both families for withholding their craft, yet Yoma 38a reveals their lofty motive: knowing from ancestral tradition that the Second Temple was destined to be destroyed, Beis Garmu and Beis Avtinas feared that an unworthy individual might learn their exact Sanctuary technique and misuse the sacred bread or incense formula for idolatry outside the Mikdash. Once the Sages heard their reason, they acknowledged their upright intent.',
      he: 'בתחילה הזכירו חכמים את שתי המשפחות לגנאי על שלא רצו ללמד, אך הגמרא ביומא ל״ח ע״א חושפת את טעמם הנעלה: במסורת אבותיהם ידעו שבית זה עתיד להיחרב, וחששו שמא ילמד אדם שאינו מהוגן את אומנות הקודש ויעשה בה שימוש לעבודה זרה מחוץ למקדש. מששמעו חכמים את דבריהם, הודו לטוהר כוונתם.',
    }),
    commentary(bavli, { en: 'Yoma 38a · Extraordinary scrupulousness — “Clean before Hashem and before Israel”', he: 'יומא ל״ח ע״א · פרישות מופלגת — ״והייתם נקיים מה׳ ומישראל״' }, {
      en: 'To fulfill “v’heiyisem neki’im meHashem u’miYisrael” (“You shall be free of suspicion before Hashem and before Israel,” Bamidbar 32:22), both households accepted remarkable personal stringencies: fine white bread (pas nekiyah) was never seen in the hand of a Beis Garmu child lest anyone suspect they ate from the Lechem HaPanim, and no woman of Beis Avtinas — nor even a bride marrying into the family — ever wore perfume lest anyone whisper that they scented themselves from the sacred Ketores.',
      he: 'כדי לקיים ״והייתם נקיים מה׳ ומישראל״ (במדבר ל״ב, כ״ב) קיבלו עליהם שני הבתים הנהגות פרישות מופלאות: מעולם לא נמצאה פת נקייה ביד בניהם של בית גרמו שמא יחשדו בהם שהם ניזונים מלחם הפנים, ומעולם לא יצאה כלה מבושמת מבית אבטינס — ואף כשנשאו אישה ממקום אחר התנו עמה שלא תתבשם — שמא יאמרו שממעשה הקטורת הן מתבשמות.',
    }),
  ],
  ben_kamtzar_yishmael_pabi: [
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Yoma 3:11 · Yoma 38a–b · Ben Kamtzar’s four-quill craft contrasted with selfless devotion', he: 'משנה יומא ג׳, י״א · יומא ל״ח ע״א–ע״ב · כתיבת ארבע אותיות בבת אחת של בן קמצר והשוואתו למקדישי מלאכתם לשמים' }, {
      en: 'Ben Kamtzar possessed extraordinary calligraphic dexterity: gripping four reed pens simultaneously between his fingers, he could inscribe a four-letter word in a single continuous stroke. Yet unlike Beis Garmu and Beis Avtinas — who guarded their formulas strictly to shield the Mikdash from profanation — Ben Kamtzar offered no valid spiritual defense for refusing to teach his penmanship, and Chazal therefore contrasted him with those who acted solely for Heaven’s sake (Mishnah Yoma 3:11; Yoma 38a–b).',
      he: 'בן קמצר ניחן בזריזות כתיבה נדירה: הוא היה נוטל ארבעה קולמוסים בין אצבעותיו בבת אחת וכותב מילה בת ארבע אותיות בהינף אחד. אך בשונה מבית גרמו ומבית אבטינס — שנמנעו מללמד רק כדי להגן על מלאכת הקודש מפני חילול — לא מצא בן קמצר תשובה נאמנה לסירובו ללמד, ולכן הבחינו חז״ל בינו לבין הפועלים לשם שמים (משנה יומא ג׳, י״א; יומא ל״ח ע״א–ע״ב).',
    }),
    commentary(bavli, { en: 'Yoma 35b · Pesachim 57a · Yishmael ben Pabi’s linen tunic and the measure of Lishmah service', he: 'יומא ל״ה ע״ב · פסחים נ״ז ע״א · כותונת המאה מנה של ישמעאל בן פאבי ומבחן העבודה לשמה' }, {
      en: 'The Gemara preserves a striking contrast around the household of Yishmael ben Pabi: Yoma 35b records that his mother wove him a magnificent Yom Kippur linen tunic worth one hundred maneh (which he donated to the public treasury so it qualified for communal service), and Pesachim 57a records the Azarah itself crying out for Yishmael ben Pabi to enter and serve — yet Abba Shaul ben Batnis lamented the later oppressive servants of his household who beat the people, teaching that true Sanctuary greatness is measured by humility and selfless Lishmah service. On the same page (Yoma 35b), the mother of Rabbi Elazar ben Charsom made him a tunic worth twenty thousand. His fellow Kohanim did not let him wear it, because he looked as if he were unclothed. Abaye explains: like wine in a glass.',
      he: 'הגמרא מציבה ניגוד מאלף סביב בית ישמעאל בן פאבי: ביומא ל״ה ע״ב מסופר שאמו עשתה לו ליום הכיפורים כותונת פשתן יקרה במאה מנה (שהקדיש לציבור כדי שתכשר לעבודה), ובפסחים נ״ז ע״א צווחה העזרה עצמה שייכנס ישמעאל בן פאבי לשמש בכהונה גדולה — ואילו אבא שאול בן בטנית קונן על עבדי ביתו שהיו חובטים את העם במקלות, ללמד שגדולת המקדש נמדדת בענווה ובעבודה לשמה. באותו הדף (יומא ל״ה ע״ב) מסופר שאמו של רבי אלעזר בן חרסום עשתה לו כותונת משתי ריבוא, ולא הניחוהו אחיו הכהנים ללובשה, מפני שנראה כערום. אביי מבאר: כיין בכוס של זכוכית.',
    }),
    commentary(bavli, { en: 'Yoma 38b · “Zecher tzaddik livrachah” — honoring those who gave freely for the Mikdash', he: 'יומא ל״ח ע״ב · ״זכר צדיק לברכה״ — הנצחת נדיבי המקדש של משנה יומא ג׳, ט׳–י׳' }, {
      en: 'Commenting on Mishnah Yoma 3:9–11, the Gemara in Yoma 38b applies the verse “Zecher tzaddik livrachah” (“The memory of the righteous is for a blessing,” Mishlei 10:7) directly to the generous benefactors of the Sanctuary — Ben Katin, King Monbaz, Queen Helene, Nikanor, and Yehoshua ben Gamla — who poured their wealth and ingenuity freely into enhancing the Mikdash. Even centuries after the Second Temple stood, every mention of their names in the Beis Midrash brings renewed blessing.',
      he: 'בפירוש משנה יומא ג׳, ט׳–י״א מחילה הגמרא ביומא ל״ח ע״ב את הפסוק ״זכר צדיק לברכה״ (משלי י׳, ז׳) על נדיבי המקדש — בן קטין, מונבז המלך, הילני המלכה, ניקנור ויהושע בן גמלא — שהעניקו מהונם ומתבונתם בנדיבות לפאר את הבית. גם דורות רבים לאחר חורבן בית שני, עצם הזכרת שמם בבית המדרש ממשיכה להשרות ברכה.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Klei HaMikdash 8:7 · Commentary on Mishnah Yoma 3:11', he: 'משנה תורה, הלכות כלי המקדש ח׳, ז׳ · פירוש המשנה יומא ג׳, י״א' }, {
      en: 'Rambam codifies the rule behind Yishmael ben Pabi’s donated tunic in Hilchos Klei HaMikdash 8:7 — all priestly vestments must come from public funds, yet an individual may donate a garment if he hands it over completely to the public — and explains the roster of artisans in his Commentary on Mishnah Yoma 3:11, highlighting the lasting honor of sharing wisdom openly while fiercely guarding the dignity and purity of the Sanctuary.',
      he: 'הרמב״ם פוסק את הדין העומד מאחורי כותונתו של ישמעאל בן פאבי בהלכות כלי המקדש ח׳, ז׳ — כל בגדי הכהונה באים מתרומת הלשכה, ומותר ליחיד לתרום בגד אם מוסרו לגמרי לציבור — ומבאר את מעשה האומנים בפירוש המשנה ליומא ג׳, י״א, המלמד את כבוד הנחלת החכמה ברוחב לב מתוך שמירה על קדושת המקדש.',
    }),
  ],
  nakdimon_twelve_cisterns: [
    commentary(bavli, { en: 'Ta’anis 19b–20a · Borrowing twelve cisterns of water for the festival pilgrims', he: 'תענית י״ט ע״ב–כ׳ ע״א · הלוואת שנים עשר בורות מים לעולי הרגל בשנת בצורת' }, {
      en: 'During a parched pilgrimage festival when Jerusalem’s reservoirs ran dry and thousands of Olei Regel had no water to drink, Nakdimon ben Gurion stepped forward and borrowed twelve great cisterns of water on credit from a wealthy Roman official, pledging that by a fixed date he would either return twelve full cisterns of rain or pay twelve talents of silver out of his own pocket — putting his entire fortune on the line so festival pilgrims could rejoice in Jerusalem (Ta’anis 19b–20a).',
      he: 'בשנת בצורת קשה שבה עלו רבבות ישראל לרגל ולא היו להם מים לשתות בירושלים, קם נקדימון בן גוריון ולווה מן האדון שנים עשר מעיינות מים עבור עולי הרגל. הוא התחייב להשיב לו עד יום פלוני שנים עשר מעיינות מלאים מים או לשלם לו שנים עשר כיכר כסף מכיסו — וסיכן את ממונו כדי שלא יחסרו מים לעולי הרגל (תענית י״ט ע״ב–כ׳ ע״א).',
    }),
    commentary(bavli, { en: 'Ta’anis 20a · Nakdimon’s selfless prayer inside the Beis HaMikdash', he: 'תענית כ׳ ע״א · תפילתו השקטה של נקדימון בתוך בית המקדש לשם כבוד שמים בלבד' }, {
      en: 'When the deadline afternoon arrived with clear skies and the mocking creditor demanded payment before sunset, Nakdimon slipped quietly into the Beis HaMikdash, wrapped himself in his tallis, and stood in humble prayer: “Master of the Universe, it is revealed and known before You that I did not do this for my own honor nor for the honor of my father’s house — I did it solely for Your honor, so that festival pilgrims might have water to drink!” (Ta’anis 20a).',
      he: 'משהגיע יום הפירעון והשמים עמדו זכים והאדון לעג לו ותבע את כספו טרם שקיעת החמה, נכנס נקדימון בשקט אל בית המקדש, נתעטף בטליתו ועמד בתפילה: ״ריבונו של עולם, גלוי וידוע לפניך שלא לכבודי עשיתי ולא לכבוד בית אבא עשיתי, אלא לכבודך עשיתי — שיהו מים מצויים לעולי רגלים!״ (תענית כ׳ ע״א).',
    }),
    commentary(bavli, { en: 'Ta’anis 20a · The double miracle — overflowing cisterns and the piercing of the sun', he: 'תענית כ׳ ע״א · הנס הכפול — מילוי הבורות והנקידה של החמה' }, {
      en: 'Instantly thick clouds darkened the sky and torrential rain poured down until all twelve cisterns overflowed beyond their rims. When the creditor still argued that the sun had already set beneath the heavy storm clouds, Nakdimon re-entered the Beis HaMikdash and prayed once more; a mighty wind parted the clouds and the blazing sun shone clearly across Jerusalem — proving the day was not yet over. Thus Chazal count Nakdimon among the three righteous individuals for whom the sun miraculously shone, explaining his very name: “Nakdimon — she’nikderah chamah ba’avuro” (“because the sun broke through for him,” Ta’anis 20a; variant reading: she’nikdah).',
      he: 'מיד נתקשרו שמים בעבים וירדו גשמי ברכה עזים עד שנתמלאו שנים עשר המעיינות והותירו. משטען האדון שכבר שקעה החמה מאחורי העבים הכבדים, שב נקדימון אל בית המקדש והתפלל שוב; נשבה רוח ופיזרה את העננים וזרחה החמה בבהירות על פני ירושלים — להוכיח שעוד היום גדול. ומאז מונים חז״ל את נקדימון בין שלושה שנקדרה להם חמה, ומבארים את שמו: ״נקדימון — שנקדרה חמה בעבורו״ (תענית כ׳ ע״א; ויש גורסים ״שנקדה״).',
    }),
    commentary({ en: 'Avos deRabbi Nosson · Talmud Bavli', he: 'אבות דרבי נתן · תלמוד בבלי' }, { en: 'Avos deRabbi Nosson 6 · Gittin 56a · One of the three great benefactors of Jerusalem', he: 'אבות דרבי נתן ו׳ · גיטין נ״ו ע״א · אחד משלושת עשירי ירושלים שפרנסו את העיר בצדקתם' }, {
      en: 'Avos deRabbi Nosson (ch. 6) and Gittin 56a remember Nakdimon ben Gurion alongside Ben Kalba Savua and Ben Tzitzis HaKeset as the three great philanthropists of Second Temple Jerusalem whose vast storehouses of wheat, barley, wine, oil, salt, and wood could have sustained the entire city for twenty-one years. Nakdimon’s miraculous cisterns remain an enduring portrait of wealth transformed into selfless chesed for Hashem’s pilgrims.',
      he: 'אבות דרבי נתן (פרק ו׳) וגיטין נ״ו ע״א מזכירים את נקדימון בן גוריון לצד בן כלבא שבוע ובן ציצית הכסת כשלושת גדולי הנדיבים של ירושלים בימי בית שני, שאוצרות החיטים, השעורים, היין, השמן, המלח והעצים שברשותם יכלו לפרנס את העיר כולה עשרים ואחת שנה. מעשה שנים עשר הבורות של נקדימון נותר מופת נצחי לעושר שמוקדש כולו לחסד טהור עבור עולי הרגל.',
    }),
  ],
  omer_night_harvest: [
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Menachos 10:3 · Menachos 65a–b · The public threefold dialogue refuting the Boethusians', he: 'משנה מנחות י׳, ג׳ · מנחות ס״ה ע״א–ע״ב · הדו־שיח המשולש ברוב עם להוציא מלבן של ביתוסים' }, {
      en: 'At nightfall after the first day of Pesach — even when it fell on Shabbos — emissaries of the Beis Din gathered crowds from all nearby towns so the Omer barley would be harvested with great public fanfare (b’esek gadol). Three times the reaper called out: “Has the sun set?” “Yes!” “With this sickle?” “Yes!” “In this basket?” “Yes!” “On this Shabbos?” “Yes!” “Shall I reap?” “Reap!” As Mishnah Menachos 10:3 and Menachos 65a–b explain, this resounding public proclamation was enacted specifically to refute the Boethusians, who falsely denied that “mimocharas haShabbos” means the day after the first Yom Tov of Pesach.',
      he: 'עם רדת הלילה במוצאי יום טוב ראשון של פסח — ואף כשחל בשבת — התכנסו כל העיירות הסמוכות לשם כדי שייקצר העומר בעסק גדול וברוב עם. שלוש פעמים הכריז הקוצר לפני הקהל: ״בא השמש?״ — ״הין!״ ״מגל זו?״ — ״הין!״ ״קופה זו?״ — ״הין!״ ובשבת: ״בשבת זו?״ — ״הין!״ ״אקצור?״ — ״קצור!״ כפי שמבארים משנה מנחות י׳, ג׳ ומנחות ס״ה ע״א–ע״ב, כל המעמד הפומבי הזה נערך במיוחד כדי להוציא מלבן של ביתוסים, שכפרו בכך ש״ממחרת השבת״ פירושו ממחרת יום טוב ראשון של פסח.',
    }),
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Menachos 10:4 · Menachos 76b · Parching in the perforated pan and sifting through thirteen sieves', he: 'משנה מנחות י׳, ד׳ · מנחות ע״ו ע״ב · קליית השעורים באבוב מנוקב וניפוי בשלוש עשרה נפות' }, {
      en: 'Bringing three se’ah of freshly reaped barley into the Azarah, the Kohanim threshed the sheaves gently with soft reeds so the tender kernels would not be crushed, then parched them over fire inside a perforated bronze/copper roasting tube (avuv menukav, per Bartenura) so the flame touched every kernel evenly. After cooling the grain in the courtyard breeze, they ground it in a grist-mill and passed the flour through thirteen sieves of alternating mesh (Menachos 76b) until one pure, gleaming issaron of fine barley flour remained.',
      he: 'משהביאו שלוש סאים של שעורים טריות אל העזרה, חבטו אותן הכהנים בקנים רכים כדי שלא יימעכו הגרגירים, וקלו אותן על האש בתוך אבוב מנוקב של נחושת (כדברי ברטנורא) כדי שיישלוט האור בכולן בשווה. לאחר ששטחום בעזרה והרוח מנשבת בהן, טחנו אותן בריחיים של גרוסות וניפו את הקמח בשלוש עשרה נפות זו אחר זו (מנחות ע״ו ע״ב), עד שנותר עשרון אחד נקי ומובחר של סולת שעורים.',
    }),
    commentary(bavli, { en: 'Menachos 62a, 68a–b · Tenufah, Hagashah, and permitting Chadash across Israel', he: 'מנחות ס״ב ע״א, ס״ח ע״א–ע״ב · תנופה, הגשה והיתר החדש בכל ארץ ישראל' }, {
      en: 'Blending the fine barley issaron with pure olive oil and frankincense, the Kohen performed tenufah — waving forward and back toward all four compass directions to Hashem to Whom the four winds belong, and raising up and lowering down to Him to Whom heaven and earth belong, thereby calming harmful winds and destructive dews (Menachos 62a). He then brought the vessel in hagashah to the southwest corner of the Mizbeach and offered the kometz; instantly, the new grain harvest (chadash) became permitted throughout Israel (Menachos 68a–b).',
      he: 'לאחר שבלל הכהן את עשרון השעורים בשמן זית טהור ולבונה, ערך את התנופה — מוליך ומביא לכל ארבע רוחות השמים למי שארבע הרוחות שלו, ומעלה ומוריד למי שהשמים והארץ שלו, כדי לעצור רוחות רעות וטללים רעים (מנחות ס״ב ע״א). לאחר מכן הגיש את המנחה לקרן דרומית־מערבית של המזבח והקטיר את הקומץ; ומיד משקרב העומר הותר החדש בכל ארץ ישראל (מנחות ס״ח ע״א–ע״ב).',
    }),
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Avos 5:5 · Menachos 68b–76b · Linking the barley Omer to Shtei HaLechem in unbroken purity', he: 'משנה אבות ה׳, ה׳ · מנחות ס״ח ע״ב–ע״ו ע״ב · מן העומר של שעורים אל שתי הלחם בטהרה מופלאה' }, {
      en: 'The barley Omer of the sixteenth of Nissan inaugurates the forty-nine-day count ascending toward Shavuos, when Shtei HaLechem — the two leavened loaves of new wheat — are waved in the Sanctuary and permit the new harvest within the Beis HaMikdash itself (Menachos 68b–76b). Mishnah Avos 5:5 preserves an extraordinary open miracle uniting both offerings: throughout all the generations of the Temple, no disqualification (pesul) was ever found in the Omer, nor in Shtei HaLechem, nor in Lechem HaPanim.',
      he: 'עומר השעורים שבט״ז בניסן פותח את ספירת ארבעים ותשעה הימים העולה אל חג השבועות, שבו מניפים שתי הלחם מן החיטים החדשות והן מתירות את החדש אף במקדש עצמו (מנחות ס״ח ע״ב–ע״ו ע״ב). משנה אבות ה׳, ה׳ מונה נס גלוי ומופלא המאחד את שני הקורבנות: בכל דורות בית המקדש לא נמצא פסול מעולם בעומר, לא בשתי הלחם ולא בלחם הפנים.',
    }),
  ],
  ten_miracles_mikdash: [
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Avos 5:5 · Yoma 21b · Unscattered Altar smoke and unquenched woodpile fire', he: 'משנה אבות ה׳, ה׳ · יומא כ״א ע״ב · עמוד העשן שלא התפזר ברוח ואש המערכה שלא כבתה בגשם' }, {
      en: 'Beneath the open sky of the Azarah, the great outer Mizbeach bore daily witness to two unmistakable wonders (Mishnah Avos 5:5; Yoma 21b): even when fierce winds swept across Jerusalem, the wind never scattered the column of Altar smoke — even if it swayed slightly like a palm tree (k’dikla), it still rose intact to the sky; and even in heavy winter downpours, rain never extinguished the fire upon the Altar woodpile.',
      he: 'תחת כיפת השמים שבעזרה העיד מזבח העולה מדי יום על שני פלאים גלויים (משנה אבות ה׳, ה׳; יומא כ״א ע״ב): גם כשנשבו רוחות עזות על פני ירושלים, לא ניצחה הרוח את עמוד העשן ולא פיזרה אותו — גם כשנע קמעא כדקל הוסיף לעלות זקוף השמיימה; וגם בגשמי החורף העזים לא כיבו הגשמים את האש שעל עצי המערכה.',
    }),
    commentary({ en: 'Mishnah · Rashi · Bartenura', he: 'משנה · רש״י · ברטנורא' }, { en: 'Mishnah Avos 5:5 · Yoma 21a · “Omdim tzefufim u’mishtachavim revachim”', he: 'משנה אבות ה׳, ה׳ · יומא כ״א ע״א · ״עומדים צפופים ומשתחווים רווחים״' }, {
      en: 'During the pilgrimage festivals and on Yom Kippur, the Azarah was packed so densely that worshippers stood shoulder-to-shoulder — Rashi (Yoma 21a) explains they were pressed so closely that at times their feet scarcely touched the floor. Yet the moment they bowed in prostration, as Rashi and Bartenura explain, four amos of open space miraculously appeared around every worshipper (“omdim tzefufim u’mishtachavim revachim”) so no person would overhear his neighbor’s whispered prayer.',
      he: 'ברגלים וביום הכיפורים הייתה העזרה מלאה עד אפס מקום עד שעמדו ישראל כתף אל כתף — ורש״י (יומא כ״א ע״א) מבאר שלעיתים נדחקו כל כך עד שרגליהם כמעט לא נגעו בקרקע. אך ברגע שכרעו והשתחוו, כמבואר ברש״י ובברטנורא, נפתח בנס רווח של ארבע אמות לכל אחד ואחד (״עומדים צפופים ומשתחווים רווחים״), כדי שלא ישמע אדם את קול וידויו של חברו.',
    }),
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Avos 5:5 · Yoma 21a · Spotless holiness in Beis HaMitbachayim', he: 'משנה אבות ה׳, ה׳ · יומא כ״א ע״א · טהרה מופלאה בבית המטבחיים ובבשר הקודש' }, {
      en: 'Although hundreds — and on festival days thousands — of offerings were prepared upon the marble tables of Beis HaMitbachayim under the warm Jerusalem sun, Mishnah Avos 5:5 and Yoma 21a record that no fly was ever seen in the slaughtering courtyard and the sacrificial meat never spoiled (lo hisriach besar ha’kodesh me’olam). Nature itself reflected the living holiness permeating the Sanctuary.',
      he: 'אף שמאות — וברגלים אלפי — קורבנות נערכו על שולחנות השיש שבבית המטבחיים תחת חמה של ירושלים, מעידות משנה אבות ה׳, ה׳ ויומא כ״א ע״א שמעולם לא נראה זבוב בבית המטבחיים ולא הסריח בשר הקודש מעולם. הטבע עצמו נתבטל בפני הקדושה החיה ששרתה בחצרות המקדש.',
    }),
    commentary({ en: 'Rambam · Talmud Bavli', he: 'רמב״ם · תלמוד בבלי' }, { en: 'Rambam, Commentary on Avos 5:5 · Yoma 21a–b · Daily miracles embracing Jerusalem and its pilgrims', he: 'רמב״ם, פירוש המשנה לאבות ה׳, ה׳ · יומא כ״א ע״א–ע״ב · ניסי ההשגחה היומיומיים במקדש ובירושלים' }, {
      en: 'In his Commentary on Mishnah Avos 5:5 alongside Yoma 21a–b, Rambam illuminates the spiritual lesson of these constant open miracles: they revealed Hashem’s steady, loving providence welcoming Israel home each day (noting that Yoma 21b also records the five spiritual manifestations absent or diminished in the Second Temple). That same miraculous spaciousness extended throughout the Holy City, where no snake or scorpion ever harmed anyone and “never did a person say to his fellow, ‘The place is too cramped for me to lodge in Jerusalem.’”',
      he: 'בפירוש המשנה לאבות ה׳, ה׳ ולצד דברי יומא כ״א ע״א–ע״ב מאיר הרמב״ם את הלקח הרוחני שבניסי המקדש התמידיים: הם גילו את השגחתו האוהבת והקבועה של הקב״ה המקבלת את ישראל מדי יום (תוך ציון חמשת הדברים שהיו חסרים או שונים בבית שני, יומא כ״א ע״ב). אותה רחבות פלאית התפשטה מן העזרה אל ירושלים כולה, שבה לא הזיק נחש ועקרב מעולם ו״לא אמר אדם לחברו צר לי המקום שאלין בירושלים״.',
    }),
  ],
  choni_hameagel_rain: [
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Ta’anis 3:8 · Ta’anis 23a · Drawing the circle like a cherished child before his Father', he: 'משנה תענית ג׳, ח׳ · תענית כ״ג ע״א · העוגה של חוני המעגל כבן המתחטא לפני אביו' }, {
      en: 'When most of the month of Adar had already passed without rain and drought threatened the land, the people turned to Choni HaMe’agel — who bade them bring in their clay Pesach ovens (tanurei Pesachim) so they would not dissolve in the coming rain. After his first prayer brought no rain, Choni drew a circle (ugah) upon the ground, stepped inside it, and pleaded: “Master of the Universe, Your children have turned their faces to me because I am like a member of Your household; I swear by Your great Name that I will not stir from here until You have mercy upon Your children!” (Mishnah Ta’anis 3:8; Ta’anis 23a).',
      he: 'כשיצא רובו של חודש אדר ועדיין לא ירדו גשמים ובצורת איימה על הארץ, פנו העם אל חוני המעגל — והוא הורה להם להכניס פנימה את תנורי הפסחים מחרס שלא יימסו בגשם העתיד לרדת. משהתפלל תחילה ולא נענה, עג עוגה על הארץ, עמד בתוכה ופנה בתחינה: ״ריבונו של עולם, בניך שמו פניהם עליי שאני כבן בית לפניך; נשבע אני בשמך הגדול שאיני זז מכאן עד שתרחם על בניך!״ (משנה תענית ג׳, ח׳; תענית כ״ג ע״א).',
    }),
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Ta’anis 3:8 · Ta’anis 23a · “Rains of goodwill, blessing, and generosity”', he: 'משנה תענית ג׳, ח׳ · תענית כ״ג ע״א · ״גשמי רצון, ברכה ונדבה״' }, {
      en: 'First, meager drops began to fall as if merely releasing Choni from his oath; Choni replied gently: “Not for this have I asked, but for rains that fill cisterns, ditches, and caves!” Then rain poured down with such fury that each drop seemed the width of a barrel’s mouth; again Choni pleaded: “Not for this have I asked, but for gishmei ratzon, berachah u’nedavah — rains of goodwill, blessing, and generosity!” Instantly the downpour softened into steady, life-giving rain falling in ideal measure (Mishnah Ta’anis 3:8; Ta’anis 23a).',
      he: 'התחילו הגשמים מנטפים טיפות דקות כאילו להתיר שבועתו בלבד; אמר חוני: ״לא כך שאלתי, אלא גשמי בורות, שיחין ומערות!״ התחילו יורדים בזעף עד שכל טיפה נראתה כמלוא פי חבית; שב והתחנן: ״לא כך שאלתי, אלא גשמי רצון, ברכה ונדבה!״ מיד ירדו הגשמים כתיקונם, במידה מאוזנת ומחייה את פני האדמה (משנה תענית ג׳, ח׳; תענית כ״ג ע״א).',
    }),
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Ta’anis 3:8 · Ta’anis 23a · Ascending to Har HaBayis and the Par Hoda’ah', he: 'משנה תענית ג׳, ח׳ · תענית כ״ג ע״א · העלייה להר הבית ופר ההודאה על רוב הטובה' }, {
      en: 'When the steady rains filled the lower valleys until Jerusalemites ascended to Har HaBayis asking Choni to pray for the rain to stop, he taught a timeless lesson: “I have received a tradition that we do not pray away an excess of blessing.” Yet seeing their distress, he asked them to bring a par hoda’ah (a Shelamim thanksgiving bull, per Rashi), placed his hands upon it in gratitude, and prayed that Hashem turn His mercy toward measured relief — whereupon the wind blew, the clouds scattered, the sun shone warmly, and the people went out gathering fresh truffles and mushrooms in the fields (Ta’anis 23a).',
      he: 'כשירדו הגשמים עד שעלו תושבי ירושלים מן הגיאיות אל הר הבית וביקשו מחוני שיתפלל שייפסקו, לימד אותם הלכה לדורות: ״כך מקובלני שאין מתפללים על רוב הטובה״. ובכל זאת, למען צערם, ביקש להביא פר הודאה (שלמים, כדברי רש״י), סמך עליו את ידיו בהודאה לה׳ והתפלל לרחמים במידה נכונה — מיד נשבה הרוח, נתפזרו העבים, זרחה החמה ויצאו העם לשדה ומצאו כמהין ופטריות (תענית כ״ג ע״א).',
    }),
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Ta’anis 3:8 · Ta’anis 23a · Shimon ben Shetach’s tribute to Choni HaMe’agel', he: 'משנה תענית ג׳, ח׳ · תענית כ״ג ע״א · דברי שמעון בן שטח לחוני המעגל' }, {
      en: 'Hearing of Choni’s audacious oath, Shimon ben Shetach — head of the Sanhedrin — sent him a celebrated message: “Were you not Choni, I would have decreed a ban upon you... yet what can I do to you, who act like a beloved child before Hashem and He fulfills your will, just as a son pleads with his father for warm water, cool water, nuts, almonds, peaches, and pomegranates and his father gives them to him! Upon you Scripture says: ‘May your father and mother rejoice, and may she who bore you be glad!’ (Mishlei 23:25).”',
      he: 'כששמע שמעון בן שטח נשיא הסנהדרין על שבועתו הנועזת של חוני, שלח לו דברי שבח מפורסמים: ״אלמלא חוני אתה גוזרני עליך נידוי... אבל מה אעשה לך שאתה מתחטא לפני המקום ועושה לך רצונך, כבן שמתחטא על אביו ועושה לו רצונו — אומר לו אבא הוליכני לרחצני בחמין, שטפני בצונן, תן לי אגוזים, שקדים, אפרסקים ורימונים ונותן לו! ועליך הכתוב אומר: ׳ישמח אביך ואמך ותגל יולדתך׳ (משלי כ״ג, כ״ה).״',
    }),
  ],
  nikanor_metzora_threshold: [
    commentary(mishnah, { en: 'Mishnah Middos 2:5 · Negaim 14:8 · Lishkas HaMetzora’im in the northwest corner of Ezras Nashim', he: 'משנה מידות ב׳, ה׳ · נגעים י״ד, ח׳ · לשכת המצורעים בקרן צפונית־מערבית של עזרת נשים' }, {
      en: 'Mishnah Middos 2:5 locates Lishkas HaMetzora’im in the northwest corner of Ezras Nashim — one of the four unroofed corner chambers of the Women’s Court. As Mishnah Negaim 14:8 describes, on the eighth day of his purification the healed metzora immersed once more inside this chamber (even though he had already immersed on the seventh day) before ascending the fifteen semicircular steps toward the bronze doors of Sha’ar Nikanor.',
      he: 'משנה מידות ב׳, ה׳ ממקמת את לשכת המצורעים בקרן הצפונית־מערבית של עזרת נשים — אחת מארבע הלשכות הבלתי מקורות שבפינות עזרת הנשים. כפי שמתארת משנה נגעים י״ד, ח׳, ביום השמיני לטהרתו טבל המצורע שהתרפא פעם נוספת בלשכה זו (אף שכבר טבל בשביעי) קודם שעלה בחמש עשרה המעלות אל שער ניקנור.',
    }),
    commentary(bavli, { en: 'Pesachim 85b · Sotah 7a · Why Sha’ar Nikanor was not consecrated with Azarah sanctity', he: 'פסחים פ״ה ע״ב · סוטה ז׳ ע״א · מדוע לא נתקדש שער ניקנור בקדושת העזרה' }, {
      en: 'Pesachim 85b and Sotah 7a reveal why Sha’ar Nikanor alone among all the inner courtyard gateways was deliberately never consecrated with Azarah sanctity: because a metzora who has not yet brought his eighth-day offerings (mechusar kippurim) is still forbidden to enter the Azarah, leaving the gateway space unconsecrated allowed him to stand sheltered inside Sha’ar Nikanor and extend his right thumb, right big toe, and right ear across the threshold into the Azarah for the blood and oil applications.',
      he: 'הגמרא בפסחים פ״ה ע״ב ובסוטה ז׳ ע״א מגלה מדוע דווקא שער ניקנור מכל שערי העזרה לא נתקדש בקדושת העזרה: מפני שהמצורע שטרם הביא את קרבנות היום השמיני (מחוסר כיפורים) עדיין אסור להיכנס לעזרה. משנשאר חלל השער בקדושת עזרת נשים, יכול היה לעמוד בתוך שער ניקנור ולהכניס את בוהן ידו הימנית, בוהן רגלו הימנית ותנוך אוזנו הימנית אל תוך העזרה למתן הדם והשמן.',
    }),
    commentary({ en: 'Mishnah · Rambam', he: 'משנה · רמב״ם' }, { en: 'Mishnah Negaim 14:8–10 · Hilchos Mechusrei Kapparah 1:2–4, 4:2 · Exact order of Asham blood and Log of oil', he: 'משנה נגעים י״ד, ח׳–י׳ · הלכות מחוסרי כפרה א׳, ב׳–ד׳; ד׳, ב׳ · סדר מתן דם האשם ולוג השמן בשער ניקנור' }, {
      en: 'Mishnah Negaim 14:8–10 and Rambam (Hilchos Mechusrei Kapparah 1:2–4, 4:2) detail the precise halachic order performed by the Kohen standing inside the Azarah at the threshold: first placing blood of the Asham upon the cartilage of the right ear, the right thumb, and the right big toe; then pouring from the log of pure olive oil into his left palm, sprinkling seven times toward Kodesh HaKodashim, placing oil directly upon those exact blood-anointed spots, and setting the remaining oil upon the metzora’s head. The Asham and log of oil apply specifically to the metzora, one of the four mechusrei kapparah (alongside the zav, zavah, and yoledes, who bring their own offerings to resume eating Kodashim).',
      he: 'משנה נגעים י״ד, ח׳–י׳ והרמב״ם (הלכות מחוסרי כפרה א׳, ב׳–ד׳; ד׳, ב׳) מפרטים את הסדר המדויק שעשה הכהן העומד בעזרה על סף השער: תחילה נותן מדם האשם על תנוך האוזן הימנית, על בוהן היד הימנית ועל בוהן הרגל הימנית; לאחר מכן יוצק מלוג השמן הטהור על כפו השמאלית, מזה שבע פעמים כנגד בית קודש הקודשים, נותן שמן בדיוק על מקום דם האשם ואת הנותר על ראש המצורע. סדר האשם ולוג השמן מיוחד למצורע, אחד מארבעת מחוסרי הכפרה (לצד הזב, הזבה והיולדת, המביאים כל אחד את קרבנותיו שלו כדי לשוב לאכילת קודשים).',
    }),
    commentary({ en: 'Talmud Bavli · Tanach', he: 'תלמוד בבלי · תנ״ך' }, { en: 'Sotah 7a–8a · Bamidbar 5:16–30 · The solemn contrast at Sha’ar Nikanor', he: 'סוטה ז׳ ע״א–ח׳ ע״א · במדבר ה׳, ט״ז–ל׳ · הניגוד המרעיד בשער ניקנור בין הסוטה למצורע המיטהר' }, {
      en: 'Sotah 7a–8a alongside Bamidbar 5:16–30 highlights the profound moral contrast enacted at this very eastern gateway: at Sha’ar Nikanor stood both the healed metzora stepping joyfully back into communal fellowship and the Sotah brought “before Hashem” in public warning of marital fidelity and truth. Placed squarely between the outer court and the inner Azarah, Sha’ar Nikanor teaches that the Sanctuary’s threshold summons every soul to honesty, teshuvah, and spiritual renewal.',
      he: 'הגמרא בסוטה ז׳ ע״א–ח׳ ע״א לצד במדבר ה׳, ט״ז–ל׳ מאירה את הניגוד הרוחני העמוק שהתרחש בדיוק באותו שער מזרחי: בשער ניקנור עמד המצורע שנטהר ושב בשמחה ובענווה לחיי הקהילה, ושם גם הועמדה הסוטה ״לפני ה׳״ לעיני העם כדי לחזק את טהרת המשפחה ואת מידת האמת. בניצבו על הגבול בין החצר החיצונה לעזרה הפנימית, מלמד שער ניקנור כי פתח המקדש קורא לכל נפש ליושר, לתשובה ולהתחדשות.',
    }),
  ],
  tzitz_choshen_vestments: [
    commentary(bavli, { en: 'Zevachim 88b · How each of the eight Bigdei Kehunah atones for Klal Yisrael', he: 'זבחים פ״ח ע״ב · כפרתם של שמונת בגדי הכהן הגדול על כלל ישראל' }, {
      en: 'In Zevachim 88b, Rabbi Inyani bar Sasson explains why the Torah links the priestly vestments to the offerings: just as sacrifices bring atonement, so each of the eight Bigdei Kehunah atones for a distinct failing of Klal Yisrael — the kutones (tunic) for bloodshed, the michnasayim (linen breeches) for immorality, the mitznefes (turban) for arrogance, the avnet (sash) for sinful thoughts of the heart, the choshen (breastplate) for judicial error, the ephod (apron) for idolatry, the me’il (robe) for lashon hara, and the tzitz (forehead plate) for brazenness (azus panim).',
      he: 'בזבחים פ״ח ע״ב מסביר רבי עיניני בר ששון מדוע נסמכה פרשת בגדי כהונה לפרשת הקרבנות: מה קרבנות מכפרים אף בגדי כהונה מכפרים על כלל ישראל — כתונת מכפרת על שפיכות דמים, מכנסיים על גילוי עריות, מצנפת על גסות הרוח, אבנט על הרהור הלב, חושן על הדינים, אפוד על עבודה זרה, מעיל על לשון הרע וציץ מכפר על עזות פנים.',
    }),
    commentary({ en: 'Tanach · Talmud Bavli', he: 'תנ״ך · תלמוד בבלי' }, { en: 'Shemos 28:9–21 · Yoma 73b · Twelve gemstones of the Choshen and two Shoham stones of the Ephod', he: 'שמות כ״ח, ט׳–כ״א · יומא ע״ג ע״ב · שתים עשרה אבני החושן ושתי אבני השוהם שבאפוד' }, {
      en: 'Shemos 28:9–21 and Yoma 73b describe the twelve distinct precious stones set in four golden rows upon the Choshen Mishpat and the two Shoham stones mounted on the Ephod’s shoulder straps, carrying the engraved names of all twelve tribes of Israel (together with the Patriarchs and “Shivtei Yeshurun” per Yoma 73b, or “Shivtei Yah” per Rambam, Klei HaMikdash 9:7). In the Second Temple, the Urim veTumim remained inside the Choshen to complete the eight garments, but were no longer consulted (Yoma 21b; Sotah 48b; Rambam, Klei HaMikdash 10:10).',
      he: 'שמות כ״ח, ט׳–כ״א ויומא ע״ג ע״ב מתארים את שתים עשרה אבני החן המשובצות בארבעה טורי זהב בחושן המשפט ואת שתי אבני השוהם שעל כתפות האפוד, ועליהן חקוקים שמות שנים עשר שבטי ישראל (ולפי יומא ע״ג ע״ב אף שמות האבות ו״שבטי ישורון״, ולפי רמב״ם כלי המקדש ט׳, ז׳ — ״שבטי י־ה״). בבית שני נכללו האורים והתומים בחושן כדי להשלים את שמונת הבגדים, אך לא היו נשאלין בהם (יומא כ״א ע״ב; סוטה מ״ח ע״ב; רמב״ם כלי המקדש י׳, י׳).',
    }),
    commentary({ en: 'Tanach · Talmud Bavli', he: 'תנ״ך · תלמוד בבלי' }, { en: 'Shemos 28:36–38 · Shabbos 63b · The pure-gold Tzitz engraved “Kodesh LaHashem” on Techeiles cords', he: 'שמות כ״ח, ל״ו–ל״ח · שבת ס״ג ע״ב · ציץ הזהב הטהור ״קודש לה׳״ על פתיל התכלת' }, {
      en: 'Shemos 28:36–38 and Shabbos 63b detail the Tzitz — a gleaming plate of pure gold two fingerbreadths wide stretching across the Kohen Gadol’s forehead, tied with blue techeiles cords and engraved in raised lettering with “Kodesh LaHashem” (Shabbos 63b notes the Tannaitic discussion on whether it was inscribed on one line or two). Resting continually upon his brow, the Tzitz secured Divine favor (ratzon) before Hashem, atoning for inadvertent ritual impurity of sacred offerings.',
      he: 'שמות כ״ח, ל״ו–ל״ח ושבת ס״ג ע״ב מפרטים את מעשה הציץ — טס של זהב טהור רחב שתי אצבעות המקיף את מצח הכהן הגדול מאוזן לאוזן, קשור בפתיל תכלת וחקוק באותיות בולטות ״קודש לה׳״ (ובשבת ס״ג ע״ב נחלקו תנאים אם נכתב בשיטה אחת או בשתי שיטות). בהיותו על מצחו תמיד הביא הציץ רצון לפני ה׳ וריצה על טומאה בשוגג בדם הקרבנות או בחלביהם.',
    }),
    commentary({ en: 'Talmud Bavli · Rambam', he: 'תלמוד בבלי · רמב״ם' }, { en: 'Zevachim 88b · Hilchos Klei HaMikdash 9:4 · Golden bells and woven pomegranates on the hem of the Me’il', he: 'זבחים פ״ח ע״ב · הלכות כלי המקדש ט׳, ד׳ · פעמוני הזהב ורימוני הצמר בשולי המעיל' }, {
      en: 'Zevachim 88b and Rambam (Hilchos Klei HaMikdash 9:4) describe the lower hem of the sky-blue Me’il alternating golden bells and hollow woven wool pomegranates of techeiles, argaman, and tola’as shani — seventy-two bells per the majority view codified by Rambam (thirty-six in front and thirty-six in back), or thirty-six according to Rabbi Dosa. As the Kohen Gadol stepped toward the Kodesh, their gentle chiming announced his entrance before Hashem, letting a pure sound of sacred service atone for the hidden harm of lashon hara.',
      he: 'זבחים פ״ח ע״ב והרמב״ם (הלכות כלי המקדש ט׳, ד׳) מתארים את שולי מעיל התכלת שבהם פעמוני זהב לסירוגין עם רימוני צמר חלולים של תכלת, ארגמן ותולעת שני — שבעים ושניים פעמונים כדעת רוב החכמים שנפסקה ברמב״ם (שלושים ושישה מלפניו ושלושים ושישה מלאחריו), או שלושים ושישה כשיטת רבי דוסא. בכניסת הכהן הגדול אל הקודש השמיעו הפעמונים קול צלצול עדין המכריז על בואו לפני ה׳ — ״יבוא דבר שבקול ויכפר על מעשה הקול״, על עוון לשון הרע.',
    }),
  ],
  sefiras_hashekel_vault: [
    commentary(mishnah, { en: 'Mishnah Shekalim 1:1, 1:3, 6:5 · Proclaiming the half-shekel on 1 Adar and the thirteen Shofar chests', he: 'משנה שקלים א׳, א׳, ג׳ · ו׳, ה׳ · הכרזת השקלים באחד באדר ושלושה עשר שופרות במקדש' }, {
      en: 'Mishnah Shekalim 1:1, 1:3, and 6:5 trace the annual calendar of the Temple treasury: on the first of Adar, messengers proclaimed the half-shekel obligation across Israel so every community prepared ahead of Nissan; on the fifteenth of Adar moneychangers’ tables opened in every town, and on the twenty-fifth of Adar they opened inside the Beis HaMikdash itself, where thirteen curved trumpet-shaped Shofar chests (narrow above and wide below) collected the annual Shekalim and communal offerings.',
      he: 'משנה שקלים א׳, א׳, ג׳ ו־ו׳, ה׳ מתארות את לוח השנה של לשכת השקלים: באחד באדר משמיעין על השקלים בכל ישראל כדי שיכין כל אחד את שקלו לפני ניסן; בחמישה עשר באדר ישבו שולחנים במדינה לפרוט מטבעות למחצית השקל, ובעשרים וחמישה באדר ישבו במקדש עצמו, שם עמדו שלושה עשר שופרות עקומים (צרים מלמעלה ורחבים מלמטה) לקבלת השקלים ונדבות הציבור.',
    }),
    commentary({ en: 'Mishnah · Rambam', he: 'משנה · רמב״ם' }, { en: 'Mishnah Shekalim 3:2 · Hilchos Shekalim 2:10 · “V’heiyisem neki’im” — Entering the vault above all suspicion', he: 'משנה שקלים ג׳, ב׳ · הלכות שקלים ב׳, י׳ · ״והייתם נקיים מה׳ ומישראל״ — כניסת התורם בלא שמץ חשד' }, {
      en: 'Mishnah Shekalim 3:2 and Rambam (Hilchos Shekalim 2:10) teach that the Kohen appointed to withdraw Terumas HaLishkah could not enter the vault wearing a cuffed cloak (pargod chafus), shoes, sandals, tefillin, or an amulet — lest he later grow poor and people murmur he was punished for sinning against the treasury, or grow wealthy and people suspect he pocketed coins from the chamber. Chazal anchor this scrupulous transparency in Bamidbar 32:22: a person must stand completely blameless before human beings just as before Hashem (“v’heiyisem neki’im meHashem u’miYisrael”).',
      he: 'משנה שקלים ג׳, ב׳ והרמב״ם (הלכות שקלים ב׳, י׳) מלמדים שאין הכהן התורם את הלשכה נכנס לא בפרגוד חפות, לא במנעל, לא בסנדל, לא בתפילין ולא בקמיע — שמא יעני ויאמרו מעוון הלשכה העני, או שמא יעשיר ויאמרו מתרומת הלשכה העשיר. חז״ל מבססים את הזהירות המופלגת הזו על הפסוק בבמדבר ל״ב, כ״ב: אדם צריך לצאת ידי הבריות כדרך שצריך לצאת ידי המקום, שנאמר ״והייתם נקיים מה׳ ומישראל״.',
    }),
    commentary(mishnah, { en: 'Mishnah Shekalim 3:2, 3:4 · Three three-se’ah baskets (Alef, Beis, Gimmel) drawn three times a year', he: 'משנה שקלים ג׳, ב׳, ד׳ · שלוש קופות בנות שלוש סאין (א׳, ב׳, ג׳) הנתרמות שלוש פעמים בשנה' }, {
      en: 'Mishnah Shekalim 3:2 and 3:4 describe the three withdrawals of Terumas HaLishkah each year — fifteen days before Pesach, Shavuos, and Sukkos — into three baskets holding three se’ah apiece, marked Alef, Beis, and Gimmel so their order remained unmistakable. Filling them, he withdrew on behalf of Eretz Yisrael, the surrounding nearby cities, and Bavel, Madai, and distant lands (with Rambam, Shekalim 2:9, adding coins already collected and those still on the way) — uniting every Jewish community into every Temple offering.',
      he: 'משנה שקלים ג׳, ב׳ ו־ד׳ מתארות את שלוש תרומות הלשכה בכל שנה — בפרוס הפסח, בפרוס העצרת ובפרוס החג — לתוך שלוש קופות בנות שלוש סאין שעליהן כתוב א׳, ב׳, ג׳ (או באותיות יווניות לדעת רבי ישמעאל) כדי לשמור על סדר ההוצאה. בעת התרומה תרמו על ארץ ישראל, על הכרכים המוקפים לה, ועל בבל ומדי ומדינות הרחוקות (ובלשון הרמב״ם שקלים ב׳, ט׳: על הגבוי ועל העתיד להיגבות) — וחיברו כל קהילה אל קרבנות הציבור.',
    }),
    commentary({ en: 'Tanach · Rambam', he: 'תנ״ך · רמב״ם' }, { en: 'Shemos 30:15 · Hilchos Shekalim 1:1, 4:1 · “Ha’ashir lo yarbeh v’hadal lo yam’it” — Equal share in the Tamid', he: 'שמות ל׳, ט״ו · הלכות שקלים א׳, א׳; ד׳, א׳ · ״העשיר לא ירבה והדל לא ימעיט״ — חלק שווה לכל ישראל בתמיד' }, {
      en: 'Shemos 30:15 and Rambam (Hilchos Shekalim 1:1, 4:1) establish the foundational equality of the Sanctuary: “Ha’ashir lo yarbeh v’hadal lo yam’it” — the wealthy may not give more, and the poor may not give less, than the exact same half-shekel coin. From these pooled coins the Mikdash purchased the daily communal Tamid lambs, Musafim, Ketores, and Lechem HaPanim, guaranteeing that every single adult Jew — rich or poor — holds an identical, indivisible share in Israel’s daily service before Hashem.',
      he: 'שמות ל׳, ט״ו והרמב״ם (הלכות שקלים א׳, א׳; ד׳, א׳) קובעים את יסוד השוויון בעבודת המקדש: ״העשיר לא ירבה והדל לא ימעיט ממחצית השקל״. מן השקלים המאוחדים האלה קנה המקדש את קרבנות התמיד היומיומיים, את המוספים, את הקטורת ואת לחם הפנים — וכך מובטח לכל יהודי בוגר, עשיר כעני, חלק שווה ובלתי נפרד בעבודת הציבור של עם ישראל לפני ה׳.',
    }),
  ],
  sanhedrin_gazis: [
    commentary(rambam, { en: 'Mishneh Torah, Hilchos Mamrim 1:1, 1:4', he: 'משנה תורה, הלכות ממרים א׳, א׳, ד׳' }, {
      en: 'Rambam traces a difficult question from the local court to the courts at the Temple Mount and the Azarah, and finally to the Great Court in Lishkas HaGazis. If the judges there had no received ruling, they deliberated and decided by a majority.',
      he: 'הרמב״ם מתאר כיצד שאלה שלא הוכרעה עוברת מבית הדין המקומי לבתי הדין שבהר הבית ובעזרה, ולבסוף לבית הדין הגדול שבלשכת הגזית. בהיעדר הלכה מקובלת נשאו הדיינים ונתנו והכריעו על פי הרוב.',
    }),
    commentary(rashi, { en: 'Yoma 25a · Half in sacred space and half in ordinary space', he: 'יומא כ״ה ע״א · חציה בקודש וחציה בחול' }, {
      en: 'Rashi explains why the chamber contained both sacred and ordinary space. The lottery for the Temple service belonged in the sacred part, and the elders could sit in the ordinary part because sitting in the Azarah is reserved for kings of the House of David.',
      he: 'רש״י מסביר מדוע היה ללשכה חלק מקודש וחלק של חול. הפיס לעבודת המקדש נערך בקודש, והזקנים יכלו לשבת בחול מפני שהישיבה בעזרה מותרת למלכי בית דוד בלבד.',
    }),
    commentary(ramban, { en: 'Devarim 17:11', he: 'דברים י״ז, י״א' }, {
      en: 'Ramban explains that differences of interpretation could otherwise turn one Torah into many. The Torah makes the ruling of the Great Court at the chosen place binding so that Israel can follow one law.',
      he: 'הרמב״ן מסביר שריבוי הדעות בפירוש עלול לעשות את התורה לכמה תורות. התורה חייבה לשמוע להכרעת בית הדין הגדול שבמקום הנבחר כדי שתהיה לישראל תורה אחת.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Hilchos Sanhedrin 1:3', he: 'משנה תורה, הלכות סנהדרין א׳, ג׳' }, {
      en: 'Rambam describes the seating. The Nasi sits at the head, in the place of Moshe Rabbeinu, with the Av Beis Din at his right. The others sit before them in a half circle, so that the Nasi and the Av Beis Din can see them all.',
      he: 'הרמב״ם מתאר את סדר הישיבה. הנשיא יושב בראש ועומד תחת משה רבינו, ואב בית הדין לימינו. השאר יושבים לפניהם כחצי גורן עגולה, כדי שיהיו הנשיא ואב בית הדין רואים את כולם.',
    }),
  ],
  parah_adumah: [
    commentary(rashi, { en: 'Bamidbar 19:4 · Toward the front of the Ohel Moed', he: 'במדבר י״ט, ד׳ · אל נכח פני אהל מועד' }, {
      en: 'Rashi explains that the kohen stood to the east of Yerushalayim and looked toward the entrance of the Heichal when sprinkling the blood. The rite took place outside the Temple, while its orientation still joined it to the Sanctuary.',
      he: 'רש״י מסביר שהכהן עמד ממזרח לירושלים והביט אל פתח ההיכל בשעת הזאת הדם. המעשה נערך מחוץ למקדש, אך כיוון ההזאה קישר אותו אל ההיכל.',
    }),
    commentary({ en: 'Ohr HaChaim', he: 'אור החיים' }, { en: 'Bamidbar 19:2 · This is the statute of the Torah', he: 'במדבר י״ט, ב׳ · זאת חקת התורה' }, {
      en: 'Ohr HaChaim connects the laws of corpse impurity and its purification to Israel’s receiving the Torah. In his reading, the spiritual distinction conferred at Sinai is the reason this decree is called the statute of the Torah.',
      he: 'אור החיים קושר את דיני טומאת המת וטהרתה לקבלת התורה בידי ישראל. לפי פירושו, המעלה הרוחנית שניתנה לישראל בסיני היא הטעם לכינוי ״חקת התורה״.',
    }),
    commentary(rebbe, { en: 'Likkutei Sichos, Vol. 4, Chukas', he: 'לקוטי שיחות חלק ד׳, חוקת' }, {
      en: 'The Rebbe reads the red heifer as a model for all mitzvos because it reveals the Divine will that underlies even those commandments whose reasons we grasp. Its ash can restore purity after contact with death, a possibility the Midrash says left Moshe astonished.',
      he: 'הרבי רואה בפרה האדומה דוגמה לכל המצוות, שכן היא מגלה את הרצון האלוקי שביסודן גם כשיש להן טעם מובן. אפרה מחזיר את הטהרה לאחר מגע במת, אפשרות שעליה תמה משה לפי המדרש.',
    }),
    commentary(rash, { en: 'Parah 3:1–3 · Lishkas Beis HaEven & oxen', he: 'פרה ג׳, א׳–ג׳ · לשכת בית האבן והשוורים' }, {
      en: 'Rash mi’Shantz details how the children raised in walled courts over hollow rock cavities sat on doors laid across oxen, holding cups of stone, to draw from Shiloach so no hidden grave impurity could touch them or the water (Parah 3:2).',
      he: 'הר״ש משאנץ מפרט כיצד תינוקות שגדלו בחצרות בנויות על סלע וחלל מתחתן ישבו על דלתות שעל גבי שוורים, וכוסות של אבן בידיהם, לשאוב מן השילוח כדי שלא תחול עליהם או על המים טומאת קבר התהום (פרה ג׳, ב׳).',
    }),
    commentary(tiferes, { en: 'Parah 3:6 · The causeway of arches upon arches', he: 'פרה ג׳, ו׳ · כבש של כיפין על גבי כיפין' }, {
      en: 'Tiferes Yisrael explains the construction of the causeway from Har HaBayis to Har HaMishchah. Because it was very long, its arches had to rest on piers. The upper piers were not set directly above the lower ones, so that if an unknown grave lay beneath a lower pier, its tumah could not rise to the Kohen walking above.',
      he: 'תפארת ישראל מבאר את מבנה הכבש שמהר הבית להר המשחה. מפני שהיה ארוך מאוד, הוצרכו לעשות עמודים שיתמכו בכיפות. האטומים העליונים לא היו מכוונים כנגד התחתונים, שאם הייתה טומאה תחת האוטם התחתון לא תבקע ותעלה אל הכהן המהלך ממעל.',
    }),
    commentary(meiri, { en: 'Yoma 2a · Two separations of seven days', he: 'יומא ב׳ ע״א · שתי פרישות של שבעת ימים' }, {
      en: 'Meiri explains that the seven-day separation of the Kohen Gadol before Yom Kippur and that of the Kohen who burned the Parah Adumah are both learned by tradition from the days of the Milu’im. The Kohen of the Parah stayed in the northeast chamber on Har HaBayis, outside the Azarah. It was called Beis Even because only vessels that cannot become tamei, such as those of stone, were used there.',
      he: 'המאירי מבאר שפרישת שבעת הימים של הכהן הגדול קודם יום הכיפורים, ושל הכהן השורף את הפרה, נלמדו שתיהן מפי השמועה מימי המילואים. כוהן הפרה שהה בלשכה שבקרן מזרחית צפונית בהר הבית, ולא בעזרה. היא נקראה בית אבן מפני שהשתמשו בה רק בכלים שאינם מקבלים טומאה, כגון כלי אבנים.',
    }),
  ],
  hakhel_king: [
    commentary(rashi, { en: 'Devarim 31:12 · And the children', he: 'דברים ל״א, י״ב · והטף' }, {
      en: 'Rashi distinguishes the aims of attendance: the men come to learn and the women to hear. The small children are also brought, and bringing them is itself a merit for those who do so.',
      he: 'רש״י מבחין בין מטרות הבאים: האנשים באים ללמוד והנשים לשמוע. גם הילדים הקטנים מובאים, ועצם הבאתם מזכה את מי שמביא אותם בשכר.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Hilchos Chagigah 3:4–6', he: 'משנה תורה, הלכות חגיגה ג׳, ד׳–ו׳' }, {
      en: 'Rambam says those at Hakhel should listen with the awe of the day the Torah was given at Sinai, even if they already know what is read. The king acts as a messenger making Hashem’s words heard throughout the assembly.',
      he: 'הרמב״ם אומר שהבאים להקהל צריכים להקשיב ביראה כביום שניתנה התורה בסיני, גם אם הם כבר יודעים את הנקרא. המלך הוא שליח להשמיע את דברי ה׳ לכל הקהל.',
    }),
    commentary(rebbe, { en: 'Likkutei Sichos, Vol. 34, Vayelech I', he: 'לקוטי שיחות חלק ל״ד, וילך א׳' }, {
      en: 'The Rebbe explains why the king leads Hakhel: his leadership reaches the whole people, as does the mitzvah itself. The gathering is intended to deepen reverence for Hashem and shape the observance of every mitzvah in the years that follow.',
      he: 'הרבי מבאר מדוע המלך עומד בראש מעמד הקהל: הנהגתו מקיפה את העם כולו, כשם שהמצווה עצמה מקיפה את כולו. המעמד נועד להעמיק את יראת ה׳ ולהשפיע על קיום כל המצוות גם בשנים שלאחריו.',
    }),
    commentary(rashi, { en: 'Sotah 41a · “You are our brother”', he: 'סוטה מ״א ע״א · אחינו אתה' }, {
      en: 'Rashi explains the exchange. King Agrippas wept because the verse against appointing a foreign king applied to him, and the people called him “our brother” because his mother was of Israel. The Gemara on the next page condemns that answer as flattery.',
      he: 'רש״י מבאר את הדברים. המלך אגריפס בכה מפני שהפסוק האוסר למנות מלך נכרי נוגע אליו, והעם קרא לו ״אחינו״ מפני שאמו הייתה מישראל. הגמרא בעמוד הבא מגנה תשובה זו כחנופה.',
    }),
  ],
  agrippas_bikkurim: [
    commentary(rambam, { en: 'Mishneh Torah, Hilchos Bikkurim 3:12', he: 'משנה תורה, הלכות ביכורים ג׳, י״ב' }, {
      en: 'Rambam permits someone else to carry the basket on the journey to Yerushalayim. Once the bearer reaches the Temple Mount, even a great king of Israel must shoulder his own basket and carry it into the Azarah.',
      he: 'הרמב״ם מתיר למסור לאחר את נשיאת הטנא בדרך לירושלים. משעה שהמביא מגיע להר הבית, אפילו מלך גדול שבישראל נוטל בעצמו את הטנא על כתפו ונושאו לעזרה.',
    }),
    commentary(rashi, { en: 'Devarim 26:3 · And you shall say to him', he: 'דברים כ״ו, ג׳ · ואמרת אליו' }, {
      en: 'Rashi explains that the spoken declaration keeps the bearer from taking Hashem’s goodness for granted. The farmer acknowledges in words the gift that the basket of first fruits represents.',
      he: 'רש״י מסביר שהאמירה באה להראות שהמביא אינו כפוי טובה. החקלאי מודה בפיו על המתנה שמייצג טנא הביכורים שבידו.',
    }),
    commentary(rebbe, { en: 'Likkutei Sichos, Vol. 2, Ki Savo', he: 'לקוטי שיחות חלק ב׳, כי תבוא' }, {
      en: 'The Rebbe examines the gratitude of a farmer who has labored over a crop and gives its best first fruits to the kohanim. The gift acknowledges that even the yield produced through human effort comes from Hashem.',
      he: 'הרבי עומד על הכרת הטוב של חקלאי שעמל על יבולו ונותן לכהנים את ראשית פירותיו המובחרים. בנתינה זו הוא מודה שגם היבול שהושג בעמל ידיו מקורו בברכת ה׳.',
    }),
    commentary(bavli, { en: 'Kiddushin 33a · How precious is a mitzvah in its time', he: 'קידושין ל״ג ע״א · כמה חביבה מצווה בשעתה' }, {
      en: 'Craftsmen at work stood up for those who brought Bikkurim, although they were not required to stop work and stand for Torah scholars. Rabbi Yosei bar Avin learns from this how precious a mitzvah is at the time it is being done.',
      he: 'בעלי אומנויות עמדו מפני מביאי הביכורים, אף שאינם חייבים להפסיק ממלאכתם ולעמוד מפני תלמידי חכמים. רבי יוסי בר אבין למד מכאן כמה חביבה מצווה בשעתה.',
    }),
  ],
  esrog_nisuch: [
    commentary(rambam, { en: 'Mishneh Torah, Hilchos Temidin UMusafin 10:6–8', he: 'משנה תורה, הלכות תמידין ומוספין י׳, ו׳–ח׳' }, {
      en: 'Rambam places the libation at the southwest corner, where it flowed down to the shittin. After a kohen poured the water on his feet and was pelted with esrogim, the kohen performing the rite was told to raise his hand so the pouring could be seen.',
      he: 'הרמב״ם קובע את מקום הניסוך בקרן הדרומית מערבית, שממנה ירדו המים לשיתין. לאחר שכהן ניסך על רגליו והעם רגמו באתרוגים, הורו למנסך להגביה את ידו כדי שפעולתו תיראה.',
    }),
    commentary(rashi, { en: 'Sukkah 48b · One wide and one narrow', he: 'סוכה מ״ח ע״ב · אחד מעובה ואחד דק' }, {
      en: 'Rashi reads the Mishnah’s description of the two spouts as a difference in the size of their openings. The wine needed the wider opening so that it would finish draining at the same time as the water.',
      he: 'רש״י מפרש את תיאור שני החוטמים במשנה כהבדל בגודל נקביהם. ליין נדרש נקב רחב יותר כדי שיסיים לרדת באותו זמן שבו מסתיים ניסוך המים.',
    }),
    commentary(bartenura, { en: 'Sukkah 4:9 · The Water Gate', he: 'סוכה ד׳, ט׳ · שער המים' }, {
      en: 'Bartenura explains that the Water Gate took its name from the flask brought through it for the Sukkos libation. He connects the trumpet blasts at the gate with Yeshayahu’s image of drawing water in joy.',
      he: 'רבי עובדיה מברטנורא מסביר ששער המים נקרא על שם צלוחית המים שהכניסו דרכו לניסוך בחג הסוכות. הוא מקשר את התקיעות בשער לדברי ישעיהו על שאיבת מים בששון.',
    }),
    commentary({ en: 'Talmud Bavli · Rashi', he: 'תלמוד בבלי · רש״י' }, { en: 'Sukkah 48b · Zevachim 62b, 64a · The turn to the west', he: 'סוכה מ״ח ע״ב · זבחים ס״ב ע״ב, ס״ד ע״א · הפנייה מערבה' }, {
      en: 'Facing north at the top of the ramp, a Kohen ordinarily turns right and circles the altar. Carrying water or wine, he turns left to the first corner and retraces his steps. Rabbi Yochanan explains that smoke might spoil the libations on the long circuit. The third exception is a bird burnt offering when the east is crowded.',
      he: 'בראש הכבש פני הכהן לצפון, ודרכו לפנות ימינה ולהקיף את המזבח. בניסוך המים ובניסוך היין פונים שמאלה אל הקרן הראשונה וחוזרים על העקב. רבי יוחנן מסביר שבהקפה הארוכה יש חשש שהנסכים יתעשנו. היוצא מן הכלל השלישי הוא עולת העוף כשרבתה במזרח.',
    }),
    commentary({ en: 'Mishnah and Bavli', he: 'משנה ותלמוד בבלי' }, { en: 'Sukkah 4:9 · Sukkah 48b · Silver or lime plaster?', he: 'סוכה ד׳, ט׳ · סוכה מ״ח ע״ב · כסף או סיד?' }, {
      en: 'The silver bowls shown here follow the Tanna Kamma. Rabbi Yehudah describes bowls of lime plaster darkened by wine. How could the water bowl darken too? The Mishnah says that if the liquids were poured into the opposite bowls the obligation was still fulfilled.',
      he: 'ספלי הכסף המוצגים כאן הם כדעת תנא קמא. רבי יהודה אומר שספלים של סיד היו, והיין השחיר את פניהם. כיצד השחיר גם ספל המים? המשנה מלמדת שאם החליף המנסך בין הספלים יצא ידי חובתו.',
    }),
    commentary(bavli, { en: 'Sukkah 48b–49a · Chullin 18a · Zevachim 59a', he: 'סוכה מ״ח ע״ב–מ״ט ע״א · חולין י״ח ע״א · זבחים נ״ט ע״א' }, {
      en: 'Rashi attributes the chip to stones thrown at the Kohen and describes the lump as a fistful of salt. It concealed the damage for the honor of the Mizbeach and could not restore its fitness for Avodah. Chullin distinguishes a nick in the stone that catches a fingernail from damage to the plaster. The Gemara names neither the kind of salt nor the horn that was damaged.',
      he: 'רש״י מפרש שהקרן נפגמה מאבנים שזרקו בכהן ושבול של מלח הוא מלוא אגרוף. סתמו את הפגם מפני כבוד המזבח, כדי שלא ייראה פגום, ועדיין היה פסול לעבודה. בחולין מבדילים בין פגם באבן שחוגרת בו הציפורן לבין פגם בסיד. הגמרא אינה מציינת את סוג המלח או איזו קרן נפגמה.',
    }),
    commentary({ en: 'Tosefta and Bavli', he: 'תוספתא ותלמוד בבלי' }, { en: 'Tosefta Sukkah 3:16 · Sukkah 48b', he: 'תוספתא סוכה ג׳, ט״ז · סוכה מ״ח ע״ב' }, {
      en: 'The Tosefta places the libation with the limbs of the morning Tamid and calls the man a Beisusi. The Bavli calls him a Tzeduki. We follow the Bavli here. Neither account gives his name or rank. The second Kohen’s reaction, the falling flask and the height of the wine vessel are details of the staging. The call to raise a hand is addressed to the water pourer alone.',
      he: 'התוספתא קובעת את זמן הניסוך עם איברי תמיד של שחר ומכנה את האיש ביתוסי. בבבלי הוא נקרא צדוקי, וכך בסיפור שלפנינו. בשני המקורות לא נמסרו שמו ותפקידו. תגובת הכהן השני, נפילת הצלוחית וגובה כלי היין הם פרטי המחשה. הקריאה להגביה את היד מופנית למנסך המים בלבד.',
    }),
    commentary(rebbe, { en: 'Likkutei Sichos, Vol. 2, Sukkos', he: 'לקוטי שיחות חלק ב׳, סוכות' }, {
      en: 'The Rebbe reads the wine and water poured at the altar as two ways of serving Hashem. Wine represents the satisfaction of understanding a mitzvah, while water represents accepting Hashem’s will with a commitment that holds even when understanding falls short.',
      he: 'הרבי מפרש את היין והמים שנוסכו על המזבח כשתי דרכים בעבודת ה׳. היין מסמל את העונג שבהבנת המצווה, והמים מסמלים קבלת עול הנשארת איתנה גם במקום שבו ההבנה מוגבלת.',
    }),
  ],
  rabban_gamliel_shohevah: [
    commentary(rambam, { en: 'Mishneh Torah, Hilchos Lulav 8:12–15', he: 'משנה תורה, הלכות לולב ח׳, י״ב–ט״ו' }, {
      en: 'Rambam describes the scholars, elders, and people of exemplary deeds dancing and making music before the assembled people. He calls the joy of fulfilling a mitzvah and loving its Giver a great mode of Divine service.',
      he: 'הרמב״ם מתאר את החכמים, הזקנים ואנשי המעשה רוקדים ומנגנים לעיני העם הנאסף. הוא רואה בשמחת המצווה ובאהבת המצווה עליה עבודה גדולה לה׳.',
    }),
    commentary({ en: 'Talmud Bavli · Rashi', he: 'תלמוד בבלי · רש״י' }, { en: 'Sukkah 53a · Juggling eight flaming torches', he: 'סוכה נ״ג ע״א · שמונה אבוקות של אור' }, {
      en: 'The Gemara recounts that Rabban Shimon ben Gamliel would take eight flaming torches at Simchas Beis HaSho’evah, throw one and catch another, without one touching the other. When he bowed, he pressed his two thumbs to the floor, bent down, kissed the stones, and straightened up, which no one else could do. Rashi explains that this bow is the kidah, and that by kissing the floor he fulfilled “for Your servants cherish her stones” (Tehillim 102:15).',
      he: 'הגמרא מספרת שרבן שמעון בן גמליאל היה נוטל בשמחת בית השואבה שמונה אבוקות של אור, זורק אחת ונוטל אחת, ואין נוגעות זו בזו. כשהיה משתחווה היה נועץ שני גודליו ברצפה, שוחה, נושק את הרצפה וזוקף, ואין כל בריה יכולה לעשות כן. רש״י מפרש שזו היא קידה, ושנשיקת הרצפה הייתה לקיים מה שנאמר ״כי רצו עבדיך את אבניה״ (תהילים ק״ב, ט״ו).',
    }),
    commentary({ en: 'Maharsha', he: 'מהרש״א' }, { en: 'Chiddushei Aggados, Sukkah 53a · The kidah in the courts of Hashem', he: 'חידושי אגדות, סוכה נ״ג ע״א · הקידה בחצרות ה׳' }, {
      en: 'Maharsha notes that Rabban Shimon ben Gamliel used torches because the main rejoicing took place at night. He offers his own explanation of kissing the floor: touching the ground with the mouth is an even greater feat than bending the head close to it. He connects the kidah with the words “to trample My courts” (Yeshayahu 1:12): in their festival joy they would press the courts of Hashem with their hands.',
      he: 'המהרש״א מעיר שרבן שמעון בן גמליאל השתמש באבוקות מפני שעיקר השמחה הייתה בלילה. הוא מציע טעם משלו לנשיקת הרצפה: חידוש גדול יותר הוא ליגע בארץ בפיו מלכוף את ראשו סמוך לה. הוא קושר את הקידה ללשון הכתוב ״רמס חצרי״ (ישעיהו א׳, י״ב): בשמחת הרגלים היו רומסים את החצרות בידיהם על ידי קידה.',
    }),
    commentary(rebbe, { en: 'Likkutei Sichos, Vol. 38, Nasso I', he: 'לקוטי שיחות חלק ל״ח, נשא א׳' }, {
      en: 'The Rebbe links the extraordinary joy of the water drawing to a rite handed down to Moshe at Sinai whose command is implicit in the Written Torah. He uses the celebration to show how joy can grow when devotion comes from within the person performing the mitzvah.',
      he: 'הרבי קושר את השמחה הגדולה בשאיבת המים להלכה למשה מסיני שאינה מפורשת בתורה שבכתב. המעמד מדגים כיצד השמחה גדלה כשההתמסרות למצווה נובעת מפנימיותו של האדם המקיים אותה.',
    }),
  ],
  hillel_simchas_hashoevah: [
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Sukkah 5:2–4 · Sukkah 51b · Golden candelabra and flaming torches', he: 'משנה סוכה ה׳, ב׳–ד׳ · סוכה נ״א ע״ב · מנורות הזהב ואבוקות האור' }, {
      en: 'Mishnah Sukkah and the Gemara on 51b describe the radiant nighttime illumination of Simchas Beis HaSho’evah in Ezras Nashim: towering fifty-amah golden candelabra, each with four golden oil bowls and four ladders, lit up every courtyard in Jerusalem throughout the nights of Sukkos. The Mishnah does not give the number of candelabra. Beneath their blaze, pious sages and men of exemplary deeds (chasidim v’anshei ma’aseh) danced with flaming torches before the fifteen semicircular steps while the Levi’im filled the night with song and instruments.',
      he: 'משנת סוכה והגמרא בדף נ״א ע״ב מתארות את ההארה הלילית המופלאה של שמחת בית השואבה בעזרת נשים: מנורות זהב אדירות בגובה חמישים אמה, שבראש כל אחת ארבעה ספלי זהב מלאי שמן וארבעה סולמות לה, האירו את כל חצרות ירושלים בלילות חג הסוכות. מספר המנורות אינו מפורש במשנה. לאורן רקדו חסידים ואנשי מעשה באבוקות של אור לפני חמש עשרה המעלות החצי־עגולות, בעוד הלויים ממלאים את הלילה בשירה ובכלי נגינה.',
    }),
    commentary(bavli, { en: 'Sukkah 53a · Tosafos · “Im ani kan, hakol kan”', he: 'סוכה נ״ג ע״א · תוספות · ״אם אני כאן הכל כאן״' }, {
      en: 'Amid the overflowing joy of Simchas Beis HaSho’evah, Hillel HaZaken declared: “Im ani kan, hakol kan; v’im eini kan, mi kan?” (“If I am here, everyone is here; and if I am not here, who is here?”). As Tosafos and Rashi explain, Hillel spoke with complete humility in the voice of Hashem Himself: wherever the Shechinah dwells in the Sanctuary, all blessing and people gather; and where the Shechinah is absent, what remains? Tosafos further notes from the Yerushalmi that Hillel also voiced the singular preciousness of Israel’s praise before Heaven.',
      he: 'בלב שמחת בית השואבה הכריז הלל הזקן: ״אם אני כאן הכל כאן, ואם איני כאן מי כאן?״ התוספות ורש״י מסבירים כי הלל העניו דיבר בלשון הקב״ה כביכול: כל מקום שהשכינה שורה בו מתאספים אליו כל הברכה והעם, ובמקום שאין השכינה שורה בו — מה נשאר? עוד מציינים התוספות מן הירושלמי שהלל ביטא גם את חיבת קילוסם המיוחד של ישראל לפני המקום.',
    }),
    commentary(bavli, { en: 'Sukkah 53a · “To the place that I love, there my feet carry me”', he: 'סוכה נ״ג ע״א · ״למקום שאני אוהב שם רגליי מוליכות אותי״' }, {
      en: 'Hillel followed with his joyous teaching on love of the Beis HaMikdash: “L’makom she’ani ohev, sham raglai molichos osi” — love of the Sanctuary draws a person’s footsteps there naturally. He then voiced Hashem’s reciprocal promise: “If you come to My House, I will come to your house; and if you do not come to My House, I will not come to your house — as it is written, ‘In every place where I cause My Name to be remembered, I will come to you and bless you’ (Shemos 20:21).”',
      he: 'מיד השמיע הלל את דברו מלא השמחה על אהבת בית המקדש: ״למקום שאני אוהב שם רגליי מוליכות אותי״ — אהבת המקדש מושכת את צעדי האדם מאליהם אל חצרותיו. ואז הביא את הבטחת הקב״ה במידה כנגד מידה: ״אם תבוא אל ביתי אני אבוא אל ביתך, ואם לא תבוא אל ביתי לא אבוא אל ביתך — שנאמר: בכל המקום אשר אזכיר את שמי אבוא אליך וברכתיך״ (שמות כ׳, כ״א).',
    }),
    commentary({ en: 'Mishnah · Talmud Bavli', he: 'משנה · תלמוד בבלי' }, { en: 'Mishnah Avos 2:6 · Sukkah 53a · Uniting exultant joy with middah k’neged middah', he: 'משנה אבות ב׳, ו׳ · סוכה נ״ג ע״א · חיבור השמחה העילאית עם מידה כנגד מידה' }, {
      en: 'In the very same passage of Sukkah 53a, Chazal pair Hillel’s jubilant songs in the Sanctuary with his solemn reflection preserved in Mishnah Avos 2:6 — seeing a skull floating on the water and contemplating middah k’neged middah (measure for measure). By placing exultant festival joy alongside humble moral awareness, the Sages teach that authentic Temple rejoicing never drifts into levity, but elevates the heart in awe and responsibility before Hashem.',
      he: 'באותה סוגיה ממש בסוכה נ״ג ע״א מצמידים חז״ל את שירי השמחה המרוממים של הלל במקדש אל דבריו המרצינים שבמשנת אבות ב׳, ו׳ — כשראה גולגולת שצפה על פני המים והתבונן בהנהגת מידה כנגד מידה. בסמיכות זו בין שמחת חג עילאית לתודעה מוסרית ענווה מלמדים חכמים ששמחת המקדש האמיתית אינה גולשת לקלות ראש, אלא מרוממת את הלב ביראת שמים ובאחריות.',
    }),
  ],
  hillel_pesach_shabbos: [
    commentary(bavli, { en: 'Pesachim 66a · “B’moado” — Pesach overrides Shabbos', he: 'פסחים ס״ו ע״א · ״במועדו״ — פסח דוחה את השבת' }, {
      en: 'When the fourteenth of Nissan fell on Shabbos, the Elders of B’nei Beseira forgot whether the Korban Pesach overrides Shabbos. Hillel of Babylonia stepped forward and proved the halachah through three hermeneutic principles — gezeirah shavah (verbal analogy), kal va’chomer (a fortiori reasoning), and hekeish (scriptural comparison) — showing that just as the daily Tamid written with “b’moado” (in its appointed time) overrides Shabbos, so too the Korban Pesach written with “b’moado” overrides Shabbos.',
      he: 'כשחל ארבעה עשר בניסן להיות בשבת, נעלמה הלכה מבני בתירה אם קרבן פסח דוחה את השבת. עמד הלל הבבלי והוכיח את ההלכה בשלוש מידות — גזירה שווה, קל וחומר והיקש — ולמד שכשם שהתמיד שנאמר בו ״במועדו״ דוחה את השבת, כך אף קרבן הפסח שנאמר בו ״במועדו״ דוחה את השבת.',
    }),
    commentary(bavli, { en: 'Pesachim 66a · The primacy of received Mesorah', he: 'פסחים ס״ו ע״א · קדימות המסורה המקובלת' }, {
      en: 'Remarkably, although Hillel spent the entire day advancing all three logical derivations before the B’nei Beseira, they raised counter-arguments to each proof and did not accept his ruling until he declared: “Thus have I heard directly from my teachers Shemayah and Avtalyon.” The Gemara teaches an enduring pillar of Torah law: brilliant reasoning illuminates the halachah, yet unbroken received tradition (mesorah) from Sinai holds decisive authority.',
      he: 'אף שישב הלל ודרש לפניהם כל היום כולו בשלוש הראיות הללו, השיבו בני בתירה פירכות על כל אחת מהן ולא קיבלו ממנו עד שאמר להם: ״כך שמעתי מפי שמעיה ואבטליון״. הגמרא מלמדת יסוד נצחי בפסיקת ההלכה: הפלפול והסברה מאירים את הדרך, אך המסורה המקובלת איש מפי איש היא שמכריעה את הדין.',
    }),
    commentary(bavli, { en: 'Pesachim 66a · “If they are not prophets, they are children of prophets”', he: 'פסחים ס״ו ע״א · אם אין נביאים הם, בני נביאים הם' }, {
      en: 'When asked what a person should do if he forgot to bring his slaughtering knife to the Temple before Shabbos, Hillel replied that he had learned this halachah too, yet it had slipped his mind — adding, “Leave it to Israel; if they are not prophets, they are the children of prophets.” The next morning Israel brought their lambs with each knife tucked into the wool or wedged between the horns, and witnessing their living practice immediately reminded Hillel of the exact teaching of Shemayah and Avtalyon.',
      he: 'כששאלו אותו מה יעשה מי ששכח ולא הביא סכין מערב שבת, השיב הלל ששמע גם הלכה זו אך נשתכחה ממנו, והוסיף: ״הנח להם לישראל — אם אין נביאים הם, בני נביאים הם״. למחרת הביאו ישראל את פסחיהם כשהסכין תחובה בצמרו של הכבש או בין קרניו, ומראה מעשיהם החי הזכיר להלל מיד את ההלכה שלמד משמעיה ואבטליון.',
    }),
    commentary({ en: 'Tosefta · Talmud Yerushalmi', he: 'תוספתא · תלמוד ירושלמי' }, { en: 'Tosefta Pesachim 4:13–14 · Yerushalmi Pesachim 6:1 · The humility of B’nei Beseira', he: 'תוספתא פסחים ד׳, י״ג–י״ד · ירושלמי פסחים ו׳, א׳ · ענוותנותם של בני בתירה' }, {
      en: 'The moment Hillel cited his direct tradition from Shemayah and Avtalyon, the Elders of B’nei Beseira rose without a trace of pride, stepped down from the presidency, and seated Hillel in their place as Nasi of Israel. (Bavli Pesachim 66a places his appointment immediately after citing the mesorah, whereas Tosefta Pesachim 4:13–14 — followed by Scenes 3–4 — places it after the knife question.) Chazal immortalize their selfless nobility alongside Hillel’s greatness.',
      he: 'ברגע שהביא הלל את קבלתו משמעיה ואבטליון, עמדו זקני בני בתירה ללא שמץ של גאווה, ויתרו על הנשיאות והושיבו את הלל בראשם לנשיא ישראל. (בבבלי פסחים ס״ו ע״א מונח המינוי מיד לאחר שהביא את המסורה, ואילו בתוספתא פסחים ד׳, י״ג–י״ד — כסדר הסצנות ג׳–ד׳ — הוא מובא לאחר שאלת הסכין.) חז״ל הנציחו את גדלות נפשם לצד גדולתו של הלל.',
    }),
  ],
  kamtza_bar_kamtza: [
    commentary(bavli, { en: 'Gittin 55b–56a · Public humiliation and the hidden blemish', he: 'גיטין נ״ה ע״ב–נ״ו ע״א · הלבנת פנים והמום הנסתר' }, {
      en: 'The Gemara traces the destruction of Jerusalem to a banquet host who mistakenly invited his enemy Bar Kamtza instead of his friend Kamtza and expelled him in public humiliation while the Sages sat silently. Embittered, Bar Kamtza slandered Israel to Caesar and placed a subtle blemish on the emperor’s burnt-offering calf (olah — per Menachos 73b and Rambam, Ma’aseh HaKorbanos 3:2, a gentile’s offering is brought solely as an olah) — either on its upper lip or a fine film on the eye (dukin she’b’ayin) — invalidating it by Torah law.',
      he: 'הגמרא תולה את חורבן ירושלים בבעל סעודה שזימן בטעות את שונאו בר קמצא במקום אוהבו קמצא, וגירשו בבושת פנים לעיני החכמים שישבו ושתקו. מתוך מרירות הלשין בר קמצא על ישראל לפני הקיסר והטיל מום דק בעגל העולה ששלח הקיסר לקרבן (שכן קרבן גוי אינו בא אלא עולה, מנחות ע״ג ע״ב ורמב״ם מעשה הקרבנות ג׳, ב׳) — בניב שפתיים או בדוקין שבעין — מום הפוסל לפי דין תורה.',
    }),
    commentary(bavli, { en: 'Gittin 56a · The Sages’ agonizing halachic dilemma', he: 'גיטין נ״ו ע״א · התלבטות החכמים בין שלום מלכות לכבוד המזבח' }, {
      en: 'Standing in the Azarah beside Lishkas HaGazis, the Sages first considered offering Caesar’s calf for the sake of peace with the Roman government (mishum shalom malchus). Yet Rabbi Zechariah ben Avkulas objected that people would mistakenly conclude blemished animals are permitted upon the Altar; and when they weighed silencing Bar Kamtza so he could not report back to Caesar, he feared people would say one who blemishes a consecrated animal incurs capital punishment.',
      he: 'בעומדם בעזרה סמוך ללשכת הגזית ביקשו החכמים תחילה להקריב את עגל הקיסר משום שלום מלכות. אולם רבי זכריה בן אבקולס חשש שיאמרו הבריות שבעלי מומים קרבים על גבי המזבח; וכששקלו לעצור את בר קמצא כדי שלא ישוב וילשין לפני הקיסר, חשש שיאמרו שהמטיל מום בקודשים חייב מיתה.',
    }),
    commentary(bavli, { en: 'Gittin 56a · The sobering lesson of misplaced scrupulousness', he: 'גיטין נ״ו ע״א · ענוותנותו של רבי זכריה בן אבקולס' }, {
      en: 'Rabbi Yochanan sighed over the fateful hesitation: “Anvasanuso shel Rabbi Zechariah ben Avkulas hechrevah es beiseinu” — his overly cautious restraint destroyed our House, burned our Sanctuary, and exiled us from our land. The Gemara imparts a sobering lesson in leadership: when the survival of an entire nation hangs in the balance, misplaced hesitation in the name of scrupulousness can carry devastating consequences.',
      he: 'על היסוס גורלי זה נאנח רבי יוחנן ואמר: ״ענוותנותו של רבי זכריה בן אבקולס החריבה את ביתנו ושרפה את היכלנו והגליתנו מארצנו״. הגמרא מעמידה אזהרה נוקבת לדורות: כשגורל האומה כולה מונח על כף המאזניים, הימנעות מהכרעה נחושה מתוך זהירות מופרזת עלולה להמיט אסון כבד.',
    }),
    commentary(bavli, { en: 'Yoma 9b · From causeless hatred to causeless love', he: 'יומא ט׳ ע״ב · משנאת חינם לאהבת חינם' }, {
      en: 'Asking why the Second Beis HaMikdash was destroyed despite Israel’s devoted Torah study, mitzvos, and acts of charity, the Gemara answers plainly: because of sinas chinam — baseless hatred — teaching that causeless discord outweighs the gravest transgressions. The remedy mirrors the root cause: just as baseless division brought down the Second House, unconditional ahavas chinam (causeless love) and honoring every fellow Jew rebuild the Third Beis HaMikdash.',
      he: 'הגמרא שואלת מפני מה חרב בית שני, והלא היו עוסקים בתורה ובמצוות ובגמילות חסדים, ומשיבה בפשטות: מפני שהייתה בו שנאת חינם — ללמד ששנאת חינם שקולה כנגד העבירות החמורות ביותר. ותיקונה במידה כנגד מידה: כשם שפירוד לבבות החריב את הבית השני, כך אהבת חינם וכבוד הזולת בונים את בית המקדש השלישי.',
    }),
  ],
  dir_haeitzim_aron: [
    commentary(mishnah, { en: 'Middos 2:5 · Shekalim 6:2 · Inspecting wood in Lishkas Dir HaEitzim', he: 'מידות ב׳, ה׳ · שקלים ו׳, ב׳ · בדיקת העצים בלשכת דיר העצים' }, {
      en: 'In the northeast corner of Ezras Nashim stood Lishkas Dir HaEitzim, an unroofed forty-by-forty-amah chamber where Kohanim who had physical blemishes (ba’alei mumin) sat faithfully inspecting every log bound for the Altar fire. Any piece of wood found with a wormhole was set aside as unfit for the Altar, ensuring that only pure, flawless wood ascended the Mizbeach — while giving blemished Kohanim an honored, vital share in the daily Sanctuary service.',
      he: 'בקרן הצפונית מזרחית של עזרת נשים עמדה לשכת דיר העצים — לשכה פתוחה לשמים בת ארבעים על ארבעים אמה, שבה ישבו כהנים בעלי מומים ומתלעים את העצים המיועדים למערכת המזבח. כל עץ שנמצאה בו תולעת נפסל מעל גבי המזבח, וכך עלו למערכה רק עצים שלמים ונקיים, ובעלי המומים נטלו חלק נכבד ויומיומי בעבודת המקדש.',
    }),
    commentary(mishnah, { en: 'Shekalim 6:2 · The floor stone that differed from its neighbors', he: 'שקלים ו׳, ב׳ · אבן הרצפה המשונה מחברותיה' }, {
      en: 'Mishnah Shekalim records that one day a Kohen busy sorting wood in Lishkas Dir HaEitzim noticed a single paving stone in the chamber floor markedly different from all the flagstones beside it. Remembering the tradition of Beis Rabban Gamliel and Beis Rabbi Chananyah (Shekalim 6:1), he went to tell his fellow Kohen — and only after his soul departed before finishing his words did they know with certainty that the Aron HaBris lay hidden beneath that spot (Shekalim 6:2; Yoma 54a).',
      he: 'משנת שקלים מספרת שמעשה בכהן אחד שהיה מתעסק בבדיקת העצים בלשכת דיר העצים, והבחין באבן אחת ברצפת הלשכה שהיא משונה מחברותיה. בזוכרו את מסורת בית רבן גמליאל ובית רבי חנניה (שקלים ו׳, א׳) בא לספר לחברו — ורק לאחר שיצאה נשמתו ולא הספיק לגמור את דבריו ידעו בייחוד ששם הארון גנוז (שקלים ו׳, ב׳; יומא נ״ד ע״א).',
    }),
    commentary(bavli, { en: 'Yoma 53b–54a · Silence guarding the hidden Aron', he: 'יומא נ״ג ע״ב–נ״ד ע״א · דממת היראה השומרת על גניזת הארון' }, {
      en: 'As the Kohen turned to tell his fellow Kohen what he had discovered, he did not finish his sentence before his soul departed in quiet suddenness — and all who witnessed the awe-filled moment knew with certainty that the Aron HaBris truly lay concealed beneath that very spot. The Gemara preserves this event in solemn reverence, showing that Heaven guarded the secret of the Aron until the time appointed for its return.',
      he: 'כשפנה הכהן לספר לחברו על מה שראה, לא הספיק לגמור את דבריו עד שיצאה נשמתו בדממה — וידעו הכול בבירור וביראת כבוד ששם אכן גנוז ארון הברית. הגמרא מוסרת מעשה זה בחרדת קודש, ללמד שמן השמים שמרו על סוד מקום הארון עד שיגיע עת התגלותו.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Hilchos Beis HaBechirah 4:1 · Shlomo’s subterranean Matmoniyos', he: 'משנה תורה, הלכות בית הבחירה ד׳, א׳ · המטמוניות העמוקות שבנה שלמה' }, {
      en: 'Rambam codifies the unbroken tradition behind Dir HaEitzim: knowing through prophecy that the First Temple would one day be destroyed, King Shlomo constructed deep, winding subterranean vaults (matmoniyos) beneath the Sanctuary mount from the very outset. Years later, King Yoshiyahu commanded that the Aron HaBris be concealed in that prepared chamber together with Mateh Aharon (Aharon’s blossoming staff), Tzintzenes HaMan (the jar of Manna), and the flask of Shemen HaMishchah (anointing oil), keeping them safely within the Temple Mount until the redemption.',
      he: 'הרמב״ם פוסק את המסורת הברורה העומדת מאחורי מעשה דיר העצים: שלמה המלך, שידע ברוח הקודש שסוף הבית להיחרב, בנה מראש מטמוניות עמוקות ועקלקלות מתחת להר הבית כדי לגנוז בהן את הארון. דורות לאחר מכן ציווה יאשיהו המלך לגנוז שם את ארון הברית יחד עם מטה אהרן, צנצנת המן וצלוחית שמן המשחה — והם שמורים בקדושת הר הבית עד ביאת הגואל.',
    }),
  ],
  bava_ben_buta_semichah: [
    commentary(bavli, { en: 'Beitzah 20a · Chagigah 16b · Five generations of Zugos on semichah on Yom Tov', he: 'ביצה כ׳ ע״א · חגיגה ט״ז ע״ב · מחלוקת חמשת הזוגות על סמיכה ביום טוב' }, {
      en: 'The dispute over whether a pilgrim may bring an Olas Re’iyah and perform semichah (leaning both hands with full weight upon a festival offering) on Yom Tov was the earliest recorded halachic controversy in Israel, spanning all five generations of the Zugos from Yosei ben Yoezer and Yosei ben Yochanan through Shemayah and Avtalyon, and culminating between Shammai and Hillel. Beis Shammai forbade semichah on the festival as a rabbinic shevus resembling making use of a living animal, whereas Hillel maintained that laying hands is an integral part of bringing one’s festival offering before Hashem.',
      he: 'המחלוקת אם מותר להביא עולת ראייה ולסמוך ידיים בכל הכוח על קרבנות החג ביום טוב הייתה המחלוקת ההלכתית הראשונה שנשנתה בישראל, ונמשכה לאורך כל חמשת דורות הזוגות — מיוסי בן יועזר ויוסי בן יוחנן ועד שמעיה ואבטליון — והגיעה לשיאה בין שמאי להלל. בית שמאי אסרו לסמוך ביום טוב משום שבות של שימוש בבעלי חיים, ואילו הלל סבר שהסמיכה היא חלק בלתי נפרד מהבאת קרבן החג לפני ה׳.',
    }),
    commentary({ en: 'Talmud Bavli · Talmud Yerushalmi', he: 'תלמוד בבלי · תלמוד ירושלמי' }, { en: 'Beitzah 20a · Yerushalmi Beitzah 2:4, Chagigah 2:3 · 3,000 sheep and goats of Kedar', he: 'ביצה כ׳ ע״א · ירושלמי ביצה ב׳, ד׳ · חגיגה ב׳, ג׳ · שלושת אלפים צאן קדר' }, {
      en: 'Although Bava ben Buta was himself a senior disciple of Shammai, he knew with clear integrity that the halachah followed Beis Hillel. Seeing the courtyard dominated by Beis Shammai’s students who had intimidated Hillel that day, he quietly brought all the prime sheep and goats of Kedar in Jerusalem — three thousand in all according to the Talmud Yerushalmi — inspected them for blemishes, stationed them across Har HaBayis and the Azarah, and proclaimed: “Whoever wishes to perform semichah — come and lay hands!”',
      he: 'אף שבבא בן בוטא היה מתלמידיו הוותיקים של שמאי, ידע ביושר לבו שההלכה כבית הלל. כשראה שהעזרה נתמלאה בתלמידי בית שמאי שדחקו את רגלי הלל באותו יום, שלח בחכמה ובשקט והביא שלושת אלפים צאן קדר מובחרים, בדקם ממום, העמידם בהר הבית ובעזרה והכריז: ״כל מי שרוצה לסמוך — יבוא ויסמוך!״',
    }),
    commentary(bavli, { en: 'Beitzah 20a–b · Humility and love of truth resolve controversy', he: 'ביצה כ׳ ע״א–ע״ב · הכרעת ההלכה מתוך ענווה ואהבת האמת' }, {
      en: 'Without a single harsh word, insult, or heated confrontation, the pilgrims streamed forward to offer their festival sacrifices with semichah, and that very day Hillel’s ruling gained the upper hand and became established law for all generations — with not even a single voice raised in protest. Chazal preserve Bava ben Buta’s gentle initiative as an eternal model of how humility, practical wisdom, and loyalty to truth above faction resolve even generations-old disputes.',
      he: 'בלי מילה קשה אחת, בלי התנצחות ובלי מחלוקת, נהרו עולי הרגל להקריב את קרבנותיהם בסמיכה; ובאותו היום עצמו גברה ידו של הלל ונקבעה ההלכה כמותו לדורות, ולא היה אדם שערער בדבר כלום. חז״ל מנציחים את יוזמתו השקטה של בבא בן בוטא כמופת נצחי כיצד ענווה, תבונה מעשית ואהבת האמת מעל נאמנות סיעתית מכריעות אף מחלוקת בת דורות.',
    }),
    commentary(bavli, { en: 'Bava Basra 3b–4a · Bava ben Buta counsels Herod to rebuild the Sanctuary', he: 'בבא בתרא ג׳ ע״ב–ד׳ ע״א · עצת בבא בן בוטא להורדוס לבנות את בית המקדש' }, {
      en: 'In another famous account, the Gemara in Bava Basra recounts that this same righteous elder Bava ben Buta — blinded separately in the incident recorded in Bava Basra 4a and the sole survivor among the Sages spared by King Herod — gave the remorseful king a path of atonement: “You extinguished the light of the world (the Torah Sages); go now and occupy yourself with the light of the world — the Beis HaMikdash!” Following his counsel, Herod rebuilt the Sanctuary in shimmering courses of green-blue, white, and alabaster marble whose stepped stonework resembled rolling waves of the sea.',
      he: 'במעשה נודע אחר מספרת הגמרא בבבא בתרא שאותו זקן צדיק, בבא בן בוטא — שנעקר מאור עיניו במעשה נפרד הנזכר בבבא בתרא ד׳ ע״א, ונותר השריד היחיד מן החכמים שהותיר המלך הורדוס — הורה דרך תשובה למלך המתחרט: ״אתה כיבית אורו של עולם (חכמי התורה) — לך ועסוק באורו של עולם, הוא בית המקדש!״ בעצתו בנה הורדוס את הבית באבני שיש ירוק, כחול ולבן משולבות זו בזו, עד שמראן נדמה כגלי הים.',
    }),
  ],
  yochanan_bas_kol: [
    commentary(bavli, { en: 'Sotah 33a · The Aramaic Bas Kol inside Kodesh HaKodashim', he: 'סוטה ל״ג ע״א · בת הקול בארמית מתוך בית קודש הקודשים' }, {
      en: 'The Gemara relates that while Yochanan Kohen Gadol was serving inside the hush of Kodesh HaKodashim, he heard an unmistakable heavenly Bas Kol resound in Aramaic: “Nitzchu talyaya d’azlu l’agacha krava l’Antiochia” — “The young men who went out to wage war at Antioch have been victorious!” Even in the Second Temple era, Heaven shared timely tidings of Israel’s deliverance with the High Priest standing in the innermost sanctum.',
      he: 'הגמרא מספרת שבעוד יוחנן כהן גדול עומד בעבודתו בדממת בית קודש הקודשים, שמע בת קול ברורה מדברת בלשון ארמית: ״נצחו טלייא דאזלו לאגחא קרבא לאנטוכיא״ — ניצחו הנערים שיצאו לערוך מלחמה באנטוכיא! אף בימי הבית השני זיכו מן השמים את הכהן הגדול העומד לפני ולפנים בבשורת ישועתם של ישראל.',
    }),
    commentary({ en: 'Tosefta · Talmud Yerushalmi', he: 'תוספתא · תלמוד ירושלמי' }, { en: 'Tosefta Sotah 13:5 · Yerushalmi Sotah 9:13 · Recording the exact day and hour', he: 'תוספתא סוטה י״ג, ה׳ · ירושלמי סוטה ט׳, י״ג · כתיבת היום והשעה המדויקים' }, {
      en: 'Tosefta and Talmud Yerushalmi emphasize Yochanan Kohen Gadol’s disciplined precision: they carefully marked the exact day and hour he had heard the Bas Kol, recording it in writing as soon as the service concluded (and if on Yom Kippur, after the fast when writing is permitted). Weeks later, when couriers arrived in Jerusalem from the distant front, their accounts were compared against his written record and confirmed that the victory had taken place at that very hour.',
      he: 'התוספתא והתלמוד הירושלמי מדגישים את דיוקו וזהירותו של יוחנן כהן גדול: ציינו בדייקנות את היום המדויק ואת השעה שבה שמע את בת הקול, וכתבו זאת בכתב מיד כשמותר היה לכתוב. שבועות לאחר מכן, כשהגיעו השליחים לירושלים מן החזית הרחוקה, בדקו מול רישומו ומצאו שהניצחון אירע באותה שעה ממש.',
    }),
    commentary(bavli, { en: 'Sotah 33a · Yoma 9b · Why the Bas Kol spoke in Aramaic after prophecy ceased', he: 'סוטה ל״ג ע״א · יומא ט׳ ע״ב · בת הקול בלשון ארמית לאחר שפסקה נבואה' }, {
      en: 'Chazal note that once the final prophets Chaggai, Zechariah, and Malachi passed away, direct prophecy (Ruach HaKodesh of prophetic stature) departed from Israel, yet the nation still merited the Bas Kol — a resonant echo of Divine communication. In Sotah 33a the Sages discuss why this Bas Kol spoke in Aramaic rather than Lashon HaKodesh, illustrating how even in an age of dimmer revelation and everyday Aramaic speech, Heaven still conveyed clear assurance to Israel.',
      he: 'חז״ל מלמדים שמשמתו הנביאים האחרונים חגי, זכריה ומלאכי נסתלקה נבואה גלויה מישראל, ואף על פי כן עדיין היו משתמשים בבת קול — הד עדין של דיבור מן השמים. בסוטה ל״ג ע״א דנים חכמים מדוע יצאה בת קול זו בלשון ארמית ולא בלשון הקודש, ומלמדים שגם בתקופה של גילוי מועט ובלשון המדוברת של הדור לא ניתק הקשר המגן שבין שמים לישראל.',
    }),
    commentary({ en: 'Mishnah · Rambam', he: 'משנה · רמב״ם' }, { en: 'Mishnah Yoma 5:1 · Beis HaBechirah 4:1 · The Even HaShtiyah behind the double Parochos', he: 'משנה יומא ה׳, א׳ · הלכות בית הבחירה ד׳, א׳ · אבן השתייה מאחורי שתי הפרוכות' }, {
      en: 'Mishnah Yoma and Rambam describe the austere holiness of the Second Temple’s Kodesh HaKodashim: separated from the Heichal by the one-amah Amah Traksin flanked by opposite-folded double Parochos (the outer curtain folded open on the south, the inner on the north), the chamber held no Aron HaBris — only the exposed Even HaShtiyah rising three fingerbreadths above the sanctuary floor. Yet its supreme sanctity remained wholly undiminished, as proven by the Bas Kol heard within its walls.',
      he: 'משנת יומא והרמב״ם מתארים את קדושתו הנשגבה של קודש הקודשים בבית שני: מופרד מן ההיכל באמה טרקסין שמשני עבריה שתי פרוכות פרופות זו כנגד זו (החיצונית פתוחה מדרום והפנימית מצפון), לא עמד בו ארון הברית אלא אבן השתייה בלבד, גבוהה מן הארץ שלוש אצבעות. אף על פי כן נותרה קדושתו העליונה שלמה לחלוטין — וכעדות חיה לכך נשמעה בת הקול מתוכו.',
    }),
  ],
  rabbi_yishmael_lifnai: [
    commentary(bavli, { en: 'Berachos 7a · “Yishmael, My son, bless Me!”', he: 'ברכות ז׳ ע״א · ״ישמעאל בני, ברכני!״' }, {
      en: 'Rabbi Yishmael ben Elisha recounts that once, upon entering Lifnai VeLifnim to offer the Yom Kippur Ketores, he perceived a lofty prophetic vision of the Heavenly Throne and heard the tender invitation: “Yishmael, My son, bless Me!” From this extraordinary encounter the Gemara draws a practical ethical principle for everyday life: “Al tehi birkas hedyot kalah b’einecha” — never treat the heartfelt blessing of an ordinary person lightly.',
      he: 'רבי ישמעאל בן אלישע מספר שפעם אחת נכנס להקטיר קטורת לפני ולפנים ביום הכיפורים, זכה למראה נבואי נשגב של כיסא הכבוד ושמע קריאה מלאת חיבה: ״ישמעאל בני, ברכני!״ ממעמד מופלא זה מסיקה הגמרא כלל מוסרי לחיי היום־יום: ״אל תהי ברכת הדיוט קלה בעיניך״ — לעולם אל יזלזל אדם בברכתו הכנה של חברו.',
    }),
    commentary(bavli, { en: 'Berachos 7a · “May Your mercy overcome Your strictness”', he: 'ברכות ז׳ ע״א · ״יהי רצון שיכבשו רחמיך את כעסך״' }, {
      en: 'Answering with awe and boundless love for Israel, Rabbi Yishmael offered his timeless prayer: “Yehi ratzon milfanecha she’yichbeshu rachamecha es ka’asecha, v’yagolu rachamecha al midosecha, v’sisnaheg im banecha b’midas ha’rachamim, v’sikanes lahem lifnim mishuras ha’din” — “May it be Your will that Your compassion overcome Your anger, that Your mercy prevail over Your attributes of strict justice, and that You deal with Your children in mercy and step inside the letter of the law on their behalf.”',
      he: 'בחרדת קודש ובאהבת ישראל עמוקה השיב רבי ישמעאל בתפילתו הנצחית: ״יהי רצון מלפניך שיכבשו רחמיך את כעסך, ויגולו רחמיך על מידותיך, ותתנהג עם בניך במידת הרחמים, ותיכנס להם לפנים משורת הדין״ — בקשה שמידת החמלה והחסד של הקב״ה תגבר תמיד על מידת הדין הקשה ותחבוק את בניו לפנים משורת הדין.',
    }),
    commentary({ en: 'Rashi & Maharsha', he: 'רש״י ומהרש״א' }, { en: 'Berachos 7a · The prophetic metaphor of Heaven nodding in acceptance', he: 'ברכות ז׳ ע״א · משל נבואי לרצון ה׳ בתפילת הרחמים של ישראל' }, {
      en: 'Rabbi Yishmael said that Hashem nodded to him. Rashi explains the nod: “as though agreeing with my blessing and answering Amen.” Maharsha explains that Rabbi Yishmael’s blessing matched Hashem’s own prayer, mentioned earlier on the page, that His mercy prevail over His anger; although it was the prayer of one individual, it was accepted. The nod is a prophetic image only, since Hashem has no body or physical form (Rambam, Yesodei HaTorah 1:8–9).',
      he: 'רבי ישמעאל אמר שה׳ ניענע לו בראשו. רש״י מפרש: ״כמודה בברכתי ועונה אמן״. המהרש״א מבאר שברכתו של רבי ישמעאל תאמה את תפילתו של הקב״ה, הנזכרת קודם לכן באותו עמוד, שייכבשו רחמיו את כעסו; ואף שהיה יחיד הייתה תפילתו מקובלת. הניענוע הוא משל נבואי בלבד, שהרי אין לה׳ גוף ולא דמות הגוף (רמב״ם, יסודי התורה א׳, ח׳–ט׳).',
    }),
    commentary(bavli, { en: 'Yoma 53b · The Kohen Gadol’s brief prayer upon leaving the Devir', he: 'יומא נ״ג ע״ב · תפילתו הקצרה של הכהן הגדול בצאתו מקודש הקודשים' }, {
      en: 'The Gemara in Yoma details the brief, concentrated prayer (tefillah ketzarah) that every Kohen Gadol recited in the outer Heichal immediately after exiting Kodesh HaKodashim on Yom Kippur: praying for a year of timely rain, dew, and abundant sustenance, that royal leadership never depart from Yehudah, and that Israel never have to depend upon one another for livelihood. He kept the prayer deliberately brief so the waiting multitude in the Azarah would not grow anxious fearing for his safety inside.',
      he: 'הגמרא ביומא מפרטת את התפילה הקצרה שהיה כל כהן גדול מתפלל בהיכל החיצון מיד בצאתו מבית קודש הקודשים ביום הכיפורים: שתהא השנה גשומה וטלולה ומלאת פרנסה, שלא יעדי עביד שולטן מדבית יהודה, ושלא יהיו עמך ישראל צריכים לפרנסה זה מזה. והוא הקפיד שלא להאריך בתפילתו כדי שלא להבעית את קהל ישראל הממתין בחרדה בעזרה.',
    }),
  ],
  yochanan_ben_zakkai_doors: [
    commentary(bavli, { en: 'Yoma 39b · Forty years of solemn portents before the Churban', he: 'יומא ל״ט ע״ב · ארבעים שנות אותות האזהרה קודם החורבן' }, {
      en: 'The Gemara records four unmistakable signs throughout the final forty years before the Second Beis HaMikdash fell: the lot for Hashem ceased rising in the Kohen Gadol’s right hand, the crimson wool strip no longer turned white on Yom Kippur, the westernmost lamp of the Menorah failed to burn continuously, and the massive gold-overlaid cedar doors of the Heichal swung open all by themselves night after night.',
      he: 'הגמרא מתעדת ארבעה אותות מובהקים בארבעים השנים האחרונות קודם חורבן הבית השני: לא היה הגורל לה׳ עולה בימין הכהן הגדול, לא היה לשון של זהורית מלבין ביום הכיפורים, לא היה נר מערבי דולק בקביעות, ודלתות ההיכל הכבדות המצופות זהב היו נפתחות מאליהן לילה אחר לילה.',
    }),
    commentary(bavli, { en: 'Yoma 39b · “Open your doors, Lebanon” (Zechariah 11:1)', he: 'יומא ל״ט ע״ב · ״פתח לבנון דלתיך״ (זכריה י״א, א׳)' }, {
      en: 'Witnessing the towering doors swing open on their own, Rabban Yochanan ben Zakkai rebuked them with piercing prophetic clarity: “Heichal, Heichal, why do you alarm yourself? I know your end is to be destroyed, for Zechariah son of Iddo already prophesied concerning you: ‘Open your doors, Lebanon, that fire may consume your cedars’ (Zechariah 11:1).” Calling the Sanctuary “Lebanon” (from lavan — white, whitening Israel’s sins), he recognized that outer marble walls stand only as long as inner unity and righteousness endure.',
      he: 'למראה הדלתות האדירות הנפתחות מעצמן גער בהן רבן יוחנן בן זכאי בחדות נבואית: ״היכל, היכל, מפני מה אתה מבעית עצמך? יודע אני בך שסופך עתיד ליחרב, וכבר נתנבא עליך זכריה בן עדוא: פתח לבנון דלתיך ותאכל אש בארזיך״ (זכריה י״א, א׳). בקריאת המקדש ״לבנון״ (שמלבין עוונותיהם של ישראל) הכיר כי קירות השיש החיצוניים עומדים רק כל עוד נשמרים האחדות הפנימית ויושר הלב.',
    }),
    commentary(bavli, { en: 'Gittin 56a–b · “Give me Yavneh and its Sages!”', he: 'גיטין נ״ו ע״א–ע״ב · ״תן לי יבנה וחכמיה!״' }, {
      en: 'When besieged Jerusalem fell into civil strife and its storehouses were burned, Rabban Yochanan ben Zakkai arranged for his devoted disciples Rabbi Eliezer and Rabbi Yehoshua to carry him quietly past the city gates to meet the Roman commander Vespasian. Granted a single request, he did not ask for political power or wealth — he made the far-sighted plea that preserved the Jewish people across every exile: “Ten li Yavneh v’chachameha” — “Give me Yavneh and its Sages, the dynasty of Rabban Gamliel, and physicians to heal Rabbi Tzadok!”',
      he: 'כשנלכדה ירושלים במצור ובמחלוקת פנימית ואוצרותיה הועלו באש, תכנן רבן יוחנן בן זכאי עם תלמידיו הנאמנים רבי אליעזר ורבי יהושע שיוציאוהו בחשאי משערי העיר אל המצביא הרומי אספסיאנוס. כשניתנה לו משאלה אחת, לא ביקש שלטון ולא עושר, אלא השמיע את הבקשה מרחיקת הראות שהצילה את עם ישראל בכל הגלויות: ״תן לי יבנה וחכמיה, ושושילתא דרבן גמליאל, ואסוותא דמסיין ליה לרבי צדוק!״',
    }),
    commentary({ en: 'Avos deRabbi Nosson', he: 'אבות דרבי נתן' }, { en: 'Avos deRabbi Nosson 4:5 · Gemilus Chasadim — an atonement equal to the Sanctuary', he: 'אבות דרבי נתן ד׳, ה׳ · גמילות חסדים — כפרה השקולה לבית המקדש' }, {
      en: 'Walking past the smoking ruins of the Beis HaMikdash, Rabbi Yehoshua wept aloud: “Woe to us that the place where Israel’s iniquities were atoned lies destroyed!” Rabban Yochanan ben Zakkai comforted his disciple with enduring hope: “Do not grieve, my son — we still have another atonement equal to it, and what is it? Gemilus chasadim (acts of loving-kindness), as Scripture declares: ‘For I desire loving-kindness rather than sacrifice’ (Hoshea 6:6).” Thus Torah study at Yavneh and loving-kindness keep the Sanctuary’s soul alive until the Third Temple rises.',
      he: 'בעוברם ליד חורבות בית המקדש פרץ רבי יהושע בבכי: ״אוי לנו על זה שהוא חרב, מקום שמכפרים בו עוונותיהם של ישראל!״ ניחמו רבן יוחנן בן זכאי בתקווה נצחית: ״בני, אל ירע לך — יש לנו כפרה אחת שהיא כמותה, ואיזו זו? גמילות חסדים, שנאמר: כי חסד חפצתי ולא זבח״ (הושע ו׳, ו׳). כך שומרים תורת יבנה וגמילות החסדים על נשמת המקדש חיה עד שייבנה הבית השלישי.',
    }),
  ],
  rabbi_akiva_promise: [
    commentary({ en: 'Maharsha', he: 'מהרש״א' }, { en: 'Chiddushei Aggados, Makkos 24b · Yeshayahu 8:2', he: 'חידושי אגדות, מכות כ״ד ע״ב · ישעיהו ח׳, ב׳' }, {
      en: 'Maharsha answers why Zechariah’s promise is certain. Yeshayahu 8:2 joins Uriah and Zechariah as two paired witnesses. Once Uriah’s prophecy of ruin came true, Zechariah’s paired prophecy of rebuilding is confirmed. This is a proof about the future: the redemption will surely come. It leaves one question open. The other Sages also believed Zechariah’s prophecy would be fulfilled, yet they wept, while Rabbi Akiva laughed right then.',
      he: 'המהרש״א מבאר מדוע נבואת זכריה ודאית. ישעיהו ח׳, ב׳ קושר את אוריה וזכריה כשני עדים נאמנים. משנתקיימה נבואת אוריה על החורבן, הוכחה גם נבואת זכריה שנקשרה אליה, על הבנין והישיבה בירושלים. זו הוכחה על העתיד: הגאולה ודאי תבוא. נשארת שאלה אחת: גם שאר החכמים האמינו שנבואת זכריה תתקיים, ובכל זאת בכו, ואילו רבי עקיבא צחק באותה שעה.',
    }),
    commentary(rebbe, { en: 'Likkutei Sichos, Vol. 19, Shabbos Nachamu · Vol. 9, Va’eschanan III', he: 'לקוטי שיחות חלק י״ט, שבת נחמו · חלק ט׳, ואתחנן ג׳' }, {
      en: 'What the Rebbe adds to Maharsha: the Rebbe asks about the timing. If the fox were only a sign that comfort will come later, Rabbi Akiva could have hoped, and the Sages could have said “you encouraged us.” Instead he laughed while looking at the fox, and they said “Akiva, you have comforted us.” The Gemara says that Scripture made Zechariah’s prophecy depend on Uriah’s. Uriah’s prophecy is “Zion shall be plowed like a field” (Michah 3:12). Nobody plows a field to ruin the land. Plowing is the first active step of planting a far greater harvest. So the Churban is not only a sign or proof, as Maharsha explains, that later comfort will make up for the loss. It is itself part of the preparation of the infinitely greater, eternal Third Beis HaMikdash. That is why Rabbi Akiva laughed right then, when he saw the fox. It is also why the Sages said twice, “Akiva, you have comforted us! Akiva, you have comforted us!” This matches the double comfort of Shabbos Nachamu, “Nachamu, nachamu ami”: comfort not only for the future rebuilding, but for the ruin itself, which becomes comfort.',
      he: 'מה שהרבי מוסיף על המהרש״א: הרבי שואל על העיתוי. אילו השועל היה רק סימן שהנחמה תבוא בעתיד, רבי עקיבא היה יכול לקוות, והחכמים היו יכולים לומר ״עודדתנו״. אולם הוא צחק בשעה שהביט בשועל, והם אמרו ״עקיבא, נחמתנו״. הגמרא אומרת ״תלה הכתוב נבואתו של זכריה בנבואתו של אוריה״, ונבואת אוריה היא ״ציון שדה תחרש״ (מיכה ג׳, י״ב). אין חורשים שדה כדי להשחית את הארץ: חרישת השדה היא הצעד הראשון והפעיל בזריעת יבול גדול בהרבה. לכן החורבן אינו רק סימן או הוכחה, כדברי המהרש״א, שהנחמה שבעתיד תכסה על האבדה, אלא הוא עצמו חלק מן ההכנה לבית המקדש השלישי, הגדול לאין שיעור והנצחי. משום כך צחק רבי עקיבא דווקא באותה שעה שראה את השועל, ומשום כך אמרו החכמים פעמיים ״עקיבא, נחמתנו! עקיבא, נחמתנו!״, כנגד כפל הנחמה של שבת נחמו, ״נחמו נחמו עמי״: נחמה לא רק על הבנין שבעתיד, אלא על החורבן עצמו, שהופך לנחמה.',
    }),
    commentary({ en: 'Ben Yehoyada', he: 'בן יהוידע' }, { en: 'Makkos 24b · Akiva, you have comforted us', he: 'מכות כ״ד ע״ב · עקיבא נחמתנו' }, {
      en: 'Ben Yehoyada reads the desolation as atonement for the land itself after bloodshed, preparing it for the future revival he sees in Zechariah’s prophecy. That explanation also let the Sages take comfort in retrospect from the earlier encounter at Rome, giving meaning to their doubled reply.',
      he: 'בן יהוידע מפרש ששממת הארץ כיפרה על הארץ עצמה בעקבות שפיכות הדמים והכינה אותה לתחיית המתים שהוא מוצא בנבואת זכריה. הסבר זה ניחם את החכמים למפרע גם על המעשה הקודם ברומי, ומכאן כפל תשובתם.',
    }),
    commentary({ en: 'Sfas Emes', he: 'שפת אמת' }, { en: 'Devarim, 5657 · Yerushalayim remembered', he: 'דברים, תרנ״ז · זכרה ירושלים' }, {
      en: 'Reading Eichah, the Sfas Emes explains that the gifts Hashem gave Israel are engraved in their souls and survive exile even when their fullness is hidden. This teaching gives a way to reflect on Rabbi Akiva’s ability to discern a future for Jerusalem amid the ruins.',
      he: 'השפת אמת מפרש באיכה שמתנות ה׳ לישראל חקוקות בנפשותיהם ונשארות בגלות גם כשאינן מתגלות בשלמותן. דבריו מאירים את יכולתו של רבי עקיבא לראות עתיד לירושלים מתוך חורבותיה.',
    }),
  ],
  shechinah_return: [
    commentary(malbim, { en: 'Yechezkel 43:3', he: 'יחזקאל מ״ג, ג׳' }, {
      en: 'Malbim distinguishes three visions of the Divine chariot, associated with destruction, Divine accompaniment in exile, and the return to Zion. The last reveals the way Hashem will dwell in the Third Temple forever.',
      he: 'המלבי״ם מבחין בשלושה מראות של המרכבה הקשורים לחורבן, לליווי ישראל בגלות ולשיבה לציון. המראה האחרון מגלה את אופן השראת השכינה בבית השלישי לעולם.',
    }),
    commentary(metzudos, { en: 'Yechezkel 43:2, 43:4–5', he: 'יחזקאל מ״ג, ב׳, ד׳–ה׳' }, {
      en: 'Metzudas David explains that the prophet compares the sound of the Shechinah with rushing water to describe it in terms familiar to the ear. He identifies the entry in the vision as the eastern gate of Har HaBayis, from which the Divine glory proceeds into the Heichal.',
      he: 'מצודת דוד מסביר שהנביא מדמה את קול השכינה לקול מים כדי לתארו בלשון המוכרת לאוזן. הוא מזהה את פתח הכניסה בחזון עם שער המזרח של הר הבית, שממנו בא כבוד ה׳ אל ההיכל.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Beis HaBechirah 1:4', he: 'משנה תורה, הלכות בית הבחירה א׳, ד׳' }, {
      en: 'Rambam associates Yechezkel’s plan with the future Temple and notes that its details are not fully explained in the prophecy. The builders of the Second Temple followed Shlomo’s plan while incorporating features that were clear to them from Yechezkel.',
      he: 'הרמב״ם מייחס את תבנית יחזקאל למקדש העתיד ומציין שפרטיה אינם מפורשים לגמרי בנבואה. בוני הבית השני בנו כבניין שלמה ושילבו בו פרטים שנתבארו להם מתוך דברי יחזקאל.',
    }),
    commentary({ en: 'Aruch HaShulchan Ha’Asid · Classic commentators', he: 'ערוך השולחן העתיד · מפרשים' }, { en: 'Hilchos Beis HaBechirah, Siman 6–8, 14–15 · Yechezkel 44:1–3 · Middos 4:2 · Melachim 11:1', he: 'הלכות בית הבחירה, סימן ו׳–ח׳, י״ד–ט״ו · יחזקאל מ״ד, א׳–ג׳ · מידות ד׳, ב׳ · מלכים י״א, א׳' }, {
      en: 'Aruch HaShulchan Ha’Asid treats the tiers of Yechezkel’s altar together with the permanent Kedushah of the site. Yechezkel 44:1–3 speaks of an east-facing gate that stays shut because Hashem has entered through it. The Mishnah (Middos 4:2), Rambam, Rashi, and Metzudas David apply this to the southern wicket of the Heichal; Radak’s plain reading is the gate of the Heichal itself; Malbim reads it as the outer eastern gate. Radak, Metzudas David, and Malbim identify the Nasi who may sit there as Melech HaMashiach, while Rashi also records a reading that he is the Kohen Gadol. Rambam (Melachim 11:1) rules that Melech HaMashiach will build the Beis HaMikdash.',
      he: 'ערוך השולחן העתיד דן במדרגות המזבח שביחזקאל יחד עם קדושתו הקבועה של מקום המקדש. יחזקאל מ״ד, א׳–ג׳ מדבר בשער הפונה קדים שיהיה סגור כי ה׳ בא בו. המשנה (מידות ד׳, ב׳), הרמב״ם, רש״י ומצודת דוד מפרשים זאת על הפשפש הדרומי של ההיכל; הרד״ק מפרש לפי הפשט את שער ההיכל עצמו; המלבי״ם מפרש את השער המזרחי החיצון. הרד״ק, מצודת דוד והמלבי״ם מזהים את הנשיא היושב שם עם מלך המשיח, ורש״י מביא גם פירוש שהוא הכהן הגדול. הרמב״ם (מלכים י״א, א׳) פוסק שמלך המשיח יבנה את בית המקדש.',
    }),
  ],
  yechezkel_measuring_reed: [
    commentary(rashi, { en: 'Yechezkel 40:1, 3–5 · The measuring reed of six long amos', he: 'יחזקאל מ׳, א׳, ג׳–ה׳ · קנה המידה בן שש אמות טופחות (י״ד שנה אחר החורבן)' }, {
      en: 'This vision came in the twenty-fifth year of exile, fourteen years after the destruction of the First Temple. The guide holds a measuring reed of six amos. Rashi explains “an amah and a tefach” as an amah of five tefachim plus one more, which is the medium amah of six tefachim. The wall that measures one reed thick and one reed high is the outer wall around Har HaBayis, and Rashi notes that it was low, citing Mishnah Middos 2:4 about the eastern wall. (Academic dating of the vision: 573 BCE. This date is not from Rashi.)',
      he: 'חזון זה בא בשנת עשרים וחמש לגלות, ארבע עשרה שנה אחר חורבן בית ראשון. ביד המודד קנה מידה בן שש אמות. רש״י מפרש ״באמה וטפח״: אמה בת חמישה טפחים ועוד טפח, והיא אמה בינונית בת שישה טפחים. החומה שרוחבה קנה אחד וגובהה קנה אחד היא החומה החיצונה שסביב הר הבית, ורש״י מעיר שהייתה נמוכה, ומביא את משנת מידות ב׳, ד׳ על הכותל המזרחי. (התיארוך האקדמי של החזון: 573 לפנה״ס. תאריך זה אינו מדברי רש״י.)',
    }),
    commentary({ en: 'Radak & Metzudas David', he: 'רד״ק ומצודת דוד' }, { en: 'Yechezkel 40:6–16 · The 50×25 gatehouses, Ta’im, Eilim, and palm motifs', he: 'יחזקאל מ׳, ו׳–ט״ז · השערים בני חמישים על עשרים וחמש, התאים, האילים והתמרים' }, {
      en: 'Radak and Metzudas David follow the guide through the gatehouses, which measure fifty amos by twenty-five (40:13, 15). On each side of the passage were three chambers (ta’im), each one reed square, with walls of five amos between them. Radak explains that the windows were narrow on the inside and wide on the outside, and he suggests that the capitals of the pillars (eilim) may have been shaped like palm trees.',
      he: 'הרד״ק ומצודת דוד הולכים אחר המודד בבתי השער, שמידתם חמישים אמה על עשרים וחמש (מ׳, י״ג, ט״ו). מכל צד של המעבר היו שלושה תאים, כל תא קנה על קנה, וביניהם כתלים של חמש אמות. הרד״ק מפרש שהחלונות היו צרים מבפנים ורחבים מבחוץ, וכותב שאפשר שכותרות האילים היו עשויות בצורת דקלים.',
    }),
    commentary(rashi, { en: 'Yechezkel 43:10–11 · Learning the measurements for the time to come', he: 'יחזקאל מ״ג, י׳–י״א · לימוד המידות לעת קץ' }, {
      en: 'Hashem told Yechezkel to describe the House to the people, “and they will be ashamed of their sins.” Rashi explains what will bring them to this: seeing Hashem’s kindness, that He has not rejected them despite their sin. They should then learn the measurements from Yechezkel, so that they will know how to build the House at the time of the End.',
      he: 'ה׳ ציווה את יחזקאל להגיד לבית ישראל את הבית ״ויכלמו מעונותיהם״. רש״י מפרש מה יביאם לכך: שיראו את חסדי ה׳, שאינו מואס בהם בעוונם. אז ילמדו ענייני המידות מפי הנביא, שיידעו לעשותם לעת קץ.',
    }),
    commentary({ en: 'Midrash Tanchuma', he: 'מדרש תנחומא' }, { en: 'Parashas Tzav 14 · Studying the Temple’s design counts as building it', he: 'פרשת צו י״ד · העוסק בצורת הבית כאילו עוסק בבניינו' }, {
      en: 'When Yechezkel asked Hashem how Israel in exile could measure a Temple they could not yet build, Hashem replied: “Because My children are in exile, shall the building of My House cease? Tell them to study the design of the House in Torah, and in the merit of their learning I will account it before Me as though they were actively building it!” Thus every moment spent exploring Yechezkel’s blueprint becomes an act of building the Third Beis HaMikdash.',
      he: 'כששאל יחזקאל לפני הקב״ה כיצד ימדדו בני ישראל בגלות בית שאין בידם לבנותו עדיין, השיב לו הקב״ה: ״וכי מפני שבניי נתונים בגולה יהא בניין ביתי בטל? אמור להם שיעסקו בקריאת צורת הבית שבתורה, ובשכר שהם קוראים ולומדים בה מעלה אני עליהם כאילו הם עוסקים בבניינו!״ כך הופך כל לימוד בתבנית יחזקאל להשתתפות ממשית בבניין בית המקדש השלישי.',
    }),
  ],
  yechezkel_healing_river: [
    commentary(bavli, { en: 'Yoma 77b–78a · From a locust’s horn to an impassable river', he: 'יומא ע״ז ע״ב–ע״ח ע״א · מקרני חגבים ועד נחל שאין לעוברו' }, {
      en: 'The Gemara traces the miraculous expansion of the spring rising from the Kodesh HaKodashim: at the Devir threshold it begins as slender as a locust’s horn; by the Heichal doorway it widens to the thickness of a warp thread; by the Ulam it becomes like a woof thread; at the Azarah gate it pours like the mouth of a small flask; and flowing out beyond the East Gate it swells into a mighty river too deep to ford.',
      he: 'הגמרא מתארת את התעצמותו הניסית של המעיין היוצא מבית קודש הקודשים: בפתח הדביר הוא דק כקרני חגבים; בהגיעו לפתח ההיכל הוא כחוט השתי; באולם הוא כחוט הערב; בפתח העזרה הוא כפי פך קטן; וביציאתו אל מחוץ לשער המזרחי הוא מתגבר והולך עד שנעשה נחל אדיר שאי אפשר לעוברו.',
    }),
    commentary({ en: 'Rashi & Radak', he: 'רש״י ורד״ק' }, { en: 'Yechezkel 47:1–5 · Measured every thousand amos', he: 'יחזקאל מ״ז, א׳–ה׳ · מדידת המים בכל אלף אמה' }, {
      en: 'Rashi and Radak follow the guide as he measures four lengths of a thousand amos. The water reaches the ankles, then the knees, then the waist, and after the fourth thousand it is a river that can be crossed only by swimming. Rashi cites Yoma 77b, which learns from this that one should not enter a stream deeper than the waist, so that the water does not sweep him away.',
      he: 'רש״י והרד״ק הולכים אחר המודד ארבע פעמים אלף אמה. המים מגיעים עד הקרסוליים, עד הברכיים ועד המותניים, ואחר האלף הרביעי הם נחל שאי אפשר לעבור בו אלא בשחייה. רש״י מביא מיומא ע״ז ע״ב שמכאן שאסור להיכנס במים מן המותניים ולמעלה, שלא ישטפוהו המים.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Hilchos Avodas Kochavim 6:9 · Devarim 16:21 · No trees in the Azarah', he: 'משנה תורה, הלכות עבודת כוכבים ו׳, ט׳ · דברים ט״ז, כ״א · איסור נטיעת אילנות בעזרה ובהר הבית' }, {
      en: 'Rambam codifies the biblical prohibition “Lo tita lecha asherah kol etz eitzel mizbeach Hashem” (Devarim 16:21) in Hilchos Avodas Kochavim 6:9: no tree may be planted beside the Altar or anywhere in the Azarah, even for beauty. Keeping the healing orchards seen by Yechezkel (47:7, 12) completely outside the full Har HaBayis perimeter honors both the letter and spirit of this law.',
      he: 'הרמב״ם פוסק בהלכות עבודת כוכבים ו׳, ט׳ את מצוות הלא תעשה ״לא תיטע לך אשרה כל עץ אצל מזבח ה׳״ (דברים ט״ז, כ״א): אסור לנטוע שום אילן אצל המזבח או בכל העזרה, אפילו לנוי. על כן נטועים עצי הפרי והמרפא שראה יחזקאל (מ״ז, ז׳, י״ב) מחוץ לתחום הר הבית כולו, לאורך גדות הנחל שבעמק המזרחי.',
    }),
    commentary(rashi, { en: 'Yechezkel 47:8–12 · Healing the Dead Sea and monthly fruit', he: 'יחזקאל מ״ז, ח׳–י״ב · רפואת ים המלח ועצי הפרי לחודשים' }, {
      en: 'Rashi, citing the Tosefta of Sukkah, explains that the water flows to the Sea of Teveria, the Sea of Sedom (the Dead Sea), and the great ocean, and sweetens their salty water. Many kinds of fish will live there, while the marshes around the sea will remain salty. The trees on its banks will ripen new fruit every month. On “its leaf for healing” Rashi cites the Sages (Sanhedrin 100a), who say that the leaves will give speech to the mute and children to the barren.',
      he: 'רש״י, על פי התוספתא בסוכה, מפרש שהמים יוצאים לימה של טבריה, לימה של סדום ולים הגדול, לרפא את מימיהם המלוחים ולמתקם. דגים ממינים הרבה יהיו שם, והביצות שסביב הים יישארו מלוחות. האילנות שעל שפת הנחל יבשלו פירות מדי חודש בחודשו. על ״ועלהו לתרופה״ מביא רש״י מדברי חז״ל (סנהדרין ק׳ ע״א): להתיר פה אילמים ופה עקרות.',
    }),
  ],
  nasi_shabbos_gate_yechezkel: [
    commentary({ en: 'Tanach · Radak & Malbim', he: 'תנ״ך · רד״ק ומלבי״ם' }, { en: 'Yechezkel 46:1–2 · The inner eastern gate opened on Shabbos and Rosh Chodesh', he: 'יחזקאל מ״ו, א׳–ב׳ · השער המזרחי הפנימי נפתח בשבת ובראש חודש' }, {
      en: 'The verse says that the eastern gate of the inner court is shut on the six working days and opened on Shabbos and Rosh Chodesh. Radak explains that the people will come to the Beis HaMikdash on these days and not on weekdays, a new practice of the future. He distinguishes this gate from the gate of the Heichal, which he says is always shut (44:2). Malbim likewise contrasts the two gates, but for him the gate that is always shut is the eastern gate of the outer court.',
      he: 'הכתוב אומר ששער החצר הפנימית הפונה קדים יהיה סגור ששת ימי המעשה וייפתח בשבת ובראש חודש. הרד״ק מפרש שהעם יבואו לבית המקדש בימים אלו ולא בימות החול, וזה יהיה חידוש לעתיד. הוא מבחין בין שער זה לשער ההיכל, שלדבריו יהיה סגור לעולם (מ״ד, ב׳). גם המלבי״ם משווה בין שני השערים, אך לדעתו השער הסגור תמיד הוא שער המזרח של החצר החיצונה.',
    }),
    commentary({ en: 'Tanach · Rashi & Metzudas David', he: 'תנ״ך · רש״י ומצודת דוד' }, { en: 'Yechezkel 46:2–7 · Where the Nasi stands and what he brings', he: 'יחזקאל מ״ו, ב׳–ז׳ · מקום הנשיא וקורבנותיו' }, {
      en: 'Rashi and Metzudas David explain that the Nasi comes in through the porch of the eastern gate and stands beside the doorpost of the southern wicket of the Heichal while the Kohanim offer his Olah and Shelamim. Metzudas David explains that the eastern gate stays open until evening so that the people can bow opposite the Heichal. He takes the six lambs and the ram of Shabbos as special offerings of the Milu’im days, in addition to those the Torah commands. Rashi asks why six lambs are named here when the Torah requires two, and explains that “Shabbos” in this verse means Yom Tov.',
      he: 'רש״י ומצודת דוד מפרשים שהנשיא נכנס דרך אולם השער המזרחי ועומד סמוך למזוזת הפשפש הדרומי של ההיכל, בשעה שהכוהנים עושים את עולתו ואת שלמיו. מצודת דוד מבאר שהשער המזרחי נשאר פתוח עד הערב כדי שישתחוו עם הארץ מול ההיכל. את ששת הכבשים והאיל של יום השבת הוא מפרש כקורבנות מיוחדים לימי המילואים, מלבד הקורבנות שציוותה התורה. רש״י שואל מדוע נאמרו כאן שישה כבשים והתורה אמרה שניים, ומפרש ש״שבת״ זו היא יום טוב.',
    }),
    commentary({ en: 'Tanach · Radak & Metzudas David', he: 'תנ״ך · רד״ק ומצודת דוד' }, { en: 'Yechezkel 46:9 · North-to-South and South-to-North festival courtyard ordinance', he: 'יחזקאל מ״ו, ט׳ · סדר התנועה במועדים — הכניסה מצפון והיציאה מדרום ולהפך' }, {
      en: 'On the festivals, whoever enters by the northern gate leaves by the southern gate, and whoever enters by the southern gate leaves by the northern gate. Radak explains that on these days people do not come in by the eastern gate, so that they will walk through the whole Azarah; each one bows opposite the gate of the Heichal and leaves by the gate facing the one he entered. Metzudas David notes that on the festivals every man of Israel must appear in the Azarah (Shemos 23:17).',
      he: 'במועדים, הבא דרך שער צפון יוצא דרך שער נגב, והבא דרך שער נגב יוצא דרך שער צפון. הרד״ק מפרש שבמועדים אין נכנסים דרך שער המזרח, כדי ללכת בכל העזרה; כל אחד משתחווה כנגד שער ההיכל ויוצא בשער שכנגד השער שנכנס בו. מצודת דוד מעיר שבמועדים חובה על כל ישראל להיראות בעזרה (שמות כ״ג, י״ז).',
    }),
    commentary({ en: 'Talmud Bavli · Rambam', he: 'תלמוד בבלי · רמב״ם' }, { en: 'Menachos 45a · Beis HaBechirah 1:4 · Prophetic future law elucidated by Eliyahu', he: 'מנחות מ״ה ע״א · הלכות בית הבחירה א׳, ד׳ · פרשיות יחזקאל שאליהו הנביא עתיד לדרשן' }, {
      en: 'Examining the unique festival and Shabbos offerings in Yechezkel 45–46 alongside the laws of the Chumash, Menachos 45a praises Chananyah ben Chizkiyah for harmonizing Yechezkel’s prophecies and states that certain prophetic passages await full elucidation upon the arrival of Eliyahu HaNavi (“parashah zo Eliyahu asid l’dorshah”). Rambam (Beis HaBechirah 1:4) likewise teaches that Yechezkel’s chapters are prophetic blueprints for the Third Temple whose complete details will be revealed in the Messianic era.',
      he: 'בבוא הגמרא במנחות מ״ה ע״א לעיין בהבדלים שבין קורבנות השבת והמועדים ביחזקאל מ״ה–מ״ו לבין דיני החומש, היא משבחת את חנניה בן חזקיה שדרש והתאים את הכתובים, ומציינת שיש פרטים נבואיים ש״פרשה זו אליהו עתיד לדורשה״. בדומה לכך פוסק הרמב״ם (הלכות בית הבחירה א׳, ד׳) שבניין יחזקאל מיועד לעתיד לבוא, ושלמות פרטיו תתבאר במלואה בימות המשיח.',
    }),
  ],
  kibbutz_galuyos_birkas_kohanim: [
    commentary({ en: 'Tanach · Talmud Bavli · Mishnah', he: 'תנ״ך · תלמוד בבלי · משנה' }, { en: 'Bamidbar 6:22–27 · Sotah 38a–39b · Tamid 7:2 · Barefoot Birkas Kohanim on the Ulam steps', he: 'במדבר ו׳, כ״ב–כ״ז · סוטה ל״ח ע״א–ל״ט ע״ב · תמיד ז׳, ב׳ · ברכת כהנים יחפים על מעלות האולם' }, {
      en: 'Bamidbar 6:22–27, Sotah 38a–39b, and Mishnah Tamid 7:2 detail the awe-inspiring daily Birkas Kohanim in the Beis HaMikdash: ascending barefoot onto the steps of the Ulam (Duchan), the Kohanim raise their hands above their heads and deliver the three-fold Priestly Blessing as one continuous blessing using the Explicit Name (Shem HaMeforash). Rather than answering “Amen,” the vast congregation responds “Baruch Shem Kevod Malchuso L’Olam Va’ed” according to Rashi (Sotah 40b), or “Baruch Hashem Elokim Elokei Yisrael min haolam ve’ad haolam” according to Rambam (Tefillah 14:9), keeping eyes cast down in awe per Chagigah 16a.',
      he: 'במדבר ו׳, כ״ב–כ״ז, הגמרא בסוטה ל״ח ע״א–ל״ט ע״ב והמשנה בתמיד ז׳, ב׳ מתארות את מעמד ברכת כהנים היומי המרומם במקדש: הכהנים עולים יחפים על מעלות האולם, נושאים את ידיהם מעל ראשיהם ומברכים את שלוש הברכות כברכה אחת רצופה בשם המפורש. הקהל עונה בקול אחד וביראה: לפי רש״י (סוטה מ׳ ע״ב) ״ברוך שם כבוד מלכותו לעולם ועד״, ולפי הרמב״ם (תפילה י״ד, ט׳) ״ברוך ה׳ אלוקים אלוקי ישראל מן העולם ועד העולם״, ונמנע מלהסתכל בידי הכהנים ביראת כבוד (חגיגה ט״ז ע״א).',
    }),
    commentary({ en: 'Tanach · Yeshayahu', he: 'תנ״ך · ישעיהו' }, { en: 'Yeshayahu 2:2–3, 56:7 · Torah from Zion and a House of Prayer for all nations', he: 'ישעיהו ב׳, ב׳–ג׳; נ״ו, ז׳ · ״כי מציון תצא תורה״ ו״כי ביתי בית תפילה ייקרא לכל העמים״' }, {
      en: 'Yeshayahu 2:2–3 and 56:7 envision the rebuilt Third Beis HaMikdash established at the crest of the mountains as the radiant spiritual center of all humanity: “Ki miTzion tetzei Torah u’dvar Hashem miYerushalayim” (“For out of Zion shall go forth Torah, and the word of Hashem from Jerusalem”) and “Ki veisi beis tefillah yikarei l’chol ha’amim” (“For My House shall be called a House of Prayer for all peoples”). Nations beat swords into plowshares and ascend in peace to learn Hashem’s ways.',
      he: 'ישעיהו ב׳, ב׳–ג׳ ונ״ו, ז׳ חוזים את בית המקדש השלישי הבנוי בראש ההרים כמרכז הרוחני המאיר של האנושות כולה: ״כי מציון תצא תורה ודבר ה׳ מירושלים״ ו״כי ביתי בית תפילה ייקרא לכל העמים״. עמים רבים עולים בשלום להר בית ה׳ ללמוד מדרכיו, ומכתתים חרבותם לאתים וחניתותיהם למזמרות.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Hilchos Melachim 11:1, 12:1–5 · Kibbutz Galuyos and universal peace', he: 'משנה תורה, הלכות מלכים י״א, א׳; י״ב, א׳–ה׳ · קיבוץ גלויות ושלום עולמי בימות המשיח' }, {
      en: 'Rambam (Hilchos Melachim 11:1 and 12:1–5) codifies the culminating milestones of the redemption: rebuilding the Beis HaMikdash in its proper place and completing the Ingathering of the Exiles (Kibbutz Galuyos) from every corner of the earth. In that era there will be neither famine nor war, neither jealousy nor strife; goodness will flow abundantly, and the sole pursuit of the entire world will be to know Hashem — “for the earth shall be filled with the knowledge of Hashem as the waters cover the sea” (Yeshayahu 11:9).',
      he: 'הרמב״ם (הלכות מלכים י״א, א׳ וי״ב, א׳–ה׳) פוסק את פסגות הגאולה השלמה: בניין בית המקדש במקומו וקיבוץ נדחי ישראל מכל קצוות תבל. באותו הזמן לא יהיה שם לא רעב ולא מלחמה, לא קנאה ולא תחרות; הטובה תהיה מושפעת הרבה, ולא יהיה עסק כל העולם אלא לדעת את ה׳ בלבד — ״כי מלאה הארץ דעה את ה׳ כמים לים מכסים״ (ישעיהו י״א, ט׳).',
    }),
    commentary({ en: 'Mishnah · Rambam', he: 'משנה · רמב״ם' }, { en: 'Mishnah Berachos 9:5 · Beis HaBechirah 7:2 · Ascending Har HaBayis barefoot in awe', he: 'משנה ברכות ט׳, ה׳ · הלכות בית הבחירה ז׳, ב׳ · עלייה להר הבית בלא מנעלים ביראת מקדש' }, {
      en: 'Mishnah Berachos 9:5 and Rambam (Beis HaBechirah 7:2) teach the timeless etiquette of reverence upon Har HaBayis: one does not enter with a walking staff, shoes, money belt, or dust upon one’s feet, nor treat the Mount as a shortcut. Ascending barefoot in festive awe unites contemporary Klal Yisrael from every community and heritage with the unbroken holiness of the Beis HaMikdash across every generation.',
      he: 'משנה ברכות ט׳, ה׳ והרמב״ם (הלכות בית הבחירה ז׳, ב׳) קובעים את הלכות מורא מקדש הנצחיות בהר הבית: לא ייכנס אדם להר הבית במקלו, במנעלו, באפונדתו ובאבק שעל רגליו, ולא יעשנו קפנדריא. העלייה היחפה בחרדת קודש ובשמחת יום טוב מאחדת את כלל ישראל בני דורנו מכל העדות והקהילות עם קדושת המקדש הבלתי פוסקת לדורי דורות.',
    }),
  ],
  asarah_beteves: [
    commentary(rambam, { en: 'Mishneh Torah, Taaniyos 5:1–2', he: 'משנה תורה, הלכות תעניות ה׳, א׳–ב׳' }, {
      en: 'Rambam explains why Israel fasts on these days. The fast is meant to awaken the heart and open the way to teshuvah, by recalling our own deeds and the deeds of our ancestors that brought these troubles. He fixes the tenth of Teves as the day the king of Bavel began the siege of Jerusalem.',
      he: 'הרמב״ם מסביר מדוע ישראל מתענים בימים אלו: כדי לעורר את הלבבות ולפתוח דרכי התשובה, בזיכרון מעשינו ומעשי אבותינו שגרמו לצרות. והוא קובע את עשרה בטבת ליום שבו סמך מלך בבל אל ירושלים.',
    }),
    commentary(radak, { en: 'Yirmiyahu 7:2–4 · Stand in the gate of the House of Hashem', he: 'ירמיהו ז׳, ב׳–ד׳ · עמוד בשער בית ה׳' }, {
      en: 'Yirmiyahu warned the people not to rely on the words “the Heichal of Hashem” while they acted unjustly. Radak explains what they were telling themselves: that Hashem would not destroy His Heichal because of their sins, and that the city would not be destroyed. On the promise “I will let you dwell in this place” (7:3) he explains that if they mended their ways they would remain in their homes and not be exiled.',
      he: 'ירמיהו הזהיר את העם שלא לבטוח בדברי ״היכל ה׳״ בעודם עושים עוול. הרד״ק מבאר מה היו אומרים: לא יחריב ה׳ היכלו בעבור העוון, ולא תחרב העיר. על ההבטחה ״ואשכנה אתכם במקום הזה״ (ז׳, ג׳) הוא מפרש שאם ייטיבו דרכיהם יעמידם ה׳ בשכונתם ולא יגלו ממנה.',
    }),
    commentary({ en: 'Avudraham', he: 'אבודרהם' }, { en: 'Laws of the fasts', he: 'הלכות תעניות' }, {
      en: 'Yechezkel calls the tenth of Teves “this very day” (b’etzem hayom hazeh), the same words the Torah uses for Yom Kippur. From this Avudraham reasons that the fast would be kept even if it fell on Shabbos. In our fixed calendar it never does, though it can fall on a Friday.',
      he: 'יחזקאל קורא לעשרה בטבת ״עצם היום הזה״, כלשון התורה ביום הכיפורים. מכאן לומד האבודרהם שאילו חל בשבת היו מתענים בו. בלוח הקבוע שבידינו אינו חל בשבת, אך הוא יכול לחול ביום שישי.',
    }),
    commentary(
      { en: 'Archaeological Context · Broad Wall & Gichon', he: 'הקשר ארכאולוגי · החומה הרחבה והגיחון' },
      { en: 'Yeshayahu 22:10 · Divrei HaYamim II 32:5, 30 · Melachim II 20:20', he: 'ישעיהו כ״ב, י׳ · דברי הימים ב׳ ל״ב, ה׳, ל׳ · מלכים ב׳ כ׳, כ׳' },
      {
        en: 'Before the Babylonian siege, King Chizkiyahu fortified Jerusalem against Assyria, building the seven-meter-thick Broad Wall across the Western Hill to shield the Mishneh quarter and channeling the waters of Gichon inside the city. Excavations in the Jewish Quarter exposed a 65-meter stretch of that wall still standing to preserve those fortifications.',
        he: 'קודם המצור הבבלי חיזק חזקיהו המלך את ירושלים מפני אשור, בנה את החומה הרחבה בעובי שבעה מטרים בגבעה המערבית להגנת שכונת המשנה, והטה את מי הגיחון אל תוך העיר. בחפירות הרובע היהודי נחשף קטע של ששים וחמישה מטרים מחומה זו.',
      },
    ),
    commentary(rashi, { en: 'Rosh Hashanah 18b · When there is peace', he: 'ראש השנה י״ח ע״ב · בזמן שיש שלום' }, {
      en: 'The Gemara asks how one day can be called both a fast and a joy. When there is peace, it is a day of joy. Rashi explains peace here as a time when the nations do not hold power over Israel.',
      he: 'הגמרא שואלת כיצד נקרא יום אחד גם צום וגם שמחה, ומשיבה שבזמן שיש שלום הוא יום של שמחה. רש״י מפרש ששלום הוא זמן שאין יד האומות תקיפה על ישראל.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Taaniyos 5:19', he: 'משנה תורה, הלכות תעניות ה׳, י״ט' }, {
      en: 'All four fasts will be annulled in the days of Mashiach and transformed into festivals of joy and gladness. Rambam seals the laws of fasts with Zecharyah’s prophecy (8:19), ending with the charge: “and love truth and peace.”',
      he: 'כל ארבעת הצומות עתידים ליבטל לימות המשיח וליהפך לימים טובים וימי ששון ושמחה. הרמב״ם חותם את הלכות תעניות בנבואת זכריה (ח׳, י״ט), ומסיים בצו: ״והאמת והשלום אהבו״.',
    }),
  ],
  shivah_asar_betammuz: [
    commentary(rambam, { en: 'Mishneh Torah, Taaniyos 5:2', he: 'משנה תורה, הלכות תעניות ה׳, ב׳' }, {
      en: 'Rambam assigns the five sorrows of the day to different eras. He places the end of the Tamid in the First Temple and the breach of Jerusalem in the destruction of the Second.',
      he: 'הרמב״ם משייך את חמש הצרות של היום לתקופות שונות. את ביטול התמיד הוא מייחס לבית ראשון, ואת הבקעת ירושלים לחורבן הבית השני.',
    }),
    commentary(rashi, { en: 'Shemos 32:19 · He threw down the Luchos', he: 'שמות ל״ב, י״ט · וישלך מידיו' }, {
      en: 'Rashi gives Moshe’s reasoning. The Torah bars one who is estranged from it from a single mitzvah, the Korban Pesach. How then could the whole Torah be given while the people had turned away?',
      he: 'רש״י מביא את שיקול דעתו של משה: בפסח, שהוא אחת מן המצוות, אמרה תורה ״כל בן נכר לא יאכל בו״. כיצד אפוא תינתן כל התורה כולה בשעה שהעם סר מן הדרך?',
    }),
    commentary(tosafos, { en: 'Rosh Hashanah 18b · The ninth of Tammuz', he: 'ראש השנה י״ח ע״ב · זה תשעה בתמוז' }, {
      en: 'Tanach dates the first breach to the ninth of Tammuz, yet the fast is on the seventeenth. Tosafos bring the Yerushalmi, which holds that this breach too was on the seventeenth and that the people lost count of the days in their distress.',
      he: 'במקרא נאמר שהעיר הובקעה בתשעה בתמוז, והצום נקבע בשבעה עשר. התוספות מביאים את הירושלמי, שלפיו גם אז הובקעה העיר בשבעה עשר, ומרוב הצרות טעו בחשבון הימים.',
    }),
    commentary(mishnah, { en: 'Mishnah Taanis 4:6 · All five calamities of 17 Tammuz', he: 'משנה תענית ד׳, ו׳ · חמש הפורענויות בשבעה עשר בתמוז' }, {
      en: 'Alongside the three calamities depicted here (the shattered Luchos, the breached wall, and the ceased Tamid), Mishnah Taanis 4:6 records two more tragedies mourned on this day — Apostomos burning the Torah scroll and the profanation of the Heichal by an idol (respectfully left unpictured).',
      he: 'לצד שלוש הפורענויות המוצגות כאן (שבירת הלוחות, הבקעת העיר וביטול התמיד), מונה משנה תענית ד׳, ו׳ שתיים נוספות — שריפת התורה בידי אפוסטמוס והעמדת צלם בהיכל (שאינן מוצגות מתוך כבוד לקודש).',
    }),
  ],
  tishah_beav: [
    commentary(rambam, { en: 'Mishneh Torah, Beis HaBechirah 6:16', he: 'משנה תורה, הלכות בית הבחירה ו׳, ט״ז' }, {
      en: 'Rambam rules that the holiness of the Mikdash and Jerusalem comes from the Shechinah, and the Shechinah is never annulled. Even when they lie desolate, they remain holy.',
      he: 'הרמב״ם פוסק שקדושת המקדש וירושלים היא מפני השכינה, ושכינה אינה בטלה. אף על פי ששוממים הם, בקדושתם הם עומדים.',
    }),
    commentary(bavli, { en: 'Taanis 29a · Gittin 56b', he: 'תענית כ״ט ע״א · גיטין נ״ו ע״ב' }, {
      en: 'Most of the Heichal burned on the tenth of Av. Rabbi Yochanan said that had he lived then, he would have set the fast on the tenth. The Sages chose the ninth, because the beginning of the calamity weighs more. In Gittin 56b the Gemara tells that Titus cut the Paroches with a sword, and by a miracle blood came out.',
      he: 'רובו של ההיכל נשרף בעשירי באב. רבי יוחנן אמר שאילו היה באותו הדור, היה קובע את הצום בעשירי. חכמים קבעוהו בתשיעי, מפני שתחילת הפורענות חמורה יותר. בגיטין נ״ו ע״ב מסופר שטיטוס חתך את הפרוכת בסייף, ונעשה נס ויצא ממנה דם.',
    }),
    commentary({ en: 'Rabbi Yosef Karo', he: 'רבי יוסף קארו' }, { en: 'Shulchan Aruch, Orach Chaim 554:25', he: 'שולחן ערוך, אורח חיים תקנ״ד, כ״ה' }, {
      en: 'The Shulchan Aruch closes Siman 554, the core laws of this day’s fast, with the words of the Gemara: whoever mourns for Jerusalem merits to see her joy. Mourning for the House is itself bound to the hope of its rebuilding.',
      he: 'השולחן ערוך מביא בסיום סימן תקנ״ד, עיקר הלכות התענית, את דברי הגמרא: כל המתאבל על ירושלים זוכה ורואה בשמחתה. האבלות על הבית קשורה בעצמה בתקווה לבניינו.',
    }),
    commentary(
      { en: 'Archaeological Context', he: 'הקשר ארכאולוגי' },
      { en: 'Excavations below Robinson’s Arch', he: 'החפירות למרגלות קשת רובינסון' },
      {
        en: 'Excavators uncovered a paved street along the foot of the Western Wall, crushed under heaps of great ashlars that fell in the destruction of the year 70. Part of the heap has been left where it was found.',
        he: 'למרגלות הכותל המערבי נחשף רחוב מרוצף, שנמעך תחת ערמות אבני גזית גדולות שנפלו בחורבן הבית השני. חלק מן הערמה הושאר במקום שבו נמצא.',
      },
    ),
  ],
  tzom_gedalyah: [
    commentary(rambam, { en: 'Mishneh Torah, Taaniyos 5:2', he: 'משנה תורה, הלכות תעניות ה׳, ב׳' }, {
      en: 'Rambam says that when Gedalyah was killed, the remaining ember of Israel was put out, and this completed the exile. The fast recalls the loss of the whole remnant as well as the death of one man.',
      he: 'הרמב״ם כותב שבהריגת גדליה נכבתה גחלת ישראל הנשארת, והדבר סיבב להשלמת הגלות. הצום מזכיר את אובדן השארית כולה ולא רק את מותו של אדם אחד.',
    }),
    commentary(radak, { en: 'Yirmiyahu 41:1', he: 'ירמיהו מ״א, א׳' }, {
      en: 'Some commentators, such as Radak, write that Gedalyah was killed on the first of the month, which is Rosh Hashanah. Because that day is a festival, the fast was set for after Rosh Hashanah.',
      he: 'יש מפרשים, ובהם הרד״ק, הכותבים שגדליה נהרג באחד לחודש, שהוא ראש השנה. מפני שהיום הוא יום טוב, נקבע הצום למוצאי ראש השנה.',
    }),
    commentary(rambam, { en: 'Mishneh Torah, Taaniyos 5:19', he: 'משנה תורה, הלכות תעניות ה׳, י״ט' }, {
      en: 'All these fasts will be annulled in the days of Mashiach. More than that, they will become festivals and days of joy and gladness. Rambam brings Zecharyah’s promise as his proof, up to its closing words, “love truth and peace.”',
      he: 'כל הצומות האלו עתידים ליבטל לימות המשיח. ולא עוד, אלא שהם עתידים להיות ימים טובים וימי ששון ושמחה. הרמב״ם מביא כראיה את הבטחת זכריה, עד סיומה: ״והאמת והשלום אהבו״.',
    }),
    commentary(bavli, { en: 'Rosh Hashanah 18b · The death of the righteous', he: 'ראש השנה י״ח ע״ב · מיתתן של צדיקים' }, {
      en: 'The Gemara dates the fast to the third of Tishrei, the day Gedalyah ben Achikam was killed by Yishmael ben Nesanyah. It is counted with the fasts for the Beis HaMikdash to teach that the death of the righteous is as grave as the burning of the House of our G-d.',
      he: 'הגמרא קובעת את הצום בשלושה בתשרי, היום שבו נהרג גדליה בן אחיקם בידי ישמעאל בן נתניה. הוא נמנה עם הצומות על בית המקדש ללמדך ששקולה מיתתן של צדיקים כשריפת בית אלוקינו.',
    }),
  ],
};
