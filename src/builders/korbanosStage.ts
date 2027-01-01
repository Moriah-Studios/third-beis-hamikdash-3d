/**
 * Seder HaKorbanos on the stage: the props, the people and the blood of the ten rites of `korbanos.ts`, in the classroom view and in
 * the realistic view, in all seven eras.
 *
 * Everything is placed from the data of the era (`dimensions.ts`, `eras.ts`, `sequences.ts`), never from the numbers of one House: the
 * altar, its Yesod, the red line (Chut HaSikra), the Sovev, the horns (Karnos), the Kevesh, the rings, the eight marble tables, the golden
 * altar and the Paroches all follow `siteFor(era)`. The earlier houses have no red line and no tables of Beis HaMitbachayim in the
 * sources, so they show only what the Torah and the Mishnah say there (`korbanos.ts`).
 *
 * The view of the rites is the one the caller chooses. Each rite is a feature with four layers:
 *   `base`      both views;       `classroom` the clean marks of the classroom view;
 *   `overlay`   the realistic blood and the realistic work, which the Tamid and Yom Kippur also show in the realistic view;
 *   `realistic` the rest of the realistic view;  `crew` the Kohanim and the owners of the rite (the daily cast has its own).
 *
 * No lights are added, every standard material defines `TB_NO_POINT_LIGHTS`, and the animated parts are instanced standard meshes, so
 * that WebGL2 and WebGPU draw the same picture. Static parts are merged by material. All that the stage creates is freed in `dispose`.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { AMAH, BEIS_HAMITBACHAYIM, KEVESH, MIZBEACH_HAOLAH, MIZBEACH_HAZAHAV, PARTITION } from '../data/dimensions'
import { EARLY_RAMP, ERA_LAYOUT, type TempleEraId } from '../data/eras'
import { isKorbanStageKind, KORBAN_EAST_AMOS, type KorbanStageKind } from '../data/korbanos'
import { getEraKohenGadolSpotAmos, getEraRitePlaceAmos, getSequenceForEra, isKorbanSequenceId, type AvodahRealismMode, type SequenceSceneState } from '../data/sequences'
import type { MaterialLibrary } from '../materials/textures'
import type { FluidCache, FluidPlay, FluidPost, FluidRite } from './bloodFluidCache'
import { SPRINKLING } from './kohanim'
import type { HumanGround, HumanPalm } from './humanRigGait'
import { heroHumanPose, type HeroHumanPose } from './sculptedHumanLoader'

type P3 = readonly [number, number, number]
const A = AMAH
const TAU = Math.PI * 2
const { lerp, clamp, smoothstep } = THREE.MathUtils
const fract = (x: number): number => x - Math.floor(x)
/** Amos to metres. */
const m3 = ([x, y, z]: P3): THREE.Vector3 => new THREE.Vector3(x * A, y * A, z * A)
const hash = (i: number): number => fract(Math.sin(i * 127.1 + 311.7) * 43758.5453)

export type KorbanosFeatureId = 'semichah' | 'zerikah' | 'karnos' | 'pnimis' | 'pnimis_yk' | 'devir_yk' | 'hefsheit' | 'todah' | 'menachos' | 'haof' | 'asham' | 'bechor_maaser'
  | 'semichah_ewe' | 'semichah_elders' | 'semichah_kalim' | 'todah_loaves' | 'tenufah' | 'eating' | 'shirayim_west'

/** Animals of the rites, built by the caller from the beasts of the Avodah. Each call returns a new one, which the stage frees. */
export interface KorbanBeasts {
  /** `headWest`: the body looks to the south (+Z) and the head is turned to the west (`turnHeadWest`), as at the Semichah. */
  bull: (headWest?: boolean) => THREE.Object3D
  lamb: (headWest?: boolean) => THREE.Object3D
  /**
   * Called with each bird that a Kohen holds: a simple dove or pigeon in a group of its own, which looks to +Z. The caller may put a finer
   * one in its place that stands on y = 0 of that group, as `korban_dove_sculpt` does: the fingers are placed round that one.
   */
  bird?: (simple: THREE.Group) => void
  /** Called with each simple person of the stage. The caller may put a sculpt in the place of the body: what the hands hold stays in view. */
  human?: (person: KorbanPerson) => void
  /** The Kohen Gadol who sprinkles the blood that this stage draws. Without him the blood leaves a fixed place before his station. */
  sprinkler?: Sprinkler
  /** Called before the stage frees its rites, so that the caller takes back what it hung on the animals: the stage frees every shape that is still below one. */
  onClear?: () => void
}

/** The Kohen Gadol at the Haza'ah. The stage keeps the clock of his strokes (`KorbanosStage.strokes`), and he tells it where his finger is. */
export interface Sprinkler {
  /** The seconds since he came to the place at which he sprinkles on Yom Kippur, at time `t` of the stage. */
  since: (t: number) => number
  /**
   * Puts the tip of his right forefinger into `out`, in metres of the stage: where it is at time `t` of the stage, when the clock of his strokes stands at
   * `clock`. It returns false when nobody sprinkles there.
   */
  fingertip: (t: number, clock: number, out: THREE.Vector3) => boolean
}

/** One who stands or walks on the stage, in a group of his own: his feet at y = 0 and his face to +Z, in metres. */
export interface KorbanPerson {
  readonly group: THREE.Group
  readonly kohen: boolean
  /** The children of the group that are his simple body. The others are the shadow at his feet and what his hands hold. */
  readonly body: ReadonlySet<THREE.Object3D>
  /** Where his hands are and how he leans, in the frame of the group. The stage keeps it up to date. */
  readonly pose: HeroHumanPose
  /** What he looks at, in the frame of the group. */
  readonly look?: THREE.Vector3
  /** The stage draws his right hand, whose fingers hold a bird. */
  readonly ownHandR: boolean
  /** The slope on which he stands or walks. */
  readonly ground?: HumanGround
  /** The beast on whose head both his palms press. */
  readonly handsOn?: THREE.Object3D
  /** A sculpt, whose robe is wider, stands here and not at the origin of the group. */
  readonly sculptAt?: readonly [number, number, number]
}

export interface KorbanosStage {
  readonly group: THREE.Group
  /** Show what `state` calls for in `era` in the chosen view: a rite of Seder HaKorbanos, or the realistic blood of the Tamid and of Yom Kippur. */
  apply: (state: SequenceSceneState, era: TempleEraId, realism: AvodahRealismMode) => void
  update: (elapsedSeconds: number) => void
  /** Where the Kevesh of the third House lies (Middos 3:3; Yechezkel 43:17). It takes effect with the next `apply`. */
  setKeveshDirection: (dir: 'south' | 'east') => void
  /** Where the clock of the strokes (`SPRINKLING` in kohanim.ts) stands at time `t`, when the stage draws the blood of a Haza'ah. Else null. */
  strokes: (t: number) => number | null
  dispose: () => void
  /** For tests: the features that are shown now, with their mode. */
  shown: () => readonly { id: KorbanosFeatureId; mode: 'stage' | 'overlay' }[]
}

// ---------------------------------------------------------------------------
// The place of each era
// ---------------------------------------------------------------------------

type Corner = 'NE' | 'SE' | 'NW' | 'SW'
const SIGN: Readonly<Record<Corner, readonly [number, number]>> = { NE: [1, -1], SE: [1, 1], NW: [-1, -1], SW: [-1, 1] }
/** The order of the four horns: always turning to the right, along the Sovev (Zevachim 5:3). */
const DERECH_YAMIN: readonly Corner[] = ['SE', 'NE', 'NW', 'SW']

interface Site {
  era: TempleEraId
  /** The stone altar of the Second and Third Houses, with the red line, the Yesod and the Sovev. */
  stone: boolean
  /** Centre of the altar, and the floor of the court about it, on which everyone stands. */
  ax: number
  base: number
  /** The wall that the lower blood strikes, and the wall of the top. */
  half: number
  /** The edge of that wall. */
  cut: Cut
  upperHalf: number
  yesodHalf: number
  yesodTop: number
  chutY: number | null
  sovevY: number | null
  /** The band below the red line (or below the Karkov, or the middle of the wall) where the lower gifts land. */
  lowBand: readonly [number, number]
  topY: number
  hornC: number
  hornR: number
  hornH: number
  /**
   * The Kevesh as it is built, in a frame of its own in which it lies on the south: `z` falls from its foot to its head. By the plain sense of
   * Yechezkel 43:17 it is `east`, and then the same slope, a little narrower, is turned by a quarter about the middle of the altar.
   */
  ramp: { zFoot: number; zHead: number; yFoot: number; yHead: number; halfW: number; east: boolean }
  /** Height of the top of the altar, `d` amos from its middle toward the nearest side. */
  deck: (d: number) => number
  pyre: P3
  pyreR: number
  rings: readonly P3[] | null
  tables: readonly P3[] | null
  pillars: readonly P3[] | null
  hookY: number
  keveshTable: P3 | null
  lavers: readonly P3[]
  /** The two openings at the south-western corner of the Yesod (Middos 3:2). */
  holes: readonly P3[] | null
  slaughter: P3
  golden: P3
  /** The four horns of the golden altar, from its centre. */
  goldHorns: readonly P3[]
  paroches: { x: number; floor: number }
  /** The walk to the south-western Yesod, which stands at the height of the Yesod: a point on it, by z (amos). */
  sideRamp: ((z: number) => P3) | null
  ashes: P3
  /** The free floor of the court of the Kohanim east of the altar, where the Tenufah is done (Menachos 5:6). */
  east: P3
  kohenGadol: { pos: P3; yaw: number }
  inDevir: { pos: P3; yaw: number }
}

/**
 * Where the Kohen stands at a horn: on the Sovev of the stone altars (in the first House it is the ledge between 12 and 13 amos from the
 * middle), and on the ground beside the little altar of the tent, whose fire fills its top, clear of the Karkov that stands out an amah there.
 */
const walkAt = (s: Site, c: Corner, out = 0): P3 => {
  const [sx, sz] = SIGN[c]
  if (s.era === 'bayis_rishon') return [s.ax + sx * (s.upperHalf + 0.5 + out), s.sovevY as number, sz * (s.upperHalf + 0.5 + out)]
  if (s.stone) return [s.ax + sx * (14.72 + out), s.sovevY as number, sz * (14.72 + out)]
  return [s.ax + sx * (s.half + 1.55 + out), s.base, sz * (s.half + 1.55 + out)]
}
/** A place on the Kevesh, `across` its width and `along` it, as [x, z] of the world, and the other way round. */
const offRamp = (s: Site, across: number, along: number): readonly [number, number] => (s.ramp.east ? [s.ax + along, -across] : [s.ax + across, along])
const ontoRamp = (s: Site, x: number, z: number): readonly [number, number] => (s.ramp.east ? [-z, x - s.ax] : [x - s.ax, z])

/**
 * The bank of earth on the south of the altar of the Mishkan, a little uneven, by the rows and columns in which `bronzeAltar` of
 * `templeEras.ts` lays it. The test of the rigged people compares it with the drawn triangles.
 */
function earthBank(across: number, along: number): number {
  const { wall, short: { half, run } } = EARLY_RAMP
  const heights = bank ??= bankHeights()
  const row = clamp(((along - wall) / run) * 40, 0, 39.999), column = clamp((across * 0.62) / half * 12 + 12, 0, 23.999)
  const i = Math.floor(row), j = Math.floor(column), at = i * 25 + j, u = column - j
  const upper = heights[at]! + (heights[at + 1]! - heights[at]!) * u, lower = heights[at + 25]! + (heights[at + 26]! - heights[at + 25]!) * u
  return upper + (lower - upper) * (row - i)
}
/** The heights of its 41 rows of 25 points. They never change, and a foot on the bank asks for them at each of its points in every frame. */
let bank: Float64Array | null = null
function bankHeights(): Float64Array {
  const { wall, foot, short: { half, run, top } } = EARLY_RAMP
  return Float64Array.from({ length: 41 * 25 }, (_, n) => {
    const row = Math.floor(n / 25), x = ERA_LAYOUT.mishkan.altar[0] + ((n % 25) / 12 - 1) * (half / 0.62), z = wall + (row / 40) * run
    const fill = lerp(top, foot, row / 40)
    return Math.max(0.03, fill + 0.25 * (0.035 * Math.sin(x * 5.1 + z * 2.3) + 0.03 * Math.sin(z * 4.7 - x * 3.1)) * Math.min(1, fill))
  })
}

/**
 * Height of the ground under a place of the world, all in amos: the top of the altar, the Kevesh, or the floor of the court. A person on a slope
 * asks it some fifty times in a frame, so it makes no lists.
 */
function groundAt(s: Site, x: number, z: number): number {
  const { ramp: r } = s
  const across = r.east ? -z : x - s.ax, along = r.east ? x - s.ax : z
  const onRamp = Math.abs(across) <= r.halfW && along > 0 && along <= r.zFoot
  const out = Math.max(Math.abs(x - s.ax), Math.abs(z))
  // The hair of air between the altar and the head of the Kevesh is no wider than a line under a foot.
  if (out <= (onRamp ? r.zHead : s.upperHalf)) return s.deck(out)
  if (!onRamp) return s.base
  return Math.max(s.base, s.era === 'mishkan' || s.era === 'givon' ? earthBank(across, along) : lerp(r.yFoot, r.yHead, (r.zFoot - along) / (r.zFoot - r.zHead)))
}
/** A place on the Kevesh: `f` from its foot (0) to its head (1), and `across` it to the right of him who goes up. */
const rampAt = (s: Site, f: number, across = 0): P3 => {
  const [x, z] = offRamp(s, across, lerp(s.ramp.zFoot, s.ramp.zHead, f))
  return [x, groundAt(s, x, z), z]
}

/** A place of the data, whose height may be a few hundredths of an amah off, on the pavement itself. */
const onFloor = ([x, , z]: P3, floor: number): P3 => [x, floor, z]

const GOLD_HORNS: readonly P3[] = MIZBEACH_HAZAHAV.horns.map((h) => [h[0] - MIZBEACH_HAZAHAV.position[0], h[1] - MIZBEACH_HAZAHAV.position[1], h[2] - MIZBEACH_HAZAHAV.position[2]] as P3)

/** Where the ashes lie beside the eastern Kevesh of the third House, north of it as they lie east of the southern one, in amos. */
export const EAST_KEVESH_ASHES: P3 = [29.5, 4, -7.2]

function siteFor(era: TempleEraId, eastKevesh = false): Site {
  const spot = (name: 'paroches_sprinkle' | 'kodesh_hakodashim') => { const { pos, yaw } = getEraKohenGadolSpotAmos(name, era); return { pos: pos as P3, yaw } }
  const east = eastKevesh && era === 'bayis_shlishi'
  // Beside the eastern Kevesh the free floor is farther north, and the heap of ashes keeps clear of the little ramp that leads to the Sovev.
  const common = {
    era,
    goldHorns: GOLD_HORNS,
    ashes: (east ? [EAST_KEVESH_ASHES[0], EAST_KEVESH_ASHES[1], EAST_KEVESH_ASHES[2] - 1.9] : getEraRitePlaceAmos('ashes', era).pos) as P3,
    east: (east ? [24.4, 4, -11.5] : KORBAN_EAST_AMOS[era]) as P3,
    kohenGadol: spot('paroches_sprinkle'),
    inDevir: spot('kodesh_hakodashim'),
  }
  if (era === 'bayis_shlishi' || era === 'bayis_sheni' || era === 'bayis_sheni_ezra') {
    const third = era === 'bayis_shlishi'
    const ax = third ? ERA_LAYOUT.bayis_shlishi.altar[0] : ERA_LAYOUT.bayis_sheni.altar[0]
    // The altar, its Kevesh and the marble tables of Bayis Sheni are built from 16 amos, and the pavement about them lies a little higher.
    const from = third ? ERA_LAYOUT.bayis_shlishi.altar[1] : ERA_LAYOUT.bayis_sheni.altar[1]
    const base = third ? from : from + 0.04
    const dy = from - MIZBEACH_HAOLAH.position[1]
    const heichal = third ? 10 : ERA_LAYOUT.bayis_sheni.levels.ulam + 0.08
    const yesodTop = MIZBEACH_HAOLAH.yesod[0].y[1] + dy
    const chutY = MIZBEACH_HAOLAH.chutHasikra.y + dy
    const horn = MIZBEACH_HAOLAH.karnos[0]!
    const topY = MIZBEACH_HAOLAH.topY + dy
    const yesodHalf = MIZBEACH_HAOLAH.widths[0] / 2
    const pyre: P3 = third ? [MIZBEACH_HAOLAH.maarachos[0].position[0], topY, MIZBEACH_HAOLAH.maarachos[0].position[2]]
      : era === 'bayis_sheni' ? [ax + 2, topY, 6.6] : [ax + 2, topY, 4.9]
    return {
      ...common, stone: true, ax, base,
      half: MIZBEACH_HAOLAH.widths[1] / 2, cut: ARRIS, upperHalf: MIZBEACH_HAOLAH.widths[2] / 2, yesodHalf, yesodTop, chutY,
      sovevY: MIZBEACH_HAOLAH.sovev.y[1] + dy,
      lowBand: [yesodTop + 0.2, chutY - 0.2], topY,
      hornC: Math.abs(horn.position[0]), hornR: horn.size[0] / 2, hornH: horn.size[1],
      // The eastern one is narrower, so that its foot lies between the two wings of the Duchan: `EAST_RAMP_WIDTH` in shittahVisuals.ts.
      ramp: { zFoot: KEVESH.foot[2], zHead: KEVESH.head[2], yFoot: from, yHead: topY, halfW: east ? 5.8 : KEVESH.width / 2, east },
      deck: () => topY + 0.005,
      pyre, pyreR: 4,
      rings: BEIS_HAMITBACHAYIM.rings.map(({ position: [x, , z] }) => [ax + x, base, z] as P3),
      tables: BEIS_HAMITBACHAYIM.tables.map(({ position: [x, , z] }) => [ax + x, from, z] as P3),
      pillars: BEIS_HAMITBACHAYIM.nanasim.map(({ position: [x], hooks }) => [ax + x, from, hooks[0]![2]] as P3),
      /** The lowest row of iron hooks: a fleece that hangs from it covers no hook of the rows above or below. */
      hookY: from + BEIS_HAMITBACHAYIM.nanasim[0]!.hooks[0]![1] - MIZBEACH_HAOLAH.position[1],
      keveshTable: [ax + KEVESH.tables[0]!.position[0], from, KEVESH.tables[0]!.position[2]],
      lavers: [],
      holes: MIZBEACH_HAOLAH.shitin.map(([x, y, z]) => [ax + x, y + dy, z] as P3),
      // Only the southern Kevesh has a branch to the Yesod.
      sideRamp: east ? null : (z: number): P3 => {
        const r = KEVESH.sideRamps[0]!
        const u = clamp((z - r.head[2]) / (r.foot[2] - r.head[2]), 0, 1)
        return [ax + lerp(r.head[0], r.foot[0], u), lerp(r.head[1], r.foot[1], u) + dy, z]
      },
      slaughter: onFloor(getEraRitePlaceAmos('lamb', era).pos, base), ashes: onFloor(common.ashes, base), east: onFloor(common.east, base),
      golden: [MIZBEACH_HAZAHAV.position[0], heichal, 0],
      paroches: { x: third ? PARTITION.paroches[0]!.x[1] : -112.88, floor: heichal },
    }
  }
  if (era === 'bayis_rishon') {
    const f = ERA_LAYOUT.bayis_rishon
    const [ax] = f.altar
    // The ash lies over the stone of the top and thins out to nothing at the edge of the place of the fires, 10 amos from the middle.
    const ash = (d: number): number => (d > 10 ? 9 : d > 9 ? lerp(9.0373, 9.01, d - 9) : lerp(9.05, 9.0373, clamp(d - 8, 0, 1)))
    const base = 0.06
    return {
      // 28 × 28 at the Yesod, 26 × 26 up to the Sovev and 24 × 24 above it, as the altar is built in `templeEras.ts`.
      ...common, stone: true, ax, base, half: 13, cut: SHARP, upperHalf: 12, yesodHalf: 14, yesodTop: 1, chutY: 5, sovevY: 6,
      lowBand: [1.2, 4.4], topY: 9.05, hornC: 11.5, hornR: 0.5, hornH: 0.95,
      ramp: { zFoot: 44, zHead: 14, yFoot: 0, yHead: 9, halfW: 5, east: false }, deck: ash,
      pyre: [ax, 9.05, 1.5], pyreR: 5.5, rings: null, tables: null, pillars: null, hookY: 0, keveshTable: null,
      lavers: [[-40, base, 21.4], [-55, base, 21.4], [-70, base, 21.4]],
      holes: null, sideRamp: null, slaughter: onFloor(getEraRitePlaceAmos('lamb', era).pos, base), ashes: onFloor(common.ashes, base), east: onFloor(common.east, base),
      // The Paroches hangs west of the wall of the Devir: `RISHON_VEIL_X` in eraLayout.ts.
      golden: [f.incenseX, 0.08, 0], paroches: { x: -114.85, floor: 0.08 },
    }
  }
  const t = ERA_LAYOUT.mishkan
  const [ax] = t.altar
  const base = era === 'shiloh' ? 0.05 : 0.04
  const { wall, foot, short } = EARLY_RAMP
  const rim = era === 'shiloh' ? 3.05 : 3
  return {
    ...common, stone: false, ax, base, half: 2.5, cut: SHARP, upperHalf: 2.28, yesodHalf: 2.5, yesodTop: base, chutY: null, sovevY: null,
    lowBand: [0.35, 1.4], topY: 3.05, hornC: 2.2, hornR: 0.3, hornH: 0.9,
    ramp: { zFoot: wall + short.run, zHead: wall, yFoot: foot, yHead: short.top, halfW: short.half, east: false }, deck: () => rim,
    pyre: [ax, 3.05, 0], pyreR: 1.3, rings: null, tables: null, pillars: null, hookY: 0, keveshTable: null,
    lavers: [[t.kiyor[0] + 2.6, base, t.kiyor[2] - 1.6], [t.kiyor[0] + 2.6, base, t.kiyor[2] + 3.6]],
    holes: null, sideRamp: null, slaughter: onFloor(getEraRitePlaceAmos('lamb', era).pos, base), ashes: onFloor(common.ashes, base), east: onFloor(common.east, base),
    golden: [t.incenseX, base, 0], paroches: { x: t.parochesX + 0.45, floor: base },
  }
}

// ---------------------------------------------------------------------------
// The blood: an irregular splatter and its drips, made once as an alpha mask
// ---------------------------------------------------------------------------

/** Four tiles of 256 px in one atlas: three splatters with their drips, and the finger-dab of the Chatas. */
const SPLAT_TILE = 256
const SPLAT_TILES = 4

/** The field of one tile: blobs and tapered drips that run together like drops of liquid, in pixels, top row first. */
function splatField(tile: number): Float32Array {
  const N = SPLAT_TILE
  const f = new Float32Array(N * N)
  const seed = tile * 53 + 7
  const rnd = (i: number): number => hash(seed + i * 3.1)
  const blob = (cx: number, cy: number, r: number, k = 1): void => {
    const x0 = Math.max(0, Math.floor(cx - r * 3)), x1 = Math.min(N - 1, Math.ceil(cx + r * 3))
    const y0 = Math.max(0, Math.floor(cy - r * 3)), y1 = Math.min(N - 1, Math.ceil(cy + r * 3))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) f[y * N + x]! += k * Math.exp(-(((x - cx) ** 2 + (y - cy) ** 2) / (r * r)))
  }
  /** A drip that runs down from (cx, cy) for `len` px: wide at the top, tapering to a thin thread, with a small bead at the end. */
  const drip = (cx: number, cy: number, len: number, w: number): void => {
    for (let y = Math.floor(cy); y <= Math.min(N - 1, Math.ceil(cy + len)); y++) {
      const t = (y - cy) / len
      const hw = Math.max(1.2, w * (1 - 0.72 * t ** 0.8))
      const wob = Math.sin(t * 5 + cx) * 1.2
      for (let x = Math.max(0, Math.floor(cx - hw * 3 + wob)); x <= Math.min(N - 1, Math.ceil(cx + hw * 3 + wob)); x++) f[y * N + x]! += 1.15 * Math.min(1, t * 4) * Math.exp(-(((x - cx - wob) / hw) ** 2))
    }
    blob(cx + Math.sin(len) * 0.8, cy + len, w * 0.62, 1.1)
  }
  if (tile === 3) {
    // The finger-dab: an oval smear, longer than it is wide, with the lines of the finger and one short run.
    blob(128, 112, 42, 1.0)
    blob(120, 84, 30, 0.85)
    blob(136, 140, 30, 0.8)
    blob(126, 168, 20, 0.7)
    drip(132, 170, 40, 9)
    for (let i = 0; i < 5; i++) blob(86 + rnd(i) * 84, 58 + rnd(i + 9) * 120, 5 + rnd(i + 20) * 5, 0.5)
    return f
  }
  // The impact: a heavy centre, a crown of smaller drops about it, and the drips that run down from its lower edge.
  const cy = 74 + tile * 4
  blob(128, cy, 36, 1.05)
  for (let i = 0; i < 9; i++) {
    const a = rnd(i) * TAU
    const r = 30 + rnd(i + 11) * 24
    blob(128 + Math.cos(a) * r * 1.25, cy + Math.sin(a) * r * 0.8, 9 + rnd(i + 30) * 14, 0.95)
  }
  for (let i = 0; i < 16; i++) {
    const a = rnd(i + 50) * TAU
    const r = 58 + rnd(i + 70) * 52
    blob(128 + Math.cos(a) * r * 1.1, cy + Math.sin(a) * r * 0.75, 2.5 + rnd(i + 90) * 4.5, 0.7)
  }
  const drips = tile === 0 ? [[96, 26, 9], [128, 78, 11], [166, 40, 8.5]] : tile === 1 ? [[104, 70, 10], [150, 46, 8]] : [[84, 34, 8], [114, 66, 9], [146, 24, 8], [176, 52, 8]]
  for (const [x, len, w] of drips) drip(x! + (rnd(x!) - 0.5) * 6, cy + 20, len! + rnd(x! + 5) * 18, w!)
  return f
}

/** The atlas as RGBA bytes, top row first: crimson, darker where thick, and clear (alpha 0) outside the stain with a soft edge. */
function splatPixels(): Uint8ClampedArray<ArrayBuffer> {
  const N = SPLAT_TILE
  const W = N * 2
  const out = new Uint8ClampedArray(new ArrayBuffer(W * W * 4))
  for (let tile = 0; tile < SPLAT_TILES; tile++) {
    const f = splatField(tile)
    const ox = (tile & 1) * N
    const oy = (tile >> 1) * N
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const v = f[y * N + x]!
        const edge = (x < 5 || y < 5 || x >= N - 5 || y >= N - 5) ? 0 : 1
        const a = clamp((v - 0.44) / 0.13, 0, 1) * edge
        const thick = clamp((v - 0.6) / 1.4, 0, 1)
        const o = ((oy + y) * W + ox + x) * 4
        out[o] = lerp(108, 74, thick)
        out[o + 1] = lerp(9, 5, thick)
        out[o + 2] = lerp(15, 9, thick)
        out[o + 3] = a * a * (3 - 2 * a) * 255
      }
    }
  }
  return out
}

/** The atlas of the blood as a texture: a canvas where there is a DOM, and a plain data texture where there is none (tests, workers). */
function makeSplatTexture(): { texture: THREE.Texture } {
  const W = SPLAT_TILE * 2
  const px = splatPixels()
  let texture: THREE.Texture
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = W
    canvas.getContext('2d')!.putImageData(new ImageData(px, W, W), 0, 0)
    texture = new THREE.CanvasTexture(canvas)
  } else {
    const flipped = new Uint8Array(W * W * 4)
    for (let y = 0; y < W; y++) flipped.set(px.subarray(y * W * 4, (y + 1) * W * 4), (W - 1 - y) * W * 4)
    texture = new THREE.DataTexture(flipped, W, W, THREE.RGBAFormat)
  }
  texture.name = 'korban blood splatter'
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping
  texture.anisotropy = 4
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return { texture }
}

// ---------------------------------------------------------------------------
// Materials and shapes
// ---------------------------------------------------------------------------

/** Soft radial contact shadow texture (Canvas in browser, DataTexture fallback in Node). */
function makeContactShadowTexture(): THREE.Texture {
  const S = 64
  const px = new Uint8Array(S * S * 4)
  for (let y = 0; y < S; y++) {
    const ny = (y + 0.5) / S * 2 - 1
    for (let x = 0; x < S; x++) {
      const nx = (x + 0.5) / S * 2 - 1
      const d = Math.min(1, Math.hypot(nx, ny))
      const falloff = 1 - d * d
      const a = Math.max(0, Math.pow(falloff, 1.5))
      const o = (y * S + x) * 4
      px[o] = 12; px[o + 1] = 9; px[o + 2] = 6
      px[o + 3] = Math.round(a * 255)
    }
  }
  let tex: THREE.Texture
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = S
    canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px), S, S), 0, 0)
    tex = new THREE.CanvasTexture(canvas)
  } else {
    tex = new THREE.DataTexture(px, S, S, THREE.RGBAFormat)
  }
  tex.name = 'korban contact shadow'
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

/** Woven 4-strand avnet texture for Kohen Hediyot (Techeiles, Argaman, Tola'as Shani, Shesh — zero gold thread). */
function makeAvnetTexture(): THREE.Texture {
  const S = 64
  const px = new Uint8Array(S * S * 4)
  const palette: readonly (readonly [number, number, number])[] = [
    [240, 235, 221], // Shesh
    [26, 75, 140],   // Techeiles
    [240, 235, 221], // Shesh
    [107, 31, 92],   // Argaman
    [240, 235, 221], // Shesh
    [168, 28, 44],   // Tola'as Shani
  ]
  for (let y = 0; y < S; y++) {
    const band = Math.floor((y / S) * palette.length * 2) % palette.length
    const [br, bg, bb] = palette[band]!
    for (let x = 0; x < S; x++) {
      const weave = 0.88 + 0.12 * (((x + y) % 2) ? 1 : -1) * Math.sin((x / S) * Math.PI * 16)
      const edge = ((y % Math.floor(S / palette.length)) === 0) ? 0.85 : 1.0
      const k = weave * edge
      const o = (y * S + x) * 4
      px[o] = Math.round(br * k)
      px[o + 1] = Math.round(bg * k)
      px[o + 2] = Math.round(bb * k)
      px[o + 3] = 255
    }
  }
  let tex: THREE.Texture
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = S
    canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(px), S, S), 0, 0)
    tex = new THREE.CanvasTexture(canvas)
  } else {
    tex = new THREE.DataTexture(px, S, S, THREE.RGBAFormat)
  }
  tex.name = 'korban avnet weave'
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.needsUpdate = true
  return tex
}

/** Continuous tapered lofted sleeve blending smoothly from inside the shoulder through elbow to wrist. */
function sculptedSleeveGeo(shoulder: THREE.Vector3, elbow: THREE.Vector3, wrist: THREE.Vector3, sx: number): THREE.BufferGeometry {
  const start = shoulder.clone().add(new THREE.Vector3(-sx * 0.032, 0.008, 0))
  const curve = new THREE.QuadraticBezierCurve3(start, elbow, wrist)
  const rings = 12
  const segs = 10
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const ref = new THREE.Vector3(0, 0, 1)
  const tVec = new THREE.Vector3()
  const right = new THREE.Vector3()
  const fwd = new THREE.Vector3()
  const p = new THREE.Vector3()
  for (let i = 0; i <= rings; i++) {
    const t = i / rings
    curve.getPoint(t, p)
    curve.getTangent(t, tVec).normalize()
    right.crossVectors(tVec, ref)
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0)
    else right.normalize()
    fwd.crossVectors(right, tVec).normalize()
    // Rounded deltoid cap at shoulder, gentle taper to forearm cuff
    const r = t < 0.14
      ? 0.056 + 0.022 * Math.sin((t / 0.14) * Math.PI * 0.5)
      : 0.078 - 0.036 * Math.pow((t - 0.14) / 0.86, 0.85)
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * TAU
      const fold = 1 + 0.04 * Math.sin(a * 3 + t * 10 + sx) * Math.sin(t * Math.PI)
      const rx = Math.cos(a) * r * fold
      const rz = Math.sin(a) * r * fold * 0.94
      pos.push(p.x + right.x * rx + fwd.x * rz, p.y + right.y * rx + fwd.y * rz, p.z + right.z * rx + fwd.z * rz)
      uv.push(j / segs, t)
    }
  }
  const stride = segs + 1
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * stride + j
      const b = a + 1
      const c = a + stride
      const d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Closed FrontSide draped Judean mantle wrap with a smooth C² shoulder-to-hem arc and soft back pleats. */
function sculptedMantleGeo(): THREE.BufferGeometry {
  const cols = 20
  const rows = 14
  const thick = 0.018
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  // Cubic Bezier C²-continuous spine over v ∈ [0, 1]: front chest lip -> rounded shoulder crest -> draped back hem.
  const bezier = (t: number, p0: number, p1: number, p2: number, p3: number) => {
    const s = 1 - t
    return s * s * s * p0 + 3 * s * s * t * p1 + 3 * s * t * t * p2 + t * t * t * p3
  }
  const sample = (u: number, v: number, outer: boolean): [number, number, number] => {
    const ang = u * Math.PI * 0.48
    const widthAtV = 0.255 * (0.94 + 0.14 * Math.sin(v * Math.PI * 0.85))
    const x = Math.sin(ang) * widthAtV
    // Smoothstep ramp avoids any pleat-onset kink over the shoulders.
    const pt = Math.max(0, Math.min(1, (v - 0.24) / 0.42))
    const pleatEnv = pt * pt * (3 - 2 * pt)
    const pleat = 0.011 * Math.sin(u * Math.PI * 4.5) * pleatEnv
    const shoulderDrop = 0.044 * u * u * (1 - 0.65 * v * v)
    const y = bezier(v, 1.335, 1.565, 1.36, 0.87) - shoulderDrop
    const z = bezier(v, 0.115, 0.055, -0.145, -0.15) + Math.cos(ang) * (0.032 - 0.052 * v) + pleat
    // Smooth angular blend from upward shoulder normal to backward drape normal.
    const normAng = Math.PI * 0.5 * v
    const off = outer ? thick : 0
    return [x * (outer ? 1.03 : 0.99), y + off * Math.cos(normAng) * 0.92, z - off * Math.sin(normAng) * 0.92]
  }
  const stride = cols + 1
  const addSheet = (outer: boolean) => {
    const base = pos.length / 3
    for (let r = 0; r <= rows; r++) {
      const v = r / rows
      for (let c = 0; c <= cols; c++) {
        const u = (c / cols) * 2 - 1
        const [x, y, z] = sample(u, v, outer)
        pos.push(x, y, z)
        uv.push(c / cols, v)
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = base + r * stride + c
        const b = a + 1
        const d = a + stride
        const e = d + 1
        if (outer) idx.push(a, b, d, b, e, d)
        else idx.push(a, d, b, b, d, e)
      }
    }
  }
  addSheet(true)
  addSheet(false)
  // Close perimeter rim between outer and inner shells so mantle stays watertight FrontSide.
  const n = (rows + 1) * stride
  const stitch = (a: number, b: number) => idx.push(a, n + a, b, b, n + a, n + b)
  for (let c = 0; c < cols; c++) { stitch(c, c + 1); stitch(rows * stride + c + 1, rows * stride + c) }
  for (let r = 0; r < rows; r++) { stitch((r + 1) * stride, r * stride); stitch(r * stride + cols, (r + 1) * stride + cols) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function makeMats(lib: MaterialLibrary) {
  const owned: THREE.Material[] = []
  const splatTexture = makeSplatTexture()
  const shadowTexture = makeContactShadowTexture()
  const avnetTexture = makeAvnetTexture()
  const std = (p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial(p)
    m.defines = { ...m.defines, TB_NO_POINT_LIGHTS: '' }
    owned.push(m)
    return m
  }
  const basic = (p: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial => { const m = new THREE.MeshBasicMaterial(p); owned.push(m); return m }
  const decal = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } as const
  const glow = { transparent: true, depthWrite: false, blending: THREE.NormalBlending, side: THREE.DoubleSide, ...decal } as const
  return {
    owned,
    textures: [splatTexture.texture, shadowTexture, avnetTexture] as THREE.Texture[],
    gold: lib.pureGold, silver: lib.silverVessel, bronze: lib.corinthianBronze, cedar: lib.lebanonCedar, marble: lib.avneiShish,
    contactShadow: basic({ name: 'korban-contact-shadow', map: shadowTexture, transparent: true, opacity: 0.48, depthWrite: false, side: THREE.FrontSide, ...decal }),
    blood: std({ name: 'korban blood', color: 0x4c040a, roughness: 0.2, ...decal }),
    bloodDeep: std({ name: 'korban blood, dried', color: 0x4b0309, roughness: 0.55, ...decal }),
    /** Blood that flows: a dark crimson that gives no light of its own. The gloss of the wet surface shows its shape. */
    bloodFree: std({ name: 'korban blood, flowing', color: 0x4d050a, roughness: 0.16 }),
    /** An irregular splatter and its drips, and the finger-dab of the Chatas, cut out by an alpha mask (no rectangle shows). It is drier, and so darker, than what flows. */
    splat: std({ name: 'korban blood splatter', color: 0x958c8c, map: splatTexture.texture, transparent: true, alphaTest: 0.02, depthWrite: false, roughness: 0.22, ...decal }),
    glow: basic({ name: 'halachic mark', color: 0xc98818, opacity: 0.72, ...glow }),
    glowSoft: basic({ name: 'halachic field', color: 0xd9a134, opacity: 0.1, ...glow }),
    glowTarget: basic({ name: 'halachic target', color: 0xb85c18, opacity: 0.56, ...glow }),
    skin: std({ name: 'korban skin', color: 0xc48c62, roughness: 0.72 }),
    hair: std({ name: 'korban hair', color: 0x2b1e16, roughness: 0.9 }),
    beard: std({ name: 'korban beard', color: 0x3a2a1e, roughness: 0.95 }),
    turban: std({ name: 'mitznefes', color: 0xf7f3e8, map: lib.tashbetzLinen.map, normalMap: lib.tashbetzLinen.normalMap, normalScale: new THREE.Vector2(0.32, 0.32), roughness: 0.88 }),
    robe: std({ name: 'korban linen', color: 0xf4efe3, map: lib.tashbetzLinen.map, normalMap: lib.tashbetzLinen.normalMap, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.88 }),
    sash: std({ name: 'korban sash', color: 0xffffff, map: avnetTexture, roughness: 0.78 }),
    tunic: std({ name: 'korban tunic', color: 0xb69057, map: lib.tashbetzLinen.map, normalMap: lib.tashbetzLinen.normalMap, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.9 }),
    mantle: std({ name: 'korban mantle', color: 0x76573b, roughness: 0.93 }),
    suit: std({ name: 'korban modern suit', color: 0x1e2433, roughness: 0.86 }),
    trouser: std({ name: 'korban modern trousers', color: 0x181c28, roughness: 0.9 }),
    shirt: std({ name: 'korban modern shirt', color: 0xf4f2ec, roughness: 0.82 }),
    hat: std({ name: 'korban modern fedora', color: 0x16171d, roughness: 0.92 }),
    hatBand: std({ name: 'korban fedora band', color: 0x0b0c10, roughness: 0.75 }),
    steel: std({ name: 'korban chalaf', color: 0xc9ced4, roughness: 0.2, metalness: 0.9 }),
    woodHandle: std({ name: 'korban knife handle', color: 0x6b4628, roughness: 0.78 }),
    flesh: std({ name: 'eivarim', color: 0x8f3b2f, roughness: 0.5 }),
    fleshRich: std({ name: 'eivarim deep', color: 0x6e2c22, roughness: 0.46 }),
    fat: std({ name: 'emurim', color: 0xeadfc2, roughness: 0.45 }),
    sikra: std({ name: 'red ochre', color: 0xb44426, roughness: 0.94 }),
    fleece: std({ name: 'fleece', color: 0xe6dabc, roughness: 0.97 }),
    hide: std({ name: 'beast', color: 0xb9a888, roughness: 0.8 }),
    flour: std({ name: 'soles', color: 0xf5efe0, roughness: 0.92 }),
    oil: std({ name: 'shemen zayis', color: 0xd7a82c, roughness: 0.06, metalness: 0.15 }),
    salt: std({ name: 'melach sedomis', color: 0xfaf7f0, roughness: 0.22 }),
    levonah: std({ name: 'levonah', color: 0xf6ecd0, roughness: 0.32 }),
    matzah: std({ name: 'matzah rekikin', color: 0xe0b66d, roughness: 0.82 }),
    matzahRing: std({ name: 'challos', color: 0xc9964a, roughness: 0.8 }),
    matzahSoaked: std({ name: 'revuchah', color: 0xb98748, roughness: 0.78 }),
    chametz: std({ name: 'lechem chametz', color: 0xc98a3c, roughness: 0.68 }),
    wicker: std({ name: 'tarkav', color: 0x9a7440, roughness: 0.95 }),
    feather: std({ name: 'feather', color: 0xfbfbf6, roughness: 0.9, side: THREE.DoubleSide }),
    dove: std({ name: 'tor', color: 0xf4f1ea, roughness: 0.82 }),
    doveWing: std({ name: 'tor, wing', color: 0xc9c4b8, roughness: 0.85 }),
    doveEye: std({ name: 'tor, eye', color: 0x1a1210, roughness: 0.3 }),
    bone: std({ name: 'etzem', color: 0xeee6d2, roughness: 0.55 }),
    ash: std({ name: 'deshen', color: 0x6b6761, roughness: 1 }),
    coal: std({ name: 'maarachah coals', color: 0x2a1d16, roughness: 0.9, emissive: 0xff4a10, emissiveIntensity: 1.3 }),
    spark: std({ name: 'maarachah sparks', color: 0xffa834, roughness: 0.35, emissive: 0xff6a14, emissiveIntensity: 1.4 }),
    water: std({ name: 'water', color: 0x9ec6d6, roughness: 0.05, transparent: true, opacity: 0.8 }),
    waterFoam: std({ name: 'rinse water', color: 0xdff1f7, roughness: 0.12, transparent: true, opacity: 0.78 }),
    hole: basic({ name: 'drain', color: 0x050302 }),
    smoke: basic({ name: 'smoke', color: 0xcfc4b0, transparent: true, opacity: 0.26, depthWrite: false }),
    plume: basic({ name: 'reiach nichoach', color: 0xe8b84a, transparent: true, opacity: 0.3, depthWrite: false }),
  }
}
type Mats = ReturnType<typeof makeMats>

function makeGeos() {
  const lathe = (pts: readonly (readonly [number, number])[], seg = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg)
  return {
    sphere: new THREE.SphereGeometry(1, 12, 9),
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 16, 1),
    cone: new THREE.ConeGeometry(1, 1, 12, 1),
    ring: new THREE.TorusGeometry(1, 0.1, 6, 28).rotateX(Math.PI / 2),
    quad: new THREE.PlaneGeometry(1, 1),
    disc: new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
    dome: new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI / 2),
    icos: new THREE.IcosahedronGeometry(1, 0),
    /** The kesones: from the hem at the ankle, in at the waist, out at the chest, up to the collar. A man 1.7 m tall; the width is in the scale. */
    robe: lathe([[0.2, 0.07], [0.235, 0.07], [0.225, 0.4], [0.2, 0.78], [0.165, 1.0], [0.152, 1.06], [0.17, 1.2], [0.19, 1.33], [0.17, 1.42], [0.09, 1.47], [0.065, 1.48]], 18),
    /** The tunic of the Israelite: calf-length hem meeting tapered lower legs above the bare feet. */
    tunic: lathe([[0.19, 0.14], [0.215, 0.14], [0.21, 0.5], [0.185, 0.85], [0.155, 1.03], [0.17, 1.2], [0.2, 1.33], [0.17, 1.42], [0.09, 1.47], [0.065, 1.48]], 18),
    /** Contemporary Yom Tov suit jacket torso (hip hem to collar). */
    jacket: lathe([[0.21, 0.78], [0.22, 0.78], [0.195, 0.98], [0.178, 1.12], [0.205, 1.32], [0.175, 1.42], [0.095, 1.47], [0.068, 1.48]], 18),
    /** Sculpted draped mantle wrap for the Israelite owner (continuous shoulders + pleated back). */
    mantle: sculptedMantleGeo(),
    /** Four equal tiles of the blood atlas, as quads that show one tile each. */
    splat: [0, 1, 2, 3].map((k) => {
      const g = new THREE.PlaneGeometry(1, 1)
      const uv = g.getAttribute('uv') as THREE.BufferAttribute
      const [kx, ky] = [k & 1, k >> 1]
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (kx + uv.getX(i)) / 2, 1 - (ky + 1) / 2 + uv.getY(i) / 2)
      return g
    }),
    /** A flat arrow that points to +Z and lies on the ground: a shaft and a head, 1 long and 1 wide. */
    arrow: (() => {
      const sh = new THREE.Shape()
      sh.moveTo(-0.18, -0.5); sh.lineTo(0.18, -0.5); sh.lineTo(0.18, 0.08); sh.lineTo(0.5, 0.08); sh.lineTo(0, 0.5); sh.lineTo(-0.5, 0.08); sh.lineTo(-0.18, 0.08); sh.closePath()
      return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2)
    })(),
    /** A lump of wool: a sphere pushed in and out by noise, longer than it is wide, with a ragged lower edge. */
    wool: (() => {
      const g = new THREE.SphereGeometry(1, 18, 14)
      const pos = g.getAttribute('position') as THREE.BufferAttribute
      const v = new THREE.Vector3()
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i)
        const n = Math.sin(v.x * 7.1 + v.y * 3.3) * 0.5 + Math.sin(v.y * 9.7 - v.z * 6.1 + 1.3) * 0.35 + Math.sin(v.z * 8.3 + v.x * 5.2 + 2.1) * 0.25
        const lock = v.y < -0.2 ? Math.sin(v.x * 13 + v.z * 11) * 0.12 * (-v.y) : 0
        v.multiplyScalar(1 + 0.13 * n + lock)
        pos.setXYZ(i, v.x, v.y, v.z)
      }
      g.computeVertexNormals()
      return g
    })(),
    /** A sprinkling bowl, 0.125 m across. */
    bowl: lathe([[0, 0.012], [0.03, 0.002], [0.05, 0.012], [0.095, 0.05], [0.118, 0.088], [0.124, 0.094], [0.119, 0.097], [0.11, 0.092], [0.088, 0.05], [0.045, 0.018], [0, 0.014]]),
    /** A shallow pan (Kli Shareis) 0.18 m across. */
    pan: lathe([[0, 0], [0.12, 0], [0.17, 0.03], [0.18, 0.036], [0.17, 0.038], [0.15, 0.012], [0, 0.01]], 28),
    basket: lathe([[0, 0], [0.14, 0], [0.18, 0.04], [0.23, 0.2], [0.245, 0.26], [0.235, 0.265], [0.22, 0.2], [0.16, 0.05], [0, 0.03]], 20),
    loafRing: new THREE.TorusGeometry(0.06, 0.026, 8, 14).rotateX(Math.PI / 2),
  }
}
type Geos = ReturnType<typeof makeGeos>

const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _s = new THREE.Vector3()
const _u = new THREE.Vector3(0, 1, 0)
/** A transform from a place in metres, a size (one number or three) and a turn about Y, X and Z. */
function xf(p: THREE.Vector3, s: number | P3 = 1, rot: P3 = [0, 0, 0]): THREE.Matrix4 {
  _e.set(rot[0], rot[1], rot[2], 'YXZ')
  _q.setFromEuler(_e)
  if (typeof s === 'number') _s.set(s, s, s)
  else _s.set(s[0], s[1], s[2])
  return new THREE.Matrix4().compose(p, _q, _s)
}
/** A unit cylinder from `a` to `b` with radius `r`. */
function between(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.Matrix4 {
  const d = b.clone().sub(a)
  const len = Math.max(d.length(), 1e-4)
  _q.setFromUnitVectors(_u, d.divideScalar(len))
  return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), _q, _s.set(r, len, r))
}
/** A unit quad on a wall that faces `face`, `w` wide and `h` high, centred on `p` (metres). */
function onWall(p: THREE.Vector3, face: 'E' | 'W' | 'N' | 'S', w: number, h: number): THREE.Matrix4 {
  const ry = face === 'E' ? Math.PI / 2 : face === 'W' ? -Math.PI / 2 : face === 'N' ? Math.PI : 0
  return xf(p, [w, h, 1], [0, ry, 0])
}

/** Collects shapes by material and joins them to one mesh per material. */
class Bake {
  private readonly parts = new Map<THREE.Material, THREE.BufferGeometry[]>()
  put(material: THREE.Material, geo: THREE.BufferGeometry, m: THREE.Matrix4): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    g.applyMatrix4(m)
    const list = this.parts.get(material)
    if (list) list.push(g)
    else this.parts.set(material, [g])
    return this
  }
  flush(into: THREE.Group, owned: THREE.BufferGeometry[], name: string): void {
    for (const [material, list] of this.parts) {
      const merged = list.length === 1 ? list[0]! : mergeGeometries(list)!
      if (list.length > 1) for (const g of list) g.dispose()
      owned.push(merged)
      const mesh = new THREE.Mesh(merged, material)
      mesh.name = name
      mesh.castShadow = false
      mesh.receiveShadow = false
      into.add(mesh)
    }
    this.parts.clear()
  }
}

// ---------------------------------------------------------------------------
// Features
// ---------------------------------------------------------------------------

interface Layer { g: THREE.Group; b: Bake }
interface Feature {
  id: KorbanosFeatureId
  root: THREE.Group
  base: Layer
  classroom: Layer
  overlay: Layer
  realistic: Layer
  crew: Layer
  ticks: ((t: number) => void)[]
  owned: THREE.BufferGeometry[]
  instanced: THREE.InstancedMesh[]
  extra: (() => void)[]
}

const layer = (name: string): Layer => { const g = new THREE.Group(); g.name = name; return { g, b: new Bake() } }

/** What a builder needs. */
interface Ctx {
  s: Site
  M: Mats
  G: Geos
  f: Feature
  beasts: KorbanBeasts | null
  /** `true` for the Yom Kippur variants. */
  yk: boolean
}

function newFeature(id: KorbanosFeatureId): Feature {
  const f: Feature = {
    id, root: new THREE.Group(), base: layer('base'), classroom: layer('classroom'), overlay: layer('overlay'), realistic: layer('realistic'), crew: layer('crew'),
    ticks: [], owned: [], instanced: [], extra: [],
  }
  f.root.name = 'korban:' + id
  f.root.add(f.base.g, f.classroom.g, f.overlay.g, f.realistic.g, f.crew.g)
  return f
}

function finish(f: Feature): void {
  for (const l of [f.base, f.classroom, f.overlay, f.realistic, f.crew]) l.b.flush(l.g, f.owned, f.id + ':' + l.g.name)
}

function disposeFeature(f: Feature): void {
  f.root.removeFromParent()
  for (const o of f.owned) o.dispose()
  for (const i of f.instanced) i.dispose()
  for (const e of f.extra) e()
  f.owned.length = f.instanced.length = f.extra.length = f.ticks.length = 0
}

/**
 * An instanced swarm of little spheres, each placed every frame by `place`, which returns its size (0 hides it). When `place` also sets
 * `tangent`, the drop is stretched along it into an ellipsoid, as a drop of liquid is when it flies.
 */
function swarm(c: Ctx, into: THREE.Group, material: THREE.Material, count: number, place: (i: number, t: number, out: THREE.Vector3, tangent: THREE.Vector3) => number, geo: THREE.BufferGeometry = c.G.sphere, stretch = 1.7): void {
  const mesh = new THREE.InstancedMesh(geo, material, count)
  mesh.frustumCulled = false
  mesh.castShadow = false
  mesh.name = c.f.id + ':swarm'
  const p = new THREE.Vector3()
  const tan = new THREE.Vector3()
  const mat = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const identity = new THREE.Quaternion()
  const sv = new THREE.Vector3()
  const tick = (t: number): void => {
    for (let i = 0; i < count; i++) {
      p.set(0, 0, 0)
      tan.set(0, 0, 0)
      const size = Math.max(place(i, t, p, tan), 1e-5)
      if (tan.lengthSq() > 1e-8) {
        q.setFromUnitVectors(_u, tan.normalize())
        sv.set(size, size * stretch, size)
        mat.compose(p, q, sv)
      } else mat.compose(p, identity, sv.setScalar(size))
      mesh.setMatrixAt(i, mat)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  tick(0)
  into.add(mesh)
  c.f.instanced.push(mesh)
  c.f.ticks.push(tick)
}

// --- Blood -----------------------------------------------------------------

const GRAVITY = 9.81
/** Strands of blood in one mesh: each is a closed tube along a line of its own, and all of them move. */
interface StrandSet {
  strands: number
  /** Places along a strand, without its two tips, and corners about it. */
  rings: number
  sides: number
  /** A strand is as broad along this direction as `place` says, and `flat` times as thick. The direction is never that of the flow. */
  across: (k: number) => THREE.Vector3
  flat: (k: number) => number
  /** Where strand `k` is at `v` (0 its beginning, 1 its end) at time `t`, and half its breadth there: 0 where there is none. */
  place: (k: number, v: number, t: number, out: THREE.Vector3) => number
}

/**
 * The surface of flowing blood. It is one closed skin for each strand, in one indexed geometry whose places and normals are written anew in every
 * frame, so that the light runs along the stream as it does on a liquid. The tips of a strand are round.
 */
function bloodStrands(c: Ctx, into: THREE.Group, name: string, o: StrandSet): THREE.Mesh {
  const { strands, rings, sides } = o
  const each = rings * sides + 2
  const position = new THREE.BufferAttribute(new Float32Array(strands * each * 3), 3).setUsage(THREE.DynamicDrawUsage)
  const normal = new THREE.BufferAttribute(new Float32Array(strands * each * 3), 3).setUsage(THREE.DynamicDrawUsage)
  const index: number[] = []
  for (let k = 0; k < strands; k++) {
    const base = k * each
    const [first, last, end] = [base + rings * sides, base + rings * sides + 1, base + (rings - 1) * sides]
    for (let j = 0; j < sides; j++) {
      const n = (j + 1) % sides
      index.push(first, base + n, base + j)
      for (let a = base; a < end; a += sides) index.push(a + j, a + n, a + sides + j, a + n, a + sides + n, a + sides + j)
      index.push(last, end + j, end + n)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setIndex(index)
  geo.setAttribute('position', position)
  geo.setAttribute('normal', normal)
  const mesh = new THREE.Mesh(geo, c.M.bloodFree)
  mesh.name = `${c.f.id}:blood-${name}`
  // It is never where it was a moment ago, and it is only drawn while its rite is shown.
  mesh.frustumCulled = false
  // The places stand closer together toward the tips, which are round.
  const v = Array.from({ length: rings + 2 }, (_, i) => { const u = i / (rings + 1); return (u + 0.5 - 0.5 * Math.cos(u * Math.PI)) / 2 })
  const line = v.map(() => new THREE.Vector3())
  const wide = v.map(() => 0)
  const turns = Array.from({ length: sides }, (_, j) => [Math.cos((j / sides) * TAU), Math.sin((j / sides) * TAU)] as const)
  const flow = new THREE.Vector3(), breadth = new THREE.Vector3(), depth = new THREE.Vector3()
  const tick = (t: number): void => {
    if (!into.visible || mesh.userData.liquid) return
    for (let k = 0; k < strands; k++) {
      const [base, flat, across] = [k * each, o.flat(k), o.across(k)]
      for (let i = 0; i < v.length; i++) {
        const near = Math.min(v[i]!, 1 - v[i]!) / 0.05
        wide[i] = Math.max(0, o.place(k, v[i]!, t, line[i]!)) * (near < 1 ? Math.sqrt(near * (2 - near)) : 1)
      }
      for (let i = 0; i < rings; i++) {
        const [before, here, after] = [line[i]!, line[i + 1]!, line[i + 2]!]
        flow.subVectors(after, before)
        const step = flow.length()
        if (step > 1e-7) flow.divideScalar(step)
        else flow.set(0, -1, 0)
        breadth.copy(across).addScaledVector(flow, -across.dot(flow)).normalize()
        depth.crossVectors(flow, breadth)
        const r = wide[i + 1]!
        const slope = step > 1e-7 ? clamp((wide[i + 2]! - wide[i]!) / step, -4, 4) : 0
        for (let j = 0; j < sides; j++) {
          const [cos, sin] = turns[j]!
          const at = base + i * sides + j
          const [b, d] = [cos * r, sin * r * flat]
          position.setXYZ(at, here.x + breadth.x * b + depth.x * d, here.y + breadth.y * b + depth.y * d, here.z + breadth.z * b + depth.z * d)
          const [nb, nd] = [cos * flat, sin]
          const [nx, ny, nz] = [breadth.x * nb + depth.x * nd, breadth.y * nb + depth.y * nd, breadth.z * nb + depth.z * nd]
          const flank = slope * Math.hypot(nb, nd)
          const long = Math.hypot(nx, ny, nz, flank) || 1
          normal.setXYZ(at, (nx - flow.x * flank) / long, (ny - flow.y * flank) / long, (nz - flow.z * flank) / long)
        }
      }
      for (const [tip, at, next] of [[base + rings * sides, line[0]!, line[1]!], [base + rings * sides + 1, line[rings + 1]!, line[rings]!]] as const) {
        position.setXYZ(tip, at.x, at.y, at.z)
        flow.subVectors(at, next)
        if (flow.lengthSq() < 1e-14) flow.set(0, 1, 0)
        flow.normalize()
        normal.setXYZ(tip, flow.x, flow.y, flow.z)
      }
    }
    position.needsUpdate = normal.needsUpdate = true
  }
  tick(0)
  into.add(mesh)
  c.f.owned.push(geo)
  c.f.ticks.push(tick)
  return mesh
}

/** A place on a surface: `x` along it to the right of him who looks at it, `y` up (or away from him) and `h` out of it, in metres. */
interface Lay {
  (x: number, y: number, h: number, out: THREE.Vector3): THREE.Vector3
  /** The places `x` where the surface has an edge. */
  folds?: () => number[]
}
const flatOn = (at: THREE.Vector3): Lay => (x, y, h, out) => out.set(at.x + x, at.y + h, at.z - y)
/**
 * How the corner of an altar is cut, as it is drawn: places from the middle of its edge to the wall, in metres. The first number is how far they stand
 * out of the line of the wall, and the second how far they lie past the corner. The other wall is the mirror image.
 */
type Cut = readonly (readonly [number, number])[]
const SHARP: Cut = [[0, 0]]
/** The arris of the whitewashed stone: `tiers` in sacredVessels.ts. */
const ARRIS: Cut = [[-0.0041, -0.0041], [0, -0.0139]]
/** A corner post of the net of bronze about the altar of the wilderness: `mishkan-michbar-exterior` in templeEras.ts. */
const POST: Cut = [[0.0816, 0.0816], [0.0816, 0.0144], [0.0144, 0.0144], [0, 0]]
/** The wall below the red line about a place `along` amos from a corner and `y` amos high. What reaches past the corner goes round it. */
function roundCorner(s: Site, corner: Corner, face: 'x' | 'z', along: number, y: number, cut: () => Cut = () => s.cut): Lay {
  const [sx, sz] = SIGN[corner]
  const [ax, half] = [s.ax * A, s.half * A]
  const turn = (face === 'x' ? -1 : 1) * sx * sz
  const [here, near, far] = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()]
  /** How far each edge of the stone is from the middle, along the surface. */
  const edges = (line: Cut): number[] => {
    let d = 0
    return line.map(([u, v], k) => (d += k ? Math.hypot(u - line[k - 1]![0], v - line[k - 1]![1]) : 0))
  }
  const start = (line: Cut): number => (along ? along * A + line.at(-1)![1] + edges(line).at(-1)! : 0)
  /** The place `d` metres from the middle of the edge, and the way out of the surface there. */
  const at = (line: Cut, d: number, normal: THREE.Vector2): void => {
    let left = Math.abs(d)
    let k = 0
    let [u, v] = line[0]!
    let [du, dv] = [0, -1]
    for (; k + 1 < line.length; k++) {
      const [nu, nv] = line[k + 1]!
      const long = Math.hypot(nu - u, nv - v)
      ;[du, dv] = [(nu - u) / long, (nv - v) / long]
      if (left <= long) break
      left -= long
      ;[u, v, du, dv] = [nu, nv, 0, -1]
    }
    here.set(u + du * left, v + dv * left)
    normal.set(-dv, du)
    if (d < 0) { here.set(here.y, here.x); normal.set(normal.y, normal.x) }
  }
  const lay: Lay = (x, up, h, out) => {
    const line = cut()
    const d = start(line) - turn * x
    // The film is round where the stone has an edge.
    at(line, d - 0.004, near)
    at(line, d + 0.004, far)
    near.add(far).normalize()
    at(line, d, far)
    const [mine, other] = [half + here.x + near.x * h, half + here.y + near.y * h]
    return face === 'x' ? out.set(ax + sx * mine, y * A + up, sz * other) : out.set(ax + sx * other, y * A + up, sz * mine)
  }
  lay.folds = () => { const line = cut(); return edges(line).flatMap((b) => (b ? [b, -b] : [0])).map((d) => (start(line) - d) * turn) }
  return lay
}

/**
 * A thin wet film of blood on a surface, thicker in its middle, with an uneven edge. Ripples run through it from where the stream strikes. It is drawn in
 * columns, and a column stands on each edge of the stone, so the film bends just where the stone does.
 */
function bloodFilm(c: Ctx, into: THREE.Object3D, name: string, lay: Lay, film: (t: number) => { r: number; h: number; sag?: number; ripple?: number }, even = false): THREE.Mesh {
  const [cols, rows] = [40, 8]
  const position = new THREE.BufferAttribute(new Float32Array((cols + 1) * (rows + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage)
  const index: number[] = []
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a = i * (rows + 1) + j; index.push(a, a + rows + 1, a + 1, a + 1, a + rows + 1, a + rows + 2) }
  const geo = new THREE.BufferGeometry()
  geo.setIndex(index)
  geo.setAttribute('position', position)
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(position.count * 3), 3).setUsage(THREE.DynamicDrawUsage))
  const mesh = new THREE.Mesh(geo, c.M.bloodFree)
  mesh.name = `${c.f.id}:blood-${name}`
  mesh.frustumCulled = false
  const p = new THREE.Vector3()
  const across = new Float64Array(cols + 1)
  const tick = (t: number): void => {
    if (!into.visible || mesh.userData.liquid) return
    const { r, h, sag = 0, ripple = 0.3 } = film(t)
    mesh.visible = r > 1e-3
    if (!mesh.visible) return
    for (let i = 0; i <= cols; i++) across[i] = -Math.cos((i / cols) * Math.PI)
    let last = 0
    for (const fold of (lay.folds?.() ?? []).sort((m, n) => m - n)) {
      if (Math.abs(fold) >= r) continue
      // The nearest column goes there. Where two edges lie close together, the second takes the next column.
      last = Math.max(last + 1, Math.round((Math.acos(-fold / r) / Math.PI) * cols))
      if (last < cols) across[last] = fold / r
    }
    for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
      const u = across[i]!
      const v = ((2 * j) / rows - 1) * Math.sqrt(1 - u * u)
      const q = Math.min(1, Math.hypot(u, v))
      const reach = even ? 1 : v > 0 ? 0.94 + 0.09 * Math.sin(5 * u + 0.6) + 0.03 * Math.sin(12 * u) : 1 + 0.09 * Math.sin(6 * u + 2) + 0.035 * Math.sin(14 * u)
      const [x, y] = [u * r, v * reach * r - (v < 0 ? sag * v * v : 0)]
      // It is nowhere quite even, and it creeps downward.
      const swell = even ? 0 : 0.2 * Math.sin(47 * x + 13 * y) + 0.24 * Math.sin(38 * y - 21 * x + 1.7 * t)
      lay(x, y, h * Math.sqrt(1 - q * q) * (1 + swell + ripple * Math.sin(16 * q - 11 * t) * (1 - q)), p)
      position.setXYZ(i * (rows + 1) + j, p.x, p.y, p.z)
    }
    position.needsUpdate = true
    geo.computeVertexNormals()
  }
  tick(0)
  into.add(mesh)
  c.f.owned.push(geo)
  c.f.ticks.push(tick)
  return mesh
}

/**
 * Puts the liquid of a FLIP cache (`bloodFluidCache.ts`) in the place of the strands and the films `stands`. The cache is asked for when the rite is in view
 * for the first time. Until it is there, and also when it never comes, `stands` are drawn. `now` tells whether the blood may change from the one to the other
 * at time `t` without a jump that can be seen. Where the time stands still or jumps, it changes at once.
 */
function liquid(c: Ctx, into: THREE.Group, rite: FluidRite, stands: readonly THREE.Object3D[], now: (t: number, before: number) => boolean, make: (fluid: typeof import('./bloodFluidCache'), cache: FluidCache) => FluidPlay): () => boolean {
  let [asked, gone, shown] = [false, false, false]
  let play: FluidPlay | null = null
  let leave: (() => void) | null = null
  let before = NaN
  const load = async (): Promise<void> => {
    const fluid = await import('./bloodFluidCache')
    if (gone) return
    const hold = fluid.acquireFluidCache(rite)
    leave = hold.release
    const cache = await hold.cache
    if (!gone) play = make(fluid, cache)
  }
  c.f.ticks.push((t) => {
    if (!into.visible) return
    if (!asked) {
      asked = true
      // Without the file the strands stay, and nothing else is lost.
      load().catch(() => {})
    }
    if (play && !shown) {
      const step = t - before
      shown = !(step > 0 && step < 0.25) || now(t, before)
      if (shown) for (const stand of stands) { stand.visible = false; stand.userData.liquid = true }
    }
    before = t
    if (shown) play!.update(t)
  })
  c.f.extra.push(() => { gone = true; play?.dispose(); play = null; leave?.(); leave = null })
  return () => shown
}

/** Seconds that blood is in the air when its arc rises `rise` metres above the straight line between its ends. */
const flightOf = (rise: number): number => Math.sqrt((8 * rise) / GRAVITY)
/** The ripples of a stream, which go with the blood: `e` is when this blood left the vessel. */
const ripples = (e: number): number => 1 + 0.09 * Math.sin(e * 41) + 0.06 * Math.sin(e * 67 + 1.3)

/**
 * Blood that is thrown out of a bowl at a wall (Zerikah), again and again. It leaves the lip as one broad stream for `lasts` seconds, flies by its
 * own weight, and thins on the way. On the stone it spreads into a wet film about `lay`, a few threads spring from it, and it runs down in tears
 * no longer than `run` metres. It returns the time since the last throw began. `wall` is given where the blood belongs elsewhere than in `lowBand`.
 */
function throwBlood(c: Ctx, into: THREE.Group, o: { from: THREE.Vector3; rise: number; period: number; lasts: number; size: number; lay: Lay; out: THREE.Vector3; film: number; run: number; wall?: ThrowWall }): { since: (t: number) => number; lasts: () => number } {
  const { from, period, lasts, size, lay } = o
  const to = lay(0, 0, 0, new THREE.Vector3())
  const flight = flightOf(o.rise)
  const side = new THREE.Vector3(-(to.z - from.z), 0, to.x - from.x).normalize()
  // At time 0 (a still) the stream reaches from the lip of the bowl to the wall. So it lasts a little longer than its flight.
  const since = (t: number): number => fract((t + (flight + lasts) / 2) / period) * period
  const stream = bloodStrands(c, into, 'stream', {
    strands: 3, rings: 40, sides: 10, across: () => side, flat: (k) => (k ? 1 : 0.8),
    place: (k, v, t, out) => {
      const s = since(t)
      const u = lerp(clamp((s - lasts) / flight, 0, 1), clamp(s / flight, 0, 1), v)
      const e = s - u * flight
      lay(0, 0, 0, to)
      out.lerpVectors(from, to, u)
      out.y += o.rise * 4 * u * (1 - u)
      if (s >= lasts + flight) return 0
      // Two thin threads leave the edges of the stream and come back to it.
      const aside = k ? (k === 1 ? 1 : -1) * Math.sin(Math.PI * clamp((u - 0.12) / 0.8, 0, 1)) : 0
      if (k) { out.addScaledVector(side, aside * size * (0.72 + 0.16 * Math.sin(e * 23 + k))); out.y += 0.3 * size * aside }
      const body = (0.4 + 0.6 * smoothstep(e, 0, 0.12)) * (1 - 0.5 * smoothstep(e, lasts * 0.86, lasts))
      // Where it strikes it spreads at once.
      const flare = 1 + 1.5 * smoothstep(u, 0.955, 1)
      return size * (k ? 0.2 * Math.abs(aside) : lerp(1, 0.5, u) * flare) * body * ripples(e + k * 0.4)
    },
  })
  // Seconds since the head of the stream struck. The film spreads at once, and runs off until the next throw comes.
  const struck = (t: number): number => { const s = since(t) - flight; return s < 0 ? s + period : s }
  const wet = (s: number): number => (1 - Math.exp(-s / 0.09)) * (1 - smoothstep(s, period * 0.5, period * 0.97))
  const film = bloodFilm(c, into, 'film', lay, (t) => { const s = struck(t); return { r: o.film * wet(s), h: 0.0025 + 0.003 * wet(s) * Math.exp(-s / 0.9), sag: o.film * 0.25 * smoothstep(s, 0.1, 1), ripple: 0.45 * Math.exp(-s / 0.4) } })
  const TEARS = 5
  const n = o.out.clone().setY(0).normalize()
  const wall = new THREE.Vector3(-n.z, 0, n.x)
  const start = new THREE.Vector3()
  const threads = Array.from({ length: 7 }, (_, i) => n.clone().multiplyScalar(0.5 + 0.5 * hash(i + 80)).addScaledVector(wall, (i / 6 - 0.5) * 2.1).addScaledVector(_u, 0.35 + 1.1 * hash(i + 21)))
  const splash = bloodStrands(c, into, 'splash', {
    strands: TEARS + threads.length, rings: 14, sides: 8, across: () => wall, flat: (k) => (k < TEARS ? 0.45 : 1),
    place: (k, v, t, out) => {
      const s = struck(t)
      if (k < TEARS) {
        // The corner itself lies in the middle, so no tear runs down there.
        const spread = o.film * (1 - Math.exp(-s / 0.09))
        const x = spread * [-0.6, -0.27, 0.16, 0.38, 0.66][k]!
        const [top, length] = [-0.4 * spread, (o.run - 0.4 * o.film) * (0.45 + 0.55 * hash(k + 5)) * (1 - Math.exp(-s / 0.55))]
        // It comes out from under the film, and hangs on a drop at its lower end.
        lay(x + 0.005 * Math.sin(v * 5 + k), top - length * v, 0.001, out)
        return 0.05 * o.film * smoothstep(v, 0, 0.3) * (1.25 - 0.55 * smoothstep(v, 0.2, 0.7) + 0.5 * smoothstep(v, 0.78, 0.94)) * Math.min(1, 1.3 * wet(s)) * smoothstep(s, 0.05, 0.2)
      }
      const away = threads[k - TEARS]!
      const age = v * Math.min(s, 0.24)
      out.copy(lay(0, 0, 0.004, start)).addScaledVector(away, 0.95 * age)
      out.y -= 0.5 * GRAVITY * age * age
      return s < 0.24 ? 0.36 * size * (1 - 0.8 * v) * Math.sqrt(1 - s / 0.24) : 0
    },
  })
  const poured = liquid(c, into, 'zerikah', [stream, film, splash], (t, before) => since(t) < since(before), (fluid, cache) => liquidThrow(c, into, fluid, cache, { ...o, flight, since }))
  // The strands need the bowl to pour for as long as they flow. The liquid leaves it in one swing.
  return { since, lasts: () => (poured() ? SWING : lasts) }
}

/** The part of a wall that the blood of a throw may cover, and how high above it the ledge about the altar begins, in amos. */
interface ThrowWall { readonly band: readonly [number, number]; readonly ledge: number }

/** A box about places, with `room` metres more on each side. */
const about = (places: THREE.Vector3[], room: number): THREE.Box3 => new THREE.Box3().setFromPoints(places).expandByScalar(room)
/** Seconds that the Mizrak tilts on while the blood leaves it: `lasts` of the bake of the throw. */
const SWING = 0.3
/**
 * On the south of the altar of bronze its ramp comes close to the corner, and a bank of earth falls away at the sides of it: `bronzeAltar` in templeEras.ts.
 * Blood that would go into the ramp is moved out to its `side` (-1 = the western one), as though it ran along it.
 */
function besideRamp(c: Ctx, side: number): (p: THREE.Vector3) => void {
  const { wall, foot, short, tall } = EARLY_RAMP
  const { s: { ax, era } } = c
  const highAltars = standing(c, 'mishkan-altar-10')
  return (p) => {
    const near = smoothstep(p.z, wall * A - 0.03, wall * A)
    if (near <= 0) return
    const { half, run, top } = highAltars().shown ? tall : short
    const fill = lerp(top, foot, clamp((p.z / A - wall) / run, 0, 1))
    const low = 1 - p.y / (fill * A)
    if (low <= 0) return
    // The stones of Shiloh are upright at the side. The earth is a little uneven, and the blood keeps 8 mm before it.
    const wide = (half + (era === 'shiloh' ? 0 : low * (0.15 + Math.min(fill, 3.6) * 0.28))) * A + 0.008
    const inside = wide - side * (p.x - ax * A)
    if (inside > 0) p.x += side * inside * near
  }
}

/**
 * The throw of `throwBlood` as liquid. The solver threw it at the edge of an altar: `lay` tells where that edge is, or the wall, and what stands before it.
 * On its way it follows the arc of the strands, and on the stone it lies on both walls. It stays below the red line and above the Yesod, and on the low
 * altar of bronze below the staves and their rings.
 */
function liquidThrow(c: Ctx, into: THREE.Group, fluid: typeof import('./bloodFluidCache'), cache: FluidCache, o: { from: THREE.Vector3; rise: number; period: number; size: number; lay: Lay; out: THREE.Vector3; film: number; flight: number; since: (t: number) => number; wall?: ThrowWall }): FluidPlay {
  const { lay, period } = o
  const clip = cache.clips[0]!
  const out = o.out.clone().setY(0).normalize()
  const flat = Math.abs(o.out.x) < 1e-6 || Math.abs(o.out.z) < 1e-6
  const [edge, wall, before] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const apex = new THREE.Vector3()
  // Where the plain wall is, 0.6 m from the edge on either side, and how far what is struck stands before it.
  const corner = (): number => {
    lay(0, 0, 0, edge)
    if (flat) { apex.copy(edge); return 0 }
    apex.copy(edge)
    let proud = 0
    for (const x of [0.6, -0.6]) {
      lay(x, 0, 0, wall)
      lay(x, 0, 1, before).sub(wall)
      const axis = Math.abs(before.x) > 0.5 ? 'x' : 'z'
      proud = (edge[axis] - wall[axis]) * Math.sign(before[axis])
      // An edge that is only blunted lies behind the lines of the two walls, and there the blood goes round it just before the stone.
      if (proud < 0.01) apex[axis] = wall[axis]
    }
    return proud < 0.01 ? 0 : proud
  }
  let post: FluidPost | null = null
  const measure = (): void => {
    const proud = corner()
    post = proud ? { out: proud, wide: Math.min(...(lay.folds?.() ?? []).map(Math.abs).filter((x) => x > 1e-6)) } : null
  }
  measure()
  const spread = o.film / 0.24
  const band = o.wall?.band ?? c.s.lowBand
  const [top, bottom] = [band[1] * A - apex.y, apex.y - band[0] * A]
  // The brackets of the low altar begin 5 cm above the place that the blood strikes, and the wall below the red line of the others is high enough.
  const [up, down] = c.s.stone || o.wall ? [top > 0.55 * spread ? Infinity : top, bottom > 0.72 * spread ? Infinity : bottom] : [Math.min(0.05, top), bottom]
  // The Karkov of the low altar is a ledge one amah wide at the middle of its wall.
  const ledge = c.s.stone ? null : { far: A, high: (o.wall?.ledge ?? 1.5) * A - apex.y }
  const clear = c.s.stone || out.z < 0.1 ? null : besideRamp(c, Math.sign(out.x))
  const warp = fluid.throwWarp(clip, { apex, out, flat, from: o.from, rise: o.rise, stream: o.size / 0.0135, spread, up, down, post: () => post, ledge, clear })
  // Where the bank of earth lies before the wall, the wet stone ends at the line in which the two meet.
  const lies = { lay: (x: number, y: number, to: THREE.Vector3) => { lay(x, y, 0.0004, to); clear?.(to); return to }, folds: () => lay.folds?.() ?? [], spread, up, down }
  // A throw over a short way is so fast that no eye could follow it, so there it takes a quarter of a second.
  const air = Math.max(o.flight, 0.26)
  const time = (s: number): number => (s < air ? (s / air) * clip.impact : clip.impact + s - air)
  const within = about([o.from], 0.3).union(about([apex], 0.85 * Math.max(spread, 0.8)))
  within.max.y = Math.max(within.max.y, o.from.y + o.rise + 0.2)
  return fluid.playFluid(cache, `${c.f.id}:fluid-zerikah`, clip.name, into, lies, within, (surface, wet, t) => {
    const s = o.since(t)
    measure()
    // The last of it has run off, and only the wet stone is left when the next throw comes.
    const flat = smoothstep(s, period - 0.45, period - 0.05)
    surface.mesh.visible = flat < 0.999
    if (surface.mesh.visible) surface.show(Math.min(clip.end, time(s)), warp, spread, flat > 0 ? fluid.pressOnCorner(flat) : null)
    wet?.show(time(s), time(s + period), period * 0.55)
  })
}

/**
 * Blood that runs out of a vessel or a neck in one thin stream and falls: broad where it begins, narrower as it gains speed. `to` may move. `open`
 * tells how long ago the stream began and how long ago it ceased (below 0: it still runs). Without it the stream never ceases.
 */
function pourBlood(c: Ctx, into: THREE.Group, name: string, o: { from: THREE.Vector3; to: THREE.Vector3; size: number; pulse?: number; open?: (t: number) => readonly [number, number] }): THREE.Mesh {
  const { from, to, size, open, pulse = 0 } = o
  const side = new THREE.Vector3(-(to.z - from.z), 0, to.x - from.x)
  if (side.lengthSq() < 1e-8) side.set(1, 0, 0)
  side.normalize()
  return bloodStrands(c, into, name, {
    strands: 2, rings: 26, sides: 10, across: () => side, flat: (k) => (k ? 1 : 0.8),
    place: (k, v, t, out) => {
      const flight = Math.sqrt((2 * Math.max(0.02, from.y - to.y)) / GRAVITY)
      const [began, ceased] = open?.(t) ?? [Infinity, -1]
      const u = lerp(clamp(ceased / flight, 0, 1), clamp(began / flight, 0, 1), v)
      const e = t - u * flight
      out.set(lerp(from.x, to.x, u), lerp(from.y, to.y, u * u), lerp(from.z, to.z, u))
      if (began <= 0 || ceased >= flight) return 0
      const beat = 1 - pulse * (0.5 - 0.5 * Math.sin(e * 7.5))
      // A thread winds about the stream.
      if (k) { const w = Math.sin(Math.PI * u); out.addScaledVector(side, size * 0.85 * w * Math.sin(e * 17 + u * 5)); return size * 0.24 * w * beat }
      return size * lerp(1, 0.52, Math.sqrt(u)) * beat * ripples(e)
    },
  })
}

/**
 * A pour that never ceases, as liquid in the place of `stands`: from the lip of the vessel at `from` to `to`, on a wall that looks to `out` and has a floor
 * `down` metres below, or (without `wall`) onto a level place.
 */
function liquidPour(c: Ctx, into: THREE.Group, o: { from: THREE.Vector3; to: THREE.Vector3; wall?: { out: THREE.Vector3; down: number; lay: Lay } }, stands: readonly THREE.Object3D[]): void {
  const { from, to, wall } = o
  liquid(c, into, 'shefichah', stands, () => true, (fluid, cache) => {
    const name = wall ? 'wall' : 'floor'
    const clip = cache.clips.find((k) => k.name === name)!
    const warp = wall ? fluid.pourWarp(clip, { from, to, out: wall.out, down: wall.down }) : fluid.fallWarp(clip, { from, to })
    const lies = wall && { lay: (x: number, y: number, at: THREE.Vector3) => wall.lay(x, y, 0.0004, at), folds: () => [], spread: 1, up: Infinity, down: wall.down }
    return fluid.playFluid(cache, `${c.f.id}:fluid-shefichah`, name, into, lies ?? null, about([from, to, to.clone().setY(to.y - (wall?.down ?? 0))], 0.3), (surface, wet, t) => {
      surface.show(t - Math.floor(t / clip.end) * clip.end, warp)
      wet?.show(clip.end, clip.end, 1e6)
    })
  })
}

/** The strokes of one Haza'ah: the `count` strokes from the one with the number `first` on (0 = the one upward). `once`: he does it once, and not again and again. */
interface Strokes { readonly first: number; readonly count: number; readonly once: boolean }
/** Seven times before the Paroches with the blood of a Chatas Penimis (Vayikra 4:6). */
const SEVEN: Strokes = { first: 1, count: 7, once: false }
/** Once upward and seven times downward on Yom Kippur, in the Kodesh HaKodashim and before the Paroches (Yoma 5:3-4). At each place he does it once. */
const ONE_AND_SEVEN: Strokes = { first: 0, count: 8, once: true }
/** The clock of the strokes at time `t`. After the last one his hand rests for the time of one more. */
const strokesAt = (c: Pick<Ctx, 'beasts'>, { first, count, once }: Strokes, t: number): number => {
  const { seconds } = SPRINKLING
  if (once && c.beasts?.sprinkler) return first * seconds + Math.max(0, c.beasts.sprinkler.since(t))
  const cycle = (count + 1) * seconds
  return first * seconds + t - Math.floor(t / cycle) * cycle
}

/**
 * Single drops that fly off a finger, one with each of the `strokes`: each is drawn out behind like a tear, 11 cm or more, however short its way is, so that
 * it is never a ball. It leaves the tip of the forefinger of the Kohen Gadol (`Sprinkler`) at the moment at which the finger stops, and as long as it hangs
 * on the finger it goes with it. Without him it leaves `hand`. `path` leads the drop of stroke `i` from `from` to where it comes down.
 */
function flickBlood(c: Ctx, into: THREE.Group, o: { strokes: Strokes; hand: THREE.Vector3; flight: number; size: number; path: (i: number, from: THREE.Vector3, u: number, out: THREE.Vector3) => void }): void {
  const { first, count } = o.strokes
  const { seconds, release } = SPRINKLING
  const side = new THREE.Vector3(0, 0, 1)
  const him = c.beasts?.sprinkler
  /** Which drop flies at time `t`, and how much of its way its head has gone: below 0 it still hangs on the finger. */
  const lead = (t: number): readonly [number, number] => {
    const clock = strokesAt(c, o.strokes, t)
    // Up to the next release it is the drop of the stroke before.
    const i = clamp(Math.floor((clock - release) / seconds) - first, 0, count - 1)
    return [i, (clock - (first + i) * seconds - release) / o.flight]
  }
  // Where the finger was when it let go of this drop, and how far it has gone since then.
  const [from, gone] = [o.hand.clone(), new THREE.Vector3()]
  /** The moment for which `from` was measured. That is done once for each drop, because he is put into another pose for it. */
  let known = NaN
  const hold = (t: number): void => {
    gone.set(0, 0, 0)
    if (!him) return
    const [i, now] = lead(t)
    // To a tenth of a millisecond, so that every moment of the flight finds the very same place.
    const then = Math.round((t - now * o.flight) * 1e4) / 1e4
    if (then !== known) {
      known = him.fingertip(then, (first + i) * seconds + release, from) ? then : NaN
      if (known !== then) { from.copy(o.hand); return }
    }
    if (now >= 0 && now < 1 && him.fingertip(t, strokesAt(c, o.strokes, t), gone)) gone.sub(from)
    else gone.set(0, 0, 0)
  }
  const path = (i: number, u: number, out: THREE.Vector3): void => {
    o.path(i, from, u, out)
    out.addScaledVector(gone, 1 - smoothstep(u, 0, 0.15))
  }
  // The part of the way that the tear is long.
  const tails = Array.from({ length: count }, (_, i) => {
    const [a, b] = [new THREE.Vector3(), new THREE.Vector3()]
    path(i, 0, a)
    path(i, 1, b)
    return clamp(0.11 / a.distanceTo(b), 0.075, 0.5)
  })
  c.f.ticks.push((t) => { if (into.visible) hold(t) })
  const drop = bloodStrands(c, into, 'drop', {
    strands: 1, rings: 16, sides: 10, across: () => side, flat: () => 1,
    place: (_k, v, t, out) => {
      const [i, u] = lead(t)
      const tail = tails[i]!
      path(i, clamp(u - tail * (1 - v), 0, 1), out)
      return u > 1 || u < 0 ? 0 : o.size * 2.2 * Math.pow(v, 1.5) * Math.sqrt(1 - v) * Math.min(1, u / tail)
    },
  })
  liquid(c, into, 'hazaah', [drop], (t, before) => { const [i, u] = lead(t); return u > 1 || u < 0 || i !== lead(before)[0] }, (fluid, cache) => {
    const clip = cache.clips[0]!
    const [a, b] = [new THREE.Vector3(), new THREE.Vector3()]
    // His hand goes a little to and fro with his breath, so the box has room about every way.
    const ways = Array.from({ length: count * 5 }, (_, k) => { const at = new THREE.Vector3(); path(Math.floor(k / 5), (k % 5) / 4, at); return at })
    return fluid.playFluid(cache, `${c.f.id}:fluid-hazaah`, clip.name, into, null, about(ways, 0.3), (surface, _wet, t) => {
      const [i, now] = lead(t)
      // Its last drops come a little after its head.
      surface.mesh.visible = now >= 0 && now < 1.4
      if (!surface.mesh.visible) return
      o.path(i, from, 0, a)
      o.path(i, from, 1, b)
      surface.show(now * o.flight, fluid.flickWarp({ path: (u, out) => path(i, u, out), now, reach: a.distanceTo(b), size: o.size / 0.014 }))
    })
  })
}

/** Drops that rise, widen and fade away: smoke. */
function riseStream(c: Ctx, into: THREE.Group, material: THREE.Material, from: THREE.Vector3, o: { count: number; height: number; period: number; size: number; sway: number }): void {
  swarm(c, into, material, o.count, (i, t, out) => {
    const u = fract(t / o.period + i / o.count)
    out.set(from.x + Math.sin(u * 9 + i * 1.7) * o.sway * u, from.y + o.height * u, from.z + Math.cos(u * 7 + i * 2.3) * o.sway * u)
    return o.size * (0.35 + u * 1.3) * smoothstep(u, 0, 0.12) * (1 - smoothstep(u, 0.72, 1))
  })
}

/** A pool of blood on a flat surface, and what runs from it to `to` and falls in: a low, wet rivulet and a thinner one beside it. */
function drain(c: Ctx, into: THREE.Group, bake: Bake, at: P3, to: P3, r: number): void {
  const a = m3(at)
  const run = m3(to).sub(a)
  bake.put(c.M.blood, c.G.disc, xf(a.clone().setY(a.y + 0.0012), [r, 1, r * 0.8], [0, 0.3, 0]))
  const side = new THREE.Vector3(-run.z, 0, run.x).normalize()
  bloodStrands(c, into, 'rivulet', {
    strands: 2, rings: 22, sides: 8, across: () => side, flat: () => 0.3,
    place: (k, v, t, out) => {
      out.copy(a).addScaledVector(run, v * (k ? 0.8 : 1)).addScaledVector(side, (k ? 0.03 * (1 - v * v) : 0) + 0.012 * Math.sin(v * 7 + k * 2) * (1 - v))
      out.y += 0.0015
      return (k ? 0.009 : 0.019) * (1 - 0.35 * v) * (1 + 0.16 * Math.sin(v * 13 - t * 5 + k))
    },
  })
}

/**
 * SW Yesod rivulet draining from the flush Yesod pool up and over the raised 0.032-amah blue marble Shitin plate
 * and funnel lips straight into the twin recessed Shitin drain holes (`sacredVessels.ts` plate bounds & lips).
 */
function shitinDrain(c: Ctx, into: THREE.Group, bake: Bake, at: P3, holes: readonly P3[], r: number): void {
  const a = m3(at)
  bake.put(c.M.blood, c.G.disc, xf(a.clone().setY(a.y + 0.0012), [r, 1, r * 0.8], [0, 0.3, 0]))
  const plateX = holes[0]![0]
  const plateEast = plateX + 0.30
  const yesodY = at[1]
  const side = new THREE.Vector3(0, 0, 1)
  bloodStrands(c, into, 'rivulet', {
    strands: 2, rings: 32, sides: 8, across: () => side, flat: () => 0.3,
    place: (k, v, t, out) => {
      const hole = (holes[k] ?? holes[0])!
      const rad = (k ? 0.0085 : 0.0145) * (1 - 0.3 * v) * (1 + 0.14 * Math.sin(v * 13 - t * 5 + k))
      const halfH = rad * 0.3
      const xAm = lerp(at[0], hole[0], v)
      // Curve gently from the SW Yesod pool center to each hole center once atop the marble plate.
      const curve = smoothstep(v, 0.25, 0.88)
      const zWob = 0.008 * Math.sin(v * 7 + k * 2) * (1 - v) * smoothstep(v, 0, 0.18)
      const zAm = lerp(at[2], hole[2], curve) + zWob / A
      // Lift cleanly onto the 0.032-amah marble plate strictly east of its vertical rim (`plateEast + 0.028` amos)
      // so 0 vertices bury inside the plate, crest over the 0.060-amah funnel lip, and drop into the open drain funnel.
      const upPlate = smoothstep(plateEast + 0.068 - xAm, 0, 0.038)
      const dHole = Math.hypot(xAm - hole[0], zAm - hole[2])
      const onRim = smoothstep(0.22 - dHole, 0, 0.055) * smoothstep(dHole - 0.108, 0, 0.032)
      const inHole = smoothstep(0.118 - dHole, 0, 0.045)
      const surfAm = yesodY + 0.032 * upPlate + 0.029 * onRim - 0.022 * inHole
      out.set(xAm * A, surfAm * A + halfH + 0.0012, zAm * A)
      return rad
    },
  })
}

/** The inside of a sprinkling bowl: how high the metal is at a distance from its axis, and the other way round. */
const BOWL_INSIDE = [[0, 0.015], [0.045, 0.018], [0.088, 0.05], [0.11, 0.092]] as const
const through = (x: number, from: 0 | 1): number => {
  const k = Math.max(1, BOWL_INSIDE.findIndex((p) => x <= p[from]))
  const [a, b] = [BOWL_INSIDE[k - 1]!, BOWL_INSIDE[k]!]
  return lerp(a[1 - from]!, b[1 - from]!, clamp((x - a[from]) / (b[from] - a[from]), 0, 1))
}
const LIP = 0.092
/**
 * The blood in a bowl that is tilted by `tilt` stays level, and reaches up to the height `brim` of the metal on the lower side. The middle of its surface
 * in the frame of the bowl, and half its size across and along the tilt.
 */
function levelIn(tilt: number, brim: number): { y: number; z: number; across: number; along: number } {
  const [lip, fall] = [through(brim, 1), Math.tan(Math.abs(tilt))]
  let far = lip - 0.002
  while (far > -lip && brim - (lip - far) * fall > through(Math.abs(far), 0)) far -= 0.002
  const middle = (lip + far) / 2
  const y = brim - (lip - middle) * fall
  return { y, z: Math.sign(tilt || 1) * middle, across: Math.sqrt(Math.max(1e-8, through(y, 1) ** 2 - middle ** 2)), along: (lip - far) / 2 / Math.cos(tilt) }
}
/** The forward lip of a bowl that stands at `foot`, looks to `yaw` and is tilted by `tilt`, in metres. */
const lipOf = (foot: THREE.Vector3, yaw: number, tilt: number): THREE.Vector3 => new THREE.Vector3(0, 0.0954, 0.1215).applyAxisAngle(_east, tilt).applyAxisAngle(_u, yaw).add(foot)

/** A sprinkling bowl held at `p` and turned by `tilt` about X. `blood` stands level in it, and comes up to the lip of a bowl that pours. */
function mizrak(c: Ctx, b: Bake, p: THREE.Vector3, o: { yaw?: number; tilt?: number; metal?: THREE.Material; blood?: boolean }): void {
  const metal = o.metal ?? (c.s.stone || c.s.era === 'bayis_rishon' ? c.M.gold : c.M.bronze)
  const rot: P3 = [o.tilt ?? 0, o.yaw ?? 0, 0]
  b.put(metal, c.G.bowl, xf(p, 1, rot))
  if (!o.blood) return
  const { y, z, across, along } = levelIn(rot[0], Math.abs(rot[0]) > 0.35 ? LIP : 0.07)
  b.put(c.M.blood, c.G.disc, xf(new THREE.Vector3(0, y, z).applyAxisAngle(_east, rot[0]).applyAxisAngle(_u, rot[1]).add(p), [across, 1, along], [0, rot[1], 0]))
}

// --- People ----------------------------------------------------------------

interface PersonOpts {
  at: THREE.Vector3
  yaw: number
  /** Where the hands are, in metres of the stage. */
  handR?: THREE.Vector3
  handL?: THREE.Vector3
  kohen?: boolean
  lean?: number
  /** The arms are drawn by the caller. */
  noArms?: boolean
  /** Parts of his own, in the local frame of the person: bowls, a knife. */
  /** `wristR`: where the sleeve of the right arm ends. */
  carry?: (b: Bake, hands: { r: THREE.Vector3; l: THREE.Vector3 }, wristR: THREE.Vector3) => void
  /** A Mizrak in his hands, with its foot at `at` in the local frame of the person. With `oneHand` it stands on the left palm alone. */
  bowl?: { at: THREE.Vector3; tilt?: number; metal?: THREE.Material; blood?: boolean; oneHand?: boolean }
  /** `carry` draws the right hand itself, because the fingers hold something. */
  ownHandR?: boolean
  /** How the palms lie on what they hold: at its sides unless told otherwise. */
  palm?: HumanPalm
  /** The beast on whose head both palms press. */
  handsOn?: THREE.Object3D
  /** How far from `at` a sculpt stands, whose robe is wider, in metres of the stage. */
  sculptAside?: THREE.Vector3
  /** Height of the ground at a place of the stage, for one who stands on a slope. */
  slope?: (x: number, z: number) => number
}
interface Person {
  group: THREE.Group
  pose: HeroHumanPose
  body: Set<THREE.Object3D>
  look: THREE.Vector3
  /** Lays the palms of one who presses on a beast on the head that is shown now. For the end of each tick, when the beast stands as it is drawn. */
  press?: () => void
}

/** The ground of `slope` about the feet of `group`, for a sculpt in it. `pose.lift` is how far the simple man is off the ground, as in the bob of his walk. */
const groundAbout = (group: THREE.Group, slope: (x: number, z: number) => number, pose: HeroHumanPose): HumanGround => (x, z) => {
  const at = group.position, sin = Math.sin(group.rotation.y), cos = Math.cos(group.rotation.y)
  return slope(at.x + cos * x + sin * z, at.z - sin * x + cos * z) - at.y + pose.lift
}
/** The ground of the whole court with the Kevesh and the top of the altar, in metres. */
const groundOf = (s: Site) => (x: number, z: number): number => groundAt(s, x / A, z / A) * A
/** For tests: the ground on which the people of the stage stand and walk, in metres. */
export const korbanGround = (era: TempleEraId, eastKevesh = false): ((x: number, z: number) => number) => groundOf(siteFor(era, eastKevesh))
/** What a man looks at who works with his hands: them, but not so far down that he hides his face. */
const lookAtHands = (look: THREE.Vector3, r: THREE.Vector3, l: THREE.Vector3): void => {
  look.addVectors(r, l).multiplyScalar(0.5)
  look.y = Math.min(look.y, 1.2)
  look.z = Math.max(look.z, 0.45)
}

/** The palms of a sculpt on a Mizrak: halfway up its two sides, or the left one under its foot. */
const holdBowl = (pose: HeroHumanPose, { at, tilt = 0, oneHand = false }: NonNullable<PersonOpts['bowl']>): void => {
  const on = (out: THREE.Vector3, x: number, y: number): void => { out.set(x, y, 0).applyAxisAngle(_east, tilt).add(at) }
  if (oneHand) { on(pose.left, 0.012, 0); pose.leftPalm = 'up'; return }
  on(pose.right, -0.104, 0.05)
  on(pose.left, 0.104, 0.05)
  pose.rightPalm = pose.leftPalm = 'cup'
}
const _east = new THREE.Vector3(1, 0, 0)
/** How far a sculpt bows so that its hands come to their places without a stretched arm, in radians. */
const bowToReach = (pose: HeroHumanPose): number => {
  for (let bow = 0; bow < 0.9; bow += 0.05) {
    // The shoulders go round the hips, and the hips sit back a little.
    const y = 0.98 + 0.4 * Math.cos(bow)
    const z = 0.4 * Math.sin(bow) - 0.19 * Math.sin(bow / 2) + 1.4 * Math.sin(pose.lean)
    const far = (hand: THREE.Vector3, x: number): number => Math.hypot(hand.x - x, hand.y - y, hand.z - z)
    if (Math.max(pose.rightPalm ? far(pose.right, -0.18) : 0, pose.leftPalm ? far(pose.left, 0.18) : 0) < 0.58) return bow
  }
  return 0.9
}

const _pole = new THREE.Vector3()
const _dir = new THREE.Vector3()
/** The elbow of an arm of two bones (`l1` above the elbow, `l2` below) from the shoulder to the hand, bent down and outward. */
function elbowOf(shoulder: THREE.Vector3, hand: THREE.Vector3, side: number, l1 = 0.3, l2 = 0.27, [out, up, back]: P3 = [0.55, -1, -0.45]): THREE.Vector3 {
  const d = hand.clone().sub(shoulder)
  const dist = Math.max(d.length(), 1e-3)
  _dir.copy(d).divideScalar(dist)
  if (dist >= l1 + l2 - 0.01) return shoulder.clone().addScaledVector(_dir, l1 * (dist / (l1 + l2)))
  const along = (dist * dist + l1 * l1 - l2 * l2) / (2 * dist)
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along))
  _pole.set(side * out, up, back)
  _pole.addScaledVector(_dir, -_pole.dot(_dir)).normalize()
  return shoulder.clone().addScaledVector(_dir, along).addScaledVector(_pole, h)
}
/** A unit shape that lies along `a`-`b` (its Y runs from one to the other), with the radii `rx` and `rz` across. */
function along(a: THREE.Vector3, b: THREE.Vector3, rx: number, rz = rx, len = 0): THREE.Matrix4 {
  const d = b.clone().sub(a)
  const l = len || Math.max(d.length(), 1e-4)
  _q.setFromUnitVectors(_u, d.normalize())
  return new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), _q, _s.set(rx, l, rz))
}

/**
 * A hand: palm, four fingers and a thumb, along the line from the wrist `w` to the fingertips at `tip`. The back of the hand turns to
 * the side of the body (`sx`, -1 on the right of the figure).
 */
function handAt(b: Bake, M: Mats, G: Geos, wrist: THREE.Vector3, tip: THREE.Vector3, sx: number): void {
  const d = tip.clone().sub(wrist)
  const len = Math.max(d.length(), 0.05)
  const dir = d.clone().divideScalar(len)
  const palmEnd = wrist.clone().addScaledVector(dir, 0.085)
  b.put(M.skin, G.sphere, along(wrist, palmEnd, 0.042, 0.024, 0.055))
  const finger = palmEnd.clone().addScaledVector(dir, 0.045)
  b.put(M.skin, G.sphere, along(palmEnd, finger, 0.04, 0.02, 0.05))
  const tipEnd = wrist.clone().addScaledVector(dir, 0.17)
  b.put(M.skin, G.sphere, along(finger, tipEnd, 0.034, 0.016, 0.04))
  const side = new THREE.Vector3(sx, 0, 0)
  b.put(M.skin, G.sphere, along(wrist.clone().addScaledVector(side, 0.035).addScaledVector(dir, 0.02), wrist.clone().addScaledVector(side, 0.048).addScaledVector(dir, 0.1), 0.017, 0.017, 0.045))
}

/** An open hand: the palm on y = 0 with its heel at the origin, and the fingers to +Z. */
function openHand(b: Bake, M: Mats, G: Geos, sx: number): void {
  const part = (p: P3, s: P3, rot: P3 = [0, 0, 0]): void => { b.put(M.skin, G.sphere, xf(new THREE.Vector3(...p), s, rot)) }
  part([0, 0.013, 0.045], [0.038, 0.013, 0.05])
  part([0, 0.017, 0.006], [0.029, 0.017, 0.03])
  for (const [i, long] of [0.036, 0.042, 0.045, 0.039].entries()) part([-sx * (i - 1.5) * -0.0172, 0.0095, 0.082 + long * 0.9], [0.0092, 0.0095, long])
  part([-sx * 0.0335, 0.0105, 0.05], [0.0105, 0.0105, 0.04], [0, sx * 0.05, 0])
  // The wrist, which goes up into the sleeve.
  part([0, 0.034, -0.026], [0.026, 0.02, 0.04], [0.5, 0, 0])
}

/** A mesh as it is shown now: its corners, three numbers for each, and its faces. */
interface Skin { readonly points: Float64Array; readonly index: THREE.BufferAttribute | null }

/** The corners of a mesh, bones and all, in the frame `to` (which starts from the world). Its matrices are up to date. */
function pointsOf(mesh: THREE.Mesh, to: THREE.Matrix4): Float64Array {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes as Record<string, THREE.BufferAttribute | undefined>
  const count = position!.count
  const out = new Float64Array(count * 3)
  const { skeleton, bindMatrix, bindMatrixInverse } = mesh as THREE.SkinnedMesh
  const whole = new THREE.Matrix4().multiplyMatrices(to, mesh.matrixWorld)
  const rigged = skeleton && skinIndex && skinWeight
  const ways = rigged
    ? skeleton.bones.map((bone, i) => new THREE.Matrix4().multiplyMatrices(whole, bindMatrixInverse).multiply(bone.matrixWorld).multiply(skeleton.boneInverses[i]!).multiply(bindMatrix).elements)
    : [whole.elements]
  for (let i = 0; i < count; i++) {
    const x = position!.getX(i)
    const y = position!.getY(i)
    const z = position!.getZ(i)
    for (let k = 0; k < (rigged ? 4 : 1); k++) {
      const share = rigged ? skinWeight.getComponent(i, k) : 1
      if (!share) continue
      const m = ways[rigged ? skinIndex.getComponent(i, k) : 0]!
      out[i * 3] += share * (m[0]! * x + m[4]! * y + m[8]! * z + m[12]!)
      out[i * 3 + 1] += share * (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!)
      out[i * 3 + 2] += share * (m[2]! * x + m[6]! * y + m[10]! * z + m[14]!)
    }
  }
  return out
}

/** The faces of the skins that can lie under the palms, nine numbers for each. */
function facesUnder(skins: readonly Skin[]): number[] {
  const [side, front, high] = [0.11, 0.16, 0.3]
  // A hand on the crown does not bend down as far as this.
  const low = -0.15
  const found: number[] = []
  for (const { points, index } of skins) {
    const count = index ? index.count : points.length / 3
    for (let i = 0; i < count; i += 3) {
      const a = (index ? index.getX(i) : i) * 3
      const ax = points[a]!
      const az = points[a + 2]!
      // No face is as wide as 10 cm, so most of them are out at once.
      if (Math.abs(ax) > side + 0.1 || Math.abs(az) > front + 0.1) continue
      const b = (index ? index.getX(i + 1) : i + 1) * 3
      const c = (index ? index.getX(i + 2) : i + 2) * 3
      const bx = points[b]!
      const bz = points[b + 2]!
      const cx = points[c]!
      const cz = points[c + 2]!
      if ((ax > side && bx > side && cx > side) || (ax < -side && bx < -side && cx < -side)) continue
      if ((az > front && bz > front && cz > front) || (az < -front && bz < -front && cz < -front)) continue
      const ay = points[a + 1]!
      const by = points[b + 1]!
      const cy = points[c + 1]!
      if ((ay > high && by > high && cy > high) || (ay < low && by < low && cy < low)) continue
      found.push(ax, ay, az, bx, by, bz, cx, cy, cz)
    }
  }
  return found
}

/** The place under a hand is read in cells of 2 mm, from beside the palm and behind the wrist to past the fingertips. */
const CELL = 0.002
const [BED_X, BED_Z, BED_W, BED_L] = [-0.047, -0.03, 48, 106]
/** A hand bends no more than in a curve of 11 cm. So much it falls away from a high place within one cell, and with the square of the way after it. */
const FALL = CELL ** 2 / 0.22
/** The high places that count in one row of the grid, and from where on each of them does. */
const [_peaks, _from] = [new Int32Array(BED_L), new Float64Array(BED_L + 1)]
/** From every place of a row the hand falls away to both sides. Gives the highest of all these curves in each cell (the lower envelope of Felzenszwalb, upside down). */
function spread(rows: Float64Array, first: number, step: number, count: number, out: Float64Array): void {
  let last = 0
  _peaks[0] = 0
  _from[0] = -Infinity
  for (let i = 1; i < count; i++) {
    const h = rows[first + i * step]!
    let from = 0
    for (;; last--) {
      const k = _peaks[last]!
      from = (rows[first + k * step]! - h) / (2 * FALL * (i - k)) + (i + k) / 2
      if (from > _from[last]!) break
    }
    _peaks[++last] = i
    _from[last] = from
  }
  for (let i = 0, n = 0; i < count; i++) {
    while (n < last && _from[n + 1]! < i) n++
    const k = _peaks[n]!
    out[first + i * step] = rows[first + k * step]! - FALL * (i - k) ** 2
  }
}

/**
 * The height on which a hand rests, which lies at `ox`, `oz` on the crown and is turned by the angle of `sin` and `cos`. Each face under it is drawn once
 * into a grid of heights, never lower than it is: a cell gets the highest place of the face within it. The hand lies on the highest places under it and
 * bends as far as a hand can. So it bridges the hollows between the locks.
 */
function bedOf(faces: readonly number[], ox: number, oz: number, sin: number, cos: number): (x: number, z: number) => number {
  const tops = new Float64Array(BED_W * BED_L).fill(-1)
  for (let i = 0; i < faces.length; i += 9) {
    const ax = ((faces[i]! - ox) * cos - (faces[i + 2]! - oz) * sin - BED_X) / CELL
    const az = ((faces[i]! - ox) * sin + (faces[i + 2]! - oz) * cos - BED_Z) / CELL
    const bx = ((faces[i + 3]! - ox) * cos - (faces[i + 5]! - oz) * sin - BED_X) / CELL
    const bz = ((faces[i + 3]! - ox) * sin + (faces[i + 5]! - oz) * cos - BED_Z) / CELL
    const cx = ((faces[i + 6]! - ox) * cos - (faces[i + 8]! - oz) * sin - BED_X) / CELL
    const cz = ((faces[i + 6]! - ox) * sin + (faces[i + 8]! - oz) * cos - BED_Z) / CELL
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5))
    const x1 = Math.min(BED_W - 1, Math.floor(Math.max(ax, bx, cx) + 0.5))
    const z0 = Math.max(0, Math.ceil(Math.min(az, bz, cz) - 0.5))
    const z1 = Math.min(BED_L - 1, Math.floor(Math.max(az, bz, cz) + 0.5))
    if (x0 > x1 || z0 > z1) continue
    const ay = faces[i + 1]!
    const by = faces[i + 4]!
    const cy = faces[i + 7]!
    const high = Math.max(ay, by, cy)
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az)
    // A face that stands upright has no slope to go by, so all its cells get its highest place.
    const flat = Math.abs(area) > 1e-3
    const slopeX = flat ? ((by - ay) * (cz - az) - (cy - ay) * (bz - az)) / area : 0
    const slopeZ = flat ? ((cy - ay) * (bx - ax) - (by - ay) * (cx - ax)) / area : 0
    const more = (Math.abs(slopeX) + Math.abs(slopeZ)) * 0.5
    const side = area < 0 ? -1 : 1
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      if (flat && (outside(ax, az, bx, bz, x, z, side) || outside(bx, bz, cx, cz, x, z, side) || outside(cx, cz, ax, az, x, z, side))) continue
      const top = flat ? Math.min(high, ay + slopeX * (x - ax) + slopeZ * (z - az) + more) : high
      if (top > tops[z * BED_W + x]!) tops[z * BED_W + x] = top
    }
  }
  // From every high place the hand falls away to all sides: first across the hand, then along it.
  const across = new Float64Array(tops.length)
  const bed = new Float64Array(tops.length)
  for (let z = 0; z < BED_L; z++) spread(tops, z * BED_W, 1, BED_W, across)
  for (let x = 0; x < BED_W; x++) spread(across, x, BED_W, BED_L, bed)
  return (x, z) => {
    const [i, k] = [clamp((x - BED_X) / CELL, 0, BED_W - 1.001), clamp((z - BED_Z) / CELL, 0, BED_L - 1.001)]
    const [i0, k0] = [Math.floor(i), Math.floor(k)]
    const n = k0 * BED_W + i0
    return lerp(lerp(bed[n]!, bed[n + 1]!, i - i0), lerp(bed[n + BED_W]!, bed[n + BED_W + 1]!, i - i0), k - k0) + 0.0006
  }
}
/** Whether a whole cell of the grid lies on the outer side of an edge. */
const outside = (ax: number, az: number, bx: number, bz: number, x: number, z: number, side: number): boolean =>
  side * ((bx - ax) * (z - az) - (bz - az) * (x - ax)) < -0.5 * (Math.abs(bx - ax) + Math.abs(bz - az))

/** The corners of the skin that a man can touch with his chest or his arms, seen from between his shoulders. */
function nearPoints(skins: readonly Skin[], to: THREE.Matrix4): Float64Array {
  const m = to.elements
  const found: number[] = []
  for (const { points } of skins) for (let i = 0; i < points.length; i += 3) {
    const px = points[i]!
    const pz = points[i + 2]!
    const y = points[i + 1]! + m[13]!
    if (y < -0.8 || y > 0.35) continue
    const x = m[0]! * px + m[8]! * pz + m[12]!
    const z = m[2]! * px + m[10]! * pz + m[14]!
    if (Math.abs(x) < 0.8 && z < 0.1 && z > -0.8) found.push(x, y, z)
  }
  return Float64Array.from(found)
}

/** The ways an elbow can point: it hangs, or it goes out to the side or up. */
const WAYS: readonly P3[] = [[0.55, -1, -0.45], [1, -0.4, -0.3], [1, 0.3, -0.2], [0.6, 1, 0]]
/** How far the points stay from the line between `a` and `b`, as a share of the 6.5 cm that an arm and its sleeve need. 1 is enough. */
function clearOf(points: Float64Array, a: THREE.Vector3, b: THREE.Vector3, aside: number, far: number): number {
  const need = 0.065
  const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z]
  const long = dx * dx + dy * dy + dz * dz || 1
  const [x0, x1] = [Math.min(a.x, b.x) - need, Math.max(a.x, b.x) + need]
  const [y0, y1] = [Math.min(a.y, b.y) - need, Math.max(a.y, b.y) + need]
  let least = need * need
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i]! - aside
    const y = points[i + 1]!
    if (x < x0 || x > x1 || y < y0 || y > y1) continue
    const z = points[i + 2]! + far
    const k = clamp(((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / long, 0, 1)
    least = Math.min(least, (a.x + k * dx - x) ** 2 + (a.y + k * dy - y) ** 2 + (a.z + k * dz - z) ** 2)
  }
  return Math.sqrt(least) / need
}

/**
 * Both palms of `group`, a man in the frame of the stage, press on the head of `beast` (Vayikra 1:4; Menachos 93a), between its horns (Yoma 36a). The
 * stage cannot know that head: a sculpt has another crown than the simple beast, and comes later. So the hands are laid on the skin that is shown, and
 * bend with it. Then they go with the head as it breathes, and the sleeves follow them. The man stands where his arms are almost straight, for
 * one leans with all his strength (Menachos 93a). `at`: where the hands would lie on the simple beast, in the world.
 */
function pressOn(c: Ctx, group: THREE.Group, beast: THREE.Object3D, at: THREE.Vector3, sleeve: THREE.Material): () => void {
  const REACH = 0.5
  const hands = ([-1, 1] as const).map((sx) => {
    const b = new Bake()
    openHand(b, c.M, c.G, sx)
    const own = new THREE.Group()
    b.flush(own, c.f.owned, `${c.f.id}:person`)
    const mesh = own.children[0] as THREE.Mesh
    const arm = new THREE.Mesh(new THREE.BufferGeometry(), sleeve)
    arm.name = mesh.name
    for (const m of [mesh, arm]) { m.matrixAutoUpdate = false; m.visible = false; group.add(m) }
    return { sx, mesh, flat: mesh.geometry, arm, shoulder: new THREE.Vector3(sx * 0.178, 1.365, 0), wrist: new THREE.Vector3(), on: new THREE.Matrix4(), to: new THREE.Vector3() }
  })
  const free = (): void => { for (const { mesh, flat, arm } of hands) { arm.geometry.dispose(); if (mesh.geometry !== flat) mesh.geometry.dispose() } }
  c.f.extra.push(free)
  /** What the hands go with: the head of a sculpt, or the simple beast. */
  let hold: THREE.Object3D | null = null
  let skin: THREE.Object3D | null = null
  const shown = (): boolean => {
    let o = skin
    while (o && o !== beast && o.visible) o = o.parent
    return o === beast
  }
  const find = (): void => {
    skin = hold = null
    group.updateWorldMatrix(true, false)
    beast.updateWorldMatrix(true, false)
    // This one also brings the skin of a sculpt to its bones.
    beast.updateMatrixWorld(true)
    const [p, q] = [new THREE.Vector3(), new THREE.Vector3()]
    const ahead = new THREE.Vector3(0, 0, 1).transformDirection(group.matrixWorld).setY(0).normalize()
    const middle = at.clone()
    const [left, right] = [beast.getObjectByName('ear_L'), beast.getObjectByName('ear_R')]
    if (left && right) {
      // Between the ears, along the way that the face looks.
      middle.addVectors(left.getWorldPosition(p), right.getWorldPosition(q)).multiplyScalar(0.5)
      p.sub(q).setY(0).normalize()
      q.set(p.z, 0, -p.x)
      ahead.copy(q.dot(ahead) < 0 ? q.negate() : q)
    }
    const aside = new THREE.Vector3(ahead.z, 0, -ahead.x)
    // The skin that is shown: the corners of all meshes, `aside` of the middle, above it and `ahead` of it.
    const crown = new THREE.Matrix4().makeBasis(aside, _u, ahead).setPosition(middle).invert()
    const skins: Skin[] = []
    let horned = false
    beast.traverseVisible((o) => {
      const mesh = o as THREE.Mesh
      // A mesh that only casts a shadow is no skin.
      if (!mesh.isMesh || (mesh.material as THREE.Material).colorWrite === false) return
      if (/horn/.test(mesh.name)) { horned = true; return }
      skins.push({ points: pointsOf(mesh, crown), index: mesh.geometry.index })
      skin ??= mesh
    })
    if (!skin) return
    hold = beast.getObjectByName('head') ?? beast
    // The palms lie side by side. Where there are horns they lie a little behind them, and the fingers go through between them.
    const behind = horned ? -0.12 : -0.062
    const wrists = new THREE.Vector3()
    const under = facesUnder(skins)
    for (const hand of hands) {
      const [sin, cos] = [Math.sin(-hand.sx * 0.05), Math.cos(-hand.sx * 0.05)]
      const [ox, oz] = [hand.sx * 0.0505, behind]
      const bed = bedOf(under, ox, oz, sin, cos)
      const geometry = hand.flat.clone()
      const position = geometry.getAttribute('position')
      const normal = geometry.getAttribute('normal')
      for (let i = 0; i < position.count; i++) {
        const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
        const h = bed(x, Math.max(z, 0))
        const [dx, dz] = [(bed(x + 0.004, Math.max(z, 0)) - bed(x - 0.004, Math.max(z, 0))) / 0.008, z > 0 ? (bed(x, z + 0.004) - bed(x, Math.max(0, z - 0.004))) / 0.008 : 0]
        p.set(normal.getX(i) - dx * normal.getY(i), normal.getY(i), normal.getZ(i) - dz * normal.getY(i)).normalize()
        normal.setXYZ(i, p.x, p.y, p.z)
        position.setY(i, y + h)
      }
      geometry.computeBoundingSphere()
      if (hand.mesh.geometry !== hand.flat) hand.mesh.geometry.dispose()
      hand.mesh.geometry = geometry
      // From the hand to the world, and from there to the head.
      const z = aside.clone().multiplyScalar(sin).addScaledVector(ahead, cos)
      const x = new THREE.Vector3(z.z, 0, -z.x)
      hand.on.makeBasis(x, _u, z).setPosition(middle.clone().addScaledVector(aside, ox).addScaledVector(ahead, oz))
      hand.wrist.set(0, bed(0, 0) + 0.05, -0.052)
      wrists.addScaledVector(q.copy(hand.wrist).applyMatrix4(hand.on), 0.5)
      hand.on.premultiply(new THREE.Matrix4().copy(hold!.matrixWorld).invert())
    }
    // He stands behind his hands, as far as his arms reach. Where the neck of the beast is in his way he stands beside it: he takes the nearest place in
    // which neither his chest nor his sleeves (6.5 cm round the arm) go through its skin. Every step to the side brings him nearer to the Kohen who slaughters.
    const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(_u, group.rotation.y)
    const beside = new THREE.Vector3(1, 0, 0).applyAxisAngle(_u, group.rotation.y)
    const chest = new THREE.Vector3(0, 1.365, 0).applyEuler(group.rotation)
    const foot = group.position.y + group.parent!.getWorldPosition(p).y
    const drop = wrists.y - foot - chest.y
    const lean = chest.dot(forward) / chest.y
    // The skin near him, from the middle between his shoulders: to his left, up and forward, as from a place `far` behind the wrists.
    const toMe = new THREE.Matrix4().makeBasis(beside, _u, forward).setPosition(wrists.x, foot + chest.y, wrists.z).invert().multiply(crown.invert())
    const about = nearPoints(skins, toMe)
    const placeAt = (step: number): { aside: number; far: number; room: number; poles: P3[] } => {
      const aside = step * 0.1
      const far = Math.sqrt(Math.max(0.04, REACH * REACH - drop * drop - (0.13 + Math.abs(aside)) ** 2))
      // How much room there is: 1 is enough. The chest is an oval, and an arm in its sleeve a rod.
      let room = 1
      for (let i = 0; i < about.length; i += 3) {
        const x = about[i]! - aside
        const y = about[i + 1]!
        const z = about[i + 2]! + far
        if (y < 0.1 && Math.abs(x) < 0.262) room = Math.min(room, Math.hypot(x / 0.262, (z - y * lean) / 0.204))
      }
      const poles = hands.map(({ sx }) => {
        const [from, to] = [new THREE.Vector3(sx * 0.178, 0, 0), new THREE.Vector3(sx * 0.045 - aside, drop, far)]
        // The elbow hangs, or it goes out to the side or up, if the neck is under it.
        let [best, most] = [WAYS[0]!, -1]
        for (const pole of WAYS) {
          const elbow = elbowOf(from, to, sx, 0.3, 0.27, pole)
          const least = Math.min(clearOf(about, from, elbow, aside, far), clearOf(about, elbow, elbow.clone().lerp(to, 0.75), aside, far))
          if (least > most) [best, most] = [pole, least]
          if (most >= 1) break
        }
        room = Math.min(room, most)
        return best
      })
      return { aside, far, room, poles }
    }
    let place = placeAt(0)
    for (const step of [1, -1, 2, -2, 3, -3]) {
      if (place.room >= 1) break
      const other = placeAt(step)
      if (other.room > place.room) place = other
    }
    const { aside: step, far, poles } = place
    p.copy(wrists).addScaledVector(forward, -far - chest.dot(forward)).addScaledVector(beside, step)
    group.parent!.worldToLocal(p)
    group.position.set(p.x, group.position.y, p.z)
    group.updateMatrixWorld(true)
    for (const hand of hands) {
      group.worldToLocal(hand.to.copy(hand.wrist).applyMatrix4(hand.on).applyMatrix4(hold.matrixWorld))
      hand.arm.geometry.dispose()
      hand.arm.geometry = sculptedSleeveGeo(hand.shoulder, elbowOf(hand.shoulder, hand.to, hand.sx, 0.3, 0.27, poles[hands.indexOf(hand)]), hand.to, hand.sx)
      hand.mesh.visible = hand.arm.visible = true
    }
  }
  const toMan = new THREE.Matrix4()
  const [was, now, turn, size] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()]
  return () => {
    if (!shown()) find()
    if (!hold) return
    hold.updateWorldMatrix(true, false)
    group.updateWorldMatrix(true, false)
    toMan.copy(group.matrixWorld).invert().multiply(hold.matrixWorld)
    for (const { mesh, arm, on, wrist, shoulder, to } of hands) {
      mesh.matrix.multiplyMatrices(toMan, on)
      // The sleeve turns about the shoulder, and reaches to the wrist.
      was.subVectors(to, shoulder)
      now.copy(wrist).applyMatrix4(mesh.matrix).sub(shoulder)
      const k = now.length() / was.length()
      turn.setFromUnitVectors(was.normalize(), now.normalize())
      arm.matrix.compose(was.copy(shoulder).applyQuaternion(turn).multiplyScalar(-k).add(shoulder), turn, size.setScalar(k))
      mesh.matrixWorldNeedsUpdate = arm.matrixWorldNeedsUpdate = true
    }
  }
}

/**
 * A man of 1.7 m, barefoot. The Kohen wears the white kesones with the blue avnet and the white mitznefes; the Israelite wears a tunic, a
 * belt, a mantle on his shoulders and a head-cloth. The arms are baked in the pose given: a shoulder, an elbow that bends, a sleeve and a
 * hand. The beard and the face are of the same man in both.
 */
function person(c: Ctx, o: PersonOpts, into: THREE.Group): Person {
  const { M, G } = c
  const b = new Bake()
  /** What stays in view when a sculpt takes the place of the body. */
  const kept = new Bake()
  const group = new THREE.Group()
  group.name = o.kohen ? 'kohen' : 'owner'
  group.position.copy(o.at)
  group.rotation.set(o.lean ?? 0, o.yaw, 0, 'YXZ')
  group.updateMatrixWorld(true)
  const inv = group.matrixWorld.clone().invert()
  const modernOwner = !o.kohen && c.s.era === 'bayis_shlishi'
  const sleeveMat = o.kohen ? M.robe : modernOwner ? M.suit : M.tunic
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
  const put = (mat: THREE.Material, g: THREE.BufferGeometry, p: P3, s: number | P3 = 1, rot: P3 = [0, 0, 0]): void => { b.put(mat, g, xf(v(...p), s, rot)) }
  // Soft radial ground contact shadow disc beneath feet.
  kept.put(M.contactShadow, G.disc, xf(v(0, 0.008, 0.02), [0.34, 1, 0.28]))
  // Bare feet on Har HaBayis (Berachos 9:5), with ankles connecting cleanly to legs/trousers (zero air gap).
  for (const sx of [-1, 1]) {
    put(M.skin, G.sphere, [sx * 0.095, 0.03, 0.055], [0.04, 0.03, 0.11])
    put(M.skin, G.sphere, [sx * 0.095, 0.022, 0.15], [0.035, 0.02, 0.04])
    if (modernOwner) {
      // Bare ankle cuff + full-length dark Yom Tov trouser leg.
      put(M.skin, G.cyl, [sx * 0.095, 0.065, 0.02], [0.034, 0.09, 0.036])
      put(M.trouser, G.cyl, [sx * 0.095, 0.48, 0.015], [0.072, 0.78, 0.074])
    } else if (!o.kohen) {
      // Lower legs / calves bridging the tunic hem (y=0.14) cleanly down to the bare feet.
      put(M.skin, G.cyl, [sx * 0.095, 0.14, 0.022], [0.042, 0.24, 0.044])
    }
  }
  if (o.kohen) {
    // The long white kesones, wider at the shoulders than it is deep.
    b.put(M.robe, G.robe, xf(v(0, 0, 0), [1.16, 1, 0.84]))
    // The avnet: wound twice at the waist, with the end hanging down in front.
    put(M.sash, G.ring, [0, 1.02, 0], [0.185, 0.42, 0.14])
    put(M.sash, G.ring, [0, 1.09, 0], [0.19, 0.36, 0.142])
    put(M.sash, G.box, [0.05, 0.8, 0.152], [0.065, 0.46, 0.014], [0, 0, 0.04])
  } else if (modernOwner) {
    // Contemporary Yom Tov dark suit jacket, crisp white shirt V, collar & belt.
    b.put(M.suit, G.jacket, xf(v(0, 0, 0), [1.16, 1, 0.84]))
    put(M.trouser, G.box, [0, 0.84, 0.01], [0.28, 0.14, 0.17])
    put(M.shirt, G.box, [0, 1.32, 0.132], [0.088, 0.26, 0.032])
    put(M.shirt, G.ring, [0, 1.465, 0.01], [0.082, 0.24, 0.072])
    put(M.hatBand, G.ring, [0, 0.90, 0.005], [0.165, 0.22, 0.13])
  } else {
    b.put(M.tunic, G.tunic, xf(v(0, 0, 0), [1.16, 1, 0.84]))
    put(M.mantle, G.ring, [0, 1.03, 0], [0.185, 0.3, 0.14])
    // Sculpted draped mantle sweeping cleanly over both shoulders and down the back.
    put(M.mantle, G.mantle, [0, 0, 0], 1)
  }
  // The neck and the head, with the face of a bearded man.
  put(M.skin, G.cyl, [0, 1.5, 0.01], [0.042, 0.1, 0.042])
  put(M.skin, G.sphere, [0, 1.6, 0.012], [0.092, 0.115, 0.1])
  for (const sx of [-1, 1]) {
    put(M.skin, G.sphere, [sx * 0.092, 1.6, 0.0], [0.014, 0.03, 0.02])
    // The eyes and the brows stand on the surface of the face (the head is 0.1 m deep at this height).
    put(M.doveEye, G.sphere, [sx * 0.037, 1.625, 0.099], [0.009, 0.007, 0.006])
    put(M.beard, G.sphere, [sx * 0.04, 1.65, 0.094], [0.02, 0.004, 0.006], [0, 0, sx * 0.2])
  }
  put(M.skin, G.sphere, [0, 1.6, 0.112], [0.016, 0.026, 0.022])
  put(M.beard, G.sphere, [0, 1.505, 0.05], [0.08, 0.07, 0.056])
  put(M.beard, G.sphere, [0, 1.565, 0.102], [0.042, 0.011, 0.016])
  put(M.beard, G.sphere, [0, 1.49, 0.09], [0.034, 0.042, 0.026])
  put(M.hair, G.sphere, [0, 1.65, -0.012], [0.1, 0.085, 0.105])
  if (o.kohen) {
    // The mitznefes: a white cloth wound about the head in a low turban, with a flat crown.
    put(M.turban, G.dome, [0, 1.69, 0.0], [0.118, 0.09, 0.12])
    for (const [y, r, t] of [[1.69, 0.123, 0.36], [1.712, 0.116, 0.36], [1.734, 0.104, 0.36]] as const) put(M.turban, G.ring, [0, y, 0.0], [r, t, r * 1.02])
  } else if (modernOwner) {
    // Dark contemporary Yom Tov fedora with brim, crown, and ribbon band.
    put(M.hat, G.cyl, [0, 1.695, 0.0], [0.175, 0.012, 0.195])
    put(M.hat, G.cyl, [0, 1.745, -0.002], [0.105, 0.105, 0.118])
    put(M.hat, G.dome, [0, 1.79, -0.002], [0.103, 0.038, 0.116])
    put(M.hatBand, G.cyl, [0, 1.71, -0.002], [0.108, 0.024, 0.121])
  } else {
    // A cloth for the head, bound with a cord.
    put(M.mantle, G.dome, [0, 1.66, -0.004], [0.115, 0.085, 0.118])
    put(M.hair, G.ring, [0, 1.665, 0.0], [0.108, 0.2, 0.112])
  }
  const rest = { r: v(-0.26, 0.86, 0.14), l: v(0.26, 0.86, 0.14) }
  const hands = {
    r: o.handR ? o.handR.clone().applyMatrix4(inv) : rest.r,
    l: o.handL ? o.handL.clone().applyMatrix4(inv) : rest.l,
  }
  const wristR = hands.r.clone()
  // The sculpts lay their own palms on a beast (`handsOn`). He who wears the dress of our time has no sculpt.
  const presses = modernOwner && Boolean(o.handsOn)
  for (const side of o.noArms || presses ? [] : (['r', 'l'] as const)) {
    const sx = side === 'r' ? -1 : 1
    const shoulder = v(sx * 0.178, 1.365, 0)
    const hand = hands[side]
    const elbow = elbowOf(shoulder, hand, sx)
    // Continuous sculpted sleeve blending seamlessly from inside the shoulder down to the wrist.
    const dir = hand.clone().sub(elbow).normalize()
    const wrist = hand.clone().addScaledVector(dir, -0.12)
    const sleeveGeo = sculptedSleeveGeo(shoulder, elbow, wrist, sx)
    b.put(sleeveMat, sleeveGeo, new THREE.Matrix4())
    c.f.extra.push(() => sleeveGeo.dispose())
    b.put(M.skin, G.cyl, between(wrist.clone().addScaledVector(dir, -0.012), wrist.clone().addScaledVector(dir, 0.02), 0.028))
    if (side === 'r') wristR.copy(wrist)
    if (side === 'l' || !o.ownHandR) handAt(b, M, G, wrist, hand, sx)
  }
  o.carry?.(kept, hands, wristR)
  if (o.bowl) mizrak(c, kept, o.bowl.at, o.bowl)
  b.flush(group, c.f.owned, c.f.id + ':person')
  const body = new Set<THREE.Object3D>(group.children)
  kept.flush(group, c.f.owned, c.f.id + ':held')
  into.add(group)

  const pose = heroHumanPose()
  pose.tilt = pose.lean = o.lean ?? 0
  const look = new THREE.Vector3(0, 1.3, 1.6)
  if (o.handR) { pose.right.copy(o.ownHandR ? wristR : hands.r); pose.rightPalm = o.ownHandR ? 'wrist' : o.palm ?? 'in' }
  if (o.handL) { pose.left.copy(hands.l); pose.leftPalm = o.palm ?? 'in' }
  if (o.bowl) holdBowl(pose, o.bowl)
  pose.bend = bowToReach(pose)
  if (o.palm === 'down') lookAtHands(look, hands.r, hands.l)
  // On Yom Tov of the third House the owners wear the dress of our time, which the sculpts do not have.
  if (!modernOwner) c.beasts?.human?.({ group, kohen: Boolean(o.kohen), body, pose, look, ownHandR: Boolean(o.ownHandR), ...(o.slope ? { ground: groundAbout(group, o.slope, pose) } : {}), ...(o.handsOn ? { handsOn: o.handsOn } : {}), ...(o.sculptAside ? { sculptAt: o.sculptAside.clone().applyAxisAngle(_u, -o.yaw).toArray() } : {}) })
  const press = presses ? pressOn(c, group, o.handsOn!, hands.r.clone().add(hands.l).multiplyScalar(0.5).applyMatrix4(group.matrixWorld), sleeveMat) : undefined
  return { group, pose, body, look, ...(press ? { press } : {}) }
}

/** A person who faces `to`. */
const facing = (from: THREE.Vector3, to: THREE.Vector3): number => Math.atan2(to.x - from.x, to.z - from.z)

// --- Beasts ------------------------------------------------------------------

function disposeGeometries(o: THREE.Object3D): void {
  o.traverse((n) => { (n as THREE.Mesh).geometry?.dispose(); (n as THREE.SkinnedMesh).skeleton?.dispose() })
}

/**
 * The animal stands in the north with its face to the west, and he who leans faces west too (Yoma 36a; Rambam, Ma'aseh HaKorbanos 3:14).
 * Rashi there: the body stands north to south, with its head to the south, and the head is turned to the west. So the neck of a beast whose
 * body looks to +Z is bent toward -X. Metres and radians, in the frame of the beast.
 */
interface HeadWest {
  /** The bend runs from `from` to `to` along the neck, about an upright axis at `pivot`; `turn` is the whole bend. */
  pivot: number
  from: number
  to: number
  turn: number
  /** Where the face looks after the turn: 0 is +Z (south) and -PI / 2 is -X (west). It includes the small turn that the model has at rest. */
  yaw: number
  /** The top of the head between the horns, and the throat, after the turn. */
  poll: P3
  throat: P3
}
export const HEAD_WEST: Readonly<Record<'bull' | 'lamb', HeadWest>> = {
  bull: { pivot: 0.7, from: 0.64, to: 0.98, turn: -0.75, yaw: -1.25, poll: [-0.239, 1.26, 0.956], throat: [-0.2, 0.96, 0.92] },
  lamb: { pivot: 0.25, from: 0.16, to: 0.36, turn: -0.95, yaw: -1.2, poll: [-0.118, 0.765, 0.334], throat: [-0.11, 0.56, 0.33] },
}

/**
 * Bend the necks of all meshes below `part` so that the head looks west. `frame` is the group in which the body looks to +Z. The meshes get
 * geometries of their own, which are returned for the caller to free; the geometries that they had are left as they were.
 */
export function turnHeadWest(frame: THREE.Object3D, part: THREE.Object3D, kind: 'bull' | 'lamb'): THREE.BufferGeometry[] {
  const { pivot, from, to, turn } = HEAD_WEST[kind]
  frame.updateWorldMatrix(true, true)
  const inverse = frame.matrixWorld.clone().invert()
  const made: THREE.BufferGeometry[] = []
  const p = new THREE.Vector3()
  const n = new THREE.Vector3()
  part.traverse((o) => {
    const mesh = o as THREE.Mesh
    const position = mesh.geometry?.getAttribute('position')
    if (!mesh.isMesh || !position) return
    const into = inverse.clone().multiply(mesh.matrixWorld)
    const back = into.clone().invert()
    // Normals go to the frame by the inverse transpose, and back by the transpose.
    const normalInto = new THREE.Matrix3().getNormalMatrix(into)
    const normalBack = new THREE.Matrix3().setFromMatrix4(into).transpose()
    const geometry = mesh.geometry.clone()
    const normal = geometry.getAttribute('normal')
    const positions = new Float32Array(position.count * 3)
    const normals = normal ? new Float32Array(position.count * 3) : null
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(into)
      if (normals) n.fromBufferAttribute(normal!, i).applyMatrix3(normalInto)
      const u = clamp((p.z - from) / (to - from), 0, 1)
      const a = turn * u * u * (3 - 2 * u)
      // How fast the bend grows along the neck.
      const grow = turn * 6 * u * (1 - u) / (to - from)
      const along = p.z - pivot
      const [sin, cos] = [Math.sin(a), Math.cos(a)]
      if (normals) {
        // The inverse transpose of the bend, up to its scale: first the stretch, then the turn.
        const k = 1 - p.x * grow
        const [nx, ny, nz] = [n.x * k, n.y * k, n.z - along * grow * n.x]
        n.set(nx * cos + nz * sin, ny, nz * cos - nx * sin).applyMatrix3(normalBack).normalize()
        normals.set([n.x, n.y, n.z], i * 3)
      }
      p.set(p.x * cos + along * sin, p.y, pivot - p.x * sin + along * cos).applyMatrix4(back)
      positions.set([p.x, p.y, p.z], i * 3)
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    if (normals) geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    mesh.geometry = geometry
    made.push(geometry)
  })
  return made
}

/** The animal of the rite, from the caller or, without one, a simple one. */
function beast(c: Ctx, kind: 'bull' | 'lamb', at: P3, yaw: number, into: THREE.Group, headWest = false): THREE.Object3D {
  let animal: THREE.Object3D
  if (c.beasts) animal = kind === 'bull' ? c.beasts.bull(headWest) : c.beasts.lamb(headWest)
  else {
    const g = new THREE.Group()
    const k = kind === 'bull' ? 1 : 0.55
    const b = new Bake()
    b.put(c.M.hide, c.G.sphere, xf(new THREE.Vector3(0, 0.95 * k, 0), [0.34 * k, 0.36 * k, 0.78 * k]))
    if (headWest) {
      const { poll, throat, yaw: look } = HEAD_WEST[kind]
      const mid = new THREE.Vector3(...poll).add(new THREE.Vector3(...throat)).multiplyScalar(0.5)
      b.put(c.M.hide, c.G.sphere, xf(mid.add(new THREE.Vector3(Math.sin(look), 0, Math.cos(look)).multiplyScalar(0.12 * k)), [0.15 * k, 0.17 * k, 0.28 * k], [0.5, look, 0]))
    } else b.put(c.M.hide, c.G.sphere, xf(new THREE.Vector3(0, 1.1 * k, 0.95 * k), [0.15 * k, 0.17 * k, 0.28 * k], [0.5, 0, 0]))
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) b.put(c.M.hide, c.G.cyl, xf(new THREE.Vector3(x * 0.2 * k, 0.45 * k, z * 0.55 * k), [0.06 * k, 0.9 * k, 0.06 * k]))
    b.flush(g, c.f.owned, c.f.id + ':beast')
    animal = g
  }
  animal.position.copy(m3(at))
  animal.rotation.y = yaw
  animal.visible = true
  into.add(animal)
  // Soft radial contact shadow disc grounded beneath hooves/belly (shared geometry & material, zero double-dispose).
  const shadowDisc = new THREE.Mesh(c.G.disc, c.M.contactShadow)
  shadowDisc.name = `korban-beast-shadow:${kind}`
  shadowDisc.position.set(at[0] * A, at[1] * A + 0.008, at[2] * A)
  shadowDisc.rotation.y = yaw
  shadowDisc.scale.set(kind === 'bull' ? 0.58 : 0.34, 1, kind === 'bull' ? 0.98 : 0.56)
  shadowDisc.renderOrder = 1
  into.add(shadowDisc)
  if (c.beasts) c.f.extra.push(() => disposeGeometries(animal))
  return animal
}

/**
 * The cut under the throat of `animal`, 1 cm inside its skin, in the frame of `into`. It is found on the skin that is shown: a sculpt has another neck
 * than the simple beast, and comes later. It goes along with the breath of the beast.
 */
function woundOf(animal: THREE.Object3D, throat: THREE.Vector3, into: THREE.Object3D): () => THREE.Vector3 {
  const wound = throat.clone()
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const frame = new THREE.Matrix4()
  let skin: THREE.Mesh | null = null
  let corners: P3 = [0, 0, 0]
  const shown = (): boolean => {
    let o: THREE.Object3D | null = skin
    while (o && o !== animal && o.visible) o = o.parent
    return o === animal
  }
  const find = (): void => {
    skin = null
    into.updateWorldMatrix(true, false)
    animal.updateWorldMatrix(true, false)
    // This one also brings the skin of a sculpt to its bones.
    animal.updateMatrixWorld(true)
    frame.copy(into.matrixWorld).invert()
    let best = 0.15
    animal.traverseVisible((o) => {
      const mesh = o as THREE.Mesh
      const index = mesh.isMesh ? mesh.geometry.index : null
      if (!index || /horn/.test(mesh.name)) return
      const points = Array.from({ length: mesh.geometry.getAttribute('position').count }, (_, i) => mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).applyMatrix4(frame))
      for (let i = 0; i < index.count; i += 3) {
        const [i0, i1, i2] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
        const [p, q, r] = [points[i0]!, points[i1]!, points[i2]!]
        const off = a.copy(p).add(q).add(r).divideScalar(3).distanceTo(throat)
        if (off >= best) continue
        // The skin nearest to the throat that looks down, and to the west as the face does.
        a.subVectors(q, p).cross(b.subVectors(r, p)).normalize().multiplyScalar(mesh.matrixWorld.determinant() < 0 ? -1 : 1)
        if (a.y > -0.25 || a.x > 0.2) continue
        best = off
        skin = mesh
        corners = [i0, i1, i2]
      }
    })
  }
  return () => {
    if (!shown()) find()
    if (!skin) return wound.copy(throat)
    frame.copy(into.matrixWorld).invert().multiply(skin.matrixWorld)
    for (const [k, p] of [a, b, c].entries()) skin.getVertexPosition(corners[k]!, p).applyMatrix4(frame)
    wound.copy(a).add(b).add(c).divideScalar(3)
    b.sub(a).cross(c.sub(a)).normalize()
    // Into the neck, which is above it.
    return wound.addScaledVector(b, b.y < 0 ? -0.01 : 0.01)
  }
}

// ---------------------------------------------------------------------------
// Places on the altar
// ---------------------------------------------------------------------------

/** The wall below the red line at a corner: a flat place `along` amos from the corner on the x-face or the z-face. */
function lowerWall(s: Site, corner: Corner, face: 'x' | 'z', along: number, y: number, w: number, h: number): THREE.Matrix4 {
  const [sx, sz] = SIGN[corner]
  const eps = 0.015
  if (face === 'x') return onWall(m3([s.ax + sx * (s.half + eps), y, sz * (s.half - along)]), sx > 0 ? 'E' : 'W', w * A, h * A)
  return onWall(m3([s.ax + sx * (s.half - along), y, sz * (s.half + eps)]), sz > 0 ? 'S' : 'N', w * A, h * A)
}
/** The outer faces of a horn: one on x and one on z. */
function hornFace(s: Site, corner: Corner, face: 'x' | 'z', y: number, w: number, h: number, reach = s.hornR): THREE.Matrix4 {
  const [sx, sz] = SIGN[corner]
  const o = s.hornC + reach + 0.015
  if (face === 'x') return onWall(m3([s.ax + sx * o, y, sz * s.hornC]), sx > 0 ? 'E' : 'W', w * A, h * A)
  return onWall(m3([s.ax + sx * s.hornC, y, sz * o]), sz > 0 ? 'S' : 'N', w * A, h * A)
}
/** Where a Kohen stands on the floor outside a corner to throw at it. */
const throwerAt = (s: Site, corner: Corner, out = 2.3): P3 => { const [sx, sz] = SIGN[corner]; return [s.ax + sx * (s.yesodHalf + out), s.base, sz * (s.yesodHalf + out)] }

/** A halachic frame on a wall: four thin bars and an optional faint field. `centre` is the quad of the wall in metres, `w` and `h` its size in amos. */
function frame(c: Ctx, b: Bake, centre: THREE.Matrix4, w: number, h: number, borderOnly = false): void {
  const { M, G } = c
  if (!borderOnly) b.put(M.glowSoft, G.quad, centre)
  const bar = borderOnly ? 0.022 : 0.03
  const [wm, hm] = [w * A, h * A]
  const at = (x: number, y: number, sw: number, sh: number): void => {
    b.put(M.glow, G.quad, centre.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, 0.004), new THREE.Quaternion(), new THREE.Vector3(sw, sh, 1))))
  }
  at(0, 0.5 - bar / (2 * hm), 1, bar / hm)
  at(0, -0.5 + bar / (2 * hm), 1, bar / hm)
  at(-0.5 + bar / (2 * wm), 0, bar / wm, 1)
  at(0.5 - bar / (2 * wm), 0, bar / wm, 1)
}

/** The two openings of the Yesod at the south-western corner (Middos 3:2), and an arrow that leads from them to the channel (the Amah). */
function holesAndArrow(c: Ctx, into: Bake, withArrow: boolean): void {
  const { s, M, G } = c
  if (!s.holes) {
    // The earlier houses have no such openings: the rest is poured out at the foot of the altar.
    const [x, y, z] = holeCentre(s)
    if (withArrow) into.put(M.glowTarget, G.ring, xf(m3([x, y + 0.03, z]), (hasYesod(s) ? 0.42 : 0.6) * A))
    return
  }
  for (const h of s.holes) into.put(M.hole, G.disc, xf(m3([h[0], h[1] + 0.012, h[2]]), [0.2 * A, 1, 0.2 * A]))
  if (!withArrow) return
  const mid = holeCentre(s)
  into.put(M.glow, G.ring, xf(m3([mid[0], mid[1] + 0.04, mid[2]]), 0.44 * A))
  // The channel runs out from the corner, on the floor of the court.
  const dir = new THREE.Quaternion().setFromUnitVectors(_u, new THREE.Vector3(-0.7, 0, 0.7).normalize())
  for (let i = 0; i < 3; i++) {
    const p = m3([mid[0] - 1.6 - i * 0.9, s.base + 0.25, mid[2] + 1.6 + i * 0.9])
    into.put(M.glow, G.cone, new THREE.Matrix4().compose(p, dir, new THREE.Vector3(0.2 * A, 0.5 * A, 0.2 * A)))
  }
}
const holeCentre = (s: Site): P3 => (s.holes ? [(s.holes[0]![0] + s.holes[1]![0]) / 2, s.yesodTop, (s.holes[0]![2] + s.holes[1]![2]) / 2]
  : hasYesod(s) ? [s.ax - s.half - 0.5, s.yesodTop, s.half + 0.5] : [s.ax - s.half - 1.18, s.base, s.half + 1.18])

/** The stone altars have a Yesod that stands out from the wall. The altar of the tent has none, and the rest is poured at its foot. */
const hasYesod = (s: Site): boolean => s.yesodHalf > s.half
/**
 * Where the SW Shirayim pool seats flush on the recessed Yesod: right beside the marble Shitin plate on the flat SW Yesod return
 * (so the pool never floats over the twin recessed drain holes), or clear of the 1-amah Karkov overhang on the bronze altar.
 */
const swPour = (s: Site): P3 => (s.holes ? [s.ax - 14.75, s.yesodTop, (s.holes[0]![2] + s.holes[1]![2]) / 2] : holeCentre(s))
/** Where the rest is poured on the west (clear of the 1-amah Karkov overhang on the bronze altar). */
const westPour = (s: Site): P3 => (hasYesod(s) ? [s.ax - s.yesodHalf + 0.5, s.yesodTop, 0] : [s.ax - s.half - 1.18, s.base, 0])

/** The remnant of the blood (Shirayim) poured at the south-western or the western Yesod. The Kohen who pours it is in the layer `into`. */
function shirayimPour(c: Ctx, where: 'sw' | 'west', into: THREE.Group = c.f.realistic.g): void {
  const { s, f, M } = c
  const target: P3 = where === 'sw' ? swPour(s) : westPour(s)
  const t = m3(target)
  // At the south-west he stands on the little ramp that leads to the Yesod, and beyond the Yesod (or Karkov) at the other places.
  const stand: P3 = where === 'west' ? [target[0] - (hasYesod(s) ? 1.7 : 1.5), s.base, 0] : s.sideRamp ? s.sideRamp(target[2] + 1.7) : [target[0] - 0.4, s.base, target[2] + 1.7]
  const pos = m3(stand)
  const bowl = t.clone().add(new THREE.Vector3(where === 'sw' ? 0.02 : -0.04, 0.62, where === 'sw' ? 0.18 : 0))
  const hand = bowl.clone().add(new THREE.Vector3(where === 'sw' ? 0 : -0.1, 0, where === 'sw' ? 0.06 : 0))
  const yaw = facing(pos, t)
  person(c, {
    at: pos, yaw, kohen: true, handR: hand.clone().add(new THREE.Vector3(0, 0.06, 0)), handL: hand.clone().add(new THREE.Vector3(0, -0.04, 0)),
    bowl: { at: bowl.clone().sub(pos).applyAxisAngle(_u, -yaw), tilt: 0.7, blood: true },
    ...(where === 'sw' && s.sideRamp ? { slope: (_x: number, z: number) => s.sideRamp!(z / A)[1] * A } : {}),
  }, into)
  const land = t.clone().add(new THREE.Vector3(0, 0.0005, 0))
  const lip = lipOf(bowl, yaw, 0.7)
  const pour = pourBlood(c, into, 'pour', { from: lip, to: land, size: 0.0145 })
  const pool = bloodFilm(c, into, 'pool', flatOn(land), () => ({ r: 0.095, h: 0.007, ripple: 0.6 }))
  liquidPour(c, into, { from: lip, to: land }, [pour, pool])
  f.overlay.b.put(M.blood, c.G.disc, xf(t.clone().setY(t.y + 0.0012), [0.16, 1, 0.12]))
}

// ---------------------------------------------------------------------------
// Articulated Kohanim, tools & Mishnah Tamid 4:2–3 cuts
// ---------------------------------------------------------------------------

type CutKind = 'head_and_leg' | 'forelegs' | 'rump_and_left_leg' | 'breast_and_neck' | 'flanks' | 'innards'
const TAMID_CUT_ORDER: readonly CutKind[] = ['head_and_leg', 'forelegs', 'rump_and_left_leg', 'breast_and_neck', 'flanks', 'innards']

const _ikShoulder = new THREE.Vector3()
const _ikWrist = new THREE.Vector3()
const _ikHand = new THREE.Vector3()
const _ikDir = new THREE.Vector3()
const _ikInv = new THREE.Matrix4()
const _ikMat = new THREE.Matrix4()
const _ikX = new THREE.Vector3()
const _ikY = new THREE.Vector3()
const _ikZ = new THREE.Vector3()

/** Build a mesh with manual matrix updates owned by the feature so disposal leaves nothing behind. */
function makeDynamicMesh(c: Ctx, mat: THREE.Material, geo: THREE.BufferGeometry, parent: THREE.Object3D, name: string): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = `${c.f.id}:${name}`
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.matrixAutoUpdate = false
  parent.add(mesh)
  c.f.extra.push(() => { mesh.removeFromParent() })
  return mesh
}

/** Bake a reusable prop group whose geometries are freed cleanly with the feature. */
function makePropGroup(c: Ctx, name: string, draw: (b: Bake) => void): THREE.Group {
  const g = new THREE.Group()
  g.name = `${c.f.id}:${name}`
  const b = new Bake()
  draw(b)
  b.flush(g, c.f.owned, `${c.f.id}:${name}`)
  c.f.extra.push(() => { g.removeFromParent() })
  return g
}

interface AnimatedKohen {
  group: THREE.Group
  rightGrip: THREE.Group
  leftGrip: THREE.Group
  /** The places of his hands, in the space of the group in which he stands: metres of the stage, and not of the world, which grows with the amah. */
  setPose: (handR: THREE.Vector3, handL: THREE.Vector3, leanDelta?: number, yawOverride?: number) => void
}

const WAIST = 0.95
/** From here up, bent knees lower all of him alike. */
const HIPS = 0.8
/** Where a point of a man (in his own frame) comes to when he bends forward from the waist by `angle`: the legs stay upright. */
function bentPoint(p: THREE.Vector3, angle: number): { at: THREE.Vector3; turn: number } {
  const turn = angle * smoothstep(p.y, WAIST - 0.17, WAIST + 0.17)
  const [y, z, sin, cos] = [p.y - WAIST, p.z, Math.sin(turn), Math.cos(turn)]
  return { at: new THREE.Vector3(p.x, WAIST + y * cos - z * sin, y * sin + z * cos), turn }
}
/** Bend the baked body of a man forward from the waist, and his knees, so that he is lower by `knees` metres. The geometries are his own. */
function bendAtWaist(man: THREE.Group, angle: number, knees = 0): void {
  const p = new THREE.Vector3()
  for (const o of man.children) {
    if (!(o instanceof THREE.Mesh)) continue
    const position = o.geometry.getAttribute('position') as THREE.BufferAttribute
    const normal = o.geometry.getAttribute('normal') as THREE.BufferAttribute
    for (let i = 0; i < position.count; i++) {
      const { at, turn } = bentPoint(p.fromBufferAttribute(position, i), angle)
      position.setXYZ(i, at.x, at.y - knees * clamp(at.y / HIPS, 0, 1), at.z)
      const [ny, nz, sin, cos] = [normal.getY(i), normal.getZ(i), Math.sin(turn), Math.cos(turn)]
      normal.setXYZ(i, normal.getX(i), ny * cos - nz * sin, ny * sin + nz * cos)
    }
  }
}

/**
 * A standing Kohen with live two-bone IK arms, wrist bridges, hands, and grip sockets that follow
 * arbitrary targets in the space of `into` every frame (used for Bedikas HaSakin, Shechitah, Kabbalah, Hefsheit,
 * Nituach, Hadachah, Melichah, and tending the Ma'arachah). `bend` bends him forward from the waist, for work low before him. The simple body has no
 * neck that holds the face up against that, as the sculpt has. Where its head would come too far forward, it takes `stoop` instead: a smaller bend, and
 * bent knees, which make it lower by some metres.
 */
function animatedKohen(c: Ctx, o: Omit<PersonOpts, 'noArms' | 'handR' | 'handL' | 'carry'> & { baseLean?: number; yaw?: number; bend?: number; stoop?: { bend: number; knees: number } }, into: THREE.Group): AnimatedKohen {
  const { M, G } = c
  const baseLean = o.baseLean ?? o.lean ?? 0
  const baseYaw = o.yaw ?? 0
  const { group, pose, body, look } = person(c, { ...o, kohen: true, lean: baseLean, yaw: baseYaw, noArms: true }, into)
  const bend = o.bend ?? 0
  pose.bend = bend
  pose.rightPalm = pose.leftPalm = o.palm ?? 'in'
  const stoop = o.stoop ?? { bend, knees: 0 }
  if (stoop.bend) bendAtWaist(group, stoop.bend, stoop.knees)
  const rightGrip = new THREE.Group()
  rightGrip.name = `${c.f.id}:gripR`
  const leftGrip = new THREE.Group()
  leftGrip.name = `${c.f.id}:gripL`
  group.add(rightGrip, leftGrip)
  c.f.extra.push(() => { rightGrip.removeFromParent(); leftGrip.removeFromParent() })

  const armParts = ([-1, 1] as const).map((sx) => ({
    sx,
    shoulder: bentPoint(new THREE.Vector3(sx * 0.195, 1.365, 0), stoop.bend).at.sub(new THREE.Vector3(0, stoop.knees, 0)),
    shoulderBall: makeDynamicMesh(c, M.robe, G.sphere, group, sx < 0 ? 'shoulderR' : 'shoulderL'),
    upper: makeDynamicMesh(c, M.robe, G.cyl, group, sx < 0 ? 'upperR' : 'upperL'),
    elbowBall: makeDynamicMesh(c, M.robe, G.sphere, group, sx < 0 ? 'elbowR' : 'elbowL'),
    fore: makeDynamicMesh(c, M.robe, G.cyl, group, sx < 0 ? 'foreR' : 'foreL'),
    wrist: makeDynamicMesh(c, M.skin, G.cyl, group, sx < 0 ? 'wristR' : 'wristL'),
    hand: makeDynamicMesh(c, M.skin, G.sphere, group, sx < 0 ? 'handR' : 'handL'),
    grip: sx < 0 ? rightGrip : leftGrip,
  }))
  for (const arm of armParts) for (const part of [arm.shoulderBall, arm.upper, arm.elbowBall, arm.fore, arm.wrist, arm.hand]) body.add(part)

  const setPose = (handR: THREE.Vector3, handL: THREE.Vector3, leanDelta = 0, yawOverride?: number): void => {
    group.rotation.set(baseLean + leanDelta, yawOverride ?? baseYaw, 0, 'YXZ')
    pose.tilt = pose.lean = baseLean + leanDelta
    group.updateMatrixWorld(true)
    // From the group in which he stands into his own frame. Through the world it would be the same way and back, since both hang below one root. The targets
    // are no places of the world: that is larger by 54 : 48 or 57.6 : 48 where the visitor chose a larger amah.
    _ikInv.copy(group.matrix).invert()
    for (const arm of armParts) {
      _ikHand.copy(arm.sx < 0 ? handR : handL).applyMatrix4(_ikInv)
      _ikShoulder.copy(arm.shoulder)
      // Strictly clamp total arm reach so arms never stretch unnaturally toward low tables or the floor.
      const reachVec = _ikHand.clone().sub(_ikShoulder)
      if (reachVec.length() > 0.54) _ikHand.copy(_ikShoulder).addScaledVector(reachVec.normalize(), 0.54)
      const elbow = elbowOf(_ikShoulder, _ikHand, arm.sx, 0.30, 0.27)
      _ikDir.copy(_ikHand).sub(elbow)
      const foreDist = Math.max(_ikDir.length(), 1e-3)
      _ikDir.divideScalar(foreDist)
      if (foreDist > 0.31) _ikHand.copy(elbow).addScaledVector(_ikDir, 0.31)
      _ikWrist.copy(_ikHand).addScaledVector(_ikDir, -0.085)
      arm.shoulderBall.matrix.copy(xf(_ikShoulder, 0.068))
      arm.upper.matrix.copy(between(_ikShoulder, elbow, 0.06))
      arm.elbowBall.matrix.copy(xf(elbow, 0.054))
      arm.fore.matrix.copy(between(elbow, _ikWrist, 0.048))
      arm.wrist.matrix.copy(between(_ikWrist, _ikHand.clone().addScaledVector(_ikDir, -0.045), 0.029))
      arm.hand.matrix.copy(along(_ikHand.clone().addScaledVector(_ikDir, -0.05), _ikHand.clone().addScaledVector(_ikDir, 0.03), 0.038, 0.024, 0.088))
      // Orient grip socket with +Z pointing along forearm direction.
      _ikZ.copy(_ikDir).normalize()
      _ikX.crossVectors(_u, _ikZ)
      if (_ikX.lengthSq() < 1e-4) _ikX.set(1, 0, 0)
      else _ikX.normalize()
      _ikY.crossVectors(_ikZ, _ikX).normalize()
      _ikMat.makeBasis(_ikX, _ikY, _ikZ)
      arm.grip.position.copy(_ikHand)
      arm.grip.quaternion.setFromRotationMatrix(_ikMat)
      ;(arm.sx < 0 ? pose.right : pose.left).copy(_ikHand)
    }
    lookAtHands(look, pose.right, pose.left)
  }
  const initR = new THREE.Vector3(-0.22, 1.0, 0.28).applyAxisAngle(_u, baseYaw).add(o.at)
  const initL = new THREE.Vector3(0.22, 1.0, 0.28).applyAxisAngle(_u, baseYaw).add(o.at)
  setPose(initR, initL)
  return { group, rightGrip, leftGrip, setPose }
}

interface WalkingKohen {
  group: THREE.Group
  heldGroup: THREE.Group
  setTransform: (pos: THREE.Vector3, yaw: number, stridePhase: number, gradePitch?: number, holding?: boolean, toss?: number) => void
}

/** Nobody runs in the Azarah, and on the Kevesh one goes in small steps (Mechilta, end of Yisro): metres in a second. */
const CALM_WALK = 1.15

/**
 * A walking Kohen who ascends the Kevesh with small, dignified heel-to-toe strides (Mechilta Yisro 11),
 * carrying an offering cut forward in both hands and extending it down/forward onto the Ma'arachah fire.
 */
function walkingKohen(c: Ctx, into: THREE.Group, buildHeld: (b: Bake) => void, slope?: (x: number, z: number) => number): WalkingKohen {
  const { M, G } = c
  const group = new THREE.Group()
  group.name = `${c.f.id}:walker`
  const b = new Bake()
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
  const put = (mat: THREE.Material, g: THREE.BufferGeometry, p: P3, s: number | P3 = 1, rot: P3 = [0, 0, 0]): void => { b.put(mat, g, xf(v(...p), s, rot)) }
  const shadow = new Bake()
  shadow.put(M.contactShadow, G.disc, xf(v(0, 0.008, 0.02), [0.34, 1, 0.28]))
  b.put(M.robe, G.robe, xf(v(0, 0, 0), [1.16, 1, 0.84]))
  put(M.sash, G.ring, [0, 1.02, 0], [0.185, 0.42, 0.14])
  put(M.sash, G.ring, [0, 1.09, 0], [0.19, 0.36, 0.142])
  put(M.sash, G.box, [0.05, 0.8, 0.152], [0.065, 0.46, 0.014], [0, 0, 0.04])
  put(M.skin, G.cyl, [0, 1.5, 0.01], [0.042, 0.1, 0.042])
  put(M.skin, G.sphere, [0, 1.6, 0.012], [0.092, 0.115, 0.1])
  for (const sx of [-1, 1]) {
    put(M.skin, G.sphere, [sx * 0.092, 1.6, 0.0], [0.014, 0.03, 0.02])
    put(M.doveEye, G.sphere, [sx * 0.037, 1.625, 0.099], [0.009, 0.007, 0.006])
    put(M.beard, G.sphere, [sx * 0.04, 1.65, 0.094], [0.02, 0.004, 0.006], [0, 0, sx * 0.2])
  }
  put(M.skin, G.sphere, [0, 1.6, 0.112], [0.016, 0.026, 0.022])
  put(M.beard, G.sphere, [0, 1.505, 0.05], [0.08, 0.07, 0.056])
  put(M.beard, G.sphere, [0, 1.565, 0.102], [0.042, 0.011, 0.016])
  put(M.beard, G.sphere, [0, 1.49, 0.09], [0.034, 0.042, 0.026])
  put(M.hair, G.sphere, [0, 1.65, -0.012], [0.1, 0.085, 0.105])
  put(M.turban, G.dome, [0, 1.69, 0.0], [0.118, 0.09, 0.12])
  for (const [y, r, t] of [[1.69, 0.123, 0.36], [1.712, 0.116, 0.36], [1.734, 0.104, 0.36]] as const) put(M.turban, G.ring, [0, y, 0.0], [r, t, r * 1.02])
  b.flush(group, c.f.owned, `${c.f.id}:walker-body`)

  const feet = ([-1, 1] as const).map((sx) => {
    const fg = new THREE.Group()
    const fb = new Bake()
    fb.put(M.skin, G.cyl, xf(v(0, 0.09, 0.0), [0.036, 0.14, 0.036]))
    fb.put(M.skin, G.sphere, xf(v(0, 0.03, 0.055), [0.04, 0.03, 0.11]))
    fb.put(M.skin, G.sphere, xf(v(0, 0.022, 0.15), [0.035, 0.02, 0.04]))
    fb.flush(fg, c.f.owned, `${c.f.id}:walker-foot`)
    fg.position.set(sx * 0.095, 0, 0)
    group.add(fg)
    return { sx, fg }
  })

  const arms = ([-1, 1] as const).map((sx) => ({
    sx,
    shoulder: v(sx * 0.195, 1.365, 0),
    upper: makeDynamicMesh(c, M.robe, G.cyl, group, sx < 0 ? 'wUpperR' : 'wUpperL'),
    fore: makeDynamicMesh(c, M.robe, G.cyl, group, sx < 0 ? 'wForeR' : 'wForeL'),
    hand: makeDynamicMesh(c, M.skin, G.sphere, group, sx < 0 ? 'wHandR' : 'wHandL'),
  }))

  const body = new Set<THREE.Object3D>(group.children)
  shadow.flush(group, c.f.owned, `${c.f.id}:walker-shadow`)
  const heldGroup = makePropGroup(c, 'walker-held', buildHeld)
  group.add(heldGroup)
  into.add(group)
  c.f.extra.push(() => { group.removeFromParent() })

  const pose = heroHumanPose()
  const setTransform = (pos: THREE.Vector3, yaw: number, stridePhase: number, gradePitch = 0, holding = true, toss = 0): void => {
    // Small heel-to-toe stride (<= 0.14 m) with calm vertical cadence.
    const bob = holding ? 0.012 * Math.abs(Math.sin(stridePhase)) : 0.016 * Math.abs(Math.sin(stridePhase))
    group.position.set(pos.x, pos.y + bob, pos.z)
    group.rotation.set(gradePitch + toss * 0.34, yaw, 0, 'YXZ')
    pose.lift = bob
    pose.tilt = group.rotation.x
    // One leans into a slope on the way up, and a little back on the way down.
    pose.lean = toss * 0.34 - gradePitch * 0.6
    pose.rightPalm = pose.leftPalm = holding ? 'up' : null
    for (const f of feet) {
      const s = Math.sin(stridePhase + (f.sx < 0 ? 0 : Math.PI))
      f.fg.position.set(f.sx * 0.095, Math.max(0, s) * 0.032, s * 0.11)
      f.fg.rotation.x = -s * 0.18
    }
    heldGroup.visible = holding
    const hz = holding ? 0.34 + toss * 0.2 : 0.12
    const hy = holding ? 1.07 + toss * 0.14 - toss * toss * 0.08 : 0.86
    heldGroup.position.set(0, hy, hz)
    heldGroup.rotation.set(-toss * 0.3, 0, 0)
    for (const arm of arms) {
      const swing = holding ? 0 : Math.sin(stridePhase + (arm.sx < 0 ? Math.PI : 0)) * 0.12
      const target = holding
        ? v(arm.sx * 0.15, hy - 0.01, hz - 0.02)
        : v(arm.sx * 0.25, 0.85 + Math.abs(swing) * 0.06, 0.08 + swing)
      ;(arm.sx < 0 ? pose.right : pose.left).copy(target)
      const elbow = elbowOf(arm.shoulder, target, arm.sx, 0.31, 0.28)
      arm.upper.matrix.copy(between(arm.shoulder, elbow, 0.06))
      arm.fore.matrix.copy(between(elbow, target, 0.048))
      arm.hand.matrix.copy(xf(target, [0.038, 0.026, 0.042]))
    }
  }
  setTransform(new THREE.Vector3(), 0, 0, 0, true, 0)
  c.beasts?.human?.({ group, kohen: true, body, pose, ownHandR: false, ...(slope ? { ground: groundAbout(group, slope, pose) } : {}) })
  return { group, heldGroup, setTransform }
}

/** Forged straight Chalaf knife (Chullin 17b): smooth double-length blade with square/rounded end, brass ferrule, olivewood handle. */
function buildChalaf(c: Ctx, b: Bake): void {
  const { M, G } = c
  // Along +Z from grip center: olivewood handle behind, brass ferrule at guard, flat straight steel blade forward (zero point/serrations).
  b.put(M.woodHandle, G.cyl, xf(new THREE.Vector3(0, 0, -0.055), [0.016, 0.13, 0.013], [Math.PI / 2, 0, 0]))
  b.put(M.bronze, G.cyl, xf(new THREE.Vector3(0, 0, 0.016), [0.019, 0.022, 0.016], [Math.PI / 2, 0, 0]))
  b.put(M.steel, G.box, xf(new THREE.Vector3(0, 0.0, 0.25), [0.005, 0.038, 0.45]))
  // Rounded squared-off tip (non-pointed per halachic Chalaf design).
  b.put(M.steel, G.cyl, xf(new THREE.Vector3(0, 0.0, 0.475), [0.019, 0.005, 0.019], [0, 0, Math.PI / 2]))
}

/** Shorter curved flaying / jointing knife (Sakin shel Hefsheit / Nituach) held along +Z from grip. */
function buildCurvedKnife(c: Ctx, b: Bake): void {
  const { M, G } = c
  b.put(M.woodHandle, G.cyl, xf(new THREE.Vector3(0, 0, -0.04), [0.014, 0.11, 0.012], [Math.PI / 2, 0, 0]))
  b.put(M.bronze, G.cyl, xf(new THREE.Vector3(0, 0, 0.018), [0.016, 0.018, 0.014], [Math.PI / 2, 0, 0]))
  b.put(M.steel, G.box, xf(new THREE.Vector3(0, 0.004, 0.105), [0.004, 0.026, 0.16], [-0.05, 0, 0]))
  b.put(M.steel, G.box, xf(new THREE.Vector3(0, 0.018, 0.205), [0.0035, 0.02, 0.068], [-0.28, 0, 0]))
}

/** Forged three-pronged bronze Tzinora pitchfork (Tamid 2:1) along +Z from rear grip. */
function buildTzinora(c: Ctx, b: Bake): void {
  const { M, G } = c
  b.put(M.woodHandle, G.cyl, xf(new THREE.Vector3(0, 0, 0.48), [0.018, 1.35, 0.018], [Math.PI / 2, 0, 0]))
  b.put(M.bronze, G.cyl, xf(new THREE.Vector3(0, 0, 1.15), [0.024, 0.08, 0.024], [Math.PI / 2, 0, 0]))
  b.put(M.bronze, G.box, xf(new THREE.Vector3(0, 0, 1.2), [0.22, 0.022, 0.028]))
  for (const sx of [-0.095, 0, 0.095]) {
    b.put(M.bronze, G.cyl, xf(new THREE.Vector3(sx, 0.02, 1.36), [0.011, 0.34, 0.009], [Math.PI / 2 - 0.1, 0, 0]))
  }
}

/**
 * Six distinct, dignified anatomical offerings in Mishnah Tamid 4:2–3 order:
 * head_and_leg, forelegs, rump_and_left_leg, breast_and_neck, flanks, innards.
 */
function sculptedCut(c: Ctx, b: Bake, kind: CutKind, p: THREE.Vector3, yaw: number, salted = false, scale = 1): void {
  const { M, G } = c
  const at = (x: number, y: number, z: number): THREE.Vector3 => p.clone().add(new THREE.Vector3(x, y, z).multiplyScalar(scale).applyAxisAngle(_u, yaw))
  const sc = (x: number, y: number, z: number): P3 => [x * scale, y * scale, z * scale]
  const put = (mat: THREE.Material, g: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0): void => {
    b.put(mat, g, xf(at(x, y, z), sc(sx, sy, sz), [rx, yaw + ry, rz]))
  }
  switch (kind) {
    case 'head_and_leg':
      // Full haunch + shank bone paired with a sculpted ram/lamb head silhouette.
      put(M.fleshRich, G.sphere, -0.04, 0.042, 0.0, 0.115, 0.042, 0.062)
      put(M.flesh, G.sphere, 0.03, 0.056, 0.01, 0.068, 0.034, 0.046, 0, 0, 0.12)
      put(M.fat, G.sphere, -0.06, 0.078, -0.008, 0.064, 0.02, 0.042)
      put(M.bone, G.cyl, 0.175, 0.036, 0.0, 0.018, 0.21, 0.018, 0, 0, Math.PI / 2 - 0.04)
      put(M.bone, G.sphere, 0.285, 0.036, 0.0, 0.026, 0.022, 0.024)
      // Head piece resting beside the right hind leg (Tamid 4:3).
      put(M.fleece, G.sphere, -0.05, 0.048, -0.115, 0.068, 0.048, 0.054)
      put(M.hide, G.sphere, 0.025, 0.042, -0.12, 0.052, 0.032, 0.036, 0, -0.15, 0)
      break
    case 'forelegs':
      // Paired forelimbs with broad scapulae and pale lower shin bones.
      for (const s of [-1, 1]) {
        put(M.flesh, G.sphere, -0.06, 0.032, s * 0.062, 0.092, 0.028, 0.042, 0, s * 0.16, 0)
        put(M.fleshRich, G.sphere, 0.02, 0.03, s * 0.056, 0.065, 0.024, 0.032, 0, s * 0.1, 0)
        put(M.bone, G.cyl, 0.145, 0.028, s * 0.048, 0.015, 0.18, 0.015, 0, s * 0.08, Math.PI / 2)
        put(M.bone, G.sphere, 0.238, 0.028, s * 0.044, 0.02, 0.016, 0.018)
      }
      put(M.fat, G.sphere, -0.07, 0.054, 0, 0.05, 0.016, 0.042)
      break
    case 'rump_and_left_leg':
      // Broad cream alyah fat-tail (Vayikra 3:9) joined to left hind haunch & kidney fat.
      put(M.fat, G.sphere, -0.08, 0.046, 0.0, 0.085, 0.04, 0.078)
      put(M.fat, G.sphere, -0.14, 0.036, -0.02, 0.058, 0.028, 0.06)
      put(M.fleshRich, G.sphere, 0.035, 0.042, 0.025, 0.102, 0.038, 0.054)
      put(M.bone, G.cyl, 0.19, 0.034, 0.032, 0.017, 0.17, 0.017, 0, 0, Math.PI / 2)
      put(M.bone, G.sphere, 0.278, 0.034, 0.032, 0.023, 0.019, 0.02)
      put(M.fat, G.sphere, 0.02, 0.068, -0.06, 0.048, 0.022, 0.036)
      break
    case 'breast_and_neck':
      // Broad ribbed brisket plate with marbled fat and arched neck column.
      put(M.flesh, G.sphere, 0.0, 0.038, 0.0, 0.135, 0.034, 0.078)
      put(M.fat, G.sphere, 0.0, 0.064, 0.0, 0.095, 0.018, 0.048)
      for (const rx of [-0.07, -0.02, 0.03, 0.08]) put(M.bone, G.box, rx, 0.056, 0.0, 0.009, 0.012, 0.11)
      put(M.fleshRich, G.cyl, -0.14, 0.048, 0.0, 0.045, 0.14, 0.048, 0, 0, Math.PI / 2 - 0.18)
      put(M.bone, G.sphere, -0.205, 0.058, 0.0, 0.028, 0.024, 0.024)
      break
    case 'flanks':
      // Curved flank slabs with pale ivory rib arcs curving over deep meat and fat.
      for (const s of [-1, 1]) {
        put(M.fleshRich, G.sphere, 0.0, 0.032, s * 0.068, 0.125, 0.028, 0.056, s * 0.14, 0, 0)
        put(M.fat, G.sphere, -0.02, 0.052, s * 0.05, 0.078, 0.015, 0.032)
        for (let r = 0; r < 4; r++) {
          put(M.bone, G.box, -0.075 + r * 0.05, 0.054, s * 0.068, 0.008, 0.012, 0.092, s * 0.18, 0, 0)
        }
      }
      break
    case 'innards':
      // Silver rinsing basin with coiled washed kerevayim and four trimmed kera'ayim shanks.
      put(M.silver, G.bowl, 0, 0, 0, 1.18, 1.05, 1.18)
      put(M.water, G.disc, 0, 0.068, 0, 0.12, 1, 0.12)
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.4
        put(M.fat, G.ring, Math.cos(a) * 0.028, 0.066 + i * 0.008, Math.sin(a) * 0.028, 0.034, 0.08, 0.034)
        put(M.bone, G.cyl, Math.cos(a) * 0.075, 0.088, Math.sin(a) * 0.075, 0.01, 0.095, 0.01, Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45)
      }
      break
  }
  if (salted) {
    const n = kind === 'innards' ? 6 : 12
    for (let i = 0; i < n; i++) {
      const a = hash(i * 11 + yaw * 7) * TAU
      const r = 0.03 + 0.11 * Math.sqrt(hash(i * 5 + 3))
      put(M.salt, G.icos, Math.cos(a) * r, kind === 'innards' ? 0.082 : 0.074, Math.sin(a) * r * 0.65, 0.0085, 0.0085, 0.0085, a, a * 2, 0)
    }
  }
}

/**
 * Dressed Olah lamb/ram carcass hung head-down by its hind hocks from a Nanas iron hook
 * (Middos 3:5, Tamid 4:2). Returns the dynamic peeling wool hide group when `peeling` is true.
 */
function buildHangingCarcass(c: Ctx, hookTip: THREE.Vector3, into: THREE.Group, peeling: boolean): THREE.Group | null {
  const { M, G } = c
  const g = new THREE.Group()
  g.name = `${c.f.id}:hanging-carcass`
  g.position.copy(hookTip)
  const b = new Bake()
  // Tied hind hocks drawn closely together at the hook with a thin hemp cord ring.
  b.put(M.steel, G.box, xf(new THREE.Vector3(0, 0, -0.06), [0.026, 0.026, 0.16]))
  b.put(M.wicker, G.ring, xf(new THREE.Vector3(0, -0.055, 0.015), [0.065, 0.12, 0.042]))
  for (const sx of [-1, 1]) {
    b.put(M.bone, G.cyl, xf(new THREE.Vector3(sx * 0.052, -0.15, 0.018), [0.017, 0.26, 0.017], [0.04, 0, -sx * 0.14]))
    b.put(M.fleshRich, G.sphere, xf(new THREE.Vector3(sx * 0.068, -0.32, 0.018), [0.062, 0.135, 0.062], [0, 0, -sx * 0.08]))
    b.put(M.fat, G.sphere, xf(new THREE.Vector3(sx * 0.056, -0.25, 0.05), [0.036, 0.06, 0.026]))
  }
  // Sleek dressed ovine torso tapering from haunches through ribcage to shoulders and neck.
  b.put(M.fleshRich, G.sphere, xf(new THREE.Vector3(0, -0.49, 0.018), [0.135, 0.23, 0.105]))
  b.put(M.flesh, G.sphere, xf(new THREE.Vector3(0, -0.73, 0.02), [0.118, 0.185, 0.092]))
  b.put(M.fat, G.sphere, xf(new THREE.Vector3(0, -0.42, 0.085), [0.088, 0.082, 0.028]))
  b.put(M.bone, G.cyl, xf(new THREE.Vector3(0, -0.58, -0.062), [0.016, 0.56, 0.016]))
  for (let i = 0; i < 5; i++) {
    const y = -0.48 - i * 0.068
    b.put(M.bone, G.ring, xf(new THREE.Vector3(0, y, 0.018), [0.128 - i * 0.007, 0.082, 0.088 - i * 0.004], [0, 0, 0]))
  }
  // Forelegs & neck hanging below the shoulders.
  for (const sx of [-1, 1]) {
    b.put(M.fleshRich, G.cyl, xf(new THREE.Vector3(sx * 0.088, -0.89, 0.05), [0.024, 0.21, 0.024], [0.16, 0, sx * 0.08]))
    b.put(M.bone, G.cyl, xf(new THREE.Vector3(sx * 0.1, -1.03, 0.068), [0.012, 0.13, 0.012], [0.08, 0, sx * 0.05]))
  }
  b.put(M.fleshRich, G.cyl, xf(new THREE.Vector3(0, -0.93, 0.01), [0.048, 0.16, 0.048]))
  b.put(M.bone, G.sphere, xf(new THREE.Vector3(0, -1.02, 0.01), [0.032, 0.025, 0.032]))
  b.flush(g, c.f.owned, `${c.f.id}:carcass`)
  into.add(g)
  c.f.extra.push(() => { g.removeFromParent() })

  if (!peeling) return null
  // Draped wool fleece hugging the lower torso and peeling downward naturally.
  const hideGroup = new THREE.Group()
  hideGroup.name = `${c.f.id}:peeling-fleece`
  const hb = new Bake()
  hb.put(M.fleece, G.wool, xf(new THREE.Vector3(0, -0.05, 0.048), [0.142, 0.115, 0.072]))
  hb.put(M.fleece, G.wool, xf(new THREE.Vector3(0, -0.22, 0.068), [0.132, 0.165, 0.076], [0.14, 0, 0]))
  hb.put(M.fleece, G.wool, xf(new THREE.Vector3(-0.045, -0.34, 0.082), [0.085, 0.11, 0.055], [0.22, 0, 0.06]))
  hb.put(M.fleece, G.wool, xf(new THREE.Vector3(0.045, -0.34, 0.082), [0.085, 0.11, 0.055], [0.22, 0, -0.06]))
  hb.flush(hideGroup, c.f.owned, `${c.f.id}:peeling-fleece`)
  hideGroup.position.set(0, -0.44, 0.01)
  g.add(hideGroup)
  return hideGroup
}

/** Dressed Olah carcass laid flat on a cedar preparation board for earlier eras without Nanasim hooks. */
function buildBoardCarcass(c: Ctx, top: THREE.Vector3, yaw: number, into: THREE.Group): THREE.Group {
  const { M, G } = c
  const g = new THREE.Group()
  g.position.copy(top)
  g.rotation.y = yaw
  const b = new Bake()
  b.put(M.fleshRich, G.sphere, xf(new THREE.Vector3(0, 0.12, 0), [0.16, 0.11, 0.34]))
  b.put(M.fat, G.sphere, xf(new THREE.Vector3(0, 0.19, 0.02), [0.12, 0.036, 0.22]))
  for (let i = 0; i < 4; i++) b.put(M.bone, G.box, xf(new THREE.Vector3(0, 0.185, -0.14 + i * 0.09), [0.24, 0.012, 0.014]))
  for (const sx of [-1, 1]) {
    b.put(M.flesh, G.sphere, xf(new THREE.Vector3(sx * 0.14, 0.1, -0.2), [0.06, 0.055, 0.11]))
    b.put(M.bone, G.cyl, xf(new THREE.Vector3(sx * 0.18, 0.09, -0.32), [0.016, 0.18, 0.016], [Math.PI / 2, 0, sx * 0.2]))
  }
  b.flush(g, c.f.owned, `${c.f.id}:board-carcass`)
  const peel = makePropGroup(c, 'board-fleece', (pb) => {
    pb.put(M.fleece, G.wool, xf(new THREE.Vector3(0, 0.05, 0), [0.19, 0.048, 0.18]))
  })
  peel.position.set(0.14, 0.14, 0.12)
  g.add(peel)
  into.add(g)
  c.f.extra.push(() => { g.removeFromParent() })
  return peel
}

// ---------------------------------------------------------------------------
// The rites
// ---------------------------------------------------------------------------

interface SemichahPlan {
  animal: 'bull' | 'ewe'
  /** Kodshei Kodashim are slaughtered in the north; Kodashim Kalim anywhere in the Azarah, here east of the altar (Zevachim 5:1-8). */
  place: 'north' | 'east'
  /** The bull for an error of the community: three elders of the Sanhedrin lean on it, one after another (Rambam, Ma'aseh HaKorbanos 3:9-10). */
  elders?: boolean
}

/** Where Kodashim Kalim are leaned on and slaughtered: east of the altar, south of the place of the Tenufah, or north of it where the Kevesh lies there. */
const kalimSpot = (s: Site): P3 => [s.east[0] + 0.8, s.east[1], s.east[2] + (s.ramp.east ? -9 : 6.4)]

function buildSemichah(c: Ctx, plan: SemichahPlan = { animal: 'bull', place: 'north' }): void {
  const { s, f, M, G } = c
  const north = plan.place === 'north'
  const at = s.slaughter
  // Kodshei Kodashim are slaughtered in the north: at the rings of the later House, north of the altar before it.
  const ring = north && s.rings ? s.rings.reduce((best, r) => (Math.hypot(r[0] - at[0], r[2] - at[2]) < Math.hypot(best[0] - at[0], best[2] - at[2]) ? r : best)) : null
  const big = plan.animal === 'bull'
  // The beast stands over its ring, a little beside the middle of it, so that nobody round it stands on the marble collar of a ring: the rows of
  // the rings are only three amos apart.
  const spot: P3 = ring ? (big ? [ring[0] + 0.5, s.base, ring[2] + 1] : [ring[0] + 0.5, s.base, ring[2] - 0.4]) : north ? [at[0], at[1], at[2]] : kalimSpot(s)
  const size = big ? 1 : 1.42
  const turned = HEAD_WEST[big ? 'bull' : 'lamb']
  const local = (x: number, y: number, z: number): THREE.Vector3 => m3(spot).add(new THREE.Vector3(x, y, z))
  /** The hand as near to `target` as an arm reaches from the shoulder of a man who leans. */
  const clampReach = (at: THREE.Vector3, yaw: number, lean: number, sx: -1 | 1, target: THREE.Vector3, max = 0.52): THREE.Vector3 => {
    const shoulder = new THREE.Vector3(sx * 0.2, 1.37, 0).applyEuler(new THREE.Euler(lean, yaw, 0, 'YXZ')).add(at)
    const d = target.clone().sub(shoulder)
    const len = d.length()
    return len > max ? shoulder.addScaledVector(d, max / len) : target.clone()
  }
  const bull = beast(c, big ? 'bull' : 'lamb', spot, 0, f.base.g, true)
  bull.name = big ? 'korban_olah' : 'korban_nekevah'
  bull.scale.setScalar(size)
  const poll = local(turned.poll[0] * size, turned.poll[1] * size, turned.poll[2] * size)
  // The owner stands east of the head and faces west, as the face of the beast does, with both hands on it. Vayikra 1:4; Yoma 36a.
  const owner = big ? m3([spot[0] + 0.82, spot[1], spot[2] + 2.05]) : local(0.36, 0, 0.47)
  const ownerYaw = -Math.PI / 2
  const ownerLean = big ? 0.16 : 0.18
  const leaning = person(c, {
    at: owner, yaw: ownerYaw, lean: ownerLean,
    handR: clampReach(owner, ownerYaw, ownerLean, -1, poll.clone().add(new THREE.Vector3(0.0, 0.03, -0.05))),
    handL: clampReach(owner, ownerYaw, ownerLean, 1, poll.clone().add(new THREE.Vector3(0.0, 0.02, 0.06))),
    palm: 'down', handsOn: bull,
  }, f.crew.g)
  leaning.group.name = plan.elders ? 'elder' : 'owner'
  if (plan.elders) {
    // The two others wait their turn east of the one who leans: they lean one after another, not together.
    for (const [x, z] of [[1.2, 0.72], [1.26, 1.4]] as const) {
      const wait = local(x, 0, z)
      person(c, { at: wait, yaw: facing(wait, poll) }, f.crew.g).group.name = 'elder'
    }
  }
  // The Kohen stands north-east of the beast with a clean Mizrak held naturally in front of his chest.
  const kohen = big ? m3([spot[0] + 3.2, spot[1], spot[2] - 1.6]) : local(0.85, 0, -0.75)
  const kohenYaw = facing(kohen, m3(spot))
  const bowlLocal = new THREE.Vector3(0, 1.05, 0.34)
  person(c, {
    at: kohen, yaw: kohenYaw, kohen: true,
    handR: new THREE.Vector3(-0.11, 1.06, 0.34).applyAxisAngle(_u, kohenYaw).add(kohen),
    handL: new THREE.Vector3(0.11, 1.04, 0.34).applyAxisAngle(_u, kohenYaw).add(kohen),
    bowl: { at: bowlLocal, metal: M.gold },
  }, f.crew.g)
  // Classroom: a soft ring of light round the northern place of slaughter, halo on each ring, Holachah VeHava'ah stroke arc & red Mizrak indicator.
  const neck = local(turned.throat[0] * size, turned.throat[1] * size, turned.throat[2] * size)
  if (ring && s.rings) {
    f.classroom.b.put(M.glow, G.ring, xf(m3([s.ax, s.base + 0.04, ring[2]]), [18 * A, Math.min(18 * A, 6.2 * A), 6.2 * A]))
    for (const r of s.rings) f.classroom.b.put(M.glow, G.ring, xf(m3([r[0], r[1] + 0.03, r[2]]), [0.6 * A, 0.6 * A, 0.6 * A]))
  } else {
    f.classroom.b.put(M.glow, G.ring, xf(m3([spot[0] + 0.8, spot[1] + 0.04, spot[2] + 0.5]), [4.8 * A, 4.8 * A, 4.8 * A]))
    f.classroom.b.put(M.glowSoft, G.disc, xf(m3([spot[0] + 0.8, spot[1] + 0.03, spot[2] + 0.5]), [4.6 * A, 1, 4.6 * A]))
  }
  const strokeA = neck.clone().add(new THREE.Vector3(-0.18, -0.06, 0.04))
  const strokeB = neck.clone().add(new THREE.Vector3(0.18, -0.06, 0.1))
  arcTube(c, f.classroom.b, strokeA, strokeB, -0.04, 0.012)
  arcTube(c, f.classroom.b, strokeB, strokeA, -0.04, 0.012)
  const strokeOrb = new THREE.Mesh(G.sphere, M.glow)
  strokeOrb.scale.setScalar(0.042)
  f.classroom.g.add(strokeOrb)
  const classBlood = new THREE.Mesh(G.disc, M.blood)
  classBlood.position.copy(kohen.clone().add(new THREE.Vector3(0, 1.12, 0.34).applyAxisAngle(_u, kohenYaw)))
  classBlood.scale.set(0.085, 1, 0.085)
  f.classroom.g.add(classBlood)
  f.extra.push(() => { strokeOrb.removeFromParent(); classBlood.removeFromParent() })

  // Realistic: articulated shochet performing Bedikas HaSakin + smooth Holachah VeHava'ah with forged Chalaf,
  // and articulated blood-receiver performing Kabbalah with animated blood stream into rising Mizrak & anti-congeal swirl.
  // The head looks west, so both stand south of it, on the side of the throat, and leave the head and the hands on it open to the west, where the eye is.
  // At the bull the shochet stands far enough to the west for the sleeve of the owner to pass him.
  // At the small lamb they come close, so the shochet stands a hand's breadth farther from him who receives, and not so far to the east that he touches the owner.
  const shochet = big ? local(0.01, 0, 1.55) : local(0.15, 0, 1.14)
  const shochetYaw = facing(shochet, neck)
  const shochetRig = animatedKohen(c, { at: shochet, yaw: shochetYaw, baseLean: 0.03, bend: big ? 0.42 : 0.66, ...(big ? {} : { stoop: { bend: 0.6, knees: 0.14 } }) }, f.realistic.g)
  const chalafGroup = makePropGroup(c, 'chalaf', (b) => buildChalaf(c, b))
  shochetRig.rightGrip.add(chalafGroup)

  // The bowl is held close under the cut, so that the blood runs straight into the vessel (Zevachim 25a), and clear of the jaw and of the breast.
  // He who receives stands as near to it as his arms need, and his head stays clear of the head of the beast and of the hands on it.
  const under = big ? new THREE.Vector3(-0.12, -0.32, 0.03) : new THREE.Vector3(-0.12, -0.2, 0.06)
  const receiver = neck.clone().add(under).add(big ? new THREE.Vector3(-0.53, 0, 0.19) : new THREE.Vector3(-0.45, 0, 0.2)).setY(spot[1] * A)
  const receiverYaw = facing(receiver, neck.clone().add(under))
  const receiverRig = animatedKohen(c, { at: receiver, yaw: receiverYaw, baseLean: 0.03, bend: big ? 0.8 : 0.95, palm: 'cup', stoop: { bend: 0.4, knees: big ? 0.18 : 0.22 } }, f.realistic.g)
  const mizrakMetal = c.s.stone || c.s.era === 'bayis_rishon' ? M.gold : M.bronze
  const heldMizrak = makePropGroup(c, 'kabbalah-mizrak', (b) => mizrak(c, b, new THREE.Vector3(), { metal: mizrakMetal }))
  f.realistic.g.add(heldMizrak)
  f.extra.push(() => { heldMizrak.removeFromParent() })

  // 9.0 s loop offset +3.6 s so t = 0 stills capture peak Shechitah & Kabbalah flow.
  const LOOP = 9.0
  const OFFSET = 3.6
  const wound = woundOf(bull, neck, f.realistic.g)
  const streamFrom = wound().clone()
  const bowlLive = new THREE.Vector3()
  /** How full the bowl is, how high the blood stands in it, and where the stream meets it. */
  let fill = 0
  const fillY = (): number => lerp(0.021, 0.076, fill)
  const surface = new THREE.Vector3()
  /** Where he holds it before and after: nearer to himself, and clear of the beast. */
  const swirlPos = neck.clone().add(under).add(big ? new THREE.Vector3(-0.19, 0.04, 0.07) : new THREE.Vector3(-0.17, 0.04, 0.12))
  const catchPos = new THREE.Vector3()
  const recSide = new THREE.Vector3(Math.cos(receiverYaw), 0, -Math.sin(receiverYaw))
  const shoSide = new THREE.Vector3(Math.cos(shochetYaw), 0, -Math.sin(shochetYaw))
  const shoFwd = new THREE.Vector3(Math.sin(shochetYaw), 0, Math.cos(shochetYaw))

  const tick = (t: number): void => {
    const u = ((t + OFFSET) % LOOP) / LOOP
    // Calm bull breathing + gentle dip during Shechitah.
    const dip = smoothstep(u, 0.22, 0.34) * (1 - smoothstep(u, 0.56, 0.72))
    bull.scale.x = size * (1 + 0.008 * Math.sin(t * 1.5))
    bull.rotation.x = 0.03 * dip

    // Classroom motion indicator.
    const cs = u < 0.5 ? smoothstep(u, 0.08, 0.45) : 1 - smoothstep(u, 0.5, 0.85)
    strokeOrb.position.lerpVectors(strokeA, strokeB, cs)
    classBlood.visible = u > 0.42

    // Shochet IK: [0,0.20) Bedikas HaSakin · [0.20,0.48) Holachah VeHava'ah · [0.48,1.0) steady lowered guard.
    const handR = new THREE.Vector3()
    const handL = new THREE.Vector3()
    if (u < 0.2) {
      // Before a small beast he holds the knife nearer to himself, clear of the hands on its head.
      const check = Math.sin((u / 0.2) * Math.PI * 2) * (big ? 0.08 : 0.05)
      handR.copy(shochet).add(new THREE.Vector3(0, 1.12, 0)).addScaledVector(shoFwd, big ? 0.34 : 0.3).addScaledVector(shoSide, -0.1)
      handL.copy(handR).addScaledVector(shoFwd, 0.14 + check).add(new THREE.Vector3(0, 0.02, 0))
    } else if (u < 0.48) {
      const stroke = Math.sin(((u - 0.2) / 0.28) * Math.PI * 2)
      handR.copy(neck).addScaledVector(shoSide, -0.16 + stroke * 0.11).addScaledVector(shoFwd, -0.12 + stroke * 0.06).add(new THREE.Vector3(0, -0.04, 0))
      handL.copy(neck).addScaledVector(shoSide, 0.14).add(new THREE.Vector3(0, 0.08, 0.06))
    } else {
      const rest = smoothstep(u, 0.48, 0.62)
      handR.copy(neck).addScaledVector(shoSide, -0.2 - rest * 0.1).add(new THREE.Vector3(0, -0.04 - rest * 0.02, 0.1 + rest * 0.14))
      handL.copy(neck).addScaledVector(shoSide, 0.14).add(new THREE.Vector3(0, 0.08, 0.06))
    }
    shochetRig.setPose(handR, handL, 0.05 * dip)

    // Receiver IK: the Mizrak is under the throat before the blood comes, and stays until the last of it has fallen in. Then he withdraws it and
    // swirls it, so that the blood does not congeal.
    streamFrom.copy(wound())
    catchPos.addVectors(streamFrom, under)
    const reachIn = smoothstep(u, 0.2, 0.32) * (1 - smoothstep(u, 0.84, 0.94))
    const swirl = smoothstep(u, 0.9, 0.94) * (1 - smoothstep(u, 0.96, 1))
    const [sin, cos] = [Math.sin(t * 5.2) * swirl, Math.cos(t * 5.2) * swirl]
    bowlLive.lerpVectors(swirlPos, catchPos, reachIn)
    bowlLive.x += sin * 0.035
    bowlLive.z += cos * 0.03
    heldMizrak.position.copy(bowlLive)
    heldMizrak.rotation.set(sin * 0.07, receiverYaw, cos * 0.06)
    const rHand = bowlLive.clone().addScaledVector(recSide, -0.115).add(new THREE.Vector3(0, 0.075, 0))
    const lHand = bowlLive.clone().addScaledVector(recSide, 0.115).add(new THREE.Vector3(0, 0.07, 0))
    receiverRig.setPose(rHand, lHand, reachIn * 0.07)

    // The bowl fills while the blood runs, and is full through the end of the cycle.
    fill = clamp((u - 0.35) / 0.46, 0, 1)
    surface.copy(bowlLive).setY(bowlLive.y + fillY())
  }
  tick(0)
  f.ticks.push(tick)
  if (leaning.press) f.ticks.push(leaning.press)

  // Kabbalah: the blood runs from the throat straight into the held Mizrak in one stream, and none of it falls on the floor (Zevachim 25a).
  // It comes in beats, which grow weaker, and the surface in the bowl ripples while it runs.
  const [OPENS, CEASES] = [0.33 * LOOP, 0.8 * LOOP]
  const open = (t: number): readonly [number, number] => { const s = (t + OFFSET) % LOOP; return [s - OPENS, s - CEASES] }
  pourBlood(c, f.realistic.g, 'kabbalah', { from: streamFrom, to: surface, size: big ? 0.0155 : 0.013, pulse: 0.3, open })
  bloodFilm(c, heldMizrak, 'kabbalah-pool', (x, y, h, out) => out.set(x, fillY() + h, -y), (t) => {
    const [began, ceased] = open(t)
    return { r: fill > 0.01 ? through(fillY(), 1) + 0.002 : 0, h: 0.0035, ripple: began > 0 ? 1.1 * Math.exp(-Math.max(0, ceased) / 0.5) : 0 }
  }, true)

  // In the north the clean vessels wait on the marble table nearest to the place, or on a table of cedar where there are none of marble.
  if (!north) return
  const marble = s.tables
  const table: P3 = marble ? marble.reduce((best, r) => (Math.hypot(r[0] - spot[0], r[2] - spot[2]) < Math.hypot(best[0] - spot[0], best[2] - spot[2]) ? r : best))
    : [spot[0] - 3.5, s.base, spot[2] - 2.4]
  if (!marble) {
    f.realistic.b.put(M.cedar, G.box, xf(m3([table[0], table[1] + 0.7, table[2]]), [2 * A, 0.12 * A, 1.2 * A]))
    for (const dx of [-0.8, 0.8]) for (const dz of [-0.45, 0.45]) f.realistic.b.put(M.cedar, G.cyl, xf(m3([table[0] + dx, table[1] + 0.34, table[2] + dz]), [0.05 * A, 0.7 * A, 0.05 * A]))
  }
  const topY = table[1] + (marble ? 1.5 : 0.76)
  for (let i = 0; i < 4; i++) mizrak(c, f.realistic.b, m3([table[0] - 0.8 + i * 0.55, topY, table[2] + (i % 2 ? 0.12 : -0.1)]), { metal: i % 2 ? M.silver : M.gold })
}

/** A tube that follows an arc from `from` to `to`, with an arrow-head at the end: a schematic path in gold for the classroom view. */
function arcTube(c: Ctx, b: Bake, from: THREE.Vector3, to: THREE.Vector3, rise: number, r: number): void {
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= 14; i++) {
    const u = i / 14
    const p = new THREE.Vector3().lerpVectors(from, to, u)
    p.y += rise * 4 * u * (1 - u)
    pts.push(p)
  }
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, r, 6, false)
  b.put(c.M.glow, tube, new THREE.Matrix4())
  tube.dispose()
  const dir = pts[14]!.clone().sub(pts[13]!).normalize()
  b.put(c.M.glow, c.G.cone, new THREE.Matrix4().compose(pts[14]!.clone().addScaledVector(dir, -0.1), new THREE.Quaternion().setFromUnitVectors(_u, dir), new THREE.Vector3(r * 3.2, r * 7, r * 3.2)))
}

/**
 * A splatter of the blood atlas on a lower wall: its bottom stands at `bottom` (amos), so no drip hangs below the face. What reaches past the corner lies
 * on the edge and on the other wall.
 */
function wallSplat(c: Ctx, b: Bake, corner: Corner, face: 'x' | 'z', along: number, bottom: number, w: number, h: number, variant: number): void {
  const lay = roundCorner(c.s, corner, face, 0, bottom)
  const [sx, sz] = SIGN[corner]
  const turn = (face === 'x' ? -1 : 1) * sx * sz
  const ends = [(along - w / 2) * A, (along + w / 2) * A].map((d) => -turn * d).sort((p, q) => p - q)
  // Places along the wall from the corner, in the order in which one sees them from left to right.
  const places = [...ends, ...lay.folds!().filter((x) => x > ends[0]! && x < ends[1]!)].sort((p, q) => p - q)
  const tile = c.G.splat[variant]!.getAttribute('uv')
  const [left, right, low, high] = [tile.getX(0), tile.getX(1), tile.getY(2), tile.getY(0)]
  const [position, uv, index]: number[][] = [[], [], []]
  const p = new THREE.Vector3()
  for (const [i, x] of places.entries()) {
    const u = lerp(left, right, (x - places[0]!) / (places.at(-1)! - places[0]!))
    for (const [up, v] of [[0, low], [h * A, high]] as const) { position.push(...lay(x, up, 0.004, p).toArray()); uv.push(u, v) }
    if (i) { const k = 2 * i; index.push(k - 2, k, k - 1, k - 1, k, k + 1) }
  }
  const geo = new THREE.BufferGeometry()
  geo.setIndex(index)
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  b.put(c.M.splat, geo, new THREE.Matrix4())
  geo.dispose()
}

/** Whether a variant of the altar of the wilderness is drawn now, by the reading that the visitor chose. It is looked for until it is `found`. */
function standing(c: Ctx, name: string): () => { found: boolean; shown: boolean } {
  let parts: THREE.Object3D[] = []
  let frames = 0
  const now = { found: false, shown: false }
  const drawn = (o: THREE.Object3D | null): boolean => !o || (o.visible && drawn(o.parent))
  const look = (): void => {
    if (!parts.length && frames++ % 60 === 0) {
      let top: THREE.Object3D = c.f.root
      while (top.parent) top = top.parent
      parts = top.getObjectsByProperty('name', name)
    }
    now.found = parts.length > 0
    now.shown = parts.some(drawn)
  }
  look()
  // While the stage is being built it does not hang in the scene yet.
  frames = 0
  c.f.ticks.push(look)
  return () => now
}

/** What the blood strikes at a corner. Before the wall of the altar of bronze stands a post of its net, unless the visitor chose a reading that has none. */
function cornerCut(c: Ctx): () => Cut {
  if (c.s.stone) return () => c.s.cut
  const net = standing(c, 'mishkan-michbar-exterior')
  return () => (!net().found || net().shown ? POST : c.s.cut)
}

/** How the Kohanim throw at one form of the altar. Heights and ways are in amos, but `hand`, `rest` and `rise` are in metres. */
interface ZerikahWay {
  /** The part of the wall for the blood, and the height that it strikes. */
  readonly band: readonly [number, number]
  readonly hitY: number
  /** How far the arc rises above the straight line, and how far he bends. */
  readonly rise: number
  readonly bend: number
  /** How far out from the corner he stands, how high his hands are, and where he holds the bowl between two throws. */
  readonly out: Readonly<Record<'NE' | 'SW', number>>
  readonly hand: number
  readonly rest: readonly [forth: number, up: number]
  /** The rise of the golden arc of the classroom. */
  readonly arc: number
  readonly wall?: ThrowWall
}
/** At an altar of stone he stands upright, and the wall below the red line is high enough for a throw in a wide arc. */
const uprightAt = (band: readonly [number, number], hitY = (band[0] + band[1]) / 2): ZerikahWay => ({ band, hitY, rise: 0.42, bend: 0, out: { NE: 2.3, SW: 2.7 }, hand: 1.12, rest: [0.3, 1.06], arc: 0.55 })
/**
 * Round the altar of bronze goes the Karkov, a ledge one amah wide at the middle of the wall, and the blood belongs below it. On the altar of three amos he
 * bends for that, and throws straight and low.
 */
const bentAt = (band: readonly [number, number]): ZerikahWay => ({ band, hitY: (band[0] + band[1]) / 2, rise: 0.02, bend: 0.5, out: { NE: 2.9, SW: 3.6 }, hand: 0.84, rest: [0.38, 0.86], arc: 0.02 })
/**
 * The altar of bronze by the reading of ten amos (R. Yose, Zevachim 59b): its middle is 5 amos up. The bank of earth of its ramp lies before the foot of the
 * south-western corner, 1.2 amos high at the edge and higher and higher toward the ramp. Only well above it is the south wall free. So he throws at 3.7
 * amos, upright as at the altars of stone, and nothing goes above the feet of the posts of the net, which are 4.42 amos up.
 */
const TALL_BAND: readonly [number, number] = [0.35, 4.38]
const AT_TEN_AMOS: ZerikahWay = { ...uprightAt(TALL_BAND, 3.7), wall: { band: TALL_BAND, ledge: 5.9 } }

function buildZerikah(c: Ctx): void {
  const { s, f } = c
  if (s.stone) {
    zerikahOf(c, uprightAt(s.lowBand), { classroom: f.classroom, overlay: f.overlay, realistic: f.realistic.g, shown: () => true })
  } else {
    // The visitor chooses how high the altar of bronze is, and may do so while the stage stands. So both ways are made, and the one is shown whose altar is.
    const tall = standing(c, 'mishkan-altar-10')
    const ways = ([[bentAt(s.lowBand), false], [AT_TEN_AMOS, true]] as const).map(([way, high]) => {
      const part = (layer: Layer, name: string): { g: THREE.Group; b: Bake } => {
        const g = new THREE.Group()
        g.name = `${f.id}:zerikah-${name}${high ? '-10' : ''}`
        layer.g.add(g)
        return { g, b: new Bake() }
      }
      const [classroom, overlay, realistic] = [part(f.classroom, 'classroom'), part(f.overlay, 'overlay'), part(f.realistic, 'throws')]
      const shown = (): boolean => tall().shown === high
      const pairs = [[classroom.g, f.classroom.g], [overlay.g, f.overlay.g], [realistic.g, f.realistic.g]] as const
      const show = (): void => { for (const [mine, layer] of pairs) mine.visible = layer.visible && shown() }
      // It comes before the ticks of what it shows.
      f.ticks.push(show)
      return { way, classroom, overlay, realistic: realistic.g, shown, show }
    })
    for (const { way, show, ...into } of ways) {
      zerikahOf(c, way, into)
      for (const [part, name] of [[into.classroom, 'classroom'], [into.overlay, 'overlay']] as const) part.b.flush(part.g, f.owned, `${f.id}:zerikah-${name}`)
      show()
    }
  }
  holesAndArrow(c, f.classroom.b, true)
  holesAndArrow(c, f.overlay.b, false)
  if (s.holes) shitinDrain(c, f.overlay.g, f.overlay.b, swPour(s), s.holes, 0.18 * A)
  shirayimPour(c, 'sw')
}

/** The two throws at the north-eastern and the south-western corner, each of which gives blood on two walls. */
function zerikahOf(c: Ctx, way: ZerikahWay, into: { classroom: { b: Bake }; overlay: { b: Bake }; realistic: THREE.Group; shown: () => boolean }): void {
  const { s, f, M, G } = c
  const { band, hitY, rise, bend } = way
  const lowH = band[1] - band[0]
  const midY = (band[0] + band[1]) / 2
  const cut = cornerCut(c)
  // Where each Kohen stands to throw, and what he throws: the stand is out from the corner, the hand a little forward.
  const throws = (['NE', 'SW'] as const).map((corner) => {
    // The south-western Kohen stands west of the corner, beside the way to the Yesod, so that he does not hide the corner from the south-west
    // and does not stand with the Kohen who pours the Shirayim.
    const stand = m3(corner === 'SW' ? [s.ax - (s.yesodHalf + way.out.SW), s.base, s.yesodHalf + 0.9] : throwerAt(s, corner, way.out.NE))
    const hit = roundCorner(s, corner, 'x', 0, hitY)(0, 0, 0.02, new THREE.Vector3())
    const yaw = facing(stand, hit)
    const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
    const hand = stand.clone().add(fwd.clone().multiplyScalar(0.42)).add(new THREE.Vector3(0, way.hand, 0))
    return { corner, stand, hit, yaw, fwd, hand }
  })
  // The bank of earth before the south wall of the tall altar leaves free only a strip beside its south-western edge, about a third of an amah wide.
  const strip = (corner: Corner, face: 'x' | 'z'): boolean => !!way.wall && corner === 'SW' && face === 'z'
  // Classroom: brackets on both walls of the north-eastern and the south-western corner, below the red line.
  for (const corner of ['NE', 'SW'] as const) {
    for (const face of ['x', 'z'] as const) {
      const [along, y, w, h] = strip(corner, face) ? [0.17, band[1] - 0.45, 0.3, 0.9] : [1.4, midY, 2.4, lowH]
      frame(c, into.classroom.b, lowerWall(s, corner, face, along, y, w, h), w, h)
    }
    const [sx, sz] = SIGN[corner]
    // The edge itself, and the red line above it.
    into.classroom.b.put(M.glow, G.box, xf(m3([s.ax + sx * (s.half + 0.03), midY, sz * (s.half + 0.03)]), [0.07 * A, lowH * A, 0.07 * A]))
  }
  // Classroom: the two arcs of the note, drawn in gold from each place of standing to the corner it strikes.
  for (const t of throws) {
    arcTube(c, into.classroom.b, t.hand.clone().add(t.fwd.clone().multiplyScalar(0.08)), t.hit, way.arc, 0.05)
    into.classroom.b.put(M.glow, G.ring, xf(t.stand.clone().setY(t.stand.y + 0.04), 0.5 * A))
    into.classroom.b.put(M.glowSoft, G.sphere, xf(t.hand, 0.16))
  }
  // Realistic: a Kohen at each corner throws from the Mizrak; the blood strikes the two walls at the very edge.
  const bottom = band[0] + 0.08
  const h = Math.max(0.5, Math.min(lowH - 0.16, 3.6))
  const w = Math.min(h * 0.95, 2.6)
  for (const { corner, stand, yaw, fwd, hand } of throws) {
    // He holds the bowl before him, draws it back a little and throws: while the blood goes out, the lip stays where the arc begins.
    const from = hand.clone().addScaledVector(fwd, 0.08)
    const PERIOD = 2.6
    const [sx, sz] = SIGN[corner]
    const { since, lasts } = throwBlood(c, into.realistic, {
      from, rise, period: PERIOD, lasts: 0.68, size: 0.0135, lay: roundCorner(s, corner, 'x', 0, hitY, cut), out: new THREE.Vector3(sx, 0, sz),
      film: Math.min(0.24, lowH * A * 0.36), run: Math.min(0.6, (hitY - band[0]) * A - 0.04), wall: way.wall,
    })
    const rig = animatedKohen(c, { at: stand, yaw, palm: 'cup', bend }, into.realistic)
    const bowl = makePropGroup(c, 'zerikah-mizrak', (b) => mizrak(c, b, new THREE.Vector3(), {}))
    const fill = new THREE.Mesh(G.disc, M.blood)
    fill.name = `${f.id}:blood-in-bowl`
    bowl.add(fill)
    into.realistic.add(bowl)
    const rest = stand.clone().addScaledVector(fwd, way.rest[0]).setY(stand.y + way.rest[1])
    const [handR, handL] = [new THREE.Vector3(), new THREE.Vector3()]
    const tick = (t: number): void => {
      if (!into.shown()) return
      const s = since(t)
      const swing = lasts()
      const forth = Math.max(smoothstep(s, PERIOD - 0.24, PERIOD), 1 - smoothstep(s, swing, swing + 0.55))
      const back = smoothstep(s, PERIOD - 0.7, PERIOD - 0.3) * (1 - forth)
      const tilt = forth * (0.45 + 0.5 * smoothstep(s, 0, swing) * (s < PERIOD / 2 ? 1 : 0)) - 0.2 * back
      bowl.position.copy(from).sub(lipOf(_ikShoulder.set(0, 0, 0), yaw, tilt))
      bowl.position.lerpVectors(rest, bowl.position, forth).addScaledVector(fwd, -0.07 * back)
      bowl.rotation.set(tilt, yaw, 0, 'YXZ')
      const { y, z, across, along } = levelIn(tilt, lerp(0.066, LIP, forth))
      fill.position.set(0, y, z)
      fill.rotation.x = -tilt
      fill.scale.set(across, 1, along)
      for (const [out, x] of [[handR, -0.104], [handL, 0.104]] as const) out.set(x, 0.05, 0).applyAxisAngle(_east, tilt).applyAxisAngle(_u, yaw).add(bowl.position)
      rig.setPose(handR, handL, 0.05 * forth - 0.03 * back)
    }
    tick(0)
    f.ticks.push(tick)
    // Splatters on both walls, below the red line: a heavy one at the edge and a smaller one beyond it, with their drips.
    for (const [k, face] of (['x', 'z'] as const).entries()) {
      if (strip(corner, face)) { wallSplat(c, into.overlay.b, corner, face, 0.16, band[1] - 0.95, 0.28, 0.9, 1); continue }
      // Beside that strip nothing goes round the edge to behind the bank.
      wallSplat(c, into.overlay.b, corner, face, w * (strip(corner, 'z') ? 0.5 : 0.45), bottom, w, h, k === 0 ? 0 : 1)
      wallSplat(c, into.overlay.b, corner, face, w * 0.9 + w * 0.34, bottom, w * 0.68, h * 0.74, k === 0 ? 2 : 0)
    }
  }
}

function buildAsham(c: Ctx): void {
  const { s, f, M, G } = c
  const spot = s.slaughter
  const ram = beast(c, 'lamb', spot, 0, f.base.g, true)
  ram.name = 'korban_asham_ayil'
  const scale = [1.6, 1.43, 1.5] as const
  ram.scale.set(...scale)
  // Curl the horns outwards around the ears, tapering from the poll to the tips. They turn with the head, which looks west.
  const at = (x: number, y: number, z: number) => m3(spot).add(new THREE.Vector3(x, y, z))
  const { poll: top, yaw: look } = HEAD_WEST.lamb
  const poll = at(top[0] * scale[0], top[1] * scale[1], top[2] * scale[2])
  for (const side of [-1, 1]) {
    const curl = (t: number) => {
      const a = t * 1.68 * Math.PI
      const r = 0.15 - 0.06 * t
      return poll.clone().add(new THREE.Vector3(side * (0.065 + 0.18 * t), r * Math.sin(a), r * Math.cos(a) - 0.12).applyAxisAngle(_u, look))
    }
    for (let i = 0; i < 24; i++) {
      const start = curl(i / 24)
      const end = curl((i + 1) / 24)
      const radius = 0.052 - 0.044 * i / 24
      f.base.b.put(M.bone, G.cyl, between(start, end, radius))
      f.base.b.put(M.bone, G.sphere, xf(start, radius))
    }
  }
  // The owner stands east of the head and faces west, with both hands between the horns. Yoma 36a; Rambam, Ma'aseh HaKorbanos 3:13-14.
  const owner = poll.clone().setY(spot[1] * A).add(new THREE.Vector3(0.56, 0, 0))
  const { press } = person(c, {
    at: owner, yaw: -Math.PI / 2, lean: 0.16,
    handR: poll.clone().add(new THREE.Vector3(0.02, 0.05, -0.035)),
    handL: poll.clone().add(new THREE.Vector3(0.02, 0.05, 0.035)),
    palm: 'down', handsOn: ram,
  }, f.crew.g)
  if (press) f.ticks.push(press)
  // A Kohen waits south of the head with a clean bowl: the slaughter comes directly after the Semichah. Menachos 93a. The bowl stays clear of the horn.
  const receiver = at(0.375, 0, 1.194)
  const receiverYaw = facing(receiver, at(-0.18, 0, 0.5))
  const bowlLocal = new THREE.Vector3(0, 0.9, 0.38)
  const gripAt = (x: number) => new THREE.Vector3(x, 0.96, 0.38).applyAxisAngle(_u, receiverYaw).add(receiver)
  person(c, {
    at: receiver, yaw: receiverYaw, kohen: true, handR: gripAt(-0.1), handL: gripAt(0.1),
    bowl: { at: bowlLocal, metal: M.silver },
  }, f.crew.g)
  f.classroom.b.put(M.glow, G.ring, xf(at(0, 0.02, 0.3), [0.93, 1, 1.15]))

  // A teaching prop for Asham Gezeilos: four coins together and the added fifth apart.
  const stand = (x: number, y: number, z: number) => at(x - 0.75, y, z - 0.35)
  const b = f.base.b
  b.put(M.cedar, G.box, xf(stand(0, 0.61, 0), [0.56, 0.06, 0.36]))
  for (const x of [-0.22, 0.22]) for (const z of [-0.13, 0.13]) {
    b.put(M.cedar, G.cyl, xf(stand(x, 0.29, z), [0.025, 0.58, 0.025]))
  }
  b.put(M.hide, G.sphere, xf(stand(0.12, 0.74, 0), [0.12, 0.105, 0.105]))
  b.put(M.hide, G.cyl, xf(stand(0.12, 0.85, 0), [0.052, 0.08, 0.052]))
  b.put(M.wicker, G.ring, xf(stand(0.12, 0.85, 0), 0.055))
  for (let i = 0; i < 5; i++) {
    b.put(M.silver, G.cyl, xf(stand(-0.12, 0.646 + (i % 4) * 0.012, i === 4 ? 0.1 : -0.04), [0.046, 0.012, 0.046]))
  }
  buildZerikah(c)
}

function buildBechorMaaser(c: Ctx): void {
  const { s, f, M, G } = c
  // Western face near the south-west corner, clear of the Kevesh and above the Yesod.
  // On the bronze altar of Mishkan/Shiloh, the Kohen bends outside the 1-amah Karkov overhang and pours below the stave & Karkov.
  const z = s.half - 1
  const hitY = s.stone ? s.yesodTop + 0.75 : s.base + 0.58
  const hit = m3([s.ax - s.half - 0.015, hitY, z])
  const stand = m3([s.ax - s.yesodHalf - (s.stone ? 0.7 : 2.25), s.base, z])
  const local = (x: number, y: number, z: number) => stand.clone().add(new THREE.Vector3(x, y, z))
  const bowlY = s.stone ? 1.15 : 0.50
  const bowlFwd = s.stone ? 0.39 : 0.42
  person(c, {
    at: stand, yaw: Math.PI / 2, kohen: true, ...(s.stone ? {} : { lean: 0.36 }),
    handR: local(bowlFwd, bowlY + 0.01, 0.1), handL: local(bowlFwd, bowlY + 0.01, -0.1),
    bowl: { at: new THREE.Vector3(0, bowlY, bowlFwd), tilt: 1.1, metal: M.silver },
  }, f.crew.g)
  // The forward lip of the tilted bowl is 0.124 m from its axis and 0.094 m above its foot.
  const lip = local(bowlFwd + 0.14, bowlY - 0.068, 0)
  frame(c, f.classroom.b, lowerWall(s, 'SW', 'x', 1, hitY, 0.82, 0.72), 0.82, 0.72)
  arcTube(c, f.classroom.b, lip, hit, (lip.y - hit.y) / 4, 0.023)
  const pour = pourBlood(c, f.realistic.g, 'pour', { from: lip, to: hit, size: 0.0145 })
  const film = bloodFilm(c, f.realistic.g, 'film', roundCorner(s, 'SW', 'x', 1, hitY), (t) => ({ r: 0.085 + 0.004 * Math.sin(t * 6), h: 0.011, sag: 0.1, ripple: 0.5 }))
  // From there it runs down the wall to the Yesod.
  const down = roundCorner(s, 'SW', 'x', 1, hitY)
  const alongWall = new THREE.Vector3(0, 0, 1)
  const tears = bloodStrands(c, f.realistic.g, 'tears', {
    strands: 3, rings: 14, sides: 6, across: () => alongWall, flat: () => 0.4,
    place: (k, v, t, out) => {
      down([-0.045, 0.004, 0.05][k]! + 0.006 * Math.sin(v * 6 + k * 2), -0.05 - v * [0.19, 0.3, 0.23][k]!, 0.002, out)
      return [0.009, 0.013, 0.008][k]! * (1 - 0.3 * v) * (1 + 0.2 * Math.sin(v * 11 - t * 6 + k))
    },
  })
  liquidPour(c, f.realistic.g, { from: lip, to: down(0, 0, 0, new THREE.Vector3()), wall: { out: new THREE.Vector3(-1, 0, 0), down: (hitY - s.yesodTop) * A, lay: down } }, [pour, film, tears])
  wallSplat(c, f.realistic.b, 'SW', 'x', 1, s.yesodTop + 0.01, 0.45, 0.91, 2)

  // The mark and rod recall the earlier count at the pen (Bechoros 9:7).
  const lamb = beast(c, 'lamb', [stand.x / A - 1.8, s.base, z + 0.7], 0, f.base.g)
  lamb.name = 'korban_maaser'
  // Follow the curve of the fleece across the back.
  const back = c.beasts ? 0.597 : 0.72
  for (let i = -4; i <= 4; i++) {
    const angle = i * 0.15
    const mark = local(-1.8 * A + 0.15 * Math.sin(angle), back + 0.15 * (Math.cos(angle) - 1), 0.7 * A)
    f.base.b.put(M.sikra, G.sphere, xf(mark, [0.022, 0.012, 0.035], [0, 0, -angle]))
  }
  const rod = (z: number) => local(-1.18, 0.024, z)
  f.base.b.put(M.cedar, G.cyl, between(rod(-0.4), rod(0.84), 0.024))
  f.base.b.put(M.sikra, G.cyl, between(rod(0.84), rod(1.02), 0.025))
}

function buildKarnos(c: Ctx): void {
  const { s, f, M, G } = c
  const hornY = s.topY + s.hornH * 0.55
  // Classroom: a halo and a number of pips over each horn, and the way along the Sovev.
  DERECH_YAMIN.forEach((corner, k) => {
    const [sx, sz] = SIGN[corner]
    const hx = s.ax + sx * s.hornC
    const hz = sz * s.hornC
    const halo = new THREE.Mesh(G.ring, M.glow)
    halo.position.copy(m3([hx, s.topY + s.hornH + 0.02, hz]))
    halo.scale.set(0.78 * A, 1, 0.78 * A)
    halo.name = `keren-${corner}-halo`
    f.classroom.g.add(halo)
    for (let i = 0; i <= k; i++) f.classroom.b.put(M.glow, G.sphere, xf(m3([hx, s.topY + s.hornH + 0.18 + i * 0.28, hz]), 0.11 * A))
    f.ticks.push((t) => { const p = 1 + 0.30 * Math.max(0, Math.sin((t * 0.9 - k * 0.7) * Math.PI)) ** 2; halo.scale.set(0.78 * A * p, 1, 0.78 * A * p) })
    for (const face of ['x', 'z'] as const) frame(c, f.classroom.b, hornFace(s, corner, face, hornY, 1.0, s.hornH * 0.9 + 0.1), 1.0, s.hornH * 0.9 + 0.1)
  })
  // The way of the Kohen: arrows along the Sovev, turning to the right (derech yamin). Each is 0.5 amos wide and 1.6 long, the width of
  // the Sovev being one amah, so that it reads as an arrow from the stage camera and not as a chip.
  for (let k = 0; k < 4; k++) {
    const a = walkAt(s, DERECH_YAMIN[k]!)
    const b = walkAt(s, DERECH_YAMIN[(k + 1) % 4]!)
    const yaw = Math.atan2(b[0] - a[0], b[2] - a[2])
    for (let i = 1; i <= 5; i++) {
      const p = m3([lerp(a[0], b[0], i / 6), a[1] + 0.08, lerp(a[2], b[2], i / 6)])
      f.classroom.b.put(M.glow, G.arrow, xf(p, [0.5 * A, 1, 1.6 * A], [0, yaw, 0]))
    }
    if (!s.stone) break
  }
  holesAndArrow(c, f.classroom.b, true)
  // Realistic: one Kohen walks the Sovev from horn to horn, dips his finger, and the crimson stays on the upper outer faces of the horns.
  // He stands on the Sovev a little before each horn, on the side he comes from, so that the Kohen does not hide the horn from the stage camera.
  const pts = DERECH_YAMIN.map((corner, k) => {
    const at = walkAt(s, corner)
    // At the last horn of the tent he stops before the corner, beyond which the Kohen of the Shirayim stands.
    if (!s.stone) return m3(k === 3 ? [at[0], at[1], at[2] - 1.4] : at)
    const from = walkAt(s, DERECH_YAMIN[(k + 3) % 4]!)
    const dx = at[0] - from[0]
    const dz = at[2] - from[2]
    const len = Math.hypot(dx, dz)
    const back = 2.4 / len
    // Nudge slightly outward on the 5/6-amah Sovev ledge (14.72 -> 14.86) so both shoulders & Mizrak clear the upper wall while feet stay solidly on stone (< 15.167).
    const out = s.stone ? 0.14 : 0
    const nx = -dz / len
    const nz = dx / len
    return m3([at[0] - dx * back + nx * out, at[1], at[2] - dz * back + nz * out])
  })
  // Face along the Sovev toward the active horn (derech yamin) so the Kohen's right arm & Mizrak face the horn and clear the upper masonry.
  const faceHorn = (k: number): number => {
    if (!s.stone) { const [sx, sz] = SIGN[DERECH_YAMIN[k]!]; return facing(pts[k]!, m3([s.ax + sx * s.hornC, s.base, sz * s.hornC])) }
    const at = walkAt(s, DERECH_YAMIN[k]!)
    const from = walkAt(s, DERECH_YAMIN[(k + 3) % 4]!)
    return Math.atan2(at[0] - from[0], at[2] - from[2])
  }
  const walker = person(c, {
    at: pts[0]!, yaw: faceHorn(0), kohen: true,
    // The right finger dips into the Mizrak that the left hand holds before him, at the height of his belt, not raised to the face.
    handR: pts[0]!.clone().add(new THREE.Vector3(-0.08, 1.22, 0.30).applyAxisAngle(_u, faceHorn(0))),
    handL: pts[0]!.clone().add(new THREE.Vector3(0.08, 1.0, 0.28).applyAxisAngle(_u, faceHorn(0))),
    bowl: { at: new THREE.Vector3(0.04, 1.0, 0.30), tilt: -0.2, blood: true, oneHand: true },
  }, f.realistic.g)
  // The dab of crimson on the upper outer face of each horn, as wide as the horn is there, so that it shows from the stage camera. The stone
  // horns are square; the horns of the tent and of the first House taper, so the dab sits on the narrower, higher surface of the cone.
  const dabFrac = s.stone ? 0.58 : 0.4
  const taper = s.stone ? 1 : 1 - 0.7 * dabFrac
  const dabW = s.stone ? Math.min(2 * s.hornR * 0.94, 1.3) : Math.min(s.hornR * taper * 0.9, 0.9)
  const dabH = Math.min(s.hornH * (s.stone ? 0.72 : 0.5), 1.5)
  const dabY = s.topY + s.hornH * dabFrac
  const dabs: THREE.Mesh[] = []
  DERECH_YAMIN.forEach((corner) => {
    for (const face of ['x', 'z'] as const) {
      const mesh = new THREE.Mesh(G.splat[3]!, M.splat)
      const m = hornFace(s, corner, face, dabY, dabW, dabH, s.hornR * taper * (s.stone ? 1 : 0.9))
      m.decompose(mesh.position, mesh.quaternion, mesh.scale)
      mesh.userData.full = mesh.scale.clone()
      mesh.name = `dab-${corner}-${face}`
      dabs.push(mesh)
      f.realistic.g.add(mesh)
    }
  })
  // Realistic: no ring of light and no halo is drawn here; the classroom view alone has them.
  // The round: he marks a horn and walks on to the next one, along the ledge and round the corner. From key to key he goes in a straight line at a
  // calm pace, and he sets off and stops slowly, for the ledge is narrow. Where he turns, he turns on the spot. `gone`: he is out of the picture
  // until this key, so nobody sees him pass from one place to another at once.
  const PACE = CALM_WALK * 0.95
  const SPEED_UP = 0.7
  const keys: { t: number; at: THREE.Vector3; yaw: number; gone: boolean }[] = [{ t: 0, at: pts[0]!, yaw: faceHorn(0), gone: false }]
  const add = (at: THREE.Vector3, yaw: number, seconds: number, gone = false): void => { keys.push({ t: keys.at(-1)!.t + seconds, at, yaw, gone }) }
  const turnTo = (yaw: number): void => {
    const { at, yaw: now } = keys.at(-1)!
    const turn = Math.abs(Math.atan2(Math.sin(yaw - now), Math.cos(yaw - now)))
    if (turn > 0.01) add(at, yaw, 0.2 + turn * 0.6)
  }
  /** The quickest that he gets on a way of `length` metres. */
  const paceOn = (length: number): number => Math.min(PACE, Math.sqrt(length * SPEED_UP))
  const walkTo = (at: THREE.Vector3): void => {
    const from = keys.at(-1)!.at
    const length = at.distanceTo(from)
    turnTo(facing(from, at))
    add(at, keys.at(-1)!.yaw, length / paceOn(length) + paceOn(length) / SPEED_UP)
  }
  const AWAY = 0.25
  /** When each horn is marked. */
  const marks: number[] = []
  pts.forEach((at, k) => {
    if (k && s.stone) walkTo(m3(walkAt(s, DERECH_YAMIN[k - 1]!, 0.08)))
    if (k === 1 && s.ramp.east) {
      // The eastern Kevesh lies across the ledge between the first two horns: he is lost to view at its one side and comes out at the other.
      const x = s.ax + 14.86, z = s.ramp.halfW + 1
      walkTo(m3([x, s.sovevY as number, z]))
      add(m3([x, s.sovevY as number, -z]), Math.PI, AWAY, true)
    }
    // East of the altar of the tent lies the heap of its ashes, and he goes round it.
    if (k === 1 && !s.stone) for (const z of [0.2, -3.3]) walkTo(m3([s.ax + 6.5, s.base, z]))
    if (k) { walkTo(at); turnTo(faceHorn(k)) }
    marks.push(keys.at(-1)!.t + 0.2)
    // The scene opens at the first horn, and there he stays a little longer.
    add(at, faceHorn(k), k === 0 ? 4 : k === 3 ? 2.8 : 1.9)
  })
  add(pts[0]!, faceHorn(0), AWAY, true)
  const cycle = keys.at(-1)!.t
  // The picture at time 0 (a stopped clock, a thumbnail, a still) shows the first horn already marked, so the start of the loop is 2 s in.
  f.ticks.push((t) => {
    const u = (t + 2) % cycle
    const k = Math.max(1, keys.findIndex((key) => u <= key.t))
    const [from, to] = [keys[k - 1]!, keys[k]!]
    const [since, left] = [u - from.t, to.t - u]
    walker.group.visible = !to.gone
    const length = to.at.distanceTo(from.at)
    if (length < 1e-6 || to.gone) walker.group.position.copy(from.at)
    else {
      const pace = paceOn(length)
      const slow = pace / SPEED_UP
      const gone = since < slow ? (SPEED_UP * since ** 2) / 2 : left < slow ? length - (SPEED_UP * left ** 2) / 2 : pace * (since - slow / 2)
      walker.group.position.lerpVectors(from.at, to.at, clamp(gone / length, 0, 1))
    }
    walker.group.rotation.y = from.yaw + Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw)) * smoothstep(since, 0, since + left)
    DERECH_YAMIN.forEach((_corner, i) => {
      for (const j of [0, 1]) {
        const d = dabs[i * 2 + j]!
        const full = d.userData.full as THREE.Vector3
        const grow = smoothstep(u, marks[i]!, marks[i]! + 0.3)
        d.scale.set(full.x * grow, full.y * grow, 1)
        d.visible = grow > 0.001
      }
    })
  })
  shirayimPour(c, 'sw')
}

function buildPnimis(c: Ctx): void {
  const { s, f, M, G } = c
  const flicks = c.yk ? 8 : 7
  const px = s.paroches.x
  const fl = s.paroches.floor
  const gold = s.golden
  const [gx, gy] = [gold[0], gold[1]]
  // The Paroches is hung across the door of the Heichal; the seven markers stand in an arc before it.
  const target = (i: number): THREE.Vector3 => m3([px + 0.5, fl + (i === 0 && c.yk ? 9.0 : 5.5 - (c.yk ? i - 1 : i) * 0.45), -2.1 + (i * 4.2) / Math.max(1, flicks - 1) * 1.0])
  for (let i = 0; i < flicks; i++) {
    const p = target(i)
    f.classroom.b.put(M.glow, G.sphere, xf(p.clone().add(new THREE.Vector3(0.28, 0, 0)), 0.1 * A))
    if (i > 0) f.classroom.b.put(M.glowSoft, G.sphere, xf(p.clone().add(new THREE.Vector3(0.28, 0, 0)), 0.25 * A))
  }
  // The four horns of the golden altar.
  for (const [hx, hy, hz] of s.goldHorns) {
    const [x, y, z] = [gx + hx, gy + hy, hz]
    f.classroom.b.put(M.glow, G.ring, xf(m3([x, y + 0.15, z]), 0.34 * A))
    f.overlay.b.put(M.blood, G.sphere, xf(m3([x, y + 0.2, z]), [0.075 * A, 0.05 * A, 0.075 * A]))
    f.overlay.b.put(M.bloodDeep, G.box, xf(m3([x + Math.sign(hx) * 0.08, y - 0.02, z]), [0.03 * A, 0.3 * A, 0.07 * A]))
  }
  // The western Yesod, outside, where the rest of the blood is poured.
  const west: P3 = [s.ax - s.yesodHalf + 0.5, s.yesodTop, 0]
  f.classroom.b.put(M.glow, G.ring, xf(m3([west[0], west[1] + 0.05, 0]), [1.2 * A, 1.2 * A, 1.2 * A]))
  f.classroom.b.put(M.glowSoft, G.disc, xf(m3([west[0], west[1] + 0.04, 0]), [1.15 * A, 1, 1.15 * A]))
  // Realistic: the Kohen Gadol (of the daily figure at the Paroches) flicks his finger toward it, again and again.
  const { pos, yaw } = s.kohenGadol
  const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
  const hand = m3([pos[0], pos[1] + 2.45, pos[2]]).add(fwd.multiplyScalar(0.42))
  const spots = Array.from({ length: flicks }, (_, i) => target(i))
  flickBlood(c, f.overlay.g, {
    strokes: c.yk ? ONE_AND_SEVEN : SEVEN, hand, flight: 0.6, size: 0.014,
    path: (i, from, u, out) => { out.lerpVectors(from, spots[i]!, u); out.y += (i === 0 && c.yk ? 0.28 : 0.12) * 4 * u * (1 - u) },
  })
  if (!c.yk) shirayimPour(c, 'west')
  else drain(c, f.overlay.g, f.overlay.b, [west[0], west[1], -0.6], [west[0] - 0.6, west[1], 0.8], 0.45 * A)
}

/** The sprinkling toward the Kapores inside the Devir (Yom Kippur only). */
function buildDevir(c: Ctx): void {
  const { s, f } = c
  const { pos, yaw } = s.inDevir
  const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
  const hand = m3([pos[0], pos[1] + 2.45, pos[2]]).add(fwd.clone().multiplyScalar(0.42))
  const aim = m3([pos[0], pos[1] + 2.9, pos[2]]).add(fwd.clone().multiplyScalar(1.5))
  const spots = Array.from({ length: 8 }, (_, i) => aim.clone().add(new THREE.Vector3(0, i === 0 ? 0.3 : -0.05 * i, 0)))
  flickBlood(c, f.overlay.g, {
    strokes: ONE_AND_SEVEN, hand, flight: 0.55, size: 0.013,
    path: (i, from, u, out) => { out.lerpVectors(from, spots[i]!, u); out.y += 0.1 * 4 * u * (1 - u) },
  })
}

function buildHefsheit(c: Ctx): void {
  const { s, f, M, G } = c
  const stations: P3[] = s.tables ? [...s.tables] : [...s.lavers]
  const topOf = (p: P3): number => p[1] + (s.tables ? 1.5 : 1.55)
  const bowl = (b: Bake, p: THREE.Vector3, water: boolean): void => {
    b.put(M.silver, G.bowl, xf(p, 1.15))
    if (water) b.put(M.water, G.disc, xf(p.clone().add(new THREE.Vector3(0, 0.07, 0)), [0.12, 1, 0.12]))
  }
  const linen = (b: Bake, p: THREE.Vector3, k: number): void => {
    for (let i = 0; i < 3; i++) b.put(M.robe, G.box, xf(p.clone().add(new THREE.Vector3(0, 0.012 + i * 0.022, 0)), [0.3 - i * 0.02, 0.02, 0.2 - i * 0.015], [0, k * 0.2 + i * 0.1, 0]))
  }
  const salt = (b: Bake, at: THREE.Vector3, n: number): void => {
    for (let i = 0; i < n; i++) {
      const r = 0.11 * Math.sqrt(hash(i + 3))
      const a = hash(i) * TAU
      b.put(M.salt, G.icos, xf(at.clone().add(new THREE.Vector3(Math.cos(a) * r, 0.03 + (0.11 - r) * 0.55, Math.sin(a) * r * 0.85)), [0.026, 0.03, 0.026], [a, a * 2, 0]))
    }
  }

  // Static props on f.overlay / f.classroom (shared safely with daily Tamid Realistic overlay — ZERO Kohanim on f.overlay!).
  stations.forEach((st, i) => {
    if (!s.tables) {
      // Beside each laver (Bayis Rishon Mechonos or Mishkan Kiyor) stands a waist-height cedar preparation table.
      for (const b of [f.classroom.b, f.overlay.b]) {
        b.put(M.cedar, G.box, xf(m3([st[0], st[1] + 1.49, st[2]]), [2 * A, 0.12 * A, 1.1 * A]))
        for (const dx of [-0.8, 0.8]) for (const dz of [-0.4, 0.4]) b.put(M.cedar, G.cyl, xf(m3([st[0] + dx, st[1] + 0.72, st[2] + dz]), [0.05 * A, 1.44 * A, 0.05 * A]))
      }
    }
    const y = topOf(st) * A
    const c0 = new THREE.Vector3(st[0] * A, y, st[2] * A)
    // Classroom: folded white linen and clean silver bowl.
    linen(f.classroom.b, c0.clone().add(new THREE.Vector3(-0.28, 0, 0)), i)
    bowl(f.classroom.b, c0.clone().add(new THREE.Vector3(0.3, 0, 0)), false)
    // Overlay: sculpted Tamid 4:2–3 cuts and rinsing basin (no duplicate Kohanim on Tamid/YK overlays).
    bowl(f.overlay.b, c0.clone().add(new THREE.Vector3(0.33, 0, 0.0)), true)
    const cutA = TAMID_CUT_ORDER[(i * 2) % TAMID_CUT_ORDER.length]!
    const cutB = TAMID_CUT_ORDER[(i * 2 + 1) % TAMID_CUT_ORDER.length]!
    sculptedCut(c, f.overlay.b, cutA, c0.clone().add(new THREE.Vector3(-0.24, 0, -0.14)), (hash(i * 3) - 0.5) * 0.8, false, 0.86)
    sculptedCut(c, f.overlay.b, cutB, c0.clone().add(new THREE.Vector3(-0.22, 0, 0.16)), (hash(i * 5 + 2) - 0.5) * 0.8, false, 0.84)
  })

  // Classroom workflow arrows: Beis HaMitbachayim / prep tables -> Kevesh -> Ma'arachah.
  if (s.tables) {
    for (let i = 0; i < 3; i++) {
      f.classroom.b.put(M.glow, G.arrow, xf(m3([s.ax + 12 + i * 2.8, s.base + 0.06, -30.5]), [0.65 * A, 1, 1.4 * A], [0, Math.PI / 2, 0]))
    }
    const tableClassRig = animatedKohen(c, { at: m3([s.tables[3]![0], s.base, s.tables[3]![2] - 1.55]), yaw: 0, baseLean: 0.18 }, f.classroom.g)
    const classBundle = makePropGroup(c, 'class-bundle', (b) => { b.put(M.gold, G.box, xf(new THREE.Vector3(), [0.16, 0.06, 0.12])) })
    f.classroom.g.add(classBundle)
    f.extra.push(() => { classBundle.removeFromParent() })
    const tbY = topOf(s.tables[3]!) * A + 0.04
    const tbX = s.tables[3]![0] * A
    const tbZ = s.tables[3]![2] * A
    f.ticks.push((t) => {
      const k = 0.5 + 0.5 * Math.sin(t * 1.4)
      classBundle.position.set(tbX + (k - 0.5) * 0.24, tbY, tbZ)
      tableClassRig.setPose(new THREE.Vector3(tbX + (k - 0.5) * 0.24 - 0.08, tbY + 0.04, tbZ), new THREE.Vector3(tbX - 0.22, tbY + 0.06, tbZ - 0.06), 0.14)
    })
  }

  // Hanging curled wool fleeces on Nanasim pillars (#0,#1,#2,#5,#6,#7); upper hooks on #3 & #4 hold live hanging carcasses!
  if (s.pillars) {
    const activePillars = new Set([3, 4])
    for (const [i, p] of s.pillars.entries()) {
      if (activePillars.has(i)) continue
      const hook = m3([p[0], s.hookY, p[2]]).add(new THREE.Vector3(0, 0, 0.17))
      f.realistic.b.put(M.steel, G.box, xf(hook.clone(), [0.03, 0.03, 0.1]))
      const yaw = (hash(i) - 0.5) * 0.3
      const wool = (x: number, y: number, z: number, sx: number, sy: number, sz: number, rz = 0): void => {
        f.realistic.b.put(M.fleece, G.wool, xf(hook.clone().add(new THREE.Vector3(x, y, z)), [sx, sy, sz], [0, yaw, rz]))
      }
      wool(0, -0.05, 0.03, 0.16, 0.08, 0.07)
      wool(0, -0.26, 0.05, 0.19, 0.23, 0.078, (hash(i + 3) - 0.5) * 0.08)
      wool(-0.075, -0.43, 0.065, 0.12, 0.12, 0.062, 0.08)
      wool(0.08, -0.45, 0.065, 0.12, 0.13, 0.062, -0.08)
    }

    // --- Station 1: Tliyah VeHefsheit (hanging carcasses + animated flaying & jointing Kohanim) ---
    const p3 = s.pillars[3]!
    const p4 = s.pillars[4]!
    const upperHookY = p3[1] + 3.5
    const hook3 = m3([p3[0], upperHookY, p3[2]]).add(new THREE.Vector3(0, 0, 0.18))
    const hook4 = m3([p4[0], upperHookY, p4[2]]).add(new THREE.Vector3(0, 0, 0.18))
    const peelHide = buildHangingCarcass(c, hook3, f.realistic.g, true)!
    buildHangingCarcass(c, hook4, f.realistic.g, false)

    // Offset Flayer #1 SW of Pillar #3 so the SE camera sees BOTH hanging carcass and animated knife/fleece!
    const flayerPos = m3([p3[0] - 1.05, s.base, p3[2] + 1.35])
    const flayer = animatedKohen(c, { at: flayerPos, yaw: facing(flayerPos, hook3), baseLean: 0.12 }, f.realistic.g)
    flayer.rightGrip.add(makePropGroup(c, 'flay-knife', (b) => buildCurvedKnife(c, b)))

    // Offset Carcass-cutter #2 slightly east-north of Pillar #4 so the hanging carcass stays unobstructed.
    const cutter2Pos = m3([p4[0] + 1.38, s.base, p4[2] + 1.05])
    const cutter2 = animatedKohen(c, { at: cutter2Pos, yaw: facing(cutter2Pos, hook4), baseLean: 0.1 }, f.realistic.g)
    cutter2.rightGrip.add(makePropGroup(c, 'joint-knife', (b) => buildCurvedKnife(c, b)))

    // --- Station 2: Nituach & Hadachas HaKerevayim (workers on NORTH side facing south so SE camera is 100% unobstructed!) ---
    const t2 = s.tables![2]!
    const t3 = s.tables![3]!
    const t4 = s.tables![4]!
    const tTop = topOf(t3) * A

    // Display all 6 distinct Tamid 4:3 cuts cleanly on Table #2.
    TAMID_CUT_ORDER.forEach((kind, idx) => {
      const col = (idx % 3) - 1
      const row = Math.floor(idx / 3) - 0.5
      sculptedCut(c, f.realistic.b, kind, new THREE.Vector3(t2[0] * A + col * 0.28, tTop, t2[2] * A + row * 0.3), col * 0.22, false, 0.72)
    })

    // Dissection Kohen on NORTH side of Table #3 separating flank/foreleg cuts.
    const disPos = m3([t3[0], s.base, t3[2] - 1.55])
    const dissector = animatedKohen(c, { at: disPos, yaw: 0, baseLean: 0.22 }, f.realistic.g)
    dissector.rightGrip.add(makePropGroup(c, 'nituach-knife', (b) => buildCurvedKnife(c, b)))
    const slideCut = makePropGroup(c, 'sliding-cut', (b) => sculptedCut(c, b, 'flanks', new THREE.Vector3(), 0.2, false, 0.78))
    f.realistic.g.add(slideCut)
    f.extra.push(() => { slideCut.removeFromParent() })

    // Triple-rinsing Kohen on NORTH side of Table #4 dipping kerevayim into silver basin with streaming water.
    const washPos = m3([t4[0], s.base, t4[2] - 1.55])
    const washer = animatedKohen(c, { at: washPos, yaw: 0, baseLean: 0.24 }, f.realistic.g)
    const basinPos = new THREE.Vector3(t4[0] * A + 0.04, tTop, t4[2] * A + 0.04)
    f.realistic.b.put(M.silver, G.bowl, xf(basinPos, 1.55))
    f.realistic.b.put(M.water, G.disc, xf(basinPos.clone().add(new THREE.Vector3(0, 0.095, 0)), [0.165, 1, 0.165]))
    // Tilted silver ewer pouring animated rinse water stream into the basin.
    const ewerSpout = basinPos.clone().add(new THREE.Vector3(0.24, 0.28, -0.05))
    f.realistic.b.put(M.silver, G.cyl, xf(ewerSpout.clone().add(new THREE.Vector3(0.06, 0.02, 0)), [0.055, 0.18, 0.055], [0, 0, Math.PI / 2 - 0.48]))
    f.realistic.b.put(M.silver, G.cone, xf(ewerSpout.clone().add(new THREE.Vector3(0.01, -0.01, 0)), [0.022, 0.07, 0.022], [0, 0, Math.PI / 2 + 0.35]))
    const rinseCut = makePropGroup(c, 'rinse-kerevayim', (b) => {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU
        b.put(M.fat, G.ring, xf(new THREE.Vector3(Math.cos(a) * 0.028, 0.02, Math.sin(a) * 0.028), [0.036, 0.08, 0.036]))
      }
    })
    f.realistic.g.add(rinseCut)
    f.extra.push(() => { rinseCut.removeFromParent() })
    swarm(c, f.realistic.g, M.waterFoam, 16, (i, t, out) => {
      const u = fract(t * 2.0 + i / 16)
      out.set(lerp(ewerSpout.x, basinPos.x + 0.03, u), lerp(ewerSpout.y - 0.02, basinPos.y + 0.1, u * u), basinPos.z + (hash(i) - 0.5) * 0.02)
      return 0.013 * (1 - 0.2 * u)
    })

    // Northern Transfer Carrier walking along open Azarah lane (z = -30.5) and looping EAST of the altar (x = ax + 19.2).
    const transfer = walkingKohen(c, f.realistic.g, (b) => sculptedCut(c, b, 'breast_and_neck', new THREE.Vector3(), Math.PI / 2, false, 0.9))
    // To the foot of the eastern Kevesh he goes round the Duchan. In the third House the stream of Yechezkel 47 crosses the way to the southern
    // one, and he turns back before its open channel.
    const [turnX, endZ] = s.ramp.east ? [44.5, -8] : [s.ax + 19.2, s.era === 'bayis_shlishi' ? 13 : 48.5]
    const loopPts: THREE.Vector3[] = [
      m3([s.ax - 4, s.base, -30.5]),
      m3([turnX, s.base, -30.5]),
      m3([turnX, s.base, endZ]),
      m3([turnX, s.base, -30.5]),
    ]
    const segLens = loopPts.map((pt, i) => pt.distanceTo(loopPts[(i + 1) % loopPts.length]!))
    const totalLen = segLens.reduce((acc, v) => acc + v, 0)

    const pTmp = new THREE.Vector3()
    const nTmp = new THREE.Vector3()
    f.ticks.push((t) => {
      // Flayer #1 (7 s cycle): downward peeling stroke drawing wool hide smoothly downward.
      const fu = fract((t + 2.4) / 7.0)
      const peelDrop = smoothstep(fu, 0.08, 0.72) * (1 - smoothstep(fu, 0.88, 0.99))
      peelHide.position.set(0, -0.34 - peelDrop * 0.34, 0.02 + peelDrop * 0.04)
      peelHide.rotation.x = 0.12 + peelDrop * 0.32
      const seamY = hook3.y - 0.34 - peelDrop * 0.32
      flayer.setPose(
        new THREE.Vector3(hook3.x - 0.1, seamY + 0.03 * Math.sin(t * 7.5), hook3.z + 0.12),
        new THREE.Vector3(hook3.x + 0.04, seamY - 0.16, hook3.z + 0.17),
        peelDrop * 0.08,
      )

      // Cutter #2 (6 s cycle): rhythmic foreleg/head separation on Pillar #4.
      const cu = Math.sin(t * 2.1)
      cutter2.setPose(
        new THREE.Vector3(hook4.x + 0.08, hook4.y - 0.76 + cu * 0.07, hook4.z + 0.14),
        new THREE.Vector3(hook4.x - 0.04, hook4.y - 0.68, hook4.z + 0.12),
        0.06 + Math.max(0, cu) * 0.05,
      )

      // Dissector #3 (6.5 s cycle): jointing strokes and sliding separated flank cut onto ready side.
      const du = fract((t + 2.0) / 6.5)
      const chop = Math.sin(du * Math.PI * 6) * (du < 0.65 ? 0.045 : 0)
      const slide = smoothstep(du, 0.62, 0.88) * (1 - smoothstep(du, 0.92, 1.0))
      slideCut.position.set(t3[0] * A + lerp(-0.18, 0.24, slide), tTop, t3[2] * A + 0.06)
      dissector.setPose(
        new THREE.Vector3(t3[0] * A - 0.08 + chop, tTop + 0.1 + Math.abs(chop), t3[2] * A + 0.02),
        new THREE.Vector3(t3[0] * A + 0.06, tTop + 0.08, t3[2] * A + 0.08),
        0.04,
      )

      // Rinser #4 (5 s cycle): triple dipping / rinsing kerevayim ("sholosh pe'amim", Tamid 4:2).
      const dip3 = Math.sin(fract(t / 5.0) * Math.PI * 6)
      rinseCut.position.set(basinPos.x - 0.02, basinPos.y + 0.12 + dip3 * 0.045, basinPos.z)
      washer.setPose(
        new THREE.Vector3(basinPos.x - 0.08, basinPos.y + 0.14 + dip3 * 0.045, basinPos.z + 0.02),
        new THREE.Vector3(basinPos.x + 0.06, basinPos.y + 0.13 + dip3 * 0.045, basinPos.z - 0.02),
        0.05 + Math.max(0, -dip3) * 0.04,
      )

      // Northern transfer carrier along east side of altar.
      let d = fract(t / Math.max(38, totalLen / CALM_WALK)) * totalLen
      let seg = 0
      while (seg < segLens.length - 1 && d > segLens[seg]!) { d -= segLens[seg]!; seg++ }
      const a0 = loopPts[seg]!
      const a1 = loopPts[(seg + 1) % loopPts.length]!
      const uSeg = d / Math.max(segLens[seg]!, 1e-4)
      pTmp.lerpVectors(a0, a1, uSeg)
      nTmp.copy(a1).sub(a0)
      transfer.setTransform(pTmp, Math.atan2(nTmp.x, nTmp.z), t * 4.2, 0, seg < 2, 0)
    })
  } else if (s.era === 'bayis_rishon') {
    // First Temple (Divrei HaYamim II 4:6): rinsing in Solomon's ten bronze lavers (zero Nanasim hooks or marble tables!).
    const lav0 = s.lavers[0]!
    const boardTop = new THREE.Vector3(lav0[0] * A, (lav0[1] + 1.55) * A, lav0[2] * A)
    const peelR = buildBoardCarcass(c, boardTop, 0.1, f.realistic.g)
    const rishFlay = animatedKohen(c, { at: m3([lav0[0], lav0[1], lav0[2] - 1.55]), yaw: 0, baseLean: 0.2 }, f.realistic.g)
    rishFlay.rightGrip.add(makePropGroup(c, 'rish-knife', (b) => buildCurvedKnife(c, b)))
    const lav1 = s.lavers[1]!
    const washRTop = new THREE.Vector3(lav1[0] * A, (lav1[1] + 1.55) * A, lav1[2] * A)
    f.realistic.b.put(M.bronze, G.bowl, xf(washRTop, 1.5))
    f.realistic.b.put(M.water, G.disc, xf(washRTop.clone().add(new THREE.Vector3(0, 0.095, 0)), [0.16, 1, 0.16]))
    const rishWash = animatedKohen(c, { at: m3([lav1[0], lav1[1], lav1[2] - 1.55]), yaw: 0, baseLean: 0.2 }, f.realistic.g)
    f.ticks.push((t) => {
      const k = 0.5 + 0.5 * Math.sin(t * 1.3)
      peelR.position.set(0.14 + k * 0.08, 0.14 - k * 0.02, 0.12)
      rishFlay.setPose(boardTop.clone().add(new THREE.Vector3(-0.08 + k * 0.12, 0.18, 0.02)), boardTop.clone().add(new THREE.Vector3(0.1, 0.16, 0.06)), 0.04)
      const dip = Math.sin(t * 3.8) * 0.04
      rishWash.setPose(washRTop.clone().add(new THREE.Vector3(-0.07, 0.14 + dip, 0)), washRTop.clone().add(new THREE.Vector3(0.07, 0.14 + dip, 0)), 0.04)
    })
  } else {
    // Mishkan & Shiloh (Vayikra 1:6–9): waist-height cedar preparation board north of the copper altar (zero hooks or marble tables!).
    const boardPos: P3 = [s.ax - 0.8, s.base, -6.2]
    const bTop = m3([boardPos[0], boardPos[1] + 1.55, boardPos[2]])
    for (const b of [f.base.b, f.realistic.b]) {
      b.put(M.cedar, G.box, xf(m3([boardPos[0], boardPos[1] + 1.49, boardPos[2]]), [2.4 * A, 0.12 * A, 1.2 * A]))
      for (const dx of [-0.95, 0.95]) for (const dz of [-0.45, 0.45]) b.put(M.cedar, G.cyl, xf(m3([boardPos[0] + dx, boardPos[1] + 0.72, boardPos[2] + dz]), [0.05 * A, 1.44 * A, 0.05 * A]))
    }
    const peelT = buildBoardCarcass(c, bTop, 0.15, f.realistic.g)
    const tFlay = animatedKohen(c, { at: m3([boardPos[0] - 0.85, s.base, boardPos[2] - 1.55]), yaw: 0.2, baseLean: 0.2 }, f.realistic.g)
    tFlay.rightGrip.add(makePropGroup(c, 'tent-knife', (b) => buildCurvedKnife(c, b)))
    const tCut = animatedKohen(c, { at: m3([boardPos[0] + 0.95, s.base, boardPos[2] - 1.55]), yaw: -0.25, baseLean: 0.2 }, f.realistic.g)
    tCut.rightGrip.add(makePropGroup(c, 'tent-knife2', (b) => buildCurvedKnife(c, b)))
    const kTop = m3([s.lavers[0]![0], s.lavers[0]![1] + 1.55, s.lavers[0]![2]])
    const tWash = animatedKohen(c, { at: m3([s.lavers[0]![0], s.lavers[0]![1], s.lavers[0]![2] - 1.55]), yaw: 0, baseLean: 0.2 }, f.realistic.g)
    f.ticks.push((t) => {
      const k = 0.5 + 0.5 * Math.sin(t * 1.4)
      peelT.position.set(0.14 + k * 0.09, 0.14 - k * 0.02, 0.12)
      tFlay.setPose(bTop.clone().add(new THREE.Vector3(-0.14 + k * 0.12, 0.19, 0.02)), bTop.clone().add(new THREE.Vector3(0.06, 0.16, 0.08)), 0.04)
      tCut.setPose(bTop.clone().add(new THREE.Vector3(0.24, 0.17 + Math.sin(t * 3.1) * 0.04, 0.0)), bTop.clone().add(new THREE.Vector3(0.38, 0.15, 0.05)), 0.04)
      const dip = Math.sin(t * 3.6) * 0.04
      tWash.setPose(kTop.clone().add(new THREE.Vector3(-0.08, 0.14 + dip, 0)), kTop.clone().add(new THREE.Vector3(0.08, 0.14 + dip, 0)), 0.04)
    })
  }

  // --- Station 3: Melichah on the Kevesh table & lower western slope of the Kevesh (Tamid 4:3, Menachos 21a) ---
  if (s.keveshTable) {
    const t = m3([s.keveshTable[0], s.keveshTable[1] + 1.5, s.keveshTable[2]])
    salt(f.base.b, t.clone().add(new THREE.Vector3(0.35, 0, 0)), 16)
    sculptedCut(c, f.overlay.b, 'head_and_leg', t.clone().add(new THREE.Vector3(-0.26, 0, -0.14)), 0.25, true, 0.85)
    sculptedCut(c, f.overlay.b, 'flanks', t.clone().add(new THREE.Vector3(-0.24, 0, 0.16)), -0.2, true, 0.84)
    const stager = animatedKohen(c, { at: m3([s.keveshTable[0] - 1.6, s.base, s.keveshTable[2]]), yaw: Math.PI / 2, baseLean: 0.18 }, f.realistic.g)
    f.ticks.push((tSec) => {
      const sw = Math.sin(tSec * 1.9) * 0.1
      stager.setPose(t.clone().add(new THREE.Vector3(-0.18, 0.09, sw)), t.clone().add(new THREE.Vector3(-0.12, 0.1, -0.16)), 0.04)
    })
  } else if (s.stone) salt(f.base.b, m3(rampAt(s, 0.25, -s.ramp.halfW * 0.55 - 1.6)), 14)

  // Five distinct salted Tamid 4:3 portions resting on the lower western Kevesh slope (Tamid 4:3).
  for (let i = 0; i < 5; i++) {
    const p = rampAt(s, 0.12 + i * 0.085, -s.ramp.halfW * (s.stone ? 0.55 : 0.8))
    sculptedCut(c, f.overlay.b, TAMID_CUT_ORDER[i % TAMID_CUT_ORDER.length]!, m3([p[0], p[1] + 0.02, p[2]]), (hash(i + 20) - 0.5) * 0.6, true, 1.12)
  }

  // Animated Salting Kohen standing beside the lower western slope holding the limb at waist height while showering salt from a cedar-and-bronze trough (Menachos 21a).
  // The ramp of the tent is only wide enough for those who go up and down, so there he stands on the ground beside it.
  const saltSpot = m3(s.stone ? rampAt(s, 0.24, -s.ramp.halfW * 0.26) : [s.ax - s.ramp.halfW - 1.45, s.base, 9])
  const saltPile = m3(s.stone ? rampAt(s, 0.22, -s.ramp.halfW * 0.44) : [s.ax - s.ramp.halfW - 0.55, s.base, 9])
  // Dark cedar-and-bronze salt trough (Kli Melach) so glistening white Melach Sedomis pops against pale ramp stone.
  f.base.b.put(M.cedar, G.box, xf(saltPile.clone().add(new THREE.Vector3(0, 0.11, 0)), [0.46, 0.18, 0.34]))
  f.base.b.put(M.bronze, G.box, xf(saltPile.clone().add(new THREE.Vector3(0, 0.205, 0)), [0.49, 0.026, 0.37]))
  f.base.b.put(M.bronze, G.box, xf(saltPile.clone().add(new THREE.Vector3(0, 0.03, 0)), [0.48, 0.022, 0.36]))
  salt(f.base.b, saltPile.clone().add(new THREE.Vector3(0, 0.19, 0)), 22)

  const salterYaw = facing(saltSpot, saltPile)
  const salterFwd = new THREE.Vector3(Math.sin(salterYaw), 0, Math.cos(salterYaw))
  const salterSide = new THREE.Vector3(Math.cos(salterYaw), 0, -Math.sin(salterYaw))
  const salter = animatedKohen(c, { at: saltSpot, yaw: salterYaw, baseLean: 0.14, ...(s.stone ? { slope: groundOf(s) } : {}) }, f.realistic.g)
  const heldCutPos = saltSpot.clone().add(new THREE.Vector3(0, 0.94, 0)).addScaledVector(salterFwd, 0.36)
  const flippedCut = makePropGroup(c, 'salted-flip-cut', (b) => sculptedCut(c, b, 'forelegs', new THREE.Vector3(), 0, true, 0.9))
  f.realistic.g.add(flippedCut)
  f.extra.push(() => { flippedCut.removeFromParent() })
  const dipTarget = heldCutPos.clone().addScaledVector(salterSide, -0.22).add(new THREE.Vector3(0, -0.06, 0.06))
  f.ticks.push((t) => {
    const u = fract((t + 1.8) / 5.5)
    const dip = u < 0.28 ? Math.sin((u / 0.28) * Math.PI) : 0
    const shake = u >= 0.3 && u < 0.84 ? Math.sin(t * 14) * 0.075 : 0
    const flipAngle = smoothstep(u, 0.52, 0.68) * Math.PI
    flippedCut.position.copy(heldCutPos).add(new THREE.Vector3(0, 0.04 * Math.sin(smoothstep(u, 0.48, 0.72) * Math.PI), 0))
    flippedCut.rotation.set(0.08, salterYaw + 0.3, flipAngle)
    const handR = dip > 0.05
      ? dipTarget.clone().lerp(heldCutPos.clone().add(new THREE.Vector3(0, 0.22, 0)), 1 - dip)
      : heldCutPos.clone().addScaledVector(salterSide, shake).add(new THREE.Vector3(0, 0.22, 0))
    const handL = heldCutPos.clone().addScaledVector(salterSide, 0.08).add(new THREE.Vector3(0, -0.02, 0))
    salter.setPose(handR, handL, dip * 0.08)
  })
  swarm(c, f.realistic.g, M.salt, 32, (i, t, out) => {
    const u = fract((t + 1.8) / 5.5)
    if (u < 0.3 || u > 0.86) return 0
    const fallU = fract(t * 1.9 + i / 32)
    out.set(
      heldCutPos.x + (hash(i) - 0.5) * (0.09 + fallU * 0.16),
      heldCutPos.y + 0.22 - fallU * fallU * 0.26,
      heldCutPos.z + (hash(i + 13) - 0.5) * (0.09 + fallU * 0.16),
    )
    return 0.011 * (1 - 0.28 * fallU)
  }, G.icos, 1.0)

  // --- Station 4: Carrying limbs up the Kevesh & placing them on the Ma'arachah Gedolah (Tamid 4:3, 7:3; Zevachim 62b) ---
  const pyre = m3(s.pyre)
  riseStream(c, f.classroom.g, M.plume, pyre.clone().add(new THREE.Vector3(0, 0.2, 0)), { count: 10, height: 3.2, period: 6, size: 0.2, sway: 0.4 })
  const R = Math.min(s.pyreR * A * 0.5, 1.1)
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU
    const p = pyre.clone().add(new THREE.Vector3(Math.cos(a) * R * (0.35 + 0.4 * hash(i)), 0.1, Math.sin(a) * R * (0.35 + 0.4 * hash(i + 4))))
    f.overlay.b.put(M.coal, G.sphere, xf(p, [0.16, 0.06, 0.13]))
    sculptedCut(c, f.overlay.b, TAMID_CUT_ORDER[i % TAMID_CUT_ORDER.length]!, p.clone().add(new THREE.Vector3(0, 0.055, 0)), -a + Math.PI / 2, false, 0.78)
  }
  riseStream(c, f.overlay.g, M.smoke, pyre.clone().add(new THREE.Vector3(0, 0.3, 0)), { count: 12, height: 4, period: 7, size: 0.16, sway: 0.5 })
  riseStream(c, f.overlay.g, M.plume, pyre.clone().add(new THREE.Vector3(0, 0.3, 0)), { count: 8, height: 3, period: 5, size: 0.12, sway: 0.3 })

  // Small Rosh HaMizbeiach salt dish beside the pyre (Menachos 21b).
  // Beside the fire of the stone altars, toward the head of the Kevesh.
  const [pyreAcross, pyreAlong] = ontoRamp(s, s.pyre[0], s.pyre[2])
  const onTop = (across: number, along: number): THREE.Vector3 => { const [x, z] = offRamp(s, across, along); return m3([x, groundAt(s, x, z), z]) }
  const topSalt = s.stone ? onTop(pyreAcross - 2.4, pyreAlong + 3.2) : m3([s.ax + s.half + 1.0, s.base + 0.05, 1.6])
  salt(f.base.b, topSalt, 10)

  // Staggered Kevesh ramp limb carriers (realistic sculpted cuts + clean golden classroom bundle).
  // On the ramp of the tent the salted parts lie along its western edge, so both ways keep to the east of them.
  // From the foot of the eastern Kevesh the channel of the stream runs out at 2.6 amos from its middle, and they keep clear of it.
  const ascentLane = s.ramp.halfW * (s.ramp.east ? 0.34 : s.stone ? 0.42 : 0.62)
  const descentLane = -s.ramp.halfW * (s.ramp.east ? 0.34 : s.stone ? 0.42 : 0.12)
  const safeR = s.pyreR + 2.4
  const topEdge0 = Math.min(s.upperHalf - 1.2, pyreAlong + safeR)
  // On the stone altars he walks over the top to the edge of the fire. The fire fills the top of the altar of the tent, so there he stops
  // near the head of its ramp, so far below that also his forward foot stays on it, throws from there, and crosses the ramp to go down.
  const rampTop = s.stone ? 1 : 0.88
  const topEdge = s.stone ? onTop(pyreAcross + (s.era === 'bayis_rishon' ? 2.4 : 0.6), topEdge0) : m3(rampAt(s, rampTop, ascentLane))
  const [landX, landZ] = offRamp(s, pyreAcross, pyreAlong + 0.15 / A)
  const landAt = new THREE.Vector3(landX * A, pyre.y + (s.stone ? 0.95 : 0.65), landZ * A)
  const rampLen = Math.hypot(s.ramp.zFoot - s.ramp.zHead, s.ramp.yHead - s.ramp.yFoot)
  const rampPitch = Math.atan2(s.ramp.yHead - s.ramp.yFoot, s.ramp.zFoot - s.ramp.zHead)

  // The way of a carrier in one round (0 to 1): up on the right, over the top to the fire, the throw, back, down on the left, and across the
  // foot. `clock` gives each part its time in seconds, and more to a long way, so that he never goes faster than a calm walk.
  const footR = m3(rampAt(s, 0.0, ascentLane))
  const headR = m3(rampAt(s, rampTop, ascentLane))
  const headL = m3(rampAt(s, rampTop, descentLane))
  const footL = m3(rampAt(s, 0.0, descentLane))
  const parts: readonly (readonly [from: number, to: number, way: number])[] = [
    [0, 0.30, footR.distanceTo(headR)], [0.30, 0.40, headR.distanceTo(topEdge)], [0.40, 0.48, 0], [0.48, 0.59, topEdge.distanceTo(headL)],
    [0.59, 0.90, headL.distanceTo(footL)], [0.90, 1, footL.distanceTo(footR)],
  ]
  const clock: number[] = [0]
  for (const [from, to, way] of parts) clock.push(clock.at(-1)! + Math.max((to - from) * 22, way / CALM_WALK))
  const round = clock.at(-1)!
  /** How far on he is in his round, `t` seconds after its start. */
  const roundAt = (t: number): number => {
    const now = fract(t / round) * round
    const k = Math.max(0, clock.findIndex((end) => now < end) - 1)
    const [from, to] = parts[k]!
    return lerp(from, to, (now - clock[k]!) / (clock[k + 1]! - clock[k]!))
  }
  /** The time of the throw of the limb: 0.44 of the round. */
  const throwAt = (clock[2]! + clock[3]!) / 2

  // Between the ends of a part he keeps to the ground, which bends at the foot and at the head of the ramp.
  const ground = groundOf(s)
  /** `before`: how many seconds into the scene he throws his limb. */
  const makeCarrier = (kind: CutKind, before: number, into: THREE.Group, isClassroom: boolean): void => {
    const walker = walkingKohen(c, into, (b) => {
      if (isClassroom) b.put(M.gold, G.box, xf(new THREE.Vector3(), [0.22, 0.08, 0.16]))
      else sculptedCut(c, b, kind, new THREE.Vector3(), 0.25, true, 0.85)
    }, ground)
    const tossed = makePropGroup(c, `tossed-${kind}`, (b) => {
      if (isClassroom) b.put(M.gold, G.box, xf(new THREE.Vector3(), [0.22, 0.08, 0.16]))
      else sculptedCut(c, b, kind, new THREE.Vector3(), 0.25, true, 1.08)
    })
    tossed.visible = false
    into.add(tossed)
    f.extra.push(() => { tossed.removeFromParent() })

    const launchPt = new THREE.Vector3()
    const pos = new THREE.Vector3()
    const dir = new THREE.Vector3()
    const SPARK_START = 0.45
    const SPARK_END = 0.56

    f.ticks.push((t) => {
      const u = roundAt(t + throwAt - before)
      let yaw = Math.PI
      let grade = 0
      let holding = true
      let toss = 0
      let showTossed = false

      if (u < 0.30) {
        // Ascend right (east) lane of the Kevesh (Zevachim 62b).
        const k = u / 0.30
        pos.lerpVectors(footR, headR, k)
        dir.copy(headR).sub(footR)
        yaw = Math.atan2(dir.x, dir.z)
        grade = -rampPitch * 0.3
      } else if (u < 0.40) {
        // Cross altar top to the edge of the Great Pyre. In the tents this is the head of the ramp itself, so he only turns to the fire.
        const k = (u - 0.30) / 0.10
        pos.lerpVectors(headR, topEdge, k)
        dir.copy(s.stone ? topEdge : landAt).sub(headR)
        yaw = Math.atan2(dir.x, dir.z)
      } else if (u < 0.48) {
        // Pause before the fire and extend/release the limb onto the burning Ma'arachah!
        pos.copy(topEdge)
        yaw = facing(pos, landAt)
        const k = (u - 0.40) / 0.08
        if (k < 0.45) {
          toss = smoothstep(k, 0, 0.45)
        } else {
          holding = false
          toss = 1 - smoothstep(k, 0.45, 1)
          const flyU = clamp((k - 0.45) / 0.55, 0, 1)
          launchPt.copy(topEdge).add(new THREE.Vector3(Math.sin(yaw) * 0.54, 1.13, Math.cos(yaw) * 0.54))
          tossed.position.lerpVectors(launchPt, landAt, flyU)
          tossed.position.y += 0.34 * 4 * flyU * (1 - flyU)
          tossed.rotation.set(flyU * 0.4, yaw, flyU * 0.25)
          showTossed = true
        }
      } else if (u < 0.59) {
        // Limb settles onto the glowing coals while Kohen walks empty-handed to left lane.
        holding = false
        showTossed = true
        tossed.position.copy(landAt)
        tossed.rotation.set(0.1, yaw, 0)
        const k = (u - 0.48) / 0.11
        pos.lerpVectors(topEdge, headL, k)
        dir.copy(headL).sub(topEdge)
        yaw = Math.atan2(dir.x, dir.z)
      } else if (u < 0.90) {
        // Descend left (west) lane of the Kevesh empty-handed.
        holding = false
        const k = (u - 0.59) / 0.31
        pos.lerpVectors(headL, footL, k)
        dir.copy(footL).sub(headL)
        yaw = Math.atan2(dir.x, dir.z)
        grade = rampPitch * 0.25
      } else {
        // Return across foot of ramp to collect next salted limb.
        holding = false
        const k = (u - 0.90) / 0.10
        pos.lerpVectors(footL, footR, k)
        dir.copy(footR).sub(footL)
        yaw = Math.atan2(dir.x, dir.z)
      }
      tossed.visible = showTossed
      pos.y = ground(pos.x, pos.z)
      walker.setTransform(pos, yaw, t * (rampLen > 5 ? 4.4 : 3.2), grade, holding, toss)
    })

    // Fresh golden ember sparks bursting where each placed limb hits the coals.
    if (!isClassroom) {
      swarm(c, into, M.spark, 16, (i, t, out) => {
        const u = roundAt(t + throwAt - before)
        if (u < SPARK_START || u > SPARK_END) return 0
        const k = (u - SPARK_START) / (SPARK_END - SPARK_START)
        const a = hash(i * 19 + before) * TAU
        const sp = 0.22 + 0.5 * hash(i + 7)
        out.set(landAt.x + Math.cos(a) * sp * k, landAt.y + 0.08 + k * (0.65 + hash(i + 3) * 0.55) - k * k * 0.28, landAt.z + Math.sin(a) * sp * k)
        return 0.018 * (1 - k * 0.85)
      }, G.icos, 1.0)
    }
  }

  // Two staggered Realistic ramp carriers (offset so at t = 0 one is placing a limb directly on the fire!).
  makeCarrier('head_and_leg', 0, f.realistic.g, false)
  makeCarrier('flanks', 11, f.realistic.g, false)
  // One clean Classroom bundle carrier.
  makeCarrier('forelegs', 0, f.classroom.g, true)

  // Altar-top Ma'arachah tender holding a forged three-pronged bronze Tzinora pitchfork (Tamid 2:1; Vayikra 1:8, 1:12).
  const tenderAcross = Math.max(1.6 - s.upperHalf, pyreAcross - safeR), tenderAlong = Math.min(s.upperHalf - 1.4, pyreAlong + 2.6)
  // He does not tread on the Tapuach, the heap of ashes in the middle of the altar.
  const offHeap = Math.hypot(tenderAcross, tenderAlong) < 3.6 ? 1.9 : 0
  const tenderPos = s.stone ? onTop(tenderAcross + offHeap, tenderAlong + offHeap) : m3([s.ax + s.half + 1.5, s.base, 0.3])
  const tenderYaw = facing(tenderPos, pyre)
  const tender = animatedKohen(c, { at: tenderPos, yaw: tenderYaw, baseLean: 0.14 }, f.realistic.g)
  tender.rightGrip.add(makePropGroup(c, 'tzinora', (b) => buildTzinora(c, b)))
  const tSide = new THREE.Vector3(Math.cos(tenderYaw), 0, -Math.sin(tenderYaw))
  const tFwd = new THREE.Vector3(Math.sin(tenderYaw), 0, Math.cos(tenderYaw))
  f.ticks.push((t) => {
    const stroke = Math.sin(t * 1.9) * 0.11
    const baseR = tenderPos.clone().add(new THREE.Vector3(0, 1.08, 0)).addScaledVector(tFwd, 0.26 + stroke).addScaledVector(tSide, -0.1)
    const baseL = tenderPos.clone().add(new THREE.Vector3(0, 1.14, 0)).addScaledVector(tFwd, 0.48 + stroke).addScaledVector(tSide, 0.05)
    tender.setPose(baseR, baseL, 0.08 + stroke * 0.5)
  })
}

/** What is seen east of the altar: the loaves in their baskets on or beside a table, and the Tenufah with or without the bread. */
interface TodahPlan { bread: boolean; wave: boolean }

function buildTodah(c: Ctx, plan: TodahPlan = { bread: true, wave: true }): void {
  const { s, f, M, G } = c
  // The Tenufah is in the east (Menachos 5:6; Rambam, Ma'aseh HaKorbanos 9:6), on the free floor of the court of the Kohanim.
  const o = m3(s.east)
  // Thirty thin matzah loaves in three kinds, and ten puffed loaves of chametz: ten of each kind (Menachos 7:1). One of each kind is
  // taken as the Terumah for the Kohen, so nine of each stay in its basket.
  const kinds = [
    { mat: M.matzahRing, geo: G.loafRing, size: 1, name: 'challos' },
    { mat: M.matzah, geo: G.cyl, size: 0, name: 'rekikin' },
    { mat: M.matzahSoaked, geo: G.cyl, size: 0, name: 'revuchah' },
    { mat: M.chametz, geo: G.sphere, size: 0, name: 'chametz' },
  ] as const
  /** For tests: the loaves that are built, by kind, in the baskets and apart from them. */
  const loaves = { baskets: { challos: 0, rekikin: 0, revuchah: 0, chametz: 0 }, apart: { challos: 0, rekikin: 0, revuchah: 0, chametz: 0 } }
  // The baskets stand a little larger than life, so that the pile of nine loaves in each is seen from the stage camera.
  const BS = 1.35
  // At the Tenufah they stand behind the Kohen, and before the slaughter beside the table with the four loaves.
  const [bx, bz] = !plan.wave ? [0.3, 0.72] : s.ramp.east ? [-1.95, -0.1] : [-0.55, -0.42]
  const baskets = plan.bread ? kinds.map((k, i) => ({ k, at: o.clone().add(new THREE.Vector3(bx + (i % 2) * 0.74, 0, bz + Math.floor(i / 2) * 0.74)) })) : []
  const loaf = (k: (typeof kinds)[number], p: THREE.Vector3, n: number): THREE.Matrix4 => {
    if (k.name === 'challos') return xf(p, 1, [0, n, 0])
    if (k.name === 'rekikin') return xf(p, [0.1, 0.004, 0.1], [0, n, 0.04])
    if (k.name === 'revuchah') return xf(p, [0.095, 0.011, 0.095], [0, n, 0])
    return xf(p, [0.07, 0.042, 0.07], [0, n, 0])
  }
  const loafGeo = (k: (typeof kinds)[number]): THREE.BufferGeometry => (k.name === 'challos' ? G.loafRing : k.name === 'chametz' ? G.sphere : G.cyl)
  for (const { k, at } of baskets) {
    f.base.b.put(M.wicker, G.basket, xf(at, BS))
    // Nine loaves, heaped so that they stand above the rim (0.36 m): the thin ones fan out and lean on it, the thick ones are stacked.
    const rim = 0.265 * BS
    const pile = (x: number, y: number, z: number, mat: THREE.Material, geo: THREE.BufferGeometry, scale: P3, rot: P3): void => {
      f.base.b.put(mat, geo, xf(at.clone().add(new THREE.Vector3(x, y, z)), scale, rot))
      loaves.baskets[k.name]++
    }
    if (k.name === 'rekikin' || k.name === 'revuchah') {
      const r = k.name === 'rekikin' ? 0.1 * BS : 0.095 * BS
      const th = k.name === 'rekikin' ? 0.004 : 0.011
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + 0.3
        // Each leans outward with its lower edge on the rim, so its upper edge shows above the basket.
        const tilt = 0.95 + 0.1 * hash(i + 4)
        pile(Math.sin(a) * (0.245 * BS - r * Math.cos(tilt)), rim + r * Math.sin(tilt) - 0.02, Math.cos(a) * (0.245 * BS - r * Math.cos(tilt)), k.mat, G.cyl, [r, th, r], [tilt, a, 0])
      }
      for (let i = 0; i < 2; i++) pile((i - 0.5) * 0.06, rim + 0.04 + i * 0.012, (i - 0.5) * 0.04, k.mat, G.cyl, [r * 0.95, th, r * 0.95], [0, i * 1.1, 0.03])
    } else if (k.name === 'challos') {
      // Rings of bread stacked in two tiers of three, one of two, and a crown.
      const tiers = [3, 3, 2, 1]
      let n = 0
      tiers.forEach((count, t) => {
        for (let j = 0; j < count; j++, n++) {
          const a = (j / count) * TAU + t * 0.7
          const rr = count === 1 ? 0 : 0.085 * BS
          pile(Math.cos(a) * rr, 0.06 + t * 0.074 * BS, Math.sin(a) * rr, k.mat, G.loafRing, [1.3 * BS * 0.75, 1.3 * BS * 0.75, 1.3 * BS * 0.75], [0, a + n, 0])
        }
      })
    } else {
      // Puffed loaves of chametz, heaped in a dome above the rim: five, then three, and one at the top.
      const tiers = [5, 3, 1]
      let n = 0
      tiers.forEach((count, t) => {
        for (let j = 0; j < count; j++, n++) {
          const a = (j / count) * TAU + t * 0.8
          const rr = count === 1 ? 0 : (0.125 - t * 0.04) * BS
          pile(Math.cos(a) * rr, 0.24 + t * 0.085 * BS, Math.sin(a) * rr, k.mat, G.sphere, [0.084 * BS, 0.058 * BS, 0.084 * BS], [0, a, 0])
        }
      })
    }
  }
  f.root.userData.loaves = loaves
  /** One loaf of each kind, set at the corners of a plate `hx` by `hz` (half sizes) that lies at `p`. */
  const fourLoaves = (b: Bake, p: THREE.Vector3, hx: number, hz: number): void => kinds.forEach((k, i) => {
    const place = p.clone().add(new THREE.Vector3((i % 2 ? 1 : -1) * hx, 0.03 + (k.name === 'rekikin' ? 0 : 0.01), (i < 2 ? -1 : 1) * hz))
    b.put(k.mat, loafGeo(k), loaf(k, place, i * 1.3))
    loaves.apart[k.name]++
  })
  if (!plan.wave) {
    // Before the slaughter the four loaves of the Terumah lie ready on a silver plate on a table.
    f.base.b.put(M.cedar, G.box, xf(o.clone().add(new THREE.Vector3(0, 0.72, 0)), [1.1, 0.07, 0.7]))
    for (const dx of [-0.48, 0.48]) for (const dz of [-0.28, 0.28]) f.base.b.put(M.cedar, G.box, xf(o.clone().add(new THREE.Vector3(dx, 0.36, dz)), [0.06, 0.72, 0.06]))
    const plate = o.clone().add(new THREE.Vector3(0, 0.765, 0))
    f.base.b.put(M.silver, G.cyl, xf(plate, [0.24, 0.014, 0.24]))
    fourLoaves(f.base.b, plate, 0.1, 0.1)
    f.classroom.b.put(M.glow, G.ring, xf(plate.clone().add(new THREE.Vector3(0, 0.02, 0)), [0.3, 0.3, 0.3]))
    return
  }
  // The owner and the Kohen wave the fats with the breast and the thigh, and in the Todah the four loaves with them: forward and back,
  // up and down. Vayikra 7:30; Menachos 5:6; Rambam, Ma'aseh HaKorbanos 9:6-7.
  const centre = o.clone().add(new THREE.Vector3(-0.2, 0, s.ramp.east ? 0.36 : -1.8))
  const owner = centre.clone().add(new THREE.Vector3(0, 0, -0.46))
  const kohen = centre.clone().add(new THREE.Vector3(0, 0, 0.46))
  const trayHome = centre.clone().add(new THREE.Vector3(0, 1.08, 0))
  const trayBake = new Bake()
  trayBake.put(M.silver, G.cyl, xf(new THREE.Vector3(0, 0, 0), [0.36, 0.012, 0.23]))
  if (plan.bread) fourLoaves(trayBake, new THREE.Vector3(), 0.215, 0.105)
  // Classroom: a clean golden bundle for each part. Realistic: the cuts as they are, with the Emurim.
  const goldBake = new Bake()
  goldBake.put(M.gold, G.box, xf(new THREE.Vector3(-0.1, 0.04, 0), [0.14, 0.05, 0.1]))
  goldBake.put(M.gold, G.cyl, xf(new THREE.Vector3(0.09, 0.05, 0.02), [0.035, 0.1, 0.035], [0, 0, Math.PI / 2]))
  goldBake.put(M.gold, G.sphere, xf(new THREE.Vector3(0.0, 0.05, -0.07), [0.06, 0.04, 0.045]))
  const cutBake = new Bake()
  cutBake.put(M.flesh, G.sphere, xf(new THREE.Vector3(-0.1, 0.05, 0), [0.085, 0.03, 0.06]))
  for (let i = 0; i < 4; i++) cutBake.put(M.fat, G.box, xf(new THREE.Vector3(-0.1 + (i - 1.5) * 0.04, 0.074, 0), [0.006, 0.004, 0.055]))
  cutBake.put(M.flesh, G.cone, xf(new THREE.Vector3(0.09, 0.05, 0.02), [0.04, 0.18, 0.04], [0, 0, -Math.PI / 2]))
  cutBake.put(M.fat, G.sphere, xf(new THREE.Vector3(0.18, 0.05, 0.02), 0.026))
  for (let i = 0; i < 3; i++) cutBake.put(i === 1 ? M.flesh : M.fat, G.sphere, xf(new THREE.Vector3(-0.02 + i * 0.04, 0.045, -0.07 + (i % 2) * 0.03), [0.035, 0.025, 0.03], [0, i, 0]))
  // One rig for each layer, so that the tray moves in all of them together.
  const rigs = [[f.base.g, trayBake], [f.classroom.g, goldBake], [f.realistic.g, cutBake]] as const
  const rigGroups = rigs.map(([into, bake]) => {
    const rig = new THREE.Group()
    rig.name = 'tenufah'
    bake.flush(rig, f.owned, 'tenufah')
    rig.position.copy(trayHome)
    into.add(rig)
    return rig
  })
  // The arms that hold the tray follow it. Both men hold its two ends: the hands of the owner are at the tray, and the hands of the Kohen
  // are beneath the hands of the owner (Menachos 61b; Rambam, Ma'aseh HaKorbanos 9:6). `shoulder` and `grip` are in the frame of the man.
  interface TrayArm { upper: THREE.Mesh; fore: THREE.Mesh; hand: THREE.Mesh; sx: -1 | 1; man: THREE.Vector3; yaw: number; shoulder: THREE.Vector3; grip: THREE.Vector3; palm: THREE.Vector3 }
  const arms: TrayArm[] = []
  for (const [p, isKohen] of [[owner, false], [kohen, true]] as const) {
    const yaw = facing(p, centre)
    const man = person(c, { at: p, yaw, kohen: isKohen, noArms: true }, f.crew.g)
    man.pose.rightPalm = man.pose.leftPalm = 'up'
    const armCloth = isKohen ? M.robe : c.s.era === 'bayis_shlishi' ? M.suit : M.tunic
    for (const sx of [-1, 1] as const) {
      const mk = (part: string, mat: THREE.Material, geo: THREE.BufferGeometry): THREE.Mesh => {
        const m = new THREE.Mesh(geo, mat)
        m.name = `tenufah:${isKohen ? 'kohen' : 'owner'}:${part}`
        m.matrixAutoUpdate = false
        man.group.add(m)
        man.body.add(m)
        return m
      }
      arms.push({
        palm: sx < 0 ? man.pose.right : man.pose.left,
        upper: mk('upper', armCloth, G.cyl), fore: mk('fore', armCloth, G.cyl), hand: mk('hand', M.skin, G.sphere), sx, man: p, yaw,
        shoulder: new THREE.Vector3(sx * 0.2, 1.36, 0),
        // From the tray: the owner holds it from below at its ends, and the Kohen has his hands under those hands.
        grip: new THREE.Vector3(sx * 0.31, isKohen ? -0.082 : -0.034, isKohen ? 0 : -0.02),
      })
    }
  }
  f.extra.push(() => { for (const a of arms) { a.upper.removeFromParent(); a.fore.removeFromParent(); a.hand.removeFromParent() } })
  const wave = (t: number): void => {
    // Holachah and Hava'ah (forward and back), then Ha'ala'ah and Horadah (up and down). Menachos 5:6.
    const u = (t % 9) / 9
    const fwd = u < 0.25 ? smoothstep(u, 0, 0.25) : u < 0.5 ? 1 - smoothstep(u, 0.25, 0.5) : 0
    const up = u < 0.5 ? 0 : u < 0.75 ? smoothstep(u, 0.5, 0.75) : 1 - smoothstep(u, 0.75, 1)
    const at = new THREE.Vector3(trayHome.x + fwd * 0.18, trayHome.y + up * 0.2, trayHome.z)
    for (const g of rigGroups) g.position.copy(at)
    for (const arm of arms) {
      const target = at.clone().sub(arm.man).applyAxisAngle(_u, -arm.yaw).add(arm.grip)
      const elbow = elbowOf(arm.shoulder, target, arm.sx)
      arm.palm.copy(target)
      arm.upper.matrix.copy(between(arm.shoulder, elbow, 0.052))
      arm.fore.matrix.copy(between(elbow, target, 0.044))
      arm.hand.matrix.copy(xf(target, [0.055, 0.024, 0.05]))
    }
  }
  wave(0)
  f.ticks.push(wave)
}

/**
 * The Kohanim eat the meat of the Chatas and of the Asham in the Azarah, on the day of the slaughter and in the night until midnight
 * (Vayikra 6:19, 7:6; Zevachim 5:3, 5:5). They stand: no one sits in the Azarah except a king of the House of David (Yoma 25a).
 */
function buildEating(c: Ctx): void {
  const { s, f, M, G } = c
  const o = m3(s.east)
  const at = (x: number, y: number, z: number): THREE.Vector3 => o.clone().add(new THREE.Vector3(x, y, z))
  const TOP = 0.92
  f.base.b.put(M.cedar, G.box, xf(at(0, TOP - 0.035, 0), [1.7, 0.07, 0.7]))
  for (const dx of [-0.76, 0.76]) for (const dz of [-0.27, 0.27]) f.base.b.put(M.cedar, G.box, xf(at(dx, (TOP - 0.07) / 2, dz), [0.07, TOP - 0.07, 0.07]))
  // Silver dishes: the meat, roasted and cooked, and beside it bread and salt.
  const dish = (x: number, z: number, r: number): THREE.Vector3 => {
    f.base.b.put(M.silver, G.pan, xf(at(x, TOP, z), [r / 0.18, 1, r / 0.18]))
    return at(x, TOP + 0.02, z)
  }
  for (const [i, [x, z]] of ([[-0.42, 0.0], [0.42, 0.0], [0, 0.03]] as const).entries()) {
    const p = dish(x, z, i === 2 ? 0.2 : 0.17)
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + i
      const r = k === 0 ? 0 : 0.075
      f.base.b.put(k % 2 ? M.flesh : M.fleshRich, G.sphere, xf(p.clone().add(new THREE.Vector3(Math.cos(a) * r, 0.018 + (k === 0 ? 0.022 : 0), Math.sin(a) * r)), [0.045, 0.024, 0.036], [0, a, 0.1]))
    }
  }
  for (const [x, z] of [[-0.68, 0.16], [0.68, 0.16]] as const) f.base.b.put(M.matzah, G.cyl, xf(at(x, TOP + 0.006, z), [0.1, 0.006, 0.1]))
  f.base.b.put(M.silver, G.bowl, xf(at(0.2, TOP, 0.24), 0.5))
  f.base.b.put(M.salt, G.sphere, xf(at(0.2, TOP + 0.03, 0.24), [0.04, 0.012, 0.04]))
  // Four Kohanim stand about the table, and its southern side is open to the viewer. Two eat, and two have a piece in the hand.
  const eaters = [
    { at: at(-0.4, 0, -0.62), yaw: 0, dish: at(-0.42, TOP + 0.06, -0.06), phase: 0 },
    { at: at(1.12, 0, 0.0), yaw: -Math.PI / 2, dish: at(0.5, TOP + 0.06, 0.0), phase: 0.5 },
    { at: at(0.4, 0, -0.62), yaw: 0, dish: at(0.06, TOP + 0.08, -0.08), phase: 0.25 },
    { at: at(-1.12, 0, 0.0), yaw: Math.PI / 2, dish: at(-0.5, TOP + 0.06, 0.0), phase: 0.75 },
  ] as const
  for (const e of eaters) {
    const rig = animatedKohen(c, { at: e.at, yaw: e.yaw, baseLean: 0.06 }, f.crew.g)
    rig.rightGrip.add(makePropGroup(c, 'piece', (b) => {
      b.put(M.fleshRich, G.sphere, xf(new THREE.Vector3(0, 0.012, 0.045), [0.022, 0.016, 0.03]))
    }))
    const inFrame = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).applyAxisAngle(_u, e.yaw).add(e.at)
    // The palm stays below the chin, so the fingertips reach the lips and never cover the eyes.
    const mouth = inFrame(-0.03, 1.405, 0.235)
    const low = inFrame(-0.13, 1.1, 0.3)
    const left = inFrame(0.2, TOP + 0.05, 0.3)
    const hand = new THREE.Vector3()
    f.ticks.push((t) => {
      const u = fract(t / 9 + e.phase)
      // From the dish to the mouth, a calm pause, and back to rest before him.
      if (u < 0.2) hand.lerpVectors(low, e.dish, smoothstep(u, 0, 0.2))
      else if (u < 0.45) hand.lerpVectors(e.dish, mouth, smoothstep(u, 0.2, 0.45))
      else if (u < 0.6) hand.copy(mouth)
      else hand.lerpVectors(mouth, low, smoothstep(u, 0.6, 0.85))
      rig.setPose(hand, left, 0.05 * (smoothstep(u, 0, 0.2) - smoothstep(u, 0.2, 0.45)))
    })
  }
  // Classroom: the place where it is eaten is within the court.
  f.classroom.b.put(M.glow, G.ring, xf(at(0, 0.02, -0.1), [1.75, 1.2, 1.35]))
  f.classroom.b.put(M.glowSoft, G.disc, xf(at(0, 0.015, -0.1), [1.7, 1, 1.3]))
}

/** The rest of the blood of the inner Chatas is poured at the western Yesod (Vayikra 4:7; Zevachim 5:1), in both views. */
function buildShirayimWest(c: Ctx): void {
  const { s, f, M, G } = c
  shirayimPour(c, 'west', f.crew.g)
  const [x, y, z] = westPour(s)
  const w = s.stone ? 5 : 2.4
  f.classroom.b.put(M.glowSoft, G.quad, xf(m3([x, y + 0.03, z]), [0.7 * A, w * A, 1], [-Math.PI / 2, 0, 0]))
  f.classroom.b.put(M.glow, G.ring, xf(m3([x, y + 0.04, z]), [0.38 * A, 0.38 * A, 0.38 * A]))
}

function buildMenachos(c: Ctx): void {
  const { s, f, M, G } = c
  // Hagashah: the Kohen brings the Kli Shareis to the south-western corner, opposite the edge of the horn.
  const [sx, sz] = SIGN.SW
  const corner = m3([s.ax + sx * s.yesodHalf, s.base, sz * s.yesodHalf])
  const stand = corner.clone().add(new THREE.Vector3(sx * 0.95, 0, sz * 0.95))
  const yaw = facing(stand, corner)
  const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
  const pan = stand.clone().add(fwd.clone().multiplyScalar(0.46)).add(new THREE.Vector3(0, 1.08, 0))
  const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw))
  // The Levonah is heaped on one side of the pan and the flour with much oil is on the other, so that nothing but flour and oil comes up in
  // the Kometz: a grain of Levonah in his hand makes it unfit. Menachos 1:2; Rambam, Ma'aseh HaKorbanos 13:12-14.
  const levonahAt = pan.clone().addScaledVector(fwd, 0.1).addScaledVector(right, -0.03).add(new THREE.Vector3(0, 0.052, 0))
  const scoopAt = pan.clone().addScaledVector(fwd, -0.05).addScaledVector(right, 0.05).add(new THREE.Vector3(0, 0.06, 0))
  const dish = makePropGroup(c, 'kli-shareis', (b) => {
    b.put(M.silver, G.pan, xf(pan, 1.0))
    b.put(M.flour, G.sphere, xf(pan.clone().add(new THREE.Vector3(0, 0.03, 0)), [0.135, 0.03, 0.135]))
    // The oil lies where he scoops.
    b.put(M.oil, G.ring, xf(scoopAt.clone().setY(pan.y + 0.05), [0.055, 0.08, 0.055]))
    b.put(M.oil, G.disc, xf(scoopAt.clone().setY(pan.y + 0.056), [0.05, 1, 0.05]))
  })
  const levonah = makePropGroup(c, 'levonah', (b) => {
    for (let i = 0; i < 12; i++) {
      const a = hash(i) * TAU
      const r = 0.034 * Math.sqrt(hash(i + 20))
      b.put(M.levonah, G.icos, xf(levonahAt.clone().add(new THREE.Vector3(Math.cos(a) * r, 0.012 * (1 - r / 0.034), Math.sin(a) * r)), [0.013, 0.011, 0.013], [a, a * 3, 0]))
    }
  })
  f.crew.g.add(dish, levonah)
  // The left hand holds the pan from beneath and the right hand takes the Kometz: the Avodah is done with the right hand (Zevachim 2:1).
  const rig = animatedKohen(c, { at: stand, yaw, baseLean: 0.05 }, f.crew.g)
  const kometz = new THREE.Mesh(G.sphere, M.flour)
  kometz.name = `${f.id}:kometz`
  // In the hollow of the hand, under the three fingers that are bent over the palm. Menachos 11a.
  kometz.position.set(0, -0.022, 0.0)
  kometz.scale.set(0.034, 0.02, 0.038)
  rig.rightGrip.add(kometz)
  f.extra.push(() => { kometz.removeFromParent() })
  const under = pan.clone().add(new THREE.Vector3(0, -0.022, 0)).addScaledVector(right, -0.05).addScaledVector(fwd, 0.0)
  const ready = pan.clone().addScaledVector(right, 0.2).addScaledVector(fwd, -0.12).add(new THREE.Vector3(0, 0.14, 0))
  const lifted = scoopAt.clone().addScaledVector(right, 0.05).add(new THREE.Vector3(0, 0.26, 0))
  const hand = new THREE.Vector3()
  f.ticks.push((t) => {
    const u = fract(t / 9 + 0.5)
    if (u < 0.2) hand.lerpVectors(ready, scoopAt, smoothstep(u, 0.02, 0.2))
    else if (u < 0.45) hand.lerpVectors(scoopAt, lifted, smoothstep(u, 0.24, 0.45))
    else if (u < 0.85) hand.copy(lifted)
    else hand.lerpVectors(lifted, ready, smoothstep(u, 0.87, 1))
    // He strikes it level with the thumb and the little finger, and then it is brought away: it never goes back to the pan.
    kometz.visible = u > 0.2 && u < 0.86
    rig.setPose(hand, under, 0)
  })
  // Classroom: the Kometz, the Levonah on its own side, and the mark of the Hagashah at the corner of the Yesod.
  f.classroom.b.put(M.glow, G.ring, xf(pan.clone().add(new THREE.Vector3(0, 0.045, 0)), [0.2, 0.2, 0.2]))
  f.classroom.b.put(M.glow, G.ring, xf(levonahAt.clone().add(new THREE.Vector3(0, 0.004, 0)), [0.05, 0.05, 0.05]))
  const yesodCornerFloor = m3([s.ax + sx * s.yesodHalf, s.base + 0.032, sz * s.yesodHalf])
  f.classroom.b.put(M.glow, G.ring, xf(yesodCornerFloor.clone().add(new THREE.Vector3(sx * 0.26, 0, sz * 0.26)), [0.28 * A, 1, 0.28 * A]))
  f.classroom.b.put(M.glow, G.cone, xf(yesodCornerFloor.clone().add(new THREE.Vector3(sx * 0.26, 0.34, sz * 0.26)), [0.065, 0.18, 0.065], [Math.PI, 0, 0]))
  // The remnant rests in a banded silver vessel on a turned cedar-and-bronze pedestal beside him.
  const vessel = stand.clone().add(new THREE.Vector3(sx * 0.9, 0, 0.0))
  f.base.b.put(M.cedar, G.cyl, xf(vessel.clone().add(new THREE.Vector3(0, 0.04, 0)), [0.25, 0.08, 0.25]))
  f.base.b.put(M.bronze, G.ring, xf(vessel.clone().add(new THREE.Vector3(0, 0.08, 0)), [0.21, 0.2, 0.21]))
  f.base.b.put(M.cedar, G.cyl, xf(vessel.clone().add(new THREE.Vector3(0, 0.33, 0)), [0.16, 0.5, 0.16]))
  for (const bandY of [0.2, 0.42]) f.base.b.put(M.bronze, G.ring, xf(vessel.clone().add(new THREE.Vector3(0, bandY, 0)), [0.168, 0.16, 0.168]))
  f.base.b.put(M.cedar, G.cyl, xf(vessel.clone().add(new THREE.Vector3(0, 0.59, 0)), [0.23, 0.055, 0.23]))
  f.base.b.put(M.silver, G.ring, xf(vessel.clone().add(new THREE.Vector3(0, 0.62, 0)), [0.18, 0.2, 0.18]))
  f.realistic.b.put(M.silver, G.cyl, xf(vessel.clone().add(new THREE.Vector3(0, 0.675, 0)), [0.175, 0.11, 0.175]))
  f.realistic.b.put(M.bronze, G.ring, xf(vessel.clone().add(new THREE.Vector3(0, 0.72, 0)), [0.18, 0.16, 0.18]))
  f.realistic.b.put(M.silver, G.dome, xf(vessel.clone().add(new THREE.Vector3(0, 0.725, 0)), [0.182, 0.11, 0.182]))
  f.realistic.b.put(M.gold, G.sphere, xf(vessel.clone().add(new THREE.Vector3(0, 0.84, 0)), [0.025, 0.022, 0.025]))
  for (const hs of [-1, 1]) f.realistic.b.put(M.silver, G.ring, xf(vessel.clone().add(new THREE.Vector3(hs * 0.19, 0.68, 0)), [0.036, 0.35, 0.026], [0, 0, Math.PI / 2]))
  f.classroom.b.put(M.silver, G.cyl, xf(vessel.clone().add(new THREE.Vector3(0, 0.675, 0)), [0.175, 0.11, 0.175]))
  f.classroom.b.put(M.bronze, G.ring, xf(vessel.clone().add(new THREE.Vector3(0, 0.72, 0)), [0.18, 0.16, 0.18]))
  f.classroom.b.put(M.flour, G.sphere, xf(vessel.clone().add(new THREE.Vector3(0, 0.735, 0)), [0.145, 0.048, 0.145]))
  // Realistic: a golden curl of smoke goes up from the pyre.
  const pyre = m3(s.pyre)
  riseStream(c, f.realistic.g, M.plume, pyre.clone().add(new THREE.Vector3(0, 0.15, 0)), { count: 10, height: 3.4, period: 5, size: 0.12, sway: 0.45 })
  riseStream(c, f.realistic.g, M.smoke, pyre.clone().add(new THREE.Vector3(0.1, 0.2, 0)), { count: 8, height: 3.8, period: 6.5, size: 0.14, sway: 0.35 })
}

function buildHaof(c: Ctx): void {
  const { s, f, M, G } = c
  /**
   * A turtledove or a young pigeon of 0.27 m from beak to tail (2.5 times the size of the first model), which looks to +Z: a plump body with a
   * breast, a small head and a beak, the folded wings with their tips crossed over a fanned tail, and pink feet. It hangs at the height of
   * `korban_dove_sculpt`, whose feet are on y = 0.
   */
  const dove = (b: Bake): void => {
    const at = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y + 0.09, z)
    // Tapered body curving smoothly from rounded breast to slender tail base.
    b.put(M.dove, G.sphere, xf(at(0, 0.023, -0.004), [0.053, 0.044, 0.096], [-0.08, 0, 0]))
    b.put(M.dove, G.sphere, xf(at(0, 0.0385, 0.057), [0.041, 0.042, 0.044], [0.08, 0, 0]))
    // Slender neck bridge into small rounded head and crisp tapered beak.
    b.put(M.dove, G.cyl, xf(at(0, 0.071, 0.09), [0.0265, 0.052, 0.0285], [0.35, 0, 0]))
    b.put(M.dove, G.sphere, xf(at(0, 0.102, 0.106), [0.029, 0.028, 0.034]))
    b.put(M.bronze, G.cone, xf(at(0, 0.098, 0.148), [0.007, 0.028, 0.007], [Math.PI / 2 + 0.08, 0, 0]))
    for (const sx of [-1, 1]) {
      b.put(M.doveEye, G.sphere, xf(at(sx * 0.022, 0.108, 0.12), 0.0055))
      // Layered folded wings hugging the flanks and tapering backward into crossed primaries.
      b.put(M.doveWing, G.sphere, xf(at(sx * 0.045, 0.036, -0.016), [0.012, 0.034, 0.09], [-0.14, -sx * 0.08, sx * 0.18]))
      b.put(M.doveWing, G.cone, xf(at(sx * 0.028, 0.016, -0.105), [0.016, 0.082, 0.01], [-Math.PI / 2 - 0.18, sx * 0.18, 0]))
      b.put(M.bronze, G.cyl, xf(at(sx * 0.0225, -0.055, -0.0037), [0.0038, 0.07, 0.0038]))
    }
    // Gently fanned layered tail feathers extending back past the primary tips.
    for (const a of [-0.26, -0.13, 0, 0.13, 0.26]) b.put(M.dove, G.cone, xf(at(Math.sin(a) * 0.038, 0.008, -0.165), [0.016, 0.098, 0.0045], [-Math.PI / 2 - 0.15, a, 0]))
  }
  // Olas HaOf: above the red line, at the south-eastern corner, from the Sovev. Chatas HaOf: below, at the south-western corner, from the floor.
  // The Kohen holds the bird and does the Melikah with one hand, the right (Zevachim 64b and Rashi there): the wings between two fingers,
  // the legs between two fingers, and the neck stretched over the thumb. The left hand rests at his side.
  /** The palm, in the frame of the bird. It lies against the right flank and leans in under the body, beside the legs. */
  const PALM: P3 = [-0.07, 0.072, 0.014]
  /** The middle of the body lies this far above the feet. */
  const BODY_Y = 0.112
  /** `yaw`: how far the bird looks to the left of the man who holds it. `at`: the middle of its body, in the world. */
  const kohenWithBird = (stand: THREE.Vector3, manYaw: number, at: THREE.Vector3, yaw: number, sculptAside?: THREE.Vector3): void => {
    // The frame of the bird, in the frame of the man.
    const place = new THREE.Matrix4().makeRotationY(yaw)
      .setPosition(at.clone().sub(stand).applyAxisAngle(_u, -manYaw).add(new THREE.Vector3(0, -BODY_Y, 0)))
    const inHand = (p: P3): THREE.Vector3 => new THREE.Vector3(...p).applyMatrix4(place)
    const drawHand = (b: Bake, wrist: THREE.Vector3): void => {
      const finger = (r: number, ...points: readonly P3[]): void => {
        for (let i = 0; i + 1 < points.length; i++) b.put(M.skin, G.cyl, between(inHand(points[i]!), inHand(points[i + 1]!), r))
        for (const p of points) b.put(M.skin, G.sphere, xf(inHand(p), r * 1.03))
      }
      b.put(M.skin, G.sphere, xf(inHand(PALM), [0.04, 0.0165, 0.043], [0, yaw, -0.45]))
      b.put(M.skin, G.cyl, between(wrist, inHand([PALM[0] - 0.006, PALM[1] - 0.002, PALM[2] - 0.022]), 0.0165))
      b.put(M.skin, G.sphere, xf(wrist, 0.027))
      // The fingers lie 1 to 2 mm from `korban_dove_sculpt`, so that it is held fast and no breath of it goes through them.
      // The index and the middle finger bear the breast and close over the far wing.
      finger(0.0088, [-0.05, 0.056, 0.048], [-0.014, 0.0645, 0.049], [0.016, 0.063, 0.049], [0.0385, 0.0785, 0.047], [0.0545, 0.094, 0.043], [0.068, 0.12, 0.034])
      finger(0.009, [-0.05, 0.053, 0.03], [-0.014, 0.06, 0.029], [0.016, 0.0565, 0.029], [0.0425, 0.0675, 0.027], [0.061, 0.0865, 0.024], [0.072, 0.117, 0.015])
      // Both legs are held fast between the ring finger before them and the little finger behind them.
      finger(0.0085, [-0.05, 0.052, 0.0107], [-0.028, 0.047, 0.0107], [0.028, 0.047, 0.0107], [0.044, 0.055, 0.0107], [0.043, 0.0693, 0.0087])
      finger(0.0078, [-0.05, 0.051, -0.0153], [-0.028, 0.045, -0.0173], [0.028, 0.045, -0.0173], [0.043, 0.052, -0.0173], [0.0325, 0.068, -0.0173])
      // The thumb lies along the breast to the throat, and the neck is stretched over it.
      finger(0.0095, [-0.08, 0.06, 0.046], [-0.07, 0.078, 0.07], [-0.0365, 0.0985, 0.084], [-0.017, 0.109, 0.1073], [0, 0.1157, 0.1126], [0.011, 0.121, 0.114])
    }
    // The arm reaches for the palm, from behind it.
    const handR = inHand(PALM).add(new THREE.Vector3(0, 0.006, 0.03)).applyAxisAngle(_u, manYaw).add(stand)
    const man = person(c, { at: stand, yaw: manYaw, kohen: true, handR, ownHandR: true, carry: (b, _hands, wrist) => drawHand(b, wrist), ...(sculptAside ? { sculptAside } : {}) }, f.crew.g)
    const bird = makePropGroup(c, 'bird', dove)
    place.decompose(bird.position, bird.quaternion, bird.scale)
    man.group.add(bird)
    c.beasts?.bird?.(bird)
  }
  const se = s.stone
    ? m3([s.ax + s.upperHalf + 0.42, s.sovevY as number, s.upperHalf - 0.82])
    : m3(walkAt(s, 'SE'))
  const seYawW = s.stone ? -Math.PI / 2 + 0.96 : -Math.PI / 2
  const seFwd = new THREE.Vector3(Math.sin(seYawW), 0, Math.cos(seYawW))
  const seSide = new THREE.Vector3(Math.cos(seYawW), 0, -Math.sin(seYawW))
  // On the ledge of the stone altars the wall is beside him: the hand stays outside its face, near the corner.
  const seBird = s.stone ? se.clone().add(new THREE.Vector3(-0.025, 1.392, 0.44)) : se.clone().addScaledVector(seFwd, 0.37).addScaledVector(seSide, -0.06).add(new THREE.Vector3(0, 1.432, 0))
  // There the bird looks along the wall, and elsewhere away from his body, so that its tail is clear of him.
  // On the ledge the hem of a sculpt needs 8 cm more between him and the wall.
  kohenWithBird(se, seYawW, seBird, s.stone ? 0.42 : -0.5, s.stone ? new THREE.Vector3(0.16 * A, 0, 0) : undefined)
  const lowHaof = !s.stone
  const lowY = (s.lowBand[0] + s.lowBand[1]) / 2
  // On the 3-amah bronze altar of Mishkan/Shiloh, stand back west of the Karkov overhang and aim below both the
  // Karkov ledge (y = 1.50..1.62a) and bronze carrying stave (y = 1.20..1.36a), north of the mounting ring (z ≈ 2.2a).
  const swAlong = lowHaof ? 1.15 : 0.4
  const swHitY = lowHaof ? s.base + 0.50 : lowY + 0.3
  const sw = lowHaof ? m3([s.ax - s.yesodHalf - 3.65, s.base, s.half - swAlong]) : m3(throwerAt(s, 'SW', 1.7))
  const swFace = m3([s.ax - s.half, lowHaof ? swHitY : lowY, s.half - swAlong])
  const swYaw = facing(sw, swFace)
  const swFwd = new THREE.Vector3(Math.sin(swYaw), 0, Math.cos(swYaw))
  const swSide = new THREE.Vector3(Math.cos(swYaw), 0, -Math.sin(swYaw))
  const swHand = sw.clone().addScaledVector(swFwd, 0.42).addScaledVector(swSide, -0.06).add(new THREE.Vector3(0, lowHaof ? 1.15 : 1.36, 0))
  kohenWithBird(sw, swYaw, swHand.clone().add(new THREE.Vector3(0, 0.052, 0)), 0)
  // Classroom: crisp thin outline frames (no matte yellow slab) on the SE upper and SW lower walls, and marker at Beis HaDeshen.
  const upperY = (s.sovevY ?? s.topY - 2) + 1.4
  const seWall = s.stone ? m3([s.ax + s.upperHalf + 0.02, upperY, s.upperHalf - 1.0]) : m3([s.ax + s.half + 0.02, s.topY - 0.6, s.half - 0.4])
  frame(c, f.classroom.b, onWall(seWall, 'E', 2.0 * A, 2.2 * A), 2.0, 2.2, true)
  frame(c, f.classroom.b, lowerWall(s, 'SW', 'x', 1.4, lowY, 2.4, s.lowBand[1] - s.lowBand[0]), 2.4, s.lowBand[1] - s.lowBand[0], true)
  const ash = m3(s.ashes)
  f.classroom.b.put(M.glow, G.ring, xf(ash.clone().add(new THREE.Vector3(0, 0.04, 0)), [1.9 * A, 1.9 * A, 1.9 * A]))
  f.classroom.b.put(M.glowSoft, G.disc, xf(ash.clone().add(new THREE.Vector3(0, 0.03, 0)), [1.8 * A, 1, 1.8 * A]))
  holesAndArrow(c, f.classroom.b, true)
  // Realistic: the blood that runs down the south-eastern upper wall, and the sprinkled lower wall of the south-west, as splatters with
  // drips that end inside the face of the wall and never hang below its lower edge.
  const upperBottom = s.stone ? (s.sovevY as number) + 0.18 : Math.max(s.base + 0.3, s.topY - 2.8)
  const upperH = Math.min(3.2, (s.stone ? s.topY : s.topY - 0.2) - upperBottom - 0.3)
  const wallHalf = s.stone ? s.upperHalf : s.half
  const upperW = Math.min(2.2, upperH * 0.95 + 0.4, wallHalf * 0.8)
  const seX = seWall.x / A
  const seZ = wallHalf - upperW / 2 - 0.1
  f.overlay.b.put(M.splat, G.splat[0]!, onWall(m3([seX, upperBottom + upperH / 2, seZ]), 'E', upperW * A, upperH * A))
  f.overlay.b.put(M.splat, G.splat[2]!, onWall(m3([seX, upperBottom + upperH * 0.37, seZ - upperW * 0.66]), 'E', upperW * 0.62 * A, upperH * 0.74 * A))
  const lowBottom = s.lowBand[0] + 0.08
  const lowHt = Math.max(0.5, Math.min(s.lowBand[1] - s.lowBand[0] - 0.16, 3.2))
  // The blood of a bird is little: a thin spurt from its neck.
  throwBlood(c, f.realistic.g, {
    from: swHand.clone().addScaledVector(swFwd, 0.075).add(new THREE.Vector3(0, lowHaof ? 0.04 : 0.1, 0)),
    rise: lowHaof ? 0.035 : 0.24, period: 1.5, lasts: 0.5, size: lowHaof ? 0.0075 : 0.009,
    lay: roundCorner(s, 'SW', 'x', swAlong, swHitY),
    out: new THREE.Vector3(-1, 0, 0),
    film: 0.12,
    run: lowHaof ? 0.18 : Math.min(0.3, (lowY + 0.3 - s.lowBand[0]) * A - 0.04),
  })
  wallSplat(c, f.overlay.b, 'SW', 'x', lowHt * 0.5, lowBottom, lowHt * 0.95, lowHt, 1)
  wallSplat(c, f.overlay.b, 'SW', 'x', lowHt * 0.95 + 0.55, lowBottom, lowHt * 0.7, lowHt * 0.75, 2)
  if (s.holes) shitinDrain(c, f.overlay.g, f.overlay.b, swPour(s), s.holes, 0.18 * A)
  // Beis HaDeshen: a heap of ash and, beside it, the crop with its feathers, which are cast to the east of the altar.
  f.realistic.b.put(M.ash, G.sphere, xf(ash.clone().add(new THREE.Vector3(0, 0.02, 0)), [0.9 * A, 0.5 * A, 0.8 * A]))
  f.realistic.b.put(M.ash, G.sphere, xf(ash.clone().add(new THREE.Vector3(0.12, 0.1, 0.05)), [0.45 * A, 0.35 * A, 0.4 * A]))
  f.realistic.b.put(M.flesh, G.sphere, xf(ash.clone().add(new THREE.Vector3(0.6 * A * 1.6, 0.025, 0.2)), [0.035, 0.022, 0.03]))
  for (let i = 0; i < 16; i++) {
    const a = hash(i + 40) * TAU
    const r = 0.5 + hash(i + 70) * 1.1
    f.realistic.b.put(M.feather, G.quad, xf(ash.clone().add(new THREE.Vector3(Math.cos(a) * r * A * 1.4 + 0.5, 0.012 + hash(i) * 0.012, Math.sin(a) * r * A * 1.2)), [0.014, 0.045, 1], [-Math.PI / 2, a, 0]))
  }
}

// ---------------------------------------------------------------------------
// The stage
// ---------------------------------------------------------------------------

const BUILDERS: Readonly<Record<KorbanosFeatureId, (c: Ctx) => void>> = {
  semichah: (c) => buildSemichah(c), zerikah: buildZerikah, karnos: buildKarnos, pnimis: buildPnimis, pnimis_yk: buildPnimis, devir_yk: buildDevir,
  hefsheit: buildHefsheit, todah: (c) => buildTodah(c), menachos: buildMenachos, haof: buildHaof,
  asham: buildAsham, bechor_maaser: buildBechorMaaser,
  semichah_ewe: (c) => buildSemichah(c, { animal: 'ewe', place: 'north' }),
  semichah_elders: (c) => buildSemichah(c, { animal: 'bull', place: 'north', elders: true }),
  semichah_kalim: (c) => buildSemichah(c, { animal: 'ewe', place: 'east' }),
  todah_loaves: (c) => buildTodah(c, { bread: true, wave: false }),
  tenufah: (c) => buildTodah(c, { bread: false, wave: true }),
  eating: buildEating, shirayim_west: buildShirayimWest,
}
const STAGE_FEATURE: Readonly<Record<KorbanStageKind, KorbanosFeatureId>> = {
  korban_olah_semichah: 'semichah', korban_olah_zerikah: 'zerikah', korban_chatas_karnos: 'karnos', korban_chatas_pnimis: 'pnimis',
  korban_hefsheit_tables: 'hefsheit', korban_shelamim_todah: 'todah', korban_menachos: 'menachos', korban_haof: 'haof',
  korban_asham: 'asham', korban_bechor_maaser: 'bechor_maaser',
}
/** Stages of the single Korbanos that show something else than the scene of their kind in the round of ten. */
const SINGLE_STAGE_FEATURES: Partial<Record<string, readonly KorbanosFeatureId[]>> = {
  chatas_1_shechitah: ['semichah_ewe'],
  chatas_3_eating: ['eating'],
  pnimis_1_shechitah: ['semichah_elders'],
  pnimis_3_burning: ['shirayim_west'],
  asham_3_eating: ['eating'],
  shelamim_1_shechitah: ['semichah_kalim'],
  shelamim_3_tenufah_eating: ['tenufah'],
  todah_1_shechitah: ['semichah_kalim', 'todah_loaves'],
}

/**
 * What the rites of the Tamid and of Yom Kippur add in the realistic view: the blood that is thrown or sprinkled at the places of
 * the Mishnah. The classroom view shows none of it.
 */
function overlaysFor(sequenceId: 'tamid' | 'yom_kippur', stage: string): readonly KorbanosFeatureId[] {
  if (sequenceId === 'tamid') {
    if (stage === 'daily_morning_tamid_slaughter') return ['zerikah']
    if (stage === 'daily_afternoon_tamid_menorah') return ['zerikah', 'hefsheit']
    if (stage === 'daily_morning_ketores_eivarim') return ['hefsheit']
    return []
  }
  if (stage === 'hazaos_par') return ['devir_yk']
  if (stage === 'hazaos_sair') return ['pnimis_yk']
  return []
}

export function buildKorbanosStage(materials: MaterialLibrary, beasts: KorbanBeasts | null = null): KorbanosStage {
  const group = new THREE.Group()
  group.name = 'Seder HaKorbanos'
  group.visible = false
  const M = makeMats(materials)
  const G = makeGeos()
  let era: TempleEraId | null = null
  let eastKevesh = false
  let site: Site | null = null
  const built = new Map<KorbanosFeatureId, Feature>()
  const visible = new Map<KorbanosFeatureId, 'stage' | 'overlay'>()
  let clock = 0

  const ensure = (id: KorbanosFeatureId): Feature => {
    let f = built.get(id)
    if (!f && site) {
      f = newFeature(id)
      BUILDERS[id]({ s: site, M, G, f, beasts, yk: id === 'pnimis_yk' || id === 'devir_yk' })
      finish(f)
      f.root.visible = false
      group.add(f.root)
      built.set(id, f)
    }
    return f!
  }
  const clear = (): void => {
    // First the caller: the detailed sculpts on the animals share the geometries of the asset library, which must not be freed here.
    beasts?.onClear?.()
    for (const f of built.values()) disposeFeature(f)
    built.clear()
    visible.clear()
  }

  return {
    group,
    shown: () => [...visible].map(([id, mode]) => ({ id, mode })),
    apply(state, nextEra, realism) {
      const want = new Map<KorbanosFeatureId, 'stage' | 'overlay'>()
      if (state.active && isKorbanSequenceId(state.sequenceId) && state.korbanStage && isKorbanStageKind(state.korbanStage)) {
        const stage = getSequenceForEra(state.sequenceId, nextEra).stages[state.stageIndex]?.id ?? ''
        for (const id of SINGLE_STAGE_FEATURES[stage] ?? [STAGE_FEATURE[state.korbanStage]]) want.set(id, 'stage')
      } else if (state.active && realism === 'realistic' && (state.sequenceId === 'tamid' || state.sequenceId === 'yom_kippur')) {
        const stage = getSequenceForEra(state.sequenceId, nextEra).stages[state.stageIndex]?.id ?? ''
        for (const id of overlaysFor(state.sequenceId, stage)) want.set(id, 'overlay')
      }
      if (want.size && nextEra !== era) {
        clear()
        era = nextEra
        site = siteFor(nextEra, eastKevesh)
      }
      for (const f of built.values()) f.root.visible = false
      visible.clear()
      for (const [id, mode] of want) {
        const f = ensure(id)
        f.root.visible = true
        const stage = mode === 'stage'
        f.base.g.visible = stage
        f.crew.g.visible = stage
        f.classroom.g.visible = stage && realism === 'classroom'
        f.overlay.g.visible = realism === 'realistic'
        f.realistic.g.visible = stage && realism === 'realistic'
        visible.set(id, mode)
        for (const tick of f.ticks) tick(clock)
      }
      group.visible = want.size > 0
    },
    setKeveshDirection(dir) {
      if ((dir === 'east') === eastKevesh) return
      eastKevesh = dir === 'east'
      // Only the third House has this reading. What was built for the other side goes away, and `apply` builds it anew.
      if (era === 'bayis_shlishi') { clear(); era = null }
    },
    strokes(t) {
      for (const id of visible.keys()) {
        const strokes = id === 'pnimis' ? SEVEN : id === 'pnimis_yk' || id === 'devir_yk' ? ONE_AND_SEVEN : null
        if (strokes) return strokesAt({ beasts }, strokes, t)
      }
      return null
    },
    update(t) {
      clock = t
      for (const id of visible.keys()) for (const tick of built.get(id)!.ticks) tick(t)
    },
    dispose() {
      clear()
      group.removeFromParent()
      for (const g of Object.values(G)) { if (Array.isArray(g)) for (const x of g) x.dispose(); else g.dispose() }
      for (const m of M.owned) m.dispose()
      for (const t of M.textures) t.dispose()
    },
  }
}
