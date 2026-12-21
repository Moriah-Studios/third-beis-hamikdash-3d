/**
 * Keilim Studio · Extended Archaeology Pack (18 additional finds: 8 → 26 total).
 *
 * Strictly framed as Archaeological Context beside primary Torah and Chazal sources.
 * Uses pure THREE.DataTexture procedural baking (zero DOM canvas dependency) so
 * Node SSR and `scripts/export-engine-pack.mjs` run identically.
 * Zero PointLights, FrontSide only, TB_NO_POINT_LIGHTS on every MeshStandardMaterial,
 * zero negative-Y explodeOffsets, zero Tetragrammaton, zero pagan/human/animal seal devices,
 * and 100% pure Hebrew in every `he` string.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { InspectableKliMeta } from './keilimInspector';
import { at, mesh, ring, rod, tube } from './sacredVessels';
import {
  ArchaeologyBuild,
  Carving,
  GREEK,
  KTAV_IVRI,
  SQUARE_HEBREW,
  ashlar,
  clamp01,
  displayAid,
  domeProfileGeometry,
  face,
  fbm2,
  label,
  limestoneTone,
  partInfo,
  range,
  tau,
  weather,
  type Layout,
  type RGB,
} from './keilimExtraArchaeology';

export const MORE_ARCHAEOLOGY_KEILIM_IDS = [
  'mishkan_yarns_specimen_tray',
  'lb_copper_mirror',
  'qeiyafa_limestone_shrine',
  'shiloh_ceramic_pomegranate',
  'shiloh_collared_rim_pithos',
  'shiloh_limestone_altar_horn',
  'tmsp_immer_yedayah_bullae',
  'first_temple_weights_set',
  'armon_hanatziv_capital',
  'givati_ivory_plaque',
  'mattityahu_antigonus_coin',
  'yehud_yrslm_stamp_handles',
  'daka_leyah_seal',
  'qorban_chalk_vessel',
  'kelei_even_studio',
  'great_revolt_shekel_set',
  'ophel_herodian_sundial',
  'nikanor_ossuary',
] as const;

export type MoreArchaeologyKliId = (typeof MORE_ARCHAEOLOGY_KEILIM_IDS)[number];

export type MoreArchaeologyKliMeta = Omit<InspectableKliMeta, 'id'> & { readonly id: MoreArchaeologyKliId };

const lbl = (en: string, he: string) => ({ en, he });
const archSub = (en: string, he: string) => lbl(`Archaeological Context · ${en}`, `הקשר ארכאולוגי · ${he}`);

export const MORE_ARCHAEOLOGY_KEILIM_META: Record<MoreArchaeologyKliId, MoreArchaeologyKliMeta> = {
  mishkan_yarns_specimen_tray: {
    id: 'mishkan_yarns_specimen_tray',
    sourceId: 'cave_of_skulls_tolaas_shani',
    title: lbl('Sacred Dyes Specimen Tray · Scarlet, Purple & Linen', 'מגש דגימות הצבעים · שני תולעת, ארגמן ותכלת'),
    shortTitle: lbl('Dye Specimens', 'דגימות צבעי המשכן'),
    subtitle: archSub('Judean Desert & Timna ancient wool-dye chemistry', 'כימיה קדומה של צביעת צמר במדבר יהודה ובתמנע'),
    measure: lbl('Illustrative museum conservation tray · 4 specimens', 'מגש שימור מוזיאלי להמחשה · 4 דגימות'),
    summary: lbl(
      'An illustrative conservation tray comparing the four classic material hues attested across Judean Desert caves, Timna Valley, and coastal Tel Shiqmona dye vats: Kermes scarlet (Tola’as Shani), Murex royal purple (Argaman), blue-violet sky dye (Techeiles — exact Chilazon species remains subject to halachic debate), and natural undyed fine linen (Shesh).',
      'מגש שימור להמחשה המציג את ארבעת גווני החומרים הידועים ממערות מדבר יהודה, מבקעת תמנע ומאגני הצביעה בתל שקמונה: שני תולעת מכרמס, ארגמן מארגמונים, תכלת בגוון כחול־סגול (זיהוי החילזון המדויק נתון במחלוקת הלכתית) ושש פשתן טבעי.',
    ),
    citation: lbl('Shemos 25:4 · Menachos 42b · Cave of Skulls (2024)', 'שמות כ״ה, ד׳ · מנחות מ״ב ע״ב · מערת הגולגולות (2024)'),
  },
  lb_copper_mirror: {
    id: 'lb_copper_mirror',
    sourceId: 'bronze_age_copper_mirrors',
    title: lbl('Late Bronze Cast Bronze Hand Mirror', 'מראת נחושת וארד מתקופת הברונזה'),
    shortTitle: lbl('Bronze Mirror', 'מראת נחושת'),
    subtitle: archSub('plain cast disc illustrating the Kiyor source material', 'דיסק יצוק חלק הממחיש את חומר הכיור'),
    measure: lbl('Approx. 18 cm disc · plain handle (illustrative)', 'קוטר כ־18 ס״מ · ידית חלקה (להמחשה)'),
    summary: lbl(
      'A plain burnished copper-bronze oval mirror with a simple flared handle, illustrating the mirrors contributed by the women to make the Mishkan Kiyor (Shemos 38:8). Ornate pagan deity-shaped handles attested in Egypt are intentionally excluded.',
      'מראת נחושת וארד יצוקה וממורקת עם ידית עץ פשוטה, הממחישה את המראות שתרמו הנשים לעשיית כיור המשכן (שמות ל״ח, ח׳). ידיות אליליות מעוטרות שהופיעו במצרים הושמטו במתכוון.',
    ),
    citation: lbl('Shemos 38:8 · Rashi · Bamidbar Rabbah 9:14', 'שמות ל״ח, ח׳ · רש״י · במדבר רבה ט׳, י״ד'),
  },
  qeiyafa_limestone_shrine: {
    id: 'qeiyafa_limestone_shrine',
    sourceId: 'khirbet_qeiyafa_shrine_and_ostracon',
    title: lbl('Khirbet Qeiyafa Aniconic Limestone Shrine', 'ארון אבן אנאיקוני מחירבת קייפה'),
    shortTitle: lbl('Qeiyafa Shrine', 'תיבת קייפה'),
    subtitle: archSub('triple-recessed doorway & triglyph lintel (no figures)', 'פתח שקוע משולש וכותרת טריגליפים ללא דמויות'),
    measure: lbl('Approx. 35 × 21 × 26 cm limestone box', 'כ־35 × 21 × 26 ס״מ מאבן גיר'),
    summary: lbl(
      'A carved Judean limestone architectural shrine model featuring a triple-recessed doorway frame (reminiscent of Shlomo’s door framing in Melachim I 6:31) and plain geometric roof beams. Zero figurative motifs are carved on this box; the separate clay lion/bird model found elsewhere at the site is excluded.',
      'דגם ארון אבן גיר יהודאי עם מסגרת פתח שקועה משולשת (מזכיר את מסגרות הפתחים במקדש שלמה במלכים א׳ ו׳, ל״א) וקורות תקרה הנדסיות פשוטות. הארון נקי מדמויות בעלי חיים או אדם.',
    ),
    citation: lbl('Melachim I 6:31 · Garfinkel & Ganor (2012)', 'מלכים א׳ ו׳, ל״א · גרפינקל וגנור (2012)'),
  },
  shiloh_ceramic_pomegranate: {
    id: 'shiloh_ceramic_pomegranate',
    sourceId: 'shiloh_ceramic_pomegranate',
    title: lbl('Tel Shiloh Ceramic Pomegranate', 'רימון חרס מתל שילה'),
    shortTitle: lbl('Shiloh Pomegranate', 'רימון שילה'),
    subtitle: archSub('wheel-thrown terracotta vessel with calyx crown', 'כלי חרס עשוי אובניים עם כתר עלי גביע'),
    measure: lbl('Illustrative scale · shown ×3 for clarity', 'קנה מידה להמחשה · מוצג בהגדלה פי 3'),
    summary: lbl(
      'A wheel-thrown terracotta pomegranate with a flared six-petal calyx crown and pierced suspension rim, illustrating the pomegranate motif known from Tel Shiloh excavations and echoing the woven rimonim on the hem of the Me’il (Shemos 28:33). Distinct from the disputed unprovenanced Ivory Pomegranate, which is excluded.',
      'רימון חרס עשוי באובניים עם כתר של שישה עלי גביע ונקבי תלייה זעירים, הממחיש את ממצאי רימוני החרס מתל שילה ואת רימוני התכלת והארגמן שבשולי המעיל (שמות כ״ח, ל״ג). אין זה רימון השנהב השנוי במחלוקת, שהוצא מן המאגר.',
    ),
    citation: lbl('Shemos 28:33–34 · Tel Shiloh Excavations', 'שמות כ״ח, ל״ג–ל״ד · חפירות תל שילה'),
  },
  shiloh_collared_rim_pithos: {
    id: 'shiloh_collared_rim_pithos',
    sourceId: 'shiloh_collared_rim_pithoi',
    title: lbl('Tel Shiloh Collared-Rim Pithos (Storage Jar)', 'פיטס שפת הצווארון מתל שילה'),
    shortTitle: lbl('Shiloh Pithos', 'פיטס שילה'),
    subtitle: archSub('Iron I monumental grain & oil storage jar (X-Ray)', 'קנקן אגירה גדול מתקופת הברזל א׳ (מבט שקוף)'),
    measure: lbl('Approx. 105 cm tall · thick coiled terracotta', 'גובה כ־105 ס״מ · חרס עבה בגלגול יד'),
    summary: lbl(
      'A classic Iron Age I collared-rim storage pithos excavated in large numbers along the perimeter rooms of Tel Shiloh (Areas C and D), built with a heavy rounded base, twin loop handles, and characteristic raised neck collar. Toggle X-Ray to inspect the thick interior walls and dry grain storage cavity.',
      'פיטס אגירה אופייני לתקופת הברזל א׳ שנחשף במספרים גדולים במחסני ההיקף של תל שילה (שטחים ג׳ וד׳), בעל בסיס מעוגל עבה, שתי ידיות ורכס צווארון בולט. במצב שקיפות ניתן לראות את עובי הדופן וחלל האחסון הפנימי.',
    ),
    citation: lbl('Shmuel I 1:3 · Finkelstein (1993) · Area C/D', 'שמואל א׳ א׳, ג׳ · פינקלשטיין (1993) · שטחים ג׳ וד׳'),
  },
  shiloh_limestone_altar_horn: {
    id: 'shiloh_limestone_altar_horn',
    sourceId: 'shiloh_altar_horns_context',
    title: lbl('Tel Shiloh Carved Limestone Altar Horn', 'קרן מזבח מאבן גיר מתל שילה'),
    shortTitle: lbl('Altar Horn', 'קרן מזבח שילה'),
    subtitle: archSub('tapered corner horn fragment (comparative context)', 'שבר קרן פינתית מחוטבת (הקשר השוואתי)'),
    measure: lbl('Illustrative scale · approx. 24 cm tall', 'מידה להמחשה · גובה כ־24 ס״מ'),
    summary: lbl(
      'A shaped white limestone horn fragment excavated at Tel Shiloh, illustrating the corner-horn form described in Torah altar laws (Shemos 27:2). Shown strictly as comparative Iron Age context beside the Mishkan bronze-and-earth altar governed by Halachah.',
      'שבר קרן אבן גיר מסותתת שנמצא בתל שילה, הממחיש את צורת קרנות המזבח הפינתיות הנזכרות בתורה (שמות כ״ז, ב׳). מוצג כהקשר ארכאולוגי השוואתי בלבד לצד מזבח הנחושת ההלכתי של המשכן.',
    ),
    citation: lbl('Shemos 27:2 · Zevachim 62a · Tel Shiloh', 'שמות כ״ז, ב׳ · זבחים ס״ב ע״א · תל שילה'),
  },
  tmsp_immer_yedayah_bullae: {
    id: 'tmsp_immer_yedayah_bullae',
    sourceId: 'tmsp_immer_priestly_bulla',
    title: lbl('Priestly Course Bullae · Immer & Yedayah (TMSP)', 'בולות משמרות כהונה · אמר וידעיה'),
    shortTitle: lbl('Priestly Bullae', 'בולות הכהונה'),
    subtitle: archSub('wet-sifted clay sealings in pure Ktav Ivri', 'טביעות חותם מטין בכתב עברי קדום נקי'),
    measure: lbl('Shown enlarged ×12 · pure epigraphic seals', 'בהגדלה פי 12 · טקסט בלבד ללא דמויות'),
    summary: lbl(
      'Two enlarged First Temple baked-clay stamp bullae recovered from wet-sifted Temple Mount earth bearing names of priestly watches listed in Divrei HaYamim I 24 (Immer and Yedayah/Asayahu). Purely epigraphic double-register lines in Ktav Ivri; reverse faces show papyrus-fiber impressions. No winged or figurative seals are shown.',
      'זוג בולות חרס מימי הבית הראשון שנתגלו בסינון עפר הר הבית, ועליהן שמות של משמרות כהונה המופיעים בדברי הימים א׳ כ״ד (אמר וידעיה). החותמות נושאות שורות כתב עברי קדום בלבד, ללא כל דמות או סמל, ובגבן טביעות סיבי פפירוס.',
    ),
    citation: lbl('Divrei HaYamim I 24:7, 14 · TMSP Sifting', 'דברי הימים א׳ כ״ד, ז׳, י״ד · סינון עפר הר הבית'),
  },
  first_temple_weights_set: {
    id: 'first_temple_weights_set',
    sourceId: 'first_temple_judean_weights_pack',
    title: lbl('First Temple Judean Stone Weights Set', 'מערכת משקולות אבן יהודאיות מבית ראשון'),
    shortTitle: lbl('Judean Weights', 'משקולות יהודה'),
    subtitle: archSub('Shekel, Pym, Nesef & Gerah domed limestone pack', 'שקל, פים, נצף וגרה באבן גיר כיפתית'),
    measure: lbl('Enlarged ×8 · graduated domed stone series', 'בהגדלה פי 8 · סדרת משקולות מדורגת'),
    summary: lbl(
      'Four graduated domed limestone weights representing the standardized First Temple Judean commercial system referenced in Tanach: Shekel (~11.33 g), Pym (~7.6 g, Shmuel I 13:21), Nesef (~9.8 g, 5/6 shekel), and Gerah (~0.57 g, 1/20 shekel, Shemos 30:13). Carved with Ktav Ivri inscriptions on the domed crowns.',
      'ארבע משקולות אבן גיר כיפתיות המייצגות את מערכת השקילה האחידה בימי הבית הראשון הנזכרת בתנ״ך: שקל (כ־11.33 גרם), פים (כ־7.6 גרם, שמואל א׳ י״ג, כ״א), נצף (כ־9.8 גרם, חמש שישיות השקל) וגרה (כ־0.57 גרם, חלק עשרים בשקל, שמות ל׳, י״ג).',
    ),
    citation: lbl('Shemos 30:13 · Shmuel I 13:21 · Yechezkel 45:12', 'שמות ל׳, י״ג · שמואל א׳ י״ג, כ״א · יחזקאל מ״ה, י״ב'),
  },
  armon_hanatziv_capital: {
    id: 'armon_hanatziv_capital',
    sourceId: 'armon_hanatziv_proto_aeolic',
    title: lbl('Armon HaNatziv Proto-Aeolic Capital', 'כותרת תימורה מארמון הנציב'),
    shortTitle: lbl('Palmette Capital', 'כותרת תימורה'),
    subtitle: archSub('royal First Temple double-volute limestone capital', 'כותרת לוליינית כפולה מימי הבית הראשון'),
    measure: lbl('Approx. 1.05 × 0.52 × 0.34 m carved limestone', 'כ־1.05 × 0.52 × 0.34 מ׳ אבן גיר מגולפת'),
    summary: lbl(
      'A monumental double-volute limestone column capital featuring symmetrical curling scrolls framing a central triangular palmette motif—strictly botanical/geometric royal Judean architecture echoing the carved date-palm (timorah) reliefs described in King Shlomo’s Sanctuary (Melachim I 6:29).',
      'כותרת עמוד מאבן גיר בעלת שני לוליינים סימטריים המקיפים תימורה משולשת במרכזה — אדריכלות מלכותית יהודאית בוטנית והנדסית בלבד, המזכירה את תבליטי התימורות במקדש שלמה (מלכים א׳ ו׳, כ״ט).',
    ),
    citation: lbl('Melachim I 6:29 · Billig et al. (2020)', 'מלכים א׳ ו׳, כ״ט · ביליג ואחרים (2020)'),
  },
  givati_ivory_plaque: {
    id: 'givati_ivory_plaque',
    sourceId: 'givati_ivory_inlays_vanilla_wine',
    title: lbl('Givati Carved Ivory Rosette Inlay Plaque', 'לוחית שנהב משובצת עם שושנה מחניון גבעתי'),
    shortTitle: lbl('Ivory Plaque', 'לוחית שנהב'),
    subtitle: archSub('First Temple luxury floral furniture inlay', 'שיבוץ רהיטי יוקרה פרחוני מימי בית ראשון'),
    measure: lbl('Approx. 5 × 5 cm true size (shown ×8)', 'גודל מקורי כ־5 × 5 ס״מ (מוצג בהגדלה פי 8)'),
    summary: lbl(
      'A carved ivory plaque framed by delicate lotus-bud beading around a twelve-petal geometric rosette, reconstructing luxury Judean furniture inlays excavated in the Givati Parking Lot First Temple destruction layer (cf. Melachim I 10:18, 22:39). Purely botanical ornament.',
      'לוחית שנהב מגולפת במסגרת חרוזי ניצנים המקיפה שושנה הנדסית בעלת שנים עשר עלי כותרת, לשחזור שיבוצי הרהיטים שנחשפו בשכבת החורבן של בית ראשון בחניון גבעתי. עיטור בוטני וגאומטרי בלבד.',
    ),
    citation: lbl('Melachim I 10:18 · Amos 3:15 · Givati Excavations', 'מלכים א׳ י׳, י״ח · עמוס ג׳, ט״ו · חפירות גבעתי'),
  },
  mattityahu_antigonus_coin: {
    id: 'mattityahu_antigonus_coin',
    sourceId: 'mattityahu_antigonus_menorah_coin',
    title: lbl('Mattityahu Antigonus Menorah & Shulchan Prutah', 'פרוטת מתתיהו אנטיגונוס · מנורה ושולחן'),
    shortTitle: lbl('Antigonus Coin', 'מטבע אנטיגונוס'),
    subtitle: archSub('earliest numismatic witness to the Sanctuary vessels (37 BCE)', 'העדות המוקדמת ביותר על מטבע לכלי המקדש (37 לפנה״ס)'),
    measure: lbl('Shown ×18 · two-sided bronze display', 'מוצג בהגדלה פי 18 · תצוגה דו־צדדית מארד'),
    summary: lbl(
      'An enlarged hammered bronze prutah struck by the last Hasmonean king, Mattityahu Antigonus (40–37 BCE), bearing the oldest known coin depiction of the seven-branched Menorah on the obverse and the Shulchan of Lechem HaPanim on the reverse. Shown as historical witness only—never as a halachic ruling on Menorah branch curvature.',
      'פרוטת ארד חבוטה בהגדלה מימי המלך החשמונאי האחרון, מתתיהו אנטיגונוס (40–37 לפנה״ס), ובה התיאור הקדום ביותר על מטבע של המנורה בעלת שבעת הקנים בצד אחד ושולחן לחם הפנים בצד השני. עדות היסטורית בלבד ואינה פסיקה הלכתית.',
    ),
    citation: lbl('Menachos 28b · Rambam, Beis HaBechirah 3:1–10', 'מנחות כ״ח ע״ב · רמב״ם, בית הבחירה ג׳, א׳–י׳'),
  },
  yehud_yrslm_stamp_handles: {
    id: 'yehud_yrslm_stamp_handles',
    sourceId: 'yehud_yrslm_stamp_impressions',
    title: lbl('Yehud & Yrslm Star-Stamped Jar Handles', 'ידיות קנקנים חתומות ״יהד״ ו״ירשלם״'),
    shortTitle: lbl('Yehud Handles', 'ידיות יהד וירשלם'),
    subtitle: archSub('Persian & Hasmonean stamped amphora handles', 'טביעות חותם פרסיות וחשמונאיות על ידיות קנקנים'),
    measure: lbl('Pair of terracotta handle fragments (×2.5)', 'צמד שברי ידיות חרס (בהגדלה פי 2.5)'),
    summary: lbl(
      'Two stamped terracotta storage-jar handles from Persian and Hasmonean Jerusalem: one bearing a circular “יהד” (Yehud) province seal, the other a five-pointed star with Paleo-Hebrew “ירשלם” (Yerushalayim) placed between the rays. Purely epigraphic and geometric; Yehud owl/portrait coins are strictly excluded.',
      'שתי ידיות קנקני אגירה חתומות מירושלים הפרסית והחשמונאית: האחת בטביעת חותם עגולה ״יהד״, והשנייה בכוכב מחומש ובין קרניו האותיות ״ירשלם״ בכתב עברי קדום. טקסט וצורה הנדסית בלבד; מטבעות פרסיים בעלי דמויות הושמטו.',
    ),
    citation: lbl('Ezra 5:8 · Lipschits & Vanderhooft (2011)', 'עזרא ה׳, ח׳ · ליפשיץ וונדרחופט (2011)'),
  },
  daka_leyah_seal: {
    id: 'daka_leyah_seal',
    sourceId: 'daka_leyah_seal',
    title: lbl('“Daka LeYah” Ritual Purity Seal Token', 'חותם הטהרה ״דכא ליה״'),
    shortTitle: lbl('Purity Seal', 'חותם דכא ליה'),
    subtitle: archSub('Second Temple stamped clay purity token', 'אסימון חרס חתום לטהרת תרומה וקרבנות'),
    measure: lbl('Enlarged ×6 · stamped terracotta disc', 'בהגדלה פי 6 · דסקית חרס מוטבעת'),
    summary: lbl(
      'A stamped round terracotta token excavated near Robinson’s Arch bearing the Aramaic/Hebrew purity formula “דכא ליה” (pure unto Hashem — literally shortened, never the full Sacred Name), illustrating the seal system described in Mishnah Shekalim 5:3–5 for supervising wine, oil, and flour offerings.',
      'דסקית חרס עגולה מוטבעת שנחשפה בסמוך לקשת רובינסון ובה הכתובת ״דכא ליה״ (טהור לה׳, בקיצור בלבד וללא השם המפורש), הממחישה את שיטת החותמות במשנה שקלים ה׳, ג׳–ה׳ לנסכים ולמנחות.',
    ),
    citation: lbl('Shekalim 5:3–5 · Reich & Shukron (2004)', 'שקלים ה׳, ג׳–ה׳ · רייך ושוקרון (2004)'),
  },
  qorban_chalk_vessel: {
    id: 'qorban_chalk_vessel',
    sourceId: 'qorban_chalk_vessel',
    title: lbl('“Qorban” Inscribed Chalk Vessel Fragment', 'שבר כלי אבן קירטון בכתובת ״קרבן״'),
    shortTitle: lbl('Qorban Vessel', 'כלי קרבן'),
    subtitle: archSub('Second Temple purity vessel inscribed Qorban', 'כלי טהרה מאבן מימי הבית השני עם המילה קרבן'),
    measure: lbl('Illustrative limestone fragment + cup', 'שבר אבן קירטון להמחשה וכוס צד'),
    summary: lbl(
      'A hand-pared white Jerusalem chalk (kirton) vessel rim fragment inspired by Benjamin Mazar’s Ophel find inscribed “קרבן” in square Hebrew script, paired with a lathe-turned cup (spal). Out of halachic caution, the faint schematic bird outlines on the original fragment are intentionally omitted from the 3D relief.',
      'שבר שפת כלי קירטון לבן מירושלים בהשראת ממצא העופל של בנימין מזר ועליו המילה ״קרבן״ בכתב מרובע, לצד ספל אבן חרוט. מתוך זהירות הלכתית הושמטו קווי הציפורים הסכמטיים מן השבר המקורי בתבליט התלת־ממדי.',
    ),
    citation: lbl('Keilim 10:1 · Mazar (1969) · Ophel', 'כלים י׳, א׳ · מזר (1969) · העופל'),
  },
  kelei_even_studio: {
    id: 'kelei_even_studio',
    sourceId: 'jerusalem_stone_vessels',
    title: lbl('Jerusalem Chalk Stone Vessels (Kelei Even)', 'כלי האבן הירושלמיים (קלל, ספל וליבה)'),
    shortTitle: lbl('Stone Vessels', 'כלי אבן קירטון'),
    subtitle: archSub('qalal krater, spal cup & Ras Tamim lathe core', 'קלל חרוט, ספל ומגלעת מבית המלאכה בראס תמים'),
    measure: lbl('3-piece purity ensemble · X-Ray enabled', 'מערכת טהרה בת 3 פריטים · מצב שקיפות'),
    summary: lbl(
      'A three-piece ensemble illustrating the halachically non-susceptible chalk vessels (kelei even) that flooded Second Temple Jerusalem (Keilim 10:1): a tall lathe-turned Qalal krater (with X-Ray shell), a hand-pared double-handled measuring cup (spal), and a discarded conical chalk lathe core matching workshop finds from Mount Scopus (Ras Tamim, 2026).',
      'מערכת בת שלושה כלים הממחישה את כלי האבן שאינם מקבלים טומאה ורווחו בירושלים של ימי הבית השני (כלים י׳, א׳): קלל גבוה חרוט (כולל מבט שקוף), ספל מדידה בעל שתי ידיות וליבת קירטון חרוטית שנותרה מבתי המלאכה בהר הצופים (ראס תמים, 2026).',
    ),
    citation: lbl('Keilim 10:1 · Parah 3:3 · IAA Ras Tamim (2026)', 'כלים י׳, א׳ · פרה ג׳, ג׳ · רשות העתיקות ראס תמים (2026)'),
  },
  great_revolt_shekel_set: {
    id: 'great_revolt_shekel_set',
    sourceId: 'great_revolt_shekels_2025_coin',
    title: lbl('Great Revolt Silver Shekels (Year 1 & Year 3)', 'שקלי הכסף של המרד הגדול (שנה א׳ וג׳)'),
    shortTitle: lbl('Revolt Shekels', 'שקלי המרד הגדול'),
    subtitle: archSub('Omer chalice & three budding pomegranates', 'גביע העומר ושלושה רימונים בכתב עברי קדום'),
    measure: lbl('Enlarged ×10 · dual-face silver display', 'בהגדלה פי 10 · תצוגת צמד פני המטבע'),
    summary: lbl(
      'Enlarged silver Half-Shekel/Shekel coins minted during the Great Revolt (66–70 CE) in Jerusalem, replacing foreign Tyrian currency. Obverse depicts a pearled chalice inscribed “שקל ישראל” (Shekel of Yisrael); reverse shows three budding pomegranates inscribed “ירושלים הקדושה” (Jerusalem the Holy) in ancient Ktav Ivri. Foreign Melqart/eagle Tyrian coins are strictly excluded.',
      'שקלי כסף מוגדלים שהוטבעו בירושלים בימי המרד הגדול (66–70 לספירה) במקומו של המטבע הצורי. בפנים מופיע גביע עם כתובת ״שקל ישראל״ בכתב עברי קדום, ובגב שלושה רימונים פורחים עם כתובת ״ירושלים הקדושה״. מטבעות צור אליליים הושמטו לחלוטין.',
    ),
    citation: lbl('Shekalim 1:1 · Bechoros 50a · Great Revolt Mint', 'שקלים א׳, א׳ · בכורות נ׳ ע״א · מטבעות המרד'),
  },
  ophel_herodian_sundial: {
    id: 'ophel_herodian_sundial',
    sourceId: 'ophel_herodian_sundial',
    title: lbl('Ophel Herodian Concave Limestone Sundial', 'שעון השמש ההרודיאני מן העופל'),
    shortTitle: lbl('Ophel Sundial', 'שעון שמש עופל'),
    subtitle: archSub('hemispherical shadow dial for Temple watch hours', 'שעון צל חצי־כדורי לזמני המשמרות והעבודה'),
    measure: lbl('Approx. 30 × 28 × 26 cm carved limestone', 'כ־30 × 28 × 26 ס״מ אבן גיר חקוקה'),
    summary: lbl(
      'A carved hemispherical limestone sundial excavated by Benjamin Mazar south of the Temple Mount, incised with twelve radial hour lines and three seasonal latitude curves converging on a bronze gnomon socket (cf. the solar dial of Achaz and timekeeping for the morning Tamid and watch shifts).',
      'שעון שמש קעור מאבן גיר שנחשף בחפירות בנימין מזר מדרום להר הבית, חרוט בשנים עשר קווי שעות ושלוש קשתות עונתיות המכוונות אל מחוג ארד (המחשה למדידת שעות היום לתמיד ולמשמרות).',
    ),
    citation: lbl('Tamid 3:2 · Melachim II 20:11 · Mazar (Ophel)', 'תמיד ג׳, ב׳ · מלכים ב׳ כ׳, י״א · מזר (העופל)'),
  },
  nikanor_ossuary: {
    id: 'nikanor_ossuary',
    sourceId: 'nikanor_ossuary_inscription',
    title: lbl('Nikanor of Alexandria Limestone Ossuary', 'גלוסקמת ניקנור מאלכסנדריה'),
    shortTitle: lbl('Nikanor Ossuary', 'גלוסקמת ניקנור'),
    subtitle: archSub('chip-carved rosettes & Greek/Hebrew end inscription', 'שושנות מגולפות וכתובת דו־לשונית על גלוסקמה'),
    measure: lbl('Approx. 72 × 30 × 38 cm · true 1:1 limestone', 'כ־72 × 30 × 38 ס״מ · אבן גיר בקנה מידה מלא'),
    summary: lbl(
      'A carved Jerusalem limestone ossuary discovered on Mount Scopus (1902), framed with twin six-petal compass rosettes and bearing a bilingual Greek/Hebrew end inscription naming “Nikanor of Alexandria who made the doors” — corroborating the Mishnah’s account of the miraculous bronze Nikanor Gate doors (Yoma 38a; Middos 2:3).',
      'גלוסקמת אבן גיר מעוטרת בשתי שושנות בנות שישה עלים שנמצאה בהר הצופים (1902), ובדופנה כתובת ביוונית ובעברית המזכירה את ״נקנור אלכסא״ שעשה את הדלתות — עדות היסטורית לנס דלתות ניקנור (יומא ל״ח ע״א; מדות ב׳, ג׳).',
    ),
    citation: lbl('Yoma 38a · Middos 2:3 · Mount Scopus (1902)', 'יומא ל״ח ע״א · מדות ב׳, ג׳ · הר הצופים (1902)'),
  },
};

export function buildMoreArchaeologyArtifact(id: MoreArchaeologyKliId, b: ArchaeologyBuild): Layout {
  switch (id) {
    case 'mishkan_yarns_specimen_tray': return buildYarnsTray(b);
    case 'lb_copper_mirror': return buildCopperMirror(b);
    case 'qeiyafa_limestone_shrine': return buildQeiyafaShrine(b);
    case 'shiloh_ceramic_pomegranate': return buildShilohPomegranate(b);
    case 'shiloh_collared_rim_pithos': return buildShilohPithos(b);
    case 'shiloh_limestone_altar_horn': return buildShilohHorn(b);
    case 'tmsp_immer_yedayah_bullae': return buildPriestlyBullae(b);
    case 'first_temple_weights_set': return buildWeightsSet(b);
    case 'armon_hanatziv_capital': return buildPalmetteCapital(b);
    case 'givati_ivory_plaque': return buildIvoryPlaque(b);
    case 'mattityahu_antigonus_coin': return buildAntigonusCoin(b);
    case 'yehud_yrslm_stamp_handles': return buildYehudHandles(b);
    case 'daka_leyah_seal': return buildDakaLeyahSeal(b);
    case 'qorban_chalk_vessel': return buildQorbanVessel(b);
    case 'kelei_even_studio': return buildKeleiEven(b);
    case 'great_revolt_shekel_set': return buildRevoltShekels(b);
    case 'ophel_herodian_sundial': return buildSundial(b);
    case 'nikanor_ossuary': return buildNikanorOssuary(b);
  }
}

// ---------------------------------------------------------------------------
// Shared pure-DataTexture helpers (Node SSR safe)
// ---------------------------------------------------------------------------

function makeDataTex(
  b: ArchaeologyBuild, w: number, h: number, data: Uint8Array, srgb: boolean,
): THREE.DataTexture {
  const tex = b.ownTexture(new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType));
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeWoolTex(b: ArchaeologyBuild, baseRgb: RGB, seed: number): THREE.DataTexture {
  const s = 128;
  const col = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const u = x / s, v = y / s;
      const twist = 0.5 + 0.5 * Math.sin((u * 14 + v * 6) * tau + fbm2(u * 6, v * 6, seed) * 2.1);
      const fiber = 0.85 + 0.22 * twist + 0.08 * fbm2(u * 22, v * 22, seed + 5);
      const k = (y * s + x) * 4;
      col[k] = Math.round(255 * clamp01(baseRgb[0] * fiber));
      col[k + 1] = Math.round(255 * clamp01(baseRgb[1] * fiber));
      col[k + 2] = Math.round(255 * clamp01(baseRgb[2] * fiber));
      col[k + 3] = 255;
    }
  }
  return makeDataTex(b, s, s, col, true);
}

function makeIvoryTex(b: ArchaeologyBuild): THREE.DataTexture {
  const s = 128;
  const col = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const u = x / s, v = y / s;
      const band = 0.94 + 0.04 * Math.sin(u * 40 + fbm2(u * 4, v * 4, 17) * 3) + 0.03 * fbm2(u * 12, v * 12, 23);
      const k = (y * s + x) * 4;
      col[k] = Math.round(255 * clamp01(0.95 * band));
      col[k + 1] = Math.round(255 * clamp01(0.90 * band));
      col[k + 2] = Math.round(255 * clamp01(0.76 * band));
      col[k + 3] = 255;
    }
  }
  return makeDataTex(b, s, s, col, true);
}

// ---------------------------------------------------------------------------
// 1 · Mishkan Dye Specimens Tray
// ---------------------------------------------------------------------------

function buildYarnsTray(b: ArchaeologyBuild): Layout {
  const slate = b.stone(0x31343a, 0.88);
  const bronze = b.metal(0xb99652, 0.36, 0.88);
  const ceramic = b.stone(0x9a6b4e, 0.86);
  const tray = b.part(partInfo('display_plinth',
    label('Conservation Specimen Tray', 'מגש שימור לדגימות'),
    label('4 recessed dye wells · illustrative', '4 תאים שקועים · להמחשה'),
    label('Dark slate museum tray holding four ceramic sample dishes illustrating the four material colours of the Mishkan.', 'מגש צפחה כהה ובו ארבע קעריות חרס המציגות את ארבעת גווני החומרים במשכן.'),
    displayAid, [0, 0, 0]));
  mesh(tray, slate, ashlar([0.98, 0.048, 0.36], 0.01, 0, 0, 2), [0, 0.024, 0]);
  mesh(tray, bronze, ashlar([0.94, 0.008, 0.32], 0.002, 0, 0, 2), [0, 0.052, 0]);

  const dyes: readonly [string, string, string, string, string, RGB, number][] = [
    ['dye_techeiles', 'Techeiles Wool (Sky-Violet)', 'צמר תכלת', 'Natural sky-violet dye from marine murex snails (exact Chilazon species subject to halachic debate).', 'צביעת צמר כחול־סגול שמקורה ברכיכת ארגמון (זיהוי החילזון המדויק נתון במחלוקת הלכתית).', [0.16, 0.32, 0.62], -0.34],
    ['dye_argaman', 'Argaman Wool (Royal Purple)', 'צמר ארגמן', 'Double-dyed Murex royal purple attested across Timna Valley (Iron I) and Tel Shiqmona.', 'צמר צבוע בארגמן כפול שמקורו בבקעת תמנע ובתל שקמונה.', [0.45, 0.14, 0.36], -0.11],
    ['dye_tolaas', 'Tola’as Shani (Kermes Scarlet)', 'שני תולעת (כרמס)', 'Scarlet wool dyed with oak scale-insect Kermes pigment matching the Cave of Skulls textile find.', 'צמר צבוע בשני מכרמס האלון, בהתאם לממצא האריג ממערת הגולגולות.', [0.72, 0.12, 0.11], 0.12],
    ['dye_shesh', 'Natural Undyed Linen (Shesh)', 'שש · פשתן טבעי', 'Twisted natural-ivory linen thread complementing the three dyed wools.', 'חוט פשתן טבעי שזור המשלים את שלושת גווני הצמר הצבועים.', [0.88, 0.84, 0.74], 0.35],
  ];
  const bowlGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0), new THREE.Vector2(0.06, 0), new THREE.Vector2(0.092, 0.042),
    new THREE.Vector2(0.086, 0.048), new THREE.Vector2(0.056, 0.012), new THREE.Vector2(0, 0.012),
  ], 28);
  dyes.forEach(([id, en, he, dEn, dHe, rgb, cx], idx) => {
    const grp = b.part(partInfo(id, label(en, he), label('Sample skein · illustrative', 'דגימת פקעת · להמחשה'),
      label(dEn, dHe), label('Shemos 25:4 · Cave of Skulls / Timna', 'שמות כ״ה, ד׳ · מערת הגולגולות ותמנע'), [0, 0.14 + idx * 0.02, 0]));
    mesh(grp, ceramic, bowlGeo.clone(), [cx, 0.056, 0]);
    const mat = b.std({ map: makeWoolTex(b, rgb, idx * 7 + 3), roughness: 0.96, metalness: 0 });
    for (let k = 0; k < 3; k++) {
      const a = k * 0.95;
      ring(grp, mat, [cx, 0.082 + k * 0.012, 0], 0.046 - k * 0.008, 0.015, 'y', 10, 28).rotation.set(0.18 * Math.sin(a), a, 0.18 * Math.cos(a));
    }
    // Loose braided skein tail beside the dish
    tube(grp, mat, [[cx - 0.03, 0.068, 0.09], [cx, 0.063, 0.115], [cx + 0.035, 0.068, 0.105]], 0.009, 14);
  });
  bowlGeo.dispose();
  return { radius: 0.56, height: 0.24, camera: [0.16, 0.62, 0.96], target: [0, 0.07, 0.01] };
}

// ---------------------------------------------------------------------------
// 2 · Late Bronze Cast Copper Mirror (NO Hathor motifs)
// ---------------------------------------------------------------------------

function buildCopperMirror(b: ArchaeologyBuild): Layout {
  const bronze = b.metal(0xc88d55, 0.19, 0.94);
  const bronzeMatte = b.metal(0x8e6238, 0.48, 0.85);
  const wood = b.stone(0x6b4b32, 0.78);
  const mount = b.stone(0x2f3136, 0.9);

  const disc = b.part(partInfo('mirror_disc',
    label('Burnished Copper-Bronze Mirror Disc', 'דיסק מראה ממורק מנחושת וארד'),
    label('Approx. 18 × 16 cm · plain oval', 'כ־18 × 16 ס״מ · סגלגל חלק'),
    label('Slightly elliptical solid cast bronze disc polished to high reflectance, with a plain integral tang. Zero figurative ornament.', 'דיסק נחושת וארד סגלגל יצוק וממורק לברק גבוה עם לשונית חיבור פשוטה ללא עיטורים.'),
    label('Shemos 38:8 · Rashi', 'שמות ל״ח, ח׳ · רש״י'), [0, 0.18, 0]));
  const dGeo = new THREE.CylinderGeometry(0.092, 0.092, 0.011, 48);
  dGeo.scale(1.06, 1, 0.94);
  const dMesh = mesh(disc, bronze, dGeo, [0, 0.34, 0]);
  dMesh.rotation.x = Math.PI / 2;
  mesh(disc, bronzeMatte, ashlar([0.026, 0.065, 0.012], 0.003, 0, 0, 2), [0, 0.24, 0]);

  const handle = b.part(partInfo('mirror_handle',
    label('Plain Flared Wooden Handle', 'ידית עץ פשוטה ומתרחבת'),
    label('Aniconic utilitarian grip', 'אחיזה שימושית ללא דמות'),
    label('Simple turned hardwood grip replacing ornate Egyptian deity handles excluded per halachic guardrails.', 'ידית עץ חרוטה ופשוטה, במקום ידיות אליליות מצריות שהושמטו מטעמי הלכה.'),
    label('Shemos 38:8 · Archaeological Context', 'שמות ל״ח, ח׳ · הקשר ארכאולוגי'), [0, 0.08, 0.16]));
  const hGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0), new THREE.Vector2(0.025, 0), new THREE.Vector2(0.018, 0.03),
    new THREE.Vector2(0.014, 0.11), new THREE.Vector2(0.022, 0.145), new THREE.Vector2(0.017, 0.155),
  ], 24);
  mesh(handle, wood, hGeo, [0, 0.075, 0]);
  mesh(handle, bronzeMatte, new THREE.CylinderGeometry(0.022, 0.022, 0.014, 24), [0, 0.222, 0]);

  const plinth = b.part(partInfo('display_plinth',
    label('Museum Stand', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Dark slate studio mount with brass fork cradling the mirror upright.', 'כן צפחה כהה עם מזלג פליז התומך במראה.'), displayAid, [0, 0, 0]));
  mesh(plinth, mount, ashlar([0.34, 0.045, 0.24], 0.008, 0, 0, 2), [0, 0.0225, 0]);
  rod(plinth, bronzeMatte, [0, 0.045, 0], [0, 0.078, 0], 0.012, 0.016, 12);
  mesh(plinth, bronzeMatte, ashlar([0.072, 0.016, 0.026], 0.003, 0, 0, 2), [0, 0.08, 0]);
  return { radius: 0.34, height: 0.48, camera: [0.22, 0.38, 0.88], target: [0, 0.22, 0] };
}

// ---------------------------------------------------------------------------
// 3 · Khirbet Qeiyafa Aniconic Limestone Shrine
// ---------------------------------------------------------------------------

function buildQeiyafaShrine(b: ArchaeologyBuild): Layout {
  const stone = b.stone(0xe2d6be, 0.86);
  const darkRecess = b.stone(0x3a3228, 0.96);
  const plinthMat = b.stone(0x33353b, 0.9);
  const box = b.part(partInfo('shrine_box',
    label('Aniconic Carved Limestone Shrine Box', 'תיבת אבן גיר אנאיקונית'),
    label('35 × 21 × 26 cm · hollowed recess', '35 × 21 × 26 ס״מ · חלל פנימי שקוע'),
    label('Hollow limestone facade echoing Iron Age architectural proportions with plain outer walls and zero figurative carving.', 'גוף תיבת אבן גיר בהשראת ימי הברזל עם קירות חלקים ללא כל גילוף דמויות.'),
    label('Melachim I 6:31 · Garfinkel & Ganor', 'מלכים א׳ ו׳, ל״א · גרפינקל וגנור'), [0, 0.08, -0.14], true));
  const y0 = 0.06;
  // Hollow walls forming a dark sanctuary interior
  mesh(box, stone, ashlar([0.34, 0.04, 0.26], 0.005, 0.003, 3), [0, y0 + 0.02, 0]);
  mesh(box, stone, ashlar([0.34, 0.30, 0.045], 0.005, 0.003, 4), [0, y0 + 0.19, -0.107]);
  for (const s of [-1, 1] as const) {
    mesh(box, stone, ashlar([0.045, 0.30, 0.26], 0.005, 0.003, 5 + s), [s * 0.1475, y0 + 0.19, 0]);
  }
  mesh(box, darkRecess, new THREE.BoxGeometry(0.24, 0.27, 0.02), [0, y0 + 0.18, -0.075]);

  const portal = b.part(partInfo('recessed_portal',
    label('Triple-Recessed Frame & Triglyph Lintel', 'מסגרת פתח משולשת וקורות טריגליפים'),
    label('3 nested jambs · 7 triglyph beam-ends', '3 מזוזות מדורגות · 7 קצות קורות'),
    label('Three stepped door-jamb recesses framed by twin side pilasters and a carved row of ceiling beam-ends (triglyphs) across the lintel.', 'שלוש מסגרות פתח שקועות מדורגות עם שני עמודי צד ושורת שבע קצות קורות תקרה בראש המשקוף.'),
    label('Melachim I 6:31 · Archaeological Context', 'מלכים א׳ ו׳, ל״א · הקשר ארכאולוגי'), [0, 0.09, 0.18]));
  // 3 stepped recessed jamb frames
  for (let i = 0; i < 3; i++) {
    const z = 0.115 - i * 0.02;
    const hw = 0.115 - i * 0.018;
    const top = y0 + 0.26 - i * 0.016;
    for (const s of [-1, 1] as const) {
      mesh(portal, stone, ashlar([0.026, top - (y0 + 0.04), 0.026], 0.003, 0.002, 10 + i), [s * hw, (top + y0 + 0.04) / 2, z]);
    }
    mesh(portal, stone, ashlar([hw * 2 + 0.026, 0.024, 0.026], 0.003, 0.002, 15 + i), [0, top, z]);
  }
  // Roof cornice with 7 triglyph blocks
  mesh(portal, stone, ashlar([0.38, 0.045, 0.30], 0.005, 0.003, 21), [0, y0 + 0.362, 0.005]);
  for (const i of range(7)) {
    const x = -0.132 + i * 0.044;
    mesh(portal, stone, ashlar([0.026, 0.036, 0.028], 0.003, 0, 0, 2), [x, y0 + 0.324, 0.136]);
  }

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Dark slate pedestal.', 'כן צפחה כהה.'), displayAid, [0, 0, 0]));
  mesh(plinth, plinthMat, ashlar([0.52, y0, 0.42], 0.009, 0, 0, 2), [0, y0 / 2, 0]);
  return { radius: 0.36, height: 0.46, camera: [0.34, 0.34, 0.88], target: [0, 0.22, 0] };
}

// ---------------------------------------------------------------------------
// 4 · Tel Shiloh Ceramic Pomegranate
// ---------------------------------------------------------------------------

function buildShilohPomegranate(b: ArchaeologyBuild): Layout {
  const clay = b.stone(0xb3694a, 0.84);
  const slip = b.stone(0x9a4831, 0.78);
  const mount = b.stone(0x2f3136, 0.9);
  const brass = b.metal(0xc2a15b, 0.36, 0.86);

  const body = b.part(partInfo('pomegranate_body',
    label('Wheel-Thrown Terracotta Pomegranate', 'רימון חרס עשוי אובניים'),
    label('Shown ×3 · iron-oxide red slip', 'בהגדלה פי 3 · חיפוי אדום'),
    label('Globular wheel-thrown terracotta fruit with subtle horizontal turning rings and warm red-ochre surface finish echoing the Shiloh excavation find.', 'פרי חרס כדורי עשוי על אובניים עם פסי חריטה אופקיים וחיפוי אדמדם בהשראת ממצא תל שילה.'),
    label('Shemos 28:33 · Tel Shiloh', 'שמות כ״ח, ל״ג · תל שילה'), [0, 0.12, 0]));
  const prof = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.036, 0.004), new THREE.Vector2(0.088, 0.045),
    new THREE.Vector2(0.118, 0.11), new THREE.Vector2(0.115, 0.165), new THREE.Vector2(0.082, 0.215),
    new THREE.Vector2(0.046, 0.238), new THREE.Vector2(0.048, 0.268), new THREE.Vector2(0.038, 0.268),
    new THREE.Vector2(0.035, 0.238),
  ];
  mesh(body, clay, new THREE.LatheGeometry(prof, 40), [0, 0.085, 0]);
  ring(body, slip, [0, 0.318, 0], 0.048, 0.007, 'y', 8, 32);

  const crown = b.part(partInfo('calyx_crown',
    label('Six-Petal Flared Calyx Crown', 'כתר שישה עלי גביע'),
    label('Hand-pinched terracotta sepals', 'עלי גביע צבוטים ביד'),
    label('Six flared triangular sepal petals forming the distinctive crown rim at the apex of the ceramic pomegranate.', 'שישה עלי גביע משולשים הפרושים החוצה בראש רימון החרס.'),
    label('Tel Shiloh Excavations', 'חפירות תל שילה'), [0, 0.24, 0]));
  const petalGeo = new THREE.ConeGeometry(0.022, 0.072, 4);
  for (const i of range(6)) {
    const a = (i / 6) * tau;
    const p = mesh(crown, slip, petalGeo.clone(), [Math.cos(a) * 0.045, 0.365, Math.sin(a) * 0.045]);
    p.rotation.set(Math.sin(a) * 0.42, -a, -Math.cos(a) * 0.42);
  }
  petalGeo.dispose();

  const plinth = b.part(partInfo('display_plinth',
    label('Brass Cradle & Plinth', 'תושבת פליז וכן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Conservation cradle elevating the rounded vessel.', 'תושבת שימור המייצבת את הכלי המעוגל.'), displayAid, [0, 0, 0]));
  mesh(plinth, mount, ashlar([0.36, 0.045, 0.36], 0.008, 0, 0, 2), [0, 0.0225, 0]);
  ring(plinth, brass, [0, 0.082, 0], 0.052, 0.007, 'y', 8, 32);
  for (const i of range(3)) {
    const a = (i / 3) * tau;
    rod(plinth, brass, [Math.cos(a) * 0.052, 0.045, Math.sin(a) * 0.052], [Math.cos(a) * 0.052, 0.082, Math.sin(a) * 0.052], 0.005, 0.005, 8);
  }
  return { radius: 0.30, height: 0.44, camera: [0.22, 0.36, 0.72], target: [0, 0.21, 0] };
}

// ---------------------------------------------------------------------------
// 5 · Tel Shiloh Collared-Rim Pithos (with X-Ray shell)
// ---------------------------------------------------------------------------

function buildShilohPithos(b: ArchaeologyBuild): Layout {
  const clay = b.stone(0xb7845e, 0.9);
  const darkGrain = b.stone(0x7c5e34, 0.95);
  const standMat = b.stone(0x3a3734, 0.9);

  const outer = b.part(partInfo('pithos_shell',
    label('Collared-Rim Storage Jar Body', 'גוף פיטס שפת הצווארון'),
    label('Approx. 105 × 46 cm · Iron I pithos', 'כ־105 × 46 ס״מ · פיטס ברזל א׳'),
    label('Large coiled terracotta jar with heavy rounded base, high shoulder, twin loop handles, and raised collar ridge beneath the flaring neck. Toggle X-Ray to inspect the grain storage interior.', 'קנקן אגירה גדול בחרס עבה עם בסיס מעוגל, שתי ידיות ורכס צווארון בולט מתחת לשפה. במצב שקיפות נראה חלל האגירה הפנימי.'),
    label('Shmuel I 1:3 · Area C/D Tel Shiloh', 'שמואל א׳ א׳, ג׳ · שטחים ג׳ וד׳ תל שילה'), [0, 0.14, 0], true));
  const prof = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.08, 0.015), new THREE.Vector2(0.17, 0.11),
    new THREE.Vector2(0.225, 0.34), new THREE.Vector2(0.232, 0.56), new THREE.Vector2(0.205, 0.74),
    new THREE.Vector2(0.115, 0.86), new THREE.Vector2(0.128, 0.88), new THREE.Vector2(0.108, 0.90),
    new THREE.Vector2(0.118, 0.985), new THREE.Vector2(0.132, 1.005), new THREE.Vector2(0.112, 1.01),
    new THREE.Vector2(0.095, 0.97),
  ];
  mesh(outer, clay, new THREE.LatheGeometry(prof, 40), [0, 0.075, 0]);
  // Raised collar ridge
  ring(outer, clay, [0, 0.955, 0], 0.128, 0.014, 'y', 8, 36);
  for (const s of [-1, 1] as const) {
    tube(outer, clay, [
      [s * 0.195, 0.83, 0],
      [s * 0.275, 0.78, 0],
      [s * 0.27, 0.63, 0],
      [s * 0.215, 0.59, 0],
    ], 0.018, 16);
  }

  const inner = b.part(partInfo('pithos_grain_store',
    label('Inner Storage Cavity (Grain / Oil)', 'חלל האגירה הפנימי (דגן ושמן)'),
    label('Thick handmade wall · illustrative fill', 'דופן עבה · מילוי להמחשה'),
    label('Shows the dry grain and oil level stored inside the perimeter storeroom pithoi uncovered across Tel Shiloh Areas C and D.', 'ממחיש את תכולת הדגן והשמן שאוחסנו בפיטסים שנחשפו במחסני ההיקף של תל שילה.'),
    label('Tel Shiloh Area C/D Storerooms', 'מחסני תל שילה שטחים ג׳ וד׳'), [0, 0.34, 0]));
  const gProf = [
    new THREE.Vector2(0, 0.04), new THREE.Vector2(0.145, 0.11),
    new THREE.Vector2(0.195, 0.34), new THREE.Vector2(0.192, 0.54), new THREE.Vector2(0, 0.56),
  ];
  mesh(inner, darkGrain, new THREE.LatheGeometry(gProf, 32), [0, 0.075, 0]);

  const stand = b.part(partInfo('display_plinth',
    label('Ceramic Ring Stand & Plinth', 'טבעת עמידה וכן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Low ring cradle supporting the rounded Iron Age base.', 'טבעת עמידה המייצבת את בסיסו המעוגל של הקנקן.'), displayAid, [0, 0, 0]));
  mesh(stand, standMat, ashlar([0.62, 0.048, 0.62], 0.01, 0, 0, 2), [0, 0.024, 0]);
  ring(stand, standMat, [0, 0.088, 0], 0.135, 0.032, 'y', 10, 32);
  return { radius: 0.44, height: 1.15, camera: [0.42, 0.88, 1.82], target: [0, 0.54, 0] };
}

// ---------------------------------------------------------------------------
// 6 · Tel Shiloh Limestone Altar Horn
// ---------------------------------------------------------------------------

function buildShilohHorn(b: ArchaeologyBuild): Layout {
  const stone = b.stone(0xe1d5bd, 0.88);
  const broken = b.stone(0xc6b89e, 0.94);
  const mount = b.stone(0x32343a, 0.9);
  const horn = b.part(partInfo('horn_block',
    label('Tapered Limestone Altar Horn', 'קרן מזבח מחוטבת מאבן גיר'),
    label('Approx. 24 cm tall · broken base', 'גובה כ־24 ס״מ · בסיס שבור'),
    label('Carved white limestone corner block rising to a slightly flared pyramidal tip, representing the horned altar context excavated at Tel Shiloh.', 'גוש פינה מאבן גיר לבנה המתרומם לחוד פירמידלי קטום, כהקשר לממצא קרנות המזבח בתל שילה.'),
    label('Shemos 27:2 · Zevachim 62a · Tel Shiloh', 'שמות כ״ז, ב׳ · זבחים ס״ב ע״א · תל שילה'), [0, 0.16, 0]));
  const baseBlock = ashlar([0.22, 0.13, 0.22], 0.012, 0.012, 7, 3);
  mesh(horn, broken, baseBlock, [0, 0.115, 0]);
  // Tapered curved pyramidal horn rising off corner stub
  const s = new THREE.Shape([
    new THREE.Vector2(-0.08, -0.08), new THREE.Vector2(0.08, -0.08),
    new THREE.Vector2(0.08, 0.08), new THREE.Vector2(-0.08, 0.08),
  ]);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2, steps: 6 });
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = clamp01(y / 0.24);
    const scale = 1 - 0.56 * t;
    pos.setXYZ(i, pos.getX(i) * scale + 0.018 * t * t, y, pos.getZ(i) * scale + 0.018 * t * t);
  }
  pos.needsUpdate = true;
  weather(geo, 0.004, 15, 19);
  mesh(horn, stone, geo, [0, 0.175, 0]);

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Dark slate conservation plinth.', 'כן שימור מצפחה כהה.'), displayAid, [0, 0, 0]));
  mesh(plinth, mount, ashlar([0.42, 0.052, 0.42], 0.009, 0, 0, 2), [0, 0.026, 0]);
  return { radius: 0.30, height: 0.46, camera: [0.32, 0.36, 0.78], target: [0, 0.20, 0] };
}

// ---------------------------------------------------------------------------
// 7 · Priestly Course Bullae (Immer & Yedayah — purely epigraphic)
// ---------------------------------------------------------------------------

function buildPriestlyBullae(b: ArchaeologyBuild): Layout {
  const clayTone: RGB = [0.64, 0.44, 0.30];
  const makeBulla = (id: string, en: string, he: string, lines: readonly string[], x: number, seed: number) => {
    const grp = b.part(partInfo(id, label(en, he), label('Shown ×12 · epigraphic seal', 'בהגדלה פי 12 · טקסט בלבד'),
      label('First Temple baked-clay bulla bearing pure double-register Ktav Ivri lines with papyrus-fiber striations on the reverse.', 'בולת חרס מימי בית ראשון עם שתי שורות כתב עברי קדום נקי, ובגבה סימני פפירוס.'),
      label('Divrei HaYamim I 24:7, 14 · TMSP', 'דברי הימים א׳ כ״ד, ז׳, י״ד · סינון הר הבית'), [x * 0.4, 0.14, 0.06]));
    const body = b.stone(0x9a6b48, 0.9);
    const disc = new THREE.CylinderGeometry(0.115, 0.125, 0.042, 32);
    disc.rotateX(Math.PI / 2);
    weather(disc, 0.006, 14, seed);
    const holder = at(grp, [x, 0.18, 0]);
    holder.rotation.x = -0.22;
    mesh(holder, body, disc);
    const c = new Carving(256, 256);
    c.text(lines, { glyphs: KTAV_IVRI, rtl: true, margin: 46, aspect: 1.05, pen: 0.44, tracking: 1.0, leading: 2.6, seed });
    // Register divider bars
    c.stroke(38, 128, 218, 128, 3.2);
    c.stroke(38, 136, 218, 136, 2.2);
    const faceMat = b.carved(c, { tone: limestoneTone(clayTone, seed), groove: [0.30, 0.18, 0.10], feather: true }, 1.8);
    mesh(holder, faceMat, new THREE.CircleGeometry(0.098, 32), [0, 0, 0.0225]);
  };
  makeBulla('bulla_immer', 'Priestly Bulla · House of Immer', 'בולת כהונה · משמרת אמר', ['לאמר', 'פחשר'], -0.18, 11);
  makeBulla('bulla_yedayah', 'Priestly Bulla · Yedayah / Asayahu', 'בולת כהונה · ידעיה / עשיהו', ['לידיע', 'עשיהו'], 0.18, 23);

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Slate mount holding both wet-sifted bullae.', 'כן צפחה התומך בשתי הבולות.'), displayAid, [0, 0, 0]));
  const slate = b.stone(0x2e3138, 0.9);
  const brass = b.metal(0xc2a15b, 0.35, 0.85);
  mesh(plinth, slate, ashlar([0.66, 0.048, 0.30], 0.008, 0, 0, 2), [0, 0.024, 0]);
  for (const x of [-0.18, 0.18]) {
    rod(plinth, brass, [x, 0.048, 0], [x, 0.085, 0], 0.008, 0.01, 10);
  }
  return { radius: 0.42, height: 0.34, camera: [0.1, 0.32, 0.88], target: [0, 0.15, 0] };
}

// ---------------------------------------------------------------------------
// 8 · First Temple Judean Weights Set (Shekel, Pym, Nesef, Gerah)
// ---------------------------------------------------------------------------

function buildWeightsSet(b: ArchaeologyBuild): Layout {
  const wood = b.stone(0x4b3828, 0.88);
  const brass = b.metal(0xc2a15b, 0.35, 0.86);
  const tray = b.part(partInfo('display_plinth',
    label('Wooden Scale Tray', 'מגש שקילה מעץ'), label('Enlarged ×8 · graduated series', 'בהגדלה פי 8 · סדרה מדורגת'),
    label('Display tray supporting four standard First Temple domed limestone weights.', 'מגש תצוגה לארבע משקולות גיר כיפתיות מימי בית ראשון.'), displayAid, [0, 0, 0]));
  mesh(tray, wood, ashlar([0.92, 0.045, 0.34], 0.008, 0, 0, 2), [0, 0.0225, 0]);
  mesh(tray, brass, ashlar([0.86, 0.006, 0.28], 0.002, 0, 0, 2), [0, 0.048, 0]);

  const specs: readonly [string, string, string, string, string, string, number, number, number, RGB][] = [
    ['weight_shekel', '1 Shekel (~11.33 g)', 'שקל אחד (כ־11.33 גרם)', 'ש', 'Standard Judean commercial shekel (20 gerah), reference benchmark of Temple offerings.', 'השקל התקני ביהודה (20 גרה), בסיס מידת משקל המקדש.', 0.092, 0.072, -0.31, [0.85, 0.78, 0.65]],
    ['weight_nesef', 'Nesef (~9.8 g · 5/6 Shekel)', 'נצף (כ־9.8 גרם · 5/6 שקל)', 'נצפ', 'Five-sixths of a shekel weight attested widely across First Temple Judah.', 'משקולת חמש שישיות השקל הנפוצה באתרי יהודה מימי בית ראשון.', 0.084, 0.066, -0.09, [0.82, 0.72, 0.60]],
    ['weight_pym', 'Pym (~7.6 g · 2/3 Shekel)', 'פים (כ־7.6 גרם · 2/3 שקל)', 'פימ', 'Mentioned directly in Shmuel I 13:21 as the tool-sharpening fee.', 'נזכר במפורש בשמואל א׳ י״ג, כ״א כמחיר השחזת כלי ברזל.', 0.076, 0.058, 0.12, [0.76, 0.68, 0.56]],
    ['weight_gerah', 'Gerah (~0.57 g · 1/20 Shekel)', 'גרה (כ־0.57 גרם · 1/20 שקל)', 'גר', 'Smallest Torah weight fraction (Shemos 30:13), shown larger for legibility.', 'היחידה הקטנה בתורה (שמות ל׳, י״ג), מוצגת בהגדלה לקריאות.', 0.048, 0.038, 0.32, [0.88, 0.83, 0.72]],
  ];
  specs.forEach(([id, en, he, glyph, dEn, dHe, rad, h, cx, rgb], idx) => {
    const grp = b.part(partInfo(id, label(en, he), label(en, he), label(dEn, dHe),
      label('Shemos 30:13 · Shmuel I 13:21 · Yechezkel 45:12', 'שמות ל׳, י״ג · שמואל א׳ י״ג, כ״א · יחזקאל מ״ה, י״ב'), [0, 0.12 + idx * 0.02, 0]));
    const prof = [
      [0, 0], [rad * 0.86, 0], [rad, h * 0.35], [rad * 0.90, h * 0.72], [rad * 0.58, h * 0.95], [0, h],
    ] as const;
    const domeGeo = domeProfileGeometry(prof, 32, rad * 2.1);
    const c = new Carving(256, 256);
    c.text([glyph], { glyphs: KTAV_IVRI, rtl: true, margin: 64, aspect: 1.0, pen: 0.48, tracking: 0.9, seed: idx + 5 });
    const mat = b.carved(c, { tone: limestoneTone(rgb, idx + 11), groove: [0.24, 0.18, 0.12] }, 2.0);
    mesh(grp, mat, domeGeo, [cx, 0.051, 0]);
  });
  return { radius: 0.52, height: 0.22, camera: [0.14, 0.48, 0.88], target: [0, 0.08, 0] };
}

// ---------------------------------------------------------------------------
// 9 · Armon HaNatziv Proto-Aeolic Capital
// ---------------------------------------------------------------------------

function buildPalmetteCapital(b: ArchaeologyBuild): Layout {
  const stone = b.stone(0xe6dcc6, 0.84);
  const recess = b.stone(0xc7b99e, 0.92);
  const mount = b.stone(0x313339, 0.9);
  const y0 = 0.08;

  const cap = b.part(partInfo('capital_body',
    label('Proto-Aeolic Limestone Capital', 'כותרת תימורה מאבן גיר'),
    label('1.05 × 0.52 × 0.34 m carved block', '1.05 × 0.52 × 0.34 מ׳ אבן גיר'),
    label('Monumental royal First Temple capital with carved central palmette triangle and symmetric double-volute curls (strictly botanical).', 'כותרת עמוד מלכותית מימי בית ראשון ובה תימורה משולשת ושני לוליינים סימטריים (עיטור בוטני בלבד).'),
    label('Melachim I 6:29 · Billig et al. (2020)', 'מלכים א׳ ו׳, כ״ט · ביליג ואחרים (2020)'), [0, 0.14, -0.06]));
  mesh(cap, stone, ashlar([1.04, 0.52, 0.32], 0.012, 0.008, 17, 3), [0, y0 + 0.26, 0]);

  const volutes = b.part(partInfo('volute_reliefs',
    label('Symmetric Double Volutes & Palmette', 'צמד לוליינים ותימורה מרכזית'),
    label('Deeply carved front relief', 'תבליט קדמי עמוק'),
    label('Twin spiraling stone volutes curling outward around a rising central date-palm triangle (timorah).', 'שני לולייני אבן מסתלסלים משני צדיה של תימורה משולשת מרכזית.'),
    label('Melachim I 6:29 · Armon HaNatziv', 'מלכים א׳ ו׳, כ״ט · ארמון הנציב'), [0, 0.08, 0.18]));
  // Central triangle
  const tri = new THREE.Shape([new THREE.Vector2(-0.18, -0.22), new THREE.Vector2(0.18, -0.22), new THREE.Vector2(0, 0.20)]);
  mesh(volutes, recess, new THREE.ExtrudeGeometry(tri, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2 }), [0, y0 + 0.25, 0.155]);
  // Central fan petals
  for (const dx of [-0.07, 0, 0.07]) {
    mesh(volutes, stone, ashlar([0.032, 0.18 - Math.abs(dx) * 0.5, 0.035], 0.005, 0, 0, 2), [dx, y0 + 0.21, 0.175]);
  }
  // Twin double spiral volutes
  for (const s of [-1, 1] as const) {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      const ang = t * Math.PI * 2.25;
      const rad = 0.22 * (1 - 0.62 * t);
      pts.push([s * (0.28 + Math.cos(ang) * rad * 0.92), y0 + 0.28 + Math.sin(ang) * rad * 0.92, 0.178]);
    }
    tube(volutes, stone, pts, 0.026, 28);
    // Lower drooping stem arc linking volute to base
    tube(volutes, stone, [
      [s * 0.04, y0 + 0.04, 0.176],
      [s * 0.22, y0 + 0.12, 0.178],
      [s * 0.42, y0 + 0.06, 0.176],
    ], 0.022, 16);
  }

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Low slate architectural plinth.', 'כן אדריכלי נמוך מצפחה.'), displayAid, [0, 0, 0]));
  mesh(plinth, mount, ashlar([1.22, y0, 0.48], 0.01, 0, 0, 2), [0, y0 / 2, 0]);
  return { radius: 0.72, height: 0.68, camera: [0.35, 0.56, 1.62], target: [0, 0.34, 0] };
}

// ---------------------------------------------------------------------------
// 10 · Givati Carved Ivory Rosette Inlay Plaque
// ---------------------------------------------------------------------------

function buildIvoryPlaque(b: ArchaeologyBuild): Layout {
  const ivoryMat = b.std({ map: makeIvoryTex(b), roughness: 0.52, metalness: 0.04 });
  const ivoryDark = b.stone(0xb89f76, 0.68);
  const slate = b.stone(0x2e3036, 0.9);
  const holder = b.part(partInfo('ivory_frame',
    label('Framed Ivory Inlay Plaque', 'לוחית שנהב משובצת'),
    label('True ~5 × 5 cm (shown ×8)', 'מידה מקורית כ־5 × 5 ס״מ (מוצג ×8)'),
    label('Square carved ivory furniture inlay bearing beaded lotus border matching First Temple Givati destruction finds.', 'לוחית שנהב מרובעת משובצת במסגרת חרוזי ניצנים מממצאי חורבן בית ראשון בחניון גבעתי.'),
    label('Melachim I 10:18 · Givati Excavations', 'מלכים א׳ י׳, י״ח · חפירות גבעתי'), [0, 0.14, 0]));
  const plate = at(holder, [0, 0.28, 0]);
  plate.rotation.x = -0.18;
  mesh(plate, ivoryMat, ashlar([0.42, 0.42, 0.028], 0.006, 0, 0, 2));
  // Beaded border frame
  for (const i of range(9)) {
    const p = -0.168 + i * 0.042;
    for (const s of [-0.168, 0.168]) {
      mesh(plate, ivoryDark, new THREE.SphereGeometry(0.011, 10, 8), [p, s, 0.016]);
      if (i > 0 && i < 8) mesh(plate, ivoryDark, new THREE.SphereGeometry(0.011, 10, 8), [s, p, 0.016]);
    }
  }
  const rosette = b.part(partInfo('ivory_rosette',
    label('Twelve-Petal Geometric Rosette', 'שושנה הנדסית של 12 עלי כותרת'),
    label('Purely botanical inlay motif', 'עיטור בוטני בלבד'),
    label('Deeply carved symmetric twelve-petal Judean rosette surrounding a raised central boss.', 'שושנה יהודאית סימטרית מגולפת עם שנים עשר עלי כותרת סביב מרכז בולט.'),
    label('Amos 3:15 · Givati Excavations', 'עמוס ג׳, ט״ו · חפירות גבעתי'), [0, 0.18, 0.16]));
  const rHolder = at(rosette, [0, 0.28, 0]);
  rHolder.rotation.x = -0.18;
  ring(rHolder, ivoryDark, [0, 0, 0.017], 0.132, 0.01, 'z', 8, 36);
  const pGeo = new THREE.SphereGeometry(0.028, 10, 8);
  pGeo.scale(1.9, 0.55, 0.38);
  for (const i of range(12)) {
    const a = (i / 12) * tau;
    const petal = mesh(rHolder, ivoryMat, pGeo.clone(), [Math.cos(a) * 0.072, Math.sin(a) * 0.072, 0.019]);
    petal.rotation.z = a;
  }
  pGeo.dispose();
  mesh(rHolder, ivoryDark, new THREE.SphereGeometry(0.024, 14, 12), [0, 0, 0.022]);

  const plinth = b.part(partInfo('display_plinth',
    label('Slate Display Easel', 'מעמד צפחה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Museum easel holding the plaque upright.', 'מעמד מוזיאלי התומך בלוחית.'), displayAid, [0, 0, 0]));
  mesh(plinth, slate, ashlar([0.52, 0.052, 0.26], 0.008, 0, 0, 2), [0, 0.026, 0]);
  return { radius: 0.36, height: 0.54, camera: [0.22, 0.38, 0.92], target: [0, 0.25, 0] };
}

// ---------------------------------------------------------------------------
// 11 · Mattityahu Antigonus Menorah & Shulchan Bronze Prutah
// ---------------------------------------------------------------------------

function buildAntigonusCoin(b: ArchaeologyBuild): Layout {
  const bronze = b.metal(0x7c5f3b, 0.56, 0.72);
  const bronzeHi = b.metal(0xb99259, 0.42, 0.78);
  const mount = b.stone(0x2d2f35, 0.9);
  const brass = b.metal(0xc2a15b, 0.34, 0.88);
  const COIN_R = 0.165;

  // Dual display: obverse (left) & reverse (right) angled slightly toward camera
  const obv = b.part(partInfo('coin_obverse_menorah',
    label('Obverse · Seven-Branched Menorah', 'פנים המטבע · מנורת שבעת הקנים'),
    label('Enlarged ×18 · bronze prutah (37 BCE)', 'מוגדל פי 18 · פרוטת ארד (37 לפנה״ס)'),
    label('Oldest known numismatic depiction of the Temple Menorah, struck by the last Hasmonean king. Historical witness only — NOT a halachic ruling on curved vs. diagonal branches.', 'התיאור הקדום ביותר של מנורת המקדש על מטבע מימי המלך מתתיהו אנטיגונוס. עדות היסטורית בלבד ואינה פסיקה הלכתית.'),
    label('Menachos 28b · Beis HaBechirah 3:1–10', 'מנחות כ״ח ע״ב · בית הבחירה ג׳, א׳–י׳'), [-0.12, 0.14, 0.08]));
  const oH = at(obv, [-0.21, 0.25, 0]);
  oH.rotation.set(-0.08, 0.18, 0);
  const flanGeo = new THREE.CylinderGeometry(COIN_R, COIN_R * 0.98, 0.036, 36);
  flanGeo.rotateX(Math.PI / 2);
  weather(flanGeo, 0.004, 16, 41);
  mesh(oH, bronze, flanGeo);
  ring(oH, bronzeHi, [0, 0, 0.019], COIN_R * 0.86, 0.005, 'z', 6, 36);
  // Central stem + flared base + 3 curved pairs of branches
  rod(oH, bronzeHi, [0, -0.095, 0.021], [0, 0.095, 0.021], 0.008, 0.007, 10);
  mesh(oH, bronzeHi, new THREE.ConeGeometry(0.044, 0.045, 3), [0, -0.088, 0.02]);
  for (let i = 1; i <= 3; i++) {
    const rx = 0.028 * i, ry = 0.028 * i;
    const pts: [number, number, number][] = range(15).map((k) => {
      const a = Math.PI + (k / 14) * Math.PI;
      return [Math.cos(a) * rx, 0.092 + Math.sin(a) * ry - (3 - i) * 0.006, 0.021];
    });
    tube(oH, bronzeHi, pts, 0.0055, 18);
  }

  const rev = b.part(partInfo('coin_reverse_shulchan',
    label('Reverse · Shulchan of Lechem HaPanim', 'גב המטבע · שולחן לחם הפנים'),
    label('Four-legged table & dual bread stacks', 'שולחן ארבע רגליים ושתי מערכות לחם'),
    label('Reverse side depicting the golden Shulchan with two vertical stacks representing the twelve loaves of Lechem HaPanim.', 'גב המטבע המציג את השולחן ועליו שני עמודים המייצגים את שתי מערכות לחם הפנים.'),
    label('Shemos 25:23–30 · Menachos 11:5', 'שמות כ״ה, כ״ג–ל׳ · מנחות י״א, ה׳'), [0.12, 0.14, 0.08]));
  const rH = at(rev, [0.21, 0.25, 0]);
  rH.rotation.set(-0.08, -0.18, 0);
  mesh(rH, bronze, flanGeo.clone());
  ring(rH, bronzeHi, [0, 0, 0.019], COIN_R * 0.86, 0.005, 'z', 6, 36);
  // Shulchan tabletop + 4 legs + twin bread stacks
  mesh(rH, bronzeHi, ashlar([0.14, 0.018, 0.018], 0.003, 0, 0, 2), [0, 0.012, 0.021]);
  for (const lx of [-0.056, -0.022, 0.022, 0.056]) {
    rod(rH, bronzeHi, [lx, -0.08, 0.021], [lx, 0.012, 0.021], 0.005, 0.005, 8);
  }
  for (const bx of [-0.036, 0.036]) {
    mesh(rH, bronzeHi, ashlar([0.042, 0.072, 0.014], 0.003, 0, 0, 2), [bx, 0.058, 0.021]);
  }

  const plinth = b.part(partInfo('display_plinth',
    label('Dual Brass Coin Stand', 'מעמד פליז כפול'), label('Studio mount', 'מעמד הסטודיו'),
    label('Conservation plinth showing both faces simultaneously.', 'כן שימור המציג את שני פני המטבע.'), displayAid, [0, 0, 0]));
  mesh(plinth, mount, ashlar([0.82, 0.048, 0.30], 0.009, 0, 0, 2), [0, 0.024, 0]);
  for (const x of [-0.21, 0.21]) {
    rod(plinth, brass, [x, 0.048, 0], [x, 0.095, 0], 0.008, 0.011, 10);
  }
  return { radius: 0.48, height: 0.46, camera: [0.1, 0.34, 1.04], target: [0, 0.22, 0] };
}

// ---------------------------------------------------------------------------
// 12 · Yehud & Yrslm Star-Stamped Jar Handles
// ---------------------------------------------------------------------------

function buildYehudHandles(b: ArchaeologyBuild): Layout {
  const clayTone: RGB = [0.76, 0.56, 0.42];
  const clay = b.stone(0xb38262, 0.88);
  const slate = b.stone(0x2f3137, 0.9);
  const brass = b.metal(0xc2a15b, 0.35, 0.86);

  const makeHandle = (id: string, en: string, he: string, x: number, isStar: boolean) => {
    const grp = b.part(partInfo(id, label(en, he), label('Enlarged ×2.5 · terracotta', 'מוגדל פי 2.5 · חרס'),
      label(isStar ? 'Five-pointed star stamp bearing Paleo-Hebrew ירשלם between the rays (Hasmonean administration).' : 'Circular stamp seal bearing יהד (Persian Yehud province administration). Zero portraits or owls.',
        isStar ? 'טביעת כוכב מחומש עם האותיות ירשלם בכתב עברי קדום בין הקרניים (ימי החשמונאים).' : 'טביעת חותם עגולה הנושאת את האותיות יהד (התקופה הפרסית). ללא דיוקנאות או סמלים אליליים.'),
      label('Ezra 5:8 · Lipschits & Vanderhooft', 'עזרא ה׳, ח׳ · ליפשיץ וונדרחופט'), [x * 0.35, 0.14, 0.06]));
    const h = at(grp, [x, 0.20, 0]);
    h.rotation.x = -0.22;
    mesh(h, clay, ashlar([0.16, 0.26, 0.065], 0.018, 0.008, isStar ? 9 : 4, 3));
    const c = new Carving(256, 256);
    if (isStar) {
      // Five-pointed geometric star rays
      for (const i of range(5)) {
        const a0 = -Math.PI / 2 + (i / 5) * tau;
        const a1 = -Math.PI / 2 + (((i + 2) % 5) / 5) * tau;
        c.stroke(128 + Math.cos(a0) * 96, 128 + Math.sin(a0) * 96, 128 + Math.cos(a1) * 96, 128 + Math.sin(a1) * 96, 5.0);
      }
      c.text(['ירשלם'], { glyphs: KTAV_IVRI, rtl: true, margin: 56, aspect: 0.9, pen: 0.42, tracking: 0.8, seed: 33 });
    } else {
      c.text(['יהד'], { glyphs: KTAV_IVRI, rtl: true, margin: 52, aspect: 1.0, pen: 0.5, tracking: 1.2, seed: 19 });
    }
    const mat = b.carved(c, { tone: limestoneTone(clayTone, isStar ? 33 : 19), groove: [0.34, 0.22, 0.14], feather: true }, 2.0);
    mesh(h, mat, new THREE.CircleGeometry(0.068, 28), [0, 0.02, 0.036]);
  };
  makeHandle('handle_yehud', 'Yehud (“יהד”) Stamp Handle', 'ידית קנקן חתומה ״יהד״', -0.18, false);
  makeHandle('handle_yrslm', 'Jerusalem Star (“ירשלם”) Handle', 'ידית כוכב ״ירשלם״', 0.18, true);

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Conservation plinth holding both handles upright.', 'כן שימור התומך בשתי הידיות.'), displayAid, [0, 0, 0]));
  mesh(plinth, slate, ashlar([0.66, 0.048, 0.30], 0.008, 0, 0, 2), [0, 0.024, 0]);
  for (const x of [-0.18, 0.18]) rod(plinth, brass, [x, 0.048, 0], [x, 0.08, 0], 0.008, 0.01, 10);
  return { radius: 0.42, height: 0.38, camera: [0.12, 0.32, 0.88], target: [0, 0.18, 0] };
}

// ---------------------------------------------------------------------------
// 13 · Daka LeYah Purity Seal Token
// ---------------------------------------------------------------------------

function buildDakaLeyahSeal(b: ArchaeologyBuild): Layout {
  const clayTone: RGB = [0.70, 0.50, 0.36];
  const clay = b.stone(0xa97654, 0.88);
  const slate = b.stone(0x2e3036, 0.9);
  const seal = b.part(partInfo('purity_token',
    label('Stamped Purity Token · “דכא ליה”', 'אסימון חרס חתום · ״דכא ליה״'),
    label('Enlarged ×6 · shortened form only', 'מוגדל פי 6 · קיצור בלבד'),
    label('Circular stamped clay disc inscribed “דכא ליה” (pure unto Hashem) in square script, never bearing the full Divine Name.', 'דסקית חרס מוטבעת בכתובת ״דכא ליה״ (טהור לה׳) בכתב מרובע, ללא השם המפורש.'),
    label('Shekalim 5:3–5 · Reich & Shukron', 'שקלים ה׳, ג׳–ה׳ · רייך ושוקרון'), [0, 0.14, 0.08]));
  const h = at(seal, [0, 0.22, 0]);
  h.rotation.x = -0.25;
  const g = new THREE.CylinderGeometry(0.155, 0.165, 0.048, 36);
  g.rotateX(Math.PI / 2);
  mesh(h, clay, g);
  ring(h, clay, [0, 0, 0.024], 0.146, 0.014, 'z', 8, 36);
  const c = new Carving(256, 256);
  c.text(['דכא', 'ליה'], { glyphs: SQUARE_HEBREW, rtl: true, margin: 48, aspect: 1.0, pen: 0.45, tracking: 1.2, leading: 2.2, seed: 55 });
  const mat = b.carved(c, { tone: limestoneTone(clayTone, 55), groove: [0.30, 0.18, 0.10], feather: true }, 2.2);
  mesh(h, mat, new THREE.CircleGeometry(0.125, 32), [0, 0, 0.0265]);

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Dark slate museum mount.', 'כן מוזיאלי מצפחה כהה.'), displayAid, [0, 0, 0]));
  mesh(plinth, slate, ashlar([0.46, 0.048, 0.30], 0.008, 0, 0, 2), [0, 0.024, 0]);
  return { radius: 0.34, height: 0.42, camera: [0.18, 0.34, 0.78], target: [0, 0.19, 0] };
}

// ---------------------------------------------------------------------------
// 14 · Qorban Chalk Vessel Fragment (NO bird outlines)
// ---------------------------------------------------------------------------

function buildQorbanVessel(b: ArchaeologyBuild): Layout {
  const chalkTone: RGB = [0.91, 0.89, 0.83];
  const chalk = b.stone(0xe6e1d4, 0.86);
  const slate = b.stone(0x303238, 0.9);
  const sherd = b.part(partInfo('qorban_sherd',
    label('Inscribed Rim Fragment · “קרבן”', 'שבר שפת כלי · ״קרבן״'),
    label('Hand-pared chalk · epigraphic only', 'קירטון חרוט · טקסט בלבד'),
    label('White chalk stone vessel rim inscribed “קרבן” (offering) in square Hebrew script. Schematic bird sketches from the original sherd are intentionally omitted visually.', 'שבר שפת כלי מאבן קירטון לבנה בכתובת ״קרבן״ בכתב מרובע. שרטוטי הציפורים מן השבר המקורי הושמטו במתכוון.'),
    label('Keilim 10:1 · Mazar (1969)', 'כלים י׳, א׳ · מזר (1969)'), [-0.08, 0.14, 0.06]));
  const h = at(sherd, [-0.14, 0.19, 0]);
  h.rotation.set(-0.18, 0.12, 0);
  const sg = ashlar([0.28, 0.20, 0.036], 0.008, 0.014, 29, 3);
  mesh(h, chalk, sg);
  const c = new Carving(256, 160);
  c.text(['קרבן'], { glyphs: SQUARE_HEBREW, rtl: true, margin: 36, aspect: 1.0, pen: 0.42, tracking: 1.2, seed: 29 });
  const mat = b.carved(c, { tone: limestoneTone(chalkTone, 29), groove: [0.35, 0.30, 0.22], feather: true }, 2.0);
  mesh(h, mat, face(0.22, 0.14), [0, 0, 0.020]);

  const cup = b.part(partInfo('companion_spal',
    label('Companion Chalk Cup (Spal)', 'ספל אבן קירטון צד'),
    label('Hand-pared ritual washing cup', 'ספל טהרה מסותת ביד'),
    label('Small flat-bottomed white chalk cup representing the Second Temple Jerusalem purity stone industry.', 'ספל אבן קירטון לבן שטוח־בסיס המייצג את תעשיית כלי הטהרה בירושלים.'),
    label('Keilim 10:1 · Parah 3:3', 'כלים י׳, א׳ · פרה ג׳, ג׳'), [0.16, 0.12, 0]));
  const cProf = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.062, 0), new THREE.Vector2(0.072, 0.125),
    new THREE.Vector2(0.062, 0.128), new THREE.Vector2(0.055, 0.016), new THREE.Vector2(0, 0.016),
  ];
  mesh(cup, chalk, new THREE.LatheGeometry(cProf, 24), [0.19, 0.05, 0.02]);

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Dark slate conservation plinth.', 'כן שימור מצפחה כהה.'), displayAid, [0, 0, 0]));
  mesh(plinth, slate, ashlar([0.64, 0.048, 0.34], 0.008, 0, 0, 2), [0, 0.024, 0]);
  return { radius: 0.42, height: 0.36, camera: [0.16, 0.34, 0.86], target: [0, 0.15, 0] };
}

// ---------------------------------------------------------------------------
// 15 · Kelei Even Workshop Ensemble (Qalal, Spal, Ras Tamim Lathe Core)
// ---------------------------------------------------------------------------

function buildKeleiEven(b: ArchaeologyBuild): Layout {
  const chalk = b.stone(0xe9e4d7, 0.82);
  const chalkCut = b.stone(0xd4ccb9, 0.9);
  const slate = b.stone(0x303238, 0.9);

  const qalal = b.part(partInfo('qalal_krater',
    label('Lathe-Turned Qalal Krater', 'קלל חרוט באבן קירטון'),
    label('Approx. 68 cm tall · pedestal jar', 'גובה כ־68 ס״מ · כלי קלל'),
    label('Monumental Second Temple limestone storage krater turned on a heavy horizontal lathe to hold pure water (cf. Parah 3:3). Toggle X-Ray to inspect the hollowed wall.', 'כלי קלל גדול חרוט מאבן קירטון לאחזקת מים טהורים (פרה ג׳, ג׳). במצב שקיפות נראה עובי הדופן.'),
    label('Parah 3:3 · Keilim 10:1', 'פרה ג׳, ג׳ · כלים י׳, א׳'), [-0.14, 0.16, 0], true));
  const qProf = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.115, 0), new THREE.Vector2(0.088, 0.045),
    new THREE.Vector2(0.068, 0.14), new THREE.Vector2(0.095, 0.21), new THREE.Vector2(0.195, 0.40),
    new THREE.Vector2(0.205, 0.56), new THREE.Vector2(0.228, 0.61), new THREE.Vector2(0.202, 0.625),
    new THREE.Vector2(0.18, 0.57), new THREE.Vector2(0.16, 0.38), new THREE.Vector2(0, 0.24),
  ];
  mesh(qalal, chalk, new THREE.LatheGeometry(qProf, 40), [-0.14, 0.05, 0]);
  ring(qalal, chalkCut, [-0.14, 0.44, 0], 0.202, 0.008, 'y', 8, 36);

  const spal = b.part(partInfo('spal_mug',
    label('Hand-Pared Measuring Cup (Spal)', 'ספל מדידה מסותת ביד'),
    label('Twin pierced lug handles', 'צמד ידיות נקובות'),
    label('Characteristic Second Temple Jerusalem hand-chiseled drinking/washing mug impervious to ritual impurity.', 'ספל טהרה ירושלמי אופייני שסותת ביד מאבן קירטון שאינה מקבלת טומאה.'),
    label('Keilim 10:1', 'כלים י׳, א׳'), [0.16, 0.12, 0.04]));
  const sProf = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.068, 0), new THREE.Vector2(0.082, 0.155),
    new THREE.Vector2(0.072, 0.158), new THREE.Vector2(0.062, 0.02), new THREE.Vector2(0, 0.02),
  ];
  mesh(spal, chalk, new THREE.LatheGeometry(sProf, 24), [0.19, 0.05, 0.05]);
  for (const s of [-1, 1] as const) {
    mesh(spal, chalkCut, ashlar([0.028, 0.075, 0.024], 0.004, 0, 0, 2), [0.19 + s * 0.084, 0.145, 0.05]);
  }

  const core = b.part(partInfo('lathe_core_slug',
    label('Ras Tamim Lathe Core Waste Slug', 'ליבת חריטה מראס תמים (2026)'),
    label('Workshop byproduct · conical plug', 'שאריות בית מלאכה · חרוט קירטון'),
    label('Tapered chalk waste plug popped out when hollowing bowls on a Mount Scopus workshop lathe (IAA 2026 survey).', 'ליבת אבן קירטון חרוטית שנותרה מחריטת כלים בבית המלאכה בהר הצופים (סקר רשות העתיקות, 2026).'),
    label('IAA Mount Scopus Ras Tamim (2026)', 'רשות העתיקות, ראס תמים (2026)'), [0.22, 0.08, -0.06]));
  mesh(core, chalkCut, new THREE.CylinderGeometry(0.042, 0.066, 0.12, 24), [0.24, 0.11, -0.11]);

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Conservation plinth.', 'כן שימור.'), displayAid, [0, 0, 0]));
  mesh(plinth, slate, ashlar([0.84, 0.05, 0.48], 0.01, 0, 0, 2), [0, 0.025, 0]);
  return { radius: 0.56, height: 0.72, camera: [0.36, 0.62, 1.38], target: [0.02, 0.30, 0] };
}

// ---------------------------------------------------------------------------
// 16 · Great Revolt Silver Shekels (Year 1 & Year 3)
// ---------------------------------------------------------------------------

function buildRevoltShekels(b: ArchaeologyBuild): Layout {
  const silver = b.metal(0xc8cbd0, 0.30, 0.90);
  const silverDark = b.metal(0x8a8f96, 0.48, 0.82);
  const silverTone: RGB = [0.78, 0.79, 0.82];
  const slate = b.stone(0x2d2f35, 0.9);
  const brass = b.metal(0xc2a15b, 0.34, 0.86);
  const R = 0.16;

  // Obverse: Omer chalice + שקל ישראל
  const obv = b.part(partInfo('shekel_obverse',
    label('Obverse · Omer Chalice & “שקל ישראל”', 'פנים השקל · גביע ו״שקל ישראל״'),
    label('Enlarged ×10 · silver (66–70 CE)', 'מוגדל פי 10 · כסף (66–70 לספירה)'),
    label('Pure silver shekel replacing foreign Tyrian coinage. Features a pearled ritual chalice and Paleo-Hebrew legend “שקל ישראל” (Shekel of Yisrael).', 'שקל כסף טהור שהחליף את המטבע הצורי. מופיע בו גביע פנינים וכתובת ״שקל ישראל״ בכתב עברי קדום.'),
    label('Shekalim 1:1 · Bechoros 50a', 'שקלים א׳, א׳ · בכורות נ׳ ע״א'), [-0.12, 0.14, 0.08]));
  const oH = at(obv, [-0.21, 0.25, 0]);
  oH.rotation.set(-0.08, 0.16, 0);
  const fGeo = new THREE.CylinderGeometry(R, R, 0.032, 40);
  fGeo.rotateX(Math.PI / 2);
  mesh(oH, silver, fGeo);
  ring(oH, silverDark, [0, 0, 0.017], R * 0.88, 0.005, 'z', 6, 40);
  // Chalice silhouette
  const chProf = [new THREE.Vector2(0, -0.068), new THREE.Vector2(0.036, -0.068), new THREE.Vector2(0.012, -0.042), new THREE.Vector2(0.012, -0.018), new THREE.Vector2(0.048, 0.015), new THREE.Vector2(0.056, 0.048)];
  const chalice = new THREE.LatheGeometry(chProf, 24);
  chalice.scale(1, 1, 0.25);
  mesh(oH, silverDark, chalice, [0, 0, 0.018]);
  const c1 = new Carving(256, 96);
  c1.text(['שקל ישראל'], { glyphs: KTAV_IVRI, rtl: true, margin: 18, aspect: 1.0, pen: 0.42, tracking: 0.9, seed: 61 });
  mesh(oH, b.carved(c1, { tone: limestoneTone(silverTone, 61), groove: [0.35, 0.36, 0.38], metalness: 0.86, roughness: 0.36, feather: true }, 1.6), face(0.21, 0.075), [0, 0.082, 0.0185]);

  // Reverse: three budding pomegranates + ירושלים הקדושה
  const rev = b.part(partInfo('shekel_reverse',
    label('Reverse · Three Pomegranates & “ירושלים הקדושה”', 'גב השקל · שלושה רימונים ו״ירושלים הקדושה״'),
    label('Paleo-Hebrew holy-city legend', 'כתובת עברי קדום ירושלים הקדושה'),
    label('Reverse side bearing a stem with three budding pomegranates symbolizing the Sanctuary and Paleo-Hebrew “ירושלים הקדושה” (Jerusalem the Holy).', 'גב המטבע הנושא ענף ושלושה רימונים וכתובת ״ירושלים הקדושה״ בכתב עברי קדום.'),
    label('Shekalim 1:1 · Great Revolt Mint', 'שקלים א׳, א׳ · מטבעות המרד'), [0.12, 0.14, 0.08]));
  const rH = at(rev, [0.21, 0.25, 0]);
  rH.rotation.set(-0.08, -0.16, 0);
  mesh(rH, silver, fGeo.clone());
  ring(rH, silverDark, [0, 0, 0.017], R * 0.88, 0.005, 'z', 6, 40);
  rod(rH, silverDark, [0, -0.072, 0.018], [0, 0.048, 0.018], 0.005, 0.004, 8);
  for (const [bx, by] of [[-0.036, 0.018], [0, 0.048], [0.036, 0.018]] as const) {
    rod(rH, silverDark, [0, -0.02, 0.018], [bx, by, 0.018], 0.004, 0.003, 8);
    mesh(rH, silverDark, new THREE.SphereGeometry(0.018, 12, 10), [bx, by, 0.018]);
  }
  const c2 = new Carving(256, 96);
  c2.text(['ירושלים הקדושה'], { glyphs: KTAV_IVRI, rtl: true, margin: 16, aspect: 1.0, pen: 0.40, tracking: 0.6, seed: 67 });
  mesh(rH, b.carved(c2, { tone: limestoneTone(silverTone, 67), groove: [0.35, 0.36, 0.38], metalness: 0.86, roughness: 0.36, feather: true }, 1.6), face(0.195, 0.062), [0, -0.092, 0.0185]);

  const plinth = b.part(partInfo('display_plinth',
    label('Dual Coin Stand', 'מעמד כפול למטבעות'), label('Studio mount', 'מעמד הסטודיו'),
    label('Conservation plinth.', 'כן שימור.'), displayAid, [0, 0, 0]));
  mesh(plinth, slate, ashlar([0.82, 0.048, 0.30], 0.009, 0, 0, 2), [0, 0.024, 0]);
  for (const x of [-0.21, 0.21]) rod(plinth, brass, [x, 0.048, 0], [x, 0.095, 0], 0.008, 0.011, 10);
  return { radius: 0.48, height: 0.46, camera: [0.1, 0.34, 1.04], target: [0, 0.22, 0] };
}

// ---------------------------------------------------------------------------
// 17 · Ophel Herodian Concave Limestone Sundial
// ---------------------------------------------------------------------------

function buildSundial(b: ArchaeologyBuild): Layout {
  const stone = b.stone(0xe2d6be, 0.86);
  const bronze = b.metal(0x9a7542, 0.42, 0.86);
  const slate = b.stone(0x313338, 0.9);
  const dialBlock = b.part(partInfo('sundial_block',
    label('Concave Limestone Dial Block', 'גוש אבן גיר קעור'),
    label('Approx. 30 × 28 × 26 cm', 'כ־30 × 28 × 26 ס״מ'),
    label('Dressed Herodian limestone carved with a tilted hemispherical cavity bearing twelve radial hour lines and three seasonal latitude arcs.', 'גוש אבן גיר הרודיאני עם חלל חצי־כדורי משופע החרוט בשנים עשר קווי שעות ושלוש קשתות עונתיות.'),
    label('Tamid 3:2 · Mazar (Ophel)', 'תמיד ג׳, ב׳ · מזר (העופל)'), [0, 0.14, 0]));
  mesh(dialBlock, stone, ashlar([0.36, 0.16, 0.30], 0.012, 0.006, 73, 3), [0, 0.13, 0]);
  // Tilted rear cradle + incised face disc
  const faceGroup = at(dialBlock, [0, 0.225, 0.02]);
  faceGroup.rotation.x = -0.58;
  mesh(faceGroup, stone, new RoundedBoxGeometry(0.34, 0.24, 0.10, 3, 0.014), [0, 0, -0.05]);
  // Incised 12-hour radial lines & 3 seasonal arcs on DataTexture
  const c = new Carving(256, 256);
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * Math.PI;
    c.stroke(128 + Math.cos(a) * 28, 170 + Math.sin(a) * 28, 128 + Math.cos(a) * 112, 170 + Math.sin(a) * 112, 2.2);
  }
  for (const r of [52, 78, 104]) {
    for (let s = 0; s < 24; s++) {
      const a0 = Math.PI + (s / 24) * Math.PI;
      const a1 = Math.PI + ((s + 1) / 24) * Math.PI;
      c.stroke(128 + Math.cos(a0) * r, 170 + Math.sin(a0) * r, 128 + Math.cos(a1) * r, 170 + Math.sin(a1) * r, 1.8);
    }
  }
  const dialMat = b.carved(c, { tone: limestoneTone([0.88, 0.82, 0.69], 73), groove: [0.32, 0.24, 0.16] }, 2.2);
  mesh(faceGroup, dialMat, face(0.28, 0.22), [0, 0, 0.002]);

  const gnomon = b.part(partInfo('bronze_gnomon',
    label('Bronze Shadow Gnomon', 'מחוג ארד להטלת צל'),
    label('Restored pointer rod', 'מוט מחוג משוחזר'),
    label('Small cast-bronze rod seated in the central socket casting the solar hour shadow across the carved grid.', 'מוט ארד קטן הנתון בשקע המרכזי ומטיל את צל השמש על רשת השעות.'),
    label('Melachim II 20:11 · Archaeological Context', 'מלכים ב׳ כ׳, י״א · הקשר ארכאולוגי'), [0, 0.24, 0.14]));
  rod(gnomon, bronze, [0, 0.24, 0.03], [0, 0.34, 0.13], 0.008, 0.003, 12);

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Dark slate pedestal.', 'כן צפחה כהה.'), displayAid, [0, 0, 0]));
  mesh(plinth, slate, ashlar([0.48, 0.05, 0.42], 0.009, 0, 0, 2), [0, 0.025, 0]);
  return { radius: 0.36, height: 0.44, camera: [0.28, 0.42, 0.78], target: [0, 0.18, 0] };
}

// ---------------------------------------------------------------------------
// 18 · Nikanor of Alexandria Limestone Ossuary (1:1)
// ---------------------------------------------------------------------------

function buildNikanorOssuary(b: ArchaeologyBuild): Layout {
  const stoneTone: RGB = [0.87, 0.81, 0.69];
  const stone = b.stone(0xdfd2b8, 0.86);
  const trim = b.stone(0xc7b89c, 0.9);
  const slate = b.stone(0x2f3136, 0.9);
  const y0 = 0.06;

  const chest = b.part(partInfo('ossuary_chest',
    label('Chip-Carved Limestone Chest', 'תיבת הגלוסקמה המגולפת'),
    label('72 × 30 × 38 cm · twin rosettes', '72 × 30 × 38 ס״מ · שתי שושנות'),
    label('Carved Jerusalem limestone ossuary with four corner feet and twin symmetric six-petal compass rosettes inside crisp geometric frames.', 'גלוסקמת אבן גיר ירושלמית על ארבע רגליים מעוטרת בשתי שושנות בנות שישה עלים בתוך מסגרות הנדסיות.'),
    label('Yoma 38a · Middos 2:3', 'יומא ל״ח ע״א · מדות ב׳, ג׳'), [0, 0.08, -0.10]));
  // 4 corner feet + hollow body + twin rosettes on front
  for (const fx of [-0.31, 0.31]) for (const fz of [-0.11, 0.11]) {
    mesh(chest, stone, ashlar([0.07, 0.03, 0.06], 0.004, 0, 0, 2), [fx, y0 + 0.015, fz]);
  }
  mesh(chest, stone, ashlar([0.72, 0.30, 0.30], 0.008, 0.004, 83, 3), [0, y0 + 0.18, 0]);
  // Twin 6-petal rosettes carved procedurally
  const cFront = new Carving(512, 224);
  const drawRosette = (cx: number, cy: number) => {
    for (let s = 0; s < 32; s++) {
      const a0 = (s / 32) * tau, a1 = ((s + 1) / 32) * tau;
      cFront.stroke(cx + Math.cos(a0) * 76, cy + Math.sin(a0) * 76, cx + Math.cos(a1) * 76, cy + Math.sin(a1) * 76, 3.0);
    }
    for (const p of range(6)) {
      const a = (p / 6) * tau;
      cFront.stroke(cx, cy, cx + Math.cos(a) * 68, cy + Math.sin(a) * 68, 4.5);
      cFront.stroke(cx + Math.cos(a - 0.35) * 44, cy + Math.sin(a - 0.35) * 44, cx + Math.cos(a) * 68, cy + Math.sin(a) * 68, 3.2);
      cFront.stroke(cx + Math.cos(a + 0.35) * 44, cy + Math.sin(a + 0.35) * 44, cx + Math.cos(a) * 68, cy + Math.sin(a) * 68, 3.2);
    }
  };
  drawRosette(140, 112);
  drawRosette(372, 112);
  cFront.stroke(24, 24, 488, 24, 3); cFront.stroke(24, 200, 488, 200, 3);
  cFront.stroke(24, 24, 24, 200, 3); cFront.stroke(488, 24, 488, 200, 3);
  cFront.stroke(256, 24, 256, 200, 2.5);
  mesh(chest, b.carved(cFront, { tone: limestoneTone(stoneTone, 83), groove: [0.34, 0.28, 0.20] }, 2.2), face(0.68, 0.26), [0, y0 + 0.18, 0.152]);

  const lid = b.part(partInfo('vaulted_lid',
    label('Vaulted Sliding Limestone Lid', 'מכסה אבן קמור'),
    label('Barrel-arched profile', 'חתך קמרון גלילי'),
    label('Low vaulted limestone lid sliding onto the recessed upper ledges of the ossuary.', 'מכסה אבן קמור הנחלק על מגרעות הדופן העליונה של הגלוסקמה.'),
    label('Mount Scopus (1902)', 'הר הצופים (1902)'), [0, 0.24, 0]));
  const lidShape = new THREE.Shape();
  lidShape.moveTo(-0.155, 0);
  lidShape.lineTo(0.155, 0);
  lidShape.absarc(0, -0.09, 0.18, 0.52, Math.PI - 0.52, false);
  const lidGeo = new THREE.ExtrudeGeometry(lidShape, { depth: 0.72, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2 });
  lidGeo.rotateY(Math.PI / 2);
  mesh(lid, trim, lidGeo, [-0.36, y0 + 0.33, 0]);

  const insc = b.part(partInfo('bilingual_inscription',
    label('Bilingual End Inscription · Nikanor', 'כתובת דו־לשונית בדופן · נקנור'),
    label('Greek & Hebrew naming Nikanor of Alexandria', 'יוונית ועברית על שם נקנור מאלכסנדריה'),
    label('Right-end panel incised in Greek (ΝΙΚΑΝΟΡ) and Hebrew (נקנור אלכסא) identifying the family of Nikanor who donated the doors of the Temple gate.', 'הדופן הימנית חקוקה ביוונית ובעברית (״נקנור אלכסא״) ומעידה על תורם דלתות ניקנור שבמקדש.'),
    label('Yoma 38a · Middos 2:3', 'יומא ל״ח ע״א · מדות ב׳, ג׳'), [0.22, 0.12, 0]));
  const cGr = new Carving(256, 128);
  cGr.text(['ΝΙΚΑΝΟΡ'], { glyphs: GREEK, rtl: false, margin: 24, aspect: 1.15, pen: 0.36, tracking: 0.9, seed: 89 });
  const cHe = new Carving(256, 128);
  cHe.text(['נקנור אלכסא'], { glyphs: SQUARE_HEBREW, rtl: true, margin: 18, aspect: 1.0, pen: 0.42, tracking: 0.8, seed: 91 });
  const gMesh = mesh(insc, b.carved(cGr, { tone: limestoneTone(stoneTone, 89), groove: [0.38, 0.18, 0.14] }, 2.0), face(0.24, 0.10), [0.362, y0 + 0.22, 0]);
  gMesh.rotation.y = Math.PI / 2;
  const hMesh = mesh(insc, b.carved(cHe, { tone: limestoneTone(stoneTone, 91), groove: [0.38, 0.18, 0.14] }, 2.0), face(0.24, 0.10), [0.362, y0 + 0.11, 0]);
  hMesh.rotation.y = Math.PI / 2;

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Slate museum plinth.', 'כן מוזיאלי מצפחה.'), displayAid, [0, 0, 0]));
  mesh(plinth, slate, ashlar([0.92, y0, 0.48], 0.01, 0, 0, 2), [0, y0 / 2, 0]);
  return { radius: 0.56, height: 0.52, camera: [0.68, 0.46, 1.12], target: [0.05, 0.22, 0] };
}
