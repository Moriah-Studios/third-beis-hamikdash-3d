import type { SourceEntry, SourceSubDetail, TorahCitation } from './sourcesIndex'
import type { TempleEraId } from './eras'
import type { CertaintyLevel } from './certainty'

interface BiCite {
  readonly en: TorahCitation
  readonly he: TorahCitation
}

const c = (
  workEn: string,
  refEn: string,
  noteEn: string,
  workHe: string,
  refHe: string,
  noteHe: string,
): BiCite => ({
  en: { work: workEn, ref: refEn, note: noteEn },
  he: { work: workHe, ref: refHe, note: noteHe },
})

interface BiArchSpec {
  readonly id: string
  readonly era: TempleEraId
  readonly titleEn: string
  readonly titleHe: string
  readonly dimensionEn?: string
  readonly dimensionHe?: string
  readonly summaryEn: string
  readonly summaryHe: string
  readonly cites: readonly BiCite[]
  readonly reconciliationEn?: string
  readonly reconciliationHe?: string
  /** `excavated` for a find that was dug up or still stands, `reconstruction` for an estimate. Keep it equal to certainty.ts. */
  readonly certaintyLevel: CertaintyLevel
  readonly certaintyEn: string
  readonly certaintyHe: string
  readonly focusAmos?: NonNullable<SourceEntry['focusAmos']>
  readonly subDetailsEn?: readonly SourceSubDetail[]
  readonly subDetailsHe?: readonly SourceSubDetail[]
}

const arch = (s: BiArchSpec): SourceEntry => ({
  id: s.id,
  era: s.era,
  category: 'archaeology',
  titleEn: s.titleEn,
  titleHe: s.titleHe,
  ...(s.dimensionEn ? { dimension: s.dimensionEn } : {}),
  summary: s.summaryEn,
  citations: s.cites.map((x) => x.en),
  ...(s.subDetailsEn ? { subDetails: s.subDetailsEn } : {}),
  ...(s.reconciliationEn ? { reconciliation: s.reconciliationEn } : {}),
  ...(s.focusAmos ? { focusAmos: s.focusAmos } : {}),
  certainty: {
    level: s.certaintyLevel,
    en: s.certaintyEn,
    he: s.certaintyHe,
  },
  hebrew: {
    ...(s.dimensionHe ? { dimension: s.dimensionHe } : {}),
    summary: s.summaryHe,
    citations: s.cites.map((x) => x.he),
    ...(s.subDetailsHe ? { subDetails: s.subDetailsHe } : {}),
    ...(s.reconciliationHe ? { reconciliation: s.reconciliationHe } : {}),
  },
})

const view = (
  pos: readonly [number, number, number],
  target: readonly [number, number, number],
  fov = 52,
): NonNullable<SourceEntry['focusAmos']> => ({ pos, target, fov })

export const ARCHAEOLOGY_EXPANSION_LATE: readonly SourceEntry[] = [
  // =========================================================================
  // BAYIS SHENI — EZRA & HASMONEAN PERIOD (14 entries)
  // =========================================================================
  {
    ...arch({
      id: 'cyrus_cylinder',
      era: 'bayis_sheni_ezra',
      titleEn: 'Cyrus Cylinder · Archaeological Context',
      titleHe: 'גליל כורש · הקשר ארכאולוגי',
      dimensionEn: '~22 × 10 cm baked clay cylinder · 539 BCE (BM 90920)',
      dimensionHe: 'גליל חומר אפוי באורך כ־22 ס״מ ובקוטר כ־10 ס״מ · 539 לפנה״ס (המוזיאון הבריטי 90920)',
      summaryEn:
        'Discovered in Babylon in 1879 and housed in the British Museum (BM 90920), this Akkadian cuneiform foundation cylinder issued after Cyrus II entered Babylon in 539 BCE declares a royal policy of repatriating displaced populations and restoring their regional sanctuaries. Honestly noting its scope: the inscription invokes Babylon and the local Babylonian deity Marduk and does NOT name Judea, Jerusalem, or the Beis HaMikdash. It serves purely as comparative imperial policy context alongside the decree recorded in Ezra 1:1–4 and 6:3–5.',
      summaryHe:
        'גליל יסוד באכדית בכתב יתדות שנחשף בבבל בשנת 1879 ושמור במוזיאון הבריטי (90920). הכתובת, שנכתבה לאחר כניסת כורש השני לבבל בשנת 539 לפנה״ס, מציגה מדיניות מלכותית של השבת גולים אל מקומותיהם ושיקום מקדשיהם האזוריים. ביושר מדעי יש לציין כי הגליל עוסק בבבל ובפולחן המקומי של האליל מרדוך ואינו מזכיר את יהודה, את ירושלים או את בית המקדש. הוא מובא כהקשר היסטורי משווה למדיניות האימפריה הפרסית לצד הצו המפורש בעזרא א׳, א׳–ד׳ ובפרק ו׳, ג׳–ה׳.',
      cites: [
        c(
          'British Museum, BM 90920 (Cyrus Cylinder)',
          '539 BCE',
          'Akkadian foundation cylinder (~22 × 10 cm) attesting Persian royal repatriation policy in Mesopotamia; does not mention Judea directly.',
          'המוזיאון הבריטי, פריט 90920 (גליל כורש)',
          '539 לפנה״ס',
          'גליל יסוד באכדית (כ־22 על 10 ס״מ) המתעד מדיניות פרסית של השבת עמים ומקדשים במסופוטמיה; אינו מזכיר את יהודה במישרין.',
        ),
        c(
          'Ezra',
          '1:1–4; 6:3–5',
          'Primary Tanach account of Cyrus’s decree authorizing the return to Jerusalem and the rebuilding of the Beis HaMikdash.',
          'עזרא',
          'א׳, א׳–ד׳; ו׳, ג׳–ה׳',
          'המקור התנ״כי הראשוני לצו כורש המתיר לשוב לירושלים ולבנות את בית המקדש.',
        ),
      ],
      reconciliationEn:
        'The cylinder corroborates the plausibility of Achaemenid restoration decrees without claiming to be a copy of the specific Jerusalem edict preserved in Ezra 6.',
      reconciliationHe:
        'הגליל תומך באמינות ההיסטורית של מדיניות השיקום האחמנית, אך אינו מתיימר להיות העתק של הצו הייחודי לירושלים שבעזרא ו׳.',
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. The cylinder is an authentic 539 BCE imperial artifact, presented strictly for historical background; it does not name Judea or override Ezra.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. הגליל הוא ממצא מלכותי מתועד משנת 539 לפנה״ס המובא כרקע היסטורי בלבד; אינו מזכיר את יהודה ואינו גובר על ספר עזרא.',
    }),
  },
  {
    ...arch({
      id: 'nehemiah_wall_northern_tower',
      era: 'bayis_sheni_ezra',
      titleEn: 'Nehemiah’s Wall & Northern Tower (Area G) · Archaeological Context',
      titleHe: 'חומת נחמיה והמגדל הצפוני (שטח ג׳) · הקשר ארכאולוגי',
      dimensionEn: '~30 m wall segment · up to ~5 m wide · Northern Tower',
      dimensionHe: 'קטע חומה באורך כ־30 מ׳ · עובי עד כ־5 מ׳ · המגדל הצפוני',
      summaryEn:
        'In 2007–2008 excavations at City of David Area G, Eilat Mazar uncovered a ~30 m fortification segment up to ~5 m thick abutting the Northern Tower above the Kidron slope, dating it to the mid-5th century BCE wall rebuilt by Nechemyah (Nechemyah 3:15–27, 6:15). Academic dating remains actively debated: Israel Finkelstein (JSOT 2008) proposed a Hasmonean construction date and argued for a smaller Persian-period settlement. Text-only note: the 2008 “Shlomit” seal discovered nearby bears a Babylonian Sin moon-altar motif and is strictly excluded from 3D visuals under our aniconic and anti-pagan policy.',
      summaryHe:
        'בחפירות שטח ג׳ בעיר דוד בשנים 2007–2008 חשפה אילת מזר קטע חומה באורך כ־30 מ׳ ובעובי עד כ־5 מ׳ הצמוד למגדל הצפוני מעל מדרון הקדרון, ותיארכה אותו לביצור מימי נחמיה במאה ה־5 לפנה״ס (נחמיה ג׳, ט״ו–כ״ז; ו׳, ט״ו). תיארוך החומה שנוי במחלוקת מחקרית: ישראל פינקלשטיין הציע בשנת 2008 תיארוך חשמונאי וטען ליישוב פרסי מצומצם יותר. הערה טקסטואלית בלבד: החותם ״שלומית״ משנת 2008 שנחשף בקרבת מקום נושא סמל פולחני בבלי של מזבח לאליל הירח, ולכן נאסר להציגו בתלת־ממד.',
      cites: [
        c(
          'Eilat Mazar, The Palace of King David / Area G Report',
          '2007–2009',
          'Documents the ~30 m wall section (up to ~5 m thick) and Northern Tower above the Kidron slope, attributed to the mid-5th c. BCE.',
          'אילת מזר, דוח חפירות עיר דוד שטח ג׳',
          '2007–2009',
          'מתעד את קטע החומה (כ־30 מ׳, עובי עד כ־5 מ׳) והמגדל הצפוני מעל הקדרון, המיוחסים לאמצע המאה ה־5 לפנה״ס.',
        ),
        c(
          'Israel Finkelstein, JSOT 32.4',
          '2008',
          'Challenges the Persian-period wall attribution, proposing a Hasmonean date for the tower and adjacent fortifications.',
          'ישראל פינקלשטיין, כתב עת לחקר המקרא 32.4',
          '2008',
          'חולק על הייחוס לימי פרס ומציע תיארוך חשמונאי למגדל ולביצורים הסמוכים.',
        ),
        c(
          'Nechemyah',
          '3:15–27; 6:15',
          'Primary Tanach description of the 52-day wall restoration and the towers along the eastern ridge.',
          'נחמיה',
          'ג׳, ט״ו–כ״ז; ו׳, ט״ו',
          'תיאור התנ״ך לבניית החומה בחמישים ושניים יום ולמגדלים שלאורך הרכס המזרחי.',
        ),
      ],
      reconciliationEn:
        'Because excavators and scholars debate Persian vs. Hasmonean dating, the wall attribution stays flagged as tentative archaeological context; the nearby 2008 Shlomit seal with pagan altar iconography is kept text-only.',
      reconciliationHe:
        'בשל המחלוקת המחקרית בין תיארוך פרסי לחשמונאי, ייחוס החומה מוצג כהקשר ארכאולוגי מסויג בלבד; חותם ״שלומית״ הנושא סמל אלילי מוצג בתיעוד טקסטואלי בלבד.',
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Excavation documents the masonry; Persian vs. Hasmonean attribution is debated, and the 2008 pagan-motif seal is excluded from visuals.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. החפירה מתעדת את הנדבכים; הייחוס לימי פרס או לחשמונאים שנוי במחלוקת, וחותם שנת 2008 הנושא סמל אלילי אינו מוצג חזותית.',
    }),
  },
  {
    ...arch({
      id: 'givati_persian_yehud',
      era: 'bayis_sheni_ezra',
      titleEn: 'Givati Persian-Period Yehud Strata · Archaeological Context',
      titleHe: 'שכבות יהד מן התקופה הפרסית בחניון גבעתי · הקשר ארכאולוגי',
      dimensionEn: '5th–4th c. BCE administrative strata · Attic ware & Yehud stamps',
      dimensionHe: 'שכבות מנהל מהמאות ה־5–4 לפנה״ס · כלי אטיקה וטביעות יהד',
      summaryEn:
        'Excavations directed by Yiftah Shalev and Yuval Gadot (Israel Antiquities Authority and Tel Aviv University, 2018–2025) at the Givati Parking Lot revealed Persian-period Yehud administrative strata featuring imported Attic fine ware, stamped Yehud jar handles, and civic architecture along the Tyropoeon slope, illuminating Jerusalem’s post-exilic administrative revival (Ezra 2; Nechemyah 7:4, 11:1–2). Text-only note: a 2019 small ceramic vessel fragment depicting the foreign figure Bes is documented strictly in text and excluded from all 3D visuals.',
      summaryHe:
        'חפירות יפתח שלו ויובל גדות (רשות העתיקות ואוניברסיטת תל אביב, 2018–2025) בחניון גבעתי חשפו שכבות מנהל מפחוות יהד מהמאות ה־5–4 לפנה״ס, ובהן כלי חרס מיובאים מאטיקה, טביעות חותם של ״יהד״ ושרידי מבנה ציבורי במדרון הגיא המרכזי. ממצאים אלה מאירים את התאוששות ירושלים בראשית שיבת ציון (עזרא ב׳; נחמיה ז׳, ד׳; י״א, א׳–ב׳). הערה טקסטואלית בלבד: שבר כלי חרס קטן משנת 2019 עם דמות אלילית מצרית (בס) מתועד במלל בלבד ומוצא מכל תצוגה חזותית.',
      cites: [
        c(
          'IAA & Tel Aviv University, Givati Excavations (Shalev & Gadot)',
          '2018–2025',
          'Reports Persian-period Yehud administrative strata, imported Attic pottery, and Yehud stamped storage jars west of the City of David ridge.',
          'רשות העתיקות ואוניברסיטת תל אביב, חפירות גבעתי (שלו וגדות)',
          '2018–2025',
          'דוחות על שכבות מנהל מיהד הפרסית, כלי יבוא מאטיקה וקנקנים טבועי חותם ״יהד״ ממערב לרכס עיר דוד.',
        ),
        c(
          'Ezra; Nechemyah',
          'Ezra 2; Nechemyah 7:4; 11:1–2',
          'Describes the returning community, sparse initial population inside the city walls, and civic repopulation of Jerusalem.',
          'עזרא ונחמיה',
          'עזרא ב׳; נחמיה ז׳, ד׳; י״א, א׳–ב׳',
          'מתארים את העולים בשיבת ציון, מיעוט היושבים בתוך החומות בתחילה וחיזוק ההתיישבות בירושלים.',
        ),
      ],
      reconciliationEn:
        'Material culture illustrates modest but active Persian-era administration; the 2019 Bes ceramic fragment is strictly omitted from 3D visuals.',
      reconciliationHe:
        'התרבות החומרית ממחישה מנהל פרסי צנוע אך פעיל; שבר הכלי עם הדמות האלילית משנת 2019 אינו מוצג חזותית.',
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Excavated strata provide period background for Shivas Tziyon; foreign cultic imagery (2019 Bes vessel) is strictly text-only.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. השכבות שנחשפו משמשות רקע לתקופת שיבת ציון; ממצא עם דמות אלילית משנת 2019 מתועד בטקסט בלבד.',
    }),
  },
  {
    ...arch({
      id: 'yehud_yrslm_stamp_impressions',
      era: 'bayis_sheni_ezra',
      titleEn: 'Yehud & Yrslm Stamp Impressions · Archaeological Context',
      titleHe: 'טביעות החותם ״יהד״ ו״ירשלם״ · הקשר ארכאולוגי',
      dimensionEn: '582+ Yehud stamps (corpus) · Hasmonean 5-pointed star ירשלם stamps',
      dimensionHe: 'למעלה מ־582 טביעות ״יהד״ · טביעות ״ירשלם״ עם כוכב מחומש מהתקופה החשמונאית',
      summaryEn:
        'Oded Lipschits and David S. Vanderhooft cataloged 582+ Yehud jar-handle stamp impressions spanning the late 6th to 2nd centuries BCE across the Persian province of Yehud, substantially expanded by 2020–2023 IAA excavations at Mordot Arnona (over 120 Yehud and earlier royal impressions). In the 2nd century BCE Hasmonean period, Efrat Bocher and Oded Lipschits documented ~100 five-pointed star stamps inscribed ירשלם (Yrslm) between the rays, marking a transition to sovereign Jerusalem taxation and Temple-era administration.',
      summaryHe:
        'עודד ליפשיץ ודויד ונדר־הופט קטלגו למעלה מ־582 טביעות חותם ״יהד״ על ידיות קנקנים מסוף המאה ה־6 ועד המאה ה־2 לפנה״ס ברחבי פחוות יהד, וממצאי רשות העתיקות במורדות ארנונה (2020–2023) הוסיפו למעלה מ־120 טביעות ״יהד״ וטביעות מלכותיות קדומות. לתקופה החשמונאית במאה ה־2 לפנה״ס תיעדו אפרת בוכר ועודד ליפשיץ כ־100 טביעות כוכב מחומש ובהן האותיות ״ירשלם״ בין הקרניים, המעידות על מנהל ירושלמי ריבוני.',
      cites: [
        c(
          'Lipschits & Vanderhooft, The Yehud Stamp Impressions',
          '2011',
          'Corpus cataloging 582+ stamped handles documenting administrative continuity across Persian and early Hellenistic Yehud.',
          'ליפשיץ וונדר־הופט, קורפוס טביעות יהד',
          '2011',
          'קורפוס המתעד למעלה מ־582 ידיות טבועות ורצף מנהלי לאורך התקופה הפרסית וההלניסטית הקדומה.',
        ),
        c(
          'Bocher & Lipschits, Tel Aviv 40; IAA Mordot Arnona',
          '2013; 2020–2023',
          'Publishes the Hasmonean five-pointed star ירשלם impressions and the major Mordot Arnona administrative storage complex.',
          'בוכר וליפשיץ (2013); רשות העתיקות, מורדות ארנונה',
          '2013; 2020–2023',
          'פרסום טביעות ״ירשלם״ החשמונאיות עם כוכב מחומש ומרכז האחסון המנהלי במורדות ארנונה.',
        ),
        c(
          'Ezra; Nechemyah',
          'Ezra 5:8; Nechemyah 5:14–18',
          'Names “Yehud medinta” (province of Yehud) and describes governors’ food allocations and provincial taxation.',
          'עזרא ונחמיה',
          'עזרא ה׳, ח׳; נחמיה ה׳, י״ד–י״ח',
          'מזכירים את ״יהוד מדינתא״ ומתארים את מנגנון המיסים והאספקה של פחוות יהודה.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Stamp corpora map provincial and Hasmonean fiscal administration without altering halachic definitions of Jerusalem’s borders.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. מאגרי הטביעות ממפים את המנהל הפיסקלי ביהד ובימי החשמונאים ואינם משנים את גדרי תחום ירושלים בהלכה.',
    }),
  },
  {
    ...arch({
      id: 'yehud_silver_coins',
      era: 'bayis_sheni_ezra',
      titleEn: 'Yehud Fractional Silver Coins (Text-Only) · Archaeological Context',
      titleHe: 'מטבעות הכסף הזעירים של יהד (תיעוד טקסטואלי בלבד) · הקשר ארכאולוגי',
      dimensionEn: '7–9 mm · 0.17–0.58 g silver fractions · 4th–3rd c. BCE',
      dimensionHe: 'קוטר 7–9 מ״מ · משקל 0.17–0.58 גרם · המאות ה־4–3 לפנה״ס',
      summaryEn:
        'Cataloged by Haim Gitler, Catharine Lorber, and Jean-Philippe Fontanille (2023), tiny fractional silver coins of Persian and early Hellenistic Yehud (7–9 mm, 0.17–0.58 g) bear Paleo-Hebrew inscriptions including יהד (Yehud), יוחנן הכהן (Yohanan the Priest), and יחזקיה הפחה (Hezekiah the Governor). TEXT-ONLY: No 3D meshes or images of these coins are rendered because their imperial mint dies imitate Athenian owls, facing human heads, and winged lynxes, which fall strictly outside permissible Temple visual iconography.',
      summaryHe:
        'מטבעות כסף זעירים מפחוות יהד מהמאות ה־4–3 לפנה״ס (7–9 מ״מ, 0.17–0.58 גרם), שקוטלגו על ידי חיים גיטלר, קתרין לורבר וז׳אן־פיליפ פונטניל (2023), נושאים כתובות בכתב עברי קדום ובהן ״יהד״, ״יוחנן הכהן״ ו״יחזקיה הפחה״. תיעוד טקסטואלי בלבד: אין להציג מטבעות אלה במודל או באיור משום שתבניות ההטבעה האימפריאליות מחקות ינשופים אתונאיים, דמויות פנים ויצורים מכונפים שאינם הולמים את גבולות התצוגה המקדשית.',
      cites: [
        c(
          'Gitler, Lorber & Fontanille, The Yehud Coinage',
          '2023',
          'Comprehensive die study of 4th–3rd c. BCE silver fractions (0.17–0.58 g) naming Yehud, Yohanan the Priest, and Hezekiah the Governor.',
          'גיטלר, לורבר ופונטניל, מטבעות יהד',
          '2023',
          'מחקר גלופות מקיף של מטבעות הכסף הזעירים (0.17–0.58 גרם) המזכירים את יהד, יוחנן הכהן ויחזקיה הפחה.',
        ),
        c(
          'Nechemyah',
          '12:10–11, 22–23',
          'Genealogy of High Priests in the late Persian period providing historical context for priestly leadership names.',
          'נחמיה',
          'י״ב, י׳–י״א, כ״ב–כ״ג',
          'ייחוס הכהנים הגדולים בשלהי ימי פרס המשמש רקע היסטורי לשמות ההנהגה הכהנית.',
        ),
      ],
      reconciliationEn:
        'Only the epigraphic titles (Yohanan HaKohen, Yechizkiyah HaPechah) are documented here in text; borrowed Hellenistic/Athenian figurative motifs are strictly excluded from visual scenes.',
      reconciliationHe:
        'בתיעוד נמסרים התארים האפיגרפיים בלבד (יוחנן הכהן ויחזקיה הפחה); מוטיבים פיגורטיביים שאולים מהטבעה אתונאית והלניסטית מוצאים לחלוטין מן התצוגה.',
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only (text-only record). Coin legends corroborate administrative titles; borrowed pagan/imperial coin iconography is barred from 3D visuals.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד (רישום טקסטואלי). הכתובות מאששות תארים מנהליים; דימויי המטבע השאולים אינם מוצגים בתלת־ממד.',
    }),
  },
  {
    ...arch({
      id: 'ramat_rachel_persian_garden',
      era: 'bayis_sheni_ezra',
      titleEn: 'Ramat Rachel Persian Garden & Etrog Pollen · Archaeological Context',
      titleHe: 'הגן הפרסי ברמת רחל ואבקני האתרוג · הקשר ארכאולוגי',
      dimensionEn: '372 Yehud stamps (~57.5% of corpus) · 5th–4th c. BCE garden plaster',
      dimensionHe: '372 טביעות ״יהד״ (כ־57.5% מן הקורפוס) · טיח גן מהמאות ה־5–4 לפנה״ס',
      summaryEn:
        'Joint excavations by Oded Lipschits, Yuval Gadot, and Manfred Oeming at Ramat Rachel (commonly identified with Beis HaKerem, Nechemyah 3:14) yielded 372 Yehud stamp impressions (~57.5% of the classic corpus), marking it as a primary Persian-period administrative estate. In 2013, archaeobotanist Dafna Langgut extracted fossilized pollen from 5th–4th century BCE hydraulic garden plaster, identifying the earliest known archaeological evidence of etrog (Citrus medica) in Eretz Yisrael alongside Lebanon cedar and ornamental orchard flora.',
      summaryHe:
        'חפירות עודד ליפשיץ, יובל גדות ומנפרד אמינג ברמת רחל (המזוהה בידי רבים עם בית הכרם, נחמיה ג׳, י״ד) הניבו 372 טביעות ״יהד״ (כ־57.5% מן הקורפוס הקלאסי) והבליטו את האתר כמרכז מנהלי מרכזי בפחוות יהד. בשנת 2013 הפיקה החוקרת דפנה לנגוט אבקנים מאובנים מטיח תעלות הגן מהמאות ה־5–4 לפנה״ס, וזיהתה את העדות הארכאולוגית הקדומה ביותר לאתרוג בארץ ישראל לצד ארז הלבנון וצמחי בוסתן.',
      cites: [
        c(
          'Langgut, Gadot, Porat & Lipschits, Tel Aviv 40',
          '2013',
          'Reports fossilized Citrus medica (etrog) and Cedrus libani pollen sealed inside 5th–4th c. BCE garden plaster at Ramat Rachel.',
          'לנגוט, גדות, פורת וליפשיץ, כתב עת תל אביב 40',
          '2013',
          'מדווח על אבקני אתרוג וארז הלבנון החתומים בטיח בריכות הגן מהמאות ה־5–4 לפנה״ס ברמת רחל.',
        ),
        c(
          'Vayikra; Nechemyah',
          'Vayikra 23:40; Nechemyah 3:14',
          'Torah command of pri eitz hadar (etrog, per Chazal) and reference to the district of Beis HaKerem.',
          'ויקרא ונחמיה',
          'ויקרא כ״ג, מ׳; נחמיה ג׳, י״ד',
          'מצוות פרי עץ הדר (אתרוג לפי חז״ל) ואזכור פלך בית הכרם.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Palynology attests early etrog cultivation in Judea; halachic identification of pri eitz hadar rests on Torah she-be’al peh.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. מחקר האבקנים מעיד על גידול אתרוגים קדום ביהודה; זיהוי פרי עץ הדר נקבע במסורת תורה שבעל פה.',
    }),
  },
  {
    ...arch({
      id: 'elephantine_wadi_daliyeh_papyri',
      era: 'bayis_sheni_ezra',
      titleEn: 'Elephantine & Wadi Daliyeh Papyri · Archaeological Context',
      titleHe: 'אגרות יב ובולות ואדי דליה · הקשר ארכאולוגי',
      dimensionEn: 'AP 30–32 (Nov 25, 407 BCE; P. Berlin 13495) · WD 22 bulla',
      dimensionHe: 'אגרות יב 30–32 (25 בנובמבר 407 לפנה״ס; פפירוס ברלין 13495) · בולה 22 מואדי דליה',
      summaryEn:
        'Aramaic letters AP 30–32 from Elephantine in Egypt (dated November 25, 407 BCE; P. Berlin 13495) address Bagohi, governor of Yehud, reporting that an earlier appeal sent to Yohanan the High Priest in Jerusalem and the sons of Sanballat (Delaiah and Shelemiah) received no reply—crucially confirming that Yohanan REFUSED to endorse the unauthorized, non-halachic shrine in Egypt. Parallel epigraphy from Wadi Daliyeh includes bulla WD 22 reading [לדל]יהו בן [סנ]אבלט (“[belonging to Delai]ah son of [San]ballat”). Text-only note: Greek mythological figurative signet bullae found in Wadi Daliyeh are strictly excluded from 3D visuals.',
      summaryHe:
        'אגרות ארמיות מיב שבמצרים (מספרים 30–32, מתוארכות ל־25 בנובמבר 407 לפנה״ס; פפירוס ברלין 13495) פונות לבגוהי פחת יהודה ומציינות שפנייה קודמת אל יוחנן הכהן הגדול בירושלים ואל בני סנבלט (דליהו ושלמיהו) נותרה ללא מענה — עדות היסטורית לכך שיוחנן סירב לאשר מקדש חיצוני שאינו על פי ההלכה. מקבילה אפיגרפית מואדי דליה היא בולה 22 הקוראת ״[לדל]יהו בן [סנ]אבלט״. הערה טקסטואלית בלבד: בולות חותם יווניות מיתולוגיות שנמצאו באותה מערה מוצאות מכל תצוגה חזותית.',
      cites: [
        c(
          'Elephantine Papyri AP 30–32 (P. Berlin 13495)',
          '407 BCE',
          'Aramaic petitions naming Yohanan the High Priest, Bagohi, and the sons of Sanballat; documents Jerusalem’s refusal to support an illicit shrine.',
          'פפירוסי יב 30–32 (פפירוס ברלין 13495)',
          '407 לפנה״ס',
          'אגרות בארמית המזכירות את יוחנן הכהן הגדול, בגוהי ובני סנבלט; מעידות על סירוב ירושלים לתמוך במזבח אסור.',
        ),
        c(
          'Wadi Daliyeh Samaria Papyri & Bulla WD 22',
          '4th c. BCE',
          'Preserves the Hebrew patronymic “[Delai]ah son of [San]ballat”; accompanying Greek mythological signets are excluded visually.',
          'פפירוסי ואדי דליה ובולה 22',
          'המאה ה־4 לפנה״ס',
          'משמרת את השם העברי ״[לדל]יהו בן [סנ]אבלט״; חותמות פיגורטיביים יווניים נלווים אינם מוצגים חזותית.',
        ),
        c(
          'Nechemyah',
          '12:22–23; 13:28',
          'Names Yohanan in the priestly line and records friction with Sanballat’s household.',
          'נחמיה',
          'י״ב, כ״ב–כ״ג; י״ג, כ״ח',
          'מזכיר את יוחנן בשושלת הכהונה ואת המתיחות מול בית סנבלט.',
        ),
      ],
      reconciliationEn:
        'The Elephantine colony was halachically non-normative (Devarim 12 central sanctuary law); its letters matter strictly as external witness to Yohanan’s name and Jerusalem’s refusal to sanction a rival altar.',
      reconciliationHe:
        'המקדש ביב היה מנוגד להלכת מקום הבחירה (דברים י״ב); חשיבות האגרות היא כעדות חיצונית לשם יוחנן הכהן הגדול ולסירוב ירושלים להעניק לגיטימציה לבמה זרה.',
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Non-halachic Elephantine worship is never endorsed, and Wadi Daliyeh Greek figurative signets are strictly barred from 3D visuals.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. הפולחן הלא־הלכתי ביב אינו מאושר לעולם, ובולות פיגורטיביות יווניות מואדי דליה אינן מוצגות בתלת־ממד.',
    }),
  },
  {
    ...arch({
      id: 'mattityahu_antigonus_menorah_coin',
      era: 'bayis_sheni_ezra',
      titleEn: 'Mattityahu Antigonus Menorah & Shulchan Coin · Archaeological Context',
      titleHe: 'מטבע המנורה והשולחן של מתתיהו אנטיגונוס · הקשר ארכאולוגי',
      dimensionEn: '14–17 mm · 1.1–2.04 g bronze prutah · 40–37 BCE (TJC 41 / Hendin 1168)',
      dimensionHe: 'קוטר 14–17 מ״מ · משקל 1.1–2.04 גרם · פרוטת נחושת · 40–37 לפנה״ס',
      summaryEn:
        'Struck by the final Hasmonean ruler and Kohen Gadol, Mattityahu Antigonus (40–37 BCE), this rare bronze prutah (TJC 41 / Hendin 1168; 14–17 mm, 1.1–2.04 g) provides the earliest known depiction showing BOTH the seven-branched Menorah and the Shulchan (Table of Showbread) with stacked Lechem HaPanim columns, inscribed מתתיה כהן גדול alongside a Greek royal legend. Strictly an archaeological witness: it is NOT a halachic ruling on Menorah branch curvature (cf. straight diagonal branches in Rashi and Rambam vs. curved branches in Ibn Ezra).',
      summaryHe:
        'פרוטת נחושת נדירה שהוטבעה בידי מתתיהו אנטיגונוס, אחרון מלכי וכהני בית חשמונאי (40–37 לפנה״ס; 14–17 מ״מ, 1.1–2.04 גרם), המשמרת את התיאור הקדום ביותר הידוע של שני כלי הקודש יחד: המנורה בעלת שבעת הקנים והשולחן עם עמודי לחם הפנים. הכתובת העברית קוראת ״מתתיה כהן גדול״ לצד כתובת יוונית מלכותית. ממצא זה הוא עדות ארכאולוגית בלבד ואינו מכריע להלכה בעניין זווית קני המנורה (כנגד שיטת רש״י והרמב״ם בקנים ישרים לעומת שיטת אבן עזרא).',
      cites: [
        c(
          'Meshorer, Treasury of Jewish Coins / Hendin',
          'TJC 41 / Hendin 1168',
          'Numismatic catalog of the 40–37 BCE bronze coin combining Menorah and Shulchan imagery with “Mattityah Kohen Gadol” legend.',
          'משורר, אוצר מטבעות היהודים; הנדין',
          'מספר 41 / 1168',
          'קטלוג נומיסמטי של פרוטת הנחושת משנים 40–37 לפנה״ס המאחדת מנורה ושולחן עם הכיתוב ״מתתיה כהן גדול״.',
        ),
        c(
          'Rambam, Hilchos Beis HaBechirah; Rashi on Shmos',
          'Rambam 3:1–10; Shmos 25:32',
          'Primary halachic descriptions of the Menorah with straight diagonal branches, unaffected by numismatic shorthand.',
          'רמב״ם, הלכות בית הבחירה; רש״י על שמות',
          'רמב״ם ג׳, א׳–י׳; שמות כ״ה, ל״ב',
          'המקורות ההלכתיים הראשיים לקני המנורה הישרים, שאינם נדחים מפני קיצור אמנותי במטבע.',
        ),
      ],
      reconciliationEn:
        'A tiny 15 mm bronze die cannot serve as a precise blueprint for branch geometry, tripod base, or goblet placement; Chazal and Rishonim govern all halachic vessel forms.',
      reconciliationHe:
        'גלופת נחושת זעירה של 15 מ״מ אינה משמשת שרטוט מדויק לזווית הקנים, לבסיס או לגביעים; חז״ל והראשונים קובעים את צורת הכלים.',
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Earliest paired witness to Menorah and Shulchan; strictly NOT a halachic ruling on curved vs. straight Menorah branches.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. עדות חזותית קדומה למנורה ולשולחן; אינה הכרעה הלכתית במחלוקת על קנים מעוגלים או ישרים.',
    }),
  },
  {
    ...arch({
      id: 'kishle_hasmonean_first_wall_2025',
      era: 'bayis_sheni_ezra',
      titleEn: 'Kishle Hasmonean First Wall (Dec 2025) · Archaeological Context',
      titleHe: 'החומה הראשונה החשמונאית בקישלה (דצמבר 2025) · הקשר ארכאולוגי',
      dimensionEn: '>40 m length × ~5 m thick · bossed ashlar masonry',
      dimensionHe: 'אורך למעלה מ־40 מ׳ · עובי כ־5 מ׳ · אבני גזית עם שוליים מסותתים',
      summaryEn:
        'In December 2025, Israel Antiquities Authority directors Amit Re’em and Marion Zindel announced a landmark exposure beneath the Tower of David Kishle compound: a >40 m long, ~5 m thick segment of the Hasmonean First Wall constructed of dressed bossed ashlars and systematically razed down to a uniform level in antiquity. Scholars link the deliberate dismantling to the siege settlement between Yochanan Hyrcanus I and Antiochus VII Sidetes (Josephus, Antiquities 13.236–247, c. 134 BCE) or later Herodian leveling.',
      summaryHe:
        'בדצמבר 2025 הודיעו חופרי רשות העתיקות עמית ראם ומריון זינדל על חשיפה פורצת דרך במתחם הקישלה שבמגדל דוד: קטע באורך למעלה מ־40 מ׳ ובעובי כ־5 מ׳ של החומה הראשונה מימי החשמונאים, בנוי אבני גזית מסותתות ונהרס באופן שיטתי ואחיד כבר בעת העתיקה. החוקרים קושרים את הפירוק להסכם המצור שבין יוחנן הורקנוס הראשון לאנטיוכוס השביעי (יוסף בן מתתיהו, קדמוניות היהודים י״ג, 236–247, סביב 134 לפנה״ס), או ליישור שטח מאוחר יותר בימי הורדוס.',
      cites: [
        c(
          'Israel Antiquities Authority (Re’em & Zindel), Kishle Excavation',
          'Dec 2025',
          'Reports the >40 m × ~5 m bossed-ashlar Hasmonean First Wall segment systematically dismantled in antiquity.',
          'רשות העתיקות (ראם וזינדל), חפירות הקישלה',
          'דצמבר 2025',
          'מדווח על קטע החומה הראשונה (מעל 40 מ׳ אורך, כ־5 מ׳ עובי) מאבני גזית חשמונאיות שפורק באופן שיטתי בעת העתיקה.',
        ),
        c(
          'Josephus, Antiquities',
          '13.236–247',
          'Recounts Antiochus VII Sidetes’s siege of Jerusalem and the dismantling of the city wall battlements under Hyrcanus I.',
          'יוסף בן מתתיהו, קדמוניות היהודים',
          'י״ג, 236–247',
          'מתאר את מצור אנטיוכוס השביעי על ירושלים ואת פירוק שיני החומה בימי הורקנוס הראשון.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Physical wall foundations and systematic razing are documented; exact date of dismantling (Hyrcanus I treaty vs. Herod) remains under study.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. יסודות החומה והפירוק השיטתי מתועדים; מועד הפירוק המדויק (הסכם הורקנוס או ימי הורדוס) עודנו במחקר.',
    }),
  },
  {
    ...arch({
      id: 'givati_seleucid_acra_chanukah',
      era: 'bayis_sheni_ezra',
      titleEn: 'Givati Seleucid Akra & Roof Tiles (Chanukah) · Archaeological Context',
      titleHe: 'מצודת החקרא הסלאוקית ורעפי אנטיוכוס (חנוכה) · הקשר ארכאולוגי',
      dimensionEn: '~4 × 20 m bastion & glacis · oldest Greek ceramic roof tiles in Eretz Yisrael',
      dimensionHe: 'מגדל כ־4 על 20 מ׳ וחלקלקה · רעפי החרס היווניים הקדומים בארץ ישראל',
      summaryEn:
        'In 2015, IAA excavators Doron Ben-Ami and Yana Tchekhanovets uncovered at Givati Parking Lot a massive Seleucid fortification (~4 × 20 m tower base, glacis, bronze arrowheads, lead sling bullets, and stamped Rhodian handles), identifying it with the Akra fortress of Antiochus IV Epiphanes dismantled by the Hasmoneans (Megillas Ta’anis 23 Iyar). In December 2023, excavators reported 16 fragments of Greek-style ceramic roof tiles—the oldest known in Eretz Yisrael—associated with that garrison. Text-only note: sling bullets bearing Poseidon tridents and Seleucid deity coins are barred from 3D visuals.',
      summaryHe:
        'בשנת 2015 חשפו חופרי רשות העתיקות דורון בן עמי ויאנה צ׳חנוביץ בחניון גבעתי ביצור סלאוקי מרשים (בסיס מגדל של כ־4 על 20 מ׳, חלקלקה, ראשי חץ מברונזה, קליעי עופרת וידיות אמפורות רודיות) וזיהו אותו עם מצודת החקרא של אנטיוכוס הרביעי שנפלה בידי החשמונאים (מגילת תענית, כ״ג באייר). בדצמבר 2023 דווח על 16 שברי רעפי חרס בסגנון יווני — הקדומים ביותר שנמצאו בארץ ישראל — המיוחסים לאותו חיל מצב. הערה טקסטואלית בלבד: קליעי עופרת עם קלשון אלילי ומטבעות אלים סלאוקיים אינם מוצגים חזותית.',
      cites: [
        c(
          'IAA (Ben-Ami & Tchekhanovets), Givati Akra; Ceramic Roof Tiles',
          '2015; Dec 2023',
          'Documents the Seleucid bastion, glacis, munitions, and 16 Antiochus IV-era Greek roof tile fragments; pagan-symbol bullets excluded visually.',
          'רשות העתיקות (בן עמי וצ׳חנוביץ), חקרא ורעפים',
          '2015; דצמבר 2023',
          'מתעד את המגדל הסלאוקי, החלקלקה, כלי הנשק ו־16 שברי הרעפים היווניים מימי אנטיוכוס הרביעי; קליעים בעלי סמלים אליליים אינם מוצגים חזותית.',
        ),
        c(
          'Megillas Ta’anis; Bavli Shabbos',
          '23 Iyar; Shabbos 21b',
          'Records the removal of the Akra garrison and the primary Chazal account of the Chanukah rededication.',
          'מגילת תענית; בבלי שבת',
          'כ״ג באייר; שבת כ״א ע״ב',
          'מציין את פינוי מצודת החקרא ואת סיפור חנוכה הראשוני בדברי חז״ל.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Excavation illuminates Chanukah-era Jerusalem; exact Akra site debates persist, and Poseidon-trident bullets or Seleucid deity coins are excluded visually.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. החפירה מאירה את ירושלים של ימי חנוכה; מיקום החקרא המדויק עודנו נידון, וקליעים ומטבעות בעלי סמלים אליליים אינם מוצגים בתלת־ממד.',
    }),
  },
  {
    ...arch({
      id: 'hasmonean_mount_baris_aqueduct',
      era: 'bayis_sheni_ezra',
      titleEn: 'Hasmonean Mount, Baris & Northern Aqueduct · Archaeological Context',
      titleHe: 'הר הבית החשמונאי, הבירה ואמת המים הצפונית · הקשר ארכאולוגי',
      dimensionEn: '~80 m rock-cut aqueduct · NW Baris fortress · SE straight-joint seam',
      dimensionHe: 'אמה חצובה באורך כ־80 מ׳ · מצודת הבירה בצפון־מערב · תפר הנדבכים הדרום־מזרחי',
      focusAmos: view([-335, 36, -390], [-250, -6, -260], 56),
      summaryEn:
        'Pre-Herodian architectural phases show a southern Hasmonean extension of the Temple Mount platform meeting Herod’s later masonry at the Eastern Wall “Straight Joint” (cross-linked to eastern_wall_straight_joint, ~32 m north of the SE corner). On the northwest ridge stood the Hasmonean fortress known as Baris / HaBirah (Nechemyah 2:8; Mishnah Middos 1:9), predecessor to Herod’s Antonia. Running beneath the western/northern edge, Dan Bahat documented an ~80 m Hasmonean rock-cut aqueduct leading into the precinct that was severed when Herod built his expanded northern retaining wall.',
      summaryHe:
        'שלבי בנייה קדם־הרודיאניים משמרים הרחבה דרומית חשמונאית של הר הבית הפוגשת את בניית הורדוס בתפר האנכי שבכותל המזרחי (ראו התפר האנכי בכותל המזרחי, כ־32 מ׳ מצפון לפינה הדרום־מזרחית). בפינה הצפון־מערבית עמדה מצודת הבירה החשמונאית (נחמיה ב׳, ח׳; מידות א׳, ט׳), שקדמה לאנטוניה של הורדוס. במנהרות הכותל תיעד דן בהט אמת מים חצובה חשמונאית באורך כ־80 מ׳ שנכנסה למתחם ונותקה עם הקמת הכותל הצפוני המורחב של הורדוס.',
      cites: [
        c(
          'Dan Bahat, The Jerusalem Western Wall Tunnel',
          '2013',
          'Records the ~80 m rock-cut Hasmonean aqueduct severed by Herod’s northern Temple Mount expansion.',
          'דן בהט, מנהרת הכותל המערבי',
          '2013',
          'מתעד את האמה החשמונאית החצובה (כ־80 מ׳) שנקטעה על ידי הרחבת הורדוס בצפון ההר.',
        ),
        c(
          'Nechemyah; Mishnah Middos',
          'Nechemyah 2:8; Middos 1:9',
          'Names HaBirah near the Temple Mount as context for the northwestern stronghold (distinct from the 500 × 500 amah sacred square).',
          'נחמיה ומשנה מידות',
          'נחמיה ב׳, ח׳; מידות א׳, ט׳',
          'מזכירים את הבירה הסמוכה להר הבית כרקע למצודה הצפון־מערבית (במובחן משטח הקודש של 500 על 500 אמה).',
        ),
      ],
      reconciliationEn:
        'Cross-linked with eastern_wall_straight_joint. The Hasmonean expansion and Baris are archaeological phases of the retaining enclosure, never overriding the 500 × 500 amah halachic square.',
      reconciliationHe:
        'מקושר לתפר האנכי בכותל המזרחי. ההרחבה החשמונאית והבירה הן שלבי בינוי במתחם הקירות ואינן משנות את מידת 500 על 500 אמה ההלכתית.',
      certaintyLevel: 'reconstruction',
      certaintyEn:
        'Archaeological context only. Severed aqueduct and straight-joint seam are documented; exact Baris wall plans remain reconstructed.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. האמה שנקטעה והתפר האנכי מתועדים; מתאר מצודת הבירה המדויק משוחזר.',
    }),
  },
  {
    ...arch({
      id: 'hasmonean_jerusalem_jasons_mikvaos',
      era: 'bayis_sheni_ezra',
      titleEn: 'Hasmonean Tower, Jason’s Tomb, Mikva’os & Hoard · Archaeological Context',
      titleHe: 'המגדל החשמונאי, קבר יסון, מקוואות ומטמון · הקשר ארכאולוגי',
      dimensionEn: '5 incised Menorahs · ~300 m aqueducts · ~160 Jannaeus coins (Dec 2024)',
      dimensionHe: '5 מנורות חרוטות · כ־300 מ׳ אמות מים · כ־160 מטבעות ינאי (דצמבר 2024)',
      summaryEn:
        'Key Hasmonean-era remains illuminate Second Temple Jerusalem: Nahman Avigad’s Jewish Quarter Hasmonean Tower (“Middle Gate”); Jason’s Tomb in Rehavia (c. 100–75 BCE) bearing five incised seven-branched Menorah sketches; literary and topographical witnesses to the Hasmonean Palace overlooking the Mount; the earliest plastered stepped mikva’os in Jerusalem (Area A) and Jericho—documenting the architectural proliferation of stone-and-plaster baths, NOT claiming the origin of Torah tevilah; Givat HaMatos 2023–2025 IAA exposures (~300 m of Lower/Upper aqueduct stretches); and the December 2024 Jordan Valley hoard of ~160 coins of Alexander Jannaeus.',
      summaryHe:
        'ממצאי ירושלים החשמונאית ממחישים את העיר שלפני הורדוס: המגדל החשמונאי ברובע היהודי (נחמן אביגד, ״השער התיכון״); קבר יסון ברחביה (100–75 לפנה״ס לערך) ובו חמש מנורות בנות שבעה קנים חרוטות; עדות לארמון החשמונאים שצפה אל הר הבית; המקוואות המטויחים המדורגים הקדומים ביותר בירושלים (שטח א׳) וביריחו — המתעדים תפוצה אדריכלית של בריכות אבן מטויחות ואינם טוענים למקור טבילת התורה; כ־300 מ׳ מאמות המים בגבעת המטוס (רשות העתיקות, 2023–2025); ומטמון של כ־160 מטבעות אלכסנדר ינאי בבקעת הירדן (דצמבר 2024).',
      cites: [
        c(
          'Avigad (Jewish Quarter); Rahmani (Jason’s Tomb); Reich (Mikva’os)',
          '1964–2013',
          'Documents the Hasmonean tower, five incised Menorahs in Jason’s Tomb, and the earliest plastered stepped mikva’os.',
          'אביגד (הרובע היהודי); רחמני (קבר יסון); רייך (מקוואות)',
          '1964–2013',
          'מתעד את המגדל החשמונאי, חמש המנורות החרוטות בקבר יסון והמקוואות המטויחים המדורגים הקדומים ביותר.',
        ),
        c(
          'IAA Givat HaMatos Aqueducts; Jordan Valley Hoard',
          '2023–2025; Dec 2024',
          'Reports ~300 m of Lower/Upper aqueduct channels and the ~160-coin Alexander Jannaeus bronze hoard.',
          'רשות העתיקות, גבעת המטוס ומטמון בקעת הירדן',
          '2023–2025; דצמבר 2024',
          'מדווח על כ־300 מ׳ מתוואי האמות התחתונה והעליונה ועל מטמון של כ־160 מטבעות אלכסנדר ינאי.',
        ),
      ],
      reconciliationEn:
        'Early plastered mikva’os reflect when Jews began cutting durable waterproof immersion pools in bedrock, not the legal origin of ritual immersion. Incised sketches at Jason’s Tomb are historical witnesses, not halachic rulings.',
      reconciliationHe:
        'מקוואות האבן המטויחים משקפים שלב בתפוצת מתקנים עמידים ולא את ראשית מצוות הטבילה מן התורה. חריטות קבר יסון הן עדות היסטורית ואינן הכרעה הלכתית.',
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Synthesizes documented Hasmonean sites, aqueducts, and coin finds without replacing halachic mikveh or Menorah standards.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. מרכז אתרים, אמות מים וממצאי מטבע חשמונאיים מבלי להחליף את גדרי המקווה או המנורה בהלכה.',
    }),
  },
  {
    ...arch({
      id: 'qumran_temple_manuscript_witnesses',
      era: 'bayis_sheni_ezra',
      titleEn: 'Qumran Non-Normative Manuscript Witnesses · Archaeological Context',
      titleHe: 'עדויות כתבי קומראן (מקור היסטורי לא־הלכתי) · הקשר ארכאולוגי',
      dimensionEn: '4QMMT · 4Q320–330 Mishmaros · 11Q19 (~8.15 m) · 3Q15 (~2.4 m)',
      dimensionHe: 'מקצת מעשי התורה · משמרות 320–330 · מגילת המקדש (כ־8.15 מ׳) · מגילת הנחושת (כ־2.4 מ׳)',
      summaryEn:
        'Strictly non-normative historical witnesses (never halachic authorities): 4QMMT independently confirms the Second Temple antiquity of debates recorded by Chazal between the Sages and Sadducees (Parah 3:7 on tevul yom for the Red Heifer; Yadayim 4:6–7 on poured streams, nitzok). The 4Q320–330 Mishmaros rosters preserve priestly course names within a sectarian 364-day solar calendar that explicitly diverges from normative halachic Kiddush HaChodesh. The ~8.15 m Temple Scroll (11Q19) presents a sectarian ideal Temple distinct from Middos and Yechezkel. The ~2.4 m Copper Scroll (3Q15) lists subterranean caches of debated historical or legendary character.',
      summaryHe:
        'עדויות היסטוריות לא־נורמטיביות בלבד (ולעולם לא מקור הלכתי): מגילת ״מקצת מעשי התורה״ מאששת את קדמות המחלוקות המתועדות אצל חז״ל בין חכמים לצדוקים (משנה פרה ג׳, ז׳ בטבול יום לפרה אדומה; ידיים ד׳, ו׳–ז׳ בניצוק). מגילות המשמרות (320–330) משמרות שמות משמרות כהונה במסגרת לוח שמש כיתתי בן 364 יום החורג במפורש מן ההלכה של קידוש החודש. מגילת המקדש (כ־8.15 מ׳) מציגה תכנית כיתתית השונה ממידות ומיחזקאל. מגילת הנחושת (כ־2.4 מ׳) מונה מטמונים שטיבם ההיסטורי או האגדי שנוי במחלוקת.',
      cites: [
        c(
          '4QMMT; Mishnah Parah & Yadayim',
          'Parah 3:7; Yadayim 4:6–7',
          'Historical confirmation that disputes over Red Heifer purity and nitzok existed in Second Temple times; Chazal remain normative.',
          'מקצת מעשי התורה; משנה פרה וידיים',
          'פרה ג׳, ז׳; ידיים ד׳, ו׳–ז׳',
          'אישוש היסטורי לקיומן של מחלוקות הטהרה והניצוק בימי בית שני; ההלכה נמסרת על פי חז״ל.',
        ),
        c(
          '4Q320–330; 11Q19 Temple Scroll; 3Q15 Copper Scroll',
          '2nd c. BCE – 1st c. CE',
          'Cataloged strictly as comparative manuscripts; the 364-day calendar and sectarian Temple plan are NOT adopted in the model.',
          'מגילות משמרות 320–330; מגילת המקדש; מגילת הנחושת',
          'המאה ה־2 לפנה״ס – המאה ה־1 לספירה',
          'מתועדות ככתבי יד השוואתיים בלבד; לוח 364 הימים ותכנית המקדש הכיתתית אינם מיושמים בדגם.',
        ),
      ],
      reconciliationEn:
        'Only mainstream Torah, Chazal, and accepted Rishonim govern the 3D Sanctuary, calendar, and Avodah. Qumran scrolls are cited purely as historical witnesses confirming Second Temple terminology and disputes.',
      reconciliationHe:
        'רק התורה, חז״ל והראשונים המוסכמים קובעים את המקדש, הלוח והעבודה בדגם. כתבי קומראן נזכרים כעדויות היסטוריות בלבד למושגי התקופה ולמחלוקותיה.',
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Non-normative sectarian manuscripts are kept strictly text-only and never override Chazal, Kiddush HaChodesh, or Mishnah Middos.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. מגילות כיתתיות לא־נורמטיביות נותרות כתיעוד טקסטואלי ואינן גוברות על חז״ל, קידוש החודש או מסכת מידות.',
    }),
  },
  {
    ...arch({
      id: 'mount_gerizim_hyrcanus_21_kislev',
      era: 'bayis_sheni_ezra',
      titleEn: 'Mount Gerizim Destruction (21 Kislev, Text-Only) · Archaeological Context',
      titleHe: 'חורבן מתחם הר גריזים (כ״א בכסלו, טקסט בלבד) · הקשר ארכאולוגי',
      dimensionEn: '96 × 98 m precinct · 400+ inscriptions · razed c. 111–110 BCE',
      dimensionHe: 'מתחם של 96 על 98 מ׳ · למעלה מ־400 כתובות · נחרב סביב 111–110 לפנה״ס',
      summaryEn:
        'Yitzhak Magen’s 1982–2006 excavations atop Mount Gerizim uncovered a ~96 × 98 m Samaritan sacred precinct, over 400 Aramaic, Hebrew, and Greek votive inscriptions, and a massive burned destruction layer dated to c. 111–110 BCE—corroborating Yochanan Hyrcanus I’s campaign recorded in Josephus (Antiquities 13.254–256). Chazal keep a “Day of Mount Gerizim”: Megillas Ta’anis gives it as 21 Kislev, while the Baraisa in Bavli Yoma 69a gives 25 Teves and explains it by the meeting of Shimon HaTzaddik and Alexander, not by Hyrcanus. Historians often link the day to Hyrcanus’s campaign. TEXT-ONLY: No architectural model or visual depiction of the rival cultic site is rendered.',
      summaryHe:
        'חפירות יצחק מגן בהר גריזים בשנים 1982–2006 חשפו מתחם שומרוני של כ־96 על 98 מ׳, למעלה מ־400 כתובות נדבה בארמית, עברית ויוונית ושכבת שריפה וחורבן רחבה המתוארכת לסביבות 111–110 לפנה״ס. הממצא מאשש את מסעו של יוחנן הורקנוס הראשון המתואר אצל יוסף בן מתתיהו (קדמוניות י״ג, 254–256). בדברי חז״ל נזכר ״יום הר גריזים״: במגילת תענית הוא כ״א בכסלו, ובברייתא שבבבלי יומא ס״ט ע״א הוא כ״ה בטבת, ושם הוא מתפרש על פגישת שמעון הצדיק ואלכסנדר מוקדון ולא על הורקנוס. חוקרים רבים קושרים את היום למסע הורקנוס. תיעוד טקסטואלי בלבד: אין מציגים שחזור חזותי של המתחם המתחרה.',
      cites: [
        c(
          'Yitzhak Magen, Mount Gerizim Excavations',
          '1982–2006; Vol. I–II',
          'Documents the 96 × 98 m enclosure, 400+ inscriptions, and c. 111–110 BCE burn layer from Hyrcanus I’s campaign.',
          'יצחק מגן, חפירות הר גריזים',
          '1982–2006; כרכים א׳–ב׳',
          'מתעד את המתחם (96 על 98 מ׳), למעלה מ־400 הכתובות ושכבת השריפה מסביבות 111–110 לפנה״ס.',
        ),
        c(
          'Megillas Ta’anis; Bavli Yoma',
          '21 Kislev (Megillas Ta’anis); 25 Teves (Yoma 69a)',
          'The “Day of Mount Gerizim”. The Gemara tells how Shimon HaTzaddik met Alexander, who gave the Kusim into the hands of Israel, and that Israel then ploughed over Mount Gerizim.',
          'מגילת תענית; בבלי יומא',
          'כ״א בכסלו (מגילת תענית); כ״ה בטבת (יומא ס״ט ע״א)',
          '״יום הר גריזים״. הגמרא מספרת כיצד יצא שמעון הצדיק לקראת אלכסנדר מוקדון, שמסר את הכותים בידי ישראל, וישראל חרשו את הר גריזים.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only (text-only record). Rival cultic architecture is strictly omitted from 3D visuals; recorded solely as historical background to the “Day of Mount Gerizim” (21 Kislev in Megillas Ta’anis, 25 Teves in Yoma 69a).',
      certaintyHe:
        'הקשר ארכאולוגי בלבד (רישום טקסטואלי). אין מציגים חזותית את המתחם המתחרה; התיעוד ניתן כרקע היסטורי בלבד ל״יום הר גריזים״ (כ״א בכסלו במגילת תענית, כ״ה בטבת ביומא ס״ט ע״א).',
    }),
  },

  // =========================================================================
  // BAYIS SHENI — HERODIAN & LATE SECOND TEMPLE (17 entries)
  // =========================================================================
  {
    ...arch({
      id: 'daka_leyah_seal',
      era: 'bayis_sheni',
      titleEn: 'Daka Le-Yah Aramaic Clay Seal · Archaeological Context',
      titleHe: 'חותם החומר הארמי ״דכא ליה״ · הקשר ארכאולוגי',
      dimensionEn: '~20 mm diameter · clay token/bulla · Robinson’s Arch drain',
      dimensionHe: 'קוטר כ־20 מ״מ · אסימון/טביעת חומר · תעלת הניקוז בקשת רובינסון',
      summaryEn:
        'Recovered in December 2011 by IAA excavators Eli Shukron and Ronny Reich from the main Second Temple drainage channel near Robinson’s Arch, this ~20 mm Aramaic clay seal/button bears two lines reading דכא / ליה (“Pure to Hashem”). It strongly evokes the four Temple chotamos (seals/tokens) overseen by Ahijah and used to requisition libations and meal-offerings (Mishnah Shekalim 5:1–4). Scholars cautiously propose two readings: either a purity certification seal for sacrificial supplies or a pre-paid Temple purchase token.',
      summaryHe:
        'בחודש דצמבר 2011 חשפו אלי שוקרון ורוני רייך (רשות העתיקות) בתעלת הניקוז המרכזית שליד קשת רובינסון אסימון חומר ארמי שקוטרו כ־20 מ״מ ועליו שתי שורות: ״דכא / ליה״ (טהור לה׳). הממצא מזכיר באופן בולט את ארבעת חותמות המקדש המתוארות במשנה שקלים ה׳, א׳–ד׳, שבהן השתמשו לרכישת נסכים ומנחות. החוקרים מציעים שני פירושים זהירים: חותמת כשרות וטהרה למצרכי הקודש, או שובר תשלום מקדמי לצורכי המקדש.',
      cites: [
        c(
          'IAA (Shukron & Reich), Robinson’s Arch Drain Announcement',
          'Dec 2011',
          'Documents the ~20 mm Aramaic clay impression reading דכא / ליה from pre-70 CE fill inside the Tyropoeon drain.',
          'רשות העתיקות (שוקרון ורייך), תעלת קשת רובינסון',
          'דצמבר 2011',
          'מתעד את טביעת החומר הארמית (כ־20 מ״מ) ״דכא / ליה״ ממילוי שקדם לשנת 70 לספירה בתעלת הגיא המרכזי.',
        ),
        c(
          'Mishnah Shekalim',
          '5:1–4',
          'Lists the four Temple seals (עגל, זכר, גדי, חוטא) used to redeem nesachim and avoid handling coins inside the supply booths.',
          'משנה שקלים',
          'ה׳, א׳–ד׳',
          'מונה את ארבעת חותמות המקדש ששימשו לקבלת נסכים ומנחות בלשכת החותמות.',
        ),
      ],
      reconciliationEn:
        'Whether functioning as a purity stamp or a prepaid libation token, the artifact illuminates Temple bureaucracy without claiming to be one of the exact four seals named in Shekalim 5:3.',
      reconciliationHe:
        'בין ששימש כחותם טהרה ובין כשובר לנסכים, הממצא מאיר את מנהל המקדש מבלי לטעון כי הוא עצמו אחד מארבעת החותמות המנויים בשקלים ה׳, ג׳.',
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Inscription and findspot are documented; purity-stamp vs. voucher function remains a scholarly proposal.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. הכתובת ומקום הממצא מתועדים; תפקידו כחותם טהרה או כשובר הוא הצעה מחקרית.',
    }),
  },
  {
    ...arch({
      id: 'qorban_chalk_vessel',
      era: 'bayis_sheni',
      titleEn: 'Qorban Inscribed Chalk Vessel Rim · Archaeological Context',
      titleHe: 'שבר כלי גיר חרוט ״קרבן״ וזוג יונים · הקשר ארכאולוגי',
      dimensionEn: '5.5 × 2.9 cm chalk rim · IAA 1978-2323 (Israel Museum)',
      dimensionHe: 'שפת כלי גיר 5.5 על 2.9 ס״מ · רשות העתיקות 1978-2323 (מוזיאון ישראל)',
      summaryEn:
        'Uncovered in Benjamin Mazar’s 1968 excavation south of the Temple Mount’s southwestern corner and displayed at the Israel Museum (IAA 1978-2323), this 5.5 × 2.9 cm rim fragment from a lathe-turned chalk stone vessel (impervious to tumah under Chazal) is incised with the Hebrew word קרבן (“offering”) above two inverted doves. It provides vivid tangible context for bird offerings (Vayikra 12; Mishnah Kinnim) and Chazal’s halachah on vessels expressly marked qorban (Tosefta Ma’aser Sheni 5:1).',
      summaryHe:
        'בחפירות בנימין מזר בשנת 1968 מדרום לפינה הדרום־מערבית של הר הבית נחשף שבר שפת כלי גיר חרוט (5.5 על 2.9 ס״מ; רשות העתיקות 1978-2323, מוצג במוזיאון ישראל). על גבי כלי האבן — שאינו מקבל טומאה על פי חז״ל — חרוטה המילה העברית ״קרבן״ ומעליה שתי יונים הפוכות. הממצא ממחיש באופן מוחשי את קרבנות העוף (ויקרא י״ב; משנה קינים) ואת דין כלים המסומנים במילה ״קרבן״ (תוספתא מעשר שני ה׳, א׳).',
      cites: [
        c(
          'Israel Museum / B. Mazar Excavation, IAA 1978-2323',
          '1968',
          'Chalk stone vessel rim (5.5 × 2.9 cm) inscribed קרבן with two incised doves beneath the SW Temple Mount corner.',
          'מוזיאון ישראל / חפירות בנימין מזר, 1978-2323',
          '1968',
          'שבר שפת כלי גיר (5.5 על 2.9 ס״מ) חרוט ״קרבן״ וזוג יונים מהפינה הדרום־מערבית של הר הבית.',
        ),
        c(
          'Vayikra; Tosefta Ma’aser Sheni',
          'Vayikra 12:6–8; Tosefta 5:1',
          'Context for dove/pigeon offerings (Kinnim) and the halachic status of vessels labeled “qorban.”',
          'ויקרא ותוספתא מעשר שני',
          'ויקרא י״ב, ו׳–ח׳; תוספתא ה׳, א׳',
          'רקע לקרבנות יונים ובני יונה (קינים) ולדין כלי שמצוין עליו ״קרבן״.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Inscription and vessel fragment are verified; exact original use (consecrated bird vessel vs. votive marking) is interpretive.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. הכתובת ושבר הכלי מאומתים; שימושו המקורי המדויק (לקרבן עוף או לסימון הקדש) מוצע כהערכה.',
    }),
  },
  {
    ...arch({
      id: 'nikanor_ossuary_inscription',
      era: 'bayis_sheni',
      titleEn: 'Nikanor Ossuary Inscription · Archaeological Context',
      titleHe: 'כתובת גלוסקמת ניקנור אלכסא · הקשר ארכאולוגי',
      dimensionEn: '78 × 28 × 31 cm limestone ossuary · BM 126395 (Mt. Scopus, 1902)',
      dimensionHe: 'גלוסקמת אבן גיר 78 על 28 על 31 ס״מ · המוזיאון הבריטי 126395 (הר הצופים, 1902)',
      summaryEn:
        'Discovered in 1902 in a monumental rock-cut tomb on Mount Scopus and now in the British Museum (BM 126395), this 78 × 28 × 31 cm carved limestone ossuary bears a bilingual inscription: Greek commemorating “the bones of the sons of Nikanor the Alexandrian, who made the doors,” paired with Hebrew square script reading נקנר אלכסא (“Nikanor Aleksa”). It offers remarkable extrabiblical epigraphic context alongside the famous bronze doors of Sha’ar Nikanor brought from Alexandria (Mishnah Middos 2:3; Bavli Yoma 38a).',
      summaryHe:
        'גלוסקמת אבן גיר מפוארת (78 על 28 על 31 ס״מ) שנחשפה בשנת 1902 במערת קבורה בהר הצופים ושמורה במוזיאון הבריטי (126395). על הגלוסקמה חרוטה כתובת דו־לשונית: ביוונית נזכרות ״עצמות בני ניקנור האלכסנדרוני שעשה את הדלתות״, ובעברית בכתב מרובע: ״נקנר אלכסא״. הממצא מעניק עדות אפיגרפית נדירה לצד סיפור נס דלתות הנחושת של שער ניקנור שהועלו מאלכסנדריה (משנה מידות ב׳, ג׳; בבלי יומא ל״ח ע״א).',
      cites: [
        c(
          'British Museum, BM 126395 (Nikanor Ossuary)',
          '1902 (CIIP I.1, 98)',
          'Bilingual Greek and Hebrew ossuary (78 × 28 × 31 cm) naming “Nikanor the Alexandrian who made the doors” and נקנר אלכסא.',
          'המוזיאון הבריטי, 126395 (גלוסקמת ניקנור)',
          '1902',
          'גלוסקמה דו־לשונית (78 על 28 על 31 ס״מ) המזכירה את ניקנור האלכסנדרוני ״שעשה את הדלתות״ ואת ״נקנר אלכסא״.',
        ),
        c(
          'Mishnah Middos; Bavli Yoma',
          'Middos 2:3; Yoma 38a',
          'Describes the lustrous bronze doors of Sha’ar Nikanor transported from Alexandria to Jerusalem.',
          'משנה מידות ובבלי יומא',
          'מידות ב׳, ג׳; יומא ל״ח ע״א',
          'מתארים את דלתות הנחושת המבהיקות של שער ניקנור שהובאו מאלכסנדריה לירושלים.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Ossuary and inscription are authenticated; scholarly identification with the donor family of Sha’ar Nikanor is widely accepted as historical context.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. הגלוסקמה והכתובת מאומתות; הזיהוי עם משפחת תורם שער ניקנור מקובל כהקשר היסטורי.',
    }),
  },
  {
    ...arch({
      id: 'simon_builder_ossuary',
      era: 'bayis_sheni',
      titleEn: 'Simon “Builder of the Sanctuary” Ossuary · Archaeological Context',
      titleHe: 'גלוסקמת ״סמונ בנה הכלה״ · הקשר ארכאולוגי',
      dimensionEn: '59 × 28 × 33 cm limestone ossuary · IAA 1968-441 (Israel Museum)',
      dimensionHe: 'גלוסקמת אבן גיר 59 על 28 על 33 ס״מ · רשות העתיקות 1968-441 (מוזיאון ישראל)',
      summaryEn:
        'Excavated by Vassilios Tzaferis in 1968 at Giv’at HaMivtar in northern Jerusalem (Israel Museum, IAA 1968-441), this 59 × 28 × 33 cm limestone ossuary is incised in square Hebrew script with סמונ בנה הכלה (“Simon, builder of the Sanctuary”). It offers poignant human context for the skilled artisans and priests trained in masonry for Herod’s renovation (Bava Basra 4a; Josephus, Antiquities 15.11.2), though an ossuary epitaph alone cannot establish his exact guild rank.',
      summaryHe:
        'בחפירות וסיליוס צפייריס בשנת 1968 בגבעת המבתר בצפון ירושלים נחשפה גלוסקמת אבן גיר (59 על 28 על 33 ס״מ; רשות העתיקות 1968-441, מוזיאון ישראל) ועליה כתובת עברית בכתב מרובע: ״סמונ בנה הכלה״ (שמעון בונה ההיכל). הממצא מעניק ממד אנושי חי לבנאים ולאומנים שהוכשרו לעבודות הבנייה של בית המקדש בימי הורדוס (בבא בתרא ד׳ ע״א; קדמוניות היהודים ט״ו, 11.2), אף שכתובת קבורה לבדה אינה קובעת את דרגתו המדויקת.',
      cites: [
        c(
          'V. Tzaferis, IEJ 20 / Israel Museum IAA 1968-441',
          '1968–1970',
          'Documents the 59 × 28 × 33 cm ossuary from Giv’at HaMivtar inscribed סמונ בנה הכלה.',
          'צפייריס, כתב עת לחקר ארץ ישראל 20 / מוזיאון ישראל',
          '1968–1970',
          'מתעד את הגלוסקמה (59 על 28 על 33 ס״מ) מגבעת המבתר עם הכתובת ״סמונ בנה הכלה״.',
        ),
        c(
          'Bavli Bava Basra; Josephus, Antiquities',
          'Bava Basra 4a; Ant. 15.11.2',
          'Background on Herod’s rebuilding of the Sanctuary and the training of skilled priestly and artisan builders.',
          'בבלי בבא בתרא; קדמוניות היהודים',
          'בבא בתרא ד׳ ע״א; קדמוניות ט״ו, 11.2',
          'רקע לבניית הורדוס ולהכשרת בנאים ואומנים לעבודות הקודש.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Ossuary is verified; whether “builder of the Sanctuary” denotes a master mason, priestly craftsman, or family epithet remains open.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. הגלוסקמה מאומתת; האם הכינוי ״בנה הכלה״ מציין בנאי בכיר, אומן כהן או תואר משפחתי נותר פתוח.',
    }),
  },
  {
    ...arch({
      id: 'paris_akeson_pavement_stone',
      era: 'bayis_sheni',
      titleEn: 'Paris Son of Akeson Pavement Plaque · Archaeological Context',
      titleHe: 'כתובת תרומת הריצוף של פאריס בן אקסון · הקשר ארכאולוגי',
      dimensionEn: '21 × 27 × 12 cm stone plaque · 18/17 BCE (Hecht Museum, IAA 1986-338)',
      dimensionHe: 'לוח אבן 21 על 27 על 12 ס״מ · 18/17 לפנה״ס (מוזיאון הכט, 1986-338)',
      summaryEn:
        'Recovered during Benjamin Mazar’s excavations south of the Temple Mount and published by Benjamin Isaac (IEJ 1983; Hecht Museum, IAA 1986-338), this 21 × 27 × 12 cm limestone plaque records in Greek a pavement donation made by “Paris son of Akeson, of Rhodes,” explicitly dated to the twentieth year of Herod (18/17 BCE)—coinciding precisely with the height of the Temple Mount expansion. It illustrates diaspora philanthropy supporting the courts and approaches (cf. Mishnah Shekalim 4:2–4).',
      summaryHe:
        'לוח אבן גיר (21 על 27 על 12 ס״מ; מוזיאון הכט, רשות העתיקות 1986-338) שנמצא בחפירות בנימין מזר מדרום להר הבית ופורסם בידי בנימין איזק (1983). הכתובת היוונית מתעדת תרומה לריצוף מאת ״פאריס בן אקסון מרודוס״ ומתוארכת במפורש לשנה העשרים למלכות הורדוס (18/17 לפנה״ס) — בדיוק בשיא תנופת ההרחבה והפיתוח של הר הבית. הממצא ממחיש את השתתפות יהודי התפוצות באחזקת הרחבות והמבואות (משנה שקלים ד׳, ב׳–ד׳).',
      cites: [
        c(
          'B. Isaac, Israel Exploration Journal 33 (IAA 1986-338)',
          '1983',
          'Publishes the 21 × 27 × 12 cm plaque recording the Year 20 of Herod (18/17 BCE) paving benefaction by Paris son of Akeson.',
          'בנימין איזק, כתב עת לחקר ארץ ישראל 33 (1986-338)',
          '1983',
          'מפרסם את הלוח (21 על 27 על 12 ס״מ) המתעד את תרומת הריצוף בשנה העשרים להורדוס (18/17 לפנה״ס) מאת פאריס בן אקסון.',
        ),
        c(
          'Mishnah Shekalim',
          '4:2–4',
          'Discusses funding of Jerusalem’s walls, courts, and civic repairs from Temple treasury surplus.',
          'משנה שקלים',
          'ד׳, ב׳–ד׳',
          'דנה במימון תחזוקת חומות ירושלים, העזרות והעבודות הציבוריות משירי הלשכה.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Dated plaque is authenticated; exact courtyard or stoa where the donated pavement lay cannot be fixed.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. הלוח המתוארך מאומת; לא ניתן לקבוע בוודאות באיזו רחבה או סטיו הונח הריצוף.',
    }),
  },
  {
    ...arch({
      id: 'theodotus_synagogue_inscription',
      era: 'bayis_sheni',
      titleEn: 'Theodotus Synagogue Inscription · Archaeological Context',
      titleHe: 'כתובת בית הכנסת של תיאודוטוס · הקשר ארכאולוגי',
      dimensionEn: '~75 × 41 cm limestone slab · pre-70 CE (Rockefeller Museum)',
      dimensionHe: 'לוח אבן גיר כ־75 על 41 ס״מ · קודם ל־70 לספירה (מוזיאון רוקפלר)',
      summaryEn:
        'Excavated by Raymond Weill in 1913 in the City of David and displayed at the Rockefeller Museum, this ~75 × 41 cm pre-70 CE Greek limestone dedicatory slab records that Theodotus son of Vettenus—a priest and archisynagogos whose father and grandfather held the same office—built the synagogue expressly “for the reading of the Torah and teaching of the commandments,” together with a pilgrim hostel, guest chambers, and water installations (cisterns and mikva’os) for travelers from abroad. Offers vivid epigraphic background alongside Bavli Kesubos 105a on pre-70 CE Jerusalem synagogues.',
      summaryHe:
        'לוח הקדשה מאבן גיר (כ־75 על 41 ס״מ; מוזיאון רוקפלר) שנחשף בשנת 1913 בידי ריימון וייל בעיר דוד ותוארך ללפני חורבן הבית. הכתובת היוונית מציינת כי תיאודוטוס בן וטנוס, כהן וראש בית כנסת בן בנו של ראש בית כנסת, בנה את בית הכנסת ״לקריאת התורה וללימוד המצוות״, והוסיף אכסניה, חדרי אירוח ומיתקני מים (בורות ומקוואות) לעולי רגל הבאים מן התפוצות. עדות מובהקת לצד דברי בבלי כתובות ק״ה ע״א על ריבוי בתי הכנסת בירושלים שלפני החורבן.',
      cites: [
        c(
          'R. Weill Excavation (1913), Rockefeller Museum (CIIP I.1, 9)',
          'Pre-70 CE',
          '~75 × 41 cm Greek plaque naming Theodotus, priest and archisynagogos, Torah study hall, pilgrim hostel, and water facilities.',
          'חפירת וייל (1913), מוזיאון רוקפלר',
          'לפני 70 לספירה',
          'לוח כ־75 על 41 ס״מ המזכיר את תיאודוטוס הכהן וראש בית הכנסת, לימוד תורה, אכסניה לעולי רגל ומיתקני מים.',
        ),
        c(
          'Bavli Kesubos',
          '105a',
          'Records the abundance of synagogues and houses of study operating in Jerusalem before 70 CE.',
          'בבלי כתובות',
          'ק״ה ע״א',
          'מתעד את ריבוי בתי הכנסת ובתי המדרש שפעלו בירושלים קודם חורבן בית שני.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Inscription is securely pre-70 CE; exact walls of the vanished synagogue complex are unexcavated or destroyed.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. הכתובת קודמת בוודאות לשנת 70 לספירה; קירות בית הכנסת עצמו לא שרדו בשלמותם.',
    }),
  },
  {
    ...arch({
      id: 'caesarea_mishmaros_plaque',
      era: 'bayis_sheni',
      titleEn: 'Caesarea 24 Mishmaros Marble Plaque · Archaeological Context',
      titleHe: 'כתובת עשרים וארבע משמרות הכהונה מקיסריה · הקשר ארכאולוגי',
      dimensionEn: '3 gray marble fragments · ~2.4–2.5 cm thick · 3rd–4th c. CE',
      dimensionHe: '3 שברי שיש אפור · עובי כ־2.4–2.5 ס״מ · המאות ה־3–4 לספירה',
      summaryEn:
        'Discovered by Michael Avi-Yonah at Caesarea Maritima in 1962 (Israel Museum), three gray marble fragments (~2.4–2.5 cm thick) belong to a 3rd–4th century CE synagogue memorial plaque preserving the Hebrew list of the 24 priestly Mishmaros courses (Divrei HaYamim I 24; Bavli Taanis 27a), together with their post-Churban Galilee settlement towns and liturgical epithets. Although inscribed after 70 CE, it stands as dramatic witness to the enduring memory of the Second Temple weekly service rotation.',
      summaryHe:
        'בשנת 1962 חשף מיכאל אבי־יונה בקיסריה שלושה שברי לוח שיש אפור (עובי כ־2.4–2.5 ס״מ; מוצגים במוזיאון ישראל) משרידי כתובת זיכרון בבית כנסת מן המאות ה־3–4 לספירה. השברים משמרים את רשימת עשרים וארבע משמרות הכהונה בעברית (דברי הימים א׳ כ״ד; בבלי תענית כ״ז ע״א), בצירוף עיירות המגורים של הכהנים בגליל לאחר החורבן וכינוייהם הפייטניים. אף שחקיקתה מאוחרת לשנת 70 לספירה, היא עדות מרשימה לרציפות זיכרון סדרי המשמרות.',
      cites: [
        c(
          'M. Avi-Yonah, IEJ 12 (Israel Museum)',
          '1962',
          'Publishes the three gray marble fragments (~2.4–2.5 cm thick) listing priestly courses and their Galilean towns.',
          'מיכאל אבי־יונה, כתב עת לחקר ארץ ישראל 12 (מוזיאון ישראל)',
          '1962',
          'מפרסם את שלושת שברי השיש האפור (כ־2.4–2.5 ס״מ) המונים משמרות כהונה ועיירות בגליל.',
        ),
        c(
          'Divrei HaYamim I; Bavli Taanis',
          'I Chron. 24:7–18; Taanis 27a',
          'Primary Torah/Tanach and Chazal rosters of the 24 weekly priestly Mishmaros rotating in the Temple.',
          'דברי הימים א׳ ובבלי תענית',
          'כ״ד, ז׳–י״ח; תענית כ״ז ע״א',
          'המקורות הראשיים בתנ״ך ובחז״ל לסדר עשרים וארבע המשמרות ששירתו בבית המקדש.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Post-70 CE synagogue plaque memorializing Second Temple service rosters; halachic order follows Divrei HaYamim I 24 and Chazal.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. לוח זיכרון מאוחר לחורבן המשמר את זכר המשמרות; סדר המשמרות נקבע בדברי הימים א׳ כ״ד ובחז״ל.',
    }),
  },
  {
    ...arch({
      id: 'great_revolt_shekels_2025_coin',
      era: 'bayis_sheni',
      titleEn: 'Great Revolt Shekels & Year Four Coin (2025) · Archaeological Context',
      titleHe: 'שקלי המרד הגדול ומטבע ״שנת ארבע״ (2025) · הקשר ארכאולוגי',
      dimensionEn: 'Shekel 13.5–14.2 g · Half-Shekel 6.7–7.0 g · Year 4 bronze (2025)',
      dimensionHe: 'שקל 13.5–14.2 גרם · חצי שקל 6.7–7.0 גרם · מטבע שנת ארבע (2025)',
      summaryEn:
        'During the Great Revolt (66–70 CE), Jerusalem’s mint struck pure silver Shekels (שקל ישראל, 13.5–14.2 g, 22–22.5 mm) and Half-Shekels (חצי השקל, 6.7–7.0 g, 19–20 mm) bearing a chalice, triple pomegranate branch, and “Jerusalem the Holy.” In July–August 2025, the IAA Davidson Center / Temple Mount excavation (Yuval Baruch, Filip Vukosavović, and Esther Rakow-Mellet) published a Year Four (69/70 CE) bronze coin reading לגאלת ציון (“For the Redemption of Zion”) with a lulav and two esrogim. VISUAL GUARDRAIL: Pagan Tyrian half-shekels depicting Melqart and an eagle are strictly BARRED from all 3D models and visuals under Art. II.',
      summaryHe:
        'במהלך המרד הגדול (66–70 לספירה) הוטבעו בירושלים מטבעות כסף טהור: שקלים (״שקל ישראל״, 13.5–14.2 גרם, 22–22.5 מ״מ) וחצאי שקלים (״חצי השקל״, 6.7–7.0 גרם, 19–20 מ״מ) מעוטרים בגביע, שלושה רימונים והכיתוב ״ירושלים הקדושה״. ביולי–אוגוסט 2025 פרסמו חוקרי רשות העתיקות במרכז דוידסון (יובל ברוך, פיליפ ווקוסאבוביץ׳ ואסתר רקוב־מלט) מטבע נחושת מ״שנת ארבע״ (69/70 לספירה) עם הכתובת ״לגאלת ציון״, לולב ושני אתרוגים. כלל חזותי מחייב: שקלים צוריים בעלי דמויות מלקרת והנשר אסורים לחלוטין בתלת־ממד.',
      cites: [
        c(
          'Meshorer (TJC) / Hendin; IAA Davidson Center Release',
          '66–70 CE; July–Aug 2025',
          'Catalogs Great Revolt silver Shekels/Half-Shekels and the 2025 “Year Four / Redemption of Zion” bronze coin.',
          'משורר והנדין; הודעת רשות העתיקות, מרכז דוידסון',
          '66–70 לספירה; יולי–אוגוסט 2025',
          'מקטלג את שקלי הכסף וחצאי השקל של המרד ואת מטבע הנחושת ״שנת ארבע – לגאלת ציון״ משנת 2025.',
        ),
        c(
          'Shmos; Mishnah Shekalim',
          'Shmos 30:13; Shekalim 1–2',
          'Primary source for the annual Machatzis HaShekel tax; Tyrian silver standards are mentioned historically without depicting pagan Tyrian imagery.',
          'שמות ומשנה שקלים',
          'שמות ל׳, י״ג; שקלים א׳–ב׳',
          'המקור למצוות מחצית השקל השנתית; אזכור תקן הכסף הצורי הוא היסטורי בלבד וללא כל תצוגה אלילית.',
        ),
      ],
      reconciliationEn:
        'Only the aniconic Jewish Revolt coinage (chalice, pomegranates, lulav, esrogim) is permitted visually; Tyrian shekels bearing Melqart and eagle iconography are strictly excluded.',
      reconciliationHe:
        'רק מטבעות המרד חסרי הדמויות (גביע, רימונים, לולב ואתרוגים) מותרים חזותית; שקלים צוריים עם דמות מלקרת והנשר מוצאים לחלוטין.',
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Revolt coins and the 2025 Year Four bronze are verified; Tyrian pagan half-shekels are strictly barred from 3D visuals.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. מטבעות המרד ומטבע ״שנת ארבע״ משנת 2025 מאומתים; חצאי שקל צוריים אליליים אסורים בתלת־ממד.',
    }),
  },
  {
    ...arch({
      id: 'hananiah_jerusalem_column',
      era: 'bayis_sheni',
      titleEn: 'Hananiah “MiYerushalayim” Column Drum · Archaeological Context',
      titleHe: 'חולית העמוד של ״חנניה בר דודלוס מירושלים״ · הקשר ארכאולוגי',
      dimensionEn: '~80 cm high × ~47.5 cm diameter · Binyanei HaUma (IAA, 2018)',
      dimensionHe: 'גובה כ־80 ס״מ · קוטר כ־47.5 ס״מ · בנייני האומה (רשות העתיקות, 2018)',
      summaryEn:
        'Excavated in 2018 by IAA director Danit Levy at Binyanei HaUma (site of Jerusalem’s western potter’s quarter), this ~80 × 47.5 cm dressed limestone column drum carries an Aramaic-square Hebrew inscription reading חנניה בר דודלוס מירושלים (“Hananiah son of Dodalos from Jerusalem”)—the oldest known stone inscription preserving the full plene spelling of Jerusalem with a yod. The extramural workshop zone aligns strikingly with the halachic prohibition against pottery kilns inside the walls of Jerusalem (Bava Kamma 82b).',
      summaryHe:
        'בשנת 2018 חשפה חופרת רשות העתיקות דנית לוי בחפירות בנייני האומה (רובע הקדרים שממערב לעיר) חולית עמוד מאבן גיר (גובה כ־80 ס״מ, קוטר כ־47.5 ס״מ) ועליה כתובת עברית־ארמית: ״חנניה בר דודלוס מירושלים״. זוהי הכתובת הקדומה ביותר באבן המשמרת את הכתיב המלא ״ירושלים״ עם האות יו״ד. מיקום סדנאות הקדרות מחוץ לחומה הולם את האיסור ההלכתי להקים כבשני חרס בתוך תחומי ירושלים (בבא קמא פ״ב ע״ב).',
      cites: [
        c(
          'IAA (Danit Levy), Binyanei HaUma Excavation',
          '2018',
          'Documents the ~80 × 47.5 cm inscribed column drum bearing the earliest stone plene spelling מירושלים.',
          'רשות העתיקות (דנית לוי), חפירות בנייני האומה',
          '2018',
          'מתעד את חולית העמוד (כ־80 על 47.5 ס״מ) המשמרת את הכתיב המלא הקדום ביותר באבן: ״מירושלים״.',
        ),
        c(
          'Bavli Bava Kamma',
          '82b',
          'States that no pottery kilns may be operated inside Jerusalem because of smoke and ritual considerations.',
          'בבלי בבא קמא',
          'פ״ב ע״ב',
          'קובע שאין עושים כבשנות בתוך ירושלים מפני העשן וכבוד העיר.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Column drum inscription and potter’s quarter are documented; secondary reuse context of the drum leaves its original building uncertain.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. הכתובת ורובע הקדרים מתועדים; שימושה המשני של החוליה משאיר את המבנה המקורי בלתי ידוע.',
    }),
  },
  {
    ...arch({
      id: 'ophel_herodian_sundial',
      era: 'bayis_sheni',
      titleEn: 'Ophel Miniature Herodian Sundial · Archaeological Context',
      titleHe: 'שעון השמש הזעיר מן העופל · הקשר ארכאולוגי',
      dimensionEn: '~5 × 5 cm concave limestone pocket dial · Hecht Museum (1972)',
      dimensionHe: 'אבן גיר קעורה כ־5 על 5 ס״מ · מוזיאון הכט (1972)',
      summaryEn:
        'Unearthed in Benjamin Mazar’s 1972 Ophel excavations south of the Temple Mount and housed at the Hecht Museum, this miniature ~5 × 5 cm concave limestone pocket sundial features carved rosettes, radial hour lines, and an incised seven-branched Menorah on its reverse. It offers engaging period context for tracking Temple service hours (Mishnah Tamid 3:2; Yoma 3:1–2), while remaining strictly an archaeological witness rather than a halachic instrument or Menorah ruling.',
      summaryHe:
        'בחפירות בנימין מזר בעופל בשנת 1972 נמצא שעון שמש זעיר מאבן גיר קעורה (כ־5 על 5 ס״מ; מוצג במוזיאון הכט), מעוטר ברוזטות ובקווי שעות רדיאליים, ועל צדו האחורי חרוטה מנורת שבעה קנים. הממצא מעניק רקע מוחשי למעקב אחר זמני עבודת המקדש (משנה תמיד ג׳, ב׳; יומא ג׳, א׳–ב׳), אך נותר עדות ארכאולוגית בלבד ואינו מכשיר הלכתי או הכרעה בצורת המנורה.',
      cites: [
        c(
          'B. Mazar Ophel Excavation / Hecht Museum',
          '1972',
          'Miniature ~5 × 5 cm concave sundial with hour lines, rosettes, and an incised seven-branched Menorah.',
          'חפירת בנימין מזר בעופל / מוזיאון הכט',
          '1972',
          'שעון שמש קעור זעיר (כ־5 על 5 ס״מ) עם קווי שעות, רוזטות ומנורת שבעה קנים חרוטה.',
        ),
        c(
          'Mishnah Tamid; Mishnah Yoma',
          'Tamid 3:2; Yoma 3:1–2',
          'Describes announcing daybreak for the morning Tamid; halachic zmanim rely on sky observation rather than portable dials.',
          'משנה תמיד ויומא',
          'תמיד ג׳, ב׳; יומא ג׳, א׳–ב׳',
          'מתארות את ההכרזה על עלות השחר לתמיד של שחר; קביעת הזמן ההלכתי נשענה על ראיית פני השמים.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Pocket sundial is authenticated; whether it belonged to a priest or civic official is unknown, and its incised Menorah is not a halachic ruling.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. שעון השמש מאומת; זהות בעליו אינה ידועה וחריטת המנורה שבו אינה הכרעה הלכתית.',
    }),
  },
  {
    ...arch({
      id: 'churban_70ce_siege_finds',
      era: 'bayis_sheni',
      titleEn: '70 CE Churban Siege & Drain Finds · Archaeological Context',
      titleHe: 'ממצאי מצור וחורבן שנת 70 לספירה · הקשר ארכאולוגי',
      dimensionEn: '~60 cm gladius · ~80 ballista stones · Burnt House weight · 2023 receipt',
      dimensionHe: 'חרב באורך כ־60 ס״מ · כ־80 אבני בליסטרה · משקולת ״דבר קתרס״ · קבלה משנת 2023',
      summaryEn:
        'Multiple excavations preserve the stark physical horizon of the 70 CE destruction: (1) inside the Pilgrimage Road drain (IAA 2011), a plain ~60 cm iron Roman gladius in its leather scabbard, intact refugee cooking pots, and an incised five-branched Menorah etching; (2) at the Russian Compound Third Wall breach (IAA 2016), ~80 limestone Roman ballista stones; (3) in Avigad’s Burnt House, an iron spear and stone weight inscribed דבר קתרס (“[of] Bar Kathros,” cf. Bavli Pesachim 57a); and (4) along the Pilgrimage Road (May 2023, ’Atiqot 110), a chalk ledger/receipt shard bearing names and numbers. TEXT-ONLY EXCLUSION: The 2016 Mount Zion gold coin bearing Emperor Nero’s portrait is strictly BARRED from 3D visuals under Art. II.',
      summaryHe:
        'כמה חפירות בירושלים חושפות את שכבת החורבן המוחשית של שנת 70 לספירה: (1) בתעלת הניקוז של דרך עולי הרגל (רשות העתיקות, 2011) נמצאו חרב ברזל רומית פשוטה באורך כ־60 ס״מ בתוך נדן עור, סירי בישול שלמים של פליטים וחריטת מנורה בעלת חמישה קנים; (2) במגרש הרוסים ליד פריצת החומה השלישית (2016) נמצאו כ־80 אבני בליסטרה רומיות; (3) בבית השרוף של אביגד נמצאו חנית ברזל ומשקולת אבן ״דבר קתרס״ (רקע לבבלי פסחים נ״ז ע״א); (4) בדרך עולי הרגל (מאי 2023, עתיקות 110) פורסם לוח קבלה חרוט באבן גיר. החרגה חזותית מחייבת: מטבע הזהב עם דיוקן נירון מהר ציון (2016) אסור לחלוטין בתלת־ממד.',
      cites: [
        c(
          'IAA (Pilgrimage Road 2011; Russian Compound 2016; ’Atiqot 110)',
          '2011; 2016; 2023',
          'Documents the ~60 cm gladius, cooking pots, ~80 ballista stones, and May 2023 chalk accounting receipt (Nero coin excluded visually).',
          'רשות העתיקות (דרך עולי הרגל; מגרש הרוסים; עתיקות 110)',
          '2011; 2016; 2023',
          'מתעד את החרב הרומית (כ־60 ס״מ), סירי המסתור, כ־80 אבני בליסטרה וקבלת הגיר משנת 2023 (מטבע נירון אסור חזותית).',
        ),
        c(
          'N. Avigad, Burnt House; Bavli Pesachim',
          '1970; Pesachim 57a',
          'Documents the Bar Kathros stone weight and spear alongside the priestly-family context in Pesachim 57a.',
          'נחמן אביגד, הבית השרוף; בבלי פסחים',
          '1970; פסחים נ״ז ע״א',
          'מתעד את משקולת ״דבר קתרס״ והחנית לצד אזכור בית קתרס בגמרא.',
        ),
      ],
      reconciliationEn:
        'Only plain military artifacts, pottery, and inscribed limestone weights/receipts are modeled; portrait coinage (2016 Mt. Zion Nero aureus) is barred from all visual assets.',
      reconciliationHe:
        'רק כלי נשק פשוטים, כלי חרס ומשקולות או קבלות אבן מותרים להמחשה; מטבעות דיוקן קיסריים (מטבע נירון משנת 2016) מוצאים מכל נכס חזותי.',
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Destruction debris across four Jerusalem sites is verified; the 2016 Nero gold coin is strictly text-only and barred from 3D.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. שרידי החורבן מארבעת האתרים מאומתים; מטבע הזהב של נירון משנת 2016 מופיע בטקסט בלבד ואינו מוצג בתלת־ממד.',
    }),
  },
  {
    ...arch({
      id: 'helene_caiaphas_bethphage_epigraphy',
      era: 'bayis_sheni',
      titleEn: 'Queen Helene, Caiaphas, Bethphage & Titus Pigment · Archaeological Context',
      titleHe: 'מלכת חדייב, קיפא, בית פאגי ופיגמנט שער טיטוס · הקשר ארכאולוגי',
      dimensionEn: 'Louvre AO 5029 · ossuaries · Bethphage ledger · YU 2012 pigment study',
      dimensionHe: 'לובר 5029 · גלוסקמאות · רשימת בית פאגי · מחקר צבע 2012',
      summaryEn:
        'Four notable epigraphic and material witnesses anchor late Second Temple history: (1) Queen Helene of Adiabene’s carved limestone sarcophagus (Louvre AO 5029), inscribed צדה מלכתה (“Tzaddah the Queen”)—context for the golden Nivreshes lamp and Sotah tablet donated in Yoma 3:10; (2) the ornate Caiaphas family ossuary (יהוסף בר קיפא) and the Miriam ossuary naming priestly course Ma’aziah (Divrei HaYamim I 24:18); (3) the Bethphage limestone workers’ ledger recalling priestly suburban administration (Menachos 78b; Sanhedrin 14b); and (4) TEXT-ONLY NOTE: Yeshiva University’s 2012 UV/colorimetric scan of the Arch of Titus relief detected traces of yellow-ochre pigment on the carved Menorah—strictly barring the Roman pagan sea-monster pedestal base from all visuals under Art. II.',
      summaryHe:
        'ארבע עדויות אפיגרפיות וחומריות מעגנות את שלהי ימי הבית השני: (1) ארון הקבורה של הילני המלכה מחדייב (מוזיאון הלובר 5029) הנושא את הכתובת ״צדה מלכתה״ — רקע לנברשת הזהב וטבלת סוטה שתרמה (יומא ג׳, י׳); (2) גלוסקמת משפחת קיפא (״יהוסף בר קיפא״) וגלוסקמת מרים ממשמר מעזיה (דברי הימים א׳ כ״ד, י״ח); (3) כתובת פועלים מבית פאגי (רקע למנחות ע״ח ע״ב וסנהדרין י״ד ע״ב); (4) הערה טקסטואלית בלבד: מחקר צבע של ישיבה יוניברסיטי משנת 2012 זיהה שרידי פיגמנט אוכר־צהוב על תבליט המנורה בשער טיטוס — תוך איסור מוחלט להציג את בסיס מפלצות הים הרומי־אלילי שמתחת למנורה.',
      cites: [
        c(
          'Louvre AO 5029; Caiaphas & Miriam Ossuaries; Bethphage Stone',
          '1st c. CE',
          'Preserves צדה מלכתה, יהוסף בר קיפא, Mishmar Ma’aziah, and the Bethphage Aramaic worker list.',
          'לובר 5029; גלוסקמאות קיפא ומרים; אבן בית פאגי',
          'המאה ה־1 לספירה',
          'משמרים את הכתובות ״צדה מלכתה״, ״יהוסף בר קיפא״, משמר מעזיה ורשימת הפועלים מבית פאגי.',
        ),
        c(
          'Yeshiva University Arch of Titus Digital Restoration Project',
          '2012',
          'Detected yellow-ochre pigment traces on the sculpted Menorah relief; pagan sea-monster base strictly barred from visuals.',
          'פרויקט שער טיטוס, ישיבה יוניברסיטי',
          '2012',
          'זיהה עקבות פיגמנט אוכר־צהוב על תבליט המנורה; בסיס מפלצות הים הרומי־אלילי אסור לחלוטין בתצוגה חזותית.',
        ),
        c(
          'Mishnah Yoma; Divrei HaYamim I; Bavli Menachos',
          'Yoma 3:10; I Chron. 24:18; Menachos 78b',
          'Torah and Chazal background for Queen Helene’s gifts, Ma’aziah, and Bethphage’s proximity to Jerusalem.',
          'משנה יומא; דברי הימים א׳; מנחות',
          'יומא ג׳, י׳; דברי הימים א׳ כ״ד, י״ח; מנחות ע״ח ע״ב',
          'מקורות התנ״ך וחז״ל למתנות הילני המלכה, משמר מעזיה ומעמד בית פאגי.',
        ),
      ],
      reconciliationEn:
        'The Arch of Titus relief is Roman triumphal propaganda; neither its curved branches nor its pagan octagonal sea-monster pedestal governs halachic Menorah geometry.',
      reconciliationHe:
        'תבליט שער טיטוס הוא תבליט ניצחון רומי; לא צורת קניו ולא בסיס מפלצות הים האלילי שבו קובעים את צורת המנורה בהלכה.',
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Epigraphic items are verified; Arch of Titus pigment finding is strictly text-only and its pagan pedestal base is barred from 3D visuals.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. הממצאים האפיגרפיים מאומתים; ממצא הצבע בשער טיטוס נרשם בטקסט בלבד והבסיס האלילי שלו אסור בתלת־ממד.',
    }),
  },
  {
    ...arch({
      id: 'double_gate_herodian_domes',
      era: 'bayis_sheni',
      titleEn: 'Double Gate Carved Herodian Saucer Domes · Archaeological Context',
      titleHe: 'כיפות האבן ההרודיאניות המגולפות בשער הכפול · הקשר ארכאולוגי',
      dimensionEn: 'Monolithic shallow stone domes · vine, star, rosette & scallop relief',
      dimensionHe: 'כיפות אבן מונוליתיות שטוחות · גפנים, כוכבים, רוזטות וקונכיות',
      focusAmos: view([-99, -24, 578], [-99, -12, 512], 50),
      summaryEn:
        'Inside the southern Double Gate (western Sha’arei Chuldah) vestibule survive original Herodian carved monolithic shallow saucer domes documented by Shimon Gibson, David M. Jacobson (1996), and Leen Ritmeyer (2006). Their sumptuous relief repertoire—interlaced vine scrolls, grape clusters, eight-pointed geometric stars, giant rosettes, scalloped shells, and acanthus leaves—is wholly aniconic, illustrating authentic Second Temple architectural ornament along the pilgrim ascent (Mishnah Middos 1:3, 2:2).',
      summaryHe:
        'באולם המבוא הפנימי של השער הכפול (שערי חולדה המערביים) שרדו כיפות אבן הרודיאניות מונוליתיות שטוחות ומגולפות שתועדו בידי שמעון גיבסון, דויד ג׳ייקובסון (1996) ולין ריטמאייר (2006). אוצר העיטורים העשיר — שריגי גפן, אשכולות ענבים, כוכבים גאומטריים מתומנים, רוזטות ענק, קונכיות ועלי אקנתוס — חף לחלוטין מדמויות וממחיש עיטור אדריכלי מקורי מדרך עליית עולי הרגל (משנה מידות א׳, ג׳; ב׳, ב׳).',
      cites: [
        c(
          'Gibson & Jacobson (1996); Ritmeyer, The Quest (2006)',
          'Double Gate vestibule',
          'Architectural drawings and measurements of the original Herodian aniconic carved saucer domes inside the Double Gate.',
          'גיבסון וג׳ייקובסון (1996); ריטמאייר (2006)',
          'מבוא השער הכפול',
          'שרטוטים ומדידות של כיפות האבן ההרודיאניות המגולפות ונטולות הדמויות במבוא השער הכפול.',
        ),
        c(
          'Mishnah Middos',
          '1:3; 2:2',
          'Names the two southern Chuldah Gates through which pilgrims entered and exited Har HaBayis.',
          'משנה מידות',
          'א׳, ג׳; ב׳, ב׳',
          'מזכירה את שני שערי חולדה בדרום שדרכם נכנסו ויצאו עולי הרגל להר הבית.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Surviving Herodian stone carvings are verified directly in situ; upper wall plaster and polychromy are reconstructed.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. תגליפי האבן ההרודיאניים מתועדים במקום עצמו; הטיח העליון וצבעי המקור משוחזרים.',
    }),
  },
  {
    ...arch({
      id: 'golden_gate_lower_arch',
      era: 'bayis_sheni',
      titleEn: 'Golden Gate Lower Buried Arch · Archaeological Context',
      titleHe: 'הקשת התחתונה הקבורה מתחת לשער הרחמים · הקשר ארכאולוגי',
      dimensionEn: '5 massive ashlar voussoirs · below Eastern/Golden Gate (1969)',
      dimensionHe: '5 אבני ראשה כבירות · מתחת לשער המזרחי/שער הרחמים (1969)',
      focusAmos: view([348, 8, -161], [276, -12, -161], 50),
      summaryEn:
        'In April 1969, following a partial ground subsidence outside the Eastern (Golden) Gate, James Fleming photographed five massive, heavily weathered ashlar voussoirs forming the crown of an earlier buried stone arch directly beneath the present gatehouse. Scholars cautiously consider this lower arch a surviving Herodian or earlier gateway substructure aligned with the eastern approach to Har HaBayis (cf. Mishnah Middos 1:3, Sha’ar HaMizrach / Shushan Gate), though the upper visible gate itself dates centuries after 70 CE.',
      summaryHe:
        'באפריל 1969, בעקבות שקיעה מקומית בקרקע שלפני שער הרחמים (הכותל המזרחי), צילם ג׳יימס פלמינג חמש אבני ראשה כבירות ושחוקות היוצרות קשת קדומה קבורה ישירות מתחת לבית השער הקיים. החוקרים בוחנים בזהירות את האפשרות כי הקשת התחתונה היא שריד לתשתית שער הרודיאני או קדום יותר לאורך הגישה המזרחית להר הבית (משנה מידות א׳, ג׳: שער המזרח / שער שושן), אף כי המבנה העליון הגלוי מאוחר במאות שנים לשנת 70 לספירה.',
      cites: [
        c(
          'James Fleming, Biblical Archaeology Review',
          '9:1, 1983 (photo April 1969)',
          'Documents the five massive buried ashlar voussoirs beneath the later Eastern (Golden) Gate superstructure.',
          'ג׳יימס פלמינג, סקירת ארכאולוגיה מקראית',
          '9:1, 1983 (צילום אפריל 1969)',
          'מתעד את חמש אבני הראשה הכבירות שנקברו מתחת למבנה העליון המאוחר של שער הרחמים.',
        ),
        c(
          'Mishnah Middos',
          '1:3',
          'Names the eastern gate of Har HaBayis (Sha’ar HaMizrach / Shushan); exact physical match with the buried arch remains proposed, not proven.',
          'משנה מידות',
          'א׳, ג׳',
          'מונה את שער המזרח של הר הבית (שער שושן); ההתאמה המדויקת לקשת הקבורה היא הצעה זהירה בלבד.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Five buried voussoirs are photographed; attribution to the Herodian Shushan Gate vs. earlier/later rebuilding remains debated.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. חמש אבני הראשה תועדו בצילום; הייחוס לשער שושן ההרודיאני או לשלב אחר נותר שנוי במחלוקת.',
    }),
  },
  {
    ...arch({
      id: 'herodian_architectural_fragments',
      era: 'bayis_sheni',
      titleEn: 'Herodian Royal Stoa & Architectural Fragments · Archaeological Context',
      titleHe: 'שרידי אדריכלות הרודיאניים וסטיו המלכותי · הקשר ארכאולוגי',
      dimensionEn: '~1.45–1.6 m column bases · Corinthian/Ionic capitals · coffered blocks',
      dimensionHe: 'בסיסי עמודים בקוטר כ־1.45–1.6 מ׳ · כותרות קורינתיות ויוניות · גושי תקרה',
      focusAmos: view([-10, 4, 580], [-10, -2, 505], 54),
      summaryEn:
        'Published by Orit Peleg-Barkat (Qedem 57, 2017) from Benjamin Mazar’s excavations and supplemented by the Temple Mount Sifting Project (TMSP), hundreds of fallen Herodian limestone carvings illuminate the splendor of the Royal Stoa and perimeter colonnades (cf. Bavli Sukkah 51b): massive ~1.45–1.6 m column bases, Attic moldings, Corinthian and Ionic capitals, acanthus/rosette friezes, dentils, and deeply carved coffered ceiling blocks. TEXT-ONLY EXCLUSION: The late-2026 TMSP clay bulla depicting Hellenistic Tyche is strictly BARRED from all 3D visuals under Art. II.',
      summaryHe:
        'שרידי אבן הרודיאניים רבים שפורסמו בידי אורית פלג־ברקת (קדם 57, 2017) מחפירות בנימין מזר ומפרויקט סינון העפר מהר הבית מאירים את פאר הסטיו המלכותי והאכסדרות ההיקפיות (בבלי סוכה נ״א ע״ב): בסיסי עמודים מונומנטליים בקוטר כ־1.45–1.6 מ׳, כותרות קורינתיות ויוניות, אפריזי אקנתוס ורוזטות וגושי תקרה משוקעים ומגולפים. החרגה חזותית מחייבת: הבולה ההלניסטית משלהי 2026 הנושאת דמות אלילית (טיכה) אסורה לחלוטין בתלת־ממד.',
      cites: [
        c(
          'O. Peleg-Barkat, Qedem 57; Temple Mount Sifting Project',
          '2017–2026',
          'Catalogs ~1.45–1.6 m Royal Stoa bases, Corinthian/Ionic capitals, friezes, and coffers; late-2026 Tyche bulla strictly excluded visually.',
          'אורית פלג־ברקת, קדם 57; פרויקט סינון העפר',
          '2017–2026',
          'מקטלג בסיסי עמודים (כ־1.45–1.6 מ׳), כותרות קורינתיות ויוניות, אפריזים ותקרות שקועות; בולת טיכה משלהי 2026 מוצאת חזותית.',
        ),
        c(
          'Bavli Sukkah; Josephus, Antiquities',
          'Sukkah 51b; Ant. 15.11.5',
          'Celebrates the beauty of Herod’s rebuilt Temple and describes the quadruple colonnade of the Royal Stoa.',
          'בבלי סוכה; קדמוניות היהודים',
          'סוכה נ״א ע״ב; קדמוניות ט״ו, 11.5',
          'מפליגים ביופי בניין הורדוס ומתארים את ארבע שורות העמודים של הסטיו המלכותי.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Architectural stone fragments are verified; full colonnade heights are reconstructed, and the late-2026 Tyche bulla is strictly barred from 3D visuals.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. שברי האבן האדריכליים מאומתים; גובה האכסדרות השלם משוחזר, ובולת טיכה משלהי 2026 אסורה בתלת־ממד.',
    }),
  },
  {
    ...arch({
      id: 'pools_of_bethesda_aqueducts',
      era: 'bayis_sheni',
      titleEn: 'Pools of Bethesda, High Aqueduct & City Pools · Archaeological Context',
      titleHe: 'בריכות בית חסדא, האמה העליונה ובריכות ירושלים · הקשר ארכאולוגי',
      dimensionEn: 'N: ~53 × 40 m (~21,200 m³) · S: ~47 × 52 m · Mamilla / Hezekiah / Sultan’s',
      dimensionHe: 'צפונית: כ־53 על 40 מ׳ (כ־21,200 מ״ק) · דרומית: כ־47 על 52 מ׳ · ממילא, חזקיהו והסולטאן',
      focusAmos: view([305, 58, -565], [140, -10, -490], 58),
      summaryEn:
        'North of the Temple Mount lay the twin rock-cut reservoirs of Bethesda: the Northern Basin (~53 × 40 m, ~21,200 m³) and the stepped Southern Basin (~47 × 52 m, >13 m deep) interpreted by archaeologists as an immense pilgrim purification/reservoir system. Post-135 CE Hadrianic Asclepieion cultic ruins are strictly omitted from pre-70 CE visuals. Completing Jerusalem’s hydrological belt were the Wadi el-Biar High-Level Aqueduct and the major external pools: Mamilla (~89 × 62 m), Hezekiah’s (~73 × 43 m), and Sultan’s (~169 × 67 m), contextualizing Mishnah Shekalim 4:2 on maintaining the city’s water supply.',
      summaryHe:
        'מצפון להר הבית שכנו בריכות בית חסדא הכפולות החצובות בסלע: הבריכה הצפונית (כ־53 על 40 מ׳, נפח כ־21,200 מ״ק) והבריכה הדרומית המדורגת (כ־47 על 52 מ׳, עומק למעלה מ־13 מ׳), המפורשות כמערך אגירה וטהרה ענק לעולי הרגל. שרידי הפולחן ההדריאני של אסקלפיוס שלאחר 135 לספירה מושמטים לחלוטין מתצוגת בית שני. את מערכת המים משלימות האמה העליונה (ואדי אל־ביאר) והבריכות החיצוניות הגדולות: ממילא (כ־89 על 62 מ׳), חזקיהו (כ־73 על 43 מ׳) והסולטאן (כ־169 על 67 מ׳) — כרקע למשנה שקלים ד׳, ב׳ על תחזוקת מי ירושלים.',
      cites: [
        c(
          'Gibson (Bethesda); Mazar (Jerusalem Aqueducts)',
          '2002; 2011',
          'Surveyed dimensions of the twin Bethesda basins, Wadi el-Biar High-Level Aqueduct, and external reservoirs; Hadrianic Asclepieion excluded.',
          'גיבסון (בית חסדא); מזר (אמות ירושלים)',
          '2002; 2011',
          'מידות שתי בריכות בית חסדא, האמה העליונה והמאגרים החיצוניים; מתחם אסקלפיוס ההדריאני אינו מוצג.',
        ),
        c(
          'Mishnah Shekalim',
          '4:2',
          'Mentions maintaining Jerusalem’s water channel (amat ha-mayim) from Temple treasury funds.',
          'משנה שקלים',
          'ד׳, ב׳',
          'מזכירה את תחזוקת אמת המים של ירושלים מכספי שירי הלשכה.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Reservoir footprints are surveyed; post-135 CE Hadrianic Asclepieion structures are deliberately omitted from Second Temple views.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. מתאר המאגרים נמדד בשטח; מבני הפולחן ההדריאניים שלאחר שנת 135 לספירה הושמטו במכוון.',
    }),
  },
  {
    ...arch({
      id: 'second_temple_ashlar_quarries_walls',
      era: 'bayis_sheni',
      titleEn: 'Second Temple Quarries, Third Wall & Antonia Scarp · Archaeological Context',
      titleHe: 'מחצבות הגזית, החומה השלישית ומצוק אנטוניה · הקשר ארכאולוגי',
      dimensionEn: '~3,500 m² quarry (2024) · 12.15 m monolith · ~9.75 m Antonia scarp',
      dimensionHe: 'מחצבת כ־3,500 מ״ר (2024) · עמוד באורך 12.15 מ׳ · מצוק אנטוניה כ־9.75 מ׳',
      focusAmos: view([-345, 22, -555], [-290, -10, -490], 54),
      summaryEn:
        'Jerusalem’s monumental limestone engineering is preserved across five benchmark sites: (1) the August 2024 IAA Har Hotzvim quarry (~3,500 m², directed by Michael Chernin and Lara Shilov), yielding giant drafted slabs (~2.5 × 1.2 × 0.4 m) alongside intact chalk vessels; (2) the Ramat Shlomo quarry; (3) the unfinished 12.15 m monolithic column in the Russian Compound; (4) Agrippa I’s Third Wall (41–44 CE) including the 2016 siege breach; and (5) the Antonia Fortress’s NW rock-cut bedrock scarp (~9.75 m exposed vertical face). Echoes off-site stone dressing (Melachim I 6:7; Rambam, Beis HaBechirah 1:13).',
      summaryHe:
        'הנדסת האבן המונומנטלית של ירושלים נחשפת בחמישה אתרי מפתח: (1) מחצבת הענק בהר חוצבים (רשות העתיקות, אוגוסט 2024; מיכאל צ׳רנין ולרה שילוב) המשתרעת על כ־3,500 מ״ר ובה אבני ענק (כ־2.5 על 1.2 על 0.4 מ׳) לצד כלי גיר שלמים; (2) מחצבת רמת שלמה; (3) העמוד המונוליתי הבלתי גמור באורך 12.15 מ׳ במגרש הרוסים; (4) החומה השלישית של אגריפס הראשון (41–44 לספירה) כולל פרצת המצור שנחשפה בשנת 2016; ו(5) המצוק החצוב של מצודת אנטוניה בצפון־מערב ההר (חשוף לגובה כ־9.75 מ׳). רקע לחציבת האבן מחוץ למקדש (מלכים א׳ ו׳, ז׳; רמב״ם, בית הבחירה א׳, י״ג).',
      cites: [
        c(
          'IAA Har Hotzvim (Chernin & Shilov); Russian Compound Third Wall',
          'Aug 2024; 2016',
          'Documents the ~3,500 m² quarry yielding 2.5 × 1.2 × 0.4 m slabs, chalk vessels, 12.15 m monolith, and Third Wall breach.',
          'רשות העתיקות, הר חוצבים (צ׳רנין ושילוב); החומה השלישית',
          'אוגוסט 2024; 2016',
          'מתעד את המחצבה (כ־3,500 מ״ר), לוחות 2.5 על 1.2 על 0.4 מ׳, כלי הגיר, עמוד 12.15 מ׳ ופרצת החומה השלישית.',
        ),
        c(
          'Melachim I; Rambam, Hilchos Beis HaBechirah',
          'I Kings 6:7; Beis HaBechirah 1:13',
          'Records the principle of dressing stones away from the sacred site so iron tools are not heard in the House.',
          'מלכים א׳ ורמב״ם הלכות בית הבחירה',
          'מלכים א׳ ו׳, ז׳; בית הבחירה א׳, י״ג',
          'מציינים את עקרון סיתות האבנים במחצבה מחוץ למקדש כדי שלא יישמע קול ברזל בבית.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Quarries, unfinished column, and rock-cut scarp are directly measured; attribution of every cut slab to a specific Temple course is unverified.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. המחצבות, העמוד הבלתי גמור והמצוק נמדדו במישרין; שיוך כל אבן לנדבך מסוים במקדש אינו מוכח.',
    }),
  },

  // =========================================================================
  // BAYIS SHLISHI — MOUNT MORIAH BEDROCK & SUBTERRANEAN CONTEXT (4 entries)
  // =========================================================================
  {
    ...arch({
      id: 'mount_moriah_bedrock_contours',
      era: 'bayis_shlishi',
      titleEn: 'Mount Moriah Bedrock Contours · Archaeological Context',
      titleHe: 'קווי הגובה של סלע הר המוריה · הקשר ארכאולוגי',
      dimensionEn: '+743.7 m summit · ~739.7 m Cistern #1 · ~695–705 m SW · ~40 m SE drop',
      dimensionHe: 'פסגה +743.7 מ׳ · בור 1 כ־739.7 מ׳ · דרום־מערב כ־695–705 מ׳ · צניחה כ־40 מ׳ בדרום־מזרח',
      focusAmos: view([165, 220, 220], [-124, 0, 0], 56),
      summaryEn:
        'Nineteenth- and twentieth-century subterranean surveys by Charles Wilson, Charles Warren, Conrad Schick, and Leen Ritmeyer map the natural limestone spine of Mount Moriah beneath the leveled esplanade: peaking at +743.7 m above sea level at Even HaShtiyah, stepping down to ~739.7 m around Cistern #1, dropping steeply to ~695–705 m beneath the southwestern Tyropoeon corner, and plunging roughly 40 m below platform level toward the southeastern Kidron ravine. Illuminates the dramatic natural topography underlying Bereishis 22:2, the ascending terraces of Middos 2:3–6, and Yechezkel 40.',
      summaryHe:
        'מדידות תת־קרקעיות של צ׳ארלס וילסון, צ׳ארלס וורן, קונרד שיק ולין ריטמאייר ממפות את רכס הסלע הטבעי של הר המוריה מתחת לרחבה המפולסת: שיאו בגובה +743.7 מ׳ מעל פני הים באבן השתייה, ירידה לכ־739.7 מ׳ סביב בור 1, צניחה לכ־695–705 מ׳ בפינת הגיא המרכזי שבדרום־מערב ונפילה של כ־40 מ׳ מתחת לפני הרחבה לעבר נחל קדרון בדרום־מזרח. הנתונים ממחישים את הטופוגרפיה הטבעית שברקע בראשית כ״ב, ב׳, מדרגות העלייה של מידות ב׳, ג׳–ו׳ ויחזקאל מ׳.',
      cites: [
        c(
          'Wilson (1864–1865); Warren & Conder (1884); Ritmeyer (2006)',
          'Bedrock Survey',
          'Measured spot elevations (+743.7 m summit, ~739.7 m Cistern #1, ~695–705 m SW, ~40 m SE ravine drop).',
          'וילסון (1864–1865); וורן וקונדור (1884); ריטמאייר (2006)',
          'סקר סלע האם',
          'נקודות גובה מדודות (פסגה +743.7 מ׳, בור 1 כ־739.7 מ׳, דרום־מערב כ־695–705 מ׳, מדרון דרום־מזרח כ־40 מ׳).',
        ),
        c(
          'Bereishis; Mishnah Middos; Yechezkel',
          'Bereishis 22:2; Middos 2:3–6; Yechezkel 40',
          'Primary Torah and prophetic anchor for Mount Moriah and the ascending terraced courts.',
          'בראשית, משנה מידות ויחזקאל',
          'בראשית כ״ב, ב׳; מידות ב׳, ג׳–ו׳; יחזקאל מ׳',
          'המקור המקראי והמשנתי להר המוריה ולמדרגות העלייה אל עזרות המקדש.',
        ),
      ],
      certaintyLevel: 'reconstruction',
      certaintyEn:
        'Archaeological context only. Spot elevations derive from 19th-century surveys; interpolated contours between measured shafts and cisterns remain approximate.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. נקודות הגובה מבוססות על סקרי המאה ה־19; קווי המתאר שבין הנקודות המדודות משוערים.',
    }),
  },
  {
    ...arch({
      id: 'even_hashtiyah_cave',
      era: 'bayis_shlishi',
      titleEn: 'Cave Beneath Even HaShtiyah · Archaeological Context',
      titleHe: 'המערה שמתחת לאבן השתייה · הקשר ארכאולוגי',
      dimensionEn: '~6 × 6 m rock chamber · ~1.5–2.5 m ceiling · ~0.46 m vertical shaft',
      dimensionHe: 'חלל חצוב כ־6 על 6 מ׳ · גובה תקרה כ־1.5–2.5 מ׳ · פיר אנכי בקוטר כ־0.46 מ׳',
      focusAmos: view([-108, 12, 18], [-124, -4, 0], 54),
      summaryEn:
        'Beneath the exposed bedrock summit of Even HaShtiyah lies a small rock-cut chamber (approximately 6 × 6 m across, ~1.5–2.5 m ceiling height) pierced overhead by a ~0.46 m circular vertical rock shaft. Important halachic and archaeological distinction: this surveyed cave under the Foundation Stone is NOT the Shitin libation drain located beneath the southwestern corner of the Outer Altar (Mishnah Middos 3:2; Bavli Sukkah 49a). Later folklore attached to the cave is kept strictly separate from authentic Chazal accounts of Even HaShtiyah (Mishnah Yoma 5:2).',
      summaryHe:
        'מתחת לפסגת הסלע החשופה של אבן השתייה נמצאת מערה חצובה קטנה (כ־6 על 6 מ׳, גובה תקרה כ־1.5–2.5 מ׳) שבתקרתה פיר סלע עגול ואנכי בקוטר כ־0.46 מ׳. הבחנה הלכתית וארכאולוגית חשובה: מערה מדודה זו איננה השיתין של ניסוך המים והיין, שמקומם מתחת לקרן הדרום־מערבית של המזבח החיצון (משנה מידות ג׳, ב׳; בבלי סוכה מ״ט ע״א). אגדות מאוחרות שנקשרו למערה מופרדות לחלוטין מדברי חז״ל האותנטיים על אבן השתייה (משנה יומא ה׳, ב׳).',
      cites: [
        c(
          'Wilson (1864–1865); Gibson & Jacobson (1996)',
          'Summit Chamber',
          'Records the ~6 × 6 m bedrock cave, ~1.5–2.5 m height, and ~0.46 m ceiling shaft without endorsing later folklore.',
          'וילסון (1864–1865); גיבסון וג׳ייקובסון (1996)',
          'חלל הפסגה',
          'מתעד את המערה החצובה (כ־6 על 6 מ׳, גובה כ־1.5–2.5 מ׳) והפיר האנכי (כ־0.46 מ׳) ללא אימוץ מסורות מאוחרות.',
        ),
        c(
          'Mishnah Yoma; Mishnah Middos',
          'Yoma 5:2; Middos 3:2',
          'Distinguishes Even HaShtiyah in the Kodesh HaKodashim from the Shitin libation drain beneath the Altar.',
          'משנה יומא ומשנה מידות',
          'יומא ה׳, ב׳; מידות ג׳, ב׳',
          'מבחינות בין אבן השתייה בקודש הקודשים לבין השיתין של הנסכים שמתחת למזבח.',
        ),
      ],
      reconciliationEn:
        'Never conflate the cave beneath Even HaShtiyah with the Altar’s Shitin; date and original purpose of the quarried chamber cannot be proven from surface observation.',
      reconciliationHe:
        'אין לבלבל בין המערה שמתחת לאבן השתייה לבין השיתין של המזבח; מועד חציבת המערה ותפקידה המקורי אינם ניתנים לאימות ודאי.',
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Chamber dimensions are surveyed; original date and function remain undetermined, clearly separated from Chazal on Even HaShtiyah and the Shitin.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. מידות החלל מדודות; מועד חציבתו ותפקידו המקורי אינם מוכחים ומובחנים מדברי חז״ל על האבן והשיתין.',
    }),
  },
  {
    ...arch({
      id: 'temple_mount_subterranean_cisterns',
      era: 'bayis_shlishi',
      titleEn: 'Survey of ~49 Subterranean Cisterns · Archaeological Context',
      titleHe: 'סקר כ־49 הבורות התת־קרקעיים בהר הבית · הקשר ארכאולוגי',
      dimensionEn: '~49 rock-cut cisterns · #1, #3, #5, #11, #19, #28, #30, #36',
      dimensionHe: 'כ־49 בורות חצובים · בורות 1, 3, 5, 11, 19, 28, 30 ו־36',
      focusAmos: view([60, 120, 290], [-60, -16, 120], 58),
      summaryEn:
        'Shimon Gibson and David M. Jacobson (Below the Temple Mount in Jerusalem, 1996) synthesized Wilson, Warren, and Schick surveys of ~49 subterranean cisterns and cavities beneath the platform (cross-linked with cistern_8_great_sea). Key benchmarks include: #1 (12.2 m deep near the upper court); #3 (NW zone associated with Beis HaMoked / Tadi area proposals); #5 (54 × 4.5 × 15 m curved rock-cut gallery, a scholarly Bor HaGolah candidate); #11 (E-shaped, ~3,200 m³); #19 (behind Barclay’s Gate); #28 (along the northern alignment of proposed 500 × 500 layouts); #30 (25.6 × 5.5 m behind Warren’s Gate); and #36 (T-shaped basin).',
      summaryHe:
        'שמעון גיבסון ודויד ג׳ייקובסון (1996) ריכזו את סקרי וילסון, וורן ושיק של כ־49 בורות וחללים תת־קרקעיים מתחת לרחבת הר הבית (מקושר לבור 8, ״הים הגדול״). דוגמאות מרכזיות: בור 1 (עומק 12.2 מ׳ בסביבת הרחבה העליונה); בור 3 (הגזרה הצפון־מערבית המשוערת לאזור בית המוקד ושער טדי); בור 5 (גלריה קשתית חצובה 54 על 4.5 על 15 מ׳, מועמד מחקרי לבור הגולה); בור 11 (צורת מסרק תלת־שלוחות, נפח כ־3,200 מ״ק); בור 19 (מאחורי שער ברקלי); בור 28 (על ציר הגבול הצפוני של הצעות 500 על 500); בור 30 (25.6 על 5.5 מ׳ מאחורי שער וורן); ובור 36 (מאגר בעל שתי שלוחות מאונכות).',
      cites: [
        c(
          'Gibson & Jacobson, Below the Temple Mount in Jerusalem',
          '1996 (BAR IS 637)',
          'Comprehensive catalog of ~49 subterranean cisterns (#1, #3, #5, #11, #19, #28, #30, #36, alongside #8).',
          'גיבסון וג׳ייקובסון, מתחת להר הבית בירושלים',
          '1996',
          'קטלוג מקיף של כ־49 בורות תת־קרקעיים (1, 3, 5, 11, 19, 28, 30 ו־36, לצד בור 8).',
        ),
        c(
          'Mishnah Eruvin; Mishnah Middos',
          'Eruvin 10:14; Middos 1:9; 2:1',
          'Chazal context for Bor HaGolah, Beis HaMoked, and the sacred precinct cistern system.',
          'משנה עירובין ומשנה מידות',
          'עירובין י׳, י״ד; מידות א׳, ט׳; ב׳, א׳',
          'רקע מדברי חז״ל לבור הגולה, לבית המוקד ולמערכת הבורות שבמתחם הקודש.',
        ),
      ],
      certaintyLevel: 'excavated',
      certaintyEn:
        'Archaeological context only. Cistern plans reflect 19th-century explorations; matching individual numbers (#3, #5, #28) to named Mishnah structures remains scholarly hypothesis.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. תכניות הבורות נשענות על סקרי המאה ה־19; התאמת מספר בור מסוים למבנה משנתי היא השערה מחקרית בלבד.',
    }),
  },
  {
    ...arch({
      id: 'ritmeyer_500_amah_step',
      era: 'bayis_shlishi',
      titleEn: 'Ritmeyer NW Pre-Herodian Step (~262.5 m) · Archaeological Context',
      titleHe: 'המדרגה הקדם־הרודיאנית הצפון־מערבית (כ־262.5 מ׳) · הקשר ארכאולוגי',
      dimensionEn: '~262.5 m parallel to Eastern Wall · NW upper platform edge',
      dimensionHe: 'מרוחקת כ־262.5 מ׳ במקביל לכותל המזרחי · שפת הרחבה העליונה בצפון־מערב',
      focusAmos: view([-315, 32, -295], [-235, 2, -230], 54),
      summaryEn:
        'Along the northwestern edge of the raised upper platform, a lowest exposed line of massive pre-Herodian ashlar stones/rock-cut step runs closely parallel to the Eastern Wall at an east–west span of approximately 262.5 m. Leen Ritmeyer proposed this represents the western line of the pre-Herodian 500 × 500 cubit Har HaBayis enclosure (assuming a ~52.5 cm cubit). Explicitly labeled as Archaeological Context: this scholarly metrological proposal does NOT override or replace the project’s halachic amah toggles (48 cm Grach Na’eh / 57.6 cm Chazon Ish).',
      summaryHe:
        'בשפתה הצפון־מערבית של הרחבה העליונה הגבוהה נמשכת שורת נדבך תחתונה קדם־הרודיאנית ומדרגת סלע המקבילה בדיוק לכותל המזרחי במרחק מזרח–מערב של כ־262.5 מ׳. לין ריטמאייר הציע לראות בה את הקו המערבי של ריבוע הר הבית הקדם־הרודיאני בן 500 על 500 אמה (בחישוב אמה של כ־52.5 ס״מ). תיוג מפורש כהקשר ארכאולוגי: הצעה מטרולוגית מחקרית זו אינה גוברת על בוררי מידת האמה ההלכתית בדגם (48 ס״מ לפי הגר״ח נאה או 57.6 ס״מ לפי החזון איש).',
      cites: [
        c(
          'Leen Ritmeyer, The Quest / BAR 18:2',
          '1992; 2006',
          'Documents the NW ashlar step parallel to the Eastern Wall (~262.5 m span) and proposes a pre-Herodian 500 × 500 cubit square.',
          'לין ריטמאייר, סקירת ארכאולוגיה מקראית',
          '1992; 2006',
          'מתעד את המדרגה הצפון־מערבית המקבילה לכותל המזרחי (כ־262.5 מ׳) ומציע ריבוע קדם־הרודיאני של 500 על 500 אמה.',
        ),
        c(
          'Mishnah Middos; Rambam, Hilchos Beis HaBechirah',
          'Middos 2:1; Beis HaBechirah 5:1',
          'Primary halachic statement that Har HaBayis measured 500 × 500 amos; amah length remains governed by accepted poskim.',
          'משנה מידות ורמב״ם הלכות בית הבחירה',
          'מידות ב׳, א׳; בית הבחירה ה׳, א׳',
          'הקביעה ההלכתית הראשונית של 500 על 500 אמה; שיעור האמה נקבע לפי פוסקי ההלכה.',
        ),
      ],
      reconciliationEn:
        'Preserved strictly as a metrological hypothesis for historical study; never alters the halachic 48 cm (Grach Na’eh) or 57.6 cm (Chazon Ish) model scale toggles.',
      reconciliationHe:
        'נשמרת כהשערה מטרולוגית ללימוד היסטורי בלבד; אינה משנה לעולם את בוררי קנה המידה ההלכתי בדגם (48 ס״מ או 57.6 ס״מ).',
      certaintyLevel: 'reconstruction',
      certaintyEn:
        'Archaeological context only. Physical ashlar line is documented; the ~52.5 cm cubit identification is strictly a scholarly proposal and never overrides halachic 48 cm / 57.6 cm amah toggles.',
      certaintyHe:
        'הקשר ארכאולוגי בלבד. שורת הנדבכים בשטח מתועדת; חישוב האמה כ־52.5 ס״מ הוא הצעה מחקרית בלבד ואינו גובר על שיעורי 48 ס״מ או 57.6 ס״מ.',
    }),
  },
]
