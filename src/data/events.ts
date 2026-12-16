/**
 * The festivals and national gatherings of the Beis HaMikdash, as guided sequences for all six eras.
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
import type { Vec3 } from './dimensions'
import { ERA_LAYOUT, type TempleEraId } from './eras'
import type { SequenceSceneState, SequenceStage } from './sequences'
import type { TorahCitation } from './sources'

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

/** The set pieces. Each belongs to one event, and a stage shows the ones that it lists. */
export type EventStagingKey =
  // Sukkos
  | 'sukkos_lampstands' // golden lampstands, ladders and the young Kohanim who fill them
  | 'sukkos_dancers' // the men who dance, with torches in the air
  | 'sukkos_musicians' // Levi'im with their instruments
  | 'sukkos_trumpeters' // the two Kohanim, at the gate that leads out to the east
  | 'sukkos_altar' // the two silver Sefalim and the willows round the altar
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
  | 'night_hearth' // the fire of Beis HaMoked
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
}

const { mishkan: M, bayis_rishon: R, bayis_sheni: S, bayis_shlishi: T } = ERA_LAYOUT
const add = (a: readonly number[], x: number, y: number, z: number): Vec3 => [a[0]! + x, a[1]! + y, a[2]! + z]
/** Four corners of a rectangle round a centre. */
const square = (c: Vec3, x: number, z: number): readonly Vec3[] =>
  [add(c, -x, 0, -z), add(c, x, 0, -z), add(c, -x, 0, z), add(c, x, 0, z)]

/** On the slope of Har HaMishchah, in a clearing between the olive trees. The terrace of the pyre is level with its foot. */
const MOUNTAIN_PYRE: Vec3 = [1006, 2, 0]
const CAUSEWAY_END = { x1: 993, y1: MOUNTAIN_PYRE[1] }

/** The Mishkan and Shiloh share one plan. The court is 50 amos wide, so every set piece is smaller. */
const tentCourt = (): FestivalSite => {
  const tentFloor = 0.04
  const [ax, , az] = M.altar
  const gate = M.courtyard.x1
  const gathering: Vec3 = [gate - 9, tentFloor, 0]
  return {
    scale: 0.4,
    gathering,
    lampstands: { height: 8.5, at: square([ax + 3, tentFloor, 0], 10, 15) },
    music: [gate - 9, tentFloor, 0],
    eastGate: [gate - 2.6, tentFloor, 0],
    altar: { center: [ax, tentFloor, az], half: 2.5, top: 3.05, foot: 2.5, rampHalf: 1.5, rampEnd: 11.5, willow: 4.6 },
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
  }
}

/** Ezra's Temple and the later one share the plan of Maseches Middos, and the same levels. */
const secondTemple = (): FestivalSite => {
  const secondFloor = { nashim: S.levels.nashim + 0.04, court: S.levels.kohanim + 0.04, yisrael: S.levels.yisrael + 0.04 }
  const [ax, , az] = S.altar
  const gathering: Vec3 = [(S.nashim.x0 + S.nashim.x1) / 2, secondFloor.nashim, 0]
  return {
    scale: 1,
    gathering,
    lampstands: { height: 50, at: square(gathering, 20, 20) },
    music: [S.nashim.x0, secondFloor.nashim, 0],
    eastGate: [S.nashim.x1 - 10, secondFloor.nashim, 0],
    altar: { center: [ax, secondFloor.court, az], half: 14, top: 25, foot: 16, rampHalf: 8, rampEnd: 46, willow: 11 },
    bowlRow: { from: [ax + 18.6, secondFloor.court, -50], to: [ax + 18.6, secondFloor.court, -18], places: 10, rows: 2, gap: 2.9 },
    duchan: [11.6, S.levels.kohanim - 0.5, 0],
    staves: [ax, secondFloor.court, -42.5],
    ox: [S.nashim.x1 + 24, 0.04, 0],
    basket: [ax - 19.5, secondFloor.court, 15],
    loaves: [ax + 19.6, secondFloor.court, 0],
    bimah: { center: gathering, width: 10, height: 3.5 },
    // The outer half of Lishkas HaGazis, which was not holy ground.
    sanhedrin: [-110, S.levels.kohanim + 0.05, S.azarah.halfWidth],
    shofar: [-110, S.levels.kohanim + 0.05, S.azarah.halfWidth - 6.5],
    freedom: gathering,
    hearth: [-93, secondFloor.court, -60.5],
    officer: [-90, secondFloor.court, -50.5],
    meeting: [17.6, secondFloor.yisrael, 0],
    blessing: [-42.5, 18, 0],
    pyre: MOUNTAIN_PYRE,
    doorway: [-70, 27, 0],
    causeway: { x0: 250, y0: -0.04, ...CAUSEWAY_END, z: 0 },
  }
}

/** Every place that a camera or a set piece needs, for each era. */
export const FESTIVAL_SITES: Readonly<Record<TempleEraId, FestivalSite>> = {
  mishkan: tentCourt(),
  shiloh: tentCourt(),
  bayis_rishon: (() => {
    const [ax, , az] = R.altar
    const inner = 0.06
    const outer = 0.03
    // The outer court on the east is 57 amos deep, between the two walls.
    const gathering: Vec3 = [(R.innerCourt.x1 + 3 + R.outerCourt.x1) / 2, outer, 0]
    return {
      scale: 0.85,
      gathering,
      lampstands: { height: R.house.height, at: square(gathering, 14, 18) },
      music: [R.innerCourt.x1 + 6, outer, 0],
      eastGate: [R.outerCourt.x1 - 4, outer, 0],
      altar: { center: [ax, inner, az], half: 10, top: 10.1, foot: 10, rampHalf: 4.5, rampEnd: 41.6, willow: 11 },
      bowlRow: { from: [ax + 13, inner, -44], to: [ax + 13, inner, -12], places: 10, rows: 2, gap: 2.9 },
      duchan: [19.3, 1.53, 0],
      staves: [ax, inner, -44],
      ox: [R.innerCourt.x1 + 22, outer, 0],
      basket: [ax - 13, inner, 12.5],
      loaves: [ax + 18, inner, 0],
      bimah: { center: gathering, width: 10, height: 3.5 },
      sanhedrin: [gathering[0], outer, 44],
      shofar: [gathering[0], outer, 37.5],
      freedom: gathering,
      hearth: [-93, inner, -58],
      officer: [-90, inner, -48],
      meeting: [19, inner, 0],
      blessing: [R.pillarX + 4.5, inner, 0],
      pyre: MOUNTAIN_PYRE,
      doorway: [R.house.x1 + 2, 16.5, 0],
      causeway: { x0: 250, y0: -0.04, ...CAUSEWAY_END, z: 0 },
    }
  })(),
  // Lishkas HaGazis is not built in the model of this era. Sitting is allowed in Ezras Nashim.
  bayis_sheni_ezra: (() => {
    const site = secondTemple()
    const sanhedrin: Vec3 = [60, site.gathering[1], 44]
    return { ...site, sanhedrin, shofar: add(sanhedrin, 0, 0, -6.5) }
  })(),
  // Here Beis HaMoked stands with its hearth in the north, and two chambers stand beside the gate of Nikanor.
  bayis_sheni: (() => {
    const site = secondTemple()
    const [, court] = site.altar.center
    return { ...site, hearth: [-80, court + 0.05, -68.2], officer: [-84, court, -50.5], meeting: [15.6, site.meeting[1], 0] }
  })(),
  bayis_shlishi: (() => {
    const [ax, floor, az] = T.altar
    const gathering: Vec3 = [154, 0, 0]
    return {
      scale: 1,
      gathering,
      lampstands: { height: 50, at: square(gathering, 22, 24) },
      music: [100, 0, 0],
      eastGate: [194, 0, -1],
      altar: { center: [ax, floor, az], half: 14, top: 12.8333, foot: 16, rampHalf: 8, rampEnd: 46, willow: 11 },
      bowlRow: { from: [ax + 18.6, floor, -46], to: [ax + 18.6, floor, -18], places: 10, rows: 2, gap: 2.9 },
      duchan: [35, 5.5, 0],
      staves: [ax, floor, -42.5],
      ox: [146, 0, -1.6],
      basket: [ax - 19.6, floor, 14.4],
      loaves: [ax + 23, floor, -3.6],
      // North of the paved way, because the stream runs along its south side.
      bimah: { center: [154, 0, -12], width: 10, height: 3.5 },
      sanhedrin: [140, 0, 46],
      shofar: [140, 0, 39.5],
      freedom: [150, 0, -12],
      hearth: [-33, floor, -35],
      officer: [-30, floor, -25],
      meeting: [28, floor, 0],
      blessing: [-42.5, 5.5, 0],
      pyre: MOUNTAIN_PYRE,
      doorway: [-70, 19, 0],
      // The stream leaves the mountain at the middle of the gate, so the causeway starts north of it.
      causeway: { x0: 279, y0: -3.5, ...CAUSEWAY_END, z: -9 },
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
  zecharyah: ['Zecharyah', 'זכריה'],
  tehillim: ['Tehillim', 'תהלים'],
  ezra: ['Ezra', 'עזרא'],
  nechemyah: ['Nechemyah', 'נחמיה'],
  divrei1: ['Divrei HaYamim I', 'דברי הימים א׳'],
  divrei2: ['Divrei HaYamim II', 'דברי הימים ב׳'],
  rashiVayikra: ['Rashi, Vayikra', 'רש״י ויקרא'],
  rashiBamidbar: ['Rashi, Bamidbar', 'רש״י במדבר'],
  rashiYoma: ['Rashi, Yoma', 'רש״י יומא'],
  sifriDevarim: ['Sifri, Devarim', 'ספרי דברים'],
  mBikkurim: ['Mishnah Bikkurim', 'משנה ביכורים'],
  mPesachim: ['Mishnah Pesachim', 'משנה פסחים'],
  mSukkah: ['Mishnah Sukkah', 'משנה סוכה'],
  mRoshHashanah: ['Mishnah Rosh Hashanah', 'משנה ראש השנה'],
  mSotah: ['Mishnah Sotah', 'משנה סוטה'],
  mSanhedrin: ['Mishnah Sanhedrin', 'משנה סנהדרין'],
  mMenachos: ['Mishnah Menachos', 'משנה מנחות'],
  mArachin: ['Mishnah Arachin', 'משנה ערכין'],
  mTamid: ['Mishnah Tamid', 'משנה תמיד'],
  mMiddos: ['Mishnah Middos', 'משנה מידות'],
  mParah: ['Mishnah Parah', 'משנה פרה'],
  bPesachim: ['Bavli Pesachim', 'בבלי פסחים'],
  bSukkah: ['Bavli Sukkah', 'בבלי סוכה'],
  bRoshHashanah: ['Bavli Rosh Hashanah', 'בבלי ראש השנה'],
  bTaanis: ['Bavli Taanis', 'בבלי תענית'],
  bChagigah: ['Bavli Chagigah', 'בבלי חגיגה'],
  bSotah: ['Bavli Sotah', 'בבלי סוטה'],
  bMenachos: ['Bavli Menachos', 'בבלי מנחות'],
  bArachin: ['Bavli Arachin', 'בבלי ערכין'],
  ySukkah: ['Yerushalmi Sukkah', 'ירושלמי סוכה'],
  tefillah: ['Rambam, Hilchos Tefillah UNesias Kapayim', 'רמב״ם הלכות תפילה ונשיאת כפים'],
  shofar: ['Rambam, Hilchos Shofar', 'רמב״ם הלכות שופר'],
  lulav: ['Rambam, Hilchos Lulav', 'רמב״ם הלכות לולב'],
  bikkurim: ['Rambam, Hilchos Bikkurim', 'רמב״ם הלכות ביכורים'],
  shemittah: ['Rambam, Hilchos Shemittah VeYovel', 'רמב״ם הלכות שמיטה ויובל'],
  habechirah: ['Rambam, Hilchos Beis HaBechirah', 'רמב״ם הלכות בית הבחירה'],
  temidin: ['Rambam, Hilchos Temidin UMusafin', 'רמב״ם הלכות תמידין ומוספין'],
  korbanPesach: ['Rambam, Hilchos Korban Pesach', 'רמב״ם הלכות קרבן פסח'],
  chagigah: ['Rambam, Hilchos Chagigah', 'רמב״ם הלכות חגיגה'],
  parah: ['Rambam, Hilchos Parah Adumah', 'רמב״ם הלכות פרה אדומה'],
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
  eras?: Partial<Record<TempleEraId, SceneChange>>
}

/** What one era changes. `more` adds sources and keeps the others. */
type SceneChange = Partial<Scene> & { more?: readonly Source[] }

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

/** One change for both tents. The text names the place: "in the Mishkan" or "at Shiloh". */
const tents = (change: (here: Both) => SceneChange) => ({
  mishkan: change(['in the Mishkan', 'במשכן']),
  shiloh: change(['at Shiloh', 'בשילה']),
})

// ---------------------------------------------------------------------------
// Sukkos
// ---------------------------------------------------------------------------

const atGathering = (site: FestivalSite): Vec3 => site.gathering
const atAltar = (site: FestivalSite): Vec3 => site.altar.center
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
    mishkan: note('commanded', [
      'No source describes this celebration in the Mishkan. The willow and the libation of water are laws that Moshe received at Sinai. The lamps are drawn small here, to compare this court with the later ones.',
      'אין בידינו מקור המתאר את השמחה הזאת במשכן. הערבה וניסוך המים הם הלכה למשה מסיני. המנורות מוצגות כאן בקטן, כדי להשוות את החצר הזאת לחצרות שאחריה.',
    ], sinaiWillow),
    shiloh: note('commanded', [
      'Shoftim speaks of a yearly festival of Hashem at Shiloh, when the young women went out to dance. It does not name the festival and does not mention lamps. The lamps are drawn small here, for comparison.',
      'בספר שופטים נזכר חג ה׳ בשילה מימים ימימה, ובנות שילה יוצאות לחול במחולות. הכתוב אינו מפרש איזה חג הוא ואינו מזכיר מנורות. המנורות מוצגות כאן בקטן, לשם השוואה.',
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
      look: atGathering, shot: [[56, 10, 3], [-8, 28, 0], 62],
      shots: { tent: [[24, 13, 10], [-10, 3.5, -1], 52], shiloh: [[25, 19, 9], [-9, 2, -1], 50], bayis_rishon: [[58, 24, 4], [-10, 14, 0], 52], bayis_shlishi: [[46, 7, 84], [-29, 21, 0], 62] },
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
          subtitle: ['Drawn small, for comparison', 'מוצגות בקטן, לשם השוואה'],
          narration: [
            `In the Second Temple the people prepared Ezras Nashim after the first day of the festival. Young Kohanim climbed ladders and poured oil into four golden bowls at the top of each lampstand. No source places such lamps ${here}. They are drawn small here, for comparison.`,
            `בבית השני התקינו בעזרת נשים תיקון גדול במוצאי יום טוב הראשון של חג. פרחי כהונה עלו בסולמות ויצקו שמן לארבעת ספלי הזהב שבראש כל מנורה. אין מקור למנורות כאלה ${hereHe}, והן מוצגות כאן בקטן לשם השוואה.`,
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
        'Pious men and men of good deeds dance with burning torches in their hands. It is told of Rabban Shimon ben Gamliel that he threw eight torches in turn, and none touched another. On the fifteen steps the Levi’im play harps, lyres, cymbals, trumpets and countless other instruments.',
        'חסידים ואנשי מעשה מרקדים באבוקות של אור שבידיהם. אמרו עליו על רבן שמעון בן גמליאל שהיה נוטל שמונה אבוקות, זורק אחת ונוטל אחת, ואין אחת נוגעת בחברתה. על חמש עשרה המעלות מנגנים הלויים בכינורות, בנבלים, במצלתיים, בחצוצרות ובכלי שיר בלא מספר.',
      ],
      sources: [
        src('mSukkah', '5:4', 'ה, ד', 'The dancers with their torches, and the Levi’im on fifteen steps.', 'המרקדים באבוקות, והלויים על חמש עשרה מעלות.'),
        src('bSukkah', '53a', 'נג ע״א', 'Rabban Shimon ben Gamliel and the eight torches.', 'רבן שמעון בן גמליאל ושמונה האבוקות.'),
        src('mMiddos', '2:5', 'ב, ה', 'Fifteen steps, like the fifteen Songs of Ascents.', 'חמש עשרה מעלות כנגד חמישה עשר שיר המעלות שבתהלים.'),
        src('lulav', '8:12–14', 'ח, יב–יד', 'The great sages of Israel danced, and the people came to see and to hear.', 'גדולי חכמי ישראל היו מרקדים, וכל העם באים לראות ולשמוע.'),
      ],
      eras: {
        mishkan: {
          narration: [
            'In the Second Temple pious men and men of good deeds danced with burning torches in their hands, and the Levi’im played harps, lyres, cymbals and trumpets on the fifteen steps. No source describes such a night in the Mishkan. The scene is shown here for comparison.',
            'בבית השני רקדו חסידים ואנשי מעשה באבוקות של אור שבידיהם, והלויים ניגנו בכינורות, בנבלים, במצלתיים ובחצוצרות על חמש עשרה המעלות. אין מקור המתאר לילה כזה במשכן, והמעמד מוצג כאן לשם השוואה.',
          ],
        },
        shiloh: {
          narration: [
            'Shoftim tells that the young women of Shiloh danced at the yearly festival. The torch dance is known from the Second Temple, where pious men and men of good deeds danced with burning torches and the Levi’im played harps, lyres and cymbals. It is shown here for comparison.',
            'בספר שופטים מסופר שבנות שילה יצאו לחול במחולות בחג ה׳. ריקוד האבוקות ידוע מן הבית השני, שבו רקדו חסידים ואנשי מעשה באבוקות של אור והלויים ניגנו בכינורות, בנבלים ובמצלתיים. הוא מוצג כאן לשם השוואה.',
          ],
        },
        bayis_rishon: {
          narration: [
            'The Yerushalmi places this joy in the First Temple too. The Mishnah describes it in the Second: pious men and men of good deeds dance with burning torches in their hands, and the Levi’im play harps, lyres, cymbals, trumpets and countless other instruments.',
            'בירושלמי נזכרת השמחה הזאת גם בימי הבית הראשון. המשנה מתארת אותה בבית השני: חסידים ואנשי מעשה מרקדים באבוקות של אור שבידיהם, והלויים מנגנים בכינורות, בנבלים, במצלתיים, בחצוצרות ובכלי שיר בלא מספר.',
          ],
          more: [src('ySukkah', '5:1', 'ה, א', 'Yonah ben Amitai at Simchas Beis HaSho’evah.', 'יונה בן אמיתי בשמחת בית השואבה.')],
        },
        bayis_shlishi: {
          narration: [
            'As in the Second Temple, pious men and men of good deeds dance with burning torches in their hands. The Levi’im play harps, lyres, cymbals, trumpets and countless other instruments. Here they stand on the eight steps of the inner gate.',
            'כבימי הבית השני, חסידים ואנשי מעשה מרקדים באבוקות של אור שבידיהם. הלויים מנגנים בכינורות, בנבלים, במצלתיים, בחצוצרות ובכלי שיר בלא מספר. כאן הם עומדים על שמונה מעלות השער הפנימי.',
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
        ...tents(() => ({
          subtitle: ['At the gate of the court', 'בשער החצר'],
          narration: [
            'In the Second Temple two Kohanim sounded their trumpets at cock-crow and walked to the east gate. There they turned west and said: “Our eyes are to Hashem.” The scene is shown here at the gate of the court. Moshe was commanded in the wilderness to make the two silver trumpets.',
            'בבית השני תקעו שני כהנים בחצוצרות בקריאת הגבר והלכו עד שער המזרח. שם הפכו פניהם למערב ואמרו: ״לה׳ עינינו״. המעמד מוצג כאן בשער החצר. את שתי חצוצרות הכסף נצטווה משה לעשות במדבר.',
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
      id: 'sukkos_nisuch_hamayim', durationSec: 16, lighting: 'tamid_morning', audioCue: 'water',
      props: ['sukkos_altar', 'sukkos_libation'],
      look: atHorn, shot: [[-5, 4.4, 8.4], [1.8, 1.8, -1.6], 42],
      shots: { tent: [[-4.6, 2.6, 5.6], [0.9, 1.1, -0.9], 48] },
      title: ['The libation of water', 'ניסוך המים'],
      subtitle: ['Two silver bowls at the south-west corner', 'שני ספלי כסף בקרן דרומית מערבית'],
      badge: ['Morning', 'שחרית'],
      narration: [
        'A Kohen fills a golden flask with three log of water from the Shiloach. Trumpets sound as he enters through the Water Gate. He goes up the ramp, turns left and pours the water into the western silver bowl. The wine is poured into the eastern one. The people call: “Raise your hand!”',
        'כהן ממלא מן השילוח צלוחית של זהב המחזיקה שלושה לוגים. הגיעו לשער המים – תוקעים, מריעים ותוקעים. הוא עולה בכבש, פונה לשמאלו ויוצק את המים בספל הכסף המערבי, והיין ניצוק בספל המזרחי. והעם קורא: ״הגבה ידך!״',
      ],
      sources: [
        src('mSukkah', '4:9', 'ד, ט', 'One spout is narrow and one is wide, so that the water and the wine run out together. Rabbi Yehudah says that the bowls were of plaster.', 'חוטם אחד דק ואחד מעובה, כדי שיהיו המים והיין כלים בבת אחת. רבי יהודה אומר: של סיד היו.'),
        src('temidin', '10:6–8', 'י, ו–ח', 'The libation of water on all seven days, with the wine of the morning Tamid.', 'ניסוך המים כל שבעה, עם ניסוך היין של תמיד של שחר.'),
        src('bSukkah', '48b', 'מח ע״ב', 'From the verse “You shall draw water with joy”. The people watch, because a Sadducee once poured the water on his feet.', '״ושאבתם מים בששון״. צדוקי אחד ניסך על רגליו, ולכן אומרים לו ״הגבה ידך״.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          narration: [
            `The libation of water is a law that Moshe received at Sinai. The Mishnah describes it in the Second Temple: three log of water from the Shiloach in a golden flask, poured at the south-west corner into a silver bowl, beside the wine. How it was done ${here} is not recorded.`,
            `ניסוך המים הוא הלכה למשה מסיני. במשנה הוא מתואר בבית השני: שלושה לוגים מן השילוח בצלוחית של זהב, והם ניצוקים בקרן דרומית מערבית לספל של כסף, לצד היין. כיצד נעשה הדבר ${hereHe} לא נתפרש.`,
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
        'Tall willow branches from Motza stand at the sides of the altar, with their tops bent over its edge. Each day the Kohanim circle the altar once and say: “Please, Hashem, save us!” On the seventh day they circle it seven times. As they leave they say: “Beauty to you, altar!”',
        'מורביות של ערבה מן המוצא זקופות בצדי המזבח וראשיהן כפופים על גביו. בכל יום מקיפים הכהנים את המזבח פעם אחת ואומרים ״אנא ה׳ הושיעה נא״, וביום השביעי מקיפים אותו שבע פעמים. בשעת פטירתם הם אומרים: ״יופי לך מזבח, יופי לך מזבח״.',
      ],
      sources: [
        src('mSukkah', '4:5', 'ד, ה', 'The willows, the trumpets and the circuits.', 'הערבה, התקיעות וההקפות.'),
        src('bSukkah', '45a', 'מה ע״א', 'The branches are eleven amos high. They stand on the Yesod, so that they bend an amah over the altar.', 'גבוהות אחת עשרה אמה, ועומדות על היסוד, כדי שיהיו גוחות על המזבח אמה.'),
        src('lulav', '7:20–23', 'ז, כ–כג', 'The circuit is made with the lulav in hand.', 'מקיפים את המזבח ולולביהם בידיהם.'),
      ],
      eras: tents(() => ({
        subtitle: ['A law given at Sinai', 'הלכה למשה מסיני'],
        narration: [
          'The willow is a law that Moshe received at Sinai. In the Second Temple tall branches stood at the sides of the altar with their tops bent over it. The Kohanim circled it once each day, and seven times on the seventh day. This altar is only three amos high, so the branches are shorter here.',
          'מצוות הערבה היא הלכה למשה מסיני. בבית השני זקפו מורביות גבוהות בצדי המזבח וראשיהן כפופים על גביו, והכהנים הקיפו אותו פעם אחת בכל יום ושבע פעמים ביום השביעי. גובה המזבח שלפנינו שלוש אמות בלבד, ולכן הענפים כאן קצרים יותר.',
        ],
        more: [sinaiWillow],
      })),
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
      shots: { tent: [[-3, 8, -20], [9, 1, -6], 55], bayis_rishon: [[31, 8, -22.5], [5, -1, -56], 55], bayis_shlishi: [[47, 7, -20], [14, 0, -50], 55] },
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
      shots: { tent: [[-8, 4.6, -7], [0.5, 1.8, 1], 46] },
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
      look: (site) => site.duchan, shot: [[-5, 4, 19], [1, 1.8, -2], 46],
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
        'Iron hooks are fixed in the walls and pillars, and the offerings are hung on them to be flayed. Whoever finds no place takes a thin, smooth staff. He rests it on his own shoulder and on his friend’s, and they hang the offering between them. When the third group leaves, the Azarah is washed with water.',
        'אונקליות של ברזל קבועות בכתלים ובעמודים, ובהן תולים את הפסחים ומפשיטים. מי שאין לו מקום נוטל מקל דק וחלק, מניח על כתפו ועל כתף חברו, ותולה ומפשיט. כשיוצאת הכת השלישית רוחצים במים את העזרה.',
      ],
      sources: [
        src('mPesachim', '5:8–9', 'ה, ח–ט', 'The iron hooks, the thin smooth staves, and the washing of the Azarah.', 'האונקליות, המקלות הדקים והחלקים, והדחת העזרה.'),
        src('mMiddos', '3:5', 'ג, ה', 'North of the altar stand eight short pillars with blocks of cedar, iron hooks and marble tables.', 'בצפון המזבח שמונה עמודים ננסים, רביעים של ארז, אונקליות של ברזל ושולחנות של שיש.'),
        src('korbanPesach', '1:14–15', 'א, יד–טו', 'The hooks and staves, and the washing after the third group.', 'התלייה וההפשטה, ורחיצת העזרה אחרי הכת השלישית.'),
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
      shots: { tent: [[-8.5, 4.5, 8.5], [5, 1.8, -1], 46] },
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
        'Two loaves of new wheat are baked as chametz. Each is seven tefachim long, four wide and four fingers high, with horns at its corners. The Kohen puts them with the two lambs, lays his hands beneath and waves them out and back, up and down. One loaf goes to the Kohen Gadol, and all the other Kohanim share the second.',
        'שתי הלחם באות מן החיטה החדשה ונאפות חמץ. אורך כל אחת שבעה טפחים, רוחבה ארבעה וגובהה ארבע אצבעות, ולה קרנות. הכהן נותן אותן אצל שני הכבשים, מניח ידיו מלמטה ומניף: מוליך ומביא, מעלה ומוריד. כהן גדול נוטל אחת מהן, והשנייה מתחלקת לכל המשמרות.',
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
      shots: { bayis_sheni: [[11.4, 8.6, 10.6], [-28, 8, -4], 66] },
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
      shots: { tent: [[-9, 9, -15], [0, 1.5, 3], 50] },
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
      shots: { tent: [[-5, 3.4, -5.4], [0.6, 2.9, 1.2], 48] },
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
    'Kohanim and Levi’im guard the Mikdash through the night. Before dawn two groups walk through the Azarah with torches. In the morning trumpets sound over the Musaf of Rosh Chodesh, and the Kohanim bless the people.',
    'כהנים ולויים שומרים על המקדש כל הלילה. לפני עלות השחר עוברות שתי כיתות בעזרה לאור אבוקות. בבוקר תוקעים בחצוצרות על קרבן המוסף של ראש חודש, והכהנים מברכים את העם.',
  ],
  notes: {
    mishkan: note('recorded', [
      'Moshe, Aharon and his sons camped east of the Mishkan and kept its watch, and the families of Levi camped on the other three sides. The Mishkan was set up on Rosh Chodesh Nissan. On that day Aharon raised his hands toward the people and blessed them.',
      'משה, אהרן ובניו חנו ממזרח למשכן ושמרו את משמרתו, ומשפחות הלויים חנו בשלושת הצדדים האחרים. המשכן הוקם בראש חודש ניסן. בו ביום נשא אהרן את ידיו אל העם ובירך אותם.',
    ],
    src('bamidbar', '3:23–38', 'ג, כג–לח', 'Where Moshe, Aharon and the Levi’im camped.', 'מקומות החנייה של משה, אהרן והלויים.'),
    src('vayikra', '9:22', 'ט, כב', 'Aharon blesses the people.', '״וישא אהרן את ידו אל העם ויברכם״.'),
    src('rashiVayikra', '9:1', 'ט, א', 'The eighth day was Rosh Chodesh Nissan.', '״הוא ראש חודש ניסן״.')),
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
      shots: { tent: [[15, 4.6, -9], [-2, 2.2, -15.5], 52], bayis_sheni: [[4.5, 4.6, 11.5], [1.5, 2, -12], 55] },
      title: ['The night watch', 'משמר הלילה'],
      subtitle: ['Guards in twenty-four places', 'שומרים בעשרים וארבעה מקומות'],
      badge: ['Night', 'לילה'],
      narration: [
        'Kohanim watch in three places and Levi’im in twenty-one. The officer of Har HaBayis goes round to every post with burning torches before him. A guard who is awake stands and says: “Officer of Har HaBayis, peace to you.” In Beis HaMoked a fire burns all night to warm the Kohanim.',
        'בשלושה מקומות הכהנים שומרים, והלויים בעשרים ואחד מקום. איש הר הבית מחזר על כל משמר ומשמר ואבוקות דולקות לפניו. השומר עומד ואומר לו: ״איש הר הבית, שלום עליך״. בבית המוקד בוערת מדורה כל הלילה, והכהנים מתחממים בה.',
      ],
      sources: [
        src('mMiddos', '1:1–2', 'א, א–ב', 'The places of the watch. Whoever slept was struck with a staff, and his cloak could be burned.', 'מקומות השמירה. הישן לוקה במקלו של הממונה, ורשות יש לו לשרוף את כסותו.'),
        src('mTamid', '1:1', 'א, א', 'Beis HaMoked, its dome and its ledges of stone.', 'בית המוקד, הכיפה ורובדי האבן.'),
        src('habechirah', '8:4–10', 'ח, ד–י', 'The list of the posts.', 'רשימת מקומות השמירה.'),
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
      shots: { tent: [[5.4, 4.6, 0.8], [-10, 1.8, -0.4], 64] },
      title: ['The round before dawn', 'הבדיקה לפני עלות השחר'],
      subtitle: ['“Peace! All is at peace.”', '״שלום, הכל שלום״'],
      badge: ['Before dawn', 'לפני עלות השחר'],
      narration: [
        'The officer opens the small door of Beis HaMoked and enters the Azarah. The Kohanim follow with two torches and divide into two groups. One goes east along the colonnade and one goes west, and they check as they go. They meet at the chamber of the chavitin and say: “Peace! All is at peace.”',
        'הממונה פותח את הפשפש ונכנס מבית המוקד לעזרה. הכהנים נכנסים אחריו ושתי אבוקות של אור בידם, ונחלקים לשתי כיתות. אלו הולכים באכסדרה דרך המזרח, ואלו הולכים באכסדרה דרך המערב, ובודקים והולכים. הגיעו לבית עושי חביתים, אמרו: ״שלום, הכל שלום״.',
      ],
      sources: [
        roundBeforeDawn,
        src('habechirah', '8:11', 'ח, יא', 'The round before dawn.', 'סדר הבדיקה לפני עלות השחר.'),
        src('mMiddos', '1:4', 'א, ד', 'The chamber of the chavitin is beside the east gate of the Azarah.', 'לשכת עושי חביתים ליד השער המזרחי של העזרה.'),
      ],
      eras: {
        ...tents(([here, hereHe]) => ({
          narration: [
            `The Mishnah describes this round in the Second Temple. Kohanim enter before dawn with two torches and divide into two groups, one to the east and one to the west. When they meet they say: “Peace! All is at peace.” No source describes such a round ${here}.`,
            `המשנה מתארת את הבדיקה הזאת בבית השני. הכהנים נכנסים לפני עלות השחר ושתי אבוקות בידם, ונחלקים לשתי כיתות, אחת למזרח ואחת למערב. כשהם נפגשים הם אומרים: ״שלום, הכל שלום״. אין מקור לבדיקה כזאת ${hereHe}.`,
          ],
          sources: [roundBeforeDawn],
        })),
        bayis_rishon: {
          narration: [
            'The Mishnah describes this round in the Second Temple. Kohanim enter before dawn with two torches and divide into two groups, one to the east and one to the west, and they check the court as they go. When they meet they say: “Peace! All is at peace.” The same round is shown here.',
            'המשנה מתארת את הבדיקה הזאת בבית השני. הכהנים נכנסים לפני עלות השחר ושתי אבוקות בידם, ונחלקים לשתי כיתות, אחת למזרח ואחת למערב, ובודקים והולכים. כשהם נפגשים הם אומרים: ״שלום, הכל שלום״. אותה בדיקה מוצגת כאן.',
          ],
          sources: [roundBeforeDawn],
        },
        bayis_shlishi: {
          narration: [
            'As in the Second Temple, Kohanim enter the court before dawn with two torches and divide into two groups. One goes round by the east and one by the west, and they check as they go. When they meet they say: “Peace! All is at peace.”',
            'כבבית השני, נכנסים הכהנים לחצר לפני עלות השחר ושתי אבוקות בידם, ונחלקים לשתי כיתות. אלו הולכים דרך המזרח ואלו דרך המערב, ובודקים והולכים. כשהם נפגשים הם אומרים: ״שלום, הכל שלום״.',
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
        'Witnesses have seen the new moon. The head of Beis Din says “Sanctified!”, and all the people answer: “Sanctified, sanctified!” Two Kohanim sound silver trumpets over the Musaf of two bulls, a ram and seven lambs. The Levi’im sing the song of Rosh Chodesh. Israel says Hallel on this day by custom.',
        'העדים ראו את הלבנה בחידושה. ראש בית דין אומר ״מקודש״, וכל העם עונים אחריו: ״מקודש, מקודש״. שני כהנים תוקעים בחצוצרות של כסף על קרבן המוסף, פרים שניים, איל אחד ושבעה כבשים. הלויים אומרים את שיר ראש החודש. אמירת ההלל ביום זה היא מנהג.',
      ],
      sources: [
        trumpetsOverMusaf, musafOffering,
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
        'After the incense the Kohanim stand on the steps of the Ulam. They raise their hands above their heads and say the three verses as one blessing, with the Name as it is written. The Kohen Gadol does not raise his hands above the Tzitz. Later, at every pause in the song of the Levi’im, the people bow.',
        'לאחר הקטורת עומדים הכהנים על מעלות האולם. הם נושאים את ידיהם על גבי ראשיהם, מברכים את שלושת הפסוקים ברכה אחת, ואומרים את השם ככתבו. כהן גדול אינו מגביה את ידיו למעלה מן הציץ. אחר כך, בכל פרק שבשיר הלויים, משתחווה העם.',
      ],
      sources: [
        blessingWords, templeBlessing,
        src('tefillah', '14:9–10', 'יד, ט–י', 'The order of the blessing in the Mikdash.', 'סדר הברכה במקדש.'),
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
        'A causeway leads from Har HaBayis to Har HaMishchah. It is built of arches above arches, with each arch set over a solid pier, so that impurity from a hidden grave cannot rise through it. The heifer, the Kohen who will burn it and all who help him cross here. The elders of Israel walk ahead to the mountain.',
        'כבש היו עושים מהר הבית להר המשחה, כיפין על גבי כיפין וכיפה כנגד האוטם, מפני קבר התהום. בו יוצאים הכהן השורף את הפרה, הפרה וכל מסעדיה להר המשחה. זקני ישראל מקדימים ברגליהם להר.',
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
// Assembly
// ---------------------------------------------------------------------------

const DRAFTS = [SUKKOS, PESACH, SHAVUOS, HAKHEL, YOVEL, ROSH_CHODESH, PARAH_ADUMAH] as const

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
  const own = draft.shots?.[era] ?? (era === 'mishkan' || era === 'shiloh' ? draft.shots?.tent : undefined)
  const [pos, target, fov] = own ?? draft.shot
  const size = own || Math.hypot(...pos) < NEAR_SHOT ? 1 : site.scale
  const point = (offset: Vec3): Vec3 => add(at, offset[0] * size, offset[1] * size, offset[2] * size)
  return {
    id: draft.id,
    durationSec: draft.durationSec,
    cameraAmos: { pos: point(pos), target: point(target), fov },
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
    audioCue: draft.audioCue,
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

/** The seven events as they are shown in the Third Temple, the first era of the app. */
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
