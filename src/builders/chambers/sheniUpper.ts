/**
 * The chambers of the Second Temple above the ground: the watch rooms over the gates, the house of immersion over the Water Gate, and
 * the Ta'im, the Mesibah and the Aliyah round the House (Middos 1:1, 1:4–5 and 4:3–7).
 *
 * The drawing helpers come from `templeEras.ts`, which imports this file. So use them only within functions, never while the module loads.
 */
import * as THREE from 'three';
import { AMAH_TRAKSIN, TEVILAH_TREAD, TEVILAH_WAY, tevilahFlightEnd, tevilahFlightTop } from '../../cinematic/flythrough';
import { ERA_LAYOUT } from '../../data/eras';
import {
  Face, NORTH, SOUTH, WEST, Workshop, archRing, archedOutline, ceilingAssembly, chamber, fine, foldedDrape, grown, maakeh, mid, pierced,
  polygon, signs,
} from '../templeEras';
import type { Bay, Hole, Mats, Sheet, V3 } from '../templeEras';

type Kit = Workshop['kit'];

/**
 * The open side of an upper room, above its low front wall: a pier at each corner, two slender columns on the posts of the
 * doorway, three arches, and a cornice. A balustrade closes the doorway, which opens high above the court. `face` is the
 * outer plane of that wall, `sill` the height of the wall without its coping, and `high` that of the other walls.
 * The sources do not describe this front.
 */
function chamberArcade(w: Workshop, stone: THREE.Material, x0: number, x1: number, face: number, yaw: number, y: number, sill: number, high: number): void {
  const { kit: k, m } = w;
  const half = (x1 - x0) / 2;
  const f = new Face(k, [mid(x0, x1), y, face], yaw);
  const foot = sill + 0.35; // on the coping
  const [post, pier] = [2.35, half - 1.2];
  const r = (pier - post - 0.35) / 2;
  const crown = high - 0.5;
  const spring = crown - 2;
  const bays: Bay[] = [{ c: 0, r: 2, spring }, ...signs.map((e) => ({ c: e * (post + 0.35 + r), r, spring: crown - r }))].sort((a, b) => a.c - b.c);
  f.cut(stone, archedOutline(-half, half, spring, high, bays), -0.8, 0, 10);
  for (const bay of bays) f.cut(m.shish, archRing(bay.c, bay.spring, bay.r, bay.r + (bay.c ? 0.24 : 0.32)), 0, 0.12, 12);
  f.cut(m.shish, polygon([[-0.2, crown - 0.04], [0.2, crown - 0.04], [0.32, high], [-0.32, high]]), 0, 0.2);
  const z = -0.4;
  for (const e of signs) {
    // The corner pier, between a plinth that wraps the end of the coping and an impost under the arch.
    const across = (mat: THREE.Material, a: number, b: number, lo: number, hi: number, d0: number, d1: number): void =>
      f.box(mat, Math.min(e * a, e * b), Math.max(e * a, e * b), lo, hi, d0, d1);
    across(stone, pier, half, foot, spring, -0.8, 0);
    across(m.shish, pier - 0.1, half + 0.08, sill - 0.05, foot + 0.12, -1, 0.1);
    across(m.shish, pier - 0.06, half + 0.06, spring - 0.3, spring + 0.02, -0.86, 0.08);
    // The column has a base of two rings, a shaft that narrows upwards, and a capital below a square slab.
    const u = e * post;
    const tall = spring - foot;
    // The post stands out from the wall, so the coping turns out round its top.
    f.box(m.shish, u - 0.38, u + 0.38, sill, foot + 0.02, -0.2, 0.28);
    f.box(m.shish, u - 0.37, u + 0.37, foot, foot + 0.14, z - 0.37, z + 0.37);
    f.add(m.shish, new THREE.LatheGeometry(([
      [0.35, 0.14], [0.36, 0.22], [0.29, 0.28], [0.32, 0.36], [0.26, 0.42], [0.255, tall * 0.5], [0.22, tall - 0.52],
      [0.27, tall - 0.48], [0.27, tall - 0.42], [0.225, tall - 0.38], [0.26, tall - 0.28], [0.38, tall - 0.16],
    ] as const).map(([a, b]) => new THREE.Vector2(a, b)), 14).translate(u, foot, z));
    f.box(m.shish, u - 0.4, u + 0.4, spring - 0.16, spring + 0.02, -0.84, 0.04);
  }
  // A low balustrade in the doorway. It ends below the top of the table behind it.
  f.box(m.shish, -2, 2, 0, 0.16, z - 0.2, z + 0.2);
  f.box(m.shish, -2, 2, 1.3, 1.5, z - 0.22, z + 0.22);
  for (let i = 0; i < 6; i++) {
    f.add(m.shish, new THREE.LatheGeometry(([[0.12, 0.16], [0.08, 0.3], [0.15, 0.58], [0.07, 0.98], [0.07, 1.14], [0.12, 1.3]] as const)
      .map(([a, b]) => new THREE.Vector2(a, b)), 8).translate(-1.6 + i * 0.64, 0, z));
  }
  // The architrave meets the copings of the side walls, and a cornice on small blocks lies over it.
  f.box(m.shish, -half - 0.1, half + 0.1, high, high + 0.35, -0.95, 0.1);
  const blocks = Math.round(half / 0.36);
  for (let i = 0; i < blocks; i++) f.box(m.shish, -half + 0.1 + (i * (2 * half - 0.38)) / (blocks - 1), -half + 0.28 + (i * (2 * half - 0.38)) / (blocks - 1), high + 0.17, high + 0.35, 0.1, 0.22);
  f.box(m.shish, -half - 0.3, half + 0.3, high + 0.35, high + 0.6, -1.1, 0.3);
}

/**
 * The stone stair from the Azarah up to the door of Beis HaTevilah (`TEVILAH_WAY`). Each flight is one body with its steps cut into it, and a Ma'akeh of
 * ten tefachim rakes along each open side. All of it is dressed limestone, and the copings are of marble.
 */
export function tevilahStairs(w: Workshop): void {
  const { kit: k, m } = w;
  const { flights, decks, guards, posts, rail, cope, jut } = TEVILAH_WAY, tread = TEVILAH_TREAD;
  for (const flight of flights) {
    const { axis, dir, from, risers, lane, guard, foot, inner } = flight;
    // `u` runs along the axis, and the depth across it: to the south for a flight along the wall, and to the west for the one beside the chamber.
    const f = axis === 'x' ? new Face(k, [0, 0, 0], SOUTH) : new Face(k, [0, 0, 0], WEST);
    const across = ([a, b]: readonly [number, number]): [number, number] => (axis === 'x' ? [a, b] : [-b, -a]);
    const end = tevilahFlightEnd(flight);
    const steps: [number, number][] = [[from, foot]];
    for (let i = 0; i < risers - 1; i++) {
      const top = tevilahFlightTop(flight, from + dir * tread * (i + 0.5));
      steps.push([from + dir * tread * i, top], [from + dir * tread * (i + 1), top]);
    }
    f.cut(m.limestone, polygon([...steps, [end, foot]]), ...across(lane));
    const rake = (at: number, up: number): [number, number] => [at, tevilahFlightTop(flight, at, true) + up];
    for (const [side, to] of [[guard, end], ...(inner ? [[inner.across, inner.to] as const] : [])] as const) {
      const [near, far] = across(side);
      f.cut(m.limestone, polygon([[from, foot], rake(from, rail), rake(to, rail), [to, foot]]), near, far);
      f.cut(m.shish, polygon([rake(from, rail), rake(from, rail + cope), rake(to, rail + cope), rake(to, rail)]), near - jut, far + jut);
    }
  }
  posts.forEach(({ x, y, z }, i) => k.slab(i % 2 ? m.shish : m.limestone, ...x, ...y, ...z));
  for (const { x, y, z } of decks) k.slab(m.limestone, ...x, ...y, ...z);
  const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;
  for (const guard of guards) {
    const { x, y: [low, high], z } = guard;
    k.slab(m.limestone, ...x, low, high, ...z);
    // The coping juts out all round. Where the end of a Ma'akeh meets the side of another it stops at the coping of that one, and where it goes on
    // from a flight, at the end of the flight, so that no two lie in one another.
    const [long, across] = x[1] - x[0] > z[1] - z[0] ? ['x', 'z'] as const : ['z', 'x'] as const;
    const ends = ([0, 1] as const).map((end) => {
      const at = guard[long][end], out = end ? jut : -jut;
      if (flights.some((flight) => flight.axis === long && same(tevilahFlightEnd(flight), at) && same(flight.guard[0], guard[across][0]))) return at;
      return guards.some((o) => same(o.y[0], low) && same(o[long][1 - end]!, at) && o[across][0] < guard[across][1] && o[across][1] > guard[across][0]) ? at - out : at + out;
    }) as [number, number];
    const sides: [number, number] = [guard[across][0] - jut, guard[across][1] + jut];
    const [cx, cz] = long === 'x' ? [ends, sides] : [sides, ends];
    k.slab(m.shish, ...cx, high, high + cope, ...cz);
  }
}

/** The house of immersion on the roof of the Water Gate, where the Kohen Gadol bathes first on Yom Kippur. Middos 1:4, Yoma 3:3. */
export function beisHaTevilah(w: Workshop, x: number, y: number, z: number): void {
  const { kit: k, m } = w;
  const [half, deep, h, t] = [5.4, 4.8, 7.6, 0.7];
  const [x0, x1, z0, z1] = [x - half, x + half, z - deep, z + deep];
  k.slab(m.limestone, x0, x1, y - 1, y, z0, z1);
  for (const u of [-4.4, -1.5, 1.5, 4.4]) for (const s of signs) k.slab(m.shish, x + u - 0.35, x + u + 0.35, y - 2.25, y - 1, s < 0 ? z0 + 0.3 : z + 1.45, s < 0 ? z - 1.45 : z1 - 0.3);
  // Continuous marble sill beam & masonry end piers seating the north Beis HaTevilah brackets solidly onto Beis HaAvtinas's walls.
  // The beam passes over the copings of both side walls. The piers stand within the room, clear of the outer faces and of those copings.
  k.slab(m.shish, x0 - 0.1, x1 + 0.1, y - 2.6, y - 2.15, z0 + 0.25, z - 1.46);
  for (const px of [x0 + 0.5, x1 - 1.1]) k.slab(m.limestone, px, px + 0.6, y - 3.6, y - 2.6, z0 + 0.25, z - 1.75);
  // An arched doorway on the wall in the west, and an arched window over the water to the Azarah.
  const window: Bay = { c: 0.8, r: 1.6, spring: 4.2 };
  const north = new Face(k, [x, y, z0], NORTH);
  const west = new Face(k, [x0, y, z], WEST);
  north.cut(m.limestone, archedOutline(-half, half, 1.5, h, [{ ...window, c: -2.4 }, { ...window, c: 2.4 }]), -t, 0);
  north.box(m.limestone, -half, half, 0, 1.5, -t, 0);
  west.cut(m.limestone, archedOutline(-deep + t, deep - t, 0, h, [{ c: 0, r: 1.5, spring: 4.4 }]), -t, 0);
  west.cut(m.shish, archRing(0, 4.4, 1.5, 2), 0, 0.2);
  for (const c of [-2.4, 2.4]) north.cut(m.shish, archRing(c, window.spring, window.r, window.r + 0.45), 0, 0.2);
  k.slab(m.limestone, x0, x1, y, y + h, z1 - t, z1);
  k.slab(m.limestone, x1 - t, x1, y, y + h, z0 + t, z1 - t);
  // A flat roof: a cornice in three steps, a deck of limestone, and a Ma'akeh of ten tefachim above it (Devarim 22:8). Only
  // Beis HaMoked is called a kipah (Middos 1:8).
  for (const [out, lo, hi] of [[0.14, 0, 0.22], [0.28, 0.22, 0.42], [0.46, 0.42, 0.7]] as const) k.slab(m.shish, x0 - out, x1 + out, y + h + lo, y + h + hi, z0 - out, z1 + out);
  const roof = y + h + 0.7;
  const deck = roof + 0.06;
  const rail = deck + 10 / 6; // ten tefachim of a sixth of an amah
  k.slab(m.limestone, x0 + 0.5, x1 - 0.5, roof, deck, z0 + 0.5, z1 - 0.5);
  k.ring(m.limestone, x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5, 0.5, roof, rail - 0.22, { s: [{ a: x - 0.24, b: x + 0.24, y0: roof, y1: roof + 0.5 }] });
  k.ring(m.shish, x0 + 0.56, x1 - 0.56, z0 + 0.56, z1 - 0.56, 0.64, rail - 0.22, rail);
  for (const [cx, e] of [[x0, 1], [x1, -1]] as const) for (const [cz, n] of [[z0, 1], [z1, -1]] as const) {
    // A merlon on each corner, under a cap with four slopes.
    const [px, pz] = [cx + e * 0.36, cz + n * 0.36];
    k.slab(m.limestone, px - 0.4, px + 0.4, rail, rail + 0.42, pz - 0.4, pz + 0.4);
    k.slab(m.shish, px - 0.5, px + 0.5, rail + 0.42, rail + 0.54, pz - 0.5, pz + 0.5);
    k.add(m.shish, new THREE.ConeGeometry(0.46 * Math.SQRT2, 0.34, 4, 1, true).rotateY(Math.PI / 4).toNonIndexed().translate(px, rail + 0.71, pz));
  }
  // A stone channel leads the rain through the Ma'akeh on the south, away from the court.
  k.slab(m.shish, x - 0.24, x + 0.24, roof, roof + 0.1, z1 - 0.56, z1 + 1.15);
  k.slab(m.shish, x - 0.36, x + 0.36, roof - 0.16, roof, z1 + 0.46, z1 + 1.15);
  for (const e of signs) k.slab(m.shish, x + e * 0.3 - 0.06, x + e * 0.3 + 0.06, roof, roof + 0.36, z1 + 0.02, z1 + 1.15);
  // The bath, with a rim of marble and steps into the water.
  const [bx0, bx1, bz0, bz1] = [x - 1.6, x + 4.2, z - 2.8, z + 2.8];
  k.ring(m.shish, bx0, bx1, bz0, bz1, 0.35, y, y + 1.5);
  k.add(w.water, new THREE.PlaneGeometry(bx1 - bx0, bz1 - bz0).rotateX(-Math.PI / 2).translate(mid(bx0, bx1), y + 1.2, z), false);
  // Carved marble inlet spout on the SW corner where the Ein Eitam aqueduct (Amas HaMayim, Yoma 31a) feeds the mikveh.
  k.slab(m.shish, x0 - 0.15, bx0 + 0.55, y + 1.38, y + 1.62, z + 1.65, z + 2.55);
  for (const dz of [1.65, 2.40]) k.slab(m.shish, x0 - 0.15, bx0 + 0.55, y + 1.62, y + 1.98, z + dz, z + dz + 0.15);
  k.add(w.water, new THREE.PlaneGeometry(bx0 + 0.50 - x0, 0.60).rotateX(-Math.PI / 2).translate(mid(x0, bx0 + 0.50), y + 1.72, z + 2.10), false);
  // Shimmering vertical water cascade pouring from the marble spout into the mikveh pool (y + 1.72 -> y + 1.20).
  k.add(w.water, new THREE.PlaneGeometry(0.46, 0.54).rotateY(Math.PI / 2).translate(bx0 + 0.52, y + 1.46, z + 2.10), false);
  fine(w, 'tevilah-linen', 45, (kit) => {
    // A sheet of linen hangs between him and the people. Yoma 3:4.
    kit.rod(m.cedar, [x - 2.6, y + 4.6, z0 + t], [x - 2.6, y + 4.6, z1 - t], 0.07);
    kit.slab(m.linen, x - 2.64, x - 2.56, y + 0.9, y + 4.56, z + 0.4, z + 3.6);
    for (let i = 0; i < 3; i++) kit.slab(m.shish, x - 2.0 - i * 0.4, x - 1.95, y, y + 1.2 - i * 0.4, z - 2.6, z - 1);
    for (let i = 0; i < 3; i++) kit.slab(m.linen, x + 0.2 + i * 1.3, x + 1.1 + i * 1.3, y + 1.48, y + 1.75, bz1 + 0.02, bz1 + 0.33);
  });
}

// Middos 4:2–7. Keep the existing footprint. The chamber heights, opening sizes
// and tread spacing illustrate the route. All coordinates are in amos.
// `skyLit` is for what stands under the open sky, out of reach of the lamps of the House.
export function sheniChambers(w: Workshop, u: number, ceiling: number, roof: number, skyLit: Mats): void {
  const { kit: k, m } = w;
  const { mesibah: { startX, endX, headX, steps, z0, z1, aliyahY }, boards, passagePoles } = ERA_LAYOUT.bayis_sheni;
  const door = (center: number, y: number): Hole => ({ a: center - 1.25, b: center + 1.25, y0: y, y1: y + 6 });
  const span = (side: number, a: number, b: number): [number, number] => side < 0 ? [-b, -a] : [a, b];
  // A horizontal deck with a through opening, including its four exposed reveals.
  const deck = (kit: Kit, mat: THREE.Material, x0: number, x1: number, lo: number, hi: number,
    a: number, b: number, x: number, z: number, half = 1): void => {
    kit.slab(mat, x0, x - half, lo, hi, a, b);
    kit.slab(mat, x + half, x1, lo, hi, a, b);
    kit.slab(mat, x - half, x + half, lo, hi, a, z - half);
    kit.slab(mat, x - half, x + half, lo, hi, z + half, b);
  };
  const tier = (ceiling - u) / 3;
  w.variant('sheni-taim-row', true, () => {
    const vk = w.kit;
    for (let level = 0; level < 3; level++) {
      const y = u + level * tier, top = y + tier;
      const width = 5 + level;
      for (const side of signs) {
        const ne = side < 0 && level === 0;
        const [a, b] = span(side, 22 - width, 22);
        // The northeast room has five ways out, including the wicket in the Ulam wall.
        vk.wall(m.wave, 'x', -140, -73, ...span(side, 10, 22 - width), y, top, ne ? [door(-76, u)] : []);
        vk.wall(m.wave, 'x', -146, -73, ...span(side, 22, 27), y, top, ne ? [door(-76, u)] : []);
        for (let i = 0; i < 5; i++) {
          const x = -139 + i * 13.2;
          if (i) vk.wall(m.shish, 'z', a, b, x - 0.45, x + 0.45, y, top, [door(side * 19.5, y)]);
          // The boards span from wall to wall.
          if (level < 2) deck(vk, m.cedar, i ? x + 0.45 : x, i < 4 ? x + 12.75 : x + 13.2, top - 0.45, top, a, b, x + 4, side * 20.5);
        }
        vk.wall(m.shish, 'z', a, b, -140, -139, y, top, [door(side * 19.5, y)]);
        vk.slab(m.wave, -151, -73, y, top, ...span(side, 30, 35));
        vk.slab(m.wave, -151, -146, y, top, ...span(side, 22, 30));
      }
      // West wall and the eight rooms behind it. Both ends open into the side ranges.
      const west = -140 - width;
      vk.slab(m.wave, -140, -134, y, top, -10, 10);
      vk.slab(m.wave, -151, west, y, top, -22, 22);
      const rooms = level === 2 ? 2 : 3;
      for (let i = 0; i < rooms; i++) {
        const z = -22 + i * 44 / rooms;
        if (i) vk.wall(m.shish, 'x', west, -140, z - 0.45, z + 0.45, y, top, [door(-142.5, y)]);
        if (level < 2) deck(vk, m.cedar, west, -140, top - 0.45, top, i ? z + 0.45 : z, z + 44 / rooms - (i < rooms - 1 ? 0.45 : 0), -143.5, z + 4);
      }
    }
  });
  // Rambam nested Ta'im (BHB 4:5/10, PM Middos 4:3 fol. 293r): 5 parallel hollow spaces (6/6/5/3/5 = 25)
  // × 3 storeys = 15 N + 15 S + 8 W (3/3/2) = 38 Ta'im, plus exterior Yetzi'im galleries (5/6/7 inside |z| <= 42).
  w.variant('sheni-taim-nested', false, () => {
    const vk = w.kit;
    const wt = 0.8;
    const skins = [10, 16, 22, 27, 30, 35] as const;
    for (let level = 0; level < 3; level++) {
      const y = u + level * tier, top = y + tier;
      for (const side of signs) {
        const north = side < 0;
        // Thin parallel dividing walls (0.8 thick) enclosing the 5 nested spaces per side.
        for (const [idx, zPos] of skins.entries()) {
          const zLo = zPos - (idx === 0 || idx === 5 ? 0 : wt / 2);
          const zHi = zPos + (idx === 0 || idx === 5 ? 0 : wt / 2);
          const wallLo = idx === 0 ? 10 : idx === 5 ? 35 - wt : zLo;
          const wallHi = idx === 0 ? 10 + wt : idx === 5 ? 35 : zHi;
          // The fourth wall starts 0.03 past the west end of the water trough beside it.
          const xStart = idx <= 1 ? -140 : idx === 2 ? -146 : idx === 3 ? -146.03 : -151;
          const gaps: Hole[] = [];
          if (north && level === 0) {
            if (idx === 0) gaps.push(door(-100, y), door(-76, y)); // pishpesh walk at x=-100 (BHB 4:6) + NE link
            if (idx === 1) gaps.push(door(-100, y), door(-76, y));
            if (idx === 2 || idx === 3) gaps.push(door(-76, y));
          } else if (north && level === 1) {
            // Five-door middle-storey cell above Mesibah (x ∈ [-86, -73], z ∈ [-30, -27], BHB 4:11, PM 4:3).
            if (idx === 0 || idx === 1 || idx === 2 || idx === 3) gaps.push(door(-76, y));
          }
          // On the top storey it runs 0.02 into the ceiling, above the last tread of the stair.
          const raise = (): void => vk.wall(m.wave, 'x', xStart, -73, ...span(side, wallLo, wallHi), y, level === 2 ? top + 0.02 : top, gaps);
          // The spaces of the Mesibah and of Beis Horadas HaMayim end open in the west, so one sees the walls beside them from there.
          if (idx < 2) raise();
          else vk.exposed(raise);
        }
        // Horizontal cedar ceiling decks between storeys (leaving Mesibah ramp & 5-door cell hatches open).
        if (level < 2) {
          for (const [a0, b0] of [[10.8, 15.6], [16.4, 21.6], [22.4, 26.6], [30.4, 34.2]] as const) {
            vk.slab(m.cedar, -140, -73, top - 0.35, top, ...span(side, a0, b0));
          }
          if (north && level === 1) {
            // Middle-storey 5-door cell ceiling deck pierced by 2×2 lul hatch at (-79.5, -28.5).
            deck(vk, m.cedar, -85.6, -73, top - 0.35, top, -29.6, -27.4, -79.5, -28.5, 1.0);
          } else if (!north) {
            vk.slab(m.cedar, -140, -73, top - 0.35, top, 27.4, 29.6);
          }
        }
        // Middle-storey 5-door cell west divider with door at z = -28.5.
        if (north && level === 1) {
          vk.wall(m.shish, 'z', -30, -27, -86.4, -85.6, y, top, [door(-28.5, y)]);
          // Floor deck with stair hatch down to the Mesibah ramp at (-80, -28.5).
          deck(vk, m.cedar, -85.6, -73, y - 0.35, y, -29.6, -27.4, -80, -28.5, 1.0);
        }
        // Exterior Yetzi'im galleries (5 / 6 / 7 amos wide, |z| ∈ [35, 40/41/42], strictly inside TAPER.west - 5 = 42).
        const yWidth = 5 + level;
        const [ya, yb] = span(side, 35, 35 + yWidth);
        vk.slab(m.shish, -150.2, -73, y, y + 0.3, ya, yb);
        if (level < 2) {
          vk.slab(m.cedar, -150.2, -73, top - 0.35, top, ya, yb);
        }
        // Thin stone setback posts carrying the galleries. They stand on the floor slab, 0.02 past its edge.
        for (const px of [-148, -131, -112, -93, -75]) {
          vk.slab(m.limestone, px - 0.4, px + 0.4, y + 0.3, top, ...span(side, 35 + yWidth - 0.55, 35 + yWidth + 0.02));
        }
      }
      // West nested Ta'im (x ∈ [-151, -134], 6 + 6 + 5 = 17 amos): 3 on levels 0 & 1, 2 on level 2 (= 8 cells total).
      vk.wall(m.wave, 'z', -10, 10, -134.8, -134, y, top);
      vk.wall(m.wave, 'z', -16, 16, -140.4, -139.6, y, top);
      // The third storey steps back from the outermost space, so its wall and the roof before it stand in the open.
      vk.exposed(() => {
        vk.wall(m.wave, 'z', -22, 22, -146.4, -145.6, y, top);
        if (level < 2) {
          vk.wall(m.wave, 'z', -27, 27, -151, -150.2, y, top);
          vk.slab(m.cedar, -150.2, -146.4, top - 0.35, top, -22, 22);
        }
      });
      if (level < 2) {
        vk.slab(m.cedar, -145.6, -140.4, top - 0.35, top, -16, 16);
        vk.slab(m.cedar, -139.6, -134.8, top - 0.35, top, -10, 10);
      }
    }
  });
  // Ascend from the northeast room. The top treads pass through an opening in the ceiling.
  const run = (startX - endX) / steps, rise = (aliyahY - u) / steps;
  for (let i = 0; i < steps; i++) {
    const x = startX - i * run;
    k.slab(m.shish, x - run, x, u + i * rise - 0.4, u + (i + 1) * rise, z0, z1);
  }
  w.roof(rk => {
    // Ceiling and upper floor, pierced above the stair and above the Devir (workmen's hatches).
    const lul = (side: number): Sheet => [-125.3, -122.7, side * 5 - 1.3, side * 5 + 1.3];
    const { gold } = w.store.room;
    const hatch: Sheet = [endX, headX, z0, z1];
    // On top is the way to the Aliyah: over the roofs of the Ta'im, or within one block.
    ceilingAssembly(rk, m, [-151.6, -72.4, -35.6, 35.6], ceiling, [hatch, ...signs.map(lul)], 'sheni_gag_hataim');
    // Gold under the Kiyor of the Devir, and inside the two openings as far as the floor above.
    pierced(rk, gold, [-134, -114, -10, 10], ceiling - 0.2, ceiling, signs.map(lul));
    for (const side of signs) rk.ring(gold, ...grown(lul(side), -0.04), 0.04, ceiling - 0.2, aliyahY);

    // The Aliyah is 40 amos high and its door is in the south. Its outer walls depend on the reading.
    const high = roof - 5;
    // One block of 70 amos to the top. The way from the head of the Mesibah runs within it, round the west and along the south.
    w.variant('sheni-aliyah-unified', true, () => {
      const vk = w.kit;
      // The gutter and the pipe of Beis Horadas HaMayim, which go on below.
      vk.cyl(m.limestone, -76, ceiling, 29.55, 0.42, roof - ceiling - 0.4, 14);
      vk.lathe(m.limestone, -76, roof - 0.4, 29.2, [[0.42, 0], [0.9, 0.46], [0.9, 0.62], [0.72, 0.62], [0.3, 0.2], [0, 0.2]], 18, true);
      vk.slab(m.wave, -151, -146, aliyahY, high, -35, 35);
      for (const side of signs) vk.slab(m.wave, -146, -73, aliyahY, high, ...span(side, 30, 35));
      vk.slab(m.wave, -141, -73, aliyahY, high, -27, -10);
      vk.slab(m.wave, -141, -134, aliyahY, high, -10, 10);
      vk.wall(m.wave, 'x', -141, -73, 10, 27, aliyahY, high, [door(-85, aliyahY)]);
      // Two cedar poles beside the door lead to the roof opening.
      for (const side of signs) vk.cyl(m.cedar, passagePoles.x + side * passagePoles.apart, aliyahY, passagePoles.z, passagePoles.thick, roof - aliyahY + 1);
      ceilingAssembly(vk, m, [-151, -73, -35, 35], high, [[-88.9, -86.1, 27.1, 29.9]]);
      vk.ring(m.lime, -88.9, -86.1, 27.1, 29.9, 0.3, roof, roof + 1);
      vk.slab(m.cedar, -89.2, -85.8, roof + 1, roof + 1.25, 26.2, 27.1);
    });
    w.about('sheni_gag_hataim', () => w.variant('sheni-aliyah-stepped', false, () => aliyahAlone(w, skyLit, ceiling, roof)));
    rk.slab(m.wave, -73, -67, aliyahY, high, -50, 50);
    for (const side of signs) rk.slab(m.wave, -67, -51, aliyahY, high, ...span(side, 45, 50));
    rk.slab(m.wave, -56, -51, aliyahY, high, -45, 45);
    // The ends of the boards, which part the place above the Devir from that above the Heichal.
    for (let i = -boards.reach; i <= boards.reach; i++) rk.slab(m.cedar, ...boards.x, aliyahY, aliyahY + boards.high, i - boards.half, i + boards.half);
    // Two upper Parochos in the Aliyah directly above the Amah Traksin divider (Klei HaMikdash 7:16–19).
    // Preserves opposite-end folding (outer open south +Z, inner open north -Z) and lifts with Sanctuary Cutaway.
    w.about('thirteen_parochos', () => {
      const upperTop = high - 0.6;
      const { outerX, innerX, clearEdge } = AMAH_TRAKSIN;
      const outer = (top: number): void => {
        foldedDrape(w, m.tapestry, outerX, aliyahY + 0.05, upperTop, 9.7, 1, 1, { tiers: 2, depth: 0.26, top });
        w.kit.rod(m.gold, [outerX, upperTop + 0.12, -9.85], [outerX, upperTop + 0.12, top + 0.15], 0.12, 10);
      };
      w.variant('sheni-aliyah-unified', true, () => outer(9.7));
      // The poles to the roof stand beside its open end. So it is drawn back up to its rod, which hangs from the ceiling there.
      w.variant('sheni-aliyah-stepped', false, () => {
        outer(clearEdge);
        w.kit.slab(skyLit.gold, outerX - 0.06, outerX + 0.06, upperTop, high, clearEdge + 0.02, clearEdge + 0.14);
      });
      foldedDrape(w, m.tapestry, innerX, aliyahY + 0.05, upperTop, 9.7, -1, -1, { tiers: 2, depth: 0.26 });
      rk.rod(m.gold, [innerX, upperTop + 0.12, -9.85], [innerX, upperTop + 0.12, 9.85], 0.12, 10);
    });
    ceilingAssembly(rk, m, [-73, -51, -50, 50], high);
    workmensBox(rk, m, [-124, aliyahY, 5]);
  });
  // Beis Horadas HaMayim, three amos between the cells and the outer wall in the south, took down the water of the roof
  // (Middos 4:7). A pipe of stone, and a gutter that falls toward the west. The fittings are illustrative.
  const trough = new Face(k, [0, 0, 27], SOUTH);
  trough.cut(m.limestone, polygon([[-146, u], [-73, u], [-73, u + 1], [-146, u + 0.25]]), 0, 3);
  for (const [d0, d1] of [[0, 0.8], [2.2, 3]] as const) trough.cut(m.shish, polygon([[-146, u + 0.2], [-73, u + 0.95], [-73, u + 1.5], [-146, u + 0.75]]), d0, d1);
  k.cyl(m.limestone, -76, u + 1.9, 29.55, 0.42, ceiling - u - 1.9, 14);
}

/**
 * The Aliyah as a building of its own above the roofs of the Ta'im, which end 45 amos above the floor of the House. One comes
 * out of the Mesibah in the north-west, goes round over the roofs, and enters by the door in the south (Middos 4:5).
 *
 * The sources give no measure for a Ma'akeh on these lower roofs, so it has the 3 amos of the upper one (Middos 4:6). The low
 * wall round the stair, the frame of the door and the drain are illustrative.
 */
function aliyahAlone(w: Workshop, m: Mats, ceiling: number, roof: number): void {
  const { kit: k } = w;
  const { mesibah: { endX, headX, z0, z1, aliyahY }, aliyah: { west, half, wall, doorX, hatch, poles }, taimRoof } = ERA_LAYOUT.bayis_sheni;
  const inner = half - wall, high = roof - 5, ulam = -73;
  k.slab(m.wave, west, west + wall, aliyahY, high, -half, half);
  k.slab(m.wave, west + wall, ulam, aliyahY, high, -half, -inner);
  k.wall(m.wave, 'x', west + wall, ulam, inner, half, aliyahY, high, [{ a: doorX - 1.25, b: doorX + 1.25, y0: aliyahY, y1: aliyahY + 6 }]);
  for (const e of signs) k.slab(m.shish, doorX + e * 1.45 - 0.2, doorX + e * 1.45 + 0.2, aliyahY, aliyahY + 6, half, half + 0.3);
  k.slab(m.shish, doorX - 1.85, doorX + 1.85, aliyahY + 6, aliyahY + 6.5, half, half + 0.4);
  // Within the doorway, two poles of cedar go up through the opening in the roof, with the thick end below and rungs from one to
  // the other (R' Shemayah). They stand in line with the Amah Traksin, where the ends of the boards mark it on the floor.
  const poleTop = roof + 1;
  for (const e of signs) k.cyl(m.cedar, poles.x, aliyahY, poles.z + e * poles.apart, 0.2, poleTop - aliyahY, 10, 0.13);
  for (let y = aliyahY + 0.7; y < poleTop - 0.3; y += 0.7) k.rod(m.cedar, [poles.x, y, poles.z - poles.apart], [poles.x, y, poles.z + poles.apart], 0.06);
  ceilingAssembly(k, m, [west, ulam, -half, half], high, [hatch]);
  k.ring(m.lime, ...hatch, 0.3, roof, roof + 1);
  k.slab(m.cedar, hatch[0] - 0.3, hatch[1] + 0.3, roof + 1, roof + 1.25, hatch[2] - 0.9, hatch[2]);
  // The Ma'akeh of the lower roofs. Both of its ends run 0.2 into the wall of the Ulam.
  const { west: back, half: side } = taimRoof;
  maakeh(k, m, [[ulam + 0.2, side], [back, side], [back, -side], [ulam + 0.2, -side]], aliyahY, true);
  // Three sides of the opening above the stair. The fourth is where one steps out, in the west.
  const { high: rail, thick } = taimRoof.guard;
  k.slab(m.shish, endX, headX + thick, aliyahY, aliyahY + rail, z0 - thick, z0);
  k.slab(m.shish, endX, headX + thick, aliyahY, aliyahY + rail, z1, z1 + thick);
  k.slab(m.shish, headX, headX + thick, aliyahY, aliyahY + rail, z0, z1);
  // The rain of the lower roofs goes down through a shallow basin into the pipe of Beis Horadas HaMayim (Middos 4:7).
  k.cyl(m.limestone, -76, ceiling, 29.55, 0.42, aliyahY - ceiling - 0.2, 14);
  k.lathe(m.limestone, -76, aliyahY, 29.2, [[1.05, 0], [1, 0.1], [0.84, 0.1], [0.42, 0.03], [0, 0.03]], 20, true);
  k.lathe(m.bronze, -76, aliyahY, 29.2, [[0.4, 0.03], [0.38, 0.06], [0, 0.06]], 16);
}

/**
 * The closed box in which the workmen went down to mend the Devir, so that they should not feast their eyes on it (Middos 4:5,
 * Beis HaBechirah 4:13). It hangs from a beam above the southern opening, open only toward the wall.
 */
function workmensBox(k: Kit, m: Mats, [x, y, z]: V3): void {
  const half = 0.9, foot = y + 1.2, high = 3, t = 0.12, beam = y + 8.4;
  k.slab(m.cedar, x - half, x + half, foot, foot + t, z - half, z + half);
  k.slab(m.cedar, x - half, x + half, foot + high - t, foot + high, z - half, z + half);
  k.slab(m.cedar, x - half, x + half, foot + t, foot + high - t, z - half, z - half + t);
  for (const s of signs) k.slab(m.cedar, s < 0 ? x - half : x + half - t, s < 0 ? x - half + t : x + half, foot + t, foot + high - t, z - half + t, z + half);
  // Four ropes from its corners go to one crossbeam on two posts, which stand clear of the opening.
  for (const s of signs) {
    k.slab(m.cedar, x - 0.22, x + 0.22, y, beam, z + s * 2.6 - 0.22, z + s * 2.6 + 0.22);
    k.slab(m.cedar, x - 0.9, x + 0.9, y, y + 0.3, z + s * 2.6 - 0.35, z + s * 2.6 + 0.35);
    for (const e of signs) k.rod(m.rope, [x + e * (half - 0.1), foot + high, z + s * (half - 0.1)], [x + e * 0.16, beam + 0.05, z + s * 0.5], 0.05, 6);
    k.add(m.rope, new THREE.TorusGeometry(0.34, 0.06, 6, 18).translate(x, beam + 0.25, z + s * 0.5), false);
  }
  k.slab(m.cedar, x - 0.25, x + 0.25, beam, beam + 0.5, z - 3.1, z + 3.1);
}

/** Upper watch chambers (Middos 1:1, 1:5, Tamid 1:1). Gate positions and fittings are illustrative. */
export function upperWatchRooms(w: Workshop, m: Mats, half: number, court: number): void {
  const { kit: k } = w;
  const level = court + 21.3;
  const watch = (s: 1 | -1, x0: number, x1: number, leg: number, high: number, cutHeight = 3): void => {
    const [za, zb] = s < 0 ? [-half, 8 - half] : [half - 8, half];
    for (const x of [x0, x1 - leg]) k.slab(m.limestone, x, x + leg, court, level - 0.8, za, zb);
    k.slab(m.shish, x0, x1, level - 0.8, level, za, zb);
    chamber(w, x0, x1, za, zb, level, high, s < 0 ? 's' : 'n', 'cutaway', m.limestone, cutHeight);
    chamberArcade(w, m.limestone, x0, x1, s < 0 ? zb : za, s < 0 ? SOUTH : NORTH, level, cutHeight, high);
  };
  watch(-1, -56, -44, 1, 10); // Beis HaNitzotz
  // Crisp marble lintel cap over Sha'ar HaNitzotz's gold gate leaves directly beneath the balcony slab.
  k.slab(m.shish, -55.4, -44.6, level - 1.35, level - 0.8, -half, 8.18 - half);
  // Beis Avtinas, over the Water Gate and beside the first immersion of Yom Kippur (Yoma 19a, Middos 5:3). It ends below
  // the brackets of Beis HaTevilah; lower cutaway front (1.15) keeps the incense table legs clearly grounded.
  watch(1, -25.6, -14.4, 0.9, 7, 1.15);
  // Eleven Sammanim (Kerisos 6a), bronze Machteshes (mortar & pestle), and the 4 supporting ingredients
  // (Borit Karshinah, Yein Kafrisin, Melach Sedomis, and Ma'aleh Ashan).
  const [gate, z, table] = [-20, half - 4, level + 1.95];
  for (const d of [-4.1, 2.5]) k.slab(m.limestone, gate + d, gate + d + 0.5, level, table - 0.25, z - 1, z + 1);
  k.slab(m.shish, gate - 4.35, gate + 3.5, table - 0.25, table, z - 1.2, z + 1.2);
  for (let i = 0; i < 11; i++) {
    const h = 0.64 + (i % 3) * 0.1;
    k.lathe(m.bronze, gate - 2.9 + (i % 6) * 0.78, table, z + 0.55 - Math.floor(i / 6) * 1.1,
      [[0.21, 0], [0.31, 0.25], [0.28, h - 0.2], [0.17, h - 0.1], [0.2, h], [0, h]], 12);
  }
  // Bronze Machteshes (mortar) + leaning pestle
  k.lathe(m.bronze, gate + 2.45, table, z, [[0.45, 0], [0.36, 0.25], [0.72, 0.92], [0.6, 0.92], [0.28, 0.3], [0, 0.3]], 18);
  k.rod(m.bronze, [gate + 2.45, table + 0.35, z], [gate + 3.15, table + 1.6, z], 0.13, 10);
  // Supporting ingredient 1: Borit Karshinah (pale chalk-white lye pitcher, 9 kav), shifted 0.35 amah inward from jamb
  k.lathe(m.shish, gate - 3.55, table, z - 0.55,
    [[0.16, 0], [0.24, 0.26], [0.22, 0.52], [0.10, 0.72], [0.13, 0.86], [0.09, 0.86], [0.07, 0.66], [0, 0.66]], 12);
  // Supporting ingredient 2: Melach Sedomis (Sodom salt bowl heaped with white crystals, 1/4 kav)
  k.lathe(m.limestone, gate - 3.50, table, z + 0.52,
    [[0.14, 0], [0.26, 0.14], [0.24, 0.20], [0.18, 0.11], [0, 0.11]], 12);
  k.add(m.shish, new THREE.ConeGeometry(0.18, 0.18, 10).translate(gate - 3.50, table + 0.20, z + 0.52), false);
  // Supporting ingredient 3: Ma'aleh Ashan (bound smoke-raising herb sprig, kol shehu)
  k.rod(m.earth, [gate - 3.83, table + 0.05, z + 0.94], [gate - 3.17, table + 0.09, z + 0.94], 0.032, 6);
  for (const off of [-0.08, 0, 0.08]) {
    k.rod(m.earth, [gate - 3.37, table + 0.07, z + 0.94], [gate - 3.10, table + 0.14, z + 0.94 + off], 0.022, 5);
  }
  // Supporting ingredient 4: 2 terracotta amphorae of Yein Kafrisin (Cyprus wine, 3 se'ah + 3 kav) on floor inward from jamb
  for (const axOff of [-3.55, -2.50]) {
    const [wx, wz] = [gate + axOff, z - 2.05];
    k.lathe(m.clay, wx, level, wz,
      [[0.18, 0], [0.36, 0.42], [0.38, 0.78], [0.14, 1.12], [0.14, 1.38], [0.19, 1.46], [0.11, 1.46], [0.09, 1.12], [0, 1.12]], 12);
    for (const s of signs) {
      k.rod(m.clay, [wx + s * 0.14, level + 1.28, wz], [wx + s * 0.34, level + 1.10, wz], 0.036, 6);
      k.rod(m.clay, [wx + s * 0.34, level + 1.10, wz], [wx + s * 0.32, level + 0.78, wz], 0.036, 6);
    }
  }
  // Beis HaNitzotz, raised watch ledge flanking west of the doorway (clear of the guard at x = -50, z = -64).
  const edge = -half + 6.8;
  k.slab(m.limestone, -55.2, -52.0, level, level + 1.8, edge - 2, edge);
  k.slab(m.shish, -55.2, -52.0, level + 1.8, level + 2, edge - 2, edge);
  for (let i = 0; i < 4; i++) k.slab(m.shish, -55.2, -52.0, level, level + 1.6 - i * 0.4, edge - 2.7 - i * 0.7, edge - 2.0 - i * 0.7);
}
