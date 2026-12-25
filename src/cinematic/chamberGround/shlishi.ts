/**
 * Where a walker stands or stops in the rooms of the Third Temple: the guard rooms of the six gates, the four corner kitchens and the
 * walk between the Lishkos HaKodesh. The numbers are those of `buildGate`, `buildKitchen` and `buildLishkos` in
 * `builders/templeArchitecture.ts`.
 *
 * `WALL_COLLIDERS` in dimensions.ts keeps the closed outline of all of these for the HUD, the minimap and the checks of the plan. Only
 * the walker's ground leaves those outlines out (`HOLLOW_THIRD` in flythrough.ts) and puts these walls in their place.
 *
 * The solids come from `flythrough.ts`, which imports this file. So use its helpers only within functions, never while the module loads.
 */
import { CORNER_KITCHENS, GATE, GATES, LISHKOS_HAKODESH } from '../../data/dimensions';
import type { Span } from '../../data/dimensions';
import { body, wall } from '../flythrough';
import type { Solid } from '../flythrough';

/** The doorway of a guard room: half of its width and the height of its arch. */
const ROOM_DOOR = { half: 1.7, high: 6.5 } as const;
/** The rooms are ten amos high. Above them the masonry is solid. */
const ROOM_HIGH = 10;
/** From the axis of the gate: the face of the passage, the back of the door wall, the back of the rooms, and the outside. */
const [PASSAGE, DOOR_WALL, ROOM_BACK, OUTSIDE] = [GATE.opening / 2, 6.2, 11, GATE.width / 2] as const;

/** The two sides of a gatehouse, each with its three guard rooms (Yechezkel 40:7, 10, 21, 29, 33, 36). The way through stays as wide as it was. */
export function gateRoomGround({ side, face, floor, guardrooms }: (typeof GATES)[number]): Solid[] {
  const axis = side === 'east' ? 'x' : 'z';
  const cross = side === 'east' ? 'z' : 'x';
  const out = side === 'north' ? -1 : 1;
  const [end0, end1] = [Math.min(out * face, out * (face - GATE.depth)), Math.max(out * face, out * (face - GATE.depth))];
  const top = floor + GATE.clearHeight;
  const block = (along: Span, across: Span, y0: number): Solid =>
    (axis === 'x' ? body(...along, ...across, y0, top) : body(...across, ...along, y0, top));
  return [-1, 1].flatMap((s) => {
    const band = (a: number, b: number): Span => (s < 0 ? [-b, -a] : [a, b]);
    const rooms = guardrooms.filter((b) => b[cross][0] * s > 0).map((b) => b[axis]).sort((a, b) => a[0] - b[0]);
    const piers = [end0, ...rooms.flat(), end1];
    return [
      block([end0, end1], band(ROOM_BACK, OUTSIDE), floor),
      // The piers between the rooms and the thick walls of the Ulam of the gate.
      ...piers.flatMap((from, i) => (i % 2 ? [] : [block([from, piers[i + 1]!], band(PASSAGE, ROOM_BACK), floor)])),
      ...rooms.flatMap(([a, b]) => {
        const middle = (a + b) / 2;
        return [
          block([a, b], band(PASSAGE, ROOM_BACK), floor + ROOM_HIGH),
          ...wall(axis, a, b, ...band(PASSAGE, DOOR_WALL), floor, floor + ROOM_HIGH,
            [{ a: middle - ROOM_DOOR.half, b: middle + ROOM_DOOR.half, to: floor + ROOM_DOOR.high }]),
        ];
      }),
    ];
  });
}

/** The four corner kitchens (Yechezkel 46:21–24): open to the sky, with a doorway towards the court and cooking benches along three walls. */
export function cornerKitchenGround(): Solid[] {
  return CORNER_KITCHENS.flatMap(({ x, y, z }) => {
    const [sx, sz] = [Math.sign(x[0] + x[1]), Math.sign(z[0] + z[1])];
    // From the entrance wall outwards, and from the side towards the middle of the Mount to the outer corner.
    const X = (a: number, b: number): Span => (sx > 0 ? [x[0] + a, x[0] + b] : [x[1] - b, x[1] - a]);
    const Z = (a: number, b: number): Span => (sz > 0 ? [z[0] + a, z[0] + b] : [z[1] - b, z[1] - a]);
    const [floor, top, bench] = [y[0] + 0.14, y[1], 3.5];
    const [door0, door1] = Z(17, 23);
    return [
      { x, z, base: y[0], top: () => floor },
      ...wall('z', ...z, ...X(0, 2), floor, top, [{ a: door0, b: door1, to: 7.4 }]),
      body(...X(28, 30), ...z, floor, top),
      body(...X(2, 28), ...Z(0, 2), floor, top), body(...X(2, 28), ...Z(38, 40), floor, top),
      body(...X(24.6, 28), ...Z(2, 38), floor, bench),
      body(...X(4, 24.4), ...Z(2, 5.4), floor, bench), body(...X(4, 24.4), ...Z(34.6, 38), floor, bench),
    ];
  });
}

/**
 * Lishkos HaKodesh as two rows on each side, storey by storey, with the walk of ten amos open between them (Yechezkel 42:4) and the court
 * open beside the shorter row (42:8). In the readings of the Ramchal and the Malbim one block fills the plot, and there is no walk.
 */
export const twoRowLishkosGround = (): Solid[] =>
  LISHKOS_HAKODESH.flatMap(({ stories }) => stories.flat().map(({ x, y, z }) => body(...x, ...z, ...y)));
