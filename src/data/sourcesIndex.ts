import type { CertaintyLevel } from './certainty'
import type { TempleEraId } from './eras'
import { loadedSources } from './sourceIds'

/**
 * Slim synchronous index of all Torah, Chazal, and Archaeological Context entries.
 * Carries only metadata needed at startup (hover tooltips, ID validation, category/era counts,
 * camera focus coordinates, and chapter lower-thirds) so the full ~346 KB prose catalog in
 * `sources.ts` stays off the initial startup bundle and loads on demand via `ensureFullSources()`.
 */
export type SourceCategory = 'architecture' | 'materials' | 'vessels' | 'garments' | 'avodah' | 'archaeology'

export interface TorahCitation {
  work: string
  ref: string
  note: string
}

export interface SourceSubDetail {
  label: string
  hebrew?: string
  dimension?: string
  citations: readonly TorahCitation[]
}

/** The Hebrew of an entry that carries its own. The title is in `titleHe`. */
export interface SourceHebrew {
  dimension?: string
  summary: string
  citations: readonly TorahCitation[]
  subDetails?: readonly SourceSubDetail[]
  reconciliation?: string
}

export interface SourceFocusAmos {
  readonly pos: readonly [number, number, number]
  readonly target: readonly [number, number, number]
  readonly fov?: number
}

export interface SourceEntry {
  era?: TempleEraId
  id: string
  category: SourceCategory
  titleHe: string
  titleEn: string
  dimension?: string
  summary: string
  citations: readonly TorahCitation[]
  subDetails?: readonly SourceSubDetail[]
  reconciliation?: string
  poiId?: string
  focusAmos?: SourceFocusAmos
  /** Set together on the entries of BILINGUAL_ENTRIES. The others have these words in i18n.ts and certainty.ts. */
  hebrew?: SourceHebrew
  certainty?: { level: CertaintyLevel; en: string; he: string }
}

export interface SourceIndexEntry {
  readonly id: string
  readonly category: SourceCategory
  readonly era?: TempleEraId
  readonly titleHe: string
  readonly titleEn: string
  readonly poiId?: string
  readonly focusAmos?: SourceFocusAmos
  readonly citationCount: number
  readonly subDetailCount: number
}

export interface LoadedSourcesModule {
  readonly SOURCE_LIBRARY: readonly SourceEntry[]
  readonly SOURCE_MAP: Readonly<Record<string, SourceEntry>>
  readonly SOURCE_ADDENDA: Readonly<Record<string, readonly { readonly en: SourceSubDetail; readonly he: SourceSubDetail }[]>>
}

/** The categories of the Torah and Chazal sources, in the order of the drawer. */
export const TORAH_SOURCE_CATEGORIES: readonly { id: SourceCategory; label: string; hebrew: string }[] = [
  { id: 'architecture', label: 'Architecture', hebrew: 'מבנה הבית' },
  { id: 'materials', label: 'Materials and colours', hebrew: 'חומרים וגוונים' },
  { id: 'vessels', label: 'Sacred vessels', hebrew: 'כלי המקדש' },
  { id: 'garments', label: 'People and garments', hebrew: 'משרתי המקדש ובגדיהם' },
  { id: 'avodah', label: 'Avodah', hebrew: 'עבודת המקדש' },
]

/** The category of the excavated finds and sites. Separate from the Torah categories. */
export const ARCHAEOLOGY_CATEGORY = { id: 'archaeology', label: 'Archaeological Context', hebrew: 'הקשר ארכאולוגי' } as const

export const SOURCE_CATEGORIES: readonly { id: SourceCategory; label: string; hebrew: string }[] = [
  ...TORAH_SOURCE_CATEGORIES,
  ARCHAEOLOGY_CATEGORY,
]

/** Whether the entry is excavated context, not a primary Torah or Chazal source. */
export const isArchaeologySource = (e: { readonly category: SourceCategory }): boolean => e.category === 'archaeology'

type FocusTuple =
  | readonly [number, number, number, number, number, number]
  | readonly [number, number, number, number, number, number, number]

type IndexRow = readonly [
  id: string,
  category: SourceCategory,
  titleHe: string,
  titleEn: string,
  citationCount: number,
  subDetailCount: number,
  era?: TempleEraId | '',
  poiId?: string,
  focus?: FocusTuple,
]

const RAW_INDEX: readonly IndexRow[] = [
  ["siloam_first_temple_dam","archaeology","סכר השילוח מימי הבית הראשון · רקע ארכיאולוגי","First Temple Siloam Dam · Archaeological Context",2,0,"bayis_rishon"],
  ["pilgrimage_road_measures","archaeology","שולחן המידות ותעלת הניקוז בדרך עולי הרגל · רקע ארכיאולוגי","Pilgrimage Road Measuring Table and Drain · Archaeological Context",5,0,"bayis_sheni"],
  ["pilgrimage_road_podium","archaeology","הבימה המדורגת בדרך עולי הרגל · רקע ארכיאולוגי","Stepped Podium on the Pilgrimage Road · Archaeological Context",1,0,"bayis_sheni"],
  ["palatial_mansion","archaeology","בית המידות והבית השרוף · רקע ארכיאולוגי","Palatial Mansion and the Burnt House · Archaeological Context",2,0,"bayis_sheni"],
  ["upper_city_houses","archaeology","בתי העיר העליונה ורחבת הקסיסטוס · רקע ארכיאולוגי","Upper City Mansions and Xystus Terrace · Archaeological Context",2,0,"bayis_sheni"],
  ["kidron_tombs","archaeology","מצבות הקדרון וקבר בני חזיר · רקע ארכיאולוגי","Kidron Monuments and Bnei Chezir · Archaeological Context",2,0,"bayis_sheni"],
  ["jerusalem_citadel_reservoirs","archaeology","המצודה המערבית, בריכת ישראל והר הזיתים · רקע ארכיאולוגי","Western Citadel, Breichas Yisrael and Har HaZeisim · Archaeological Context",2,0,"bayis_sheni"],
  ["eitam_lower_aqueduct","archaeology","עין עיטם ואמת המים התחתונה · רקע ארכיאולוגי","Ein Eitam and the Lower Aqueduct · Archaeological Context",2,0,"bayis_sheni","",[-240,74,148,-152,34,72,50]],
  ["broad_wall","archaeology","החומה הרחבה של חזקיהו ורובע המשנה · רקע ארכיאולוגי","Chizkiyahu’s Broad Wall and the Mishneh · Archaeological Context",6,0,"bayis_rishon"],
  ["soreg_warning_stone","archaeology","כתובת האזהרה של הסורג ביוונית · רקע ארכיאולוגי","Soreg Warning Inscription in Greek · Archaeological Context",5,0,"bayis_sheni"],
  ["chizkiyahu_tunnel","archaeology","נקבת חזקיהו (נקבת השילוח) · רקע ארכיאולוגי","Chizkiyahu’s Tunnel (Siloam Tunnel) · Archaeological Context",6,0,"bayis_rishon","",[-279.17,-219.228,1657.7,-279.17,-221.283,1647.7,60]],
  ["shiloach_inscription","archaeology","כתובת נקבת השילוח · רקע ארכיאולוגי","Shiloach Tunnel Inscription · Archaeological Context",3,0,"bayis_rishon"],
  ["beqa_weight","archaeology","משקולת בקע · רקע ארכיאולוגי","Beqa Stone Weight · Archaeological Context",3,0,"bayis_rishon"],
  ["tyropoeon_gold_bell","archaeology","פעמון הזהב מתעלת הניקוז · רקע ארכיאולוגי","Gold Bell from the Drainage Channel · Archaeological Context",2,0,"bayis_sheni"],
  ["givon_jar_handle","archaeology","ידית קנקן יין מגבעון · גבען גדר · הקשר ארכאולוגי","Givon wine-jar handle · גבען גדר · Archaeological Context",4,0,"givon"],
  ["first_temple_officials_bullae","archaeology","טביעות חותם של שני שרים בספר ירמיהו · הקשר ארכאולוגי","Two officials named in Yirmiyahu · Archaeological Context",4,0,"bayis_rishon"],
  ["shiloh_archaeology","archaeology","תל שילה · רקע ארכיאולוגי","Tel Shiloh · Archaeological Context",3,0,"shiloh"],
  ["shiloh_tel_archaeology","archaeology","תל שילה (חירבת סילון) · האתר והביצורים החפורים","Tel Shiloh (Khirbet Seilun) · Site & Excavated Perimeter",4,0,"shiloh"],
  ["house_of_bullae","archaeology","בית הבולות · רקע ארכיאולוגי","House of Bullae · Archaeological Context",5,0,"bayis_rishon"],
  ["jerusalem_stone_vessels","archaeology","כלי אבן הקירטון בירושלים · רקע ארכיאולוגי","Chalk Vessels of Jerusalem · Archaeological Context",4,0,"bayis_sheni"],
  ["western_stone_tunnel","archaeology","האבן המערבית · רקע ארכיאולוגי","Western Stone · Archaeological Context",3,0,"bayis_sheni"],
  ["magdala_stone","archaeology","אבן מגדל · רקע ארכיאולוגי","Magdala Stone · Archaeological Context",4,0,"bayis_sheni"],
  ["givati_first_temple_channel","archaeology","תעלת המים המלכותית בחניון גבעתי · רקע ארכיאולוגי","Givati Royal Water Channel · Archaeological Context",4,0,"bayis_rishon","",[-142,-97,844,-175,-118,810,48]],
  ["givati_first_temple_moat","archaeology","החפיר החצוב מימי בית ראשון (חניון גבעתי) · רקע ארכיאולוגי","First Temple Rock-Cut Defensive Moat (Givati) · Archaeological Context",7,0,"bayis_rishon","",[-75,-71,808,8,-119,712]],
  ["givati_babylonian_destruction","archaeology","חורבן ירושלים בחניון גבעתי · רקע ארכיאולוגי","Givati Parking Lot · Babylonian Destruction · Archaeological Context",1,0,"bayis_rishon"],
  ["area_g_house_of_bullae","archaeology","בית הבולות בעיר דוד · רקע ארכיאולוגי","City of David · House of Bullae · Archaeological Context",2,0,"bayis_rishon","",[208,-108,1031,21,-148,996,48]],
  ["warrens_shaft_gihon","archaeology","פיר וורן ומעיין הגיחון · רקע ארכיאולוגי","Warren’s Shaft and the Gihon Spring · Archaeological Context",1,0,"bayis_rishon"],
  ["wilsons_arch_public_building","archaeology","מבנה הציבור ממערב לקשת וילסון · רקע ארכיאולוגי","Public Building West of Wilson’s Arch · Archaeological Context",2,0,"bayis_sheni","",[-442,-2,294,-402,-30,256,52]],
  ["western_wall_tunnels_gates","archaeology","שערים ומפעלי מים במנהרות הכותל · רקע ארכיאולוגי","Western Wall Tunnels · Gates and Waterworks · Archaeological Context",1,0,"bayis_sheni"],
  ["barclays_gate","archaeology","שער ברקלי · הקשר ארכאולוגי","Barclay’s Gate · Archaeological Context",2,0,"bayis_sheni","",[-365,-22,350,-335,-23,347,54]],
  ["warrens_gate","archaeology","שער וורן · הקשר ארכאולוגי","Warren’s Gate · Archaeological Context",1,0,"bayis_sheni","",[-368,-11,119,-340,-13,121,55]],
  ["struthion_pool","archaeology","בריכת סטרותיון הפתוחה · הקשר ארכאולוגי","Open-Sky Struthion Pool · Archaeological Context",2,0,"bayis_sheni"],
  ["jerusalem_city_walls_circuit","archaeology","מערך חומות ירושלים בימי הבית השני · הקשר ארכאולוגי","Second Temple City Walls Circuit · Archaeological Context",3,0,"bayis_sheni"],
  ["menorah_graffito","archaeology","חריטת המנורה בטיח מן הרובע היהודי · הקשר ארכאולוגי","Upper City Menorah Plaster Graffito · Archaeological Context",3,0,"bayis_sheni"],
  ["ketef_hinnom_scrolls","archaeology","גלילי הכסף מכתף הינום · הקשר ארכאולוגי","Ketef Hinnom Silver Scrolls · Archaeological Context",3,0,"bayis_rishon"],
  ["ophel_beis_hamikvaos","archaeology","בית המקוואות בעופל שלמרגלות שער חולדה המשולש · רקע ארכיאולוגי","Ophel Pilgrim Purification Complex (Beis HaMikva'os) · Archaeological Context",3,0,"bayis_sheni"],
  ["royal_stoa_opus_sectile","archaeology","רצפות האבנים הצבעוניות בסטיו המלכותי · רקע ארכיאולוגי","Royal Stoa Polychrome Opus Sectile Floors · Archaeological Context",5,0,"bayis_sheni"],
  ["robinsons_arch_excavations","archaeology","קשת רובינסון, הרחוב ההרודיאני הגדול ומפולת החורבן · רקע ארכיאולוגי","Robinson’s Arch, Great Herodian Street & 70 CE Destruction Heap · Archaeological Context",8,0,"bayis_sheni","",[-389,-8,409,-354,-32,480,58]],
  ["western_wall_mikvaos","archaeology","מקוואות הטהרה למרגלות הכותל המערבי · רקע ארכיאולוגי","Western Wall & Davidson Park Pilgrim Mikva’os · Archaeological Context",6,0,"bayis_sheni","",[-412,-17,406,-375,-57,433,52]],
  ["western_wall_plaza_70ce_mikveh","archaeology","מקווה טהרה מרחבת הכותל החתום בשכבת החורבן · רקע ארכיאולוגי","Western Wall Plaza 70 CE Destruction-Sealed Mikveh · Archaeological Context",4,0,"bayis_sheni","",[-446,-8,362,-410,-34,329]],
  ["wilsons_arch_excavations","archaeology","קשת וילסון, הגשר הגדול ומנהרות הכותל · רקע ארכיאולוגי","Wilson’s Arch, Great Causeway & Western Wall Tunnels · Archaeological Context",5,0,"bayis_sheni","",[-388,6,158,-354,-12,217,54]],
  ["trumpeting_place_stone","archaeology","אבן ״לבית התקיעה לה[…]״ בפינה הדרומית־מערבית · רקע ארכיאולוגי","“To the Place of Trumpeting” SW Pinnacle Stone · Archaeological Context",4,0,"bayis_sheni"],
  ["eastern_wall_straight_joint","archaeology","התפר האנכי בכותל המזרחי וכיפוף הנדבכים · רקע ארכיאולוגי","Eastern Wall “Straight Joint” (The Seam) & Masonry Bend · Archaeological Context",4,0,"bayis_sheni","",[330,12,465,253,-10,437,52]],
  ["se_herodian_vaults_stables","archaeology","קמרונות התמיכה הדרום-מזרחיים (״אורוות שלמה״) · רקע ארכיאולוגי","SE Herodian Subterranean Vaults (“Solomon’s Stables”) · Archaeological Context",4,0,"bayis_sheni","",[228,8,488,168,-14,412,54]],
  ["cistern_8_great_sea","archaeology","בור המים התת-קרקעי מס׳ 8 (״הים הגדול״) · רקע ארכיאולוגי","Subterranean Cistern No. 8 (“The Great Sea”) · Archaeological Context",4,0,"bayis_sheni","",[-37,6,360,-92,-14,290,54]],
  ["har_habayis","architecture","הר הבית","Har HaBayis · Temple Mount",7,0,"","mount",[470,435,325,0,8,0,58]],
  ["outer_wall","architecture","החומה החיצונה","Perimeter wall",3,0,"","",[275,18,92,247,3,75]],
  ["outer_gates","architecture","שערי החצר החיצונה","Outer gates · east, north and south",3,4,"","outer",[286,15,12,248,10,0]],
  ["east_gate_bronze_doors","architecture","דלתות נחושת","Bronze doors of the eastern gates",3,0,"","",[255,7,-1,247,7,5,62]],
  ["outer_court_ritzpah","architecture","החצר החיצונה והרצפה","Outer court and Ritzpah",3,0,"","court",[174,32,36,144,0,1]],
  ["outer_lishkos","architecture","שלשים לשכות","Thirty outer chambers",3,0,"","",[179,24,104,223,7,83,55]],
  ["corner_kitchens","architecture","חצרות קטורות","Four corner cooking courts",3,0,"","",[199,46,193,229,3,224,55]],
  ["inner_gates","architecture","שערי החצר הפנימית","Inner gates and eight steps",3,0,"","",[139,18,-15,100,13,0]],
  ["north_inner_gate_porch","architecture","אולם השער הצפוני","Northern gate · washing and tables",2,2,"","",[0,9,-52,0,5.8,-68,60]],
  ["azarah","architecture","העזרה","Azarah · inner court",2,0,"","inner",[43,76,37,-3,4,0,68]],
  ["kohanim_chambers","architecture","לשכות הכהנים","Priests’ duty chambers",2,0,"","",[-20,19,-23,-32,9,-45]],
  ["lishkos_hakodesh","architecture","לשכות הקודש","Sacred chambers and galleries",3,0,"","chambers",[-36,46,-117,-102,12,-71,58]],
  ["priestly_kitchens","architecture","מקום הבישול לכהנים","Priestly cooking houses",2,0,"","",[-193,32,-111,-170,9,-70]],
  ["duchan","architecture","דוכן הלויים","Duchan · platform of the Levi’im",3,0,"","",[17,12,-25,35,6,-13]],
  ["ulam_steps","architecture","מעלות האולם","Ascent to the Ulam",6,0,"","",[-25,12,-6,-46,7,0,58]],
  ["sanctuary_facade","architecture","חזית האולם והאמלתראות","Sanctuary façade and five lintels",3,2,"","",[82,79,43,-52,57,0,52]],
  ["yachin_boaz","architecture","יכין ובועז","Yachin and Boaz",5,0,"","",[-38,19,0,-57.25,20,0,70]],
  ["helene_nivreshes","architecture","נברשת הזהב של הילני המלכה","Queen Helene’s golden Nivreshes",2,0,"bayis_sheni","",[-56,47,3,-65,48.5,0,38]],
  ["shlomo_dedication","architecture","כיור הנחושת של שלמה ומוסך השבת","Shlomo’s bronze platform and the Shabbos shelter",3,0,"bayis_rishon","",[23,6,-29,17,1.5,-37,50]],
  ["shlomo_gold_work","architecture","אילנות זהב וזהב פרוים","Golden fruit trees and Parvayim gold",4,0,"bayis_rishon","",[-87,5,0,-91,4,-9,52]],
  ["golden_vine","architecture","גפן של זהב","Gefen Shel Zahav · golden vine",2,1,"","",[-55.8,28,0,-65.6,31.5,0,54]],
  ["roof_kalai_orev","architecture","מעקה וכלה עורב","Ma’akeh and Koleh Orev",6,0,"","",[-37,117,32,-51,108,27,38]],
  ["ulam","architecture","האולם","Ulam · entrance hall",4,0,"","ulam",[-48,15,0,-64,20,0,70]],
  ["heichal_doors","architecture","דלתות ההיכל","Folding doors of the Heichal",5,0,"","",[-60,18,-1,-69,19,4,64]],
  ["heichal","architecture","היכל הקודש","Heichal · Holy Place",9,0,"","heichal",[-75,15,1,-101,16,0,64]],
  ["clerestory_windows","architecture","חלוני שקופים אטומים","High, outward-splayed windows",4,0,"","",[-88,30,2,-93,42,-10,56]],
  ["paroches","architecture","פרוכת","Paroches · woven partition",8,0,"","curtain",[-103,16,1,-113,17,0,67]],
  ["maaseh_choshev_weave","materials","מעשה חושב · אריגת הכרובים (הפרוכת ויריעות המשכן)","Ma’aseh Choshev · Woven Keruvim Tapestry (Paroches & Yerios)",8,0,"","",[-122,16,-1,-113,17,0,67]],
  ["kodesh_hakodashim","architecture","קודש הקודשים","Kodesh HaKodashim · Devir",3,0,"","",[-115,15,0,-125,16,0,76]],
  ["even_hashtiyah","architecture","אבן השתייה","Even HaShtiyah · Foundation Stone",3,0,"","",[-120,11.25,2.9,-123.6,10.1,1.35,38]],
  ["even_hashtiyah_west","architecture","אבן השתייה במערב קודש הקודשים","Even HaShtiyah · Rambam western placement",2,0,"","",[-118.8,13.6,2.8,-126.5,11.4,0,58]],
  ["rambam_nested_taim","architecture","התאים המקבילים והיציעים לרמב״ם","Rambam Nested Ta’im and Yetzi’im",4,0,"bayis_sheni","",[-78,92,-62,-106,36,-24,56]],
  ["sheni_gag_hataim","architecture","גגות התאים והדרך אל העלייה","Roofs of the Ta’im and the way to the Aliyah",5,0,"bayis_sheni","",[-172,126,128,-101,64,0,54]],
  ["azarah_amah_channel","architecture","אמת המים בעזרה","Azarah Amah · blood drainage channel",4,0,"bayis_sheni","",[-20,32,62,-18,16,42,54]],
  ["moked_mikveh_tunnel","architecture","המסיבה ובית הטבילה שתחת הבירה","Beis HaMoked · underground passage and mikveh",3,0,"bayis_sheni","",[-86,22,-69,-88,10,-78,56]],
  ["shitin_vault","architecture","חלל השיתין התת־קרקעי","Shitin · subterranean libation vault",4,0,"bayis_sheni","",[-25,19,22,-28.5,13,15.5]],
  ["kipin_undercroft","architecture","כיפין על גבי כיפין","Kipin al Gabei Kipin · double-tier arches",4,0,"bayis_sheni","",[-46,12,46,-45,8,33,52]],
  ["bor_hagolah_cisterns","architecture","בור הגולה ובור הגדול","Bor HaGolah & Bor HaGadol · water cisterns",4,0,"bayis_sheni","",[-5,22,68,-5,10,56,52]],
  ["moked_tadi_tunnel","architecture","בית הכיסא ומסיבת יציאה לשער טדי","Beis HaKisei alcove & Sha’ar Tadi tunnel",3,0,"bayis_sheni","",[-98,6,-98,-90,-5,-140,56]],
  ["leviim_instrument_vaults","architecture","לשכות כלי השיר הפתוחות לעזרת נשים","Levi’im vaults · walkable instrument stores",2,0,"bayis_sheni","",[47,12,21,28,9,20.5]],
  ["taim_side_chambers","architecture","תאים ומונח","Ta’im · side chambers and Munach",4,3,"","",[-161,44,66,-113,19,23,60]],
  ["gizrah","architecture","הגזרה","Gizrah · western yard in this plan",2,0,"","",[-160,48,47,-160,0,6,48]],
  ["binyan_achorai","architecture","הבניין המערבי","Binyan Achorai · western building",8,0,"","west",[-304,106,-100,-210,20,0,58]],
  ["prophetic_spring","architecture","מים מתחת מפתן הבית","Water from the threshold",3,0,"","water",[-30,21,30,-24,4,18,68]],
  ["marble_wave_wall","materials","אבני שיש כוחלא ומרמרא","Wave-like marble courses",5,0,"","",[-25,46,37,-50,48,37,42]],
  ["jerusalem_limestone","materials","אבני גזית","Dressed limestone masonry",3,0,"","",[267,7,51,248,2,41,40]],
  ["pure_gold_relief","materials","ציפוי זהב וכרובים ותמרים","Gold covering and carved relief",4,0,"","",[-84,18,2,-87,19,10,43]],
  ["corinthian_bronze","materials","נחושת מוצהבת","Burnished copper and bronze",4,0,"","",[-53,16,2,-57.25,16,7.6]],
  ["lebanon_cedar","materials","ארזי הלבנון","Lebanon cedar and other woods",3,2,"","",[-61,26,0,-61,49,1,48]],
  ["altar_whitewash_sid","materials","אבנים שלמות וסיד","Whole stones and lime wash",6,0,"","",[24,7,-6,15,7,-5,42]],
  ["four_sacred_dyes","materials","תכלת ארגמן תולעת שני ושש","Three coloured yarns and fine linen",3,4,"","",[-107,15,-2,-112.4,16,-5,44]],
  ["silver","materials","כסף","Silver fittings and instruments",3,0,"","",[-15,7.4,31,-18,5.5,28,40]],
  ["aron_habris","vessels","ארון הברית","Aron HaBris · Ark of the Covenant",8,9,"","ark",[-118.6,13,3.3,-124,11.6,0,46]],
  ["solomon_cheruvim","vessels","כרובי שלמה","Solomon’s great Cheruvim",3,0,"","",[-115.5,15.4,0,-126,15,0,67]],
  ["menorah","vessels","המנורה","Menorah · seven lamps",8,11,"","menorah",[-94.6,12.8,3.5,-99,11.7,6.5,48]],
  ["shulchan","vessels","שולחן ולחם הפנים","Shulchan and Lechem HaPanim",5,5,"","table",[-95,13.3,-3.5,-99,12,-7,49]],
  ["mizbeach_hazahav","vessels","מזבח הזהב","Mizbeach HaZahav · incense altar",8,2,"","incense",[-91,13.5,-3.5,-95,11.7,0,43]],
  ["mizbeach_haolah","vessels","מזבח העולה","Mizbeach HaOlah · outer altar",8,9,"","altar",[37,30,29,0,10,0,58]],
  ["kevesh","vessels","כבש המזבח","Kevesh · southern ramp",3,3,"","ramp",[-29,23,46,0,8.5,29,58]],
  ["kiyor","vessels","כיור וכנו","Kiyor and Kano · laver and stand",4,3,"","basin",[-16,10,23,-24,5.7,16,46]],
  ["beis_hamitbachayim","vessels","בית המטבחיים","Beis HaMitbachayim · northern service area",9,4,"","rings",[19,23,-18,0,5,-29,61]],
  ["ulam_tables","vessels","שולחנות האולם","Bread tables of the Ulam",6,0,"","",[-59.8,13.7,-1.4,-63,11.3,-7,45]],
  ["service_vessels_93","vessels","תשעים ושלושה כלי שרת","The 93 daily service vessels",2,3,"","",[-33,8,-29,-32,6,-40.5,55]],
  ["magrefah","vessels","מגרפה","Magrefah · signal by the porch",2,0,"","",[-30,7,-5,-34,4.4,-8,33]],
  ["kalpi_goralos","vessels","הקלפי ושני הגורלות","Kalpi and Goralos · the Yom Kippur lots",6,2],
  ["shohevah_lampstands","vessels","מנורות שמחת בית השואבה","Golden lampstands of Simchas Beis HaSho’evah",4,0],
  ["sacred_measures","vessels","כלי המידות · עשרון, לוג והין","Sacred measures · Issaron, Hin and Log",5,1],
  ["musical_instruments","vessels","כינור נבל שופר וחצוצרות","Kinor, Nevel, Shofar and trumpets",2,3,"","",[27,9,21,35,7,16.7,48]],
  ["kohen_gadol","garments","כהן גדול בבגדי זהב","Kohen Gadol · eight Bigdei Zahav",4,13,"","",[-97.2,12.5,3.2,-93.6,11.95,0,49]],
  ["choshen_mishpat","garments","חושן המשפט","Choshen Mishpat · twelve stones",7,12,"","",[-95.65,12.98,0.18,-93.97,12.7,0,24]],
  ["ephod","garments","אפוד ואבני שוהם","Ephod and shoulder stones",3,0,"","",[-91,13.7,-1.6,-93.45,12.65,0,47]],
  ["tzitz","garments","ציץ נזר הקודש","Tzitz · gold forehead plate",3,0,"","",[-95.6,13.65,0.1,-93.97,13.53,0,21]],
  ["meil","garments","מעיל פעמונים ורימונים","Me’il · robe, bells and pomegranates",7,0,"","",[-94.6,11.1,2.4,-93.6,11,0,37]],
  ["kohen_hedyot","garments","כהן הדיוט","Kohen Hedyot · four garments",3,4,"","",[16,6.5,13,21,5.9,10,44]],
  ["leviim_choir","garments","הלויים המשוררים","Levi’im · singers and musicians",4,0,"","",[24,8,-14,35,7.5,-13,52]],
  ["avodah_ketores","avodah","הקטרת הקטורת","Ketores · incense service",6,0,"","",[-95.8,13.6,-3.6,-94.5,12.4,0,45]],
  ["avodah_menorah","avodah","הטבת הנרות","Hatavas HaNeiros · tending the lamps",4,0,"","",[-96,13,3.5,-98.6,12.7,7.3,44]],
  ["avodah_shulchan","avodah","סידור לחם הפנים","Shabbos · renewal of the bread",3,0,"","",[-95.4,13.4,-4.5,-99,12.2,-6.6,49]],
  ["avodah_mizbeach","avodah","מערכות האש וקרבן התמיד","Three fires and the daily Tamid",7,0,"","",[17,25,16,1,14,2,64]],
  ["avodah_ramp","avodah","עלייה בכבש","Ascending the ramp",3,0,"","",[15,16,39,0,10.3,29,52]],
  ["avodah_mizrak","avodah","הולכת המזרק","Carrying the Mizrak",8,0,"","",[16,6.7,-7,20.8,6.1,-10,39]],
  ["avodah_kiyor","avodah","קידוש ידיים ורגליים","Kiddush Yadayim VeRaglayim",3,0,"","",[-17.5,8,22.5,-20.9,4,16,55]],
  ["avodah_birchas_kohanim","avodah","ברכת כהנים","Birchas Kohanim · priestly blessing",4,0,"","",[-41,11.9,-4,-48.95,12,-6,41]],
  ["avodah_chatzotzros","avodah","תקיעת חצוצרות","Chatzotzros · priestly trumpet signals",4,0,"","",[25,7.7,13.7,31,6.9,10,37]],
  ["avodah_guards","avodah","שמירת המקדש","Shomrei HaMikdash · watch and gates",12,1,"","",[43,8.5,1,48,6,7,44]],
  ["mishkan_courtyard_pillars","architecture","עמודי חצר המשכן וקלעיה","Chatzer HaMishkan · pillars and hangings",4,0,"mishkan","",[-19,13,13,-49,3,0,55]],
  ["mishkan_kerashim_coverings","materials","קרשי המשכן ויריעותיו","Ohel Moed · Kerashim and coverings",5,0,"mishkan","",[-93,16,22,-113,7,5,55]],
  ["mishkan_bronze_altar","vessels","מזבח הנחושת במשכן","Mizbeach HaNechoshes · the portable altar",4,0,"mishkan","",[-50,6,8,-59,2,0,55]],
  ["givon_bamah_gedolah","architecture","הבמה הגדולה · גבעון","Bamah Gedolah · Givon",8,0,"givon","",[-12,42,75,-89,3,4,49]],
  ["givon_empty_devir","architecture","גבעון · קודש הקודשים הריק","Givon · The empty Kodesh HaKodashim",3,0,"givon","",[-120.3,3.6,0.7,-126,2.7,-1,73]],
  ["givon_tzadok_and_musicians","avodah","גבעון · צדוק והמשוררים","Givon · Tzadok and the musicians",2,0,"givon","",[-55,5,-14,-47,2,-14,60]],
  ["shiloh_stone_walls_curtains","materials","משכן שילה · בית אבנים ויריעות","Mishkan Shiloh · stone walls and Yeri’os",4,2,"shiloh","",[-88,17,27,-113,6,3,53]],
  ["shiloh_doorpost_eli","architecture","עלי הכהן ומזוזת ההיכל בשילה","Mezuzas Heichal · Eli at the doorpost of Shiloh",7,0,"shiloh","",[-25,5,-3.5,-36,3,5.5,52]],
  ["shiloh_kodashim_kalim","avodah","חצר שילה · קודשים קלים בכל הרואה","Shiloh’s courtyard · Kodashim Kalim within sight",4,0,"shiloh","",[-28,24,-35,-80,0,0,59]],
  ["rishon_sanctuary_yatzia","architecture","בית שלמה המלך והיציע","Shlomo’s House · Ulam and Yatzi’a",5,0,"bayis_rishon","",[-42,39,-59,-92,13,-11,55]],
  ["rishon_ten_menoros_shulchanos","vessels","עשר מנורות זהב ועשרה שולחנות","Ten golden Menoros and ten Shulchanos",3,0,"bayis_rishon","",[-76,7,0,-98,2,0,55]],
  ["rishon_yam_shel_shlomo","vessels","ים של שלמה","Yam Shel Shlomo · the molten Sea",3,3,"bayis_rishon","",[-23,9,56,-38,5,46,55]],
  ["rishon_ten_mechonot","vessels","עשר המכונות לכיורות","Ten wheeled Mechonot",2,3,"bayis_rishon","",[-28,9,34,-48,3,28,55]],
  ["rishon_bronze_altar","vessels","מזבח האבנים הגדול של שלמה (״מזבח הנחושת״)","Shlomo’s great altar of whole stone (“bronze altar”)",5,0,"bayis_rishon","",[12,21,22,-13,7,0,55]],
  ["ezra_sixty_sanctuary","architecture","היכל עולי בבל בימי זרובבל ועזרא","Zerubavel and Ezra · the pre-Herod sanctuary",5,2,"bayis_sheni_ezra","",[35,52,-26,-51,49,0,54]],
  ["ezra_stone_timber_courses","materials","שלושה נדבכי אבנים גדולות ונדבך עץ חדש","Three courses of great stones and one of new timber",4,0,"bayis_sheni_ezra","",[-31,40,53,-72,42,30,51]],
  ["ezra_altar_expansion","architecture","בניין המזבח והרחבתו בידי עולי בבל","The Olei Bavel rebuild and enlarge the Mizbeach",4,0,"bayis_sheni_ezra","",[13,48,38,-13,16,0,59]],
  ["ezra_hasmonean_menorah","vessels","מנורת החשמונאים · מברזל לזהב","The Hasmonean Menorah · from iron to gold",5,0,"bayis_sheni_ezra","",[-94,26,0.5,-100,24,6.5]],
  ["herod_vs_ezra_renovation","architecture","בניין עולי בבל וחידוש הבית בידי הורדוס","Binyan Olei Bavel and Herod’s rebuilding",8,0,"bayis_sheni","",[35,79,-69,-51,62,0,62]],
  ["sheni_soreg_chel","architecture","הסורג והחיל","Soreg and Chel",2,0,"bayis_sheni","",[193,10,22,172,2,10,55]],
  ["shlishi_ezras_nashim","architecture","בית שלישי · עזרת נשים","Third Temple · Ezras Nashim",6,0,"bayis_shlishi","",[216,44,74,136,3,0,56]],
  ["sheni_ezras_nashim","architecture","עזרת נשים וארבע לשכותיה","Ezras Nashim · four open chambers",5,0,"bayis_sheni","",[147,114,35,95,6,0,55]],
  ["sheni_nikanor_fifteen_steps","architecture","חמש עשרה המעלות ושער ניקנור","Fifteen steps to Shaar Nikanor",8,0,"bayis_sheni","",[60,17,9,29,15,0,55]],
  ["sheni_azarah_six_chambers","architecture","שש לשכות העזרה","Six chambers of the Azarah · Lishkas HaGazis (Chamber of Hewn Stone)",3,0,"bayis_sheni","",[16,46,36,-10,22,61,55]],
  ["sheni_lion_sanctuary","architecture","היכל הורדוס בדמות ארי","Herod’s marble sanctuary · the lion of Middos",4,2,"bayis_sheni","",[-1,147,144,-96,60,0,55]],
  ["sheni_empty_devir","architecture","הדביר הריק ואבן השתייה","The empty Devir · Even HaShtiyah",4,0,"bayis_sheni","",[-118,25,2,-124,22.125,0,55]],
  ["parah_adumah_causeway","architecture","כבש הפרה · הדרך להר המשחה","Kevesh HaParah · causeway to Har HaMishchah",7,0,"bayis_sheni","",[345,34,-58,430,2,0,55]],
  ["hakhel_bimah","avodah","בימת ההקהל","Bimas Hakhel · the king’s wooden platform",4,0,"bayis_sheni","",[119.5,19,20,93.5,8,-1,52]],
  ["mishkan_nesiim_wagons","avodah","עגלות הצב של הנשיאים","The Nesi’im’s six covered wagons",5,0,"mishkan","",[-2,10,25,-28,2,0,55]],
  ["goren_aravnah","architecture","גורן ארוונה היבוסי","Goren Aravnah · the place of the Mizbeach",5,0,"bayis_rishon","",[18,18,28,-13,6,2,55]],
  ["korbanos_seder","avodah","סדר הקרבנות","Seder HaKorbanos · the order of the offerings",3,0,"","",[30,22,40,0,8,0,55]],
  ["korban_chatas_karnos","avodah","מתן דם החטאת על ארבע הקרנות","The Chatas on the four horns",2,0,"","",[25,18.5,25,13.5,12.4,13.5]],
  ["korban_shelamim_todah","avodah","שלמים ותודה","Shelamim and Todah",3,0,"","",[17.13,8.6,-44.61,4.9,5.7,-43.28,48]],
  ["korban_menachos_haof","avodah","מנחות וקרבנות העוף","Menachos and bird offerings",4,0,"","",[-22,9.4,23.5,-15.4,5.2,15.4,48]],
  ["arba_tzomos_zechariah","avodah","ארבעת הצומות נהפכים לששון ולשמחה","The Four Fasts Turned to Joy (Arba Tzomos)",3,0],
  ["asarah_beteves_siege","avodah","עשרה בטבת · המצור על ירושלים","Tenth of Teves: The Siege of Jerusalem",8,0],
  ["shivah_asar_betammuz_breach","avodah","שבעה עשר בתמוז · חמש הפורענויות והבקעת החומה","Seventeenth of Tammuz: The Five Tragedies & Breach of the Wall",7,0],
  ["tishah_beav_churban","avodah","תשעה באב · חורבן שני הבתים והשראת השכינה","Tishah BeAv: The Two Destructions & Eternal Presence",7,0],
  ["tzom_gedalyah_remnant","avodah","צום גדליה בג׳ בתשרי · השארית והשיבה","Tzom Gedalyah (3 Tishrei): The Remnant & Return",5,0],
  ["tzidkiyahu_escape_cave","architecture","מערת צדקיהו ושער בין החומותיים","Me’aras Tzidkiyahu & the Gate Between the Two Walls",6,0,"bayis_rishon","",[360,-10,620,185,-110,345,54]],
  ["adar_shulchanim","avodah","השולחנות של אדר · מחצית השקל","The tables of Adar · the half-shekel",3,0],
  ["thirteen_parochos","vessels","שלוש עשרה הפרוכות שבבית שני","The Thirteen Parochos of Bayis Sheni",7,0],
  ["pinchas_96_niches","garments","תשעים ושישה חלונות בגדי כהונה · לשכת פנחס","Ninety-Six Garment Niches · Pinchas’s Chamber",6,0],
  ["shemen_hamishchah","materials","שמן המשחה וארגז הפלשתים","Shemen HaMishchah & the Argaz of the Plishtim",7,0],
  ["lo_taasun_iti","architecture","איסור לא תעשון אתי · תבנית המקדש וכליו","Lo Ta’asun Iti · Prohibition of Exact Sanctuary Replicas",7,0],
  ["ten_laws_jerusalem","architecture","עשרת הדברים המיוחדים בירושלים","The Ten Special Laws of Jerusalem",5,0],
  ["mora_mikdash_laws","avodah","מורא מקדש וקדושת המקום לאחר החורבן","Mora Mikdash & Post-Churban Reverence",8,0],
  ["building_mikdash_laws","architecture","הלכות בניין בית המקדש","Laws of Building the Beis HaMikdash",10,0],
  ["kedushah_rishonah_eternal","architecture","קדושה ראשונה קידשה לשעתה ולעתיד לבוא","Eternal Sanctity · Kedushah Rishonah vs. Ra’avad",7,0],
  ["devir_repair_hierarchy","avodah","סדר הכניסה לתיקון קודש הקדשים","Kodesh HaKodashim Five-Tier Repair Hierarchy",5,0],
  ["fifteen_memunim","avodah","חמשה עשר הממונים הקבועים במקדש","The Fifteen Permanent Temple Officers (Memunim)",6,0],
  ["mishmaros_hierarchy","avodah","עשרים וארבעה משמרות, בתי אבות ושמונה דרגות הכהונה","The 24 Mishmaros, Batei Avos & 8-Tier Priestly Hierarchy",11,0],
  ["maamados_delegations","avodah","עשרים וארבעה מעמדות העם","The Twenty-Four Ma’amados National Lay Delegations",7,0],
  ["kohen_gadol_special_laws","garments","דינים מיוחדים לכהן גדול","Special Laws of the Kohen Gadol",7,0],
  ["leviim_roles_training","avodah","הכשרת הלויים, קולם והפרדת תפקידיהם","Levi’im Training, Voice/Age & Role Separation",7,0],
  ["klei_shareis_ketores_aron","vessels","כלי שרת, הלכות הקטורת ונשיאת הארון","Klei Shareis, Ketores Halachos & Carrying the Aron",8,0],
  ["bigdei_kehunah_maintenance","garments","שמירת בגדי כהונה, גניזתם, סדר הלבישה וחציצה","Bigdei Kehunah Maintenance, Genizah, Dressing Order & Chatzitzah",7,0],
  ["urim_vetumim_protocol","garments","סדר השאלה באורים ותומים ושבעים ושתיים האותיות","Urim veTumim Inquiry Protocol & the 72/50 Letters",6,0],
  ["jerusalem_expansion_rite","architecture","קידוש תוספת ירושלים והעזרה","Ceremonial Expansion of Jerusalem & the Azarah",6,0],
  ["shushan_amah_rods","architecture","שתי אמות המידה בעליית שושן הבירה","Two Master Amah Rods Above Sha’ar Shushan",3,0,"bayis_sheni","",[274,14.6,-9.3,271.6,14.45,-9.34,38]],
  ["silver_kevesh_table","vessels","שולחן הכסף במערב הכבש ושלושה עשר שולחנות","Silver Service-Vessel Table West of the Kevesh & All 13 Tables",5,0],
  ["yechezkel_altar_tiers","architecture","מדרגות מזבח העולה בחזון יחזקאל","Yechezkel 43:13–17 Prophetic Altar Tiers",7,0],
  ["mishkan_kerashim_taper","architecture","עובי קרשי המשכן · שווים או הולכים ודקים","Mishkan Kerashim · Uniform vs. Tapered Thickness",6,0],
  ["mishkan_tent_roof","architecture","גג המשכן · יריעות העזים על השש או מוגבהות טפח","Mishkan Roof · Goat Hair on the Linen or a Tefach Above It",6,0],
  ["aron_badim_orientation","vessels","כיוון בדי הארון · באורכו או ברוחבו","Aron Carrying Poles (Badim) · Long-Side vs. Short-End",8,0],
  ["rishon_ulam_120","architecture","אולם בית ראשון · שלושים אמה לעומת מאה ועשרים","Bayis Rishon Ulam · 30-Amah vs. 120-Amah Tower Facade",6,0],
  ["thirteen_azarah_gates","architecture","שבעה ושלושה עשר שערי העזרה ושלוש עשרה השתחוויות","7 vs. 13 Azarah Gates & 13 Prostrations, Shofaros & Tables",11,0],
  ["parah_beis_haeven","avodah","לשכת בית האבן והתינוקות על דלתות שעל גבי שוורים לשילוח","Lishkas Beis HaEven Quarantine & Children on Doors Across Oxen to Shiloach",8,0],
  ["kaftor_vaferach_har_habayis","architecture","כפתור ופרח · עדות על הר הבית ואבן השתייה","Kaftor VaFerach · 14th-Century Har HaBayis & Even HaShtiyah Topography",4,0],
  ["chinuch_mikdash_mitzvos","avodah","תרי״ג מצוות במקדש · ספר החינוך והסמ״ג","613-Mitzvos Architecture of the Beis HaMikdash",6,0],
  ["shalosh_regalim_reiyah","avodah","שלוש רגלים · עולת ראייה, חגיגה והגבהת השולחן","Shalosh Regalim · Re’iyah, Chagigah & Displaying the Shulchan",6,0],
  ["pesach_sheni_rite","avodah","פסח שני · י״ד באייר","Pesach Sheni · The Fourteenth of Iyar",4,0],
  ["shemini_atzeres_musaf","avodah","שמיני עצרת · פר אחד ותפילת גשם","Shemini Atzeres · The Single Bull & Winter Rain Prayers",5,0],
  ["taharas_hametzora_rite","avodah","טהרת המצורע · שמונה ימי טהרה ושער ניקנור","Taharas HaMetzora · Eight-Day Purification & Sha’ar Nikanor",5,0],
  ["tiglachas_hanazir_rite","avodah","תגלחת הנזיר · לשכת הנזירים וקרבנותיו","Tiglachas HaNazir · Lishkas HaNezirim & Concluding Offerings",5,0],
  ["seder_hasotah_rite","avodah","סדר השקאת הסוטה · מי הכיור, עפר המשכן ושלום בית","Seder HaSotah · Sanctuary Water, Earth & Shalom Bayis",6,0],
  ["shekalim_terumas_halishkah","avodah","מחצית השקל ותרומת הלשכה · שלוש־עשרה שופרות ושלוש קופות","Machatzis HaShekel & Terumas HaLishkah · Thirteen Shofaros & Three Baskets",6,0],
  ["sacred_craftsmen_avtinas_garmu","avodah","מלאכת הקודש · בית אבטינס, בית גרמו ולשכת עושי חביתין","Sacred Craftsmen · Beis Avtinas, Beis Garmu & Lishkas Osei Chavitin",6,0],
  ["kohen_gadol_investiture_rite","avodah","חינוך הכהן הגדול · שמן המשחה, מרובה בגדים ומנחת חינוך","Investiture of the Kohen Gadol · Shemen HaMishchah, Merubeh Begadim & Minchas Chinuch",5,0],
  ["sanhedrin_lineage_urim_rite","avodah","בדיקת יוחסין בלשכת הגזית ושאלת אורים ותומים","Sanhedrin Lineage Examination & Urim VeTumim Inquiry",5,0],
  ["mechusrei_kapparah_rite","avodah","מחוסרי כפרה וקרבן עולה ויורד","Mechusrei Kapparah & Korban Oleh VeYored",6,0],
  ["nesachim_chosamos_rite","avodah","מנחת נסכים, חותמות והוצאת הדשן","Minchas Nesachim, Chosamos & Hotza’as HaDeshen",8,0],
  ["arachin_bedek_habayis_rite","avodah","ערכין, הקדש ובדק הבית","Arachin, Hekdesh & Bedek HaBayis",7,0],
  ["ramchal_master_plan_334","architecture","מתאר־העל של הרמח״ל · מעטפת 334 × 329 וחצר 317 × 312","Ramchal Master Layout · 334 × 329 Envelope & 317 × 312 Court",5,0,"bayis_shlishi","",[220,175,220,-20,10,0,56]],
  ["ramchal_gate_eilim","architecture","עמודי השערים בני שישים אמה · רמח״ל","Sixty-amah pillars of the gates · Ramchal",4,0,"bayis_shlishi","",[150,10,22,104,26,0,70]],
  ["ramchal_lishkos_hakodesh","architecture","הלשכות הנסמכות על עמודים · רמח״ל","Chambers on pillars beside the House · Ramchal",4,0,"bayis_shlishi","",[-18,46,-152,-100,9,-80,56]],
  ["semichah_yisrael","avodah","סמיכה · כניסת ישראל לעזרת כהנים לצורך קרבנו","Semichah · Israelite Entering for His Offering",14,0,"","",[19,23,-18,0,5,-29,61]],
  ["keveshim_ktanim","vessels","שני הכבשים הקטנים","Keveshim Ktanim · the two side ramps",4,2,"","",[0,36,43,0,5,24,58]],
  ["shitin","vessels","השיתין וטבלת השיש","Shitin · drains and the marble tablet",5,0,"","",[-22.5,8.6,20.5,-15.8,4.7,15.5,42]],
  ["ravuvah","vessels","הרבובה שבכבש","Ravuvah · the niche in the Kevesh",2,0,"","",[-12.8,7.6,22.4,-8,6,24,46]],
  ["two_faced_cheruvim","architecture","כרובים בעלי שני פנים ותמורות","Two-faced Cheruvim and palms",6,0,"","",[-91,19.5,-3,-92.5,22,10,56]],
  ["amaltraos_klonsaos","architecture","אמלתראות וכלונסות של ארז","Amaltra’os and Klonsa’os · lintels and cedar ties",4,0,"bayis_sheni","",[-12,60,17,-51,65,0]],
  ["lechem_hapanim","vessels","לחם הפנים, סניפים וקנים","Lechem HaPanim · folded loaves, Senifim and Kanim",4,5,"","",[-96,13.3,-4.1,-99,12.4,-7,42]],
  ["mishkan_roof_drapery","materials","ארבע שכבות הכיסוי של המשכן","The four layers over the Mishkan",5,4,"mishkan","",[-150,18,14,-131.6,6.5,1,55]],
  ["rishon_yachin_boaz","architecture","יכין ובועז לפני בית שלמה","Yachin and Boaz before Shlomo’s House",4,0,"bayis_rishon","",[-20,16,38,-55,14,0,55]],
  ["ezra_foundation_tears_joy","architecture","בכי ושמחה בייסוד הבית","Tears and joy at the founding of the House",5,0,"bayis_sheni_ezra","",[22,37,34,-53,44,0,55]],
  ["herodian_retaining_enclosure","architecture","כתלי התמך של הורדוס וגבול חמש מאות על חמש מאות","Herod’s retaining walls and the 500 × 500 boundary",4,2,"bayis_sheni","",[320,220,490,-40,0,80]],
  ["sheni_chuldah_gates","architecture","שערי חולדה והמעלות הדרומיות","Sha’arei Chuldah and the southern steps",3,2,"bayis_sheni","",[-25,-18,695,-25,-14,510]],
  ["sheni_kiponus_gate","architecture","שער קיפונוס · קשת וילסון וקשת רובינסון","Sha’ar Kiponus · Wilson’s Arch and Robinson’s Arch",4,0,"bayis_sheni","",[-465,22,315,-336,-6,217]],
  ["sheni_tadi_gate","architecture","שער טדי ושתי אבניו המוטות","Sha’ar Tadi · two leaning stones",3,0,"bayis_sheni","",[22,16,-545,0,8,-485,46]],
  ["sheni_shushan_gate","architecture","שער שושן והכותל המזרחי הנמוך","Sha’ar Shushan and the low eastern wall",5,0,"bayis_sheni","",[320,18,28,270,9,0,48]],
  ["sheni_nikanor_doors","architecture","דלתות ניקנור ושני הפשפשין","The doors of Nikanor and the two Pishpeshin",5,2,"bayis_sheni","",[55,19,9,28,19,0,56]],
  ["sheni_nikanor_chambers","architecture","לשכת פנחס המלביש ולשכת עושי חביתין","The chambers of Pinchas and of the Chavitin",5,0,"bayis_sheni","",[6,24,0,21,17,-13,58]],
  ["sheni_levite_vaults","architecture","לשכות כלי השיר שתחת עזרת ישראל","The stores of the Levi’im below Ezras Yisrael",3,0,"bayis_sheni","",[47,12,21,28,9,20.5]],
  ["sheni_beis_hamoked","architecture","בית המוקד","Beis HaMoked · the domed hall of the fire",5,4,"bayis_sheni","",[-34,76,-126,-80,47,-68,52]],
  ["sheni_beis_hatevilah","architecture","בתי הטבילה שבמקדש","The places of immersion",5,3,"bayis_sheni","",[-40,63,41,-20,50,69,46]],
  ["ir_david","archaeology","עיר דוד והעופל · רקע ארכיאולוגי","City of David & Ha’Ophel · Archaeological Context",5,1,"bayis_rishon","",[120,40,1020,-250,-135,1260]],
  ["shiloach_pilgrimage","archaeology","בריכת השילוח, דרך עולי הרגל ומקוואות העופל · רקע ארכיאולוגי","Shiloach Pool, Stepped Pilgrimage Road & Ophel Mikva’os · Archaeological Context",3,1,"bayis_sheni","",[-340,-163.1,1620,-177,-227.1,1753]],
  ["sheni_beis_hatekiah","architecture","בית התקיעה · הפינה הדרום־מערבית","Place of Trumpeting · Southwest Corner",3,0,"bayis_sheni","",[-410,44,605,-328,15,512,44]],
  ["machaneh_yisrael_degalim","architecture","מחנה ישראל · שנים עשר שבטים סביב המשכן","Machaneh Yisrael · Twelve tribes round the Mishkan",7,0,"mishkan","",[1729,365,500,2541,146,0,50]],
  ["machaneh_leviyah_clans","architecture","מחנה לוויה · משפחות הלוויים סביב החצר","Machaneh Leviyah · The clans round the courtyard",5,0,"mishkan","",[-312,54,312,-125,0,198,52]],
  ["shiloh_gate_eli_yad","architecture","שער שילה · כיסא עלי יד הדרך","The gate of Shiloh · Eli’s seat beside the road",4,0,"shiloh","",[-12,14,154,-48,3,96,55]],
  ["shiloh_town_estimated","archaeology","תל שילה · בתים, ממגורות ובתי בד · הקשר ארכאולוגי","Tel Shiloh · Houses, silos and presses · Archaeological Context",4,0,"shiloh","",[-540,210,390,-190,-20,150,50]],
  ["rishon_beis_yaar_halevanon","architecture","רובע המלך שלמה · בית יער הלבנון ואולם הכיסא","Shlomo’s royal quarter · Beis Ya’ar HaLevanon and the Hall of the Throne",5,0,"bayis_rishon","",[300,60,700,100,-40,450,50]],
  ["rishon_mishneh_makhtesh","architecture","המשנה והמכתש · רובעי העיר בשלהי ימי המלוכה","The Mishneh and the Makhtesh · Quarters of the late monarchy",9,0,"bayis_rishon","",[-1100,210,1200,-700,30,640,50]],
  ["ezra_nechemyah_gates","architecture","חומת נחמיה · השערים והמגדלים כסדרם","Nechemyah’s wall · Its gates and towers in order",8,0,"bayis_sheni_ezra","",[420,180,1000,10,-90,620,50]],
  ["ezra_city_wide_few_people","architecture","עיר רחבת ידיים והעם מעט · ירושלים של עולי הגולה","A wide city with few people · Yerushalayim of the returned exiles",5,0,"bayis_sheni_ezra","",[480,40,1500,0,-125,980,50]],
  ["sheni_yerushalayim_houses","architecture","ירושלים בתפארתה · בתים, שווקים ואורחים","Yerushalayim in its beauty · Houses, streets and guests",8,0,"bayis_sheni","",[-520,125,690,-875,30,310,55]],
  ["city_estimated_infill","archaeology","בתים וחומות משוערים · כיצד לקרוא את העיר · הקשר ארכאולוגי","Estimated houses and walls · How to read the city · Archaeological Context",3,0,"","",[-520,420,1300,-420,20,560,50]],
  ["har_hakafah_pilgrims","avodah","הקפת הר הבית · דרך ימין ואבלים","Circumambulation of Har HaBayis & Comforting Mourners",2,0,"","",[172,11,42,184,1,4,46]],
  ["har_sanhedrin_71","avodah","סנהדרין גדולה בלשכת הגזית","Great Sanhedrin of 71 in Lishkas HaGazis (Chamber of Hewn Stone)",3,0,"","",[58,14,55,37,1,68,52]],
  ["har_courts_23","avodah","בתי דין של עשרים ושלושה בפתחי הר הבית והעזרה","Courts of 23 at the Mount & Azarah Gates",2,0,"","",[187,9,-37,205,1.4,-28,48]],
  ["har_thirteen_shofaros","vessels","שלושה עשר שופרות ולשכת החותמות","Thirteen Shofaros Chests, Moneychangers & Nesachim Tokens",3,0,"","",[169,10,-19,156,1,-40,56]],
  ["har_wood_chamber","avodah","תילוע העצים בלשכת העצים","Daily Wood Inspection in Lishkas HaEitzim",3,0,"","",[85,9,-58,76.6,1.4,-74.5,46]],
  ["har_nazir_chamber","avodah","לשכת הנזירים · בישול השלמים ושילוח השיער","Nazirite Chamber — Boiling the Shelamim & Shaving",2,0,"","",[84,8,87,78,2.2,74,44]],
  ["har_metzora_nikanor","avodah","טהרת המצורע בשער המזרח","Purification of the Metzora at the Eastern Gate",2,0,"","",[46,8,1.6,49.7,6,-3,44]],
  ["har_sotah_kinnim","avodah","קרבנות היחיד · קינים, תודה ומעמד סוטה","Individual Offerings (Kinnim, Todah) & Sotah at the Gate",4,0,"","",[67,9,1.8,54.5,5.4,-2,46]],
  ["har_torah_porticoes","avodah","שיעורי תורה בסטווים שבהר הבית","Torah Teaching Circles in the Porticoes",2,0,"","",[195,8,-101,211,1.4,-107,44]],
  ["har_watch_24_posts","avodah","שמירת המשכן והמקדש · מחנה הלוויים ועשרים וארבעה משמרות","Sanctuary Watch — Levitical Camp & 24 Temple Mount Posts",3,0,"","",[183,8,-17,199,2.4,-3,46]],
  ["cave_of_skulls_tolaas_shani","archaeology","מערת הגולגולות · אריג שני תולעת מכרמס · הקשר ארכאולוגי","Cave of Skulls · Scarlet Kermes Textile (Tola’as Shani) · Archaeological Context",4,0,"mishkan"],
  ["timna_purple_and_textiles","archaeology","בקעת תמנע · ארגמן, אריגים ופחמי עץ שיטה · הקשר ארכאולוגי","Timna Valley · Royal Purple (Argaman), Textiles & Acacia Fuel · Archaeological Context",3,0,"mishkan"],
  ["coastal_murex_dye_vats","archaeology","תעשיית צביעת הארגמן בחוף · תל שקמונה ואתרי הברונזה והברזל · הקשר ארכאולוגי","Coastal Murex Dye Industry · Tel Shiqmona & LB–Iron I Sites · Archaeological Context",3,0,"mishkan"],
  ["bronze_age_copper_mirrors","archaeology","מראות נחושת וארד מתקופת הברונזה המאוחרת · הקשר ארכאולוגי","Late Bronze Age Cast Copper-Bronze Hand Mirrors · Archaeological Context",3,0,"mishkan"],
  ["bronze_age_portable_tent_engineering","archaeology","הנדסת אוהלים ניידים במזרח הקדום · מקבילה טקסטואלית בלבד","Portable Tent-Shrine Engineering · Text-Only Ancient Near Eastern Parallels",3,0,"mishkan"],
  ["merneptah_stele_and_desert_context","archaeology","מצבת מרנפתח ו״הטיית האדריכלות״ במדבר · הקשר טקסטואלי בלבד","Merneptah Stele & Arid-Zone “Architectural Bias” · Text-Only Context",3,0,"mishkan"],
  ["gilgal_jordan_valley_enclosures","archaeology","מתחמי ״כף הרגל״ בבקעת הירדן (אתרי גלגל משוערים) · הקשר ארכאולוגי","Jordan Valley “Footprint” Enclosures (Gilgal Candidate Sites) · Archaeological Context",3,0,"mishkan"],
  ["mount_eival_altar_archaeology","archaeology","המבנה בהר עיבל ומחלוקת המזבח · הקשר ארכאולוגי","Mount Eival Iron I Structure & Altar Debate · Archaeological Context",4,0,"mishkan"],
  ["izbet_sartah_early_epigraphy","archaeology","אוסטרקון עזבת צרטה וכתובות אלפבית מוקדמות · הקשר ארכאולוגי","‘Izbet Sartah Abecedary & Early Alphabetic Epigraphy · Archaeological Context",3,0,"mishkan"],
  ["ark_stations_beth_shemesh_kiryat_yearim","archaeology","תחנות הארון · תל בית שמש וקריית יערים · הקשר ארכאולוגי","Ark Stations · Tel Beth-Shemesh & Kiryat Ye’arim · Archaeological Context",3,0,"mishkan"],
  ["givon_and_nov_mishkan_stations","archaeology","גבעון (אל־ג׳יב) והאתר הלא מאומת של נוב · הקשר ארכאולוגי","Givon (el-Jib) & Unconfirmed Site of Nov · Archaeological Context",3,0,"givon"],
  ["khirbet_qeiyafa_shrine_and_ostracon","archaeology","חירבת קייאפה · דגם מקדש מאבן גיר והאוסטרקון · הקשר ארכאולוגי","Khirbet Qeiyafa · Limestone Shrine Model & Ostracon · Archaeological Context",3,0,"mishkan"],
  ["shiloh_ceramic_pomegranate","archaeology","תל שילה · תליון רימון חרס (2018) וממצא הפיאנס (2024) · הקשר ארכאולוגי","Tel Shiloh · Ceramic Pomegranate Pendant (2018) & 2024 Faience Find · Archaeological Context",3,0,"shiloh"],
  ["shiloh_collared_rim_pithoi","archaeology","תל שילה · קנקני שפת צווארון, דגן חרוך וחורבן 1050–1000 לפנה״ס · הקשר ארכאולוגי","Tel Shiloh · Collared-Rim Pithoi, Charred Grain & 1050–1000 BCE Destruction · Archaeological Context",3,0,"shiloh"],
  ["shiloh_altar_horns_context","archaeology","תל שילה · קרני מזבח מאבן גיר (ממצא ראשוני 2019) · הקשר ארכאולוגי","Tel Shiloh · Limestone Altar Horns (Preliminary 2019 Finds) · Archaeological Context",3,0,"shiloh"],
  ["shiloh_sacrificial_bones_favissa","archaeology","תל שילה · מצבורי עצמות קורבנות ובורות גניזה (שפיט מול ראשוני) · הקשר ארכאולוגי","Tel Shiloh · Sacrificial Bone Deposits & Favissa (Peer-Reviewed vs. Preliminary) · Archaeological Context",3,0,"shiloh"],
  ["shiloh_northern_plateau_area_h1","archaeology","תל שילה · הרמה הצפונית, מבנה שטח ח׳1 ושער 2025 · הקשר ארכאולוגי","Tel Shiloh · Northern Plateau, Area H1 Building & 2025 Gate Report · Archaeological Context",3,0,"shiloh"],
  ["shiloh_continuity_siloun_mikvaot","archaeology","תל שילה · מקוואות בית שני, כלי אבן וגאוגרפיה אזורית · הקשר טקסטואלי בלבד","Tel Shiloh · Second Temple Mikva’ot, Chalk Vessels & Regional Geography · Text-Only Context",3,0,"shiloh"],
  ["tmsp_immer_priestly_bulla","archaeology","סינון עפר הר הבית · בולת ״[…]יהו בן אמר״ · הקשר ארכאולוגי","TMSP · “[…]-yahu ben Immer” Priestly Clay Bulla · Archaeological Context",3,0,"bayis_rishon"],
  ["tmsp_yedayah_asayahu_bulla","archaeology","סינון עפר הר הבית · בולת ״ליד[ע]יה [בן] עשיהו״ (יולי 2025) · הקשר ארכאולוגי","TMSP · “Yedayah [ben] Asayahu” Bulla (July 2025) · Archaeological Context",3,0,"bayis_rishon"],
  ["ophel_solomonic_wall_gatehouse","archaeology","העופל · חומה ושער ארבעת התאים מימי בית ראשון · הקשר ארכאולוגי","Ophel · Solomonic-Era Wall & Four-Chambered Gatehouse · Archaeological Context",3,0,"bayis_rishon","",[95,-20,565,0,-56,473,52]],
  ["ophel_pithos_inscription","archaeology","העופל · כתובת קנקן האגירה · הקשר ארכאולוגי","Ophel · Incised Pithos Rim Inscription · Archaeological Context",3,0,"bayis_rishon"],
  ["yehuchal_gedalyahu_bullae","archaeology","עיר דוד · בולות יהוכל וגדליהו (ירמיהו ל״ח, א׳) · הקשר ארכאולוגי","City of David · Bullae of Yehuchal & Gedalyahu (Yirmiyahu 38:1) · Archaeological Context",3,0,"bayis_rishon"],
  ["armon_hanatziv_proto_aeolic","archaeology","ארמון הנציב, עיר דוד ורמת רחל · כותרות תמורה (פרוטו־איוליות) · הקשר ארכאולוגי","Armon HaNatziv, City of David J1 & Ramat Rachel · Proto-Aeolic Capitals · Archaeological Context",3,0,"bayis_rishon"],
  ["gihon_spring_tower_channel_ii","archaeology","מעיין הגיחון · מגדל המעיין, הבריכה ותעלה 2 · הקשר ארכאולוגי","Gihon Spring · Cyclopean Spring Tower, Pool & Channel II · Archaeological Context",3,0,"bayis_rishon"],
  ["first_temple_quarries_context","archaeology","מחצבות ״מלכה״ מימי בית ראשון וייחוס מערת צדקיהו · הקשר ארכאולוגי","First Temple Meleke Quarries & Zedekiah’s Cave Distinction · Archaeological Context",3,0,"bayis_rishon"],
  ["arad_ostracon_18_beis_hashem","archaeology","תל ערד · אוסטרקון 18 (״בית ה׳״) ושמות כהונה · הקשר ארכאולוגי","Tel Arad · Ostracon 18 (“House of Hashem”) & Priestly Names · Archaeological Context",3,0,"bayis_rishon"],
  ["jerusalem_assyrian_tribute_sherd_2025","archaeology","עיר דוד · שבר כתב יתדות אשורי על מס (אוקטובר 2025) · הקשר ארכאולוגי","City of David · Assyrian Tribute Cuneiform Sherd (Oct 2025) · Archaeological Context",2,0,"bayis_rishon"],
  ["royal_steward_silwan_adoniyahu","archaeology","משקוף ״אשר על הבית״ בסילואן ובולת אדניהו · הקשר ארכאולוגי","Silwan “Royal Steward” Lintel & Adoniyahu Bulla · Archaeological Context",3,0,"bayis_rishon"],
  ["first_temple_judean_weights_pack","archaeology","משקולות אבן יהודאיות · שני שקלים, פים, נצף ומשקולת שתי גרות מזויפת · הקשר ארכאולוגי","First Temple Judean Stone Weights · 2-Shekel, Pim, Nesef & “Fraudulent 2-Gera” · Archaeological Context",3,0,"bayis_rishon"],
  ["givati_ivory_inlays_vanilla_wine","archaeology","חניון גבעתי מבנה 100 · שיבוצי שנהב ויין מתובל בווניל · הקשר ארכאולוגי","Givati Building 100 · Elephant-Ivory Inlays & Vanilla-Spiced Wine · Archaeological Context",3,0,"bayis_rishon"],
  ["city_of_david_uzziah_earthquake","archaeology","עיר דוד · חורבן רעידת האדמה במאה ה־8 לפנה״ס (עמוס א׳, א׳) · הקשר ארכאולוגי","City of David · 8th-Century BCE Earthquake Destruction (Amos 1:1) · Archaeological Context",3,0,"bayis_rishon"],
  ["babylonian_siege_586_synchronisms","archaeology","מצור 586 לפנה״ס, מקבילות מלכותיות והחרגות חזותיות וזיופים · הקשר ארכאולוגי","586 BCE Siege, Royal Synchronisms & Art. II Exclusions · Archaeological Context",3,0,"bayis_rishon"],
  ["cyrus_cylinder","archaeology","גליל כורש · הקשר ארכאולוגי","Cyrus Cylinder · Archaeological Context",2,0,"bayis_sheni_ezra"],
  ["nehemiah_wall_northern_tower","archaeology","חומת נחמיה והמגדל הצפוני (שטח ג׳) · הקשר ארכאולוגי","Nehemiah’s Wall & Northern Tower (Area G) · Archaeological Context",3,0,"bayis_sheni_ezra"],
  ["givati_persian_yehud","archaeology","שכבות יהד מן התקופה הפרסית בחניון גבעתי · הקשר ארכאולוגי","Givati Persian-Period Yehud Strata · Archaeological Context",2,0,"bayis_sheni_ezra"],
  ["yehud_yrslm_stamp_impressions","archaeology","טביעות החותם ״יהד״ ו״ירשלם״ · הקשר ארכאולוגי","Yehud & Yrslm Stamp Impressions · Archaeological Context",3,0,"bayis_sheni_ezra"],
  ["yehud_silver_coins","archaeology","מטבעות הכסף הזעירים של יהד (תיעוד טקסטואלי בלבד) · הקשר ארכאולוגי","Yehud Fractional Silver Coins (Text-Only) · Archaeological Context",2,0,"bayis_sheni_ezra"],
  ["ramat_rachel_persian_garden","archaeology","הגן הפרסי ברמת רחל ואבקני האתרוג · הקשר ארכאולוגי","Ramat Rachel Persian Garden & Etrog Pollen · Archaeological Context",2,0,"bayis_sheni_ezra"],
  ["elephantine_wadi_daliyeh_papyri","archaeology","אגרות יב ובולות ואדי דליה · הקשר ארכאולוגי","Elephantine & Wadi Daliyeh Papyri · Archaeological Context",3,0,"bayis_sheni_ezra"],
  ["mattityahu_antigonus_menorah_coin","archaeology","מטבע המנורה והשולחן של מתתיהו אנטיגונוס · הקשר ארכאולוגי","Mattityahu Antigonus Menorah & Shulchan Coin · Archaeological Context",2,0,"bayis_sheni_ezra"],
  ["kishle_hasmonean_first_wall_2025","archaeology","החומה הראשונה החשמונאית בקישלה (דצמבר 2025) · הקשר ארכאולוגי","Kishle Hasmonean First Wall (Dec 2025) · Archaeological Context",2,0,"bayis_sheni_ezra"],
  ["givati_seleucid_acra_chanukah","archaeology","מצודת החקרא הסלאוקית ורעפי אנטיוכוס (חנוכה) · הקשר ארכאולוגי","Givati Seleucid Akra & Roof Tiles (Chanukah) · Archaeological Context",2,0,"bayis_sheni_ezra"],
  ["hasmonean_mount_baris_aqueduct","archaeology","הר הבית החשמונאי, הבירה ואמת המים הצפונית · הקשר ארכאולוגי","Hasmonean Mount, Baris & Northern Aqueduct · Archaeological Context",2,0,"bayis_sheni_ezra","",[-335,36,-390,-250,-6,-260,56]],
  ["hasmonean_jerusalem_jasons_mikvaos","archaeology","המגדל החשמונאי, קבר יסון, מקוואות ומטמון · הקשר ארכאולוגי","Hasmonean Tower, Jason’s Tomb, Mikva’os & Hoard · Archaeological Context",2,0,"bayis_sheni_ezra"],
  ["qumran_temple_manuscript_witnesses","archaeology","עדויות כתבי קומראן (מקור היסטורי לא־הלכתי) · הקשר ארכאולוגי","Qumran Non-Normative Manuscript Witnesses · Archaeological Context",2,0,"bayis_sheni_ezra"],
  ["mount_gerizim_hyrcanus_21_kislev","archaeology","חורבן מתחם הר גריזים (כ״א בכסלו, טקסט בלבד) · הקשר ארכאולוגי","Mount Gerizim Destruction (21 Kislev, Text-Only) · Archaeological Context",2,0,"bayis_sheni_ezra"],
  ["daka_leyah_seal","archaeology","חותם החומר הארמי ״דכא ליה״ · הקשר ארכאולוגי","Daka Le-Yah Aramaic Clay Seal · Archaeological Context",2,0,"bayis_sheni"],
  ["qorban_chalk_vessel","archaeology","שבר כלי גיר חרוט ״קרבן״ וזוג יונים · הקשר ארכאולוגי","Qorban Inscribed Chalk Vessel Rim · Archaeological Context",2,0,"bayis_sheni"],
  ["nikanor_ossuary_inscription","archaeology","כתובת גלוסקמת ניקנור אלכסא · הקשר ארכאולוגי","Nikanor Ossuary Inscription · Archaeological Context",2,0,"bayis_sheni"],
  ["simon_builder_ossuary","archaeology","גלוסקמת ״סמונ בנה הכלה״ · הקשר ארכאולוגי","Simon “Builder of the Sanctuary” Ossuary · Archaeological Context",2,0,"bayis_sheni"],
  ["paris_akeson_pavement_stone","archaeology","כתובת תרומת הריצוף של פאריס בן אקסון · הקשר ארכאולוגי","Paris Son of Akeson Pavement Plaque · Archaeological Context",2,0,"bayis_sheni"],
  ["theodotus_synagogue_inscription","archaeology","כתובת בית הכנסת של תיאודוטוס · הקשר ארכאולוגי","Theodotus Synagogue Inscription · Archaeological Context",2,0,"bayis_sheni"],
  ["caesarea_mishmaros_plaque","archaeology","כתובת עשרים וארבע משמרות הכהונה מקיסריה · הקשר ארכאולוגי","Caesarea 24 Mishmaros Marble Plaque · Archaeological Context",2,0,"bayis_sheni"],
  ["great_revolt_shekels_2025_coin","archaeology","שקלי המרד הגדול ומטבע ״שנת ארבע״ (2025) · הקשר ארכאולוגי","Great Revolt Shekels & Year Four Coin (2025) · Archaeological Context",2,0,"bayis_sheni"],
  ["hananiah_jerusalem_column","archaeology","חולית העמוד של ״חנניה בר דודלוס מירושלים״ · הקשר ארכאולוגי","Hananiah “MiYerushalayim” Column Drum · Archaeological Context",2,0,"bayis_sheni"],
  ["ophel_herodian_sundial","archaeology","שעון השמש הזעיר מן העופל · הקשר ארכאולוגי","Ophel Miniature Herodian Sundial · Archaeological Context",2,0,"bayis_sheni"],
  ["churban_70ce_siege_finds","archaeology","ממצאי מצור וחורבן שנת 70 לספירה · הקשר ארכאולוגי","70 CE Churban Siege & Drain Finds · Archaeological Context",2,0,"bayis_sheni"],
  ["helene_caiaphas_bethphage_epigraphy","archaeology","מלכת חדייב, קיפא, בית פאגי ופיגמנט שער טיטוס · הקשר ארכאולוגי","Queen Helene, Caiaphas, Bethphage & Titus Pigment · Archaeological Context",3,0,"bayis_sheni"],
  ["double_gate_herodian_domes","archaeology","כיפות האבן ההרודיאניות המגולפות בשער הכפול · הקשר ארכאולוגי","Double Gate Carved Herodian Saucer Domes · Archaeological Context",2,0,"bayis_sheni","",[-99,-24,578,-99,-12,512]],
  ["golden_gate_lower_arch","archaeology","הקשת התחתונה הקבורה מתחת לשער הרחמים · הקשר ארכאולוגי","Golden Gate Lower Buried Arch · Archaeological Context",2,0,"bayis_sheni","",[348,8,-161,276,-12,-161]],
  ["herodian_architectural_fragments","archaeology","שרידי אדריכלות הרודיאניים וסטיו המלכותי · הקשר ארכאולוגי","Herodian Royal Stoa & Architectural Fragments · Archaeological Context",2,0,"bayis_sheni","",[-10,4,580,-10,-2,505,54]],
  ["pools_of_bethesda_aqueducts","archaeology","בריכות בית חסדא, האמה העליונה ובריכות ירושלים · הקשר ארכאולוגי","Pools of Bethesda, High Aqueduct & City Pools · Archaeological Context",2,0,"bayis_sheni","",[305,58,-565,140,-10,-490,58]],
  ["second_temple_ashlar_quarries_walls","archaeology","מחצבות הגזית, החומה השלישית ומצוק אנטוניה · הקשר ארכאולוגי","Second Temple Quarries, Third Wall & Antonia Scarp · Archaeological Context",2,0,"bayis_sheni","",[-345,22,-555,-290,-10,-490,54]],
  ["mount_moriah_bedrock_contours","archaeology","קווי הגובה של סלע הר המוריה · הקשר ארכאולוגי","Mount Moriah Bedrock Contours · Archaeological Context",2,0,"bayis_shlishi","",[165,220,220,-124,0,0,56]],
  ["even_hashtiyah_cave","archaeology","המערה שמתחת לאבן השתייה · הקשר ארכאולוגי","Cave Beneath Even HaShtiyah · Archaeological Context",2,0,"bayis_shlishi","",[-108,12,18,-124,-4,0,54]],
  ["temple_mount_subterranean_cisterns","archaeology","סקר כ־49 הבורות התת־קרקעיים בהר הבית · הקשר ארכאולוגי","Survey of ~49 Subterranean Cisterns · Archaeological Context",2,0,"bayis_shlishi","",[60,120,290,-60,-16,120,58]],
  ["ritmeyer_500_amah_step","archaeology","המדרגה הקדם־הרודיאנית הצפון־מערבית (כ־262.5 מ׳) · הקשר ארכאולוגי","Ritmeyer NW Pre-Herodian Step (~262.5 m) · Archaeological Context",2,0,"bayis_shlishi","",[-341,32,-252,-261,2,-187,54]],
]

export const SOURCE_INDEX: readonly SourceIndexEntry[] = RAW_INDEX.map((row) => {
  const [id, category, titleHe, titleEn, citationCount, subDetailCount, era, poiId, focus] = row
  const entry: {
    id: string
    category: SourceCategory
    era?: TempleEraId
    titleHe: string
    titleEn: string
    poiId?: string
    focusAmos?: SourceFocusAmos
    citationCount: number
    subDetailCount: number
  } = { id, category, titleHe, titleEn, citationCount, subDetailCount }
  if (era) entry.era = era
  if (poiId) entry.poiId = poiId
  if (focus) {
    entry.focusAmos = {
      pos: [focus[0], focus[1], focus[2]],
      target: [focus[3], focus[4], focus[5]],
      fov: focus[6] ?? 50,
    }
  }
  return entry
})

export const SOURCE_INDEX_MAP: Readonly<Record<string, SourceIndexEntry>> =
  Object.fromEntries(SOURCE_INDEX.map((entry) => [entry.id, entry]))
loadedSources.index = SOURCE_INDEX_MAP

// Aliases used by build-time ID-only redirects (assetLibrary.ts, harHabayisLife.ts).
export { SOURCE_INDEX as SOURCE_LIBRARY, SOURCE_INDEX_MAP as SOURCE_MAP }

// Keys mirror FLYTHROUGH_CHAPTERS. Keep lower thirds shorter than the Inspector notes.
export const CHAPTER_SOURCES: Readonly<Record<string, string>> = {
  mount: "Yechezkel 43:1–5, 45:2 · Middos 2:1 · Beis HaBechirah 5:1",
  outer: "Yechezkel 40:5–16, 22, 44:1–3 · Middos 2:3 · Yoma 38a",
  court: "Yechezkel 40:17–19, 23, 27, 46:21–24 · Radak on 40:17",
  inner: "Yechezkel 40:28–37, 44–47 · Middos 2:6 · Tamid 7:3",
  altar: "Yechezkel 43:13–17 · Middos 3:1–4 · Tamid 2:1–5 · Avos 5:5",
  basin: "Shmos 30:18–21, 38:8 · Middos 3:6 · Yoma 37a · Zevachim 19b",
  rings: "Middos 3:5 · Tamid 3:5 · Shekalim 6:4 · Beis HaBechirah 5:14",
  ulam: "Yechezkel 40:48–49 · Melachim I 7:15–22 · Middos 3:6–8 · Tamid 7:2",
  heichal: "Yechezkel 41:1–2, 16–25 · Melachim I 6:4, 29–35 · Middos 4:1",
  menorah: "Shmos 25:31–40 · Menachos 28b–29a · Tamid 3:9 · Beis HaBechirah 3:1–12",
  incense: "Shmos 28:2–39, 30:1–10 · Tamid 6:2–3 · Klei HaMikdash 8:1–3",
  table: "Shmos 25:23–30 · Vayikra 24:5–9 · Menachos 11:5–7",
  ark: "Yechezkel 41:3–4 · Shmos 25:10–22 · Melachim I 6:20–28 · Yoma 53b",
  doors: "Yechezkel 41:23–26 · Melachim I 6:31–35 · Middos 4:1",
  water: "Yechezkel 47:1–12 · Yoma 77b–78a · Middos 2:6",
  skyline: "Yechezkel 43:10–12, 45:2 · Middos 4:6–7 · Sukkah 51b",
}

let fullSourcesPromise: Promise<LoadedSourcesModule> | null = null

export function registerFullSources(mod: LoadedSourcesModule): void {
  loadedSources.full = mod
}

export const areFullSourcesLoaded = (): boolean => loadedSources.full !== null

export const getLoadedSources = (): LoadedSourcesModule | null => loadedSources.full

export function ensureFullSources(): Promise<LoadedSourcesModule> {
  if (loadedSources.full) return Promise.resolve(loadedSources.full)
  return (fullSourcesPromise ??= import('./sources')
    .then((mod) => {
      const loaded: LoadedSourcesModule = {
        SOURCE_LIBRARY: mod.SOURCE_LIBRARY,
        SOURCE_MAP: mod.SOURCE_MAP,
        SOURCE_ADDENDA: mod.SOURCE_ADDENDA,
      }
      loadedSources.full = loaded
      return loaded
    })
    .catch((err: unknown) => {
      fullSourcesPromise = null
      throw err
    }))
}
