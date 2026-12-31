/**
 * Where a walker stands or stops in the rooms round the House of the Second Temple and above it. The numbers are those of
 * `builders/chambers/sheniUpper.ts`.
 *
 * The solids come from `flythrough.ts`, which imports this file. So use its helpers only within functions, never while the module loads.
 */
import type { Span } from '../../data/dimensions';
import { ERA_LAYOUT } from '../../data/eras';
import { aliyahStandsAlone } from '../../data/shittahDefaults';
import type { ShittahOptions } from '../../data/shittahDefaults';
import { AMAH_TRAKSIN, body, slope, wall } from '../flythrough';
import type { Opening, Solid } from '../flythrough';

/**
 * The House of Herod round the Heichal, as `sheniChambers()` in builders/chambers/sheniUpper.ts builds it (Middos 4:3–5): the Ta'im on three floors
 * in the north, south and west, the Mesibah that climbs the north and the west to the Aliyah, and the Aliyah itself.
 * Ground-floor walls stand to the underside of the ceiling. The Aliyah has its own walls, so a walker on its floor passes over the rooms.
 * Where it stands alone (`stepped_taim_roof`), the way to it goes over the roofs of the Ta'im.
 */
export function herodianHouse(
  taimPlan: ShittahOptions['taimPlan'] = 'row_cells',
  lionFootprint: ShittahOptions['lionFootprint'] = 'stepped',
  sheniAliyahProfile: ShittahOptions['sheniAliyahProfile'] = 'unified_70',
): Solid[] {
  const { levels: { ulam: u }, mesibah: { startX, endX, z0, z1, aliyahY }, boards, passagePoles: poles } = ERA_LAYOUT.bayis_sheni;
  const alone = aliyahStandsAlone({ sheniAliyahProfile, lionFootprint, taimPlan });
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
    // The floor of the Aliyah, with the two openings above the Devir.
    deck(-134, -73, -10, 10, aliyahY, (x, z) => x > -125.3 && x < -122.7 && Math.abs(Math.abs(z) - 5) < 1.3),
    // The ends of the boards between the two parts of the Aliyah. One steps on them or over them.
    ...Array.from({ length: 2 * boards.reach + 1 }, (_, i): Solid => {
      const z = i - boards.reach;
      return { x: boards.x, z: [z - boards.half, z + boards.half], base: ceiling, top: () => aliyahY + boards.high, tread: true };
    }),
    // Its two Parochos, open at opposite ends like those below them.
    body(AMAH_TRAKSIN.outerX, -112.88, -10, AMAH_TRAKSIN.clearEdge, aliyahY, high),
    body(-114.12, AMAH_TRAKSIN.innerX, -AMAH_TRAKSIN.clearEdge, 10, aliyahY, high),
  );
  if (alone) return [...solids, ...aliyahAlone(ceiling, high)];
  solids.push(
    // The outer walls beside the passage in the north and the south.
    ...[-1, 1].map((side) => body(-146, -73, ...along(side, 30, 35), aliyahY, high)),
    // The Aliyah: the west end, the blocks beside the Mesibah and the south passage, and the door at x = -85 into the room.
    body(-151, -146, -35, 35, aliyahY, high), body(-141, -73, -27, -10, aliyahY, high), body(-141, -134, -10, 10, aliyahY, high),
    ...wall('x', -141, -73, 10, 27, aliyahY, high, [doorAt(-85, aliyahY)]),
    // The rest of its floor: the door, the passage that runs round the west and the south, and the head of the Mesibah.
    deck(-86.25, -83.75, 10, 27, aliyahY), deck(-146, -73, 27, 30, aliyahY), deck(-146, -141, -30, 30, aliyahY),
    // The two poles in the southern passage. One goes by on either side of them.
    ...[-poles.apart, poles.apart].map((d) => body(poles.x + d - poles.thick, poles.x + d + poles.thick, poles.z - poles.thick, poles.z + poles.thick, aliyahY, high)),
  );
  return solids;
}

/** An Aliyah that stands alone, and the roofs of the Ta'im round it, as `aliyahAlone()` in builders/chambers/sheniUpper.ts builds them. */
function aliyahAlone(ceiling: number, high: number): Solid[] {
  const { mesibah: { endX, headX, z0, z1, aliyahY: y }, aliyah: { west, half, wall: t, doorX, poles }, taimRoof } = ERA_LAYOUT.bayis_sheni;
  const { west: back, half: side, maakeh, guard: { high: rail, thick } } = taimRoof;
  const inner = half - t, ulam = -73;
  // `aloft`: a visitor who has flown up here can go on foot. Nobody is put down on them from below.
  const roof = (x0: number, x1: number, z0_: number, z1_: number): Solid => ({ x: [x0, x1], z: [z0_, z1_], base: ceiling, top: () => y, aloft: true });
  return [
    // The roofs of the Ta'im, up to the walls of the Aliyah. The opening above the Mesibah stays free.
    roof(back, ulam, -side, z0), roof(back, endX, z0, z1), roof(headX, ulam, z0, z1), roof(back, ulam, z1, -half),
    roof(back, west, -half, half), roof(back, ulam, half, side),
    // The floor in the doorway, and the walls of the Aliyah.
    roof(doorX - 1.25, doorX + 1.25, inner, half),
    body(west, west + t, -half, half, y, high), body(west + t, ulam, -half, -inner, y, high),
    ...wall('x', west + t, ulam, inner, half, y, high, [{ a: doorX - 1.25, b: doorX + 1.25, to: y + 6 }]),
    // The two poles, with the rungs between them.
    body(poles.x - 0.2, poles.x + 0.2, poles.z - poles.apart - 0.2, poles.z + poles.apart + 0.2, y, high),
    // The Ma'akeh, as wide as its foot and its coping, and the low wall on three sides of the stair.
    ...[-side, side].map((z) => body(back - 0.5, ulam, z - 0.5, z + 0.5, y, y + maakeh)), body(back - 0.5, back + 0.5, -side, side, y, y + maakeh),
    body(endX, headX + thick, z0 - thick, z0, y, y + rail), body(endX, headX + thick, z1, z1 + thick, y, y + rail), body(headX, headX + thick, z0, z1, y, y + rail),
  ];
}

/** Both sides of Ezra's House, from the wall of the Heichal to the outer wall. The Ta'im within them are solid to a walker. */
export function ezraHouseSides(x0: number, floor: number): Solid[] {
  return [-1, 1].flatMap((s) => [
    body(-73, -56, Math.min(s * 22, s * 30.6), Math.max(s * 22, s * 30.6), floor, 76),
    body(x0 - 0.6, -73, Math.min(s * 9.7, s * 30.6), Math.max(s * 9.7, s * 30.6), floor, 76),
  ]);
}
