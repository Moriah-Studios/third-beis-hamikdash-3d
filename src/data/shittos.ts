import type { Vec3 } from './dimensions'
import { baseLang } from './i18n'
import type { Lang } from './i18n'
import type { AmahStandardId } from './units'

export type ShittahPresetId =
  | 'rambam_yechezkel'
  | 'rambam_rebbe'
  | 'raavad_hasagos'
  | 'rashi_middos'
  | 'tosefos_yom_tov'
  | 'gra_chazon_ish'
  | 'radak'
  | 'metzudos'
  | 'malbim'
  | 'ramchal_mishkanei_elyon'
  | 'tiferes_yisrael'
  | 'rosh_shemayah'
  | 'ramban_mishkan'
  | 'gra_yechezkel'
  | 'abarbanel_shlishi'

export interface ShittahOptions {
  lechemShape: 'rambam_box' | 'rashi_boat'
  menorahBranches: 'straight' | 'curved'
  keveshDirection: 'south' | 'east'
  incenseAltar: 'shmos_1x1x2' | 'yechezkel_2x2x3'
  outerCourt: 'yechezkel_open' | 'soreg_chel'
  meilBells: 'rambam_72' | 'rashi_36'
  harHaBayisScale: 'amos_500' | 'kanim_500'
  altarYesod: 'partial' | 'all_round'
  ritzpah: 'on_ground' | 'on_columns'
  cheruvimFacing: 'facing_each_other' | 'facing_house' | 'matzdadi'
  paroches: 'drawn' | 'offset'
  devirCeiling: 'amos_20' | 'amos_40'
  westernBuilding: 'binyan' | 'open_yard'
  ezrasNashim: 'omitted' | 'included'
  amahStandard: AmahStandardId
  vesselOrientation: 'rambam_mixed' | 'east_west' | 'north_south'
  seferTorahPosition: 'inside_rmeir' | 'outside_ryehudah'
  thirdTempleCheruvim: 'included' | 'omitted'
  heichalDoors: 'tanna_kamma' | 'rabbi_yehudah'
  lionFootprint: 'stepped' | 'rambam_taper'
  sheniChambersOrder: 'middos' | 'rambam'
  ulamRovadin: 'stair_landings' | 'rambam_wall_bands' | 'tyt_four_flights' | 'r_yehudah_five'
  gateEilim: 'gatehouse' | 'sixty_amos'
  lishkosHakodesh: 'two_rows' | 'ramchal_pillars' | 'malbim_stepped_setbacks'
  evenHashtiyah: 'center' | 'rambam_west'
  taimPlan: 'row_cells' | 'rambam_nested'
  kohenHedyotAvnet: 'rambam_shaatnez' | 'rashi_linen'
  meilCut: 'rambam_split' | 'raavad_unsplit'
  tzitzLines: 'one_line' | 'two_lines'
  outerAltarHeight: 'rambam_58' | 'rashi_54'
  bazichimPlacement: 'rambam_beside' | 'rashi_atop'
  heichalVesselDepth: 'rambam_third' | 'raavad_half'
  argamanHue: 'rambam_crimson' | 'raavad_purple'
  choshenUrimMode: 'rambam_yah_bulging' | 'rashi_yeshurun_glow'
  menorahEmergency: 'gold_mikshah' | 'non_gold_hollow' | 'wood_r_yose'
  mishkanKerashim: 'rashi_uniform' | 'ramban_tapered'
  mishkanRoof: 'rashi_flat' | 'ibn_ezra_pitched'
  mishkanCourtyardMasach: 'baraisa_offset' | 'inline_rolled'
  mishkanDegalim: 'bamidbar_rabbah_emblems' | 'rashi_colors'
  aronPoles: 'rashi_long' | 'ramban_short'
  menorahBase: 'rambam_tripod' | 'rashi_box'
  shulchanMisgeres: 'rambam_below' | 'rashi_above'
  rishonUlamHeight: 'melachim_30' | 'divrei_hayamim_120'
  sheniAzarahGates: 'middos_7' | 'abba_yosi_13'
  masterLayout: 'yechezkel_500' | 'ramchal_334x329'
  yomKippurMusafOrder: 'r_akiva_morning' | 'r_eliezer_afternoon'
  mikdashShofar: 'mishnah_ibex' | 'rambam_ram'
  sukkosAravahCircuit: 'rambam_lulav' | 'rashi_aravah'
  duchanSteps: 'r_eliezer' | 'tanna_kamma'
  mishkanAltarHeight: 'r_yehudah_3' | 'r_yose_10'
  kiyorSpigots: 'ben_katin_12' | 'original_2'
  menorahHeight: 'shmuel_18' | 'toras_haolah_17'
  ezrasNashimGallery: 'three_sides' | 'four_sides'
  ezrasNashimChambersRoof: 'unroofed' | 'roofed_perimeter'
  beisHaMokedRoof: 'kipah_dome' | 'flat_terrace'
  shulchanTubes: 'chachamim_senifim' | 'r_yehudah_no_senifim'
  harHaBayisAlignment: 'koren_rock' | 'radbaz_tiferes' | 'goren_south'
  techeilesHue: 'murex_sky' | 'radzyn_indigo'
  mishkanYeriosSide: 'rashi_outside' | 'ramban_inside'
  rishonTenVessels: 'all_ten_active' | 'moshe_only'
  nerMaaraviWicks: 'middle_inward' | 'westernmost' | 'second_east'
  menorahGoblets: 'upright' | 'inverted_rambam'
  meilBellsPlacement: 'between_pomegranates' | 'inside_pomegranates'
  soregMaterial: 'limestone_lattice' | 'wooden_slats'
  altarMaarachos: 'r_yose_three' | 'r_meir_four' | 'r_yehudah_two'
  aronFateCutaway: 'hidden_under_devir' | 'exiled_bavel'
  sheniParochesCount: 'double_traksin' | 'r_yose_single'
  mishkanRamTachash: 'two_coverings' | 'single_composite'
  mishkanKlaimWeave: 'woven_linen' | 'netted_mesh'
  yamShelShlomoShape: 'square_cylinder' | 'full_cylinder'
  yachinBoazPlacement: 'before_ulam' | 'inside_ulam'
  shulchanDimensions: 'r_meir_12x6' | 'r_yehudah_10x5'
  beisHaMitbachayimGrid: 'six_by_four' | 'four_by_six'
  roofMaakehHeight: 'three_plus_one' | 'four_excluded'
  herodianMarbleCourses: 'three_stones' | 'two_stones'
  nikanorStepsCurve: 'convex_drum' | 'concave_bowl'
  tzitzCords: 'three_cords' | 'two_cords'
  nisuchSefalimMaterial: 'silver_bowls' | 'plaster_bowls'
  ephodSilhouette: 'rashi_apron' | 'rambam_back_vest'
  altarHornsHollow: 'rambam_hollow' | 'rashi_solid'
  chelGeometry: 'terrace_promenade' | 'rambam_rampart'
  shkufimAtumimGlazing: 'open_splayed' | 'ralbag_sealed'
  mishkanTwoAronos: 'single_aron' | 'two_aronos'
  mishkanMichbar: 'rashi_exterior_net' | 'chizkuni_interior_grate'
  mishkanCornerKetzoos: 'flush_joinery' | 'protruding_elbow'
  kiyorMuchni: 'rashi_winch_wheel' | 'rambam_holding_tank'
  shlishiAvEtz: 'rashi_interior_beams' | 'radak_exterior_cornice'
  shlishiWallFinish: 'gilded_cedar' | 'carved_cedar'
  altarWhitewashCadence: 'twice_yearly' | 'weekly_erev_shabbos'
  nikanorDoorsAlloy: 'corinthian_gold_sheen' | 'burnished_copper'
  chelStepsWrap: 'east_flight_only' | 'three_side_wrap'
  shlishiUlamPortalWidth: 'rambam_20_amos' | 'radak_14_amos'
  ulamAmaltraos: 'flush_milas_oak' | 'projecting_cedar'
  rishonDevirDoorposts: 'rashi_chamfered_five' | 'ralbag_rectangular'
  aronZerCrown: 'rashi_raised_crown' | 'flush_lip_band'
  evenHaMaalosPlacement: 'broad_three_step' | 'compact_plinth'
  kiyorPedestalShape: 'flared_trumpet' | 'cylindrical_column' | 'inverted_bell_rim'
  mishkanMasachPattern: 'rokmah_geometric' | 'tricolor_bands'
  parochesThickness: 'literal_tefach' | 'leshon_havai_draped'
  yechezkel47Stream: 'thread_to_river' | 'devir_origin_wide'
  machtahGoldHue: 'zahav_yarok_daily' | 'zahav_parvayim_yk'
  sheniAzarahTimber: 'rambam_zero_timber' | 'raavad_wood_panel'
  sacredLiquidMeasures: 'seven_separate' | 'single_graduated_hin'
  lishkasHaEtzLayout: 'inline_south_row' | 'shared_roof_rear'
  beisHaMokedPishpesh: 'standard_south_gate' | 'dawn_wicket_pishpesh'
  pinchasChavitinPlacement: 'nashim_west_pavilions' | 'nikanor_gatehouse_bays'
  gazisPartitionSeating: 'inlaid_marble_line' | 'low_masonry_divider'
  rishonMechonotProportions: 'rashi_stepped_collar' | 'ralbag_cubic_frame'
  rishonYatziaStairs: 'spiral_lulim' | 'nested_flights'
  shlishiCourtElevations: 'coplanar_rebbe_rambam' | 'malbim_terraced_7_8_10'
  kinnorStringsEra: 'seven_strings_temple' | 'eight_strings_mashiach' | 'ten_strings_asor'
  magrefahForm: 'hundred_sound_organ' | 'thousand_sound_pipes' | 'bronze_percussion_shovel'
  choshenPouchCutaway: 'closed_breastplate' | 'urim_parchment_peek'
  yomKippurGoralosMaterial: 'boxwood_early' | 'gold_yehoshua_ben_gamla'
  yomKippurHeichalRoute: 'south_altar_menorah' | 'center_altar_shulchan' | 'north_shulchan_wall'
  yomKippurGoldenAltarSprinkling: 'tanna_kamma_circuits' | 'r_eliezer_stationary'
  yomKippurUlamCrimsonStrip: 'r_ishmael_ulam_strip' | 'relay_flags_no_strip'
  birchasKohanimHeight: 'rambam_below_tzitz' | 'r_yehudah_above_tzitz'
  terumasHaDeshenGarments: 'four_bigdei_kehunah' | 'two_worn_linen'
  bigdeiLavanGrade: 'r_meir_pelusin_12' | 'chachamim_18_maneh'
  hakhelBimahLocation: 'azarah_court' | 'ezras_nashim' | 'har_habayis_plaza'
  beisHaMokedLambsCorner: 'middos_sw_corner' | 'tamid_nw_corner'
  heichalGreatGatePassage: 'north_pishpesh_inside' | 'r_yehudah_wall_thickness'
  thirteenVsFourteenProstrations: 'thirteen_standard' | 'fourteen_dir_haetzim'
  kodsheiKodashimAltarTop: 'floor_north_only' | 'whole_altar_top' | 'north_half_altar_top'
  ezrasNashimInterior: 'tiferes_single_portal' | 'ezras_kohanim_dual_bays'
  chalilPlayersIdentity: 'r_yose_yisraelim' | 'r_meir_avdei_kohanim' | 'r_chanina_leviim'
  kedushahGradesUlamAltar: 'ten_grades_tanna_kamma' | 'eleven_grades_r_yose'
  pesachShabbosFlaying: 'chachamim_staves' | 'r_eliezer_shoulders'
  shofarosBirdChests: 'chachamim_kinim_gozlei' | 'r_yehudah_both_voluntary'
  sukkosChantFormulas: 'tanna_kamma_ana_hashem' | 'r_yehudah_ani_vaho'
  metzoraExtraImmersion: 'tanna_kamma_extra_tevilah' | 'r_yehudah_no_extra'
  bikkurimBasketTiming: 'tanna_kamma_on_shoulder' | 'r_yehudah_lowered_arami'
  altarFirewoodSpecies: 'tanna_kamma_olive_vine' | 'r_eliezer_seven_banned'
  ikkarShirahFocus: 'bapeh_vocal_primary' | 'bichli_instrumental_primary'
  outerAltarFootprintStudy: 'standard_footprint' | 'rav_yosef_alt_footprint'
  pesachDoorsClosing: 'abaye_miraculous_ninalu' | 'rava_manual_noalin'
  yomKippurMatzlifArc: 'griz_uniform_whip' | 'tiferes_high_then_seven'
  tamidMenorahInterleave: 'tiferes_five_pause_two' | 'griz_tight_ketores_handoff'
}

export const DEFAULT_SHITTAH: ShittahOptions = {
  lechemShape: 'rambam_box',
  menorahBranches: 'straight',
  keveshDirection: 'south',
  incenseAltar: 'shmos_1x1x2',
  outerCourt: 'yechezkel_open',
  meilBells: 'rambam_72',
  harHaBayisScale: 'amos_500',
  altarYesod: 'partial',
  ritzpah: 'on_ground',
  cheruvimFacing: 'facing_each_other',
  paroches: 'drawn',
  devirCeiling: 'amos_20',
  westernBuilding: 'binyan',
  ezrasNashim: 'omitted',
  amahStandard: 'rav_chaim_naeh',
  // The vessels are built this way: the branches of the Menorah from north to south, the length of the Shulchan from east to west.
  vesselOrientation: 'rambam_mixed',
  seferTorahPosition: 'inside_rmeir',
  thirdTempleCheruvim: 'included',
  heichalDoors: 'tanna_kamma',
  // The next three are about the plan of the Second House.
  lionFootprint: 'stepped',
  sheniChambersOrder: 'middos',
  ulamRovadin: 'stair_landings',
  gateEilim: 'gatehouse',
  lishkosHakodesh: 'two_rows',
  evenHashtiyah: 'center',
  taimPlan: 'row_cells',
  kohenHedyotAvnet: 'rambam_shaatnez',
  meilCut: 'rambam_split',
  tzitzLines: 'two_lines',
  outerAltarHeight: 'rambam_58',
  bazichimPlacement: 'rambam_beside',
  heichalVesselDepth: 'rambam_third',
  argamanHue: 'rambam_crimson',
  choshenUrimMode: 'rambam_yah_bulging',
  menorahEmergency: 'gold_mikshah',
  mishkanKerashim: 'rashi_uniform',
  mishkanRoof: 'rashi_flat',
  mishkanCourtyardMasach: 'baraisa_offset',
  mishkanDegalim: 'bamidbar_rabbah_emblems',
  aronPoles: 'rashi_long',
  menorahBase: 'rambam_tripod',
  shulchanMisgeres: 'rambam_below',
  rishonUlamHeight: 'melachim_30',
  sheniAzarahGates: 'middos_7',
  masterLayout: 'yechezkel_500',
  yomKippurMusafOrder: 'r_akiva_morning',
  mikdashShofar: 'mishnah_ibex',
  sukkosAravahCircuit: 'rambam_lulav',
  duchanSteps: 'r_eliezer',
  mishkanAltarHeight: 'r_yehudah_3',
  kiyorSpigots: 'ben_katin_12',
  menorahHeight: 'shmuel_18',
  ezrasNashimGallery: 'three_sides',
  ezrasNashimChambersRoof: 'unroofed',
  beisHaMokedRoof: 'kipah_dome',
  shulchanTubes: 'chachamim_senifim',
  harHaBayisAlignment: 'koren_rock',
  techeilesHue: 'murex_sky',
  mishkanYeriosSide: 'rashi_outside',
  rishonTenVessels: 'all_ten_active',
  nerMaaraviWicks: 'middle_inward',
  menorahGoblets: 'upright',
  meilBellsPlacement: 'between_pomegranates',
  soregMaterial: 'limestone_lattice',
  altarMaarachos: 'r_yose_three',
  aronFateCutaway: 'hidden_under_devir',
  sheniParochesCount: 'double_traksin',
  mishkanRamTachash: 'two_coverings',
  mishkanKlaimWeave: 'woven_linen',
  yamShelShlomoShape: 'square_cylinder',
  yachinBoazPlacement: 'before_ulam',
  shulchanDimensions: 'r_meir_12x6',
  beisHaMitbachayimGrid: 'six_by_four',
  roofMaakehHeight: 'three_plus_one',
  herodianMarbleCourses: 'three_stones',
  nikanorStepsCurve: 'convex_drum',
  tzitzCords: 'three_cords',
  nisuchSefalimMaterial: 'silver_bowls',
  ephodSilhouette: 'rashi_apron',
  altarHornsHollow: 'rambam_hollow',
  chelGeometry: 'terrace_promenade',
  shkufimAtumimGlazing: 'open_splayed',
  mishkanTwoAronos: 'single_aron',
  mishkanMichbar: 'rashi_exterior_net',
  mishkanCornerKetzoos: 'flush_joinery',
  kiyorMuchni: 'rashi_winch_wheel',
  shlishiAvEtz: 'rashi_interior_beams',
  shlishiWallFinish: 'gilded_cedar',
  altarWhitewashCadence: 'twice_yearly',
  nikanorDoorsAlloy: 'corinthian_gold_sheen',
  chelStepsWrap: 'east_flight_only',
  shlishiUlamPortalWidth: 'rambam_20_amos',
  ulamAmaltraos: 'flush_milas_oak',
  rishonDevirDoorposts: 'rashi_chamfered_five',
  aronZerCrown: 'rashi_raised_crown',
  evenHaMaalosPlacement: 'broad_three_step',
  kiyorPedestalShape: 'flared_trumpet',
  mishkanMasachPattern: 'rokmah_geometric',
  parochesThickness: 'literal_tefach',
  yechezkel47Stream: 'thread_to_river',
  machtahGoldHue: 'zahav_yarok_daily',
  sheniAzarahTimber: 'rambam_zero_timber',
  sacredLiquidMeasures: 'seven_separate',
  lishkasHaEtzLayout: 'inline_south_row',
  beisHaMokedPishpesh: 'standard_south_gate',
  pinchasChavitinPlacement: 'nashim_west_pavilions',
  gazisPartitionSeating: 'inlaid_marble_line',
  rishonMechonotProportions: 'rashi_stepped_collar',
  rishonYatziaStairs: 'spiral_lulim',
  shlishiCourtElevations: 'coplanar_rebbe_rambam',
  kinnorStringsEra: 'seven_strings_temple',
  magrefahForm: 'hundred_sound_organ',
  choshenPouchCutaway: 'closed_breastplate',
  yomKippurGoralosMaterial: 'boxwood_early',
  yomKippurHeichalRoute: 'south_altar_menorah',
  yomKippurGoldenAltarSprinkling: 'tanna_kamma_circuits',
  yomKippurUlamCrimsonStrip: 'r_ishmael_ulam_strip',
  birchasKohanimHeight: 'rambam_below_tzitz',
  terumasHaDeshenGarments: 'four_bigdei_kehunah',
  bigdeiLavanGrade: 'r_meir_pelusin_12',
  hakhelBimahLocation: 'azarah_court',
  beisHaMokedLambsCorner: 'middos_sw_corner',
  heichalGreatGatePassage: 'north_pishpesh_inside',
  thirteenVsFourteenProstrations: 'thirteen_standard',
  kodsheiKodashimAltarTop: 'floor_north_only',
  ezrasNashimInterior: 'tiferes_single_portal',
  chalilPlayersIdentity: 'r_yose_yisraelim',
  kedushahGradesUlamAltar: 'ten_grades_tanna_kamma',
  pesachShabbosFlaying: 'chachamim_staves',
  shofarosBirdChests: 'chachamim_kinim_gozlei',
  sukkosChantFormulas: 'tanna_kamma_ana_hashem',
  metzoraExtraImmersion: 'tanna_kamma_extra_tevilah',
  bikkurimBasketTiming: 'tanna_kamma_on_shoulder',
  altarFirewoodSpecies: 'tanna_kamma_olive_vine',
  ikkarShirahFocus: 'bapeh_vocal_primary',
  outerAltarFootprintStudy: 'standard_footprint',
  pesachDoorsClosing: 'abaye_miraculous_ninalu',
  yomKippurMatzlifArc: 'griz_uniform_whip',
  tamidMenorahInterleave: 'tiferes_five_pause_two',
}

interface PresetText {
  name: string
  summary: string
  citations: readonly string[]
}

export interface ShittahPreset {
  id: ShittahPresetId
  readonly parent?: ShittahPresetId
  options: ShittahOptions
  en: PresetText
  he: PresetText
}

// Each preset is a study comparison. Its names identify starting points, not
// rulings by the named authors on every independent question. Each summary
// says which readings come from the named commentary.
export const SHITTAH_PRESETS: readonly ShittahPreset[] = [
  {
    id: 'rambam_yechezkel',
    options: { ...DEFAULT_SHITTAH },
    en: {
      name: 'Rambam and Yechezkel',
      summary: 'The prophetic court with Rambam’s straight Menorah branches, 72 Me’il bells, south ramp, partial Yesod, and twelve Ulam steps per Rashi and Hilchos Beis HaBechirah. For the Second House it keeps the plain reading of Middos. The Rambam’s own drawings of it are separate choices.',
      citations: ['Yechezkel 40:47–49', 'Rambam, Commentary to Menachos 3:7', 'Rambam, Hilchos Beis HaBechirah 6:4', 'Rambam, Hilchos Klei HaMikdash 9:4'],
    },
    he: {
      name: 'הרמב״ם ויחזקאל',
      summary: 'חצר המקדש שבחזון יחזקאל, קני מנורה ישרים ושבעים ושנים פעמונים כדברי הרמב״ם, ושתים עשרה מעלות לאולם כדברי רש״י והלכות בית הבחירה. בבית שני נשמר פשט משנת מדות, וציורי הרמב״ם לבית שני הם בחירות נפרדות.',
      citations: ['יחזקאל מ, מז–מט', 'רמב״ם פירוש המשנה למנחות ג, ז', 'רמב״ם הלכות בית הבחירה ו, ד', 'רמב״ם הלכות כלי המקדש ט, ד'],
    },
  },
  {
    id: 'rambam_rebbe',
    parent: 'rambam_yechezkel',
    options: {
      ...DEFAULT_SHITTAH,
      outerCourt: 'soreg_chel',
      ezrasNashim: 'included',
      evenHashtiyah: 'rambam_west',
      taimPlan: 'rambam_nested',
      lionFootprint: 'rambam_taper',
      menorahGoblets: 'inverted_rambam',
      tzitzCords: 'two_cords',
      ephodSilhouette: 'rambam_back_vest',
      chelGeometry: 'rambam_rampart',
      kiyorMuchni: 'rambam_holding_tank',
      evenHaMaalosPlacement: 'compact_plinth',
      pinchasChavitinPlacement: 'nikanor_gatehouse_bays',
    },
    en: {
      name: 'Rambam & The Rebbe · Beis HaBechirah',
      summary: 'Rambam’s Hilchos Beis HaBechirah blueprint as expounded in the Lubavitcher Rebbe’s Likkutei Sichos: straight diagonal Menorah with conical inverted goblets and 3-legged base, 12 Ulam steps, Ezras Nashim with 4 unroofed corner chambers and 15 semicircular steps, Soreg & Chel, south Kevesh, partial Yesod, and 72 bells — uniting the Heavenly Temple’s descent with King Moshiach’s earthly completion. The Ezras Nashim is a schematic adaptation, 86 × 135 amos, fitted into the court of Yechezkel’s vision.',
      citations: [
        'Rambam, Hilchos Beis HaBechirah 1:4, 3:1–12, 4:1, 5:1–9, 6:4',
        'Mishnah Middos 2:5–6 · Sukkah 51b',
        'Rambam, Hilchos Melachim 11:1 · Sukkah 41a',
        'Likkutei Sichos Vol. 11 p. 181; Vol. 18; Vol. 21 Terumah pp. 164–171; Vol. 29 Re’eh; Vol. 39',
        'Kuntres Beis Rabbeinu Sh’b’Bavel (5752) · Megillah 29a',
      ],
    },
    he: {
      name: 'הרמב״ם והרבי · הלכות בית הבחירה',
      summary: 'תבנית הלכות בית הבחירה לרמב״ם על פי ביאורי הרבי מליובאוויטש בליקוטי שיחות: מנורה בקנים ישרים, גביעים הפוכים מחודדים ושלוש רגליים, שתים עשרה מעלות לאולם, עזרת נשים ובה ארבע לשכות וט״ו מעלות עגולות, סורג וחיל, כבש בדרום, יסוד חלקי ושבעים ושנים פעמונים — בשילוב ירידת בית המקדש של מעלה עם בנייתו והשלמתו בידי מלך המשיח. עזרת הנשים היא התאמה סכמטית, 86 על 135 אמה, בתוך החצר שבחזון יחזקאל.',
      citations: [
        'רמב״ם הלכות בית הבחירה א, ד; ג, א–יב; ד, א; ה, א–ט; ו, ד',
        'משנה מדות ב, ה–ו · בבלי סוכה נא ע״ב',
        'רמב״ם הלכות מלכים יא, א · בבלי סוכה מא ע״א',
        'ליקוטי שיחות חלק יא עמ׳ 181; חלק יח; חלק כא תרומה עמ׳ 164–171; חלק כט ראה; חלק לט',
        'קונטרס בית רבינו שבבבל (תשנ״ב) · בבלי מגילה כט ע״א',
      ],
    },
  },
  {
    id: 'raavad_hasagos',
    parent: 'rambam_yechezkel',
    options: {
      ...DEFAULT_SHITTAH,
      kohenHedyotAvnet: 'rashi_linen',
      meilCut: 'raavad_unsplit',
      outerAltarHeight: 'rashi_54',
      heichalVesselDepth: 'raavad_half',
      argamanHue: 'raavad_purple',
      choshenUrimMode: 'rashi_yeshurun_glow',
      sheniAzarahTimber: 'raavad_wood_panel',
    },
    en: {
      name: 'Ra’avad · Hasagos on Rambam',
      summary: 'Key architectural, vessel, and Bigdei Kehunah glosses of the Ra’avad (with Rashi and Tosafos) on Hilchos Beis HaBechirah and Klei HaMikdash: pure-linen avnet for the Kohen Hedyot, an unsplit Me’il, Heichal vessels at the inner half, and royal purple Argaman. For comparison it adds two further Tannaitic and Rishonim readings: Rabbi Yehudah’s all-six-tefach-amah Outer Altar height (54 tefachim to the hearth, 60 with horns; Keilim 17:10, Menachos 97a–98a), and “Shivtei Yeshurun” (Yoma 73b) with the shining letters that Ramban describes.',
      citations: [
        'Ra’avad on Hilchos Beis HaBechirah 3:12',
        'Ra’avad on Hilchos Klei HaMikdash 8:1, 8:13, 9:3',
        'Mishnah Keilim 17:10 · Menachos 97a–98a · Yoma 73b · Ramban on Shemos 28:30',
      ],
    },
    he: {
      name: 'הראב״ד · השגות על הרמב״ם',
      summary: 'עיקרי השגות הראב״ד (עם רש״י ותוספות) על הלכות בית הבחירה וכלי המקדש: אבנט כהן הדיוט של בד לבן בלבד, מעיל שלם שאינו חלוק, כלי ההיכל בחצי הפנימי וארגמן בגוון סגול מלכותי. לשם השוואה נוספו שתי שיטות ממקורות נוספים: גובה המזבח החיצון לפי רבי יהודה באמות בנות שישה טפחים בלבד (54 טפחים עד המערכה, 60 עם הקרנות; משנה כלים יז, י; מנחות צז ע״א–צח ע״א), ו״שבטי ישורון״ (יומא עג ע״ב) באותיות מאירות כפירוש הרמב״ן.',
      citations: [
        'ראב״ד על הלכות בית הבחירה ג, יב',
        'ראב״ד על הלכות כלי המקדש ח, א; ח, יג; ט, ג',
        'משנה כלים יז, י · בבלי מנחות צז ע״א–צח ע״א · בבלי יומא עג ע״ב · רמב״ן על שמות כח, ל',
      ],
    },
  },
  {
    id: 'rashi_middos',
    options: {
      ...DEFAULT_SHITTAH, outerCourt: 'soreg_chel', meilBells: 'rashi_36',
      ritzpah: 'on_columns', westernBuilding: 'open_yard',
      sukkosAravahCircuit: 'rashi_aravah',
      mishkanCourtyardMasach: 'inline_rolled',
      mishkanDegalim: 'rashi_colors',
      mishkanAltarHeight: 'r_yose_10',
      ezrasNashimGallery: 'four_sides',
      soregMaterial: 'wooden_slats',
      altarHornsHollow: 'rashi_solid',
      hakhelBimahLocation: 'ezras_nashim',
    },
    en: {
      name: 'Rashi and Middos',
      summary: 'Rashi counts twelve steps, keeps the altar ramp in the south, raises the Ritzpah like a gallery and reads the Binyan as the House with its cells. The Soreg comes from Middos and the 36 bells from Rabbi Dosa.',
      citations: ['Rashi on Yechezkel 40:17, 40:49, 41:12, 43:17', 'Mishnah Middos 2:3, 3:6', 'Zevachim 88b'],
    },
    he: {
      name: 'רש״י ומשנה מדות',
      summary: 'רש״י מונה שתים עשרה מעלות, מעמיד את הכבש בדרום, מפרש את הרצפה כעלייה וכגזוזטרא ואת הבניין כבית עם תאיו. הסורג מן המשנה, ושלושים ושישה פעמונים מעדות רבי דוסא.',
      citations: ['רש״י על יחזקאל מ, יז; מ, מט; מא, יב; מג, יז', 'משנה מדות ב, ג וכן ג, ו', 'בבלי זבחים פח ע״ב'],
    },
  },
  {
    id: 'tosefos_yom_tov',
    parent: 'rashi_middos',
    options: { ...DEFAULT_SHITTAH, outerCourt: 'soreg_chel', ezrasNashim: 'included', paroches: 'offset', devirCeiling: 'amos_40', sheniAzarahGates: 'abba_yosi_13', ulamRovadin: 'tyt_four_flights' },
    en: {
      name: 'Tosefos Yom Tov · Middos',
      summary: 'The measures of Middos in the prophetic plan. The doubt about the Amah Traksin leads to two curtains, and the ceiling stands forty amos high. The Yesod stays partial on the east and south. The Second House has the thirteen Azarah gates of Abba Yosi ben Chanan.',
      citations: ['Tosefos Yom Tov on Middos 2:1, 3:1, 4:7', 'Mishnah Middos 2:3, 2:6, 3:6, 4:6', 'Mishnah Yoma 5:1', 'Mishnah Shekalim 6:3'],
    },
    he: {
      name: 'תוספות יום טוב · מדות',
      summary: 'מידות המשנה בתוך תבנית החזון. מספק אמה טרקסין נתלות שתי פרוכות, והתקרה בגובה ארבעים אמה. היסוד אינו שלם במזרח ובדרום. בבית שני שלושה עשר שערי עזרה כדעת אבא יוסי בן חנן.',
      citations: ['תוספות יום טוב על מדות ב, א; ג, א; ד, ז', 'משנה מדות ב, ג; ב, ו; ג, ו; ד, ו', 'משנה יומא ה, א', 'משנה שקלים ו, ג'],
    },
  },
  {
    // The id is kept so that old links still open this preset. It is a study comparison and is not attributed to any authority.
    id: 'gra_chazon_ish',
    parent: 'rambam_yechezkel',
    options: { ...DEFAULT_SHITTAH, harHaBayisScale: 'kanim_500' },
    en: {
      name: 'Study of measures · reeds and amos',
      summary: 'Compare reeds with amos at the same metric conversion: the boundary of Har HaBayis is drawn as 500 reeds of six amos, and every other choice keeps its default reading.',
      citations: ['Yechezkel 40:5, 42:15–20', 'Metzudas David on Yechezkel 42:16', 'Malbim on Yechezkel 42:20'],
    },
    he: {
      name: 'עיון במידות · קנים ואמות',
      summary: 'השוואת קנים לאמות לפי אותו שיעור אמה: גבול הר הבית משורטט כחמש מאות קנים בני שש אמות, ושאר הבחירות נשארות כברירת המחדל.',
      citations: ['יחזקאל מ, ה וכן מב, טו–כ', 'מצודת דוד על יחזקאל מב, טז', 'מלבי״ם על יחזקאל מב, כ'],
    },
  },
  {
    id: 'radak',
    parent: 'rashi_middos',
    options: {
      ...DEFAULT_SHITTAH, keveshDirection: 'east', incenseAltar: 'yechezkel_2x2x3',
      ritzpah: 'on_columns', westernBuilding: 'open_yard',
    },
    en: {
      name: 'Radak',
      summary: 'The ascent of the altar faces east, and Radak allows that it was built as a ramp. He keeps a mount of 500 amos, sees an upper Ritzpah on columns, and identifies Yechezkel’s 2 × 2 × 3 amos wooden-core altar (wholly overlaid with pure gold per Chagigah 27a and Radak) as the inner incense altar. He mentions twelve steps only for the Second Temple.',
      citations: ['Radak on Yechezkel 40:17, 40:49, 41:12, 41:22, 42:16, 43:17', 'Bavli Chagigah 27a'],
    },
    he: {
      name: 'רד״ק',
      summary: 'מעלות המזבח פונות למזרח, ואפשר שהן עשויות ככבש. הר הבית חמש מאות אמה, רצפה עליונה על עמודים, ומזבח 2 × 2 × 3 האמות שביחזקאל (ליבת עץ המצופה כולה זהב טהור לפי חגיגה כז ע״א ורד״ק) הוא מזבח הקטורת הפנימי. שתים עשרה מעלות הוא מזכיר רק לגבי בית שני.',
      citations: ['רד״ק על יחזקאל מ, יז; מ, מט; מא, יב; מא, כב; מב, טז; מג, יז', 'בבלי חגיגה כז ע״א'],
    },
  },
  {
    id: 'metzudos',
    parent: 'rashi_middos',
    options: { ...DEFAULT_SHITTAH, altarYesod: 'all_round', ritzpah: 'on_columns', harHaBayisScale: 'kanim_500', westernBuilding: 'open_yard' },
    en: {
      name: 'Metzudos',
      summary: 'Metzudas David allows that the future Yesod surrounds the whole altar, with the ramp in the south. The Ritzpah stands on columns around the court, and the mount is measured in reeds of six amos.',
      citations: ['Metzudas David on Yechezkel 40:17, 41:12, 42:16, 43:17'],
    },
    he: {
      name: 'מצודות',
      summary: 'לפי מצודת דוד אפשר שהיסוד לעתיד מקיף את כל המזבח, והכבש בדרום. הרצפה נישאת על עמודים סביב החצר, והר הבית נמדד בקנים בני שש אמות.',
      citations: ['מצודת דוד על יחזקאל מ, יז; מא, יב; מב, טז; מג, יז'],
    },
  },
  {
    id: 'malbim',
    parent: 'rashi_middos',
    options: { ...DEFAULT_SHITTAH, incenseAltar: 'yechezkel_2x2x3', harHaBayisScale: 'kanim_500', paroches: 'offset', westernBuilding: 'open_yard' },
    en: {
      name: 'Malbim',
      summary: 'Two curtains hang at the two-amah wall, the outer one open on the south and the inner one on the north. The inner incense altar is 2 × 2 × 3 amos — a wooden core wholly overlaid with pure gold (Chagigah 27a; Malbim) — the Ritzpah lies on the ground and the mount is 3,000 amos on each side.',
      citations: ['Malbim on Yechezkel 40:17, 41:3, 41:12, 41:22, 42:20, 43:17', 'Bavli Chagigah 27a'],
    },
    he: {
      name: 'מלבי״ם',
      summary: 'שתי פרוכות תלויות בכותל שרוחבו שתי אמות, החיצונה פתוחה מן הדרום והפנימית מן הצפון. מזבח הקטורת הפנימי מידתו שתים על שתים על שלוש אמות — ליבת עץ המצופה כולה זהב טהור (חגיגה כז ע״א; מלבי״ם) — הרצפה מונחת על הקרקע, והר הבית 3,000 אמה לכל צד.',
      citations: ['מלבי״ם על יחזקאל מ, יז; מא, ג; מא, יב; מא, כב; מב, כ; מג, יז', 'בבלי חגיגה כז ע״א'],
    },
  },
  {
    id: 'ramchal_mishkanei_elyon',
    options: {
      ...DEFAULT_SHITTAH, harHaBayisScale: 'kanim_500', outerCourt: 'soreg_chel', ritzpah: 'on_columns',
      westernBuilding: 'open_yard', gateEilim: 'sixty_amos', lishkosHakodesh: 'ramchal_pillars',
      masterLayout: 'ramchal_334x329',
    },
    en: {
      name: 'Ramchal · Mishkanei Elyon',
      summary: 'Ramchal’s plan of the future House: activates the dedicated 334 × 329 amos Mishkanei Elyon master layout (317 × 312 amos outer court) with an 11-amah rear margin behind the House, 50-amah gatehouses flanked by 60-amah Eilim pillars, a raised Ritzpah, a 3,000-amah mount, Soreg and Chel outside the court, a south ramp, and three-storey chambers carried on pillars within their walls, with no separate western building. Readings that he does not discuss keep their defaults.',
      citations: ['Ramchal, Mishkanei Elyon 1:1, 1:3–4, 1:7–9, 2:2, 2:4–5, 3:2, 4:1, 5:1–3', 'Yechezkel 40:9–17, 41:12–15, 42:1–20'],
    },
    he: {
      name: 'רמח״ל · משכני עליון',
      summary: 'תבנית הבית העתיד לפי הרמח״ל: מפעילה את מתאר־העל הייעודי של משכני עליון במידת 334 על 329 אמה (חצר חיצונה 317 על 312 אמה), מרווח אחורי של 11 אמה מאחורי הבית, שערי 50 אמה ולידם עמודי אילים בני 60 אמה, רצפה מוגבהת, הר הבית של 3,000 אמה, סורג וחיל מחוץ לחצר, כבש בדרום ולשכות בנות שלוש קומות הנשענות על עמודים שבעובי הכותל, ללא בניין מערבי נפרד. בעניינים שלא דן בהם נשארת ברירת המחדל.',
      citations: ['רמח״ל, משכני עליון א, א; א, ג–ד; א, ז–ט; ב, ב; ב, ד–ה; ג, ב; ד, א; ה, א–ג', 'יחזקאל מ, ט–יז; מא, יב–טו; מב, א–כ'],
    },
  },
  {
    id: 'tiferes_yisrael',
    parent: 'rashi_middos',
    options: {
      ...DEFAULT_SHITTAH,
      lionFootprint: 'stepped',
      sheniChambersOrder: 'middos',
      sheniAzarahGates: 'middos_7',
      lechemShape: 'rambam_box',
      menorahBase: 'rashi_box',
      shulchanMisgeres: 'rashi_above',
      duchanSteps: 'tanna_kamma',
      ezrasNashimGallery: 'four_sides',
      beisHaMokedRoof: 'flat_terrace',
    },
    en: {
      name: 'Tiferes Yisrael · Yachin u’Boaz & Tzuras Beis HaMikdash',
      summary: 'Follows the stepped 100/70 lion-shaped outline and Middos chamber order with seven Azarah gates, box-shaped Menorah pedestal, and raised Shulchan rim (misgeres).',
      citations: ['Tiferes Yisrael, Yachin u’Boaz on Middos 1:4–5, 4:7, 5:3–4', 'Tzuras Beis HaMikdash', 'Menachos 96b · Rashi on Shemos 25:25, 31'],
    },
    he: {
      name: 'תפארת ישראל · יכין ובועז וצורת בית המקדש',
      summary: 'תבנית צורת הארי המדורגת (100 ו־70 אמה) וסדר הלשכות כמשנת מדות, עם שבעה שערי עזרה, ירך מנורה מרובעת כתיבה ומסגרת שולחן בולטת כלפי מעלה.',
      citations: ['תפארת ישראל, יכין ובועז על מדות א, ד–ה; ד, ז; ה, ג–ד', 'צורת בית המקדש', 'בבלי מנחות צו ע״ב · רש״י על שמות כה, כה ולא'],
    },
  },
  {
    id: 'rosh_shemayah',
    parent: 'rashi_middos',
    options: {
      ...DEFAULT_SHITTAH,
      lionFootprint: 'stepped',
      taimPlan: 'row_cells',
      sheniAzarahGates: 'abba_yosi_13',
      sheniChambersOrder: 'middos',
      menorahBase: 'rashi_box',
      duchanSteps: 'tanna_kamma',
      beisHaMokedRoof: 'flat_terrace',
    },
    en: {
      name: 'Rosh & R’ Shemayah · Middos Blueprint',
      summary: 'Follows the stepped 100/70 lion plan, horizontal rows of 38 Ta’im side-cells, and Middos chamber order, paired with the thirteen Azarah gates of Abba Yosi ben Chanan and R’ Shemayah and a box-shaped Menorah pedestal.',
      citations: ['Rosh & R’ Shemayah on Middos 4:3, 4:7, 5:3–4', 'Mishnah Shekalim 6:3', 'Rashi on Shemos 25:31'],
    },
    he: {
      name: 'הרא״ש ור׳ שמעיה · תבנית מדות',
      summary: 'תבנית הארי המדורגת (100 ו־70 אמה), שלושים ושמונה תאים בשורות אופקיות וסדר הלשכות כמשנת מדות, עם שלושה עשר שערי עזרה כדעת אבא יוסי בן חנן ור׳ שמעיה וירך מנורה מרובעת כתיבה.',
      citations: ['רא״ש ור׳ שמעיה על מדות ד, ג; ד, ז; ה, ג–ד', 'משנה שקלים ו, ג', 'רש״י על שמות כה, לא'],
    },
  },
  {
    id: 'ramban_mishkan',
    parent: 'rashi_middos',
    options: {
      ...DEFAULT_SHITTAH,
      mishkanKerashim: 'ramban_tapered',
      mishkanCourtyardMasach: 'inline_rolled',
      mishkanDegalim: 'rashi_colors',
      aronPoles: 'ramban_short',
      // Ramban rejects a robe like a shirt (Shemos 28:31): his has two panels, open in front. This is the nearer of the two cuts.
      meilCut: 'rambam_split',
      choshenUrimMode: 'rashi_yeshurun_glow',
      menorahBase: 'rashi_box',
    },
    en: {
      name: 'Ramban · Chumash & Mishkan Synthesis',
      summary: 'Combines Ramban’s readings: Mishkan planks that taper to one etzba at the top, Aron poles along the 2½-amah long sides, and shining letters in the Choshen. Ramban’s Me’il has two panels and opens in front. The model shows the two panels with openings at the sides. The Menorah base is Rashi’s box with three legs.',
      citations: ['Ramban on Shemos 25:12, 26:16, 28:30–31', 'Shabbos 98b · Yoma 73b', 'Rashi on Shemos 25:31'],
    },
    he: {
      name: 'הרמב״ן · חומש ותבנית המשכן',
      summary: 'משלב את שיטות הרמב״ן: קרשי המשכן משופעים לאצבע אחת למעלה, בדי הארון לאורך צלעות האורך (אמתיים וחצי), ואותיות מאירות בחושן. המעיל לפי הרמב״ן בעל שתי כנפיים ופתוח מלפניו, ובדגם מוצגות שתי הכנפיים בפתחים מן הצדדים. ירך המנורה כמין תיבה ושלוש רגליים כדברי רש״י.',
      citations: ['רמב״ן על שמות כה, יב; כו, טז; כח, ל–לא', 'בבלי שבת צח ע״ב · בבלי יומא עג ע״ב', 'רש״י על שמות כה, לא'],
    },
  },
  {
    id: 'gra_yechezkel',
    parent: 'rambam_yechezkel',
    options: {
      ...DEFAULT_SHITTAH,
      outerCourt: 'yechezkel_open',
      ezrasNashim: 'omitted',
      lionFootprint: 'stepped',
      amahStandard: 'rav_chaim_naeh',
      sheniAzarahGates: 'abba_yosi_13',
      menorahBranches: 'curved',
    },
    en: {
      name: 'Vilna Gaon · Yechezkel 40–48 & Eliyahu Rabbah',
      summary: 'Open outer court without a separate Ezras Nashim, stepped sanctuary plan, standard 48-cm amah measure, curved Menorah branches, and thirteen Azarah gates per Abba Yosi ben Chanan.',
      citations: ['Vilna Gaon (Tzuras HaBayis / Yechezkel 40–48)', 'Mishnah Shekalim 6:3 · Eliyahu Rabbah', 'Yechezkel 40:17–19'],
    },
    he: {
      name: 'הגר״א · יחזקאל מ–מח ואליהו רבה',
      summary: 'חצר חיצונה פתוחה בלא עזרת נשים נפרדת, תבנית מדורגת להיכל, שיעור אמה של 48 ס״מ, קני מנורה מעוגלים ושלושה עשר שערי עזרה כדעת אבא יוסי בן חנן.',
      citations: ['ביאור הגר״א ליחזקאל מ–מח', 'משנה שקלים ו, ג · אליהו רבה', 'יחזקאל מ, יז–יט'],
    },
  },
  {
    id: 'abarbanel_shlishi',
    parent: 'rambam_yechezkel',
    options: {
      ...DEFAULT_SHITTAH,
      mishkanRoof: 'ibn_ezra_pitched',
      ezrasNashim: 'omitted',
      outerCourt: 'yechezkel_open',
      rishonUlamHeight: 'divrei_hayamim_120',
      menorahBranches: 'curved',
    },
    en: {
      name: 'Abarbanel · Yechezkel 40–48 & Shemos 26',
      summary: 'Combines Abarbanel’s pitched tent roof (shipei ohel) for the Mishkan, open outer court without Ezras Nashim, monumental 120-amah First Temple Ulam facade, and curved Menorah branches.',
      citations: ['Abarbanel on Shemos 26', 'Abarbanel on Melachim I 6:3 & Yechezkel 40–48', 'Divrei HaYamim II 3:4'],
    },
    he: {
      name: 'אברבנאל · יחזקאל מ–מח ושמות כו',
      summary: 'משלב את שיטת אברבנאל בגג משופע לאוהל המשכן (שיפוע אוהל), חצר חיצונה פתוחה בלא עזרת נשים, חזית אולם בת 120 אמה בבית ראשון וקני מנורה מעוגלים.',
      citations: ['אברבנאל על שמות כו', 'אברבנאל על מלכים א ו, ג ויחזקאל מ–מח', 'דברי הימים ב ג, ד'],
    },
  },
]

export const PRIMARY_SHITTAH_PRESETS: readonly ShittahPreset[] = SHITTAH_PRESETS.filter((p) => !p.parent)

export function subShittahPresetsOf(parentId: ShittahPresetId): readonly ShittahPreset[] {
  return SHITTAH_PRESETS.filter((p) => p.parent === parentId)
}

export interface ChoiceText {
  label: string
  description: string
  citation: string
}

interface ControlText {
  title: string
  optionA: ChoiceText
  optionB: ChoiceText
  /** Only where three or more opinions are shown. */
  optionC?: ChoiceText
  /** Only where four opinions are shown. */
  optionD?: ChoiceText
}

export type ShittahZoneId =
  | 'scale_mount'
  | 'courts_gates'
  | 'azarah_altar'
  | 'sanctuary'
  | 'vessels_garments'
  | 'second_temple'
  | 'avodah_rites'

export interface ShittahZone {
  readonly id: ShittahZoneId
  readonly en: { readonly title: string; readonly subtitle: string }
  readonly he: { readonly title: string; readonly subtitle: string }
}

export const SHITTAH_ZONES: readonly ShittahZone[] = [
  {
    id: 'scale_mount',
    en: { title: 'Halachic Scale & Har HaBayis', subtitle: 'Amah measure, Temple Mount boundary, and outer court plan' },
    he: { title: 'שיעור האמה והר הבית', subtitle: 'מידת האמה, גבולות ההר ותבנית החצר החיצונה' },
  },
  {
    id: 'courts_gates',
    en: { title: 'Outer Courts, Gates & Galleries', subtitle: 'Ezras Nashim, Ritzpah, gate pillars, chambers, and western Binyan' },
    he: { title: 'החצרות, השערים והלשכות', subtitle: 'עזרת נשים, הרצפה, עמודי השערים, הלשכות והבניין המערבי' },
  },
  {
    id: 'azarah_altar',
    en: { title: 'Azarah & Outer Altar', subtitle: 'Altar ramp direction and Yesod foundation layout' },
    he: { title: 'העזרה והמזבח החיצון', subtitle: 'כיוון כבש המזבח וצורת יסוד המזבח' },
  },
  {
    id: 'sanctuary',
    en: { title: 'Sanctuary (Ulam, Heichal & Devir)', subtitle: 'Doors, Paroches curtains, Devir height, Even HaShtiyah, and Keruvim' },
    he: { title: 'האולם, ההיכל וקודש הקודשים', subtitle: 'דלתות ההיכל, הפרוכת, גובה הדביר, אבן השתייה והכרובים' },
  },
  {
    id: 'vessels_garments',
    en: { title: 'Sacred Vessels & Bigdei Kehunah', subtitle: 'Menorah, Lechem HaPanim, incense altar, placement, Sefer Torah, and Me’il bells' },
    he: { title: 'כלי המקדש ובגדי כהונה', subtitle: 'המנורה, לחם הפנים, מזבח הקטורת, כיוון הכלים, ספר התורה ופעמוני המעיל' },
  },
  {
    id: 'second_temple',
    en: { title: 'Bayis Sheni Architectural Plans', subtitle: 'Lion-shaped outline, Ta’im cells, Ulam Rovadin, and Azarah chambers' },
    he: { title: 'תבנית בית שני', subtitle: 'צורת הארי, שלושים ושמונה התאים, הרובדים ושש הלשכות' },
  },
  {
    id: 'avodah_rites',
    en: { title: 'Avodah & Festival Rites', subtitle: 'Yom Kippur Musaf order, Mikdash shofar, and Sukkos altar circuit' },
    he: { title: 'סדר העבודה והמועדים', subtitle: 'סדר מוסף יום הכיפורים, שופר המקדש והקפות המזבח בסוכות' },
  },
]

export type ShittahControl = {
  [K in keyof ShittahOptions]: {
    key: K
    readonly zone: ShittahZoneId
    /** The first is the default. `shittahChoices` gives the words of each, in the same order. */
    values: readonly [ShittahOptions[K], ShittahOptions[K], ...ShittahOptions[K][]]
    focusAmos: { pos: Vec3; target: Vec3; fov?: number }
    en: ControlText
    he: ControlText
  }
}[keyof ShittahOptions]

/**
 * Other names that a link may use for a value. `rashi_36` is the stored id of Rabbi Dosa's 36 bells, kept so old links
 * still work. Read a link's value through `resolveShittahValue`.
 */
export const SHITTAH_VALUE_ALIASES: { readonly [K in keyof ShittahOptions]?: Readonly<Record<string, ShittahOptions[K]>> } = {
  meilBells: { r_dosa_36: 'rashi_36' },
}

/** The value of `key` that `text` names in a link, by its id or by an alias, or undefined. */
export function resolveShittahValue<K extends keyof ShittahOptions>(key: K, text: string): ShittahOptions[K] | undefined {
  const control = SHITTAH_CONTROLS.find((c) => c.key === key)
  const direct = control?.values.find((v) => String(v) === text) as ShittahOptions[K] | undefined
  if (direct !== undefined) return direct
  const aliases = SHITTAH_VALUE_ALIASES[key] as Readonly<Record<string, ShittahOptions[K]>> | undefined
  return aliases && Object.hasOwn(aliases, text) ? aliases[text] : undefined
}

/** The words for each of `control.values`, in the same order. */
export function shittahChoices(control: ShittahControl, lang: Lang): readonly ChoiceText[] {
  const { optionA, optionB, optionC, optionD } = control[baseLang(lang)]
  const list = [optionA, optionB]
  if (optionC) list.push(optionC)
  if (optionD) list.push(optionD)
  return list
}

/** The words for the reading of this control that `options` holds. */
export function shittahChoice(control: ShittahControl, lang: Lang, options: Readonly<ShittahOptions>): ChoiceText {
  const at = (control.values as readonly unknown[]).indexOf(options[control.key])
  return shittahChoices(control, lang)[at] ?? control[baseLang(lang)].optionA
}

const choice = (label: string, description: string, citation: string): ChoiceText => ({ label, description, citation })

export const SHITTAH_CONTROLS: readonly ShittahControl[] = [
  {
    key: 'lechemShape', zone: 'vessels_garments', values: ['rambam_box', 'rashi_boat'],
    focusAmos: { pos: [-98, 14, -5], target: [-103, 12, -4], fov: 45 },
    en: { title: 'Shape of the showbread', optionA: choice('Open box', 'Rabbi Chanina: like a box open at two sides. Rashi on the Chumash and Rambam explain it this way.', 'Menachos 94b–97a · Rashi on Shemos 25:29 · Rambam, Hilchos Temidin 5:9'), optionB: choice('Rabbi Yochanan · Rocking boat', 'Rabbi Yochanan: like a rocking boat, narrow below and wide above, with two raised ends.', 'Menachos 94b · Rashi there') },
    he: { title: 'צורת לחם הפנים', optionA: choice('תיבה פרוצה', 'רבי חנינא: כמין תיבה פרוצה משתי רוחותיה. כך פירשו רש״י על התורה והרמב״ם.', 'מנחות צד ע״ב–צז ע״א · רש״י על שמות כה, כט · רמב״ם הלכות תמידין ומוספין ה, ט'), optionB: choice('רבי יוחנן · ספינה רוקדת', 'רבי יוחנן: כמין ספינה רוקדת, צרה מלמטה ורחבה מלמעלה, ושני ראשיה גבוהים.', 'מנחות צד ע״ב · רש״י שם') },
  },
  {
    key: 'menorahBranches', zone: 'vessels_garments', values: ['straight', 'curved'],
    focusAmos: { pos: [-104.3, 12.4, 6.1], target: [-99, 11.8, 6.5], fov: 46 },
    en: {
      title: 'Menorah branches',
      optionA: choice('Straight', 'Three pairs rise diagonally to the height of the central lamp.', 'Rashi on Shmos 25:32 · Rambam, Commentary to Menachos 3:7'),
      optionB: choice('Curved', 'Each pair forms an arc on either side of the shaft.', 'Maaseh Choshev, ch. 7 · Ibn Ezra, short commentary on Shmos 25:32, 37'),
    },
    he: {
      title: 'קני המנורה',
      optionA: choice('ישרים', 'שלושה זוגות קנים עולים באלכסון עד גובה הנר האמצעי.', 'רש״י על שמות כה, לב · רמב״ם פירוש המשנה למנחות ג, ז'),
      optionB: choice('מעוגלים', 'כל זוג קנים יוצר קשת משני צדי הקנה האמצעי.', 'מעשה חושב פרק ז · אבן עזרא בפירוש הקצר לשמות כה, לב, לז'),
    },
  },
  {
    key: 'keveshDirection', zone: 'azarah_altar', values: ['south', 'east'],
    focusAmos: { pos: [47, 48, 47], target: [11, 8, 11], fov: 60 },
    en: {
      title: 'Altar ramp',
      optionA: choice('South', 'Ascend from the south and turn right to face east.', 'Mishnah Middos 3:3 · Zevachim 62b · Rashi on Yechezkel 43:17'),
      optionB: choice('East', 'Radak reads the verse as an ascent that faces east and allows that it was a ramp. The Sages read east as the direction of the turn.', 'Yechezkel 43:17 · Radak there · Zevachim 62b'),
    },
    he: {
      title: 'כיוון כבש המזבח',
      optionA: choice('דרום', 'עולים מדרום ופונים לימין, למזרח.', 'משנה מדות ג, ג · בבלי זבחים סב ע״ב · רש״י על יחזקאל מג, יז'),
      optionB: choice('מזרח', 'רד״ק מפרש את ״ומעלתהו פנות קדים״ במעלות הפונות למזרח, ואפשר שהן עשויות ככבש. חז״ל פירשו שמדובר בכיוון הפנייה בראש הכבש.', 'יחזקאל מג, יז · רד״ק שם · בבלי זבחים סב ע״ב'),
    },
  },
  {
    key: 'incenseAltar', zone: 'vessels_garments', values: ['shmos_1x1x2', 'yechezkel_2x2x3'],
    focusAmos: { pos: [-99.6, 13.1, -3.5], target: [-95, 11.6, 0], fov: 46 },
    en: {
      title: 'Incense altar',
      optionA: choice('1 × 1 × 2 amos', 'A square of acacia clad in gold, two amos high.', 'Shmos 30:1–5 · Rambam, Hilchos Beis HaBechirah 3:17'),
      optionB: choice('2 × 2 × 3 amos · Gold-overlaid', 'Yechezkel measures a 2 × 2 × 3 amos wooden-core incense altar wholly overlaid with pure gold. Chagigah 27a explicitly refutes bare exposed wood inside the Heichal, and Radak, Malbim, and Rambam explain that only the interior core is wood beneath full gold plating.', 'Yechezkel 41:22 · Bavli Chagigah 27a · Radak & Malbim on Yechezkel 41:22 · Rambam, Beis HaBechirah 1:18, 3:17 · Berachos 55a'),
    },
    he: {
      title: 'מזבח הקטורת',
      optionA: choice('1 × 1 × 2 אמות', 'מזבח ריבועי מעצי שיטים בציפוי זהב, גובהו שתי אמות.', 'שמות ל, א–ה · רמב״ם הלכות בית הבחירה ג, יז'),
      optionB: choice('2 × 2 × 3 אמות · מצופה זהב', 'יחזקאל מודד מזבח קטורת במידת 2 × 2 × 3 אמות בעל ליבת עץ המצופה כולה זהב טהור. בבלי חגיגה כז ע״א שולל מפורשות עץ חשוף בהיכל (״וכי של עץ היה והלא מצופה זהב היה?״), ורד״ק, מלבי״ם והרמב״ם מבארים שהעץ הוא הליבה הפנימית בלבד מתחת לציפוי הזהב.', 'יחזקאל מא, כב · בבלי חגיגה כז ע״א · רד״ק ומלבי״ם על יחזקאל מא, כב · רמב״ם הלכות בית הבחירה א, יח; ג, יז · בבלי ברכות נה ע״א'),
    },
  },
  {
    key: 'outerCourt', zone: 'scale_mount', values: ['yechezkel_open', 'soreg_chel'],
    focusAmos: { pos: [161, 59, 73], target: [106, 4, 27], fov: 60 },
    en: {
      title: 'Outer court',
      optionA: choice('Open court', 'The pavement extends between the facing gatehouses in the vision.', 'Yechezkel 40:17–19, 23, 27'),
      optionB: choice('Soreg and Chel', 'A lattice ten handbreadths high marks the approach to the ten-amah Chel of the Second Temple.', 'Mishnah Middos 2:3 · Rambam, Hilchos Beis HaBechirah 5:3'),
    },
    he: {
      title: 'החצר החיצונה',
      optionA: choice('חצר פתוחה', 'רצפת החצר נמשכת בין השערים העומדים זה כנגד זה בחזון יחזקאל.', 'יחזקאל מ, יז–יט, כג, כז'),
      optionB: choice('סורג וחיל', 'בבית שני היה גובה הסורג עשרה טפחים ולפנים ממנו חיל ברוחב עשר אמות.', 'משנה מדות ב, ג · רמב״ם הלכות בית הבחירה ה, ג'),
    },
  },
  {
    // The legacy value rashi_36 selects the count reported by Rabbi Dosa. Links may also name it r_dosa_36 (SHITTAH_VALUE_ALIASES).
    key: 'meilBells', zone: 'vessels_garments', values: ['rambam_72', 'rashi_36'],
    focusAmos: { pos: [-94.6, 11.1, 2.4], target: [-93.6, 11, 0], fov: 37 },
    en: {
      title: 'Bells on the Me’il',
      optionA: choice('72 bells', 'Thirty-six bells hang on each side, alternating with pomegranates.', 'Rambam, Hilchos Klei HaMikdash 9:3–4 · Zevachim 88b'),
      optionB: choice('36 bells', 'Rabbi Dosa reports eighteen on each side in the name of Rabbi Yehudah.', 'Zevachim 88b · Shmos 39:25–26'),
    },
    he: {
      title: 'פעמוני המעיל',
      optionA: choice('שבעים ושנים', 'שלושים ושישה פעמונים מכל צד, פעמון ורימון לסירוגין.', 'רמב״ם הלכות כלי המקדש ט, ג–ד · בבלי זבחים פח ע״ב'),
      optionB: choice('שלושים ושישה', 'רבי דוסא בשם רבי יהודה מונה שמונה עשר פעמונים מכל צד.', 'בבלי זבחים פח ע״ב · שמות לט, כה–כו'),
    },
  },
  {
    key: 'harHaBayisScale', zone: 'scale_mount', values: ['amos_500', 'kanim_500'],
    focusAmos: { pos: [1780, 2830, 810], target: [0, 18, 0], fov: 72 },
    en: {
      title: 'Boundary of Har HaBayis',
      optionA: choice('500 amos', 'The square in Middos measures 240 m on a side at the model scale.', 'Mishnah Middos 2:1 · Rambam, Hilchos Beis HaBechirah 5:1 · Radak on Yechezkel 42:16'),
      optionB: choice('500 reeds', 'Reading each reed as six amos gives a boundary of 3,000 amos or 1,440 m per side.', 'Yechezkel 40:5, 42:15–20 · Metzudas David on 42:16 · Malbim on 42:20'),
    },
    he: {
      title: 'גבולות הר הבית',
      optionA: choice('חמש מאות אמות', 'לפי המשנה הר הבית ריבועי ואורך כל צלע לפי קנה המידה שבדגם הוא 240 מ׳.', 'משנה מדות ב, א · רמב״ם הלכות בית הבחירה ה, א · רד״ק על יחזקאל מב, טז'),
      optionB: choice('חמש מאות קנים', 'אם בכל קנה שש אמות, אורך כל צלע הוא 3,000 אמות, שהן 1,440 מ׳.', 'יחזקאל מ, ה וכן מב, טו–כ · מצודת דוד מב, טז · מלבי״ם מב, כ'),
    },
  },
  {
    key: 'altarYesod', zone: 'azarah_altar', values: ['partial', 'all_round'],
    focusAmos: { pos: [31, 12, 27], target: [12, 5.4, 12], fov: 50 },
    en: {
      title: 'Base of the altar',
      optionA: choice('North and west', 'The Yesod runs along the north and west and takes one amah at the corners on the south and east.', 'Mishnah Middos 3:1 · Zevachim 53b'),
      optionB: choice('All around', 'One amah on every side, as Metzudas David allows for the altar in the vision.', 'Yechezkel 43:13, 17 · Metzudas David on 43:17'),
    },
    he: {
      title: 'יסוד המזבח',
      optionA: choice('בצפון ובמערב', 'היסוד מהלך על פני כל הצפון וכל המערב ואוכל אמה אחת בדרום ואמה אחת במזרח.', 'משנה מדות ג, א · בבלי זבחים נג ע״ב'),
      optionB: choice('סביב סביב', 'אמה אחת מכל צד, כאפשרות שמעלה מצודת דוד במזבח שבחזון.', 'יחזקאל מג, יג; מג, יז · מצודת דוד על מג, יז'),
    },
  },
  {
    key: 'ritzpah', zone: 'courts_gates', values: ['on_ground', 'on_columns'],
    focusAmos: { pos: [146, 27, 118], target: [207, 8, 168], fov: 58 },
    en: {
      title: 'Ritzpah before the chambers',
      optionA: choice('On the ground', 'Radak and Malbim describe a stone pavement laid on the ground, with the thirty chambers along it.', 'Yechezkel 40:17–18 · Radak and Malbim there'),
      optionB: choice('On columns', 'An upper pavement on columns surrounds the court like a gallery. Its height and the spacing of its columns are reconstructed.', 'Yechezkel 40:17, 42:6 · Rashi and Metzudas David on 40:17'),
    },
    he: {
      title: 'הרצפה שלפני הלשכות',
      optionA: choice('על הקרקע', 'לפי הרד״ק והמלבי״ם הרצפה היא ריצוף אבנים על הקרקע, ושלושים הלשכות לאורכה.', 'יחזקאל מ, יז–יח · רד״ק ומלבי״ם שם'),
      optionB: choice('על עמודים', 'רצפה עליונה על עמודים מקיפה את החצר כגזוזטרא. גובהה והמרווח שבין העמודים הם שחזור.', 'יחזקאל מ, יז; מב, ו · רש״י ומצודת דוד על מ, יז'),
    },
  },
  {
    key: 'cheruvimFacing', zone: 'sanctuary', values: ['facing_each_other', 'facing_house', 'matzdadi'],
    focusAmos: { pos: [-120.6, 13.1, 0.5], target: [-124, 13.05, 0], fov: 40 },
    en: {
      title: 'Faces of the Keruvim on the Kapores',
      optionA: choice('Facing each other', 'The Keruvim face one another (Shemos 25:20), which Bava Basra 99a teaches reflects a time when Israel fulfills Hashem’s will.', 'Shemos 25:20 · Bava Basra 99a'),
      optionB: choice('Facing the House', 'Both Keruvim turn eastward toward the Heichal (II Divrei HaYamim 3:13) — in Bava Basra 99a, either reflecting a time when Israel does not fulfill Hashem’s will or describing Solomon’s freestanding pair.', 'II Divrei HaYamim 3:13 · Bava Basra 99a'),
      optionC: choice('Angled three-quarter (Onkelos)', 'Onkelos reconciles Shemos 25:20 (“facing one another”) and II Divrei HaYamim 3:13 (“facing the House”) by turning the Keruvim in an angled three-quarter glance, like a disciple taking leave of his master.', 'Bava Basra 99a · Onkelos HaGer'),
    },
    he: {
      title: 'פני הכרובים שעל הכפורת',
      optionA: choice('איש אל אחיו', 'בשעה שישראל עושין רצונו של מקום, פני הכרובים איש אל אחיו (שמות כה, כ).', 'שמות כה, כ · בבלי בבא בתרא צט ע״א'),
      optionB: choice('ופניהם לבית', 'שני הכרובים מפנים את פניהם מזרחה אל ההיכל (דברי הימים ב ג, יג) — בבבא בתרא צט ע״א מבואר הדבר בזמן שאין ישראל עושין רצונו של מקום, או בכרובים של שלמה.', 'דברי הימים ב ג, יג · בבלי בבא בתרא צט ע״א'),
      optionC: choice('מצדדין כתלמיד הנפטר מרבו (אונקלוס)', 'אונקלוס מיישב בין ״ופניהם איש אל אחיו״ (שמות כה, כ) לבין ״ופניהם לבית״ (דברי הימים ב ג, יג): הכרובים מפנים פניהם באלכסון כתלמיד הנפטר מרבו.', 'בבא בתרא צט ע״א · אונקלוס הגר'),
    },
  },
  {
    key: 'paroches', zone: 'sanctuary', values: ['drawn', 'offset'],
    focusAmos: { pos: [-97.5, 15.5, 1.5], target: [-113, 17.5, 0], fov: 66 },
    en: {
      title: 'Entrance to the Kodesh HaKodashim',
      optionA: choice('Curtains drawn apart', 'The two-amah wall of the vision has a doorway six amos wide. Its curtains are shown drawn apart, so that the Aron can be seen.', 'Yechezkel 41:3 · Rashi there'),
      optionB: choice('Two offset curtains', 'In the Second Temple no wall was built in place of the one-amah Amah Traksin. Two curtains hung an amah apart, the outer one folded back on the south and the inner one on the north. The model hangs them on the two faces of the vision’s two-amah wall, as Malbim does.', 'Mishnah Yoma 5:1 · Rambam, Hilchos Beis HaBechirah 4:2 · Tosefos Yom Tov on Middos 4:7 · Malbim on Yechezkel 41:3'),
    },
    he: {
      title: 'הכניסה לקודש הקודשים',
      optionA: choice('פרוכות פתוחות לצדדים', 'בכותל שבחזון, שרוחבו שתי אמות, פתח של שש אמות. הפרוכות מוצגות פתוחות כדי שייראה הארון.', 'יחזקאל מא, ג · רש״י שם'),
      optionB: choice('שתי פרוכות זו כנגד זו', 'בבית שני לא נבנה כותל במקום אמה טרקסין, ותלו שתי פרוכות וביניהן אמה. החיצונה פרופה מן הדרום והפנימית מן הצפון. בדגם הן תלויות משני עברי הכותל שבחזון, שרוחבו שתי אמות, כדברי המלבי״ם.', 'משנה יומא ה, א · רמב״ם הלכות בית הבחירה ד, ב · תוספות יום טוב על מדות ד, ז · מלבי״ם על יחזקאל מא, ג'),
    },
  },
  {
    key: 'devirCeiling', zone: 'sanctuary', values: ['amos_20', 'amos_40'],
    focusAmos: { pos: [-115.2, 13.5, -6.5], target: [-125.5, 31, 1.5], fov: 78 },
    en: {
      title: 'Height of the Kodesh HaKodashim',
      optionA: choice('20 amos', 'Shlomo’s Devir was a cube of twenty amos. Yechezkel gives its length and width and no height.', 'Melachim I 6:20 · Yechezkel 41:4'),
      optionB: choice('40 amos', 'In Middos the whole House has one ceiling, forty amos above its floor.', 'Mishnah Middos 4:6 · Rambam, Hilchos Beis HaBechirah 4:3'),
    },
    he: {
      title: 'גובה קודש הקודשים',
      optionA: choice('עשרים אמה', 'הדביר של שלמה היה עשרים על עשרים על עשרים אמה. יחזקאל מוסר אורך ורוחב ואינו מוסר גובה.', 'מלכים א׳ ו, כ · יחזקאל מא, ד'),
      optionB: choice('ארבעים אמה', 'לפי משנת מדות תקרה אחת לכל הבית, בגובה ארבעים אמה מן הרצפה.', 'משנה מדות ד, ו · רמב״ם הלכות בית הבחירה ד, ג'),
    },
  },
  {
    key: 'westernBuilding', zone: 'courts_gates', values: ['binyan', 'open_yard'],
    focusAmos: { pos: [-262, 92, 128], target: [-176, 8, 6], fov: 60 },
    en: {
      title: 'The Binyan in the west',
      optionA: choice('Separate building (Gra · Tosefos Yom Tov · Abarbanel)', 'Vilna Gaon (Biur HaGra), Tosefos Yom Tov (Tzuras HaBayis §§20–21), and Abarbanel read the 70 × 90 amos Binyan as a distinct western building standing beyond the 20-amah Gizrah.', 'Yechezkel 41:12–15 · Gra on Yechezkel 41:12–15 · Tosefos Yom Tov, Tzuras HaBayis §§20–21 · Abarbanel on Yechezkel 41:12–15'),
      optionB: choice('The House and its cells', 'Rashi, Metzudas David and Malbim read the Binyan as the House itself with its side cells. The court behind it stays open.', 'Rashi, Metzudas David and Malbim on Yechezkel 41:12'),
    },
    he: {
      title: 'הבניין שבמערב',
      optionA: choice('בניין נפרד (הגר״א · תוספות יום טוב · אברבנאל)', 'ביאור הגר״א, תוספות יום טוב (צורת הבית סימנים כ–כא) ואברבנאל מפרשים את הבניין בן שבעים על תשעים האמה כמבנה מערבי נפרד העומד מעבר לגזרה בת עשרים האמה.', 'יחזקאל מא, יב–טו · ביאור הגר״א ליחזקאל מא, יב–טו · תוספות יום טוב, צורת הבית סימנים כ–כא · אברבנאל על יחזקאל מא, יב–טו'),
      optionB: choice('הבית ותאיו', 'רש״י, מצודת דוד ומלבי״ם מפרשים את הבניין כבית עצמו עם תאיו. החצר שמאחוריו פתוחה.', 'רש״י, מצודת דוד ומלבי״ם על יחזקאל מא, יב'),
    },
  },
  {
    key: 'ezrasNashim', zone: 'courts_gates', values: ['omitted', 'included'],
    focusAmos: { pos: [216, 44, 74], target: [136, 3, 0], fov: 56 },
    en: {
      title: 'Ezras Nashim (Women’s Court)',
      optionA: choice(
        'Yechezkel’s open Outer Court',
        'Yechezkel specifies only the 100 × 100 Azarah and the thirty outer chambers along the Ritzpah, without a separate Ezras Nashim enclosure.',
        'Yechezkel 40:17–47 · Rashi on Yechezkel 40:17 · Rambam, Hilchos Beis HaBechirah 1:4',
      ),
      optionB: choice(
        'Ezras Nashim · 4 Chambers & 15 Steps',
        'Enclosed eastern court with four unroofed corner Lishkos (Nazirites, Wood, Metzora’im, Oils), elevated balcony, and fifteen semicircular Levitical steps ascending to Nikanor Gate. This is a schematic adaptation to fit the court of Yechezkel’s vision: 86 × 135 amos with chambers of 22 × 22, where Middos gives 135 × 135 and 40 × 40.',
        'Mishnah Middos 2:5–6 · Rambam, Hilchos Beis HaBechirah 5:7–9 · Likkutei Sichos Vol. 18',
      ),
    },
    he: {
      title: 'עזרת נשים וט״ו המעלות',
      optionA: choice(
        'חצר חיצונה פתוחה כיחזקאל',
        'בנבואת יחזקאל מפורשות העזרה והלשכות שברצפה החיצונה בלא מחיצת עזרת נשים נפרדת.',
        'יחזקאל מ, יז–מז · רש״י על יחזקאל מ, יז · רמב״ם הלכות בית הבחירה א, ד',
      ),
      optionB: choice(
        'עזרת נשים · ד׳ לשכות וט״ו מעלות',
        'חצר מוקפת חומה במזרח העזרה ובה ארבע לשכות בלא תקרה, גזוזטרה וחמש עשרה מעלות עגולות כחצי גורן העולות לשער המזרחי. זו התאמה סכמטית לחצר שבחזון יחזקאל: 86 על 135 אמה ולשכות של 22 על 22, ואילו במשנה 135 על 135 ולשכות של 40 על 40.',
        'משנה מדות ב, ה–ו · רמב״ם הלכות בית הבחירה ה, ז–ט · ליקוטי שיחות חלק יח',
      ),
    },
  },
  {
    key: 'amahStandard', zone: 'scale_mount', values: ['rav_chaim_naeh', 'rav_moshe_54', 'chazon_ish'],
    focusAmos: { pos: [150, 74, 112], target: [-30, 18, 0], fov: 60 },
    en: {
      title: 'Length of the amah',
      optionA: choice('Rav Chaim Naeh (48 cm)', 'An amah of 48 cm. The thickness of the walls, the height of the rooms and every vessel follow it.', 'Rav Chaim Naeh, Shiurei Torah'),
      optionB: choice('Rav Moshe Feinstein (54 cm)', 'An amah of 21.25 inches (approx. 54 cm, an exact 9/8 ratio to 48 cm), making every measure of the Mikdash one eighth longer while present-day walls, scale figures and eye height stay in metres.', 'Rav Moshe Feinstein, Iggeros Moshe O.C. I:136 & Y.D. III:66'),
      optionC: choice('Chazon Ish (57.6 cm)', 'An amah of 57.6 cm makes every measure of the Mikdash one fifth longer. The walls and the city of today, the scale figures and the height of your eyes stay in metres.', 'Chazon Ish, Shiurin shel Torah'),
    },
    he: {
      title: 'שיעור האמה',
      optionA: choice('שיעור רבי חיים נאה (48 ס״מ)', 'אמה בת 48 ס״מ. עובי הכתלים, גובה החללים וכל הכלים נמדדים לפיה.', 'הרב חיים נאה, שיעורי תורה'),
      optionB: choice('הגר״מ פיינשטיין (54 ס״מ)', 'אמה בת 54 ס״מ (כ־21.25 אינץ׳, יחס מדויק של 9/8 משיעור 48 ס״מ) מאריכה כל מידה במקדש בשמינית. הכתלים והעיר של ימינו, דמויות קנה המידה וגובה העיניים נשארים במטרים.', 'הרב משה פיינשטיין, אגרות משה או״ח ח״א סי׳ קלו ויו״ד ח״ג סי׳ סו'),
      optionC: choice('שיעור חזון איש (57.6 ס״מ)', 'אמה בת 57.6 ס״מ מאריכה כל מידה במקדש בחמישית. הכתלים והעיר של ימינו, דמויות קנה המידה וגובה העיניים נשארים במטרים.', 'חזון איש, שיעורין של תורה'),
    },
  },
  {
    key: 'vesselOrientation', zone: 'vessels_garments', values: ['rambam_mixed', 'east_west', 'north_south'],
    focusAmos: { pos: [-111.2, 16.6, 0], target: [-98, 10.6, 0], fov: 66 },
    en: {
      title: 'Direction of the Menorah and the Shulchan',
      optionA: choice('Rambam · Menorah N–S, Shulchan E–W', 'The lamps face the width of the House, between north and south. The length of the Shulchan follows the length of the House.', 'Rambam, Hilchos Beis HaBechirah 3:12 · Menachos 98b'),
      optionB: choice('Rabbi · East–West', 'Both stand along the length of the House. Rabbi learns the table from the Menorah, whose western lamp burns before Hashem.', 'Menachos 98b'),
      optionC: choice('R’ Elazar b’R’ Shimon · North–South', 'Both stand across the width of the House, from north to south.', 'Menachos 98b–99a'),
    },
    he: {
      title: 'כיוון המנורה והשולחן',
      optionA: choice('רמב״ם · מנורה צפון ודרום, שולחן מזרח ומערב', 'נרות המנורה כנגד רוחב הבית, בין הצפון ובין הדרום. אורך השולחן לאורך הבית.', 'רמב״ם הלכות בית הבחירה ג, יב · בבלי מנחות צח ע״ב'),
      optionB: choice('רבי · מזרח ומערב', 'שניהם עומדים לאורך הבית. רבי למד את השולחן מן המנורה, שנר מערבי שלה לפני ה׳.', 'בבלי מנחות צח ע״ב'),
      optionC: choice('רבי אלעזר ברבי שמעון · צפון ודרום', 'שניהם עומדים לרוחב הבית, מצפון לדרום.', 'בבלי מנחות צח ע״ב–צט ע״א'),
    },
  },
  {
    key: 'seferTorahPosition', zone: 'vessels_garments', values: ['inside_rmeir', 'outside_ryehudah'],
    focusAmos: { pos: [-119.7, 12.9, 1.9], target: [-123.1, 11, 0], fov: 44 },
    en: {
      title: 'Place of the Sefer Torah by the Aron',
      optionA: choice('Rabbi Meir · Inside Aron (6-tefach amah)', 'The Aron is measured in amos of six handbreadths, which leaves room for the Sefer Torah inside, beside the Luchos.', 'Bava Basra 14a · Keilim 17:9–10'),
      optionB: choice('Rabbi Yehudah · External Shelf (5-tefach amah)', 'Vessels are measured in amos of five handbreadths, so the Luchos fill the Aron. The Sefer Torah lies on a ledge that projects from it. The model adds the ledge and keeps the Aron at its drawn size. The side and the form of the ledge are reconstructed.', 'Bava Basra 14a–b · Keilim 17:10 · Devarim 31:26'),
    },
    he: {
      title: 'מקום ספר התורה אצל הארון',
      optionA: choice('רבי מאיר · בתוך הארון (אמה בת שישה טפחים)', 'הארון נמדד באמה בת שישה טפחים, ונשאר בו מקום לספר התורה בצד הלוחות.', 'בבלי בבא בתרא יד ע״א · משנה כלים יז, ט–י'),
      optionB: choice('רבי יהודה · על מדף מבחוץ (אמה בת חמישה טפחים)', 'הכלים נמדדים באמה בת חמישה טפחים, והלוחות ממלאים את הארון. ספר התורה מונח על דף היוצא ממנו. בדגם נוסף המדף, והארון נשאר במידתו. צד המדף וצורתו הם שחזור.', 'בבלי בבא בתרא יד ע״א–ע״ב · משנה כלים יז, י · דברים לא, כו'),
    },
  },
  {
    key: 'thirdTempleCheruvim', zone: 'sanctuary', values: ['included', 'omitted'],
    focusAmos: { pos: [-115.4, 14.4, 0.6], target: [-126, 15.2, 0], fov: 72 },
    en: {
      title: 'Standing Keruvim in the Kodesh HaKodashim',
      optionA: choice('Included (Solomon Precedent)', 'Two Keruvim of olive wood cased in gold, ten amos high, stand over the Aron as Shlomo made them. Yechezkel does not mention them for the future House.', 'Melachim I 6:23–28'),
      optionB: choice('Omitted (Yechezkel Wall Carvings Only)', 'Yechezkel describes only the Keruvim and palms carved on the walls. Those on the Kapores stay in their place.', 'Yechezkel 41:18–20'),
    },
    he: {
      title: 'הכרובים העומדים בקודש הקודשים',
      optionA: choice('כלולים (כבית ראשון)', 'שני כרובי עצי שמן מצופים זהב, גובהם עשר אמות, עומדים מעל הארון כמעשה שלמה. יחזקאל אינו מזכיר אותם בבית העתיד.', 'מלכים א׳ ו, כג–כח'),
      optionB: choice('ללא כרובים עומדים (כיחזקאל מ״א)', 'יחזקאל מתאר רק את הכרובים והתמרים החקוקים בכתלים. הכרובים שעל הכפורת נשארים במקומם.', 'יחזקאל מא, יח–כ'),
    },
  },
  {
    key: 'heichalDoors', zone: 'sanctuary', values: ['tanna_kamma', 'rabbi_yehudah'],
    focusAmos: { pos: [-61, 15, -2.4], target: [-69.5, 14, 5], fov: 62 },
    en: {
      title: 'Doors of the Heichal',
      optionA: choice('Tanna Kamma · four leaves', 'Four leaves of five amos. The outer pair opens into the doorway and covers five of the six amos of the wall’s thickness. The inner pair opens into the House and covers the wall behind it, which was left without gold. The Rambam rules this way.', 'Mishnah Middos 4:1 · Rambam, Commentary to Middos 4:1 · Rambam, Hilchos Beis HaBechirah 4:7'),
      optionB: choice('R’ Yehudah · folding Artzmita', 'All the doors stand within the doorway, and each folds in two: eight half-leaves of two and a half amos. Two folded doors of 2½ amos and a post of half an amah at each end fill the six amos of the wall. The Rambam explains that this view rests on Yechezkel’s “two turning leaves” for each door.', 'Mishnah Middos 4:1 · Rambam, Commentary to Middos 4:1 · Yechezkel 41:24'),
    },
    he: {
      title: 'דלתות ההיכל',
      optionA: choice('תנא קמא · ארבע דלתות', 'ארבע דלתות בנות חמש אמות. החיצונות נפתחות לתוך הפתח ומכסות חמש משש אמות עוביו של הכותל, והפנימיות נפתחות לתוך הבית ומכסות את הכותל שאחריהן, שלא היה טוח בזהב. כן פסק הרמב״ם.', 'משנה מדות ד, א · רמב״ם פירוש המשנה למדות ד, א · רמב״ם הלכות בית הבחירה ד, ז'),
      optionB: choice('רבי יהודה · כמין איצטרמיטה', 'כל הדלתות עומדות בתוך הפתח, וכל אחת נקפלת לשתיים: שמונה חצאי דלתות בני שתי אמות ומחצה. שתי דלתות מקופלות בנות שתי אמות ומחצה וחצי אמה מזוזה מכאן ומכאן ממלאות את שש אמות הכותל. לפי פירוש הרמב״ם הדברים נסמכים על ״שתים מוסבות דלתות״ שבנבואת יחזקאל.', 'משנה מדות ד, א · רמב״ם פירוש המשנה למדות ד, א · יחזקאל מא, כד'),
    },
  },
  {
    key: 'lionFootprint', zone: 'second_temple', values: ['stepped', 'rambam_taper'],
    focusAmos: { pos: [-1, 147, 144], target: [-96, 60, 0], fov: 55 },
    en: {
      title: 'Lion-shaped plan of the Second House',
      optionA: choice('Stepped · 100 and 70 amos', 'The Ulam is 100 amos wide and projects fifteen amos on each side beyond a House of 70 amos, as the Rosh and Tiferes Yisrael read it.', 'Mishnah Middos 4:7 · Rosh and Tiferes Yisrael there'),
      optionB: choice('Rambam · gradual taper', 'The long walls lean in little by little toward the west, so the House is 100 amos wide in the east and narrower behind. The Rambam gives no number for the western width. The 94 amos in the model are a reconstruction: the narrowest width that still holds the rooms and walls he counts.', 'Rambam, Commentary to Middos 4:7 · Rambam, Hilchos Beis HaBechirah 4:5, 4:9'),
    },
    he: {
      title: 'צורת הארי של בית שני',
      optionA: choice('מדורג · מאה ושבעים אמה', 'רוחב האולם מאה אמה, והוא עודף חמש עשרה אמה מכל צד על ההיכל שרוחבו שבעים אמה, כפירוש הרא״ש ותפארת ישראל.', 'משנה מדות ד, ז · הרא״ש ותפארת ישראל שם'),
      optionB: choice('רמב״ם · היצרות הדרגתית', 'הכתלים הארוכים נוטים מעט מעט פנימה לצד מערב, והבית רחב מאה אמה במזרח וצר מאחוריו. הרמב״ם אינו נותן מספר לרוחב המערבי. 94 האמות שבדגם הן שחזור: הרוחב הקטן ביותר שמכיל את החדרים והכתלים שמנה.', 'רמב״ם פירוש המשנה למדות ד, ז · רמב״ם הלכות בית הבחירה ד, ה; ד, ט'),
    },
  },
  {
    key: 'sheniChambersOrder', zone: 'second_temple', values: ['middos', 'rambam'],
    focusAmos: { pos: [60, 150, 0], target: [-60, 20, 0], fov: 60 },
    en: {
      title: 'Six chambers of the Azarah in the Second House',
      optionA: choice('Middos · HaGazis in the south', 'HaMelach, HaParvah and HaMedichin stand in the north. HaEtz, HaGolah and HaGazis stand in the south.', 'Mishnah Middos 5:3–4'),
      optionB: choice('Rambam · HaGazis in the north', 'The Rambam reverses the sides: HaGazis, HaGolah and HaEtz stand in the north toward the east, and HaMelach, HaParvah and HaMedichin in the south. The Sanhedrin sits in the western half of HaGazis, which is unconsecrated.', 'Rambam, Hilchos Beis HaBechirah 5:17 · Rambam, Commentary to Middos 5:3'),
    },
    he: {
      title: 'שש לשכות העזרה בבית שני',
      optionA: choice('משנת מדות · לשכת הגזית בדרום', 'לשכת המלח, לשכת הפרווה ולשכת המדיחין בצפון. לשכת העץ, לשכת הגולה ולשכת הגזית בדרום.', 'משנה מדות ה, ג–ד'),
      optionB: choice('רמב״ם · לשכת הגזית בצפון', 'הרמב״ם מחליף את הצדדים: לשכת הגזית, לשכת הגולה ולשכת העץ בצפון לצד מזרח, ולשכת המלח, לשכת הפרווה ולשכת המדיחין בדרום. הסנהדרין יושבת בחציה המערבי של לשכת הגזית, שהוא חול.', 'רמב״ם הלכות בית הבחירה ה, יז · רמב״ם פירוש המשנה למדות ה, ג'),
    },
  },
  {
    key: 'ulamRovadin', zone: 'second_temple', values: ['stair_landings', 'rambam_wall_bands', 'tyt_four_flights', 'r_yehudah_five'],
    focusAmos: { pos: [-24, 46, 34], target: [-51, 34, 0], fov: 66 },
    en: {
      title: 'The Rovadin of the Ulam in the Second House',
      optionA: choice('Bartenura & Rosh · 3 flights (19 amos)', 'Nine one-amah treads and three broad landings of 3, 3 and 4 amos run nineteen amos across the 22-amah Bein HaUlam LaMizbeach.', 'Mishnah Middos 3:6 · Bartenura · Rosh'),
      optionB: choice('Rambam · uniform steps & wall bands (12 amos)', 'All twelve steps are one amah deep (12-amah run). The Rovadin are horizontal bands projecting from the Ulam walls: one plain amah and a band of three, by turns to the top band of four. Projection depth is reconstructed.', 'Rambam, Commentary to Middos 3:6 · Rambam, Hilchos Beis HaBechirah 4:9, 6:4'),
      optionC: choice('Tosefos Yom Tov & Tiferes Yisrael · 4 flights (21 amos)', 'Reads "amah, amah, and a 3-amah landing" strictly as two narrow treads plus one landing across four flights (3, 3, 3 and 4 amos), running 21 amos and leaving one amah before the Mizbeach.', 'Tosefos Yom Tov & Tiferes Yisrael on Middos 3:6'),
      optionD: choice('R’ Yehudah · 5-amah top landing (22 amos)', 'R’ Yehudah holds the uppermost landing is five amos wide instead of four, giving four flights of 3, 3, 3 and 5 amos that fill the full 22 amos between the Mizbeach and the Ulam.', 'Mishnah Middos 3:6 (R’ Yehudah)'),
    },
    he: {
      title: 'הרובדים ומעלות האולם בבית שני',
      optionA: choice('ברטנורא ורא״ש · שלוש שורות (19 אמה)', 'תשעה שלחים בני אמה ושלושה רובדים רחבים של שלוש, שלוש וארבע אמות — סך הכול תשע עשרה אמה בתוך עשרים ושתיים האמות שבין האולם למזבח.', 'משנה מדות ג, ו · ברטנורא · רא״ש'),
      optionB: choice('רמב״ם · מעלות שוות ורובדים בכותל (12 אמה)', 'שתים עשרה המעלות שוות, רום כל אחת חצי אמה ושלחה אמה. הרובדים הם פסים הבולטים מכותלי האולם: אמה חלקה ורובד של שלוש אמות, וחוזר חלילה עד למעלה, והרובד העליון ארבע אמות. שיעור הבליטה הוא שחזור.', 'רמב״ם פירוש המשנה למדות ג, ו · רמב״ם הלכות בית הבחירה ד, ט; ו, ד'),
      optionC: choice('תוספות יום טוב ותפארת ישראל · ארבע שורות (21 אמה)', 'מפרשים «אמה ואמה ורובד שלוש» כפשוטו: שתי מעלות של אמה ורובד בכל שורה בארבע שורות (שלוש, שלוש, שלוש וארבע אמות) — סך הכול עשרים ואחת אמה, ונותרת אמה אחת לפני המזבח.', 'תוספות יום טוב ותפארת ישראל על מדות ג, ו'),
      optionD: choice('רבי יהודה · רובד עליון של חמש אמות (22 אמה)', 'רבי יהודה אומר שהעליונה «אמה ואמה ורובד חמש» — ארבע שורות עם רובדים של שלוש, שלוש, שלוש וחמש אמות הממלאות את כל עשרים ושתיים האמות שבין האולם למזבח.', 'משנה מדות ג, ו (רבי יהודה)'),
    },
  },
  {
    key: 'gateEilim', zone: 'courts_gates', values: ['gatehouse', 'sixty_amos'],
    focusAmos: { pos: [150, 10, 22], target: [104, 26, 0], fov: 70 },
    en: {
      title: 'Pillars of the gates',
      optionA: choice('Within the gatehouse (Rashi · Radak · Metzudas David)', 'Following Rashi, Radak, and Metzudas David on Yechezkel 40:14, the posts (eilim) of each gate are structural jambs/pilasters framed within the gatehouse up to its 25-amah roof, while the sixty amos of the verse measure the flanking court/wall span rather than freestanding 60-amah pillars.', 'Yechezkel 40:9, 14, 16, 21 · Rashi, Radak, and Metzudas David on Yechezkel 40:14'),
      optionB: choice('Sixty amos high', 'Two pillars, two amos thick and sixty high, with palms on them, stand at the ends of the Ulam of every gate. The outer gates have their Ulam inside and the inner gates outside, so the pairs face each other across the court. Ramchal makes the gates fifty amos high. The model keeps its lower gatehouses.', 'Yechezkel 40:9, 14, 16 · Ramchal, Mishkanei Elyon 1:4, 2:2'),
    },
    he: {
      title: 'עמודי השערים',
      optionA: choice('בתוך בית השער (רש״י · רד״ק · מצודת דוד)', 'לפי רש״י, רד״ק ומצודת דוד על יחזקאל מ, יד, אילי השער הם האומנות המשולבות בחזית בית השער עד גגו (עשרים וחמש אמה מרצפתו), ואילו שישים האמה שבפסוק מוסבות על היקף החצר או הכותל ולא על עמודים עצמאיים.', 'יחזקאל מ, ט; מ, יד; מ, טז; מ, כא · רש״י, רד״ק ומצודת דוד על יחזקאל מ, יד'),
      optionB: choice('שישים אמה', 'שני עמודים, עוביים שתי אמות וגובהם שישים, ועליהם דקלים, עומדים בקצות האולם של כל שער. אולמות השערים החיצונים מבפנים ואולמות הפנימיים מבחוץ, והעמודים עומדים זה מול זה משני צדי החצר. לפי הרמח״ל גובה השערים חמישים אמה. בדגם נשארו בתי השער הנמוכים.', 'יחזקאל מ, ט; מ, יד; מ, טז · רמח״ל, משכני עליון א, ד; ב, ב'),
    },
  },
  {
    key: 'lishkosHakodesh', zone: 'courts_gates', values: ['two_rows', 'ramchal_pillars', 'malbim_stepped_setbacks'],
    focusAmos: { pos: [-18, 46, -152], target: [-100, 9, -80], fov: 56 },
    en: {
      title: 'Chambers beside the House',
      optionA: choice('Two rows and a walk', 'A row of a hundred amos and a row of fifty stand on each side of a ten-amah walk. The upper storeys step back behind open galleries.', 'Yechezkel 42:1–8'),
      optionB: choice('Ramchal · one block on pillars', 'One block of 100 × 50 amos on each side, three storeys high, five amos from Beis HaChalifos. Three pillars stand in the thickness of each long wall, one at each end and one in the middle, and carry the narrower top storey. He calls these pillars Atikim. The cooking place of the Kohanim is in the north only. The heights, the setback and the size of the pillars are reconstructed.', 'Yechezkel 42:3, 5–6 · Ramchal, Mishkanei Elyon 1:8–10'),
      optionC: choice('Malbim & Gra · Pillarless stepped setbacks', 'Malbim and the Vilna Gaon read Yechezkel 42:1–6 as three-storey pillarless stepped setbacks cantilevered atop the lower chamber roofs without outer colonnade pillars (contrasting with Metzudas David’s terraced rows and Ramchal’s Atikim pillars).', 'Yechezkel 42:1–6 · Malbim on Yechezkel 42:1–6 · Bi’ur HaGra on Yechezkel 42:5–6'),
    },
    he: {
      title: 'הלשכות שבצדי הבית',
      optionA: choice('שתי שורות ומהלך', 'שורה של מאה אמה ושורה של חמישים משני צדי מהלך של עשר אמות. הקומות העליונות נסוגות וגזוזטראות פתוחות לפניהן.', 'יחזקאל מב, א–ח'),
      optionB: choice('רמח״ל · בניין אחד על עמודים', 'בכל צד בניין אחד של מאה על חמישים אמה, בן שלוש קומות, במרחק חמש אמות מבית החליפות. בעובי כל כותל ארוך שלושה עמודים, אחד בכל קצה ואחד באמצע, ועליהם נסמכת הקומה העליונה הצרה. אלה האתיקים לדבריו. מקום הבישול לכהנים בצפון בלבד. הגבהים, שיעור הנסיגה ומידת העמודים הם שחזור.', 'יחזקאל מב, ג; מב, ה–ו · רמח״ל, משכני עליון א, ח–י'),
      optionC: choice('מלבי״ם והגר״א · שלוש קומות נסוגות בלא עמודים', 'המלבי״ם וביאור הגר״א מפרשים ביחזקאל מב, א–ו שלוש קומות נסוגות זו על גבי גגות התחתונות בלא עמודי חוץ (שלא כטורי מצודת דוד ושלא כעמודי האתיקים של הרמח״ל).', 'יחזקאל מב, א–ו · מלבי״ם על יחזקאל מב, א–ו · ביאור הגר״א ליחזקאל מב, ה–ו'),
    },
  },
  {
    key: 'evenHashtiyah', zone: 'sanctuary', values: ['center', 'rambam_west'],
    focusAmos: { pos: [-118.8, 13.6, 2.8], target: [-126.5, 11.4, 0], fov: 58 },
    en: {
      title: 'Place of the Even HaShtiyah and Aron',
      optionA: choice('Center of the Kodesh HaKodashim', 'Places the Foundation Stone, the Aron, the jar of manna and the staff of Aharon at the center of the twenty-amah Devir.', 'Yoma 5:2, 53b · I Melachim 6:20'),
      optionB: choice('Rambam · West of the Kodesh HaKodashim', 'Rambam states that the stone stood “in its western part” without giving a numeric distance. The model reconstructs a shift of five amos west of center, moving the Aron, Solomon’s Cheruvim, the jar and the staff with it while stretching the poles to press the Paroches.', 'Rambam, Hilchos Beis HaBechirah 4:1 · Yoma 54a'),
    },
    he: {
      title: 'מקום אבן השתייה והארון',
      optionA: choice('במרכז קודש הקודשים', 'אבן השתייה, הארון, צנצנת המן ומטה אהרון מוצבים במרכז חלל הדביר שרוחבו עשרים אמה.', 'משנה יומא ה, ב; בבלי יומא נג ע״ב · מלכים א׳ ו, כ'),
      optionB: choice('רמב״ם · במערב קודש הקודשים', 'הרמב״ם כותב שהאבן הייתה במערבו של קודש הקודשים בלי לציין מרחק מספרי. בדגם שוחזרה הזזה של חמש אמות מערבה מן המרכז, ויחד עמה נעים הארון, כרובי שלמה, הצנצנת והמטה, והבדים נמתחים עד הפרוכת.', 'רמב״ם הלכות בית הבחירה ד, א · בבלי יומא נד ע״א'),
    },
  },
  {
    key: 'taimPlan', zone: 'second_temple', values: ['row_cells', 'rambam_nested'],
    focusAmos: { pos: [-78, 92, -62], target: [-106, 36, -24], fov: 56 },
    en: {
      title: 'Plan of the thirty-eight Ta’im in Bayis Sheni',
      optionA: choice('Row of chambers along the House', 'Five rooms run east to west between solid masonry walls, with the five-door chamber on the ground storey.', 'Mishnah Middos 4:3–4'),
      optionB: choice('Rambam · nested parallel spaces & Yetzi’im', 'Five nested parallel spaces per side (6 / 6 / 5 / 3 / 5 = 25 amos) plus three western tiers (3 + 3 + 2 = 8), totalling thirty-eight Ta’im, with the five-door cell on the middle storey above the Mesibah and exterior galleries of 5, 6 and 7 amos. Automatically pairs with Rambam’s tapered lion plan. Wall thickness of 0.8 amah and the passage at x = -100 are reconstructed.', 'Rambam, Hilchos Beis HaBechirah 4:4–6, 4:9–11 · Commentary to Middos 4:2–4'),
    },
    he: {
      title: 'מבנה שלושים ושמונה התאים בבית שני',
      optionA: choice('טור חדרים לאורך הבית', 'חמישה חדרים סדורים ממזרח למערב בין כתלים אטומים, ותא חמש הדלתות נמצא בקומה התחתונה.', 'משנה מדות ד, ג–ד'),
      optionB: choice('רמב״ם · תאים מקבילים ויציעים', 'חמישה חללים מקבילים מכל צד (6, 6, 5, 3 ו־5 אמות) ועוד שלושה טורים במערב (3, 3 ו־2), סך הכול שלושים ושמונה תאים. תא חמש הדלתות עולה לקומה האמצעית שמעל המסיבה, ובחוץ נבנים יציעים ברוחב חמש, שש ושבע אמות. נבחר יחד עם תבנית ההיצרות של הרמב״ם. עובי המחיצות ושער הפשפש הם שחזור.', 'רמב״ם הלכות בית הבחירה ד, ד–ו; ד, ט–יא · פירוש המשנה למדות ד, ב–ד'),
    },
  },
  {
    key: 'kohenHedyotAvnet', zone: 'vessels_garments', values: ['rambam_shaatnez', 'rashi_linen'],
    focusAmos: { pos: [-94.6, 12.2, 2.4], target: [-93.6, 11.8, 0], fov: 38 },
    en: {
      title: 'Sash (Avnet) of the Kohen Hedyot',
      optionA: choice('Rambam · Sha’atnez (wool & linen)', 'The ordinary Kohen’s avnet is woven of wool dyed Techeiles, Argaman, and Tola’as Shani blended with white linen, identical to the Kohen Gadol’s sash.', 'Rambam, Hilchos Klei HaMikdash 8:1–2 · Yoma 12b'),
      optionB: choice('Rashi & Ra’avad · Pure linen', 'The Kohen Hedyot wears a white linen sash with no dyed wool; only the Kohen Gadol’s avnet contains sha’atnez (kilayim).', 'Rashi on Yoma 12b & Shmos 28:40 · Ra’avad on Hilchos Klei HaMikdash 8:1'),
    },
    he: {
      title: 'אבנט כהן הדיוט',
      optionA: choice('רמב״ם · שעטנז (צמר ופשתן)', 'אבנט כהן הדיוט ארוג צמר תכלת, ארגמן ותולעת שני עם שש משזר, כאבנט הכהן הגדול.', 'רמב״ם הלכות כלי המקדש ח, א–ב · בבלי יומא יב ע״ב'),
      optionB: choice('רש״י וראב״ד · בוץ לבן בלבד', 'אבנט כהן הדיוט עשוי פשתן לבן בלא צמר צבוע, ורק אבנט הכהן הגדול הוא כלאים.', 'רש״י על יומא יב ע״ב ועל שמות כח, מ · ראב״ד על הלכות כלי המקדש ח, א'),
    },
  },
  {
    key: 'meilCut', zone: 'vessels_garments', values: ['rambam_split', 'raavad_unsplit'],
    focusAmos: { pos: [-94.6, 11.4, 2.4], target: [-93.6, 11.2, 0], fov: 38 },
    en: {
      title: 'Cut of the Me’il',
      optionA: choice('Rambam · Split into two panels', 'The Me’il has no sleeves and divides into two panels (shnei kenafayim) from the neck down, joined only around the neck. Ramban also gives it two panels, but he opens it down the front. On the hem, Rashi hangs each bell between two pomegranates, as the model shows, while Ramban places the bells inside the hollow pomegranates.', 'Rambam, Hilchos Klei HaMikdash 9:3–4 · Rashi on Shemos 28:33 · Ramban on Shemos 28:31'),
      optionB: choice('Ra’avad · Unsplit robe', 'Ra’avad asks what source Rambam has for dividing the robe. Here it is whole on every side, like the shirt-shaped garment that Rashi describes. The bells stay between the pomegranates, as Rashi explains.', 'Ra’avad on Hilchos Klei HaMikdash 9:3 · Rashi on Shemos 28:4, 28:33'),
    },
    he: {
      title: 'גזרת המעיל',
      optionA: choice('רמב״ם · חלוק לשתי כנפיים', 'אין למעיל בית יד, והוא נחלק לשתי כנפיים מסוף הגרון עד למטה ומחובר רק כנגד הגרון. גם לרמב״ן יש לו שתי כנפיים, אלא שהוא פתוח מלפניו. בשוליו, לפי רש״י כל פעמון תלוי בין שני רימונים, וכך מוצג בדגם. לפי הרמב״ן הפעמונים טמונים בתוך הרימונים החלולים.', 'רמב״ם הלכות כלי המקדש ט, ג–ד · רש״י על שמות כח, לג · רמב״ן על שמות כח, לא'),
      optionB: choice('ראב״ד · מעיל שלם', 'הראב״ד שואל על חלוקת המעיל ברמב״ם: ״וגם זו מנין לו״. כאן המעיל שלם מכל צדדיו, כמין חלוק כדברי רש״י. הפעמונים נשארים בין הרימונים, כפירוש רש״י.', 'ראב״ד על הלכות כלי המקדש ט, ג · רש״י על שמות כח, ד; כח, לג'),
    },
  },
  {
    key: 'tzitzLines', zone: 'vessels_garments', values: ['two_lines', 'one_line'],
    focusAmos: { pos: [-94.5, 13.0, 1.3], target: [-93.6, 12.9, 0], fov: 32 },
    en: {
      title: 'Inscription lines on the Tzitz',
      optionA: choice('Rambam · Two lines, “LaHashem” above “Kodesh”', 'The gold plate is two fingers wide and reaches from ear to ear. Rambam rules that it is written on two lines, “Kodesh” below and “LaHashem” above. If it was written on one line it is valid, and at times it was written so.', 'Shabbos 63b · Sukkah 5a · Rambam, Hilchos Klei HaMikdash 9:1'),
      optionB: choice('Rabbi Eliezer b’R’ Yosi · One line, “Kodesh LaHashem”', 'Rabbi Eliezer b’R’ Yosi testified that he saw the Tzitz in Rome, with “Kodesh LaHashem” written on one line.', 'Shabbos 63b · Sukkah 5a · Shemos 28:36'),
    },
    he: {
      title: 'שורות הכתב שעל הציץ',
      optionA: choice('רמב״ם · שתי שיטין, ״לה׳״ למעלה מ״קודש״', 'טס הזהב רחב שתי אצבעות ומקיף מאוזן לאוזן. הרמב״ם פוסק שכותבים עליו בשתי שיטין, ״קודש״ מלמטה ו״לה׳״ מלמעלה. אם כתבוהו בשיטה אחת כשר, ופעמים כתבוהו כך.', 'בבלי שבת סג ע״ב · בבלי סוכה ה ע״א · רמב״ם הלכות כלי המקדש ט, א'),
      optionB: choice('רבי אליעזר ברבי יוסי · שיטה אחת, ״קודש לה׳״', 'רבי אליעזר ברבי יוסי העיד שראה את הציץ ברומי, וכתוב עליו ״קודש לה׳״ בשיטה אחת.', 'בבלי שבת סג ע״ב · בבלי סוכה ה ע״א · שמות כח, לו'),
    },
  },
  {
    // Legacy option key rashi_54 selects Rabbi Yehudah’s all-six-tefach-amah altar height (Keilim 17:10; Menachos 97a–98a).
    key: 'outerAltarHeight', zone: 'azarah_altar', values: ['rambam_58', 'rashi_54'],
    focusAmos: { pos: [34, 17, 28], target: [4, 11.5, 4], fov: 50 },
    en: {
      title: 'Height of the Outer Altar',
      optionA: choice('Rabbi Meir & Rambam · 53 tefachim to the hearth, 58 with horns', 'Following Rabbi Meir (Mishnah Keilim 17:10; Menachos 97a–98a) and the Rambam, the altar is ten amos high, with five-tefach amos for the Yesod and horns: Yesod 5, Sovev 30, and Makom HaMa’arachah 18 make 53 tefachim to the hearth, and 58 with the 5-tefach horns. Rashi explains this reckoning in the Gemara.', 'Mishnah Keilim 17:10 · Bavli Menachos 97a–98a · Rashi there · Rambam, Hilchos Beis HaBechirah 2:6–8'),
      optionB: choice('Rabbi Yehudah · 54 tefachim to the hearth, 60 with horns', 'Rabbi Yehudah (Mishnah Keilim 17:10; Bavli Menachos 97a–98a) rules that all building and Outer Altar measures used the full six-tefach amah: nine amos (54 tefachim) to the hearth and ten amos (60 tefachim) to the top of the horns. Markers show Rabbi Yehudah’s heights beside Rabbi Meir’s: 54 over 53 at the hearth, and 60 over 58 at the horns.', 'Mishnah Keilim 17:10 · Bavli Menachos 97a–98a · Mishnah Middos 3:1'),
    },
    he: {
      title: 'גובה המזבח החיצון',
      optionA: choice('רבי מאיר ורמב״ם · 53 טפחים עד המערכה, 58 עם הקרנות', 'לפי רבי מאיר (משנה כלים יז, י; בבלי מנחות צז ע״א–צח ע״א) והרמב״ם, גובה המזבח עשר אמות, אלא שאמת היסוד ואמת הקרנות בנות חמישה טפחים: יסוד 5, סובב 30 ומקום המערכה 18 הם 53 טפחים, ועם הקרנות (5) גובה כל המזבח 58 טפחים. רש״י מבאר את החשבון שבגמרא.', 'משנה כלים יז, י · בבלי מנחות צז ע״א–צח ע״א · רש״י שם · רמב״ם הלכות בית הבחירה ב, ו–ח'),
      optionB: choice('רבי יהודה · 54 טפחים עד המערכה, 60 עם הקרנות', 'רבי יהודה (משנה כלים יז, י; בבלי מנחות צז ע״א–צח ע״א) פוסק שכל מידות הבניין והמזבח החיצון נמדדו באמה בת שישה טפחים: תשע אמות (54 טפחים) עד המערכה ועשר אמות (60 טפחים) עד ראש הקרנות. הסימונים מציגים את גבהי רבי יהודה מול רבי מאיר: 54 מול 53 במערכה, ו־60 מול 58 בקרנות.', 'משנה כלים יז, י · בבלי מנחות צז ע״א–צח ע״א · משנה מדות ג, א'),
    },
  },
  {
    key: 'bazichimPlacement', zone: 'vessels_garments', values: ['rambam_beside', 'rashi_atop'],
    focusAmos: { pos: [-96.5, 13.4, -5.1], target: [-99, 12.1, -7], fov: 44 },
    en: {
      title: 'Placement of the Bazichim (frankincense bowls)',
      optionA: choice('Rambam · On the table beside the stacks', 'Two golden flat-bottomed bowls rest directly on the Shulchan surface within the two-tefach gap between the two stacks of showbread.', 'Rambam, Hilchos Beis HaBechirah 3:14 · Hilchos Temidin 5:2'),
      optionB: choice('Rashi & Menachos · Atop the bread stacks', 'Each frankincense bowl rests on top of the sixth (uppermost) loaf of its stack of Lechem HaPanim.', 'Rashi on Menachos 96a · Mishnah Menachos 11:5 · Vayikra 24:7'),
    },
    he: {
      title: 'מקום בזיכי הלבונה',
      optionA: choice('רמב״ם · על השולחן בצד המערכות', 'שני בזיכי הזהב עומדים על פני השולחן עצמו, ברווח שבין שתי מערכות לחם הפנים.', 'רמב״ם הלכות בית הבחירה ג, יד · הלכות תמידין ומוספין ה, ב'),
      optionB: choice('רש״י ומנחות · על גבי המערכות', 'כל בזיך לבונה מונח למעלה על גבי החלה השישית והעליונה של כל אחת משתי מערכות הלחם.', 'רש״י על מנחות צו ע״א · משנה מנחות יא, ה · ויקרא כד, ז'),
    },
  },
  {
    key: 'heichalVesselDepth', zone: 'vessels_garments', values: ['rambam_third', 'raavad_half'],
    focusAmos: { pos: [-82, 18.5, 0], target: [-96, 11.5, 0], fov: 66 },
    en: {
      title: 'Depth of vessels in the Heichal',
      optionA: choice('Rambam · Inner third of the Heichal', 'The Menorah and Shulchan stand one-third of the way from the Paroches toward the doorway (at ~13⅓ amos inside the 40-amah Heichal), with the Golden Altar drawn slightly eastward.', 'Rambam, Hilchos Beis HaBechirah 3:12 · Yoma 33b'),
      optionB: choice('Ra’avad & Kesef Mishneh · Inner half', 'Places the Menorah and Shulchan at the midpoint of the 40-amah Heichal (20 amos from the Paroches), keeping the Golden Altar positioned slightly east of them.', 'Ra’avad & Kesef Mishneh on Hilchos Beis HaBechirah 3:12 · Yoma 33b'),
    },
    he: {
      title: 'מרחק כלי ההיכל מן הפרוכת',
      optionA: choice('רמב״ם · שליש הפנימי של ההיכל', 'המנורה והשולחן ניצבים בשליש הפנימי של ארבעים אמות ההיכל מן הפרוכת ולחוץ, ומזבח הזהב משוך מעט מזרחה מהם.', 'רמב״ם הלכות בית הבחירה ג, יב · בבלי יומא לג ע״ב'),
      optionB: choice('ראב״ד וכסף משנה · חצי הפנימי של ההיכל', 'המנורה והשולחן ניצבים באמצע אורך ההיכל (עשרים אמה מן הפרוכת), ומזבח הזהב משוך מעט מזרחה מהם.', 'ראב״ד וכסף משנה על הלכות בית הבחירה ג, יב · בבלי יומא לג ע״ב'),
    },
  },
  {
    key: 'argamanHue', zone: 'vessels_garments', values: ['rambam_crimson', 'raavad_purple'],
    focusAmos: { pos: [-94.6, 11.9, 2.4], target: [-93.6, 11.6, 0], fov: 38 },
    en: {
      title: 'Hue of Argaman wool',
      optionA: choice('Rambam · Deep red / crimson', 'Rambam describes Argaman as wool dyed red (adom), distinct from the sky-blue Techeiles and scarlet Tola’as Shani.', 'Rambam, Hilchos Klei HaMikdash 8:13 · Shmos 25:4'),
      optionB: choice('Ra’avad · Royal purple / multi-toned', 'Ra’avad notes Argaman has a rich royal purple or mixed reddish-violet hue, matching the classical Tyrian purple tradition.', 'Ra’avad on Hilchos Klei HaMikdash 8:13 · Rashi on Shmos 25:4'),
    },
    he: {
      title: 'גוון הארגמן',
      optionA: choice('רמב״ם · צמר אדום', 'הרמב״ם מפרש שארגמן הוא צמר הצבוע אדום, נפרד מן התכלת ומן תולעת השני.', 'רמב״ם הלכות כלי המקדש ח, יג · שמות כה, ד'),
      optionB: choice('ראב״ד · ארגמן סגול מלכותי', 'הראב״ד מפרש שארגמן הוא גוון סגול מלכותי ומורכב מאדום וסגול, כדעת רבים מן הראשונים.', 'ראב״ד על הלכות כלי המקדש ח, יג · רש״י על שמות כה, ד'),
    },
  },
  {
    key: 'choshenUrimMode', zone: 'vessels_garments', values: ['rambam_yah_bulging', 'rashi_yeshurun_glow'],
    focusAmos: { pos: [-94.4, 12.2, 1.4], target: [-93.6, 12.0, 0], fov: 32 },
    en: {
      title: 'Choshen engraving & Urim VeTumim',
      optionA: choice('Rambam · “Shivtei Yah” & raised letters', 'Besides the names of the tribes and of Avraham, Yitzchak and Yaakov, the Choshen bears “Shivtei Yah”. The letters of the answer stand out (boltos) from the stones, as Rabbi Yochanan says. Reish Lakish says that they join together (mitztarfos), and Rashi explains both views.', 'Rambam, Hilchos Klei HaMikdash 9:7, 10:11 · Yoma 73b · Rashi there'),
      optionB: choice('Ramban · “Shivtei Yeshurun” & shining letters', 'The Gemara gives the added words as “Shivtei Yeshurun”. Ramban explains that through the holy Names of the Urim the letters shone from the stones to the eyes of the Kohen, and through the Tumim he knew how to join them.', 'Ramban on Shemos 28:30 · Yoma 73b'),
    },
    he: {
      title: 'חקיקת החושן ואותיות האורים ותומים',
      optionA: choice('רמב״ם · ״שבטי יה״ ואותיות בולטות', 'מלבד שמות השבטים ואבות העולם כתוב בחושן ״שבטי יה״. אותיות התשובה בולטות מן האבנים, כדברי רבי יוחנן. ריש לקיש אומר שהן מצטרפות, ורש״י מפרש את שתי הדעות.', 'רמב״ם הלכות כלי המקדש ט, ז; י, יא · בבלי יומא עג ע״ב · רש״י שם'),
      optionB: choice('רמב״ן · ״שבטי ישורון״ ואותיות מאירות', 'בגמרא התיבות הנוספות הן ״שבטי ישורון״. הרמב״ן מפרש שמכוח שמות הקודש של האורים האירו האותיות מן האבנים לעיני הכהן, ומכוח התומים ידע לצרפן.', 'רמב״ן על שמות כח, ל · בבלי יומא עג ע״ב'),
    },
  },
  {
    key: 'menorahEmergency', zone: 'vessels_garments', values: ['gold_mikshah', 'non_gold_hollow', 'wood_r_yose'],
    focusAmos: { pos: [-104.3, 12.4, 6.1], target: [-99, 11.8, 6.5], fov: 46 },
    en: {
      title: 'Menorah material & ornamentation',
      optionA: choice('Beaten gold (mikshah) · Full ornaments', 'Made of one solid talent of beaten gold with 22 goblets, 11 knops, and 9 flowers as commanded for the ideal Mikdash Menorah.', 'Rambam, Hilchos Beis HaBechirah 3:4–5 · Shemos 25:31–36'),
      optionB: choice('Emergency non-gold · Hollow & plain', 'When gold is unavailable (as in the Chashmonaim era), a valid Menorah may be hollow and crafted of tin or other metal without goblets, knops, or flowers.', 'Rambam, Hilchos Beis HaBechirah 3:4–5 · Menachos 28b · Rosh HaShanah 24b'),
      optionC: choice('R’ Yose b’R’ Yehudah · Wooden Menorah in emergency', 'R’ Yose b’R’ Yehudah permits even a Hasmonean emergency wooden Menorah when metal is unavailable — disputed by the Chachamim, who rule metal only (tin-plated iron spits).', 'Bavli Rosh HaShanah 24b · Bavli Menachos 28b (R’ Yose b’R’ Yehudah)'),
    },
    he: {
      title: 'חומר המנורה ועיטוריה',
      optionA: choice('זהב מקשה · בעיטורי גביעים כפתורים ופרחים', 'מנורת זהב טהור עשויה כמקשה אחת ובה עשרים ושנים גביעים, אחד עשר כפתורים ותשעה פרחים.', 'רמב״ם הלכות בית הבחירה ג, ד–ה · שמות כה, לא–לו'),
      optionB: choice('שעת הדחק · מתכת אחרת, חלולה וחלקה', 'כשאין זהב (כבימי החשמונאים) מותר לעשות מנורה חלולה משאר מתכות בלא גביעים, כפתורים ופרחים.', 'רמב״ם הלכות בית הבחירה ג, ד–ה · בבלי מנחות כח ע״ב · בבלי ראש השנה כד ע״ב'),
      optionC: choice('רבי יוסי ברבי יהודה · מנורת עץ בשעת הדחק', 'רבי יוסי ברבי יהודה מכשיר בשעת הדחק אף מנורת עץ של בית חשמונאי כשאין מתכת בנמצא — וחולקים עליו חכמים המצריכים מתכת דווקא (שפודי ברזל מחופים בבדיל).', 'בבלי ראש השנה כד ע״ב · בבלי מנחות כח ע״ב (רבי יוסי ברבי יהודה)'),
    },
  },
  {
    key: 'mishkanKerashim', zone: 'sanctuary', values: ['rashi_uniform', 'ramban_tapered'],
    focusAmos: { pos: [-96, 9, 14], target: [-114, 5, 0], fov: 50 },
    en: {
      title: 'Thickness of the Mishkan planks (Kerashim)',
      optionA: choice('Rashi & R’ Nechemyah · Uniform 1 amah', 'Each upright plank maintains an even one-amah thickness from base to top, forming a flat vertical outer wall.', 'Shabbos 98b · Shemos 26:16 · Rashi there'),
      optionB: choice('Ramban & R’ Yehudah · Tapered to 1 etzba', 'Each plank is one amah thick at the base and tapers smoothly upward to one fingerbreadth (etzba) at the top.', 'Shabbos 98b · Ramban on Shemos 26:16'),
    },
    he: {
      title: 'עובי קרשי המשכן',
      optionA: choice('רש״י ור׳ נחמיה · אמה אחת שווה', 'כל קרש שומר על עובי אחיד של אמה אחת מתחתיתו ועד ראשו ויוצר כותל אנכי ישר.', 'בבלי שבת צח ע״ב · שמות כו, טז · רש״י שם'),
      optionB: choice('רמב״ן ור׳ יהודה · משופע עד אצבע', 'עובי כל קרש אמה אחת למטה והוא הולך ומשתפע כלפי מעלה עד לעובי אצבע אחת בראשו.', 'בבלי שבת צח ע״ב · רמב״ן על שמות כו, טז'),
    },
  },
  {
    key: 'mishkanRoof', zone: 'sanctuary', values: ['rashi_flat', 'ibn_ezra_pitched'],
    focusAmos: { pos: [-92, 16, 18], target: [-114, 8, 0], fov: 52 },
    en: {
      title: 'Profile of the Mishkan roof',
      optionA: choice('Rashi · Flat horizontal roof', 'The layered linen, goat-hair, ram-skin, and tachash coverings stretch flat horizontally across the ten-amah ceiling.', 'Shemos 26:1–14 · Rashi there · Shabbos 98b'),
      optionB: choice('Ibn Ezra & Abarbanel · Pitched ridge tent', 'The coverings rise to a central ridge (shipei ohel) sloping downward on either side to shed rain and wind.', 'Ibn Ezra on Shemos 26:1–14 · Abarbanel on Shemos 26'),
    },
    he: {
      title: 'צורת גג המשכן',
      optionA: choice('רש״י · גג שטוח ואופקי', 'יריעות התכלת והעזים ומכסאות העורות פרוסות בשטח אופקי ישר על פני עשר האמות.', 'שמות כו, א–יד · רש״י שם · בבלי שבת צח ע״ב'),
      optionB: choice('אבן עזרא ואברבנאל · גג משופע כשיפוע אוהל', 'היריעות עולות אל שדרה מרכזית ויורדות בשיפוע משני הצדדים להסטת גשם ורוח.', 'אבן עזרא על שמות כו, א–יד · אברבנאל על שמות כו'),
    },
  },
  {
    key: 'mishkanCourtyardMasach', zone: 'courts_gates', values: ['baraisa_offset', 'inline_rolled'],
    focusAmos: { pos: [-8, 9, 18], target: [-34, 2.5, 0], fov: 52 },
    en: {
      title: 'Courtyard east entrance screen (Masach)',
      optionA: choice('Baraisa d’Meleches HaMishkan · 10 amos east', 'Stands on its four pillars ten amos east of the courtyard line (derived from Bamidbar 4:26), fully lowered to screen the opening while people enter around either end.', 'Baraisa d’Meleches HaMishkan Ch. 5 · Bamidbar 4:26 · Malbim on Shemos 27:16'),
      optionB: choice('Rashi & Malbim · In-line, rolled above', 'Stands in line with the two fifteen-amah linen hangings on its four pillars, gathered and rolled horizontally along the top crossbar above the opening (or lowered when closed).', 'Shemos 27:16 · Rashi & Malbim there'),
    },
    he: {
      title: 'מיקום מסך שער החצר במשכן',
      optionA: choice('ברייתא דמלאכת המשכן · עשר אמות מזרחה', 'עומד על ארבעת עמודיו עשר אמות מזרחה מקו החצר (נלמד מבמדבר ד, כו), פרוש במלואו לפני הפתח והכניסה משני צדדיו.', 'ברייתא דמלאכת המשכן פרק ה · במדבר ד, כו · מלבי״ם על שמות כז, טז'),
      optionB: choice('רש״י ומלבי״ם · בקו הקלעים, מגולגל למעלה', 'עומד בקו אחד עם שתי כתפות קלעי השש בנות חמש עשרה האמות, מגולגל לרוחב העליון מעל הפתח (או מורד בעת סגירתו).', 'שמות כז, טז · רש״י ומלבי״ם שם'),
    },
  },
  {
    key: 'mishkanDegalim', zone: 'courts_gates', values: ['bamidbar_rabbah_emblems', 'rashi_colors'],
    focusAmos: { pos: [1871, 195, 10], target: [1893, 196.2, 0], fov: 44 },
    en: {
      title: 'Wilderness camp banners (Degalim)',
      optionA: choice('Bamidbar Rabbah 2:7 · Stone colors & emblems', 'Each of the twelve tribal banners and Levi’s tri-color Barekes standard bears its Choshen stone color (including Binyamin’s 12-color Yashfeh) woven with its traditional emblem (lion, sun and moon, ship, mandrakes, Shechem, camp, ox, wolf, wild ox, serpent, deer, olive tree, and Urim v’Tumim).', 'Bamidbar Rabbah 2:7 · Bamidbar 2:2'),
      optionB: choice('Rashi · Solid dyed cloths only', 'Following Rashi on Bamidbar 2:2, each Degel is a pure dyed cloth matching its tribe’s Choshen stone (including Binyamin’s 12-color Yashfeh and Levi’s white, black, and red Barekes) with a woven border and no figures or emblems.', 'Rashi on Bamidbar 2:2 · Bamidbar Rabbah 2:7'),
    },
    he: {
      title: 'דגלי המחנות במדבר',
      optionA: choice('במדבר רבה ב, ז · צבעי האבנים וסמלי השבטים', 'כל אחד משנים עשר דגלי השבטים ודגל לוי בצבע אבן החושן שלו (כולל ישפה של בנימין בשנים עשר צבעים וברקת של לוי לבן שחור ואדום) עם הסמל המצויר עליו.', 'במדבר רבה ב, ז · במדבר ב, ב'),
      optionB: choice('רש״י · מפות צבועות בלבד ללא ציור', 'לפי רש״י על במדבר ב, ב כל דגל הוא מפה צבועה בצבע אבן השבט שבחושן (כולל ישפה של בנימין וברקת של לוי) במסגרת ארוגה ללא ציורים או סמלים.', 'רש״י על במדבר ב, ב · במדבר רבה ב, ז'),
    },
  },
  {
    key: 'aronPoles', zone: 'vessels_garments', values: ['rashi_long', 'ramban_short'],
    focusAmos: { pos: [-119.8, 12.6, 2.2], target: [-123.5, 11.2, 0], fov: 44 },
    en: {
      title: 'Position of the Aron poles (Badim)',
      optionA: choice('Rashi · At the 1½-amah ends, 2½ amos apart', 'The rings are on the two 1½-amah ends and the poles run along them, so the 2½-amah length of the Aron lies between the poles. Two men can then walk between them at each end. In the Temple the poles point east and press on the Paroches.', 'Rashi on Shemos 25:12 · Menachos 98a–b · Rashi there'),
      optionB: choice('Ramban · Along the 2½-amah sides', 'The rings are on the two long sides, so the whole 2½-amah length lies between one ring and the next and the bearers walk in that space. Ramban describes the Aron with its length toward the east and its rings on north and south. The model keeps its length from north to south, so these sides face east and west.', 'Ramban on Shemos 25:12'),
    },
    he: {
      title: 'מקום בדי הארון',
      optionA: choice('רש״י · בצדי הרוחב (אמה וחצי), אמתיים וחצי בין הבדים', 'הטבעות בשני צדי הרוחב של הארון, אמה וחצי כל אחד, והבדים נמשכים לאורכם. אורך הארון, אמתיים וחצי, מפסיק בין בד לבד, ושני בני אדם יכולים להלך ביניהם. במקדש פונים הבדים למזרח ודוחקים בפרוכת.', 'רש״י על שמות כה, יב · בבלי מנחות צח ע״א–ע״ב · רש״י שם'),
      optionB: choice('רמב״ן · לאורך צלעות האורך (אמתיים וחצי)', 'הטבעות בשתי צלעות האורך, וכל אורך הארון, אמתיים וחצי, מפסיק בין טבעת לטבעת, ושם מהלכים הנושאים. הרמב״ן מתאר את אורך הארון למזרח ואת הטבעות בצפון ובדרום. בדגם נשאר אורכו מצפון לדרום, ולכן צלעות אלו פונות למזרח ולמערב.', 'רמב״ן על שמות כה, יב'),
    },
  },
  {
    key: 'menorahBase', zone: 'vessels_garments', values: ['rambam_tripod', 'rashi_box'],
    focusAmos: { pos: [-103.5, 11.6, 5.2], target: [-99, 10.6, 6.5], fov: 42 },
    en: {
      title: 'Shape of the Menorah base (Yerech)',
      optionA: choice('Rambam · Three-legged tripod', 'The central shaft rests on a triangular flared base supported by three curved legs, per Hilchos Beis HaBechirah.', 'Rambam, Hilchos Beis HaBechirah 3:2 · Shemos 25:31'),
      optionB: choice('Rashi · Box with three legs (Yerech)', 'The foot of the Menorah is made like a box, and three legs come out of it downward.', 'Rashi on Shemos 25:31'),
    },
    he: {
      title: 'צורת ירך המנורה (הבסיס)',
      optionA: choice('רמב״ם · תלת־רגל (שלוש רגליים)', 'הקנה המרכזי ניצב על בסיס משולש הנתמך בשלוש רגליים, כדברי הרמב״ם בהלכות בית הבחירה.', 'רמב״ם הלכות בית הבחירה ג, ב · שמות כה, לא'),
      optionB: choice('רש״י · כמין תיבה ושלוש רגליים', 'הירך היא הרגל של מטה, העשויה כמין תיבה, ושלוש רגליים יוצאות הימנה למטה.', 'רש״י על שמות כה, לא'),
    },
  },
  {
    key: 'shulchanMisgeres', zone: 'vessels_garments', values: ['rambam_below', 'rashi_above'],
    focusAmos: { pos: [-96.5, 13.0, -5.3], target: [-99, 11.6, -7], fov: 42 },
    en: {
      title: 'Position of the Shulchan frame (Misgeres)',
      optionA: choice('Rambam & Tosafos · Structural apron below tabletop', 'The one-tefach wooden frame joins the four legs beneath the tabletop to brace the table, leaving the top flush.', 'Menachos 96b · Tosafos there · Rambam, Hilchos Beis HaBechirah 3:13'),
      optionB: choice('Rashi · Raised rim above tabletop', 'The one-tefach frame rises above the top surface of the Shulchan like a parapet around the edges.', 'Menachos 96b · Rashi on Shemos 25:25'),
    },
    he: {
      title: 'מקום מסגרת השולחן',
      optionA: choice('רמב״ם ותוספות · מתחת לדף השולחן', 'מסגרת ברוחב טפח מחברת את ארבע הרגליים מתחת לדף השולחן לחיזוק, וראש השולחן חלק.', 'בבלי מנחות צו ע״ב · תוספות שם · רמב״ם הלכות בית הבחירה ג, יג'),
      optionB: choice('רש״י · מסגרת בולטת מעל הדף', 'המסגרת ברוחב טפח עולה מעל פני השולחן כמעקה המקיף את שוליו.', 'בבלי מנחות צו ע״ב · רש״י על שמות כה, כה'),
    },
  },
  {
    key: 'rishonUlamHeight', zone: 'sanctuary', values: ['melachim_30', 'divrei_hayamim_120'],
    focusAmos: { pos: [-10, 68, 72], target: [-74, 42, 0], fov: 56 },
    en: {
      title: 'Height of the Bayis Rishon Ulam',
      optionA: choice('Melachim I · Flush 30 amos', 'Follows the 30-amah height of the main Sanctuary hall, giving a unified horizontal roofline.', 'Melachim I 6:2–3 · Rashi there'),
      optionB: choice('Divrei HaYamim II · Monumental 120-amah tower', 'Raises the Ulam entrance facade to a monumental 120 amos, as stated in II Divrei HaYamim and explained by Radak, Ralbag, and Metzudos.', 'Divrei HaYamim II 3:4 · Radak, Ralbag & Metzudos there'),
    },
    he: {
      title: 'גובה האולם בבית ראשון',
      optionA: choice('מלכים א · שלושים אמה בגובה הבית', 'האולם עומד בגובה שלושים אמה בשווה עם גג ההיכל והדביר בקו אופקי אחיד.', 'מלכים א ו, ב–ג · רש״י שם'),
      optionB: choice('דברי הימים ב · מגדל בן מאה ועשרים אמה', 'חזית האולם מתנשאת לגובה מאה ועשרים אמה, ככתוב בדברי הימים ב וכביאורי רד״ק, רלב״ג ומצודות.', 'דברי הימים ב ג, ד · רד״ק, רלב״ג ומצודות שם'),
    },
  },
  {
    key: 'sheniAzarahGates', zone: 'second_temple', values: ['middos_7', 'abba_yosi_13'],
    focusAmos: { pos: [52, 130, 88], target: [-56, 20, 0], fov: 62 },
    en: {
      title: 'Number of Azarah gates in Bayis Sheni',
      optionA: choice('Middos & Rambam · 7 Azarah gates', 'Three gates on the north, three on the south, and Nikanor on the east form the seven principal gates of the Azarah.', 'Mishnah Middos 1:4–5, 2:6 · Rambam, Hilchos Beis HaBechirah 5:14–16'),
      optionB: choice('Abba Yosi ben Chanan · 13 Azarah gates', 'Records thirteen gates around the Azarah court, following Mishnah Shekalim 6:3, R’ Shemayah, Tosefos Yom Tov (Tzuras HaBayis), and R’ Shlomo Sirilio.', 'Mishnah Shekalim 6:3 · R’ Shemayah · Tosefos Yom Tov (Tzuras HaBayis) · R’ Shlomo Sirilio'),
    },
    he: {
      title: 'מספר שערי העזרה בבית שני',
      optionA: choice('משנה מדות ורמב״ם · שבעה שערים', 'שלושה שערים בצפון, שלושה בדרום ושער ניקנור במזרח — שבעת השערים העיקריים של העזרה.', 'משנה מדות א, ד–ה; ב, ו · רמב״ם הלכות בית הבחירה ה, יד–טז'),
      optionB: choice('אבא יוסי בן חנן · שלושה עשר שערים', 'מונה שלושה עשר שערים מסביב לעזרה, על פי משנת שקלים וביאורי ר׳ שמעיה, תוספות יום טוב (צורת הבית) ור׳ שלמה סיריליאו.', 'משנה שקלים ו, ג · ר׳ שמעיה · תוספות יום טוב (צורת הבית) · ר׳ שלמה סיריליאו'),
    },
  },
  {
    key: 'masterLayout', zone: 'courts_gates', values: ['yechezkel_500', 'ramchal_334x329'],
    focusAmos: { pos: [220, 175, 220], target: [-20, 10, 0], fov: 56 },
    en: {
      title: 'Third Temple Master Layout',
      optionA: choice('Yechezkel · 500 × 500 square', 'Standard prophetic court envelope of 500 × 500 amos with 100-amah gate spacing, 25-amah gatehouses, and full western yard.', 'Yechezkel 40:5–27, 42:15–20 · Mishnah Middos 2:1, 5:1'),
      optionB: choice('Ramchal · 334 × 329 Mishkanei Elyon', 'Ramchal’s compact 334 × 329 amos envelope enclosing a 317 × 312 amos court, an 11-amah rear margin behind the House, 50-amah gatehouses, and 60-amah Eilim pillars.', 'Ramchal, Mishkanei Elyon 1:1–1:9, 2:2–2:5 · Yechezkel 40:5–27'),
    },
    he: {
      title: 'מתאר־העל של בית שלישי',
      optionA: choice('יחזקאל · ריבוע 500 × 500', 'מתאר החצר הנבואי התקני של 500 על 500 אמה, מרווח של 100 אמה בין השערים, בתי שער בגובה 25 אמה וגזרה מערבית מלאה.', 'יחזקאל מ, ה–כז; מב, טו–כ · משנה מדות ב, א; ה, א'),
      optionB: choice('רמח״ל · 334 × 329 משכני עליון', 'מעטפת החצר של הרמח״ל במידת 334 על 329 אמה המקיפה חצר של 317 על 312 אמה, מרווח אחורי של 11 אמה מאחורי הבית, שערי 50 אמה ועמודי אילים בני 60 אמה.', 'רמח״ל, משכני עליון א, א–ט; ב, ב–ה · יחזקאל מ, ה–כז'),
    },
  },
  {
    key: 'yomKippurMusafOrder', zone: 'avodah_rites', values: ['r_akiva_morning', 'r_eliezer_afternoon'],
    focusAmos: { pos: [-1.5, 18.4, 14], target: [4, 14.6, 3.6], fov: 52 },
    en: {
      title: 'Yom Kippur Musaf Order',
      optionA: choice('R’ Akiva, Rashi & Rambam · Bull & 7 lambs in morning', 'Per R’ Akiva (Yoma 70a–b), Rashi, and Rambam (Avodas Yom HaKippurim 4:1–2), the Musaf bull and seven lambs accompany the morning Tamid, leaving the outer Musaf goat and two rams for after Torah reading.', 'Bavli Yoma 70a–b · Rashi there · Rambam, Hilchos Avodas Yom HaKippurim 4:1–2 · Mishnah Yoma 7:3'),
      optionB: choice('R’ Eliezer · Bull & 7 lambs after Torah reading', 'Per R’ Eliezer (Yoma 70a–b), the Musaf bull and seven lambs are postponed until after Torah reading and offered alongside the outer Musaf goat and two rams before the afternoon Tamid.', 'Bavli Yoma 70a–b · Mishnah Yoma 7:3'),
    },
    he: {
      title: 'סדר מוסף יום הכיפורים',
      optionA: choice('רבי עקיבא, רש״י ורמב״ם · פר ושבעה כבשים בשחרית', 'לפי רבי עקיבא (יומא ע ע״א–ע״ב), רש״י והרמב״ם (עבודת יום הכיפורים ד, א–ב), פר המוסף ושבעת הכבשים קרבים עם תמיד של שחר, ושעיר המוסף החיצון ושני האילים קרבים אחר קריאת התורה.', 'בבלי יומא ע ע״א–ע״ב · רש״י שם · רמב״ם הלכות עבודת יום הכיפורים ד, א–ב · משנה יומא ז, ג'),
      optionB: choice('רבי אליעזר · פר ושבעה כבשים אחר קריאת התורה', 'לפי רבי אליעזר (יומא ע ע״א–ע״ב), פר המוסף ושבעת הכבשים נדחים לאחר קריאת התורה וקרבים יחד עם שעיר המוסף החיצון ושני האילים קודם תמיד של בין הערביים.', 'בבלי יומא ע ע״א–ע״ב · משנה יומא ז, ג'),
    },
  },
  {
    key: 'mikdashShofar', zone: 'avodah_rites', values: ['mishnah_ibex', 'rambam_ram'],
    focusAmos: { pos: [8, 3, 8.2], target: [-1.2, 2.85, 0.5], fov: 42 },
    en: {
      title: 'Rosh Hashanah Shofar in the Mikdash',
      optionA: choice('Mishnah · Straight ibex horn', 'A straight wild-goat (ibex) horn with gold plating away from the mouthpiece, blown between two silver trumpets.', 'Mishnah Rosh Hashanah 3:3 · Bavli Rosh Hashanah 27a'),
      optionB: choice('Rambam & R’ Yehudah · Bent ram’s horn', 'Following R’ Yehudah and Rambam, a curved ram’s horn blown between the two silver trumpets at the eastern gates.', 'Rambam, Hilchos Shofar 1:1–2 · Mishnah Rosh Hashanah 3:3'),
    },
    he: {
      title: 'שופר ראש השנה במקדש',
      optionA: choice('משנה · קרן יעל פשוטה', 'שופר של יעל פשוט שציפוי הזהב שלו שלא במקום הנחת הפה, נתקע בין שתי חצוצרות כסף.', 'משנה ראש השנה ג, ג · בבלי ראש השנה כז ע״א'),
      optionB: choice('רמב״ם ורבי יהודה · קרן איל כפופה', 'כדעת רבי יהודה והרמב״ם, קרן של איל כפופה הנתקעת בין שתי חצוצרות הכסף בשערי מזרח.', 'רמב״ם הלכות שופר א, א–ב · משנה ראש השנה ג, ג'),
    },
  },
  {
    key: 'sukkosAravahCircuit', zone: 'avodah_rites', values: ['rambam_lulav', 'rashi_aravah'],
    focusAmos: { pos: [40, 30, 46], target: [0, 4, 4], fov: 50 },
    en: {
      title: 'Sukkos Altar Circuit (Hoshanos)',
      optionA: choice('R’ Elazar & Rambam · With Lulavim', 'Following R’ Elazar (Sukkah 43b) and Rambam, the Kohanim circle the altar once daily and seven times on Hoshanah Rabbah carrying the bound Lulav and Esrog.', 'Bavli Sukkah 43b · Mishnah Sukkah 4:5 · Rambam, Hilchos Lulav 7:23'),
      optionB: choice('R’ Chanina & Rav Nachman · With Aravos', 'Following R’ Chanina and Rav Nachman (Sukkah 43b), the Kohanim circle the altar carrying tall willow branches (Aravos) in hand.', 'Bavli Sukkah 43b · Mishnah Sukkah 4:5'),
    },
    he: {
      title: 'הקפות המזבח בסוכות (הושענות)',
      optionA: choice('רבי אלעזר ורמב״ם · בלולבים', 'לדעת רבי אלעזר (סוכה מג ע״ב) והרמב״ם מקיפים הכהנים את המזבח פעם אחת בכל יום ושבע פעמים בהושענא רבה ולולביהם ואתרוגיהם בידיהם.', 'בבלי סוכה מג ע״ב · משנה סוכה ד, ה · רמב״ם הלכות לולב ז, כג'),
      optionB: choice('רבי חנינא ורב נחמן · במורביות ערבה', 'לדעת רבי חנינא ורב נחמן (סוכה מג ע״ב) מקיפים הכהנים את המזבח כשמורביות ערבה גבוהות בידיהם.', 'בבלי סוכה מג ע״ב · משנה סוכה ד, ה'),
    },
  },
  {
    key: 'duchanSteps', zone: 'azarah_altar', values: ['r_eliezer', 'tanna_kamma'],
    focusAmos: { pos: [17, 12, -25], target: [35, 6, -13], fov: 50 },
    en: {
      title: 'Duchan & Ezras Yisrael Boundary',
      optionA: choice('R’ Eliezer ben Yaakov & Rambam · 2½-amah stepped Duchan', 'A one-amah step topped by three half-amah Duchan steps raises Ezras Kohanim 2½ amos above Ezras Yisrael (eastern ascent in Bayis Shlishi).', 'Mishnah Middos 2:6 · Rambam, Hilchos Beis HaBechirah 6:3'),
      optionB: choice('Tanna Kamma & Rosh · Rashei Pisfasin & western-stepped platform', 'Cedar boundary beams (Rashei Pisfasin) divide Ezras Yisrael and Ezras Kohanim on one plane, with a raised Levite Duchan platform ascended from the inner side.', 'Mishnah Middos 2:6 · Rosh & R’ Shemayah there · Tiferes Yisrael'),
    },
    he: {
      title: 'הדוכן וגבול עזרת ישראל וכהנים',
      optionA: choice('רבי אליעזר בן יעקב ורמב״ם · מעלה אמה ושלוש מעלות הדוכן', 'מעלה בת אמה ועליה שלוש מעלות בנות חצי אמה מגביהות את עזרת כהנים שתי אמות וחצי מעל עזרת ישראל.', 'משנה מדות ב, ו · רמב״ם הלכות בית הבחירה ו, ג'),
      optionB: choice('תנא קמא ורא״ש · ראשי פספסין ודוכן נפרד', 'ראשי פספסין של עץ מבדילים בין עזרת ישראל לעזרת כהנים, ודוכן הלויים עומד כבימה מוגבהת שמעלותיה מצידה הפנימי.', 'משנה מדות ב, ו · רא״ש ורבנו שמעיה שם · תפארת ישראל'),
    },
  },
  {
    key: 'mishkanAltarHeight', zone: 'azarah_altar', values: ['r_yehudah_3', 'r_yose_10'],
    focusAmos: { pos: [-44, 9, 14], target: [-59, 4, 0], fov: 54 },
    en: {
      title: 'Mishkan Bronze Altar Height & Karkov',
      optionA: choice('R’ Yehudah · 3 amos high (Karkov at 1½ amos)', 'Following R’ Yehudah (devarim kichsavan, Zevachim 59b), the portable bronze altar stands literally three amos high, with its one-amah Karkov walkway ledge halfway up above the copper Machbar.', 'Shemos 27:1, 5 · Bavli Zevachim 59b–60a'),
      optionB: choice('R’ Yose & Rashi · 10 amos high (Karkov at 6 amos)', 'Following R’ Yose (Zevachim 59b–60a) and Rashi (Shemos 27:1, 5), the three amos are measured strictly above the Karkov rim (6 amos up), giving a ten-amah total height.', 'Bavli Zevachim 59b–60a · Rashi on Shemos 27:1, 5'),
    },
    he: {
      title: 'גובה מזבח הנחושת והכרכוב במשכן',
      optionA: choice('רבי יהודה · שלוש אמות (כרכוב בחצי גובהו)', 'לדעת רבי יהודה (דברים ככתבן, זבחים נט ע״ב), מזבח הנחושת עומד בגובה שלוש אמות כפשוטו, והכרכוב ברוחב אמה מקיף אותו בחצי גובהו מעל המכבר.', 'שמות כז, א, ה · בבלי זבחים נט ע״ב–ס ע״א'),
      optionB: choice('רבי יוסי ורש״י · עשר אמות (כרכוב בגובה שש אמות)', 'לדעת רבי יוסי (זבחים נט ע״ב–ס ע״א) ורש״י על שמות כז, א, ה, שלוש האמות נמדדות משפת הכרכוב ומעלה, כך שגובה המזבח כולו עשר אמות.', 'בבלי זבחים נט ע״ב–ס ע״א · רש״י על שמות כז, א, ה'),
    },
  },
  {
    key: 'kiyorSpigots', zone: 'vessels_garments', values: ['ben_katin_12', 'original_2'],
    focusAmos: { pos: [-16, 10, 23], target: [-24, 5.7, 16], fov: 46 },
    en: {
      title: 'Kiyor Spigots & Ben Katin’s Muchni',
      optionA: choice('Ben Katin · 12 spigots & Muchni wheel', 'Ben Katin expanded the Kiyor to twelve bronze spigots (Dadim) for twelve Kohanim at once, and built the wooden Muchni winch to submerge it overnight.', 'Mishnah Yoma 3:10 · Mishnah Tamid 1:4 · Rambam, Hilchos Beis HaBechirah 3:18 · Bi’as HaMikdash 5:14'),
      optionB: choice('Original Kiyor · 2 spigots, no Muchni', 'Before Ben Katin’s innovation, the bronze Kiyor carried two spigots and had no overnight submersion wheel.', 'Mishnah Yoma 3:10 · Bavli Yoma 37a'),
    },
    he: {
      title: 'דדי הכיור והמוכני של בן קטין',
      optionA: choice('בן קטין · שנים עשר דדים ומוכני', 'בן קטין עשה שנים עשר דדים לכיור כדי שיקדשו בו שנים עשר כהנים כאחת, והתקין מוכני להשקיעו בלילה.', 'משנה יומא ג, י · משנה תמיד א, ד · רמב״ם הלכות בית הבחירה ג, יח · ביאת המקדש ה, יד'),
      optionB: choice('הכיור המקורי · שני דדים ללא מוכני', 'קודם תקנת בן קטין היו לכיור שני דדים בלבד ולא היה לו גלגל מוכני.', 'משנה יומא ג, י · בבלי יומא לז ע״א'),
    },
  },
  {
    key: 'menorahHeight', zone: 'vessels_garments', values: ['shmuel_18', 'toras_haolah_17'],
    focusAmos: { pos: [-94.6, 12.8, 3.5], target: [-99, 11.7, 6.5], fov: 48 },
    en: {
      title: 'Menorah Height (18 vs. 17+ Tefachim)',
      optionA: choice('Shmuel & Rambam · 18 tefachim (3 amos)', 'Per Shmuel in the name of an elder (Menachos 28b), Baraisa d’Meleches HaMishkan ch. 10, and Rambam, the Menorah stands eighteen tefachim (three full amos) high.', 'Bavli Menachos 28b · Baraisa d’Meleches HaMishkan ch. 10 · Rambam, Hilchos Beis HaBechirah 3:10'),
      optionB: choice('Toras HaOlah & Arizal · 17 tefachim + fraction', 'Midrashic and Kabbalistic tradition cited by Rema (Toras HaOlah 1:17), the Arizal, and the Vilna Gaon counts seventeen tefachim and a fraction.', 'Rema, Toras HaOlah 1:17 · Arizal & Vilna Gaon'),
    },
    he: {
      title: 'גובה המנורה (18 מול 17 טפחים ומשהו)',
      optionA: choice('שמואל ורמב״ם · 18 טפחים (3 אמות)', 'לדעת שמואל משמיה דסבא (מנחות כח ע״ב), ברייתא דמלאכת המשכן פרק י והרמב״ם, גובה המנורה שמונה עשר טפחים שהם שלוש אמות שלמות.', 'בבלי מנחות כח ע״ב · ברייתא דמלאכת המשכן פרק י · רמב״ם הלכות בית הבחירה ג, י'),
      optionB: choice('תורת העולה והאר״י · 17 טפחים ומשהו', 'מסורת מדרשית וקבלית המובאת ברמ״א (תורת העולה א, יז), בכתבי האר״י ובגר״א מונה שבעה עשר טפחים ומשהו.', 'רמ״א תורת העולה א, יז · כתבי האר״י והגר״א'),
    },
  },
  {
    key: 'ezrasNashimGallery', zone: 'second_temple', values: ['three_sides', 'four_sides'],
    focusAmos: { pos: [84, 34, 42], target: [42, 18, 0], fov: 54 },
    en: {
      title: 'Ezras Nashim G’zuztra Balcony Wrap',
      optionA: choice('Tosefta Sukkah & Rambam · Three sides (N, E, S)', 'Per Tosefta Sukkah 4:1, the women’s balcony encircles the north, east, and south walls of Ezras Nashim, leaving the western Nikanor wall open above the fifteen steps.', 'Tosefta Sukkah 4:1 · Mishnah Middos 2:5 · Rambam, Hilchos Beis HaBechirah 5:9'),
      optionB: choice('Rashi & Tiferes Yisrael · Full four-side perimeter', 'Additional western gallery wings flank the Nikanor Gate above the fifteen steps so the balcony surrounds Ezras Nashim on all four sides.', 'Bavli Sukkah 51b · Rashi there · Tiferes Yisrael on Middos 2:5'),
    },
    he: {
      title: 'היקף הגזוזטרה בעזרת נשים',
      optionA: choice('תוספתא סוכה ורמב״ם · שלוש רוחות (צפון, מזרח ודרום)', 'על פי תוספתא סוכה ד, א מקיפה הגזוזטרה את עזרת הנשים מצפון, ממזרח ומדרום, וכותל שער ניקנור שבמערב נשאר פתוח מעל חמש עשרה המעלות.', 'תוספתא סוכה ד, א · משנה מדות ב, ה · רמב״ם הלכות בית הבחירה ה, ט'),
      optionB: choice('רש״י ותפארת ישראל · ארבע רוחות סביב', 'אגפי גזוזטרה נוספים משני צדי שער ניקנור משלימים היקף מלא בארבע רוחות עזרת הנשים לשמחת בית השואבה.', 'בבלי סוכה נא ע״ב · רש״י שם · תפארת ישראל על מדות ב, ה'),
    },
  },
  {
    key: 'ezrasNashimChambersRoof', zone: 'second_temple', values: ['unroofed', 'roofed_perimeter'],
    focusAmos: { pos: [147, 74, 45], target: [110, 14, -36], fov: 52 },
    en: {
      title: 'Ezras Nashim Corner Chambers Roofing',
      optionA: choice('Middos Stam & Rambam · Unroofed open courts (Keturos)', 'All four 40 × 40 corner chambers stood completely open to the sky (Keturos) so wood, oil, and Nazarite smoke rose unimpeded.', 'Mishnah Middos 2:5 · Rambam, Hilchos Beis HaBechirah 5:7'),
      optionB: choice('Perimeter cedar cloister roofs · Open central skywell', 'Perimeter cedar shed roofs shelter wood, oil jars, and cauldrons along the inner chamber walls while leaving a wide central opening skyward for smoke.', 'Radak & Metzudas David on Yechezkel 46:22 · Ezras Kohanim on Middos 2:5'),
    },
    he: {
      title: 'קירוי ארבע לשכות עזרת נשים',
      optionA: choice('סתם משנה ורמב״ם · קטורות (אינן מקורות)', 'ארבע הלשכות שבפינות עזרת הנשים לא היו מקורות כלל כדי שיעלה העשן לשמים.', 'משנה מדות ב, ה · רמב״ם הלכות בית הבחירה ה, ז'),
      optionB: choice('גגוני ארז היקפיים · חצר פתוחה במרכז', 'גגוני ארז היקפיים לאורך כתלי הלשכות מגינים על העצים, השמנים והדודים תוך הותרת פתח מרכזי רחב לשמים ולעשן.', 'רד״ק ומצודת דוד על יחזקאל מו, כב · עזרת כהנים על מדות ב, ה'),
    },
  },
  {
    key: 'beisHaMokedRoof', zone: 'second_temple', values: ['kipah_dome', 'flat_terrace'],
    focusAmos: { pos: [-34, 76, -126], target: [-80, 47, -68], fov: 52 },
    en: {
      title: 'Beis HaMoked Roof (Kipah Dome vs. Flat Hall)',
      optionA: choice('Middos & Rambam · Great vaulted stone dome (Kipah)', 'Middos 1:8 and Tamid 1:1 call Beis HaMoked a Kipah — a monumental vaulted stone dome rising over the great hearth hall on the northern Azarah wall.', 'Mishnah Middos 1:8 · Mishnah Tamid 1:1 · Rambam, Hilchos Beis HaBechirah 5:9'),
      optionB: choice('Rosh & Tiferes Yisrael · Flat terrace over interior vault', 'Reads Kipah as a vaulted interior hall crowned externally by a flat ashlar terrace and ten-tefach Ma’akeh parapet matching the adjacent chambers.', 'Rosh & Tiferes Yisrael on Middos 1:8'),
    },
    he: {
      title: 'גג בית המוקד (כיפה מול גג שטוח)',
      optionA: choice('משנה מדות ורמב״ם · כיפת אבן גדולה', 'משנה מדות א, ח ותמיד א, א מתארות את בית המוקד ככיפה ובניין גדול — כיפת אבן מונומנטלית מעל היכל המדורה שבכותל הצפוני.', 'משנה מדות א, ח · משנה תמיד א, א · רמב״ם הלכות בית הבחירה ה, ט'),
      optionB: choice('רא״ש ותפארת ישראל · גג שטוח מעל קמרון פנימי', 'מפרשים את הכיפה כחלל מקומר פנימי שגגו החיצון שטוח ומוקף מעקה אבן בן עשרה טפחים כיתר לשכות העזרה.', 'רא״ש ותפארת ישראל על מדות א, ח'),
    },
  },
  {
    key: 'shulchanTubes', zone: 'vessels_garments', values: ['chachamim_senifim', 'r_yehudah_no_senifim'],
    focusAmos: { pos: [-96, 13.3, -4.1], target: [-99, 12.4, -7], fov: 42 },
    en: {
      title: 'Shulchan Supports (Forked Senifim vs. Misgeres Only)',
      optionA: choice('Chachamim & Rambam · 4 forked Senifim + 28 half-reeds', 'Four forked golden Senifim uprights stand beside the Shulchan to support the twenty-eight split hollow half-reeds separating the twelve loaves.', 'Mishnah Menachos 11:6 · Bavli Menachos 94b, 97a · Rambam, Hilchos Beis HaBechirah 3:15'),
      optionB: choice('R’ Yehudah · Split half-reeds braced by Misgeres (no Senifim)', 'Per R’ Yehudah (Menachos 96a; Tosefta Menachos 11:3), there were no Senifim uprights — the 1-tefach Misgeres rim braced the loaves and split half-reeds directly.', 'Bavli Menachos 96a · Tosefta Menachos 11:3 · Rashi on Menachos 96a'),
    },
    he: {
      title: 'תמיכת לחם הפנים בשולחן (סניפים מול מסגרת בלבד)',
      optionA: choice('חכמים ורמב״ם · ארבעה סניפים מפוצלים ו־28 חצאי קנים', 'ארבעה סניפי זהב מפוצלים עומדים בצדי השולחן ונושאים את עשרים ושמונה חצאי הקנים החלולים המפרידים בין החלות.', 'משנה מנחות יא, ו · בבלי מנחות צד ע״ב, צז ע״א · רמב״ם הלכות בית הבחירה ג, טו'),
      optionB: choice('רבי יהודה · חצאי קנים בתמיכת המסגרת (ללא סניפים)', 'לדעת רבי יהודה (מנחות צו ע״א; תוספתא מנחות יא, ג) לא היו סניפים כלל — מסגרת השולחן בת הטפח העמידה את החלות ואת חצאי הקנים.', 'בבלי מנחות צו ע״א · תוספתא מנחות יא, ג · רש״י על מנחות צו ע״א'),
    },
  },
  {
    key: 'harHaBayisAlignment', zone: 'scale_mount', values: ['koren_rock', 'radbaz_tiferes', 'goren_south'],
    focusAmos: { pos: [320, 380, 340], target: [-60, 12, 20], fov: 62 },
    en: {
      title: 'Har HaBayis & Even HaShtiyah Alignment',
      optionA: choice('R’ Zalman Koren · Even HaShtiyah at Dome of the Rock', 'Anchors the Kodesh HaKodashim and Even HaShtiyah directly on the exposed bedrock beneath the Dome of the Rock, aligning the 500 × 500 sacred square with the central plateau.', 'R’ Zalman Koren, Chatzeros Beis Hashem · Kaftor VaFerach Ch. 6 · Mishnah Middos 2:1'),
      optionB: choice('Radbaz & Tiferes Yisrael · Northern Placement (“Rubo min HaDarom”)', 'Shifts the 500 × 500 sacred precinct northward so the largest open expanse lies to the south (“rubo min haDarom”, Middos 2:1), following Radbaz’s testimony and Tiferes Yisrael.', 'Shu”t HaRadbaz II:691 · Mishnah Middos 2:1 · Tiferes Yisrael on Middos 2:1'),
      optionC: choice('R’ Shlomo Goren · Southern Shift on the Mount', 'Places the Sanctuary and 500 × 500 precinct slightly further south on the Herodian platform to reconcile the retaining walls, southern gates, and bedrock contours.', 'R’ Shlomo Goren, Har HaBayis (1992) · Mishnah Middos 2:1'),
    },
    he: {
      title: 'מיקום המקדש ואבן השתייה בהר הבית',
      optionA: choice('הרב זלמן קורן · אבן השתייה בכיפת הסלע', 'מעמיד את קודש הקודשים ואבן השתייה ישירות על הסלע שתחת כיפת הסלע, ומיישר את ריבוע חמש מאות האמות עם הרמה המרכזית.', 'הרב זלמן קורן, חצרות בית ה׳ · כפתור ופרח פרק ו · משנה מדות ב, א'),
      optionB: choice('רדב״ז ותפארת ישראל · מיקום צפוני (״רובו מן הדרום״)', 'מסיט את מתחם חמש מאות האמות צפונה כדי שהשטח הפנוי הרחב ביותר יהיה בדרום (״רובו מן הדרום״, מדות ב, א), כעדות הרדב״ז ופירוש תפארת ישראל.', 'שו״ת הרדב״ז ח״ב סי׳ תרצא · משנה מדות ב, א · תפארת ישראל על מדות ב, א'),
      optionC: choice('הרב שלמה גורן · הסטה דרומה על הר הבית', 'ממקם את ההיכל וריבוע חמש מאות האמות מעט דרומה יותר על המתחם ההרודיאני להתאמת כתלי התמך, שערי הדרום ופני הסלע.', 'הרב שלמה גורן, הר הבית (תשנ״ב) · משנה מדות ב, א'),
    },
  },
  {
    key: 'techeilesHue', zone: 'vessels_garments', values: ['murex_sky', 'radzyn_indigo'],
    focusAmos: { pos: [-94.6, 11.9, 2.4], target: [-93.6, 11.5, 0], fov: 38 },
    en: {
      title: 'Hue of Techeiles Wool',
      optionA: choice('Rav Herzog · Murex Sky / Royal Blue', 'Sunlit sky-blue to royal-blue wool dyed from the Mediterranean Murex trunculus (Argamon Keihei Kotzim), matching the Talmudic comparison of Techeiles to the sea and the sky.', 'Bavli Menachos 43b · Chullin 89a · Rav Yitzchak Isaac HaLevi Herzog, Hebrew Porphyrology'),
      optionB: choice('Radzyner Rebbe · Deep Sea-Indigo', 'Deep, rich sea-indigo wool following the Radzyner Rebbe’s classic monographs on the Chilazon and the dark azure shade of the deep ocean.', 'Radzyner Rebbe, Sefunei Temunei Chol · Pesil Techeiles · Rambam, Hilchos Tzitzis 2:1'),
    },
    he: {
      title: 'גוון צמר התכלת',
      optionA: choice('הרב הרצוג · תכלת שמים (ארגמון קהה קוצים)', 'צמר בגוון כחול־שמים מלכותי המופק מחילזון הארגמון קהה הקוצים, כמאמר חז״ל שהתכלת דומה לים וים דומה לרקיע.', 'בבלי מנחות מג ע״ב · בבלי חולין פט ע״א · הרב יצחק אייזיק הלוי הרצוג'),
      optionB: choice('האדמו״ר מראדזין · תכלת עמוקה (כחול ים כהה)', 'צמר בגוון כחול־אינדיגו עמוק של לב הים, על פי חיבורי האדמו״ר מראדזין בספוני טמוני חול ופתיל תכלת.', 'האדמו״ר מראדזין, ספוני טמוני חול · פתיל תכלת · רמב״ם הלכות ציצית ב, א'),
    },
  },
  {
    key: 'mishkanYeriosSide', zone: 'sanctuary', values: ['rashi_outside', 'ramban_inside'],
    focusAmos: { pos: [-96, 8, 12], target: [-114, 5, 0], fov: 50 },
    en: {
      title: 'Mishkan Yeri’os Draping (Outside vs. Inside Kerashim)',
      optionA: choice('Rashi · Draped Outside the Kerashim', 'The ten woven tapestry curtains of Techeiles, Argaman, Tola’as Shani, and linen drape over the roof and down the outer face of the gilded planks, leaving the bottom amah of sockets visible.', 'Shemos 26:1 · Rashi there · Bavli Shabbos 28b, 98b'),
      optionB: choice('Ramban · Hung Inside Lining the Walls', 'The patterned Yeri’os hang along the inner walls of the Mishkan facing the sanctuary interior so their woven Cheruvim line the room rather than being hidden behind the goat-hair curtains.', 'Ramban on Shemos 26:1 · Shemos 26:1–6'),
    },
    he: {
      title: 'יריעות המשכן (מחוץ לקרשים מול מבפנים)',
      optionA: choice('רש״י · פרושות מחוץ לקרשים', 'עשר יריעות התכלת, הארגמן, תולעת השני והשש פרושות על הגג ויורדות מבחוץ על גבי הקרשים המצופים זהב, ואמת האדנים מגולה למטה.', 'שמות כו, א · רש״י שם · בבלי שבת כח ע״ב, צח ע״ב'),
      optionB: choice('רמב״ן · תלויות מבפנים על פני הקרשים', 'היריעות המעוטרות בכרובים תלויות מבפנים על פני כתלי המשכן כדי שיראו בתוך הקודש ולא יתכסו תחת יריעות העיזים.', 'רמב״ן על שמות כו, א · שמות כו, א–ו'),
    },
  },
  {
    key: 'rishonTenVessels', zone: 'vessels_garments', values: ['all_ten_active', 'moshe_only'],
    focusAmos: { pos: [-76, 7, 0], target: [-98, 2, 0], fov: 56 },
    en: {
      title: 'King Shlomo’s Ten Shulchanos & Ten Menoros',
      optionA: choice('R’ Yose b’R’ Yehudah & R’ Elazar b’R’ Shammua · All Ten Active', 'All ten golden tables made by King Shlomo held arranged loaves of Lechem HaPanim, and all ten golden Menoros flanking Moshe’s were kindled in the First Temple Heichal.', 'Bavli Menachos 98b–99a · Melachim I 7:48–49 · Divrei HaYamim II 4:7–8'),
      optionB: choice('Tanna Kamma & Rambam · Only Moshe’s Original Active', 'Although King Shlomo placed ten tables and ten Menoros in the Heichal, only Moshe’s original Shulchan held the Lechem HaPanim and only Moshe’s original Menorah was kindled.', 'Bavli Menachos 99a · Rambam, Hilchos Beis HaBechirah 3:12'),
    },
    he: {
      title: 'עשרת השולחנות ועשר המנורות של שלמה',
      optionA: choice('רבי יוסי ברבי יהודה ורבי אלעזר בן שמוע · כולם בשימוש', 'על כל עשרת השולחנות שעשה שלמה סידרו את לחם הפנים, ואת כל עשר מנורות הזהב שבהיכל הדליקו בבית ראשון.', 'בבלי מנחות צח ע״ב–צט ע״א · מלכים א ז, מח–מט · דברי הימים ב ד, ז–ח'),
      optionB: choice('תנא קמא ורמב״ם · רק שולחנו ומנורתו של משה בשימוש', 'אף ששלמה העמיד עשרה שולחנות ועשר מנורות בהיכל, לא סידרו אלא על שולחנו של משה ולא הדליקו אלא במנורתו של משה.', 'בבלי מנחות צט ע״א · רמב״ם הלכות בית הבחירה ג, יב'),
    },
  },
  {
    key: 'nerMaaraviWicks', zone: 'vessels_garments', values: ['middle_inward', 'westernmost', 'second_east'],
    focusAmos: { pos: [-103.5, 13.0, 5.2], target: [-99, 12.6, 6.5], fov: 40 },
    en: {
      title: 'Ner Maaravi & Menorah Wick Orientation',
      optionA: choice('R’ Elazar b’R’ Shimon & Rambam · Middle Lamp West, Six Inward', 'With the Menorah aligned north–south, the central shaft lamp faces west toward the Kodesh HaKodashim (Ner Maaravi), and the three lamps on either side angle inward toward the central shaft.', 'Bavli Menachos 98b · Bavli Shabbos 22b · Rambam, Hilchos Beis HaBechirah 3:8'),
      optionB: choice('Rebbi · Westernmost Lamp Perpetual', 'With the Menorah aligned east–west, the westernmost lamp at the end nearest the Paroches is the perpetual Ner Maaravi burning before Hashem.', 'Bavli Menachos 98b · Bamidbar 8:2'),
      optionC: choice('Sifra Emor & Megillah 21b · Second Lamp from East Perpetual', 'Identifies the miraculous perpetual Ner Maaravi as the second lamp from the eastern end of the Menorah, from which the remaining lamps were kindled.', 'Sifra Emor 13:8 · Bavli Megillah 21b · Bavli Yoma 39a'),
    },
    he: {
      title: 'נר מערבי וכיוון פתילות המנורה',
      optionA: choice('רבי אלעזר ברבי שמעון ורמב״ם · נר אמצעי למערב וששת הנרות כלפיו', 'כשהמנורה עומדת בין צפון לדרום, הנר האמצעי פונה כלפי מערב אל קודש הקודשים, וששת הנרות שמשני צדדיו פונים כלפי הקנה האמצעי.', 'בבלי מנחות צח ע״ב · בבלי שבת כב ע״ב · רמב״ם הלכות בית הבחירה ג, ח'),
      optionB: choice('רבי · הנר המערבי ביותר תדיר', 'כשהמנורה עומדת ממזרח למערב, הנר המערבי ביותר הסמוך לפרוכת הוא הנר המערבי שדלק בתמידות לפני ה׳.', 'בבלי מנחות צח ע״ב · במדבר ח, ב'),
      optionC: choice('ספרא אמור ומגילה כא ע״ב · הנר השני מן המזרח תדיר', 'מזהה את הנר המערבי שדלק בנס כנר השני מן הצד המזרחי של המנורה, וממנו הדליקו את שאר הנרות.', 'ספרא אמור יג, ח · בבלי מגילה כא ע״ב · בבלי יומא לט ע״א'),
    },
  },
  {
    key: 'menorahGoblets', zone: 'vessels_garments', values: ['upright', 'inverted_rambam'],
    focusAmos: { pos: [-103.2, 12.6, 5.5], target: [-99, 12.0, 6.5], fov: 38 },
    en: {
      title: 'Orientation of the Menorah Goblets (Gevi’im)',
      optionA: choice('Rashi & Rambam Text · Upright Alexandrian Goblets', 'The twenty-two almond-blossom goblets open upward like tall narrow Alexandrian drinking cups along the central shaft and six branches.', 'Shemos 25:33 · Rashi there · Rambam, Hilchos Beis HaBechirah 3:9'),
      optionB: choice('Rambam Autograph Drawing · Inverted Conical Goblets', 'Follows Rambam’s own manuscript diagram in his Commentary to the Mishnah (expounded in Likkutei Sichos), showing inverted conical triangular goblets with the wider base facing down.', 'Rambam, Peirush HaMishnayos, Menachos 3:7 · Likkutei Sichos Vol. 21 Terumah'),
    },
    he: {
      title: 'כיוון גביעי המנורה',
      optionA: choice('רש״י ולשון הרמב״ם · גביעים זקופים ככוסות אלכסנדריים', 'עשרים ושנים הגביעים המשוקדים פונים כלפי מעלה ככוסות אלכסנדריים ארוכים וקצרים על הקנה המרכזי וששת הקנים.', 'שמות כה, לג · רש״י שם · רמב״ם הלכות בית הבחירה ג, ט'),
      optionB: choice('ציור הרמב״ם בפירוש המשנה · גביעים הפוכים מחודדים', 'על פי כתב יד ציור הרמב״ם בפירוש המשנה (וכמבואר בליקוטי שיחות), הגביעים משולשים והפוכים כשחלקם הרחב פונה כלפי מטה.', 'רמב״ם פירוש המשנה למנחות ג, ז · ליקוטי שיחות חלק כא תרומה'),
    },
  },
  {
    key: 'meilBellsPlacement', zone: 'vessels_garments', values: ['between_pomegranates', 'inside_pomegranates'],
    focusAmos: { pos: [-94.6, 11.1, 2.4], target: [-93.6, 11, 0], fov: 37 },
    en: {
      title: 'Placement of the Me’il Bells & Pomegranates',
      optionA: choice('Rashi, Rashbam & Rambam · Alternating Between Pomegranates', 'Each golden bell hangs visibly along the hem of the Techeiles Me’il directly between two solid woven pomegranates (“a golden bell and a pomegranate”).', 'Shemos 28:33–34 · Rashi & Rashbam there · Rambam, Hilchos Klei HaMikdash 9:4'),
      optionB: choice('Ramban · Enclosed Inside Hollow Pomegranates', 'Reads “between them” (b’socham) as inside: the golden bells hang tucked within hollow woven pomegranates so they chime from inside the fruit around the hem.', 'Ramban on Shemos 28:31, 39:25–26 · Ra’avad on Hilchos Klei HaMikdash 9:4'),
    },
    he: {
      title: 'מיקום פעמוני המעיל ביחס לרימונים',
      optionA: choice('רש״י, רשב״ם ורמב״ם · פעמון ורימון לסירוגין', 'כל פעמון זהב תלוי בגלוי בשולי מעיל התכלת בין שני רימונים ארוגים (״פעמון זהב ורימון״ לסירוגין).', 'שמות כח, לג–לד · רש״י ורשב״ם שם · רמב״ם הלכות כלי המקדש ט, ד'),
      optionB: choice('רמב״ן · הפעמונים בתוך הרימונים החלולים', 'מפרש ״בתוכם״ כפשוטו: פעמוני הזהב נתונים בתוך הרימונים החלולים הארוגים ומצלצלים מתוכם סביב שולי המעיל.', 'רמב״ן על שמות כח, לא; לט, כה–כו · ראב״ד על הלכות כלי המקדש ט, ד'),
    },
  },
  {
    key: 'soregMaterial', zone: 'courts_gates', values: ['limestone_lattice', 'wooden_slats'],
    focusAmos: { pos: [193, 10, 22], target: [172, 2, 10], fov: 55 },
    en: {
      title: 'Soreg Lattice Material (Stone vs. Wooden Slats)',
      optionA: choice('Pierced Limestone Balustrade', 'A ten-tefach-high carved pierced Jerusalem limestone lattice enclosing the Chel, matching the classical Herodian stone balustrade tradition.', 'Mishnah Middos 2:3 · Rambam, Hilchos Beis HaBechirah 5:3'),
      optionB: choice('Bartenura, Tiferes Yisrael & Aruch HaShulchan HaAsid · Wooden Slats', 'Follows Bartenura, Tiferes Yisrael, and Aruch HaShulchan HaAsid reading Soreg (Middos 2:3) as diagonal woven wooden slats (dappei etz) interlaced like a lattice bed-frame.', 'Bartenura & Tiferes Yisrael on Middos 2:3 · Aruch HaShulchan HaAsid, Beis HaBechirah 14:4'),
    },
    he: {
      title: 'חומר הסורג (אבן מגולפת מול דפי עץ)',
      optionA: choice('סורג אבן גיר מגולפת', 'מחיצת אבן גיר ירושלמית מסורגת בגובה עשרה טפחים המקיפה את החיל, כמסורת סורג האבן של בית שני.', 'משנה מדות ב, ג · רמב״ם הלכות בית הבחירה ה, ג'),
      optionB: choice('ברטנורא, תפארת ישראל וערוך השולחן העתיד · דפי עץ שזורים', 'לפי הברטנורא, תפארת ישראל וערוך השולחן העתיד (מדות ב, ג) היה הסורג עשוי דפי עץ ארוגים באלכסון כמין מיטה מסורגת.', 'ברטנורא ותפארת ישראל על מדות ב, ג · ערוך השולחן העתיד, בית הבחירה יד, ד'),
    },
  },
  {
    key: 'altarMaarachos', zone: 'azarah_altar', values: ['r_yose_three', 'r_meir_four', 'r_yehudah_two'],
    focusAmos: { pos: [17, 25, 16], target: [1, 14, 2], fov: 60 },
    en: {
      title: 'Number of Fires (Ma’arachos) on the Outer Altar',
      optionA: choice('R’ Yose & Rambam · 3 Daily / 4 on Yom Kippur', 'Three daily woodpiles burn on the Outer Altar — the Great Fire for sacrifices, the Ketores coal fire, and the perpetual fire-maintenance pyre — plus a fourth on Yom Kippur.', 'Mishnah Yoma 4:6 · Bavli Yoma 45a · Rambam, Hilchos Temidin 2:1–4'),
      optionB: choice('R’ Meir · 4 Daily / 5 on Yom Kippur', 'Adds a fourth daily woodpile for burning any unconsumed limbs and fats remaining overnight, rising to five fires on Yom Kippur.', 'Mishnah Yoma 4:6 · Bavli Yoma 45a–b'),
      optionC: choice('R’ Yehudah · 2 Daily / 3 on Yom Kippur', 'Counts two daily fires on the altar hearth (the Great Fire and the Ketores coal fire), adding a third fire specifically for the Yom Kippur incense coals.', 'Mishnah Yoma 4:6 · Bavli Yoma 45a'),
    },
    he: {
      title: 'מספר מערכות האש על המזבח החיצון',
      optionA: choice('רבי יוסי ורמב״ם · שלוש מערכות (ארבע ביום הכיפורים)', 'בכל יום סדורות שלוש מערכות על המזבח — המערכה הגדולה, מערכה שנייה של קטורת ומערכה שלישית לקיום האש — וביום הכיפורים נוספת רביעית.', 'משנה יומא ד, ו · בבלי יומא מה ע״א · רמב״ם הלכות תמידין ומוספין ב, א–ד'),
      optionB: choice('רבי מאיר · ארבע מערכות (חמש ביום הכיפורים)', 'מוסיף מערכה רביעית בכל יום להקטרת איברים ופדרים שלא נתאכלו מבעוד ערב, וביום הכיפורים חמש מערכות.', 'משנה יומא ד, ו · בבלי יומא מה ע״א–ע״ב'),
      optionC: choice('רבי יהודה · שתי מערכות (שלוש ביום הכיפורים)', 'מונה שתי מערכות בכל יום (המערכה הגדולה ומערכת הקטורת), וביום הכיפורים נוספת מערכה שלישית לגחלי קטורת היום.', 'משנה יומא ד, ו · בבלי יומא מה ע״א'),
    },
  },
  {
    key: 'aronFateCutaway', zone: 'sanctuary', values: ['hidden_under_devir', 'exiled_bavel'],
    focusAmos: { pos: [-111.5, -6.4, 11.4], target: [-124, -10.3, 0], fov: 50 },
    en: {
      title: 'Fate of the Aron HaBris in the Subterranean Cutaway',
      optionA: choice('R’ Yehudah ben Lakish & Rambam · Hidden Beneath the Devir', 'King Yoshiyahu concealed the Aron HaBris, the Jar of Manna, Aharon’s flowering staff, and the anointing oil in King Shlomo’s deep subterranean vaults beneath the Kodesh HaKodashim.', 'Bavli Yoma 53b–54a · Rambam, Hilchos Beis HaBechirah 4:1'),
      optionB: choice('R’ Eliezer & R’ Shimon ben Yochai · Exiled to Bavel', 'Holds that the Aron HaBris was carried into exile in Babylonia at the destruction of the First Temple, leaving the subterranean chamber beneath the Devir empty.', 'Bavli Yoma 53b · Yerushalmi Shekalim 6:1'),
    },
    he: {
      title: 'מקום ארון הברית בחתך התת־קרקעי',
      optionA: choice('רבי יהודה בן לקיש ורמב״ם · גנוז מתחת לדביר', 'המלך יאשיהו גנז את ארון הברית עם צנצנת המן, מטה אהרון ושמן המשחה במטמוניות העמוקות והעקלקלות שהכין שלמה מתחת לקודש הקודשים.', 'בבלי יומא נג ע״ב–נד ע״א · רמב״ם הלכות בית הבחירה ד, א'),
      optionB: choice('רבי אליעזר ורבי שמעון בן יוחאי · גלה לבבל', 'סוברים שארון הברית גלה לבבל בחורבן בית ראשון, והחדר התת־קרקעי שמתחת לדביר עומד ריק.', 'בבלי יומא נג ע״ב · ירושלמי שקלים ו, א'),
    },
  },
  {
    key: 'sheniParochesCount', zone: 'second_temple', values: ['double_traksin', 'r_yose_single'],
    focusAmos: { pos: [-96, 28, 3], target: [-113, 30, 0], fov: 62 },
    en: {
      title: 'Bayis Sheni Paroches (Two Offset Curtains vs. Single)',
      optionA: choice('Tanna Kamma & Rambam · Two Offset Curtains (Amah Traksin)', 'Because of the halachic doubt whether the one-amah Traksin wall belonged to the Heichal or the Devir, two curtains hung one amah apart — outer folded back on the south, inner on the north.', 'Mishnah Yoma 5:1 · Bavli Yoma 51b–52b · Rambam, Hilchos Beis HaBechirah 4:2'),
      optionB: choice('R’ Yose · One Single Paroches', 'R’ Yose rules that only a single Paroches separated the Heichal from the Kodesh HaKodashim in the Second Temple, as written “and the Paroches shall divide for you” (Shemos 26:33).', 'Mishnah Yoma 5:1 · Bavli Yoma 51b · Shemos 26:33'),
    },
    he: {
      title: 'מספר הפרוכות בבית שני (שתיים מול אחת)',
      optionA: choice('תנא קמא ורמב״ם · שתי פרוכות (אמה טרקסין)', 'מפני הספק אם אמה טרקסין קדושתה כלפנים או כלחוץ תלו שתי פרוכות וביניהן אמה — החיצונה פרופה מן הדרום והפנימית מן הצפון.', 'משנה יומא ה, א · בבלי יומא נא ע״ב–נב ע״ב · רמב״ם הלכות בית הבחירה ד, ב'),
      optionB: choice('רבי יוסי · פרוכת אחת בלבד', 'רבי יוסי אומר שלא הייתה שם אלא פרוכת אחת בלבד המבדילה בין ההיכל לקודש הקודשים, שנאמר ״והבדילה הפרוכת לכם״ (שמות כו, לג).', 'משנה יומא ה, א · בבלי יומא נא ע״ב · שמות כו, לג'),
    },
  },
  {
    key: 'mishkanRamTachash', zone: 'sanctuary', values: ['two_coverings', 'single_composite'],
    focusAmos: { pos: [-150, 18, 14], target: [-131.6, 6.5, 1], fov: 55 },
    en: {
      title: 'Mishkan Upper Skin Coverings (Ram & Tachash)',
      optionA: choice('R’ Yehudah · Two separate stacked coverings', 'Red-dyed ram skins form a complete lower covering beneath a distinct uppermost covering of many-colored Tachash skins.', 'Bavli Shabbos 28a · Shemos 26:14 · Rashi there'),
      optionB: choice('R’ Nechemyah · Single composite covering', 'Red-dyed ram skins and Tachash skins are joined into one single upper covering — half red ram skins and half Tachash skins.', 'Bavli Shabbos 28a · Shemos 26:14'),
    },
    he: {
      title: 'מכסה עורות האילים והתחשים במשכן',
      optionA: choice('רבי יהודה · שני מכסאות נפרדים זה על גבי זה', 'עורות אילים מאדמים משמשים מכסה שלם תחתון, ומעליו מכסה עליון נפרד של עורות תחשים מרובי גוונים.', 'בבלי שבת כח ע״א · שמות כו, יד · רש״י שם'),
      optionB: choice('רבי נחמיה · מכסה אחד מחובר (חציו אילים וחציו תחשים)', 'עורות האילים המאדמים ועורות התחשים מחוברים למכסה עליון אחד — חציו עורות אילים וחציו עורות תחשים.', 'בבלי שבת כח ע״א · שמות כו, יד'),
    },
  },
  {
    key: 'mishkanKlaimWeave', zone: 'courts_gates', values: ['woven_linen', 'netted_mesh'],
    focusAmos: { pos: [-19, 13, 13], target: [-49, 3, 0], fov: 55 },
    en: {
      title: 'Mishkan Courtyard Hangings (Kela’im Weave)',
      optionA: choice('Ibn Ezra & Rambam · Tightly woven opaque linen', 'Dense, opaque twisted fine-linen hangings enclose the 100 × 50 amah courtyard along its sixty pillars.', 'Shemos 27:9 · Ibn Ezra there · Rambam, Hilchos Beis HaBechirah 1:1'),
      optionB: choice('Rashi · Netted sail-mesh (Nekavim Nekavim)', 'Semi-open netted openwork woven like a ship’s sail (kela sefinah, nekavim nekavim) rather than solid opaque cloth.', 'Shemos 27:9 · Rashi there'),
    },
    he: {
      title: 'אריגת קלעי חצר המשכן',
      optionA: choice('אבן עזרא ורמב״ם · בד שש משזר אטום', 'יריעות פשתן שזור ארוגות בצפיפות ואטומות המקיפות את חצר מאה על חמישים האמה על שישים עמודיה.', 'שמות כז, ט · אבן עזרא שם · רמב״ם הלכות בית הבחירה א, א'),
      optionB: choice('רש״י · מעשה רשת נקבים נקבים (כקלע ספינה)', 'קלעים ארוגים כמין רשת פתוחה למחצה, נקבים נקבים כקלעי הספינה, ולא כאריג אטום.', 'שמות כז, ט · רש״י שם'),
    },
  },
  {
    key: 'yamShelShlomoShape', zone: 'vessels_garments', values: ['square_cylinder', 'full_cylinder'],
    focusAmos: { pos: [-23, 9, 56], target: [-38, 5, 46], fov: 55 },
    en: {
      title: 'Shape of the Yam Shel Shlomo',
      optionA: choice('Rashi & Tosafos · 3-amah square base + 2-amah round top', 'Following Eruvin 14a–b, the lower three amos of the bronze Sea are square and the upper two amos are cylindrical, reconciling its 2,000-bath capacity.', 'Bavli Eruvin 14a–b · Rashi & Tosafos there · I Melachim 7:23–26'),
      optionB: choice('Radak & Ralbag · Full 5-amah circular flared bowl', 'A continuous five-amah circular flared cylindrical bronze basin (ten amos across) resting atop the twelve oxen.', 'I Melachim 7:23–26 · Radak & Ralbag there · II Divrei HaYamim 4:2–5'),
    },
    he: {
      title: 'צורת ים שלמה',
      optionA: choice('רש״י ותוספות · שלוש אמות מרובעות למטה ושתיים עגולות למעלה', 'על פי עירובין יד ע״א–ע״ב, שלוש האמות התחתונות של הים מרובעות ושתיים העליונות עגולות, וכך מתיישב קיבולו של אלפיים בת.', 'בבלי עירובין יד ע״א–ע״ב · רש״י ותוספות שם · מלכים א ז, כג–כו'),
      optionB: choice('רד״ק ורלב״ג · אגן עגול מלא בגובה חמש אמות', 'אגן נחושת עגול ומתרחב לכל חמש אמות גובהו (בקוטר עשר אמות) על גבי שנים עשר הבקר.', 'מלכים א ז, כג–כו · רד״ק ורלב״ג שם · דברי הימים ב ד, ב–ה'),
    },
  },
  {
    key: 'yachinBoazPlacement', zone: 'sanctuary', values: ['before_ulam', 'inside_ulam'],
    focusAmos: { pos: [-20, 16, 38], target: [-55, 14, 0], fov: 55 },
    en: {
      title: 'Placement of Yachin & Boaz Pillars',
      optionA: choice('Rashi & Ralbag · Freestanding 18-amah pillars before Ulam', 'Two monumental freestanding 18-amah bronze columns with 5-amah capitals stand outside in front of the Ulam facade.', 'I Melachim 7:15, 21 · II Divrei HaYamim 3:15 · Rashi & Ralbag there'),
      optionB: choice('Radak · 17½-amah shafts inside the Ulam porch', 'Reconciling Melachim (18 amos) and Divrei HaYamim (35 amos combined), the 17½-amah bronze shafts stand inside the Ulam porch beneath the lintel.', 'Radak on I Melachim 7:15, 21 & II Divrei HaYamim 3:15'),
    },
    he: {
      title: 'מיקום עמודי יכין ובעז',
      optionA: choice('רש״י ורלב״ג · עמודים חופשיים בני 18 אמה לפני האולם', 'שני עמודי נחושת עומדים בפני עצמם בגובה 18 אמה ועליהם כותרות בנות 5 אמות לפני חזית האולם.', 'מלכים א ז, טו, כא · דברי הימים ב ג, טו · רש״י ורלב״ג שם'),
      optionB: choice('רד״ק · עמודים בני 17.5 אמות בתוך האולם תחת המשקוף', 'ליישוב 18 האמות שבמלכים מול 35 האמות שבדברי הימים, עמודי הנחושת בני שבע עשרה אמה ומחצה ניצבים בתוך האולם מתחת למשקוף.', 'רד״ק על מלכים א ז, טו, כא ועל דברי הימים ב ג, טו'),
    },
  },
  {
    key: 'shulchanDimensions', zone: 'vessels_garments', values: ['r_meir_12x6', 'r_yehudah_10x5'],
    focusAmos: { pos: [-95, 13.3, -3.5], target: [-99, 12, -7], fov: 49 },
    en: {
      title: 'Shulchan Dimensions (6-Tefach vs. 5-Tefach Amah)',
      optionA: choice('R’ Meir · 12 × 6 tefachim (6-tefach amah)', 'Measured in six-tefach amos: a 12 × 6 tefachim tabletop with a 2-tefach central gap between the two stacks and 2-tefach raised loaf walls.', 'Mishnah Menachos 11:5 · Mishnah Keilim 17:9–10 · Bavli Menachos 96a'),
      optionB: choice('R’ Yehudah · 10 × 5 tefachim (5-tefach amah)', 'Measured in five-tefach vessel amos: a 10 × 5 tefachim tabletop with zero central gap between the stacks and 2½-tefach raised loaf walls.', 'Mishnah Menachos 11:5 · Mishnah Keilim 17:10 · Bavli Menachos 96a'),
    },
    he: {
      title: 'מידות השולחן (אמה בת שישה מול חמישה טפחים)',
      optionA: choice('רבי מאיר · 12 על 6 טפחים (אמה בת שישה טפחים)', 'נמדד באמה בת שישה טפחים: שולחן בן 12 על 6 טפחים, רווח של 2 טפחים בין שתי המערכות ודפנות לחם בגובה 2 טפחים.', 'משנה מנחות יא, ה · משנה כלים יז, ט–י · בבלי מנחות צו ע״א'),
      optionB: choice('רבי יהודה · 10 על 5 טפחים (אמה בת חמישה טפחים)', 'נמדד באמת הכלים בת חמישה טפחים: שולחן בן 10 על 5 טפחים ללא רווח מרכזי בין המערכות ודפנות לחם בגובה 2.5 טפחים.', 'משנה מנחות יא, ה · משנה כלים יז, י · בבלי מנחות צו ע״א'),
    },
  },
  {
    key: 'beisHaMitbachayimGrid', zone: 'azarah_altar', values: ['six_by_four', 'four_by_six'],
    focusAmos: { pos: [19, 23, -18], target: [0, 5, -29], fov: 61 },
    en: {
      title: 'Beis HaMitbachayim Slaughtering Rings Grid',
      optionA: choice('Tanna Kamma · 6 rows × 4 rings (24 total)', 'Six rows of four slaughtering rings fixed in the pavement north of the altar, corresponding to the twenty-four priestly Mishmaros.', 'Mishnah Middos 3:5 · Rambam, Hilchos Beis HaBechirah 5:13'),
      optionB: choice('Yesh Omrim · 4 rows × 6 rings (24 total)', 'Four rows of six slaughtering rings arranged north of the altar, totaling the same twenty-four rings in a transposed grid.', 'Mishnah Middos 3:5 (Yesh Omrim)'),
    },
    he: {
      title: 'סידור טבעות בית המטבחיים',
      optionA: choice('תנא קמא · שישה סדרים של ארבע טבעות (24 טבעות)', 'שישה סדרים ובהם ארבע טבעות שחיטה בכל סדר מצפון למזבח, כנגד עשרים וארבע משמרות הכהונה.', 'משנה מדות ג, ה · רמב״ם הלכות בית הבחירה ה, יג'),
      optionB: choice('יש אומרים · ארבעה סדרים של שש טבעות (24 טבעות)', 'ארבעה סדרים ובהם שש טבעות שחיטה בכל סדר מצפון למזבח — אותן עשרים וארבע טבעות בסידור הפוך.', 'משנה מדות ג, ה (יש אומרים)'),
    },
  },
  {
    key: 'roofMaakehHeight', zone: 'sanctuary', values: ['three_plus_one', 'four_excluded'],
    focusAmos: { pos: [-37, 117, 32], target: [-51, 108, 27], fov: 38 },
    en: {
      title: 'Roof Parapet (Ma’akeh) & Kaleh Orev Height',
      optionA: choice('Tanna Kamma & Rambam · 3-amah parapet + 1-amah Kaleh Orev (100 total)', 'A three-amah stone Ma’akeh parapet topped by the one-amah iron Kaleh Orev completes the exact 100-amah height of the Sanctuary.', 'Mishnah Middos 4:6 · Rambam, Hilchos Beis HaBechirah 4:3'),
      optionB: choice('R’ Yehudah · 4-amah parapet + Kaleh Orev above (101 total)', 'R’ Yehudah excludes the iron Kaleh Orev from the 100-amah count and raises the stone parapet to four amos, giving 101 amos overall with the Kaleh Orev.', 'Mishnah Middos 4:6 (R’ Yehudah)'),
    },
    he: {
      title: 'גובה מעקה הגג וכלה עורב',
      optionA: choice('תנא קמא ורמב״ם · מעקה 3 אמות וכלה עורב אמה (סך הכול 100 אמות)', 'מעקה אבן בגובה שלוש אמות ועליו כלה עורב של ברזל בגובה אמה משלימים בדיוק מאה אמות לגובה ההיכל.', 'משנה מדות ד, ו · רמב״ם הלכות בית הבחירה ד, ג'),
      optionB: choice('רבי יהודה · מעקה 4 אמות וכלה עורב מעליו (101 אמות)', 'רבי יהודה מוציא את כלה עורב ממניין מאה האמות ומעמיד את מעקה האבן על ארבע אמות, כך שעם כלה עורב הגובה הכולל הוא מאה ואחת אמות.', 'משנה מדות ד, ו (רבי יהודה)'),
    },
  },
  {
    key: 'herodianMarbleCourses', zone: 'second_temple', values: ['three_stones', 'two_stones'],
    focusAmos: { pos: [-18, 62, 42], target: [-51, 58, 28], fov: 46 },
    en: {
      title: 'Herodian Marble Courses (Three Stones vs. Two)',
      optionA: choice('Ika d’amri · Three stones (Shish, Kachal & Marmora)', 'Alternating recessed and projecting wave courses of white Shish, blue-gray Kachal, and veined Marmora marble.', 'Bavli Bava Basra 4a · Bavli Sukkah 51b'),
      optionB: choice('Rabbah · Two stones only (Shish & Marmora)', 'Alternating stepped courses of white Shish and veined Marmora marble alone, omitting the blue-gray Kachal stone.', 'Bavli Bava Basra 4a (Rabbah) · Bavli Sukkah 51b'),
    },
    he: {
      title: 'נדבכי השיש בבניין הורדוס (שלושה גוונים מול שניים)',
      optionA: choice('איכא דאמרי · שלושה סוגי אבנים (שישא, כוחלא ומרמרא)', 'נדבכים בולטים ושקועים לסירוגין מאבני שיש לבן, כוחל כחלחל ומרמרא משורגת, הנראים כגלי הים.', 'בבלי בבא בתרא ד ע״א · בבלי סוכה נא ע״ב'),
      optionB: choice('רבה · שני סוגי אבנים בלבד (שישא ומרמרא)', 'נדבכים מדורגים מאבני שיש לבן ומרמרא בלבד ללא אבני הכוחל הכחלחל.', 'בבלי בבא בתרא ד ע״א (רבה) · בבלי סוכה נא ע״ב'),
    },
  },
  {
    key: 'nikanorStepsCurve', zone: 'courts_gates', values: ['convex_drum', 'concave_bowl'],
    focusAmos: { pos: [142, 16, 12], target: [108, 3, 0], fov: 54 },
    en: {
      title: 'Curve of the Fifteen Nikanor Steps',
      optionA: choice('Tosefos Yom Tov & Tiferes Yisrael · Convex semicircular drum', 'Fifteen semicircular steps projecting outward to the east into Ezras Nashim like half a round threshing floor.', 'Mishnah Middos 2:5 · Tosefos Yom Tov & Tiferes Yisrael there'),
      optionB: choice('Concave half-moon · Recessed amphitheater curve', 'Fifteen semicircular steps recessed inward curving westward like a concave half-moon amphitheater before Nikanor Gate.', 'Mishnah Middos 2:5 · Rambam, Hilchos Beis HaBechirah 6:2'),
    },
    he: {
      title: 'כיוון עיקול חמש עשרה מעלות ניקנור',
      optionA: choice('תוספות יום טוב ותפארת ישראל · חצי גורן בולטת למזרח', 'חמש עשרה מעלות מעוגלות הבולטות כלפי חוץ למזרח אל תוך עזרת הנשים כחצי גורן עגולה.', 'משנה מדות ב, ה · תוספות יום טוב ותפארת ישראל שם'),
      optionB: choice('חצי גורן קעורה · עיקול שקוע כלפי מערב', 'חמש עשרה מעלות מעוגלות המתעקלות פנימה כלפי מערב כחצי ירח קעור לפני שער ניקנור.', 'משנה מדות ב, ה · רמב״ם הלכות בית הבחירה ו, ב'),
    },
  },
  {
    key: 'tzitzCords', zone: 'vessels_garments', values: ['three_cords', 'two_cords'],
    focusAmos: { pos: [-95.6, 13.65, 0.1], target: [-93.97, 13.53, 0], fov: 21 },
    en: {
      title: 'Techeiles Cords of the Tzitz',
      optionA: choice('Rashi, Mizrachi & Netziv · Three Techeiles cords', 'Two side cords tie the golden forehead plate behind the head, while a third central Techeiles cord arches over the Mitznefes turban.', 'Shemos 28:37 · Rashi there · Mizrachi, Sifsei Chachamim & Netziv'),
      optionB: choice('Rambam & Aruch HaShulchan HaAsid · Two side cords only', 'Two Techeiles cords attached at the two ends of the Tzitz tie behind the Kohen Gadol’s head, with no third crown cord.', 'Rambam, Hilchos Klei HaMikdash 9:1–2 · Aruch HaShulchan HaAsid, Klei HaMikdash 19:1–3 · Shemos 28:37'),
    },
    he: {
      title: 'פתילי התכלת של הציץ',
      optionA: choice('רש״י, מזרחי ונצי״ב · שלושה פתילי תכלת', 'שני פתילים קושרים את הציץ משני צדדיו מאחורי העורף, ופתיל תכלת שלישי אמצעי עובר על גבי המצנפת.', 'שמות כח, לז · רש״י שם · מזרחי, שפתי חכמים ונצי״ב'),
      optionB: choice('רמב״ם וערוך השולחן העתיד · שני פתילים בצדדים בלבד', 'שני פתילי תכלת הנקובים בשני קצות הציץ נקשרים מאחורי ראש הכהן הגדול, ללא פתיל אמצעי שלישי.', 'רמב״ם הלכות כלי המקדש ט, א–ב · ערוך השולחן העתיד, כלי המקדש יט, א–ג · שמות כח, לז'),
    },
  },
  {
    key: 'nisuchSefalimMaterial', zone: 'azarah_altar', values: ['silver_bowls', 'plaster_bowls'],
    focusAmos: { pos: [-22, 17.2, 22], target: [-13.5, 13.4, 13.5], fov: 44 },
    en: {
      title: 'Nisuch HaMayim Libation Bowls (Sefalim)',
      optionA: choice('Tanna Kamma & Rambam · Silver libation bowls', 'Two gleaming silver funnel-bowls stand at the southwestern altar corner for the water and wine libations draining to the Shitin.', 'Mishnah Sukkah 4:9 · Rambam, Hilchos Temidin 10:7'),
      optionB: choice('R’ Yehudah · Whitewashed plaster/limestone bowls', 'R’ Yehudah states the two libation bowls were made of whitewashed plaster (sid) that gradually darkened from the wine.', 'Mishnah Sukkah 4:9 (R’ Yehudah) · Bavli Sukkah 48b'),
    },
    he: {
      title: 'חומר ספלי ניסוך המים והיין',
      optionA: choice('תנא קמא ורמב״ם · שני ספלים של כסף', 'שני ספלי כסף מבהיקים ניצבים בקרן דרומית־מערבית של המזבח לניסוך המים והיין היורדים אל השיתין.', 'משנה סוכה ד, ט · רמב״ם הלכות תמידין ומוספין י, ז'),
      optionB: choice('רבי יהודה · ספלי סיד שהשחירו מפני היין', 'רבי יהודה אומר ששני הספלים היו עשויים סיד לבן, אלא שהשחירו פניהם מפני היין.', 'משנה סוכה ד, ט (רבי יהודה) · בבלי סוכה מח ע״ב'),
    },
  },
  {
    key: 'ephodSilhouette', zone: 'vessels_garments', values: ['rashi_apron', 'rambam_back_vest'],
    focusAmos: { pos: [-91, 13.7, -1.6], target: [-93.45, 12.65, 0], fov: 47 },
    en: {
      title: 'Silhouette of the Ephod',
      optionA: choice('Rashi · Curved riding-apron from waist down', 'A woven apron-like garment wrapping the Kohen Gadol’s hips from behind from the waist down, held by the front Cheshev belt and twin shoulder straps.', 'Rashi on Shemos 28:6 · Shemos 28:6–8'),
      optionB: choice('Rambam · Full shoulder-to-heel back vestment', 'A rectangular woven back vestment spanning shoulder to shoulder and descending all the way down the Kohen Gadol’s back to his heels.', 'Rambam, Hilchos Klei HaMikdash 9:9 · Shemos 28:6–8'),
    },
    he: {
      title: 'צורת האפוד של הכהן הגדול',
      optionA: choice('רש״י · סינר מעוגל מן המותניים ומטה', 'בגד ארוג כמין סינר רוכבים המקיף את אחורי הכהן הגדול מן המותניים ומטה, אחוז בחשב מלפנים ובשתי כתפות.', 'רש״י על שמות כח, ו · שמות כח, ו–ח'),
      optionB: choice('רמב״ם · יריעת גב שלמה מן הכתפיים עד העקבים', 'יריעה ארוגה מרובעת מכתף אל כתף המכסה את כל אחורי הכהן הגדול מן הכתפיים ועד עקביו.', 'רמב״ם הלכות כלי המקדש ט, ט · שמות כח, ו–ח'),
    },
  },
  {
    key: 'altarHornsHollow', zone: 'azarah_altar', values: ['rambam_hollow', 'rashi_solid'],
    focusAmos: { pos: [21, 18.2, 21], target: [13.5, 13.4, 13.5], fov: 42 },
    en: {
      title: 'Outer Altar Horns (Hollow Boxes vs. Solid Cubes)',
      optionA: choice('Rambam · Hollow open-topped corner horn boxes', 'Four one-by-one-amah square corner horns built hollow and open inside, rising at the four corners of the Outer Altar hearth.', 'Rambam, Hilchos Beis HaBechirah 2:8 · Bavli Zevachim 54b · Mishnah Middos 3:1'),
      optionB: choice('Rashi · Solid stone cubes with narrow vertical bore', 'Four solid one-by-one-amah stone corner cubes cast whole and bored vertically with a narrow central cavity.', 'Rashi on Zevachim 54b · Bavli Zevachim 54b · Mishnah Middos 3:1'),
    },
    he: {
      title: 'קרנות המזבח החיצון (חלולות מול אטומות)',
      optionA: choice('רמב״ם · תיבות קרן חלולות בנות אמה על אמה', 'ארבע קרנות מרובעות בנות אמה על אמה בפינות המזבח, בנויות חלולות ופתוחות מתוכן.', 'רמב״ם הלכות בית הבחירה ב, ח · בבלי זבחים נד ע״ב · משנה מדות ג, א'),
      optionB: choice('רש״י · קוביות אבן אטומות עם נקב אנכי צר', 'ארבע קוביות אבן שלמות ואטומות בנות אמה על אמה, ובהן חלל אנכי צר במרכזן.', 'רש״י על זבחים נד ע״ב · בבלי זבחים נד ע״ב · משנה מדות ג, א'),
    },
  },
  {
    key: 'chelGeometry', zone: 'courts_gates', values: ['terrace_promenade', 'rambam_rampart'],
    focusAmos: { pos: [148, 22, 34], target: [115, 4, 18], fov: 56 },
    en: {
      title: 'Form of the Chel Inside the Soreg',
      optionA: choice('Bartenura & Rosh · 10-amah level stone promenade terrace', 'A level ten-amah-wide paved stone promenade terrace encircling the Azarah wall directly inside the ten-tefach Soreg lattice.', 'Bartenura & Rosh on Middos 2:3 · Mishnah Middos 2:3'),
      optionB: choice('Rambam · 10-amah-high vertical masonry rampart wall', 'A ten-amah-high vertical stone rampart wall standing inside the Soreg surrounding the inner court enclosure.', 'Rambam, Hilchos Beis HaBechirah 5:3 · Mishnah Middos 2:3'),
    },
    he: {
      title: 'צורת החיל שבתוך הסורג',
      optionA: choice('ברטנורא ורא״ש · טיילת אבן מפולסת ברוחב עשר אמות', 'רחבה מרוצפת ומפולסת ברוחב עשר אמות המקיפה את חומת העזרה מיד לפנים מן הסורג.', 'ברטנורא ורא״ש על מדות ב, ג · משנה מדות ב, ג'),
      optionB: choice('רמב״ם · חומה נמוכה בגובה עשר אמות', 'חומת אבן זקופה בגובה עשר אמות העומדת לפנים מן הסורג ומקיפה את העזרה.', 'רמב״ם הלכות בית הבחירה ה, ג · משנה מדות ב, ג'),
    },
  },
  {
    key: 'shkufimAtumimGlazing', zone: 'sanctuary', values: ['open_splayed', 'ralbag_sealed'],
    focusAmos: { pos: [-64, 30, -40], target: [-94, 23, -16], fov: 48 },
    en: {
      title: 'First Temple Clerestory Windows (Shkufim Atumim)',
      optionA: choice('Rashi & Radak · Open splayed masonry embrasures', 'Unsealed stone embrasures narrow inside and splayed wide outward so the Sanctuary’s spiritual light radiates out into the world.', 'I Melachim 6:4 · Rashi & Radak there · Bavli Menachos 86b'),
      optionB: choice('Ralbag · Sealed translucent alabaster/crystal glazing', 'Clerestory openings sealed airtight with translucent stone or crystal panes (atumim) that admit light while shutting out wind and rain.', 'Ralbag on I Melachim 6:4 · I Melachim 6:4'),
    },
    he: {
      title: 'חלוני שקופים אטומים בבית ראשון',
      optionA: choice('רש״י ורד״ק · פתחי אבן פתוחים ומתרחבים כלפי חוץ', 'חלונות אבן פתוחים הצרים מבפנים ומתרחבים כלפי חוץ, כדי שיצא אור המקדש ויאיר לעולם.', 'מלכים א ו, ד · רש״י ורד״ק שם · בבלי מנחות פו ע״ב'),
      optionB: choice('רלב״ג · חלונות אטומים בזכוכית או אבן שקופה', 'פתחי אורה אטומים בלוחות אבן שקופה או בדולח המעבירים אור ומונעים כניסת רוח וגשם.', 'רלב״ג על מלכים א ו, ד · מלכים א ו, ד'),
    },
  },
  {
    key: 'mishkanTwoAronos', zone: 'vessels_garments', values: ['single_aron', 'two_aronos'],
    focusAmos: { pos: [-119.4, 4.2, 1.4], target: [-124, 1.9, -0.1], fov: 60 },
    en: {
      title: 'Number of Aronos in the Wilderness (One vs. Two)',
      optionA: choice('Bavli (R’ Meir & R’ Yehudah) · Single Aron in the Devir', 'One single golden Aron HaBris stood in the Mishkan’s Kodesh HaKodashim, housing both the second whole Luchos and the fragments of the first Luchos.', 'Bavli Bava Basra 14a–b · Bavli Berachos 8b'),
      optionB: choice('Yerushalmi (R’ Yehudah ben Lakish) · Two Aronos', 'Two Aronos accompanied Israel in the wilderness: Bezalel’s golden Aron inside the Devir and a second wooden camp-and-battle Aron carrying the broken Luchos.', 'Yerushalmi Shekalim 6:1 · Yerushalmi Sotah 8:3 · Rashi on Devarim 10:1'),
    },
    he: {
      title: 'מספר הארונות במדבר (ארון אחד מול שניים)',
      optionA: choice('בבלי (רבי מאיר ורבי יהודה) · ארון אחד בקודש הקודשים', 'ארון ברית אחד בלבד עמד בקודש הקודשים שבמשכן, ובו הונחו הן הלוחות השלמים והן שברי הלוחות.', 'בבלי בבא בתרא יד ע״א–ע״ב · בבלי ברכות ח ע״ב'),
      optionB: choice('ירושלמי (רבי יהודה בן לקיש) · שני ארונות במדבר', 'שני ארונות היו לישראל במדבר: ארון הזהב של בצלאל בתוך הדביר, וארון עץ שני שהיה יוצא למלחמה ובו שברי הלוחות.', 'ירושלמי שקלים ו, א · ירושלמי סוטה ח, ג · רש״י על דברים י, א'),
    },
  },
  {
    key: 'mishkanMichbar', zone: 'azarah_altar', values: ['rashi_exterior_net', 'chizkuni_interior_grate'],
    focusAmos: { pos: [-51, 5.5, 7.5], target: [-59, 1.6, 0], fov: 50 },
    en: {
      title: 'Mishkan Bronze Altar Michbar (Exterior Mesh vs. Interior Grate)',
      optionA: choice('Rashi · Exterior copper lattice wrapping the lower half', 'A decorative copper-mesh lattice band (Michbar) wrapping the outside of the bronze altar’s lower walls up to its midpoint beneath the Karkov ledge.', 'Shemos 27:4–5 · Rashi there · Bavli Zevachim 62a'),
      optionB: choice('Chizkuni · Interior copper retaining grate inside the shaft', 'A horizontal perforated copper grate set inside the hollow earth-filled shaft of the bronze altar to retain coals and allow ash ventilation.', 'Chizkuni on Shemos 27:4–5 · Shemos 27:4–5'),
    },
    he: {
      title: 'מכבר מזבח הנחושת (רשת חיצונית מול סורג פנימי)',
      optionA: choice('רש״י · רשת נחושת חיצונית סביב חציו התחתון', 'מכבר מעשה רשת נחושת המקיף את דפנות מזבח הנחושת מבחוץ עד חצי גובהו תחת הכרכוב.', 'שמות כז, ד–ה · רש״י שם · בבלי זבחים סב ע״א'),
      optionB: choice('חזקוני · סורג נחושת פנימי בתוך חלל המזבח', 'רשת נחושת מחוררת הקבועה בפנים בתוך חלל מזבח הנחושת הממולא עפר להחזקת הגחלים ולאוורור האפר.', 'חזקוני על שמות כז, ד–ה · שמות כז, ד–ה'),
    },
  },
  {
    key: 'mishkanCornerKetzoos', zone: 'sanctuary', values: ['flush_joinery', 'protruding_elbow'],
    focusAmos: { pos: [-136, 8.5, 13], target: [-129, 5, 5], fov: 46 },
    en: {
      title: 'Mishkan Western Corner Boards (Ketzoos Joinery)',
      optionA: choice('Malbim · Flush outer beveled corner joinery', 'The two western corner boards interlock flush with the north and south walls via beveled joinery so the outer corners remain smooth and rectangular.', 'Malbim on Shemos 26:23–24 · Shemos 26:23–24'),
      optionB: choice('Netziv · Half-amah protruding beveled corner elbows', 'Double-thicknessed beveled corner boards project half an amah outward at the NW and SW corners, clamped externally by heavy gold locking rings.', 'Netziv, Ha’amek Davar on Shemos 26:23–24 · Bavli Shabbos 98b'),
    },
    he: {
      title: 'קרשי המקצועות במערב המשכן',
      optionA: choice('מלבי״ם · חיבור פינה מישורי ומלוטש מבחוץ', 'שני קרשי המקצועות במערב משתלבים בקו ישר עם כתלי הצפון והדרום כך שפינות המשכן החיצוניות חלקות ומרובעות.', 'מלבי״ם על שמות כו, כג–כד · שמות כו, כג–כד'),
      optionB: choice('נצי״ב · מרפקי פינה כפולים הבולטים חצי אמה החוצה', 'קרשי מקצועות כפולי עובי ומשופעים הבולטים חצי אמה החוצה בפינות צפון־מערב ודרום־מערב ואחוזים בטבעות זהב חיצוניות.', 'נצי״ב, העמק דבר על שמות כו, כג–כד · בבלי שבת צח ע״ב'),
    },
  },
  {
    key: 'kiyorMuchni', zone: 'vessels_garments', values: ['rashi_winch_wheel', 'rambam_holding_tank'],
    focusAmos: { pos: [-16, 10, 23], target: [-24, 5.7, 16], fov: 46 },
    en: {
      title: 'Ben Katin’s Muchni Mechanism on the Kiyor',
      optionA: choice('Rashi · Wooden winch wheel lowering Kiyor into cistern', 'A wheeled wooden winch device engineered by Ben Katin to submerge the Kiyor into an underground cistern each evening so its water would not invalidate overnight.', 'Rashi on Yoma 37a · Mishnah Yoma 3:10 · Bavli Zevachim 20a'),
      optionB: choice('Rambam · Attached non-sacred (Chulin) holding reservoir', 'A large non-sacred (Chulin) holding tank connected beside the Kiyor so water stays valid overnight and continuously refills the sacred basin by morning.', 'Rambam, Hilchos Beis HaBechirah 3:18 · Hilchos Bi’as HaMikdash 5:14'),
    },
    he: {
      title: 'מנגנון המוכני שעשה בן קטין לכיור',
      optionA: choice('רש״י · גלגל כננת מעץ המשקיע את הכיור בבור בלילה', 'מכשיר גלגל עץ שהתקין בן קטין לשקע את הכיור בבור המים שמתחת לעזרה בלילה כדי שלא ייפסלו מימיו בלינה.', 'רש״י על יומא לז ע״א · משנה יומא ג, י · בבלי זבחים כ ע״א'),
      optionB: choice('רמב״ם · מאגר חולין מחובר המזין את הכיור', 'כלי קיבול גדול של חולין המחובר לצד הכיור שמימיו אינם נפסלים בלינה והוא ממלא את הכיור המקודש לבוקר.', 'רמב״ם הלכות בית הבחירה ג, יח · הלכות ביאת המקדש ה, יד'),
    },
  },
  {
    key: 'shlishiAvEtz', zone: 'sanctuary', values: ['rashi_interior_beams', 'radak_exterior_cornice'],
    focusAmos: { pos: [-22, 24, 14], target: [-54, 26, 0], fov: 58 },
    en: {
      title: 'Third Temple Ulam Av Etz (Interior Ties vs. Facade Cornice)',
      optionA: choice('Rashi · Interior cedar tie-beams (Klonsa’os) across Ulam', 'Heavy horizontal Lebanon cedar tie-beams (Klonsa’os) spanning between the interior walls of the Ulam to brace its towering stone masonry.', 'Rashi on Yechezkel 41:25 · Mishnah Middos 3:8'),
      optionB: choice('Radak · Exterior carved cedar facade cornice over portal', 'A bold projecting carved cedar architectural cornice crowning the exterior front face of the Ulam above its grand eastern entrance.', 'Radak on Yechezkel 41:25 · Yechezkel 41:25'),
    },
    he: {
      title: 'עב העץ באולם הבית השלישי',
      optionA: choice('רש״י · כלונסות ארז פנימיים המגשרים בין כתלי האולם', 'קורות ארז עבות (כלונסות) המתוחות מבפנים בין כתלי האולם כדי לחזק ולתמוך את הקירות הגבוהים.', 'רש״י על יחזקאל מא, כה · משנה מדות ג, ח'),
      optionB: choice('רד״ק · כרכוב ארז מגולף ובולט בחזית האולם מבחוץ', 'עב עץ מגולף מן הארז הבולט החוצה בחזית פני האולם מעל הפתח המזרחי הגדול.', 'רד״ק על יחזקאל מא, כה · יחזקאל מא, כה'),
    },
  },
  {
    key: 'shlishiWallFinish', zone: 'sanctuary', values: ['gilded_cedar', 'carved_cedar'],
    focusAmos: { pos: [-84, 18, 2], target: [-87, 19, 10], fov: 46 },
    en: {
      title: 'Third Temple Heichal & Devir Wall Finish',
      optionA: choice('Radak · Gold-leaf overlaid carved cedar paneling', 'Carved cedar panels depicting palms, blossoms, lions, and clean-shaven Ravyah faces overlaid throughout the Heichal and Devir in gleaming pure gold leaf.', 'Radak on Yechezkel 41:18–19 · I Melachim 6:20 · Bavli Sukkah 5b'),
      optionB: choice('Plain reading of Yechezkel · Warm oiled carved Lebanon cedar', 'Richly oiled natural Lebanon cedarwood wall paneling with carved palms, blossoms, lions, and Ravyah profiles left in warm exposed cedar without gold plating.', 'Yechezkel 41:16–20 · Bavli Sukkah 5b'),
    },
    he: {
      title: 'ציפוי כתלי ההיכל והדביר בבית השלישי',
      optionA: choice('רד״ק · גילופי ארז מצופים זהב טהור', 'לוחות ארז מגולפים בתמרים, פטורי ציצים, אריות ופני רביא המצופים כולם בציפוי זהב טהור בהיכל ובדביר.', 'רד״ק על יחזקאל מא, יח–יט · מלכים א ו, כ · בבלי סוכה ה ע״ב'),
      optionB: choice('פשט יחזקאל · לוחות ארז לבנון מגולפים ללא ציפוי זהב', 'חיפוי עץ ארז לבנון טבעי ומשומן ובו גילופי תמרים, ציצים, אריות ופני רביא בעץ חם חשוף בלא ציפוי זהב.', 'יחזקאל מא, טז–כ · בבלי סוכה ה ע״ב'),
    },
  },
  {
    key: 'altarWhitewashCadence', zone: 'azarah_altar', values: ['twice_yearly', 'weekly_erev_shabbos'],
    focusAmos: { pos: [31, 15, 24], target: [8, 8, 8], fov: 50 },
    en: {
      title: 'Outer Altar Whitewashing Cadence',
      optionA: choice('Tanna Kamma · Twice yearly (before Pesach & Sukkos)', 'Fresh lime whitewash is applied twice each year ahead of Pesach and Sukkos, giving the altar a warm, lightly weathered ivory plaster finish between festivals.', 'Mishnah Middos 3:4 · Rambam, Hilchos Beis HaBechirah 1:17'),
      optionB: choice('Rebbi · Freshly whitewashed every Erev Shabbos', 'Rebbi testifies that the Outer Altar was whitewashed afresh every Friday afternoon with a cloth before Shabbos, keeping its lime surface crisp and brilliantly bright.', 'Mishnah Middos 3:4 (Rebbi)'),
    },
    he: {
      title: 'תדירות סיוד המזבח החיצון בסיד',
      optionA: choice('תנא קמא · פעמיים בשנה (בפסח ובסוכות)', 'מסיידים את המזבח פעמיים בשנה לפני פסח וסוכות, כך שטיח הסיד מקבל גוון שנהב חם ומעודן בין הרגלים.', 'משנה מדות ג, ד · רמב״ם הלכות בית הבחירה א, יז'),
      optionB: choice('רבי · בכל ערב שבת במפה', 'רבי מעיד שהיו מסיידים את המזבח בכל ערב שבת במפה מפני הדמים, והסיד נותר לבן, רענן ומבהיק.', 'משנה מדות ג, ד (רבי)'),
    },
  },
  {
    key: 'nikanorDoorsAlloy', zone: 'second_temple', values: ['corinthian_gold_sheen', 'burnished_copper'],
    focusAmos: { pos: [55, 19, 9], target: [28, 19, 0], fov: 56 },
    en: {
      title: 'Alloy & Sheen of the Nikanor Gate Doors',
      optionA: choice('R’ Eliezer ben Yaakov · Corinthian bronze (pale golden sheen)', 'Legendary Corinthian bronze (Nechoshet Kalaniyta) whose radiant pale golden lustre shone like burnished gold, remaining ungilded in honor of the miracle.', 'Bavli Yoma 38a · Tosefta Yoma 2:4 · Mishnah Middos 2:3'),
      optionB: choice('Tanna Kamma · Rich burnished reddish copper-bronze', 'Massive burnished reddish copper-bronze doors brought from Alexandria and miraculously saved from the sea, kept in their natural glowing copper tone.', 'Bavli Yoma 38a · Mishnah Middos 2:3 · Mishnah Yoma 3:10'),
    },
    he: {
      title: 'סגסוגת וגוון דלתות שער ניקנור',
      optionA: choice('רבי אליעזר בן יעקב · נחושת קלוניתא המצהיבה כזהב', 'נחושת קלוניתא נדירה שזוהרה מצהיב כזהב בהיר, ולכן לא ציפו אותן זהב לצד הנס שנעשה בהן.', 'בבלי יומא לח ע״א · תוספתא יומא ב, ד · משנה מדות ב, ג'),
      optionB: choice('תנא קמא · נחושת ממורקת בגוון אדמדם־ברונזה', 'דלתות נחושת כבדות וממורקות בגוון נחושת אדמדם עמוק שהובאו מאלכסנדריה ונצלו בנס בים.', 'בבלי יומא לח ע״א · משנה מדות ב, ג · משנה יומא ג, י'),
    },
  },
  {
    key: 'chelStepsWrap', zone: 'courts_gates', values: ['east_flight_only', 'three_side_wrap'],
    focusAmos: { pos: [202, 26, 60], target: [162, 3, 18], fov: 56 },
    en: {
      title: 'Chel Twelve-Step Ascent to Ezras Nashim',
      optionA: choice('Tosefos Yom Tov & Ezras Kohanim · Single Eastern Flight', 'A single monumental twelve-step stone flight on the east ascends from the Chel terrace to the eastern gate of Ezras Nashim.', 'Mishnah Middos 2:3 · Tosefos Yom Tov, Tzuras HaBayis · Ezras Kohanim on Middos 2:3'),
      optionB: choice('Tiferes Yisrael · Three-Side Wrap (North, East & South)', 'Twelve-step flights wrap continuously around all three sides (north, east, and south) of the Chel terrace rising up to the Ezras Nashim enclosure.', 'Tiferes Yisrael on Middos 2:3 · Mishnah Middos 2:3'),
    },
    he: {
      title: 'פריסת שתים עשרה המעלות שבחיל',
      optionA: choice('תוספות יום טוב ועזרת כהנים · גרם מזרחי אחד בלבד', 'גרם מדרגות מונומנטלי אחד של שתים עשרה מעלות במזרח העולה מן החיל אל שער עזרת הנשים המזרחי.', 'משנה מדות ב, ג · תוספות יום טוב, צורת הבית · עזרת כהנים על מדות ב, ג'),
      optionB: choice('תפארת ישראל · מעלות מקיפות משלוש רוחות (צפון, מזרח ודרום)', 'גרמי שתים עשרה המעלות מקיפים ברציפות את שלוש רוחות החיל — צפון, מזרח ודרום — בעלייה אל חומת עזרת הנשים.', 'תפארת ישראל על מדות ב, ג · משנה מדות ב, ג'),
    },
  },
  {
    key: 'shlishiUlamPortalWidth', zone: 'sanctuary', values: ['rambam_20_amos', 'radak_14_amos'],
    focusAmos: { pos: [-26, 19, 12], target: [-50, 17, 0], fov: 56 },
    en: {
      title: 'Third Temple Ulam Entrance Width',
      optionA: choice('Rambam & Middos · Full 20-amah Open Portal', 'The grand entrance of the Ulam opens to the full twenty-amah span without narrowing side cheeks, matching the Second Temple Ulam doorway.', 'Rambam, Hilchos Beis HaBechirah 4:8 · Mishnah Middos 3:7'),
      optionB: choice('Radak · 14-amah Portal with 3-amah Jamb Cheeks & Flanking Pillars', 'Two three-amah stone jamb cheeks (ketefos) narrow the entrance to fourteen amos clear, flanked on either side by twin freestanding pillars (amudim).', 'Radak on Yechezkel 40:48–49 · Yechezkel 40:48–49'),
    },
    he: {
      title: 'רוחב פתח האולם בבית השלישי',
      optionA: choice('רמב״ם ומדות · פתח פתוח ברוחב עשרים אמה', 'פתח האולם הגדול נפתח למלוא עשרים אמה ללא כתפות מצירות, בדומה לפתח אולם בית שני.', 'רמב״ם הלכות בית הבחירה ד, ח · משנה מדות ג, ז'),
      optionB: choice('רד״ק · פתח ארבע עשרה אמה עם כתפות בנות שלוש אמות ועמודים', 'שתי כתפות אבן בנות שלוש אמות מכל צד מצירות את הפתח לארבע עשרה אמה, ומשני צדיו עומדים שני עמודים חופשיים.', 'רד״ק על יחזקאל מ, מח–מט · יחזקאל מ, מח–מט'),
    },
  },
  {
    key: 'ulamAmaltraos', zone: 'second_temple', values: ['flush_milas_oak', 'projecting_cedar'],
    focusAmos: { pos: [-12, 62, 18], target: [-51, 66, 0], fov: 50 },
    en: {
      title: 'Five Stepped Amaltraos Beams Over Bayis Sheni Ulam',
      optionA: choice('Tiferes Yisrael · Five Flush Recessed Milas Oak Beams', 'Five stepped milas oak lintel beams set flush within the ashlar stone courses above the Ulam portal, each overhanging the beam below by an amah on either end.', 'Mishnah Middos 3:7 · Tiferes Yisrael on Middos 3:7'),
      optionB: choice('Ezras Kohanim & Aruch HaShulchan HaAsid · Projecting Carved Cedar Lintels', 'Five finely carved Lebanon cedar lintel beams stepping proudly outward beyond the facade face above the Ulam doorway.', 'Ezras Kohanim on Middos 3:7 · Aruch HaShulchan HaAsid, Beis HaBechirah 11:13 · Mishnah Middos 3:7'),
    },
    he: {
      title: 'חמש אמלתראות האולם בבית שני',
      optionA: choice('תפארת ישראל · חמש קורות אלון מילא משוקעות בקו הכותל', 'חמש קורות משקוף מדורגות מעץ מילא המשוקעות בקו ישר בתוך נדבכי האבן מעל פתח האולם, וכל קורה עודפת אמה מכאן ואמה מכאן.', 'משנה מדות ג, ז · תפארת ישראל על מדות ג, ז'),
      optionB: choice('עזרת כהנים וערוך השולחן העתיד · קורות ארז מגולפות ובולטות החוצה', 'חמש קורות משקוף מגולפות מעץ ארז לבנון הבולטות קדימה ומדורגות מעבר למישור החזית מעל פתח האולם.', 'עזרת כהנים על מדות ג, ז · ערוך השולחן העתיד, בית הבחירה יא, יג · משנה מדות ג, ז'),
    },
  },
  {
    key: 'rishonDevirDoorposts', zone: 'sanctuary', values: ['rashi_chamfered_five', 'ralbag_rectangular'],
    focusAmos: { pos: [-104, 6.5, 2.5], target: [-114, 5.5, 0], fov: 54 },
    en: {
      title: 'First Temple Devir & Heichal Doorposts (Chamishis / Revi’is)',
      optionA: choice('Rashi · Five-Sided Beveled Devir & Four-Sided Chamfered Heichal Jambs', 'The olivewood Devir doorposts are five-sided beveled pentagonal posts (chamishis), while the Heichal entrance jambs are four-sided chamfered posts (revi’is).', 'I Melachim 6:31, 33 · Rashi on I Melachim 6:31, 33'),
      optionB: choice('Ralbag · Square-Cut Rectangular Jambs (1/5 & 1/4 of Wall Width)', 'Square-cut rectangular olivewood doorjambs whose openings measure one-fifth of the Devir wall width and one-fourth of the Heichal wall width.', 'Ralbag on I Melachim 6:31, 33 · I Melachim 6:31, 33'),
    },
    he: {
      title: 'מזוזות פתח הדביר וההיכל בבית ראשון (חמישית ורביעית)',
      optionA: choice('רש״י · מזוזות מחומשות בדביר ומרובעות משופעות בהיכל', 'מזוזות עצי השמן בפתח הדביר בעלות חמש פאות משופעות (חמישית), ומזוזות פתח ההיכל בעלות ארבע פאות משופעות (רביעית).', 'מלכים א ו, לא, לג · רש״י על מלכים א ו, לא, לג'),
      optionB: choice('רלב״ג · מזוזות מלבניות ישרות (חמישית ורביעית מרוחב הכותל)', 'מזוזות עצי שמן מלבניות ישרות זווית שרוחב פתחיהן הוא חמישית מרוחב כותל הדביר ורביעית מרוחב כותל ההיכל.', 'רלב״ג על מלכים א ו, לא, לג · מלכים א ו, לא, לג'),
    },
  },
  {
    key: 'aronZerCrown', zone: 'vessels_garments', values: ['rashi_raised_crown', 'flush_lip_band'],
    focusAmos: { pos: [-119.6, 13.1, 2.1], target: [-124, 11.6, 0], fov: 42 },
    en: {
      title: 'Golden Zer Crown Molding of the Aron HaBris',
      optionA: choice('Rashi · Raised Crown Rim Above the Kapores Lid', 'The outer golden box of the Aron rises slightly above the one-tefach Kapores cover, forming a raised golden crown rim (keser Torah) cradling the lid.', 'Shemos 25:11, 17 · Rashi on Shemos 25:11 · Bavli Yoma 72b'),
      optionB: choice('Flush Lip Band · Exterior Crown Molding Level with Box Top', 'A flush exterior golden crown molding encircles the upper rim level with the top edge of the Aron box directly beneath the Kapores cover.', 'Shemos 25:11, 17 · Bavli Yoma 72b'),
    },
    he: {
      title: 'זר הזהב שבראש ארון הברית',
      optionA: choice('רש״י · זר מוגבה העולה מעל הכפורת כעטרה', 'ארון הזהב החיצון עולה מעט למעלה מעובי הכפורת בת הטפח ויוצר שפת עטרה מוזהבת (כתר תורה) המקיפה את הכפורת.', 'שמות כה, יא, יז · רש״י על שמות כה, יא · בבלי יומא עב ע״ב'),
      optionB: choice('זר מישורי · עיטור זהב חיצוני בגובה שפת הארון', 'עיטור זר זהב חיצוני המקיף את שפת הארון העליונה בגובה אחיד מתחת ללוח הכפורת.', 'שמות כה, יא, יז · בבלי יומא עב ע״ב'),
    },
  },
  {
    key: 'evenHaMaalosPlacement', zone: 'vessels_garments', values: ['broad_three_step', 'compact_plinth'],
    focusAmos: { pos: [-94.8, 12.2, 4.2], target: [-99, 10.9, 7.5], fov: 46 },
    en: {
      title: 'Even HaMa’alos (Three-Step Stone Before the Menorah)',
      optionA: choice('Tiferes Yisrael · Broad Freestanding Three-Step Marble Block', 'A broad freestanding three-step carved marble block stands before the Menorah for the Kohen to ascend when trimming and kindling the seven lamps, with space beside him for the oil pitcher and tongs.', 'Mishnah Tamid 3:9 · Tiferes Yisrael on Tamid 3:9'),
      optionB: choice('Aruch HaShulchan HaAsid (after Rambam) · Compact Stepped Stone Plinth', 'A compact monolithic three-step stone plinth hugging closely against the Menorah tripod base within the Heichal lane.', 'Rambam, Hilchos Beis HaBechirah 3:11 · Aruch HaShulchan HaAsid, Beis HaBechirah 11:2 · Mishnah Tamid 3:9'),
    },
    he: {
      title: 'אבן המעלות שלפני המנורה',
      optionA: choice('תפארת ישראל · גוש שיש רחב ועצמאי בעל שלוש מעלות', 'אבן שיש רחבה ועצמאית ובה שלוש מעלות עומדת לפני המנורה, ועליה עולה הכהן להטיב את הנרות ומניח את הכלי והמלקחיים.', 'משנה תמיד ג, ט · תפארת ישראל על תמיד ג, ט'),
      optionB: choice('ערוך השולחן העתיד (בעקבות הרמב״ם) · אבן מעלות מכונסת וצמודה לבסיס', 'אבן מעלות אגודה וצרה בעלת שלוש מדרגות הצמודה אל שלוש רגלי המנורה.', 'רמב״ם הלכות בית הבחירה ג, יא · ערוך השולחן העתיד, בית הבחירה יא, ב · משנה תמיד ג, ט'),
    },
  },
  {
    key: 'kiyorPedestalShape', zone: 'vessels_garments', values: ['flared_trumpet', 'cylindrical_column', 'inverted_bell_rim'],
    focusAmos: { pos: [-16, 9.5, 23], target: [-24, 5.2, 16], fov: 46 },
    en: {
      title: 'Shape of the Kiyor Bronze Pedestal (Ken)',
      optionA: choice('Tiferes Yisrael · Flared Trumpet Pedestal', 'A gracefully flared trumpet-profile bronze pedestal (Ken) tapering upward from a broad circular foot to support the Kiyor laver bowl.', 'Shemos 30:18 · Tiferes Yisrael on Yoma 3:10'),
      optionB: choice('Netziv · Straight Cylindrical Raised Column', 'A straight cylindrical bronze column raising the Kiyor basin cleanly above the courtyard pavement.', 'Shemos 30:18 · Netziv, Ha’amek Davar on Shemos 30:18'),
      optionC: choice('Malbim · Inverted-Bell Catch-Rim Pedestal', 'A broad inverted-bell pedestal with a raised outer catch-rim around its foot to collect runoff water beneath the spigots during priestly washing.', 'Shemos 30:18 · Malbim on Shemos 30:18'),
    },
    he: {
      title: 'צורת כן הנחושת של הכיור',
      optionA: choice('תפארת ישראל · כן נחושת מתרחב כחצוצרה', 'כן נחושת בצורת חצוצרה ההולך ומתרחב כלפי מטה לבסיס עגול רחב הנושא את אגן הכיור.', 'שמות ל, יח · תפארת ישראל על יומא ג, י'),
      optionB: choice('נצי״ב · עמוד גלילי ישר ומוגבה', 'כן נחושת כעמוד גלילי ישר המגביה את אגן הכיור מעל רצפת העזרה.', 'שמות ל, יח · נצי״ב, העמק דבר על שמות ל, יח'),
      optionC: choice('מלבי״ם · כן כפעמון הפוך בעל שפת קליטה למים', 'בסיס נחושת רחב כפעמון הפוך בעל שפה היקפית הקולטת את מי הקידוש הזורמים מן הדדים סביב הרגל.', 'שמות ל, יח · מלבי״ם על שמות ל, יח'),
    },
  },
  {
    key: 'mishkanMasachPattern', zone: 'courts_gates', values: ['rokmah_geometric', 'tricolor_bands'],
    focusAmos: { pos: [-12, 6.5, 8], target: [-34, 2.5, 0], fov: 52 },
    en: {
      title: 'Embroidery Pattern of the Mishkan Courtyard Masach',
      optionA: choice('Malbim · Rokmah Geometric Needlework', 'Fine geometric rokmah needlework embroidered on one face across the twenty-amah eastern courtyard gate screen in Techeiles, Argaman, Tola’as Shani, and twisted linen.', 'Shemos 27:16 · Malbim on Shemos 27:16 · Bavli Yoma 72b'),
      optionB: choice('Netziv · Tri-Color Horizontal Bands with White Shesh Border', 'Bold horizontal bands of Techeiles, Argaman, and Tola’as Shani framed by a crisp white twisted-linen (shesh) border across the twenty-amah screen.', 'Shemos 27:16 · Netziv, Ha’amek Davar on Shemos 27:16'),
    },
    he: {
      title: 'דגם רקמת מסך שער חצר המשכן',
      optionA: choice('מלבי״ם · מעשה רוקם בדגמים גאומטריים', 'רקמת מחט עדינה בדגמים גאומטריים על מסך שער החצר בן עשרים האמה בתכלת, ארגמן, תולעת שני ושש משזר.', 'שמות כז, טז · מלבי״ם על שמות כז, טז · בבלי יומא עב ע״ב'),
      optionB: choice('נצי״ב · פסים אופקיים בשלושה גוונים ומסגרת שש לבנה', 'פסים אופקיים מודגשים של תכלת, ארגמן ותולעת שני במסגרת לבנה בוהקת של שש משזר לאורך עשרים אמות המסך.', 'שמות כז, טז · נצי״ב, העמק דבר על שמות כז, טז'),
    },
  },
  {
    key: 'parochesThickness', zone: 'sanctuary', values: ['literal_tefach', 'leshon_havai_draped'],
    focusAmos: { pos: [-103, 15.5, 2.2], target: [-113, 16.5, 0], fov: 62 },
    en: {
      title: 'Thickness & Drape of the Paroches Curtain',
      optionA: choice('Mishnah Shekalim · Literal One-Tefach Woven Tapestry Wall', 'Woven on seventy-two warp cords of twenty-four strands each to a literal full handbreadth (~8 cm) thickness, hanging as a massive monumental tapestry wall.', 'Mishnah Shekalim 8:5 · Rambam, Hilchos Klei HaMikdash 8:15'),
      optionB: choice('Bavli Chullin (R’ Ami & R’ Yitzchak bar Nachmani) · Leshon Havai Draped Curtain', 'Reads the Mishnah’s “one-tefach thickness” as hyperbolic rabbinic phrasing (leshon havai), depicting a thinner, richly folded woven tapestry curtain.', 'Bavli Chullin 90b · Rashi on Chullin 90b · Mishnah Shekalim 8:5'),
    },
    he: {
      title: 'עובי הפרוכת (טפח ממש מול לשון הבאי)',
      optionA: choice('משנה שקלים · עובי טפח שלם ממש כקיר אריג כבד', 'פרוכת ארוגה על שבעים ושניים נימין בני עשרים וארבעה חוטים בעובי טפח שלם ממש (כשמונה ס״מ), התלויה כמסך אריג כבד ומוצק.', 'משנה שקלים ח, ה · רמב״ם הלכות כלי המקדש ח, טו'),
      optionB: choice('בבלי חולין (רבי אמי ורבי יצחק בר נחמני) · לשון הבאי ופרוכת דקה וקפולה', 'מבארים שעובי הטפח שבמשנה נאמר בלשון הבאי, והפרוכת הייתה אריג דק יותר הנופל בקפלים עשירים.', 'בבלי חולין צ ע״ב · רש״י על חולין צ ע״ב · משנה שקלים ח, ה'),
    },
  },
  {
    key: 'yechezkel47Stream', zone: 'courts_gates', values: ['thread_to_river', 'devir_origin_wide'],
    focusAmos: { pos: [-26, 20, 32], target: [-28, 4.5, 14], fov: 64 },
    en: {
      title: 'Prophetic Spring of Yechezkel 47 (Azarah Flow)',
      optionA: choice('Rashi & Metzudas David · Thread-Thin Trickle Widening Outside', 'Emerges from the Holy of Holies as thin as locust antennae, trickles quietly beneath the Ulam threshold and south of the altar, and only widens into a mighty river outside the gates.', 'Yechezkel 47:1–5 · Bavli Yoma 77b–78a · Rashi & Metzudas David on Yechezkel 47:1–5'),
      optionB: choice('Malbim · Stone-Kerbed Channel Widening from the Ulam Miftan', 'Issues boldly from the Ulam threshold (miftan) along a carved stone-kerbed prophetic spring channel that widens visibly as it courses eastward across the Azarah.', 'Malbim on Yechezkel 47:1–5 · Yechezkel 47:1–5'),
    },
    he: {
      title: 'נחל המים הנבואי של יחזקאל מ״ז בעזרה',
      optionA: choice('רש״י ומצודת דוד · כחוט דק המתגבר בהדרגה מחוץ לשערים', 'המעיין יוצא מבית קודש הקודשים דק כקרני חגבים, זורם בזרם עדין מתחת למפתן האולם ומדרום למזבח, ומתגבר לנחל אדיר רק מחוץ לחצר.', 'יחזקאל מז, א–ה · בבלי יומא עז ע״ב–עח ע״א · רש״י ומצודת דוד על יחזקאל מז, א–ה'),
      optionB: choice('מלבי״ם · תעלת אבן מסותתת המתרחבת מפתח המפתן', 'המעיין נובע בעוצמה מן המפתן באולם לאורך תעלת אבן מסותתת המתרחבת בבירור במרוצתה מזרחה על פני העזרה.', 'מלבי״ם על יחזקאל מז, א–ה · יחזקאל מז, א–ה'),
    },
  },
  {
    key: 'machtahGoldHue', zone: 'vessels_garments', values: ['zahav_yarok_daily', 'zahav_parvayim_yk'],
    focusAmos: { pos: [-91.2, 13.4, -3.2], target: [-95, 11.8, 0], fov: 44 },
    en: {
      title: 'Machtah Incense Coal Pan Gold Hue & Capacity',
      optionA: choice('Tanna Kamma · Daily Zahav Yarok (Pale Greenish-Gold, 4-Kav Pan)', 'The daily incense coal pan is crafted of pale greenish-gold (Zahav Yarok), holding four kavim of glowing coals for the morning and afternoon Ketores.', 'Bavli Yoma 44b–45a · Mishnah Yoma 4:4 · Rambam, Hilchos Klei HaMikdash 1:19'),
      optionB: choice('R’ Yose & Yom Kippur · Zahav Parvayim (Deep Crimson-Gold, 3-Kav Pan)', 'The special Yom Kippur coal pan is hammered of deep crimson-burnished Zahav Parvayim — thin-walled, three-kav capacity, with a long handle for the Kohen Gadol’s entry into the Devir.', 'Bavli Yoma 44b–45a (Rav Chisda; R’ Yose) · Mishnah Yoma 4:4 · Rambam, Hilchos Avodas Yom HaKippurim 4:1'),
    },
    he: {
      title: 'גוון הזהב ומידת המחתה לקטורת',
      optionA: choice('תנא קמא · זהב ירוק שבכל יום (מחתת ארבעה קבין)', 'מחתת הקטורת של כל יום עשויה זהב ירוק בגוון צהוב־ירקרק בהיר ומחזיקה ארבעה קבין של גחלים להקטרת שחר ובין הערביים.', 'בבלי יומא מד ע״ב–מה ע״א · משנה יומא ד, ד · רמב״ם הלכות כלי המקדש א, יט'),
      optionB: choice('רבי יוסי ויום הכיפורים · זהב פרווים אדמדם (מחתת שלשה קבין)', 'מחתת יום הכיפורים עשויה זהב פרווים עמוק ואדמדם, קלה ודקת דופן, מחזיקה שלשה קבין ובעלת קנה ארוך להכנסת הכהן הגדול לפנים.', 'בבלי יומא מד ע״ב–מה ע״א (רב חסדא; רבי יוסי) · משנה יומא ד, ד · רמב״ם הלכות עבודת יום הכיפורים ד, א'),
    },
  },
  {
    key: 'sheniAzarahTimber', zone: 'second_temple', values: ['rambam_zero_timber', 'raavad_wood_panel'],
    focusAmos: { pos: [74, 36, 44], target: [34, 18, 18], fov: 56 },
    en: {
      title: 'Exposed Timber in the Second Temple Azarah & Chambers',
      optionA: choice('Rambam · Zero Exposed Timber Inside the Azarah', 'Strict halachic ban on wooden porticos or exposed timber anywhere inside the Azarah walls — dressed ashlar stone masonry is used throughout the chambers and balconies.', 'Rambam, Hilchos Beis HaBechirah 1:9 · Devarim 16:21 · Bavli Tamid 28b'),
      optionB: choice('Ra’avad · Carved Cedar Paneling in Lishkas Parhedrin & Balconies', 'Ra’avad permits architectural cedar woodwork in the Azarah chambers — notably Lishkas Parhedrin (Lishkas HaEtz) and the wooden Ezras Nashim balconies — restricting the prohibition to planted trees.', 'Ra’avad, Hasagah on Hilchos Beis HaBechirah 1:9 · Mishnah Yoma 1:1 · Bavli Sukkah 51b'),
    },
    he: {
      title: 'בניית עץ גלוי בעזרה ובלשכות בבית שני',
      optionA: choice('רמב״ם · אפס עץ גלוי בתוך כתלי העזרה', 'איסור הלכתי גורף על אכסדראות ועץ גלוי בכל תחומי העזרה — הלשכות והגזוזטראות בנויות אבן גזית בלבד.', 'רמב״ם הלכות בית הבחירה א, ט · דברים טז, כא · בבלי תמיד כח ע״ב'),
      optionB: choice('ראב״ד · חיפוי ארז בלשכת פרהדרין וגזוזטראות עץ', 'הראב״ד מתיר בניית עץ ארז בלשכות העזרה — כגון לשכת פרהדרין (לשכת העץ) וגזוזטראות עזרת הנשים — ומצמצם את האיסור לנטיעת אילן.', 'ראב״ד, השגה על הלכות בית הבחירה א, ט · משנה יומא א, א · בבלי סוכה נא ע״ב'),
    },
  },
  {
    key: 'sacredLiquidMeasures', zone: 'vessels_garments', values: ['seven_separate', 'single_graduated_hin'],
    focusAmos: { pos: [-15, 7.8, 31], target: [-18, 5.6, 28], fov: 42 },
    en: {
      title: 'Sacred Liquid Libation Measures (Seven Vessels vs. Graduated Hin)',
      optionA: choice('Tanna Kamma & Rambam · Seven Separate Vessels', 'Seven distinct unmarked golden and bronze liquid vessels stood in the Sanctuary: Hin, half-Hin, third-Hin, quarter-Hin, Log, half-Log, and quarter-Log.', 'Mishnah Menachos 9:2 · Rambam, Hilchos Klei HaMikdash 1:16–19'),
      optionB: choice('R’ Elazar bar Tzadok · Single Graduated Hin Vessel', 'One single graduated Hin vessel bore interior calibration marks indicating exact pour levels for bull, ram, and lamb libations.', 'Mishnah Menachos 9:2 (R’ Elazar bar Tzadok) · Bavli Menachos 88a'),
    },
    he: {
      title: 'מידות הלח במקדש (שבעה כלים מול הין משוערת אחת)',
      optionA: choice('תנא קמא ורמב״ם · שבעה כלי מידה נפרדים', 'שבע מידות לח נפרדות היו במקדש מזהב ומנחושת: הין, חצי הין, שלישית ההין, רביעית ההין, לוג, חצי לוג ורביעית הלוג.', 'משנה מנחות ט, ב · רמב״ם הלכות כלי המקדש א, טז–יט'),
      optionB: choice('רבי אלעזר בר צדוק · כלי הין אחד בעל שנתות פנימיות', 'כלי הין אחד בעל שנתות וסימני שיעור מבפנים שימש למדידת הנסכים של פר, איל וכבש.', 'משנה מנחות ט, ב (רבי אלעזר בר צדוק) · בבלי מנחות פח ע״א'),
    },
  },
  {
    key: 'lishkasHaEtzLayout', zone: 'second_temple', values: ['inline_south_row', 'shared_roof_rear'],
    focusAmos: { pos: [-24, 34, 34], target: [-26, 20, 61], fov: 56 },
    en: {
      title: 'Lishkas HaEtz (Parhedrin) Placement Along the Azarah',
      optionA: choice('R’ Eliezer ben Yaakov · Inline Along the South Row', 'Lishkas HaEtz (Parhedrin) stands inline directly beside Lishkas HaGolah and Lishkas HaGazis along the southern Azarah wall.', 'Mishnah Middos 5:4 · R’ Eliezer ben Yaakov'),
      optionB: choice('Abba Shaul · Rear Chamber Under Shared Unified Roof', 'Lishkas HaEtz (Parhedrin) stands directly behind Lishkas HaGolah and Lishkas HaGazis beneath one continuous shared roof.', 'Mishnah Middos 5:4 (Abba Shaul) · Bavli Yoma 19a'),
    },
    he: {
      title: 'מיקום לשכת העץ (פרהדרין) בכותל העזרה',
      optionA: choice('רבי אליעזר בן יעקב · בשורה אחת בדרום העזרה', 'לשכת העץ (לשכת פרהדרין) עומדת בשורה אחת בצד לשכת הגולה ולשכת הגזית לאורך הכותל הדרומי של העזרה.', 'משנה מדות ה, ד · רבי אליעזר בן יעקב'),
      optionB: choice('אבא שאול · מאחורי הלשכות תחת גג אחד משותף', 'לשכת העץ (לשכת פרהדרין) עומדת מאחורי לשכת הגולה ולשכת הגזית וגג אחד משותף מקרה את כולן.', 'משנה מדות ה, ד (אבא שאול) · בבלי יומא יט ע״א'),
    },
  },
  {
    key: 'beisHaMokedPishpesh', zone: 'second_temple', values: ['standard_south_gate', 'dawn_wicket_pishpesh'],
    focusAmos: { pos: [-74, 21.5, -42], target: [-78.5, 19.5, -57], fov: 48 },
    en: {
      title: 'Beis HaMoked South Gate Dawn Inspection Wicket (Pishpesh)',
      optionA: choice('Tanna Kamma · Standard Full-Height South Gate', 'The southern doorway of Beis HaMoked opening into the Azarah is a standard full-height double-leaf cedar gate without a separate wicket.', 'Mishnah Middos 1:7 · Mishnah Tamid 1:3'),
      optionB: choice('R’ Yehudah · Inset Bronze Dawn-Inspection Wicket (Pishpesh)', 'The southern gate into the Azarah is fitted with a small inset bronze wicket door (pishpesh) through which the Kohanim entered at dawn to inspect the courtyard vessels.', 'Mishnah Middos 1:7 (R’ Yehudah) · Rambam, Hilchos Beis HaBechirah 5:10'),
    },
    he: {
      title: 'פשפש שער בית המוקד הדרומי לבילוש הבוקר',
      optionA: choice('תנא קמא · שער דרומי רגיל במלוא גובהו', 'השער הדרומי של בית המוקד הפתוח לעזרה עשוי דלתות ארז רגילות במלוא גובהן בלא פשפש מיוחד.', 'משנה מדות א, ז · משנה תמיד א, ג'),
      optionB: choice('רבי יהודה · פשפש נחושת קטן לבילוש העזרה בשחר', 'בשער הדרומי הפתוח לעזרה קבוע פשפש קטן מנחושת שדרכו נכנסו הכהנים באשמורת הבוקר לבלוש את העזרה.', 'משנה מדות א, ז (רבי יהודה) · רמב״ם הלכות בית הבחירה ה, י'),
    },
  },
  {
    key: 'pinchasChavitinPlacement', zone: 'second_temple', values: ['nashim_west_pavilions', 'nikanor_gatehouse_bays'],
    focusAmos: { pos: [6, 24, 0], target: [21, 17, -13], fov: 58 },
    en: {
      title: 'Pinchas & Osei Chavitin Chambers at Sha’ar Nikanor',
      optionA: choice('Tosefos Yom Tov & Tiferes Yisrael · West Ezras Nashim Pavilions', 'The chambers of Pinchas HaMalbish (right) and Osei Chavitin (left) stand as projecting pavilions flanking Sha’ar Nikanor against the western wall of Ezras Nashim.', 'Mishnah Middos 1:4 · Tosefos Yom Tov & Tiferes Yisrael on Middos 1:4'),
      optionB: choice('Aruch HaShulchan HaAsid (after Rambam) · Nikanor Gatehouse Bays', 'Twin recessed vaulted chambers hollowed directly within the thick masonry flanking bays of the Sha’ar Nikanor gatehouse itself.', 'Rambam, Hilchos Beis HaBechirah 5:17 · Aruch HaShulchan HaAsid, Beis HaBechirah 13:18 · Mishnah Middos 1:4'),
    },
    he: {
      title: 'מקום לשכת פנחס ולשכת עושי חביתין בשער ניקנור',
      optionA: choice('תוספות יום טוב ותפארת ישראל · לשכות בולטות במערב עזרת הנשים', 'לשכת פנחס המלביש מימין ולשכת עושי חביתין משמאל בנויות כלשכות בולטות משני צדי שער ניקנור בכותל המערבי של עזרת הנשים.', 'משנה מדות א, ד · תוספות יום טוב ותפארת ישראל על מדות א, ד'),
      optionB: choice('ערוך השולחן העתיד (בעקבות הרמב״ם) · תאים מקומרים בתוך בית השער', 'שני תאים מקומרים השקועים ישירות בתוך עובי קירות בית שער ניקנור מימין ומשמאל לפתח.', 'רמב״ם הלכות בית הבחירה ה, יז · ערוך השולחן העתיד, בית הבחירה יג, יח · משנה מדות א, ד'),
    },
  },
  {
    key: 'gazisPartitionSeating', zone: 'second_temple', values: ['inlaid_marble_line', 'low_masonry_divider'],
    focusAmos: { pos: [13, 28, 48], target: [13, 18.5, 67.5], fov: 54 },
    en: {
      title: 'Lishkas HaGazis Kodesh/Chol Boundary & Sanhedrin Seating',
      optionA: choice('Tiferes Yisrael · Flush Contrasting Marble Floor Line', 'A flush inlaid band of contrasting marble marks the halachic boundary between the sanctified northern half (Kodesh) and the non-sanctified southern half (Chol) where the Sanhedrin sat.', 'Tiferes Yisrael on Middos 5:4 · Bavli Yoma 25a'),
      optionB: choice('Aruch HaShulchan HaAsid · Low Limestone Divider & Semicircular Stone Bench Ring', 'A low carved limestone partition curb physically marks the Kodesh/Chol division, with the seventy-one sages seated along a semicircular stone bench ring in the southern Chol half.', 'Aruch HaShulchan HaAsid, Beis HaBechirah 13:20 · Mishnah Sanhedrin 4:3 · Bavli Yoma 25a'),
    },
    he: {
      title: 'גבול קודש וחול ומושב הסנהדרין בלשכת הגזית',
      optionA: choice('תפארת ישראל · פס שיש מנוגד משוקע ברצפה', 'פס שיש משוקע בגוון מנוגד מסמן בגובה הרצפה את הגבול בין החצי הצפוני המקודש לבין החצי הדרומי של חול שבו ישבה הסנהדרין.', 'תפארת ישראל על מדות ה, ד · בבלי יומא כה ע״א'),
      optionB: choice('ערוך השולחן העתיד · מחיצת אבן נמוכה וספסלי חצי גורן', 'מחיצת אבן גיר נמוכה ומסותתת מפרידה בין קודש לחול, וספסלי אבן בחצי גורן עגולה ערוכים לסנהדרין בחצי הדרומי של חול.', 'ערוך השולחן העתיד, בית הבחירה יג, כ · משנה סנהדרין ד, ג · בבלי יומא כה ע״א'),
    },
  },
  {
    key: 'rishonMechonotProportions', zone: 'vessels_garments', values: ['rashi_stepped_collar', 'ralbag_cubic_frame'],
    focusAmos: { pos: [-28, 9, 34], target: [-48, 3, 28], fov: 55 },
    en: {
      title: 'First Temple Ten Mechonot Stand Proportions',
      optionA: choice('Rashi · Stepped 1½ + 1 + ½ Amah Carriage, Box & Collar', 'Each bronze Mechonah rises in three stepped tiers — a 1½-amah wheeled undercarriage, a 1-amah paneled box adorned with lions, oxen, and palms, and a ½-amah circular collar cradling the laver.', 'I Melachim 7:27–35 · Rashi on I Melachim 7:27, 35'),
      optionB: choice('Ralbag · Full 4 × 4 × 3 Amah Open-Frame Cubic Carriage', 'A full four-by-four-by-three-amah open-frame cubic bronze wheeled carriage supporting the bronze laver basin snugly inside its upper structural rim.', 'I Melachim 7:27–37 · Ralbag on I Melachim 7:27'),
    },
    he: {
      title: 'פרופורציות עשר המכונות בבית ראשון',
      optionA: choice('רש״י · מרכבה מדורגת (אמה וחצי, אמה וחצי אמה)', 'כל מכונת נחושת בנויה בשלוש מדרגות: גלגלים ומרכבה בגובה אמה וחצי, מסגרת לוחות בגובה אמה וכן עגול בגובה חצי אמה לכיור.', 'מלכים א ז, כז–לה · רש״י על מלכים א ז, כז ולה'),
      optionB: choice('רלב״ג · מרכבת מסגרת קובייתית פתוחה (4 × 4 × 3 אמות)', 'מרכבת נחושת קובייתית פתוחה במידת ארבע על ארבע על שלוש אמות הנושאת את אגן הכיור בתוך שפתה העליונה.', 'מלכים א ז, כז–לז · רלב״ג על מלכים א ז, כז'),
    },
  },
  {
    key: 'rishonYatziaStairs', zone: 'sanctuary', values: ['spiral_lulim', 'nested_flights'],
    focusAmos: { pos: [-46, 28, 44], target: [-88, 12, 14], fov: 54 },
    en: {
      title: 'First Temple Yatzi’a Side-Chamber Ascent (Lulim)',
      optionA: choice('Rashi · Winding Spiral Staircases (Lulim)', 'Winding spiral stair shafts (lulim) ascend inside the southern Yatzi’a bay connecting the stepped five-, six-, and seven-amah side-chamber stories.', 'I Melachim 6:8 · Rashi on I Melachim 6:8'),
      optionB: choice('Radak & Ralbag · Straight Nested Cedar Flights with Landings', 'Straight nested cedar staircase flights with intermediate timber landings climb cleanly from the southern entrance up to the second and third Yatzi’a stories.', 'I Melachim 6:8 · Radak & Ralbag on I Melachim 6:8'),
    },
    he: {
      title: 'מדרגות הלולים ביציע בית ראשון',
      optionA: choice('רש״י · מדרגות לולייניות מסתובבות (לולים)', 'מדרגות לולייניות מתפתלות בתוך האגף הדרומי של היציע ומקשרות בין שלוש הקומות המדורגות בנות חמש, שש ושבע אמות.', 'מלכים א ו, ח · רש״י על מלכים א ו, ח'),
      optionB: choice('רד״ק ורלב״ג · גרמי מדרגות ארז ישרים ומשולבים עם משטחי מעבר', 'גרמי מדרגות ישרים מעץ ארז המשולבים עם משטחי מעבר עולים מן הפתח הדרומי אל הקומה התיכונה והשלישית.', 'מלכים א ו, ח · רד״ק ורלב״ג על מלכים א ו, ח'),
    },
  },
  {
    key: 'shlishiCourtElevations', zone: 'courts_gates', values: ['coplanar_rebbe_rambam', 'malbim_terraced_7_8_10'],
    focusAmos: { pos: [155, 42, 56], target: [20, 10, 0], fov: 58 },
    en: {
      title: 'Third Temple Court Step Elevations & Sanctuary Floor Plane',
      optionA: choice('Lubavitcher Rebbe & Rambam · Concentric 7/8 Rise & Coplanar Sanctuary', 'Concentric outer (7) and inner (8) court step ascents lead to the twelve-step Sanctuary approach with a strictly coplanar Heichal–Devir floor.', 'Lubavitcher Rebbe, Likkutei Sichos Vol. 29 (Re’eh) · Rambam, Hilchos Beis HaBechirah 6:1–4'),
      optionB: choice('Malbim & Gra · Terraced 7/8/10 Court Step-Apron Elevations', 'Progressive terraced stone step-aprons across the outer gate (7), inner gate (8), and upper court terrace (10) stepping upward toward the Sanctuary per Malbim and Gra on Yechezkel.', 'Malbim on Yechezkel 40:17–37 · Vilna Gaon, Tzuras HaBayis on Yechezkel 40'),
    },
    he: {
      title: 'מפלסי המעלות בחצרות הבית השלישי ומישור ההיכל',
      optionA: choice('הרבי מליובאוויטש ורמב״ם · עליית 7 ו־8 מעלות ורצפת היכל־דביר מישורית', 'עליות קונצנטריות של שבע מעלות בחוץ ושמונה בפנים מובילות אל שתים עשרה המעלות ורצפה מישורית אחת להיכל ולדביר.', 'ליקוטי שיחות חלק כט (ראה) · רמב״ם הלכות בית הבחירה ו, א–ד'),
      optionB: choice('מלבי״ם והגר״א · מפלסי אבן מדורגים (7, 8 ו־10) בחצרות', 'מפלסי אבן מדורגים העולים בשבע מעלות בשער החיצון, בשמונה מעלות לשער הפנימי ובמדרג עליון בן עשר מדרגות בחצרות כלפי בית המקדש.', 'מלבי״ם על יחזקאל מ, יז–לז · הגר״א, צורת הבית על יחזקאל מ'),
    },
  },
  {
    key: 'kinnorStringsEra', zone: 'vessels_garments', values: ['seven_strings_temple', 'eight_strings_mashiach', 'ten_strings_asor'],
    focusAmos: { pos: [27, 9, 21], target: [35, 7, 16.7], fov: 48 },
    en: {
      title: 'Strings of the Levitical Kinnor (7, 8, or 10 Strings)',
      optionA: choice('Bavli Arachin · Seven-String Kinnor of the First & Second Temples', 'The classic seven-string Levitical Kinnor played on the Duchan during the First and Second Temples, tuned to the seven notes of earthly song.', 'Bavli Arachin 13b (R’ Yehudah) · Tehillim 16:11'),
      optionB: choice('Yemos HaMashiach · Eight-String Kinnor (Al HaSheminis)', 'The Messianic eight-string Kinnor alluded to in “Al HaSheminis” (Tehillim 12:1), expanding the Temple choir’s harmonic range in the Messianic era.', 'Bavli Arachin 13b (R’ Yehudah & Rav Pappa) · Tehillim 12:1'),
      optionC: choice('Olam HaBa · Ten-String Asor / Nevel', 'The ten-string Asor harp of the World to Come (“Alei Asor v’Alei Navel”, Tehillim 92:4), completing the full tenfold celestial harmony.', 'Bavli Arachin 13b (R’ Yehudah) · Tehillim 92:4'),
    },
    he: {
      title: 'מספר נימי כינור הלויים (שבעה, שמונה או עשרה נימין)',
      optionA: choice('בבלי ערכין · כינור של שבעה נימין בימי הבית הראשון והשני', 'כינור הלויים של שבעה נימין שניגנו בו על הדוכן בימי הבית הראשון והשני, כנגד שבעה קולות שירה.', 'בבלי ערכין יג ע״ב (רבי יהודה) · תהלים טז, יא'),
      optionB: choice('ימות המשיח · כינור של שמונה נימין (על השמינית)', 'כינור ימות המשיח בעל שמונה נימין הרמוז בכתוב ״למנצח על השמינית״ (תהלים יב, א).', 'בבלי ערכין יג ע״ב (רבי יהודה ורב פפא) · תהלים יב, א'),
      optionC: choice('לעולם הבא · נבל עשור בן עשרה נימין', 'כינור העשור של העולם הבא בעל עשרה נימין, שנאמר ״עלי עשור ועלי נבל״ (תהלים צב, ד).', 'בבלי ערכין יג ע״ב (רבי יהודה) · תהלים צב, ד'),
    },
  },
  {
    key: 'magrefahForm', zone: 'vessels_garments', values: ['hundred_sound_organ', 'thousand_sound_pipes', 'bronze_percussion_shovel'],
    focusAmos: { pos: [-30, 7, -5], target: [-34, 4.4, -8], fov: 33 },
    en: {
      title: 'Form of the Magrefah Signal Instrument',
      optionA: choice('Baraisa · 10-Hole × 10-Pipe Wind-Chest Organ (100 Tones)', 'A resonant bronze wind-chest organ with ten vents each feeding ten tuned pipes — producing one hundred distinct tones heard across Jerusalem.', 'Bavli Arachin 10b (Baraisa) · Mishnah Tamid 5:6'),
      optionB: choice('Shmuel · 100-Hole × 10-Tone Multi-Rank Pipe Chest (1,000 Sounds)', 'Shmuel describes an expanded multi-rank bronze pipe chest with one hundred vents each sounding ten notes — yielding a thousand resonant tones.', 'Bavli Arachin 10b–11a (Shmuel) · Mishnah Tamid 5:6'),
      optionC: choice('Rashi · Cast-Bronze Percussion Ash Shovel', 'A heavy cast-bronze ash shovel flung between the Ulam and the Outer Altar whose thunderous clang summoned the Kohanim, Levi’im, and Ma’amad.', 'Rashi on Tamid 30b & Arachin 10b · Mishnah Tamid 5:6'),
    },
    he: {
      title: 'צורת המגרפה שבין האולם למזבח',
      optionA: choice('ברייתא · כלי נשיפה בעל עשרה נקבים ועשרה קנים (מאה קולות)', 'תיבת נשיפה מנחושת ובה עשרה נקבים שכל אחד מוציא עשרה מיני זמר — מאה מיני זמר הנשמעים ברחבי ירושלים.', 'בבלי ערכין י ע״ב (ברייתא) · משנה תמיד ה, ו'),
      optionB: choice('שמואל · תיבת קנים מרובת שורות בת מאה נקבים (אלף קולות)', 'לדעת שמואל היו במגרפה מאה נקבים וכל אחד מוציא עשרה מיני זמר — אלף מיני קולות עוצמתיים.', 'בבלי ערכין י ע״ב–יא ע״א (שמואל) · משנה תמיד ה, ו'),
      optionC: choice('רש״י · יעה נחושת כבד להשמעת קול', 'כלי גריפה כבד מנחושת שזרקוהו בין האולם למזבח וצלצולו העז הזעיק את הכהנים, הלויים ואנשי המעמד.', 'רש״י על תמיד ל ע״ב ועל ערכין י ע״ב · משנה תמיד ה, ו'),
    },
  },
  {
    key: 'choshenPouchCutaway', zone: 'vessels_garments', values: ['closed_breastplate', 'urim_parchment_peek'],
    focusAmos: { pos: [-95.65, 12.98, 0.18], target: [-93.97, 12.7, 0], fov: 24 },
    en: {
      title: 'Choshen Mishpat Folded Pouch & Concealed Urim v’Tumim',
      optionA: choice('Closed Breastplate · Sealed Double-Square Woven Pouch', 'The Choshen Mishpat hangs as a closed doubled one-by-one-zeres woven square bearing the twelve tribal stones on its face, concealing the Urim v’Tumim inside.', 'Shemos 28:16, 30 · Rashi on Shemos 28:16, 30'),
      optionB: choice('Educational Cutaway · Gold-Edged Urim v’Tumim Scroll Peek', 'An educational cutaway gently parts the folded Choshen pouch to reveal the concealed gold-edged Urim v’Tumim parchment scroll bearing the Shem HaMeforash inside.', 'Rashi & Ramban on Shemos 28:30 · Bavli Yoma 73b'),
    },
    he: {
      title: 'כיס חושן המשפט והאורים ותומים הגנוזים בתוכו',
      optionA: choice('חושן סגור · כפול זרת על זרת ככיס אטום', 'חושן המשפט תלוי כריבוע אריג כפול בן זרת על זרת ועליו שתים עשרה אבני השבטים, כשהאורים ותומים טמונים בתוך כפלו.', 'שמות כח, טז ול · רש״י על שמות כח, טז ול'),
      optionB: choice('חתך לימודי · הצצה אל גוויל האורים ותומים שבכפל החושן', 'חתך לימודי מפשיל מעט את כפל כיס החושן ומגלה בתוכו את גוויל האורים ותומים המעוטר בשולי זהב ובו כתב השם המפורש.', 'רש״י ורמב״ן על שמות כח, ל · בבלי יומא עג ע״ב'),
    },
  },
  {
    key: 'yomKippurGoralosMaterial', zone: 'vessels_garments', values: ['boxwood_early', 'gold_yehoshua_ben_gamla'],
    focusAmos: { pos: [14, 7.5, -10], target: [20, 5.2, -15], fov: 44 },
    en: {
      title: 'Material of the Yom Kippur Lottery Tablets (Goralos)',
      optionA: choice('Earlier Practice · Carved Pale Boxwood (Eshkero’a) Tablets', 'In the earlier Second Temple period, the two Yom Kippur lottery tablets drawn from the wooden Kalpi urn were carved of pale dense boxwood (eshkero’a).', 'Mishnah Yoma 3:9 · Bavli Yoma 37a'),
      optionB: choice('Yehoshua ben Gamla · Pure-Gold Lottery Tablets', 'The Kohen Gadol Yehoshua ben Gamla crafted the two Yom Kippur lottery tablets of gleaming pure gold, earning praise in the Mishnah.', 'Mishnah Yoma 3:9 (Yehoshua ben Gamla) · Rambam, Hilchos Avodas Yom HaKippurim 1:10'),
    },
    he: {
      title: 'חומר שני הגורלות של יום הכיפורים (אשכרוע מול זהב)',
      optionA: choice('בתחילה · גורלות מעץ אשכרוע בהיר ומגולף', 'בתחילה היו שני הגורלות שבתוך הקלפי של עץ עשויים מעץ אשכרוע בהיר וצפוף.', 'משנה יומא ג, ט · בבלי יומא לז ע״א'),
      optionB: choice('יהושע בן גמלא · גורלות מזהב טהור ומבהיק', 'הכהן הגדול יהושע בן גמלא עשה את שני הגורלות של יום הכיפורים מזהב טהור והיו מזכירים אותו לשבח.', 'משנה יומא ג, ט (יהושע בן גמלא) · רמב״ם הלכות עבודת יום הכיפורים א, י'),
    },
  },
  {
    key: 'yomKippurHeichalRoute', zone: 'avodah_rites', values: ['south_altar_menorah', 'center_altar_shulchan', 'north_shulchan_wall'],
    focusAmos: { pos: [-78, 18, 0], target: [-102, 11.5, 0], fov: 66 },
    en: {
      title: 'Kohen Gadol’s Yom Kippur Path Through the Heichal',
      optionA: choice('R’ Yehudah · South Aisle (Golden Altar–Menorah)', 'On Yom Kippur the Kohen Gadol walks westward through the Heichal along the southern aisle between the Golden Incense Altar and the Menorah to reach the outer Paroches opening on the south.', 'Bavli Yoma 51b (R’ Yehudah) · Mishnah Yoma 5:1 · Rambam, Hilchos Avodas Yom HaKippurim 4:1'),
      optionB: choice('R’ Meir · Center Aisle (Golden Altar–Shulchan)', 'Walks through the central aisle between the Golden Altar and the Shulchan toward the inner sanctuary partition, then turns southward along the outer Paroches to its southern opening.', 'Bavli Yoma 51b (R’ Meir) · Mishnah Yoma 5:1'),
      optionC: choice('R’ Yose · North Aisle (Shulchan–North Wall)', 'Walks along the northernmost aisle between the Shulchan and the northern Heichal wall, turning across the breadth of the Heichal before the Paroches.', 'Bavli Yoma 51b (R’ Yose) · Mishnah Yoma 5:1'),
    },
    he: {
      title: 'נתיב הילוך הכהן הגדול בהיכל ביום הכיפורים',
      optionA: choice('רבי יהודה · בין מזבח הזהב למנורה (בדרום)', 'ביום הכיפורים מהלך הכהן הגדול מערבה בהיכל במסלול הדרומי שבין מזבח הקטורת למנורה, ישירות אל פתח הפרוכת החיצונה שבדרום.', 'בבלי יומא נא ע״ב (רבי יהודה) · משנה יומא ה, א · רמב״ם הלכות עבודת יום הכיפורים ד, א'),
      optionB: choice('רבי מאיר · בין מזבח הזהב לשולחן (באמצע)', 'מהלך במסלול האמצעי שבין מזבח הזהב לשולחן כלפי מחיצת הדביר, ופונה דרומה על פני הפרוכת החיצונה עד פתחה שבדרום.', 'בבלי יומא נא ע״ב (רבי מאיר) · משנה יומא ה, א'),
      optionC: choice('רבי יוסי · בין השולחן לכותל הצפוני (בצפון)', 'מהלך במסלול הצפוני שבין השולחן לכותל ההיכל הצפוני, ופונה לרוחב ההיכל לפני הפרוכת.', 'בבלי יומא נא ע״ב (רבי יוסי) · משנה יומא ה, א'),
    },
  },
  {
    key: 'yomKippurGoldenAltarSprinkling', zone: 'avodah_rites', values: ['tanna_kamma_circuits', 'r_eliezer_stationary'],
    focusAmos: { pos: [-90.5, 13.8, -3.8], target: [-95, 11.8, 0], fov: 46 },
    en: {
      title: 'Yom Kippur Blood Application on the Golden Altar Horns',
      optionA: choice('Tanna Kamma & Rambam · Walking Around All Four Sides', 'The Kohen Gadol walks around the Golden Incense Altar applying the mixed bull-and-goat blood downward-to-upward on each corner horn in sequence — NE, NW, SW, and SE.', 'Mishnah Yoma 5:5 · Bavli Yoma 58b · Rambam, Hilchos Avodas Yom HaKippurim 4:2'),
      optionB: choice('R’ Eliezer · Standing Stationary in One Spot', 'The Kohen Gadol stands stationary in one place beside the one-amah-square Golden Altar and applies blood to all four horns from there — upward on the nearest horn and downward on the other three.', 'Mishnah Yoma 5:5 (R’ Eliezer) · Bavli Yoma 58b–59a'),
    },
    he: {
      title: 'מתן הדמים על קרנות מזבח הזהב ביום הכיפורים',
      optionA: choice('תנא קמא ורמב״ם · מקיף את ארבע צלעות המזבח', 'הכהן הגדול מקיף את מזבח הקטורת ונותן מן הדמים המעורבים על כל אחת מארבע הקרנות ממטה למעלה לפי הסדר — צפונית־מזרחית, צפונית־מערבית, דרומית־מערבית ודרומית־מזרחית.', 'משנה יומא ה, ה · בבלי יומא נח ע״ב · רמב״ם הלכות עבודת יום הכיפורים ד, ב'),
      optionB: choice('רבי אליעזר · עומד במקומו ומחטא את ארבע הקרנות', 'הכהן הגדול עומד במקומו בצד מזבח הזהב בן האמה על אמה ומחטא את ארבע הקרנות מעמד אחד — בקרן הקרובה לו מלמטה למעלה ובשלוש האחרות מלמעלה למטה.', 'משנה יומא ה, ה (רבי אליעזר) · בבלי יומא נח ע״ב–נט ע״א'),
    },
  },
  {
    key: 'yomKippurUlamCrimsonStrip', zone: 'avodah_rites', values: ['r_ishmael_ulam_strip', 'relay_flags_no_strip'],
    focusAmos: { pos: [-26, 36, 12], target: [-51, 34, 0], fov: 56 },
    en: {
      title: 'Yom Kippur Crimson Wool Strip (Lashon Shel Zehoris) at the Ulam',
      optionA: choice('R’ Ishmael · Crimson Wool Strip Tied Across the Ulam Door', 'A strip of crimson wool (lashon shel zehoris) was tied across the Ulam entrance; when the Azazel goat reached the desert cliff, it miraculously turned snow-white before all Israel.', 'Mishnah Yoma 6:8 (R’ Ishmael) · Bavli Yoma 67a, 68b · Yeshayahu 1:18'),
      optionB: choice('Tanna Kamma & R’ Yehudah · Hilltop Relay Flags (No Ulam Strip)', 'No crimson strip hung on the Ulam entrance: hilltop watchmen waved linen cloths (sudarin) in relay from the wilderness cliff back to Jerusalem — or timed a three-mil walk per R’ Yehudah.', 'Mishnah Yoma 6:8 (Tanna Kamma & R’ Yehudah) · Bavli Yoma 68b'),
    },
    he: {
      title: 'לשון של זהורית בפתח האולם ביום הכיפורים',
      optionA: choice('רבי ישמעאל · לשון של זהורית קשורה על פתח האולם', 'לשון של צמר אדום הייתה קשורה על פתח האולם, ובהגיע השעיר למדבר הייתה מלבינה כנס לעיני כל ישראל.', 'משנה יומא ו, ח (רבי ישמעאל) · בבלי יומא סז ע״א, סח ע״ב · ישעיהו א, יח'),
      optionB: choice('תנא קמא ורבי יהודה · משואות וסודרין ללא לשון בפתח', 'לא הייתה לשון זהורית קשורה על פתח האולם: צופים עמדו על ראשי ההרים והניפו סודרין זה לזה מן המדבר ועד ירושלים, ולדעת רבי יהודה מדדו כדי הילוך שלושה מילין.', 'משנה יומא ו, ח (תנא קמא ורבי יהודה) · בבלי יומא סח ע״ב'),
    },
  },
  {
    key: 'birchasKohanimHeight', zone: 'avodah_rites', values: ['rambam_below_tzitz', 'r_yehudah_above_tzitz'],
    focusAmos: { pos: [-41, 12.2, -3.5], target: [-48.95, 12.2, -5.5], fov: 44 },
    en: {
      title: 'Height of the Kohen Gadol’s Hands in Birchas Kohanim',
      optionA: choice('Rambam & Aruch HaShulchan · Raised Only Up to the Tzitz', 'During Birchas Kohanim on the Ulam steps, the Kohen Gadol raises his hands only up to the golden Tzitz plate, never lifting his fingers above the engraved Divine Name.', 'Bavli Sotah 38a (Tanna Kamma) · Rambam, Hilchos Tefillah 14:9 · Aruch HaShulchan, O.C. 128'),
      optionB: choice('R’ Yehudah · Raised High Overhead Above the Tzitz', 'Following R’ Yehudah in Sotah 38a, the Kohen Gadol lifts his hands fully overhead even above the golden Tzitz, just as the ordinary Kohanim raise their hands above their heads in the Mikdash.', 'Bavli Sotah 38a (R’ Yehudah) · Vayikra 9:22'),
    },
    he: {
      title: 'גובה נשיאת כפי הכהן הגדול בברכת כהנים',
      optionA: choice('רמב״ם וערוך השולחן · מגביה ידיו עד כנגד הציץ בלבד', 'בברכת כהנים על מעלות האולם מגביה הכהן הגדול את ידיו עד כנגד הציץ בלבד ואינו מרים אותן למעלה משם הקודש החקוק בו.', 'בבלי סוטה לח ע״א (תנא קמא) · רמב״ם הלכות תפילה יד, ט · ערוך השולחן או״ח סימן קכח'),
      optionB: choice('רבי יהודה · מגביה ידיו גבוה למעלה מן הציץ', 'לדעת רבי יהודה בסוטה לח ע״א מגביה הכהן הגדול את ידיו גבוה מעל ראשו ואף למעלה מן הציץ, כשאר הכהנים המגביהים ידיהם מעל ראשיהם במקדש.', 'בבלי סוטה לח ע״א (רבי יהודה) · ויקרא ט, כב'),
    },
  },
  {
    key: 'terumasHaDeshenGarments', zone: 'avodah_rites', values: ['four_bigdei_kehunah', 'two_worn_linen'],
    focusAmos: { pos: [18, 19, 24], target: [2, 13.5, 4], fov: 50 },
    en: {
      title: 'Priestly Garments Worn for Pre-Dawn Terumas HaDeshen',
      optionA: choice('R’ Yochanan & Rambam · All Four Bigdei Kehunah', 'Because Terumas HaDeshen is a full sacrificial Avodah atop the Outer Altar, the Kohen wears all four complete white linen Bigdei Kehunah (tunic, trousers, sash, and turban).', 'Bavli Yoma 23b–24a (R’ Yochanan) · Vayikra 6:3 · Rambam, Hilchos Temidin 2:10'),
      optionB: choice('Reish Lakish · Two Worn Linen Garments (Shechakim)', 'Reading “mido bad u’michnesei bad” strictly, Reish Lakish holds the Kohen lifts the pre-dawn ashes wearing only two worn linen garments (kesones and michnasayim) so the ashes do not soil fresh vestments.', 'Bavli Yoma 23b–24a (Reish Lakish) · Vayikra 6:3 · Rashi on Yoma 23b'),
    },
    he: {
      title: 'בגדי הכהן בהרמת תרומת הדשן באשמורת הבוקר',
      optionA: choice('רבי יוחנן ורמב״ם · ארבעה בגדי כהונה שלמים', 'מאחר שתרומת הדשן היא עבודה גמורה בראש המזבח, לובש הכהן את ארבעת בגדי הכהונה המלאים (כתונת, מכנסיים, אבנט ומגבעת).', 'בבלי יומא כג ע״ב–כד ע״א (רבי יוחנן) · ויקרא ו, ג · רמב״ם הלכות תמידין ומוספין ב, י'),
      optionB: choice('ריש לקיש · שני בגדי פשתן שחוקים בלבד (כתונת ומכנסיים)', 'לדעת ריש לקיש מלשון הכתוב ״מדו בד ומכנסי בד״ משמש הכהן בתרומת הדשן בשני בגדי בד שחוקים בלבד כדי שלא יתלכלכו הבגדים החדשים באפר.', 'בבלי יומא כג ע״ב–כד ע״א (ריש לקיש) · ויקרא ו, ג · רש״י על יומא כג ע״ב'),
    },
  },
  {
    key: 'bigdeiLavanGrade', zone: 'vessels_garments', values: ['r_meir_pelusin_12', 'chachamim_18_maneh'],
    focusAmos: { pos: [-97.2, 12.5, 3.2], target: [-93.6, 11.95, 0], fov: 49 },
    en: {
      title: 'Weave & Value Grade of the Yom Kippur Bigdei Lavan',
      optionA: choice('R’ Meir · Morning Pelusin (12 Maneh) & Afternoon Indian Linen (800 Zuz)', 'In the morning the Kohen Gadol wears luminous Egyptian Pelusin linen valued at twelve maneh, and in the afternoon finely spun Indian (Hinduin) linen valued at eight hundred zuz (twenty maneh total).', 'Mishnah Yoma 3:7 (R’ Meir) · Bavli Yoma 34b–35a'),
      optionB: choice('Chachamim & Rambam · Royal 18-Maneh Morning & 12-Maneh Afternoon (30 Maneh)', 'The Sages and Rambam rule the morning Bigdei Lavan were worth eighteen maneh and the afternoon set twelve maneh — thirty maneh total from public treasury funds.', 'Mishnah Yoma 3:7 (Chachamim) · Rambam, Hilchos Klei HaMikdash 8:3'),
    },
    he: {
      title: 'טיב ושווי בגדי הלבן של יום הכיפורים',
      optionA: choice('רבי מאיר · פילוסין בשחר (12 מנה) והינדוין בערב (800 זוז)', 'בשחרית לובש הכהן הגדול בגדי פשתן מפילוסין שבמצרים בשווי שנים עשר מנה, ובין הערביים בגדי הינדוין עדינים בשווי שמונה מאות זוז — עשרים מנה בסך הכול.', 'משנה יומא ג, ז (רבי מאיר) · בבלי יומא לד ע״ב–לה ע״א'),
      optionB: choice('חכמים ורמב״ם · שמונה עשר מנה בשחר ושנים עשר בערב (30 מנה)', 'לדעת חכמים והרמב״ם היו בגדי הלבן של שחרית שווים שמונה עשר מנה ושל בין הערביים שנים עשר מנה — שלושים מנה בסך הכול מתרומת הלשכה.', 'משנה יומא ג, ז (חכמים) · רמב״ם הלכות כלי המקדש ח, ג'),
    },
  },
  {
    key: 'hakhelBimahLocation', zone: 'second_temple', values: ['azarah_court', 'ezras_nashim', 'har_habayis_plaza'],
    focusAmos: { pos: [148, 56, 72], target: [76, 12, 0], fov: 58 },
    en: {
      title: 'Location of the Royal Hakhel Wooden Bimah',
      optionA: choice('Tanna Kamma & Rambam · Inside the Azarah Court', 'Reads Mishnah Sotah 7:8 literally: the king’s wooden Hakhel platform was erected inside the Azarah itself, where kings of the House of David were uniquely permitted to sit.', 'Mishnah Sotah 7:8 · Bavli Sotah 41a–b · Tosefta Sotah 7:8'),
      optionB: choice('Rav Chisda & Rashi · Inside Ezras Nashim', 'Following Rav Chisda (Sotah 41b) and Rashi, the Hakhel Bimah stood in the expansive Ezras Nashim (often termed Azarah), gathering men, women, and children where sitting was permitted.', 'Bavli Sotah 41b (Rav Chisda) · Rashi on Sotah 41a–b · Rambam, Hilchos Chagigah 3:4'),
      optionC: choice('R’ Eliezer ben Yaakov · Outer Har HaBayis Plaza', 'Per R’ Eliezer ben Yaakov in Tosefta Sotah 7:8 and Bavli Sotah 41b, the royal Hakhel platform was built on the broad outer Har HaBayis plaza to accommodate the vast national assembly.', 'Tosefta Sotah 7:8 (R’ Eliezer ben Yaakov) · Bavli Sotah 41b'),
    },
    he: {
      title: 'מקום בימת העץ של המלך במעמד הקהל',
      optionA: choice('תנא קמא ופשט המשנה · בתוך העזרה', 'כפשוטו של לשון משנת סוטה ז, ח: בימת העץ של המלך הוקמה בתוך העזרה ממש, שכן מלכי בית דוד מותרים בישיבה בעזרה.', 'משנה סוטה ז, ח · בבלי סוטה מא ע״א–ע״ב · תוספתא סוטה ז, ח'),
      optionB: choice('רב חסדא ורש״י · בתוך עזרת הנשים', 'לדעת רב חסדא בסוטה מא ע״ב ורש״י עמדה בימת ההקהל בעזרת הנשים הרחבה (שגם היא קרויה עזרה) כדי להקהיל אנשים, נשים וטף במקום המותר בישיבה.', 'בבלי סוטה מא ע״ב (רב חסדא) · רש״י על סוטה מא ע״א–ע״ב · רמב״ם הלכות חגיגה ג, ד'),
      optionC: choice('רבי אליעזר בן יעקב · ברחבת הר הבית החיצונה', 'לדעת רבי אליעזר בן יעקב בתוספתא סוטה ז, ח ובבלי סוטה מא ע״ב עשו את בימת ההקהל בהר הבית הרחב כדי להכיל את קהל ישראל כולו.', 'תוספתא סוטה ז, ח (רבי אליעזר בן יעקב) · בבלי סוטה מא ע״ב'),
    },
  },
  {
    key: 'beisHaMokedLambsCorner', zone: 'second_temple', values: ['middos_sw_corner', 'tamid_nw_corner'],
    focusAmos: { pos: [-54, 48, -96], target: [-84, 20, -68], fov: 54 },
    en: {
      title: 'Lishkas HaTlaim (Tamid Lambs Chamber) Corner in Beis HaMoked',
      optionA: choice('Mishnah Middos 1:6 & Rambam · Southwest Corner', 'Follows Mishnah Middos 1:6 and Rambam: the chamber holding at least six inspected blemish-free Tamid lambs stood in the southwest corner of Beis HaMoked.', 'Mishnah Middos 1:6 · Bavli Yoma 17a · Rambam, Hilchos Beis HaBechirah 5:10'),
      optionB: choice('Mishnah Tamid 3:3 · Northwest Corner', 'Follows Mishnah Tamid 3:3 (reconciled in Yoma 17a): places the Tamid Lambs chamber (Lishkas HaTlaim) in the northwest corner of Beis HaMoked.', 'Mishnah Tamid 3:3 · Bavli Yoma 17a'),
    },
    he: {
      title: 'פינת לשכת הטלאים בתוך בית המוקד',
      optionA: choice('משנה מדות א, ו ורמב״ם · בפינה הדרומית־מערבית', 'לפי משנה מדות א, ו והרמב״ם עמדה לשכת הטלאים המבוקרים לתמיד בפינה הדרומית־מערבית של בית המוקד.', 'משנה מדות א, ו · בבלי יומא יז ע״א · רמב״ם הלכות בית הבחירה ה, י'),
      optionB: choice('משנה תמיד ג, ג · בפינה הצפונית־מערבית', 'לפי משנה תמיד ג, ג (ויישוב הגמרא ביומא יז ע״א) עמדה לשכת הטלאים של התמיד בפינה הצפונית־מערבית של בית המוקד.', 'משנה תמיד ג, ג · בבלי יומא יז ע״א'),
    },
  },
  {
    key: 'heichalGreatGatePassage', zone: 'second_temple', values: ['north_pishpesh_inside', 'r_yehudah_wall_thickness'],
    focusAmos: { pos: [-57, 29, 2], target: [-69, 25, -6], fov: 58 },
    en: {
      title: 'Opening the Heichal Great Gate (Inside vs. Wall Passage)',
      optionA: choice('Tanna Kamma & Rambam · Enter Through North Pishpesh Into Heichal', 'At dawn the Kohen unlocks the small northern pishpesh wicket, steps directly into the Heichal interior, walks southward inside the wall, and unbolts the Great Gate from within.', 'Mishnah Middos 4:2 · Mishnah Tamid 3:7 · Rambam, Hilchos Beis HaBechirah 4:7'),
      optionB: choice('R’ Yehudah · Vaulted Passage Hollowed Inside the 6-Amah Wall', 'R’ Yehudah holds the Kohen did not enter the Heichal at all to open the Great Gate — instead he walked inside a vaulted corridor hollowed through the six-amah wall thickness between the outer and inner doors.', 'Mishnah Middos 4:2 (R’ Yehudah) · Mishnah Tamid 3:7'),
    },
    he: {
      title: 'מעבר פתיחת שער ההיכל הגדול (מבפנים מול עובי הכותל)',
      optionA: choice('תנא קמא ורמב״ם · כניסה דרך הפשפש הצפוני אל תוך ההיכל', 'בשחרית פותח הכהן את הפשפש הצפוני הקטן, נכנס אל תוך חלל ההיכל עצמו, מהלך דרומה לפנים מן הפתח ופותח את השער הגדול מבפנים.', 'משנה מדות ד, ב · משנה תמיד ג, ז · רמב״ם הלכות בית הבחירה ד, ז'),
      optionB: choice('רבי יהודה · מעבר מקומר חלול בתוך עובי כותל שש האמות', 'לדעת רבי יהודה לא נכנס הכהן אל ההיכל כלל כדי לפתוח את השער הגדול, אלא הלך בתוך מעבר חלול בעובי כותל שש האמות בין הדלתות החיצונות לפנימיות.', 'משנה מדות ד, ב (רבי יהודה) · משנה תמיד ג, ז'),
    },
  },
  {
    key: 'thirteenVsFourteenProstrations', zone: 'second_temple', values: ['thirteen_standard', 'fourteen_dir_haetzim'],
    focusAmos: { pos: [118, 28, -22], target: [143, 6.5, -47], fov: 54 },
    en: {
      title: 'Thirteen vs. Fourteen Prostrations & Dir HaEtzim Flagstone',
      optionA: choice('Tanna Kamma · Thirteen Standard Prostrations (Opposite Soreg Breaches)', 'Thirteen prostrations were performed around the Azarah opposite the thirteen breaches made by the Greeks in the Soreg and subsequently repaired by Israel.', 'Mishnah Shekalim 6:1 · Mishnah Middos 2:3 · Rambam, Hilchos Beis HaBechirah 5:3'),
      optionB: choice('Rabban Gamliel & R’ Chananya Sgan HaKohanim · 14th Prostration at Dir HaEtzim', 'The households of Rabban Gamliel and R’ Chananya Sgan HaKohanim added a fourteenth prostration facing the distinct raised marble flagstone in Dir HaEtzim (NE Ezras Nashim), honoring their tradition of the hidden Aron.', 'Mishnah Shekalim 6:1–2 · Bavli Yoma 54a · Rambam, Hilchos Beis HaBechirah 4:1'),
    },
    he: {
      title: 'שלוש עשרה מול ארבע עשרה השתחוויות וטבלת דיר העצים',
      optionA: choice('תנא קמא · שלוש עשרה השתחוויות כנגד פרצות הסורג', 'שלוש עשרה השתחוויות היו משתחווים סביב העזרה כנגד שלוש עשרה הפרצות שפרצו מלכי יוון בסורג וחזרו ישראל וגדרו אותן.', 'משנה שקלים ו, א · משנה מדות ב, ג · רמב״ם הלכות בית הבחירה ה, ג'),
      optionB: choice('רבן גמליאל ורבי חנניה סגן הכהנים · השתחוויה ארבע עשרה בדיר העצים', 'של בית רבן גמליאל ושל בית רבי חנניה סגן הכהנים הוסיפו השתחוויה ארבע עשרה כנגד טבלת השיש המוגבהת בדיר העצים (צפון־מזרח עזרת הנשים), על פי מסורתם ששם נגנז הארון.', 'משנה שקלים ו, א–ב · בבלי יומא נד ע״א · רמב״ם הלכות בית הבחירה ד, א'),
    },
  },
  {
    key: 'kodsheiKodashimAltarTop', zone: 'azarah_altar', values: ['floor_north_only', 'whole_altar_top', 'north_half_altar_top'],
    focusAmos: { pos: [34, 28, -24], target: [0, 12, -8], fov: 56 },
    en: {
      title: 'Kodshei Kodashim Slaughtering Zone (North Floor vs. Altar Top)',
      optionA: choice('Tanna Kamma & Rambam · Azarah Floor North of the Altar Only', 'Kodshei Kodashim must be slaughtered strictly on the paved Azarah floor north of the Outer Altar in Beis HaMitbachayim — never atop the altar itself.', 'Mishnah Zevachim 6:1 · Bavli Zevachim 58a–b · Rambam, Hilchos Ma’aseh HaKorbanos 5:2'),
      optionB: choice('R’ Yose · Entire Outer Altar Top Valid as Tzafon', 'R’ Yose holds that the entire top surface of the Outer Altar shares the halachic status of the northern Azarah floor, validating Kodshei Kodashim slaughtered anywhere atop it.', 'Mishnah Zevachim 6:1 (R’ Yose) · Bavli Zevachim 58a–b'),
      optionC: choice('R’ Yose b’R’ Yehudah · Northern Half of the Altar Top Only', 'R’ Yose b’R’ Yehudah validates slaughtering Kodshei Kodashim specifically on the northern half of the Outer Altar top, corresponding to the northern Azarah.', 'Mishnah Zevachim 6:1 (R’ Yose b’R’ Yehudah) · Bavli Zevachim 58a–b'),
    },
    he: {
      title: 'מקום שחיטת קדשי קדשים (רצפת הצפון מול ראש המזבח)',
      optionA: choice('תנא קמא ורמב״ם · על רצפת העזרה מצפון למזבח בלבד', 'קדשי קדשים נשחטים אך ורק על רצפת העזרה מצפון למזבח בבית המטבחיים, ולא בראש המזבח עצמו.', 'משנה זבחים ו, א · בבלי זבחים נח ע״א–ע״ב · רמב״ם הלכות מעשה הקרבנות ה, ב'),
      optionB: choice('רבי יוסי · כל ראש המזבח כשר כצפון', 'רבי יוסי אומר שכל גג המזבח נחשב כצפון העזרה, ולפיכך קדשי קדשים שנשחטו בכל שטח ראש המזבח כשרים.', 'משנה זבחים ו, א (רבי יוסי) · בבלי זבחים נח ע״א–ע״ב'),
      optionC: choice('רבי יוסי ברבי יהודה · מחצית ראש המזבח הצפונית בלבד', 'רבי יוסי ברבי יהודה מכשיר שחיטת קדשי קדשים דווקא במחצית הצפונית של ראש המזבח, כנגד צפון העזרה.', 'משנה זבחים ו, א (רבי יוסי ברבי יהודה) · בבלי זבחים נח ע״א–ע״ב'),
    },
  },
  {
    key: 'ezrasNashimInterior', zone: 'courts_gates', values: ['tiferes_single_portal', 'ezras_kohanim_dual_bays'],
    focusAmos: { pos: [148, 22, -22], target: [174, 4, -55], fov: 54 },
    en: {
      title: 'Interior Layout of the Four Ezras Nashim Corner Chambers',
      optionA: choice('Tiferes Yisrael · Open Single-Portal Corner Chambers', 'Each 40 × 40 corner chamber opens through one broad doorway into Ezras Nashim with an undivided open interior housing central hearths, oil jars, or timber inspection tables.', 'Mishnah Middos 2:5 · Tiferes Yisrael on Middos 2:5'),
      optionB: choice('Ezras Kohanim · Dual-Portal Chambers Divided into Carved Stone Bays', 'Follows Ezras Kohanim on Middos 2:5: each corner chamber features twin portals and carved limestone interior bay partitions separating cooking, storage, and inspection zones.', 'Mishnah Middos 2:5 · Ezras Kohanim on Middos 2:5'),
    },
    he: {
      title: 'חלוקה פנימית של ארבע לשכות עזרת הנשים',
      optionA: choice('תפארת ישראל · לשכות פתוחות בעלות פתח אחד וחלל אחיד', 'כל אחת מארבע לשכות הפינה נפתחת בפתח רחב אחד אל עזרת הנשים, וחללה הפנימי פתוח ואחיד לכירות הבישול, לכדי השמן או לשולחנות תילוע העצים.', 'משנה מדות ב, ה · תפארת ישראל על מדות ב, ה'),
      optionB: choice('עזרת כהנים · לשכות כפולות־פתחים מחולקות לתאי אבן פנימיים', 'לפי פירוש עזרת כהנים על מדות ב, ה כוללת כל לשכת פינה שני פתחים ומחיצות אבן מסותתות המחלקות את פנים הלשכה לתאי עבודה ואחסון נפרדים.', 'משנה מדות ב, ה · עזרת כהנים על מדות ב, ה'),
    },
  },
  {
    key: 'chalilPlayersIdentity', zone: 'avodah_rites', values: ['r_yose_yisraelim', 'r_meir_avdei_kohanim', 'r_chanina_leviim'],
    focusAmos: { pos: [4.2, 20.4, 8], target: [10.5, 17.8, 14.5], fov: 50 },
    en: {
      title: 'Identity of the Festive Chalil (Flute) Players',
      optionA: choice('R’ Yose · Distinguished Yisraelim (Beis HaPegarim & Beis Tziparyah)', 'R’ Yose teaches that the festive Chalil flutes sounded before the Altar on the twelve annual festival days were played by distinguished Yisraelim families — Beis HaPegarim and Beis Tziparyah from Emmaus — who intermarried with the priesthood.', 'Mishnah Arachin 2:4 (R’ Yose) · Bavli Arachin 10a · Rambam, Hilchos Klei HaMikdash 3:3'),
      optionB: choice('R’ Meir · Avdei Kohanim (Servants of the Kohanim)', 'R’ Meir holds that the festive Chalil players standing before the Altar were Avdei Kohanim (household servants of the priestly families).', 'Mishnah Arachin 2:4 (R’ Meir) · Bavli Arachin 10a'),
      optionC: choice('R’ Chanina ben Antigonus · Levi’im Musicians', 'R’ Chanina ben Antigonus maintains that the festive Chalil flutes before the Altar were played exclusively by Levi’im.', 'Mishnah Arachin 2:4 (R’ Chanina ben Antigonus) · Bavli Arachin 10a'),
    },
    he: {
      title: 'זהות מנגני החליל לפני המזבח במועדים',
      optionA: choice('רבי יוסי · ישראלים מיוחסים (בית הפגרים ובית ציפריא)', 'לדעת רבי יוסי מנגני החליל לפני המזבח בשנים עשר ימים בשנה היו משפחות ישראל מיוחסות — בית הפגרים ובית ציפריא מאמאוס — שהיו משיאין לכהונה.', 'משנה ערכין ב, ד (רבי יוסי) · בבלי ערכין י ע״א · רמב״ם הלכות כלי המקדש ג, ג'),
      optionB: choice('רבי מאיר · עבדי כהנים', 'לדעת רבי מאיר מנגני החליל לפני המזבח היו עבדי כהנים.', 'משנה ערכין ב, ד (רבי מאיר) · בבלי ערכין י ע״א'),
      optionC: choice('רבי חנינא בן אנטיגנוס · לויים משוררים', 'לדעת רבי חנינא בן אנטיגנוס מנגני החליל לפני המזבח היו לויים דווקא.', 'משנה ערכין ב, ד (רבי חנינא בן אנטיגנוס) · בבלי ערכין י ע״א'),
    },
  },
  {
    key: 'kedushahGradesUlamAltar', zone: 'azarah_altar', values: ['ten_grades_tanna_kamma', 'eleven_grades_r_yose'],
    focusAmos: { pos: [-22, 16, 22], target: [-36, 7, 0], fov: 56 },
    en: {
      title: 'Sanctity Grades of Bein HaUlam LaMizbeach (10 vs. 11)',
      optionA: choice('Tanna Kamma · Ten Grades of Sanctity', 'Counts ten grades of sanctity in Eretz Yisrael: unwashed or unkempt Kohanim are barred beyond Bein HaUlam LaMizbeach strictly for Heichal entry.', 'Mishnah Keilim 1:6–9 (Tanna Kamma) · Rambam, Hilchos Beis HaBechirah 7:12–23'),
      optionB: choice('R’ Yose · Eleven Grades & Distinct Ulam–Altar Zone', 'R’ Yose distinguishes an eleventh grade barring unwashed or bareheaded Kohanim from the entire Bein HaUlam LaMizbeach zone and widening the Ketores pullback.', 'Mishnah Keilim 1:9 (R’ Yose) · Tosefta Keilim Bava Kamma 1:12 · Mishnah Tamid 6:3'),
    },
    he: {
      title: 'מעלות הקדושה שבין האולם ולמזבח (עשר מול אחת עשרה)',
      optionA: choice('תנא קמא · עשר קדושות', 'מונה עשר קדושות בארץ ישראל, וכהנים שלא רחצו ידיהם ורגליהם או פרועי ראש מנועים מבין האולם ולמזבח לכניסה להיכל.', 'משנה כלים א, ו–ט (תנא קמא) · רמב״ם הלכות בית הבחירה ז, יב–כג'),
      optionB: choice('רבי יוסי · אחת עשרה קדושות ותחום מובדל בין האולם למזבח', 'רבי יוסי מבדיל מעלת קדושה אחת עשרה האוסרת על כהנים שלא רחצו או פרועי ראש את כל שטח בין האולם ולמזבח ומרחיבה את הפרישה בשעת הקטורת.', 'משנה כלים א, ט (רבי יוסי) · תוספתא כלים בבא קמא א, יב · משנה תמיד ו, ג'),
    },
  },
  {
    key: 'pesachShabbosFlaying', zone: 'avodah_rites', values: ['chachamim_staves', 'r_eliezer_shoulders'],
    focusAmos: { pos: [8, 31, -20], target: [-13, 18, -38], fov: 56 },
    en: {
      title: 'Hanging & Flaying the Korban Pesach on Shabbos',
      optionA: choice('Chachamim · Smooth Peeled Staves Across Shoulders', 'When the iron hooks in Beis HaMitbachayim ran out on Erev Pesach falling on Shabbos, pilgrims rested smooth peeled wooden staves across one another’s shoulders to hang and flay the Korban Pesach.', 'Mishnah Pesachim 5:9 (Chachamim) · Bavli Pesachim 64a · Rambam, Hilchos Korban Pesach 1:19'),
      optionB: choice('R’ Eliezer · Bare Hands Linked on Shoulders (No Staves)', 'R’ Eliezer forbids carrying staves on Shabbos: instead, pairs of pilgrims linked bare hands on each other’s shoulders to hang and flay the Korban Pesach.', 'Mishnah Pesachim 5:9 (R’ Eliezer) · Bavli Pesachim 64a'),
    },
    he: {
      title: 'תלייה והפשטת קרבן פסח בשבת כשאין אונקליות',
      optionA: choice('חכמים · מקלות דקים וחלקים על הכתפיים', 'כשלא היה מקום באונקליות בבית המטבחיים בערב פסח שחל בשבת, הניחו מקלות עץ דקים וחלקים על כתפיהם ותלו והפשיטו את קרבן הפסח.', 'משנה פסחים ה, ט (חכמים) · בבלי פסחים סד ע״א · רמב״ם הלכות קרבן פסח א, יט'),
      optionB: choice('רבי אליעזר · ידיים על כתפי חברו בלא מקלות', 'רבי אליעזר אוסר לטלטל מקלות בשבת: זוגות הניחו ידיהם על כתפי חבריהם ותלו והפשיטו את קרבן הפסח על זרועותיהם.', 'משנה פסחים ה, ט (רבי אליעזר) · בבלי פסחים סד ע״א'),
    },
  },
  {
    key: 'shofarosBirdChests', zone: 'second_temple', values: ['chachamim_kinim_gozlei', 'r_yehudah_both_voluntary'],
    focusAmos: { pos: [121, 14, -37], target: [108, 7, -54], fov: 56 },
    en: {
      title: 'Inscriptions on Shofaros Bird-Offering Chests 3 & 4',
      optionA: choice('Chachamim · Chest 3 “Kinim” & Chest 4 “Gozlei Olah”', 'Chest 3 is inscribed Kinim (obligatory bird pairs — Chatas & Olah) and Chest 4 Gozlei Olah (voluntary burnt-offering pigeons).', 'Mishnah Shekalim 6:5 (Chachamim) · Rambam, Hilchos Shekalim 2:2'),
      optionB: choice('R’ Yehudah · Both Chests Dedicated to Voluntary Olos', 'R’ Yehudah labels both Chest 3 and Chest 4 strictly for voluntary burnt-offering birds (Olos) so mixed funds can never invalidate a Chatas.', 'Mishnah Shekalim 6:5 (R’ Yehudah) · Bavli Menachos 107b · Yerushalmi Shekalim 6:5'),
    },
    he: {
      title: 'כתובות שופרות העופות השלישי והרביעי במקדש',
      optionA: choice('חכמים · שופר ג׳ ״קינים״ ושופר ד׳ ״גוזלי עולה״', 'על השופר השלישי כתוב ״קינים״ (זוגות עופות של חובה) ועל השופר הרביעי כתוב ״גוזלי עולה״ (עופות עולת נדבה).', 'משנה שקלים ו, ה (חכמים) · רמב״ם הלכות שקלים ב, ב'),
      optionB: choice('רבי יהודה · שני השופרות לעולות נדבה בלבד', 'רבי יהודה מייחד את שני השופרות לעולות נדבה בלבד כדי שערבוב מעות לא יפסול חטאת שמתו בעליה.', 'משנה שקלים ו, ה (רבי יהודה) · בבלי מנחות קז ע״ב · ירושלמי שקלים ו, ה'),
    },
  },
  {
    key: 'sukkosChantFormulas', zone: 'avodah_rites', values: ['tanna_kamma_ana_hashem', 'r_yehudah_ani_vaho'],
    focusAmos: { pos: [37, 26, 29], target: [0, 10, 0], fov: 56 },
    en: {
      title: 'Sukkos Aravah Circuit & East Gate Chant Formulas',
      optionA: choice('Tanna Kamma · “Ana Hashem Hoshiah Na”', 'During the Sukkos Aravah circuits around the Outer Altar (seven times on Hoshana Rabbah), the Kohanim chant “Ana Hashem hoshiah na”.', 'Mishnah Sukkah 4:5 (Tanna Kamma) · Tehillim 118:25 · Rambam, Hilchos Lulav 7:23'),
      optionB: choice('R’ Yehudah · “Ani VaHo Hoshiah Na” & “Anu l’Yah”', 'R’ Yehudah records chanting “Ani VaHo hoshiah na” during the altar circuits alongside the East Gate dawn declaration “Anu l’Yah u’l’Yah eineinu”.', 'Mishnah Sukkah 4:5, 5:4 (R’ Yehudah) · Bavli Sukkah 45a, 51b'),
    },
    he: {
      title: 'נוסח קריאות הקפת המזבח ושער המזרח בסוכות',
      optionA: choice('תנא קמא · ״אנא ה׳ הושיעה נא״', 'בהקפות הערבה סביב המזבח בסוכות (ושבע פעמים בהושענא רבה) קוראים הכהנים ״אנא ה׳ הושיעה נא״.', 'משנה סוכה ד, ה (תנא קמא) · תהלים קיח, כה · רמב״ם הלכות לולב ז, כג'),
      optionB: choice('רבי יהודה · ״אני והו הושיעה נא״ ו״אנו לי־ה ולי־ה עינינו״', 'לדעת רבי יהודה קראו בהקפות המזבח ״אני והו הושיעה נא״, בצד ההכרזה בשער המזרח ״אנו לי־ה ולי־ה עינינו״.', 'משנה סוכה ד, ה; ה, ד (רבי יהודה) · בבלי סוכה מה ע״א, נא ע״ב'),
    },
  },
  {
    key: 'metzoraExtraImmersion', zone: 'avodah_rites', values: ['tanna_kamma_extra_tevilah', 'r_yehudah_no_extra'],
    focusAmos: { pos: [74, 24, -22], target: [46, 9, -42], fov: 56 },
    en: {
      title: 'Eighth-Day Metzora Immersion in Lishkas HaMetzora’im',
      optionA: choice('Tanna Kamma & Rambam · Additional Daytime Immersion in NW Chamber', 'The purified Metzora performs an additional daytime immersion in Lishkas HaMetzora’im (NW Ezras Nashim) before standing at Sha’ar Nikanor for the Asham blood and oil applications.', 'Mishnah Negaim 14:8 (Tanna Kamma) · Mishnah Middos 2:5 · Rambam, Hilchos Mechusrei Kapparah 4:2'),
      optionB: choice('R’ Yehudah · No Extra Immersion Beyond Day Seven', 'R’ Yehudah requires no extra eighth-day immersion in Lishkas HaMetzora’im beyond the seventh-day purification immersion.', 'Mishnah Negaim 14:8 (R’ Yehudah) · Tosefta Negaim 8:8'),
    },
    he: {
      title: 'טבילה נוספת למצורע ביום השמיני בלשכת המצורעים',
      optionA: choice('תנא קמא ורמב״ם · טבילה נוספת ביום בלשכת המצורעים', 'המצורע הטהור טובל טבילה נוספת ביום בלשכת המצורעים (בצפון־מערב עזרת הנשים) קודם עמידתו בשער ניקנור.', 'משנה נגעים יד, ח (תנא קמא) · משנה מדות ב, ה · רמב״ם הלכות מחוסרי כפרה ד, ב'),
      optionB: choice('רבי יהודה · אין צורך בטבילה נוספת מעבר ליום השביעי', 'רבי יהודה אינו מצריך טבילה נוספת ביום השמיני מעבר לטבילת היום השביעי.', 'משנה נגעים יד, ח (רבי יהודה) · תוספתא נגעים ח, ח'),
    },
  },
  {
    key: 'bikkurimBasketTiming', zone: 'avodah_rites', values: ['tanna_kamma_on_shoulder', 'r_yehudah_lowered_arami'],
    focusAmos: { pos: [-35, 29.2, 22], target: [-26.5, 22, 13.5], fov: 50 },
    en: {
      title: 'Timing of Lowering the Bikkurim Basket for Tenufah',
      optionA: choice('Tanna Kamma & Rambam · Kept on Shoulder Until “Arami Oved Avi”', 'The pilgrim keeps the Bikkurim basket on his shoulder until reaching “Arami oved avi”, then lowers it and holds the rim with the Kohen for Tenufah waving.', 'Mishnah Bikkurim 3:6 (Tanna Kamma) · Devarim 26:3–5 · Rambam, Hilchos Bikkurim 3:12'),
      optionB: choice('R’ Yehudah · Lowered Earlier at Start of Declaration', 'R’ Yehudah holds the pilgrim lowers the Bikkurim basket from his shoulder earlier at the very start of the Mikra Bikkurim declaration.', 'Mishnah Bikkurim 3:6 (R’ Yehudah) · Yerushalmi Bikkurim 3:5'),
    },
    he: {
      title: 'זמן הורדת סל הביכורים מן הכתף לתנופה',
      optionA: choice('תנא קמא ורמב״ם · על הכתף עד ״ארמי אובד אבי״', 'עולה הרגל משאיר את סל הביכורים על כתפו עד שמגיע ל״ארמי אובד אבי״, ואז מורידו ואוחז בשפתיו עם הכהן לתנופה.', 'משנה ביכורים ג, ו (תנא קמא) · דברים כו, ג–ה · רמב״ם הלכות ביכורים ג, יב'),
      optionB: choice('רבי יהודה · מורידו מוקדם יותר בתחילת המקרא', 'רבי יהודה סובר שמוריד את סל הביכורים מכתפו מוקדם יותר כבר בתחילת מקרא ביכורים.', 'משנה ביכורים ג, ו (רבי יהודה) · ירושלמי ביכורים ג, ה'),
    },
  },
  {
    key: 'altarFirewoodSpecies', zone: 'azarah_altar', values: ['tanna_kamma_olive_vine', 'r_eliezer_seven_banned'],
    focusAmos: { pos: [17, 25, 16], target: [1, 14, 2], fov: 56 },
    en: {
      title: 'Permitted & Disqualified Firewood Species on the Outer Altar',
      optionA: choice('Tanna Kamma & Rambam · Only Olivewood & Grapevine Banned', 'Only olivewood and grapevine are disqualified from the Outer Altar pyres, favoring clean-burning fig, nut, and oil-pine logs.', 'Mishnah Tamid 2:3 · Bavli Tamid 29a–b (Tanna Kamma) · Rambam, Hilchos Issurei Mizbeach 7:3'),
      optionB: choice('R’ Eliezer · Five Additional Smokier Species Also Barred', 'R’ Eliezer also bars five additional species — oak, palm, carob, sycamore, and hackberry — for burning smokily or slowly.', 'Bavli Tamid 29b (R’ Eliezer) · Mishnah Tamid 2:3'),
    },
    he: {
      title: 'מיני עצי המערכה הכשרים והפסולים למזבח החיצון',
      optionA: choice('תנא קמא ורמב״ם · זית וגפן בלבד פסולים', 'עץ זית וגפן בלבד פסולים למערכות המזבח החיצון, ומעדיפים מורביות של תאנה, אגוז ועץ שמן.', 'משנה תמיד ב, ג · בבלי תמיד כט ע״א–ע״ב (תנא קמא) · רמב״ם הלכות איסורי מזבח ז, ג'),
      optionB: choice('רבי אליעזר · פוסל חמישה מיני עצים נוספים', 'רבי אליעזר פוסל גם חמישה מינים נוספים — אלון, דקל, חרוב, שקמה ומיש — מפני שהם מעלים עשן או בוערים לאט.', 'בבלי תמיד כט ע״ב (רבי אליעזר) · משנה תמיד ב, ג'),
    },
  },
  {
    key: 'ikkarShirahFocus', zone: 'avodah_rites', values: ['bapeh_vocal_primary', 'bichli_instrumental_primary'],
    focusAmos: { pos: [17, 12, -25], target: [35, 6, -13], fov: 50 },
    en: {
      title: 'Primary Essence of Levitical Song (Vocal vs. Instrumental)',
      optionA: choice('Chachamim & Rambam · Vocal Choir Primary (Ikkar Shirah BaPeh)', 'The essential Levitical song is vocal (Ikkar shirah bapeh), foregrounding the choir of at least twelve singing Levi’im on the Duchan.', 'Bavli Arachin 11a · Bavli Sukkah 50b–51a · Rambam, Hilchos Klei HaMikdash 3:3'),
      optionB: choice('R’ Yose · Instrumental Orchestra Primary (Ikkar Shirah BiChli)', 'The essential Levitical song is instrumental (Ikkar shirah bichli), foregrounding the harp, lyre, and cymbal orchestra on the Duchan.', 'Bavli Arachin 11a · Bavli Sukkah 50b–51a (R’ Yose)'),
    },
    he: {
      title: 'עיקר שירת הלויים על הדוכן (בפה מול בכלי)',
      optionA: choice('חכמים ורמב״ם · עיקר שירה בפה (מקהלת הלויים בראש)', 'עיקר שירת הלויים הוא בפה, ומקהלת שנים עשר לויים משוררים ומעלה עומדת בקדמת הדוכן.', 'בבלי ערכין יא ע״א · בבלי סוכה נ ע״ב–נא ע״א · רמב״ם הלכות כלי המקדש ג, ג'),
      optionB: choice('רבי יוסי · עיקר שירה בכלי (תזמורת הכלים בראש)', 'עיקר שירת הלויים הוא בכלי, ותזמורת הנבלים, הכינורות והצלצל עומדת בקדמת הדוכן.', 'בבלי ערכין יא ע״א · בבלי סוכה נ ע״ב–נא ע״א (רבי יוסי)'),
    },
  },
  {
    key: 'outerAltarFootprintStudy', zone: 'azarah_altar', values: ['standard_footprint', 'rav_yosef_alt_footprint'],
    focusAmos: { pos: [54, 48, 48], target: [0, 8, 0], fov: 58 },
    en: {
      title: 'Outer Altar Footprint Study (20×20 Bronze / 60×60 Allowance)',
      optionA: choice('Standard Stone Footprint · 28×28 (Rishon) / 32×32 (Shlishi)', 'Shows the canonical stone Outer Altar footprints: 28 × 28 amos in Bayis Rishon and 32 × 32 amos in Bayis Shlishi.', 'Bavli Zevachim 61b–62a · Mishnah Middos 3:1 · Rambam, Hilchos Beis HaBechirah 2:5'),
      optionB: choice('Alternate Footprint Overlay · 20×20 (Divrei HaYamim) & Rav Yosef 60×60', 'Overlays the II Divrei HaYamim 20 × 20 bronze footprint in Bayis Rishon and Rav Yosef’s theoretical up-to-60 × 60 expansion outline in Bayis Shlishi.', 'Bavli Zevachim 61b–62a (Rav Yosef) · II Divrei HaYamim 4:1'),
    },
    he: {
      title: 'עיון במתאר שטח המזבח החיצון (20×20 ושיעור 60×60)',
      optionA: choice('מתאר המזבח המקובל · 28×28 (ראשון) ו־32×32 (שלישי)', 'מציג את מתאר בסיס מזבח האבנים המקובל: 28 על 28 אמות בבית ראשון ו־32 על 32 אמות בבית שלישי.', 'בבלי זבחים סא ע״ב–סב ע״א · משנה מדות ג, א · רמב״ם הלכות בית הבחירה ב, ה'),
      optionB: choice('מתאר עיוני · 20×20 (דברי הימים) והרחבת 60×60 לרב יוסף', 'מציג קו מתאר של 20 על 20 אמות מדברי הימים ב ד, א בבית ראשון ואת גבול ההרחבה העיונית עד 60 על 60 אמות לדעת רב יוסף בבית שלישי.', 'בבלי זבחים סא ע״ב–סב ע״א (רב יוסף) · דברי הימים ב ד, א'),
    },
  },
  {
    key: 'pesachDoorsClosing', zone: 'avodah_rites', values: ['abaye_miraculous_ninalu', 'rava_manual_noalin'],
    focusAmos: { pos: [55, 19, 9], target: [28, 19, 0], fov: 56 },
    en: {
      title: 'Closing the Azarah Doors for Each Korban Pesach Group',
      optionA: choice('Abaye · Miraculous Self-Closing Doors (Nin’alu)', 'Once the Azarah filled with each Korban Pesach group, the Azarah gates miraculously swung shut on their own (nin’alu).', 'Bavli Pesachim 64b (Abaye) · Mishnah Pesachim 5:5'),
      optionB: choice('Rava · Kohanim & Levi’im Manually Shut the Doors (No’alin)', 'Reading no’alin, Rava holds that Kohanim and Levi’im manually pushed the Azarah doors closed for each Korban Pesach group.', 'Bavli Pesachim 64b (Rava) · Mishnah Pesachim 5:5 · Rambam, Hilchos Korban Pesach 1:10'),
    },
    he: {
      title: 'נעילת דלתות העזרה לכל כת בקרבן פסח',
      optionA: choice('אביי · ״ננעלו״ — נסגרו מאליהן בנס', 'משנתמלאה העזרה בכל כת של קרבן פסח, נסגרו דלתות העזרה מאליהן דרך נס (״ננעלו״).', 'בבלי פסחים סד ע״ב (אביי) · משנה פסחים ה, ה'),
      optionB: choice('רבא · ״נועלין״ — הכהנים והלויים סגרו בידיהם', 'רבא גורס ״נועלין״ — הכהנים והלויים סגרו את דלתות העזרה בידיהם לכל כת.', 'בבלי פסחים סד ע״ב (רבא) · משנה פסחים ה, ה · רמב״ם הלכות קרבן פסח א, י'),
    },
  },
  {
    key: 'yomKippurMatzlifArc', zone: 'avodah_rites', values: ['griz_uniform_whip', 'tiferes_high_then_seven'],
    focusAmos: { pos: [-116, 13.8, 3.2], target: [-123.5, 11.4, 0], fov: 54 },
    en: {
      title: 'Yom Kippur Devir Sprinkling Arc (K’Matzlif)',
      optionA: choice('Griz & Minchas Chinuch · Uniform Downward Whip Arc (All 8)', 'Reads k’matzlif (like one cracking a whip) as a uniform downward arc for all eight Yom Kippur Devir sprinklings.', 'Bavli Yoma 53b · Mishnah Yoma 5:3 · Chidushei HaGriz on Yoma 53b · Minchas Chinuch 185'),
      optionB: choice('Tiferes Yisrael · High Initial Flick & 7 Progressively Lower Sprays', 'Depicts a high initial upward flick followed by seven progressively lower sprays stepping along the Devir.', 'Mishnah Yoma 5:3 · Tiferes Yisrael (Yachin) on Yoma 5:3'),
    },
    he: {
      title: 'קשת ההזאות כמצליף בקודש הקודשים ביום הכיפורים',
      optionA: choice('חידושי הגרי״ז ומנחת חינוך · תנועת מצליף אחידה לכל השמונה', 'מפרשים ״כמצליף״ כתנועת הצלפה אחידה כלפי מטה לכל שמונה ההזאות בקודש הקודשים ביום הכיפורים.', 'בבלי יומא נג ע״ב · משנה יומא ה, ג · חידושי הגרי״ז על יומא נג ע״ב · מנחת חינוך מצווה קפה'),
      optionB: choice('תפארת ישראל · הזאה ראשונה גבוהה ואחריה שבע מדורגות', 'מתאר הזאה ראשונה גבוהה כלפי מעלה ואחריה שבע הזאות נמוכות ההולכות ומתקדמות במדורג.', 'משנה יומא ה, ג · תפארת ישראל (יכין) על יומא ה, ג'),
    },
  },
  {
    key: 'tamidMenorahInterleave', zone: 'avodah_rites', values: ['tiferes_five_pause_two', 'griz_tight_ketores_handoff'],
    focusAmos: { pos: [-90.5, 14.5, 4.5], target: [-97, 11.8, 3.2], fov: 56 },
    en: {
      title: 'Morning Hatavas HaNeiros Split & Ketores Interleaving',
      optionA: choice('Tiferes Yisrael · Clean 5 Lamps, Pause for Tamid Blood, Then 2', 'Morning cleaning of five Menorah lamps pauses for the Tamid blood-dashing before tending the final two lamps (Hatavas HaNeiros split).', 'Mishnah Tamid 3:9, 6:1–3 · Tiferes Yisrael on Tamid 3:9, 6:1 · Bavli Yoma 33a–b'),
      optionB: choice('Chidushei HaGriz · Tightly Interleaved Ketores Coal-Pan Handoff', 'Following Chidushei HaGriz, the final two lamps are tightly interleaved with the Ketores incense-coal handoff sequence inside the Heichal.', 'Chidushei HaGriz on Yoma 33a–b · Bavli Yoma 33a–b · Rambam, Hilchos Temidin 3:12'),
    },
    he: {
      title: 'שילוב הטבת חמש ושתי נרות המנורה עם הקטורת בשחר',
      optionA: choice('תפארת ישראל · הטבת חמש נרות, הפסקה לזריקת התמיד, ואז שתי נרות', 'הטבת חמש נרות בשחר מפסיקה לזריקת דם התמיד לפני הטבת שתי הנרות הנותרות.', 'משנה תמיד ג, ט; ו, א–ג · תפארת ישראל על תמיד ג, ט ופרק ו, א · בבלי יומא לג ע״א–ע״ב'),
      optionB: choice('חידושי הגרי״ז · שילוב הדוק עם הכנסת הגחלים והקטורת בהיכל', 'לפי חידושי הגרי״ז משתלבת הטבת שתי הנרות האחרונות ברצף הדוק עם הכנסת הגחלים והקטורת בהיכל.', 'חידושי הגרי״ז על יומא לג ע״א–ע״ב · בבלי יומא לג ע״א–ע״ב · רמב״ם הלכות תמידין ומוספין ג, יב'),
    },
  },
]
