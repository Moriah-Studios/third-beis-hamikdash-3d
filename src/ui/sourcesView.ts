/**
 * Markup, words and search for the drawer: Torah sources, shittos, eras and the Avodah.
 * No state and no events; hud.ts owns those. Every function takes the language,
 * and in Hebrew none of them returns a Latin letter.
 */
import { CERTAINTY_META, getLoadedCertainty } from '../data/certaintyLevels';
import type { CertaintyInfo, CertaintyLevel } from '../data/certaintyLevels';
import { POI_LIST } from '../data/dimensions';
import { ERA_LAYOUT, TEMPLE_ERAS, TEMPLE_ERA_MAP } from '../data/eras';
import type { EraCamera, EraText, TempleEraId } from '../data/eras';
import { AWE_MOMENTS, PLAYTHROUGH_MENU, STORY_GROUPS, STORY_MENU } from '../data/grandeur';
import { HAR_HABAYIS_VIEWS } from '../data/harHabayisLife';
import type { HarHabayisStationId } from '../data/harHabayisLife';
import {
  POI_HE,
  UI_STRINGS,
  areHebrewSourcesLoaded,
  areLocaleSourcesLoaded,
  baseLang,
  getLoadedLocale,
  getLocaleAvodah,
  getLocaleCertainty,
  getLocaleContent,
  getLocaleEra,
  getLocaleEvents,
  getLocalePoi,
  getLocaleSourceTitle,
  getLocaleSources,
  getLocalizedSource,
  isRtlLang,
  isSourceSummaryEnglishFallback,
  localizeEraName,
  localizeEraSubtitle,
  localizePlaythrough,
  localizeShittahControl,
  localizeShittahPreset,
  localizeShittahZone,
  localizeSourceCategory,
  localizeStoryTitle,
} from '../data/i18n';
import type { BaseLang, Lang, LocalizedSourceEntry } from '../data/i18n';
import type { FeaturedStoryPromo } from '../data/liveSchedule';
import { SEQUENCE_IDS, getEraKohenGadolSpotAmos } from '../data/sequencesMeta';
import type { SequenceLibrary } from '../data/sequencesMeta';
import type { AvodahStageGuide } from '../data/avodahGuide';
import type { SequenceStage } from '../data/sequences';
import type { ComparisonRow } from '../data/erasProse';
import { SHITTAH_KEYS, getLoadedShittos } from '../data/shittahDefaults';
import type { ShittahOptions, ShittosCatalogue } from '../data/shittahDefaults';
import { SHARE_ICON, shareLabel } from './shareLink';
import { formatHalachicMetric, type AmahStandardId } from '../data/units';
import {
  SOURCE_INDEX,
  SOURCE_INDEX_MAP,
  TORAH_SOURCE_CATEGORIES,
  areFullSourcesLoaded,
  getLoadedSources,
  isArchaeologySource,
} from '../data/sourcesIndex';
import type { SourceCategory, SourceEntry, SourceIndexEntry, TorahCitation } from '../data/sourcesIndex';

export type CategoryFilter = SourceCategory | 'all';
/** The sources of the era in view, those of one named era, or all of them. */
export type EraScope = 'current' | 'all' | TempleEraId;

type SourceLike = SourceIndexEntry | SourceEntry;

// ---------------------------------------------------------------------------
// The text of a source in one language
// ---------------------------------------------------------------------------

/** An entry with its own Hebrew gives both languages itself. i18n.ts has the Hebrew of the others. The addenda come last. */
function localise(e: SourceEntry, lang: Lang): LocalizedSourceEntry {
  const eff = baseLang(lang);
  const locTitle = getLocaleSourceTitle(lang, e.id);
  const hasLocEntry = Boolean(getLocaleSources(lang)?.[e.id]);
  const text: LocalizedSourceEntry = hasLocEntry || !e.hebrew
    ? getLocalizedSource(e.id, lang)
    : eff === 'he'
      ? { title: locTitle ?? e.titleHe, ...e.hebrew }
      : { ...e, title: locTitle ?? e.titleEn };
  const more = getLoadedSources()?.SOURCE_ADDENDA[e.id];
  return more ? { ...text, subDetails: [...(text.subDetails ?? []), ...more.map((d) => d[eff])] } : text;
}
interface CachedSourceTexts {
  map: ReadonlyMap<string, LocalizedSourceEntry>;
  heLoaded: boolean;
  locLoaded: boolean;
  fullLoaded: boolean;
}
const textsByLang = new Map<Lang, CachedSourceTexts>();

function getTexts(lang: Lang): ReadonlyMap<string, LocalizedSourceEntry> {
  const full = getLoadedSources();
  const fullLoaded = full !== null;
  const heLoaded = baseLang(lang) === 'he' ? areHebrewSourcesLoaded() : false;
  const locLoaded = areLocaleSourcesLoaded(lang);
  const cached = textsByLang.get(lang);
  if (
    cached
    && (!heLoaded || cached.heLoaded)
    && (!locLoaded || cached.locLoaded)
    && (!fullLoaded || cached.fullLoaded)
  ) {
    return cached.map;
  }
  const map: ReadonlyMap<string, LocalizedSourceEntry> = full
    ? new Map(full.SOURCE_LIBRARY.map((e) => [e.id, localise(e, lang)]))
    : new Map(SOURCE_INDEX.map((e) => [e.id, getLocalizedSource(e.id, lang)]));
  textsByLang.set(lang, { map, heLoaded, locLoaded, fullLoaded });
  return map;
}

/** The badge of a source, or null until `ensureCertainty()` has loaded the badges. */
function certaintyOf(e: SourceLike): CertaintyInfo | null {
  const inline = 'certainty' in e && e.certainty ? e.certainty : getLoadedSources()?.SOURCE_MAP[e.id]?.certainty;
  if (!inline) return getLoadedCertainty()?.(e.id) ?? null;
  const { level, en, he } = inline;
  const { [level]: { en: { label }, he: { label: labelHe } } } = CERTAINTY_META;
  return { level, en: { label, reason: en }, he: { label: labelHe, reason: he } };
}

// ---------------------------------------------------------------------------
// What an earlier era shares with the others
// ---------------------------------------------------------------------------

const EVERY_ERA: readonly TempleEraId[] = TEMPLE_ERAS.map(({ id }) => id);
const SECOND_HOUSE: readonly TempleEraId[] = ['bayis_sheni_ezra', 'bayis_sheni'];
const HEROD_ONLY: readonly TempleEraId[] = ['bayis_sheni'];
const THIRD_ONLY: readonly TempleEraId[] = ['bayis_shlishi'];
/**
 * The eras whose model changes with each reading, oldest first. Every control is named, so a new one cannot be left out.
 * Keep it in step with `applyToEra` in shittahVisuals.ts and `applyShittah` in templeEras.ts.
 */
const READING_ERAS: { readonly [K in keyof ShittahOptions]: readonly TempleEraId[] } = {
  // The amah, a vessel or a garment.
  amahStandard: EVERY_ERA,
  menorahBranches: EVERY_ERA,
  meilBells: EVERY_ERA,
  // Eleven Menoros and eleven tables fill the Heichal of Bayis Rishon. Their rows leave no room to turn one of them.
  vesselOrientation: EVERY_ERA.filter((era) => era !== 'bayis_rishon'),
  // There was no Aron in the Second House.
  seferTorahPosition: ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_shlishi'],
  // The plan of the Second House.
  heichalDoors: [...SECOND_HOUSE, 'bayis_shlishi'],
  ulamRovadin: SECOND_HOUSE,
  lionFootprint: HEROD_ONLY,
  sheniChambersOrder: HEROD_ONLY,
  taimPlan: HEROD_ONLY,
  evenHashtiyah: ['bayis_rishon', ...SECOND_HOUSE, 'bayis_shlishi'],
  // The plan and the vessels of Bayis Shlishi. The earlier eras keep one form of each of these.
  lechemShape: THIRD_ONLY,
  keveshDirection: THIRD_ONLY,
  incenseAltar: THIRD_ONLY,
  outerCourt: THIRD_ONLY,
  harHaBayisScale: THIRD_ONLY,
  altarYesod: THIRD_ONLY,
  ritzpah: THIRD_ONLY,
  cheruvimFacing: THIRD_ONLY,
  paroches: THIRD_ONLY,
  devirCeiling: THIRD_ONLY,
  westernBuilding: THIRD_ONLY,
  ezrasNashim: THIRD_ONLY,
  thirdTempleCheruvim: THIRD_ONLY,
  gateEilim: THIRD_ONLY,
  lishkosHakodesh: THIRD_ONLY,
  // Sefer HaMafteach Shittah controls (Pass #84): Bayis Shlishi focus views / shittahVisuals.ts.
  kohenHedyotAvnet: THIRD_ONLY,
  meilCut: THIRD_ONLY,
  tzitzLines: THIRD_ONLY,
  outerAltarHeight: THIRD_ONLY,
  bazichimPlacement: THIRD_ONLY,
  heichalVesselDepth: THIRD_ONLY,
  argamanHue: THIRD_ONLY,
  choshenUrimMode: THIRD_ONLY,
  menorahEmergency: EVERY_ERA,
  // Pass #85: Mishkan, Kelim, Bayis Rishon & Bayis Sheni Shittah controls.
  mishkanKerashim: ['mishkan'],
  mishkanRoof: ['mishkan'],
  mishkanCourtyardMasach: ['mishkan'],
  mishkanDegalim: ['mishkan'],
  aronPoles: ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_shlishi'],
  menorahBase: EVERY_ERA,
  shulchanMisgeres: EVERY_ERA,
  rishonUlamHeight: ['bayis_rishon'],
  sheniAzarahGates: SECOND_HOUSE,
  masterLayout: THIRD_ONLY,
  yomKippurMusafOrder: EVERY_ERA,
  mikdashShofar: EVERY_ERA,
  sukkosAravahCircuit: EVERY_ERA,
  duchanSteps: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  mishkanAltarHeight: ['mishkan', 'shiloh'],
  kiyorSpigots: ['bayis_sheni', 'bayis_shlishi'],
  menorahHeight: EVERY_ERA,
  ezrasNashimGallery: ['bayis_sheni'],
  ezrasNashimChambersRoof: ['bayis_sheni', 'bayis_shlishi'],
  beisHaMokedRoof: ['bayis_sheni'],
  shulchanTubes: EVERY_ERA,
  // Wave 1 Top-12 Cross-Stage Shittos.
  harHaBayisAlignment: ['bayis_rishon', ...SECOND_HOUSE, 'bayis_shlishi'],
  techeilesHue: EVERY_ERA,
  mishkanYeriosSide: ['mishkan'],
  rishonTenVessels: ['bayis_rishon'],
  nerMaaraviWicks: EVERY_ERA,
  menorahGoblets: EVERY_ERA,
  meilBellsPlacement: EVERY_ERA,
  soregMaterial: ['bayis_sheni', 'bayis_shlishi'],
  altarMaarachos: EVERY_ERA,
  aronFateCutaway: [...SECOND_HOUSE, 'bayis_shlishi'],
  sheniParochesCount: SECOND_HOUSE,
  // Wave 2 Shittos expansion.
  mishkanRamTachash: ['mishkan'],
  mishkanKlaimWeave: ['mishkan'],
  yamShelShlomoShape: ['bayis_rishon'],
  yachinBoazPlacement: ['bayis_rishon'],
  shulchanDimensions: EVERY_ERA,
  beisHaChalifosMode: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  beisHaMitbachayimGrid: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  roofMaakehHeight: ['bayis_sheni', 'bayis_shlishi'],
  herodianMarbleCourses: HEROD_ONLY,
  nikanorStepsCurve: SECOND_HOUSE,
  tzitzCords: EVERY_ERA,
  nisuchSefalimMaterial: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  // Wave 3 Shittos expansion.
  ephodSilhouette: EVERY_ERA,
  altarHornsHollow: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  chelGeometry: ['bayis_sheni', 'bayis_shlishi'],
  shkufimAtumimGlazing: ['bayis_rishon'],
  mishkanTwoAronos: ['mishkan'],
  mishkanMichbar: ['mishkan'],
  mishkanCornerKetzoos: ['mishkan'],
  kiyorMuchni: ['bayis_sheni', 'bayis_shlishi'],
  shlishiAvEtz: THIRD_ONLY,
  shlishiWallFinish: THIRD_ONLY,
  altarWhitewashCadence: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  nikanorDoorsAlloy: HEROD_ONLY,
  // Wave 4 Shittos expansion.
  chelStepsWrap: HEROD_ONLY,
  shlishiUlamPortalWidth: THIRD_ONLY,
  ulamAmaltraos: HEROD_ONLY,
  rishonDevirDoorposts: ['bayis_rishon'],
  aronZerCrown: ['mishkan', 'shiloh', 'bayis_rishon', 'bayis_shlishi'],
  evenHaMaalosPlacement: EVERY_ERA,
  kiyorPedestalShape: ['mishkan', 'shiloh', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  mishkanMasachPattern: ['mishkan'],
  parochesThickness: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  yechezkel47Stream: THIRD_ONLY,
  machtahGoldHue: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  sheniAzarahTimber: HEROD_ONLY,
  // Wave 5 Shittos expansion.
  sacredLiquidMeasures: EVERY_ERA,
  lishkasHaEtzLayout: HEROD_ONLY,
  beisHaMokedPishpesh: HEROD_ONLY,
  pinchasChavitinPlacement: HEROD_ONLY,
  gazisPartitionSeating: HEROD_ONLY,
  rishonMechonotProportions: ['bayis_rishon'],
  rishonYatziaStairs: ['bayis_rishon'],
  shlishiCourtElevations: THIRD_ONLY,
  kinnorStringsEra: ['bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  magrefahForm: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  choshenPouchCutaway: EVERY_ERA,
  yomKippurGoralosMaterial: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  // Wave 6 Shittos expansion.
  yomKippurHeichalRoute: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  yomKippurGoldenAltarSprinkling: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  yomKippurUlamCrimsonStrip: SECOND_HOUSE,
  birchasKohanimHeight: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  terumasHaDeshenGarments: EVERY_ERA,
  bigdeiLavanGrade: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  hakhelBimahLocation: SECOND_HOUSE,
  beisHaMokedLambsCorner: HEROD_ONLY,
  heichalGreatGatePassage: HEROD_ONLY,
  thirteenVsFourteenProstrations: HEROD_ONLY,
  kodsheiKodashimAltarTop: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  ezrasNashimInterior: ['bayis_sheni', 'bayis_shlishi'],
  // Wave 7 Shittos expansion (Final Sweep).
  chalilPlayersIdentity: SECOND_HOUSE,
  kedushahGradesUlamAltar: ['bayis_sheni', 'bayis_shlishi'],
  pesachShabbosFlaying: SECOND_HOUSE,
  shofarosBirdChests: HEROD_ONLY,
  sukkosChantFormulas: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  metzoraExtraImmersion: HEROD_ONLY,
  bikkurimBasketTiming: SECOND_HOUSE,
  altarFirewoodSpecies: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  ikkarShirahFocus: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  outerAltarFootprintStudy: ['bayis_rishon', 'bayis_shlishi'],
  pesachDoorsClosing: SECOND_HOUSE,
  yomKippurMatzlifArc: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
  tamidMenorahInterleave: ['bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi'],
};
const readingEras = (key: string): readonly TempleEraId[] => READING_ERAS[key as keyof ShittahOptions];

export type ShittahControl = ShittosCatalogue['SHITTAH_CONTROLS'][number];

/**
 * Every Shittah control mapped to the canonical Torah source item(s) it governs.
 * TypeScript enforces that all 43 controls in `ShittahOptions` are listed here,
 * and module init verifies every referenced `sourceId` exists in `SOURCE_INDEX_MAP`.
 */
export const SHITTAH_SOURCE_LINKS: Readonly<Record<keyof ShittahOptions, readonly string[]>> = {
  lechemShape: ['shulchan', 'lechem_hapanim', 'avodah_shulchan'],
  menorahBranches: ['menorah', 'avodah_menorah', 'rishon_ten_menoros_shulchanos', 'ezra_hasmonean_menorah'],
  keveshDirection: ['kevesh', 'mizbeach_haolah', 'avodah_ramp'],
  incenseAltar: ['mizbeach_hazahav', 'avodah_ketores', 'heichal'],
  outerCourt: ['outer_court_ritzpah', 'outer_lishkos', 'outer_wall'],
  meilBells: ['meil', 'kohen_gadol'],
  harHaBayisScale: ['har_habayis', 'outer_wall', 'kaftor_vaferach_har_habayis'],
  altarYesod: ['mizbeach_haolah', 'avodah_mizbeach', 'yechezkel_altar_tiers'],
  ritzpah: ['outer_court_ritzpah', 'outer_lishkos'],
  cheruvimFacing: ['aron_habris', 'kodesh_hakodashim', 'solomon_cheruvim'],
  paroches: ['paroches', 'thirteen_parochos', 'kodesh_hakodashim'],
  devirCeiling: ['kodesh_hakodashim', 'heichal', 'sanctuary_facade'],
  westernBuilding: ['binyan_achorai', 'gizrah'],
  ezrasNashim: ['sheni_ezras_nashim', 'outer_court_ritzpah', 'azarah', 'har_habayis'],
  amahStandard: ['sacred_measures', 'shushan_amah_rods', 'har_habayis'],
  vesselOrientation: ['menorah', 'shulchan', 'heichal', 'rishon_ten_menoros_shulchanos'],
  seferTorahPosition: ['aron_habris', 'kodesh_hakodashim', 'klei_shareis_ketores_aron'],
  thirdTempleCheruvim: ['solomon_cheruvim', 'kodesh_hakodashim', 'aron_habris', 'two_faced_cheruvim'],
  heichalDoors: ['heichal_doors', 'heichal', 'sanctuary_facade', 'ulam'],
  lionFootprint: ['sheni_lion_sanctuary', 'sanctuary_facade', 'herod_vs_ezra_renovation', 'taim_side_chambers'],
  sheniChambersOrder: ['sheni_azarah_six_chambers', 'sheni_beis_hamoked', 'har_sanhedrin_71'],
  ulamRovadin: ['ulam', 'ulam_steps', 'amaltraos_klonsaos', 'sanctuary_facade'],
  gateEilim: ['ramchal_gate_eilim', 'outer_gates', 'inner_gates'],
  lishkosHakodesh: ['lishkos_hakodesh', 'ramchal_lishkos_hakodesh', 'kohanim_chambers'],
  evenHashtiyah: ['even_hashtiyah', 'even_hashtiyah_west', 'kodesh_hakodashim', 'sheni_empty_devir', 'aron_habris'],
  taimPlan: ['taim_side_chambers', 'rambam_nested_taim', 'sheni_lion_sanctuary'],
  kohenHedyotAvnet: ['kohen_hedyot', 'four_sacred_dyes', 'bigdei_kehunah_maintenance'],
  meilCut: ['meil', 'kohen_gadol'],
  tzitzLines: ['tzitz', 'kohen_gadol'],
  outerAltarHeight: ['mizbeach_haolah', 'yechezkel_altar_tiers', 'ezra_altar_expansion', 'avodah_mizbeach'],
  bazichimPlacement: ['shulchan', 'lechem_hapanim', 'avodah_shulchan'],
  heichalVesselDepth: ['heichal', 'menorah', 'shulchan', 'mizbeach_hazahav'],
  argamanHue: ['four_sacred_dyes', 'paroches', 'ephod', 'kohen_gadol', 'mishkan_roof_drapery'],
  choshenUrimMode: ['choshen_mishpat', 'urim_vetumim_protocol', 'sanhedrin_lineage_urim_rite', 'kohen_gadol'],
  menorahEmergency: ['menorah', 'ezra_hasmonean_menorah', 'avodah_menorah'],
  mishkanKerashim: ['mishkan_kerashim_coverings', 'mishkan_kerashim_taper'],
  mishkanRoof: ['mishkan_tent_roof', 'mishkan_roof_drapery', 'mishkan_kerashim_coverings'],
  mishkanCourtyardMasach: ['mishkan_courtyard_pillars'],
  mishkanDegalim: ['mishkan_courtyard_pillars', 'choshen_mishpat'],
  aronPoles: ['aron_habris', 'aron_badim_orientation', 'kodesh_hakodashim'],
  menorahBase: ['menorah', 'avodah_menorah'],
  shulchanMisgeres: ['shulchan', 'lechem_hapanim'],
  rishonUlamHeight: ['rishon_ulam_120', 'rishon_sanctuary_yatzia', 'ulam', 'sanctuary_facade'],
  sheniAzarahGates: ['thirteen_azarah_gates', 'inner_gates', 'sheni_nikanor_doors', 'azarah'],
  masterLayout: ['ramchal_master_plan_334', 'har_habayis', 'outer_wall'],
  yomKippurMusafOrder: ['avodah_mizbeach', 'kohen_gadol'],
  mikdashShofar: ['avodah_chatzotzros', 'inner_gates'],
  sukkosAravahCircuit: ['mizbeach_haolah', 'avodah_mizbeach'],
  duchanSteps: ['duchan', 'azarah'],
  mishkanAltarHeight: ['mishkan_bronze_altar'],
  kiyorSpigots: ['kiyor'],
  menorahHeight: ['menorah', 'avodah_menorah'],
  ezrasNashimGallery: ['sheni_ezras_nashim', 'sheni_nikanor_fifteen_steps'],
  ezrasNashimChambersRoof: ['sheni_ezras_nashim'],
  beisHaMokedRoof: ['sheni_beis_hamoked'],
  shulchanTubes: ['shulchan', 'lechem_hapanim'],
  harHaBayisAlignment: ['har_habayis', 'even_hashtiyah', 'kaftor_vaferach_har_habayis', 'herodian_retaining_enclosure'],
  techeilesHue: ['four_sacred_dyes', 'meil', 'paroches', 'tzitz', 'kohen_gadol', 'mishkan_roof_drapery'],
  mishkanYeriosSide: ['mishkan_kerashim_coverings', 'mishkan_roof_drapery'],
  rishonTenVessels: ['rishon_ten_menoros_shulchanos', 'menorah', 'shulchan', 'heichal'],
  nerMaaraviWicks: ['menorah', 'avodah_menorah', 'heichal'],
  menorahGoblets: ['menorah', 'avodah_menorah'],
  meilBellsPlacement: ['meil', 'kohen_gadol'],
  soregMaterial: ['sheni_soreg_chel', 'soreg_warning_stone', 'outer_court_ritzpah'],
  altarMaarachos: ['avodah_mizbeach', 'mizbeach_haolah', 'yechezkel_altar_tiers'],
  aronFateCutaway: ['aron_habris', 'even_hashtiyah', 'sheni_empty_devir', 'kodesh_hakodashim'],
  sheniParochesCount: ['paroches', 'thirteen_parochos', 'sheni_empty_devir', 'kodesh_hakodashim'],
  mishkanRamTachash: ['mishkan_roof_drapery', 'mishkan_kerashim_coverings'],
  mishkanKlaimWeave: ['mishkan_courtyard_pillars'],
  yamShelShlomoShape: ['rishon_yam_shel_shlomo'],
  yachinBoazPlacement: ['rishon_yachin_boaz'],
  shulchanDimensions: ['shulchan', 'lechem_hapanim'],
  beisHaChalifosMode: ['ulam', 'sheni_lion_sanctuary'],
  beisHaMitbachayimGrid: ['beis_hamitbachayim'],
  roofMaakehHeight: ['roof_kalai_orev'],
  herodianMarbleCourses: ['marble_wave_wall', 'herod_vs_ezra_renovation'],
  nikanorStepsCurve: ['sheni_nikanor_fifteen_steps'],
  tzitzCords: ['tzitz'],
  nisuchSefalimMaterial: ['shitin', 'shitin_vault'],
  ephodSilhouette: ['ephod', 'choshen_mishpat'],
  altarHornsHollow: ['mizbeach_haolah'],
  chelGeometry: ['sheni_soreg_chel'],
  shkufimAtumimGlazing: ['rishon_sanctuary_yatzia'],
  mishkanTwoAronos: ['aron_habris', 'mishkan_kerashim_coverings'],
  mishkanMichbar: ['mishkan_bronze_altar'],
  mishkanCornerKetzoos: ['mishkan_kerashim_coverings', 'mishkan_kerashim_taper'],
  kiyorMuchni: ['kiyor'],
  shlishiAvEtz: ['ulam', 'amaltraos_klonsaos', 'lebanon_cedar'],
  shlishiWallFinish: ['heichal', 'pure_gold_relief', 'lebanon_cedar'],
  altarWhitewashCadence: ['mizbeach_haolah'],
  nikanorDoorsAlloy: ['sheni_nikanor_doors'],
  chelStepsWrap: ['sheni_soreg_chel'],
  shlishiUlamPortalWidth: ['ulam'],
  ulamAmaltraos: ['amaltraos_klonsaos'],
  rishonDevirDoorposts: ['rishon_sanctuary_yatzia', 'heichal_doors'],
  aronZerCrown: ['aron_habris'],
  evenHaMaalosPlacement: ['menorah', 'avodah_menorah'],
  kiyorPedestalShape: ['kiyor'],
  mishkanMasachPattern: ['mishkan_courtyard_pillars'],
  parochesThickness: ['paroches'],
  yechezkel47Stream: ['prophetic_spring'],
  machtahGoldHue: ['mizbeach_hazahav', 'avodah_ketores', 'klei_shareis_ketores_aron'],
  sheniAzarahTimber: ['sheni_ezras_nashim', 'sheni_azarah_six_chambers'],
  sacredLiquidMeasures: ['sacred_measures'],
  lishkasHaEtzLayout: ['sheni_azarah_six_chambers'],
  beisHaMokedPishpesh: ['sheni_beis_hamoked'],
  pinchasChavitinPlacement: ['sheni_nikanor_chambers'],
  gazisPartitionSeating: ['sheni_azarah_six_chambers'],
  rishonMechonotProportions: ['rishon_ten_mechonot'],
  rishonYatziaStairs: ['rishon_sanctuary_yatzia'],
  shlishiCourtElevations: ['ulam_steps'],
  kinnorStringsEra: ['musical_instruments', 'leviim_choir', 'duchan'],
  magrefahForm: ['magrefah'],
  choshenPouchCutaway: ['choshen_mishpat'],
  yomKippurGoralosMaterial: ['kalpi_goralos'],
  yomKippurHeichalRoute: ['paroches', 'avodah_ketores'],
  yomKippurGoldenAltarSprinkling: ['mizbeach_hazahav'],
  yomKippurUlamCrimsonStrip: ['ulam', 'heichal_doors'],
  birchasKohanimHeight: ['tzitz', 'ulam_steps'],
  terumasHaDeshenGarments: ['kohen_hedyot', 'mizbeach_haolah'],
  bigdeiLavanGrade: ['kohen_gadol', 'bigdei_kehunah_maintenance'],
  hakhelBimahLocation: ['sheni_ezras_nashim'],
  beisHaMokedLambsCorner: ['sheni_beis_hamoked'],
  heichalGreatGatePassage: ['heichal_doors', 'sheni_lion_sanctuary'],
  thirteenVsFourteenProstrations: ['sheni_ezras_nashim', 'aron_habris'],
  kodsheiKodashimAltarTop: ['mizbeach_haolah', 'beis_hamitbachayim'],
  ezrasNashimInterior: ['sheni_ezras_nashim'],
  chalilPlayersIdentity: ['musical_instruments', 'leviim_choir'],
  kedushahGradesUlamAltar: ['ulam', 'mizbeach_haolah', 'kedushah_rishonah_eternal'],
  pesachShabbosFlaying: ['pesach_sheni_rite', 'beis_hamitbachayim'],
  shofarosBirdChests: ['shekalim_terumas_halishkah', 'thirteen_azarah_gates'],
  sukkosChantFormulas: ['mizbeach_haolah', 'sheni_nikanor_doors'],
  metzoraExtraImmersion: ['taharas_hametzora_rite', 'sheni_ezras_nashim'],
  bikkurimBasketTiming: ['azarah', 'mizbeach_haolah'],
  altarFirewoodSpecies: ['mizbeach_haolah', 'lebanon_cedar'],
  ikkarShirahFocus: ['leviim_choir', 'duchan', 'musical_instruments'],
  outerAltarFootprintStudy: ['mizbeach_haolah', 'rishon_bronze_altar'],
  pesachDoorsClosing: ['thirteen_azarah_gates', 'sheni_nikanor_doors'],
  yomKippurMatzlifArc: ['aron_habris', 'even_hashtiyah', 'paroches'],
  tamidMenorahInterleave: ['avodah_menorah', 'avodah_ketores'],
};

const SHITTAH_KEYS_BY_SOURCE = new Map<string, (keyof ShittahOptions)[]>();
for (const key of SHITTAH_KEYS) {
  for (const sourceId of SHITTAH_SOURCE_LINKS[key]) {
    if (!Object.hasOwn(SOURCE_INDEX_MAP, sourceId)) throw new Error(`No source "${sourceId}" for shittah "${key}"`);
    let list = SHITTAH_KEYS_BY_SOURCE.get(sourceId);
    if (!list) SHITTAH_KEYS_BY_SOURCE.set(sourceId, (list = []));
    if (!list.includes(key)) list.push(key);
  }
}

/** How many Shittah controls apply to a Torah source item. This needs none of their words. */
const shittahCountForSource = (sourceId: string): number => SHITTAH_KEYS_BY_SOURCE.get(sourceId)?.length ?? 0;

/** All Shittah opinion controls applicable to a Torah source item, in canonical control order. Empty until `ensureShittos()` has loaded them. */
export function shittahControlsForSource(sourceId: string): readonly ShittahControl[] {
  const keys = SHITTAH_KEYS_BY_SOURCE.get(sourceId);
  return keys ? getLoadedShittos()?.SHITTAH_CONTROLS.filter(({ key }) => keys.includes(key)) ?? [] : [];
}

/** Whether the model of that era changes with this reading. */
export const readingShownIn = (key: string, era: TempleEraId): boolean => readingEras(key).includes(era);
/** Where to go to see a reading: the era in view if it shows it, otherwise the latest era that does. */
export const readingHome = (key: string, era: TempleEraId): TempleEraId => (readingShownIn(key, era) ? era : readingEras(key).at(-1)!);

type EarlierEra = Exclude<TempleEraId, 'bayis_shlishi'>;

const lamps = (pos: EraCamera['pos'], target: EraCamera['target']): EraCamera => ({ pos, target, fov: 50 });
/** From the side that is free of the Kohen who tends the lamps: the east at Shiloh and before Herod, and the west in the others. */
const LAMP_VIEWS: Readonly<Record<EarlierEra, EraCamera>> = {
  mishkan: lamps([-115.4, 2.7, -0.1], [ERA_LAYOUT.mishkan.vesselsX, 1.9, ERA_LAYOUT.mishkan.menorahZ]),
  shiloh: lamps([-108.6, 2.7, -0.1], [ERA_LAYOUT.shiloh.vesselsX, 1.9, ERA_LAYOUT.shiloh.menorahZ]),
  bayis_rishon: lamps([-98.8, 3.2, 3], [-95, 2, 7.6]),
  bayis_sheni_ezra: lamps([-96, 25.2, 2.5], [-100, 24.1, ERA_LAYOUT.bayis_sheni_ezra.menorahZ]),
  bayis_sheni: lamps([-104, 25.2, 2.5], [-100, 24.1, ERA_LAYOUT.bayis_sheni.menorahZ]),
};
/** From his left, with the hem, the Choshen and the Tzitz in view. He faces west. */
const kohenGadolView = (era: EarlierEra): EraCamera => {
  const { pos: [x, y, z] } = getEraKohenGadolSpotAmos('default_heichal', era);
  return { pos: [x - 1.9, y + 3, z + 4], target: [x, y + 1.9, z], fov: 50 };
};
const hemView = (era: EarlierEra): EraCamera => {
  const { pos: [x, y, z] } = getEraKohenGadolSpotAmos('default_heichal', era);
  return { pos: [x - 1, y + 1.1, z + 2.4], target: [x, y + 0.95, z], fov: 37 };
};
const ephodBackView = (era: EarlierEra): EraCamera => {
  const { pos: [x, y, z] } = getEraKohenGadolSpotAmos('default_heichal', era);
  return { pos: [x + 2.6, y + 2.9, z - 1.6], target: [x, y + 2.2, z], fov: 47 };
};

/** The Menorah and the Shulchan together, from the middle of the room. */
const VESSEL_PAIR_VIEWS: Readonly<Partial<Record<EarlierEra, EraCamera>>> = {
  mishkan: { pos: [-100.4, 6.4, 0], target: [-108.4, 1.2, 0], fov: 60 },
  shiloh: { pos: [-100.4, 6.4, 0], target: [-108.4, 1.2, 0], fov: 60 },
  bayis_sheni_ezra: { pos: [-111.4, 28.6, 0], target: [-99, 22.8, 0], fov: 66 },
  bayis_sheni: { pos: [-111.4, 28.6, 0], target: [-99, 22.8, 0], fov: 66 },
};
/** Beside the long face of the Aron that looks to the Paroches, with the floor under the Aron at this height. */
const aronFaceView = (floor: number): EraCamera => ({ pos: [-119.9, floor + 2.6, 1.7], target: [-123.1, floor + 0.85, 0], fov: 46 });

/** Where to look at a reading in an earlier era. Null where that era does not show it. */
export function sharedReadingView(key: string, era: TempleEraId): EraCamera | null {
  if (era === 'bayis_shlishi' || !readingShownIn(key, era)) return null;
  switch (key) {
    case 'heichalDoors': return { pos: [-61, 27, -2.4], target: [-70.5, 26, 5], fov: 62 };
    case 'lionFootprint': return { pos: [-6, 168, 144], target: [-96, 65, 0], fov: 55 };
    case 'sheniChambersOrder': return { pos: [48, 112, 0], target: [-9, 20, 0], fov: 65 };
    case 'taimPlan': return { pos: [-78, 92, -62], target: [-106, 36, -24], fov: 56 };
    case 'evenHashtiyah':
      return era === 'bayis_rishon'
        ? { pos: [-117.8, 4.2, 2.8], target: [-126.5, 1.8, 0], fov: 58 }
        : { pos: [-117.8, 25.4, 2.8], target: [-126.5, 22.2, 0], fov: 56 };
    case 'ulamRovadin': return { pos: [-24, 46, 34], target: [-51, 28, 0], fov: 66 };
    case 'menorahBranches': return LAMP_VIEWS[era];
    case 'nerMaaraviWicks': return LAMP_VIEWS[era];
    case 'menorahGoblets': return LAMP_VIEWS[era];
    case 'meilBells': return hemView(era);
    case 'meilBellsPlacement': return hemView(era);
    case 'techeilesHue': return kohenGadolView(era);
    case 'amahStandard': return TEMPLE_ERA_MAP[era].overviewCameraAmos;
    case 'harHaBayisAlignment': return TEMPLE_ERA_MAP[era].overviewCameraAmos;
    case 'mishkanYeriosSide': return { pos: [-96, 8, 12], target: [-114, 5, 0], fov: 50 };
    case 'rishonTenVessels': return { pos: [-76, 7, 0], target: [-98, 2, 0], fov: 56 };
    case 'soregMaterial': return { pos: [193, 10, 22], target: [172, 2, 10], fov: 55 };
    case 'altarMaarachos':
      if (era === 'mishkan' || era === 'shiloh') return { pos: [-44, 9, 14], target: [-59, 4, 0], fov: 54 };
      if (era === 'bayis_rishon') return { pos: [12, 21, 22], target: [-13, 7, 0], fov: 55 };
      return { pos: [13, 40, 32], target: [-13, 25, 0], fov: 58 };
    case 'aronFateCutaway': return { pos: [-111.5, -6.4, 11.4], target: [-124, -10.3, 0], fov: 50 };
    case 'sheniParochesCount': return { pos: [-96, 28, 3], target: [-113, 30, 0], fov: 62 };
    case 'mishkanRamTachash': return { pos: [-150, 18, 14], target: [-131.6, 6.5, 1], fov: 55 };
    case 'mishkanKlaimWeave': return { pos: [-19, 13, 13], target: [-49, 3, 0], fov: 55 };
    case 'yamShelShlomoShape': return { pos: [-23, 9, 56], target: [-38, 5, 46], fov: 55 };
    case 'yachinBoazPlacement': return { pos: [-20, 16, 38], target: [-55, 14, 0], fov: 55 };
    case 'shulchanDimensions':
      if (era === 'mishkan') return { pos: [-105, 3.2, 0.2], target: [-108, 2.3, -3], fov: 48 };
      if (era === 'shiloh') return { pos: [-104.6, 3.4, 0.6], target: [-108, 1.5, -3], fov: 48 };
      if (era === 'bayis_rishon') return { pos: [-98.8, 3.8, -3], target: [-95, 2.8, -7.6], fov: 48 };
      return { pos: [-95.6, 26, -2.7], target: [-100, 23.9, ERA_LAYOUT.bayis_sheni.shulchanZ], fov: 48 };
    case 'beisHaChalifosMode': {
      const z = era === 'bayis_sheni_ezra' ? 22 : 44.4;
      return { pos: [-61.5, 24.65, z - 4.5], target: [-61.5, 23.95, z], fov: 54 };
    }
    case 'beisHaMitbachayimGrid': return { pos: [8, 31, -20], target: [-13, 18, -38], fov: 56 };
    case 'roofMaakehHeight': return { pos: [-37, 129, 32], target: [-51, 120, 27], fov: 38 };
    case 'herodianMarbleCourses': return { pos: [-18, 62, 42], target: [-51, 58, 28], fov: 46 };
    case 'nikanorStepsCurve': return { pos: [60, 17, 9], target: [29, 15, 0], fov: 55 };
    case 'tzitzCords': return kohenGadolView(era);
    case 'nisuchSefalimMaterial': return { pos: [-35, 29.2, 22], target: [-26.5, 25.4, 13.5], fov: 44 };
    case 'ephodSilhouette': return ephodBackView(era);
    case 'altarHornsHollow': return { pos: [8, 30.2, 21], target: [0.5, 25.4, 13.5], fov: 42 };
    case 'chelGeometry': return { pos: [196, 16, 26], target: [170, 5, 10], fov: 56 };
    case 'shkufimAtumimGlazing': return { pos: [-64, 30, -40], target: [-94, 23, -16], fov: 48 };
    case 'mishkanTwoAronos': return { pos: [-119.4, 4.2, 1.4], target: [-124, 1.9, -0.1], fov: 60 };
    case 'mishkanMichbar': return { pos: [-51, 5.5, 7.5], target: [-59, 1.6, 0], fov: 50 };
    case 'mishkanCornerKetzoos': return { pos: [-136, 8.5, 13], target: [-129, 5, 5], fov: 46 };
    case 'kiyorMuchni': return { pos: [-28, 21.6, 13], target: [-35, 18, 16.5], fov: 46 };
    case 'altarWhitewashCadence': return { pos: [18, 27, 24], target: [-5, 20, 8], fov: 50 };
    case 'nikanorDoorsAlloy': return { pos: [55, 19, 9], target: [28, 19, 0], fov: 56 };
    case 'chelStepsWrap': return { pos: [202, 26, 60], target: [162, 3, 18], fov: 56 };
    case 'ulamAmaltraos': return { pos: [-12, 62, 18], target: [-51, 66, 0], fov: 50 };
    case 'rishonDevirDoorposts': return { pos: [-104, 6.5, 2.5], target: [-114, 5.5, 0], fov: 54 };
    case 'aronZerCrown': return aronFaceView(era === 'bayis_rishon' ? 0.2 : 0.04);
    case 'evenHaMaalosPlacement': return LAMP_VIEWS[era];
    case 'kiyorPedestalShape':
      if (era === 'mishkan' || era === 'shiloh') return { pos: [-74.5, 4.5, 7.5], target: [-80, 1.4, 3.8], fov: 46 };
      return { pos: [-28, 21.2, 13], target: [-35, 17.5, 16.5], fov: 46 };
    case 'mishkanMasachPattern': return { pos: [-12, 6.5, 8], target: [-34, 2.5, 0], fov: 52 };
    case 'parochesThickness': return { pos: [-98, 28, 3.2], target: [-113.5, 29.5, 0], fov: 60 };
    case 'machtahGoldHue': return { pos: [-90.6, 25.8, 3.6], target: [-95, 23.6, 0], fov: 46 };
    case 'sheniAzarahTimber': return { pos: [74, 36, 44], target: [34, 18, 18], fov: 56 };
    case 'sacredLiquidMeasures':
      if (era === 'mishkan' || era === 'shiloh') return { pos: [-51, 5.5, 8], target: [-59, 2.2, 1], fov: 48 };
      if (era === 'bayis_rishon') return { pos: [8, 12, 22], target: [-10, 6, 8], fov: 50 };
      return { pos: [-28, 19.8, 31], target: [-31, 17.6, 28], fov: 44 };
    case 'lishkasHaEtzLayout': return { pos: [-24, 34, 34], target: [-26, 20, 61], fov: 56 };
    case 'beisHaMokedPishpesh': return { pos: [-74, 21.5, -42], target: [-78.5, 19.5, -57], fov: 48 };
    case 'pinchasChavitinPlacement': return { pos: [6, 24, 0], target: [21, 17, -13], fov: 58 };
    case 'gazisPartitionSeating': return { pos: [13, 28, 48], target: [13, 18.5, 67.5], fov: 54 };
    case 'rishonMechonotProportions': return { pos: [-28, 9, 34], target: [-48, 3, 28], fov: 55 };
    case 'rishonYatziaStairs': return { pos: [-46, 28, 44], target: [-88, 12, 14], fov: 54 };
    case 'kinnorStringsEra':
      if (era === 'bayis_rishon') return { pos: [24, 10, 18], target: [34, 6, 12], fov: 50 };
      return { pos: [4.2, 20.4, 8], target: [10.5, 17.8, 14.5], fov: 50 };
    case 'magrefahForm': return { pos: [-38, 19.5, -5], target: [-42, 16.8, -8], fov: 38 };
    case 'choshenPouchCutaway': return kohenGadolView(era);
    case 'yomKippurGoralosMaterial': return { pos: [2, 19.5, -10], target: [8, 17.2, -15], fov: 44 };
    case 'yomKippurHeichalRoute': return { pos: [-78, 30, 0], target: [-102, 23.5, 0], fov: 66 };
    case 'yomKippurGoldenAltarSprinkling': return { pos: [-90.5, 25.8, 3.8], target: [-95, 23.8, 0], fov: 46 };
    case 'yomKippurUlamCrimsonStrip': return { pos: [-26, 36, 12], target: [-51, 34, 0], fov: 56 };
    case 'birchasKohanimHeight': return { pos: [-37, 27, 0], target: [-49, 23, 0], fov: 50 };
    case 'terumasHaDeshenGarments':
      if (era === 'mishkan' || era === 'shiloh') return { pos: [-49, 7.5, 10], target: [-59, 3.2, 0], fov: 50 };
      if (era === 'bayis_rishon') return { pos: [10, 18, 18], target: [-13, 8, 0], fov: 52 };
      return { pos: [8, 34, 24], target: [-13, 25, 0], fov: 52 };
    case 'bigdeiLavanGrade': return kohenGadolView(era);
    case 'hakhelBimahLocation': return { pos: [148, 56, 72], target: [76, 12, 0], fov: 58 };
    case 'beisHaMokedLambsCorner': return { pos: [-54, 48, -96], target: [-84, 20, -68], fov: 54 };
    case 'heichalGreatGatePassage': return { pos: [-57, 29, 2], target: [-69, 25, -6], fov: 58 };
    case 'thirteenVsFourteenProstrations': return { pos: [118, 28, -22], target: [143, 6.5, -47], fov: 54 };
    case 'kodsheiKodashimAltarTop': return { pos: [21, 40, -24], target: [-13, 24, -8], fov: 56 };
    case 'ezrasNashimInterior': return { pos: [108, 30, -18], target: [142, 10, -47], fov: 54 };
    case 'chalilPlayersIdentity': return { pos: [4.2, 20.4, 8], target: [10.5, 17.8, 14.5], fov: 50 };
    case 'kedushahGradesUlamAltar': return { pos: [-22, 28, 22], target: [-36, 19, 0], fov: 56 };
    case 'pesachShabbosFlaying': return { pos: [8, 31, -20], target: [-13, 18, -38], fov: 56 };
    case 'shofarosBirdChests': return { pos: [121, 14, -37], target: [108, 7, -54], fov: 56 };
    case 'sukkosChantFormulas': return { pos: [24, 38, 29], target: [-13, 22, 0], fov: 56 };
    case 'metzoraExtraImmersion': return { pos: [74, 24, -22], target: [46, 9, -42], fov: 56 };
    case 'bikkurimBasketTiming': return { pos: [-35, 29.2, 22], target: [-26.5, 22, 13.5], fov: 50 };
    case 'altarFirewoodSpecies': return { pos: [4, 37, 16], target: [-12, 26, 2], fov: 56 };
    case 'ikkarShirahFocus': return { pos: [4.2, 20.4, 8], target: [10.5, 17.8, 14.5], fov: 50 };
    case 'outerAltarFootprintStudy': return { pos: [26, 30, 36], target: [-13, 6, 0], fov: 56 };
    case 'pesachDoorsClosing': return { pos: [55, 19, 9], target: [28, 19, 0], fov: 56 };
    case 'yomKippurMatzlifArc': return { pos: [-116, 25.8, 3.2], target: [-123.5, 23.4, 0], fov: 54 };
    case 'tamidMenorahInterleave': return { pos: [-90.5, 26.5, 4.5], target: [-97, 23.8, 3.2], fov: 56 };
    case 'vesselOrientation': return VESSEL_PAIR_VIEWS[era] ?? null;
    case 'seferTorahPosition': return aronFaceView(era === 'bayis_rishon' ? 0.2 : 0.04);
    default: return null;
  }
}

/** One camera for each group of sources. */
const viewsOf = (rows: readonly (readonly [ids: readonly string[], pos: EraCamera['pos'], target: EraCamera['target']])[]): Readonly<Record<string, EraCamera>> =>
  Object.fromEntries(rows.flatMap(([ids, pos, target]) => ids.map((id) => [id, { pos, target, fov: 50 }])));

const KOHEN_GADOL_SOURCES: readonly string[] = ['kohen_gadol', 'choshen_mishpat', 'ephod', 'tzitz', 'meil', 'avodah_ketores'];
const LAMP_SOURCES: readonly string[] = ['menorah', 'avodah_menorah'];
/** General sources by the highlight of the era that shows their subject. The Menorah and the Kohen Gadol have views of their own. */
const SHARED_SOURCES: Readonly<Record<EarlierEra, Readonly<Record<string, readonly string[]>>>> = {
  mishkan: {
    'mishkan-kodesh': ['shulchan', 'mizbeach_hazahav', 'paroches', 'avodah_shulchan', 'four_sacred_dyes'],
    'mishkan-aron': ['aron_habris'],
    'mishkan-altar-kiyor': ['mizbeach_haolah', 'kiyor', 'avodah_mizbeach', 'avodah_ramp', 'avodah_kiyor', 'kohen_hedyot'],
  },
  shiloh: {
    'shiloh-aron': ['aron_habris'],
  },
  bayis_rishon: {
    'rishon-yachin-boaz': ['yachin_boaz'],
    'rishon-altar': ['mizbeach_haolah', 'avodah_mizbeach', 'avodah_ramp', 'kohen_hedyot'],
    'rishon-heichal': ['shulchan', 'mizbeach_hazahav', 'avodah_shulchan'],
    'rishon-cheruvim': ['aron_habris', 'solomon_cheruvim', 'even_hashtiyah'],
  },
  bayis_sheni_ezra: {
    'ezra-sixty': ['herod_vs_ezra_renovation'],
    'ezra-altar': ['mizbeach_haolah', 'kevesh', 'avodah_mizbeach', 'avodah_ramp', 'kohen_hedyot'],
    'ezra-stone': ['even_hashtiyah', 'sheni_empty_devir'],
  },
  bayis_sheni: {
    'sheni-nikanor': ['leviim_choir', 'musical_instruments', 'corinthian_bronze'],
    'sheni-azarah': ['mizbeach_haolah', 'kevesh', 'beis_hamitbachayim', 'avodah_mizbeach', 'avodah_ramp', 'kohen_hedyot'],
    'sheni-kiyor': ['kiyor', 'avodah_kiyor'],
    'sheni-facade': ['golden_vine'],
    'sheni-heichal': ['shulchan', 'mizbeach_hazahav', 'avodah_shulchan', 'paroches'],
    'sheni-kodesh-hakodashim': ['even_hashtiyah'],
  },
};
/** Vessels and places that no highlight of their era shows closely enough. */
const VESSEL_VIEWS: Readonly<Partial<Record<EarlierEra, Readonly<Record<string, EraCamera>>>>> = {
  mishkan: viewsOf([
    [['lechem_hapanim'], [-105, 3.2, 0.2], [-108, 2.3, -3]],
  ]),
  bayis_rishon: viewsOf([
    [['lechem_hapanim'], [-98.8, 3.8, -3], [-95, 2.8, -7.6]],
  ]),
  shiloh: viewsOf([
    [['mishkan_bronze_altar', 'mizbeach_haolah', 'avodah_mizbeach', 'avodah_ramp', 'kohen_hedyot'], [-50.5, 9, 11], [-59, 2.4, 1]],
    [['kiyor', 'avodah_kiyor'], [-75.4, 5.4, 5.2], [-80, 1.5, 0]],
    [['lechem_hapanim'], [-104.8, 3.8, 0.5], [-108, 2.7, -3]],
    [['shulchan', 'avodah_shulchan'], [-104.6, 3.4, 0.6], [-108, 1.5, -3]],
    [['mizbeach_hazahav'], [-111.6, 3.6, 2.2], [-115.2, 1.6, 0]],
    [['avodah_birchas_kohanim'], [-84, 4.6, -1], [-97, 2.6, -2]],
    [['avodah_guards'], [-25, 4.6, 0], [-34, 2, 1]],
    [['paroches', 'four_sacred_dyes'], [-107.6, 5.2, 0.5], [-119, 4.8, 0]],
  ]),
  bayis_sheni_ezra: viewsOf([
    [['kiyor', 'avodah_kiyor'], [-28, 21.6, 13], [-35, 18, 16.5]],
    [['shulchan', 'avodah_shulchan'], [-95.6, 26, -2.7], [-100, 23.9, ERA_LAYOUT.bayis_sheni_ezra.shulchanZ]],
    [['mizbeach_hazahav'], [-90.6, 25.8, 3.6], [-95, 23.6, 0]],
    [['paroches'], [-91, 29, 3], [-113, 33, 0]],
    [['beis_hamitbachayim'], [8, 31, -20], [-13, 18, -38]],
    [['leviim_choir', 'musical_instruments'], [4.2, 20.4, 8], [10.5, 17.8, 14.5]],
    [['avodah_birchas_kohanim'], [-37, 27, 0], [-49, 23, 0]],
    [['avodah_guards'], [148, 11, 1], [160, 8.5, 5]],
    [['lechem_hapanim'], [-97, 24.8, -4.1], [-100, 23.9, ERA_LAYOUT.bayis_sheni_ezra.shulchanZ]],
  ]),
  bayis_sheni: viewsOf([
    [['lechem_hapanim'], [-97, 24.8, -4.1], [-100, 23.9, ERA_LAYOUT.bayis_sheni.shulchanZ]],
  ]),
};
/** The altar of the Second House is that of the Third, 13 amos west and 12 amos higher, so a camera moves with it. */
const ALTAR_PARTS: readonly string[] = ['keveshim_ktanim', 'shitin', 'ravuvah'];
const ALTAR_SHIFT = ERA_LAYOUT.bayis_sheni.altar.map((at, axis) => at - ERA_LAYOUT.bayis_shlishi.altar[axis]!) as [number, number, number];
const beside = ([x, y, z]: EraCamera['pos']): EraCamera['pos'] => [x + ALTAR_SHIFT[0], y + ALTAR_SHIFT[1], z + ALTAR_SHIFT[2]];

/** The source card behind each highlight of an era. */
const HIGHLIGHT_SOURCE: Readonly<Record<string, string>> = {
  'mishkan-courtyard': 'mishkan_courtyard_pillars', 'mishkan-boards': 'mishkan_kerashim_coverings',
  'mishkan-coverings': 'mishkan_roof_drapery', 'mishkan-kodesh': 'menorah', 'mishkan-aron': 'aron_habris',
  'mishkan-altar-kiyor': 'mishkan_bronze_altar',
  'shiloh-walls': 'shiloh_stone_walls_curtains', 'shiloh-doorpost': 'shiloh_doorpost_eli', 'shiloh-court': 'shiloh_kodashim_kalim',
  'shiloh-aron': 'aron_habris',
  'rishon-yachin-boaz': 'rishon_yachin_boaz', 'rishon-yam': 'rishon_yam_shel_shlomo', 'rishon-altar': 'rishon_bronze_altar',
  'rishon-mechonos': 'rishon_ten_mechonot', 'rishon-heichal': 'rishon_ten_menoros_shulchanos',
  'rishon-cheruvim': 'solomon_cheruvim', 'rishon-yatzia': 'rishon_sanctuary_yatzia',
  'ezra-sixty': 'ezra_sixty_sanctuary', 'ezra-timber': 'ezra_stone_timber_courses', 'ezra-altar': 'ezra_altar_expansion',
  'ezra-menorah': 'ezra_hasmonean_menorah', 'ezra-stone': 'sheni_empty_devir',
  'sheni-chuldah': 'sheni_chuldah_gates', 'sheni-soreg': 'sheni_soreg_chel', 'sheni-nashim': 'sheni_ezras_nashim', 'sheni-nikanor': 'sheni_nikanor_fifteen_steps',
  'sheni-azarah': 'sheni_azarah_six_chambers', 'sheni-kiyor': 'kiyor', 'sheni-facade': 'golden_vine',
  'sheni-lion': 'sheni_lion_sanctuary', 'sheni-heichal': 'paroches', 'sheni-kodesh-hakodashim': 'sheni_empty_devir',
};
for (const [era, views] of Object.entries(SHARED_SOURCES)) {
  for (const [highlight, ids] of Object.entries(views)) {
    if (!TEMPLE_ERA_MAP[era as TempleEraId].highlights.some((h) => h.id === highlight)) throw new Error(`No highlight "${highlight}"`);
    for (const id of ids) if (!Object.hasOwn(SOURCE_INDEX_MAP, id)) throw new Error(`No source "${id}"`);
  }
}
for (const id of [...Object.values(HIGHLIGHT_SOURCE), ...Object.values(VESSEL_VIEWS).flatMap((views) => Object.keys(views))]) if (!Object.hasOwn(SOURCE_INDEX_MAP, id)) throw new Error(`No source "${id}"`);

/** The camera for a source in the era in view. Null when its subject stands in another era. */
export function sourceView(id: string, era: TempleEraId): EraCamera | null {
  const entry = SOURCE_INDEX_MAP[id]!;
  if (id === 'chizkiyahu_tunnel' && era !== 'mishkan' && era !== 'shiloh') return entry.focusAmos ?? null;
  if ((entry.era ?? 'bayis_shlishi') === era) return entry.focusAmos ?? null;
  if (era === 'bayis_shlishi') return null;
  // A source of one era can also speak of another: the altar of the Mishkan stood at Shiloh too.
  const highlight = Object.entries(SHARED_SOURCES[era]).find(([, ids]) => ids.includes(id))?.[0];
  if (highlight) return TEMPLE_ERA_MAP[era].highlights.find((h) => h.id === highlight)!.cameraAmos;
  if (LAMP_SOURCES.includes(id)) return LAMP_VIEWS[era];
  if (KOHEN_GADOL_SOURCES.includes(id)) return kohenGadolView(era);
  if ((era === 'bayis_sheni' || era === 'bayis_sheni_ezra') && ALTAR_PARTS.includes(id)) {
    const { pos, target, fov } = entry.focusAmos!;
    return { pos: beside(pos), target: beside(target), fov: fov ?? 50 };
  }
  return VESSEL_VIEWS[era]?.[id] ?? HAR_HABAYIS_VIEWS[era]?.[id as HarHabayisStationId] ?? null;
}

/** True when the source speaks of something that stands in that era. */
export const belongsTo = (entry: SourceLike, era: TempleEraId): boolean =>
  (entry.era ?? 'bayis_shlishi') === era || sourceView(entry.id, era) !== null;
const inScope = (scope: EraScope, era: TempleEraId) => (entry: SourceLike): boolean =>
  scope === 'all' || belongsTo(entry, scope === 'current' ? era : scope);

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

/** Words for the controls that src/data/i18n.ts does not have: [English, Hebrew]. */
const MORE_WORDS: Readonly<Record<string, readonly [string, string]>> = {
  compareShittos: ['Compare Two Shittos', 'השוואת שתי שיטות'],
  itemShittosTitle: ['Shittos on This Detail', 'שיטות בפרט זה'],
  itemShittosMore: ['Show {0} more shittos on this detail', 'הצגת עוד {0} שיטות בפרט זה'],
  itemShittosCompare: ['Compare', 'השוואה'],
  tourYouAreHere: ['You are here', 'מיקומך כעת'],
  tourNearbyStop: ['Nearest stop', 'תחנה קרובה'],
  tourFacing: ['Facing {0}', 'פונה {0}'],
  tourModeWalking: ['Walking', 'הליכה'],
  tourModeAerial: ['Overview', 'מבט־על'],
  tourModeFilm: ['Cinematic', 'סיור קולנועי'],
  langEn: ['EN', 'אנגלית'],
  tabPlay: ['Play', 'מסלולים'], tabPlayHint: ['Interactive playthroughs and live 3D Tanach & Gemara stories', 'מסלולי חוויה אינטראקטיביים וצפייה בסיפורי תנ״ך וגמרא בתלת־ממד'],
  playPanelIntro: [
    'Walk in 1st-Person or Overhead view (or switch to guided Story mode) — choose any applicable era, wear period/halachic dress, talk with Kohanim, Leviim & pilgrims for directions, play hands-on mini-games, or watch live 3D stories from Tanach & Gemara.',
    'צעד בגוף ראשון או במבט על (או עבור למצב סיפור מונחה) — בחר כל תקופה מתאימה, לבש בגדים הלכתיים או תואמי־תקופה, שוחח עם כהנים, לוויים ועולי רגל להכוונה, התנסה במשימות אינטראקטיביות או צפה בסיפורי תנ״ך וגמרא בתלת־ממד.',
  ],
  storiesSectionTitle: ['Watch Stories from Tanach & Gemara', 'צפייה בסיפורי תנ״ך וגמרא'],
  storiesSectionIntro: [
    'Sit back and watch classic Sanctuary stories unfold live across the 3D eras with animated camera glides and primary citations.',
    'צפה בסיפורי תנ״ך וגמרא מתעוררים לחיים בתלת־ממד על פני התקופות השונות בליווי מקורות.',
  ],
  tabTour: ['Tour', 'סיור'], tabSources: ['Sources', 'מקורות'], tabShittos: ['Shittos', 'שיטות'],
  tabAvodah: ['Avodah', 'עבודה'],
  guide: ['Guide', 'מדריך'], guideLabel: ['Guide to the Beis HaMikdash', 'מדריך בית המקדש'],
  shittosTabHint: ['Compare opinions live in the model', 'השוואת השיטות בדגם'],
  avodahTabHint: ['Yom Kippur and the daily Tamid, stage by stage', 'יום הכיפורים וקרבן התמיד, שלב אחר שלב'],
  walk: ['Walk', 'הליכה'], walkHint: ['Walk at eye level, 1.65 m (F)', 'הליכה בגובה העיניים, 1.65 מ׳ (כ)'],
  exitWalk: ['Exit Walk', 'יציאה מהליכה'],
  chazonIshBadge: ['57.6 cm', 'חזון איש · 57.6 ס״מ'],
  ravMosheBadge: ['Rav Moshe · 54 cm', 'הגר״מ · 54 ס״מ'],
  sourcesRavMosheNote: [
    'Inline prose dimensions reflect the 48 cm amah; live 3D, Measure Tool, Sanctuary Cutaway & Keilim Studio use 54 cm (Rav Moshe Feinstein). Archaeological measurements are unchanged.',
    'מידות במלל המקורות הן לפי אמה של 48 ס״מ; הדגם התלת־ממדי, סרגל המדידה, חתך ההיכל וסטודיו הכלים מציגים 54 ס״מ (הגר״מ פיינשטיין). מידות ארכיאולוגיות אינן משתנות.',
  ],
  walkHelp: ['Walking at eye level · W A S D or arrows to walk · drag to look · Shift faster · F to fly',
    'הליכה בגובה העיניים · חצים או המקשים ׳ ש ד ג להליכה · גררו כדי להביט סביב · מקש ההיסט להאצה · כ לריחוף'],
  movePad: ['Move', 'תנועה'],
  more: ['More controls', 'פקדים נוספים'],
  menu: ['Menu', 'תפריט'],
  hideUi: ['Hide the interface', 'הסתרת הממשק'], showUi: ['Show the interface', 'הצגת הממשק'],
  expandPanel: ['Enlarge the panel', 'הגדלת החלונית'], shrinkPanel: ['Shrink the panel', 'הקטנת החלונית'],
  quality: ['Graphics quality', 'איכות התצוגה'],
  ultra_low: ['Ultra Low (Fast · No People)', 'קל במיוחד (מהיר · ללא דמויות)'],
  low: ['Low', 'נמוכה'], medium: ['Medium', 'בינונית'], high: ['High', 'גבוהה'], ultra: ['Ultra', 'עילית'],
  soundOn: ['Sound On', 'שמע פעיל'], soundOff: ['Sound Off', 'שמע כבוי'],
  soundFailed: ['Sound is not available here', 'השמע אינו זמין במכשיר זה'],
  share: ['Share Link', 'שיתוף קישור'], copied: ['Link copied', 'הקישור הועתק'],
  copyFailed: ['The link could not be copied. It is now in the address bar.', 'לא ניתן להעתיק את הקישור. הוא מופיע בשורת הכתובת.'],
  viewIn3d: ['View in 3D', 'הצגה בתלת־ממד'],
  certaintyKey: ['How certain is it?', 'מידת הוודאות'],
  erasNote: ['Choose an era to explore it in 3D. Every sanctuary is built to the same scale in its own historical setting — Sinai for the Mishkan, the hills of Ephraim for Shiloh, and Har HaBayis for the four Jerusalem Temples. Switching eras keeps your room when viewing inside.',
    'בחרו תקופה לצפייה בתלת־ממד. כל משכן ומקדש בנויים באותו קנה מידה ובסביבתם ההיסטורית — מדבר סיני למשכן, הרי אפרים לשילה והר הבית לארבע תקופות המקדש בירושלים. מעבר בין תקופות שומר על מיקומכם בתוך המבנה.'],
  highlights: ['Highlights', 'עיקרי התקופה'],
  measures: ['Measures and layout', 'מידות ומבנה'],
  footprint: ['Footprint', 'שטח'], sanctuarySize: ['Sanctuary', 'המבנה'], altarSize: ['Altar', 'המזבח'],
  laver: ['Laver', 'הכיור'], aronStatus: ['Aron', 'הארון'], courtyardLayout: ['Courts', 'החצרות'],
  comparison: ['Side-by-Side Comparison', 'השוואה בין התקופות'], topic: ['Topic', 'נושא'],
  loadingComparison: ['Loading the comparison…', 'ההשוואה נטענת…'],
  loadingSources: ['Loading full Torah sources…', 'טוען את המקורות המלאים…'],
  loadingShittos: ['Loading the Shittos…', 'השיטות נטענות…'],
  widen: ['Widen', 'הרחבה'], narrow: ['Narrow', 'צמצום'],
  avodahNote: ['Each sequence moves the camera, the light, the garments and the Kohen Gadol from stage to stage.',
    'בכל שלב משתנים המבט, התאורה, הבגדים ומקומו של הכהן הגדול.'],
  autoPlay: ['Play automatically', 'מעבר אוטומטי'], autoPause: ['Pause', 'השהיה'],
  prevStage: ['Previous stage', 'השלב הקודם'], nextStage: ['Next stage', 'השלב הבא'],
  openSources: ['Sources of this stage', 'מקורות לשלב זה'],
  feedback: ['Feedback', 'משוב'],
  feedbackHint: ['Feedback, issues & suggestions', 'משוב, תקלות והצעות'],
  eraFilter: ['Sources by era', 'מקורות לפי תקופה'],
  scopeCurrent: ['Current Era', 'התקופה הנוכחית'], scopeAll: ['All {0}', 'כל {0} המקורות'],
  backToAllTorah: ['Back to All Torah', 'חזרה לכל מקורות התורה'],
  sourcesTabHint: ['{0} Torah sources + {1} Archaeological Context', '{0} מקורות תורה וחז״ל ועוד {1} ממצאים ארכיאולוגיים'],
  // The number of all the sources stands on the pill of `scopeAll`, so this line gives only those in the list.
  sourceCount: ['Sources shown: {0}', 'מקורות ברשימה: {0}'],
  eraMishkan: ['Mishkan', 'המשכן'], eraShiloh: ['Shiloh', 'שילה'], eraRishon: ['Bayis Rishon', 'בית ראשון'],
  eraOleiBavel: ['Olei Bavel', 'עולי בבל'], eraSheni: ['Bayis Sheni', 'בית שני'], eraShlishi: ['Bayis Shlishi', 'בית שלישי'],
  inTheseEras: ['Shown in: {0}', 'מוצג ב: {0}'],
  reportDetail: ['Report an issue or suggestion for this detail', 'דיווח על טעות או הצעה לפרט זה'],
  todayQuickHint: ['Overlay today’s Temple Mount retaining walls & landmarks over the Sanctuary', 'הצגת שכבת הר הבית כיום, הכותל והמצודה מעל המקדש'],
  audioMixerLabel: ['Audio levels', 'עוצמות שמע'],
  audioAmbient: ['Ambient', 'אווירה'],
  audioMusic: ['Music & Choir', 'שירה וכלי נגינה'],
  audioSfx: ['Steps & Foley', 'צעדים וצלילים'],
  audioUi: ['Studio & UI', 'סטודיו וממשק'],
  audioHrtf: ['3D Headphones', 'אוזניות תלת־ממד'],
  exportHint: ['Download 3D model (.glb) — licensed under GNU GPL v3.0', 'הורדת דגם תלת־ממד תחת רישיון ציבורי כללי גנו גירסה 3'],
  gplLicense: ['Licensed under GNU GPL v3.0', 'מופץ תחת רישיון ציבורי כללי גנו גירסה 3'],
  gplLicenseShort: ['GNU GPL v3.0 License', 'רישיון ציבורי כללי גנו גירסה 3'],
  termsOfService: ['Terms of Service', 'תנאי שימוש'],
  privacyPolicy: ['Privacy Policy', 'מדיניות פרטיות'],
  relatedProjectPrompt: ['Enjoying this? You might enjoy', 'נהנים מהסיור? אולי תאהבו גם את'],
  relatedProjectName: ['Nightfall in Yericho', 'לילה ביריחו'],
};

const WORDS: Readonly<Record<BaseLang, Readonly<Record<string, string>>>> = {
  en: { ...UI_STRINGS.en, ...Object.fromEntries(Object.entries(MORE_WORDS).map(([key, pair]) => [key, pair[0]])) },
  he: { ...UI_STRINGS.he, ...Object.fromEntries(Object.entries(MORE_WORDS).map(([key, pair]) => [key, pair[1]])) },
};
for (const [key, [, hebrew]] of Object.entries(MORE_WORDS)) {
  if (/\p{Script=Latin}/u.test(hebrew)) throw new Error(`Latin letters in the Hebrew text of "${key}"`);
}

/** A word or sentence of the interface. `{0}` and `{1}` take the values. An unknown key is a mistake in the code. */
export function t(lang: Lang, key: string, ...values: readonly (string | number)[]): string {
  const text = getLoadedLocale(lang)?.messages[key] ?? WORDS[baseLang(lang)][key];
  if (text === undefined) throw new Error(`No interface text "${key}"`);
  return values.reduce<string>((out, value, i) => out.replace(`{${i}}`, String(value)), text);
}

const ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

/** Escaped text in which each Hebrew phrase has its own font and direction. */
const mixed = (text: string): string =>
  escapeHtml(text).replace(/[֐-׿]+(?:[ ־׳״]+[֐-׿]+)*/g, (run) => `<bdi lang="he" dir="rtl">${run}</bdi>`);
/** Text in the language of the page. Hebrew and Yiddish text on an RTL page needs no marks of its own. */
const say = (lang: Lang, text: string): string => (isRtlLang(lang) ? escapeHtml(text) : mixed(text));

/** 32 as לב. Chapters, verses and folios all stay below 400. */
const hebrewNumeral = (n: number): string => {
  const letters = (values: string, i: number): string => values[i - 1] ?? '';
  const rest = n % 100;
  const tail = rest === 15 ? 'טו' : rest === 16 ? 'טז'
    : letters('יכלמנסעפצ', Math.floor(rest / 10)) + letters('אבגדהוזחט', rest % 10);
  return letters('קרש', Math.floor(n / 100)) + tail;
};
/** "25:31–40" as it is written in Hebrew. Digits would show the range in the wrong order on a right-to-left line. */
const hebrewRef = (ref: string): string => ref
  .replace(/, (?=\d+:)/g, '; ').replace(/(\d):(?=\d)/g, '$1, ')
  .replace(/\d+/g, (n) => hebrewNumeral(Number(n)));
const reference = (lang: Lang, ref: string): string => say(lang, isRtlLang(lang) ? hebrewRef(ref) : ref);

const counted = (lang: Lang, n: number, one: string, many: string): string => {
  if (n !== 1) return `${n} ${t(lang, many)}`;
  if (lang === 'yi') return `1 ${t(lang, one)}`;
  return lang === 'he' ? `${t(lang, one)} אחד` : `1 ${t(lang, one)}`;
};

/** Counted Shittos label across all 6 languages (Hebrew "שיטה" is feminine: "שיטה אחת"). */
export const countedShittos = (lang: Lang, n: number): string => {
  if (lang === 'he') return n === 1 ? 'שיטה אחת' : `${n} שיטות`;
  if (lang === 'yi') return n === 1 ? '1 שיטה' : `${n} שיטות`;
  if (lang === 'fr') return n === 1 ? '1 avis' : `${n} avis`;
  if (lang === 'es') return n === 1 ? '1 opinión' : `${n} opiniones`;
  if (lang === 'ru') {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return `${n} мнение`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} мнения`;
    return `${n} мнений`;
  }
  return n === 1 ? '1 shittah' : `${n} shittos`;
};

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

/** Lower case, treating maqaf/hyphens as spaces and stripping vowel points, accents or apostrophes, so "Meil" finds "Me’il" and "מצפון-מערב" finds "מצפון־מערב". */
const fold = (text: string): string =>
  text.normalize('NFD')
    .replace(/[\u05be\u2010-\u2015-]+/g, ' ')
    .replace(/[\u0300-\u036f\u0591-\u05c7'’‘ʼ׳״"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const citationText = ({ work, ref, note }: TorahCitation): string => `${work} ${ref} ${note}`;
const entryText = (e: LocalizedSourceEntry): string => [
  e.title, e.dimension, e.summary, e.reconciliation, ...e.citations.map(citationText),
  ...(e.subDetails ?? []).flatMap((d) => [d.label, d.dimension, ...d.citations.map(citationText)]),
].filter(Boolean).join(' ');

/** One index for both languages, rebuilding automatically once lazy English or Hebrew sources finish loading. */
let cachedIndex: { heLoaded: boolean; fullLoaded: boolean; rows: readonly { entry: SourceIndexEntry; text: string }[] } | null = null;

function getSearchIndex(): readonly { entry: SourceIndexEntry; text: string }[] {
  const heLoaded = areHebrewSourcesLoaded();
  const fullLoaded = areFullSourcesLoaded();
  if (cachedIndex && (!heLoaded || cachedIndex.heLoaded) && (!fullLoaded || cachedIndex.fullLoaded)) return cachedIndex.rows;
  const enMap = getTexts('en');
  const heMap = getTexts('he');
  const fullMap = getLoadedSources()?.SOURCE_MAP;
  const rows = SOURCE_INDEX.map((entry) => {
    const english = enMap.get(entry.id)!;
    const hebrew = heMap.get(entry.id)!;
    const fullEntry = fullMap?.[entry.id];
    return {
      entry,
      text: fold([
        entryText(english), entryText(hebrew),
        ...[english, hebrew].flatMap((e) => [...e.citations, ...(e.subDetails ?? []).flatMap((d) => d.citations)]).map((c) => hebrewRef(c.ref)),
        ...(fullEntry?.subDetails ?? []).map((d) => d.hebrew ?? ''), t('en', entry.category), t('he', entry.category),
        ...(entry.era ? [TEMPLE_ERA_MAP[entry.era].en.name, TEMPLE_ERA_MAP[entry.era].he.name] : []),
      ].join(' ')),
    };
  });
  cachedIndex = { heLoaded, fullLoaded, rows };
  return rows;
}

/**
 * Whether the entry belongs in the list of that filter. Torah and Chazal sources and archaeological context never share
 * a list, except in a search through everything: a reader who types "Magdala" still finds it, in a group of its own.
 */
const inTab = (entry: SourceLike, category: CategoryFilter, searching: boolean): boolean =>
  category === 'all' ? searching || !isArchaeologySource(entry) : entry.category === category;

/**
 * Entries that hold every word of the query, in the order of the catalog. Those of the earlier era in view come first,
 * and before them matches in a title.
 */
export function findSources(query: string, category: CategoryFilter, scope: EraScope, era: TempleEraId): SourceIndexEntry[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const matches = getSearchIndex().filter(({ entry, text }) =>
    inTab(entry, category, words.length > 0) && inScope(scope, era)(entry) && words.every((w) => text.includes(w))).map(({ entry }) => entry);
  const first = scope === 'current' || scope === 'all' ? era : scope;
  const found = [...matches.filter((e) => e.era === first), ...matches.filter((e) => e.era !== first)];
  const inTitle = (e: SourceIndexEntry): boolean => words.every((w) => fold(`${e.titleEn} ${e.titleHe}`).includes(w));
  const ranked = words.length ? [...found.filter(inTitle), ...found.filter((e) => !inTitle(e))] : found;
  // A search through everything lists the Torah sources first. The archaeological context follows, in a group of its own.
  return category === 'all' && words.length ? [...ranked.filter((e) => !isArchaeologySource(e)), ...ranked.filter(isArchaeologySource)] : ranked;
}

/** How many entries the drawer offers for that tab and scope, with those that a search through everything adds. */
export function sourceTotal(query: string, category: CategoryFilter, scope: EraScope, era: TempleEraId): number {
  const searching = fold(query).split(/\s+/).some(Boolean);
  const total = (e: SourceLike): boolean => inScope(scope, era)(e) && (category === 'archaeology' ? isArchaeologySource(e) : searching && category === 'all' || !isArchaeologySource(e));
  return SOURCE_INDEX.filter(total).length;
}

// ---------------------------------------------------------------------------
// Torah sources
// ---------------------------------------------------------------------------

/** Single-source-of-truth split between primary Torah/Chazal sources and archaeological context entries. */
export function sourceLibraryCounts(): { readonly torah: number; readonly archaeology: number; readonly total: number } {
  const archaeology = SOURCE_INDEX.filter(isArchaeologySource).length;
  const total = SOURCE_INDEX.length;
  return { torah: total - archaeology, archaeology, total };
}

/** The pills count the Torah sources, or the archaeological context when that tab is chosen. */
const inTabFamily = (category: CategoryFilter) => (e: SourceLike): boolean => isArchaeologySource(e) === (category === 'archaeology');
const scopeSize = (scope: EraScope, era: TempleEraId, category: CategoryFilter): number =>
  SOURCE_INDEX.filter(inTabFamily(category)).filter(inScope(scope, era)).length;

/** Short names for the pills of the six eras, in order of time. */
const ERA_PILLS: readonly (readonly [era: TempleEraId, word: string])[] = [
  ['mishkan', 'eraMishkan'], ['shiloh', 'eraShiloh'], ['bayis_rishon', 'eraRishon'],
  ['bayis_sheni_ezra', 'eraOleiBavel'], ['bayis_sheni', 'eraSheni'], ['bayis_shlishi', 'eraShlishi'],
];

/** The quick filter by era: the era in view, all of them, or one that the reader names. */
export const scopePills = (lang: Lang, chosen: EraScope, era: TempleEraId, category: CategoryFilter = 'all'): string => {
  const counts = sourceLibraryCounts();
  const familyTotal = category === 'archaeology' ? counts.archaeology : counts.torah;
  return `
  <button type="button" data-scope="current" aria-pressed="${chosen === 'current'}" title="${escapeHtml(localizeEraName(lang, TEMPLE_ERA_MAP[era]))}">${t(lang, 'scopeCurrent')} <span>${scopeSize('current', era, category)}</span></button>
  <button type="button" data-scope="all" aria-pressed="${chosen === 'all'}">${t(lang, 'scopeAll', familyTotal)}</button>${ERA_PILLS.map(([id, word]) => `
  <button type="button" data-scope="${id}" aria-pressed="${chosen === id}" title="${escapeHtml(localizeEraName(lang, TEMPLE_ERA_MAP[id]))}">${t(lang, word)} <span>${scopeSize(id, era, category)}</span></button>`).join('')}`;
};

/** The name of the era, beside a source that belongs to an earlier one. */
const eraBadge = (e: SourceLike, lang: Lang): string => (e.era
  ? `<span class="src-era">${escapeHtml(localizeEraName(lang, TEMPLE_ERA_MAP[e.era]))}</span>`
  : '');

export const categoryPills = (lang: Lang, chosen: CategoryFilter, scope: EraScope, era: TempleEraId): string => {
  const entries = SOURCE_INDEX.filter(inScope(scope, era));
  const torah = entries.filter((e) => !isArchaeologySource(e));
  const archCount = entries.length - torah.length;
  const pill = (id: CategoryFilter, count: number, word: string = id, extra = ''): string => {
    const label = word === 'allTorah' ? t(lang, word) : localizeSourceCategory(lang, word as SourceCategory);
    return `<button type="button" data-category="${id}"${extra} aria-pressed="${id === chosen}">${escapeHtml(label)} <span>${count}</span></button>`;
  };
  if (chosen === 'archaeology') {
    // Keep Archaeological Context cleanly separated from Torah category counts while offering a one-tap return.
    const backArrow = '<svg class="src-pill-back-icon" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M7.5 2.2L3.5 6l4 3.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return pill('archaeology', archCount, 'archaeology', ' class="src-pill-arch"')
      + '<span class="src-pill-divider" aria-hidden="true"></span>'
      + `<button type="button" data-category="all" class="src-pill-back" aria-pressed="false">${backArrow}${escapeHtml(t(lang, 'backToAllTorah'))}</button>`;
  }
  // The Torah and Chazal pills come first. A divider and a pill of its own set the archaeological context apart.
  return pill('all', torah.length, 'allTorah')
    + TORAH_SOURCE_CATEGORIES.map(({ id }) => pill(id, torah.filter((e) => e.category === id).length)).join('')
    + '<span class="src-pill-divider" aria-hidden="true"></span>'
    + pill('archaeology', archCount, 'archaeology', ' class="src-pill-arch"');
};

const dot = (level: CertaintyLevel): string => `<i class="src-dot" style="--certainty:${CERTAINTY_META[level].color}"></i>`;

/** The meaning of the four coloured dots. */
export const certaintyKey = (lang: Lang): string => (Object.keys(CERTAINTY_META) as CertaintyLevel[]).map((level) => {
  const loc = getLocaleCertainty(lang, level);
  const { label, description } = loc ?? CERTAINTY_META[level][baseLang(lang)];
  return `<li title="${escapeHtml(description)}">${dot(level)}${escapeHtml(label)}</li>`;
}).join('');

/** Compact notice shown at the top of the Sources tab when a non-default amah scale (54 cm or 57.6 cm) is active. */
export const sourcesScaleNote = (lang: Lang, amahStandard: AmahStandardId): string => {
  if (amahStandard === 'rav_chaim_naeh') return '';
  const key = amahStandard === 'rav_moshe_54' ? 'sourcesRavMosheNote' : 'sourcesChazonIshNote';
  return escapeHtml(t(lang, key)).replace(/(\d+(?:\.\d+)?)/g, '<span dir="ltr">$1</span>');
};

/** The heading and the note above the archaeological context, in a list or after the Torah sources of a search. */
const archaeologyHeading = (lang: Lang): string => `
    <li class="src-group-heading" data-kind="archaeology">
      <h4>${escapeHtml(localizeSourceCategory(lang, 'archaeology'))}${!isRtlLang(lang) ? ` <span lang="he" dir="rtl">${t('he', 'archaeology')}</span>` : ''}</h4>
      <p>${escapeHtml(t(lang, 'archaeologyNote'))}</p>
      <div class="src-arch-links">
        <button type="button" class="src-arch-chip" data-lens="findPins">${escapeHtml(t(lang, 'lensFindPins'))}</button>
        <button type="button" class="src-arch-chip" data-lens="stratigraphy">${escapeHtml(t(lang, 'lensStratigraphy'))}</button>
        <button type="button" class="src-arch-chip" data-open-arch-studio>${escapeHtml(t(lang, 'archCrossStudio'))}</button>
      </div>
    </li>`;

export function sourceRows(entries: readonly SourceLike[], lang: Lang): string {
  const eff = baseLang(lang);
  const fullLoaded = areFullSourcesLoaded();
  const texts = fullLoaded ? getTexts(lang) : null;
  let grouped = false;
  return entries.map((e) => {
    const certainty = certaintyOf(e);
    const locCert = certainty && getLocaleCertainty(lang, certainty.level);
    const badge = certainty ? `<span class="src-row-certainty" title="${escapeHtml(locCert?.description ?? certainty[eff].reason)}">${dot(certainty.level)}${escapeHtml(locCert?.label ?? certainty[eff].label)}</span>
          · ` : '';
    const locTitle = getLocaleSourceTitle(lang, e.id);
    const rowTitlePrimary = isRtlLang(lang) ? '' : (locTitle ?? e.titleEn);
    const rowTitleHe = (lang === 'yi' ? locTitle : undefined) ?? e.titleHe;
    const details = texts?.get(e.id)?.subDetails?.length ?? ('subDetailCount' in e ? e.subDetailCount : (e.subDetails?.length ?? 0));
    const citationCount = 'citations' in e ? e.citations.length : e.citationCount;
    const shittahCount = shittahCountForSource(e.id);
    const archaeology = isArchaeologySource(e);
    const heading = archaeology && !grouped ? archaeologyHeading(lang) : '';
    grouped ||= archaeology;
    return `${heading}
    <li${archaeology ? ' data-kind="archaeology"' : ''}>
      <button type="button" class="src-row" data-source="${e.id}"${archaeology ? ' data-kind="archaeology"' : ''}>
        ${!isRtlLang(lang) ? `<span class="src-row-en">${mixed(rowTitlePrimary)}</span>` : ''}
        <span class="src-row-he" lang="${lang === 'yi' ? 'yi' : 'he'}" dir="rtl">${escapeHtml(rowTitleHe)}</span>
        <span class="src-row-meta">${e.era ? `${eraBadge(e, lang)} · ` : ''}${badge}${escapeHtml(localizeSourceCategory(lang, e.category))} · ${counted(lang, citationCount, 'source', 'sourcePlural')}${
          details ? ` · ${counted(lang, details, 'detail', 'details')}` : ''}${
          shittahCount ? ` · <span class="src-row-shittos">${escapeHtml(countedShittos(lang, shittahCount))}</span>` : ''}</span>
      </button>
    </li>`;
  }).join('');
}

const citations = (list: readonly TorahCitation[], lang: Lang): string => `
  <ul class="src-citations">${list.map((c) => `
    <li>
      <p class="src-work">${say(lang, c.work)} <span class="src-ref">${reference(lang, c.ref)}</span></p>
      <p class="src-note">${say(lang, c.note)}</p>
    </li>`).join('')}
  </ul>`;

const INSPECTABLE_KLI_IDS = new Set([
  'aron_habris',
  'menorah',
  'shulchan',
  'mizbeach_hazahav',
  'kiyor',
  'mizbeach_haolah',
]);

/** More cards than this start closed, so that the list can be read at a glance. */
const OPEN_CARDS = 4;

/** Interactive Shittos section rendered right on each item's detail card when opinions apply to that item. */
function itemShittosSection(sourceId: string, lang: Lang, era: TempleEraId): string {
  const controls = shittahControlsForSource(sourceId);
  if (!controls.length) return '';
  const ordered = [...controls].sort((a, b) => {
    const aHere = readingShownIn(a.key, era) ? 0 : 1;
    const bHere = readingShownIn(b.key, era) ? 0 : 1;
    return aHere - bHere;
  });
  const primary = ordered.slice(0, 3);
  const extra = ordered.slice(3);
  const heading = t(lang, 'itemShittosTitle');
  return `
    <section class="src-shittos" data-item-shittos="${sourceId}" aria-label="${escapeHtml(heading)}">
      <div class="src-section-head">
        <h4>${escapeHtml(heading)} <span>${ordered.length}</span></h4>
        <button type="button" class="src-expand" data-action="compareShittos">${escapeHtml(t(lang, 'itemShittosCompare'))}</button>
      </div>
      ${primary.map((control) => disputeCard(control, lang, !readingShownIn(control.key, era))).join('')}
      ${extra.length ? `
      <details class="src-sub src-shittos-more">
        <summary><span class="src-sub-label">${escapeHtml(t(lang, 'itemShittosMore', extra.length))}</span></summary>
        <div class="src-shittos-more-body">
          ${extra.map((control) => disputeCard(control, lang, !readingShownIn(control.key, era))).join('')}
        </div>
      </details>` : ''}
    </section>`;
}

/** The certainty of a source, on its card. Empty until the badges have loaded. */
function certaintyLine(e: SourceLike, lang: Lang): string {
  const eff = baseLang(lang);
  const badge = certaintyOf(e);
  if (!badge) return '';
  const { level, [eff]: certainty } = badge;
  return `
    <p class="src-certainty" data-certainty="${level}" style="--certainty:${CERTAINTY_META[level].color}" title="${escapeHtml(getLocaleCertainty(lang, level)?.description ?? CERTAINTY_META[level][eff].description)}">
      <strong>${escapeHtml(getLocaleCertainty(lang, level)?.label ?? certainty.label)}</strong> ${say(lang, certainty.reason)}
    </p>`;
}

/** On a phone the row with the actions lies below the fold, so the top of the card has a small share button of its own. */
const shareSourceButton = (id: string, lang: Lang, small = false): string => {
  const hint = escapeHtml(shareLabel(lang, 'shareItem'));
  return `<button type="button" class="hud-button share-btn${small ? ' share-btn-icon src-share-top' : ''}" data-share-source="${id}" title="${hint}"${small
    ? ` aria-label="${hint}">${SHARE_ICON}` : `>${SHARE_ICON}<span>${escapeHtml(shareLabel(lang, 'shareLink'))}</span>`}</button>`;
};

export function sourceDetailPreview(e: SourceIndexEntry, lang: Lang, era: TempleEraId = 'bayis_shlishi'): string {
  const eff = baseLang(lang);
  const isArch = isArchaeologySource(e);
  const kind = isArch ? ' data-kind="archaeology"' : '';
  return `
    <div class="src-badge-row">
      <p class="src-badge"${kind}>${escapeHtml(localizeSourceCategory(lang, e.category))}${eff === 'en' ? ` <span lang="he" dir="rtl">${t('he', e.category)}</span>` : ''}</p>${e.era ? `
      ${eraBadge(e, lang)}` : ''}
      ${shareSourceButton(e.id, lang, true)}
    </div>
    <h3 class="src-title" tabindex="-1">
      <span class="src-title-he" lang="${lang === 'yi' ? 'yi' : 'he'}" dir="rtl">${escapeHtml((lang === 'yi' ? getLocaleSourceTitle(lang, e.id) : undefined) ?? e.titleHe)}</span>
      ${eff === 'en' ? `<span class="src-title-en">${mixed(getLocaleSourceTitle(lang, e.id) ?? e.titleEn)}</span>` : ''}
    </h3>${certaintyLine(e, lang)}
    <p class="src-summary">${escapeHtml(t(lang, 'loadingSources'))}</p>
    <div class="src-actions-row">
      ${e.focusAmos || e.poiId ? `<button type="button" class="hud-button hud-button-gold src-fly" data-fly="${e.id}">${t(lang, e.id === 'chizkiyahu_tunnel' ? 'walk' : 'flyToDetail')}</button>` : ''}
      ${INSPECTABLE_KLI_IDS.has(e.id) ? `<button type="button" class="hud-button src-inspect-btn" data-inspect-kli="${e.id}">${t(lang, 'inspectKli3d')}</button>` : ''}
      ${shareSourceButton(e.id, lang)}
    </div>
    ${itemShittosSection(e.id, lang, era)}
    <p class="src-report-row">
      <button type="button" class="src-report src-bookmark-btn" data-bookmark-source="${e.id}" data-bookmark-title="${escapeHtml(eff === 'he' ? e.titleHe : (getLocaleSourceTitle(lang, e.id) ?? e.titleEn))}" hidden>${escapeHtml(t(lang, 'bookmarkSource'))}</button>
      <button type="button" class="src-report" data-report="${e.id}">${escapeHtml(t(lang, 'reportDetail'))}</button>
    </p>`;
}

export function sourceDetail(e: SourceEntry, lang: Lang, amahStandard: AmahStandardId = 'rav_chaim_naeh', era: TempleEraId = 'bayis_shlishi'): string {
  const eff = baseLang(lang);
  const text = areFullSourcesLoaded() ? (getTexts(lang).get(e.id) ?? localise(e, lang)) : localise(e, lang);
  const details = text.subDetails ?? [];
  const isArch = isArchaeologySource(e);
  const fmtDim = (d: string): string => formatHalachicMetric(d, amahStandard, { isArchaeology: isArch });
  const scaleNoteHtml = !isArch ? sourcesScaleNote(lang, amahStandard) : '';
  // The Hebrew name beside an English label. The entries of i18n.ts give one only for some of their details.
  const named = (i: number): string | undefined => (i < (e.subDetails?.length ?? 0) && !e.hebrew
    ? e.subDetails![i]!.hebrew : (areFullSourcesLoaded() ? getTexts('he').get(e.id) : localise(e, 'he'))?.subDetails?.[i]?.label);
  const subDetail = (d: (typeof details)[number], i: number): string => {
    const hebrew = eff === 'en' ? named(i) : undefined;
    return `
  <details class="src-sub"${details.length <= OPEN_CARDS ? ' open' : ''}>
    <summary>
      <span class="src-sub-label">${say(lang, d.label)}</span>
      ${hebrew ? `<span class="src-sub-he" lang="he" dir="rtl">${escapeHtml(hebrew)}</span>` : ''}
      ${d.dimension ? `<span class="src-sub-dim">${say(lang, fmtDim(d.dimension))}</span>` : ''}
    </summary>
    ${citations(d.citations, lang)}
  </details>`;
  };
  const kind = isArch ? ' data-kind="archaeology"' : '';
  return `
    <div class="src-badge-row">
      <p class="src-badge"${kind}>${escapeHtml(localizeSourceCategory(lang, e.category))}${eff === 'en' ? ` <span lang="he" dir="rtl">${t('he', e.category)}</span>` : ''}</p>${e.era ? `
      ${eraBadge(e, lang)}` : ''}
      ${shareSourceButton(e.id, lang, true)}
    </div>
    <h3 class="src-title" tabindex="-1">
      <span class="src-title-he" lang="${lang === 'yi' ? 'yi' : 'he'}" dir="rtl">${escapeHtml((lang === 'yi' ? getLocaleSourceTitle(lang, e.id) : undefined) ?? e.titleHe)}</span>
      ${eff === 'en' ? `<span class="src-title-en">${mixed(text.title || e.titleEn)}</span>` : ''}
    </h3>${certaintyLine(e, lang)}
    ${text.dimension ? `<p class="src-dim"><span>${t(lang, 'dimensions')}</span> ${say(lang, fmtDim(text.dimension))}</p>` : ''}
    ${scaleNoteHtml ? `<p class="src-scale-note src-detail-scale-note" role="note">${scaleNoteHtml}</p>` : ''}
    ${isSourceSummaryEnglishFallback(e.id, lang) ? `<p class="src-lang-fallback" role="note">${escapeHtml(t(lang, 'sourceEnglishOnlyNotice'))}</p>` : ''}
    <p class="src-summary">${say(lang, text.summary)}</p>
    <div class="src-actions-row">
      ${e.focusAmos || e.poiId ? `<button type="button" class="hud-button hud-button-gold src-fly" data-fly="${e.id}">${t(lang, e.id === 'chizkiyahu_tunnel' ? 'walk' : 'flyToDetail')}</button>` : ''}
      ${INSPECTABLE_KLI_IDS.has(e.id) ? `<button type="button" class="hud-button src-inspect-btn" data-inspect-kli="${e.id}">${t(lang, 'inspectKli3d')}</button>` : ''}
      ${shareSourceButton(e.id, lang)}
    </div>
    ${itemShittosSection(e.id, lang, era)}
    <section${kind}>
      <h4>${t(lang, kind ? 'archaeologySources' : 'primarySources')}</h4>
      ${citations(text.citations, lang)}
    </section>
    ${details.length ? `
    <section>
      <div class="src-section-head">
        <h4>${escapeHtml(t(lang, 'detailsSources'))} <span>${details.length}</span></h4>
        ${details.length > OPEN_CARDS ? `<button type="button" class="src-expand" data-expand>${t(lang, 'expandAll')}</button>` : ''}
      </div>
      ${details.map(subDetail).join('')}
    </section>` : ''}
    ${text.reconciliation ? `
    <aside class="src-callout">
      <h4>${escapeHtml(t(lang, 'reconciliation'))}</h4>
      <p>${say(lang, text.reconciliation)}</p>
    </aside>` : ''}
    <p class="src-report-row">
      <button type="button" class="src-report src-bookmark-btn" data-bookmark-source="${e.id}" data-bookmark-title="${escapeHtml(eff === 'he' ? e.titleHe : (getLocaleSourceTitle(lang, e.id) ?? e.titleEn))}" hidden>${escapeHtml(t(lang, 'bookmarkSource'))}</button>
      <button type="button" class="src-report" data-report="${e.id}">${escapeHtml(t(lang, 'reportDetail'))}</button>
    </p>`;
}

/**
 * Make the report link of a source card work. One listener on the container serves every card drawn into it.
 * `onReportDetail` gets the id of the entry and its title in the language of the page.
 */
export function bindReportLinks(
  container: HTMLElement, getLang: () => Lang, onReportDetail: ((sourceId: string, title: string) => void) | undefined, signal: AbortSignal,
): void {
  container.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-report]');
    const id = button?.dataset.report;
    if (!onReportDetail || !id || !Object.hasOwn(SOURCE_INDEX_MAP, id)) return;
    const entry = SOURCE_INDEX_MAP[id]!;
    const curLang = getLang();
    onReportDetail(id, getLocaleSourceTitle(curLang, id) ?? (isRtlLang(curLang) ? entry.titleHe : entry.titleEn));
  }, { signal });
}

/** The full source entry behind each point of interest of the tour. */
const POI_SOURCE = new Map(SOURCE_INDEX.flatMap((e) => (e.poiId ? [[e.poiId, e.id] as const] : [])));
/** The source entry of a stop on the tour: a point of interest, or a highlight of an earlier era. */
export const sourceOfStop = (id: string): string | undefined => POI_SOURCE.get(id) ?? HIGHLIGHT_SOURCE[id];

/** The tour of an earlier era goes by its highlights. The empty `data-poi` gives the rows the look of the tour. */
const highlightRows = (lang: Lang, era: EarlierEra, amahStandard: AmahStandardId = 'rav_chaim_naeh'): string => {
  const eff = baseLang(lang);
  return TEMPLE_ERA_MAP[era].highlights.map((h) => {
    const srcId = HIGHLIGHT_SOURCE[h.id];
    const shittahCount = srcId ? shittahCountForSource(srcId) : 0;
    const locHl = getLocaleEra(lang, era)?.highlights[h.id];
    const hlLabel = locHl?.label ?? h[eff].label;
    const hlDetail = locHl?.detail ?? h[eff].detail;
    return `
      <li>
        <button type="button" data-poi="" data-highlight="${h.id}">
          <span class="hud-poi-he" lang="${lang === 'yi' ? 'yi' : 'he'}" dir="rtl">${escapeHtml((lang === 'yi' ? locHl?.label : undefined) ?? h.he.label)}</span>
          ${eff === 'en' ? `<span class="hud-poi-title">${escapeHtml(hlLabel)}</span>` : ''}
          <span class="hud-poi-caption">${say(lang, formatHalachicMetric(hlDetail, amahStandard))}</span>
          <span class="hud-poi-source">${say(lang, h[eff].citation)}${shittahCount ? ` · <span class="src-row-shittos">${escapeHtml(countedShittos(lang, shittahCount))}</span>` : ''}</span>
        </button>
        ${srcId ? `<button type="button" class="src-more" data-source="${srcId}">${t(lang, 'viewFullSources')}</button>` : ''}
      </li>`;
  }).join('');
};

/** Dedicated Playthroughs & Tanach/Gemara Stories drawer panel accessible in 1 click from the top toolbar. */
export const playPanel = (lang: Lang, featuredStory?: FeaturedStoryPromo | null): string => {
  const eff = baseLang(lang);
  const activeGroup = featuredStory?.group ?? STORY_GROUPS[0]!.id;
  return `
  <div class="panel-head">
    <h3>${t(lang, 'playthroughSectionTitle')}</h3>
    <p>${t(lang, 'playPanelIntro')}</p>
  </div>
  <div class="awe-grid pt-menu-grid">
    ${PLAYTHROUGH_MENU.map((p) => {
      const text = localizePlaythrough(lang, p.id, p[eff]);
      return `
      <button type="button" class="awe-card pt-menu-card" data-playthrough="${p.id}">
        <span class="awe-card-top">
          <span class="awe-card-title">${escapeHtml(text.title)}</span>
          <span class="awe-badge pt-menu-badge">${escapeHtml(text.badge)}</span>
        </span>
        <span class="awe-card-sub">${escapeHtml(text.subtitle)}</span>
      </button>`;
    }).join('')}
  </div>
  <div class="panel-head" style="margin-top:16px">
    <h3>${t(lang, 'storiesSectionTitle')}</h3>
    <p>${t(lang, 'storiesSectionIntro')}</p>
  </div>
  <div class="src-pills story-groups" role="group" aria-label="${t(lang, 'storiesSectionTitle')}">
    ${STORY_GROUPS.map((group) => `
      <button type="button" data-story-group="${group.id}" aria-pressed="${group.id === activeGroup}">
        ${escapeHtml(group[eff])} <span>(${STORY_MENU.filter(s => s.group === group.id).length})</span>
      </button>`).join('')}
  </div>
  ${STORY_GROUPS.map((group) => `
  <div class="awe-grid pt-menu-grid" data-story-list="${group.id}" ${group.id !== activeGroup ? 'hidden' : ''}>
    ${STORY_MENU.filter(s => s.group === group.id).map((s) => {
      const isFeatured = featuredStory?.storyId === s.id;
      return `
      <button type="button" class="awe-card story-menu-card${isFeatured ? ' is-featured-today' : ''}" data-story="${s.id}">
        <span class="awe-card-top">
          ${isFeatured && featuredStory ? `<span class="story-featured-badge" data-featured-badge="${featuredStory.timing}">${escapeHtml(featuredStory.badge[eff])}</span>` : ''}
          <span class="awe-card-title">${escapeHtml(localizeStoryTitle(lang, s.id, s[eff].title))}</span>
          <span class="awe-badge story-menu-badge">${escapeHtml(s[eff].badge)}</span>
        </span>
        <span class="awe-card-sub">${escapeHtml(s[eff].subtitle)}</span>
      </button>`;
    }).join('')}
  </div>`).join('')}`;
};

export interface VisualContextLensState {
  readonly subterranean?: boolean;
  readonly certainty?: boolean;
  readonly sightlines?: boolean;
  readonly eraGhost?: boolean;
  readonly findPins?: boolean;
  readonly horizonCompass?: boolean;
  readonly stratigraphy?: boolean;
  readonly stationsJourney?: boolean;
}

export const VISUAL_CONTEXT_LENSES: readonly {
  readonly key: keyof VisualContextLensState;
  readonly labelKey: string;
  readonly hintKey: string;
}[] = [
  { key: 'subterranean', labelKey: 'lensSubterranean', hintKey: 'lensSubterraneanHint' },
  { key: 'certainty', labelKey: 'lensCertainty', hintKey: 'lensCertaintyHint' },
  { key: 'sightlines', labelKey: 'lensSightlines', hintKey: 'lensSightlinesHint' },
  { key: 'eraGhost', labelKey: 'lensEraGhost', hintKey: 'lensEraGhostHint' },
  { key: 'findPins', labelKey: 'lensFindPins', hintKey: 'lensFindPinsHint' },
  { key: 'horizonCompass', labelKey: 'lensHorizonCompass', hintKey: 'lensHorizonCompassHint' },
  { key: 'stratigraphy', labelKey: 'lensStratigraphy', hintKey: 'lensStratigraphyHint' },
  { key: 'stationsJourney', labelKey: 'lensStationsJourney', hintKey: 'lensStationsJourneyHint' },
];

/** Clean Awe & Grandeur moments at the top of the Tour tab; 3D overlays & research lenses live in Views. */
const aweSection = (lang: Lang): string => `
  <li class="awe-block">
    <div class="awe-head">
      <span class="awe-title">${t(lang, 'aweSectionTitle')}</span>
      <button type="button" class="hud-button awe-views-link" data-open="views">${escapeHtml(t(lang, 'viewsTitle'))}</button>
    </div>
    <div class="awe-grid">
      ${AWE_MOMENTS.map((m) => {
        const mt = getLocaleContent(lang)?.aweMoments[m.id] ?? m[baseLang(lang)];
        return `
        <button type="button" class="awe-card" data-awe="${m.id}">
          <span class="awe-card-top">
            <span class="awe-card-title">${escapeHtml(mt.title)}</span>
            <span class="awe-badge">${escapeHtml(mt.badge)}</span>
          </span>
          <span class="awe-card-sub">${escapeHtml(mt.subtitle)}</span>
        </button>`;
      }).join('')}
    </div>
    <div class="awe-divider">${t(lang, 'tourStopsHeading')}</div>
  </li>`;

/** Structure toggles and visual context lenses rendered inside the dedicated Views & Overlays panel. */
export const viewsStructureSection = (lang: Lang): string => `
  <header class="panel-head">
    <h3>${escapeHtml(t(lang, 'viewsTitle'))}</h3>
    <p>${escapeHtml(t(lang, 'viewsNote'))}</p>
  </header>
  <div class="panel-group">
    <h4 class="panel-group-title">${escapeHtml(t(lang, 'viewsGroupStructure'))}</h4>
    <div class="views-toggle-grid">
      <button type="button" class="hud-button views-toggle-btn" data-sanctuary-cutaway aria-pressed="false" title="${escapeHtml(t(lang, 'sanctuaryCutawayHint'))}">${t(lang, 'sanctuaryCutaway')}</button>
      <button type="button" class="hud-button views-toggle-btn" data-keilim-studio title="${escapeHtml(t(lang, 'keilimStudioHint'))}">${t(lang, 'keilimStudio')}</button>
      <button type="button" class="hud-button views-toggle-btn" data-existing-platform aria-pressed="false" title="${escapeHtml(t(lang, 'existingPlatformHint'))}">${t(lang, 'existingPlatformToggle')}</button>
      <button type="button" class="hud-button views-toggle-btn" data-matmoniyos aria-pressed="false" title="${escapeHtml(t(lang, 'matmoniyosSub'))}">${t(lang, 'matmoniyos')}</button>
    </div>
    <p class="hud-setting-hint views-platform-note">${escapeHtml(t(lang, 'existingPlatformNote'))}</p>
  </div>`;

export const viewsLensesSection = (lang: Lang): string => `
  <div class="panel-group">
    <h4 class="panel-group-title">${escapeHtml(t(lang, 'visualContextHeading'))}</h4>
    <div class="views-lenses-grid">
      ${VISUAL_CONTEXT_LENSES.map((item) => `
      <button type="button" class="hud-button views-lens-btn" data-lens="${item.key}" aria-pressed="false" title="${escapeHtml(t(lang, item.hintKey))}">${escapeHtml(t(lang, item.labelKey))}</button>`).join('')}
    </div>
    <div class="views-arch-links">
      <button type="button" class="hud-button views-arch-chip" data-open-arch-sources>${escapeHtml(t(lang, 'archCrossSources'))}</button>
      <button type="button" class="hud-button views-arch-chip" data-open-arch-studio>${escapeHtml(t(lang, 'archCrossStudio'))}</button>
    </div>
  </div>`;

/** The tour. `dimensions` holds the English measures by point of interest of Bayis Shlishi. */
export const tourRows = (
  lang: Lang, dimensions: Readonly<Record<string, string>>, era: TempleEraId, _scaleOn = false, _existingPlatformOn = false, _matmoniyosOn = false, _cutawayOn = false, _todayOn = false, amahStandard: AmahStandardId = 'rav_chaim_naeh',
  _lenses: VisualContextLensState = {},
): string => aweSection(lang) + (era !== 'bayis_shlishi' ? highlightRows(lang, era, amahStandard) : POI_LIST.map((p) => {
  const he = POI_HE[p.id]!;
  const locPoi = getLocalePoi(lang, p.id);
  const more = POI_SOURCE.get(p.id);
  const shittahCount = more ? shittahCountForSource(more) : 0;
  const lines = locPoi
    ? { dim: formatHalachicMetric(locPoi.dimension, amahStandard), caption: locPoi.caption, source: isRtlLang(lang) ? he.citation : p.source }
    : isRtlLang(lang)
      ? { dim: formatHalachicMetric(he.dimension, amahStandard), caption: he.subtitle, source: he.citation }
      : { dim: formatHalachicMetric(dimensions[p.id] ?? '', amahStandard), caption: p.caption, source: p.source };
  return `
      <li>
        <button type="button" data-poi="${p.id}">
          <span class="hud-poi-he" lang="${lang === 'yi' ? 'yi' : 'he'}" dir="rtl">${lang === 'yi' && locPoi ? locPoi.title : (isRtlLang(lang) ? he.title : p.hebrew)}</span>
          ${!isRtlLang(lang) ? `<span class="hud-poi-title">${escapeHtml(locPoi?.title ?? p.title)}</span>` : ''}
          <span class="hud-poi-dim">${lines.dim}</span>
          <span class="hud-poi-caption">${lines.caption}</span>
          <span class="hud-poi-source">${lines.source}${shittahCount ? ` · <span class="src-row-shittos">${escapeHtml(countedShittos(lang, shittahCount))}</span>` : ''}</span>
        </button>
        ${more ? `<button type="button" class="src-more" data-source="${more}">${t(lang, 'viewFullSources')}</button>` : ''}
      </li>`;
}).join(''));

// ---------------------------------------------------------------------------
// Shittos
// ---------------------------------------------------------------------------

/** In which eras the model changes with a reading. */
function shownWhere(lang: Lang, key: keyof ShittahOptions): string {
  const eras = readingEras(key);
  if (eras.length === TEMPLE_ERAS.length) return t(lang, 'inEveryEra');
  return t(lang, 'inTheseEras', eras.map((era) => t(lang, `shittosEra_${era}`)).join(', '));
}

/** One control. A reading of another era names its eras beside the title, so it is clear where a choice leads. */
function disputeCard(control: ShittahControl, lang: Lang, elsewhere: boolean): string {
  const { title, options: choices } = localizeShittahControl(lang, control);
  return `
  <section class="dispute" role="group" aria-label="${escapeHtml(title)}">
    <div class="src-section-head">
      <h5>${say(lang, title)}</h5>
      <span class="dispute-actions">
        <button type="button" class="hud-button hud-button-gold" data-shittah-view="${control.key}">${t(lang, 'viewIn3d')}</button>
        <button type="button" class="hud-button share-btn share-btn-icon" data-share-shittah="${control.key}" title="${escapeHtml(shareLabel(lang, 'shareReading'))}" aria-label="${escapeHtml(`${shareLabel(lang, 'shareReading')}: ${title}`)}">${SHARE_ICON}</button>
      </span>
    </div>${elsewhere ? `
    <p class="dispute-eras">${readingEras(control.key).map((era) => `<span>${escapeHtml(t(lang, `shittosEra_${era}`))}</span>`).join(' ')}</p>` : ''}
    <div class="${choices.length > 2 ? 'choice-list' : 'choice-pair'}">${choices.map((option, i) => `
      <button type="button" class="choice" data-shittah="${control.key}" data-option="${i}" aria-pressed="false">
        <strong>${say(lang, option.label)}</strong>
        <span>${say(lang, option.description)}</span>
        <cite>${say(lang, option.citation)}</cite>
      </button>`).join('')}
    </div>${elsewhere ? '' : `
    <p class="src-count">${escapeHtml(shownWhere(lang, control.key))}</p>`}
  </section>`;
}

const SUB_SHITTAH_LABEL: Readonly<Record<Lang, string>> = {
  en: 'Sub-opinions',
  he: 'שיטות משנה',
  yi: 'אונטער־שיטות',
  fr: 'Sous-opinions',
  ru: 'Подомнения',
  es: 'Sub-opiniones',
};

/**
 * The presets and granular zone controls behind a quick Presets | Granular switch. hud.ts fills `shittahGroups` with `shittosGroups` for the era in view.
 * Until `ensureShittos()` has loaded the words, the panel shows its title and a note that they are on the way.
 */
export const shittosPanel = (lang: Lang): string => {
  const loaded = getLoadedShittos();
  if (!loaded) return `
  <header class="panel-head">
    <h3>${t(lang, 'shittosTitle')}</h3>
    <p>${t(lang, 'shittosNote')}</p>
  </header>
  <p class="src-count" role="status">${escapeHtml(t(lang, 'loadingShittos'))}</p>`;
  const { PRIMARY_SHITTAH_PRESETS, SHITTAH_CONTROLS, SHITTAH_PRESETS, subShittahPresetsOf } = loaded;
  const subLabel = escapeHtml(SUB_SHITTAH_LABEL[lang]);
  return `
  <header class="panel-head">
    <h3>${t(lang, 'shittosTitle')}</h3>
    <p>${t(lang, 'shittosNote')}</p>
  </header>
  <div class="shittos-mode-bar">
    <div class="hud-segment shittos-mode-seg" role="tablist" aria-label="${escapeHtml(t(lang, 'shittosTitle'))}">
      <button type="button" role="tab" data-shittos-mode="presets" aria-selected="true" tabindex="0">${escapeHtml(t(lang, 'shittosPresetsTab'))} <span dir="ltr">(${SHITTAH_PRESETS.length})</span></button>
      <button type="button" role="tab" data-shittos-mode="granular" aria-selected="false" tabindex="-1">${escapeHtml(t(lang, 'shittosGranularTab'))} <span dir="ltr">(${SHITTAH_CONTROLS.length})</span></button>
    </div>
    <span class="panel-custom" data-ref="shittahCustom" hidden>${t(lang, 'custom')}</span>
  </div>
  <button type="button" class="hud-button shittah-compare-btn" data-action="compareShittos">
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 2v20M9 5H3v14h6M15 5h6v14h-6"/><path d="M6 9v6m12-6v6"/>
    </svg>
    ${t(lang, 'compareShittos')}
  </button>
  <button type="button" class="hud-button share-btn shittah-share-btn" data-share-shittah="">${SHARE_ICON}<span>${escapeHtml(shareLabel(lang, 'shareShittah'))}</span></button>
  <div class="shittos-presets-wrap" data-shittos-pane="presets">
    <div class="shittah-user-presets" data-ref="userShittahPresets" hidden></div>
    <h4>${t(lang, 'presets')}</h4>
    ${PRIMARY_SHITTAH_PRESETS.map((root) => {
      const rootText = localizeShittahPreset(lang, root);
      const children = subShittahPresetsOf(root.id);
      return `
    <div class="shittah-preset-tree" data-root-preset="${root.id}">
      <button type="button" class="choice choice-primary" data-preset="${root.id}" aria-pressed="false">
        <strong>${say(lang, rootText.name)}</strong>
        <span>${say(lang, rootText.summary)}</span>
        <cite>${rootText.citations.map((c) => say(lang, c)).join(' · ')}</cite>
      </button>${children.length ? `
      <details class="shittah-sub-group" open>
        <summary>
          <span class="shittah-sub-label">${subLabel}</span>
          <span class="shittah-zone-count shittah-sub-count" dir="ltr">${children.length}</span>
        </summary>
        <div class="shittah-sub-list" role="group" aria-label="${subLabel}">${children.map((child) => {
          const childText = localizeShittahPreset(lang, child);
          return `
          <button type="button" class="choice choice-sub" data-preset="${child.id}" data-parent-preset="${root.id}" aria-pressed="false">
            <strong>${say(lang, childText.name)}</strong>
            <span>${say(lang, childText.summary)}</span>
            <cite>${childText.citations.map((c) => say(lang, c)).join(' · ')}</cite>
          </button>`;
        }).join('')}
        </div>
      </details>` : ''}
    </div>`;
    }).join('')}
  </div>
  <div data-ref="shittahGroups" data-shittos-pane="granular"></div>`;
};

/** The controls that change the era in view grouped into collapsible architectural zones, and below them, folded away, those of the other eras grouped by zone. The choice itself is marked by hud.ts, with aria-pressed. Empty until `ensureShittos()` has loaded the controls. */
export function shittosGroups(lang: Lang, era: TempleEraId, othersOpen: boolean): string {
  const loaded = getLoadedShittos();
  if (!loaded) return '';
  const { SHITTAH_CONTROLS, SHITTAH_ZONES } = loaded;
  // What belongs to this era alone comes before what every era shares within each zone.
  const here = SHITTAH_CONTROLS.filter(({ key }) => readingShownIn(key, era))
    .sort((a, b) => readingEras(a.key).length - readingEras(b.key).length);
  const others = SHITTAH_CONTROLS.filter(({ key }) => !readingShownIn(key, era));
  const heading = t(lang, 'shittosRelevant', t(lang, `shittosFor_${era}`), here.length);
  let zoneIdx = 0;
  const zoneBranches = SHITTAH_ZONES.map((zone) => {
    const controls = here.filter((c) => c.zone === zone.id);
    if (!controls.length) return '';
    const zText = localizeShittahZone(lang, zone);
    const isOpen = zoneIdx++ === 0;
    return `
    <details class="shittah-zone" data-shittah-zone="${zone.id}"${isOpen ? ' open' : ''}>
      <summary>
        <span class="shittah-zone-head">
          <span class="shittah-zone-title">${escapeHtml(zText.title)}</span>
          <span class="shittah-zone-sub">${escapeHtml(zText.subtitle)}</span>
        </span>
        <span class="shittah-zone-count" aria-label="${controls.length}">${controls.length}</span>
      </summary>
      <div class="shittah-zone-body">
        ${controls.map((control) => disputeCard(control, lang, false)).join('')}
      </div>
    </details>`;
  }).join('');
  const otherZoneGroups = SHITTAH_ZONES.map((zone) => {
    const controls = others.filter((c) => c.zone === zone.id);
    if (!controls.length) return '';
    return `
      <div class="shittah-other-zone">
        <h5 class="shittah-other-zone-title">
          <span>${escapeHtml(localizeShittahZone(lang, zone).title)}</span>
          <span class="shittah-zone-count">${controls.length}</span>
        </h5>
        ${controls.map((control) => disputeCard(control, lang, true)).join('')}
      </div>`;
  }).join('');
  return `
  <section class="shittos-here" data-era-group="${era}" aria-label="${escapeHtml(heading)}">
    <div class="src-section-head shittos-here-head">
      <h4>${escapeHtml(heading)}</h4>
      <div class="shittos-here-actions">
        <button type="button" class="src-expand" data-shittah-expand-all aria-expanded="true">${escapeHtml(t(lang, 'shittahCollapseAll'))}</button>
        <button type="button" class="src-expand" data-shittah-reset>${t(lang, 'resetDefaults')}</button>
      </div>
    </div>
    ${zoneBranches}
  </section>${others.length ? `
  <details class="src-sub shittos-others" data-shittos-others${othersOpen ? ' open' : ''}>
    <summary><span class="src-sub-label">${escapeHtml(t(lang, 'shittosOthers', others.length))}</span></summary>
    <div class="shittos-others-body">
      ${otherZoneGroups}
    </div>
  </details>` : ''}`;
}

// ---------------------------------------------------------------------------
// Six eras
// ---------------------------------------------------------------------------

const ERA_FACTS: readonly (keyof EraText & string)[] = ['footprint', 'sanctuarySize', 'altarSize', 'laver', 'aronStatus', 'courtyardLayout'];

export const erasPanel = (lang: Lang, amahStandard: AmahStandardId = 'rav_chaim_naeh'): string => `
  <header class="panel-head">
    <h3>${t(lang, 'erasTitle')}</h3>
    <p>${t(lang, 'erasNote')}</p>
  </header>
  <div class="era-cards">${TEMPLE_ERAS.map((era) => `
    <button type="button" class="choice" data-era="${era.id}" aria-pressed="false">
      <strong>${say(lang, localizeEraName(lang, era))}</strong>
      <span>${say(lang, localizeEraSubtitle(lang, era))}</span>
    </button>`).join('')}
  </div>
  <div data-ref="eraDetail" data-amah="${amahStandard}"></div>
  <section>
    <div class="src-section-head">
      <h4>${t(lang, 'comparison')} <span data-ref="comparisonCount"></span></h4>
      <button type="button" class="src-expand era-widen" data-widen>${t(lang, 'widen')}</button>
    </div>
    <div class="era-matrix" data-ref="eraMatrix" tabindex="0" role="region" aria-label="${t(lang, 'comparison')}"></div>
  </section>`;

/**
 * The side-by-side table of the six eras. Its rows are in `erasProse.ts`, which the Sources drawer loads when the table is first shown,
 * so the table is drawn into the region of `erasPanel` and not as part of it.
 */
export const comparisonTable = (lang: Lang, rows: readonly ComparisonRow[]): string => {
  const eff = baseLang(lang);
  const locRows = getLocaleContent(lang)?.eraComparison;
  return `
      <table>
        <thead><tr><th scope="col">${t(lang, 'topic')}</th>${TEMPLE_ERAS.map((era) => `<th scope="col" data-column="${era.id}">${say(lang, localizeEraName(lang, era))}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((row) => {
          const locRow = locRows?.[row.key];
          return `
          <tr>
            <th scope="row">${say(lang, locRow?.label ?? (eff === 'he' ? row.heLabel : row.enLabel))}<small>${say(lang, locRow?.source ?? row.source[eff])}</small></th>
            ${TEMPLE_ERAS.map(({ id }) => `<td data-column="${id}">${say(lang, locRow?.values[id] ?? row.values[id][eff])}</td>`).join('')}
          </tr>`;
        }).join('')}
        </tbody>
      </table>`;
};

export function eraDetail(id: TempleEraId, lang: Lang, amahStandard: AmahStandardId = 'rav_chaim_naeh'): string {
  const eff = baseLang(lang);
  const era = TEMPLE_ERA_MAP[id];
  const baseText = era[eff];
  const locEra = getLocaleEra(lang, id);
  const text = locEra ? { ...baseText, ...locEra } : baseText;
  return `
    <p class="era-period">${say(lang, text.period)}</p>
    <p class="src-summary">${say(lang, text.summary)}</p>
    <h4>${t(lang, 'highlights')}</h4>
    <div class="src-pills">${era.highlights.map((h) => {
      const locHl = locEra?.highlights[h.id];
      return `<button type="button" data-highlight="${h.id}" title="${escapeHtml(locHl?.detail ?? h[eff].detail)}">${say(lang, locHl?.label ?? h[eff].label)}</button>`;
    }).join('')}</div>
    <details class="src-sub">
      <summary><span class="src-sub-label">${t(lang, 'measures')}</span></summary>
      <dl class="era-facts">${ERA_FACTS.map((key) => `<dt>${t(lang, key)}</dt><dd>${say(lang, formatHalachicMetric(text[key] as string, amahStandard))}</dd>`).join('')}</dl>
    </details>
    <details class="src-sub">
      <summary><span class="src-sub-label">${t(lang, 'primarySources')}</span></summary>
      ${citations(baseText.citations, lang)}
    </details>`;
}

// ---------------------------------------------------------------------------
// The Avodah
// ---------------------------------------------------------------------------

/** Both sequences, as the service was in that era. */
export const avodahPanel = (lang: Lang, era: TempleEraId, { getSequenceForEra }: SequenceLibrary): string => {
  const eff = baseLang(lang);
  return `
  <header class="panel-head">
    <h3>${t(lang, 'avodahTitle')}</h3>
    <p>${t(lang, 'avodahNote')}</p>
  </header>
  ${SEQUENCE_IDS.map((id) => {
    const sequence = getSequenceForEra(id, era);
    const text = sequence[eff];
    return `
  <section class="sequence">
    <h4>${say(lang, text.title)}</h4>
    <p class="sequence-sub">${say(lang, text.subtitle)}</p>
    <p class="src-summary">${say(lang, text.overview)}</p>
    <button type="button" class="hud-button hud-button-gold src-fly" data-sequence="${id}">${t(lang, 'startSequence')}</button>
    <ol>${sequence.stages.map((stage, i) => `
      <li><button type="button" data-sequence="${id}" data-stage="${i}"><span>${i + 1}</span>${say(lang, stage[eff].title)}</button></li>`).join('')}
    </ol>
  </section>`;
  }).join('')}`;
};

/** The words of one stage, for the card over the scene. */
export function stageBody(
  stage: SequenceStage,
  lang: Lang,
  guide?: AvodahStageGuide | null,
  shittah?: Readonly<ShittahOptions>,
  guideId?: string,
): string {
  const eff = baseLang(lang);
  const baseText = stage[eff];
  const locAv = getLocaleAvodah(lang);
  const locEv = getLocaleEvents(lang);
  const locStage = guideId
    ? locAv?.sequences[guideId]?.stages[stage.id] ?? locEv?.[guideId]?.stages[stage.id]
    : undefined;
  const locRashiAlt = guideId === 'yom_kippur' && shittah?.yomKippurMusafOrder === 'r_eliezer_afternoon'
    ? locAv?.sequences[guideId]?.stages[stage.id]?.rashiAlt
    : undefined;
  const text = locStage
    ? {
        ...baseText,
        title: locRashiAlt?.title ?? locStage.title,
        subtitle: locRashiAlt?.subtitle ?? locStage.subtitle,
        garmentBadge: locStage.garmentBadge ?? baseText.garmentBadge,
        narration: locRashiAlt?.narration ?? locStage.narration,
      }
    : baseText;
  const locGuide = guideId ? locAv?.guides[guideId]?.[stage.id] : undefined;
  const factsHtml = guide ? `
    <dl class="stage-facts">
      <div><dt>${escapeHtml(t(lang, 'stageFactsWho'))}</dt><dd>${escapeHtml(locGuide?.facts.who ?? guide.facts.who[eff])}</dd></div>
      <div><dt>${escapeHtml(t(lang, 'stageFactsWhere'))}</dt><dd>${escapeHtml(locGuide?.facts.where ?? guide.facts.where[eff])}</dd></div>
      <div><dt>${escapeHtml(t(lang, 'stageFactsRule'))}</dt><dd>${escapeHtml(locGuide?.facts.rule ?? guide.facts.rule[eff])}</dd></div>
    </dl>` : '';
  const stepsHtml = guide && guide.steps.length ? `
    <div class="stage-steps">
      <h3>${escapeHtml(t(lang, 'stageStepsTitle'))}</h3>
      <ol>${guide.steps.map((s, idx) => `<li>${escapeHtml(locGuide?.steps[idx] ?? s[eff])}</li>`).join('')}</ol>
    </div>` : '';
  const shittosHtml = guide?.shittos?.length ? `
    <div class="stage-shittos">
      <h3>${escapeHtml(t(lang, 'stageShittosTitle'))}</h3>
      ${guide.shittos.map((note, idx) => {
        const noteText = locGuide?.shittos?.[idx] ?? note[eff];
        const ctrl = note.shittahKey ? getLoadedShittos()?.SHITTAH_CONTROLS.find((c) => c.key === note.shittahKey) : undefined;
        if (!ctrl || !shittah) return `<p class="stage-shittah-note">${escapeHtml(noteText)}</p>`;
        const loc = localizeShittahControl(lang, ctrl);
        return `
        <div class="stage-shittah-row">
          <p class="stage-shittah-note">${escapeHtml(noteText)}</p>
          <div class="stage-shittah-pills" role="group" aria-label="${escapeHtml(loc.title)}">
            ${ctrl.values.map((val, oIdx) => {
              const label = loc.options[oIdx]?.label ?? String(val);
              const active = shittah[ctrl.key] === val;
              return `<button type="button" data-stage-shittah="${ctrl.key}" data-stage-option="${oIdx}" aria-pressed="${active}">${escapeHtml(label)}</button>`;
            }).join('')}
          </div>
        </div>`;
      }).join('')}
    </div>` : '';
  return `
    <h2 tabindex="-1">${say(lang, text.title)}</h2>
    <p class="stage-sub">${say(lang, text.subtitle)}${text.garmentBadge ? `
      <span class="stage-garment" data-garments="${stage.sceneState.kohenGadolGarments}">${say(lang, text.garmentBadge)}</span>` : ''}</p>${factsHtml}${stepsHtml}
    <p class="stage-narration">${say(lang, text.narration)}</p>${shittosHtml}
    <ul class="stage-citations">${baseText.citations.map((c) => `
      <li><b>${say(lang, c.work)}</b> <span class="src-ref">${reference(lang, c.ref)}</span> <span>${say(lang, c.note)}</span></li>`).join('')}
    </ul>`;
}
