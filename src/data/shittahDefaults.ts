/**
 * The readings themselves: their ids and the default choice of each. This is all that the first frame needs.
 *
 * The words for them (titles, summaries, citations, presets and zones) are in `shittos.ts`, about 77 KB gzipped.
 * That file loads through `ensureShittos()` when a link or a saved choice names a reading, or when a view shows one.
 * Import the defaults and the types from here on the boot path. An import of `shittos.ts` would bring the words back.
 */
import type { AmahStandardId } from './units'

export type ChoshenTribeOrderOption = 'rambam_birth_order' | 'midrash_leah_first'
export type MaasehChoshevWeaveOption = 'rashi_lion_eagle' | 'rambam_matched_faces'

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

/**
 * The ids are kept stable so that old links and saved choices still open. Some of them carry a name that is not the
 * authority for the reading (for example `raavad_half`, `rashi_linen` and `radbaz_tiferes`). The labels and citations in
 * `shittos.ts` say whose reading each one is.
 */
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
  sheniAliyahProfile: 'unified_70' | 'stepped_taim_roof'
  kohenHedyotAvnet: 'rambam_shaatnez' | 'rashi_linen'
  meilCut: 'rambam_split' | 'raavad_unsplit'
  tzitzLines: 'one_line' | 'two_lines'
  outerAltarHeight: 'rambam_58' | 'rashi_54'
  bazichimPlacement: 'rambam_beside' | 'rashi_atop'
  heichalVesselDepth: 'rambam_third' | 'raavad_half'
  argamanHue: 'rambam_crimson' | 'raavad_purple'
  choshenTribeOrder: ChoshenTribeOrderOption
  choshenUrimMode: 'rambam_yah_bulging' | 'rashi_yeshurun_glow'
  menorahEmergency: 'gold_mikshah' | 'non_gold_hollow' | 'wood_r_yose'
  mishkanKerashim: 'rashi_uniform' | 'r_yehudah_tapered'
  mishkanRoof: 'rashi_flat' | 'netziv_raised_ohel'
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
  kolehOrev: 'rambam_blade' | 'rashi_plates'
  herodianMarblePalette: 'rashi' | 'rabbeinu_gershom'
  beisHaMokedRoof: 'kipah_dome' | 'flat_terrace'
  shulchanTubes: 'chachamim_senifim' | 'r_yehudah_no_senifim'
  harHaBayisAlignment: 'koren_rock' | 'radbaz_tiferes' | 'goren_south'
  techeilesHue: 'murex_sky' | 'radzyn_indigo'
  mishkanYeriosSide: 'rashi_outside' | 'r_yehudah_to_sockets'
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
  beisHaChalifosMode: 'active_niches' | 'with_genizah'
  roofMaakehHeight: 'three_plus_one' | 'four_excluded'
  herodianMarbleCourses: 'three_stones' | 'two_stones'
  nikanorStepsCurve: 'convex_drum' | 'tiferes_full_width'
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
  shlishiWallFinish: 'gilded_cedar' | 'malbim_measured_panels'
  altarWhitewashCadence: 'twice_yearly' | 'weekly_erev_shabbos'
  nikanorDoorsAlloy: 'corinthian_gold_sheen' | 'burnished_copper'
  chelStepsWrap: 'east_flight_only' | 'three_side_wrap'
  shlishiUlamPortalWidth: 'radak_14_amos' | 'rambam_20_amos'
  ulamAmaltraos: 'flush_milas_oak' | 'projecting_cedar'
  rishonDevirDoorposts: 'rashi_chamfered_five' | 'ralbag_rectangular'
  aronZerCrown: 'rashi_raised_crown' | 'flush_lip_band'
  evenHaMaalosPlacement: 'broad_three_step' | 'compact_plinth'
  kiyorPedestalShape: 'open_box_tosafos' | 'overturned_pot_tosafos'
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
  rishonYatziaStairs: 'spiral_lulim' | 'radak_arubah'
  shlishiCourtElevations: 'coplanar_rebbe_rambam' | 'malbim_step_eilim'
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
  hakhelBimahLocation: 'ezras_nashim' | 'azarah_court' | 'har_habayis_plaza'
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
  maasehChoshevWeave: MaasehChoshevWeaveOption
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
  sheniAliyahProfile: 'unified_70',
  kohenHedyotAvnet: 'rambam_shaatnez',
  meilCut: 'rambam_split',
  tzitzLines: 'two_lines',
  outerAltarHeight: 'rambam_58',
  bazichimPlacement: 'rambam_beside',
  heichalVesselDepth: 'rambam_third',
  argamanHue: 'rambam_crimson',
  choshenTribeOrder: 'rambam_birth_order',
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
  kolehOrev: 'rambam_blade',
  herodianMarblePalette: 'rashi',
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
  beisHaChalifosMode: 'active_niches',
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
  shlishiUlamPortalWidth: 'radak_14_amos',
  ulamAmaltraos: 'flush_milas_oak',
  rishonDevirDoorposts: 'rashi_chamfered_five',
  aronZerCrown: 'rashi_raised_crown',
  evenHaMaalosPlacement: 'broad_three_step',
  kiyorPedestalShape: 'open_box_tosafos',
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
  hakhelBimahLocation: 'ezras_nashim',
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
  maasehChoshevWeave: 'rashi_lion_eagle',
}

// Yoma 51b–52a. Both northern approaches presuppose R’ Yose’s single curtain.
export const SHITTAH_COUPLINGS = {
  yomKippurHeichalRoute: {
    center_altar_shulchan: { sheniParochesCount: 'r_yose_single' },
    north_shulchan_wall: { sheniParochesCount: 'r_yose_single' },
  },
} as const

/**
 * Whether the Aliyah of Herod's House stands alone above the roofs of the Ta'im. That needs the stepped plan with its rows of
 * rooms. The House of the Rambam goes up as one block, with the way to the Aliyah within it (Commentary to Middos 4:5).
 */
export const aliyahStandsAlone = (
  { sheniAliyahProfile, lionFootprint, taimPlan }: Pick<ShittahOptions, 'sheniAliyahProfile' | 'lionFootprint' | 'taimPlan'>,
): boolean => sheniAliyahProfile === 'stepped_taim_roof' && lionFootprint === 'stepped' && taimPlan === 'row_cells'

/** The three choices about the plan of Herod's House, after a visitor has made the choices in `asked`: the last one brings those that it needs. */
export function couplePlanOfHouse(next: ShittahOptions, asked: Readonly<Partial<ShittahOptions>>): ShittahOptions {
  const plan = { ...next }
  // The nested Ta'im of the Rambam come with the tapered walls, which hold their outer galleries.
  if (asked.taimPlan === 'rambam_nested') plan.lionFootprint = 'rambam_taper'
  else if (asked.sheniAliyahProfile === 'stepped_taim_roof' && asked.lionFootprint !== 'rambam_taper') {
    plan.lionFootprint = 'stepped'
    plan.taimPlan = 'row_cells'
  } else if (plan.lionFootprint !== 'rambam_taper') plan.taimPlan = 'row_cells'
  if (!aliyahStandsAlone(plan)) plan.sheniAliyahProfile = 'unified_70'
  return plan
}

export function coupledShittah(reading: ShittahOptions): ShittahOptions {
  const route = reading.yomKippurHeichalRoute
  const next = route && route !== 'south_altar_menorah'
    ? { ...reading, ...SHITTAH_COUPLINGS.yomKippurHeichalRoute[route] }
    : reading
  return next.sheniAliyahProfile === 'stepped_taim_roof' && !aliyahStandsAlone(next) ? { ...next, sheniAliyahProfile: 'unified_70' } : next
}

const KIYOR_BOX = 'open_box_tosafos';
const KIYOR_POT = 'overturned_pot_tosafos';

/** Legacy Kiyor pedestal keys migrated cleanly to the two documented readings in Tosafos, Zevachim 22a. */
export const LEGACY_KIYOR_PEDESTAL: Readonly<Record<string, ShittahOptions['kiyorPedestalShape']>> = {
  flared_trumpet: KIYOR_BOX,
  cylindrical_column: KIYOR_BOX,
  trumpet: KIYOR_BOX,
  fluted_column: KIYOR_BOX,
  inverted_bell_rim: KIYOR_POT,
  inverted_bell: KIYOR_POT,
}

/** Canonicalize legacy Shittah option values (e.g. saved presets/bookmarks/links) before storing or rendering. */
export function canonicalizeShittah<T extends Partial<ShittahOptions>>(options: T): T {
  const mapped = LEGACY_KIYOR_PEDESTAL[options.kiyorPedestalShape as string]
  return mapped ? { ...options, kiyorPedestalShape: mapped } : options
}

/** Every control, in the order of `SHITTAH_CONTROLS`. */
export const SHITTAH_KEYS = Object.keys(DEFAULT_SHITTAH) as readonly (keyof ShittahOptions)[]

/** The controls that differ between two sets of readings, in the order of `SHITTAH_CONTROLS`. */
export const changedShittahKeys = (
  options: Readonly<Partial<ShittahOptions>>, base: Readonly<ShittahOptions> = DEFAULT_SHITTAH,
): (keyof ShittahOptions)[] => SHITTAH_KEYS.filter((key) => options[key] !== undefined && options[key] !== base[key])

type ShittosModule = typeof import('./shittos')
/** What the interface reads from `shittos.ts`. */
export type ShittosCatalogue = Pick<ShittosModule,
  'SHITTAH_CONTROLS' | 'SHITTAH_PRESETS' | 'PRIMARY_SHITTAH_PRESETS' | 'SHITTAH_ZONES'
  | 'subShittahPresetsOf' | 'resolveShittahValue' | 'shittahChoice'>

let catalogue: ShittosCatalogue | null = null
let cataloguePromise: Promise<ShittosCatalogue> | null = null

/** `shittos.ts` calls this once, when it loads. */
export function registerShittos(loaded: ShittosCatalogue): void {
  catalogue = loaded
}

/** The words of the readings, or null until they have loaded. */
export const getLoadedShittos = (): ShittosCatalogue | null => catalogue

/** Load the words of the readings. A failed load is tried again at the next call. */
export function ensureShittos(): Promise<ShittosCatalogue> {
  if (catalogue) return Promise.resolve(catalogue)
  return (cataloguePromise ??= import('./shittos')
    .then((loaded) => (catalogue = loaded))
    .catch((err: unknown) => {
      cataloguePromise = null
      throw err
    }))
}
