/**
 * Every chamber of the three Temples in one list: where it stands, how one goes in, its zone of kedushah, its source, and
 * whether a walker can enter it in the model today. The zones (`kedushahZones.ts`) and the walk-in test
 * (`scripts/test-chambers-step0.mjs`) read it, and portal culling uses the same boxes.
 *
 * All numbers are amos, in the axes of the model: +x east, +z south, +y up. The Third Temple takes its boxes from `dimensions.ts`.
 * The boxes of the earlier Temples are those that `builders/chambers/*` and `builders/templeEras.ts` build.
 * It holds no names: those are on the source cards. The boxes that the engine needs at the start are in `chamberPlaces.ts`.
 */
import {
  BEIS_HACHALIFOS, BINYAN_ACHORAI, CORNER_KITCHENS, GATES, HAR_HABAYIS, KOHANIM_CHAMBERS, LISHKOS_HAKODESH, LISHKOS_RAMCHAL,
  NORTH_GATE_SERVICE, OUTER_CHAMBERS, SANCTUARY, TAIM, type Bounds,
} from './dimensions'
import { ERA_LAYOUT, EZRA_MOKED_ROOMS, MOKED_TURN, type TempleEraId } from './eraLayout'
import { MATMONIYOS, MOKED, MOKED_TADI } from './chamberPlaces'
import type { CertaintyLevel } from './certaintyLevels'
import { DEFAULT_SHITTAH, type ShittahOptions } from './shittahDefaults'

export type ChamberEra = Extract<TempleEraId, 'bayis_rishon' | 'bayis_sheni_ezra' | 'bayis_sheni' | 'bayis_shlishi'>
type At = readonly [x: number, y: number, z: number]
type Readings = { readonly [K in keyof ShittahOptions]?: readonly ShittahOptions[K][] }

export interface ChamberRoom {
  readonly box: Bounds
  /** The middle of the threshold, at the height of the floor. Null: no door is built, or none is known. */
  readonly door: At | null
  /** Where these differ from the row. */
  readonly zone?: string
  readonly walkable?: boolean
  /** The heights at which its own zone applies, where they reach past the box. */
  readonly zoneY?: readonly [number, number]
  /** The readings in which the chamber is this room, where they do not agree on the room. */
  readonly when?: Readings
}

export interface Chamber {
  readonly id: string
  /** Its line in the audit of the chambers. */
  readonly ref: string
  readonly era: ChamberEra
  readonly rooms: readonly ChamberRoom[]
  /** The bounds of all its rooms, or of those by the default reading. When `located` is false: the bounds of the area in which it stood. */
  readonly box: Bounds
  readonly door: At | null
  /** The id of its zone in `kedushahZones.ts`, by the default reading or by the reading in `when`. */
  readonly kedushahZone: string
  /** An id in `SOURCE_ENTRIES`. */
  readonly sourceId: string
  /** How sure its place is. `reconstruction`: no source gives the place. */
  readonly certainty: CertaintyLevel
  readonly expectedWalkable: boolean
  /** False when the model has no such room, because its place is not known. */
  readonly located: boolean
  /** The readings in which it stands. */
  readonly when?: Readings
  /** The six chambers of the Azarah change sides, north and south, in the order of the Rambam (Beis HaBechirah 5:17). */
  readonly swapsSides?: boolean
}

const signs = [-1, 1] as const
const across = (s: number, near: number, far: number): readonly [number, number] => (s < 0 ? [-far, -near] : [near, far])
const mid = ([a, b]: readonly [number, number]): number => (a + b) / 2
const near = ([a, b]: readonly [number, number]): number => (Math.abs(a) < Math.abs(b) ? a : b)
const box = (x: readonly [number, number], y: readonly [number, number], z: readonly [number, number]): Bounds => ({ x, y, z })
const room = (b: Bounds, door: At | null = null, more: Omit<ChamberRoom, 'box' | 'door'> = {}): ChamberRoom => ({ box: b, door, ...more })
const around = (rooms: readonly ChamberRoom[]): Bounds => {
  const span = (axis: 'x' | 'y' | 'z'): readonly [number, number] =>
    [Math.min(...rooms.map((r) => r.box[axis][0])), Math.max(...rooms.map((r) => r.box[axis][1]))]
  return { x: span('x'), y: span('y'), z: span('z') }
}

/** Whether these readings hold. */
const holds = ({ when }: { readonly when?: Readings }, options: ShittahOptions): boolean =>
  !when || (Object.keys(when) as (keyof ShittahOptions)[]).every((key) => (when[key] as readonly unknown[]).includes(options[key]))

type Rest = Partial<Pick<Chamber, 'when' | 'swapsSides' | 'located'>>
const row = (era: ChamberEra, ref: string, id: string, rooms: readonly ChamberRoom[], kedushahZone: string, sourceId: string,
  certainty: CertaintyLevel, expectedWalkable: boolean, rest: Rest = {}): Chamber => ({
  id, ref, era, rooms, box: around(rooms.filter((r) => holds(r, DEFAULT_SHITTAH))), door: rooms[0]!.door, kedushahZone, sourceId, certainty, expectedWalkable, located: true, ...rest,
})
/** A chamber that is named in a source but has no room in the model. `area` is as near as the source brings us. */
const unlocated = (era: ChamberEra, ref: string, id: string, area: Bounds, kedushahZone: string, sourceId: string, rest: Rest = {}): Chamber =>
  row(era, ref, id, [room(area)], kedushahZone, sourceId, 'reconstruction', false, { located: false, ...rest })

// ---------------------------------------------------------------------------
// Bayis Sheni
// ---------------------------------------------------------------------------

const { levels: lv, azarah: az, nashim: nz, mesibah } = ERA_LAYOUT.bayis_sheni
const half = az.halfWidth
const court = lv.kohanim
const house = lv.ulam
/** The Kodesh ends at the inner face of the wall of the Azarah. North of this line Beis HaMoked is Chol (Middos 1:6). */
const kodesh = -half

/**
 * Where the watch slept in Beis HaMoked. The elders of the Beis Av slept on the stone ledges with the keys in their hands, and each young
 * Kohen had his bedding on the ground (Tamid 1:1). "They do not sleep on beds" (Beis HaBechirah 8:6), so the model builds no bed frames.
 * One may not sleep in the Kodesh, so all of it stays north of z = -67.5, in the half of the hall that is Chol (Middos 1:6; Beis HaBechirah 5:10).
 */
export const MOKED_BEDDING = {
  /** Along z, on both sides of the hall: the stone of the ledges, and the bedding on them. */
  ledges: { stone: [-70.9, -67.9], bedding: [-70.8, -69] },
  /** Mats on the ground: x, z, and the turn of each. */
  floor: [[-81.5, -73.55, -2.7], [-78.5, -73.55, -2.8], [-84.1, -72.9, 0.1], [-75.9, -72.9, -0.1]],
  mat: { half: 0.5, long: 3, thick: 0.1 },
} as const

/**
 * The stall of Lishkas HaTela'im, in amos, and the trough at which each lamb drank before it was slaughtered (Tamid 3:4). Its rooms follow the two Mishnayos:
 * the south-western corner (Middos 1:6) and the north-western one (Tamid 3:3). Heights are above the floor. No source describes the stall.
 */
export const MOKED_LAMBS = {
  sw: {
    /** A low wall of marble, whose thickness grows outwards, with a gap in the north. */
    pen: { x: [-89.3, -85.85], z: [-62.8, -59.55], wall: 0.22, high: 1.4, gap: [-88.4, -86.75] },
    trough: { x: [-89.18, -88.28], z: [-62.45, -60.05], high: 0.98 },
    rails: [[-89.26, -89.1], [-86.04, -85.88]], railZ: [-62.76, -59.6], backRailZ: [-59.76, -59.6], railHigh: 2.35,
  },
  nw: {
    trough: { x: [-86.05, -85.45], z: [-76.2, -72.8], high: 0.96 },
    rails: [[-89.58, -89.42], [-86.14, -85.98]], railZ: [-76.18, -72.72], railHigh: 2.15,
  },
} as const

const moked = (ref: string, id: string, x: readonly [number, number], north: boolean, sourceId: string, y0 = court + 0.05): Chamber => {
  const z = north ? [-77.2, -71.2] as const : [-65.2, -59.2] as const
  return row('bayis_sheni', ref, id, [room(box(x, [y0, 22], z), [mid(x), court + 0.05, north ? z[1] : z[0]])],
    north ? 'cheil' : 'ezras_kohanim', sourceId, 'explicit', true)
}
/** A chamber along the wall of the Azarah, on its inside. */
const alongWall = (ref: string, id: string, x: readonly [number, number], s: number, zone = 'ezras_kohanim'): Chamber =>
  row('bayis_sheni', ref, id, [room(box(x, [court, court + 12], across(s, half - 12, half)), [mid(x), court, s * (half - 12)], zone === 'ezras_kohanim' ? {} : { zone })],
    zone, 'sheni_azarah_six_chambers', 'explicit', true, { swapsSides: true })
/** A corner chamber of Ezras Nashim: 40 by 40 amos, open to the sky (Middos 2:5). */
const cornerOfNashim = (ref: string, id: string, east: boolean, s: number): Chamber => {
  const x = east ? [nz.x1 - 40, nz.x1] as const : [nz.x0, nz.x0 + 40] as const
  return row('bayis_sheni', ref, id, [room(box(x, [lv.nashim, lv.nashim + 10.4], across(s, half - 40, half)), [mid(x), lv.nashim, s * (half - 40)])],
    'ezras_nashim', 'sheni_ezras_nashim', 'explicit', true)
}
const [taimFloor, taimTop] = [house, mesibah.aliyahY - 5]
/** The Ta'im on one floor: five in the north, five in the south and three behind the Devir (Middos 4:3). */
const taimOn = (y0: number, y1: number): ChamberRoom[] => [
  ...signs.flatMap((s) => [0, 1, 2, 3, 4].map((i) => {
    const x0 = -139 + i * 13.2
    return room(box([x0 + (i ? 0.45 : 0), i === 4 ? -73 : x0 + 12.75], [y0, y1], across(s, 17, 22)), [x0, y0, s * 19.5])
  })),
  ...[0, 1, 2].map((i) => {
    const z0 = -22 + (i * 44) / 3
    return room(box([-145, -140], [y0, y1], [z0 + (i ? 0.45 : 0), z0 + 44 / 3 - (i < 2 ? 0.45 : 0)]), [-142.5, y0, i ? z0 : -22])
  }),
]
const courtSheni = box([az.x0, az.x1], [court, court + 12], [-half, half])
const nashimSheni = box([nz.x0, nz.x1], [lv.nashim, lv.nashim + 12], [-half, half])
const upperRoom = (x: readonly [number, number], s: number, y1: number, top: number): ChamberRoom =>
  room(box(x, [court + 21.3, y1], across(s, half - 8, half)), null, { zone: 'azarah_upper_rooms', zoneY: [court + 21.3, top] })
/** From this height up, a roof over the Azarah is no longer level with its ground (Beis HaBechirah 6:7). */
const roofs = court + 12

const SHENI: readonly Chamber[] = [
  row('bayis_sheni', 'A1.1', 'sheni-moked', [
    // The northern half is Chol and opens to the Chel. The southern half is Kodesh and opens to the Azarah.
    room({ ...MOKED.hall, z: [MOKED.hall.z[0], kodesh] }, [-80, 16.05, kodesh], { zone: 'cheil' }),
    room({ ...MOKED.hall, z: [kodesh, MOKED.hall.z[1]] }, [-80, 16.05, -59.2], { zone: 'ezras_kohanim' }),
  ], 'cheil', 'avodah_guards', 'explicit', true),
  // The Mishnah tells of a place one amah square with a slab of marble over the keys, and gives no side of the hall for it (Middos 1:9). The model has it at
  // z = -69.3 to -68.3, in the northern half, which is Chol, as those who kept the keys slept there (Tamid 1:1). The box is that of the model.
  row('bayis_sheni', 'A1.2', 'sheni-moked-keys', [room(box([-84.5, -83.5], [16.05, 17.1], [-69.3, -68.3]), [-84, 16.05, -67.9])], 'cheil', 'avodah_guards', 'explicit', true),
  moked('A1.3', 'sheni-moked-tevilah-stair', [-89.8, -85], true, 'moked_mikveh_tunnel', MOKED_TURN.landing),
  moked('A1.4', 'sheni-moked-avnei-hamizbeach', [-75, -70.2], true, 'avodah_guards'),
  // The south-western corner by Middos 1:6. The north-western one, over the stairs to the place of immersion, by Tamid 3:3.
  row('bayis_sheni', 'A1.5', 'sheni-moked-telaim', [
    room(box([-89.8, -85], [court + 0.05, 22], [-65.2, -59.2]), [-87.4, court + 0.05, -65.2], { when: { beisHaMokedLambsCorner: ['middos_sw_corner'] } }),
    room(box([-89.8, -85], [MOKED_TURN.landing, 22], [-77.2, -71.2]), [-87.4, court + 0.05, -71.2], { zone: 'cheil', when: { beisHaMokedLambsCorner: ['tamid_nw_corner'] } }),
  ], 'ezras_kohanim', 'avodah_guards', 'explicit', true),
  moked('A1.6', 'sheni-moked-lechem-hapanim', [-75, -70.2], false, 'sacred_craftsmen_avtinas_garmu'),
  // The Bartenura (Middos 1:6) has the seals in the room of the altar stones.
  moked('A1.7', 'sheni-moked-chosamos', [-75, -70.2], true, 'nesachim_chosamos_rite'),
  row('bayis_sheni', 'A1.8', 'sheni-moked-mesibah', MOKED.mesibah.map((b, i, all) =>
    room(b, i ? null : [-87.4, court + 0.05, -71.2], i === all.length - 1 ? { zone: 'har_habayis' } : {})), 'cheil', 'moked_mikveh_tunnel', 'explicit', true),
  row('bayis_sheni', 'A1.9', 'sheni-moked-tevilah', MOKED.tevilah.map((b, i) => room(b, i ? null : [-96, -8.55, -97.8])), 'har_habayis', 'moked_mikveh_tunnel', 'explicit', true),
  // A closed door meant that someone was inside (Tamid 1:1). The model keeps it closed.
  row('bayis_sheni', 'A1.10', 'sheni-moked-kisei', [room(MOKED.kisei, [-104.5, -8.55, -106])],
    'har_habayis', 'moked_mikveh_tunnel', 'explicit', false),
  // Its northern part passes the line of the five hundred amos of Har HaBayis, under the esplanade of Herod.
  row('bayis_sheni', 'A1.11', 'sheni-moked-tadi', [
    room(MOKED.tadi[0], [-89.2, -8.55, -76.2]),
    room(MOKED.tadi[1], [-87.4, -8.55, -247.8]),
    room(MOKED.tadi[2], [MOKED_TADI.x, -8.55, -249.6], { zone: 'jerusalem' }),
    room(MOKED.tadi[3], [MOKED_TADI.x, -3.35, MOKED_TADI.end], { zone: 'jerusalem' }),
  ], 'har_habayis', 'moked_tadi_tunnel', 'explicit', true),
  // Two upper rooms over gates of the Azarah, where the young Kohanim kept watch (Middos 1:5; Tamid 1:1). No stair is built.
  row('bayis_sheni', 'A2.1', 'sheni-avtinas', [upperRoom([-25.6, -14.4], 1, court + 28.3, 46.9)],
    'azarah_upper_rooms', 'sacred_craftsmen_avtinas_garmu', 'explicit', false),
  row('bayis_sheni', 'A2.2', 'sheni-nitzotz', [upperRoom([-56, -44], -1, court + 31.3, Infinity)], 'azarah_upper_rooms', 'avodah_guards', 'explicit', false),
  // The 21 posts of the Levi'im, at gates and corners (Middos 1:1). The places are `SHENI_WATCH` in events.ts.
  row('bayis_sheni', 'A2.3', 'sheni-levite-posts', [room(box([-330, 258], [0, 17], [-472, 456]))], 'har_habayis', 'avodah_guards', 'explicit', true),
  unlocated('bayis_sheni', 'A2.4', 'sheni-post-lishkas-hakorban', box([az.x0 - 14, nz.x0], [0, 17], [-half - 13, half + 13]), 'cheil', 'avodah_guards'),
  unlocated('bayis_sheni', 'A2.5', 'sheni-post-lishkas-haparoches', box([az.x0 - 14, nz.x0], [0, 17], [-half - 13, half + 13]), 'cheil', 'avodah_guards'),
  // Half in the Kodesh and half in Chol, with a door to each. The Sanhedrin sat in the half that is Chol (Yoma 25a).
  row('bayis_sheni', 'A3.1', 'sheni-gazis', [
    room(box([3.8, 22.2], [court, court + 12.3], [half - 8.2, half]), [13, court, half - 9]),
    room(box([3.8, 22.2], [court, court + 12.3], [half, half + 8.2]), [13, court, half + 9], { zone: 'cheil' }),
  ], 'ezras_kohanim', 'sheni_azarah_six_chambers', 'explicit', true, { swapsSides: true }),
  alongWall('A3.2', 'sheni-golah', [-13, 3], 1),
  row('bayis_sheni', 'A3.3', 'sheni-golah-cistern', [room(box([-10.2, 0.2], [1.2, 10.2], [half - 11.2, half - 0.8]))],
    'ezras_kohanim', 'bor_hagolah_cisterns', 'explicit', false, { swapsSides: true }),
  // Abba Shaul: Lishkas HaEtz was the chamber of the Kohen Gadol (Middos 5:4), called Parhedrin (Yoma 1:1).
  alongWall('A3.4', 'sheni-parhedrin', [-42, -26], 1, 'lishkas_parhedrin'),
  row('bayis_sheni', 'A3.5', 'sheni-haetz-rear', [room(box([-12.2, 2.2], [court, court + 12], [half + 0.8, half + 8.2]), [-5, court, half + 9])],
    // Abba Shaul speaks of the order of the Mishnah. The model has no rear chamber in that of the Rambam.
    'cheil', 'sheni_azarah_six_chambers', 'locked', false, { when: { lishkasHaEtzLayout: ['shared_roof_rear'], sheniChambersOrder: ['middos'] } }),
  row('bayis_sheni', 'A3.6', 'sheni-gate-tevilah', [
    room(box([-25.4, -14.6], [46.9, 54.5], [half - 3.3, half + 6.3]), [-25.4, 46.9, half + 1.5], { zoneY: [roofs, Infinity] }),
  ], 'water_gate_roof', 'eitam_lower_aqueduct', 'explicit', true),
  alongWall('A4.1', 'sheni-hamelach', [3, 23], -1),
  alongWall('A4.2', 'sheni-haparvah', [-13, 3], -1),
  row('bayis_sheni', 'A4.3', 'sheni-haparvah-roof', [
    room(box([-13, 3], [roofs, roofs + 7], [-half, -half + 12]), null, { zoneY: [roofs, Infinity] }),
  ], 'parvah_roof', 'sheni_azarah_six_chambers', 'explicit', false, { swapsSides: true }),
  alongWall('A4.4', 'sheni-hamedichin', [-42, -26], -1),
  // On the two sides of Nikanor (Middos 1:4).
  row('bayis_sheni', 'A5.1', 'sheni-pinchas-hamalbish', [room(box([az.x1 - 8, az.x1], [lv.yisrael, 24.5], [-25, -13]), [21, lv.yisrael, -13])],
    'ezras_yisrael', 'pinchas_96_niches', 'explicit', true),
  row('bayis_sheni', 'A5.2', 'sheni-osei-chavitin', [room(box([az.x1 - 8, az.x1], [lv.yisrael, 24.5], [13, 25]), [21, lv.yisrael, 13])],
    'ezras_yisrael', 'sacred_craftsmen_avtinas_garmu', 'explicit', true),
  // Under Ezras Yisrael, open to Ezras Nashim (Middos 2:6).
  row('bayis_sheni', 'A6', 'sheni-levite-instruments', signs.map((s) => room(box([az.x1 - 9, az.x1], [lv.nashim, lv.yisrael], across(s, 15, 26)),
    [nz.x0, lv.nashim, s * 20.5], { zoneY: [-Infinity, lv.yisrael] })), 'sheni_levite_vaults', 'leviim_instrument_vaults', 'explicit', true),
  cornerOfNashim('A7.1', 'sheni-nezirim', true, 1),
  cornerOfNashim('A7.2', 'sheni-etzim', true, -1),
  cornerOfNashim('A7.3', 'sheni-metzoraim', false, -1),
  cornerOfNashim('A7.4', 'sheni-shemaniya', false, 1),
  unlocated('bayis_sheni', 'A8.1', 'sheni-chashaim', courtSheni, 'ezras_kohanim', 'arachin_bedek_habayis_rite'),
  unlocated('bayis_sheni', 'A8.2', 'sheni-keilim', courtSheni, 'ezras_kohanim', 'arachin_bedek_habayis_rite'),
  unlocated('bayis_sheni', 'A8.3', 'sheni-bedek-habayis', courtSheni, 'ezras_kohanim', 'arachin_bedek_habayis_rite'),
  unlocated('bayis_sheni', 'A8.4', 'sheni-shekalim', courtSheni, 'ezras_kohanim', 'shekalim_terumas_halishkah'),
  // The thirteen chests stood in Ezras Nashim (Shekalim 6:1, 5). They are not a room.
  row('bayis_sheni', 'A8.5', 'sheni-shofaros', [room(nashimSheni, [nz.x1, lv.nashim, 0])], 'ezras_nashim', 'shekalim_terumas_halishkah', 'explicit', true),
  row('bayis_sheni', 'A8.6', 'sheni-chalifos', signs.map((s) => room(box([-67, -56], [house, house + 8], across(s, 35, 45)), [-61.5, house, s * 35])),
    'ulam', 'sheni_lion_sanctuary', 'explicit', true),
  // Asked for as "Beis HaTzlaf". No source for that name was found, so it must never be shown.
  unlocated('bayis_sheni', 'A8.7', 'sheni-unsourced-name', courtSheni, 'ezras_kohanim', 'sheni_lion_sanctuary'),
  row('bayis_sheni', 'A9.1', 'sheni-taim-ground', taimOn(taimFloor, taimFloor + (taimTop - taimFloor) / 3), 'ezras_kohanim', 'sheni_lion_sanctuary', 'derived', true),
  row('bayis_sheni', 'A9.2', 'sheni-taim-upper', taimOn(taimFloor + (taimTop - taimFloor) / 3, taimTop).map((r) => ({ ...r, door: null })),
    'ezras_kohanim', 'sheni_lion_sanctuary', 'derived', false),
  row('bayis_sheni', 'A9.3', 'sheni-mesibah', [room(box([mesibah.endX, mesibah.startX], [house, mesibah.aliyahY], [mesibah.z0, mesibah.z1]), [mesibah.startX, house, -28.5])],
    'ezras_kohanim', 'sheni_lion_sanctuary', 'explicit', true),
  row('bayis_sheni', 'A9.4', 'sheni-aliyah-heichal', [room(box([-113, -73], [mesibah.aliyahY, mesibah.aliyahY + 40], [-10, 10]), [-85, mesibah.aliyahY, 10])],
    'heichal', 'sheni_lion_sanctuary', 'explicit', true),
  // Stricter than the room below it (Pesachim 86a): entered once in seven years, to see what needs repair (Beis HaBechirah 7:23).
  row('bayis_sheni', 'A9.5', 'sheni-aliyah-devir', [
    room(box([-134, -114], [mesibah.aliyahY, mesibah.aliyahY + 40], [-10, 10]), [-114, mesibah.aliyahY, 0], { zoneY: [mesibah.aliyahY, Infinity] }),
  ], 'aliyah_above_devir', 'sheni_lion_sanctuary', 'explicit', true),
  row('bayis_sheni', 'A9.6', 'sheni-horadas-hamayim', [room(box([-146, -73], [house, taimTop], [27, 30]))], 'ezras_kohanim', 'sheni_lion_sanctuary', 'explicit', false),
  row('bayis_sheni', 'A9.7', 'sheni-shitin', [room(box([-18.2, -13.2], [10.2, 15.5], [13.2, 18]))], 'ezras_kohanim', 'shitin_vault', 'explicit', false),
  row('bayis_sheni', 'A9.8', 'sheni-matmoniyos', [room(MATMONIYOS)], 'kodesh_hakodashim', 'aron_habris', 'reconstruction', false),
  row('bayis_sheni', 'A9.9', 'sheni-kipin', [room(box([-66, -24], [0, 14.6], [26, 40]))], 'bein_haulam_lamizbeach', 'kipin_undercroft', 'derived', false),
]

// ---------------------------------------------------------------------------
// The days of Ezra
// ---------------------------------------------------------------------------

const ezraHouse = ERA_LAYOUT.bayis_sheni_ezra.house
const EZRA: readonly Chamber[] = [
  row('bayis_sheni_ezra', 'E1', 'ezra-moked', [
    room(box([-90, -70], [court, court + 11], [-75.5, kodesh]), [-80, court, kodesh], { zone: 'cheil' }),
    room(box([-90, -70], [court, court + 11], [kodesh, -59.5]), [-80, court, -59.5], { zone: 'ezras_kohanim' }),
    ...EZRA_MOKED_ROOMS.map(([x0, x1, z0, z1, door]) => room(box([x0, x1], [court, court + 6], [z0, z1]), [(x0 + x1) / 2, court, door === 's' ? z1 : z0],
      { zone: door === 's' ? 'cheil' : 'ezras_kohanim' })),
  ], 'cheil', 'avodah_guards', 'reconstruction', true),
  row('bayis_sheni_ezra', 'E2', 'ezra-store-rooms', signs.flatMap((s) => [-158, -134].map((x) =>
    room(box([x, x + 20], [court, court + 10.6], across(s, half - 12, half)), [x + 10, court, s * (half - 12)]))),
  'ezras_kohanim', 'ezra_sixty_sanctuary', 'reconstruction', true),
  unlocated('bayis_sheni_ezra', 'E3', 'ezra-lishkah-gedolah', courtSheni, 'ezras_kohanim', 'ezra_sixty_sanctuary'),
  row('bayis_sheni_ezra', 'E4', 'ezra-taim-and-aliyah', [
    ...signs.map((s) => room(box([ezraHouse.x0 - 0.6, -73], [house, house + 40], across(s, 10, 30)))),
    room(box([-134, -114], [mesibah.aliyahY, house + ezraHouse.height], [-10, 10]), null, { zone: 'aliyah_above_devir', zoneY: [mesibah.aliyahY, Infinity] }),
  ], 'ezras_kohanim', 'ezra_sixty_sanctuary', 'reconstruction', false),
  row('bayis_sheni_ezra', 'E5', 'ezra-chalifos', signs.map((s) => room(box([-67, -56], [house, house + 8], across(s, 10, 22)), [-61.5, house, s * 10])),
    'ulam', 'ezra_sixty_sanctuary', 'reconstruction', true),
  unlocated('bayis_sheni_ezra', 'E6', 'ezra-six-chambers', courtSheni, 'ezras_kohanim', 'sheni_azarah_six_chambers'),
]

// ---------------------------------------------------------------------------
// Bayis Shlishi
// ---------------------------------------------------------------------------

/** A room of the plan in Yechezkel with its door in the middle of one side. */
const doorOn = (b: Bounds, axis: 'x' | 'z', at: number, floor = b.y[0]): At => (axis === 'x' ? [at, floor, mid(b.z)] : [mid(b.x), floor, at])
/** The compact plan of the Ramchal has other walls and other outer gates. */
const fullPlan: Rest = { when: { masterLayout: ['yechezkel_500'] } }
const SHLISHI: readonly Chamber[] = [
  row('bayis_shlishi', 'B1', 'shlishi-outer-lishkos', OUTER_CHAMBERS.map((b) => room(b, b.x[0] === 218 ? doorOn(b, 'x', 218) : doorOn(b, 'z', near(b.z)))),
    'har_habayis', 'outer_lishkos', 'explicit', false, fullPlan),
  row('bayis_shlishi', 'B2', 'shlishi-corner-kitchens', CORNER_KITCHENS.map((b) => room(b, doorOn(b, 'x', near(b.x)))), 'har_habayis', 'corner_kitchens', 'explicit', true, fullPlan),
  row('bayis_shlishi', 'B3', 'shlishi-gate-rooms', GATES.flatMap((g) => g.guardrooms.map((b) =>
    room(b, g.side === 'east' ? doorOn(b, 'z', near(b.z)) : doorOn(b, 'x', near(b.x))))), 'har_habayis', 'outer_gates', 'explicit', true, fullPlan),
  // One for those who guard the House, facing south, and one for those who guard the altar, facing north (Yechezkel 40:44-46).
  row('bayis_shlishi', 'B4', 'shlishi-kohanim', KOHANIM_CHAMBERS.map((b, i) => room(b, doorOn(b, 'z', near(b.z)), { zone: i ? 'ezras_kohanim' : 'bein_haulam_lamizbeach' })),
    'ezras_kohanim', 'kohanim_chambers', 'explicit', false),
  row('bayis_shlishi', 'B5', 'shlishi-washing', [room(NORTH_GATE_SERVICE.washRoom, doorOn(NORTH_GATE_SERVICE.washRoom, 'x', NORTH_GATE_SERVICE.washRoom.x[0]))],
    'har_habayis', 'north_inner_gate_porch', 'explicit', false),
  // Two rows on each side, three storeys high, with a walk of ten amos between them (Yechezkel 42:4). The rows are closed. The walk is open.
  row('bayis_shlishi', 'B6', 'shlishi-lishkos-hakodesh', LISHKOS_HAKODESH.flatMap(({ side, walk, stories }) => {
    const s = side === 'north' ? -1 : 1
    return [
      ...stories.flat().map((b) => room(b, b.y[0] ? null : doorOn(b, 'z', s * (Math.abs(near(b.z)) === 50 ? 70 : 80)))),
      room(box(walk.x, [0, 24], walk.z), [walk.x[1], 0, s * 75], { zone: 'har_habayis', walkable: true }),
    ]
  }), 'lishkos_hakodesh', 'lishkos_hakodesh', 'explicit', false, { when: { lishkosHakodesh: ['two_rows'] } }),
  // One block on each side, in the readings of the Ramchal (whose measures these are) and the Malbim.
  row('bayis_shlishi', 'B6a', 'shlishi-lishkos-one-block', LISHKOS_RAMCHAL.flatMap(({ lower, upper }) => [room(lower, doorOn(lower, 'z', near(lower.z))), room(upper)]),
    'lishkos_hakodesh', 'lishkos_hakodesh', 'locked', false, { when: { lishkosHakodesh: ['ramchal_pillars', 'malbim_stepped_setbacks'] } }),
  row('bayis_shlishi', 'B7', 'shlishi-priestly-kitchens', LISHKOS_HAKODESH.map(({ kitchen }) => room(kitchen, doorOn(kitchen, 'z', near(kitchen.z) < 0 ? kitchen.z[0] : kitchen.z[1]))),
    'har_habayis', 'priestly_kitchens', 'explicit', false),
  // One door in the north and one in the south (Yechezkel 41:11). No doors between the rooms are built.
  row('bayis_shlishi', 'B8', 'shlishi-tzelaos', TAIM.flatMap(({ rooms }) => rooms.map((b) => room(b))), 'ezras_kohanim', 'taim_side_chambers', 'derived', false),
  unlocated('bayis_shlishi', 'B9', 'shlishi-tzelaos-ascent', SANCTUARY.bodyPlinth, 'ezras_kohanim', 'taim_side_chambers'),
  row('bayis_shlishi', 'B10', 'shlishi-binyan-achorai', [room(BINYAN_ACHORAI.interior, [BINYAN_ACHORAI.bounds.x[1], BINYAN_ACHORAI.interior.y[0], 0])],
    'har_habayis', 'binyan_achorai', 'explicit', false, { when: { westernBuilding: ['binyan'] } }),
  row('bayis_shlishi', 'B11', 'shlishi-chalifos', BEIS_HACHALIFOS.map(({ room: b }) => room(b, doorOn(b, 'z', near(b.z)))), 'ezras_kohanim', 'ulam', 'explicit', true),
  row('bayis_shlishi', 'B12', 'shlishi-aliyah', [room(box([-146, -66], [SANCTUARY.devir.interior.y[0] + 41, SANCTUARY.devir.interior.y[0] + 90], [-19, 19]))],
    'heichal', 'heichal', 'derived', false),
  // "And so they will be" (Middos 2:5, from Yechezkel 46:21-22).
  row('bayis_shlishi', 'B13', 'shlishi-nashim-corners', signs.flatMap((s) => ([[102.5, 124.5, 124.5], [161.5, 183.5, 161.5]] as const).map(([x0, x1, door]) =>
    room(box([x0, x1], [0.07, 10], across(s, 43, 65)), [door, 0.07, s * 54]))), 'ezras_nashim', 'shlishi_ezras_nashim', 'locked', true, { when: { ezrasNashim: ['included'] } }),
  // No source for a Beis HaMoked in the plan of Yechezkel was found, and none is built.
  unlocated('bayis_shlishi', 'B14', 'shlishi-moked', box([-50, 50], [4, 16], [-50, 50]), 'ezras_kohanim', 'avodah_guards'),
  unlocated('bayis_shlishi', 'B15', 'shlishi-keilim', box([-50, 50], [4, 16], [-50, 50]), 'ezras_kohanim', 'service_vessels_93'),
  row('bayis_shlishi', 'B16', 'shlishi-matmoniyos', [room(MATMONIYOS)], 'kodesh_hakodashim', 'aron_habris', 'reconstruction', false),
]

// ---------------------------------------------------------------------------
// Bayis Rishon
// ---------------------------------------------------------------------------

const { house: shlomo, outerCourt: great, innerCourt } = ERA_LAYOUT.bayis_rishon
const mountOfShlomo = box([-HAR_HABAYIS.half, HAR_HABAYIS.half], [0, 12], [-HAR_HABAYIS.half, HAR_HABAYIS.half])
const inCourtOfShlomo = box([innerCourt.x0, innerCourt.x1], [0, 12], [innerCourt.z0, innerCourt.z1])
const RISHON: readonly Chamber[] = [
  // Three storeys round the House, five, six and seven amos wide (I Melachim 6:5-6). They are drawn solid.
  row('bayis_rishon', 'C1', 'rishon-yatzia', [
    ...signs.map((s) => room(box([shlomo.x0 - 7, shlomo.x1], [0, 15], across(s, 16, 23)))), room(box([shlomo.x0 - 7, -140], [0, 15], [-16, 16])),
  ], 'ezras_kohanim', 'rishon_sanctuary_yatzia', 'explicit', false),
  row('bayis_rishon', 'C2', 'rishon-lulim', [room(box([-76.3, -71.7], [0, 15.1], [23, 25.35]))], 'ezras_kohanim', 'rishon_sanctuary_yatzia', 'explicit', false),
  row('bayis_rishon', 'C3', 'rishon-aliyah', [room(box([-134, -74], [30, 40], [-10, 10]))], 'heichal', 'rishon_sanctuary_yatzia', 'reconstruction', false, { located: false }),
  // Lishkas Gemaryahu stood in the upper court, by the New Gate (Yirmiyahu 36:10).
  unlocated('bayis_rishon', 'C4', 'rishon-court-lishkos', box([great.x0, great.x1], [0, 12], [great.z0, great.z1]), 'great_court', 'first_temple_officials_bullae'),
  unlocated('bayis_rishon', 'C5', 'rishon-inner-treasuries', inCourtOfShlomo, 'ezras_kohanim', 'rishon_sanctuary_yatzia'),
  // "They lodged round the House of G-d" (I Divrei HaYamim 9:27).
  unlocated('bayis_rishon', 'C6', 'rishon-gatekeepers', mountOfShlomo, 'har_habayis', 'avodah_guards'),
  row('bayis_rishon', 'C7', 'rishon-matmoniyos', [room(MATMONIYOS)], 'kodesh_hakodashim', 'aron_habris', 'reconstruction', false),
]

export const CHAMBERS: readonly Chamber[] = [...SHENI, ...EZRA, ...SHLISHI, ...RISHON]

const byId = new Map(CHAMBERS.map((c) => [c.id, c]))
export function chamber(id: string): Chamber {
  const found = byId.get(id)
  if (!found) throw new Error(`No chamber ${id} in the catalog`)
  return found
}

/** Whether the chamber stands in this reading, or this is one of its rooms in it. */
export const chamberStands = (of: Chamber | ChamberRoom, options: ShittahOptions): boolean => holds(of, options)

/** True when the chamber stands on the other side of the axis in this reading. */
export const chamberMirrored = ({ swapsSides }: Chamber, options: ShittahOptions): boolean =>
  !!swapsSides && options.sheniChambersOrder === 'rambam'
