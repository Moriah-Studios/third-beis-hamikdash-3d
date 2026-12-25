/**
 * The festivals and national gatherings of the Beis HaMikdash, as guided sequences for all seven eras.
 *
 * `FestivalStage` extends `SequenceStage`, so the stage player and the reader that already show the
 * Avodah can show these too. Two fields are new: `stagingProps` names the set pieces that
 * `builders/festivalStaging.ts` shows, and `audioCue` names the sound of the stage.
 *
 * Positions are in amos. `FESTIVAL_SITES` holds the places of each era. The cameras below and the
 * builder both read it, so a camera always points at the set piece it was written for.
 *
 * Most of these ceremonies are described by the Mishnah, for the Second Temple. Where a source places
 * one in another era, `eraNote` quotes it. Where none does, `eraNote` and the narration say so.
 * Where the sources give no measurement, the note of the citation says that the model chose one.
 */
import { LOWER_BASIN_WATER, SHILOACH_INLET, SHILOACH_POOL } from './shiloachPool'
import { AMAH, MENORAH, MOUNTAIN_PYRE, SHULCHAN, type Vec3 } from './dimensions'
import { ERA_LAYOUT, type TempleEraId } from './eras'
import type { SequenceSceneState, SequenceStage } from './sequences'
import type { TorahCitation } from './sources'

export {
  FESTIVAL_STAGED_ERAS,
  FESTIVAL_PREFERRED_ERA,
  isFestivalStagedInEra,
  preferredEraForFestival,
} from './sequencesMeta'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type FestivalEventId =
  | 'sukkos'
  | 'pesach'
  | 'shavuos'
  | 'hakhel'
  | 'yovel'
  | 'rosh_chodesh'
  | 'parah_adumah'
  | 'shabbos_lechem'
  | 'kiddush_hachodesh'
  | 'korban_haomer'
  | 'rosh_hashanah'
  | 'chanukas_habayis'
  | 'tu_bav_eitzim'
  | 'chanukah_kislev'
  | 'shalosh_regalim'
  | 'pesach_sheni'
  | 'shemini_atzeres'
  | 'maamad_taanis'
  | 'taharas_hametzora'
  | 'tiglachas_hanazir'
  | 'seder_hasotah'
  | 'shekalim_lishkah'
  | 'sacred_craftsmen'
  | 'kohen_gadol_investiture'
  | 'sanhedrin_urim'
  | 'mechusrei_kapparah'
  | 'nesachim_chosamos'
  | 'arachin_bedek_habayis'

/** The set pieces. Each belongs to one event, and a stage shows the ones that it lists. */
export type EventStagingKey =
  // Sukkos
  | 'sukkos_lampstands' // golden lampstands, ladders and the young Kohanim who fill them
  | 'sukkos_dancers' // the men who dance, with torches in the air
  | 'sukkos_musicians' // Levi'im with their instruments
  | 'sukkos_trumpeters' // the two Kohanim, at the gate that leads out to the east
  | 'sukkos_shiloach' // the pool, the Kohen with the golden flask and the people who go up with it
  | 'sukkos_water_gate' // two trumpets at the Water Gate
  | 'sukkos_altar' // the two silver Sefalim and the willows round the altar
  | 'sukkos_sefalim' // the two silver Sefalim alone, without the willows
  | 'sukkos_barrel' // the golden barrel of Shabbos on its stone stand, and the Kohen who fills the flask from it
  | 'sukkos_libation' // the Kohen with the golden flask, the water and the wine
  | 'sukkos_circuit' // Kohanim who circle the altar with lulavim
  // Pesach
  | 'pesach_crowd' // the people and their lambs
  | 'pesach_mizrakim' // rows of Kohanim who pass gold and silver bowls
  | 'pesach_levites' // Hallel with the flute, and the trumpets
  | 'pesach_maklos' // staves across two shoulders
  | 'pesach_washing' // water over the floor of the Azarah
  // Shavuos
  | 'shavuos_bikkurim' // the ox, the flute and the pilgrims with their baskets
  | 'shavuos_waving' // a basket waved at the altar, and the baskets already set down
  | 'shavuos_loaves' // Shtei HaLechem on a golden tray
  | 'shavuos_lambs' // the two lambs of peace offering
  // Hakhel
  | 'hakhel_bimah' // the wooden platform with its chair and reading desk
  | 'hakhel_people' // men, women and children round it
  | 'hakhel_scroll' // the Sefer Torah on its way to the king, and the five men who take it in turn
  | 'hakhel_king' // the king reads
  // Yovel
  | 'yovel_sanhedrin' // seventy-one elders in half a circle
  | 'yovel_shofar' // the shofar, the man who blows it and the rings of sound near it
  | 'yovel_freedom' // servants with crowns on their heads
  | 'yovel_echo' // rings of sound across the land
  // Rosh Chodesh
  | 'night_torches' // the twenty-four posts
  | 'night_officer' // Ish Har HaBayis with torches before him
  | 'night_hearth' // the fire of Beis HaMoked in the Second Temple; by the watch outside the holy court in the other eras
  | 'night_inspection' // two groups of Kohanim before dawn
  | 'rosh_chodesh_trumpets' // trumpets and song over the Musaf
  | 'birkas_kohanim' // Kohanim with their hands raised
  | 'bowing_people' // the people in the Azarah
  // Parah Adumah
  | 'parah_causeway' // arches above arches, across the valley
  | 'parah_procession' // the heifer on its way out, and all who go with it
  | 'parah_pyre' // the pile of wood, the heifer on it, and the elders who stand by
  | 'parah_kohen' // the Kohen who faces the Heichal and sprinkles seven times
  | 'parah_sightline' // the line from his eyes to the doorway
  | 'parah_fire' // the fire, and the Kohen who throws cedar, hyssop and crimson wool into it
  | 'parah_ashes' // the ashes in three jars
  // Shabbos
  | 'shabbos_watches' // the watch that leaves and the watch that comes
  | 'lechem_exchange' // eight Kohanim at the Shulchan, and the loaves that move
  | 'lechem_bazichim' // the two bowls of frankincense at the fire
  | 'lechem_shares' // each watch shares six loaves
  | 'shabbos_choir' // Levi'im and trumpets over the Musaf
  // Kiddush HaChodesh
  | 'moon_witnesses' // three judges, the witnesses, the pictures of the moon and the meal
  | 'moon_mekudash' // the head of Beis Din, and the people who answer him
  | 'beacon_man' // the man on Har HaMishchah with the burning pole
  | 'beacon_chain' // fires on the mountains, and the torches of the exile
  // Korban HaOmer
  | 'omer_field' // barley, in part tied in bundles and in part cut
  | 'omer_reapers' // three reapers with sickles and baskets, and the crowd with torches
  | 'omer_parching' // the pipe over the fire, the mill and the thirteen sieves
  | 'omer_waving' // the Kohen who waves the Omer
  | 'omer_new_grain' // flour, parched grain and new bread
  // Rosh Hashanah
  | 'rh_blowers' // the shofar between two trumpets, and the rings of their sound
  | 'rh_musaf' // the offerings of the day and the Levi'im
  | 'rh_people' // the full courts
  // Chanukas HaBayis
  | 'dedication_procession' // the wagons, the Aron, the vessels or the offerings, by era
  | 'dedication_cloud' // the cloud in the doorway, where the sources tell of one
  | 'dedication_singers' // Kohanim with trumpets and Levi'im, before the House
  | 'dedication_fire' // the fire on the altar
  | 'dedication_people' // the people who see it and fall on their faces
  | 'dedication_feast' // the joy of the whole nation
  // Tu B'Av
  | 'wood_procession' // families with bundles of wood
  | 'wood_chamber' // Kohanim who look for worms in the wood
  | 'wood_altar' // the new pile on the altar
  // Chanukah
  | 'chanukah_stones' // the old stones are carried away, and the new altar is whitewashed
  | 'chanukah_cruse' // one sealed cruse, and the lampstand made of spits
  | 'chanukah_lamps' // the seven lamps and the Kohen who lights them
  | 'chanukah_hallel' // Levi'im and people who give thanks
  // Shalosh Regalim
  | 'regalim_pilgrims' // the people who come up for the festival, in the Azarah, at `meeting`
  | 'regalim_reiyah_offerings' // their offerings, north of the altar, at `staves`
  | 'regalim_shulchan_display' // Kohanim lift the Shulchan with its loaves before the doorway, at `blessing`
  | 'regalim_keilim_immersion' // the vessels are immersed after the festival, at `basket`
  // Pesach Sheni
  | 'psheni_pilgrims' // a small group with its lambs, at `loaves`
  | 'psheni_slaughter' // a short row of Kohanim with bowls, at the end of `bowlRow`
  | 'psheni_hearth' // the roast lamb, matzah and maror, and those who eat, at `ox`
  // Shemini Atzeres
  | 'shatzeres_twentyfour_watches' // a man from each watch, in half a circle east of the altar
  | 'shatzeres_single_bull' // one bull and one ram, where the offerings of the pilgrims stand
  | 'shatzeres_geshem_assembly' // people at `meeting` and Kohanim at `blessing` who pray for rain
  // The Ma'amad and the public fast
  | 'maamad_delegates' // the men of the Ma'amad, at `meeting`
  | 'maamad_fast_horn' // the shofar and the two trumpets of a fast, at `duchan`
  | 'maamad_prayer_ark' // the Teivah with ashes on it, on the east, at `ox`
  // Taharas HaMetzora
  | 'metzora_birds_basin' // the earthen bowl, cedar, hyssop and crimson wool, and the bird that flies free, at `field`
  | 'metzora_mikveh_chamber' // the immersion in Lishkas HaMetzora'im, at `immersion`
  | 'metzora_asham_wave' // the live lamb and the log of oil are waved, at `loaves`
  | 'metzora_nikanor_threshold' // the metzora in the gate and the Kohanim inside it, at `threshold`
  | 'metzora_oil_sprinkle' // seven sprinklings toward Kodesh HaKodashim, at `loaves`
  | 'metzora_restored_crowd' // the welcome inside the court, at `meeting`
  // Tiglachas HaNazir
  | 'nazir_animals_basket' // the three animals and the twenty loaves, at `staves`
  | 'nazir_cauldron_hearth' // the pot of the Shelamim over its fire, at `cauldron`
  | 'nazir_shearing' // the shaving, and the hair that goes under the pot, at `cauldron`
  | 'nazir_tenufah_hands' // the foreleg and two loaves, with hands beneath hands, at `loaves`
  | 'nazir_restored_joy' // the Nazir after the vow, at `meeting`
  // Seder HaSotah
  | 'sotah_gazis_court' // the Great Sanhedrin, at `sanhedrin`
  | 'sotah_nikanor_place' // the place before Hashem in the eastern gate, at `threshold`
  | 'sotah_water_earth' // the vessel of water, and the tile with a ring in the floor of the Heichal, at `heichalTile`
  | 'sotah_scroll_vessel' // the parchment and the earthen vessel, inside `threshold`
  | 'sotah_barley_offering' // the basket and the Tenufah, at `loaves`
  | 'sotah_blessing_peace' // husband and wife in peace, at `ox`
  // The half-shekel and its chamber
  | 'shekalim_adar_proclaim' // the call of 1 Adar, at `ox`
  | 'shekalim_tables_open' // the tables of the money changers, at `gathering`
  | 'shekalim_vault_entry' // the one who enters the chamber, with no fold, pocket or shoe, at `meeting`
  | 'shekalim_three_baskets' // three baskets marked Alef, Beis and Gimmel, and leather mats over the coins, at `meeting`
  | 'shekalim_thirteen_shofaros' // thirteen chests, narrow at the mouth and wide below, at `shofaros`
  // The craftsmen of the Mikdash
  | 'crafts_pitum_spices' // the eleven spices and the scales of Beis Avtinas, at `waterGate`
  | 'crafts_mortar_hadek' // the bronze mortar, and the smoke that rises straight, at `waterGate`
  | 'crafts_garmu_molds' // the three molds, the oven and the twelve loaves, at `woodStore`
  | 'crafts_chavitin_griddle' // the Chavitin on the flat pan, at `chavitin`
  | 'crafts_pinchas_garments' // the ninety-six places for garments and the chest of the Kohen Gadol, at `pinchas`
  // A new Kohen Gadol
  | 'kg_vestments_pinchas' // he puts on the eight garments, at `pinchas`
  | 'kg_anointing_or_merubeh' // Shemen HaMishchah, or in the Second Temple the eight garments alone, at `loaves`
  | 'kg_minchas_chinuch' // his meal offering at the south-western corner of the altar, at `basket`
  | 'kg_par_miluim_blessing' // the bull and rams of the Miluim, and Birkas Kohanim, at `blessing`
  // The Sanhedrin and the Urim VeTumim
  | 'sanhedrin_lineage_court' // seventy-one elders who examine the Kohanim, at `sanhedrin`
  | 'sanhedrin_white_feast' // the Kohen in white and the festive day, at `meeting`
  | 'urim_king_question' // the king asks, and the Kohen Gadol faces the Shechinah, at `blessing`
  | 'urim_choshen_letters' // the letters of the twelve stones, at `blessing`. They give no answer in the Second Temple
  // Mechusrei Kapparah & Korban Oleh VeYored
  | 'mk_yoledes_gate' // new mother outside eastern gate with lamb & dove pair, Kohen inside
  | 'mk_zav_doves' // Zav/Zavah purified with two doves (SW Chatas & SE Olah markers)
  | 'mk_oleh_veyored_tiers' // 3-tier sliding scale table: ewe lamb, two birds, Minchas Chotei flour (no oil/levonah)
  | 'mk_kinnim_shofaros' // Shofaros #3 & #4 bird chests, dove cage, Pesachyah & Kohen carrying pair
  // Minchas Nesachim, Chosamos & Hotza'as HaDeshen
  | 'nc_seal_table' // Yochanan's stamped seal desk (Egel, Zachar, Gedi, Chotei / 5th Ben Azzai seal)
  | 'nc_measures_chamber' // Lishkas HaShemanim calibrated dry & liquid vessels (Hin & Issaron)
  | 'nc_libation_pouring' // wine libation stream into eastern silver Sefel & Minchas Nesachim tray
  | 'nc_tapuach_whitewash' // Tapuach ash removal in worn linen & linen-cloth altar whitewashing
  // Arachin, Hekdesh & Bedek HaBayis
  | 'ab_valuation_desk' // Arachin valuation table, scroll, weights & Heseig Yad petitioner
  | 'ab_ten_judges' // 10-judge appraisal court (9 elders + 1 Kohen) with Chomesh coins
  | 'ab_secret_chambers' // Lishkas Chasha'im anonymous screen & Lishkas HaKeilim sorting desk
  | 'ab_devir_boxes' // enclosed 3-sided cedar Teivah repair box lowered from upper Lulin

/** The main sound of a stage. */
export type FestivalAudioCue =
  | 'instruments' // harps, lyres, cymbals and flutes together
  | 'trumpets' // tekiah, teruah, tekiah
  | 'water'
  | 'levite_song'
  | 'flute'
  | 'crowd'
  | 'reading' // one voice in a silent court
  | 'shofar'
  | 'night_fire' // torches and a hearth
  | 'pyre'
  | 'wind'
  | 'fast_trumpets' // a public fast: the trumpets sound long and the shofar short
  | 'mortar_rhythm' // rhythmic bronze-mortar pounding of Pitum HaKetores, “Hadek heitev”, Kerisos 6b

/** What the sources say about this event in the chosen era. */
export type FestivalPractice =
  | 'recorded' // a source places it in this era
  | 'commanded' // the mitzvah had been given, but no source describes the event in this era
  | 'not_practised' // it did not take place, and the scene is shown for teaching
  | 'awaited' // for the Third Temple

type StageText = SequenceStage['en']

export interface FestivalStage extends SequenceStage {
  stagingProps: readonly EventStagingKey[]
  audioCue: FestivalAudioCue
}

export interface FestivalEventText {
  title: string
  subtitle: string
  /** The date, for a badge. */
  badge: string
  overview: string
  /** What is known about this event in this era. Show it beside the overview. */
  eraNote: string
  /** The sources of `eraNote`. */
  citations: readonly TorahCitation[]
}

export interface FestivalEventSpec {
  id: FestivalEventId
  era: TempleEraId
  practice: FestivalPractice
  en: FestivalEventText
  he: FestivalEventText
  stages: readonly FestivalStage[]
}

// ---------------------------------------------------------------------------
// The places of each era
// ---------------------------------------------------------------------------

export interface FestivalAltar {
  /** Centre of the altar, on the floor of its court. */
  center: Vec3
  /** Half the width of the top, and the height of the top above the zero level. */
  half: number
  top: number
  /** Half the width at the floor, with the Yesod. */
  foot: number
  /** The ramp on the south: half its width, and the distance of its end from the centre. */
  rampHalf: number
  rampEnd: number
  /** Length of the willows. Eleven amos at an altar of ten, so that an amah bends over the edge. */
  willow: number
}

export interface FestivalSite {
  /** 1 in the great courts. Smaller where the whole court is small. */
  scale: number
  /** Centre of the court where the people gather for Simchas Beis HaSho'evah and for Hakhel. */
  gathering: Vec3
  lampstands: { height: number; at: readonly Vec3[] }
  /** The steps or the open place where the Levi'im play at night. */
  music: Vec3
  /** The two Kohanim with trumpets stop here, inside the gate that leads out to the east. */
  eastGate: Vec3
  altar: FestivalAltar
  /** The rows of Kohanim on Erev Pesach, from the place of slaughter to the altar. */
  bowlRow: { from: Vec3; to: Vec3; places: number; rows: number; gap: number }
  /** Centre of the row of Levi'im who sing over the offerings. */
  duchan: Vec3
  /** Where the Pesach is flayed. */
  staves: Vec3
  /** The ox at the head of the Bikkurim. It walks west. */
  ox: Vec3
  /** The pilgrim and the Kohen, at the south-west corner of the altar. */
  basket: Vec3
  /** The two loaves, east of the altar. */
  loaves: Vec3
  bimah: { center: Vec3; width: number; height: number }
  /** Centre of the half circle of the Sanhedrin. They face north. */
  sanhedrin: Vec3
  /** The man who blows the shofar. He faces north. */
  shofar: Vec3
  /** The servants who go free. */
  freedom: Vec3
  /** The fire that warms the Kohanim on watch. */
  /**
   * The fire of the watch by night. Men sit and sleep only by a fire that burns on Chol: in the outer half of Beis HaMoked (Middos 1:6–8,
   * Tamid 1:1), or outside the court of the Mishkan. There is no sitting in the Azarah (Beis HaBechirah 7:6, 8:8).
   */
  hearth: Vec3
  /** The officer on his round. */
  officer: Vec3
  /** Where the two groups meet before dawn. */
  meeting: Vec3
  /** Centre of the front row of Birkas Kohanim. */
  blessing: Vec3
  /** The pyre of the Parah Adumah, at ground level. */
  pyre: Vec3
  /** Where the Kohen looks: inside the doorway of the Heichal or the Mishkan. */
  doorway: Vec3
  /** The causeway over the valley, from Har HaBayis (x0, y0) to the terrace of the pyre (x1, y1). Null where none is drawn. */
  causeway: { x0: number; y0: number; x1: number; y1: number; z: number } | null
  /** The Shulchan and the Menorah, on the floor of the Heichal. In the First Temple they are those of Moshe, in the middle of their rows. */
  table: Vec3
  menorah: Vec3
  /** The shofar of Rosh Hashanah, before the eastern gate of the Azarah. It looks east. */
  gateSteps: Vec3
  /** The stone stand of the golden barrel of Shabbos, on the court south-west of the altar and west of its ramp. The barrel stands on it. */
  barrel: Vec3
  /** Between the two trumpets at the Water Gate. */
  waterGate: Vec3
  /** Where the Kohen with the golden flask stands at the Shiloach. In the era of the tents: the middle of the pool, at the height of its water. */
  shiloach: Vec3
  /** The barley field, on the ground. */
  field: Vec3
  /** Where the new grain is sold after the Omer. */
  market: Vec3
  /** Where Beis Din hears the witnesses of the new moon. In the era of the tents this is before the gate, because no one sits in the Azarah. */
  beisDin: Vec3
  /** The place of the first beacon, on the top of Har HaMishchah. */
  beacon: Vec3
  /** Where the wood for the altar is checked. */
  woodStore: Vec3
  /** Where oil and wine for Nesachim are measured (Lishkas HaShemanim, south-west corner of Ezras Nashim per Middos 2:5). */
  oilStore: Vec3
  /** The old stones of the altar, on their way to Beis HaMoked. */
  oldStones: Vec3
  /** Where the dedication begins. */
  dedication: Vec3
  /** The middle of the eastern gate of the Azarah. One who lacks atonement stands east of it, and the Kohen west of it. */
  threshold: Vec3
  /** The top of the steps into the pool of Lishkas HaMetzora'im. An open place on the east where no such chamber is known. */
  immersion: Vec3
  /** The pot of Lishkas HaNezirim. An open place on the east where no such chamber is known. */
  cauldron: Vec3
  /** The tile with a ring in the floor of the Heichal, on the right of one who comes in. Sotah 2:2. */
  heichalTile: Vec3
  /** The thirteen chests shaped like a shofar, beside the southern wall of Ezras Nashim. An open place on the east where no such court is known. */
  shofaros: Vec3
  /** Lishkas Pinchas HaMalbish, north of the eastern gate. In Herod’s House its doorway faces south. An open place where the model has no chamber. */
  pinchas: Vec3
  /** Lishkas Osei Chavitin, south of the eastern gate. In Herod’s House its doorway faces north. An open place where the model has no chamber. */
  chavitin: Vec3
}

const { mishkan: M, bayis_rishon: R, bayis_sheni: S, bayis_shlishi: T } = ERA_LAYOUT
const add = (a: readonly number[], x: number, y: number, z: number): Vec3 => [a[0]! + x, a[1]! + y, a[2]! + z]
/** Four corners of a rectangle round a centre. */
const square = (c: Vec3, x: number, z: number): readonly Vec3[] =>
  [add(c, -x, 0, -z), add(c, x, 0, -z), add(c, -x, 0, z), add(c, x, 0, z)]

/** Where the golden barrel of Shabbos stands: west of the ramp, clear of the little ramp to the Yesod, and south of the altar. */
const barrelBeside = ({ center: [x, y, z], rampHalf, foot }: FestivalAltar, tent: boolean): Vec3 =>
  [x - rampHalf - (tent ? 1.8 : 2.4), y, z + foot + (tent ? 2.2 : 3.2)]

const CAUSEWAY_END = { x1: MOUNTAIN_PYRE[0] - 13, y1: MOUNTAIN_PYRE[1] }

const surveyed = (x: number, y: number, z: number): Vec3 => [x / AMAH, y / AMAH, z / AMAH]
/**
 * The real Shiloach. It was surveyed in metres and does not grow with the amah, so these are amos of 48 cm at every length of it.
 * `great` is the lowest of the western steps of the pool of Bayis Sheni, level with the water. `dam` is the walk beside the
 * channel that feeds the earlier pool, behind the dam.
 */
const SHILOACH_PLACES = {
  great: surveyed(SHILOACH_POOL.x0 + 9.85, SHILOACH_POOL.water, 828),
  dam: surveyed(SHILOACH_INLET.x + 1.15, LOWER_BASIN_WATER + 0.14, 840.8),
}
/**
 * Places in the land round Jerusalem. The Shiloach lies in the valley south of Har HaBayis, about 600 metres from the south-western
 * corner. The field is in the valley of Kidron: the Omer comes "from what is near", and no source names this valley. The land
 * of the model is not a map, so the other mountains stand where its ridges are.
 */
const JERUSALEM = {
  shiloach: SHILOACH_PLACES.great, field: [524, -130.2, 25], market: [924, -33, -36], beacon: [1574, 148, -415],
} as const satisfies Partial<Record<keyof FestivalSite, Vec3>>

/** The Mishkan and Shiloh share one plan. The court is 50 amos wide, so every set piece is smaller. */
const tentCourt = (): FestivalSite => {
  const tentFloor = 0.04
  const [ax, , az] = M.altar
  const gate = M.courtyard.x1
  const gathering: Vec3 = [gate - 9, tentFloor, 0]
  const altar: FestivalAltar = { center: [ax, tentFloor, az], half: 2.5, top: 3.05, foot: 2.5, rampHalf: 1.5, rampEnd: 11.5, willow: 4.6 }
  return {
    scale: 0.4,
    gathering,
    lampstands: { height: 8.5, at: square([ax + 3, tentFloor, 0], 10, 15) },
    music: [gate - 9, tentFloor, 0],
    eastGate: [gate - 2.6, tentFloor, 0],
    altar,
    barrel: barrelBeside(altar, true),
    bowlRow: { from: [ax, tentFloor, -13], to: [ax, tentFloor, -4.2], places: 3, rows: 1, gap: 2.6 },
    duchan: [gate - 11, tentFloor, 0],
    staves: [ax - 6, tentFloor, -15],
    ox: [gate + 11, tentFloor, 0],
    basket: [ax - 4.4, tentFloor, 5],
    loaves: [gate - 11, tentFloor, 0],
    bimah: { center: gathering, width: 6, height: 2 },
    sanhedrin: [gate + 18, tentFloor, 12],
    shofar: [gate + 18, tentFloor, 6],
    freedom: [gate + 14, tentFloor, 0],
    hearth: [gate + 10, tentFloor, -13],
    officer: [gate + 8, tentFloor, 6],
    meeting: [gate - 6, tentFloor, 0],
    blessing: [M.tent.x1 + 6.5, tentFloor, 0],
    pyre: [130, tentFloor, 0],
    doorway: [M.tent.x1 + 1.2, 4.6, 0],
    causeway: null,
    // The Shulchan stands in the north and the Menorah in the south, at `vesselsX`, as `buildMishkan` sets them.
    table: [M.vesselsX, tentFloor, M.shulchanZ],
    menorah: [M.vesselsX, tentFloor, M.menorahZ],
    // What lies outside Jerusalem is shown near the court, for teaching.
    gateSteps: [gate + 3.4, tentFloor, 0],
    waterGate: [gate + 3.4, tentFloor, 0],
    shiloach: [gate + 22, tentFloor + 0.9, 15],
    field: [gate + 46, tentFloor, -6],
    market: [gate + 14, tentFloor, 12],
    beisDin: [gate + 18, tentFloor, 8],
    beacon: [gate + 60, tentFloor, 0],
    woodStore: [gate + 18, tentFloor, -12],
    oilStore: [gate + 18, tentFloor, 12],
    oldStones: [ax - 8, tentFloor, -11],
    dedication: [gate + 11, tentFloor, 0],
    threshold: [gate, tentFloor, 0],
    immersion: [gate + 13, tentFloor, -6],
    cauldron: [gate + 11, tentFloor, 0],
    heichalTile: [M.tent.x1 - 4, tentFloor, -2.5],
    shofaros: [gate + 14, tentFloor, 12],
    pinchas: [gate + 10, tentFloor, -10],
    chavitin: [gate + 10, tentFloor, 10],
  }
}

/** Ezra's Temple and the later one share the plan of Maseches Middos, and the same levels. */
const secondTemple = (eastWallX = 278.5, eastWallY = -3.5): FestivalSite => {
  const secondFloor = { nashim: S.levels.nashim + 0.04, court: S.levels.kohanim + 0.04, yisrael: S.levels.yisrael + 0.04 }
  const [ax, , az] = S.altar
  const gathering: Vec3 = [(S.nashim.x0 + S.nashim.x1) / 2, secondFloor.nashim, 0]
  const altar: FestivalAltar = { center: [ax, secondFloor.court, az], half: 14, top: S.altarTopY, foot: 16, rampHalf: 8, rampEnd: 46, willow: 11 }
  return {
    scale: 1,
    gathering,
    lampstands: { height: 50, at: square(gathering, 20, 20) },
    // Heading target only: the middle of the fifteen round steps (x = 28 to 41.5), not the centre of their circle.
    music: [41.5, secondFloor.nashim, 0],
    eastGate: [S.nashim.x1 - 10, secondFloor.nashim, 0],
    altar,
    barrel: barrelBeside(altar, false),
    bowlRow: { from: [ax + 18.6, secondFloor.court, -50], to: [ax + 18.6, secondFloor.court, -18], places: 10, rows: 2, gap: 2.9 },
    duchan: [12.35, S.levels.kohanim - 0.5, 0],
    staves: [ax, secondFloor.court, -42.5],
    ox: [S.nashim.x1 + 24, 0.04, 0],
    // South of the Kiyor at (-35, 16.5) and its washing place at (-35, 19.6).
    basket: [ax - 19.5, secondFloor.court, 25],
    loaves: [ax + 19.6, secondFloor.court, 0],
    bimah: { center: gathering, width: 10, height: 3.5 },
    // The outer half of Lishkas HaGazis, which was not holy ground.
    sanhedrin: [13, S.levels.kohanim + 0.05, S.azarah.halfWidth],
    shofar: [13, S.levels.kohanim + 0.05, S.azarah.halfWidth - 6.5],
    freedom: gathering,
    // Within the outer half of Beis HaMoked, which was Chol: the line runs at z = -67.5 in both Houses.
    hearth: [-80, secondFloor.court, -71.5],
    officer: [-84, secondFloor.court, -50.5],
    meeting: [17.6, secondFloor.yisrael, 0],
    // The top landing of the Ulam flight (x = -51 to -47, top at 22). Later rows stand on the treads below it.
    blessing: [-48.5, S.levels.ulam + 0.04, 0],
    pyre: MOUNTAIN_PYRE,
    doorway: [-70, 27, 0],
    causeway: { x0: eastWallX, y0: eastWallY, ...CAUSEWAY_END, z: 0 },
    ...JERUSALEM,
    table: [-100, S.levels.ulam + 0.08, S.shulchanZ],
    menorah: [-100, S.levels.ulam + 0.08, S.menorahZ],
    // On the highest of the fifteen steps.
    gateSteps: [32.2, 13.5, 0],
    // The gates of the south are drawn on their inner side, so the trumpets stand inside them.
    waterGate: [-20, secondFloor.court, 61.5],
    // Lishkas HaEtzim, in the north-east corner of Ezras Nashim.
    woodStore: [143, secondFloor.nashim, -46],
    // Lishkas HaShemanim (Beis Shemaniya), in the south-west corner of Ezras Nashim.
    oilStore: [S.nashim.x0 + 19, secondFloor.nashim, S.nashim.halfWidth - 31.5],
    beisDin: gathering,
    oldStones: [-35, secondFloor.court, -26],
    dedication: [S.nashim.x1 - 22, secondFloor.nashim, 0],
    threshold: [25, secondFloor.yisrael, 0],
    // North-western and south-eastern corners of Ezras Nashim. The pool and the pots are built by `lishkos` in templeEras.ts.
    immersion: [S.nashim.x0 + 28.3, secondFloor.nashim, -47.5],
    cauldron: [S.nashim.x1 - 29, secondFloor.nashim, 41.5],
    heichalTile: [-78, S.levels.ulam + 0.08, -6],
    shofaros: [80, secondFloor.nashim, 53.5],
    // No chamber is drawn in the House of Ezra. x = 21 keeps the set pieces clear of the wall of the Azarah at x = 25.
    pinchas: [21, secondFloor.yisrael, -18],
    chavitin: [21, secondFloor.yisrael, 18],
  }
}

/** Every place that a camera or a set piece needs, for each era. */
export const FESTIVAL_SITES: Readonly<Record<TempleEraId, FestivalSite>> = {
  mishkan: tentCourt(),
  shiloh: tentCourt(),
  // The hill of Givon falls away east of its summit, so the pyre stands nearer to the court.
  givon: { ...tentCourt(), pyre: [66, 0.04, 0] },
  bayis_rishon: (() => {
    const [ax, , az] = R.altar
    const inner = 0.06
    const outer = 0.03
    // The outer court on the east is 57 amos deep, between the two walls.
    const gathering: Vec3 = [(R.innerCourt.x1 + 3 + R.outerCourt.x1) / 2, outer, 0]
    const altar: FestivalAltar = { center: [ax, inner, az], half: 14, top: 9.05, foot: 14, rampHalf: 5, rampEnd: 44, willow: 15 }
    return {
      scale: 0.85,
      gathering,
      lampstands: { height: R.house.height, at: square(gathering, 14, 18) },
      music: [R.innerCourt.x1 + 6, outer, 0],
      eastGate: [R.outerCourt.x1 - 4, outer, 0],
      altar,
      barrel: barrelBeside(altar, false),
      bowlRow: { from: [ax + 16, inner, -44], to: [ax + 16, inner, -16], places: 10, rows: 2, gap: 2.9 },
      duchan: [19.3, 1.53, 0],
      staves: [ax, inner, -44],
      ox: [R.innerCourt.x1 + 22, outer, 0],
      basket: [ax - 16, inner, 15.5],
      loaves: [ax + 18, inner, 0],
      bimah: { center: gathering, width: 10, height: 3.5 },
      sanhedrin: [gathering[0], outer, 44],
      shofar: [gathering[0], outer, 37.5],
      freedom: gathering,
      // No source tells of a Beis HaMoked here, so the watchmen stand by a fire in the outer court, near the post at its eastern gate.
      hearth: [73, outer, -31.5],
      officer: [76, outer, -21.5],
      meeting: [16.4, inner, 0],
      blessing: [R.pillarX + 4.5, inner, 0],
      pyre: MOUNTAIN_PYRE,
      doorway: [R.house.x1 + 2, 16.5, 0],
      // Flush with the Square approach terrace's axial East parapet opening (x = 134 m = 279.17 amos, y = -3.5 amos).
      causeway: { x0: 278.5, y0: -3.5, ...CAUSEWAY_END, z: 0 },
      ...JERUSALEM,
      shiloach: SHILOACH_PLACES.dam,
      // Moshe's Shulchan and Menorah stand between the ten tables and the ten lamps. Menachos 98b–99a.
      table: [R.vesselsX, 0.08, R.shulchanZ],
      menorah: [R.vesselsX, 0.08, R.menorahZ],
      gateSteps: [R.innerCourt.x1 + 9, outer, 0],
      // No southern gate is known in this era. The trumpets stand before the inner gate on the east.
      waterGate: [R.innerCourt.x1 + 8, outer, 0],
      woodStore: [gathering[0], outer, -50],
      oilStore: [gathering[0], outer, 26],
      beisDin: gathering,
      oldStones: [-31, inner, -20],
      dedication: gathering,
      threshold: [R.innerCourt.x1 + 1.4, outer, 0],
      immersion: [R.innerCourt.x1 + 24, outer, -6],
      cauldron: [R.innerCourt.x1 + 22, outer, 0],
      heichalTile: [-80, 0.08, -5],
      shofaros: [gathering[0], outer, 34],
      pinchas: [R.innerCourt.x1 + 14, outer, -16],
      chavitin: [R.innerCourt.x1 + 14, outer, 16],
    }
  })(),
  // Lishkas HaGazis is not built in the model of this era. Sitting is allowed in Ezras Nashim.
  bayis_sheni_ezra: (() => {
    const site = secondTemple()
    const sanhedrin: Vec3 = [60, site.gathering[1], 44]
    return { ...site, shiloach: SHILOACH_PLACES.dam, sanhedrin, shofar: add(sanhedrin, 0, 0, -6.5), gateSteps: [27.2, 13.54, 0], waterGate: [-14, site.waterGate[1], site.waterGate[2]] }
  })(),
  // Here Beis HaMoked stands with its hearth in the north, and two chambers stand beside the gate of Nikanor.
  bayis_sheni: (() => {
    // Joins flush with Sha'ar Shushan's eastern stone terrace (d = 12 amos -> x ≈ 282.2, y = 0) through its axial opening.
    const site = secondTemple(281.8, 0)
    const [, court] = site.altar.center
    // Both chambers are 17.8 to 24.2 in x on the inside, and the doorway of each is 19 to 23, so x = 21 is the middle.
    const yisrael = site.meeting[1]
    return {
      ...site, hearth: [-80, court, -68.2], meeting: [20, yisrael, 9],
      pinchas: [21, yisrael, -16.5], chavitin: [21, yisrael, 16.5],
    }
  })(),
  bayis_shlishi: (() => {
    const [ax, floor, az] = T.altar
    const gathering: Vec3 = [154, 0, 0]
    const altar: FestivalAltar = { center: [ax, floor, az], half: 14, top: 12.8333, foot: 16, rampHalf: 8, rampEnd: 46, willow: 11 }
    return {
      scale: 1,
      gathering,
      lampstands: { height: 50, at: square(gathering, 22, 24) },
      // Heading target only: the top step of the inner east gate is at x = 108.5.
      music: [108.5, 0, 0],
      // East apron beyond even the wider Ezras Nashim Soreg, inside the gate at x = 200.
      eastGate: [198.5, 0, -1],
      altar,
      barrel: barrelBeside(altar, false),
      bowlRow: { from: [ax + 18.6, floor, -46], to: [ax + 18.6, floor, -18], places: 10, rows: 2, gap: 2.9 },
      duchan: [35, 5.5, 0],
      staves: [ax, floor, -42.5],
      ox: [146, 0, -1.6],
      // At least 4.5 amos from the Kiyor's wash stations (-20.9, 16) and (-24, 19.1), from the stream south of them
      // (z = 22 to 22.5), and clear of the altar's foot.
      basket: [ax - 18, floor, 28],
      loaves: [ax + 23, floor, -3.6],
      // North of the paved way, because the stream runs along its south side.
      bimah: { center: [154, 0, -12], width: 10, height: 3.5 },
      sanhedrin: [140, 0, 46],
      shofar: [140, 0, 39.5],
      freedom: [150, 0, -12],
      // No source tells of a Beis HaMoked here, so the watchmen stand by a fire on Har HaBayis, near the post at its eastern gate.
      hearth: [190, 0, -22.5],
      officer: [193, 0, -12.5],
      meeting: [28, floor, 0],
      // The top landing of the twelve Ulam steps (x = -50 to -46, top at 10). Later rows stand on the treads below it.
      blessing: [-48.95, 10, 0],
      pyre: MOUNTAIN_PYRE,
      doorway: [-70, 20, 0],
      // Aligned axially with the Third Temple's Outer East Gate (z = 0) and seated flush into the Eastern Wall (x = 270).
      // The Yechezkel 47 stream curves south of the gate steps to z ≈ +10.2, clear of the bridge's south parapet (z = +6.6).
      causeway: { x0: 269.6, y0: -3.5, ...CAUSEWAY_END, z: 0 },
      ...JERUSALEM,
      table: [-99, 10, SHULCHAN.position[2]],
      menorah: [-99, 10, MENORAH.position[2]],
      // The stream runs out of the gate on the south of its middle.
      gateSteps: [99.2, floor, -1.4],
      // Below the steps of the inner gate on the south.
      waterGate: [0, 0, 111],
      woodStore: [150, 0, -50],
      oilStore: [146, 0, 32],
      beisDin: [154, 0, -12],
      oldStones: [-24, floor, -24],
      dedication: [ax + 23, floor, -3.6],
      threshold: [50, floor, -2],
      immersion: [148, 0, -7.6],
      cauldron: [146, 0, -1.6],
      heichalTile: [-78, 10, -6],
      shofaros: [154, 0, 52],
      pinchas: [106, 0, -24],
      chavitin: [106, 0, 24],
    }
  })(),
}

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

/** The same words in English and in Hebrew. */
type Both = readonly [en: string, he: string]

/** The name of each work. */
const BOOKS = {
  shmos: ['Shmos', 'שמות'],
  vayikra: ['Vayikra', 'ויקרא'],
  bamidbar: ['Bamidbar', 'במדבר'],
  devarim: ['Devarim', 'דברים'],
  yehoshua: ['Yehoshua', 'יהושע'],
  shoftim: ['Shoftim', 'שופטים'],
  shmuel1: ['Shmuel I', 'שמואל א׳'],
  melachim1: ['Melachim I', 'מלכים א׳'],
  melachim2: ['Melachim II', 'מלכים ב׳'],
  yeshayahu: ['Yeshayahu', 'ישעיהו'],
  yechezkel: ['Yechezkel', 'יחזקאל'],
  chaggai: ['Chaggai', 'חגי'],
  amos: ['Amos', 'עמוס'],
  zecharyah: ['Zecharyah', 'זכריה'],
  tehillim: ['Tehillim', 'תהלים'],
  ezra: ['Ezra', 'עזרא'],
  nechemyah: ['Nechemyah', 'נחמיה'],
  divrei1: ['Divrei HaYamim I', 'דברי הימים א׳'],
  divrei2: ['Divrei HaYamim II', 'דברי הימים ב׳'],
  rashiVayikra: ['Rashi, Vayikra', 'רש״י ויקרא'],
  rashiBamidbar: ['Rashi, Bamidbar', 'רש״י במדבר'],
  rashiYoma: ['Rashi, Yoma', 'רש״י יומא'],
  rambanShmos: ['Ramban, Shmos', 'רמב״ן שמות'],
  sifriDevarim: ['Sifri, Devarim', 'ספרי דברים'],
  mBikkurim: ['Mishnah Bikkurim', 'משנה ביכורים'],
  mPesachim: ['Mishnah Pesachim', 'משנה פסחים'],
  mShekalim: ['Mishnah Shekalim', 'משנה שקלים'],
  mSukkah: ['Mishnah Sukkah', 'משנה סוכה'],
  mRoshHashanah: ['Mishnah Rosh Hashanah', 'משנה ראש השנה'],
  mTaanis: ['Mishnah Taanis', 'משנה תענית'],
  mYoma: ['Mishnah Yoma', 'משנה יומא'],
  mChagigah: ['Mishnah Chagigah', 'משנה חגיגה'],
  mSotah: ['Mishnah Sotah', 'משנה סוטה'],
  mNazir: ['Mishnah Nazir', 'משנה נזיר'],
  mSanhedrin: ['Mishnah Sanhedrin', 'משנה סנהדרין'],
  mHorayos: ['Mishnah Horayos', 'משנה הוריות'],
  mMenachos: ['Mishnah Menachos', 'משנה מנחות'],
  mArachin: ['Mishnah Arachin', 'משנה ערכין'],
  mTamid: ['Mishnah Tamid', 'משנה תמיד'],
  mKerisos: ['Mishnah Kerisos', 'משנה כריתות'],
  mMiddos: ['Mishnah Middos', 'משנה מידות'],
  mKinnim: ['Mishnah Kinnim', 'משנה קינים'],
  mParah: ['Mishnah Parah', 'משנה פרה'],
  mKeilim: ['Mishnah Keilim', 'משנה כלים'],
  mNegaim: ['Mishnah Negaim', 'משנה נגעים'],
  bBerachos: ['Bavli Berachos', 'בבלי ברכות'],
  bShabbos: ['Bavli Shabbos', 'בבלי שבת'],
  bPesachim: ['Bavli Pesachim', 'בבלי פסחים'],
  bYoma: ['Bavli Yoma', 'בבלי יומא'],
  bSukkah: ['Bavli Sukkah', 'בבלי סוכה'],
  bRoshHashanah: ['Bavli Rosh Hashanah', 'בבלי ראש השנה'],
  bTaanis: ['Bavli Taanis', 'בבלי תענית'],
  bMegillah: ['Bavli Megillah', 'בבלי מגילה'],
  bChagigah: ['Bavli Chagigah', 'בבלי חגיגה'],
  bSotah: ['Bavli Sotah', 'בבלי סוטה'],
  bNazir: ['Bavli Nazir', 'בבלי נזיר'],
  bKiddushin: ['Bavli Kiddushin', 'בבלי קידושין'],
  bBavaKamma: ['Bavli Bava Kamma', 'בבלי בבא קמא'],
  bBavaBasra: ['Bavli Bava Basra', 'בבלי בבא בתרא'],
  bAvodahZarah: ['Bavli Avodah Zarah', 'בבלי עבודה זרה'],
  bHorayos: ['Bavli Horayos', 'בבלי הוריות'],
  bZevachim: ['Bavli Zevachim', 'בבלי זבחים'],
  bMenachos: ['Bavli Menachos', 'בבלי מנחות'],
  bArachin: ['Bavli Arachin', 'בבלי ערכין'],
  bKerisos: ['Bavli Kerisos', 'בבלי כריתות'],
  ySukkah: ['Yerushalmi Sukkah', 'ירושלמי סוכה'],
  tefillah: ['Rambam, Hilchos Tefillah UNesias Kapayim', 'רמב״ם הלכות תפילה ונשיאת כפים'],
  shofar: ['Rambam, Hilchos Shofar', 'רמב״ם הלכות שופר'],
  shekalim: ['Rambam, Hilchos Shekalim', 'רמב״ם הלכות שקלים'],
  lulav: ['Rambam, Hilchos Lulav', 'רמב״ם הלכות לולב'],
  kiddushHachodesh: ['Rambam, Hilchos Kiddush HaChodesh', 'רמב״ם הלכות קידוש החודש'],
  chanukah: ['Rambam, Hilchos Megillah VaChanukah', 'רמב״ם הלכות מגילה וחנוכה'],
  bikkurim: ['Rambam, Hilchos Bikkurim', 'רמב״ם הלכות ביכורים'],
  shemittah: ['Rambam, Hilchos Shemittah VeYovel', 'רמב״ם הלכות שמיטה ויובל'],
  habechirah: ['Rambam, Hilchos Beis HaBechirah', 'רמב״ם הלכות בית הבחירה'],
  keilim: ['Rambam, Hilchos Klei HaMikdash', 'רמב״ם הלכות כלי המקדש'],
  temidin: ['Rambam, Hilchos Temidin UMusafin', 'רמב״ם הלכות תמידין ומוספין'],
  korbanPesach: ['Rambam, Hilchos Korban Pesach', 'רמב״ם הלכות קרבן פסח'],
  chagigah: ['Rambam, Hilchos Chagigah', 'רמב״ם הלכות חגיגה'],
  taaniyos: ['Rambam, Hilchos Ta’aniyos', 'רמב״ם הלכות תעניות'],
  parah: ['Rambam, Hilchos Parah Adumah', 'רמב״ם הלכות פרה אדומה'],
  tumasTzaraas: ['Rambam, Hilchos Tumas Tzaraas', 'רמב״ם הלכות טומאת צרעת'],
  mechusreiKapparah: ['Rambam, Hilchos Mechusrei Kapparah', 'רמב״ם הלכות מחוסרי כפרה'],
  maaseh: ['Rambam, Hilchos Ma’aseh HaKorbanos', 'רמב״ם הלכות מעשה הקרבנות'],
  shegagos: ['Rambam, Hilchos Shegagos', 'רמב״ם הלכות שגגות'],
  arachin: ['Rambam, Hilchos Arachin VaCharamim', 'רמב״ם הלכות ערכין וחרמים'],
  nezirus: ['Rambam, Hilchos Nezirus', 'רמב״ם הלכות נזירות'],
  sotah: ['Rambam, Hilchos Sotah', 'רמב״ם הלכות סוטה'],
  rambamMelachim: ['Rambam, Hilchos Melachim', 'רמב״ם הלכות מלכים'],
  megillasTaanis: ['Megillas Taanis', 'מגילת תענית'],
  siddur: ['Siddur', 'סידור'],
  pesiktaRabbasi: ['Pesikta Rabbasi', 'פסיקתא רבתי'],
  josephus: ['Josephus, Antiquities', 'יוסף בן מתתיהו, קדמוניות היהודים'],
} as const satisfies Record<string, Both>

/** One source in both languages: the work, the place in it, and what it says. */
interface Source {
  en: TorahCitation
  he: TorahCitation
}

const src = (book: keyof typeof BOOKS, ref: string, refHe: string, note: string, noteHe: string): Source => ({
  en: { work: BOOKS[book][0], ref, note },
  he: { work: BOOKS[book][1], ref: refHe, note: noteHe },
})

// ---------------------------------------------------------------------------
// The shape of a draft
// ---------------------------------------------------------------------------

/** A camera. Both points are offsets from the place that the stage looks at. */
type Shot = readonly [pos: Vec3, target: Vec3, fov: number]

/** The parts of a stage that an era may change. */
interface Scene {
  title: Both
  subtitle: Both
  /** The hour or the date. */
  badge: Both
  narration: Both
  sources: readonly Source[]
  props: readonly EventStagingKey[]
}

interface StageDraft extends Scene {
  id: string
  durationSec: number
  lighting: SequenceSceneState['lighting']
  audioCue: FestivalAudioCue
  garments?: SequenceSceneState['kohenGadolGarments']
  /** The place that the camera offsets start from. */
  look: (site: FestivalSite) => Vec3
  /** The camera in a full-size court. A wide picture shrinks with `FestivalSite.scale`, as the set pieces do. */
  shot: Shot
  /** Cameras for single eras, which keep their size. `tent` is for the Mishkan and for Shiloh, where people are large for the court. */
  shots?: Partial<Record<'tent' | TempleEraId, Shot>>
  /** A picture of the land, or of a room. It has the same size in every era. */
  fixed?: boolean
  /** The place was surveyed in Yerushalayim, in metres. */
  surveyed?: boolean
  eras?: Partial<Record<TempleEraId, SceneChange>>
}

/** What one era changes. `more` adds sources and keeps the others. */
type SceneChange = Partial<Scene & Pick<StageDraft, 'audioCue'>> & { more?: readonly Source[] }

interface EraNote {
  practice: FestivalPractice
  text: Both
  sources: readonly Source[]
}

interface EventDraft {
  id: FestivalEventId
  title: Both
  subtitle: Both
  badge: Both
  overview: Both
  notes: Readonly<Record<TempleEraId, EraNote>>
  stages: readonly StageDraft[]
}

/** From nearer than this many amos the camera sees people, who are as tall in a small court as in a large one. */
const NEAR_SHOT = 21

const note = (practice: FestivalPractice, text: Both, ...sources: readonly Source[]): EraNote => ({ practice, text, sources })

// At the public Bamah individual obligations did not all apply. Keep teaching views
// distinct from the daily service explicitly attested at Givon (Zevachim 117a–b).
const givonStudy = note('commanded', [
  'Study of the Torah law. Practice at the public Bamah was subject to the limits in Zevachim 117a–b.',
  'לימוד דין התורה. העבודה בבמה הגדולה כפופה לדיני הבמה שבזבחים קי״ז ע״א–ע״ב.',
], src('bZevachim', '117a–b', 'קיז ע״א–ע״ב', 'Offerings on the public Bamah.', 'קרבנות בבמת ציבור.'))
const givonLater = note('not_practised', [
  'This later observance is not recorded at Givon.', 'מעמד מאוחר זה אינו מתואר בגבעון.',
], src('melachim1', '3:4', 'ג, ד', 'The great Bamah at Givon.', 'הבמה הגדולה בגבעון.'))

/** One change for all three tents. The text names the place: "in the Mishkan" or "at Shiloh". */
const tents = (change: (here: Both) => SceneChange) => ({
  mishkan: change(['in the Mishkan', 'במשכן']),
  shiloh: change(['at Shiloh', 'בשילה']),
  givon: change(['at Givon', 'בגבעון']),
})

// ---------------------------------------------------------------------------
// Sukkos
// ---------------------------------------------------------------------------

const atGathering = (site: FestivalSite): Vec3 => site.gathering
const atAltar = (site: FestivalSite): Vec3 => site.altar.center
/** The stone stand of the golden barrel of Shabbos. */
const atBarrel = (site: FestivalSite): Vec3 => site.barrel
/** The south-west corner of the altar, on its top. */
const atHorn = ({ altar }: FestivalSite): Vec3 => [altar.center[0] - altar.half + 1, altar.top, altar.center[2] + altar.half - 1]

const sinaiWillow = src('bSukkah', '44a', 'מד ע״א',
  'The willow and the libation of water are laws given to Moshe at Sinai.',
  'ערבה וניסוך המים הם הלכה למשה מסיני.')

const SUKKOS: EventDraft = {
  id: 'sukkos',
  title: ['Sukkos · Simchas Beis HaSho’evah', 'סוכות · שמחת בית השואבה'],
  subtitle: ['Light, song and the libation of water', 'אור, שירה וניסוך המים'],
  badge: ['15–21 Tishrei', 'ט״ו–כ״א בתשרי'],
  overview: [
    'Golden lampstands light the whole city. The Levi’im play on the steps, and pious men dance with torches. In the morning water from the Shiloach is poured beside the wine, and tall willow branches bend over the altar.',
    'מנורות של זהב מאירות את כל העיר, הלויים מנגנים על המעלות והחסידים מרקדים באבוקות. בבוקר מנסכים על המזבח מים מן השילוח לצד היין, וענפי ערבה גבוהים כפופים על גביו.',
  ],
  notes: {
    mishkan: note('not_practised', [
      'Simchas Beis HaSho’evah — the golden lampstands of Ezras Nashim, the torch dance, and drawing water from Jerusalem’s Shiloach — belongs to the Beis HaMikdash in Jerusalem, not the wilderness Mishkan. While the willow and water libation are laws given to Moshe at Sinai (and libations in the wilderness are debated in Kiddushin 37b), no source describes this celebration in the Mishkan. View this ceremony in the Jerusalem Temple eras.',
      'שמחת בית השואבה — מנורות הזהב בעזרת הנשים, ריקוד האבוקות ושאיבת המים מן השילוח שבירושלים — שייכת לבית המקדש בירושלים ולא למשכן שבמדבר. אף שערבה וניסוך המים הם הלכה למשה מסיני (ובקידושין לז ע״ב נחלקו התנאים אם נסכים נהגו במדבר), אין מקור המתאר שמחה זו במשכן. ניתן לצפות במעמד זה בתקופות בית המקדש בירושלים.',
    ],
    sinaiWillow,
    src('bKiddushin', '37b', 'לז ע״ב', 'Tannaitic debate whether libations applied in the wilderness or only upon entering Eretz Yisrael.', 'מחלוקת תנאים אם נסכים נהגו במדבר או רק משבאו לארץ.')),
    givon: givonLater,
    shiloh: note('not_practised', [
      'Simchas Beis HaSho’evah — the golden lampstands of Ezras Nashim, the torch dance, and drawing water from Jerusalem’s Shiloach — belongs to the Beis HaMikdash in Jerusalem, not Mishkan Shiloh. Shoftim speaks of a yearly festival of Hashem at Shiloh when the young women went out to dance, without naming Sukkos or describing these rites. View this ceremony in the Jerusalem Temple eras.',
      'שמחת בית השואבה — מנורות הזהב בעזרת הנשים, ריקוד האבוקות ושאיבת המים מן השילוח שבירושלים — שייכת לבית המקדש בירושלים ולא למשכן שילה. בספר שופטים נזכר חג ה׳ בשילה מימים ימימה, ובנות שילה יוצאות לחול במחולות, אך הכתוב אינו מפרש איזה חג הוא ואינו מתאר מעמדות אלו. ניתן לצפות במעמד זה בתקופות בית המקדש בירושלים.',
    ], src('shoftim', '21:19–21', 'כא, יט–כא', 'The yearly festival at Shiloh and the dancing.', 'חג ה׳ בשילה והמחולות.'), sinaiWillow),
    bayis_rishon: note('recorded', [
      'The Yerushalmi says that the prophet Yonah ben Amitai came up for the festival and entered Simchas Beis HaSho’evah, and the holy spirit rested on him. The height of the lamps in this era is not known. The model makes them 30 amos high, like the House.',
      'בירושלמי נאמר שיונה בן אמיתי היה מעולי רגלים, נכנס לשמחת בית השואבה ושרתה עליו רוח הקודש. גובה המנורות בימי הבית הראשון לא נתפרש. במודל גובהן שלושים אמה, כגובה הבית.',
    ],
    src('ySukkah', '5:1', 'ה, א', 'Yonah ben Amitai at Simchas Beis HaSho’evah.', 'יונה בן אמיתי בשמחת בית השואבה.'),
    src('melachim1', '6:2', 'ו, ב', 'The House was thirty amos high.', 'קומת הבית שלושים אמה.')),
    bayis_sheni_ezra: note('recorded', [
      'Those who returned from Bavel kept Sukkos as it is written, and in the days of Nechemyah “there was very great joy”. The Mishnah says that Ezras Nashim had plain walls at first, and that a balcony was added later.',
      'שבי הגולה עשו את חג הסוכות ככתוב, ובימי נחמיה נאמר ״ותהי שמחה גדולה מאד״. במשנה שנינו שעזרת נשים הייתה חלקה בראשונה, ואחר כך הקיפוה כצוצרה.',
    ],
    src('ezra', '3:4', 'ג, ד', 'The first Sukkos after the return.', 'חג הסוכות הראשון של שבי הגולה.'),
    src('nechemyah', '8:17', 'ח, יז', '“And there was very great joy.”', '״ותהי שמחה גדולה מאד״.'),
    src('mMiddos', '2:5', 'ב, ה', 'Ezras Nashim, its plain walls and the later balcony.', 'עזרת נשים, שהייתה חלקה בראשונה והקיפוה כצוצרה.')),
    bayis_sheni: note('recorded', [
      'The Mishnah describes this era: “Whoever has not seen Simchas Beis HaSho’evah has never seen joy in his life.” Every year a balcony was set up in Ezras Nashim, with the women above and the men below.',
      'זו התקופה שהמשנה מתארת: ״כל מי שלא ראה שמחת בית השואבה לא ראה שמחה מימיו״. בכל שנה התקינו בעזרת נשים גזוזטרה, והיו הנשים מלמעלה והאנשים מלמטה.',
    ],
    src('mSukkah', '5:1–2', 'ה, א–ב', 'The joy, and the great preparation in Ezras Nashim.', 'השמחה, והתיקון הגדול בעזרת נשים.'),
    src('bSukkah', '51b', 'נא ע״ב', 'The balcony for the women.', 'הגזוזטרה לנשים.')),
    bayis_shlishi: note('awaited', [
      'Zecharyah says that the nations will come up each year to keep Sukkos. The plan of Yechezkel has no Ezras Nashim, so the lampstands stand in the outer court. Their height is that of the Second Temple.',
      'זכריה מתנבא שהגויים יעלו מדי שנה בשנה לחוג את חג הסוכות. בתכנית הבית שביחזקאל לא נזכרה עזרת נשים, ולכן המנורות עומדות בחצר החיצונה. גובהן כבבית השני.',
    ],
    src('zecharyah', '14:16', 'יד, טז', 'The nations come up for Sukkos.', 'הגויים עולים לחוג את חג הסוכות.'),
    src('yechezkel', '40:17', 'מ, יז', 'The outer court of the future House.', 'החצר החיצונה של הבית העתיד.')),
  },
  stages: [
    {
      id: 'sukkos_lampstands', durationSec: 15, lighting: 'twilight', audioCue: 'night_fire',
      props: ['sukkos_lampstands', 'sukkos_musicians'],
      look: atGathering, shot: [[68, 16, 8], [-4, 32, 0], 66],
      shots: { tent: [[24, 13, 10], [-10, 3.5, -1], 52], shiloh: [[25, 19, 9], [-9, 2, -1], 50], bayis_rishon: [[58, 24, 4], [-10, 14, 0], 52], bayis_sheni: [[62.5, 15.96, 3], [-4, 31.96, 0], 66], bayis_shlishi: [[16, 43, 94], [0, 22, 0], 56] },
      title: ['The golden lampstands', 'מנורות של זהב'],
      subtitle: ['Fifty amos high', 'חמישים אמה גובהן'],
      badge: ['Night', 'לילה'],
      narration: [
        'After the first day of the festival the people prepare Ezras Nashim. Young Kohanim climb ladders and pour oil into four golden bowls at the top of each lampstand. The wicks are made from worn-out garments of the Kohanim. No courtyard in Jerusalem was without this light.',
        'במוצאי יום טוב הראשון של חג מתקינים בעזרת נשים תיקון גדול. פרחי כהונה עולים בסולמות ויוצקים שמן לארבעת ספלי הזהב שבראש כל מנורה. את הפתילות עושים מבלאי מכנסי הכהנים ואבנטיהם. לא הייתה חצר בירושלים שאינה מאירה מאור בית השואבה.',
      ],
      sources: [
        src('mSukkah', '5:2–3', 'ה, ב–ג', 'Each lampstand has four bowls and four ladders. The number of lampstands is not given, and the model shows four.', 'לכל מנורה ארבעה ספלים וארבעה סולמות. מספר המנורות לא נתפרש, ובמודל ארבע.'),
        src('bSukkah', '52b', 'נב ע״ב', 'The height is fifty amos. Each young Kohen carries thirty log of oil.', 'גובהה של מנורה חמישים אמה. ביד כל אחד מפרחי הכהונה כד של שלושים לוג שמן.'),
        src('bSukkah', '53a', 'נג ע״א', 'A woman could sort wheat by this light.', 'אישה הייתה בוררת חיטים לאור בית השואבה.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          subtitle: ['Jerusalem Temple rite — not staged here', 'מעמד בבית המקדש בירושלים — אינו מוצג כאן'],
          narration: [
            `The golden lampstands of Ezras Nashim belong to Simchas Beis HaSho’evah in the Beis HaMikdash in Jerusalem. No source describes them ${here}, so this scene is not staged here.`,
            `מנורות הזהב שבעזרת הנשים שייכות לשמחת בית השואבה בבית המקדש בירושלים. אין מקור המתאר אותן ${hereHe}, ולכן מעמד זה אינו מוצג כאן.`,
          ],
        })),
        bayis_rishon: {
          subtitle: ['Thirty amos high in this model', 'שלושים אמה גובהן במודל זה'],
          narration: [
            'The Mishnah describes the lamps of the Second Temple: young Kohanim climb ladders and pour oil into four golden bowls at the top of each lampstand. The celebration itself is older, and the Yerushalmi places the prophet Yonah at it. The same lamps are shown here, in the great court.',
            'המשנה מתארת את המנורות שבבית השני: פרחי כהונה עולים בסולמות ויוצקים שמן לארבעת ספלי הזהב שבראש כל מנורה. השמחה עצמה קדומה, ובירושלמי נזכר בה יונה הנביא. אותן מנורות מוצגות כאן, בחצר הגדולה.',
          ],
        },
        bayis_shlishi: {
          narration: [
            'As in the Second Temple, young Kohanim climb ladders and pour oil into four golden bowls at the top of each lampstand. The wicks are made from worn-out garments of the Kohanim. This light once reached every courtyard in Jerusalem. Here the lamps stand in the outer court.',
            'כמעשה הבית השני, פרחי כהונה עולים בסולמות ויוצקים שמן לארבעת ספלי הזהב שבראש כל מנורה. את הפתילות עושים מבלאי מכנסי הכהנים ואבנטיהם. האור הזה האיר בשעתו כל חצר בירושלים. כאן עומדות המנורות בחצר החיצונה.',
          ],
        },
      },
    },
    {
      id: 'sukkos_torch_dance', durationSec: 14, lighting: 'twilight', audioCue: 'instruments',
      props: ['sukkos_lampstands', 'sukkos_dancers', 'sukkos_musicians'],
      look: atGathering, shot: [[17, 7, 15], [-24, 8, -3], 55],
      shots: { tent: [[-8, 6.5, 14.5], [1, 1.8, -1], 52] },
      title: ['The torch dance', 'ריקוד האבוקות'],
      subtitle: ['Harps, lyres and cymbals', 'כינורות, נבלים ומצלתיים'],
      badge: ['Night', 'לילה'],
      narration: [
        'Pious men and men of good deeds dance with burning torches in their hands. It is told of Rabban Shimon ben Gamliel that he threw eight torches in turn, and none touched another. On the fifteen steps the Levi’im play harps, lyres, cymbals, and countless other instruments (printed Mishnah Sukkah 5:4 also lists trumpets, which Rambam, Lulav 8:13, omits from the Levi’im, keeping trumpets with the Kohanim per Bamidbar 10:8).',
        'חסידים ואנשי מעשה מרקדים באבוקות של אור שבידיהם. אמרו עליו על רבן שמעון בן גמליאל שהיה נוטל שמונה אבוקות, זורק אחת ונוטל אחת, ואין אחת נוגעת בחברתה. על חמש עשרה המעלות מנגנים הלויים בכינורות, בנבלים, במצלתיים ובכלי שיר בלא מספר (בנוסח הנדפס של משנה סוכה ה, ד נמנות גם חצוצרות, ואילו הרמב״ם, לולב ח, יג, משמיטן מן הלויים ומותירן לכהנים כבמדבר י, ח).',
      ],
      sources: [
        src('mSukkah', '5:4', 'ה, ד', 'The dancers with their torches, and the Levi’im on fifteen steps. The printed text lists trumpets among the instruments.', 'המרקדים באבוקות, והלויים על חמש עשרה מעלות. בנוסח הנדפס נמנות החצוצרות בין כלי השיר.'),
        src('lulav', '8:13', 'ח, יג', 'The Rambam’s version does not mention trumpets, which are for Kohanim.', 'בנוסח הרמב״ם לא נזכרות חצוצרות, שהן לכהנים.'),
        src('bSukkah', '53a', 'נג ע״א', 'Rabban Shimon ben Gamliel and the eight torches.', 'רבן שמעון בן גמליאל ושמונה האבוקות.'),
        src('mMiddos', '2:5', 'ב, ה', 'Fifteen steps, like the fifteen Songs of Ascents.', 'חמש עשרה מעלות כנגד חמישה עשר שיר המעלות שבתהלים.'),
        src('lulav', '8:12–14', 'ח, יב–יד', 'The great sages of Israel danced, and the people came to see and to hear.', 'גדולי חכמי ישראל היו מרקדים, וכל העם באים לראות ולשמוע.'),
      ],
      eras: {
        mishkan: {
          subtitle: ['Jerusalem Temple rite — not staged here', 'מעמד בבית המקדש בירושלים — אינו מוצג כאן'],
          narration: [
            'The torch dance and the Levi’im playing on the fifteen steps belong to Simchas Beis HaSho’evah in the Beis HaMikdash in Jerusalem. No source describes this celebration in the Mishkan, so it is not staged here.',
            'ריקוד האבוקות ונגינת הלויים על חמש עשרה המעלות שייכים לשמחת בית השואבה בבית המקדש בירושלים. אין מקור המתאר שמחה זו במשכן, ולכן היא אינה מוצגת כאן.',
          ],
        },
        shiloh: {
          subtitle: ['Jerusalem Temple rite — not staged here', 'מעמד בבית המקדש בירושלים — אינו מוצג כאן'],
          narration: [
            'Shoftim tells that the young women of Shiloh danced at the yearly festival, without naming Sukkos or describing a torch dance. The torch dance of Simchas Beis HaSho’evah belongs to the Beis HaMikdash in Jerusalem and is not staged at Shiloh.',
            'בספר שופטים מסופר שבנות שילה יצאו לחול במחולות בחג ה׳, בלא לציין את חג הסוכות או ריקוד אבוקות. ריקוד האבוקות של שמחת בית השואבה שייך לבית המקדש בירושלים ואינו מוצג בשילה.',
          ],
        },
        bayis_rishon: {
          narration: [
            'The Yerushalmi places this joy in the First Temple too. The Mishnah describes it in the Second: pious men and men of good deeds dance with burning torches in their hands, and the Levi’im play harps, lyres, cymbals, and countless other instruments (printed Sukkah 5:4 also lists trumpets, which Rambam, Lulav 8:13, omits from the Levi’im, keeping trumpets with the Kohanim per Bamidbar 10:8).',
            'בירושלמי נזכרת השמחה הזאת גם בימי הבית הראשון. המשנה מתארת אותה בבית השני: חסידים ואנשי מעשה מרקדים באבוקות של אור שבידיהם, והלויים מנגנים בכינורות, בנבלים, במצלתיים ובכלי שיר בלא מספר (בנוסח הנדפס נמנות גם חצוצרות, ואילו הרמב״ם, לולב ח, יג, משמיטן מן הלויים ומותירן לכהנים כבמדבר י, ח).',
          ],
          more: [src('ySukkah', '5:1', 'ה, א', 'Yonah ben Amitai at Simchas Beis HaSho’evah.', 'יונה בן אמיתי בשמחת בית השואבה.')],
        },
        bayis_shlishi: {
          narration: [
            'As in the Second Temple, pious men and men of good deeds dance with burning torches in their hands. The Levi’im play harps, lyres, cymbals, and countless other instruments (printed Sukkah 5:4 also lists trumpets, which Rambam, Lulav 8:13, omits from the Levi’im, keeping trumpets with the Kohanim per Bamidbar 10:8). Here they stand on the eight steps of the inner gate.',
            'כבימי הבית השני, חסידים ואנשי מעשה מרקדים באבוקות של אור שבידיהם. הלויים מנגנים בכינורות, בנבלים, במצלתיים ובכלי שיר בלא מספר (בנוסח הנדפס נמנות גם חצוצרות, ואילו הרמב״ם, לולב ח, יג, משמיטן מן הלויים ומותירן לכהנים כבמדבר י, ח). כאן הם עומדים על שמונה מעלות השער הפנימי.',
          ],
          more: [src('yechezkel', '40:31', 'מ, לא', 'Eight steps lead up to the inner court.', 'שמונה מעלות עולות אל החצר הפנימית.')],
        },
      },
    },
    {
      id: 'sukkos_trumpets', durationSec: 17, lighting: 'twilight', audioCue: 'trumpets',
      props: ['sukkos_lampstands', 'sukkos_trumpeters'],
      look: (site) => site.eastGate, shot: [[-6, 3.5, -4], [0, 2.6, 0], 45],
      title: ['Trumpets at cock-crow', 'תקיעות בקריאת הגבר'],
      subtitle: ['At the gate that leads out to the east', 'בשער היוצא ממזרח'],
      badge: ['Before dawn', 'לפנות בוקר'],
      narration: [
        'At cock-crow two Kohanim sound tekiah, teruah and tekiah: at the Upper Gate, on the tenth step and in the court. At the east gate they turn west and say: “Our fathers in this place turned their backs to the Heichal and bowed to the sun. As for us, our eyes are to Hashem.”',
        'בקריאת הגבר תוקעים שני כהנים בחצוצרות, מריעים ותוקעים: בשער העליון, במעלה העשירית ובעזרה. בשער היוצא ממזרח הם הופכים פניהם למערב ואומרים: ״אבותינו שהיו במקום הזה אחוריהם אל היכל ה׳ ופניהם קדמה, ואנו – לה׳ עינינו״.',
      ],
      sources: [
        src('mSukkah', '5:4', 'ה, ד', 'The three places of the trumpets, and the words at the east gate.', 'שלושת מקומות התקיעה, והדברים שנאמרו בשער המזרח.'),
        src('yechezkel', '8:16', 'ח, טז', 'The sin that the words recall.', 'החטא שהדברים מזכירים.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          subtitle: ['Jerusalem Temple rite — not staged here', 'מעמד בבית המקדש בירושלים — אינו מוצג כאן'],
          narration: [
            `The procession of two Kohanim sounding trumpets at cock-crow and turning west at the east gate belongs to Simchas Beis HaSho’evah in the Beis HaMikdash in Jerusalem. It is not staged ${here}. Moshe was commanded in the wilderness to make the two silver trumpets.`,
            `יציאת שני הכהנים התוקעים בחצוצרות בקריאת הגבר ופנייתם מערבה בשער המזרח שייכות לשמחת בית השואבה בבית המקדש בירושלים, ואינן מוצגות ${hereHe}. את שתי חצוצרות הכסף נצטווה משה לעשות במדבר.`,
          ],
          sources: [
            src('mSukkah', '5:4', 'ה, ד', 'The trumpets and the words at the east gate.', 'התקיעות והדברים שנאמרו בשער המזרח.'),
            src('bamidbar', '10:2', 'י, ב', '“Make for yourself two trumpets of silver.”', '״עשה לך שתי חצוצרת כסף״.'),
          ],
        })),
        bayis_rishon: {
          narration: [
            'In the Second Temple two Kohanim sounded their trumpets at cock-crow and walked to the east gate. There they turned west and said: “Our fathers in this place turned their backs to the Heichal and bowed to the sun. As for us, our eyes are to Hashem.” Yechezkel saw that sin in the last years of the First Temple.',
            'בבית השני תקעו שני כהנים בחצוצרות בקריאת הגבר והלכו עד שער המזרח. שם הפכו פניהם למערב ואמרו: ״אבותינו שהיו במקום הזה אחוריהם אל היכל ה׳ ופניהם קדמה, ואנו – לה׳ עינינו״. את החטא הזה ראה יחזקאל בשנים האחרונות של הבית הראשון.',
          ],
        },
        bayis_shlishi: {
          narration: [
            'In the Second Temple two Kohanim sounded tekiah, teruah and tekiah at cock-crow, at the Upper Gate, on the tenth step and in the court. At the east gate they turned west and said: “As for us, our eyes are to Hashem.” Here they stand inside the east gate of the outer court.',
            'בבית השני תקעו שני כהנים בחצוצרות בקריאת הגבר: בשער העליון, במעלה העשירית ובעזרה. בשער המזרח הפכו פניהם למערב ואמרו: ״ואנו – לה׳ עינינו״. כאן הם עומדים לפנים משער המזרח של החצר החיצונה.',
          ],
        },
      },
    },
    {
      id: 'sukkos_shiloach_drawing', durationSec: 16, lighting: 'tamid_morning', audioCue: 'water',
      props: ['sukkos_shiloach', 'sukkos_water_gate'],
      look: (site) => site.shiloach, fixed: true, surveyed: true, shot: [[14.5, 6.2, 11.5], [-6, 4, -5], 50],
      shots: {
        tent: [[5.6, 4.2, 8.2], [-1.6, 1.9, -3], 48],
        bayis_rishon: [[-10.5, 5.8, 15], [2, 2.6, -5], 50], bayis_sheni_ezra: [[-10.5, 5.8, 15], [2, 2.6, -5], 50],
      },
      title: ['Drawing water from the Shiloach', 'שאיבת המים מן השילוח'],
      subtitle: ['“You shall draw water with joy”', '״ושאבתם מים בששון״'],
      badge: ['Early morning', 'עם שחר'],
      narration: [
        'After the night of joy a Kohen goes down to the pool of the Shiloach, south of Har HaBayis. He fills a golden flask with three log of water and the people go up with him. When they reach the Water Gate, the trumpets sound tekiah, teruah and tekiah. For Shabbos the water is brought on Friday and kept overnight in a golden jar that was not sanctified.',
        'אחרי ליל השמחה יורד כהן אל ברכת השילוח שמדרום להר הבית. הוא ממלא צלוחית של זהב המחזיקה שלושה לוגים, והעם עולה עמו. הגיעו לשער המים – תוקעים, מריעים ותוקעים. לשבת ממלאים מערב שבת חבית של זהב שאינה מקודשת, ומניחים אותה בלשכה.',
      ],
      sources: [
        src('mSukkah', '4:9', 'ד, ט', 'A golden flask of three log is filled from the Shiloach, and the trumpets sound at the Water Gate.', 'צלוחית של זהב מחזקת שלושה לוגים ממלאים מן השילוח. הגיעו לשער המים – תקעו והריעו ותקעו.'),
        src('mSukkah', '4:10', 'ד, י', 'For Shabbos the water is drawn on Friday into a golden jar that was not sanctified.', 'בשבת ממלאים מערב שבת חבית של זהב שאינה מקודשת.'),
        src('yeshayahu', '12:3', 'יב, ג', 'The verse of the joy. The shape of the pool, its steps and the people round it are choices of the model.', '״ושאבתם מים בששון ממעיני הישועה״. צורת הברכה, מעלותיה והעם סביבה הן בחירה של המודל.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          subtitle: ['Jerusalem Temple rite — not staged here', 'מעמד בבית המקדש בירושלים — אינו מוצג כאן'],
          narration: [
            `The libation of water is a law that Moshe received at Sinai. Drawing water in a golden flask from the Shiloach pool in Jerusalem and marching up to the Water Gate belong to the Beis HaMikdash in Jerusalem. Where water would be drawn ${here} is not recorded, so this scene is not staged here.`,
            `ניסוך המים הוא הלכה למשה מסיני. שאיבת המים בצלוחית של זהב מברכת השילוח בירושלים והעלייה לשער המים שייכות לבית המקדש בירושלים. מהיכן שאבו מים ${hereHe} לא נתפרש, ולכן מעמד זה אינו מוצג כאן.`,
          ],
          more: [sinaiWillow],
        })),
        bayis_rishon: {
          narration: [
            'Yeshayahu speaks of “the waters of the Shiloach that go slowly”. Chizkiyahu made the pool and the channel and brought the water into the city. Here a Kohen fills a golden flask with three log of water, and the people go up with him. The details come from the Mishnah, which describes the Second Temple.',
            'ישעיהו מזכיר את ״מי השלח ההלכים לאט״. חזקיהו עשה את הברכה ואת התעלה והביא את המים העירה. כאן ממלא כהן צלוחית של זהב בשלושה לוגים, והעם עולה עמו. הפרטים לקוחים מן המשנה, המתארת את הבית השני.',
          ],
          more: [
            src('yeshayahu', '8:6', 'ח, ו', '“The waters of the Shiloach that go slowly.”', '״מי השלח ההלכים לאט״.'),
            src('melachim2', '20:20', 'כ, כ', 'Chizkiyahu made the pool and the channel.', '״עשה את הברכה ואת התעלה ויבא את המים העירה״.'),
          ],
        },
        bayis_sheni_ezra: {
          more: [src('nechemyah', '3:15', 'ג, טו', 'In the days of Nechemyah the wall of the pool was repaired, as far as the steps that go down from the City of David.', 'בימי נחמיה נבנתה ״חומת ברכת השלח לגן המלך ועד המעלות היורדות מעיר דויד״.')],
        },
        bayis_shlishi: {
          narration: [
            'Yeshayahu promises: “You shall draw water with joy from the springs of salvation.” As in the Second Temple, a Kohen fills a golden flask with three log of water from the Shiloach and the people go up with him. When they reach the Water Gate, the trumpets sound tekiah, teruah and tekiah.',
            'ישעיהו מבטיח: ״ושאבתם מים בששון ממעיני הישועה״. כמעשה הבית השני, כהן ממלא מן השילוח צלוחית של זהב המחזיקה שלושה לוגים, והעם עולה עמו. הגיעו לשער המים – תוקעים, מריעים ותוקעים.',
          ],
          more: [src('zecharyah', '14:8', 'יד, ח', 'Living waters will go out from Jerusalem.', '״יצאו מים חיים מירושלם״.')],
        },
      },
    },
    {
      id: 'sukkos_nisuch_hamayim', durationSec: 16, lighting: 'tamid_morning', audioCue: 'water',
      props: ['sukkos_altar', 'sukkos_libation'],
      look: atHorn, shot: [[-5, 4.4, 8.4], [1.8, 1.8, -1.6], 42],
      shots: { tent: [[-4.6, 2.6, 5.6], [0.9, 1.1, -0.9], 48] },
      title: ['The libation of water', 'ניסוך המים'],
      subtitle: ['Two silver bowls at the south-west corner', 'שני ספלי כסף בקרן דרומית מערבית'],
      badge: ['Morning', 'שחרית'],
      narration: [
        'A Kohen fills a golden flask with three log of water from the Shiloach. Trumpets sound as he enters through the Water Gate. He goes up the ramp, turns left and pours the water into the western silver bowl. The wine is poured into the eastern one. Because a Sadducee (Tzeduki) once poured the water onto his feet to mock the Oral Law and the crowd pelted him with esrogim, the people call: “Raise your hand!”',
        'כהן ממלא מן השילוח צלוחית של זהב המחזיקה שלושה לוגים. הגיעו לשער המים – תוקעים, מריעים ותוקעים. הוא עולה בכבש, פונה לשמאלו ויוצק את המים בספל הכסף המערבי, והיין ניצוק בספל המזרחי. מאחר שצדוקי אחד ניסך את המים על רגליו ורגמוהו כל העם באתרוגיהם, קורא העם: ״הגבה ידך!״',
      ],
      sources: [
        src('mSukkah', '4:9', 'ד, ט', 'One spout is narrow and one is wide, so that the water and the wine run out together. Rabbi Yehudah says that the bowls were of plaster.', 'חוטם אחד דק ואחד מעובה, כדי שיהיו המים והיין כלים בבת אחת. רבי יהודה אומר: של סיד היו.'),
        src('temidin', '10:6–8', 'י, ו–ח', 'The libation of water on all seven days, with the wine of the morning Tamid.', 'ניסוך המים כל שבעה, עם ניסוך היין של תמיד של שחר.'),
        src('bSukkah', '48b', 'מח ע״ב', 'From the verse “You shall draw water with joy”. The people watch, because a Sadducee once poured the water on his feet.', '״ושאבתם מים בששון״. צדוקי אחד ניסך על רגליו, ולכן אומרים לו ״הגבה ידך״.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          subtitle: ['Jerusalem Temple rite — not staged here', 'מעמד בבית המקדש בירושלים — אינו מוצג כאן'],
          narration: [
            `The libation of water is a law that Moshe received at Sinai. The pouring from a three-log golden flask into silver bowls beside the southwest horn belongs to the Mishnah’s account of the Beis HaMikdash in Jerusalem. How it was done ${here} is not recorded, so this scene is not staged here.`,
            `ניסוך המים הוא הלכה למשה מסיני. היציקה מצלוחית זהב בת שלושה לוגים לספלי הכסף בקרן הדרומית־מערבית שייכת לתיאור המשנה בבית המקדש בירושלים. כיצד נעשה הדבר ${hereHe} לא נתפרש, ולכן מעמד זה אינו מוצג כאן.`,
          ],
          more: [sinaiWillow],
        })),
        bayis_rishon: {
          narration: [
            'A Kohen fills a golden flask with three log of water from the Shiloach, “the waters that go slowly”. He goes up the ramp, turns left and pours the water into the western silver bowl. The wine is poured into the eastern one. The details come from the Mishnah, which describes the Second Temple.',
            'כהן ממלא צלוחית של זהב בשלושה לוגים ממי השילוח ״ההלכים לאט״. הוא עולה בכבש, פונה לשמאלו ויוצק את המים בספל הכסף המערבי, והיין ניצוק בספל המזרחי. הפרטים לקוחים מן המשנה, המתארת את הבית השני.',
          ],
          more: [src('yeshayahu', '8:6', 'ח, ו', '“The waters of the Shiloach that go slowly.”', '״מי השלח ההלכים לאט״.')],
        },
        bayis_shlishi: {
          narration: [
            'Yechezkel saw water flow out from under the threshold of the House, on the south side of the altar. Here a Kohen goes up the ramp, turns left and pours three log of water into the western silver bowl. The wine is poured into the eastern one. The people call: “Raise your hand!”',
            'יחזקאל ראה מים יוצאים מתחת מפתן הבית, מנגב למזבח. כאן עולה הכהן בכבש, פונה לשמאלו ויוצק שלושה לוגים של מים בספל הכסף המערבי, והיין ניצוק בספל המזרחי. והעם קורא: ״הגבה ידך!״',
          ],
          more: [
            src('yechezkel', '47:1', 'מז, א', 'Water flows out from under the threshold.', 'מים יוצאים מתחת מפתן הבית.'),
            src('mMiddos', '2:6', 'ב, ו', 'The Water Gate. Rabbi Eliezer ben Yaakov says that the water will flow out through it.', 'שער המים. רבי אליעזר בן יעקב אומר: בו המים מפכים ועתידים להיות יוצאים מתחת מפתן הבית.'),
          ],
        },
      },
    },
    {
      id: 'sukkos_hoshanos', durationSec: 16, lighting: 'midday', audioCue: 'crowd',
      props: ['sukkos_altar', 'sukkos_circuit'],
      look: atAltar, shot: [[40, 30, 46], [0, 4, 4], 50],
      shots: { bayis_sheni_ezra: [[25, 24, 50], [-2, 3, 5], 50], bayis_sheni: [[25, 24, 50], [-2, 3, 5], 50] },
      title: ['Willows round the altar', 'ערבה סביב המזבח'],
      subtitle: ['Seven circuits on the seventh day', 'שבע הקפות ביום השביעי'],
      badge: ['Hoshanah Rabbah', 'הושענא רבה'],
      narration: [
        'Tall willow branches from Motza stand at the sides of the altar, with their tops bent over its edge. Across the seven days, seventy Musaf bulls are offered (descending from thirteen on day one to seven on day seven). Each day the Kohanim circle the altar once and say: “Please, Hashem, save us!” On the seventh day they circle seven times — with Lulavim per R’ Elazar and Rambam, or with willow branches (Aravos) per R’ Chanina and Rav Nachman (Sukkah 43b, toggleable in the Shittos panel). As they leave they say: “Beauty to you, altar!”',
        'מורביות של ערבה מן המוצא זקופות בצדי המזבח וראשיהן כפופים על גביו. במשך שבעת הימים מקריבים שבעים פרים (משלושה עשר ביום הראשון ועד שבעה בשביעי). בכל יום מקיפים הכהנים את המזבח פעם אחת ואומרים ״אנא ה׳ הושיעה נא״, וביום השביעי מקיפים שבע פעמים — בלולבים כדעת רבי אלעזר והרמב״ם, או במורביות ערבה כדעת רבי חנינא ורב נחמן (סוכה מג ע״ב, ניתן להחלפה בלוח השיטות). בשעת פטירתם הם אומרים: ״יופי לך מזבח, יופי לך מזבח״.',
      ],
      sources: [
        src('mSukkah', '4:5', 'ד, ה', 'The willows, the trumpets and the circuits.', 'הערבה, התקיעות וההקפות.'),
        src('bSukkah', '43b, 45a', 'מג ע״ב; מה ע״א', 'R’ Elazar says the circuit is made with the lulav. Rav Shmuel bar Nosson in the name of R’ Chanina, and Rav Nachman in the name of Rabbah bar Avuha, say with the willow. The willows are eleven amos high.', 'רבי אלעזר אומר שמקיפים בלולב. רב שמואל בר נתן בשם רבי חנינא, ורב נחמן בשם רבה בר אבוה, אומרים בערבה. הערבות גבוהות אחת עשרה אמה.'),
        src('bamidbar', '29:12–34', 'כט, יב–לד', 'The seventy Musaf bulls of Sukkos.', 'שבעים פרי המוסף של חג הסוכות.'),
        src('lulav', '7:20–23', 'ז, כ–כג', 'The circuit is made with the lulav in hand.', 'מקיפים את המזבח ולולביהם בידיהם.'),
      ],
      eras: tents(([here, hereHe]) => ({
        subtitle: ['A law given at Sinai — not staged here', 'הלכה למשה מסיני — אינו מוצג כאן'],
        narration: [
          `The willow is a law that Moshe received at Sinai. The Mishnah’s account of eleven-amah Motza willow branches and altar circuits belongs to the Beis HaMikdash in Jerusalem, and is not staged ${here}.`,
          `מצוות הערבה היא הלכה למשה מסיני. תיאור המשנה של מורביות ערבה מהמוצא בגובה אחת עשרה אמה והקפות המזבח שייך לבית המקדש בירושלים, ואינו מוצג ${hereHe}.`,
        ],
        more: [sinaiWillow],
      })),
    },
    {
      // After the other stages, so that the numbers of the stages that the playthroughs name stay as they are.
      id: 'sukkos_shabbos_barrel', durationSec: 16, lighting: 'tamid_morning', audioCue: 'water',
      props: ['sukkos_barrel', 'sukkos_sefalim', 'sukkos_libation'],
      look: atBarrel, shot: [[-5.5, 3.4, 9.5], [-0.8, 4.2, -3.5], 58],
      shots: { tent: [[-4.2, 3.2, 5.2], [0.6, 2.2, -1.2], 52] },
      title: ['The golden barrel of Shabbos', 'חבית הזהב של שבת'],
      subtitle: ['Water kept from Friday, not drawn on Shabbos', 'מים שמולאו מערב שבת'],
      badge: ['Shabbos morning', 'שחרית של שבת'],
      narration: [
        'On Shabbos the water is not drawn from the Shiloach. On Friday a golden barrel that was not sanctified was filled there and kept in a chamber. It was left unsanctified, so that the water would not be disqualified by lodging overnight. On Shabbos morning a Kohen fills the golden flask of three log from the barrel, goes up the ramp, turns left and pours the water into the western silver bowl. If the barrel spilled or was uncovered, they filled from the Kiyor, because uncovered wine and water are not valid for the altar.',
        'בשבת אין שואבים מן השילוח. מערב שבת ממלאים מן השילוח חבית של זהב שאינה מקודשת ומניחים אותה בלשכה. החבית אינה מקודשת, כדי שלא יפסלו המים בלינה. בשבת בבוקר ממלא כהן מן החבית צלוחית של זהב המחזיקה שלושה לוגים, עולה בכבש, פונה לשמאלו ויוצק את המים בספל הכסף המערבי. נשפכה החבית או נתגלתה, ממלאים מן הכיור, שהיין והמים המגולים פסולים לגבי המזבח.',
      ],
      sources: [
        src('mSukkah', '4:9–10', 'ד, ט–י', 'On Shabbos they filled a golden barrel that was not sanctified from the Shiloach on Friday, and kept it in a chamber. If it spilled or was uncovered, they filled from the Kiyor, because uncovered wine and water are invalid for the altar.', 'בשבת ממלאים מערב שבת חבית של זהב שאינה מקודשת מן השילוח ומניחים אותה בלשכה. נשפכה או נתגלתה – ממלאים מן הכיור, שהיין והמים המגולין פסולין לגבי המזבח.'),
        src('temidin', '10:7', 'י, ז', 'The water of Shabbos comes from a barrel filled on Friday. It is poured in the same way, at the south-west corner.', 'מי השבת באים מחבית שמולאה מערב שבת, ומנסכים אותם באותו אופן, בקרן דרומית מערבית.'),
        src('bSukkah', '48b', 'מח ע״ב', 'The libation of water, from the verse “You shall draw water with joy”.', 'ניסוך המים, מן הכתוב ״ושאבתם מים בששון״.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          subtitle: ['Jerusalem Temple rite — not staged here', 'מעמד בבית המקדש בירושלים — אינו מוצג כאן'],
          narration: [
            `The libation of water is a law that Moshe received at Sinai. The unsanctified golden barrel filled from the Shiloach on Friday belongs to the Mishnah’s account of the Beis HaMikdash in Jerusalem. How it was done ${here} is not recorded, so this scene is not staged here.`,
            `ניסוך המים הוא הלכה למשה מסיני. חבית הזהב שאינה מקודשת שמולאה מן השילוח מערב שבת שייכת לתיאור המשנה בבית המקדש בירושלים. כיצד נעשה הדבר ${hereHe} לא נתפרש, ולכן מעמד זה אינו מוצג כאן.`,
          ],
          more: [sinaiWillow],
        })),
        bayis_rishon: {
          narration: [
            'On Shabbos the water of the libation is not drawn from the Shiloach, “the waters that go slowly”. A golden barrel that was not sanctified is filled on Friday and kept in a chamber. On Shabbos morning a Kohen fills the golden flask from it, goes up the ramp, turns left and pours the water into the western silver bowl. The details come from the Mishnah, which describes the Second Temple.',
            'בשבת אין שואבים את מי הניסוך מן השילוח, ״מי השלח ההלכים לאט״. חבית של זהב שאינה מקודשת מתמלאת מערב שבת ומונחת בלשכה. בשבת בבוקר ממלא כהן ממנה את הצלוחית של זהב, עולה בכבש, פונה לשמאלו ויוצק את המים בספל הכסף המערבי. הפרטים לקוחים מן המשנה, המתארת את הבית השני.',
          ],
          more: [src('yeshayahu', '8:6', 'ח, ו', '“The waters of the Shiloach that go slowly.”', '״מי השלח ההלכים לאט״.')],
        },
        bayis_shlishi: {
          narration: [
            'On Shabbos the water is not drawn. As in the Second Temple, a golden barrel that was not sanctified is filled from the Shiloach on Friday and kept in a chamber. On Shabbos morning a Kohen fills the golden flask of three log from it, goes up the ramp, turns left and pours the water into the western silver bowl. If the barrel spilled or was uncovered, they fill from the Kiyor.',
            'בשבת אין שואבים. כמעשה הבית השני, ממלאים מן השילוח מערב שבת חבית של זהב שאינה מקודשת ומניחים אותה בלשכה. בשבת בבוקר ממלא כהן ממנה צלוחית של זהב המחזיקה שלושה לוגים, עולה בכבש, פונה לשמאלו ויוצק את המים בספל הכסף המערבי. נשפכה החבית או נתגלתה, ממלאים מן הכיור.',
          ],
          more: [src('zecharyah', '14:8', 'יד, ח', 'Living waters will go out from Jerusalem.', '״יצאו מים חיים מירושלם״.')],
        },
      },
    },
    {
      // Appended at index 7 so earlier stage indices referenced by playthroughs & liveSchedule never shift.
      id: 'sukkos_water_gate', durationSec: 14, lighting: 'tamid_morning', audioCue: 'trumpets',
      props: ['sukkos_water_gate'],
      look: (site) => site.waterGate, shot: [[22, 3.3, -7.5], [0, 2.2, 0], 58],
      shots: { tent: [[9, 3.2, 6], [0, 2.2, 0], 52], bayis_sheni: [[20, 3.3, -11.5], [0, 2.2, 0], 58] },
      title: ['Trumpets at the Water Gate', 'תרועה בשער המים'],
      subtitle: ['Tekiah, teruah and tekiah on the way up from the Shiloach', 'תקיעה, תרועה ותקיעה בעלייה מן השילוח'],
      badge: ['Early morning', 'שחרית'],
      narration: [
        'When the procession carrying the golden three-log flask from the Shiloach reaches Sha’ar HaMayim on the south side of the Azarah, the Kohanim lift their silver trumpets and sound tekiah, teruah and tekiah before ascending the altar ramp.',
        'בהגיע תהלוכת צלוחית הזהב המחזיקה שלושה לוגים מן השילוח אל שער המים שבדרום העזרה, מריעים הכהנים בחצוצרות הכסף: תקיעה, תרועה ותקיעה, קודם עלייתם אל כבש המזבח.',
      ],
      sources: [
        src('mSukkah', '4:9', 'ד, ט', 'When they reached the Water Gate, they sounded tekiah, teruah and tekiah.', 'הגיעו לשער המים – תקעו והריעו ותקעו.'),
        src('bSukkah', '48a–b', 'מח ע״א–ע״ב', 'The libation of water and the joy of drawing it from the spring.', 'ניסוך המים ושמחת שאיבתם מן המעיין.'),
        src('yeshayahu', '12:3', 'יב, ג', '“You shall draw water with joy from the springs of salvation.”', '״ושאבתם מים בששון ממעיני הישועה״.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          subtitle: ['Jerusalem Temple rite — not staged here', 'מעמד בבית המקדש בירושלים — אינו מוצג כאן'],
          narration: [
            `Greeting the golden water flask at the Water Gate with tekiah, teruah and tekiah belongs to the Beis HaMikdash in Jerusalem. This scene is not staged ${here}.`,
            `קבלת צלוחית המים בשער המים בתקיעה, תרועה ותקיעה שייכת לבית המקדש בירושלים, ואינה מוצגת ${hereHe}.`,
          ],
        })),
        bayis_rishon: {
          subtitle: ['At the eastern gate of the inner court', 'בשער המזרח של העזרה הפנימית'],
          narration: [
            'As recorded in the Mishnah for the Second Temple, the Kohanim greet the water procession with tekiah, teruah and tekiah.',
            'כפי שנמסר במשנה על הבית השני, הכהנים מקבלים את תהלוכת המים בתקיעה, תרועה ותקיעה.',
          ],
        },
        bayis_shlishi: {
          subtitle: ['At the south gate of the outer court', 'בשער הדרומי של החצר החיצונה'],
          narration: [
            'As in the Second Temple, Kohanim welcome the water flask at the southern gate with tekiah, teruah and tekiah.',
            'כמעשה הבית השני, הכהנים מקבלים את צלוחית המים בשער הדרומי בתקיעה, תרועה ותקיעה.',
          ],
        },
      },
    },
  ],
}

// ---------------------------------------------------------------------------
// Pesach
// ---------------------------------------------------------------------------

const PESACH: EventDraft = {
  id: 'pesach',
  title: ['Erev Pesach · Korban Pesach', 'ערב פסח · קרבן פסח'],
  subtitle: ['A whole nation in three groups', 'עם שלם בשלוש כיתות'],
  badge: ['14 Nissan, afternoon', 'י״ד בניסן, אחר הצהריים'],
  overview: [
    'The whole nation brings the Korban Pesach in one afternoon. Three groups fill the Azarah in turn. Rows of Kohanim pass gold and silver bowls to the altar, and the Levi’im sing Hallel over each group.',
    'כל העם מקריב את קרבן הפסח באחר צהריים אחד. שלוש כיתות ממלאות את העזרה בזו אחר זו, שורות של כהנים מעבירות מזרקי כסף וזהב אל המזבח, והלויים קוראים את ההלל על כל כת.',
  ],
  notes: {
    mishkan: note('recorded', [
      'In the second year after they left Egypt, Israel brought the Korban Pesach at Sinai. Rashi writes that it was the only one in the forty years. The three groups and the rows of gold and silver bowls are described by the Mishnah, for the Second Temple.',
      'בשנה השנית לצאתם ממצרים עשו בני ישראל את הפסח במדבר סיני. כתב רש״י שבכל ארבעים השנה לא הקריבו אלא פסח זה בלבד. שלוש הכיתות ושורות הכסף והזהב מתוארות במשנה, על הבית השני.',
    ],
    src('bamidbar', '9:1–5', 'ט, א–ה', 'The Korban Pesach at Sinai.', 'קרבן הפסח במדבר סיני.'),
    src('rashiBamidbar', '9:1', 'ט, א', 'The only Korban Pesach of the forty years.', 'פסח אחד בלבד בכל ארבעים השנה.')),
    givon: givonStudy,
    shiloh: note('commanded', [
      'No book describes a Korban Pesach at Shiloh. Of the Pesach of King Yoshiyahu it is written that none like it had been held since the days of Shmuel the prophet, and in Melachim, since the days of the judges.',
      'אין בכתובים תיאור של קרבן פסח בשילה. על הפסח שעשה יאשיהו המלך נאמר שלא נעשה כמוהו מימי שמואל הנביא, ובספר מלכים נאמר: מימי השופטים.',
    ],
    src('divrei2', '35:18', 'לה, יח', '“Since the days of Shmuel the prophet.”', '״מימי שמואל הנביא״.'),
    src('melachim2', '23:22', 'כג, כב', '“Since the days of the judges.”', '״מימי השפטים״.')),
    bayis_rishon: note('recorded', [
      'Chizkiyahu gathered a great crowd for the Korban Pesach in the second month, and the Kohanim dashed the blood that the Levi’im handed to them. In the eighteenth year of Yoshiyahu the whole nation brought it, and the singers, the sons of Asaf, stood at their places.',
      'חזקיהו כינס קהל רב לקרבן הפסח בחודש השני, והכהנים זרקו את הדם מיד הלויים. בשנת שמונה עשרה ליאשיהו הקריב כל העם את הפסח, והמשוררים בני אסף עמדו על מעמדם.',
    ],
    src('divrei2', '30:13–17', 'ל, יג–יז', 'The Pesach of Chizkiyahu.', 'הפסח שעשה חזקיהו.'),
    src('divrei2', '35:1–19', 'לה, א–יט', 'The Pesach of Yoshiyahu.', 'הפסח שעשה יאשיהו.')),
    bayis_sheni_ezra: note('recorded', [
      'Soon after the House was completed, those who returned from exile brought the Korban Pesach on the fourteenth of Nissan. “The Kohanim and the Levi’im had purified themselves as one”, and the people kept the festival with joy.',
      'זמן קצר אחרי שנשלם הבית עשו בני הגולה את הפסח בארבעה עשר בניסן. ״כי הטהרו הכהנים והלוים כאחד כלם טהורים״, והעם חגג את חג המצות בשמחה.',
    ], src('ezra', '6:15–22', 'ו, טו–כב', 'The House is completed, and the Korban Pesach is brought.', 'הבית נשלם, ובני הגולה עושים את הפסח.')),
    bayis_sheni: note('recorded', [
      'The fifth chapter of Pesachim describes the whole afternoon. The Gemara tells that King Agrippas once had a kidney taken from every Korban Pesach, and the count came to six hundred thousand pairs.',
      'הפרק החמישי של מסכת פסחים מתאר את כל סדר היום. בגמרא מסופר שאגריפס המלך ביקש למנות את ישראל ונטלו כוליה מכל פסח, ונמצאו שישים ריבוא זוגי כליות.',
    ],
    src('mPesachim', '5:5–10', 'ה, ה–י', 'The order of the Korban Pesach.', 'סדר הקרבת הפסח.'),
    src('bPesachim', '64b', 'סד ע״ב', 'The count of King Agrippas.', 'המניין של אגריפס המלך.')),
    bayis_shlishi: note('awaited', [
      'Yechezkel writes: “In the first month, on the fourteenth day of the month, you shall have the Pesach.” At the Seder we ask to eat there of the offerings and of the Pesachim, whose blood will reach the wall of the altar.',
      'ביחזקאל נאמר: ״בראשון בארבעה עשר יום לחדש יהיה לכם הפסח״. בליל הסדר אנו מבקשים לאכול שם מן הזבחים ומן הפסחים אשר יגיע דמם על קיר המזבח לרצון.',
    ],
    src('yechezkel', '45:21', 'מה, כא', 'The Pesach in the future House.', 'הפסח בבית העתיד.'),
    src('mPesachim', '10:6', 'י, ו', 'The blessing at the Seder.', 'ברכת הגאולה בליל הסדר.')),
  },
  stages: [
    {
      id: 'pesach_three_groups', durationSec: 16, lighting: 'tamid_afternoon', audioCue: 'trumpets',
      props: ['pesach_crowd', 'pesach_levites'],
      look: atAltar, shot: [[36, 7.5, -27.5], [11, -2, -58], 55],
      shots: { tent: [[-3, 8, -20], [9, 1, -6], 55], bayis_rishon: [[31, 8, -22.5], [5, -1, -56], 55], bayis_sheni: [[36, 7.5, -27.5], [11, -0.04, -50], 55], bayis_shlishi: [[47, 7, -20], [14, 0, -50], 55] },
      title: ['Three groups fill the Azarah', 'שלוש כיתות ממלאות את העזרה'],
      subtitle: ['The gates close behind each group', 'דלתות העזרה ננעלות אחרי כל כת'],
      badge: ['14 Nissan, afternoon', 'י״ד בניסן, אחר הצהריים'],
      narration: [
        'The afternoon Tamid is offered first. Then the first group enters, the Azarah fills and the gates are closed. Trumpets sound tekiah, teruah and tekiah. When the first group leaves, the second enters, and then the third: “the whole assembly of the congregation of Israel”.',
        'תחילה מקריבים את תמיד של בין הערביים. אחר כך נכנסת הכת הראשונה, העזרה מתמלאת והדלתות ננעלות. תוקעים, מריעים ותוקעים. יצאה הראשונה – נכנסת השנייה, יצאה השנייה – נכנסת השלישית, שנאמר ״ושחטו אתו כל קהל עדת ישראל״: קהל, ועדה, וישראל.',
      ],
      sources: [
        src('shmos', '12:6', 'יב, ו', '“The whole assembly of the congregation of Israel.”', '״כל קהל עדת ישראל״.'),
        src('mPesachim', '5:1, 5:5', 'ה, א; ה, ה', 'The Tamid comes first. The three groups are learned from the verse.', 'התמיד קודם לפסח. שלוש הכיתות נלמדות מן הפסוק.'),
        src('korbanPesach', '1:9–12', 'א, ט–יב', 'The order of the groups and of the trumpets.', 'סדר הכיתות והתקיעות.'),
      ],
      eras: {
        mishkan: {
          subtitle: ['In the wilderness of Sinai', 'במדבר סיני'],
          narration: [
            'In the first month of the second year Israel bring the Korban Pesach in the wilderness of Sinai. They slaughter the lambs, and Aharon and his sons serve at the altar. From the words “the whole assembly of the congregation of Israel” the Mishnah learns that the Pesach is brought in three groups.',
            'בחודש הראשון של השנה השנית עושים בני ישראל את הפסח במדבר סיני. הם שוחטים את הכבשים, ואהרן ובניו משרתים במזבח. מן הפסוק ״כל קהל עדת ישראל״ למדה המשנה שהפסח נשחט בשלוש כיתות.',
          ],
          more: [src('bamidbar', '9:1–5', 'ט, א–ה', 'The Korban Pesach at Sinai.', 'קרבן הפסח במדבר סיני.')],
        },
        shiloh: {
          subtitle: ['At the place that Hashem chose', 'במקום אשר יבחר ה׳'],
          narration: [
            'The Torah commands Israel to bring the Korban Pesach only at the place that Hashem will choose, and in those years the Mishkan stood at Shiloh. No book describes the day. From the words “the whole assembly of the congregation of Israel” the Mishnah learns that the Pesach is brought in three groups.',
            'התורה מצווה לזבוח את הפסח רק במקום אשר יבחר ה׳, ובשנים ההן עמד המשכן בשילה. אין בכתובים תיאור של היום. מן הפסוק ״כל קהל עדת ישראל״ למדה המשנה שהפסח נשחט בשלוש כיתות.',
          ],
          more: [src('devarim', '16:5–6', 'טז, ה–ו', 'The Pesach is brought only at the chosen place.', 'הפסח נזבח רק במקום אשר יבחר ה׳.')],
        },
      },
    },
    {
      id: 'pesach_mizrakim', durationSec: 16, lighting: 'tamid_afternoon', audioCue: 'crowd',
      props: ['pesach_mizrakim', 'pesach_crowd'],
      look: ({ bowlRow: { from, to } }) => [(from[0] + to[0]) / 2, from[1], (from[2] + to[2]) / 2], shot: [[-11, 6.5, -12], [1, 1.6, 2], 48],
      shots: { tent: [[-8, 4.6, -7], [0.5, 1.8, 1], 46], bayis_shlishi: [[-8.1, 6.5, -12], [1, 1.6, 2], 48] },
      title: ['A row of silver and a row of gold', 'שורה שכולה כסף ושורה שכולה זהב'],
      subtitle: ['Bowls that cannot be set down', 'מזרקים שאין להם שוליים'],
      badge: ['14 Nissan, afternoon', 'י״ד בניסן, אחר הצהריים'],
      narration: [
        'An Israelite slaughters the lamb and a Kohen catches the blood. Kohanim stand in rows from there to the altar. One row holds only silver bowls and the next only gold. Each Kohen takes a full bowl and hands back an empty one. The Kohen nearest the altar dashes the blood once, toward the Yesod.',
        'ישראל שוחט והכהן מקבל את הדם. הכהנים עומדים שורות שורות עד המזבח: שורה שכולה כסף, ושורה שכולה זהב. כל כהן מקבל את המלא ומחזיר את הריקן. הכהן הקרוב אצל המזבח זורק את הדם זריקה אחת כנגד היסוד.',
      ],
      sources: [
        src('mPesachim', '5:5–6', 'ה, ה–ו', 'The bowls have no flat base, so that no one can set them down and let the blood congeal.', 'לא היו לבזיכים שוליים, שמא יניחום ויקרש הדם.'),
        src('bPesachim', '64b', 'סד ע״ב', 'Silver and gold are kept in separate rows because it is more beautiful.', 'הכסף והזהב אינם מעורבים, מפני שכך יפה יותר.'),
        src('korbanPesach', '1:13–14', 'א, יג–יד', 'The blood passes from hand to hand, so that many share in the mitzvah.', 'הדם עובר מיד ליד כדי שיתעסקו רבים במצווה.'),
      ],
      eras: {
        mishkan: {
          title: ['Bowls passed from hand to hand', 'מזרקים עוברים מיד ליד'],
          subtitle: ['Bronze bowls in the Mishkan', 'מזרקי נחושת במשכן'],
          narration: [
            'The bowls of the altar in the Mishkan are bronze. After Nadav and Avihu died the only Kohanim were Aharon, Elazar and Isamar, and they bring the blood to the altar. The long rows belong to the Second Temple: one row held only silver bowls, and the next only gold.',
            'מזרקי המזבח במשכן עשויים נחושת. לאחר מות נדב ואביהוא לא היו כהנים אלא אהרן, אלעזר ואיתמר, והם מביאים את הדם אל המזבח. השורות הארוכות הן מן הבית השני: שורה שכולה כסף ושורה שכולה זהב.',
          ],
          more: [
            src('shmos', '27:3', 'כז, ג', 'All the vessels of this altar are bronze.', 'כל כלי המזבח הזה נחושת.'),
            src('bamidbar', '3:4', 'ג, ד', 'Elazar and Isamar serve with Aharon.', 'אלעזר ואיתמר מכהנים עם אהרן אביהם.'),
          ],
        },
        shiloh: {
          title: ['Bowls passed from hand to hand', 'מזרקים עוברים מיד ליד'],
          subtitle: ['The bronze bowls of the Mishkan', 'מזרקי הנחושת של המשכן'],
          narration: [
            'The bowls of this altar are the bronze bowls of the Mishkan. The blood passes from hand to hand to the Kohen nearest the altar, so that many share in the mitzvah. In the Second Temple the rows were long: one row held only silver bowls, and the next only gold.',
            'מזרקי המזבח הזה הם מזרקי הנחושת של המשכן. הדם עובר מיד ליד עד הכהן הקרוב אצל המזבח, כדי שיתעסקו רבים במצווה. בבית השני היו השורות ארוכות: שורה שכולה כסף ושורה שכולה זהב.',
          ],
          more: [src('shmos', '27:3', 'כז, ג', 'All the vessels of this altar are bronze.', 'כל כלי המזבח הזה נחושת.')],
        },
        bayis_rishon: {
          narration: [
            'Shlomo made a hundred golden bowls for the House. In the days of Chizkiyahu the Kohanim dashed the blood that they took from the hands of the Levi’im. The Mishnah describes the rows: one holds only silver bowls and the next only gold. Each Kohen takes a full bowl and hands back an empty one.',
            'שלמה עשה לבית מאה מזרקי זהב. בימי חזקיהו זרקו הכהנים את הדם מיד הלויים. המשנה מתארת את השורות: שורה שכולה כסף ושורה שכולה זהב, וכל כהן מקבל את המלא ומחזיר את הריקן.',
          ],
          more: [
            src('divrei2', '4:8', 'ד, ח', '“He made a hundred golden bowls.”', '״ויעש מזרקי זהב מאה״.'),
            src('divrei2', '30:16', 'ל, טז', 'The Kohanim take the blood from the Levi’im.', '״הכהנים זרקים את הדם מיד הלוים״.'),
          ],
        },
      },
    },
    {
      id: 'pesach_hallel', durationSec: 15, lighting: 'tamid_afternoon', audioCue: 'levite_song',
      props: ['pesach_levites', 'pesach_mizrakim', 'pesach_crowd'],
      look: (site) => site.duchan, shot: [[-7.5, 6.8, 27.5], [1.5, 1.2, -2.5], 48],
      shots: { tent: [[-4.5, 3.2, 9.5], [0.5, 1.9, -1.5], 50], bayis_rishon: [[-9.5, 4, 22], [-2.3, 1.6, 0], 46], bayis_shlishi: [[-12, 4.4, 21], [-2.5, 1.6, 0], 46] },
      title: ['Hallel over every group', 'הלל על כל כת'],
      subtitle: ['When they finish, they begin again', 'גמרו – שנו, ואם שנו – שילשו'],
      badge: ['14 Nissan, afternoon', 'י״ד בניסן, אחר הצהריים'],
      narration: [
        'While the offerings are brought, the Levi’im sing Hallel. If they finish it they begin again, and then a third time, though in fact they never came to a third. A flute plays before the altar. At every reading the trumpets sound tekiah, teruah and tekiah.',
        'כל זמן ששוחטים ומקריבים קוראים הלויים את ההלל. גמרו – שנו, ואם שנו – שילשו, אף על פי שלא שילשו מימיהם. החליל מכה לפני המזבח, ועל כל קריאה וקריאה תוקעים, מריעים ותוקעים.',
      ],
      sources: [
        src('mPesachim', '5:7', 'ה, ז', 'Rabbi Yehudah says that the third group never came to “I love that Hashem hears”, because it was small.', 'רבי יהודה אומר: מימיה של כת שלישית לא הגיעה ל״אהבתי כי ישמע ה׳״, מפני שעמה מועטים.'),
        src('mArachin', '2:3', 'ב, ג', 'The flute plays before the altar when the Pesach is slaughtered.', 'החליל מכה לפני המזבח בשחיטת הפסח.'),
        src('korbanPesach', '1:11–12', 'א, יא–יב', 'Hallel, and three blasts at every reading.', 'ההלל, ושלוש תקיעות על כל קריאה.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          narration: [
            `How the song was sung over the Korban Pesach ${here} is not recorded. Hashem commanded Israel to sound the two silver trumpets over their offerings on the festivals. The Mishnah describes the Second Temple: the Levi’im sing Hallel over each group, and a flute plays before the altar.`,
            `לא נתפרש כיצד נאמרה השירה על קרבן הפסח ${hereHe}. ה׳ ציווה את ישראל לתקוע בשתי חצוצרות הכסף על קרבנותיהם במועדים. המשנה מתארת את הבית השני: הלויים קוראים את ההלל על כל כת, והחליל מכה לפני המזבח.`,
          ],
          more: [src('bamidbar', '10:10', 'י, י', 'Trumpets over the offerings on the festivals.', 'תקיעה על הקרבנות במועדים.')],
        })),
        bayis_rishon: {
          narration: [
            'In the days of Yoshiyahu “the singers, the sons of Asaf, stood at their places, as David commanded”. The Mishnah tells how they sing: Hallel over each group, again and again until the group has finished, with a flute before the altar and trumpets at every reading.',
            'בימי יאשיהו נאמר ״והמשררים בני אסף על מעמדם כמצות דויד״. המשנה מפרשת את סדר השירה: קוראים את ההלל על כל כת, גומרים ושונים עד שהכת מסיימת, החליל מכה לפני המזבח, ועל כל קריאה תוקעים בחצוצרות.',
          ],
          more: [src('divrei2', '35:15', 'לה, טו', 'The singers at their places.', 'המשוררים על מעמדם.')],
        },
      },
    },
    {
      id: 'pesach_maklos', durationSec: 17, lighting: 'tamid_afternoon', audioCue: 'water',
      props: ['pesach_maklos', 'pesach_washing'],
      look: (site) => site.staves, shot: [[15.5, 5.5, -10.5], [-2, 1.6, 1], 50],
      shots: { tent: [[7, 3.6, 7], [0, 2, -1], 50], bayis_shlishi: [[21, 5, -4], [-4, 1.4, 1.4], 48] },
      title: ['Hooks and staves', 'אונקליות ומקלות'],
      subtitle: ['Two men share one staff', 'מקל אחד על כתפי שניים'],
      badge: ['14 Nissan, toward evening', 'י״ד בניסן, לפנות ערב'],
      narration: [
        'Iron hooks are fixed in the walls and pillars, and the offerings are hung on them to be flayed. Whoever finds no place takes a thin, smooth staff resting on two shoulders. With the Pesach, pilgrims may also bring the voluntary Chagigas Arba’ah Asar when many share one lamb and Erev Pesach falls on a weekday. When Erev Pesach falls on Shabbos, no one carries his offering home until dark: the first group goes out and sits on Har HaBayis, the second sits in the Cheil, and the third stays in its place in the Azarah. After dark they go out and roast (Pesachim 5:10). R’ Eliezer says that on Shabbos no staves are used, and each man lays his hand on the other’s shoulder and hangs the offering there. The Azarah is washed with water.',
        'אונקליות של ברזל קבועות בכתלים ובעמודים, ובהן תולים את הפסחים ומפשיטים. מי שאין לו מקום נוטל מקל דק וחלק על כתפי שניים. כשערב פסח חל בחול והחבורה מרובה מביאים גם חגיגת ארבעה עשר. וכשערב פסח חל בשבת אין איש מוליך את פסחו לביתו עד שתחשך: הכת הראשונה יוצאת ויושבת בהר הבית, השנייה בחיל, והשלישית עומדת במקומה בעזרה. חשכה, יצאו וצלו את פסחיהם (פסחים ה, י). רבי אליעזר אומר שבשבת אין משתמשים במקלות, אלא מניח ידו על כתף חברו ויד חברו על כתפו, ותולה ומפשיט. את העזרה רוחצים במים.',
      ],
      sources: [
        src('mPesachim', '5:8–10, 6:3–4', 'ה, ח–י; ו, ג–ד', 'Hooks and staves, R’ Eliezer on Shabbos, where each of the three groups waits until dark on Shabbos, Chagigas Arba’ah Asar, and washing.', 'האונקליות והמקלות, דעת רבי אליעזר בשבת, מקום ההמתנה של כל אחת משלוש הכתות בשבת, חגיגת ארבעה עשר והדחת העזרה.'),
        src('mMiddos', '3:5', 'ג, ה', 'North of the altar stand eight short pillars with blocks of cedar, iron hooks and marble tables.', 'בצפון המזבח שמונה עמודים ננסים, רביעים של ארז, אונקליות של ברזל ושולחנות של שיש.'),
        src('korbanPesach', '1:14–17', 'א, יד–יז', 'The hooks and staves, the washing after the third group, and the waiting of the three groups on Shabbos.', 'התלייה וההפשטה, רחיצת העזרה אחרי הכת השלישית, והמתנת שלוש הכתות בשבת.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          props: ['pesach_maklos', 'pesach_crowd'],
          narration: [
            `The Mishnah describes how the offerings were flayed in the Second Temple: on iron hooks in the walls and pillars, or on a thin, smooth staff that two men carried on their shoulders. No source describes it ${here}. The staves are shown, because this court has no pillars with hooks.`,
            `המשנה מתארת כיצד הפשיטו את הפסחים בבית השני: על אונקליות של ברזל שבכתלים ובעמודים, או על מקל דק וחלק שעל כתפי שני אנשים. אין מקור לסדר הזה ${hereHe}. מוצגים כאן המקלות, שהרי אין בחצר הזאת עמודים עם אונקליות.`,
          ],
        })),
        bayis_rishon: {
          narration: [
            'In the days of Yoshiyahu the Kohanim dashed the blood while the Levi’im flayed the offerings. The Mishnah describes the tools: iron hooks in the walls and pillars, and thin, smooth staves. Two men rest a staff on their shoulders and hang the offering between them.',
            'בימי יאשיהו זרקו הכהנים את הדם והלויים הפשיטו. המשנה מתארת את הכלים: אונקליות של ברזל בכתלים ובעמודים, ומקלות דקים וחלקים. שני אנשים מניחים מקל על כתפיהם ותולים עליו את הפסח.',
          ],
          more: [src('divrei2', '35:11', 'לה, יא', 'The Kohanim dash the blood and the Levi’im flay.', '״ויזרקו הכהנים מידם והלוים מפשיטים״.')],
        },
        bayis_shlishi: {
          more: [src('yechezkel', '40:39–43', 'מ, לט–מג', 'The tables at the north gate of the inner court.', 'השולחנות שבשער הצפוני של החצר הפנימית.')],
        },
      },
    },
  ],
}

// ---------------------------------------------------------------------------
// Shavuos
// ---------------------------------------------------------------------------

const forTheLand = src('devarim', '26:1–2', 'כו, א–ב',
  '“When you come into the Land…” the first of the fruit is put in a basket and brought to the chosen place.',
  '״והיה כי תבוא אל הארץ״: ראשית הפרי ניתנת בטנא ומובאת אל המקום אשר יבחר ה׳.')

const SHAVUOS: EventDraft = {
  id: 'shavuos',
  title: ['Shavuos · Bikkurim and Shtei HaLechem', 'שבועות · ביכורים ושתי הלחם'],
  subtitle: ['First fruits, and bread from the new wheat', 'ראשית הפרי ולחם מן החיטה החדשה'],
  badge: ['6 Sivan', 'ו׳ בסיוון'],
  overview: [
    'From Shavuos on, people bring the first fruits of their land to the Mikdash with a flute and with song. On the day itself two loaves of new wheat are waved before Hashem with two lambs.',
    'מחג השבועות ואילך מביאים ישראל את ביכורי ארצם למקדש בחליל ובשיר. בעצם היום מניפים לפני ה׳ שתי לחם מן החיטה החדשה עם שני כבשים.',
  ],
  notes: {
    mishkan: note('not_practised', [
      'The first fruits and the two loaves are mitzvos of the Land. In Mishnah Menachos, Ben Nannas says that in the wilderness the two lambs were offered for forty years without loaves. Rabbi Shimon says that these lambs too began only when Israel came into the Land.',
      'הביכורים ושתי הלחם הם מצוות הנוהגות מן הכניסה לארץ. במשנת מנחות אומר בן ננס שבמדבר קרבו הכבשים ארבעים שנה בלא לחם. רבי שמעון אומר שאף כבשים אלו לא קרבו אלא משבאו לארץ.',
    ],
    src('mMenachos', '4:3', 'ד, ג', 'The lambs without loaves in the wilderness.', 'כבשים בלא לחם במדבר.'),
    src('vayikra', '23:10', 'כג, י', '“When you come into the Land.”', '״כי תבאו אל הארץ״.'), forTheLand),
    givon: givonStudy,
    shiloh: note('commanded', [
      'Sifri explains that “the place that Hashem will choose” is Shiloh and the Mikdash, so first fruits were brought to Shiloh. Elkanah went up there every year. No book describes the way in which the first fruits were brought.',
      'בספרי נדרש: ״אל המקום אשר יבחר ה׳״ – ״זה שילה ובית עולמים״, ומכאן שהביאו ביכורים לשילה. אלקנה היה עולה לשילה מימים ימימה. אין בכתובים תיאור של הבאת הביכורים שם.',
    ],
    src('sifriDevarim', '26:2', 'כו, ב', 'The chosen place is Shiloh and the Mikdash.', '״זה שילה ובית עולמים״.'),
    src('shmuel1', '1:3', 'א, ג', 'Elkanah goes up to Shiloh every year.', 'אלקנה עולה לשילה מימים ימימה.')),
    bayis_rishon: note('commanded', [
      'Shlomo brought the offerings of the three festivals every year, “on the festival of Matzos, on the festival of Shavuos and on the festival of Sukkos”. The loaves and the first fruits are commanded in the Torah. The procession is described by the Mishnah, for the Second Temple.',
      'שלמה העלה קרבנות בכל שנה ״בחג המצות ובחג השבעות ובחג הסכות״. שתי הלחם והביכורים הם מצוות התורה. העלייה עם הביכורים מתוארת במשנה, על הבית השני.',
    ], src('divrei2', '8:12–13', 'ח, יב–יג', 'The offerings of Shlomo on the three festivals.', 'קרבנות שלמה בשלוש הרגלים.')),
    bayis_sheni_ezra: note('recorded', [
      'In the days of Nechemyah the people made a covenant “to bring the first fruits of our soil and the first fruits of every tree, year by year, to the House of Hashem”.',
      'בימי נחמיה כרת העם אמנה: ״ולהביא את בכורי אדמתנו ובכורי כל פרי כל עץ שנה בשנה לבית ה׳״.',
    ], src('nechemyah', '10:36', 'י, לו', 'The first fruits in the covenant of Nechemyah.', 'הביכורים באמנה שבימי נחמיה.')),
    bayis_sheni: note('recorded', [
      'The third chapter of Mishnah Bikkurim describes the whole way, from the town to the altar. “Even King Agrippas takes the basket on his shoulder and enters until he reaches the Azarah.”',
      'הפרק השלישי של משנת ביכורים מתאר את כל הדרך, מן העיר ועד המזבח. ״אפילו אגריפס המלך נוטל הסל על כתפו ונכנס עד שמגיע לעזרה״.',
    ], src('mBikkurim', '3:2–8', 'ג, ב–ח', 'The order of Bikkurim.', 'סדר הבאת הביכורים.')),
    bayis_shlishi: note('awaited', [
      'Yechezkel gives the first of all the first fruits to the Kohanim of the future House. The procession is shown here as the Mishnah describes it.',
      'יחזקאל מייעד לכהנים שבבית העתיד את ״ראשית כל בכורי כל״. הבאת הביכורים מוצגת כאן כפי שהיא מתוארת במשנה.',
    ],
    src('yechezkel', '44:30', 'מד, ל', 'The first fruits belong to the Kohanim.', 'ראשית הביכורים לכהנים.'),
    src('mBikkurim', '3:2–8', 'ג, ב–ח', 'The order of Bikkurim.', 'סדר הבאת הביכורים.')),
  },
  stages: [
    {
      id: 'shavuos_procession', durationSec: 16, lighting: 'tamid_morning', audioCue: 'flute',
      props: ['shavuos_bikkurim'],
      look: (site) => site.ox, shot: [[-11, 4.5, 8], [5, 1.8, -1], 46],
      shots: { tent: [[-8.5, 4.5, 8.5], [5, 1.8, -1], 46], shiloh: [[-8.5, 4.5, 10], [5, 1.8, -1], 46] },
      title: ['The procession of Bikkurim', 'העלייה עם הביכורים'],
      subtitle: ['An ox with gilded horns walks first', 'השור הולך לפניהם וקרניו מצופות זהב'],
      badge: ['From Shavuos on', 'מעצרת ואילך'],
      narration: [
        'An ox walks before them, its horns overlaid with gold and a crown of olive on its head. A flute plays until they reach Har HaBayis. There each one lifts his basket to his own shoulder. The rich bring baskets of silver and gold, and the poor bring baskets of peeled willow.',
        'השור הולך לפניהם, קרניו מצופות זהב ועטרת של זית בראשו. החליל מכה לפניהם עד שמגיעים להר הבית, ושם נוטל כל אחד את סלו על כתפו. העשירים מביאים ביכוריהם בקלתות של כסף ושל זהב, והעניים בסלי נצרים של ערבה קלופה.',
      ],
      sources: [
        src('mBikkurim', '3:3–5', 'ג, ג–ה', 'The ox, the flute and the baskets. The young doves on the baskets are offered as burnt offerings.', 'השור, החליל והסלים. הגוזלות שעל גבי הסלים היו עולות.'),
        src('mBikkurim', '3:8', 'ג, ח', 'Baskets of silver and gold, and baskets of peeled willow.', 'קלתות של כסף ושל זהב, וסלי נצרים של ערבה קלופה.'),
        src('bikkurim', '4:16', 'ד, טז', 'The journey to Jerusalem.', 'סדר העלייה לירושלים.'),
      ],
      eras: {
        mishkan: {
          subtitle: ['A mitzvah that waits for the Land', 'מצווה שחובתה בארץ'],
          narration: [
            'The first fruits are due only after Israel have come into the Land and settled it, so no procession came to the Mishkan in the wilderness. The scene shows the mitzvah as the Mishnah describes it: an ox with gilded horns, a flute, and people who carry the first of their fruit in baskets.',
            'חובת הביכורים חלה רק לאחר ירושת הארץ וישיבתה, ולכן לא הובאו ביכורים למשכן במדבר. המעמד מציג את המצווה כפי שהיא מתוארת במשנה: שור שקרניו מצופות זהב, חליל, ועולים הנושאים בסליהם את ראשית פירותיהם.',
          ],
          more: [forTheLand],
        },
        shiloh: {
          narration: [
            'Sifri says that first fruits were brought to Shiloh. The way there is not described. The Mishnah describes the later road to Jerusalem: an ox with gilded horns walks first, a flute plays, and at the end each one lifts his basket to his own shoulder.',
            'בספרי נאמר שהביכורים הובאו גם לשילה. סדר העלייה לשם לא נתפרש. המשנה מתארת את הדרך לירושלים: השור הולך בראש וקרניו מצופות זהב, החליל מכה, ובסוף הדרך נוטל כל אחד את סלו על כתפו.',
          ],
          more: [src('sifriDevarim', '26:2', 'כו, ב', 'The chosen place is Shiloh and the Mikdash.', '״זה שילה ובית עולמים״.')],
        },
        bayis_rishon: {
          narration: [
            '“You shall put it in a basket and go to the place that Hashem will choose.” The Mishnah describes the road to the Second Temple: an ox with gilded horns walks first, a flute plays, and at Har HaBayis each one lifts his basket to his own shoulder. The same procession is shown here.',
            '״ושמת בטנא והלכת אל המקום אשר יבחר ה׳״. המשנה מתארת את הדרך לבית השני: השור הולך בראש וקרניו מצופות זהב, החליל מכה, ובהר הבית נוטל כל אחד את סלו על כתפו. אותה עלייה מוצגת כאן.',
          ],
          more: [forTheLand],
        },
      },
    },
    {
      id: 'shavuos_mikra_bikkurim', durationSec: 17, lighting: 'tamid_morning', audioCue: 'levite_song',
      props: ['shavuos_waving'],
      look: (site) => site.basket, shot: [[-6.5, 3.4, 6], [0.5, 1.9, -0.5], 42],
      title: ['The declaration over the first fruits', 'מקרא ביכורים'],
      subtitle: ['Waved at the side of the altar', 'תנופה בצד המזבח'],
      badge: ['From Shavuos to Sukkos', 'מעצרת ועד החג'],
      narration: [
        'The Levi’im sing: “I will exalt You, Hashem, for You have raised me up.” The man lowers the basket from his shoulder and holds it by the rim. The Kohen puts his hand beneath it, and they wave it. He finishes the passage “An Aramean sought to destroy my father”, sets the basket beside the altar, bows and leaves.',
        'הלויים משוררים: ״ארוממך ה׳ כי דליתני״. המביא מוריד את הסל מעל כתפו ואוחזו בשפתיו, הכהן מניח ידו תחתיו, והם מניפים. הוא קורא ״ארמי אבד אבי״ עד שהוא גומר את כל הפרשה, מניח את הסל בצד המזבח, משתחווה ויוצא.',
      ],
      sources: [
        src('devarim', '26:3–10', 'כו, ג–י', 'The declaration.', 'מקרא ביכורים.'),
        src('mBikkurim', '3:4, 3:6', 'ג, ד; ג, ו', 'The song of the Levi’im, the waving and the reading.', 'שירת הלויים, התנופה והקריאה.'),
        src('bikkurim', '3:12–13', 'ג, יב–יג', 'The basket is set at the south-west corner of the altar, on its south side.', 'מניחים את הסל בקרן דרומית מערבית של המזבח, בדרומה של קרן.'),
      ],
      eras: {
        mishkan: {
          narration: [
            'The declaration begins: “I declare today that I have come to the Land.” It could not be said in the wilderness. The scene shows the mitzvah as the Mishnah describes it: the man holds the basket by the rim, the Kohen puts his hand beneath it, and they wave it beside the altar.',
            'בקריאה נאמר ״הגדתי היום״ ו״כי באתי אל הארץ״, ולכן לא ניתן היה לאומרה במדבר. המעמד מציג את המצווה כפי שהיא מתוארת במשנה: המביא אוחז את הסל בשפתיו, הכהן מניח ידו תחתיו, והם מניפים אותו בצד המזבח.',
          ],
        },
      },
    },
    {
      id: 'shavuos_shtei_halechem', durationSec: 18, lighting: 'midday', audioCue: 'levite_song',
      props: ['shavuos_loaves', 'shavuos_lambs'],
      look: (site) => site.loaves, shot: [[6.3, 3.4, 4.5], [0, 1.7, 0], 40],
      shots: { tent: [[6.4, 3.4, 4.6], [-0.4, 1.5, 0], 44] },
      title: ['The two loaves', 'שתי הלחם'],
      subtitle: ['The first bread of the new wheat', 'ביכורי קציר חיטים'],
      badge: ['Shavuos', 'חג השבועות'],
      narration: [
        'Two loaves of new wheat are baked as chametz. Each is seven tefachim long, four wide and four fingers high, with horns at its corners. They are waved twice — first alongside the two live lambs (Tenufah beChayim) and again after slaughter with their breasts and thighs — out and back, up and down. These Kivsei Atzeres (Zivchei Shalmei Tzibur) are the only communal Shelamim and are Kodshei Kodashim, eaten by male Kohanim inside the Azarah. One loaf goes to the Kohen Gadol, and the rest of the Kohanim share the second.',
        'שתי הלחם באות מן החיטה החדשה ונאפות חמץ. אורך כל אחת שבעה טפחים, רוחבה ארבעה וגובהה ארבע אצבעות, ולה קרנות. מניפים אותן פעמיים — תחילה עם שני הכבשים כשהם חיים (תנופה בחיים) ושנית לאחר שחיטתם עם החזה והשוק — מוליך ומביא, מעלה ומוריד. כבשי עצרת (זבחי שלמי ציבור) הם השלמים הציבוריים היחידים ודינם קדשי קדשים הנאכלים לזכרי כהונה בעזרה. כהן גדול נוטל אחת מהן, והשנייה מתחלקת לכל המשמרות.',
      ],
      sources: [
        src('vayikra', '23:17–20', 'כג, יז–כ', 'Two loaves of chametz, waved with two lambs.', 'שתי לחם חמץ, תנופה עם שני כבשים.'),
        src('mMenachos', '5:6, 11:4', 'ה, ו; יא, ד', 'The waving, and the size of the loaves.', 'סדר התנופה, ומידות הלחם.'),
        src('temidin', '8:10–11', 'ח, י–יא', 'Each loaf is four fingers high. One is for the Kohen Gadol.', 'גובה כל חלה ארבע אצבעות. אחת מהן לכהן גדול.'),
      ],
      eras: {
        mishkan: {
          props: ['shavuos_lambs'],
          title: ['Two lambs without loaves', 'כבשים בלא לחם'],
          subtitle: ['A dispute in the Mishnah', 'מחלוקת במשנה'],
          narration: [
            'The two loaves come only from wheat of the Land. Ben Nannas says that for forty years in the wilderness Israel offered the two lambs without loaves. Rabbi Shimon says that these lambs too were first offered when Israel came into the Land. The scene follows Ben Nannas.',
            'שתי הלחם אינן באות אלא מחיטי הארץ. בן ננס אומר שבמדבר קרבו שני הכבשים ארבעים שנה בלא לחם. רבי שמעון אומר שאף כבשים אלו לא קרבו אלא משבאו לארץ. המעמד מוצג כדברי בן ננס.',
          ],
          sources: [
            src('mMenachos', '4:3', 'ד, ג', 'The views of Ben Nannas and Rabbi Shimon.', 'דברי בן ננס ורבי שמעון.'),
            src('mMenachos', '8:1', 'ח, א', 'The Omer and the two loaves come only from the new grain and from the Land.', 'העומר ושתי הלחם אינם באים אלא מן החדש ומן הארץ.'),
            src('vayikra', '23:17–20', 'כג, יז–כ', 'The two loaves and the two lambs.', 'שתי הלחם ושני הכבשים.'),
          ],
        },
      },
    },
    {
      id: 'shavuos_new_harvest', durationSec: 16, lighting: 'midday', audioCue: 'crowd',
      props: ['shavuos_loaves', 'shavuos_lambs', 'shavuos_waving'],
      look: (site) => site.loaves, shot: [[16, 8, 13], [-28, 12, -4], 56],
      shots: { bayis_sheni: [[10, 8.6, 10.6], [0, 1.9, 0], 56] },
      title: ['New grain in the Mikdash', 'תבואה חדשה במקדש'],
      subtitle: ['The two loaves open the new harvest', 'שתי הלחם מתירות את החדש במקדש'],
      badge: ['Shavuos', 'חג השבועות'],
      narration: [
        'On the second day of Pesach the Omer permits the new grain everywhere else. The two loaves permit it in the Mikdash. From now on flour offerings are brought from the new wheat, and first fruits are accepted. Those who come up for the festival bring burnt offerings, for “they shall not appear before Hashem empty-handed”.',
        'העומר שבפסח מתיר את החדש במדינה, ושתי הלחם מתירות אותו במקדש. מעתה מביאים מנחות מן התבואה החדשה ומקבלים ביכורים. העולים לרגל מביאים עולות ראייה, שנאמר ״ולא יראה את פני ה׳ ריקם״.',
      ],
      sources: [
        src('mMenachos', '10:6', 'י, ו', 'The Omer permits outside, and the two loaves permit in the Mikdash.', 'העומר היה מתיר במדינה, ושתי הלחם במקדש.'),
        src('devarim', '16:16', 'טז, טז', '“They shall not appear before Hashem empty-handed.”', '״ולא יראה את פני ה׳ ריקם״.'),
        src('temidin', '8:2', 'ח, ב', 'The loaves come from new wheat.', 'שתי הלחם באות מן החיטים החדשות.'),
      ],
      eras: {
        mishkan: {
          props: ['shavuos_lambs'],
          title: ['Waiting for the Land', 'מצפים לארץ'],
          subtitle: ['Until then the people ate manna', 'עד אז אכלו את המן'],
          narration: [
            'In the wilderness the people ate manna and had no harvest. After they came into the Land, the Omer permitted the new grain everywhere and the two loaves permitted it in the Mikdash. From then on flour offerings and first fruits were brought from each new harvest.',
            'במדבר אכלו בני ישראל את המן ולא היה להם קציר. משנכנסו לארץ התיר העומר את החדש במדינה, ושתי הלחם התירו אותו במקדש. מאז הובאו מנחות וביכורים מן התבואה החדשה של כל שנה.',
          ],
          sources: [
            src('shmos', '16:35', 'טז, לה', 'The manna for forty years.', 'המן ארבעים שנה.'),
            src('mMenachos', '10:6', 'י, ו', 'The Omer permits outside, and the two loaves permit in the Mikdash.', 'העומר היה מתיר במדינה, ושתי הלחם במקדש.'),
          ],
        },
      },
    },
  ],
}

// ---------------------------------------------------------------------------
// Hakhel
// ---------------------------------------------------------------------------

const atBimah = (site: FestivalSite): Vec3 => site.bimah.center

const gatherThePeople = src('devarim', '31:10–12', 'לא, י–יב',
  '“Gather the people: the men, the women, the children and the stranger in your gates.”',
  '״הקהל את העם האנשים והנשים והטף וגרך אשר בשעריך״.')
const kingsPassage = src('mSotah', '7:8', 'ז, ח',
  'The order of the reading, and the eight blessings.',
  'סדר קריאת המלך, ושמונה הברכות.')

const HAKHEL: EventDraft = {
  id: 'hakhel',
  title: ['Hakhel · The King Reads the Torah', 'הקהל · קריאת המלך'],
  subtitle: ['The whole nation, once in seven years', 'כל העם, אחת לשבע שנים'],
  badge: ['Chol HaMoed Sukkos, after Shemittah', 'חול המועד סוכות, מוצאי שביעית'],
  overview: [
    'In the year after Shemittah, when the first day of Sukkos has passed, men, women and children gather in the Mikdash. From a wooden platform the king reads the book of Devarim, so that all may hear and learn.',
    'בשנה שאחרי השמיטה, במוצאי יום טוב הראשון של סוכות, נקהלים האנשים, הנשים והטף במקדש. מעל בימה של עץ קורא המלך בספר דברים, למען ישמעו ולמען ילמדו.',
  ],
  notes: {
    mishkan: note('not_practised', [
      'Moshe gave this command near the end of the forty years. It depends on the years of Shemittah, which were not yet counted, so Hakhel was not held in the wilderness. The platform of the Mishnah is shown in this court for teaching.',
      'משה ציווה על ההקהל בסוף ארבעים השנה. המצווה תלויה בשנת השמיטה, ועדיין לא התחילו למנות שמיטות, ולכן לא נעשה הקהל במדבר. הבימה שבמשנה מוצגת בחצר הזאת לשם לימוד.',
    ], gatherThePeople),
    givon: givonStudy,
    shiloh: note('commanded', [
      'No book describes a Hakhel at Shiloh. A reading before the whole people is recorded at Har Eival, where Yehoshua read all the words of the Torah to the men, the women, the children and the strangers among them.',
      'אין בכתובים תיאור של הקהל בשילה. קריאה לפני כל העם נזכרת בהר עיבל, שם קרא יהושע את כל דברי התורה נגד כל קהל ישראל, והנשים והטף והגר ההולך בקרבם.',
    ], src('yehoshua', '8:34–35', 'ח, לד–לה', 'Yehoshua reads the Torah to the whole people.', 'יהושע קורא את התורה לפני כל העם.'), gatherThePeople),
    bayis_rishon: note('commanded', [
      'No verse names a Hakhel in the First Temple. Two gatherings come close to it. Shlomo stood before all Israel on a platform of bronze, five amos long, five wide and three high. Yoshiyahu read the book of the covenant to the whole people, small and great.',
      'אין פסוק המזכיר הקהל בבית הראשון. שני מעמדות קרובים לו: שלמה עמד נגד כל קהל ישראל על כיור נחושת, חמש אמות אורכו, חמש רוחבו ושלוש קומתו, ויאשיהו קרא באוזני כל העם, מקטן ועד גדול, את דברי ספר הברית.',
    ],
    src('divrei2', '6:13', 'ו, יג', 'The bronze platform of Shlomo.', 'כיור הנחושת שעשה שלמה.'),
    src('melachim2', '23:1–3', 'כג, א–ג', 'Yoshiyahu reads the book of the covenant.', 'יאשיהו קורא בספר הברית.')),
    bayis_sheni_ezra: note('commanded', [
      'On the first of Tishrei Ezra read the Torah to the men, the women and all who could understand, from a tower of wood made for that purpose. On Sukkos he read every day. The verses do not call this Hakhel, and there was no king.',
      'באחד בתשרי קרא עזרא בתורה לפני האנשים והנשים וכל מבין לשמוע, על מגדל עץ אשר עשו לדבר. בחג הסוכות קרא יום ביום. הכתוב אינו קורא לזה הקהל, ולא היה אז מלך.',
    ], src('nechemyah', '8:1–4, 8:18', 'ח, א–ד; ח, יח', 'Ezra reads from the tower of wood, and on every day of Sukkos.', 'עזרא קורא על מגדל העץ, ובכל יום מימי החג.')),
    bayis_sheni: note('recorded', [
      'The Mishnah describes the reading of the king and tells of King Agrippas, who stood to read. The Gemara asks how a king could sit in the Azarah, and answers that the reading was in Ezras Nashim.',
      'המשנה מתארת את קריאת המלך ומספרת על אגריפס המלך, שעמד וקרא. הגמרא שואלת כיצד ישב המלך בעזרה, ומשיבה שהקריאה הייתה בעזרת נשים.',
    ], kingsPassage, src('bSotah', '41b', 'מא ע״ב', 'The reading was in Ezras Nashim.', 'הקריאה הייתה בעזרת נשים.')),
    bayis_shlishi: note('awaited', [
      '“From Tziyon will go forth Torah, and the word of Hashem from Jerusalem.” The plan of Yechezkel has no Ezras Nashim, so the platform stands here in the outer court.',
      '״כי מציון תצא תורה ודבר ה׳ מירושלם״. בתכנית הבית שביחזקאל לא נזכרה עזרת נשים, ולכן עומדת כאן הבימה בחצר החיצונה.',
    ], src('yeshayahu', '2:3', 'ב, ג', 'The Torah goes forth from Tziyon.', '״כי מציון תצא תורה״.'), gatherThePeople),
  },
  stages: [
    {
      id: 'hakhel_bimah', durationSec: 16, lighting: 'tamid_morning', audioCue: 'trumpets',
      props: ['hakhel_bimah', 'hakhel_people'],
      look: atBimah, shot: [[24, 13, 20], [-2, 2, -1], 52],
      shots: { tent: [[17, 10.5, 11], [-1, 1.6, -1], 50], shiloh: [[-13, 11, 15], [1.5, 1, -1.5], 50] },
      title: ['A platform of wood', 'בימה של עץ'],
      subtitle: ['Trumpets call the nation together', 'תוקעים בחצוצרות להקהיל את העם'],
      badge: ['After the first day of Sukkos', 'מוצאי יום טוב הראשון של חג'],
      narration: [
        'Trumpets sound through all Jerusalem to gather the people. A great platform of wood is brought and set up in the middle of Ezras Nashim. “Gather the people: the men, the women, the children and the stranger in your gates.” The small children are brought too, to give reward to those who bring them.',
        'תוקעים בחצוצרות בכל ירושלים כדי להקהיל את העם, ומביאים בימה גדולה של עץ ומעמידים אותה באמצע עזרת נשים. ״הקהל את העם האנשים והנשים והטף וגרך אשר בשעריך״. טף למה באים? כדי ליתן שכר למביאיהם.',
      ],
      sources: [
        gatherThePeople,
        src('mSotah', '7:8', 'ז, ח', 'A platform of wood. Its size is not given, and the carving and the ten amos are choices of the model.', 'בימה של עץ. מידותיה לא נתפרשו. הגילופים ועשר האמות הם בחירת המודל.'),
        src('chagigah', '3:4', 'ג, ד', 'The trumpets, and the place of the platform.', 'התקיעות, ומקום הבימה.'),
        src('bChagigah', '3a', 'ג ע״א', 'Why the small children come.', 'טף למה באים.'),
      ],
      eras: {
        mishkan: {
          subtitle: ['A command for the Land', 'מצווה לישיבת הארץ'],
          narration: [
            'Near the end of the forty years Moshe commanded: “Gather the people: the men, the women, the children and the stranger in your gates.” It was to be done once in seven years, in the Land. The platform is shown here for teaching, as the Mishnah describes it.',
            'בסוף ארבעים השנה ציווה משה: ״הקהל את העם האנשים והנשים והטף וגרך אשר בשעריך״. המצווה נאמרה לישיבת הארץ, אחת לשבע שנים. הבימה מוצגת כאן לשם לימוד, כפי שהיא מתוארת במשנה.',
          ],
        },
        shiloh: {
          subtitle: ['When all Israel comes to appear', '״בבוא כל ישראל לראות״'],
          narration: [
            'When all Israel came up for Sukkos after a year of Shemittah, the Torah was to be read “before all Israel, in their ears”. No book describes such a day at Shiloh. The platform of wood is the one that the Mishnah describes in the Second Temple.',
            'בבוא כל ישראל לחג הסוכות שאחרי שנת השמיטה, נצטוו לקרוא את התורה ״נגד כל ישראל באזניהם״. אין בכתובים תיאור של יום כזה בשילה. הבימה של עץ היא זו שהמשנה מתארת בבית השני.',
          ],
        },
        bayis_rishon: {
          narration: [
            '“Gather the people: the men, the women, the children and the stranger in your gates.” The wooden platform of the Mishnah is shown here in the great court. Shlomo too had spoken to all Israel from a platform. It was of bronze, five amos long, five wide and three high.',
            '״הקהל את העם האנשים והנשים והטף וגרך אשר בשעריך״. בימת העץ שבמשנה מוצגת כאן בחצר הגדולה. גם שלמה עמד נגד כל קהל ישראל על במה: כיור נחושת, חמש אמות אורכו, חמש רוחבו ושלוש קומתו.',
          ],
          more: [src('divrei2', '6:13', 'ו, יג', 'The bronze platform of Shlomo.', 'כיור הנחושת שעשה שלמה.')],
        },
        bayis_shlishi: {
          narration: [
            'Trumpets sound through all Jerusalem to gather the people. A great platform of wood stands in the outer court. “Gather the people: the men, the women, the children and the stranger in your gates.” The small children are brought too, to give reward to those who bring them.',
            'תוקעים בחצוצרות בכל ירושלים כדי להקהיל את העם. בימה גדולה של עץ עומדת בחצר החיצונה. ״הקהל את העם האנשים והנשים והטף וגרך אשר בשעריך״. טף למה באים? כדי ליתן שכר למביאיהם.',
          ],
        },
      },
    },
    {
      id: 'hakhel_passing_scroll', durationSec: 16, lighting: 'midday', audioCue: 'crowd',
      props: ['hakhel_bimah', 'hakhel_people', 'hakhel_scroll'],
      look: atBimah, shot: [[9, 6.4, 10], [0, 4, 0], 46],
      shots: { tent: [[6.2, 5.8, 8], [0, 2.7, 0], 48] },
      title: ['The scroll is passed to the king', 'ספר התורה עובר אל המלך'],
      subtitle: ['From hand to hand, to honour it', '״להדרו ברוב בני אדם״'],
      badge: ['Chol HaMoed Sukkos', 'חול המועד סוכות'],
      narration: [
        'The attendant of the synagogue takes the Sefer Torah and gives it to the head of the synagogue. He gives it to the Segan, the Segan gives it to the Kohen Gadol, and the Kohen Gadol gives it to the king. It passes through many hands to honour it. The king stands to receive it.',
        'חזן הכנסת נוטל ספר תורה ונותנו לראש הכנסת, ראש הכנסת נותנו לסגן, הסגן לכהן גדול וכהן גדול למלך, כדי להדרו ברוב בני אדם. המלך עומד ומקבל, ואם רצה יושב וקורא.',
      ],
      sources: [
        src('mSotah', '7:8', 'ז, ח', 'The order in which the scroll is passed.', 'סדר מסירת הספר.'),
        src('chagigah', '3:4', 'ג, ד', 'It passes through many hands to honour it.', '״כדי להדרו ברוב בני אדם״.'),
      ],
      eras: tents(() => ({
        narration: [
          'In the Second Temple the Sefer Torah passed from the attendant of the synagogue to its head, to the Segan, to the Kohen Gadol and to the king. It went through many hands to honour it. Moshe gave the scroll that he wrote to the Kohanim and the elders, and it was kept beside the Aron.',
          'בבית השני עבר ספר התורה מחזן הכנסת לראש הכנסת, ממנו לסגן, מן הסגן לכהן גדול ומכהן גדול למלך, כדי להדרו ברוב בני אדם. את ספר התורה שכתב נתן משה אל הכהנים ואל הזקנים, והוא הונח מצד ארון ברית ה׳.',
        ],
        more: [src('devarim', '31:9, 31:26', 'לא, ט; לא, כו', 'The scroll that Moshe wrote, and its place.', 'הספר שכתב משה, ומקומו מצד הארון.')],
      })),
    },
    {
      id: 'hakhel_king_reads', durationSec: 17, lighting: 'midday', audioCue: 'reading',
      props: ['hakhel_bimah', 'hakhel_people', 'hakhel_king'],
      look: atBimah, shot: [[-0.6, 7.56, -6.4], [1.4, 5.06, 0.4], 42],
      shots: { tent: [[-0.6, 6.06, -6.4], [1.2, 3.6, 0.4], 42] },
      title: ['The king reads Devarim', 'המלך קורא בספר דברים'],
      subtitle: ['From “Eleh HaDevarim” to the blessings and the curses', 'מתחילת ״אלה הדברים״ עד סוף ברכות וקללות'],
      badge: ['Chol HaMoed Sukkos', 'חול המועד סוכות'],
      narration: [
        'He reads from the beginning of Devarim to Shema, then “Vehayah im shamoa”, the tithes, the passage of the king, the blessings and the curses. King Agrippas stood to read, and the Sages praised him. At “You may not set a foreigner over you” his eyes filled with tears. They called to him: “You are our brother!”',
        'המלך קורא מתחילת ״אלה הדברים״ עד ״שמע״, ״שמע״, ״והיה אם שמוע״, ״עשר תעשר״, ״כי תכלה לעשר״, פרשת המלך, וברכות וקללות. אגריפס המלך עמד וקרא, ושבחוהו חכמים. כשהגיע ל״לא תוכל לתת עליך איש נכרי״ זלגו עיניו דמעות. אמרו לו: ״אחינו אתה, אחינו אתה״.',
      ],
      sources: [
        src('mSotah', '7:8', 'ז, ח', 'The passages of the reading, and King Agrippas.', 'פרשיות הקריאה, ומעשה אגריפס המלך.'),
        src('bSotah', '41b', 'מא ע״ב', 'The Gemara criticises those who answered him, because they flattered him.', 'הגמרא מגנה את העונים לו, מפני שהחניפו לו.'),
        src('chagigah', '3:3', 'ג, ג', 'The king may sit. If he stands, he is praised.', 'קורא כשהוא יושב, ואם קרא מעומד הרי זה משובח.'),
      ],
      eras: {
        mishkan: {
          title: ['The reading from Devarim', 'הקריאה בספר דברים'],
          narration: [
            'Moshe said: “You shall read this Torah before all Israel, in their ears.” The Mishnah teaches that the king reads from the beginning of Devarim to Shema, then “Vehayah im shamoa”, the tithes, the passage of the king, the blessings and the curses.',
            'משה אמר: ״תקרא את התורה הזאת נגד כל ישראל באזניהם״. במשנה שנינו שהמלך קורא מתחילת ״אלה הדברים״ עד ״שמע״, ״שמע״, ״והיה אם שמוע״, ״עשר תעשר״, ״כי תכלה לעשר״, פרשת המלך, וברכות וקללות.',
          ],
          sources: [gatherThePeople, kingsPassage],
        },
        shiloh: {
          title: ['The reading from Devarim', 'הקריאה בספר דברים'],
          narration: [
            '“In those days there was no king in Israel”, so a leader of the people is shown as the reader. The Mishnah gives the passages: from the beginning of Devarim to Shema, then “Vehayah im shamoa”, the tithes, the passage of the king, the blessings and the curses.',
            '״בימים ההם אין מלך בישראל״, ולכן מוצג כאן כקורא אחד ממנהיגי העם. אלו הפרשיות שבמשנה: מתחילת ״אלה הדברים״ עד ״שמע״, ״שמע״, ״והיה אם שמוע״, ״עשר תעשר״, ״כי תכלה לעשר״, פרשת המלך, וברכות וקללות.',
          ],
          sources: [src('shoftim', '21:25', 'כא, כה', '“In those days there was no king in Israel.”', '״בימים ההם אין מלך בישראל״.'), kingsPassage],
        },
        bayis_rishon: {
          narration: [
            'King Yoshiyahu gathered the whole people, small and great, and read the book of the covenant to them. At Hakhel the king reads from the beginning of Devarim to Shema, then “Vehayah im shamoa”, the tithes, the passage of the king, the blessings and the curses.',
            'יאשיהו המלך כינס את כל העם, מקטן ועד גדול, וקרא באוזניהם את דברי ספר הברית. בהקהל קורא המלך מתחילת ״אלה הדברים״ עד ״שמע״, ״שמע״, ״והיה אם שמוע״, ״עשר תעשר״, ״כי תכלה לעשר״, פרשת המלך, וברכות וקללות.',
          ],
          sources: [src('melachim2', '23:1–3', 'כג, א–ג', 'Yoshiyahu reads to the whole people.', 'יאשיהו קורא לפני כל העם.'), kingsPassage],
        },
        bayis_sheni_ezra: {
          narration: [
            'Ezra read the Torah from a tower of wood, “and the ears of all the people were to the book of the Torah”. At Hakhel the king reads from the beginning of Devarim to Shema, then “Vehayah im shamoa”, the tithes, the passage of the king, the blessings and the curses.',
            'עזרא קרא בתורה על מגדל עץ, ״ואזני כל העם אל ספר התורה״. בהקהל קורא המלך מתחילת ״אלה הדברים״ עד ״שמע״, ״שמע״, ״והיה אם שמוע״, ״עשר תעשר״, ״כי תכלה לעשר״, פרשת המלך, וברכות וקללות.',
          ],
          sources: [src('nechemyah', '8:3–4', 'ח, ג–ד', 'Ezra reads to the whole people.', 'עזרא קורא לפני כל העם.'), kingsPassage],
        },
        bayis_shlishi: {
          narration: [
            'The king reads from the beginning of Devarim to Shema, then “Vehayah im shamoa”, the tithes, the passage of the king, the blessings and the curses. He may sit to read. If he stands, he is praised, as King Agrippas was in the Second Temple.',
            'המלך קורא מתחילת ״אלה הדברים״ עד ״שמע״, ״שמע״, ״והיה אם שמוע״, ״עשר תעשר״, ״כי תכלה לעשר״, פרשת המלך, וברכות וקללות. הוא רשאי לשבת, ואם קרא מעומד הרי זה משובח, כאגריפס המלך בבית השני.',
          ],
        },
      },
    },
    {
      id: 'hakhel_as_at_sinai', durationSec: 15, lighting: 'tamid_afternoon', audioCue: 'reading',
      props: ['hakhel_bimah', 'hakhel_people', 'hakhel_king'],
      look: atBimah, shot: [[-30, 17, 22], [8, 1, -4], 50],
      shots: { tent: [[-4.5, 10.5, 17], [0.5, 1.2, -1.5], 50] },
      title: ['As on the day it was given', 'כיום שניתנה בו בסיני'],
      subtitle: ['Eight blessings after the reading', 'שמונה ברכות אחרי הקריאה'],
      badge: ['Chol HaMoed Sukkos', 'חול המועד סוכות'],
      narration: [
        'After the reading come eight blessings: for the Torah, the Avodah, thanksgiving, the festivals, the Mikdash, Israel, the Kohanim, and prayer. The Rambam writes that everyone must listen with awe and with trembling joy, as on the day when the Torah was given at Sinai, as if hearing it from Hashem.',
        'אחרי הקריאה מברכים שמונה ברכות: על התורה, על העבודה, על ההודיה, על הרגלים, על המקדש, על ישראל, על הכהנים ועל התפילה. כתב הרמב״ם שחייבים להקשיב ״באימה ויראה וגילה ברעדה כיום שניתנה בו בסיני״, וכל אחד יראה עצמו כאילו מפי הגבורה הוא שומע.',
      ],
      sources: [
        kingsPassage,
        src('chagigah', '3:4–6', 'ג, ד–ו', 'The blessings, and how the people listen.', 'הברכות, וחובת ההקשבה.'),
        src('devarim', '31:12–13', 'לא, יב–יג', '“So that they hear and so that they learn.”', '״למען ישמעו ולמען ילמדו״.'),
      ],
    },
  ],
}

// ---------------------------------------------------------------------------
// Yovel
// ---------------------------------------------------------------------------

const sanctifyTheYear = src('shemittah', '10:1', 'י, א',
  'The count of the years and the sanctifying of the fiftieth belong to the Great Beis Din alone.',
  'ספירת השנים וקידוש שנת החמישים מסורים לבית דין הגדול בלבד.')
const countedNotKept = src('shemittah', '10:3, 10:8', 'י, ג; י, ח',
  'In the Second Temple Yovel was counted so that Shemittah would fall in the right year. It is kept only when all the tribes live in the Land.',
  'בבית השני מנו יובלות כדי לקדש שמיטות. היובל נוהג רק בזמן שכל יושביה עליה.')
const exileOfTheTribes = src('bArachin', '32b', 'לב ע״ב',
  'Yovel ceased when Reuven, Gad and half of Menashe were exiled.',
  'משגלו שבט ראובן ושבט גד וחצי שבט מנשה בטלו יובלות.')

const YOVEL: EventDraft = {
  id: 'yovel',
  title: ['Yovel · The Fiftieth Year', 'יובל · שנת החמישים'],
  subtitle: ['Freedom through all the Land', '״וקראתם דרור בארץ לכל ישביה״'],
  badge: ['10 Tishrei, the fiftieth year', 'י׳ בתשרי, שנת החמישים'],
  overview: [
    'Beis Din counts seven times seven years and sanctifies the fiftieth. On Yom Kippur the shofar sounds through all the Land. Hebrew servants go home, and fields return to their families.',
    'בית דין סופר שבע פעמים שבע שנים ומקדש את שנת החמישים. ביום הכיפורים עובר קול השופר בכל הארץ, עבדים עבריים שבים לבתיהם, והשדות חוזרות לבעליהן.',
  ],
  notes: {
    mishkan: note('not_practised', [
      'The command was given at Sinai for the time “when you come into the Land”, so no Yovel was kept in the wilderness. Moshe gathered seventy elders and stood them round the Tent. From them the Mishnah learns that the Great Sanhedrin has seventy-one members.',
      'המצווה נאמרה בסיני לזמן ״כי תבאו אל הארץ״, ולכן לא נהג יובל במדבר. משה אסף שבעים זקנים והעמיד אותם סביבות האוהל. מכאן למדה המשנה שסנהדרי גדולה הייתה של שבעים ואחד.',
    ],
    src('vayikra', '25:1–10', 'כה, א–י', 'The command of Yovel.', 'מצוות היובל.'),
    src('bamidbar', '11:16, 11:24', 'יא, טז; יא, כד', 'The seventy elders round the Tent.', 'שבעים הזקנים סביבות האוהל.')),
    givon: givonStudy,
    shiloh: note('recorded', [
      'The Rambam writes that Israel began to count the years after fourteen years in the Land, so the first Yovel fell in the sixty-fourth year. The tribes received their parts of the Land by lot at Shiloh. To these parts the fields return at Yovel.',
      'כתב הרמב״ם שהתחילו למנות את השנים לאחר ארבע עשרה שנה לכניסתם לארץ, והיובל הראשון היה בשנת שישים וארבע. בשילה חולקה הארץ לשבטים בגורל, ולנחלות אלו חוזרות השדות ביובל.',
    ],
    src('shemittah', '10:2', 'י, ב', 'When the count began.', 'תחילת המניין.'),
    src('yehoshua', '18:1, 19:51', 'יח, א; יט, נא', 'The Land is divided by lot at Shiloh.', 'חלוקת הארץ בגורל בשילה.')),
    bayis_rishon: note('recorded', [
      'From the entry into the Land until the exile Israel counted seventeen Yovlos. The Yovel ceased to apply when the tribes of Reuven, Gad and half of Menashe were exiled, because the verse says “to all its inhabitants”.',
      'מן הכניסה לארץ ועד הגלות מנו ישראל שבעה עשר יובלות. משגלו שבט ראובן ושבט גד וחצי שבט מנשה בטלו היובלות, שנאמר ״וקראתם דרור בארץ לכל ישביה״ – בזמן שכל יושביה עליה.',
    ],
    src('shemittah', '10:3, 10:8', 'י, ג; י, ח', 'Seventeen Yovlos, and when they ceased.', 'שבעה עשר יובלות, ומתי בטלו.'), exileOfTheTribes),
    bayis_sheni_ezra: note('not_practised', [
      'Those who returned from Bavel counted the years of Yovel so that Shemittah would fall in the right year, but they did not keep Yovel itself, because most of the tribes were in exile. The scene shows the mitzvah for teaching.',
      'שבי הגולה מנו את שנות היובל כדי לקדש את השמיטות בזמנן, אבל היובל עצמו לא נהג, מפני שרוב השבטים היו בגולה. המעמד מוצג לשם לימוד.',
    ], countedNotKept, exileOfTheTribes),
    bayis_sheni: note('not_practised', [
      'In the Second Temple the years of Yovel were counted, but Yovel itself was not kept, because not all the tribes lived in the Land. The Great Sanhedrin sat in Lishkas HaGazis. The scene shows the mitzvah for teaching.',
      'בבית השני מנו את שנות היובל, אבל היובל עצמו לא נהג, מפני שלא היו כל השבטים על אדמתם. הסנהדרין הגדולה ישבה בלשכת הגזית. המעמד מוצג לשם לימוד.',
    ], countedNotKept, src('mMiddos', '5:4', 'ה, ד', 'The Great Sanhedrin in Lishkas HaGazis.', 'סנהדרי גדולה של ישראל בלשכת הגזית.')),
    bayis_shlishi: note('awaited', [
      'Yechezkel speaks of “the year of freedom”, when land that the prince gave to one of his servants returns to the prince. The Rambam writes that when Israel enter the Land again they will begin to count Shemittos and Yovlos.',
      'יחזקאל מזכיר את ״שנת הדרור״: מתנה שנתן הנשיא לאחד מעבדיו חוזרת אז אל הנשיא. כתב הרמב״ם שלעתיד לבוא, כשייכנסו ישראל לארץ, יתחילו למנות שמיטות ויובלות.',
    ],
    src('yechezkel', '46:17', 'מו, יז', '“The year of freedom.”', '״שנת הדרור״.'),
    src('shemittah', '12:16', 'יב, טז', 'The count will begin again.', 'יתחילו למנות שמיטות ויובלות.')),
  },
  stages: [
    {
      id: 'yovel_sanhedrin', durationSec: 17, lighting: 'tamid_morning', audioCue: 'crowd',
      props: ['yovel_sanhedrin'],
      look: (site) => site.sanhedrin, shot: [[2.5, 8.5, -9.5], [0, 1, 4], 62],
      shots: { tent: [[-9, 9, -15], [0, 1.5, 3], 50], bayis_sheni: [[2.5, 8.5, -7], [0, 1, 4], 68] },
      title: ['The Sanhedrin sanctifies the year', 'הסנהדרין מקדשת את השנה'],
      subtitle: ['Seventy-one in half a circle', 'שבעים ואחד, כחצי גורן עגולה'],
      badge: ['Tishrei, the fiftieth year', 'תשרי, שנת החמישים'],
      narration: [
        'Seventy-one elders sit in half a circle, so that all can see one another, and two scribes stand before them. Only the Great Beis Din counts the years and sanctifies the fiftieth. They sit in the half of Lishkas HaGazis that is not holy ground. In this era they counted the Yovel but did not keep it.',
        'שבעים ואחד זקנים יושבים כחצי גורן עגולה כדי שיהיו רואים זה את זה, ושני סופרים עומדים לפניהם. ספירת השנים וקידוש שנת החמישים מסורים לבית דין הגדול בלבד. הם יושבים בחציה של לשכת הגזית שהוא חול. בתקופה זו מנו את היובל ולא נהגו בו.',
      ],
      sources: [
        src('mSanhedrin', '1:6, 4:3', 'א, ו; ד, ג', 'The number of the elders, their half circle and the two scribes.', 'מניין הזקנים, חצי הגורן ושני הסופרים.'), sanctifyTheYear,
        src('habechirah', '5:17', 'ה, יז', 'Half of Lishkas HaGazis was holy ground and half was not. The Sanhedrin sat in the half that was not.', 'לשכת הגזית חצייה קודש וחצייה חול, ובחול היו הסנהדרין יושבים.'),
      ],
      eras: {
        mishkan: {
          title: ['The seventy elders', 'שבעים הזקנים'],
          subtitle: ['With Moshe they are seventy-one', 'ומשה על גביהם'],
          badge: ['In the wilderness', 'במדבר'],
          narration: [
            '“Gather for Me seventy men of the elders of Israel.” With Moshe they were seventy-one, the number of the Great Sanhedrin. The laws of Yovel were given at Sinai for the time when Israel would live in the Land, and only the Great Beis Din may count the years and sanctify the fiftieth.',
            '״אספה לי שבעים איש מזקני ישראל״. עם משה היו שבעים ואחד, כמניין סנהדרי גדולה. דיני היובל נאמרו בסיני לזמן שישבו ישראל בארץ, וספירת השנים וקידוש שנת החמישים מסורים לבית דין הגדול בלבד.',
          ],
          sources: [
            src('bamidbar', '11:16', 'יא, טז', '“Gather for Me seventy men.”', '״אספה לי שבעים איש״.'),
            src('mSanhedrin', '1:6', 'א, ו', 'The Great Sanhedrin is learned from the seventy elders and Moshe.', 'סנהדרי גדולה נלמדת משבעים הזקנים ומשה על גביהם.'), sanctifyTheYear,
          ],
        },
        shiloh: {
          narration: [
            'Seventy-one elders sit in half a circle, so that all can see one another, and two scribes stand before them. Only the Great Beis Din counts the years and sanctifies the fiftieth. Where they sat at Shiloh is not recorded, so they are shown outside the court.',
            'שבעים ואחד זקנים יושבים כחצי גורן עגולה כדי שיהיו רואים זה את זה, ושני סופרים עומדים לפניהם. ספירת השנים וקידוש שנת החמישים מסורים לבית דין הגדול בלבד. מקום מושבם בשילה לא נתפרש, והם מוצגים מחוץ לחצר.',
          ],
          sources: [
            src('mSanhedrin', '1:6, 4:3', 'א, ו; ד, ג', 'The number of the elders, their half circle and the two scribes.', 'מניין הזקנים, חצי הגורן ושני הסופרים.'), sanctifyTheYear,
          ],
        },
        bayis_rishon: {
          narration: [
            'Yehoshafat set up a high court in Jerusalem of Levi’im, Kohanim and heads of families. Seventy-one elders sit in half a circle, so that all can see one another, and two scribes stand before them. Only the Great Beis Din counts the years and sanctifies the fiftieth.',
            'יהושפט העמיד בירושלים בית דין מן הלויים, הכהנים וראשי האבות. שבעים ואחד זקנים יושבים כחצי גורן עגולה כדי שיהיו רואים זה את זה, ושני סופרים עומדים לפניהם. ספירת השנים וקידוש שנת החמישים מסורים לבית דין הגדול בלבד.',
          ],
          sources: [
            src('divrei2', '19:8', 'יט, ח', 'The court of Yehoshafat in Jerusalem.', 'בית הדין שהעמיד יהושפט בירושלים.'),
            src('mSanhedrin', '1:6, 4:3', 'א, ו; ד, ג', 'The number of the elders, their half circle and the two scribes.', 'מניין הזקנים, חצי הגורן ושני הסופרים.'), sanctifyTheYear,
          ],
        },
        bayis_sheni_ezra: {
          narration: [
            'Seventy-one elders sit in half a circle, so that all can see one another, and two scribes stand before them. Only the Great Beis Din counts the years and sanctifies the fiftieth. They are shown in Ezras Nashim, where sitting is allowed. In this era they counted the Yovel but did not keep it.',
            'שבעים ואחד זקנים יושבים כחצי גורן עגולה כדי שיהיו רואים זה את זה, ושני סופרים עומדים לפניהם. ספירת השנים וקידוש שנת החמישים מסורים לבית דין הגדול בלבד. הם מוצגים בעזרת נשים, שבה מותר לשבת. בתקופה זו מנו את היובל ולא נהגו בו.',
          ],
          sources: [
            src('mSanhedrin', '1:6, 4:3', 'א, ו; ד, ג', 'The number of the elders, their half circle and the two scribes.', 'מניין הזקנים, חצי הגורן ושני הסופרים.'), sanctifyTheYear, countedNotKept,
          ],
        },
        bayis_shlishi: {
          narration: [
            '“I will restore your judges as at first.” Seventy-one elders sit in half a circle, so that all can see one another, and two scribes stand before them. Only the Great Beis Din counts the years and sanctifies the fiftieth. Yechezkel does not describe their chamber, so they are shown in the outer court.',
            '״ואשיבה שפטיך כבראשנה״. שבעים ואחד זקנים יושבים כחצי גורן עגולה כדי שיהיו רואים זה את זה, ושני סופרים עומדים לפניהם. ספירת השנים וקידוש שנת החמישים מסורים לבית דין הגדול בלבד. לשכתם לא נתפרשה ביחזקאל, והם מוצגים בחצר החיצונה.',
          ],
          sources: [
            src('yeshayahu', '1:26', 'א, כו', '“I will restore your judges as at first.”', '״ואשיבה שפטיך כבראשנה״.'),
            src('mSanhedrin', '1:6, 4:3', 'א, ו; ד, ג', 'The number of the elders, their half circle and the two scribes.', 'מניין הזקנים, חצי הגורן ושני הסופרים.'), sanctifyTheYear,
          ],
        },
      },
    },
    {
      id: 'yovel_shofar', durationSec: 19, lighting: 'midday', audioCue: 'shofar',
      props: ['yovel_shofar', 'yovel_sanhedrin'],
      look: (site) => site.shofar, shot: [[-5.6, 4.2, -4.4], [0.6, 3.5, 1.5], 58],
      shots: { tent: [[-5, 3.4, -5.4], [0.6, 2.9, 1.2], 48], bayis_sheni: [[-5.6, 4.2, -0.6], [0.6, 3.5, 1.5], 58] },
      title: ['The shofar of Yovel', 'שופר של יובל'],
      subtitle: ['Beis Din sounds it first', 'בית דין תוקעים תחילה'],
      badge: ['Yom Kippur', 'יום הכיפורים'],
      narration: [
        'When Yovel is kept, Beis Din sounds the shofar first on Yom Kippur. Then every person in Israel sounds nine blasts. The Rambam rules that this shofar is the bent horn of a ram, as on Rosh Hashanah. Rabbi Yehudah says that for Yovel it is the horn of a wild goat. Gold at the place of the lips makes a shofar invalid.',
        'בזמן שהיובל נוהג תוקעים בית דין בשופר תחילה ביום הכיפורים, ואחריהם כל יחיד ויחיד מישראל תוקע תשע תקיעות. פסק הרמב״ם ששופר של יובל כשופר של ראש השנה, קרן כבש כפופה. רבי יהודה אומר: ביובלות תוקעים בשל יעלים. ציפוהו זהב במקום הנחת הפה – פסול.',
      ],
      sources: [
        src('shemittah', '10:10–11', 'י, י–יא', 'Beis Din first, and then every person. Nine blasts.', 'בית דין תחילה, ואחריהם כל יחיד ויחיד. תשע תקיעות.'),
        src('mRoshHashanah', '3:3–5', 'ג, ג–ה', 'The horn of a wild goat, or the horn of a ram.', 'של יעל פשוט, או של זכרים כפופים.'),
        src('bRoshHashanah', '27a', 'כז ע״א', 'Gold at the place of the lips. In the model the gold band is set back from it.', 'זהב במקום הנחת הפה. במודל מונח פס הזהב הרחק ממקום הפה.'),
        src('shofar', '1:1', 'א, א', 'A bent horn of a ram, on Yovel and on Rosh Hashanah.', 'קרן כבשים כפופה, ביובל ובראש השנה.'),
      ],
    },
    {
      id: 'yovel_freedom', durationSec: 14, lighting: 'midday', audioCue: 'instruments',
      props: ['yovel_freedom'],
      look: (site) => site.freedom, shot: [[10, 4.6, 9], [-1, 1.8, -1], 46],
      title: ['Servants go free', 'עבדים יוצאים לחירות'],
      subtitle: ['Ten days with crowns on their heads', 'עטרותיהם בראשיהם'],
      badge: ['From Rosh Hashanah to Yom Kippur', 'מראש השנה עד יום הכיפורים'],
      narration: [
        'From Rosh Hashanah of the Yovel year Hebrew servants neither go home nor work for their masters. They eat, drink and rejoice, with crowns on their heads. When Yom Kippur comes and Beis Din sounds the shofar, the servants go home and the fields return to their owners.',
        'מראש השנה של שנת היובל ועד יום הכיפורים אין עבדים נפטרים לבתיהם ואין משתעבדים לאדוניהם, אלא אוכלים ושותים ושמחים ועטרותיהם בראשיהם. כיוון שהגיע יום הכיפורים ותקעו בית דין בשופר, נפטרים העבדים לבתיהם והשדות חוזרות לבעליהן.',
      ],
      sources: [
        src('vayikra', '25:10', 'כה, י', '“Each of you shall return to his holding, and each to his family.”', '״ושבתם איש אל אחזתו ואיש אל משפחתו תשבו״.'),
        src('bRoshHashanah', '8b', 'ח ע״ב', 'The ten days of joy.', 'עשרת ימי השמחה.'),
        src('shemittah', '10:13–14', 'י, יג–יד', 'The shofar, the release of servants and the return of fields.', 'תקיעה, שילוח עבדים והחזרת שדות.'),
      ],
    },
    {
      id: 'yovel_proclamation', durationSec: 17, lighting: 'tamid_afternoon', audioCue: 'shofar',
      props: ['yovel_echo'],
      look: (site) => [site.altar.center[0], 0, 0], shot: [[-330, 210, 250], [60, -10, -40], 52],
      title: ['Through all your Land', 'בכל ארצכם'],
      subtitle: ['“Proclaim freedom in the Land”', '״וקראתם דרור בארץ״'],
      badge: ['Yom Kippur', 'יום הכיפורים'],
      narration: [
        '“You shall sound the shofar through all your Land.” When Yovel is kept, the sound passes from Beis Din to every place in the borders of Israel. Yovel applies only while all the tribes live in the Land, each in its own part. The rings of light stand for the sound. They are a device of the model.',
        '״תעבירו שופר בכל ארצכם״. בזמן שהיובל נוהג עובר קול השופר מבית דין בכל גבול ישראל. היובל נוהג רק כשכל השבטים יושבים על אדמתם, כל שבט במקומו. טבעות האור מסמנות את הקול, והן המחשה של המודל בלבד.',
      ],
      sources: [
        src('vayikra', '25:9–10', 'כה, ט–י', 'The shofar through all the Land.', 'השופר בכל הארץ.'),
        src('shemittah', '10:8, 10:10', 'י, ח; י, י', 'When Yovel applies, and the shofar in all the borders of Israel.', 'מתי היובל נוהג, והעברת השופר בכל גבול ישראל.'),
      ],
    },
  ],
}

// ---------------------------------------------------------------------------
// Rosh Chodesh, the night watch and Birkas Kohanim

/** Middos 1:1. Shared by the festival and the officer's round. The last coordinate is facing in radians.
 * The last three Levi'im mark the two chamber watches (locations conjectural) and the rear of the House. */
export const SHENI_WATCH = {
  kohanim: [
    [-80, 16.04, -72, 0], [-50, 37.34, -67.5, 0], [-20, 37.34, 67.5, Math.PI],
  ],
  leviim: [
    [258, 0.035, 8.5, -Math.PI / 2], [-324, 0.035, 224, Math.PI / 2], [8.5, 0.035, -472, 0],
    [-102.5, 0.035, 359, Math.PI], [51.5, 0.035, 357, Math.PI],
    [256, 0.035, -445, -0.8], [225, 0.035, 452, -2.35], [-330, 0.035, -470, 0.8], [-306, 0.035, 456, 2.35],
    // Nikanor, Korban, then the three southern gates. The side landings are level with the Azarah.
    [27, 13.52, 0, Math.PI / 2], [-20, 16, -72.5, Math.PI], [-20, 16, 72.5, 0], [-50, 16, 72.5, 0], [-80, 16, 72.5, 0],
    [-167.75, 3.25, -73.25, -2.35], [-167.75, 3.25, 73.25, -0.8], [26, 3.85, -72.75, 2.35], [26, 3.85, 72.75, 0.8],
    [-140, 0.05, -78.5, Math.PI], [-110, 0.05, -78.5, Math.PI], [-173, 0.05, 0, -Math.PI / 2],
  ],
} as const

// ---------------------------------------------------------------------------

const trumpetsOverMusaf = src('bamidbar', '10:10', 'י, י',
  '“On your new moons you shall sound the trumpets over your burnt offerings.”',
  '״ובראשי חדשיכם ותקעתם בחצצרת על עלתיכם״.')
const musafOffering = src('bamidbar', '28:11–15', 'כח, יא–טו',
  'Two bulls, a ram and seven lambs, and a goat as a sin offering.',
  'פרים שניים, איל אחד ושבעה כבשים, ושעיר אחד לחטאת.')
const blessingWords = src('bamidbar', '6:22–27', 'ו, כב–כז',
  'The words of the blessing.',
  'נוסח הברכה.')
const templeBlessing = src('mTamid', '7:2–3', 'ז, ב–ג',
  'One blessing, the Name as it is written, and hands above the head. The people bow at each pause in the song.',
  'ברכה אחת, השם ככתבו, והידיים על גבי הראש. על כל פרק בשיר תקיעה, ועל כל תקיעה השתחוויה.')
const roundBeforeDawn = src('mTamid', '1:3', 'א, ג',
  'Two groups, two torches, and the words of peace.',
  'שתי כיתות, שתי אבוקות, ואמירת השלום.')

const ROSH_CHODESH: EventDraft = {
  id: 'rosh_chodesh',
  title: ['Rosh Chodesh · The Night Watch and Birkas Kohanim', 'ראש חודש · משמר הלילה וברכת כהנים'],
  subtitle: ['From the fire of the night to the morning blessing', 'ממדורת הלילה ועד ברכת הבוקר'],
  badge: ['Rosh Chodesh', 'ראש חודש'],
  overview: [
    'Kohanim and Levi’im guard the Mikdash through the night. Before dawn two groups inspect the Azarah, using pre-lit lamps when the inspection falls on Shabbos. In the morning trumpets sound over the Musaf of Rosh Chodesh, and the Kohanim bless the people.',
    'כהנים ולויים שומרים על המקדש כל הלילה. לפני עלות השחר שתי כיתות בודקות את העזרה, ובשבת לאור נרות שהדליקו מערב שבת. בבוקר תוקעים בחצוצרות על קרבן המוסף של ראש חודש, והכהנים מברכים את העם.',
  ],
  notes: {
    mishkan: note('recorded', [
      'Moshe, Aharon and his sons camped east of the Mishkan and kept its watch, and the families of Levi camped on the other three sides. The Mishkan was set up on Rosh Chodesh Nissan. On that day Aharon raised his hands toward the people and blessed them.',
      'משה, אהרן ובניו חנו ממזרח למשכן ושמרו את משמרתו, ומשפחות הלויים חנו בשלושת הצדדים האחרים. המשכן הוקם בראש חודש ניסן. בו ביום נשא אהרן את ידיו אל העם ובירך אותם.',
    ],
    src('bamidbar', '3:23–38', 'ג, כג–לח', 'Where Moshe, Aharon and the Levi’im camped.', 'מקומות החנייה של משה, אהרן והלויים.'),
    src('vayikra', '9:22', 'ט, כב', 'Aharon blesses the people.', '״וישא אהרן את ידו אל העם ויברכם״.'),
    src('rashiVayikra', '9:1', 'ט, א', 'The eighth day was Rosh Chodesh Nissan.', '״הוא ראש חודש ניסן״.')),
    givon: givonStudy,
    shiloh: note('recorded', [
      'Shmuel lay down to sleep before the lamp of Hashem had gone out, and in the morning he opened the doors of the House. Eli blessed Elkanah and his wife when they came up. How many guards stood at Shiloh is not recorded.',
      'שמואל שכב לישון בטרם כבה נר ה׳, ובבוקר פתח את דלתות הבית. עלי בירך את אלקנה ואת אשתו בעלותם לשילה. מספר השומרים שעמדו בשילה לא נתפרש.',
    ],
    src('shmuel1', '3:3, 3:15', 'ג, ג; ג, טו', 'Shmuel at night, and the doors in the morning.', 'שמואל בלילה, ופתיחת הדלתות בבוקר.'),
    src('shmuel1', '2:20', 'ב, כ', 'The blessing of Eli.', 'ברכת עלי.')),
    bayis_rishon: note('recorded', [
      'Divrei HaYamim lists the posts of the gatekeepers that David appointed: six on the east, four on the north, four on the south, four at the stores and six on the west. Together they are twenty-four, the same number as in the Mishnah.',
      'בדברי הימים נמנים מקומות השוערים שהעמיד דוד: שישה במזרח, ארבעה בצפון, ארבעה בדרום, ארבעה לאסופים ושישה במערב. יחד הם עשרים וארבעה, כמניין שבמשנה.',
    ], src('divrei1', '26:17–18', 'כו, יז–יח', 'The posts of the gatekeepers.', 'מקומות השוערים.')),
    bayis_sheni_ezra: note('recorded', [
      'Those who returned from Bavel renewed the offerings of every Rosh Chodesh, even before the House was built. A hundred and seventy-two gatekeepers kept watch at the gates in the days of Nechemyah.',
      'שבי הגולה חידשו את קרבנות ראשי החודשים עוד לפני שנבנה הבית. בימי נחמיה שמרו בשערים מאה שבעים ושניים שוערים.',
    ],
    src('ezra', '3:5', 'ג, ה', 'The offerings of Rosh Chodesh are renewed.', 'חידוש קרבנות ראשי החודשים.'),
    src('nechemyah', '11:19', 'יא, יט', 'The gatekeepers.', 'השוערים השומרים בשערים.')),
    bayis_sheni: note('recorded', [
      'Middos and Tamid describe the watch of this era. Rabbi Eliezer ben Yaakov tells that his mother’s brother was once found asleep at his post, and they burned his cloak.',
      'מסכתות מידות ותמיד מתארות את השמירה בתקופה זו. רבי אליעזר בן יעקב מספר: ״פעם אחת מצאו את אחי אמא ישן, ושרפו את כסותו״.',
    ],
    src('mMiddos', '1:1–2', 'א, א–ב', 'The places of the watch, and the officer who goes round.', 'מקומות השמירה, ואיש הר הבית.'), roundBeforeDawn),
    bayis_shlishi: note('awaited', [
      'Yechezkel names one chamber for the Kohanim who keep the watch of the House, and one for those who keep the watch of the altar. He says that the east gate of the inner court is opened on Shabbos and on Rosh Chodesh, and that the people bow at its entrance.',
      'יחזקאל מזכיר לשכה לכהנים ״שמרי משמרת הבית״ ולשכה לכהנים ״שמרי משמרת המזבח״. שער החצר הפנימית הפונה קדים נפתח בשבת ובראש חודש, והעם משתחווה בפתחו.',
    ],
    src('yechezkel', '40:45–46', 'מ, מה–מו', 'The two chambers of the Kohanim on watch.', 'שתי הלשכות לשומרי המשמרת.'),
    src('yechezkel', '46:1–3', 'מו, א–ג', 'The east gate on Rosh Chodesh.', 'השער הפונה קדים ביום החודש.')),
  },
  stages: [
    {
      id: 'rc_night_watch', durationSec: 16, lighting: 'twilight', audioCue: 'night_fire',
      props: ['night_torches', 'night_officer', 'night_hearth'],
      look: (site) => site.officer, shot: [[2.5, 4.4, 10.5], [-1.5, 2, -9.5], 55],
      shots: { tent: [[15, 4.6, -9], [-2, 2.2, -15.5], 52], bayis_sheni_ezra: [[4.5, 4.6, 11.5], [1.5, 2, -12], 55], bayis_sheni: [[4.5, 4.6, 11.5], [1.5, 2, -12], 55] },
      title: ['The night watch', 'משמר הלילה'],
      subtitle: ['Guards in twenty-four places', 'שומרים בעשרים וארבעה מקומות'],
      badge: ['Night', 'לילה'],
      narration: [
        'Kohanim watch in three places and Levi’im in twenty-one. The officer of Har HaBayis goes round to every post with burning torches before him. (On Shabbos the model shows lamps lit before Shabbos at the posts in place of the torches. The Mishnah does not say how he went round then.) A guard who is awake stands and says: “Officer of Har HaBayis, peace to you.” In Beis HaMoked a fire burns all night to warm the Kohanim.',
        'בשלושה מקומות הכהנים שומרים, והלויים בעשרים ואחד מקום. איש הר הבית מחזר על כל משמר ומשמר ואבוקות דולקות לפניו. (בשבת מציג המודל נרות שהודלקו מערב שבת בעמדות השמירה במקום האבוקות. המשנה אינה מפרשת כיצד היה הסיבוב אז.) השומר עומד ואומר לו: ״איש הר הבית, שלום עליך״. בבית המוקד בוערת מדורה כל הלילה, והכהנים מתחממים בה.',
      ],
      sources: [
        src('mMiddos', '1:1–2', 'א, א–ב', 'The places of the watch. Whoever slept was struck with a staff, and his cloak could be burned.', 'מקומות השמירה. הישן לוקה במקלו של הממונה, ורשות יש לו לשרוף את כסותו.'),
        src('mTamid', '1:1', 'א, א', 'Beis HaMoked, its dome and its ledges of stone.', 'בית המוקד, הכיפה ורובדי האבן.'),
        src('habechirah', '8:4–12', 'ח, ד–יב', 'The watch posts, the officer’s rounds and lamps lit before Shabbos.', 'מקומות השמירה, סיבובי הממונה ונרות שהודלקו מערב שבת.'),
      ],
      eras: {
        mishkan: {
          props: ['night_torches', 'night_hearth'],
          subtitle: ['The camp round the Mishkan', 'המחנה סביב המשכן'],
          narration: [
            'Moshe, Aharon and his sons camp on the east of the Mishkan, before its gate. The family of Kehas camps on the south, Gershon on the west and Merari on the north. They keep the watch of the Mishkan by day and by night. The torches and the fire show the places of the watch.',
            'משה, אהרן ובניו חונים ממזרח למשכן, לפני שער החצר. משפחות הקהתי חונות בדרום, הגרשוני במערב והמררי בצפון. הם שומרים את משמרת המשכן ביום ובלילה. האבוקות והמדורה מסמנות את מקומות השמירה.',
          ],
          sources: [
            src('bamidbar', '3:23–38', 'ג, כג–לח', 'The places of the families of Levi.', 'מקומות החנייה של משפחות הלוי.'),
            src('bamidbar', '18:2–4', 'יח, ב–ד', 'Kohanim and Levi’im keep the watch together.', 'הכהנים והלויים שומרים יחד.'),
          ],
        },
        shiloh: {
          props: ['night_torches', 'night_hearth'],
          subtitle: ['Before the lamp of Hashem goes out', '״ונר ה׳ טרם יכבה״'],
          narration: [
            'Eli, the old Kohen Gadol, is lying in his place. Shmuel, a young Levi, lies down before the lamp of Hashem goes out. In the morning he will open the doors of the House. The torches show the gate and the corners of the court. How many guards stood here is not recorded.',
            'עלי הכהן הזקן שוכב במקומו. הנער שמואל, מבני לוי, שוכב בטרם יכבה הנר. בבוקר יפתח את דלתות בית ה׳. האבוקות מסמנות את שער החצר ואת פינותיה. מספר השומרים שעמדו כאן לא נתפרש.',
          ],
          sources: [src('shmuel1', '3:2–15', 'ג, ב–טו', 'The night of Shmuel at Shiloh.', 'ליל שמואל בשילה.')],
        },
        bayis_rishon: {
          narration: [
            'David appointed gatekeepers from the families of Levi, and lots were cast for every gate. Their posts add up to twenty-four. The Mishnah tells how the watch was kept in the Second Temple: an officer goes round to every post with burning torches before him, and the guard greets him.',
            'דוד העמיד שוערים ממשפחות הלויים, והפילו גורלות לשער ושער. מקומותיהם עולים לעשרים וארבעה. המשנה מתארת את סדר השמירה בבית השני: איש הר הבית מחזר על כל משמר ואבוקות דולקות לפניו, והשומר מקדים לו שלום.',
          ],
          more: [src('divrei1', '26:13–18', 'כו, יג–יח', 'The lots and the posts of the gatekeepers.', 'הגורלות ומקומות השוערים.')],
        },
        bayis_shlishi: {
          narration: [
            'Yechezkel names a chamber for the Kohanim who keep the watch of the House. The posts are shown as in the Mishnah, three for Kohanim and twenty-one for Levi’im. The officer goes round to every post with burning torches before him, and the guard greets him: “Peace to you.”',
            'יחזקאל מזכיר לשכה לכהנים ״שמרי משמרת הבית״. מקומות השמירה מוצגים כמניין שבמשנה, שלושה לכהנים ועשרים ואחד ללויים. איש הר הבית מחזר על כל משמר ואבוקות דולקות לפניו, והשומר אומר לו: ״שלום עליך״.',
          ],
          more: [src('yechezkel', '40:45', 'מ, מה', 'The chamber of those who keep the watch.', 'הלשכה לשומרי משמרת הבית.')],
        },
      },
    },
    {
      id: 'rc_inspection', durationSec: 16, lighting: 'twilight', audioCue: 'night_fire',
      props: ['night_torches', 'night_inspection', 'night_hearth'],
      look: (site) => site.meeting, shot: [[7.4, 5, 1.6], [-10, 1.6, -0.6], 62],
      shots: { tent: [[5.4, 4.6, 0.8], [-10, 1.8, -0.4], 64], bayis_sheni: [[-8, 6, -6], [0, 1.6, 0], 64] },
      title: ['The round before dawn', 'הבדיקה לפני עלות השחר'],
      subtitle: ['“Peace! All is at peace.”', '״שלום, הכל שלום״'],
      badge: ['Before dawn', 'לפני עלות השחר'],
      narration: [
        'The officer opens the small door of Beis HaMoked and enters the Azarah. The Kohanim divide into two groups. On weekdays they carry two torches. On Shabbos they inspect by the light of lamps lit in place before Shabbos. One goes east along the colonnade and one goes west, and they check as they go. They meet at the chamber of the chavitin and say: “Peace! All is at peace.”',
        'הממונה פותח את הפשפש ונכנס מבית המוקד לעזרה. הכהנים נכנסים אחריו ונחלקים לשתי כיתות. בחול שתי אבוקות בידם ובשבת בודקים לאור נרות שהדליקו מערב שבת. אלו הולכים באכסדרה דרך המזרח, ואלו הולכים באכסדרה דרך המערב, ובודקים והולכים. הגיעו לבית עושי חביתים, אמרו: ״שלום, הכל שלום״.',
      ],
      sources: [
        roundBeforeDawn,
        src('habechirah', '8:10–12', 'ח, י–יב', 'The inspection before dawn and the lamps prepared for Shabbos.', 'הבדיקה לפני עלות השחר והנרות שהכינו לשבת.'),
        src('mMiddos', '1:4', 'א, ד', 'The chamber of the chavitin is beside the east gate of the Azarah.', 'לשכת עושי חביתים ליד השער המזרחי של העזרה.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          narration: [
            `The Mishnah describes this round in the Second Temple. Before dawn the Kohanim divide into two groups, one to the east and one to the west. When they meet they say: “Peace! All is at peace.” No source describes such a round ${here}.`,
            `המשנה מתארת את הבדיקה הזאת בבית השני. לפני עלות השחר נחלקים הכהנים לשתי כיתות, אחת למזרח ואחת למערב. כשהם נפגשים הם אומרים: ״שלום, הכל שלום״. אין מקור לבדיקה כזאת ${hereHe}.`,
          ],
          sources: [roundBeforeDawn],
        })),
        bayis_rishon: {
          narration: [
            'The Mishnah describes this round in the Second Temple. Before dawn the Kohanim divide into two groups, one to the east and one to the west, and they check the court as they go. When they meet they say: “Peace! All is at peace.” The same round is shown here.',
            'המשנה מתארת את הבדיקה הזאת בבית השני. לפני עלות השחר נחלקים הכהנים לשתי כיתות, אחת למזרח ואחת למערב, ובודקים והולכים. כשהם נפגשים הם אומרים: ״שלום, הכל שלום״. אותה בדיקה מוצגת כאן.',
          ],
          sources: [roundBeforeDawn],
        },
        bayis_shlishi: {
          narration: [
            'As in the Second Temple, the Kohanim divide into two groups before dawn. On Shabbos they use lamps lit in advance. On other days they carry two torches. One goes round by the east and one by the west, and they check as they go. When they meet they say: “Peace! All is at peace.”',
            'כבבית השני, לפני עלות השחר נחלקים הכהנים לשתי כיתות. בחול שתי אבוקות בידם ובשבת בודקים לאור נרות שהדליקו מערב שבת. אלו הולכים דרך המזרח ואלו דרך המערב, ובודקים והולכים. כשהם נפגשים הם אומרים: ״שלום, הכל שלום״.',
          ],
          sources: [roundBeforeDawn],
        },
      },
    },
    {
      id: 'rc_musaf', durationSec: 15, lighting: 'tamid_morning', audioCue: 'trumpets',
      props: ['rosh_chodesh_trumpets'],
      look: atAltar, shot: [[-13.5, 3.4, 36], [-22.5, 3.4, 22.5], 48],
      shots: { tent: [[-12, 4.2, 12], [-2, 2.6, 3.5], 50], bayis_rishon: [[-21.5, 4, 27], [-5, 6, 10], 52] },
      title: ['Trumpets over the Musaf', 'חצוצרות על קרבן המוסף'],
      subtitle: ['Two bulls, a ram and seven lambs', 'פרים שניים, איל אחד ושבעה כבשים'],
      badge: ['Rosh Chodesh, morning', 'ראש חודש, שחרית'],
      narration: [
        'Witnesses have seen the new moon. The head of Beis Din says “Sanctified!”, and all the people answer: “Sanctified, sanctified!” Two Kohanim sound silver trumpets over the Musaf of two bulls, a ram, seven lambs, and a unique goat sin offering (Se’ir Chatas L’Hashem — atonement, the Gemara teaches, for the diminishing of the moon). The Levi’im sing the song of Rosh Chodesh. Israel says Hallel on this day by custom.',
        'העדים ראו את הלבנה בחידושה. ראש בית דין אומר ״מקודש״, וכל העם עונים אחריו: ״מקודש, מקודש״. שני כהנים תוקעים בחצוצרות של כסף על קרבן המוסף: פרים שניים, איל אחד, שבעה כבשים ושעיר חטאת לה׳ (שנאמר בו בגמרא כפרה על מיעוט הלבנה). הלויים אומרים את שיר ראש החודש. אמירת ההלל ביום זה היא מנהג.',
      ],
      sources: [
        trumpetsOverMusaf, musafOffering,
        src('bamidbar', '28:15', 'כח, טו', 'The Se’ir Chatas L’Hashem of Rosh Chodesh.', 'שעיר חטאת לה׳ של ראש חודש.'),
        src('mRoshHashanah', '2:5–7', 'ב, ה–ז', 'The witnesses, and the word “Sanctified!”', 'קבלת העדים, ואמירת ״מקודש״.'),
        src('bSukkah', '54b', 'נד ע״ב', 'The song of Rosh Chodesh.', 'שיר של ראש חודש.'),
        src('bTaanis', '28b', 'כח ע״ב', 'Hallel on Rosh Chodesh is a custom.', 'ההלל בראש חודש הוא מנהג.'),
      ],
      eras: {
        mishkan: {
          narration: [
            'In the wilderness Hashem told Moshe to make two trumpets of hammered silver, and to have the Kohanim sound them over the burnt offerings “on your festivals and on your new moons”. The Musaf of Rosh Chodesh is two bulls, a ram and seven lambs, and a goat as a sin offering.',
            'במדבר ציווה ה׳ את משה לעשות שתי חצוצרות כסף מקשה, שיתקעו בהן הכהנים על העולות ״במועדיכם ובראשי חדשיכם״. מוסף ראש חודש הוא פרים שניים, איל אחד ושבעה כבשים, ושעיר אחד לחטאת.',
          ],
          sources: [src('bamidbar', '10:1–10', 'י, א–י', 'The two silver trumpets.', 'שתי חצוצרות הכסף.'), musafOffering,
            src('mMenachos', '4:3', 'ד, ג', 'Rabbi Shimon: the offerings listed in Bamidbar were brought in the wilderness.', 'רבי שמעון: כל האמור בחומש הפקודים קרב במדבר.')],
        },
        shiloh: {
          narration: [
            '“On your festivals and on your new moons you shall sound the trumpets over your burnt offerings.” Two Kohanim sound the silver trumpets over the Musaf of two bulls, a ram and seven lambs, and a goat as a sin offering. The books do not describe this service at Shiloh.',
            '״ובמועדיכם ובראשי חדשיכם ותקעתם בחצצרת על עלתיכם״. שני כהנים תוקעים בחצוצרות הכסף על קרבן המוסף: פרים שניים, איל אחד ושבעה כבשים, ושעיר אחד לחטאת. העבודה הזאת בשילה לא תוארה בכתובים.',
          ],
          sources: [trumpetsOverMusaf, musafOffering],
        },
        bayis_rishon: {
          narration: [
            '“On your festivals and on your new moons you shall sound the trumpets over your burnt offerings.” Two Kohanim sound silver trumpets over the Musaf of two bulls, a ram and seven lambs. The Levi’im sing on their platform, as David and the prophets commanded.',
            '״ובמועדיכם ובראשי חדשיכם ותקעתם בחצצרת על עלתיכם״. שני כהנים תוקעים בחצוצרות של כסף על קרבן המוסף, פרים שניים, איל אחד ושבעה כבשים. הלויים משוררים על הדוכן, כמצוות דוד והנביאים.',
          ],
          sources: [trumpetsOverMusaf, musafOffering,
            src('divrei2', '29:25–28', 'כט, כה–כח', 'The Levi’im and the trumpets over the burnt offering, by the command of David.', 'הלויים והחצוצרות על העולה, במצוות דוד.')],
        },
        bayis_shlishi: {
          subtitle: ['A bull, a ram and six lambs', 'פר, איל ושישה כבשים'],
          narration: [
            'Yechezkel describes the offering of Rosh Chodesh as one bull, six lambs and a ram. The Torah says two bulls and seven lambs. The Gemara explains that Yechezkel teaches what to do when the full number cannot be found. Two Kohanim sound silver trumpets over the offering, and the Levi’im sing.',
            'ביחזקאל נאמר שקרבן החודש הוא פר אחד, שישה כבשים ואיל. בתורה נאמרו שני פרים ושבעה כבשים. הגמרא מבארת שיחזקאל מלמד מה יעשו אם לא מצאו את כל המניין. שני כהנים תוקעים בחצוצרות של כסף על הקרבן, והלויים משוררים.',
          ],
          sources: [src('yechezkel', '46:6', 'מו, ו', 'The offering of Rosh Chodesh in the future House.', 'קרבן החודש בבית העתיד.'), musafOffering,
            src('bMenachos', '45a', 'מה ע״א', 'Why Yechezkel names a smaller number.', 'מדוע נקב יחזקאל מניין קטן יותר.')],
        },
      },
    },
    {
      id: 'rc_birkas_kohanim', durationSec: 17, lighting: 'tamid_morning', audioCue: 'levite_song',
      props: ['birkas_kohanim', 'bowing_people'],
      look: (site) => site.blessing, shot: [[12, 3.4, -24], [-1, 1.6, -2.5], 50],
      shots: { tent: [[12.5, 4.2, -10], [0, 2.4, 0.5], 48], bayis_rishon: [[16, 5, -16], [-1, 2.4, -0.5], 42] },
      title: ['Birkas Kohanim', 'ברכת כהנים'],
      subtitle: ['From the steps of the Ulam', 'על מעלות האולם'],
      badge: ['Morning', 'שחרית'],
      narration: [
        'After the incense the Kohanim stand on the steps of the Ulam. They raise their hands above their heads and say the three verses as one blessing. The Mishnah describes the Name as written. After Shimon HaTzaddik the Kohanim no longer said it (Yoma 39b). The Kohen Gadol does not raise his hands above the Tzitz. Later, at every pause in the song of the Levi’im, the people bow.',
        'לאחר הקטורת עומדים הכהנים על מעלות האולם. הם נושאים את ידיהם על גבי ראשיהם, ומברכים את שלושת הפסוקים ברכה אחת. המשנה מתארת את אמירת השם ככתבו. לאחר שמעון הצדיק שוב לא אמרוהו הכהנים (יומא לט ע״ב). כהן גדול אינו מגביה את ידיו למעלה מן הציץ. אחר כך, בכל פרק שבשיר הלויים, משתחווה העם.',
      ],
      sources: [
        blessingWords, templeBlessing,
        src('bYoma', '39b', 'לט ע״ב', 'After Shimon HaTzaddik died, his fellow Kohanim no longer blessed with the Name.', 'משמת שמעון הצדיק נמנעו אחיו הכהנים מלברך בשם.'),
        src('bSotah', '40b', 'מ ע״ב', 'Rashi: the people answer “Baruch Shem Kevod Malchuso LeOlam VaEd”.', 'רש״י: העם עונים ״ברוך שם כבוד מלכותו לעולם ועד״.'),
        src('tefillah', '14:9–10', 'יד, ט–י', 'The order of the blessing in the Mikdash. The people answer “Baruch Hashem Elokim Elokei Yisrael min haolam ve’ad haolam”.', 'סדר הברכה במקדש. העם עונים ״ברוך ה׳ אלוקים אלוקי ישראל מן העולם ועד העולם״.'),
      ],
      eras: {
        mishkan: {
          subtitle: ['The first blessing of Aharon', 'ברכתו הראשונה של אהרן'],
          narration: [
            'On Rosh Chodesh Nissan, the eighth day of the inauguration, “Aharon raised his hands toward the people and blessed them”. The glory of Hashem appeared to all the people. “All the people saw, and sang, and fell on their faces.” The Kohanim bless Israel with the words: “May Hashem bless you and guard you.”',
            'בראש חודש ניסן, ביום השמיני למילואים, ״וישא אהרן את ידו אל העם ויברכם״. כבוד ה׳ נראה אל כל העם, ״וירא כל העם וירנו ויפלו על פניהם״. הכהנים מברכים את ישראל בלשון: ״יברכך ה׳ וישמרך״.',
          ],
          sources: [
            src('vayikra', '9:22–24', 'ט, כב–כד', 'The blessing of Aharon, and the people fall on their faces.', 'ברכת אהרן, והעם נופלים על פניהם.'), blessingWords,
            src('rashiVayikra', '9:1', 'ט, א', 'The eighth day was Rosh Chodesh Nissan.', '״הוא ראש חודש ניסן״.'),
          ],
        },
        shiloh: {
          subtitle: ['Where Eli blessed Elkanah', 'מקום ברכתו של עלי'],
          narration: [
            'When Elkanah and his wife came up to Shiloh, Eli the Kohen blessed them. The Kohanim bless the people with the words that were given to Aharon and his sons: “May Hashem bless you and guard you.” In the Mikdash they raise their hands above their heads.',
            'כשעלו אלקנה ואשתו לשילה בירך אותם עלי הכהן. הכהנים מברכים את העם בלשון שנמסרה לאהרן ולבניו: ״יברכך ה׳ וישמרך״. במקדש הם נושאים את ידיהם על גבי ראשיהם.',
          ],
          more: [src('shmuel1', '2:20', 'ב, כ', 'Eli blesses Elkanah and his wife.', 'עלי מברך את אלקנה ואת אשתו.')],
        },
        bayis_rishon: {
          subtitle: ['Before Yachin and Boaz', 'לפני יכין ובועז'],
          narration: [
            'In the days of Chizkiyahu “the Kohanim, the Levi’im, stood and blessed the people, and their voice was heard”. In the Mikdash they raise their hands above their heads and say the three verses as one blessing, with the Name as it is written. At every pause in the song of the Levi’im the people bow.',
            'בימי חזקיהו נאמר ״ויקמו הכהנים הלוים ויברכו את העם וישמע בקולם״. במקדש נושאים הכהנים את ידיהם על גבי ראשיהם, מברכים ברכה אחת ואומרים את השם ככתבו. בכל פרק שבשיר הלויים משתחווה העם.',
          ],
          more: [src('divrei2', '30:27', 'ל, כז', 'The blessing in the days of Chizkiyahu.', 'הברכה בימי חזקיהו.')],
        },
      },
    },
  ],
}

// ---------------------------------------------------------------------------
// Parah Adumah
// ---------------------------------------------------------------------------

const sevenSprinklings = src('bamidbar', '19:4', 'יט, ד',
  'Seven sprinklings toward the front of the Ohel Moed.',
  '״והזה אל נכח פני אהל מועד מדמה שבע פעמים״.')
const nineHeifers = src('mParah', '3:5', 'ג, ה',
  'Who prepared each heifer.',
  'מי עשה כל פרה.')
const arches = src('mParah', '3:6–7', 'ג, ו–ז',
  'The causeway, the elders who go ahead, and all who go out with the heifer.',
  'הכבש, זקני ישראל המקדימים, והיוצאים עם הפרה.')

const PARAH_ADUMAH: EventDraft = {
  id: 'parah_adumah',
  title: ['Parah Adumah · The Red Heifer', 'פרה אדומה'],
  subtitle: ['From Har HaBayis to Har HaMishchah', 'מהר הבית להר המשחה'],
  badge: ['On no fixed date', 'אין לה זמן קבוע'],
  overview: [
    'A red heifer is taken out to the mountain in the east. A Kohen stands there in white, looks back to the doorway of the Heichal and sprinkles seven times. Its ashes purify Israel for generations.',
    'פרה אדומה מוצאת אל ההר שבמזרח. כהן לבוש לבן עומד שם, מביט אל פתחו של היכל ומזה שבע פעמים. אפרה מטהר את ישראל לדורות.',
  ],
  notes: {
    mishkan: note('recorded', [
      'The first heifer was prepared in the wilderness. Elazar the Kohen took it outside the camp and sprinkled its blood seven times toward the front of the Ohel Moed. There was no causeway. The distance is shortened in this model.',
      'הפרה הראשונה נעשתה במדבר. אלעזר הכהן הוציא אותה אל מחוץ למחנה והזה מדמה שבע פעמים אל נוכח פני אוהל מועד. כבש לא היה שם. המרחק במודל מקוצר.',
    ], src('bamidbar', '19:1–10', 'יט, א–י', 'The command, and the service of Elazar.', 'מצוות הפרה, ועבודת אלעזר.'), nineHeifers),
    givon: givonLater,
    shiloh: note('not_practised', [
      'No heifer was prepared while the Mishkan stood at Shiloh. The Mishnah says that Moshe prepared the first and Ezra the second, so the ashes of the first served all those years. The scene shows the mitzvah for teaching.',
      'בימי שילה לא נעשתה פרה. במשנה נאמר שאת הראשונה עשה משה ואת השנייה עשה עזרא, ואפרה של הראשונה שימש אפוא בכל השנים ההן. המעמד מוצג לשם לימוד.',
    ], nineHeifers),
    bayis_rishon: note('not_practised', [
      'No heifer was prepared in the First Temple. The Mishnah says that Moshe prepared the first and Ezra the second, so the ashes of the first served all those years. The scene shows the order of the Second Temple for teaching.',
      'בימי הבית הראשון לא נעשתה פרה. במשנה נאמר שאת הראשונה עשה משה ואת השנייה עשה עזרא, ואפרה של הראשונה שימש אפוא בכל השנים ההן. המעמד מציג את סדר הבית השני לשם לימוד.',
    ], nineHeifers),
    bayis_sheni_ezra: note('recorded', [
      'Ezra prepared the second heifer, the first since Moshe. The causeway and the low eastern wall are described by the Mishnah, for the Second Temple.',
      'עזרא עשה את הפרה השנייה, הראשונה מאז ימי משה. הכבש וכותל המזרח הנמוך מתוארים במשנה, על הבית השני.',
    ], nineHeifers),
    bayis_sheni: note('recorded', [
      'From Ezra until the destruction seven more heifers were prepared. Shimon HaTzaddik and Yochanan the Kohen Gadol prepared two each. Elyehoenai ben HaKof, Chanamel the Egyptian and Yishmael ben Piavi prepared one each.',
      'מעזרא ועד החורבן נעשו עוד שבע פרות. שמעון הצדיק ויוחנן כהן גדול עשו שתיים שתיים. אליהועיני בן הקוף, חנמאל המצרי וישמעאל בן פיאבי עשו אחת אחת.',
    ], nineHeifers),
    bayis_shlishi: note('awaited', [
      'The Rambam writes that nine heifers were prepared from the time of the command until the destruction of the Second Temple, and that the tenth will be prepared by the king Mashiach.',
      'כתב הרמב״ם שתשע פרות אדומות נעשו משנצטוו במצווה זו ועד שחרב הבית בשנייה, ואת העשירית יעשה המלך המשיח.',
    ], src('parah', '3:4', 'ג, ד', 'Nine heifers, and the tenth.', 'תשע פרות, והעשירית.')),
  },
  stages: [
    {
      id: 'parah_causeway', durationSec: 17, lighting: 'tamid_morning', audioCue: 'wind',
      props: ['parah_causeway', 'parah_procession'],
      look: ({ causeway, pyre }) => causeway ? [causeway.x0 + 120, causeway.y0, causeway.z] : [pyre[0] - 60, pyre[1], 0], shot: [[20, 7, -24], [-60, -3, 7], 60],
      shots: { tent: [[26, 4.6, 11.5], [6, 2.4, -1], 48] },
      title: ['The causeway over the valley', 'הכבש שעל פני הנחל'],
      subtitle: ['Arches above arches', 'כיפין על גבי כיפין'],
      badge: ['On no fixed date', 'אין לה זמן קבוע'],
      narration: [
        'Seven days earlier the burning Kohen was secluded in Beis HaEven, sprinkled with ashes, and pure children seated on doors laid across oxen brought Shiloach water in cups of stone (Parah 3:2). Refuting the Sadducees, the Kohen was deliberately rendered tamei and immersed as a Tevul Yom. A causeway leads from Har HaBayis to Har HaMishchah on arches above arches, each over a solid pier, so impurity from a hidden grave cannot rise through it. The heifer, the Kohen, and his helpers cross here while elders of Israel walk ahead.',
        'שבעה ימים קודם לכן הופרש הכהן לבית האבן, הוזה עליו מאפר הפרה, ותינוקות טהורים היושבים על דלתות שעל גבי שוורים שאבו מים מן השילוח בכוסות של אבן (פרה ג, ב). לאפוקי מדעת הצדוקים היו מטמאים את הכהן ומטבילים אותו כדי שיהא טבול יום. כבש על כיפין עובר מהר הבית להר המשחה מפני קבר התהום, ובו יוצאים הכהן, הפרה וכל מסעדיה כשזקני ישראל מקדימים להר.',
      ],
      sources: [
        arches,
        src('mMiddos', '1:3', 'א, ג', 'The east gate, through which the heifer goes out.', 'שער המזרחי, שבו יוצאת הפרה להר המשחה.'),
        src('parah', '3:1', 'ג, א', 'Why the causeway stands on arches.', 'מדוע נבנה הכבש על כיפין.'),
      ],
      eras: {
        mishkan: {
          title: ['Outside the camp', 'אל מחוץ למחנה'],
          subtitle: ['Elazar leads the heifer out', 'אלעזר מוציא את הפרה'],
          badge: ['In the wilderness', 'במדבר'],
          narration: [
            '“Give it to Elazar the Kohen, and he shall take it outside the camp.” There is no causeway in the wilderness. Elazar and those who help him lead the heifer out to a clean place, opposite the gate of the court. The causeway with its arches was built in the days of the Second Temple.',
            '״ונתתם אתה אל אלעזר הכהן והוציא אתה אל מחוץ למחנה״. אין כבש במדבר. אלעזר ומסעדיו מוציאים את הפרה אל מקום טהור, כנגד שער החצר. הכבש והכיפין נבנו בימי הבית השני.',
          ],
          sources: [src('bamidbar', '19:3', 'יט, ג', 'Elazar takes the heifer outside the camp.', 'אלעזר מוציא את הפרה אל מחוץ למחנה.'), arches],
        },
        shiloh: {
          title: ['Out from the court', 'מן החצר אל ההר'],
          subtitle: ['Shown for teaching', 'לשם לימוד'],
          badge: ['Not recorded in this era', 'לא נזכרה בתקופה זו'],
          narration: [
            'No heifer was prepared at Shiloh. The ashes of the heifer of Moshe were still in use. The scene shows how it is done: the Kohen, the heifer and all who help him go out to the east, to a clean place from which the doorway of the sanctuary can be seen.',
            'בשילה לא נעשתה פרה, ועדיין השתמשו באפר הפרה של משה. המעמד מציג כיצד עושים: הכהן, הפרה וכל מסעדיה יוצאים למזרח, אל מקום טהור שממנו נראה פתחו של המקדש.',
          ],
          sources: [src('bamidbar', '19:3–4', 'יט, ג–ד', 'The Kohen goes out and faces the sanctuary.', 'הכהן יוצא ומזה אל נוכח פני המקדש.'), nineHeifers],
        },
        bayis_rishon: {
          badge: ['Not recorded in this era', 'לא נזכרה בתקופה זו'],
          narration: [
            'No heifer was prepared in the First Temple. The ashes of the heifer of Moshe were still in use. The scene shows the order of the Second Temple: the heifer, the Kohen and all who help him cross to Har HaMishchah on arches above arches, so that impurity from a hidden grave cannot reach them.',
            'בבית הראשון לא נעשתה פרה, ועדיין השתמשו באפר הפרה של משה. המעמד מציג את סדר הבית השני: הפרה, הכהן וכל מסעדיה עוברים להר המשחה על כיפין שעל גבי כיפין, מפני קבר התהום.',
          ],
          more: [nineHeifers],
        },
      },
    },
    {
      id: 'parah_sightline', durationSec: 16, lighting: 'tamid_morning', audioCue: 'wind', garments: 'bigdei_lavan',
      props: ['parah_causeway', 'parah_pyre', 'parah_kohen', 'parah_sightline'],
      look: (site) => site.pyre, shot: [[12, 9.4, 1.9], [-50, 3.6, -1], 33],
      title: ['Facing the doorway of the Heichal', 'מתכוון ורואה פתחו של היכל'],
      subtitle: ['Why the eastern wall is low', 'מדוע כותל המזרח נמוך'],
      badge: ['White garments', 'בגדי לבן'],
      narration: [
        'All the walls of Har HaBayis were high except the one on the east. The Kohen who burns the heifer stands on top of Har HaMishchah and faces west. He looks over the low wall and through the gates to the doorway of the Heichal, and sprinkles the blood toward it seven times.',
        'כל כותלי הר הבית היו גבוהים חוץ מכותל המזרח. הכהן השורף את הפרה עומד בראש הר המשחה ופניו למערב. הוא מתכוון ורואה מעל הכותל הנמוך ודרך השערים את פתחו של היכל, ומזה כנגדו מן הדם שבע פעמים.',
      ],
      sources: [
        src('mMiddos', '2:4', 'ב, ד', 'The low eastern wall and its reason.', 'כותל המזרח הנמוך וטעמו.'),
        src('mParah', '3:9, 4:1', 'ג, ט; ד, א', 'Seven sprinklings toward the Kodesh HaKodashim, in white garments.', 'שבע הזאות כנגד בית קודש הקודשים, בבגדי לבן.'), sevenSprinklings,
        src('rashiYoma', '16a', 'טז ע״א', 'He looks over the wall of Har HaBayis and through the gates behind it.', 'רואה מעל ראש כותל הר הבית ודרך פתחי השערים שלפנים ממנו.'),
      ],
      eras: {
        mishkan: {
          subtitle: ['Toward the front of the Ohel Moed', 'אל נוכח פני אוהל מועד'],
          narration: [
            'Elazar faces the front of the Ohel Moed. He dips his finger in the blood and sprinkles it toward the doorway seven times. Rashi explains that in the Mikdash the Kohen stood in the east, where he could see the doorway of the Heichal while he sprinkled.',
            'אלעזר עומד אל נוכח פני אוהל מועד. הוא טובל את אצבעו בדם ומזה כנגד הפתח שבע פעמים. רש״י מבאר שבמקדש עמד הכהן במזרח, ״ומתכוון ורואה פתחו של היכל בשעת הזאת הדם״.',
          ],
          sources: [sevenSprinklings, src('rashiBamidbar', '19:4', 'יט, ד', 'The Kohen stands in the east and sees the doorway.', 'עומד במזרח ורואה את הפתח.')],
        },
        shiloh: {
          subtitle: ['Toward the front of the sanctuary', 'אל נוכח פני המקדש'],
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            'The Torah says that the Kohen sprinkles the blood seven times “toward the front of the Ohel Moed”. He stands in the east and looks through the gate of the court to the doorway. No heifer was prepared at Shiloh, and the line shows only what the mitzvah requires.',
            'בתורה נאמר שהכהן מזה מדם הפרה שבע פעמים ״אל נכח פני אהל מועד״. הוא עומד במזרח ורואה דרך שער החצר את הפתח. בשילה לא נעשתה פרה, והקו מסמן רק את מה שהמצווה דורשת.',
          ],
          sources: [sevenSprinklings, src('rashiBamidbar', '19:4', 'יט, ד', 'The Kohen stands in the east and sees the doorway.', 'עומד במזרח ורואה את הפתח.'), nineHeifers],
        },
        bayis_rishon: {
          subtitle: ['A line from mountain to mountain', 'קו ראייה מהר להר'],
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            'The Mishnah says that in the Second Temple the eastern wall was lower than the others. From the top of Har HaMishchah the Kohen looked over it to the doorway of the Heichal and sprinkled the blood seven times. The line is shown here for teaching, because no heifer was prepared in this era.',
            'במשנה נאמר שבבית השני היה כותל המזרח נמוך משאר הכתלים. מראש הר המשחה ראה הכהן מעליו את פתחו של היכל, והזה כנגדו מן הדם שבע פעמים. הקו מוצג כאן לשם לימוד, שכן בתקופה זו לא נעשתה פרה.',
          ],
          more: [nineHeifers],
        },
        bayis_shlishi: {
          subtitle: ['Through the gates to the House', 'דרך השערים אל הבית'],
          narration: [
            'The Kohen stands on top of Har HaMishchah and faces west. He looks through the east gate of the outer court and the gate of the inner court to the doorway of the Heichal, and sprinkles the blood toward it seven times. In the Second Temple the eastern wall was built low for this reason.',
            'הכהן עומד בראש הר המשחה ופניו למערב. הוא מתכוון ורואה דרך שער המזרח של החצר החיצונה ודרך שער החצר הפנימית את פתחו של היכל, ומזה כנגדו מן הדם שבע פעמים. מטעם זה היה כותל המזרח נמוך בבית השני.',
          ],
        },
      },
    },
    {
      id: 'parah_pyre', durationSec: 17, lighting: 'midday', audioCue: 'pyre', garments: 'bigdei_lavan',
      props: ['parah_causeway', 'parah_pyre', 'parah_fire'],
      look: (site) => site.pyre, shot: [[-14.5, 5.4, 11.5], [1, 4, 0], 48],
      title: ['Cedar, hyssop and crimson wool', 'עץ ארז, אזוב ושני תולעת'],
      subtitle: ['The fire on Har HaMishchah', 'המערכה בהר המשחה'],
      badge: ['White garments', 'בגדי לבן'],
      narration: [
        'The wood is stacked like a tower, of cedar, pine, cypress and smooth fig, with openings in it, and its front faces west. After the sprinkling the Kohen lights the fire. He asks three times about each: “Is this cedar wood? Is this hyssop? Is this crimson wool?” They answer “Yes”. He binds them together and throws them in.',
        'העצים מסודרים כמין מגדל, עצי ארזים, אורנים וברושים ועצי תאנה חלקה, ובהם חלונות, וחזיתם למערב. לאחר ההזאה מצית הכהן את האש. הוא שואל שלוש פעמים על כל דבר ודבר: ״עץ ארז זה? אזוב זה? שני תולעת זה?״ והם עונים לו: ״הין״. הוא כורכם ומשליך אל תוך שרפתה.',
      ],
      sources: [
        src('bamidbar', '19:5–6', 'יט, ה–ו', 'The burning, with cedar, hyssop and crimson wool.', 'שרפת הפרה, עץ ארז, אזוב ושני תולעת.'),
        src('mParah', '3:8–11', 'ג, ח–יא', 'The wood, the fire, the questions and the bundle.', 'סידור העצים, ההצתה, השאלות והכריכה.'),
        src('parah', '3:2', 'ג, ב', 'The order of the burning.', 'סדר השרפה.'),
      ],
      eras: {
        mishkan: {
          title: ['Cedar, hyssop and crimson wool', 'עץ ארז, אזוב ושני תולעת'],
          subtitle: ['The fire outside the camp', 'השרפה מחוץ למחנה'],
          narration: [
            'After Elazar has sprinkled the blood, the heifer is burned before his eyes. “The Kohen shall take cedar wood, hyssop and crimson wool, and throw them into the burning of the heifer.” The Mishnah adds the details of the Second Temple: the wood was stacked like a tower, and its front faced west.',
            'לאחר שהזה אלעזר מן הדם נשרפת הפרה לעיניו. ״ולקח הכהן עץ ארז ואזוב ושני תולעת והשליך אל תוך שרפת הפרה״. המשנה מוסיפה את פרטי הבית השני: העצים היו מסודרים כמין מגדל, וחזיתם למערב.',
          ],
        },
        shiloh: { subtitle: ['Shown for teaching', 'לשם לימוד'], badge: ['Not recorded in this era', 'לא נזכרה בתקופה זו'] },
        bayis_rishon: { subtitle: ['Shown for teaching', 'לשם לימוד'], badge: ['Not recorded in this era', 'לא נזכרה בתקופה זו'] },
      },
    },
    {
      id: 'parah_ashes', durationSec: 17, lighting: 'tamid_afternoon', audioCue: 'wind',
      props: ['parah_causeway', 'parah_ashes'],
      look: (site) => site.pyre, shot: [[-10, 6.4, 10], [1.6, 1, 1.6], 48],
      title: ['The ashes in three parts', 'האפר נחלק לשלושה חלקים'],
      subtitle: ['The Chel, the mountain and the watches', 'לחיל, להר המשחה ולמשמרות'],
      badge: ['Toward evening', 'לפנות ערב'],
      narration: [
        'When the burning is complete they beat what is left with staves and sift it. They divide the ashes into three parts. One is kept in the Chel, put away for the generations. One is kept on Har HaMishchah, to sprinkle on Israel. One is shared among all the watches of the Kohanim, who sanctify the water with it.',
        'נגמרה שרפתה – חובטים אותה במקלות וכוברים אותה בכברות, וחולקים את האפר לשלושה חלקים. אחד ניתן בחיל ומוצנע למשמרת לדורות. אחד ניתן בהר המשחה, וממנו מזים על ישראל. ואחד מתחלק לכל המשמרות, וממנו מקדשים הכהנים את המים.',
      ],
      sources: [
        src('bamidbar', '19:9', 'יט, ט', 'The ashes are kept for the congregation of Israel.', '״והיתה לעדת בני ישראל למשמרת״.'),
        src('mParah', '3:11', 'ג, יא', 'The three parts.', 'שלושת החלקים.'),
        src('parah', '3:3–4', 'ג, ג–ד', 'What each part is for.', 'ייעודו של כל חלק.'),
      ],
      eras: {
        mishkan: {
          subtitle: ['Kept for generations', 'למשמרת לדורות'],
          narration: [
            '“A clean man shall gather the ashes of the heifer and set them down outside the camp, in a clean place, and they shall be kept for the congregation of the children of Israel.” The ashes of this first heifer served until the days of Ezra. The three parts are described by the Mishnah.',
            '״ואסף איש טהור את אפר הפרה והניח מחוץ למחנה במקום טהור והיתה לעדת בני ישראל למשמרת״. אפרה של הפרה הראשונה שימש עד ימי עזרא. החלוקה לשלושה חלקים מתוארת במשנה.',
          ],
          more: [nineHeifers],
        },
        shiloh: {
          subtitle: ['The ashes of the heifer of Moshe', 'אפר הפרה שעשה משה'],
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            'In the years of Shiloh Israel was purified with the ashes of the heifer that Moshe prepared. The Mishnah describes how the ashes were divided in the Second Temple: one part for the Chel, one for Har HaMishchah and one for the watches of the Kohanim.',
            'בשנות שילה נטהרו ישראל באפר הפרה שעשה משה. המשנה מתארת כיצד חילקו את האפר בבית השני: חלק אחד לחיל, חלק אחד להר המשחה וחלק אחד לכל המשמרות.',
          ],
          more: [nineHeifers],
        },
        bayis_rishon: {
          subtitle: ['The ashes of the heifer of Moshe', 'אפר הפרה שעשה משה'],
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            'In the First Temple Israel was purified with the ashes of the heifer that Moshe prepared. The Mishnah describes how the ashes were divided in the Second Temple: one part for the Chel, one for Har HaMishchah and one for the watches of the Kohanim.',
            'בבית הראשון נטהרו ישראל באפר הפרה שעשה משה. המשנה מתארת כיצד חילקו את האפר בבית השני: חלק אחד לחיל, חלק אחד להר המשחה וחלק אחד לכל המשמרות.',
          ],
          more: [nineHeifers],
        },
      },
    },
  ],
}

// ---------------------------------------------------------------------------
// Shabbos: the Lechem HaPanim and the change of the watches
// ---------------------------------------------------------------------------

const atTable = (site: FestivalSite): Vec3 => site.table
const atDuchan = (site: FestivalSite): Vec3 => site.duchan

const twentyFourWatches = src('bTaanis', '27a', 'כז ע״א',
  'Moshe made eight watches of Kohanim. They grew to twenty-four in the days of Shmuel and David.',
  'משה תיקן שמונה משמרות כהונה, ובימי שמואל ודוד נעשו עשרים וארבע.')

const SHABBOS: EventDraft = {
  id: 'shabbos_lechem',
  title: ['Shabbos · Lechem HaPanim and the Change of the Watches', 'שבת · לחם הפנים וחילוף המשמרות'],
  subtitle: ['The table is never empty', 'השולחן אינו ריק לרגע'],
  badge: ['Every Shabbos', 'בכל שבת'],
  overview: [
    'Every Shabbos twelve new loaves take the place of the old ones, and the table is never empty. One watch of Kohanim ends its week and another begins. The frankincense is burned, the loaves are shared, and the Levi’im sing the song of the day.',
    'בכל שבת באות שתים עשרה חלות חדשות במקום הישנות, והשולחן אינו ריק לרגע. משמר אחד של כהנים מסיים את שבועו ומשמר אחר נכנס. מקטירים את הלבונה, מחלקים את הלחם, והלויים אומרים את שירו של יום.',
  ],
  notes: {
    mishkan: note('recorded', [
      'On the day that the Mishkan was set up, Moshe laid the bread on the table, and Aharon was commanded to set it out every Shabbos. The Gemara says that Moshe made eight watches of Kohanim. How they changed places in the Mishkan is not described.',
      'ביום שהוקם המשכן ערך משה את הלחם על השולחן, ואהרן נצטווה לערוך אותו בכל שבת. בגמרא נאמר שמשה תיקן שמונה משמרות כהונה. כיצד התחלפו המשמרות במשכן לא נתפרש.',
    ],
    src('shmos', '40:22–23', 'מ, כב–כג', 'Moshe puts the table in its place and sets out the bread.', 'משה נותן את השולחן במקומו ועורך עליו ערך לחם.'),
    src('vayikra', '24:5–9', 'כד, ה–ט', 'Twelve loaves, two rows, pure frankincense, every Shabbos.', 'שתים עשרה חלות, שתי מערכות, לבונה זכה, ביום השבת.'),
    twentyFourWatches),
    givon: givonStudy,
    shiloh: note('commanded', [
      'The table stood in the Mishkan at Shiloh, and the bread was commanded for every Shabbos. No book describes it there. Later, in Nov, David ate of the loaves that had been taken from before Hashem “to put hot bread on the day that it was taken away”.',
      'השולחן עמד במשכן שילה, והלחם נצטווה לכל שבת. אין בכתובים תיאור שלו בשילה. לאחר מכן, בנוב, אכל דוד מן הלחם ״המוסרים מלפני ה׳ לשום לחם חם ביום הלקחו״.',
    ],
    src('shmuel1', '21:7', 'כא, ז', 'The bread of David in Nov.', 'הלחם שאכל דוד בנוב.'),
    src('vayikra', '24:8', 'כד, ח', '“Every Shabbos he shall set it out before Hashem always.”', '״ביום השבת ביום השבת יערכנו לפני ה׳ תמיד״.')),
    bayis_rishon: note('recorded', [
      'Shlomo made ten tables beside the table of Moshe. One opinion in the Gemara says that the bread lay only on the table of Moshe, and another says that it was set on all of them. The Kohanim of those days changed on Shabbos: “those who come in on Shabbos, with those who go out on Shabbos”.',
      'שלמה עשה עשרה שולחנות נוסף על שולחנו של משה. בגמרא נחלקו אם סידרו את הלחם על של משה בלבד או על כולם. הכהנים באותם ימים התחלפו בשבת: ״באי השבת עם יצאי השבת״.',
    ],
    src('divrei2', '4:8', 'ד, ח', 'The ten tables of Shlomo.', 'עשרת השולחנות שעשה שלמה.'),
    src('bMenachos', '99a', 'צט ע״א', 'On which tables the bread was set.', 'על אילו שולחנות סידרו את הלחם.'),
    src('melachim2', '11:9', 'יא, ט', 'The watches change on Shabbos.', 'המשמרות מתחלפות בשבת.')),
    bayis_sheni_ezra: note('recorded', [
      'In the days of Nechemyah the people took it on themselves to give each year for the Lechem HaPanim. Four watches of Kohanim came up from Bavel, and the prophets among them divided these into twenty-four again.',
      'בימי נחמיה קיבל העם על עצמו לתת בכל שנה ללחם המערכת. ארבע משמרות כהונה עלו מן הגולה, ועמדו נביאים שביניהם וחילקו אותן לעשרים וארבע.',
    ],
    src('nechemyah', '10:33–34', 'י, לג–לד', 'A third of a shekel each year, for the Lechem HaPanim and the offerings.', 'שלישית השקל בשנה ללחם המערכת ולקרבנות.'),
    src('bTaanis', '27a–b', 'כז ע״א–ע״ב', 'Four watches came up, and were made into twenty-four.', 'ארבע משמרות עלו, ונעשו עשרים וארבע.')),
    bayis_sheni: note('recorded', [
      'The Mishnah describes this era. A great miracle was done with the bread: when it was taken away it was as hot as on the day that it was laid down. They lifted the table and showed it to the pilgrims, and said: “See how dear you are to the One Who is everywhere.”',
      'זו התקופה שהמשנה מתארת. נס גדול היה נעשה בלחם הפנים: סילוקו כסידורו. היו מגביהים את השולחן לעולי רגלים ומראים להם את הלחם, ואומרים להם: ״ראו חיבתכם לפני המקום״.',
    ],
    src('mMenachos', '11:7', 'יא, ז', 'How the loaves are exchanged.', 'כיצד מסדרים את הלחם ומסלקים אותו.'),
    src('bMenachos', '96b', 'צו ע״ב', 'The miracle, and the words to the pilgrims.', 'הנס, והדברים שנאמרו לעולי הרגלים.')),
    bayis_shlishi: note('awaited', [
      'Yechezkel saw a table of wood in the House and was told: “This is the table that is before Hashem.” Of the Kohanim, the sons of Tzadok, he heard: “They shall come near to My table.” The order of the Mishnah is shown here.',
      'יחזקאל ראה בבית שולחן של עץ, ונאמר לו: ״זה השלחן אשר לפני ה׳״. על הכהנים בני צדוק נאמר לו: ״והמה יקרבו אל שלחני״. כאן מוצג הסדר שבמשנה.',
    ],
    src('yechezkel', '41:22', 'מא, כב', 'The table before Hashem.', 'השולחן אשר לפני ה׳.'),
    src('yechezkel', '44:16', 'מד, טז', 'The sons of Tzadok come near to the table.', 'בני צדוק קרבים אל השולחן.')),
  },
  stages: [
    {
      id: 'shabbos_entering_watch', durationSec: 16, lighting: 'tamid_morning', audioCue: 'crowd',
      props: ['shabbos_watches'],
      look: (site) => site.loaves, shot: [[13.5, 4.4, 2.4], [-1.0, 2.2, 0.2], 46],
      // In the House of Herod the leaf of the gate of Nikanor is beside the usual place of the eye.
      shots: { tent: [[9.5, 4.2, 3.2], [-0.8, 1.8, 0.0], 48], bayis_sheni: [[11, 5.2, 2.2], [-1.2, 2.0, 0.0], 48] },
      title: ['The blessing of the watches', 'ברכת המשמרות'],
      subtitle: ['Love, brotherhood, peace and friendship', 'אהבה ואחוה ושלום ורעות'],
      badge: ['Shabbos morning', 'שבת בבוקר'],
      narration: [
        'Twenty-four watches of Kohanim serve in turn, a week each, and they change on Shabbos. The watch that leaves brings the morning Tamid and the Musaf. The watch that comes brings the afternoon Tamid. Those who leave bless those who come: “May He Who caused His Name to dwell in this House cause love, brotherhood, peace and friendship to dwell among you.”',
        'עשרים וארבע משמרות כהונה עובדות בזו אחר זו, שבוע לכל משמר, ומתחלפות בשבת. המשמר היוצא עושה תמיד של שחר ומוספים, והמשמר הנכנס עושה תמיד של בין הערביים. המשמר היוצא אומר למשמר הנכנס: ״מי ששכן את שמו בבית הזה הוא ישכין ביניכם אהבה ואחוה ושלום ורעות״.',
      ],
      sources: [
        src('bBerachos', '12a', 'יב ע״א', 'The words of the blessing: love, brotherhood, peace and friendship.', 'נוסח הברכה: אהבה ואחוה ושלום ורעות.'),
        src('mTamid', '5:1', 'ה, א', 'On Shabbos one blessing is added for the watch that leaves.', 'בשבת מוסיפים ברכה אחת למשמר היוצא.'),
        src('bSukkah', '56b', 'נו ע״ב', 'Which watch brings which offerings and how the watches change on Shabbos.', 'המשמר היוצא והמשמר הנכנס, חילופם בשבת ומה כל אחד מקריב.'),
        src('keilim', '4:3', 'ד, ג', 'Each watch serves for a week, and they change on Shabbos.', 'כל משמר עובד שבת אחת, ובשבת הם מתחלפים.'),
        src('keilim', '4:10', 'ד, י', 'The leaving watch blesses the incoming watch on Shabbos.', 'ברכת המשמר היוצא למשמר הנכנס בשבת.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            `The Gemara says that Moshe made eight watches of Kohanim, and that they later grew to twenty-four. The blessing is known from the Temple: “May He Who caused His Name to dwell in this House cause love, brotherhood, peace and friendship to dwell among you.” No source describes the change of the watches ${here}.`,
            `בגמרא נאמר שמשה תיקן שמונה משמרות כהונה, ולימים נעשו עשרים וארבע. הברכה ידועה מן המקדש: ״מי ששכן את שמו בבית הזה הוא ישכין ביניכם אהבה ואחוה ושלום ורעות״. אין מקור המתאר את חילוף המשמרות ${hereHe}.`,
          ],
          more: [twentyFourWatches],
        })),
        bayis_rishon: {
          more: [src('melachim2', '11:9', 'יא, ט', '“Those who come in on Shabbos, with those who go out on Shabbos.”', '״באי השבת עם יצאי השבת״.'), twentyFourWatches],
        },
      },
    },
    {
      id: 'shabbos_lechem_exchange', durationSec: 18, lighting: 'tamid_morning', audioCue: 'levite_song',
      props: ['lechem_exchange'],
      look: atTable, fixed: true, shot: [[6.6, 4.4, 2.6], [-0.4, 1.7, 0.9], 46],
      // Here the other tables stand close by on each side, so the camera looks down over them.
      shots: { bayis_rishon: [[3.6, 7.4, 4.6], [-0.6, 1.8, 0.4], 50] },
      title: ['The loaves are exchanged', 'סידור הלחם וסילוקו'],
      subtitle: ['A handbreadth for a handbreadth', 'טפחו של זה כנגד טפחו של זה'],
      badge: ['Inside the Heichal', 'בתוך ההיכל'],
      narration: [
        'Four Kohanim enter the Heichal. Two carry the new loaves in two rows, and two carry the bazichim, the bowls of frankincense. Four have gone before them to take the old ones away. Those who bring stand on the north and those who take stand on the south. As these draw off, those lay down, a handbreadth for a handbreadth, for it is written: “before Me always”.',
        'ארבעה כהנים נכנסים להיכל, שניים בידם שני סדרים של לחם ושניים בידם שני בזיכים של לבונה, וארבעה מקדימים לפניהם ליטול את הישנים. המכניסים עומדים בצפון ופניהם לדרום, והמוציאים עומדים בדרום ופניהם לצפון. אלו מושכים ואלו מניחים, וטפחו של זה כנגד טפחו של זה, שנאמר: ״לפני תמיד״.',
      ],
      sources: [
        src('mMenachos', '11:7', 'יא, ז', 'The eight Kohanim, and where they stand. Rabbi Yosei says that even if the old loaves are taken first and the new ones are laid down after that, this is also “always”.', 'שמונת הכהנים ומקום עמידתם. רבי יוסי אומר: אפילו אלו נוטלים ואלו מניחים, אף זו הייתה תמיד.'),
        src('mMenachos', '11:6', 'יא, ו', 'On Friday the golden rods are taken out from between the loaves and laid along the table.', 'מערב שבת שומטים את קני הזהב שבין החלות ונותנים אותם לאורכו של השולחן.'),
        src('temidin', '5:4', 'ה, ד', 'The same order as law.', 'הסדר הזה להלכה.'),
        src('vayikra', '24:5–9', 'כד, ה–ט', 'Twelve loaves in two rows, every Shabbos.', 'שתים עשרה חלות בשתי מערכות, ביום השבת.'),
        src('shmos', '25:30', 'כה, ל', '“You shall set on the table Lechem HaPanim before Me always.”', '״ונתת על השלחן לחם פנים לפני תמיד״.'),
        src('bMenachos', '96b', 'צו ע״ב', 'The bread stayed hot all week.', 'הלחם נשאר חם כל השבוע.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          badge: ['Inside the Tent', 'בתוך האוהל'],
          narration: [
            `The Torah commands that the bread be set out every Shabbos “before Me always”. How the loaves were exchanged ${here} is not described. The Mishnah tells how it was done in the Temple: two Kohanim with the loaves and two with the frankincense stood on the north, and four who took the old ones stood on the south. As these drew off, those laid down.`,
            `התורה מצווה לערוך את הלחם בכל שבת ״לפני תמיד״. כיצד החליפו את הלחם ${hereHe} לא נתפרש. במשנה מסופר כיצד נעשה הדבר במקדש: שניים ובידם הלחם ושניים ובידם הלבונה עומדים בצפון, וארבעה שנוטלים את הישנים עומדים בדרום. אלו מושכים ואלו מניחים.`,
          ],
        })),
        bayis_rishon: {
          more: [src('bMenachos', '98b', 'צח ע״ב', 'The table of Moshe stood in the middle, with five tables on each side of it.', 'שולחנו של משה באמצע, חמישה מימינו וחמישה משמאלו.')],
        },
      },
    },
    {
      id: 'shabbos_bazichim_burning', durationSec: 16, lighting: 'midday', audioCue: 'pyre',
      props: ['lechem_bazichim', 'lechem_shares'],
      look: (site) => site.basket, shot: [[-7, 7.8, 17.8], [-2.4, 4.5, -2.5], 50],
      shots: { tent: [[-5.4, 3.8, 8.4], [1.8, 1.9, -1.4], 50] },
      title: ['The frankincense and the loaves', 'הבזיכים וחלוקת הלחם'],
      subtitle: ['Two bowls for the altar, twelve loaves for the watches', 'שני בזיכים למזבח ושתים עשרה חלות למשמרות'],
      badge: ['After the Musaf', 'אחר המוספים'],
      narration: [
        'After the Shabbos Musaf (two yearling lambs and two-tenths of an eifah of fine flour), the two bazichim of frankincense are burned in the fire of the altar. Only then may the loaves be eaten. The incoming watch takes six loaves (north of the Azarah) and the outgoing takes six (south); R’ Yehudah rules seven and five. For the Kohen Gadol’s share, the Sages say four or five loaves and Rabbi says always five (Yoma 17b). Rambam rules that he takes half of what each watch receives.',
        'אחר מוסף שבת (שני כבשים בני שנתם ושני עשרונים סולת), נקטרים שני בזיכי הלבונה באש המזבח, ורק אחר כך הלחם מותר באכילה. המשמר הנכנס נוטל שש חלות וחולק בצפון והיוצא שש בדרום (רבי יהודה אומר: שבע וחמש). בחלקו של הכהן הגדול אומרים חכמים ארבע או חמש חלות, ורבי אומר לעולם חמש (יומא יז ע״ב). הרמב״ם פוסק שהוא נוטל מכל משמר חצי מן החלות שזכה בהן.',
      ],
      sources: [
        src('bamidbar', '28:9–10', 'כח, ט–י', 'The Shabbos Musaf: two yearling lambs and two-tenths flour.', 'מוסף שבת: שני כבשים בני שנתם ושני עשרונים סולת.'),
        src('mSukkah', '5:8', 'ה, ח', 'Six loaves for each watch. Rabbi Yehudah says: seven for those who come and five for those who leave.', 'שש חלות לכל משמר. רבי יהודה אומר: הנכנס נוטל שבע, והיוצא חמש.'),
        src('mTamid', '2:5', 'ב, ה', 'On Shabbos the two bazichim are burned on the second pyre, near the south-west corner.', 'בשבת נותנים את שני הבזיכים על המערכה השנייה, שבקרן מערבית דרומית.'),
        src('temidin', '4:11–14', 'ד, יא–יד', 'When the frankincense is burned, how the loaves are shared, and the half that the Kohen Gadol takes from each watch.', 'סדר הקטרת הבזיכים וחלוקת הלחם, והחצי שנוטל הכהן הגדול מכל משמר.'),
        src('bYoma', '17b', 'יז ע״ב', 'The share of the Kohen Gadol: four or five loaves, and Rabbi says always five.', 'חלקו של הכהן הגדול: ארבע או חמש, ורבי אומר לעולם חמש.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          badge: ['Shabbos', 'שבת'],
          narration: [
            `“It shall be for Aharon and his sons, and they shall eat it in a holy place.” The frankincense is burned in the fire of the altar, “a remembrance for the bread”. In the Temple the watch that came in took six loaves and the watch that left took six. How they were shared ${here} is not told.`,
            `״והיתה לאהרן ולבניו ואכלהו במקום קדוש״. את הלבונה מקטירים באש המזבח, ״והיתה ללחם לאזכרה״. במקדש נטל המשמר הנכנס שש חלות והמשמר היוצא שש חלות. כיצד חילקו את הלחם ${hereHe} לא נאמר.`,
          ],
          more: [src('vayikra', '24:7–9', 'כד, ז–ט', 'The frankincense, and the share of Aharon and his sons.', 'הלבונה, וחלקם של אהרן ובניו.')],
        })),
      },
    },
    {
      id: 'shabbos_musaf_song', durationSec: 16, lighting: 'midday', audioCue: 'levite_song',
      props: ['shabbos_choir'],
      look: atDuchan, shot: [[-13, 3.8, -19], [-1, 1.8, -10], 46],
      // In the second Temple the altar is near to the Duchan, so the eye looks along the row, between the two.
      shots: {
        tent: [[-4.5, 3.2, -9], [3, 1.9, 0.2], 50], bayis_rishon: [[-14, 3.8, -25], [-2.4, 1.7, -14.5], 46], bayis_shlishi: [[-15, 3.8, -22.5], [-2, 1.6, -13.5], 46],
        bayis_sheni_ezra: [[-8, 5.3, -19], [0, 1.6, -8], 50], bayis_sheni: [[-6.5, 4.8, -22], [-0.4, 1.7, -9.5], 48],
      },
      title: ['The songs of Shabbos', 'שירת השבת'],
      subtitle: ['“A psalm, a song for the day of Shabbos”', '״מזמור שיר ליום השבת״'],
      badge: ['The wine of the Musaf', 'ניסוך היין של המוסף'],
      narration: [
        'Trumpets sound over the wine of the offerings, and the Levi’im sing. With the Tamid of Shabbos morning they sing “A psalm, a song for the day of Shabbos”. With the Musaf they sing the song Ha’azinu, one part each Shabbos, and complete it in six weeks. At Minchah they sing one passage each Shabbos in a three-week cycle. They begin with “Az Yashir Moshe”, continue the Song at the Sea from “Mi Chamocha” the next week, and sing “Az Yashir Yisrael” (Shiras HaBe’er) the third week.',
        'תוקעים בחצוצרות על ניסוך היין, והלויים משוררים. על תמיד של שחר של שבת הם אומרים ״מזמור שיר ליום השבת״. על המוסף הם אומרים את שירת האזינו, חלק אחד בכל שבת, ומסיימים אותה בשש שבתות. במנחה הם חוזרים על מחזור של שלוש שבתות. בראשונה הם אומרים ״אז ישיר משה״, בשנייה ממשיכים את שירת הים מ״מי כמוכה״, ובשלישית אומרים ״אז ישיר ישראל״, היא שירת הבאר.',
      ],
      sources: [
        src('mTamid', '7:4', 'ז, ד', 'The songs of the seven days. On Shabbos: “a psalm, a song for the time to come”.', 'שיריהם של שבעת הימים. בשבת: ״מזמור שיר לעתיד לבוא״.'),
        src('tehillim', '92:1', 'צב, א', 'The psalm of Shabbos.', 'מזמור השבת.'),
        src('bRoshHashanah', '31a', 'לא ע״א', 'Ha’azinu at Musaf and the three-week cycle at Minchah.', 'שירת האזינו במוסף ומחזור של שלוש שבתות במנחה.'),
        src('temidin', '6:9', 'ו, ט', 'The songs of the Musaf as law.', 'שירת המוספים להלכה.'),
        src('bamidbar', '28:9–10', 'כח, ט–י', 'Two lambs are the Musaf of Shabbos.', 'שני כבשים הם מוסף השבת.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            `Two lambs are added every Shabbos, with their flour and their wine. In the Temple the Levi’im sang with the morning Tamid “A psalm, a song for the day of Shabbos”, and with the Musaf the song Ha’azinu, one part each Shabbos. What was sung ${here} is not recorded.`,
            `בכל שבת מוסיפים שני כבשים, עם סולתם ויינם. במקדש אמרו הלויים על תמיד של שחר ״מזמור שיר ליום השבת״, ועל המוסף את שירת האזינו, חלק אחד בכל שבת. מה אמרו ${hereHe} לא נתפרש.`,
          ],
        })),
      },
    },
  ],
}


// ---------------------------------------------------------------------------
// Kiddush HaChodesh: the witnesses, "Mekudash" and the beacons
// ---------------------------------------------------------------------------

const atBeisDin = (site: FestivalSite): Vec3 => site.beisDin
const atBeacon = (site: FestivalSite): Vec3 => site.beacon

const likeThisSee = src('bRoshHashanah', '20a', 'כ ע״א',
  '“This month is for you”: see one like this, and sanctify it.',
  '״החדש הזה לכם״: כזה ראה וקדש.')

const KIDDUSH_HACHODESH: EventDraft = {
  id: 'kiddush_hachodesh',
  title: ['Kiddush HaChodesh · The Witnesses and the Beacons', 'קידוש החודש · העדים והמשואות'],
  subtitle: ['From the first sight of the moon to the land of Bavel', 'מראיית הלבנה ועד ארץ בבל'],
  badge: ['The thirtieth day of the month', 'יום שלושים לחודש'],
  overview: [
    'Two witnesses tell Beis Din that they saw the new moon. Beis Din questions them and sanctifies the month. At first, fires on the mountains carried the news as far as the exile in Bavel.',
    'שני עדים מעידים בבית דין שראו את הלבנה בחידושה. בית דין בודקים אותם ומקדשים את החודש. בראשונה נשאו משואות אש על ראשי ההרים את הבשורה עד לגולה שבבבל.',
  ],
  notes: {
    mishkan: note('commanded', [
      'The command was given in Egypt: “This month is for you the first of months.” The Sages learn from it: see one like this, and sanctify it. No source describes witnesses or beacons in the wilderness. Both are shown here for teaching.',
      'המצווה ניתנה במצרים: ״החדש הזה לכם ראש חדשים״, ומכאן למדו: כזה ראה וקדש. אין מקור המתאר עדים או משואות במדבר. אלה מוצגים כאן לשם לימוד.',
    ],
    src('shmos', '12:2', 'יב, ב', '“This month is for you the first of months.”', '״החדש הזה לכם ראש חדשים״.'), likeThisSee),
    givon: givonStudy,
    shiloh: note('commanded', [
      'Beis Din must sanctify each month, so that Israel will know on which day the festivals fall. No book describes how this was done at Shiloh. The witnesses and the beacons are shown here for teaching.',
      'מצוות עשה על בית דין לקדש כל חודש, כדי שידעו ישראל באיזה יום הם המועדות. אין בכתובים תיאור כיצד נעשה הדבר בשילה. העדים והמשואות מוצגים כאן לשם לימוד.',
    ],
    src('kiddushHachodesh', '1:7', 'א, ז', 'Beis Din reckons and knows when the new moon can be seen, and sends to all places to tell on which day it is Rosh Chodesh.', 'בית דין מחשבים ויודעים אם ייראה הירח, ושולחים ומודיעים לשאר המקומות באיזה יום הוא ראש חודש.'), likeThisSee),
    bayis_rishon: note('commanded', [
      'In this era people visited a prophet on Rosh Chodesh, as the husband of the Shunamite says: “It is neither Rosh Chodesh nor Shabbos.” How the witnesses were received is told only of later times. Their place in this court is a choice of the model.',
      'בתקופה זו הלכו אל הנביא בראש חודש, כדברי אישה של השונמית: ״לא חדש ולא שבת״. כיצד קיבלו את העדים מסופר רק על ימים מאוחרים יותר. מקומם בחצר זו הוא בחירת המודל.',
    ],
    src('melachim2', '4:23', 'ד, כג', '“It is neither Rosh Chodesh nor Shabbos.”', '״לא חדש ולא שבת״.')),
    bayis_sheni_ezra: note('recorded', [
      'The Gemara says that from the days of Ezra the month of Elul was never found to be a full month. So the months were sanctified in his time. It is not told when the beacons began.',
      'בגמרא נאמר: ״מימות עזרא ואילך לא מצינו אלול מעובר״. הרי שקידשו את החודשים בימיו. מתי התחילו להשיא משואות לא נתפרש.',
    ],
    src('bRoshHashanah', '19b', 'יט ע״ב', 'Elul was never a full month from the days of Ezra.', 'מימות עזרא ואילך לא מצינו אלול מעובר.')),
    bayis_sheni: note('recorded', [
      'The Mishnah tells of this era: the court where the witnesses gathered, the questions, the word “Mekudash” and the beacons. When the Kusim lit false fires, Beis Din sent messengers instead. The place of the court Beis Ya’azek is not known, so the model shows it in Ezras Nashim.',
      'המשנה מספרת על ימי הבית השני: החצר שבה התכנסו העדים, השאלות, המילה ״מקודש״ והמשואות. משקלקלו הכותים התקינו שיהיו שלוחים יוצאים. מקומה של חצר בית יעזק אינו ידוע, ובמודל היא מוצגת בעזרת נשים.',
    ],
    src('mRoshHashanah', '2:2–7', 'ב, ב–ז', 'The beacons, the court of the witnesses, the questions and the word “Mekudash”.', 'המשואות, חצר העדים, השאלות ו״מקודש״.')),
    bayis_shlishi: note('awaited', [
      'Yeshayahu says that all people will come “from month to month” to bow before Hashem. Yechezkel sees the gate of the inner court open on the day of the new month. The Mishnah of the Second Temple is shown here.',
      'ישעיהו מתנבא: ״והיה מדי חדש בחדשו... יבוא כל בשר להשתחות לפני״. יחזקאל רואה את שער החצר הפנימית נפתח ביום החודש. כאן מוצג הסדר שבמשנה על ימי הבית השני.',
    ],
    src('yeshayahu', '66:23', 'סו, כג', '“From month to month and from Shabbos to Shabbos.”', '״מדי חדש בחדשו ומדי שבת בשבתו״.'),
    src('yechezkel', '46:1–3', 'מו, א–ג', 'The gate is opened on the day of the new month.', 'השער נפתח ביום החודש.')),
  },
  stages: [
    {
      id: 'kh_witnesses', durationSec: 18, lighting: 'midday', audioCue: 'crowd',
      props: ['moon_witnesses'],
      look: atBeisDin, fixed: true, shot: [[-1.5, 4.8, 14.5], [-1.2, 2, -0.6], 46],
      title: ['The witnesses of the new moon', 'עדות החודש'],
      subtitle: ['“Say how you saw the moon”', '״אמור, כיצד ראית את הלבנה״'],
      badge: ['Beis Ya’azek', 'בית יעזק'],
      narration: [
        'Whoever saw the new moon hurries to Yerushalayim. The witnesses gather in a large court called Beis Ya’azek. Beis Din examines them there, and the pair that came first is examined first. The older one is asked: “Say how you saw the moon: before the sun or behind it? To its north or to its south?” Large meals are made for them, so that they will come again.',
        'מי שראה את הלבנה בחידושה ממהר לירושלים. ״חצר גדולה הייתה בירושלים, ובית יעזק הייתה נקראת״, ושם בית דין בודקים את העדים. זוג שבא ראשון נבדק ראשון. שואלים את הגדול שבהם: ״אמור, כיצד ראית את הלבנה, לפני החמה או לאחר החמה? לצפונה או לדרומה?״ וסעודות גדולות עושים להם, כדי שיהיו רגילים לבוא.',
      ],
      sources: [
        src('mRoshHashanah', '2:5–6', 'ב, ה–ו', 'The court Beis Ya’azek, the meals, and how each pair is questioned.', 'חצר בית יעזק, הסעודות, וכיצד בודקים כל זוג.'),
        src('mRoshHashanah', '2:8', 'ב, ח', 'Rabban Gamliel had pictures of the moon on a tablet and on the wall of his upper room. He asked: “Did you see like this or like this?” The tablet is shown here for teaching.', '״דמות צורות לבנה היו לו לרבן גמליאל בטבלא ובכותל בעלייתו״, והיה שואל: ״הכזה ראית או כזה?״ הטבלה מוצגת כאן לשם לימוד.'),
        src('kiddushHachodesh', '2:4', 'ב, ד', 'The questions as law.', 'סדר הבדיקה להלכה.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            `“This month is for you.” The Sages learn from this verse that the month is sanctified by those who saw the new moon. The Mishnah tells how Beis Din questioned the witnesses in Yerushalayim, one pair after another: “Say how you saw the moon: before the sun or behind it?” How it was done ${here} is not told.`,
            `״החדש הזה לכם״ – כזה ראה וקדש. במשנה מסופר כיצד בדקו בית דין את העדים בירושלים, זוג אחר זוג: ״אמור, כיצד ראית את הלבנה, לפני החמה או לאחר החמה?״ כיצד נעשה הדבר ${hereHe} לא נאמר.`,
          ],
          more: [likeThisSee],
        })),
      },
    },
    {
      id: 'kh_mekudash', durationSec: 14, lighting: 'tamid_afternoon', audioCue: 'crowd',
      props: ['moon_mekudash'],
      look: atBeisDin, fixed: true, shot: [[-3.6, 4.8, 12.6], [-1.4, 2.4, -1], 50],
      title: ['“Mekudash!”', '״מקודש!״'],
      subtitle: ['The head of Beis Din speaks, and all the people answer', 'ראש בית דין אומר, וכל העם עונים אחריו'],
      badge: ['Before nightfall', 'קודם שתחשך'],
      narration: [
        'The words of the two witnesses agree. The head of Beis Din says “Mekudash”, “Sanctified”, and all the people answer after him: “Mekudash, mekudash!” This is done only by day. If night falls before the word is said, the month is not sanctified on that day. The days of the festivals are counted from here.',
        'נמצאו דברי שני העדים מכוונים. ראש בית דין אומר ״מקודש״, וכל העם עונים אחריו: ״מקודש, מקודש״. אין מקדשים אלא ביום. חשכה ולא הספיקו לומר ״מקודש״ – אין החודש מתקדש באותו יום. מן היום הזה מונים את ימי המועדות.',
      ],
      sources: [
        src('mRoshHashanah', '2:7', 'ב, ז', 'The word of the head of Beis Din and the answer of the people.', 'ראש בית דין אומר מקודש, וכל העם עונים אחריו.'),
        src('mRoshHashanah', '3:1', 'ג, א', 'If it grew dark before they said “Mekudash”, the old month has thirty days.', 'לא הספיקו לומר מקודש עד שחשכה – הרי זה מעובר.'),
        src('bRoshHashanah', '24a', 'כד ע״א', 'From “the appointed times of Hashem” the Gemara learns that the head of Beis Din says the word and that the people answer.', 'מן הפסוק ״מועדי ה׳״ למדו שראש בית דין אומר והעם עונים.'),
        src('kiddushHachodesh', '2:8', 'ב, ח', 'The month is sanctified only by day, and by three.', 'אין מקדשים את החודש אלא ביום, ובשלושה.'),
      ],
      eras: {
        ...tents(() => ({
          badge: ['Shown for teaching', 'לשם לימוד'],
          more: [src('shmos', '12:2', 'יב, ב', '“This month is for you the first of months.”', '״החדש הזה לכם ראש חדשים״.')],
        })),
      },
    },
    {
      id: 'kh_masuos_olives', durationSec: 16, lighting: 'twilight', audioCue: 'night_fire',
      props: ['beacon_man', 'beacon_chain'],
      look: atBeacon, fixed: true, shot: [[-9.4, 3.4, 12.4], [1.9, 6.6, -2.2], 52],
      title: ['The fire on Har HaMishchah', 'המשואה בהר המשחה'],
      subtitle: ['Cedar poles, reeds, oil-wood and tow of flax', 'כלונסאות של ארז, קנים, עצי שמן ונעורת של פשתן'],
      badge: ['The night after', 'במוצאי יום שלושים'],
      narration: [
        'On the night after the thirtieth day a man stands on the top of Har HaMishchah, the Mount of Olives. He has long poles of cedar with reeds, oil-wood and tow of flax, tied together with a cord, and he sets fire to them. He moves the fire to and fro, up and down, until he sees another man do the same on the next mountain.',
        'במוצאי יום שלושים עומד אדם בראש הר המשחה. בידו כלונסאות של ארז ארוכים, קנים, עצי שמן ונעורת של פשתן, כרוכים במשיחה, והוא מצית בהם את האור. הוא מוליך ומביא, מעלה ומוריד, עד שהוא רואה את חברו עושה כן בראש ההר השני.',
      ],
      sources: [
        src('mRoshHashanah', '2:3', 'ב, ג', 'What the beacon is made of, and how it is moved.', 'ממה עושים את המשואה וכיצד מניפים אותה.'),
        src('bRoshHashanah', '22b–23a', 'כב ע״ב–כג ע״א', 'Fires are lit only for a month that was sanctified on the thirtieth day, and on the night after it.', 'אין משיאים משואות אלא על חודש שנראה בזמנו, לאור עיבורו.'),
        src('kiddushHachodesh', '3:8', 'ג, ח', 'At first Beis Din lit beacons, and later it sent messengers.', 'בראשונה היו משיאים משואות, ואחר כך התקינו שיהיו שלוחים יוצאים.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          title: ['The fire that carries the news', 'המשואה'],
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            `In the land of Israel a man stood on the top of Har HaMishchah with long poles of cedar, reeds, oil-wood and tow of flax. He set fire to them and moved the fire to and fro, up and down, until he saw another man do the same on the next mountain. No source tells of such fires ${here}. One is shown on the open ground before the court.`,
            `בארץ ישראל עמד אדם בראש הר המשחה ובידו כלונסאות של ארז ארוכים, קנים, עצי שמן ונעורת של פשתן. הוא הצית בהם את האור, הוליך והביא, העלה והוריד, עד שראה את חברו עושה כן בראש ההר השני. אין מקור למשואות כאלה ${hereHe}. משואה אחת מוצגת כאן בשדה שלפני החצר.`,
          ],
        })),
      },
    },
    {
      id: 'kh_beacon_chain', durationSec: 18, lighting: 'twilight', audioCue: 'wind',
      props: ['beacon_man', 'beacon_chain'],
      look: atBeacon, fixed: true, shot: [[-150, 84, 112], [609, -60, -375], 45],
      shots: { tent: [[-230, 108, 170], [609, -2, -375], 45] },
      title: ['From mountain to mountain', 'מהר להר'],
      subtitle: ['Har HaMishchah, Sartava, Grofina, Chavran, Beis Biltin', 'הר המשחה, סרטבא, גרופינא, חוורן, בית בלתין'],
      badge: ['As far as Bavel', 'עד הגולה'],
      narration: [
        'From Har HaMishchah the fire passes to Sartava, from Sartava to Grofina, from Grofina to Chavran, and from Chavran to Beis Biltin. The man there moves his torch until he sees the whole exile before him like one great fire, because each person there goes up to the roof with a torch. Later the Kusim lit false fires, and messengers were sent instead.',
        'מהר המשחה לסרטבא, ומסרטבא לגרופינא, ומגרופינא לחוורן, ומחוורן לבית בלתין. משם לא זזו, אלא מוליך ומביא ומעלה ומוריד עד שהוא רואה את כל הגולה לפניו כמדורת האש: כל אחד נוטל אבוקה בידו ועולה לראש גגו. משקלקלו הכותים התקינו שיהיו שלוחים יוצאים.',
      ],
      sources: [
        src('mRoshHashanah', '2:4', 'ב, ד', 'The five mountains. The hills of this model are not a map of them, and the fires are drawn larger and nearer than they were.', 'חמשת ההרים. ההרים שבמודל אינם מפה שלהם, והאש מוצגת גדולה וקרובה משהייתה.'),
        src('bRoshHashanah', '23b', 'כג ע״ב', 'What “the exile” is, and that each person goes up to the roof with a torch.', 'מהי הגולה, וכל אחד ואחד נוטל אבוקה בידו ועולה לראש גגו.'),
        src('mRoshHashanah', '2:2', 'ב, ב', 'Why the beacons were stopped.', 'מדוע בטלו המשואות.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            `The Mishnah names the mountains that carried the news from Yerushalayim: Har HaMishchah, Sartava, Grofina, Chavran and Beis Biltin. From the last one the man saw the whole exile before him like one great fire. No source tells of such fires ${here}. They are shown on the mountains around this court, to teach how the news went out.`,
            `במשנה נמנו ההרים שנשאו את הבשורה מירושלים: הר המשחה, סרטבא, גרופינא, חוורן ובית בלתין. מן ההר האחרון ראה האיש את כל הגולה לפניו כמדורת האש. אין מקור למשואות כאלה ${hereHe}. הן מוצגות על ההרים שסביב החצר, כדי ללמד כיצד יצאה הבשורה.`,
          ],
        })),
      },
    },
  ],
}

// ---------------------------------------------------------------------------
// Korban HaOmer: the night reaping, the flour and the waving
// ---------------------------------------------------------------------------

const atField = (site: FestivalSite): Vec3 => site.field
const atMarket = (site: FestivalSite): Vec3 => site.market
const atStaves = (site: FestivalSite): Vec3 => site.staves
const atLoaves = (site: FestivalSite): Vec3 => site.loaves

const thirteenSieves = src('mMenachos', '10:4', 'י, ד',
  'The order: beaten, parched in a pipe with holes, spread in the wind, ground and sifted. It is not told who does the work, or what the pipe is made of.',
  'הסדר: חובטים, מקלים באבוב מנוקב, שוטחים ברוח, טוחנים ומנפים. לא נאמר מי עושה במלאכה, וממה עשוי האבוב.')

const KORBAN_HAOMER: EventDraft = {
  id: 'korban_haomer',
  title: ['Korban HaOmer · The First Barley', 'קרבן העומר · ראשית הקציר'],
  subtitle: ['Reaped at night, waved in the morning', 'קצירה בלילה ותנופה בבוקר'],
  badge: ['16 Nissan', 'ט״ז בניסן'],
  overview: [
    'On the night after the first day of Pesach three men reap barley before a large crowd. It is parched, ground and sifted through thirteen sieves. In the morning a Kohen waves the Omer, and from then on all Israel may eat of the new grain.',
    'במוצאי יום טוב הראשון של פסח קוצרים שלושה אנשים שעורים במעמד קהל גדול. קולים אותן, טוחנים ומנפים בשלוש עשרה נפות. בבוקר מניף הכהן את העומר, ומאז מותר כל ישראל בתבואה חדשה.',
  ],
  notes: {
    mishkan: note('not_practised', [
      'The Omer was not brought in the wilderness. The command begins with the land: “When you come to the land that I give you and you reap its harvest, you shall bring the Omer, the first of your harvest, to the Kohen.” It is shown here for teaching.',
      'במדבר לא הביאו עומר. המצווה נאמרה על הארץ: ״כי תבאו אל הארץ אשר אני נתן לכם וקצרתם את קצירה, והבאתם את עמר ראשית קצירכם אל הכהן״. הסדר מוצג כאן לשם לימוד.',
    ],
    src('vayikra', '23:10–11', 'כג, י–יא', '“When you come to the land.”', '״כי תבאו אל הארץ״.')),
    givon: givonStudy,
    shiloh: note('commanded', [
      'When Israel entered the land under Yehoshua they ate of its grain only “on the day after the Pesach”. The Gemara learns from this that they brought the Omer first. No book describes the Omer at Shiloh. The order of the Mishnah is shown here for teaching.',
      'כשנכנסו ישראל לארץ בימי יהושע אכלו מתבואתה רק ״ממחרת הפסח״. מכאן למדו בגמרא שהקריבו עומר ואחר כך אכלו. אין בכתובים תיאור של העומר בשילה. כאן מוצג סדר המשנה לשם לימוד.',
    ],
    src('yehoshua', '5:10–12', 'ה, י–יב', 'At Gilgal they ate matzos and parched grain on the day after the Pesach.', 'בגלגל אכלו מצות וקלוי ממחרת הפסח.'),
    src('bKiddushin', '37b–38a', 'לז ע״ב–לח ע״א', 'They brought the Omer, and then they ate.', 'הקריבו עומר ואחר כך אכלו.')),
    bayis_rishon: note('commanded', [
      'The Rambam writes that the prophets and the Sanhedrin of every generation had the Omer waved on the sixteenth of Nissan, on a weekday or on Shabbos. No book describes the reaping in this era. The order of the Mishnah is shown here.',
      'כתב הרמב״ם שהנביאים והסנהדרין בכל דור ודור היו מניפים את העומר בשישה עשר בניסן, בין בחול בין בשבת. אין בכתובים תיאור של הקצירה בתקופה זו. כאן מוצג הסדר שבמשנה.',
    ],
    src('temidin', '7:11', 'ז, יא', 'The Omer was waved on the sixteenth of Nissan in every generation.', 'בכל דור ודור הניפו את העומר בשישה עשר בניסן.')),
    bayis_sheni_ezra: note('commanded', [
      'Those who returned from Bavel built the altar first and brought again the offerings “of all the appointed times of Hashem”. The Omer itself is not named there. The Mishnah, which tells of later years, is shown here.',
      'שבי הגולה בנו תחילה את המזבח, וחזרו והקריבו את הקרבנות ״לכל מועדי ה׳ המקדשים״. העומר עצמו לא נזכר שם. כאן מוצג סדר המשנה, המספרת על השנים שאחר כך.',
    ],
    src('ezra', '3:5', 'ג, ה', 'The offerings of all the appointed times begin again.', 'קרבנות המועדים מתחדשים.')),
    bayis_sheni: note('recorded', [
      'The tenth chapter of Menachos tells how the Omer was made. The barley came from near Yerushalayim. In one year it was brought from Gagos Tzrifin, and the two loaves of Shavuos from the valley of Ein Socher.',
      'הפרק העשירי של מסכת מנחות מתאר את עשיית העומר. מצוותו לבוא מן הקרוב לירושלים. מעשה ובא מגגות צריפין, ושתי הלחם מבקעת עין סוכר.',
    ],
    src('mMenachos', '10:2–5', 'י, ב–ה', 'Where the barley came from, the reaping, the flour and the waving.', 'מהיכן בא העומר, הקצירה, הסולת והתנופה.')),
    bayis_shlishi: note('awaited', [
      'After the Churban Rabban Yochanan ben Zakkai ruled that the new grain is forbidden for the whole day of the waving. The Gemara gives the reason: soon the House will be rebuilt, and then the Omer will permit it again.',
      'משחרב בית המקדש התקין רבן יוחנן בן זכאי שיהא יום הנף כולו אסור. בגמרא נתפרש הטעם: ״מהרה יבנה בית המקדש״, ואז ישוב העומר להתיר את החדש.',
    ],
    src('mMenachos', '10:5', 'י, ה', 'The ruling of Rabban Yochanan ben Zakkai.', 'תקנת רבן יוחנן בן זכאי.'),
    src('bMenachos', '68b', 'סח ע״ב', '“Soon the House will be rebuilt.”', '״מהרה יבנה בית המקדש״.')),
  },
  stages: [
    {
      id: 'omer_night_reaping', durationSec: 18, lighting: 'twilight', audioCue: 'crowd',
      props: ['omer_field', 'omer_reapers'],
      look: atField, fixed: true, shot: [[-12.5, 3.5, 2], [2, 4.3, -0.4], 50],
      title: ['Reaping the Omer at night', 'קצירת העומר בלילה'],
      subtitle: ['Three men, three baskets, three sickles', 'שלושה אנשים, שלוש קופות, שלוש מגלות'],
      badge: ['The night of 16 Nissan', 'ליל ט״ז בניסן'],
      narration: [
        'The messengers of Beis Din tied the barley in bundles before Yom Tov. Now people from all the nearby towns gather, so that it is reaped before a large crowd. The reaper asks: “Has the sun set?” “Yes!” “With this sickle?” “Yes!” “Into this basket?” “Yes!” He asks each question three times, because the Baytusim denied that the Omer is reaped on this night.',
        'שלוחי בית דין עשו את השעורים כריכות מערב יום טוב. עתה מתכנסות כל העיירות הסמוכות, ״כדי שיהא נקצר בעסק גדול״. הקוצר שואל: ״בא השמש?״ – ״הין!״ ״מגל זו?״ – ״הין!״ ״קופה זו?״ – ״הין!״ שלוש פעמים על כל דבר ודבר, מפני הביתוסים שאמרו שאין קצירת העומר במוצאי יום טוב.',
      ],
      sources: [
        src('mMenachos', '10:3', 'י, ג', 'The bundles, the crowd and the questions. Each thing is asked three times.', 'הכריכות, הקהל והשאלות: שלוש פעמים על כל דבר ודבר.'),
        src('mMenachos', '10:1', 'י, א', 'Three se’ah of barley, reaped by three men, with three baskets and three sickles.', 'שלוש סאים, בשלושה בני אדם ובשלוש קופות ובשלוש מגלות.'),
        src('mMenachos', '10:2', 'י, ב', 'The Omer comes from near Yerushalayim. The valley east of Har HaBayis is a choice of the model.', 'מצוות העומר להביא מן הקרוב. העמק שממזרח להר הבית הוא בחירת המודל.'),
        src('temidin', '7:10–11', 'ז, י–יא', 'The usual fields lay in the south. The reaper asks all who stand there, and they answer.', 'היה דרכן להביא מן השדות שבדרום. הקוצר שואל את כל העומדים שם, והם עונים.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            `The Mishnah tells how the Omer was reaped near Yerushalayim. The barley was tied in bundles, and people from all the nearby towns came. The reaper asked: “Has the sun set?” “Yes!” “With this sickle?” “Yes!” “Into this basket?” “Yes!” He asked each question three times. No source tells of this ${here}. The field here is for teaching.`,
            `במשנה מסופר כיצד קצרו את העומר סמוך לירושלים. השעורים נכרכו כריכות, וכל העיירות הסמוכות התכנסו. הקוצר שאל: ״בא השמש?״ – ״הין!״ ״מגל זו?״ – ״הין!״ ״קופה זו?״ – ״הין!״ שלוש פעמים על כל דבר ודבר. אין מקור המספר על כך ${hereHe}. השדה מוצג כאן לשם לימוד.`,
          ],
        })),
      },
    },
    {
      id: 'omer_parching_sieves', durationSec: 16, lighting: 'twilight', audioCue: 'night_fire',
      props: ['omer_parching'],
      look: atStaves, fixed: true, shot: [[0.8, 4, -12.5], [-0.2, 2.5, 0.4], 50],
      // In Shiloh stone tables stand along the north wall, so that view looks down over them.
      shots: { tent: [[0.6, 3.6, -8.6], [-0.4, 2, 1], 56], shiloh: [[-0.2, 5.9, -5.6], [-0.6, 1.5, 2], 60], bayis_sheni: [[0.8, 3.96, -10.5], [-0.2, 2.5, 0.4], 50] },
      title: ['Fire, wind and thirteen sieves', 'אור, רוח ושלוש עשרה נפות'],
      subtitle: ['From three se’ah of barley to one issaron', 'משלוש סאים שעורים לעשרון אחד'],
      badge: ['The same night', 'באותו לילה'],
      narration: [
        'The baskets are brought to the Azarah. The grain is parched in a pipe that is full of holes, “so that the fire reaches all of it”. It is spread out in the Azarah, and the wind blows over it. It is ground in a mill for grits, and one issaron of flour is taken from it, sifted through thirteen sieves.',
        'מביאים את הקופות לעזרה. נותנים את השעורים לאבוב, ״ואבוב היה מנוקב, כדי שיהא האור שולט בכולו״. שוטחים אותן בעזרה והרוח מנשבת בהן, טוחנים אותן בריחיים של גרוסות, ומוציאים מהן עשרון אחד שהוא מנופה בשלוש עשרה נפה.',
      ],
      sources: [
        thirteenSieves,
        src('temidin', '7:12', 'ז, יב', 'All three se’ah are ground, and one issaron comes out of them. The rest is redeemed, and anyone may eat it.', 'טוחנים את שלוש הסאים ומוציאים מהן עשרון אחד. השאר נפדה ונאכל לכל אדם.'),
      ],
      eras: { ...tents(() => ({ badge: ['Shown for teaching', 'לשם לימוד'] })) },
    },
    {
      id: 'omer_tenufah', durationSec: 16, lighting: 'midday', audioCue: 'levite_song',
      props: ['omer_waving'],
      look: atLoaves, fixed: true, shot: [[-2.6, 3.7, 8.4], [0.1, 1.9, 0], 44],
      title: ['The waving of the Omer', 'תנופת העומר'],
      subtitle: ['To and fro, up and down', 'מוליך ומביא, מעלה ומוריד'],
      badge: ['After the Musaf of the day', 'אחר מוסף היום'],
      narration: [
        'In the morning the flour is mixed with oil, and frankincense is put on it. On the east side a Kohen waves it to and fro, up and down. He brings it near at the south-west corner of the altar, takes a handful and burns it on the altar. The rest is eaten by the Kohanim. A lamb is offered with the Omer.',
        'בבוקר בוללים את הסולת בשמן ונותנים עליה לבונה. במזרח מניף הכהן את העומר, מוליך ומביא, מעלה ומוריד. הוא מגיש אותו בקרן דרומית מערבית של המזבח, קומץ ומקטיר, והשאר נאכל לכהנים. עם העומר מקריבים כבש לעולה.',
      ],
      sources: [
        src('vayikra', '23:11–13', 'כג, יא–יג', '“He shall wave the Omer before Hashem.” A lamb is offered on the same day.', '״והניף את העמר לפני ה׳״, וכבש לעולה ביום הניפכם את העומר.'),
        src('mMenachos', '10:4', 'י, ד', 'Oil, frankincense, the waving, the handful and what is left.', 'השמן, הלבונה, התנופה, הקמיצה והשיריים.'),
        src('temidin', '7:12', 'ז, יב', 'He waves it in the east and brings it near at the south-west corner.', 'מניפו במזרח ומגישו כנגד קרן דרומית מערבית.'),
        src('bMenachos', '62a', 'סב ע״א', 'To and fro, to hold back bad winds; up and down, to hold back bad dews.', 'מוליך ומביא כדי לעצור רוחות רעות, מעלה ומוריד כדי לעצור טללים רעים.'),
      ],
      eras: { mishkan: { badge: ['Shown for teaching', 'לשם לימוד'] } },
    },
    {
      id: 'omer_chadash_permitted', durationSec: 16, lighting: 'midday', audioCue: 'crowd',
      props: ['omer_field', 'omer_new_grain'],
      look: atMarket, fixed: true, shot: [[12, 8, -1], [-12, 4.2, 3.6], 50],
      shots: { tent: [[11, 4.6, 3.4], [-1, 2.2, -0.4], 50] },
      title: ['The new grain is permitted', 'הותר החדש'],
      subtitle: ['“Full of flour and parched grain”', '״מלא קמח וקלי״'],
      badge: ['16 Nissan', 'ט״ז בניסן'],
      narration: [
        'The Omer has been offered, and the new grain is permitted at once. Those who leave the Azarah find the market of Yerushalayim full of flour and parched grain. Those who are far away may eat from midday, because they know that Beis Din is not slow about it. From this day Israel counts seven weeks to Shavuos.',
        'קרב העומר, והותר החדש מיד. היוצאים מן העזרה מוצאים את שוק ירושלים מלא קמח וקלי. הרחוקים מותרים מחצות היום ואילך, מפני שהם יודעים שאין בית דין מתעצלים בו. מן היום הזה סופרים ישראל שבעה שבועות עד חג השבועות.',
      ],
      sources: [
        src('mMenachos', '10:5', 'י, ה', 'The market of Yerushalayim, and those who are far away. Here the market stands across the valley, so that the House is in view.', 'שוק ירושלים והרחוקים. כאן מוצג השוק מעבר לעמק, כדי שייראה הבית.'),
        src('vayikra', '23:14–15', 'כג, יד–טו', 'No bread, parched grain or fresh ears until this day. From it seven weeks are counted.', '״ולחם וקלי וכרמל לא תאכלו עד עצם היום הזה״, וממנו סופרים שבעה שבועות.'),
        src('temidin', '7:22', 'ז, כב', 'The counting of the seven weeks.', 'ספירת שבעת השבועות.'),
      ],
      eras: {
        mishkan: {
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            '“Bread, parched grain and fresh ears you shall not eat until this very day, until you have brought the offering of your G-d.” In the land of Israel the Omer permits the new grain. The Mishnah tells that the market of Yerushalayim was full of flour and parched grain on that day. A small market is shown here for teaching.',
            '״ולחם וקלי וכרמל לא תאכלו עד עצם היום הזה, עד הביאכם את קרבן אלוקיכם״. בארץ ישראל מתיר העומר את התבואה החדשה. במשנה מסופר שהיה שוק ירושלים מלא קמח וקלי באותו יום. שוק קטן מוצג כאן לשם לימוד.',
          ],
        },
        shiloh: {
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            'Once the Omer is offered, the new grain is permitted at once. At Gilgal Israel ate “matzos and parched grain on this very day”. The Mishnah tells of later times, when the market of Yerushalayim was full of flour and parched grain. From this day Israel counts seven weeks to Shavuos.',
            'משקרב העומר הותר החדש מיד. בגלגל אכלו ישראל ״מצות וקלוי בעצם היום הזה״. המשנה מספרת על ימים מאוחרים יותר, ששוק ירושלים היה מלא קמח וקלי. מן היום הזה סופרים ישראל שבעה שבועות עד חג השבועות.',
          ],
          more: [src('yehoshua', '5:11', 'ה, יא', 'Matzos and parched grain on the day after the Pesach.', '״מצות וקלוי״ ממחרת הפסח.')],
        },
      },
    },
  ],
}

// ---------------------------------------------------------------------------
// Rosh Hashanah: the shofar between two trumpets
// ---------------------------------------------------------------------------

const atGateSteps = (site: FestivalSite): Vec3 => site.gateSteps

const ROSH_HASHANAH: EventDraft = {
  id: 'rosh_hashanah',
  title: ['Rosh Hashanah · The Shofar and the Trumpets', 'ראש השנה · השופר והחצוצרות'],
  subtitle: ['“With trumpets and the voice of the shofar”', '״בחצצרות וקול שופר״'],
  badge: ['1 Tishrei', 'א׳ בתשרי'],
  overview: [
    'In the Mikdash the shofar of Rosh Hashanah sounds between two silver trumpets. Its mouth is covered with gold. The trumpets stop and the shofar goes on, because the shofar is the mitzvah of the day. The Musaf is offered, and the people make Hashem King over them.',
    'במקדש תוקעים בראש השנה בשופר שפיו מצופה זהב, ושתי חצוצרות של כסף מן הצדדים. החצוצרות מקצרות והשופר מאריך, שמצוות היום בשופר. מקריבים את מוסף היום, והעם ממליך עליו את ה׳.',
  ],
  notes: {
    mishkan: note('commanded', [
      'The day is commanded in the Torah as “a remembrance with a teruah”, and its Musaf is written in Bamidbar. The Mishnah says that what is written in Bamidbar was offered in the wilderness. How the shofar sounded there is not told. The order of the Temple is shown for teaching.',
      'היום נזכר בתורה: ״שבתון זכרון תרועה״, ומוספו כתוב בספר במדבר. במשנה אמרו שכל האמור בחומש הפקודים קרב במדבר. כיצד תקעו שם בשופר לא נתפרש. סדר התקיעות של המקדש מוצג כאן לשם לימוד.',
    ],
    src('vayikra', '23:24', 'כג, כד', '“A remembrance with a teruah.”', '״זכרון תרועה מקרא קדש״.'),
    src('mMenachos', '4:3', 'ד, ג', 'What is written in Bamidbar was offered in the wilderness.', '״כל האמור בחומש הפקודים קרב במדבר״.')),
    givon: givonStudy,
    shiloh: note('commanded', [
      'Chanah prayed at the doorpost of the House in Shiloh for a son. The Gemara says that on Rosh Hashanah Sarah, Rachel and Chanah were remembered. How the shofar sounded at Shiloh is not told. The order of the Temple is shown for teaching.',
      'חנה התפללה על בן אצל מזוזת היכל ה׳ בשילה. בגמרא אמרו: ״בראש השנה נפקדה שרה, רחל וחנה״. כיצד תקעו בשילה לא נתפרש. סדר התקיעות של המקדש מוצג כאן לשם לימוד.',
    ],
    src('bRoshHashanah', '10b–11a', 'י ע״ב–יא ע״א', 'On Rosh Hashanah Sarah, Rachel and Chanah were remembered.', 'בראש השנה נפקדה שרה, רחל וחנה.')),
    bayis_rishon: note('commanded', [
      '“Blow the shofar at the new moon, at the covered time for our festival day.” This psalm of Asaf is the song of the day. David set Asaf and his brothers to give thanks to Hashem. No book describes Rosh Hashanah in the first House. The order of the Mishnah is shown here.',
      '״תקעו בחדש שופר, בכסה ליום חגנו״. מזמור זה לאסף הוא שיר היום. דוד העמיד את אסף ואחיו להודות לה׳. אין בכתובים תיאור של ראש השנה בבית הראשון. כאן מוצג הסדר שבמשנה.',
    ],
    src('tehillim', '81:1–5', 'פא, א–ה', 'The psalm of Asaf for the day.', 'מזמור אסף ליום חגנו.'),
    src('divrei1', '16:4–7', 'טז, ד–ז', 'David sets Asaf and his brothers to give thanks.', 'דוד מעמיד את אסף ואחיו להודות לה׳.')),
    bayis_sheni_ezra: note('recorded', [
      'From the first day of the seventh month those who returned began to bring offerings on the new altar. In the days of Ezra the people gathered on that day before the Water Gate and heard the Torah. The order of the shofar is told by the Mishnah, for later years.',
      'מן היום הראשון לחודש השביעי החלו שבי הגולה להקריב על המזבח החדש. בימי עזרא נאסף כל העם ביום הזה לפני שער המים ושמע את דברי התורה. סדר התקיעות מסופר במשנה, על השנים שאחר כך.',
    ],
    src('ezra', '3:6', 'ג, ו', 'The offerings begin on the first day of the seventh month.', 'מיום אחד לחודש השביעי החלו להעלות עולות.'),
    src('nechemyah', '8:1–3', 'ח, א–ג', 'Ezra reads before the Water Gate from the first light until midday.', 'עזרא קורא לפני שער המים מן האור ועד מחצית היום.')),
    bayis_sheni: note('recorded', [
      'When Rosh Hashanah fell on Shabbos they blew in the Mikdash but not in the rest of the land. Once the witnesses of the new moon came so late that the Levi’im erred in the song. From then on witnesses were received only until Minchah.',
      '״יום טוב של ראש השנה שחל להיות בשבת – במקדש היו תוקעים, אבל לא במדינה״. פעם אחת נשתהו עדי החודש מלבוא ונתקלקלו הלויים בשיר. התקינו שלא יהיו מקבלים עדים אלא עד המנחה.',
    ],
    src('mRoshHashanah', '4:1', 'ד, א', 'Rosh Hashanah that falls on Shabbos.', 'ראש השנה שחל להיות בשבת.'),
    src('mRoshHashanah', '4:4', 'ד, ד', 'The late witnesses and the song of the Levi’im.', 'העדים שנשתהו ושיר הלויים.')),
    bayis_shlishi: note('awaited', [
      '“On that day a great shofar will be blown, and those who are lost in the land of Ashur and those who are cast out in the land of Egypt will come and bow before Hashem on the holy mountain in Yerushalayim.” The order of the Mishnah is shown here.',
      '״והיה ביום ההוא יתקע בשופר גדול, ובאו האבדים בארץ אשור והנדחים בארץ מצרים, והשתחוו לה׳ בהר הקדש בירושלם״. כאן מוצג הסדר שבמשנה.',
    ],
    src('yeshayahu', '27:13', 'כז, יג', 'The great shofar of the future.', 'השופר הגדול לעתיד לבוא.')),
  },
  stages: [
    {
      id: 'rh_shofar_trumpets', durationSec: 18, lighting: 'tamid_morning', audioCue: 'shofar',
      props: ['rh_blowers'],
      look: atGateSteps, fixed: true, shot: [[8, 3, 8.2], [-1.2, 2.85, 0.5], 42],
      title: ['The shofar between two trumpets', 'השופר ושתי החצוצרות'],
      subtitle: ['The shofar sounds long, the trumpets short', 'השופר מאריך והחצוצרות מקצרות'],
      badge: ['At the eastern gates', 'בשערי מזרח'],
      narration: [
        'Two trumpets stand beside the shofar. The Mishnah (Rosh Hashanah 3:3) describes a straight ibex horn with gold plating away from the lips, while Rambam (Hilchos Shofar 1:1–2) and R’ Yehudah rule a bent ram’s horn — switchable live in the Shittos panel. The shofar sounds long and the trumpets short, because the mitzvah of the day is the shofar. This was done only at the eastern gates and on Har HaBayis. Everywhere else the shofar sounds alone.',
        'שתי חצוצרות עומדות מצדי השופר. במשנה (ראש השנה ג, ג) מתואר שופר יעל פשוט שציפוי הזהב שלו שלא במקום הפה, ואילו הרמב״ם (הלכות שופר א, א–ב) ורבי יהודה פוסקים בקרן איל כפופה — ניתן להחלפה בלוח השיטות. השופר מאריך והחצוצרות מקצרות, שמצוות היום בשופר. לא היו נוהגים כן אלא בשערי מזרח ובהר הבית בלבד; בכל מקום אחר תוקעים בשופר לבדו.',
      ],
      sources: [
        src('mRoshHashanah', '3:3–4', 'ג, ג–ד', 'The straight horn and the two trumpets. Rabbi Yehudah says that rams’ horns are used. The rings of light stand for the sound: gold for the shofar, silver for the trumpets.', 'השופר הפשוט ושתי החצוצרות. לדעת רבי יהודה תוקעים בשל זכרים. טבעות האור מסמנות את הקול: זהב לשופר וכסף לחצוצרות.'),
        src('bRoshHashanah', '27a', 'כז ע״א', 'The gold lies away from the lips. Trumpets and shofar together are only “before the King, Hashem”.', 'הציפוי שלא במקום הנחת הפה. חצוצרות ושופר יחד רק ״לפני המלך ה׳״.'),
        src('tehillim', '98:6', 'צח, ו', '“With trumpets and the voice of the shofar.”', '״בחצצרות וקול שופר הריעו לפני המלך ה׳״.'),
        src('shofar', '1:1–2', 'א, א–ב', 'The Rambam rules that the shofar is the bent horn of a ram. In the Mikdash two trumpets sound with it.', 'להלכה פסק הרמב״ם: קרן הכבשים הכפוף. במקדש תוקעים עמו בשתי חצוצרות.'),
      ],
      eras: { ...tents(() => ({ badge: ['Shown for teaching', 'לשם לימוד'] })) },
    },
    {
      id: 'rh_musaf_offerings', durationSec: 16, lighting: 'midday', audioCue: 'levite_song',
      props: ['rh_musaf'],
      look: atLoaves, fixed: true, shot: [[-1.2, 4.2, 12.8], [-0.2, 1.4, -2.8], 48],
      shots: { tent: [[-0.8, 4.2, 12.8], [-2.8, 1.4, -2.8], 48] },
      title: ['The Musaf of the day', 'מוסף היום'],
      subtitle: ['“Sing joyfully to G-d, our strength”', '״הרנינו לאלוקים עוזנו״'],
      badge: ['Musaf', 'מוסף'],
      narration: [
        'The Musaf of the day is one bull, one ram and seven lambs, and a goat as a sin offering. The Musaf of Rosh Chodesh is brought too, because the day is both. Over the Musaf the Levi’im sing: “Sing joyfully to G-d, our strength.” With the afternoon Tamid they sing: “The voice of Hashem makes the wilderness tremble.”',
        'מוסף היום הוא פר אחד, איל אחד ושבעה כבשים, ושעיר אחד לחטאת. מקריבים גם את מוסף ראש החודש, שהרי היום הוא גם ראש חודש. על המוסף אומרים הלויים: ״הרנינו לאלוקים עוזנו״. על תמיד של בין הערביים הם אומרים: ״קול ה׳ יחיל מדבר״.',
      ],
      sources: [
        src('bamidbar', '29:1–6', 'כט, א–ו', 'The offerings of the day, besides those of the new month. The animals of the day are shown here.', 'קרבנות היום, ״מלבד עלת החדש״. כאן מוצגים קרבנות היום.'),
        src('bRoshHashanah', '30b', 'ל ע״ב', 'The songs of Rosh Hashanah.', 'שירי הלויים בראש השנה.'),
        src('temidin', '6:9', 'ו, ט', 'The same songs as law.', 'סדר השירים להלכה.'),
        src('tehillim', '81:2', 'פא, ב', '“Sing joyfully to G-d, our strength.”', '״הרנינו לאלוקים עוזנו״.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          narration: [
            `The Musaf of the day is one bull, one ram and seven lambs, and a goat as a sin offering. The Musaf of Rosh Chodesh is brought too, because the day is both. Over the Musaf in the Temple the Levi’im sang a psalm of Asaf: “Sing joyfully to G-d, our strength.” What they sang ${here} is not told.`,
            `מוסף היום הוא פר אחד, איל אחד ושבעה כבשים, ושעיר אחד לחטאת. מקריבים גם את מוסף ראש החודש, שהרי היום הוא גם ראש חודש. במקדש אמרו הלויים על המוסף מזמור לאסף: ״הרנינו לאלוקים עוזנו״. מה אמרו ${hereHe} לא נתפרש.`,
          ],
        })),
      },
    },
    {
      id: 'rh_malchuyos', durationSec: 18, lighting: 'midday', audioCue: 'shofar',
      props: ['rh_blowers', 'rh_people'],
      look: atGateSteps, fixed: true, shot: [[80, 0.2, 17], [8, 8.6, 6], 50],
      shots: { tent: [[33, 6.6, 8.4], [2, 3.2, -1.2], 50], bayis_rishon: [[38.4, 7.6, 12], [-6, 8.6, 1.6], 54], bayis_shlishi: [[79, 3.4, -17], [8, 13, 1.6], 52] },
      title: ['The people stand and listen', 'העם עומד ושומע'],
      subtitle: ['Malchuyos, Zichronos and Shofaros', 'מלכיות, זכרונות ושופרות'],
      badge: ['“Three of three, three times”', '״שלוש של שלוש שלוש״'],
      narration: [
        '“Say before Me on Rosh Hashanah Malchuyos, Zichronos and Shofaros: Malchuyos, so that you make Me King over you; Zichronos, so that your remembrance rises before Me for good. And with what? With the shofar.” The people stand in awe and listen to the blasts: tekiah, teruah and tekiah, three times.',
        '״אמרו לפני בראש השנה מלכיות, זכרונות ושופרות: מלכיות, כדי שתמליכוני עליכם; זכרונות, כדי שיעלה זכרוניכם לפני לטובה. ובמה? בשופר״. העם עומד באימה ושומע את התקיעות: תקיעה, תרועה ותקיעה, שלוש פעמים.',
      ],
      sources: [
        src('bRoshHashanah', '16a', 'טז ע״א', 'Malchuyos, Zichronos and Shofaros, with the shofar.', 'מלכיות, זכרונות ושופרות, ״ובמה? בשופר״.'),
        src('mRoshHashanah', '4:5–6', 'ד, ה–ו', 'The order of the blessings and their verses.', 'סדר הברכות והפסוקים.'),
        src('mRoshHashanah', '4:9', 'ד, ט', 'The order of the blasts. Where the people stood is a choice of the model.', 'סדר התקיעות. מקום עמידת העם הוא בחירת המודל.'),
      ],
      eras: {
        ...tents(() => ({ more: [src('bamidbar', '29:1', 'כט, א', '“It shall be a day of teruah for you.”', '״יום תרועה יהיה לכם״.')] })),
        bayis_sheni_ezra: {
          narration: [
            'On the first day of the seventh month all the people gathered before the Water Gate, and Ezra read the Torah to them until midday. The people wept, and they were told: “This day is holy to our Lord. Do not be sad, for the joy of Hashem is your strength.” Here the people are shown as they listen to the shofar, at the eastern gate.',
            'ביום אחד לחודש השביעי נאספו כל העם לפני שער המים, ועזרא קרא להם בתורה עד מחצית היום. העם בכו, ונאמר להם: ״כי קדוש היום לאדנ־ינו, ואל תעצבו, כי חדות ה׳ היא מעזכם״. כאן מוצג העם כשהוא שומע את קול השופר, בשער המזרחי.',
          ],
          more: [src('nechemyah', '8:9–10', 'ח, ט–י', '“The joy of Hashem is your strength.”', '״כי חדות ה׳ היא מעזכם״.')],
        },
      },
    },
  ],
}

// ---------------------------------------------------------------------------
// Chanukas HaBayis: how each House was dedicated
// ---------------------------------------------------------------------------

const atDedication = (site: FestivalSite): Vec3 => site.dedication
const atDoorway = (site: FestivalSite): Vec3 => site.doorway
const atFreedom = (site: FestivalSite): Vec3 => site.freedom

const fiveThings = src('bYoma', '21b', 'כא ע״ב', 'Five things set the first House apart from the second. “They were there, but they did not help.”',
  'חמישה דברים שבין מקדש ראשון למקדש שני. ״מהווה הוה, סיועי לא מסייעא״.')
const herodsBuilding = src('bBavaBasra', '4a', 'ד ע״א', 'The stones of the building looked like the waves of the sea.', 'אבני הבניין נראו ״כי אידוותא דימא״, כגלי הים.')
const dayOfTheKing = src('josephus', '15.11.6', 'ט״ו, י״א, ו׳', 'The joy of the people, and three hundred oxen that the king offered.', 'שמחת העם ושלוש מאות השוורים שהקריב המלך.')

const CHANUKAS_HABAYIS: EventDraft = {
  id: 'chanukas_habayis',
  title: ['Chanukas HaBayis · The Dedication of the Sanctuary', 'חנוכת הבית · ימי המילואים'],
  subtitle: ['How each House was dedicated', 'כיצד נחנך כל בית'],
  badge: ['The days of the dedication', 'ימי החנוכה'],
  overview: [
    'Moshe set up the Mishkan, and the princes brought wagons and gifts. Shlomo brought up the Aron, and a cloud filled the House. Those who returned from Bavel dedicated the second House with joy. Yechezkel tells of seven days for the altar of the future. Choose an era to see its own story.',
    'משה הקים את המשכן, והנשיאים הביאו עגלות ומתנות. שלמה העלה את הארון, והענן מילא את הבית. שבי הגולה חנכו את הבית השני בשמחה. יחזקאל מספר על שבעת ימי החנוכה של המזבח לעתיד. בכל תקופה מוצג הסיפור שלה.',
  ],
  notes: {
    mishkan: note('recorded', [
      'The Mishkan was set up on the first of Nissan in the second year. The Torah tells of the cloud, of the fire on the eighth day, and of the gifts that the princes brought for twelve days.',
      'המשכן הוקם באחד בניסן בשנה השנית. התורה מספרת על הענן, על האש שיצאה ביום השמיני, ועל קרבנות הנשיאים בשנים עשר ימים.',
    ],
    src('shmos', '40:17', 'מ, יז', 'The Mishkan is set up on the first of the first month.', '״באחד לחדש הוקם המשכן״.'),
    src('bamidbar', '7:84–88', 'ז, פד–פח', 'The dedication of the altar.', '״זאת חנכת המזבח״.')),
    givon: givonStudy,
    shiloh: note('recorded', [
      'The Tanach tells in one verse that all Israel gathered at Shiloh and set up Ohel Moed there. It does not tell how they celebrated. What you see here is shown for teaching.',
      'בפסוק אחד מסופר שנקהלו כל ישראל בשילה והשכינו שם את אוהל מועד. כיצד חגגו לא סופר. המוצג כאן הוא לשם לימוד.',
    ],
    src('yehoshua', '18:1', 'יח, א', 'All Israel gathers at Shiloh.', '״ויקהלו כל עדת בני ישראל שלה״.')),
    bayis_rishon: note('recorded', [
      'Melachim and Divrei HaYamim tell of the day at length: the Aron, the cloud, the prayer of Shlomo, the fire from heaven, and fourteen days of feast in the month of Tishrei.',
      'בספר מלכים ובדברי הימים מסופר על היום באריכות: הארון, הענן, תפילת שלמה, האש מן השמים, וארבעה עשר ימי שמחה בחודש תשרי.',
    ],
    src('melachim1', '8', 'ח', 'The dedication of the House of Shlomo.', 'חנוכת הבית שבנה שלמה.'),
    src('divrei2', '5–7', 'ה–ז', 'The same days, with the song of the Levi’im and the fire from heaven.', 'אותם הימים, עם שירת הלויים והאש מן השמים.')),
    bayis_sheni_ezra: note('recorded', [
      'The House was built in the days of Zerubavel and of Yeshua the Kohen Gadol, and finished in the sixth year of King Daryavesh. No book tells of a cloud or of new fire from heaven on that day, and none is shown.',
      'הבית נבנה בימי זרובבל וישוע הכהן הגדול, ונשלם בשנת שש למלכות דריוש. לא סופר על ענן או על אש חדשה מן השמים ביום ההוא, ולכן אינם מוצגים.',
    ],
    src('ezra', '6:15–17', 'ו, טו–יז', 'The House is finished and dedicated.', 'השלמת הבית וחנוכתו.')),
    bayis_sheni: note('recorded', [
      'Josephus tells of the feast for the rebuilt House. He is not one of the Sages, but he lived while this House stood. No source read for this model tells of a cloud or of new fire from heaven on that day, and none is shown.',
      'יוסף בן מתתיהו מספר על החג שעשו לבית המחודש. הוא אינו מחכמי התלמוד, אבל הוא חי בזמן הבית. במקורות שנקראו לצורך המודל לא סופר על ענן או על אש חדשה מן השמים ביום ההוא, ולכן אינם מוצגים.',
    ], dayOfTheKing),
    bayis_shlishi: note('awaited', [
      'Yechezkel saw in a vision how the glory of Hashem comes into the future House. He was told how its altar will be dedicated for seven days.',
      'יחזקאל ראה במראה כיצד כבוד ה׳ בא אל הבית העתיד. לו נאמר כיצד יחנכו את מזבחו שבעת ימים.',
    ],
    src('yechezkel', '43:1–27', 'מג, א–כז', 'The glory comes to the House, and the altar is dedicated.', 'הכבוד בא אל הבית, וחנוכת המזבח.')),
  },
  stages: [
    {
      id: 'chanukah_bayis_procession', durationSec: 18, lighting: 'tamid_morning', audioCue: 'crowd',
      props: ['dedication_procession'],
      look: atDedication, fixed: true, shot: [[13.5, 5, 13], [-1.4, 2.2, -1], 46],
      shots: {
        mishkan: [[44, 12, 25], [4, 1, -2], 42], shiloh: [[-2, 4.6, 15], [0, 2.2, -1], 46],
        bayis_sheni_ezra: [[12, 5.2, 15], [-2.4, 2, -1], 48], bayis_sheni: [[14, 6, 16], [-3, 2.2, -1.6], 48], bayis_shlishi: [[-5.2, 3.9, 11], [0.6, 1.8, -1], 46],
      },
      title: ['The Aron is brought to its place', 'הארון עולה אל מקומו'],
      subtitle: ['“And the Kohanim carried the Aron”', '״וישאו הכהנים את הארון״'],
      badge: ['The month of Eisanim', 'ירח האיתנים'],
      narration: [
        'Shlomo gathers the elders of Israel to bring up the Aron from the City of David. The Kohanim carry it, and with it come Ohel Moed and all the holy vessels. The king and the whole congregation go before the Aron and offer sheep and cattle that cannot be counted. The Kohanim bring the Aron into the Kodesh HaKodashim, under the wings of the Cheruvim.',
        'שלמה מקהיל את זקני ישראל להעלות את ארון ברית ה׳ מעיר דוד. הכהנים נושאים את הארון, ועמו מעלים את אוהל מועד ואת כל כלי הקודש. המלך וכל עדת ישראל הולכים לפני הארון ומזבחים צאן ובקר ״אשר לא יספרו ולא ימנו מרב״. הכהנים מביאים את הארון אל קודש הקודשים, ״אל תחת כנפי הכרובים״.',
      ],
      sources: [
        src('melachim1', '8:1–6', 'ח, א–ו', 'The Aron comes from the City of David to its place.', 'הארון עולה מעיר דוד אל מקומו.'),
        src('bamidbar', '4:5–6', 'ד, ה–ו', 'On a journey a cloth of pure blue covers the Aron. It is shown like this here.', 'במסע מכוסה הארון ״בגד כליל תכלת״. כך הוא מוצג כאן.'),
      ],
      eras: {
        givon: {
          title: ['Shlomo at the great Bamah', 'שלמה בבמה הגדולה'],
          subtitle: ['The service at Givon', 'העבודה בגבעון'],
          badge: ['For study', 'ללימוד'],
          narration: ['Shlomo and the assembly come to Givon. Moshe’s Tent stands here. David brought the Aron to a separate tent in Jerusalem.', 'שלמה והקהל באים לגבעון. אוהל משה עומד כאן. דוד העלה את הארון לאוהל אחר בירושלים.'],
          sources: [src('divrei2', '1:3–4', 'א, ג–ד', 'Shlomo at the great Bamah', 'שלמה בבמה הגדולה')],
          props: ['dedication_procession'],
        },
        mishkan: {
          title: ['Six covered wagons', 'שש עגלות צב'],
          subtitle: ['“A wagon for two princes, and an ox for each”', '״עגלה על שני הנשאים ושור לאחד״'],
          badge: ['When the Mishkan was set up', 'ביום הקמת המשכן'],
          narration: [
            'Moshe has set up the Mishkan. The princes of Israel bring six covered wagons and twelve oxen before it. Moshe gives two wagons to the sons of Gershon and four to the sons of Merari, for the curtains, the boards and the sockets. The sons of Kehas receive none, because they carry the holy vessels on the shoulder.',
            'משה כילה להקים את המשכן. נשיאי ישראל מביאים לפניו שש עגלות צב ושנים עשר בקר. משה נותן שתי עגלות לבני גרשון וארבע לבני מררי, ליריעות, לקרשים ולאדנים. לבני קהת אינו נותן, ״כי עבדת הקדש עלהם, בכתף ישאו״.',
          ],
          sources: [src('bamidbar', '7:1–9', 'ז, א–ט', 'The wagons of the princes and the work of the Levi’im. The form of the wagons is a choice of the model.', 'עגלות הנשיאים ועבודת הלויים. צורת העגלות היא בחירת המודל.')],
        },
        shiloh: {
          title: ['Ohel Moed comes to Shiloh', 'אוהל מועד בא אל שילה'],
          subtitle: ['“And they set up Ohel Moed there”', '״וישכינו שם את אהל מועד״'],
          badge: ['In the days of Yehoshua', 'בימי יהושע'],
          narration: [
            'The whole congregation of Israel gathers at Shiloh and sets up Ohel Moed there, and the land lies conquered before them. How the Aron came to its place is not told. It is shown as the Torah commands for every journey: under a cloth of pure blue, on its poles, on the shoulders of the sons of Kehas.',
            'כל עדת בני ישראל נקהלת בשילה ומשכינה שם את אוהל מועד, ״והארץ נכבשה לפניהם״. כיצד בא הארון אל מקומו לא סופר. הוא מוצג כאן כמו שציוותה התורה בכל מסע: תחת ״בגד כליל תכלת״, בבדיו, על כתפי בני קהת.',
          ],
          sources: [
            src('yehoshua', '18:1', 'יח, א', 'Ohel Moed is set up at Shiloh.', '״וישכינו שם את אהל מועד״.'),
            src('bamidbar', '4:5–6, 15', 'ד, ה–ו, טו', 'The blue cloth, the poles, and the sons of Kehas who carry.', 'בגד התכלת, הבדים ובני קהת הנושאים.'),
            src('bamidbar', '7:9', 'ז, ט', '“They carry on the shoulder.”', '״בכתף ישאו״.'),
          ],
        },
        bayis_sheni_ezra: {
          title: ['The returned exiles dedicate the House', 'בני הגולה חונכים את הבית'],
          subtitle: ['A hundred bulls, two hundred rams, four hundred lambs', 'מאה פרים, מאתיים אילים, ארבע מאות כבשים'],
          badge: ['The month of Adar', 'חודש אדר'],
          narration: [
            'The House was finished on the third of Adar, in the sixth year of King Daryavesh. The children of Israel, the Kohanim, the Levi’im and all who had returned from exile dedicate it with joy. They bring bulls, rams and lambs, and twelve goats for the twelve tribes. The vessels that King Koresh gave back had come up with them from Bavel.',
            'הבית נשלם בשלושה באדר, בשנת שש למלכות דריוש. בני ישראל, הכהנים, הלויים ושאר בני הגולה חונכים אותו בשמחה. הם מקריבים פרים, אילים וכבשים, ושנים עשר צפירי עיזים כמניין שבטי ישראל. כלי בית ה׳ שהוציא כורש עלו עמהם מבבל.',
          ],
          sources: [
            src('ezra', '6:15–17', 'ו, טו–יז', 'The dedication of the second House.', 'חנוכת הבית השני.'),
            src('ezra', '1:7–11', 'א, ז–יא', 'The vessels of gold and silver come back from Bavel.', 'כלי הזהב והכסף שבים מבבל.'),
          ],
        },
        bayis_sheni: {
          title: ['Oxen for the rebuilt House', 'שוורים לחנוכת הבית המחודש'],
          subtitle: ['Each one brings what he can', 'כל אחד מביא כפי יכולתו'],
          badge: ['Told by Josephus', 'מדברי יוסף בן מתתיהו'],
          narration: [
            'Josephus tells that when the rebuilt Sanctuary was finished, all the people were full of joy and gave thanks to G-d. The king offered three hundred oxen, and all the others offered what they could. He writes that the number of the offerings cannot be told.',
            'יוסף בן מתתיהו מספר שכאשר נשלם ההיכל המחודש שמח כל העם והודה לאלוקים. המלך הקריב שלוש מאות שוורים, וכל השאר הקריבו כפי יכולתם. הוא כותב שאי אפשר למסור את מספר הקרבנות.',
          ],
          sources: [dayOfTheKing],
        },
        bayis_shlishi: {
          title: ['The first days of the altar', 'ראשית חנוכת המזבח'],
          subtitle: ['“Seven days they shall atone for the altar”', '״שבעת ימים יכפרו את המזבח״'],
          badge: ['Seven days', 'שבעת ימים'],
          narration: [
            'Yechezkel is told the laws of the altar for the day on which it is made. First the Kohanim of the line of Tzadok receive a young bull as a sin offering, and its blood is put on the four horns of the altar. On the second day they bring a goat, and after it a bull and a ram. So they do for seven days.',
            'ליחזקאל נאמרים חוקות המזבח ״ביום העשותו״. תחילה נותנים לכהנים מזרע צדוק פר בן בקר לחטאת, ומדמו נותנים על ארבע קרנות המזבח. ביום השני מקריבים שעיר עיזים, ואחריו פר ואיל. כך עושים שבעת ימים.',
          ],
          sources: [src('yechezkel', '43:18–26', 'מג, יח–כו', 'The seven days of the altar.', 'שבעת ימי חנוכת המזבח.')],
        },
      },
    },
    {
      id: 'chanukah_bayis_cloud', durationSec: 20, lighting: 'tamid_morning', audioCue: 'instruments',
      props: ['dedication_cloud', 'dedication_singers'],
      look: atDoorway, fixed: true, shot: [[92, -6, -34], [8, -4.5, 0], 40],
      shots: {
        tent: [[36, 0.8, 17], [-4, 2.6, -1.5], 46], bayis_rishon: [[89, -6, -36], [26, -8, 2], 50], bayis_shlishi: [[98, -5, -38], [16, 0, 0], 44],
        // In the House of Herod the eye is north of the chamber of Pinchas, and it looks up to the clouds of rain.
        bayis_sheni_ezra: [[92, -4, -39], [87, -11, -15], 52], bayis_sheni: [[82, -5, -44], [34, 21, 14], 62],
      },
      title: ['The cloud fills the House', 'הענן ממלא את הבית'],
      subtitle: ['“The Kohanim could not stand to serve”', '״ולא יכלו הכהנים לעמד לשרת״'],
      badge: ['The glory of Hashem', 'כבוד ה׳'],
      narration: [
        'When the Kohanim came out of the Kodesh, the cloud filled the House of Hashem. The Kohanim could not stand to serve because of the cloud, for the glory of Hashem filled the House. The Levi’im stood east of the altar in fine linen, with cymbals, harps and lyres. With them stood a hundred and twenty Kohanim who blew trumpets.',
        '״ויהי בצאת הכהנים מן הקדש, והענן מלא את בית ה׳״. הכהנים לא יכלו לעמוד ולשרת מפני הענן, כי מלא כבוד ה׳ את הבית. הלויים המשוררים עמדו במזרח המזבח, לבושים בוץ, במצלתיים, בנבלים ובכינורות. עמהם עמדו מאה ועשרים כהנים מחצצרים בחצוצרות.',
      ],
      sources: [
        src('melachim1', '8:10–11', 'ח, י–יא', 'The cloud fills the House. Its form and light are a choice of the model.', 'הענן מלא את הבית. צורתו ואורו הם בחירת המודל.'),
        src('divrei2', '5:11–14', 'ה, יא–יד', 'The Levi’im and the hundred and twenty Kohanim.', 'הלויים ומאה ועשרים הכהנים.'),
      ],
      eras: {
        givon: {
          title: ['The singers at Givon', 'המשוררים בגבעון'],
          subtitle: ['The service at Givon', 'העבודה בגבעון'],
          badge: ['For study', 'ללימוד'],
          narration: ['Heiman and Yedusun lead the song. The Kohanim sound silver trumpets.', 'הימן וידותון מנצחים על השירה. הכהנים תוקעים בחצוצרות כסף.'],
          sources: [src('divrei1', '16:39–42', 'טז, לט–מב', 'The singers at Givon', 'המשוררים בגבעון')],
          props: ['dedication_singers'],
        },
        mishkan: {
          title: ['The cloud covers Ohel Moed', 'הענן מכסה את אוהל מועד'],
          subtitle: ['“And the glory of Hashem filled the Mishkan”', '״וכבוד ה׳ מלא את המשכן״'],
          badge: ['1 Nissan', 'א׳ בניסן'],
          narration: [
            'Moshe finished the work, and the cloud covered Ohel Moed. The glory of Hashem filled the Mishkan. Moshe could not come into Ohel Moed, because the cloud rested on it. From then on, when the cloud rose from the Mishkan, the children of Israel set out on their journey. When it did not rise, they stayed.',
            'משה כילה את המלאכה, ״ויכס הענן את אהל מועד, וכבוד ה׳ מלא את המשכן״. משה לא יכול היה לבוא אל אוהל מועד, כי שכן עליו הענן. מאז, כשנעלה הענן מעל המשכן נסעו בני ישראל למסעיהם, וכשלא נעלה – לא נסעו.',
          ],
          sources: [src('shmos', '40:33–37', 'מ, לג–לז', 'The cloud on the Mishkan. Its form and light are a choice of the model.', 'הענן על המשכן. צורתו ואורו הם בחירת המודל.')],
          props: ['dedication_cloud'],
        },
        shiloh: {
          title: ['The House at Shiloh', 'המשכן בשילה'],
          subtitle: ['“Hashem appeared again at Shiloh”', '״ויסף ה׳ להראה בשלה״'],
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            'No verse tells of a cloud on the day on which Ohel Moed was set up at Shiloh. The cloud of the Mishkan is shown here for teaching. Of later days it is written: “Hashem appeared again at Shiloh, for Hashem revealed Himself to Shmuel at Shiloh by the word of Hashem.”',
            'אין פסוק המספר על ענן ביום שבו הושכן אוהל מועד בשילה. ענן המשכן מוצג כאן לשם לימוד. על הימים שאחר כך נאמר: ״ויסף ה׳ להראה בשלה, כי נגלה ה׳ אל שמואל בשלו בדבר ה׳״.',
          ],
          sources: [
            src('shmuel1', '3:21', 'ג, כא', 'Hashem reveals Himself at Shiloh.', 'ה׳ נגלה אל שמואל בשילה.'),
            src('shmos', '40:34–35', 'מ, לד–לה', 'The cloud of the Mishkan.', 'הענן שעל המשכן.'),
          ],
          props: ['dedication_cloud'],
        },
        bayis_sheni_ezra: {
          title: ['Weeping and joy', 'בכי ושמחה'],
          subtitle: ['“The sound was heard far away”', '״והקול נשמע עד למרחוק״'],
          badge: ['When the House was founded', 'בהיווסד הבית'],
          narration: [
            'When the House was founded, the Kohanim stood with trumpets and the Levi’im, the sons of Asaf, with cymbals. Old men who had seen the first House wept aloud, and many others shouted with joy. No one could tell the sound of joy from the sound of weeping. Chaggai told them: “Greater will be the glory of this latter House than of the first.”',
            'כשייסדו את ההיכל עמדו הכהנים בחצוצרות והלויים בני אסף במצלתיים. הזקנים שראו את הבית הראשון בכו בקול גדול, ורבים הריעו בשמחה. לא היו העם מכירים קול תרועת השמחה לקול הבכי. חגי ניבא להם: ״גדול יהיה כבוד הבית הזה האחרון מן הראשון״.',
          ],
          sources: [
            src('ezra', '3:10–13', 'ג, י–יג', 'The House is founded. The model shows the finished House behind the people.', 'ייסוד ההיכל. במודל נראה הבית הבנוי מאחורי העם.'),
            src('chaggai', '2:7–9', 'ב, ז–ט', '“I will fill this House with glory.”', '״ומלאתי את הבית הזה כבוד״.'),
            src('bBavaBasra', '3a–b', 'ג ע״א–ע״ב', 'Greater in its building, or in its years.', 'גדול בבניין, או בשנים.'),
          ],
          props: ['dedication_singers'],
        },
        bayis_sheni: {
          title: ['Rain that fell only by night', 'גשמים שירדו בלילה'],
          subtitle: ['“They knew that the work of Heaven was in their hands”', '״וידעו שמלאכת שמים בידיהם״'],
          badge: ['The days of the building', 'ימי הבניין'],
          narration: [
            'The Gemara tells of other clouds over this House. While the people were at work on the building, rain fell by night. “In the morning the wind blew, the clouds were scattered, the sun shone, and the people went out to their work.” So they knew that the work of Heaven was in their hands.',
            'הגמרא מספרת על עננים אחרים שהיו מעל הבית הזה. כשהיו עוסקים בבניין בית המקדש היו יורדים גשמים בלילה. ״למחר נשבה הרוח ונתפזרו העבים וזרחה החמה, ויצאו העם למלאכתן, וידעו שמלאכת שמים בידיהם״.',
          ],
          sources: [
            src('bTaanis', '23a', 'כג ע״א', 'The rain in the days of the building. The song of the Levi’im is a choice of the model.', 'הגשמים בימי הבניין. שירת הלויים כאן היא בחירת המודל.'),
            herodsBuilding,
          ],
        },
        bayis_shlishi: {
          title: ['The glory comes from the east', 'הכבוד בא מדרך הקדים'],
          subtitle: ['“And the earth shone from His glory”', '״והארץ האירה מכבדו״'],
          badge: ['The vision of Yechezkel', 'מראה יחזקאל'],
          narration: [
            'Yechezkel is brought to the gate that looks to the east. “The glory of the G-d of Israel came from the way of the east. His voice was like the sound of many waters, and the earth shone from His glory.” The glory comes to the House through that gate. A wind lifts Yechezkel into the inner court, and the glory of Hashem fills the House.',
            'יחזקאל מובא אל השער הפונה קדימה. ״והנה כבוד אלוקי ישראל בא מדרך הקדים, וקולו כקול מים רבים, והארץ האירה מכבדו״. הכבוד בא אל הבית דרך השער ההוא. רוח נושאת את יחזקאל אל החצר הפנימית, ״והנה מלא כבוד ה׳ הבית״.',
          ],
          sources: [
            src('yechezkel', '43:1–5', 'מג, א–ה', 'The glory comes into the House. No picture can show it, and the cloud is only a sign.', 'הכבוד בא אל הבית. אין ציור שיכול להראותו, והענן הוא סימן בלבד.'),
            src('melachim1', '8:10–11', 'ח, י–יא', 'The cloud in the first House.', 'הענן בבית הראשון.'),
          ],
        },
      },
    },
    {
      id: 'chanukah_bayis_fire', durationSec: 18, lighting: 'tamid_afternoon', audioCue: 'pyre',
      props: ['dedication_fire', 'dedication_people'],
      look: atAltar, fixed: true, shot: [[46, 12, -36], [0, 13, 0], 50],
      // Each eye is inside the court, where it sees the people who bow and the top of the altar.
      shots: {
        tent: [[17.6, 5.6, 11.5], [-9, 3.4, -1.6], 52], bayis_rishon: [[34, 10, -38], [-3, 11.5, -4], 56], bayis_shlishi: [[38, 14, -42], [-3, 11.5, -4], 54],
        bayis_sheni_ezra: [[35, 13, -62], [7, 4, -12], 52], bayis_sheni: [[32, 9.96, -50], [7, 4, -12], 52],
      },
      title: ['Fire comes down from heaven', 'האש יורדת מן השמים'],
      subtitle: ['“For He is good, for His kindness is forever”', '״כי טוב, כי לעולם חסדו״'],
      badge: ['On the altar', 'על המזבח'],
      narration: [
        'When Shlomo finished his prayer, fire came down from heaven and consumed the burnt offering and the other offerings, and the glory of Hashem filled the House. All Israel saw the fire come down. They bowed with their faces to the ground on the pavement and gave thanks to Hashem: “For He is good, for His kindness is forever.”',
        '״וככלות שלמה להתפלל, והאש ירדה מהשמים ותאכל העלה והזבחים, וכבוד ה׳ מלא את הבית״. כל בני ישראל ראו ברדת האש. הם כרעו אפיים ארצה על הרצפה, השתחוו והודו לה׳, ״כי טוב, כי לעולם חסדו״.',
      ],
      sources: [src('divrei2', '7:1–3', 'ז, א–ג', 'The fire comes down, and all Israel bows.', 'האש יורדת, וכל ישראל משתחווים.')],
      eras: {
        givon: {
          title: ['Betzalel’s altar', 'מזבח בצלאל'],
          subtitle: ['The service at Givon', 'העבודה בגבעון'],
          badge: ['For study', 'ללימוד'],
          narration: ['Shlomo offers a thousand Olos on Betzalel’s bronze altar.', 'שלמה מעלה אלף עולות על מזבח הנחושת של בצלאל.'],
          sources: [src('divrei2', '1:5–6', 'א, ה–ו', 'Betzalel’s altar', 'מזבח בצלאל')],
          props: ['dedication_fire'],
        },
        mishkan: {
          title: ['Fire comes out from before Hashem', 'אש יוצאת מלפני ה׳'],
          subtitle: ['“All the people saw, and sang out, and fell on their faces”', '״וירא כל העם וירנו ויפלו על פניהם״'],
          badge: ['The eighth day', 'היום השמיני'],
          narration: [
            'On the eighth day Aharon offered for the first time. He raised his hands to the people and blessed them. Moshe and Aharon went into Ohel Moed, came out and blessed the people, and the glory of Hashem appeared to them all. “Fire came out from before Hashem and consumed on the altar the burnt offering and the fats.”',
            'ביום השמיני הקריב אהרן בפעם הראשונה, נשא את ידיו אל העם ובירך אותם. משה ואהרן באו אל אוהל מועד, יצאו ובירכו את העם, וכבוד ה׳ נראה אל כל העם. ״ותצא אש מלפני ה׳, ותאכל על המזבח את העלה ואת החלבים״.',
          ],
          sources: [src('vayikra', '9:22–24', 'ט, כב–כד', 'The fire of the eighth day.', 'האש של היום השמיני.')],
        },
        shiloh: {
          title: ['The fire of the days of Moshe', 'האש מימי משה'],
          subtitle: ['It had not left the altar', 'לא נסתלקה מעל המזבח'],
          badge: ['On the altar of copper', 'על מזבח הנחושת'],
          narration: [
            'No verse tells of new fire from heaven at Shiloh. The Gemara says: “The fire that came down from heaven in the days of Moshe did not leave the copper altar until the days of Shlomo.” Another opinion there is that the altar of Shiloh was of stone. The model shows the altar of copper with its fire, and the people bow.',
            'אין פסוק המספר על אש חדשה מן השמים בשילה. בגמרא אמרו: ״אש שירדה מן השמים בימי משה לא נסתלקה מעל מזבח הנחושת אלא בימי שלמה״. לדעה אחרת שם היה מזבח שילה של אבנים. במודל מוצג מזבח הנחושת ואשו עליו, והעם משתחווה.',
          ],
          sources: [src('bZevachim', '61b', 'סא ע״ב', 'The fire of Moshe’s days, and the altar of Shiloh.', 'האש מימי משה, ומזבח שילה.')],
        },
        bayis_sheni_ezra: {
          title: ['The altar on its base', 'המזבח על מכונתו'],
          subtitle: ['“They set the altar on its base”', '״ויכינו המזבח על מכונתיו״'],
          badge: ['On the altar', 'על המזבח'],
          narration: [
            'Those who returned had set the altar on its base and brought burnt offerings on it, morning and evening, before the House was founded. The Gemara counts the fire among five things that set the first House apart from the second. It concludes that the fire was there, but it did not help. The Kohanim feed the altar with wood.',
            'שבי הגולה הכינו את המזבח על מכונתו והעלו עליו עולות לבוקר ולערב, עוד לפני שיוסד ההיכל. בגמרא נמנתה האש בחמישה דברים שהיו בין מקדש ראשון למקדש שני, והמסקנה: האש הייתה, אבל לא סייעה. הכהנים נותנים עצים על המזבח.',
          ],
          sources: [src('ezra', '3:2–6', 'ג, ב–ו', 'The altar is built before the House.', 'המזבח נבנה לפני ההיכל.'), fiveThings],
        },
        bayis_sheni: {
          title: ['The fire of the second House', 'האש בבית השני'],
          subtitle: ['“I saw it”', '״אני ראיתיה״'],
          badge: ['On the altar', 'על המזבח'],
          narration: [
            'In the first House the fire on the wood lay like a lion. Rabbi Chanina, the deputy of the Kohanim, said of the second House: “I saw it, and it lay like a dog.” The Gemara concludes that the fire from heaven was there too, but it did not help. The Kohanim bring fire and wood of their own, as the Torah commands.',
            'בבית הראשון הייתה האש ״רבוצה כארי״ על המערכה. על הבית השני אמר רבי חנינא סגן הכהנים: ״אני ראיתיה, ורבוצה ככלב״. מסקנת הגמרא: גם בבית השני הייתה האש מן השמים, אבל לא סייעה. הכהנים מביאים אש ועצים משלהם, כמצוות התורה.',
          ],
          sources: [fiveThings, src('vayikra', '6:5', 'ו, ה', '“The Kohen shall burn wood on it every morning.”', '״ובער עליה הכהן עצים בבקר בבקר״.')],
        },
        bayis_shlishi: {
          title: ['A wall of fire around', 'חומת אש סביב'],
          subtitle: ['“And for glory I will be within her”', '״ולכבוד אהיה בתוכה״'],
          badge: ['The promise', 'ההבטחה'],
          narration: [
            'Hashem says of Yerushalayim: “I will be for her a wall of fire around, and for glory I will be within her.” The Gemara learns from this verse: “I lit a fire in Tzion, and I will build it with fire.” Here fire comes down from heaven on the altar, as on the day of Shlomo. That is a choice of the model.',
            'ה׳ אומר על ירושלים: ״ואני אהיה לה חומת אש סביב, ולכבוד אהיה בתוכה״. בגמרא דרשו מן הפסוק: ״אני הציתי אש בציון... ואני עתיד לבנותה באש״. כאן האש יורדת מן השמים על המזבח, כביום שחנך שלמה את הבית. זו בחירת המודל.',
          ],
          sources: [
            src('zecharyah', '2:9', 'ב, ט', 'A wall of fire around Yerushalayim.', 'חומת אש סביב לירושלים.'),
            src('bBavaKamma', '60b', 'ס ע״ב', '“I will build it with fire.”', '״ואני עתיד לבנותה באש״.'),
            src('divrei2', '7:1–3', 'ז, א–ג', 'The fire on the day of Shlomo.', 'האש ביום חנוכת הבית של שלמה.'),
          ],
        },
      },
    },
    {
      id: 'chanukah_bayis_feast', durationSec: 18, lighting: 'tamid_afternoon', audioCue: 'levite_song',
      props: ['dedication_feast'],
      look: atFreedom, fixed: true, shot: [[21, 6.2, 13], [-4, 3.6, -1], 50],
      shots: { tent: [[12, 4.6, 8], [-3, 2, -1], 50], bayis_shlishi: [[23, 6.2, -12], [-6, 4.4, 0], 50] },
      title: ['Fourteen days of joy', 'ארבעה עשר יום של שמחה'],
      subtitle: ['“Joyful and glad of heart”', '״שמחים וטובי לב״'],
      badge: ['A great assembly', 'קהל גדול'],
      narration: [
        'The king and all Israel dedicate the House of Hashem. Shlomo offers as peace offerings twenty-two thousand cattle and a hundred and twenty thousand sheep. A great assembly from the whole land keeps the feast for seven days and seven more. Then they bless the king and go to their tents, joyful and glad of heart for all the goodness of Hashem.',
        'המלך וכל בני ישראל חונכים את בית ה׳. שלמה זובח שלמים: עשרים ושניים אלף בקר ומאה ועשרים אלף צאן. קהל גדול מכל הארץ עושה את החג ״שבעת ימים ושבעת ימים, ארבעה עשר יום״. אחר כך הם מברכים את המלך והולכים לאוהליהם ״שמחים וטובי לב על כל הטובה אשר עשה ה׳״.',
      ],
      sources: [
        src('melachim1', '8:62–66', 'ח, סב–סו', 'The offerings and the fourteen days.', 'הזבחים וארבעה עשר הימים.'),
        src('divrei2', '7:8–10', 'ז, ח–י', 'The feast before Sukkos and Sukkos itself.', '״כי חנכת המזבח עשו שבעת ימים, והחג שבעת ימים״.'),
      ],
      eras: {
        givon: {
          title: ['A feast in Jerusalem', 'משתה בירושלים'],
          subtitle: ['The service at Givon', 'העבודה בגבעון'],
          badge: ['For study', 'ללימוד'],
          narration: ['Shlomo returns to Jerusalem and holds a feast for his servants there. This study distinguishes the two sites.', 'שלמה חוזר לירושלים ועושה שם משתה לכל עבדיו. כאן לומדים את ההבדל בין שני המקומות.'],
          sources: [src('melachim1', '3:15', 'ג, טו', 'A feast in Jerusalem', 'משתה בירושלים')],
          props: ['dedication_people'],
        },
        mishkan: {
          title: ['The gifts of the twelve princes', 'קרבנות שנים עשר הנשיאים'],
          subtitle: ['“One prince each day”', '״נשיא אחד ליום״'],
          badge: ['Twelve days', 'שנים עשר יום'],
          narration: [
            'For twelve days one prince came each day with his gift for the dedication of the altar. The first was Nachshon ben Aminadav of the tribe of Yehudah. Each one gave a silver dish and a silver basin, both full of fine flour with oil, a golden spoon full of incense, and animals for the altar. Here the gifts of all twelve stand together.',
            'שנים עשר יום בא בכל יום נשיא אחד ובידו קרבנו לחנוכת המזבח. הראשון היה נחשון בן עמינדב למטה יהודה. כל אחד הביא קערת כסף ומזרק כסף, ״שניהם מלאים סלת בלולה בשמן״, כף זהב ״מלאה קטרת״, ובהמות למזבח. כאן מוצגים קרבנות כולם יחד.',
          ],
          sources: [
            src('bamidbar', '7:10–17', 'ז, י–יז', 'The gift of Nachshon on the first day.', 'קרבן נחשון ביום הראשון.'),
            src('bamidbar', '7:84–88', 'ז, פד–פח', 'Twelve dishes, twelve basins and twelve spoons.', 'שתים עשרה קערות, שנים עשר מזרקים ושתים עשרה כפות.'),
          ],
        },
        shiloh: {
          title: ['The congregation at Shiloh', 'עדת ישראל בשילה'],
          subtitle: ['“And the land was conquered before them”', '״והארץ נכבשה לפניהם״'],
          badge: ['Before Ohel Moed', 'לפני אוהל מועד'],
          narration: [
            'The whole congregation stands before Ohel Moed at Shiloh. Here Yehoshua cast lots before Hashem and divided the land among the tribes that had not yet received their share. In later years people came up here from their towns to bow and to offer. How they rejoiced on the first day is not told, and the feast is shown for teaching.',
            'כל העדה עומדת לפני אוהל מועד בשילה. כאן השליך יהושע גורל לפני ה׳ וחילק את הארץ לשבטים שעוד לא קיבלו את נחלתם. בשנים שאחר כך עלו אנשים מעריהם להשתחוות ולזבוח בשילה. כיצד שמחו ביום הראשון לא סופר, והסעודה מוצגת לשם לימוד.',
          ],
          sources: [
            src('yehoshua', '18:8–10', 'יח, ח–י', 'The lots before Hashem at Shiloh.', 'הגורלות לפני ה׳ בשילה.'),
            src('shmuel1', '1:3', 'א, ג', 'They go up from year to year.', 'העלייה ״מימים ימימה״.'),
          ],
        },
        bayis_sheni_ezra: {
          title: ['Seven days with joy', 'שבעת ימים בשמחה'],
          subtitle: ['“For Hashem had made them joyful”', '״כי שמחם ה׳״'],
          badge: ['From Adar to Pesach', 'מאדר ועד הפסח'],
          narration: [
            'They set the Kohanim in their divisions and the Levi’im in theirs for the service of the House. In the next month those who had returned offered the Pesach. They kept the festival of Matzos for seven days with joy, “for Hashem had made them joyful”. All who had parted from the impurity of the nations of the land ate with them.',
            'הם העמידו את הכהנים בפלוגותיהם ואת הלויים במחלקותיהם לעבודת הבית. בחודש הבא עשו בני הגולה את הפסח, וחגגו את חג המצות שבעת ימים בשמחה, ״כי שמחם ה׳״. אכלו עמהם כל הנבדלים מטומאת גויי הארץ.',
          ],
          sources: [src('ezra', '6:16–22', 'ו, טז–כב', 'The dedication, the Pesach and the festival of Matzos.', 'חנוכת הבית, הפסח וחג המצות.')],
        },
        bayis_sheni: {
          title: ['The feast for the rebuilt House', 'החג לבית המחודש'],
          subtitle: ['Like the waves of the sea', 'כגלי הים'],
          badge: ['Told by Josephus', 'מדברי יוסף בן מתתיהו'],
          narration: [
            'Josephus tells that the people kept a feast for the new building, and that it fell on the yearly feast day of the king. The Sages said: “Whoever has not seen the building of Herod has never seen a beautiful building.” It was of white and colored marble. The king wished to cover it with gold, but the Sages told him to leave it, for it looked like the waves of the sea.',
            'יוסף בן מתתיהו מספר שהעם עשה חג לבניין החדש, והוא חל ביום החג של המלך. חכמים אמרו: ״מי שלא ראה בנין הורדוס לא ראה בנין נאה״. הבניין היה של שיש לבן וצבעוני. המלך רצה לצפותו בזהב, אבל חכמים אמרו לו להניחו כך, משום שהוא נראה כגלי הים.',
          ],
          sources: [dayOfTheKing, herodsBuilding],
        },
        bayis_shlishi: {
          title: ['From the eighth day on', 'ביום השמיני והלאה'],
          subtitle: ['“And I will accept you”', '״ורצאתי אתכם״'],
          badge: ['The promise', 'ההבטחה'],
          narration: [
            'When the seven days are complete, “from the eighth day on the Kohanim shall offer on the altar your burnt offerings and your peace offerings, and I will accept you.” The people rejoice before the House that stands finished. Of it Yechezkel is told: “I will set My Sanctuary among them forever.” The feast is shown for teaching.',
            'כשישלמו שבעת הימים, ״והיה ביום השמיני והלאה יעשו הכהנים על המזבח את עולותיכם ואת שלמיכם, ורצאתי אתכם״. העם שמח לפני הבית הבנוי. עליו נאמר ליחזקאל: ״ונתתי את מקדשי בתוכם לעולם״. הסעודה מוצגת לשם לימוד.',
          ],
          sources: [
            src('yechezkel', '43:27', 'מג, כז', 'From the eighth day on.', '״והיה ביום השמיני והלאה״.'),
            src('yechezkel', '37:26–28', 'לז, כו–כח', '“My Sanctuary among them forever.”', '״בהיות מקדשי בתוכם לעולם״.'),
          ],
        },
      },
    },
  ],
}

// ---------------------------------------------------------------------------
// Tu B'Av: the families bring wood for the altar
// ---------------------------------------------------------------------------

const atOx = (site: FestivalSite): Vec3 => site.ox
const atWoodStore = (site: FestivalSite): Vec3 => site.woodStore
const atOilStore = (site: FestivalSite): Vec3 => site.oilStore
const onAltar = ({ altar }: FestivalSite): Vec3 => [altar.center[0], altar.top, altar.center[2]]
/** The Kohanim south of the great fire. The fire lies at another place on the altar of each House. */
const besideFire = (dx: number, dz: number): Shot => [[dx + 12.5, 6.2, dz + 15.5], [dx + 0.2, 2.2, dz + 4.6], 46]

const nineDates = src('mTaanis', '4:5', 'ד, ה', 'The nine dates of the wood offering, and the families that came on 15 Av.', 'תשעה זמני עצי הכהנים והעם, והמשפחות שבאו בחמישה עשר באב.')
const sixJoys = (en: string, he: string): Source => src('bTaanis', '30b–31a', 'ל ע״ב – לא ע״א', en, he)

const TU_BAV: EventDraft = {
  id: 'tu_bav_eitzim',
  title: ['Tu B’Av · Korban Eitzim', 'ט״ו באב · קרבן עצים'],
  subtitle: ['The families bring wood for the altar', 'המשפחות מביאות עצים למזבח'],
  badge: ['15 Av', 'ט״ו באב'],
  overview: [
    'Nine times a year families bring wood for the fire of the altar, and the greatest of these days is 15 Av. The wood is checked for worms in Lishkas HaEitzim and then goes up to the altar. From this day the sun grows weaker, and no more wood is cut for the altar that year.',
    'תשע פעמים בשנה מביאות משפחות עצים לאש המזבח, והגדול בימים האלה הוא חמישה עשר באב. בודקים את העצים מתולעים בלשכת העצים ומעלים אותם למזבח. מן היום הזה ואילך תש כוחה של חמה, ואין כורתים עוד עצים למערכה באותה שנה.',
  ],
  notes: {
    mishkan: note('not_practised', [
      'The families received their days for wood only after the return from Bavel. In the wilderness 15 Av was a day of joy for another reason: the deaths in the desert came to an end. The wood on the altar was commanded here: “The Kohen shall kindle wood on it every morning.”',
      'זמני העצים נקבעו למשפחות רק בימי שבי הגולה. במדבר היה חמישה עשר באב יום שמחה מטעם אחר: בו כלו מתי מדבר. מצוות העצים על המזבח נאמרה כאן: ״ובער עליה הכהן עצים בבקר בבקר״.',
    ],
    sixJoys('The day on which the deaths in the desert came to an end.', 'יום שכלו בו מתי מדבר.'),
    src('vayikra', '6:5', 'ו, ה', 'Wood on the altar every morning.', 'עצים על המזבח בכל בוקר.')),
    givon: givonLater,
    shiloh: note('not_practised', [
      'The families received their days for wood only in the Second Temple. The Sages count two other joys of 15 Av from the time of the Shoftim: the tribe of Binyamin was allowed to marry into the other tribes again, and the young women went out to dance, as they did at Shiloh.',
      'זמני העצים נקבעו למשפחות רק בבית השני. מימי השופטים מנו חכמים שמחה אחרת של חמישה עשר באב: יום שהותר שבט בנימין לבוא בקהל. גם בנות שילה יצאו לחול במחולות.',
    ],
    sixJoys('The day on which Binyamin was allowed to marry into the other tribes.', 'יום שהותר שבט בנימין לבוא בקהל.'),
    src('shoftim', '21:18–23', 'כא, יח–כג', 'The oath about Binyamin, and the dancing at Shiloh.', 'השבועה על בנימין, והמחולות בשילה.')),
    bayis_rishon: note('not_practised', [
      'The families received their days for wood only in the Second Temple. From the time of the First Temple the Sages count another joy of 15 Av: Hoshea ben Elah removed the guards whom Yeravam had set on the roads, so that Israel could go up to Jerusalem again.',
      'זמני העצים נקבעו למשפחות רק בבית השני. מימי הבית הראשון מנו חכמים שמחה אחרת של חמישה עשר באב: בו ביטל הושע בן אלה את השומרים שהושיב ירבעם על הדרכים, כדי שלא יעלו ישראל לרגל.',
    ],
    sixJoys('Hoshea ben Elah removed the guards of Yeravam.', 'יום שביטל הושע בן אלה פרוסדיות שהושיב ירבעם בן נבט.'),
    src('melachim1', '12:28', 'יב, כח', 'Yeravam kept the people from going up to Jerusalem.', 'ירבעם מנע את העם מלעלות לירושלים.')),
    bayis_sheni_ezra: note('recorded', [
      'This is where the custom began. The people cast lots for the wood offering, “to bring it to the House of our G-d at fixed times, year by year”. When those who returned from Bavel found no wood in the chamber, these families gave of their own. The prophets therefore promised them that they would bring wood even when the chamber was full.',
      'כאן התחיל המנהג. העם הפיל גורלות על קרבן העצים ״להביא לבית אלוקינו... לעתים מזמנים שנה בשנה״. כשעלו בני הגולה ולא מצאו עצים בלשכה, עמדו המשפחות האלה והתנדבו משלהן. לכן התנו הנביאים שביניהם שיביאו משלהן גם כשהלשכה מלאה.',
    ],
    src('nechemyah', '10:35', 'י, לה', 'The lots for the wood offering.', 'הגורלות על קרבן העצים.'),
    src('bTaanis', '28a', 'כח ע״א', 'No wood was found in the chamber, and these families gave of their own.', 'לא מצאו עצים בלשכה, ועמדו אלו והתנדבו משלהם.')),
    bayis_sheni: note('recorded', [
      'The Mishnah lists nine dates and the family of each one. On 15 Av came the sons of Zattu of Yehudah, and with them Kohanim, Levi’im, everyone who did not know his tribe, and two more families. Wood for the altar was kept in the north-east chamber of Ezras Nashim.',
      'במשנה נמנו תשעה זמנים והמשפחה של כל אחד מהם. בחמישה עשר באב באו בני זתוא בן יהודה, ועמהם כהנים ולויים וכל מי שטעה בשבטו, ובני גונבי עלי ובני קוצעי קציעות. עצי המערכה היו בלשכה הצפונית מזרחית של עזרת נשים.',
    ], nineDates, src('mMiddos', '2:5', 'ב, ה', 'Lishkas HaEitzim, in the north-east corner.', 'לשכת העצים, בקרן צפונית מזרחית.')),
    bayis_shlishi: note('awaited', [
      'No source read for this model describes the wood offering in the future House. Yeshayahu says that the trees of the Levanon will come to honor the place of the Sanctuary. The scenes follow the Second Temple, and they are shown in the outer court.',
      'לא מצאנו מקור המתאר את קרבן העצים בבית העתיד. ישעיהו מתנבא: ״כבוד הלבנון אליך יבוא... לפאר מקום מקדשי״. המעמדות מוצגים כמעשה הבית השני, בחצר החיצונה.',
    ], src('yeshayahu', '60:13', 'ס, יג', 'The trees of the Levanon come to the Sanctuary.', 'עצי הלבנון באים לפאר את המקדש.')),
  },
  stages: [
    {
      id: 'eitzim_procession', durationSec: 16, lighting: 'tamid_morning', audioCue: 'crowd',
      props: ['wood_procession'],
      look: atOx, fixed: true, shot: [[-11.5, 4.6, 9.2], [4.6, 1.9, -0.8], 47],
      shots: { tent: [[-8.5, 4.5, 8.5], [4.4, 1.8, -0.8], 48], shiloh: [[-8.5, 4.5, 10], [4.4, 1.8, -0.8], 48] },
      title: ['The procession of the wood', 'מביאי העצים'],
      subtitle: ['A day like Yom Tov for the family', 'יום שהוא כיום טוב למשפחה'],
      badge: ['Morning', 'בוקר'],
      narration: [
        'The sons of Zattu come up with wood on their shoulders, and Kohanim, Levi’im and everyone who does not know his tribe come with them. Families went out to the forests to bring this wood. On their day they offer Olos of their own free will. They do not work, fast or give a eulogy, for the day is like Yom Tov to them.',
        'בני זתוא עולים ועצים על כתפיהם, ועמהם כהנים, לויים וכל מי שטעה בשבטו. המשפחות יצאו ליערים להביא את העצים האלה. ביום שלהם הם מקריבים עולות נדבה, ואסורים בהספד, בתענית ובעשיית מלאכה, כי היום הוא להם כמו יום טוב.',
      ],
      sources: [
        nineDates,
        src('keilim', '6:9', 'ו, ט', 'What the wood offering is, and the day that is like Yom Tov. The wagon and the number of people are choices of the model.', 'מהו קרבן העצים, והיום שהוא כיום טוב. העגלה ומספר האנשים הם בחירה של המודל.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          subtitle: ['Shown for teaching', 'מוצג לשם לימוד'],
          narration: [
            `In the Second Temple families came up with wood on their shoulders, and everyone who did not know his tribe came with them. On their day they offered Olos of their own free will, and it was like Yom Tov to them. These days had not been fixed ${here}. The procession is shown for teaching.`,
            `בבית השני עלו משפחות ועצים על כתפיהן, ועמהן כל מי שטעה בשבטו. ביום שלהן הקריבו עולות נדבה, והוא היה להן כמו יום טוב. ${hereHe} עוד לא נקבעו הזמנים האלה, והתהלוכה מוצגת לשם לימוד.`,
          ],
        })),
        bayis_rishon: {
          subtitle: ['Shown for teaching', 'מוצג לשם לימוד'],
          narration: [
            'In the Second Temple families came up with wood on their shoulders, and everyone who did not know his tribe came with them. On their day they offered Olos of their own free will, and it was like Yom Tov to them. These days had not been fixed in the First Temple. The procession is shown for teaching.',
            'בבית השני עלו משפחות ועצים על כתפיהן, ועמהן כל מי שטעה בשבטו. ביום שלהן הקריבו עולות נדבה, והוא היה להן כמו יום טוב. בבית הראשון עוד לא נקבעו הזמנים האלה, והתהלוכה מוצגת לשם לימוד.',
          ],
        },
        bayis_sheni_ezra: {
          narration: [
            '“We cast lots for the wood offering, the Kohanim, the Levi’im and the people.” Families come up with wood on their shoulders. The chamber was empty when the people returned from Bavel, and these families filled it. At the end of his book Nechemyah counts this among his good deeds: “And for the wood offering at fixed times.”',
            '״והגורלות הפלנו על קרבן העצים הכהנים הלוים והעם״. המשפחות עולות ועצים על כתפיהן. כשעלו בני הגולה הייתה הלשכה ריקה, והמשפחות האלה מילאו אותה. בסוף ספרו מונה נחמיה את הדבר בין מעשיו הטובים: ״ולקרבן העצים בעתים מזמנות״.',
          ],
          more: [src('nechemyah', '10:35; 13:31', 'י, לה; יג, לא', 'The lots, and the fixed times.', 'הגורלות והעתים המזומנות.')],
        },
        bayis_shlishi: {
          narration: [
            'In the Second Temple the sons of Zattu came up on this day with wood on their shoulders. Kohanim, Levi’im and everyone who did not know his tribe came with them. They offered Olos of their own free will, and the day was like Yom Tov to them. Here the families walk through the outer court.',
            'בבית השני עלו ביום הזה בני זתוא ועצים על כתפיהם, ועמהם כהנים, לויים וכל מי שטעה בשבטו. הם הקריבו עולות נדבה, והיום היה להם כמו יום טוב. כאן הולכות המשפחות בחצר החיצונה.',
          ],
        },
      },
    },
    {
      id: 'eitzim_lishkah', durationSec: 15, lighting: 'midday', audioCue: 'wind',
      props: ['wood_chamber'],
      look: atWoodStore, fixed: true, shot: [[3.8, 4.1, 7.6], [-0.9, 1.9, -0.6], 46],
      title: ['Checking the wood', 'בדיקת העצים'],
      subtitle: ['A log with a worm is not for the altar', 'כל עץ שנמצא בו תולעת פסול'],
      badge: ['Lishkas HaEitzim', 'לשכת העצים'],
      narration: [
        'Kohanim who cannot serve at the altar because of a blemish work in the north-east chamber of Ezras Nashim and look for worms in the wood. A log in which a worm is found is not fit for the altar. All kinds of wood may be used except olive and vine. Most often they bring young branches of fig, walnut and oil tree.',
        'כהנים בעלי מומין, שאינם עובדים על המזבח, מתליעים בעצים בלשכה הצפונית מזרחית של עזרת נשים. כל עץ שנמצא בו תולעת פסול מעל גבי המזבח. כל העצים כשרים למערכה חוץ משל זית ושל גפן, אבל רגילים במורביות של תאנה, של אגוז ושל עץ שמן.',
      ],
      sources: [
        src('mMiddos', '2:5', 'ב, ה', 'The chamber and the work in it. It was forty amos by forty and had no roof.', 'הלשכה והעבודה שבה. ארבעים אמה על ארבעים אמה, ואינה מקורה.'),
        src('mTamid', '2:3', 'ב, ג', 'Which kinds of wood are used.', 'העצים הכשרים למערכה והעצים שרגילים בהם.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            `In the Second Temple Kohanim who could not serve because of a blemish looked for worms in the wood. A log in which a worm was found was not fit for the altar. No chamber for wood is known ${here}, so the table stands outside the court. The Torah says that the sons of Aharon “shall lay wood in order on the fire”.`,
            `בבית השני התליעו כהנים בעלי מומין בעצים, וכל עץ שנמצא בו תולעת נפסל מעל גבי המזבח. לשכה לעצים ${hereHe} לא נזכרה, ולכן השולחן עומד מחוץ לחצר. בתורה נאמר על בני אהרן: ״וערכו עצים על האש״.`,
          ],
          more: [src('vayikra', '1:7', 'א, ז', 'The sons of Aharon lay the wood in order.', '״וערכו עצים על האש״.')],
        })),
        bayis_rishon: {
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            'In the Second Temple Kohanim who could not serve because of a blemish looked for worms in the wood. A log in which a worm was found was not fit for the altar. Where the wood was kept in the First Temple is not recorded, and the table stands in the outer court.',
            'בבית השני התליעו כהנים בעלי מומין בעצים, וכל עץ שנמצא בו תולעת נפסל מעל גבי המזבח. היכן היו העצים בבית הראשון לא נתפרש, והשולחן עומד בחצר החיצונה.',
          ],
        },
        bayis_shlishi: {
          narration: [
            'In the Second Temple this was done in the north-east chamber of Ezras Nashim. Kohanim who could not serve because of a blemish looked for worms in the wood. A log in which a worm was found was not fit for the altar. Yechezkel does not name such a chamber, and the table stands in the north of the outer court.',
            'בבית השני נעשה הדבר בלשכה הצפונית מזרחית של עזרת נשים. כהנים בעלי מומין התליעו בעצים, וכל עץ שנמצא בו תולעת נפסל מעל גבי המזבח. ביחזקאל לא נזכרה לשכה כזאת, והשולחן עומד בצפון החצר החיצונה.',
          ],
        },
      },
    },
    {
      id: 'eitzim_maarachah', durationSec: 16, lighting: 'tamid_afternoon', audioCue: 'pyre',
      props: ['wood_altar'],
      look: onAltar, fixed: true, shot: besideFire(7, 0),
      shots: {
        tent: [[6.8, 2.6, 7.2], [-0.2, 0.3, 0.6], 46],
        bayis_rishon: besideFire(0, 2.2), bayis_sheni_ezra: besideFire(2, 4.9), bayis_sheni: besideFire(2, 6.6),
      },
      title: ['The wood on the altar', 'העצים על המערכה'],
      subtitle: ['“The day of the breaking of the axe”', '״יום תבר מגל״'],
      badge: ['After noon', 'אחר חצות'],
      narration: [
        'Kohanim carry the new logs up the ramp and lay them in order on the fire of the altar. Between the logs they leave room for small wood, with which they light them. From 15 Av the sun grows weaker and new wood does not dry well. So on this day they stop cutting wood for the altar, and it is called “the day of the breaking of the axe”.',
        'כהנים מעלים את הגזרים החדשים בכבש ועורכים אותם על אש המזבח. בין הגזרים מניחים ריווח, ובו מציתים את האליתא. מחמישה עשר באב ואילך תש כוחה של חמה והעצים אינם מתייבשים היטב. לכן פוסקים ביום הזה מלכרות עצים למערכה, והוא נקרא ״יום תבר מגל״.',
      ],
      sources: [
        src('mTamid', '2:3–4', 'ב, ג–ד', 'The logs, their order on the altar and the room between them.', 'הגזרים, סידור המערכה והריווח שבין הגזרים.'),
        src('bTaanis', '31a', 'לא ע״א', 'Rabbi Eliezer the Great: from 15 Av the strength of the sun fails.', 'רבי אליעזר הגדול אומר: מחמישה עשר באב ואילך תשש כוחה של חמה.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          subtitle: ['“Wood on it every morning”', '״עצים בבקר בבקר״'],
          badge: ['The fire of the altar', 'אש המזבח'],
          narration: [
            `“The fire on the altar shall be kept burning on it; it shall not go out. The Kohen shall kindle wood on it every morning.” This was commanded for the altar of Moshe, which stands ${here}. In the Second Temple the Kohanim stopped cutting wood on 15 Av, because the sun grows weaker and new wood does not dry well.`,
            `״והאש על המזבח תוקד בו לא תכבה ובער עליה הכהן עצים בבקר בבקר״. כך נצטוו על מזבחו של משה, העומד ${hereHe}. בבית השני פסקו בחמישה עשר באב מלכרות עצים למערכה, כי תש כוחה של חמה והעצים אינם מתייבשים היטב.`,
          ],
          more: [src('vayikra', '6:5–6', 'ו, ה–ו', 'The fire that does not go out.', '״אש תמיד תוקד על המזבח לא תכבה״.')],
        })),
      },
    },
  ],
}

// ---------------------------------------------------------------------------
// Chanukah: the altar and the Menorah are restored
// ---------------------------------------------------------------------------

const atOldStones = (site: FestivalSite): Vec3 => site.oldStones
const atMenorah = (site: FestivalSite): Vec3 => site.menorah

const oneCruse = src('bShabbos', '21b', 'כא ע״ב', 'One cruse with the seal of the Kohen Gadol had oil for one day, and it burned for eight.', 'פך אחד של שמן שהיה מונח בחותמו של כהן גדול, ולא היה בו אלא להדליק יום אחד, והדליקו ממנו שמונה ימים.')
const ofSpits = src('bMenachos', '28b', 'כח ע״ב', 'The Menorah of the Chashmonaim: iron spits covered with tin, then silver, then gold.', 'שיפודים של ברזל היו וחיפום בבעץ. העשירו – עשאום של כסף, חזרו והעשירו – עשאום של זהב.')

const CHANUKAH: EventDraft = {
  id: 'chanukah_kislev',
  title: ['Chanukah · The Altar and the Menorah Restored', 'חנוכה · חידוש המזבח והמנורה'],
  subtitle: ['One cruse of oil, eight days of light', 'פך אחד של שמן, שמונה ימים של אור'],
  badge: ['From 25 Kislev', 'מכ״ה בכסלו'],
  overview: [
    'The Greeks had defiled the altar and all the oil in the Heichal. The Chashmonaim put the old stones away and built a new altar. They found one cruse of oil with the seal of the Kohen Gadol. It had oil for one day, and it burned for eight. The next year these days were fixed for Hallel and thanks.',
    'היוונים שיקצו את המזבח וטימאו את כל השמנים שבהיכל. בית חשמונאי גנזו את אבני המזבח ובנו מזבח חדש. הם מצאו פך אחד של שמן בחותמו של כהן גדול. היה בו להדליק יום אחד, והדליקו ממנו שמונה ימים. לשנה אחרת קבעום ימים טובים בהלל והודאה.',
  ],
  notes: {
    mishkan: note('not_practised', [
      'The miracle belongs to the Second Temple. Pesikta Rabbasi adds that the work of the Mishkan was finished on 25 Kislev and waited until Nissan to be set up, so the day was repaid with the dedication of the Chashmonaim. The scenes are shown here for teaching, beside the Menorah of Moshe.',
      'הנס אירע בבית השני. בפסיקתא רבתי נאמר שמלאכת המשכן נגמרה בכ״ה בכסלו, והוא עמד מקופל עד ניסן. הקדוש ברוך הוא שילם ליום הזה בחנוכת בית חשמונאי. המעמדות מוצגים כאן לשם לימוד, לצד מנורתו של משה.',
    ],
    src('pesiktaRabbasi', '6', 'ו', 'The work of the Mishkan was finished on 25 Kislev.', 'בעשרים וחמישה בכסלו נגמרה מלאכת המשכן.'),
    src('rashiBamidbar', '8:2', 'ח, ב', 'Aharon was told: “Yours is greater than theirs, for you light and prepare the lamps.”', '״שלך גדולה משלהם, שאתה מדליק ומטיב את הנרות״.')),
    givon: givonLater,
    shiloh: note('not_practised', [
      'The miracle belongs to the Second Temple. At Shiloh stood the Menorah of Moshe, and of the night in which Hashem called to Shmuel it is written: “The lamp of G-d had not yet gone out.” The scenes are shown here for teaching.',
      'הנס אירע בבית השני. בשילה עמדה מנורתו של משה, ועל הלילה שבו נקרא שמואל נאמר: ״ונר אלוקים טרם יכבה״. המעמדות מוצגים כאן לשם לימוד.',
    ], src('shmuel1', '3:3', 'ג, ג', 'The lamp at Shiloh.', 'הנר בשילה.')),
    bayis_rishon: note('not_practised', [
      'The miracle belongs to the Second Temple. Shlomo made ten lampstands of pure gold, five on the right and five on the left. The scenes are shown here for teaching, beside the Menorah of the First Temple.',
      'הנס אירע בבית השני. שלמה עשה עשר מנורות של זהב סגור, חמש מימין וחמש משמאל. המעמדות מוצגים כאן לשם לימוד, לצד המנורה של הבית הראשון.',
    ], src('melachim1', '7:49', 'ז, מט', 'The ten lampstands of Shlomo.', 'עשר המנורות שעשה שלמה.')),
    bayis_sheni_ezra: note('recorded', [
      'It happened in this House, before Herod rebuilt it. When the Chashmonaim overcame the Greeks, they found one cruse of pure oil. They had no gold for a Menorah, so they made one of iron spits covered with tin. The kingdom of Israel then lasted for more than two hundred years, until the second destruction.',
      'בבית הזה אירע הנס, לפני שהורדוס בנה אותו מחדש. כשגברה מלכות בית חשמונאי על היוונים, מצאו פך אחד של שמן טהור. לא היה להם זהב למנורה, ועשו אותה משיפודים של ברזל מחופים בבעץ. ״וחזרה מלכות לישראל יתר על מאתיים שנה, עד החורבן השני״.',
    ], src('chanukah', '3:1–3', 'ג, א–ג', 'What happened, and why these days were fixed.', 'המעשה וקביעת הימים.'), oneCruse, ofSpits),
    bayis_sheni: note('recorded', [
      'The miracle happened before Herod rebuilt the House. In this era the days had long been fixed, and the Mishnah uses Chanukah as a date for bringing Bikkurim. It also names the chamber of Beis HaMoked in which the old stones lay. By now the Menorah was of gold again.',
      'הנס אירע לפני שהורדוס בנה את הבית מחדש. בתקופה הזאת כבר היו הימים קבועים, ובמשנה נזכרת חנוכה כזמן להבאת ביכורים. עוד נזכרת במשנה הלשכה שבבית המוקד שבה נגנזו האבנים. המנורה כבר הייתה של זהב.',
    ],
    src('mBikkurim', '1:6', 'א, ו', 'Bikkurim from Sukkos until Chanukah.', 'ביכורים מן החג ועד חנוכה.'),
    src('mMiddos', '1:6', 'א, ו', 'The chamber of the old stones.', 'הלשכה שבה נגנזו אבני המזבח.')),
    bayis_shlishi: note('awaited', [
      'The haftarah of Shabbos Chanukah is the vision of Zecharyah: a Menorah all of gold with seven lamps, and the words “Not by might and not by power, but by My spirit.” The scenes tell what happened in the Second Temple. They are shown here for teaching, in the House of the future.',
      'בשבת חנוכה מפטירים בנרות של זכריה: מנורת זהב כולה ושבעה נרותיה עליה, ודבר ה׳: ״לא בחיל ולא בכח כי אם ברוחי״. המעמדות מספרים את שאירע בבית השני, והם מוצגים כאן לשם לימוד, בבית העתיד.',
    ],
    src('zecharyah', '4:2–6', 'ד, ב–ו', 'The Menorah in the vision of Zecharyah.', 'המנורה שראה זכריה.'),
    src('bMegillah', '31a', 'לא ע״א', 'The haftarah of Shabbos Chanukah.', 'הפטרת שבת חנוכה, בנרות של זכריה.')),
  },
  stages: [
    {
      id: 'chanukah_altar_stones', durationSec: 16, lighting: 'tamid_morning', audioCue: 'wind',
      props: ['chanukah_stones'],
      look: atOldStones, fixed: true, shot: [[-13.4, 5, -5.6], [-0.6, 1.9, -2.6], 46],
      shots: { tent: [[-10, 4, -3.6], [0, 1.5, 0.2], 48] },
      title: ['The old stones are put away', 'גניזת אבני המזבח'],
      subtitle: ['A new altar of whole stones', 'מזבח חדש של אבנים שלמות'],
      badge: ['Before the lighting', 'לפני ההדלקה'],
      narration: [
        'The kings of Greece had used the altar for idols. The Chashmonaim did not break its stones, because the Torah asks for whole stones that no iron has touched. They put them away in the north-east chamber of Beis HaMoked. Then they built a new altar of whole stones and covered it with white plaster.',
        'מלכי יוון שיקצו את אבני המזבח לעבודה זרה. בית חשמונאי לא שברו את האבנים, כי התורה אמרה ״אבנים שלמות״ ו״לא תניף עליהם ברזל״. הם גנזו אותן בלשכה הצפונית מזרחית שבבית המוקד, בנו מזבח חדש של אבנים שלמות וסדו אותו בסיד.',
      ],
      sources: [
        src('mMiddos', '1:6', 'א, ו', 'The four chambers of Beis HaMoked. The stones lay in the one on the north-east.', 'ארבע לשכות היו בבית המוקד. בצפונית מזרחית גנזו בני חשמונאי את אבני המזבח.'),
        src('bAvodahZarah', '52b', 'נב ע״ב', 'Why the stones were not broken and used again.', 'מדוע לא שברו את האבנים והשתמשו בהן.'),
        src('devarim', '27:5–6', 'כז, ה–ו', 'Whole stones, and no iron on them.', '״אבנים שלמות תבנה את מזבח ה׳ אלוקיך״.'),
        src('megillasTaanis', '25 Kislev', 'כ״ה בכסלו', 'They built the altar, plastered it and prepared the vessels.', 'בנו את המזבח, סדו אותו בסיד ותיקנו את הכלים.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            `In the Second Temple the Chashmonaim put away the altar stones that the Greeks had used for idols. They did not break them, because the Torah asks for whole stones. Then they built a new altar. The altar ${here} was of wood covered with bronze and filled with earth. The scene is shown for teaching.`,
            `בבית השני גנזו בית חשמונאי את אבני המזבח ששיקצו היוונים. הם לא שברו אותן, כי התורה אמרה ״אבנים שלמות״, ובנו מזבח חדש. המזבח ש${hereHe} היה של עצי שיטים מצופים נחושת, ומילאו אותו אדמה. המעמד מוצג לשם לימוד.`,
          ],
        })),
      },
    },
    {
      id: 'chanukah_cruse_of_oil', durationSec: 15, lighting: 'tamid_afternoon', audioCue: 'wind',
      props: ['chanukah_cruse'],
      look: atMenorah, fixed: true, shot: [[6.1, 3.2, -3.3], [12.2, 1.9, -8.2], 48],
      shots: { tent: [[-2.4, 2.9, -3.7], [3, 1.7, -4], 50] },
      title: ['One cruse of oil', 'פך אחד של שמן'],
      subtitle: ['With the seal of the Kohen Gadol', 'מונח בחותמו של כהן גדול'],
      badge: ['25 Kislev', 'כ״ה בכסלו'],
      narration: [
        'When the Greeks entered the Heichal, they defiled all the oil in it. The Chashmonaim searched and found only one cruse that still had the seal of the Kohen Gadol. It had oil for one day. New pure oil would take eight days, until olives had been crushed and their oil brought out.',
        'כשנכנסו יוונים להיכל טימאו את כל השמנים שבהיכל. בדקו בית חשמונאי ולא מצאו אלא פך אחד של שמן, שהיה מונח בחותמו של כהן גדול. היה בו להדליק יום אחד בלבד, עד שיכתשו זיתים ויוציאו שמן טהור.',
      ],
      sources: [
        oneCruse,
        src('chanukah', '3:2', 'ג, ב', 'They lit from it for eight days, until they had crushed olives and brought out pure oil.', 'והדליקו ממנו נרות המערכה שמונה ימים, עד שכתשו זיתים והוציאו שמן טהור.'),
      ],
      eras: tents(() => ({
        badge: ['Shown for teaching', 'לשם לימוד'],
        more: [src('shmos', '27:20', 'כז, כ', 'Pure oil of crushed olives, commanded for the Mishkan.', '״שמן זית זך כתית למאור״, כפי שנצטוו במשכן.')],
      })),
    },
    {
      id: 'chanukah_menorah_miracle', durationSec: 18, lighting: 'twilight', audioCue: 'night_fire',
      props: ['chanukah_lamps'],
      look: atMenorah, fixed: true, shot: [[7.8, 4.2, -5.8], [-0.8, 2.35, 0.2], 50],
      shots: { tent: [[4.9, 3.1, -3.3], [-0.5, 2, 0.1], 44], bayis_rishon: [[3, 5, -5.6], [0, 3.45, 0], 42] },
      title: ['The Menorah burns for eight days', 'המנורה דולקת שמונה ימים'],
      subtitle: ['Iron spits covered with tin', 'שיפודים של ברזל מחופים בבעץ'],
      badge: ['The eight nights', 'שמונת הלילות'],
      narration: [
        'The golden Menorah was gone. The Chashmonaim were poor, and they made one of iron spits covered with tin. It is plain, because only a Menorah of gold has goblets, knops and flowers. Its seven lamps burned for eight nights on the oil of one day. When they had more, they made it of silver, and later of gold.',
        'מנורת הזהב נלקחה. בית חשמונאי היו עניים, ועשו מנורה משיפודים של ברזל וחיפו אותם בבעץ. היא פשוטה, כי רק מנורה של זהב באה בגביעים, בכפתורים ובפרחים. שבעת נרותיה דלקו שמונה לילות משמן של יום אחד. העשירו – עשאוה של כסף, חזרו והעשירו – עשאוה של זהב.',
      ],
      sources: [
        oneCruse,
        ofSpits,
        src('bRoshHashanah', '24b', 'כד ע״ב', 'The same account of the spits, the silver and the gold.', 'מעשה השיפודים, הכסף והזהב.'),
        src('bMenachos', '28a', 'כח ע״א', 'Goblets, knops and flowers are needed only in a Menorah of gold.', 'באה זהב – באה גביעים, כפתורים ופרחים. אינה באה זהב – אינה באה גביעים, כפתורים ופרחים.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          subtitle: ['Beside the Menorah of Moshe', 'לצד מנורתו של משה'],
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            `The golden Menorah that Moshe made stands ${here}. In the Second Temple the Chashmonaim had no gold, and they made a Menorah of iron spits covered with tin. Its seven lamps burned for eight nights on the oil of one day. Aharon had been told: “Yours is greater than theirs, for you light and prepare the lamps.”`,
            `מנורת הזהב שעשה משה עומדת ${hereHe}. בבית השני לא היה לבית חשמונאי זהב, ועשו מנורה משיפודים של ברזל מחופים בבעץ. שבעת נרותיה דלקו שמונה לילות משמן של יום אחד. לאהרן נאמר: ״שלך גדולה משלהם, שאתה מדליק ומטיב את הנרות״.`,
          ],
          more: [src('rashiBamidbar', '8:2', 'ח, ב', 'The words to Aharon.', 'מה שנאמר לאהרן.')],
        })),
        bayis_rishon: {
          subtitle: ['Beside the Menorah of gold', 'לצד מנורת הזהב'],
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            'Here the Menorah of gold stands among the ten of Shlomo. In the Second Temple the Chashmonaim had no gold, and they made a Menorah of iron spits covered with tin. Its seven lamps burned for eight nights on the oil of one day. When they had more, they made it of silver, and later of gold.',
            'כאן עומדת מנורת הזהב בין עשר המנורות של שלמה. בבית השני לא היה לבית חשמונאי זהב, ועשו מנורה משיפודים של ברזל מחופים בבעץ. שבעת נרותיה דלקו שמונה לילות משמן של יום אחד. העשירו – עשאוה של כסף, חזרו והעשירו – עשאוה של זהב.',
          ],
        },
        bayis_sheni: {
          subtitle: ['The Menorah is of gold again', 'המנורה חזרה להיות של זהב'],
          narration: [
            'The first Menorah of the Chashmonaim was of iron spits covered with tin. Its seven lamps burned for eight nights on the oil of one day. When they had more, they made it of silver, and later of gold. The golden Menorah is the one that stands here, in the House that Herod rebuilt.',
            'המנורה הראשונה של בית חשמונאי הייתה משיפודים של ברזל מחופים בבעץ. שבעת נרותיה דלקו שמונה לילות משמן של יום אחד. העשירו – עשאוה של כסף, חזרו והעשירו – עשאוה של זהב. מנורת הזהב היא שעומדת כאן, בבית שבנה הורדוס מחדש.',
          ],
        },
        bayis_shlishi: {
          narration: [
            'In the Second Temple the golden Menorah was gone. The Chashmonaim made one of iron spits covered with tin, and its seven lamps burned for eight nights on the oil of one day. For this stage that Menorah stands in the place of the golden one. When they had more, they made it of silver, and later of gold.',
            'בבית השני נלקחה מנורת הזהב. בית חשמונאי עשו מנורה משיפודים של ברזל מחופים בבעץ, ושבעת נרותיה דלקו שמונה לילות משמן של יום אחד. לשם המעמד הזה היא עומדת כאן במקום מנורת הזהב. העשירו – עשאוה של כסף, חזרו והעשירו – עשאוה של זהב.',
          ],
        },
      },
    },
    {
      id: 'chanukah_hallel', durationSec: 15, lighting: 'midday', audioCue: 'levite_song',
      props: ['chanukah_hallel'],
      look: atDuchan, fixed: true, shot: [[-13, 4.4, -17], [0.4, 1.7, -6.4], 48],
      shots: { tent: [[-4.6, 3.4, -9.4], [3.2, 1.9, 0.4], 52], bayis_rishon: [[-14, 4.4, -24], [-1.4, 1.7, -12.4], 48], bayis_shlishi: [[-15, 4.2, -21.5], [-1, 1.5, -10.4], 48],
        // The altar of the Second Temple stands close to the platform, so the camera looks along the row.
        bayis_sheni_ezra: [[-6.5, 4.8, -22], [-0.4, 1.7, -9.5], 48], bayis_sheni: [[-6.5, 4.8, -22], [-0.4, 1.7, -9.5], 48] },
      title: ['Hallel and thanks', 'הלל והודאה'],
      subtitle: ['Fixed for all the years to come', 'קביעה לדורות'],
      badge: ['A year later', 'לשנה אחרת'],
      narration: [
        '“The next year they fixed these days as festive days, with Hallel and thanks.” The Levi’im sing on their platform and the people answer them. The whole Hallel is said on each of the eight days. In Al HaNissim we still say of them: “They lit lamps in Your holy courts.”',
        '״לשנה אחרת קבעום ועשאום ימים טובים בהלל והודאה״. הלויים שרים על דוכנם והעם עונה אחריהם. בכל אחד משמונת הימים גומרים את ההלל. ב״על הנסים״ אנו אומרים: ״והדליקו נרות בחצרות קדשך, וקבעו שמונת ימי חנוכה אלו להודות ולהלל לשמך הגדול״.',
      ],
      sources: [
        src('bShabbos', '21b', 'כא ע״ב', 'Days of Hallel and thanks.', 'ימים טובים בהלל והודאה.'),
        src('bArachin', '10a', 'י ע״א', 'The whole Hallel on each of the eight days. No source read says where the Levi’im stood for it, so they are shown on their usual platform.', 'גומרים את ההלל בכל שמונת ימי חנוכה. מקום הלויים בשעת ההלל לא נתפרש, והם מוצגים על דוכנם.'),
        src('siddur', 'Al HaNissim', 'על הנסים', '“They lit lamps in Your holy courts.”', '״והדליקו נרות בחצרות קדשך״.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            `In the Second Temple these days were fixed for Hallel and thanks one year after the miracle. The whole Hallel is said on each of the eight days. The Levi’im and the people are shown ${here} for teaching. In Al HaNissim we say: “They lit lamps in Your holy courts.”`,
            `בבית השני קבעו את הימים האלה להלל ולהודאה, שנה לאחר הנס. בכל אחד משמונת הימים גומרים את ההלל. הלויים והעם מוצגים ${hereHe} לשם לימוד. ב״על הנסים״ אנו אומרים: ״והדליקו נרות בחצרות קדשך״.`,
          ],
        })),
      },
    },
  ],
}

// ---------------------------------------------------------------------------
// Shalosh Regalim: the pilgrims and their offerings
// ---------------------------------------------------------------------------

const atMeeting = (site: FestivalSite): Vec3 => site.meeting
const atBlessing = (site: FestivalSite): Vec3 => site.blessing
/** The end of the row of bowls, east of the altar. */
const atBowls = (site: FestivalSite): Vec3 => site.bowlRow.to
/** South-west of the altar, where the vessels are immersed. */
const atBasket = (site: FestivalSite): Vec3 => site.basket

const threeTimes = src('devarim', '16:16–17', 'טז, טז–יז', 'Three times a year, and not empty-handed. Each man gives as he is able.', '״שלוש פעמים בשנה... ולא יראה את פני ה׳ ריקם. איש כמתנת ידו״.')
const belovedBefore = src('bChagigah', '26b', 'כו ע״ב', 'They lifted the Shulchan, showed the pilgrims Lechem HaPanim and said: “See how beloved you are before the Omnipresent.” The place is not given. The model shows it before the doorway, so that it can be seen.', 'מגביהים אותו ומראים בו לעולי רגלים לחם הפנים, ואומרים להם: ״ראו חיבתכם לפני המקום״. מקום ההגבהה לא נתפרש, ובמודל היא לפני הפתח כדי שתיראה.')

const SHALOSH_REGALIM: EventDraft = {
  id: 'shalosh_regalim',
  title: ['Shalosh Regalim · Aliyah LaRegel', 'שלוש רגלים · עלייה לרגל'],
  subtitle: ['All Israel comes up to be seen before Hashem', 'כל ישראל עולים להיראות לפני ה׳'],
  badge: ['Pesach, Shavuos and Sukkos', 'פסח, שבועות וסוכות'],
  overview: [
    'Three times a year Israel comes up to the place that Hashem chose. The pilgrims bring Olas Re’iyah, Shalmei Chagigah and Shalmei Simchah. The Kohanim lift the golden Shulchan and show them the bread, still warm after a week. After the festival the vessels are immersed.',
    'שלוש פעמים בשנה עולים ישראל אל המקום אשר בחר ה׳. העולים מביאים עולת ראייה, שלמי חגיגה ושלמי שמחה. הכהנים מגביהים את שולחן הזהב ומראים להם את הלחם, החם עדיין אחרי שבוע. לאחר הרגל מטבילים את הכלים.',
  ],
  notes: {
    mishkan: note('commanded', [
      'The mitzvah was given here: “Three times in the year all your males shall appear before the Master, Hashem.” In the wilderness the whole camp lived round the Mishkan, and no book describes a pilgrimage. The details come from the Mishnah, which describes the Second Temple.',
      'המצווה ניתנה כאן: ״שלש פעמים בשנה יראה כל זכורך אל פני האדון ה׳״. במדבר חנה כל המחנה סביב המשכן, ואין בכתובים תיאור של עלייה לרגל. הפרטים לקוחים מן המשנה, המתארת את הבית השני.',
    ], src('shmos', '23:14–17', 'כג, יד–יז', 'The three festivals, and the command to appear before Hashem.', 'שלוש הרגלים, והמצווה להיראות לפני ה׳.')),
    givon: givonStudy,
    shiloh: note('recorded', [
      'Elkanah went up from his city year by year to bow and to bring offerings to Hashem at Shiloh, and he took his whole family with him. How the Shulchan was shown to pilgrims there is not told.',
      'אלקנה עלה מעירו מימים ימימה להשתחוות ולזבוח לה׳ בשילה, וכל ביתו עמו. אם הראו שם את השולחן לעולי הרגלים לא נתפרש.',
    ], src('shmuel1', '1:3, 1:21', 'א, ג; א, כא', 'Elkanah goes up to Shiloh with his family.', 'אלקנה עולה לשילה עם כל ביתו.')),
    bayis_rishon: note('recorded', [
      'Three times a year Shlomo brought offerings on the altar that he had built. The Gemara says that when the pilgrims came up, the curtain was rolled back for them and they were shown the Keruvim.',
      'שלוש פעמים בשנה העלה שלמה עולות ושלמים על המזבח אשר בנה. בגמרא נאמר שכאשר עלו ישראל לרגל, היו מגללים להם את הפרוכת ומראים להם את הכרובים.',
    ],
    src('melachim1', '9:25', 'ט, כה', 'The offerings of Shlomo three times a year.', '״והעלה שלמה שלש פעמים בשנה עלות ושלמים״.'),
    src('bYoma', '54a', 'נד ע״א', 'The curtain is rolled back, and the pilgrims see the Keruvim.', 'מגללים להם את הפרוכת ומראים להם את הכרובים.')),
    bayis_sheni_ezra: note('recorded', [
      'Those who returned from Bavel built the altar before the House. From then on they brought the offerings of all the holy festivals of Hashem, and the freewill offerings of everyone who gave.',
      'שבי הגולה בנו את המזבח עוד לפני הבית. מאז הקריבו את קרבנות ״כל מועדי ה׳ המקדשים״ ואת נדבתו של כל מתנדב.',
    ], src('ezra', '3:4–5', 'ג, ד–ה', 'The offerings of the festivals are brought again.', 'קרבנות המועדים מתחדשים.')),
    bayis_sheni: note('recorded', [
      'Maseches Chagigah describes this era: who must come up, what each person brings, and how the Azarah was made pure again after the crowds had left.',
      'מסכת חגיגה מתארת את התקופה הזאת: מי חייב לעלות, מה מביא כל אחד, וכיצד טיהרו את העזרה אחרי שהלך הקהל.',
    ],
    src('mChagigah', '1:1–2', 'א, א–ב', 'Who must come up, and the least that he may bring.', 'החייבים בראייה, ושיעור הקרבנות.'),
    src('mChagigah', '3:7–8', 'ג, ז–ח', 'The Azarah is made pure after the festival.', 'מעבירים על טהרת העזרה אחרי הרגל.')),
    bayis_shlishi: note('awaited', [
      'Yechezkel describes how the people of the land will come before Hashem on the festivals: whoever enters by the northern gate leaves by the southern gate, and whoever enters by the southern gate leaves by the northern one. The order of the Mishnah is shown here.',
      'יחזקאל מתאר את עם הארץ הבא לפני ה׳ במועדים: הבא דרך שער צפון יוצא דרך שער נגב, והבא דרך שער נגב יוצא דרך שער צפון. כאן מוצג הסדר שבמשנה.',
    ], src('yechezkel', '46:9', 'מו, ט', 'How the people enter and leave on the festivals.', '״ובבוא עם הארץ לפני ה׳ במועדים״.')),
  },
  stages: [
    {
      id: 'regalim_aliya_reiyah', durationSec: 17, lighting: 'tamid_morning', audioCue: 'crowd',
      props: ['regalim_pilgrims', 'regalim_reiyah_offerings'],
      look: atMeeting, fixed: true, shot: [[-15.6, 12, 15.6], [0, 2, 0], 48],
      shots: { tent: [[-26, 9, 15], [-10.6, 1.9, -4.4], 54], bayis_rishon: [[-18.1, 12, 15.6], [-2.5, 2, 0], 48], bayis_sheni: [[-16.2, 12, 3.7], [-3.5, 2, -9], 48] },
      title: ['Coming up to be seen', 'לראות ולהיראות'],
      subtitle: ['Olas Re’iyah, and no one comes empty-handed', 'עולת ראייה, ואין באים ריקם'],
      badge: ['The first day of the festival', 'יום טוב הראשון'],
      narration: [
        'The pilgrims fill the Azarah. Each man brings an Olah, called Olas Re’iyah, and a peace offering, called Chagigah. Beis Hillel say that the Olah is worth at least one silver ma’ah and the Chagigah at least two. There is no upper measure, for the Torah says: “Each man as he is able to give.”',
        'עולי הרגלים ממלאים את העזרה. כל אחד מביא עולה, היא עולת ראייה, ושלמים, הם שלמי חגיגה. בית הלל אומרים: הראייה מעה כסף והחגיגה שתי כסף. למעלה אין להם שיעור, שנאמר: ״איש כמתנת ידו״.',
      ],
      sources: [
        src('shmos', '23:14–17', 'כג, יד–יז', '“They shall not appear before Me empty-handed.”', '״ולא יראו פני ריקם״.'),
        threeTimes,
        src('mChagigah', '1:1–2', 'א, א–ב', 'Who must come up. Beis Shammai say two silver ma’ah for the Olah and one for the Chagigah.', 'החייבים בראייה. בית שמאי אומרים: הראייה שתי כסף והחגיגה מעה כסף.'),
        src('chagigah', '1:1–2', 'א, א–ב', 'Three mitzvos on each festival: to appear, to bring a Chagigah and to rejoice. The number of people is a choice of the model.', 'שלוש מצוות ברגל: הראייה, החגיגה והשמחה. מספר האנשים הוא בחירה של המודל.'),
      ],
      eras: {
        mishkan: {
          narration: [
            '“Three times in the year all your males shall appear before the Master, Hashem.” Whoever comes does not come empty-handed. He brings an Olah and peace offerings, “each man as he is able to give”. The scene shows this mitzvah in the court of the Mishkan, for teaching.',
            '״שלש פעמים בשנה יראה כל זכורך אל פני האדון ה׳״. הבא אינו בא בידיים ריקות, אלא מביא עולה ושלמים, ״איש כמתנת ידו״. המעמד מציג את המצווה הזאת בחצר המשכן, לשם לימוד.',
          ],
        },
        shiloh: {
          narration: [
            'Elkanah goes up from his city to Shiloh year by year, to bow and to bring offerings to Hashem. The Torah commands every pilgrim to bring an Olah and peace offerings, “each man as he is able to give”. Chanah prayed here on such a visit, and Shmuel was born.',
            'אלקנה עולה מעירו לשילה מימים ימימה, להשתחוות ולזבוח לה׳. התורה מצווה על כל עולה רגל להביא עולה ושלמים, ״איש כמתנת ידו״. באחת העליות האלה התפללה כאן חנה, ונולד שמואל.',
          ],
          more: [src('shmuel1', '1:3–20', 'א, ג–כ', 'Elkanah goes up to Shiloh, and Chanah prays.', 'אלקנה עולה לשילה, וחנה מתפללת.')],
        },
      },
    },
    {
      id: 'regalim_chagigah_peace', durationSec: 16, lighting: 'midday', audioCue: 'levite_song',
      props: ['regalim_reiyah_offerings', 'regalim_pilgrims'],
      look: atStaves, fixed: true, shot: [[-7.1, 5.5, -2.1], [0.4, 2, 0.6], 48],
      shots: { tent: [[-7.1, 4, -1.6], [0.5, 1.9, 1.1], 50] },
      title: ['Chagigah and Simchah', 'שלמי חגיגה ושלמי שמחה'],
      subtitle: ['Meat for the family and for all who are with them', 'בשר לכל הבית ולכל הנלווים אליו'],
      badge: ['All the days of the festival', 'כל ימי הרגל'],
      narration: [
        'Most of an Olah goes up in the fire, but the meat of peace offerings is shared by the altar, the Kohanim and the owners. The Shalmei Simchah give the family meat for the joy of the festival. The Torah includes in that joy the Levi, the stranger, the orphan and the widow. Whoever did not bring his Chagigah on the first day may bring it on the other days.',
        'העולה כולה לאישים, אבל השלמים נחלקים בין המזבח, הכהנים והבעלים. שלמי השמחה נותנים לבני הבית בשר לשמחת החג, והתורה כוללת בשמחה הזאת את הלוי, הגר, היתום והאלמנה. מי שלא חגג ביום טוב הראשון, חוגג והולך את כל הרגל.',
      ],
      sources: [
        src('mChagigah', '1:3–4', 'א, ג–ד', 'Which animals may be used, and how the joy of the festival is fulfilled.', 'מאין מביאים את הקרבנות, ובמה יוצאים ידי חובת שמחה.'),
        src('mChagigah', '1:6', 'א, ו', 'The Chagigah may be brought on the rest of the festival.', 'מי שלא חג ביום טוב הראשון, חוגג את כל הרגל.'),
        src('devarim', '16:14', 'טז, יד', 'Everyone who shares the joy.', '״ושמחת בחגך אתה ובנך ובתך... והלוי והגר והיתום והאלמנה״.'),
        src('bPesachim', '109a', 'קט ע״א', 'While the Temple stands, joy is with the meat of offerings.', 'בזמן שבית המקדש קיים, אין שמחה אלא בבשר.'),
      ],
    },
    {
      id: 'regalim_shulchan_lifted', durationSec: 18, lighting: 'midday', audioCue: 'trumpets',
      props: ['regalim_shulchan_display', 'regalim_pilgrims'],
      look: atBlessing, fixed: true, shot: [[6.6, 1.5, 4.6], [0, 3, 0], 48],
      title: ['“See how beloved you are”', '״ראו חיבתכם לפני המקום״'],
      subtitle: ['The Shulchan is lifted before the pilgrims', 'מגביהים את השולחן לעיני העולים'],
      badge: ['During the festival', 'בימי הרגל'],
      narration: [
        'Kohanim lift the golden Shulchan and show the pilgrims Lechem HaPanim. They say: “See how beloved you are before the Omnipresent!” A great miracle was done with this bread: when it was taken away it was as fresh and warm as when it was laid down.',
        'הכהנים מגביהים את שולחן הזהב ומראים לעולי הרגלים את לחם הפנים. הם אומרים להם: ״ראו חיבתכם לפני המקום!״. נס גדול נעשה בלחם הפנים: סילוקו כסידורו, שנאמר ״לשום לחם חם ביום הלקחו״.',
      ],
      sources: [
        belovedBefore,
        src('shmuel1', '21:7', 'כא, ז', '“To put hot bread on the day that it was taken away.”', '״לשום לחם חם ביום הלקחו״.'),
        src('mChagigah', '3:8', 'ג, ח', 'The people were warned not to touch the Shulchan.', '״הזהרו שלא תגעו בשולחן״.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          subtitle: ['Shown for teaching', 'מוצג לשם לימוד'],
          narration: [
            `The Gemara tells that the Kohanim in the Temple lifted the golden Shulchan and showed the pilgrims Lechem HaPanim. They said: “See how beloved you are before the Omnipresent!” The bread was as warm when it was taken away as when it was laid down. No source says that this was done ${here}.`,
            `בגמרא מסופר שהכהנים במקדש הגביהו את שולחן הזהב והראו לעולי הרגלים את לחם הפנים. הם אמרו להם: ״ראו חיבתכם לפני המקום!״. הלחם היה חם בשעת סילוקו כבשעת סידורו. אין מקור שנעשה כך ${hereHe}.`,
          ],
        })),
        bayis_rishon: {
          narration: [
            'Kohanim lift the golden Shulchan, show the pilgrims the warm bread and say: “See how beloved you are before the Omnipresent!” In this House the curtain was rolled back too, and the pilgrims were shown the Keruvim in an embrace. They were told: “See, your love before the Omnipresent is like the love of man and wife.”',
            'הכהנים מגביהים את שולחן הזהב, מראים לעולי הרגלים את הלחם החם ואומרים: ״ראו חיבתכם לפני המקום!״. בבית הזה גם גללו להם את הפרוכת והראו להם את הכרובים שהיו מעורים זה בזה. אמרו להם: ״ראו חיבתכם לפני המקום כחיבת זכר ונקבה״.',
          ],
          more: [src('bYoma', '54a', 'נד ע״א', 'The curtain and the Keruvim, in the First Temple. The scene shows only the Shulchan.', 'הפרוכת והכרובים, בבית הראשון. במעמד מוצג השולחן בלבד.')],
        },
      },
    },
    {
      id: 'regalim_simchas_chag', durationSec: 16, lighting: 'tamid_afternoon', audioCue: 'instruments',
      props: ['regalim_pilgrims', 'regalim_shulchan_display'],
      look: atMeeting, fixed: true, shot: [[1.3, 25, 41.4], [-33.5, 7.2, 0], 54],
      shots: {
        mishkan: [[20, 11, 0], [0, 1.9, 0], 48], shiloh: [[10.3, 16, 24.1], [-24.2, 2.9, 0], 54], bayis_rishon: [[-0.6, 20, 41.4], [-35.3, 2.9, 0], 54],
        bayis_sheni: [[-5.5, 30, 27.8], [-36.4, 7.2, -9], 54], bayis_shlishi: [[26, 15, 0], [-38.9, 5.9, 0], 48],
      },
      title: ['The joy of the festival', 'שמחת החג'],
      subtitle: ['Hallel, the flute and the whole people', 'הלל, חליל וכל העם'],
      badge: ['The afternoon of the festival', 'אחר הצהריים של החג'],
      narration: [
        'Hallel is said on the festival, and the Levi’im play over the offerings of the community. On the first day of Pesach, on Shavuos and on all eight days of Sukkos, the flute plays before the altar. “You shall rejoice before Hashem”: parents, children, servants, Levi’im and strangers stand together in His courts.',
        'בחג קוראים את ההלל, והלויים מנגנים על קרבנות הציבור. ביום טוב הראשון של פסח, בעצרת ובשמונת ימי החג מכה החליל לפני המזבח. ״ושמחת לפני ה׳״: הורים וילדים, עבדים, לויים וגרים עומדים יחד בחצרותיו.',
      ],
      sources: [
        src('mArachin', '2:3', 'ב, ג', 'The twelve days on which the flute plays before the altar.', 'שנים עשר יום בשנה החליל מכה לפני המזבח.'),
        src('bArachin', '10a', 'י ע״א', 'The days on which the whole Hallel is said.', 'הימים שגומרים בהם את ההלל.'),
        src('devarim', '16:11, 16:14–15', 'טז, יא; טז, יד–טו', 'The joy of the festival before Hashem.', 'שמחת הרגל לפני ה׳.'),
      ],
      eras: tents(([here, hereHe]) => ({
        narration: [
          `The Torah commands: “You shall rejoice before Hashem”, parents, children, servants, Levi’im and strangers together. The Mishnah tells that in the Temple the flute played before the altar on the festivals. What was played ${here} is not told.`,
          `התורה מצווה: ״ושמחת לפני ה׳״, הורים וילדים, עבדים, לויים וגרים יחד. במשנה נאמר שבמקדש היכה החליל לפני המזבח ברגלים. מה ניגנו ${hereHe} לא נתפרש.`,
        ],
      })),
    },
    {
      id: 'regalim_tevilas_keilim', durationSec: 16, lighting: 'tamid_afternoon', audioCue: 'water',
      props: ['regalim_keilim_immersion'],
      look: atBasket, fixed: true, shot: [[4.2, 4, 7.8], [-1.4, 2, 2.1], 48],
      shots: { bayis_shlishi: [[2.3, 4, 7.8], [-3.3, 1.9, 2.1], 48] },
      title: ['The vessels are immersed', 'טבילת הכלים'],
      subtitle: ['“They make the Azarah pure”', '״מעבירין על טהרת העזרה״'],
      badge: ['After the festival', 'אחר הרגל'],
      narration: [
        'During the festival all Israel are trusted about purity, like one group of friends. When it has passed, the vessels that the crowds may have touched are immersed. The golden altar and the copper altar do not need it. The people had been warned not to touch the Shulchan, because its bread must stay before Hashem always. A Baraisa adds the Menorah.',
        'ברגל כל ישראל נאמנים על הטהרה, ״כאיש אחד חברים״. עבר הרגל, מטבילים את הכלים שמא נגע בהם הקהל. מזבח הזהב ומזבח הנחושת אינם טעונים טבילה. על השולחן הזהירו את העם מראש שלא יגעו בו, כי נאמר בו ״לחם פנים לפני תמיד״. בברייתא הוסיפו גם את המנורה.',
      ],
      sources: [
        src('mChagigah', '3:7–8', 'ג, ז–ח', 'The Azarah is made pure after the festival, but not on a Friday, for the honor of Shabbos. All the vessels are immersed except the two altars.', 'משעבר הרגל מעבירים על טהרת העזרה, ולא ביום שישי, מפני כבוד השבת. כל הכלים טעונים טבילה חוץ משני המזבחות.'),
        src('bChagigah', '26a–b', 'כו ע״א–ע״ב', 'All Israel are friends on the festival. The warning about the Shulchan, and the Baraisa about the Menorah.', 'ברגל כל ישראל חברים. האזהרה על השולחן, והברייתא על המנורה.'),
        src('shmos', '25:30', 'כה, ל', '“Lechem HaPanim before Me always.” The stone basin and its place are choices of the model.', '״לחם פנים לפני תמיד״. אגן האבן ומקומו הם בחירה של המודל.'),
      ],
      eras: tents(([here, hereHe]) => ({
        subtitle: ['Shown for teaching', 'מוצג לשם לימוד'],
        narration: [
          `In the Second Temple the vessels that the crowds may have touched were immersed after the festival. The two altars did not need it. The people were warned not to touch the Shulchan, and a Baraisa adds the Menorah. No source describes this ${here}.`,
          `בבית השני הטבילו אחרי הרגל את הכלים שמא נגע בהם הקהל. שני המזבחות לא היו טעונים טבילה. על השולחן הזהירו את העם שלא יגעו בו, ובברייתא הוסיפו גם את המנורה. אין מקור המתאר זאת ${hereHe}.`,
        ],
      })),
    },
  ],
}

// ---------------------------------------------------------------------------
// Pesach Sheni
// ---------------------------------------------------------------------------

const whyKeptBack = src('bamidbar', '9:6–11', 'ט, ו–יא', '“Why should we be kept back?” Hashem answers with a second day, 14 Iyar.', '״למה נגרע״. ה׳ משיב להם ביום שני, י״ד באייר.')
/** Mishnah Pesachim 9:3: Hallel is said when each of the two is offered, and only the first has Hallel when it is eaten. */
const firstAndSecond = src('mPesachim', '9:3', 'ט, ג', 'Hallel is said when each of the two is offered. Only the first needs Hallel when it is eaten. With the second, chametz and matzah are both in the house.', 'זה וזה טעון הלל בעשייתן. הראשון טעון הלל באכילתו, והשני אינו טעון הלל באכילתו. בשני מצה וחמץ עמו בבית.')

const PESACH_SHENI: EventDraft = {
  id: 'pesach_sheni',
  title: ['Pesach Sheni', 'פסח שני'],
  subtitle: ['A second day for those who were kept back', 'יום שני למי שנדחה'],
  badge: ['14 Iyar', 'י״ד באייר'],
  overview: [
    'Some people could not bring the Korban Pesach in Nissan because they were tamei or far away. A month later they bring it. It is offered with Hallel, as in Nissan, and eaten that night with matzah and maror. It lasts one night, and chametz may stay in the house.',
    'מי שלא הקריב את הפסח בניסן, מפני שהיה טמא או בדרך רחוקה, מקריב אותו כעבור חודש. הוא קרב בהלל, כפסח ראשון, ונאכל באותו לילה על מצות ומרורים. זהו לילה אחד בלבד, והחמץ מותר בבית.',
  ],
  notes: {
    mishkan: note('recorded', [
      'It began here. In the second year, men who were tamei through a dead person came to Moshe and Aharon and asked: “Why should we be kept back?” Moshe said: “Stand, and I will hear what Hashem commands for you.” The Torah does not describe the day itself.',
      'כאן התחיל הדבר. בשנה השנית באו לפני משה ואהרן אנשים שהיו טמאים לנפש אדם ושאלו: ״למה נגרע?״. אמר להם משה: ״עמדו ואשמעה מה יצוה ה׳ לכם״. היום עצמו לא תואר בתורה.',
    ], whyKeptBack),
    givon: givonStudy,
    shiloh: note('commanded', [
      'The mitzvah is for all generations: “you or your generations”. No book describes Pesach Sheni at Shiloh.',
      'המצווה נוהגת לדורות: ״לכם או לדרתיכם״. אין בכתובים תיאור של פסח שני בשילה.',
    ], src('bamidbar', '9:10–14', 'ט, י–יד', 'The law of Pesach Sheni for all generations.', 'דין פסח שני לדורות.')),
    bayis_rishon: note('commanded', [
      'No book describes a Pesach Sheni of single people in this House. Chizkiyahu held the Pesach of the whole nation in the second month, because not enough Kohanim had made themselves holy in time. That was a special decision, not the usual Pesach Sheni.',
      'אין בכתובים תיאור של פסח שני של יחידים בבית הזה. חזקיהו עשה את הפסח של כל העם בחודש השני, כי הכהנים לא התקדשו למדי. זו הייתה הוראה מיוחדת, ולא פסח שני הרגיל.',
    ],
    src('bamidbar', '9:10–14', 'ט, י–יד', 'The law of Pesach Sheni.', 'דין פסח שני.'),
    src('divrei2', '30:2–3', 'ל, ב–ג', 'The Pesach of Chizkiyahu in the second month.', 'הפסח שעשה חזקיהו בחודש השני.')),
    bayis_sheni_ezra: note('commanded', [
      'The book of Ezra describes the Pesach of Nissan, when the Kohanim and the Levi’im were all pure. It does not speak of Pesach Sheni. The details come from the Mishnah.',
      'בספר עזרא מתואר פסח ניסן, כשהכהנים והלויים כולם טהורים. פסח שני לא נזכר בו. הפרטים לקוחים מן המשנה.',
    ], src('ezra', '6:19–20', 'ו, יט–כ', 'The Pesach of those who returned.', 'הפסח שעשו בני הגולה.'), firstAndSecond),
    bayis_sheni: note('recorded', [
      'The ninth chapter of Pesachim gives the law: who brings the second Pesach, how far is “a distant way”, and how the two days differ.',
      'הפרק התשיעי של מסכת פסחים מפרט את הדין: מי עושה פסח שני, איזו היא ״דרך רחוקה״, ומה בין הראשון לשני.',
    ], src('mPesachim', '9:1–4', 'ט, א–ד', 'The laws of Pesach Sheni.', 'דיני פסח שני.')),
    bayis_shlishi: note('awaited', [
      'Yechezkel speaks of the Pesach of the first month. The law of Pesach Sheni was given for all generations, and the order of the Mishnah is shown here.',
      'יחזקאל מדבר על הפסח שבחודש הראשון. דין פסח שני ניתן לדורות, וכאן מוצג הסדר שבמשנה.',
    ],
    src('yechezkel', '45:21', 'מה, כא', 'The Pesach in the future House.', 'הפסח בבית העתיד.'),
    src('bamidbar', '9:10', 'ט, י', '“You or your generations.”', '״לכם או לדרתיכם״.')),
  },
  stages: [
    {
      id: 'psheni_lamah_nigara', durationSec: 16, lighting: 'tamid_afternoon', audioCue: 'crowd',
      props: ['psheni_pilgrims'],
      look: atLoaves, fixed: true, shot: [[-4, 4, 7.5], [-1.3, 2, 0], 48],
      // The altar of the Second Temple leaves less room here.
      shots: { bayis_sheni_ezra: [[-1.2, 4, 8], [-1.3, 2, 0], 48], bayis_sheni: [[-1.2, 4, 8], [-1.3, 2, 0], 48] },
      title: ['“Why should we be kept back?”', '״למה נגרע?״'],
      subtitle: ['A small group with its lambs', 'קבוצה קטנה ועמה כבשים'],
      badge: ['14 Iyar, afternoon', 'י״ד באייר, אחר הצהריים'],
      narration: [
        'A month has passed since the three great groups of Nissan. Now a small group comes in: some were tamei then, and some were on a distant way. Whoever missed the first Pesach by mistake or could not help it brings the second one too. They take up the words first said in the wilderness: “Why should we be kept back?”',
        'חודש עבר מאז שלוש הכיתות הגדולות של ניסן. עתה נכנסת קבוצה קטנה: מי שהיה אז טמא, ומי שהיה בדרך רחוקה. גם מי ששגג או נאנס ולא עשה את הראשון עושה את השני. בפיהם הדברים שנאמרו לראשונה במדבר: ״למה נגרע לבלתי הקריב את קרבן ה׳ במעדו?״.',
      ],
      sources: [
        whyKeptBack,
        src('mPesachim', '9:1–2', 'ט, א–ב', 'Who brings the second Pesach. Rabbi Akiva says that a distant way is from Modi’im and beyond.', 'מי עושה את השני. רבי עקיבא אומר: דרך רחוקה היא מן המודיעים ולחוץ.'),
        src('korbanPesach', '5:1–2', 'ה, א–ב', 'The same law in the Rambam. The number of people is a choice of the model.', 'הדין להלכה. מספר האנשים הוא בחירה של המודל.'),
      ],
      eras: {
        mishkan: {
          badge: ['The second year', 'בשנה השנית'],
          narration: [
            'Men who were tamei through a dead person could not bring the Pesach on its day. They come to Moshe and Aharon and ask: “Why should we be kept back, so as not to bring the offering of Hashem in its time?” Hashem answers with a new mitzvah: on the fourteenth of the second month, in the afternoon, they shall bring it.',
            'אנשים שהיו טמאים לנפש אדם לא יכלו לעשות את הפסח ביומו. הם קרבים לפני משה ואהרן ושואלים: ״למה נגרע לבלתי הקריב את קרבן ה׳ במעדו בתוך בני ישראל?״. ה׳ משיב במצווה חדשה: ״בחדש השני בארבעה עשר יום בין הערבים יעשו אתו״.',
          ],
        },
      },
    },
    {
      id: 'psheni_quiet_slaughter', durationSec: 16, lighting: 'tamid_afternoon', audioCue: 'flute',
      props: ['psheni_pilgrims', 'psheni_slaughter'],
      look: atBowls, fixed: true, shot: [[6.4, 4, 1.8], [0, 2, -4.6], 48],
      shots: { tent: [[9, 4, -1.8], [0, 1.9, -1.8], 48] },
      title: ['The second Pesach is offered', 'הקרבת הפסח השני'],
      subtitle: ['A short row of bowls, and Hallel as in Nissan', 'שורה קצרה של מזרקים, והלל כבפסח ראשון'],
      badge: ['After the afternoon Tamid', 'אחר תמיד של בין הערביים'],
      narration: [
        'A short row of Kohanim passes the bowls to the altar. The group is small, but the service is that of Nissan: Hallel is said over the second Pesach too when it is offered, and on this day the flute plays before the altar. One thing is missing. No Chagigah comes with the second Pesach.',
        'שורה קצרה של כהנים מעבירה את המזרקים אל המזבח. הקבוצה קטנה, אבל העבודה היא כעבודת ניסן: גם הפסח השני טעון הלל בעשייתו, וביום הזה מכה החליל לפני המזבח. דבר אחד חסר: אין מביאים חגיגה עם הפסח השני.',
      ],
      sources: [
        firstAndSecond,
        src('mArachin', '2:3', 'ב, ג', 'The flute plays at the slaughter of the first Pesach and of the second.', 'החליל מכה בשחיטת פסח ראשון ובשחיטת פסח שני.'),
        src('korbanPesach', '10:15', 'י, טו', 'How the second Pesach differs from the first. No Chagigah is brought with it.', 'מה בין פסח ראשון לפסח שני. אין מביאים עמו חגיגה.'),
      ],
      eras: tents(([here, hereHe]) => ({
        narration: [
          `The lambs are offered in the afternoon, “according to all the statute of the Pesach”. The Mishnah teaches that the second Pesach needs Hallel when it is offered, as the first does, and that no Chagigah comes with it. The row of bowls is known from the Second Temple and is shown ${here} for comparison.`,
          `הכבשים קרבים אחר הצהריים, ״ככל חקת הפסח יעשו אתו״. במשנה שנינו שפסח שני טעון הלל בעשייתו, כפסח ראשון. אין מביאים עמו חגיגה. שורת המזרקים ידועה מן הבית השני, והיא מוצגת ${hereHe} לשם השוואה.`,
        ],
        more: [src('bamidbar', '9:12', 'ט, יב', '“According to all the statute of the Pesach.”', '״ככל חקת הפסח יעשו אתו״.')],
      })),
    },
    {
      id: 'psheni_matzah_maror', durationSec: 16, lighting: 'twilight', audioCue: 'night_fire',
      props: ['psheni_pilgrims', 'psheni_hearth'],
      look: atOx, fixed: true, shot: [[7.3, 4, 3.4], [0, 1.6, 0], 48],
      title: ['One night with matzah and maror', 'לילה אחד על מצות ומרורים'],
      subtitle: ['Chametz may stay in the house', 'מצה וחמץ עמו בבית'],
      badge: ['The night of 15 Iyar', 'ליל ט״ו באייר'],
      narration: [
        'At night they eat the meat roasted on the fire, with matzah and maror, and leave none of it until morning. They do not break a bone. Unlike in Nissan, there is no Hallel with the meal, and no seven days of matzah follow. A person may have chametz in the house.',
        'בלילה אוכלים את הבשר צלי אש על מצות ומרורים, ואין משאירים ממנו עד בוקר ואין שוברים בו עצם. שלא כבניסן, אין אומרים הלל על אכילתו, ואין אחריו שבעה ימים של מצות. מצה וחמץ עמו בבית.',
      ],
      sources: [
        src('bamidbar', '9:11–12', 'ט, יא–יב', 'It is eaten with matzah and maror, and none is left until morning.', '״על מצות ומררים יאכלהו. לא ישאירו ממנו עד בקר״.'),
        firstAndSecond,
        src('korbanPesach', '10:15', 'י, טו', 'The same differences as law. The hearth stands outside the Azarah so that it can be seen. The meal itself was eaten in the city.', 'ההבדלים להלכה. המוקד מוצג מחוץ לעזרה כדי שייראה. האכילה עצמה הייתה בעיר.'),
      ],
      eras: tents(() => ({
        more: [src('bamidbar', '9:14', 'ט, יד', 'One statute for the stranger and for the native.', '״חקה אחת יהיה לכם ולגר ולאזרח הארץ״.')],
      })),
    },
  ],
}

// ---------------------------------------------------------------------------
// Shemini Atzeres
// ---------------------------------------------------------------------------

const eighthDay = src('bamidbar', '29:35–38', 'כט, לה–לח', 'One bull, one ram, seven lambs and a goat. The bull and the ram are shown here.', 'פר אחד, איל אחד, שבעה כבשים ושעיר. כאן מוצגים הפר והאיל.')
const smallMeal = src('bSukkah', '55b', 'נה ע״ב', 'Seventy bulls for the seventy nations, one bull for the one nation, and the parable of the small meal.', 'שבעים פרים כנגד שבעים אומות, פר יחידי כנגד אומה יחידה, והמשל על הסעודה הקטנה.')

const SHEMINI_ATZERES: EventDraft = {
  id: 'shemini_atzeres',
  title: ['Shemini Atzeres', 'שמיני עצרת'],
  subtitle: ['One bull, one nation and the prayer for rain', 'פר אחד, אומה אחת ותפילת הגשם'],
  badge: ['22 Tishrei', 'כ״ב בתשרי'],
  overview: [
    'For seven days of Sukkos seventy bulls were brought for the seventy nations. On the eighth day Israel brings one bull. It is a festival of its own: the watches cast lots again, rain is mentioned in the prayer, and the pilgrims take their leave with a blessing.',
    'בשבעת ימי החג הקריבו שבעים פרים כנגד שבעים האומות. ביום השמיני מקריבים ישראל פר אחד. זהו רגל בפני עצמו: המשמרות חוזרות להפיס, מזכירים גשמים בתפילה, והעולים נפרדים בברכה.',
  ],
  notes: {
    mishkan: note('commanded', [
      'The offering was commanded here: “On the eighth day you shall have an assembly.” No book describes the day in the wilderness. The lots of the twenty-four watches come from the Temple.',
      'הקרבן נצטווה כאן: ״ביום השמיני עצרת תהיה לכם״. אין בכתובים תיאור של היום הזה במדבר. הפיס של עשרים וארבע המשמרות ידוע מן המקדש.',
    ], eighthDay),
    givon: givonStudy,
    shiloh: note('commanded', [
      'No book describes this day at Shiloh. The mitzvah of the eighth day is for all generations.',
      'אין בכתובים תיאור של היום הזה בשילה. מצוות היום השמיני נוהגת לדורות.',
    ], src('vayikra', '23:36, 23:41', 'כג, לו; כג, מא', 'The eighth day, and a statute for all generations.', 'היום השמיני, וחוקת עולם לדורות.'), eighthDay),
    bayis_rishon: note('recorded', [
      'At the dedication of this House the people kept an assembly on the eighth day. They blessed the king and went to their tents “joyful and glad of heart”.',
      'בחנוכת הבית הזה עשו ישראל עצרת ביום השמיני. הם ברכו את המלך והלכו לאהליהם ״שמחים וטובי לב״.',
    ],
    src('melachim1', '8:65–66', 'ח, סה–סו', 'The eighth day, and the blessing.', 'היום השמיני והברכה.'),
    src('divrei2', '7:9–10', 'ז, ט–י', 'The assembly on the eighth day. The people went home on 23 Tishrei.', 'העצרת ביום השמיני. העם הלך לאהליו בכ״ג בתשרי.')),
    bayis_sheni_ezra: note('recorded', [
      'In the days of Ezra and Nechemyah the people kept the festival for seven days, “and on the eighth day an assembly, according to the law”.',
      'בימי עזרא ונחמיה חגגו את החג שבעה ימים, ״וביום השמיני עצרת כמשפט״.',
    ], src('nechemyah', '8:18', 'ח, יח', 'The eighth day in the time of Ezra.', 'היום השמיני בימי עזרא.')),
    bayis_sheni: note('recorded', [
      'The Mishnah describes this era. On the seven days of Sukkos the watches served by a fixed order. On the eighth day they went back to the lot, as on the other festivals.',
      'המשנה מתארת את התקופה הזאת. בשבעת ימי החג עבדו המשמרות לפי סדר קבוע. בשמיני חזרו לפיס כברגלים.',
    ], src('mSukkah', '5:6', 'ה, ו', 'The order of the watches, and the lot on the eighth day.', 'סדר המשמרות, והפיס בשמיני.')),
    bayis_shlishi: note('awaited', [
      'Zecharyah says that the nations will come up for Sukkos, and that a family that does not come will have no rain. The order of the Mishnah is shown here for the eighth day.',
      'זכריה מתנבא שהגויים יעלו לחוג את חג הסוכות, ומי שלא יעלה – ״ולא עליהם יהיה הגשם״. כאן מוצג ליום השמיני הסדר שבמשנה.',
    ], src('zecharyah', '14:16–17', 'יד, טז–יז', 'The nations, Sukkos and the rain.', 'הגויים, חג הסוכות והגשם.')),
  },
  stages: [
    {
      id: 'shatzeres_seventy_to_one', durationSec: 17, lighting: 'tamid_morning', audioCue: 'trumpets',
      props: ['shatzeres_twentyfour_watches', 'shatzeres_single_bull'],
      look: atAltar, fixed: true, shot: [[12.5, 12, -62.7], [10.7, 2, -14.8], 48],
      shots: { tent: [[22.5, 12, -14.4], [1.6, 1.9, -2.5], 48], bayis_rishon: [[12.5, 12, -64.2], [10.6, 2, -15.5], 48], bayis_sheni: [[2.5, 9, -53.7], [0.4, 2, -41.9], 54], bayis_shlishi: [[2.5, 6, -53.7], [0.5, 1.9, -41.9], 54] },
      title: ['From seventy bulls to one', 'משבעים פרים לפר אחד'],
      subtitle: ['“Make Me a small meal”', '״עשו לי סעודה קטנה״'],
      badge: ['Morning', 'שחרית'],
      narration: [
        'Thirteen bulls on the first day of Sukkos, twelve on the second, down to seven on the last: seventy in all, for the seventy nations. Today there is one bull and one ram, for Israel alone. The Gemara compares it to a king who made a great feast, and on the last day said to the one he loves: “Make me a small meal, so that I may enjoy your company.”',
        'שלושה עשר פרים ביום הראשון של החג, שנים עשר בשני, ועד שבעה בשביעי: שבעים בסך הכול, כנגד שבעים אומות. היום פר אחד ואיל אחד, כנגד ישראל לבדם. משל למלך שעשה סעודה גדולה, וליום אחרון אמר לאוהבו: ״עשה לי סעודה קטנה כדי שאהנה ממך״.',
      ],
      sources: [
        eighthDay, smallMeal,
        src('bamidbar', '29:12–34', 'כט, יב–לד', 'The seventy bulls of Sukkos.', 'שבעים הפרים של חג הסוכות.'),
        src('temidin', '10:3–5', 'י, ג–ה', 'The Musaf of Sukkos and of the eighth day.', 'מוספי החג והיום השמיני.'),
      ],
    },
    {
      id: 'shatzeres_payis_watches', durationSec: 16, lighting: 'midday', audioCue: 'crowd',
      props: ['shatzeres_twentyfour_watches'],
      look: atAltar, fixed: true, shot: [[36.1, 19, 0], [20.1, 2, 0], 48],
      shots: { tent: [[19.5, 15, 0], [7.5, 1.9, 0], 48] },
      title: ['The lot of the twenty-four watches', 'הפיס של עשרים וארבע המשמרות'],
      subtitle: ['A festival of its own', 'רגל בפני עצמו'],
      badge: ['All the watches together', 'כל המשמרות יחד'],
      narration: [
        'On Sukkos there were so many offerings that the watches shared them by a fixed order. On the eighth day there is one bull, and all twenty-four watches cast lots for it, as on the other festivals. The Sages gave a sign for six things in which the day stands alone: the lot, the blessing of the season, the name of the festival, the offering, the song and the blessing.',
        'בחג היו הקרבנות מרובים, והמשמרות חלקו בהם לפי סדר קבוע. בשמיני יש פר אחד, וכל עשרים וארבע המשמרות מפיסות עליו, כברגלים. חכמים נתנו סימן לשישה דברים שהיום הזה עומד בהם בפני עצמו, פז״ר קש״ב: פיס, זמן, רגל, קרבן, שירה, ברכה.',
      ],
      sources: [
        src('mSukkah', '5:6–7', 'ה, ו–ז', 'On the eighth day they go back to the lot, as on the festivals. All watches have an equal share in the offerings of the festivals.', 'בשמיני חזרו לפיס כברגלים. בשלושה פרקים בשנה היו כל המשמרות שוות באימורי הרגלים.'),
        src('bSukkah', '48a', 'מח ע״א', 'The sign for the six things.', 'שמיני רגל בפני עצמו לעניין פז״ר קש״ב.'),
        src('bSukkah', '55b', 'נה ע״ב', 'The lot of the eighth day. The half circle and the silver markers are choices of the model.', 'הפיס של היום השמיני. חצי העיגול וסימני הכסף הם בחירה של המודל.'),
      ],
      eras: tents(([here, hereHe]) => ({
        subtitle: ['Shown for teaching', 'מוצג לשם לימוד'],
        narration: [
          `In the Temple all twenty-four watches of Kohanim cast lots for the one bull of the eighth day. The Gemara says that Moshe made eight watches, and that they grew to twenty-four in the days of Shmuel and David. The twenty-four are shown ${here} for teaching.`,
          `במקדש הפיסו כל עשרים וארבע משמרות הכהונה על הפר האחד של היום השמיני. בגמרא נאמר שמשה תיקן שמונה משמרות, ובימי שמואל ודוד נעשו עשרים וארבע. עשרים וארבעתן מוצגות ${hereHe} לשם לימוד.`,
        ],
        more: [twentyFourWatches],
      })),
    },
    {
      id: 'shatzeres_geshem_prayer', durationSec: 17, lighting: 'tamid_afternoon', audioCue: 'wind',
      props: ['shatzeres_geshem_assembly', 'shatzeres_single_bull'],
      look: atMeeting, fixed: true, shot: [[-9.4, 4, 3.4], [0, 2, 0], 48],
      shots: { mishkan: [[14.1, 8, -5.1], [0, 1.9, 0], 50], shiloh: [[9.4, 6, -3.4], [0, 1.9, 0], 48] },
      title: ['The mention of rain', 'הזכרת גשמים'],
      subtitle: ['Gevuros Geshamim', 'גבורות גשמים'],
      badge: ['The prayer of Musaf', 'תפילת המוספים'],
      narration: [
        'On Sukkos the world is judged for water. Yet rain during the seven days is not a good sign, because people still sit in the sukkah. Rabbi Yehoshua therefore says that the might of rain is first mentioned on the last day of the festival. He who leads Musaf begins it. This is praise. The request for rain comes later in the winter.',
        'בחג נידונים על המים. אבל גשם בשבעת הימים אינו סימן ברכה, כי עדיין יושבים בסוכה. לכן אומר רבי יהושע שמזכירים גבורות גשמים מיום טוב האחרון של חג, והמתפלל מוסף הוא המתחיל להזכיר. זהו שבח בלבד, ואת השאלה על הגשמים שואלים מאוחר יותר.',
      ],
      sources: [
        src('mTaanis', '1:1–3', 'א, א–ג', 'When rain is mentioned and when it is asked for. Rabbi Eliezer says that it is mentioned from the first day.', 'מאימתי מזכירים ומאימתי שואלים. רבי אליעזר אומר: מיום טוב הראשון של חג.'),
        src('mRoshHashanah', '1:2', 'א, ב', 'On Sukkos the world is judged for water.', 'ובחג נידונים על המים.'),
        src('tefillah', '2:15', 'ב, טו', 'It is mentioned from Musaf of the last day of the festival. The gathering in the Azarah is a choice of the model.', 'מזכירים מתפילת מוסף של יום טוב האחרון של חג. ההתכנסות בעזרה היא בחירה של המודל.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          badge: ['Shown for teaching', 'לשם לימוד'],
          narration: [
            `The Torah promises: “I will give the rain of your land in its time.” The Sages later fixed the mention of rain in Musaf of the last day of the festival. How the people prayed for rain ${here} is not told.`,
            `התורה מבטיחה: ״ונתתי מטר ארצכם בעתו״. חכמים קבעו לימים את הזכרת הגשמים במוסף של יום טוב האחרון של חג. כיצד התפללו על הגשם ${hereHe} לא נתפרש.`,
          ],
          more: [src('devarim', '11:14', 'יא, יד', 'Rain in its time.', '״ונתתי מטר ארצכם בעתו יורה ומלקוש״.')],
        })),
        bayis_rishon: {
          narration: [
            'When Shlomo dedicated this House he prayed about rain: when the heavens are shut and the people pray toward this place, “hear in heaven, and give rain upon Your land”. The Sages later fixed the mention of rain in Musaf of the last day of the festival.',
            'כשחנך שלמה את הבית הזה התפלל גם על הגשם: בהעצר שמים, והתפללו אל המקום הזה, ״ואתה תשמע השמים... ונתתה מטר על ארצך״. חכמים קבעו לימים את הזכרת הגשמים במוסף של יום טוב האחרון של חג.',
          ],
          more: [src('melachim1', '8:35–36', 'ח, לה–לו', 'The prayer of Shlomo for rain.', 'תפילת שלמה על הגשם.')],
        },
      },
    },
    {
      id: 'shatzeres_farewell_blessing', durationSec: 17, lighting: 'tamid_afternoon', audioCue: 'levite_song',
      props: ['shatzeres_geshem_assembly', 'shatzeres_twentyfour_watches'],
      look: atMeeting, fixed: true, shot: [[0.9, 32, 33.9], [-33, 6.2, 0], 54],
      shots: {
        mishkan: [[16.8, 14, 10.9], [-23.8, 1.9, 0], 48], shiloh: [[16.8, 27, 10.9], [-23.8, 1.9, 0], 54], bayis_rishon: [[0.2, 32, 33.9], [-33.7, 2, 0], 54],
        bayis_sheni: [[-7.7, 28, -51], [-34.3, 6.2, -9], 54], bayis_shlishi: [[24.8, 18, 0], [-5.2, 1.9, 0], 54],
      },
      title: ['The pilgrims take their leave', 'ברכת הפרידה'],
      subtitle: ['“Your parting is hard for Me”', '״קשה עלי פרידתכם״'],
      badge: ['The end of the festival', 'מוצאי החג'],
      narration: [
        'The festival ends with a blessing, as on the eighth day of Shlomo: “They blessed the king and went to their tents joyful and glad of heart.” Rashi brings the words of the Midrash: like a king who asks his children to stay one more day, Hashem says to Israel: “Your parting is hard for Me.” The pilgrims stay in the city that night and go home in the morning.',
        'החג מסתיים בברכה, כביום השמיני של שלמה: ״ויברכו את המלך וילכו לאהליהם שמחים וטובי לב״. רש״י מביא את דברי המדרש: כמלך המבקש מבניו להתעכב עוד יום אחד, אומר הקב״ה לישראל: ״קשה עלי פרידתכם״. העולים לנים בעיר בלילה ההוא ופונים לביתם בבוקר.',
      ],
      sources: [
        src('melachim1', '8:66', 'ח, סו', 'The blessing on the eighth day.', 'הברכה ביום השמיני.'),
        src('rashiVayikra', '23:36', 'כג, לו', 'The king who asks his children to stay one more day.', 'המלך המבקש מבניו להתעכב עמו עוד יום אחד.'),
        smallMeal,
        src('mSukkah', '4:8', 'ד, ח', 'Hallel and joy are for all eight days. The last day has the same honor.', 'ההלל והשמחה שמונה, וחייב אדם בכבוד יום טוב האחרון של חג.'),
        src('devarim', '16:7', 'טז, ז', 'The pilgrim stays the night and leaves in the morning.', '״ופנית בבקר והלכת לאהליך״.'),
      ],
    },
  ],
}

// ---------------------------------------------------------------------------
// Anshei Ma'amad and the public fast
// ---------------------------------------------------------------------------

const standOver = src('mTaanis', '4:2', 'ד, ב', 'How can a person’s offering be brought while he does not stand over it? The early prophets set twenty-four watches, and for each a Ma’amad of Kohanim, Levi’im and Israelites.', 'וכי היאך קרבנו של אדם קרב והוא אינו עומד על גביו? התקינו נביאים הראשונים עשרים וארבע משמרות, ועל כל משמר מעמד של כהנים, של לויים ושל ישראלים.')
/** Mishnah Rosh Hashanah 3:4: on a fast the two trumpets stand in the middle. On Rosh Hashanah they stand at the sides (3:3). */
const fastHorns = src('mRoshHashanah', '3:3–4', 'ג, ג–ד', 'On fasts the horns are bent, of rams, and their mouths are covered with silver. The Mishnah puts the two trumpets in the middle. On Rosh Hashanah they stand at the sides.', 'בתעניות – בשל זכרים כפופים, ופיהם מצופה כסף, ושתי חצוצרות באמצע. בראש השנה החצוצרות מן הצדדים.')
const sixBlessings = src('mTaanis', '2:1–5', 'ב, א–ה', 'The Teivah, the ashes, the words of the elder and the six added blessings.', 'התיבה, האפר, דברי הכיבושים ושש הברכות הנוספות.')

const MAAMAD_TAANIS: EventDraft = {
  id: 'maamad_taanis',
  title: ['Anshei Ma’amad · The Public Fast', 'אנשי מעמד · תענית ציבור'],
  subtitle: ['Israel stands over the offering and calls to Hashem', 'ישראל עומדים על הקרבן וקוראים אל ה׳'],
  badge: ['Each week, and in time of need', 'בכל שבוע, ובעת צרה'],
  overview: [
    'Each week men from all Israel stand over the daily Tamid in the name of the whole people. When rain does not come, the community fasts. Trumpets and shofar sound together, the Teivah is brought out with ashes on it, and six blessings are added to the prayer.',
    'בכל שבוע עומדים אנשים מכל ישראל על קרבן התמיד בשם העם כולו. כשהגשמים נעצרים גוזרים תענית על הציבור. חצוצרות ושופר נשמעים יחד, מוציאים את התיבה ונותנים עליה אפר, ומוסיפים שש ברכות בתפילה.',
  ],
  notes: {
    mishkan: note('not_practised', [
      'The prophets set the Ma’amados later, but the Mishnah learns them from a command given in the wilderness: “My offering, My bread... you shall take care to bring to Me in its time.” The trumpets for a time of trouble were commanded here too.',
      'את המעמדות התקינו הנביאים לימים, אבל המשנה לומדת אותם ממצווה שנאמרה במדבר: ״את קרבני לחמי לאשי... תשמרו להקריב לי במועדו״. גם מצוות החצוצרות בעת צרה נאמרה כאן.',
    ],
    src('bamidbar', '28:2', 'כח, ב', 'The command of the Tamid.', 'מצוות קרבן התמיד.'),
    src('bamidbar', '10:9', 'י, ט', 'The trumpets in a time of trouble.', '״והרעתם בחצצרת ונזכרתם לפני ה׳״.')),
    givon: givonLater,
    shiloh: note('not_practised', [
      'The twenty-four watches date from Shmuel and David, after the days of Shiloh. Shmuel himself gathered Israel to fast at Mitzpah, where they poured out water before Hashem.',
      'עשרים וארבע המשמרות הן מימי שמואל ודוד, אחרי ימי שילה. שמואל עצמו קיבץ את ישראל לצום במצפה, ושם שפכו מים לפני ה׳.',
    ], twentyFourWatches, src('shmuel1', '7:5–6', 'ז, ה–ו', 'The fast at Mitzpah.', 'הצום במצפה.')),
    bayis_rishon: note('recorded', [
      'The early prophets set the Ma’amados. King Yehoshafat proclaimed a fast over all Yehudah, and stood to pray in the House of Hashem, before the new court. The details of the prayer come from the Mishnah.',
      'הנביאים הראשונים התקינו את המעמדות. יהושפט המלך קרא צום על כל יהודה ועמד להתפלל בבית ה׳, לפני החצר החדשה. פרטי התפילה לקוחים מן המשנה.',
    ], twentyFourWatches, src('divrei2', '20:3–13', 'כ, ג–יג', 'The fast of Yehoshafat.', 'הצום שקרא יהושפט.')),
    bayis_sheni_ezra: note('recorded', [
      'Four watches came back from Bavel, and the prophets among them made twenty-four of them again. On 24 Tishrei the people gathered “with fasting and with sackcloth, and earth upon them”.',
      'ארבע משמרות עלו מן הגולה, ועמדו נביאים שביניהם וחילקו אותן לעשרים וארבע. בכ״ד בתשרי נאספו בני ישראל ״בצום ובשקים ואדמה עליהם״.',
    ],
    src('bTaanis', '27a–b', 'כז ע״א–ע״ב', 'The four watches that returned become twenty-four.', 'ארבע המשמרות שעלו נעשו עשרים וארבע.'),
    src('nechemyah', '9:1–3', 'ט, א–ג', 'The fast in the days of Nechemyah.', 'הצום בימי נחמיה.')),
    bayis_sheni: note('recorded', [
      'Maseches Taanis describes both: the Ma’amad of each week, and the order of the fast for rain. It tells how Rabbi Chalafta and Rabbi Chananyah ben Teradyon followed the order of the Temple in their own towns. The Sages said that this was done only at the eastern gate and on Har HaBayis.',
      'במסכת תענית מתוארים שניהם: המעמד של כל שבוע, וסדר התענית על הגשמים. מסופר בה שרבי חלפתא ורבי חנניה בן תרדיון נהגו בעריהם כסדר המקדש, ואמרו חכמים: ״לא היינו נוהגים כן אלא בשער מזרח ובהר הבית״.',
    ], standOver, sixBlessings),
    bayis_shlishi: note('awaited', [
      'Zecharyah says that the fasts will become “joy and gladness and happy festivals”. The Ma’amad over the Tamid is shown as in the Mishnah. The fast is shown for teaching.',
      'זכריה מתנבא שהצומות יהיו ״לששון ולשמחה ולמעדים טובים״. המעמד שעל קרבן התמיד מוצג כסדר המשנה. סדר התענית מוצג לשם לימוד.',
    ], src('zecharyah', '8:19', 'ח, יט', 'The fasts become festivals.', 'הצומות נהפכים למועדים.')),
  },
  stages: [
    {
      id: 'maamad_nikanor_stand', durationSec: 17, lighting: 'tamid_morning', audioCue: 'reading',
      props: ['maamad_delegates'],
      look: atMeeting, fixed: true, shot: [[-7.4, 4, 4], [-0.5, 2, 0], 48],
      title: ['Standing over the Tamid', 'עומדים על קרבן התמיד'],
      subtitle: ['The delegates of all Israel', 'שלוחיהם של כל ישראל'],
      badge: ['The morning Tamid', 'תמיד של שחר'],
      narration: [
        '“How can a person’s offering be brought while he does not stand over it?” The Tamid belongs to all Israel, so men of the Ma’amad stand here for everyone. At the same time the others of their group gather in their towns and read the story of Creation. From Monday to Thursday they fast.',
        '״וכי היאך קרבנו של אדם קרב והוא אינו עומד על גביו?״ קרבן התמיד הוא של כל ישראל, ולכן עומדים כאן אנשי המעמד בשם כולם. באותה שעה מתכנסים חבריהם בעריהם וקוראים במעשה בראשית. מיום שני ועד יום חמישי הם מתענים.',
      ],
      sources: [
        standOver,
        src('mTaanis', '4:3', 'ד, ג', 'The fasts of the week and the portion of each day. The Mishnah speaks of the reading in the towns. The model shows it here too.', 'תעניות השבוע והקריאה של כל יום. המשנה מדברת בקריאה שבערים, ובמודל היא מוצגת גם כאן.'),
        src('bamidbar', '28:2', 'כח, ב', 'The command of the Tamid.', 'מצוות קרבן התמיד.'),
        src('keilim', '6:1–9', 'ו, א–ט', 'The laws of the Ma’amad.', 'הלכות אנשי מעמד.'),
      ],
      eras: tents(([here, hereHe]) => ({
        badge: ['Shown for teaching', 'לשם לימוד'],
        narration: [
          `“How can a person’s offering be brought while he does not stand over it?” In the Temple men of the Ma’amad stood over the Tamid for all Israel, while the others gathered in their towns and read the story of Creation. This had not been set ${here}. It is shown for teaching.`,
          `״וכי היאך קרבנו של אדם קרב והוא אינו עומד על גביו?״ במקדש עמדו אנשי המעמד על קרבן התמיד בשם כל ישראל, וחבריהם התכנסו בעריהם וקראו במעשה בראשית. ${hereHe} עוד לא הותקן הדבר, והוא מוצג לשם לימוד.`,
        ],
      })),
    },
    {
      id: 'maamad_fast_trumpets', durationSec: 17, lighting: 'midday', audioCue: 'fast_trumpets',
      props: ['maamad_delegates', 'maamad_fast_horn'],
      look: atDuchan, fixed: true, shot: [[8.2, 3.4, 3.4], [0.9, 2.6, 0], 48],
      shots: { tent: [[8.7, 3.4, 5.2], [3.4, 2.6, 0], 54], bayis_rishon: [[4.2, 3.4, 17.5], [0.2, 2.6, 10.6], 48], bayis_shlishi: [[7.5, 3.4, 13.1], [0.2, 2.7, 9.7], 48] },
      title: ['The trumpets of the fast', 'חצוצרות התענית'],
      subtitle: ['The trumpets sound long, the shofar short', 'החצוצרות מאריכות והשופר מקצר'],
      badge: ['A fast for rain', 'תענית על הגשמים'],
      narration: [
        'On Rosh Hashanah the shofar sounds long and the trumpets short. On a public fast it is the other way round: the shofar sounds short and the trumpets long, because the mitzvah of the day is the trumpets. The horn is the bent horn of a ram, and its mouth is covered with silver.',
        'בראש השנה השופר מאריך והחצוצרות מקצרות. בתענית ציבור הדבר הפוך: ״שופר מקצר וחצוצרות מאריכות, שמצות היום בחצוצרות״. השופר הוא קרן כפופה של איל, ופיו מצופה כסף.',
      ],
      sources: [
        fastHorns,
        src('mTaanis', '2:5', 'ב, ה', 'The trumpets sound after each blessing, at the eastern gate and on Har HaBayis.', 'תוקעים ומריעים על כל ברכה, בשער המזרח ובהר הבית.'),
        src('bamidbar', '10:9', 'י, ט', 'The trumpets in a time of trouble.', '״והרעתם בחצצרת״.'),
        src('taaniyos', '1:1–4', 'א, א–ד', 'It is a mitzvah to call out and to sound the trumpets in every trouble.', 'מצוות עשה לזעוק ולהריע בחצוצרות על כל צרה שתבוא על הציבור.'),
      ],
      eras: tents(() => ({ badge: ['Shown for teaching', 'לשם לימוד'] })),
    },
    {
      id: 'maamad_six_blessings', durationSec: 18, lighting: 'tamid_afternoon', audioCue: 'reading',
      props: ['maamad_fast_horn', 'maamad_prayer_ark'],
      look: atOx, fixed: true, shot: [[12.7, 4, 9], [2, 1.8, 0], 48],
      title: ['Six blessings before the Teivah', 'שש ברכות לפני התיבה'],
      subtitle: ['“He Who answered Avraham, He will answer you”', '״מי שענה את אברהם הוא יענה אתכם״'],
      badge: ['The last seven fasts', 'שבע תעניות אחרונות'],
      narration: [
        'The Teivah is brought out to the open place, and ashes are put on it and on the heads of the people. The eldest says: “My brothers, of the people of Nineveh it does not say that Hashem saw their sackcloth and their fast, but that He saw their deeds.” Then six blessings are added to the eighteen, and each ends with the words “He Who answered... He will answer you.”',
        'מוציאים את התיבה לרחובה של עיר, ונותנים אפר על גבי התיבה ובראש כל אחד ואחד. הזקן שבהם אומר: ״אחינו, לא נאמר באנשי נינוה וירא את שקם ואת תעניתם, אלא וירא את מעשיהם״. אחר כך מוסיפים שש ברכות על שמונה עשרה, ובכל אחת אומרים: ״מי שענה... הוא יענה אתכם״.',
      ],
      sources: [
        sixBlessings,
        src('taaniyos', '4:1–17', 'ד, א–יז', 'The order of the prayer. In Jerusalem the people gathered on Har HaBayis, before the eastern gate. The model shows the Teivah on the east, outside the Azarah.', 'סדר התפילה. בירושלים היו מתכנסים בהר הבית כנגד שער המזרח. במודל מוצגת התיבה במזרח, מחוץ לעזרה.'),
        src('bTaanis', '16a', 'טז ע״א', 'Why the Teivah is brought out and why ashes are put on it.', 'טעם הוצאת התיבה לרחוב וטעם האפר שעל גביה.'),
      ],
      eras: tents(([here, hereHe]) => ({
        badge: ['Shown for teaching', 'לשם לימוד'],
        narration: [
          `The Mishnah describes the fast in the days of the Temple. The Teivah was brought out, and ashes were put on it and on the heads of the people. Six blessings were added to the prayer, and each ended with “He Who answered... He will answer you.” This order was not yet known ${here}.`,
          `במשנה מתואר סדר התענית בימי המקדש. הוציאו את התיבה ונתנו אפר על גביה ובראש כל אחד ואחד. הוסיפו שש ברכות בתפילה, ובכל אחת אמרו: ״מי שענה... הוא יענה אתכם״. ${hereHe} עוד לא נקבע הסדר הזה.`,
        ],
      })),
    },
    {
      id: 'maamad_neilah_hope', durationSec: 16, lighting: 'twilight', audioCue: 'fast_trumpets',
      props: ['maamad_prayer_ark', 'maamad_delegates'],
      look: atOx, fixed: true, shot: [[-11, 4.5, -7.5], [2, 1.8, 0], 48],
      shots: { mishkan: [[-11, 6, -7.5], [2, 1.8, 0], 48], shiloh: [[-7.6, 4.5, -11.5], [2, 1.8, 0], 48] },
      title: ['Ne’ilah at sunset', 'נעילה עם שקיעת החמה'],
      subtitle: ['The fourth prayer of the day', 'התפילה הרביעית של היום'],
      badge: ['The closing of the gates', 'נעילת שערים'],
      narration: [
        'On fasts, at the Ma’amados and on Yom Kippur the day has four prayers: Shacharis, Musaf, Minchah and Ne’ilah, the closing of the gates. At each of them the Kohanim may lift their hands to bless. The sun goes down, and the people still stand before Hashem in hope.',
        'בשלושה פרקים בשנה כהנים נושאים את כפיהם ארבע פעמים ביום: בתעניות, במעמדות וביום הכיפורים. אלו הן התפילות: שחרית, מוסף, מנחה ונעילת שערים. השמש שוקעת, והעם עדיין עומד לפני ה׳ בתקווה.',
      ],
      sources: [
        src('mTaanis', '4:1', 'ד, א', 'The four prayers and the blessing of the Kohanim.', 'ארבע התפילות ונשיאת הכפיים.'),
        src('bTaanis', '26b', 'כו ע״ב', 'The opinions about the blessing of the Kohanim at Minchah and Ne’ilah of a fast.', 'המחלוקת על נשיאת כפיים במנחה ובנעילה של תענית.'),
        src('keilim', '6:4', 'ו, ד', 'The four prayers of the Ma’amad.', 'ארבע התפילות של אנשי מעמד.'),
      ],
      eras: tents(() => ({ badge: ['Shown for teaching', 'לשם לימוד'] })),
    },
  ],
}

// ---------------------------------------------------------------------------
// Taharas HaMetzora
// ---------------------------------------------------------------------------

const atThreshold = (site: FestivalSite): Vec3 => site.threshold
const atImmersion = (site: FestivalSite): Vec3 => site.immersion
const atCauldron = (site: FestivalSite): Vec3 => site.cauldron
const atHeichalTile = (site: FestivalSite): Vec3 => site.heichalTile
const atSanhedrin = (site: FestivalSite): Vec3 => site.sanhedrin

/** The chambers are known from Middos, for the Second Temple. Where the model has none, the scene stands in the open. */
const noChamber = (name: string, nameHe: string): Readonly<Partial<Record<TempleEraId, SceneChange>>> => {
  const open = (where: string, whereHe: string): SceneChange => ({
    subtitle: [`${name} is not shown here`, `${nameHe} אינה מוצגת כאן`],
    more: [src('mMiddos', '2:5', 'ב, ה', `${name} is known from the plan of the Second Temple. ${where}, the open place is a choice of the model.`, `${nameHe} ידועה מתוכנית הבית השני. ${whereHe} המקום הפתוח הוא בחירה של המודל.`)],
  })
  return {
    mishkan: open('In the Mishkan', 'במשכן'),
    shiloh: open('At Shiloh', 'בשילה'),
    givon: open('At Givon', 'בגבעון'),
    bayis_rishon: open('In the First Temple', 'בבית הראשון'),
    bayis_shlishi: {
      subtitle: ['The four corner courts of Yechezkel', 'ארבע חצרות המקצועות שבנבואת יחזקאל'],
      more: [src('yechezkel', '46:21–24', 'מו, כא–כד', 'A court in each corner of the outer court, where offerings are cooked. The Mishnah in Middos learns from here that the corner chambers will be so in the future too. The open place is a choice of the model.', 'חצר בכל מקצוע של החצר החיצונה, ושם מבשלים את הזבחים. במשנה במידות למדו מכאן שכך עתידות הלשכות להיות. המקום הפתוח הוא בחירה של המודל.')],
    },
  }
}

const wholePurification = src('vayikra', '14:1–32', 'יד, א–לב', 'The order of the purification, and the smaller offering of a person who is poor.', 'סדר טהרת המצורע, וקרבנו של מי שאין ידו משגת.')
const notYetInside = src('mKeilim', '1:8', 'א, ח', 'A person who still lacks atonement may not enter Ezras Yisrael.', '״עזרת ישראל מקודשת ממנה, שאין מחוסר כיפורים נכנס לשם״.')
const gateNotHallowed = src('bPesachim', '85b', 'פה ע״ב', 'Sha’ar Nikanor was left without the holiness of the Azarah, so that metzora’im could stand there and put their hands inside.', 'שער ניקנור לא נתקדש, מפני שהמצורעים עומדים שם ומכניסים את בהונות ידיהם.')
const offeringsReturn = src('rambamMelachim', '11:1', 'יא, א', 'The King Mashiach builds the Mikdash, and all the laws return as they were. The offerings are brought again.', 'המלך המשיח בונה את המקדש, וחוזרים כל המשפטים כשהיו מקודם. ״מקריבין קרבנות״.')

const TAHARAS_HAMETZORA: EventDraft = {
  id: 'taharas_hametzora',
  title: ['Taharas HaMetzora', 'טהרת המצורע'],
  subtitle: ['From outside the camp to the courts of Hashem', 'מחוץ למחנה אל חצרות ה׳'],
  badge: ['Eight days, at any time of the year', 'שמונה ימים, בכל ימות השנה'],
  overview: [
    'A metzora lived alone, outside the camp. When the affliction has healed, a Kohen goes out to meet him. Over eight days he is made pure, step by step: two birds and spring water, two shavings, immersion, and the offerings at the gate of the Azarah. At the end he comes back to his people and to the courts of Hashem.',
    'המצורע ישב בדד, מחוץ למחנה. כשנרפא הנגע, הכהן יוצא לקראתו. במשך שמונה ימים הוא נטהר שלב אחר שלב: שתי ציפורים ומים חיים, שתי תגלחות, טבילה, וקרבנות בשער העזרה. בסוף הוא שב אל עמו ואל חצרות ה׳.',
  ],
  notes: {
    mishkan: note('commanded', [
      'The Torah gave this whole order in the wilderness: the Kohen goes out of the camp, and on the eighth day the person stands at the entrance of Ohel Moed. Miriam was shut out of the camp for seven days, but no book describes the offerings of a metzora here.',
      'כל הסדר הזה נאמר במדבר: הכהן יוצא אל מחוץ למחנה, וביום השמיני עומד המיטהר בפתח אוהל מועד. מרים נסגרה מחוץ למחנה שבעת ימים, אבל אין בכתובים תיאור של קרבנות מצורע במשכן.',
    ], wholePurification, src('bamidbar', '12:10–15', 'יב, י–טו', 'Miriam outside the camp. The people did not travel until she was brought back.', 'מרים מחוץ למחנה. העם לא נסע עד שנאספה.')),
    givon: givonStudy,
    shiloh: note('commanded', [
      'The mitzvah is for all generations, but no book describes a metzora who was purified at Shiloh. The order of the Torah and of the Mishnah is shown here for teaching.',
      'המצווה נוהגת לדורות, אבל אין בכתובים תיאור של מצורע שנטהר בשילה. סדר התורה והמשנה מוצג כאן לשם לימוד.',
    ], wholePurification),
    bayis_rishon: note('commanded', [
      'The books tell of metzora’im in this era. Four of them sat outside the gate of Shomron and brought the city the news that it was saved. How a metzora was purified in this House is not described, so the order of the Mishnah is shown.',
      'בכתובים מסופר על מצורעים בתקופה הזאת. ארבעה מהם ישבו פתח שער שומרון, והם שבישרו לעיר על הצלתה. כיצד נטהר מצורע בבית הזה לא נתפרש, ולכן מוצג הסדר שבמשנה.',
    ], src('melachim2', '7:3–10', 'ז, ג–י', 'The four metzora’im at the gate of Shomron.', 'ארבעת המצורעים בפתח שער שומרון.'), wholePurification),
    bayis_sheni_ezra: note('commanded', [
      'No book describes a metzora who was purified in the days of Ezra. The chambers and the gate are shown by the plan of Maseches Middos, and the rite by Maseches Negaim.',
      'אין בכתובים תיאור של טהרת מצורע בימי עזרא. הלשכות והשער מוצגים לפי מסכת מידות, וסדר הטהרה לפי מסכת נגעים.',
    ], src('mMiddos', '2:5', 'ב, ה', 'The four chambers of Ezras Nashim.', 'ארבע הלשכות של עזרת הנשים.'), wholePurification),
    bayis_sheni: note('recorded', [
      'The Mishnah describes this era: Lishkas HaMetzora’im in the north-western corner of Ezras Nashim, and the place at Sha’ar Nikanor where metzora’im were made pure.',
      'המשנה מתארת את התקופה הזאת: לשכת המצורעים במקצוע הצפוני־מערבי של עזרת הנשים, והמקום בשער ניקנור שבו מטהרים את המצורעים.',
    ],
    src('mNegaim', '14:1–10', 'יד, א–י', 'The order of the purification.', 'סדר טהרת המצורע.'),
    src('mMiddos', '2:5', 'ב, ה', 'Lishkas HaMetzora’im.', '״צפונית מערבית – היא היתה לשכת המצורעים״.'),
    src('mSotah', '1:5', 'א, ה', 'Metzora’im are made pure at Sha’ar Nikanor.', 'בשער ניקנור מטהרים את המצורעים.')),
    bayis_shlishi: note('awaited', [
      'When the Mikdash is rebuilt, all the laws return as they were, and the offerings are brought again. The order of the Mishnah is shown here at the eastern gate of the inner court.',
      'כשייבנה המקדש יחזרו כל המשפטים כשהיו מקודם, ושוב יקריבו קרבנות. הסדר שבמשנה מוצג כאן בשער המזרח של החצר הפנימית.',
    ], offeringsReturn),
  },
  stages: [
    {
      id: 'metzora_tzipporim', durationSec: 18, lighting: 'tamid_morning', audioCue: 'wind',
      props: ['metzora_birds_basin'],
      look: atField, fixed: true, shot: [[-8, 4.5, 6.5], [2.5, 3, -0.6], 50],
      title: ['Two birds and spring water', 'שתי ציפורים ומים חיים'],
      subtitle: ['The live bird flies free over the field', 'הציפור החיה משולחת על פני השדה'],
      badge: ['Day 1, outside the city', 'היום הראשון, מחוץ לעיר'],
      narration: [
        'The Kohen goes out to the person who was healed. One of two pure birds is slaughtered over spring water in a new earthen bowl. He ties cedar wood and hyssop with crimson wool, holds the live bird with them, dips them, and sprinkles seven times on the back of the healed person’s hand. Then he sends the live bird free over the open field. After this comes the first shaving and immersion, and the person may enter the city.',
        'הכהן יוצא אל מי שנרפא. שוחטים אחת משתי ציפורים טהורות על מים חיים בכלי חרס חדש. הוא כורך עץ ארז ואזוב בלשון של שני תולעת, מקיף להם את הציפור החיה, טובל ומזה שבע פעמים על אחר ידו של המיטהר. אחר כך הוא משלח את הציפור החיה על פני השדה. אז באות התגלחת הראשונה והטבילה, והמיטהר נכנס לעיר.',
      ],
      sources: [
        src('vayikra', '14:3–8', 'יד, ג–ח', 'The Kohen goes out of the camp. Two birds, cedar wood, crimson wool and hyssop.', 'הכהן יוצא אל מחוץ למחנה. שתי ציפורים, עץ ארז, שני תולעת ואזוב.'),
        src('mNegaim', '14:1–2', 'יד, א–ב', 'A quarter of a log of spring water in a new earthen bowl, and seven sprinklings. Some say: on the forehead. The bird is sent toward the field, not toward the sea, the city or the wilderness.', 'רביעית מים חיים בכלי חרס חדש, ושבע הזאות. יש אומרים: על מצחו. משלחים את הציפור אל השדה, ולא לים, לעיר או למדבר.'),
        src('tumasTzaraas', '11:1', 'יא, א', 'The order of the first day. The Kohen stands in the city and sends the bird out over the wall. The model shows it in the open field on the east. The exact place is a choice of the model.', 'סדר היום הראשון. הכהן עומד בעיר ומשלח את הציפור אל מחוץ לחומה. במודל הדבר מוצג בשדה הפתוח שבמזרח, והמקום המדויק הוא בחירה של המודל.'),
      ],
    },
    {
      id: 'metzora_shaving_seven', durationSec: 17, lighting: 'midday', audioCue: 'water',
      props: ['metzora_mikveh_chamber'],
      look: atImmersion, fixed: true, shot: [[5.5, 4.4, 6.5], [-2.5, 1.6, 0], 50],
      title: ['The second shaving, and immersion', 'תגלחת שנייה וטבילה'],
      subtitle: ['Lishkas HaMetzora’im', 'לשכת המצורעים'],
      badge: ['Days 7 and 8', 'היום השביעי והשמיני'],
      narration: [
        'For seven days he counts inside the city, but not yet in his own home. On the seventh day he is shaved a second time, washes his clothes and immerses. On the eighth day he immerses once more, in Lishkas HaMetzora’im. This is the open chamber in the north-western corner of Ezras Nashim, with a pool for this purpose. From there he goes to the gate of the Azarah.',
        'שבעה ימים הוא סופר בתוך העיר, אבל עדיין לא בביתו. ביום השביעי מגלחים אותו תגלחת שנייה, והוא מכבס את בגדיו וטובל. ביום השמיני הוא טובל פעם נוספת, בלשכת המצורעים. זוהי הלשכה שאינה מקורה במקצוע הצפוני־מערבי של עזרת הנשים, ובה מקווה לכך. משם הוא הולך אל שער העזרה.',
      ],
      sources: [
        src('vayikra', '14:8–9', 'יד, ח–ט', 'The seven days, and the second shaving.', 'שבעת הימים והתגלחת השנייה.'),
        src('mNegaim', '14:3, 14:8', 'יד, ג; יד, ח', 'The seventh day, and the immersion in Lishkas HaMetzora’im before he stands at Sha’ar Nikanor. Rabbi Yehudah does not require the second immersion.', 'היום השביעי, והטבילה בלשכת המצורעים לפני העמידה בשער ניקנור. רבי יהודה אומר: לא היה צריך טבילה.'),
        src('mechusreiKapparah', '4:1', 'ד, א', 'He is used to impurity and may not have been careful, so he immerses again on the eighth day in the chamber. The sources give no place for the shaving of the seventh day.', 'הוא היה רגיל בטומאה ושמא לא נזהר, ולכן הוא טובל שוב בשמיני בלשכה. לתגלחת היום השביעי לא נתפרש מקום.'),
        src('mMiddos', '2:5', 'ב, ה', 'The place of the chamber. It had no roof.', 'מקום הלשכה. היא לא היתה מקורה.'),
      ],
      eras: {
        ...noChamber('Lishkas HaMetzora’im', 'לשכת המצורעים'),
        ...((): Partial<Record<TempleEraId, SceneChange>> => {
          const text = (where: string, whereHe: string): Both => [
            `For seven days he counts inside the camp or the city, but not yet in his own home. On the seventh day he is shaved a second time, washes his clothes and immerses. In the Second Temple he immersed again on the eighth day, in a chamber of Ezras Nashim. ${where}`,
            `שבעה ימים הוא סופר בתוך המחנה או העיר, אבל עדיין לא בביתו. ביום השביעי מגלחים אותו תגלחת שנייה, והוא מכבס את בגדיו וטובל. בבית השני הוא טבל שוב ביום השמיני, בלשכה שבעזרת הנשים. ${whereHe}`,
          ]
          const early = text('No source names such a chamber here.', 'אין מקור שמזכיר כאן לשכה כזאת.')
          const open = noChamber('Lishkas HaMetzora’im', 'לשכת המצורעים')
          return {
            mishkan: { ...open.mishkan, narration: early }, shiloh: { ...open.shiloh, narration: early }, givon: { ...open.givon, narration: early }, bayis_rishon: { ...open.bayis_rishon, narration: early },
            bayis_shlishi: { ...open.bayis_shlishi, narration: text('The Mishnah says that the corner chambers will be so in the future too.', 'במשנה נאמר על לשכות המקצועות: ״וכך הן עתידות להיות״.') },
          }
        })(),
      },
    },
    {
      id: 'metzora_asham_tenufah', durationSec: 16, lighting: 'tamid_morning', audioCue: 'crowd',
      props: ['metzora_asham_wave'],
      look: atLoaves, fixed: true, shot: [[-1.2, 3.8, 8.2], [0, 2.1, 0], 46],
      // Nearer in, between the two standing trumpeters of this era.
      shots: { bayis_sheni_ezra: [[-3, 3.8, 4.4], [0.2, 2, 0], 54] },
      title: ['The Asham and the Log of oil', 'האשם ולוג השמן'],
      subtitle: ['A live lamb is waved before Hashem', 'תנופת הכבש בעודו חי'],
      badge: ['Day 8, morning', 'היום השמיני, בבוקר'],
      narration: [
        'He brings three animals: a Chatas, an Asham and an Olah. A poor person brings birds for the Chatas and the Olah, but the lamb of the Asham is the same for everyone. While the lamb is still alive, it is waved together with a log of oil: to and fro, up and down. Every Tenufah is done in the east. The owner himself still waits outside the gate.',
        'הוא מביא שלוש בהמות: חטאת, אשם ועולה. העני מביא עופות לחטאת ולעולה, אבל כבש האשם שווה לכולם. בעוד הכבש חי מניפים אותו יחד עם לוג השמן: מוליך ומביא, מעלה ומוריד. כל תנופה נעשית במזרח. הבעלים עצמו עדיין ממתין מחוץ לשער.',
      ],
      sources: [
        src('vayikra', '14:10–12, 14:21–24', 'יד, י–יב; יד, כא–כד', 'The offerings of the eighth day, and the waving of the Asham with the oil.', 'קרבנות היום השמיני ותנופת האשם עם השמן.'),
        src('mNegaim', '14:7', 'יד, ז', 'The three animals, and the birds of a poor person.', 'שלוש הבהמות, ועופות העני.'),
        src('mMenachos', '5:6', 'ה, ו', 'The log of oil and the Asham need Tenufah. “Tenufah was in the east.”', 'לוג שמן של מצורע ואשמו טעונים תנופה. ״תנופה היתה במזרח״.'),
        src('mechusreiKapparah', '4:2', 'ד, ב', 'The Kohen waves the Asham alive, together with the oil. The model shows a second man beside him, who helps to hold the lamb.', 'הכהן מניף את האשם כשהוא חי, עם לוג השמן. במודל מוצג לידו אדם נוסף המסייע להחזיק את הכבש.'),
      ],
    },
    {
      id: 'metzora_nikanor_behonos', durationSec: 19, lighting: 'midday', audioCue: 'reading',
      props: ['metzora_nikanor_threshold'],
      look: atThreshold, fixed: true, shot: [[5.4, 4, 3.4], [-0.1, 2.1, 0], 50],
      shots: { shiloh: [[9.2, 4.6, 1], [0, 2.1, 0], 46] },
      title: ['At the threshold of Sha’ar Nikanor', 'באסקופת שער ניקנור'],
      subtitle: ['Ear, thumb and great toe', 'תנוך אוזן, בוהן יד ובוהן רגל'],
      badge: ['Day 8, the blood of the Asham', 'היום השמיני, דם האשם'],
      narration: [
        'He is healed, but he still lacks atonement, so he may not enter the Azarah. He stands in the gate and the Kohen stands inside. He puts his head in, and the Kohen places blood of the Asham on his right ear. Then he puts in his right hand, for the thumb, and his right foot, for the great toe. The gate itself was left without the holiness of the Azarah, for the sake of people like him.',
        'הוא נרפא, אבל עדיין הוא מחוסר כפרה ואינו נכנס לעזרה. הוא עומד בשער והכהן עומד מבפנים. הוא מכניס את ראשו, והכהן נותן מדם האשם על תנוך אוזנו הימנית. אחר כך הוא מכניס את ידו הימנית, לבוהן היד, ואת רגלו הימנית, לבוהן הרגל. השער עצמו לא נתקדש בקדושת העזרה, למען העומדים בו כמותו.',
      ],
      sources: [
        src('vayikra', '14:14', 'יד, יד', 'The blood of the Asham on the right ear, thumb and great toe.', 'דם האשם על האוזן, בוהן היד ובוהן הרגל הימניות.'),
        src('mNegaim', '14:8–9', 'יד, ח–ט', 'Two Kohanim receive the blood, one for the altar and one for the metzora. Rabbi Yehudah says that he put in all three at once.', 'שני כהנים מקבלים את הדם, אחד למזבח ואחד למצורע. רבי יהודה אומר: שלושתם היה מכניס כאחד.'),
        notYetInside, gateNotHallowed,
        src('bYoma', '30b', 'ל ע״ב', 'He immerses and stands at Sha’ar Nikanor.', '״מצורע טובל ועומד בשער ניקנור״.'),
        src('mechusreiKapparah', '4:2', 'ד, ב', 'The Kohen is inside and the metzora is outside, facing west.', '״הכהן מבפנים והמצורע מבחוץ״, ופניו למערב.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          title: ['At the entrance of the court', 'בפתח החצר'],
          narration: [
            `The Torah stands him “before Hashem, at the entrance of Ohel Moed”. He still lacks atonement, so the scene shows him at the gate of the court ${here}, with the Kohen inside. Blood of the Asham is placed on his right ear, his right thumb and the great toe of his right foot. The Mishnah describes this at Sha’ar Nikanor.`,
            `התורה מעמידה אותו ״לפני ה׳ פתח אהל מועד״. הוא עדיין מחוסר כפרה, ולכן הוא מוצג ${hereHe} בשער החצר, והכהן עומד מבפנים. נותנים מדם האשם על תנוך אוזנו הימנית, על בוהן ידו הימנית ועל בוהן רגלו הימנית. במשנה מתואר הדבר בשער ניקנור.`,
          ],
        })),
        bayis_rishon: { title: ['At the eastern gate', 'בשער המזרח'], more: [src('mSotah', '1:5', 'א, ה', 'The Mishnah names Sha’ar Nikanor, the eastern gate of the Second Temple. The model shows the rite at the eastern gate of this House.', 'המשנה מזכירה את שער ניקנור, שער המזרח של הבית השני. המודל מציג את הדבר בשער המזרח של הבית הזה.')] },
        bayis_shlishi: { title: ['At the eastern gate', 'בשער המזרח'] },
      },
    },
    {
      id: 'metzora_seven_oil', durationSec: 18, lighting: 'midday', audioCue: 'reading',
      props: ['metzora_oil_sprinkle'],
      look: atLoaves, fixed: true, shot: [[2.2, 3.6, 7.4], [-0.9, 2.2, 0], 46],
      // Nearer in, between the two standing trumpeters of this era.
      shots: { bayis_sheni_ezra: [[3.6, 3.7, 4.2], [-0.6, 2, 0], 54] },
      title: ['Seven sprinklings of oil', 'שבע הזאות של שמן'],
      subtitle: ['Toward Kodesh HaKodashim', 'כנגד בית קודש הקודשים'],
      badge: ['Day 8, the Log of oil', 'היום השמיני, לוג השמן'],
      narration: [
        'Oil from the log is poured into the left palm of a Kohen. He dips his right forefinger and sprinkles seven times toward Kodesh HaKodashim, and dips again for each one. Then he goes back to the gate. He places oil on the ear, the thumb and the great toe, where the blood was placed. The oil that is left in his palm he puts on the person’s head, to atone for him before Hashem.',
        'יוצקים מלוג השמן לתוך כפו השמאלית של כהן. הוא טובל את אצבעו הימנית ומזה שבע פעמים כנגד בית קודש הקודשים, ״על כל הזיה טבילה״. אחר כך הוא חוזר אל השער, ונותן שמן על האוזן, על בוהן היד ועל בוהן הרגל, במקום שנתן את הדם. את השמן הנותר בכפו הוא נותן על ראש המיטהר, לכפר עליו לפני ה׳.',
      ],
      sources: [
        src('vayikra', '14:15–18', 'יד, טו–יח', 'The oil in the left palm, the seven sprinklings, and the rest on the head.', 'השמן שעל הכף השמאלית, שבע ההזאות, והנותר על ראש המיטהר.'),
        src('mNegaim', '14:10', 'יד, י', 'He pours into the palm of another Kohen. If he poured into his own, it is valid.', '״ויצק לתוך כפו של חברו, ואם יצק לתוך כף עצמו – יצא״.'),
        src('mechusreiKapparah', '4:2', 'ד, ב', 'The order of the oil. The exact place where the Kohen stands is a choice of the model.', 'סדר מתנות השמן. המקום המדויק של עמידת הכהן הוא בחירה של המודל.'),
      ],
    },
    {
      id: 'metzora_restored_entry', durationSec: 16, lighting: 'tamid_afternoon', audioCue: 'levite_song',
      props: ['metzora_restored_crowd'],
      look: atMeeting, fixed: true, shot: [[-6.6, 4, 5], [-0.8, 2, 0], 50],
      shots: { bayis_sheni_ezra: [[-4.2, 4, 5], [1.6, 2, 0], 50], bayis_sheni: [[-6.6, 4, -4.2], [-0.8, 2, -9], 50] },
      title: ['Back among his people', 'שב אל עמו'],
      subtitle: ['He enters the courts of Hashem', 'נכנס לחצרות ה׳'],
      badge: ['Day 8, the purification is complete', 'היום השמיני, הטהרה הושלמה'],
      narration: [
        'The Chatas and the Olah are offered, and his atonement is complete. The person who sat alone outside the camp may now enter the Azarah and eat of the holy offerings, like all Israel. His family and his people receive him with joy.',
        'החטאת והעולה קרבות, וכפרתו הושלמה. מי שישב בדד מחוץ למחנה רשאי עכשיו להיכנס לעזרה ולאכול בקודשים, ככל ישראל. בני ביתו ועמו מקבלים אותו בשמחה.',
      ],
      sources: [
        src('vayikra', '14:19–20', 'יד, יט–כ', 'The Chatas, the Olah and the meal offering. “And he shall be pure.”', 'החטאת, העולה והמנחה. ״וכפר עליו הכהן וטהר״.'),
        src('mNegaim', '14:3', 'יד, ג', 'Once his atonement has been brought, he may eat of the holy offerings.', '״הביא כפרתו – אוכל בקודשים״.'),
        src('mKerisos', '2:1', 'ב, א', 'The metzora is one of the four who lack atonement until they bring their offerings. The welcome of the people is a choice of the model.', 'המצורע הוא אחד מארבעה מחוסרי כפרה. קבלת הפנים של העם היא בחירה של המודל.'),
      ],
    },
  ],
}

// ---------------------------------------------------------------------------
// Tiglachas HaNazir
// ---------------------------------------------------------------------------

const nazirLaw = src('bamidbar', '6:13–21', 'ו, יג–כא', 'The offerings of a Nazir on the day that his term is complete.', 'קרבנות הנזיר ביום מלאת ימי נזרו.')
const nezirimChamber = src('mMiddos', '2:5', 'ב, ה', 'Lishkas HaNezirim, in the south-eastern corner of Ezras Nashim. It had no roof.', 'לשכת הנזירים, במקצוע הדרומי־מזרחי של עזרת הנשים. היא לא היתה מקורה.')

const TIGLACHAS_HANAZIR: EventDraft = {
  id: 'tiglachas_hanazir',
  title: ['Tiglachas HaNazir', 'תגלחת הנזיר'],
  subtitle: ['A vow of holiness is completed', 'ימי הנזירות נשלמים בקדושה'],
  badge: ['When the days of the vow are complete', 'במלאת ימי הנזירות'],
  overview: [
    'A man or a woman who vows to be a Nazir drinks no wine, does not cut the hair and does not become impure for the dead. All those days the Nazir is holy to Hashem. When the days are complete, the Nazir comes to the Mikdash with three offerings and a basket of bread. The hair is shaved and put in the fire under the peace offering.',
    'איש או אישה שנדרו נזירות אינם שותים יין, אינם מגלחים את שערם ואינם מיטמאים למתים. כל ימי הנזירות הנזיר קדוש לה׳. כשנשלמים הימים בא הנזיר למקדש עם שלושה קרבנות וסל מצות. מגלחים את השיער ונותנים אותו על האש שתחת השלמים.',
  ],
  notes: {
    mishkan: note('commanded', [
      'The Torah gave the law of the Nazir in the wilderness. The Nazir comes to the entrance of Ohel Moed when his days are complete. No book tells of a Nazir who brought these offerings in the Mishkan.',
      'פרשת הנזיר נאמרה במדבר. ביום מלאת ימי נזרו בא הנזיר אל פתח אוהל מועד. אין בכתובים סיפור על נזיר שהביא את הקרבנות האלה במשכן.',
    ], nazirLaw),
    givon: givonStudy,
    shiloh: note('commanded', [
      'Chanah vowed at Shiloh that no razor would touch the head of her son Shmuel. His was a vow for life, without this day of completion. The offerings of an ordinary Nazir are shown for teaching.',
      'חנה נדרה בשילה שמורה לא תעלה על ראש בנה שמואל. נזירותו היתה לכל ימי חייו, בלי יום של השלמה. קרבנותיו של נזיר רגיל מוצגים כאן לשם לימוד.',
    ], src('shmuel1', '1:11', 'א, יא', 'The vow of Chanah.', 'נדרה של חנה.'), src('mNazir', '9:5', 'ט, ה', 'Shmuel was a Nazir, in the view of Rabbi Nehorai. Rabbi Yosi disagrees.', 'נזיר היה שמואל, כדברי רבי נהוראי. רבי יוסי חולק.')),
    bayis_rishon: note('commanded', [
      'The prophet Amos counts the young Nezirim among the gifts of Hashem to Israel, beside the prophets. The offerings of a Nazir in this House are not described, so the order of the Mishnah is shown.',
      'עמוס הנביא מונה את הנזירים עם הנביאים, בין מתנות ה׳ לישראל. קרבנות הנזיר בבית הזה לא נתפרשו, ולכן מוצג הסדר שבמשנה.',
    ], src('amos', '2:11', 'ב, יא', 'Prophets from your sons and Nezirim from your young men.', '״ואקים מבניכם לנביאים ומבחוריכם לנזרים״.')),
    bayis_sheni_ezra: note('commanded', [
      'Shimon HaTzaddik, of the last of Anshei Knesses HaGedolah, told of a young shepherd with beautiful hair. The shepherd saw his reflection in the water, felt pride, and vowed to shave his hair for the sake of Heaven. That Nazir had become impure, so his offering was different. The order for a pure Nazir is shown here.',
      'שמעון הצדיק, משיירי כנסת הגדולה, סיפר על רועה צעיר ששערו היה יפה. הרועה ראה את בבואתו במים, התגבר על יצרו ונדר לגלח את שערו לשם שמים. אותו נזיר נטמא, ולכן קרבנו היה שונה. כאן מוצג סדרו של נזיר טהור.',
    ], src('bNazir', '4b', 'ד ע״ב', 'The shepherd and Shimon HaTzaddik.', 'הרועה ושמעון הצדיק.')),
    bayis_sheni: note('recorded', [
      'The Mishnah describes the chamber of the Nezirim in this House. It also tells of Queen Helene, who vowed to be a Nezirah for seven years if her son came back from war in peace. He came back, and she kept her vow.',
      'המשנה מתארת את לשכת הנזירים בבית הזה. היא מספרת גם על הילני המלכה, שנדרה להיות נזירה שבע שנים אם ישוב בנה מן המלחמה בשלום. הוא שב, והיא קיימה את נדרה.',
    ], nezirimChamber, src('mNazir', '3:6', 'ג, ו', 'The vow of Queen Helene.', 'נזירותה של הילני המלכה.')),
    bayis_shlishi: note('awaited', [
      'When the Mikdash is rebuilt, the offerings return, and those of the Nazir among them. The order of the Mishnah is shown here.',
      'כשייבנה המקדש יחזרו הקרבנות, וקרבנות הנזיר בכללם. כאן מוצג הסדר שבמשנה.',
    ], offeringsReturn),
  },
  stages: [
    {
      id: 'nazir_three_offerings', durationSec: 17, lighting: 'tamid_morning', audioCue: 'crowd',
      props: ['nazir_animals_basket'],
      look: atStaves, fixed: true, shot: [[-4.4, 4.8, -6.4], [0, 1.2, 0.9], 50],
      // Kohanim of the model stand north of this place in the Second Temple.
      shots: { bayis_sheni: [[6.4, 6, -1.4], [0, 1.1, 1], 50] },
      title: ['Three offerings and a basket of bread', 'שלושה קרבנות וסל מצות'],
      subtitle: ['Ten Challos and ten Rekikin', 'עשר חלות ועשרה רקיקים'],
      badge: ['The day the vow is complete', 'ביום מלאת ימי נזרו'],
      narration: [
        'A pure Nazir (Nazir Tahor) brings a ewe lamb for a Chatas, a male lamb for an Olah and a ram for Shelamim, with a basket of twenty unleavened loaves (ten Challos and ten Rekikin), meal offerings, and wine — Chatas first, then Olah, then Shelamim. By contrast, a Nazir who became tamei from a corpse (Nazir Tamei, Bamidbar 6:9–12) brings two birds (Chatas and Olah) and a yearling lamb for an Asham before restarting the count.',
        'נזיר טהור מביא כבשה לחטאת, כבש לעולה ואיל לשלמים, עם סל ובו עשרים מצות (עשר חלות ועשרה רקיקים), מנחות ונסכים — חטאת תחילה, אחריה עולה ואחריה שלמים. לעומתו, נזיר שנטמא במת (במדבר ו, ט–יב) מביא שני תורים או שני בני יונה (חטאת ועולה) וכבש בן שנתו לאשם, ומתחיל למנות מחדש.',
      ],
      sources: [
        src('bamidbar', '6:9–12, 6:14–17', 'ו, ט–יב; יד–יז', 'Nazir Tamei (two birds and Asham) and Nazir Tahor (three animals and basket).', 'נזיר טמא (שני עופות ואשם) ונזיר טהור (שלוש בהמות וסל).'),
        src('mMenachos', '7:2', 'ז, ב', 'The Challos and Rekikin of a Nazir, like those of a Todah, but without the scalded loaves.', 'חלות ורקיקים כבתודה, ואין בה רבוכה.'),
        src('nezirus', '8:1–2', 'ח, א–ב', 'Twenty loaves in one vessel, and the order of the offerings.', 'עשרים חלות בכלי אחד, וסדר הקרבנות.'),
      ],
    },
    {
      id: 'nazir_shelamim_cauldron', durationSec: 16, lighting: 'midday', audioCue: 'pyre',
      props: ['nazir_cauldron_hearth'],
      look: atCauldron, fixed: true, shot: [[-5, 4.6, -7.6], [-0.5, 1.8, 0], 50],
      title: ['The Shelamim are cooked', 'בישול השלמים'],
      subtitle: ['Lishkas HaNezirim', 'לשכת הנזירים'],
      badge: ['After the offerings', 'אחר הקרבת הקרבנות'],
      narration: [
        'The meat of the ram is cooked in Lishkas HaNezirim, the open chamber in the south-eastern corner of Ezras Nashim. Here the Nezirim cook their peace offerings, shave their hair and put it under the pot. One foreleg will be taken from the pot already cooked. This is the gift of the Kohen from the ram of a Nazir.',
        'בשר האיל מתבשל בלשכת הנזירים, הלשכה שאינה מקורה במקצוע הדרומי־מזרחי של עזרת הנשים. כאן הנזירים מבשלים את שלמיהם, מגלחים את שערם ומשלחים אותו תחת הדוד. זרוע אחת תילקח מן הסיר כשהיא מבושלת. זו מתנת הכהן מאילו של הנזיר.',
      ],
      sources: [
        nezirimChamber,
        src('mNazir', '6:9', 'ו, ט', 'The Shelamim are cooked, and the Kohen takes the cooked foreleg.', '״היה מבשל את השלמים או שולקן, הכהן נוטל את הזרוע בשלה מן האיל״.'),
        src('nezirus', '8:3', 'ח, ג', 'There they cook their Shelamim and put their hair in the fire.', '״ושם מבשלין את שלמיהן ומשליכין שערן לאש״.'),
      ],
      eras: (() => {
        const open = noChamber('Lishkas HaNezirim', 'לשכת הנזירים')
        const early: Both = [
          'The meat of the ram is cooked. In the Second Temple this was done in Lishkas HaNezirim, an open chamber of Ezras Nashim. No source names such a chamber here, so the scene shows the pot in the open. One foreleg will be taken from it already cooked. This is the gift of the Kohen from the ram of a Nazir.',
          'בשר האיל מתבשל. בבית השני נעשה הדבר בלשכת הנזירים, לשכה שאינה מקורה בעזרת הנשים. אין מקור שמזכיר כאן לשכה כזאת, ולכן הסיר מוצג במקום פתוח. זרוע אחת תילקח ממנו כשהיא מבושלת. זו מתנת הכהן מאילו של הנזיר.',
        ]
        return {
          mishkan: { ...open.mishkan, narration: early }, shiloh: { ...open.shiloh, narration: early }, givon: { ...open.givon, narration: early }, bayis_rishon: { ...open.bayis_rishon, narration: early },
          bayis_shlishi: {
            ...open.bayis_shlishi,
            narration: [
              'The meat of the ram is cooked. Yechezkel saw a court in each corner of the outer court, where the offerings of the people are cooked. The Mishnah compares the chambers of Ezras Nashim to them, and Lishkas HaNezirim is one of these. One foreleg will be taken from the pot already cooked, as the gift of the Kohen.',
              'בשר האיל מתבשל. יחזקאל ראה חצר בכל מקצוע של החצר החיצונה, ושם מבשלים את זבח העם. המשנה מדמה להן את לשכות עזרת הנשים, ולשכת הנזירים היא אחת מהן. זרוע אחת תילקח מן הסיר כשהיא מבושלת, מתנה לכהן.',
            ] as Both,
          },
        }
      })(),
    },
    {
      id: 'nazir_hair_beneath_pot', durationSec: 17, lighting: 'midday', audioCue: 'pyre',
      props: ['nazir_cauldron_hearth', 'nazir_shearing'],
      look: atCauldron, fixed: true, shot: [[-6.8, 4, -6.2], [0.3, 1.8, -1.5], 50],
      title: ['The hair beneath the pot', 'השיער תחת הדוד'],
      subtitle: ['What grew in holiness goes into the fire', 'שיער הנזר ניתן על האש'],
      badge: ['The shaving', 'התגלחת'],
      narration: [
        'After the Shelamim have been slaughtered, the hair of the Nazir is shaved. Broth of the Shelamim is poured on it, and it is thrown into the fire beneath the pot. The Sages (Mishnah Nazir 6:8) limit this to a pure Nazir who shaves in the Mikdash, whereas R’ Meir rules that every Nazir casts his hair under the pot except an impure Nazir who shaves outside the Temple.',
        'אחר שחיטת השלמים מגלחים את שער הנזיר, נותנים עליו מן הרוטב של השלמים ומשליכים אותו אל האש שתחת הדוד. חכמים (משנה נזיר ו, ח) מעמידים זאת רק בנזיר טהור המגלח במקדש, ואילו רבי מאיר אומר שהכול משלחים תחת הדוד חוץ מנזיר טמא שגילח במדינה.',
      ],
      sources: [
        src('bamidbar', '6:18', 'ו, יח', 'The hair is put on the fire that is under the Shelamim.', '״ונתן על האש אשר תחת זבח השלמים״.'),
        src('mNazir', '6:7–8', 'ו, ז–ח', 'Shaving after Shelamim (R’ Elazar: after Chatas), and Chachamim vs. R’ Meir on casting hair under the pot.', 'התגלחת על השלמים (רבי אלעזר: על החטאת), ומחלוקת חכמים ורבי מאיר בשילוח תחת הדוד.'),
        src('bNazir', '45b', 'מה ע״ב', 'A Baraisa: he takes the broth and puts it on the hair.', 'ברייתא: ״נוטל את הרוטב ונותן על שער ראש נזרו״.'),
        src('nezirus', '8:2–3', 'ח, ב–ג', 'He shaves in the chamber while the door of the Azarah is open, but not facing it, out of respect for the Mikdash.', 'הוא מגלח בלשכה בשעה שפתח העזרה פתוח, אבל לא כנגד הפתח, מפני כבוד המקדש.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          badge: ['Shown for teaching', 'לשם לימוד'],
          more: [src('nezirus', '8:3', 'ח, ג', `“The entrance of Ohel Moed” in the verse means that the entrance is open. The scene stands outside the court ${here}, away from its entrance.`, `״פתח אוהל מועד״ שבפסוק פירושו שהפתח פתוח. ${hereHe} המעמד מוצג מחוץ לחצר, הרחק מפתחה.`)],
        })),
      },
    },
    {
      id: 'nazir_zeroa_tenufah', durationSec: 17, lighting: 'tamid_afternoon', audioCue: 'reading',
      props: ['nazir_tenufah_hands'],
      look: atLoaves, fixed: true, shot: [[-2.6, 3.8, 6.6], [0.3, 2.1, 0], 46],
      // Nearer in, between the two standing trumpeters of this era.
      shots: { bayis_sheni_ezra: [[-3, 3.8, 4.2], [0.6, 2, 0], 54] },
      title: ['Hands beneath hands', 'יד תחת יד'],
      subtitle: ['The Tenufah of the cooked foreleg', 'תנופת הזרוע הבשלה'],
      badge: ['After the shaving', 'אחר התגלחת'],
      narration: [
        'The Kohen takes the cooked foreleg of the ram, one Challah and one Rakik from the basket. He puts them on the palms of the Nazir and sets his own hands beneath. Together they wave them before Hashem, to and fro, up and down. The foreleg and the two loaves then belong to the Kohen.',
        'הכהן נוטל את הזרוע הבשלה מן האיל, חלה אחת ורקיק אחד מן הסל. הוא נותן אותם על כפי הנזיר ומניח את ידיו מתחתיהן. יחד הם מניפים לפני ה׳, מוליכים ומביאים, מעלים ומורידים. אחר כך הזרוע ושתי המצות שייכות לכהן.',
      ],
      sources: [
        src('bamidbar', '6:19–20', 'ו, יט–כ', 'The foreleg, the Challah and the Rakik on the palms of the Nazir.', 'הזרוע, החלה והרקיק על כפי הנזיר.'),
        src('mNazir', '6:9', 'ו, ט', 'The Kohen puts them on the palms of the Nazir and waves them.', '״ונותן על כפי הנזיר ומניפן״.'),
        src('bSotah', '19a', 'יט ע״א', 'In a Tenufah the Kohen puts his hand under the hands of the owner.', '״מניח ידו תחת ידי הבעלים ומניף״.'),
        src('mMenachos', '5:6', 'ה, ו', 'Tenufah is done in the east: to and fro, up and down.', '״מוליך ומביא, מעלה ומוריד... תנופה היתה במזרח״.'),
      ],
    },
    {
      id: 'nazir_wine_permitted', durationSec: 15, lighting: 'tamid_afternoon', audioCue: 'levite_song',
      props: ['nazir_restored_joy'],
      look: atMeeting, fixed: true, shot: [[-6.6, 3.8, -5], [-0.8, 2, 0], 50],
      shots: { bayis_sheni_ezra: [[-4.2, 3.8, -5], [1.6, 2, 0], 50], bayis_sheni: [[-6.6, 3.8, -13.8], [-0.8, 2, -9], 50] },
      title: ['“Afterward the Nazir may drink wine”', '״ואחר ישתה הנזיר יין״'],
      subtitle: ['The vow has been fulfilled', 'הנדר קוים במלואו'],
      badge: ['The vow is complete', 'הנזירות נשלמה'],
      narration: [
        'The days that were given to Hashem are complete. The Torah still calls this person a Nazir, and now permits wine. He goes home to ordinary life and takes with him what he learned in those days of holiness.',
        'הימים שהוקדשו לה׳ נשלמו. התורה עדיין קוראת לו נזיר, ועכשיו היא מתירה לו יין. הוא שב לביתו ולחיי יום יום, ולוקח עמו את מה שלמד בימי הקדושה.',
      ],
      sources: [
        src('bamidbar', '6:20–21', 'ו, כ–כא', 'Afterward the Nazir may drink wine.', '״ואחר ישתה הנזיר יין״.'),
        src('mNazir', '6:9', 'ו, ט', 'Wine is permitted after the Tenufah. Rabbi Shimon says: once the blood of one of the offerings has been thrown.', 'אחר התנופה הותר הנזיר ביין. רבי שמעון אומר: כיון שנזרק עליו אחד מן הדמים.'),
        src('nezirus', '8:4–5', 'ח, ד–ה', 'The Tenufah is a mitzvah, but the permission does not depend on it. The cup and the welcome are choices of the model. Wine is not drunk in the Azarah as part of the rite.', 'התנופה היא מצווה, ואינה מעכבת את ההיתר. הכוס וקבלת הפנים הן בחירה של המודל. שתיית היין אינה חלק מן העבודה בעזרה.'),
      ],
    },
  ],
}

// ---------------------------------------------------------------------------
// Seder HaSotah
// ---------------------------------------------------------------------------

const sotahLaw = src('bamidbar', '5:11–31', 'ה, יא–לא', 'The law of the Sotah.', 'פרשת סוטה.')
const forPeace = src('bShabbos', '116a', 'קטז ע״א', 'To make peace between a man and his wife, the Torah said: let My Name, written in holiness, be erased in the water.', '״לעשות שלום בין איש לאשתו אמרה תורה: שמי שנכתב בקדושה יימחה על המים״.')
const forTeaching: SceneChange = { badge: ['Shown for teaching', 'לשם לימוד'] }

const SEDER_HASOTAH: EventDraft = {
  id: 'seder_hasotah',
  title: ['Seder HaSotah', 'סדר השקאת הסוטה'],
  subtitle: ['The Name is erased for the sake of peace', 'השם נמחה על המים לעשות שלום'],
  badge: ['When trust between husband and wife is broken', 'כשנפגע האמון בין איש לאשתו'],
  overview: [
    'A husband warned his wife before witnesses not to be alone with a certain man, and she was alone with him. No one knows what happened, and the two may not live together while the doubt remains. The Torah does not leave the matter to a husband’s jealousy. It brings both before Hashem, Who alone knows, so that a wife who is innocent is cleared and peace can return to the home.',
    'בעל הזהיר את אשתו לפני עדים שלא תיסתר עם איש פלוני, והיא נסתרה עמו. איש אינו יודע מה היה, וכל זמן שהספק קיים הם אסורים זה לזה. התורה אינה משאירה את הדבר לקנאת הבעל. היא מביאה את שניהם לפני ה׳, היודע נסתרות, כדי שאישה נקייה תצא זכאית והשלום ישוב אל הבית.',
  ],
  notes: {
    mishkan: note('commanded', [
      'The law was given in the wilderness, and it speaks of the earth on the floor of the Mishkan. No book tells of a woman who was brought to this rite here. The order of the Mishnah is shown for teaching.',
      'הפרשה נאמרה במדבר, והיא מזכירה את העפר אשר בקרקע המשכן. אין בכתובים סיפור על אישה שהובאה לכך במשכן. סדר המשנה מוצג לשם לימוד.',
    ], sotahLaw),
    givon: givonStudy,
    shiloh: note('commanded', [
      'The Gemara tells that Chanah, in her prayer at Shiloh, spoke of the promise in this passage: a woman who is cleared will be blessed with children. No book tells of a woman who was brought to the rite there.',
      'בגמרא מסופר שחנה, בתפילתה בשילה, הזכירה את ההבטחה שבפרשה הזאת: אישה שנמצאה נקייה תתברך בזרע. אין בכתובים סיפור על אישה שהובאה לכך בשילה.',
    ], src('bBerachos', '31b', 'לא ע״ב', 'The prayer of Chanah, and the promise of the passage.', 'תפילת חנה, וההבטחה שבפרשה.'), sotahLaw),
    bayis_rishon: note('commanded', [
      'The Torah speaks of the floor of the Mishkan. The Gemara includes the floor of the permanent House in these words. No book describes the rite in this House, so the order of the Mishnah is shown.',
      'התורה מדברת על קרקע המשכן, ובגמרא ריבו מן הפסוק גם את קרקע בית העולמים. אין בכתובים תיאור של הדבר בבית הזה, ולכן מוצג הסדר שבמשנה.',
    ], src('bSotah', '15b–16a', 'טו ע״ב – טז ע״א', 'Shiloh, Nov, Givon and the permanent House are included.', 'לרבות ״שילה, נוב וגבעון ובית עולמים״.')),
    bayis_sheni_ezra: note('commanded', [
      'No book describes this rite in the days of Ezra. The order of Maseches Sotah is shown here, in the courts of Maseches Middos.',
      'אין בכתובים תיאור של הדבר בימי עזרא. כאן מוצג סדר מסכת סוטה, בעזרות של מסכת מידות.',
    ], src('mSotah', '1:4–3:2', 'א, ד – ג, ב', 'The order of the rite.', 'סדר ההשקאה.')),
    bayis_sheni: note('recorded', [
      'Maseches Sotah describes the rite as it was done in this House. Late in this era it ceased. When adulterers became many, the bitter waters stopped, and Rabban Yochanan ben Zakkai ended the practice.',
      'מסכת סוטה מתארת את הסדר כפי שנהג בבית הזה. בסוף התקופה הוא בטל: ״משרבו המנאפים פסקו המים המרים, ורבן יוחנן בן זכאי הפסיקן״.',
    ],
    src('mSotah', '9:9', 'ט, ט', 'Rabban Yochanan ben Zakkai ended the rite.', 'רבן יוחנן בן זכאי הפסיק את המים המרים.'),
    src('sotah', '3:19', 'ג, יט', 'In the Second Temple the Sanhedrin ended the bitter waters.', 'בבית שני ביטלו הסנהדרין את מי המרים.')),
    bayis_shlishi: note('awaited', [
      'The rite had already stopped late in the Second Temple. The Rambam writes that in the days of Mashiach all the laws return as they were. The order of the Mishnah is shown here for teaching.',
      'ההשקאה פסקה כבר בסוף ימי הבית השני. הרמב״ם כותב שבימי המשיח חוזרים כל המשפטים כשהיו מקודם. סדר המשנה מוצג כאן לשם לימוד.',
    ], offeringsReturn, src('mSotah', '9:9', 'ט, ט', 'The bitter waters ceased.', '״פסקו המים המרים״.')),
  },
  stages: [
    {
      id: 'sotah_sanhedrin_counsel', durationSec: 18, lighting: 'tamid_morning', audioCue: 'reading',
      props: ['sotah_gazis_court'],
      look: atSanhedrin, shot: [[2.5, 8.5, -9.5], [0, 1, 4], 62],
      shots: { tent: [[-9, 9, -15], [0, 1.5, 3], 50], bayis_sheni: [[2.5, 8.5, -7], [0, 1, 4], 68] },
      title: ['Before the Great Sanhedrin', 'לפני בית הדין הגדול'],
      subtitle: ['“My daughter, wine does much”', '״בתי, הרבה יין עושה״'],
      badge: ['Before the rite', 'קודם ההשקאה'],
      narration: [
        'Only the Great Court in Jerusalem may hear this matter. The judges press her with grave words to tell the truth, and call her “my daughter”. They tell her that wine, laughter, youth and bad neighbors lead many people astray. They say: “Act for the sake of the great Name that is written in holiness, so that it will not be erased in the water.” If she admits it or will not drink, she leaves and the rite does not take place.',
        'רק בית הדין הגדול שבירושלים דן בדבר. הדיינים מאיימים עליה שתאמר את האמת, וקוראים לה ״בתי״. הם אומרים לה: ״הרבה יין עושה, הרבה שחוק עושה, הרבה ילדות עושה, הרבה שכנים הרעים עושים. עשי לשמו הגדול שנכתב בקדושה, שלא יימחה על המים״. אם היא מודה או אינה רוצה לשתות, היא יוצאת ואין משקים אותה.',
      ],
      sources: [
        src('mSotah', '1:4–5', 'א, ד–ה', 'The words of the Great Court, and the two answers that she may give.', 'דברי בית הדין הגדול, ושתי התשובות האפשריות.'),
        src('sotah', '3:1–2', 'ג, א–ב', 'The rite is done only by the Great Court in the Mikdash. They tell her of great people who stumbled and confessed, to make it easier for her.', 'אין משקים אלא בבית הדין הגדול שבמקדש. מספרים לה על אנשים גדולים שנכשלו והודו, כדי להקל עליה.'),
        src('mMiddos', '5:4', 'ה, ד', 'The Great Sanhedrin sat in Lishkas HaGazis. She is not shown in this scene.', 'בלשכת הגזית ישבה סנהדרי גדולה. האישה עצמה אינה מוצגת במעמד הזה.'),
      ],
      eras: {
        ...tents(() => forTeaching),
        bayis_rishon: forTeaching,
        bayis_sheni_ezra: { more: [src('habechirah', '7:6', 'ז, ו', 'No one sits in the Azarah except kings of the house of David. The model has no Lishkas HaGazis in this era, so the court sits in Ezras Nashim.', 'אין ישיבה בעזרה אלא למלכי בית דוד. במודל אין לשכת הגזית בתקופה זו, ולכן בית הדין יושב בעזרת הנשים.')] },
      },
    },
    {
      id: 'sotah_nikanor_stand', durationSec: 17, lighting: 'midday', audioCue: 'crowd',
      props: ['sotah_nikanor_place'],
      look: atThreshold, fixed: true, shot: [[7, 4.2, 3.4], [-0.4, 2.1, -0.3], 50],
      shots: { shiloh: [[9.2, 4.6, 0.4], [0, 2.1, -0.2], 46], bayis_rishon: [[9.2, 4.6, 0.4], [0, 2.1, -0.2], 46] },
      title: ['Before Hashem, at the eastern gate', 'לפני ה׳, בשער המזרח'],
      subtitle: ['Sha’ar Nikanor', 'שער ניקנור'],
      badge: ['She says: “I am pure”', '״טהורה אני״'],
      narration: [
        'If she says “I am pure”, she is brought to the eastern gate, at the entrance of Sha’ar Nikanor. It stands opposite Kodesh HaKodashim, and so she stands “before Hashem”. The Kohen has her take an oath in a language that she understands, and she answers “Amen, amen”. The Mishnah tells of hard steps meant to bring out the truth. The scene does not show them, and leaves her standing with dignity.',
        'אם אמרה ״טהורה אני״, מביאים אותה לשער המזרח, על פתח שער ניקנור. השער מכוון כנגד קודש הקודשים, ולכן היא עומדת ״לפני ה׳״. הכהן משביע אותה בלשון שהיא מבינה, והיא עונה ״אמן אמן״. במשנה מסופר על מעשים קשים שנועדו לברר את האמת. המעמד אינו מציג אותם, ומשאיר אותה עומדת בכבודה.',
      ],
      sources: [
        src('bamidbar', '5:16–22', 'ה, טז–כב', 'She stands before Hashem and answers “Amen, amen”.', 'העמידה לפני ה׳, השבועה ו״אמן אמן״.'),
        src('mSotah', '1:5–6, 2:5', 'א, ה–ו; ב, ה', 'The eastern gate, what is done there, and the meaning of “Amen, amen”.', 'שער המזרח, הנעשה בו, ופירוש ״אמן אמן״.'),
        src('sotah', '3:3–7', 'ג, ג–ז', 'The gate is opposite Kodesh HaKodashim. The oath is in a language that she knows.', 'השער כנגד קודש הקודשים, והשבועה בלשון שהיא מכרת.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          ...forTeaching,
          subtitle: ['At the entrance of the court', 'בפתח החצר'],
          narration: [
            `The Torah says that the Kohen stands her “before Hashem”. The Mishnah places this at Sha’ar Nikanor, and ${here} the scene shows it at the gate of the court. The Kohen has her take an oath in a language that she understands, and she answers “Amen, amen”. She is shown standing with dignity.`,
            `בתורה נאמר שהכהן מעמיד אותה ״לפני ה׳״. במשנה המקום הוא שער ניקנור, ו${hereHe} מוצג הדבר בשער החצר. הכהן משביע אותה בלשון שהיא מבינה, והיא עונה ״אמן אמן״. היא מוצגת עומדת בכבודה.`,
          ],
        })),
        bayis_rishon: { ...forTeaching, subtitle: ['The eastern gate of the inner court', 'שער המזרח של החצר הפנימית'] },
        bayis_shlishi: { subtitle: ['The eastern gate of the inner court', 'שער המזרח של החצר הפנימית'] },
        bayis_sheni: { more: [src('mYoma', '3:10', 'ג, י', 'Queen Helene made a golden tablet with the passage of the Sotah on it. The Mishnah does not say where it stood. Its place beside the gate is a choice of the model.', 'הילני המלכה עשתה טבלה של זהב שפרשת סוטה כתובה עליה. במשנה לא נתפרש היכן עמדה, ומקומה ליד השער הוא בחירה של המודל.')] },
      },
    },
    {
      id: 'sotah_kiyor_and_earth', durationSec: 18, lighting: 'midday', audioCue: 'water',
      props: ['sotah_water_earth'],
      look: atHeichalTile, fixed: true, shot: [[-4.6, 4, 5.6], [0, 1.1, 0], 50],
      shots: { tent: [[-4.4, 4, 4.8], [0, 1, 0], 54] },
      title: ['Water of the Kiyor and earth of the Sanctuary', 'מי הכיור ועפר המשכן'],
      subtitle: ['A new earthen vessel', 'פיילי של חרס חדשה'],
      badge: ['Half a log of water', 'חצי לוג מים'],
      narration: [
        'A Kohen takes a new earthen vessel and draws half a log of water from the Kiyor. He goes into the Heichal and turns to his right. There, in the floor, is a marble tile of one amah by one amah with a ring in it. He lifts the tile, takes earth from beneath it, and puts the earth on the water so that it can be seen.',
        'כהן מביא פיילי של חרס חדשה ונותן לתוכה חצי לוג מים מן הכיור. הוא נכנס להיכל ופונה לימינו. שם, ברצפה, קבועה טבלה של שיש, אמה על אמה, וטבעת בה. הוא מגביה את הטבלה, נוטל עפר מתחתיה ונותן על המים, כדי שייראה על פניהם.',
      ],
      sources: [
        src('bamidbar', '5:17', 'ה, יז', 'Holy water in an earthen vessel, and earth from the floor of the Mishkan.', 'מים קדושים בכלי חרס, ומן העפר אשר בקרקע המשכן.'),
        src('mSotah', '2:2', 'ב, ב', 'The vessel, the water, the tile and the ring. Rabbi Yehudah says: a quarter of a log.', 'הפיילי, המים, הטבלה והטבעת. רבי יהודה אומר: רביעית.'),
        src('sotah', '3:9–10', 'ג, ט–י', 'Something bitter, such as wormwood, is put in the water too.', 'נותנים במים גם דבר מר, כגון לענה.'),
      ],
      eras: tents(([here, hereHe]) => ({
        ...forTeaching,
        narration: [
          `A Kohen takes holy water from the Kiyor in an earthen vessel. Then he takes earth from the floor of the Mishkan and puts it on the water. The floor ${here} was bare earth. In the Heichal of the Temple he lifted a marble tile with a ring, on the right of the entrance, to reach the earth beneath it.`,
          `הכהן לוקח מים קדושים מן הכיור בכלי חרס. אחר כך הוא נוטל מן העפר שבקרקע המשכן ונותן על המים. ${hereHe} היתה הקרקע עפר. בהיכל שבמקדש הגביהו טבלה של שיש שטבעת קבועה בה, לימין הנכנס, כדי להגיע אל העפר שתחתיה.`,
        ],
      })),
    },
    {
      id: 'sotah_megillah_erased', durationSec: 19, lighting: 'midday', audioCue: 'reading',
      props: ['sotah_scroll_vessel'],
      look: atThreshold, fixed: true, shot: [[-6, 4.2, 3.4], [-0.9, 2, -0.2], 48],
      title: ['The Name is erased for peace', 'השם נמחה על המים'],
      subtitle: ['“To make peace between a man and his wife”', '״לעשות שלום בין איש לאשתו״'],
      badge: ['The scroll', 'המגילה'],
      narration: [
        'A Kohen writes the words of the oath on parchment, with the Name of Hashem as it is written. He uses plain ink, without gum or vitriol, so that it can be erased. Then he erases the writing in the water until no mark is left. The Torah forbids erasing the Name of Hashem. Here it commands it: for the sake of peace between a man and his wife, Hashem lets His Name be erased.',
        'הכהן כותב את דברי השבועה על מגילה, ובה שם ה׳ ככתבו. הוא כותב בדיו בלבד, לא בקומוס ולא בקנקנתום, כדי שהכתב יוכל להימחק. אחר כך הוא מוחה את הכתב אל המים עד שלא נשאר לו רישום. התורה אוסרת למחוק את השם. כאן היא מצווה על כך: למען השלום בין איש לאשתו, הקב״ה מניח לשמו להימחות.',
      ],
      sources: [
        src('bamidbar', '5:23', 'ה, כג', 'He writes, and erases the writing in the water.', '״וכתב... הכהן בספר ומחה אל מי המרים״.'),
        src('mSotah', '2:3–4', 'ב, ג–ד', 'What is written, on what, and with which ink.', 'מה כותבים, על מה כותבים ובאיזו דיו.'),
        forPeace,
        src('devarim', '12:3–4', 'יב, ג–ד', 'The source of the prohibition to erase the Name.', 'מקור האיסור למחוק את השם.'),
        src('sotah', '3:8, 3:10', 'ג, ח; ג, י', 'The scroll, and how it is erased. The lectern and its place are choices of the model. Its lines do not show sacred words.', 'המגילה ומחיקתה. העמוד ומקומו הם בחירה של המודל. השורות שעליו אינן מציגות מילות קודש.'),
      ],
      eras: { ...tents(() => forTeaching), bayis_rishon: forTeaching },
    },
    {
      id: 'sotah_barley_minchah', durationSec: 18, lighting: 'tamid_afternoon', audioCue: 'reading',
      props: ['sotah_barley_offering'],
      look: atLoaves, fixed: true, shot: [[1.2, 4, -8.4], [0, 2, 0.2], 46],
      // Nearer in, between the two standing trumpeters of this era.
      shots: { bayis_sheni_ezra: [[-3, 4, -4.4], [0.2, 1.9, 0.5], 56] },
      title: ['Minchas Kena’os', 'מנחת קנאות'],
      subtitle: ['Barley flour, without oil or frankincense', 'קמח שעורים, בלא שמן ובלא לבונה'],
      badge: ['The offering of the Sotah', 'מנחת הסוטה'],
      narration: [
        'Her offering is plain barley flour, without oil or frankincense. Her husband brings it in a basket of palm leaves, a Kefifah Mitzris. She drinks the water. Then the flour is moved to a holy vessel and placed on her hands. The Kohen puts his hand beneath, and they wave it. He brings it to the south-western corner of the altar, and burns a handful of it on the fire. In Rabbi Shimon’s view the offering comes before the drinking.',
        'מנחתה היא קמח שעורים, בלא שמן ובלא לבונה. הבעל מביא אותה בכפיפה מצרית, סל של כפות תמרים. האישה שותה את המים. אחר כך נותנים את הקמח לתוך כלי שרת ומניחים אותו על ידיה. הכהן מניח את ידו מתחתיה ומניף. הוא מגיש את המנחה לקרן הדרומית־מערבית של המזבח, קומץ ומקטיר. לדעת רבי שמעון המנחה קודמת להשקאה.',
      ],
      sources: [
        src('bamidbar', '5:15, 5:24–26', 'ה, טו; ה, כד–כו', 'The flour of barley, the Tenufah, the handful on the altar and the drinking.', 'קמח השעורים, התנופה, הקומץ על המזבח וההשקאה.'),
        src('mSotah', '2:1, 3:1–2', 'ב, א; ג, א–ב', 'The basket, the holy vessel, the Tenufah, the Hagashah and the handful, and the two views about the order.', 'הכפיפה, כלי השרת, התנופה, ההגשה והקמיצה, ושתי הדעות בסדר הדברים.'),
        src('bSotah', '14b', 'יד ע״ב', 'The Hagashah is at the south-western corner of the altar.', '״מגישה בקרן דרומית מערבית כנגד חודה של קרן״.'),
        src('sotah', '3:12–15', 'ג, יב–טו', 'She drinks, and then the offering is waved in the east and brought near. The scene looks at the Tenufah.', 'היא שותה, ואחר כך מניפים את המנחה במזרח ומגישים אותה. המעמד מתמקד בתנופה.'),
      ],
      eras: { ...tents(() => forTeaching), bayis_rishon: forTeaching },
    },
    {
      id: 'sotah_shalom_bayis', durationSec: 17, lighting: 'tamid_afternoon', audioCue: 'levite_song',
      props: ['sotah_blessing_peace'],
      look: atOx, fixed: true, shot: [[-6.8, 4.2, 6], [-0.7, 2.1, 0], 50],
      title: ['Peace returns to the home', 'השלום שב אל הבית'],
      subtitle: ['“She shall be cleared, and she shall bear children”', '״ונקתה ונזרעה זרע״'],
      badge: ['She is found innocent', 'נמצאה נקייה'],
      narration: [
        'If she was faithful, the water does her no harm, and it clears her before everyone. The Torah promises her a blessing: “She shall be cleared, and she shall bear children.” She goes home to her husband, and the doubt is gone. The Sages learn from this how great peace is. For the sake of peace between a man and his wife, the Name that was written in holiness was erased in the water.',
        'אם היתה נאמנה, המים אינם מזיקים לה, והם מעידים על ניקיונה לעיני הכול. התורה מבטיחה לה ברכה: ״ונקתה ונזרעה זרע״. היא שבה אל בעלה, והספק איננו. מכאן למדו חכמים כמה גדול השלום. למען השלום בין איש לאשתו נמחה על המים השם שנכתב בקדושה.',
      ],
      sources: [
        src('bamidbar', '5:28', 'ה, כח', 'The promise to a wife who is innocent.', 'ההבטחה לאישה שנמצאה נקייה.'),
        src('bSotah', '26a', 'כו ע״א', 'Rabbi Akiva says that if she had no children, she will be blessed with a child. Rabbi Yishmael explains the blessing in another way.', 'רבי עקיבא אומר: ״שאם היתה עקרה נפקדת״. רבי ישמעאל מפרש את הברכה בדרך אחרת.'),
        src('sotah', '3:16, 3:22', 'ג, טז; ג, כב', 'She is permitted to her husband. She grows strong, and her face shines.', 'היא מותרת לבעלה. ״הרי זו מתחזקת ופניה מזהירות״.'),
        forPeace,
      ],
      eras: { ...tents(() => forTeaching), bayis_rishon: forTeaching },
    },
  ],
}

// ---------------------------------------------------------------------------
// The half-shekel and the chamber of the Shekalim
// ---------------------------------------------------------------------------

const atShofaros = (site: FestivalSite): Vec3 => site.shofaros
const atPinchas = (site: FestivalSite): Vec3 => site.pinchas
const atChavitin = (site: FestivalSite): Vec3 => site.chavitin
const atWaterGate = (site: FestivalSite): Vec3 => site.waterGate

const halfShekel = src('shmos', '30:11–16', 'ל, יא–טז', 'Half a shekel from each man, rich and poor alike.', '״מחצית השקל״ מכל איש. ״העשיר לא ירבה והדל לא ימעיט״.')
const threeWithdrawals = src('mShekalim', '3:1–2', 'ג, א–ב', 'The three times, the three baskets, and what the one who enters may not wear. He is shown as a Kohen. The Mishnah does not say who he is.', 'שלושת הפרקים, שלוש הקופות, ומה אין התורם לובש. הוא מוצג ככהן. במשנה לא נתפרש מי הוא.')
const chamberPlace = src('shekalim', '2:4–5', 'ב, ד–ה', 'The shekalim were gathered in a chamber of the Mikdash, and three baskets were filled from it. Its place is not given. The open place here is a choice of the model.', 'את השקלים אספו בלשכה שבמקדש, וממנה מילאו שלוש קופות. מקומה לא נתפרש, והמקום הפתוח כאן הוא בחירה של המודל.')

const SHEKALIM: EventDraft = {
  id: 'shekalim_lishkah',
  title: ['Machatzis HaShekel · Terumas HaLishkah', 'מחצית השקל · תרומת הלשכה'],
  subtitle: ['Every Jew has the same share in the offerings', 'לכל אחד מישראל חלק שווה בקרבנות'],
  badge: ['From 1 Adar', 'מאחד באדר'],
  overview: [
    'Each year every man gives half a shekel. The rich do not give more and the poor do not give less. The coins are gathered in a chamber of the Mikdash, and three times a year baskets are filled from it. They buy the Tamid and the other offerings of the whole nation.',
    'בכל שנה נותן כל איש מחצית השקל. העשיר אינו מרבה והדל אינו ממעיט. את המטבעות אוספים בלשכה שבמקדש, ושלוש פעמים בשנה ממלאים ממנה קופות. מהן קונים את התמידים ואת שאר קרבנות הציבור.',
  ],
  notes: {
    mishkan: note('recorded', [
      'In the wilderness each man who was counted gave half a shekel. The silver was used for the sockets of the Mishkan. No chamber, tables or chests are described there. These come from the Mishnah and are shown for teaching.',
      'במדבר נתן כל העובר על הפקודים מחצית השקל, ומן הכסף יצקו את אדני המשכן. אין שם תיאור של לשכה, של שולחנות או של שופרות. אלה ידועים מן המשנה, והם מוצגים לשם לימוד.',
    ], halfShekel, src('shmos', '38:25–27', 'לח, כה–כז', 'The silver of those who were counted, and the hundred sockets.', 'כסף פקודי העדה ומאת האדנים.')),
    givon: givonStudy,
    shiloh: note('commanded', [
      'The half-shekel had already been commanded. No book tells how the coins were gathered at Shiloh. The order of the Mishnah is shown for teaching.',
      'מצוות מחצית השקל כבר ניתנה. אין בכתובים תיאור של איסוף השקלים בשילה. סדר המשנה מוצג לשם לימוד.',
    ], halfShekel),
    bayis_rishon: note('recorded', [
      'In the days of King Yehoash, Yehoyada HaKohen took a chest, made a hole in its lid and set it beside the altar, on the right. The Kohanim who guarded the threshold put into it the silver that was brought, and with it the House was repaired. The rest of the order is known from the Mishnah.',
      'בימי יהואש לקח יהוידע הכהן ארון אחד, נקב חור בדלתו ונתן אותו אצל המזבח בימין. הכהנים שומרי הסף נתנו בו את הכסף המובא, ובו תיקנו את בדק הבית. שאר הסדר ידוע מן המשנה.',
    ],
    src('melachim2', '12:10–13', 'יב, י–יג', 'The chest of Yehoyada and the repair of the House.', 'הארון שעשה יהוידע ותיקון בדק הבית.'),
    src('divrei2', '24:6–11', 'כד, ו–יא', 'The people bring the gift of Moshe with joy, and fill the chest.', 'העם מביאים בשמחה את משאת משה, עד לכלה.')),
    bayis_sheni_ezra: note('recorded', [
      'Those who returned took it on themselves to give a third of a shekel each year for the Lechem HaPanim, the Tamid and the other offerings. The Mishnah says that later the gift was made in other coins, and it was always given equally. The order of the Mishnah is shown here.',
      'שבי הגולה קיבלו עליהם לתת שלישית השקל בשנה ללחם המערכת, לתמיד ולשאר הקרבנות. במשנה נאמר שבמשך הזמן השתנה המטבע, אך יד כולם הייתה שווה. כאן מוצג הסדר שבמשנה.',
    ],
    src('nechemyah', '10:33–34', 'י, לג–לד', 'A third of a shekel each year, for the service of the House.', '״שלישית השקל בשנה לעבודת בית אלוקינו״.'),
    src('mShekalim', '2:4', 'ב, ד', 'The coins changed with time. When some wished to give a smaller coin, it was not accepted.', 'המטבעות השתנו עם הזמן. ״בקשו לשקול דינרים ולא קיבלו מהן״.')),
    bayis_sheni: note('recorded', [
      'Maseches Shekalim describes this era: the call on 1 Adar, the tables, the chamber and the thirteen chests. It also tells where the coins came from, and how those who handled them kept themselves free of every suspicion.',
      'מסכת שקלים מתארת את התקופה הזאת: ההשמעה באחד באדר, השולחנות, הלשכה ושלושה עשר השופרות. עוד היא מספרת כיצד נשמרו העוסקים בכסף מכל חשד.',
    ],
    src('mShekalim', '1:1–6:6', 'א, א – ו, ו', 'The order of the half-shekel.', 'סדר השקלים.'), threeWithdrawals),
    bayis_shlishi: note('awaited', [
      'The Mishnah says that the half-shekel is given only while the House stands. We remember it today with Parshas Shekalim. When the House is rebuilt the mitzvah returns. The order of the Mishnah is shown here.',
      'במשנה שנינו שהשקלים אינם נוהגים אלא בפני הבית. כיום אנו זוכרים את המצווה בקריאת פרשת שקלים. כשייבנה הבית תשוב המצווה לנהוג. כאן מוצג הסדר שבמשנה.',
    ],
    src('mShekalim', '8:8', 'ח, ח', 'The half-shekel and Bikkurim are given only while the House stands.', '״השקלים והביכורים אין נוהגין אלא בפני הבית״.'), offeringsReturn),
  },
  stages: [
    {
      id: 'shekalim_adar', durationSec: 16, lighting: 'tamid_morning', audioCue: 'crowd',
      props: ['shekalim_adar_proclaim'],
      look: atOx, fixed: true, shot: [[8.4, 4.4, 6.6], [-0.4, 2, 0], 50],
      title: ['The call for the half-shekel', 'משמיעים על השקלים'],
      subtitle: ['“On 1 Adar they announce the Shekalim”', '״באחד באדר משמיעין על השקלים״'],
      badge: ['1 Adar', 'א׳ באדר'],
      narration: [
        'On the first of Adar, Beis Din sends out a call to all Israel: prepare your half-shekel. The new year of the offerings begins on the first of Nissan, and from then the Tamid is bought with new coins. The call goes out a month ahead, so that every town has time.',
        'באחד באדר שולח בית דין להשמיע בכל ישראל: הכינו את מחציות השקל. שנת הקרבנות מתחילה באחד בניסן, ומאז קונים את התמיד מן התרומה החדשה. לכן משמיעים חודש קודם, כדי שלכל עיר יהיה זמן להתכונן.',
      ],
      sources: [
        src('mShekalim', '1:1', 'א, א', 'On 1 Adar they announce the Shekalim.', '״באחד באדר משמיעין על השקלים״.'),
        src('bMegillah', '29b', 'כט ע״ב', 'From 1 Nissan the offerings come from the new gift, so the call comes before it.', 'בניסן מקריבים מתרומה חדשה, ולכן מקדימים ומשמיעים באדר.'),
        halfShekel,
      ],
      eras: { ...tents(() => forTeaching), bayis_rishon: forTeaching },
    },
    {
      id: 'shekalim_tables', durationSec: 17, lighting: 'midday', audioCue: 'crowd',
      props: ['shekalim_tables_open'],
      look: atGathering, fixed: true, shot: [[8, 5.4, -6], [0, 1.6, 0.6], 52],
      shots: { tent: [[5.6, 5, -7.4], [0, 1.6, 0.6], 54] },
      title: ['The tables of the money changers', 'שולחנות השולחנים'],
      subtitle: ['First in the towns, then in the Mikdash', 'תחילה במדינה ואחר כך במקדש'],
      badge: ['15 and 25 Adar', 'ט״ו וכ״ה באדר'],
      narration: [
        'On the fifteenth of Adar money changers sit at their tables in the towns. On the twenty-fifth they sit in the Mikdash. Every man brings a half-shekel, and those who come with other coins change them here. The rich man and the poor man put down the same coin.',
        'בחמישה עשר באדר יושבים השולחנים ליד שולחנותיהם במדינה, ובעשרים וחמישה בו הם יושבים במקדש. כל איש מביא מחצית השקל, ומי שבידו מטבע אחר מחליף אותו כאן. העשיר והעני מניחים אותו מטבע.',
      ],
      sources: [
        src('mShekalim', '1:3', 'א, ג', 'The tables on 15 Adar in the towns and on 25 Adar in the Mikdash. Their place in the Mikdash is not given. The open court is a choice of the model.', '״בחמישה עשר בו שולחנות היו יושבין במדינה. בעשרים וחמישה ישבו במקדש״. מקומם במקדש לא נתפרש, והחצר הפתוחה היא בחירה של המודל.'),
        src('shekalim', '1:9', 'א, ט', 'The same order as law.', 'הסדר הזה להלכה.'),
        halfShekel,
      ],
      eras: { ...tents(() => forTeaching), bayis_rishon: forTeaching },
    },
    {
      id: 'shekalim_vault', durationSec: 18, lighting: 'midday', audioCue: 'reading',
      props: ['shekalim_vault_entry'],
      // Beside Nikanor the camera stands in the doorway of Lishkas Osei Chavitin, which opens to the north.
      look: atMeeting, fixed: true, shot: [[2.2, 4.2, 6.8], [0, 2.1, -0.2], 50],
      shots: { bayis_sheni: [[1.2, 4.2, 6.6], [0, 2.1, -0.2], 52] },
      title: ['Clean before Hashem and before Israel', 'נקיים מה׳ ומישראל'],
      subtitle: ['No pocket, no fold and no shoe', 'לא בפרגוד חפות ולא במנעל'],
      badge: ['Three times a year', 'שלושה פרקים בשנה'],
      narration: [
        'Three times a year they take from the chamber: before Pesach, before Shavuos and before Sukkos. The one who goes in wears no cloak with a fold, no shoes or sandals, no tefillin and no amulet. If he ever became rich, people might say that he took from the chamber. A person must be clear in the eyes of people, as he must be before Hashem.',
        '״בשלושה פרקים בשנה תורמין את הלשכה: בפרוס הפסח, בפרוס עצרת, בפרוס החג״. התורם אינו נכנס בפרגוד חפות, לא במנעל ולא בסנדל, לא בתפילין ולא בקמיע. אם יעשיר, שמא יאמרו: ״מתרומת הלשכה העשיר״. ״לפי שאדם צריך לצאת ידי הבריות כדרך שצריך לצאת ידי המקום״.',
      ],
      sources: [
        threeWithdrawals,
        src('bamidbar', '32:22', 'לב, כב', '“You shall be clean before Hashem and before Israel.”', '״והייתם נקיים מה׳ ומישראל״.'),
        chamberPlace,
      ],
      eras: { ...tents(() => forTeaching), bayis_rishon: forTeaching },
    },
    {
      id: 'shekalim_baskets', durationSec: 18, lighting: 'midday', audioCue: 'reading',
      props: ['shekalim_three_baskets'],
      look: atMeeting, fixed: true, shot: [[-2, 4.4, 6.4], [0, 1.4, -0.4], 46],
      shots: { bayis_sheni: [[0.8, 4.4, 6.5], [0, 1.4, -0.4], 46] },
      title: ['Alef, Beis, Gimmel', 'אלף, בית, גימל'],
      subtitle: ['“Shall I take?” “Take, take, take!”', '״אתרום?״ ״תרום, תרום, תרום!״'],
      badge: ['Three baskets of three se’ah', 'שלוש קופות של שלוש סאין'],
      narration: [
        'He fills three baskets of three se’ah each, marked Alef, Beis and Gimmel, so that they know which was filled first and use it first. He asks, “Shall I take?”, and they answer three times: “Take!” He takes on behalf of all Israel, the near and the far. After he has taken, he covers the coins that remain with leather mats, so that he will not take from the same coins again.',
        'הוא ממלא שלוש קופות של שלוש סאין כל אחת, וכתוב עליהן אלף, בית, גימל, כדי שיידעו איזו נתרמה ראשונה וישתמשו בה תחילה. הוא שואל: ״אתרום?״ והם עונים לו שלוש פעמים: ״תרום!״ הוא תורם לשם כל ישראל, הקרובים והרחוקים. אחר שתרם הוא מחפה את הנשאר בקטבלאות, יריעות של עור, כדי שלא יתרום שוב מן הדבר התרום.',
      ],
      sources: [
        src('mShekalim', '3:2–3', 'ג, ב–ג', 'The baskets and the words “Take, take, take”. Rabbi Yishmael says that the letters were Greek.', 'הקופות, האותיות ו״תרום, תרום, תרום״. רבי ישמעאל אומר: ״יוונית כתוב בהן״.'),
        src('mShekalim', '3:4', 'ג, ד', 'The leather mats, and for whom each withdrawal is made: Eretz Yisrael, the cities near it, and Bavel, Madai and the far lands.', 'הקטבלאות, ולשם מי כל תרומה: ארץ ישראל, הכרכים המוקפים לה, ובבל, מדי ומדינות הרחוקות.'),
        src('mShekalim', '4:1', 'ד, א', 'The coins buy the Tamid, the Musaf, their wine, the Omer, the two loaves and Lechem HaPanim.', 'מן התרומה לוקחים תמידים, מוספים ונסכיהם, העומר, שתי הלחם ולחם הפנים.'),
        chamberPlace,
      ],
      eras: { ...tents(() => forTeaching), bayis_rishon: forTeaching },
    },
    {
      id: 'shekalim_shofaros', durationSec: 18, lighting: 'tamid_afternoon', audioCue: 'crowd',
      props: ['shekalim_thirteen_shofaros'],
      look: atShofaros, fixed: true, shot: [[-3.4, 4.6, -10.4], [0, 1.6, 0], 54],
      title: ['The thirteen Shofaros', 'שלושה עשר שופרות'],
      subtitle: ['Narrow at the mouth and wide below', 'צרים מלמעלה ורחבים מלמטה'],
      badge: ['All year', 'כל השנה'],
      narration: [
        'Thirteen chests shaped like a shofar stand in the Mikdash. They are narrow at the mouth and wide below, so that no one can reach in. Two are for the shekalim of this year and of last year. The others are for bird offerings, young birds for an Olah, wood, frankincense and gold for the Kapores. The last six are for free gifts.',
        'שלושה עשר שופרות עומדים במקדש. הם עשויים כשופר, צרים מלמעלה ורחבים מלמטה, כדי שלא יוכלו להוציא מהם. שניים לשקלים: ״תקלין חדתין״ ו״תקלין עתיקין״. האחרים לקינין, לגוזלי עולה, לעצים, ללבונה ולזהב לכפורת, ושישה לנדבה.',
      ],
      sources: [
        src('mShekalim', '6:5', 'ו, ה', 'The thirteen chests and the words on each of them.', 'שלושה עשר השופרות ומה שכתוב על כל אחד.'),
        src('shekalim', '2:1–3', 'ב, א–ג', 'Their shape and their use. The Mishnah does not say where in the Mikdash they stood. Their place here is a choice of the model.', 'צורתם ושימושם. במשנה לא נתפרש היכן במקדש עמדו, ומקומם כאן הוא בחירה של המודל.'),
      ],
      eras: {
        ...tents(() => forTeaching),
        bayis_rishon: { ...forTeaching, more: [src('melachim2', '12:10', 'יב, י', 'One chest, with a hole in its lid, is told of in this House.', 'בבית הזה מסופר על ארון אחד שחור נקוב בדלתו.')] },
      },
    },
  ],
}

// ---------------------------------------------------------------------------
// The families who prepared the Ketores, the bread, the Chavitin and the garments
// ---------------------------------------------------------------------------

const officersOfTheMikdash = src('mShekalim', '5:1', 'ה, א', 'The officers of the Mikdash. Beis Garmu make Lechem HaPanim, Beis Avtinas make the Ketores, and Pinchas is in charge of the garments.', 'הממונים שהיו במקדש: ״בית גרמו על מעשה לחם הפנים, בית אבטינס על מעשה הקטורת... ופנחס על המלבוש״.')
const makersInDivreiHayamim = src('divrei1', '9:30–32', 'ט, ל–לב', 'Sons of the Kohanim mix the spices. Matisyah is trusted with what is made on the pan, and others prepare the bread every Shabbos.', '״ומן בני הכהנים רוקחי המרקחת לבשמים״. מתתיה ״באמונה על מעשה החביתים״, ואחרים ״על לחם המערכת להכין שבת שבת״.')
const avtinasPlace = src('bYoma', '19a', 'יט ע״א', 'The chamber of Beis Avtinas was above the Water Gate. The work is shown on the ground beside the gate, so that it can be seen.', 'לשכת בית אבטינס הייתה על גבי שער המים. המלאכה מוצגת על הקרקע אצל השער, כדי שתיראה.')
/** Beis Avtinas worked above the Water Gate. In these eras no such gate is known. */
const noAvtinas = (where: string, whereHe: string): SceneChange => ({
  ...forTeaching,
  more: [src('mYoma', '1:5', 'א, ה', `The upper chamber of Beis Avtinas is known from the Second Temple. ${where}, the place shown is a choice of the model.`, `עליית בית אבטינס ידועה מן הבית השני. ${whereHe} המקום המוצג הוא בחירה של המודל.`)],
})
const avtinasEras = {
  mishkan: noAvtinas('In the Mishkan', 'במשכן'),
  shiloh: noAvtinas('At Shiloh', 'בשילה'),
  givon: noAvtinas('At Givon', 'בגבעון'),
  bayis_rishon: noAvtinas('In the First Temple', 'בבית הראשון'),
}

const CRAFTSMEN: EventDraft = {
  id: 'sacred_craftsmen',
  title: ['The Craftsmen of the Mikdash', 'אומני הקודש'],
  subtitle: ['Ketores, bread, Chavitin and holy garments', 'קטורת, לחם, חביתין ובגדי קודש'],
  badge: ['The work behind the service', 'המלאכה שמאחורי העבודה'],
  overview: [
    'Before an offering reaches the altar, many hands prepare it. Some blend the spices of the Ketores, and some bake Lechem HaPanim. Others make the daily Chavitin of the Kohen Gadol, or look after the garments. The Mishnah keeps the names of the families who did this work.',
    'לפני שהקרבן עולה למזבח עוסקות בהכנתו ידיים רבות. יש המפטמים את סממני הקטורת ויש האופים את לחם הפנים. אחרים עושים את חביתי הכהן הגדול, או שומרים על בגדי הכהונה. במשנה נשמרו שמות המשפחות שעסקו במלאכה הזאת.',
  ],
  notes: {
    mishkan: note('recorded', [
      'The Torah commands the Ketores, Lechem HaPanim, the meal offering of the Kohen Gadol and the holy garments. Betzalel made the first Ketores, “the work of a perfumer”. The families and the chambers belong to the Second Temple, and are shown here for teaching.',
      'התורה מצווה על הקטורת, על לחם הפנים, על מנחת הכהן הגדול ועל בגדי הקודש. בצלאל עשה את הקטורת הראשונה, ״מעשה רוקח״. המשפחות והלשכות ידועות מן הבית השני, והן מוצגות כאן לשם לימוד.',
    ],
    src('shmos', '30:34–38, 37:29', 'ל, לד–לח; לז, כט', 'The Ketores, and how it was made.', 'הקטורת ועשייתה.'),
    src('vayikra', '6:13–15, 24:5–9', 'ו, יג–טו; כד, ה–ט', 'The meal offering on a pan, and Lechem HaPanim.', 'המנחה שעל המחבת ולחם הפנים.')),
    givon: givonStudy,
    shiloh: note('commanded', [
      'These commands were kept in the Mishkan at Shiloh, but no book describes how the work was done there. The order of the Mishnah is shown for teaching.',
      'הציוויים האלה נהגו במשכן שילה, אך אין בכתובים תיאור של המלאכה שם. סדר המשנה מוצג לשם לימוד.',
    ], src('shmos', '30:34–38', 'ל, לד–לח', 'The command of the Ketores.', 'ציווי הקטורת.'), src('vayikra', '24:5–9', 'כד, ה–ט', 'The command of Lechem HaPanim.', 'ציווי לחם הפנים.')),
    bayis_rishon: note('recorded', [
      'Divrei HaYamim names those who were trusted with this work: sons of the Kohanim who mixed the spices, Matisyah, who was over what is made on the pan, and those who prepared the bread every Shabbos. King Aviyah also speaks of the Ketores and of the bread on the pure table.',
      'בדברי הימים נזכרים הנאמנים על המלאכה: בני הכהנים רוקחי המרקחת, מתתיה שעל מעשה החביתים, והמכינים את לחם המערכת שבת שבת. גם המלך אביה מזכיר את קטורת הסמים ואת מערכת הלחם על השולחן הטהור.',
    ], makersInDivreiHayamim, src('divrei2', '13:11', 'יג, יא', 'The Ketores and the bread in the days of Aviyah.', 'הקטורת ומערכת הלחם בימי אביה.')),
    bayis_sheni_ezra: note('recorded', [
      'In the days of Nechemyah the people gave each year for Lechem HaPanim, and frankincense was stored in a chamber of the House. The families of the Mishnah and their chambers are shown here as Maseches Yoma and Maseches Middos describe them.',
      'בימי נחמיה נתן העם בכל שנה ללחם המערכת, והלבונה נשמרה בלשכה שבבית. המשפחות והלשכות מוצגות כאן כפי שהן מתוארות במסכת יומא ובמסכת מידות.',
    ],
    src('nechemyah', '10:33–34, 13:5, 13:9', 'י, לג–לד; יג, ה; יג, ט', 'The yearly gift for the bread, and the chamber of the frankincense.', 'הנתינה השנתית ללחם, והלשכה שבה נתנו את הלבונה.'), officersOfTheMikdash),
    bayis_sheni: note('recorded', [
      'The Mishnah names the families of this era. The Sages faulted Beis Garmu and Beis Avtinas for not teaching their skill. The families answered that they knew the House would be destroyed, and feared that a person who was not worthy would learn it and use it for idols. For this they were remembered with praise.',
      'במשנה נזכרות המשפחות של התקופה הזאת. חכמים התרעמו על בית גרמו ועל בית אבטינס שלא לימדו את אומנותם. הם השיבו שידעו שהבית עתיד ליחרב, וחששו שמא ילמד אדם שאינו הגון וישתמש בה לעבודה זרה. ועל הדבר הזה הזכירו אותם לשבח.',
    ],
    officersOfTheMikdash,
    src('mYoma', '3:11', 'ג, יא', 'Beis Garmu and Beis Avtinas did not wish to teach.', 'בית גרמו ובית אבטינס ״לא רצו ללמד״.'),
    src('bYoma', '38a', 'לח ע״א', 'Their skill, their reason and their praise.', 'אומנותם, טעמם ושבחם.')),
    bayis_shlishi: note('awaited', [
      'Yechezkel saw chambers where the Kohanim bake the meal offering and others where they put on and take off the holy garments. The Rambam writes that in the days of Mashiach the offerings return. The order of the Mishnah is shown here.',
      'יחזקאל ראה מקום שבו הכהנים אופים את המנחה, ולשכות שבהן הם לובשים ופושטים את בגדי הקודש. הרמב״ם כותב שבימי המשיח חוזרים הקרבנות. כאן מוצג הסדר שבמשנה.',
    ],
    src('yechezkel', '46:20', 'מו, כ', 'The place where the Kohanim bake the meal offering.', '״אשר יאפו את המנחה״.'),
    src('yechezkel', '42:13–14, 44:17–19', 'מב, יג–יד; מד, יז–יט', 'The chambers of the holy garments.', 'לשכות הקודש ובגדי השרת.'), offeringsReturn),
  },
  stages: [
    {
      id: 'crafts_spices', durationSec: 18, lighting: 'tamid_morning', audioCue: 'reading',
      props: ['crafts_pitum_spices'],
      look: atWaterGate, fixed: true, shot: [[3.8, 4.4, 4.4], [-0.1, 1.8, -0.3], 56],
      title: ['The eleven spices', 'אחד עשר סממנים'],
      subtitle: ['368 maneh for a year', 'שלוש מאות שישים ושמונה מנה לשנה'],
      badge: ['Beis Avtinas', 'בית אבטינס'],
      narration: [
        'Beis Avtinas weigh eleven spices for the Ketores, among them balm, onycha, galbanum and frankincense. The amount for a year is 368 maneh. There is one maneh for each of the 365 days of the solar year, half in the morning and half in the afternoon. From the other three the Kohen Gadol fills his hands on Yom Kippur.',
        'בית אבטינס שוקלים אחד עשר סממנים לקטורת, ובהם הצרי, הציפורן, החלבנה והלבונה. ״פיטום הקטורת שלוש מאות שישים ושמונה מנה״. שלוש מאות שישים וחמישה כמניין ימות החמה, מנה לכל יום, פרס בשחרית ופרס בין הערביים. ומשלושת המנים היתרים ממלא הכהן הגדול את חופניו ביום הכיפורים.',
      ],
      sources: [
        src('bKerisos', '6a', 'ו ע״א', 'The spices, their weights, and the 368 maneh.', 'הסממנים, משקלם, ושלוש מאות שישים ושמונה המנים.'),
        src('shmos', '30:34', 'ל, לד', 'The spices that the Torah names.', 'הסממנים המפורשים בתורה.'),
        src('mYoma', '3:11', 'ג, יא', 'Beis Avtinas and the making of the Ketores.', 'בית אבטינס ומעשה הקטורת.'),
        avtinasPlace,
      ],
      eras: avtinasEras,
    },
    {
      id: 'crafts_mortar', durationSec: 18, lighting: 'tamid_morning', audioCue: 'mortar_rhythm',
      props: ['crafts_mortar_hadek'],
      look: atWaterGate, fixed: true, shot: [[2.8, 4, 4.4], [0.1, 1.9, -0.2], 50],
      title: ['“Grind it well”', '״הדק היטב״'],
      subtitle: ['The voice is good for the spices', 'הקול יפה לבשמים'],
      badge: ['The bronze mortar', 'המכתשת של נחושת'],
      narration: [
        'The spices are pounded in a mortar of bronze. As one man grinds, another calls out in time with him: “Grind it well, well grind it,” because the voice is good for the spices. Beis Avtinas also add an herb called ma’aleh ashan, “that raises smoke”. With it the smoke of the Ketores goes up straight as a rod.',
        'את הסממנים כותשים במכתשת של נחושת. ״כשהוא שוחק אומר: הדק היטב, היטב הדק, מפני שהקול יפה לבשמים״. בית אבטינס נותנים בקטורת גם עשב ששמו ״מעלה עשן״. בזכותו העשן ״מתמר ועולה כמקל״, ואינו מתפזר לכאן ולכאן.',
      ],
      sources: [
        src('bKerisos', '6b', 'ו ע״ב', 'The words said while grinding, and their reason.', 'המילים שאומרים בשעת השחיקה, וטעמן.'),
        src('bYoma', '38a', 'לח ע״א', 'The herb of Beis Avtinas, and the smoke that rises like a rod.', 'מעלה עשן של בית אבטינס, והעשן המתמר ועולה כמקל.'),
        src('bArachin', '10b', 'י ע״ב', 'The bronze mortar of the Mikdash was from the days of Moshe.', '״מכתשת היתה במקדש, של נחושת היתה, ומימות משה היתה״.'),
        avtinasPlace,
      ],
      eras: avtinasEras,
    },
    {
      id: 'crafts_garmu', durationSec: 18, lighting: 'tamid_afternoon', audioCue: 'night_fire',
      props: ['crafts_garmu_molds'],
      look: atWoodStore, fixed: true, shot: [[-3.4, 4.6, 7.8], [0.9, 1.7, -0.3], 50],
      title: ['The bread of Beis Garmu', 'לחם הפנים של בית גרמו'],
      subtitle: ['Twelve loaves and three molds', 'שתים עשרה חלות ושלושה דפוסים'],
      badge: ['Friday', 'ערב שבת'],
      narration: [
        'On Friday Beis Garmu bake the twelve loaves of Lechem HaPanim. Each loaf has raised sides, like a box without a lid, or, in another view, like a rocking boat. To keep this shape they use three molds: one for the dough, one in the oven, and one of gold for the bread when it comes out. Others could bake it, but only Beis Garmu knew how to take it from the oven whole.',
        'בערב שבת אופים בית גרמו את שתים עשרה חלות לחם הפנים. לכל חלה דפנות זקופות, ״כמין תיבה פרוצה״, ולדעה אחרת ״כמין ספינה רוקדת״. כדי לשמור על צורתה יש שלושה דפוסים: אחד לבצק, אחד בתנור, ואחד של זהב ללחם כשרודים אותו. אחרים ידעו לאפות כמותם, אך לא ידעו לרדות כמותם.',
      ],
      sources: [
        src('mMenachos', '11:1–2', 'יא, א–ב', 'The kneading, the shaping in a mold and the baking. Views differ on whether the work is done inside the Azarah.', 'הלישה, העריכה בדפוס והאפייה. נחלקו אם המלאכה נעשית בתוך העזרה.'),
        src('bMenachos', '94a–b', 'צד ע״א–ע״ב', 'The three molds, and the two views about the shape.', 'שלושת הדפוסים, ושתי הדעות בצורת הלחם.'),
        src('bYoma', '38a', 'לח ע״א', 'Beis Garmu and the craftsmen from Alexandria.', 'בית גרמו והאומנים שהביאו מאלכסנדריה.'),
        src('mMiddos', '1:6', 'א, ו', 'The chamber of those who make the bread was in Beis HaMoked. The open place here is a choice of the model.', 'לשכת עושי לחם הפנים הייתה בבית המוקד. המקום הפתוח כאן הוא בחירה של המודל.'),
      ],
      eras: { ...tents(() => forTeaching), bayis_rishon: { more: [makersInDivreiHayamim] } },
    },
    {
      id: 'crafts_chavitin', durationSec: 18, lighting: 'tamid_morning', audioCue: 'night_fire',
      props: ['crafts_chavitin_griddle'],
      // In Herod’s House the camera is inside the chamber and looks over the cook to the hearth on the south.
      look: atChavitin, fixed: true, shot: [[-4.4, 4.6, 5.6], [-0.2, 1.9, 0.7], 50],
      shots: { bayis_sheni: [[1.5, 6.2, -1.7], [-0.5, 1.7, 6], 60] },
      title: ['The Chavitin of the Kohen Gadol', 'חביתי כהן גדול'],
      subtitle: ['Lishkas Osei Chavitin', 'לשכת עושי חביתין'],
      badge: ['Every day', 'בכל יום'],
      narration: [
        'Every day the Kohen Gadol brings a meal offering of his own: an issaron of fine flour with three log of oil. It is made into twelve cakes. The dough is scalded in boiling water, baked a little, and then fried on a flat pan, the Machavas. Half is offered with the morning Tamid and half with the Tamid of the afternoon.',
        'בכל יום מביא הכהן הגדול מנחה משלו: עישרון סולת ושלושה לוגין שמן. עושים ממנה שתים עשרה חלות. חולטים את הבצק ברותחים, אופים אותו מעט, ואחר כך מטגנים על המחבת. מחציתה קרבה עם תמיד של שחר, ומחציתה עם תמיד של בין הערביים.',
      ],
      sources: [
        src('vayikra', '6:13–15', 'ו, יג–טו', '“On a pan it shall be made with oil... half in the morning and half in the evening.”', '״על מחבת בשמן תעשה... מחציתה בבקר ומחציתה בערב״.'),
        src('bMenachos', '50b', 'נ ע״ב', 'A whole issaron is brought and divided, and how the cakes are baked and fried.', 'מביא עישרון שלם וחוצהו, וסדר האפייה והטיגון.'),
        src('temidin', '3:18–22', 'ג, יח–כב', 'The Chavitin of every day.', 'החביתין שבכל יום.'),
        src('mMiddos', '1:4', 'א, ד', 'The chamber stood beside Sha’ar Nikanor.', 'שתי לשכות לשער ניקנור, ואחת מהן ״לשכת עושי חביתין״.'),
      ],
      eras: {
        ...tents(() => ({ subtitle: ['Minchas Kohen Mashiach', 'מנחת כהן משיח'] })),
        bayis_rishon: { subtitle: ['“Over what is made on the pan”', '״על מעשה החביתים״'], more: [makersInDivreiHayamim] },
        bayis_shlishi: { subtitle: ['Beside the eastern gate', 'אצל שער המזרח'] },
      },
    },
    {
      id: 'crafts_pinchas', durationSec: 17, lighting: 'tamid_morning', audioCue: 'reading',
      props: ['crafts_pinchas_garments'],
      // The chamber opens to the south, and the camera looks in through its doorway.
      look: atPinchas, fixed: true, shot: [[-0.3, 4.4, 5.3], [0, 2, -1.6], 56],
      title: ['The keeper of the garments', 'פנחס המלביש'],
      subtitle: ['Ninety-six places for the holy garments', 'תשעים ושישה חלונות לבגדי הקודש'],
      badge: ['Before the service', 'לפני העבודה'],
      narration: [
        'Pinchas is in charge of the garments of the Kohanim. There are ninety-six places for them, four for each of the twenty-four watches: one each for tunics, trousers, belts and hats. The name of the garment is written on each, and they are closed until the week of that watch. The golden garments of the Kohen Gadol are shown in a chest of their own.',
        'פנחס ממונה על בגדי הכהונה. תשעים ושישה חלונות לבגדים, ארבעה לכל אחד מעשרים וארבעה המשמרות: לכתנות, למכנסיים, לאבנטים ולמגבעות. שם הבגד כתוב על כל חלון, והם סגורים עד השבוע של אותו משמר. בגדי הזהב של הכהן הגדול מוצגים בתיבה משלהם.',
      ],
      sources: [
        src('mMiddos', '1:4', 'א, ד', 'Lishkas Pinchas HaMalbish, beside Sha’ar Nikanor.', '״לשכת פנחס המלביש״, אצל שער ניקנור.'),
        src('keilim', '8:8–10', 'ח, ח–י', 'The ninety-six places. The chest of cedar and gold is a choice of the model.', 'תשעים ושישה החלונות. תיבת הארז והזהב היא בחירה של המודל.'),
        src('mTamid', '5:3', 'ה, ג', 'The places for the garments, with the name of the garment on each.', '״וחלונות היו שם, וכתוב עליהם תשמישי הכלים״.'),
        officersOfTheMikdash,
      ],
      eras: { ...tents(() => forTeaching), bayis_rishon: forTeaching },
    },
  ],
}

// ---------------------------------------------------------------------------
// The induction of a new Kohen Gadol
// ---------------------------------------------------------------------------

const oilHidden = src('bYoma', '52b', 'נב ע״ב', 'King Yoshiyahu hid the Aron, and with it the flask of Shemen HaMishchah.', 'משנגנז הארון נגנזה עמו צלוחית של שמן המשחה. ״ומי גנזו? יאשיהו״.')
const byGarments = src('mHorayos', '3:4', 'ג, ד', 'A Kohen Gadol who is anointed with Shemen HaMishchah, and one who is inducted by the number of his garments.', '״משוח בשמן המשחה״ ו״מרובה בגדים״.')
const eightGarments = src('shmos', '28:4–43', 'כח, ד–מג', 'The eight garments.', 'שמונת הבגדים.')
const ownOffering = src('vayikra', '6:13–16', 'ו, יג–טז', 'The offering on the day of his induction, a tenth of an eifah of fine flour, all of it burned.', '״ביום המשח אותו עשירית האיפה סולת״. ״כליל תהיה לא תאכל״.')
const firstInduction = src('vayikra', '8:1–36', 'ח, א–לו', 'Moshe dresses and anoints Aharon, and offers the bull and the two rams.', 'משה מלביש את אהרן, מושח אותו ומקריב את הפר ואת שני האילים.')

/** The oil had been hidden before the Second Temple was built. */
const inductedByGarments: SceneChange = {
  title: ['Seven days in the eight garments', 'שבעה ימים בשמונה בגדים'],
  subtitle: ['Merubeh Begadim', 'מרובה בגדים'],
  badge: ['Seven days', 'שבעת ימים'],
  narration: [
    'In this House there is no Shemen HaMishchah. King Yoshiyahu hid it with the Aron before the first destruction. Here the new Kohen Gadol is inducted by his garments alone. For seven days he puts on the eight garments, and so he is called Merubeh Begadim, “one with many garments”. The Mishnah finds only one difference between him and one who was anointed: the bull that is brought for a mistaken ruling.',
    'בבית הזה אין שמן המשחה. יאשיהו המלך גנז אותו עם הארון לפני חורבן הבית הראשון. כאן מתחנך הכהן הגדול בבגדים בלבד. שבעה ימים הוא לובש את שמונת הבגדים, ולכן הוא נקרא ״מרובה בגדים״. ״אין בין כהן המשוח בשמן המשחה למרובה בגדים אלא פר הבא על כל המצוות״.',
  ],
  sources: [
    byGarments,
    oilHidden,
    src('shmos', '29:29–30', 'כט, כט–ל', '“Seven days shall the Kohen who follows him wear them.”', '״שבעת ימים ילבשם הכהן תחתיו מבניו״.'),
    src('keilim', '1:8, 4:13', 'א, ח; ד, יג', 'In the Second Temple he was inducted by wearing the garments.', 'בבית שני נתחנך הכהן הגדול בלבישת הבגדים.'),
  ],
}

const KOHEN_GADOL: EventDraft = {
  id: 'kohen_gadol_investiture',
  title: ['A New Kohen Gadol', 'חינוך כהן גדול'],
  subtitle: ['Seven days of induction', 'שבעת ימי החינוך'],
  badge: ['When a Kohen Gadol is appointed', 'כשמתמנה כהן גדול'],
  overview: [
    'When a Kohen Gadol dies, another takes his place. He puts on the eight garments for seven days and brings a meal offering of his own. While there was Shemen HaMishchah, he was anointed with it too. Once the oil had been hidden, the garments alone inducted him.',
    'כשכהן גדול מת, אחר מתמנה תחתיו. הוא לובש את שמונת הבגדים שבעה ימים ומביא מנחה משלו. כל זמן שהיה שמן המשחה, היו גם מושחים אותו. משנגנז השמן נתחנך הכהן הגדול בבגדים בלבד.',
  ],
  notes: {
    mishkan: note('recorded', [
      'Moshe dressed Aharon, poured Shemen HaMishchah on his head, and served for seven days. On the eighth day Aharon served and blessed the people. Before Aharon died, Moshe took off his garments and put them on Elazar his son.',
      'משה הלביש את אהרן, יצק משמן המשחה על ראשו, ושימש שבעה ימים. ביום השמיני עבד אהרן ובירך את העם. לפני פטירתו של אהרן הפשיט משה את בגדיו והלביש אותם את אלעזר בנו.',
    ], firstInduction, src('bamidbar', '20:25–28', 'כ, כה–כח', 'The garments pass from Aharon to Elazar.', 'הבגדים עוברים מאהרן לאלעזר.')),
    givon: givonStudy,
    shiloh: note('commanded', [
      'A prophet reminded Eli at Shiloh that Hashem had chosen his fathers to go up to the altar, burn the Ketores and wear the Ephod. No book describes how a Kohen Gadol was inducted there. The order of the Torah is shown.',
      'בשילה הזכיר איש האלוקים לעלי שה׳ בחר בבית אביו לעלות על המזבח, להקטיר קטורת ולשאת אפוד. אין בכתובים תיאור של חינוך כהן גדול שם. כאן מוצג הסדר שבתורה.',
    ], src('shmuel1', '2:27–28', 'ב, כז–כח', 'The words to Eli.', 'הדברים שנאמרו לעלי.'), src('vayikra', '21:10', 'כא, י', 'The Kohen Gadol is anointed and wears the garments.', '״אשר יוצק על ראשו שמן המשחה ומלא את ידו ללבש את הבגדים״.')),
    bayis_rishon: note('recorded', [
      'When Shlomo was made king, Tzadok was anointed as Kohen. The Shemen HaMishchah that Moshe made was used in this House, until King Yoshiyahu hid it with the Aron. After that a Kohen Gadol was inducted by his garments alone.',
      'כשהומלך שלמה נמשח צדוק לכהן. בבית הזה השתמשו בשמן המשחה שעשה משה, עד שגנז אותו יאשיהו המלך עם הארון. מאז נתחנכו הכהנים הגדולים בבגדים בלבד.',
    ], src('divrei1', '29:22', 'כט, כב', 'Shlomo is anointed king, and Tzadok is anointed as Kohen.', '״וימשחו לה׳ לנגיד ולצדוק לכהן״.'), oilHidden),
    bayis_sheni_ezra: note('recorded', [
      'Yehoshua ben Yehotzadak was the first Kohen Gadol of this House. Zecharyah saw him in a vision, dressed in clean garments with a pure turban on his head. There was no Shemen HaMishchah, so a Kohen Gadol was inducted by seven days in the eight garments.',
      'יהושע בן יהוצדק היה הכהן הגדול הראשון בבית הזה. זכריה ראה אותו במראה הנבואה, לבוש בגדים נקיים וצניף טהור על ראשו. לא היה שמן המשחה, ולכן נתחנך הכהן הגדול בלבישת שמונת הבגדים שבעה ימים.',
    ], src('zecharyah', '3:1–5', 'ג, א–ה', 'Yehoshua the Kohen Gadol is dressed.', '״וישימו הצניף הטהור על ראשו וילבשהו בגדים״.'), oilHidden, byGarments),
    bayis_sheni: note('recorded', [
      'The Mishnah speaks of two kinds of Kohen Gadol: one who was anointed, and Merubeh Begadim, who was inducted by his garments. All who served in this House were of the second kind, because Shemen HaMishchah had been hidden in the days of Yoshiyahu.',
      'במשנה נזכרים ״משוח בשמן המשחה״ ו״מרובה בגדים״, שנתחנך בבגדיו. כל הכהנים הגדולים של הבית הזה היו מרובי בגדים, כי שמן המשחה נגנז כבר בימי יאשיהו.',
    ], byGarments, oilHidden),
    bayis_shlishi: note('awaited', [
      'The Gemara says that all the Shemen HaMishchah that Moshe made remains whole for the time to come. Then a Kohen Gadol will be anointed again, as in the days of Aharon.',
      'בגמרא נאמר על שמן המשחה שעשה משה: ״וכולו קיים לעתיד לבוא״. אז יימשח הכהן הגדול שוב, כבימי אהרן.',
    ], src('bHorayos', '11b', 'יא ע״ב', 'All of the oil remains for the time to come.', '״וכולו קיים לעתיד לבוא, שנאמר: זה לי לדורותיכם״.'), offeringsReturn),
  },
  stages: [
    {
      id: 'kg_vestments', durationSec: 17, lighting: 'tamid_morning', audioCue: 'reading',
      props: ['kg_vestments_pinchas'],
      look: atPinchas, fixed: true, shot: [[0.3, 4.2, 5.3], [0, 2.2, -1.2], 54],
      title: ['The eight garments', 'שמונת הבגדים'],
      subtitle: ['“For honor and for splendor”', '״לכבוד ולתפארת״'],
      badge: ['The first day', 'היום הראשון'],
      narration: [
        'The new Kohen Gadol puts on the garments of gold. An ordinary Kohen wears four: a tunic, trousers, a belt and a hat. The Kohen Gadol adds the Me’il with its bells, the Ephod, the Choshen with its twelve stones, and the golden Tzitz on his forehead. The names of the tribes are over his heart when he comes before Hashem.',
        'הכהן הגדול החדש לובש את בגדי הזהב. כהן הדיוט לובש ארבעה: כתונת, מכנסיים, אבנט ומגבעת. הכהן הגדול לובש מצנפת על ראשו, ומוסיף את המעיל ופעמוניו, את האפוד, את החושן ושתים עשרה אבניו, ואת ציץ הזהב על מצחו. שמות השבטים על ליבו בבואו לפני ה׳.',
      ],
      sources: [
        eightGarments,
        src('mYoma', '7:5', 'ז, ה', 'Four garments for an ordinary Kohen and eight for the Kohen Gadol.', '״כהן גדול משמש בשמונה כלים, וההדיוט בארבעה״.'),
        src('mMiddos', '1:4', 'א, ד', 'Lishkas Pinchas HaMalbish is the chamber of the garments. That he dresses there is a choice of the model.', 'לשכת פנחס המלביש היא לשכת הבגדים. לבישתו שם היא בחירה של המודל.'),
      ],
    },
    {
      id: 'kg_anointing', durationSec: 18, lighting: 'midday', audioCue: 'reading',
      props: ['kg_anointing_or_merubeh'],
      look: atLoaves, fixed: true, shot: [[-1.2, 3.8, 8.2], [0, 2.1, 0], 46],
      // Nearer in, between the two standing trumpeters of this era.
      shots: { bayis_sheni_ezra: [[-3, 3.8, 4.4], [0.2, 2, 0], 54] },
      title: ['Shemen HaMishchah', 'שמן המשחה'],
      subtitle: ['Oil on his head and between his eyelids', 'שמן על ראשו ובין ריסי עיניו'],
      badge: ['Seven days', 'שבעת ימים'],
      narration: [
        'Shemen HaMishchah is poured on his head. Then oil is placed between his eyelids, and the two are joined in a shape like the Greek letter chi. He is anointed and wears the eight garments for seven days. This oil was made once, by Moshe, and no one may make another like it.',
        'יוצקים משמן המשחה על ראשו. אחר כך נותנים לו שמן בין ריסי עיניו, ומושכים ומחברים ביניהם ״כמין כי יוונית״. שבעה ימים מושחים אותו והוא לובש את שמונת הבגדים. את השמן הזה עשה משה פעם אחת, ואסור לעשות כמתכונתו.',
      ],
      sources: [
        src('bKerisos', '5b', 'ה ע״ב', 'The shape of the anointing, and the two views about which comes first.', 'צורת המשיחה, והדעות מה קודם למה.'),
        src('bHorayos', '12a', 'יב ע״א', 'The oil on the head and between the eyelids.', 'השמן שעל הראש ושבין ריסי העיניים.'),
        src('shmos', '30:22–33', 'ל, כב–לג', 'The making of the oil, and the prohibition to make another like it.', 'מעשה השמן, ואיסור עשייתו במתכונתו.'),
        src('keilim', '4:12–13', 'ד, יב–יג', 'Anointing and wearing the garments, seven days each.', 'המשיחה ולבישת הבגדים, שבעה ימים.'),
      ],
      eras: {
        mishkan: { more: [src('vayikra', '8:12', 'ח, יב', 'Moshe pours the oil on the head of Aharon.', '״ויצק משמן המשחה על ראש אהרן״.')] },
        bayis_rishon: { more: [oilHidden] },
        bayis_sheni_ezra: inductedByGarments,
        bayis_sheni: inductedByGarments,
        bayis_shlishi: {
          narration: [
            'The Shemen HaMishchah that Moshe made was hidden in the days of King Yoshiyahu. The Gemara says that all of it remains for the time to come. Then it will be poured again on the head of the Kohen Gadol and placed between his eyelids, in a shape like the Greek letter chi, and he will wear the eight garments for seven days.',
            'שמן המשחה שעשה משה נגנז בימי יאשיהו המלך. בגמרא נאמר שכולו קיים לעתיד לבוא. אז ישובו ויצקו אותו על ראש הכהן הגדול וייתנו ממנו בין ריסי עיניו, ״כמין כי יוונית״, והוא ילבש את שמונת הבגדים שבעה ימים.',
          ],
          more: [oilHidden, src('bHorayos', '11b', 'יא ע״ב', 'All of the oil remains for the time to come.', '״וכולו קיים לעתיד לבוא״.')],
        },
      },
    },
    {
      id: 'kg_chinuch', durationSec: 17, lighting: 'midday', audioCue: 'night_fire',
      props: ['kg_minchas_chinuch'],
      look: atBasket, fixed: true, shot: [[-6.8, 4.2, -3.6], [-0.7, 2, -0.2], 48],
      title: ['Minchas Chinuch', 'מנחת חינוך'],
      subtitle: ['“It shall be wholly burned”', '״כליל תהיה לא תאכל״'],
      badge: ['His first service', 'תחילת עבודתו'],
      narration: [
        'Every Kohen brings a meal offering on the first day that he serves: a tenth of an eifah of fine flour. The Kohen Gadol brings one when he is inducted, and from then on he brings Chavitin every day. It is brought to the south-western corner of the altar. No one eats of the meal offering of a Kohen. All of it is burned for Hashem.',
        'כל כהן מביא מנחה ביום הראשון לעבודתו: עשירית האיפה סולת. הכהן הגדול מביא אותה כשהוא מתחנך, ומאז הוא מביא חביתין בכל יום. מגישים את המנחה לקרן הדרומית־מערבית של המזבח. ממנחת כהן אין אוכלים, וכולה עולה כליל לה׳.',
      ],
      sources: [
        ownOffering,
        src('mMenachos', '4:5', 'ד, ה', 'The daily meal offering of the Kohen Gadol, and what is done if he dies and another is appointed.', 'חביתי כהן גדול בכל יום, ומה עושים אם מת ומינו אחר תחתיו.'),
        src('mMenachos', '5:5', 'ה, ה', 'The meal offering of Kohanim and of the anointed Kohen is brought near to the altar.', 'מנחת כהנים ומנחת כהן משיח טעונות הגשה.'),
        src('keilim', '5:16', 'ה, טז', 'The offering on the first day of service, for an ordinary Kohen and for the Kohen Gadol.', 'מנחת החינוך של כהן הדיוט ושל כהן גדול.'),
      ],
    },
    {
      id: 'kg_blessing', durationSec: 18, lighting: 'tamid_afternoon', audioCue: 'trumpets',
      props: ['kg_par_miluim_blessing'],
      look: atBlessing, fixed: true, shot: [[11, 4.6, 5.4], [0, 2.2, 0], 50],
      title: ['The new Kohen Gadol blesses Israel', 'הכהן הגדול החדש מברך את ישראל'],
      subtitle: ['“To bless His people Israel with love”', '״לברך את עמו ישראל באהבה״'],
      badge: ['Birkas Kohanim', 'ברכת כהנים'],
      narration: [
        'The Kohen Gadol stands with his brothers and blesses the people. The other Kohanim raise their hands above their heads, and he raises his no higher than the Tzitz. A bull north of the altar recalls the Miluim, the seven days in which Moshe offered a bull and two rams to induct Aharon and his sons. It is shown for teaching. What each new Kohen Gadol brings is the meal offering.',
        'הכהן הגדול עומד עם אחיו ומברך את העם. שאר הכהנים מגביהים את ידיהם למעלה מראשיהם, והוא אינו מגביה את ידיו למעלה מן הציץ. הפר שמצפון למזבח מזכיר את המילואים, שבעת הימים שבהם הקריב משה פר ושני אילים לחנך את אהרן ואת בניו. הוא מוצג לשם לימוד. מה שמביא כל כהן גדול חדש הוא מנחת החינוך.',
      ],
      sources: [
        src('bamidbar', '6:22–27', 'ו, כב–כז', 'The words of the blessing.', 'נוסח הברכה.'),
        src('mSotah', '7:6', 'ז, ו', 'How high the Kohanim and the Kohen Gadol raise their hands. Rabbi Yehudah says that he too raises them above the Tzitz.', 'עד היכן מגביהים את הידיים. רבי יהודה אומר: ״אף כהן גדול מגביה את ידיו למעלה מן הציץ״.'),
        firstInduction,
        src('shmos', '29:1–37', 'כט, א–לז', 'The command of the Miluim.', 'ציווי המילואים.'),
      ],
      eras: {
        mishkan: {
          narration: [
            'For seven days Moshe offers the bull and the two rams of the Miluim, to induct Aharon and his sons. On the eighth day Aharon serves for the first time. He raises his hands toward the people and blesses them. Fire comes out from before Hashem onto the altar, and all the people see it, sing and fall on their faces.',
            'שבעה ימים מקריב משה את הפר ואת שני אילי המילואים, לחנך את אהרן ואת בניו. ביום השמיני עובד אהרן בפעם הראשונה. הוא נושא את ידיו אל העם ומברכם. אש יוצאת מלפני ה׳ על המזבח, וכל העם רואים, מרננים ונופלים על פניהם.',
          ],
          more: [src('vayikra', '9:22–24', 'ט, כב–כד', 'Aharon blesses the people, and the fire comes down.', 'אהרן מברך את העם, והאש יוצאת מלפני ה׳.')],
        },
        bayis_sheni_ezra: { more: [src('bMenachos', '45a', 'מה ע״א', 'In the days of Ezra they offered Miluim, as in the days of Moshe, for the new altar.', '״מילואים הקריבו בימי עזרא, כדרך שהקריבו בימי משה״.')] },
        bayis_shlishi: { more: [src('yechezkel', '43:25–27', 'מג, כה–כז', 'Seven days of offerings will induct the altar, and from the eighth day the Kohanim serve.', 'שבעת ימים יחנכו את המזבח, ומן היום השמיני יעבדו הכהנים.')] },
      },
    },
  ],
}

// ---------------------------------------------------------------------------
// The court that examines the Kohanim, and the question before the Urim VeTumim
// ---------------------------------------------------------------------------

const courtOfLineage = src('mMiddos', '5:4', 'ה, ד', 'The Great Sanhedrin sat in Lishkas HaGazis and judged the Kehunah: who wears black and leaves, who wears white and serves, and the festive day for all.', 'בלשכת הגזית ישבה סנהדרי גדולה ודנה את הכהונה: מי לובש שחורים ויוצא, מי לובש לבנים ומשמש, ויום הטוב שעשו.')
const whoMayAsk = src('mYoma', '7:5', 'ז, ה', 'They ask only for a king, for Beis Din and for one whom the community needs.', '״ואין נשאלין אלא למלך, ולבית דין, ולמי שהציבור צריך בו״.')
const howTheyAsk = src('bYoma', '73a', 'עג ע״א', 'The one who asks faces the Kohen Gadol, who faces the Shechinah. The question is asked quietly, and one matter at a time.', '״השואל פניו כלפי נשאל, והנשאל פניו כלפי שכינה״. אין שואלים בקול, ואין שואלים שני דברים כאחד.')
const inTheSecondHouse = src('keilim', '10:10', 'י, י', 'In the Second Temple they made Urim VeTumim to complete the eight garments, but did not ask by them, because the holy spirit was not there.', 'עשו בבית שני אורים ותומים כדי להשלים שמונה בגדים, ולא היו נשאלים בהם, מפני שלא הייתה שם רוח הקודש.')
const alphabetOnTheStones = src('bYoma', '73b', 'עג ע״ב', 'The names of the Avos and “Shivtei Yeshurun” complete the letters. Rabbi Yochanan says that the letters stood out, and Reish Lakish says that they joined together.', 'שמות האבות ו״שבטי ישורון״ משלימים את האותיות. רבי יוחנן אומר: ״בולטות״, וריש לקיש אומר: ״מצטרפות״.')

/** Urim VeTumim did not answer in the Second Temple. */
const noQuestion: SceneChange = {
  title: ['No question is asked', 'אין שואלים'],
  subtitle: ['One of the five things that were missing', 'אחד מחמישה דברים שחסרו'],
  badge: ['Shown for teaching', 'לשם לימוד'],
  narration: [
    'In this House the Urim VeTumim do not answer. The Gemara counts them among the five things that the First Temple had and the Second did not. The Kohen Gadol wears the Choshen so that his eight garments are complete, but no one asks by it. The scene shows for teaching how it was done before. A king or a leader asks quietly, one matter at a time, and the Kohen Gadol faces the Shechinah.',
    'בבית הזה אין האורים והתומים משיבים. בגמרא הם נמנים בין חמישה דברים שהיו במקדש ראשון וחסרו במקדש שני. הכהן הגדול לובש את החושן כדי להשלים שמונה בגדים, אך אין שואלים בו. המעמד מראה לשם לימוד כיצד נעשה הדבר קודם לכן: מלך או מנהיג שואל בלחש, דבר אחד בכל פעם, והכהן הגדול פניו כלפי שכינה.',
  ],
  sources: [fiveThings, inTheSecondHouse, whoMayAsk, howTheyAsk],
}
const noAnswer: SceneChange = {
  title: ['The stones of the Choshen', 'אבני החושן'],
  subtitle: ['Twelve tribes over his heart', 'שנים עשר שבטים על ליבו'],
  badge: ['Shown for teaching', 'לשם לימוד'],
  narration: [
    'The twelve stones of the Choshen carry the names of the tribes. With the names of Avraham, Yitzchak and Yaakov and the words “Shivtei Yeshurun”, they hold all twenty-two letters. In the First Temple and before it, letters stood out in answer to a question, and the Kohen Gadol read them with the holy spirit. In this House the stones are worn, but they give no answer.',
    'על שתים עשרה אבני החושן חקוקים שמות השבטים. עם שמות אברהם, יצחק ויעקב והמילים ״שבטי ישורון״ יש בהן כל עשרים ושתיים האותיות. בבית הראשון ולפניו היו אותיות בולטות כתשובה לשאלה, והכהן הגדול קרא אותן ברוח הקודש. בבית הזה לובשים את האבנים, אך הן אינן משיבות.',
  ],
  sources: [
    fiveThings,
    inTheSecondHouse,
    alphabetOnTheStones,
    src('keilim', '9:7', 'ט, ז', 'The names on the stones. The Rambam writes “Shivtei Kah” in place of “Shivtei Yeshurun”.', 'השמות שעל האבנים. הרמב״ם כותב ״שבטי י־ה״ במקום ״שבטי ישורון״.'),
  ],
}

const SANHEDRIN_URIM: EventDraft = {
  id: 'sanhedrin_urim',
  title: ['The Sanhedrin and the Urim VeTumim', 'הסנהדרין והאורים והתומים'],
  subtitle: ['Who may serve, and how Israel asks', 'מי ראוי לשרת, וכיצד ישראל שואלים'],
  badge: ['Judgment and guidance', 'משפט והכוונה'],
  overview: [
    'The Great Sanhedrin examines the lineage of every Kohen before he serves, and a day on which no fault is found is a day of joy. Until the end of the First Temple, the Urim VeTumim gave the nation an answer in its great decisions. In the Second Temple the Choshen was worn, but it did not answer.',
    'הסנהדרין הגדולה בודקת את ייחוסו של כל כהן לפני שהוא משרת, ויום שלא נמצא בו פסול הוא יום של שמחה. בימי המשכן והבית הראשון ענו האורים והתומים לעם בהכרעות הגדולות. בבית השני לבשו את החושן, אך הוא לא השיב.',
  ],
  notes: {
    mishkan: note('recorded', [
      'Hashem told Moshe to gather seventy elders at Ohel Moed, and with Moshe they were seventy-one. Of Yehoshua it was said that he would stand before Elazar HaKohen, who would ask for him by the judgment of the Urim. The court of lineage is known from the Mishnah, and is shown for teaching.',
      'ה׳ ציווה את משה לאסוף שבעים זקנים אל אוהל מועד, ומשה על גביהם הרי שבעים ואחד. על יהושע נאמר: ״ולפני אלעזר הכהן יעמד ושאל לו במשפט האורים״. הדיון בייחוס הכהנים ידוע מן המשנה, והוא מוצג לשם לימוד.',
    ],
    src('bamidbar', '11:16', 'יא, טז', 'The seventy elders.', 'שבעים הזקנים.'),
    src('mSanhedrin', '1:6', 'א, ו', 'The Great Sanhedrin had seventy-one, as with Moshe and the elders.', '״סנהדרי גדולה היתה של שבעים ואחד... ומשה על גביהן״.'),
    src('bamidbar', '27:21', 'כז, כא', 'Yehoshua and Elazar HaKohen.', 'יהושע ואלעזר הכהן.')),
    givon: givonStudy,
    shiloh: note('recorded', [
      'Yehoshua cast lots at Shiloh to divide the land. The Gemara says that Elazar HaKohen wore the Urim VeTumim, and Yehoshua and all Israel stood before him. The court of lineage is known from the Mishnah, and is shown for teaching.',
      'בשילה הטיל יהושע גורל וחילק את הארץ. בגמרא נאמר שאלעזר היה ״מלובש אורים ותומים, ויהושע וכל ישראל עומדים לפניו״. הדיון בייחוס הכהנים ידוע מן המשנה, והוא מוצג לשם לימוד.',
    ],
    src('yehoshua', '18:10', 'יח, י', 'The lots at Shiloh.', 'הגורל בשילה.'),
    src('bBavaBasra', '122a', 'קכב ע״א', 'Elazar wears the Urim VeTumim when the land is divided.', 'אלעזר מלובש אורים ותומים בחלוקת הארץ.')),
    bayis_rishon: note('recorded', [
      'The Gemara counts the Urim VeTumim among the things that the First Temple had and the Second did not. The Mishnah says that they ceased when the first prophets died, and the Gemara discusses who these were. King Yehoshafat set up a court of Kohanim, Levi’im and heads of families in Jerusalem.',
      'בגמרא נמנים האורים והתומים בין הדברים שהיו במקדש ראשון וחסרו במקדש שני. במשנה נאמר: ״משמתו נביאים הראשונים בטלו אורים ותומים״, ובגמרא נחלקו מי הם. יהושפט המלך העמיד בירושלים בית דין מן הלויים, הכהנים וראשי האבות.',
    ],
    fiveThings,
    src('mSotah', '9:12', 'ט, יב', 'When the first prophets died, the Urim VeTumim ceased.', '״משמתו נביאים הראשונים בטלו אורים ותומים״.'),
    src('divrei2', '19:8–11', 'יט, ח–יא', 'The court of Yehoshafat.', 'בית הדין של יהושפט.')),
    bayis_sheni_ezra: note('recorded', [
      'Some who came up from Bavel said that they were Kohanim, but could not find the record of their families. They were kept from the holy offerings “until a Kohen stands with Urim VeTumim”. In this House the Urim VeTumim did not answer. They are one of the five things that the Second Temple lacked. The Choshen was worn to complete the eight garments.',
      'מן העולים מבבל היו שאמרו שהם כהנים, אך לא מצאו את כתב ייחוסם. נאמר להם שלא יאכלו מקודש הקודשים ״עד עמד כהן לאורים ולתומים״. בבית הזה לא השיבו האורים והתומים, והם אחד מחמישה דברים שחסרו בבית השני. את החושן לבשו כדי להשלים שמונה בגדים.',
    ],
    src('ezra', '2:61–63', 'ב, סא–סג', 'The families whose record was not found.', 'המשפחות שלא נמצא כתב ייחוסן.'), fiveThings, inTheSecondHouse),
    bayis_sheni: note('recorded', [
      'The Mishnah describes the court in Lishkas HaGazis that judged the Kehunah in this House. The Urim VeTumim did not answer here. They are one of the five things that the Second Temple lacked. The Choshen was worn only to complete the eight garments, so the last two scenes are shown for teaching.',
      'במשנה מתואר בית הדין שבלשכת הגזית, שדן את הכהונה בבית הזה. האורים והתומים לא השיבו כאן, והם אחד מחמישה דברים שחסרו בבית השני. את החושן לבשו רק כדי להשלים שמונה בגדים, ולכן שני המעמדות האחרונים מוצגים לשם לימוד.',
    ], courtOfLineage, fiveThings, inTheSecondHouse),
    bayis_shlishi: note('awaited', [
      'We pray for the judges to return as at first. The Rambam writes that Mashiach will make the lineage of Israel clear by the holy spirit, beginning with the sons of Levi. Ezra’s words also look ahead to the day when “a Kohen stands with Urim VeTumim”.',
      'אנו מתפללים: ״השיבה שופטינו כבראשונה״. הרמב״ם כותב שהמשיח יברר את ייחוסם של ישראל ברוח הקודש, ומטהר את בני לוי תחילה. גם דברי עזרא צופים אל היום שבו יעמוד ״כהן לאורים ולתומים״.',
    ],
    src('yeshayahu', '1:26', 'א, כו', '“I will restore your judges as at first.”', '״ואשיבה שפטיך כבראשונה״.'),
    src('rambamMelachim', '12:3', 'יב, ג', 'Mashiach makes the lineage clear, beginning with the sons of Levi.', 'המשיח מייחס את ישראל ברוח הקודש, ומתחיל בבני לוי.'),
    src('ezra', '2:63', 'ב, סג', 'Until a Kohen stands with Urim VeTumim.', '״עד עמד כהן לאורים ולתומים״.')),
  },
  stages: [
    {
      id: 'sanhedrin_lineage', durationSec: 18, lighting: 'tamid_morning', audioCue: 'reading',
      props: ['sanhedrin_lineage_court'],
      look: atSanhedrin, shot: [[2.5, 8.5, -9.5], [0, 1, 4], 62],
      shots: { tent: [[-9, 9, -15], [0, 1.5, 3], 50], bayis_sheni: [[2.5, 8.5, -7], [0, 1, 4], 68] },
      title: ['The court examines the Kohanim', 'הסנהדרין דנה את הכהונה'],
      subtitle: ['Seventy-one elders in half a circle', 'שבעים ואחד זקנים כחצי גורן עגולה'],
      badge: ['Before his first service', 'לפני תחילת עבודתו'],
      narration: [
        'The seventy-one elders of the Great Sanhedrin sit in half a circle, so that they can see one another. Kohanim who wish to serve come before them. The court examines the lineage of each one, and checks that he has no blemish. They sit in the half of Lishkas HaGazis that is not holy ground, because only a king of the house of David may sit in the Azarah.',
        'שבעים ואחד זקני הסנהדרין הגדולה יושבים כחצי גורן עגולה, כדי שיהיו רואים זה את זה. לפניהם באים כהנים הרוצים לשרת. בית הדין בודק את ייחוסו של כל אחד, ובודק שאין בו מום. הם יושבים בחציה של לשכת הגזית שהיה חול, כי אין ישיבה בעזרה אלא למלכי בית דוד.',
      ],
      sources: [
        courtOfLineage,
        src('mSanhedrin', '4:3', 'ד, ג', 'The Sanhedrin sat like half a round threshing floor.', '״סנהדרין היתה כחצי גורן עגולה, כדי שיהו רואין זה את זה״.'),
        src('bYoma', '25a', 'כה ע״א', 'Half of Lishkas HaGazis was holy and half was not, and the Sanhedrin sat in the half that was not.', 'לשכת הגזית ״חציה בקודש וחציה בחול״, והסנהדרין ישבה בחול.'),
      ],
      eras: {
        ...tents(() => ({ ...forTeaching, more: [src('habechirah', '7:6', 'ז, ו', 'No one sits in the Azarah except kings of the house of David. The court is therefore shown outside the court of the Mishkan.', 'אין ישיבה בעזרה אלא למלכי בית דוד. לכן בית הדין מוצג מחוץ לחצר המשכן.')] })),
        bayis_rishon: forTeaching,
        bayis_sheni_ezra: { more: [src('habechirah', '7:6', 'ז, ו', 'No one sits in the Azarah except kings of the house of David. The model has no Lishkas HaGazis in this era, so the court sits in Ezras Nashim.', 'אין ישיבה בעזרה אלא למלכי בית דוד. במודל אין לשכת הגזית בתקופה זו, ולכן בית הדין יושב בעזרת הנשים.')] },
      },
    },
    {
      id: 'sanhedrin_feast', durationSec: 17, lighting: 'midday', audioCue: 'crowd',
      props: ['sanhedrin_white_feast'],
      look: atMeeting, fixed: true, shot: [[-3.4, 4.2, 6.4], [0.3, 1.9, -0.5], 50],
      shots: { bayis_sheni: [[0.6, 4.2, 6.5], [0.2, 1.9, -0.6], 52] },
      title: ['Dressed in white', 'לובש לבנים'],
      subtitle: ['“And they made a festive day”', '״ויום טוב היו עושים״'],
      badge: ['No fault was found', 'שלא נמצא בו פסול'],
      narration: [
        'A Kohen in whom a fault is found puts on black, wraps himself in black, and quietly leaves. One in whom no fault is found puts on white, wraps himself in white, and goes in to serve with his brothers. They make a festive day when no fault is found in the family of Aharon. They say: “Blessed is He Who chose Aharon and his sons to stand and serve before Hashem.”',
        'כהן שנמצא בו פסול לובש שחורים, מתעטף שחורים, ויוצא והולך לו. וכהן שלא נמצא בו פסול לובש לבנים, מתעטף לבנים, נכנס ומשמש עם אחיו הכהנים. ״ויום טוב היו עושים, שלא נמצא פסול בזרעו של אהרן הכהן״. וכך היו אומרים: ״ברוך הוא שבחר באהרן ובבניו לעמוד לשרת לפני ה׳ בבית קודשי הקודשים״.',
      ],
      sources: [
        courtOfLineage,
        src('bYoma', '19a', 'יט ע״א', 'The same account of the court, the black and the white. The joy of the family is shown in the court. Its place is a choice of the model.', 'אותו הסדר של בית הדין, השחורים והלבנים. השמחה מוצגת בחצר, ומקומה הוא בחירה של המודל.'),
      ],
      eras: { ...tents(() => forTeaching), bayis_rishon: forTeaching },
    },
    {
      id: 'urim_question', durationSec: 18, lighting: 'midday', audioCue: 'reading',
      props: ['urim_king_question'],
      look: atBlessing, fixed: true, shot: [[1.4, 4, 7.6], [0, 2.1, 0], 46],
      title: ['The king asks', 'המלך שואל'],
      subtitle: ['One question, in a quiet voice', 'שאלה אחת, בלחש'],
      badge: ['A matter of the whole nation', 'לצורך הציבור'],
      narration: [
        'A question is brought only for a king, for Beis Din, or for one whom the community needs. The Kohen Gadol stands in his eight garments and faces the Shechinah. The one who asks stands behind him, facing him. He does not call out, and he does not only think the question. He speaks quietly, as Chanah did in her prayer. He asks one matter at a time.',
        'אין שואלים אלא למלך, לבית דין או למי שהציבור צריך בו. הכהן הגדול עומד בשמונת בגדיו ופניו כלפי שכינה. השואל עומד מאחוריו ופניו אל הכהן. הוא אינו שואל בקול רם ואינו מהרהר בליבו בלבד, אלא מדבר בלחש, כדרך שאמרה חנה בתפילתה. הוא שואל דבר אחד בכל פעם.',
      ],
      sources: [
        whoMayAsk,
        howTheyAsk,
        src('keilim', '10:11–12', 'י, יא–יב', 'The order of the question as law. The place shown is a choice of the model.', 'סדר השאלה להלכה. המקום המוצג הוא בחירה של המודל.'),
        src('bamidbar', '27:21', 'כז, כא', '“He shall ask for him by the judgment of the Urim.”', '״ושאל לו במשפט האורים״.'),
      ],
      eras: { bayis_sheni_ezra: noQuestion, bayis_sheni: noQuestion },
    },
    {
      id: 'urim_letters', durationSec: 18, lighting: 'midday', audioCue: 'reading',
      props: ['urim_choshen_letters'],
      look: atBlessing, fixed: true, shot: [[7, 3.8, -1.4], [1, 2.4, 1], 46],
      title: ['The letters of the Choshen', 'אותיות החושן'],
      subtitle: ['All twenty-two letters on twelve stones', 'כל עשרים ושתיים האותיות על שתים עשרה אבנים'],
      badge: ['The answer', 'התשובה'],
      narration: [
        'The names of the tribes do not hold every letter. So the names of Avraham, Yitzchak and Yaakov and the words “Shivtei Yeshurun” are engraved too, and all twenty-two letters are there. The letters of the answer stand out from the stones, and the Ramban writes that they shine. The Kohen Gadol joins them into words with the holy spirit.',
        'בשמות השבטים לבדם אין כל האותיות. לכן חקוקים על האבנים גם שמות אברהם, יצחק ויעקב והמילים ״שבטי ישורון״, ויש בהן כל עשרים ושתיים האותיות. אותיות התשובה בולטות מן האבנים, והרמב״ן כותב שהן מאירות. הכהן הגדול מצרף אותן למילים ברוח הקודש.',
      ],
      sources: [
        alphabetOnTheStones,
        src('keilim', '9:7', 'ט, ז', 'The names on the stones. The Rambam writes “Shivtei Kah” in place of “Shivtei Yeshurun”.', 'השמות שעל האבנים. הרמב״ם כותב ״שבטי י־ה״ במקום ״שבטי ישורון״.'),
        src('keilim', '10:11', 'י, יא', 'The holy spirit rests on the Kohen, and he sees the letters stand out.', 'רוח הקודש לובשת את הכהן, והוא רואה את האותיות בולטות.'),
        src('rambanShmos', '28:30', 'כח, ל', 'The letters shone to the eyes of the Kohen, and he joined them with the holy spirit.', 'האותיות מאירות אל עיני הכהן, והוא מצרף אותן ברוח הקודש.'),
      ],
      eras: { bayis_sheni_ezra: noAnswer, bayis_sheni: noAnswer },
    },
  ],
}

// ---------------------------------------------------------------------------
// Mechusrei Kapparah & Korban Oleh VeYored
// ---------------------------------------------------------------------------

const MECHUSREI_KAPPARAH: EventDraft = {
  id: 'mechusrei_kapparah',
  title: ['Mechusrei Kapparah & Oleh VeYored', 'מחוסרי כפרה ועולה ויורד'],
  subtitle: ['Yoledes, Zav, Zavah, Kinnim & sliding-scale atonement', 'יולדת, זב, זבה, קינים וקרבן עולה ויורד'],
  badge: ['Purification & atonement', 'טהרה וכפרה'],
  overview: [
    'Alongside the Metzora, three other formerly tamei individuals — the Yoledes (new mother), Zav, and Zavah — bring their offerings at the eastern gate to re-enter the Sanctuary and eat Kodashim. Separately, the Korban Oleh VeYored scales sin-offering atonement to a person’s means: animal, two birds, or plain flour with no oil or frankincense.',
    'לצד המצורע, שלוש קבוצות נוספות — היולדת, הזב והזבה — מביאות את קרבנותיהן בשער המזרח כדי להיכנס למקדש ולאכול בקודשים. בנפרד, קרבן עולה ויורד מדורג לפי יכולת המביא: בהמה, שני עופות, או מנחת סולת בלא שמן ולבונה.',
  ],
  notes: {
    mishkan: note('commanded', [
      'The Torah commands these offerings at Sinai, before the eastern entrance of the Ohel Moed. The Shofaros chests belong to the Second Temple and are shown for teaching.',
      'התורה מצווה על הקרבנות הללו בסיני, בפתח אוהל מועד. שופרות הקינים ידועים מבית שני ומוצגים כאן לשם לימוד.',
    ], src('vayikra', '12:6–8', 'יב, ו–ח', 'The offering of the Yoledes.', 'קרבן היולדת.'), src('vayikra', '5:1–13', 'ה, א–יג', 'The three tiers of Oleh VeYored.', 'שלוש דרגות עולה ויורד.')),
    givon: givonStudy,
    shiloh: note('commanded', [
      'These commandments applied throughout the Shiloh era, though no book records individual cases there. The Mishnaic gate procedure is shown for teaching.',
      'הציוויים האלה נהגו בימי שילה, אף שאין בכתובים תיאור של מקרים פרטיים שם. סדר המשנה מוצג לשם לימוד.',
    ], src('vayikra', '15:13–15, 28–30', 'טו, יג–טו; כח–ל', 'The two birds of the Zav and Zavah.', 'שני העופות של הזב והזבה.')),
    bayis_rishon: note('commanded', [
      'These daily purification and sliding-scale offerings continued in the First Temple. The eastern Nikanor gate and Shofaros chests are known from the Second Temple.',
      'קרבנות הטהרה והעולה ויורד נהגו בבית הראשון. שער ניקנור והשופרות ידועים מבית שני.',
    ], src('mKerisos', '2:1', 'ב, א', 'The four Mechusrei Kapparah.', 'ארבעת מחוסרי כפרה.')),
    bayis_sheni_ezra: note('recorded', [
      'Once the altar was rebuilt, returning Israel brought all commanded sin and purification offerings. The Mishnaic gate chambers and bird chests are shown.',
      'משנבנה המזבח מחדש הביאו עולי בבל את כל קרבנות הטהרה והחטאת. השער ושופרות הקינים מוצגים לפי המשנה.',
    ], src('mKerisos', '2:1–4', 'ב, א–ד', 'Mechusrei Kapparah and Oleh VeYored.', 'מחוסרי כפרה ועולה ויורד.')),
    bayis_sheni: note('recorded', [
      'In the Second Temple, Mechusrei Kapparah stood in the unconsecrated gateway of Sha’ar Nikanor while the Kohanim received and offered their lambs and bird pairs. Pesachyah oversaw Shofaros #3 and #4.',
      'בבית שני עמדו מחוסרי הכפרה בפתח שער ניקנור שלא נתקדש בקדושת העזרה, והכהנים קיבלו והקריבו את כבשיהם וקיניהם. פתחיה היה ממונה על שופרות שלוש וארבע.',
    ], src('mShekalim', '5:1, 6:5', 'ה, א; ו, ה', 'Pesachyah and Shofaros #3–4.', 'פתחיה ושופרות שלוש וארבע.'), src('mKinnim', '1:1–4', 'א, א–ד', 'Separating Chatas birds from Olah birds.', 'הפרדת קיני חטאת ועולה.')),
    bayis_shlishi: note('awaited', [
      'With the restoration of the Sanctuary and offerings, the purification rites of the Yoledes, Zav, Zavah, and the sliding-scale Oleh VeYored resume according to Torah law.',
      'עם בניין המקדש וחידוש הקרבנות ישובו קרבנות היולדת, הזב, הזבה ועולה ויורד כדין התורה.',
    ], offeringsReturn, src('mechusreiKapparah', '1:1–5', 'א, א–ה', 'The law of Mechusrei Kapparah.', 'הלכות מחוסרי כפרה.')),
  },
  stages: [
    {
      id: 'mk_yoledes', durationSec: 17, lighting: 'tamid_morning', audioCue: 'crowd',
      props: ['mk_yoledes_gate'],
      look: atThreshold, fixed: true, shot: [[5.4, 4.4, 5.2], [-0.4, 1.9, 0], 54],
      shots: { tent: [[4.4, 3.8, 5.8], [-0.8, 1.8, 0], 54] },
      title: ['Yoledes · Childbirth offering', 'יולדת · קרבן הלידה'],
      subtitle: ['Forty days for a son, eighty for a daughter', 'ארבעים יום לזכר, שמונים לנקבה'],
      badge: ['Mechusrei Kapparah', 'מחוסרי כפרה'],
      narration: [
        'After forty days for a son or eighty days for a daughter, a new mother comes to the eastern gate (Sha’ar Nikanor). She brings a yearling lamb for an Olah and a turtledove or young pigeon for a Chatas — or two birds if she cannot afford a lamb. Once the Kohen offers them, she may enter the Sanctuary and partake of Kodashim.',
        'בתום ארבעים יום לזכר או שמונים יום לנקבה באה היולדת אל השער המזרחי (שער ניקנור). היא מביאה כבש בן שנתו לעולה ובן יונה או תור לחטאת — ואם אין ידה משגת שה, שני תורים או שני בני יונה. לאחר הקרבתם מותרת היא לבוא במקדש ולאכול בקודשים.',
      ],
      sources: [
        src('vayikra', '12:6–8', 'יב, ו–ח', 'The lamb and bird, or two birds for modest means.', 'כבש ועוף, או שני עופות לדלות.'),
        src('mKerisos', '2:1', 'ב, א', 'The Yoledes is one of the four Mechusrei Kapparah.', 'היולדת היא אחת מארבעת מחוסרי כפרה.'),
        src('mechusreiKapparah', '1:3–5', 'א, ג–ה', 'Completing atonement before eating Kodashim.', 'גמר הכפרה לאכילת קודשים.'),
      ],
    },
    {
      id: 'mk_zav_zavah', durationSec: 16, lighting: 'midday', audioCue: 'crowd',
      props: ['mk_zav_doves'],
      look: atThreshold, fixed: true, shot: [[5.2, 4.3, -5.0], [-0.4, 1.9, 0], 54],
      shots: { tent: [[4.4, 3.8, -5.6], [-0.8, 1.8, 0], 54] },
      title: ['Zav & Zavah · Two birds', 'זב וזבה · שני עופות'],
      subtitle: ['Chatas below, Olah above', 'חטאת למטה ועולה למעלה'],
      badge: ['Day eight', 'יום שמיני'],
      narration: [
        'After counting seven clean days and immersing (in living spring water for a Zav), both the Zav and Zavah bring two turtledoves or young pigeons to the gate. The Kohen offers one as a Chatas HaOf below the red line at the south-west corner, and the second as an Olas HaOf above the red line at the south-east corner.',
        'לאחר ספירת שבעה ימים נקיים וטבילה (במים חיים לזב), מביאים הזב והזבה שני תורים או שני בני יונה אל השער. הכהן מקריב אחד לחטאת העוף למטה מחוט הסיקרא בקרן מערבית דרומית, ואת השני לעולת העוף למעלה מחוט הסיקרא בקרן דרומית מזרחית.',
      ],
      sources: [
        src('vayikra', '15:13–15, 28–30', 'טו, יג–טו; כח–ל', 'The offerings of the Zav and Zavah on the eighth day.', 'קרבנות הזב והזבה ביום השמיני.'),
        src('mechusreiKapparah', '2:1–6', 'ב, א–ו', 'Seven clean days, immersion, and the two bird offerings.', 'שבעה נקיים, טבילה ושני העופות.'),
      ],
    },
    {
      id: 'mk_oleh_veyored', durationSec: 18, lighting: 'midday', audioCue: 'crowd',
      props: ['mk_oleh_veyored_tiers'],
      look: atLoaves, fixed: true, shot: [[3.4, 4.3, 6.8], [0.0, 1.15, -0.1], 52],
      title: ['Korban Oleh VeYored · Three tiers', 'קרבן עולה ויורד · שלוש דרגות'],
      subtitle: ['Animal, two birds, or flour without oil', 'בהמה, שני עופות או סולת בלא שמן'],
      badge: ['According to one’s means', 'לפי השגת יד'],
      narration: [
        'For Tumas Mikdash VeKodashav, Shevuas HaEidus, or Shevuas Bituy, the Torah scales atonement to each person’s means. A person of means brings a female lamb or goat; one of modest means brings two birds; and the destitute brings Minchas Chotei — a tenth of an eifah of fine flour with no olive oil and no frankincense.',
        'על טומאת מקדש וקודשיו, שבועת העדות ושבועת ביטוי מתאימה התורה את הקרבן ליכולת המביא. עשיר מביא כשבה או שעירה, עני מביא שני תורים או שני בני יונה, ודל שבדלים מביא מנחת חוטא — עשירית האיפה סולת בלא שמן זית ובלא לבונה.',
      ],
      sources: [
        src('vayikra', '5:1–13', 'ה, א–יג', 'The three tiers, explicitly forbidding oil and frankincense on the flour offering.', 'שלוש הדרגות ואיסור השמן והלבונה במנחת חוטא.'),
        src('mKerisos', '2:4', 'ב, ד', 'Which transgressions carry Oleh VeYored.', 'באילו עבירות מביאים עולה ויורד.'),
        src('shegagos', '10:1–5', 'י, א–ה', 'Laws of the variable sin offering.', 'הלכות קרבן עולה ויורד.'),
      ],
    },
    {
      id: 'mk_kinnim_chests', durationSec: 17, lighting: 'tamid_afternoon', audioCue: 'crowd',
      props: ['mk_kinnim_shofaros'],
      look: atShofaros, fixed: true, shot: [[-3.8, 4.4, -9.2], [0, 1.5, 0], 54],
      title: ['Kinnim & the bird chests', 'קינין ושופרות העופות'],
      subtitle: ['Shofaros #3 & #4 overseen by Pesachyah', 'שופר שלוש וארבע בהשגחת פתחיה'],
      badge: ['Dedicated bird pairs', 'קני חובה ועולות'],
      narration: [
        'People obligated in bird offerings place the exact price in Shofar #3 (Kinnim — paired Chatas and Olah) or Shofar #4 (Gozelei Olah — voluntary burnt birds), and the Kohanim empty them daily so no offering is delayed. Pesachyah oversaw the Kinnim, guarding the halachic laws separating lower Chatas birds from upper Olah birds.',
        'המחויבים בקרבנות עוף מניחים את דמי הקינים בשופר השלישי (קינין — חטאת ועולה) או ברביעי (גוזלי עולה), והכהנים פותחים אותם בכל יום כדי שלא תתעכב כפרה. פתחיה היה ממונה על הקינין לשמור על דיני ההפרדה שבין חטאות העוף לעולות העוף.',
      ],
      sources: [
        src('mShekalim', '5:1, 6:5', 'ה, א; ו, ה', 'Pesachyah and the bird donation chests.', 'פתחיה ושופרות הקינים.'),
        src('mKinnim', '1:1–4', 'א, א–ד', 'Keeping Chatas and Olah birds properly separated.', 'הפרדת חטאות העוף מעולות העוף.'),
      ],
    },
  ],
}

// ---------------------------------------------------------------------------
// Minchas Nesachim, Chosamos & Hotza'as HaDeshen
// ---------------------------------------------------------------------------

const NESACHIM_CHOSAMOS: EventDraft = {
  id: 'nesachim_chosamos',
  title: ['Nesachim, Chosamos & Altar Care', 'נסכים, חותמות והוצאת הדשן'],
  subtitle: ['Libation seals, calibrated measures, wine pouring & Tapuach removal', 'חותמות, מידות יבש ולח, ניסוך ופינוי התפוח'],
  badge: ['Daily altar support', 'סדר המזבח והנסכים'],
  overview: [
    'Every animal Olah and Shelamim comes with measured flour, olive oil, and wine. The owner buys a stamped seal (Chosam) from Yochanan, and Achiyah supplies the Nesachim for it. Tamid 3:3 names a chamber of the seals, Lishkas HaChosamos, in Beis HaMoked. On the altar itself, accumulated ash at the central Tapuach is carried outside Jerusalem in worn sacred linen, and twice a year the stones are whitewashed with a cloth — never iron.',
    'כל עולה ושלמים של בהמה מלווים בסולת, שמן זית ויין מדודים. בעל הקרבן קונה חותם מיוחנן, ואחיה נותן לו את הנסכים כנגדו. במשנה (תמיד ג, ג) נזכרת לשכת החותמות שבבית המוקד. על המזבח עצמו מפנים את אפר התפוח אל מחוץ לירושלים בבגדי כהונה פחותים, ופעמיים בשנה מסיידים אותו במפה — לעולם לא בברזל.',
  ],
  notes: {
    mishkan: note('commanded', [
      'The Torah commands the exact Nesachim measures in the wilderness and the removal of altar ash outside the camp. The officers Yochanan and Achiya and the four Chosamos seals are known from the Second Temple.',
      'התורה מצווה במדבר על שיעורי הנסכים ועל הוצאת הדשן אל מחוץ למחנה. הממונים יוחנן ואחיה וארבעת החותמות ידועים מבית שני.',
    ], src('bamidbar', '15:1–16', 'טו, א–טז', 'Flour, oil, and wine measures.', 'שיעורי הסולת, השמן והיין.'), src('vayikra', '6:4', 'ו, ד', 'Removing the ash outside the camp.', 'הוצאת הדשן אל מחוץ למחנה.')),
    givon: givonStudy,
    shiloh: note('commanded', [
      'These laws remained in force at Shiloh. The Mishnaic seal desk and chamber measures are shown for teaching.',
      'דינים אלה נהגו במשכן שילה. שולחן החותמות והמידות מוצגים לפי המשנה לשם לימוד.',
    ], src('bamidbar', '15:1–16', 'טו, א–טז', 'Statute for the land.', 'מצווה לדורות בארץ.')),
    bayis_rishon: note('commanded', [
      'Daily libations and ash removal operated at Shlomo’s altar. The Chosamos tokens and twice-yearly whitewashing are detailed in the Mishnah of the Second Temple.',
      'הנסכים והוצאת הדשן נהגו במזבח שלמה. החותמות והסיוד פעמיים בשנה מפורטים במשנת בית שני.',
    ], src('mMiddos', '3:4', 'ג, ד', 'Twice-yearly whitewashing without iron.', 'סיוד המזבח פעמיים בשנה בלא ברזל.')),
    bayis_sheni_ezra: note('recorded', [
      'Ezra’s rebuilt altar maintained the commanded Nesachim, Tapuach clearing, and cloth whitewashing. The full chamber system is shown from Maseches Shekalim and Menachos.',
      'במזבח עזרא נהגו הנסכים, הוצאת הדשן והסיוד במפה. סדר החותמות והמידות מוצג לפי משנת שקלים ומנחות.',
    ], src('mMenachos', '9:1–5', 'ט, א–ה', 'Calibrated dry and liquid measures.', 'מידות היבש והלח המכוילות.')),
    bayis_sheni: note('recorded', [
      'The Mishnah names Yochanan over the four Chosamos seals (five per Ben Azzai) and Achiya over the libation chamber, and details the calibrated measures, Shitin libation drain, Tapuach clearing, and twice-yearly whitewashing.',
      'המשנה מונה את יוחנן על ארבעת החותמות (חמישה לפי בן עזאי) ואת אחיה על הנסכים, ומפרטת את המידות, השיתין, פינוי התפוח וסיוד המזבח.',
    ], src('mShekalim', '5:3–5', 'ה, ג–ה', 'Yochanan, Achiya, and the four seals.', 'יוחנן, אחיה וארבעת החותמות.'), src('mTamid', '2:2', 'ב, ב', 'Clearing the Tapuach mound.', 'פינוי התפוח.')),
    bayis_shlishi: note('awaited', [
      'Yechezkel records detailed flour and oil ratios for the future offerings; the Mishnah’s calibration and altar-care discipline are shown here.',
      'יחזקאל מזכיר את שיעורי הסולת והשמן לעתיד לבוא; כאן מוצגים סדרי המדידה ושמירת המזבח שבמשנה.',
    ], offeringsReturn, src('maaseh', '2:1–14', 'ב, א–יד', 'Laws of Minchas Nesachim.', 'הלכות מנחת נסכים.')),
  },
  stages: [
    {
      id: 'nc_chosamos', durationSec: 17, lighting: 'tamid_morning', audioCue: 'crowd',
      props: ['nc_seal_table'],
      look: atGathering, fixed: true, shot: [[0.4, 4.4, 7.6], [0, 1.6, 0], 50],
      title: ['The four Chosamos seals', 'ארבעת החותמות'],
      subtitle: ['Egel, Zachar, Gedi & Chotei', 'עגל, זכר, גדי וחוטא'],
      badge: ['Yochanan · Memuneh al HaChosamos', 'יוחנן הממונה על החותמות'],
      narration: [
        'A pilgrim wishing to supply his offering’s flour, oil, and wine pays Yochanan, who hands him a stamped token: Egel (bull), Zachar (ram), Gedi (lamb), or Chotei (the Metzora’s oil). Ben Azzai counts five seals — distinguishing the poor and wealthy Metzora — and each evening the money is balanced against the remaining seals.',
        'העולה המבקש לקנות את הסולת, השמן והיין לקרבנו משלם ליוחנן ומקבל חותם מוטבע: עגל (פר), זכר (איל), גדי (כבש) או חוטא (שמן המצורע). בן עזאי מונה חמישה חותמות — להבחין בין חוטא דל לחוטא עשיר — ובערב מאזנים את המעות כנגד החותמות.',
      ],
      sources: [
        src('mShekalim', '5:3–4', 'ה, ג–ד', 'The four seals (and Ben Azzai’s five), plus evening reconciliation.', 'ארבעת החותמות (וחמישה לפי בן עזאי) ואיזון הערב.'),
        src('keilim', '7:2', 'ז, ב', 'The office of Yochanan over the seals.', 'מינוי יוחנן על החותמות.'),
      ],
    },
    {
      id: 'nc_lishkas_shemanim', durationSec: 17, lighting: 'midday', audioCue: 'crowd',
      props: ['nc_measures_chamber'],
      look: atOilStore, fixed: true, shot: [[-3.6, 4.4, -7.2], [0, 1.8, 1.2], 52],
      title: ['Calibrated dry & liquid measures', 'מידות היבש והלח המכוילות'],
      subtitle: ['Bull 3/½ · Ram 2/⅓ · Lamb 1/¼ Hin', 'פר 3/½ · איל 2/⅓ · כבש 1/¼ ההין'],
      badge: ['Achiya · Lishkas HaShemanim', 'אחיה · לשכת השמנים'],
      narration: [
        'Bringing his seal to Achiya in Lishkas HaShemanim, the pilgrim receives exact portions: three issaron flour and half a hin oil and wine for a bull; two and a third for a ram; one and a quarter for a lamb. The Mishnah records the Tannaitic Shittah dispute over whether dry flour measures were heaped (Gadush) or leveled flat (Machuk).',
        'המביא את החותם לאחיה בלשכת השמנים מקבל שיעורים מדויקים: שלושה עשרונים וחצי ההין לפר, שני עשרונים ושליש לאיל, ועשרון ורבע לכבש. במשנה נחלקו תנאים אם מידות היבש נמדדו גדושות או מחוקות.',
      ],
      sources: [
        src('bamidbar', '15:1–16', 'טו, א–טז', 'Exact flour, oil, and wine amounts for each animal.', 'שיעורי הסולת, השמן והיין לכל בהמה.'),
        src('mMenachos', '9:1–5', 'ט, א–ה', 'The dry and liquid Temple measures, and Gadush vs. Machuk.', 'מידות היבש והלח ומחלוקת גדושה או מחוקה.'),
      ],
    },
    {
      id: 'nc_minchas_nesachim', durationSec: 17, lighting: 'tamid_afternoon', audioCue: 'water',
      props: ['nc_libation_pouring'],
      look: atAltar, fixed: true, shot: [[-20.5, 19.5, 22.0], [-11.5, 13.0, 11.5], 50],
      shots: { tent: [[-10.5, 7.6, 11.2], [-2.0, 2.5, 2.0], 54], bayis_rishon: [[-21.5, 16.5, 22.0], [-11.5, 9.0, 11.5], 50] },
      title: ['Minchas Nesachim & wine libation', 'מנחת נסכים וניסוך היין'],
      subtitle: ['Into the eastern silver Sefel & down to the Shitin', 'לספל הכסף המזרחי ומשם אל השיתין'],
      badge: ['Accompanies Olah & Shelamim', 'מלווה עולה ושלמים'],
      narration: [
        'The oil-blended fine flour is completely burned upon the altar fire, while the Kohen pours the wine into the eastern silver bowl (Sefel) at the south-western horn. The wine descends through its narrow spout into the subterranean Shitin cavities beneath the altar.',
        'הסולת הבלולה בשמן נקטרת כליל על אש המזבח, והכהן מנסך את היין אל ספל הכסף המזרחי שבקרן דרומית מערבית. היין יורד דרך חוטמו הדק אל השיתין שתחת המזבח.',
      ],
      sources: [
        src('bSukkah', '49a', 'מט ע״א', 'The two silver Sefalim draining into the Shitin.', 'שני ספלי הכסף היורדים לשיתין.'),
        src('maaseh', '2:1', 'ב, א', 'Every Olah and Shelamim brings Minchas Nesachim.', 'כל עולה ושלמים טעונים מנחת נסכים.'),
      ],
    },
    {
      id: 'nc_hotzaas_hadeshen', durationSec: 17, lighting: 'twilight', audioCue: 'night_fire',
      props: ['nc_tapuach_whitewash'],
      look: atAltar, fixed: true, shot: [[16.5, 19.2, 19.5], [1.2, 11.6, 0.8], 52],
      shots: { tent: [[8.8, 7.6, 9.4], [0, 2.6, 0], 54], bayis_rishon: [[17.5, 15.2, 18.0], [0, 8.6, 0], 52] },
      title: ['Hotza’as HaDeshen & whitewashing', 'הוצאת הדשן וסיוד המזבח'],
      subtitle: ['Tapuach ash removal & linen cloth — never iron', 'פינוי התפוח וסיוד במפה בלא ברזל'],
      badge: ['Altar purity & renewal', 'טהרת המזבח וחידושו'],
      narration: [
        'When the central Tapuach ash heap grows full, Kohanim change into worn sacred linen garments and carry it outside Jerusalem to Beis HaDeshen (Rashi and Rambam discuss whether these are lesser priestly garments or non-sacred worn linen). Twice yearly before Pesach and Sukkos, the altar is whitewashed with a linen cloth — never with an iron trowel, which shortens life.',
        'כשמתמלא התפוח שבאמצע המזבח פושטים הכהנים את בגדי השרת ולובשים בגדים פחותים ומוציאים אותו לבית הדשן שמחוץ לעיר (נחלקו רש״י ורמב״ם אם אלה בגדי כהונה פחותים או בגדי חול). פעמיים בשנה לפני פסח וסוכות מסיידים את המזבח במפה של בד — ולא בכפיס של ברזל המקצר ימים.',
      ],
      sources: [
        src('vayikra', '6:4', 'ו, ד', 'Changing garments to carry ash outside.', 'פשיטת הבגדים והוצאת הדשן מחוץ למחנה.'),
        src('mTamid', '2:2', 'ב, ב', 'Carrying the full Tapuach outside the city.', 'הוצאת התפוח מחוץ לעיר.'),
        src('bYoma', '23b', 'כג ע״ב', 'The worn garments used for Hotza’as HaDeshen.', 'הבגדים הפחותים להוצאת הדשן.'),
        src('mMiddos', '3:4', 'ג, ד', 'Whitewashing with a cloth before Pesach and Sukkos.', 'סיוד המזבח במפה לפני פסח וסוכות.'),
      ],
    },
  ],
}

// ---------------------------------------------------------------------------
// Arachin, Hekdesh & Bedek HaBayis
// ---------------------------------------------------------------------------

const ARACHIN_BEDEK_HABAYIS: EventDraft = {
  id: 'arachin_bedek_habayis',
  title: ['Arachin, Hekdesh & Bedek HaBayis', 'ערכין, הקדש ובדק הבית'],
  subtitle: ['Fixed vows, 10-judge appraisal, secret charity & repair Teivos', 'ערכים קצובים, שומה בעשרה, לשכת חשאים ותיבות הבדק'],
  badge: ['Vows & stewardship', 'נדרים ובדק הבית'],
  overview: [
    'The Sanctuary treasury managed not only the half-shekel, but also fixed-age Arachin vows, consecrated Hekdesh estates appraised by three or ten judges, anonymous charity in Lishkas Chasha’im, and delicate Bedek HaBayis repairs lowered in enclosed boxes through the Kodesh HaKodashim ceiling.',
    'אוצר המקדש ניהל גם נדרי ערכין קצובים, שומת ופדיון הקדשות בשלושה ובעשרה, צדקה בסתר בלשכת חשאים ותיקוני בדק הבית בקודש הקודשים מתוך תיבות סגורות.',
  ],
  notes: {
    mishkan: note('commanded', [
      'Parshas Bechukosai gives all Arachin valuations and Hekdesh redemption laws in the wilderness. The chambers and repair Teivos belong to the built Temples and are shown for teaching.',
      'פרשת בחוקותי מפרטת את כל קצבאות הערכין ודיני פדיון ההקדש במדבר. הלשכות ותיבות הבדק שייכות למקדש הבנוי ומוצגות לשם לימוד.',
    ], src('vayikra', '27:1–29', 'כז, א–כט', 'Arachin valuations and Hekdesh.', 'קצבאות הערכין ודיני ההקדש.')),
    givon: givonStudy,
    shiloh: note('commanded', [
      'The Torah’s vow and valuation laws applied at Shiloh. Second Temple treasury chambers are shown for teaching.',
      'דיני הערכין וההקדשות נהגו בשילה. לשכות האוצר מוצגות לפי משנת בית שני לשם לימוד.',
    ], src('mArachin', '1:1', 'א, א', 'Who may vow Arachin.', 'מי מעריך ונערך.')),
    bayis_rishon: note('recorded', [
      'Melachim II 12 records King Yehoash’s treasury chest and faithful overseers paying carpenters and masons for Bedek HaBayis without demanding accounts.',
      'מלכים ב׳ י״ב מספר על ארגז הנדבה של המלך יהואש ועל הנאמנים ששילמו לחרשים ולבונים בבדק הבית באמונה.',
    ], src('melachim2', '12:5–17', 'יב, ה–יז', 'Bedek HaBayis stewardship under Yehoash.', 'ניהול בדק הבית בימי יהואש.')),
    bayis_sheni_ezra: note('recorded', [
      'Returning Israel dedicated vessels, silver, and gold for Sanctuary upkeep; the Mishnah records the chambers and appraisal courts.',
      'עולי בבל הקדישו כלים, כסף וזהב לבדק הבית; במשנה מתוארות הלשכות ובתי הדין לשומה.',
    ], src('mSanhedrin', '1:3', 'א, ג', 'Three or ten judges for Hekdesh appraisal.', 'שלושה ועשרה לשומת הקדש.')),
    bayis_sheni: note('recorded', [
      'The Mishnah details Lishkas Chasha’im, Lishkas HaKeilim, the 3/10-judge appraisal courts, and the enclosed wooden Teivos lowered into the Kodesh HaKodashim for repairs.',
      'המשנה מפרטת את לשכת חשאים, לשכת הכלים, שומת שלוש ועשרה ותיבות העץ הסגורות לתיקון קודש הקודשים.',
    ], src('mShekalim', '5:6', 'ה, ו', 'Lishkas Chasha’im and Lishkas HaKeilim.', 'לשכת חשאים ולשכת הכלים.'), src('mMiddos', '4:5', 'ד, ה', 'Enclosed Teivos boxes for Devir repairs.', 'תיבות סגורות לבדק קודש הקודשים.')),
    bayis_shlishi: note('awaited', [
      'Arachin, Hekdesh stewardship, and dignified maintenance of the Sanctuary continue according to Torah law.',
      'דיני ערכין, הקדש, צדקה בסתר וזהירות בדק המקדש ינהגו כדין התורה.',
    ], src('habechirah', '7:23', 'ז, כג', 'Sanctity protocols when repairing the Sanctuary.', 'דיני כניסה לבדק קודש הקודשים.')),
  },
  stages: [
    {
      id: 'ab_arachin_vow', durationSec: 17, lighting: 'tamid_morning', audioCue: 'reading',
      props: ['ab_valuation_desk'],
      look: atMeeting, fixed: true, shot: [[0.4, 4.1, 7.0], [0, 1.5, 0], 50],
      shots: { bayis_sheni: [[0.8, 4.1, 6.8], [0, 1.5, 0], 50] },
      title: ['Arachin · Fixed valuations', 'ערכין · קצבאות קצובות'],
      subtitle: ['Age-based Shekel vows & Heseig Yad', 'קצבה לפי גיל ומין והישג יד'],
      badge: ['Kohen’s assessment', 'הערכת הכהן'],
      narration: [
        'When a person vows an Erech (“my valuation is upon me”), the Torah sets a fixed Shekel amount by age and gender rather than market worth. If the vower is too poor to pay the fixed sum, the Kohen evaluates his actual means (Heseig Yad) and leaves him enough to live on.',
        'כשאדם נודר ערך (״ערכי עלי״), קובעת התורה סכום קצוב בשקלים לפי גיל ומין ולא לפי שווי בשוק. ואם דל הוא מערכו, מעריכו הכהן לפי השגת ידו ומותיר לו כדי מחייתו.',
      ],
      sources: [
        src('vayikra', '27:2–8', 'כז, ב–ח', 'Fixed Erech sums and Heseig Yad.', 'סכומי הערך הקצובים ודין הישג יד.'),
        src('mArachin', '4:1–2', 'ד, א–ב', 'Adjusting payment according to the vower’s means.', 'קביעת התשלום לפי השגת יד.'),
      ],
    },
    {
      id: 'ab_hekdesh_court', durationSec: 17, lighting: 'midday', audioCue: 'reading',
      props: ['ab_ten_judges'],
      look: atSanhedrin, fixed: true, shot: [[2.4, 7.8, -9.2], [0, 1.2, 3.6], 58],
      shots: { tent: [[-7.2, 7.4, -12.0], [0, 1.3, 2.4], 52] },
      title: ['Appraisal & redemption of Hekdesh', 'שומת ופדיון הקדש'],
      subtitle: ['Three judges for movables, ten for land', 'שלושה למטלטלין, עשרה לקרקעות'],
      badge: ['Added fifth (Chomesh)', 'תוספת חומש'],
      narration: [
        'Three judges appraise consecrated movable goods, while ten judges — at least one of them a Kohen — appraise consecrated land or human vows. When an owner redeems his own consecrated field or item, he adds a fifth (Chomesh) of its redemption value.',
        'מטלטלי הקדש נשומים בשלושה, ואילו קרקעות ואדם נשומים בעשרה — ובהם כהן אחד. וכשהבעלים פודים את הקדשם הם מוסיפים חומש על ערך הפדיון.',
      ],
      sources: [
        src('mSanhedrin', '1:3', 'א, ג', 'Three or ten judges (including a Kohen).', 'שלושה או עשרה (ובהם כהן).'),
        src('vayikra', '27:13–19', 'כז, יג–יט', 'Adding a fifth when redeeming one’s own Hekdesh.', 'תוספת חומש בפדיון הבעלים.'),
        src('arachin', '8:1–3', 'ח, א–ג', 'Codifying Hekdesh valuation and redemption.', 'הלכות שומת ופדיון הקדש.'),
      ],
    },
    {
      id: 'ab_chashaim_keilim', durationSec: 16, lighting: 'midday', audioCue: 'crowd',
      props: ['ab_secret_chambers'],
      look: atGathering, fixed: true, shot: [[-1.0, 4.4, 8.2], [0, 1.6, 0], 54],
      title: ['Lishkas Chasha’im & HaKeilim', 'לשכת חשאים ולשכת הכלים'],
      subtitle: ['Secret charity & thirty-day vessel sorting', 'צדקה בסתר ומיון כלים מדי שלושים יום'],
      badge: ['Dignity & stewardship', 'כבוד ונאמנות'],
      narration: [
        'In Lishkas Chasha’im, devout donors quietly deposit charity while impoverished families from honorable homes are discreetly supported — neither knowing the other. In Lishkas HaKeilim, donated vessels are reviewed every thirty days by the Gizbarim: fit vessels enter Temple service, and the rest are sold for Bedek HaBayis.',
        'בלשכת חשאים נותנים יראי חטא בחשאי ועניים בני טובים מתפרנסים ממנה בחשאי — זה אינו מכיר את זה. ובלשכת הכלים ממיינים הגזברים כל שלושים יום את הכלים שנתרמו: הראויים נמסרים לעבודה והשאר נמכרים לבדק הבית.',
      ],
      sources: [
        src('mShekalim', '5:6', 'ה, ו', 'Lishkas Chasha’im and Lishkas HaKeilim.', 'לשכת חשאים ולשכת הכלים.'),
        src('mShekalim', '4:4–8', 'ד, ד–ח', 'Allocating surplus funds to Bedek HaBayis.', 'ייעוד המותרות לבדק הבית.'),
      ],
    },
    {
      id: 'ab_bedek_teivos', durationSec: 18, lighting: 'tamid_afternoon', audioCue: 'crowd',
      props: ['ab_devir_boxes'],
      look: atBlessing, fixed: true, shot: [[6.6, 5.2, 4.6], [0.4, 3.0, -0.4], 50],
      title: ['Bedek HaBayis · Enclosed Teivos', 'בדק הבית · תיבות סגורות'],
      subtitle: ['Repairing the Devir without needless gazing', 'תיקון הדביר בלא להביט שלא לצורך'],
      badge: ['Middos 4:5', 'מדות ד, ה'],
      narration: [
        'When walls of the Kodesh HaKodashim needed repair, craftsmen were lowered from upper roof openings (Lulin) inside wooden boxes (Teivos) closed on three sides and open only toward the exact wall under repair, so their eyes would not feast needlessly upon the innermost Sanctum.',
        'כשנדרש תיקון בכותלי קודש הקודשים היו משלשלים את האומנים מן העלייה דרך הלולין בתוך תיבות עץ סגורות משלושה צדדים ופתוחות רק כנגד הקיר המתוקן, כדי שלא יזונו עיניהם מבית קודש הקודשים.',
      ],
      sources: [
        src('mMiddos', '4:5', 'ד, ה', 'Lowering craftsmen in enclosed Teivos boxes.', 'שלשול האומנים בתיבות סגורות.'),
        src('habechirah', '7:23', 'ז, כג', 'Sanctity rule governing Devir repairs.', 'זהירות הכניסה לבדק קודש הקודשים.'),
        src('melachim2', '12:12–16', 'יב, יב–טז', 'Faithful builders managing Bedek HaBayis.', 'נאמנות העוסקים בבדק הבית.'),
      ],
    },
  ],
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

const DRAFTS = [SUKKOS, PESACH, SHAVUOS, HAKHEL, YOVEL, ROSH_CHODESH, PARAH_ADUMAH, SHABBOS, KIDDUSH_HACHODESH, KORBAN_HAOMER, ROSH_HASHANAH, CHANUKAS_HABAYIS, TU_BAV, CHANUKAH, SHALOSH_REGALIM, PESACH_SHENI, SHEMINI_ATZERES, MAAMAD_TAANIS, TAHARAS_HAMETZORA, TIGLACHAS_HANAZIR, SEDER_HASOTAH, SHEKALIM, CRAFTSMEN, KOHEN_GADOL, SANHEDRIN_URIM, MECHUSREI_KAPPARAH, NESACHIM_CHOSAMOS, ARACHIN_BEDEK_HABAYIS] as const

const LANGUAGES = { en: 0, he: 1 } as const
type Language = keyof typeof LANGUAGES

function stageFor(draft: StageDraft, era: TempleEraId, site: FestivalSite): FestivalStage {
  const { more = [], ...change } = draft.eras?.[era] ?? {}
  const scene = { ...draft, ...change }
  const sources = [...scene.sources, ...more]
  const text = (lang: Language): StageText => {
    const i = LANGUAGES[lang]
    return {
      title: scene.title[i],
      subtitle: scene.subtitle[i],
      narration: scene.narration[i],
      garmentBadge: scene.badge[i],
      citations: sources.map((source) => source[lang]),
    }
  }
  const at = draft.look(site)
  const own = draft.shots?.[era] ?? (era === 'mishkan' || era === 'shiloh' || era === 'givon' ? draft.shots?.tent : undefined)
  const [pos, target, fov] = own ?? draft.shot
  const size = own || draft.fixed || Math.hypot(...pos) < NEAR_SHOT ? 1 : site.scale
  const point = (offset: Vec3): Vec3 => add(at, offset[0] * size, offset[1] * size, offset[2] * size)
  return {
    id: draft.id,
    durationSec: draft.durationSec,
    cameraAmos: { pos: point(pos), target: point(target), fov },
    ...(draft.surveyed && era !== 'mishkan' && era !== 'shiloh' && era !== 'givon' ? { surveyedCamera: true } : {}),
    sceneState: {
      lighting: draft.lighting,
      kohenGadolGarments: draft.garments ?? 'bigdei_zahav',
      kohenGadolSpot: 'default_heichal',
      kalpiLotteryVisible: false,
      crimsonThread: 'none',
      holyOfHoliesIncense: false,
      showBullOfferings: false,
    },
    // Before the Temples no causeway is drawn.
    stagingProps: site.causeway ? scene.props : scene.props.filter((key) => key !== 'parah_causeway'),
    audioCue: scene.audioCue,
    en: text('en'),
    he: text('he'),
  }
}

function buildEvent(draft: EventDraft, era: TempleEraId): FestivalEventSpec {
  const known = draft.notes[era]
  const text = (lang: Language): FestivalEventText => {
    const i = LANGUAGES[lang]
    return {
      title: draft.title[i],
      subtitle: draft.subtitle[i],
      badge: draft.badge[i],
      overview: draft.overview[i],
      eraNote: known.text[i],
      citations: known.sources.map((source) => source[lang]),
    }
  }
  return {
    id: draft.id,
    era,
    practice: known.practice,
    en: text('en'),
    he: text('he'),
    stages: draft.stages.map((stage) => stageFor(stage, era, FESTIVAL_SITES[era])),
  }
}

/** Short labels for `FestivalEventSpec.practice`. */
export const FESTIVAL_PRACTICE_LABELS: Readonly<Record<FestivalPractice, { en: string; he: string }>> = {
  recorded: { en: 'Recorded in this era', he: 'מתועד בתקופה זו' },
  commanded: { en: 'Commanded, but not described in this era', he: 'מצווה שאין לה תיאור בתקופה זו' },
  not_practised: { en: 'Not practised in this era', he: 'לא נהג בתקופה זו' },
  awaited: { en: 'For the future House', he: 'לעתיד לבוא' },
}

/** The events as they are shown in the Third Temple, the first era of the app. */
export const FESTIVAL_EVENTS: readonly FestivalEventSpec[] = DRAFTS.map((draft) => buildEvent(draft, 'bayis_shlishi'))

export const FESTIVAL_EVENT_MAP = Object.fromEntries(
  FESTIVAL_EVENTS.map((event) => [event.id, event]),
) as Record<FestivalEventId, FestivalEventSpec>

const built = new Map<string, FestivalEventSpec>()

/** An event with the cameras, the texts and the sources of one era. Repeated calls return the same object. */
export function getEventForEra(id: FestivalEventId, era: TempleEraId): FestivalEventSpec {
  if (era === 'bayis_shlishi') return FESTIVAL_EVENT_MAP[id]
  const key = `${id}:${era}`
  let event = built.get(key)
  if (!event) {
    event = buildEvent(DRAFTS.find((draft) => draft.id === id)!, era)
    built.set(key, event)
  }
  return event
}
