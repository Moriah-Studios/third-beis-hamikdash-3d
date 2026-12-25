/**
 * Keilim Studio · Extended Archaeology Pack (22 additional finds: 8 → 30 total).
 *
 * Strictly framed as Archaeological Context beside primary Torah and Chazal sources.
 * Uses pure THREE.DataTexture procedural baking (zero DOM canvas dependency) so
 * Node SSR and `scripts/export-engine-pack.mjs` run identically.
 * Zero PointLights, FrontSide only, TB_NO_POINT_LIGHTS on every MeshStandardMaterial,
 * zero negative-Y explodeOffsets, zero Tetragrammaton, zero pagan/human/animal seal devices,
 * and 100% pure Hebrew in every `he` string.
 */
import * as THREE from 'three';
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
  'givon_jar_handle',
  'simon_builder_ossuary',
  'first_temple_officials_bullae',
  'theodotus_inscription',
] as const;

export type MoreArchaeologyKliId = (typeof MORE_ARCHAEOLOGY_KEILIM_IDS)[number];

export type MoreArchaeologyKliMeta = Omit<InspectableKliMeta, 'id'> & { readonly id: MoreArchaeologyKliId };

const lbl = (en: string, he: string) => ({ en, he });
const archSub = (en: string, he: string) => lbl(`Archaeological Context · ${en}`, `הקשר ארכאולוגי · ${he}`);

export const MORE_ARCHAEOLOGY_KEILIM_META: Record<MoreArchaeologyKliId, MoreArchaeologyKliMeta> = {
  mishkan_yarns_specimen_tray: {
    id: 'mishkan_yarns_specimen_tray',
    sourceId: 'cave_of_skulls_tolaas_shani',
    title: lbl('Sacred Dyes Specimen Tray · Techeiles, Argaman, Tola’as Shani & Shesh', 'מגש דגימות הצבעים · תכלת, ארגמן, תולעת שני ושש'),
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
    subtitle: archSub('triple-recessed doorway & seven triple triglyphs (no figures)', 'פתח שקוע משולש ושבעה טריגליפים משולשים ללא דמויות'),
    measure: lbl('35 × 21 × 26 cm (height × width × depth) · shown at true size', '35 × 21 × 26 ס״מ (גובה × רוחב × עומק) · מוצג בגודלו המקורי'),
    summary: lbl(
      'A carved Judean limestone architectural shrine model featuring a triple-recessed doorway frame (reminiscent of Shlomo’s door framing in Melachim I 6:31) and seven triglyphs above it, each a group of three carved beam-ends. Zero figurative motifs are carved on this box; the separate clay lion/bird model found elsewhere at the site is excluded.',
      'דגם ארון אבן גיר יהודאי עם מסגרת פתח שקועה משולשת (מזכיר את מסגרות הפתחים במקדש שלמה במלכים א׳ ו׳, ל״א) ומעליה שבעה טריגליפים, כל אחד מהם קבוצה של שלושה קצות קורות מגולפים. הארון נקי מדמויות בעלי חיים או אדם.',
    ),
    citation: lbl('Melachim I 6:31 · Garfinkel & Ganor (2012)', 'מלכים א׳ ו׳, ל״א · גרפינקל וגנור (2012)'),
  },
  shiloh_ceramic_pomegranate: {
    id: 'shiloh_ceramic_pomegranate',
    sourceId: 'shiloh_ceramic_pomegranate',
    title: lbl('Tel Shiloh Ceramic Pomegranate Pendant', 'תליון רימון מחרס מתל שילה'),
    shortTitle: lbl('Shiloh Pomegranate', 'רימון שילה'),
    subtitle: archSub('solid hand-shaped clay pendant, hung with its calyx down', 'תליון חרס מלא מעוצב ביד, תלוי כשהגביע כלפי מטה'),
    measure: lbl('True size 43 × 29 mm · calyx 17 mm · hole 3 mm · shown ×7', 'גודל מקורי 43 × 29 מ״מ · גביע 17 מ״מ · נקב 3 מ״מ · מוצג בהגדלה פי 7'),
    summary: lbl(
      'A small pendant in the shape of a pomegranate, found at Tel Shiloh in 2018 and published by Lopez, Stripling and Ben-Shlomo (2019). It is solid clay, shaped by hand and not on a wheel. A 3 mm hole was drilled through the flattened top after firing, so it hung with the calyx pointing down. Two of the four petals are complete, one is broken and one is missing. It echoes the woven rimonim on the hem of the Me’il (Shemos 28:33), but it is not one of them. The disputed Ivory Pomegranate, which has no known findspot, is a different object and is excluded.',
      'תליון קטן בצורת רימון שנמצא בתל שילה בשנת 2018 ופורסם בידי לופז, סטריפלינג ובן־שלמה (2019). הוא עשוי חרס מלא ועוצב ביד, ולא על אובניים. נקב של 3 מ״מ נקדח בראשו השטוח לאחר הצריפה, ולכן נתלה כשהגביע כלפי מטה. שניים מארבעת עלי הגביע שלמים, אחד שבור ואחד חסר. הוא מזכיר את הרימונים הארוגים שבשולי המעיל (שמות כ״ח, ל״ג), אך אינו אחד מהם. רימון השנהב השנוי במחלוקת, שמקום מציאתו אינו ידוע, הוא חפץ אחר ואינו מוצג.',
    ),
    citation: lbl('Shemos 28:33–34 · Lopez, Stripling & Ben-Shlomo (2019)', 'שמות כ״ח, ל״ג–ל״ד · לופז, סטריפלינג ובן־שלמה (2019)'),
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
    measure: lbl('38 × 23.5 cm · shown at true size · one of three published horns', '38 × 23.5 ס״מ · מוצגת בגודלה המקורי · אחת משלוש קרניים שפורסמו'),
    summary: lbl(
      'A shaped white limestone horn from Tel Shiloh, one of three reported in 2019 in first, not yet final, publication. It illustrates the corner-horn form described in Torah altar laws (Shemos 27:2). The 38 cm is taken here as the height; the depth and the exact outline are illustrative. Shown strictly as comparative Iron Age context beside the Mishkan bronze-and-earth altar governed by Halachah.',
      'קרן אבן גיר מסותתת מתל שילה, אחת משלוש שדווחו בשנת 2019 בפרסום ראשוני שאינו סופי. היא ממחישה את צורת קרנות המזבח הפינתיות הנזכרות בתורה (שמות כ״ז, ב׳). 38 הס״מ נחשבים כאן לגובה; העומק וקו המתאר המדויק להמחשה. מוצגת כהקשר ארכאולוגי השוואתי בלבד לצד מזבח הנחושת ההלכתי של המשכן.',
    ),
    citation: lbl('Shemos 27:2 · Zevachim 62a · Tel Shiloh', 'שמות כ״ז, ב׳ · זבחים ס״ב ע״א · תל שילה'),
  },
  tmsp_immer_yedayah_bullae: {
    id: 'tmsp_immer_yedayah_bullae',
    sourceId: 'tmsp_immer_priestly_bulla',
    title: lbl('Priestly Course Bullae · Immer & Yedayah (TMSP)', 'בולות משמרות כהונה · אמר וידעיה'),
    shortTitle: lbl('Priestly Bullae', 'בולות הכהונה'),
    subtitle: archSub('two broken clay sealings in Ktav Ivri', 'שתי טביעות חותם שבורות מטין בכתב עברי קדום'),
    measure: lbl('Yedayah: true size 13 × 11 mm, shown ×18 · Immer: size illustrative', 'ידעיה: גודל מקורי 13 × 11 מ״מ, בהגדלה פי 18 · אמר: הגודל להמחשה'),
    summary: lbl(
      'Two First Temple clay sealings from wet-sifted Temple Mount earth. The first reads “⁧[...]ליהו / [בן] אמר⁩”: the end of a name, then “[son of] Immer”. Its reverse keeps the print of coarse woven cloth, as of a sack or bag. The second, announced in 2025, reads “⁧ליד[ע]יה / [בן] עשיהו⁩”: “belonging to Yedayah, [son of] Asayahu”. Letters in brackets are lost and are shown as broken clay. Immer and Yedayah are both priestly watches in Divrei HaYamim I 24, but neither sealing names the office of its owner. No winged or figurative seals are shown.',
      'שתי טביעות חותם בטין מימי הבית הראשון, מן העפר שסונן מהר הבית. הראשונה: ״[...]ליהו / [בן] אמר״ — סופו של שם ואחריו ״[בן] אמר״. בגבה נשמרה טביעת אריג גס, כשל שק או צרור. השנייה, שפורסמה בשנת 2025: ״ליד[ע]יה / [בן] עשיהו״. האותיות שבסוגריים אבדו ומוצגות כטין שבור. אמר וידעיה הם שניים ממשמרות הכהונה בדברי הימים א׳ כ״ד, אך אף אחת מן הטביעות אינה מציינת את תפקיד בעליה. לא מוצגים חותמות מכונפים או בעלי דמויות.',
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
    measure: lbl('Approx. 53 × 49 × 35 cm · soft limestone · shown at true size', 'כ־53 × 49 × 35 ס״מ · אבן גיר רכה · מוצגת בגודלה המקורי'),
    summary: lbl(
      'One of three limestone capitals found at Armon HaNatziv in 2020, each about 53 × 49 × 35 cm and carved on both faces. Two symmetrical curling scrolls frame a central triangle. The capital from the City of David is a different and much larger stone (131 × 60 × 43.5 cm). Strictly botanical/geometric royal Judean architecture echoing the carved date-palm (timorah) reliefs described in King Shlomo’s Sanctuary (Melachim I 6:29).',
      'אחת משלוש כותרות אבן גיר שנמצאו בארמון הנציב בשנת 2020, כל אחת כ־53 × 49 × 35 ס״מ ומגולפת בשני צדיה. שני לוליינים סימטריים מקיפים משולש במרכזה. הכותרת מעיר דוד היא אבן אחרת וגדולה בהרבה (131 × 60 × 43.5 ס״מ). אדריכלות מלכותית יהודאית בוטנית והנדסית בלבד, המזכירה את תבליטי התימורות במקדש שלמה (מלכים א׳ ו׳, כ״ט).',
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
    subtitle: archSub('earliest coin to show the Sanctuary vessels (40–37 BCE)', 'המטבע הקדום ביותר המציג את כלי המקדש (40–37 לפנה״ס)'),
    measure: lbl('True size 14–17 mm · shown ×20 · both sides', 'גודל מקורי 14–17 מ״מ · מוצג בהגדלה פי 20 · שני צדי המטבע'),
    summary: lbl(
      'A small bronze coin struck by the last Hasmonean king, Mattityahu Antigonus (40–37 BCE). The Menorah side carries the Greek legend ΒΑΣΙΛΕΩΣ ΑΝΤΙΓΟΝΟΥ, “of King Antigonus”. The Shulchan side carries מתתיה כהן גדול, “Mattisyah Kohen Gadol”, in Ktav Ivri. Catalogues differ on which side is the front, so the sides are named here by what they show. Surviving coins are worn, and the lettering is worn here too. A historical witness only, never a halachic ruling on the shape of the Menorah’s branches.',
      'מטבע ארד קטן שהטביע המלך החשמונאי האחרון, מתתיהו אנטיגונוס (40–37 לפנה״ס). בצד המנורה כתובת יוונית שפירושה ״של המלך אנטיגונוס״. בצד השולחן הכתובת ״מתתיה כהן גדול״ בכתב עברי קדום. הקטלוגים חלוקים איזה צד הוא פני המטבע, ולכן הצדדים נקראים כאן על שם מה שמופיע בהם. המטבעות ששרדו שחוקים, וגם כאן האותיות שחוקות. עדות היסטורית בלבד, ואינה פסיקה הלכתית בצורת קני המנורה.',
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
    measure: lbl('True size about 20 mm · shown ×16', 'גודל מקורי כ־20 מ״מ · מוצג בהגדלה פי 16'),
    summary: lbl(
      'A stamped round terracotta token excavated near Robinson’s Arch bearing the Aramaic/Hebrew purity formula “דכא ליה” (pure unto Hashem — literally shortened, never the full Sacred Name), illustrating the seal system described in Mishnah Shekalim 5:3–5 for supervising wine, oil, and flour offerings.',
      'דסקית חרס עגולה מוטבעת שנחשפה בסמוך לקשת רובינסון ובה הכתובת ״דכא ליה״ (טהור לה׳, בקיצור בלבד וללא השם המפורש), הממחישה את שיטת החותמות במשנה שקלים ה׳, ג׳–ה׳ לנסכים ולמנחות.',
    ),
    citation: lbl('Shekalim 5:3–5 · Reich & Shukron (2011)', 'שקלים ה׳, ג׳–ה׳ · רייך ושוקרון (2011)'),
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
    citation: lbl('Keilim 10:1 · Mazar (1968) · Ophel', 'כלים י׳, א׳ · מזר (1968) · העופל'),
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
    title: lbl('Great Revolt Silver · Year 1 Half-Shekel & Year 3 Shekel', 'כסף המרד הגדול · חצי שקל משנה א׳ ושקל משנה ג׳'),
    shortTitle: lbl('Revolt Shekels', 'שקלי המרד הגדול'),
    subtitle: archSub('two coins, each with its own lettering and year', 'שני מטבעות, כל אחד עם כתובתו ושנתו'),
    measure: lbl('Half-shekel 19–20 mm · shekel 22–22.5 mm · shown ×14', 'חצי שקל 19–20 מ״מ · שקל 22–22.5 מ״מ · בהגדלה פי 14'),
    summary: lbl(
      'Two silver coins struck in Jerusalem during the Great Revolt (66–70 CE), each shown from both sides. The half-shekel of Year 1 reads חצי השקל around the chalice, with א above it for the year, and ירושלם קדשה around three pomegranates. The shekel of Year 3 reads שקל ישראל, with שג (“year three”) above the chalice, and the longer spelling ירושלים הקדושה. All the lettering is Ktav Ivri. Foreign Tyrian coins with pagan images are strictly excluded.',
      'שני מטבעות כסף שהוטבעו בירושלים בימי המרד הגדול (66–70 לספירה), וכל אחד מוצג משני צדיו. בחצי השקל משנה א׳ כתוב ״חצי השקל״ סביב הגביע ומעליו האות א׳ לציון השנה, וסביב שלושה רימונים ״ירושלם קדשה״. בשקל משנה ג׳ כתוב ״שקל ישראל״ ומעל הגביע ״שג״, שנה ג׳, ובצד הרימונים הכתיב המלא ״ירושלים הקדושה״. כל הכתובות בכתב עברי קדום. מטבעות צור הנושאים דמויות אליליות אינם מוצגים.',
    ),
    citation: lbl('Shekalim 1:1 · Bechoros 50a · Great Revolt Mint', 'שקלים א׳, א׳ · בכורות נ׳ ע״א · מטבעות המרד'),
  },
  ophel_herodian_sundial: {
    id: 'ophel_herodian_sundial',
    sourceId: 'ophel_herodian_sundial',
    title: lbl('Ophel Miniature Limestone Sundial with a Menorah', 'שעון השמש הזעיר מן העופל ועליו מנורה'),
    shortTitle: lbl('Ophel Sundial', 'שעון שמש עופל'),
    subtitle: archSub('a pocket-sized dial with a Menorah cut on its back', 'שעון צל זעיר ובגבו חרוטה מנורה'),
    measure: lbl('True size about 5 × 5 cm · shown ×8', 'גודל מקורי כ־5 × 5 ס״מ · מוצג בהגדלה פי 8'),
    summary: lbl(
      'A tiny limestone sundial from Benjamin Mazar’s 1972 excavations south of the Temple Mount, now in the Hecht Museum in Haifa. The front is hollowed out and cut with hour lines that divide the day into twelve. A seven-branched Menorah is cut on the back: turn the model to see it. The carving does not decide the dispute about the shape of the Menorah’s branches, and the dial is not a halachic timepiece. The depth of the stone, the pointer and the placing of the small rosettes are illustrative.',
      'שעון שמש זעיר מאבן גיר מחפירות בנימין מזר מדרום להר הבית בשנת 1972, השמור כיום במוזיאון הכט בחיפה. חזיתו חלולה וחרוטים בה קווי שעות המחלקים את היום לשנים עשר. בגבו חרוטה מנורה בת שבעה קנים: סובבו את הדגם כדי לראותה. החריטה אינה מכריעה במחלוקת על צורת קני המנורה, והשעון אינו מכשיר לקביעת זמנים בהלכה. עומק האבן, המחוג ומקום השושנות הקטנות להמחשה.',
    ),
    citation: lbl('Tamid 3:2 · Menachos 28b · Mazar (Ophel, 1972)', 'תמיד ג׳, ב׳ · מנחות כ״ח ע״ב · מזר (העופל, 1972)'),
  },
  nikanor_ossuary: {
    id: 'nikanor_ossuary',
    sourceId: 'nikanor_ossuary_inscription',
    title: lbl('Nikanor of Alexandria Limestone Ossuary', 'גלוסקמת ניקנור מאלכסנדריה'),
    shortTitle: lbl('Nikanor Ossuary', 'גלוסקמת ניקנור'),
    subtitle: archSub('carved rosettes & a Greek and Hebrew inscription', 'שושנות מגולפות וכתובת ביוונית ובעברית'),
    measure: lbl('78 × 28 × 31 cm limestone chest · shown at true size', 'תיבת אבן גיר 78 × 28 × 31 ס״מ · מוצגת בגודלה המקורי'),
    summary: lbl(
      'A carved limestone ossuary found on Mount Scopus in 1902 and now in the British Museum (126395). Three lines of Greek read ΟΣΤΑ ΤΩΝ ΤΟΥ ΝΕΙΚΑ / ΝΟΡΟΣ ΑΛΕΞΑΝΔΡΕΩΣ / ΠΟΙΗΣΑΝΤΟΣ ΤΑΣ ΘΥΡΑΣ: “bones of the family of Nikanor the Alexandrian, who made the doors”. A line of Hebrew below reads נקנר אלכסא. The Mishnah and the Gemara tell of the doors that Nikanor brought from Alexandria (Middos 2:3; Yoma 38a), and scholars widely connect the two. The lid and the layout of the carving are illustrative.',
      'גלוסקמת אבן גיר מגולפת שנמצאה בהר הצופים בשנת 1902 ושמורה במוזיאון הבריטי (126395). שלוש שורות ביוונית אומרות: ״עצמות בני ניקנור האלכסנדרוני, שעשה את הדלתות״. מתחתיהן שורה בעברית: ״נקנר אלכסא״. המשנה והגמרא מספרות על הדלתות שהביא ניקנור מאלכסנדריה (מדות ב׳, ג׳; יומא ל״ח ע״א), והקשר בין השניים מקובל במחקר. המכסה וסידור הגילוף להמחשה.',
    ),
    citation: lbl('Yoma 38a · Middos 2:3 · Mount Scopus (1902)', 'יומא ל״ח ע״א · מדות ב׳, ג׳ · הר הצופים (1902)'),
  },
  givon_jar_handle: {
    id: 'givon_jar_handle', sourceId: 'givon_jar_handle',
    title: lbl('Givon · Incised Wine-Jar Handle', 'גבעון · ידית קנקן יין עם כתובת'),
    shortTitle: lbl('Givon Jar Handle', 'ידית מגבעון'),
    subtitle: archSub('el-Jib · Great Pool fill · Iron II', 'אל־ג׳יב · מילוי הבריכה הגדולה · תקופת הברזל ב׳'),
    measure: lbl('Model fragment 7 × 3.4 cm · shown ×6', 'שבר בדגם 7 על 3.4 ס״מ · בהגדלה פי 6'),
    summary: lbl(
      'Read גבען גדר from the right. The place name on wine-jar handles from Pritchard’s excavations (1956–60) identifies el-Jib as Biblical Givon. These eighth–seventh century BCE jars are later than Shlomo’s Bamah. The first letter and the curve of this fragment are restored.',
      'קראו מימין ״גבען גדר״. שם העיר על ידיות קנקני יין מחפירות פריצ׳רד (1956–1960) מזהה את אל־ג׳יב עם גבעון המקראית. הקנקנים מן המאות השמינית והשביעית לפנה״ס מאוחרים לבמת שלמה. האות הראשונה וקימור השבר משוחזרים.'),
    citation: lbl('Yehoshua 9–10 · I Melachim 3:4 · Penn Museum 60-13-136', 'יהושע ט׳–י׳ · מלכים א׳ ג׳, ד׳ · מוזיאון פן 60-13-136'),
  },
  simon_builder_ossuary: {
    id: 'simon_builder_ossuary', sourceId: 'simon_builder_ossuary',
    title: lbl('Simon, Builder of the Sanctuary · Ossuary', 'גלוסקמת שמעון בונה ההיכל'),
    shortTitle: lbl('Simon’s Ossuary', 'גלוסקמת שמעון'),
    subtitle: archSub('Giv’at HaMivtar · Jerusalem · 1968', 'גבעת המבתר · ירושלים · 1968'),
    measure: lbl('Limestone chest 59 × 28 × 33 cm · true size', 'תיבת אבן גיר 59 × 28 × 33 ס״מ · גודל מקורי'),
    summary: lbl(
      'Turn the chest to compare the two Aramaic inscriptions in square script. Both identify Simon as a builder of the Sanctuary. He likely worked on Herod’s rebuilding project. The inscriptions leave his rank open.',
      'סובבו את התיבה והשוו בין שתי הכתובות בארמית בכתב מרובע. שתיהן מזהות את שמעון כבונה ההיכל. הוא השתתף כנראה בבניית המקדש בימי הורדוס. דרגתו אינה מפורשת.'),
    citation: lbl('Israel Museum · IAA 1968-441 · CIIP I.1, 54', 'מוזיאון ישראל · רשות העתיקות 1968-441 · אוסף כתובות ארץ ישראל א׳, 54'),
  },
  first_temple_officials_bullae: {
    id: 'first_temple_officials_bullae', sourceId: 'first_temple_officials_bullae',
    title: lbl('First Temple · Sealings of Two Royal Officials', 'בית ראשון · טביעות חותם של שני שרי המלך'),
    shortTitle: lbl('Officials’ Bullae', 'בולות השרים'),
    subtitle: archSub('City of David · late First Temple period', 'עיר דוד · שלהי ימי בית ראשון'),
    measure: lbl('9.5 × 6.5 mm · approx. 10 mm · ×24', '9.5 על 6.5 מ״מ · כ־10 מ״מ · פי 24'),
    summary: lbl(
      'Gemaryahu son of Shaphan and Yehuchal son of Shelemyahu appear in Yirmiyahu. The raised Paleo-Hebrew letters on these two clay sealings match both names and patronymics. The damaged letters are marked in brackets on the part cards.',
      'גמריהו בן שפן ויהוכל בן שלמיהו נזכרים בספר ירמיהו. האותיות הבולטות בכתב עברי קדום בשתי טביעות הטין תואמות לשמותיהם ולשמות אבותיהם. בכרטיסי החלקים מסומנות האותיות הפגומות בסוגריים מרובעים.'),
    citation: lbl('Yirmiyahu 36:10, 37:3, 38:1 · Shiloh 1982 · Mazar 2005', 'ירמיהו ל״ו, י׳ · ל״ז, ג׳ · ל״ח, א׳ · שילה 1982 · מזר 2005'),
  },
  theodotus_inscription: {
    id: 'theodotus_inscription', sourceId: 'theodotus_synagogue_inscription',
    title: lbl('Theodotus · Synagogue and Pilgrim Hostel', 'תיאודוטוס · בית כנסת ואכסניה לעולי רגל'),
    shortTitle: lbl('Theodotus Plaque', 'לוח תיאודוטוס'),
    subtitle: archSub('City of David · before 70 CE', 'עיר דוד · לפני חורבן בית שני'),
    measure: lbl('75 × 41 cm · field 63 × 31 cm · true size', '75 × 41 ס״מ · שדה הכתובת 63 × 31 ס״מ · גודל מקורי'),
    summary: lbl(
      'Ten lines of Greek record a synagogue built for Torah reading and teaching mitzvos. Theodotus, a Kohen, also provided a hostel, rooms and water installations for visitors from abroad, likely including Olei Regel. Some scholars suggest mikva’os. The text leaves their use open.',
      'עשר שורות ביוונית מתארות בית כנסת שנבנה לקריאה בתורה וללימוד מצוות. תיאודוטוס הכהן הכין גם אכסניה, חדרים ומתקני מים לבאים מחוץ לארץ ובהם כנראה עולי רגל. יש חוקרים המציעים שהיו שם מקוואות. הייעוד אינו מפורש בכתובת.'),
    citation: lbl('Weill 1913–14 · Rockefeller Museum · IAA S-842 · CIIP I.1, 9', 'וייל 1913–1914 · מוזיאון רוקפלר · רשות העתיקות ס־842 · אוסף כתובות ארץ ישראל א׳, 9'),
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
    case 'givon_jar_handle': return buildGivonHandle(b);
    case 'simon_builder_ossuary': return buildSimonOssuary(b);
    case 'first_temple_officials_bullae': return buildOfficialsBullae(b);
    case 'theodotus_inscription': return buildTheodotus(b);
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
// Shared shapes for the carved, struck and modelled finds
// ---------------------------------------------------------------------------

/** What each inscribed find says. `#` marks letters that are lost on the object. */
export const STUDIO_INSCRIPTIONS = {
  nikanorGreek: ['ΟΣΤΑ ΤΩΝ ΤΟΥ ΝΕΙΚΑ', 'ΝΟΡΟΣ ΑΛΕΞΑΝΔΡΕΩΣ', 'ΠΟΙΗΣΑΝΤΟΣ ΤΑΣ ΘΥΡΑΣ'],
  nikanorHebrew: ['נקנר אלכסא'],
  immer: ['#ליהו', '# אמר'],
  yedayah: ['ליד#יה', '# עשיהו'],
  halfShekelYear1: { chalice: 'חצי השקל', year: 'א', pomegranates: 'ירושלם קדשה' },
  shekelYear3: { chalice: 'שקל ישראל', year: 'שג', pomegranates: 'ירושלים הקדושה' },
  antigonus: { menorah: 'ΒΑΣΙΛΕΩΣ ΑΝΤΙΓΟΝΟΥ', shulchan: 'מתתיה כהן גדול' },
  yerushalem: 'ירשלם',
  givon: ['גבען גדר'],
  // CIIP I.1, 54a–b. Both hands use medial nun, with different spellings of “builder”.
  simonLong: ['סמונ בנה הכלה'],
  simonEnd: ['סמונ', 'בנא הכלה'],
  gemaryahu: ['לגמריהו', '## שפן'],
  yehuchal: ['ליהוכל ב', 'ן שלמיהו', 'בן שבי'],
  // CIIP I.1, 9 with gaps for damaged letters after IIP jeru0591.
  // Keep the nu visible on either side of the break between lines 4 and 5 in CIIP.
  theodotus: [
    'Θ#ΟΔΟΤΟΣΟΥΕΤΤΗΝΟΥΙΕΡΕΥΣΚΑΙ',
    'Α#ΧΙΣΥΝΑΓΩΓΟΣΥΙΟΣΑΡΧΙΣΥΝ###',
    'Γ#ΥΥΙΩΝΟΣΑΡΧΙΣΥΝ#ΓΩΓΟΥΩΚΟ',
    'ΔΟΜΗΣΕΤΗΝΣΥΝΑΓΩΓΗΝΕΙΣΑΝ##ΝΩ',
    'Σ#ΝΝΟΜΟΥΚΑΙΕΙΣ#ΙΔΑΧ#ΝΕΝΤΟΛΩΝΚΑΙ',
    'Τ#ΝΞΕΝΩΝΑΚΑ###ΔΩΜΑΤΑΚΑΙΤΑΧΡΗ',
    'Σ#ΗΡΙΑΤΩΝΥΔΑΤΩΝΕΙΣΚΑΤΑΛΥΜΑΤΟΙ',
    'Σ#ΡΗΖΟΥΣΙΝΑΠΟΤΗΣΞΕ#ΗΣΗΝΕΘΕΜΕ',
    'Λ##ΣΑΝΟΙΠΑΤΕΡΕΣ#ΥΤΟΥΚΑΙΟΙΠΡΕ',
    'Σ#ΥΤΕΡΟΙΚΑΙΣΙΜΩΝ#ΔΗΣ',
  ],
} as const;

type Point2 = readonly [number, number];

/** A brass bar that is one centimetre long on the find itself. */
function scaleBar(group: THREE.Group, brass: THREE.Material, scale: number, y: number, z: number): void {
  const half = (0.01 * scale) / 2;
  rod(group, brass, [-half, y, z], [half, y, z], 0.0035, 0.0035, 8);
  for (const x of [-half, half]) mesh(group, brass, new THREE.BoxGeometry(0.004, 0.012, 0.014), [x, y, z]);
}

/** A flat face cut to an outline, with the whole carving mapped over a `w` × `h` box around the origin. */
function outlineFace(outline: readonly Point2[], w: number, h: number): THREE.ShapeGeometry {
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))));
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5);
  uv.needsUpdate = true;
  return geometry;
}

function indexedGeometry(position: readonly number[], uv: readonly number[], index: readonly number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex([...index]);
  geometry.computeVertexNormals();
  return geometry;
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
  const shaded = b.stone(0xb7a88b, 0.92);
  const ground = b.stone(0x857659, 0.94);
  const darkRecess = b.stone(0x3a3228, 0.96);
  const plinthMat = b.stone(0x33353b, 0.9);
  const y0 = 0.06;
  // The published size: 35 cm high, 21 cm wide and 26 cm deep, with a doorway of 10 × 20 cm.
  const [W, H, D] = [0.21, 0.35, 0.26];
  const front = D / 2;
  const floor = y0 + 0.028;

  const box = b.part(partInfo('shrine_box',
    label('Aniconic Carved Limestone Shrine Box', 'תיבת אבן גיר ללא דמויות'),
    label('35 × 21 × 26 cm · hollowed recess', '35 × 21 × 26 ס״מ · חלל פנימי שקוע'),
    label('Hollow limestone box echoing Iron Age architectural proportions with plain outer walls and zero figurative carving.', 'תיבה חלולה מאבן גיר בהשראת מבני תקופת הברזל, בעלת קירות חלקים וללא כל גילוף דמויות.'),
    label('Melachim I 6:31 · Garfinkel & Ganor', 'מלכים א׳ ו׳, ל״א · גרפינקל וגנור'), [0, 0.08, -0.14], true));
  mesh(box, stone, ashlar([W, 0.028, D], 0.004, 0.002, 3), [0, y0 + 0.014, 0]);
  mesh(box, stone, ashlar([W - 0.008, 0.29, 0.024], 0.004, 0.002, 4), [0, floor + 0.145, -D / 2 + 0.014]);
  for (const s of [-1, 1] as const) {
    mesh(box, stone, ashlar([0.024, 0.29, D - 0.05], 0.004, 0.002, 5 + s), [s * (W / 2 - 0.016), floor + 0.145, -0.018]);
  }
  mesh(box, stone, ashlar([W, 0.03, D], 0.004, 0.002, 21), [0, y0 + H - 0.015, 0]);
  mesh(box, darkRecess, new THREE.BoxGeometry(W - 0.052, 0.285, 0.008), [0, floor + 0.143, -D / 2 + 0.032]);

  const portal = b.part(partInfo('recessed_portal',
    label('Triple-Recessed Door Frame', 'מסגרת פתח שקועה משולשת'),
    label('Doorway 10 × 20 cm · 3 nested frames', 'פתח 10 × 20 ס״מ · 3 מסגרות מדורגות'),
    label('Three door frames, one inside the other, each set further back than the frame around it.', 'שלוש מסגרות פתח זו בתוך זו, וכל אחת שקועה פנימה מן המסגרת שסביבה.'),
    label('Melachim I 6:31 · Archaeological Context', 'מלכים א׳ ו׳, ל״א · הקשר ארכאולוגי'), [0, 0.09, 0.18]));
  // The wall face and the three frames behind it: each is an arch of stone, open at the foot.
  // Each frame is a shade darker than the one around it, as less light reaches it.
  const depths = [stone, b.stone(0xd6c9ae, 0.88), b.stone(0xc8bba0, 0.9), b.stone(0xbaac91, 0.92)] as const;
  for (const i of [0, 1, 2, 3] as const) {
    const [half, top] = [0.08 - i * 0.01, 0.23 - i * 0.01];
    const outer = i === 0 ? W / 2 - 0.005 : half + 0.014;
    const crown = i === 0 ? 0.237 : top + 0.014;
    const arch = new THREE.Shape(([[-outer, 0], [-half, 0], [-half, top], [half, top], [half, 0], [outer, 0], [outer, crown], [-outer, crown]] as const)
      .map(([x, y]) => new THREE.Vector2(x, y)));
    mesh(portal, depths[i], new THREE.ExtrudeGeometry(arch, { depth: 0.014, bevelEnabled: false }), [0, floor, front - 0.019 - i * 0.0115]);
  }

  const frieze = b.part(partInfo('triglyph_frieze',
    label('Seven Triglyphs', 'שבעה טריגליפים'),
    label('7 groups of 3 beam-ends', '7 קבוצות של 3 קצות קורות'),
    label('Above the door runs a row of seven triglyphs, which stand for the ends of roof beams. Deep cuts divide each one into three narrow upright bars, 21 in all.', 'מעל הפתח נמשכת שורה של שבעה טריגליפים המייצגים את קצות קורות הגג. חריצים עמוקים מחלקים כל אחד מהם לשלושה פסים צרים וזקופים, 21 בסך הכול.'),
    label('Melachim I 7:4–5 · Garfinkel & Ganor', 'מלכים א׳ ז׳, ד׳–ה׳ · גרפינקל וגנור'), [0, 0.2, 0.2]));
  const bandY = floor + 0.264;
  mesh(frieze, ground, ashlar([W - 0.01, 0.056, 0.014], 0.001, 0, 0, 1), [0, bandY, front - 0.026]);
  const pitch = (W - 0.014) / 7;
  for (const group of range(7)) {
    const x = (group - 3) * pitch;
    // The three bars share one block, so the cuts between them are shallower than the gaps between the groups.
    mesh(frieze, shaded, new THREE.BoxGeometry(0.0198, 0.048, 0.007), [x, bandY, front - 0.0165]);
    for (const bar of [-1, 0, 1]) mesh(frieze, stone, ashlar([0.0054, 0.05, 0.013], 0.0009, 0, 0, 1), [x + bar * 0.0072, bandY, front - 0.0118]);
  }

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Dark slate pedestal.', 'כן צפחה כהה.'), displayAid, [0, 0, 0]));
  mesh(plinth, plinthMat, ashlar([0.36, y0, 0.38], 0.009, 0, 0, 2), [0, y0 / 2, 0]);
  return { radius: 0.3, height: 0.42, camera: [0.2, 0.3, 0.88], target: [0, 0.29, 0] };
}

// ---------------------------------------------------------------------------
// 4 · Tel Shiloh Ceramic Pomegranate Pendant
// ---------------------------------------------------------------------------

/**
 * Height, half-width and half-depth in millimetres, measured on the published drawing of the pendant
 * (Lopez, Stripling & Ben-Shlomo 2019, Figure 9), which hangs with its calyx down.
 */
const POMEGRANATE_PROFILE: readonly (readonly [number, number, number])[] = [
  [6, 8.3, 7.9], [10, 8.5, 8.1], [15, 8.6, 8.3], [18, 9.7, 9.3], [20.5, 11.9, 11.2], [23, 13.9, 12.9], [25, 14.5, 13.6], [27.5, 13.3, 12],
  [30, 11.1, 9.2], [32.5, 9.5, 6.7], [35, 8.8, 4.6], [37.5, 8.3, 3.4], [40, 6.9, 2.7], [41.6, 5, 2.1], [42.6, 2.7, 1.2], [43, 0, 0],
];

/** The solid clay body, pierced from front to back by a real 3 mm hole. One unit is one millimetre. */
function pomegranateBody(): THREE.BufferGeometry {
  const half = (y: number, k: 1 | 2): number => {
    const rows = POMEGRANATE_PROFILE;
    let i = 0;
    while (i < rows.length - 2 && y > rows[i + 1]![0]) i++;
    const [p0, p1, p2, p3] = [rows[Math.max(0, i - 1)]!, rows[i]!, rows[i + 1]!, rows[Math.min(rows.length - 1, i + 2)]!];
    const span = p2[0] - p1[0];
    const t = (y - p1[0]) / span;
    const m1 = i === 0 ? 0 : ((p2[k] - p0[k]) / (p2[0] - p0[0])) * span;
    const m2 = i + 2 >= rows.length ? p2[k] - p1[k] : ((p3[k] - p1[k]) / (p3[0] - p1[0])) * span;
    const [t2, t3] = [t * t, t * t * t];
    return Math.max(0, (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2[k] + (t3 - t2) * m2);
  };
  const [columns, rows, step] = [96, 74, 0.5];
  const [holeRow, holeY, reach, bore] = [61, 36.5, 3, 1.5];
  const [front, back] = [columns / 4, (columns * 3) / 4];
  const position: number[] = [];
  const uv: number[] = [];
  const add = (x: number, y: number, z: number, u: number) => {
    position.push(x, y, z);
    uv.push(u, y / 43);
    return position.length / 3 - 1;
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    const y = 6 + j * step;
    const a = (i / columns) * tau;
    add(half(y, 1) * Math.cos(a), y, half(y, 2) * Math.sin(a), i / columns);
  }
  const id = (j: number, i: number) => j * columns + ((i + columns) % columns);
  // The ring of corners around the hole, anticlockwise from the right as seen from the front.
  const square: [number, number][] = [
    ...range(6).map((k): [number, number] => [reach, k - reach]), ...range(6).map((k): [number, number] => [reach - k, reach]),
    ...range(6).map((k): [number, number] => [-reach, reach - k]), ...range(6).map((k): [number, number] => [k - reach, -reach]),
  ];
  const mouths = ([1, -1] as const).map((side) => square.map(([right, up]) => {
    const a = Math.atan2(up, right);
    const [x, y] = [Math.cos(a) * bore, holeY + Math.sin(a) * bore];
    const vertex = id(holeRow + up, side > 0 ? front - right : back + right);
    const z = side * half(y, 2) * Math.sqrt(Math.max(0, 1 - (x / half(y, 1)) ** 2));
    position.splice(vertex * 3, 3, x, y, z);
    return add(x, y, z, a / tau);
  }));
  const index: number[] = [];
  const quad = (p: number, q: number, r: number, s: number) => index.push(p, q, r, p, r, s);
  for (let j = 0; j + 1 < rows; j++) for (let i = 0; i < columns; i++) {
    const pierced = j >= holeRow - reach && j < holeRow + reach
      && ((i >= front - reach && i < front + reach) || (i >= back - reach && i < back + reach));
    if (!pierced) quad(id(j, i), id(j + 1, i), id(j + 1, i + 1), id(j, i + 1));
  }
  const [near, far] = mouths as [number[], number[]];
  near.forEach((_, k) => {
    const next = (k + 1) % near.length;
    quad(near[k]!, near[next]!, far[next]!, far[k]!);
  });
  const crown = add(0, 43, 0, 0.5);
  const foot = add(0, 6, 0, 0.5);
  const under = range(columns).map((i) => add(position[i * 3]!, 6, position[i * 3 + 2]!, i / columns));
  for (const i of range(columns)) {
    index.push(id(rows - 1, i), crown, id(rows - 1, i + 1));
    index.push(foot, under[i]!, under[(i + 1) % columns]!);
  }
  return indexedGeometry(position, uv, index);
}

/** One petal of the calyx, cut in the clay and bent slightly inward. `tip` is the height of its lower edge in millimetres. */
function pomegranatePetal(facing: number, tip: (across: number) => number): THREE.BufferGeometry {
  const [across, down] = [14, 8];
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const point = (u: number, v: number, inner: boolean): [number, number, number] => {
    const a = facing + (u - 0.5) * 1.12;
    const y = 8 + (tip(u) - 8) * v;
    const bend = 0.985 - 0.1 * ((8 - y) / 8) ** 2;
    const thick = inner ? 2.3 : 0;
    return [Math.cos(a) * (8.3 * bend - thick), y, Math.sin(a) * (7.9 * bend - thick)];
  };
  const sheet = (nu: number, nv: number, at2: (u: number, v: number) => [number, number, number]) => {
    const base = position.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      position.push(...at2(i / nu, j / nv));
      uv.push(i / nu, j / nv);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = base + j * (nu + 1) + i;
      index.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1);
    }
  };
  sheet(across, down, (u, v) => point(u, v, false));
  sheet(across, down, (u, v) => point(1 - u, v, true));
  sheet(across, 1, (u, v) => point(u, 1, v > 0.5));
  sheet(1, down, (u, v) => point(0, v, u < 0.5));
  sheet(1, down, (u, v) => point(1, v, u > 0.5));
  return indexedGeometry(position, uv, index);
}

function buildShilohPomegranate(b: ArchaeologyBuild): Layout {
  // Munsell 2.5YR 8/3, a light pink-buff clay without a slip.
  const clay = b.stone(0xdfc3b4, 0.93);
  const cord = b.stone(0x8a7450, 0.96);
  const mount = b.stone(0x2f3136, 0.9);
  const brass = b.metal(0xc2a15b, 0.36, 0.86);
  const SCALE = 7;
  const mm = SCALE / 1000;
  const foot = 0.085;
  const source = label('Shemos 28:33 · Lopez, Stripling & Ben-Shlomo (2019)', 'שמות כ״ח, ל״ג · לופז, סטריפלינג ובן־שלמה (2019)');
  const shaped = (geometry: THREE.BufferGeometry) => weather(geometry.scale(mm, mm, mm), 0.0022, 24, 9);

  const body = b.part(partInfo('pomegranate_body',
    label('Solid Clay Body & Pierced Top', 'גוף חרס מלא וראש נקוב'),
    label('True size 43 × 29 mm · shown ×7', 'גודל מקורי 43 × 29 מ״מ · מוצג בהגדלה פי 7'),
    label('Solid light pink-buff clay, shaped by hand. The body is wide and squat. The flattened top, 17 mm wide, was pierced from front to back with a 3 mm hole after firing, so that the pendant could hang.', 'חרס מלא בגוון ורוד־בהיר, מעוצב ביד. הגוף רחב ונמוך. הראש השטוח, שרוחבו 17 מ״מ, נוקב מלפנים לאחור בנקב של 3 מ״מ לאחר הצריפה, כדי שאפשר יהיה לתלות את התליון.'),
    source, [0, 0.12, 0]));
  mesh(body, clay, shaped(pomegranateBody()), [0, foot, 0]);

  const calyx = b.part(partInfo('calyx_petals',
    label('Calyx Petals, Pointing Down', 'עלי הגביע הפונים מטה'),
    label('Calyx 17 mm wide · 4 petals, 1 broken and 1 missing', 'רוחב הגביע 17 מ״מ · 4 עלים, אחד שבור ואחד חסר'),
    label('The calyx is a short cylinder that ends in four wide petals, bent slightly inward. Two are complete, one is broken and one is lost, as on the find. The closed petals may mean that a young fruit is shown.', 'הגביע הוא גליל קצר שבסופו ארבעה עלים רחבים הכפופים מעט פנימה. שניים שלמים, אחד שבור ואחד חסר, כמו בממצא. ייתכן שהעלים הסגורים מציגים פרי צעיר.'),
    source, [0, 0.02, 0.16]));
  const petals: readonly [number, (u: number) => number][] = [
    [Math.PI / 2, () => 0],
    [0, () => 0.15],
    [Math.PI, (u) => 3.4 + 1.1 * Math.sin(u * 9) + 0.6 * Math.sin(u * 23)],
  ];
  for (const [facing, tip] of petals) mesh(calyx, clay, shaped(pomegranatePetal(facing, tip)), [0, foot, 0]);

  const plinth = b.part(partInfo('display_plinth',
    label('Brass Frame, Modern Cord & 1 cm Bar', 'מסגרת פליז, חוט חדש וסרגל של ס״מ אחד'), label('Studio mount', 'מעמד הסטודיו'),
    label('A brass frame and a modern cord show how the pendant hung. The small bar is one centimetre at the scale of the find.', 'מסגרת פליז וחוט חדש מראים כיצד נתלה התליון. הסרגל הקטן הוא סנטימטר אחד בקנה המידה של הממצא.'), displayAid, [-0.34, 0, 0]));
  mesh(plinth, mount, ashlar([0.42, 0.045, 0.3], 0.008, 0, 0, 2), [0, 0.0225, 0]);
  const bar = 0.475;
  for (const x of [-0.17, 0.17]) rod(plinth, brass, [x, 0.045, -0.02], [x, bar, -0.02], 0.006, 0.006, 10);
  rod(plinth, brass, [-0.18, bar, -0.02], [0.18, bar, -0.02], 0.006, 0.006, 10);
  const eye = foot + 36.5 * mm;
  tube(plinth, cord, [
    [0, bar + 0.008, -0.02], [0, bar - 0.012, 0.008], [0, eye + 0.05, 0.042], [0, eye + 0.004, 0.036], [0, eye + 0.001, 0],
    [0, eye + 0.004, -0.042], [0, eye + 0.05, -0.05], [0, bar - 0.012, -0.036], [0, bar + 0.008, -0.022],
  ], 0.0042, 48);
  scaleBar(plinth, brass, SCALE, 0.051, 0.12);
  return { radius: 0.32, height: 0.49, camera: [0.26, 0.42, 0.96], target: [0, 0.32, 0] };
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
    label('Tel Shiloh Area C/D Storerooms', 'מחסני תל שילה שטחים ג׳ וד׳'), [0, 1.14, 0]));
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
  const broken = b.stone(0xd8cbb2, 0.94);
  const mount = b.stone(0x32343a, 0.9);
  // The first of the three published horns: 38 × 23.5 cm.
  const [H, W, base] = [0.38, 0.235, 0.12];
  const y0 = 0.052;
  const horn = b.part(partInfo('horn_block',
    label('Tapered Limestone Altar Horn', 'קרן מזבח מחוטבת מאבן גיר'),
    label('38 × 23.5 cm · true size · broken base', '38 × 23.5 ס״מ · גודל מקורי · בסיס שבור'),
    label('A block of limestone that rises to a tapered tip, at the size of one of the three horns reported from Tel Shiloh in 2019. They lay in later fill, so the altar they came from is not known. The depth and the exact outline are illustrative.', 'גוש אבן גיר המתרומם לחוד מתחדד, במידות של אחת משלוש הקרניים שדווחו מתל שילה בשנת 2019. הן נמצאו במילוי מאוחר יותר, ולכן אין לדעת מאיזה מזבח באו. העומק וקו המתאר המדויק להמחשה.'),
    label('Shemos 27:2 · Zevachim 62a · Tel Shiloh', 'שמות כ״ז, ב׳ · זבחים ס״ב ע״א · תל שילה'), [0, 0.16, 0]));
  mesh(horn, broken, ashlar([W - 0.005, base, W - 0.015], 0.012, 0.006, 7, 3), [0, y0 + base / 2, 0]);
  const half = 0.088;
  const s = new THREE.Shape([
    new THREE.Vector2(-half, -half), new THREE.Vector2(half, -half),
    new THREE.Vector2(half, half), new THREE.Vector2(-half, half),
  ]);
  const rise = H - base;
  const geo = new THREE.ExtrudeGeometry(s, { depth: rise - 0.01, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2, steps: 20 });
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = clamp01(y / rise);
    const scale = 1 - 0.6 * Math.sin((t * Math.PI) / 2) ** 0.85;
    pos.setXYZ(i, pos.getX(i) * scale + 0.02 * t * t, y, pos.getZ(i) * scale + 0.02 * t * t);
  }
  pos.needsUpdate = true;
  weather(geo, 0.0032, 9, 19);
  mesh(horn, stone, geo, [0, y0 + base, 0]);

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Dark slate conservation plinth.', 'כן שימור מצפחה כהה.'), displayAid, [0, 0, 0]));
  mesh(plinth, mount, ashlar([0.42, y0, 0.42], 0.009, 0, 0, 2), [0, y0 / 2, 0]);
  return { radius: 0.32, height: 0.44, camera: [0.36, 0.46, 0.92], target: [0, 0.29, 0] };
}

// ---------------------------------------------------------------------------
// 7 · Priestly Course Bullae (Immer & Yedayah — purely epigraphic)
// ---------------------------------------------------------------------------

function buildPriestlyBullae(b: ArchaeologyBuild): Layout {
  const clayTone: RGB = [0.604, 0.42, 0.282];
  const clay = b.stone(0x9a6b48, 0.92);
  // Yedayah measures 13 × 11 mm. The published notes that we read give no size for Immer.
  const SCALE = 18;
  const size: Point2 = [0.013 * SCALE, 0.011 * SCALE];
  const spec = {
    immer: {
      id: 'bulla_immer', x: -0.18, seed: 11, lines: STUDIO_INSCRIPTIONS.immer,
      name: label('Sealing of a Son of Immer', 'טביעת חותם של בן אמר'),
      measure: label('Size illustrative · woven cloth on the back', 'הגודל להמחשה · טביעת אריג בגב'),
      detail: label(
        'Reads “⁧[...]ליהו / [בן] אמר⁩”. The start of both lines is broken away, and the lamed stands at the edge of the break, so the owner’s name is lost. Some scholars propose the family of Pashchur ben Immer (Yirmiyahu 20:1), but the name Pashchur is not on the clay. The back keeps the print of coarse woven cloth and a cord, as from a tied sack.',
        'הכתובת: ״[...]ליהו / [בן] אמר״. תחילת שתי השורות שבורה והלמ״ד עומדת בשפת השבר, ולכן שמו של בעל החותם אבד. יש חוקרים המציעים את משפחת פשחור בן אמר (ירמיהו כ׳, א׳), אך השם פשחור אינו מופיע בטין. בגב נשמרה טביעה של אריג גס ושל חוט, כשל שק קשור.'),
      citation: label('Divrei HaYamim I 24:14 · TMSP (found 2005)', 'דברי הימים א׳ כ״ד, י״ד · סינון הר הבית (נמצאה בשנת 2005)'),
      // How far the clay survives to the right of the centre, at each height, as a share of half the width.
      edge: (v: number) => 0.76 + 0.2 * fbm2(v * 3.1, 4.2, 5) + 0.05 * fbm2(v * 13, 1.7, 9),
    },
    yedayah: {
      id: 'bulla_yedayah', x: 0.18, seed: 23, lines: STUDIO_INSCRIPTIONS.yedayah,
      name: label('Sealing of Yedayah, Son of Asayahu', 'טביעת חותם של ידעיה בן עשיהו'),
      measure: label('True size 13 × 11 mm · shown ×18', 'גודל מקורי 13 × 11 מ״מ · מוצג בהגדלה פי 18'),
      detail: label(
        'Reads “⁧ליד[ע]יה / [בן] עשיהו⁩”: “belonging to Yedayah, [son of] Asayahu”. The ayin of the first line and the word בן of the second are lost. The sealing was announced in 2025. The sources used here do not describe its back, so that is left plain.',
        'הכתובת: ״ליד[ע]יה / [בן] עשיהו״. העי״ן שבשורה הראשונה והמילה ״בן״ שבשורה השנייה אבדו. הטביעה פורסמה בשנת 2025. המקורות ששימשו כאן אינם מתארים את גבה, ולכן הגב נשאר חלק.'),
      citation: label('Divrei HaYamim I 24:7 · TMSP (2025)', 'דברי הימים א׳ כ״ד, ז׳ · סינון הר הבית (2025)'),
      edge: (v: number) => (v < -0.02 ? 0.85 + 0.14 * fbm2(v * 7, 2.6, 13) : 1.2),
    },
  } as const;
  for (const { id, x, seed, lines, name, measure, detail, citation, edge } of Object.values(spec)) {
    const grp = b.part(partInfo(id, name, measure, detail, citation, [x * 0.4, 0.14, 0.06]));
    const holder = at(grp, [x, 0.18, 0]);
    holder.rotation.x = -0.22;
    const bevel = 0.012;
    const [hw, hh] = [size[0] / 2 - bevel, size[1] / 2 - bevel];
    const outline = range(150).map((i): Point2 => {
      const a = (i / 150) * tau;
      const r = 1 - 0.035 * (0.5 + 0.5 * fbm2(Math.cos(a) * 2 + seed, Math.sin(a) * 2, seed));
      const [ux, uy] = [Math.cos(a) * r, Math.sin(a) * r];
      return [Math.min(ux, edge(uy)) * hw, uy * hh];
    });
    const depth = 0.03;
    const body = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([px, py]) => new THREE.Vector2(px, py))), {
      depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4,
    });
    mesh(holder, clay, body, [0, 0, -depth / 2]);
    const c = new Carving(512, 433);
    const letters = c.text(lines, { glyphs: KTAV_IVRI, rtl: true, margin: 58, aspect: 1.05, pen: 0.5, tracking: 1.0, leading: 3.4, seed });
    c.breakAway(letters, 'right', lines.flatMap((line, row) => (line.startsWith('#') ? [row] : [])), seed);
    // The two lines that divide the registers of the seal.
    for (const [y, pen] of [[222, 5], [208, 5]] as const) c.stroke(70, y, 448, y, pen);
    mesh(holder, b.carved(c, {
      tone: limestoneTone(clayTone, seed), groove: [0.74, 0.55, 0.39], loss: [0.48, 0.32, 0.21], raised: true,
    }, 2.2), outlineFace(outline, hw * 2, hh * 2), [0, 0, depth / 2 + bevel + 0.0008]);
    if (id !== 'bulla_immer') continue;
    const sack = new Carving(384, 325);
    const [nx, ny] = [26, 22];
    for (const j of range(ny)) for (const i of range(nx)) {
      const wander = 3 * fbm2(i * 0.35, j * 0.35, 41);
      const [cx, cy] = [((i + 0.5) / nx) * sack.w + wander, ((j + 0.5) / ny) * sack.h - wander];
      const long = 0.46 * (sack.w / nx);
      if ((i + j) % 2) sack.stroke(cx - long, cy, cx + long, cy, 5.5);
      else sack.stroke(cx, cy - long, cx, cy + long, 5.5);
    }
    // The cord that tied the sack, laid across the weave.
    for (const k of range(22)) {
      const [px, py] = [28 + k * 15, 118 + k * 5.2];
      sack.stroke(px, py - 9, px + 11, py + 11, 9);
    }
    const reverse = mesh(holder, b.carved(sack, { tone: limestoneTone(clayTone, 47), groove: [0.43, 0.29, 0.19] }, 2.4),
      outlineFace(outline.map(([px, py]): Point2 => [-px, py]).reverse(), hw * 2, hh * 2), [0, 0, -depth / 2 - bevel - 0.0008]);
    reverse.rotation.y = Math.PI;
  }

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Slate mount holding both wet-sifted bullae.', 'כן צפחה התומך בשתי הבולות.'), displayAid, [0, 0, 0]));
  const slate = b.stone(0x2e3138, 0.9);
  const brass = b.metal(0xc2a15b, 0.35, 0.85);
  mesh(plinth, slate, ashlar([0.66, 0.048, 0.30], 0.008, 0, 0, 2), [0, 0.024, 0]);
  for (const x of [-0.18, 0.18]) rod(plinth, brass, [x, 0.048, 0.012], [x, 0.092, 0.012], 0.008, 0.01, 10);
  return { radius: 0.42, height: 0.32, camera: [0.06, 0.38, 1.02], target: [0, 0.24, 0] };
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
  const recess = b.stone(0xd8ccb2, 0.92);
  const mount = b.stone(0x313339, 0.9);
  const y0 = 0.08;
  // The three capitals of Armon HaNatziv are each about 53 × 49 × 35 cm.
  const [W, H, D] = [0.53, 0.49, 0.35];
  const [band, relief] = [0.07, 0.02];

  const cap = b.part(partInfo('capital_body',
    label('Proto-Aeolic Limestone Capital', 'כותרת תימורה מאבן גיר'),
    label('53 × 49 × 35 cm · true size', '53 × 49 × 35 ס״מ · גודל מקורי'),
    label('A royal capital from the First Temple period, cut from soft local limestone. A plain band runs along the top, where the beam rested.', 'כותרת מלכותית מימי בית ראשון, מסותתת מאבן גיר מקומית רכה. פס חלק נמשך לאורך ראשה, במקום שבו נחה הקורה.'),
    label('Melachim I 6:29 · Billig et al. (2020)', 'מלכים א׳ ו׳, כ״ט · ביליג ואחרים (2020)'), [0, 0.14, -0.06]));
  mesh(cap, stone, ashlar([W, H - band + 0.01, D - 2 * relief], 0.008, 0.005, 17, 3), [0, y0 + (H - band + 0.01) / 2, 0]);
  mesh(cap, stone, ashlar([W, band, D], 0.007, 0.004, 31, 3), [0, y0 + H - band / 2, 0]);

  const volutes = b.part(partInfo('volute_reliefs',
    label('Twin Volutes & Triangle, on Both Faces', 'צמד לוליינים ומשולש בשני הצדדים'),
    label('Carved relief, front and back', 'תבליט מגולף, מלפנים ומאחור'),
    label('Two scrolls rise beside a central triangle and curl outward, which recalls the crown of a date palm (timorah). Both faces are carved alike, so the capital could be seen from two sides.', 'שני לוליינים עולים משני צדי משולש מרכזי ומסתלסלים כלפי חוץ, בצורה המזכירה צמרת של דקל (תימורה). שני הצדדים מגולפים באותה צורה, ולכן נראתה הכותרת משני עבריה.'),
    label('Melachim I 6:29 · Armon HaNatziv', 'מלכים א׳ ו׳, כ״ט · ארמון הנציב'), [0, 0.14, -0.06]));
  const wall = D / 2 - relief;
  for (const side of [0, Math.PI]) {
    const carved = at(volutes, [0, y0, 0]);
    carved.rotation.y = side;
    const triangle = new THREE.Shape([new THREE.Vector2(-0.092, 0.018), new THREE.Vector2(0.092, 0.018), new THREE.Vector2(0, 0.3)]);
    mesh(carved, recess, new THREE.ExtrudeGeometry(triangle, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }), [0, 0, wall - 0.002]);
    for (const s of [-1, 1] as const) {
      const scroll: [number, number, number][] = [[s * 0.138, 0.018, wall + 0.004], [s * 0.1, 0.119, wall + 0.005], [s * 0.069, 0.203, wall + 0.005]];
      for (const i of range(41)) {
        const t = i / 40;
        const a = (Math.PI * 200) / 180 - t * tau * 2.1;
        const r = 0.098 * (1 - 0.84 * t);
        scroll.push([s * (0.151 + Math.cos(a) * r), 0.265 + Math.sin(a) * r, wall + 0.005]);
      }
      tube(carved, stone, scroll, 0.0148, 120);
      // The eye of the scroll.
      mesh(carved, stone, new THREE.SphereGeometry(0.014, 14, 10), [s * 0.151, 0.265, wall + 0.005]);
    }
  }

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Low slate architectural plinth.', 'כן אדריכלי נמוך מצפחה.'), displayAid, [0, 0, 0]));
  mesh(plinth, mount, ashlar([0.7, y0, 0.5], 0.01, 0, 0, 2), [0, y0 / 2, 0]);
  return { radius: 0.48, height: 0.58, camera: [0.36, 0.6, 1.26], target: [0, 0.41, 0] };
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

interface Strike {
  readonly radius: number;
  readonly thickness: number;
  readonly flan: THREE.Material;
  /** How far the blank strays from a true circle. */
  readonly uneven: number;
  readonly field: RGB;
  readonly relief: RGB;
  readonly roughness: number;
  readonly metalness: number;
  readonly seed: number;
  readonly legend: { readonly line: string; readonly glyphs: typeof GREEK; readonly rtl: boolean; readonly sweep: number };
  /** Depth that is left in the most worn patches, from 0 to 1. */
  readonly worn?: number;
  /** Extra letters inside the border. The field is 512 texels wide and its centre is at 256, 256. */
  readonly inside?: (carving: Carving) => void;
}

/** One face of a struck coin: the blank, a border of dots and raised lettering. Returns the height of the field for the device. */
function struckCoin(b: ArchaeologyBuild, holder: THREE.Group, o: Strike): number {
  const flan = new THREE.CylinderGeometry(o.radius, o.radius * 0.985, o.thickness, 60);
  flan.rotateX(Math.PI / 2);
  // Only the outline strays: both faces stay flat for the lettering.
  const rim = flan.getAttribute('position');
  for (let i = 0; i < rim.count; i++) {
    const [x, y] = [rim.getX(i), rim.getY(i)];
    const k = 1 + o.uneven * (0.6 + fbm2((x / o.radius) * 1.7 + o.seed, (y / o.radius) * 1.7, o.seed));
    rim.setXY(i, x * k, y * k);
  }
  flan.computeVertexNormals();
  mesh(holder, o.flan, flan);
  const c = new Carving(512, 512);
  c.legend(o.legend.line, { ...o.legend, radius: 166, size: 9.2, aspect: 1, pen: 0.58 });
  o.inside?.(c);
  for (const i of range(56)) {
    const a = (i / 56) * tau;
    c.dot(256 + Math.cos(a) * 239, 256 + Math.sin(a) * 239, 4.2);
  }
  if (o.worn !== undefined) c.wear(o.worn, o.seed);
  const z = o.thickness / 2 + 0.001;
  mesh(holder, b.carved(c, {
    tone: limestoneTone(o.field, o.seed), groove: o.relief, raised: true, roughness: o.roughness, metalness: o.metalness,
  }, 2.6), new THREE.CircleGeometry(o.radius * 0.975, 60), [0, 0, z]);
  return z;
}

function buildAntigonusCoin(b: ArchaeologyBuild): Layout {
  const bronze = b.metal(0x7c5f3b, 0.56, 0.72);
  const bronzeHi = b.metal(0xb08a55, 0.46, 0.74);
  const mount = b.stone(0x2d2f35, 0.9);
  const brass = b.metal(0xc2a15b, 0.34, 0.88);
  // About 16 mm across, shown ×20.
  const strike = {
    radius: 0.16, thickness: 0.036, flan: bronze, uneven: 0.045, worn: 0.42,
    field: [0.47, 0.36, 0.22], relief: [0.74, 0.58, 0.36], roughness: 0.55, metalness: 0.66,
  } as const;

  const menorah = b.part(partInfo('coin_menorah_side',
    label('Menorah Side', 'צד המנורה'),
    label('Shown ×20 · Greek legend, worn', 'בהגדלה פי 20 · כתובת יוונית שחוקה'),
    label('The seven-branched Menorah inside the Greek legend ΒΑΣΙΛΕΩΣ ΑΝΤΙΓΟΝΟΥ, “of King Antigonus”. This is the oldest known coin to show the Menorah. It is a historical witness only and NOT a halachic ruling on curved or straight branches.', 'המנורה בת שבעת הקנים, וסביבה כתובת יוונית שפירושה ״של המלך אנטיגונוס״. זהו המטבע הקדום ביותר הידוע שבו נראית המנורה. עדות היסטורית בלבד, ואינה פסיקה הלכתית אם הקנים עגולים או ישרים.'),
    label('Menachos 28b · Beis HaBechirah 3:1–10', 'מנחות כ״ח ע״ב · בית הבחירה ג׳, א׳–י׳'), [-0.12, 0.14, 0.08]));
  const left = at(menorah, [-0.19, 0.25, 0]);
  left.rotation.set(-0.08, 0.14, 0);
  const z = struckCoin(b, left, {
    ...strike, seed: 41, legend: { line: STUDIO_INSCRIPTIONS.antigonus.menorah, glyphs: GREEK, rtl: false, sweep: 5.1 },
  });
  rod(left, bronzeHi, [0, -0.062, z], [0, 0.063, z], 0.0062, 0.0055, 10);
  tube(left, bronzeHi, [[-0.034, -0.08, z], [-0.018, -0.064, z], [0, -0.058, z], [0.018, -0.064, z], [0.034, -0.08, z]], 0.0055, 20);
  for (const i of [1, 2, 3]) {
    const r = 0.0188 * i;
    tube(left, bronzeHi, range(17).map((k): [number, number, number] => {
      const a = Math.PI + (k / 16) * Math.PI;
      return [Math.cos(a) * r, 0.061 + Math.sin(a) * r, z];
    }), 0.0045, 32);
  }
  for (const i of [-3, -2, -1, 0, 1, 2, 3]) mesh(left, bronzeHi, new THREE.SphereGeometry(0.0062, 10, 8), [i * 0.0188, 0.064, z]);

  const shulchan = b.part(partInfo('coin_shulchan_side',
    label('Shulchan Side', 'צד השולחן'),
    label('Shown ×20 · Ktav Ivri legend, worn', 'בהגדלה פי 20 · כתובת שחוקה בכתב עברי קדום'),
    label('The Shulchan with two stacks of Lechem HaPanim, inside the Ktav Ivri legend מתתיה כהן גדול, “Mattisyah Kohen Gadol”. The Hebrew uses the king’s own name and his office in the Beis HaMikdash.', 'השולחן ועליו שתי מערכות של לחם הפנים, וסביבו הכתובת ״מתתיה כהן גדול״ בכתב עברי קדום. הכתובת העברית נוקבת בשמו של המלך ובכהונתו במקדש.'),
    label('Shemos 25:23–30 · Menachos 11:5', 'שמות כ״ה, כ״ג–ל׳ · מנחות י״א, ה׳'), [0.12, 0.14, 0.08]));
  const right = at(shulchan, [0.19, 0.25, 0]);
  right.rotation.set(-0.08, -0.14, 0);
  struckCoin(b, right, {
    ...strike, seed: 57, legend: { line: STUDIO_INSCRIPTIONS.antigonus.shulchan, glyphs: KTAV_IVRI, rtl: true, sweep: 4.7 },
  });
  mesh(right, bronzeHi, ashlar([0.112, 0.013, 0.014], 0.003, 0, 0, 2), [0, 0.004, z]);
  for (const x of [-0.045, -0.016, 0.016, 0.045]) rod(right, bronzeHi, [x, -0.066, z], [x, 0.004, z], 0.0045, 0.0045, 8);
  for (const x of [-0.028, 0.028]) for (const k of range(6)) {
    mesh(right, bronzeHi, ashlar([0.036, 0.0088, 0.012], 0.003, 0, 0, 2), [x, 0.0158 + k * 0.0098, z]);
  }

  const plinth = b.part(partInfo('display_plinth',
    label('Dual Brass Coin Stand', 'מעמד פליז כפול'), label('Studio mount', 'מעמד הסטודיו'),
    label('Two copies of one coin, so that both sides can be seen together.', 'שני עותקים של מטבע אחד, כדי שאפשר יהיה לראות את שני צדיו יחד.'), displayAid, [0, 0, 0]));
  mesh(plinth, mount, ashlar([0.76, 0.048, 0.28], 0.009, 0, 0, 2), [0, 0.024, 0]);
  for (const x of [-0.19, 0.19]) rod(plinth, brass, [x, 0.048, 0], [x, 0.098, 0], 0.008, 0.011, 10);
  return { radius: 0.45, height: 0.43, camera: [0.06, 0.42, 1.2], target: [0, 0.32, 0] };
}

// ---------------------------------------------------------------------------
// 12 · Yehud & Yrslm Star-Stamped Jar Handles
// ---------------------------------------------------------------------------

/** The five points of the star, and the five gaps between them where the letters stand, in degrees anticlockwise from the right. */
const STAR_POINTS = [90, 162, 234, 306, 18] as const;
const STAR_GAPS = [54, 126, 198, 270, 342] as const;

function buildYehudHandles(b: ArchaeologyBuild): Layout {
  const clayTone: RGB = [0.76, 0.56, 0.42];
  const clay = b.stone(0xb38262, 0.88);
  const slate = b.stone(0x2f3137, 0.9);
  const brass = b.metal(0xc2a15b, 0.35, 0.86);

  const makeHandle = (id: string, en: string, he: string, x: number, isStar: boolean) => {
    const grp = b.part(partInfo(id, label(en, he), label('Enlarged ×2.5 · terracotta', 'מוגדל פי 2.5 · חרס'),
      label(isStar ? 'A five-pointed star with the five Ktav Ivri letters ירשלם standing between its points, one letter to each gap (Hasmonean administration). The centre of the star is empty.' : 'Circular stamp seal bearing יהד (Persian Yehud province administration). Zero portraits or owls.',
        isStar ? 'כוכב בן חמישה קודקודים, ובין קודקודיו חמש האותיות ירשלם בכתב עברי קדום, אות אחת בכל רווח (ימי החשמונאים). מרכז הכוכב ריק.' : 'טביעת חותם עגולה הנושאת את האותיות יהד (התקופה הפרסית). ללא דיוקנאות או סמלים אליליים.'),
      label('Ezra 5:8 · Lipschits & Vanderhooft', 'עזרא ה׳, ח׳ · ליפשיץ וונדרחופט'), [x * 0.35, 0.14, 0.06]));
    const h = at(grp, [x, 0.20, 0]);
    h.rotation.x = -0.22;
    mesh(h, clay, ashlar([0.16, 0.26, 0.065], 0.018, 0.008, isStar ? 9 : 4, 3));
    const c = new Carving(512, 512);
    const turn = (degrees: number, radius: number): [number, number] => [256 + Math.cos((degrees * Math.PI) / 180) * radius, 256 + Math.sin((degrees * Math.PI) / 180) * radius];
    c.path(range(65).map((i) => turn((i / 64) * 360, 243)), 7);
    if (isStar) {
      for (const i of range(5)) c.path([turn(STAR_POINTS[i]!, 224), turn(STAR_POINTS[(i + 2) % 5]!, 224)], 7);
      [...STUDIO_INSCRIPTIONS.yerushalem].forEach((letter, i) => {
        const [cx, cy] = turn(STAR_GAPS[i]!, 160);
        c.text([letter], { glyphs: KTAV_IVRI, rtl: true, margin: 0, aspect: 0.95, pen: 0.58, area: { x: cx - 50, y: cy - 50, w: 100, h: 100 }, seed: 33 });
      });
    } else {
      c.text(['יהד'], { glyphs: KTAV_IVRI, rtl: true, margin: 104, aspect: 1.0, pen: 0.5, tracking: 1.2, area: { x: 0, y: 0, w: 512, h: 512 }, seed: 19 });
    }
    // The seal pressed these lines into clay, so they stand up from the ground of the stamp.
    const mat = b.carved(c, { tone: limestoneTone(clayTone, isStar ? 33 : 19), groove: [0.88, 0.7, 0.55], raised: true }, 2.4);
    mesh(h, mat, new THREE.CircleGeometry(0.068, 40), [0, 0.02, 0.0335]);
  };
  makeHandle('handle_yehud', 'Yehud (“יהד”) Stamp Handle', 'ידית קנקן חתומה ״יהד״', -0.18, false);
  makeHandle('handle_yrslm', 'Jerusalem Star (“ירשלם”) Handle', 'ידית כוכב ״ירשלם״', 0.18, true);

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Conservation plinth holding both handles upright.', 'כן שימור התומך בשתי הידיות.'), displayAid, [0, 0, 0]));
  mesh(plinth, slate, ashlar([0.66, 0.048, 0.30], 0.008, 0, 0, 2), [0, 0.024, 0]);
  for (const x of [-0.18, 0.18]) rod(plinth, brass, [x, 0.048, 0], [x, 0.08, 0], 0.008, 0.01, 10);
  return { radius: 0.42, height: 0.38, camera: [0.1, 0.4, 1.0], target: [0, 0.26, 0] };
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
    label('True size about 20 mm · shown ×16', 'גודל מקורי כ־20 מ״מ · מוצג בהגדלה פי 16'),
    label('Circular stamped clay disc inscribed “דכא ליה” (pure unto Hashem) in square script, never bearing the full Divine Name.', 'דסקית חרס מוטבעת בכתובת ״דכא ליה״ (טהור לה׳) בכתב מרובע, ללא השם המפורש.'),
    label('Shekalim 5:3–5 · Reich & Shukron (2011)', 'שקלים ה׳, ג׳–ה׳ · רייך ושוקרון (2011)'), [0, 0.14, 0.08]));
  const h = at(seal, [0, 0.22, 0]);
  h.rotation.x = -0.25;
  const g = new THREE.CylinderGeometry(0.155, 0.165, 0.048, 36);
  g.rotateX(Math.PI / 2);
  mesh(h, clay, g);
  ring(h, clay, [0, 0, 0.024], 0.146, 0.014, 'z', 8, 36);
  const c = new Carving(256, 256);
  c.text(['דכא', 'ליה'], { glyphs: SQUARE_HEBREW, rtl: true, margin: 48, aspect: 1.0, pen: 0.45, tracking: 1.2, leading: 2.2, area: { x: 0, y: 0, w: 256, h: 256 }, seed: 55 });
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
    label('Keilim 10:1 · Mazar (1968)', 'כלים י׳, א׳ · מזר (1968)'), [-0.08, 0.14, 0.06]));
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
  const silver = b.metal(0xc8cbd0, 0.32, 0.88);
  const device = b.metal(0xb4b8be, 0.36, 0.86);
  const slate = b.stone(0x2d2f35, 0.9);
  const brass = b.metal(0xc2a15b, 0.34, 0.86);
  const strike = { flan: silver, uneven: 0.012, field: [0.6, 0.615, 0.645], relief: [0.93, 0.94, 0.96], roughness: 0.4, metalness: 0.78 } as const;
  const source = label('Shekalim 1:1 · Bechoros 50a', 'שקלים א׳, א׳ · בכורות נ׳ ע״א');
  // The half-shekel is about 19.5 mm across and the shekel about 22 mm. Both are shown ×14.
  const [HALF, SHEKEL] = [0.1365, 0.154];
  const [halfAt, shekelAt] = [{ y: 0.545, z: -0.07 }, { y: 0.232, z: 0.06 }];

  const place = (group: THREE.Group, x: number, spot: { y: number; z: number }) => {
    const holder = at(group, [x, spot.y, spot.z]);
    holder.rotation.x = -0.1;
    return holder;
  };
  const chaliceSide = (holder: THREE.Group, radius: number, seed: number, words: { chalice: string; year: string }, pearledRim: boolean) => {
    const z = struckCoin(b, holder, {
      ...strike, radius, thickness: radius * 0.24, seed,
      legend: { line: words.chalice, glyphs: KTAV_IVRI, rtl: true, sweep: 4.4 },
      inside: (c) => c.text([words.year], { glyphs: KTAV_IVRI, rtl: true, margin: 0, aspect: 1, pen: 0.52, tracking: 1.1, area: { x: 186, y: 306, w: 140, h: 82 } }),
    });
    const s = radius / 0.154;
    const cup = new THREE.LatheGeometry(([[0.0001, -0.083], [0.031, -0.083], [0.031, -0.077], [0.008, -0.07], [0.007, -0.056], [0.013, -0.052], [0.007, -0.047], [0.008, -0.036], [0.03, -0.022], [0.038, 0.004], [0.041, 0.018], [0.0001, 0.018]] as const)
      .map(([r, y]) => new THREE.Vector2(r, y)), 32);
    mesh(holder, device, cup.scale(s, s, s * 0.26), [0, 0, z]);
    const bead = (x: number, y: number, r: number) => mesh(holder, device, new THREE.SphereGeometry(r * s, 12, 8), [x * s, y * s, z]);
    for (const x of [-0.034, 0.034]) bead(x, -0.08, 0.0052);
    if (pearledRim) for (const k of range(7)) bead((k - 3) * 0.0132, 0.021, 0.0062);
    else {
      rod(holder, device, [-0.047 * s, 0.019 * s, z], [0.047 * s, 0.019 * s, z], 0.0042 * s, 0.0042 * s, 10);
      for (const x of [-0.06, 0.06]) bead(x, 0.006, 0.0058);
    }
  };
  const fruitSide = (holder: THREE.Group, radius: number, seed: number, line: string) => {
    const z = struckCoin(b, holder, {
      ...strike, radius, thickness: radius * 0.24, seed, legend: { line, glyphs: KTAV_IVRI, rtl: true, sweep: 4.9 },
    });
    const s = radius / 0.154;
    const p = (x: number, y: number): [number, number, number] => [x * s, y * s, z];
    rod(holder, device, p(0, -0.074), p(0, 0.03), 0.0045 * s, 0.0036 * s, 10);
    mesh(holder, device, new THREE.SphereGeometry(0.0078 * s, 12, 8), p(0, -0.078));
    for (const side of [-1, 1]) tube(holder, device, [p(0, -0.03), p(side * 0.024, -0.02), p(side * 0.04, 0.002)], 0.0036 * s, 12);
    for (const [x, y, lean] of [[-0.046, 0.016, 0.42], [0, 0.046, 0], [0.046, 0.016, -0.42]] as const) {
      const fruit = at(holder, p(x, y));
      fruit.rotation.z = lean;
      const body = new THREE.SphereGeometry(0.0168 * s, 18, 12).scale(1, 1, 0.55);
      mesh(fruit, device, body);
      for (const t of [-1, 0, 1]) rod(fruit, device, [t * 0.003 * s, 0.013 * s, 0], [t * 0.0088 * s, 0.027 * s, 0], 0.0034 * s, 0.0016 * s, 8);
    }
  };

  const year1 = STUDIO_INSCRIPTIONS.halfShekelYear1;
  chaliceSide(place(b.part(partInfo('half_shekel_year1_chalice',
    label('Half-Shekel, Year 1 · Chalice Side', 'חצי שקל, שנה א׳ · צד הגביע'),
    label('19–20 mm · shown ×14 · silver', '19–20 מ״מ · בהגדלה פי 14 · כסף'),
    label('Around the chalice: חצי השקל, “half of the shekel”. The א above it means Year 1. The chalice has a wide, smooth rim with a dot on each side.', 'סביב הגביע: ״חצי השקל״. האות א׳ שמעליו מציינת את שנה א׳. לגביע שפה רחבה וחלקה, ונקודה מכל צד.'),
    source, [-0.12, 0.16, 0.02])), -0.17, halfAt), HALF, 61, year1, false);
  fruitSide(place(b.part(partInfo('half_shekel_year1_pomegranates',
    label('Half-Shekel, Year 1 · Pomegranate Side', 'חצי שקל, שנה א׳ · צד הרימונים'),
    label('Legend ירשלם קדשה', 'הכתובת ״ירשלם קדשה״'),
    label('A stem with three pomegranates. The Year 1 coins use the short spelling ירשלם קדשה, “holy Jerusalem”.', 'ענף ובו שלושה רימונים. במטבעות שנה א׳ הכתיב קצר: ״ירשלם קדשה״.'),
    source, [0.12, 0.16, 0.02])), 0.17, halfAt), HALF, 63, year1.pomegranates);
  const year3 = STUDIO_INSCRIPTIONS.shekelYear3;
  chaliceSide(place(b.part(partInfo('shekel_year3_chalice',
    label('Shekel, Year 3 · Chalice Side', 'שקל, שנה ג׳ · צד הגביע'),
    label('22–22.5 mm · shown ×14 · silver', '22–22.5 מ״מ · בהגדלה פי 14 · כסף'),
    label('Around the chalice: שקל ישראל, “shekel of Yisrael”. The letters שג above it are short for שנת ג׳, Year 3. From Year 2 on, the rim of the chalice is a row of pearls.', 'סביב הגביע: ״שקל ישראל״. האותיות ״שג״ שמעליו הן קיצור של שנת ג׳. משנה ב׳ ואילך שפת הגביע היא שורת פנינים.'),
    source, [-0.12, 0.1, 0.12])), -0.17, shekelAt), SHEKEL, 67, year3, true);
  fruitSide(place(b.part(partInfo('shekel_year3_pomegranates',
    label('Shekel, Year 3 · Pomegranate Side', 'שקל, שנה ג׳ · צד הרימונים'),
    label('Legend ירושלים הקדושה', 'הכתובת ״ירושלים הקדושה״'),
    label('The same three pomegranates, now with the full spelling ירושלים הקדושה, “Jerusalem the Holy”.', 'אותם שלושה רימונים, וכאן בכתיב מלא: ״ירושלים הקדושה״.'),
    source, [0.12, 0.1, 0.12])), 0.17, shekelAt), SHEKEL, 71, year3.pomegranates);

  const plinth = b.part(partInfo('display_plinth',
    label('Stepped Coin Stand', 'מעמד מדורג למטבעות'), label('Studio mount', 'מעמד הסטודיו'),
    label('Two copies of each coin, so that both sides can be seen together. Year 1 is above and Year 3 is below.', 'שני עותקים של כל מטבע, כדי שאפשר יהיה לראות את שני צדיו יחד. שנה א׳ למעלה ושנה ג׳ למטה.'), displayAid, [0.845, 0, 0]));
  mesh(plinth, slate, ashlar([0.74, 0.048, 0.34], 0.009, 0, 0, 2), [0, 0.024, 0]);
  mesh(plinth, slate, ashlar([0.74, 0.345, 0.09], 0.009, 0, 0, 2), [0, 0.048 + 0.1725, -0.08]);
  for (const x of [-0.17, 0.17]) {
    rod(plinth, brass, [x, 0.048, 0.06], [x, 0.084, 0.06], 0.008, 0.011, 10);
    rod(plinth, brass, [x, 0.39, -0.07], [x, 0.414, -0.07], 0.008, 0.011, 10);
  }
  return { radius: 0.5, height: 0.7, camera: [0.08, 0.6, 1.42], target: [0, 0.5, 0] };
}

// ---------------------------------------------------------------------------
// 17 · Ophel Miniature Limestone Sundial
// ---------------------------------------------------------------------------

/** Where the shadow of the pointer's tip falls at each hour of a day split into twelve, seen from Jerusalem. */
function sundialHourLines(): THREE.Vector3[][] {
  const latitude = (31.78 * Math.PI) / 180;
  return range(11).map((k) => range(25).flatMap((i) => {
    const season = ((-23.44 + (46.88 * i) / 24) * Math.PI) / 180;
    const sunrise = Math.acos(-Math.tan(latitude) * Math.tan(season));
    const hour = sunrise * ((k + 1) / 6 - 1);
    // The dial faces south, so +z is south and +x is east.
    const sun = new THREE.Vector3(
      -Math.cos(season) * Math.sin(hour),
      Math.sin(latitude) * Math.sin(season) + Math.cos(latitude) * Math.cos(season) * Math.cos(hour),
      Math.sin(latitude) * Math.cos(season) * Math.cos(hour) - Math.cos(latitude) * Math.sin(season),
    );
    return sun.z > 0.02 ? [sun.negate()] : [];
  }));
}

/** A block with narrow chamfers and a quarter of a sphere cut from its upper front edge. The recess is a separate geometry. */
function sundialBlock(w: number, h: number, d: number, radius: number, c: number): { block: THREE.BufferGeometry; recess: THREE.BufferGeometry } {
  const [hx, hz] = [w / 2, d / 2];
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  /** A flat polygon that faces `out`, fanned from its first corner. */
  const fan = (out: readonly [number, number, number], corners: readonly (readonly [number, number, number])[]) => {
    const base = position.length / 3;
    const [p, q, r] = [corners[0]!, corners[1]!, corners[2]!].map((v) => new THREE.Vector3(...v)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const forward = q.clone().sub(p).cross(r.clone().sub(p)).dot(new THREE.Vector3(...out)) > 0;
    for (const v of corners) {
      position.push(...v);
      uv.push(v[0] / w + 0.5, (Math.abs(out[1]) > 0.9 ? v[2] : v[1]) / h);
    }
    for (let i = 1; i + 1 < corners.length; i++) index.push(base, base + (forward ? i : i + 1), base + (forward ? i + 1 : i));
  };
  const [ix, iz, top] = [hx - c, hz - c, h - c];
  const mouth = Math.sqrt(radius * radius - c * c);
  fan([0, 0, -1], [[-ix, c, -hz], [ix, c, -hz], [ix, top, -hz], [-ix, top, -hz]]);
  fan([0, -1, 0], [[-ix, 0, -iz], [ix, 0, -iz], [ix, 0, iz], [-ix, 0, iz]]);
  for (const s of [-1, 1] as const) {
    fan([s, 0, 0], [[s * hx, c, -iz], [s * hx, c, iz], [s * hx, top, iz], [s * hx, top, -iz]]);
    for (const e of [-1, 1] as const) {
      fan([s, 0, e], [[s * hx, c, e * iz], [s * ix, c, e * hz], [s * ix, top, e * hz], [s * hx, top, e * iz]]);
      fan([s, -1, e], [[s * hx, c, e * iz], [s * ix, c, e * hz], [s * ix, 0, e * iz]]);
      fan([s, 1, e], [[s * hx, top, e * iz], [s * ix, top, e * hz], [s * ix, h, e * iz]]);
    }
    fan([s, -1, 0], [[s * hx, c, -iz], [s * hx, c, iz], [s * ix, 0, iz], [s * ix, 0, -iz]]);
    fan([s, 1, 0], [[s * hx, top, -iz], [s * hx, top, iz], [s * ix, h, iz], [s * ix, h, -iz]]);
    fan([0, 1, 1], [[s * mouth, top, hz], [s * ix, top, hz], [s * ix, h, iz], [s * mouth, h, iz]]);
  }
  fan([0, 1, -1], [[-ix, top, -hz], [ix, top, -hz], [ix, h, -iz], [-ix, h, -iz]]);
  fan([0, -1, 1], [[-ix, c, hz], [ix, c, hz], [ix, 0, iz], [-ix, 0, iz]]);
  fan([0, -1, -1], [[-ix, c, -hz], [ix, c, -hz], [ix, 0, -iz], [-ix, 0, -iz]]);
  // The front and the top each lose a half circle; quads run from the curve to the far edge.
  const start = Math.asin(c / radius);
  const curve = range(49).map((i): Point2 => {
    const a = start + (i / 48) * (Math.PI - 2 * start);
    return [Math.cos(a) * radius, Math.sin(a) * radius];
  });
  for (const s of [-1, 1] as const) {
    fan([0, 0, 1], [[s * ix, c, hz], [s * ix, top, hz], [s * mouth, top, hz], [s * mouth, c, hz]]);
    fan([0, 1, 0], [[s * ix, h, -iz], [s * ix, h, iz], [s * mouth, h, iz], [s * mouth, h, -iz]]);
  }
  for (let i = 0; i + 1 < curve.length; i++) {
    const [[x0, r0], [x1, r1]] = [curve[i]!, curve[i + 1]!];
    fan([0, 0, 1], [[x0, h - r0, hz], [x1, h - r1, hz], [x1, c, hz], [x0, c, hz]]);
    fan([0, 1, 0], [[x0, h, hz - r0], [x1, h, hz - r1], [x1, h, -iz], [x0, h, -iz]]);
  }
  const block = indexedGeometry(position, uv, index);

  const [across, down] = [64, 32];
  const [bowl, bowlUv, bowlIndex]: [number[], number[], number[]] = [[], [], []];
  const normal: number[] = [];
  for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
    const tilt = ((j / down) * Math.PI) / 2;
    const edge = Math.asin(c / (radius * (Math.sin(tilt) + Math.cos(tilt))));
    const a = edge + (i / across) * (Math.PI - 2 * edge);
    const way = new THREE.Vector3(Math.cos(a), -Math.sin(a) * Math.sin(tilt), -Math.sin(a) * Math.cos(tilt));
    bowl.push(way.x * radius, h + way.y * radius, hz + way.z * radius);
    normal.push(-way.x, -way.y, -way.z);
    bowlUv.push(...dialPoint(way));
  }
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const k = j * (across + 1) + i;
    bowlIndex.push(k, k + 1, k + across + 2, k, k + across + 2, k + across + 1);
  }
  const recess = indexedGeometry(bowl, bowlUv, bowlIndex);
  recess.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return { block, recess };
}

/** Flatten a direction inside the hollow of the dial to a point on its map, at true distance from the middle of the hollow. */
function dialPoint(way: THREE.Vector3): [number, number] {
  const away = Math.acos(Math.min(1, Math.max(-1, -(way.y + way.z) * Math.SQRT1_2)));
  const [x, y] = [way.x, (way.y - way.z) * Math.SQRT1_2];
  const k = away / Math.max(1e-6, Math.hypot(x, y)) / Math.PI;
  return [0.5 + x * k, 0.5 + y * k];
}

function buildSundial(b: ArchaeologyBuild): Layout {
  const stoneTone: RGB = [0.9, 0.855, 0.765];
  const stone = b.stone(0xe2d6be, 0.86);
  const bronze = b.metal(0x9a7542, 0.42, 0.86);
  const brass = b.metal(0xc2a15b, 0.36, 0.86);
  const slate = b.stone(0x313338, 0.9);
  // About 5 × 5 cm, shown ×8. The depth and the size of the hollow are illustrative.
  const SCALE = 8;
  const [W, H, D, R] = [0.05 * SCALE, 0.05 * SCALE, 0.26, 0.165];
  const y0 = 0.045;
  const cut: RGB = [0.3, 0.23, 0.15];
  const source = label('Tamid 3:2 · Mazar (Ophel, 1972)', 'תמיד ג׳, ב׳ · מזר (העופל, 1972)');
  const { block, recess } = sundialBlock(W, H, D, R, 0.006);

  const body = b.part(partInfo('sundial_block',
    label('Miniature Limestone Block', 'גוש אבן גיר זעיר'),
    label('True size about 5 × 5 cm · shown ×8', 'גודל מקורי כ־5 × 5 ס״מ · מוצג בהגדלה פי 8'),
    label('A pocket-sized block of limestone, about as high as it is wide. Its upper front edge is hollowed out for the dial. The depth of the block and the two small rosettes are illustrative.', 'גוש אבן גיר קטן שגובהו כרוחבו בקירוב. קצהו הקדמי העליון חלול לצורך השעון. עומק הגוש ושתי השושנות הקטנות להמחשה.'),
    source, [0, 0.14, 0]));
  mesh(body, stone, block, [0, y0, 0]);
  const border = new Carving(512, 160);
  for (const x of [74, 438]) border.rosette(x, 80, 50, 3.4);
  mesh(body, b.carved(border, { tone: limestoneTone(stoneTone, 73), groove: cut, feather: true }, 2.2), face(0.375, 0.117), [0, y0 + 0.07, D / 2 + 0.0008]);

  const dial = b.part(partInfo('hour_line_dial',
    label('Hollow Dial with Hour Lines', 'חלל השעון וקווי השעות'),
    label('11 lines · day of twelve hours', '11 קווים · יום בן שתים־עשרה שעות'),
    label('Eleven cut lines divide the daylight into twelve hours, which grow longer in summer and shorter in winter. The lines here were calculated for Jerusalem, as the real dial was.', 'אחד־עשר קווים חרוטים מחלקים את אור היום לשתים־עשרה שעות, המתארכות בקיץ ומתקצרות בחורף. הקווים כאן חושבו לפי קו הרוחב של ירושלים, שלפיו נעשה גם השעון המקורי.'),
    source, [0, 0.44, 0.12]));
  const lines = new Carving(512, 512);
  for (const line of sundialHourLines()) {
    lines.path(line.map((way): Point2 => {
      const [u, v] = dialPoint(way);
      return [u * 512, v * 512];
    }), 3.6);
  }
  mesh(dial, b.carved(lines, { tone: limestoneTone(stoneTone, 79), groove: cut }, 2.2), recess, [0, y0, 0]);

  const back = b.part(partInfo('incised_menorah_back',
    label('Seven-Branched Menorah on the Back', 'מנורה בת שבעה קנים בגב השעון'),
    label('Incised on the rear face', 'חרוטה בצד האחורי'),
    label('A seven-branched Menorah cut into the back while the Beis HaMikdash still stood. It is a historical witness only: it does not decide the halachic dispute whether the branches were curved or straight, and the drawing here is illustrative. Two hollows in the back show that the dial was once fastened in place.', 'מנורה בת שבעה קנים שנחרטה בגב האבן בזמן שבית המקדש עמד על תלו. זו עדות היסטורית בלבד: אין בה הכרעה במחלוקת ההלכתית אם הקנים היו עגולים או ישרים, והציור כאן להמחשה. שני שקעים בגב מראים שהשעון היה קבוע במקומו.'),
    label('Menachos 28b · Rambam, Beis HaBechirah 3:10', 'מנחות כ״ח ע״ב · רמב״ם, בית הבחירה ג׳, י׳'), [0, 0.1, -0.2]));
  const menorah = new Carving(512, 512);
  const [top, stemFoot] = [410, 118];
  menorah.path([[256, stemFoot], [256, top]], 7);
  for (const i of [1, 2, 3]) {
    const r = 46 * i;
    menorah.path(range(33).map((k): Point2 => {
      const a = Math.PI + (k / 32) * Math.PI;
      return [256 + Math.cos(a) * r, top - 40 + Math.sin(a) * r];
    }), 6.5);
    for (const s of [-1, 1]) menorah.path([[256 + s * r, top - 40], [256 + s * r, top]], 6.5);
  }
  for (const i of range(7)) menorah.dot(256 + (i - 3) * 46, top + 14, 6.5);
  menorah.path([[256, stemFoot + 34], [204, 82], [308, 82], [256, stemFoot + 34]], 6.5);
  for (const x of [70, 442]) menorah.dot(x, 92, 17);
  const rear = mesh(back, b.carved(menorah, { tone: limestoneTone(stoneTone, 83), groove: cut, feather: true }, 2.4), face(0.385, 0.385), [0, y0 + H / 2, -D / 2 - 0.0008]);
  rear.rotation.y = Math.PI;

  const gnomon = b.part(partInfo('bronze_gnomon',
    label('Pointer (Modern Restoration)', 'מחוג (השלמה חדשה)'),
    label('Tip at the centre of the hollow', 'חודו במרכז החלל'),
    label('The original pointer is lost. This rod is a modern restoration: the shadow of its tip moves across the hour lines through the day.', 'המחוג המקורי אבד. מוט זה הוא השלמה חדשה: צל חודו נע על פני קווי השעות במשך היום.'),
    label('Melachim II 20:11 · Archaeological Context', 'מלכים ב׳ כ׳, י״א · הקשר ארכאולוגי'), [0, 0.24, 0.14]));
  rod(gnomon, bronze, [0, y0 + H + 0.001, D / 2 - R - 0.012], [0, y0 + H + 0.001, D / 2], 0.0062, 0.0022, 12);

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth & 1 cm Bar', 'כן תצוגה וסרגל של ס״מ אחד'), label('Studio mount', 'מעמד הסטודיו'),
    label('Low slate pedestal, open at the back. The small bar is one centimetre at the scale of the find.', 'כן צפחה נמוך, פתוח מאחור. הסרגל הקטן הוא סנטימטר אחד בקנה המידה של הממצא.'), displayAid, [0, 0, 0]));
  mesh(plinth, slate, ashlar([0.52, y0, 0.4], 0.009, 0, 0, 2), [0, y0 / 2, 0]);
  scaleBar(plinth, brass, SCALE, y0 + 0.006, 0.17);
  return { radius: 0.38, height: 0.46, camera: [0.32, 0.74, 1.06], target: [0, 0.32, 0] };
}

// ---------------------------------------------------------------------------
// 18 · Nikanor of Alexandria Limestone Ossuary (1:1)
// ---------------------------------------------------------------------------

function buildNikanorOssuary(b: ArchaeologyBuild): Layout {
  const stoneTone: RGB = [0.89, 0.84, 0.74];
  const stone = b.stone(0xdfd2b8, 0.86);
  const trim = b.stone(0xd2c4a8, 0.9);
  const slate = b.stone(0x2f3136, 0.9);
  const y0 = 0.06;
  // 78 cm long, 28 cm wide and 31 cm high, with the feet.
  const [L, D, H, foot] = [0.78, 0.28, 0.31, 0.03];
  const middle = y0 + foot + (H - foot) / 2;
  const cut: RGB = [0.34, 0.28, 0.2];

  const chest = b.part(partInfo('ossuary_chest',
    label('Carved Limestone Chest', 'תיבת הגלוסקמה המגולפת'),
    label('78 × 28 × 31 cm · true size', '78 × 28 × 31 ס״מ · גודל מקורי'),
    label('A Jerusalem limestone chest on four low feet. Two six-petalled rosettes, drawn with a compass, stand in frames on its long side. The layout of the carving is illustrative.', 'תיבת אבן גיר ירושלמית על ארבע רגליים נמוכות. בצדה הארוך שתי שושנות בנות שישה עלים, מצוירות במחוגה, בתוך מסגרות. סידור הגילוף להמחשה.'),
    label('Yoma 38a · Middos 2:3', 'יומא ל״ח ע״א · מדות ב׳, ג׳'), [0, 0.08, -0.10]));
  for (const fx of [-1, 1]) for (const fz of [-1, 1]) {
    mesh(chest, stone, ashlar([0.075, foot + 0.006, 0.06], 0.004, 0, 0, 2), [fx * (L / 2 - 0.0395), y0 + (foot + 0.006) / 2, fz * (D / 2 - 0.032)]);
  }
  mesh(chest, stone, ashlar([L, H - foot, D], 0.006, 0.003, 83, 3), [0, middle, 0]);
  const front = new Carving(768, 272);
  for (const [x0, x1] of [[20, 374], [394, 748]] as const) {
    const [low, high] = [20, 252];
    for (const inset of [0, 22]) {
      const [l, r, d, u] = [x0 + inset, x1 - inset, low + inset, high - inset];
      front.path([[l, d], [r, d], [r, u], [l, u], [l, d]], 2.8);
    }
    // The zigzag of a chip-carver between the two frames.
    const zigzag = (from: Point2, to: Point2, teeth: number, nx: number, ny: number) => front.path(range(teeth * 2 + 1).map((i): Point2 => {
      const t = i / (teeth * 2);
      const out = i % 2 ? 16 : 0;
      return [from[0] + (to[0] - from[0]) * t + nx * out, from[1] + (to[1] - from[1]) * t + ny * out];
    }), 2.4);
    zigzag([x0 + 22, low + 3], [x1 - 22, low + 3], 14, 0, 1);
    zigzag([x0 + 22, high - 19], [x1 - 22, high - 19], 14, 0, 1);
    zigzag([x0 + 3, low + 22], [x0 + 3, high - 22], 9, 1, 0);
    zigzag([x1 - 19, low + 22], [x1 - 19, high - 22], 9, 1, 0);
    const cx = (x0 + x1) / 2;
    front.rosette(cx, 136, 82, 3.6);
    front.path(range(49).map((i): Point2 => [cx + Math.cos((i / 48) * tau) * 89, 136 + Math.sin((i / 48) * tau) * 89]), 2.4);
  }
  mesh(chest, b.carved(front, { tone: limestoneTone(stoneTone, 83), groove: cut, feather: true }, 2.2), face(0.762, 0.27), [0, middle, D / 2 + 0.0008]);

  const lid = b.part(partInfo('vaulted_lid',
    label('Vaulted Limestone Lid', 'מכסה אבן קמור'),
    label('Barrel-arched profile (illustrative)', 'חתך קמרון גלילי (להמחשה)'),
    label('A low vaulted lid that rests on the upper edge of the chest. The chest’s published size does not include it.', 'מכסה קמור נמוך המונח על שפת התיבה. הוא אינו כלול במידות התיבה שפורסמו.'),
    label('Mount Scopus (1902)', 'הר הצופים (1902)'), [0, 0.24, 0]));
  const [halfLid, rise, bevel] = [D / 2 - 0.004, 0.05, 0.004];
  const arc = (halfLid * halfLid + rise * rise) / (2 * rise);
  const spring = Math.asin((arc - rise) / arc);
  const lidShape = new THREE.Shape();
  lidShape.moveTo(-halfLid, 0);
  lidShape.lineTo(halfLid, 0);
  lidShape.absarc(0, rise - arc, arc, spring, Math.PI - spring, false);
  const lidGeo = new THREE.ExtrudeGeometry(lidShape, { depth: L - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 28 });
  lidGeo.rotateY(Math.PI / 2);
  mesh(lid, trim, lidGeo, [-L / 2 + bevel, y0 + H + bevel, 0]);

  const inscription = b.part(partInfo('bilingual_inscription',
    label('Greek & Hebrew Inscription', 'כתובת ביוונית ובעברית'),
    label('Three lines of Greek, one of Hebrew', 'שלוש שורות ביוונית ואחת בעברית'),
    label('ΟΣΤΑ ΤΩΝ ΤΟΥ ΝΕΙΚΑ / ΝΟΡΟΣ ΑΛΕΞΑΝΔΡΕΩΣ / ΠΟΙΗΣΑΝΤΟΣ ΤΑΣ ΘΥΡΑΣ, “bones of the family of Nikanor the Alexandrian, who made the doors”, and below it in Hebrew נקנר אלכסא. The second name may be Alexas, or short for “the Alexandrian”. The letter shapes, with a rounded sigma at the ends of words, are illustrative.', 'שלוש שורות ביוונית: ״עצמות בני ניקנור האלכסנדרוני, שעשה את הדלתות״, ומתחתיהן בעברית: ״נקנר אלכסא״. השם השני יכול להיות אלכסא או קיצור של ״אלכסנדרוני״. צורות האותיות להמחשה.'),
    label('Yoma 38a · Middos 2:3', 'יומא ל״ח ע״א · מדות ב׳, ג׳'), [0.22, 0.12, 0]));
  const panel = new Carving(832, 800);
  panel.text(STUDIO_INSCRIPTIONS.nikanorGreek.map((line) => line.replace(/Σ(?= |$)/g, 'Ϲ')), {
    glyphs: GREEK, rtl: false, margin: 30, aspect: 1.35, pen: 0.42, tracking: 1.15, leading: 2.6, area: { x: 0, y: 330, w: 832, h: 440 }, seed: 89,
  });
  panel.text(STUDIO_INSCRIPTIONS.nikanorHebrew, {
    glyphs: SQUARE_HEBREW, rtl: true, margin: 30, aspect: 1.1, pen: 0.4, tracking: 1.3, area: { x: 116, y: 80, w: 600, h: 230 }, seed: 91,
  });
  const end = mesh(inscription, b.carved(panel, { tone: limestoneTone(stoneTone, 89), groove: [0.24, 0.18, 0.12], feather: true }, 2.2), face(0.27, 0.26), [L / 2 + 0.0008, middle, 0]);
  end.rotation.y = Math.PI / 2;

  const plinth = b.part(partInfo('display_plinth',
    label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    label('Slate museum plinth.', 'כן מוזיאלי מצפחה.'), displayAid, [0, 0, 0]));
  mesh(plinth, slate, ashlar([0.94, y0, 0.42], 0.01, 0, 0, 2), [0, y0 / 2, 0]);
  return { radius: 0.56, height: 0.44, camera: [1.02, 0.46, 0.92], target: [0.06, 0.21, 0] };
}

// The same slate support for the four epigraphic exhibits. Let the find sit just
// inside the surface so that a flat underside never coincides with the slate.
const standHeight = 0.04;
const seat = standHeight - 0.0004;
function inscriptionStand(b: ArchaeologyBuild, width: number, depth: number, scale = 1): void {
  const stand = b.part(partInfo('display_plinth', label('Display Plinth', 'כן תצוגה'), label('Studio mount', 'מעמד הסטודיו'),
    scale === 1 ? label('Slate support for the stone.', 'כן צפחה לאבן.')
      : label('The brass bar represents one centimetre at the scale of the find.', 'פס הפליז מייצג סנטימטר אחד בקנה המידה של הממצא.'),
    displayAid, [0, 0, 0]));
  mesh(stand, b.stone(0x323439), ashlar([width, standHeight, depth], 0.008, 0, 0, 2), [0, standHeight / 2, 0]);
  if (scale !== 1) scaleBar(stand, b.metal(0xd2ab64, 0.36), scale, standHeight + 0.004, depth / 2 - 0.035);
}

// 19 · Pritchard, el-Jib. Sweep a flattened clay strap with two uneven breaks.
// Its inscription is part of the UVs on the curved surface, with the seam at the back.
function buildGivonHandle(b: ArchaeologyBuild): Layout {
  const meta = MORE_ARCHAEOLOGY_KEILIM_META.givon_jar_handle;
  const scale = 6;
  const [half, radius] = [0.035 * scale, 0.017 * scale];
  const strap = b.part(partInfo('inscribed_handle', label('The name Givon', 'השם גבעון'), meta.measure,
    label('Penn 60-13-136 preserves בען גדר. The restored initial gimel gives גבען גדר, a reading known from the series. The meaning of the second word is debated.',
      'בידית 60-13-136 נשתמר ״בען גדר״. בהשלמת הגימ״ל הראשונה מתקבל ״גבען גדר״, נוסח המוכר מסדרת הידיות. פירוש המילה השנייה שנוי במחלוקת.'),
    meta.citation, [0, 0.1, 0]));
  const ends = b.part(partInfo('broken_ends', label('Fractured pottery', 'שברי החרס'), label('Comparative scale', 'קנה מידה להשוואה'),
    label('The length and width follow Penn 60-13-65, another handle from the pool fill. The broken edges, thickness and curvature are illustrative.',
      'האורך והרוחב על פי ידית אחרת ממילוי הבריכה, 60-13-65 במוזיאון פן. השברים, העובי והקימור להמחשה.'),
    label('Penn Museum · 60-13-65', 'מוזיאון פן · 60-13-65'), [0, 0.1, 0]));
  const [along, around] = [48, 64];
  const pos: number[] = [], uv: number[] = [], indices: number[] = [];
  const section = (u: number, v: number) => {
    const a = (v - 0.5) * tau;
    const [sy, cz] = [Math.sin(a), Math.cos(a)];
    const grit = fbm2(sy * 6 + 7 * u, cz * 5, 39);
    const x = half * u * (1 - (0.031 + 0.022 * grit + 0.014 * sy) * u ** 6);
    const width = radius * (0.94 + u * u * 0.06 + 0.006 * grit);
    const z = 0.048 * cz * (1 + grit * 0.025) + 0.092 * (0.5 - u * u) - 0.004 * Math.exp(-sy * sy * 38);
    return [x, seat + radius + sy * width, z] as const;
  };
  for (let i = 0; i <= along; i++) for (let j = 0; j <= around; j++) {
    pos.push(...section(2 * i / along - 1, j / around));
    uv.push(i / along, j / around);
    if (i === along || j === around) continue;
    const a = i * (around + 1) + j, c = a + around + 1;
    indices.push(a, c, a + 1, a + 1, c, c + 1);
  }
  const text = new Carving(896, 896);
  text.text(STUDIO_INSCRIPTIONS.givon, { glyphs: KTAV_IVRI, rtl: true, margin: 12, aspect: 0.92, tracking: 1.7, pen: 0.36,
    area: { x: 82, y: 335, w: 732, h: 226 } });
  const surface = indexedGeometry(pos, uv, indices);
  // The UVs wrap from 1 to 0 at the back. Both copies of each vertex share
  // one normal so grazing light passes smoothly over the clay.
  const normals = surface.getAttribute('normal');
  const seam = new THREE.Vector3(), other = new THREE.Vector3();
  for (let i = 0; i <= along; i++) {
    const start = i * (around + 1), end = start + around;
    seam.fromBufferAttribute(normals, start).add(other.fromBufferAttribute(normals, end)).normalize();
    normals.setXYZ(start, seam.x, seam.y, seam.z);
    normals.setXYZ(end, seam.x, seam.y, seam.z);
  }
  mesh(strap, b.carved(text, { tone: limestoneTone([0.76, 0.49, 0.34], 13), groove: [0.28, 0.13, 0.06] }, 1.6), surface);
  const core = b.stone(0xa86e4e, 0.97);
  for (const side of [-1, 1]) {
    const vertices = [half * 0.96 * side, seat + radius, -0.046], tex = [0.5, 0.5], faces: number[] = [];
    for (let i = 0; i < around; i++) {
      vertices.push(...section(side, i / around));
      tex.push(i / around, 1);
      const next = (i + 1) % around + 1;
      if (side < 0) faces.push(0, i + 1, next);
      else faces.push(0, next, i + 1);
    }
    mesh(ends, core, indexedGeometry(vertices, tex, faces));
  }
  inscriptionStand(b, 0.52, 0.32, scale);
  return { radius: 0.32, height: 0.25, camera: [0.21, 0.33, 0.79], target: [0, 0.126, 0] };
}

/** A hollow, bevelled rectangular rim, open on both faces. */
function stoneRim(width: number, height: number, insideW: number, insideH: number, depth: number, bevel: number): THREE.ExtrudeGeometry {
  const corners = (w: number, h: number) => [
    new THREE.Vector2(-w, -h), new THREE.Vector2(w, -h), new THREE.Vector2(w, h), new THREE.Vector2(-w, h),
  ];
  const shape = new THREE.Shape(corners(width / 2 - bevel, height / 2 - bevel));
  shape.holes.push(new THREE.Path(corners(insideW / 2 + bevel, insideH / 2 + bevel).reverse()));
  return new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 })
    .translate(0, 0, bevel);
}

// 20 · CIIP I.1, 54. The long walls rise above the ends to guide the sliding
// cover. Feet, cover and walls together occupy the recorded 33 cm height.
function buildSimonOssuary(b: ArchaeologyBuild): Layout {
  const meta = MORE_ARCHAEOLOGY_KEILIM_META.simon_builder_ossuary;
  const [w, h, d] = [0.59, 0.33, 0.28];
  const [footH, lidH, railH, wall] = [0.026, 0.024, 0.014, 0.023];
  const base = seat + footH, chestH = h - lidH - footH;
  const sill = base + chestH;
  const chest = b.part(partInfo('limestone_chest', label('Limestone chest', 'תיבת אבן גיר'), meta.measure,
    label('Vassilios Tzaferis excavated the chest in 1968 at Giv’at HaMivtar. Four short feet support it. Incised lines frame the polished sides. Foot height and the thickness of the walls and lid are illustrative.',
      'וסיליוס צפייריס חשף את התיבה בשנת 1968 בגבעת המבתר. היא ניצבת על ארבע רגליים קצרות. קווים חרותים מקיפים את הדפנות המלוטשות. גובה הרגליים ועובי הדפנות והמכסה להמחשה.'), meta.citation, [0, 0.06, 0]));
  const stone = b.stone(0xddcdb0, 0.79);
  mesh(chest, stone, stoneRim(w, d, w - 0.052, d - 0.052, chestH, 0.004).rotateX(-Math.PI / 2), [0, base, 0]);
  mesh(chest, stone, ashlar([w - 0.046, 0.022, d - 0.046], 0.002, 0, 0, 1), [0, base + 0.012, 0]);
  for (const side of [-1, 1]) {
    mesh(chest, stone, ashlar([w - 0.002, railH + 0.006, wall], 0.003, 0.0004, 104 + side, 2),
      [0, sill + railH / 2 - 0.003, side * (d / 2 - wall / 2 - 0.0005)]);
    for (const end of [-1, 1]) {
      mesh(chest, stone, ashlar([0.055, footH + 0.005, 0.046], 0.006, 0.001, 106 + side + 2 * end, 2),
        [end * (w / 2 - 0.03), seat + (footH + 0.005) / 2, side * (d / 2 - 0.025)]);
    }
  }
  const lid = b.part(partInfo('flat_lid', label('Flat sliding lid', 'מכסה שטוח מחליק'), label('Limestone', 'אבן גיר'),
    label('The lid slides lengthwise between the two raised walls. Open the exploded view to see inside.',
      'המכסה מחליק לאורך התיבה בין שתי הדפנות המוגבהות. בתצוגת הפירוק אפשר לראות את חלל התיבה.'), meta.citation, [0.22, 0.10, 0]));
  mesh(lid, stone, ashlar([w - 0.003, lidH + 0.0005, d - 2 * wall - 0.005], 0.005, 0.0008, 109, 3), [0, sill + lidH / 2 - 0.00025, 0]);
  const long = b.part(partInfo('long_inscription', label('Long side · one line', 'הדופן הארוכה · שורה אחת'),
    label('23 cm · letters 1–2 cm high', '23 ס״מ · גובה האותיות 1–2 ס״מ'),
    label('סמונ בנה הכלה. Simon’s name ends with the ordinary nun, even at the end of the word.', '״סמונ בנה הכלה״. בשם שמעון נכתבה נו״ן כפופה גם בסוף המילה.'),
    meta.citation, [0, 0.06, 0.16]));
  const end = b.part(partInfo('end_inscription', label('Right end · two lines', 'דופן ימין · שתי שורות'),
    label('20 cm · letters 2–4 cm high', '20 ס״מ · גובה האותיות 2–4 ס״מ'),
    label('סמונ / בנא הכלה. Here “builder” ends in aleph. Both inscriptions give the same occupation.', '״סמונ / בנא הכלה״. כאן נכתבה המילה ״בנא״ באל״ף. שתי הכתובות מציינות אותו מקצוע.'),
    meta.citation, [0.16, 0.06, 0]));
  for (const side of [0, 1, 2, 3]) {
    const isEnd = side % 2 === 1;
    const width = (isEnd ? d : w) - 0.01;
    const field = new Carving(Math.round(width * 2048), Math.round((chestH - 0.01) * 2048));
    const [r, top] = [field.w - 26, field.h - 26];
    field.path([[26, 26], [r, 26], [r, top], [26, top], [26, 26]], 2.4);
    if (side < 2) {
      const span = (isEnd ? 0.2 : 0.23) * 2048;
      field.text(isEnd ? STUDIO_INSCRIPTIONS.simonEnd : STUDIO_INSCRIPTIONS.simonLong, {
        glyphs: SQUARE_HEBREW, rtl: true, margin: 0, tracking: 1.4, aspect: isEnd ? 0.91 : 0.69, pen: 0.34,
        area: { x: (field.w - span) / 2, y: field.h * 0.45, w: span, h: isEnd ? 230 : 90 },
      });
    }
    const mat = b.carved(field, { tone: limestoneTone([0.87, 0.8, 0.69], 101 + side), groove: [0.27, 0.21, 0.14], feather: true }, 1.6);
    const offset = ((isEnd ? w : d) / 2 + 0.0006) * (side < 2 ? 1 : -1);
    const panel = mesh(side === 0 ? long : side === 1 ? end : chest, mat, face(width, chestH - 0.01),
      [isEnd ? offset : 0, base + chestH / 2, isEnd ? 0 : offset]);
    panel.rotation.y = side * Math.PI / 2;
  }
  inscriptionStand(b, 0.71, 0.39);
  return { radius: 0.42, height: 0.37, camera: [0.64, 0.47, 0.98], target: [0, 0.2, 0] };
}

// 21 · WSS 470 and E. Mazar, Preliminary Report (2007), pp. 67–69.
// The stamp sank into the clay. Its incised lettering stands proud on the impression.
function buildOfficialsBullae(b: ArchaeologyBuild): Layout {
  const scale = 24;
  const gemaryahu = b.part(partInfo('gemaryahu', label('Gemaryahu son of Shaphan', 'גמריהו בן שפן'),
    label('Seal impression 9.5 × 6.5 mm · ×24', 'טביעת חותם 9.5 על 6.5 מ״מ · פי 24'),
    label('⁧לגמריהו / [בן] שפן⁩. The beginning of the second line is lost. Two ruled lines separate the registers. Yigal Shiloh found this sealing in the House of Bullae in 1982.',
      '״לגמריהו / [בן] שפן״. תחילת השורה השנייה חסרה. קו כפול מפריד בין השורות. יגאל שילה מצא את הבולה בבית הבולות בשנת 1982.'),
    label('Yirmiyahu 36:10 · IAA 84-136 · WSS 470', 'ירמיהו ל״ו, י׳ · רשות העתיקות 84-136 · אוסף החותמות 470'), [-0.09, 0.1, 0.02]));
  const yehuchal = b.part(partInfo('yehuchal', label('Yehuchal son of Shelemyahu', 'יהוכל בן שלמיהו'),
    label('About 10 mm wide · ×24', 'רוחב כ־10 מ״מ · פי 24'),
    label('⁧ליהוכל ב / [ן] שלמיהו / בן שבי⁩. The word בן straddles two lines. The top of the nun is chipped. Eilat Mazar found this bulla in 2005. The third line names Shovi, Yehuchal’s grandfather.',
      '״ליהוכל ב / [ן] שלמיהו / בן שבי״. המילה ״בן״ נחלקת בין שתי שורות. ראש הנו״ן פגום. אילת מזר מצאה את הבולה בשנת 2005. בשורה השלישית נזכר שבי, סבו של יהוכל.'),
    label('Yirmiyahu 37:3, 38:1 · Eilat Mazar (2007), 67–69', 'ירמיהו ל״ז, ג׳ ול״ח, א׳ · אילת מזר (2007), 67–69'), [0.09, 0.1, 0.02]));

  for (const group of [gemaryahu, yehuchal]) {
    const first = group === gemaryahu;
    const seed = first ? 147 : 173;
    const field = new Carving(640, first ? 438 : 600);
    const [cx, cy] = [field.w / 2, field.h / 2];
    const [rx, ry] = first ? [0.00475 * scale, 0.00325 * scale] : [0.00445 * scale, 0.00418 * scale];
    const lines = first ? STUDIO_INSCRIPTIONS.gemaryahu : STUDIO_INSCRIPTIONS.yehuchal;
    // Leave the vav and dot clear of the double oval. Yehuchal's impression
    // has three unruled registers, with no oval surrounding them.
    const insetX = first ? 124 : 99;
    const letters = field.text(lines, { glyphs: KTAV_IVRI, rtl: true, margin: 0, aspect: 1, pen: 0.44, tracking: 1.45, leading: 3.6,
      area: { x: insetX, y: 70, w: field.w - 2 * insetX, h: field.h - 140 }, seed });
    if (first) {
      for (const inset of [12, 25]) field.path(range(97).map((i): Point2 =>
        [cx + (cx - inset) * Math.cos(tau * i / 96), cy + (cy - inset) * Math.sin(tau * i / 96)]), 4.2);
      for (const dy of [-8, 8]) field.stroke(26, cy + dy, field.w - 26, cy + dy, 5);
      // The dot beside the first register survives on WSS 470.
      field.dot(75, cy + 63, 6);
      field.breakAway(letters, 'right', [1], seed);
    } else {
      const nun = letters.find(({ row }) => row === 1)!.box;
      field.spall(nun.x - 8, nun.y + nun.h * 0.45, field.w + 60, nun.y + nun.h * 1.3, seed);
    }
    const tone: RGB = first ? [0.47, 0.31, 0.21] : [0.64, 0.43, 0.27];
    const clay = b.stone(first ? 0x81563d : 0xa97449, 0.97);
    const contour = range(96).map((i): Point2 => {
      const a = tau * i / 96;
      const r = 1 + 0.025 * fbm2(Math.cos(a) * 4, Math.sin(a) * 4, seed);
      const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
      // The missing beginning of the lower register is a break in the clay itself.
      const edge = first ? 0.25 + 1.14 * clamp01(y + 0.56) ** 1.6 + 0.03 * fbm2(y * 7, 0, seed) : 1.1;
      return [rx * Math.min(x, edge), ry * y];
    });
    const body = new THREE.ExtrudeGeometry(new THREE.Shape(contour.map(([x, y]) => new THREE.Vector2(x, y))),
      { depth: 0.041, bevelSize: 0.014, bevelThickness: 0.015, bevelSegments: 5 });
    body.computeBoundingBox();
    const holder = at(group, [first ? -0.16 : 0.16, seat - body.boundingBox!.min.y, -0.02]);
    mesh(holder, clay, body);
    mesh(holder, b.carved(field, { raised: true, tone: limestoneTone(tone, seed), groove: [0.88, 0.67, 0.46], loss: [0.35, 0.21, 0.14] }, 1.5),
      outlineFace(contour, rx * 2, ry * 2), [0, 0, 0.0566]);
  }
  inscriptionStand(b, 0.68, 0.25, scale);
  return { radius: 0.38, height: 0.27, camera: [0.045, 0.31, 1.01], target: [0, 0.145, 0] };
}

// 22 · CIIP I.1, 9. The ten lines are unspaced. Chi, a broken alpha bar and
// rounded omega belong to this inscription's hand. Preserve the four-stroke sigma.
function buildTheodotus(b: ArchaeologyBuild): Layout {
  const meta = MORE_ARCHAEOLOGY_KEILIM_META.theodotus_inscription;
  const frame = b.part(partInfo('limestone_slab', label('Framed dedication', 'לוח הקדשה ממוסגר'), meta.measure,
    label('Raymond Weill found the slab in a cistern south of the Temple Mount in the 1913–14 excavations. Its thickness and the depth of the recess here are illustrative.',
      'ריימון וייל מצא את הלוח בבור מים מדרום להר הבית בחפירות 1913–1914. עובי הלוח ועומק השקע בדגם להמחשה.'), meta.citation, [0, 0.065, -0.05]));
  const panel = b.part(partInfo('greek_dedication', label('Ten lines of Greek', 'עשר שורות ביוונית'),
    label('Letters 2–3 cm high', 'גובה האותיות 2–3 ס״מ'),
    label('ΘΕΟΔΟΤΟΣ ΟΥΕΤΤΗΝΟΥ names Theodotus son of Vettenus. The fifth line ends with a small iota added above the alpha. Gaps mark damaged passages. Lines six to eight describe the accommodation for guests.',
      'הכתובת נפתחת בשם תיאודוטוס בן וטנוס. בסוף השורה החמישית נוספה יו״ד יוונית קטנה מעל האלפא. הרווחים מציינים פגיעות באבן. שורות שש עד שמונה מתארות את צורכי האורחים.'), meta.citation, [0, 0.065, 0.15]));
  const [w, h, innerW, innerH] = [0.75, 0.41, 0.63, 0.31];
  const middle = seat + h / 2;
  const stone = b.stone(0xcbb897, 0.9);
  mesh(frame, stone, ashlar([w - 0.002, h - 0.002, 0.064], 0.006, 0.0025, 179, 3), [0, middle, -0.011]);
  const rim = stoneRim(w, h, innerW, innerH, 0.024, 0.004);
  weather(rim, 0.0026, 19, 186);
  mesh(frame, stone, rim, [0, middle, 0.016]);
  const field = new Carving(1260, 620);
  const glyphs = {
    ...GREEK,
    Ζ: '0 6 4 6 0 0 4 0',
    Χ: '0 6 4 0|0 0 4 6',
    Α: '0 0 2 6 4 0|.7 2.2 2 1.6 3.3 2.2',
    Ω: '0 0 1.4 0 .4 1.5 0 3 .3 4.6 1 5.6 2 6 3 5.6 3.7 4.6 4 3 3.6 1.5 2.6 0 4 0',
  };
  // The final iota was squeezed above the preceding letter. Place it there
  // without making room for an extra letter at the end of the row.
  STUDIO_INSCRIPTIONS.theodotus.forEach((line, row) => {
    // Broader letters on the shorter rows keep a common left margin.
    // The final line ends about four fifths of the way across the field.
    const aspect = row === 9 ? 0.76 : row < 3 ? 0.8 : 0.88;
    const letters = field.text([row === 4 ? line.slice(0, -1) : line], {
      glyphs, rtl: false, margin: 0, pen: 0.37, tracking: 1.42, aspect, ascent: 6.4, descent: 0.55,
      area: { x: 28, y: 545 - row * 59, w: row === 9 ? 960 : 1204, h: 54 }, seed: 191 + row,
    });
    if (row === 4) {
      const { x, y, w, h } = letters[letters.length - 1]!.box;
      field.stroke(x + w * 0.74, y + h, x + w * 0.74, y + h + 14, 2.6);
      field.inscription[row] = line;
    }
  });
  // Two vertical scars cross the entire field, including the spaces between
  // rows. Retain the deeper losses in the places where letters are gone.
  for (const [start, drift, width] of [[85, 10, 25], [800, 22, 17]] as const) {
    for (let y = 0; y < field.h; y++) {
      const centre = start + drift * y / field.h + 6 * fbm2(start, y / 41, 31);
      for (let x = Math.floor(centre - width); x <= centre + width; x++) {
        const index = y * field.w + x;
        const depth = (1 - Math.abs(x - centre) / width) * (0.85 + 0.15 * fbm2(x / 5, y / 17, 53));
        field.loss[index] = Math.max(field.loss[index]!, depth);
      }
    }
  }
  mesh(panel, b.carved(field, { tone: limestoneTone([0.79, 0.72, 0.6], 187), groove: [0.25, 0.19, 0.12], loss: [0.7, 0.62, 0.49] }, 1.45),
    face(innerW + 0.003, innerH + 0.003), [0, middle, 0.022]);
  inscriptionStand(b, 0.84, 0.25);
  return { radius: 0.49, height: 0.45, camera: [0.16, 0.39, 1.24], target: [0, 0.235, 0] };
}
