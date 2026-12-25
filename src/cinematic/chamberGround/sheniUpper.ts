/**
 * Where a walker stands or stops in the rooms round the House of the Second Temple and above it. The numbers are those of
 * `builders/chambers/sheniUpper.ts`.
 *
 * The solids come from `flythrough.ts`, which imports this file. So use its helpers only within functions, never while the module loads.
 */
import type { Span } from '../../data/dimensions';
import { ERA_LAYOUT } from '../../data/eras';
import type { ShittahOptions } from '../../data/shittahDefaults';
import { body, slope, wall } from '../flythrough';
import type { Opening, Solid } from '../flythrough';

/**
 * The House of Herod round the Heichal, as `sheniChambers()` in builders/chambers/sheniUpper.ts builds it (Middos 4:3–5): the Ta'im on three floors
 * in the north, south and west, the Mesibah that climbs the north and the west to the Aliyah, and the Aliyah itself.
 * Ground-floor walls stand to the underside of the ceiling. The Aliyah has its own walls, so a walker on its floor passes over the rooms.
 */
export function herodianHouse(
  taimPlan: ShittahOptions['taimPlan'] = 'row_cells',
  lionFootprint: ShittahOptions['lionFootprint'] = 'stepped',
): Solid[] {
  const { levels: { ulam: u }, mesibah: { startX, endX, z0, z1, aliyahY } } = ERA_LAYOUT.bayis_sheni;
  const ceiling = aliyahY - 5; // the ceiling is five amos thick
  const high = aliyahY + 40; // the Aliyah is forty amos high
  const doorAt = (centre: number, y: number): Opening => ({ a: centre - 1.25, b: centre + 1.25, to: y + 6 });
  const along = (side: number, a: number, b: number): Span => (side < 0 ? [-b, -a] : [a, b]);
  const deck = (x0: number, x1: number, z0_: number, z1_: number, y: number, hole?: (x: number, z: number) => boolean): Solid =>
    ({ x: [x0, x1], z: [z0_, z1_], base: ceiling, top: (x, z) => (hole?.(x, z) ? -Infinity : y) });
  const solids: Solid[] = [];
  if (taimPlan === 'rambam_nested' && lionFootprint === 'rambam_taper') {
    // Rambam nested Ta'im (BHB 4:5/10, PM 4:3 fol. 293r): 0.8-amah thin hollow wall skins,
    // walkable pishpesh passage inside |z| ∈ [16, 22] west to x = -100 into the Heichal, and link at x = -76.
    const wt = 0.8;
    const skins = [10, 16, 22, 27, 30, 35] as const;
    for (const side of [-1, 1] as const) {
      const north = side < 0;
      for (const [idx, zPos] of skins.entries()) {
        const wallLo = idx === 0 ? 10 : idx === 5 ? 35 - wt : zPos - wt / 2;
        const wallHi = idx === 0 ? 10 + wt : idx === 5 ? 35 : zPos + wt / 2;
        const xStart = idx <= 1 ? -140 : idx <= 3 ? -146 : -151;
        const gaps: Opening[] = [];
        if (north && (idx === 0 || idx === 1)) gaps.push(doorAt(-100, u), doorAt(-76, u));
        else if (north && (idx === 2 || idx === 3)) gaps.push(doorAt(-76, u));
        solids.push(...wall('x', xStart, -73, ...along(side, wallLo, wallHi), u, ceiling, gaps));
      }
      solids.push(body(-146, -73, ...along(side, 30, 35), aliyahY, high));
    }
    solids.push(
      // West nested walls: x = -134..-134.8, -139.6..-140.4, -145.6..-146.4, -150.2..-151.
      body(-134.8, -134, -10, 10, u, ceiling),
      body(-140.4, -139.6, -16, 16, u, ceiling),
      body(-146.4, -145.6, -22, 22, u, ceiling),
      body(-151, -150.2, -27, 27, u, ceiling),
    );
  } else {
    for (const side of [-1, 1] as const) {
      const northEast = side < 0;
      const [in0, in1] = along(side, 10, 17);
      const [mid0, mid1] = along(side, 22, 27);
      solids.push(
        // The wall of the Heichal, and the wall of the rooms. The north-east room has a wicket in each, at x = -76.
        ...wall('x', -140, -73, in0, in1, u, ceiling, northEast ? [doorAt(-76, u)] : []),
        ...wall('x', -146, -73, mid0, mid1, u, ceiling, northEast ? [doorAt(-76, u)] : []),
        body(-151, -73, ...along(side, 30, 35), u, ceiling), body(-151, -146, ...along(side, 22, 30), u, ceiling),
        // Partitions between the rooms, each with a door at 19.5 amos from the axis.
        ...[0, 1, 2, 3, 4].flatMap((i) => {
          const x = -139 + i * 13.2;
          const [a, b] = along(side, 17, 22);
          const door = side * 19.5;
          return wall('z', a, b, i ? x - 0.45 : -140, i ? x + 0.45 : -139, u, ceiling, [{ a: door - 1.25, b: door + 1.25, to: u + 6 }]);
        }),
        // The Aliyah: its walls, the wall between the passage and the room, and the passage along the south.
        body(-146, -73, ...along(side, 30, 35), aliyahY, high),
      );
    }
    solids.push(
      // The cells behind the Devir, in three rooms on each floor, with a door in each partition.
      body(-151, -145, -22, 22, u, ceiling), body(-140, -134, -10, 10, u, ceiling),
      ...[1, 2].flatMap((i) => wall('x', -145, -140, -22 + (i * 44) / 3 - 0.45, -22 + (i * 44) / 3 + 0.45, u, ceiling, [doorAt(-142.5, u)])),
    );
  }
  solids.push(
    // The wall of the Ulam, with the wicket from the north-east room.
    ...wall('z', -45, 45, -73, -67, u, ceiling, [{ a: -20.25, b: -17.75, to: u + 6 }, { a: -5, b: 5, to: u + 20 }]),
    body(-73, -67, -50, 50, aliyahY, high),
    // The Mesibah climbs from the north-east room, west along the north. It is a ramp of ninety treads, one every 0.7 amah.
    slope('x', startX, endX, u, aliyahY, z0, z1),
    // The Aliyah: the west end, the blocks beside the Mesibah and the south passage, and the door at x = -85 into the room.
    body(-151, -146, -35, 35, aliyahY, high), body(-141, -73, -27, -10, aliyahY, high), body(-141, -134, -10, 10, aliyahY, high),
    ...wall('x', -141, -73, 10, 27, aliyahY, high, [doorAt(-85, aliyahY)]),
    // Its floor: the Aliyah, the door, the passage that runs round the west and the south, and the head of the Mesibah.
    deck(-134, -73, -10, 10, aliyahY, (x, z) => x > -125.3 && x < -122.7 && Math.abs(Math.abs(z) - 5) < 1.3),
    deck(-86.25, -83.75, 10, 27, aliyahY), deck(-146, -73, 27, 30, aliyahY), deck(-146, -141, -30, 30, aliyahY),
  );
  return solids;
}

/** Both sides of Ezra's House, from the wall of the Heichal to the outer wall. The Ta'im within them are solid to a walker. */
export function ezraHouseSides(x0: number, floor: number): Solid[] {
  return [-1, 1].flatMap((s) => [
    body(-73, -56, Math.min(s * 22, s * 30.6), Math.max(s * 22, s * 30.6), floor, 76),
    body(x0 - 0.6, -73, Math.min(s * 9.7, s * 30.6), Math.max(s * 9.7, s * 30.6), floor, 76),
  ]);
}
