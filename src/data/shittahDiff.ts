/**
 * What two study presets disagree about: one row for each control of `SHITTAH_CONTROLS` whose reading differs, with the
 * difference in measures and a camera that shows the place of the dispute. Pure data, with no scene and no DOM.
 */
import type { Vec3 } from './dimensions';
import type { TempleEraId } from './eras';
import { SHITTAH_CONTROLS, SHITTAH_PRESETS, SHITTAH_ZONES, shittahChoice } from './shittos';
import type { ShittahControl, ShittahOptions, ShittahPresetId, ShittahZone } from './shittos';

export interface ShittahFocusCamera {
  readonly pos: Vec3; // Temple amos
  readonly target: Vec3; // Temple amos
  readonly era?: TempleEraId;
}

export interface ShittahDiffRow {
  readonly key: keyof ShittahOptions;
  readonly zone: ShittahZone;
  readonly labelEn: string;
  readonly labelHe: string;
  readonly valueA: string;
  readonly valueB: string;
  readonly optionLabelA: { readonly en: string; readonly he: string };
  readonly optionLabelB: { readonly en: string; readonly he: string };
  readonly deltaEn: string;
  readonly deltaHe: string;
  readonly has3dGhost: boolean;
  readonly focusCamera?: ShittahFocusCamera;
}

export interface ShittahDiffSummary {
  readonly presetA: ShittahPresetId;
  readonly presetB: ShittahPresetId;
  readonly rows: readonly ShittahDiffRow[];
  readonly totalControls: number;
}

const EVERY_ERA: readonly TempleEraId[] = ['mishkan', 'shiloh', 'givon', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'];
const THIRD_ONLY: readonly TempleEraId[] = ['bayis_shlishi'];

/**
 * The disputes that `builders/shittahCompareOverlay.ts` draws, and the eras in which it draws them. The builder has one
 * entry for each key here, so a row cannot promise an overlay that does not exist.
 */
export const SHITTAH_GHOST_ERAS = {
  keveshDirection: THIRD_ONLY,
  ezrasNashim: THIRD_ONLY,
  outerCourt: THIRD_ONLY,
  westernBuilding: THIRD_ONLY,
  harHaBayisScale: THIRD_ONLY,
  devirCeiling: THIRD_ONLY,
  ritzpah: THIRD_ONLY,
  gateEilim: THIRD_ONLY,
  outerAltarHeight: THIRD_ONLY,
  incenseAltar: THIRD_ONLY,
  evenHashtiyah: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  heichalVesselDepth: THIRD_ONLY,
  altarYesod: THIRD_ONLY,
  rishonUlamHeight: ['bayis_rishon'],
  mishkanRoof: ['mishkan', 'givon'],
  mishkanCourtyardMasach: ['mishkan', 'givon'],
  mishkanAltarHeight: ['mishkan', 'shiloh', 'givon'],
  duchanSteps: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  ezrasNashimGallery: ['bayis_sheni'],
  kolehOrev: ['bayis_sheni', 'bayis_shlishi'],
  beisHaMokedRoof: ['bayis_sheni'],
  sheniAliyahProfile: ['bayis_sheni'],
  amahStandard: EVERY_ERA,
  masterLayout: THIRD_ONLY,
} as const satisfies { readonly [K in keyof ShittahOptions]?: readonly TempleEraId[] };
export type ShittahGhostKey = keyof typeof SHITTAH_GHOST_ERAS;

/** A measure in words for one reading. `to` is what changes when this reading is the second of the two. */
interface Fact {
  readonly en: string;
  readonly he: string;
  readonly to?: { readonly en: string; readonly he: string };
}

/** Numbers joined by a sign keep their order inside Hebrew text. */
const ltr = (text: string): string => `\u2066${text}\u2069`;

const FACTS: { readonly [K in keyof ShittahOptions]: Readonly<Record<ShittahOptions[K], Fact>> } = {
  lechemShape: {
    rambam_box: { en: 'Flat base, upright ends', he: 'תחתית שטוחה ושני ראשים זקופים' },
    rashi_boat: { en: 'Base narrow below and wide above, raised ends', he: 'צרה מלמטה ורחבה מלמעלה, וראשיה גבוהים' },
  },
  menorahBranches: {
    straight: { en: 'Six straight diagonal branches', he: 'שישה קנים ישרים באלכסון' },
    curved: { en: 'six arched branches', he: 'שישה קנים מעוגלים בקשת', to: { en: 'same height of 18 tefachim', he: 'גובה שווה של 18 טפחים' } },
  },
  keveshDirection: {
    south: { en: 'South Kevesh, 16 amos wide', he: 'כבש בדרום ברוחב 16 אמה', to: { en: 'same 32-amah length', he: 'אורך שווה של 32 אמה' } },
    east: {
      en: 'East Kevesh, 11.6 amos wide in the model', he: 'כבש במזרח ברוחב 11.6 אמה בדגם',
      to: { en: 'same 32-amah length', he: 'אורך שווה של 32 אמה' },
    },
  },
  incenseAltar: {
    shmos_1x1x2: { en: '1 × 1 × 2 amos', he: `${ltr('1 × 1 × 2')} אמות`, to: { en: '1 amah less on each axis', he: 'אמה אחת פחות בכל מידה' } },
    yechezkel_2x2x3: { en: '2 × 2 × 3 amos', he: `${ltr('2 × 2 × 3')} אמות`, to: { en: '1 amah more on each axis', he: 'אמה אחת יותר בכל מידה' } },
  },
  outerCourt: {
    yechezkel_open: { en: 'Open court without a Soreg', he: 'חצר פתוחה בלא סורג' },
    soreg_chel: { en: 'Soreg 10 tefachim high and Chel 10 amos wide', he: 'סורג בגובה 10 טפחים וחיל ברוחב 10 אמות' },
  },
  meilBells: {
    rambam_72: { en: '72 bells, 36 on each side', he: '72 פעמונים, 36 מכל צד', to: { en: '36 more', he: '36 יותר' } },
    rashi_36: { en: '36 bells, 18 on each side', he: '36 פעמונים, 18 מכל צד', to: { en: '36 fewer', he: '36 פחות' } },
  },
  harHaBayisScale: {
    amos_500: { en: '500 × 500 amos', he: `${ltr('500 × 500')} אמה`, to: { en: 'one sixth of the length per side', he: 'שישית האורך בכל צלע' } },
    kanim_500: { en: '3,000 × 3,000 amos', he: `${ltr('3,000 × 3,000')} אמה`, to: { en: '6 times the length per side', he: 'פי 6 באורך כל צלע' } },
  },
  altarYesod: {
    partial: {
      en: 'Yesod on the north and west, with 1 amah at the corners', he: 'יסוד בצפון ובמערב, ואמה אחת בקרנות',
      to: { en: 'no ledge along the rest of the south and east', he: 'בלא יסוד בשאר הדרום והמזרח' },
    },
    all_round: {
      en: 'Yesod of 1 amah on all four sides', he: 'יסוד של אמה אחת מכל ארבעת הצדדים',
      to: { en: 'adds the south and east ledges', he: 'נוספים היסוד הדרומי והמזרחי' },
    },
  },
  ritzpah: {
    on_ground: { en: 'Pavement on the ground', he: 'ריצוף על הקרקע' },
    on_columns: { en: 'Gallery on columns, with its deck 14 amos up in the model', he: 'גזוזטרה על עמודים, ורצפתה בגובה 14 אמה בדגם' },
  },
  cheruvimFacing: {
    facing_each_other: { en: 'Faces toward each other (north–south)', he: 'פניהם איש אל אחיו (צפון ודרום)' },
    facing_house: { en: 'Faces toward the House (east)', he: 'פניהם לבית (למזרח)' },
    matzdadi: { en: 'Angled three-quarter glance like a disciple taking leave of his master (Onkelos)', he: 'פניהם מצדדין באלכסון כתלמיד הנפטר מרבו (אונקלוס)' },
  },
  paroches: {
    drawn: { en: 'Curtains drawn apart at a doorway 6 amos wide', he: 'פרוכות פתוחות לצדדים בפתח של 6 אמות' },
    offset: { en: 'Two curtains, the outer open in the south and the inner in the north', he: 'שתי פרוכות, החיצונה פתוחה מן הדרום והפנימית מן הצפון' },
  },
  devirCeiling: {
    amos_20: { en: 'Devir ceiling at 20 amos', he: 'תקרת הדביר בגובה 20 אמה', to: { en: '−20 amos', he: '20 אמה פחות' } },
    amos_40: { en: 'Devir ceiling at 40 amos', he: 'תקרת הדביר בגובה 40 אמה', to: { en: '+20 amos', he: '20 אמה יותר' } },
  },
  westernBuilding: {
    binyan: { en: 'Western Binyan of 70 × 90 amos', he: `בניין מערבי של ${ltr('70 × 90')} אמה` },
    open_yard: { en: 'Open yard behind the House', he: 'חצר פתוחה מאחורי הבית' },
  },
  ezrasNashim: {
    omitted: { en: 'No separate Ezras Nashim', he: 'בלא עזרת נשים נפרדת' },
    included: {
      en: 'Ezras Nashim of 86 × 135 amos, with 4 corner chambers and 15 steps',
      he: `עזרת נשים של ${ltr('86 × 135')} אמה, ובה 4 לשכות ו־15 מעלות`,
    },
  },
  amahStandard: {
    rav_chaim_naeh: { en: '48.0 cm', he: '48.0 ס״מ', to: { en: '−16.7% scale', he: 'קנה מידה קטן ב־16.7 אחוז' } },
    rav_moshe_54: { en: '54.0 cm (9/8 of 48 cm)', he: `54.0 ס״מ (יחס ${ltr('9/8')} מ־48 ס״מ)`, to: { en: '+12.5% over 48 cm', he: 'קנה מידה גדול ב־12.5 אחוז מ־48 ס״מ' } },
    chazon_ish: { en: '57.6 cm', he: '57.6 ס״מ', to: { en: '+20% scale', he: 'קנה מידה גדול ב־20 אחוז' } },
  },
  vesselOrientation: {
    rambam_mixed: { en: 'Menorah north–south, Shulchan east–west', he: 'מנורה בין צפון לדרום, שולחן בין מזרח למערב' },
    east_west: { en: 'Menorah and Shulchan both east–west', he: 'המנורה והשולחן בין מזרח למערב' },
    north_south: { en: 'Menorah and Shulchan both north–south', he: 'המנורה והשולחן בין צפון לדרום' },
  },
  seferTorahPosition: {
    inside_rmeir: { en: 'Sefer Torah inside the Aron (amah of 6 tefachim)', he: 'ספר התורה בתוך הארון (אמה בת 6 טפחים)' },
    outside_ryehudah: { en: 'Sefer Torah on an outer ledge (amah of 5 tefachim)', he: 'ספר התורה על דף מבחוץ (אמה בת 5 טפחים)' },
  },
  thirdTempleCheruvim: {
    included: { en: 'Two standing Keruvim, 10 amos high', he: 'שני כרובים עומדים בגובה 10 אמות' },
    omitted: { en: 'No standing Keruvim, only those on the walls and the Kapores', he: 'בלא כרובים עומדים, רק שבכתלים ושעל הכפורת' },
  },
  heichalDoors: {
    tanna_kamma: { en: '4 leaves of 5 amos', he: '4 דלתות בנות 5 אמות' },
    rabbi_yehudah: { en: '8 folding half-leaves of 2½ amos', he: '8 חצאי דלתות מתקפלים בני 2½ אמות' },
  },
  lionFootprint: {
    stepped: { en: 'Stepped plan, 100 amos at the Ulam and 70 behind it', he: 'תבנית מדורגת, 100 אמה באולם ו־70 מאחוריו' },
    rambam_taper: { en: 'Gradual taper from 100 amos to a reconstructed 94', he: 'היצרות הדרגתית מ־100 אמה ל־94 אמה משוחזרות' },
  },
  sheniChambersOrder: {
    middos: { en: 'Lishkas HaGazis in the south', he: 'לשכת הגזית בדרום' },
    rambam: { en: 'Lishkas HaGazis in the north', he: 'לשכת הגזית בצפון', to: { en: 'all 6 chambers change sides', he: 'כל 6 הלשכות מחליפות צד' } },
  },
  ulamRovadin: {
    stair_landings: { en: '3 flights with landings of 3, 3 and 4 amos (19-amah run)', he: '3 שורות עם רובדים של 3, 3 ו־4 אמות (אורך 19 אמה)' },
    rambam_wall_bands: { en: '12 equal 1-amah steps (12 amos) with bands on the Ulam walls', he: '12 מעלות שוות בנות אמה (12 אמה) ורובדים בכותלי האולם' },
    tyt_four_flights: { en: '4 flights with landings of 3, 3, 3 and 4 amos (21-amah run)', he: '4 שורות עם רובדים של 3, 3, 3 ו־4 אמות (אורך 21 אמה)' },
    r_yehudah_five: { en: 'R’ Yehudah: 4 flights with 5-amah top landing (full 22-amah run)', he: 'רבי יהודה: 4 שורות ורובד עליון של 5 אמות (מלוא 22 אמה)' },
  },
  gateEilim: {
    gatehouse: { en: 'Pillars within the 25-amah gatehouse', he: 'אילים בתוך בית השער שגובהו 25 אמה' },
    sixty_amos: { en: 'Pillars 60 amos high', he: 'אילים בגובה 60 אמה', to: { en: '35 amos above the gatehouse height', he: '35 אמה יותר מגובה בית השער' } },
  },
  lishkosHakodesh: {
    two_rows: { en: 'Rows of 100 and 50 amos beside a 10-amah walk', he: 'שורות של 100 ו־50 אמה ומהלך של 10 אמות' },
    ramchal_pillars: { en: 'One block of 100 × 50 amos on pillars', he: `בניין אחד של ${ltr('100 × 50')} אמה על עמודים` },
    malbim_stepped_setbacks: { en: 'Pillarless three-storey stepped setbacks cantilevered atop lower roofs (Malbim & Gra)', he: 'שלוש קומות נסוגות בלא עמודים הנשענות על גגות התחתונות (מלבי״ם והגר״א)' },
  },
  evenHashtiyah: {
    center: { en: 'Stone and Aron at the center of the Devir', he: 'האבן והארון במרכז הדביר', to: { en: '5 amos east in the model', he: '5 אמות מזרחה בדגם' } },
    rambam_west: { en: 'Stone and Aron in the west of the Devir', he: 'האבן והארון במערב הדביר', to: { en: '5 amos west in the model', he: '5 אמות מערבה בדגם' } },
  },
  taimPlan: {
    row_cells: { en: '38 cells in rows along the House', he: '38 תאים בשורות לאורך הבית' },
    rambam_nested: { en: '38 cells in parallel spaces of 6, 6, 5, 3 and 5 amos', he: '38 תאים בחללים מקבילים של 6, 6, 5, 3 ו־5 אמות' },
  },
  sheniAliyahProfile: {
    unified_70: { en: 'Outer walls and roof deck reach 96 amos above the Azarah together (90 above the floor of the House); the Ma’akeh of 3 and the Koleh Orev of 1 make 100 (Middos 4:6–7). The full height of the outer walls is inferred from the Rambam’s inner circuit', he: 'הכתלים החיצונים והגג עולים יחד עד 96 אמה מן העזרה (90 מרצפת הבית); עם מעקה בן 3 אמות וכלה עורב בן אמה הם 100 (מדות ד, ו–ז). גובהם המלא של הכתלים החיצונים הוא מסקנה מן ההיקף הפנימי שברמב״ם' },
    stepped_taim_roof: { en: 'Roofs of the Ta’im 51 amos above the Azarah (45 above the floor of the House); only an Aliyah 32 amos wide goes higher, to the same deck at 96 and top at 100. The lower roofs, their 3-amah Ma’akeh and this width are a reconstruction on R’ Shemayah', he: 'גגות התאים בגובה 51 אמה מן העזרה (45 מרצפת הבית), ולמעלה מהם עולה רק עלייה ברוחב 32 אמה, עד אותו גג בגובה 96 ואותו ראש בגובה 100. הגגות התחתונים, המעקה בן 3 אמות שסביבם והרוחב הזה הם שחזור על פי רבי שמעיה' },
  },
  kohenHedyotAvnet: {
    rambam_shaatnez: { en: 'Avnet of dyed wool and linen', he: 'אבנט של צמר צבוע ופשתן' },
    rashi_linen: { en: 'Avnet of white linen only', he: 'אבנט של פשתן לבן בלבד' },
  },
  meilCut: {
    rambam_split: { en: '2 panels joined at the neck', he: '2 כנפיים המחוברות כנגד הגרון' },
    raavad_unsplit: { en: 'one unsplit robe', he: 'מעיל אחד שלם שאינו חלוק' },
  },
  tzitzLines: {
    one_line: { en: 'Inscription on 1 line', he: 'כתב בשיטה אחת' },
    two_lines: { en: 'Inscription on 2 lines', he: 'כתב בשתי שיטין' },
  },
  // Hearth is compared with hearth and horns with horns, never the one with the other (see `showAltarHeight54`).
  outerAltarHeight: {
    rambam_58: {
      en: '53 tefachim to the hearth and 58 with the horns', he: '53 טפחים עד המערכה ו־58 עם הקרנות',
      to: { en: '−1 tefach at the hearth, −2 tefachim at the horns', he: 'טפח אחד פחות במערכה ו־2 טפחים פחות בקרנות' },
    },
    rashi_54: {
      en: '54 tefachim to the hearth and 60 with the horns', he: '54 טפחים עד המערכה ו־60 עם הקרנות',
      to: { en: '+1 tefach at the hearth, +2 tefachim at the horns', he: 'טפח אחד יותר במערכה ו־2 טפחים יותר בקרנות' },
    },
  },
  bazichimPlacement: {
    rambam_beside: { en: '2 bowls on the table, in the 2-tefach gap between the stacks', he: '2 בזיכים על השולחן, ברווח של 2 טפחים שבין המערכות' },
    rashi_atop: { en: '2 bowls on the sixth loaf of each stack', he: '2 בזיכים על גבי החלה השישית של כל מערכה' },
  },
  heichalVesselDepth: {
    rambam_third: { en: '13⅓ amos from the Paroches', he: '13⅓ אמות מן הפרוכת', to: { en: '6⅔ amos west', he: '6⅔ אמות מערבה' } },
    raavad_half: { en: '20 amos from the Paroches', he: '20 אמה מן הפרוכת', to: { en: '6⅔ amos east', he: '6⅔ אמות מזרחה' } },
  },
  argamanHue: {
    rambam_crimson: { en: 'Argaman of deep red', he: 'ארגמן אדום עמוק' },
    raavad_purple: { en: 'Argaman woven of several colours, shown as purple', he: 'ארגמן ארוג מכמה צבעים, המוצג כסגול' },
  },
  choshenTribeOrder: {
    rambam_birth_order: { en: 'Tribes in birth order on the Choshen', he: 'שמות השבטים על החושן כסדר לידתם' },
    midrash_leah_first: { en: 'Leah’s six sons first on the Choshen', he: 'ששת בני לאה תחילה על החושן' },
  },
  choshenUrimMode: {
    rambam_yah_bulging: { en: '“Shivtei Yah” and raised letters', he: '״שבטי יה״ ואותיות בולטות' },
    rashi_yeshurun_glow: { en: '“Shivtei Yeshurun” and shining letters', he: '״שבטי ישורון״ ואותיות מאירות' },
  },
  menorahEmergency: {
    gold_mikshah: { en: 'Beaten gold with 22 goblets, 11 knops and 9 flowers', he: 'זהב מקשה עם 22 גביעים, 11 כפתורים ו־9 פרחים' },
    non_gold_hollow: { en: 'Another metal, hollow, without these ornaments', he: 'מתכת אחרת, חלולה ובלא עיטורים אלו' },
    wood_r_yose: { en: 'Emergency wooden Menorah when metal is unavailable (R’ Yose b’R’ Yehudah)', he: 'מנורת עץ בשעת הדחק כשאין מתכת בנמצא (רבי יוסי ברבי יהודה)' },
  },
  mishkanKerashim: {
    rashi_uniform: { en: 'Planks 1 amah thick from base to top', he: 'קרשים בעובי אמה אחת מלמטה ועד למעלה' },
    r_yehudah_tapered: { en: 'Planks 1 amah thick at the base and 1 etzba at the top', he: 'קרשים בעובי אמה אחת למטה ואצבע אחת למעלה' },
  },
  mishkanRoof: {
    rashi_flat: { en: 'Goat-hair curtains lying directly on the linen', he: 'יריעות העזים מונחות ישירות על יריעות השש' },
    netziv_raised_ohel: {
      en: 'Goat-hair curtains 1 tefach above the linen, on poles', he: 'יריעות העזים טפח מעל יריעות השש, על גבי כלונסאות',
      to: { en: 'the upper coverings 1 tefach higher', he: 'הכיסויים העליונים גבוהים בטפח אחד' },
    },
  },
  mishkanCourtyardMasach: {
    baraisa_offset: {
      en: '20-amah Masach set 10 amos east of the courtyard line',
      he: 'מסך בן 20 אמה העומד 10 אמות מזרחה מקו החצר',
      to: { en: '10 amos farther east', he: '10 אמות מזרחה יותר' },
    },
    inline_rolled: {
      en: '20-amah Masach in line with the hangings, rolled above the opening',
      he: 'מסך בן 20 אמה בקו הקלעים, מגולגל מעל הפתח',
      to: { en: '10 amos farther west, rolled overhead', he: '10 אמות מערבה יותר, מגולגל למעלה' },
    },
  },
  mishkanDegalim: {
    bamidbar_rabbah_emblems: {
      en: '12 tribal banners + Levi with Choshen stone colors and Bamidbar Rabbah emblems',
      he: 'שנים עשר דגלי השבטים ודגל לוי בצבעי אבני החושן וסמלי במדבר רבה',
    },
    rashi_colors: {
      en: '12 tribal banners + Levi as solid dyed Choshen-stone cloths without emblems',
      he: 'שנים עשר דגלי השבטים ודגל לוי כמפות צבועות בלבד ללא ציורים',
    },
  },
  aronPoles: {
    rashi_long: { en: 'Poles at the 1½-amah ends, 2½ amos apart', he: 'בדים בצדי האמה וחצי, וביניהם אמתיים וחצי' },
    ramban_short: { en: 'Poles along the 2½-amah sides, 1½ amos apart', he: 'בדים לאורך אמתיים וחצי, וביניהם אמה וחצי' },
  },
  menorahBase: {
    rambam_tripod: { en: 'Three-legged base', he: 'בסיס של שלוש רגליים' },
    rashi_box: { en: 'Box-shaped base with three legs', he: 'בסיס כמין תיבה ושלוש רגליים' },
  },
  shulchanMisgeres: {
    rambam_below: { en: 'Frame of 1 tefach below the tabletop', he: 'מסגרת של טפח מתחת לדף השולחן' },
    rashi_above: { en: 'Frame of 1 tefach above the tabletop', he: 'מסגרת של טפח מעל דף השולחן' },
  },
  rishonUlamHeight: {
    melachim_30: { en: 'Ulam of 30 amos', he: 'אולם בגובה 30 אמה', to: { en: '−90 amos', he: '90 אמה פחות' } },
    divrei_hayamim_120: { en: 'Ulam of 120 amos', he: 'אולם בגובה 120 אמה', to: { en: '+90 amos', he: '90 אמה יותר' } },
  },
  sheniAzarahGates: {
    middos_7: { en: '7 gates', he: '7 שערים', to: { en: '6 fewer', he: '6 פחות' } },
    abba_yosi_13: { en: '13 gates', he: '13 שערים', to: { en: '6 more', he: '6 יותר' } },
  },
  masterLayout: {
    yechezkel_500: {
      en: '500 × 500 amos Yechezkel square',
      he: `ריבוע יחזקאל של ${ltr('500 × 500')} אמה`,
    },
    ramchal_334x329: {
      en: '334 × 329 amos Ramchal Mishkanei Elyon envelope (317 × 312 court, 11-amah rear margin, 50-amah gates)',
      he: `מעטפת משכני עליון לרמח״ל של ${ltr('334 × 329')} אמה (חצר ${ltr('317 × 312')}, מרווח אחורי של 11 אמה, שערי 50 אמה)`,
    },
  },
  yomKippurMusafOrder: {
    r_akiva_morning: { en: 'Musaf bull & 7 lambs offered with morning Tamid (R’ Akiva, Rashi & Rambam)', he: 'פר המוסף ושבעת הכבשים עם תמיד של שחר (רבי עקיבא, רש״י ורמב״ם)' },
    r_eliezer_afternoon: { en: 'Musaf bull & 7 lambs offered after Torah reading (R’ Eliezer)', he: 'פר המוסף ושבעת הכבשים אחר קריאת התורה (רבי אליעזר)' },
  },
  mikdashShofar: {
    mishnah_ibex: { en: 'Straight ibex horn with gold rim away from lips', he: 'קרן יעל פשוטה בציפוי זהב שלא במקום הפה' },
    rambam_ram: { en: 'Bent ram’s horn between silver trumpets', he: 'קרן איל כפופה בין חצוצרות הכסף' },
  },
  sukkosAravahCircuit: {
    rambam_lulav: { en: 'Altar circuits carried with Lulav & Esrog (R’ Elazar & Rambam)', he: 'הקפות המזבח בלולב ואתרוג (רבי אלעזר ורמב״ם)' },
    rashi_aravah: { en: 'Altar circuits carried with tall Aravah willows (R’ Chanina & Rav Nachman)', he: 'הקפות המזבח במורביות ערבה גבוהות (רבי חנינא ורב נחמן)' },
  },
  duchanSteps: {
    r_eliezer: { en: '1-amah step + 3 half-amah Duchan steps (2½ amos rise)', he: 'מעלה אמה ושלוש מעלות בנות חצי אמה (עלייה של 2.5 אמות)' },
    tanna_kamma: { en: 'Cedar Rashei Pisfasin divider & raised platform with inner steps', he: 'ראשי פספסין של ארז ודוכן מוגבה שמעלותיו מבפנים' },
  },
  mishkanAltarHeight: {
    r_yehudah_3: { en: '3 amos high per R’ Yehudah (Karkov ledge at 1½ amos)', he: 'גובה שלוש אמות כרבי יהודה (כרכוב בחצי גובהו)' },
    r_yose_10: { en: '10 amos high per R’ Yose & Rashi (Karkov ledge at 6 amos)', he: 'גובה עשר אמות כרבי יוסי ורש״י (כרכוב בגובה שש אמות)' },
  },
  kiyorSpigots: {
    ben_katin_12: { en: '12 bronze spigots & Ben Katin’s Muchni', he: 'שנים עשר דדי נחושת ומוכני של בן קטין' },
    original_2: { en: '2 original bronze spigots without Muchni', he: 'שני דדי נחושת מקוריים ללא מוכני' },
  },
  menorahHeight: {
    shmuel_18: { en: '18 tefachim (3 full amos) per Shmuel & Rambam', he: 'גובה שמונה עשר טפחים (שלוש אמות שלמות) כשמואל ורמב״ם' },
    toras_haolah_17: { en: '17 tefachim + fraction per Toras HaOlah', he: 'גובה שבעה עשר טפחים ומשהו כתורת העולה' },
  },
  ezrasNashimGallery: {
    three_sides: { en: 'G’zuztra balcony on 3 walls (N, E, S — Tosefta Sukkah 4:1)', he: 'גזוזטרה בשלוש רוחות (צפון, מזרח ודרום — תוספתא סוכה ד, א)' },
    four_sides: { en: 'G’zuztra balcony enclosing all 4 walls', he: 'גזוזטרה מקיפה את ארבע רוחות עזרת הנשים' },
  },
  kolehOrev: {
    rambam_blade: { en: 'Rambam · Continuous iron blade', he: 'רמב״ם · טס ברזל חד ורצוף' },
    rashi_plates: { en: 'Rashi · Iron plates with sharp nails', he: 'רש״י · טסי ברזל ובהם מסמרים חדים' },
  },
  herodianMarblePalette: {
    rashi: { en: 'Rashi · Green, white and blue', he: 'רש״י · ירוק, לבן וכחול' },
    rabbeinu_gershom: { en: 'Rabbeinu Gershom · White, mottled and black', he: 'רבנו גרשום · לבן, מנומר ושחור' },
  },
  beisHaMokedRoof: {
    kipah_dome: { en: 'Monumental vaulted stone Kipah dome (Middos 1:8)', he: 'כיפת אבן גדולה ומקומרת (מדות א, ח)' },
    flat_terrace: { en: 'Flat ashlar terrace over interior vault with 10-tefach parapet', he: 'גג אבן שטוח מעל קמרון פנימי ומעקה בן עשרה טפחים' },
  },
  shulchanTubes: {
    chachamim_senifim: { en: '4 forked gold Senifim uprights + 28 split half-reeds', he: 'ארבעה סניפי זהב מפוצלים ועשרים ושמונה חצאי קנים' },
    r_yehudah_no_senifim: { en: 'No Senifim, the bread held by the Misgeres (R’ Yose)', he: 'בלא סניפים, והמסגרת מעמידה את הלחם (רבי יוסי)' },
  },
  harHaBayisAlignment: {
    koren_rock: { en: 'Even HaShtiyah beneath the dome (Radbaz & R’ Zalman Koren)', he: 'אבן השתייה תחת הכיפה (רדב״ז והרב זלמן קורן)' },
    radbaz_tiferes: { en: 'Precinct 14 amos further north, for the order of Middos 2:1', he: 'המתחם 14 אמה צפונה יותר, לפי הסדר שבמדות ב, א' },
    goren_south: { en: 'Altar on the rock, Kodesh HaKodashim to its west (R’ Shlomo Goren)', he: 'המזבח על הסלע וקודש הקודשים במערבו (הרב שלמה גורן)' },
  },
  techeilesHue: {
    murex_sky: { en: 'Sunlit sky / royal blue (Murex trunculus — Rav Herzog)', he: 'תכלת שמים מלכותית (ארגמון קהה קוצים — הרב הרצוג)' },
    radzyn_indigo: { en: 'Deep sea-indigo (Sefunei Temunei Chol — Radzyner Rebbe)', he: 'כחול ים עמוק (ספוני טמוני חול — האדמו״ר מראדזין)' },
  },
  mishkanYeriosSide: {
    rashi_outside: { en: 'Woven curtains end 2 amos above the ground, goat hair 1 amah (Rashi & R’ Nechemyah)', he: 'יריעות השש מסתיימות 2 אמות מעל הקרקע ויריעות העזים אמה אחת (רש״י ורבי נחמיה)' },
    r_yehudah_to_sockets: { en: 'Woven curtains end 1 amah above the ground, goat hair covers the sockets (R’ Yehudah)', he: 'יריעות השש מסתיימות אמה אחת מעל הקרקע ויריעות העזים מכסות את האדנים (רבי יהודה)' },
  },
  rishonTenVessels: {
    all_ten_active: { en: 'Bread on all 10 tables and all 10 Menoros lit (R’ Elazar ben Shammua)', he: 'לחם על כל 10 השולחנות וכל 10 המנורות דולקות (רבי אלעזר בן שמוע)' },
    moshe_only: { en: 'Only the table and Menorah of Moshe in use (Tanna Kamma & R’ Yose b’R’ Yehudah)', he: 'רק השולחן והמנורה של משה בשימוש (תנא קמא ורבי יוסי ברבי יהודה)' },
  },
  nerMaaraviWicks: {
    middle_inward: { en: 'Middle lamp faces west, outer 6 angled inward (R’ Elazar b’R’ Shimon & Rambam)', he: 'הנר האמצעי פונה למערב וששת הנרות כלפיו (רבי אלעזר ברבי שמעון ורמב״ם)' },
    westernmost: { en: 'Westernmost lamp perpetual (Rebbi)', he: 'הנר המערבי ביותר תדיר (רבי)' },
    second_east: { en: 'Second lamp from east perpetual (Sifra Emor & Rashi on Megillah 21b)', he: 'הנר השני מן המזרח תדיר (ספרא אמור ורש״י על מגילה כא ע״ב)' },
  },
  menorahGoblets: {
    upright: { en: '22 upright Alexandrian goblets (Rashi & Rambam text)', he: 'עשרים ושנים גביעים זקופים ככוסות אלכסנדריים (רש״י ולשון הרמב״ם)' },
    inverted_rambam: { en: '22 inverted conical goblets (Rambam autograph drawing)', he: 'עשרים ושנים גביעים הפוכים מחודדים (ציור הרמב״ם בפירוש המשנה)' },
  },
  meilBellsPlacement: {
    between_pomegranates: { en: 'Gold bells alternating between solid pomegranates (Rashi, Rashbam & Rambam)', he: 'פעמוני הזהב תלויים בין הרימונים לסירוגין (רש״י, רשב״ם ורמב״ם)' },
    inside_pomegranates: { en: 'Gold bells enclosed inside hollow pomegranates (Ramban)', he: 'פעמוני הזהב טמונים בתוך הרימונים החלולים (רמב״ן)' },
  },
  soregMaterial: {
    limestone_lattice: { en: 'Carved pierced limestone Soreg balustrade', he: 'סורג אבן גיר מגולפת ומסורגת' },
    wooden_slats: { en: 'Diagonal woven wooden slats — dappei etz (Bartenura, Tiferes Yisrael & Aruch HaShulchan HaAsid)', he: 'דפי עץ שזורים באלכסון (ברטנורא, תפארת ישראל וערוך השולחן העתיד)' },
  },
  altarMaarachos: {
    r_yose_three: { en: '3 daily altar fires / 4 on Yom Kippur (R’ Yose & Rambam)', he: 'שלוש מערכות אש בכל יום וארבע ביום הכיפורים (רבי יוסי ורמב״ם)' },
    r_meir_four: { en: '4 daily altar fires / 5 on Yom Kippur (R’ Meir)', he: 'ארבע מערכות אש בכל יום וחמש ביום הכיפורים (רבי מאיר)' },
    r_yehudah_two: { en: '2 daily altar fires / 3 on Yom Kippur (R’ Yehudah)', he: 'שתי מערכות אש בכל יום ושלוש ביום הכיפורים (רבי יהודה)' },
  },
  aronFateCutaway: {
    hidden_under_devir: { en: 'Aron, Jar of Manna & Mateh Aharon hidden beneath the Devir (R’ Yehudah ben Lakish & Rambam)', he: 'הארון, צנצנת המן ומטה אהרון גנוזים מתחת לדביר (רבי יהודה בן לקיש ורמב״ם)' },
    exiled_bavel: { en: 'Aron exiled to Bavel; subterranean vault empty (R’ Eliezer & R’ Shimon ben Yochai)', he: 'הארון גלה לבבל והחדר התת־קרקעי ריק (רבי אליעזר ורבי שמעון בן יוחאי)' },
  },
  sheniParochesCount: {
    double_traksin: { en: 'Two offset curtains with 1-amah Amah Traksin (Tanna Kamma & Rambam)', he: 'שתי פרוכות פרופות וביניהן אמה טרקסין (תנא קמא ורמב״ם)' },
    r_yose_single: { en: 'One single Paroches, fastened on the north (R’ Yose)', he: 'פרוכת אחת בלבד, פרופה מן הצפון (רבי יוסי)' },
  },
  mishkanRamTachash: {
    two_coverings: { en: 'Two separate stacked upper coverings: ram skins beneath Tachash skins (R’ Yehudah)', he: 'שני מכסאות עליונים נפרדים זה על גבי זה: עורות אילים מתחת לעורות תחשים (רבי יהודה)' },
    single_composite: { en: 'One single composite upper covering: half ram skins, half Tachash skins (R’ Nechemyah)', he: 'מכסה עליון אחד מחובר: חציו עורות אילים וחציו עורות תחשים (רבי נחמיה)' },
  },
  mishkanKlaimWeave: {
    woven_linen: { en: 'Closely woven white linen hangings (Abarbanel)', he: 'קלעי פשתן לבן ארוגים בצפיפות (אברבנאל)' },
    netted_mesh: { en: 'Semi-open netted sail-mesh — nekavim nekavim (Rashi)', he: 'מעשה רשת פתוח למחצה — נקבים נקבים כקלע ספינה (רש״י)' },
  },
  yamShelShlomoShape: {
    square_cylinder: { en: '3-amah square lower basin + 2-amah round upper basin (Rashi & Tosafos)', he: 'אגן תחתון מרובע של 3 אמות ועליון עגול של 2 אמות (רש״י ותוספות)' },
    full_cylinder: { en: 'Full 5-amah circular flared cylindrical bowl atop the 12 oxen (Radak & Ralbag)', he: 'אגן עגול מלא בגובה 5 אמות על גבי 12 הבקר (רד״ק ורלב״ג)' },
  },
  yachinBoazPlacement: {
    before_ulam: { en: '18-amah bronze pillars before the Ulam and next to it (Malbim)', he: 'עמודי נחושת בני 18 אמה לפני האולם וסמוך לו (מלבי״ם)' },
    inside_ulam: { en: 'Pillars inside the Ulam, 17½ amos of each shaft in view (Rashi, Radak & Metzudas David)', he: 'עמודים בתוך האולם, ומכל אחד נראות 17.5 אמות (רש״י, רד״ק ומצודת דוד)' },
  },
  shulchanDimensions: {
    r_meir_12x6: { en: '12 × 6 tefachim tabletop (6-tefach amah), 2-tefach central gap & 2-tefach loaf walls (R’ Meir)', he: `שולחן ${ltr('12 × 6')} טפחים (אמה בת 6 טפחים), רווח 2 טפחים ודפנות לחם של 2 טפחים (רבי מאיר)` },
    r_yehudah_10x5: { en: '10 × 5 tefachim tabletop (5-tefach amah), zero gap & 2½-tefach loaf walls (R’ Yehudah)', he: `שולחן ${ltr('10 × 5')} טפחים (אמה בת 5 טפחים), ללא רווח ודפנות לחם של 2.5 טפחים (רבי יהודה)` },
  },
  beisHaMitbachayimGrid: {
    six_by_four: { en: '6 rows × 4 slaughtering rings — 24 total (Tanna Kamma)', he: '6 סדרים של 4 טבעות שחיטה — 24 סך הכול (תנא קמא)' },
    four_by_six: { en: '4 rows × 6 slaughtering rings — 24 total (Yesh Omrim)', he: '4 סדרים של 6 טבעות שחיטה — 24 סך הכול (יש אומרים)' },
  },
  beisHaChalifosMode: {
    active_niches: { en: '24 wall niches for the priestly watches', he: '24 חלונות בכותל למשמרות הכהונה' },
    with_genizah: { en: 'The same niches with a separate Genizah for damaged knives (Meleches Shlomo)', he: 'אותם חלונות ובנפרד גניזה לסכינים שנפגמו (מלאכת שלמה)' },
  },
  roofMaakehHeight: {
    three_plus_one: { en: '3-amah parapet + 1-amah Kaleh Orev = 100 amos total (Tanna Kamma & Rambam)', he: 'מעקה 3 אמות + כלה עורב אמה = 100 אמות סך הכול (תנא קמא ורמב״ם)', to: { en: '−1 amah total', he: 'אמה אחת פחות בגובה הכולל' } },
    four_excluded: { en: '4-amah parapet + Kaleh Orev excluded above = 101 amos total (R’ Yehudah)', he: 'מעקה 4 אמות + כלה עורב מעליו שלא מן המידה = 101 אמות (רבי יהודה)', to: { en: '+1 amah total', he: 'אמה אחת יותר בגובה הכולל' } },
  },
  herodianMarbleCourses: {
    three_stones: { en: 'Three alternating stone courses: Shish, Kachal & Marmora (Ika d’amri)', he: 'שלושה סוגי אבנים לסירוגין: שיש, כוחל ומרמרא (איכא דאמרי)' },
    two_stones: { en: 'Two stone courses only: Shish & Marmora, omitting Kachal (Rabbah)', he: 'שני סוגי אבנים בלבד: שיש ומרמרא ללא כוחל (רבה)' },
  },
  nikanorStepsCurve: {
    convex_drum: { en: 'Fifteen rounded steps before the gate only (Mishnah Middos 2:5)', he: 'חמש עשרה מעלות מוקפות כנגד השער בלבד (משנה מדות ב, ה)' },
    tiferes_full_width: { en: 'Fifteen steps across the whole width: the half round in the middle and straight steps beside it, up to the corner chambers (Tiferes Yisrael)', he: 'חמש עשרה מעלות בכל הרוחב: חצי העיגול באמצע ומעלות ישרות משני צדדיו, עד לשכות הקרן (תפארת ישראל)' },
  },
  tzitzCords: {
    three_cords: { en: '3 Techeiles cords: 2 side ties + 1 central crown cord over the Mitznefes (Rashi, Sifsei Chachamim & Netziv)', he: '3 פתילי תכלת: 2 קשרי צד ופתיל אמצעי העובר על גבי המצנפת (רש״י, שפתי חכמים ונצי״ב)' },
    two_cords: { en: '2 side Techeiles ties only (Rambam & Aruch HaShulchan HaAsid)', he: '2 פתילי תכלת בצדדים בלבד (רמב״ם וערוך השולחן העתיד)' },
  },
  nisuchSefalimMaterial: {
    silver_bowls: { en: 'Gleaming silver libation bowls on SW altar corner (Tanna Kamma & Rambam)', he: 'שני ספלי כסף מבהיקים בקרן דרומית־מערבית של המזבח (תנא קמא ורמב״ם)' },
    plaster_bowls: { en: 'Whitewashed plaster/limestone bowls darkened by wine (R’ Yehudah)', he: 'שני ספלי סיד שהשחירו מפני היין (רבי יהודה)' },
  },
  ephodSilhouette: {
    rashi_apron: { en: 'Curved riding-apron wrapping hips from waist down with Cheshev belt & shoulder straps (Rashi)', he: 'סינר מעוגל מן המותניים ומטה מאחור עם חשב וכתפות (רש״י)' },
    rambam_back_vest: { en: 'Back panel from opposite the armpits down to the feet (Rambam)', he: 'בגד גב מכנגד אצילי הידיים ועד הרגליים (רמב״ם)' },
  },
  altarHornsHollow: {
    rambam_hollow: { en: 'Four hollow open-topped 1 × 1 amah corner horn boxes (Rambam)', he: `ארבע תיבות קרן חלולות בנות ${ltr('1 × 1')} אמה (רמב״ם)` },
    rashi_solid: { en: 'Four solid 1 × 1 amah stone cubes with narrow vertical bore (Rashi)', he: `ארבע קוביות אבן אטומות בנות ${ltr('1 × 1')} אמה עם נקב אנכי צר (רש״י)` },
  },
  chelGeometry: {
    terrace_promenade: { en: '10-amah-wide level stone promenade terrace inside Soreg (Bartenura & Rosh)', he: 'טיילת אבן מפולסת ברוחב 10 אמות לפנים מן הסורג (ברטנורא ורא״ש)' },
    rambam_rampart: { en: '10-amah-high vertical masonry rampart wall inside Soreg (Rambam)', he: 'חומת אבן זקופה בגובה 10 אמות לפנים מן הסורג (רמב״ם)' },
  },
  shkufimAtumimGlazing: {
    open_splayed: { en: 'Open windows, narrow inside and wide outside (the Sages, Rashi, Radak & Ralbag)', he: 'חלונות פתוחים, צרים מבפנים ורחבים מבחוץ (חז״ל, רש״י, רד״ק ורלב״ג)' },
    ralbag_sealed: { en: 'Windows closed with a clear pane (Metzudas David & Abarbanel)', he: 'חלונות סתומים במחיצה בהירה (מצודת דוד ואברבנאל)' },
  },
  mishkanTwoAronos: {
    single_aron: { en: 'Single golden Aron in Devir holding both whole & broken Luchos (Bavli)', he: 'ארון זהב אחד בדביר ובו הלוחות השלמים ושברי הלוחות (בבלי)' },
    two_aronos: { en: 'Two Aronos: golden Devir Aron + second camp/battle Aron for broken Luchos (Yerushalmi)', he: 'שני ארונות: ארון הזהב בדביר וארון מחנה ומלחמה שני לשברי הלוחות (ירושלמי)' },
  },
  mishkanMichbar: {
    rashi_exterior_net: { en: 'Exterior copper lattice mesh wrapping lower half of bronze altar (Rashi)', he: 'רשת נחושת חיצונית המקיפה את חציו התחתון של מזבח הנחושת (רש״י)' },
    chizkuni_interior_grate: { en: 'Interior copper retaining grate recessed inside hollow earth-filled shaft (Chizkuni)', he: 'סורג נחושת פנימי הקבוע בתוך חלל מזבח הנחושת הממולא עפר (חזקוני)' },
  },
  mishkanCornerKetzoos: {
    flush_joinery: { en: 'Flush outer beveled corner joinery at NW & SW corners (Malbim)', he: 'חיבור פינה מישורי ומלוטש בפינות צפון־מערב ודרום־מערב (מלבי״ם)' },
    protruding_elbow: { en: '½-amah protruding double-thicknessed corner elbows locked by gold rings (Netziv)', he: 'מרפקי פינה כפולים הבולטים חצי אמה החוצה ונעולים בטבעות זהב (נצי״ב)' },
  },
  kiyorMuchni: {
    rashi_winch_wheel: { en: 'Wheel lowering the Kiyor into the cistern every evening (Rashi & Ra’avad)', he: 'גלגל המשקע את הכיור בבור בכל ערב (רש״י וראב״ד)' },
    rambam_holding_tank: { en: 'Attached non-sacred (Chulin) holding reservoir continuously feeding Kiyor (Rambam)', he: 'מאגר חולין מחובר לצד הכיור המזין אותו בקביעות (רמב״ם)' },
  },
  shlishiAvEtz: {
    rashi_interior_beams: { en: 'Interior cedar tie-beams (Klonsa’os) spanning Ulam walls (Rashi)', he: 'כלונסות ארז פנימיים המגשרים בין כתלי האולם (רש״י)' },
    radak_exterior_cornice: { en: 'Exterior projecting carved cedar facade cornice over Ulam portal (Radak)', he: 'כרכוב ארז מגולף ובולט בחזית האולם מעל הפתח (רד״ק)' },
  },
  shlishiWallFinish: {
    gilded_cedar: { en: 'Gold walls, carved with Keruvim and palms from floor to ceiling (Radak)', he: 'כתלים מצופים זהב, כרובים ותמורות מן הארץ עד למעלה (רד״ק)' },
    malbim_measured_panels: { en: 'Gold walls, carved to above the doorway, with measured shapes higher up (Malbim)', he: 'כתלים מצופים זהב, כרובים ותמורות עד מעל הפתח ומידות למעלה מהם (מלבי״ם)' },
  },
  altarWhitewashCadence: {
    twice_yearly: { en: 'Whitewashed twice yearly before Pesach & Sukkos — warm ivory plaster (Tanna Kamma)', he: 'סיוד פעמיים בשנה לפני פסח וסוכות — גוון שנהב חם (תנא קמא)' },
    weekly_erev_shabbos: { en: 'Freshly whitewashed every Erev Shabbos — crisp bright gleaming lime (Rebbi)', he: 'סיוד רענן בכל ערב שבת — סיד לבן ומבהיק (רבי)' },
  },
  nikanorDoorsAlloy: {
    corinthian_gold_sheen: { en: 'Corinthian bronze that shines like gold (R’ Eliezer ben Yaakov)', he: 'נחושת קלוניתא המאירה כזהב (רבי אליעזר בן יעקב)' },
    burnished_copper: { en: 'Reddish bronze, left without gold because of the miracles (Tanna Kamma)', he: 'נחושת אדמדמת שלא צופתה זהב מפני הנסים (תנא קמא)' },
  },
  chelStepsWrap: {
    east_flight_only: { en: 'Single 12-step eastern stone flight from Chel to Ezras Nashim (Tosefos Yom Tov & Ezras Kohanim)', he: 'גרם מזרחי אחד של 12 מעלות מן החיל לעזרת הנשים (תוספות יום טוב ועזרת כהנים)' },
    three_side_wrap: { en: '12-step flights wrapping all 3 N/E/S sides of the Chel terrace (Tiferes Yisrael)', he: '12 מעלות המקיפות את שלוש רוחות החיל בצפון, במזרח ובדרום (תפארת ישראל)' },
  },
  shlishiUlamPortalWidth: {
    radak_14_amos: {
      en: 'Ulam doorway of 14 amos between two 3-amah side walls (Rashi, Radak & Malbim)', he: 'פתח אולם של 14 אמה בין שתי כתפות של 3 אמות (רש״י, רד״ק ומלבי״ם)',
      to: { en: '6 amos narrower', he: 'צר ב־6 אמות' },
    },
    rambam_20_amos: {
      en: 'Ulam doorway of 20 amos, the measure of the Second House (Middos & Rambam)', he: 'פתח אולם של 20 אמה כמידת בית שני (מדות ורמב״ם)',
      to: { en: '6 amos wider', he: 'רחב ב־6 אמות' },
    },
  },
  ulamAmaltraos: {
    flush_milas_oak: { en: '5 stepped flush milas oak lintel beams recessed in Ulam masonry (Tiferes Yisrael)', he: '5 קורות אלון מילא מדורגות ומשוקעות בקו כותל האולם (תפארת ישראל)' },
    projecting_cedar: { en: '5 projecting carved milah lintel beams stepping outward (Ezras Kohanim & Aruch HaShulchan HaAsid)', he: '5 קורות מילת מגולפות ובולטות קדימה מחזית האולם (עזרת כהנים וערוך השולחן העתיד)' },
  },
  rishonDevirDoorposts: {
    rashi_chamfered_five: { en: 'Five-sided doorposts at the Devir, four-sided at the Heichal (Rashi & Metzudas David)', he: 'מזוזות בנות חמש צלעות בדביר וארבע בהיכל (רש״י ומצודת דוד)' },
    ralbag_rectangular: { en: 'Plain rectangular doorposts; the verse counts doorways (Ralbag & Malbim)', he: 'מזוזות פשוטות ומרובעות; הכתוב מונה את הפתחים (רלב״ג ומלבי״ם)' },
  },
  aronZerCrown: {
    rashi_raised_crown: { en: 'Outer gold Aron wall rises above the 1-tefach Kapores as a raised crown rim (Rashi)', he: 'דופן ארון הזהב עולה מעל הכפורת בת הטפח כעטרת כתר מוגבהת (רש״י)' },
    flush_lip_band: { en: 'Flush exterior gold crown molding level with the box top beneath the Kapores', he: 'עיטור זר זהב חיצוני מישורי בגובה שפת הארון מתחת לכפורת' },
  },
  evenHaMaalosPlacement: {
    broad_three_step: { en: 'Broad freestanding 3-step marble Even HaMa’alos block before the Menorah (Tiferes Yisrael)', he: 'אבן מעלות רחבה ועצמאית משיש בעלת 3 מדרגות לפני המנורה (תפארת ישראל)' },
    compact_plinth: { en: 'Compact monolithic 3-step stone plinth hugging the Menorah tripod (Aruch HaShulchan HaAsid / Rambam)', he: 'אבן מעלות אגודה וצרה בעלת 3 מדרגות הצמודה לרגלי המנורה (ערוך השולחן העתיד ורמב״ם)' },
  },
  kiyorPedestalShape: {
    open_box_tosafos: { en: 'Open-topped hollow bronze box stand supporting the basin (Tosafos, Zevachim 22a; illustrative profile)', he: 'כן נחושת חלול כתיבה פתוחה מלמעלה הנושא את הכיור (תוספות זבחים כ״ב ע״א; להמחשה)' },
    overturned_pot_tosafos: { en: 'Overturned hollow bronze pot with opened base supporting the basin, no catch rim (Tosafos, Zevachim 22a; illustrative profile)', he: 'כן נחושת חלול כקדירה הפוכה ששוליה פתוחים, ללא שפת קליטה (תוספות זבחים כ״ב ע״א; להמחשה)' },
  },
  mishkanMasachPattern: {
    rokmah_geometric: { en: 'Geometric rokmah needlework across the 20-amah east Masach (Malbim)', he: 'רקמת רוקם גאומטרית לאורך 20 אמות מסך שער החצר (מלבי״ם)' },
    tricolor_bands: { en: 'Bold tri-color horizontal bands framed by white twisted shesh border (Netziv)', he: 'פסים אופקיים בתכלת, ארגמן ותולעת שני עם מסגרת שש לבנה (נצי״ב)' },
  },
  parochesThickness: {
    literal_tefach: { en: 'Literal 1-tefach (~8 cm) thick 72-strand woven tapestry wall (Mishnah Shekalim)', he: 'אריג כבד בעובי טפח שלם ממש (כ־8 ס״מ) על 72 נימין (משנה שקלים)' },
    leshon_havai_draped: { en: 'Leshon Havai (hyperbolic phrasing) thinner richly draped curtain (Bavli Chullin)', he: 'לשון הבאי — פרוכת דקה יותר הנופלת בקפלים עשירים (בבלי חולין)' },
  },
  yechezkel47Stream: {
    thread_to_river: { en: 'Thread-thin trickle under the threshold widening only outside the gates (Rashi & Metzudas David)', he: 'זרם דק כחוט מתחת למפתן המתרחב לנהר רק מחוץ לשערים (רש״י ומצודת דוד)' },
    devir_origin_wide: { en: 'Carved stone-kerbed spring channel widening rapidly from the Ulam miftan across the Azarah (Malbim)', he: 'תעלת מעיין מאבן מסותתת המתרחבת מפתח המפתן על פני העזרה (מלבי״ם)' },
  },
  machtahGoldHue: {
    zahav_yarok_daily: { en: 'Pan of pale gold for every day', he: 'מחתת זהב ירוק של כל יום' },
    zahav_parvayim_yk: { en: 'Light 3-kav pan of red gold with a long handle for Yom Kippur', he: 'מחתה קלה של זהב אדום בת 3 קבין ובעלת יד ארוכה ליום הכיפורים' },
  },
  sheniAzarahTimber: {
    rambam_zero_timber: { en: 'Strictly zero exposed timber inside the Azarah — dressed stone throughout (Rambam)', he: 'אפס עץ גלוי בכל כתלי העזרה — אבן גזית בלבד (רמב״ם)' },
    raavad_wood_panel: { en: 'Carved cedar paneling in the chamber of the Kohen Gadol & wooden Ezras Nashim balconies (Ra’avad)', he: 'חיפוי עץ ארז בלשכת כהן גדול וגזוזטראות עץ בעזרת הנשים (ראב״ד)' },
  },
  sacredLiquidMeasures: {
    seven_separate: { en: '7 distinct unmarked liquid vessels: Hin, ½, ⅓, ¼ Hin, Log, ½, ¼ Log (Tanna Kamma & Rambam)', he: '7 כלי מידת לח נפרדים: הין, חצי, שליש, רבע הין, לוג, חצי ורבע לוג (תנא קמא ורמב״ם)' },
    single_graduated_hin: { en: '1 single graduated Hin vessel with interior calibration marks for bull, ram & lamb (R’ Elazar bar Tzadok)', he: 'כלי הין אחד בעל שנתות פנימיות לנסכי פר, איל וכבש (רבי אלעזר בר צדוק)' },
  },
  lishkasHaEtzLayout: {
    inline_south_row: { en: 'Lishkas HaEtz in one row with HaGolah and HaGazis (order of the Mishnah)', he: 'לשכת העץ בשורה אחת עם הגולה והגזית (סדר המשנה)' },
    shared_roof_rear: { en: 'Lishkas HaEtz behind HaGolah and HaGazis under one level roof (Abba Shaul & Rambam)', he: 'לשכת העץ אחורי הגולה והגזית וגג שלושתן שווה (אבא שאול ורמב״ם)' },
  },
  beisHaMokedPishpesh: {
    standard_south_gate: { en: 'Standard full-height south Beis HaMoked doorway into the Azarah (Tanna Kamma)', he: 'שער דרומי רגיל במלוא גובהו מבית המוקד אל העזרה (תנא קמא)' },
    dawn_wicket_pishpesh: { en: 'South gate fitted with inset bronze dawn-inspection wicket — pishpesh (R’ Yehudah)', he: 'שער דרומי עם פשפש נחושת קטן לביקורת הבוקר בעזרה (רבי יהודה)' },
  },
  pinchasChavitinPlacement: {
    nashim_west_pavilions: { en: 'Projecting pavilions flanking Nikanor on the Azarah side at Ezras Yisrael level', he: 'לשכות בולטות משני צדי ניקנור בצד העזרה במפלס עזרת ישראל' },
    nikanor_gatehouse_bays: { en: 'Twin recessed vaulted bays hollowed within the Nikanor gatehouse walls (Aruch HaShulchan HaAsid / Rambam)', he: 'שני תאים מקומרים השקועים בתוך עובי בית שער ניקנור (ערוך השולחן העתיד ורמב״ם)' },
  },
  gazisPartitionSeating: {
    inlaid_marble_line: { en: 'Flush contrasting marble floor line separating northern Kodesh from southern Chol (Tiferes Yisrael)', he: 'פס שיש מנוגד בגובה הרצפה המפריד בין קודש בצפון לחול בדרום (תפארת ישראל)' },
    low_masonry_divider: { en: 'Low carved limestone partition curb & semicircular Sanhedrin stone bench ring (Aruch HaShulchan HaAsid)', he: 'מחיצת אבן גיר נמוכה וטבעת ספסלי אבן בחצי גורן לסנהדרין (ערוך השולחן העתיד)' },
  },
  rishonMechonotProportions: {
    rashi_stepped_collar: { en: 'Stepped 1½ + 1 + ½ amah wheeled carriage, paneled box & circular collar (Rashi)', he: 'מרכבה מדורגת בת אמה וחצי, אמה וחצי אמה עם לוחות וכן עגול (רש״י)' },
    ralbag_cubic_frame: { en: 'Full 4 × 4 × 3 amah open-frame cubic bronze carriage holding the laver inside its upper rim (Ralbag)', he: `מרכבת נחושת קובייתית פתוחה בת ${ltr('4 × 4 × 3')} אמות האוחזת את הכיור בשפתה (רלב״ג)` },
  },
  rishonYatziaStairs: {
    spiral_lulim: { en: 'Winding stairs in a hollow pillar (Rashi, Radak & Metzudas David)', he: 'מדרגות מתעגלות בעמוד חלול (רש״י, רד״ק ומצודת דוד)' },
    radak_arubah: { en: 'Hatches in the floors, climbed by ladder (Radak, second explanation)', he: 'ארובות בתקרות ועולים בהן בסולם (רד״ק בפירוש שני)' },
  },
  shlishiCourtElevations: {
    coplanar_rebbe_rambam: { en: 'Flights of 7, 8 and 12 steps without pillars before them', he: 'גרמי מעלות של 7, 8 ו־12 בלא אילים לפניהם' },
    malbim_step_eilim: { en: 'A pair of 1 × 1-amah pillars with palms before each flight (Malbim)', he: 'זוג אילים של אמה על אמה ותמורים עליהם לפני כל גרם מעלות (מלבי״ם)' },
  },
  kinnorStringsEra: {
    seven_strings_temple: { en: '7-string Kinnor of the First & Second Temples (Bavli Arachin 13b)', he: 'כינור של 7 נימין בימי הבית הראשון והשני (בבלי ערכין יג ע״ב)' },
    eight_strings_mashiach: { en: '8-string Kinnor of Yemos HaMashiach — Al HaSheminis (R’ Yehudah & Rav Pappa)', he: 'כינור של 8 נימין לימות המשיח — על השמינית (רבי יהודה ורב פפא)' },
    ten_strings_asor: { en: '10-string Asor/Nevel of Olam HaBa (R’ Yehudah)', he: 'נבל עשור של 10 נימין לעולם הבא (רבי יהודה)' },
  },
  magrefahForm: {
    hundred_sound_organ: { en: '10 holes × 10 tones, 100 sounds (Shmuel)', he: '10 נקבים ובכל אחד 10 מיני זמר, בסך הכול 100 (שמואל)' },
    thousand_sound_pipes: { en: '10 holes × 100 tones, 1,000 sounds (Baraisa)', he: '10 נקבים ובכל אחד 100 מיני זמר, בסך הכול 1,000 (ברייתא)' },
    bronze_percussion_shovel: { en: 'Heavy cast-bronze ash shovel flung as a resonant signal (Rashi)', he: 'יעה נחושת כבד המושלך להשמעת קול הזעקה (רש״י)' },
  },
  choshenPouchCutaway: {
    closed_breastplate: { en: 'Closed folded double-square (1 × 1 zeres) woven Choshen breastplate', he: `חושן כפול וסגור בן ${ltr('1 × 1')} זרת המכסה את הכיס` },
    urim_parchment_peek: { en: 'Educational cutaway parting folded Choshen pouch to reveal gold-edged Urim v’Tumim scroll (Rashi & Ramban)', he: 'חתך לימודי המפשיל את כפל החושן ומגלה את גוויל האורים ותומים (רש״י ורמב״ן)' },
  },
  yomKippurGoralosMaterial: {
    boxwood_early: { en: 'Carved pale boxwood (eshkero’a) lottery tablets inside the Kalpi (Mishnah Yoma 3:9)', he: 'שני גורלות מעץ אשכרוע בהיר ומגולף בתוך הקלפי (משנה יומא ג, ט)' },
    gold_yehoshua_ben_gamla: { en: 'Gleaming pure-gold lottery tablets crafted by Yehoshua ben Gamla', he: 'שני גורלות מזהב טהור ומבהיק שעשה יהושע בן גמלא' },
  },
  yomKippurHeichalRoute: {
    south_altar_menorah: { en: 'South Heichal aisle between Golden Altar and Menorah directly to south outer Paroches opening (R’ Yehudah)', he: 'נתיב דרומי בין מזבח הזהב למנורה ישירות לפתח הפרוכת החיצונה בדרום (רבי יהודה)' },
    center_altar_shulchan: { en: 'Center Heichal aisle between Golden Altar and Shulchan, then a turn north to the opening on the north side (R’ Meir)', he: 'נתיב אמצעי בין מזבח הזהב לשולחן ופנייה צפונה אל הפתח שבצד צפון (רבי מאיר)' },
    north_shulchan_wall: { en: 'North Heichal aisle between Shulchan and north wall, straight to the opening on the north side with no turn (R’ Yose)', he: 'נתיב צפוני בין השולחן לכותל הצפוני, ישר אל הפתח שבצד צפון בלי לפנות (רבי יוסי)' },
  },
  yomKippurGoldenAltarSprinkling: {
    tanna_kamma_circuits: { en: 'Kohen Gadol walks around all 4 sides of the Golden Altar sprinkling each horn in turn (Tanna Kamma & Rambam)', he: 'הכהן הגדול מקיף את ארבע צלעות מזבח הזהב ומחטא כל קרן בתורה (תנא קמא ורמב״ם)' },
    r_eliezer_stationary: { en: 'Kohen Gadol stands stationary in one spot applying blood to all 4 Golden Altar horns (R’ Eliezer)', he: 'הכהן הגדול עומד במקומו ומחטא את ארבע קרנות מזבח הזהב ממעמד אחד (רבי אליעזר)' },
  },
  yomKippurUlamCrimsonStrip: {
    r_ishmael_ulam_strip: { en: 'Crimson wool strip tied across Ulam entrance turning snow-white when the Azazel goat reaches the desert cliff (R’ Ishmael)', he: 'לשון של זהורית קשורה על פתח האולם ומלבינה בהגיע השעיר למדבר (רבי ישמעאל)' },
    relay_flags_no_strip: { en: 'No strip on the Ulam door — hilltop linen relay flags or timed 3-mil walk (Tanna Kamma & R’ Yehudah)', he: 'בלא לשון זהורית בפתח האולם — משואות והנפת סודרין בראשי ההרים או מדידת שלושה מילין (תנא קמא ורבי יהודה)' },
  },
  birchasKohanimHeight: {
    rambam_below_tzitz: { en: 'Kohen Gadol raises hands only up to the Tzitz, stopping below the Divine Name (Rambam & Aruch HaShulchan)', he: 'הכהן הגדול מגביה ידיו עד כנגד הציץ בלבד ולא למעלה משם הקודש (רמב״ם וערוך השולחן)' },
    r_yehudah_above_tzitz: { en: 'Kohen Gadol raises hands high overhead even above the Tzitz (R’ Yehudah)', he: 'הכהן הגדול מגביה ידיו גבוה מעל ראשו ואף למעלה מן הציץ (רבי יהודה)' },
  },
  terumasHaDeshenGarments: {
    four_bigdei_kehunah: { en: 'All 4 Bigdei Kehunah, lesser than those of other Avodah, worn for pre-dawn Terumas HaDeshen (R’ Yochanan & Rambam)', he: 'ארבעה בגדי כהונה, פחותים מבגדי שאר העבודות, בתרומת הדשן באשמורת הבוקר (רבי יוחנן ורמב״ם)' },
    two_worn_linen: { en: '2 worn linen garments — kesones and michnasayim only — for pre-dawn Terumas HaDeshen (Reish Lakish)', he: 'שני בגדי בד שחוקים בלבד — כתונת ומכנסיים — בתרומת הדשן (ריש לקיש)' },
  },
  bigdeiLavanGrade: {
    r_meir_pelusin_12: { en: 'Morning Pelusin linen (12 maneh) & afternoon Indian linen (800 zuz) — 20 maneh total (R’ Meir)', he: 'פילוסין של 12 מנה בשחרית והינדוין של 800 זוז בערב — 20 מנה סך הכול (רבי מאיר)' },
    chachamim_18_maneh: { en: 'Royal 18-maneh morning & 12-maneh afternoon Bigdei Lavan (Chachamim) — 30 maneh total (Chachamim & Rambam)', he: 'בגדי לבן של 18 מנה בשחרית ו־12 מנה בערב (חכמים) — 30 מנה סך הכול (חכמים ורמב״ם)' },
  },
  hakhelBimahLocation: {
    ezras_nashim: { en: 'Wooden platform of the king in Ezras Nashim (Rav Chisda & Rambam)', he: 'בימת העץ של המלך בעזרת הנשים (רב חסדא ורמב״ם)' },
    azarah_court: { en: 'Wooden platform of the king in the Azarah (wording of Mishnah Sotah 7:8)', he: 'בימת העץ של המלך בעזרה (לשון משנה סוטה ז, ח)' },
    har_habayis_plaza: { en: 'Wooden platform of the king on Har HaBayis (R’ Eliezer ben Yaakov)', he: 'בימת העץ של המלך בהר הבית (רבי אליעזר בן יעקב)' },
  },
  beisHaMokedLambsCorner: {
    middos_sw_corner: { en: 'Inspected Tamid lambs chamber (Lishkas HaTlaim) in the SW corner of Beis HaMoked (Mishnah Middos 1:6 & Rambam)', he: 'לשכת הטלאים המבוקרים לתמיד בפינה הדרומית־מערבית של בית המוקד (משנה מדות א, ו ורמב״ם)' },
    tamid_nw_corner: { en: 'Inspected Tamid lambs chamber (Lishkas HaTlaim) in the NW corner of Beis HaMoked (Mishnah Tamid 3:3)', he: 'לשכת הטלאים המבוקרים לתמיד בפינה הצפונית־מערבית של בית המוקד (משנה תמיד ג, ג)' },
  },
  heichalGreatGatePassage: {
    north_pishpesh_inside: { en: 'Enter through north pishpesh wicket into the Heichal interior to unbolt the Great Gate (Tanna Kamma & Rambam)', he: 'כניסה דרך הפשפש הצפוני אל תוך ההיכל לפתיחת השער הגדול מבפנים (תנא קמא ורמב״ם)' },
    r_yehudah_wall_thickness: { en: 'Walk inside a vaulted passage hollowed within the 6-amah wall thickness between the door sets (R’ Yehudah)', he: 'הליכה במעבר מקומר החלול בעובי כותל 6 האמות בין מערכות הדלתות (רבי יהודה)' },
  },
  thirteenVsFourteenProstrations: {
    thirteen_standard: { en: '13 standard prostrations opposite the 13 Soreg breaches (Tanna Kamma)', he: '13 השתחוויות רגילות כנגד 13 פרצות הסורג (תנא קמא)' },
    fourteen_dir_haetzim: { en: '14th prostration facing the raised marble flagstone in Dir HaEtzim marking the hidden Aron (Rabban Gamliel & R’ Chananya Sgan HaKohanim)', he: 'השתחוויה 14 כנגד טבלת השיש המוגבהת בדיר העצים לציון גניזת הארון (רבן גמליאל ורבי חנניה סגן הכהנים)' },
  },
  kodsheiKodashimAltarTop: {
    floor_north_only: { en: 'Kodshei Kodashim slaughtered strictly on the Azarah floor north of the Altar (Tanna Kamma & Rambam)', he: 'שחיטת קדשי קדשים על רצפת העזרה מצפון למזבח בלבד (תנא קמא ורמב״ם)' },
    whole_altar_top: { en: 'Entire Outer Altar top valid as Tzafon for Kodshei Kodashim slaughter (R’ Yose)', he: 'כל שטח ראש המזבח כשר כצפון לשחיטת קדשי קדשים (רבי יוסי)' },
    north_half_altar_top: { en: 'Northern half of the Outer Altar top valid as Tzafon for Kodshei Kodashim slaughter (R’ Yose b’R’ Yehudah)', he: 'המחצית הצפונית של ראש המזבח כשרה כצפון לשחיטת קדשי קדשים (רבי יוסי ברבי יהודה)' },
  },
  ezrasNashimInterior: {
    tiferes_single_portal: { en: 'Open single-doorway corner chambers with undivided interior hearths and tables (Tiferes Yisrael)', he: 'לשכות פינה פתוחות בעלות פתח אחד וחלל אחיד לכירות ולשולחנות (תפארת ישראל)' },
    ezras_kohanim_dual_bays: { en: 'Dual-portal corner chambers divided internally by carved stone bay partitions (Ezras Kohanim)', he: 'לשכות פינה כפולות־פתחים המחולקות מבפנים במחיצות אבן מסותתות לתאים (עזרת כהנים)' },
  },
  chalilPlayersIdentity: {
    r_yose_yisraelim: { en: 'Distinguished Yisraelim families (Beis HaPegarim & Beis Tziparyah) playing the festive Chalil (R’ Yose)', he: 'משפחות ישראל מיוחסות (בית הפגרים ובית ציפריא) מנגנות בחליל (רבי יוסי)' },
    r_meir_avdei_kohanim: { en: 'Avdei Kohanim playing the festive Chalil before the Altar (R’ Meir)', he: 'עבדי כהנים מנגנים בחליל לפני המזבח (רבי מאיר)' },
    r_chanina_leviim: { en: 'Levi’im playing the festive Chalil before the Altar (R’ Chanina ben Antigonus)', he: 'לויים מנגנים בחליל לפני המזבח (רבי חנינא בן אנטיגנוס)' },
  },
  kedushahGradesUlamAltar: {
    ten_grades_tanna_kamma: { en: 'Unwashed Kohanim barred only from the Heichal (Tanna Kamma & Rambam)', he: 'מי שאינו רחוץ ידיים ורגליים אסור רק בהיכל (תנא קמא ורמב״ם)' },
    eleven_grades_r_yose: { en: 'Unwashed Kohanim barred from the whole space between the Ulam and the Altar (R’ Yose)', he: 'מי שאינו רחוץ ידיים ורגליים אסור בכל בין האולם ולמזבח (רבי יוסי)' },
  },
  pesachShabbosFlaying: {
    chachamim_staves: { en: 'Smooth peeled wooden staves rested across shoulders to hang & flay Korban Pesach on Shabbos (Chachamim)', he: 'מקלות עץ דקים וחלקים על הכתפיים לתלייה והפשטת הפסח בשבת (חכמים)' },
    r_eliezer_shoulders: { en: 'Pairs link bare hands on each other’s shoulders without staves on Shabbos (R’ Eliezer)', he: 'זוגות מניחים ידיהם על כתפי חבריהם בלא מקלות בשבת (רבי אליעזר)' },
  },
  shofarosBirdChests: {
    chachamim_kinim_gozlei: { en: 'Chest 3 inscribed Kinim (obligatory bird pairs) & Chest 4 Gozlei Olah (Chachamim)', he: 'שופר 3 כתוב עליו קינים (חובה) ושופר 4 גוזלי עולה (חכמים)' },
    r_yehudah_both_voluntary: { en: 'Both Chests 3 & 4 labeled strictly for voluntary Olos so mixed funds never invalidate a Chatas (R’ Yehudah)', he: 'שני השופרות 3 ו־4 לעולות נדבה בלבד שלא יתערבו דמי חטאת פסולים (רבי יהודה)' },
  },
  sukkosChantFormulas: {
    tanna_kamma_ana_hashem: { en: 'Altar circuits chanting “Ana Hashem hoshiah na” (Tanna Kamma)', he: 'הקפות המזבח בקריאת ״אנא ה׳ הושיעה נא״ (תנא קמא)' },
    r_yehudah_ani_vaho: { en: 'Altar circuits chanting “Ani VaHo hoshiah na” alongside East Gate declaration “Anu l’Yah u’l’Yah eineinu” (R’ Yehudah)', he: 'הקפות המזבח בקריאת ״אני והו הושיעה נא״ והכרזת ״אנו לי־ה ולי־ה עינינו״ בשער המזרח (רבי יהודה)' },
  },
  metzoraExtraImmersion: {
    tanna_kamma_extra_tevilah: { en: 'Additional daytime immersion in Lishkas HaMetzora’im (NW Ezras Nashim) before standing at Sha’ar Nikanor (Tanna Kamma)', he: 'טבילה נוספת ביום בלשכת המצורעים (צפון־מערב עזרת הנשים) לפני שער ניקנור (תנא קמא)' },
    r_yehudah_no_extra: { en: 'No extra immersion beyond the 7th-day immersion (R’ Yehudah)', he: 'בלא טבילה נוספת מעבר לטבילת היום השביעי (רבי יהודה)' },
  },
  bikkurimBasketTiming: {
    tanna_kamma_on_shoulder: { en: 'Basket stays on the shoulder until the whole passage is read (Tanna Kamma)', he: 'הסל נשאר על הכתף עד סוף הפרשה (תנא קמא)' },
    r_yehudah_lowered_arami: { en: 'Basket lowered at “Arami oved avi” and waved with the Kohen (R’ Yehudah & Rambam)', he: 'הסל יורד ב״ארמי אובד אבי״ ומונף עם הכהן (רבי יהודה ורמב״ם)' },
  },
  altarFirewoodSpecies: {
    tanna_kamma_olive_vine: { en: 'Only olivewood & grapevine disqualified from Outer Altar pyres — favoring fig, nut & oil-pine logs (Tanna Kamma)', he: 'זית וגפן בלבד פסולים למערכה — עדיפות לתאנה, אגוז ועץ שמן (תנא קמא)' },
    r_eliezer_seven_banned: { en: '5 additional species also barred: oak, palm, carob, sycamore & hackberry (R’ Eliezer)', he: '5 מיני עצים נוספים פסולים: אלון, דקל, חרוב, שקמה ומיש (רבי אליעזר)' },
  },
  ikkarShirahFocus: {
    bapeh_vocal_primary: { en: 'Essential Levitical song is vocal — choir of ≥12 Levi’im foregrounded on the Duchan (Chachamim)', he: 'עיקר שירה בפה — מקהלת 12 לויים ומעלה בקדמת הדוכן (חכמים)' },
    bichli_instrumental_primary: { en: 'Essential Levitical song is instrumental — harp, lyre & cymbal orchestra foregrounded on the Duchan (R’ Yose b’R’ Yehudah)', he: 'עיקר שירה בכלי — תזמורת נבלים, כינורות וצלצל בקדמת הדוכן (רבי יוסי ברבי יהודה)' },
  },
  outerAltarFootprintStudy: {
    standard_footprint: { en: 'Standard stone altar footprints: 28 × 28 (Bayis Rishon) and 32 × 32 amos (Bayis Shlishi)', he: `מתאר בסיס מזבח מקובל: ${ltr('28 × 28')} (בית ראשון) ו־${ltr('32 × 32')} אמות (בית שלישי)` },
    rav_yosef_alt_footprint: { en: '20 × 20 wood-pile on a 28 × 28 stone base in Bayis Rishon (II Divrei HaYamim 4:1) & Rav Yosef’s up-to-60 × 60 allowance outline in Bayis Shlishi', he: `מקום המערכה בגודל ${ltr('20 × 20')} בבית ראשון (דברי הימים ב ד, א) וגבול הרחבה עד ${ltr('60 × 60')} לרב יוסף בבית שלישי` },
  },
  pesachDoorsClosing: {
    abaye_miraculous_ninalu: { en: 'Azarah gates miraculously swung shut on their own once each Pesach group filled the court — nin’alu (Abaye)', he: 'דלתות העזרה ננעלו מאליהן בנס משנתמלאה העזרה בכל כת — ״ננעלו״ (אביי)' },
    rava_manual_noalin: { en: 'The Azarah doors were shut by hand for each Pesach group — no’alin (Rava)', he: 'את דלתות העזרה סגרו בידי אדם לכל כת — ״נועלין״ (רבא)' },
  },
  yomKippurMatzlifArc: {
    griz_uniform_whip: { en: 'Uniform K’Matzlif downward whip arc for all 8 Yom Kippur Devir sprinklings (Chidushei HaGriz & Minchas Chinuch)', he: 'תנועת ״כמצליף״ אחידה כלפי מטה לכל 8 ההזאות בדביר ביום הכיפורים (חידושי הגרי״ז ומנחת חינוך)' },
    tiferes_high_then_seven: { en: 'High initial upward flick followed by 7 progressively lower sprays (Tiferes Yisrael)', he: 'הזאה ראשונה גבוהה ואחריה 7 הזאות נמוכות ומדורגות (תפארת ישראל)' },
  },
  tamidMenorahInterleave: {
    tiferes_five_pause_two: { en: 'Morning cleaning of 5 Menorah lamps paused for Tamid blood-dashing before tending final 2 lamps (Tiferes Yisrael)', he: 'הטבת 5 נרות בשחר, הפסקה לזריקת דם התמיד, ואז 2 הנרות האחרונות (תפארת ישראל)' },
    griz_tight_ketores_handoff: { en: 'Final 2 lamps tightly interleaved with Ketores incense-coal handoff inside the Heichal (Chidushei HaGriz)', he: 'שילוב הדוק של 2 הנרות האחרונות עם הכנסת הגחלים והקטורת בהיכל (חידושי הגרי״ז)' },
  },
  maasehChoshevWeave: {
    rashi_lion_eagle: { en: 'Two contrasting figures on opposite faces: lion on one side, eagle on the reverse in four matte yarns (Rashi, Gur Aryeh, Mizrachi & Sifsei Chachamim)', he: 'שתי צורות שונות משני הצדדים: ארי מצד זה ונשר מצד זה בארבעה מינים ללא זהב (רש״י, גור אריה, מזרחי ושפתי חכמים)' },
    rambam_matched_faces: { en: 'Same woven figure visible on both front and back faces — illustrated with matching four-yarn lion weave on both sides (Rambam, Kesef Mishneh, Mishneh LaMelech & Malbim)', he: 'אותה צורה ארוגה נראית משני צדדין פנים ואחור — מומחשת בדגם באריג ארי תואם משני הצדדים (רמב״ם, כסף משנה, משנה למלך ומלבי״ם)' },
  },
};

/**
 * The cameras are in the plan of one era. The default is Bayis Shlishi, and these controls show another House. The three
 * with a camera use the same views as the Shittos panel (`sharedReadingView` in sourcesView.ts), since the Second House
 * stands higher than the Third.
 */
const ELSEWHERE: { readonly [K in keyof ShittahOptions]?: ShittahFocusCamera & { readonly era: TempleEraId } | TempleEraId } = {
  mishkanKerashim: 'mishkan',
  mishkanRoof: 'mishkan',
  mishkanCourtyardMasach: 'mishkan',
  mishkanDegalim: 'mishkan',
  mishkanAltarHeight: 'mishkan',
  mishkanYeriosSide: 'mishkan',
  mishkanRamTachash: 'mishkan',
  mishkanKlaimWeave: 'mishkan',
  mishkanTwoAronos: 'mishkan',
  mishkanMichbar: 'mishkan',
  mishkanCornerKetzoos: 'mishkan',
  mishkanMasachPattern: 'mishkan',
  rishonUlamHeight: 'bayis_rishon',
  rishonTenVessels: 'bayis_rishon',
  yamShelShlomoShape: 'bayis_rishon',
  yachinBoazPlacement: 'bayis_rishon',
  shkufimAtumimGlazing: 'bayis_rishon',
  rishonDevirDoorposts: 'bayis_rishon',
  rishonMechonotProportions: 'bayis_rishon',
  rishonYatziaStairs: 'bayis_rishon',
  taimPlan: 'bayis_sheni',
  sheniAzarahGates: 'bayis_sheni',
  ezrasNashimGallery: 'bayis_sheni',
  herodianMarblePalette: 'bayis_sheni',
  beisHaMokedRoof: 'bayis_sheni',
  herodianMarbleCourses: 'bayis_sheni',
  nikanorDoorsAlloy: 'bayis_sheni',
  chelStepsWrap: 'bayis_sheni',
  ulamAmaltraos: 'bayis_sheni',
  sheniAzarahTimber: 'bayis_sheni',
  lishkasHaEtzLayout: 'bayis_sheni',
  beisHaMokedPishpesh: 'bayis_sheni',
  pinchasChavitinPlacement: 'bayis_sheni',
  gazisPartitionSeating: 'bayis_sheni',
  yomKippurUlamCrimsonStrip: 'bayis_sheni',
  hakhelBimahLocation: 'bayis_sheni',
  beisHaMokedLambsCorner: 'bayis_sheni',
  heichalGreatGatePassage: 'bayis_sheni',
  thirteenVsFourteenProstrations: 'bayis_sheni',
  chalilPlayersIdentity: 'bayis_sheni',
  pesachShabbosFlaying: 'bayis_sheni',
  shofarosBirdChests: 'bayis_sheni',
  metzoraExtraImmersion: 'bayis_sheni',
  bikkurimBasketTiming: 'bayis_sheni',
  pesachDoorsClosing: 'bayis_sheni',
  soregMaterial: 'bayis_sheni',
  aronFateCutaway: 'bayis_sheni',
  sheniParochesCount: { era: 'bayis_sheni', pos: [-96, 28, 3], target: [-113, 30, 0] },
  duchanSteps: { era: 'bayis_sheni', pos: [30, 26, -24], target: [12, 16, -6] },
  lionFootprint: { era: 'bayis_sheni', pos: [-6, 168, 144], target: [-96, 65, 0] },
  sheniAliyahProfile: 'bayis_sheni',
  sheniChambersOrder: { era: 'bayis_sheni', pos: [48, 112, 0], target: [-9, 20, 0] },
  ulamRovadin: { era: 'bayis_sheni', pos: [-24, 46, 34], target: [-51, 28, 0] },
};

function focusOf({ key, focusAmos: { pos, target } }: ShittahControl): ShittahFocusCamera {
  const other = ELSEWHERE[key];
  return typeof other === 'object' ? other : { pos, target, era: other ?? 'bayis_shlishi' };
}

const ZONES = new Map(SHITTAH_ZONES.map((zone) => [zone.id, zone]));

function deltaOf(a: Fact, b: Fact, lang: 'en' | 'he'): string {
  const change = b.to?.[lang];
  return `${a[lang]} ${lang === 'en' ? 'vs.' : 'לעומת'} ${b[lang]}${change ? ` (${change})` : ''}`;
}

export function diffShittahOptions(
  a: ShittahOptions,
  b: ShittahOptions,
  presetA: ShittahPresetId,
  presetB: ShittahPresetId,
): ShittahDiffSummary {
  const rows = SHITTAH_CONTROLS.filter(({ key }) => a[key] !== b[key]).map((control): ShittahDiffRow => {
    const { key } = control;
    const facts = FACTS[key] as Readonly<Record<string, Fact>>;
    const [factA, factB] = [facts[a[key]]!, facts[b[key]]!];
    const label = (options: ShittahOptions) =>
      ({ en: shittahChoice(control, 'en', options).label, he: shittahChoice(control, 'he', options).label });
    return {
      key,
      zone: ZONES.get(control.zone)!,
      labelEn: control.en.title,
      labelHe: control.he.title,
      valueA: a[key],
      valueB: b[key],
      optionLabelA: label(a),
      optionLabelB: label(b),
      deltaEn: deltaOf(factA, factB, 'en'),
      deltaHe: deltaOf(factA, factB, 'he'),
      has3dGhost: Object.hasOwn(SHITTAH_GHOST_ERAS, key),
      focusCamera: focusOf(control),
    };
  });
  return { presetA, presetB, rows, totalControls: SHITTAH_CONTROLS.length };
}

function optionsOf(id: ShittahPresetId): ShittahOptions {
  const preset = SHITTAH_PRESETS.find((p) => p.id === id);
  if (!preset) throw new Error(`No Shittah preset "${id}"`);
  return preset.options;
}

export function diffShittahPresets(presetA: ShittahPresetId, presetB: ShittahPresetId): ShittahDiffSummary {
  return diffShittahOptions(optionsOf(presetA), optionsOf(presetB), presetA, presetB);
}
