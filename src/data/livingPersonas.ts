/**
 * Bilingual Torah & Chazal Persona Catalog for Living Figures on Har HaBayis and in the Azarah.
 *
 * Lazy-loaded strictly on demand when a visitor clicks a person or enables overheard voices
 * (`0` bytes in the initial startup bundle).
 *
 * Every `sourceId` resolves to `SOURCE_ENTRIES` (`src/data/sources.ts`).
 * Every `he` field is 100% pure Hebrew (zero Latin letters `[A-Za-z]`).
 * Every representative halachic figure is explicitly marked `isArchetype: true`.
 */

export interface BilingualText {
  readonly en: string;
  readonly he: string;
}

export type PersonaInteractionKind = 'comfort' | 'greet' | 'inquire';

export interface PersonaInteraction {
  readonly kind: PersonaInteractionKind;
  readonly label: BilingualText;
  readonly reply: BilingualText;
}

export interface LivingPersona {
  readonly id: string;
  readonly sourceId: string;
  readonly isArchetype: boolean;
  readonly name: BilingualText;
  readonly role: BilingualText;
  readonly origin: BilingualText;
  readonly summary: BilingualText;
  readonly monologue: BilingualText;
  readonly ambientLine: BilingualText;
  readonly citation: BilingualText;
  readonly phaseLabels: Readonly<Record<string, BilingualText>>;
  readonly interaction: PersonaInteraction;
}

export interface LivingPersonSnapshot {
  readonly personKey: string;
  readonly personaId: string;
  readonly stationId: string;
  readonly phaseKey: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export interface LiveWorldCallout {
  readonly personKey: string;
  readonly personaId: string;
  readonly sourceId: string;
  readonly x: number;
  readonly y: number;
  readonly speaker: BilingualText;
  readonly text: BilingualText;
  readonly opacity: number;
  readonly isReply: boolean;
}

const PERSONAS: readonly LivingPersona[] = [
  // ── Har HaBayis Hakafah (Middos 2:2) ─────────────────────────────────────
  {
    id: 'hakafah_mourner',
    sourceId: 'har_hakafah_pilgrims',
    isArchetype: true,
    name: { en: 'Mourner on the Left Path', he: 'אבל המקיף לשמאל' },
    role: { en: 'Circuit Mourner (Avel)', he: 'אבל העולה לרגל' },
    origin: { en: 'From the towns of Yehudah', he: 'מעיירות יהודה' },
    summary: {
      en: 'A citizen in bereavement walks counterclockwise to the left so passing visitors notice and offer comfort.',
      he: 'אדם שאירעו אבל מקיף את הר הבית לשמאל, כדי שהעוברים ישאלו לשלומו וינחמוהו.',
    },
    monologue: {
      en: 'Every person entering Har HaBayis goes around to the right. I turn to the left so my brothers and sisters stop, ask what befell me, and bless me with comfort inside G-d’s House.',
      he: 'כל הנכנסים להר הבית מקיפים דרך ימין. אני פונה לשמאל כדי שאחי יעצרו, ישאלו מה אירע לי, ויברכוני בנחמה בתוך בית ה׳.',
    },
    ambientLine: {
      en: 'May He Who dwells in this House comfort you.',
      he: 'הַשּׁוֹכֵן בַּבַּיִת הַזֶּה יְנַחֶמְךָ.',
    },
    citation: { en: 'Mishnah Middos 2:2 · Beis HaBechirah 7:3', he: 'משנה מדות ב:ב · בית הבחירה ז:ג' },
    phaseLabels: {
      default: { en: 'Walking to the left to receive comfort', he: 'מקיף לשמאל לקבלת תנחומים' },
      comforted: { en: 'Receiving words of comfort', he: 'מקבל דברי תנחומים' },
    },
    interaction: {
      kind: 'comfort',
      label: { en: 'Offer Comfort', he: 'נחם את האבל' },
      reply: {
        en: 'Amen — thank you. May He Who dwells in this House comfort all of Israel.',
        he: 'אמן — תודה לך. השוכן בבית הזה ינחם את כל ישראל.',
      },
    },
  },
  {
    id: 'hakafah_menudeh',
    sourceId: 'har_hakafah_pilgrims',
    isArchetype: true,
    name: { en: 'One Seeking Reconciliation', he: 'מנודה המקיף לשמאל' },
    role: { en: 'Person Under a Ban (Menudeh)', he: 'מנודה' },
    origin: { en: 'Community of Israel', he: 'קהל ישראל' },
    summary: {
      en: 'Walks to the left on Har HaBayis so passersby pray that his heart opens to heed his colleagues and rejoin the community.',
      he: 'מקיף לשמאל בהר הבית כדי שהעוברים יברכוהו שישמע לדברי חבריו ויקרבוהו.',
    },
    monologue: {
      en: 'I walk against the flow so none forget me. Their blessing is gentle: that I heed the wisdom of my colleagues and return in peace.',
      he: 'אני מהלך כנגד הזרם כדי שלא ישכחוני. ברכתם רכה ומרוממת: שאשמע לדברי חברי ואשוב לשלום.',
    },
    ambientLine: {
      en: 'May He put it in your heart to heed your colleagues.',
      he: 'יִתֵּן בְּלִבְּךָ וְתִשְׁמַע לְדִבְרֵי חֲבֵרֶיךָ.',
    },
    citation: { en: 'Mishnah Middos 2:2 (R’ Yosi & Rambam)', he: 'משנה מדות ב:ב (רבי יוסי ורמב״ם)' },
    phaseLabels: {
      default: { en: 'Walking the inner left lane', he: 'מהלך במסלול השמאלי הפנימי' },
      comforted: { en: 'Listening humbly to blessing', he: 'מקבל ברכה בענווה' },
    },
    interaction: {
      kind: 'comfort',
      label: { en: 'Offer Blessing', he: 'ברך אותו' },
      reply: {
        en: 'May G-d grant me wisdom to hear my colleagues and restore our peace.',
        he: 'יהי רצון שה׳ יתן בלבי חכמה לשמוע לדברי חברי ולהשיב את השלום בינינו.',
      },
    },
  },
  {
    id: 'hakafah_pilgrim',
    sourceId: 'har_hakafah_pilgrims',
    isArchetype: true,
    name: { en: 'Yosef of the Galilee', he: 'יוסף איש הגליל' },
    role: { en: 'Circuit Pilgrim', he: 'עולה רגל' },
    origin: { en: 'Upper Galilee', he: 'הגליל העליון' },
    summary: {
      en: 'Barefoot in reverence upon Har HaBayis, walking counterclockwise to the right and pausing to comfort mourners.',
      he: 'יחף מרוב יראה בהר הבית, מקיף דרך ימין ועוצר לנחם אבלים.',
    },
    monologue: {
      en: 'We left our sandals outside the gate and entered to the right. Whenever we meet one walking to the left, we pause together so no Jew carries sorrow alone in this House.',
      he: 'השארנו את מנעלינו מחוץ לשער ונכנסנו דרך ימין. בכל עת שאנו פוגשים במי שהולך לשמאל, אנו עוצרים יחד כדי שאיש מישראל לא ישא צער לבדו בבית הזה.',
    },
    ambientLine: {
      en: 'Enter by the right, circle, and exit by the left.',
      he: 'נכנסים דרך ימין, מקיפים ויוצאים דרך שמאל.',
    },
    citation: { en: 'Mishnah Middos 2:2 · Berachos 9:5', he: 'משנה מדות ב:ב · ברכות ט:ה' },
    phaseLabels: {
      default: { en: 'Circumambulating to the right', he: 'מקיף דרך ימין' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Greet Pilgrim', he: 'ברך לשלום' },
      reply: {
        en: 'Shalom aleichem! May your pilgrimage be filled with joy and reverence.',
        he: 'שלום עליכם! תהא עלייתכם מלאה בשמחה וביראה.',
      },
    },
  },
  {
    id: 'hakafah_elder',
    sourceId: 'har_hakafah_pilgrims',
    isArchetype: true,
    name: { en: 'Elder Pilgrim', he: 'זקן עולה רגל' },
    role: { en: 'Family Elder', he: 'זקן המשפחה' },
    origin: { en: 'Jerusalem & Judea', he: 'ירושלים ויהודה' },
    summary: {
      en: 'Guides younger family members along the outer court circuit and teaches the reverence owed to the Mount.',
      he: 'מדריך את בני משפחתו בהקפת החצר החיצונה ומלמד את מורא המקדש.',
    },
    monologue: {
      en: 'I remember coming up as a boy, bare soles cool on the limestone. Now I walk slowly beside my grandchildren so they learn to greet every soul with honor.',
      he: 'זכורני שעליתי כנער, כפות רגלי היחפות צוננות על אבני הגזית. היום אני פוסע לאט לצד נכדי ללמדם לברך כל אדם בכבוד.',
    },
    ambientLine: {
      en: 'Walk gently here — every stone echoes with prayer.',
      he: 'התהלכו בנחת — כל אבן כאן ספוגה בתפילה.',
    },
    citation: { en: 'Rambam, Hilchos Beis HaBechirah 7:2–3', he: 'רמב״ם, הלכות בית הבחירה ז:ב–ג' },
    phaseLabels: {
      default: { en: 'Guiding family around the court', he: 'מדריך משפחתו בהקפת החצר' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Ask for Blessing', he: 'בקש ברכה' },
      reply: {
        en: 'May you merit to see the glory of this House with open eyes and a glad heart.',
        he: 'תזכו לראות בכבוד הבית הזה בעיניים פקוחות ובלב שמח.',
      },
    },
  },
  {
    id: 'hakafah_child',
    sourceId: 'har_hakafah_pilgrims',
    isArchetype: true,
    name: { en: 'Young Pilgrim Child', he: 'ילד עולה רגל' },
    role: { en: 'Child with Family', he: 'ילד בחיק המשפחה' },
    origin: { en: 'Visiting with parents', he: 'עולה עם הוריו' },
    summary: {
      en: 'Accompanies parents on the joyful circuit around Har HaBayis, learning the customs of the Temple Mount firsthand.',
      he: 'מלווה את הוריו בהקפה השמחה של הר הבית ולומד את מנהגי המקום מקרוב.',
    },
    monologue: {
      en: 'Father says we never wear shoes here and we always walk to the right. Look how tall the golden gates shine above the stone steps!',
      he: 'אבא אומר שלא נועלים כאן נעליים ותמיד הולכים ימינה. תראה כמה גבוהים השערים המוזהבים שמעל המדרגות!',
    },
    ambientLine: {
      en: 'Wait for me — I can see the Sanctuary roof!',
      he: 'חכו לי — אני רואה את גג ההיכל!',
    },
    citation: { en: 'Mishnah Middos 2:2 · Devarim 31:12', he: 'משנה מדות ב:ב · דברים לא:יב' },
    phaseLabels: {
      default: { en: 'Walking alongside parents', he: 'צועד לצד הוריו' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Smile & Greet', he: 'חייך וברך' },
      reply: {
        en: 'Shalom! Today we saw the silver trumpets gleam in the sun!',
        he: 'שלום! היום ראינו את חצוצרות הכסף נוצצות בשמש!',
      },
    },
  },

  // ── Great Sanhedrin of 71 (Sanhedrin 4:3–4; Middos 5:4) ───────────────────
  {
    id: 'sanhedrin_elder',
    sourceId: 'har_sanhedrin_71',
    isArchetype: true,
    name: { en: 'Dayan of the Great Sanhedrin', he: 'דיין בסנהדרין הגדולה' },
    role: { en: 'Elder Judge (71-Member Court)', he: 'זקן מן השבעים ואחד' },
    origin: { en: 'Lishkas HaGazis', he: 'לשכת הגזית' },
    summary: {
      en: 'Sits in a semicircle so every judge sees the faces of all colleagues as Torah law is decided for all Israel.',
      he: 'יושב כחצי גורן עגולה כדי שיראו כל הדיינים זה את זה בהכרעת הדין לכל ישראל.',
    },
    monologue: {
      en: 'We sit from the morning Tamid until the afternoon Tamid. Like half a round threshing floor, every face faces every other face — truth emerges only through shared listening.',
      he: 'אנו יושבים מתמיד של שחר עד תמיד של בין הערביים. כחצי גורן עגולה פני הכל אל הכל — האמת מתבררת מתוך הקשבה הדדית.',
    },
    ambientLine: {
      en: 'Hear every side carefully before issuing a ruling.',
      he: 'הוו מתונים בדין ושמעו כל צד בכובד ראש.',
    },
    citation: { en: 'Mishnah Sanhedrin 4:3–4 · Bavli Sanhedrin 88b', he: 'משנה סנהדרין ד:ג–ד · בבלי סנהדרין פח ע״ב' },
    phaseLabels: {
      default: { en: 'Deliberating in the semicircle', he: 'דן בסוגיה בחצי הגורן' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Hear Court Custom', he: 'שמע מסדר בית הדין' },
      reply: {
        en: 'Even priestly lineage is verified here. One found fit dons white linen and serves amid joyful thanksgiving.',
        he: 'אף ייחוס הכהנים נבדק כאן. מי שנמצא כשר לובש לבנים ומשמש בשמחה ובהודיה.',
      },
    },
  },
  {
    id: 'sanhedrin_scribe',
    sourceId: 'har_sanhedrin_71',
    isArchetype: true,
    name: { en: 'Court Scribe of Lishkas HaGazis', he: 'סופר הדיינים בלשכת הגזית' },
    role: { en: 'Recorder of Acquittal & Conviction', he: 'כותב דברי המזכים והמחייבים' },
    origin: { en: 'Lishkas HaGazis', he: 'לשכת הגזית' },
    summary: {
      en: 'Two scribes stand before the Sanhedrin recording every reasoning for acquittal and conviction.',
      he: 'שני סופרים עומדים לפני הסנהדרין וכותבים את טעמי המזכים ואת טעמי המחייבים.',
    },
    monologue: {
      en: 'Not a single nuance is lost. Every argument raised by a judge or a disciple in the three rows before us is inscribed carefully upon parchment.',
      he: 'אף דקות אחת אינה אובדת. כל סברא שמעלה דיין או תלמיד משלוש השורות שלפנינו נרשמת בזהירות על הקלף.',
    },
    ambientLine: {
      en: 'Every word of Torah judgment is recorded with care.',
      he: 'כל דברי הדין נרשמים בכתב מדויק.',
    },
    citation: { en: 'Mishnah Sanhedrin 4:3', he: 'משנה סנהדרין ד:ג' },
    phaseLabels: {
      default: { en: 'Recording judicial arguments', he: 'רושם את טעמי הדיינים' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Ask About Records', he: 'שאל על הרישום' },
      reply: {
        en: 'One scribe sits to the right for acquittal, one to the left for conviction — precision safeguards justice.',
        he: 'סופר אחד בימין למזכים ואחד בשמאל למחייבים — הדיוק שומר על הצדק.',
      },
    },
  },
  {
    id: 'arc_lineage_kohen',
    sourceId: 'har_sanhedrin_71',
    isArchetype: true,
    name: { en: 'Newly Confirmed Kohen', he: 'כהן שנמצא כשר בייחוסו' },
    role: { en: 'Priestly Lineage Exam (Middos 5:4)', he: 'מאושר לשרת בבית ה׳' },
    origin: { en: 'Exiting Lishkas HaGazis', he: 'יוצא מלשכת הגזית' },
    summary: {
      en: 'Dressed in pure white after the Great Sanhedrin confirmed no flaw in his lineage, walking out rejoicing with his brothers.',
      he: 'לבוש לבנים לאחר שהסנהדרין הגדולה מצאה אותו כשר בייחוסו, ויוצא שמח עם אחיו הכהנים.',
    },
    monologue: {
      en: 'Blessed is G-d that no flaw was found in the lineage of Aharon’s descendants! Today I don white linen and join my brothers in serving the House.',
      he: 'ברוך המקום שלא נמצא פסול בזרעו של אהרן הכהן! היום אני לובש לבנים ומצטרף אל אחי לעבוד בבית קודשו.',
    },
    ambientLine: {
      en: 'Blessed is G-d Who chose Aharon and his sons!',
      he: 'בָּרוּךְ הַמָּקוֹם שֶׁלֹּא נִמְצָא פְּסוּל בְּזַרְעוֹ שֶׁל אַהֲרֹן!',
    },
    citation: { en: 'Mishnah Middos 5:4', he: 'משנה מדות ה:ד' },
    phaseLabels: {
      exiting_gazis: { en: 'Emerging from Lishkas HaGazis in white', he: 'יוצא מלשכת הגזית בלבוש לבן' },
      rejoicing: { en: 'Celebrating with fellow Kohanim', he: 'שמח ומודה עם אחיו הכהנים' },
      entering_service: { en: 'Proceeding toward the Azarah service', he: 'צועד לעבודת העזרה' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Congratulate Kohen', he: 'ברך בשמחה' },
      reply: {
        en: 'May it be His will that we serve here in purity for all generations!',
        he: 'יהי רצון שנזכה לשרת כאן בטהרה לדורי דורות!',
      },
    },
  },
  {
    id: 'arc_lineage_friend',
    sourceId: 'har_sanhedrin_71',
    isArchetype: true,
    name: { en: 'Rejoicing Brother Kohen', he: 'כהן המלווה בשמחה' },
    role: { en: 'Priestly Fellowship', he: 'אחיו הכהן' },
    origin: { en: 'Azarah Service', he: 'שירות העזרה' },
    summary: {
      en: 'Accompanies the newly accepted Kohen with a celebratory greeting per Mishnah Middos 5:4.',
      he: 'מלווה את הכהן הכשר בשמחה ובהודיה כדברי משנה מדות ה:ד.',
    },
    monologue: {
      en: 'Whenever a Kohen passes inspection cleanly, we make a festive day of thanksgiving together.',
      he: 'בכל עת שכהן יוצא כשר מבדיקת הייחוס, עושים אנו יום טוב והודיה יחד.',
    },
    ambientLine: {
      en: 'A festive day — come serve with us!',
      he: 'יום טוב הוא לנו — בוא לשרת עמנו!',
    },
    citation: { en: 'Mishnah Middos 5:4', he: 'משנה מדות ה:ד' },
    phaseLabels: {
      exiting_gazis: { en: 'Welcoming his brother Kohen', he: 'מקבל את אחיו בשמחה' },
      rejoicing: { en: 'Praising G-d together', he: 'משבח ומודה לה׳ יחד' },
      entering_service: { en: 'Walking toward the Azarah', he: 'פוסע אל העזרה' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Share Joy', he: 'השתתף בשמחה' },
      reply: {
        en: 'Blessed is He Who chose Aharon and his sons to serve in this holy House!',
        he: 'ברוך שבחר באהרן ובבניו לעמוד ולשרת בבית קודשו!',
      },
    },
  },

  // ── Courts of 23 & Ascending Halachic Question (Sanhedrin 11:2) ───────────
  {
    id: 'court_judge_23',
    sourceId: 'har_courts_23',
    isArchetype: true,
    name: { en: 'Gate Court Judge', he: 'דיין בית דין של עשרים ושלושה' },
    role: { en: 'Small Sanhedrin (23 Judges)', he: 'סנהדרין קטנה' },
    origin: { en: 'Gate of Har HaBayis & Azarah', he: 'פתח הר הבית ופתח העזרה' },
    summary: {
      en: 'Hears halachic inquiries brought from towns across Israel and elevates unresolved matters upward.',
      he: 'שומע שאלות הלכה מכל ערי ישראל ומעלה ספקות אל בית הדין שמעליו.',
    },
    monologue: {
      en: 'Three courts sit in Jerusalem: at the Mount gate, at the Azarah gate, and the Great Court in Lishkas HaGazis. Clear rulings go home; hard questions ascend.',
      he: 'שלושה בתי דינין יושבים בירושלים: בפתח הר הבית, בפתח העזרה, ובלשכת הגזית. הלכה ברורה שבה לעירה, ושאלה חמורה עולה למעלה.',
    },
    ambientLine: {
      en: 'Bring your question clearly before the bench.',
      he: 'הצג את שאלתך בבירור לפני בית הדין.',
    },
    citation: { en: 'Mishnah Sanhedrin 11:2 · Hilchos Mamrim 1:4', he: 'משנה סנהדרין יא:ב · הלכות ממרים א:ד' },
    phaseLabels: {
      default: { en: 'Hearing a halachic inquiry', he: 'שומע שאלה הלכתית' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Ask Court Ladder', he: 'שאל על מדרג הבתים' },
      reply: {
        en: 'If we know the tradition, we answer. If not, we walk upward to the Azarah gate and then to the seventy-one.',
        he: 'אם יש בידנו מסורת אנו משיבים; ואם לאו — עולים אל פתח העזרה ואחר כך אל השבעים ואחד.',
      },
    },
  },
  {
    id: 'court_petitioner',
    sourceId: 'har_courts_23',
    isArchetype: true,
    name: { en: 'Town Scholar Seeking a Ruling', he: 'חכם שבא לשאול הלכה' },
    role: { en: 'Local Court Envoy', he: 'שליח בית דין מקומי' },
    origin: { en: 'Regional court in Israel', he: 'ערי ישראל' },
    summary: {
      en: 'Travelled to Jerusalem to resolve a complex legal dispute through the three-tier Temple court system.',
      he: 'עלה לירושלים לברר שאלת הלכה בסדר שלושת בתי הדין שבמקדש.',
    },
    monologue: {
      en: 'Our town elders could not settle a question of law, so we came up to the gates of Har HaBayis to hear the living tradition.',
      he: 'זקני עירנו לא הכריעו בשאלה זו, ועל כן עלינו אל שערי הר הבית לשמוע את המסורת החיה.',
    },
    ambientLine: {
      en: 'We carry a difficult question from our town court.',
      he: 'אנו מביאים שאלה קשה מבית דין שבעירנו.',
    },
    citation: { en: 'Mishnah Sanhedrin 11:2', he: 'משנה סנהדרין יא:ב' },
    phaseLabels: {
      default: { en: 'Waiting to present a case', he: 'ממתין להציג שאלתו' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Wish Clarity', he: 'אחל בהצלחה' },
      reply: {
        en: 'Thank you — from Zion shall go forth Torah, united for every town.',
        he: 'תודה לך — כי מציון תצא תורה מאוחדת לכל עיר בישראל.',
      },
    },
  },
  {
    id: 'arc_ascending_judge',
    sourceId: 'har_courts_23',
    isArchetype: true,
    name: { en: 'Ascending Halachic Envoy', he: 'דיין העולה בבירור ההלכה' },
    role: { en: 'Sanhedrin 11:2 Journey', he: 'מסע הכרעת הדין' },
    origin: { en: 'Gate Court → Azarah Court → Gazis', he: 'משער הר הבית אל לשכת הגזית' },
    summary: {
      en: 'Follow him as he carries an unresolved halachic question from the outer gate court up to the Great Sanhedrin of 71.',
      he: 'עקבו אחריו כשהוא נושא שאלה הלכתית מבית הדין שבשער אל הסנהדרין הגדולה של שבעים ואחד.',
    },
    monologue: {
      en: 'Follow my path! I present the question at the outer gate, bring it to the Azarah gate court, and if unresolved, ascend to Lishkas HaGazis for a final ruling.',
      he: 'עקבו אחר דרכי! אני מציג את השאלה בפתח הר הבית, מעלה אותה לפתח העזרה, ואם לא הוכרעה — פונה ללשכת הגזית.',
    },
    ambientLine: {
      en: 'This question ascends to the next court!',
      he: 'השאלה הזאת עולה אל בית הדין שלמעלה!',
    },
    citation: { en: 'Mishnah Sanhedrin 11:2 · Rambam, Mamrim 1:4', he: 'משנה סנהדרין יא:ב · ממרים א:ד' },
    phaseLabels: {
      court_gate: { en: 'At the Har HaBayis Gate Court (23)', he: 'בבית הדין שעל פתח הר הבית' },
      walking_azarah: { en: 'Walking inward toward the Azarah court', he: 'צועד אל בית הדין שבפתח העזרה' },
      court_azarah: { en: 'Presenting at the Azarah Gate Court (23)', he: 'מציג את השאלה בפתח העזרה' },
      walking_gazis: { en: 'Ascending toward Lishkas HaGazis', he: 'פונה לעלות אל לשכת הגזית' },
      presenting_sanhedrin: { en: 'Appealing before the Great Sanhedrin (71)', he: 'מציג לפני הסנהדרין הגדולה' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Ask Current Stage', he: 'שאל היכן אוחז הבירור' },
      reply: {
        en: 'Stay with me along the corridor — each court tests tradition before sending us closer to the seventy-one.',
        he: 'לוו אותי בדרך — כל בית דין בודק את הקבלה קודם שמפנה אותנו הלאה אל השבעים ואחד.',
      },
    },
  },

  // ── Thirteen Shofaros & Chosamos (Shekalim 5:3–4, 6:5) ────────────────────
  {
    id: 'chosamos_treasurer',
    sourceId: 'har_thirteen_shofaros',
    isArchetype: true,
    name: { en: 'Appointed Seal Treasurer', he: 'הממונה על החותמות' },
    role: { en: 'Chosamos & Nesachim Office', he: 'לשכת החותמות והנסכים' },
    origin: { en: 'Inner Court Treasury', he: 'מערך הגזברות' },
    summary: {
      en: 'Issues four inscribed seals — calf, ram, kid, and sinner — so pilgrims redeem exact flour, oil, and wine libations.',
      he: 'מוסר ארבע חותמות — עגל, זכר, גדי וחוטא — לקבלת סולת, שמן ויין לנסכים.',
    },
    monologue: {
      en: 'Pay the exact price of your libation and take your inscribed token straight to the libation keeper. No coin is wasted and every measure matches the Torah.',
      he: 'שלם כפי הנסכים שלך וקח חותם חקוק אל הממונה על הנסכים. כל מידה מדויקת על פי התורה.',
    },
    ambientLine: {
      en: 'Egel, Zachar, Gedi, or Chotei — choose your seal.',
      he: 'עֵגֶל, זָכָר, גְּדִי אוֹ חוֹטֵא — קַח אֶת הַחוֹתָם.',
    },
    citation: { en: 'Mishnah Shekalim 5:3–4 · 6:5', he: 'משנה שקלים ה:ג–ד · ו:ה' },
    phaseLabels: {
      default: { en: 'Issuing libation tokens (Chosamos)', he: 'מוסר חותמות לנסכים' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Ask About the 13 Chests', he: 'שאל על השופרות' },
      reply: {
        en: 'Six chests receive freewill donations, and seven hold fixed dues: new shekalim, old shekalim, birds, wood, frankincense, and gold for the Kapores.',
        he: 'שישה שופרות לנדבה ושבעה לחובות קבועות: תקלין חדתין, עתיקין, קינים, עצים, לבונה וזהב לכפורת.',
      },
    },
  },
  {
    id: 'shofar_donor',
    sourceId: 'har_thirteen_shofaros',
    isArchetype: true,
    name: { en: 'Half-Shekel Pilgrim', he: 'מביא מחצית השקל' },
    role: { en: 'Contributor at the 13 Shofaros', he: 'תורם לשופרות המקדש' },
    origin: { en: 'Pilgrim household', he: 'משפחת עולי רגל' },
    summary: {
      en: 'Drops a pure silver coin down the narrow-necked bronze trumpet chest so rich and poor give equally.',
      he: 'משליך מטבע כסף אל השופר הצר מלמעלה ורחב מלמטה לשוויון בין עשיר לעני.',
    },
    monologue: {
      en: 'The chest narrows at the top so no hand can slip inside. My half-shekel joins every other Jew’s share in the communal Tamid.',
      he: 'השופר צר מלמעלה כדי שלא תיכנס בו יד. מחצית השקל שלי משתתפת עם כל ישראל בתמיד של ציבור.',
    },
    ambientLine: {
      en: 'One equal half-shekel for the communal offering.',
      he: 'מחצית השקל אחת בשווה לכל ישראל.',
    },
    citation: { en: 'Mishnah Shekalim 6:5 · Shemos 30:13', he: 'משנה שקלים ו:ה · שמות ל:יג' },
    phaseLabels: {
      default: { en: 'Placing a coin into the Shofar chest', he: 'משליך מטבע אל השופר' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Greet Contributor', he: 'ברך לשלום' },
      reply: {
        en: 'May our shared gift keep the daily Tamid burning brightly.',
        he: 'יהי רצון שחלקנו המשותף יקיים את התמיד תמיד.',
      },
    },
  },
  {
    id: 'arc_pilgrim_errand',
    sourceId: 'har_thirteen_shofaros',
    isArchetype: true,
    name: { en: 'Pilgrim Completing His Errand', he: 'עולה רגל בדרכו אל העזרה' },
    role: { en: 'Shofaros → Azarah → Torah Circle', he: 'שופרות · קרבן · לימוד תורה' },
    origin: { en: 'Outer Court Journey', he: 'מסע החצר החיצונה' },
    summary: {
      en: 'Donates at the 13 Shofaros, carries his offering basket to the Azarah gate, and then sits to study Torah.',
      he: 'נותן בשופרות, מביא את סלו אל שער העזרה, ואחר כך מתיישב ללמוד תורה בסטווים.',
    },
    monologue: {
      en: 'First I give my offering dues at the Shofaros, then I carry my basket to the Kohanim at the Azarah steps, and finally I rest in the portico to learn Torah.',
      he: 'תחילה אני נותן בשופרות, אחר כך נושא את סלי אל הכהנים במעלות העזרה, ולבסוף מתיישב בצל הסטווים ללמוד תורה.',
    },
    ambientLine: {
      en: 'From the Shofaros to the Azarah, then to Torah study.',
      he: 'מן השופרות אל העזרה, ומשם אל שיעור התורה.',
    },
    citation: { en: 'Shekalim 6:5 · Kinnim 1:1 · Pesachim 26a', he: 'שקלים ו:ה · קינים א:א · פסחים כו ע״א' },
    phaseLabels: {
      at_shofaros: { en: 'Giving dues at the 13 Shofaros', he: 'נותן תרומתו בשלושה עשר השופרות' },
      carrying_offering: { en: 'Carrying offering basket to the Azarah', he: 'נושא סל קרבן אל פתח העזרה' },
      at_azarah_steps: { en: 'Pausing before the Azarah gate', he: 'עומד ביראה לפני שער העזרה' },
      studying_portico: { en: 'Resting to listen in a Torah circle', he: 'מקשיב לשיעור תורה בסטווים' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Walk Along', he: 'ברך לדרכו' },
      reply: {
        en: 'Come follow along — every step in the courts prepares the heart.',
        he: 'בוא עמי — כל פסיעה בחצרות מכינה את הלב.',
      },
    },
  },

  // ── Wood Chamber (Middos 2:5; Tamid 2:3) ──────────────────────────────────
  {
    id: 'wood_inspector_kohen',
    sourceId: 'har_wood_chamber',
    isArchetype: true,
    name: { en: 'Wood-Inspector Kohen', he: 'כהן מתלע עצים' },
    role: { en: 'Lishkas HaEitzim (Middos 2:5)', he: 'לשכת העצים' },
    origin: { en: 'Priestly watch (Ba’al Mum)', he: 'משמרת כהונה' },
    summary: {
      en: 'Peels bark and examines every fig, nut, and oil-tree log so zero worm-touched wood ascends the altar.',
      he: 'מקלף ובודק כל ענף תאנה, אגוז ועץ שמן כדי שעץ מתולע לא יעלה על המזבח.',
    },
    monologue: {
      en: 'Though I cannot serve directly on the altar, inspecting every branch of fig, nut, and oil-tree is vital service. No olive or vine wood goes on the pyre.',
      he: 'אף שאיני עובד על המזבח עצמו, בדיקת כל גזרי התאנה, האגוז ועץ השמן היא עבודה יקרה. עץ זית וגפן אין מביאים למערכה.',
    },
    ambientLine: {
      en: 'Check every knot — even one worm disqualifies a log.',
      he: 'בדקו כל ענף — כל עץ שנמצאה בו תולעת פסול למזבח.',
    },
    citation: { en: 'Mishnah Middos 2:5 · Tamid 2:3', he: 'משנה מדות ב:ה · תמיד ב:ג' },
    phaseLabels: {
      default: { en: 'Inspecting fig, nut & oil-tree logs', he: 'בודק גזרי תאנה, אגוז ועץ שמן' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Ask About Altar Wood', he: 'שאל על עצי המערכה' },
      reply: {
        en: 'Pure sound wood keeps a clean bright flame for the daily Tamid and burns evenly with little smoke.',
        he: 'עץ שלם ונקי שומר על אש בהירה ונקייה לתמיד שבכל יום ומבעיר בנחת.',
      },
    },
  },

  // ── Nazirite Chamber (Middos 2:5; Bamidbar 6:18) ──────────────────────────
  {
    id: 'nazir_completing',
    sourceId: 'har_nazir_chamber',
    isArchetype: true,
    name: { en: 'Nazir Completing His Vow', he: 'נזיר המשלים נזירותו' },
    role: { en: 'Lishkas HaNezirim', he: 'לשכת הנזירים' },
    origin: { en: 'Concluding period of Nazirus', he: 'סיום ימי נזירות' },
    summary: {
      en: 'Cooks his Shelamim ram over the hearth, shaves his consecrated hair, and casts it into the fire beneath the pot.',
      he: 'מבשל איל שלמים בדוד, מגלח את ראש נזרו ומשלח שיערו אל האש שתחת הדוד.',
    },
    monologue: {
      en: 'After days set apart in holiness, I cook my peace-offering here, shave my hair, and place it under the cauldron as the Torah commands.',
      he: 'לאחר ימי קדושה ופרישות אני מבשל כאן את שלמי, מגלח את שיער נזרי ומשלחו אל האש שתחת הדוד כמצוות התורה.',
    },
    ambientLine: {
      en: 'Cast the consecrated hair under the Shelamim cauldron.',
      he: 'שלח את שיער הנזר אל האש שתחת דוד השלמים.',
    },
    citation: { en: 'Mishnah Middos 2:5 · Bamidbar 6:18', he: 'משנה מדות ב:ה · במדבר ו:יח' },
    phaseLabels: {
      default: { en: 'Completing vow at the hearth cauldron', he: 'משלים נזירותו ליד הדוד' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Wish Strength', he: 'ברך לשלום' },
      reply: {
        en: 'May the discipline of these days stay with my home long after I leave this chamber.',
        he: 'יהי רצון שקדושת הימים האלה תישאר בביתי גם בצאתי מן הלשכה.',
      },
    },
  },

  // ── Metzora at the Eastern Gate (Negaim 14:8–10; Vayikra 14) ──────────────
  {
    id: 'healed_metzora',
    sourceId: 'har_metzora_nikanor',
    isArchetype: true,
    name: { en: 'Healed Metzora at the Threshold', he: 'מיטהר בשער המזרח' },
    role: { en: 'Eighth Day of Purification', he: 'היום השמיני לטהרה' },
    origin: { en: 'Outside the Eastern Gate', he: 'סף השער המזרחי' },
    summary: {
      en: 'Extends his right ear, thumb, and great toe inward across the gate threshold for the blood and olive-oil rite.',
      he: 'מכניס ראשו, בהן ידו הימנית ובהן רגלו הימנית פנימה למתן הדם והשמן.',
    },
    monologue: {
      en: 'After long days alone outside the camp, I stand at the threshold. The Kohen applies Asham blood and oil from his left palm — today I return home clean.',
      he: 'לאחר ימים ארוכים מחוץ למחנה אני עומד בסף השער. הכהן נותן מדם האשם ומן השמן שבכפו השמאלית — והיום אני שב טהור לביתי.',
    },
    ambientLine: {
      en: 'Standing at the threshold to be restored to the camp.',
      he: 'עומד בסף השער לשוב בטהרה אל המחנה.',
    },
    citation: { en: 'Mishnah Negaim 14:8–10 · Vayikra 14:14–18', he: 'משנה נגעים יד:ח–י · ויקרא יד:יד–יח' },
    phaseLabels: {
      default: { en: 'Receiving blood & oil at the threshold', he: 'מקבל מתן דם ושמן על הסף' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Welcome Back', he: 'ברך בשובו' },
      reply: {
        en: 'Blessed is He Who heals and restores! Peace upon all who welcome me back.',
        he: 'ברוך הרופא והמטהר! שלום על כל המשיבים אותי בברכה.',
      },
    },
  },
  {
    id: 'metzora_kohen',
    sourceId: 'har_metzora_nikanor',
    isArchetype: true,
    name: { en: 'Attending Kohen at Nikanor', he: 'כהן מטהר בשער' },
    role: { en: 'Purification Rite (Vayikra 14)', he: 'עבודת הטהרה' },
    origin: { en: 'Inside the Eastern Gate', he: 'פנים לשער המזרחי' },
    summary: {
      en: 'Stands inside the gate applying Asham blood and then olive oil poured into his left palm.',
      he: 'עומד בפנים לשער ונותן מדם האשם ואחריו משמן הזית שנוצק לתוך כפו השמאלית.',
    },
    monologue: {
      en: 'First the guilt-offering blood on right ear, thumb, and great toe, then the oil from my left palm — mercy meets precision at the boundary of holiness.',
      he: 'תחילה דם האשם על תנוך האוזן, בהן היד ובהן הרגל, ואחריו השמן מכפי השמאלית — דיוק ורחמים נפגשים על סף הקודש.',
    },
    ambientLine: {
      en: 'Blood first, then oil from the left palm.',
      he: 'דם האשם תחילה, ואחריו השמן מן הכף השמאלית.',
    },
    citation: { en: 'Vayikra 14:15–18 · Negaim 14:9', he: 'ויקרא יד:טו–יח · נגעים יד:ט' },
    phaseLabels: {
      default: { en: 'Completing the purification rite', he: 'מקיים סדר הטהרה בשער' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Learn Sequence', he: 'שאל על הסדר' },
      reply: {
        en: 'The oil sits in the Kohen’s left palm while his right finger applies it — every detail honors the Torah text.',
        he: 'השמן מונח בכף הכהן השמאלית ואצבע ימינו נותנת ממנו — כל פרט קשור במילות התורה.',
      },
    },
  },

  // ── Offerings: Kinnim, Todah & Sotah (Kinnim 1:1; Vayikra 7:12; Sotah 1:5) ─
  {
    id: 'kinnim_pilgrim',
    sourceId: 'har_sotah_kinnim',
    isArchetype: true,
    name: { en: 'Mother Bringing Kinnim', he: 'מביאת קיני עוף' },
    role: { en: 'Turtledove Pair (Kinnim 1:1)', he: 'זוג תורים או בני יונה' },
    origin: { en: 'Pilgrim arriving at Azarah', he: 'עולה לפתח העזרה' },
    summary: {
      en: 'Carries a wicker cage with a pair of birds: one for a Chatas and one for an Olah.',
      he: 'נושאת כלוב נצרים ובו שני עופות: אחד לחטאת ואחד לעולה.',
    },
    monologue: {
      en: 'Two small doves in a woven basket carry a whole heart’s gratitude and renewal to the altar.',
      he: 'שני עופות קטנים בכלוב נצרים נושאים הודיה והתחדשות של לב שלם אל המזבח.',
    },
    ambientLine: {
      en: 'One bird for Chatas, one bird for Olah.',
      he: 'אחד לחטאת ואחד לעולה.',
    },
    citation: { en: 'Mishnah Kinnim 1:1', he: 'משנה קינים א:א' },
    phaseLabels: {
      default: { en: 'Bringing Kinnim doves to the gate', he: 'מביאה קיני עוף לשער' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Offer Good Wishes', he: 'ברך לשלום' },
      reply: {
        en: 'Thank you — may our children grow in Torah, good deeds, and peace.',
        he: 'תודה — יזכו בנינו לגדול בתורה, במעשים טובים ובשלום.',
      },
    },
  },
  {
    id: 'todah_pilgrim',
    sourceId: 'har_sotah_kinnim',
    isArchetype: true,
    name: { en: 'Thanksgiving Loaves Pilgrim', he: 'מביא לחמי תודה' },
    role: { en: 'Korban Todah (40 Loaves)', he: 'קרבן תודה — ארבעים לחמים' },
    origin: { en: 'Returning in gratitude', he: 'בא בהודיה לה׳' },
    summary: {
      en: 'Brings a basket of forty thanksgiving loaves with a peace-offering to give thanks publicly for deliverance.',
      he: 'מביא סל ובו ארבעים לחמי תודה עם שלמים להודות ברבים על ישועה.',
    },
    monologue: {
      en: 'Four kinds of ten loaves make forty! I came safely across a hard road, so I invite friends and family to feast and thank G-d together before nightfall.',
      he: 'ארבעה מינים של עשרה לחמים — ארבעים בסך הכל! שבתי לשלום מדרך ארוכה, ואני מזמין את אוהבי להודות לה׳ יחד עד הלילה.',
    },
    ambientLine: {
      en: 'Forty loaves of Todah — come share the thanksgiving meal!',
      he: 'ארבעים לחמי תודה — בואו לשמוח עמנו בסעודת הודיה!',
    },
    citation: { en: 'Vayikra 7:12–13 · Berachos 54b', he: 'ויקרא ז:יב–יג · ברכות נד ע״ב' },
    phaseLabels: {
      default: { en: 'Delivering Todah loaves to the gate', he: 'מוסר לחמי תודה בשער' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Join in Thanks', he: 'ברך בהודיה' },
      reply: {
        en: 'Give thanks to G-d for He is good — His kindness endures forever!',
        he: 'הודו לה׳ כי טוב, כי לעולם חסדו!',
      },
    },
  },
  {
    id: 'sotah_kohen',
    sourceId: 'har_sotah_kinnim',
    isArchetype: true,
    name: { en: 'Kohen Preparing the Scroll', he: 'כהן עורך את המגילה' },
    role: { en: 'Historical Rite (Ceased — Sotah 9:9)', he: 'מעמד קדום שפסק' },
    origin: { en: 'Eastern Gate threshold', he: 'מפתן השער המזרחי' },
    summary: {
      en: 'Depicts the rare biblical Sotah rite, which Rabban Yochanan ben Zakkai later ended (Mishnah Sotah 9:9).',
      he: 'מציג את מעמד הסוטה הנדיר, שרבן יוחנן בן זכאי ביטלו לבסוף (משנה סוטה ט:ט).',
    },
    monologue: {
      en: 'The Torah’s purpose here was always peace between husband and wife — so sacred that G-d allows His own written Name to be erased in water to restore harmony.',
      he: 'תכלית המעמד תמיד הייתה השלום בין איש לאשתו — עד שגדול השלום שה׳ ציווה למחוק את שמו הקדוש על המים להשכין שלום.',
    },
    ambientLine: {
      en: 'Great is peace between husband and wife.',
      he: 'גדול השלום שבין איש לאשתו.',
    },
    citation: { en: 'Mishnah Sotah 1:5, 2:2, 9:9', he: 'משנה סוטה א:ה, ב:ב, ט:ט' },
    phaseLabels: {
      default: { en: 'Attending the historical Sotah desk', he: 'עורך סדר הסוטה הקדום' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Learn Why It Ceased', he: 'שאל מדוע פסק המעמד' },
      reply: {
        en: 'Mishnah Sotah 9:9 records that when wrongdoing multiplied, Rabban Yochanan ben Zakkai discontinued the bitter waters.',
        he: 'במשנה סוטה ט:ט שנינו שמשרבו המנאפים פסקו המים המרים ורבן יוחנן בן זכאי הפסיקן.',
      },
    },
  },

  // ── Torah Porticoes (Pesachim 26a; Sanhedrin 11b) ─────────────────────────
  {
    id: 'portico_sage',
    sourceId: 'har_torah_porticoes',
    isArchetype: true,
    name: { en: 'Sage Teaching in the Shadow', he: 'חכם דורש בצל ההיכל' },
    role: { en: 'Portico Study Circle', he: 'ראש מעגל הלימוד' },
    origin: { en: 'Outer Court Colonnades', he: 'סטווי הר הבית' },
    summary: {
      en: 'Expounds Torah all day beneath the cool colonnades, after the manner of Rabban Yochanan ben Zakkai.',
      he: 'דורש תורה כל היום כולו בצל הסטווים, כדרך רבן יוחנן בן זכאי.',
    },
    monologue: {
      en: 'In the shadow of the Heichal, pilgrims become disciples. Ask bravely — no question brought in sincerity is ever too small.',
      he: 'בצילו של ההיכל הופכים עולי הרגל לתלמידים. שאלו באומץ — אין שאלה כנה שהיא קטנה מדי.',
    },
    ambientLine: {
      en: 'Come sit in the shade — let us study the passage together.',
      he: 'בואו שבו בצל העמודים ונלמד את הסוגיה יחד.',
    },
    citation: { en: 'Bavli Pesachim 26a', he: 'בבלי פסחים כו ע״א' },
    phaseLabels: {
      default: { en: 'Expounding Torah to the circle', he: 'דורש תורה בפני התלמידים' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Join the Lesson', he: 'הצטרף לשיעור' },
      reply: {
        en: 'Welcome! A seat in the shade of the Sanctuary opens the heart to understanding.',
        he: 'ברוך הבא! ישיבה בצילו של ההיכל פותחת את הלב להבנה.',
      },
    },
  },
  {
    id: 'portico_scribe',
    sourceId: 'har_torah_porticoes',
    isArchetype: true,
    name: { en: 'Elder Dictating Letters', he: 'זקן המשגר איגרות לקהילות' },
    role: { en: 'Rabban Gamliel Context (Sanhedrin 11b)', he: 'אגרות לישראל' },
    origin: { en: 'Steps of Har HaBayis', he: 'מעלות הר הבית' },
    summary: {
      en: 'Reminds us of Rabban Gamliel sitting on a step of Har HaBayis with Yochanan the scribe writing letters to Israel.',
      he: 'מזכיר את מעשה רבן גמליאל שיושב על גב מעלה בהר הבית ויוחנן הסופר כותב לפניו.',
    },
    monologue: {
      en: 'From these shaded steps, tidings of the intercalated year and sacred seasons travel east, west, north, and south to unite every Jewish community.',
      he: 'ממעלות אלה יוצאות בשורות העיבור והמועדים לכל קהילות ישראל לאחד את כולם.',
    },
    ambientLine: {
      en: 'Write to our brothers in the Galilee and the south...',
      he: 'כְּתוֹב לְאַחֵינוּ שֶׁבַּגָּלִיל וְשֶׁבַּדָּרוֹם...',
    },
    citation: { en: 'Bavli Sanhedrin 11b', he: 'בבלי סנהדרין יא ע״ב' },
    phaseLabels: {
      default: { en: 'Dictating communal letters', he: 'מכתיב איגרות לקהילות ישראל' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Hear About Letters', he: 'שאל על האיגרות' },
      reply: {
        en: 'Even far across the rivers, every household keeps the exact same Pesach and Yom Kippur.',
        he: 'גם מעבר לנהרות, כל בית בישראל שומר את אותו הפסח ואת אותו יום הכיפורים.',
      },
    },
  },
  {
    id: 'portico_questioner',
    sourceId: 'har_torah_porticoes',
    isArchetype: true,
    name: { en: 'Inquiring Disciple', he: 'תלמיד שואל' },
    role: { en: 'Chavrusah Learner', he: 'תלמיד במעגל' },
    origin: { en: 'Study Circle', he: 'מעגל הלימוד' },
    summary: {
      en: 'Raises thoughtful halachic questions during the pause in the sage’s discourse.',
      he: 'מעלה שאלות הלכה עמוקות בעת ההפוגה בדברי החכם.',
    },
    monologue: {
      en: 'If we do not ask, how will we carry the law accurately back home? Each question sharpens the whole circle.',
      he: 'אם לא נשאל, כיצד נישא את ההלכה במדויק לבתינו? כל שאלה מחדדת את כל המעגל.',
    },
    ambientLine: {
      en: 'Master, how does this compare with yesterday’s ruling?',
      he: 'רבינו, מה בין הלכה זו למשנה של אתמול?',
    },
    citation: { en: 'Bavli Pesachim 26a', he: 'בבלי פסחים כו ע״א' },
    phaseLabels: {
      default: { en: 'Raising a question to the sage', he: 'שואל שאלה לפני החכם' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Greet Student', he: 'ברך התלמיד' },
      reply: {
        en: 'Come sit beside us — every pilgrim brings a fresh insight to the study!',
        he: 'בוא שב עמנו — כל עולה רגל מביא עמו הארה חדשה ללימוד!',
      },
    },
  },
  {
    id: 'portico_disciple',
    sourceId: 'har_torah_porticoes',
    isArchetype: true,
    name: { en: 'Listening Disciple', he: 'תלמיד מקשיב' },
    role: { en: 'Outer Court Student', he: 'לומד בצל הסטווים' },
    origin: { en: 'Outer Court Colonnades', he: 'סטווי הר הבית' },
    summary: {
      en: 'Sits cross-legged on the cool stone absorbing Torah study in the shadow of the Sanctuary.',
      he: 'יושב על אבני החצר הקרירות וסופג דברי תורה בצל המקדש.',
    },
    monologue: {
      en: 'Hours pass like minutes here. The sound of Torah blends softly with the distant Levitical song from the Azarah.',
      he: 'השעות חולפות כאן כדקות. קול התורה משתלב בנחת עם שירת הלוויים העולה מן העזרה.',
    },
    ambientLine: {
      en: 'Listen closely — this teaching ties straight to the Tamid.',
      he: 'הקשיבו היטב — דרשה זו נקשרת ישירות לתמיד.',
    },
    citation: { en: 'Bavli Pesachim 26a', he: 'בבלי פסחים כו ע״א' },
    phaseLabels: {
      default: { en: 'Listening and reviewing the lesson', he: 'מקשיב וחוזר על הלימוד' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Make Room', he: 'התיישב לידו' },
      reply: {
        en: 'Shalom — sit right here where the breeze comes through the columns.',
        he: 'שלום — שב כאן במקום שהרוח נושבת בין העמודים.',
      },
    },
  },

  // ── 24-Post Watch (Middos 1:1–2; Beis HaBechirah 8) ───────────────────────
  {
    id: 'ish_har_habayis',
    sourceId: 'har_watch_24_posts',
    isArchetype: true,
    name: { en: 'Ish Har HaBayis', he: 'איש הר הבית' },
    role: { en: 'Officer of the Night Watch', he: 'מפקד משמרות הלילה' },
    origin: { en: 'Patrolling all 24 posts', he: 'סובב את עשרים וארבעה המשמרות' },
    summary: {
      en: 'The sole person who walks Har HaBayis with a staff, inspecting every Levite and Kohen watch post by torchlight.',
      he: 'היחיד המהלך במקל בהר הבית, בודק את כל משמרות הלוויים והכהנים לאור האבוקות.',
    },
    monologue: {
      en: 'Guard duty is an act of royal honor — a palace with sentries is never like an unguarded house. Any watchman who stays silent when I approach is awakened immediately.',
      he: 'השמירה היא כבוד ותפארת — אין ארמון שיש בו שומרים דומה לבית שאין בו שומרים. וכל שומר ששותק בהגיעי אליו מעירים אותו מיד.',
    },
    ambientLine: {
      en: 'Peace upon every faithful watchman of the House!',
      he: 'שלום על כל שומר נאמן של בית ה׳!',
    },
    citation: { en: 'Mishnah Middos 1:2 · Beis HaBechirah 8:10', he: 'משנה מדות א:ב · בית הבחירה ח:י' },
    phaseLabels: {
      default: { en: 'Inspecting the watch posts', he: 'מחזר על משמרות השמירה' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Greet the Officer', he: 'ברך איש הר הבית' },
      reply: {
        en: 'Shalom aleichem! Every gate stays bright and honored throughout the night.',
        he: 'שלום עליכם! כל שער נשאר מואר ומכובד כל הלילה.',
      },
    },
  },
  {
    id: 'watch_levi',
    sourceId: 'har_watch_24_posts',
    isArchetype: true,
    name: { en: 'Levite Gate Watchman', he: 'לוי שומר השער' },
    role: { en: 'One of 21 Levite Posts', he: 'אחד מעשרים ואחד משמרות הלוויים' },
    origin: { en: 'Gates & Corners of Har HaBayis', he: 'שערי הר הבית ופינותיו' },
    summary: {
      en: 'Guides pilgrims gracefully by day and greets the Officer of the Mount aloud through the night watches.',
      he: 'מכוון את עולי הרגל ביום ומשיב בקול לאיש הר הבית במשמרות הלילה.',
    },
    monologue: {
      en: 'By day we guide every visitor cleanly through the gates; by night we stand alert and answer: “Officer of the Temple Mount, peace be upon you!”',
      he: 'ביום אנו מכוונים את כל הבאים בשערים; ובלילה אנו עומדים ערניים ומשיבים: ״איש הר הבית, שלום עליך!״',
    },
    ambientLine: {
      en: 'Ish Har HaBayis, peace be upon you!',
      he: 'אִישׁ הַר הַבַּיִת, שָׁלוֹם עָלֶיךָ!',
    },
    citation: { en: 'Mishnah Middos 1:1–2 · Bamidbar 3:23–38', he: 'משנה מדות א:א–ב · במדבר ג:כג–לח' },
    phaseLabels: {
      default: { en: 'Standing guard at the gate', he: 'עומד במשמרת בשער' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Ask Directions', he: 'בקש הכוונה' },
      reply: {
        en: 'Enter through the right, keep clear of the inner steps unless invited, and walk in reverence.',
        he: 'היכנס דרך ימין, שמור על גבולות הקדושה, והתהלך ביראת כבוד.',
      },
    },
  },

  // ── Azarah Kohanim & Levi'im (`kohanim.ts`) ───────────────────────────────
  {
    id: 'kohen_gadol_ketores',
    sourceId: 'kohen_gadol',
    isArchetype: true,
    name: { en: 'The Kohen Gadol', he: 'הכהן הגדול' },
    role: { en: 'High Priest in Bigdei Zahav', he: 'שמונה בגדי זהב' },
    origin: { en: 'Inside the Heichal', he: 'פנים ההיכל' },
    summary: {
      en: 'Wears the eight golden vestments — Choshen, Ephod, Me’il, Tzitz, Kesones, Michnasayim, Avnet, and Mitznefes.',
      he: 'לובש את שמונת בגדי הזהב — חושן, אפוד, מעיל, ציץ, כתונת, מכנסיים, אבנט ומצנפת.',
    },
    monologue: {
      en: 'Over my heart rest the twelve tribes engraved in gemstones, and upon my forehead gleams holiness to G-d. I bear all Israel when I offer the golden Ketores.',
      he: 'על לבי מונחים שנים־עשר השבטים חרוטים באבני החושן, ועל מצחי זוהר קודש לה׳. אני נושא את כל ישראל בהקטירי את קטורת הזהב.',
    },
    ambientLine: {
      en: 'Holiness unto G-d — bearing the twelve tribes.',
      he: 'קֹדֶשׁ לַה׳ — נוֹשֵׂא אֶת שְׁנֵים עָשָׂר הַשְּׁבָטִים.',
    },
    citation: { en: 'Shemos 28:2–39 · Tamid 6:2–3', he: 'שמות כח:ב–לט · משנה תמיד ו:ב–ג' },
    phaseLabels: {
      default: { en: 'Serving in the eight golden vestments', he: 'משמש בשמונת בגדי הזהב' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Inspect Vestments', he: 'למד על הבגדים' },
      reply: {
        en: 'Along the hem of the blue Me’il alternate thirty-six golden bells and thirty-six woven pomegranates — seventy-two in all.',
        he: 'בשולי המעיל התכלת תלויים לסירוגין שלושים ושישה פעמוני זהב ושלושים ושישה רימונים — שבעים ושניים בסך הכל.',
      },
    },
  },
  {
    id: 'kohen_hedyot_service',
    sourceId: 'kohen_hedyot',
    isArchetype: true,
    name: { en: 'Serving Kohen', he: 'כהן במשמרתו' },
    role: { en: 'Four Linen Priestly Vestments', he: 'ארבעה בגדי לבן' },
    origin: { en: 'Azarah & Heichal', he: 'העזרה וההיכל' },
    summary: {
      en: 'Serves barefoot in the four garments of an ordinary Kohen: Kesones, Michnasayim, Avnet, and Migba’as.',
      he: 'משרת יחף בארבעה בגדי כהן הדיוט: כתונת, מכנסיים, אבנט ומגבעת.',
    },
    monologue: {
      en: 'Every morning begins by washing hands and feet together at the Kiyor before ascending the ramp or tending the seven lamps of pure olive oil.',
      he: 'כל בוקר נפתח בקידוש ידיים ורגליים בבת אחת מן הכיור קודם העלייה לכבש או הטבת שבעת נרות שמן הזית.',
    },
    ambientLine: {
      en: 'Wash hands and feet at the Kiyor before entering.',
      he: 'מקדש ידיים ורגליים מן הכיור קודם העבודה.',
    },
    citation: { en: 'Shemos 28:40–43 · Tamid 1–4', he: 'שמות כח:מ–מג · משנה תמיד א–ד' },
    phaseLabels: {
      default: { en: 'Performing the daily Avodah', he: 'מקיים עבודת היום' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Ask About His Duty', he: 'שאל על עבודתו' },
      reply: {
        en: 'The Tamid sacrifice is drawn by lot each morning so every Kohen shares the honor equally.',
        he: 'עבודת התמיד מתחלקת בפייס בכל בוקר כדי שכל כהן יזכה בחלקו בשווה.',
      },
    },
  },
  {
    id: 'levi_musician',
    sourceId: 'leviim_choir',
    isArchetype: true,
    name: { en: 'Levite of the Duchan', he: 'לוי משורר על הדוכן' },
    role: { en: 'Choir & Instrument Guild', he: 'שירת הלוויים וכלי השיר' },
    origin: { en: 'Azarah Duchan Steps', he: 'מעלות הדוכן בעזרה' },
    summary: {
      en: 'Performs the Psalm of the Day with harp, lyre, and choir harmony during the daily wine libation.',
      he: 'משורר ומנגן בכינור ובנבל את שיר היום בעת ניסוך היין.',
    },
    monologue: {
      en: 'Five years of training prepare each Levite voice before standing on the Duchan. When the Kohen raises the wine bowl, the whole court swells in song.',
      he: 'חמש שנות אימון מכינות כל לוי קודם עלייתו לדוכן. כשהכהן מגביה את ספל היין, כל העזרה מתמלאת שירה.',
    },
    ambientLine: {
      en: 'Raise the Psalm of the Day upon the harp!',
      he: 'שְׂאוּ אֶת שִׁיר הַיּוֹם בַּכִּנּוֹר!',
    },
    citation: { en: 'Mishnah Tamid 7:3–4 · Arachin 2:3–6', he: 'משנה תמיד ז:ג–ד · ערכין ב:ג–ו' },
    phaseLabels: {
      default: { en: 'Performing the daily Psalm on the Duchan', he: 'מנגן ומשורר על הדוכן' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Hear Daily Psalm', he: 'שאל על שיר היום' },
      reply: {
        en: 'Each day of the week has its own psalm — from Sunday’s “La’Hashem Ha’Aretz” through Shabbos’s “Mizmor Shir LeYom HaShabbos.”',
        he: 'לכל יום בשבוע שיר מיוחד משלו — מ״לה׳ הארץ ומלואה״ בראשון ועד ״מזמור שיר ליום השבת״.',
      },
    },
  },

  // ── Full Klal Yisrael Heritage Personas (Bayis Shlishi) ──────────────────
  {
    id: 'klal_ashkenazi_litvish',
    sourceId: 'har_torah_porticoes',
    isArchetype: true,
    name: { en: 'Litvish Scholar of Kodashim', he: 'תלמיד חכם ליטאי הלומד קדשים' },
    role: { en: 'Ashkenazi Litvish / Yeshivish', he: 'אשכנזי ליטאי' },
    origin: { en: 'Vilna & Yerushalayim', he: 'וילנא וירושלים' },
    summary: {
      en: 'Brings generations of analytical study in Seder Kodashim to the porticoes, comparing Rambam and Ra’avad beside the living sanctuary.',
      he: 'מביא דורות של עיון בסדר קדשים אל הסטווים, ומשווה בין שיטת הרמב״ם והראב״ד אל מול המקדש הבנוי.',
    },
    monologue: {
      en: 'For centuries we studied Zevachim and Menachos solely on printed pages. To stand barefoot in the porticoes and trace the exact measurements before our own eyes is beyond words.',
      he: 'מאות בשנים למדנו זבחים ומנחות מתוך הדף בלבד. לעמוד יחפים בסטווים ולראות את המידות המדויקות לנגד עינינו — אין מילים להביע זאת.',
    },
    ambientLine: {
      en: 'Anyone who studies the laws of an offering is as if he offered it.',
      he: 'כָּל הָעוֹסֵק בְּתוֹרַת הָעוֹלָה כְּאִלּוּ הִקְרִיב עוֹלָה.',
    },
    citation: { en: 'Menachos 110a · Rambam Beis HaBechirah', he: 'מנחות קי ע״א · רמב״ם הלכות בית הבחירה' },
    phaseLabels: {
      default: { en: 'Reviewing Kodashim in the portico', he: 'מעיין בסדר קדשים בסטיו' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Ask About His Study', he: 'שאל על לימודו' },
      reply: {
        en: 'Come join our circle — Ashkenazim, Sefardim, and Teimanim all open the same Mishnah Middos together here.',
        he: 'בוא הצטרף אל המעגל שלנו — אשכנזים, ספרדים ותימנים פותחים יחד את אותה משנת מדות.',
      },
    },
  },
  {
    id: 'klal_chassidish_pilgrim',
    sourceId: 'har_hakafah_pilgrims',
    isArchetype: true,
    name: { en: 'Chassidish Elder Singing Shir HaMa’alos', he: 'זקן חסיד המזמר שיר המעלות' },
    role: { en: 'Chassidish / Yerushalmi', he: 'חסידי וירושלמי' },
    origin: { en: 'Tzfas & Me’ah She’arim', he: 'צפת ומאה שערים' },
    summary: {
      en: 'Circles barefoot in his holiday kapote and shtreimel, lifting his voice in Tehillim with warm joy for every fellow pilgrim.',
      he: 'מקיף יחף בקפוטה ובשטריימל של יום טוב, ומזמר פרקי תהילים בשמחה חמה לכל עולה רגל.',
    },
    monologue: {
      en: 'Every song of ascent our grandfathers hummed in exile now echoes off these very stones. Look at the children skipping beside us — “When G-d returned the captives of Zion, we were as dreamers.”',
      he: 'כל שיר המעלות שאבותינו זימרו בגלות מהדהד כעת מעל האבנים הללו. ראה את הילדים המדלגים לצדנו — בשוב ה׳ את שיבת ציון היינו כחולמים.',
    },
    ambientLine: {
      en: 'I rejoiced when they said to me: Let us go to the House of G-d!',
      he: 'שָׂמַחְתִּי בְּאֹמְרִים לִי בֵּית ה׳ נֵלֵךְ!',
    },
    citation: { en: 'Tehillim 122:1 · Mishnah Middos 2:2', he: 'תהילים קכב:א · משנה מדות ב:ב' },
    phaseLabels: {
      default: { en: 'Walking the right circuit in song', he: 'מקיף דרך ימין בשירה' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Wish Yom Tov Peace', he: 'ברך בשלום' },
      reply: {
        en: 'Gut Yom Tov and peace upon all Israel! May our joy rise like the song of the Levi’im.',
        he: 'שלום ויום טוב שמח לכל ישראל! שתעלה שמחתנו כשירת הלוויים.',
      },
    },
  },
  {
    id: 'klal_sefardi_chacham',
    sourceId: 'har_torah_porticoes',
    isArchetype: true,
    name: { en: 'Sefardi Chacham of Aram Tzova', he: 'חכם ספרדי מתורת ארם צובא' },
    role: { en: 'Sefardi Rabbinic Sage (Chacham)', he: 'חכם ספרדי' },
    origin: { en: 'Aleppo & Yerushalayim', he: 'ארם צובא וירושלים' },
    summary: {
      en: 'Teaches Hilchos Beis HaBechirah in his gold-trimmed rabbinic robe, uniting the unbroken Sefardi mesorah with every branch of Klal Yisrael.',
      he: 'מלמד הלכות בית הבחירה בגלימה המוזהבת של חכמי ספרד, ומחבר את מסורת ספרד לכל שבטי ישראל.',
    },
    monologue: {
      en: 'From Toledo and Fez to Baghdad and Aleppo, our homes never lost the melody of Rambam and the Shulchan Aruch. Today all traditions gather around one Torah and one Sanctuary.',
      he: 'מטולדו ופאס ועד בגדד וארם צובא, בתינו לא איבדו מעולם את ניגון הרמב״ם והשולחן ערוך. היום מתאחדות כל העדות סביב תורה אחת ומקדש אחד.',
    },
    ambientLine: {
      en: 'From Zion shall Torah go forth, and the word of G-d from Yerushalayim.',
      he: 'כִּי מִצִּיּוֹן תֵּצֵא תוֹרָה וּדְבַר ה׳ מִירוּשָׁלָיִם.',
    },
    citation: { en: 'Yeshayahu 2:3 · Sanhedrin 88b', he: 'ישעיהו ב:ג · סנהדרין פח ע״ב' },
    phaseLabels: {
      default: { en: 'Teaching Beis HaBechirah laws', he: 'מלמד הלכות בית הבחירה' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Receive a Teaching', he: 'קבל דבר תורה' },
      reply: {
        en: 'Blessed are you who come in peace — remember that the Beis HaMikdash stands upon ahavas chinam, loving every Jew as family.',
        he: 'ברוך הבא בשלום — זכור שבית המקדש עומד על אהבת חינם ועל אחדות כל ישראל.',
      },
    },
  },
  {
    id: 'klal_moroccan_family',
    sourceId: 'har_hakafah_pilgrims',
    isArchetype: true,
    name: { en: 'Moroccan Sefardi Pilgrim Family', he: 'משפחה ספרדית יוצאת מרוקו' },
    role: { en: 'Maghrebi / Sefardi Family', he: 'משפחה ספרדית־מגרבית' },
    origin: { en: 'Fez & Ashdod', he: 'פאס ואשדוד' },
    summary: {
      en: 'Walks Har HaBayis together with grandparents and young children, carrying the piyyut tradition and warm hospitality of Moroccan Jewry.',
      he: 'עולים להר הבית עם סבים וילדים, נושאים עמם את מסורת הפיוטים והכנסת האורחים החמה של יהדות מרוקו.',
    },
    monologue: {
      en: 'Our grandmother lit candles for the tzaddikim of Fez and prayed her grandchildren would walk here barefoot. Hear our little ones answer Amen with joy!',
      he: 'סבתא שלנו הדליקה נרות לצדיקי פאס והתפללה שנכדיה יצעדו כאן יחפים. שמע את הקטנים שלנו עונים אמן בשמחה!',
    },
    ambientLine: {
      en: 'Peace and blessing upon every family ascending to Zion!',
      he: 'שָׁלוֹם וּבְרָכָה עַל כָּל מִשְׁפָּחָה הָעוֹלָה לְצִיּוֹן!',
    },
    citation: { en: 'Mishnah Bikkurim 3:2 · Middos 2:2', he: 'משנה ביכורים ג:ב · מדות ב:ב' },
    phaseLabels: {
      default: { en: 'Ascending Har HaBayis as a family', he: 'עולים יחד להר הבית' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Greet the Family', he: 'ברך את המשפחה' },
      reply: {
        en: 'May your home always be blessed with children, Torah, and peace in Yerushalayim!',
        he: 'יברך ה׳ את ביתכם בבנים, בתורה ובשלום בירושלים!',
      },
    },
  },
  {
    id: 'klal_teimani_sofer',
    sourceId: 'har_torah_porticoes',
    isArchetype: true,
    name: { en: 'Teimani Scribe of Sana’a', he: 'סופר תימני ממסורת צנעא' },
    role: { en: 'Yemenite (Teimani) Sofer', he: 'סופר תימני' },
    origin: { en: 'Sana’a & Rehovot', he: 'צנעא ורחובות' },
    summary: {
      en: 'Preserves the ancient chanting of the Mishnah and meticulous scribal script handed down unbroken since the First Temple exile.',
      he: 'שומר על ניגון המשנה העתיק ועל מסורת הכתיבה המדויקת העוברת מפה לפה מימי גלות בית ראשון.',
    },
    monologue: {
      en: 'Our elders preserved every letter of the Torah with awe and every vowel of the Mishnah in song. Sitting in these porticoes feels like coming straight home to our ancestors.',
      he: 'זקנינו שמרו כל אות שבתורה ביראה וכל ניקוד במשנה בניגון. לשבת בסטווים הללו מרגיש כשיבה הביתה אל אבותינו.',
    },
    ambientLine: {
      en: 'Read the Mishnah in its ancient melody, letter by letter.',
      he: 'שְׁנוּ אֶת הַמִּשְׁנָה בְּנִגּוּנָהּ הַקַּדְמוֹן, אוֹת בְּאוֹת.',
    },
    citation: { en: 'Yoma 38a · Mishnah Middos', he: 'יומא לח ע״א · משנה מדות' },
    phaseLabels: {
      default: { en: 'Chanting Mishnah in the portico', he: 'משנן משנה בניגון תימני' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Ask About His Mesorah', he: 'שאל על מסורתו' },
      reply: {
        en: 'Whether you pronounce the words in Ashkenazi, Sefardi, or Teimani tradition, the Torah we hold is one.',
        he: 'בין אם הוגים בהברה אשכנזית, ספרדית או תימנית — התורה שבידינו אחת היא.',
      },
    },
  },
  {
    id: 'klal_ethiopian_kes',
    sourceId: 'har_hakafah_pilgrims',
    isArchetype: true,
    name: { en: 'Beta Israel Kes in White Netela', he: 'קֵס מביתא ישראל בנטלה לבנה' },
    role: { en: 'Ethiopian (Beta Israel) Leader', he: 'קֵס ומנהיג קהילת ביתא ישראל' },
    origin: { en: 'Gondar & Yerushalayim', he: 'גונדר וירושלים' },
    summary: {
      en: 'Wears crisp white holiday linen bordered in crimson-and-gold tibeb, celebrating the fulfillment of two millennia of Sigd longing for Yerushalayim.',
      he: 'עוטה בגד חג לבן עם שולי ארגמן וזהב, ושמח בהתגשמות אלפיים שנות כיסופי חג הסיגד לירושלים.',
    },
    monologue: {
      en: 'For generations our parents climbed mountains on Sigd, facing Yerushalayim and weeping for this very day. Now our white garments shine upon Har HaBayis beside all our brothers and sisters.',
      he: 'דור אחר דור טיפסו הורינו על ההרים בחג הסיגד כשפניהם לירושלים ובכו ליום הזה. כעת בגדינו הלבנים מאירים בהר הבית לצד כל אחינו.',
    },
    ambientLine: {
      en: 'For My House shall be called a House of Prayer for all nations.',
      he: 'כִּי בֵיתִי בֵּית תְּפִלָּה יִקָּרֵא לְכָל הָעַמִּים.',
    },
    citation: { en: 'Yeshayahu 2:2–3 · Yeshayahu 56:7', he: 'ישעיהו ב:ב–ג · ישעיהו נו:ז' },
    phaseLabels: {
      default: { en: 'Offering thanks on Har HaBayis', he: 'מודה ושמח בהר הבית' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Celebrate Together', he: 'שמח עמו' },
      reply: {
        en: 'Blessed is He Who kept us alive and brought us from the hills of Gondar straight to the House of G-d!',
        he: 'ברוך שהחיינו והגיענו מהרי גונדר הישר אל בית ה׳!',
      },
    },
  },
  {
    id: 'klal_bukharian_donor',
    sourceId: 'har_thirteen_shofaros',
    isArchetype: true,
    name: { en: 'Bukharian Benefactor at the Shofaros', he: 'תורם בוכרי לפני השופרות' },
    role: { en: 'Central Asian / Bukharian Sefardi', he: 'יהודי בוכרי' },
    origin: { en: 'Samarkand & Tel Aviv', he: 'סמרקנד ותל אביב' },
    summary: {
      en: 'Wears an embroidered royal-and-gold cap while bringing his family’s equal communal gift to the thirteen trumpet-shaped chests.',
      he: 'חובש כיפה בוכרית רקומה בכחול וזהב, ומביא את תרומת משפחתו השווה אל שלושה־עשר השופרות.',
    },
    monologue: {
      en: 'Our merchants traveled the Silk Road yet never forgot Jerusalem. Here at the thirteen Shofaros, rich and poor alike give the very same measure for the community’s Tamid.',
      he: 'סוחרינו נעו בדרך המשי ולא שכחו את ירושלים. כאן לפני שלושה־עשר השופרות עשיר ודל נותנים מידה שווה עבור תמיד הציבור.',
    },
    ambientLine: {
      en: 'The rich shall not give more, nor the poor less, than half a shekel.',
      he: 'הֶעָשִׁיר לֹא יַרְבֶּה וְהַדַּל לֹא יַמְעִיט מִמַּחֲצִית הַשָּׁקֶל.',
    },
    citation: { en: 'Shemos 30:15 · Mishnah Shekalim 6:5', he: 'שמות ל:טו · משנה שקלים ו:ה' },
    phaseLabels: {
      default: { en: 'Presenting the communal gift', he: 'מוסר תרומה לשופרות' },
    },
    interaction: {
      kind: 'inquire',
      label: { en: 'Ask About the Chests', he: 'שאל על השופרות' },
      reply: {
        en: 'Each chest bears an inscription for its offering — narrow at the top and wide below so every gift stays safeguarded.',
        he: 'על כל שופר חקוק ייעודו — צר למעלה ורחב למטה כדי שכל תרומה תישמר בבטחה.',
      },
    },
  },
  {
    id: 'klal_dati_leumi_youth',
    sourceId: 'har_hakafah_pilgrims',
    isArchetype: true,
    name: { en: 'Galilee Youth Guiding Visitors', he: 'בן הגליל המלווה את העולים' },
    role: { en: 'Dati Leumi / ModOx', he: 'דתי לאומי' },
    origin: { en: 'Upper Galilee & Golan', he: 'הגליל העליון והגולן' },
    summary: {
      en: 'Wears a white holiday shirt and knitted kippah serugah, warmly helping visiting families navigate barefoot around the Mount.',
      he: 'לובש חולצת חג לבנה וכיפה סרוגה, ומכוון במאור פנים משפחות העולות יחפות אל הר הבית.',
    },
    monologue: {
      en: 'We drove down from the Galilee before dawn. Every tribe and every accent of our people meets on these stones — Ashkenazi, Sefardi, Teimani, Ethiopian, all as one family.',
      he: 'יצאנו מהגליל לפני עלות השחר. כל שבט וכל מבטא מעמנו נפגשים על האבנים הללו — אשכנזים, ספרדים, תימנים ויוצאי אתיופיה, כולנו כמשפחה אחת.',
    },
    ambientLine: {
      en: 'Walk together to the right and greet every brother in peace.',
      he: 'לְכוּ יַחַד דֶּרֶךְ יָמִין וְהַקְדִּימוּ שָׁלוֹם לְכָל אָח.',
    },
    citation: { en: 'Mishnah Berachos 9:5 · Middos 2:2', he: 'משנה ברכות ט:ה · מדות ב:ב' },
    phaseLabels: {
      default: { en: 'Welcoming visitors to the right lane', he: 'מקבל פנים למסלול הימני' },
    },
    interaction: {
      kind: 'greet',
      label: { en: 'Say Shalom', he: 'אמור שלום' },
      reply: {
        en: 'Shalom aleichem! Enter through the right gate and take a moment to hear the songs rising from every court.',
        he: 'שלום עליכם! היכנסו דרך הימין והקשיבו לשירה העולה מכל חצר וחצר.',
      },
    },
  },
];

const PERSONA_MAP: Readonly<Record<string, LivingPersona>> = Object.fromEntries(
  PERSONAS.map((p) => [p.id, p]),
);

export const LIVING_PERSONAS: readonly LivingPersona[] = PERSONAS;

export function getPersona(id: string): LivingPersona | null {
  return Object.hasOwn(PERSONA_MAP, id) ? PERSONA_MAP[id]! : null;
}

/** Resolve a picked `personKey` (`"<personaOrStation>:..."` or `"kohen:<id>"`) to its bilingual persona. */
export function resolvePersonaForKey(personKey: string, stationId?: string): LivingPersona {
  if (Object.hasOwn(PERSONA_MAP, personKey)) return PERSONA_MAP[personKey]!;
  if (personKey.startsWith('persona:')) {
    const id = personKey.slice('persona:'.length).split(':')[0]!;
    if (Object.hasOwn(PERSONA_MAP, id)) return PERSONA_MAP[id]!;
  }
  if (personKey.startsWith('kohen:')) {
    const id = personKey.slice('kohen:'.length);
    if (id === 'gadol') return PERSONA_MAP.kohen_gadol_ketores!;
    if (id.startsWith('music-') || id.startsWith('usher-')) return PERSONA_MAP.levi_musician!;
    return PERSONA_MAP.kohen_hedyot_service!;
  }
  switch (stationId) {
    case 'har_hakafah_pilgrims': return PERSONA_MAP.hakafah_pilgrim!;
    case 'har_sanhedrin_71': return PERSONA_MAP.sanhedrin_elder!;
    case 'har_courts_23': return PERSONA_MAP.court_judge_23!;
    case 'har_thirteen_shofaros': return PERSONA_MAP.chosamos_treasurer!;
    case 'har_wood_chamber': return PERSONA_MAP.wood_inspector_kohen!;
    case 'har_nazir_chamber': return PERSONA_MAP.nazir_completing!;
    case 'har_metzora_nikanor': return PERSONA_MAP.healed_metzora!;
    case 'har_sotah_kinnim': return PERSONA_MAP.todah_pilgrim!;
    case 'har_torah_porticoes': return PERSONA_MAP.portico_sage!;
    case 'har_watch_24_posts': return PERSONA_MAP.watch_levi!;
    default: return PERSONA_MAP.hakafah_pilgrim!;
  }
}
