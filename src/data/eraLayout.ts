/**
 * The ids and the measures of the seven sanctuaries, without their words. The scene needs these before its first frame. The
 * words, the camera films and the matching of places between eras are in `eras.ts`, which re-exports all of this.
 */

import { FLYTHROUGH_SECONDS, MIZBEACH_HAOLAH } from './dimensions'

export type TempleEraId =
  | 'mishkan'
  | 'shiloh'
  | 'givon'
  | 'bayis_rishon'
  | 'bayis_sheni_ezra'
  | 'bayis_sheni'
  | 'bayis_shlishi'

/** The seven ids in the order of the eras. */
export const TEMPLE_ERA_IDS: readonly TempleEraId[] = ['mishkan', 'shiloh', 'givon', 'bayis_rishon', 'bayis_sheni_ezra', 'bayis_sheni', 'bayis_shlishi']

/** Length of the film of each era, in seconds. */
export const ERA_FILM_SECONDS: Readonly<Record<TempleEraId, number>> = {
  mishkan: 45,
  shiloh: 45,
  givon: 45,
  bayis_rishon: 55,
  bayis_sheni_ezra: 55,
  bayis_sheni: 65,
  bayis_shlishi: FLYTHROUGH_SECONDS,
}

// ---------------------------------------------------------------------------
// Shared layout. One table feeds both the 3D builder and the camera poses.
// ---------------------------------------------------------------------------

// Common display datum, independent of the historical site and floor elevation.
const sacredPoint = [-124, 0, 0] as const
const tentPlan = {
  courtyard: { x0: -139, x1: -39, z0: -25, z1: 25 },
  tent: { x0: -129, x1: -99, halfWidth: 5, height: 10 },
  parochesX: -119,
  altar: [-59, 0, 0],
  // Rashi to Shemos 30:18 places it south of the axis. The offset is illustrative.
  kiyor: [-80, 0, 3.8],
  // Western half of the Kodesh, 2½ amos clear from either side wall to the outer edge (Yoma 33b, Menachos 99a).
  vesselsX: -112,
  vesselsZ: 1.5,
  menorahZ: 1.5,
  shulchanZ: -2,
  incenseX: -110,
} as const

const mishkanPlan = { ...tentPlan, aron: sacredPoint } as const

// Use the later court measurements as a scale reference for the early reconstruction.
/**
 * Middos 3:6 as Bartenura explains it, measured eastward (downward) from the Ulam. Counted from the Azarah, the wide steps
 * (rovadim) are the fourth (3 amos), the seventh (3) and the twelfth (4), and the other nine are one amah each: 19 amos.
 * Shared by both Second Temple models and their walk surfaces.
 */
export const SECOND_TEMPLE_TREADS = [4, 1, 1, 1, 1, 3, 1, 1, 3, 1, 1, 1] as const
/** Rambam (Beis HaBechirah 6:4; Commentary to Middos 3:6): twelve uniform 1-amah treads (12 amos). */
export const SECOND_TEMPLE_TREADS_EVEN = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] as const
/** Tosefos Yom Tov & Tiferes Yisrael (Middos 3:6): four flights of two 1-amah treads + landing (3, 3, 3, 4 = 21 amos). */
export const SECOND_TEMPLE_TREADS_FOUR_FLIGHTS = [4, 1, 1, 3, 1, 1, 3, 1, 1, 3, 1, 1] as const
/** R' Yehudah (Middos 3:6): four flights with a 5-amah top landing (3, 3, 3, 5 = 22 amos, filling Bein HaUlam LaMizbeach). */
export const SECOND_TEMPLE_TREADS_R_YEHUDAH = [5, 1, 1, 3, 1, 1, 3, 1, 1, 3, 1, 1] as const
export type UlamRovadinReading = 'stair_landings' | 'rambam_wall_bands' | 'tyt_four_flights' | 'r_yehudah_five'
export function secondTempleUlamTreads(reading: UlamRovadinReading = 'stair_landings'): readonly number[] {
  if (reading === 'rambam_wall_bands') return SECOND_TEMPLE_TREADS_EVEN
  if (reading === 'tyt_four_flights') return SECOND_TEMPLE_TREADS_FOUR_FLIGHTS
  if (reading === 'r_yehudah_five') return SECOND_TEMPLE_TREADS_R_YEHUDAH
  return SECOND_TEMPLE_TREADS
}
/** Women's gallery of the Second Temple Ezras Nashim (Middos 2:5): four unroofed 40-amah corner chambers, 7 deep, 12 above the court. */
export const SECOND_TEMPLE_GALLERY = { corner: 40, deep: 7, rise: 12 } as const
/** Front of the Second Temple Ulam flight (`ulamFlights(front = -51, base = 16)` in `templeEras.ts`). */
const SECOND_TEMPLE_ULAM_FRONT = -51
const SECOND_TEMPLE_ULAM_BASE = 16
/**
 * Walking surface of the Second Temple Ulam stair at x in amos, or null off the flight. It matches `ulamFlights()`:
 * twelve treads eastward from x = -51, the top tread at base + 6 and each next ½ amah lower.
 */
export function secondTempleUlamTopAt(x: number, reading: UlamRovadinReading = 'stair_landings'): number | null {
  let west = SECOND_TEMPLE_ULAM_FRONT
  for (const [i, depth] of secondTempleUlamTreads(reading).entries()) {
    const east = west + depth
    if (x >= west && x <= east) return SECOND_TEMPLE_ULAM_BASE + (12 - i) * 0.5
    west = east
  }
  return null
}
// I Melachim 8:8. The hanging veil lies just west of the one-amah partition.
export const RISHON_VEIL_X = -114.85

// Middos 1:6, pre-Herodian corner chambers. Footprints are illustrative.
export const EZRA_MOKED_ROOMS = [
  [-89, -83, -74.5, -69.5, 's'], [-77, -71, -74.5, -69.5, 's'],
  [-89, -83, -65.5, -60.5, 'n'], [-77, -71, -65.5, -60.5, 'n'],
] as const

// The open well turns east for seven more treads before the vault can safely start.
export const MOKED_TURN = {
  holes: [[-88.8, -86.2, -79, -71.75], [-86.2, -86.2 + 7 * 0.55, -79, -76.4]],
  landing: 12.45, soffit: 17.8, openTreads: 7,
} as const

const secondTempleLevels = { chel: 0, nashim: 6, yisrael: 13.5, kohanim: 16, ulam: 22 } as const
const secondTemplePlan = {
  levels: secondTempleLevels,
  stone: [sacredPoint[0], secondTempleLevels.ulam + 0.08 + 3 / 24, 0],
  azarah: { x0: -162, x1: 25, halfWidth: 67.5 },
  nashim: { x0: 28, x1: 163, halfWidth: 67.5 },
  altar: [-13, secondTempleLevels.kohanim, 0],
  // Keep the Rambam's 53-tefach hearth and five-tefach horns at their original scale.
  altarTopY: secondTempleLevels.kohanim + (MIZBEACH_HAOLAH.topY - MIZBEACH_HAOLAH.position[1]),
  kiyor: [-35, 16, 16.5],
  heichalEast: -51,
  menorahZ: 6.5,
  shulchanZ: -7,
} as const

/**
 * The second Aron of the camp (Yerushalmi Shekalim 6:1), shared by its model and its walk blocker. The Yerushalmi gives no stand, size or
 * place for it: every number here is illustrative. `bier` and `chest` are half length, half width and height. `poles` are half length,
 * offset from the axis, height above the bier and radius.
 */
export const SECOND_ARON = { at: [-12, 0.04, -19], bier: [1.26, 0.82, 0.48], chest: [0.96, 0.58, 1.22], poles: [2.4, 0.68, 0.34, 0.06] } as const

export const ERA_LAYOUT = {
  sacredPoint,
  mishkan: mishkanPlan,
  shiloh: {
    ...mishkanPlan,
    doorpostX: mishkanPlan.tent.x1,
    courtyardWallHeight: 5,
  },
  givon: tentPlan,
  bayis_rishon: {
    dais: { x: 17, z: -37, half: 2.5, height: 3 },
    shade: { x: 11, z: -59 },
    goldWork: { x: -91, z: 9.1 },
    innerCourt: { x0: -162, x1: 25, z0: -67.5, z1: 67.5 },
    outerCourt: { x0: -205, x1: 85, z0: -105, z1: 105 },
    house: { x0: -140, x1: -68, halfWidth: 16, height: 30 },
    altar: [-13, 0, 0],
    sea: [-38, 0, 46],
    // Menachos 98b–99a. Outer rows leave 2½ amos clear to the ±10 walls (Menorah span 2, Shulchan width 1).
    rowsX: [-111, -108, -105, -102, -99],
    rowsZ: [2.3, 6.5],
    shulchanRowsZ: [-3.05, -7],
    vesselsX: -103.5,
    vesselsZ: 4.4,
    menorahZ: 4.4,
    shulchanZ: -5,
    incenseX: -96,
    pillarX: -55.5,
  },
  bayis_sheni_ezra: {
    ...secondTemplePlan,
    house: { x0: -140, x1: secondTemplePlan.heichalEast, halfWidth: 30, height: 60 },
    parochesX: -114,
  },
  bayis_sheni: {
    ...secondTemplePlan,
    // How far each long wall stands from the axis in the Rambam's plan, at its two ends. A reconstruction of his drawing to Middos 4:7.
    taper: { east: 50, west: 47 },
    // Mesibah ascends west along the north, turns south, then east to the Aliyah.
    // Its last treads pass through an opening in the floor above, from `headX` to the end.
    mesibah: { startX: -78, endX: -141, headX: -125, z0: -30, z1: -27, steps: 90, aliyahY: secondTempleLevels.ulam + 45 },
    // The Aliyah where it stands alone above the roofs of the Ta'im: its outer walls, and what R' Shemayah tells of its door (Middos
    // 4:5). It is "between the Kodesh HaKodashim and the Heichal": its western jamb is at x = -114, where the amah between them
    // begins, and it is 2.5 amos wide. Within it stand the two poles of cedar with rungs between them, in line with the Amah
    // Traksin. `hatch` is the opening above them, [x0, x1, z0, z1].
    aliyah: { west: -140, half: 16, wall: 6, doorX: -112.75, hatch: [-114, -111.8, 7.2, 9.4], poles: { x: -113.5, z: 8.3, apart: 0.6 } },
    // In one block, two poles of cedar stand in the passage south of the Aliyah.
    passagePoles: { x: -87.5, z: 28.5, apart: 0.85, thick: 0.14 },
    // On the floor of the Aliyah the ends of boards part the Heichal from the Kodesh HaKodashim (Middos 4:5), one to each amah. No source
    // gives their height. They are low enough to step over: less than 10 cm in each length of the amah.
    boards: { x: [-114, -113], reach: 9, half: 0.18, high: 0.16 },
    // The roofs of the Ta'im round it: the line of their Ma'akeh, its height, and the low wall round the head of the stair, which is
    // ten tefachim high (Devarim 22:8).
    taimRoof: { west: -151, half: 35, maakeh: 3, guard: { high: 10 / 6, thick: 0.4 } },
    soreg: { x0: -175, x1: 176, halfWidth: 80.5 },
  },
  bayis_shlishi: {
    azarahLevel: 4,
    altar: [0, 4, 0],
    houseEast: -50,
  },
} as const
