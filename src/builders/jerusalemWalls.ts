/**
 * The lines of the city walls of Yerushalayim in three eras, in world metres. The walls are drawn from these lines, and
 * houses, trees and story props keep clear of the same lines, so the drawing and the ground plan cannot part ways.
 *
 * Bayis Sheni has three walls (Josephus, Wars 5.4.2):
 *  - the First Wall, round the Upper City (Har Tzion), Ir David and the Ophel, with its northern course from the towers of
 *    the citadel straight to the western cloister of Har HaBayis;
 *  - the Second Wall, the inner loop from the Gennath Gate in the First Wall up to the Antonia;
 *  - the Third Wall, the outer wall from the Hippicus Tower north and round Bezetha to the Kidron valley.
 */
import { HERODIAN_WORLD_METERS } from '../data/herodianMount';
import type { TempleEraId } from '../data/eras';
import { distanceToLine, inside } from './cityErasKit';

export type WallPoint = readonly [x: number, z: number];
export type WallLine = readonly WallPoint[];

const [NE_X, NE_Z] = HERODIAN_WORLD_METERS.ne;
const [SE_X, SE_Z] = HERODIAN_WORLD_METERS.se;

/** The First Wall of Bayis Sheni. */
export const FIRST_WALL = {
  /** From the citadel along the Hinnom valley. The first two stretches run between the three towers of the citadel. */
  west: [[-721, 120], [-735, 166], [-710, 210], [-490, 440], [-210, 520]],
  /** South of the Shiloach Pool. */
  south: [[-210, 520], [-200, 690], [-152, 855], [-118, 892], [-48, 882]],
  /** Up the eastern crest of Ir David and the Ophel to the south-eastern corner of Har HaBayis. */
  east: [[-48, 882], [-34, 830], [-22, 780], [-4, 730], [12, 685], [22, 640], [16, 590], [12, 540], [12, 470], [40, 425], [96, 380], [138, 305], [SE_X + 1.5, SE_Z - 0.5]],
  /** The inner cross-line from the citadel to the Western Wall, with an opening at the court of the Chashmonaim. */
  north: [[[-718, 122], [-478, 118]], [[-424, 118], [-162, 118]]],
} as const satisfies Record<string, WallLine | readonly WallLine[]>;

/** The estimated Second Wall: from the First Wall north, then east to the Antonia. The road to the bridge passes through it. */
export const SECOND_WALL: readonly WallLine[] = [[[-398, 92], [-398, 27]], [[-398, -27], [-394, -118], [-352, -208], [-276, -262]]];

/** The Third Wall, which Agrippa began in the last generation of the Bayis: from the citadel north, and round Bezetha. */
export const THIRD_WALL = [[-721, 120], [-620, -210], [-340, -430], [115, -490], [142, -365], [NE_X + 0.5, NE_Z - 0.5]] as const satisfies WallLine;

/** The Broad Wall of Chizkiyahu round the Mishneh and the Makhtesh, as `buildRishonBroadWall` draws it. */
export const BROAD_WALL: WallLine = [
  [-54, 222], [-153, 222], [-268, 211], [-358, 222], [-423, 222], [-480, 230], [-519, 257], [-532, 320], [-519, 383], [-481, 424],
  [-401, 452], [-278, 466], [-160, 481], [-64, 480],
];

/** The wall of Bayis Rishon on the eastern slope of Ir David, from south to north, below the Stepped Stone Structure and behind the Spring Tower. */
const EAST_SLOPE = [[30, 661.4], [33, 600], [33, 552], [35, 512], [39, 476], [58, 440], [92, 402]] as const satisfies WallLine;

/** The walls of Ir David and the Ophel in Bayis Rishon. */
export const RISHON_WALLS: readonly WallLine[] = [
  [[-54, 136], [-54, 222], [-58.5, 323.5], [-59.5, 360.5], [-64, 480], [-48, 680], ...EAST_SLOPE, [125, 350], [58.5, 359]],
  [[-54, 222], [92, 222], [92, 268]],
  [[92, 136], [92, 222]],
];

/** The wall of Nechemyah round Ir David and the Ophel. */
export const EZRA_WALL: WallLine = [
  [-44, 148], [-44, 222], [-48, 460], [-40, 656], [4, 656], [22, 646], [21, 606], [10, 552], [14, 470], [17.5, 438], [62, 408], [110, 350], [90, 272], [86, 222], [82, 148],
];
/** The wall of the Ophel that crosses the wall of Nechemyah, and his wall north of Har HaBayis on both sides of the viaduct. */
export const EZRA_CROSS_WALL: WallLine = [[-44, 222], [86, 222]];
export const EZRA_NORTH_WALL: readonly WallLine[] = [[[31, -186], [113, -176], [136, -127]], [[-136, -127], [-122, -176], [-31, -186]]];

type WalledEra = 'bayis_rishon' | 'bayis_sheni_ezra' | 'bayis_sheni';

/** Every stretch of city wall that is drawn in an era, at any quality. */
export const CITY_WALLS: Readonly<Record<WalledEra, readonly WallLine[]>> = {
  bayis_rishon: [...RISHON_WALLS, BROAD_WALL],
  bayis_sheni_ezra: [EZRA_WALL, EZRA_CROSS_WALL, ...EZRA_NORTH_WALL],
  bayis_sheni: [FIRST_WALL.west, FIRST_WALL.south, FIRST_WALL.east, ...FIRST_WALL.north, ...SECOND_WALL, THIRD_WALL],
};

/** The outer circuit of Bayis Sheni: the First Wall and the Third Wall, closed along the east of Har HaBayis. */
const SHENI_CIRCUIT: WallLine = [...FIRST_WALL.west, ...FIRST_WALL.south.slice(1), ...FIRST_WALL.east.slice(1), ...[...THIRD_WALL].reverse().slice(0, -1)];
const IR_DAVID: WallLine = [
  [-54, 136], [-54, 222], [-58.5, 323.5], [-59.5, 360.5], [-64, 480], [-48, 680], ...EAST_SLOPE, [125, 350], [92, 268], [92, 136],
];

/**
 * The ground inside the walls of an era, as closed circuits. The ruins on the Western Hill count as the city in the days of
 * Ezra as well, because the city of Bayis Rishon kept its holiness (Rambam, Beis HaBechirah 6:16).
 */
export const CITY_CIRCUITS: Readonly<Record<WalledEra, { readonly always: readonly WallLine[]; readonly broadWall: readonly WallLine[] }>> = {
  bayis_rishon: { always: [IR_DAVID], broadWall: [BROAD_WALL] },
  bayis_sheni_ezra: { always: [EZRA_WALL, BROAD_WALL], broadWall: [] },
  bayis_sheni: { always: [SHENI_CIRCUIT], broadWall: [] },
};

const isWalled = (era: TempleEraId): era is WalledEra => era in CITY_CIRCUITS;

/**
 * True inside the walls of Yerushalayim, or within `margin` metres outside them. `broadWall` says whether the visitor sees
 * the Broad Wall in Bayis Rishon. The other eras have no walled Yerushalayim in this model.
 */
export function insideCityWalls(era: TempleEraId, x: number, z: number, margin = 0, broadWall = true): boolean {
  if (!isWalled(era)) return false;
  const { always, broadWall: outer } = CITY_CIRCUITS[era];
  return (broadWall ? [...always, ...outer] : always).some((ring) => inside(ring, x, z)
    || (margin > 0 && distanceToLine([...ring, ring[0]!], x, z) < margin));
}

/** True within `pad` metres of the middle of any wall of the given eras. */
export function nearCityWall(x: number, z: number, pad: number, eras: readonly WalledEra[] = ['bayis_sheni']): boolean {
  return eras.some((era) => CITY_WALLS[era].some((line) => distanceToLine(line, x, z) < pad));
}
