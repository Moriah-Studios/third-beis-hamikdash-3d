import type { CertaintyLevel } from './certainty'
import type { TempleEraId } from './eras'
import type { SourceEntry, SourceSubDetail, TorahCitation } from './sourcesIndex'

/**
 * Early-era archaeological context expansion (`mishkan`, `shiloh`, `bayis_rishon`).
 * Every entry provides context only (`category: 'archaeology'`), complementing and
 * never overriding primary Torah and Chazal sources. Its level is `excavated` for a
 * find and `reconstruction` for an estimate or a parallel. Pagan iconography is documented strictly in text only
 * (Article II) and known unprovenanced forgeries are excluded.
 */

interface ArchEntrySeed {
  readonly id: string
  readonly era: TempleEraId
  readonly titleEn: string
  readonly titleHe: string
  readonly dimension?: string
  readonly summary: string
  readonly citations: readonly TorahCitation[]
  readonly subDetails?: readonly SourceSubDetail[]
  readonly reconciliation?: string
  /** `excavated` for a find that was dug up or still stands, `reconstruction` for an estimate. Keep it equal to certainty.ts. */
  readonly certaintyLevel: CertaintyLevel
  readonly certaintyEn: string
  readonly certaintyHe: string
  readonly focusAmos?: SourceEntry['focusAmos']
  readonly hebrew: {
    readonly dimension?: string
    readonly summary: string
    readonly citations: readonly TorahCitation[]
    readonly subDetails?: readonly SourceSubDetail[]
    readonly reconciliation?: string
  }
}

function cite(work: string, ref: string, note: string): TorahCitation {
  return { work, ref, note }
}

function archEntry(seed: ArchEntrySeed): SourceEntry {
  const entry: SourceEntry = {
    id: seed.id,
    era: seed.era,
    category: 'archaeology',
    titleEn: seed.titleEn,
    titleHe: seed.titleHe,
    summary: seed.summary,
    citations: seed.citations,
    certainty: {
      level: seed.certaintyLevel,
      en: `Archaeological context: ${seed.certaintyEn}`,
      he: `הקשר ארכאולוגי: ${seed.certaintyHe}`,
    },
    hebrew: seed.hebrew,
  }
  if (seed.dimension !== undefined) entry.dimension = seed.dimension
  if (seed.subDetails !== undefined) entry.subDetails = seed.subDetails
  if (seed.reconciliation !== undefined) entry.reconciliation = seed.reconciliation
  if (seed.focusAmos !== undefined) entry.focusAmos = seed.focusAmos
  return entry
}

export const ARCHAEOLOGY_EXPANSION_EARLY: readonly SourceEntry[] = [
  // =========================================================================
  // MISHKAN ERA (12 entries)
  // =========================================================================
  archEntry({
    id: 'cave_of_skulls_tolaas_shani',
    era: 'mishkan',
    titleEn: 'Cave of Skulls · Scarlet Kermes Textile (Tola’as Shani) · Archaeological Context',
    titleHe: 'מערת הגולגולות · אריג שני תולעת מכרמס · הקשר ארכאולוגי',
    dimension: '<2 cm fragment · 1954–1767 cal BCE (2σ)',
    summary: 'In 2024, Naama Sukenik, Uri Davidovich, Zohar Amar, and David Iluz published a tiny (<2 cm) Middle Bronze Age textile from the Cave of Skulls in the Judean Desert (Naḥal Tze’elim), radiocarbon-dated to 1954–1767 cal BCE. Scarlet-dyed wool weft threads were woven over undyed linen warp—a wool-and-linen construction structurally paralleling the sha’atnez weave permitted and prescribed for the Mishkan curtains and Kohen Gadol’s vestments. Chemical dye analysis identified Kermes vermilio (oak kermes scale insect), the earliest confirmed Mediterranean attestation of this prestigious crimson dye.',
    citations: [
      cite('Sukenik, Davidovich, Amar & Iluz, Journal of Archaeological Science: Reports 57', '2024', 'Reports Kermes vermilio oak-kermes scarlet wool weft woven onto undyed linen warp from the Cave of Skulls (<2 cm; 1954–1767 cal BCE).'),
      cite('Shemos', '26:1; 28:6', 'Prescribes linen interwoven with techeles, argaman, and tola’as shani wool for the Mishkan curtains and the Kohen Gadol’s ephod.'),
      cite('Bavli Yoma', '69a', 'Addresses the crimson dye and wool-linen weave permitted uniquely in the Sanctuary garments and draperies.'),
      cite('Rambam, Hilchos Parah Adumah', '3:2', 'Defines tola’as shani as wool dyed with the scarlet scale insect rather than mineral or plant pigments.'),
    ],
    reconciliation: 'Predates the Exodus wilderness era by several centuries; presented strictly as regional technological evidence of insect-dyed scarlet wool woven with linen, without substituting for Torah definitions of tola’as shani.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Peer-reviewed Middle Bronze Age scarlet wool-on-linen textile from the Judean Desert (JAS: Reports 57, 2024). Provides material-craft context only and never overrides Torah or Chazal.',
    certaintyHe: 'אריג צמר שני על שתי פשתן מתקופת הברונזה התיכונה במדבר יהודה (פרסום שפיט מ־2024). משמש הקשר חומרי וטכנולוגי בלבד ואינו גובר על התורה וחז״ל.',
    hebrew: {
      dimension: 'פיסה הקטנה מ־2 ס״מ · 1954–1767 לפנה״ס (פחמן־14)',
      summary: 'בשנת 2024 פרסמו נעמה סוקניק, אורי דוידוביץ׳, זהר עמר ודוד אילוז ממצא אריג זעיר (פחות מ־2 ס״מ) ממערת הגולגולות בנחל צאלים שבמדבר יהודה, שתוארך בפחמן־14 לתקופת הברונזה התיכונה (1954–1767 לפנה״ס). חוטי ערב של צמר צבוע שני נארגו על שתי פשתן לא צבוע — שילוב צמר ופשתן המקביל במבנהו לאריגת השעטנז המיוחדת ליריעות המשכן ולבגדי הכהונה. הבדיקה הכימית זיהתה את הצבע ככרמס ורמיליו (כנימת עץ האלון), העדות הקדומה ביותר באגן הים התיכון לשימוש בצבע יוקרתי זה.',
      citations: [
        cite('סוקניק, דוידוביץ׳, עמר ואילוז, כתב העת למדע ארכאולוגי: דוחות 57', '2024', 'מזהה צמר שני הצבוע בכנימת האלון על שתי פשתן ממערת הגולגולות (פחות מ־2 ס״מ; 1954–1767 לפנה״ס).'),
        cite('שמות', 'כ״ו, א׳; כ״ח, ו׳', 'מצווה על שילוב פשתן עם צמר תכלת, ארגמן ותולעת שני ביריעות המשכן ובאפוד הכהן הגדול.'),
        cite('בבלי יומא', 'ס״ט ע״א', 'דן באריגת הצמר והפשתן וצבעי השני המיוחדים לבגדי הקודש ויריעות המשכן.'),
        cite('רמב״ם, הלכות פרה אדומה', 'ג׳, ב׳', 'מגדיר את תולעת השני כצביעה בכנימה אדומה ולא בצבענים מינרליים או צמחיים.'),
      ],
      reconciliation: 'האריג קודם ליציאת מצרים בכמה מאות שנים; הוא מוצג כעדות אזורית למלאכת צביעת צמר בכנימה ושזירתו בפשתן, ואינו מחליף את הגדרות התורה וחז״ל לתולעת שני.',
    },
  }),

  archEntry({
    id: 'timna_purple_and_textiles',
    era: 'mishkan',
    titleEn: 'Timna Valley · Royal Purple (Argaman), Textiles & Acacia Fuel · Archaeological Context',
    titleHe: 'בקעת תמנע · ארגמן, אריגים ופחמי עץ שיטה · הקשר ארכאולוגי',
    dimension: 'Sample 017: 63.8 × 4.9 mm (1114–924 cal BCE) · Sample 018: 12 × 4 mm',
    summary: 'Arid-zone excavations at the Timna Valley copper-smelting camps directed by Erez Ben-Yosef (with textile and dye specialists Naama Sukenik and Mark Cavanagh, PLOS ONE 2021 and Scientific Reports 2022–2024) recovered exceptionally preserved Iron I–IIA wool dyed with true Mediterranean murex royal purple (Argaman): Sample 017 (63.8 × 4.9 mm, radiocarbon-dated 1114–924 cal BCE) and Sample 018 (12 × 4 mm). Alongside dyed wools came goat-hair tent cloth, linen fragments, copper smelting slags and crucibles, and acacia charcoal fuel documenting timber selection and woodland depletion in the Aravah.',
    citations: [
      cite('Sukenik, Iluz, Amar, Varvak, Shamir & Ben-Yosef, PLOS ONE', '2021', 'Identifies true murex-derived royal purple (Argaman) wool fragments at Timna (incl. Sample 017: 63.8 × 4.9 mm, 1114–924 cal BCE; Sample 018: 12 × 4 mm).'),
      cite('Cavanagh, Ben-Yosef & Langgut, Scientific Reports', '2022–2024', 'Analyzes acacia and white-broom charcoal smelting fuels, copper metallurgy debris, and local ecological shifts at Timna.'),
      cite('Shemos', '25:3–5; 26:7', 'Lists copper, argaman-dyed wool, goat hair for outer tent curtains, and acacia wood (atzei shittim) among Mishkan materials.'),
    ],
    reconciliation: 'Timna’s Iron I–IIA copper camps postdate the wilderness generation, yet provide rare desert-preserved parallels for goat-hair tent cloth, copper-working, acacia fuel, and murex purple wool.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Peer-reviewed Timna Valley textile, dye, and archaeobotanical analyses (2021–2024). Offered as desert-craft comparative context distinct from Mishkan chronology.',
    certaintyHe: 'מחקרים שפיטים של אריגי ארגמן, שרידי עץ שיטה ומתכות מבקעת תמנע (2021–2024). מוצגים כהקשר טכנולוגי מדברי הנפרד מזמן המשכן.',
    hebrew: {
      dimension: 'דגימה 017: 63.8 × 4.9 מ״מ (1114–924 לפנה״ס) · דגימה 018: 12 × 4 מ״מ',
      summary: 'חפירותיו של ארז בן־יוסף במחנות התכת הנחושת בבקעת תמנע (בשיתוף נעמה סוקניק ומארק קוונה, 2021–2024) חשפו אריגי צמר נדירים מתקופת הברזל א׳ וראשית ברזל ב׳ הצבועים בארגמן אמיתי מחלזונות ארגמון ים־תיכוניים: דגימה 017 (63.8 × 4.9 מ״מ, מתוארכת ל־1114–924 לפנה״ס) ודגימה 018 (12 × 4 מ״מ). לצדם נחשפו בדי אוהלים משער עזים, אריגי פשתן, סיגי התכה וכורי נחושת, וכן פחמי עץ שיטה הממחישים בחירת עצי הסקה ושחיקת חורש המדבר לאורך שנות ההפקה.',
      citations: [
        cite('סוקניק, אילוז, עמר, וארוואק, שמיר ובן־יוסף, כתב עת מדעי פתוח', '2021', 'מזהה אריגי צמר צבועים בארגמן אמיתי מחלזונות ים בתמנע (דגימה 017 בגודל 63.8 × 4.9 מ״מ ודגימה 018 בגודל 12 × 4 מ״מ).'),
        cite('קוונה, בן־יוסף ולנגוט, דוחות מדעיים', '2022–2024', 'בוחן פחמי עץ שיטה ורותם ששימשו להסקה בתנורי הנחושת ואת השינויים האקולוגיים באזור תמנע.'),
        cite('שמות', 'כ״ה, ג׳–ה׳; כ״ו, ז׳', 'מונה נחושת, ארגמן, יריעות עזים ועצי שיטה בין חומרי הבנייה של המשכן.'),
      ],
      reconciliation: 'מחנות תמנע מאוחרים לדור המדבר, אך האקלים היבש שימר בהם דוגמאות נדירות לאריגי שער עזים, עיבוד נחושת, עצי שיטה וצמר ארגמן המקבילות לחומרי המשכן.',
    },
  }),

  archEntry({
    id: 'coastal_murex_dye_vats',
    era: 'mishkan',
    titleEn: 'Coastal Murex Dye Industry · Tel Shiqmona & LB–Iron I Sites · Archaeological Context',
    titleHe: 'תעשיית צביעת הארגמן בחוף · תל שקמונה ואתרי הברונזה והברזל · הקשר ארכאולוגי',
    dimension: '~350 L ceramic vats · >130–170 purple-stained artifacts',
    summary: 'At Tel Shiqmona south of Haifa, Golan Shalvi and Ayelet Gilboa (PLOS ONE 2025 and 2026) documented the largest known Iron Age purple-dye workshop in the Mediterranean, cataloging over 130–170 purple-stained artifacts and large thick-walled ceramic dye vats holding roughly 350 liters each. Earlier Late Bronze and Iron I coastal evidence of crushed murex shells and dye installations is also attested at Dor, Kabri, and Keisan, illuminating the northern coastal economy later praised in Zevulun’s blessing.',
    citations: [
      cite('Shalvi & Gilboa, PLOS ONE', '2025–2026', 'Documents >130–170 purple-stained artifacts and ~350 L ceramic dye vats at Tel Shiqmona, alongside regional comparison to Dor, Kabri, and Keisan.'),
      cite('Devarim', '33:19', 'Blesses Zevulun with “hidden treasures of the sand,” expounded by Chazal to encompass the coastal dye-shell harvest.'),
      cite('Bavli Shabbos', '26a; Megillah 6a', 'Describes the chilazon harvested along the northern coast from the Ladder of Tyre to Haifa.'),
    ],
    reconciliation: 'Archaeology confirms large-scale murex dyeing on the northern coast, whereas identifying the halachic chilazon of techeles remains an ongoing Torah-scholarship discussion; this entry records historical evidence without issuing any halachic ruling.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Peer-reviewed 2025–2026 Tel Shiqmona dye-vat analyses and LB–Iron I coastal shell records. Does not adjudicate the modern halachic chilazon/techeles debate.',
    certaintyHe: 'מחקרים שפיטים משנים 2025–2026 על תל שקמונה ומכלולי חלזונות בחוף הצפוני. אינו מכריע במחלוקת ההלכתית על זיהוי החילזון והתכלת.',
    hebrew: {
      dimension: 'אגני חרס בנפח כ־350 ל׳ · למעלה מ־130–170 ממצאים מוכתמים בארגמן',
      summary: 'בתל שקמונה שמדרום לחיפה תיעדו גולן שלוי ואיילת גלבוע (2025 ו־2026) את מרכז הפקת הארגמן הגדול ביותר הידוע מתקופת הברזל בים התיכון, ובו למעלה מ־130–170 ממצאים מוכתמים בצבע סגול־ארגמן ואגני חרס עבי־דופן בנפח כ־350 ל׳ כל אחד. עדויות קדומות יותר מתקופות הברונזה המאוחרת והברזל א׳ לקונכיות ארגמון מרוסקות ומתקני צביעה נמצאו גם בתל דור, בתל כברי ובתל כיסאן, וממחישות את התעשייה הימית של חוף הצפון.',
      citations: [
        cite('שלוי וגלבוע, כתב עת מדעי פתוח', '2025–2026', 'מתעד למעלה מ־130–170 ממצאים מוכתמי ארגמן ואגני חרס של כ־350 ל׳ בתל שקמונה, לצד השוואה לדור, כברי וכיסאן.'),
        cite('דברים', 'ל״ג, י״ט', 'מברך את זבולון ב״שפוני טמוני חול״, שדורשים חז״ל כרמז לחילזון הים.'),
        cite('בבלי שבת', 'כ״ו ע״א; מגילה ו׳ ע״א', 'מתאר את ציד החילזון לאורך חוף הצפון מסולמה של צור ועד חיפה.'),
      ],
      reconciliation: 'הממצא הארכאולוגי מאשש תעשיית ארגמן נרחבת בחוף הצפון, בעוד זיהויו ההלכתי של החילזון לתכלת נתון לדיון הלכתי נפרד. הערך מציג רקע היסטורי בלבד ואינו פוסק הלכה.',
    },
  }),

  archEntry({
    id: 'bronze_age_copper_mirrors',
    era: 'mishkan',
    titleEn: 'Late Bronze Age Cast Copper-Bronze Hand Mirrors · Archaeological Context',
    titleHe: 'מראות נחושת וארד מתקופת הברונזה המאוחרת · הקשר ארכאולוגי',
    dimension: '12–18 cm burnished disc · plain wood or bone handle',
    summary: 'Cast copper-bronze disc hand mirrors (typically 12–18 cm in diameter, fitted with plain wood or bone tang handles) are well attested in Late Bronze Age levels across Deir el-Balah, Lachish, Megiddo, and Beth-Shean. Their high-tin or burnished copper faces provide a direct material-culture parallel to the mirrors contributed for the Mishkan’s Kiyor (Laver). Note that tomb mirrors bearing Hathor-headed or pagan deity handles are documented only in text and strictly excluded from all 3D models.',
    citations: [
      cite('Shemos', '38:8', 'States that Betzalel formed the copper Kiyor and its base from the mar’os hatzov’os (mirrors of the assembling women).'),
      cite('Rashi on Shemos 38:8; Midrash Tanchuma', 'Pekudei 9', 'Explains that the righteous Israelite women used burnished copper mirrors in Egypt and donated them wholeheartedly for the Laver.'),
      cite('Deir el-Balah, Lachish, Megiddo & Beth-Shean Excavations', 'LB Age corpora', 'Record cast copper-bronze hand-mirror discs (12–18 cm) with tangs for plain wooden or bone handles.'),
    ],
    reconciliation: 'Only plain-handled copper-bronze discs parallel the Mishkan narrative visually; Egyptianizing mirrors depicting Hathor or pagan symbols are excluded under Article II.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Excavated Late Bronze Age copper-bronze disc mirrors (12–18 cm). Hathor-handled pagan examples are strictly excluded from 3D visuals.',
    certaintyHe: 'מראות נחושת וארד יצוקות (12–18 ס״מ) משכבות הברונזה המאוחרת. מראות עם ידיות אליליות של חתחור מוחרגות לחלוטין מן הדגם התלת־ממדי.',
    hebrew: {
      dimension: 'דיסקת מתכת ממורקת 12–18 ס״מ · ידית עץ או עצם פשוטה',
      summary: 'מראות יד יצוקות מנחושת וארד (לרוב בקוטר 12–18 ס״מ עם תקע לידית עץ או עצם פשוטה) נמצאו בשכבות מתקופת הברונזה המאוחרת בדיר אל־בלח, בלכיש, במגידו ובבית שאן. פני המתכת הממורקים שלהן מספקים מקבילה חומרית למראות שנדבו נשות ישראל לעשיית הכיור. מראות קבורה בעלות ידיות בצורת האלילה המצרית חתחור מוזכרות כאן כהבהרה בלבד ואינן מוצגות כלל בדגם התלת־ממדי.',
      citations: [
        cite('שמות', 'ל״ח, ח׳', 'מתאר את עשיית הכיור וכנו נחושת ״במראות הצובאות״.'),
        cite('רש״י על שמות ל״ח, ח׳; תנחומא', 'פקודי ט׳', 'מסביר שנשות ישראל השתמשו במראות נחושת ממורקות במצרים והביאו אותן בנדבה לכיור.'),
        cite('חפירות דיר אל־בלח, לכיש, מגידו ובית שאן', 'מכלולי הברונזה המאוחרת', 'מתעדות מראות יד מנחושת וארד בקוטר 12–18 ס״מ עם ידיות פשוטות.'),
      ],
      reconciliation: 'מראות פשוטות בלבד מתאימות להמחשה ההיסטורית; מראות בעלות סמלי פולחן זר או דמות חתחור מוחרגות מן המרחב החזותי.',
    },
  }),

  archEntry({
    id: 'bronze_age_portable_tent_engineering',
    era: 'mishkan',
    titleEn: 'Portable Tent-Shrine Engineering · Text-Only Ancient Near Eastern Parallels',
    titleHe: 'הנדסת אוהלים ניידים במזרח הקדום · מקבילה טקסטואלית בלבד',
    dimension: 'Hetepheres canopy: 311.2 × 256.6 × 222.5 cm (c. 2550 BCE)',
    summary: 'Two widely cited comparative structures illuminate how modular sacred or royal tents were engineered in the ancient Near East: Queen Hetepheres I’s gilded knock-down canopy (Egyptian Museum Cairo JE 57711; 311.2 × 256.6 × 222.5 cm, c. 2550 BCE), which uses interlocking gilded poles, sockets, and linen curtain hooks for rapid assembly and disassembly; and Ramesses II’s Qadesh war camp (c. 1274 BCE), organized as a 2:1 outer rectangle enclosing an eastward-facing 1:1 royal pavilion (analyzed by Kenneth Kitchen and Michael Homan alongside the Mishkan’s 100 × 50 amah courtyard). Presented strictly as text only under Article II.',
    citations: [
      cite('Egyptian Museum Cairo JE 57711 (Reisner, Giza Tomb G 7000X)', 'c. 2550 BCE', 'Documents the knock-down gilded wooden canopy frame (311.2 × 256.6 × 222.5 cm) with interlocking sockets and curtain hardware.'),
      cite('Kitchen (1993) & Homan, To Your Tents, O Israel!', '2002', 'Compares portable timber-frame tents and Ramesses II’s 2:1 / 1:1 east-facing Qadesh camp layout with the Mishkan’s modular design.'),
      cite('Shemos', '26:15–30; 27:9–18', 'Specifies interlocking kerashim boards, silver sockets, bars, and the 100 × 50 amah Mishkan courtyard.'),
    ],
    reconciliation: 'Strictly text-only context: Qadesh reliefs portraying Pharaoh and deities, and the Timna Site 200 former Hathor shrine later draped with Midianite tent cloth, contain pagan royal iconography and are excluded from all 3D visuals.',
    certaintyLevel: 'reconstruction',
    certaintyEn: 'Text-only engineering parallels (Hetepheres canopy JE 57711; Qadesh camp layout). Qadesh Pharaoh reliefs and Timna Site 200 Hathor shrine are strictly excluded from 3D visuals.',
    certaintyHe: 'מקבילות הנדסיות טקסטואליות בלבד (אפיריון חתפרח ומחנה קדש). תבליטי פרעה מקדש ומקדש חתחור באתר 200 בתמנע מוחרגים לחלוטין מן התצוגה התלת־ממדית.',
    hebrew: {
      dimension: 'אפיריון חתפרח: 311.2 × 256.6 × 222.5 ס״מ (סביב 2550 לפנה״ס)',
      summary: 'שני מבנים ניידים מן המזרח הקדום ממחישים שיטות הנדסה של אוהלי מלכות פריקִים: אפיריון העץ המוזהב של המלכה חתפרח הראשונה (מוזיאון קהיר 57711; 311.2 × 256.6 × 222.5 ס״מ, סביב 2550 לפנה״ס), הבנוי קורות משתלבות, אדנים וווים לתליית יריעות פשתן; ומחנה הקרב של רעמסס השני בקדש (סביב 1274 לפנה״ס), שתוכנן כמלבן חיצוני ביחס 2:1 ובתוכו אוהל פיקוד מרובע ביחס 1:1 הפונה מזרחה (כמחקרם של קנת קיצ׳ן ומייקל הומן בהשוואה לחצר המשכן בת 100 × 50 אמה). מוצג כטקסט בלבד מטעמי כבוד הקודש ואיסור עבודה זרה.',
      citations: [
        cite('מוזיאון קהיר 57711 (חפירת רייזנר בגיזה)', 'סביב 2550 לפנה״ס', 'מתעד שלד עץ מוזהב פריק (311.2 × 256.6 × 222.5 ס״מ) עם חיבורי שגם, אדנים ואביזרי תלייה ליריעות.'),
        cite('קיצ׳ן (1993) והומן, ״לאוהליך ישראל״', '2002', 'משווה מסגרות עץ פריקות ואת מתווה מחנה קדש (יחס 2:1 ו־1:1 הפונה מזרחה) למבנה המשכן המודולרי.'),
        cite('שמות', 'כ״ו, ט״ו–ל׳; כ״ז, ט׳–י״ח', 'מפרט את הקרשים, האדנים, הבריחים וחצר המשכן בגודל 100 על 50 אמה.'),
      ],
      reconciliation: 'הקשר טקסטואלי בלבד: תבליטי קדש המציגים את פרעה ואלילי מצרים, וכן אתר 200 בתמנע (מקדש חתחור שקדם לאוהל המדייני), נושאים דימויי עבודה זרה ומוחרגים לחלוטין מכל דגם תלת־ממדי.',
    },
  }),

  archEntry({
    id: 'merneptah_stele_and_desert_context',
    era: 'mishkan',
    titleEn: 'Merneptah Stele & Arid-Zone “Architectural Bias” · Text-Only Context',
    titleHe: 'מצבת מרנפתח ו״הטיית האדריכלות״ במדבר · הקשר טקסטואלי בלבד',
    dimension: 'Stele Line 27 · c. 1208 BCE · Cairo JE 31408',
    summary: 'Line 27 of Pharaoh Merneptah’s granite victory stele from Thebes (c. 1208 BCE, Egyptian Museum Cairo JE 31408) contains the earliest undisputed extra-biblical mention of Israel, marked with the Egyptian hieroglyphic determinative for a people rather than a fortified territory or city-state. Text-only under Article II because the stele’s lunette portrays Amun-Ra crowning Pharaoh. Alongside it, Erez Ben-Yosef’s “Architectural Bias” framework (Vetus Testamentum 2019–2024) notes that mobile desert societies rarely leave stone foundations, cautioning against arguments from silence in Sinai surveys—while honestly noting that Ein el-Qudeirat’s fortress dates to Iron II and Har Karkom’s Early Bronze remains do not match the Exodus horizon.',
    citations: [
      cite('Egyptian Museum Cairo JE 31408 (Merneptah Stele, Line 27)', 'c. 1208 BCE', 'Earliest extra-biblical attestation of Israel, using the people determinative rather than a city-state/land sign.'),
      cite('Ben-Yosef, Vetus Testamentum & Aravah Studies', '2019–2024', 'Articulates “Architectural Bias,” demonstrating how nomadic polities can thrive with minimal stone architecture.'),
      cite('Bamidbar', '1:50–53; 33:1–49', 'Describes Israel’s portable wilderness encampments leaving no permanent walled masonry cities.'),
    ],
    reconciliation: 'Text-only entry: Amun-Ra iconography on the stele lunette is excluded from 3D visuals. Neither Ein el-Qudeirat (primarily Iron II) nor Har Karkom (Early Bronze) is presented as a confirmed Exodus station.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Text-only epigraphic witness (Merneptah Stele, Cairo JE 31408) and nomadic-archaeology methodology; Amun-Ra lunette excluded from 3D visuals.',
    certaintyHe: 'עדות כתובה בלבד (מצבת מרנפתח, קהיר 31408) ומתודולוגיית מחקר של חברות נוודים. כותרת המצבה עם דמות אמון־רע מוחרגת מכל דגם תלת־ממדי.',
    hebrew: {
      dimension: 'שורה 27 במצבה · סביב 1208 לפנה״ס · מוזיאון קהיר 31408',
      summary: 'שורה 27 במצבת הגרניט של פרעה מרנפתח מתבי (סביב 1208 לפנה״ס, מוזיאון קהיר 31408) כוללת את האזכור החוץ־מקראי הקדום ביותר של ״ישראל״, המסומן בכתב החרטומים במגדיר של עם ולא של עיר־מדינה או ארץ מוגדרת. הממצא מוצג כטקסט בלבד משום שחלקה העליון של המצבה מציג את האליל אמון־רע מכתיר את פרעה. לצדו, תפיסת ״הטיית האדריכלות״ של ארז בן־יוסף (2019–2024) מסבירה שחברות נוודים במדבר כמעט אינן משאירות יסודות אבן, אך יש לציין ביושר כי מצודת עין קודיראת היא ברובה מתקופת הברזל ב׳ וממצאי הר כרכום הקדומים מתקופת הברונזה הקדומה אינם תואמים את אופק יציאת מצרים.',
      citations: [
        cite('מוזיאון קהיר 31408 (מצבת מרנפתח, שורה 27)', 'סביב 1208 לפנה״ס', 'האזכור החוץ־מקראי הקדום ביותר של ישראל, עם סימן מגדיר של עם נווד ולא של ממלכה עירונית.'),
        cite('בן־יוסף, מחקרי הערבה וכתב העת לחקר המקרא', '2019–2024', 'מנסח את עיקרון ״הטיית האדריכלות״ הממחיש את הקושי בזיהוי ישויות נוודיות בסקרים סטנדרטיים.'),
        cite('במדבר', 'א׳, נ׳–נ״ג; ל״ג, א׳–מ״ט', 'מתאר את מחנות ישראל הניידים במדבר ללא ערי חומה קבועות.'),
      ],
      reconciliation: 'הקשר טקסטואלי בלבד: דמות אמון־רע שבראש המצבה מוחרגת מן הדגם התלת־ממדי. לא עין קודיראת (ברזל ב׳) ולא הר כרכום (ברונזה קדומה) מזוהים כתחנות מוכחות של נדודי המדבר.',
    },
  }),

  archEntry({
    id: 'gilgal_jordan_valley_enclosures',
    era: 'mishkan',
    titleEn: 'Jordan Valley “Footprint” Enclosures (Gilgal Candidate Sites) · Archaeological Context',
    titleHe: 'מתחמי ״כף הרגל״ בבקעת הירדן (אתרי גלגל משוערים) · הקשר ארכאולוגי',
    dimension: 'Bedhat esh-Sha’ab: 169 × 88 m (~370 m wall) · el-‘Unuq: 248 × 70 m',
    summary: 'Surveys and excavations led by Adam Zertal and Shay Bar (University of Haifa) documented monumental Iron Age I dry-stone enclosures in the Jordan Valley and eastern Samaria shaped like giant footprints or sandals—notably Bedhat esh-Sha’ab (169 × 88 m, ~370 m perimeter wall, ~2 m paved peripheral processional circuit) and el-‘Unuq (248 × 70 m). They provide intriguing Iron I gathering-site context alongside Israel’s initial fourteen-year station at Gilgal, though scholars debate whether these enclosures served as cultic assembly grounds or large seasonal pastoral corrals.',
    citations: [
      cite('Zertal & Bar, Manasseh Hill Country Survey / Haifa Univ.', '1999–2024', 'Maps and probes Bedhat esh-Sha’ab (169 × 88 m, ~370 m wall, 2 m circuit) and el-‘Unuq (248 × 70 m) Iron I enclosures.'),
      cite('Yehoshua', '4:19; 5:9–10', 'Records Israel’s crossing of the Jordan on 10 Nisan and encampment at Gilgal.'),
      cite('Bavli Zevachim', '118b', 'States that the Mishkan stood at Gilgal for fourteen years during the conquest and division of the Land.'),
    ],
    reconciliation: 'No inscription or definitive archaeological link identifies either site with the biblical Gilgal; the cultic-assembly versus pastoral-corral debate remains open.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Excavated Iron I dry-stone enclosures in the Jordan Valley. Identification as biblical Gilgal or cultic “footprint” shrines remains a scholarly hypothesis.',
    certaintyHe: 'מתחמי אבן יבשה מתקופת הברזל א׳ בבקעת הירדן. זיהוים עם הגלגל המקראי או כמתחמי כינוס פולחניים נותר השערה מחקרית.',
    hebrew: {
      dimension: 'בדחת א־שעב: 169 × 88 מ׳ (קיר היקפי כ־370 מ׳) · אל־עונוק: 248 × 70 מ׳',
      summary: 'סקרים וחפירות בראשות אדם זרטל ושי בר (אוניברסיטת חיפה) תיעדו מתחמי אבן יבשה מונומנטליים מתקופת הברזל א׳ בבקעת הירדן ובמזרח השומרון שצורתם דומה לסנדל או לכף רגל — ובראשם בדחת א־שעב (169 × 88 מ׳, קיר היקפי כ־370 מ׳ ומסלול מרוצף ברוחב כ־2 מ׳) ואל־עונוק (248 × 70 מ׳). המתחמים מספקים הקשר לכינוסים רחבים בתקופת הברזל א׳ לצד חניית הגלגל, אם כי חוקרים חלוקים אם שימשו אתרי התכנסות ומועד או מכלאות צאן עונתיות.',
      citations: [
        cite('זרטל ובר, סקר הר מנשה ואוניברסיטת חיפה', '1999–2024', 'ממפה וחופר את מתחמי בדחת א־שעב (169 × 88 מ׳, קיר כ־370 מ׳, מסלול 2 מ׳) ואל־עונוק (248 × 70 מ׳).'),
        cite('יהושע', 'ד׳, י״ט; ה׳, ט׳–י׳', 'מתעד את מעבר הירדן בי׳ בניסן ואת החנייה בגלגל.'),
        cite('בבלי זבחים', 'קי״ח ע״ב', 'מונה ארבע־עשרה שנה שבהן עמד המשכן בגלגל בימי כיבוש הארץ וחילוקה.'),
      ],
      reconciliation: 'אין כתובת או ראיה חותכת המזהה את אחד האתרים עם הגלגל המקראי; הדיון בין פירוש פולחני־התכנסות לבין מכלאה רועית נותר פתוח.',
    },
  }),

  archEntry({
    id: 'mount_eival_altar_archaeology',
    era: 'mishkan',
    titleEn: 'Mount Eival Iron I Structure & Altar Debate · Archaeological Context',
    titleHe: 'המבנה בהר עיבל ומחלוקת המזבח · הקשר ארכאולוגי',
    dimension: '9 × 7 m unhewn stone structure · 7 × 1.2 m ramp (no steps) · 942 bones',
    summary: 'Adam Zertal’s 1982–1989 excavations on Mount Eival exposed a rectangular unhewn fieldstone structure (9 × 7 m) accessed by a 7 × 1.2 m sloping ramp with NO steps, encircled by a 1.2–1.5 m stone ledge (sovev), built atop an earlier 2 m Stratum II circular core, with traces of ~3 cm lime plaster. Liora Kolska Horwitz analyzed 942 identifiable bones—exclusively kosher species (sheep, goats, cattle, plus ~10% fallow deer, a wild ruminant not offered on the regular Temple altar). Zertal linked it to Yehoshua’s altar, while other archaeologists proposed a farmstead or watchtower. Separately, a 2023 Heritage Science claim regarding a folded lead tablet from Zertal’s dump pile drew sharp peer-reviewed rebuttals in IEJ 73:2 (including Maeir, Rollston, Mazar, and Yahalom-Mack) contesting both readability and dating.',
    citations: [
      cite('Zertal, Tel Aviv 13–14 & Horwitz (faunal report)', '1986–1987', 'Documents the 9 × 7 m unhewn structure, 7 × 1.2 m stepless ramp, 1.2–1.5 m ledge, 2 m circular core, ~3 cm lime plaster, and 942 kosher bones (~10% fallow deer).'),
      cite('Yehoshua', '8:30–35', 'Records the unhewn-stone altar built on Mount Eival and the inscribed plastered stones of the Torah.'),
      cite('Bavli Sotah', '33b', 'Preserves the Tannaitic dispute between R’ Yehudah and R’ Elazar on whether the plastered stones stood at Mount Eival/Gerizim or near the Jordan.'),
      cite('Israel Exploration Journal 73:2 (Maeir, Rollston, Mazar, Yahalom-Mack)', '2023', 'Publishes peer-reviewed epigraphic and metallurgical critiques contesting the 2023 Heritage Science reading of the Mount Eival lead object.'),
    ],
    reconciliation: 'Strictly neutral presentation of both Zertal’s altar hypothesis and alternative/critical views, including the unresolved Sotah 33b debate and contested 2023 lead-object readings. Excavated Egyptian scarabs and the contested lead object are excluded from all 3D visuals.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Excavated Iron I structure (Zertal 1982–1989) with open scholarly debates over function and the contested 2023 lead object. Scarabs and lead object excluded from 3D visuals.',
    certaintyHe: 'מבנה חפור מתקופת הברזל א׳ (זרטל 1982–1989) שלצדדיו מחלוקת פתוחה על תפקודו ועל עצם העופרת השנוי במחלוקת מ־2023. חרפושיות ועצם העופרת מוחרגים מן התצוגה התלת־ממדית.',
    hebrew: {
      dimension: 'מבנה אבני גוויל 9 × 7 מ׳ · כבש 7 × 1.2 מ׳ (ללא מדרגות) · 942 עצמות',
      summary: 'חפירותיו של אדם זרטל בהר עיבל (1982–1989) חשפו מבנה מלבני מאבני גוויל (9 × 7 מ׳) שאליו עולה כבש משופע (7 × 1.2 מ׳) ללא מדרגות, מוקף מדף אבן ברוחב 1.2–1.5 מ׳ (״סובב״), שנבנה על גבי ליבה עגולה קדומה בקוטר 2 מ׳ (שכבה 2), עם שרידי טיח סיד בעובי כ־3 ס״מ. ליאורה קולסקה הורביץ זיהתה 942 עצמות ממינים כשרים בלבד (צאן, בקר וכ־10% יחמור — חיית בר שאינה קרבן מזבח רגיל). זרטל זיהה את המבנה כמזבח יהושע, בעוד חוקרים אחרים הציעו מגדל שמירה או חווה. בנפרד, טענת מאמר מ־2023 על כתובת קללה בעצם עופרת מקופלת משפכי החפירה עוררה ביקורת שפיטה חריפה (כולל מאיר, רולסטון, מזר ויהלום־מק) המערערת על קריאות הכתובת ותיארוכה.',
      citations: [
        cite('זרטל, כתב העת תל אביב 13–14 ודוח הורביץ', '1986–1987', 'מתעד מבנה 9 × 7 מ׳, כבש 7 × 1.2 מ׳ ללא מדרגות, מדף 1.2–1.5 מ׳, ליבה עגולה של 2 מ׳, טיח סיד 3 ס״מ ו־942 עצמות כשרות (כ־10% יחמור).'),
        cite('יהושע', 'ח׳, ל׳–ל״ה', 'מתאר את בניית מזבח אבנים שלמות בהר עיבל ואת כתיבת התורה על אבנים מסוידות בסיד.'),
        cite('בבלי סוטה', 'ל״ג ע״ב', 'משמר את מחלוקת רבי יהודה ורבי אלעזר אם האבנים המסוידות הועמדו בהר עיבל וגריזים או סמוך לירדן.'),
        cite('כתב העת לחקר ארץ ישראל 73:2 (מאיר, רולסטון, מזר ויהלום־מק)', '2023', 'מפרסם ביקורת שפיטה אפיגרפית ומטלורגית החולקת על קריאת עצם העופרת מ־2023 מהר עיבל.'),
      ],
      reconciliation: 'הצגה מאוזנת של השערת המזבח של זרטל לצד פירושים חלופיים, מחלוקת חז״ל בסוטה ל״ג ע״ב והמחלוקת סביב עצם העופרת. חרפושיות מצריות ועצם העופרת מוחרגים מן הדגם התלת־ממדי.',
    },
  }),

  archEntry({
    id: 'izbet_sartah_early_epigraphy',
    era: 'mishkan',
    titleEn: '‘Izbet Sartah Abecedary & Early Alphabetic Epigraphy · Archaeological Context',
    titleHe: 'אוסטרקון עזבת צרטה וכתובות אלפבית מוקדמות · הקשר ארכאולוגי',
    dimension: 'Ostracon: 16 × 9 cm · 22-letter abecedary (pe before ayin)',
    summary: 'Three early alphabetic finds illustrate literacy in the Judges and early-monarchy horizon: (1) the 16 × 9 cm ‘Izbet Sartah ostracon (proposed candidate for Eben-Ezer, 12th–11th c. BCE), whose fifth line preserves a 22-letter abecedary placing pe before ayin—the exact acrostic sequence found in Eichah 2–4; (2) the 2021 Khirbet el-Ra‘i ink inscription reading Yeruba‘al (c. 1100 BCE), confirming the biblical Judge-era personal name (Shoftim 6:32); and (3) the 2022 Tel Lachish ivory comb (~1700 BCE) bearing the earliest known full alphabetic sentence.',
    citations: [
      cite('Kochavi & Demsky, ‘Izbet Sartah Ostracon', '1976–1986', 'Publishes the 16 × 9 cm incised sherd with five lines of early alphabetic script including a pe-before-ayin abecedary.'),
      cite('Garfinkel, Ganor & Rollston, Khirbet el-Ra‘i; Lachish Comb', '2021–2022', 'Documents the c. 1100 BCE ink Yeruba‘al sherd and the ~1700 BCE Canaanite ivory comb inscription from Tel Lachish.'),
      cite('Shmuel I 4:1; Shoftim 6:32; Eichah 2–4', 'Tanach', 'Attests Eben-Ezer, the name Yeruba‘al, and the pe-before-ayin alphabetic acrostic order.'),
    ],
    reconciliation: 'The Yeruba‘al inscription confirms a period-authentic name rather than proving identity with Gideon; identifying ‘Izbet Sartah with Eben-Ezer remains a plausible geographic proposal.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Peer-reviewed early alphabetic inscriptions from ‘Izbet Sartah, Khirbet el-Ra‘i, and Tel Lachish. Personal/site identifications remain probable rather than proven.',
    certaintyHe: 'כתובות אלפבית מוקדמות שפיטות מעזבת צרטה, מחורבת אל־ראעי ומתל לכיש. זיהוי האתר או בעל השם עם דמויות המקרא הוא סביר אך לא מוכח.',
    hebrew: {
      dimension: 'אוסטרקון: 16 × 9 ס״מ · אלפבית בן 22 אותיות (פ״א לפני עי״ן)',
      summary: 'שלוש כתובות קדומות ממחישות את תפוצת הכתב בימי השופטים וראשית המלוכה: (1) אוסטרקון עזבת צרטה (16 × 9 ס״מ, המאות ה־12–11 לפנה״ס; אתר מוצע לאבן העזר), שבו שורה חמישית משמרת אלפבית של 22 אותיות עם פ״א לפני עי״ן — סדר האקרוסטיכון שבאיכה פרקים ב׳–ד׳; (2) כתובת בדיו מחורבת אל־ראעי (2021, סביב 1100 לפנה״ס) הנושאת את השם ״ירבעל״ (שופטים ו׳, ל״ב); ו־(3) מסרק שנהב מתל לכיש (2022, סביב 1700 לפנה״ס) ועליו המשפט האלפביתי השלם הקדום ביותר הידוע.',
      citations: [
        cite('כוכבי ודמסקי, אוסטרקון עזבת צרטה', '1976–1986', 'מפרסם חרס חרות בגודל 16 × 9 ס״מ עם חמש שורות כתב ואלפבית שבו פ״א קודמת לעי״ן.'),
        cite('גרפינקל, גנור ורולסטון, חורבת אל־ראעי ומסרק לכיש', '2021–2022', 'מתעד את כתובת ״ירבעל״ (סביב 1100 לפנה״ס) ואת מסרק השנהב הכנעני מתל לכיש (סביב 1700 לפנה״ס).'),
        cite('שמואל א׳ ד׳, א׳; שופטים ו׳, ל״ב; איכה ב׳–ד׳', 'תנ״ך', 'מעיד על אבן העזר, השם ירבעל וסדר הפ״א שלפני העי״ן באקרוסטיכון.'),
      ],
      reconciliation: 'הכתובת ״ירבעל״ מאששת שם אותנטי לתקופה ואינה מוכיחה כי מדובר בגדעון עצמו; זיהוי עזבת צרטה עם אבן העזר הוא הצעה גאוגרפית סבירה.',
    },
  }),

  archEntry({
    id: 'ark_stations_beth_shemesh_kiryat_yearim',
    era: 'mishkan',
    titleEn: 'Ark Stations · Tel Beth-Shemesh & Kiryat Ye’arim · Archaeological Context',
    titleHe: 'תחנות הארון · תל בית שמש וקריית יערים · הקשר ארכאולוגי',
    dimension: 'Beth-Shemesh: 8.5 × 8.5 m · Kiryat Ye’arim podium: 150 × 110 m, 3 m walls',
    summary: 'At Tel Beth-Shemesh, Shlomo Bunimovitz and Zvi Lederman (2019) uncovered an elevated 8.5 × 8.5 m square building (Iron I) enclosing a large flat stone slab, tentatively linked to the “great stone” where the Aron rested (I Shmuel 6:14–15)—though Shmuel places that stone outdoors in Yehoshua’s field rather than inside a walled structure. Farther east at Kiryat Ye’arim (Deir el-Azar), Israel Finkelstein, Thomas Römer, and Christophe Nicolle (2017–2026) mapped a monumental 150 × 110 m hilltop podium retained by 3 m walls; optically stimulated luminescence (OSL) dating placed major construction in Iron Age IIB, fueling active scholarly debate with Nadav Na’aman and Avraham Faust over earlier Iron I origins.',
    citations: [
      cite('Bunimovitz & Lederman, Tel Beth-Shemesh Excavations', '2019', 'Reports the 8.5 × 8.5 m square Iron I building and flat horizontal stone slab; notes stratigraphic complexities and outdoor-vs.-indoor nuance.'),
      cite('Finkelstein, Römer & Nicolle, Kiryat Ye’arim Expeditions', '2017–2026', 'Documents the 150 × 110 m podium and 3 m retaining walls with Iron IIB OSL dates, alongside Na’aman and Faust’s interpretive responses.'),
      cite('Shmuel I', '6:14–15; 7:1–2', 'Describes the Aron arriving at Beth-Shemesh’s great stone and remaining twenty years at Avinadav’s hill house in Kiryat Ye’arim.'),
    ],
    reconciliation: 'Honest caveats: Tanach places Beth-Shemesh’s great stone in an open field, and Kiryat Ye’arim’s massive podium is largely dated to Iron IIB rather than proven Iron I.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Excavated Iron I–IIB structures at Tel Beth-Shemesh and Kiryat Ye’arim; direct Ark-station links and podium dating remain actively debated.',
    certaintyHe: 'מבנים חפורים בתל בית שמש ובקריית יערים; הקשר הישיר לתחנות הארון ותיארוך הבמה העליונה שרויים במחלוקת מחקרית פעילה.',
    hebrew: {
      dimension: 'בית שמש: 8.5 × 8.5 מ׳ · בימת קריית יערים: 150 × 110 מ׳, קירות בעובי 3 מ׳',
      summary: 'בתל בית שמש חשפו שלמה בונימוביץ וצבי לדרמן (2019) מבנה מרובע מוגבה (8.5 × 8.5 מ׳, ברזל א׳) ובו לוח אבן שטוח גדול, שהוצע כזכר ל״אבן הגדולה״ שעליה הונח הארון (שמואל א׳ ו׳, י״ד–ט״ו) — אך יש לסייג כי הכתוב מציב את האבן בשדה יהושע הפתוח ולא בתוך מבנה. מזרחה משם, בקריית יערים (דיר אל־עזר), תיעדו ישראל פינקלשטיין, תומאס רמר וכריסטוף ניקול (2017–2026) בימת ענק בגודל 150 × 110 מ׳ המוחזקת בקירות בעובי 3 מ׳; תיארוך אופטי שיבץ את הבנייה המרכזית לתקופת הברזל ב׳ (המאה ה־8 לפנה״ס), והצית דיון ער עם נדב נאמן ואברהם פאוסט על שורשיה האפשריים בברזל א׳.',
      citations: [
        cite('בונימוביץ ולדרמן, חפירות תל בית שמש', '2019', 'מתעד מבנה מרובע (8.5 × 8.5 מ׳) ולוח אבן שטוח, ומציין מורכבות שכבתית והבדל בין פנים מבנה לשדה פתוח.'),
        cite('פינקלשטיין, רמר וניקול, משלחת קריית יערים', '2017–2026', 'מציג את הבמה (150 × 110 מ׳) וקירות התמך (3 מ׳) עם תיארוך אופטי לברזל ב׳ (המאה ה־8 לפנה״ס), לצד תגובות נאמן ופאוסט.'),
        cite('שמואל א׳', 'ו׳, י״ד–ט״ו; ז׳, א׳–ב׳', 'מתאר את בוא הארון לאבן הגדולה בבית שמש ואת שהותו עשרים שנה בבית אבינדב בגבעה בקריית יערים.'),
      ],
      reconciliation: 'סייגים נדרשים: בתנ״ך עמדה האבן הגדולה בבית שמש בשדה פתוח, ובימת קריית יערים העצומה מתוארכת בעיקרה לברזל ב׳ (המאה ה־8 לפנה״ס) ולא הוכחה כשכבת ברזל א׳.',
    },
  }),

  archEntry({
    id: 'givon_and_nov_mishkan_stations',
    era: 'givon',
    titleEn: 'Givon (el-Jib) & Unconfirmed Site of Nov · Archaeological Context',
    titleHe: 'גבעון (אל־ג׳יב) והאתר הלא מאומת של נוב · הקשר ארכאולוגי',
    dimension: 'Great Pool: 11.3 m diameter × 25 m deep · 79 spiral steps · 61–62 handles',
    summary: 'James Pritchard’s 1956–1962 excavations at el-Jib positively identified biblical Givon via 61–62 incised Iron II jar handles bearing the Hebrew toponym גבען, alongside 63 rock-cut wine cellars and the monumental Great Pool—a limestone cylinder 11.3 m wide descending 25 m with 79 spiral rock-cut steps. This anchors the setting of Shlomo’s offerings at Givon and the 57 combined years assigned by Chazal to Nov and Givon after Shiloh’s fall. By contrast, biblical Nov—traditionally placed along the Mount Scopus / Shu’afat ridge north of Jerusalem—remains archaeologically unconfirmed.',
    citations: [
      cite('Pritchard, Gibeon / el-Jib Excavations', '1956–1962', 'Exposes the 11.3 × 25 m Great Pool with 79 spiral steps, 61–62 גבען inscribed handles, and 63 rock-cut wine cellars.'),
      cite('Melachim I', '3:4', 'Records Shlomo traveling to Givon, the great high place, to offer a thousand burnt offerings before the First Temple was built.'),
      cite('Bavli Zevachim', '118b', 'Counts 57 combined years for the Mishkan stations at Nov and Givon following Shiloh’s destruction.'),
    ],
    reconciliation: 'The city identification of Givon is securely attested epigraphically, but the exact location of the Mishkan platform there—and the site of Nov itself—remain unlocated.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Firmly identified site of Givon (el-Jib) with Iron II גבען handles; exact Mishkan location at Givon and the site of Nov remain unconfirmed.',
    certaintyHe: 'זיהוי ודאי של העיר גבעון (אל־ג׳יב) באמצעות ידיות ״גבען״; מקומו המדויק של המשכן בה ומיקומה של נוב אינם מאומתים.',
    hebrew: {
      dimension: 'הבריכה הגדולה: קוטר 11.3 מ׳ ועומק 25 מ׳ · 79 מדרגות לולייניות · 61–62 ידיות',
      summary: 'חפירות ג׳יימס פריצ׳רד באל־ג׳יב (1956–1962) זיהו בוודאות את גבעון המקראית באמצעות 61–62 ידיות קנקנים מתקופת הברזל ב׳ שעליהן חרוט השם ״גבען״, לצד 63 מרתפי יין חצובים בסלע והבריכה הגדולה — גליל סלע בקוטר 11.3 מ׳ ובעומק כולל של 25 מ׳ עם 79 מדרגות לולייניות. ממצאים אלה מעגנים את הרקע הגאוגרפי לזבחיו של שלמה בגבעון ולחמישים ושבע השנים המשותפות של נוב וגבעון אחר חורבן שילה. לעומת זאת, אתרה של נוב — המשוער לאורך רכס הר הצופים ושועפט שמצפון לירושלים — אינו מאומת ארכאולוגית.',
      citations: [
        cite('פריצ׳רד, חפירות גבעון (אל־ג׳יב)', '1956–1962', 'חושף את הבריכה הגדולה (11.3 × 25 מ׳, 79 מדרגות לולייניות), 61–62 ידיות ״גבען״ ו־63 מרתפי יין.'),
        cite('מלכים א׳', 'ג׳, ד׳', 'מתאר את עליית שלמה המלך לגבעון להקריב אלף עולות קודם בניית בית המקדש.'),
        cite('בבלי זבחים', 'קי״ח ע״ב', 'מונה 57 שנים משותפות למשכן בנוב ובגבעון לאחר חורבן שילה.'),
      ],
      reconciliation: 'זיהוי העיר גבעון מבוסס אפיגרפית, אך מיקום בימת המשכן שבה — כמו גם מיקומה של נוב עצמה — טרם אותרו.',
    },
  }),

  archEntry({
    id: 'khirbet_qeiyafa_shrine_and_ostracon',
    era: 'mishkan',
    titleEn: 'Khirbet Qeiyafa · Limestone Shrine Model & Ostracon · Archaeological Context',
    titleHe: 'חירבת קייאפה · דגם מקדש מאבן גיר והאוסטרקון · הקשר ארכאולוגי',
    dimension: 'Limestone model: 35 × 21 × 26 cm (10 × 20 cm door) · Ostracon: 15 × 16.5 cm',
    summary: 'At the fortified single-period border town of Khirbet Qeiyafa overlooking the Elah Valley (~1020–980 BCE; Israel Museum), Yosef Garfinkel and Saar Ganor (2007–2013) recovered an aniconic carved limestone shrine model (35 × 21 × 26 cm) featuring a 10 × 20 cm (1:2 ratio) triple-recessed doorway and 7 groups of 3 roof triglyphs—echoing architectural terms in I Melachim 6:31–33 and 7:4–5—with no deity images. Excavations also yielded a 15 × 16.5 cm five-line ink ostracon using early alphabetic script (exact translation still debated). Under Article II, a companion clay shrine model sculpted with lions and birds is noted strictly in text and excluded from 3D visuals.',
    citations: [
      cite('Garfinkel & Ganor, Khirbet Qeiyafa Excavations (Israel Museum)', '2007–2013', 'Documents the 35 × 21 × 26 cm aniconic limestone model (10 × 20 cm recessed door; 7 × 3 triglyphs) and 15 × 16.5 cm ostracon.'),
      cite('Melachim I', '6:31–33; 7:4–5', 'Describes recessed/stepped sanctuary doorways and ordered beams across the Solomonic building.'),
      cite('Shmuel I', '17:1–2', 'Situates the Elah Valley confrontation directly below the Khirbet Qeiyafa ridge.'),
    ],
    reconciliation: 'The limestone model illustrates early Judahite architectural framing in stone without depicting the Beis HaMikdash itself. The companion clay model with sculpted lions and birds is excluded from 3D visuals under Article II.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Excavated ~1020–980 BCE finds displayed at the Israel Museum. Companion clay lion/bird model excluded from 3D visuals (text-only note).',
    certaintyHe: 'ממצאים חפורים מסביב ל־1020–980 לפנה״ס במוזיאון ישראל. דגם החרס הנוסף עם אריות וציפורים מוחרג מן התצוגה התלת־ממדית.',
    hebrew: {
      dimension: 'דגם אבן גיר: 35 × 21 × 26 ס״מ (פתח 10 × 20 ס״מ) · אוסטרקון: 15 × 16.5 ס״מ',
      summary: 'בעיר המבוצרת חירבת קייאפה המשקיפה על עמק האלה (סביב 1020–980 לפנה״ס; מוזיאון ישראל) חשפו יוסף גרפינקל וסער גנור (2007–2013) דגם מקדש מאבן גיר ללא דמות אליל (35 × 21 × 26 ס״מ), הכולל פתח שקוע־משולש בגודל 10 × 20 ס״מ (יחס 1:2) ו־7 קבוצות של 3 עיטורי קורות גג — המקבילים למונחי אדריכלות במלכים א׳ ו׳–ז׳. כן נמצא אוסטרקון דיו בן חמש שורות (15 × 16.5 ס״מ) בכתב אלפביתי קדום שתרגומו המדויק עודנו שנוי במחלוקת. דגם חרס מקביל הנושא פיסולי אריות וציפורים מוזכר כאן כטקסט בלבד ומוחרג מן הדגם התלת־ממדי.',
      citations: [
        cite('גרפינקל וגנור, חפירות חירבת קייאפה (מוזיאון ישראל)', '2007–2013', 'מתעד את דגם אבן הגיר (35 × 21 × 26 ס״מ, פתח 10 × 20 ס״מ, 7 × 3 עיטורי גג) ואת האוסטרקון (15 × 16.5 ס״מ).'),
        cite('מלכים א׳', 'ו׳, ל״א–ל״ג; ז׳, ד׳–ה׳', 'מתאר פתחי קודש שקועים וסדר קורות ומחזות בבניין שלמה.'),
        cite('שמואל א׳', 'י״ז, א׳–ב׳', 'ממקם את מערכת עמק האלה למרגלות רכס חירבת קייאפה.'),
      ],
      reconciliation: 'דגם האבן ממחיש סגנון בנייה אזורי קדום ואינו דגם של בית המקדש. דגם החרס הנוסף בעל הדמויות מוחרג מכל תצוגה תלת־ממדית.',
    },
  }),

  // =========================================================================
  // SHILOH ERA (6 entries)
  // =========================================================================
  archEntry({
    id: 'shiloh_ceramic_pomegranate',
    era: 'shiloh',
    titleEn: 'Tel Shiloh · Ceramic Pomegranate Pendant (2018) & 2024 Faience Find · Archaeological Context',
    titleHe: 'תל שילה · תליון רימון חרס (2018) וממצא הפיאנס (2024) · הקשר ארכאולוגי',
    dimension: '43 × 29 mm · 17 mm calyx · 3 mm hole · solid clay (2.5YR 8/3)',
    summary: 'In 2018, the ABR expedition recovered a ceramic pomegranate pendant from Area H1, Square AH29, Locus 7 at Tel Shiloh, published in a peer-reviewed paper by Michael Lopez, Scott Stripling, and David Ben-Shlomo (JSRS 28(1), 2019). The piece measures 43 × 29 mm with a 17 mm calyx, is formed from SOLID light pink-buff clay (Munsell 2.5YR 8/3), and carries a 3 mm post-firing suspension hole. In 2024 the team also preliminarily announced a smaller faience pomegranate ornament (awaiting peer-reviewed final publication). These finds echo the pomegranate motif of the Kohen Gadol’s me’il, though distinct from the woven wool rimmonim of the Torah. Unrelated to the unprovenanced “Ivory Pomegranate,” which is excluded as a likely forgery.',
    citations: [
      cite('Lopez, Stripling & Ben-Shlomo, JSRS 28(1)', '2019', 'Peer-reviewed publication of the 2018 Area H1 Sq. AH29 Locus 7 ceramic pomegranate (43 × 29 mm, 17 mm calyx, solid 2.5YR 8/3 clay, 3 mm post-firing hole).'),
      cite('ABR Tel Shiloh Field Announcement (preliminary)', '2024', 'Reports a smaller faience pomegranate ornament pending peer-reviewed final publication.'),
      cite('Shemos', '28:33–34', 'Prescribes woven wool pomegranates alternating with golden bells around the hem of the Kohen Gadol’s me’il.'),
    ],
    reconciliation: 'A solid ceramic pendant serves as regional cultic-motif context rather than a vestment pomegranate from the Mishkan. The disputed unprovenanced “Ivory Pomegranate” forgery is completely excluded.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Peer-reviewed 2018 ceramic pomegranate (43 × 29 mm, solid clay) separated clearly from the preliminary 2024 faience report; excludes the forged “Ivory Pomegranate.”',
    certaintyHe: 'ממצא שפיט של רימון חרס מלא מ־2018 (43 × 29 מ״מ) המופרד בבירור מדיווח הפיאנס הראשוני של 2024; ללא ״רימון השנהב״ המזויף.',
    hebrew: {
      dimension: '43 × 29 מ״מ · גביע 17 מ״מ · נקב 3 מ״מ · חרס מלא (ורוד־בהיר)',
      summary: 'בשנת 2018 נחשף בתל שילה (שטח ח׳1, ריבוע א״ח29, לוקוס 7) תליון רימון מחרס, שפורסם במאמר שפיט של מייקל לופז, סקוט סטריפלינג ודוד בן־שלמה (2019). מידותיו 43 × 29 מ״מ, רוחב הגביע 17 מ״מ, גופו עשוי חרס מלא בגוון ורוד־בהיר, ובו נקב תלייה בקוטר 3 מ״מ שנקדח לאחר הצריפה. בשנת 2024 דווח באופן ראשוני גם על עיטור רימון קטן מפיאנס (ממתין לפרסום שפיט). ממצאים אלה מהדהדים את דגם הרימונים שבשולי מעיל הכהן הגדול, אך הם חומר אחר מרימוני הצמר הארוגים של התורה ואינם קשורים ל״רימון השנהב״ המזויף שהוצא מן הקטלוג.',
      citations: [
        cite('לופז, סטריפלינג ובן־שלמה, מחקרי יהודה ושומרון 28(1)', '2019', 'פרסום שפיט של רימון החרס משנת 2018 (43 × 29 מ״מ, גביע 17 מ״מ, חרס מלא, נקב 3 מ״מ לאחר צריפה).'),
        cite('משלחת תל שילה — דיווח עונתי (ראשוני)', '2024', 'מדווח על רימון פיאנס קטן הממתין לפרסום מדעי שפיט.'),
        cite('שמות', 'כ״ח, ל״ג–ל״ד', 'מצווה על רימוני תכלת, ארגמן ותולעת שני לסירוגין עם פעמוני זהב בשולי מעיל הכהן הגדול.'),
      ],
      reconciliation: 'תליון חרס מלא משמש הקשר למוטיב הרימון המקומי ואינו רימון ממעיל הכהן הגדול. ״רימון השנהב״ חסר המוצא והמזויף מוחרג מן הקטלוג לחלוטין.',
    },
  }),

  archEntry({
    id: 'shiloh_collared_rim_pithoi',
    era: 'shiloh',
    titleEn: 'Tel Shiloh · Collared-Rim Pithoi, Charred Grain & 1050–1000 BCE Destruction · Archaeological Context',
    titleHe: 'תל שילה · קנקני שפת צווארון, דגן חרוך וחורבן 1050–1000 לפנה״ס · הקשר ארכאולוגי',
    dimension: 'Pithoi ~1.0–1.1 m (110–200 L) · ¹⁴C 2863 ± 16 BP (1050–1000 cal BCE)',
    summary: 'Israel Finkelstein, Shlomo Bunimovitz, and Zvi Lederman (1981–1984; Shiloh, 1993) excavated pillared storage rooms in Area C (Buildings 335 and 312) housing seven large Iron Age I collared-rim pithoi (~1.0–1.1 m tall, 110–200 L each). Silo 1462 yielded ~74 L of charred grain (wheat mixed with ~28% barley and virtually zero insect damage, suggesting sealed short-term storage cut short by fire), alongside charred raisins recalling Shiloh’s vineyards (Shoftim 21:20–21). High-precision radiocarbon dating by Finkelstein and Piasetzky (2006/2009) places the fierce Stratum V conflagration at 2863 ± 16 BP (1050–1000 cal BCE), broadly aligning with Shiloh’s destruction in I Shmuel 4, Yirmiyahu 7:12, and Tehillim 78:60.',
    citations: [
      cite('Finkelstein, Bunimovitz & Lederman, Shiloh', '1993', 'Documents Buildings 335/312 (7 pithoi, ~1.0–1.1 m, 110–200 L), Silo 1462 charred wheat/28% barley (74 L, no insect damage), and charred raisins.'),
      cite('Finkelstein & Piasetzky, Radiocarbon Studies', '2006 / 2009', 'Dates the Stratum V destruction horizon to 2863 ± 16 BP → 1050–1000 cal BCE.'),
      cite('Shoftim 21:20–21; Shmuel I 4; Yirmiyahu 7:12; Tehillim 78:60', 'Tanach', 'Describes Shiloh’s surrounding vineyards and the catastrophic abandonment and destruction of the Sanctuary.'),
    ],
    reconciliation: 'Radiocarbon dating establishes a major fiery destruction around 1050–1000 BCE consistent with Tanach’s broad horizon, though archaeology alone cannot name the attacking army.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Peer-reviewed Area C excavations, botanical assemblage, and 2863 ± 16 BP radiocarbon date (1050–1000 cal BCE) for Stratum V destruction.',
    certaintyHe: 'ממצאי שטח ג׳ השפיטים, המכלול הבוטני ותיארוך פחמן־14 (2863 ± 16 לפני זמננו, 1050–1000 לפנה״ס) לחורבן שכבה 5.',
    hebrew: {
      dimension: 'קנקנים כ־1.0–1.1 מ׳ (110–200 ל׳) · פחמן־14: 1050–1000 לפנה״ס',
      summary: 'חפירות ישראל פינקלשטיין, שלמה בונימוביץ וצבי לדרמן (1981–1984; פרסום 1993) חשפו בשטח ג׳ מבני עמודים לאחסון (מבנים 335 ו־312) ובהם 7 קנקני שפת צווארון גדולים (כ־1.0–1.1 מ׳ גובה, 110–200 ל׳ כל אחד). ממגורה 1462 הכילה כ־74 ל׳ דגן חרוך (חיטה וכ־28% שעורה, ללא נזקי חרקים — עדות לאחסון אטום שנקטע בפתאומיות), לצד צימוקים חרוכים המהדהדים את כרמי שילה (שופטים כ״א, כ׳–כ״א). תיארוך פחמן־14 מדויק של פינקלשטיין ופיאסצקי (2006/2009) קובע את השריפה הגדולה של שכבה 5 ל־2863 ± 16 שנים לפני זמננו (1050–1000 לפנה״ס), התואמת בקירוב לחורבן שילה שבמקרא.',
      citations: [
        cite('פינקלשטיין, בונימוביץ ולדרמן, תל שילה', '1993', 'מתעד את מבנים 335/312 (7 קנקני ענק, 110–200 ל׳), ממגורה 1462 (74 ל׳ חיטה ושעורה ללא חרקים) וצימוקים חרוכים.'),
        cite('פינקלשטיין ופיאסצקי, מחקרי פחמן־14', '2006 / 2009', 'מתארך את חורבן שכבה 5 ל־1050–1000 לפנה״ס (2863 ± 16 שנים לפני זמננו).'),
        cite('שופטים כ״א, כ׳–כ״א; שמואל א׳ ד׳; ירמיהו ז׳, י״ב; תהילים ע״ח, ס׳', 'תנ״ך', 'מזכיר את כרמי שילה ואת חורבן ונטישת משכן שילה.'),
      ],
      reconciliation: 'התיארוך מוכיח שריפה עזה סביב 1050–1000 לפנה״ס התואמת את האופק המקראי, אך הממצא לבדו אינו מזהה את זהות המחריבים.',
    },
  }),

  archEntry({
    id: 'shiloh_altar_horns_context',
    era: 'shiloh',
    titleEn: 'Tel Shiloh · Limestone Altar Horns (Preliminary 2019 Finds) · Archaeological Context',
    titleHe: 'תל שילה · קרני מזבח מאבן גיר (ממצא ראשוני 2019) · הקשר ארכאולוגי',
    dimension: 'Three detached horns: 38 × 23.5 cm · 18 × 12.5 cm · 38 × 20 cm',
    summary: 'In 2019, the ABR expedition led by Scott Stripling preliminarily reported three carved limestone horns recovered from secondary contexts in Area H1 at Tel Shiloh, measuring approximately 38 × 23.5 cm, 18 × 12.5 cm, and 38 × 20 cm. These finds remain preliminary and await full peer-reviewed publication. Halachically, detached stone horns must be sharply distinguished from the primary Mizbeach HaNechoshes of Moshe—which was copper-plated acacia wood (Shemos 27:1–2)—and from the unhewn-stone altar law (Shemos 20:22; Zevachim 61b, 14:6).',
    citations: [
      cite('ABR Tel Shiloh Preliminary Field Report', '2019', 'Reports three limestone altar horns in secondary Area H1 contexts (38 × 23.5 cm, 18 × 12.5 cm, 38 × 20 cm); pending peer-reviewed final publication.'),
      cite('Bavli Zevachim 61b; Mishnah Zevachim 14:6', 'Chazal', 'Distinguishes the Tabernacle’s copper-clad wooden altar from stone altars and private bamos permitted prior to the Temple.'),
      cite('Shemos', '20:22; 27:1–2', 'Contrasts unhewn stone altars with the horned copper-plated altar of the Mishkan courtyard.'),
    ],
    reconciliation: 'Strictly preliminary: secondary-context limestone horns cannot be equated directly with the Mishkan’s primary copper-overlaid altar.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Preliminary 2019 report (awaiting peer review). Halachically distinct from the copper-plated Mishkan altar per Zevachim 61b and 14:6.',
    certaintyHe: 'דיווח ראשוני מ־2019 (ממתין לפרסום שפיט). נבדל הלכתית ממזבח הנחושת של המשכן לפי זבחים ס״א ע״ב וי״ד, ו׳.',
    hebrew: {
      dimension: 'שלוש קרניים מנותקות: 38 × 23.5 ס״מ · 18 × 12.5 ס״מ · 38 × 20 ס״מ',
      summary: 'בשנת 2019 דיווחה משלחת האגודה לחקר המקרא בראשות סקוט סטריפלינג באופן ראשוני על שלוש קרני אבן גיר מסותתות שנמצאו בהקשר משני בשטח ח׳1 בתל שילה, במידות כ־38 × 23.5 ס״מ, 18 × 12.5 ס״מ ו־38 × 20 ס״מ. הממצאים עודם ראשוניים וממתינים לפרסום מדעי שפיט. מבחינה הלכתית יש להבחין בחדות בין קרני אבן מנותקות לבין מזבח הנחושת של משה (שצופה עץ שיטה בנחושת, שמות כ״ז, א׳–ב׳) ולבין דיני אבנים שלמות (שמות כ׳, כ״ב; זבחים ס״א ע״ב; משנה י״ד, ו׳).',
      citations: [
        cite('דוח שדה ראשוני — תל שילה', '2019', 'מתעד שלוש קרני מזבח מאבן גיר בהקשר משני בשטח ח׳1 (38 × 23.5, 18 × 12.5 ו־38 × 20 ס״מ); ממתין לביקורת עמיתים.'),
        cite('בבלי זבחים ס״א ע״ב; משנה זבחים י״ד, ו׳', 'חז״ל', 'מבחין בין מזבח המשכן המצופה נחושת לבין מזבחות אבן ובמות לפני בניית הבית.'),
        cite('שמות', 'כ׳, כ״ב; כ״ז, א׳–ב׳', 'מפריד בין מזבח אבנים שלמות לבין מזבח הקרניים המצופה נחושת.'),
      ],
      reconciliation: 'ממצא ראשוני בלבד: אין לזהות קרני אבן גיר בהקשר משני כמזבח הנחושת המרכזי של המשכן.',
    },
  }),

  archEntry({
    id: 'shiloh_sacrificial_bones_favissa',
    era: 'shiloh',
    titleEn: 'Tel Shiloh · Sacrificial Bone Deposits & Favissa (Peer-Reviewed vs. Preliminary) · Archaeological Context',
    titleHe: 'תל שילה · מצבורי עצמות קורבנות ובורות גניזה (שפיט מול ראשוני) · הקשר ארכאולוגי',
    dimension: 'Peer-reviewed Area D L407: ~150 m² × 1.5 m (~3,000 LB NISP) · Prelim.: >100,000 frags',
    summary: 'Two distinct datasets must be kept clearly separated: (1) Peer-reviewed—Hellwing, Sadeh, and Kishon (in Finkelstein et al., Shiloh 1993) documented Area D Locus 407 (~150 m² × 1.5 m favissa, ~3,000 Late Bronze identifiable specimens) and Iron I deposits comprising 70–80%+ sheep and goat, 15–23% cattle, near-zero pig, and 30–38% juvenile slaughter, consistent with cultic feasting. (2) Preliminary—ABR / Haskel Greenfield (2017–2025 field reports, awaiting full peer review) report >100,000 bones from the northern slope, ~99% kosher domestic species, and an apparent ~60% right-side limb skew recalling the priestly Shok HaYamin (Vayikra 7:32).',
    citations: [
      cite('Hellwing, Sadeh & Kishon (in Shiloh, 1993)', '1993', 'Peer-reviewed report on Area D Locus 407 (~150 m² × 1.5 m, ~3,000 LB NISP) and Iron I 70–80%+ caprine, 15–23% cattle, near-zero pig, 30–38% juvenile.'),
      cite('ABR / Haskel Greenfield Field Reports (preliminary)', '2017–2025', 'Reports >100,000 bones, ~99% kosher species, and ~60% right-side limb bias; awaiting peer-reviewed final monograph.'),
      cite('Vayikra', '7:32', 'Assigns the right thigh (Shok HaYamin) of peace offerings to the officiating Kohen.'),
    ],
    reconciliation: 'Distinguishes firmly between the peer-reviewed 1993 faunal corpus and the much larger ABR statistical figures, which remain preliminary until full peer-reviewed publication.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Peer-reviewed 1993 Shiloh bone corpus clearly separated from preliminary ABR/Greenfield >100,000-bone and ~60% right-side reports pending peer review.',
    certaintyHe: 'המכלול השפיט משנת 1993 מופרד בבירור מן הדיווחים הראשוניים של משלחת תל שילה (מעל 100,000 עצמות והטיית צד ימין של כ־60%) הממתינים לביקורת עמיתים.',
    hebrew: {
      dimension: 'שטח ד׳ לוקוס 407 (שפיט): כ־150 מ״ר × 1.5 מ׳ (כ־3,000 פריטים) · ראשוני: מעל 100,000 שברים',
      summary: 'יש להפריד בבירור בין שני מערכי נתונים: (1) פרסום שפיט — הלוינג, שדה וקישון (בספר שילה, 1993) תיעדו בשטח ד׳ (לוקוס 407) בור גניזה של כ־150 מ״ר בעומק עד 1.5 מ׳ (כ־3,000 פריטי ברונזה מאוחרת מזוהים), ובשכבות הברזל א׳ נמצאו 70–80% ויותר צאן, 15–23% בקר, כמעט אפס חזיר ו־30–38% בעלי חיים צעירים — דפוס המתאים לאכילת קודשים וזבחים. (2) דיווח ראשוני — האגודה לחקר המקרא והסקל גרינפילד (2017–2025, טרם ביקורת עמיתים מלאה) מדווחים על למעלה מ־100,000 שברי עצמות, כ־99% מינים כשרים והטיה של כ־60% לעצמות רגל ימין המזכירה את שוק הימין (ויקרא ז׳, ל״ב).',
      citations: [
        cite('הלוינג, שדה וקישון (בתוך ספר שילה)', '1993', 'דוח שפיט על לוקוס 407 (כ־150 מ״ר × 1.5 מ׳, כ־3,000 פריטים) וממצא ברזל א׳ של 70–80%+ צאן, 15–23% בקר וכמעט אפס חזיר.'),
        cite('דיווחי שדה — האגודה לחקר המקרא והסקל גרינפילד (ראשוני)', '2017–2025', 'מדווחים על מעל 100,000 עצמות, כ־99% מינים כשרים והטיית כ־60% לצד ימין; ממתינים לפרסום שפיט מלא.'),
        cite('ויקרא', 'ז׳, ל״ב', 'מקצה את שוק הימין של שלמי התודה והנדבה לכהן הזורק את הדם.'),
      ],
      reconciliation: 'הערך מבחין במפורש בין הנתונים השפיטים משנת 1993 לבין המספרים הגדולים והראשוניים שטרם עברו פרסום מדעי סופי.',
    },
  }),

  archEntry({
    id: 'shiloh_northern_plateau_area_h1',
    era: 'shiloh',
    titleEn: 'Tel Shiloh · Northern Plateau, Area H1 Building & 2025 Gate Report · Archaeological Context',
    titleHe: 'תל שילה · הרמה הצפונית, מבנה שטח ח׳1 ושער 2025 · הקשר ארכאולוגי',
    dimension: 'Wilson terrace: ~122–125 × 23.5 m · Area H1 Walls 10, 27, 47, 49, 68, 97',
    summary: 'Charles Wilson (1873) surveyed a ~122–125 × 23.5 m rock-cut terrace across Tel Shiloh’s northern ridge, later investigated by Ze’ev Yeivin, Hananya Hizmi, and Ayala Livyatan Ben-Arie—though popular claims of “Tabernacle post-holes” remain unproven in peer-reviewed literature due to extensive bedrock erosion. Since 2017, ABR preliminary reports (awaiting final peer review) document an east–west monumental wall system in Area H1 (Walls 10, 27, 47, 49, 68, 97, plus a 2026 reported southern wall line explored under a 2:1 hypothesis) and a 2025 preliminary report of a northern multi-chambered gate echoing Eli’s seat beside the gate (I Shmuel 4:13, 18).',
    citations: [
      cite('Wilson (1873); Yeivin; Hizmi & Livyatan Ben-Arie', '1873–2016', 'Surveys the ~122–125 × 23.5 m rock-cut northern plateau and documents heavily eroded bedrock scarps without confirmed post-holes.'),
      cite('ABR Tel Shiloh Preliminary Field Reports', '2017–2026', 'Reports Area H1 east–west building (Walls 10, 27, 47, 49, 68, 97; 2026 south wall, 2:1 hypothesis) and 2025 northern multi-chambered gate; pending peer review.'),
      cite('Shmuel I', '4:13, 18', 'Describes Eli sitting on his chair beside the gate of Shiloh when news arrived from the battlefield.'),
    ],
    reconciliation: 'Pending peer review, neither the Area H1 2:1 building hypothesis nor the 2025 northern gate identification establishes the exact footprint of the Beis Avanim; Zevachim 118a–b governs the model.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Blends peer-reviewed survey history (Wilson, Yeivin, Hizmi) with preliminary 2017–2026 ABR reports pending peer review; exact Mishkan footprint unconfirmed.',
    certaintyHe: 'משלב סקרים שפיטים (וילסון, ייבין, חזמי) עם דיווחים ראשוניים מ־2017–2026 הממתינים לביקורת עמיתים; תווי המשכן המדויק טרם אומת.',
    hebrew: {
      dimension: 'מדרגת וילסון: כ־122–125 × 23.5 מ׳ · קירות 10, 27, 47, 49, 68, 97 בשטח ח׳1',
      summary: 'צ׳רלס וילסון (1873) מדד מדרגה חצובה בגודל כ־122–125 × 23.5 מ׳ ברמה הצפונית של תל שילה, ובהמשך חפרו בה זאב ייבין, חנניה חזמי ואיילה לוויתן בן־אריה — אך טענות פופולריות על ״חורי עמודים של המשכן״ אינן מוכחות בשל סחף עמוק של הסלע. משנת 2017 מדווחת משלחת האגודה לחקר המקרא באופן ראשוני (טרם ביקורת עמיתים סופית) על מערך קירות מזרח–מערב בשטח ח׳1 (קירות 10, 27, 47, 49, 68 ו־97, וקו קיר דרומי מ־2026 הנבדק כהשערת יחס 2:1) וכן דיווח ראשוני מ־2025 על שער צפוני רב־תאי המהדהד את מקום מושב עלי על־יד השער (שמואל א׳ ד׳, י״ג, י״ח).',
      citations: [
        cite('וילסון (1873); ייבין; חזמי ולוויתן בן־אריה', '1873–2016', 'סוקר את הרמה החצובה (כ־122–125 × 23.5 מ׳) ומתעד שחיקה עמוקה בסלע ללא חורי עמודים מוכחים.'),
        cite('דוחות שדה ראשוניים — תל שילה', '2017–2026', 'מתאר מבנה מזרח–מערב בשטח ח׳1 (קירות 10, 27, 47, 49, 68, 97 וקיר דרומי מ־2026) ושער צפוני רב־תאי מ־2025; ממתין לפרסום שפיט.'),
        cite('שמואל א׳', 'ד׳, י״ג, י״ח', 'מתאר את עלי יושב על כסאו יד השער בשילה בציפייה לבשורת המלחמה.'),
      ],
      reconciliation: 'כל עוד לא פורסמו דוחות סופיים שפיטים, אין בהשערת יחס 2:1 בשטח ח׳1 או בשער 2025 הוכחה לתוכנית בית האבנים; המשנה בזבחים קי״ח היא המקור הקובע.',
    },
  }),

  archEntry({
    id: 'shiloh_continuity_siloun_mikvaot',
    era: 'shiloh',
    titleEn: 'Tel Shiloh · Second Temple Mikva’ot, Chalk Vessels & Regional Geography · Text-Only Context',
    titleHe: 'תל שילה · מקוואות בית שני, כלי אבן וגאוגרפיה אזורית · הקשר טקסטואלי בלבד',
    dimension: 'Ein Seilun ~1 km NE · Levonah ~4 km NW · Beis El ~14–16 km S',
    summary: 'Later settlement layers around Khirbet Seilun confirm long-term continuity of the site’s name and Jewish purity observance: Second Temple–period stepped mikva’ot, chalk stone vessels (Keilim 10:1), rock-cut winepresses, and olive presses. Regional landmarks match Shoftim 21:19 directly: Ein Seilun spring (~1 km northeast), the ridge highway Derech HaAvos (~2–3 km west), Levonah (~4 km northwest), and Beis El (~14–16 km south). A later Greek mosaic preserves the toponym Siloun—cited strictly as a text-only geographic witness with zero Byzantine churches or crosses rendered in 3D.',
    citations: [
      cite('Shoftim', '21:19', 'Locates Shiloh north of Beis El, east of the highway ascending from Beis El to Shechem, and south of Levonah.'),
      cite('Mishnah Keilim', '10:1', 'Provides halachic background for Second Temple chalk vessels recovered alongside stepped mikva’ot at Shiloh.'),
      cite('Khirbet Seilun Regional & Mosaic Toponym Survey', 'Text-only record', 'Documents Ein Seilun (~1 km NE), Derech HaAvos (~2–3 km W), Levonah (~4 km NW), Beis El (~14–16 km S), and the Greek place-name Siloun.'),
    ],
    reconciliation: 'Text-only continuity evidence confirming Tel Shiloh’s toponym and Second Temple Jewish life; all Byzantine churches, mosaics, and crosses are excluded from 3D visuals under Article II.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Regional geography, Second Temple mikva’ot/chalk vessels, and text-only Siloun toponym witness. Zero churches or crosses appear in 3D.',
    certaintyHe: 'גאוגרפיה אזורית, מקוואות וכלי אבן מבית שני ועדות טקסטואלית לשם ״סילון״. אין כנסיות או צלבים בדגם התלת־ממדי.',
    hebrew: {
      dimension: 'עין סילון ~1 ק״מ צפ׳־מז׳ · לבונה ~4 ק״מ צפ׳־מע׳ · בית אל ~14–16 ק״מ דרומה',
      summary: 'שכבות מאוחרות יותר בסביבת חירבת סילון מאששות את המשכיות שם האתר ואת שמירת דיני הטהרה בו: מקוואות טהרה מדורגים מימי בית שני, כלי אבן גיר (כלים י׳, א׳), גתות ובתי בד חצובים בסלע. ציוני הדרך האזוריים מתיישבים עם שופטים כ״א, י״ט: מעיין עין סילון (כ־1 ק״מ מצפון־מזרח), דרך האבות (כ־2–3 ק״מ ממערב), לבונה (כ־4 ק״מ מצפון־מערב) ובית אל (כ־14–16 ק״מ מדרום). פסיפס יווני מאוחר משמר את שם המקום ״סילון״ — מוזכר כאן כעדות גאוגרפית טקסטואלית בלבד, ללא כנסיות או צלבים בתלת־ממד.',
      citations: [
        cite('שופטים', 'כ״א, י״ט', 'ממקם את שילה מצפון לבית אל, מזרחה למסילה העולה מבית אל שכמה ומנגב ללבונה.'),
        cite('משנה כלים', 'י׳, א׳', 'נותנת את הרקע ההלכתי לכלי אבן הגיר שנחשפו לצד מקוואות הטהרה בשילה.'),
        cite('סקר סילון ותעודת השם היווני', 'עדות טקסטואלית בלבד', 'מתעד את עין סילון, דרך האבות, לבונה, בית אל ואת השם היווני ״סילון״.'),
      ],
      reconciliation: 'עדות טקסטואלית להמשכיות שם האתר ולחיי יהודים בימי בית שני; כל מבני כנסיות, פסיפסים ביזנטיים וצלבים מוחרגים לחלוטין מן הדגם התלת־ממדי.',
    },
  }),

  // =========================================================================
  // BAYIS RISHON ERA (15 entries)
  // =========================================================================
  archEntry({
    id: 'tmsp_immer_priestly_bulla',
    era: 'bayis_rishon',
    titleEn: 'TMSP · “[…]-yahu ben Immer” Priestly Clay Bulla · Archaeological Context',
    titleHe: 'סינון עפר הר הבית · בולת ״[…]יהו בן אמר״ · הקשר ארכאולוגי',
    dimension: 'Paleo-Hebrew clay bulla · cloth/twine impressions on reverse',
    summary: 'Recovered in 2005 by the Temple Mount Sifting Project (Gabriel Barkay and Zachi Dvira) and published in the Jerusalem Journal of Archaeology (2021), this First Temple Paleo-Hebrew clay bulla reads [...ל]יהו בן אמר (“belonging to […]-yahu, son of Immer”). Its reverse retains woven cloth and twine impressions, echoing sealed fabric pouches (tzeror) used to safeguard Temple treasury silver (II Melachim 12:10–11). Immer was the sixteenth priestly course (I Divrei HaYamim 24:14) and the family of Pashhur ben Immer (Yirmiyahu 20:1).',
    citations: [
      cite('TMSP / Jerusalem Journal of Archaeology', '2021 (found 2005)', 'Publishes the [...ל]יהו בן אמר bulla bearing woven fabric and cord impressions on its reverse.'),
      cite('Divrei HaYamim I', '24:14', 'Designates Immer as the sixteenth of the twenty-four priestly watches (mishmaros).'),
      cite('Yirmiyahu 20:1; Melachim II 12:10–11', 'Tanach', 'Attests Pashhur ben Immer as Temple chief officer and describes tied-and-counted treasury bags (tzeror).'),
    ],
    reconciliation: 'Recovered through wet-sifting without sealed primary stratigraphy; the damaged given name prevents identifying a specific individual member of the Immer priestly house.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Wet-sifted Temple Mount earth find (2005 / JJA 2021) lacking primary stratigraphy; demonstrates authentic First Temple priestly family name.',
    certaintyHe: 'ממצא מסינון עפר הר הבית (2005 / פרסום 2021) ללא הקשר שכבתי ראשוני; מאשש שם משפחת כהונה מימי בית ראשון.',
    hebrew: {
      dimension: 'בולת חרס בכתב עברי קדום · טביעות בד וחוט בגבה',
      summary: 'בשנת 2005 נמצאה במיזם סינון עפר הר הבית (גבריאל ברקאי וצחי דבירה) בולת חרס מימי הבית הראשון (פורסמה ב־2021) הכתובה בכתב עברי קדום: ״[...ל]יהו בן אמר״. בגב הבולה נשמרו טביעות בד ארוג וחוט קשירה, המזכירות שקיות בד צרורות וחתומות ששימשו לאצירת כספי המקדש (מלכים ב׳ י״ב, י׳–י״א). ״אמר״ היה המשמר השישה־עשר של הכהונה (דברי הימים א׳ כ״ד, י״ד) ומשפחת פשחור בן אמר (ירמיהו כ׳, א׳).',
      citations: [
        cite('מיזם סינון עפר הר הבית / כתב העת לארכאולוגיה של ירושלים', '2021 (נמצאה 2005)', 'מפרסם את בולת ״[...ל]יהו בן אמר״ וטביעות האריג והחוט שבגבה.'),
        cite('דברי הימים א׳', 'כ״ד, י״ד', 'מונה את אמר כמשמר השישה־עשר מבין עשרים וארבעה משמרות הכהונה.'),
        cite('ירמיהו כ׳, א׳; מלכים ב׳ י״ב, י׳–י״א', 'תנ״ך', 'מזכיר את פשחור בן אמר כפקיד נגיד בבית המקדש ואת צרור כספי הקודש.'),
      ],
      reconciliation: 'הממצא הגיע מסינון עפר ללא שכבה ארכאולוגית חתומה; השם הפרטי הקטוע אינו מאפשר לזהות איש מסוים מבית אמר.',
    },
  }),

  archEntry({
    id: 'tmsp_yedayah_asayahu_bulla',
    era: 'bayis_rishon',
    titleEn: 'TMSP · “Yedayah [ben] Asayahu” Bulla (July 2025) · Archaeological Context',
    titleHe: 'סינון עפר הר הבית · בולת ״ליד[ע]יה [בן] עשיהו״ (יולי 2025) · הקשר ארכאולוגי',
    dimension: '13 × 11 mm · Paleo-Hebrew clay bulla',
    summary: 'In July 2025, the Temple Mount Sifting Project (Mordechai Ehrlich, Anat Mendel-Geberovich, and Zachi Dvira) announced a tiny 13 × 11 mm First Temple Paleo-Hebrew clay sealing reading ליד[ע]יה [בן] עשיהו (“belonging to Yedayah, [son of] Asayahu”). The name recalls both Asayahu, the royal servant dispatched by King Yoshiyahu (II Melachim 22:12, 14), and Yedayah, a prominent priestly course (I Divrei HaYamim 24:7).',
    citations: [
      cite('TMSP Announcement (Ehrlich, Mendel-Geberovich & Dvira)', 'July 2025', 'Documents the 13 × 11 mm Paleo-Hebrew bulla reading ליד[ע]יה [בן] עשיהו from sifted Temple Mount debris.'),
      cite('Melachim II', '22:12, 14', 'Names Asayahu, servant of King Yoshiyahu, among the delegation sent to Chuldah the prophetess.'),
      cite('Divrei HaYamim I', '24:7', 'Lists Yedayah as the second of the twenty-four priestly courses serving in the Temple.'),
    ],
    reconciliation: 'Wet-sifted without sealed stratigraphy and recently announced in July 2025; prosopographic connection to the biblical Asayahu is chronologically plausible rather than definitively proven.',
    certaintyLevel: 'excavated',
    certaintyEn: 'July 2025 preliminary announcement of a wet-sifted 13 × 11 mm bulla lacking sealed stratigraphy; links to biblical officials remain plausible hypotheses.',
    certaintyHe: 'פרסום מוקדם מיולי 2025 של בולה בגודל 13 × 11 מ״מ מסינון עפר ללא הקשר שכבתי חתום; הזיהוי עם דמויות המקרא סביר אך לא מוכח.',
    hebrew: {
      dimension: '13 × 11 מ״מ · בולת חרס בכתב עברי קדום',
      summary: 'ביולי 2025 פרסם מיזם סינון עפר הר הבית (מרדכי ארליך, ענת מנדל־גברוביץ׳ וצחי דבירה) בולת חרס זעירה (13 × 11 מ״מ) מימי בית ראשון הכתובה בכתב עברי קדום: ״ליד[ע]יה [בן] עשיהו״. השם מזכיר הן את עשיהו עבד המלך ששלח יאשיהו אל חולדה הנביאה (מלכים ב׳ כ״ב, י״ב, י״ד) והן את משמר הכהונה ידעיה (דברי הימים א׳ כ״ד, ז׳).',
      citations: [
        cite('מיזם סינון עפר הר הבית (ארליך, מנדל־גברוביץ׳ ודבירה)', 'יולי 2025', 'מתעד את הבולה בגודל 13 × 11 מ״מ ״ליד[ע]יה [בן] עשיהו״ מעפר הר הבית המנופה.'),
        cite('מלכים ב׳', 'כ״ב, י״ב, י״ד', 'מונה את עשיהו עבד המלך במשלחת יאשיהו אל חולדה הנביאה.'),
        cite('דברי הימים א׳', 'כ״ד, ז׳', 'מזכיר את ידעיה כמשמר השני ממשמרות הכהונה.'),
      ],
      reconciliation: 'הבולה נתגלתה בסינון עפר ללא הקשר שכבתי ופורסמה ביולי 2025; הקשר הישיר לעשיהו המקראי סביר מבחינת התקופה אך אינו מוכח סופית.',
    },
  }),

  archEntry({
    id: 'ophel_solomonic_wall_gatehouse',
    era: 'bayis_rishon',
    titleEn: 'Ophel · Solomonic-Era Wall & Four-Chambered Gatehouse · Archaeological Context',
    titleHe: 'העופל · חומה ושער ארבעת התאים מימי בית ראשון · הקשר ארכאולוגי',
    dimension: '~70 m wall · 10.4 × 14.8 m gate · Tower B ~23 × 18 m · Tower A ~7.5 × 15 m',
    focusAmos: { pos: [95, -20, 565], target: [0, -56, 473], fov: 52 },
    summary: 'Eilat Mazar’s Hebrew University excavations at the Ophel south of the Temple Mount (2009–2018) exposed roughly 70 m of a monumental Iron Age fortification wall, a 10.4 × 14.8 m four-chambered gatehouse, a projecting “Great Tower” (Tower B, ~23 × 18 m), and a smaller flanking Tower A (~7.5 × 15 m). Mazar attributed the initial construction to King Shlomo (I Melachim 3:1, 9:15), noting later repairs echoing Yosam and Menasheh (II Divrei HaYamim 27:3, 33:14). Other archaeologists argue for a 9th–8th century BCE initial construction date, leaving the chronology actively debated.',
    citations: [
      cite('Eilat Mazar, The Ophel Excavations', '2009–2018', 'Documents ~70 m wall, 10.4 × 14.8 m four-chambered gatehouse, Tower B (~23 × 18 m), and Tower A (~7.5 × 15 m).'),
      cite('Melachim I', '3:1; 9:15', 'Records Shlomo’s construction of the Millo and the fortification wall of Jerusalem.'),
      cite('Divrei HaYamim II', '27:3; 33:14', 'Describes extensive First Temple–era fortifications and repairs on the Ophel wall.'),
    ],
    reconciliation: 'Mazar’s 10th-century BCE Solomonic dating stands alongside scholarly arguments favoring 9th–8th century BCE construction or multi-phase rebuilding; presented as archaeological context complementing Tanach.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Excavated Ophel fortifications (2009–2018); active scholarly debate persists between 10th-century Solomonic vs. 9th–8th-century BCE initial construction.',
    certaintyHe: 'ביצורי העופל החפורים (2009–2018); מחלוקת מחקרית פעילה בין תיארוך למאה ה־10 (ימי שלמה) לבין המאות ה־9–8 לפנה״ס.',
    hebrew: {
      dimension: 'חומה כ־70 מ׳ · שער 10.4 × 14.8 מ׳ · מגדל ב׳ ~23 × 18 מ׳ · מגדל א׳ ~7.5 × 15 מ׳',
      summary: 'חפירות אילת מזר בעופל שמדרום להר הבית (2009–2018) חשפו כ־70 מ׳ מחומת ביצורים מונומנטלית מתקופת הברזל, שער ארבעת התאים (10.4 × 14.8 מ׳), מגדל בולט גדול (מגדל ב׳, כ־23 × 18 מ׳) ומגדל צדי (מגדל א׳, כ־7.5 × 15 מ׳). מזר ייחסה את ייסוד המערך לימי שלמה המלך (מלכים א׳ ג׳, א׳; ט׳, ט״ו), לצד תיקונים המהדהדים את ימי יותם ומנשה (דברי הימים ב׳ כ״ז, ג׳; ל״ג, י״ד). חוקרים אחרים מציעים לתארך את הבנייה הראשונה למאות ה־9–8 לפנה״ס.',
      citations: [
        cite('אילת מזר, חפירות העופל', '2009–2018', 'מתעד חומה באורך כ־70 מ׳, שער ארבעת התאים (10.4 × 14.8 מ׳), מגדל ב׳ (כ־23 × 18 מ׳) ומגדל א׳ (כ־7.5 × 15 מ׳).'),
        cite('מלכים א׳', 'ג׳, א׳; ט׳, ט״ו', 'מתאר את בניין המילוא וחומת ירושלים בידי שלמה המלך.'),
        cite('דברי הימים ב׳', 'כ״ז, ג׳; ל״ג, י״ד', 'מזכיר חיזוקים ובנייה נרחבת בחומת העופל בימי בית ראשון.'),
      ],
      reconciliation: 'התיארוך של מזר למאה ה־10 לפנה״ס מוצג לצד הדעה המתארכת את ראשית החומה למאות ה־9–8 לפנה״ס או לשלבי בנייה חוזרים.',
    },
  }),

  archEntry({
    id: 'ophel_pithos_inscription',
    era: 'bayis_rishon',
    titleEn: 'Ophel · Incised Pithos Rim Inscription · Archaeological Context',
    titleHe: 'העופל · כתובת קנקן האגירה · הקשר ארכאולוגי',
    dimension: '9.9 × 8.3 cm incised sherd · 10th century BCE context',
    summary: 'Discovered by Eilat Mazar in 2012 beneath the Ophel floor (published 2013), this 9.9 × 8.3 cm pithos fragment carries seven incised letters in a 10th-century BCE context. After a decade of competing Canaanite/Hebrew readings, Daniel Vainstub (Jerusalem Journal of Archaeology, 2023) proposed deciphering the script as Ancient South Arabian (Sabaic/Proto-South-Arabian) naming ladanum, an aromatic resin possibly tied to incense trade. By contrast, Chazal (Kereisos 6a; Rashi on Shemos 30:34) identify the ketores spice shecheles as tziporen (onycha), never ladanum.',
    citations: [
      cite('Mazar, Ben-Shlomo & Aḥituv (2013); Vainstub, JJA', '2013 / 2023', 'Publishes the 9.9 × 8.3 cm Ophel pithos fragment and Vainstub’s Ancient South Arabian ladanum decipherment hypothesis.'),
      cite('Shemos', '30:34', 'Lists shecheles among the aromatic spices blended into the sacred ketores.'),
      cite('Bavli Kereisos 6a; Rashi on Shemos 30:34', 'Chazal', 'Identifies biblical shecheles as tziporen, distinguishing halachic tradition from modern academic resin hypotheses.'),
    ],
    reconciliation: 'Vainstub’s ladanum reading is a debated epigraphic hypothesis and does not alter Chazal’s identification of shecheles as tziporen in the laws of ketores.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Excavated 9.9 × 8.3 cm Ophel sherd (2012). Script identification and 2023 ladanum reading remain debated academic proposals distinct from halachic tziporen.',
    certaintyHe: 'חרס חפור מהעופל (9.9 × 8.3 ס״מ, 2012). זיהוי הכתב וקריאת ״לדנום״ משנת 2023 שרויים במחלוקת מחקרית ונבדלים מ״ציפורן״ שבדברי חז״ל.',
    hebrew: {
      dimension: 'שבר חרות 9.9 × 8.3 ס״מ · הקשר של המאה ה־10 לפנה״ס',
      summary: 'שבר קנקן בגודל 9.9 × 8.3 ס״מ שחשפה אילת מזר בעופל בשנת 2012 (פורסם ב־2013) נושא שבע אותיות חרותות בהקשר המאה ה־10 לפנה״ס. לאחר עשור של קריאות חלוקות בכתב כנעני/עברי הציע דניאל ויינשטוב (2023) לפענח את הכתובת ככתב דרום־ערבי קדום המציין את שרף הבושם ״לדנום״. לעומת זאת, חז״ל (כריתות ו׳ ע״א; רש״י שמות ל׳, ל״ד) מזהים את סממן הקטורת ״שחלת״ כ״ציפורן״.',
      citations: [
        cite('מזר, בן־שלמה ואחיטוב (2013); ויינשטוב', '2013 / 2023', 'מפרסם את שבר הקנקן (9.9 × 8.3 ס״מ) ואת השערת הפענוח הדרום־ערבית ״לדנום״.'),
        cite('שמות', 'ל׳, ל״ד', 'מונה את השחלת בין סממני הקטורת.'),
        cite('בבלי כריתות ו׳ ע״א; רש״י שמות ל׳, ל״ד', 'חז״ל', 'מזהה את השחלת כציפורן, בהבחנה מהשערת הלדנום האקדמית.'),
      ],
      reconciliation: 'קריאת ״לדנום״ היא השערה אפיגרפית שנויה במחלוקת ואינה משנה את זיהוי השחלת כציפורן בהלכות קטורת.',
    },
  }),

  archEntry({
    id: 'yehuchal_gedalyahu_bullae',
    era: 'bayis_rishon',
    titleEn: 'City of David · Bullae of Yehuchal & Gedalyahu (Yirmiyahu 38:1) · Archaeological Context',
    titleHe: 'עיר דוד · בולות יהוכל וגדליהו (ירמיהו ל״ח, א׳) · הקשר ארכאולוגי',
    dimension: 'Two clay bullae excavated meters apart (2005 & 2008)',
    summary: 'In Eilat Mazar’s City of David excavations above Area G (2005 and 2008), two intact First Temple Paleo-Hebrew clay sealings were recovered only meters apart in late-7th/early-6th-century BCE contexts: ליהוכל בן שלמיהו בן שבי (“belonging to Yehuchal son of Shelemyahu son of Shovi”) and לגדליהו בן פשחור (“belonging to Gedalyahu son of Pashhur”). Both ministers appear side-by-side in the very same verse—Yirmiyahu 38:1—as royal officials demanding the prophet’s imprisonment on the eve of the Babylonian destruction.',
    citations: [
      cite('Eilat Mazar, City of David Preliminary Reports', '2005 & 2008', 'Records the recovery of the Yehuchal ben Shelemyahu and Gedalyahu ben Pashhur bullae meters apart.'),
      cite('Yirmiyahu', '38:1', 'Names both Yehuchal son of Shelemyahu and Gedalyahu son of Pashhur together among King Tzidkiyahu’s senior officials.'),
      cite('Yirmiyahu', '37:3', 'Mentions Yehuchal son of Shelemyahu in a royal delegation sent to Yirmiyahu.'),
    ],
    reconciliation: 'One of the strongest dual prosopographic synchronisms in First Temple Jerusalem archaeology; complements the primary prophetic narrative.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Stratified City of David clay bullae (2005 & 2008) matching two officials named together in Yirmiyahu 38:1.',
    certaintyHe: 'בולות חרס משכבות חפירה בעיר דוד (2005 ו־2008) התואמות שני שרים הנזכרים יחד בירמיהו ל״ח, א׳.',
    hebrew: {
      dimension: 'שתי בולות חרס שנחשפו במרחק מטרים ספורים (2005 ו־2008)',
      summary: 'בחפירות אילת מזר בעיר דוד מעל שטח ג׳ (2005 ו־2008) נחשפו במרחק מטרים ספורים זו מזו שתי בולות חרס שלמות מסוף ימי בית ראשון: ״ליהוכל בן שלמיהו בן שבי״ ו״לגדליהו בן פשחור״. שני השרים נזכרים יחדיו באותו פסוק ממש — ירמיהו ל״ח, א׳ — כפקידי המלך שביקשו להשליך את הנביא אל הבור ערב חורבן הבית בידי הבבלים.',
      citations: [
        cite('אילת מזר, דוחות חפירות עיר דוד', '2005 ו־2008', 'מתעד את מציאת בולות יהוכל בן שלמיהו וגדליהו בן פשחור במרחק מטרים אחדים.'),
        cite('ירמיהו', 'ל״ח, א׳', 'מונה יחד את יהוכל בן שלמיהו ואת גדליהו בן פשחור בין שרי צדקיהו.'),
        cite('ירמיהו', 'ל״ז, ג׳', 'מזכיר את יהוכל בן שלמיהו במשלחת שנשלחה אל ירמיהו.'),
      ],
      reconciliation: 'אחת מן המקבילות הפרסונליות המובהקות ביותר בארכאולוגיה של ירושלים בימי בית ראשון; תומכת ברקע ההיסטורי של הנבואה.',
    },
  }),

  archEntry({
    id: 'armon_hanatziv_proto_aeolic',
    era: 'bayis_rishon',
    titleEn: 'Armon HaNatziv, City of David J1 & Ramat Rachel · Proto-Aeolic Capitals · Archaeological Context',
    titleHe: 'ארמון הנציב, עיר דוד ורמת רחל · כותרות תמורה (פרוטו־איוליות) · הקשר ארכאולוגי',
    dimension: 'Armon HaNatziv: ~53 × 49 × 35 cm (×3) · City of David J1: 131 × 60 × 43.5 cm',
    summary: 'At the 7th-century BCE royal estate of Armon HaNatziv on Jerusalem’s southern ridge, Yaakov Billig (IAA, 2020–2021) uncovered three bifaced soft-limestone Proto-Aeolic (volute palm) capitals (~53 × 49 × 35 cm), miniature carved window balustrades evoking Yirmiyahu 22:14, and a carved limestone toilet recalling luxury markers cited in Shabbos 25b. These stand alongside the monumental City of David J1 capital (131 × 60 × 43.5 cm) and Ramat Rachel royal capitals, illustrating stylized palm-and-lily stonework echoing I Melachim 6:29 and 7:18–22.',
    citations: [
      cite('Billig / Israel Antiquities Authority, Armon HaNatziv', '2020–2021', 'Documents three bifaced ~53 × 49 × 35 cm capitals, miniature window balustrades, and the royal-estate limestone toilet.'),
      cite('Kenyon (Area G, J1) & Lipschits/Aharoni (Ramat Rachel)', '1961–2012', 'Catalogs the monumental City of David J1 capital (131 × 60 × 43.5 cm) and Ramat Rachel royal capitals.'),
      cite('Melachim I 6:29; 7:18–22; Yirmiyahu 22:14; Bavli Shabbos 25b', 'Torah & Chazal', 'Describes carved palm-and-lily motifs, royal windows, and ancient markers of aristocratic wealth.'),
    ],
    reconciliation: 'These capitals belonged to Judahite royal estates rather than the Sanctuary itself; they serve solely as stylistic parallels for First Temple elite stonework.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Excavated Judahite royal capitals and architectural fragments (Armon HaNatziv, City of David J1, Ramat Rachel); none originate from the Temple building itself.',
    certaintyHe: 'כותרות מלכותיות ושברי אדריכלות חפורים (ארמון הנציב, עיר דוד ורמת רחל); אף אחד מהם אינו מבית המקדש עצמו.',
    hebrew: {
      dimension: 'ארמון הנציב: ~53 × 49 × 35 ס״מ (×3) · עיר דוד: 131 × 60 × 43.5 ס״מ',
      summary: 'באחוזה המלכותית מהמאה ה־7 לפנה״ס בארמון הנציב חשף יעקב ביליג (רשות העתיקות, 2020–2021) שלוש כותרות תמורה (פרוטו־איוליות) דו־צדדיות מאבן גיר רכה (כ־53 × 49 × 35 ס״מ), סורגי חלונות זעירים המזכירים את ירמיהו כ״ב, י״ד, ומושב שירותים חצוב באבן גיר כסמל עושר (שבת כ״ה ע״ב). לצדן מוכרות הכותרת הגדולה מעיר דוד (131 × 60 × 43.5 ס״מ) וכותרות רמת רחל, הממחישות סיתות דקלי ודגמי שושן המהדהדים את מלכים א׳ ו׳, כ״ט וז׳, י״ח–כ״ב.',
      citations: [
        cite('ביליג / רשות העתיקות, ארמון הנציב', '2020–2021', 'מתעד שלוש כותרות דו־צדדיות (כ־53 × 49 × 35 ס״מ), מעקות חלונות זעירים ומתקן שירותים מאבן גיר.'),
        cite('קניון (שטח ג׳) וליפשיץ/אהרוני (רמת רחל)', '1961–2012', 'מתעד את הכותרת הגדולה מעיר דוד (131 × 60 × 43.5 ס״מ) ואת כותרות הארמון ברמת רחל.'),
        cite('מלכים א׳ ו׳, כ״ט; ז׳, י״ח–כ״ב; ירמיהו כ״ב, י״ד; בבלי שבת כ״ה ע״ב', 'תנ״ך וחז״ל', 'מתאר עיטורי תמרות ושושן, חלונות ארמון וסימני עושר קדומים.'),
      ],
      reconciliation: 'הכותרות השתייכו למבני מלכות יהודאיים ולא למקדש עצמו; הן מוצגות כהקבלה סגנונית לסיתות המלכותי בימי בית ראשון.',
    },
  }),

  archEntry({
    id: 'gihon_spring_tower_channel_ii',
    era: 'bayis_rishon',
    titleEn: 'Gihon Spring · Cyclopean Spring Tower, Pool & Channel II · Archaeological Context',
    titleHe: 'מעיין הגיחון · מגדל המעיין, הבריכה ותעלה 2 · הקשר ארכאולוגי',
    dimension: 'Tower ~16 × 16 m (7 m walls) · Pool 15 × 10 m · Channel II ~400 m',
    summary: 'Ronny Reich and Eli Shukron’s excavations at the Gihon Spring (1995–2014) revealed a massive cyclopean Spring Tower (~16 × 16 m footprint with walls up to 7 m thick), originally erected in Middle Bronze II and reused into the Iron Age, guarding an adjacent 15 × 10 m rock-cut Pool. Leading southward from the spring ran the ~400 m rock-cut and slab-covered Channel II, carrying water along the Kidron base before King Chizkiyahu redirected the flow into the subterranean Shiloach Tunnel. Anchors the site of Shlomo’s anointing (I Melachim 1:33–45) and Yeshayahu’s “gently flowing waters of Shiloach” (Yeshayahu 8:6).',
    citations: [
      cite('Reich & Shukron, Gihon Spring Excavations', '1995–2014', 'Exposes the ~16 × 16 m cyclopean tower (7 m walls), 15 × 10 m rock-cut Pool, and ~400 m Channel II water system.'),
      cite('Melachim I', '1:33–45', 'Records King Shlomo riding down to the Gihon Spring to be anointed by Tzaddok and Nasan.'),
      cite('Yeshayahu', '8:6', 'Refers to the “gently flowing waters of Shiloach,” commonly associated with Channel II prior to Chizkiyahu’s tunnel.'),
    ],
    reconciliation: 'Illustrates the Iron Age fortified waterworks reused around the Gihon; exact Bronze-to-Iron repair phasing of individual masonry blocks remains studied.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Excavated cyclopean tower, rock-cut pool, and Channel II (Reich & Shukron 1995–2014); anchors the Gihon topography.',
    certaintyHe: 'מגדל ציקלופי, בריכה חצובה ותעלה 2 שנחשפו בחפירות רייך ושוקרון (1995–2014); מעגן את טופוגרפיית הגיחון.',
    hebrew: {
      dimension: 'מגדל ~16 × 16 מ׳ (קירות 7 מ׳) · בריכה 15 × 10 מ׳ · תעלה 2 ~400 מ׳',
      summary: 'חפירות רוני רייך ואלי שוקרון במעיין הגיחון (1995–2014) חשפו מגדל מעיין ציקלופי אדיר (כ־16 × 16 מ׳, קירות בעובי עד 7 מ׳) שהוקם בברונזה התיכונה ונותר בשימוש בימי הברזל, ושמר על בריכה חצובה בגודל 15 × 10 מ׳. דרומה מן המעיין נמשכה תעלה 2 (כ־400 מ׳, חצובה ומקורה בלוחות) לאורך מורד הקדרון קודם שחזקיהו הסיט את המים בנקבת השילוח. הממצא מעגן את מקום משיחת שלמה (מלכים א׳ א׳, ל״ג–מ״ה) ואת ״מי השילוח ההולכים לאט״ (ישעיהו ח׳, ו׳).',
      citations: [
        cite('רייך ושוקרון, חפירות מעיין הגיחון', '1995–2014', 'חושף את מגדל המעיין (כ־16 × 16 מ׳, קירות 7 מ׳), הבריכה (15 × 10 מ׳) ותעלה 2 (כ־400 מ׳).'),
        cite('מלכים א׳', 'א׳, ל״ג–מ״ה', 'מתאר את הורדת שלמה אל הגיחון ומשיחתו בידי צדוק ונתן.'),
        cite('ישעיהו', 'ח׳, ו׳', 'מזכיר את ״מי השילוח ההולכים לאט״, המיוחסים לתעלה 2 שקדמה לנקבה.'),
      ],
      reconciliation: 'ממחיש את מערכת המים המבוצרת סביב הגיחון; פירוט שלבי התיקון המדויקים בין הברונזה לברזל עודנו נחקר.',
    },
  }),

  archEntry({
    id: 'first_temple_quarries_context',
    era: 'bayis_rishon',
    titleEn: 'First Temple Meleke Quarries & Zedekiah’s Cave Distinction · Archaeological Context',
    titleHe: 'מחצבות ״מלכה״ מימי בית ראשון וייחוס מערת צדקיהו · הקשר ארכאולוגי',
    dimension: 'City of David / Givati / Ophel Iron Age extraction scarps',
    summary: 'Iron Age limestone extraction scarps (Meleke beds) displaying wedge trenches and squared-block sockets along the City of David, Givati Parking Lot, and Ophel ridge document the ashlar quarrying methods echoed in I Melachim 5:31 and 6:7 (even shleimah masa). As an important archaeological correction, Zedekiah’s Cave (popularly nicknamed “Solomon’s Quarries” beneath the Muslim Quarter) exhibits pottery and tool marks belonging primarily to the Herodian/Second Temple era rather than confirmed Solomonic work.',
    citations: [
      cite('City of David, Givati & Ophel Quarry Surveys', 'Iron Age scarps', 'Documents dressed-ashlar Meleke extraction trenches directly south of the Temple Mount.'),
      cite('Israel Antiquities Authority, Zedekiah’s Cave Surveys', 'Second Temple dating', 'Establishes that the bulk of active underground quarrying in Zedekiah’s Cave dates to the Herodian/Second Temple era.'),
      cite('Melachim I', '5:31; 6:7', 'Records quarrying of large finished stones away from the Sanctuary site so no iron tool sounded during construction.'),
    ],
    reconciliation: 'Corrects popular folklore: Zedekiah’s Cave is primarily Second Temple/Herodian, while Iron Age extraction scarps appear closer to the Ophel and City of David.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Excavated Iron Age quarry scarps on the City of David/Ophel ridge; Zedekiah’s Cave is archaeologically primarily Herodian/Second Temple.',
    certaintyHe: 'מחצבות אבן גיר מתקופת הברזל בעיר דוד ובעופל; מערת צדקיהו מתוארכת ארכאולוגית בעיקרה לימי הורדוס ובית שני.',
    hebrew: {
      dimension: 'מדרגות חציבה מתקופת הברזל בעיר דוד, בחניון גבעתי ובעופל',
      summary: 'מדרגות חציבה באבן גיר קשה (״מלכה״) ובהן תעלות פיצול וסימני עקירת בלוקים מרובעים לאורך עיר דוד, חניון גבעתי והעופל מתעדות את שיטות החציבה המהדהדות את מלכים א׳ ה׳, ל״א וו׳, ז׳ (״אבן שלמה מסע״). כתיקון ארכאולוגי חשוב, מערת צדקיהו (המכונה לעיתים ״מחצבות שלמה״) מציגה חרסים וסימני סיתות השייכים בעיקר לימי הורדוס והבית השני — ולא לחציבה מאומתת מימי שלמה.',
      citations: [
        cite('סקרי מחצבות עיר דוד, חניון גבעתי והעופל', 'תקופת הברזל', 'מתעדים תעלות עקירת אבני גזית מסלע מלכה מדרום להר הבית.'),
        cite('רשות העתיקות, סקרי מערת צדקיהו', 'ימי בית שני', 'קובעים כי עיקר החציבה התת־קרקעית במערת צדקיהו שייכת לתקופה ההרודיאנית ולבית השני.'),
        cite('מלכים א׳', 'ה׳, ל״א; ו׳, ז׳', 'מתאר חציבת אבני מסע שלמות הרחק מן הבית כדי שלא יישמע ברזל בבנייתו.'),
      ],
      reconciliation: 'מעמיד דברים על דיוקם: מערת צדקיהו היא ברובה מתקופת בית שני והורדוס, בעוד מחצבות הברזל אותרו קרוב יותר לעופל ולעיר דוד.',
    },
  }),

  archEntry({
    id: 'arad_ostracon_18_beis_hashem',
    era: 'bayis_rishon',
    titleEn: 'Tel Arad · Ostracon 18 (“House of Hashem”) & Priestly Names · Archaeological Context',
    titleHe: 'תל ערד · אוסטרקון 18 (״בית ה׳״) ושמות כהונה · הקשר ארכאולוגי',
    dimension: 'IMJ 1972-121 · Stratum VI fortress archive (c. 600 BCE)',
    summary: 'Excavated by Yohanan Aharoni (1962–1967) in the Stratum VI Judean fortress at Tel Arad and displayed in the Israel Museum (IMJ 1972-121), Ostracon 18 is an ink letter addressed to the quartermaster Eliashiv whose final line refers to a person staying in the “House of Hashem” (rendered reverently here without writing the Four-Letter Name)—widely recognized as the only undisputed First Temple Hebrew epigraphic mention of the Jerusalem Beis HaMikdash. Companion Arad ostraca also name priestly and Levitical families (Pashhur, Meremoth, Bnei Korach). Tel Arad also held a small local shrine intentionally buried under earth—an unauthorized provincial bamah abolished under Chizkiyahu’s reforms (II Melachim 18:4), never a halachic Temple model.',
    citations: [
      cite('Aharoni, Arad Inscriptions (IMJ 1972-121)', '1962–1967 / 1981', 'Publishes Ostracon 18 referencing the “House of Hashem” alongside companion ostraca bearing Pashhur, Meremoth, and Bnei Korach.'),
      cite('Melachim II', '18:4', 'Describes King Chizkiyahu abolishing unauthorized provincial bamos across Judah.'),
      cite('Divrei HaYamim I 24:7–8; Ezra 2:38; Tehillim 42', 'Tanach', 'Attests the priestly/Levitical families named in the Arad archive.'),
    ],
    reconciliation: 'Strictly honors the distinction between Jerusalem’s central Sanctuary and the dismantled, buried Arad bamah, which is excluded from 3D visuals.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Stratified Israel Museum artifact (IMJ 1972-121); undisputed epigraphic reference to the House of Hashem. Provincial Arad bamah excluded from 3D visuals.',
    certaintyHe: 'ממצא חפור במוזיאון ישראל (1972-121); האזכור האפיגרפי הבלתי מעורער של ״בית ה׳״ מימי בית ראשון. במת ערד המקומית מוחרגת מן התצוגה התלת־ממדית.',
    hebrew: {
      dimension: 'מוזיאון ישראל 1972-121 · ארכיון מצודת שכבה 6 (סביב 600 לפנה״ס)',
      summary: 'אוסטרקון 18, שנחשף בידי יוחנן אהרוני במצודת יהודה בתל ערד (1962–1967) ומוצג במוזיאון ישראל (1972-121), הוא מכתב בדיו אל הממונה אלישיב החותם באזכור אדם השוהה ב״בית ה׳״ (מוצג כאן בהגייה מכבדת וללא כתיבת השם המפורש) — העדות העברית האפיגרפית החד־משמעית היחידה מימי בית ראשון למקדש שבירושלים. אוסטרקונים נוספים מערד מזכירים את משפחות הכהונה והלוויה פשחור, מרמות ובני קורח. במקביל, בתל ערד עמד מקדשון מקומי שנקבר במכוון בעפר — במה בלתי מותרת שבוטלה ברפורמת חזקיהו (מלכים ב׳ י״ח, ד׳) ואינה דגם הלכתי למקדש.',
      citations: [
        cite('אהרוני, כתובות ערד (מוזיאון ישראל 1972-121)', '1962–1967 / 1981', 'מפרסם את אוסטרקון 18 המזכיר את ״בית ה׳״ לצד אוסטרקונים עם פשחור, מרמות ובני קורח.'),
        cite('מלכים ב׳', 'י״ח, ד׳', 'מתאר את הסרת הבמות המקומיות ביהודה בימי המלך חזקיהו.'),
        cite('דברי הימים א׳ כ״ד, ז׳–ח׳; עזרא ב׳, ל״ח; תהילים מ״ב', 'תנ״ך', 'מעיד על משפחות הכהונה והלוויה הנזכרות בארכיון ערד.'),
      ],
      reconciliation: 'נשמרת הבחנה ברורה בין המקדש המרכזי בירושלים לבין הבמה המקומית שנקברה בערד, המוחרגת מכל דגם תלת־ממדי.',
    },
  }),

  archEntry({
    id: 'jerusalem_assyrian_tribute_sherd_2025',
    era: 'bayis_rishon',
    titleEn: 'City of David · Assyrian Tribute Cuneiform Sherd (Oct 2025) · Archaeological Context',
    titleHe: 'עיר דוד · שבר כתב יתדות אשורי על מס (אוקטובר 2025) · הקשר ארכאולוגי',
    dimension: '~2.5 cm imported Tigris-basin clay fragment',
    summary: 'In October 2025, the Israel Antiquities Authority and City of David expedition (Ayala Zilberstein, Filip Vukosavović, and Peter Zilberg) announced a tiny ~2.5 cm Akkadian cuneiform tablet fragment recovered in wet-sifted fill from the Ophel/Temple Mount area. Petrographic testing traced its clay to the Tigris basin in Assyria, confirming genuine imperial correspondence. The preserved lines demand overdue royal tribute payable by “the first of Av,” referencing a chariot officer—strikingly echoing the Assyrian tribute pressures described in II Melachim 18:7 and 14–16.',
    citations: [
      cite('IAA / City of David (Zilberstein, Vukosavović & Zilberg)', 'October 2025', 'Announces the ~2.5 cm Tigris-basin Akkadian cuneiform sherd concerning overdue tribute due by “the first of Av.”'),
      cite('Melachim II', '18:7, 14–16', 'Recounts King Chizkiyahu’s rebellion against Assyria and the severe silver-and-gold tribute imposed by Sennacherib.'),
    ],
    reconciliation: 'Recently announced in October 2025; because the Judahite king’s name is broken off, the demand could pertain to Chizkiyahu, Menasheh, or Amon.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Preliminary October 2025 IAA announcement of an imported ~2.5 cm Tigris-basin Akkadian sherd; missing royal name leaves exact monarch open.',
    certaintyHe: 'פרסום ראשוני מאוקטובר 2025 של רשות העתיקות לשבר אכדי מיובא (כ־2.5 ס״מ) מאגן החידקל; שם המלך חסר ולכן זהותו נותרת פתוחה.',
    hebrew: {
      dimension: 'שבר טין מיובא מאגן החידקל · כ־2.5 ס״מ',
      summary: 'באוקטובר 2025 הכריזו רשות העתיקות ומשלחת עיר דוד (אילה זילברשטיין, פיליפ ווקוסבוביץ׳ ופיטר זילברג) על שבר זעיר (כ־2.5 ס״מ) של לוח כתב יתדות באכדית מסינון עפר סמוך לעופל. בדיקות פטרוגרפיות הוכיחו כי הטין מקורו באגן החידקל באשור — מכתב אימפריאלי אותנטי. השורות ששרדו דורשות מס פיגור שישולם עד ״א׳ באב״ ומזכירות קצין רכב, בהקשר המהדהד את לחצי המס האשוריים במלכים ב׳ י״ח, ז׳, י״ד–ט״ז.',
      citations: [
        cite('רשות העתיקות / עיר דוד (זילברשטיין, ווקוסבוביץ׳ וזילברג)', 'אוקטובר 2025', 'מדווח על שבר כתב יתדות באכדית (כ־2.5 ס״מ) הדורש מס פיגור עד ״א׳ באב״.'),
        cite('מלכים ב׳', 'י״ח, ז׳, י״ד–ט״ז', 'מתאר את מרד חזקיהו באשור ואת המס הכבד שנדרש לשלם לסנחריב.'),
      ],
      reconciliation: 'הממצא הוכרז באוקטובר 2025; כיוון ששם המלך נקטע, הדרישה עשויה להתייחס לחזקיהו, למנשה או לאמון.',
    },
  }),

  archEntry({
    id: 'royal_steward_silwan_adoniyahu',
    era: 'bayis_rishon',
    titleEn: 'Silwan “Royal Steward” Lintel & Adoniyahu Bulla · Archaeological Context',
    titleHe: 'משקוף ״אשר על הבית״ בסילואן ובולת אדניהו · הקשר ארכאולוגי',
    dimension: 'BM 125205 lintel: 132–160 × 52 cm · 2019/2022 bulla',
    summary: 'Two inscribed artifacts illuminate the senior First Temple court title Asher Al HaBayit (royal steward / overseer over the palace): (1) the monumental Silwan monolith tomb lintel inscription in the British Museum (BM 125205; ~132–160 × 52 cm, 8th–7th c. BCE), ending […]yahu Asher Al HaBayit, famously discussed alongside Yeshayahu 22:15–16’s rebuke of Shevna’s ostentatious rock-cut tomb; and (2) the clay bulla published in 2019/2022 from the Western Wall / Robinson’s Arch sifting context naming לאדניהו אשר על הבית.',
    citations: [
      cite('British Museum BM 125205 (Avigad, IEJ 3)', '1953', 'Publishes the 132–160 × 52 cm Silwan monolith tomb lintel preserving […]yahu Asher Al HaBayit.'),
      cite('Western Wall / Robinson’s Arch Bulla Publication', '2019 / 2022', 'Documents the First Temple clay sealing reading לאדניהו אשר על הבית.'),
      cite('Yeshayahu', '22:15–16', 'Rebukes the royal steward (asher al habayit) who hewed an ornate rock-cut tomb high on the cliff.'),
    ],
    reconciliation: 'Because the Silwan lintel’s opening letters are damaged, identifying its owner as Shevna remains an appealing proposal rather than epigraphic proof; Silwan tombs are cited as historical context only.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Known British Museum limestone lintel (BM 125205) and 2019/2022 sifted bulla; Shevna identification remains uncertain due to damaged beginning.',
    certaintyHe: 'משקוף אבן גיר ידוע במוזיאון הבריטי (125205) ובולה מסינון עפר (2019/2022); זיהוי בעל הקבר כשבנא אינו ודאי בשל השבר בראשית השם.',
    hebrew: {
      dimension: 'משקוף 132–160 × 52 ס״מ (המוזיאון הבריטי 125205) · בולת 2019/2022',
      summary: 'שני ממצאים כתובים מאירים את התפקיד הבכיר ״אשר על הבית״ בחצר מלכי יהודה: (1) משקוף קבר חצוב בסלע מסילואן השמור במוזיאון הבריטי (125205; 132–160 × 52 ס״מ, המאות ה־8–7 לפנה״ס), שבו שרדו המילים ״[…]יהו אשר על הבית״, הנדון בהקשר תוכחת ישעיהו לשבנא (ישעיהו כ״ב, ט״ו–ט״ז); ו־(2) בולת חרס שפורסמה ב־2019/2022 מסינון עפר סמוך לקשת רובינסון הנושאת את הכתובת ״לאדניהו אשר על הבית״.',
      citations: [
        cite('המוזיאון הבריטי 125205 (אביגד, 1953)', '1953', 'מפרסם את משקוף הקבר מסילואן (132–160 × 52 ס״מ) עם הסיומת ״[…]יהו אשר על הבית״.'),
        cite('פרסום בולה מאזור קשת רובינסון', '2019 / 2022', 'מתעד את טביעת החותם ״לאדניהו אשר על הבית״ מימי בית ראשון.'),
        cite('ישעיהו', 'כ״ב, ט״ו–ט״ז', 'מוכיח את הסוכן ״אשר על הבית״ החוצב לו קבר מרום בסלע.'),
      ],
      reconciliation: 'בשל הפגימה בתחילת שמו במשקוף סילואן, זיהוי הקבר עם שבנא הוא הצעה מעניינת ולא הוכחה אפיגרפית; מונומנטי סילואן מוזכרים כהקשר היסטורי בלבד.',
    },
  }),

  archEntry({
    id: 'first_temple_judean_weights_pack',
    era: 'bayis_rishon',
    titleEn: 'First Temple Judean Stone Weights · 2-Shekel, Pim, Nesef & “Fraudulent 2-Gera” · Archaeological Context',
    titleHe: 'משקולות אבן יהודאיות · שני שקלים, פים, נצף ומשקולת שתי גרות מזויפת · הקשר ארכאולוגי',
    dimension: '2-Shekel: 23.0 g · Pim: 7.6–7.8 g · Nesef: 9.4–10.5 g · Fraud 2-Gera: 3.61 g',
    summary: 'Domed limestone weights recovered in Jerusalem illustrate both standardized commerce and real-world breaches of Torah ethics: the 2020 Western Wall Plaza 2-Shekel weight (23.0 g, anchoring ~11.5 g/shekel); the Pim (2/3 shekel, ~7.6–7.8 g), clarifying the obscure fee in I Shmuel 13:21; the Nesef (5/6 shekel, ~9.4–10.5 g); and Eli Shukron’s 2020–2021 “fraudulent 2-Gera” stone weight (14 × 12 mm), inscribed for 2 gerah (~0.94 g) yet weighing 3.61 g—nearly four times the marked mass, recalling the Torah’s strict ban on deceptive weights (even va’even, Devarim 25:13–16).',
    citations: [
      cite('IAA Western Wall Plaza (2020) & Shukron City of David (2020–2021)', '2020–2021', 'Documents the 23.0 g 2-Shekel weight and the 14 × 12 mm “fraudulent 2-Gera” weight (3.61 g vs. ~0.94 g nominal).'),
      cite('Kletter, Economic Keystones (Judean Weights Corpus)', '1998', 'Establishes standard masses of Pim (~7.6–7.8 g) and Nesef (~9.4–10.5 g) across First Temple Judah.'),
      cite('Devarim 25:13–16; Shmuel I 13:21', 'Tanach', 'Prohibits keeping two differing weights (even va’even) and preserves the term pim for iron-tool sharpening.'),
    ],
    reconciliation: 'Demonstrates historical weight standards and abuses in late First Temple trade; halachic weight definitions for Temple half-shekels follow Torah and Chazal.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Excavated Judahite limestone weights from Jerusalem strata; historical metrology distinct from halachic shekel calculations.',
    certaintyHe: 'משקולות אבן גיר יהודאיות חפורות מירושלים; מדידה היסטורית הנבדלת משיעורי השקל ההלכתיים.',
    hebrew: {
      dimension: 'שני שקלים: 23.0 גרם · פים: 7.6–7.8 גרם · נצף: 9.4–10.5 גרם · שתי גרות מזויפת: 3.61 גרם',
      summary: 'משקולות אבן גיר כיפתיות מירושלים ממחישות הן תקני מסחר והן עבירות על מוסר התורה: משקולת ״שני שקלים״ מרחבת הכותל (2020, 23.0 גרם); משקולת ״פים״ (שני שליש שקל, 7.6–7.8 גרם) המבארת את המונח שבשמואל א׳ י״ג, כ״א; משקולת ״נצף״ (חמש שישיות השקל, 9.4–10.5 גרם); ומשקולת ״שתי גרות״ מזויפת שחשף אלי שוקרון (2020–2021, 14 × 12 מ״מ) — מסומנת לשתי גרות (כ־0.94 גרם) אך שוקלת 3.61 גרם, כמעט פי ארבעה! מקבילה חיה לאיסור התורה על ״אבן ואבן״ (דברים כ״ה, י״ג–ט״ז).',
      citations: [
        cite('רשות העתיקות ברחבת הכותל (2020) ואלי שוקרון (2020–2021)', '2020–2021', 'מתעד את משקולת שני השקלים (23.0 גרם) ואת משקולת ״שתי גרות״ המזויפת (3.61 גרם במקום 0.94 גרם).'),
        cite('קלטר, משקולות יהודה', '1998', 'קובע את טווחי המשקל התקניים של פים (7.6–7.8 גרם) ונצף (9.4–10.5 גרם).'),
        cite('דברים כ״ה, י״ג–ט״ז; שמואל א׳ י״ג, כ״א', 'תנ״ך', 'אוסר להחזיק אבן ואבן במאזניים ומשמר את שיעור הפים להשחזת כלי ברזל.'),
      ],
      reconciliation: 'ממחיש משקלות והונאות מסחר בסוף ימי בית ראשון; שיעורי מחצית השקל ההלכתיים נקבעים לפי התורה וחז״ל.',
    },
  }),

  archEntry({
    id: 'givati_ivory_inlays_vanilla_wine',
    era: 'bayis_rishon',
    titleEn: 'Givati Building 100 · Elephant-Ivory Inlays & Vanilla-Spiced Wine · Archaeological Context',
    titleHe: 'חניון גבעתי מבנה 100 · שיבוצי שנהב ויין מתובל בווניל · הקשר ארכאולוגי',
    dimension: '~1,500 ivory frags (5 × 5 × 0.5 cm plaques) · rosette-stamped wine jars',
    summary: 'IAA and Tel Aviv University excavations (Yuval Gadot and Yiftah Shalev) in the 586 BCE destruction of Givati Building 100 revealed two remarkable luxury finds: (1) in September 2022, roughly 1,500 minute elephant-ivory furniture inlay fragments forming ~5 × 5 × 0.5 cm plaques carved with rosettes, lotus blossoms, and palms—the first ever discovered in Jerusalem, recalling royal ivory furnishings (I Melachim 10:18; Amos 6:4); and (2) in March 2022 (PLOS ONE, Arie et al.), organic residue analysis revealing vanillin markers of vanilla-spiced wine stored in rosette-stamped royal jars, pointing to long-distance late Iron Age luxury spice trade.',
    citations: [
      cite('IAA / TAU Givati Building 100 (Gadot & Shalev)', 'Sept 2022', 'Announces ~1,500 elephant-ivory plaque fragments (~5 × 5 × 0.5 cm) decorated with rosettes, lotus, and palm motifs.'),
      cite('Arie, Gadot, Shalev et al., PLOS ONE', 'March 2022', 'Identifies vanilla-spice wine residues inside rosette-stamped Judahite jars sealed by the 586 BCE destruction.'),
      cite('Melachim I 10:18; Amos 6:4', 'Tanach', 'Describes royal ivory thrones and inlaid couches symbolizing elite Judahite and Israelite wealth.'),
    ],
    reconciliation: 'Vanilla-spiced wine illustrates royal domestic luxury only—halachic Temple wine libations (nesachim) must remain pure grape wine without added spices.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Stratified Givati Building 100 finds sealed by the 586 BCE fire (2022 publications); domestic elite luxury distinct from pure Temple nesachim.',
    certaintyHe: 'ממצאי מבנה 100 בחניון גבעתי החתומים בשכבת שריפת 586 לפנה״ס (פרסומי 2022); מותרות אזרחיות הנבדלות מנסכי המקדש.',
    hebrew: {
      dimension: 'כ־1,500 שברי שנהב (לוחות ~5 × 5 × 0.5 ס״מ) · קנקני רוזטה עם שרידי וניל',
      summary: 'חפירות רשות העתיקות ואוניברסיטת תל אביב (יובל גדות ויפתח שלו) בשכבת החורבן של 586 לפנה״ס במבנה 100 בחניון גבעתי חשפו שני ממצאי יוקרה נדירים: (1) בספטמבר 2022 כ־1,500 שברי שיבוץ משנהב פיל מלוחות ריבועיים (כ־5 × 5 × 0.5 ס״מ) מעוטרים ברוזטות, פרחי לוטוס ותמרות — לראשונה בירושלים, המהדהדים ריהוט שנהב מלכותי (מלכים א׳ י׳, י״ח; עמוס ו׳, ד׳); ו־(2) במרץ 2022 זיהו בדיקות כימיות שרידי יין מתובל בווניל בקנקני אגירה חתומים ברוזטה, עדות לרשת סחר בשמים ארוכת טווח.',
      citations: [
        cite('רשות העתיקות ואוניברסיטת תל אביב (גדות ושלו)', 'ספטמבר 2022', 'מפרסם כ־1,500 שברי שיבוץ משנהב פיל (~5 × 5 × 0.5 ס״מ) עם רוזטות, לוטוס ותמרות.'),
        cite('אריה, גדות ושלו, כתב עת מדעי פתוח', 'מרץ 2022', 'מזהה שרידי יין מתובל בווניל בקנקנים יהודאיים חתומי רוזטה מחורבן 586 לפנה״ס.'),
        cite('מלכים א׳ י׳, י״ח; עמוס ו׳, ד׳', 'תנ״ך', 'מתאר כיסא שנהב מלכותי ומיטות שן כסמלי עושר.'),
      ],
      reconciliation: 'יין מתובל בווניל מעיד על חיי יוקרה בחצר המלכות בלבד; נסכי היין שבמקדש חייבים להיות יין ענבים טהור ללא תבלינים.',
    },
  }),

  archEntry({
    id: 'city_of_david_uzziah_earthquake',
    era: 'bayis_rishon',
    titleEn: 'City of David · 8th-Century BCE Earthquake Destruction (Amos 1:1) · Archaeological Context',
    titleHe: 'עיר דוד · חורבן רעידת האדמה במאה ה־8 לפנה״ס (עמוס א׳, א׳) · הקשר ארכאולוגי',
    dimension: 'Intact crushed 8th-c. BCE pottery · zero ash or weapons · PNAS 2024 ¹⁴C',
    summary: 'In August 2021, IAA archaeologists Joe Uziel and Ortal Chalaf reported collapsed walls on the City of David’s eastern slope sealing intact crushed 8th-century BCE household pottery with NO fire ash and NO weaponry—classic seismic-collapse signatures matching the great earthquake of King Uzziyahu’s reign (Amos 1:1; Zechariah 14:5). A 2024 PNAS radiocarbon study (Boaretto, Regev et al.) tightened the regional chronology of 8th-century strata across Jerusalem.',
    citations: [
      cite('Uziel & Chalaf, IAA City of David Excavations', 'August 2021', 'Documents collapsed walls sealing crushed intact 8th-century BCE vessels with zero fire ash or arrowheads.'),
      cite('Regev, Gadot, Boaretto et al., PNAS', '2024', 'Provides high-precision radiocarbon framing for 8th-century BCE strata in Jerusalem.'),
      cite('Amos 1:1; Zechariah 14:5', 'Tanach', 'Commemorates the devastating earthquake in the days of King Uzziyahu of Judah.'),
    ],
    reconciliation: 'Provides strong physical evidence of an 8th-century seismic event in Jerusalem, while noting that multiple localized collapses cannot all be assumed simultaneous.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Stratified non-fire collapse layer (August 2021) paired with 2024 PNAS radiocarbon chronology; consistent with the Uzziyahu earthquake horizon.',
    certaintyHe: 'שכבת קריסה ללא שריפה (אוגוסט 2021) בשילוב תיארוך פחמן־14 מ־2024; תואמת את אופק רעידת האדמה בימי עוזיהו.',
    hebrew: {
      dimension: 'כלי חרס שלמים מרוסקים מהמאה ה־8 לפנה״ס · ללא אפר או נשק',
      summary: 'באוגוסט 2021 דיווחו ג׳ו עוזיאל ואורטל כלף (רשות העתיקות) על קירות שקרסו במורד המזרחי של עיר דוד וחתמו כלי בית שלמים מרוסקים מהמאה ה־8 לפנה״ס ללא כל סימני שריפה, אפר או כלי נשק — דפוס קריסה סייסמי התואם את רעידת האדמה הגדולה שבימי עוזיהו מלך יהודה (עמוס א׳, א׳; זכריה י״ד, ה׳). מחקר פחמן־14 ברשומות האקדמיה הלאומית למדעים (2024) חידד עוד יותר את מסגרת הזמנים של שכבות המאה ה־8 בירושלים.',
      citations: [
        cite('עוזיאל וכלף, רשות העתיקות — עיר דוד', 'אוגוסט 2021', 'מתעד קירות קורסים מעל כלים מרוסקים מהמאה ה־8 לפנה״ס ללא אפר או ראשי חיצים.'),
        cite('רגב, גדות, בוארטו ושות׳, רשומות האקדמיה הלאומית למדעים', '2024', 'מספק כרונולוגיית פחמן־14 מדויקת לשכבות המאה ה־8 בירושלים.'),
        cite('עמוס א׳, א׳; זכריה י״ד, ה׳', 'תנ״ך', 'מזכיר את רעש האדמה הגדול בימי עוזיהו מלך יהודה.'),
      ],
      reconciliation: 'מספק עדות מוחשית לאירוע סייסמי במאה ה־8 לפנה״ס בירושלים, בלי לייחס אוטומטית כל מפולת מקומית לאותה רעידה.',
    },
  }),

  archEntry({
    id: 'babylonian_siege_586_synchronisms',
    era: 'bayis_rishon',
    titleEn: '586 BCE Siege, Royal Synchronisms & Art. II Exclusions · Archaeological Context',
    titleHe: 'מצור 586 לפנה״ס, מקבילות מלכותיות והחרגות חזותיות וזיופים · הקשר ארכאולוגי',
    dimension: 'Israelite Tower 8.2 m · BM 21946 (2 Adar 597 BCE) · VAT 16378 · BM 91032',
    summary: 'Converging excavated witnesses frame the final century of the First Temple: Nachman Avigad’s 8.2 m Israelite Tower (Jewish Quarter) with burnt floor and Scythian arrowheads alongside Mount Zion’s 2019 ash layer (II Melachim 25); Lachish Letters III, IV, and VI (Yirmiyahu 34:7, 38:4); Babylonian Chronicle BM 21946 fixing Nebuchadnezzar’s first capture to 2 Adar 597 BCE; Jehoiachin’s Rations Tablet VAT 16378; Sennacherib’s Taylor Prism BM 91032 (701 BCE); and the Tel Dan Stele naming BYTDWD (“House of David”). Under Article II, pagan/royal-winged iconography is recorded strictly in text and EXCLUDED from 3D visuals: Hezekiah’s winged-sun/ankh bulla, LMLK two-/four-winged handles, the Sar HaIr two-figure seal, the 2024 Yeho’ezer winged-genie seal, and the Jan 2025 ‘Atiqot 116 City of David masseba/bamah. Known unprovenanced forgeries—the “Ivory Pomegranate,” “Jehoash Inscription,” Moussaieff ostraca, unprovenanced Baruch/Yerachmeel bullae, and alleged Serabit el-Khadim “Moses” readings—are strictly excluded from this catalog.',
    citations: [
      cite('Avigad (Israelite Tower 8.2 m); Mount Zion (2019); Lachish Letters III/IV/VI', 'Excavated witnesses', 'Document burnt 586 BCE horizons, Scythian arrowheads, Azekah fire-signal warnings, and Yirmiyahu 34:7 / 38:4 parallels.'),
      cite('BM 21946; VAT 16378; BM 91032; Tel Dan Stele', 'Museum inscriptions', 'Fix 2 Adar 597 BCE, Jehoiachin’s Babylonian rations, Sennacherib’s 701 BCE siege, and the 9th-c. BCE “House of David” (BYTDWD).'),
      cite('Melachim II 25; Yirmiyahu 34:7, 38:4; ‘Atiqot 116 (Jan 2025)', 'Tanach & Art. II exclusions', 'Contextualizes the fall of Jerusalem while noting text-only exclusions for winged royal/pagan seals and unauthorized bamos, plus complete exclusion of known forgeries.'),
    ],
    reconciliation: 'Strictly separates authentic museum/excavated synchronisms from text-only Article II iconographic exclusions (Hezekiah bulla, LMLK, Sar HaIr, 2024 Yeho’ezer winged seal, Jan 2025 City of David bamah) and bars all unprovenanced forgeries from the catalog.',
    certaintyLevel: 'excavated',
    certaintyEn: 'Authenticated excavated and museum-held synchronisms (Avigad Tower, BM 21946, VAT 16378, BM 91032, Tel Dan). Explicitly documents Article II text-only exclusions and barred forgeries.',
    certaintyHe: 'ממצאי חפירה ומוזיאון מאומתים (המגדל הישראלי, 21946, 16378, 91032, כתובת תל דן). מפרט בבירור את ההחרגות הטקסטואליות והזיופים שהוסרו.',
    hebrew: {
      dimension: 'המגדל הישראלי 8.2 מ׳ · 21946 (ב׳ באדר 597 לפנה״ס) · 16378 · 91032',
      summary: 'שורת ממצאים מאומתים משרטטת את סוף ימי בית ראשון: המגדל הישראלי (נחמן אביגד, 8.2 מ׳, הרובע היהודי) עם רצפה שרופה וראשי חיצים סקיתיים לצד שכבת האפר מהר ציון מ־2019 (מלכים ב׳ כ״ה); מכתבי לכיש 3, 4 ו־6 (ירמיהו ל״ד, ז׳; ל״ח, ד׳); הכרוניקה הבבלית (המוזיאון הבריטי 21946) הקובעת את כיבוש ירושלים הראשון לב׳ באדר 597 לפנה״ס; לוחות מנות יהויכין (ברלין 16378); מנסרת סנחריב (המוזיאון הבריטי 91032, 701 לפנה״ס); וכתובת תל דן המזכירה ״בית דוד״. מטעמי איסור עבודה זרה וסמלים זרים, ממצאים בעלי דמויות מכונפות או פולחן זר מוזכרים כטקסט בלבד ומוחרגים מן התצוגה התלת־ממדית: בולת חזקיהו (שמש מכונפת ואנח׳), ידיות ״למלך״, חותם שר העיר, חותם יהועזר (2024) ובמת עיר דוד (עתיקות 116, ינואר 2025). זיופים וממצאים חסרי מוצא — ״רימון השנהב״, ״כתובת יהואש״, אוסטרקוני מוסאיוף, בולות ברוך/ירחמאל הבלתי מבוקרות וטענות ״משה״ מסראביט אל־ח׳אדם — מוחרגים לחלוטין מן הקטלוג.',
      citations: [
        cite('אביגד (המגדל הישראלי 8.2 מ׳); הר ציון (2019); מכתבי לכיש 3/4/6', 'עדויות חפורות', 'מתעדים שכבות שריפה מ־586 לפנה״ס, חיצים סקיתיים ומכתבי אזהרה המקבילים לירמיהו ל״ד, ז׳ ול״ח, ד׳.'),
        cite('המוזיאון הבריטי 21946; ברלין 16378; 91032; כתובת תל דן', 'כתובות מוזיאליות', 'קובעים את תאריך ב׳ באדר 597 לפנה״ס, מנות יהויכין בבבל, מצור סנחריב מ־701 לפנה״ס ו״בית דוד״ במאה ה־9 לפנה״ס.'),
        cite('מלכים ב׳ כ״ה; ירמיהו ל״ד, ז׳, ל״ח, ד׳; עתיקות 116 (ינואר 2025)', 'תנ״ך והחרגות', 'מעגן את חורבן ירושלים תוך החרגה טקסטואלית של סמלים מכונפים ובמות, והסרת זיופים ידועים מן הקטלוג.'),
      ],
      reconciliation: 'מפריד בחדות בין מקבילות חפורות ומוזיאליות מאומתות לבין ממצאים טקסטואליים מוחרגים (בולת חזקיהו, ״למלך״, שר העיר, חותם יהועזר 2024 ובמת עיר דוד 2025) ואוסר כליל על הכללת זיופים.',
    },
  }),
]
