/**
 * Where a walker stands or stops in the chambers round the Azarah of the Second Temple: the six chambers with the gates between them,
 * Beis HaMoked with the passage under it, and the rooms of Ezra's time. The numbers are those of `builders/chambers/sheniCourt.ts`.
 *
 * The solids come from `flythrough.ts`, which imports this file. So use its helpers only within functions, never while the module loads.
 */
import * as THREE from 'three';
import { MOKED_BEDDING, MOKED_LAMBS } from '../../data/chamberCatalog';
import { MOKED_TADI } from '../../data/chamberPlaces';
import type { Bounds, Span } from '../../data/dimensions';
import { EZRA_MOKED_ROOMS, MOKED_TURN } from '../../data/eraLayout';
import { ERA_LAYOUT } from '../../data/eras';
import type { ShittahOptions } from '../../data/shittahDefaults';
import { AZARAH_GATES, SOREG_PORTALS, azarahGateGround, body, drum, enclosure, flat, room, slab, slope, wall } from '../flythrough';
import type { AzarahGate, Solid } from '../flythrough';

export const inMokedFootprint = (x: number, z: number): boolean =>
  x >= -92 && x <= -68 && z >= -79.4 && z <= -57;

export const tadiX = MOKED_TADI.x;
const { end: tadiEnd, bend: tadiBend, half: tadiHalf, floor: passageY } = MOKED_TADI;
const stairStart = MOKED_TADI.stairStart;
export const inTadiStairwell = (x: number, z: number) =>
  z >= tadiEnd && z <= stairStart && Math.abs(x - tadiX) <= tadiHalf;
const passageSlab = (x0: number, x1: number, z0: number, z1: number, top: number): Bounds =>
  ({ x: [x0, x1], z: [z0, z1], y: [top - 0.6, top] });
// Highest first so the camera and feet find the same tread at a shared edge.
const tadiPassage: Bounds[] = [
  ...Array.from({ length: MOKED_TADI.steps }, (_, i) => {
    const n = MOKED_TADI.steps - i;
    const back = stairStart - (n - 1) * MOKED_TADI.tread;
    // Carry the eighth tread across the remaining 0.8 amah to the north-wall threshold.
    return passageSlab(tadiX - tadiHalf, tadiX + tadiHalf, i ? back - MOKED_TADI.tread : tadiEnd, back, passageY + n * MOKED_TADI.rise);
  }),
  passageSlab(-91, -87.4, tadiBend - 3.6, -99.6, passageY),
  passageSlab(-87.4, tadiX + tadiHalf, tadiBend - 3.6, tadiBend, passageY),
  passageSlab(tadiX - tadiHalf, tadiX + tadiHalf, stairStart, tadiBend - 3.6, passageY),
];
const mikveh: Bounds[] = [
  ...Array.from({ length: 4 }, (_, i) => {
    const east = -101.5 - i * 0.5;
    return passageSlab(east - 0.5, east, -100.5, -97.5, passageY - (i + 1) * 0.48);
  }),
  passageSlab(-106.5, -101.5, -101.5, -96.5, -10.55),
];
function passageHeight(slabs: readonly Bounds[], x: number, z: number): number | null {
  for (const b of slabs) if (x >= b.x[0] && x <= b.x[1] && z >= b.z[0] && z <= b.z[1]) return b.y[1];
  return null;
}

/** Check whether `(xAmos, zAmos, camYAmos)` sits inside the subterranean Beis HaMoked / Beis HaTevilah passage. */
export function sheniMokedTunnelInfo(
  xAmos: number,
  zAmos: number,
  camYAmos: number,
): { floorAmos: number; openShaft: boolean } | null {
  const [shaft, turn] = MOKED_TURN.holes;
  if (xAmos >= shaft[0] && xAmos <= shaft[1] && zAmos >= shaft[2] && zAmos <= shaft[3]
    && camYAmos >= MOKED_TURN.landing - 0.1 && camYAmos < 23) {
    const t = THREE.MathUtils.clamp((shaft[3] - zAmos) / 4.95, 0, 1);
    return { floorAmos: 16.05 - t * 3.6, openShaft: true };
  }
  if (xAmos >= turn[0] && xAmos <= -73 && zAmos >= turn[2] && zAmos <= turn[3]) {
    const openShaft = xAmos < turn[1];
    if (camYAmos < (openShaft ? MOKED_TURN.soffit : 15.2)) {
      return { floorAmos: MOKED_TURN.landing - (xAmos - turn[0]) * 9.6 / 13.2, openShaft };
    }
  }
  if (camYAmos < 15.3) {
    if (xAmos >= -73.0 && xAmos <= -70.2 && zAmos >= -79.2 && zAmos <= -73.5) {
      return { floorAmos: 2.85, openShaft: false };
    }
    if (xAmos >= -88.4 && xAmos <= -73.0 && zAmos >= -76.3 && zAmos <= -73.4) {
      const t = THREE.MathUtils.clamp((-73.0 - xAmos) / 15.4, 0, 1);
      return { floorAmos: 2.85 - t * 11.4, openShaft: false };
    }
    if (xAmos >= -91.2 && xAmos <= -88.4 && zAmos >= -76.3 && zAmos <= -73.4) {
      return { floorAmos: -8.55, openShaft: false };
    }
  }
  if (zAmos <= -99.6 && (camYAmos < -1.8 || (camYAmos < 0.5 && inTadiStairwell(xAmos, zAmos)))) {
    const floorAmos = passageHeight(tadiPassage, xAmos, zAmos);
    if (floorAmos !== null) return { floorAmos, openShaft: false };
  }
  // North of Moked podium (camYAmos < -1.8): Corridor N, L-Turn W, Beis HaTevilah
  if (camYAmos < -1.8) {
    if (xAmos >= -91.2 && xAmos <= -87.2 && zAmos >= -96.2 && zAmos <= -76.0) {
      return { floorAmos: -8.55, openShaft: false };
    }
    if (xAmos >= -98.2 && xAmos <= -87.2 && zAmos >= -99.8 && zAmos <= -95.8) {
      return { floorAmos: -8.55, openShaft: false };
    }
    if (xAmos >= -108.2 && xAmos <= -95.8 && zAmos >= -106.2 && zAmos <= -91.8) {
      return { floorAmos: passageHeight(mikveh, xAmos, zAmos) ?? passageY, openShaft: false };
    }
  }
  return null;
}

/** The stall and the trough of Lishkas HaTela'im, in the corner of Middos 1:6 or in that of Tamid 3:3. `y` is the floor of the hall. */
function lambStallGround(corner: ShittahOptions['beisHaMokedLambsCorner'], y: number): Solid[] {
  const { sw, nw } = MOKED_LAMBS;
  const box = ({ x, z }: { readonly x: Span; readonly z: Span }, high: number): Solid => body(...x, ...z, y, y + high);
  if (corner === 'tamid_nw_corner') return [box(nw.trough, nw.trough.high), ...nw.rails.map((x) => box({ x, z: nw.railZ }, nw.railHigh))];
  const { pen, trough, railHigh } = sw;
  return [
    ...enclosure(...pen.x, ...pen.z, pen.wall, y, y + pen.high, { n: [{ a: pen.gap[0], b: pen.gap[1] }] }),
    box(trough, trough.high),
    // The rails over both side walls and the back wall of the stall.
    ...sw.rails.map((x) => box({ x, z: sw.railZ }, railHigh)), box({ x: [sw.rails[0][0], sw.rails[1][1]], z: sw.backRailZ }, railHigh),
  ];
}

/** Walkable thin floors, slopes, and explicit noFloor side-walls for Beis HaMoked + subterranean Beis HaTevilah (Middos 1:9). */
export function mokedUndergroundSolids(floor: number, lambs: ShittahOptions['beisHaMokedLambsCorner']): Solid[] {
  const y = floor + 0.05;
  const thinFloor = (x0: number, x1: number, z0: number, z1: number, topY: number): Solid =>
    ({ x: [x0, x1], z: [z0, z1], base: topY - 0.8, top: () => topY });
  return [
    // Thin Moked hall floor slab pierced by the NW stairwell cutout (and extended east along Flight 2 head clearance).
    {
      x: [-92, -68], z: [-79.4, -57], base: 15.2,
      top: (x, z) => MOKED_TURN.holes.some(([a, b, c, d]) => x >= a && x <= b && z > c && z < d) ? -Infinity : y,
    },
    // Moked perimeter walls (south arch open at x ∈ [-85, -75]; north wall clears Landing 1 & Flight 2 headroom below y = 17.8).
    body(-92, -89.8, -79.4, -57, floor, 50),
    body(-70.2, -68, -79.4, -57, floor, 50),
    ...wall('x', -92, -68, -79.4, -77.2, floor, 50,
      [{ a: MOKED_TURN.holes[0][0], b: MOKED_TURN.holes[1][1], to: MOKED_TURN.soffit }]),
    ...wall('x', -92, -68, -59.2, -57, floor, 50, [{ a: -85, b: -75, to: 34 }]),
    // Four corner kitonos partition walls (open 2.6-amah doorways), central hearth drum, and stone ledges.
    ...[-1, 1].flatMap((side) => [-1, 1].flatMap((half) => {
      const west = side < 0 ? -89.8 : -75.0;
      const east = west + 4.8;
      const center = (west + east) / 2;
      const front = half < 0 ? -71.2 : -65.2;
      const back = half < 0 ? -77.2 : -59.2;
      const lo = Math.min(front, back), hi = Math.max(front, back);
      const part = side < 0 ? east - 0.4 : west;
      return [
        body(part, part + 0.4, side < 0 && half < 0 ? -76.4 : lo, hi, y, y + 7),
        ...wall('x', side < 0 ? west : west + 0.4, side < 0 ? east - 0.4 : east,
          Math.min(front, front + half * 0.4), Math.max(front, front + half * 0.4),
          y, y + 7, [{ a: center - 1.3, b: center + 1.3, to: y + 6 }]),
      ];
    })),
    ...lambStallGround(lambs, y),
    drum(-80, -68.2, 2.6, y, y + 2),
    body(-89.8, -88.1, ...MOKED_BEDDING.ledges.stone, y, y + 0.8),
    body(-71.9, -70.2, ...MOKED_BEDDING.ledges.stone, y, y + 0.8),
    // Stairwell east curb balustrade.
    body(-86.2, -85.95, -76.15, -71.75, y, y + 1.6),
    body(-86.2, -85.4, -76.4, -76.15, y, y + 1.6),
    body(-85, MOKED_TURN.holes[1][1], -76.4, -76.15, y, y + 1.6),
    // Flight 1 (S->N), Landing 1, Flight 2 (W->E), Landing 2, Flight 3 (E->W), Landing 3.
    { ...slope('z', -71.75, -76.7, y, 12.45, -88.8, -86.2), base: 11.65 },
    thinFloor(-88.8, -86.2, -79.0, -76.7, 12.45),
    { ...slope('x', -86.2, -73.0, 12.45, 2.85, -79.0, -76.4), base: 2.05 },
    thinFloor(-73.0, -70.4, -79.0, -73.6, 2.85),
    { ...slope('x', -73.0, -88.4, 2.85, -8.55, -76.2, -73.6), base: -9.35 },
    thinFloor(-91.0, -88.4, -76.2, -73.6, -8.55),
    // Corridor N, L-Turn W, Beis HaTevilah floor, Mikveh steps, and Medurah hearth drum.
    thinFloor(-91.0, -87.4, -96.0, -76.2, -8.55),
    thinFloor(-98.0, -87.4, -99.6, -96.0, -8.55),
    ...tadiPassage.map(flat),
    thinFloor(-108, -106.5, -106, -92, passageY),
    thinFloor(-101.5, -96, -106, -92, passageY),
    thinFloor(-106.5, -101.5, -106, -101.5, passageY),
    thinFloor(-106.5, -101.5, -96.5, -92, passageY),
    ...mikveh.map(flat),
    drum(-98.5, -103.2, 1.5, -8.55, -7.65),
    // Explicit noFloor side-wall colliders along every flight, landing, corridor, and chamber edge.
    body(-89.2, -88.8, -79.2, -71.75, 11.8, floor),
    body(-86.2, -85.8, -76.8, -71.75, 11.8, floor),
    body(-88.8, -70.0, -79.4, -79.0, 2.2, 18.2),
    body(-86.2, -73.0, -76.4, -76.2, 2.2, 15.2),
    body(-70.4, -70.0, -79.2, -73.4, -9.0, 9.6),
    body(-91.2, -70.4, -73.6, -73.2, -9.2, 9.0),
    body(-91.5, -91.0, -96.0, -73.4, -9.15, -2.0),
    body(-87.4, -86.9, -99.6, -76.2, -9.15, -2.0),
    body(-96, -91, -100.1, -99.6, -9.15, -2),
    body(-87.4, -86.9, -100.1, -99.6, -9.15, -2),
    // North, east, then north under Tadi. Leave a full corridor width at both turns.
    body(-91.5, -91, tadiBend - 4.1, -99.6, -9.15, -2),
    body(-87.4, -86.9, tadiBend, -99.6, -9.15, -2),
    body(-91, tadiX - tadiHalf, tadiBend - 4.1, tadiBend - 3.6, -9.15, -2),
    body(-87.4, tadiX + 2.3, tadiBend, tadiBend + 0.5, -9.15, -2),
    body(tadiX - 2.3, tadiX - tadiHalf, tadiEnd, tadiBend - 3.6, -9.15, 0),
    body(tadiX + tadiHalf, tadiX + 2.3, tadiEnd, tadiBend + 0.5, -9.15, 0),
    body(-96.0, -91.0, -96.0, -95.5, -9.15, -2.0),
    body(-108.5, -108.0, -106.5, -91.5, -11.2, -2.0),
    body(-108.5, -95.5, -106.5, -106.0, -11.2, -2.0),
    body(-108.5, -95.5, -92.0, -91.5, -11.2, -2.0),
    body(-96.0, -95.5, -106.0, -99.6, -11.2, -2.0),
    body(-96.0, -95.5, -96.0, -92.0, -11.2, -2.0),
    // Respectful closed alcove door collider.
    body(-106.2, -102.8, -105.6, -105.3, -8.55, -3.8),
  ];
}

// ---------------------------------------------------------------------------
// The way outside the wall of the Azarah: the stairs, the chambers that take their room, and the rampart. The builders draw from this.
// ---------------------------------------------------------------------------

const signs = [-1, 1] as const;

/**
 * What stands outside the eastern part of the Azarah. In the order of the Mishnah Lishkas HaGazis is in the south (Middos 5:4), with or without
 * the rear Lishkas HaEtz of Abba Shaul beside it. In that of the Rambam it is in the north (Beis HaBechirah 5:17), and no rear chamber is built.
 */
export const COURT_PLANS = ['middos', 'haetz_rear', 'rambam'] as const;
export type CourtPlan = typeof COURT_PLANS[number];
export const courtPlan = ({ sheniChambersOrder, lishkasHaEtzLayout }: Pick<ShittahOptions, 'sheniChambersOrder' | 'lishkasHaEtzLayout'>): CourtPlan =>
  (sheniChambersOrder === 'rambam' ? 'rambam' : lishkasHaEtzLayout === 'shared_roof_rear' ? 'haetz_rear' : 'middos');

/** The gates of the Azarah with the ends of their stairs in this plan. Only the east flights of the two gates at x = -20 come near the chambers. */
export function azarahGates(plan: CourtPlan): readonly AzarahGate[] {
  return AZARAH_GATES.gates.map(({ x, side, ends }): AzarahGate => {
    const near = x === -20 && (side < 0 ? plan === 'rambam' && 'gazis' : plan === 'haetz_rear' && 'closed');
    return { x, side, ends: near ? [ends[0], near] : ends };
  });
}

/** The rear Lishkas HaEtz behind HaGolah (Middos 5:4), out from the inner face of the wall. */
export const HAETZ_REAR = { x0: -13, x1: 3, deep: 9 } as const;

/** A flight that goes down to the west from a terrace of HaGazis. The distances run out from the outer face of the wall. */
interface TerraceFlight { readonly head: number; readonly steps: number; readonly near: number; readonly parapet: number; readonly far: number }
export interface GazisWay {
  readonly side: 1 | -1;
  /** The middle of the outer door, from which both flights go down. */
  readonly outer: number;
  /** The terrace at the foot of each flight, west and east. It reaches from the wall to the edge of the stairs. */
  readonly terraces: readonly [west: Span, east: Span];
  /** Where nothing else leads down from the western terrace: a flight to the ground, half an amah for each step. */
  readonly flight: TerraceFlight | null;
}

/** HaGazis and the stairs before its outer door, along X. They take 9.2 amos out from the wall of the Azarah. */
const GAZIS_PLAN = { x0: 3, x1: 23, foot: 12, past: 2, out: 9.2 } as const;
export function gazisWay(plan: CourtPlan): GazisWay {
  const rambam = plan === 'rambam';
  const outer = rambam ? 8 : 13;
  const [west, east] = [outer - GAZIS_PLAN.foot, outer + GAZIS_PLAN.foot];
  const [far0, far1] = [Math.min(west, GAZIS_PLAN.x0) - GAZIS_PLAN.past, Math.max(east, GAZIS_PLAN.x1) + GAZIS_PLAN.past];
  return {
    side: rambam ? -1 : 1, outer, terraces: [[far0, west], [east, far1]],
    // By the Rambam the stairs of the gate end on this terrace, so the flight goes down beside them, as those that turn back from a joint.
    // Beside the rear HaEtz it takes the whole width that is left.
    flight: rambam ? { head: far0, steps: 11, near: AZARAH_GATES.deep, parapet: AZARAH_GATES.turn.parapet, far: AZARAH_GATES.turn.deep }
      : plan === 'haetz_rear' ? { head: far0, steps: 11, near: 6, parapet: 8.75, far: GAZIS_PLAN.out } : null,
  };
}

/** The flight from the western terrace of HaGazis, and the pavement and the parapet that the terrace has with it. `line` is the outer face of the wall. */
function gazisWayGround(plan: CourtPlan, line: number, foot: number): Solid[] {
  const { side, terraces: [[edge]], flight } = gazisWay(plan);
  if (!flight) return [];
  const span = (near: number, far: number): Span => side > 0 ? [line + near, line + far] : [-line - far, -line - near];
  const x: Span = [flight.head - flight.steps / 2, flight.head];
  const tread = (px: number): number => foot - 0.5 * THREE.MathUtils.clamp(Math.ceil((flight.head - px) * 2), 1, flight.steps);
  return [
    { x, z: span(flight.near, flight.far), base: -1, top: tread },
    { x, z: span(flight.parapet, flight.far), base: -1, noFloor: true, top: (px) => tread(px) + AZARAH_GATES.rail },
    ...(plan === 'rambam' ? [
      // The terrace fills the corner between the two stairs and the chamber.
      slab(edge, GAZIS_PLAN.x0, ...span(0, 5.57), foot),
      body(edge, edge + 0.45, ...span(flight.parapet, GAZIS_PLAN.out), foot, foot + AZARAH_GATES.rail),
    ] : []),
  ];
}

/**
 * The wall round the Chel in the reading of the Rambam (Beis HaBechirah 5:3): 10 amos high, a little within the Soreg. `outer` is its outer face in
 * the north and the south. It is open before every entrance of the Soreg, along the stairs of HaGazis, and where Beis HaMoked stands.
 */
export const CHEL_RAMPART = { thick: 1.8, high: 10, coping: 0.47, x0: -173.8, x1: 174.8, outer: 79.3, eastWay: 10, pier: { half: 0.55, out: 0.18, tall: 11.1 }, eastPier: { at: 10.6, half: 0.65, out: 0.22, tall: 11.4 } } as const;
export function chelRampartSide(plan: CourtPlan, side: 1 | -1): { openings: Span[]; piers: number[] } {
  const way = 6, beside = 0.5 + way;
  const portals = SOREG_PORTALS.bayis_sheni[side < 0 ? 'n' : 's'];
  const openings = portals.map((x): Span => [x - way, x + way]);
  const piers = portals.flatMap((x) => [x - beside, x + beside]);
  if (side < 0) openings.push([-91.95, -68.05]);
  const { side: gazis, terraces: [[west], [, east]] } = gazisWay(plan);
  if (gazis === side) {
    // Each pier stands 0.05 clear of the terrace beside it.
    const [a, b] = [west - 0.6, east + 0.6];
    piers.push(b);
    if (plan === 'haetz_rear') {
      // One amah is left between the rear HaEtz and the line of the rampart, so it stays open as far as the entrance in the west.
      piers.splice(piers.indexOf(-20 + beside), 1);
      openings.splice(openings.findIndex(([, to]) => to === -20 + way), 1, [-20 - way, b + 0.55]);
    } else {
      piers.push(a);
      openings.push([a - 0.55, b + 0.55]);
    }
  }
  return { openings: openings.sort((p, q) => p[0] - q[0]), piers };
}
export function chelRampartGround(plan: CourtPlan): Solid[] {
  const { thick, high, coping, x0, x1, outer, eastWay, pier, eastPier } = CHEL_RAMPART;
  const top = high + coping;
  return [
    ...signs.flatMap((s) => {
      const [c0, c1] = s < 0 ? [-outer, -outer + thick] : [outer - thick, outer];
      const { openings, piers } = chelRampartSide(plan, s);
      return [
        ...wall('x', x0, x1, c0, c1, 0, top, openings.map(([a, b]) => ({ a, b }))),
        ...piers.map((x) => body(x - pier.half, x + pier.half, c0 - pier.out, c1 + pier.out, 0, pier.tall)),
        body(x1 - thick - eastPier.out, x1 + eastPier.out, s * eastPier.at - eastPier.half, s * eastPier.at + eastPier.half, 0, eastPier.tall),
      ];
    }),
    body(x0, x0 + thick, -outer + thick, outer - thick, 0, top),
    ...wall('z', -outer + thick, outer - thick, x1 - thick, x1, 0, top, [{ a: -eastWay, b: eastWay }]),
  ];
}

/** One stone of the marble steps of the Chel. `z` lies on its own side, and `row` counts the steps from the ground. */
export interface ChelStone { readonly kind: 'course' | 'step' | 'cheek' | 'cap'; readonly row: number; readonly x: Span; readonly y: Span; readonly z: Span }
/**
 * The twelve steps of the Chel in the north and the south after the Tiferes Yisrael (Middos 2:3): courses of marble along the whole wall, and a wider
 * flight on the axis of each gate, with cheeks. With the rampart there is no room to walk round the cheeks and the flights before the gates of the
 * Azarah, so they give way to those who come down the stairs of these gates.
 */
export function chelWrap(rampart: boolean): ChelStone[] {
  const { azarah, nashim } = ERA_LAYOUT.bayis_sheni;
  const line = azarah.halfWidth + 3, west = azarah.x0 - 3, east = nashim.x1 + 3, middle = (nashim.x0 + nashim.x1) / 2;
  return signs.flatMap((s) => {
    const out = (near: number, far: number): Span => s < 0 ? [-line - far, -line - near] : [line + near, line + far];
    const stones: ChelStone[] = [];
    for (let row = 0; row < 12; row++) {
      const far = 6.22 - 0.5 * row;
      const y: Span = [Math.max(0.05, 0.5 * row + 0.04), 0.5 * (row + 1) + 0.06];
      // They end at the walls of Beis HaMoked.
      for (const x of (s < 0 ? [[west - far, -91.95], [-68.05, east + far]] : [[west - far, east + far]]) as Span[]) {
        stones.push({ kind: 'course', row, x, y, z: out(Math.max(0.02, far - 0.58), far) });
      }
    }
    const gates = AZARAH_GATES.gates.filter(({ side }) => side === s);
    for (const x of rampart ? [middle] : [middle, ...gates.map((gate) => gate.x)]) {
      const half = x === middle ? 5.8 : 5.4;
      // Where the flight that turns back from a joint comes down beside these steps they have no cheek, and leave room to come to its foot.
      const ends = gates.find((gate) => gate.x === x)?.ends;
      const [to0, to1] = [0, 1].map((i) => (ends?.[i] === 'joint' ? AZARAH_GATES.clear : half)) as [number, number];
      const flanks = rampart ? [] : signs.filter((e) => ends?.[e > 0 ? 1 : 0] !== 'joint');
      for (let row = 0; row < 12; row++) {
        const far = 7.43 - 0.6 * row, near = far - (row < 11 ? 0.6 : 0.64), top = 0.5 * (row + 1) + 0.1;
        stones.push({ kind: 'step', row, x: [x - to0, x + to1], y: [0.04, top], z: out(near, far) });
        for (const e of flanks) {
          const c = x + e * (half + 0.35);
          stones.push({ kind: 'cheek', row, x: [c - 0.35, c + 0.35], y: [0.04, top + 0.85], z: out(near, far) },
            { kind: 'cap', row, x: [c - 0.41, c + 0.41], y: [top + 0.85, top + 1.02], z: out(near - 0.04, far + 0.04) });
        }
      }
      // A post at the foot of each cheek.
      for (const e of flanks) {
        const c = x + e * (half + 0.38);
        stones.push({ kind: 'cheek', row: 0, x: [c - 0.45, c + 0.45], y: [0.04, 1.85], z: out(7.1, 8) },
          { kind: 'cap', row: 0, x: [c - 0.54, c + 0.54], y: [1.85, 2.08], z: out(7.01, 8.09) });
      }
    }
    return stones;
  });
}
export const chelWrapGround = (rampart: boolean): Solid[] => chelWrap(rampart).map(({ kind, x, y, z }) =>
  (kind === 'course' || kind === 'step' ? slab(...x, ...z, y[1]) : body(...x, ...z, y[0], y[1])));

export function sheniAzarahChambers(reading: ShittahOptions): Solid[] {
  const { levels: { kohanim: y, nashim }, azarah: { halfWidth: half, x0, x1 } } = ERA_LAYOUT.bayis_sheni;
  const plan = courtPlan(reading);
  const rambam = plan === 'rambam';
  const { side, outer, terraces } = gazisWay(plan);
  const span = (s: number, near: number, far: number): Span => s > 0 ? [near, far] : [-far, -near];
  const inner = rambam ? 18 : 13;
  const door = (x: number) => [{ a: x - 2, b: x + 2, to: y + 9 }];
  const [z0, z1] = span(side, half - 9, half + 9);
  const [a, b] = span(side, half + 9, half + 12.2);
  /** The height of the stair outside HaGazis, at a distance along the wall from the middle of its landing. */
  const tread = (u: number): number => y - 0.5 * THREE.MathUtils.clamp(Math.ceil((u - 2) * 2), 0, 20);
  const solids: Solid[] = [
    ...azarahGateGround(half, half + 3, y, nashim, azarahGates(plan)),
    ...gazisWayGround(plan, half + 3, nashim),
    // The rear Lishkas HaEtz on its foundation, with the one roof over it, HaGolah and HaGazis (Middos 5:4). It is locked.
    ...(plan === 'haetz_rear' ? [
      body(HAETZ_REAR.x0, HAETZ_REAR.x1, half, half + HAETZ_REAR.deep, 0, y + 12.35),
      body(-13.45, 23.45, half - 12.45, half + HAETZ_REAR.deep + 0.45, y + 12.35, y + 15.3),
    ] : []),
    // The piers under the two watch rooms, Beis HaNitzotz and Beis Avtinas, that stand over a gate.
    ...([[-1, -56, -55], [-1, -45, -44], [1, -25.6, -24.7], [1, -15.3, -14.4]] as const).map(([s, west, east]) =>
      body(west, east, ...span(s, half - 8, half), y, y + 20.5)),
    ...[-1, 1].flatMap((s) => [
      ...wall('x', x0 - 3, x1, ...span(s, half, half + 3), 0, 46, [
        ...(s < 0 ? [{ a: -92, b: -68, to: 46 }] : []),
        ...AZARAH_GATES.gates.filter((gate) => gate.side === s)
          .map(({ x }) => ({ a: x - AZARAH_GATES.half, b: x + AZARAH_GATES.half, to: y + AZARAH_GATES.high })),
        ...(s === side ? [{ a: 3.8, b: 22.2, to: y + 12.3 }] : []),
      ]),
      ...[[-42, -26], [-13, 3], ...(s === side ? [] : [[3, 23]])].flatMap(([west, east]) => [
        ...room(west, east, ...span(s, half - 12, half), y, 12, s > 0 ? 'n' : 's'),
        slab(west, east, ...span(s, half - 12, half), y + 0.04),
      ]),
    ]),
    drum(-5, side * (half - 6), 1.8, y, y + 5),
    // HaGazis passes through the perimeter. Keep an aisle from the inner door to the outer door.
    ...enclosure(3.8, 22.2, z0 + 0.8, z1 - 0.8, 0.8, y, y + 12,
      { n: door(rambam ? outer : inner), s: door(rambam ? inner : outer) }),
    slab(3, 23, z0, z1, y + 0.05),
    {
      x: [3.8, 22.2], z: [z0, z1], base: y, noFloor: true,
      top: (x, z) => {
        const along = rambam ? 13 - x : z - half;
        const across = rambam ? z + half : x - 13;
        const r = Math.hypot(along, across);
        return along >= 0 && r >= 5.1 && r <= 8.7 && Math.abs(x - outer) > 2 ? y + 2.6 : -Infinity;
      },
    },
    // Rise to the first door from the stepped east end of the court.
    slope('z', side * (half - 13), side * (half - 9), 13.54, y + 0.05, inner - 2, inner + 2),
    // The same rise to the door of HaMelach, on the other side of the court in both readings.
    slope('z', -side * (half - 16), -side * (half - 12), 13.54, y + 0.05, 11, 15),
    slab(outer - 2, outer + 2, a, b, y),
    // The parapet along the open side of the landing and of both flights, 1½ amos above each tread.
    {
      x: [outer - 12, outer + 12], z: span(side, half + 11.75, half + 12.2), base: 0, noFloor: true,
      top: (x) => tread(Math.abs(x - outer)) + 1.5,
    },
  ];
  for (const s of [-1, 1]) {
    for (let i = 1; i <= 20; i++) {
      const edge = outer + s * (2 + i * 0.5);
      solids.push(slab(edge - (s > 0 ? 0.5 : 0), edge + (s < 0 ? 0.5 : 0), a, b, y - i * 0.5));
    }
    const end = outer + s * 12;
    // The pier at the foot of the parapet, and the second parapet where the flight goes on past the chamber.
    solids.push(body(Math.min(end - s * 0.5, end + s * 0.3), Math.max(end - s * 0.5, end + s * 0.3), ...span(side, half + 11.58, half + 12.2), nashim, nashim + 2.3));
    const corner = s > 0 ? 23 : 3;
    if (s * (end - corner) > 0) {
      solids.push({
        x: [Math.min(corner, end), Math.max(corner, end)], z: span(side, half + 8.55, half + 9), base: 0, noFloor: true,
        top: (x) => tread(Math.abs(x - outer)) + 1.5,
      });
    }
    // The terrace goes on to the wall beyond the corner of the chamber. The rear HaEtz covers its inner part.
    const [t0, t1] = terraces[s > 0 ? 1 : 0];
    solids.push(slab(t0, t1, a, b, nashim));
    const past: Span = s > 0 ? [Math.max(end, corner), t1] : [t0, Math.min(end, corner)];
    solids.push(slab(...past, ...span(side, half + 3, half + 12.2), nashim));
  }
  return solids;
}

/** Beis HaMoked in Ezra's time with its four small rooms (Middos 1:6). `outer` is the outer face of the north wall of the Azarah. */
export function ezraMokedGround(court: number, outer: number): Solid[] {
  return [
    slab(-90, -70, -75.5, -outer, court),
    ...room(-90, -70, -75.5, -59.5, court, 11, 's'),
    ...EZRA_MOKED_ROOMS.flatMap(([a, b, c, d, door]) => room(a, b, c, d, court, 6, door)),
    body(-75.55, -72.45, -73.5, -72.4, court, court + 1.86),
  ];
}

/** The four plain rooms at the west end of Ezra's Azarah. */
export function ezraStoreRoomGround(half: number, floor: number): Solid[] {
  return [-158, -134].flatMap((x) => [...room(x, x + 20, -half, -half + 12, floor, 10.6, 's'), ...room(x, x + 20, half - 12, half, floor, 10.6, 'n')]);
}
